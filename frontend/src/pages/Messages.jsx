import { ArrowLeft, Check, CheckCheck, SendHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, useLoad } from "../lib/api";
import { ago, longDay, time } from "../lib/format";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";
import { Avatar, Busy, Empty, Loaded, Page } from "../ui/kit";

export function Inbox() {
  const load = useLoad("/messages"), { unread } = useStore(), [text, setText] = useState(""), [found, setFound] = useState(null);
  useEffect(() => { load.reload(); }, [unread.messages]);
  useEffect(() => {
    if (text.trim().length < 2) return setFound(null);
    let live = true;
    const t = setTimeout(() => api(`/people?q=${encodeURIComponent(text.trim())}`).then((d) => live && setFound(d.people)).catch(() => {}), 250);
    return () => { live = false; clearTimeout(t); };
  }, [text]);
  return (
    <Page title="Chats">
      <input type="search" className="input mb-6 !min-h-14" placeholder="Find a student by name or roll number" aria-label="Find a student" value={text} onChange={(e) => setText(e.target.value)} />
      {found ? found.length ? <ul className="grid gap-2">{found.map((p) => <li key={p.id}><Link to={`/messages/${p.id}`} className="card hop flex items-center gap-4 p-4"><Avatar person={p} size={46} /><b>{p.name}</b></Link></li>)}</ul> : <p className="text-mute">No student found with that name.</p>
        : <Loaded load={load} busy={<Busy rows={4} tall="h-20" cols="" />}>{({ chats }) => chats.length ? <ul className="grid gap-2"><AnimatePresence>{chats.map((c) => (
          <motion.li layout key={c.user.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Link to={`/messages/${c.user.id}`} className="card hop flex items-center gap-4 p-4"><Avatar person={c.user} size={50} /><span className="min-w-0 flex-1"><b className="block truncate">{c.user.name}</b><span className={`block truncate ${c.unread ? "font-semibold" : "text-mute"}`}>{c.mine && "You: "}{c.text}</span></span><span className="shrink-0 text-right text-sm text-mute">{ago(c.at)}{c.unread > 0 && <span className="mt-1 ml-auto grid h-6 w-fit min-w-6 place-items-center rounded-full bg-hot px-1.5 text-xs font-bold text-on-hot">{c.unread}</span>}</span></Link></motion.li>))}</AnimatePresence></ul>
          : <Empty title="No chats yet">Search for a student above, or press Message on any post.</Empty>}</Loaded>}
    </Page>
  );
}

export function Chat() {
  const { id } = useParams(), { refresh, fail } = useStore();
  const [other, setOther] = useState(null), [list, setList] = useState([]), [seen, setSeen] = useState(null), [text, setText] = useState(""), [error, setError] = useState(null), [wait, setWait] = useState([]);
  const end = useRef(), box = useRef(), last = useRef(null), known = useRef(new Set()), first = useRef(true);
  const pull = useCallback(async () => {
    const d = await api(`/messages/${id}${last.current ? `?since=${encodeURIComponent(last.current)}` : ""}`);
    const fresh = d.messages.filter((m) => !known.current.has(m.id));
    fresh.forEach((m) => known.current.add(m.id));
    if (fresh.length) {
      last.current = fresh.at(-1).at;
      setList((l) => [...l, ...fresh]);
      if (!first.current && fresh.some((m) => !m.mine)) play("message");
      if (fresh.some((m) => !m.mine)) refresh();
    }
    first.current = false;
    setOther(d.user);
    setSeen(d.seen);
  }, [id, refresh]);
  useEffect(() => {
    let timer, stop = false;
    const loop = async () => {
      if (document.visibilityState === "visible") try { await pull(); setError(null); } catch (e) { if (e.status === 404 || first.current) setError(e); if (e.status === 404 || e.status === 401) return; }
      if (!stop) timer = setTimeout(loop, 4000);
    };
    loop();
    return () => { stop = true; clearTimeout(timer); };
  }, [pull]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: list.length > known.current.size - 1 && !first.current ? "smooth" : "instant" }); }, [list.length, wait.length]);
  useEffect(() => { if (other) document.title = `${other.name} - CampusConnect`; }, [other]);

  async function send(e) {
    e?.preventDefault();
    const t = text.trim();
    if (!t) return;
    const key = Math.random();
    setText("");
    setWait((w) => [...w, { key, text: t }]);
    play("send");
    box.current?.focus();
    try {
      const { message: m } = await api(`/messages/${id}`, { method: "POST", body: { text: t } });
      if (!known.current.has(m.id)) { known.current.add(m.id); setList((l) => [...l, m]); }
    } catch (x) { fail(x); setText((now) => now || t); }
    setWait((w) => w.filter((m) => m.key !== key));
  }
  if (error && !other) return <Page back={["/messages", "Chats"]}><Empty title="This chat did not open">{error.message}</Empty></Page>;
  let day = "";
  return (
    <main id="main" className="mx-auto flex h-[100dvh] max-w-3xl flex-col md:pt-20">
      <div className="z-10 flex items-center gap-3 border-b border-line bg-card px-3 py-2.5 md:rounded-t-[1.6rem] md:border-0"><Link to="/messages" aria-label="Back to chats" className="grid size-11 place-items-center rounded-full hover:bg-soft"><ArrowLeft /></Link><Avatar person={other} size={42} /><h1 className="truncate text-base">{other?.name ?? "Opening…"}</h1></div>
      <div className="flex-1 overflow-y-auto px-4 py-5 md:bg-card/50" aria-live="polite" aria-label="Messages">
        {other && !list.length && !wait.length && <p className="mt-16 text-center text-mute">Say salam to {other.name.split(" ")[0]}!</p>}
        {list.map((m, i) => {
          const d = longDay(m.at), head = d !== day, near = list[i + 1]?.mine === m.mine;
          day = d;
          const read = m.mine && (m.read || (seen && m.at <= seen));
          return <Fragment key={m.id}>{head && <p className="my-5 text-center text-sm font-semibold text-mute">{d}</p>}
            <motion.div initial={{ opacity: 0, scale: 0.85, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 420, damping: 28 }} style={{ originX: m.mine ? 1 : 0 }} className={`flex ${m.mine ? "justify-end" : ""} ${near ? "mb-1" : "mb-3"}`}>
              <div className={`max-w-[80%] rounded-[1.3rem] px-4 py-2.5 ${m.mine ? "rounded-br-md bg-ink text-bg" : "rounded-bl-md bg-soft"}`}><p className="whitespace-pre-wrap">{m.text}</p><p className="mt-0.5 flex items-center justify-end gap-1 text-xs opacity-80">{time(m.at)}{m.mine && (read ? <CheckCheck size={15} aria-label="Seen" className="text-sun" /> : <Check size={15} aria-label="Sent" />)}</p></div></motion.div></Fragment>;
        })}
        {wait.map((m) => <div key={m.key} className="mb-3 flex justify-end"><p className="max-w-[80%] rounded-[1.3rem] rounded-br-md bg-ink px-4 py-2.5 whitespace-pre-wrap text-bg opacity-60">{m.text}</p></div>)}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex items-end gap-2 bg-card p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
        <textarea ref={box} rows="1" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer:fine)").matches) send(e); }} placeholder="Message" aria-label="Message" className="input field-sizing-content max-h-36 resize-none !bg-bg" />
        <motion.button whileTap={{ scale: 0.85, rotate: -18 }} disabled={!text.trim()} data-quiet aria-label="Send" className="btn-hot grid size-12 shrink-0 place-items-center rounded-2xl disabled:opacity-50"><SendHorizontal size={21} /></motion.button>
      </form>
    </main>
  );
}
