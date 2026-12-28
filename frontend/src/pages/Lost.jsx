import { MapPin, Plus, Share2, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { rank } from "../lib/ai";
import { api, forget, useLoad } from "../lib/api";
import { ago } from "../lib/format";
import { find } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { Grid, LostCard } from "../ui/cards";
import { Chips, Empty, Field, Form, Loaded, Page, PersonCard, Photos, Sure, party, useShare } from "../ui/kit";
import { PhotoHelp } from "./Market";

const words = (l) => `${l.title}. ${l.description}`.slice(0, 300);
export function LostFound() {
  const load = useLoad("/lost-found"), [text, setText] = useState(""), [type, setType] = useState(""), q = useDeferredValue(text);
  const list = useMemo(() => find((load.data?.items ?? []).filter((l) => !type || (type === "back" ? l.status === "resolved" : l.type === type && l.status !== "resolved")), q, (l) => [[l.title, 1], [l.location, 0.8], ...words(l).split(/\s+/).map((w) => [w, 0.5])]), [load.data, q, type]);
  return (
    <Page wide title="Lost and found" sub="Post it here. Someone has probably seen it." action={<Link to="/lost-found/post" className="btn btn-hot"><Plus size={18} />Report an item</Link>}>
      <div className="mb-7 grid gap-3"><input type="search" className="input !min-h-14" placeholder="Wallet, charger, library…" aria-label="Search lost and found" value={text} onChange={(e) => { setText(e.target.value); play("key"); }} /><Chips label="Show" value={type} onChange={setType} options={[["", "All"], ["Lost", "Lost"], ["Found", "Found"], ["back", "Returned"]]} /></div>
      <Loaded load={load}>{() => list.length ? <Grid><AnimatePresence mode="popLayout">{list.map((l, i) => <LostCard key={l.id} item={l} i={i} />)}</AnimatePresence></Grid> : <Empty title="Nothing on the board" to="/lost-found/post" action="Report an item" />}</Loaded>
    </Page>
  );
}
export function PostLost() {
  const nav = useNavigate(), [files, setFiles] = useState([]), [title, setTitle] = useState(""), [type, setType] = useState("Lost");
  return (
    <Page back={["/lost-found", "Lost and found"]} title="Report an item">
      <Form className="card in-card max-w-2xl p-6 md:p-8" to="/lost-found" extra={{ type }} files={files.length ? [["image", files]] : []} button="Post it" onDone={(r) => { forget(); party(); nav(`/lost-found/${r.id}`); }}>
        <div className="grid grid-cols-2 gap-3" role="group" aria-label="Type">{["Lost", "Found"].map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={`btn !min-h-16 ${type === t ? "btn-ink" : "btn-soft"}`}>I {t.toLowerCase()} it</button>)}</div>
        <Photos files={files} setFiles={setFiles} most={1} label="Photo" /><PhotoHelp file={files[0]} onSee={(s) => !title && setTitle(s.name[0].toUpperCase() + s.name.slice(1))} />
        <Field label="What is it?" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} placeholder="Black HP laptop charger" /><Field label="Where?" name="location" required maxLength={150} placeholder="Library, first floor" />
        <Field label="Details" name="description" as="textarea" rows="3" required maxLength={2000} placeholder="Colour, brand, marks, and when" hint={type === "Found" ? "Keep one detail secret, so you can check who the real owner is." : undefined} />
      </Form>
    </Page>
  );
}
export function LostItem() {
  const { id } = useParams(), load = useLoad(`/lost-found/${id}`), { user, toast, fail } = useStore(), nav = useNavigate(), share = useShare(), [hits, setHits] = useState(null), [busy, setBusy] = useState(false);
  async function match({ item, candidates }) {
    setBusy(true);
    try { setHits((await rank(words(item), candidates, words)).filter((r) => r.score > 0.35).slice(0, 4)); play("pop"); } catch { fail(new Error("The AI model could not load. Please try again.")); }
    setBusy(false);
  }
  return (
    <Page wide back={["/lost-found", "Lost and found"]}>
      <Loaded load={load}>{(data) => {
        const l = data.item, mine = l.poster.id === user.id, done = l.status === "resolved", other = l.type === "Lost" ? "found" : "lost";
        return (
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="grid min-w-0 content-start gap-5"><section className="card overflow-hidden">{l.image && <img src={l.image} alt={l.title} className="max-h-[30rem] w-full bg-soft object-contain" />}<div className="p-6 md:p-8"><p className={`font-semibold ${l.type === "Lost" ? "text-hot" : "text-pine"}`}>{l.type}{done && ", now returned"}</p><h1 className="mt-1 text-3xl">{l.title}</h1><p className="mt-4 flex items-center gap-2 font-semibold"><MapPin size={18} />{l.location}</p><p className="mt-4 whitespace-pre-line">{l.description}</p><p className="mt-4 text-sm text-mute">Posted {ago(l.created)}</p></div></section>
              {!done && data.candidates.length > 0 && <section className="card p-6"><h2 className="text-lg">Possible matches</h2><p className="mt-1 mb-4 text-mute">AI compares this with {other} items by meaning, so “charger” also finds “power adapter”.</p>
                {hits === null ? <button className="btn btn-ink" disabled={busy} onClick={() => match(data)}><Sparkles size={18} />{busy ? "Comparing…" : `Check ${data.candidates.length} ${other} items`}</button> : hits.length ? <motion.div className="[&_.card]:!bg-bg"><Grid cols="sm:grid-cols-2">{hits.map((h, i) => <LostCard key={h.item.id} item={h.item} i={i} note={h.score > 0.6 ? "very close" : "maybe"} />)}</Grid></motion.div> : <p className="font-semibold">Nothing close yet. Check again in a day or two.</p>}</section>}</div>
            <aside className="grid content-start gap-5 lg:sticky lg:top-24"><section className="card grid gap-3 p-6">
              {mine && !done && <Sure ask="Is it back with its owner?" yes="Yes, returned" className="btn btn-hot" onYes={async () => { await api(`/lost-found/${id}/resolve`, { method: "POST" }); forget(); party(); await load.reload(); }}>Mark as returned</Sure>}
              <button className="btn btn-soft" onClick={() => share(`${l.type}: ${l.title}`)}><Share2 size={18} />Share</button>{mine && <Sure ask="Delete this post?" yes="Delete" onYes={async () => { await api(`/lost-found/${id}`, { method: "DELETE" }); forget(); toast("Post deleted", "off"); nav("/lost-found"); }}>Delete post</Sure>}</section>
              <PersonCard person={l.poster} role={l.type === "Lost" ? "Lost by" : "Found by"} me={mine} /></aside>
          </div>);
      }}</Loaded>
    </Page>
  );
}
