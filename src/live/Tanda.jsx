/* Tanda de penaltis: se guarda aparte de los goles del partido. */
import { useState } from "react";
import { Undo2, X } from "lucide-react";
import { T, iconBtnSm, modalCard } from "../theme/theme.js";
import { Button, Overlay } from "../ui/kit.jsx";
import { RESULTADOS, estadoTanda, nuevaTanda, turno } from "../domain/tanda.js";
import { GOAL_MOUTH_ZONES } from "../domain/catalog.js";
import { DorsalRival } from "./Herramientas.jsx";

export function Tanda({ tanda, iniciales, players, porteroId, teamName, rivalName, onChange, onClose }) {
  const [quien, setQuien] = useState(null);
  const [zona, setZona] = useState("");
  const [portero, setPortero] = useState(porteroId || "");
  const sel = { background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 9, color: T.text, padding: "8px 10px", minHeight: 44, fontSize: 14, width: "100%" };
  const cab = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
      <div className="display" style={{ fontSize: 18, fontWeight: 600 }}>Tanda de penaltis</div>
      <button onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button>
    </div>
  );
  const caja = (hijos) => <Overlay onClose={onClose} closeOnBackdrop={false} label="Tanda de penaltis"><div style={{ ...modalCard, maxWidth: 520, maxHeight: "90vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>{cab}{hijos}</div></Overlay>;
  if (!tanda) return caja(<>
    <p style={{ fontSize: 13, color: T.dim }}>{iniciales} lanzamientos por equipo y después muerte súbita. No cuentan como goles del partido.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{[["for", teamName], ["against", rivalName]].map(([k, n]) => <Button key={k} variant="primary" style={{ flex: "1 1 160px", minHeight: 56, whiteSpace: "normal" }} onClick={() => onChange(nuevaTanda({ iniciales, empieza: k }))}>Empieza {n}</Button>)}</div>
  </>);
  const e = estadoTanda(tanda), lado = turno(tanda), nuestro = lado === "for";
  const yaTiraron = tanda.lanzamientos.filter((x) => x.lado === "for").map((x) => x.id);
  const anotar = (res) => {
    const p = nuestro ? players.find((x) => x.id === quien) : null;
    const gk = players.find((x) => x.id === portero);
    onChange({ ...tanda, lanzamientos: [...tanda.lanzamientos, { lado, res, ...(p ? { id: p.id, nombre: p.name, numero: p.number } : quien ? { numero: quien } : {}), ...(zona && res !== "fuera" ? { goalZone: zona } : {}), ...(!nuestro && gk ? { portero: `${gk.number} ${gk.name}` } : {}) }] });
    setQuien(null); setZona("");
  };
  const fila = (k, n) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span style={{ width: 110, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n}</span>
      <strong className="display" style={{ fontSize: 26, width: 30 }}>{k === "for" ? e.favor : e.contra}</strong>
      <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{tanda.lanzamientos.filter((x) => x.lado === k).map((x, i) => <span key={i} title={x.nombre || x.numero || ""} aria-label={x.res} style={{ width: 24, height: 24, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, background: x.res === "gol" ? T.positive : T.negative, color: T.onTone }}>{x.res === "gol" ? "✓" : "✗"}</span>)}</span>
    </div>
  );
  return caja(<>
    {fila("for", teamName)}{fila("against", rivalName)}
    {e.decidida ? <div role="status" style={{ border: `1.5px solid ${T.accent}`, borderRadius: 12, padding: 12, margin: "10px 0", fontSize: 15, fontWeight: 700 }}>Tanda decidida: gana {e.ganador === "for" ? teamName : rivalName}.</div> : <>
      <div style={{ fontSize: 14, fontWeight: 700, margin: "10px 0 6px" }}>Lanza {nuestro ? teamName : rivalName}</div>
      {nuestro
        ? <select value={quien || ""} onChange={(ev) => setQuien(ev.target.value || null)} aria-label="Lanzador" style={sel}><option value="">¿Quién lanza?</option>{players.map((p) => <option key={p.id} value={p.id}>{p.number} · {p.name}{yaTiraron.includes(p.id) ? " (ya lanzó)" : ""}</option>)}</select>
        : <><DorsalRival key={tanda.lanzamientos.length} valor={quien} usados={[]} onChange={setQuien} /><label style={{ fontSize: 12, color: T.dim }}>Nuestro portero<select value={portero} onChange={(ev) => setPortero(ev.target.value)} style={sel}><option value="">Sin indicar</option>{players.map((p) => <option key={p.id} value={p.id}>{p.number} · {p.name}</option>)}</select></label></>}
      <select value={zona} onChange={(ev) => setZona(ev.target.value)} aria-label="Zona de la portería (opcional)" style={{ ...sel, marginTop: 8 }}><option value="">Zona de la portería (opcional)</option>{GOAL_MOUTH_ZONES.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}</select>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>{RESULTADOS.map(([k, l]) => <Button key={k} variant={k === "gol" ? "primary" : "secondary"} disabled={nuestro && !quien} style={{ flex: 1, minHeight: 56, justifyContent: "center" }} onClick={() => anotar(k)}>{l}</Button>)}</div>
    </>}
    <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
      <Button variant="ghost" icon={Undo2} onClick={() => onChange(tanda.lanzamientos.length ? { ...tanda, lanzamientos: tanda.lanzamientos.slice(0, -1) } : null)}>{tanda.lanzamientos.length ? "Quitar el último" : "Cancelar la tanda"}</Button>
      <Button style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>
    </div>
  </>);
}
