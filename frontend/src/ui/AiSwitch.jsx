import { motion } from "motion/react";
import { useState } from "react";
import { embed, setAi, useAiProgress } from "../lib/ai";
import { play } from "../lib/sound";
import { useStore } from "../lib/store";

/** Turns the language model on. It is a 23 MB download, so the student decides. The browser keeps it afterwards. */
export function AiSwitch({ on, onChange, text }) {
  const { toast } = useStore(), progress = useAiProgress();
  const [busy, setBusy] = useState(false);
  async function flip() {
    if (on) { play("off"); setAi(false); return onChange(false); }
    play("on");
    setBusy(true);
    try { await embed(["hello"]); setAi(true); onChange(true); play("win"); } catch { toast("The AI model could not load. Normal search still works.", "error"); }
    setBusy(false);
  }
  return (
    <button type="button" role="switch" aria-checked={on} data-quiet disabled={busy} onClick={flip} className="flex w-full items-center gap-4 text-left">
      <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${on ? "justify-end bg-pine" : "bg-line"}`}><motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className="size-6 rounded-full bg-card" /></span>
      <span className="min-w-0 flex-1"><b className="block">AI search</b>
        <span className="text-sm text-mute">{busy ? `Getting the model${progress ? `, ${Math.round(progress * 100)}%` : "…"}` : text}{!on && !busy && " (23 MB, once)"}</span>
        {busy && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-soft"><motion.span className="block h-full bg-pine" animate={{ width: `${(progress ?? 0.02) * 100}%` }} /></span>}
      </span>
    </button>
  );
}
