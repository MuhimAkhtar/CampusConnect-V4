import { Clock, Plus, Route as Road, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, forget, useLoad } from "../lib/api";
import { local, longDay, plural, rs, short, time, today } from "../lib/format";
import { find } from "../lib/search";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import Map, { PlaceInput } from "../ui/Map";
import { Grid, RideCard } from "../ui/cards";
import { Avatar, Chips, Empty, Field, Form, Loaded, Page, PersonCard, Pick, Reviews, Sure, party, useShare } from "../ui/kit";

const isCampus = (t) => /comsats|cui\b|campus|park road|chak shahzad/i.test(t);
export function Rides() {
  const load = useLoad("/rides"), [text, setText] = useState(""), [way, setWay] = useState(""), q = useDeferredValue(text);
  const list = useMemo(() => find((load.data?.rides ?? []).filter((r) => !way || (way === "free" ? !Number(r.price) : isCampus(way === "to" ? r.to : r.from))), q, (r) => [[r.from, 1], [r.to, 1], [r.driver.name, 0.7], ...`${r.from} ${r.to}`.split(/[\s,]+/).map((w) => [w, 0.8])]), [load.data, q, way]);
  return (
    <Page wide title="Rides" sub="Going the same way? Share the car and the fuel." action={<Link to="/rides/post" className="btn btn-hot"><Plus size={18} />Offer a ride</Link>}>
      <div className="mb-7 grid gap-3"><input type="search" className="input !min-h-14" placeholder="Where from, or where to?" aria-label="Search rides" value={text} onChange={(e) => { setText(e.target.value); play("key"); }} />
        <Chips label="Direction" value={way} onChange={setWay} options={[["", "All rides"], ["to", "To campus"], ["from", "From campus"], ["free", "Free"]]} /></div>
      <Loaded load={load}>{() => list.length ? <Grid><AnimatePresence mode="popLayout">{list.map((r, i) => <RideCard key={r.id} ride={r} i={i} />)}</AnimatePresence></Grid> : <Empty title={text || way ? "No ride matches" : "No rides right now"} to="/rides/post" action="Offer a ride">Driving to campus? Someone on your road needs a seat.</Empty>}</Loaded>
    </Page>
  );
}

export function PostRide() {
  const nav = useNavigate(), [a, setA] = useState(null), [b, setB] = useState(null), [road, setRoad] = useState(null);
  const points = [a && { at: a.at, name: "Pickup", text: "A", color: "#0c6350" }, b && { at: b.at, name: "Drop-off", text: "B" }].filter(Boolean);
  const both = a && b;
  return (
    <Page back={["/rides", "Rides"]} title="Offer a ride">
      <Form className="card in-card p-6 md:p-8" to="/rides" button="Post ride" onDone={(r) => { forget(); party(); nav(`/rides/${r.id}`); }}
        check={(d) => d.get("from").trim().toLowerCase() === d.get("to").trim().toLowerCase() && "Pickup and drop-off cannot be the same."}
        extra={{ pickup_lat: a?.at[0], pickup_lng: a?.at[1], dropoff_lat: b?.at[0], dropoff_lng: b?.at[1], km: both ? road?.km : null, mins: both ? road?.mins : null }}>
        <div className="grid gap-5 md:grid-cols-2"><PlaceInput label="Pickup" name="from" onPlace={setA} placeholder="Saddar, Rawalpindi" /><PlaceInput label="Drop-off" name="to" onPlace={setB} placeholder="F-10 Markaz" /></div>
        <Map points={points} route onRoute={setRoad} />
        {both && road && <p className="font-semibold">{road.km} km, about {road.mins} minutes</p>}
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4"><Field label="Date" name="date" type="date" min={today()} required /><Field label="Time" name="time" type="time" required /><Pick label="Free seats" name="seats" options={["1", "2", "3", "4", "5", "6"]} defaultValue="3" /><Field label="Price per seat (Rs)" name="price" type="number" inputMode="numeric" min="0" max="20000" defaultValue="0" required /></div>
      </Form>
    </Page>
  );
}

export function Ride() {
  const { id } = useParams(), load = useLoad(`/rides/${id}`), { user, toast, fail } = useStore(), nav = useNavigate(), share = useShare(), [busy, setBusy] = useState(false);
  const act = async (fn, text, kind) => { setBusy(true); try { await fn(); forget(); await load.reload(); if (text) toast(text, kind); } catch (e) { fail(e); } setBusy(false); };
  return (
    <Page wide back={["/rides", "Rides"]}>
      <Loaded load={load}>{({ ride: r, requests, my_request, reviews, open }) => {
        const mine = r.driver.id === user.id, points = r.pickup && r.dropoff ? [{ at: r.pickup, name: r.from, text: "A", color: "#0c6350" }, { at: r.dropoff, name: r.to, text: "B" }] : [];
        return (
          <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="grid content-start gap-5">
              <section className="card p-6 md:p-8"><h1 className="text-2xl md:text-4xl">{short(r.from)} <span className="text-hot">to</span> {short(r.to)}</h1>
                <p className="mt-3 text-mute">From {r.from}<br />To {r.to}</p>
                <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-semibold"><span className="flex items-center gap-2"><Clock size={18} />{r.leaves ? `${longDay(local(r.leaves))}, ${time(local(r.leaves))}` : r.time}</span>{r.km && <span className="flex items-center gap-2"><Road size={18} />{r.km} km, {r.mins} min</span>}</p></section>
              {points.length > 0 && <Map points={points} route className="h-80" />}
              {mine && <section className="card p-6"><h2 className="mb-4 text-lg">Seat requests</h2>
                {requests.length ? <ul className="grid gap-3">{requests.map((q) => <motion.li layout key={q.user.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-bg p-3"><Avatar person={q.user} /><b className="mr-auto">{q.user.name}</b>
                  {q.status === "pending" && open ? <><button className="btn btn-hot" disabled={busy} data-quiet onClick={() => act(() => api(`/rides/${id}/answer`, { method: "POST", body: { user_id: q.user.id, choice: "approved" } }), `${q.user.name} has a seat`)}>Accept</button><button className="btn btn-soft" disabled={busy} onClick={() => act(() => api(`/rides/${id}/answer`, { method: "POST", body: { user_id: q.user.id, choice: "rejected" } }), "Request declined", "off")}>Decline</button></>
                    : <span className="tag">{{ approved: "Accepted", rejected: "Declined", pending: "Waiting" }[q.status]}</span>}
                  <Link to={`/messages/${q.user.id}`} className="btn btn-soft">Chat</Link></motion.li>)}</ul> : <p className="text-mute">Nobody has asked yet. We will alert you.</p>}</section>}
              <Reviews kind="RIDE" target={id} reviews={reviews} mine={mine} setReviews={(v) => load.setData((d) => ({ ...d, reviews: v }))} />
            </div>
            <aside className="grid content-start gap-5 lg:sticky lg:top-24">
              <section className="card p-6"><p className="font-show text-3xl font-bold">{rs(r.price)}</p><p className="text-mute">{Number(r.price) ? "a seat, " : ""}{r.seats ? `${plural(r.seats, "seat")} left` : "no seats left"}</p>
                <div className="mt-5 grid gap-3">
                  {!open ? <p className="rounded-2xl bg-soft p-4 font-semibold">{r.status === "cancelled" ? "This ride was cancelled." : "This ride has already left."}</p>
                    : mine ? <Sure ask="Cancel this ride? Everyone who asked will be told." yes="Cancel ride" onYes={async () => { await api(`/rides/${id}`, { method: "DELETE" }); forget(); toast("Ride cancelled", "off"); nav("/rides"); }}>Cancel ride</Sure>
                      : !my_request ? <button className="btn btn-hot" disabled={busy || !r.seats} data-quiet onClick={() => act(async () => { await api(`/rides/${id}/request`, { method: "POST" }); party(); }, "Request sent to the driver", "send")}>Ask for a seat</button>
                        : <><p className={`rounded-2xl p-4 font-semibold ${my_request === "approved" ? "bg-pine text-bg" : "bg-soft"}`}>{{ pending: "Request sent. Waiting for the driver.", approved: "Your seat is confirmed!", rejected: "The driver could not take you this time." }[my_request]}</p>
                          {my_request !== "rejected" && <Sure ask="Give up your seat on this ride?" yes="Give it up" onYes={() => act(() => api(`/rides/${id}/request`, { method: "DELETE" }), "Request cancelled", "off")}>{my_request === "approved" ? "Give up my seat" : "Cancel request"}</Sure>}</>}
                  <button className="btn btn-soft" onClick={() => share(`Ride to ${short(r.to)}`)}><Share2 size={18} />Share</button>
                </div></section>
              <PersonCard person={r.driver} role="Driver" me={mine} />
            </aside>
          </div>);
      }}</Loaded>
    </Page>
  );
}
