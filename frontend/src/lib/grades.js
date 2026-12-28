/** COMSATS marks to grade points. Same rules as the old calculator. */
export const SCALE = [[85, 4, "A"], [80, 3.7, "A-"], [75, 3.3, "B+"], [70, 3, "B"], [65, 2.7, "B-"], [61, 2.3, "C+"], [58, 2, "C"], [55, 1.7, "C-"], [52, 1.3, "D+"], [50, 1, "D"], [0, 0, "F"]];
export const TYPES = {
  "theory-3": { label: "Theory only, 3 credits", credits: 3, theory: 1 },
  "theory-2": { label: "Theory only, 2 credits", credits: 2, theory: 1 },
  "blended-4": { label: "Theory + lab, 4 credits (3+1)", credits: 4, theory: 3 / 4 },
  "blended-3": { label: "Theory + lab, 3 credits (2+1)", credits: 3, theory: 2 / 3 },
};
const num = (v) => (Number.isFinite(parseFloat(v)) ? Math.max(0, parseFloat(v)) : null);

/** Percent for a list of [got, total] rows: all marks got, over all marks possible. */
export function percent(rows) {
  let got = 0, total = 0;
  for (const [g, t] of rows) {
    const a = num(g), b = num(t);
    if (a === null || !b) continue;
    got += Math.min(a, b);
    total += b;
  }
  return total ? (got / total) * 100 : 0;
}
export const gradeFor = (pct) => { const p = Math.round(pct * 100) / 100, [, gp, grade] = SCALE.find(([min]) => p >= min) ?? SCALE.at(-1); return { gp, grade }; };

export function course(c) {
  const type = TYPES[c.type], lab = type.theory < 1;
  const theory = percent(c.quizzes) * 0.15 + percent(c.assignments) * 0.1 + percent([c.mid]) * 0.25 + percent([c.final]) * 0.5;
  const labPct = lab ? percent(c.labs) * 0.25 + percent([c.labMid]) * 0.25 + percent([c.labFinal]) * 0.5 : null;
  const total = lab ? theory * type.theory + labPct * (1 - type.theory) : theory;
  const failed = lab ? [theory < 50 && "theory", labPct < 50 && "lab"].filter(Boolean) : [];
  return { theory, lab: labPct, total, credits: type.credits, failed, ...(failed.length ? { gp: 0, grade: "F" } : gradeFor(total)) };
}
export function gpa(results) {
  const credits = results.reduce((s, r) => s + r.credits, 0);
  return { credits, value: credits ? results.reduce((s, r) => s + r.gp * r.credits, 0) / credits : 0 };
}
/** New CGPA after this semester. */
export const cgpa = (old, oldCredits, sgpa, credits) => (oldCredits + credits ? (old * oldCredits + sgpa * credits) / (oldCredits + credits) : 0);

/** Marks needed in the terminal exam for a target percent. Null when the terminal cannot change it enough. */
export function needed(c, target) {
  const total = num(c.final[1]) || 50;
  const at = (got) => { const r = course({ ...c, final: [got, total] }); return r.failed.length ? -1 : r.total; };
  if (at(total) + 1e-9 < target) return null;
  let low = 0, high = total;
  if (at(0) >= target) return 0;
  for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (at(mid) + 1e-9 >= target) high = mid; else low = mid; }
  return Math.ceil(high * 2 - 1e-6) / 2; // half marks
}
export const merit = (matric, fsc, nts) => { const c = (v) => Math.min(100, num(v) ?? 0); return { matric: c(matric) * 0.1, fsc: c(fsc) * 0.4, nts: c(nts) * 0.5, total: c(matric) * 0.1 + c(fsc) * 0.4 + c(nts) * 0.5 }; };
