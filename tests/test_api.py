"""API tests on a throwaway local database:  python -m unittest discover tests"""
import hashlib
import io
import json
import os
import re
import sys
import unittest
from datetime import timedelta
from unittest.mock import patch

os.environ.update(MONGO_URI=os.environ.get('TEST_MONGO_URI', 'mongodb://127.0.0.1:27017'), MONGO_DB=f'cc_test_{os.getpid()}',
                  MAIL_PASSWORD='', R2_ACCOUNT_ID='', SECRET_KEY='a-secret-only-for-these-tests')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pymongo.errors import PyMongoError  # noqa: E402

import app as site  # noqa: E402
import database  # noqa: E402
from helpers import now  # noqa: E402

HEAD = {'X-CampusConnect': '1'}
DB = database.get_db()


def tearDownModule():
    DB.client.drop_database(os.environ['MONGO_DB'])


class Base(unittest.TestCase):
    def setUp(self):
        for name in DB.list_collection_names():
            DB[name].delete_many({})
        self.mails = []
        p = patch('routes.auth.send_code', lambda to, name, code, reset=False: self.mails.append((to, code)) or True)
        p.start()
        self.addCleanup(p.stop)

    def client(self):
        return site.app.test_client()

    def user(self, name, password='longenough'):
        c, email = self.client(), f'{name.lower()}@student.comsats.edu.pk'
        uid = str(DB.users.insert_one({'full_name': name, 'email': email, 'password': hashlib.sha256(password.encode()).hexdigest(), 'created_at': now()}).inserted_id)
        self.assertEqual(self.post(c, '/api/auth/login', email=email, password=password).status_code, 200)
        c.uid, c.email = uid, email
        return c

    def post(self, c, url, **data):
        return c.post(url, json=data, headers=HEAD)

    def ride(self, c, **more):
        day = (now() + timedelta(days=2)).strftime('%Y-%m-%d')
        return self.post(c, '/api/rides', **{'from': 'Saddar', 'to': 'COMSATS', 'date': day, 'time': '08:00', 'seats': 1, 'price': 100, **more})


class Auth(Base):
    def test_register_and_code_stays_on_server(self):
        c = self.client()
        r = self.post(c, '/api/auth/register', name='New Student', email='new@gmail.com', password='longenough')
        self.assertEqual(r.status_code, 200)
        code = self.mails[0][1]
        cookie = site.app.session_interface.get_signing_serializer(site.app).loads(c.get_cookie('cc_session').value)
        self.assertNotIn(code, str(cookie))
        self.assertNotIn(code, r.text)
        self.assertNotIn(code, str(DB.otp_codes.find_one()))
        self.assertEqual(self.post(c, '/api/auth/verify', code='000000' if code != '000000' else '1').status_code, 400)
        self.assertEqual(self.post(c, '/api/auth/verify', code=code).status_code, 200)
        self.assertEqual(c.get('/api/auth/me').json['user']['name'], 'New Student')

    def test_code_dies_after_five_tries(self):
        c = self.client()
        self.post(c, '/api/auth/register', name='New Student', email='new@gmail.com', password='longenough')
        code = self.mails[0][1]
        for _ in range(5):
            self.post(c, '/api/auth/verify', code='x')
        self.assertEqual(self.post(c, '/api/auth/verify', code=code).status_code, 400)

    def test_icons_are_served(self):
        page = self.client().get('/').get_data(as_text=True)
        for path in ['/favicon.ico', '/static/logo.svg', '/static/icon-192.png', '/static/og-image.jpg']:
            with self.client().get(path) as r:
                self.assertEqual((r.status_code, r.mimetype.split('/')[0]), (200, 'image'), path)
            self.assertIn(path, page)

    def test_email_rules(self):
        for email, status in [('a@evil.com', 400), ('a@comsats.edu.pk.evil.com', 400), ('a@notcomsats.edu.pk', 400), ('a b@gmail.com', 400), ('x@isbstudent.comsats.edu.pk', 200)]:
            self.assertEqual(self.post(self.client(), '/api/auth/register', name='Some One', email=email, password='longenough').status_code, status, email)

    def test_old_password_is_upgraded(self):
        c = self.user('Old')
        self.assertTrue(DB.users.find_one({'email': c.email})['password'].startswith('scrypt:'))
        self.assertEqual(self.post(self.client(), '/api/auth/login', email=c.email, password='longenough').status_code, 200)
        self.assertEqual(self.post(self.client(), '/api/auth/login', email=c.email, password='wrong').status_code, 401)

    def test_reset_signs_out_other_devices(self):
        old, c = self.user('Amna'), self.client()
        self.post(c, '/api/auth/forgot', email=old.email)
        self.assertEqual(self.post(c, '/api/auth/reset', code=self.mails[0][1], password='brandnewpass').status_code, 200)
        self.assertIsNone(old.get('/api/auth/me').json['user'])
        self.assertEqual(self.post(self.client(), '/api/auth/login', email=old.email, password='brandnewpass').status_code, 200)

    def test_forgot_tells_when_there_is_no_account(self):
        a = self.user('Real')
        self.assertEqual(self.post(self.client(), '/api/auth/forgot', email=a.email).status_code, 200)
        ghost = self.post(self.client(), '/api/auth/forgot', email='ghost@gmail.com')
        self.assertEqual(ghost.status_code, 404)
        self.assertIn('No account', ghost.json['error'])
        self.assertEqual(len(self.mails), 1)

    def test_login_limit(self):
        codes = [self.post(self.client(), '/api/auth/login', email='x@gmail.com', password='nope').status_code for _ in range(12)]
        self.assertEqual(codes[-1], 429)

    def test_csrf_and_forged_cookie(self):
        c = self.user('Sara')
        self.assertEqual(c.post('/api/rides', json={}).status_code, 403)
        from flask import Flask
        fake = Flask('x')
        fake.secret_key = 'campusconnect_super_secret_2024_xyz'
        cookie = fake.session_interface.get_signing_serializer(fake).dumps({'user_id': c.uid, 'v': 0})
        bad = self.client()
        bad.set_cookie('cc_session', cookie)
        self.assertIsNone(bad.get('/api/auth/me').json['user'])

    def test_published_key_is_never_used(self):
        with patch.dict(os.environ, SECRET_KEY='campusconnect_super_secret_2024_xyz', MONGO_URI='mongodb+srv://u:p@host/db'):
            self.assertNotIn(site.secret_key(), site.PUBLIC_KEYS)


class Rides(Base):
    def test_full_flow(self):
        driver, rider, other = self.user('Driver'), self.user('Rider'), self.user('Other')
        rid = self.ride(driver).json['id']
        self.assertEqual(self.post(rider, f'/api/rides/{rid}/request').status_code, 200)
        self.assertEqual(self.post(rider, f'/api/rides/{rid}/request').status_code, 409)
        self.assertEqual(self.post(driver, f'/api/rides/{rid}/request').status_code, 400)
        self.post(other, f'/api/rides/{rid}/request')
        self.assertEqual(self.post(rider, f'/api/rides/{rid}/answer', user_id=rider.uid, choice='approved').status_code, 403)
        self.assertEqual(other.get(f'/api/rides/{rid}').json['requests'], [])
        self.assertEqual(self.post(driver, f'/api/rides/{rid}/answer', user_id=rider.uid, choice='approved').status_code, 200)
        self.assertEqual(self.post(driver, f'/api/rides/{rid}/answer', user_id=other.uid, choice='approved').status_code, 409)
        self.assertEqual(driver.get(f'/api/rides/{rid}').json['ride']['seats'], 0)
        self.assertEqual(rider.delete(f'/api/rides/{rid}/request', headers=HEAD).status_code, 200)
        self.assertEqual(driver.get(f'/api/rides/{rid}').json['ride']['seats'], 1)
        self.assertEqual(rider.delete(f'/api/rides/{rid}', headers=HEAD).status_code, 403)
        self.assertEqual(driver.delete(f'/api/rides/{rid}', headers=HEAD).status_code, 200)
        self.assertEqual(rider.get('/api/rides').json['rides'], [])

    def test_bad_input(self):
        c = self.user('Driver')
        for bad in ({'seats': 'nan'}, {'seats': -1}, {'price': 'abc'}, {'date': '2020-01-01'}, {'time': '99:99'}, {'to': 'saddar'}, {'from': ''}):
            self.assertEqual(self.ride(c, **bad).status_code, 400, bad)
        self.assertEqual(c.get('/api/rides/not-an-id').status_code, 404)
        self.ride(c)
        self.assertEqual(c.get('/api/rides?q=(((').json['rides'], [])

    def test_old_time_format(self):
        c = self.user('Driver')
        DB.rides.insert_one({'user_id': c.uid, 'from_location': 'A', 'to_location': 'B', 'ride_date': now() + timedelta(days=3), 'ride_time': '08:00 AM', 'status': 'active'})
        self.assertIn('T08:00', c.get('/api/rides').json['rides'][0]['leaves'])


class Posts(Base):
    def test_hostel(self):
        a, b = self.user('Owner'), self.user('Viewer')
        r = self.post(a, '/api/hostels', name='H', location='L', price=9000, gender='Male', facilities='WiFi, AC', contact='0300')
        hid = r.json['id']
        self.assertTrue(self.post(b, f'/api/hostels/{hid}/save').json['saved'])
        self.assertEqual(len(b.get('/api/hostels?saved=1').json['hostels']), 1)
        self.assertEqual(self.post(a, '/api/reviews', kind='HOSTEL', target=hid, rating=5).status_code, 400)
        self.assertEqual(self.post(b, '/api/reviews', kind='HOSTEL', target=hid, rating=9).status_code, 400)
        self.post(b, '/api/reviews', kind='HOSTEL', target=hid, rating=4, text='ok')
        self.assertEqual(self.post(b, '/api/reviews', kind='HOSTEL', target=hid, rating=2).json['reviews'][0]['rating'], 2)
        self.assertEqual(b.delete(f'/api/hostels/{hid}', headers=HEAD).status_code, 403)
        self.assertEqual(a.delete(f'/api/hostels/{hid}', headers=HEAD).status_code, 200)

    def test_item_reports_need_three_people(self):
        seller = self.user('Seller')
        iid = self.post(seller, '/api/items', title='Book', description='d', price=5, category='Books', condition='Good').json['id']
        first = self.user('Aone')
        self.assertEqual(self.post(first, f'/api/items/{iid}/report', reason='Spam').status_code, 200)
        self.assertEqual(self.post(first, f'/api/items/{iid}/report', reason='Spam').status_code, 409)
        self.assertEqual(len(first.get('/api/items').json['items']), 1)
        for n in ('Btwo', 'Cthree'):
            self.post(self.user(n), f'/api/items/{iid}/report', reason='Spam')
        self.assertEqual(first.get('/api/items').json['items'], [])
        self.assertEqual(self.post(first, f'/api/items/{iid}/sold').status_code, 403)

    def test_event(self):
        a, b = self.user('Host'), self.user('Guest')
        base = dict(title='Gala', description='d', date=(now() + timedelta(days=5)).strftime('%Y-%m-%d'), venue='V', category='Sports')
        self.assertEqual(self.post(a, '/api/events', **base, link='javascript:alert(1)').status_code, 400)
        eid = self.post(a, '/api/events', **base).json['id']
        self.assertEqual(self.post(b, f'/api/events/{eid}/rsvp', choice='going').json['going'], 1)
        self.assertEqual(self.post(b, f'/api/events/{eid}/rsvp', choice='interested').json['going'], 0)
        self.assertEqual(b.delete(f'/api/events/{eid}', headers=HEAD).status_code, 403)
        self.assertEqual(DB.event_rsvps.count_documents({}), 1)

    def test_lost_found(self):
        a, b = self.user('Loser'), self.user('Finder')
        one = self.post(a, '/api/lost-found', title='Charger', description='HP', type='Lost', location='Lib').json['id']
        self.post(b, '/api/lost-found', title='Adapter', description='HP', type='Found', location='Lib')
        self.assertEqual(len(a.get(f'/api/lost-found/{one}').json['candidates']), 1)
        self.assertEqual(self.post(b, f'/api/lost-found/{one}/resolve').status_code, 403)
        self.assertEqual(self.post(a, f'/api/lost-found/{one}/resolve').status_code, 200)


class PapersAndPages(Base):
    def upload(self, c, body=b'%PDF-1.4 x', **more):
        data = {'subject': 'OOP <b>', 'code': 'csc-241', 'year': '2025', 'type': 'Mid', 'pdf': (io.BytesIO(body), 'x.pdf'), **more}
        with patch('helpers.os.makedirs'), patch('werkzeug.datastructures.FileStorage.save'):
            return c.post('/api/papers', data=data, headers=HEAD)

    def test_campus(self):
        c = self.user('Campus uploader')
        self.assertEqual(self.upload(c, campus='Mars').status_code, 400)
        self.upload(c, campus='Wah', teacher='Dr. Ali')
        self.upload(c, teacher='Dr. Sana Khan, Lahore campus')
        self.upload(c, teacher='Lahore campus')
        self.upload(c, teacher='Dr. Wahab')
        got = {(p['campus'], p['teacher']) for p in self.client().get('/api/papers').json['papers']}
        self.assertEqual(got, {('Wah', 'Dr. Ali'), ('Lahore', 'Dr. Sana Khan'), ('Lahore', ''), ('Islamabad', 'Dr. Wahab')})
        self.assertIn('2025 Lahore campus', self.client().get('/past-papers/csc241').text)

    def test_upload_and_pages(self):
        c = self.user('Uploader')
        self.assertEqual(self.upload(c, b'<html>not a pdf').status_code, 400)
        self.assertEqual(self.upload(c).json['slug'], 'csc241')
        anyone = self.client()
        self.assertEqual(len(anyone.get('/api/papers').json['papers']), 1)
        page = anyone.get('/past-papers/csc241')
        self.assertEqual(page.status_code, 200)
        self.assertIn('OOP &lt;b&gt;', page.text)
        self.assertNotIn('OOP <b>', page.text)
        self.assertNotIn('Set-Cookie', page.headers)
        self.assertEqual(anyone.get('/past-papers/CSC-241').status_code, 301)
        self.assertEqual(anyone.get('/past-papers/none999').status_code, 404)
        self.assertIn('/past-papers/csc241', anyone.get('/sitemap.xml').text)
        pid = anyone.get('/api/papers').json['papers'][0]['id']
        self.assertEqual(self.user('Another').delete(f'/api/papers/{pid}', headers=HEAD).status_code, 403)
        self.assertEqual(c.delete(f'/api/papers/{pid}', headers=HEAD).status_code, 200)

    def test_counts_for_search_engines_and_ai(self):
        c = self.user('Counter')
        self.assertEqual(self.client().get('/llms.txt').status_code, 200)
        self.assertEqual(self.client().get('/past-papers').status_code, 200)
        self.upload(c)
        page, guide = self.client().get('/past-papers').text, self.client().get('/llms.txt')
        n = len(self.client().get('/api/papers').json['papers'])
        self.assertIn(f'<title>COMSATS Past Papers: {n:,} Free', page)
        self.assertIn(f'has {n:,} COMSATS past papers for', page)
        for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', page):
            json.loads(block)
        self.assertIn(f'- Total: {n:,} past papers', guide.text)
        self.assertIn('text/plain', guide.headers['Content-Type'])
        with patch('routes.pages.all_papers', side_effect=PyMongoError('away')):
            self.assertEqual(self.client().get('/llms.txt').status_code, 503)

    def test_every_page(self):
        for url in ('/', '/past-papers', '/gpa-calculator', '/merit-calculator', '/login', '/register', '/robots.txt'):
            self.assertEqual(self.client().get(url).status_code, 200, url)
        self.assertIn('noindex', self.client().get('/rides').text)
        self.assertEqual(self.client().get('/whatever').status_code, 404)

    def test_info_pages_are_open_to_search_engines(self):
        c, sitemap = self.client(), self.client().get('/sitemap.xml').text
        for url, words in (('/about', 'Muhim Akhtar'), ('/contact', '+923156726811'), ('/privacy', 'Google Analytics')):
            r = c.get(url)
            self.assertEqual(r.status_code, 200, url)
            self.assertIn(words, r.text)
            self.assertIn(f'<link rel="canonical" href="https://www.cuiconnect.app{url}">', r.text)
            self.assertNotIn('noindex', r.text)
            self.assertIn(f'<loc>https://www.cuiconnect.app{url}</loc>', sitemap)
        self.assertEqual(c.get('/privacy-policy').headers['Location'], '/privacy')

    def test_search_engines_keep_pages_when_the_database_is_away(self):
        with patch('routes.pages.all_papers', side_effect=PyMongoError('away')):
            for url in ('/past-papers/csc241', '/sitemap.xml'):
                r = self.client().get(url)
                self.assertEqual((r.status_code, r.headers['Retry-After']), (503, '60'), url)
                self.assertNotIn('noindex', r.text)
            self.assertEqual(self.client().get('/past-papers').status_code, 200)

    def test_private_api_needs_login(self):
        for url in ('rides', 'hostels', 'items', 'events', 'lost-found', 'messages', 'alerts', 'profile', 'dashboard', 'search?q=a', 'people?q=ab'):
            self.assertEqual(self.client().get(f'/api/{url}').status_code, 401, url)


class Messages(Base):
    def test_chat(self):
        a, b, c = self.user('Alia'), self.user('Basit'), self.user('Chand')
        self.assertEqual(self.post(a, f'/api/messages/{b.uid}', text='salam').status_code, 201)
        self.post(a, f'/api/messages/{b.uid}', text='again')
        self.assertEqual(b.get('/api/auth/me').json['unread'], {'messages': 2, 'alerts': 1})
        self.assertEqual(b.get('/api/messages').json['chats'][0]['unread'], 2)
        chat = b.get(f'/api/messages/{a.uid}').json
        self.assertEqual([m['text'] for m in chat['messages']], ['salam', 'again'])
        self.assertEqual(b.get('/api/auth/me').json['unread'], {'messages': 0, 'alerts': 0})
        self.assertIsNotNone(a.get(f'/api/messages/{b.uid}').json['seen'])
        self.assertEqual(c.get(f'/api/messages/{a.uid}').json['messages'], [])
        self.assertEqual(self.post(a, f'/api/messages/{a.uid}', text='me').status_code, 400)
        self.assertEqual(self.post(a, '/api/messages/ffffffffffffffffffffffff', text='x').status_code, 404)

    def test_people_never_shows_email(self):
        a = self.user('Alia')
        self.user('Basit')
        found = a.get('/api/people?q=basit').json['people']
        self.assertEqual(len(found), 1)
        self.assertNotIn('email', found[0])

    def test_profile_and_search(self):
        a = self.user('Alia')
        self.assertEqual(self.post(a, '/api/profile', name='Alia Noor', bio='hi').json['user']['name'], 'Alia Noor')
        self.assertEqual(a.get('/api/profile').json['details']['bio'], 'hi')
        self.post(a, '/api/items', title='Red lamp', description='d', price=5, category='Other', condition='Good')
        self.assertEqual(len(a.get('/api/search?q=lamp').json['items']), 1)
        self.assertEqual(a.get('/api/dashboard').status_code, 200)


if __name__ == '__main__':
    unittest.main()
