import { Bell, BedDouble, BookOpen, Calculator, CalendarDays, Car, GraduationCap, Home, LogOut, Menu, MessageCircle, MonitorSmartphone, Moon, Plus, Search, ShoppingBag, Sun, Upload, UserRound, Volume2, VolumeX, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Component, Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { api } from "./lib/api";
import { setSound, soundOn } from "./lib/sound";
import { useStore } from "./lib/store";
import { getTheme, setTheme } from "./lib/theme";
import Landing from "./pages/Landing";
import Command from "./ui/Command";
import { Avatar, Busy, Empty, Page } from "./ui/kit";

const from = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const papers = () => import("./pages/Papers"), rides = () => import("./pages/Rides"), homes = () => import("./pages/Hostels"), market = () => import("./pages/Market");
const events = () => import("./pages/Events"), lost = () => import("./pages/Lost"), chat = () => import("./pages/Messages"), calc = () => import("./pages/Calculators");
const account = () => import("./pages/Account"), auth = () => import("./pages/Auth"), hub = () => import("./pages/Hub"), info = () => import("./pages/Info");
const PUBLIC = [
  ["/past-papers", from(papers, "Papers")], ["/past-papers/:slug", from(papers, "Course")], ["/gpa-calculator", from(calc, "Gpa")], ["/merit-calculator", from(calc, "Merit")],
  ["/about", from(info, "About")], ["/contact", from(info, "Contact")], ["/privacy", from(info, "Privacy")],
];
const GUEST = [["/login", from(auth, "Login")], ["/register", from(auth, "Register")], ["/verify-otp", from(auth, "Verify")], ["/forgot-password", from(auth, "Forgot")], ["/reset-password", from(auth, "Reset")]];
const MEMBER = [
  ["/dashboard", from(hub, "Dashboard")], ["/search", from(hub, "SearchPage")], ["/lms", from(hub, "Sis")], ["/past-papers/upload", from(papers, "UploadPaper")],
  ["/rides", from(rides, "Rides")], ["/rides/post", from(rides, "PostRide")], ["/rides/:id", from(rides, "Ride")],
  ["/hostels", from(homes, "Hostels")], ["/hostels/post", from(homes, "PostHostel")], ["/hostels/:id", from(homes, "Hostel")],
  ["/marketplace", from(market, "Market")], ["/marketplace/post", from(market, "PostItem")], ["/marketplace/:id", from(market, "Item")],
  ["/events", from(events, "Events")], ["/events/post", from(events, "PostEvent")], ["/events/:id", from(events, "Event")],
  ["/lost-found", from(lost, "LostFound")], ["/lost-found/post", from(lost, "PostLost")], ["/lost-found/:id", from(lost, "LostItem")],
  ["/messages", from(chat, "Inbox")], ["/messages/:id", from(chat, "Chat")], ["/notifications", from(account, "Alerts")], ["/profile", from(account, "Profile")], ["/profile/edit", from(account, "EditProfile")],
];
export const PLACES = [
  ["/dashboard", "Home", Home, 1], ["/past-papers", "Past papers", BookOpen], ["/rides", "Rides", Car, 1], ["/hostels", "Hostels", BedDouble, 1], ["/marketplace", "Marketplace", ShoppingBag, 1],
  ["/events", "Events", CalendarDays, 1], ["/lost-found", "Lost & found", Search, 1], ["/gpa-calculator", "Calculators", Calculator], ["/lms", "SIS portal", GraduationCap, 1],
];
const POSTS = [["/past-papers/upload", "Share a past paper", Upload], ["/rides/post", "Offer a ride", Car], ["/marketplace/post", "Sell something", ShoppingBag], ["/hostels/post", "List a hostel", BedDouble], ["/events/post", "Announce an event", CalendarDays], ["/lost-found/post", "Report lost or found", Search]];

const Logo = () => (
  <Link to="/" className="flex min-h-11 items-center gap-2 font-show text-[.98rem] font-bold tracking-tight" aria-label="CampusConnect home">
    <img src="/static/logo.svg?v=2" width="36" height="36" alt="" />
    <span className="hidden sm:inline">CampusConnect</span>
  </Link>
);
const Dot = ({ n }) => <AnimatePresence>{n > 0 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-hot px-1 text-[.7rem] font-bold text-on-hot">{n > 99 ? "99+" : n}</motion.span>}</AnimatePresence>;
const round = "relative grid size-11 shrink-0 place-items-center rounded-full hover:bg-soft";

function ThemeButton() {
  const [mode, setMode] = useState(getTheme);
  const next = { auto: "light", light: "dark", dark: "auto" }[mode];
  const Icon = { auto: MonitorSmartphone, light: Sun, dark: Moon }[mode];
  return <button className={round} title={`Theme: ${mode}`} aria-label={`Theme is ${mode === "auto" ? "automatic, it follows the sun" : mode}. Change to ${next}`} onClick={() => { setTheme(next); setMode(next); }}><motion.span key={mode} initial={{ rotate: -80, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }}><Icon size={20} /></motion.span></button>;
}
function SoundButton() {
  const [on, setOn] = useState(soundOn);
  return <button className={round} data-quiet aria-pressed={on} aria-label="Sounds" title={on ? "Sounds on" : "Sounds off"} onClick={() => { setSound(!on); setOn(!on); }}>{on ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>;
}
export function useSignOut() {
  const { fail } = useStore();
  // A full page load also clears everything private from memory
  return async () => { try { await api("/auth/logout", { method: "POST" }); location.replace("/"); } catch (e) { fail(e); } };
}

/** A sheet from the bottom on phones, a panel on larger screens. */
function Sheet({ open, onClose, title, children }) {
  const box = useRef();
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement, key = (e) => e.key === "Escape" && onClose();
    box.current?.querySelector("a,button")?.focus({ preventScroll: true });
    addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", key); document.body.style.overflow = ""; before?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && <div className="fixed inset-0 z-[1100] flex items-end justify-center md:items-center">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60" onClick={onClose} />
        <motion.div ref={box} role="dialog" aria-modal="true" aria-label={title} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "110%" }} transition={{ type: "spring", stiffness: 340, damping: 34 }}
          drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }} onDragEnd={(_, i) => i.offset.y > 90 && onClose()}
          className="relative max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-bg p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:max-w-xl md:rounded-[2rem]">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-xl">{title}</h2><button className={round} aria-label="Close" onClick={onClose}><X /></button></div>
          {children}
        </motion.div>
      </div>}
    </AnimatePresence>
  );
}
const Tiles = ({ list, onGo }) => (
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{list.map(([to, label, Icon], i) => (
    <motion.li key={to} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}><Link to={to} onClick={onGo} className="card hop flex h-full min-h-24 flex-col justify-between gap-3 p-4 font-semibold"><Icon size={24} className="text-hot" />{label}</Link></motion.li>))}</ul>
);

function Shell({ children }) {
  const { user, unread } = useStore();
  const { pathname } = useLocation();
  const signOut = useSignOut();
  const [sheet, setSheet] = useState(null), [find, setFind] = useState(false), [solid, setSolid] = useState(false);
  const close = useRef(() => setSheet(null)).current, closeFind = useRef(() => setFind(false)).current;
  useEffect(() => {
    const scroll = () => setSolid(scrollY > 24);
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setFind((f) => !f); } };
    scroll();
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("keydown", key);
    return () => { removeEventListener("scroll", scroll); removeEventListener("keydown", key); };
  }, []);
  useEffect(() => { setSheet(null); setFind(false); }, [pathname]);
  const inChat = /^\/messages\/./.test(pathname), places = PLACES.filter((p) => user || !p[3]);
  const tab = ({ isActive }) => `relative grid min-h-14 flex-1 place-items-center content-center gap-0.5 text-[.72rem] font-semibold ${isActive ? "text-hot" : "text-mute"}`;
  return (<>
    <a href="#main" className="btn btn-ink fixed top-2 left-2 z-[1300] -translate-y-24 focus:translate-y-0">Skip to content</a>
    <header className={`fixed inset-x-0 top-0 z-[1000] transition-colors duration-300 ${inChat ? "max-md:hidden" : ""} ${solid ? "bg-bg/90 backdrop-blur-lg" : ""}`}>
      <div className="mx-auto flex h-[4.4rem] max-w-7xl items-center gap-1 px-4">
        <div className={solid ? "" : "rounded-2xl bg-bg/85 pr-3 pl-1"}><Logo /></div>
        <nav aria-label="Main" className="mx-auto hidden items-center rounded-full bg-card p-1 lg:flex">
          {places.slice(user ? 1 : 0, user ? 6 : 3).map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `relative rounded-full px-4 py-2 text-sm font-semibold ${isActive ? "text-bg" : "text-mute hover:text-ink"}`}>
              {({ isActive }) => <>{isActive && <motion.span layoutId="nav" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}<span className="relative">{label}</span></>}
            </NavLink>))}
          {!user && <NavLink to="/merit-calculator" className="rounded-full px-4 py-2 text-sm font-semibold text-mute hover:text-ink">Merit</NavLink>}
          {user && <button className="rounded-full px-4 py-2 text-sm font-semibold text-mute hover:text-ink" onClick={() => setSheet("menu")}>More</button>}
        </nav>
        <div className={`ml-auto flex items-center rounded-full lg:ml-0 ${solid ? "" : "bg-bg/85"}`}>
          <button className={round} aria-label="Search everything (Ctrl K)" title="Search (Ctrl K)" onClick={() => setFind(true)}><Search size={20} /></button>
          <span className="hidden sm:flex"><SoundButton /><ThemeButton /></span>
          {user ? <>
            <Link to="/messages" className={`${round} hidden md:grid`} aria-label={`Messages, ${unread.messages} unread`}><MessageCircle size={20} /><Dot n={unread.messages} /></Link>
            <Link to="/notifications" className={round} aria-label={`Alerts, ${unread.alerts} unread`}><Bell size={20} /><Dot n={unread.alerts} /></Link>
            <Link to="/profile" className="ml-1 grid size-11 place-items-center" aria-label="Your profile"><Avatar person={user} size={36} /></Link>
          </> : <>
            <button className={`${round} sm:hidden`} aria-label="Menu" onClick={() => setSheet("menu")}><Menu size={20} /></button>
            {user === null && !GUEST.some(([p]) => p === pathname) && <Link to="/login" className="btn btn-ink ml-1">Log in</Link>}
          </>}
        </div>
      </div>
    </header>

    {children}

    {user && !inChat && <>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-[1000] flex items-center border-t border-line bg-card px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
        <NavLink to="/dashboard" className={tab}><Home size={21} />Home</NavLink>
        <NavLink to="/past-papers" className={tab}><BookOpen size={21} />Papers</NavLink>
        <button aria-label="Post something" onClick={() => setSheet("post")} className="btn-hot mx-2 grid size-14 -translate-y-3 place-items-center rounded-[1.3rem] shadow-lift transition-transform active:scale-90"><Plus size={28} /></button>
        <NavLink to="/messages" className={tab}><span className="relative"><MessageCircle size={21} /><Dot n={unread.messages} /></span>Chats</NavLink>
        <button className={tab({})} onClick={() => setSheet("menu")}><Menu size={21} />Menu</button>
      </nav>
      <button onClick={() => setSheet("post")} className="btn btn-hot fixed right-7 bottom-7 z-[900] hidden shadow-lift md:inline-flex"><Plus size={20} />Post</button>
    </>}

    <Sheet open={sheet === "post"} onClose={close} title="What are you sharing?"><Tiles list={POSTS} onGo={close} /></Sheet>
    <Sheet open={sheet === "menu"} onClose={close} title="Menu">
      <Tiles list={places} onGo={close} />
      <div className="mt-4 flex items-center gap-1 sm:hidden"><SoundButton /><ThemeButton /><span className="text-sm text-mute">Sound and theme</span></div>
      {user ? <div className="mt-4 grid grid-cols-2 gap-3"><Link to="/profile" onClick={close} className="btn btn-soft"><UserRound size={18} />Profile</Link><button className="btn btn-soft" onClick={() => { close(); signOut(); }}><LogOut size={18} />Log out</button></div>
        : <div className="mt-4 grid grid-cols-2 gap-3"><Link to="/login" onClick={close} className="btn btn-soft">Log in</Link><Link to="/register" onClick={close} className="btn btn-hot">Join free</Link></div>}
      <nav aria-label="About the site" className="mt-3 flex flex-wrap gap-x-6 text-sm font-semibold text-mute">{[["/about", "About"], ["/contact", "Contact"], ["/privacy", "Privacy policy"]].map(([to, name]) => <Link key={to} to={to} onClick={close} className="flex min-h-11 items-center hover:text-ink">{name}</Link>)}</nav>
    </Sheet>
    <Command open={find} onClose={closeFind} />
  </>);
}

class Catch extends Component {
  state = {};
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(before) { if (before.at !== this.props.at && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return <Page><Empty title="This page tripped over">Please <button className="link" onClick={() => location.reload()}>load it again</button>. If the site was just updated, that fixes it.</Empty></Page>;
  }
}
const Wait = () => <Page><Busy /></Page>;
function Member({ children }) {
  const { user } = useStore(), at = useLocation();
  if (user === undefined) return <Wait />;
  return user ? children : <Navigate to="/login" replace state={{ to: at.pathname + at.search }} />;
}
function Guest({ children }) {
  const { user } = useStore(), { state } = useLocation();
  return user ? <Navigate to={state?.to || "/dashboard"} replace /> : children;
}

export default function App() {
  const at = useLocation(), { user } = useStore();
  useEffect(() => { scrollTo({ top: 0, behavior: "instant" }); }, [at.pathname]);
  return (
    <Shell>
      <Catch at={at.pathname}>
        <Suspense fallback={<Wait />}>
          <Routes location={at} key={at.pathname}>
            <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <Landing />} />
            {PUBLIC.map(([p, C]) => <Route key={p} path={p} element={<C />} />)}
            {GUEST.map(([p, C]) => <Route key={p} path={p} element={<Guest><C /></Guest>} />)}
            {MEMBER.map(([p, C]) => <Route key={p} path={p} element={<Member><C /></Member>} />)}
            <Route path="*" element={<Page title="Page not found"><Empty title="Nothing on this trail" to="/" action="Go home">The page may have moved, or the link has a mistake.</Empty></Page>} />
          </Routes>
        </Suspense>
      </Catch>
    </Shell>
  );
}
