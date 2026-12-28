"""Private chat between two students."""
from datetime import datetime

from flask import Blueprint, jsonify, request

from database import get_db, to_oid, users_by_id
from helpers import ApiError, contains, current_user, field, find_or_404, iso, limit, login_required, my_id, now, person

bp = Blueprint('messages', __name__, url_prefix='/api')


def between(a, b):
    return {'$or': [{'sender_id': a, 'receiver_id': b}, {'sender_id': b, 'receiver_id': a}]}


def shape(m):
    return {'id': str(m['_id']), 'text': m.get('message', ''), 'mine': m['sender_id'] == my_id(),
            'read': m.get('is_read', False), 'at': iso(m.get('created_at'))}


@bp.get('/messages')
@login_required
def inbox():
    db, uid = get_db(), my_id()
    rows = list(db.messages.aggregate([
        {'$match': {'$or': [{'sender_id': uid}, {'receiver_id': uid}]}},
        {'$sort': {'created_at': -1}},
        {'$group': {
            '_id': {'$cond': [{'$eq': ['$sender_id', uid]}, '$receiver_id', '$sender_id']},
            'text': {'$first': '$message'}, 'at': {'$first': '$created_at'}, 'from': {'$first': '$sender_id'},
            'unread': {'$sum': {'$cond': [{'$and': [{'$eq': ['$receiver_id', uid]}, {'$eq': ['$is_read', False]}]}, 1, 0]}}}},
        {'$match': {'_id': {'$ne': uid}}}, {'$sort': {'at': -1}}, {'$limit': 200}]))
    people = users_by_id(db, [r['_id'] for r in rows])
    return jsonify(chats=[{'user': person(people.get(r['_id']), r['_id']), 'text': r['text'][:80], 'at': iso(r['at']),
                           'mine': r['from'] == uid, 'unread': r['unread']} for r in rows])


@bp.get('/messages/<other_id>')
@login_required
def chat(other_id):
    db, uid = get_db(), my_id()
    other = find_or_404(db.users, other_id, 'Student')
    q = between(uid, other_id)
    since = request.args.get('since')
    if since:
        try:  # the same moment may hold two messages, so the browser gets it again and skips what it knows
            q['created_at'] = {'$gte': datetime.fromisoformat(since.rstrip('Z'))}
        except ValueError:
            raise ApiError('Bad time.')
    docs = list(db.messages.find(q).sort('created_at', -1).limit(300))[::-1]
    db.messages.update_many({'sender_id': other_id, 'receiver_id': uid, 'is_read': False}, {'$set': {'is_read': True}})
    db.notifications.update_many({'user_id': uid, 'notif_type': 'message', 'link': f'/messages/{other_id}', 'is_read': False},
                                 {'$set': {'is_read': True}})
    seen = db.messages.find_one({'sender_id': uid, 'receiver_id': other_id, 'is_read': True}, sort=[('created_at', -1)])
    return jsonify(user=person(other), messages=[shape(m) for m in docs], seen=iso(seen['created_at']) if seen else None)


@bp.post('/messages/<other_id>')
@login_required
def send(other_id):
    db, uid = get_db(), my_id()
    if other_id == uid:
        raise ApiError('You cannot message yourself.')
    find_or_404(db.users, other_id, 'Student')
    limit('message', uid, 40, 60)
    doc = {'sender_id': uid, 'receiver_id': other_id, 'message': field('text', 'Message', 2000), 'is_read': False, 'created_at': now()}
    doc['created_at'] = doc['created_at'].replace(microsecond=doc['created_at'].microsecond // 1000 * 1000)  # as Mongo keeps it
    doc['_id'] = db.messages.insert_one(doc).inserted_id
    # One alert per chat, not one per message
    db.notifications.update_one(
        {'user_id': other_id, 'notif_type': 'message', 'link': f'/messages/{uid}', 'is_read': False},
        {'$set': {'title': 'New message', 'message': f"{current_user()['full_name']} sent you a message.", 'created_at': now()}}, upsert=True)
    return jsonify(message=shape(doc)), 201


@bp.get('/people')
@login_required
def people():
    q = request.args.get('q', '').strip()
    if len(q) < 2:
        return jsonify(people=[])
    limit('people', my_id(), 60, 60)
    # Part of a name, or the start of an email such as a roll number
    match = {'_id': {'$ne': to_oid(my_id())}, '$or': [{'full_name': contains(q)}, {'email': {**contains(q), '$regex': '^' + contains(q)['$regex']}}]}
    return jsonify(people=[person(u) for u in get_db().users.find(match, {'full_name': 1, 'profile_pic': 1}).limit(10)])
