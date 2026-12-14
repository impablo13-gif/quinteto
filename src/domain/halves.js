/* Deshacer un cambio de parte pulsado sin querer: todo lo anotado en la parte
   `from` ocurrio en realidad en `to`, que se habia quedado en `cut` segundos
   jugados. Se traslada (no se borra): reloj, minutos, rotaciones y sucesos. */
import { STAT_KEYS, emptyStats } from "./match.js";

/* Para partidos ya a medias sin el dato guardado: al cambiar de parte se
   cierran las rotaciones en pista, asi que el corte es su marca mas baja. */
export function inferCut(rotations, to, toLen) {
  const ends = (rotations || []).filter((r) => r.half === to).map((r) => r.endRemaining);
  return ends.length ? Math.max(0, toLen - Math.min(...ends)) : 0;
}

export function mergeHalfBack(m, { from, to, cut, fromLen, toLen, fromSeconds }) {
  const conv = (rem) => Math.max(0, toLen - cut - Math.max(0, fromLen - rem));
  const move = (list, field = "remaining") => (list || []).map((e) => (e.half !== from ? e
    : { ...e, half: to, ...(typeof e[field] === "number" ? { [field]: conv(e[field]) } : {}) }));

  const statsByHalf = { ...m.statsByHalf };
  const merged = { ...(statsByHalf[to] || {}) };
  Object.entries(statsByHalf[from] || {}).forEach(([id, s]) => {
    const sum = { ...emptyStats(), ...merged[id] };
    STAT_KEYS.forEach((k) => { sum[k] += s[k] || 0; });
    sum.seconds = Math.min(sum.seconds, toLen);
    merged[id] = sum;
  });
  delete statsByHalf[from];
  statsByHalf[to] = merged;

  const addFouls = (map) => {
    const out = { ...map };
    if (out[from]) out[to] = (out[to] || 0) + out[from];
    delete out[from];
    return out;
  };

  /* Quien seguia en pista al cambiar tiene la rotacion partida en dos: se unen. */
  const rotations = (m.rotations || []).filter((r) => r.half !== from);
  const takeCut = (playerId) => {
    const i = rotations.findIndex((r) => r.half === to && r.playerId === playerId && r.endRemaining === toLen - cut);
    return i < 0 ? null : rotations.splice(i, 1)[0];
  };
  const join = (playerId, startRemaining) => {
    const prev = startRemaining === toLen - cut ? takeCut(playerId) : null;
    return prev ? prev.startRemaining : startRemaining;
  };
  const openStints = (m.openStints || []).map(([id, st]) => (st.half !== from ? [id, st]
    : [id, { half: to, startRemaining: join(id, conv(st.startRemaining)) }]));
  (m.rotations || []).filter((r) => r.half === from).forEach((r) => {
    const endRemaining = conv(r.endRemaining);
    const startRemaining = join(r.playerId, conv(r.startRemaining));
    rotations.push({ ...r, half: to, startRemaining, endRemaining, durationSeconds: Math.max(0, startRemaining - endRemaining) });
  });

  return {
    seconds: Math.min(toLen, cut + fromSeconds),
    statsByHalf, rotations, openStints,
    teamFouls: addFouls(m.teamFouls),
    rivalTeamFouls: addFouls(m.rivalTeamFouls),
    goalEvents: move(m.goalEvents),
    disciplineEvents: move(m.disciplineEvents),
    zonedEvents: move(m.zonedEvents),
    timeouts: move(m.timeouts),
    foulEvents: move(m.foulEvents),
    rivalExpulsionEvents: move(m.rivalExpulsionEvents),
    rivalShots: move(m.rivalShots),
    shortHandedRestrictions: move(m.shortHandedRestrictions, "startRemaining"),
    rivalShortHandedRestrictions: move(m.rivalShortHandedRestrictions, "startRemaining"),
    undoStack: move(m.undoStack),
  };
}
