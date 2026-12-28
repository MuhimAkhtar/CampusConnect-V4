import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";

export const CUI = [33.6518, 73.1565];
const pin = (color, text) => L.divIcon({
  className: "", iconSize: [30, 38], iconAnchor: [15, 38],
  html: `<svg width="30" height="38" viewBox="0 0 30 38"><path d="M15 38C6 26 1 21 1 14a14 14 0 0 1 28 0c0 7-5 12-14 24Z" fill="${color}" stroke="#fff" stroke-width="2"/><text x="15" y="19" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="system-ui">${text}</text></svg>`,
});

/** points: [{ at:[lat,lng], text, color, name }]. With `route`, draws the road between the first two. */
export default function Map({ points, route, onRoute, className = "h-72" }) {
  const box = useRef(), map = useRef(), layer = useRef();
  const key = JSON.stringify(points);
  useEffect(() => {
    map.current = L.map(box.current, { scrollWheelZoom: false }).setView(CUI, 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);
  useEffect(() => {
    const group = layer.current, stop = new AbortController();
    group.clearLayers();
    points.forEach((p) => L.marker(p.at, { icon: pin(p.color ?? "#d13512", p.text ?? ""), title: p.name, alt: p.name })
      .bindPopup(Object.assign(document.createElement("b"), { textContent: p.name })).addTo(group));
    if (points.length > 1) map.current.fitBounds(points.map((p) => p.at), { padding: [45, 45], maxZoom: 15 });
    else if (points.length) map.current.setView(points[0].at, 14);
    if (route && points.length > 1) {
      const [a, b] = points.map((p) => `${p.at[1]},${p.at[0]}`);
      fetch(`https://router.project-osrm.org/route/v1/driving/${a};${b}?overview=full&geometries=geojson`, { signal: stop.signal })
        .then((r) => r.json())
        .then((d) => {
          const r = d.routes?.[0];
          if (!r || stop.signal.aborted) return;
          const line = L.geoJSON(r.geometry, { style: { color: "#d13512", weight: 5, opacity: 0.9 } }).addTo(group);
          map.current.fitBounds(line.getBounds(), { padding: [35, 35] });
          onRoute?.({ km: +(r.distance / 1000).toFixed(1), mins: Math.round(r.duration / 60) });
        }).catch(() => {});
    }
    return () => stop.abort();
  }, [key, route]);
  return <div ref={box} className={className} role="region" aria-label="Map" />;
}

export async function places(text, most = 5, signal) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=${most}&countrycodes=pk&viewbox=72.8,33.9,73.4,33.4`, { signal });
  return (await r.json()).map((p) => ({ name: p.display_name, at: [parseFloat(p.lat), parseFloat(p.lon)] }));
}
export function PlaceInput({ label, name, onPlace, placeholder }) {
  const [text, setText] = useState(""), [list, setList] = useState([]);
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current || text.trim().length < 3) { setList([]); return; }
    const stop = new AbortController();
    const wait = setTimeout(() => places(text, 5, stop.signal).then(setList).catch(() => {}), 700);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [text]);
  const choose = (p) => { typed.current = false; setText(p.name.split(",").slice(0, 3).join(",")); setList([]); onPlace?.(p); };
  return (
    <div className="relative">
      <label className="mb-1.5 block text-sm font-semibold" htmlFor={"p-" + name}>{label}</label>
      <input id={"p-" + name} name={name} className="input" required maxLength={300} autoComplete="off" value={text} placeholder={placeholder}
        onChange={(e) => { typed.current = true; setText(e.target.value); onPlace?.(null); }} onBlur={() => setTimeout(() => setList([]), 200)} onKeyDown={(e) => e.key === "Escape" && setList([])} />
      {!text && <button type="button" className="tag mt-2 min-h-9" onClick={() => choose({ name: "COMSATS University Islamabad", at: CUI })}>COMSATS campus</button>}
      {list.length > 0 && (
        <ul className="absolute inset-x-0 z-20 mt-1 overflow-hidden rounded-2xl bg-card shadow-lift">
          {list.map((p, i) => <li key={i}><button type="button" className="w-full px-4 py-3 text-left text-sm hover:bg-soft" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}>{p.name}</button></li>)}
        </ul>
      )}
    </div>
  );
}
