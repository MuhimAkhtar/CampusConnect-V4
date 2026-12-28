"""Shared tools for the API: errors, login, input checks, limits, files."""
import hashlib
import hmac
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps

import boto3
from flask import g, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db, to_oid

ON_VERCEL = bool(os.environ.get('VERCEL'))
EMAIL_DOMAINS = ('comsats.edu.pk', 'ciit.edu.pk', 'gmail.com')


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status


def now():
    """UTC without a zone, the way every document in the database already stores it."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(dt):
    return dt.isoformat(timespec='milliseconds') + 'Z' if isinstance(dt, datetime) else None


# ── Login ────────────────────────────────────────────────────────────────────

def current_user():
    """The signed-in user's document, or None. Read once per request."""
    if 'user' not in g:
        g.user = None
        oid = to_oid(session.get('user_id')) if session.get('user_id') else None
        if oid:
            user = get_db().users.find_one({'_id': oid})
            # session_version goes up when the password changes, which signs out other devices
            if user and user.get('session_version', 0) == session.get('v', 0):
                g.user = user
    return g.user


def login_required(fn):
    @wraps(fn)
    def inner(*args, **kwargs):
        if not current_user():
            raise ApiError('Please log in first.', 401)
        return fn(*args, **kwargs)
    return inner


def my_id():
    return str(current_user()['_id'])


def hash_password(password):
    return generate_password_hash(password)


def password_ok(user, password):
    """True for a correct password. Old SHA-256 passwords still work and are upgraded here."""
    stored = user.get('password', '')
    if re.fullmatch(r'[0-9a-f]{64}', stored):
        if not hmac.compare_digest(hashlib.sha256(password.encode()).hexdigest(), stored):
            return False
        get_db().users.update_one({'_id': user['_id']}, {'$set': {'password': hash_password(password)}})
        return True
    return check_password_hash(stored, password)


def is_valid_email(email):
    match = re.fullmatch(r'[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)', email)
    return bool(match) and any(match[1] == d or match[1].endswith('.' + d)
                               for d in EMAIL_DOMAINS if d != 'gmail.com') or bool(match and match[1] == 'gmail.com')


# ── Limits ───────────────────────────────────────────────────────────────────

def client_ip():
    return request.headers.get('X-Forwarded-For', request.remote_addr or '').split(',')[0].strip()


def limit(action, who, times, seconds):
    """Stop someone who repeats an action too often."""
    window = int(now().timestamp()) // seconds
    row = get_db().rate_limits.find_one_and_update(
        {'_id': f'{action}:{who}:{window}'},
        {'$inc': {'count': 1}, '$setOnInsert': {'expires_at': now() + timedelta(seconds=seconds * 2)}},
        upsert=True, return_document=True)
    if row['count'] > times:
        raise ApiError('Too many tries. Please wait a few minutes.', 429)


# ── Input ────────────────────────────────────────────────────────────────────

def field(name, label=None, max_len=200, required=True, choices=None):
    data = request.get_json(silent=True) if request.is_json else request.form
    value = data.get(name) if hasattr(data, 'get') else None
    value = str(value).strip() if value is not None else ''
    label = label or name.replace('_', ' ').capitalize()
    if not value:
        if required:
            raise ApiError(f'{label} is required.')
        return ''
    if len(value) > max_len:
        raise ApiError(f'{label} is too long (at most {max_len} characters).')
    if choices and value not in choices:
        raise ApiError(f'{label} is not a valid choice.')
    return value


def number(name, label=None, low=0, high=10_000_000, required=True, whole=False):
    raw = field(name, label, 30, required)
    if not raw:
        return None
    label = label or name.replace('_', ' ').capitalize()
    try:
        value = float(raw)
    except ValueError:
        raise ApiError(f'{label} must be a number.')
    if not low <= value <= high:  # also false for nan
        raise ApiError(f'{label} must be between {low:g} and {high:g}.')
    return int(value) if whole or value == int(value) else value


def contains(text):
    """Mongo filter for "has this text". Escaped, so user input is never run as a pattern."""
    return {'$regex': re.escape(text[:60]), '$options': 'i'}


def find_or_404(collection, item_id, what):
    oid = to_oid(item_id)
    doc = collection.find_one({'_id': oid}) if oid else None
    if not doc:
        raise ApiError(f'{what} not found.', 404)
    return doc


def own_or_403(doc):
    if doc.get('user_id') != my_id():
        raise ApiError('Only the person who posted this can do that.', 403)


# ── Shapes sent to the browser ───────────────────────────────────────────────

def person(user, user_id=None):
    if not user:
        return {'id': user_id, 'name': 'Former student', 'pic': ''}
    return {'id': str(user['_id']), 'name': user.get('full_name', 'Student'), 'pic': user.get('profile_pic', '')}


def images(doc):
    """Old posts have one image_url, newer ones a list."""
    many = doc.get('image_urls')
    if isinstance(many, list) and many:
        return many
    return [doc['image_url']] if doc.get('image_url') else []


def notify(user_id, title, message, kind='general', link=''):
    get_db().notifications.insert_one({
        'user_id': user_id, 'title': title, 'message': message, 'notif_type': kind,
        'link': link, 'is_read': False, 'created_at': now()})


# ── Files ────────────────────────────────────────────────────────────────────

SIGNATURES = {
    'pdf': [(0, b'%PDF')],
    'jpeg': [(0, b'\xff\xd8\xff')], 'png': [(0, b'\x89PNG')],
    'gif': [(0, b'GIF8')], 'webp': [(8, b'WEBP')],
}
IMAGES = ('jpeg', 'png', 'gif', 'webp')


def save_file(file, folder, kinds):
    """Store an upload and return its address. The type comes from the bytes, not from the name."""
    if not file or not file.filename:
        return None
    head = file.stream.read(16)
    file.stream.seek(0)
    kind = next((k for k in kinds if any(head[at:at + len(sig)] == sig for at, sig in SIGNATURES[k])), None)
    if not kind:
        raise ApiError('That file is not a real PDF.' if 'pdf' in kinds else 'Please use a JPG, PNG, GIF or WEBP image.')
    key = f"{folder}/{int(now().timestamp())}_{secrets.token_hex(6)}.{'jpg' if kind == 'jpeg' else kind}"
    account = os.environ.get('R2_ACCOUNT_ID', '')
    if account:
        try:
            boto3.client(
                's3', endpoint_url=f'https://{account}.r2.cloudflarestorage.com',
                aws_access_key_id=os.environ.get('R2_ACCESS_KEY_ID', ''),
                aws_secret_access_key=os.environ.get('R2_SECRET_ACCESS_KEY', ''), region_name='auto',
            ).upload_fileobj(file.stream, os.environ.get('R2_BUCKET_NAME', 'campusconnect'), key, ExtraArgs={
                'ContentType': 'application/pdf' if kind == 'pdf' else f'image/{kind}'})
        except Exception as e:
            print(f'R2 upload failed: {type(e).__name__}')
            raise ApiError('The file could not be saved. Please try again.', 502)
        base = os.environ.get('R2_PUBLIC_URL', '').rstrip('/')
        return f'{base}/{key}' if base else key
    if ON_VERCEL:  # the disk there is read-only
        raise ApiError('File storage is not set up.', 503)
    path = os.path.join('static', 'uploads', key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    file.save(path)
    return f'/static/uploads/{key}'


def save_images(name, folder, most=5):
    files = [f for f in request.files.getlist(name) if f and f.filename]
    if len(files) > most:
        raise ApiError(f'At most {most} photos.')
    return [save_file(f, folder, IMAGES) for f in files]
