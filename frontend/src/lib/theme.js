import { hourNow } from "./format";

/** auto follows the sun in Islamabad: light by day, dark by night. */
export const getTheme = () => localStorage.getItem("cc-theme-mode") || "auto";
export const isDark = () => document.documentElement.dataset.theme === "dark";
export function applyTheme() {
  const mode = getTheme(), h = hourNow();
  document.documentElement.dataset.theme = mode === "auto" ? (h < 6 || h >= 18.5 ? "dark" : "light") : mode;
  dispatchEvent(new Event("cc-theme"));
}
export function setTheme(mode) { localStorage.setItem("cc-theme-mode", mode); applyTheme(); }
export function startTheme() { applyTheme(); setInterval(applyTheme, 5 * 60e3); }
