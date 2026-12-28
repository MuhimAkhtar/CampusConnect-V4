import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { AnimatePresence, animate, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SCALE, TYPES, cgpa, course, gpa, merit, needed } from "../lib/grades";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { Field, Page, Sure, party } from "../ui/kit";

const blank = () => ({ id: Math.random().toString(36).slice(2), name: "", type: "theory-3", quizzes: [["", 10]], assignments: [["", 10]], mid: ["", 25], final: ["", 50], labs: [["", 10]], labMid: ["", 25], labFinal: ["", 50], goal: 85 });
const KEY = "cc-gpa";
function saved() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.list) && d.list.length && d.list.every((c) => TYPES[c.type] && Array.isArray(c.quizzes) && Array.isArray(c.labs))) return d; } catch { /* start fresh */ }
  return { list: [blank()], old: "", oldCredits: "" };
}
function Count({ value, digits = 2 }) {
  const el = useRef(), was = useRef(0);
  useEffect(() => { const a = animate(was.current, value, { duration: 0.6, ease: "easeOut", onUpdate: (v) => { was.current = v; if (el.current) el.current.textContent = v.toFixed(digits); } }); return () => a.stop(); }, [value, digits]);
  return <span ref={el}>{value.toFixed(digits)}</span>;
}
const Mark = ({ value: [got, total], onChange, label, onRemove }) => (
  <div className="flex items-center gap-2"><input type="number" inputMode="decimal" min="0" step="0.5" className="input !min-h-11 !px-3" aria-label={`${label}, marks you got`} placeholder="Got" value={got} onChange={(e) => onChange([e.target.value, total])} /><span className="text-mute">/</span><input type="number" inputMode="decimal" min="1" className="input !min-h-11 !px-3" aria-label={`${label}, total marks`} value={total} onChange={(e) => onChange([got, e.target.value])} />
    {onRemove && <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="grid size-10 shrink-0 place-items-center rounded-full text-mute hover:bg-soft"><Trash2 size={16} /></button>}</div>
);
const Rows = ({ title, weight, rows, onChange }) => (
  <div><p className="mb-1.5 text-sm font-semibold">{title} <span className="font-normal text-mute">{weight}%</span></p><div className="grid gap-2">{rows.map((r, i) => <Mark key={i} value={r} label={`${title} ${i + 1}`} onChange={(v) => onChange(rows.map((x, k) => (k === i ? v : x)))} onRemove={rows.length > 1 ? () => onChange(rows.filter((_, k) => k !== i)) : null} />)}<button type="button" className="tag min-h-9 w-fit" onClick={() => onChange([...rows, ["", 10]])}><Plus size={14} />Add</button></div></div>
);

function CourseCard({ c, n, set, remove }) {
  const r = useMemo(() => course(c), [c]), lab = r.lab !== null, put = (k) => (v) => set({ ...c, [k]: v });
  const goal = SCALE.find(([p]) => p === Number(c.goal)) ?? SCALE[0], started = [...c.quizzes, ...c.assignments, c.mid, c.final].some(([g]) => g !== ""), need = started && c.final[0] === "" ? needed(c, goal[0]) : undefined;
  return (
    <motion.section layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="card in-card p-5 md:p-7" aria-label={c.name || `Course ${n}`}>
      <div className="grid gap-4 sm:grid-cols-2"><Field label={`Course ${n}`} value={c.name} maxLength={60} placeholder="Database Systems" onChange={(e) => put("name")(e.target.value)} /><Field label="Type" as="select" value={c.type} onChange={(e) => put("type")(e.target.value)}>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Field></div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2"><Rows title="Quizzes" weight={15} rows={c.quizzes} onChange={put("quizzes")} /><Rows title="Assignments" weight={10} rows={c.assignments} onChange={put("assignments")} /><div><p className="mb-1.5 text-sm font-semibold">Midterm <span className="font-normal text-mute">25%</span></p><Mark label="Midterm" value={c.mid} onChange={put("mid")} /></div><div><p className="mb-1.5 text-sm font-semibold">Terminal <span className="font-normal text-mute">50%</span></p><Mark label="Terminal" value={c.final} onChange={put("final")} /></div></div>
      {lab && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 border-t border-line pt-5"><h3 className="mb-4 text-base">Lab</h3><div className="grid gap-5 sm:grid-cols-3"><Rows title="Lab assignments" weight={25} rows={c.labs} onChange={put("labs")} /><div><p className="mb-1.5 text-sm font-semibold">Lab midterm <span className="font-normal text-mute">25%</span></p><Mark label="Lab midterm" value={c.labMid} onChange={put("labMid")} /></div><div><p className="mb-1.5 text-sm font-semibold">Lab terminal <span className="font-normal text-mute">50%</span></p><Mark label="Lab terminal" value={c.labFinal} onChange={put("labFinal")} /></div></div></motion.div>}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-bg p-4"><motion.span key={r.grade} initial={{ scale: 0.5, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} className={`grid size-16 place-items-center rounded-2xl font-show text-2xl font-bold ${!started ? "bg-soft" : r.gp >= 3 ? "bg-pine text-bg" : r.gp >= 1 ? "bg-sun text-[#10202e]" : "bg-hot text-on-hot"}`}>{started ? r.grade : "?"}</motion.span>
        <div><p className="font-semibold"><Count value={r.total} digits={1} />% and {r.gp.toFixed(1)} points</p><p className="text-sm text-mute">{lab ? `Theory ${r.theory.toFixed(1)}%, lab ${r.lab.toFixed(1)}%` : started ? "Empty marks count as zero for now" : "Type your marks above"}</p>{started && r.failed.length > 0 && <p className="text-sm font-semibold text-hot">Needs 50% in {r.failed.join(" and in ")} to pass</p>}</div>
        <button type="button" className="ml-auto grid size-11 place-items-center rounded-full hover:bg-soft" aria-label={`Remove ${c.name || `course ${n}`}`} onClick={remove}><Trash2 size={19} /></button></div>
      {need !== undefined && <p className="mt-4 flex flex-wrap items-center gap-2">For <select className="chip !bg-bg" aria-label="Target grade" value={c.goal} onChange={(e) => put("goal")(e.target.value)}>{SCALE.slice(0, -1).map(([p, , g]) => <option key={p} value={p}>{g} ({p}%)</option>)}</select>
        {need === null ? <b>the terminal alone is not enough.</b> : <span>you need <b className="font-show text-hot">{need} / {c.final[1] || 50}</b> in the terminal.</span>}</p>}
    </motion.section>
  );
}

const Tabs = ({ at }) => <div className="flex gap-2" role="navigation" aria-label="Calculators"><Link to="/gpa-calculator" className="chip" aria-current={at === "gpa" ? "page" : undefined}>GPA</Link><Link to="/merit-calculator" className="chip" aria-current={at === "merit" ? "page" : undefined}>Merit</Link></div>;
export function Gpa() {
  const { user } = useStore();
  const [d, setD] = useState(saved), results = useMemo(() => d.list.map(course), [d.list]), g = useMemo(() => gpa(results), [results]);
  useEffect(() => { const t = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(d)), 300); return () => clearTimeout(t); }, [d]);
  const top = useRef(true);
  useEffect(() => { if (g.value >= 3.995 && !top.current) party(); top.current = g.value >= 3.995; }, [g.value]);
  const old = parseFloat(d.old), oldCr = parseFloat(d.oldCredits), all = old >= 0 && old <= 4 && oldCr > 0 ? cgpa(old, oldCr, g.value, g.credits) : null;
  return (
    <Page title="COMSATS GPA calculator" sub="Copy your marks from the portal. They stay on this device." action={<Tabs at="gpa" />}>
      <div className="grid gap-5 pb-36"><AnimatePresence>{d.list.map((c, i) => <CourseCard key={c.id} c={c} n={i + 1} set={(v) => setD((o) => ({ ...o, list: o.list.map((x) => (x.id === c.id ? v : x)) }))} remove={() => { play("off"); setD((o) => ({ ...o, list: o.list.length > 1 ? o.list.filter((x) => x.id !== c.id) : [blank()] })); }} />)}</AnimatePresence>
        <button className="btn btn-soft" onClick={() => setD((o) => ({ ...o, list: [...o.list, blank()] }))}><Plus size={18} />Add a course</button>
        <section className="card in-card p-5 md:p-7"><h2 className="mb-1 text-lg">New CGPA</h2><p className="mb-4 text-mute">Add your CGPA from before this semester.</p><div className="grid grid-cols-2 gap-4"><Field label="CGPA so far" type="number" inputMode="decimal" min="0" max="4" step="0.01" value={d.old} onChange={(e) => setD({ ...d, old: e.target.value })} placeholder="3.20" /><Field label="Credits so far" type="number" inputMode="numeric" min="0" value={d.oldCredits} onChange={(e) => setD({ ...d, oldCredits: e.target.value })} placeholder="54" /></div>{all !== null && <p className="mt-4 text-lg">Your new CGPA will be <b className="font-show text-hot"><Count value={all} /></b></p>}</section>
        <details className="card p-5"><summary className="font-semibold">How it is worked out</summary><div className="mt-3 text-mute"><p>Theory: quizzes 15%, assignments 10%, midterm 25%, terminal 50%. Lab: assignments 25%, midterm 25%, terminal 50%. In a course with a lab, both parts need at least 50%.</p><p className="mt-3">{SCALE.map(([p, gp, gr]) => `${gr}: ${p}%+ (${gp.toFixed(1)})`).join(", ")}</p></div></details></div>
      <div className={`fixed inset-x-3 ${user ? "bottom-[5.6rem]" : "bottom-4"} z-[800] mx-auto flex max-w-xl items-center gap-4 rounded-[1.6rem] bg-ink p-3.5 text-bg shadow-lift md:bottom-6`} role="status">
        <svg viewBox="0 0 64 64" className="size-14 -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" opacity=".2" strokeWidth="8" /><motion.circle cx="32" cy="32" r="27" fill="none" stroke="var(--sun)" strokeWidth="8" strokeLinecap="round" initial={false} animate={{ pathLength: Math.max(0.001, g.value / 4) }} transition={{ type: "spring", stiffness: 80, damping: 16 }} /></svg>
        <p className="leading-tight"><span className="font-show text-2xl font-bold"><Count value={g.value} /></span> SGPA<br /><span className="text-sm opacity-80">{g.credits} credits, {results.filter((r) => r.gp > 0).length} of {results.length} passed</span></p>
        <Sure className="ml-auto grid size-12 place-items-center rounded-full hover:bg-bg/15" ask="Clear all courses?" yes="Clear" onYes={async () => setD({ list: [blank()], old: "", oldCredits: "" })}><RotateCcw size={19} aria-label="Start again" /></Sure></div>
    </Page>
  );
}

const PAST = [["BS Computer Science / Software Engineering", 82, 86], ["BS Computer Engineering / Cyber Security", 78, 82], ["BS Data Science / AI", 77, 81], ["BS Electrical Engineering", 64, 68], ["BS Business Administration", 60, 65]];
export function Merit() {
  const [v, setV] = useState({ matric: "", fsc: "", nts: "" }), m = merit(v.matric, v.fsc, v.nts), full = v.matric && v.fsc && v.nts;
  return (
    <Page title="COMSATS merit calculator" sub="Your admission aggregate from matric, FSc and the entry test." action={<Tabs at="merit" />}>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card in-card grid content-start gap-5 p-6 md:p-8">{[["matric", "Matric or O level (%)", 10], ["fsc", "FSc, ICS or A level (%)", 40], ["nts", "NTS NAT score (out of 100)", 50]].map(([k, label, w]) => <Field key={k} label={label} hint={`Counts ${w}%, gives you ${m[k].toFixed(2)}`} type="number" inputMode="decimal" min="0" max="100" step="0.01" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />)}</section>
        <section className="flex flex-col justify-between gap-8 rounded-[1.6rem] bg-pine p-7 text-bg md:p-9" aria-live="polite"><p className="font-semibold">Your aggregate</p><p className="font-show text-6xl font-bold md:text-7xl"><Count value={m.total} />%</p>
          <div className="flex h-5 gap-1 overflow-hidden rounded-full bg-bg/20" aria-hidden="true">{["matric", "fsc", "nts"].map((k, i) => <motion.span key={k} animate={{ width: `${m[k]}%` }} transition={{ type: "spring", stiffness: 90, damping: 18 }} className={["bg-bg", "bg-sun", "bg-hot"][i]} />)}</div></section></div>
      <section className="card mt-5 p-6 md:p-8"><h2 className="text-lg">Typical merits, Islamabad campus</h2><p className="mt-1 mb-5 text-mute">Rough ranges from past years. They change every admission, so check the official list.</p>
        <ul className="grid gap-4">{PAST.map(([name, a, b]) => <li key={name} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 last:border-0"><span className="font-semibold">{name}</span><span className="flex items-center gap-3">{a} to {b}%{full && <span className={`rounded-full px-3 py-1 text-sm font-semibold ${m.total >= b ? "bg-pine text-bg" : m.total >= a ? "bg-sun text-[#10202e]" : "bg-soft"}`}>{m.total >= b ? "Above the range" : m.total >= a ? "In the range" : `${(a - m.total).toFixed(1)} short`}</span>}</span></li>)}</ul></section>
    </Page>
  );
}
