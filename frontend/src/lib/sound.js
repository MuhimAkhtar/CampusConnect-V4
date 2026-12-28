/** Small sounds made in the browser, so there are no audio files to download. */
let ctx, on = localStorage.getItem("cc-sound") !== "off";
export const soundOn = () => on;
export function setSound(value) {
  on = value;
  localStorage.setItem("cc-sound", value ? "on" : "off");
  if (value) play("on");
}
// [frequency, start, length, volume, slides to, wave]
const SOUNDS = {
  tap: [[620, 0, 0.05, 0.05, 420, "triangle"]],
  pop: [[320, 0, 0.09, 0.09, 760, "sine"]],
  key: [[1150, 0, 0.018, 0.018, 900, "triangle"]],
  on: [[440, 0, 0.08, 0.08], [660, 0.07, 0.12, 0.08]],
  off: [[520, 0, 0.08, 0.07], [330, 0.07, 0.12, 0.07]],
  send: [[380, 0, 0.12, 0.08, 980, "sine"]],
  message: [[784, 0, 0.12, 0.09], [1047, 0.09, 0.22, 0.09]],
  win: [[523, 0, 0.12, 0.09], [659, 0.08, 0.12, 0.09], [784, 0.16, 0.12, 0.09], [1047, 0.24, 0.35, 0.1]],
  crunch: [[230, 0, 0.035, 0.05, 90, "square"], [310, 0.06, 0.03, 0.045, 120, "square"], [190, 0.13, 0.04, 0.05, 80, "square"], [660, 0.24, 0.1, 0.05, 880]],
  error: [[210, 0, 0.12, 0.09, 170, "triangle"], [170, 0.11, 0.18, 0.09, 130, "triangle"]],
};
export function play(name) {
  if (!on) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    for (const [f, at, len, vol, to, wave = "sine"] of SOUNDS[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = wave;
      o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len + 0.02);
    }
    if (name === "win") navigator.vibrate?.([12, 40, 18]);
    else if (name === "error") navigator.vibrate?.(35);
  } catch { /* no sound on this device */ }
}
// Every button and link taps, and only after a real click, as browsers require
addEventListener("click", (e) => {
  const el = e.target.closest?.("button, a, [role=button], summary, select");
  if (el && !el.disabled && !el.dataset.quiet) play("tap");
}, true);
