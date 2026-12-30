import { BedDouble, CalendarDays, Heart, MapPin, Package, Users } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { ago, date, local, longDay, plural, rs, short, time } from "../lib/format";
import { Avatar } from "./kit";

const Pop = ({ i = 0, children }) => (
  <motion.li layout="position" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ type: "spring", stiffness: 300, damping: 30, delay: Math.min(i, 8) * 0.035 }}>{children}</motion.li>
);
export const Grid = ({ children, cols = "sm:grid-cols-2 lg:grid-cols-3" }) => <ul className={`grid gap-4 ${cols}`}>{children}</ul>;
const Pic = ({ src, icon: Icon, className = "h-44" }) => (src
  ? <img src={src} alt="" loading="lazy" className={`w-full object-cover ${className}`} />
  : <div className={`grid w-full place-items-center bg-soft text-mute ${className}`}><Icon size={38} strokeWidth={1.4} /></div>);

export const RideCard = ({ ride: r, i }) => (
  <Pop i={i}>
    <Link to={`/rides/${r.id}`} className="ticket hop card grid h-full" style={{ gridTemplateRows: "68% 32%", minHeight: "15rem" }}>
      <div className="p-5">
        <p className="flex justify-between gap-2 text-sm font-semibold text-mute"><span>{r.leaves ? longDay(local(r.leaves)) : "Date not set"}</span><span className="shrink-0 text-ink">{r.leaves ? time(local(r.leaves)) : r.time}</span></p>
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 font-show leading-snug font-semibold">
          <span className="mt-1.5 size-2.5 rounded-full border-[3px] border-pine" /><span className="line-clamp-1">{short(r.from)}</span>
          <span className="mx-auto my-1 h-5 border-l-2 border-dotted border-mute" /><span />
          <span className="mt-1.5 size-2.5 rounded-full bg-hot" /><span className="line-clamp-1">{short(r.to)}</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-line px-5">
        <span className="flex min-w-0 items-center gap-2 text-sm"><Avatar person={r.driver} size={30} /><span className="truncate">{r.driver.name}</span></span>
        <span className="shrink-0 text-right leading-tight"><b>{rs(r.price)}</b><br /><span className="text-sm text-mute">{r.seats ? `${plural(r.seats, "seat")} left` : "Full"}</span></span>
      </div>
    </Link>
  </Pop>
);

export const HostelCard = ({ hostel: h, i, onSave }) => (
  <Pop i={i}>
    <div className="hop card relative h-full overflow-hidden">
      <Link to={`/hostels/${h.id}`} className="block h-full">
        <Pic src={h.images[0]} icon={BedDouble} />
        <div className="p-5">
          <h3 className="text-base">{h.name}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-mute"><MapPin size={14} className="shrink-0" /><span className="truncate">{h.location}</span></p>
          <p className="mt-3 flex flex-wrap gap-1.5"><span className="tag">{h.gender === "Any" ? "Mixed" : `${h.gender} only`}</span>{h.facilities.slice(0, 2).map((f) => <span key={f} className="tag">{f}</span>)}</p>
          <p className="mt-4 flex items-baseline justify-between"><b className="font-show">{rs(h.price)}<span className="font-sans text-sm font-normal text-mute"> a month</span></b>{h.rating && <span className="text-sm font-semibold">★ {h.rating}</span>}</p>
        </div>
      </Link>
      {onSave && (
        <button aria-label={h.saved ? `Remove ${h.name} from saved` : `Save ${h.name}`} aria-pressed={h.saved} data-quiet onClick={() => onSave(h)} className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-card shadow-lift">
          <motion.span animate={{ scale: h.saved ? [1, 1.5, 1] : 1 }}><Heart size={20} className={h.saved ? "fill-hot text-hot" : ""} /></motion.span>
        </button>
      )}
    </div>
  </Pop>
);

export const ItemCard = ({ item: m, i }) => (
  <Pop i={i}>
    <Link to={`/marketplace/${m.id}`} className="hop card block h-full overflow-hidden">
      <Pic src={m.images[0]} icon={Package} className="h-36 md:h-48" />
      <div className="p-4">
        <h3 className="line-clamp-2 font-sans text-[.98rem] font-semibold tracking-normal">{m.title}</h3>
        <p className="mt-1.5 font-show font-semibold">{rs(m.price)}</p>
        <p className="mt-1.5 text-sm text-mute">{m.condition} · {ago(m.created)}</p>
      </div>
    </Link>
  </Pop>
);

export const EventCard = ({ event: e, i }) => {
  const [, m, d] = (e.date || "--").split("-");
  return (
    <Pop i={i}>
      <Link to={`/events/${e.id}`} className="hop card flex h-full flex-col overflow-hidden">
        {e.image && <Pic src={e.image} icon={CalendarDays} />}
        <div className="flex flex-1 gap-4 p-5">
          <div className="grid h-fit shrink-0 place-items-center rounded-2xl bg-pine px-3.5 py-2.5 text-bg"><span className="font-show text-xl leading-none font-bold">{+d || "?"}</span><span className="text-xs font-semibold">{m ? new Date(2000, m - 1).toLocaleString("en", { month: "short" }) : ""}</span></div>
          <div className="min-w-0">
            <h3 className="text-base">{e.title}</h3>
            <p className="mt-1.5 text-sm text-mute">{e.venue}{e.time && `, ${time(local(`${e.date}T${e.time}`))}`}</p>
            <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold"><Users size={15} />{e.going} going</p>
          </div>
        </div>
      </Link>
    </Pop>
  );
};

export const LostCard = ({ item: l, i, note }) => {
  const lost = l.type === "Lost";
  return (
    <Pop i={i}>
      <Link to={`/lost-found/${l.id}`} className="hop card flex h-full gap-4 p-4">
        {l.image ? <img src={l.image} alt="" loading="lazy" className="size-20 shrink-0 rounded-2xl object-cover" /> : <span className={`grid size-20 shrink-0 place-items-center rounded-2xl text-2xl font-bold ${lost ? "bg-hot/15 text-hot" : "bg-pine/15 text-pine"}`}>{lost ? "?" : "!"}</span>}
        <div className="min-w-0">
          <p className="text-sm font-semibold"><span className={lost ? "text-hot" : "text-pine"}>{l.type}</span>{l.status === "resolved" && " · Returned"}{note && <span className="text-pine"> · {note}</span>}</p>
          <h3 className="mt-0.5 line-clamp-2 font-sans text-base font-semibold tracking-normal">{l.title}</h3>
          <p className="mt-1 truncate text-sm text-mute">{l.location} · {ago(l.created)}</p>
        </div>
      </Link>
    </Pop>
  );
};

export const PaperRow = ({ paper: p, i, action }) => (
  <Pop i={i}>
    <div className="hop card flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="font-show text-sm font-semibold text-mute">{p.code}</span>
        <span className={`rounded-full px-3 py-0.5 text-[.82rem] font-semibold ${p.type === "Final" ? "bg-ink text-bg" : p.type === "Mid" ? "bg-sun text-[#10202e]" : "bg-soft"}`}>{p.type === "Mid" ? "Midterm" : p.type}</span>
      </div>
      <h3 className="mt-2.5 text-base">{p.subject}</h3>
      <p className="mt-1.5 text-sm text-mute">{[p.year, p.semester, p.campus && `${p.campus} campus`, p.teacher].filter(Boolean).join(" · ")}</p>
      {p.by && <p className="mt-1 text-sm text-mute">Shared by {p.by}{p.at && `, ${date(p.at)}`}</p>}
      <div className="mt-auto flex gap-2 pt-4">{p.file ? <a href={p.file} target="_blank" rel="noopener" className="btn btn-soft flex-1">Open PDF</a> : <span className="flex-1 text-sm text-mute">No file</span>}{action}</div>
    </div>
  </Pop>
);
