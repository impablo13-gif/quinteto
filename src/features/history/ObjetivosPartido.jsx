/* Cómo fueron los objetivos en el último partido. No sale si no hay objetivos. */
import { T } from "../../theme/theme.js";
import { fmtMetric, metricDef } from "../../domain/insights.js";
import { evolucionObjetivos } from "../../domain/estudio.js";
import { useObjectives } from "./visiones/CoachView.jsx";
import { Section, matchLabel, pickMatch } from "./visiones/shared.jsx";

export function ObjetivosPartido({ matches, teamId }) {
  const [objetivos] = useObjectives(teamId);
  const m = pickMatch(matches);
  if (!m || !objetivos.length) return null;
  const nota = (ok) => (ok === null ? ["sin dato", T.dim] : ok ? ["cumplido", T.positive] : ["no cumplido", T.negative]);
  return (
    <Section title={`Objetivos · ${matchLabel(m)}`}>
      {evolucionObjetivos(objetivos, matches, m).map((o, i) => (
        <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 13, padding: "5px 0", borderTop: i ? `1px solid ${T.line}` : "none" }}>
          <span style={{ flex: "1 1 220px" }}>{(metricDef(o.metric) || { label: o.metric }).label} {o.op === "<=" ? "≤" : "≥"} {fmtMetric(o.metric, o.value)}</span>
          <b style={{ color: nota(o.ok)[1] }}>{fmtMetric(o.metric, o.actual)} · {nota(o.ok)[0]}</b>
          <span aria-label={`Últimos ${o.serie.length}: ${o.serie.map((s) => nota(s.ok)[0]).join(", ")}`} style={{ display: "inline-flex", gap: 4 }}>{o.serie.map((s, j) => <span key={j} aria-hidden="true" title={fmtMetric(s.metric, s.actual)} style={{ width: 16, height: 16, borderRadius: 4, fontSize: 11, fontWeight: 800, lineHeight: "16px", textAlign: "center", color: T.ink, background: nota(s.ok)[1] }}>{s.ok === null ? "·" : s.ok ? "✓" : "✗"}</span>)}</span>
        </div>))}
    </Section>
  );
}
