/* Análisis a fondo sobre lo ya guardado (Análisis › A fondo): línea de tiempo,
 * búsqueda de situaciones, tiempos muertos, tramos seguidos, parejas, rivales,
 * comparación de temporadas, árbitros y contexto.
 * Todo describe lo que pasó: nunca una causa, y siempre con el número de casos. */
import { GOAL_PHASES, GOAL_MOUTH_LABEL } from "./catalog.js";
import { fmtClock, halfLabel } from "./match.js";
import { METRICS, averageMetrics, elapsedIn, evaluateObjectives, halfSeconds, matchMetrics } from "./insights.js";
import { competitionOf, rivalKey, rivalsIn, seasonOf } from "./filters.js";
import { rowKey } from "../jugadores.js";
import { ZONE_LABELS } from "../zonas.js";
import { seasonSummary } from "../analisis.js";

const n = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const porFecha = (a, b) => new Date(a.date) - new Date(b.date);
export const MIN_CASOS = 5;

export const TIPOS = {
  goalFor: "Gol nuestro", goalAgainst: "Gol del rival",
  shotsOn: "Tiro a puerta", shotsOff: "Tiro fuera", shotsPost: "Tiro al palo",
  rivalShot: "Tiro del rival", turnovers: "Pérdida", recoveries: "Recuperación",
  fouls: "Falta cometida", foulsReceived: "Falta recibida", yellow: "Amarilla", red: "Roja",
  timeoutFor: "Tiempo muerto nuestro", timeoutAgainst: "Tiempo muerto rival",
};
const GRUPO = { goalFor: "goles", goalAgainst: "goles", shotsOn: "tiros", shotsOff: "tiros", shotsPost: "tiros", rivalShot: "tiros", turnovers: "perdidas", recoveries: "perdidas", fouls: "tarjetas", foulsReceived: "tarjetas", yellow: "tarjetas", red: "tarjetas", timeoutFor: "tm", timeoutAgainst: "tm" };
export const GRUPOS_LINEA = [["goles", "Goles"], ["tiros", "Tiros"], ["perdidas", "Pérdidas y recuperaciones"], ["tarjetas", "Faltas y tarjetas"], ["tm", "Tiempos muertos"]];
const RES_RIVAL = { out: "fuera", post: "al palo", save: "parada" };
const TIROS_NUESTROS = ["shotsOn", "shotsOff", "shotsPost", "goalFor"];

export function enPista(m, half, remaining) {
  const l = (m.rotations || []).filter((r) => (Number(r.half) || 1) === half && r.startRemaining >= remaining);
  // En el segundo de un cambio cuenta quien entra; si no entró nadie (acabó la parte), quien estaba.
  const dentro = l.filter((r) => r.endRemaining < remaining);
  return [...new Map((dentro.length ? dentro : l.filter((r) => r.endRemaining === remaining)).map((r) => [String(r.playerId), { id: r.playerId, name: r.playerName, number: r.playerNumber }])).values()];
}

/* Todo lo que pasó con minuto, en orden: { kind, grupo, half, t, remaining,
 * jugador, zona, fase, porteria, texto, marcador:[gf,ga] antes, quinteto, ref }.
 * Lo que no tiene minuto no se puede situar y se cuenta en `sinMinuto`. */
export function lineaTiempo(m) {
  const ev = [];
  let sinMinuto = 0;
  const nombre = new Map((m.players || []).map((p) => [String(p.id), p]));
  const quien = (id, name, number) => { const p = nombre.get(String(id)); return id || name ? { id, name: name || (p && p.name) || "?", number: number ?? (p && p.number) } : null; };
  const add = (kind, x, extra = {}) => {
    const half = Number(x.half) || 1, t = elapsedIn(m, half, x.remaining);
    if (t === null) { sinMinuto += 1; return; }
    ev.push({ id: `${kind}-${ev.length}`, kind, grupo: GRUPO[kind], half, t, remaining: x.remaining, zona: x.zone || null, fase: x.phase || null, porteria: x.goalZone || null, jugador: null, ...extra });
  };
  (m.goalEvents || []).forEach((g) => add(g.type === "for" ? "goalFor" : "goalAgainst", g, {
    jugador: g.type === "for" && !g.ownGoal ? quien(g.authorId, g.authorName) : null, asistencia: g.assistName || null,
    dorsalRival: g.dorsalRival || null, ownGoal: !!g.ownGoal, foto: g.onCourt, ref: { lista: "goalEvents", ev: g },
  }));
  (m.zonedEvents || []).forEach((z) => { if (GRUPO[z.key]) add(z.key, z, { jugador: quien(z.playerId, z.playerName, z.playerNumber), ref: { lista: "zonedEvents" } }); });
  (m.disciplineEvents || []).forEach((d) => { if (GRUPO[d.type]) add(d.type, d, { jugador: quien(d.playerId, d.playerName, d.playerNumber), ref: { lista: "disciplineEvents" } }); });
  (m.rivalShots || []).forEach((s) => add("rivalShot", s, { detalle: RES_RIVAL[s.result] || "", dorsalRival: s.dorsalRival || null }));
  (m.timeouts || []).forEach((t) => add(t.team === "for" ? "timeoutFor" : "timeoutAgainst", t));
  ev.sort((a, b) => a.half - b.half || a.t - b.t);
  let gf = 0, ga = 0;
  ev.forEach((e) => {
    e.marcador = [gf, ga];
    if (e.kind === "goalFor") gf += 1; else if (e.kind === "goalAgainst") ga += 1;
    e.quinteto = e.foto && e.foto.length ? e.foto : enPista(m, e.half, e.remaining);
  });
  return { eventos: ev, sinMinuto };
}

export const describir = (e) => [
  TIPOS[e.kind] + (e.ownGoal ? " (en propia)" : e.detalle ? ` (${e.detalle})` : ""),
  e.jugador && `${e.jugador.number ?? ""} ${e.jugador.name}`.trim(), e.asistencia && `asist. ${e.asistencia}`, e.dorsalRival && `rival nº ${e.dorsalRival}`,
  e.fase && (GOAL_PHASES.find((p) => p.key === e.fase) || { label: e.fase }).label, e.zona && ZONE_LABELS[e.zona], e.porteria && `portería: ${GOAL_MOUTH_LABEL[e.porteria] || e.porteria}`,
].filter(Boolean).join(" · ");
export const minutoDe = (e) => `${halfLabel(e.half).replace(" parte", "")} ${fmtClock(e.remaining)}`;

/* Buscador. Filtros opcionales: tipo, fase, zona, desde/hasta (minutos jugados
 * de cada parte), marcador (ganando|empatando|perdiendo), rival, jugador
 * (clave), seguido: { tipo ("tiro"|clave), seg }. */
export function buscarSituaciones(matches, f = {}) {
  const out = [];
  [...(matches || [])].sort(porFecha).forEach((m) => {
    if (f.rival && rivalKey(m.rivalName) !== f.rival) return;
    const { eventos } = lineaTiempo(m);
    eventos.forEach((e, i) => {
      if (f.tipo && (f.tipo === "tiro" ? !TIROS_NUESTROS.includes(e.kind) : e.kind !== f.tipo)) return;
      if (f.fase && e.fase !== f.fase) return;
      if (f.zona && e.zona !== f.zona) return;
      if (f.desde !== undefined && f.desde !== "" && e.t < Number(f.desde) * 60) return;
      if (f.hasta !== undefined && f.hasta !== "" && e.t >= Number(f.hasta) * 60) return;
      const dif = e.marcador[0] - e.marcador[1];
      if (f.marcador && f.marcador !== (dif > 0 ? "ganando" : dif < 0 ? "perdiendo" : "empatando")) return;
      if (f.jugador && !(e.jugador && String(e.jugador.id) === String(f.jugador))) return;
      let despues = null;
      if (f.seguido && f.seguido.tipo) {
        const vale = (k) => (f.seguido.tipo === "tiro" ? TIROS_NUESTROS.includes(k) : k === f.seguido.tipo);
        despues = eventos.slice(i + 1).find((x) => x.half === e.half && x.t - e.t <= Number(f.seguido.seg || 10) && vale(x.kind)) || null;
        if (!despues) return;
      }
      out.push({ ...e, partido: m, despues });
    });
  });
  return out;
}
const csvSeguro = (v) => { const s = String(v ?? ""); const t = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s; return `"${t.replace(/"/g, '""')}"`; };
export function situacionesCsv(lista) {
  const filas = lista.map((e) => [e.partido.date.slice(0, 10), e.partido.rivalName || "Rival", halfLabel(e.half), fmtClock(e.remaining), Math.round(e.t), TIPOS[e.kind], e.jugador ? e.jugador.name : "", e.fase || "", e.zona ? ZONE_LABELS[e.zona] : "", e.marcador.join("-"), e.despues ? `${TIPOS[e.despues.kind]} (+${Math.round(e.despues.t - e.t)} s)` : ""]);
  return "\uFEFF" + [["Fecha", "Rival", "Parte", "Reloj", "Segundo de la parte", "Acción", "Jugador", "Fase", "Zona", "Marcador antes", "Seguido de"], ...filas].map((r) => r.map(csvSeguro).join(";")).join("\r\n");
}

/* Los 3 minutos antes y después de cada tiempo muerto, sin salir de su parte. */
export function efectoTiemposMuertos(matches, ventana = 180) {
  const vacio = () => ({ gf: 0, ga: 0, tiros: 0, tirosRival: 0, perdidas: 0, segundos: 0 });
  const casos = [];
  [...(matches || [])].sort(porFecha).forEach((m) => {
    const { eventos } = lineaTiempo(m);
    eventos.filter((e) => e.grupo === "tm").forEach((tm) => {
      const antes = vacio(), despues = vacio(), largo = halfSeconds(m, tm.half);
      antes.segundos = Math.min(ventana, tm.t); despues.segundos = Math.min(ventana, largo - tm.t);
      eventos.forEach((e) => {
        if (e.half !== tm.half || e.grupo === "tm") return;
        const d = e.t - tm.t;
        const lado = d >= -ventana && d < 0 ? antes : d >= 0 && d <= ventana ? despues : null;
        if (!lado) return;
        // En el mismo segundo del tiempo muerto: lo que ya cuenta el marcador fue antes de pedirlo.
        const donde = d === 0 && eventos.indexOf(e) < eventos.indexOf(tm) ? antes : lado;
        if (e.kind === "goalFor") { donde.gf += 1; donde.tiros += 1; } else if (e.kind === "goalAgainst") { donde.ga += 1; donde.tirosRival += 1; }
        else if (TIROS_NUESTROS.includes(e.kind)) donde.tiros += 1; else if (e.kind === "rivalShot") donde.tirosRival += 1; else if (e.kind === "turnovers") donde.perdidas += 1;
      });
      casos.push({ partido: m, lado: tm.kind === "timeoutFor" ? "for" : "against", tm, antes, despues });
    });
  });
  const suma = (lista, k) => lista.reduce((a, c) => { Object.keys(a).forEach((x) => { a[x] += c[k][x]; }); return a; }, vacio());
  const resumen = (lado) => { const l = casos.filter((c) => c.lado === lado); return { n: l.length, antes: suma(l, "antes"), despues: suma(l, "despues") }; };
  return { casos, propios: resumen("for"), rivales: resumen("against") };
}

/* Rendimiento según lo que se lleva seguido en pista (cada entrada cuenta de cero). */
export const TRAMOS = [[0, 120, "0-2 min"], [120, 240, "2-4 min"], [240, 360, "4-6 min"], [360, Infinity, "más de 6 min"]];
export const MIN_TRAMO = 10 * 60;
export function porTramo(matches, jugador = null) {
  const filas = TRAMOS.map(([, , label]) => ({ label, segundos: 0, turnovers: 0, recoveries: 0, tiros: 0 }));
  const cual = (seg) => TRAMOS.findIndex(([a, b]) => seg >= a && seg < b);
  (matches || []).forEach((m) => {
    const rot = (m.rotations || []).filter((r) => (!jugador || String(r.playerId) === String(jugador)) && r.startRemaining > r.endRemaining);
    rot.forEach((r) => { const d = r.startRemaining - r.endRemaining; TRAMOS.forEach(([a, b], i) => { filas[i].segundos += Math.max(0, Math.min(d, b) - a); }); });
    const suma = (e, key, id) => {
      const r = typeof e.remaining === "number" && rot.find((x) => String(x.playerId) === String(id) && (Number(x.half) || 1) === (Number(e.half) || 1) && x.startRemaining >= e.remaining && x.endRemaining <= e.remaining);
      if (r) filas[cual(r.startRemaining - e.remaining)][key] += 1;
    };
    (m.zonedEvents || []).forEach((z) => suma(z, z.key === "turnovers" || z.key === "recoveries" ? z.key : "tiros", z.playerId));
    (m.goalEvents || []).forEach((g) => { if (g.type === "for" && g.authorId) suma(g, "tiros", g.authorId); });
  });
  return filas.map((f) => ({ ...f, fiable: f.segundos >= MIN_TRAMO, porMinuto: f.segundos >= MIN_TRAMO ? { turnovers: f.turnovers / (f.segundos / 60), recoveries: f.recoveries / (f.segundos / 60), tiros: f.tiros / (f.segundos / 60) } : null }));
}

/* Parejas: segundos juntos (cruce de rotaciones) y goles con los dos en pista. */
export function parejas(matches) {
  const mapa = new Map();
  const get = (a, b) => {
    const [x, y] = [a, b].sort((p, q) => (Number(p.number) || 999) - (Number(q.number) || 999) || p.key.localeCompare(q.key));
    const k = `${x.key}|${y.key}`;
    if (!mapa.has(k)) mapa.set(k, { key: k, a: x, b: y, segundos: 0, favor: 0, contra: 0 });
    return mapa.get(k);
  };
  const ref = (p) => ({ key: rowKey(p), name: p.name, number: p.number });
  [...(matches || [])].sort(porFecha).forEach((m) => {
    const rot = (m.rotations || []).filter((r) => r.startRemaining > r.endRemaining);
    for (let i = 0; i < rot.length; i += 1) for (let j = i + 1; j < rot.length; j += 1) {
      const p = rot[i], q = rot[j];
      if (String(p.playerId) === String(q.playerId) || (Number(p.half) || 1) !== (Number(q.half) || 1)) continue;
      const s = Math.min(p.startRemaining, q.startRemaining) - Math.max(p.endRemaining, q.endRemaining);
      if (s > 0) get(ref({ id: p.playerId, name: p.playerName, number: p.playerNumber }), ref({ id: q.playerId, name: q.playerName, number: q.playerNumber })).segundos += s;
    }
    (m.goalEvents || []).forEach((g) => {
      const l = g.onCourt || [];
      for (let i = 0; i < l.length; i += 1) for (let j = i + 1; j < l.length; j += 1) get(ref(l[i]), ref(l[j]))[g.type === "for" ? "favor" : "contra"] += 1;
    });
  });
  return [...mapa.values()].map((p) => ({ ...p, balance: p.favor - p.contra })).sort((a, b) => b.segundos - a.segundos);
}

/* Hasta 3 objetivos a partir de lo que peor va frente a la propia temporada. */
export function sugerirObjetivos(matches, actuales = [], max = 3) {
  const lista = [...(matches || [])].sort(porFecha);
  if (lista.length < MIN_CASOS) return [];
  const temporada = averageMetrics(lista), ultimos = averageMetrics(lista.slice(-5));
  return METRICS.filter((d) => !actuales.some((o) => o.metric === d.key)).map((d) => {
    const a = temporada[d.key], b = ultimos[d.key];
    if (a === null || b === null) return null;
    const peor = (d.better === "low" ? b - a : a - b) / Math.max(Math.abs(a), d.pct ? 0.05 : 1);
    const value = d.pct ? Math.round(a * 20) / 20 : d.better === "low" ? Math.floor(a) : Math.ceil(a);
    return { metric: d.key, op: d.better === "low" ? "<=" : ">=", value, peor, media: a, reciente: b, label: d.label };
  }).filter((x) => x && x.peor >= 0.1).sort((a, b) => b.peor - a.peor).slice(0, max);
}
/* Cómo fue cada objetivo en los últimos partidos hasta `m` (incluido). */
export function evolucionObjetivos(objetivos, matches, m, cuantos = 5) {
  const hasta = [...(matches || [])].sort(porFecha).filter((x) => new Date(x.date) <= new Date(m.date)).slice(-cuantos);
  return (objetivos || []).map((o) => ({ ...evaluateObjectives([o], m)[0], serie: hasta.map((x) => evaluateObjectives([o], x)[0]) }));
}

/* Nombres de rival que parecen el mismo equipo mal escrito. Solo se propone. */
const RUIDO = new Set(["cd", "fs", "fc", "cf", "ad", "sd", "ud", "club", "futsal", "sala", "futbol", "de", "deportivo"]);
const nucleo = (k) => k.split(" ").filter((w) => !RUIDO.has(w)).join(" ") || k;
const distancia = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
export function rivalesParecidos(matches) {
  const l = rivalsIn(matches), out = [];
  for (let i = 0; i < l.length; i += 1) for (let j = i + 1; j < l.length; j += 1) {
    const a = nucleo(l[i].key), b = nucleo(l[j].key), wa = a.split(" "), wb = b.split(" ");
    // Una sola palabra larga con una letra de más o de menos. «Equipo A» y «Equipo B» son distintos.
    const distintas = wa.length === wb.length ? wa.map((w, k) => [w, wb[k]]).filter(([x, y]) => x !== y) : null;
    if (a === b || (distintas && distintas.length === 1 && Math.min(...distintas[0].map((w) => w.length)) >= 5 && distancia(...distintas[0]) <= 1)) out.push([l[i], l[j]]);
  }
  return out;
}

/* Temporadas a igual número de jornadas, con acumulados. */
export const SERIES = [["puntos", "Puntos"], ["gf", "Goles a favor"], ["ga", "Goles en contra"], ["finishes", "Finalizaciones"], ["turnovers", "Pérdidas"], ["efficiency", "Eficacia (acumulada)"]];
export function compararTemporadas(matches, a, b, competicion = null) {
  const serie = (s) => {
    const l = (matches || []).filter((m) => seasonOf(m) === s && (!competicion || competitionOf(m).toLowerCase() === competicion.toLowerCase())).sort(porFecha);
    let ac = { puntos: 0, gf: 0, ga: 0, finishes: 0, turnovers: 0 };
    return l.map((m) => {
      const x = matchMetrics(m);
      ac = { puntos: ac.puntos + (x.gf > x.ga ? 3 : x.gf === x.ga ? 1 : 0), gf: ac.gf + x.gf, ga: ac.ga + x.ga, finishes: ac.finishes + x.finishes, turnovers: ac.turnovers + x.turnovers };
      return { ...ac, efficiency: ac.finishes ? ac.gf / ac.finishes : null, sinAcciones: !(m.zonedEvents || []).length };
    });
  };
  const A = serie(a), B = serie(b), jornadas = Math.min(A.length, B.length);
  return { a: A, b: B, jornadas, sinAcciones: [A, B].map((l) => l.slice(0, jornadas).filter((x) => x.sinAcciones).length) };
}

export const arbitrosDe = (m) => [...new Set(String((m && m.arbitros) || "").split(/[,;/]| y /).map((s) => s.trim()).filter(Boolean))];
export function porArbitro(matches) {
  const mapa = new Map();
  (matches || []).forEach((m) => arbitrosDe(m).forEach((nombre) => {
    const k = rivalKey(nombre);
    if (!mapa.has(k)) mapa.set(k, { key: k, nombre, partidos: [], partes: [1, 2].map(() => ({ nuestras: 0, rival: 0, amarillas: 0, rojas: 0 })), expulsionesRival: 0 });
    const r = mapa.get(k);
    r.partidos.push(m);
    [1, 2].forEach((h) => {
      const p = r.partes[h - 1];
      p.nuestras += n(Number((m.teamFouls || {})[h])); p.rival += n(Number((m.rivalTeamFouls || {})[h]));
      (m.disciplineEvents || []).forEach((d) => { if ((Number(d.half) || 1) === h) { if (d.type === "yellow") p.amarillas += 1; if (d.type === "red") p.rojas += 1; } });
    });
    r.expulsionesRival += (m.rivalExpulsionEvents || []).length;
  }));
  return [...mapa.values()].sort((a, b) => b.partidos.length - a.partidos.length || a.nombre.localeCompare(b.nombre, "es"));
}

/* Medias por contexto. Lo que no está anotado va a «Sin anotar», no se adivina. */
export const CONTEXTOS = [["localia", "Casa o fuera"], ["franja", "Franja horaria"], ["descanso", "Días desde el partido anterior"], ["pabellon", "Pabellón"]];
export function porContexto(matches, tipo) {
  const lista = [...(matches || [])].sort(porFecha);
  const grupoDe = (m, i) => {
    if (tipo === "localia") return { casa: "En casa", fuera: "Fuera", neutral: "Pista neutral" }[m.localia] || "Sin anotar";
    if (tipo === "pabellon") return String(m.venue || "").trim() || "Sin anotar";
    if (tipo === "franja") { const h = parseInt(String(m.startTime || ""), 10); return Number.isNaN(h) ? "Sin anotar" : h < 14 ? "Mañana (antes de las 14 h)" : h < 20 ? "Tarde (14-20 h)" : "Noche (desde las 20 h)"; }
    if (!i) return "Primer partido";
    const d = Math.round((new Date(m.date) - new Date(lista[i - 1].date)) / 86400000);
    return d <= 3 ? "3 días o menos" : d <= 7 ? "4 a 7 días" : "Más de 7 días";
  };
  const mapa = new Map();
  lista.forEach((m, i) => { const g = grupoDe(m, i); if (!mapa.has(g)) mapa.set(g, []); mapa.get(g).push(m); });
  return [...mapa.entries()].map(([grupo, l]) => ({ grupo, n: l.length, fiable: l.length >= MIN_CASOS, medias: averageMetrics(l), resumen: seasonSummary(l) })).sort((a, b) => b.n - a.n);
}
