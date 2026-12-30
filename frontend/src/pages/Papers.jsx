import { Upload } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { aiOn, rank } from "../lib/ai";
import { forget, useLoad } from "../lib/api";
import { facts } from "../lib/facts";
import { plural } from "../lib/format";
import { atCampus, CAMPUSES, campusTabs, courseUrl, find, fold, paperParts, toCourses } from "../lib/search";
import { AiSwitch } from "../ui/AiSwitch";
import { Grid, PaperRow } from "../ui/cards";
import { Busy, Chips, Empty, Field, Form, Loaded, Page, PdfDrop, Pick, party } from "../ui/kit";
import { Campus, World } from "./Campus";
import { PaperSearch } from "./PaperSearch";

const TYPES = [["", "All"], ["Mid", "Midterm"], ["Final", "Final"], ["Quiz", "Quiz"]];
const upload = <Link to="/past-papers/upload" className="btn btn-hot"><Upload size={18} />Share a paper</Link>;
const STEP = 24;

/** One tab for all papers and one for each campus. The bar slides to the tab you choose. */
function CampusTabs({ papers, value, onChange, every }) {
  const tabs = useMemo(() => campusTabs(papers, every), [papers, every]), id = useId();
  return (
    <div className="scroll-x" role="group" aria-label="Campus">
      {tabs.map(([v, name, n]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`relative inline-flex min-h-12 shrink-0 items-center gap-2 px-4 font-semibold whitespace-nowrap ${value === v ? "text-ink" : "text-mute hover:text-ink"}`}>
        {name}<span className="text-sm font-normal text-mute">{n}</span>
        {value === v && <motion.span layoutId={id} className="absolute inset-x-3 bottom-0.5 h-1 rounded-full bg-hot" />}</button>)}
    </div>
  );
}

export function Papers() {
  const nav = useNavigate(), [params, setParams] = useSearchParams(), load = useLoad("/papers");
  // Old links used subject=, course_code= and so on. They still open the right papers.
  const [text, setText] = useState(() => params.get("q") ?? [params.get("subject"), params.get("course_code"), params.get("instructor_name")].filter(Boolean).join(" "));
  const [type, setType] = useState(params.get("type") ?? params.get("exam_type") ?? ""), [year, setYear] = useState(params.get("year") ?? params.get("exam_year") ?? "");
  const campus = useRef(null), [place, setPlace] = useState(() => params.get("place"));
  const [ai, setAi] = useState(aiOn), [near, setNear] = useState([]), [most, setMost] = useState(STEP);
  const [where, setWhere] = useState(() => params.get("campus") ?? (params.get("place") ? "Islamabad" : "")); // links to the cafe came before the campuses
  const visit = (c) => { setPlace(null); setWhere(c); };
  const q = useDeferredValue(text.trim()), every = load.data?.papers ?? [], papers = useMemo(() => atCampus(load.data?.papers ?? [], where), [load.data, where]);
  const years = useMemo(() => [...new Set(papers.map((p) => p.year).filter(Boolean))].sort((a, b) => b - a), [papers]);
  const courses = useMemo(() => toCourses(papers), [papers]);
  const narrowed = useMemo(() => papers.filter((p) => (!type || p.type === type) && (!year || String(p.year) === year)), [papers, type, year]);
  const found = useMemo(() => find(narrowed, q, paperParts), [narrowed, q]);

  useEffect(() => { setMost(STEP); const t = setTimeout(() => location.pathname === "/past-papers" && setParams(Object.fromEntries(Object.entries({ q, campus: where, type, year }).filter(([, v]) => v)), { replace: true, preventScrollReset: true }), 350); return () => clearTimeout(t); }, [q, where, type, year]);
  useEffect(() => {
    setNear([]);
    if (!ai || fold(q).length < 3 || !courses.length) return;
    let live = true;
    const t = setTimeout(() => rank(q, courses, (c) => c.subject).then((r) => { if (live) setNear(r.filter((x) => x.score > 0.3).slice(0, 6).map((x) => x.item)); }).catch(() => {}), 280);
    return () => { live = false; clearTimeout(t); };
  }, [q, ai, courses]);
  const told = useMemo(() => (load.data?.papers.length ? facts(load.data.papers) : null), [load.data]);
  useEffect(() => { if (told) document.title = told.title; }, [told]);
  const extra = near.filter((c) => !found.some((p) => p.slug === c.slug));
  return (
    <Page wide title="COMSATS past papers" sub="Search by subject, course code or teacher. Every paper is free." action={upload}>
      <div className="grid gap-4">
        {every.length > 0 && <CampusTabs every papers={every} value={where} onChange={visit} />}
        <PaperSearch big papers={papers} value={text} onChange={setText} onPick={(c) => (campus.current ? campus.current(c) : nav(courseUrl(c.slug, where)))} />
        {CAMPUSES.includes(where) ? <Campus key={where} papers={found} all={every} where={where} ready={Boolean(load.data)} reload={load.reload} open={campus} first={place} />
          : <World papers={every} ready={Boolean(load.data)} onPick={visit} />}
        <div className="card p-4"><AiSwitch on={ai} onChange={setAi} text="Finds courses by topic, for example “sorting algorithms”" /></div>
        <div className="flex flex-wrap items-center gap-3"><Chips label="Exam type" options={TYPES} value={type} onChange={setType} />
          <select className="chip" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)}><option value="">Any year</option>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
      </div>
      <Loaded load={load} busy={<div className="mt-8"><Busy /></div>}>{() => <>
        {!q && !type && !year && <section className="mt-10"><h2 className="mb-4 text-xl">Courses</h2>
          <ul className="flex flex-wrap gap-2">{courses.map((c) => <li key={c.slug} className="max-w-full"><Link to={courseUrl(c.slug, where)} className="chip max-w-full hover:bg-soft"><span className="truncate">{c.subject}</span><span className="text-mute">{c.papers.length}</span></Link></li>)}</ul></section>}
        {extra.length > 0 && <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8"><h2 className="mb-3 text-lg">Close in meaning</h2><ul className="flex flex-wrap gap-2">{extra.map((c) => <li key={c.slug}><Link to={courseUrl(c.slug, where)} className="chip border-2 border-pine">{c.subject}<span className="text-mute">{c.code}</span></Link></li>)}</ul></motion.section>}
        <section className="mt-10"><h2 className="mb-4 text-xl" aria-live="polite">{q || type || year ? `${plural(found.length, "paper")} found` : "Newest papers"}</h2>
          {found.length ? <Grid><AnimatePresence mode="popLayout">{found.slice(0, most).map((p, i) => <PaperRow key={p.id} paper={p} i={i % STEP} />)}</AnimatePresence></Grid>
            : <Empty title="No paper matches yet" to="/past-papers/upload" action="Share one">Try the course code, or turn on AI search. If you have this paper, share it.</Empty>}
          {found.length > most && <button className="btn btn-soft mx-auto mt-8 flex" onClick={() => setMost(most + STEP)}>Show more ({found.length - most})</button>}</section>
        {told && <section className="mt-14 max-w-3xl"><h2 className="mb-5 text-xl">About these papers</h2><dl className="grid gap-5">{told.faq.map(([q, a]) => <div key={q}><dt className="font-semibold">{q}</dt><dd className="mt-1 text-mute">{a}</dd></div>)}</dl></section>}
      </>}</Loaded>
    </Page>
  );
}

export function Course() {
  const { slug } = useParams(), load = useLoad("/papers"), [type, setType] = useState(""), [params, setParams] = useSearchParams(), where = params.get("campus") ?? "";
  const course = useMemo(() => toCourses(load.data?.papers ?? []).find((c) => c.slug === slug), [load.data, slug]);
  const others = useMemo(() => (course ? toCourses(load.data.papers).filter((c) => c.slug !== slug && c.code.slice(0, 3) === course.code.slice(0, 3)).slice(0, 8) : []), [load.data, course, slug]);
  const years = useMemo(() => { const m = new Map(); atCampus(course?.papers ?? [], where).filter((p) => !type || p.type === type).forEach((p) => m.set(p.year, [...(m.get(p.year) ?? []), p])); return [...m].sort((a, b) => b[0] - a[0]); }, [course, type, where]);
  return (
    <Page wide back={["/past-papers", "All past papers"]} title={course ? `${course.subject} (${course.code}) past papers` : ""} action={course && upload} sub={course && `${plural(course.papers.length, "paper")} shared by students.`}>
      <Loaded load={load}>{() => !course ? <Empty title="No papers for this course yet" to="/past-papers/upload" action="Share the first one" /> : <>
        <div className="mb-4"><CampusTabs papers={course.papers} value={where} onChange={(c) => setParams(c ? { campus: c } : {}, { replace: true, preventScrollReset: true })} /></div>
        <Chips label="Exam type" options={TYPES} value={type} onChange={setType} />
        {years.length ? years.map(([y, list]) => <section key={y} className="mt-8"><h2 className="mb-4 text-2xl">{y || "Year not given"}</h2><Grid>{list.map((p, i) => <PaperRow key={p.id} paper={p} i={i} />)}</Grid></section>) : <div className="mt-8"><Empty title="No paper here yet">Try another campus or exam type.</Empty></div>}
        {others.length > 0 && <section className="mt-12"><h2 className="mb-4 text-xl">Related courses</h2><ul className="flex flex-wrap gap-2">{others.map((c) => <li key={c.slug}><Link to={courseUrl(c.slug, atCampus(c.papers, where).length ? where : "")} className="chip">{c.subject}</Link></li>)}</ul></section>}
      </>}</Loaded>
    </Page>
  );
}

/** The form for a new paper. `start` is a PDF that was already dropped somewhere. */
export function UploadForm({ start, onDone, className = "", campus = "" }) {
  const { data } = useLoad("/papers"), [file, setFile] = useState(null);
  const [f, setF] = useState({ subject: "", code: "", year: String(new Date().getFullYear()), type: "Mid", semester: "", teacher: "", campus });
  const courses = useMemo(() => toCourses(data?.papers ?? []), [data]);
  const put = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const slug = f.code.toLowerCase().replace(/[^a-z0-9]/g, "");
  const known = courses.find((c) => c.slug === slug);
  const twin = known?.papers.find((p) => p.type === f.type && String(p.year) === f.year && (!f.campus || !p.campus || p.campus === f.campus));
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
          <Pick label="Campus" name="campus" value={f.campus} onChange={put("campus")} options={CAMPUSES} empty="Choose campus" required />
        </div>
        {twin && <p className="rounded-2xl bg-sun/30 px-4 py-3">There is already a {f.type === "Mid" ? "midterm" : f.type.toLowerCase()} paper for {twin.code} {twin.year}. <a className="link" href={twin.file} target="_blank" rel="noopener">Check it</a> before you share yours.</p>}
      </Form>
  );
}

export function UploadPaper() {
  const nav = useNavigate();
  return (
    <Page back={["/past-papers", "Past papers"]} title="Share a past paper" sub="Name the file like CSC241 Final FA24 and the form fills itself. Every new paper earns 3 cookies at the cafe on the 3D campus.">
      <UploadForm className="card in-card max-w-2xl p-6 md:p-8" onDone={(r) => nav(`/past-papers/${r.slug}`)} />
    </Page>
  );
}
