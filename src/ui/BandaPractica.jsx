/* Aviso permanente del modo práctica, con guía de 5 pasos y reloj acelerado. */
import { useState } from "react";
import { T, ghostBtn } from "../theme/theme.js";
import { salirDePractica } from "../lib/practica.js";
import { ponRitmo } from "../domain/reloj.js";

const PASOS = [
  "Pulsa «Nuevo partido» y confirma la convocatoria.",
  "Inicia el reloj con el botón grande de arriba.",
  "Haz un cambio: toca a alguien del banquillo y elige a quién sustituye.",
  "Marca un gol con el botón Gol: elige autor, fase y zona (o sáltatelos).",
  "Finaliza el partido y mira el informe en Partidos.",
];
export function BandaPractica() {
  const [paso, setPaso] = useState(0);
  const [ritmo, setRitmo] = useState(1);
  const btn = { ...ghostBtn, fontSize: 12, padding: "6px 10px", minHeight: 36, color: T.onTone, borderColor: T.onTone };
  return (
    <div role="status" style={{ position: "sticky", top: 0, zIndex: 95, background: T.warning, color: T.onTone, padding: "6px 12px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13 }}>
      <strong>Práctica</strong>
      <span style={{ flex: "1 1 240px" }}>{paso < PASOS.length ? `Paso ${paso + 1} de ${PASOS.length}: ${PASOS[paso]}` : "Equipo inventado. No se guarda nada."}</span>
      {paso < PASOS.length && <><button style={btn} onClick={() => setPaso(paso + 1)}>Siguiente</button><button style={btn} onClick={() => setPaso(PASOS.length)}>Saltar guía</button></>}
      <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>Reloj
        <select value={ritmo} onChange={(e) => { const r = Number(e.target.value); setRitmo(r); ponRitmo(r); }} style={{ background: T.surface, color: T.text, border: `1px solid ${T.onTone}`, borderRadius: 8, padding: 6 }}>
          <option value={1}>normal</option><option value={5}>5 veces más rápido</option><option value={20}>20 veces más rápido</option>
        </select>
      </label>
      <button style={btn} onClick={salirDePractica}>Salir</button>
    </div>
  );
}
