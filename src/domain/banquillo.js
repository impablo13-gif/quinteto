/* Ayudas de banquillo opcionales: grupos de jugadores, plan de rotaciones,
 * objetivo de minutos y notas para el final del partido. */
const texto = (s, max) => String(s == null ? "" : s).replace(/[<>]/g, "").trim().slice(0, max);
const ids = (v, max = 5) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === "string"))].slice(0, max);

/* ---- Grupos con nombre («Primer cuarteto»), en la config del equipo ---- */
export function normalizarGrupos(raw) {
  const vistos = new Set();
  const out = (Array.isArray(raw) ? raw : []).map((g) => ({ nombre: texto(g && g.nombre, 24), ids: ids(g && g.ids, 4) }))
    .filter((g) => g.nombre && g.ids.length && !vistos.has(g.nombre) && vistos.add(g.nombre)).slice(0, 8);
  return out.length ? out : null;
}
export const SITUACIONES = [["ganando", "Ganando"], ["empatando", "Empatando"], ["perdiendo", "Perdiendo"]];
export function normalizarFinales(raw) {
  const out = {};
  SITUACIONES.forEach(([k]) => { const x = raw && raw[k]; const t = texto(x && x.texto, 240), i = ids(x && x.ids); if (t || i.length) out[k] = { texto: t, ids: i }; });
  return Object.keys(out).length ? out : null;
}
export const situacion = (favor, contra) => (favor > contra ? "ganando" : favor < contra ? "perdiendo" : "empatando");

/* Quinteto resultante de meter un grupo conservando al portero. `sustitutos`:
 * { idNoDisponible: idElegido }. `faltan`: los que hay que sustituir. */
export function meterGrupo({ grupo, onCourt, porteroId, noDisponibles = new Set(), sustitutos = {}, max = 5 }) {
  const faltan = grupo.filter((id) => noDisponibles.has(id));
  const entranGrupo = grupo.map((id) => (noDisponibles.has(id) ? sustitutos[id] : id)).filter((id) => id && id !== porteroId && !noDisponibles.has(id));
  const base = [...(porteroId ? [porteroId] : []), ...new Set(entranGrupo)];
  // Con un grupo de menos de cuatro, completan los que ya estaban.
  const final = [...base, ...onCourt.filter((id) => !base.includes(id))].slice(0, max);
  return { final, entran: final.filter((id) => !onCourt.includes(id)), salen: onCourt.filter((id) => !final.includes(id)), faltan: faltan.filter((id) => !sustitutos[id]) };
}

/* ---- Plan de rotaciones: { cada: minutos, partes: { 1: [[ids], …], 2: … } } ---- */
export const tramosPorParte = (minutos, cada) => Math.max(1, Math.ceil(minutos / cada));
/* Próximo cambio previsto. `hechos`: claves «parte-tramo» ya aplicadas o saltadas. */
export function siguienteCambio({ plan, half, elapsed, onCourt, noDisponibles = new Set(), hechos = [] }) {
  const tramos = plan && plan.partes && plan.partes[half];
  if (!tramos || !tramos.length) return null;
  const c = plan.cada * 60;
  const actual = Math.min(tramos.length - 1, Math.floor(elapsed / c));
  for (let i = actual; i < tramos.length; i += 1) {
    const previsto = tramos[i] || [];
    if (!previsto.length || hechos.includes(`${half}-${i}`)) continue;
    const puede = previsto.filter((id) => !noDisponibles.has(id));
    const entran = puede.filter((id) => !onCourt.includes(id));
    if (!entran.length && puede.length === previsto.length) continue; // ya está ese quinteto
    // Quien falta se cubre con alguien que ya esté en pista: el plan no elige por ti.
    const final = [...puede, ...onCourt.filter((id) => !puede.includes(id))].slice(0, Math.max(onCourt.length, puede.length));
    return { clave: `${half}-${i}`, en: Math.max(0, i * c - elapsed), final, entran, salen: onCourt.filter((id) => !final.includes(id)), afectados: previsto.filter((id) => noDisponibles.has(id)) };
  }
  return null;
}
/* Segundos previstos por jugador en todo el plan. */
export function segundosPrevistos(plan, halfMinutes) {
  const out = {};
  Object.values((plan && plan.partes) || {}).forEach((tramos) => tramos.forEach((lista, i) => {
    const dur = Math.min(plan.cada, halfMinutes - i * plan.cada) * 60;
    if (dur > 0) lista.forEach((id) => { out[id] = (out[id] || 0) + dur; });
  }));
  return out;
}

/* ---- Objetivo de minutos ---- */
export function repartoIgual(jugadores, minutosPartido) {
  const campo = jugadores.filter((p) => !p.isGK), porteros = jugadores.filter((p) => p.isGK);
  const out = {};
  campo.forEach((p) => { out[p.id] = Math.round((minutosPartido * 4) / campo.length); });
  porteros.forEach((p) => { out[p.id] = Math.round(minutosPartido / porteros.length); });
  return out;
}
/* Compara lo jugado con lo que tocaría a estas alturas; margen de minuto y medio. */
export function ritmoObjetivo(objetivoMin, jugadoSeg, transcurridoSeg, totalSeg) {
  if (!(objetivoMin >= 0) || !totalSeg) return null;
  const dif = jugadoSeg - objetivoMin * 60 * Math.min(1, transcurridoSeg / totalSeg);
  return dif < -90 ? "por debajo" : dif > 90 ? "por encima" : "en línea";
}
