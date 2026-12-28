import { useEffect, useState } from "react";

let worker, count = 0;
const waiting = new Map(), listeners = new Set();
function ask(kind, input) {
  if (!worker) {
    worker = new Worker(new URL("./ai.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) return listeners.forEach((f) => f(data));
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      data.error ? w?.reject(new Error(data.error)) : w?.resolve(data.result);
    };
    worker.onerror = () => { waiting.forEach((w) => w.reject(new Error("AI could not start"))); waiting.clear(); worker = null; };
  }
  return new Promise((resolve, reject) => { const id = ++count; waiting.set(id, { resolve, reject }); worker.postMessage({ id, kind, input }); });
}

const known = new Map();
/** Text to 384 numbers that hold its meaning. Texts with a similar meaning get similar numbers. */
export async function embed(texts) {
  const fresh = [...new Set(texts)].filter((t) => !known.has(t));
  if (fresh.length) (await ask("text", fresh)).forEach((v, i) => known.set(fresh[i], v));
  return texts.map((t) => known.get(t));
}
export const similar = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

/** [{ item, score }] with the closest meaning first. */
export async function rank(query, items, text) {
  const [q, ...rest] = await embed([query, ...items.map(text)]);
  return items.map((item, i) => ({ item, score: similar(q, rest[i]) })).sort((a, b) => b.score - a.score);
}

const LABELS = [
  [/book jacket|comic book|crossword|binder|notebook$|menu/i, "Books"], [/laptop|notebook, notebook|computer|keyboard|mouse|monitor|screen|phone|cellular|ipod|printer|projector|camera|headphone|loudspeaker|hard disc|modem|joystick|calculator|remote control|plug|watch|clock|television|microphone/i, "Gadgets"],
  [/envelope|paper towel|letter opener|ballpoint|pencil|rubber eraser|rule/i, "Notes"], [/desk|chair|table|bookcase|wardrobe|sofa|couch|lamp|bed|cabinet|shelf|chest|bench|quilt|pillow|refrigerator|fan/i, "Furniture"],
  [/jersey|shirt|sweat|suit|jean|shoe|sandal|boot|sneaker|coat|cardigan|gown|sock|hat|cap\b|scarf|stole|abaya|kimono|tie\b|glove|mitten|clog|loafer/i, "Clothing"],
];
/** What is in the photo: { name, category, sure } */
export async function lookAt(file) {
  const url = URL.createObjectURL(file);
  try {
    const seen = await ask("photo", url);
    const hit = seen.map((s) => ({ ...s, category: LABELS.find(([r]) => r.test(s.label))?.[1] })).find((s) => s.category && s.score > 0.06);
    const best = hit ?? seen[0];
    return { name: best.label.split(",")[0], category: best.category ?? null, sure: best.score };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function useAiProgress() {
  const [p, set] = useState(null);
  useEffect(() => { const f = (d) => set(d.progress >= 1 ? null : d.progress); listeners.add(f); return () => listeners.delete(f); }, []);
  return p;
}
export const aiOn = () => localStorage.getItem("cc-ai") === "on";
export const setAi = (v) => localStorage.setItem("cc-ai", v ? "on" : "off");
