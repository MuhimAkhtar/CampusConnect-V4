import { ArrowRight, Check, Copy, Mail, MessageCircle, Phone } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import text from "../../../templates/site_text.json"; // the server sends the same words to search engines
import { useLoad } from "../lib/api";
import { hourNow } from "../lib/format";
import { play } from "../lib/sound";
import { Foot } from "../ui/Foot";
import { skyAt } from "../ui/Horizon";

const me = text.person;
const canDraw = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };
const show = { initial: { opacity: 0, y: 34 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-50px" }, transition: { type: "spring", stiffness: 160, damping: 24 } };
const useTitle = (title) => useEffect(() => { document.title = title; }, [title]);

/** Starts one of the scenes in island.js on a canvas. `ok` turns false on devices that cannot draw it. */
function useScene(name, options) {
  const canvas = useRef(), scene = useRef(), [ready, setReady] = useState(false), [ok, setOk] = useState(() => canDraw() && !navigator.connection?.saveData), opts = useRef(options);
  opts.current = options;
  const calm = options.calm;
  useEffect(() => {
    if (!ok) return;
    let gone = false; const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    Promise.all([import("../ui/island"), document.fonts?.ready]).then(([m]) => { if (gone) return; scene.current = m[name](el, opts.current); opts.current.onReady?.(scene.current); setReady(true); }).catch(() => !gone && setOk(false));
    return () => { gone = true; el.removeEventListener("webglcontextlost", lost); scene.current?.stop(); scene.current = null; };
  }, [name, ok, calm]);
  return { canvas, scene, ready, ok };
}
const Canvas = ({ of, label, className = "" }) => <motion.div className={`absolute inset-0 ${className}`} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: of.ready ? 1 : 0, scale: of.ready ? 1 : 1.06 }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}><canvas ref={of.canvas} className="block size-full cursor-grab touch-pan-y active:cursor-grabbing" role="img" aria-label={label} /></motion.div>;

export function About() {
  const t = text.about, calm = Boolean(useReducedMotion()), box = useRef(), [step, setStep] = useState(0), { data: stats } = useLoad("/stats");
  useTitle(t.title);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  const card = useRef();
  const side = () => { const w = innerWidth, q = card.current; return !q ? { left: 0, bottom: 0 } : w >= 768 ? { left: Math.min(w * 0.42, q.offsetWidth + 40), bottom: 60 } : { left: 0, bottom: q.offsetHeight + 24 }; };
  const of = useScene("startIsland", { calm, side, onReady: (s) => s.go(calm ? 0 : scrollYProgress.get()) });
  useMotionValueEvent(scrollYProgress, "change", (v) => { if (calm) return; of.scene.current?.go(v); setStep(Math.round(v * 3)); });
  const pick = (i) => { if (calm) { setStep(i); of.scene.current?.go(i / 3); } else { const b = box.current; scrollTo({ top: b.offsetTop + ((b.offsetHeight - innerHeight) * i) / 3, behavior: "smooth" }); } };
  const sky = skyAt(hourNow()), [head, body] = t.chapters[step], numbers = step === 1 && stats?.papers;
  return (
    <main id="main">
      <section ref={box} aria-label="About CampusConnect" className={calm || !of.ok ? "" : "h-[430svh]"}>
        {!of.ok ? <div className="mx-auto max-w-3xl px-5 pt-28 pb-6">{t.chapters.map(([a, b], i) => <div key={a} className="mb-10">{i ? <h2 className="text-2xl">{a}</h2> : <h1 className="text-4xl">{a}</h1>}<p className="mt-3 text-lg text-mute">{b}</p></div>)}</div>
          : <div className="sticky top-0 h-[100svh] overflow-hidden" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
            <Canvas of={of} label="A floating 3D island with the Junaid Zaidi Library, Faisal Mosque and the student Parhaku Bacha. Drag to turn it." />
            <div ref={card} className="pointer-events-none absolute inset-x-4 bottom-5 md:inset-x-auto md:top-0 md:bottom-0 md:left-10 md:flex md:w-[25rem] md:items-center lg:left-16 lg:w-[29rem]" style={{ perspective: 1100 }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step} initial={{ opacity: 0, rotateX: 50, y: 60 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, rotateX: -40, y: -40 }} transition={{ duration: 0.28 }} className="pointer-events-auto w-full rounded-[1.8rem] bg-bg p-6 md:p-9">
                  {step === 0 ? <h1 className="text-[1.9rem] leading-[1.08] md:text-5xl">{head}</h1> : <h2 className="text-2xl md:text-4xl">{numbers ? `${numbers} papers that find you` : head}</h2>}
                  <p className="mt-3 md:mt-4 md:text-lg">{body}</p>
                  {step === 3 && <Link to="/contact" className="btn btn-hot mt-5">Write to me<ArrowRight size={18} /></Link>}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="absolute top-[32%] right-2 grid -translate-y-1/2 md:top-1/2 md:right-5" role="group" aria-label="Parts of the story">{t.chapters.map(([name], i) => <button key={name} onClick={() => pick(i)} aria-label={name} aria-current={step === i ? "step" : undefined} className="grid size-11 place-items-center"><motion.span animate={{ height: step === i ? 28 : 11 }} className={`block w-[11px] rounded-full border-2 border-bg ${step === i ? "bg-hot" : "bg-ink"}`} /></button>)}</div>
          </div>}
      </section>

      <section className="mx-auto max-w-4xl px-5 py-20 md:py-28">
        <div className="grid gap-10">{t.more.map(([q, a]) => <motion.div key={q} {...show} className="grid gap-2 md:grid-cols-[1fr_1.4fr] md:gap-10"><h2 className="text-xl md:text-2xl">{q}</h2><p className="text-lg text-mute">{a}</p></motion.div>)}</div>
        <motion.div {...show} className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3"><Link to="/past-papers" className="btn btn-hot">Open the past papers<ArrowRight size={18} /></Link><Link to="/privacy" className="link">Read the privacy policy</Link></motion.div>
      </section>
      <Foot />
    </main>
  );
}

/** A card that leans towards the pointer. */
function Tilt({ children, className, ...rest }) {
  const x = useMotionValue(0), y = useMotionValue(0), soft = { stiffness: 260, damping: 20 }, rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-13, 13]), soft), rotateX = useSpring(useTransform(y, [-0.5, 0.5], [11, -11]), soft);
  const lean = (e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width - 0.5); y.set((e.clientY - r.top) / r.height - 0.5); }, rest0 = () => { x.set(0); y.set(0); };
  return <motion.div onPointerMove={lean} onPointerLeave={rest0} style={{ rotateX, rotateY, transformPerspective: 800 }} className={className} {...rest}>{children}</motion.div>;
}
const flipIn = (i) => ({ initial: { opacity: 0, rotateX: 70, y: 40 }, animate: { opacity: 1, rotateX: 0, y: 0 }, transition: { type: "spring", stiffness: 150, damping: 18, delay: 0.12 + i * 0.09 } });

export function Contact() {
  const t = text.contact, calm = Boolean(useReducedMotion()), [words, setWords] = useState(""), [state, setState] = useState("write"), [copied, setCopied] = useState(""), [note, setNote] = useState(""), timer = useRef();
  useTitle(t.title);
  const of = useScene("startPost", { calm, onTap: () => play("pop") });
  useEffect(() => () => clearTimeout(timer.current), []);
  const digits = me.phone.slice(1);
  const copy = async (what, value) => { try { await navigator.clipboard.writeText(value); setCopied(what); play("pop"); of.scene.current?.cheer(); clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(""), 1800); } catch { setNote(`Your browser would not copy it. Here it is: ${value}`); } };
  const send = async (how) => {
    const body = words.trim(); if (!body) return setNote("Write a few words first.");
    setNote(""); setState("fly"); play("send"); document.activeElement?.blur();
    if (scrollY > 40 && of.scene.current) { scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" }); await new Promise((r) => setTimeout(r, calm ? 0 : 420)); } // the letterbox has to be in view
    if (of.scene.current) await of.scene.current.post();
    play("win"); setState("sent");
    location.href = how === "email" ? `mailto:${me.email}?subject=${encodeURIComponent("CampusConnect")}&body=${encodeURIComponent(body)}` : `https://wa.me/${digits}?text=${encodeURIComponent(body)}`;
  };
  const sky = skyAt(hourNow()), rows = [["Phone", me.shown, `tel:${me.phone}`, Phone, me.phone], ["Email", me.email, `mailto:${me.email}`, Mail, me.email]];
  return (
    <main id="main">
      <div className="lg:grid lg:min-h-[100svh] lg:grid-cols-[1.05fr_1fr]">
        <section aria-label="Letterbox" className={`relative overflow-hidden lg:sticky lg:top-0 lg:order-2 lg:h-[100svh] ${of.ok ? "h-[52svh]" : "h-24"}`} style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
          {of.ok && <Canvas of={of} label="A red 3D letterbox with the student Parhaku Bacha standing next to it. Drag to turn it." />}
        </section>
        <section className="mx-auto w-full max-w-xl px-5 pt-9 pb-20 lg:pt-32">
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="text-4xl md:text-5xl">{t.h1}</motion.h1>
          <p className="mt-4 text-lg text-mute">{t.intro}</p>
          <ul className="mt-8 grid gap-3" style={{ perspective: 1000 }}>{rows.map(([name, value, href, Icon, raw], i) => (
            <motion.li key={name} {...flipIn(i)}><Tilt className="card flex items-center gap-2 p-2 pl-5"><a href={href} className="flex min-h-14 min-w-0 flex-1 items-center gap-4"><Icon size={24} className="shrink-0 text-hot" /><span className="min-w-0"><span className="block text-sm text-mute">{name}</span><span className="block font-semibold break-words sm:text-lg">{value}</span></span></a>
              <button data-quiet className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-soft" aria-label={copied === name ? "Copied" : `Copy ${name.toLowerCase()}`} onClick={() => copy(name, raw)}><motion.span key={String(copied === name)} initial={{ scale: 0.3, rotate: -60 }} animate={{ scale: 1, rotate: 0 }}>{copied === name ? <Check size={20} className="text-pine" /> : <Copy size={20} />}</motion.span></button></Tilt></motion.li>))}</ul>

          <div className="mt-8" style={{ perspective: 1000 }}>
            <AnimatePresence mode="wait" initial={false}>
              {state !== "sent" ? <motion.form key="write" onSubmit={(e) => { e.preventDefault(); send("whatsapp"); }} initial={{ opacity: 0, rotateX: 60 }} animate={state === "fly" ? { opacity: 0, rotateX: -75, scale: 0.45, y: -90 } : { opacity: 1, rotateX: 0, scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }} className="card p-5 md:p-6">
                <label htmlFor="letter" className="font-semibold">Your message</label>
                <textarea id="letter" rows={5} maxLength={1200} value={words} onChange={(e) => { setWords(e.target.value); if (note) setNote(""); }} className="input in-card mt-2 !bg-bg" placeholder="Assalam o alaikum Muhim, ..." />
                <div className="mt-4 flex flex-wrap gap-3"><button disabled={state === "fly"} className="btn btn-hot" data-quiet><MessageCircle size={18} />Send on WhatsApp</button><button type="button" disabled={state === "fly"} data-quiet onClick={() => send("email")} className="btn btn-soft"><Mail size={18} />Send by email</button></div>
                <p className="mt-3 text-sm text-mute">Your own WhatsApp or email app opens with the message, ready to send.</p>
              </motion.form> : <motion.div key="sent" role="status" initial={{ opacity: 0, rotateX: 60 }} animate={{ opacity: 1, rotateX: 0 }} className="card p-6"><h2 className="text-xl">Now press send in your app</h2><p className="mt-2 text-mute">Your message is waiting there. If no app opened, copy the number or the email address above.</p><button className="btn btn-soft mt-4" onClick={() => setState("write")}>Back to the message</button></motion.div>}
            </AnimatePresence>
            {note && <p role="alert" className="mt-3 font-semibold text-hot">{note}</p>}
          </div>
        </section>
      </div>
      <Foot />
    </main>
  );
}

export function Privacy() {
  const t = text.privacy; useTitle(t.title);
  return (
    <main id="main">
      <article className="mx-auto max-w-3xl px-5 pt-28 pb-20 md:pt-36">
        <h1 className="text-4xl md:text-5xl">{t.h1}</h1><p className="mt-3 text-mute">Last changed on {t.updated}</p><p className="mt-6 text-lg">{t.intro}</p>
        {t.parts.map(([head, lines]) => <motion.section key={head} {...show} className="mt-11"><h2 className="text-xl md:text-2xl">{head}</h2>{lines.length > 1 ? <ul className="mt-3 grid list-disc gap-2 pl-5 marker:text-hot">{lines.map((l) => <li key={l}>{l}</li>)}</ul> : <p className="mt-3">{lines[0]}</p>}</motion.section>)}
        <section className="mt-11"><h2 className="text-xl md:text-2xl">Questions</h2><p className="mt-3">{me.name} runs CampusConnect. Email <a className="link" href={`mailto:${me.email}`}>{me.email}</a> or use the <Link className="link" to="/contact">contact page</Link>.</p></section>
      </article>
      <Foot />
    </main>
  );
}
