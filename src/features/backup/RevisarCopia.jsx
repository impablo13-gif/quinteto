/* Qué trae una copia, sin tocar nada, y recuperar solo un equipo o un partido (Q44). */
import { useEffect, useState } from "react";
import { T, ghostBtn } from "../../theme/theme.js";
import { storage } from "../../storage.js";
import { revisarCopia, soloDe } from "../../domain/copia.js";

const TEXTO = { nuevo: "no lo tienes", igual: "ya lo tienes", distinto: "aquí es distinto" };
const dia = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "sin fecha" : d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" }); };

export function RevisarCopia({ backup, busy, onAplicar }) {
  const [actuales, setActuales] = useState(null);
  useEffect(() => { let vivo = true; storage.all().then((a) => { if (vivo) setActuales(a); }); return () => { vivo = false; }; }, []);
  if (!actuales) return null;
  const { equipos, danos } = revisarCopia(backup, actuales);
  const recuperar = (que, texto) => { if (window.confirm(texto)) onAplicar(soloDe(backup, que, actuales)); };
  const btn = { ...ghostBtn, fontSize: 11, padding: "6px 10px" };
  return (
    <div style={{ marginBottom: 12, fontSize: 12 }}>
      <div role="status" style={{ color: danos.length ? T.warning : T.positive, marginBottom: 8 }}>{danos.length ? `Se ha encontrado algún problema: ${danos.join(" ")}` : "Comprobada: todo se puede leer y es compatible con esta versión."}</div>
      {equipos.map((e) => (
        <details key={e.id} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", marginBottom: 8 }}>
          <summary style={{ cursor: "pointer", minHeight: 28 }}><strong>{e.name}</strong> · {e.jugadores.length} jugadores · {e.partidos.length} partidos{e.partidos.length ? ` (del ${dia(e.partidos[e.partidos.length - 1].date)} al ${dia(e.partidos[0].date)})` : ""} · {e.entrenos} entrenos</summary>
          <div style={{ color: T.dim, margin: "8px 0" }}>{e.jugadores.join(", ") || "Sin plantilla"}</div>
          <button disabled={busy} style={btn} onClick={() => recuperar({ teamId: e.id }, `¿Traer solo ${e.name}? Su plantilla pasará a ser la de la copia y los partidos con la misma fecha se sustituirán por los de la copia.`)}>Recuperar solo este equipo</button>
          {e.partidos.map((p) => (
            <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 8, borderTop: `1px solid ${T.line}`, padding: "6px 0", marginTop: 6, flexWrap: "wrap" }}>
              <span style={{ flex: "1 1 180px" }}>{dia(p.date)} · {p.rival} · {p.marcador} <span style={{ color: p.estado === "distinto" ? T.warning : T.dim }}>({TEXTO[p.estado]})</span></span>
              {p.estado !== "igual" && <button disabled={busy} style={btn} onClick={() => recuperar({ teamId: e.id, matchKey: p.key }, p.estado === "distinto" ? "Ya tienes este partido con datos distintos. ¿Sustituirlo por el de la copia?" : "¿Traer solo este partido?")}>Recuperar</button>}
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
