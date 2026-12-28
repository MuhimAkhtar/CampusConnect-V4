"""Sign up, log in, codes by email, passwords."""
import hashlib
import hmac
import secrets
from datetime import timedelta

from flask import Blueprint, jsonify, session
from pymongo.errors import DuplicateKeyError

from database import get_db
from helpers import (ApiError, client_ip, current_user, field, hash_password, is_valid_email, limit,
                     login_required, notify, now, password_ok)
from mailer import send_code

bp = Blueprint('auth', __name__, url_prefix='/api/auth')
BAD_CODE = 'That code is wrong or has expired.'


def me(user):
    if not user:
        return None
    return {'id': str(user['_id']), 'name': user['full_name'], 'email': user['email'],
            'pic': user.get('profile_pic', ''), 'university': user.get('university', '')}


def sign_in(user):
    session.clear()
    session.permanent = True
    session['user_id'] = str(user['_id'])
    session['v'] = user.get('session_version', 0)


def read_email():
    return field('email', max_len=120).lower()


def new_password(name='password'):
    password = field(name, 'Password', 128)
    if len(password) < 8:
        raise ApiError('Use at least 8 characters for the password.')
    return password


def digest(row_id, code):
    return hashlib.sha256(f'{row_id}:{code}'.encode()).hexdigest()


def start_code(purpose, email, name, extra=None, deliver=True):
    """Keep the code on the server. The browser gets a ticket only, never the code."""
    code = f'{secrets.randbelow(1_000_000):06d}'
    ticket = secrets.token_urlsafe(24)
    get_db().otp_codes.delete_many({'purpose': purpose, 'email': email})
    get_db().otp_codes.insert_one({
        '_id': ticket, 'purpose': purpose, 'email': email, 'name': name, 'code': digest(ticket, code),
        'tries': 0, 'expires_at': now() + timedelta(minutes=10), **(extra or {})})
    if deliver and not send_code(email, name, code, reset=purpose == 'reset'):
        raise ApiError('The email could not be sent. Please try again in a minute.', 502)
    session['ticket'] = ticket


def use_code(purpose):
    code = field('code', max_len=6)
    row = get_db().otp_codes.find_one_and_update(
        {'_id': session.get('ticket', ''), 'purpose': purpose, 'tries': {'$lt': 5}, 'expires_at': {'$gt': now()}},
        {'$inc': {'tries': 1}})
    if not row or not hmac.compare_digest(row['code'], digest(row['_id'], code)):
        raise ApiError(BAD_CODE)
    return row


def slow_down(email):
    limit('code-ip', client_ip(), 60, 300)  # a whole campus can share one address
    limit('code-email', email, 3, 300)


@bp.get('/me')
def whoami():
    user = current_user()
    unread = {'messages': 0, 'alerts': 0}
    if user:
        uid = str(user['_id'])
        unread['messages'] = get_db().messages.count_documents({'receiver_id': uid, 'is_read': False})
        unread['alerts'] = get_db().notifications.count_documents({'user_id': uid, 'is_read': False})
    return jsonify(user=me(user), unread=unread)


@bp.post('/register')
def register():
    name, email, password = field('name', 'Full name', 60), read_email(), new_password()
    if len(name) < 3:
        raise ApiError('Please write your full name.')
    if not is_valid_email(email):
        raise ApiError('Use your COMSATS email or a Gmail address.')
    slow_down(email)
    if get_db().users.find_one({'email': email}, {'_id': 1}):
        raise ApiError('This email already has an account. Try logging in.', 409)
    start_code('register', email, name, {'password': hash_password(password)})
    return jsonify(email=email)


@bp.post('/verify')
def verify():
    row = use_code('register')
    db = get_db()
    user = {'full_name': row['name'], 'email': row['email'], 'password': row['password'],
            'university': 'COMSATS University Islamabad', 'created_at': now()}
    if db.users.find_one({'email': row['email']}, {'_id': 1}):
        raise ApiError('This email already has an account. Try logging in.', 409)
    try:
        user['_id'] = db.users.insert_one(user).inserted_id
    except DuplicateKeyError:
        raise ApiError('This email already has an account. Try logging in.', 409)
    db.otp_codes.delete_one({'_id': row['_id']})
    notify(str(user['_id']), 'Welcome to CampusConnect!', 'Your email is confirmed. Have a look around.', link='/dashboard')
    sign_in(user)
    return jsonify(user=me(user))


@bp.post('/resend')
def resend():
    row = get_db().otp_codes.find_one({'_id': session.get('ticket', '')})
    if not row:
        raise ApiError('Please start again.', 410)
    slow_down(row['email'])
    known = row['purpose'] == 'register' or bool(get_db().users.find_one({'email': row['email']}, {'_id': 1}))
    start_code(row['purpose'], row['email'], row['name'],
               {'password': row['password']} if 'password' in row else None, deliver=known)
    return jsonify(ok=True)


@bp.post('/login')
def login():
    email, password = read_email(), field('password', max_len=128)
    limit('login-ip', client_ip(), 300, 300)
    limit('login-email', email, 10, 300)
    user = get_db().users.find_one({'email': email})
    if not user or not password_ok(user, password):
        raise ApiError('Wrong email or password.', 401)
    sign_in(user)
    return jsonify(user=me(user))


@bp.post('/logout')
def logout():
    session.clear()
    return jsonify(ok=True)


@bp.post('/forgot')
def forgot():
    email = read_email()
    slow_down(email)
    user = get_db().users.find_one({'email': email})
    # Say it plainly. Students waited for a code that never came, and the sign up form tells the same anyway.
    if not user:
        raise ApiError('No account uses this email. Check the spelling, or try your other email (COMSATS or Gmail).', 404)
    start_code('reset', email, user['full_name'])
    return jsonify(email=email)


@bp.post('/reset')
def reset():
    password = new_password()
    row = use_code('reset')
    db = get_db()
    changed = db.users.update_one({'email': row['email']}, {
        '$set': {'password': hash_password(password)}, '$inc': {'session_version': 1}})
    if not changed.matched_count:
        raise ApiError(BAD_CODE)
    db.otp_codes.delete_one({'_id': row['_id']})
    session.clear()
    return jsonify(ok=True)


@bp.post('/password')
@login_required
def change_password():
    user = current_user()
    limit('password', str(user['_id']), 8, 300)
    if not password_ok(user, field('current', 'Current password', 128)):
        raise ApiError('Your current password is wrong.')
    get_db().users.update_one({'_id': user['_id']}, {
        '$set': {'password': hash_password(new_password())}, '$inc': {'session_version': 1}})
    session['v'] = user.get('session_version', 0) + 1
    return jsonify(ok=True)
