"""Past papers. Reading is public, so Google and new students can use it."""
import re
from collections import Counter

from flask import Blueprint, jsonify, request

from database import get_db, users_by_id
from helpers import ApiError, field, find_or_404, iso, limit, login_required, my_id, now, number, own_or_403, save_file

bp = Blueprint('papers', __name__, url_prefix='/api/papers')
TYPES = ('Mid', 'Final', 'Quiz')
CAMPUSES = ('Islamabad', 'Lahore', 'Abbottabad', 'Wah', 'Attock', 'Sahiwal', 'Vehari')
IN_TEACHER = re.compile(r',?\s*\b(' + '|'.join(CAMPUSES) + r') campus\b', re.I)

# Shared without a campus, but the paper itself says Lahore
SAYS_LAHORE = {'6b33bfff8d5c0e5b3e0eb5c3', '6b33bfe98d5c0e5b3e0eb5bf', '6b33bfd78d5c0e5b3e0eb5bd', '6b33bfd28d5c0e5b3e0eb5bc',
               '6b33bfcb8d5c0e5b3e0eb5bb', '6b33bfc68d5c0e5b3e0eb5ba', '6b33bfac8d5c0e5b3e0eb5b6'}


def campus_of(doc):
    """(campus, teacher). Many papers carry the campus behind the teacher's name, such as "Dr. Ali, Lahore campus". Papers that name none belong to Islamabad."""
    teacher = str(doc.get('instructor_name') or '')
    found = IN_TEACHER.search(teacher)
    if found:
        teacher = IN_TEACHER.sub('', teacher).strip(' ,')
    return doc.get('campus') or (found.group(1).capitalize() if found else 'Lahore' if str(doc.get('_id')) in SAYS_LAHORE else 'Islamabad'), teacher


def slug(code):
    """CSC-241, csc 241 and CSC241 are the same course."""
    return re.sub(r'[^a-z0-9]', '', str(code).lower())


def all_papers():
    db = get_db()
    docs = list(db.past_papers.find().sort('created_at', -1).limit(5000))
    people = users_by_id(db, [p.get('user_id') for p in docs])
    where = [campus_of(p) for p in docs]
    return [{
        'id': str(p['_id']), 'subject': p.get('subject', ''), 'code': p.get('course_code', ''), 'slug': slug(p.get('course_code', '')),
        'year': p.get('exam_year', ''), 'type': p.get('exam_type', ''), 'semester': p.get('semester', ''),
        'teacher': teacher, 'campus': campus, 'file': p.get('file_url', ''),
        'by': people.get(p.get('user_id'), {}).get('full_name', 'A student'), 'uploader': p.get('user_id'), 'at': iso(p.get('created_at')),
    } for p, (campus, teacher) in zip(docs, where)]


def courses(papers):
    """[(slug, code, subject, papers)], the biggest course first."""
    groups = {}
    for p in papers:
        if p['slug']:
            groups.setdefault(p['slug'], []).append(p)
    out = [(s, Counter(p['code'] for p in g).most_common(1)[0][0], Counter(p['subject'] for p in g).most_common(1)[0][0], g)
           for s, g in groups.items()]
    return sorted(out, key=lambda c: (-len(c[3]), c[0]))


@bp.get('')
def index():
    """Every paper in one small list. The browser searches it on each key press without asking again."""
    response = jsonify(papers=all_papers())
    response.headers['Cache-Control'] = 'public, max-age=0, s-maxage=30, stale-while-revalidate=300'
    return response


@bp.post('')
@login_required
def upload():
    # For a short time one account may share more, to add the collected papers. Everyone else keeps 30 an hour.
    limit('paper', my_id(), 600 if str(my_id()) == '6a0b316b9759830a38a951b6' else 30, 3600)
    doc = {'user_id': my_id(), 'subject': field('subject', max_len=100), 'course_code': field('code', 'Course code', 20).upper(),
           'exam_year': number('year', low=2000, high=now().year + 1, whole=True), 'exam_type': field('type', choices=TYPES),
           'semester': field('semester', max_len=20, required=False), 'instructor_name': field('teacher', 'Teacher', 80, required=False),
           'campus': field('campus', choices=CAMPUSES, required=False), 'created_at': now()}
    if not slug(doc['course_code']):
        raise ApiError('Please write a course code like CSC241.')
    doc['file_url'] = save_file(request.files.get('pdf'), 'papers', ('pdf',))
    if not doc['file_url']:
        raise ApiError('Please choose a PDF.')
    return jsonify(id=str(get_db().past_papers.insert_one(doc).inserted_id), slug=slug(doc['course_code'])), 201


@bp.delete('/<paper_id>')
@login_required
def remove(paper_id):
    doc = find_or_404(get_db().past_papers, paper_id, 'Paper')
    own_or_403(doc)
    get_db().past_papers.delete_one({'_id': doc['_id']})
    return jsonify(ok=True)
