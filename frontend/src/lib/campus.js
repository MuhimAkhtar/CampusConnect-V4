// Which papers live in which building of the 3D campus. Papers are sorted by the letters of the course code.
// The departments per block come from a student on campus. Codes that no block lists go to Block 3.
export const PLACES = [
  { id: "b1", name: "Academic Block 1", about: "Electrical and computer engineering", codes: ["EE", "EEE", "ELE", "ECE", "ECI", "CPE", "CE"] },
  { id: "b2", name: "Academic Block 2", about: "CS, software, AI, cyber security, data science, arts and architecture", codes: ["CSC", "CSE", "CS", "SE", "SWE", "AIC", "AI", "DSC", "CYC", "IT", "ARC", "ARCH", "ART", "DES"] },
  { id: "b3", name: "Academic Block 3", about: "BBA, maths, accounting and finance, bioinformatics and more", codes: [] },
  { id: "cafe", name: "SSC Cafe", about: "Share a paper, eat cookies" },
  { id: "library", name: "Library", about: "Every paper, A to Z" },
  { id: "upload", name: "Share a paper", about: "Drop a PDF, help a junior" },
];
/** The buildings of a campus. The blocks have their official names in Islamabad only. Elsewhere they are named after the papers inside. */
const ELSEWHERE = { b1: "Engineering Block", b2: "Computing Block", b3: "Science and Business", cafe: "Student Cafe" };
export const placesOf = (campus) => (campus === "Islamabad" ? PLACES : PLACES.map((p) => ({ ...p, name: ELSEWHERE[p.id] ?? p.name })));
export function placeOf(code) {
  const letters = String(code ?? "").toUpperCase().match(/^[A-Z]+/)?.[0];
  return PLACES.find((p) => p.codes?.includes(letters))?.id ?? "b3";
}

/** Every different paper a student shares earns cookies at the cafe. The same exam twice counts once. */
export const COOKIES = 3;
export function bakery(papers) {
  const people = new Map();
  for (const p of papers) {
    if (!p.uploader) continue;
    const one = people.get(p.uploader) ?? { id: p.uploader, name: p.by, exams: new Set() };
    one.exams.add([p.slug, p.type, p.year].join("|")); people.set(p.uploader, one);
  }
  return [...people.values()].map(({ exams, ...one }) => ({ ...one, papers: exams.size, cookies: exams.size * COOKIES })).sort((a, b) => b.papers - a.papers || a.name.localeCompare(b.name));
}
