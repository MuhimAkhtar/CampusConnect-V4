// All COMSATS campuses in one picture. Each stands on its own piece of land, and a tap opens it.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Raycaster, Vector2, Vector3 } from "three";
import { front, kit, palm, STYLES } from "./campuses";
import { clouds, flat, stage } from "./island";
import { lerp, library, Pile } from "./islamabad";
import { makeKid } from "./kid";

const WIDE = { Attock: [-29, -15], Wah: [-10, -17.5], Islamabad: [10, -17.5], Abbottabad: [29, -15], Vehari: [-20, 8], Sahiwal: [0, 10.5], Lahore: [20, 8] }; // north is at the back
const TALL = { Attock: [-9.8, -31], Abbottabad: [9.8, -31], Wah: [-9.8, -10.5], Islamabad: [9.8, -10.5], Sahiwal: [-9.8, 10], Lahore: [9.8, 10], Vehari: [-9.8, 30.5] };
const SIZE = 0.31, at = new Object3D(), LEAF = ["#3f6d33", "#527f38", "#35602f", "#6d8f3a"];

export function startWorld(canvas, { calm, labels, onPick }) {
  let hover = null, trip = null, hop = 0, face = 0; const look = new Vector3(), spot = new Vector3(), ray = new Raycaster(), dot = new Vector2(), names = Object.keys(WIDE), spots = {}, ticks = [];
  const S = stage(canvas, calm, { far: 190, onDraw: draw }), { scene, camera, night } = S, world = new Group(); scene.add(world);
  const land = new Mesh(new CylinderGeometry(1, 0.97, 1.6, 56), new MeshLambertMaterial({ color: "#86a852" })), soil = new Mesh(new ConeGeometry(0.97, 17, 15, 4), flat("#8a6a52")); soil.rotation.x = Math.PI; world.add(land, soil);
  names.forEach((name, n) => {
    const g = new Group(), inner = new Group(), style = STYLES[name], K = Object.assign(kit(inner, night, style ?? { plain: "#9c4f3c" }), { name }); inner.scale.setScalar(SIZE); g.add(inner); world.add(g);
    const base = new Mesh(new BoxGeometry(17.4, 1, 10.4), new MeshLambertMaterial({ color: style?.lawn ?? "#7ba23f" })), rim = new Mesh(new BoxGeometry(18, 0.7, 11), new MeshLambertMaterial({ color: "#f4efe2" })); base.position.set(0, 0.5, 1.2); rim.position.set(0, 0.3, 1.2); inner.position.y = 1; g.add(base, rim);
    ticks.push(style ? front(K, 0) : library(inner, night, K.box, K.glass, K.lit, K.egg, 0));
    K.box.add(0, 0.02, 12.6, 4.4, 0.08, 12.5, style?.pave ?? "#c08f80");
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (6 + i * 1.75), z = 9.5 + ((i * 7) % 5) * 1.6; if (i % 3 === 0 && style?.palms > 0.3) palm(K, x, z, 1.1); else if (i % 3 === 0) { K.box.add(x, 0, z, 0.4, 2, 0.4, "#6a4b35"); for (let k = 0; k < 3; k++) K.pine.add(x, 1.4 + k * 1.6, z, 4 - k, 3, 4 - k, LEAF[i % 4]); } else K.egg.add(x, 0, z, 1.8, 1.9, 1.8, LEAF[i % 4]); }
    if (style) for (const s of [-1, 1]) for (let i = 0; i < 22; i++) K.egg.add(s * (3.6 + i * 0.95), 0.3, 7.6, 0.8, 0.75, 0.8, style.flowers[i % 3]);
    K.build(false); spots[name] = { g, base, n, up: 0 };
  });
  // Mountains behind the northern campuses, and trees between
  const peaks = new Group(), hills = new Pile(new ConeGeometry(0.5, 1, 6), flat("#ffffff")), woods = new Pile(new IcosahedronGeometry(0.5, 1), flat("#ffffff")), trunk = new Pile(new BoxGeometry(1, 1, 1), new MeshLambertMaterial());
  for (let i = 0; i < 13; i++) { const w = 9 + ((i * 5) % 7), h = 7 + ((i * 11) % 9); hills.add(-39 + i * 6.5, 0, ((i * 7) % 5) * 1.1, w, h, w, i % 2 ? "#4f7a50" : "#5d8a58", i); if (h > 12) hills.add(-39 + i * 6.5, h * 0.74, ((i * 7) % 5) * 1.1, w * 0.27, h * 0.265, w * 0.27, "#f3f6f7", i); } hills.build(peaks, false); world.add(peaks);
  for (let i = 0; i < 90; i++) { const q = i * 2.39996, r = 0.3 + ((i * 37) % 66) / 100; woods.add(0, 0, 0, 1, 1, 1, LEAF[i % 4], q).list.at(-1).way = [Math.sin(q) * r, Math.cos(q) * r]; trunk.add(0, 0, 0, 1, 1, 1, "#6a4b35"); }
  const ways = woods.list.map((q) => q.way), W = woods.build(world, false), T = trunk.build(world, false), kid = makeKid(world, night), sky = clouds(scene, night, [[-70, 14, -40, 17], [62, 22, -52, 20], [-54, -18, 26, 13], [70, -10, 12, 14], [6, 34, -80, 22]]);
  const N = 6, sheet = new InstancedMesh(new BoxGeometry(0.75, 1, 0.05), new MeshBasicMaterial({ color: night ? "#e9e2cf" : "#fffdf5" }), N * names.length); sheet.frustumCulled = false; world.add(sheet);
  let shape = null, stand = [0, 0];
  function arrange(tall) { // phones get two columns
    if (shape === tall) return; shape = tall; const plan = tall ? TALL : WIDE, [rx, rz] = tall ? [25, 52] : [47, 33];
    for (const n of names) { spots[n].x = plan[n][0]; spots[n].z = plan[n][1]; spots[n].g.position.set(plan[n][0], 0, plan[n][1]); }
    land.scale.set(rx, 1, rz); land.position.y = -0.8; soil.scale.set(rx, 1, rz); soil.position.y = -10; peaks.scale.set(tall ? 0.46 : 1, 1, tall ? 0.6 : 1); peaks.position.z = tall ? -46 : -33; stand = tall ? [9.8, 32] : [10, 20.5];
    ways.forEach(([a, b], i) => { const x = a * rx, z = b * rz, s = 0.75 + (i % 5) * 0.12, free = names.every((n) => Math.abs(x - spots[n].x) > 10.2 || z < spots[n].z - 6 || z > spots[n].z + 8) && Math.hypot(x - stand[0], z - stand[1]) > 5 && !(tall && z > 24 && x > 2); at.rotation.set(0, i, 0); at.position.set(x, 1.9 * s, z); at.scale.setScalar(free ? 2.3 * s : 0.001); at.updateMatrix(); W.setMatrixAt(i, at.matrix); at.position.y = 0.6 * s; at.scale.set(...(free ? [0.24, 1.3 * s, 0.24] : [0.001, 0.001, 0.001])); at.updateMatrix(); T.setMatrixAt(i, at.matrix); });
    W.instanceMatrix.needsUpdate = T.instanceMatrix.needsUpdate = true;
  }
  function draw(_, t, dt) {
    const tall = S.w / S.h < 0.95; arrange(tall);
    if (trip) { trip.q = Math.min(1, trip.q + dt / 0.85); if (trip.q === 1 && !trip.done) { trip.done = true; onPick(trip.name); } }
    const q = trip ? trip.q * trip.q * (3 - 2 * trip.q) : 0, goal = trip && spots[trip.name], a = S.turn * 0.6 * (1 - q) + S.mx * 0.22 * (1 - q) + (calm ? 0 : Math.sin(t * 0.16) * 0.05), rise = (tall ? 0.86 : 0.56) - S.my * 0.08, wide = tall ? 42 : 88, k = 2 * Math.tan((camera.fov * Math.PI) / 360), d = Math.max(wide / (k * camera.aspect), (tall ? 88 : 56) / k * (tall ? 0.92 : 0.86));
    look.set(0, tall ? 0 : 1, tall ? -1 : -3); if (goal) look.lerp(spot.set(goal.x, 3.4, goal.z), q); const far = lerp(d, 17, q), up = lerp(rise, 0.24, q);
    camera.position.set(look.x + Math.sin(a) * Math.cos(up) * far, look.y + Math.sin(up) * far, look.z + Math.cos(a) * Math.cos(up) * far); camera.lookAt(look);
    const on = trip?.name ?? hover;
    names.forEach((n, i) => {
      const o = spots[n]; o.up += ((n === on ? 1.1 : 0) - o.up) * (calm ? 1 : 1 - Math.exp(-dt * 9)); o.g.position.y = o.up; ticks[i](trip?.name === n || hover === n, dt);
      for (let j = 0; j < N; j++) { const w = t * (n === on ? 1.3 : 0.45) + j * 1.05 + i; at.position.set(o.x + Math.cos(w) * (3 + (j % 3)), 7.4 + o.up + (j % 3) * 0.7 + Math.sin(t * 1.4 + j) * 0.2, o.z - 1 + Math.sin(w) * 1.8); at.rotation.set(0, -w, Math.sin(t + j) * 0.3); at.scale.setScalar(1); at.updateMatrix(); sheet.setMatrixAt(i * N + j, at.matrix); }
    });
    sheet.instanceMatrix.needsUpdate = true; sky.rotation.y = t * 0.01;
    const aim = on ? Math.atan2(spots[on].x - stand[0], spots[on].z - stand[1]) : 0.05; face += Math.atan2(Math.sin(aim * 0.8 - face), Math.cos(aim * 0.8 - face)) * (1 - Math.exp(-dt * 7)); if (hop) hop = Math.max(0, hop - dt * 1.8);
    kid.pose(stand[0], stand[1], face, 0, hop ? Math.sin((1 - hop) * Math.PI) * 1.2 : 0, 1.55, dt);
    if (!S.w) return; camera.updateMatrixWorld(); world.updateMatrixWorld();
    const tag = (el, x, y, z) => { if (!el) return; spot.set(x, y, z).project(camera); const half = el.offsetWidth / 2 + 6, px = (spot.x * 0.5 + 0.5) * S.w; el.style.visibility = q > 0.05 ? "hidden" : "visible"; el.style.transform = `translate(${Math.min(Math.max(px, half), S.w - half).toFixed(1)}px, ${((0.5 - spot.y * 0.5) * S.h).toFixed(1)}px) translate(-50%, 0)`; };
    for (const n of names) tag(labels[n], spots[n].x, 0.1 + spots[n].up, spots[n].z + (tall ? 6 : 7.2));
    spot.set(stand[0], 5.1 + (hop ? 1 : 0), stand[1]).project(camera); if (labels.me) { labels.me.style.visibility = q > 0.05 ? "hidden" : "visible"; labels.me.style.transform = `translate(${((spot.x * 0.5 + 0.5) * S.w).toFixed(1)}px, ${((0.5 - spot.y * 0.5) * S.h).toFixed(1)}px) translate(-50%, -100%)`; }
  }
  function under(e) { const r = canvas.getBoundingClientRect(); dot.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(dot, camera); const hit = ray.intersectObjects(names.map((n) => spots[n].g), true)[0]; let o = hit?.object; while (o && !names.some((n) => spots[n].g === o)) o = o.parent; return names.find((n) => spots[n].g === o) ?? null; }
  const pick = (name) => { if (trip) return; if (calm) return onPick(name); trip = { name, q: 0 }; hop = 1; };
  let from = null;
  const down = (e) => { from = [e.clientX, e.clientY]; }, up = (e) => { if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) return; const n = under(e); if (n) pick(n); else hop = 1; };
  const over = (e) => { if (e.pointerType !== "mouse" || e.buttons) return; const n = under(e); if (n !== hover) { hover = n; canvas.style.cursor = n ? "pointer" : "grab"; if (calm) S.redraw(); } }, out = () => { hover = null; if (calm) S.redraw(); };
  const hands = [["pointerdown", down], ["pointerup", up], ["pointermove", over], ["pointerleave", out]]; hands.forEach(([k, f]) => canvas.addEventListener(k, f)); S.start();
  return { pick, hover(n) { hover = n; if (calm) S.redraw(); }, stop() { hands.forEach(([k, f]) => canvas.removeEventListener(k, f)); S.stop(); } };
}
