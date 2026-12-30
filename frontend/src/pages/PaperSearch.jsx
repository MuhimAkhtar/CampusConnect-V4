import { Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLoad } from "../lib/api";
import { plural } from "../lib/format";
import { find, fold, toCourses } from "../lib/search";
import { play } from "../lib/sound";

/** Shows the letters that were typed in bold. */
function Mark({ text, q }) {
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return at < 0 ? text : <>{text.slice(0, at)}<mark className="rounded bg-sun text-[#10202e]">{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>;
}

/** The search box for papers. Suggestions start with the very first letter. */
export function PaperSearch({ value, onChange, onPick, onSubmit, big, papers }) {
  const [own, setOwn] = useState(""), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const text = value ?? own, set = onChange ?? setOwn, id = useId(), box = useRef();
  const { data } = useLoad("/papers"), q = useDeferredValue(text.trim());
  const courses = useMemo(() => toCourses(papers ?? data?.papers ?? []), [papers, data]);
  const list = useMemo(() => (q ? find(courses, q, (c) => [[c.subject, 1], [c.code, 0.98]]).slice(0, 6) : []), [q, courses]);
  useEffect(() => setAt(-1), [q]);
  useEffect(() => { const out = (e) => !box.current?.contains(e.target) && setOpen(false); addEventListener("pointerdown", out); return () => removeEventListener("pointerdown", out); }, []);
  const pick = (c) => { play("pop"); setOpen(false); onPick(c); };
  function keys(e) {
    if (e.key === "Escape") setOpen(false);
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && list.length) { e.preventDefault(); play("key"); setOpen(true); setAt((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + list.length + (a < 0 && e.key === "ArrowUp" ? 1 : 0)) % list.length); }
    else if (e.key === "Enter") { e.preventDefault(); if (at >= 0 && open) pick(list[at]); else { setOpen(false); if (q) onSubmit?.(q); } }
  }
  const showing = open && fold(q) && list.length > 0;
  return (
    <div ref={box} className="relative" role="search">
      <Search className="absolute top-1/2 left-5 -translate-y-1/2 text-mute" size={22} />
      <input type="search" value={text} onChange={(e) => { set(e.target.value); setOpen(true); play("key"); }} onFocus={() => setOpen(true)} onKeyDown={keys} role="combobox" aria-expanded={Boolean(showing)} aria-controls={id} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        aria-label="Search past papers by subject, course code or teacher" placeholder="Try OOP, CSC241 or a teacher" autoComplete="off" enterKeyHint="search" className={`input !pr-12 !pl-14 [&::-webkit-search-cancel-button]:hidden ${big ? "!min-h-16 !rounded-[1.4rem] !text-lg" : "!min-h-14"}`} />
      {text && <button type="button" aria-label="Clear" onClick={() => set("")} className="absolute top-1/2 right-2.5 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-soft"><X size={18} /></button>}
      <AnimatePresence>
        {showing && <motion.ul id={id} role="listbox" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="absolute inset-x-0 z-40 mt-2 overflow-hidden rounded-[1.4rem] border border-line bg-card p-1.5 shadow-lift">
          {list.map((c, i) => <motion.li layout="position" key={c.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => pick(c)} className={`flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-2xl px-4 py-2 ${i === at ? "bg-soft" : ""}`}>
            <span className="min-w-0"><b className="block truncate"><Mark text={c.subject} q={q} /></b><span className="text-sm text-mute"><Mark text={c.code} q={q} /></span></span><span className="shrink-0 text-sm text-mute">{plural(c.papers.length, "paper")}</span></motion.li>)}
        </motion.ul>}
      </AnimatePresence>
    </div>
  );
}
