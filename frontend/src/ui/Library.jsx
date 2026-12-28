import { motion, useReducedMotion } from "motion/react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";

const canDraw = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };

/** The Junaid Zaidi Library in 3D behind a form. `card` is the form, so the picture can sit beside it.
 *  ref.enter() flies through the door and resolves when the next page may open. */
export default function Library({ ref, card }) {
  const canvas = useRef(), scene = useRef(), calm = useReducedMotion(), [ready, setReady] = useState(false), [ok, setOk] = useState(true);
  useImperativeHandle(ref, () => ({
    enter: () => new Promise((done) => {
      if (!scene.current || calm) return done();
      scene.current.enter();
      setTimeout(done, 1350); // a timer, so a hidden tab cannot hold up the login
    }),
  }), [calm]);
  useEffect(() => {
    if (navigator.connection?.saveData) return;
    let gone = false;
    const el = canvas.current, lost = (e) => { e.preventDefault(); setOk(false); };
    el.addEventListener("webglcontextlost", lost);
    const timer = setTimeout(() => { // the form comes first
      if (!canDraw()) return setOk(false);
      import("./islamabad").then(({ startIslamabad }) => {
        if (gone) return;
        scene.current = startIslamabad(el, { calm, front: () => {
          const q = card.current; if (!q) return { right: 0, bottom: 0 };
          return innerWidth >= 1024 ? { right: innerWidth - q.offsetLeft, bottom: 0 } : { right: 0, bottom: Math.max(0, Math.min(innerHeight * 0.68, innerHeight - q.offsetTop)) };
        } });
        setReady(true);
      }).catch(() => !gone && setOk(false));
    }, 350);
    return () => { gone = true; clearTimeout(timer); el.removeEventListener("webglcontextlost", lost); scene.current?.stop(); scene.current = null; };
  }, [calm, card]);
  if (!ok) return null;
  return <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.7 }}><canvas ref={canvas} className="block size-full" role="img" aria-label="3D model of the Junaid Zaidi Library at COMSATS Islamabad. Its clock shows the real time." /></motion.div>;
}
