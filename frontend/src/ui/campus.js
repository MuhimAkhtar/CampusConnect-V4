// The real COMSATS Islamabad campus, made from OpenStreetMap data (see scripts/campus_map.py). You walk Parhaku Bacha through it.
// North is -z. One unit is 2.4 metres on the ground. Heights and the big landmarks are a little larger than life, to fit the student.
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Object3D, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, ShapeUtils, SphereGeometry, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import PLAN from "./campus_map.json";
import { brickMap, cookie, daylight, lerp, library, margalla, Pile, reseed, rnd, sign, ssc, windows } from "./islamabad";
import { makeKid } from "./kid";
import { crossing, inside, makeGuide, pushOut } from "./walk";

const K = 1 / 2.4, FLOOR = 2.85, SHEETS = 26, OUTSIDE = ["upload", "cafe"]; // places without a door: he stays in view
const pts = (flat) => { const r = []; for (let i = 0; i < flat.length; i += 2) r.push([flat[i] * K, flat[i + 1] * K]); return r; };
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const middle = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const BRICK = "#9c4f3c", DARK = "#87402f", CREAM = "#dcb784", STONE = "#c9beb2", PAVE = "#c79384", PATH = "#d3c4b1", LEAF = ["#3f6d33", "#527f38", "#35602f", "#6d8f3a"];
// Where the doors are, in metres on the plan. The nearest wall gets the door.
const DOORS = { b1: [40, -190], b2: [-7, -73], b3: [7, 168] }, NAMES = { b1: "ACADEMIC BLOCK 1", b2: "ACADEMIC BLOCK 2", b3: "ACADEMIC BLOCK 3" };
const START = { x: 78 * K, z: -268 * K }; // inside Gate 1, looking at the roundabout
const at = new Object3D(), tint = new Color();

/** All walls and roofs of one kind in a single mesh. */
class Shell {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  corner(x, y, z, n, u, v) { this.p.push(x, y, z); this.n.push(...n); this.uv.push(u / 1.7, v / 1.7); this.c.push(tint.r, tint.g, tint.b); }
  wall([ax, az], [bx, bz], y0, y1, color = "#ffffff") {
    const l = Math.hypot(bx - ax, bz - az), n = [(bz - az) / l, 0, (ax - bx) / l]; tint.set(color);
    for (const [q, y] of [[1, y0], [0, y0], [0, y1], [1, y0], [0, y1], [1, y1]]) this.corner(q ? bx : ax, y, q ? bz : az, n, q ? 0 : l, y);
  }
  top(ring, y, color) {
    tint.set(color);
    for (const f of ShapeUtils.triangulateShape(ring.map((q) => new Vector2(...q)), [])) for (const i of f.reverse()) this.corner(ring[i][0], y, ring[i][1], [0, 1, 0], ring[i][0], ring[i][1]);
  }
  build(scene, material) {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2)); g.setAttribute("color", new Float32BufferAttribute(this.c, 3));
    const m = new Mesh(g, material); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  }
}
/** Trees between the camera and the student sink into the ground, so he is never hidden. */
const clearing = { value: 0 };
function leafy(flatShading) {
  const m = new MeshLambertMaterial({ flatShading });
  m.onBeforeCompile = (s) => {
    s.uniforms.clearing = clearing;
    s.vertexShader = "uniform float clearing;\n" + s.vertexShader.replace("#include <project_vertex>", `
      vec3 root = vec3(instanceMatrix[3].x, 0.0, instanceMatrix[3].z); vec4 seen = modelViewMatrix * vec4(root, 1.0);
      float grown = max(smoothstep(clearing - 1.0, clearing + 1.5, -seen.z), smoothstep(8.0, 10.5, abs(seen.x)));
      vec4 mvPosition = modelViewMatrix * vec4(mix(root, (instanceMatrix * vec4(transformed, 1.0)).xyz, grown), 1.0); gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
/** The outline of a place: it is touched, and it glows when chosen. */
function touch(scene, id, ring, h) {
  const s = new Shell(); ring.forEach((a, i) => s.wall(a, ring[(i + 1) % ring.length], 0, h)); s.top(ring, h, "#ffffff");
  const body = s.build(scene, new MeshBasicMaterial({ side: DoubleSide })); body.visible = body.castShadow = false; body.userData.id = id;
  const glow = new LineSegments(new EdgesGeometry(body.geometry), new LineBasicMaterial({ color: "#ffb627", fog: false })); glow.visible = false; scene.add(glow);
  const [x, z] = middle(ring); return { x, z, top: h, body, glow };
}
function tagSprite(text) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), font = "600 44px Onest, system-ui, sans-serif"; g.font = font; c.width = Math.ceil(g.measureText(text).width) + 48; c.height = 76;
  g.fillStyle = "rgba(16,32,46,.82)"; g.beginPath(); g.roundRect(0, 0, c.width, 76, 38); g.fill(); g.font = font; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width / 2, 40);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; const s = new Sprite(new SpriteMaterial({ map, fog: false, depthWrite: false, transparent: true })); s.userData.wide = c.width / 76; return s;
}

function build(scene, night) {
  const paint = () => new MeshLambertMaterial(), cube = new BoxGeometry(1, 1, 1), ball = new IcosahedronGeometry(0.5, 1), round = new SphereGeometry(0.5, 10, 8), cone = new ConeGeometry(0.5, 1, 7);
  const piles = (wild) => ({ box: new Pile(cube, paint()), glass: new Pile(cube, paint()), lit: new Pile(cube, new MeshBasicMaterial()), egg: new Pile(round, paint()), pine: new Pile(cone, wild ? leafy(true) : new MeshLambertMaterial({ flatShading: true })) });
  const finish = (q, to) => { q.box.build(to); q.glass.build(to, false); q.lit.build(to, false); q.egg.build(to); q.pine.build(to); };
  const { box, glass, lit, egg, pine } = piles(true), crown = new Pile(ball, leafy(true)), trunk = new Pile(cube, leafy(false)), disc = new Pile(new CylinderGeometry(0.5, 0.5, 1, 14), paint());
  const brick = new Shell(), plain = new Shell(), ground = new Shell(), zones = {}, doors = {}, solid = [], trees = [], names = [], touches = [];
  const edge = pts(PLAN.edge), roads = PLAN.roads.map((r) => ({ wide: r.wide * K * 1.35, at: pts(r.at) })), paths = PLAN.paths.map(pts), drive = pts(PLAN.drive);

  // Ground, lawns, courts, roads and paths
  ground.top(edge, 0.02, night ? "#4f7a3a" : "#7ba23f");
  for (const c of PLAN.courts) {
    const p = pts(c.at); ground.top(p, c.kind === "court" ? 0.07 : 0.05, { lawn: "#8bb24a", cricket: "#8fb552", park: "#87b14b", court: "#4d8a6a" }[c.kind]);
    if (c.kind === "lawn" || c.kind === "cricket") names.push([c.kind === "lawn" ? "CS Lawn" : "Cricket Ground", ...middle(p), 2]);
    if (c.kind === "cricket") { const [x, z] = middle(p); box.add(x, 0.06, z, 2, 0.06, 10, "#d9c18c", 0.35); }
  }
  const ribbon = (line, wide, y, color) => line.forEach((a, i) => { const b = line[i + 1]; disc.add(a[0], y, a[1], wide, 0.05, wide, color); if (b) box.add((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, wide, 0.05, Math.hypot(b[0] - a[0], b[1] - a[1]), color, Math.atan2(b[0] - a[0], b[1] - a[1])); });
  paths.forEach((p, i) => ribbon(p, 1.25, 0.07 + (i % 4) * 0.004, PATH));
  roads.forEach((r, i) => ribbon(r.at, r.wide, 0.1 + (i % 6) * 0.004, r.wide > 4 ? "#59616a" : PAVE));
  const nearRoad = (x, z, skip) => roads.some((r, i) => i !== skip && r.at.some((a, k) => { const b = r.at[k + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < r.wide / 2 + 0.1; }));
  roads.forEach((r, i) => { // black and white kerbs
    if (r.wide > 4) return;
    let n = 0; r.at.forEach((a, k) => { const b = r.at[k + 1]; if (!b) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      for (let s = 0.6; s < l; s += 1.2) for (const e of [-1, 1]) { const x = a[0] + ux * s - uz * e * (r.wide / 2 + 0.1), z = a[1] + uz * s + ux * e * (r.wide / 2 + 0.1); if (inside([x, z], edge) && !nearRoad(x, z, i)) box.add(x, 0, z, 0.24, 0.3, 1.2, n++ % 4 < 2 ? "#f1efe8" : "#23272c", Math.atan2(ux, uz)); } });
  });

  // Buildings
  const wallTurn = (a, b) => Math.atan2(b[1] - a[1], a[0] - b[0]);
  for (const b of PLAN.buildings) {
    const ring = pts(b.at), [mx, mz] = middle(ring);
    if (b.kind !== "house") { // a roof on posts. The long rows by the west road carry solar panels
      const h = b.kind === "solar" ? 3.4 : 3; plain.top(ring, h, b.kind === "solar" ? "#2c4058" : "#9a9da1"); ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length]; plain.wall(a, c, h - 0.22, h, "#c4c8cb"); if (Math.hypot(a[0] - c[0], a[1] - c[1]) > 3) box.add(lerp(a[0], mx, 0.06), 0, lerp(a[1], mz, 0.06), 0.18, h - 0.2, 0.18, "#8b9095"); });
      continue;
    }
    const tall = b.id || b.floors > 2, h = b.id ? b.floors * FLOOR + 0.5 : Math.min(b.floors, 5) * FLOOR + 0.4, mosque = b.name === "Mosque"; let door = null;
    if (b.id) { // the wall that is nearest to the real way in
      const want = DOORS[b.id].map((v) => v * K); let best = 1e9;
      ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 3.4) return; const t = clamp(((want[0] - a[0]) * dx + (want[1] - a[1]) * dz) / (l * l), 2 / l > 0.5 ? 0.5 : 2 / l, 2 / l > 0.5 ? 0.5 : 1 - 2 / l), x = a[0] + t * dx, z = a[1] + t * dz, d = Math.hypot(x - want[0], z - want[1]); if (d < best) { best = d; door = { x, z, i, nx: dz / l, nz: -dx / l }; } });
    }
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / l, nz = (a[0] - c[0]) / l, turn = wallTurn(a, c), red = tall && (l < 4.5 || i % 4 === 3);
      if (mosque) plain.wall(a, c, 0, h + 1.4, "#f1efe8"); else if (!tall) (i % 2 ? brick : plain).wall(a, c, 0, h, i % 2 ? "#ffffff" : "#e2cfae"); else { brick.wall(a, c, 0, red ? h : FLOOR); if (!red) plain.wall(a, c, FLOOR, h, CREAM); }
      const n = Math.floor((l - 0.7) / 2.3); if (l < 2.2) return;
      for (let f = 0; f < Math.max(1, Math.min(b.floors, 5)); f++) for (let k = 0; k < n; k++) {
        const s = (k + 0.5) / n, x = lerp(a[0], c[0], s), z = lerp(a[1], c[1], s), y = 0.95 + f * FLOOR; if (door && door.i === i && f < 2 && Math.hypot(x - door.x, z - door.z) < 2.9) continue;
        windows(glass, lit, night, x + nx * 0.04, y, z + nz * 0.04, 1.25, 1.4, 0.14, turn); if (tall && !red && f) box.add(x + nx * 0.2, y + 1.5, z + nz * 0.2, 1.7, 0.14, 0.42, STONE, turn);
      }
      if (tall && !red) box.add((a[0] + c[0]) / 2 + nx * 0.06, FLOOR - 0.12, (a[1] + c[1]) / 2 + nz * 0.06, l, 0.24, 0.2, STONE, turn);
      box.add((a[0] + c[0]) / 2, h + (mosque ? 1.4 : 0), (a[1] + c[1]) / 2, l + 0.2, 0.45, 0.3, mosque ? "#ffffff" : tall ? DARK : STONE, turn);
    });
    plain.top(ring, h + (mosque ? 1.4 : 0), mosque ? "#e9e6dc" : tall ? "#b9a68c" : "#b7aa98");
    if (tall) { const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]); for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += 4.2) for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += 3) if ([[-2, -1.2], [2, -1.2], [2, 1.2], [-2, 1.2]].every(([p, q]) => inside([x + p, z + q], ring))) box.add(x, h + 0.7, z, 3.4, 0.12, 2, "#27394a", 0, 0.3); }
    if (mosque) { const s = new Mesh(new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new MeshLambertMaterial({ color: "#4fa08d", emissive: "#4fa08d", emissiveIntensity: night ? 0.4 : 0 })); s.scale.set(4.2, 4.4, 4.2); s.position.set(mx, h + 1.4, mz); s.castShadow = true; scene.add(s); box.add(mx, h + 5.6, mz, 0.12, 1.4, 0.12, "#e3b341"); const [px, pz] = ring[0]; box.add(px, 0, pz, 1.3, 13, 1.3, "#f1efe8"); pine.add(px, 13, pz, 2, 2.6, 2, "#4fa08d"); }
    if (!b.id || mosque) solid.push({ ring, h });
    if (b.name) names.push([b.name, mx, mz, h + (mosque ? 9 : 3)]);
    if (door) {
      const { x, z, nx, nz } = door, turn = Math.atan2(nx, nz), put = (pile, side, y, out, w, hh, d, color) => pile.add(x + nz * side + nx * out, y, z - nx * side + nz * out, w, hh, d, color, turn);
      put(box, 0, 0, 0.1, 3.7, 3.6, 0.5, STONE); put(lit, 0, 0.1, 0.38, 2.6, 3, 0.1, night ? "#ffd995" : "#ffe9bf"); put(box, 0, 3.6, 1.5, 4.6, 0.32, 3.2, DARK); put(box, 0, 0.06, 2.4, 3, 0.12, 4.6, PAVE);
      for (const s of [-1, 1]) { put(box, s * 1.95, 0, 2.8, 0.26, 3.6, 0.26, STONE); put(egg, s * 3, 0, 1.3, 1.3, 1.6, 1.3, LEAF[1]); }
      const name = new Mesh(new PlaneGeometry(8.6, 0.82), new MeshBasicMaterial({ map: sign(NAMES[b.id]), color: night ? "#e8d6bf" : "#ffffff" })), rim = 0.5; name.position.set(x + nx * rim, h + 1, z + nz * rim); name.rotation.y = turn; scene.add(name); put(box, 0, h + 0.4, 0.36, 9, 1.2, 0.2, "#6d3527");
      doors[b.id] = { x: x + nx * 3.4, z: z + nz * 3.4, inX: x - nx * 0.6, inZ: z - nz * 0.6, nx, nz };
      zones[b.id] = touch(scene, b.id, ring, h); touches.push(zones[b.id].body); solid.push({ ring, h });
    }
  }

  // The library and the Student Service Center: the detailed models, turned to their real places
  const landmark = (x, z, turn, size) => { const g = new Group(); g.position.set(x, 0, z); g.rotation.y = turn; g.scale.setScalar(size); scene.add(g); g.updateMatrix(); return { g, out: (a, b) => { const v = new Vector3(a, 0, b).applyMatrix4(g.matrix); return [v.x, v.z]; } }; };
  const lib = landmark(-101 * K, 20 * K, Math.atan2(0.6, -0.8), 0.54), lp = piles(); const tick = library(lib.g, night, lp.box, lp.glass, lp.lit, lp.egg, 0); finish(lp, lib.g);
  const lr = [[-9.8, 1.7], [-19, -3.4], [-28, -9], [-23.4, -15], [-10, -9], [10, -9], [23.4, -15], [28, -9], [19, -3.4], [9.8, 1.7]].map((q) => lib.out(...q)).reverse(); solid.push({ ring: lr, h: 6.6 });
  zones.library = touch(scene, "library", lr, 6.9); touches.push(zones.library.body);
  { const [x, z] = lib.out(0, 7.6), [inX, inZ] = lib.out(0, -1.5); doors.library = { x, z, inX, inZ, nx: 0.6, nz: -0.8 }; }
  const caf = landmark(0, 0, Math.atan2(-0.84, -0.54), 0.76), q0 = caf.out(22, 44); caf.g.position.set(-66 * K - q0[0], 0, 101 * K - q0[1]); caf.g.updateMatrix();
  const cp = piles(), { tables, big } = ssc(caf.g, cp.box, cp.glass, cp.lit, night, cp.egg, cp.pine, 0); finish(cp, caf.g);
  tables.forEach(([x, z]) => trees.push([...caf.out(x, z), 0.9])); trees.push([...caf.out(19.9, 37.9), 0.8]);
  const cr = [[21.6, 31], [36.4, 31], [36.4, 57.4], [23.4, 57.4], [23.4, 45], [21.6, 45]].map((q) => caf.out(...q)), ring = ShapeUtils.area(cr.map((q) => new Vector2(...q))) > 0 ? cr : cr.reverse(); solid.push({ ring, h: 8.6 });
  zones.cafe = touch(scene, "cafe", ring, 9.2); touches.push(zones.cafe.body); { const [x, z] = caf.out(19.2, 42.4); doors.cafe = { x, z, nx: 0.54, nz: -0.84 }; }
  const counter = caf.out(22.4, 40.3), pole = caf.out(20.5, 41);

  // The red paper box, near the roundabout
  { const x = 103 * K, z = -222 * K, nx = -0.9, nz = -0.436, turn = Math.atan2(nx, nz);
    box.add(x, 0, z, 4.4, 0.25, 4.4, PAVE, turn).add(x, 0.25, z, 2.6, 3.2, 2.2, "#d13512", turn).add(x, 3.45, z, 3, 0.35, 2.6, "#10202e", turn).add(x + nx * 1.12, 2.5, z + nz * 1.12, 1.9, 0.22, 0.1, "#10202e", turn);
    const r = [[-1.6, -1.5], [1.6, -1.5], [1.6, 1.5], [-1.6, 1.5]].map(([a, b]) => [x + nz * a + nx * b, z - nx * a + nz * b]), rr = ShapeUtils.area(r.map((q) => new Vector2(...q))) > 0 ? r : r.reverse(); solid.push({ ring: rr, h: 3.8 });
    zones.upload = touch(scene, "upload", rr, 4.4); touches.push(zones.upload.body); doors.upload = { x: x + nx * 4.4, z: z + nz * 4.4, nx, nz }; }

  // The roundabout with its globe and palms, and Gate 1
  const palm = (x, z, s) => {
    trunk.add(x, 0, z, 0.36 * s, 6.4 * s, 0.36 * s, "#9a8063", rnd(0, 3)); trees.push([x, z, 0.35]);
    for (let i = 0; i < 14; i++) { const q = i * 0.449 + rnd(0, 0.2), tilt = [1.15, 1.6, 2.05][i % 3], l = 2.7 * s, out = Math.sin(tilt) * l * 0.5; pine.add(x + Math.sin(q) * out, 6.3 * s + Math.cos(tilt) * l * 0.5 - l / 2, z + Math.cos(q) * out, 0.62 * s, l, 0.2 * s, ["#6f9a3c", "#5d8a35", "#86ab4a"][i % 3], q, tilt); }
  };
  const rx = 61 * K, rz = -242 * K; disc.add(rx, 0.06, rz, 9.4, 0.24, 9.4, "#7fae45"); for (let i = 0; i < 30; i++) { const q = (i / 30) * Math.PI * 2; box.add(rx + Math.sin(q) * 4.75, 0, rz + Math.cos(q) * 4.75, 1.05, 0.36, 0.26, i % 2 ? "#f1efe8" : "#23272c", q); }
  for (let i = 0; i < 6; i++) palm(rx + Math.sin(i * 1.047 + 0.75) * 3.7, rz + Math.cos(i * 1.047 + 0.75) * 3.7, 0.95);
  const globe = new Group(), blue = new MeshLambertMaterial({ color: "#27418f", emissive: "#27418f", emissiveIntensity: night ? 0.5 : 0.1 }), white = new MeshLambertMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: night ? 0.35 : 0 });
  const orb = new Mesh(new SphereGeometry(1.05, 22, 16), blue); orb.position.y = 2; globe.add(orb); for (let i = 0; i < 4; i++) { const m = new Mesh(new TorusGeometry(1.06, 0.05, 6, 30), white); m.position.y = 2; m.rotation.y = (i * Math.PI) / 4; globe.add(m); } globe.position.set(rx, 0.2, rz); globe.traverse((o) => { o.castShadow = true; }); scene.add(globe);
  disc.add(rx, 0.25, rz, 2.4, 0.8, 2.4, STONE); for (let i = 0; i < 12; i++) egg.add(rx + Math.sin(i * 0.524) * 1.7, 0.2, rz + Math.cos(i * 0.524) * 1.7, 0.6, 0.6, 0.6, i % 2 ? "#c8322b" : "#d9574f"); trees.push([rx, rz, 1.5]);
  for (let i = 1; i < 7; i++) { const z = lerp(-262, -304, i / 6), x = 80 + (-258 - z) * 0.62; palm(x * K, z * K, 1); } // down the middle of the avenue
  { const a = [95 * K, -317 * K], b = [120 * K, -302 * K], turn = Math.atan2(b[1] - a[1], a[0] - b[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = Math.sin(turn), nz = Math.cos(turn), spot = (s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
    for (const s of [0, 0.5, 1]) { const [x, z] = spot(s); box.add(x, 0, z, 1.5, 6, 1.5, BRICK, turn).add(x, 6, z, 1.9, 0.3, 1.9, STONE, turn); trees.push([x, z, 1]); }
    const [x, z] = spot(0.5); box.add(x, 6.3, z, l + 2.4, 1.7, 1.1, "#efe3cc", turn).add(x, 8, z, l + 2.9, 0.25, 1.5, DARK, turn);
    for (const s of [-1, 1]) { const m = new Mesh(new PlaneGeometry(l + 1.4, 1.25), new MeshBasicMaterial({ map: sign("COMSATS UNIVERSITY ISLAMABAD", "#efe3cc", "#27418f"), color: night ? "#d8cdb8" : "#ffffff" })); m.position.set(x + nx * s * 0.57, 7.15, z + nz * s * 0.57); m.rotation.y = turn + (s < 0 ? Math.PI : 0); scene.add(m); }
    names.push(["Main Gate", x, z, 11]); }
  edge.forEach((a, i) => { // the boundary wall, open where a road goes through
    const b = edge[(i + 1) % edge.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)), turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let k = 0; k < n; k++) { const x = lerp(a[0], b[0], (k + 0.5) / n), z = lerp(a[1], b[1], (k + 0.5) / n); if (!nearRoad(x, z)) box.add(x, 0, z, 0.35, 1.5, l / n + 0.05, "#d9c9ae", turn).add(x, 1.5, z, 0.5, 0.14, l / n + 0.05, BRICK, turn); }
  });
  PLAN.hedges.map(pts).forEach((h) => h.forEach((a, i) => { const b = h[i + 1]; if (b) box.add((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, 0.8, 0.9, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.5, LEAF[1], Math.atan2(b[0] - a[0], b[1] - a[1])); }));

  // Every tree on the map, but none in front of a door
  const free = (x, z) => !nearRoad(x, z) && Math.hypot(x - rx, z - rz) > 6 && Math.hypot(x - START.x, z - START.z) > 5 && Object.values(doors).every((q) => { const dx = x - q.x, dz = z - q.z, out = dx * q.nx + dz * q.nz, side = Math.abs(dx * q.nz - dz * q.nx); return out < -5 || out > 23 || side > 6; }) && !solid.some((s) => pushOut(x, z, s.ring, 0.9));
  const tree = (x, z, s, needle) => {
    const c = LEAF[Math.floor(rnd(0, 4))]; trunk.add(x, 0, z, 0.3 * s, 2.6 * s, 0.3 * s, "#6a4b35");
    if (needle) for (let i = 0; i < 2; i++) pine.add(x, (1.6 + i * 2) * s, z, (3 - i) * s, 3.6 * s, (3 - i) * s, c); else { crown.add(x, 1.9 * s, z, 3.3 * s, 3.1 * s, 3.3 * s, c, rnd(0, 3)); if (rnd() < 0.5) crown.add(x + 0.9 * s, 2.6 * s, z + 0.5 * s, 2.3 * s, 2.1 * s, 2.3 * s, LEAF[1], rnd(0, 3)); }
  };
  for (let i = 0; i < PLAN.trees.length; i += 3) { const x = PLAN.trees[i] * K, z = PLAN.trees[i + 1] * K; if (free(x, z)) { tree(x, z, rnd(0.75, 1.3), PLAN.trees[i + 2]); trees.push([x, z, 0.3]); } }
  for (let i = 0; i < 420; i++) { // the town around it
    const x = rnd(-190, 200), z = rnd(-215, 215); if (inside([x, z], edge) || pushOut(x, z, edge, 4) || nearRoad(x, z)) continue;
    if (rnd() < 0.5) { const h = rnd(2, 6), w = rnd(3, 6), d = rnd(3, 6); box.add(x, 0, z, w, h, d, ["#e5ded0", "#d8c9b3", "#c98f76", "#eceae4", "#bfc6c7"][Math.floor(rnd(0, 5))], rnd(0, 0.6)); if (night) lit.add(x, rnd(0.8, h - 1), z, 0.8, 0.7, d * 1.2, "#ffd284", rnd(0, 0.6)); } else tree(x, z, rnd(0.8, 1.4), rnd() < 0.25);
  }
  finish({ box, glass, lit, egg, pine }, scene); crown.build(scene); trunk.build(scene); disc.build(scene).castShadow = false;
  const map = brickMap(); brick.build(scene, new MeshLambertMaterial({ map, vertexColors: true })); plain.build(scene, new MeshLambertMaterial({ vertexColors: true })); ground.build(scene, new MeshLambertMaterial({ vertexColors: true })).castShadow = false;
  names.push(["Solar Parking", -165 * K, -98 * K, 7]);
  return { zones, doors, solid, trees, names, touches, edge, paths, drive, tick, big, counter, pole, cafe: caf };
}

/** options: { labels, onPick, onEnter, onLeave, onWalk, onMove, onJump, onBite, inset, calm }. The visitor walks a student around and picks a building. */
export function startCampus(canvas, { calm, ...ask }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), scene = new Scene(), camera = new PerspectiveCamera(45, 1, 0.5, 1100);
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; reseed();
  const { night, sun } = daylight(scene, 130, 620, 760), sunFrom = sun.userData.from.clone().normalize();
  const { zones, doors, solid, trees, names, touches, edge, paths, drive, tick, big, counter, pole } = build(scene, night), ids = Object.keys(zones);
  const land = new Mesh(new PlaneGeometry(1600, 1600), new MeshLambertMaterial({ color: "#6f8f4c" })); land.rotation.x = -Math.PI / 2; land.position.y = -0.05; land.receiveShadow = true; scene.add(land);
  margalla(scene, night).position.z = -300;
  const tags = names.map(([text, x, z, y]) => { const s = tagSprite(text); s.position.set(x, y, z); scene.add(s); return s; });

  // Things that move
  const paint = () => new MeshLambertMaterial(), cube = new BoxGeometry(1, 1, 1), ball = new IcosahedronGeometry(0.5, 1);
  const cars = new Pile(cube, paint()), folk = new Pile(new CylinderGeometry(0.5, 0.36, 1, 6), paint()), heads = new Pile(ball, paint()), birds = new Pile(new ConeGeometry(0.5, 1, 3), new MeshBasicMaterial({ color: night ? "#c9d6e6" : "#2b3a44" })), sheets = new Pile(cube, night ? new MeshBasicMaterial() : paint());
  const long = (line) => { const s = [0]; line.forEach((a, i) => { if (i) s.push(s[i - 1] + Math.hypot(a[0] - line[i - 1][0], a[1] - line[i - 1][1])); }); return { line, s, all: s.at(-1) }; };
  const along = ({ line, s }, d) => { let i = 1; while (i < s.length - 1 && s[i] < d) i++; const a = line[i - 1], b = line[i], q = (d - s[i - 1]) / (s[i] - s[i - 1] || 1); return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  const track = long(drive), walks = paths.map(long).filter((p) => p.all > 14), CARS = 7, FOLK = 40;
  const traffic = Array.from({ length: CARS }, (_, i) => ({ at: ((i + 0.3) / CARS) * track.all, way: i % 2 ? 1 : -1, v: 6 + (i % 3), now: 6 }));
  for (let i = 0; i < CARS * 2; i++) cars.add(0, 0, 0, 1, 1, 1, i % 2 ? "#26333d" : ["#ffffff", "#c33a2c", "#2c5f8a", "#e8b23a"][(i / 2) % 4]);
  for (let i = 0; i < FOLK; i++) { folk.add(0, 0, 0, 1, 1, 1, ["#d13512", "#1f5e8c", "#f0ede4", "#2b2b33", "#0c6350", "#ffb627"][i % 6]); heads.add(0, 0, 0, 1, 1, 1, i % 3 ? "#4a3327" : "#e9e2d6"); }
  for (let i = 0; i < 14; i++) birds.add(0, 0, 0, 1, 1, 1);
  for (let i = 0; i < SHEETS * ids.length; i++) sheets.add(0, -9, 0, 0.01, 0.01, 0.01, i % 5 ? "#ffffff" : "#ffe08a");
  const M = [cars, folk, heads, birds, sheets].map((q) => q.build(scene, false));
  const put = (mesh, i, x, y, z, w, h, d, turn = 0, roll = 0) => { at.position.set(x, y, z); at.rotation.set(0, turn, roll, "YXZ"); at.scale.set(w, h, d); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); };
  function move(t, dt) {
    traffic.forEach((c, i) => {
      const [px, pz, r] = along(track, c.at), x = px - Math.cos(r) * 0.85 * c.way, z = pz + Math.sin(r) * 0.85 * c.way, ahead = c.way * (Math.sin(r) * (kid.x - x) + Math.cos(r) * (kid.z - z)), side = Math.abs(Math.cos(r) * (kid.x - x) - Math.sin(r) * (kid.z - z));
      const stop = !kid.inside && ahead > -1 && ahead < 6 && side < 1.7; c.now += ((stop ? 0 : c.v) - c.now) * (1 - Math.exp(-dt * (stop ? 9 : 2))); c.at = (c.at + c.way * c.now * dt + track.all) % track.all; // cars stop for him
      put(M[0], i * 2, x, 0.62, z, 1.25, 0.62, 2.7, r); put(M[0], i * 2 + 1, x, 1.12, z, 1.08, 0.5, 1.5, r);
    });
    for (let i = 0; i < FOLK; i++) { const w = walks[(i * 7) % walks.length], d = (i * 5.3 + t * (0.9 + (i % 4) * 0.14)) % (w.all * 2), [x, z, r] = along(w, d > w.all ? w.all * 2 - d : d), y = Math.abs(Math.sin(t * 5 + i)) * 0.06, e = i % 2 ? 0.3 : -0.3, X = x + Math.cos(r) * e, Z = z - Math.sin(r) * e; put(M[1], i, X, 0.85 + y, Z, 0.68, 1.3, 0.5, r); put(M[2], i, X, 1.78 + y, Z, 0.52, 0.56, 0.52); }
    for (let i = 0; i < 14; i++) { const q = t * 0.2 + i * 0.21, r = 17 + (i % 4) * 2.2; put(M[3], i, -20 + Math.cos(q) * r, 21 + Math.sin(t * 0.7 + i) * 1.4 + (i % 5), -30 + Math.sin(q) * r, 0.9 + Math.abs(Math.sin(t * 7 + i)) * 0.9, 0.14, 0.45, -q, Math.sin(t * 7 + i) * 0.35); }
    for (const m of M) m.instanceMatrix.needsUpdate = true;
  }

  const facing = (id) => Math.atan2(doors[id].nx, doors[id].nz), views = {};
  for (const id of ids) { const q = doors[id], a = facing(id), n = { b1: [-0.35, 0.22, 33, 1, 5.6], cafe: [0.27, 0.13, 15, 1.5, 3.3], upload: [0.55, 0.28, 19, 3, 2.6], library: [0.12, 0.2, 27, 2, 3.4] }[id] ?? [0.3, 0.3, 31, 2, 5.6]; views[id] = [a + n[0], n[1], n[2], q.x - q.nx * n[3], n[4], q.z - q.nz * n[3]]; }
  const start = START, first = Math.atan2(start.x - doors.b1.x, start.z - doors.b1.z), whole = () => (camera.aspect < 1 ? [-0.27, 0.92, 205, -4, 0, -8] : [-1.85, 0.86, 186, 6, 0, -20]); // the long side of the campus fits the long side of the screen
  const counts = Object.fromEntries(ids.map((k) => [k, 0])), view3 = [first - 0.35, 0.27, 24, start.x, 2.8, start.z], want = [first, 0.27, 17.5, start.x, 2.8, start.z];
  let meal = null, trip = null, picked = null, hover = null, rest = 0, map = false, playing = false, front = false, hold = null, shone = null, guide = null;
  const courier = new Mesh(cube, new MeshBasicMaterial({ color: "#fff4c2" })), snack = cookie(0.42); courier.visible = snack.visible = false; scene.add(courier, snack);
  const kid = { ...makeKid(scene, night), ...start, face: first + Math.PI, speed: 0, up: 0, vy: 0, size: 1, inside: null, near: null, goal: null, stuck: 0, hops: 0 };
  const keys = new Set(), stick = { x: 0, y: 0, off: false }, slide = { x: 0, y: 0 };
  const mats = ids.map((id) => { const m = new Mesh(new TorusGeometry(1.5, 0.11, 8, 36), new MeshBasicMaterial({ color: id === "upload" ? "#ff5a2b" : "#ffb627" })); m.rotation.x = Math.PI / 2; m.position.set(doors[id].x, 0.28, doors[id].z); scene.add(m); return m; });
  const mark = new Mesh(new TorusGeometry(0.6, 0.1, 8, 24), new MeshBasicMaterial({ color: "#ffffff" })); mark.rotation.x = Math.PI / 2; mark.visible = false; scene.add(mark);

  function shine(x, z, half) { // sharp shadows around him, soft ones for the whole campus
    if (shone && shone.half === half && Math.hypot(shone.x - x, shone.z - z) < half * 0.3) return;
    shone = { x, z, half }; sun.target.position.set(x, 0, z); sun.position.copy(sunFrom).multiplyScalar(260).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 5, far: 560 }); sun.shadow.camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true;
  }
  const pushes = () => { let x = stick.off ? 0 : stick.x, y = stick.off ? 0 : stick.y; if (keys.has("left")) x--; if (keys.has("right")) x++; if (keys.has("up")) y++; if (keys.has("down")) y--; const n = Math.hypot(x, y); return n > 1 ? [x / n, y / n] : [x, y]; };
  const busy = () => { const [x, y] = pushes(); return Boolean(x || y || kid.goal || kid.up || kid.hops || (kid.inside && kid.size > 0.02)); };
  function enter(id) {
    kid.near = id; kid.goal = null; keys.clear(); stick.off = true;
    if (!OUTSIDE.includes(id)) kid.inside = id;
    if (picked !== id) ask.onEnter(id);
  }
  function comeOut() {
    if (!kid.inside) return;
    const id = kid.inside, q = doors[id]; kid.near = id; kid.inside = null; kid.x = q.x; kid.z = q.z; kid.size = 0.2; kid.face = facing(id);
    want[0] = views[id][0]; // the camera waits in front of the door
  }
  const plan = () => (guide ??= makeGuide(edge, solid.map((s) => s.ring), trees)), early = setTimeout(plan, 900);
  function walkTo(x, z, door) { // around the buildings, not through them
    const way = plan()([kid.x, kid.z], [x, z]); let l = 0; way.reduce((a, b) => { l += Math.hypot(b[0] - a[0], b[1] - a[1]); return b; }, [kid.x, kid.z]);
    kid.goal = { x, z, way, door, pace: door ? Math.max(15, l / 2.6) : Math.max(12, l / 6) }; kid.stuck = 0;
  }
  function runTo(id) { // the student goes to the building that was picked with a button or the search
    comeOut(); const q = doors[id];
    if (calm || Math.hypot(q.x - kid.x, q.z - kid.z) < 0.6) { kid.x = q.x; kid.z = q.z; kid.size = 1; enter(id); if (kid.inside) kid.size = 0; return; }
    walkTo(q.x, q.z, id);
  }
  function step(dt) {
    let vx = 0, vz = 0; const [px, py] = pushes();
    if ((px || py) && picked) ask.onLeave(); // walking away closes the shelf
    if ((px || py) && map) { map = false; ask.onWalk(); aimCamera(); }
    if (kid.inside) { // through the door
      const q = doors[kid.inside]; kid.size = Math.max(0, kid.size - dt * 2.4);
      kid.x += (q.inX - kid.x) * (1 - Math.exp(-dt * 6)); kid.z += (q.inZ - kid.z) * (1 - Math.exp(-dt * 6)); kid.face = facing(kid.inside) + Math.PI; kid.speed = 6;
    } else {
      kid.size = Math.min(1, kid.size + dt * 3);
      if (px || py) {
        kid.goal = null; const a = view3[0], pace = keys.has("fast") ? 22 : 13;
        vx = (-Math.sin(a) * py + Math.cos(a) * px) * pace; vz = (-Math.cos(a) * py - Math.sin(a) * px) * pace;
        for (const id in doors) { // a gentle pull, so nobody has to hit the door exactly
          const q = doors[id], dx = q.x - kid.x, dz = q.z - kid.z, d = Math.hypot(dx, dz), v = Math.hypot(vx, vz);
          if (kid.near !== id && d > 0.1 && d < 8 && v && (dx * vx + dz * vz) / (d * v) > 0.55) { vx += ((dx / d) * v - vx) * 0.6; vz += ((dz / d) * v - vz) * 0.6; }
        }
        if (!hold) want[0] -= px * dt * 0.95;
      } else if (kid.goal) {
        const g = kid.goal, way = g.way; while (way.length > 1 && Math.hypot(way[0][0] - kid.x, way[0][1] - kid.z) < Math.max(0.7, g.pace * dt)) way.shift();
        const dx = way[0][0] - kid.x, dz = way[0][1] - kid.z, d = Math.hypot(dx, dz);
        if (d < 0.35 && way.length < 2) kid.goal = null; else { const v = Math.min(g.pace, d / Math.max(dt, 0.016)); vx = (dx / (d || 1)) * v; vz = (dz / (d || 1)) * v; if (!picked && !map && !hold) want[0] += turnTo(want[0], Math.atan2(-dx, -dz)) * (1 - Math.exp(-dt * 1.3)); }
      }
      const ox = kid.x, oz = kid.z, led = kid.goal; kid.x += vx * dt; kid.z += vz * dt;
      for (const s of solid) { const q = pushOut(kid.x, kid.z, s.ring, 0.75); if (q) [kid.x, kid.z] = q; }
      if (!led) for (const [x, z, r] of trees) { const dx = kid.x - x, dz = kid.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r + 0.4) { kid.x = x + (dx / d) * (r + 0.4); kid.z = z + (dz / d) * (r + 0.4); } }
      if (!inside([kid.x, kid.z], edge) || solid.some((s) => inside([kid.x, kid.z], s.ring))) { kid.x = ox; kid.z = oz; }
      const real = dt ? Math.hypot(kid.x - ox, kid.z - oz) / dt : 0, wish = Math.hypot(vx, vz);
      kid.speed += (real - kid.speed) * (1 - Math.exp(-dt * 12));
      if (wish > 0.3) kid.face += turnTo(kid.face, Math.atan2(vx, vz)) * (1 - Math.exp(-dt * 13));
      if (kid.goal && dt) { kid.stuck = real < wish * 0.3 ? kid.stuck + dt : 0; if (kid.stuck > 0.45) { if (kid.goal.door) { kid.x = kid.goal.x; kid.z = kid.goal.z; } kid.goal = null; } }
      let close = null; for (const id in doors) if (Math.hypot(doors[id].x - kid.x, doors[id].z - kid.z) < (kid.near === id ? 2.9 : 1.9)) close = id;
      if (led?.door && led.door !== close) close = null; // no other door on the way
      if (picked === "cafe" && kid.near === "cafe" && kid.speed < 0.5) kid.face += turnTo(kid.face, facing("cafe") + 0.82) * (1 - Math.exp(-dt * 6)); // he turns to you
      if (!close) kid.near = null; else if (kid.near !== close && (!picked || picked === close)) enter(close);
    }
    if (kid.hops && !kid.up) { kid.hops--; kid.vy = 8.5; }
    if (kid.vy || kid.up) { kid.up = Math.max(0, kid.up + kid.vy * dt); kid.vy = kid.up ? kid.vy - 25 * dt : 0; }
    kid.pose(kid.x, kid.z, kid.face, kid.speed, kid.up, kid.size, dt);
    mark.visible = Boolean(kid.goal && !kid.goal.door); if (mark.visible) mark.position.set(kid.goal.x, 0.28, kid.goal.z);
    if (!picked && !map) { want[3] = kid.x; want[4] = 2.8 + kid.up * 0.3; want[5] = kid.z; }
  }
  function aimCamera() { // the chosen building, the whole campus, or over the shoulder of the student
    const v = picked ? views[picked] : map ? whole() : null;
    if (!v) { want[1] = 0.27; want[2] = 17.5; return; }
    v.forEach((n, i) => { want[i] = n; }); want[0] = view3[0] + turnTo(view3[0], v[0]);
  }
  function eat(now) { // cookies fly from the counter into his mouth, one after the other
    if (!meal) return;
    const q = Math.min(1, (now - meal.start) / 750), s = q * q * (3 - 2 * q); if (q < 0) return;
    snack.visible = true; snack.position.set(lerp(counter[0], kid.x + Math.sin(kid.face) * 0.6, s), lerp(1.6, 2.1 + kid.up, s) + Math.sin(q * Math.PI) * 1.5, lerp(counter[1], kid.z + Math.cos(kid.face) * 0.6, s)); snack.rotation.set(q * 5, q * 7, 0); snack.scale.setScalar(q > 0.85 ? Math.max(0.05, (1 - q) / 0.15) : 1);
    kid.chew(q > 0.5 ? 1 : 0);
    if (q === 1) { ask.onBite(); snack.visible = false; meal = --meal.left ? { left: meal.left, start: now + 260 } : null; kid.chew(0); if (!meal) kid.hops = 1; }
  }
  const spot = new Vector3(), far = new Vector3(), look = new Vector3();
  function papers(t) {
    ids.forEach((id, n) => {
      const zone = zones[id], on = id === (hover ?? picked), many = id === "upload" ? 3 : Math.min(SHEETS, counts[id]), big = map ? 1.7 : 1; zone.glow.visible = on;
      for (let i = 0; i < SHEETS; i++) {
        const k = n * SHEETS + i, q = t * (on ? 1.1 : 0.3) + i * 2.4, wide = (id === "upload" ? 1.6 : 2.2 + (i % 5) * 0.9) * big;
        if (i >= many) put(M[4], k, 0, -9, 0, 0.01, 0.01, 0.01); else put(M[4], k, zone.x + Math.cos(q) * wide, zone.top + 2.2 + (i % 7) * 0.75 * big + Math.sin(t * 1.3 + i) * 0.35, zone.z + Math.sin(q) * wide, 0.9 * big, 1.2 * big, 0.05, -q, Math.sin(t + i) * 0.3);
      }
    });
    mats.forEach((m, i) => m.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.07));
    if (trip) { // a new paper flies from the box to its block
      const q = Math.min(1, (performance.now() - trip.start) / 1900), a = zones.upload, b = zones[trip.to], s = q * q * (3 - 2 * q);
      courier.visible = q < 1; courier.position.set(lerp(a.x, b.x, s), lerp(3, b.top + 2, s) + Math.sin(q * Math.PI) * 13, lerp(a.z, b.z, s)); courier.scale.set(1.8, 2.4, 0.08); courier.rotation.set(q * 7, q * 9, 0);
      if (q === 1) trip = null;
    }
  }
  function orbit(dt, t) {
    const ease = calm ? 1 : 1 - Math.exp(-dt * 4.5); view3.forEach((v, i) => { view3[i] = v + (want[i] - v) * ease; }); rest += dt;
    const [turn, up, dist, x, y, z] = view3, a = turn + (calm || !map || picked ? 0 : Math.sin(t * 0.18) * 0.1 * Math.min(1, rest / 4)); let d = dist * (camera.aspect < 1 ? (picked ? 1.12 : map ? 1 : 0.8) : 1);
    look.set(x, y, z);
    if (!map && !picked) { // keep walls out of the way of the camera
      const rx = Math.sin(a) * Math.cos(up), rz = Math.cos(a) * Math.cos(up);
      for (const s of solid) { const c = crossing(x, z, rx, rz, s.ring); if (c < d && y + Math.sin(up) * c < s.h) d = Math.max(3, c - 0.8); }
    }
    const gap = ask.inset(), w = canvas.clientWidth, h = canvas.clientHeight; // the open shelf covers a part, so move the picture beside it
    slide.x += (gap.right / 2 - slide.x) * ease; slide.y += (gap.bottom / 2 - slide.y) * ease;
    if (Math.abs(slide.x) + Math.abs(slide.y) > 0.5) camera.setViewOffset(w, h, slide.x, slide.y, w, h); else if (camera.view?.enabled) camera.clearViewOffset();
    camera.position.set(x + Math.sin(a) * Math.cos(up) * d, y + Math.sin(up) * d, z + Math.cos(a) * Math.cos(up) * d); camera.lookAt(look);
    clearing.value = map ? 0 : picked ? d * 0.8 : d + 0.6;
    if (map) shine(0, -8, 185); else shine(look.x, look.z, 58);
    for (const s of tags) { const m = camera.position.distanceTo(s.position); s.visible = map ? !picked && camera.aspect >= 1 : !picked && m < 62; const high = map ? m * (camera.aspect < 1 ? 0.02 : 0.021) : 1.15; s.scale.set(high * s.userData.wide, high, 1); }
  }
  function labels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const id of ids) {
      const el = ask.labels[id]; if (!el) continue; const zone = zones[id], q = doors[id];
      if (picked && id !== picked) { el.style.visibility = "hidden"; continue; }
      if ((map && !picked) || (picked && id[0] !== "b")) spot.set(zone.x, zone.top + (id === "cafe" ? 3.4 : 1.5), zone.z); else if (id === "cafe") spot.set(pole[0], 4.4, pole[1]); else if (id[0] === "b") spot.set(q.x - q.nx * 1.2, 6.2, q.z - q.nz * 1.2); else spot.set(zone.x, zone.top + 0.8, zone.z); // over the door while walking
      const off = !map && !picked && Math.hypot(spot.x - kid.x, spot.z - kid.z) > 75; spot.project(camera);
      const x = (spot.x * 0.5 + 0.5) * w, y = (0.5 - spot.y * 0.5) * h, out = off || spot.z > 1 || x < -30 || x > w + 30 || y < (map || picked ? 0 : -500) || y > h - 62, half = el.offsetWidth / 2 + 6;
      el.style.visibility = out ? "hidden" : "visible"; el.style.transform = `translate(${clamp(x, half, w - half).toFixed(1)}px, ${Math.max(y, 44).toFixed(1)}px) translate(-50%, -100%)`;
    }
    const tag = ask.labels.me; if (!tag) return;
    spot.set(kid.x, 3.35 + kid.up, kid.z).project(camera); tag.style.visibility = kid.size < 0.5 || spot.z > 1 ? "hidden" : "visible";
    tag.style.transform = `translate(${((spot.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - spot.y * 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
  }

  const ray = new Raycaster(), dot = new Vector2(), hit = new Vector3(), floor = new Plane(new Vector3(0, 1, 0), 0);
  function under(e) { const q = canvas.getBoundingClientRect(); dot.set(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2); ray.setFromCamera(dot, camera); const id = ray.intersectObjects(touches, false)[0]?.object.userData.id; if (id || !map) return id ?? null;
    let best = 30, near = null; for (const k of ids) { spot.set(zones[k].x, zones[k].top / 2, zones[k].z).project(camera); const d = Math.hypot((spot.x - dot.x) * q.width, (spot.y - dot.y) * q.height) / 2; if (d < best) { best = d; near = k; } } return near; } // on the map the buildings are small for a thumb
  const down = (e) => { playing = true; hold = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture?.(e.pointerId); };
  const drag = (e) => {
    if (!hold) { if (e.pointerType === "mouse") { hover = under(e); canvas.style.cursor = hover ? "pointer" : "grab"; if (calm) draw(0); } return; }
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!hold.moved && Math.hypot(dx, dy) < 7) return;
    hold = { x: e.clientX, y: e.clientY, moved: true }; rest = 0; want[0] -= dx * 0.006; want[1] = clamp(want[1] + dy * 0.004, 0.1, 1.25); canvas.style.cursor = "grabbing"; if (calm) draw(0);
  };
  const up = (e) => {
    const tap = hold && !hold.moved; hold = null; canvas.style.cursor = "grab"; if (!tap) return;
    const id = under(e); if (id) return ask.onPick(id);
    if (picked || !ray.ray.intersectPlane(floor, hit) || !inside([hit.x, hit.z], edge)) return; // a tap on the ground: walk there
    if (map) { map = false; ask.onWalk(); aimCamera(); }
    walkTo(hit.x, hit.z); run();
  };
  const KEY = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "fast", ShiftRight: "fast" };
  const press = (e) => {
    const el = document.activeElement, letter = e.code.startsWith("Key");
    if (e.ctrlKey || e.metaKey || e.altKey || !front || el?.closest("input, textarea, select, [contenteditable], [role=dialog], [role=listbox]") || document.querySelector("dialog[open], [role=dialog]")) return;
    const k = KEY[e.code];
    if (e.code === "Space" && playing && (el === canvas || el === document.body)) { e.preventDefault(); if (!kid.up && !kid.inside && !e.repeat) { kid.vy = 9.5; kid.up = 0.01; ask.onJump(); run(); } return; }
    if (!k || (!playing && !letter)) return; // arrows scroll the page until the game was touched
    if (k !== "fast") { e.preventDefault(); playing = true; ask.onMove(); }
    if (!e.repeat) keys.add(k); run();
  };
  const release = (e) => { keys.delete(KEY[e.code]); }, letGo = () => keys.clear(), elsewhere = (e) => { if (!canvas.parentElement.contains(e.target)) { playing = false; keys.clear(); } };
  const hands = [["pointerdown", down], ["pointermove", drag], ["pointerup", up], ["pointercancel", () => { hold = null; }], ["pointerleave", () => { hover = null; }]], wide = [["keydown", press], ["keyup", release], ["blur", letGo], ["pointerdown", elsewhere]];
  hands.forEach(([k, f]) => canvas.addEventListener(k, f)); wide.forEach(([k, f]) => addEventListener(k, f));

  let loop = 0, seen = false, last = 0, frames = 0, slow = 0, ratio = Math.min(devicePixelRatio, 1.75);
  function draw(t, dt = 0) {
    step(dt); big.rotation.y = calm ? 0.9 : t * 0.7; move(t, dt); tick(kid.inside === "library" || Math.hypot(kid.x - doors.library.x, kid.z - doors.library.z) < 4.5, dt);
    eat(performance.now()); papers(t); orbit(dt, t); renderer.render(scene, camera); labels();
  }
  function frame(ms) {
    loop = requestAnimationFrame(frame); const dt = clamp((ms - last) / 1000, 0, 0.1); last = ms; // the first frame can carry a time before the start
    draw(calm ? 0 : ms / 1000, dt); if (calm && !busy()) return run();
    slow += dt; // a weak phone gets fewer pixels, not a slow page
    if (++frames === 40) { if (slow / frames > 0.03 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.72); size(); } frames = slow = 0; }
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 1 ? lerp(74, 48, Math.max(0, (camera.aspect - 0.45) / 0.55)) : 44; camera.updateProjectionMatrix();
    draw(loop && !calm ? last / 1000 : 0); // a new size empties the canvas, so fill it at once
  }
  const run = () => { const on = seen && !document.hidden && (!calm || busy()); if (on && !loop) { last = performance.now(); loop = requestAnimationFrame(frame); } else if (!on && loop) { cancelAnimationFrame(loop); loop = 0; } };
  const watch = new ResizeObserver(size), view = new IntersectionObserver((all) => { const e = all.at(-1); seen = e.isIntersecting; front = e.intersectionRatio > 0.45; if (!front) keys.clear(); run(); }, { threshold: [0, 0.46] });
  watch.observe(canvas); view.observe(canvas); document.addEventListener("visibilitychange", run); size();
  return {
    pick(id) { // null closes the shelf and the student walks on
      const before = picked; picked = id; hover = null;
      if (!id) { kid.goal = null; comeOut(); } else if (kid.inside !== id && !(OUTSIDE.includes(id) && kid.near === id)) runTo(id);
      if (id || before) aimCamera(); run(); if (calm) draw(0);
    },
    map(on) { map = on; kid.goal = null; aimCamera(); if (!on) want[0] = view3[0] + turnTo(view3[0], kid.face + Math.PI); if (calm) draw(0); },
    stick(x, y) { stick.x = x; stick.y = y; if (!x && !y) stick.off = false; else playing = true; run(); },
    jump() { if (!kid.up && !kid.inside) { kid.vy = 9.5; kid.up = 0.01; run(); } },
    turn(by) { want[0] += by; rest = 0; if (calm) draw(0); },
    count(next) { Object.assign(counts, next); if (calm) draw(0); },
    send(to) { if (!calm && zones[to]) trip = { to, start: performance.now() }; if (!calm) kid.hops = 3; },
    feed(n) { // false when nothing will move
      if (calm || kid.near !== "cafe") return false;
      if (meal) meal.left += n; else meal = { left: n, start: performance.now() }; return true;
    },
    stop() {
      clearTimeout(early);
      hands.forEach(([k, f]) => canvas.removeEventListener(k, f)); wide.forEach(([k, f]) => removeEventListener(k, f)); seen = false; run(); watch.disconnect(); view.disconnect(); document.removeEventListener("visibilitychange", run);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); scene.background.dispose(); sun.shadow.dispose(); renderer.dispose();
    },
  };
}
