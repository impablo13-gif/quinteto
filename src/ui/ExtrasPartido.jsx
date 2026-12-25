/* Lo opcional de un partido (dorsales del rival, plan frente a lo jugado, tanda), en directo y en el historial. */
import { useState } from "react";
import { T } from "../theme/theme.js";
import { fmtMin } from "../domain/match.js";
import { segundosPrevistos } from "../domain/banquillo.js";
import { resumenDorsales, tirosRival } from "../domain/rival.js";
import { filasTanda, textoTanda } from "../domain/tanda.js";

const td = { padding: "5px 6px", textAlign: "left" };
const Tabla = ({ head, rows }) => (
  <div style={{ overflowX: "auto" }}><table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
    <thead><tr style={{ color: T.dim }}>{head.map((h) => <th key={h} style={td}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} style={{ borderTop: `1px solid ${T.line}` }}>{r.map((x, j) => <td key={j} style={td}>{x}</td>)}</tr>)}</tbody>
  </table></div>
);
const Titulo = ({ children }) => <div style={{ fontSize: 11, fontWeight: 600, color: T.dim, textTransform: "uppercase", letterSpacing: 0.5, margin: "14px 0 6px" }}>{children}</div>;

export function DorsalesRival({ partidos, notas, onNota }) {
  const [nuevo, setNuevo] = useState("");
  const filas = resumenDorsales(partidos);
  const lista = onNota ? [...filas, ...Object.keys(notas).filter((d) => !filas.some((f) => f.dorsal === d)).map((d) => ({ dorsal: d, goles: 0, tiros: 0, expulsiones: 0, fases: [], nota: notas[d] }))] : filas;
  const inp = { background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text, padding: "6px 8px", fontSize: 13, minHeight: 36, boxSizing: "border-box" };
  return (
    <>
      {partidos.length > 1 && <div style={{ fontSize: 12, color: T.dim, marginBottom: 6 }}>Suma {partidos.length} partidos contra este rival.</div>}
      {lista.length ? <Tabla head={["Nº", "Goles", "Tiros sin gol", "Expuls.", "Nota táctica"]} rows={lista.map((d) => [
        <strong>{d.dorsal}</strong>, d.goles ? `${d.goles} (${d.fases.join(", ")})` : 0, d.tiros, d.expulsiones,
        onNota ? <input defaultValue={notas[d.dorsal] ?? d.nota} maxLength={80} onBlur={(e) => onNota(d.dorsal, e.target.value.trim())} aria-label={`Nota táctica del ${d.dorsal}`} style={{ ...inp, width: "100%" }} /> : d.nota || "—",
      ])} /> : <div style={{ fontSize: 13, color: T.dim }}>Aún no hay dorsales. Se pueden poner al anotar un gol o una ocasión del rival.</div>}
      {onNota && (
        <form onSubmit={(e) => { e.preventDefault(); if (nuevo) onNota(nuevo, notas[nuevo] || ""); setNuevo(""); }} style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center", fontSize: 12, color: T.dim }}>
          <input value={nuevo} onChange={(e) => setNuevo(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Nº" aria-label="Dorsal nuevo" style={{ ...inp, width: 60 }} /><button type="submit" style={{ ...inp, cursor: "pointer" }}>Añadir dorsal</button> Solo números y notas tácticas, sin nombres.
        </form>
      )}
    </>
  );
}

export function ExtrasPartido({ match: m }) {
  const t = tirosRival(m), prev = m.plan ? segundosPrevistos(m.plan, m.halfLength) : null, obj = m.objetivos || {};
  const conPlan = prev || m.objetivos ? (m.players || []).filter((p) => (prev && prev[p.id]) || obj[p.id] != null) : [];
  return (
    <>
      {textoTanda(m) && <><Titulo>Tanda de penaltis{textoTanda(m)}</Titulo><Tabla head={["", "Equipo", "Lanza", "Resultado", "Portero"]} rows={filasTanda(m).map((x) => [x.n, x.equipo, x.lanzador, x.resultado, x.portero])} /></>}
      {t && <><Titulo>Tiros del rival</Titulo><div style={{ fontSize: 12 }}>{t.total} en total: {t.goles} gol · {t.paradas} parada · {t.palo} al palo · {t.fuera} fuera</div></>}
      {resumenDorsales([m]).length > 0 && <><Titulo>Dorsales del rival</Titulo><DorsalesRival partidos={[m]} /></>}
      {conPlan.length > 0 && <><Titulo>Previsto y jugado</Titulo><Tabla head={["Jugador", ...(prev ? ["Plan"] : []), ...(m.objetivos ? ["Objetivo"] : []), "Jugado"]} rows={conPlan.map((p) => [`${p.number} · ${p.name}`, ...(prev ? [fmtMin(prev[p.id] || 0)] : []), ...(m.objetivos ? [obj[p.id] != null ? `${obj[p.id]}'` : "—"] : []), fmtMin(p.seconds)])} /></>}
      {m.notaDescanso && <><Titulo>Nota del descanso</Titulo><div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{m.notaDescanso}</div></>}
    </>
  );
}
