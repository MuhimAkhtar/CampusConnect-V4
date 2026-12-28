import { ArrowRight, BookOpen, Calculator, Car, ExternalLink, RefreshCw, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useLoad } from "../lib/api";
import { hourNow, plural } from "../lib/format";
import { find, paperParts } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import Horizon from "../ui/Horizon";
import { EventCard, Grid, HostelCard, ItemCard, LostCard, PaperRow, RideCard } from "../ui/cards";
import { Busy, Empty, Loaded, Page } from "../ui/kit";
import { PaperSearch } from "./PaperSearch";

const greet = () => { const h = hourNow(); return h < 5 ? "Still awake" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Late night"; };
const Row = ({ title, to, children }) => <section className="mt-12"><div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-xl md:text-2xl">{title}</h2>{to && <Link to={to} className="inline-flex min-h-10 shrink-0 items-center gap-1 font-semibold">See all<ArrowRight size={17} /></Link>}</div>{children}</section>;

export function Dashboard() {
  const { user } = useStore(), load = useLoad("/dashboard"), nav = useNavigate();
  useEffect(() => { document.title = "Home - CampusConnect"; }, []);
  return (
    <main id="main" className="pb-32">
      <section className="relative px-4 pt-24 pb-8 md:pt-28"><div className="absolute inset-0 overflow-hidden"><Horizon className="size-full" /></div>
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative z-20 mx-auto max-w-3xl rounded-[2rem] bg-bg p-6 md:p-9"><h1 className="mb-5 text-2xl md:text-4xl">{greet()}, {user.name.split(" ")[0]}</h1><PaperSearch big onPick={(c) => nav(`/past-papers/${c.slug}`)} onSubmit={(q) => nav(`/search?q=${encodeURIComponent(q)}`)} />
          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm font-semibold">{[["/past-papers", "Papers", BookOpen], ["/rides", "Rides", Car], ["/marketplace", "Market", ShoppingBag], ["/gpa-calculator", "GPA", Calculator]].map(([to, t, Icon]) => <Link key={to} to={to} className="card hop grid place-items-center gap-1.5 px-1 py-4"><Icon size={23} className="text-hot" />{t}</Link>)}</div></motion.div></section>
      <div className="mx-auto max-w-7xl px-5"><Loaded load={load} busy={<div className="mt-12"><Busy /></div>}>{(d) => {
        const empty = !d.rides.length && !d.items.length && !d.hostels.length && !d.events.length;
        return <>
          {empty && <div className="mt-12"><Empty title="A quiet day on campus" to="/marketplace/post" action="Post something">Be the first to share a ride, a book or an event.</Empty></div>}
          {d.rides.length > 0 && <Row title="Leaving soon" to="/rides"><Grid cols="sm:grid-cols-2 xl:grid-cols-4">{d.rides.map((r, i) => <RideCard key={r.id} ride={r} i={i} />)}</Grid></Row>}
          {d.events.length > 0 && <Row title="Coming up" to="/events"><Grid>{d.events.map((e, i) => <EventCard key={e.id} event={e} i={i} />)}</Grid></Row>}
          {d.items.length > 0 && <Row title="Fresh in the market" to="/marketplace"><Grid cols="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">{d.items.map((m, i) => <ItemCard key={m.id} item={m} i={i} />)}</Grid></Row>}
          {d.hostels.length > 0 && <Row title="Hostels" to="/hostels"><Grid cols="sm:grid-cols-2 xl:grid-cols-4">{d.hostels.map((h, i) => <HostelCard key={h.id} hostel={h} i={i} />)}</Grid></Row>}
          {d.lost.length > 0 && <Row title="Have you seen these?" to="/lost-found"><Grid cols="sm:grid-cols-2">{d.lost.map((l, i) => <LostCard key={l.id} item={l} i={i} />)}</Grid></Row>}
        </>;
      }}</Loaded></div>
    </main>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams(), [text, setText] = useState(params.get("q") ?? ""), q = useDeferredValue(text.trim()), [ask, setAsk] = useState(q);
  useEffect(() => { const t = setTimeout(() => { setAsk(q); setParams(q ? { q } : {}, { replace: true }); }, 280); return () => clearTimeout(t); }, [q]);
  const load = useLoad(ask ? `/search?q=${encodeURIComponent(ask)}` : null), { data } = useLoad("/papers");
  const papers = useMemo(() => (q ? find(data?.papers ?? [], q, paperParts).slice(0, 6) : []), [q, data]);
  const d = ask ? load.data : null, total = papers.length + (d ? d.rides.length + d.hostels.length + d.items.length + d.events.length + d.lost.length : 0);
  return (
    <Page wide title="Search">
      <input type="search" autoFocus className="input !min-h-16 !rounded-[1.4rem] !text-lg" placeholder="Papers, rides, hostels, things, events" aria-label="Search everything" value={text} onChange={(e) => { setText(e.target.value); play("key"); }} />
      {q && <p className="mt-4 text-mute" role="status">{d || !ask ? plural(total, "result") : "Searching…"}</p>}
      {papers.length > 0 && <Row title="Past papers" to={`/past-papers?q=${encodeURIComponent(q)}`}><Grid>{papers.map((p, i) => <PaperRow key={p.id} paper={p} i={i} />)}</Grid></Row>}
      {d && <>
        {d.rides.length > 0 && <Row title="Rides"><Grid>{d.rides.map((r, i) => <RideCard key={r.id} ride={r} i={i} />)}</Grid></Row>}{d.hostels.length > 0 && <Row title="Hostels"><Grid>{d.hostels.map((h, i) => <HostelCard key={h.id} hostel={h} i={i} />)}</Grid></Row>}
        {d.items.length > 0 && <Row title="Marketplace"><Grid cols="grid-cols-2 md:grid-cols-4">{d.items.map((m, i) => <ItemCard key={m.id} item={m} i={i} />)}</Grid></Row>}{d.events.length > 0 && <Row title="Events"><Grid>{d.events.map((e, i) => <EventCard key={e.id} event={e} i={i} />)}</Grid></Row>}{d.lost.length > 0 && <Row title="Lost and found"><Grid>{d.lost.map((l, i) => <LostCard key={l.id} item={l} i={i} />)}</Grid></Row>}
        {total === 0 && <div className="mt-8"><Empty title={`Nothing for “${q}”`}>Try a shorter word.</Empty></div>}</>}
    </Page>
  );
}

const LINKS = [["SIS student portal", "https://sis.comsats.edu.pk"], ["COMSATS email", "https://mail.google.com"], ["Library", "https://library.comsats.edu.pk"], ["Official website", "https://www.comsats.edu.pk"]];
const HELP = [["Forgot your password?", "Use “Forgot Password” on the SIS login page, or ask your campus IT helpdesk."], ["Cannot log in?", "Your username is your student ID, for example FA21-BCS-001. The first password is sent to your COMSATS email."], ["SIS is slow?", "It gets busy when results come out. Try early morning or late at night."], ["It does not open?", "Check your internet, then try another browser or a private window."]];
export function Sis() {
  const { data, error, reload } = useLoad("/sis-status"), [spin, setSpin] = useState(0);
  return (
    <Page title="SIS portal" sub="Quick links to the COMSATS systems, and whether SIS is up right now." action={<a href={LINKS[0][1]} target="_blank" rel="noopener" className="btn btn-hot">Open SIS<ExternalLink size={17} /></a>}>
      <section className="card flex items-center gap-4 p-5" role="status"><span className={`size-4 shrink-0 rounded-full ${!data ? "bg-line" : data.online ? "bg-pine" : "bg-hot"}`} /><p className="font-semibold">{error ? "Could not check" : !data ? "Checking…" : data.online ? "SIS is online" : "SIS is not answering our server"}</p><button aria-label="Check again" className="ml-auto grid size-11 place-items-center rounded-full hover:bg-soft" onClick={() => { setSpin(spin + 1); reload(); }}><motion.span animate={{ rotate: spin * 360 }}><RefreshCw size={19} /></motion.span></button></section>
      <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">{LINKS.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noopener" className="card hop flex h-full min-h-28 flex-col justify-between p-5 font-semibold"><ExternalLink size={18} className="text-hot" />{t}</a></li>)}</ul>
      <h2 className="mt-12 mb-4 text-xl">Common problems</h2><div className="grid gap-3">{HELP.map(([q, a]) => <details key={q} className="card p-5"><summary className="font-semibold">{q}</summary><p className="mt-2 text-mute">{a}</p></details>)}</div><p className="mt-6">Still stuck? Email <a className="link" href="mailto:itsupport@comsats.edu.pk">itsupport@comsats.edu.pk</a></p>
    </Page>
  );
}
