// The other COMSATS campuses. Each one keeps the lawn, the paths and the doors of the Islamabad model, so walking works the same,
// and gets its own buildings, drawn after photos of the real campus.
import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Shape, BoxGeometry, IcosahedronGeometry, SphereGeometry, CanvasTexture, CircleGeometry, SRGBColorSpace } from "three";
import { brickwork, clockFace, gate, Pile, sign, windows } from "./islamabad";

const STONE = "#c9beb2", DARK = "#22282b";
/** brick: walls of brick, else a plain colour. glass: the window colour. roof, trim: edges. hills: height of the hills behind, 0 is flat land. */
export const STYLES = {
  Lahore: { brick: "#ffffff", plain: "#a9553f", dark: "#87402f", trim: "#7b3a2b", glass: "#2b3a3f", H: 9.4, wing: 7.8, lawn: "#6fa03c", pave: "#b5674f", bench: "#6a4b35", hills: 0, palms: 0.7, flowers: ["#d8462f", "#ffffff", "#e98a2b"] },
  Abbottabad: { plain: "#ecc7a4", second: "#f1d3b5", dark: "#d9ad88", trim: "#fff4e6", glass: "#1f5a48", H: 13, wing: 12.4, lawn: "#7aa04a", pave: "#cdb8a0", bench: "#7a5236", hills: 1.45, near: 112, palms: 0, pines: 0.85, flowers: ["#ffffff", "#c94f8a", "#ffcf4a"] },
  Wah: { plain: "#d9cfc0", second: "#cfc4b4", dark: "#b7ab9b", trim: "#efe8dc", glass: "#2f709a", H: 11.6, wing: 9.6, lawn: "#78a83c", pave: "#d3c3ae", bench: "#5b6a72", hills: 0.6, near: 30, palms: 0.1, flowers: ["#a63a35", "#5f8f34", "#e8b23a"] },
  Attock: { plain: "#d8cbb2", second: "#d2c4a9", dark: "#c0b196", trim: "#c0392f", glass: "#1f9a63", H: 13, wing: 12, lawn: "#7fa345", pave: "#c9b79c", bench: "#a3392f", hills: 0.4, near: 20, hill: ["#8a8a55", "#75704d"], palms: 0.15, flowers: ["#d8352b", "#f3c83a", "#ef7d2d"] },
  Sahiwal: { brick: "#ffd9cc", plain: "#994635", dark: "#7c3728", trim: "#8c3f2f", glass: "#26353b", H: 12.2, wing: 10.4, lawn: "#7ba23f", pave: "#c08f80", bench: "#1f6fae", hills: 0, palms: 0.5, flowers: ["#f7b718", "#f28c1c", "#6b2140"] },
  Vehari: { brick: "#ffc4b0", plain: "#b34a35", second: "#eceff0", dark: "#8f3a29", trim: "#f4f4f1", glass: "#2f3f49", H: 10.8, wing: 10, lawn: "#86ad45", pave: "#8d8f90", bench: "#6a4b35", hills: 0, palms: 0.45, flowers: ["#d94f86", "#ffffff", "#c13b6d"] },
};

const arc = (s, w, y, top) => { for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; s.lineTo(Math.cos(a) * w, y + Math.sin(a) * top); } };
function archShapes() { // both fill a cube of one unit: an arched pane, and a piece of wall with an arched opening
  const pane = new Shape(); pane.moveTo(-0.5, -0.5); arc(pane, 0.5, 0.14, 0.36); pane.lineTo(0.5, -0.5);
  const wall = new Shape(); wall.moveTo(-0.5, -0.5); wall.lineTo(-0.38, -0.5); arc(wall, 0.38, 0.02, 0.36); wall.lineTo(0.38, -0.5); wall.lineTo(0.5, -0.5); wall.lineTo(0.5, 0.5); wall.lineTo(-0.5, 0.5);
  return [pane, wall].map((s) => new ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5));
}
/** All the shapes one campus is drawn with. `have` brings piles that the scene already owns. */
export function kit(scene, night, S, have) {
  const paint = () => new MeshLambertMaterial(), cube = new BoxGeometry(1, 1, 1), [pane, hole] = archShapes(), own = have ?? { box: new Pile(cube, paint()), glass: new Pile(cube, paint()), lit: new Pile(cube, new MeshBasicMaterial()), egg: new Pile(new SphereGeometry(0.5, 10, 8), paint()), crown: new Pile(new IcosahedronGeometry(0.5, 1), new MeshLambertMaterial({ flatShading: true })), pine: new Pile(new ConeGeometry(0.5, 1, 7), new MeshLambertMaterial({ flatShading: true })) };
  const more = { arch: new Pile(pane, new MeshBasicMaterial()), hole: new Pile(hole, paint()), drum: new Pile(new CylinderGeometry(0.5, 0.5, 1, 36), paint()) };
  const wall = S && brickwork(scene, S.brick ? { tint: S.brick } : { plain: S.plain });
  return { ...own, ...more, scene, night, S, wall, build(shadow) { for (const p of Object.values(have ? more : { ...own, ...more })) if (p.list.length) p.build(scene, shadow); } };
}

/** One building part. Its front stands at x, z and looks to `turn` (0 is south). `kind` c and b are the two looks a campus mixes. */
export function mass(K, kind, x, z, turn, len, depth, h, bare = false) {
  const { S, night, box, glass, lit, arch, hole } = K, c = Math.cos(turn), s = Math.sin(turn), at = (u, n) => [x + u * c + n * s, z - u * s + n * c];
  const put = (pile, u, y, n, w, hh, d, color) => { const [a, b] = at(u, n); pile.add(a, y, b, w, hh, d, color, turn); };
  const win = (u, y, w, hh, color = S.glass) => { const [a, b] = at(u, 0.03); windows(glass, lit, night, a, y, b, w, hh, 0.16, turn, color); };
  const round = (u, y, w, hh, n = 0.03) => { const on = night && Math.abs(Math.sin(u * 7.3 + y * 3.1 + x + z)) > 0.45; put(arch, u, y, n, w, hh, 0.16, on ? "#ffd284" : night ? "#15231f" : S.glass); };
  const body = kind === "b" && S.second ? S.second : S.plain, brick = S.brick && !(kind === "b" && S.second);
  if (!bare) { const [a, b] = at(0, -depth / 2); if (brick) K.wall(a, 0, b, len, h, depth, turn); else box.add(a, 0, b, len, h, depth, body, turn); }
  const row = (pitch, f) => { const n = Math.max(1, Math.floor(len / pitch)), step = len / n; for (let k = 0; k < n; k++) f(-len / 2 + (k + 0.5) * step, step, k, n); };
  const roof = (over, high, color) => bare || put(box, 0, h, -depth / 2, len + over, high, depth + over, color);
  if (K.name === "Lahore") { // an arcade below, arched windows above, bricks stepping out under the roof
    row(3, (u, w, k) => {
      round(u, 0.12, w * 0.77, 3, 0.02); put(hole, u, 0.12, 0.3, w, 3.5, 0.5, S.plain); put(box, u, 0, 0.35, w, 0.16, 0.8, STONE);
      for (let y = 4.4; y + 2.4 < h; y += 3.4) { round(u, y, 1.15, 2); put(box, u, y - 0.2, 0.16, 1.6, 0.18, 0.35, STONE); if (k % 3 === 1) for (const e of [-1, 1]) for (let j = 0; j < 4; j++) put(box, u + e * 0.98, y + 0.2 + j * 0.42, 0.04, 0.17, 0.22, 0.12, "#4a2219"); }
      put(box, u - w / 2, 3.5, 0.12, 0.42, h - 3.5, 0.36, S.dark);
    });
    row(0.8, (u) => put(box, u, h - 0.75, 0.22, 0.34, 0.45, 0.44, S.dark)); put(box, 0, 3.6, 0.2, len + 0.2, 0.22, 0.6, S.dark); put(box, 0, h - 0.3, 0.18, len + 0.3, 0.5, 0.75, S.trim); roof(0.4, 0.4, S.trim);
  } else if (K.name === "Sahiwal") { // brick hoods on brackets over paired windows, and stair towers at both ends
    const floors = Math.round(h / 3), up = h / floors;
    row(3, (u, w, k) => { for (let f = 0; f < floors; f++) {
      const y = f * up + 0.85; for (const e of [-0.48, 0.48]) win(u + e, y, 0.74, 1.25);
      put(box, u, y + 1.4, 0.32, 2.3, 0.42, 0.72, S.trim); put(box, u, y - 0.62, 0.16, 2.3, 0.5, 0.38, S.dark); for (const e of [-0.95, 0, 0.95]) put(box, u + e, y + 1.02, 0.2, 0.2, 0.4, 0.42, S.dark);
      if ((k * 3 + f * 5) % 7 === 0) put(box, u + 0.95, y - 0.05, 0.3, 0.55, 0.42, 0.36, "#e7e5df");
    } });
    if (!bare) for (const e of [-1, 1]) { const [a, b] = at(e * (len / 2 - 0.55), -1.2); K.wall(a, 0, b, 1.3, h + 1.2, 3.4, turn); for (let j = 0; j < 5; j++) put(box, e * (len / 2 - 0.55) + ((j % 3) - 1) * 0.3, h - 0.2 + Math.floor(j / 3) * 0.4, 0.51, 0.16, 0.2, 0.1, "#3f1c14"); }
    put(box, 0, h - 0.25, 0.08, len, 0.3, 0.4, S.dark); roof(0.2, 0.55, S.trim);
  } else if (K.name === "Abbottabad") { // peach walls, green arched windows, white railings
    const floors = Math.round(h / 3.1), up = h / floors;
    for (let f = 1; f < floors; f++) put(box, 0, f * up - 0.08, 0.08, len + 0.1, 0.16, 0.24, S.trim);
    row(3.4, (u) => { for (let f = 0; f < floors; f++) { const y = f * up + 0.75; if (f === floors - 1) { round(u, y - 0.1, 1.9, 2.05); put(box, u, y - 0.3, 0.12, 2.3, 0.16, 0.32, S.trim); } else { for (const e of [-0.5, 0.5]) round(u + e, y, 0.72, 1.7); put(box, u, y - 0.18, 0.12, 2, 0.15, 0.3, S.trim); } } });
    roof(0.5, 0.3, S.trim); if (!bare) { row(0.9, (u) => put(box, u, h + 0.3, 0.05, 0.07, 0.75, 0.07, "#ffffff")); for (const y of [0.65, 1]) put(box, 0, h + y, 0.05, len, 0.07, 0.08, "#ffffff"); }
  } else if (K.name === "Attock") { // tall green strips under a red roof slab, or rows of small green windows
    if (kind === "c") row(1.9, (u, w, k) => { const parts = Math.max(1, Math.floor((h - 1.9) / 2.6)); for (let f = 0; f < parts; f++) win(u, 1 + f * 2.6, 0.85, 2.52, k % 3 === 2 ? "#17332c" : S.glass); if (!(k % 5)) for (let f = 1; f < parts; f++) { put(box, u, 0.9 + f * 2.6, 0.5, 1.6, 0.16, 1, S.trim); put(box, u, 1.5 + f * 2.6, 0.95, 1.6, 0.06, 0.06, "#8b2b24"); } });
    else { const floors = Math.round(h / 3); row(2, (u) => { for (let f = 0; f < floors; f++) { win(u, 0.95 + (f * h) / floors, 0.95, 1.15); put(box, u, 0.82 + (f * h) / floors, 0.08, 1.15, 0.1, 0.24, S.dark); } }); }
    roof(1.6, 0.5, S.trim); if (!bare) put(box, 0, h + 0.5, -depth / 2, len - 1.2, 0.5, depth - 1.2, S.plain);
  } else if (K.name === "Vehari") { // plain modern brick and white parts with small windows
    const floors = Math.round(h / 3.2), up = h / floors;
    row(2.3, (u) => { for (let f = 0; f < floors; f++) { const y = f * up + 0.95; win(u, y, 1, 1.15); put(box, u, y, 0.1, 0.07, 1.15, 0.1, DARK); put(box, u, y - 0.14, 0.1, 1.25, 0.13, 0.28, brick ? "#d8c9bb" : "#b9bfc2"); } });
    if (!bare && !brick) for (const e of [-1, 1]) { const [a, b] = at(e * (len / 2 - 0.5), -1); K.wall(a, 0, b, 1.2, h + 0.7, 2.6, turn); }
    roof(0.24, 0.45, brick ? S.dark : "#cfd4d6");
  } else { // Wah: pale stone with long blue ribbons of glass
    const floors = Math.round(h / 3.1), up = h / floors;
    for (let f = 0; f < floors; f++) { const y = f * up + 0.95; row(1.5, (u, w, k, n) => {
      if (f < floors - 1 && k % 6 === 4 && n > 5) { put(box, u, y - 0.4, 0.05, w, 1.95, 0.12, "#4a5257"); put(box, u, y - 0.5, 0.42, w + 0.2, 0.55, 0.8, S.trim); } else if (k && k < n - 1) { win(u, y, w - 0.1, f === floors - 1 ? 1.45 : 1.1); } });
      put(box, 0, y - 0.3, 0.05, len, 0.06, 0.12, S.dark); }
    for (let k = 1; k < len / 2.4; k++) put(box, -len / 2 + k * 2.4, 0, 0.03, 0.04, h, 0.1, S.dark); roof(0.6, 0.4, S.trim);
  }
}

/** The library of a campus, on the same ground as the Junaid Zaidi Library: a middle part with the doors, and a wing on both sides. */
export function front(K, z0) {
  const { S, scene, night, box, glass, lit, drum, arch, wall, egg } = K, { H } = S, name = K.name, solid = (x, y, z, w, h, d) => (S.brick ? wall(x, y, z, w, h, d) : box.add(x, y, z, w, h, d, S.plain));
  for (const s of [-1, 1]) {
    mass(K, "c", s * 6.75, z0, 0, 5.4, 8, H);
    if (name === "Attock" && s > 0) continue; // a round hall stands there
    if (name === "Vehari") { mass(K, "c", s * 13.6, z0 - 0.7, 0, 8.4, 7.6, S.wing); mass(K, "b", s * 21.6, z0 - 1.2, 0, 7.8, 7, S.wing - 0.5); } else mass(K, name === "Attock" ? "c" : "b", s * 17.3, z0 - 0.9, 0, 15.8, 7.6, S.wing);
  }
  solid(0, 5.5, z0 - 4, 8.1, H - 5.5, 8); box.add(0, 0, z0 - 7.8, 8.1, 5.5, 0.4, S.dark); for (const s of [-1, 1]) box.add(s * 3.35, 0, z0 - 0.3, 1.5, 5.5, 0.8, S.dark);
  const doors = gate(scene, night, box, lit, wall, z0); let face = 0.12, high = H - 1.9; // where the clock hangs
  if (name === "Lahore") { // the tall brick gate with the slate frame and the round emblem
    for (const s of [-1, 1]) { wall(s * 4.5, 0, z0 + 0.9, 2.5, 13.6, 2.7); wall(s * 6.4, 0, z0 + 0.5, 1.4, 11, 2); box.add(s * 3.05, 6.6, z0 + 2.12, 0.5, 4.4, 0.36, "#647473").add(s * 4.5, 13.6, z0 + 0.9, 2.7, 0.35, 2.9, S.trim); }
    wall(0, 11.2, z0 + 0.9, 6.6, 3.4, 2.7); box.add(0, 14.6, z0 + 0.9, 7, 0.35, 3, S.trim).add(0, 10.75, z0 + 2.12, 6.6, 0.5, 0.36, "#647473");
    for (let i = 0; i < 4; i++) windows(glass, lit, night, -2.1 + i * 1.4, 6.8, z0 + 0.12, 1.25, 3.7, 0.2, 0, "#31454c");
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), ring = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }; ring(128, "#f4f4f1"); ring(118, "#1f4f8c"); ring(82, "#f4f4f1"); ring(76, "#1f4f8c");
    g.strokeStyle = "#f4f4f1"; g.lineWidth = 6; for (const r of [26, 54]) { g.beginPath(); g.ellipse(128, 128, r, 74, 0, 0, 7); g.stroke(); } for (const y of [98, 128, 158]) { g.beginPath(); g.moveTo(56, y); g.lineTo(200, y); g.stroke(); }
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; const disc = new Mesh(new CircleGeometry(1.25, 36), new MeshBasicMaterial({ map, color: night ? "#cfd6e2" : "#ffffff" })); disc.position.set(0, 12.9, z0 + 2.3); scene.add(disc);
    high = 0;
  } else if (name === "Abbottabad") { // a round middle under a green roof, and a white porch with arches
    drum.add(0, 5.7, z0 - 5.4, 14.6, H - 5.4, 14.6, S.second).add(0, 5.6, z0 - 5.4, 15, 0.25, 15, S.trim).add(0, 8.9, z0 - 5.4, 14.9, 0.16, 14.9, S.trim).add(0, H + 0.2, z0 - 5.4, 15.8, 0.3, 15.8, "#e9dccb");
    for (let f = 0; f < 2; f++) for (let k = -4; k <= 4; k++) { const a = k * 0.27, on = night && (k + f) % 3; if (f && !k) continue; arch.add(Math.sin(a) * 7.32, 6.5 + f * 3.1, z0 - 5.4 + Math.cos(a) * 7.32, 1.15, 2, 0.16, on ? "#ffd284" : night ? "#15231f" : S.glass, a); }
    const top = new Mesh(new ConeGeometry(8.3, 1.9, 36), new MeshLambertMaterial({ color: "#2f6f68" })); top.position.set(0, H + 1.45, z0 - 5.4); top.castShadow = true; scene.add(top);
    for (const s of [-1, 1]) { K.hole.add(s * 4.35, 0.3, z0 + 2.9, 3, 4.5, 0.5, "#fff1e0"); box.add(s * 4.35, 4.7, z0 + 1.6, 3.2, 1.5, 3.1, "#fff6ea").add(s * 4.35, 0, z0 + 1.6, 3.2, 0.34, 3.1, STONE); for (let i = 0; i < 4; i++) box.add(s * (3.2 + i * 0.75), 6.2, z0 + 3, 0.14, 0.55, 0.14, "#ffffff"); box.add(s * 4.35, 6.72, z0 + 3, 3.2, 0.12, 0.24, "#ffffff"); }
    face = 2.02; high = 11.2;
  } else if (name === "Attock") { // the round hall on the right, and red slabs over the entrance
    drum.add(17.2, 0, z0 - 7.2, 18.6, 10.4, 18.6, S.plain).add(17.2, 10.4, z0 - 7.2, 19.4, 0.45, 19.4, S.trim).add(17.2, 10.85, z0 - 7.2, 17, 0.5, 17, S.second);
    for (let f = 0; f < 3; f++) for (let k = -4; k <= 5; k++) { const a = k * 0.23, x = 17.2 + Math.sin(a) * 9.32, z = z0 - 7.2 + Math.cos(a) * 9.32; windows(glass, lit, night, x, 1.1 + f * 3.2, z, 1.15, 1.25, 0.18, a, S.glass); box.add(x, 0.95 + f * 3.2, z, 1.35, 0.1, 0.3, S.dark, a); }
    for (let k = -2; k <= 2; k++) if (k) windows(glass, lit, night, k * 1.5, 6.9, z0 + 0.05, 0.85, 4.6, 0.16, 0, S.glass);
    box.add(0, 6.5, z0 + 1.7, 7.6, 0.3, 3.4, S.trim).add(0, H + 0.5, z0 - 3, 6, 0.9, 6, S.second).add(0, H + 1.4, z0 - 3, 7.2, 0.4, 7.2, S.trim); high = 10.4; face = 0.2;
  } else if (name === "Sahiwal") {
    for (const s of [-1, 1]) wall(s * 3.7, 0, z0 + 0.5, 1.5, H + 2, 2); wall(0, H - 0.2, z0 + 0.3, 6, 2.1, 1.6); box.add(0, H + 1.9, z0 + 0.4, 9.2, 0.4, 2.4, S.trim).add(0, H - 0.6, z0 + 0.5, 6, 0.4, 1.6, S.dark);
    for (const x of [-1.6, 0, 1.6]) { windows(glass, lit, night, x, 7.1, z0 + 0.05, 1.05, 1.5, 0.16, 0, S.glass); box.add(x, 8.75, z0 + 0.3, 1.45, 0.36, 0.7, S.trim); } for (let j = 0; j < 14; j++) box.add(-2.3 + (j % 7) * 0.76, H + 0.45 + Math.floor(j / 7) * 0.55, z0 + 1.12, 0.3, 0.3, 0.1, "#3f1c14");
    high = 10.4;
  } else if (name === "Vehari") { // the tall white porch
    for (const s of [-1, 1]) box.add(s * 4.1, 0, z0 + 2.3, 1.1, 11.4, 1.7, S.trim).add(s * 4.1, 0, z0 + 0.6, 0.9, 11.4, 1.8, "#dfe2e2"); box.add(0, 10.6, z0 + 1.4, 9.3, 1.9, 3.6, S.trim); for (let k = -1; k <= 1; k++) windows(glass, lit, night, k * 2, 6.9, z0 + 0.05, 1.5, 2.9, 0.16, 0, S.glass);
    face = 3.28; high = 11.55;
  } else { // Wah: a metal frame around blue glass, and the wide curved roof
    for (const s of [-1, 1]) box.add(s * 4.4, 0, z0 + 1, 3.2, 10.6, 2, "#8f9ba3").add(s * 4.4, 0, z0 + 2.02, 0.05, 10.6, 0.05, "#6d7880"); box.add(0, 8.7, z0 + 1, 12, 2.7, 2.2, "#9aa6ae"); for (const y of [9.6, 10.5]) box.add(0, y, z0 + 2.12, 12, 0.05, 0.05, "#6d7880");
    for (let k = -2; k <= 2; k++) windows(glass, lit, night, k * 1.1, 6.6, z0 + 0.08, 1, 2.05, 0.16, 0, S.glass);
    for (let k = -5; k <= 5; k++) windows(glass, lit, night, k * 1.7, H + 0.35, z0 - 0.6, 1.6, 1.7, 0.2, 0, S.glass); box.add(0, H + 0.3, z0 - 4.6, 18.6, 1.9, 7.6, "#6b8ea3");
    for (let k = -6; k <= 6; k++) box.add(k * 1.75, H + 3 - k * k * 0.055, z0 - 3.4, 11, 0.34, 1.9, "#c9c3b8", Math.PI / 2, -k * 0.063);
    face = 2.14; high = 10.05;
  }
  const label = new Mesh(new PlaneGeometry(7.6, 0.72), new MeshBasicMaterial({ map: sign(`COMSATS ${name.toUpperCase()} LIBRARY`, S.brick ? "#e6cfa3" : "#22333b", S.brick ? "#3a2115" : "#f6efe0"), color: night ? "#d8c6b0" : "#ffffff" })); label.position.set(0, 6.95, z0 + 3.22); scene.add(label);
  box.add(0, 6.5, z0 + 3.1, 7.9, 0.9, 0.18, S.dark).add(-3.3, 6.2, z0 + 2.7, 0.14, 0.4, 0.8, DARK).add(3.3, 6.2, z0 + 2.7, 0.14, 0.4, 0.8, DARK); for (const s of [-1, 1]) egg.add(s * 3.7, 0.95, z0 + 2.2, 1.05, 1.2, 1.05, "#527f38");
  const clock = high ? clockFace(scene, 0, high, z0 + face, name === "Vehari" ? 0.8 : 0.95) : () => {};
  return (open, dt) => { doors(open, dt); clock(); };
}

/** A date palm: a thin trunk and leaves that hang to all sides. */
export function palm(K, x, z, s) {
  for (let i = 0; i < 4; i++) K.box.add(x, i * 1.35 * s, z, (0.42 - i * 0.05) * s, 1.4 * s, (0.42 - i * 0.05) * s, i % 2 ? "#80613f" : "#735638");
  for (let i = 0; i < 9; i++) { const a = i * 0.698, far = i % 2 ? 1.25 : 1.05; K.box.add(x + Math.sin(a) * far * s, (i % 2 ? 4.7 : 5.35) * s, z + Math.cos(a) * far * s, 0.42 * s, 0.09 * s, 2.7 * s, ["#4c7a35", "#5d8c3c", "#3f6d33"][i % 3], a, i % 2 ? 0.75 : 0.28); }
}

/** What stands behind a campus, far away: only for the view. */
export function backdrop(K, rnd) {
  const { box, drum, egg, scene, name } = K;
  if (name === "Lahore") { // Minar-e-Pakistan
    const x = -21, z = 62; for (let i = 0; i < 4; i++) drum.add(x, i * 0.9, z, 17 - i * 3, 0.9, 17 - i * 3, i % 2 ? "#d8d2c4" : "#c8bfae");
    for (let i = 0; i < 10; i++) { const a = i * 0.628; box.add(x + Math.sin(a) * 3.1, 3.4, z + Math.cos(a) * 3.1, 1.7, 8, 0.5, "#efe9db", a, -0.12); }
    for (let i = 0; i < 9; i++) drum.add(x, 4 + i * 2.5, z, 4 - i * 0.26, 2.52, 4 - i * 0.26, i % 2 ? "#e2dac8" : "#f0eadc"); for (const y of [11.5, 19, 26.3]) drum.add(x, y, z, 5 - y / 13, 0.5, 5 - y / 13, "#c8bfae"); egg.add(x, 26, z, 2.8, 3.8, 2.8, "#f7f2e6"); box.add(x, 29.5, z, 0.2, 2.6, 0.2, "#c9a24a");
  } else if (name === "Attock") { // the long wall of a fort on the hill
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (38 + i * 13), z = 58 - i * 3; box.add(x, 0, z, 13, 12, 2, "#b08a62"); drum.add(x + 6, 0, z, 5, 14.5, 5, "#a27d57"); for (let k = 0; k < 6; k++) box.add(x - 5.4 + k * 2.1, 12, z + 0.6, 1.1, 1.1, 0.6, "#b08a62"); }
  } else if (name === "Sahiwal" || name === "Vehari") { // fields, and a water tower
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) box.add(s * (52 + (i % 13) * 7), 0.03, 70 + Math.floor(i / 13) * 34, 6.2, 0.5, 30, ["#c9b23c", "#7ea23a", "#a8b545", "#5f8f34"][(i + (s > 0 ? 1 : 0)) % 4]);
    if (name === "Vehari") for (let i = 0; i < 130; i++) egg.add((i % 2 ? 1 : -1) * rnd(48, 92), 0.5, rnd(112, 132), 0.7, 0.6, 0.7, "#ffffff");
    const x = 21, z = 112; for (const a of [-1, 1]) for (const b of [-1, 1]) box.add(x + a * 2.2, 0, z + b * 2.2, 0.5, 20, 0.5, "#b9b4aa"); for (const y of [6, 13]) box.add(x, y, z, 5, 0.35, 5, "#a8a399"); drum.add(x, 20, z, 8, 5, 8, "#d6d1c6").add(x, 25, z, 8.6, 0.6, 8.6, "#9f998e");
  }
}
