/* Analisis ampliado de un partido (todo determinista, sin IA):
 * contexto por cifra, rendimiento segun el marcador, respuesta tras un gol,
 * cruce jugador x fase de gol, fiabilidad de los datos y glosario de metricas.
 * Tambien arma el contexto ANONIMO que recibe la IA para preguntas sobre el informe. */
import { METRICS, matchMetrics, averageMetrics, matchDurationSeconds, dataHealth, stintProfile } from "./domain/insights.js";
import { SPECIAL_PHASES, seasonOf } from "./domain/filters.js";
import { goalsByPhase } from "./analisis.js";
import { halfMinutesFor } from "./domain/match.js";

export const MIN_PARTIDOS_REF = 5; // por debajo, la media de referencia es orientativa
const n = (v) => Number(v) || 0;
const halfSec = (m, h) => halfMinutesFor(Number(h) || 1, Number(m.halfLength) || 20, m.overtimeLength) * 60;

/* 1. Cada cifra del partido frente a la media del resto de partidos. */
export function contextoMetricas(m, others = []) {
  const ref = (others || []).filter((x) => x.date !== m.date);
  const mine = matchMetrics(m), avg = averageMetrics(ref);
  return METRICS.map((d) => {
    const v = mine[d.key], a = avg[d.key];
    const delta = v === null || v === undefined || a === null ? null : v - a;
    const rel = delta === null ? 0 : Math.abs(delta) / Math.max(Math.abs(a), d.pct ? 0.05 : 1);
    const dir = delta === null || rel < 0.1 ? "igual" : delta > 0 ? "sube" : "baja";
    return { key: d.key, label: d.label, pct: !!d.pct, value: v === undefined ? null : v, avg: a, n: ref.length, delta, dir,
      good: dir === "igual" ? null : (dir === "sube") === (d.better === "high"), pequena: ref.length < MIN_PARTIDOS_REF };
  });
}

/* Goles con su instante global en segundos (se ignoran los que no tienen tiempo). */
function goalTimeline(m) {
  const goals = (m.goalEvents || []).filter((g) => g.type === "for" || g.type === "against");
  const timed = goals.filter((g) => typeof g.remaining === "number").map((g) => {
    const h = Number(g.half) || 1;
    let prev = 0;
    for (let i = 1; i < h; i++) prev += halfSec(m, i);
    return { t: prev + halfSec(m, h) - g.remaining, type: g.type };
  }).sort((a, b) => a.t - b.t);
  return { timed, sinTiempo: goals.length - timed.length };
}

/* 3a. Tiempo y goles segun fuésemos ganando, empatando o perdiendo. */
export function rendimientoPorMarcador(m) {
  const { timed, sinTiempo } = goalTimeline(m);
  const st = { Ganando: { seconds: 0, gf: 0, ga: 0 }, Empatando: { seconds: 0, gf: 0, ga: 0 }, Perdiendo: { seconds: 0, gf: 0, ga: 0 } };
  const name = (d) => (d > 0 ? "Ganando" : d < 0 ? "Perdiendo" : "Empatando");
  let diff = 0, cursor = 0;
  timed.forEach((x) => {
    const s = st[name(diff)];
    s.seconds += Math.max(0, x.t - cursor); cursor = x.t;
    if (x.type === "for") { s.gf += 1; diff += 1; } else { s.ga += 1; diff -= 1; }
  });
  st[name(diff)].seconds += Math.max(0, matchDurationSeconds(m) - cursor);
  const rows = Object.entries(st).map(([estado, v]) => ({ estado, ...v, gfPer40: v.seconds >= 300 ? (v.gf * 2400) / v.seconds : null, gaPer40: v.seconds >= 300 ? (v.ga * 2400) / v.seconds : null }));
  return { rows, sinTiempo };
}

/* 3b. Que pasa justo despues de un gol (ventana en segundos). */
export function golesTrasGol(m, win = 120) {
  const { timed, sinTiempo } = goalTimeline(m);
  const out = { tras_marcar: { total: 0, encajamos: 0 }, tras_encajar: { total: 0, respondemos: 0, encajamos_otro: 0 }, ventanaSeg: win, sinTiempo };
  timed.forEach((x, i) => {
    const next = timed.slice(i + 1).find((y) => y.t - x.t <= win);
    if (x.type === "for") { out.tras_marcar.total += 1; if (next && next.type === "against") out.tras_marcar.encajamos += 1; }
    else { out.tras_encajar.total += 1; if (next && next.type === "for") out.tras_encajar.respondemos += 1; if (next && next.type === "against") out.tras_encajar.encajamos_otro += 1; }
  });
  return out;
}

/* 4. Goles y asistencias de cada jugador por fase de gol. */
export function crucePlayerFase(matches) {
  const people = new Map();
  const get = (m, id, name) => {
    const p = (m.players || []).find((x) => x.id === id) || {};
    const number = p.number !== undefined ? p.number : null;
    const key = `${number}|${name || p.name || ""}`;
    if (!people.has(key)) people.set(key, { number, name: name || p.name || "", fases: {}, goles: 0, asistencias: 0 });
    return people.get(key);
  };
  (matches || []).forEach((m) => (m.goalEvents || []).forEach((g) => {
    if (g.type !== "for") return;
    const phase = g.phase || "Sin fase";
    const add = (e, k) => { e.fases[phase] = e.fases[phase] || { goles: 0, asistencias: 0 }; e.fases[phase][k] += 1; e[k] += 1; };
    if (g.authorId && !g.ownGoal) add(get(m, g.authorId, g.authorName), "goles");
    if (g.assistId) add(get(m, g.assistId, g.assistName), "asistencias");
  }));
  return [...people.values()].sort((a, b) => b.goles + b.asistencias - (a.goles + a.asistencias));
}

/* 5. Que datos faltan y que significa para comparar este partido. */
export function fiabilidad(m) {
  const h = dataHealth(m);
  const avisos = [];
  const pct = (v) => `${Math.round(v * 100)}%`;
  if (!h.hasRotations) avisos.push("Sin rotaciones registradas: no hay minutos por quinteto ni cargas fiables.");
  if (h.zonedWithZone !== null && h.zonedWithZone < 0.95) avisos.push(`Solo ${pct(h.zonedWithZone)} de las acciones tiene zona: los mapas pueden estar incompletos.`);
  if (h.goalsWithPhase !== null && h.goalsWithPhase < 1) avisos.push(`Solo ${pct(h.goalsWithPhase)} de los goles tiene fase.`);
  if (h.eventsWithTime !== null && h.eventsWithTime < 0.95) avisos.push(`Solo ${pct(h.eventsWithTime)} de los eventos tiene minuto: afecta a goles por tramos y a lo que pasa tras un gol.`);
  h.checks.filter((c) => c.level === "warn").forEach((c) => avisos.push(c.text));
  return { nivel: h.level, avisos };
}

/* 2. Carga y banquillo: minutos jugados, minutos fuera, rachas seguidas en pista. */
export function cargasYBanquillo(m) {
  const dur = matchDurationSeconds(m);
  const st = new Map(stintProfile(m).map((s) => [String(s.playerId), s]));
  const called = Array.isArray(m.convocados) && m.convocados.length ? new Set(m.convocados.map((c) => c.id).filter(Boolean)) : null;
  const rows = (m.players || []).filter((p) => n(p.seconds) > 0 || (called && called.has(p.id))).map((p) => {
    const s = st.get(String(p.id));
    const played = n(p.seconds);
    return { number: p.number !== undefined ? p.number : null, name: p.name || "", played, bench: Math.max(0, dur - played),
      stints: s ? s.count : null, longest: s ? s.max : null, mean: s ? s.mean : null, longStints: s ? s.longStints : null, restMean: s ? s.restMean : null };
  }).sort((a, b) => b.played - a.played);
  return { rows, duracion: dur, sinRotaciones: !(m.rotations || []).length };
}

/* Faltas por parte (solo contadores: no hay minuto de las faltas del rival). */
export const LIMITE_FALTAS = 5; // con 5 acumuladas ya hay "bonus": la 6ª falta de la parte es doble penalti (10 m)
export function faltasPorParte(m) {
  const halves = [...new Set([...Object.keys(m.teamFouls || {}), ...Object.keys(m.rivalTeamFouls || {})].map(Number).filter((h) => h > 0))].sort((a, b) => a - b);
  return halves.map((h) => ({ parte: h, nuestras: n((m.teamFouls || {})[h]), rival: n((m.rivalTeamFouls || {})[h]),
    nosotrosLimite: n((m.teamFouls || {})[h]) >= LIMITE_FALTAS, rivalLimite: n((m.rivalTeamFouls || {})[h]) >= LIMITE_FALTAS }));
}

/* Faltas de equipo con minuto (solo partidos con foulEvents): cuando se llega al limite y que pasa hasta el final de la parte. */
export function faltasEnElTiempo(m) {
  const evs = m.foulEvents || [];
  const goals = (m.goalEvents || []).filter((g) => typeof g.remaining === "number");
  const rows = [];
  ["rival", "us"].forEach((side) => {
    new Set(evs.filter((e) => e.side === side).map((e) => e.half)).forEach((h) => {
      const list = evs.filter((e) => e.side === side && e.half === h).sort((a, b) => b.remaining - a.remaining);
      if (list.length < LIMITE_FALTAS) return;
      const lim = list[LIMITE_FALTAS - 1];
      const after = goals.filter((g) => Number(g.half) === h && g.remaining <= lim.remaining);
      rows.push({ side, half: h, segundosHastaFinal: lim.remaining, faltasTrasLimite: list.length - LIMITE_FALTAS,
        gf: after.filter((g) => g.type === "for").length, ga: after.filter((g) => g.type === "against").length,
        dobles: after.filter((g) => g.type === (side === "rival" ? "for" : "against") && /10M/.test(g.phase || "")).length });
    });
  });
  return { tieneMinutos: evs.length > 0, rows };
}

/* Superioridad por expulsion del rival (2' o hasta marcar). */
export function superioridadRival(m) {
  const ex = m.rivalExpulsionEvents || [];
  const goals = (m.goalEvents || []).filter((g) => typeof g.remaining === "number");
  let seconds = 0, gf = 0, ga = 0, resueltas = 0;
  ex.forEach((e) => {
    const inWin = goals.filter((g) => Number(g.half) === Number(e.half) && g.remaining <= e.remaining && e.remaining - g.remaining <= 120).sort((a, b) => b.remaining - a.remaining);
    const first = inWin.find((g) => g.type === "for");
    const end = first ? first.remaining : Math.max(0, e.remaining - 120);
    seconds += e.remaining - Math.max(0, end);
    const upto = inWin.filter((g) => g.remaining >= end);
    gf += upto.filter((g) => g.type === "for").length; ga += upto.filter((g) => g.type === "against").length;
    if (first) resueltas += 1;
  });
  return { n: ex.length, seconds, gf, ga, resueltas };
}

/* Situaciones numericas. Fases especiales: goles anotados con esa fase.
 * Inferioridad: ESTIMADA con nuestras rojas (2' despues). La superioridad por roja rival no se guarda. */
export function situacionesNumericas(m) {
  const ph = goalsByPhase([m]);
  const fases = SPECIAL_PHASES.map((k) => { const p = ph.get(k) || { favor: 0, contra: 0 }; return { fase: k, favor: p.favor, contra: p.contra }; }).filter((x) => x.favor || x.contra);
  const reds = (m.disciplineEvents || []).filter((d) => d.type === "red" && typeof d.remaining === "number");
  const golesContraTrasRoja = reds.map((r) => (m.goalEvents || []).filter((g) => g.type === "against" && Number(g.half) === Number(r.half) && typeof g.remaining === "number" && r.remaining - g.remaining >= 0 && r.remaining - g.remaining <= 120).length);
  return { fases, rojasPropias: reds.length, golesContraEn2minTrasRoja: golesContraTrasRoja.reduce((a, b) => a + b, 0) };
}

/* 8. Tendencia entre temporadas: media por partido de cada metrica en cada temporada. */
export function tendenciaTemporadas(matches) {
  const by = new Map();
  (matches || []).forEach((m) => { const s = seasonOf(m); if (!by.has(s)) by.set(s, []); by.get(s).push(m); });
  const temporadas = [...by.keys()].sort().map((s) => ({ season: s, n: by.get(s).length, avg: averageMetrics(by.get(s)) }));
  const rows = METRICS.map((d) => {
    const values = temporadas.map((t) => t.avg[d.key]);
    const a = values[values.length - 2], b = values[values.length - 1];
    const delta = temporadas.length < 2 || a === null || a === undefined || b === null || b === undefined ? null : b - a;
    const rel = delta === null ? 0 : Math.abs(delta) / Math.max(Math.abs(a), d.pct ? 0.05 : 1);
    const dir = delta === null || rel < 0.1 ? "igual" : delta > 0 ? "sube" : "baja";
    return { key: d.key, label: d.label, values, delta, dir, good: dir === "igual" ? null : (dir === "sube") === (d.better === "high") };
  });
  const ult = temporadas.slice(-2);
  return { temporadas: temporadas.map(({ season, n: k }) => ({ season, n: k })), rows, pequena: ult.some((t) => t.n < MIN_PARTIDOS_REF) };
}

/* 7. Definicion de cada metrica (que cuenta y que no). */
export const GLOSARIO = {
  gf: "Goles marcados por el equipo (marcador).",
  ga: "Goles encajados (marcador).",
  finishes: "Goles + tiros a puerta + tiros fuera + tiros al palo anotados a jugadores.",
  shotsOn: "Tiros a puerta anotados a jugadores.",
  shotsOff: "Tiros fuera.",
  shotsPost: "Tiros al palo.",
  efficiency: "Goles de jugadores / finalizaciones. Vacío si no hay finalizaciones.",
  turnovers: "Pérdidas de balón anotadas a jugadores.",
  turnoversOwnHalf: "Pérdidas con zona en nuestro campo (filas 1-3 o defensa).",
  recoveries: "Recuperaciones anotadas a jugadores.",
  recoveriesOppHalf: "Recuperaciones con zona en campo rival.",
  recoveryToShot: "Recuperaciones seguidas de un tiro o gol propio en 10 s, en la misma parte.",
  dangerousTurnovers: "Pérdidas en campo propio seguidas de gol rival en 20 s, en la misma parte.",
  fouls: "Faltas cometidas anotadas a jugadores.",
  foulsReceived: "Faltas recibidas anotadas a jugadores.",
  gaLate: "Goles encajados con 5 minutos o menos para acabar la parte (partes 1 y 2).",
  gfLate: "Goles marcados con 5 minutos o menos para acabar la parte (partes 1 y 2).",
  gfEarly: "Goles marcados en los primeros 5 minutos de cada parte (partes 1 y 2).",
  gaEarly: "Goles encajados en los primeros 5 minutos de cada parte (partes 1 y 2).",
  yellow: "Tarjetas amarillas.",
  red: "Tarjetas rojas.",
  savePct: "Paradas / (paradas + goles encajados) de los porteros. Vacío sin datos de portero.",
};

const dorsal = (p) => `J${p.number !== null && p.number !== undefined ? p.number : "?"}`;

/* Contexto ANONIMO para la IA: sin nombres de jugadores ni de rival (solo dorsal). */
export function contextoInforme(m, others = []) {
  const cm = contextoMetricas(m, others);
  const r2 = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
  return {
    partido: { fecha: String(m.date).slice(0, 10), marcador: `${n(m.teamGoals)}-${n(m.rivalScore)}`, partidos_de_referencia: cm[0] ? cm[0].n : 0 },
    metricas: cm.map((c) => ({ metrica: c.label, este_partido: r2(c.value), media_resto: r2(c.avg), tendencia: c.dir, muestra_pequena: c.pequena })),
    segun_marcador: rendimientoPorMarcador(m).rows.map((x) => ({ estado: x.estado, minutos: Math.round(x.seconds / 6) / 10, goles_favor: x.gf, goles_contra: x.ga })),
    tras_un_gol: golesTrasGol(m),
    goles_y_asistencias_por_dorsal: crucePlayerFase([m]).slice(0, 10).map((p) => ({ jugador: dorsal(p), goles: p.goles, asistencias: p.asistencias, fases: p.fases })),
    carga_y_banquillo: cargasYBanquillo(m).rows.slice(0, 14).map((r) => ({ jugador: dorsal(r), minutos_jugados: Math.round(r.played / 6) / 10, minutos_fuera: Math.round(r.bench / 6) / 10, racha_maxima_seg: r.longest })),
    faltas_por_parte: faltasPorParte(m),
    faltas_en_el_tiempo: faltasEnElTiempo(m),
    superioridad_por_expulsion_rival: superioridadRival(m),
    situaciones_numericas: situacionesNumericas(m),
    fiabilidad_datos: fiabilidad(m),
    definiciones: GLOSARIO,
  };
}
