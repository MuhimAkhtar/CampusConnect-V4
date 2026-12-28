import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, forget } from "./api";
import { play } from "./sound";

const Store = createContext();
export const useStore = () => useContext(Store);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined: not known yet, null: signed out
  const [unread, setUnread] = useState({ messages: 0, alerts: 0 });
  const [toasts, setToasts] = useState([]);
  const last = useRef(null);

  const toast = useCallback((text, kind = "win") => {
    play(kind);
    const id = Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const fail = useCallback((e) => toast(e.message, "error"), [toast]);

  const refresh = useCallback(async () => {
    try {
      const d = await api("/auth/me");
      setUser(d.user);
      setUnread(d.unread);
      const total = d.unread.messages;
      if (last.current !== null && total > last.current && !location.pathname.startsWith("/messages/")) play("message");
      last.current = total;
    } catch { setUser((u) => u ?? null); }
  }, []);
  const signedIn = useCallback((u) => { forget(); setUser(u); last.current = null; if (u) refresh(); }, [refresh]);

  useEffect(() => {
    refresh();
    const tick = setInterval(() => document.visibilityState === "visible" && last.current !== null && refresh(), 30000);
    const back = () => document.visibilityState === "visible" && refresh();
    const out = () => signedIn(null);
    document.addEventListener("visibilitychange", back);
    addEventListener("cc-logout", out);
    return () => { clearInterval(tick); document.removeEventListener("visibilitychange", back); removeEventListener("cc-logout", out); };
  }, [refresh, signedIn]);

  const value = useMemo(() => ({ user, unread, toast, fail, refresh, signedIn }), [user, unread, toast, fail, refresh, signedIn]);
  return (
    <Store.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-20 z-[1200] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ y: -30, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
              className={`rounded-2xl px-5 py-3 text-sm font-semibold shadow-lift ${t.kind === "error" ? "bg-hot text-on-hot" : "bg-ink text-bg"}`}>{t.text}</motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Store.Provider>
  );
}
