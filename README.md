# CampusConnect

The student hub for COMSATS University Islamabad. Live at [www.cuiconnect.app](https://www.cuiconnect.app).

## What it does

| Part | What students can do |
| --- | --- |
| Past papers | Search from the first letter, by subject, short name (OOP), course code or teacher. Typing mistakes are fine. Every course has its own public page. |
| Rides | Offer a seat, ask for one, accept or decline, see the road on a map |
| Hostels | List, filter, save and review hostels, with the distance from campus |
| Marketplace | Sell with photos, mark as sold, report a bad listing |
| Events | Announce, RSVP, add to a calendar |
| Lost and found | Report items and let AI look for matches |
| Chat and alerts | Messages with seen ticks, unread badges |
| Calculators | GPA with "marks needed in the terminal", CGPA, admission merit |

`Ctrl K` opens a search for everything.

The home page has a 3D flight from Faisal Mosque to the COMSATS campus (`frontend/src/ui/islamabad.js`, Three.js). Scrolling moves the camera, the light follows the time of day, and the library clock is real. It loads only when the visitor gets close to it.

The login page shows the Junaid Zaidi Library (`frontend/src/ui/Library.jsx`), and logging in flies through its door.

The past papers page uses the same campus as a map you can touch: Academic Blocks 1, 2 and 3, the library and a paper box. You walk a student called پڑھاکو بچہ (`frontend/src/ui/kid.js`) with the keyboard, a thumb stick or a tap on the ground, and entering a building opens its papers. You can also tap a building, or drop a PDF on the campus to share it. Which course code belongs to which block is set in `frontend/src/lib/campus.js`.

The Student Service Center on the lawn is a cafe. Every different exam a student shares earns 3 cookies (`bakery` in `frontend/src/lib/campus.js`, counted from the papers themselves), and the student can feed them to پڑھاکو بچہ. How many were eaten is kept in the browser only.

## AI

Both neural networks run inside the student's browser (transformers.js, in a web worker). Nothing is sent to an AI company and there is no API bill. They are downloaded only when a student turns them on.

| Model | Used for |
| --- | --- |
| all-MiniLM-L6-v2 (text, 23 MB) | Search by meaning, lost and found matches, full sentences in `Ctrl K` |
| MobileNetV4 small (photos, 15 MB) | Names the item in a photo and picks its category |

## How it is built

- `app.py`, `routes/`, `helpers.py`, `mailer.py`, `database.py`: Flask with a JSON API under `/api`, MongoDB, Cloudflare R2 for files
- `frontend/`: React, Vite, Tailwind CSS, Motion
- `static/app` and `templates/app.html`: the built site. They are in git on purpose, so Vercel only has to run Python.
- `routes/pages.py`: titles, descriptions, structured data and the sitemap for search engines

## Run it on your computer

You need Python 3.12+, Node.js 22+ and MongoDB.

```
pip install -r requirements.txt
copy .env.example .env
python app.py
```

Fill in `.env` first. Without mail settings, email codes are printed in the terminal. Without R2 settings, files are saved in `static/uploads`.

To change the design, run these in `frontend/`:

```
npm install
npm run dev
npm run build
```

Commit the files that `npm run build` changes.

For a local database with sample data, set `MONGO_URI=mongodb://127.0.0.1:27017` and `MONGO_DB=cc_dev`, then run `python scripts/seed_local.py`.

## Tests

```
python -m unittest discover tests
cd frontend && npm test
```

The API tests use a temporary database on the local MongoDB and delete it afterwards.

## Security

- Passwords are hashed with scrypt. Old hashes are upgraded at the next login.
- Email codes are kept on the server, last 10 minutes and allow 5 tries.
- Changes need a header that other websites cannot send. Logins, codes and posts have rate limits.
- Uploaded files are checked by their contents, not only their names.
- Set your own `SECRET_KEY` in Vercel. Never commit `.env`.
