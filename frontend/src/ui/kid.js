// Parhaku Bacha, the student you walk around the campus: glasses, a full backpack and always a book in hand.
import { BoxGeometry, CapsuleGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, TorusGeometry } from "three";

export function makeKid(scene, night) {
  const paint = (color) => new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: night ? 0.38 : 0.1 });
  const skin = paint("#d9a074"), hair = paint("#2a1c17"), shirt = paint("#f4f1e8"), sweater = paint("#0f6a57"), trousers = paint("#26344f"), shoe = paint("#1b1b20"), bag = paint("#e2501f"), strap = paint("#a93411"), ink = new MeshBasicMaterial({ color: "#12181f" }), cover = paint("#ffb627"), page = paint("#fffdf4");
  const root = new Group(), body = new Group(), head = new Group();
  const add = (to, shape, material, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new Mesh(shape, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); to.add(m); return m; };
  const cube = new BoxGeometry(1, 1, 1), ball = new SphereGeometry(1, 18, 14), pill = new CapsuleGeometry(0.13, 0.42, 4, 8), ring = new TorusGeometry(0.17, 0.035, 8, 18);
  add(body, new CapsuleGeometry(0.4, 0.42, 5, 12), sweater, 0, 1.18, 0, 1, 1, 0.82);
  add(body, ball, shirt, 0, 1.62, 0.02, 0.27, 0.13, 0.24);
  add(body, cube, bag, 0, 1.22, -0.5, 0.74, 0.86, 0.42); add(body, cube, strap, 0, 1.05, -0.74, 0.52, 0.38, 0.12);
  for (const s of [-1, 1]) add(body, cube, strap, s * 0.25, 1.3, 0.05, 0.1, 0.62, 0.74);
  // Head: big hair, round glasses and a smile
  add(head, ball, skin, 0, 0, 0, 0.53, 0.52, 0.5); add(head, ball, hair, 0, 0.13, -0.09, 0.57, 0.5, 0.52);
  for (const [x, y, z, r] of [[-0.24, 0.45, 0.3, 0.2], [0.02, 0.5, 0.33, 0.21], [0.27, 0.43, 0.28, 0.19]]) add(head, ball, hair, x, y, z, r * 1.2, r, r);
  for (const s of [-1, 1]) {
    add(head, ball, page, s * 0.2, 0.02, 0.45, 0.12, 0.13, 0.06); add(head, ball, ink, s * 0.19, 0.01, 0.5, 0.055, 0.07, 0.03);
    add(head, ring, ink, s * 0.2, 0.02, 0.51); add(head, ball, skin, s * 0.53, -0.03, 0.02, 0.08, 0.12, 0.09);
  }
  add(head, cube, ink, 0, 0.04, 0.53, 0.09, 0.035, 0.03);
  const smile = add(head, new TorusGeometry(0.11, 0.022, 6, 12, Math.PI), ink, 0, -0.2, 0.46); smile.rotation.z = Math.PI;
  head.position.y = 2.1; body.add(head);
  const limb = (x, y, material, tip) => { const g = new Group(); g.position.set(x, y, 0); add(g, pill, material, 0, -0.3, 0); tip(g); body.add(g); return g; };
  const legs = [-1, 1].map((s) => limb(s * 0.19, 0.78, trousers, (g) => add(g, ball, shoe, 0, -0.65, 0.07, 0.16, 0.12, 0.25)));
  const arms = [-1, 1].map((s) => limb(s * 0.47, 1.52, sweater, (g) => add(g, ball, skin, 0, -0.62, 0, 0.12, 0.12, 0.12)));
  const book = new Group(); add(book, cube, cover, 0, 0, 0, 0.62, 0.44, 0.08); add(book, cube, page, 0, 0, -0.05, 0.56, 0.38, 0.05); body.add(book);
  body.traverse((o) => { o.castShadow = false; });
  const shade = new Mesh(new CircleGeometry(0.75, 20), new MeshBasicMaterial({ color: "#0b140c", transparent: true, opacity: 0.3, depthWrite: false })); shade.rotation.x = -Math.PI / 2; root.add(body, shade); scene.add(root);

  let walk = 0, still = 0, read = 0;
  return {
    /** opens the mouth, 0 to 1 */
    chew(q) { smile.scale.set(1 + q * 0.15, 1 + q * 1.5, 1); },
    /** speed in units a second, size 0 to 1, up is the height of a jump */
    pose(x, z, face, speed, up, size, dt) {
      walk += dt * Math.min(17, 5 + speed * 0.8); still = speed > 0.4 || up > 0 ? 0 : still + dt;
      read += ((still > 2.5 ? 1 : 0) - read) * (1 - Math.exp(-dt * 5)); // he cannot stand around without reading
      const go = Math.min(1, speed / 6), swing = Math.sin(walk) * 0.95 * go, air = up > 0.05 ? 1 : 0;
      root.visible = size > 0.02; root.position.set(x, 0.16, z); root.rotation.y = face; root.scale.setScalar(Math.max(0.02, size));
      body.position.y = up + Math.abs(Math.cos(walk)) * 0.13 * go + Math.sin(still * 2.2) * 0.012; body.rotation.x = 0.13 * go; body.rotation.z = Math.sin(walk) * 0.045 * go;
      legs[0].rotation.x = air ? -0.7 : swing; legs[1].rotation.x = air ? 0.5 : -swing;
      arms[0].rotation.x = air ? -2.5 : -swing * (1 - read) - 1.15 * read; arms[1].rotation.x = air ? -2.5 : (-0.75 + swing * 0.25) * (1 - read) - 1.15 * read;
      arms[0].rotation.z = 0.3 * read - 0.12; arms[1].rotation.z = -0.3 * read + 0.12;
      book.position.set(0.4 * (1 - read), 1.2 + 0.14 * read, 0.55 + 0.1 * read); book.rotation.set(-0.5 * read, 0, 0.12 * (1 - read)); if (air) book.position.y += 0.7;
      head.rotation.x = 0.26 * read; head.rotation.y = Math.sin(still * 0.9) * 0.1 * read;
      shade.position.y = 0.02; shade.scale.setScalar(Math.max(0.45, 1 - up * 0.16));
    },
  };
}
