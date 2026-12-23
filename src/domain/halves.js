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
    tagEvents: move(m.tagEvents),
    timeouts: move(m.timeouts),
    foulEvents: move(m.foulEvents),
    rivalExpulsionEvents: move(m.rivalExpulsionEvents),
    rivalShots: move(m.rivalShots),
    shortHandedRestrictions: move(m.shortHandedRestrictions, "startRemaining"),
    rivalShortHandedRestrictions: move(m.rivalShortHandedRestrictions, "startRemaining"),
    undoStack: move(m.undoStack),
  };
}

/* ---- Partido ya guardado ---------------------------------------------------
   La 1a se cerro antes de tiempo y lo primero anotado como 2a aun era 1a. */
const savedLen = (m) => (Number(m.halfLength) || 20) * 60;
const rots = (m, half) => (m.rotations || []).filter((r) => r.half === half);

/* null si no hay nada que corregir. cut = jugado en la 1a al cerrarla; max =
   lo mas de la 2a que puede pertenecer a la 1a. */
export function savedHalfCut(m) {
  const len = savedLen(m);
  const cut = inferCut(m.rotations, 1, len);
  const second = rots(m, 2);
  if (cut <= 0 || cut >= len || !second.length) return null;
  const played2 = len - Math.min(...second.map((r) => r.endRemaining));
  return { len, cut, played2, max: Math.min(len - cut, played2) };
}

/* Los primeros `x` segundos de la 2a pasan a la 1a; el resto sigue en la 2a con
   el reloj recolocado. Los totales del partido no cambian.
   shortcut: lo anotado sin minuto (p. ej. paradas) se queda en la 2a salvo que
   pase la parte entera; habria que guardar su minuto para repartirlo. */
export function fixSavedHalf(m, x) {
  const info = savedHalfCut(m);
  if (!info || x <= 0) return m;
  const { len, cut, played2 } = info;
  const all = x >= played2;
  const moved = [];
  const place = (list, name) => list && list.map((e) => {
    if (e.half !== 2 || typeof e.remaining !== "number") return e;
    const elapsed = len - e.remaining;
    if (elapsed > x) return { ...e, remaining: Math.min(len, e.remaining + x) };
    moved.push([name, e]);
    return { ...e, half: 1, remaining: Math.max(0, len - cut - elapsed) };
  });

  const seconds = {};
  const rotations = rots(m, 1).map((r) => ({ ...r }));
  const piece = (r, half, start, end, id) => ({ ...r, id, half, startRemaining: start, endRemaining: end, durationSeconds: Math.max(0, start - end) });
  const kept = [];
  rots(m, 2).forEach((r) => {
    const a = len - r.startRemaining;
    const b = len - r.endRemaining;
    if (a < x) {
      const start = Math.max(0, len - cut - a);
      const end = Math.max(0, len - cut - Math.min(b, x));
      seconds[r.playerId] = (seconds[r.playerId] || 0) + (start - end);
      const prev = rotations.find((p) => p.playerId === r.playerId && p.endRemaining === start);
      if (prev) Object.assign(prev, piece(prev, 1, prev.startRemaining, end, prev.id));
      else rotations.push(piece(r, 1, start, end, r.id));
    }
    if (b > x) kept.push(piece(r, 2, len - Math.max(0, a - x), len - (b - x), a < x ? `${r.id}-2` : r.id));
  });
  rotations.push(...kept, ...(m.rotations || []).filter((r) => r.half > 2));

  const out = { ...m, rotations };
  ["goalEvents", "disciplineEvents", "zonedEvents", "timeouts", "foulEvents", "rivalExpulsionEvents", "rivalShots", "tagEvents"].forEach((name) => {
    if (m[name]) out[name] = place(m[name], name);
  });

  /* Contadores por jugador que acompanan a lo trasladado. Las faltas salen en
     disciplina y en zonas: se cuentan una sola vez. */
  const counts = {};
  const add = (id, key) => { if (id) { counts[id] = counts[id] || {}; counts[id][key] = (counts[id][key] || 0) + 1; } };
  moved.forEach(([name, e]) => {
    if (name === "goalEvents" && e.type === "for") { add(e.authorId, "goals"); add(e.assistId, "assists"); }
    if (name === "disciplineEvents") add(e.playerId, e.type);
    if (name === "zonedEvents" && e.key !== "fouls" && e.key !== "foulsReceived") add(e.playerId, e.key);
  });

  const rows = (h) => ((m.halves || []).find((d) => d.half === h) || { players: [] }).players;
  const first = new Map(rows(1).map((p) => [p.id, { ...p }]));
  const second = rows(2).map((p) => {
    const from = { ...p };
    const to = first.get(p.id) || { ...p, ...emptyStats() };
    first.set(p.id, to);
    STAT_KEYS.forEach((k) => {
      const want = k === "seconds" ? seconds[p.id] : all ? p[k] : counts[p.id] && counts[p.id][k];
      const n = Math.min(want || 0, p[k] || 0);
      from[k] = (p[k] || 0) - n;
      to[k] = (to[k] || 0) + n;
    });
    return from;
  });
  out.halves = (m.halves || []).map((d) => (d.half === 1 ? { ...d, players: [...first.values()] } : d.half === 2 ? { ...d, players: second } : d));

  [["teamFouls", "us"], ["rivalTeamFouls", "rival"]].forEach(([field, side]) => {
    const map = { ...(m[field] || {}) };
    const n = all ? map[2] || 0 : Math.min(map[2] || 0, moved.filter(([name, e]) => name === "foulEvents" && e.side === side).length);
    if (!n) return;
    map[1] = (map[1] || 0) + n;
    map[2] -= n;
    out[field] = map;
  });
  return out;
}
