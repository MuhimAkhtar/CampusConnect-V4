// A small 3D Islamabad: Faisal Mosque under the Margalla Hills, the city, and the COMSATS campus on Park Road.
// Everything is built from code, so there are no model files to download. North is -z. One unit is about 2.5 metres.
import {
  AmbientLight, Box3, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry,
  InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Plane, Raycaster, RepeatWrapping, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { hourNow } from "../lib/format";
import { backdrop, front as hallOf, kit, mass, palm, STYLES } from "./campuses";
import { skyAt } from "./Horizon";
import { makeKid } from "./kid";

const BRICK = "#9c4f3c", BRICK2 = "#87402f", CREAM = "#dcb784", STONE = "#c9beb2", WHITE = "#f1efe8", PAVE = "#c08f80", LAWN = "#7ba23f", LEAF = ["#3f6d33", "#527f38", "#35602f", "#6d8f3a"];
const at = new Object3D(), tint = new Color();
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

/** Collects many copies of one shape and draws them in a single call. */
export class Pile {
  constructor(shape, material) { this.shape = shape; this.material = material; this.list = []; }
  add(x, y, z, w, h, d, color = "#ffffff", turn = 0, tilt = 0) { this.list.push([x, y, z, w, h, d, color, turn, tilt]); return this; }
  build(scene, shadow = true) {
    const mesh = new InstancedMesh(this.shape, this.material, Math.max(1, this.list.length));
    this.list.forEach(([x, y, z, w, h, d, color, turn, tilt], i) => {
      at.position.set(x, y + h / 2, z); at.rotation.set(tilt, turn, 0, "YXZ"); at.scale.set(w, h, d); at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix); mesh.setColorAt(i, tint.set(color));
    });
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
}
function faces(points, material) { // flat triangles from a list of corners
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points.flat(2), 3));
  g.computeVertexNormals();
  const m = new Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function beam(a, b, thick, material) {
  const A = new Vector3(...a), B = new Vector3(...b), m = new Mesh(new BoxGeometry(thick, thick, A.distanceTo(B)), material);
  m.position.copy(A).lerp(B, 0.5); m.lookAt(B); m.castShadow = true;
  return m;
}

export function mosque(scene, night, box, glow) {
  const shell = new MeshLambertMaterial({ color: WHITE, side: DoubleSide, emissive: night ? "#8d8a7c" : "#000000", emissiveIntensity: 0.55 });
  const rib = new MeshLambertMaterial({ color: "#ffffff", emissive: night ? "#a8a390" : "#000000", emissiveIntensity: 0.6 });
  const glass = new MeshBasicMaterial({ color: night ? "#ffcf7d" : "#46616d", side: DoubleSide }), gold = new MeshBasicMaterial({ color: "#f3b63a" });
  const g = new Group(), a = 13, top = 17, b = 9.5, gable = 12.5, foot = 1.2, tri = [], pane = [];
  // Four folded gables that lean on each other, like a tent in the desert
  for (let k = 0; k < 4; k++) {
    const c = Math.round(Math.cos((k * Math.PI) / 2)), s = Math.round(Math.sin((k * Math.PI) / 2)), t = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const L = t(-a, foot, a), R = t(a, foot, a), G = t(0, gable, b), T = [0, top, 0];
    tri.push([T, L, G], [T, G, R]);
    pane.push([t(-a * 0.86, foot, a * 0.86), t(a * 0.86, foot, a * 0.86), t(0, gable - 1.5, b - 0.7)]);
    g.add(beam(L, G, 0.7, rib), beam(G, R, 0.7, rib), beam(G, T, 0.55, rib));
    for (let i = -5; i <= 5; i++) { const x = i * 1.9, h = (1 - Math.abs(x) / 11.2) * (gable - 2.7), lean = h / (gable - 2.7); if (h > 0.4) g.add(beam(t(x, foot, 11.35), t(x, foot + h, 11.35 - lean * 2.45), 0.2, rib)); }
    const [px, , pz] = t(-a - 3.2, 0, a + 3.2), tower = new Group(); // minarets, thin like pencils
    const add = (r1, r2, h, y, m = rib) => { const q = new Mesh(new CylinderGeometry(r1, r2, h, 4), m); q.position.y = y + h / 2; q.rotation.y = Math.PI / 4; q.castShadow = true; tower.add(q); };
    add(0.75, 1.05, 24, 0); add(1.15, 0.85, 0.7, 23.6); add(0.62, 0.72, 3, 24.3); add(0.02, 0.62, 7.5, 27.3); add(0.02, 0.1, 1.3, 34.6, gold);
    tower.position.set(px, 0.6, pz); g.add(tower);
  }
  const moon = new Mesh(new TorusGeometry(0.75, 0.16, 6, 20, Math.PI * 1.55), gold);
  moon.position.y = top + 2; moon.rotation.z = Math.PI * 0.72;
  g.add(faces(tri, shell), faces(pane, glass), beam([0, top, 0], [0, top + 1.3, 0], 0.22, gold), moon);
  scene.add(g);
  box.add(0, 0, 0, 40, 0.7, 40, "#e2ddd2").add(0, 0, 31, 46, 0.45, 24, "#d9d3c6"); // platform and courtyard
  for (let i = 0; i < 5; i++) box.add(0, 0, 43.4 + i * 0.7, 26, 0.4 - i * 0.08, 0.7, "#cfc8ba");
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) box.add(s * 21.5, 0.4, 21 + i * 2.6, 0.5, 2.6, 0.5, WHITE); box.add(s * 21.8, 3, 31.4, 2.4, 0.45, 23, WHITE); }
  (night ? glow : box).add(0, 0.42, 30, 13, 0.1, 7, night ? "#2b5674" : "#69aecb");
}

export function windows(glass, lit, night, x, y, z, w, h, d, turn, color = "#33505c") {
  if (night && rnd() < 0.52) lit.add(x, y, z, w, h, d, rnd() < 0.8 ? "#ffd284" : "#cfe6ff", turn); else glass.add(x, y, z, w, h, d, night ? "#1b2c37" : color, turn);
}

export function sign(text, back = "#b08a68", ink = "#1d1712") {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 96;
  const g = c.getContext("2d"); g.fillStyle = back; g.fillRect(0, 0, 1024, 96); g.fillStyle = ink; g.font = "600 62px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 512, 52, 940);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Walls with real rows of bricks. The pattern keeps its size on every wall. `plain` gives painted walls instead. */
export function brickwork(scene, { plain, tint: shade = "#ffffff" } = {}) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); g.fillStyle = "#c9a08d"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = ["#a4523d", "#9a4a37", "#ad5b45", "#8f4433"][(x * 3 + y * 5 + 8) % 4]; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.wrapS = map.wrapT = RepeatWrapping; map.anisotropy = 8;
  const material = new MeshLambertMaterial(plain ? { color: plain } : { map, color: shade });
  return (x, y, z, w, h, d, turn = 0, drop = 0) => { // drop: how much lower the top is at the +x end
    const shape = new BoxGeometry(w, h, d), uv = shape.attributes.uv;
    for (let i = 0; i < 24; i++) { const side = Math.floor(i / 4); uv.setXY(i, (uv.getX(i) * (side < 2 ? d : w)) / 1.7, (uv.getY(i) * (side === 2 || side === 3 ? d : h)) / 1.7); }
    if (drop) { const p = shape.attributes.position; for (let i = 0; i < 24; i++) if (p.getY(i) > 0 && p.getX(i) > 0) p.setY(i, p.getY(i) - drop); }
    const m = new Mesh(shape, material); m.position.set(x, y + h / 2, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; scene.add(m);
  };
}
const BOOKS = ["#b3392c", "#1f5e7c", "#d79a2b", "#2f6b4a", "#e6d8b8", "#5b3a66", "#c8612f", "#27384f"];
/** The way in: a tall brick portal, a glass front, two doors that open, and a hall full of books. */
export function gate(scene, night, box, lit, wall, z0) {
  const FRAME = "#15191c", STEEL = "#b9c0c4", y0 = 0.36, H = 3.05, half = 1.4;
  for (const s of [-1, 1]) wall(s * 1.98, 0, z0 + 1.55, 1.16, 6.1, 2.7);
  wall(0, 5.5, z0 + 1.55, 2.8, 0.6, 2.7);
  box.add(0, 6.1, z0 + 1.6, 5.7, 0.26, 3.2, "#6d6a66").add(0, 6.36, z0 + 1.6, 5.3, 0.1, 2.9, "#8a8680");
  box.add(0, 5.42, z0 + 1.5, 2.8, 0.09, 2.5, "#e8dcc6"); // ceiling of the porch with two lamps
  for (const s of [-1, 1]) lit.add(s * 0.7, 5.36, z0 + 1.8, 0.4, 0.07, 0.4, "#fff0c4");
  // Glass front: dark bars, three panes wide
  const pane = new MeshBasicMaterial({ color: night ? "#ffdf9f" : "#a9cbd6", transparent: true, opacity: night ? 0.16 : 0.3, depthWrite: false }), z = z0 + 0.55;
  const top = new Mesh(new BoxGeometry(half * 2, 5.45 - y0 - H, 0.05), pane); top.position.set(0, (5.45 + y0 + H) / 2, z); scene.add(top);
  for (const x of [-half + 0.05, -0.47, 0.47, half - 0.05]) box.add(x, y0 + H, z, 0.09, 5.45 - y0 - H, 0.14, FRAME);
  for (const y of [y0 + H, y0 + H + 0.95, 5.33]) box.add(0, y, z, half * 2, y === y0 + H ? 0.17 : 0.09, 0.16, FRAME);
  for (const s of [-1, 1]) box.add(s * (half - 0.04), y0, z, 0.1, H, 0.2, FRAME);
  const dark = new MeshLambertMaterial({ color: FRAME }), steel = new MeshLambertMaterial({ color: STEEL, emissive: STEEL, emissiveIntensity: 0.25 }), w = half - 0.1;
  const doors = [-1, 1].map((s) => {
    const g = new Group(), bar = (x, y, bw, bh, m = dark, dz = 0, bd = 0.09) => { const q = new Mesh(new BoxGeometry(bw, bh, bd), m); q.position.set(-s * x, y, dz); g.add(q); };
    bar(w / 2, H / 2, w, H, pane, 0, 0.04); bar(0.05, H / 2, 0.1, H); bar(w - 0.05, H / 2, 0.1, H); bar(w / 2, 0.14, w, 0.28); bar(w / 2, H - 0.07, w, 0.14); bar(w / 2, 1.12, w, 0.07);
    bar(w - 0.2, 1.4, 0.07, 1.05, steel, 0.16, 0.07); for (const y of [0.95, 1.85]) bar(w - 0.2, y, 0.06, 0.06, steel, 0.08, 0.16);
    g.position.set(s * w, y0, z); scene.add(g); return [g, -s];
  });
  // The hall behind the doors
  const hall = (x, y, zz, a, b, c, color) => lit.add(x, y, z0 + zz, a, b, c, color);
  hall(0, 0.3, -3.9, 8, 0.06, 7.8, "#a87848"); hall(0, 5.4, -4.2, 8, 0.06, 6.8, "#d9c39c"); hall(0, 0.3, -7.55, 8, 5.2, 0.1, "#8a5f3b"); for (const s of [-1, 1]) hall(s * 3.97, 0.3, -4.2, 0.1, 5.2, 6.8, "#94683f");
  hall(0, 0.37, -2.6, 1.7, 0.02, 5.4, "#8d2f28"); // carpet
  const book = (n) => BOOKS[(n * 5 + (n >> 2)) % BOOKS.length], tall = (n) => 0.52 + ((n * 7) % 5) * 0.055;
  for (let row = 0; row < 5; row++) {
    const y = 0.75 + row * 0.92; hall(0, y - 0.09, -7.3, 7.6, 0.08, 0.5, "#5a3a22");
    for (let i = 0; i < 26; i++) if ((i + row * 3) % 13) hall(-3.62 + i * 0.29, y, -7.28, 0.23, tall(i + row * 11), 0.34, book(i + row * 7));
    for (const s of [-1, 1]) { hall(s * 3.75, y - 0.09, -4.4, 0.45, 0.08, 5.6, "#5a3a22"); for (let i = 0; i < 18; i++) if ((i + row) % 9) hall(s * 3.74, y, -7 + i * 0.3, 0.32, tall(i + row * 5), 0.24, book(i * 3 + row)); }
  }
  for (const zz of [-2.4, -5]) hall(0, 5, zz, 2.6, 0.08, 0.35, "#fff6dc");
  // Steps, handrails, lamps, flower pots and a notice by the door
  for (let i = 0; i < 3; i++) box.add(0, 0, z0 + 3.2 + i * 0.62, 9.4 + i * 0.7, 0.36 - i * 0.12, 0.64, i % 2 ? "#b9aea2" : STONE);
  box.add(0, 0, z0 + 1.9, 9.4, 0.355, 2.5, "#b8a99b").add(0, 0, z0 + 0.35, 2.8, 0.35, 0.9, "#8f857a").add(0, 0.36, z0 + 2.3, 2, 0.03, 1.2, "#4a3a34");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) box.add(s * 2.95, 0.1, z0 + 2.9 + i * 0.95, 0.08, 1.35 - i * 0.12, 0.08, STEEL);
    box.add(s * 2.95, 1.32, z0 + 3.85, 0.1, 0.09, 2.15, STEEL, 0, 0.125).add(s * 2.95, 0.85, z0 + 3.85, 0.06, 0.06, 2.1, STEEL, 0, 0.125);
    lit.add(s * 1.98, 3.6, z0 + 2.98, 0.3, 0.6, 0.18, night ? "#ffe3a3" : "#fff7e2"); box.add(s * 1.98, 4.2, z0 + 2.98, 0.4, 0.08, 0.28, FRAME).add(s * 1.98, 3.53, z0 + 2.98, 0.4, 0.08, 0.28, FRAME);
    box.add(s * 3.7, 0.355, z0 + 2.2, 0.8, 0.7, 0.8, "#7d4635");
  }
  box.add(1.98, 1.75, z0 + 2.93, 0.62, 0.85, 0.06, "#2d5f86").add(1.98, 2.3, z0 + 2.97, 0.42, 0.09, 0.03, "#ffffff").add(1.98, 2.05, z0 + 2.97, 0.42, 0.05, 0.03, "#ffffff").add(1.98, 1.92, z0 + 2.97, 0.42, 0.05, 0.03, "#ffffff");
  let now = 0;
  return (open, dt) => { now += ((open ? 1 : 0) - now) * (1 - Math.exp(-dt * 6)); for (const [g, s] of doors) g.rotation.y = s * now * 1.45; };
}
export function library(scene, night, box, glass, lit, egg, z0) {
  const R = 46, wall = brickwork(scene);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { // wings that bend away from the lawn
    const q = s * (0.215 + i * 0.066), x = R * Math.sin(q), z = z0 - R * (1 - Math.cos(q)), out = (n, up) => [x + n * Math.sin(q), up, z + n * Math.cos(q)];
    wall(...out(-3.5, 0), 3.2, 7.6, 7, q); box.add(...out(-3.5, 7.6), 3.24, 0.3, 7.3, STONE, q);
    for (let f = 0; f < 3; f++) { windows(glass, lit, night, ...out(0.02, 1 + f * 2.35), 1.5, 1.35, 0.16, q); box.add(...out(0.06, 2.42 + f * 2.35), 1.9, 0.2, 0.26, STONE, q); }
  }
  // The front has a real opening, with a hall behind it
  for (const s of [-1, 1]) { box.add(s * 6.75, 0, z0 - 4, 5.5, 11.6, 8, BRICK2).add(s * 2.7, 0, z0 - 0.4, 2.6, 5.5, 0.8, STONE).add(s * 4.35, 0.2, z0 + 0.1, 5.9, 10.6, 0.5, STONE); wall(s * 8.6, 0, z0 + 0.5, 2.3, 12, 2.2); egg.add(s * 3.7, 0.95, z0 + 2.2, 1.05, 1.2, 1.05, LEAF[1]); }
  box.add(0, 5.5, z0 - 4, 8, 6.1, 8, BRICK2).add(0, 0, z0 - 7.8, 8, 5.5, 0.4, BRICK2).add(0, 5.5, z0 + 0.1, 2.8, 5.3, 0.5, STONE);
  for (const x of [-7.2, -4.2, -1.4, 1.4, 4.2, 7.2]) box.add(x, x * x > 4 ? 0.2 : 6.4, z0 + 0.36, 0.05, x * x > 4 ? 10.5 : 4.3, 0.03, "#a89d91"); // joints of the stone panel
  wall(0, 11, z0 + 0.5, 19.5, 1.5, 2.4);
  box.add(0, 10.7, z0 + 0.7, 15, 0.35, 2, CREAM);
  for (let c = 0; c < 5; c++) for (let f = 0; f < 4; f++) if (!(c === 2 && (f === 3 || f < 2))) windows(glass, lit, night, -5.6 + c * 2.8, 0.7 + f * 2.45 + (f === 3 ? 0.7 : 0), z0 + 0.36, 1.75, f === 3 ? 1.35 : 1.6, 0.16, 0);
  for (let c = 0; c < 5; c++) for (let f = 0; f < 4; f++) if (!(c === 2 && (f === 3 || f < 2))) { // window bars
    const x = -5.6 + c * 2.8, y = 0.7 + f * 2.45 + (f === 3 ? 0.7 : 0), h = f === 3 ? 1.35 : 1.6;
    for (const k of [-0.29, 0.29]) box.add(x + k, y, z0 + 0.46, 0.05, h, 0.04, "#1a2126");
    box.add(x, y + h * 0.62, z0 + 0.46, 1.75, 0.05, 0.04, "#1a2126");
  }
  const name = new Mesh(new PlaneGeometry(9.6, 0.95), new MeshBasicMaterial({ map: sign("JUNAID ZAIDI LIBRARY"), color: night ? "#d8c6b0" : "#ffffff" }));
  name.position.set(0, 7.62, z0 + 0.48); scene.add(name);
  const doors = gate(scene, night, box, lit, wall, z0);
  const clock = clockFace(scene, 0, 9.5, z0 + 0.46);
  return (open, dt) => { doors(open, dt); clock(); };
}
/** A clock that shows the real time in Islamabad. */
export function clockFace(scene, x, y, z, size = 1) {
  const clock = new Group(), ink = new MeshBasicMaterial({ color: "#0d1b24" }), white = new MeshBasicMaterial({ color: "#ffffff" });
  clock.add(new Mesh(new BoxGeometry(2, 2, 0.14), ink));
  for (let i = 0; i < 12; i++) { const m = new Mesh(new BoxGeometry(0.07, i % 3 ? 0.17 : 0.3, 0.04), white), q = (i * Math.PI) / 6; m.position.set(Math.sin(q) * 0.8, Math.cos(q) * 0.8, 0.1); m.rotation.z = -q; clock.add(m); }
  const hand = (w, l, z) => { const p = new Group(), m = new Mesh(new BoxGeometry(w, l, 0.04), white); m.position.set(0, l / 2 - 0.08, z); p.add(m); clock.add(p); return p; };
  const hours = hand(0.13, 0.52, 0.13), minutes = hand(0.08, 0.76, 0.17);
  clock.position.set(x, y, z); clock.scale.setScalar(size); scene.add(clock);
  return () => { const h = hourNow(); hours.rotation.z = -((h % 12) / 12) * Math.PI * 2; minutes.rotation.z = -(h % 1) * Math.PI * 2; };
}

/** One big chocolate chip cookie. */
function cookie(size) {
  const g = new Group(), dough = new MeshLambertMaterial({ color: "#d99a4e", emissive: "#8a5420", emissiveIntensity: 0.35 }), chip = new MeshLambertMaterial({ color: "#4a2614" }), ball = new SphereGeometry(1, 10, 8);
  const base = new Mesh(new SphereGeometry(1, 22, 14), dough); base.scale.set(size, size, size * 0.24); g.add(base);
  [[0, 0.1], [0.5, 0.42], [-0.5, 0.45], [0.62, -0.25], [-0.62, -0.18], [0.12, -0.62], [-0.2, 0.75], [0.25, 0.8], [-0.28, -0.35]].forEach(([x, y]) => { for (const s of [-1, 1]) { const m = new Mesh(ball, chip); m.position.set(x * size, y * size, s * size * 0.24 * Math.sqrt(1 - x * x - y * y)); m.scale.set(size * 0.12, size * 0.12, size * 0.06); g.add(m); } });
  return g;
}
/** The Student Service Center, front to the west: two tall brick fins, glass between them, a long wing with a balcony roof, and the cafe under the canopy. */
function ssc(scene, box, glass, lit, night, egg, pine, z0, S, own) {
  const wall = own ?? brickwork(scene), SAND = S ? S.second ?? (S.brick ? "#ead0a8" : S.plain) : "#f2d8ab", DARK = "#26231f", WOOD = "#8a5a36", pane = night ? "#ffd98f" : S?.glass ?? "#3a5866", win = night ? lit : glass;
  box.add(19, 0.05, z0 + 44, 9.6, 0.13, 27, PAVE);
  for (const z of [38, 44.2]) wall(25.2, 0, z0 + z, 7.4, 11.8, 0.9, 0, 2.8);
  // The glass tower between the fins
  box.add(29, 3.5, z0 + 41.1, 9, 6.7, 5.3, SAND).add(29, 10.2, z0 + 41.1, 9.4, 0.3, 5.3, "#b9a27c");
  for (const y of [4.5, 7.5]) { win.add(24.45, y, z0 + 41.1, 0.14, 2, 5.2, pane); for (let i = 0; i < 5; i++) box.add(24.36, y, z0 + 39 + i * 1.05, 0.06, 2, 0.08, DARK); box.add(24.36, y + 1.2, z0 + 41.1, 0.06, 0.07, 5.2, DARK); }
  // The long wing on the right, two floors under a wide roof
  box.add(30, 0, z0 + 50.4, 11.6, 6.6, 11.6, SAND).add(29.4, 6.6, z0 + 50.8, 13.4, 1.15, 13, SAND).add(29.2, 3.2, z0 + 50.6, 12.4, 0.5, 12.2, "#dcc193");
  for (let i = 0; i < 4; i++) for (const y of [0.7, 4]) { const z = z0 + 46 + i * 2.7; win.add(24.14, y, z, 0.14, 2.1, 2.2, pane); for (const k of [-0.55, 0.55]) box.add(24.05, y, z + k, 0.06, 2.1, 0.07, DARK); box.add(24.05, y + 1.4, z, 0.06, 0.07, 2.2, DARK); }
  for (const z of [47.35, 52.75]) wall(24, 0, z0 + z, 0.5, 3.2, 0.5);
  const name = new Mesh(new PlaneGeometry(11.4, 1.07), new MeshBasicMaterial({ map: sign(S ? "STUDENT CAFE" : "STUDENT SERVICE CENTER", "#e6cfa3", "#8a5b06"), color: night ? "#d8c6b0" : "#ffffff" })); name.position.set(22.68, 7.17, z0 + 50.9); name.rotation.y = -Math.PI / 2; scene.add(name);
  // The low brick part on the left with its balcony
  wall(30, 0, z0 + 34.4, 11.4, 7.4, 6.4); box.add(29.6, 7.4, z0 + 34.4, 12.4, 0.5, 6.6, SAND).add(23.6, 3.3, z0 + 34.2, 1.6, 0.3, 5, SAND);
  for (const y of [0.8, 4]) { win.add(24.26, y, z0 + 34.2, 0.14, 2, 4, pane); for (const k of [-1, 0, 1]) box.add(24.17, y, z0 + 34.2 + k, 0.06, 2, 0.07, DARK); }
  for (let i = 0; i < 9; i++) box.add(22.9, 3.6, z0 + 31.9 + i * 0.58, 0.06, 0.95, 0.06, DARK); box.add(22.9, 4.5, z0 + 34.2, 0.1, 0.08, 4.9, DARK);
  // Canopy on thin posts, and steps to the wing
  box.add(22.2, 3.5, z0 + 45.1, 4.8, 0.2, 14.8, DARK); for (const z of [45.4, 48.8, 52.2]) box.add(20.1, 0, z0 + z, 0.14, 3.5, 0.14, DARK);
  for (let i = 0; i < 3; i++) box.add(23.1 + i * 0.5, 0, z0 + 48.8, 1.9 - i * 0.5, 0.2 + i * 0.16, 6.4, i % 2 ? "#a79d90" : STONE);
  // The cafe: a bright room, a menu, shelves and the counter with cookies
  lit.add(27.4, 0.1, z0 + 41.1, 0.2, 3.4, 5.3, "#c98d55").add(25.4, 0.12, z0 + 41.1, 4, 0.05, 5.3, "#e9d2a6").add(25.4, 3.36, z0 + 41.1, 4, 0.08, 5.3, "#fff1cf");
  for (const y of [1.5, 2.3]) { lit.add(27.1, y, z0 + 43, 0.4, 0.07, 1.3, WOOD); for (let i = 0; i < 4; i++) lit.add(27.1, y + 0.07, z0 + 42.55 + i * 0.3, 0.22, 0.34 + (i % 2) * 0.1, 0.2, ["#d13512", "#ffb627", "#0f6a57", "#f6efe0"][(i + (y > 2 ? 1 : 0)) % 4]); }
  const c = document.createElement("canvas"); c.width = 512; c.height = 288; const g = c.getContext("2d"); g.fillStyle = "#1d2a26"; g.fillRect(0, 0, 512, 288); g.textAlign = "center"; g.fillStyle = "#ffcf5c"; g.font = "700 62px Georgia, serif"; g.fillText("Today", 256, 78); g.fillStyle = "#fff6e2"; g.font = "600 50px Georgia, serif"; g.fillText("1 past paper", 256, 160); g.fillText("= 3 cookies", 256, 226);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; const menu = new Mesh(new PlaneGeometry(2.5, 1.4), new MeshBasicMaterial({ map })), stand = new Mesh(new BoxGeometry(2.7, 1.9, 0.12), new MeshLambertMaterial({ color: WOOD })), board = new Group(); // a board outside, where everybody reads it
  stand.position.set(0, 0.95, 0); menu.position.set(0, 1.1, 0.07); board.add(stand, menu); board.position.set(19.9, 0.1, z0 + 37.9); board.rotation.set(-0.12, -1.25, 0, "YXZ"); scene.add(board);
  box.add(22.6, 0.1, z0 + 41.1, 1, 1.1, 5, WOOD).add(22.5, 1.2, z0 + 41.1, 1.4, 0.12, 5.2, "#efe6d6"); for (let i = 0; i < 9; i++) box.add(22.08, 0.2, z0 + 38.9 + i * 0.55, 0.05, 0.9, 0.42, i % 2 ? "#a36c42" : "#955f38");
  for (let i = 0; i < 9; i++) box.add(20.7, 3, z0 + 38.85 + i * 0.57, 1.5, 0.08, 0.57, i % 2 ? "#fff4e2" : "#d13512", 0, 0).add(19.97, 2.72, z0 + 38.85 + i * 0.57, 0.06, 0.34, 0.57, i % 2 ? "#fff4e2" : "#d13512");
  for (const [z, n] of [[39.3, 4], [40.3, 6], [42.6, 3]]) { egg.add(22.45, 1.3, z0 + z, 0.95, 0.09, 0.95, "#ffffff"); for (let i = 0; i < n; i++) egg.add(22.45 + (i % 3 - 1) * 0.14, 1.38 + i * 0.1, z0 + z + (i % 2 - 0.5) * 0.12, 0.62, 0.15, 0.62, i % 2 ? "#d99a4e" : "#b9762f"); }
  // Tables under umbrellas
  const tables = [[17.4, 34.4], [17.2, 48.6], [18.2, 53.6]];
  tables.forEach(([x, z], n) => {
    box.add(x, 0, z0 + z, 0.12, 3.1, 0.12, "#f3efe6"); egg.add(x, 0.95, z0 + z, 1.9, 0.14, 1.9, "#efe6d6"); pine.add(x, 2.7, z0 + z, 3.7, 1.1, 3.7, n % 2 ? "#ffb627" : "#d13512");
    for (const s of [-1, 1]) box.add(x, 0.1, z0 + z + s * 1.35, 0.6, 0.5, 0.6, WOOD);
    egg.add(x, 0.6, z0 + z + 1.35, 0.62, 1.1, 0.5, ["#1f5e8c", "#0c6350", "#f0ede4"][n]).add(x, 1.6, z0 + z + 1.35, 0.5, 0.52, 0.5, "#4a3327");
  });
  const big = cookie(1.55); big.position.set(25.2, 13.1, z0 + 41.1); scene.add(big); box.add(25.2, 10.4, z0 + 41.1, 0.16, 1.4, 0.16, DARK);
  return { tables, big };
}

// The three academic blocks: a cream part and a brick part each. The numbers are height and length.
const BLOCKS = [[[13, 12], [11, 6]], [[12.5, 12], [10.5, 9]], [[12.5, 13], [11, 8]]], GAP = 2.4;
function campus(scene, box, glass, lit, night, egg, green, pine, z0, K) {
  const S = K?.S, LAWN = S?.lawn ?? "#7ba23f", PAVE = S?.pave ?? "#c08f80", BRICK2 = S?.dark ?? "#87402f", BENCH = S?.bench ?? "#d7bb3c";
  const zones = {}, doors = {}, trees = [];
  box.add(0, 0.02, z0 + 38, 78, 0.1, 82, LAWN).add(-15, 0.05, z0 + 42, 4.5, 0.12, 74, PAVE).add(0, 0.05, z0 + 9, 64, 0.12, 4, PAVE).add(0, 0.05, z0 + 80, 90, 0.12, 9, PAVE);
  box.add(-7, 0.06, z0 + 24, 2, 0.12, 34, "#cdbfae", 0.5).add(8, 0.06, z0 + 24, 2, 0.12, 34, "#cdbfae", -0.45);
  // Academic blocks along the west side: cream and brick by turns
  BLOCKS.flatMap((parts, b) => parts.map(([h, len], i) => [i ? "b" : "c", h, len, b])).reduce((z, [kind, h, len, b], n) => {
    if (kind === "c") {
      const all = len + BLOCKS[b][1][1];
      zones[`b${b + 1}`] = new Box3(new Vector3(-36.6, 0, z - all), new Vector3(-19.4, h + 1.2, z));
      const board = new Mesh(new PlaneGeometry(9.4, 0.9), new MeshBasicMaterial({ map: sign(S ? ["ENGINEERING BLOCK", "COMPUTING BLOCK", "SCIENCE AND BUSINESS"][b] : `ACADEMIC BLOCK ${b + 1}`), color: night ? "#e8d6bf" : "#ffffff" }));
      board.position.set(-20.2, h + 0.95, z - len / 2); board.rotation.y = Math.PI / 2; scene.add(board);
      const dz = z - len / 2; // the way in, with a light in the hall
      doors[`b${b + 1}`] = { x: -16.9, z: dz - z0, inX: -20.4, inZ: dz - z0 };
      box.add(-20.35, 0, dz, 0.7, 3.5, 3.5, STONE).add(-18.9, 3.5, dz, 3.2, 0.3, 4.2, BRICK2).add(-18.6, 0.05, dz, 6, 0.12, 2.6, PAVE);
      lit.add(-19.98, 0.1, dz, 0.1, 3.1, 2.7, night ? "#ffd995" : "#ffe9bf");
      for (const e of [-1, 1]) box.add(-17.5, 0, dz + e * 1.9, 0.24, 3.5, 0.24, STONE);
    }
    const m = z - len / 2, x = -29 + (kind === "c" ? 1.5 : 0), face = x + 7, floors = Math.round(h / 2.9);
    if (S) { mass(K, kind, face, m, Math.PI / 2, len, 14, h); if (n === 0) mass(K, kind, x, z, 0, 13.6, 0, h, true); return z - len - (kind === "b" ? GAP : 0); }
    box.add(x, 0, m, 14, h, len, kind === "c" ? CREAM : BRICK).add(x, 0, m, 14.2, 2.9, len + 0.1, BRICK2).add(x, h, m, 14.4, 0.4, len + 0.2, kind === "c" ? "#c9a172" : BRICK2);
    for (let f = 0; f < floors; f++) {
      const y = 0.9 + f * 2.85;
      for (let k = 0; k < Math.floor(len / 2.3); k++) windows(glass, lit, night, face + 0.05, y, z - 1.5 - k * 2.3, 0.16, 1.5, 1.1, 0);
      if (n === 0) for (let k = 0; k < 5; k++) windows(glass, lit, night, x - 5 + k * 2.5, y, z + 0.05, 1, 1.5, 0.16, 0);
      if (kind === "c" && f) box.add(face + 0.8, y - 0.5, m, 1.7, 0.9, 3, "#e6c696");
    }
    for (let k = 0; k < Math.floor(len / 3); k++) box.add(x, h + 0.9, z - 2 - k * 3, 9, 0.14, 2.4, "#27394a", 0, 0.32); // solar panels
    return z - len - (kind === "b" ? GAP : 0);
  }, z0 + 78);
  if (S) mass(K, "b", 25, z0 + 16, -Math.PI / 2, 15, 12, 8); else [[31, 16, 12, 8, 15]].forEach(([x, z, w, h, d]) => {
    box.add(x, 0, z0 + z, w, h, d, BRICK).add(x, h, z0 + z, w + 0.3, 0.35, d + 0.3, STONE);
    for (let f = 0; f < 3; f++) for (let k = 0; k < Math.floor(d / 2.4); k++) windows(glass, lit, night, x - w / 2 - 0.05, 0.9 + f * 2.6, z0 + z - d / 2 + 1.5 + k * 2.4, 0.16, 1.4, 1.2, 0);
  });
  const ways = Object.values(doors);
  for (let i = 0; i < 26; i++) if (!ways.some((q) => Math.abs(q.z - 14 - i * 2.5) < 3)) egg.add(-11.4, 0, z0 + 14 + i * 2.5, 1.5, 1.9, 1.5, LEAF[i % 3]);
  for (let i = 0; i < 12; i++) egg.add(-10 + i * 2.1, 0, z0 + 73, 1.6, 2, 1.6, LEAF[(i + 1) % 3]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box.add(s * (6.6 + i * 3.4), 0.1, z0 + 6.2, 3, 0.7, 0.9, LEAF[1]); // hedges
  for (const [x, z, t] of [[-3, 30, 0.2], [5, 42, -0.3], [12, 26, 1]]) box.add(x, 0.5, z0 + z, 2.6, 0.14, 0.7, BENCH, t).add(x, 0.8, z0 + z - 0.35, 2.6, 0.6, 0.1, BENCH, t);
  if (S) { // flower beds: along the library, beside the long path and around the paper box
    const bloom = (x, z, i) => egg.add(x, 0.12, z0 + z, 0.62, 0.55, 0.62, "#4f7f36").add(x, 0.5, z0 + z, 0.4, 0.34, 0.4, S.flowers[(i >> 1) % 3]);
    for (const s of [-1, 1]) for (let i = 0; i < 24; i++) bloom(s * (6 + i * 0.6), 7.2 + (i % 2) * 0.45, i);
    for (let i = 0; i < 78; i++) if (!ways.some((q) => Math.abs(q.z - 13 - i * 0.8) < 3)) bloom(-10.2 + (i % 2) * 0.45, 13 + i * 0.8, i);
    for (let i = 0; i < 20; i++) if (i < 8 || i > 12) bloom(3 + Math.sin(i * 0.314 + 0.15) * 3.1, 52 - Math.cos(i * 0.314 + 0.15) * 3.1, i);
  }
  for (const [x, z, s] of [[-6, 50, 1.25], [14, 56, 1.1], [16.5, 28, 1.1], [-17.6, 12, 0.8], [17, 12, 0.85], [20, 66, 1], [2, 62, 0.8], [-18.6, 34, 0.7], [22, 24, 1], [-18.6, 58, 0.75]]) { green(x, z0 + z, s, rnd() < 0.5); trees.push([x, z, 0.5 + 0.5 * s]); }
  // The paper box on the lawn
  box.add(3, 0, z0 + 52, 4.4, 0.25, 4.4, PAVE).add(3, 0.25, z0 + 52, 2.6, 3.2, 2.2, "#d13512").add(3, 3.45, z0 + 52, 3, 0.35, 2.6, "#10202e").add(3, 2.5, z0 + 53.12, 1.9, 0.22, 0.1, "#10202e");
  const { tables, big } = ssc(scene, box, glass, lit, night, egg, pine, z0, S, K?.wall); tables.forEach(([x, z]) => trees.push([x, z, 1])); trees.push([19.9, 37.9, 1.1]);
  zones.cafe = new Box3(new Vector3(21.4, 0, z0 + 31), new Vector3(36.6, 11.9, z0 + 57.4));
  doors.cafe = { x: 19.2, z: 42.4 };
  zones.library = new Box3(new Vector3(-25, 0, z0 - 13), new Vector3(25, 12.6, z0 + 3.5));
  zones.upload = new Box3(new Vector3(0.6, 0, z0 + 49.6), new Vector3(5.4, 6.5, z0 + 54.4));
  doors.library = { x: 0, z: 7.4, inX: 0, inZ: -1.5 };
  doors.upload = { x: 3, z: 56.4 };
  return { zones, doors, trees, big };
}

export const lerp = (a, b, t) => a + (b - a) * t;
const PATH = [ // camera place, then the point it looks at
  [[-22, 6, 72], [0, 15, 0]], [[3, 4.5, 64], [0, 14, 0]], [[32, 16, 66], [0, 12, 0]], [[34, 36, 104], [0, 5, 6]], [[30, 46, 176], [0, 3, 70]], [[36, 34, 246], [-6, 2, 178]], [[12, 21, 226], [-6, 4, 166]], [[3, 13.5, 193], [0, 6.6, 148]],
];

const VIEWS = { // where the camera looks from in the campus: turn, height angle, distance, and the point it looks at
  all: [0.12, 0.55, 88, -2, 2, 38], cafe: [-1.3, 0.12, 18.5, 21, 4.1, 41.2], b1: [1.2, 0.3, 40, -22, 6, 69], b2: [1.2, 0.3, 42, -22, 6, 47], b3: [1.05, 0.3, 42, -22, 6, 24], library: [0.06, 0.2, 45, 0, 6, 0], upload: [0.55, 0.28, 21, 3, 3, 52],
};
const SHEETS = 26;
// What the walking student cannot pass: x from, x to, z from, z to
const WALLS = [[-60, -19.6, 3, 90], [-26, 26, -14, 3.6], [23.6, 36.6, 31, 57.4], [25, 37, 8.5, 23.5], [21.4, 24, 37.4, 44.8], [1.6, 4.4, 50.8, 53.2]];
const OUTSIDE = ["upload", "cafe"]; // places without a door: he stays in view
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Draws into the canvas. Without `campus`, go(0) is the mosque and go(1) the library.
 *  With `campus` = { labels, onPick, onEnter, onLeave, onWalk, onMove, onJump, inset }, the visitor walks a student around and picks a building.
 *  With `front`, a function that tells how much of the view a form covers, it shows the front of the library. */
export function startIslamabad(canvas, { calm, campus: ask, front: cover, place }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  seed = 7;
  const hour = hourNow(), night = hour < 5.7 || hour >= 18.6, sky = skyAt(hour), scene = new Scene(), camera = new PerspectiveCamera(45, 1, 0.5, 900), Z = 148;
  renderer.shadowMap.enabled = true;
  const paper = document.createElement("canvas"); paper.width = 4; paper.height = 256;
  const pen = paper.getContext("2d"), fade = pen.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, sky.top); fade.addColorStop(0.62, sky.low); fade.addColorStop(1, sky.low); pen.fillStyle = fade; pen.fillRect(0, 0, 4, 256);
  scene.background = new CanvasTexture(paper); scene.background.colorSpace = SRGBColorSpace;
  scene.fog = new Fog(sky.low, 110, night ? 560 : 640);

  const day = Math.max(0, Math.sin(((hour - 5.7) / 12.9) * Math.PI)), dusk = !night && day < 0.45;
  scene.add(new HemisphereLight(night ? "#6f8fc4" : sky.top, night ? "#1c2a2c" : "#8a9a63", night ? 1.5 : 1.7), new AmbientLight("#ffffff", night ? 0.25 : 0.45));
  const sun = new DirectionalLight(night ? "#a9c4ff" : dusk ? "#ffb070" : "#fff1d6", night ? 0.8 : lerp(1.6, 2.7, day));
  sun.position.set(lerp(150, -150, night ? 0.3 : (hour - 5.7) / 12.9), lerp(50, 150, night ? 0.6 : day), 210); sun.target.position.set(0, 0, 100);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 120, bottom: -120, near: 10, far: 520 });
  scene.add(sun, sun.target);
  if (night) for (const [x, y, z, c, p] of [[0, 13, 34, "#fff0cf", 620], [-24, 9, 2, "#ffe9c0", 260], [24, 9, 2, "#ffe9c0", 260], [0, 12, Z + 20, "#ffd9a0", 420], [-10, 14, Z + 50, "#ffd9a0", 380]]) { const l = new PointLight(c, p, 60, 1.9); l.position.set(x, y, z); scene.add(l); }

  const paint = () => new MeshLambertMaterial(), cube = new BoxGeometry(1, 1, 1), ball = new IcosahedronGeometry(0.5, 1);
  const box = new Pile(cube, paint()), glass = new Pile(cube, paint()), lit = new Pile(cube, new MeshBasicMaterial()), crown = new Pile(ball, new MeshLambertMaterial({ flatShading: true })), egg = new Pile(new SphereGeometry(0.5, 10, 8), paint()), pine = new Pile(new ConeGeometry(0.5, 1, 7), new MeshLambertMaterial({ flatShading: true }));
  const green = (x, z, s, isPine) => {
    if (S) { const q = rnd(); if (q < S.palms * 0.6) return palm(K, x, z, s * 1.05); isPine = q < (S.pines ?? 0); }
    const c = LEAF[Math.floor(rnd(0, 4))];
    box.add(x, 0, z, 0.35 * s, 3 * s, 0.35 * s, "#6a4b35");
    if (isPine) for (let i = 0; i < 3; i++) pine.add(x, (1.8 + i * 1.7) * s, z, (4.4 - i * 1.1) * s, 3 * s, (4.4 - i * 1.1) * s, c);
    else { crown.add(x, 2 * s, z, 4.2 * s, 3.8 * s, 4.2 * s, c, rnd(0, 3)); crown.add(x + 1.1 * s, 2.6 * s, z + 0.6 * s, 2.8 * s, 2.6 * s, 2.8 * s, LEAF[1], rnd(0, 3)); }
  };
  const S = STYLES[place], K = S && Object.assign(kit(scene, night, S, { box, glass, lit, egg, crown, pine }), { name: place }); // another campus than Islamabad
  if (S) backdrop(K, rnd); else mosque(scene, night, box, lit);
  const tick = S ? hallOf(K, Z) : library(scene, night, box, glass, lit, egg, Z);
  const { zones, doors, trees, big } = campus(scene, box, glass, lit, night, egg, green, pine, Z, K);

  // Between them: a green city with one long avenue
  box.add(27, 0.02, 92, 7, 0.08, 118, "#59616a").add(27, 0.07, 92, 0.3, 0.06, 118, "#e8d9a0");
  for (let i = 0; i < 330; i++) {
    const x = rnd(-135, 135), z = rnd(50, 134);
    if (Math.abs(x - 27) < 8 || (Math.abs(x) < 34 && z < 84)) continue; // keep the view of the mosque open
    if (rnd() < 0.42) { const h = rnd(1.8, Math.abs(x) > 50 ? 7.5 : 4), w = rnd(3, 6), d = rnd(3, 6); box.add(x, 0, z, w, h, d, ["#e5ded0", "#d8c9b3", "#c98f76", "#eceae4", "#bfc6c7"][Math.floor(rnd(0, 5))]); if (night) for (let k = 0; k < 2; k++) lit.add(x + rnd(-1, 1), rnd(0.6, h - 0.9), z + d / 2 + 0.05, 0.7, 0.6, 0.1, "#ffd284"); } else green(x, z, rnd(0.55, 1.05), rnd() < 0.3);
  }
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1; green(s * rnd(30, 100), rnd(-26, 40), rnd(0.7, 1.4), rnd() < 0.5); }
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; green(s * rnd(42, 120), rnd(136, 232), rnd(0.7, 1.3), rnd() < 0.4); }

  const land = new Mesh(new PlaneGeometry(1400, 1400), new MeshLambertMaterial({ color: S?.lawn ?? "#6f8f4c" })); land.rotation.x = -Math.PI / 2; land.position.y = -0.03; land.receiveShadow = true; scene.add(land);
  const hills = new PlaneGeometry(760, 190, 110, 30), p = hills.attributes.position, shade = [], low = new Color(S?.hill?.[0] ?? "#5d8048"), high = new Color(S?.hill?.[1] ?? "#39604a"); hills.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), back = (95 - p.getZ(i)) / 190, ridge = 0.5 + 0.28 * Math.sin(x / 47 + 1.4) + 0.17 * Math.sin(x / 19 + back * 7) + 0.12 * Math.sin(x / 8.3 + back * 15);
    const y = Math.pow(Math.min(1, back * 1.7), 1.35) * (22 + 46 * ridge) * (back > 0.8 ? 1 - (back - 0.8) * 1.4 : 1); p.setY(i, y * (S?.hills ?? 1) - 0.3); tint.copy(low).lerp(high, Math.min(1, y / 45)).toArray(shade, i * 3);
  }
  hills.setAttribute("color", new Float32BufferAttribute(shade, 3)); hills.computeVertexNormals();
  const range = new Mesh(hills, new MeshLambertMaterial({ vertexColors: true, flatShading: true })); range.position.z = -122 + (S?.near ?? 0); if (!S || S.hills) scene.add(range);
  if (night) { const s = []; for (let i = 0; i < 420; i++) { const q = rnd(-1.3, 1.3), up = rnd(0.16, 1.1); s.push(Math.sin(q) * 780 * Math.cos(up), Math.sin(up) * 780, -Math.cos(q) * 780 * Math.cos(up) + 60); } const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(s, 3)); scene.add(new Points(g, new PointsMaterial({ color: "#ffffff", size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }))); }
  box.build(scene); glass.build(scene, false); lit.build(scene, false); crown.build(scene); egg.build(scene); pine.build(scene); K?.build(true);

  // Things that move: cars on the avenue, students on the paths, birds over the mosque
  const cars = new Pile(cube, night ? new MeshBasicMaterial() : paint()), folk = new Pile(new CylinderGeometry(0.5, 0.36, 1, 6), paint()), heads = new Pile(ball, paint()), birds = new Pile(new ConeGeometry(0.5, 1, 3), new MeshBasicMaterial({ color: night ? "#c9d6e6" : "#2b3a44" }));
  for (let i = 0; i < 16; i++) cars.add(0, 0, 0, 1, 1, 1, night ? (i % 2 ? "#ffe6b0" : "#ff5b45") : ["#ffffff", "#c33a2c", "#2c5f8a", "#20272c", "#e8b23a"][i % 5]);
  for (let i = 0; i < 26; i++) { folk.add(0, 0, 0, 1, 1, 1, ["#d13512", "#1f5e8c", "#f0ede4", "#2b2b33", "#0c6350", "#ffb627"][i % 6]); heads.add(0, 0, 0, 1, 1, 1, i % 3 ? "#4a3327" : "#e9e2d6"); }
  for (let i = 0; i < 18; i++) birds.add(0, 0, 0, 1, 1, 1);
  const M = [cars, folk, heads, birds].map((q) => q.build(scene, false));
  const put = (mesh, i, x, y, z, w, h, d, turn = 0, roll = 0) => { at.position.set(x, y, z); at.rotation.set(0, turn, roll, "YXZ"); at.scale.set(w, h, d); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); };
  function move(t) {
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; put(M[0], i, 27 + s * 1.8, 0.6, 34 + ((((i * 7.3 + s * t * (5 + (i % 3))) % 116) + 116) % 116), 1.2, night ? 0.35 : 0.9, night ? 0.5 : 2.5); }
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, go = (((i * 11.7 + s * t * (0.9 + (i % 4) * 0.12)) % 66) + 66) % 66, across = i % 5 === 0, x = across ? go - 30 : -15 + ((i * 1.7) % 3.4) - 1.7, z = across ? Z + 8 + (i % 3) : Z + 12 + go, y = Math.abs(Math.sin(t * 5 + i)) * 0.06;
      put(M[1], i, x, 0.75 + y, z, 0.62, 1.15, 0.45); put(M[2], i, x, 1.58 + y, z, 0.46, 0.5, 0.46);
    }
    for (let i = 0; i < 18; i++) { const q = t * 0.22 + i * 0.19 + (i % 3) * 0.05, r = 23 + (i % 4) * 2.4; put(M[3], i, Math.cos(q) * r, (S ? 27 : 21) + Math.sin(t * 0.7 + i) * 1.4 + (i % 5), (S ? Z + 30 : 0) + Math.sin(q) * r, 0.9 + Math.abs(Math.sin(t * 7 + i)) * 0.9, 0.14, 0.45, -q, Math.sin(t * 7 + i) * 0.35); }
    for (const m of M) m.instanceMatrix.needsUpdate = true;
  }

  // The campus you can touch: sheets of paper over each block, a frame around the chosen one, and a camera that turns
  const ids = Object.keys(zones), counts = Object.fromEntries(ids.map((k) => [k, 0])), view3 = [...VIEWS.all], want = [...VIEWS.all];
  let sheets, frameBox, courier, snack, meal = null, trip = null, picked = null, hover = null, rest = 0;
  if (ask) {
    sheets = new Pile(cube, night ? new MeshBasicMaterial() : paint());
    for (let i = 0; i < SHEETS * ids.length; i++) sheets.add(0, -9, 0, 0.01, 0.01, 0.01, i % 5 ? "#ffffff" : "#ffe08a");
    sheets = sheets.build(scene, false);
    frameBox = new LineSegments(new EdgesGeometry(cube), new LineBasicMaterial({ color: "#ffb627", fog: false })); frameBox.visible = false; scene.add(frameBox);
    courier = new Mesh(cube, new MeshBasicMaterial({ color: "#fff4c2" })); courier.visible = false; scene.add(courier);
    snack = cookie(0.42); snack.visible = false; scene.add(snack);
  }
  // The student. Places are inside the campus, so without Z.
  const kid = ask && { ...makeKid(scene, night), x: -5, z: 38, face: -2.28, speed: 0, up: 0, vy: 0, size: 1, inside: null, near: null, goal: null, stuck: 0, hops: 0 };
  const keys = new Set(), stick = { x: 0, y: 0, off: false }, slide = { x: 0, y: 0 };
  let map = false, playing = false, mats, mark;
  if (ask) {
    mats = Object.entries(doors).map(([id, q]) => { const m = new Mesh(new TorusGeometry(1.5, 0.11, 8, 36), new MeshBasicMaterial({ color: id === "upload" ? "#ff5a2b" : "#ffb627" })); m.rotation.x = Math.PI / 2; m.position.set(q.x, 0.24, Z + q.z); scene.add(m); return m; });
    mark = new Mesh(new TorusGeometry(0.6, 0.1, 8, 24), new MeshBasicMaterial({ color: "#ffffff" })); mark.rotation.x = Math.PI / 2; mark.visible = false; scene.add(mark);
  }
  const pushes = () => { let x = stick.off ? 0 : stick.x, y = stick.off ? 0 : stick.y; if (keys.has("left")) x--; if (keys.has("right")) x++; if (keys.has("up")) y++; if (keys.has("down")) y--; const n = Math.hypot(x, y); return n > 1 ? [x / n, y / n] : [x, y]; };
  const busy = () => { const [x, y] = pushes(); return Boolean(x || y || kid?.goal || kid?.up || kid?.hops || (kid?.inside && kid.size > 0.02)); };
  function enter(id) {
    kid.near = id; kid.goal = null; keys.clear(); stick.off = true;
    if (!OUTSIDE.includes(id)) kid.inside = id;
    if (picked !== id) ask.onEnter(id);
  }
  function comeOut() {
    if (!kid.inside) return;
    const q = doors[kid.inside], side = kid.inside === "library"; kid.near = kid.inside; kid.inside = null;
    kid.x = q.x; kid.z = q.z; kid.size = 0.2; kid.face = side ? 0 : Math.PI / 2;
    want[0] = side ? 0.25 : 1.2; // the camera waits in front of the door
  }
  function runTo(id) { // the student goes to the building that was picked with a button or the search
    comeOut(); const q = doors[id], far = Math.hypot(q.x - kid.x, q.z - kid.z);
    if (calm || far < 0.6) { kid.x = q.x; kid.z = q.z; kid.size = 1; enter(id); if (kid.inside) kid.size = 0; return; }
    kid.goal = { x: q.x, z: q.z, door: id, pace: Math.max(15, far / 1.7) }; kid.stuck = 0;
  }
  function step(dt) {
    let vx = 0, vz = 0; const [px, py] = pushes();
    if ((px || py) && picked) ask.onLeave(); // walking away closes the shelf
    if ((px || py) && map) { map = false; ask.onWalk(); aimCamera(); }
    if (kid.inside) { // through the door
      const q = doors[kid.inside]; kid.size = Math.max(0, kid.size - dt * 2.4);
      kid.x += (q.inX - kid.x) * (1 - Math.exp(-dt * 6)); kid.z += (q.inZ - kid.z) * (1 - Math.exp(-dt * 6)); kid.face = kid.inside === "library" ? Math.PI : -Math.PI / 2; kid.speed = 6;
    } else {
      kid.size = Math.min(1, kid.size + dt * 3);
      if (px || py) {
        kid.goal = null; const a = view3[0], pace = keys.has("fast") ? 17 : 11;
        vx = (-Math.sin(a) * py + Math.cos(a) * px) * pace; vz = (-Math.cos(a) * py - Math.sin(a) * px) * pace;
        for (const id in doors) { // a gentle pull, so nobody has to hit the door exactly
          const q = doors[id], dx = q.x - kid.x, dz = q.z - kid.z, d = Math.hypot(dx, dz), v = Math.hypot(vx, vz);
          if (kid.near !== id && d > 0.1 && d < 6 && v && (dx * vx + dz * vz) / (d * v) > 0.55) { vx += ((dx / d) * v - vx) * 0.6; vz += ((dz / d) * v - vz) * 0.6; }
        }
        if (!hold) want[0] -= px * dt * 0.95;
      } else if (kid.goal) {
        const dx = kid.goal.x - kid.x, dz = kid.goal.z - kid.z, d = Math.hypot(dx, dz), pace = kid.goal.pace ?? 11;
        if (d < 0.35) kid.goal = null; else { const v = Math.min(pace, d / Math.max(dt, 0.016)); vx = (dx / d) * v; vz = (dz / d) * v; if (!picked && !map && !hold) want[0] += turnTo(want[0], Math.atan2(-dx, -dz)) * (1 - Math.exp(-dt * 0.7)); }
      }
      const ox = kid.x, oz = kid.z, R = 0.75; kid.x += vx * dt; kid.z += vz * dt;
      for (const [a, b, c, d] of WALLS) if (kid.x > a - R && kid.x < b + R && kid.z > c - R && kid.z < d + R) {
        const out = [kid.x - a + R, b + R - kid.x, kid.z - c + R, d + R - kid.z], least = out.indexOf(Math.min(...out));
        if (least === 0) kid.x = a - R; else if (least === 1) kid.x = b + R; else if (least === 2) kid.z = c - R; else kid.z = d + R;
      }
      for (const [x, z, r] of trees) { const dx = kid.x - x, dz = kid.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r + 0.4) { kid.x = x + (dx / d) * (r + 0.4); kid.z = z + (dz / d) * (r + 0.4); } }
      kid.x = Math.min(38, Math.max(-38, kid.x)); kid.z = Math.min(86, Math.max(4.6, kid.z));
      const real = dt ? Math.hypot(kid.x - ox, kid.z - oz) / dt : 0, wish = Math.hypot(vx, vz);
      kid.speed += (real - kid.speed) * (1 - Math.exp(-dt * 12));
      if (wish > 0.3) kid.face += turnTo(kid.face, Math.atan2(vx, vz)) * (1 - Math.exp(-dt * 13));
      if (kid.goal && dt) { kid.stuck = real < wish * 0.3 ? kid.stuck + dt : 0; if (kid.stuck > 0.45) { if (kid.goal.door) { kid.x = kid.goal.x; kid.z = kid.goal.z; } kid.goal = null; } }
      let close = null; for (const id in doors) if (Math.hypot(doors[id].x - kid.x, doors[id].z - kid.z) < (kid.near === id ? 2.9 : 1.9)) close = id;
      if (picked === "cafe" && kid.near === "cafe" && kid.speed < 0.5) kid.face += turnTo(kid.face, -0.75) * (1 - Math.exp(-dt * 6)); // he turns to you
      if (!close) kid.near = null; else if (kid.near !== close && (!picked || picked === close)) enter(close);
    }
    if (kid.hops && !kid.up) { kid.hops--; kid.vy = 8.5; }
    if (kid.vy || kid.up) { kid.up = Math.max(0, kid.up + kid.vy * dt); kid.vy = kid.up ? kid.vy - 25 * dt : 0; }
    kid.pose(kid.x, Z + kid.z, kid.face, kid.speed, kid.up, kid.size, dt);
    mark.visible = Boolean(kid.goal && !kid.goal.door); if (mark.visible) mark.position.set(kid.goal.x, 0.26, Z + kid.goal.z);
    if (!picked && !map) { want[3] = kid.x; want[4] = 2.8 + kid.up * 0.3; want[5] = kid.z; }
  }
  function aimCamera() { // the chosen building, the whole campus, or over the shoulder of the student
    const v = picked ? VIEWS[picked] : map ? VIEWS.all : null;
    if (!v) { want[1] = 0.27; want[2] = 17.5; return; }
    v.forEach((n, i) => { want[i] = n; }); want[0] = view3[0] + turnTo(view3[0], v[0]);
  }
  function eat(now) { // cookies fly from the counter into his mouth, one after the other
    if (!meal) return;
    const q = Math.min(1, (now - meal.start) / 750), s = q * q * (3 - 2 * q);
    if (q < 0) return;
    snack.visible = true; snack.position.set(lerp(22.4, kid.x + Math.sin(kid.face) * 0.6, s), lerp(2, 2.1 + kid.up, s) + Math.sin(q * Math.PI) * 1.5, Z + lerp(40.3, kid.z + Math.cos(kid.face) * 0.6, s)); snack.rotation.set(q * 5, q * 7, 0); snack.scale.setScalar(q > 0.85 ? Math.max(0.05, (1 - q) / 0.15) : 1);
    kid.chew(q > 0.5 ? 1 : 0);
    if (q === 1) { ask.onBite(); snack.visible = false; meal = --meal.left ? { left: meal.left, start: now + 260 } : null; kid.chew(0); if (!meal) kid.hops = 1; }
  }
  const mid = new Vector3(), dims = new Vector3(), spot = new Vector3(), far = new Vector3();
  function papers(t) {
    ids.forEach((id, n) => {
      const zone = zones[id], on = id === (hover ?? picked), many = id === "upload" ? 3 : Math.min(SHEETS, counts[id]);
      zone.getCenter(mid); zone.getSize(dims);
      for (let i = 0; i < SHEETS; i++) {
        const k = n * SHEETS + i, q = t * (on ? 1.1 : 0.3) + i * 2.4, wide = id === "upload" ? 1.6 : 2.2 + (i % 5) * (id === "library" ? 1.5 : 0.8);
        if (i >= many) put(sheets, k, 0, -9, 0, 0.01, 0.01, 0.01);
        else put(sheets, k, mid.x + Math.cos(q) * wide, zone.max.y + 2.2 + (i % 7) * 0.75 + Math.sin(t * 1.3 + i) * 0.35, mid.z + Math.sin(q) * wide, 0.9, 1.2, 0.05, -q, Math.sin(t + i) * 0.3);
      }
    });
    sheets.instanceMatrix.needsUpdate = true;
    const zone = zones[hover ?? picked];
    frameBox.visible = Boolean(zone);
    if (zone) { zone.getCenter(frameBox.position); zone.getSize(frameBox.scale).addScalar(0.5); }
    mats.forEach((m, i) => m.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.07));
    if (trip) { // a new paper flies from the box to its block
      const q = Math.min(1, (performance.now() - trip.start) / 1900);
      zones.upload.getCenter(mid); zones[trip.to].getCenter(far); far.y = zones[trip.to].max.y + 2;
      courier.visible = q < 1; courier.position.lerpVectors(mid, far, q * q * (3 - 2 * q)); courier.position.y += Math.sin(q * Math.PI) * 13; courier.scale.set(1.8, 2.4, 0.08); courier.rotation.set(q * 7, q * 9, 0);
      if (q === 1) trip = null;
    }
  }
  function orbit(dt, t) {
    const ease = calm ? 1 : 1 - Math.exp(-dt * 4.5);
    view3.forEach((v, i) => { view3[i] = v + (want[i] - v) * ease; });
    rest += dt;
    const [turn, up, dist, x, y, z] = view3, a = turn + (calm || !map || picked ? 0 : Math.sin(t * 0.18) * 0.14 * Math.min(1, rest / 4)); let d = dist * (camera.aspect < 1 ? (picked ? 1.12 : map ? 1.45 : 0.8) : 1);
    look.set(x, y, Z + z);
    if (!map && !picked) { // keep walls out of the way of the camera
      far.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)); ray.ray.set(look, far);
      for (const q of solid) if (!q.containsPoint(look) && ray.ray.intersectBox(q, hit)) d = Math.min(d, Math.max(5, hit.distanceTo(look) - 0.8));
    }
    const gap = ask.inset(), w = canvas.clientWidth, h = canvas.clientHeight; // the open shelf covers a part, so move the picture beside it
    slide.x += (gap.right / 2 - slide.x) * ease; slide.y += (gap.bottom / 2 - slide.y) * ease;
    if (Math.abs(slide.x) + Math.abs(slide.y) > 0.5) camera.setViewOffset(w, h, slide.x, slide.y, w, h); else if (camera.view?.enabled) camera.clearViewOffset();
    camera.position.set(x + Math.sin(a) * Math.cos(up) * d, y + Math.sin(up) * d, Z + z + Math.cos(a) * Math.cos(up) * d);
  }
  function labels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const id of ids) {
      const el = ask.labels[id]; if (!el) continue;
      zones[id].getCenter(spot); spot.y = zones[id].max.y + (id === "upload" ? 0.5 : id === "cafe" ? 3.4 : 1.5);
      if (!map && !picked && id === "cafe") spot.set(20.5, 5, Z + 41); else if (!map && !picked && id[0] === "b") spot.set(-19, 6.4, Z + doors[id].z); // over the door while walking
      spot.project(camera);
      const x = (spot.x * 0.5 + 0.5) * w, y = (0.5 - spot.y * 0.5) * h, out = spot.z > 1 || x < -30 || x > w + 30 || y < (map || picked ? 0 : -500) || y > h - 62, half = el.offsetWidth / 2 + 6;
      el.style.visibility = out ? "hidden" : "visible";
      el.style.transform = `translate(${Math.min(Math.max(x, half), w - half).toFixed(1)}px, ${Math.max(y, 44).toFixed(1)}px) translate(-50%, -100%)`;
    }
    const tag = ask.labels.me; if (!tag) return;
    spot.set(kid.x, 3.35 + kid.up, Z + kid.z).project(camera);
    tag.style.visibility = kid.size < 0.5 || spot.z > 1 ? "hidden" : "visible";
    tag.style.transform = `translate(${((spot.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - spot.y * 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
  }
  const ray = new Raycaster(), dot = new Vector2(), hit = new Vector3(), floor = new Plane(new Vector3(0, 1, 0), 0), solid = WALLS.slice(0, 4).map(([a, b, c, d], i) => new Box3(new Vector3(a, 0, Z + c), new Vector3(b, i < 2 ? 12.5 : 9, Z + d)));
  function under(e) {
    const q = canvas.getBoundingClientRect(); dot.set(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2); ray.setFromCamera(dot, camera);
    return ids.filter((id) => ray.ray.intersectBox(zones[id], hit)).sort((m, n) => zones[m].distanceToPoint(camera.position) - zones[n].distanceToPoint(camera.position))[0] ?? null;
  }
  let hold = null;
  const down = (e) => { playing = true; hold = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture?.(e.pointerId); };
  const drag = (e) => {
    if (!hold) { if (e.pointerType === "mouse") { hover = under(e); canvas.style.cursor = hover ? "pointer" : "grab"; if (calm) draw(0); } return; }
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    if (!hold.moved && Math.hypot(dx, dy) < 7) return;
    hold = { x: e.clientX, y: e.clientY, moved: true }; rest = 0;
    want[0] -= dx * 0.006; want[1] = Math.min(1.25, Math.max(0.1, want[1] + dy * 0.004)); canvas.style.cursor = "grabbing"; if (calm) draw(0);
  };
  const up = (e) => { const tap = hold && !hold.moved; hold = null; canvas.style.cursor = "grab"; if (!tap) return;
    const id = under(e); if (id) return ask.onPick(id);
    if (picked || !ray.ray.intersectPlane(floor, hit)) return; // a tap on the ground: walk there
    const x = hit.x, z = hit.z - Z; if (x < -38 || x > 38 || z < 4 || z > 88) return;
    if (map) { map = false; ask.onWalk(); aimCamera(); }
    kid.goal = { x, z }; kid.stuck = 0; run();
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
  const cancel = () => { hold = null; }, leave = () => { hover = null; };
  const hands = ask ? [["pointerdown", down], ["pointermove", drag], ["pointerup", up], ["pointercancel", cancel], ["pointerleave", leave]] : [];
  const wide = ask ? [["keydown", press], ["keyup", release], ["blur", letGo], ["pointerdown", elsewhere]] : [];
  let front = false;
  hands.forEach(([k, f]) => canvas.addEventListener(k, f)); wide.forEach(([k, f]) => addEventListener(k, f));

  const V = (n) => new CatmullRomCurve3(PATH.map((q) => new Vector3(...q[n])), false, "centripetal"), eye = V(0), aim = V(1), look = new Vector3();
  let goal = 0, now = 0, loop = 0, seen = false, last = 0, frames = 0, slow = 0, ratio = Math.min(devicePixelRatio, 1.75), mouse = 0, sway = 0;
  let came = 0, going = 0; // the front view: how far the camera has arrived, and how far it is through the door
  function facade(dt, t) {
    came = calm ? 1 : came + (1 - came) * (1 - Math.exp(-dt * 1.5)); if (going) going = Math.min(1, going + dt / 1.35);
    const w = canvas.clientWidth, h = canvas.clientHeight, { right, bottom } = cover(), top = 70, q = going * going * (3 - 2 * going), e = Math.min(1, going * 1.9), line = e * e * (3 - 2 * e); // first in line with the door, then through it
    const tall = 2 * Math.tan((camera.fov * Math.PI) / 360), d = Math.max((25 / (tall * camera.aspect)) * (w / Math.max(80, w - right)), (16.5 / tall) * (h / Math.max(80, h - bottom - top)));
    const a = 0.16 * Math.sin(t * 0.16) + sway * 0.25 + (1 - came) * 0.7, far = Math.min(74, d) * (1 + (1 - came) * 0.45);
    look.set(0, lerp(6.4, 2.5, q), Z - 7 * q); camera.position.set(lerp(Math.sin(a) * far, 0, line), lerp(6.2 + (1 - came) * 9, 2.4, q), Z + lerp(Math.cos(a) * far, -2.6, q));
    camera.setViewOffset(w, h, (right / 2) * (1 - line), ((bottom - top) / 2) * (1 - line), w, h);
  }
  function draw(t, dt = 0) {
    big.rotation.y = calm ? 0.9 : t * 0.7; move(t); tick(going > 0 || kid?.inside === "library" || (kid && Math.hypot(kid.x, kid.z - 7.4) < 4.5), dt);
    if (ask) { step(dt); eat(performance.now()); papers(t); orbit(dt, t); } else if (cover) facade(dt, t); else { eye.getPoint(now, camera.position); aim.getPoint(now, look); camera.position.x += sway * 2.2; }
    camera.lookAt(look);
    renderer.render(scene, camera);
    if (ask) labels();
  }
  function frame(ms) {
    loop = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (ms - last) / 1000)); // the first frame can carry a time before the start
    last = ms;
    now += (goal - now) * (1 - Math.exp(-dt * 6)); sway += (mouse - sway) * (1 - Math.exp(-dt * 3));
    draw(calm ? 0 : ms / 1000, dt);
    if (calm && !busy()) return run();
    slow += dt; // a weak phone gets fewer pixels, not a slow page
    if (++frames === 40) { if (slow / frames > 0.03 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.72); size(); } frames = slow = 0; }
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = camera.aspect < 1 ? lerp(74, 48, Math.max(0, (camera.aspect - 0.45) / 0.55)) : 44; camera.updateProjectionMatrix();
    draw(loop && !calm ? last / 1000 : 0); // a new size empties the canvas, so fill it at once
  }
  const run = () => { const on = seen && !document.hidden && (!calm || (ask && busy())); if (on && !loop) { last = performance.now(); loop = requestAnimationFrame(frame); } else if (!on && loop) { cancelAnimationFrame(loop); loop = 0; } };
  const point = (e) => { if (e.pointerType === "mouse") mouse = e.clientX / innerWidth - 0.5; };
  const watch = new ResizeObserver(size), view = new IntersectionObserver((all) => { const e = all.at(-1); seen = e.isIntersecting; front = e.intersectionRatio > 0.45; if (!front) keys.clear(); run(); }, { threshold: [0, 0.46] });
  watch.observe(canvas); view.observe(canvas); document.addEventListener("visibilitychange", run); addEventListener("pointermove", point, { passive: true });
  size();
  renderer.shadowMap.autoUpdate = false; // nothing large moves, so one shadow picture is enough
  return {
    enter() { going = 0.001; },
    pick(id) { // null closes the shelf and the student walks on
      const before = picked; picked = id; hover = null;
      if (!id) { kid.goal = null; comeOut(); } else if (kid.inside !== id && !(OUTSIDE.includes(id) && kid.near === id)) runTo(id);
      if (id || before || !kid.shown) aimCamera();
      if (!kid.shown) { kid.shown = true; if (!id) { want[0] = 0.857; view3[0] = 0.5; } }
      run(); if (calm) draw(0);
    },
    map(on) { map = on; kid.goal = null; aimCamera(); if (!on) want[0] = view3[0] + turnTo(view3[0], 0.857); if (calm) draw(0); },
    stick(x, y) { stick.x = x; stick.y = y; if (!x && !y) stick.off = false; else playing = true; run(); },
    jump() { if (!kid.up && !kid.inside) { kid.vy = 9.5; kid.up = 0.01; run(); } },
    turn(by) { want[0] += by; rest = 0; if (calm) draw(0); },
    count(next) { Object.assign(counts, next); if (calm) draw(0); },
    send(to) { if (!calm && zones[to]) trip = { to, start: performance.now() }; if (!calm) kid.hops = 3; },
    feed(n) { // false when nothing will move
      if (calm || kid.near !== "cafe") return false;
      if (meal) meal.left += n; else meal = { left: n, start: performance.now() };
      return true;
    },
    go(v) { if (!Number.isFinite(v)) return; goal = Math.min(1, Math.max(0, v)); if (calm) { now = goal; draw(0); } },
    stop() {
      hands.forEach(([k, f]) => canvas.removeEventListener(k, f)); wide.forEach(([k, f]) => removeEventListener(k, f));
      seen = false; run(); watch.disconnect(); view.disconnect(); document.removeEventListener("visibilitychange", run); removeEventListener("pointermove", point);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); });
      scene.background.dispose(); sun.shadow.dispose(); renderer.dispose();
      setTimeout(() => { if (!canvas.isConnected) renderer.forceContextLoss(); }); // changing the campus often must not fill the graphics card
    },
  };
}
