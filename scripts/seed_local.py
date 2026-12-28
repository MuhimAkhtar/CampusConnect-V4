"""Sample data for a database on this computer:  python scripts/seed_local.py
It clears the database first, so it refuses to touch any other server."""
import os
import sys
from datetime import timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from database import get_db  # noqa: E402
from helpers import hash_password, now  # noqa: E402

uri = os.environ.get('MONGO_URI', '')
if not uri.startswith(('mongodb://localhost', 'mongodb://127.0.0.1')) or os.environ.get('MONGO_DB', 'campusconnect') == 'campusconnect':
    sys.exit('Stopped: set MONGO_URI to localhost and MONGO_DB to a test name such as cc_dev.')

db = get_db()
for name in db.list_collection_names():
    db[name].delete_many({})

names = ['Ayesha Khan', 'Bilal Ahmed', 'Hira Malik', 'Usman Tariq']
ids = [str(db.users.insert_one({'full_name': n, 'email': f'{n.split()[0].lower()}@student.comsats.edu.pk', 'password': hash_password('testpass1'),
                                'university': 'COMSATS University Islamabad', 'created_at': now()}).inserted_id) for n in names]
today = now().replace(hour=0, minute=0, second=0, microsecond=0)
COURSES = [('Object Oriented Programming', 'CSC241'), ('Discrete Structures', 'CSC102'), ('Database Systems', 'CSC270'), ('Digital Logic Design', 'EE241'),
           ('Information Security', 'CSC232'), ('Islamic Studies', 'HUM112'), ('Operating Systems', 'CSC322'), ('Calculus and Analytic Geometry', 'MTH104'),
           ('Linear Algebra', 'MTH231'), ('Artificial Intelligence', 'CSC462'), ('Expository Writing', 'HUM120'), ('Applied Physics for Engineers', 'PHY121')]
n = 0
for i, (subject, code) in enumerate(COURSES):
    for year in range(2021 + i % 3, 2027):
        for kind in ('Mid', 'Final')[:1 + (year + i) % 2]:
            n += 1
            db.past_papers.insert_one({'user_id': ids[n % 4], 'subject': subject, 'course_code': code, 'exam_year': year, 'exam_type': kind,
                                       'semester': f"{'FA' if n % 2 else 'SP'}{year % 100}", 'instructor_name': 'Dr. Sample' if n % 5 == 0 else '',
                                       'file_url': '/static/uploads/sample.pdf', 'created_at': now() - timedelta(hours=n)})
for i, (a, b, days, time, seats, price) in enumerate([('Saddar, Rawalpindi', 'COMSATS University Islamabad', 1, '07:45', 3, 150), ('COMSATS University Islamabad', 'F-10 Markaz, Islamabad', 1, '16:30', 2, 200),
                                                    ('Bahria Town Phase 7', 'COMSATS University Islamabad', 2, '08:00', 4, 250), ('COMSATS University Islamabad', 'Faizabad', 3, '17:15', 1, 0)]):
    db.rides.insert_one({'user_id': ids[i % 4], 'from_location': a, 'to_location': b, 'ride_date': today + timedelta(days=days), 'ride_time': time, 'seats_available': seats,
                         'price_per_seat': price, 'status': 'active', 'distance_km': 14.2 + i, 'duration_mins': 28 + i, 'created_at': now(),
                         'pickup_lat': 33.5969, 'pickup_lng': 73.0528, 'dropoff_lat': 33.6518, 'dropoff_lng': 73.1565})
for i, (name, place, price, gender, extras) in enumerate([('Al-Rehman Boys Hostel', 'Koral Town, Islamabad', 14000, 'Male', 'WiFi, Laundry, Generator'), ('Margalla Girls Residency', 'Chak Shahzad, Islamabad', 22000, 'Female', 'WiFi, AC, Security, Cafeteria'),
                                                       ('Park Road Lodge', 'Park Road, Islamabad', 18000, 'Any', 'WiFi, Parking, Study Room')]):
    db.hostels.insert_one({'user_id': ids[i], 'name': name, 'location': place, 'price': price, 'gender': gender, 'facilities': extras, 'contact': '0300-0000000', 'image_urls': [], 'created_at': now()})
for i, (t, d, p, c, k) in enumerate([('Calculus textbook, 10th edition', 'Clean copy with a few pencil notes.', 900, 'Books', 'Good'), ('Casio fx-991 calculator', 'Works well. Cover included.', 3500, 'Gadgets', 'Like New'),
                                     ('OOP handwritten notes', 'Full semester, scanned and printed.', 300, 'Notes', 'Good'), ('Study table', 'Wooden, one drawer.', 5500, 'Furniture', 'Fair'), ('COMSATS hoodie, size M', 'Worn twice.', 1800, 'Clothing', 'Like New')]):
    db.marketplace.insert_one({'user_id': ids[(i + 1) % 4], 'title': t, 'description': d, 'price': p, 'category': c, 'condition': k, 'status': 'available', 'image_urls': [], 'created_at': now()})
for i, (t, v, c, days) in enumerate([('Speed programming contest', 'CS Block, Lab 4', 'Academic', 4), ('Spring sports gala', 'Main ground', 'Sports', 9), ('Resume clinic with alumni', 'Seminar hall', 'Career', 12)]):
    eid = str(db.events.insert_one({'user_id': ids[i], 'title': t, 'description': 'Open to every department. Bring your student card.', 'event_date': (today + timedelta(days=days)).strftime('%Y-%m-%d'),
                                    'event_time': '15:00', 'venue': v, 'category': c, 'image_url': None, 'registration_link': '', 'created_at': now()}).inserted_id)
    db.event_rsvps.insert_one({'user_id': ids[3], 'event_id': eid, 'rsvp_type': 'going', 'created_at': now()})
for i, (t, k, l, d) in enumerate([('Black HP laptop charger', 'Lost', 'Library, first floor', 'Left near the window seats on Monday.'), ('Laptop power adapter', 'Found', 'Library reception', 'HP adapter, black cable.'),
                                  ('Brown leather wallet', 'Lost', 'Cafeteria', 'Has my student card inside.'), ('Blue water bottle', 'Found', 'CS Block', 'Steel bottle with stickers.')]):
    db.lost_found.insert_one({'user_id': ids[i], 'title': t, 'type': k, 'location': l, 'description': d, 'image_url': None, 'status': 'active', 'created_at': now()})
db.messages.insert_one({'sender_id': ids[1], 'receiver_id': ids[0], 'message': 'Salam! Is the calculus book still available?', 'is_read': False, 'created_at': now()})
os.makedirs('static/uploads', exist_ok=True)
with open('static/uploads/sample.pdf', 'wb') as f:
    f.write(b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')
print('Ready. Log in with ayesha@student.comsats.edu.pk and testpass1')
