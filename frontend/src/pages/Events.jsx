import { CalendarPlus, ExternalLink, MapPin, Plus, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, forget, useLoad } from "../lib/api";
import { local, longDay, time, today } from "../lib/format";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { EventCard, Grid } from "../ui/cards";
import { Chips, Empty, Field, Form, Loaded, Page, PersonCard, Photos, Pick, Sure, party, useShare } from "../ui/kit";

const KINDS = ["Academic", "Social", "Sports", "Career", "Cultural", "Other"];
export function Events() {
  const [kind, setKind] = useState(""), [when, setWhen] = useState("next"), load = useLoad(`/events?when=${when}`);
  const list = (load.data?.events ?? []).filter((e) => !kind || e.category === kind);
  return (
    <Page wide title="Events" sub="Contests, talks, matches and society nights." action={<Link to="/events/post" className="btn btn-hot"><Plus size={18} />Announce one</Link>}>
      <div className="mb-7 flex flex-wrap gap-3"><Chips label="When" value={when} onChange={setWhen} options={[["next", "Coming up"], ["past", "Past"]]} /><Chips label="Category" value={kind} onChange={setKind} options={[["", "All"], ...KINDS]} /></div>
      <Loaded load={load}>{() => list.length ? <Grid><AnimatePresence mode="popLayout">{list.map((e, i) => <EventCard key={e.id} event={e} i={i} />)}</AnimatePresence></Grid> : <Empty title={when === "past" ? "No past events" : "Nothing planned yet"} to="/events/post" action="Announce an event" />}</Loaded>
    </Page>
  );
}
export function PostEvent() {
  const nav = useNavigate(), [files, setFiles] = useState([]);
  return (
    <Page back={["/events", "Events"]} title="Announce an event">
      <Form className="card in-card max-w-2xl p-6 md:p-8" to="/events" files={files.length ? [["image", files]] : []} button="Publish event" onDone={(r) => { forget(); party(); nav(`/events/${r.id}`); }}>
        <Field label="Event name" name="title" required maxLength={100} placeholder="Speed programming contest" /><Field label="About it" name="description" as="textarea" rows="4" required maxLength={3000} placeholder="Who is it for, what happens, how to join" />
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Date" name="date" type="date" min={today()} required /><Field label="Time (optional)" name="time" type="time" /><Field label="Place" name="venue" required maxLength={100} placeholder="Seminar hall" /><Pick label="Category" name="category" empty="Choose" options={KINDS} required /></div>
        <Field label="Registration link (optional)" name="link" type="url" maxLength={500} placeholder="https://forms.gle/…" /><Photos files={files} setFiles={setFiles} most={1} label="Poster" />
      </Form>
    </Page>
  );
}
/** A calendar file that Google, Apple and Outlook can all open. */
function calendar(e) {
  const clean = (t) => String(t).replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n"), d = e.date.replace(/-/g, "");
  const start = e.time ? `DTSTART;TZID=Asia/Karachi:${d}T${e.time.replace(":", "")}00\r\nDURATION:PT2H` : `DTSTART;VALUE=DATE:${d}`;
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CampusConnect//EN", "BEGIN:VTIMEZONE", "TZID:Asia/Karachi", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD", "END:VTIMEZONE", "BEGIN:VEVENT", `UID:${e.id}@cuiconnect.app`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, start, `SUMMARY:${clean(e.title)}`, `LOCATION:${clean(e.venue)}`, `DESCRIPTION:${clean(e.description)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  Object.assign(document.createElement("a"), { href: url, download: "event.ics" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Event() {
  const { id } = useParams(), load = useLoad(`/events/${id}`), { user, toast, fail } = useStore(), nav = useNavigate(), share = useShare();
  async function rsvp(choice) {
    const same = load.data.my_rsvp === choice;
    try { const r = await api(`/events/${id}/rsvp`, { method: "POST", body: { choice: same ? "none" : choice } }); load.setData((d) => ({ my_rsvp: r.my_rsvp, event: { ...d.event, going: r.going, interested: r.interested } })); if (r.my_rsvp === "going") party(); else play(same ? "off" : "pop"); } catch (e) { fail(e); }
  }
  return (
    <Page wide back={["/events", "Events"]}>
      <Loaded load={load}>{({ event: e, my_rsvp }) => {
        const mine = e.host.id === user.id;
        return (
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <section className="card min-w-0 overflow-hidden">{e.image && <img src={e.image} alt={`Poster for ${e.title}`} className="max-h-[34rem] w-full bg-soft object-contain" />}
              <div className="p-6 md:p-8"><p className="font-semibold text-pine">{longDay(local(e.date))}{e.time && `, ${time(local(`${e.date}T${e.time}`))}`}</p><h1 className="mt-2 text-3xl md:text-4xl">{e.title}</h1><p className="mt-4 flex items-center gap-2 font-semibold"><MapPin size={18} />{e.venue}</p><p className="mt-5 whitespace-pre-line">{e.description}</p>{e.link && <a href={e.link} target="_blank" rel="noopener noreferrer" className="btn btn-ink mt-6">Register<ExternalLink size={16} /></a>}</div></section>
            <aside className="grid content-start gap-5 lg:sticky lg:top-24">
              <section className="card p-6"><h2 className="mb-4 text-lg">Are you coming?</h2><div className="grid grid-cols-2 gap-3">{[["going", "Going"], ["interested", "Maybe"]].map(([k, t]) => <button key={k} data-quiet aria-pressed={my_rsvp === k} onClick={() => rsvp(k)} className={`btn flex-col !gap-0 !py-3 ${my_rsvp === k ? "btn-hot" : "btn-soft"}`}><motion.span key={e[k]} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-show text-xl font-bold">{e[k]}</motion.span>{t}</button>)}</div>
                <div className="mt-3 grid gap-3"><button className="btn btn-soft" onClick={() => calendar(e)}><CalendarPlus size={18} />Add to calendar</button><button className="btn btn-soft" onClick={() => share(e.title)}><Share2 size={18} />Share</button>{mine && <Sure ask="Delete this event for everyone?" yes="Delete" onYes={async () => { await api(`/events/${id}`, { method: "DELETE" }); forget(); toast("Event deleted", "off"); nav("/events"); }}>Delete event</Sure>}</div></section>
              <PersonCard person={e.host} role="Organiser" me={mine} />
            </aside>
          </div>);
      }}</Loaded>
    </Page>
  );
}
