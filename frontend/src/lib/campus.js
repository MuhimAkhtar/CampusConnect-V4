// Which papers live in which building of the 3D campus. Papers are sorted by the letters of the course code.
// This is our own shelf order, not an official list of departments. Change it here and the whole page follows.
export const PLACES = [
  { id: "b1", name: "Academic Block 1", about: "Computing and software", codes: ["CSC", "CSE", "CS", "SE", "SWE", "AIC", "AI", "DSC", "CYC", "IT"] },
  { id: "b2", name: "Academic Block 2", about: "Engineering, maths and sciences", codes: ["CPE", "EE", "EEE", "ECE", "MTH", "PHY", "STA", "CHM", "BIO"] },
  { id: "b3", name: "Academic Block 3", about: "Humanities, business and the rest", codes: [] },
  { id: "library", name: "Library", about: "Every paper, A to Z" },
  { id: "upload", name: "Share a paper", about: "Drop a PDF, help a junior" },
];
export function placeOf(code) {
  const letters = String(code ?? "").toUpperCase().match(/^[A-Z]+/)?.[0];
  return PLACES.find((p) => p.codes?.includes(letters))?.id ?? "b3";
}
