/* Qué apartados lleva el informe y en qué orden, guardado como plantilla. */
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Save, Trash2 } from "lucide-react";
import { T } from "../../theme/theme.js";
import { storage } from "../../storage.js";
import { Button } from "../../ui/kit.jsx";
import { SECCIONES } from "../../reports/matchReport.js";
import { selectStyle } from "./visiones/shared.jsx";

const TODAS = SECCIONES.map(([k]) => k);
export const DE_SERIE = [
  { nombre: "Completo", secciones: TODAS },
  { nombre: "Directiva", secciones: ["partes", "goles", "conclusiones"] },
  { nombre: "Vestuario", secciones: ["partes", "goles", "tiros", "perdidas", "conclusiones"] },
  { nombre: "Analista", secciones: ["partes", "momentos", "cronologia", "acciones", "tiros", "rival", "porteria", "perdidas", "presencia", "balance"] },
];

export function PlantillasInforme({ teamId, onChange }) {
  const clave = `plantillasinforme:${teamId}`;
  const [mias, setMias] = useState([]);
  const [sel, setSel] = useState("Completo");
  const [secciones, setSecciones] = useState(TODAS);
  const [nombre, setNombre] = useState("");
  useEffect(() => {
    let vivo = true;
    setMias([]);
    storage.get(clave).then((r) => { if (vivo && r && r.value) { try { const v = JSON.parse(r.value); if (Array.isArray(v)) setMias(v.filter((x) => x && x.nombre && Array.isArray(x.secciones))); } catch (e) {} } });
    return () => { vivo = false; };
  }, [clave]);
  useEffect(() => { onChange({ nombre: sel || "a medida", secciones }); }, [sel, secciones]);
  const guardar = (l) => { setMias(l); if (l.length) storage.set(clave, JSON.stringify(l)); else storage.del(clave); };
  const cambiar = (s) => { setSecciones(s); setSel(""); };
  const mover = (i, d) => { const s = [...secciones]; [s[i], s[i + d]] = [s[i + d], s[i]]; cambiar(s); };
  const etiqueta = (k) => SECCIONES.find(([x]) => x === k)[1];
  const btn = { width: 36, height: 36, borderRadius: 8, border: `1px solid ${T.line}`, background: "transparent", color: T.text, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" };
  return (
    <details style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px" }}>
      <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 700 }}>Informe a medida: {sel || "sin guardar"} · {secciones.length} apartados</summary>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
        {[...DE_SERIE, ...mias].map((p, i) => <span key={p.nombre + i} style={{ display: "inline-flex" }}><Button size="sm" variant={sel === p.nombre ? "primary" : "ghost"} onClick={() => { setSecciones(p.secciones.filter((k) => TODAS.includes(k))); setSel(p.nombre); }}>{p.nombre}</Button>{i >= DE_SERIE.length && <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Borrar plantilla ${p.nombre}`} onClick={() => guardar(mias.filter((x) => x !== p))} />}</span>)}
      </div>
      {secciones.map((k, i) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, fontSize: 13 }}>
        <label style={{ flex: 1, display: "flex", gap: 8, alignItems: "center", minHeight: 36 }}><input type="checkbox" checked onChange={() => cambiar(secciones.filter((x) => x !== k))} />{etiqueta(k)}</label>
        <button type="button" style={btn} disabled={!i} aria-label={`Subir ${etiqueta(k)}`} onClick={() => mover(i, -1)}><ArrowUp size={14} /></button><button type="button" style={btn} disabled={i === secciones.length - 1} aria-label={`Bajar ${etiqueta(k)}`} onClick={() => mover(i, 1)}><ArrowDown size={14} /></button></div>)}
      {TODAS.filter((k) => !secciones.includes(k)).map((k) => <label key={k} style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 36, fontSize: 13, color: T.dim }}><input type="checkbox" checked={false} onChange={() => cambiar([...secciones, k])} />{etiqueta(k)}</label>)}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <input aria-label="Nombre de la plantilla" placeholder="Nombre de la plantilla" value={nombre} onChange={(e) => setNombre(e.target.value)} style={selectStyle} />
        <Button size="sm" icon={Save} disabled={!nombre.trim() || DE_SERIE.some((p) => p.nombre === nombre.trim())} onClick={() => { const n = nombre.trim(); guardar([...mias.filter((x) => x.nombre !== n), { nombre: n, secciones }]); setSel(n); setNombre(""); }}>Guardar plantilla</Button>
      </div>
    </details>
  );
}
