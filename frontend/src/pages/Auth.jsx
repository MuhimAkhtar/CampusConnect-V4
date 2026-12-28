import { Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import Horizon from "../ui/Horizon";
import Library from "../ui/Library";
import { Field, Form, party } from "../ui/kit";

/** With `library`, the 3D library stands beside the form, or above it on a phone. */
function Frame({ title, sub, children, library, leaving }) {
  const card = useRef();
  useEffect(() => { document.title = `${title} - CampusConnect`; }, [title]);
  return (
    <main id="main" className={`relative grid min-h-[100dvh] px-4 ${library ? "content-end justify-items-center pt-[max(15rem,34svh)] pb-4 lg:content-center lg:justify-items-end lg:pt-24 lg:pr-[max(2rem,6vw)] lg:pb-10" : "place-items-center pt-24 pb-10"}`}><div className="fixed inset-0 overflow-hidden"><Horizon className="size-full" />{library && <Library ref={library} card={card} />}</div>
      <motion.div ref={card} inert={leaving} initial={{ y: 60, opacity: 0, scale: 0.96 }} animate={leaving ? { y: 0, opacity: 0, scale: 0.94 } : { y: 0, opacity: 1, scale: 1 }} transition={{ type: "spring", duration: 0.7, bounce: 0.25 }} className="relative w-full max-w-md rounded-[2rem] bg-bg p-7 shadow-lift md:p-9"><h1 className="text-2xl md:text-3xl">{title}</h1>{sub && <p className="mt-2 mb-6 text-mute">{sub}</p>}{children}</motion.div></main>
  );
}
export function Password({ label = "Password", name = "password", fresh, ...p }) {
  const [show, setShow] = useState(false), [v, setV] = useState("");
  const power = !v ? 0 : (v.length >= 8) + (v.length >= 12) + (/[a-z]/i.test(v) && /\d/.test(v)) + /[^a-z0-9]/i.test(v);
  return (
    <div className="relative"><Field label={label} name={name} type={show ? "text" : "password"} required minLength={fresh ? 8 : undefined} maxLength={128} autoComplete={fresh ? "new-password" : "current-password"} className="[&_input]:pr-12" value={v} onChange={(e) => setV(e.target.value)} {...p} />
      <button type="button" className="absolute top-[1.85rem] right-1.5 grid size-11 place-items-center text-mute" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
      {fresh && <div className="mt-2"><div className="flex gap-1" aria-hidden="true">{[1, 2, 3, 4].map((n) => <motion.span key={n} className="h-1.5 flex-1 rounded-full" animate={{ backgroundColor: n <= power ? (power < 2 ? "var(--hot)" : power < 4 ? "var(--sun)" : "var(--pine)") : "var(--line)" }} />)}</div><p className="mt-1 text-sm text-mute">{v ? ["Too short", "Weak", "Okay", "Good", "Strong"][v.length < 8 ? 0 : power] : "At least 8 characters"}</p></div>}</div>
  );
}
export function Login() {
  const { signedIn, toast } = useStore(), { state } = useLocation(), library = useRef(), [leaving, setLeaving] = useState(false);
  async function enter({ user }) { // through the library door, then to the campus
    setLeaving(true);
    await library.current?.enter();
    toast(`Hi, ${user.name.split(" ")[0]}!`);
    signedIn(user);
  }
  return (
    <Frame library={library} leaving={leaving} title="Welcome back" sub={state?.to ? "Log in to open that page." : "Your campus is waiting."}>
      <Form to="/auth/login" button="Log in" onDone={enter}><Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required placeholder="fa24-bse-000@isbstudent.comsats.edu.pk" /><Password /></Form>
      <p className="mt-5 flex flex-wrap justify-between gap-3"><Link className="link" to="/forgot-password">Forgot password?</Link><Link className="link" to="/register">Make an account</Link></p>
    </Frame>
  );
}
export function Register() {
  const nav = useNavigate();
  return (
    <Frame title="Join your campus" sub="Free, and it takes a minute.">
      <Form to="/auth/register" button="Send me a code" onDone={({ email }) => nav("/verify-otp", { state: { email } })}><Field label="Full name" name="name" autoComplete="name" required minLength={3} maxLength={60} /><Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required hint="COMSATS email or Gmail" /><Password fresh /></Form>
      <p className="mt-5">Have an account? <Link className="link" to="/login">Log in</Link></p>
    </Frame>
  );
}
/** Six boxes that act like one field, so pasting and phone autofill work. */
function Code({ onFull }) {
  const [v, setV] = useState(""), input = useRef();
  useEffect(() => input.current?.focus(), []);
  return (
    <div className="relative"><label htmlFor="code" className="mb-1.5 block text-sm font-semibold">Code from the email</label>
      <div className="flex gap-2" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <motion.span key={i} animate={{ scale: v[i] ? [1.18, 1] : 1 }} className={`grid h-14 flex-1 place-items-center rounded-2xl border-2 bg-card font-show text-xl font-bold ${i === v.length ? "border-hot" : "border-line"}`}>{v[i]}</motion.span>)}</div>
      <input ref={input} id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={v} className="absolute inset-x-0 bottom-0 h-14 cursor-text opacity-0" onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 6); setV(t); play("key"); if (t.length === 6 && onFull) setTimeout(() => e.target.form?.requestSubmit(), 60); }} /></div>
  );
}
function Resend() {
  const { toast, fail } = useStore(), [left, setLeft] = useState(45);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  return <p className="mt-5 text-mute">Nothing yet? Look in spam or junk, and use the newest code. {left > 0 ? `New code in ${left}s.` : <button className="link" onClick={async () => { try { await api("/auth/resend", { method: "POST" }); setLeft(45); toast("New code sent"); } catch (e) { fail(e); } }}>Send a new code</button>}</p>;
}
export function Verify() {
  const { state } = useLocation(), { signedIn, toast } = useStore();
  if (!state?.email) return <Navigate to="/register" replace />;
  return <Frame title="Check your email" sub={`We sent 6 digits to ${state.email}.`}><Form to="/auth/verify" button="Confirm" onDone={({ user }) => { party(); toast("Welcome to CampusConnect!"); signedIn(user); }}><Code onFull /></Form><Resend /></Frame>;
}
export function Forgot() {
  const nav = useNavigate();
  return <Frame title="Forgot your password?" sub="Write the email you signed up with. We will send a code to it."><Form to="/auth/forgot" button="Send code" onDone={({ email }) => nav("/reset-password", { state: { email } })}><Field label="Email" name="email" type="email" autoComplete="email" required /></Form><p className="mt-5"><Link className="link" to="/login">Back to log in</Link></p></Frame>;
}
export function Reset() {
  const { state } = useLocation(), { toast } = useStore(), nav = useNavigate();
  if (!state?.email) return <Navigate to="/forgot-password" replace />;
  return <Frame title="Set a new password" sub={`We sent 6 digits to ${state.email}. They work for 10 minutes.`}><Form to="/auth/reset" button="Save new password" onDone={() => { toast("Password changed. Please log in."); nav("/login"); }}><Code /><Password fresh label="New password" /></Form><Resend /></Frame>;
}
