import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Star, Upload, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MAX_UPLOAD, api, shrink } from "../lib/api";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";

export const rise = { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { type: "spring", stiffness: 260, damping: 26 } };

export function Page({ title, sub, back, action, children, wide }) {
  useEffect(() => { if (title) document.title = `${title} - CampusConnect`; }, [title]);
  return (
    <motion.main {...rise} id="main" className={`mx-auto w-full px-5 pt-24 pb-32 md:pt-28 ${wide ? "max-w-7xl" : "max-w-5xl"}`}>
      {(title || back) && (
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            {back && <Link to={back[0]} className="mb-3 inline-flex min-h-10 items-center gap-1.5 font-semibold text-mute hover:text-ink"><ArrowLeft size={18} />{back[1]}</Link>}
            {title && <h1 className="text-[1.75rem] md:text-4xl">{title}</h1>}
            {sub && <p className="mt-2 max-w-xl text-mute">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </motion.main>
  );
}

const TONES = ["bg-hot text-on-hot", "bg-pine text-bg", "bg-sun text-[#10202e]", "bg-ink text-bg"];
export function Avatar({ person, size = 40 }) {
  const [bad, setBad] = useState(false);
  const name = person?.name || "?";
  return (
    <span className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold ${TONES[name.charCodeAt(0) % 4]}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {person?.pic && !bad ? <img src={person.pic} alt="" className="size-full object-cover" onError={() => setBad(true)} loading="lazy" /> : name[0].toUpperCase()}
    </span>
  );
}

export function Field({ label, hint, as: As = "input", children, className = "", ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <As id={id} className="input" aria-describedby={hint ? id + "h" : undefined} {...props}>{children}</As>
      {hint && <p id={id + "h"} className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  );
}
const pair = (o) => (Array.isArray(o) ? o : [o, o]);
export const Pick = ({ options, empty, ...p }) => (
  <Field as="select" {...p}>{empty && <option value="">{empty}</option>}{options.map(pair).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Field>
);
export const Chips = ({ options, value, onChange, label }) => (
  <div className="scroll-x" role="group" aria-label={label}>
    {options.map(pair).map(([v, t]) => <button key={v} type="button" className="chip" aria-pressed={value === v} onClick={() => onChange(v)}>{t}</button>)}
  </div>
);
export const Busy = ({ rows = 6, tall = "h-44", cols = "sm:grid-cols-2 lg:grid-cols-3" }) => (
  <div className={`grid gap-4 ${cols}`} role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className={`shine rounded-[1.4rem] ${tall}`} />)}</div>
);
export const Empty = ({ title, children, to, action }) => (
  <motion.div {...rise} className="card flex flex-col items-center px-6 py-14 text-center">
    <svg viewBox="0 0 120 60" className="mb-5 w-32 text-line" aria-hidden="true"><circle cx="98" cy="12" r="7" fill="var(--sun)" /><path d="M0 60 L28 22 L44 40 L68 8 L92 38 L102 28 L120 60 Z" fill="currentColor" /></svg>
    <h2 className="text-lg">{title}</h2>
    {children && <p className="mt-2 max-w-sm text-mute">{children}</p>}
    {to && <Link to={to} className="btn btn-hot mt-6">{action}</Link>}
  </motion.div>
);
export function Loaded({ load, busy = <Busy />, children }) {
  if (load.error) return <Empty title={load.error.status === 404 ? "This is not here any more" : "That did not load"}>{load.error.message} <button className="link" onClick={load.reload}>Try again</button></Empty>;
  return load.data ? children(load.data) : busy;
}

/** A form that sends itself, stops double sending and shows the error next to the button. */
export function Form({ to, files = [], extra, onDone, button, children, className = "", check }) {
  const [state, setState] = useState({});
  async function submit(e) {
    e.preventDefault();
    if (state.busy) return;
    const data = new FormData(e.currentTarget);
    const bad = check?.(data);
    if (bad) { play("error"); return setState({ error: bad }); }
    setState({ busy: true });
    try {
      Object.entries(extra ?? {}).forEach(([k, v]) => v !== undefined && v !== null && data.set(k, v));
      let size = 0;
      for (const [name, list] of files) for (const f of list) { const small = await shrink(f); size += small.size; data.append(name, small); }
      if (size > MAX_UPLOAD) throw new Error("These files are too big together. Please keep them under 4 MB.");
      const result = await api(to, { method: "POST", body: files.length ? data : Object.fromEntries(data) });
      setState({});
      onDone(result);
    } catch (error) { play("error"); setState({ error: error.message }); }
  }
  return (
    <form onSubmit={submit} className={`grid gap-5 ${className}`}>
      {children}
      {state.error && <motion.p animate={{ x: [0, -7, 7, -4, 4, 0] }} role="alert" className="rounded-2xl bg-hot/12 px-4 py-3 font-semibold text-hot">{state.error}</motion.p>}
      <button className="btn btn-hot w-full" disabled={state.busy} data-quiet>{state.busy ? "One moment…" : button}</button>
    </form>
  );
}

export function Photos({ files, setFiles, most = 5, label = "Photos", hint }) {
  const input = useRef();
  const [urls, setUrls] = useState([]);
  const [over, setOver] = useState(false);
  useEffect(() => { const u = files.map((f) => URL.createObjectURL(f)); setUrls(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [files]);
  const add = (list) => {
    const ok = [...list].filter((f) => f.type.startsWith("image/"));
    if (ok.length) { play("pop"); setFiles([...(most === 1 ? [] : files), ...ok].slice(0, most)); }
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{label} <span className="font-normal text-mute">(up to {most}, optional)</span></p>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`flex flex-wrap gap-3 rounded-2xl border-2 border-dashed p-3 transition-colors ${over ? "border-hot bg-hot/10" : "border-line"}`}>
        <AnimatePresence>{urls.map((u, i) => (
          <motion.div key={u} layout initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="relative size-24">
            <img src={u} alt={`Photo ${i + 1}`} className="size-full rounded-xl object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setFiles(files.filter((_, k) => k !== i))} className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-ink text-bg"><X size={15} /></button>
          </motion.div>))}</AnimatePresence>
        {files.length < most && <button type="button" onClick={() => input.current.click()} className="grid h-24 min-w-24 flex-1 place-items-center content-center gap-1 rounded-xl bg-soft px-4 text-sm font-semibold"><Camera size={22} />Add a photo</button>}
      </div>
      <input ref={input} type="file" accept="image/*" multiple={most > 1} hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {hint && <p className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  );
}
export function PdfDrop({ file, setFile }) {
  const input = useRef();
  const take = (f) => { if (f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name))) { play("pop"); setFile(f); } };
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]); }}>
      <button type="button" onClick={() => input.current.click()} className="grid min-h-32 w-full place-items-center content-center gap-2 rounded-2xl border-2 border-dashed border-line px-4 py-6 font-semibold hover:border-ink">
        <Upload size={24} /><span className="break-all">{file ? `${file.name} (${(file.size / 1048576).toFixed(1)} MB)` : "Choose a PDF, or drop it here"}</span>
      </button>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => take(e.target.files[0])} />
    </div>
  );
}

export function Gallery({ images, name }) {
  const [at, setAt] = useState(0);
  if (!images.length) return null;
  const go = (d) => { setAt((at + d + images.length) % images.length); play("key"); };
  return (
    <div className="relative mb-6 overflow-hidden rounded-[1.6rem] bg-soft" role="group" aria-label={`Photos of ${name}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.img key={at} src={images[at]} alt={`${name}, photo ${at + 1} of ${images.length}`} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
          drag={images.length > 1 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, i) => Math.abs(i.offset.x) > 60 && go(i.offset.x < 0 ? 1 : -1)} className="h-72 w-full object-cover md:h-[26rem]" />
      </AnimatePresence>
      {images.length > 1 && <>
        <button aria-label="Previous photo" onClick={() => go(-1)} className="absolute top-1/2 left-3 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card shadow-lift"><ChevronLeft /></button>
        <button aria-label="Next photo" onClick={() => go(1)} className="absolute top-1/2 right-3 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card shadow-lift"><ChevronRight /></button>
        <span className="absolute right-3 bottom-3 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-bg">{at + 1} / {images.length}</span>
      </>}
    </div>
  );
}

const FIVE = [1, 2, 3, 4, 5];
export const Stars = ({ value, size = 16 }) => <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>{FIVE.map((n) => <Star key={n} size={size} className={n <= Math.round(value) ? "fill-sun text-sun" : "text-line"} />)}</span>;

export function Reviews({ kind, target, reviews, setReviews, mine }) {
  const { fail, toast } = useStore();
  const [rating, setRating] = useState(0), [text, setText] = useState(""), [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("/reviews", { method: "POST", body: { kind, target, rating, text } });
      setReviews(r.reviews);
      setRating(0);
      setText("");
      toast("Review saved");
    } catch (error) { fail(error); }
    setBusy(false);
  }
  return (
    <section className="card in-card p-6">
      <h2 className="mb-4 text-lg">Reviews</h2>
      {reviews.length
        ? <ul className="mb-5 grid gap-4">{reviews.map((r, i) => <li key={i} className="flex gap-3"><Avatar person={r.user} size={36} /><div><p className="flex flex-wrap items-center gap-2 font-semibold">{r.user.name}<Stars value={r.rating} /></p>{r.text && <p className="text-mute">{r.text}</p>}</div></li>)}</ul>
        : <p className="mb-5 text-mute">No reviews yet.</p>}
      {!mine && <form onSubmit={send} className="grid gap-3">
        <div className="flex" role="radiogroup" aria-label="Your rating">{FIVE.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} data-quiet onClick={() => { setRating(n); play("pop"); }} className="p-1.5">
            <motion.span className="block" animate={{ scale: rating === n ? [1, 1.4, 1] : 1 }}><Star size={28} className={n <= rating ? "fill-sun text-sun" : "text-mute"} /></motion.span>
          </button>))}</div>
        {rating > 0 && <motion.div {...rise} className="grid gap-3">
          <textarea className="input" rows="2" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your review" placeholder="What was it like? (optional)" />
          <button className="btn btn-ink" disabled={busy} data-quiet>Save review</button>
        </motion.div>}
      </form>}
    </section>
  );
}

/** Asks once more before something that cannot be undone. */
export function Sure({ children, ask, yes = "Yes", onYes, className = "btn btn-soft" }) {
  const box = useRef();
  const [busy, setBusy] = useState(false);
  const { fail } = useStore();
  async function go() {
    setBusy(true);
    try { await onYes(); } catch (e) { fail(e); }
    box.current?.close();
    setBusy(false);
  }
  return (<>
    <button type="button" className={className} onClick={() => box.current.showModal()}>{children}</button>
    <dialog ref={box} className="m-auto w-[min(26rem,calc(100vw-2.5rem))] rounded-[1.6rem] bg-card p-7 text-ink backdrop:bg-black/60" onClick={(e) => e.target === box.current && box.current.close()}>
      <p className="mb-6 font-show text-lg leading-snug font-semibold">{ask}</p>
      <div className="flex gap-3"><button type="button" className="btn btn-soft flex-1" onClick={() => box.current.close()}>Go back</button><button type="button" className="btn btn-hot flex-1" disabled={busy} onClick={go}>{yes}</button></div>
    </dialog>
  </>);
}

export function PersonCard({ person, role, me }) {
  const nav = useNavigate();
  return (
    <section className="card p-6">
      <p className="mb-3 text-sm text-mute">{role}</p>
      <div className="flex items-center gap-3"><Avatar person={person} size={52} /><p className="font-show font-semibold">{person.name}</p></div>
      {!me && person.id && <button className="btn btn-ink mt-5 w-full" onClick={() => nav(`/messages/${person.id}`)}>Message</button>}
    </section>
  );
}
export function useShare() {
  const { toast } = useStore();
  return async (title) => {
    try {
      if (navigator.share && matchMedia("(pointer:coarse)").matches) return await navigator.share({ title, url: location.href });
      await navigator.clipboard.writeText(location.href);
      toast("Link copied");
    } catch { /* the share sheet was closed */ }
  };
}
const COLOURS = ["#d13512", "#ffb627", "#0c6350", "#4aa3d8", "#eaf3f7"];
export function party() {
  play("win");
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  for (let i = 0; i < 46; i++) {
    const el = document.createElement("i"), a = Math.random() * Math.PI * 2, far = 120 + Math.random() * 280;
    el.style.cssText = `position:fixed;z-index:2000;left:50%;top:42%;width:${6 + Math.random() * 8}px;height:${8 + Math.random() * 10}px;background:${COLOURS[i % 5]};border-radius:3px;pointer-events:none`;
    document.body.append(el);
    el.animate([
      { transform: "translate(0,0) rotate(0)" },
      { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far - 90}px) rotate(${a * 200}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${Math.cos(a) * far * 1.15}px,${Math.sin(a) * far + 420}px) rotate(${a * 500}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 700, easing: "cubic-bezier(.15,.7,.4,1)" }).onfinish = () => el.remove();
  }
}
