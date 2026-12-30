const num = (n) => n.toLocaleString("en-US");
const count = (list) => { const m = new Map(); for (const x of list) if (x) m.set(x, (m.get(x) ?? 0) + 1); return m; };

/** The counts under the past papers. The server writes the same sentences for search engines and AI assistants (facts in routes/pages.py). */
export function facts(papers) {
  const kinds = count(papers.map((p) => p.type)), years = papers.map((p) => Number(p.year)).filter(Boolean);
  const named = [["Mid", "midterms"], ["Final", "finals"], ["Quiz", "quizzes"]].filter(([k]) => kinds.get(k)).map(([k, w]) => `${num(kinds.get(k))} ${w}`).join(", ");
  const where = [...count(papers.map((p) => p.campus))].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${num(n)}`).join(", ");
  const codes = num(count(papers.map((p) => p.slug)).size);
  return {
    title: `COMSATS Past Papers: ${num(papers.length)} Free CUI Mids & Finals - CampusConnect`,
    faq: [
      ["How many COMSATS past papers are on CampusConnect?", `CampusConnect has ${num(papers.length)} COMSATS past papers for ${codes} course codes: ${named}. They are from ${Math.min(...years)} to ${Math.max(...years)}.`],
      ["Which COMSATS campuses are covered?", `Papers by campus: ${where}.`],
      ["Are the past papers free?", "Yes. Every paper opens and downloads as a PDF for free, without an account."],
    ],
  };
}
