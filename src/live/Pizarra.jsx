/* Pizarra rápida: fichas que se arrastran y trazo a dedo. Vive en su propio
 * estado: no toca el reloj ni los minutos, y al cerrarla no queda nada. */
import { useEffect, useRef, useState } from "react";
import { Eraser, Undo2 } from "lucide-react";
import { T, alpha } from "../theme/theme.js";
import { Button, Overlay } from "../ui/kit.jsx";
import { fmtClock } from "../domain/match.js";
import { downloadBlob } from "../lib/files.js";

/* Cuenta atrás del tiempo muerto: se pinta sola, sin volver a pintar el partido. */
export function CuentaAtras({ hasta, style }) {
  const [, pinta] = useState(0);
  useEffect(() => { const id = setInterval(() => pinta((n) => n + 1), 250); return () => clearInterval(id); }, []);
  const s = Math.ceil((hasta - Date.now()) / 1000);
  return <strong className="display" role="timer" style={{ fontSize: 26, color: s <= 10 ? T.warning : T.text, ...style }}>{s > 0 ? `T.M. ${fmtClock(s)}` : "Fin del tiempo muerto"}</strong>;
}

const W = 400, H = 200; // pista entera, 40 × 20 m
const NUESTROS = [[22, 100], [80, 55], [80, 145], [125, 100], [165, 100]];
const RIVALES = [[378, 100], [320, 55], [320, 145], [275, 100], [235, 100]];

export function Pizarra({ enPista, tm, onClose }) {
  const [media, setMedia] = useState(false);
  const inicio = () => [...enPista.slice(0, 5).map((p, i) => ({ id: `n${i}`, t: String(p.number), c: "n", x: NUESTROS[i][0], y: NUESTROS[i][1] })), ...RIVALES.map(([x, y], i) => ({ id: `r${i}`, t: "", c: "r", x, y })), { id: "b", t: "", c: "b", x: 200, y: 100 }];
  const [fichas, setFichas] = useState(inicio);
  const [trazos, setTrazos] = useState([]);
  const svg = useRef(null), coge = useRef(null);
  const punto = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; };
  const baja = (e) => {
    e.preventDefault(); svg.current.setPointerCapture(e.pointerId);
    const id = e.target.dataset.id; coge.current = id || "trazo";
    if (!id) { const p = punto(e); setTrazos((t) => [...t, [p]]); }
  };
  const mueve = (e) => {
    if (!coge.current) return;
    const p = punto(e);
    if (coge.current === "trazo") setTrazos((t) => [...t.slice(0, -1), [...t[t.length - 1], p]]);
    else setFichas((f) => f.map((x) => (x.id === coge.current ? { ...x, x: p[0], y: p[1] } : x)));
  };
  const suelta = () => { if (coge.current === "trazo") setTrazos((t) => (t[t.length - 1].length < 2 ? t.slice(0, -1) : t)); coge.current = null; };
  const guardar = () => {
    const img = new Image(), xml = new XMLSerializer().serializeToString(svg.current);
    img.onload = () => { const c = document.createElement("canvas"); c.width = media ? 1000 : 1600; c.height = c.width * (media ? 1 : 0.5); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => downloadBlob(b, "pizarra.png")); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };
  const linea = { fill: "none", stroke: alpha(T.white, 0.75), strokeWidth: 1.2 };
  return (
    <Overlay onClose={onClose} closeOnBackdrop={false} label="Pizarra">
      <div onClick={(e) => e.stopPropagation()} style={{ background: T.surface, borderRadius: 16, padding: 12, width: "min(1100px, 98vw)", boxSizing: "border-box" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
          {tm && <CuentaAtras hasta={tm} style={{ marginRight: 8 }} />}
          <Button size="sm" aria-pressed={media} onClick={() => setMedia(!media)}>{media ? "Pista entera" : "Media pista"}</Button>
          <Button size="sm" icon={Undo2} disabled={!trazos.length} onClick={() => setTrazos(trazos.slice(0, -1))}>Deshacer</Button>
          <Button size="sm" icon={Eraser} onClick={() => { setTrazos([]); setFichas(inicio()); }}>Borrar</Button>
          <Button size="sm" variant="ghost" onClick={guardar}>Guardar imagen</Button>
          <Button size="sm" variant="primary" onClick={onClose} style={{ marginLeft: "auto" }}>Cerrar</Button>
        </div>
        <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox={media ? `200 0 ${W / 2} ${H}` : `0 0 ${W} ${H}`} onPointerDown={baja} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={suelta}
          style={{ width: "100%", maxHeight: "74dvh", display: "block", touchAction: "none", borderRadius: 10, background: T.surface3 }} aria-label="Pista: arrastra las fichas o dibuja con el dedo">
          <rect width={W} height={H} fill={T.surface3} />
          <rect x="4" y="4" width={W - 8} height={H - 8} {...linea} /><line x1={W / 2} y1="4" x2={W / 2} y2={H - 4} {...linea} /><circle cx={W / 2} cy={H / 2} r="30" {...linea} />
          <path d="M4 25 A60 60 0 0 1 64 85 L64 115 A60 60 0 0 1 4 175" {...linea} /><path d={`M${W - 4} 25 A60 60 0 0 0 ${W - 64} 85 L${W - 64} 115 A60 60 0 0 0 ${W - 4} 175`} {...linea} />
          <rect x="0" y="85" width="4" height="30" fill={T.white} /><rect x={W - 4} y="85" width="4" height="30" fill={T.white} />
          {trazos.map((t, i) => <polyline key={i} points={t.map((p) => p.join(",")).join(" ")} fill="none" stroke={T.warning} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />)}
          {fichas.map((f) => <g key={f.id}><circle data-id={f.id} cx={f.x} cy={f.y} r={f.c === "b" ? 5 : 10} fill={f.c === "n" ? T.accent : f.c === "r" ? T.negative : T.white} stroke={T.ink} style={{ cursor: "grab" }} />{f.t && <text x={f.x} y={f.y} textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="800" fontFamily="sans-serif" fill={T.ink} pointerEvents="none">{f.t}</text>}</g>)}
        </svg>
      </div>
    </Overlay>
  );
}
