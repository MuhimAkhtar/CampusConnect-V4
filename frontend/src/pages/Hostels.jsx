import { Heart, MapPin, Phone, Plus, Share2 } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, forget, useLoad } from "../lib/api";
import { rs } from "../lib/format";
import { find } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import Map, { CUI, PlaceInput, places } from "../ui/Map";
import { Grid, HostelCard } from "../ui/cards";
import { Chips, Empty, Field, Form, Gallery, Loaded, Page, PersonCard, Photos, Pick, Reviews, Sure, party, useShare } from "../ui/kit";

const EXTRAS = ["WiFi", "AC", "Laundry", "Gym", "Cafeteria", "Security", "Parking", "Generator", "Water Cooler", "Study Room"];
export function Hostels() {
  const load = useLoad("/hostels"), { fail } = useStore(), [params] = useSearchParams();
  const [text, setText] = useState(""), [who, setWho] = useState(params.get("saved") ? "saved" : ""), [sort, setSort] = useState("new"), q = useDeferredValue(text);
  const list = useMemo(() => {
    const some = (load.data?.hostels ?? []).filter((h) => !who || (who === "saved" ? h.saved : h.gender === who));
    const hit = find(some, q, (h) => [[h.name, 1], [h.location, 0.9], ...h.facilities.map((f) => [f, 0.7]), ...h.location.split(/[\s,]+/).map((w) => [w, 0.7])]);
    return sort === "new" ? hit : [...hit].sort((a, b) => (sort === "low" ? a.price - b.price : (b.rating ?? 0) - (a.rating ?? 0)));
  }, [load.data, q, who, sort]);
  async function save(h) {
    const set = (saved) => load.setData((d) => ({ hostels: d.hostels.map((x) => (x.id === h.id ? { ...x, saved } : x)) }));
    set(!h.saved);
    play(h.saved ? "off" : "pop");
    try { set((await api(`/hostels/${h.id}/save`, { method: "POST" })).saved); } catch (e) { set(h.saved); fail(e); }
  }
  return (
    <Page wide title="Hostels" sub="Rooms near campus, listed and reviewed by students." action={<Link to="/hostels/post" className="btn btn-hot"><Plus size={18} />List a hostel</Link>}>
      <div className="mb-7 grid gap-3"><input type="search" className="input !min-h-14" placeholder="Name, area, or something like AC" aria-label="Search hostels" value={text} onChange={(e) => { setText(e.target.value); play("key"); }} />
        <div className="flex flex-wrap gap-3"><Chips label="Show" value={who} onChange={setWho} options={[["", "All"], ["Male", "Male"], ["Female", "Female"], ["Any", "Mixed"], ["saved", "Saved"]]} />
          <select className="chip" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">Newest first</option><option value="low">Lowest rent</option><option value="best">Best rated</option></select></div></div>
      <Loaded load={load}>{() => list.length ? <Grid><AnimatePresence mode="popLayout">{list.map((h, i) => <HostelCard key={h.id} hostel={h} i={i} onSave={save} />)}</AnimatePresence></Grid> : <Empty title={who === "saved" ? "Nothing saved yet" : "No hostel matches"} to="/hostels/post" action="List a hostel">{who === "saved" && "Tap the heart on a hostel to keep it here."}</Empty>}</Loaded>
    </Page>
  );
}

export function PostHostel() {
  const nav = useNavigate(), [files, setFiles] = useState([]), [spot, setSpot] = useState(null), [has, setHas] = useState([]);
  return (
    <Page back={["/hostels", "Hostels"]} title="List a hostel">
      <Form className="card in-card p-6 md:p-8" to="/hostels" files={files.length ? [["images", files]] : []} extra={{ facilities: has.join(", ") }} button="List hostel" onDone={(r) => { forget(); party(); nav(`/hostels/${r.id}`); }}>
        <Field label="Hostel name" name="name" required maxLength={100} placeholder="Al-Rehman Boys Hostel" /><PlaceInput label="Location" name="location" onPlace={setSpot} placeholder="Koral Town, Islamabad" />
        {spot && <Map points={[{ at: spot.at, name: "The hostel", text: "H" }, { at: CUI, name: "COMSATS", text: "C", color: "#0c6350" }]} className="h-60" />}
        <div className="grid gap-5 sm:grid-cols-3"><Field label="Rent a month (Rs)" name="price" type="number" inputMode="numeric" min="0" max="500000" required /><Pick label="For" name="gender" options={[["Male", "Male only"], ["Female", "Female only"], ["Any", "Mixed"]]} /><Field label="Phone" name="contact" type="tel" required maxLength={40} placeholder="0300 1234567" hint="Students who are logged in can see it." /></div>
        <fieldset><legend className="mb-2 text-sm font-semibold">What it has</legend><div className="flex flex-wrap gap-2 [&_.chip:not([aria-pressed=true])]:bg-bg">{EXTRAS.map((f) => <button key={f} type="button" className="chip" aria-pressed={has.includes(f)} onClick={() => setHas(has.includes(f) ? has.filter((x) => x !== f) : [...has, f])}>{f}</button>)}</div></fieldset>
        <Photos files={files} setFiles={setFiles} />
      </Form>
    </Page>
  );
}

export function Hostel() {
  const { id } = useParams(), load = useLoad(`/hostels/${id}`), { user, toast, fail } = useStore(), nav = useNavigate(), share = useShare(), [spot, setSpot] = useState(null);
  const where = load.data?.hostel.location;
  useEffect(() => {
    if (!where) return;
    const stop = new AbortController(), parts = where.split(",").map((s) => s.trim());
    // A full address is often unknown to the map, so try its larger area next
    (async () => { for (const t of [...new Set([where, parts.slice(0, 2).join(", "), parts.slice(1).join(", ")])].filter((x) => x && !/^(islamabad|pakistan)$/i.test(x))) { const r = await places(t, 1, stop.signal).catch(() => []); if (stop.signal.aborted) return; if (r[0]) return setSpot(r[0].at); } })();
    return () => stop.abort();
  }, [where]);
  return (
    <Page wide back={["/hostels", "Hostels"]}>
      <Loaded load={load}>{({ hostel: h, reviews }) => {
        const mine = h.owner.id === user.id;
        return (
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="grid min-w-0 content-start gap-5"><div><Gallery images={h.images} name={h.name} /><h1 className="text-3xl md:text-4xl">{h.name}</h1><p className="mt-3 flex items-center gap-2 text-mute"><MapPin size={18} className="shrink-0" />{h.location}</p>
              <p className="mt-4 flex flex-wrap gap-2"><span className="tag !text-sm">{h.gender === "Any" ? "Mixed" : `${h.gender} only`}</span>{h.facilities.map((f) => <span key={f} className="tag !text-sm">{f}</span>)}</p></div>
              {spot && <div><Map className="h-80" points={[{ at: spot, name: h.name, text: "H" }, { at: CUI, name: "COMSATS University Islamabad", text: "C", color: "#0c6350" }]} route /><p className="mt-2 text-sm text-mute">The map is a guess from the address. Ask the owner for the exact place.</p></div>}
              <Reviews kind="HOSTEL" target={id} reviews={reviews} mine={mine} setReviews={(v) => load.setData((d) => ({ ...d, reviews: v }))} /></div>
            <aside className="grid content-start gap-5 lg:sticky lg:top-24">
              <section className="card p-6"><p className="font-show text-3xl font-bold">{rs(h.price)}</p><p className="text-mute">a month, {rs(h.price * 12)} a year</p>
                <div className="mt-5 grid gap-3">{h.contact && <a href={`tel:${h.contact.replace(/[^\d+]/g, "")}`} className="btn btn-hot"><Phone size={18} />{h.contact}</a>}
                  {!mine && <button className="btn btn-soft" aria-pressed={h.saved} data-quiet onClick={async () => { try { const { saved } = await api(`/hostels/${id}/save`, { method: "POST" }); play(saved ? "pop" : "off"); load.setData((d) => ({ ...d, hostel: { ...d.hostel, saved } })); } catch (e) { fail(e); } }}><Heart size={18} className={h.saved ? "fill-hot text-hot" : ""} />{h.saved ? "Saved" : "Save"}</button>}
                  <button className="btn btn-soft" onClick={() => share(h.name)}><Share2 size={18} />Share</button>
                  {mine && <Sure ask="Remove this hostel for good?" yes="Remove" onYes={async () => { await api(`/hostels/${id}`, { method: "DELETE" }); forget(); toast("Hostel removed", "off"); nav("/hostels"); }}>Remove listing</Sure>}</div></section>
              <PersonCard person={h.owner} role="Listed by" me={mine} />
            </aside>
          </div>);
      }}</Loaded>
    </Page>
  );
}
