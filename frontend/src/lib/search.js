/** Instant search. Works from the first letter and forgives small typing mistakes. */
export const fold = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const tight = (s) => fold(s).replace(/ /g, "");
const SMALL = new Set(["and", "of", "the", "for", "to", "in"]);
const SHORT = { oop: "object oriented programming", dld: "digital logic design", dsa: "data structures algorithms", dbms: "database systems", db: "database systems", os: "operating systems", ai: "artificial intelligence", ict: "information communication technologies", pf: "programming fundamentals", sre: "software requirement engineering", islamiat: "islamic studies", cn: "computer networks", hci: "human computer interaction", maths: "calculus", english: "english expository writing" };

/** How many letters are wrong, up to `max`. */
export function distance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  return row[b.length];
}

const initials = (words) => words.filter((w) => !SMALL.has(w)).map((w) => w[0]).join("");

/** 0 means no match, higher is better. `parts` is [text, weight] from the most to the least important. */
export function score(query, parts) {
  const q = fold(query);
  if (!q) return 1;
  const joined = q.replace(/ /g, "");
  let best = 0;
  for (const [text, weight] of parts) {
    const t = fold(text);
    if (!t) continue;
    const words = t.split(" "), solid = tight(text);
    let s = 0;
    if (t === q || solid === joined) s = 100;
    else if (t.startsWith(q) || solid.startsWith(joined)) s = 90;
    else if (joined.length > 1 && initials(words).startsWith(joined)) s = 80;
    else if (SHORT[q] && fold(SHORT[q]).startsWith(words.slice(0, 2).join(" "))) s = 78;
    else if (words.some((w) => w.startsWith(q))) s = 70;
    else if (joined.length > 2 && solid.includes(joined)) s = 50;
    best = Math.max(best, s * weight);
  }
  if (best) return best;
  // Several words: each one must fit somewhere, for example "oop mid 2025"
  const all = parts.flatMap(([t]) => { const w = fold(t).split(" ").filter(Boolean); return [...w, initials(w), tight(t)]; }).filter(Boolean);
  const words = q.split(" ");
  let sum = 0;
  for (const w of words) {
    const long = SHORT[w]?.split(" ") ?? [];
    if (all.some((x) => x.startsWith(w))) sum += 40;
    else if (long.length && long.every((l) => all.some((x) => x.startsWith(l)))) sum += 40;
    else if (w.length > 3 && all.some((x) => distance(w, x.slice(0, Math.max(w.length, x.length > w.length + 1 ? w.length : x.length)), w.length > 6 ? 2 : 1) <= (w.length > 6 ? 2 : 1))) sum += 22;
    else return 0;
  }
  return sum / words.length;
}

export const paperParts = (p) => [[p.subject, 1], [p.code, 0.98], [p.teacher, 0.7], [`${p.type}${p.type === "Mid" ? " midterm" : p.type === "Final" ? " terminal" : ""}`, 0.4], [p.year, 0.4], [p.semester, 0.4], [p.campus ? `${p.campus} campus` : "", 0.4]];

export function find(list, query, parts) {
  if (!fold(query)) return list;
  return list.map((x, i) => [score(query, parts(x)), i, x]).filter((r) => r[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((r) => r[2]);
}

export const CAMPUSES = ["Islamabad", "Lahore", "Abbottabad", "Wah", "Attock", "Sahiwal", "Vehari"];
export const UNMARKED = "unmarked";
export const atCampus = (papers, campus) => (campus ? papers.filter((p) => (p.campus || UNMARKED) === campus) : papers);
/** The tabs: all papers first, then the campuses, then the papers that name no campus. `every` keeps a campus without papers. */
export function campusTabs(papers, every = false) {
  const tabs = [...CAMPUSES, UNMARKED].map((c) => [c, atCampus(papers, c).length]).filter(([c, n]) => n || (every && c !== UNMARKED));
  return [["", "Whole COMSATS papers", papers.length], ...tabs.map(([c, n]) => [c, c === UNMARKED ? "Campus not written" : c, n])];
}
/** The address of a course page that keeps the chosen campus. */
export const courseUrl = (slug, campus) => `/past-papers/${slug}${campus ? `?campus=${campus}` : ""}`;

/** Papers grouped by course, the biggest first. */
export function toCourses(papers) {
  const map = new Map();
  for (const p of papers) {
    if (!p.slug) continue;
    const c = map.get(p.slug) ?? map.set(p.slug, { slug: p.slug, code: p.code, subject: p.subject, papers: [] }).get(p.slug);
    c.papers.push(p);
  }
  return [...map.values()].sort((a, b) => b.papers.length - a.papers.length);
}
