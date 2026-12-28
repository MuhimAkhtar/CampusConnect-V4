"""Hostels and the marketplace."""
from flask import Blueprint, jsonify, request

from database import get_db, to_oid, users_by_id
from helpers import (ApiError, contains, current_user, field, find_or_404, images, iso, limit, login_required, my_id,
                     now, number, own_or_403, person, save_images)
from routes.reviews import reviews_of, save_review

bp = Blueprint('listings', __name__, url_prefix='/api')
CATEGORIES = ('Books', 'Gadgets', 'Notes', 'Furniture', 'Clothing', 'Other')
CONDITIONS = ('Like New', 'Good', 'Fair', 'Poor')


def with_people(docs, shape):
    people = users_by_id(get_db(), [d['user_id'] for d in docs])
    return [shape(d, people.get(d['user_id'])) for d in docs]


def hostel_shape(h, owner):
    return {'id': str(h['_id']), 'name': h.get('name', ''), 'location': h.get('location', ''), 'price': h.get('price', 0),
            'gender': h.get('gender', ''), 'facilities': [f.strip() for f in str(h.get('facilities') or '').split(',') if f.strip()],
            'images': images(h), 'owner': person(owner, h.get('user_id')), 'created': iso(h.get('created_at'))}


def item_shape(m, seller):
    return {'id': str(m['_id']), 'title': m.get('title', ''), 'description': m.get('description', ''), 'price': m.get('price', 0),
            'category': m.get('category', ''), 'condition': m.get('condition', ''), 'status': m.get('status', 'available'),
            'images': images(m), 'seller': person(seller, m.get('user_id')), 'created': iso(m.get('created_at'))}


# ── Hostels ──────────────────────────────────────────────────────────────────

@bp.get('/hostels')
@login_required
def hostels():
    db, args, q = get_db(), request.args, {}
    saved = {b['hostel_id'] for b in db.hostel_bookmarks.find({'user_id': my_id()})}
    if args.get('q'):
        q['$or'] = [{'name': contains(args['q'])}, {'location': contains(args['q'])}]
    if args.get('gender'):
        q['gender'] = args['gender']
    if args.get('saved'):
        q['_id'] = {'$in': [o for o in map(to_oid, saved) if o]}
    rows = with_people(list(db.hostels.find(q).sort('created_at', -1).limit(200)), hostel_shape)
    ids = [r['id'] for r in rows]
    stars = {s['_id']: s for s in db.reviews.aggregate([
        {'$match': {'target_type': 'HOSTEL', 'target_id': {'$in': ids}}},
        {'$group': {'_id': '$target_id', 'avg': {'$avg': '$rating'}, 'n': {'$sum': 1}}}])}
    for r in rows:
        s = stars.get(r['id'])
        r.update(saved=r['id'] in saved, rating=round(s['avg'], 1) if s else None, reviews=s['n'] if s else 0)
    return jsonify(hostels=rows)


@bp.post('/hostels')
@login_required
def add_hostel():
    limit('post', my_id(), 15, 3600)
    doc = {'user_id': my_id(), 'name': field('name', max_len=100), 'location': field('location', max_len=300),
           'price': number('price', 'Rent', high=500000), 'gender': field('gender', choices=('Male', 'Female', 'Any')),
           'facilities': field('facilities', max_len=300, required=False), 'contact': field('contact', max_len=40),
           'image_urls': save_images('images', 'hostels'), 'created_at': now()}
    return jsonify(id=str(get_db().hostels.insert_one(doc).inserted_id)), 201


@bp.get('/hostels/<hostel_id>')
@login_required
def hostel(hostel_id):
    db = get_db()
    doc = find_or_404(db.hostels, hostel_id, 'Hostel')
    row = with_people([doc], hostel_shape)[0]
    row['contact'] = doc.get('contact', '')
    row['saved'] = bool(db.hostel_bookmarks.find_one({'user_id': my_id(), 'hostel_id': hostel_id}))
    return jsonify(hostel=row, reviews=reviews_of('HOSTEL', hostel_id))


@bp.post('/hostels/<hostel_id>/save')
@login_required
def bookmark(hostel_id):
    db = get_db()
    find_or_404(db.hostels, hostel_id, 'Hostel')
    key = {'user_id': my_id(), 'hostel_id': hostel_id}
    if db.hostel_bookmarks.find_one_and_delete(key):
        return jsonify(saved=False)
    db.hostel_bookmarks.update_one(key, {'$setOnInsert': {'created_at': now()}}, upsert=True)
    return jsonify(saved=True)


@bp.delete('/hostels/<hostel_id>')
@login_required
def remove_hostel(hostel_id):
    db = get_db()
    doc = find_or_404(db.hostels, hostel_id, 'Hostel')
    own_or_403(doc)
    db.hostels.delete_one({'_id': doc['_id']})
    db.hostel_bookmarks.delete_many({'hostel_id': hostel_id})
    return jsonify(ok=True)


# ── Marketplace ──────────────────────────────────────────────────────────────

@bp.get('/items')
@login_required
def items():
    args, q = request.args, {'status': 'available'}
    if args.get('q'):
        q['$or'] = [{'title': contains(args['q'])}, {'description': contains(args['q'])}]
    if args.get('category'):
        q['category'] = args['category']
    return jsonify(items=with_people(list(get_db().marketplace.find(q).sort('created_at', -1).limit(200)), item_shape))


@bp.post('/items')
@login_required
def add_item():
    limit('post', my_id(), 15, 3600)
    doc = {'user_id': my_id(), 'title': field('title', max_len=100), 'description': field('description', max_len=2000),
           'price': number('price'), 'category': field('category', choices=CATEGORIES),
           'condition': field('condition', choices=CONDITIONS), 'status': 'available',
           'image_urls': save_images('images', 'marketplace'), 'created_at': now()}
    return jsonify(id=str(get_db().marketplace.insert_one(doc).inserted_id)), 201


@bp.get('/items/<item_id>')
@login_required
def item(item_id):
    db = get_db()
    doc = find_or_404(db.marketplace, item_id, 'Item')
    more = list(db.marketplace.find({'status': 'available', 'category': doc.get('category'), '_id': {'$ne': doc['_id']}})
                .sort('created_at', -1).limit(4))
    return jsonify(item=with_people([doc], item_shape)[0], more=with_people(more, item_shape))


@bp.post('/items/<item_id>/sold')
@login_required
def sold(item_id):
    doc = find_or_404(get_db().marketplace, item_id, 'Item')
    own_or_403(doc)
    if doc.get('status') == 'flagged':
        raise ApiError('This item was reported and is being checked.', 409)
    get_db().marketplace.update_one({'_id': doc['_id']}, {'$set': {'status': 'sold'}})
    return jsonify(ok=True)


@bp.post('/items/<item_id>/report')
@login_required
def report(item_id):
    db = get_db()
    doc = find_or_404(db.marketplace, item_id, 'Item')
    if doc['user_id'] == my_id():
        raise ApiError('This is your own item.')
    before = db.item_reports.find_one_and_update(
        {'reporter_id': my_id(), 'item_id': item_id},
        {'$setOnInsert': {'reason': field('reason', max_len=60), 'status': 'pending', 'created_at': now()}}, upsert=True)
    if before:
        raise ApiError('You already reported this item.', 409)
    # Three different students hide an item. Before, one student could do it alone.
    if len(db.item_reports.distinct('reporter_id', {'item_id': item_id})) >= 3 and doc.get('status') == 'available':
        db.marketplace.update_one({'_id': doc['_id']}, {'$set': {'status': 'flagged'}})
    return jsonify(ok=True)


@bp.post('/reviews')
@login_required
def review():
    limit('review', my_id(), 20, 3600)
    return jsonify(reviews=save_review(), by=current_user()['full_name'])
