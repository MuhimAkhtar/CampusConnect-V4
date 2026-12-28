const zone = "Asia/Karachi";
const fmt = (o) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...o });
const day = fmt({ day: "numeric", month: "short", year: "numeric" }), clock = fmt({ hour: "numeric", minute: "2-digit", hour12: true });
const rel = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export const rs = (n) => (Number(n) ? `Rs ${Number(n).toLocaleString("en-PK")}` : "Free");
export const date = (iso) => (iso ? day.format(new Date(iso)) : "");
export const time = (iso) => (iso ? clock.format(new Date(iso)) : "");
export const longDay = (iso) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
export function ago(iso) {
  if (!iso) return "";
  const s = (new Date(iso) - Date.now()) / 1000;
  for (const [unit, size] of [["day", 86400], ["hour", 3600], ["minute", 60]]) if (Math.abs(s) >= size) return Math.abs(s) > 7 * 86400 ? date(iso) : rel.format(Math.trunc(s / size), unit);
  return "just now";
}
/** Ride and event times are already Pakistan time, without a zone. */
export const local = (text) => (text ? new Date(text + (text.length <= 10 ? "T00:00" : "") + "+05:00").toISOString() : "");
export const short = (place) => String(place || "").split(",")[0];
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** Hour in Islamabad as a decimal, for the sky. */
export function hourNow() {
  const [h, m] = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
  return h + m / 60;
}
export const today = (add = 0) => new Date(Date.now() + 5 * 3600e3 + add * 86400e3).toISOString().slice(0, 10);
