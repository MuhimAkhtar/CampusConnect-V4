"""CampusConnect: a JSON API under /api, and the React app on every other address."""
import hashlib
import os
from datetime import timedelta

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from pymongo.errors import PyMongoError
from werkzeug.exceptions import HTTPException

load_dotenv()

from helpers import ON_VERCEL, ApiError  # noqa: E402
from routes import auth, community, listings, messages, misc, pages, papers, rides  # noqa: E402

# These keys were published in the repository, so anybody could sign a login cookie with them
PUBLIC_KEYS = {'', 'campusconnect_super_secret_2024_xyz', 'your_super_secret_key'}


def secret_key():
    key = os.environ.get('SECRET_KEY', '')
    if key not in PUBLIC_KEYS and len(key) >= 16:
        return key
    private = os.environ.get('MONGO_URI', '') + os.environ.get('R2_SECRET_ACCESS_KEY', '')
    if '@' in private:  # a real database login: make a private key from it instead
        print('SECRET_KEY is missing or public. Using a key made from the database login. Please set a new one.')
        return hashlib.sha256(b'campusconnect-session:' + private.encode()).hexdigest()
    if ON_VERCEL:
        raise RuntimeError('Set SECRET_KEY to a long random text.')
    return 'local-development-only'


app = Flask(__name__)
app.secret_key = secret_key()
app.config.update(
    MAX_CONTENT_LENGTH=10 * 1024 * 1024,
    SESSION_COOKIE_NAME='cc_session',
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_SECURE=ON_VERCEL,
    SESSION_REFRESH_EACH_REQUEST=False,  # pages stay free of cookies, so the CDN may cache them
    PERMANENT_SESSION_LIFETIME=timedelta(days=30),
)

for part in (auth, rides, listings, community, papers, messages, misc, pages):
    app.register_blueprint(part.bp)

CSP = '; '.join([
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' blob: https://www.googletagmanager.com https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' blob: data: https://nominatim.openstreetmap.org https://router.project-osrm.org "
    "https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co "
    "https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
    "worker-src 'self' blob:",
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
])


@app.before_request
def only_our_own_pages():
    """Another site cannot add this header, so it cannot act in a student's name (CSRF)."""
    if request.path.startswith('/api/') and request.method not in ('GET', 'HEAD', 'OPTIONS'):
        if request.headers.get('X-CampusConnect') != '1':
            return jsonify(error='Request blocked.'), 403


@app.after_request
def headers(response):
    response.headers['Content-Security-Policy'] = CSP
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Permissions-Policy'] = 'camera=(self), microphone=(), geolocation=(self)'
    if request.path.startswith('/api/') and 'Cache-Control' not in response.headers:
        response.headers['Cache-Control'] = 'no-store'
    return response


@app.errorhandler(ApiError)
def api_error(e):
    return jsonify(error=e.message), e.status


@app.errorhandler(PyMongoError)
def database_error(e):
    print(f'Database error: {type(e).__name__}: {e}')
    return jsonify(error='The database is not answering. Please try again in a moment.'), 503


@app.errorhandler(HTTPException)
def http_error(e):
    text = {404: 'Not found.', 413: 'The file is too big.'}.get(e.code, e.description)
    return jsonify(error=text), e.code


@app.errorhandler(Exception)
def crash(e):
    app.logger.exception('Unexpected error')
    return jsonify(error='Something broke on our side. Please try again.'), 500


if __name__ == '__main__':
    app.run(debug=os.environ.get('FLASK_DEBUG') == '1', port=int(os.environ.get('PORT', 5000)))
