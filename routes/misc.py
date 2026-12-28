"""Dashboard, search, profile, alerts, SIS status."""
import requests
from flask import Blueprint, jsonify, request

from database import get_db
from helpers import IMAGES, contains, current_user, field, iso, login_required, my_id, now, save_file
from routes.auth import me
from routes.community import event_shape, lost_shape, with_rsvps
from routes.listings import hostel_shape, item_shape, with_people
from routes.rides import open_rides, shape as ride_shape

bp = Blueprint('misc', __name__, url_prefix='/api')
PROFILE = {'department': 60, 'semester': 20, 'roll_no': 20, 'bio': 400, 'phone': 20, 'city': 40}


@bp.get('/stats')
def stats():
    """Totals for the front page. No names, so it can be public."""
    db = get_db()
    response = jsonify(papers=db.past_papers.estimated_document_count(), students=db.users.estimated_document_count(),
                       hostels=db.hostels.estimated_document_count(), items=db.marketplace.count_documents({'status': 'available'}))
    response.headers['Cache-Control'] = 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
    return response


@bp.get('/dashboard')
@login_required
def dashboard():
    from datetime import timedelta
    db = get_db()
    today = (now() + timedelta(hours=5)).strftime('%Y-%m-%d')
    rides = open_rides()
    return jsonify(
        rides=rides[:4], ride_count=len(rides),
        hostels=with_people(list(db.hostels.find().sort('created_at', -1).limit(4)), hostel_shape),
        items=with_people(list(db.marketplace.find({'status': 'available'}).sort('created_at', -1).limit(6)), item_shape),
        events=with_rsvps(with_people(list(db.events.find({'event_date': {'$gte': today}}).sort('event_date', 1).limit(3)), event_shape)),
        lost=with_people(list(db.lost_found.find({'status': 'active'}).sort('created_at', -1).limit(4)), lost_shape))


@bp.get('/search')
@login_required
def search():
    q, db = request.args.get('q', '').strip(), get_db()
    if not q:
        return jsonify(rides=[], hostels=[], items=[], events=[], lost=[])

    def find(collection, fields, shape, **extra):
        return with_people(list(collection.find({**extra, '$or': [{f: contains(q)} for f in fields]}).sort('created_at', -1).limit(12)), shape)
    return jsonify(
        rides=open_rides({'$or': [{'from_location': contains(q)}, {'to_location': contains(q)}]}, 12),
        hostels=find(db.hostels, ('name', 'location', 'facilities'), hostel_shape),
        items=find(db.marketplace, ('title', 'description'), item_shape, status='available'),
        events=find(db.events, ('title', 'description', 'venue'), event_shape),
        lost=find(db.lost_found, ('title', 'description', 'location'), lost_shape, status='active'))


@bp.get('/profile')
@login_required
def profile():
    db, uid = get_db(), my_id()

    def mine(collection, shape):
        return [shape(d, current_user()) for d in collection.find({'user_id': uid}).sort('created_at', -1).limit(100)]
    details = db.user_profiles.find_one({'user_id': uid}) or {}
    return jsonify(user={**me(current_user()), 'joined': iso(current_user().get('created_at'))},
                   details={k: details.get(k, '') for k in PROFILE},
                   rides=mine(db.rides, ride_shape), hostels=mine(db.hostels, hostel_shape), items=mine(db.marketplace, item_shape),
                   events=mine(db.events, event_shape), lost=mine(db.lost_found, lost_shape),
                   papers=[{'id': str(p['_id']), 'subject': p.get('subject', ''), 'code': p.get('course_code', ''), 'type': p.get('exam_type', ''),
                            'year': p.get('exam_year', ''), 'file': p.get('file_url', '')}
                           for p in db.past_papers.find({'user_id': uid}).sort('created_at', -1).limit(200)])


@bp.post('/profile')
@login_required
def edit_profile():
    db, uid = get_db(), my_id()
    data = {k: field(k, max_len=n, required=False) for k, n in PROFILE.items()}
    name = field('name', 'Full name', 60)
    picture = save_file(request.files.get('picture'), 'avatars', IMAGES)
    db.user_profiles.update_one({'user_id': uid}, {'$set': {**data, 'updated_at': now()}}, upsert=True)
    change = {'full_name': name, **({'profile_pic': picture} if picture else {})}
    db.users.update_one({'_id': current_user()['_id']}, {'$set': change})
    return jsonify(user=me({**current_user(), **change}))


@bp.get('/alerts')
@login_required
def alerts():
    db, uid = get_db(), my_id()
    docs = list(db.notifications.find({'user_id': uid}).sort('created_at', -1).limit(100))
    db.notifications.update_many({'user_id': uid, 'is_read': False}, {'$set': {'is_read': True}})
    return jsonify(alerts=[{'id': str(n['_id']), 'title': n.get('title', ''), 'text': n.get('message', ''), 'kind': n.get('notif_type', 'general'),
                            'link': n.get('link', ''), 'read': n.get('is_read', False), 'at': iso(n.get('created_at'))} for n in docs])


@bp.get('/sis-status')
def sis_status():
    try:
        online = requests.get('https://sis.comsats.edu.pk', timeout=6).status_code < 500
    except requests.RequestException:
        online = False
    response = jsonify(online=online)
    response.headers['Cache-Control'] = 'public, max-age=0, s-maxage=60'
    return response
