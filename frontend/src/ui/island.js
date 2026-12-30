// Two small 3D scenes: a floating island with the campus on it (About) and a red letterbox (Contact).
import {
  AmbientLight, BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, RingGeometry, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from "three";
import { hourNow } from "../lib/format";
import { skyAt } from "./Horizon";
import { Pile, lerp, library, mosque } from "./islamabad";
import { makeKid } from "./kid";

const at = new Object3D(), ease = (q) => q * q * (3 - 2 * q), clamp = (v) => Math.min(1, Math.max(0, v));

/** The parts both scenes share: sky, light, drag to turn, and a loop that rests when nobody looks. */
export function stage(canvas, calm, { far, onDraw, onTap }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), scene = new Scene(), camera = new PerspectiveCamera(36, 1, 0.3, 900);
  const hour = hourNow(), night = hour < 5.7 || hour >= 18.6, day = Math.max(0, Math.sin(((hour - 5.7) / 12.9) * Math.PI)), sky = skyAt(hour);
  const paper = document.createElement("canvas"); paper.width = 4; paper.height = 256;
  const pen = paper.getContext("2d"), fade = pen.createLinearGradient(0, 0, 0, 256); fade.addColorStop(0, sky.top); fade.addColorStop(0.8, sky.low); pen.fillStyle = fade; pen.fillRect(0, 0, 4, 256);
  scene.background = new CanvasTexture(paper); scene.background.colorSpace = SRGBColorSpace; scene.fog = new Fog(sky.low, far, far * 4);
  scene.add(new HemisphereLight(night ? "#7d9bd0" : "#dcefff", night ? "#26343a" : "#8a9a63", night ? 1.7 : 1.9), new AmbientLight("#ffffff", night ? 0.3 : 0.45));
  const sun = new DirectionalLight(night ? "#b4caff" : day < 0.45 ? "#ffb070" : "#fff1d6", night ? 1 : lerp(1.7, 2.6, day)); sun.position.set(40, 60, 70); scene.add(sun);
  if (night) { const s = []; for (let i = 0; i < 260; i++) { const a = i * 2.39996, y = ((i * 37) % 100) / 100; s.push(Math.cos(a) * 420, 20 + y * 300, Math.sin(a) * 420); } const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(s, 3)); scene.add(new Points(g, new PointsMaterial({ color: "#ffffff", size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }))); }

  let loop = 0, seen = false, last = 0, clock = 0, frames = 0, slow = 0, ratio = Math.min(devicePixelRatio, 2), turn = 0, spin = 0, hold = null, mx = 0, my = 0;
  const S = { scene, camera, night, turn: 0, mx: 0, my: 0 };
  const draw = (dt) => { clock += dt; onDraw(S, clock, dt); renderer.render(scene, camera); };
  function frame(ms) {
    loop = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000)); last = ms;
    if (!hold) { turn += spin * dt; spin *= Math.exp(-dt * 2.2); }
    S.turn = turn; S.mx += (mx - S.mx) * (1 - Math.exp(-dt * 4)); S.my += (my - S.my) * (1 - Math.exp(-dt * 4));
    draw(dt); slow += dt;
    if (++frames === 40) { if (slow / frames > 0.03 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.72); size(); } frames = slow = 0; }
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); S.w = w; S.h = h; draw(0);
  }
  const run = () => { const on = seen && !document.hidden && !calm; if (on && !loop) { last = performance.now(); loop = requestAnimationFrame(frame); } else if (!on && loop) { cancelAnimationFrame(loop); loop = 0; } };
  const down = (e) => { hold = { x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0 }; spin = 0; };
  const move = (e) => {
    if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }
    if (!hold) return;
    const dx = e.clientX - hold.x, dt = Math.max(8, e.timeStamp - hold.at); hold.x = e.clientX; hold.at = e.timeStamp; hold.moved += Math.abs(dx);
    turn -= dx * 0.0065; spin = (-dx * 0.0065 * 1000) / dt; if (calm) { S.turn = turn; draw(0); }
  };
  const up = (e) => { if (hold && hold.moved < 8 && e.target === canvas && e.type === "pointerup") onTap?.(); hold = null; };
  const watch = new ResizeObserver(size), view = new IntersectionObserver((all) => { seen = all.at(-1).isIntersecting; run(); });
  const wide = [["pointermove", move], ["pointerup", up], ["pointercancel", up]];
  canvas.addEventListener("pointerdown", down); wide.forEach(([k, f]) => addEventListener(k, f, { passive: true })); document.addEventListener("visibilitychange", run);
  S.start = () => { size(); watch.observe(canvas); view.observe(canvas); };
  S.redraw = () => draw(0);
  S.stop = () => {
    seen = false; run(); watch.disconnect(); view.disconnect(); canvas.removeEventListener("pointerdown", down); wide.forEach(([k, f]) => removeEventListener(k, f)); document.removeEventListener("visibilitychange", run);
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); scene.background.dispose(); renderer.dispose(); setTimeout(() => { if (!canvas.isConnected) renderer.forceContextLoss(); });
  };
  return S;
}
export const flat = (color, extra) => new MeshLambertMaterial({ color, flatShading: true, ...extra });
export function clouds(scene, night, spots) {
  const puff = new Pile(new IcosahedronGeometry(0.5, 1), new MeshLambertMaterial({ color: night ? "#5b6d92" : "#ffffff", emissive: night ? "#26334f" : "#8fa6b5", emissiveIntensity: 0.5, flatShading: true })), sky = new Group();
  for (const [x, y, z, s] of spots) for (const [a, b, c, w] of [[0, 0, 0, 1], [0.62, -0.1, 0.1, 0.7], [-0.64, -0.12, 0, 0.74], [0.18, 0.22, -0.1, 0.66]]) puff.add(x + a * s, y + b * s, z + c * s, s * w * 1.2, s * w * 0.72, s * w);
  puff.build(sky, false); scene.add(sky); return sky;
}

const SPOTS = [ // turn, height angle, distance, and the point to look at: one for each chapter
  [-0.38, 0.3, 122, [0, 3, 0]], [0.42, 0.2, 84, [0, 9, 10]], [2.75, 0.34, 112, [0, 3, 0]], [6.02, 0.13, 11.5, [0.2, 2.1, 30]],
];
/** The campus on a floating island. go(0..1) walks through the chapters. `side` says how much of the view the text covers. */
export function startIsland(canvas, { calm, side }) {
  let goal = 0, now = 0, hop = 0, up = 0; const look = new Vector3(), next = new Vector3(), world = new Group(), front = new Group();
  const S = stage(canvas, calm, { far: 150, onDraw: draw, onTap: () => { hop = 1; } }), { scene, camera, night } = S;
  const paint = () => new MeshLambertMaterial(), cube = new BoxGeometry(1, 1, 1), piles = (to) => {
    const p = { box: new Pile(cube, paint()), glass: new Pile(cube, paint()), lit: new Pile(cube, new MeshBasicMaterial()), egg: new Pile(new SphereGeometry(0.5, 10, 8), paint()), crown: new Pile(new IcosahedronGeometry(0.5, 1), flat("#ffffff")), pine: new Pile(new ConeGeometry(0.5, 1, 7), flat("#ffffff")) };
    p.build = () => Object.values(p).forEach((q) => q.build && q.list && q.build(to, false)); return p;
  };
  // Ground: grass on top, rock that narrows below
  const rock = new ConeGeometry(43, 46, 13, 5), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.round(Math.sin(x * 0.31 + z * 0.47 + y) * 100) / 36 * (y < 22 ? 1 : 0); p.setXYZ(i, x + n, y + n * 0.7, z - n); } // by place, so corners that touch stay together rock.computeVertexNormals();
  const under = new Mesh(rock, flat("#8a6a52")); under.rotation.x = Math.PI; under.position.y = -25.6;
  const soil = new Mesh(new CylinderGeometry(42.6, 43.2, 2.2, 40), flat("#6d4f3a")), grass = new Mesh(new CylinderGeometry(43.2, 43, 1.1, 48), new MeshLambertMaterial({ color: "#7ba23f" })); soil.position.y = -2.1; grass.position.y = -0.56;
  const road = new Mesh(new RingGeometry(36.6, 40.4, 72), new MeshLambertMaterial({ color: "#59616a" })), line = new Mesh(new RingGeometry(38.35, 38.6, 72), new MeshLambertMaterial({ color: "#e8d9a0" })); road.rotation.x = line.rotation.x = -Math.PI / 2; road.position.y = 0.05; line.position.y = 0.09;
  world.add(under, soil, grass, road, line);

  // The library looks to the front, Faisal Mosque to the back
  const a = piles(front); front.position.z = 16; const tick = library(front, night, a.box, a.glass, a.lit, a.egg, 0);
  for (let k = 0; k < 15; k++) { const x = -7 + (k % 5) * 3.5, y = 1 + Math.floor(k / 5) * 3.4; (night && k % 3 ? a.lit : a.glass).add(x, y, -8.1, 1.7, 1.9, 0.2, night ? (k % 3 ? "#ffd284" : "#1b2c37") : "#33505c"); a.box.add(x, y - 0.25, -8.15, 2.1, 0.22, 0.4, "#c9beb2"); } // windows at the back too
  a.box.add(0, 0.02, 11, 4.4, 0.06, 13, "#c08f80").add(0, 0.02, 17.6, 25, 0.05, 2.6, "#c08f80"); a.build();
  const back = new Group(), b = piles(back); mosque(back, night, b.box, b.lit); b.build(); back.scale.setScalar(0.52); back.rotation.y = Math.PI; back.position.z = -11; world.add(front, back);
  const c = piles(world), LEAF = ["#3f6d33", "#527f38", "#35602f", "#6d8f3a"];
  for (let i = 0; i < 74; i++) {
    const q = i * 2.39996, r = 16 + ((i * 29) % 190) / 10, x = Math.sin(q) * r, z = Math.cos(q) * r, s = 0.7 + ((i * 13) % 7) / 12;
    if ((Math.abs(x) < 30 && z > -6 && z < 19) || (Math.abs(x) < 14 && z > 0) || (Math.abs(x) < 15 && z < 4) || r > 34.6) continue;
    c.box.add(x, 0, z, 0.35 * s, 2.4 * s, 0.35 * s, "#6a4b35");
    if (i % 3) c.crown.add(x, 1.6 * s, z, 3.6 * s, 3.4 * s, 3.6 * s, LEAF[i % 4], i); else for (let k = 0; k < 3; k++) c.pine.add(x, (1.4 + k * 1.5) * s, z, (3.8 - k) * s, 2.6 * s, (3.8 - k) * s, LEAF[i % 4]);
  }
  c.build(); scene.add(world);
  if (night) { const l = new PointLight("#ffd9a0", 420, 60, 1.8); l.position.set(0, 10, 32); world.add(l); }
  const kid = makeKid(world, night), sky = clouds(scene, night, [[-62, 12, -20, 15], [58, 22, -34, 18], [30, -16, 52, 12], [-46, -20, 34, 13], [4, 40, -66, 20], [74, -4, 22, 11], [-80, 30, 26, 14]]);

  // Cars on the ring road and papers that fly out of the library door
  const cars = new Pile(cube, paint()); for (let i = 0; i < 9; i++) { const k = ["#ffffff", "#c33a2c", "#2c5f8a", "#e8b23a", "#20272c"][i % 5]; cars.add(0, 0, 0, 1, 1, 1, k).add(0, 0, 0, 1, 1, 1, "#26343d"); }
  const M = cars.build(world, false), N = 64, sheet = new InstancedMesh(new PlaneGeometry(1.5, 2), new MeshBasicMaterial({ color: night ? "#e9e2cf" : "#fffdf5", side: DoubleSide }), N); sheet.frustumCulled = false; world.add(sheet);

  function draw(_, t, dt) {
    now += (goal - now) * (1 - Math.exp(-dt * 5)); const f = Math.min(2.9999, Math.max(0, now * 3)), i = Math.floor(f), q = ease(clamp((f - i - 0.12) / 0.76)), A = SPOTS[i], B = SPOTS[i + 1];
    const near = i === 2 ? q : 0, papers = i === 0 ? q : i === 1 ? 1 - q : 0, free = 1 - near * 0.8;
    const turn = lerp(A[0], B[0], q) + S.turn * free + (calm ? 0 : Math.sin(t * 0.13) * 0.16 * free + S.mx * 0.22), rise = lerp(A[1], B[1], q) + S.my * 0.12, tall = S.h > S.w, dist = lerp(A[2], B[2], q) * (tall ? lerp(1.75, 1.12, near) : 1);
    look.set(...A[3]).lerp(next.set(...B[3]), q); world.position.y = calm ? 0 : Math.sin(t * 0.7) * 0.9 * (1 - near); look.y += world.position.y;
    camera.position.set(look.x + Math.sin(turn) * Math.cos(rise) * dist, look.y + Math.sin(rise) * dist, look.z + Math.cos(turn) * Math.cos(rise) * dist); camera.lookAt(look);
    const cover = side(); camera.setViewOffset(S.w, S.h, -cover.left / 2, (cover.bottom - 60) / 2, S.w, S.h);
    tick(papers > 0.15 || near > 0.6, dt); sky.rotation.y = t * 0.012;
    if (hop) { hop = Math.max(0, hop - dt * 1.7); up = Math.sin((1 - hop) * Math.PI) * 1.3 * (hop > 0 ? 1 : 0); } else up = 0;
    kid.pose(0.2, 30, near > 0.3 ? -0.2 : 0.1, 0, up, 1, dt);
    for (let k = 0; k < 9; k++) { const w = (k / 9) * Math.PI * 2 + t * (k % 2 ? 0.11 : 0.11), r = 37.5, x = Math.sin(w) * r, z = Math.cos(w) * r; at.rotation.set(0, w, 0); at.position.set(x, 0.65, z); at.scale.set(3, 0.8, 1.45); at.updateMatrix(); M.setMatrixAt(k * 2, at.matrix); at.position.y = 1.3; at.scale.set(1.6, 0.62, 1.25); at.updateMatrix(); M.setMatrixAt(k * 2 + 1, at.matrix); } M.instanceMatrix.needsUpdate = true;
    sheet.visible = papers > 0.01;
    for (let k = 0; sheet.visible && k < N; k++) { const life = (k / N + t * 0.045) % 1, w = k * 2.4 + life * 9 + t * 0.2, r = 1.5 + Math.pow(life, 0.75) * 21, big = papers * Math.min(1, life * 9) * Math.min(1, (1 - life) * 5); at.position.set(Math.sin(w) * r, 2.5 + life * 27, 19 + Math.cos(w) * r * 0.85 - life * 8); at.rotation.set(w * 0.8, w, t + k); at.scale.setScalar(Math.max(0.001, big)); at.updateMatrix(); sheet.setMatrixAt(k, at.matrix); } sheet.instanceMatrix.needsUpdate = true;
  }
  S.start();
  return { go(v) { if (!Number.isFinite(v)) return; goal = clamp(v); if (calm) { now = goal; S.redraw(); } }, stop: S.stop };
}

/** A red letterbox with the student beside it. post() drops a letter in and resolves when it is inside. */
export function startPost(canvas, { calm, onTap }) {
  let trip = null, hop = 0, squash = 0, wave = 0; const from = new Vector3();
  const S = stage(canvas, calm, { far: 60, onDraw: draw, onTap: () => { hop = 1; onTap?.(); } }), { scene, camera, night } = S, world = new Group(), box = new Group(), paint = (color) => new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: night ? 0.25 : 0.06 });
  const part = (to, shape, material, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new Mesh(shape, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); to.add(m); return m; };
  const red = paint("#d13512"), dark = paint("#a3270b"), cream = paint("#f6ead0"), ink = new MeshBasicMaterial({ color: "#1b0d08" });
  part(world, new CylinderGeometry(5.2, 5, 0.5, 44), paint("#7ba23f"), 0, -0.25, 0); const rock = new ConeGeometry(4.9, 4.6, 11, 3), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) if (rp.getY(i) < 2.2) rp.setX(i, rp.getX(i) + Math.sin(rp.getX(i) * 1.9 + rp.getZ(i) * 2.7) * 0.35); rock.computeVertexNormals(); const stone = part(world, rock, flat("#8a6a52"), 0, -2.8, 0); stone.rotation.x = Math.PI;
  part(world, new CylinderGeometry(1.5, 1.6, 0.16, 28), paint("#c9beb2"), 1.15, 0.08, 0);
  part(box, new CylinderGeometry(1.02, 1.1, 0.42, 30), ink, 0, 0.21, 0); part(box, new CylinderGeometry(0.92, 0.92, 2.7, 34), red, 0, 1.75, 0); part(box, new CylinderGeometry(1.1, 1.1, 0.2, 34), dark, 0, 3.15, 0); part(box, new SphereGeometry(1.04, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 3.24, 0, 1, 0.52, 1); part(box, new SphereGeometry(0.15, 14, 10), cream, 0, 3.84, 0);
  part(box, new BoxGeometry(1.06, 0.13, 0.1), ink, 0, 2.66, 0.9); const flap = new Group(); part(flap, new BoxGeometry(1.14, 0.24, 0.07), dark, 0, -0.12, 0.03); flap.position.set(0, 2.8, 0.95); box.add(flap);
  const card = document.createElement("canvas"); card.width = 512; card.height = 340; const pen = card.getContext("2d"); pen.fillStyle = "#f6ead0"; pen.fillRect(0, 0, 512, 340); pen.strokeStyle = "#a3270b"; pen.lineWidth = 14; pen.strokeRect(16, 16, 480, 308); pen.fillStyle = "#7d1f0a"; pen.textAlign = "center"; pen.font = '800 104px "Unbounded Variable", sans-serif'; pen.fillText("Muhim", 256, 172, 440); pen.font = '600 46px "Onest Variable", sans-serif'; pen.fillText("letters for", 256, 80); pen.fillText("CampusConnect", 256, 262);
  const map = new CanvasTexture(card); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; const label = new Mesh(new CylinderGeometry(0.945, 0.945, 1.05, 24, 1, true, -0.78, 1.56), new MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: night ? 0.35 : 0.1 })); label.position.y = 1.5; box.add(label);
  box.position.set(1.15, 0.16, 0); box.rotation.y = -0.12; world.add(box); scene.add(world); const kid = makeKid(world, night); if (night) { const l = new PointLight("#ffd9a0", 60, 24, 1.8); l.position.set(-1, 6, 5); scene.add(l); }
  const tufts = new Pile(new ConeGeometry(0.5, 1, 5), flat("#ffffff")), dots = new Pile(new IcosahedronGeometry(0.5, 0), flat("#ffffff"));
  for (let i = 0; i < 46; i++) { const q = i * 2.39996, r = 2.4 + ((i * 17) % 25) / 10, x = Math.sin(q) * r, z = Math.cos(q) * r; if (z > 0.5 && Math.abs(x) < 2.2 && r < 3) continue; if (i % 3) tufts.add(x, 0, z, 0.2, 0.34 + (i % 4) * 0.08, 0.2, i % 2 ? "#527f38" : "#6d8f3a", i); else { tufts.add(x, 0, z, 0.06, 0.4, 0.06, "#3f6d33"); dots.add(x, 0.38, z, 0.24, 0.2, 0.24, ["#ffb627", "#ff7a55", "#ffffff"][i % 9 / 3 | 0]); } }
  tufts.build(world, false); dots.build(world, false); const sky = clouds(scene, night, [[-11, 3.5, -12, 4], [10, 6, -15, 5], [13, -3, -9, 3.4], [-13, -4, -7, 3.6], [0, 9, -22, 6]]);

  const envelope = () => { const g = new Group(); part(g, new BoxGeometry(1, 0.66, 0.035), cream, 0, 0, 0); for (const s of [-1, 1]) { const m = part(g, new BoxGeometry(0.6, 0.02, 0.012), dark, s * 0.24, 0.12, 0.024); m.rotation.z = s * 0.52; } part(g, new CylinderGeometry(0.085, 0.085, 0.03, 16), red, 0, -0.02, 0.03).rotation.x = Math.PI / 2; return g; };
  const letter = envelope(); letter.visible = false; scene.add(letter);
  const wing = new BufferGeometry(); wing.setAttribute("position", new Float32BufferAttribute([0, 0, 0.6, -0.42, 0.06, -0.5, 0, 0, -0.42, 0, 0, 0.6, 0, 0, -0.42, 0.42, 0.06, -0.5, 0, 0, 0.6, 0, -0.2, -0.45, 0, 0, -0.42], 3)); wing.computeVertexNormals();
  const planes = Array.from({ length: 5 }, () => { const m = new Mesh(wing, new MeshLambertMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.35, side: DoubleSide })); scene.add(m); return m; });
  const bits = new InstancedMesh(new PlaneGeometry(0.13, 0.2), new MeshBasicMaterial({ side: DoubleSide }), 70); bits.frustumCulled = false; bits.visible = false; for (let i = 0; i < 70; i++) bits.setColorAt(i, new Color(["#ffb627", "#ff7a55", "#ffffff", "#5fd3b3"][i % 4])); scene.add(bits); let burst = 9;

  function draw(_, t, dt) {
    const tall = S.w / S.h, d = Math.max(15, 10.8 / tall), a = S.turn + S.mx * 0.5 + (calm ? 0 : Math.sin(t * 0.4) * 0.12), rise = 0.16 + S.my * 0.2;
    world.position.y = calm ? 0 : Math.sin(t * 1.1) * 0.12; world.rotation.y = -a; camera.position.set(0, 1.7 + Math.sin(rise) * d, Math.cos(rise) * d); camera.lookAt(0, 1.45, 0); sky.position.x = Math.sin(t * 0.1) * 1.4 - S.mx * 2;
    if (hop) hop = Math.max(0, hop - dt * 1.9);
    kid.pose(-1.35, 0.35, 0.38 + S.mx * 0.7, 0, hop ? Math.sin((1 - hop) * Math.PI) * 0.9 : 0, 1.08, dt);
    planes.forEach((m, i) => { const w = t * (0.42 + i * 0.03) + i * 1.257, r = 4.4 + (i % 3) * 0.9, y = 4.7 + Math.sin(t * 0.8 + i * 2) * 0.7 + (i % 2) * 1.1; m.position.set(Math.sin(w) * r, y, Math.cos(w) * r * 0.8 - 3); m.rotation.set(-0.12 * Math.cos(t * 0.8 + i * 2), w + Math.PI / 2, -0.35, "YXZ"); });
    let lift = 0;
    if (trip) {
      trip.q = Math.min(1, trip.q + dt / 1.25); const q = trip.q, e = ease(q); from.set(0, 2.72, 1.05).applyMatrix4(box.matrixWorld); letter.visible = q < 0.985;
      letter.position.set(lerp(-1.2, from.x, e), lerp(-1.6, from.y, e) + Math.sin(e * Math.PI) * 2.1, lerp(6.6, from.z - 0.5 * clamp((q - 0.86) / 0.14), Math.min(1, e * 1.02))); const s = lerp(1.7, 0.86, e); letter.scale.setScalar(s); letter.rotation.set(-1.35 * clamp((q - 0.55) / 0.35), lerp(-7, -a - 0.12, e), Math.sin(q * 9) * 0.3 * (1 - q)); lift = Math.sin(clamp((q - 0.6) / 0.4) * Math.PI);
      if (q === 1) { const done = trip.done; trip = null; squash = 1; hop = 1; burst = 0; done(); }
    }
    flap.rotation.x = -1.5 * lift; if (squash) squash = Math.max(0, squash - dt * 1.6); const k = Math.sin(squash * 16) * squash * 0.12; box.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6);
    if (burst < 2.2) { burst += dt; bits.visible = burst < 2.2; for (let i = 0; i < 70; i++) { const w = i * 2.4, v = 1.6 + ((i * 7) % 10) / 4; at.position.set(1.15 + Math.sin(w) * v * burst * 1.2, 4 + (3 + (i % 5) * 0.7) * burst - 4.4 * burst * burst, Math.cos(w) * v * burst); at.rotation.set(burst * 7 + i, burst * 5, i); at.scale.setScalar(Math.max(0.01, 1 - burst / 2.2)); at.updateMatrix(); bits.setMatrixAt(i, at.matrix); } bits.instanceMatrix.needsUpdate = true; }
  }
  S.start();
  return { cheer() { hop = 1; }, post: () => new Promise((done) => { if (calm) return done(); trip = { q: 0, done }; setTimeout(done, 2400); }), stop: S.stop };
}
