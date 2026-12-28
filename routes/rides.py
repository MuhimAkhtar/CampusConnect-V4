"""Shared rides: post, ask for a seat, accept or decline."""
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request
from pymongo import ReturnDocument

from database import get_db, users_by_id
from helpers import ApiError, contains, field, find_or_404, iso, limit, login_required, my_id, notify, now, number, own_or_403, person
from routes.reviews import reviews_of

bp = Blueprint('rides', __name__, url_prefix='/api/rides')
PKT = timedelta(hours=5)


def leaves_at(ride):
    """Local Pakistan time of departure, or None when it cannot be read."""
    day, clock = ride.get('ride_date'), str(ride.get('ride_time') or '').strip()
    if not isinstance(day, datetime):
        return None
    for style in ('%H:%M', '%I:%M %p'):
        try:
            t = datetime.strptime(clock, style)
            return day.replace(hour=t.hour, minute=t.minute)
        except ValueError:
            pass
    return day + timedelta(hours=23)


def still_open(ride):
    at = leaves_at(ride)
    return at is None or at + timedelta(hours=1) >= now() + PKT


def shape(ride, driver):
    at = leaves_at(ride)
    return {
        'id': str(ride['_id']), 'from': ride.get('from_location', ''), 'to': ride.get('to_location', ''),
        'leaves': at.isoformat() if at else None, 'time': ride.get('ride_time', ''),
        'seats': max(0, ride.get('seats_available', 0)), 'price': ride.get('price_per_seat', 0),
        'status': ride.get('status', 'active'), 'km': ride.get('distance_km'), 'mins': ride.get('duration_mins'),
        'pickup': [ride['pickup_lat'], ride['pickup_lng']] if ride.get('pickup_lat') and ride.get('pickup_lng') else None,
        'dropoff': [ride['dropoff_lat'], ride['dropoff_lng']] if ride.get('dropoff_lat') and ride.get('dropoff_lng') else None,
        'driver': person(driver, ride.get('user_id')), 'created': iso(ride.get('created_at')),
    }


def open_rides(query=None, most=100):
    """Rides that have not left yet, soonest first."""
    db = get_db()
    recent = {'$or': [{'ride_date': {'$gte': now() - timedelta(days=2)}}, {'ride_date': None}]}
    docs = db.rides.find({'$and': [{'status': 'active'}, recent, query or {}]}).sort('ride_date', 1).limit(300)
    docs = [r for r in docs if still_open(r)][:most]
    people = users_by_id(db, [r['user_id'] for r in docs])
    return [shape(r, people.get(r['user_id'])) for r in docs]


@bp.get('')
@login_required
def index():
    q = request.args.get('q', '').strip()
    return jsonify(rides=open_rides({'$or': [{'from_location': contains(q)}, {'to_location': contains(q)}]} if q else None))


@bp.post('')
@login_required
def create():
    limit('post', my_id(), 15, 3600)
    start, end = field('from', 'Pickup', 300), field('to', 'Drop-off', 300)
    if start.lower() == end.lower():
        raise ApiError('Pickup and drop-off cannot be the same.')
    try:
        day = datetime.strptime(field('date'), '%Y-%m-%d')
        datetime.strptime(field('time'), '%H:%M')
    except ValueError:
        raise ApiError('Please pick a valid date and time.')
    ride = {
        'user_id': my_id(), 'from_location': start, 'to_location': end, 'ride_date': day, 'ride_time': field('time'),
        'seats_available': number('seats', low=1, high=6, whole=True), 'price_per_seat': number('price', high=20000),
        'status': 'active', 'created_at': now(),
        'pickup_lat': number('pickup_lat', low=-90, high=90, required=False),
        'pickup_lng': number('pickup_lng', low=-180, high=180, required=False),
        'dropoff_lat': number('dropoff_lat', low=-90, high=90, required=False),
        'dropoff_lng': number('dropoff_lng', low=-180, high=180, required=False),
        'distance_km': number('km', required=False), 'duration_mins': number('mins', required=False, whole=True),
    }
    if leaves_at(ride) < now() + PKT:
        raise ApiError('That time has already passed.')
    return jsonify(id=str(get_db().rides.insert_one(ride).inserted_id)), 201


@bp.get('/<ride_id>')
@login_required
def detail(ride_id):
    db = get_db()
    ride = find_or_404(db.rides, ride_id, 'Ride')
    asks = list(db.ride_requests.find({'ride_id': ride_id}).sort('created_at', 1))
    people = users_by_id(db, [ride['user_id']] + [a['user_id'] for a in asks])
    mine = next((a.get('status', 'pending') for a in asks if a['user_id'] == my_id()), None)
    driver = ride['user_id'] == my_id()
    return jsonify(
        ride=shape(ride, people.get(ride['user_id'])), open=ride.get('status') == 'active' and still_open(ride),
        my_request=mine, reviews=reviews_of('RIDE', ride_id),
        # Only the driver sees who asked
        requests=[{'user': person(people.get(a['user_id']), a['user_id']), 'status': a.get('status', 'pending'),
                   'at': iso(a.get('created_at'))} for a in asks] if driver else [])


@bp.post('/<ride_id>/request')
@login_required
def ask(ride_id):
    db = get_db()
    ride = find_or_404(db.rides, ride_id, 'Ride')
    if ride['user_id'] == my_id():
        raise ApiError('This is your own ride.')
    if ride.get('status') != 'active' or not still_open(ride):
        raise ApiError('This ride is closed.', 409)
    if ride.get('seats_available', 0) < 1:
        raise ApiError('This ride is full.', 409)
    before = db.ride_requests.find_one_and_update(
        {'ride_id': ride_id, 'user_id': my_id()},
        {'$setOnInsert': {'status': 'pending', 'created_at': now()}}, upsert=True)
    if before:
        raise ApiError('You already asked for this ride.', 409)
    from helpers import current_user
    notify(ride['user_id'], 'New ride request', f"{current_user()['full_name']} asked for a seat on your ride.",
           'ride_request', f'/rides/{ride_id}')
    return jsonify(status='pending')


@bp.delete('/<ride_id>/request')
@login_required
def take_back(ride_id):
    db = get_db()
    ride = find_or_404(db.rides, ride_id, 'Ride')
    gone = db.ride_requests.find_one_and_delete({'ride_id': ride_id, 'user_id': my_id(), 'status': {'$ne': 'rejected'}})
    if not gone:
        raise ApiError('There is no request to cancel.', 404)
    if gone.get('status') == 'approved':
        db.ride_passengers.delete_one({'ride_id': ride_id, 'user_id': my_id()})
        db.rides.update_one({'_id': ride['_id']}, {'$inc': {'seats_available': 1}})
        notify(ride['user_id'], 'A passenger left', 'A seat on your ride is free again.', 'ride_request', f'/rides/{ride_id}')
    return jsonify(status=None)


@bp.post('/<ride_id>/answer')
@login_required
def answer(ride_id):
    db = get_db()
    ride = find_or_404(db.rides, ride_id, 'Ride')
    own_or_403(ride)
    who, choice = field('user_id'), field('choice', choices=('approved', 'rejected'))
    pending = {'ride_id': ride_id, 'user_id': who, 'status': 'pending'}
    if not db.ride_requests.find_one(pending):
        raise ApiError('This request was already answered.', 409)
    if choice == 'approved':  # take the seat first, so two accepts can never go below zero
        seat = db.rides.find_one_and_update({'_id': ride['_id'], 'seats_available': {'$gt': 0}},
                                            {'$inc': {'seats_available': -1}}, return_document=ReturnDocument.AFTER)
        if not seat:
            raise ApiError('No seats left.', 409)
        if not db.ride_requests.find_one_and_update(pending, {'$set': {'status': choice}}):
            db.rides.update_one({'_id': ride['_id']}, {'$inc': {'seats_available': 1}})
            raise ApiError('This request was already answered.', 409)
        db.ride_passengers.insert_one({'ride_id': ride_id, 'user_id': who, 'status': 'confirmed', 'joined_at': now()})
        notify(who, 'You got the seat!', 'The driver accepted your request.', 'ride_request', f'/rides/{ride_id}')
    elif db.ride_requests.find_one_and_update(pending, {'$set': {'status': choice}}):
        notify(who, 'Ride request declined', 'The driver could not take you this time.', 'ride_request', f'/rides/{ride_id}')
    return jsonify(status=choice)


@bp.delete('/<ride_id>')
@login_required
def cancel(ride_id):
    db = get_db()
    ride = find_or_404(db.rides, ride_id, 'Ride')
    own_or_403(ride)
    if ride.get('status') == 'active':
        db.rides.update_one({'_id': ride['_id']}, {'$set': {'status': 'cancelled'}})
        for a in db.ride_requests.find({'ride_id': ride_id, 'status': {'$in': ['pending', 'approved']}}):
            notify(a['user_id'], 'Ride cancelled', f"The ride to {ride['to_location'][:60]} was cancelled.", 'ride_request', f'/rides/{ride_id}')
    return jsonify(ok=True)
