"""Star reviews for rides and hostels."""
from database import get_db, users_by_id
from helpers import ApiError, current_user, field, find_or_404, iso, my_id, now, number, person


def reviews_of(kind, target_id):
    db = get_db()
    docs = list(db.reviews.find({'target_type': kind, 'target_id': target_id}).sort('created_at', -1).limit(50))
    people = users_by_id(db, [r['reviewer_id'] for r in docs])
    return [{'user': person(people.get(r['reviewer_id'])), 'rating': r.get('rating', 0), 'text': r.get('comments', ''),
             'at': iso(r.get('created_at')), 'mine': bool(current_user()) and r['reviewer_id'] == my_id()} for r in docs]


def save_review():
    db = get_db()
    kind, target = field('kind', choices=('RIDE', 'HOSTEL')), field('target')
    doc = find_or_404(db.rides if kind == 'RIDE' else db.hostels, target, 'Post')
    if doc['user_id'] == my_id():
        raise ApiError('You cannot review your own post.')
    db.reviews.update_one(
        {'reviewer_id': my_id(), 'target_type': kind, 'target_id': target},
        {'$set': {'rating': number('rating', low=1, high=5, whole=True), 'comments': field('text', 'Review', 600, required=False)},
         '$setOnInsert': {'created_at': now()}}, upsert=True)
    return reviews_of(kind, target)
