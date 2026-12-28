import { ArrowLeft, ChevronDown, FileText, RotateCcw, RotateCw, Upload } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PLACES, placeOf } from "../lib/campus";
import { hourNow, plural } from "../lib/format";
import { toCourses } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { skyAt } from "../ui/Horizon";
import { UploadForm } from "./Papers";

const KIND = { Mid: "Midterm", Final: "Final", Quiz: "Quiz" };

/** The COMSATS campus in 3D. Every building holds papers, and the red box on the lawn takes new ones. */
export function Campus({ papers, ready, reload, open, first }) {
  const { user, toast } = useStore(), calm = useReducedMotion();
  const box = useRef(), canvas = useRef(), scene = useRef(), labels = useRef({}), panel = useRef();
  const [place, setPlace] = useState(() => (PLACES.some((p) => p.id === first) ? first : null)), [course, setCourse] = useState(null), [file, setFile] = useState(null);
  const [near, setNear] = useState(false), [drawn, setDrawn] = useState(false), [ok, setOk] = useState(true), [over, setOver] = useState(false);
  const courses = useMemo(() => toCourses(papers), [papers]);
  const counts = useMemo(() => { const n = { b1: 0, b2: 0, b3: 0, library: papers.length }; papers.forEach((p) => { n[placeOf(p.code)]++; }); return n; }, [papers]);
  const list = useMemo(() => (place === "library" ? [...courses].sort((a, b) => a.subject.localeCompare(b.subject)) : courses.filter((c) => placeOf(c.code) === place)), [courses, place]);

  const now = useRef({}); now.current = { place, counts };
  const go = (id, slug = null) => { play(id ? "pop" : "off"); setPlace(id); setCourse(slug); };
  const pick = useRef(go); pick.current = go;
  useEffect(() => { scene.current?.pick(place); }, [place]);
  useEffect(() => { scene.current?.count(counts); }, [counts]);
  useEffect(() => { // the search box above opens a course right here
    open.current = ok ? (c) => { go(placeOf(c.code), c.slug); box.current?.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" }); } : null;
    return () => { open.current = null; };
  }, [ok, calm, open]);
  useEffect(() => { // the page comes first, then the 3D code
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); eye.disconnect(); } }, { rootMargin: "500px" });
    const wake = ["scroll", "pointerdown", "pointermove"], start = () => { clearTimeout(timer); wake.forEach((k) => removeEventListener(k, start)); if (box.current) eye.observe(box.current); };
    const timer = setTimeout(start, 1800);
    wake.forEach((k) => addEventListener(k, start, { passive: true }));
    return () => { clearTimeout(timer); wake.forEach((k) => removeEventListener(k, start)); eye.disconnect(); };
  }, []);
  useEffect(() => {
    if (!near) return;
    if (navigator.connection?.saveData) return setOk(false);
    let gone = false;
    const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    import("../ui/islamabad").then(({ startIslamabad }) => {
      if (gone) return;
      scene.current = startIslamabad(el, { calm, campus: { labels: labels.current, onPick: (id) => pick.current(id) } });
      scene.current.count(now.current.counts);
      scene.current.pick(now.current.place);
      setDrawn(true);
    }).catch(() => !gone && setOk(false));
    return () => { gone = true; el.removeEventListener("webglcontextlost", lost); scene.current?.stop(); scene.current = null; };
  }, [near, calm]);

  function drop(e) {
    e.preventDefault();
    setOver(false);
    const pdf = e.dataTransfer.files[0];
    if (!pdf) return;
    if (!/\.pdf$/i.test(pdf.name)) return toast("Only PDF files can be shared here.", "error");
    setFile(pdf);
    go("upload");
  }
  async function shared(r) {
    setFile(null);
    const home = placeOf(r.slug);
    scene.current?.send(home);
    toast("Thank you! Your paper is on its way to the shelf.");
    await reload();
    setTimeout(() => go(home, r.slug), calm ? 0 : 1500);
  }
  const at = PLACES.find((p) => p.id === place), sky = skyAt(hourNow());
  return (
    <section ref={box} aria-label="COMSATS campus" className={`grid scroll-mt-24 gap-4 ${ok ? "lg:grid-cols-[1fr_23rem]" : ""}`}>
      {ok && <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} className="relative h-[24rem] overflow-hidden rounded-[1.8rem] md:h-[34rem]" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: drawn ? 1 : 0 }} transition={{ duration: 0.7 }}>
          <canvas ref={canvas} className="block size-full touch-pan-y" role="img" aria-label="3D model of the COMSATS Islamabad campus. Use the buttons to open a building." />
          {PLACES.map((p) => <button key={p.id} type="button" data-quiet ref={(el) => { labels.current[p.id] = el; }} onClick={() => go(p.id)} aria-pressed={place === p.id} style={{ visibility: "hidden" }}
            className={`absolute top-0 left-0 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[.8rem] font-bold whitespace-nowrap shadow-lift md:text-sm ${place === p.id ? "bg-ink text-bg" : p.id === "upload" ? "bg-hot text-on-hot" : "bg-bg text-ink"}`}>
            {p.id === "upload" ? <Upload size={15} /> : null}<span className="max-md:hidden">{p.name}</span><span className="md:hidden">{p.name.replace("Academic ", "")}</span>{p.id in counts && ready && <span className="opacity-75">{counts[p.id]}</span>}</button>)}
        </motion.div>
        {drawn && <div className="absolute right-3 bottom-3 flex gap-1 rounded-full bg-bg p-1">
          {place && <button type="button" data-quiet onClick={() => go(null)} className="min-h-10 rounded-full px-4 text-sm font-semibold hover:bg-soft">Whole campus</button>}
          <button type="button" aria-label="Turn left" onClick={() => scene.current?.turn(-0.5)} className="grid size-10 place-items-center rounded-full hover:bg-soft"><RotateCw size={18} /></button>
          <button type="button" aria-label="Turn right" onClick={() => scene.current?.turn(0.5)} className="grid size-10 place-items-center rounded-full hover:bg-soft"><RotateCcw size={18} /></button></div>}
        {over && <div className="pointer-events-none absolute inset-3 grid place-items-center rounded-[1.4rem] border-4 border-dashed border-sun bg-black/45 font-show text-xl font-bold text-white">Drop the paper on campus</div>}
      </div>}

      <div ref={panel} className="card in-card flex min-w-0 flex-col overflow-hidden lg:h-[34rem]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={place ?? "all"} initial={{ opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -22 }} transition={{ duration: 0.16 }} className="flex min-h-0 flex-1 flex-col p-5">
            <div className="mb-3 flex items-start gap-2">{at && <button type="button" data-quiet aria-label="Back to all buildings" onClick={() => go(null)} className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-soft"><ArrowLeft size={20} /></button>}
              <div><h2 className="text-lg">{at?.name ?? "Walk in and find a paper"}</h2><p className="text-sm text-mute">{at?.about ?? (ok ? "Tap a building, or drag to look around." : "Pick a shelf.")}</p></div></div>
            <div className="-mr-2 max-h-[30rem] min-h-0 flex-1 overflow-y-auto pr-2 lg:max-h-none" tabIndex={0} role="region" aria-label={at?.name ?? "Buildings"}>
              {!at && <ul className="grid gap-2">{PLACES.map((p) => <li key={p.id}><button type="button" data-quiet onClick={() => go(p.id)} className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left ${p.id === "upload" ? "btn-hot" : "bg-bg hover:bg-soft"}`}><span><b className="block">{p.name}</b><span className={`text-sm ${p.id === "upload" ? "" : "text-mute"}`}>{p.about}</span></span>{p.id === "upload" ? <Upload size={20} /> : <span className="font-show text-lg font-bold">{ready ? counts[p.id] : ""}</span>}</button></li>)}<li className="px-1 pt-1 text-sm text-mute">Shelves follow the course code. They are not the official department map.</li></ul>}
              {place === "upload" && (user ? <UploadForm start={file} onDone={shared} /> : <div className="grid gap-4 rounded-2xl bg-bg p-5"><p>Log in first, so students know who shared the paper.</p><Link to="/login" state={{ to: "/past-papers?place=upload" }} className="btn btn-hot">Log in to share</Link></div>)}
              {at && place !== "upload" && (list.length ? <ul className="grid gap-2">{list.map((c) => <Shelf key={c.slug} course={c} open={course === c.slug} toggle={() => { play("key"); setCourse(course === c.slug ? null : c.slug); }} />)}</ul>
                : <div className="rounded-2xl bg-bg p-5"><p className="font-semibold">{papers.length ? "Nothing on this shelf yet." : "No paper matches your search."}</p><button type="button" className="link mt-2" onClick={() => go("upload")}>Share one</button></div>)}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

function Shelf({ course: c, open, toggle }) {
  const row = useRef();
  useEffect(() => { // show an opened course without moving the page
    if (!open) return;
    const t = setTimeout(() => { const el = row.current, list = el?.closest("[role=region]"); if (list) list.scrollTo({ top: el.offsetTop - list.offsetTop - 4, behavior: "smooth" }); }, 230);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <li ref={row} className="overflow-hidden rounded-2xl bg-bg">
      <button type="button" data-quiet aria-expanded={open} onClick={toggle} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"><span className="min-w-0 flex-1"><b className="block truncate">{c.subject}</b><span className="text-sm text-mute">{c.code}, {plural(c.papers.length, "paper")}</span></span><motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown size={18} /></motion.span></button>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.2 }}><ul className="px-2 pb-2">
          {[...c.papers].sort((a, b) => b.year - a.year).map((p) => <li key={p.id}><a href={p.file} target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 hover:bg-soft"><FileText size={17} className="shrink-0 text-hot" /><span className="font-semibold">{KIND[p.type] ?? p.type} {p.year}</span><span className="ml-auto truncate text-sm text-mute">{p.teacher || p.semester}</span></a></li>)}
          <li><Link to={`/past-papers/${c.slug}`} className="link ml-3 inline-flex min-h-10 items-center">Open the course page</Link></li></ul></motion.div>}
      </AnimatePresence>
    </li>
  );
}
