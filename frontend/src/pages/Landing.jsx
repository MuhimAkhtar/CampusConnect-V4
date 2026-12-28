import { ArrowRight, BedDouble, Calculator, Car, Search, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLoad } from "../lib/api";
import { hourNow } from "../lib/format";
import Flight from "../ui/Flight";
import Horizon from "../ui/Horizon";
import { PaperSearch } from "./PaperSearch";

const FAQ = [
  ["Are the COMSATS past papers free?", "Yes. Every past paper on CampusConnect can be opened and downloaded for free, without an account."],
  ["Who can join CampusConnect?", "COMSATS students can sign up with a COMSATS email or a Gmail address. A code sent by email confirms the account."],
  ["How is the COMSATS GPA worked out?", "Quizzes count 15%, assignments 10%, the midterm 25% and the terminal exam 50%. The GPA calculator adds them up and gives the grade and grade points."],
];
const show = { initial: { opacity: 0, y: 34 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { type: "spring", stiffness: 160, damping: 24 } };
const clock = () => { const h = hourNow(); return `${Math.floor(h) % 12 || 12}:${String(Math.floor((h % 1) * 60 + 0.001)).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export default function Landing() {
  const nav = useNavigate(), { data: stats } = useLoad("/stats");
  const [now, setNow] = useState(clock);
  useEffect(() => { document.title = "CampusConnect: COMSATS Past Papers, Rides, Hostels & Student Hub"; const t = setInterval(() => setNow(clock()), 15e3); return () => clearInterval(t); }, []);
  return (
    <main id="main">
      <section className="relative flex min-h-[100svh] flex-col">
        <div className="absolute inset-0 overflow-hidden"><Horizon className="size-full" /></div>
        <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-28 pb-10 md:pt-36">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 140, damping: 20 }} className="rounded-[2rem] bg-bg p-6 md:p-11">
            <p className="mb-3 font-semibold text-mute">Islamabad, {now}</p>
            <h1 className="text-[2.1rem] leading-[1.08] md:text-6xl">Campus life, sorted.</h1>
            <p className="mt-4 max-w-lg text-lg text-mute">Past papers, rides, rooms and second-hand finds, shared by COMSATS students.</p>
            <div className="mt-7"><PaperSearch big onPick={(c) => nav(`/past-papers/${c.slug}`)} onSubmit={(q) => nav(`/past-papers?q=${encodeURIComponent(q)}`)} /></div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3"><Link to="/register" className="btn btn-hot">Join free<ArrowRight size={18} /></Link><Link to="/past-papers" className="link">All {stats?.papers || ""} past papers</Link></div>
          </motion.div>
        </div>
      </section>

      <Flight />

      <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <motion.h2 {...show} className="max-w-2xl text-3xl md:text-5xl">One account for the whole semester</motion.h2>
        <div className="mt-10 grid gap-4 md:grid-cols-6">
          <motion.div {...show} className="md:col-span-4"><Link to="/rides" className="hop flex h-full min-h-64 flex-col justify-between rounded-[2rem] bg-pine p-7 text-bg md:p-9"><Car size={36} /><div><h3 className="text-2xl md:text-3xl">Share the ride to campus</h3><p className="mt-2 max-w-md">See who is leaving when, ask for a seat, and split the fuel.</p></div></Link></motion.div>
          <motion.div {...show} className="md:col-span-2"><Link to="/gpa-calculator" className="hop flex h-full min-h-64 flex-col justify-between rounded-[2rem] bg-sun p-7 text-[#10202e]"><Calculator size={36} /><div><h3 className="text-2xl">Know your GPA</h3><p className="mt-2">And the marks you still need in the terminal.</p></div></Link></motion.div>
          <motion.div {...show} className="md:col-span-3"><Link to="/hostels" className="hop card flex h-full min-h-56 flex-col justify-between !rounded-[2rem] p-7"><BedDouble size={36} className="text-hot" /><div><h3 className="text-2xl">Find a hostel</h3><p className="mt-2 text-mute">Rent, photos, distance from campus and honest reviews.</p></div></Link></motion.div>
          <motion.div {...show} className="md:col-span-3"><Link to="/marketplace" className="hop card flex h-full min-h-56 flex-col justify-between !rounded-[2rem] p-7"><ShoppingBag size={36} className="text-hot" /><div><h3 className="text-2xl">Buy and sell on campus</h3><p className="mt-2 text-mute">Books, calculators, furniture. Meet at the cafeteria, done.</p></div></Link></motion.div>
        </div>
      </section>

      <section className="bg-ink py-20 text-bg md:py-28">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 md:items-center">
          <motion.div {...show}><h2 className="text-3xl md:text-5xl">Search that gets what you mean</h2><p className="mt-5 max-w-md text-lg opacity-85">Type one letter and papers appear. Turn on AI search and it understands topics too: ask for “sorting algorithms” and it finds the right course.</p><Link to="/past-papers" className="btn mt-7 bg-bg text-ink"><Search size={18} />Try it</Link></motion.div>
          <motion.div {...show} className="rounded-[2rem] bg-bg/10 p-7 md:p-9"><h3 className="text-xl">Your words stay with you</h3><p className="mt-3 opacity-85">The neural networks run inside your own browser. What you type and the photos you check are never sent to an AI company.</p></motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-20 md:py-28">
        <h2 className="mb-8 text-3xl md:text-4xl">Questions</h2>
        {FAQ.map(([q, a]) => <details key={q} className="group card mb-3 p-5"><summary className="flex min-h-8 list-none items-center justify-between gap-4 font-semibold">{q}<span className="text-2xl leading-none text-hot transition-transform group-open:rotate-45">+</span></summary><p className="mt-3 text-mute">{a}</p></details>)}
      </section>

      <footer className="relative overflow-hidden"><Horizon className="block h-44 w-full" />
        <div className="bg-ink text-bg"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 px-5 py-10"><p className="max-w-xs text-sm opacity-85">CampusConnect is made by students for students. It is not an official COMSATS website.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 font-semibold"><Link to="/past-papers">Past papers</Link><Link to="/gpa-calculator">GPA calculator</Link><Link to="/merit-calculator">Merit calculator</Link><Link to="/login">Log in</Link></nav></div></div>
      </footer>
    </main>
  );
}
