/* Hoja del descanso: lo justo para la charla, en letra grande y sin desplazarse. */
import { T, alpha } from "../theme/theme.js";
import { Button, Overlay } from "../ui/kit.jsx";
import { fmtMin } from "../domain/match.js";
import { keyFacts, matchMetrics } from "../domain/insights.js";
import { GOAL_PHASES } from "../domain/catalog.js";

export function Descanso({ partido, previos, nota, onNota, onClose }) {
  const claves = keyFacts(partido, previos), mm = matchMetrics(partido);
  const fases = (type) => { const c = new Map(); partido.goalEvents.filter((g) => g.type === type).forEach((g) => c.set(g.phase, (c.get(g.phase) || 0) + 1)); return [...c].map(([k, n]) => `${(GOAL_PHASES.find((p) => p.key === k) || { label: "sin fase" }).label}${n > 1 ? ` ×${n}` : ""}`).join(", ") || "ninguno"; };
  const min = partido.players.filter((p) => !p.isGK && (partido.convocados || []).some((c) => c.id === p.id)).sort((a, b) => b.seconds - a.seconds);
  const lista = (l) => l.map((p) => `${p.name} ${fmtMin(p.seconds)}`).join(" · ") || "—";
  const amar = partido.players.filter((p) => p.yellow > 0).map((p) => p.name).join(", ");
  const bloque = (t, c) => <div style={{ background: T.surface2, borderRadius: 12, padding: "10px 14px", minWidth: 0 }}><div style={{ fontSize: 12, color: T.dim, fontWeight: 700, textTransform: "uppercase" }}>{t}</div><div style={{ fontSize: 17, lineHeight: 1.35, marginTop: 2 }}>{c}</div></div>;
  return (
    <Overlay onClose={onClose} label="Hoja del descanso">
      <div onClick={(e) => e.stopPropagation()} className="fadein" style={{ background: T.surface, color: T.text, borderRadius: 16, padding: 16, width: "min(980px, 96vw)", maxHeight: "96dvh", overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div className="display" style={{ fontSize: 30, fontWeight: 700, flex: 1 }}>Descanso · {partido.teamGoals}-{partido.rivalScore}</div>
          <Button variant="primary" onClick={onClose} style={{ minHeight: 52 }}>Cerrar</Button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {(claves.length ? claves : [{ text: "Todavía no hay datos suficientes para sacar claves." }]).map((k, i) => <div key={i} style={{ fontSize: 20, fontWeight: 600, borderLeft: `5px solid ${{ positive: T.positive, negative: T.negative, warning: T.warning }[k.tone] || T.line}`, background: alpha(T.text, 0.04), borderRadius: 8, padding: "8px 12px" }}>{k.text}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: 8 }}>
          {bloque("Goles a favor", fases("for"))}
          {bloque("Goles en contra", fases("against"))}
          {bloque("Pérdidas en campo propio", `${mm.turnoversOwnHalf} de ${mm.turnovers}`)}
          {bloque("Faltas (nuestras - rival) y amarillas", `${partido.teamFouls[1] || 0} - ${partido.rivalTeamFouls[1] || 0}${amar ? ` · amarilla: ${amar}` : " · sin amarillas"}`)}
          {bloque("Más minutos", lista(min.slice(0, 3)))}
          {bloque("Menos minutos", lista(min.slice(-3).reverse()))}
        </div>
        <textarea value={nota || ""} onChange={(e) => onNota(e.target.value)} rows={2} maxLength={600} placeholder="Mi nota para el descanso" aria-label="Mi nota para el descanso" style={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 10, color: T.text, padding: 10, fontSize: 17, fontFamily: "inherit", resize: "vertical" }} />
      </div>
    </Overlay>
  );
}
