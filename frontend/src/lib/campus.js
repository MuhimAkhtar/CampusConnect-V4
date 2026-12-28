// Which papers live in which building of the 3D campus. Papers are sorted by the letters of the course code.
// The departments per block come from a student on campus. Codes that no block lists go to Block 3.
export const PLACES = [
  { id: "b1", name: "Academic Block 1", about: "Electrical and computer engineering", codes: ["EE", "EEE", "ELE", "ECE", "ECI", "CPE", "CE"] },
  { id: "b2", name: "Academic Block 2", about: "CS, software, AI, cyber security, data science, arts and architecture", codes: ["CSC", "CSE", "CS", "SE", "SWE", "AIC", "AI", "DSC", "CYC", "IT", "ARC", "ARCH", "ART", "DES"] },
  { id: "b3", name: "Academic Block 3", about: "BBA, maths, accounting and finance, bioinformatics and more", codes: [] },
  { id: "library", name: "Library", about: "Every paper, A to Z" },
  { id: "upload", name: "Share a paper", about: "Drop a PDF, help a junior" },
];
export function placeOf(code) {
  const letters = String(code ?? "").toUpperCase().match(/^[A-Z]+/)?.[0];
  return PLACES.find((p) => p.codes?.includes(letters))?.id ?? "b3";
}
