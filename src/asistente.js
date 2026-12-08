/* Asistente de consulta de Quinteto (fase 8): lenguaje natural -> herramienta cerrada.
 * Sin modelo, sin red, sin coste. Interpreta con reglas, ejecuta funciones
 * deterministas ya existentes y devuelve solo datos reales + sus limites.
 * Nunca ejecuta consultas libres: solo las herramientas de TOOLS. */
import { METRICS, matchMetrics, fmtMetric, minutesShare } from "./domain/insights.js";
import { quintetPerformance } from "./analisis.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Sinonimos -> clave de METRICS. Gana el mas largo (p. ej. "goles en contra" antes que "goles").
const SYN = {
  gf: ["goles a favor", "goles marcados", "goles", "marcamos"],
  ga: ["goles en contra", "goles encajados", "encajamos"],
  finishes: ["finalizaciones", "remates"],
  shotsOn: ["tiros a puerta", "a puerta"],
  shotsOff: ["tiros fuera"],
  shotsPost: ["palo", "palos"],
  efficiency: ["eficacia", "eficiencia"],
  turnovers: ["perdidas"],
  recoveries: ["recuperaciones", "robos"],
  fouls: ["faltas cometidas", "faltas"],
  foulsReceived: ["faltas recibidas"],
  yellow: ["amarillas"],
  red: ["rojas"],
  savePct: ["paradas", "porcentaje de paradas"],
};

export function findMetric(q) {
  const t = norm(q);
  let best = null;
  Object.entries(SYN).forEach(([key, words]) => words.forEach((w) => {
    if (t.includes(w) && (!best || w.length > best.len)) best = { key, len: w.length };
  }));
  return best && best.key;
}

const lastN = (q, def = 5) => {
  const t = norm(q);
  const m = t.match(/ultimos?\s+(\d{1,2})/) || t.match(/(\d{1,2})\s+(?:ultimos|partidos)/);
  return Math.min(Math.max(m ? Number(m[1]) : def, 1), 40);
};
const sorted = (matches) => [...(matches || [])].sort((a, b) => new Date(a.date) - new Date(b.date));

export const TOOLS = {
  metricaPorPartido(matches, { key, n }) {
    const rows = sorted(matches).slice(-n).map((m) => [String(m.date).slice(0, 10), m.rivalName || m.rival || "", fmtMetric(key, matchMetrics(m)[key])]);
    const label = METRICS.find((x) => x.key === key).label;
    return { title: `${label}: ultimos ${rows.length} partidos`, columns: ["Fecha", "Rival", label], rows,
      notes: rows.length < n ? [`Solo hay ${rows.length} partidos guardados.`] : [] };
  },
  participacion(matches) {
    const rows = minutesShare(matches).map((p) => [p.number ? `${p.number} ${p.name}` : p.name, `${p.played}/${p.called}`, `${p.minutes}'`, `${Math.round(p.share * 100)}%`]);
    return { title: "Participacion (partidos jugados / convocados, minutos)", columns: ["Jugador", "Partidos", "Minutos", "% minutos posibles"], rows,
      notes: rows.length ? [] : ["No hay minutos registrados."] };
  },
  quintetos(matches) {
    const rows = quintetPerformance(matches, 5).slice(0, 8).map((q) => [q.players.map((p) => p.number || p.name).join(" · "), `${Math.round(q.seconds / 60)}'`, `${q.favor}-${q.contra}`, q.diff > 0 ? `+${q.diff}` : String(q.diff)]);
    return { title: "Quintetos con mas minutos juntos", columns: ["Quinteto", "Minutos", "Goles", "Saldo"], rows,
      notes: ["Un saldo de goles en pocos minutos es una asociacion, no prueba de que el quinteto sea mejor o peor."] };
  },
  resumenUltimo(matches) {
    const m = sorted(matches).slice(-1)[0];
    const x = matchMetrics(m);
    const rows = ["gf", "ga", "finishes", "shotsOn", "turnovers", "recoveries", "fouls"].map((k) => [METRICS.find((d) => d.key === k).label, fmtMetric(k, x[k])]);
    return { title: `Resumen del ultimo partido (${m.date})`, columns: ["Dato", "Valor"], rows, notes: [] };
  },
};

export const EJEMPLOS = ["Recuperaciones en los ultimos 5 partidos", "Que jugadores han participado mas", "Que quintetos hemos usado", "Resumen del ultimo partido"];

/* Interpreta la peticion. Devuelve { tool, params } o { error }. */
export function interpretar(q) {
  const t = norm(q);
  const key = findMetric(q);
  if (/quinteto/.test(t)) return { tool: "quintetos", params: {} };
  if (/(particip|minutos|jugado|jugadores)/.test(t) && !key) return { tool: "participacion", params: {} };
  if (key) return { tool: "metricaPorPartido", params: { key, n: lastN(q) } };
  if (/(resumen|ultimo partido)/.test(t)) return { tool: "resumenUltimo", params: {} };
  return { error: "No he entendido la peticion. Solo respondo con datos guardados." };
}

export function preguntar(q, matches) {
  const r = interpretar(q);
  if (r.error) return { ok: false, error: r.error };
  if (!matches || !matches.length) return { ok: false, error: "No hay partidos guardados todavia." };
  return { ok: true, tool: r.tool, ...TOOLS[r.tool](matches, r.params) };
}
