/* Hojas de una página: el próximo rival y el partido de un jugador.
 * Funciones puras que devuelven HTML para pantalla y PDF. Todo texto escrito
 * por una persona pasa por esc(). */
import { REPORT as R, REPORT_FONT, reportTheme } from "../brand/tokens.js";
import { GOAL_PHASES } from "../domain/catalog.js";
import { fmtClock } from "../domain/match.js";
import { goalMouthCounts, stintProfile } from "../domain/insights.js";
import { resumenDorsales } from "../domain/rival.js";
import { goalsByMinute, goalsByPhase, seasonSummary } from "../analisis.js";
import { aggregate, playerMatchRows, rowKey } from "../jugadores.js";
import { collectZoneEvents, countByZone, filterEvents, ZONE_LABELS } from "../zonas.js";
import { zoneGrid } from "../fichaHtml.js";
import { goalMouthSvg } from "./charts.js";
import { MIN_CASOS } from "../domain/estudio.js";

const esc = (v) => String(v === undefined || v === null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fecha = (d) => new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "2-digit" });
const dec = (v, d = 1) => (v === null || v === undefined ? "—" : String(Number(v.toFixed(d))).replace(".", ","));

function piezas(teamColors) {
  const theme = reportTheme(teamColors);
  const TH = `padding:4px 7px; font-size:9.5px; font-weight:800; color:${R.muted}; text-transform:uppercase; text-align:right;`;
  const TD = `padding:4px 7px; font-size:11px; text-align:right; border-top:1px solid ${R.lineSoft}; font-variant-numeric:tabular-nums;`;
  const izq = (i) => (i === 0 ? " text-align:left;" : "");
  return {
    H: (t) => `<div style="font-size:11px; font-weight:800; color:${theme.title}; text-transform:uppercase; letter-spacing:0.5px; margin:14px 0 6px;">${esc(t)}</div>`,
    tabla: (head, rows) => `<table style="width:100%; border-collapse:collapse;"><tr>${head.map((h, i) => `<th style="${TH}${izq(i)}">${esc(h)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td style="${TD}${izq(i)}">${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`,
    nota: (t) => `<div style="font-size:10px; color:${R.muted}; margin:4px 0;">${esc(t)}</div>`,
    texto: (t) => `<div style="font-size:11.5px; line-height:1.5; white-space:pre-wrap; border:1px solid ${R.line}; border-radius:10px; background:${R.soft}; padding:10px 12px;">${esc(t)}</div>`,
    dos: (a, b) => `<div style="display:flex; gap:18px; flex-wrap:wrap;"><div style="flex:1 1 300px; min-width:0;">${a}</div><div style="flex:1 1 300px; min-width:0;">${b}</div></div>`,
    hoja: (sobre, titulo, derecha, cuerpo) => `<div data-pdf-block="true" style="font-family:${REPORT_FONT}; color:${R.ink}; background:${R.bg}; max-width:900px; margin:0 auto; padding:20px; box-sizing:border-box;">
      <div style="background:${theme.header}; color:${theme.onHeader}; border-radius:12px; padding:14px 18px; display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap;">
        <div><div style="font-size:10px; font-weight:700; letter-spacing:1px; text-transform:uppercase; opacity:0.85;">${esc(sobre)}</div><div style="font-size:22px; font-weight:800;">${esc(titulo)}</div></div>
        <div style="font-size:12px; font-weight:700; text-align:right;">${esc(derecha)}</div>
      </div>${cuerpo}</div>`,
  };
}

/* Próximo rival con lo que ya tenemos de partidos anteriores contra él. */
export function rivalReportHtml({ matches, rivalLabel, teamName, teamColors }) {
  const p = piezas(teamColors);
  const l = [...matches].sort((a, b) => new Date(b.date) - new Date(a.date));
  const s = seasonSummary(l), fases = goalsByPhase(l), min = goalsByMinute(l, 5);
  const etiqueta = (k) => (GOAL_PHASES.find((f) => f.key === k) || { label: k || "Sin fase" }).label;
  const filasFase = [...fases.entries()].filter(([, v]) => v.favor + v.contra).sort((a, b) => b[1].contra - a[1].contra || b[1].favor - a[1].favor).map(([k, v]) => [etiqueta(k), v.contra, v.favor]);
  const filasMin = min.rows.filter((r) => r.favor + r.contra).map((r) => [`${r.half}ª · ${r.from}-${r.to}'`, r.contra, r.favor]);
  const zonas = countByZone(filterEvents(collectZoneEvents(l).events, { action: "goal" }), "coarse");
  const filasZona = Object.entries(zonas.counts).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([k, n]) => [ZONE_LABELS[k], n]);
  const dors = resumenDorsales(l);
  const boca = goalMouthCounts(l, "against");
  const conclusiones = l.filter((m) => String(m.conclusions || "").trim()).map((m) => `${fecha(m.date)}: ${String(m.conclusions).trim()}`).join("\n\n");
  return p.hoja(`${teamName || "Equipo"} · Próximo rival`, rivalLabel, `${s.played} partido${s.played === 1 ? "" : "s"} · ${s.wins}V ${s.draws}E ${s.losses}D · ${s.gf}-${s.ga}`,
    p.H("Resultados") + p.tabla(["Fecha", "Competición", "Resultado"], l.map((m) => [fecha(m.date), m.competition || "—", `${m.teamGoals ?? 0}-${m.rivalScore ?? 0}`]))
    + (l.length < 3 ? p.nota("Son pocos partidos: sirven como recordatorio, no para sacar una regla.") : "")
    + p.dos(p.H("Cómo fueron los goles") + (filasFase.length ? p.tabla(["Fase", "Nos marcaron", "Marcamos"], filasFase) : p.nota("Sin goles anotados.")),
      p.H("En qué minutos") + (filasMin.length ? p.tabla(["Tramo", "Nos marcaron", "Marcamos"], filasMin) : p.nota("Sin goles con minuto anotado.")))
    + p.dos(p.H("Desde dónde les marcamos") + (filasZona.length ? p.tabla(["Zona", "Goles"], filasZona) : p.nota("Sin zonas anotadas.")),
      p.H("Sus dorsales") + (dors.length ? p.tabla(["Nº", "Goles", "Otros tiros", "Nota"], dors.slice(0, 8).map((d) => [d.dorsal, `${d.goles}${d.fases.length ? ` (${[...new Set(d.fases)].join(", ")})` : ""}`, d.tiros, d.nota || "—"])) : p.nota("Sin dorsales anotados.")))
    + (Object.keys(boca).length ? p.H("Dónde nos han marcado") + goalMouthSvg(boca, { side: "against" }) : "")
    + (conclusiones ? p.H("Lo que apunté entonces") + p.texto(conclusiones) : ""));
}

/* Una página con lo que hizo un jugador en un partido, frente a su propia media. */
export function jugadorPartidoHtml({ match: m, matches, playerKey, teamName, teamColors, comentario = "" }) {
  const p = piezas(teamColors);
  const mio = playerMatchRows([m]).find((r) => r.key === playerKey);
  if (!mio) return "";
  const antes = playerMatchRows((matches || []).filter((x) => x.date !== m.date)).filter((r) => r.key === playerKey && r.played);
  const media = antes.length ? aggregate(antes) : null;
  const campos = [["Goles", "goals"], ["Asistencias", "assists"], ["Finalizaciones", "finishes"], ["Tiros a puerta", "shotsOn"], ["Recuperaciones", "recoveries"], ["Pérdidas", "turnovers"], ["Faltas cometidas", "fouls"], ["Faltas recibidas", "foulsReceived"], ...(mio.isGK ? [["Paradas", "saves"]] : [])];
  const t = stintProfile(m).find((x) => rowKey({ id: x.playerId, name: x.name, number: x.number }) === playerKey);
  const zonas = collectZoneEvents([m]).events.filter((e) => e.playerKey === playerKey);
  const mapas = ["finish", "recoveries", "turnovers"].map((accion) => { const z = zoneGrid(zonas, accion); return z.total ? p.H(z.label) + z.html + p.nota(z.note) : ""; }).filter(Boolean);
  return p.hoja(`${teamName || "Equipo"} · Partido del jugador`, `${mio.number ?? ""} ${mio.name}`.trim(), `${fecha(m.date)} · ${m.rivalName || "Rival"} · ${m.teamGoals ?? 0}-${m.rivalScore ?? 0}`,
    p.H("Minutos") + p.tabla(["", "Este partido", "Su media"], [["En pista", fmtClock(Math.round(mio.seconds)), media ? fmtClock(Math.round(media.avgSeconds)) : "—"],
      ...(t ? [["Entradas a pista", t.count, "—"], ["Más tiempo seguido", fmtClock(Math.round(t.max)), "—"], ["Descanso medio", t.restMean === null ? "—" : fmtClock(Math.round(t.restMean)), "—"]] : [])])
    + p.H("Acciones") + p.tabla(["", "Este partido", "Su media por partido"], campos.map(([l, k]) => [l, mio[k] ?? 0, media ? dec((media[k] || 0) / antes.length) : "—"]))
    + p.nota(!antes.length ? "Todavía no hay otros partidos suyos para comparar." : antes.length < MIN_CASOS ? `Su media sale de ${antes.length} partido${antes.length === 1 ? "" : "s"}: es solo orientativa.` : `Media de sus otros ${antes.length} partidos.`)
    + (mapas.length ? mapas.map((x, i) => (i % 2 ? "" : p.dos(x, mapas[i + 1] || ""))).join("") : p.nota("Sin acciones con zona en este partido."))
    + (String(comentario).trim() ? p.H("Comentario del entrenador") + p.texto(comentario) : ""));
}
