"""Events and lost & found."""
import re
from datetime import timedelta

from flask import Blueprint, jsonify, request

from database import get_db
from helpers import (IMAGES, ApiError, contains, field, find_or_404, iso, limit, login_required, my_id, now,
                     own_or_403, person, save_file)
from routes.listings import with_people

bp = Blueprint('community', __name__, url_prefix='/api')
EVENT_TYPES = ('Academic', 'Social', 'Sports', 'Career', 'Cultural', 'Other')


def event_shape(e, host):
    return {'id': str(e['_id']), 'title': e.get('title', ''), 'description': e.get('description', ''),
            'date': e.get('event_date', ''), 'time': e.get('event_time', ''), 'venue': e.get('venue', ''),
            'category': e.get('category', ''), 'image': e.get('image_url') or '', 'link': safe_link(e.get('registration_link')),
            'host': person(host, e.get('user_id'))}


def safe_link(link):
    """Only web addresses. A javascript: link would run code for whoever clicks it."""
    link = str(link or '').strip()
    return link if re.match(r'https?://', link, re.I) else ''


def with_rsvps(rows):
    counts = {}
    for c in get_db().event_rsvps.aggregate([
            {'$match': {'event_id': {'$in': [r['id'] for r in rows]}}},
            {'$group': {'_id': {'e': '$event_id', 't': '$rsvp_type'}, 'n': {'$sum': 1}}}]):
        counts[(c['_id']['e'], c['_id']['t'])] = c['n']
    for r in rows:
        r['going'], r['interested'] = counts.get((r['id'], 'going'), 0), counts.get((r['id'], 'interested'), 0)
    return rows


@bp.get('/events')
@login_required
def events():
    args, q = request.args, {}
    if args.get('q'):
        q['$or'] = [{'title': contains(args['q'])}, {'description': contains(args['q'])}, {'venue': contains(args['q'])}]
    if args.get('category'):
        q['category'] = args['category']
    today = (now() + timedelta(hours=5)).strftime('%Y-%m-%d')
    past = args.get('when') == 'past'
    q['event_date'] = {'$lt': today} if past else {'$gte': today}
    docs = list(get_db().events.find(q).sort('event_date', -1 if past else 1).limit(100))
    return jsonify(events=with_rsvps(with_people(docs, event_shape)))


@bp.post('/events')
@login_required
def add_event():
    limit('post', my_id(), 15, 3600)
    date, clock, link = field('date', max_len=10), field('time', max_len=5, required=False), field('link', max_len=500, required=False)
    if not re.fullmatch(r'\d{4}-\d\d-\d\d', date):
        raise ApiError('Please pick a valid date.')
    if link and not safe_link(link):
        raise ApiError('The registration link must start with https://')
    doc = {'user_id': my_id(), 'title': field('title', max_len=100), 'description': field('description', max_len=3000),
           'event_date': date, 'event_time': clock, 'venue': field('venue', max_len=100),
           'category': field('category', choices=EVENT_TYPES), 'registration_link': link,
           'image_url': save_file(request.files.get('image'), 'events', IMAGES), 'created_at': now()}
    return jsonify(id=str(get_db().events.insert_one(doc).inserted_id)), 201


@bp.get('/events/<event_id>')
@login_required
def event(event_id):
    db = get_db()
    doc = find_or_404(db.events, event_id, 'Event')
    mine = db.event_rsvps.find_one({'event_id': event_id, 'user_id': my_id()})
    return jsonify(event=with_rsvps(with_people([doc], event_shape))[0], my_rsvp=mine['rsvp_type'] if mine else None)


@bp.post('/events/<event_id>/rsvp')
@login_required
def rsvp(event_id):
    db = get_db()
    doc = find_or_404(db.events, event_id, 'Event')
    choice = field('choice', choices=('going', 'interested', 'none'))
    key = {'event_id': event_id, 'user_id': my_id()}
    if choice == 'none':
        db.event_rsvps.delete_many(key)
    else:
        db.event_rsvps.update_one(key, {'$set': {'rsvp_type': choice}, '$setOnInsert': {'created_at': now()}}, upsert=True)
    row = with_rsvps(with_people([doc], event_shape))[0]
    return jsonify(my_rsvp=None if choice == 'none' else choice, going=row['going'], interested=row['interested'])


@bp.delete('/events/<event_id>')
@login_required
def remove_event(event_id):
    db = get_db()
    doc = find_or_404(db.events, event_id, 'Event')
    own_or_403(doc)
    db.events.delete_one({'_id': doc['_id']})
    db.event_rsvps.delete_many({'event_id': event_id})
    return jsonify(ok=True)


# ── Lost & found ─────────────────────────────────────────────────────────────

def lost_shape(d, poster):
    return {'id': str(d['_id']), 'title': d.get('title', ''), 'description': d.get('description', ''), 'type': d.get('type', 'Lost'),
            'location': d.get('location', ''), 'image': d.get('image_url') or '', 'status': d.get('status', 'active'),
            'poster': person(poster, d.get('user_id')), 'created': iso(d.get('created_at'))}


@bp.get('/lost-found')
@login_required
def lost_found():
    args, q = request.args, {}
    if args.get('q'):
        q['$or'] = [{f: contains(args['q'])} for f in ('title', 'description', 'location')]
    if args.get('type'):
        q['type'] = args['type']
    return jsonify(items=with_people(list(get_db().lost_found.find(q).sort('created_at', -1).limit(200)), lost_shape))


@bp.post('/lost-found')
@login_required
def add_lost():
    limit('post', my_id(), 15, 3600)
    doc = {'user_id': my_id(), 'title': field('title', max_len=100), 'description': field('description', max_len=2000),
           'type': field('type', choices=('Lost', 'Found')), 'location': field('location', max_len=150),
           'image_url': save_file(request.files.get('image'), 'lost_found', IMAGES), 'status': 'active', 'created_at': now()}
    return jsonify(id=str(get_db().lost_found.insert_one(doc).inserted_id)), 201


@bp.get('/lost-found/<item_id>')
@login_required
def lost_item(item_id):
    db = get_db()
    doc = find_or_404(db.lost_found, item_id, 'Item')
    other = 'Found' if doc.get('type') == 'Lost' else 'Lost'
    # The browser's language model compares these with the item to find a likely match
    candidates = list(db.lost_found.find({'type': other, 'status': 'active'}).sort('created_at', -1).limit(60))
    return jsonify(item=with_people([doc], lost_shape)[0], candidates=with_people(candidates, lost_shape))


@bp.post('/lost-found/<item_id>/resolve')
@login_required
def resolve(item_id):
    doc = find_or_404(get_db().lost_found, item_id, 'Item')
    own_or_403(doc)
    get_db().lost_found.update_one({'_id': doc['_id']}, {'$set': {'status': 'resolved'}})
    return jsonify(ok=True)


@bp.delete('/lost-found/<item_id>')
@login_required
def remove_lost(item_id):
    doc = find_or_404(get_db().lost_found, item_id, 'Item')
    own_or_403(doc)
    get_db().lost_found.delete_one({'_id': doc['_id']})
    return jsonify(ok=True)
