"""Makes frontend/src/ui/campus_map.json, the plan of the 3D campus, from OpenStreetMap.

Run: python scripts/campus_map.py
Map data (c) OpenStreetMap contributors, Open Database License: https://www.openstreetmap.org/copyright
The numbers are metres from the middle of the campus: x to the east, z to the south.
"""
import json
import sys
import urllib.parse
import urllib.request
from math import cos, hypot, radians
from pathlib import Path

LAT, LON, BOX = 33.6496, 73.1558, '33.6445,73.1480,33.6600,73.1640'
KX, KY = 111320 * cos(radians(LAT)), 110920
CAMPUS, LIBRARY, CAFE, LAWN, CRICKET = 1585546346, 263826933, 1097694453, 1584424983, 1097694473
PLACES = {407172480: 'b1', 407172475: 'b2', 1159392020: 'b3'}
# The main road from Gate 1 past the blocks to Gate 3, piece by piece
DRIVE = [154971380, 1585353498, 1540287689, 1540287688, 154327597]
NAMES = {407172479: 'Physics Block', 407172476: 'Faculty Block 1', 407172477: 'Faculty Block 2', 1097694478: 'N-Block', 764428279: 'Mosque', 1159392022: 'Nano Lab',
         1585416065: 'Medical Centre', 1097694463: 'Chemistry', 1097694462: 'Start-up Centre', 1159392014: 'Transport Office'}


def fetch():
    parts = ''.join(f'{q}({BOX});' for q in ('way[building]', 'way[highway]', 'way[amenity]', 'way[leisure]', 'way[barrier=hedge]', 'node[natural=tree]'))
    body = urllib.parse.urlencode({'data': f'[out:json][timeout:50];({parts});out geom;'}).encode()
    ask = urllib.request.Request('https://overpass-api.de/api/interpreter', body, {'User-Agent': 'campus-map-script/1.0'})
    with urllib.request.urlopen(ask, timeout=60) as r:
        return json.load(r)['elements']


def line(way):
    return [((p['lon'] - LON) * KX, (LAT - p['lat']) * KY) for p in way['geometry']]


def gap(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n)) if n else 0
    return hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def simple(pts, least):
    """Fewer corners, never further than `least` metres from the real line."""
    if len(pts) < 3:
        return pts
    d, i = max((gap(p, pts[0], pts[-1]), i) for i, p in enumerate(pts[1:-1], 1))
    return simple(pts[:i + 1], least)[:-1] + simple(pts[i:], least) if d > least else [pts[0], pts[-1]]


def ring(pts, least):
    pts = pts[:-1] if hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 0.1 else pts
    far = max(range(len(pts)), key=lambda i: hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
    out = simple(pts[:far + 1], least)[:-1] + simple(pts[far:] + pts[:1], least)[:-1]
    return out if area(out) > 0 else out[::-1]


def area(p):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def inside(q, p):
    r = False
    for (a, b), (c, d) in zip(p, p[1:] + p[:1]):
        if (b > q[1]) != (d > q[1]) and q[0] < (c - a) * (q[1] - b) / (d - b) + a:
            r = not r
    return r


def flat(pts):
    return [round(v, 1) for p in pts for v in p]


def main():
    data = fetch()
    ways = {e['id']: e for e in data if e['type'] == 'way'}
    edge = ring(line(ways[CAMPUS]), 1.5)
    out = {'edge': flat(edge), 'buildings': [], 'roads': [], 'paths': [], 'hedges': [], 'courts': [], 'trees': []}
    solid = [ring(line(ways[i]), 1) for i in (LIBRARY, CAFE)]
    out['library'], out['cafe'] = map(flat, solid)
    found = []
    for i, e in ways.items():
        t = e['tags']
        if 'building' not in t or i in (LIBRARY, CAFE) or t['building'] in ('construction', 'container', 'cabin'):
            continue
        p = ring(line(e), 1.2 if i in PLACES or i in NAMES else 1.6)
        mid = (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
        if len(p) > 2 and area(p) > 24 and inside(mid, edge):
            kind = 'solar' if t.get('generator:source') == 'solar' else 'roof' if t['building'] in ('carport', 'roof', 'shed') else 'house'
            found.append((area(p), i, mid, p, kind, t))
    for size, i, mid, p, kind, t in sorted(found, key=lambda f: -f[0]):
        if i not in PLACES and any(inside(mid, s) for s in solid):
            continue  # a room drawn inside a bigger building
        solid.append(p)
        levels = t.get('building:levels', '')
        b = {'kind': kind, 'at': flat(p), 'floors': int(levels) if levels.isdigit() and int(levels) else 4 if i in PLACES else 1}
        if i in PLACES:
            b['id'] = PLACES[i]
        if i in NAMES:
            b['name'] = NAMES[i]
        out['buildings'].append(b)
    for i, e in ways.items():
        t, p = e['tags'], line(e)
        kind = t.get('highway')
        if not kind and t.get('barrier') != 'hedge' and t.get('leisure') not in ('pitch', 'park'):
            continue
        if kind == 'secondary':
            p = [q for q in p if -300 < q[0] < 330 and -460 < q[1] < 420]
            if len(p) > 1:
                out['roads'].append({'wide': 9, 'at': flat(simple(p, 1))})
        elif not any(inside(q, edge) for q in p):
            continue
        elif kind in ('service', 'residential'):
            out['roads'].append({'wide': 6, 'at': flat(simple(p, 0.5))})
        elif kind in ('footway', 'path', 'steps'):
            p = simple(p, 0.7)
            if sum(hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(p, p[1:])) > 6:
                out['paths'].append(flat(p))
        elif t.get('barrier') == 'hedge':
            out['hedges'].append(flat(simple(p, 1)))
        elif t.get('leisure') and area(ring(p, 1)) > 60:
            out['courts'].append({'kind': 'lawn' if i == LAWN else 'cricket' if i == CRICKET else 'court' if t['leisure'] == 'pitch' else 'park', 'at': flat(ring(p, 1))})
    out['drive'] = flat([q for i in DRIVE for q in simple(line(ways[i]), 0.5)])
    for e in data:
        if e['type'] == 'node' and e['tags'].get('natural') == 'tree':
            q = line({'geometry': [e]})[0]
            if inside(q, edge) and not any(inside(q, s) for s in solid):
                out['trees'].append([round(q[0]), round(q[1]), int(e['tags'].get('leaf_type') == 'needleleaved')])
    out['trees'] = [n for t in out['trees'] for n in t]
    file = Path(__file__).resolve().parents[1] / 'frontend/src/ui/campus_map.json'
    file.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(file.stat().st_size, {k: len(v) for k, v in out.items()}, file=sys.stderr)


if __name__ == '__main__':
    main()
