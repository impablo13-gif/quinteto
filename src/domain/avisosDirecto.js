/* Avisos DURANTE el partido (no bloquean nada, solo recuerdan).
 * Entrada: estado en directo. Salida: lista de { key, text }. */
export const IDLE_SECONDS = 4 * 60;

export function avisosDirecto({ running, idleSeconds = 0, goalEvents = [], teamGoals = 0, rivalScore = 0 } = {}) {
  const out = [];
  if (running && idleSeconds >= IDLE_SECONDS) {
    out.push({ key: "idle", text: `Llevas ${Math.floor(idleSeconds / 60)} min sin anotar nada. ¿Se te ha pasado algo?` });
  }
  const noPhase = goalEvents.filter((g) => !g.phase).length;
  if (noPhase) out.push({ key: "phase", text: `${noPhase} gol${noPhase === 1 ? "" : "es"} sin fase: complétalo en «Editar» cuando puedas.` });
  const forEv = goalEvents.filter((g) => g.type === "for").length;
  const agEv = goalEvents.filter((g) => g.type === "against").length;
  if (forEv !== teamGoals || agEv !== rivalScore) {
    out.push({ key: "score", text: `El marcador (${teamGoals}-${rivalScore}) no coincide con los goles anotados (${forEv}-${agEv}).` });
  }
  return out;
}

/* Resumen de «lo que tengo» para el cierre del partido. */
/* Ayudante de banquillo (opcional): relevos, límite de faltas y cinco que está encajando. */
export const STINT_SECONDS = 5 * 60; // más seguido que esto, propone relevo
export function avisosBanquillo({ enPista = [], tramos = {}, faltas = 0, faltasRival = 0, limiteDoble = 6, goalEvents = [] } = {}) {
  const out = [];
  enPista.filter((p) => !p.isGK && (tramos[p.id] || 0) >= STINT_SECONDS)
    .forEach((p) => out.push({ key: `tramo-${p.id}`, text: `${p.name} lleva ${Math.floor(tramos[p.id] / 60)} min seguidos.` }));
  if (faltas === limiteDoble - 1) out.push({ key: "faltas", text: `Lleváis ${faltas} faltas: la siguiente es doble penalti.` });
  if (faltasRival === limiteDoble - 1) out.push({ key: "faltas-rival", text: `El rival lleva ${faltasRival} faltas: la siguiente es doble penalti a favor.` });
  if (enPista.length) {
    const ids = enPista.map((p) => p.id).sort().join();
    const encajados = goalEvents.filter((g) => g.type === "against" && (g.onCourt || []).map((p) => p.id).sort().join() === ids).length;
    if (encajados >= 2) out.push({ key: "quinteto", text: `Este quinteto ya ha encajado ${encajados} goles.` });
  }
  return out;
}

export function resumenCierre({ players = [], stats = {}, teamGoals = 0, rivalScore = 0, goalEvents = [] } = {}) {
  const sum = (k) => players.reduce((s, p) => s + ((stats[p.id] && stats[p.id][k]) || 0), 0);
  const played = players.filter((p) => ((stats[p.id] && stats[p.id].seconds) || 0) > 0).length;
  return [
    ["Marcador", `${teamGoals}-${rivalScore}`],
    ["Goles anotados con detalle", `${goalEvents.length}`],
    ["Tiros a puerta", sum("shotsOn")],
    ["Pérdidas / recuperaciones", `${sum("turnovers")} / ${sum("recoveries")}`],
    ["Faltas (jugadores)", sum("fouls")],
    ["Jugadores con minutos", played],
  ];
}
