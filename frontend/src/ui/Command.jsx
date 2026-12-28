import { ArrowRight, BookOpen, Search, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { aiOn, rank } from "../lib/ai";
import { useLoad } from "../lib/api";
import { plural } from "../lib/format";
import { fold, score, toCourses } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { AiSwitch } from "./AiSwitch";

// What a student may want, in their own words. The language model compares the question with these.
const ACTIONS = [
  ["/past-papers", "Find past papers", "past papers exam midterm final quiz old question paper", 0],
  ["/past-papers/upload", "Share a past paper", "upload share add past paper pdf", 1],
  ["/gpa-calculator", "Work out my GPA", "calculate gpa sgpa cgpa grade marks result", 0],
  ["/gpa-calculator", "Marks I need in the terminal exam", "how many marks do i need in final exam to pass or get an A", 0],
  ["/merit-calculator", "Admission merit calculator", "merit aggregate admission nts fsc matric", 0],
  ["/rides", "Find a ride", "ride carpool lift to university bus transport go home", 1],
  ["/rides/post", "Offer a ride", "offer give post ride i have empty seats in my car", 1],
  ["/hostels", "Find a hostel", "hostel room place to live stay accommodation rent near campus", 1],
  ["/hostels?saved=1", "My saved hostels", "saved bookmarked hostels", 1],
  ["/hostels/post", "List a hostel", "list add advertise hostel room for rent", 1],
  ["/marketplace", "Buy something", "buy second hand books laptop calculator furniture cheap", 1],
  ["/marketplace/post", "Sell something", "sell my old book laptop calculator chair clothes", 1],
  ["/events", "See events", "events seminar sports competition society workshop this week", 1],
  ["/events/post", "Announce an event", "post announce organise event", 1],
  ["/lost-found", "Lost and found board", "lost found missing item", 1],
  ["/lost-found/post", "Report something lost or found", "i lost my wallet keys card phone or found something", 1],
  ["/messages", "Open my chats", "messages chat talk to student inbox", 1],
  ["/lms", "SIS portal and help", "sis lms portal login password results down not working", 1],
  ["/profile/edit", "Edit my profile", "change my name photo picture phone department", 1],
  ["/profile", "Change my password", "change password account security log out", 1],
].map(([to, label, words, member]) => ({ to, label, words, member }));

export default function Command({ open, onClose }) {
  const nav = useNavigate(), { user } = useStore();
  const [text, setText] = useState(""), [at, setAt] = useState(0), [smart, setSmart] = useState([]), [ai, setAi] = useState(aiOn);
  const input = useRef(), list = useRef();
  const q = text.trim();
  const { data } = useLoad(open ? "/papers" : null);
  const courses = useMemo(() => toCourses(data?.papers ?? []), [data]);
  const actions = useMemo(() => ACTIONS.filter((a) => user || !a.member), [user]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    setText("");
    setSmart([]);
    input.current?.focus(); // at once, so the first letters are not lost
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; before?.focus?.({ preventScroll: true }); };
  }, [open]);

  const plain = useMemo(() => {
    if (!q) return actions.slice(0, 6).map((a) => ({ ...a, kind: "go" }));
    const a = actions.map((x) => [score(q, [[x.label, 0.9], ...x.words.split(" ").map((w) => [w, 0.6])]), x]).filter((r) => r[0] > 20).sort((m, n) => n[0] - m[0]).slice(0, 4).map((r) => ({ ...r[1], kind: "go" }));
    const c = courses.map((x) => [score(q, [[x.subject, 1], [x.code, 1]]), x]).filter((r) => r[0] > 0).sort((m, n) => n[0] - m[0]).slice(0, 5).map(([, x]) => ({ to: `/past-papers/${x.slug}`, label: x.subject, note: `${x.code}, ${plural(x.papers.length, "paper")}`, kind: "course" }));
    return fold(q).length < 3 ? [...c, ...a] : [...a.slice(0, 2), ...c, ...a.slice(2)];
  }, [q, actions, courses]);

  useEffect(() => {
    setSmart([]);
    if (!ai || !open || q.length < 4) return;
    let live = true;
    const wait = setTimeout(async () => {
      try {
        const [a, c] = await Promise.all([rank(q, actions, (x) => `${x.label}. ${x.words}`), rank(q, courses, (x) => x.subject)]);
        if (live) setSmart([...a.slice(0, 3).filter((r) => r.score > 0.38).map((r) => ({ ...r.item, kind: "ai" })), ...c.slice(0, 3).filter((r) => r.score > 0.42).map(({ item: x }) => ({ to: `/past-papers/${x.slug}`, label: x.subject, note: x.code, kind: "ai" }))]);
      } catch { /* the plain results stay */ }
    }, 300);
    return () => { live = false; clearTimeout(wait); };
  }, [q, ai, open, actions, courses]);

  const rows = useMemo(() => {
    const seen = new Set();
    const all = [...plain, ...smart].filter((r) => !seen.has(r.to + r.label) && seen.add(r.to + r.label));
    if (q) all.push({ to: `${user ? "/search" : "/past-papers"}?q=${encodeURIComponent(q)}`, label: `Search everything for “${q}”`, kind: "all" });
    return all;
  }, [plain, smart, q, user]);
  useEffect(() => setAt(0), [q]);
  const go = (r) => { if (!r) return; play("pop"); onClose(); nav(r.to); };
  function keys(e) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      play("key");
      const n = (at + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
      setAt(n);
      list.current?.children[n]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") go(rows[at]);
  }
  return (
    <AnimatePresence>
      {open && <div className="fixed inset-0 z-[1150] flex justify-center px-3 pt-[8dvh]" onKeyDown={keys}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60" onClick={onClose} />
        <motion.div role="dialog" aria-modal="true" aria-label="Search" initial={{ y: -40, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -24, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="relative flex h-fit max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.8rem] bg-card">
          <div className="flex items-center gap-3 px-5"><Search size={22} className="shrink-0 text-mute" />
            <input ref={input} value={text} onChange={(e) => { setText(e.target.value); play("key"); }} placeholder="What do you need?" className="h-16 w-full bg-transparent text-lg outline-none" role="combobox" aria-expanded="true" aria-controls="cmd" aria-activedescendant={`cmd-${at}`} aria-label="Search" autoComplete="off" />
            <button className="tag min-h-9 shrink-0" onClick={onClose}>Close</button>
          </div>
          <ul ref={list} id="cmd" role="listbox" className="overflow-y-auto border-t border-line p-2">
            {rows.map((r, i) => {
              const Icon = { course: BookOpen, ai: Sparkles, all: Search }[r.kind] ?? ArrowRight;
              return <li key={r.to + r.label} id={`cmd-${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={() => go(r)} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2 ${i === at ? "bg-soft" : ""}`}>
                <Icon size={18} className={r.kind === "ai" ? "shrink-0 text-pine" : "shrink-0 text-mute"} /><span className="font-semibold">{r.label}</span>{r.note && <span className="ml-auto shrink-0 text-sm text-mute">{r.note}</span>}</li>;
            })}
          </ul>
          <div className="border-t border-line p-4"><AiSwitch on={ai} onChange={setAi} text="Understand full sentences, like “I need a cheap room near campus”" /></div>
        </motion.div>
      </div>}
    </AnimatePresence>
  );
}
