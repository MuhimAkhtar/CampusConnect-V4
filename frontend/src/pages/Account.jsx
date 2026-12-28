import { Bell, Car, LogOut, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSignOut } from "../App";
import { api, forget, useLoad } from "../lib/api";
import { ago, date } from "../lib/format";
import { useStore } from "../lib/store";
import { EventCard, Grid, HostelCard, ItemCard, LostCard, PaperRow, RideCard } from "../ui/cards";
import { Avatar, Busy, Chips, Empty, Field, Form, Loaded, Page, Photos, Sure } from "../ui/kit";
import { Password } from "./Auth";

export function Alerts() {
  const load = useLoad("/alerts"), { refresh } = useStore(), here = Boolean(load.data);
  useEffect(() => { if (here) refresh(); }, [here, refresh]);
  return (
    <Page title="Alerts"><Loaded load={load} busy={<Busy rows={5} tall="h-20" cols="" />}>{({ alerts }) => alerts.length ? <ul className="grid gap-2">{alerts.map((a, i) => {
      const Icon = { message: MessageCircle, ride_request: Car }[a.kind] ?? Bell, Tag = a.link ? Link : "div";
      return <motion.li key={a.id} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}><Tag to={a.link || undefined} className={`card flex items-center gap-4 p-4 ${a.link ? "hop" : ""}`}><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${a.read ? "bg-soft" : "bg-hot text-on-hot"}`}><Icon size={20} /></span><span className="min-w-0 flex-1"><b className="block">{a.title}</b><span className="text-mute">{a.text}</span></span><span className="shrink-0 text-sm text-mute">{ago(a.at)}</span></Tag></motion.li>;
    })}</ul> : <Empty title="All quiet">Ride requests and messages will show up here.</Empty>}</Loaded></Page>
  );
}

export function Profile() {
  const load = useLoad("/profile"), { toast } = useStore(), out = useSignOut(), [tab, setTab] = useState("papers");
  return (
    <Page wide><Loaded load={load}>{(d) => {
      const u = d.user, about = [d.details.department, d.details.semester, d.details.roll_no, d.details.city].filter(Boolean);
      const tabs = [["papers", "Papers"], ["items", "For sale"], ["rides", "Rides"], ["hostels", "Hostels"], ["events", "Events"], ["lost", "Lost & found"]].map(([k, t]) => [k, `${t} ${d[k].length}`]);
      const cards = { papers: (p, i) => <PaperRow key={p.id} paper={p} i={i} action={<Sure ask={`Remove your ${p.subject} paper?`} yes="Remove" onYes={async () => { await api(`/papers/${p.id}`, { method: "DELETE" }); forget(); await load.reload(); toast("Paper removed", "off"); }}><Trash2 size={18} aria-label="Remove paper" /></Sure>} />, items: (m, i) => <ItemCard key={m.id} item={m} i={i} />, rides: (r, i) => <RideCard key={r.id} ride={r} i={i} />, hostels: (h, i) => <HostelCard key={h.id} hostel={h} i={i} />, events: (e, i) => <EventCard key={e.id} event={{ ...e, going: e.going ?? 0 }} i={i} />, lost: (l, i) => <LostCard key={l.id} item={l} i={i} /> };
      return <>
        <section className="card flex flex-wrap items-center gap-6 p-6 md:p-9"><Avatar person={u} size={92} /><div className="min-w-0 flex-1"><h1 className="text-2xl md:text-4xl">{u.name}</h1><p className="mt-1 text-mute">{u.email}</p>{about.length > 0 && <p className="mt-2 font-semibold">{about.join(", ")}</p>}{d.details.bio && <p className="mt-3 max-w-xl">{d.details.bio}</p>}<p className="mt-2 text-sm text-mute">Joined {date(u.joined)}</p></div>
          <div className="flex w-full gap-3 md:w-auto"><Link to="/profile/edit" className="btn btn-hot flex-1"><Pencil size={17} />Edit</Link><button className="btn btn-soft flex-1" onClick={out}><LogOut size={17} />Log out</button></div></section>
        <h2 className="mt-12 mb-4 text-xl">Your posts</h2><Chips label="Your posts" options={tabs} value={tab} onChange={setTab} />
        <div className="mt-5"><AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.16 }}>{d[tab].length ? <Grid cols={tab === "items" ? "grid-cols-2 md:grid-cols-4" : undefined}>{d[tab].map(cards[tab])}</Grid> : <Empty title="Nothing here yet" />}</motion.div></AnimatePresence></div>
        <section className="card in-card mt-12 max-w-md p-6"><details><summary className="font-semibold">Change password</summary><Form key={load.data.changed} className="mt-5" to="/auth/password" button="Change password" onDone={() => { toast("Password changed. Other devices are logged out."); load.setData((x) => ({ ...x, changed: Date.now() })); }}><Password label="Current password" name="current" /><Password fresh label="New password" /></Form></details></section>
      </>;
    }}</Loaded></Page>
  );
}

export function EditProfile() {
  const load = useLoad("/profile"), { signedIn, toast } = useStore(), nav = useNavigate(), [files, setFiles] = useState([]);
  return (
    <Page back={["/profile", "Profile"]} title="Edit profile"><Loaded load={load} busy={<Busy rows={1} tall="h-96" cols="" />}>{({ user, details: d }) => (
      <Form className="card in-card max-w-2xl p-6 md:p-8" to="/profile" files={files.length ? [["picture", files]] : []} button="Save" onDone={(r) => { forget(); signedIn(r.user); toast("Profile saved"); nav("/profile"); }}>
        <Photos files={files} setFiles={setFiles} most={1} label="Profile picture" /><Field label="Full name" name="name" defaultValue={user.name} required minLength={3} maxLength={60} autoComplete="name" />
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Department" name="department" defaultValue={d.department} maxLength={60} placeholder="Software Engineering" /><Field label="Semester" name="semester" defaultValue={d.semester} maxLength={20} placeholder="FA24" /><Field label="Roll number" name="roll_no" defaultValue={d.roll_no} maxLength={20} placeholder="FA24-BSE-000" /><Field label="City" name="city" defaultValue={d.city} maxLength={40} /><Field label="Phone" name="phone" type="tel" defaultValue={d.phone} maxLength={20} autoComplete="tel" hint="Only you can see this." /></div>
        <Field label="About you" name="bio" as="textarea" rows="3" defaultValue={d.bio} maxLength={400} />
      </Form>)}</Loaded></Page>
  );
}
