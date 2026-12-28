"""MongoDB connection, shared by every request."""
import os

from bson import ObjectId
from bson.errors import InvalidId
from dotenv import load_dotenv
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import PyMongoError

load_dotenv()

_client = None
_indexes_ready = False


def get_db():
    global _client, _indexes_ready
    if _client is None:
        _client = MongoClient(
            os.environ.get('MONGO_URI', 'mongodb://localhost:27017/campusconnect'),
            maxPoolSize=5, serverSelectionTimeoutMS=5000, connectTimeoutMS=5000,
            socketTimeoutMS=10000, retryWrites=True)
    db = _client.get_database(os.environ.get('MONGO_DB', 'campusconnect'))
    if not _indexes_ready:
        _indexes_ready = True  # once per cold start
        _make_indexes(db)
    return db


def _make_indexes(db):
    wanted = [
        (db.rate_limits, 'expires_at', {'expireAfterSeconds': 0}),
        (db.otp_codes, 'expires_at', {'expireAfterSeconds': 0}),
        (db.past_papers, [('created_at', DESCENDING)], {}),
        (db.past_papers, [('course_code', ASCENDING)], {}),
        (db.messages, [('sender_id', ASCENDING), ('receiver_id', ASCENDING)], {}),
        (db.messages, [('receiver_id', ASCENDING), ('is_read', ASCENDING)], {}),
        (db.notifications, [('user_id', ASCENDING), ('created_at', DESCENDING)], {}),
        (db.rides, [('status', ASCENDING), ('created_at', DESCENDING)], {}),
        (db.marketplace, [('status', ASCENDING), ('created_at', DESCENDING)], {}),
        (db.event_rsvps, [('event_id', ASCENDING)], {}),
        (db.ride_requests, [('ride_id', ASCENDING), ('user_id', ASCENDING)], {}),
        (db.reviews, [('target_type', ASCENDING), ('target_id', ASCENDING)], {}),
    ]
    for collection, keys, options in wanted:
        try:
            collection.create_index(keys, **options)
        except PyMongoError as e:  # an index that exists with other options must not stop the site
            print(f'Index on {collection.name} skipped: {type(e).__name__}')


def to_oid(value):
    """ObjectId, or None when the text is not a valid id."""
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError):
        return None


def users_by_id(db, user_ids):
    """Many users in one query: {id: user}."""
    oids = [o for o in map(to_oid, set(user_ids)) if o]
    if not oids:
        return {}
    fields = {'full_name': 1, 'profile_pic': 1}
    return {str(u['_id']): u for u in db.users.find({'_id': {'$in': oids}}, fields)}
