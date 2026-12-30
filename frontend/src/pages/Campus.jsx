import { ArrowUp, ChevronDown, Cookie, FileText, Footprints, Map as MapIcon, RotateCcw, RotateCw, Upload, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { bakery, COOKIES, placeOf, placesOf } from "../lib/campus";
import { hourNow, plural } from "../lib/format";
import { atCampus, CAMPUSES, courseUrl, toCourses } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { skyAt } from "../ui/Horizon";
import { UploadForm } from "./Papers";

const NONE = { right: 0, bottom: 0 };
const KIND = { Mid: "Midterm", Final: "Final", Quiz: "Quiz" };

export const KID = "پڑھاکو بچہ";

/** Waits with the 3D code until the page stands. After the first scene the next one starts at once. */
let awake = false;
function useNear(box) {
  const [near, setNear] = useState(awake);
  useEffect(() => {
    if (awake) return;
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { awake = true; setNear(true); eye.disconnect(); } }, { rootMargin: "500px" });
    const wake = ["scroll", "pointerdown", "pointermove"], start = () => { clearTimeout(timer); wake.forEach((k) => removeEventListener(k, start)); if (box.current) eye.observe(box.current); };
    const timer = setTimeout(start, 1800);
    wake.forEach((k) => addEventListener(k, start, { passive: true }));
    return () => { clearTimeout(timer); wake.forEach((k) => removeEventListener(k, start)); eye.disconnect(); };
  }, []);
  return near;
}

/** All campuses in one 3D picture. Choosing one opens its own model. */
export function World({ papers, ready, onPick }) {
  const calm = useReducedMotion(), box = useRef(), canvas = useRef(), scene = useRef(), labels = useRef({}), near = useNear(box), [drawn, setDrawn] = useState(false), [ok, setOk] = useState(true);
  const pick = useRef(onPick); pick.current = onPick;
  useEffect(() => {
    if (!near) return;
    if (navigator.connection?.saveData) return setOk(false);
    let gone = false; const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    import("../ui/world").then(({ startWorld }) => { if (gone) return; scene.current = startWorld(el, { calm, labels: labels.current, onPick: (c) => pick.current(c) }); setDrawn(true); }).catch(() => !gone && setOk(false));
    return () => { gone = true; el.removeEventListener("webglcontextlost", lost); scene.current?.stop(); scene.current = null; };
  }, [near, calm]);
  const open = (c) => { play("pop"); scene.current ? scene.current.pick(c) : onPick(c); }, sky = skyAt(hourNow());
  return (
    <section ref={box} aria-label="All COMSATS campuses" className="grid scroll-mt-20 gap-3">
      {ok && <div className="relative h-[76svh] min-h-[30rem] overflow-hidden rounded-[1.8rem] md:max-h-[46rem]" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: drawn ? 1 : 0 }} transition={{ duration: 0.7 }}>
          <canvas ref={canvas} className="block size-full touch-pan-y" role="img" aria-label="3D picture of the seven COMSATS campuses. Choose a campus with the buttons." />
          {CAMPUSES.map((c) => <button key={c} type="button" data-quiet ref={(el) => { labels.current[c] = el; }} onClick={() => open(c)} onPointerEnter={(e) => e.pointerType === "mouse" && scene.current?.hover(c)} onPointerLeave={() => scene.current?.hover(null)} style={{ visibility: "hidden" }}
            className="absolute top-0 left-0 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-bg px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-lift hover:bg-sun hover:text-[#1b1406] md:text-base">{c}{ready && <span className="font-semibold opacity-75">{atCampus(papers, c).length}</span>}</button>)}
          <span ref={(el) => { labels.current.me = el; }} lang="ur" dir="rtl" style={{ visibility: "hidden" }} className="urdu pointer-events-none absolute top-0 left-0 rounded-2xl bg-sun px-3 text-base font-bold whitespace-nowrap text-[#1b1406] shadow-lift md:text-lg">{KID}</span>
        </motion.div>
        <p className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit max-w-[92%] rounded-2xl bg-ink px-4 py-2 text-center text-sm font-semibold text-bg">Choose a campus to walk in</p>
      </div>}
      {!ok && <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">{CAMPUSES.map((c) => <li key={c}><button type="button" onClick={() => onPick(c)} className="card flex min-h-14 w-full items-center justify-between px-4 font-bold hover:bg-soft">{c}<span className="font-show">{ready ? atCampus(papers, c).length : ""}</span></button></li>)}</ul>}
    </section>
  );
}

/** The COMSATS campus in 3D. You walk Parhaku Bacha into a building to open its shelf. Every building holds papers, and the red box on the lawn takes new ones. */
export function Campus({ papers, all, ready, reload, open, first, where }) {
  const { user, toast } = useStore(), calm = useReducedMotion(), PLACES = useMemo(() => placesOf(where), [where]);
  const box = useRef(), canvas = useRef(), scene = useRef(), labels = useRef({}), panel = useRef();
  const [place, setPlace] = useState(() => (PLACES.some((p) => p.id === first) ? first : null)), [course, setCourse] = useState(null), [file, setFile] = useState(null);
  const near = useNear(box), [drawn, setDrawn] = useState(false), [ok, setOk] = useState(true), [over, setOver] = useState(false), [map, setMap] = useState(false), [moved, setMoved] = useState(false);
  const courses = useMemo(() => toCourses(papers), [papers]);
  const counts = useMemo(() => { const n = { b1: 0, b2: 0, b3: 0, library: papers.length }; papers.forEach((p) => { n[placeOf(p.code)]++; }); return n; }, [papers]);
  const list = useMemo(() => (place === "library" ? [...courses].sort((a, b) => a.subject.localeCompare(b.subject)) : courses.filter((c) => placeOf(c.code) === place)), [courses, place]);

  // Cookies come from the papers themselves. A paper shared a moment ago counts before the list is fresh.
  const [fresh, setFresh] = useState([]), eatenKey = `cc-eaten-${user?.id}`, [eaten, setEaten] = useState(0);
  useEffect(() => { let n = 0; try { n = Number(localStorage.getItem(eatenKey)) || 0; } catch { /* storage is closed */ } setEaten(n); }, [eatenKey]);
  const bakers = useMemo(() => bakery([...all, ...fresh.filter((p) => !all.some((q) => q.id === p.id))]), [all, fresh]);
  const earned = (user && bakers.find((b) => b.id === user.id)?.cookies) || 0, jar = Math.max(0, earned - eaten);
  function eat() {
    if (!jar) return;
    const n = Math.min(eaten, earned) + 1; setEaten(n); try { localStorage.setItem(eatenKey, n); } catch { /* storage is closed */ }
    if (!scene.current?.feed(1)) play("crunch");
  }

  const now = useRef({}); now.current = { place, counts };
  const go = (id, slug = null) => { setMoved(true); play(id ? "pop" : "off"); setPlace(id); setCourse(slug); };
  const pick = useRef(go); pick.current = go;
  useEffect(() => { scene.current?.pick(place); }, [place]);
  useEffect(() => { scene.current?.count(counts); }, [counts]);
  useEffect(() => { // the search box above opens a course right here
    open.current = ok ? (c) => { go(placeOf(c.code), c.slug); box.current?.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" }); } : null;
    return () => { open.current = null; };
  }, [ok, calm, open]);
  useEffect(() => {
    if (!near) return;
    if (navigator.connection?.saveData) return setOk(false);
    let gone = false;
    const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    import("../ui/islamabad").then(({ startIslamabad }) => {
      if (gone) return;
      scene.current = startIslamabad(el, { calm, place: where, campus: {
        labels: labels.current, onPick: (id) => pick.current(id), onEnter: (id) => pick.current(id), onLeave: () => pick.current(null), onWalk: () => setMap(false), onMove: () => setMoved(true), onJump: () => { play("pop"); setMoved(true); }, onBite: () => play("crunch"),
        inset: () => { const q = panel.current, side = el.clientWidth >= 900; return !now.current.place || !q ? NONE : side ? { right: q.offsetWidth + 24, bottom: 0 } : { right: 0, bottom: q.offsetHeight + 8 }; },
      } });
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
  async function shared(r, f) {
    setFile(null);
    const twin = all.concat(fresh).some((p) => p.uploader === user.id && p.slug === r.slug && p.type === f.type && String(p.year) === String(f.year));
    setFresh((o) => [...o, { id: r.id, slug: r.slug, type: f.type, year: Number(f.year), uploader: user.id, by: user.name }]);
    if (place === "cafe") { toast(twin ? "Thank you! You already have the cookies for this exam." : `Thank you! ${COOKIES} cookies for you.`); reload(); return; }
    if (f.campus && f.campus !== where) { go(null); toast(`Thank you! Your paper is now at the ${f.campus} campus.`); reload(); return; } // its shelf is on another campus
    const home = placeOf(r.slug);
    scene.current?.send(home);
    toast(twin ? "Thank you! Your paper is on its way to the shelf." : `Thank you! ${COOKIES} cookies wait for you at the ${PLACES.find((p) => p.id === "cafe").name}.`);
    await reload();
    setTimeout(() => go(home, r.slug), calm ? 0 : 1500);
  }
  const at = PLACES.find((p) => p.id === place), sky = skyAt(hourNow());
  const shelf = at && (
    <motion.div ref={panel} key="shelf" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ duration: 0.2 }}
      className={`card in-card flex min-w-0 flex-col overflow-hidden ${ok ? "absolute inset-x-2 bottom-2 max-h-[58%] shadow-lift min-[940px]:top-3 min-[940px]:right-3 min-[940px]:bottom-3 min-[940px]:left-auto min-[940px]:max-h-none min-[940px]:w-[23rem]" : ""}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={place} initial={{ opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -22 }} transition={{ duration: 0.16 }} className="flex min-h-0 flex-1 flex-col p-4 md:p-5">
          <div className="mb-3 flex items-start gap-2"><div className="min-w-0 flex-1"><h2 className="text-lg">{at.name}</h2><p className="text-sm text-mute">{at.about}</p></div>
            <button type="button" data-quiet aria-label="Close and walk on" onClick={() => go(null)} className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-bg hover:bg-soft"><X size={20} /></button></div>
          <div className="-mr-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2" tabIndex={0} role="region" aria-label={at.name}>
            {place === "cafe" ? <Cafe where={where} user={user} jar={jar} earned={earned} bakers={bakers} eat={eat} onDone={shared} />
              : place === "upload" ? (user ? <UploadForm campus={where} start={file} onDone={shared} /> : <div className="grid gap-4 rounded-2xl bg-bg p-5"><p>Log in first, so students know who shared the paper.</p><Link to="/login" state={{ to: `/past-papers?campus=${where}&place=upload` }} className="btn btn-hot">Log in to share</Link></div>)
              : list.length ? <ul className="grid gap-2">{list.map((c) => <Shelf key={c.slug} course={c} where={where} open={course === c.slug} toggle={() => { play("key"); setCourse(course === c.slug ? null : c.slug); }} />)}</ul>
                : <div className="rounded-2xl bg-bg p-5"><p className="font-semibold">{papers.length ? "Nothing on this shelf yet." : atCampus(all, where).length ? "No paper matches your search." : "No papers from this campus yet."}</p><button type="button" className="link mt-2" onClick={() => go("upload")}>Share one</button></div>}
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
  return (
    <section ref={box} aria-label="COMSATS campus" className="grid scroll-mt-20 gap-3">
      {ok && <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} className="relative h-[76svh] min-h-[30rem] overflow-hidden rounded-[1.8rem] md:h-[84svh] md:max-h-[60rem]" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: drawn ? 1 : 0 }} transition={{ duration: 0.7 }}>
          <canvas ref={canvas} tabIndex={0} className="block size-full touch-pan-y -outline-offset-4" role="application" aria-label={`3D COMSATS ${where} campus. Walk with the arrow keys or W A S D and jump with Space. Walk into a building to open its papers, or use the building buttons below.`} />
          {PLACES.map((p) => <button key={p.id} type="button" data-quiet tabIndex={-1} ref={(el) => { labels.current[p.id] = el; }} onClick={() => go(p.id)} aria-pressed={place === p.id} style={{ visibility: "hidden" }}
            className={`absolute top-0 left-0 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[.8rem] font-bold whitespace-nowrap shadow-lift md:text-sm ${place === p.id ? "bg-ink text-bg" : p.id === "upload" ? "bg-hot text-on-hot" : "bg-bg text-ink"}`}>
            {p.id === "upload" ? <Upload size={15} /> : p.id === "cafe" ? <Cookie size={16} /> : null}<span className="max-md:hidden">{p.name}</span><span className="md:hidden">{p.name.replace(/^Academic |^Student | Block$| and Business/, (m) => (m === " Block" && where === "Islamabad" ? m : ""))}</span>{p.id in counts && ready && <span className="opacity-75">{counts[p.id]}</span>}</button>)}
          <span ref={(el) => { labels.current.me = el; }} style={{ visibility: "hidden" }} className="pointer-events-none absolute top-0 left-0 grid justify-items-center gap-1.5">
            {place === "cafe" && <span className="w-44 rounded-2xl bg-bg px-3 py-2 text-center text-sm leading-snug font-bold text-ink shadow-lift">{jar ? "Cookies! Feed me, please" : "Upload a past paper to eat some cookies"}</span>}
            <span lang="ur" dir="rtl" className="urdu rounded-2xl bg-sun px-3.5 text-lg font-bold whitespace-nowrap text-[#1b1406] shadow-lift md:text-xl">{KID}</span></span>
        </motion.div>
        {drawn && !place && <>
          <div className="absolute right-3 bottom-3 flex gap-1 rounded-full bg-bg p-1">
            <button type="button" data-quiet onClick={() => { play("key"); scene.current?.map(!map); setMap(!map); }} className="inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold hover:bg-soft">{map ? <Footprints size={17} /> : <MapIcon size={17} />}{map ? "Walk" : "Map"}</button>
            <button type="button" aria-label="Turn left" onClick={() => scene.current?.turn(-0.5)} className="grid size-10 place-items-center pointer-coarse:hidden rounded-full hover:bg-soft"><RotateCw size={18} /></button>
            <button type="button" aria-label="Turn right" onClick={() => scene.current?.turn(0.5)} className="grid size-10 place-items-center pointer-coarse:hidden rounded-full hover:bg-soft"><RotateCcw size={18} /></button></div>
          <Stick onMove={(x, y) => { if (x || y) setMoved(true); scene.current?.stick(x, y); }} onJump={() => { play("pop"); scene.current?.jump(); }} />
          {!moved && <p className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit max-w-[92%] rounded-2xl bg-ink px-4 py-2 text-center text-sm font-semibold text-bg"><span className="pointer-coarse:hidden">Walk with W A S D or the arrow keys, jump with Space. Enter a building to open its papers.</span><span className="hidden pointer-coarse:inline">Move the stick or tap the ground. Enter a building to open its papers.</span></p>}
        </>}
        {over && <div className="pointer-events-none absolute inset-3 grid place-items-center rounded-[1.4rem] border-4 border-dashed border-sun bg-black/45 font-show text-xl font-bold text-white">Drop the paper on campus</div>}
        <AnimatePresence>{shelf}</AnimatePresence>
      </div>}
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">{PLACES.map((p) => <li key={p.id}><button type="button" data-quiet onClick={() => { go(p.id); if (ok) box.current?.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" }); }} aria-pressed={place === p.id}
        className={`flex h-full min-h-14 w-full items-start max-md:items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left max-[359px]:flex-col max-[359px]:items-start! max-[359px]:gap-0 xl:px-3 ${p.id === "upload" ? "btn-hot" : place === p.id ? "bg-ink text-bg" : "card hover:bg-soft"}`}><span className="min-w-0"><b className="block xl:text-[.94rem]">{p.name}</b><span className="text-sm opacity-80 max-md:hidden">{p.about}</span></span>{p.id === "upload" ? <Upload size={20} className="mt-0.5 shrink-0" /> : p.id === "cafe" ? <span className="flex shrink-0 items-center gap-1 font-show font-bold">{user && ready ? jar : ""}<Cookie size={20} aria-label="cookies" /></span> : <span className="shrink-0 font-show font-bold">{ready ? counts[p.id] : ""}</span>}</button></li>)}</ul>
      {!ok && shelf}
    </section>
  );
}

/** The cafe in the Student Service Center: share a paper, get cookies, feed Parhaku Bacha. */
function Cafe({ where, user, jar, earned, bakers, eat, onDone }) {
  const [form, setForm] = useState(false), top = bakers.slice(0, 5), el = useRef();
  useEffect(() => { el.current?.closest("[role=region]")?.scrollTo({ top: 0 }); }, [form]); // the cookies are at the top
  if (user && form) return <div ref={el} className="grid gap-3"><button type="button" className="link justify-self-start" onClick={() => setForm(false)}>Back to the cookies</button><UploadForm campus={where} onDone={(r, f) => { setForm(false); onDone(r, f); }} /></div>;
  return (
    <div ref={el} className="grid gap-4">
      <div className="rounded-2xl bg-bg p-4">
        {user && <div className="mb-3 flex min-h-9 flex-wrap items-center gap-1" aria-hidden="true"><AnimatePresence>{Array.from({ length: Math.min(jar, 12) }, (_, i) => <motion.span key={i} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 60 }} transition={{ delay: i * 0.03 }}><Biscuit /></motion.span>)}</AnimatePresence>{jar > 12 && <b className="ml-1">+{jar - 12}</b>}</div>}
        <p className="text-lg font-bold" aria-live="polite">{!user ? "Upload a past paper to eat some cookies" : jar ? `${plural(jar, "cookie")} in your jar` : earned ? "Your jar is empty" : "Upload a past paper to eat some cookies"}</p>
        <p className="mt-1 text-sm text-mute">Every new past paper earns {COOKIES} cookies.</p>
        <div className="mt-4 grid gap-2">
          {jar > 0 && <button type="button" data-quiet className="btn btn-hot" onClick={eat}><Cookie size={18} />Eat a cookie</button>}
          {user ? <button type="button" className={`btn ${jar ? "btn-soft" : "btn-hot"}`} onClick={() => setForm(true)}><Upload size={18} />Share a paper</button> : <Link to="/login" state={{ to: `/past-papers?campus=${where}&place=cafe` }} className="btn btn-hot">Log in to earn cookies</Link>}</div>
      </div>
      {top.length > 0 && <div className="rounded-2xl bg-bg p-4"><h3 className="mb-2 font-bold">Most cookies earned</h3><ol className="grid gap-1.5">{top.map((b, i) => <li key={b.id} className="flex items-center gap-3"><span className="w-4 text-mute">{i + 1}</span><span className="min-w-0 flex-1 truncate font-semibold">{b.id === user?.id ? "You" : b.name}</span><span className="flex items-center gap-1 font-bold">{b.cookies}<Cookie size={16} aria-label="cookies" /></span></li>)}</ol></div>}
    </div>
  );
}
const Biscuit = () => <svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#b9762f" /><circle cx="16" cy="15" r="13" fill="#dca055" />{[[11, 10], [20, 9], [16, 16], [9, 18], [22, 18], [15, 23]].map(([x, y]) => <circle key={x + "-" + y} cx={x} cy={y} r="2.1" fill="#4a2614" />)}</svg>;

/** A thumb stick for phones and tablets. */
function Stick({ onMove, onJump }) {
  const [knob, setKnob] = useState(null), send = useRef(onMove); send.current = onMove;
  useEffect(() => () => send.current(0, 0), []);
  const move = (e) => {
    const q = e.currentTarget.getBoundingClientRect(), r = q.width / 2, x = (e.clientX - q.left - r) / (r * 0.7), y = (e.clientY - q.top - r) / (r * 0.7), n = Math.max(1, Math.hypot(x, y));
    setKnob([x / n, y / n]); Math.hypot(x, y) < 0.18 ? onMove(0, 0) : onMove(x / n, -y / n);
  };
  const stop = () => { setKnob(null); onMove(0, 0); };
  return (
    <div className="absolute bottom-3 left-3 hidden items-end gap-2 pointer-coarse:flex">
      <div data-stick aria-hidden="true" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => knob && move(e)} onPointerUp={stop} onPointerCancel={stop} className="relative size-30 touch-none rounded-full border-2 border-white/70 bg-black/30">
        <span className="absolute top-1/2 left-1/2 size-13 rounded-full bg-white shadow-lift" style={{ transform: `translate(-50%, -50%) translate(${(knob?.[0] ?? 0) * 34}px, ${(knob?.[1] ?? 0) * 34}px)` }} /></div>
      <button type="button" data-quiet aria-label="Jump" onClick={onJump} className="grid size-12 touch-manipulation place-items-center rounded-full bg-bg"><ArrowUp size={22} /></button>
    </div>
  );
}

function Shelf({ course: c, open, toggle, where }) {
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
          {[...c.papers].sort((a, b) => b.year - a.year).map((p) => <li key={p.id}><a href={p.file} target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 hover:bg-soft"><FileText size={17} className="shrink-0 text-hot" /><span className="font-semibold">{KIND[p.type] ?? p.type} {p.year}</span><span className="ml-auto truncate text-sm text-mute">{[!where && p.campus, p.teacher || p.semester].filter(Boolean).join(", ")}</span></a></li>)}
          <li><Link to={courseUrl(c.slug, where)} className="link ml-3 inline-flex min-h-10 items-center">Open the course page</Link></li></ul></motion.div>}
      </AnimatePresence>
    </li>
  );
}
