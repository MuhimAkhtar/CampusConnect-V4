import { motion, useScroll, useTransform } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { hourNow } from "../lib/format";

const NIGHT = ["#07111d", "#16324a", ["#1c3b50", "#142e40", "#0e2231", "#081722"]];
const SKIES = [ // hour, sky top, sky bottom, far to near ridges
  [0, ...NIGHT],
  [5, "#1d3557", "#e8927c", ["#6a6480", "#4a4a67", "#30384f", "#1b2738"]],
  [7, "#74b3d6", "#fbdcab", ["#9ab8bd", "#6f9a98", "#447a70", "#1f5a4e"]],
  [12, "#4aa3d8", "#cfeaf5", ["#a3c6cf", "#73a8a4", "#3f8270", "#17604d"]],
  [16.5, "#5a9fcb", "#fbe0a6", ["#b0b9b0", "#82a08d", "#4c7a63", "#1f5544"]],
  [18.3, "#3a3f78", "#ff8f5c", ["#a3657c", "#6d4a6c", "#433654", "#241f38"]],
  [20, "#0c1930", "#364a72", ["#2f4260", "#20304a", "#152237", "#0b1524"]],
  [24, ...NIGHT],
];
const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
export function skyAt(h) {
  const i = Math.max(0, SKIES.findIndex(([at], n) => h >= at && h < (SKIES[n + 1]?.[0] ?? 25)));
  const a = SKIES[i], b = SKIES[i + 1] ?? a, t = b === a ? 0 : (h - a[0]) / (b[0] - a[0]);
  return { top: mix(a[1], b[1], t), low: mix(a[2], b[2], t), hills: a[3].map((c, k) => mix(c, b[3][k], t)) };
}
// The same hills every time: sums of waves, not random numbers
const ridge = (base, tall, seed) => {
  let d = `M0 400 L0 ${base}`;
  for (let x = 0; x <= 1200; x += 24) d += ` L${x} ${(base - tall * (0.55 * Math.sin(x / 170 + seed) + 0.3 * Math.sin(x / 67 + seed * 2.3) + 0.15 * Math.sin(x / 29 + seed * 5))).toFixed(1)}`;
  return d + " L1200 400 Z";
};
const HILLS = [ridge(205, 52, 1.1), ridge(248, 40, 3.7), ridge(292, 32, 0.4), ridge(345, 20, 5.2)];
const STARS = Array.from({ length: 70 }, (_, i) => [(i * 397) % 1200, (i * 131) % 210, 0.5 + ((i * 7) % 10) / 9]);
const CLOUDS = [[60, 70, 1], [120, 46, 0.65]];

/** The Margalla Hills as they look in Islamabad at this hour. */
export default function Horizon({ className = "" }) {
  const [hour, setHour] = useState(hourNow);
  useEffect(() => { const t = setInterval(() => setHour(hourNow()), 60e3); return () => clearInterval(t); }, []);
  const sky = useMemo(() => skyAt(hour), [hour]);
  const night = hour < 5.6 || hour >= 18.9;
  const along = night ? ((hour - 18.9 + 24) % 24) / 10.7 : (hour - 5.6) / 13.3; // 0 is rising, 1 is setting
  const x = 120 + along * 960, y = 235 - Math.sin(along * Math.PI) * 185;
  const { scrollY } = useScroll();
  const far = useTransform(scrollY, [0, 600], [0, 70]), mid = useTransform(scrollY, [0, 600], [0, 45]), near = useTransform(scrollY, [0, 600], [0, 22]);
  return (
    <svg className={className} viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky.top} /><stop offset=".8" stopColor={sky.low} /></linearGradient>
        <radialGradient id="glow"><stop offset="0" stopColor={night ? "#dbe9ff" : "#fff3c9"} stopOpacity=".75" /><stop offset="1" stopColor={night ? "#dbe9ff" : "#ffd98a"} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#sky)" />
      {night && STARS.map(([sx, sy, r], i) => <circle key={i} cx={sx} cy={sy} r={r} fill="#fff" opacity=".8" style={i % 5 ? undefined : { animation: `blink ${3 + (i % 4)}s ease-in-out infinite` }} />)}
      <circle cx={x} cy={y} r={night ? 80 : 110} fill="url(#glow)" opacity={night ? 0.5 : 1} />
      {night ? <path transform={`translate(${x} ${y}) rotate(-24)`} d="M6 -21 A22 22 0 1 0 6 21 A17.500 17.500 0 1 1 6 -21 Z" fill="#f1f5ff" /> : <circle cx={x} cy={y} r="27" fill={hour > 17 ? "#ffd0a1" : "#fff6da"} />}
      {!night && CLOUDS.map(([sec, cy, s], i) => (
        <g key={i} style={{ animation: `drift ${sec}s linear infinite`, animationDelay: `${-sec * (0.35 + i * 0.3)}s` }}>
          <g transform={`translate(0 ${cy}) scale(${s})`} fill="#fff" opacity=".72"><ellipse cx="70" cy="22" rx="70" ry="14" /><ellipse cx="55" cy="12" rx="32" ry="16" /><ellipse cx="92" cy="14" rx="26" ry="12" /></g>
        </g>
      ))}
      <motion.path d={HILLS[0]} fill={sky.hills[0]} style={{ y: far }} />
      <motion.path d={HILLS[1]} fill={sky.hills[1]} style={{ y: mid }} />
      {/* Faisal Mosque at the foot of the hills */}
      <motion.g style={{ y: mid }}>
        <g transform="translate(838 226)" fill={sky.hills[3]}>
          <path d="M22 62 L60 14 L98 62 Z" />
          <path d="M8 62 L10 -10 L11.5 -22 L13 -10 L15 62 Z M32 62 L33.5 0 L34.5 -10 L35.5 0 L37 62 Z M83 62 L84.5 0 L85.5 -10 L86.5 0 L88 62 Z M105 62 L107 -10 L108.5 -22 L110 -10 L112 62 Z" />
        </g>
      </motion.g>
      <motion.path d={HILLS[2]} fill={sky.hills[2]} style={{ y: near }} />
      <path d={HILLS[3]} fill={sky.hills[3]} />
    </svg>
  );
}
