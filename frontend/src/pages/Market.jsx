import { Plus, Share2, Sparkles } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { lookAt } from "../lib/ai";
import { api, forget, useLoad } from "../lib/api";
import { ago, rs } from "../lib/format";
import { find } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { Grid, ItemCard } from "../ui/cards";
import { Chips, Empty, Field, Form, Gallery, Loaded, Page, PersonCard, Photos, Pick, Sure, party, useShare } from "../ui/kit";

const KINDS = ["Books", "Gadgets", "Notes", "Furniture", "Clothing", "Other"], WEAR = ["Like New", "Good", "Fair", "Poor"];
const FOUR = "grid-cols-2 md:grid-cols-3 xl:grid-cols-4";
export function Market() {
  const load = useLoad("/items"), [params] = useSearchParams(), [text, setText] = useState(""), [kind, setKind] = useState(params.get("category") ?? ""), [sort, setSort] = useState("new"), q = useDeferredValue(text);
  const list = useMemo(() => {
    const hit = find((load.data?.items ?? []).filter((m) => !kind || m.category === kind), q, (m) => [[m.title, 1], [m.category, 0.7], ...m.description.split(/\s+/).slice(0, 60).map((w) => [w, 0.4])]);
    return sort === "new" ? hit : [...hit].sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price));
  }, [load.data, q, kind, sort]);
  return (
    <Page wide title="Marketplace" sub="Second-hand things from people you can meet on campus." action={<Link to="/marketplace/post" className="btn btn-hot"><Plus size={18} />Sell something</Link>}>
      <div className="mb-7 grid gap-3"><input type="search" className="input !min-h-14" placeholder="What are you looking for?" aria-label="Search items" value={text} onChange={(e) => { setText(e.target.value); play("key"); }} />
        <div className="flex flex-wrap gap-3"><Chips label="Category" value={kind} onChange={setKind} options={[["", "All"], ...KINDS]} /><select className="chip" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">Newest first</option><option value="low">Lowest price</option><option value="high">Highest price</option></select></div></div>
      <Loaded load={load}>{() => list.length ? <Grid cols={FOUR}><AnimatePresence mode="popLayout">{list.map((m, i) => <ItemCard key={m.id} item={m} i={i} />)}</AnimatePresence></Grid> : <Empty title="Nothing here yet" to="/marketplace/post" action="Sell something">Your old books may be exactly what someone needs.</Empty>}</Loaded>
    </Page>
  );
}

/** A small vision network names the thing in the first photo. The student can change everything it says. */
export function PhotoHelp({ file, onSee }) {
  const [state, setState] = useState(""), { fail } = useStore();
  if (!file) return null;
  async function look() {
    setState("busy");
    try {
      const seen = await lookAt(file);
      play("pop");
      setState(seen.sure > 0.15 || seen.category ? `Looks like: ${seen.name}. Please check it.` : "Not sure what this is. Please fill it in yourself.");
      if (seen.sure > 0.15 || seen.category) onSee(seen);
    } catch { setState(""); fail(new Error("The photo AI could not load. Please fill the form yourself.")); }
  }
  return <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn btn-soft" disabled={state === "busy"} onClick={look}><Sparkles size={18} />{state === "busy" ? "Looking…" : "Fill in from the photo"}</button><span className="text-sm text-mute" role="status">{state && state !== "busy" ? state : "AI on your device, about 15 MB once."}</span></div>;
}

export function PostItem() {
  const nav = useNavigate(), { data } = useLoad("/items"), [files, setFiles] = useState([]), [title, setTitle] = useState(""), [kind, setKind] = useState(""), [price, setPrice] = useState("");
  const same = (data?.items ?? []).filter((m) => m.category === kind && Number(m.price) > 0).map((m) => Number(m.price)).sort((a, b) => a - b);
  return (
    <Page back={["/marketplace", "Marketplace"]} title="Sell something">
      <Form className="card in-card max-w-2xl p-6 md:p-8" to="/items" files={files.length ? [["images", files]] : []} button="Put it up for sale" onDone={(r) => { forget(); party(); nav(`/marketplace/${r.id}`); }}>
        <Photos files={files} setFiles={setFiles} /><PhotoHelp file={files[0]} onSee={(s) => { if (!title) setTitle(s.name[0].toUpperCase() + s.name.slice(1)); if (s.category) setKind(s.category); }} />
        <Field label="Title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} placeholder="Calculus textbook, 10th edition" /><Field label="Description" name="description" as="textarea" rows="4" required maxLength={2000} placeholder="Age, faults, what comes with it" />
        <div className="grid gap-5 sm:grid-cols-3"><Pick label="Category" name="category" empty="Choose" options={KINDS} value={kind} onChange={(e) => setKind(e.target.value)} required /><Pick label="Condition" name="condition" empty="Choose" options={WEAR} required /><Field label="Price (Rs)" name="price" type="number" inputMode="numeric" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required hint="0 means free" /></div>
        {same.length > 2 && <p className="text-sm text-mute">{kind} here cost {rs(same[0])} to {rs(same.at(-1))}. The middle price is <button type="button" className="link" onClick={() => setPrice(String(same[same.length >> 1]))}>{rs(same[same.length >> 1])}</button>.</p>}
      </Form>
    </Page>
  );
}

export function Item() {
  const { id } = useParams(), load = useLoad(`/items/${id}`), { user, toast, fail } = useStore(), nav = useNavigate(), share = useShare(), [why, setWhy] = useState("Suspicious listing");
  return (
    <Page wide back={["/marketplace", "Marketplace"]}>
      <Loaded load={load}>{({ item: m, more }) => {
        const mine = m.seller.id === user.id, live = m.status === "available";
        return (<>
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="min-w-0"><Gallery images={m.images} name={m.title} /><section className="card p-6 md:p-8"><h1 className="text-2xl md:text-4xl">{m.title}</h1><p className="mt-3 flex flex-wrap gap-2"><span className="tag">{m.category}</span><span className="tag">{m.condition}</span>{!live && <span className="tag !bg-hot !text-on-hot">{m.status === "sold" ? "Sold" : "Hidden, being checked"}</span>}</p><p className="mt-5 whitespace-pre-line">{m.description}</p><p className="mt-5 text-sm text-mute">Posted {ago(m.created)}</p></section></div>
            <aside className="grid content-start gap-5 lg:sticky lg:top-24">
              <section className="card p-6"><p className="font-show text-3xl font-bold">{rs(m.price)}</p><p className="mt-1 text-sm text-mute">Meet on campus, look at it first, then pay.</p><div className="mt-5 grid gap-3">
                {mine && live && <Sure ask="Mark this as sold? It leaves the marketplace." yes="Sold" className="btn btn-hot" onYes={async () => { await api(`/items/${id}/sold`, { method: "POST" }); forget(); party(); toast("Nice sale!"); nav("/marketplace"); }}>Mark as sold</Sure>}
                <button className="btn btn-soft" onClick={() => share(m.title)}><Share2 size={18} />Share</button></div></section>
              <PersonCard person={m.seller} role="Seller" me={mine} />
              {!mine && <details className="card in-card p-6"><summary className="font-semibold">Something wrong?</summary><form className="mt-4 grid gap-3" onSubmit={async (e) => { e.preventDefault(); try { await api(`/items/${id}/report`, { method: "POST", body: { reason: why } }); toast("Thanks. We will check it."); } catch (x) { fail(x); } }}>
                <select className="input" aria-label="Reason" value={why} onChange={(e) => setWhy(e.target.value)}>{["Suspicious listing", "Wrong price", "Item already sold", "Spam", "Fake item", "Other"].map((o) => <option key={o}>{o}</option>)}</select><button className="btn btn-soft" data-quiet>Report item</button></form></details>}
            </aside>
          </div>
          {more.length > 0 && <section className="mt-12"><h2 className="mb-4 text-xl">More {m.category.toLowerCase()}</h2><Grid cols={FOUR}>{more.map((x, i) => <ItemCard key={x.id} item={x} i={i} />)}</Grid></section>}
        </>);
      }}</Loaded>
    </Page>
  );
}
