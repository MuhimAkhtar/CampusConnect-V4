import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { hourNow } from "../lib/format";
import { skyAt } from "./Horizon";

const STOPS = [
  [0, "Faisal Mosque", "Under the Margalla Hills, where every trip through Islamabad seems to begin."],
  [0.36, "Over the city", "Down the avenue, past the trees, all the way to Park Road."],
  [0.66, "COMSATS, Park Road", "Brick and cream blocks, solar roofs, and one very good lawn."],
  [0.9, "Junaid Zaidi Library", "Look at the clock. It shows the real time in Islamabad."],
];
const canDraw = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };

/** A flight through a 3D Islamabad. Scrolling moves the camera. */
export default function Flight() {
  const box = useRef(), canvas = useRef(), scene = useRef(), calm = useReducedMotion();
  const [near, setNear] = useState(false), [ready, setReady] = useState(false), [ok, setOk] = useState(true), [stop, setStop] = useState(0);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (calm) return;
    scene.current?.go(v);
    setStop(STOPS.findLastIndex(([from]) => v >= from));
  });
  useEffect(() => { // the page itself comes first: the 3D code waits for a scroll or three quiet seconds
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); eye.disconnect(); } }, { rootMargin: "700px" });
    const start = () => { clearTimeout(timer); removeEventListener("scroll", start); if (box.current) eye.observe(box.current); };
    const timer = setTimeout(start, 3000);
    addEventListener("scroll", start, { passive: true });
    return () => { clearTimeout(timer); removeEventListener("scroll", start); eye.disconnect(); };
  }, []);
  useEffect(() => {
    if (!near) return;
    if (!canDraw() || navigator.connection?.saveData) return setOk(false);
    let gone = false;
    const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    import("./islamabad").then(({ startIslamabad }) => {
      if (gone) return;
      scene.current = startIslamabad(el, { calm });
      scene.current.go(calm ? 0 : scrollYProgress.get());
      setReady(true);
    }).catch(() => !gone && setOk(false));
    return () => { gone = true; el.removeEventListener("webglcontextlost", lost); scene.current?.stop(); scene.current = null; };
  }, [near, calm, scrollYProgress]);
  if (!ok) return null;
  const sky = skyAt(hourNow()), pick = (i) => { setStop(i); scene.current?.go([0, 0.45, 0.72, 1][i]); };
  return (
    <section ref={box} aria-label="A flight from Faisal Mosque to the COMSATS campus" className={calm ? "" : "h-[460svh]"}>
      <div className="sticky top-0 h-[100svh] overflow-hidden" style={{ background: `linear-gradient(${sky.top}, ${sky.low})` }}>
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.8 }}>
          <canvas ref={canvas} className="block size-full" role="img" aria-label="3D model of Faisal Mosque, the Margalla Hills and the COMSATS Islamabad campus" />
        </motion.div>
        <div className="absolute inset-x-4 bottom-6 md:right-auto md:bottom-10 md:left-10 md:w-[26rem]">
          <AnimatePresence mode="wait">
            <motion.div key={stop} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.22 }} className="rounded-[1.6rem] bg-bg p-5 md:p-7">
              <h2 className="text-xl md:text-3xl">{STOPS[stop][1]}</h2><p className="mt-2 text-mute">{STOPS[stop][2]}</p>
            </motion.div>
          </AnimatePresence>
          {calm && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Places">{STOPS.map(([, name], i) => <button key={name} className="chip" aria-pressed={stop === i} onClick={() => pick(i)}>{name}</button>)}</div>}
        </div>
      </div>
    </section>
  );
}
