"""Every page address. Sends the React app with a ready title, description and text for search engines."""
import json
from html import escape
from pathlib import Path

from flask import Blueprint, current_app, redirect, request, Response
from pymongo.errors import PyMongoError

from routes.papers import all_papers, courses, slug

bp = Blueprint('pages', __name__)
SITE = 'https://www.cuiconnect.app'
SHELL = Path(__file__).parent.parent / 'templates' / 'app.html'
FAQ = [
    ('Are the COMSATS past papers free?', 'Yes. Every past paper on CampusConnect can be opened and downloaded for free, without an account.'),
    ('Who can join CampusConnect?', 'COMSATS students can sign up with a COMSATS email or a Gmail address. A code sent by email confirms the account.'),
    ('How is the COMSATS GPA worked out?', 'Quizzes count 15%, assignments 10%, the midterm 25% and the terminal exam 50%. The GPA calculator adds them up and gives the grade and grade points.'),
]
TEXT = json.loads((SHELL.parent / 'site_text.json').read_text(encoding='utf-8'))  # the React pages show the same words
PERSON = {'@type': 'Person', 'name': TEXT['person']['name'], 'email': TEXT['person']['email'], 'telephone': TEXT['person']['phone'],
          'affiliation': {'@type': 'CollegeOrUniversity', 'name': 'COMSATS University Islamabad'}}
MORE = '<p><a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy policy</a> · <a href="/past-papers">Past papers</a></p>'
PRIVATE = {'dashboard': 'Dashboard', 'rides': 'Rides', 'hostels': 'Hostels', 'marketplace': 'Marketplace', 'events': 'Events',
           'lost-found': 'Lost & Found', 'messages': 'Messages', 'notifications': 'Alerts', 'search': 'Search', 'profile': 'Profile', 'lms': 'SIS Portal'}


def paper_list(papers):
    return '<ul>' + ''.join(
        f'<li><a href="{escape(p["file"] or "#", True)}">{escape(p["subject"])} ({escape(p["code"])}) {escape(p["type"])} {escape(str(p["year"]))}{" " + escape(p["campus"]) + " campus" if p["campus"] else ""}</a></li>'
        for p in papers) + '</ul>'


def send(title, description, body='', path=None, data=None, status=200, index=True):
    url = SITE + (path if path is not None else request.path)
    head = [f'<title>{escape(title)}</title>', f'<meta name="description" content="{escape(description, True)}">',
            f'<link rel="canonical" href="{escape(url, True)}">', f'<meta property="og:url" content="{escape(url, True)}">',
            f'<meta property="og:title" content="{escape(title, True)}">', f'<meta property="og:description" content="{escape(description, True)}">']
    if not index:
        head.append('<meta name="robots" content="noindex">')
    for d in data or []:
        head.append('<script type="application/ld+json">' + json.dumps(d, ensure_ascii=False).replace('<', '\\u003c') + '</script>')
    html = SHELL.read_text(encoding='utf-8').replace('<!--head-->', '\n'.join(head)).replace('<!--ssr-->', body)
    response = Response(html, status, mimetype='text/html')
    # No page holds personal data, so the CDN can keep them all
    response.headers['Cache-Control'] = 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' if status == 200 else 'no-store'
    return response


def crumbs(*steps):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(steps, 1)]}


def safe_papers():
    """A page must still open when the database is down."""
    try:
        return all_papers()
    except PyMongoError:
        return []


@bp.get('/')
def home():
    top = courses(safe_papers())[:24]
    links = ''.join(f'<li><a href="/past-papers/{s}">{escape(name)} ({escape(code)}) past papers</a></li>' for s, code, name, _ in top)
    faq = ''.join(f'<h3>{escape(q)}</h3><p>{escape(a)}</p>' for q, a in FAQ)
    return send(
        'CampusConnect: COMSATS Past Papers, Rides, Hostels & Student Hub',
        'The student hub for COMSATS University Islamabad. Free past papers, GPA calculator, shared rides, hostels, marketplace, events and lost & found.',
        f'<h1>CampusConnect, the COMSATS student hub</h1><p><a href="/past-papers">COMSATS past papers</a> · <a href="/gpa-calculator">GPA calculator</a> · '
        f'<a href="/merit-calculator">Merit calculator</a> · <a href="/register">Join</a></p><h2>Past papers by course</h2><ul>{links}</ul><h2>Questions</h2>{faq}{MORE}',
        '/', [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': 'CampusConnect', 'url': SITE + '/', 'potentialAction': {
            '@type': 'SearchAction', 'target': SITE + '/past-papers?q={search_term_string}', 'query-input': 'required name=search_term_string'}},
            {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
                {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}])


@bp.get('/past-papers')
def past_papers():
    papers = safe_papers()
    groups = ''.join(f'<li><a href="/past-papers/{s}">{escape(name)} ({escape(code)}): {len(g)} papers</a></li>' for s, code, name, g in courses(papers))
    return send(
        'COMSATS Past Papers & CUI Islamabad Study Resources - CampusConnect',
        'Download COMSATS University Islamabad (CUI) past exam papers, midterm and final term papers, quizzes, and course resources shared by students.',
        f'<h1>COMSATS Past Papers & Study Resources</h1><p>{len(papers)} papers shared by students.</p><h2>Courses</h2><ul>{groups}</ul>'
        f'<h2>Newest papers</h2>{paper_list(papers[:60])}', data=[crumbs(('Home', '/'), ('Past papers', '/past-papers'))])


@bp.get('/past-papers/upload')
def upload():
    return send('Upload a Past Paper - CampusConnect', 'Share a COMSATS past paper with other students.', index=False)


@bp.get('/past-papers/<code>')
def course(code):
    if slug(code) != code:
        return redirect(f'/past-papers/{slug(code)}', 301)
    try:
        found = next((c for c in courses(all_papers()) if c[0] == code), None)
    except PyMongoError:  # not a 404, or search engines would drop the page
        page = send('Past papers - CampusConnect', 'Please try again in a minute.', status=503)
        page.headers['Retry-After'] = '60'
        return page
    if not found:
        return send('Course not found - CampusConnect', 'No past papers for this course yet.', status=404, index=False)
    _, shown, name, papers = found
    years = sorted({p['year'] for p in papers if p['year']})
    span = f"{years[0]} to {years[-1]}" if len(years) > 1 else str(years[0]) if years else ''
    return send(
        f'{name} ({shown}) Past Papers - COMSATS Islamabad | CampusConnect',
        f'{len(papers)} free {name} ({shown}) past papers from COMSATS University Islamabad, {span}. Midterm, final and quiz papers in PDF.',
        f'<p><a href="/past-papers">All past papers</a></p><h1>{escape(name)} ({escape(shown)}) past papers</h1>{paper_list(papers)}',
        data=[crumbs(('Home', '/'), ('Past papers', '/past-papers'), (f'{name} ({shown})', f'/past-papers/{code}')),
              {'@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': [
                  {'@type': 'ListItem', 'position': i, 'item': {
                      '@type': 'LearningResource', 'name': f"{p['subject']} {p['type']} {p['year']}", 'learningResourceType': 'Past paper',
                      'educationalLevel': 'University', 'isAccessibleForFree': True, 'url': p['file'] or f'{SITE}/past-papers/{code}'}}
                  for i, p in enumerate(papers[:50], 1)]}])


@bp.get('/gpa-calculator')
def gpa():
    return send('COMSATS GPA Calculator (SGPA & CGPA) - CampusConnect',
                'Free COMSATS GPA calculator. Enter quiz, assignment, midterm, terminal and lab marks to get your grade, SGPA and CGPA.',
                '<h1>COMSATS GPA Calculator</h1><p>Quizzes 15%, assignments 10%, midterm 25%, terminal 50%. Theory and lab each need 50% to pass.</p>',
                data=[crumbs(('Home', '/'), ('GPA calculator', '/gpa-calculator'))])


@bp.get('/merit-calculator')
def merit():
    return send('COMSATS Merit Calculator (Aggregate) - CampusConnect',
                'Work out your COMSATS admission aggregate from matric, FSc and NTS NAT marks, and compare it with typical merits.',
                '<h1>COMSATS Merit Calculator</h1><p>Matric 10%, FSc or equivalent 40%, NTS entry test 50%.</p>',
                data=[crumbs(('Home', '/'), ('Merit calculator', '/merit-calculator'))])


def info(name, kind, body, about):
    t = TEXT[name]
    return send(t['title'], t['description'], f'<h1>{escape(t["h1"])}</h1>{body}{MORE}', data=[
        crumbs(('Home', '/'), (t['h1'], f'/{name}')),
        {'@context': 'https://schema.org', '@type': kind, 'name': t['title'], 'description': t['description'], 'url': f'{SITE}/{name}', 'mainEntity': about}])


@bp.get('/about')
def about():
    t = TEXT['about']
    body = ''.join(f'<h2>{escape(h)}</h2><p>{escape(p)}</p>' for h, p in t['chapters'] + t['more'])
    return info('about', 'AboutPage', body, {'@type': 'Organization', 'name': 'CampusConnect', 'url': SITE + '/', 'logo': SITE + '/static/icon-512.png', 'founder': PERSON})


@bp.get('/contact')
def contact():
    p = TEXT['person']
    body = (f'<p>{escape(TEXT["contact"]["intro"])}</p><ul><li>Phone and WhatsApp: <a href="tel:{p["phone"]}">{p["shown"]}</a></li>'
            f'<li>Email: <a href="mailto:{p["email"]}">{p["email"]}</a></li></ul>')
    return info('contact', 'ContactPage', body, {'@type': 'Organization', 'name': 'CampusConnect', 'url': SITE + '/', 'founder': PERSON, 'contactPoint': {
        '@type': 'ContactPoint', 'contactType': 'customer support', 'telephone': p['phone'], 'email': p['email'], 'areaServed': 'PK', 'availableLanguage': ['en', 'ur']}})


@bp.get('/privacy')
def privacy():
    t = TEXT['privacy']
    body = f'<p>Last changed on {t["updated"]}</p><p>{escape(t["intro"])}</p>' + ''.join(
        f'<h2>{escape(h)}</h2><ul>' + ''.join(f'<li>{escape(x)}</li>' for x in lines) + '</ul>' for h, lines in t['parts'])
    return info('privacy', 'WebPage', body, {'@type': 'Organization', 'name': 'CampusConnect', 'url': SITE + '/'})


@bp.get('/about-us')
@bp.get('/contact-us')
@bp.get('/privacy-policy')
def old_names():
    return redirect({'about-us': '/about', 'contact-us': '/contact', 'privacy-policy': '/privacy'}[request.path.strip('/')], 301)


@bp.get('/calculators')
def calculators():
    return redirect('/gpa-calculator', 301)


@bp.get('/login')
def login():
    return send('Login - CampusConnect', 'Log in to CampusConnect, the COMSATS student hub.', '<h1>Log in to CampusConnect</h1>')


@bp.get('/register')
def register():
    return send('Join CampusConnect - COMSATS Student Hub', 'Create a free CampusConnect account with your COMSATS email.', '<h1>Join CampusConnect</h1>')


@bp.get('/robots.txt')
def robots():
    lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/'] + [f'Disallow: /{p}' for p in ('dashboard', 'messages', 'notifications', 'profile')]
    return Response('\n'.join(lines + ['', f'Sitemap: {SITE}/sitemap.xml', '']), mimetype='text/plain')


@bp.get('/sitemap.xml')
def sitemap():
    try:
        papers = all_papers()
    except PyMongoError:  # never hand out a list without the courses
        return Response('Please try again in a minute.', 503, {'Retry-After': '60'})
    newest = papers[0]['at'][:10] if papers and papers[0]['at'] else None
    rows = [('/', newest), ('/past-papers', newest), ('/gpa-calculator', None), ('/merit-calculator', None), ('/about', None), ('/contact', None), ('/privacy', None), ('/register', None), ('/login', None)]
    rows += [(f'/past-papers/{s}', max((p['at'][:10] for p in g if p['at']), default=None)) for s, _, _, g in courses(papers)]
    xml = ''.join(f'<url><loc>{SITE}{u}</loc>{f"<lastmod>{d}</lastmod>" if d else ""}</url>' for u, d in rows)
    response = Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{xml}</urlset>', mimetype='application/xml')
    response.headers['Cache-Control'] = 'public, s-maxage=3600'
    return response


@bp.get('/favicon.ico')
def favicon():
    return current_app.send_static_file('favicon.ico')


@bp.get('/sw.js')
def service_worker():
    response = current_app.send_static_file('app/sw.js')
    response.headers['Cache-Control'] = 'no-cache'
    return response


@bp.get('/<path:path>')
def anything(path):
    if path.startswith(('api/', 'static/')):
        return {'error': 'Not found.'}, 404
    first = path.split('/')[0]
    if first in PRIVATE:
        return send(f'{PRIVATE[first]} - CampusConnect', 'Log in to CampusConnect to see this page.', index=False)
    if path in ('verify-otp', 'forgot-password', 'reset-password'):
        return send('CampusConnect account', 'CampusConnect account help.', index=False)
    return send('Page not found - CampusConnect', 'This page does not exist.', status=404, index=False)
