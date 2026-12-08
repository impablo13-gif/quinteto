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
