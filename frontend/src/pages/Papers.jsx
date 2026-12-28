import { Upload } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { aiOn, rank } from "../lib/ai";
import { forget, useLoad } from "../lib/api";
import { plural } from "../lib/format";
import { find, fold, paperParts, toCourses } from "../lib/search";
import { AiSwitch } from "../ui/AiSwitch";
import { Grid, PaperRow } from "../ui/cards";
import { Busy, Chips, Empty, Field, Form, Loaded, Page, PdfDrop, Pick, party } from "../ui/kit";
import { Campus } from "./Campus";
import { PaperSearch } from "./PaperSearch";

const TYPES = [["", "All"], ["Mid", "Midterm"], ["Final", "Final"], ["Quiz", "Quiz"]];
const upload = <Link to="/past-papers/upload" className="btn btn-hot"><Upload size={18} />Share a paper</Link>;
const STEP = 24;

export function Papers() {
  const nav = useNavigate(), [params, setParams] = useSearchParams(), load = useLoad("/papers");
  // Old links used subject=, course_code= and so on. They still open the right papers.
  const [text, setText] = useState(() => params.get("q") ?? [params.get("subject"), params.get("course_code"), params.get("instructor_name")].filter(Boolean).join(" "));
  const [type, setType] = useState(params.get("type") ?? params.get("exam_type") ?? ""), [year, setYear] = useState(params.get("year") ?? params.get("exam_year") ?? "");
  const campus = useRef(null), [place] = useState(() => params.get("place"));
  const [ai, setAi] = useState(aiOn), [near, setNear] = useState([]), [most, setMost] = useState(STEP);
  const q = useDeferredValue(text.trim()), papers = load.data?.papers ?? [];
  const years = useMemo(() => [...new Set(papers.map((p) => p.year).filter(Boolean))].sort((a, b) => b - a), [papers]);
  const courses = useMemo(() => toCourses(papers), [papers]);
  const narrowed = useMemo(() => papers.filter((p) => (!type || p.type === type) && (!year || String(p.year) === year)), [papers, type, year]);
  const found = useMemo(() => find(narrowed, q, paperParts), [narrowed, q]);

  useEffect(() => { setMost(STEP); const t = setTimeout(() => location.pathname === "/past-papers" && setParams(Object.fromEntries(Object.entries({ q, type, year }).filter(([, v]) => v)), { replace: true, preventScrollReset: true }), 350); return () => clearTimeout(t); }, [q, type, year]);
  useEffect(() => {
    setNear([]);
    if (!ai || fold(q).length < 3 || !courses.length) return;
    let live = true;
    const t = setTimeout(() => rank(q, courses, (c) => c.subject).then((r) => { if (live) setNear(r.filter((x) => x.score > 0.3).slice(0, 6).map((x) => x.item)); }).catch(() => {}), 280);
    return () => { live = false; clearTimeout(t); };
  }, [q, ai, courses]);
  const extra = near.filter((c) => !found.some((p) => p.slug === c.slug));
  return (
    <Page wide title="COMSATS past papers" sub="Search by subject, course code or teacher. Every paper is free." action={upload}>
      <div className="grid gap-4">
        <PaperSearch big value={text} onChange={setText} onPick={(c) => (campus.current ? campus.current(c) : nav(`/past-papers/${c.slug}`))} />
        <Campus papers={found} all={papers} ready={Boolean(load.data)} reload={load.reload} open={campus} first={place} />
        <div className="card p-4"><AiSwitch on={ai} onChange={setAi} text="Finds courses by topic, for example “sorting algorithms”" /></div>
        <div className="flex flex-wrap items-center gap-3"><Chips label="Exam type" options={TYPES} value={type} onChange={setType} />
          <select className="chip" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)}><option value="">Any year</option>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
      </div>
      <Loaded load={load} busy={<div className="mt-8"><Busy /></div>}>{() => <>
        {!q && !type && !year && <section className="mt-10"><h2 className="mb-4 text-xl">Courses</h2>
          <ul className="flex flex-wrap gap-2">{courses.map((c) => <li key={c.slug}><Link to={`/past-papers/${c.slug}`} className="chip hover:bg-soft">{c.subject}<span className="text-mute">{c.papers.length}</span></Link></li>)}</ul></section>}
        {extra.length > 0 && <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8"><h2 className="mb-3 text-lg">Close in meaning</h2><ul className="flex flex-wrap gap-2">{extra.map((c) => <li key={c.slug}><Link to={`/past-papers/${c.slug}`} className="chip border-2 border-pine">{c.subject}<span className="text-mute">{c.code}</span></Link></li>)}</ul></motion.section>}
        <section className="mt-10"><h2 className="mb-4 text-xl" aria-live="polite">{q || type || year ? `${plural(found.length, "paper")} found` : "Newest papers"}</h2>
          {found.length ? <Grid><AnimatePresence mode="popLayout">{found.slice(0, most).map((p, i) => <PaperRow key={p.id} paper={p} i={i % STEP} />)}</AnimatePresence></Grid>
            : <Empty title="No paper matches yet" to="/past-papers/upload" action="Share one">Try the course code, or turn on AI search. If you have this paper, share it.</Empty>}
          {found.length > most && <button className="btn btn-soft mx-auto mt-8 flex" onClick={() => setMost(most + STEP)}>Show more ({found.length - most})</button>}</section>
      </>}</Loaded>
    </Page>
  );
}

export function Course() {
  const { slug } = useParams(), load = useLoad("/papers"), [type, setType] = useState("");
  const course = useMemo(() => toCourses(load.data?.papers ?? []).find((c) => c.slug === slug), [load.data, slug]);
  const others = useMemo(() => (course ? toCourses(load.data.papers).filter((c) => c.slug !== slug && c.code.slice(0, 3) === course.code.slice(0, 3)).slice(0, 8) : []), [load.data, course, slug]);
  const years = useMemo(() => { const m = new Map(); (course?.papers ?? []).filter((p) => !type || p.type === type).forEach((p) => m.set(p.year, [...(m.get(p.year) ?? []), p])); return [...m].sort((a, b) => b[0] - a[0]); }, [course, type]);
  return (
    <Page wide back={["/past-papers", "All past papers"]} title={course ? `${course.subject} (${course.code}) past papers` : ""} action={course && upload} sub={course && `${plural(course.papers.length, "paper")} shared by students.`}>
      <Loaded load={load}>{() => !course ? <Empty title="No papers for this course yet" to="/past-papers/upload" action="Share the first one" /> : <>
        <Chips label="Exam type" options={TYPES} value={type} onChange={setType} />
        {years.length ? years.map(([y, list]) => <section key={y} className="mt-8"><h2 className="mb-4 text-2xl">{y || "Year not given"}</h2><Grid>{list.map((p, i) => <PaperRow key={p.id} paper={p} i={i} />)}</Grid></section>) : <div className="mt-8"><Empty title="None of this type yet" /></div>}
        {others.length > 0 && <section className="mt-12"><h2 className="mb-4 text-xl">Related courses</h2><ul className="flex flex-wrap gap-2">{others.map((c) => <li key={c.slug}><Link to={`/past-papers/${c.slug}`} className="chip">{c.subject}</Link></li>)}</ul></section>}
      </>}</Loaded>
    </Page>
  );
}

/** The form for a new paper. `start` is a PDF that was already dropped somewhere. */
export function UploadForm({ start, onDone, className = "" }) {
  const { data } = useLoad("/papers"), [file, setFile] = useState(null);
  const [f, setF] = useState({ subject: "", code: "", year: String(new Date().getFullYear()), type: "Mid", semester: "", teacher: "" });
  const courses = useMemo(() => toCourses(data?.papers ?? []), [data]);
  const put = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const slug = f.code.toLowerCase().replace(/[^a-z0-9]/g, "");
  const known = courses.find((c) => c.slug === slug);
  const twin = known?.papers.find((p) => p.type === f.type && String(p.year) === f.year);
  useEffect(() => { if (known) setF((o) => (o.subject ? o : { ...o, subject: known.subject })); }, [known?.slug]);
  function take(pdf) { // read what we can from the file name, such as CSC241_Final_FA24.pdf
    setFile(pdf);
    const name = pdf.name.replace(/\.pdf$/i, ""), code = name.match(/\b([a-z]{2,4})[-_ ]?(\d{3})(?!\d)/i), sem = name.match(/(?:^|[^a-z])(fa|sp|su)[-_ ]?(?:20)?(\d{2})(?!\d)/i), y = name.match(/20[12]\d/);
    const c = code && (code[1] + code[2]).toUpperCase(), match = c && courses.find((x) => x.slug === c.toLowerCase());
    setF((o) => ({ ...o, code: o.code || c || "", subject: o.subject || match?.subject || "", semester: o.semester || (sem ? (sem[1] + sem[2]).toUpperCase() : ""), year: y?.[0] ?? (sem ? `20${sem[2]}` : o.year), type: /final|terminal/i.test(name) ? "Final" : /mid/i.test(name) ? "Mid" : /quiz/i.test(name) ? "Quiz" : o.type }));
  }
  useEffect(() => { if (start) take(start); }, [start]);
  return (
      <Form className={className} to="/papers" files={file ? [["pdf", [file]]] : []} button="Share paper" check={() => !file && "Please choose a PDF."} onDone={(r) => { forget(); party(); onDone(r, f); }}>
        <PdfDrop file={file} setFile={take} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Course code" name="code" value={f.code} onChange={put("code")} placeholder="CSC241" required maxLength={20} />
          <Field label="Subject" name="subject" value={f.subject} onChange={put("subject")} list="subjects" placeholder="Object Oriented Programming" required maxLength={100} />
          <datalist id="subjects">{courses.map((c) => <option key={c.slug} value={c.subject}>{c.code}</option>)}</datalist>
          <Pick label="Exam" name="type" value={f.type} onChange={put("type")} options={TYPES.slice(1)} /><Field label="Year" name="year" type="number" inputMode="numeric" min="2000" max={new Date().getFullYear() + 1} value={f.year} onChange={put("year")} required />
          <Field label="Semester" hint="Optional" name="semester" value={f.semester} onChange={put("semester")} placeholder="FA24" maxLength={20} /><Field label="Teacher" hint="Optional" name="teacher" value={f.teacher} onChange={put("teacher")} placeholder="Dr. Ahmed Khan" maxLength={80} />
        </div>
        {twin && <p className="rounded-2xl bg-sun/30 px-4 py-3">There is already a {f.type === "Mid" ? "midterm" : f.type.toLowerCase()} paper for {twin.code} {twin.year}. <a className="link" href={twin.file} target="_blank" rel="noopener">Check it</a> before you share yours.</p>}
      </Form>
  );
}

export function UploadPaper() {
  const nav = useNavigate();
  return (
    <Page back={["/past-papers", "Past papers"]} title="Share a past paper" sub="Name the file like CSC241 Final FA24 and the form fills itself. Every new paper earns 3 cookies at the SSC Cafe on the 3D campus.">
      <UploadForm className="card in-card max-w-2xl p-6 md:p-8" onDone={(r) => nav(`/past-papers/${r.slug}`)} />
    </Page>
  );
}
