import test from "node:test";
import assert from "node:assert/strict";
import { fixSavedHalf, inferCut, mergeHalfBack, savedHalfCut } from "../src/domain/halves.js";

// 1ª parte de 20' cortada sin querer en el minuto 15; 2 minutos anotados en la 2ª.
const base = {
  statsByHalf: { 1: { a: { seconds: 900 }, b: { seconds: 900 } }, 2: { a: { seconds: 120, goals: 1 }, b: { seconds: 60 } } },
  rotations: [
    { playerId: "a", half: 1, startRemaining: 1200, endRemaining: 300, durationSeconds: 900 },
    { playerId: "b", half: 1, startRemaining: 1200, endRemaining: 300, durationSeconds: 900 },
    { playerId: "b", half: 2, startRemaining: 1200, endRemaining: 1140, durationSeconds: 60 },
  ],
  openStints: [["a", { half: 2, startRemaining: 1200 }], ["c", { half: 2, startRemaining: 1140 }]],
  teamFouls: { 1: 2, 2: 1 }, rivalTeamFouls: {},
  goalEvents: [{ half: 2, remaining: 1100 }],
};
const out = mergeHalfBack(base, { from: 2, to: 1, cut: 900, fromLen: 1200, toLen: 1200, fromSeconds: 120 });

test("volver a la 1ª suma reloj, minutos, faltas y goles sin descuadres", () => {
  assert.equal(out.seconds, 1020);
  assert.equal(out.statsByHalf[1].a.seconds, 1020);
  assert.equal(out.statsByHalf[1].a.goals, 1);
  assert.equal(out.statsByHalf[1].b.seconds, 960);
  assert.equal(out.statsByHalf[2], undefined);
  assert.deepEqual(out.teamFouls, { 1: 3 });
  assert.deepEqual(out.goalEvents, [{ half: 1, remaining: 200 }]);
});

test("las rotaciones partidas por el cambio se vuelven a unir", () => {
  assert.deepEqual(out.openStints, [["a", { half: 1, startRemaining: 1200 }], ["c", { half: 1, startRemaining: 240 }]]);
  assert.deepEqual(out.rotations, [{ playerId: "b", half: 1, startRemaining: 1200, endRemaining: 240, durationSeconds: 960 }]);
});

test("sin dato guardado, el corte sale de las rotaciones", () => {
  assert.equal(inferCut(base.rotations, 1, 1200), 900);
  assert.equal(inferCut([], 1, 1200), 0);
});

// Guardado: 1ª cerrada en el minuto 15; la "2ª" corrio 25-... 12 min: 5 eran de la 1ª.
const row = (id, seconds, extra = {}) => ({ id, seconds, goals: 0, assists: 0, turnovers: 0, saves: 0, fouls: 0, ...extra });
const saved = {
  halfLength: 20,
  players: [row("a", 1620, { goals: 1, turnovers: 1 })],
  halves: [{ half: 1, players: [row("a", 900)] }, { half: 2, players: [row("a", 720, { goals: 1, turnovers: 1, saves: 2 })] }],
  rotations: [
    { id: "r1", playerId: "a", half: 1, startRemaining: 1200, endRemaining: 300, durationSeconds: 900 },
    { id: "r2", playerId: "a", half: 2, startRemaining: 1200, endRemaining: 480, durationSeconds: 720 },
  ],
  goalEvents: [{ half: 2, type: "for", authorId: "a", remaining: 1100 }],
  zonedEvents: [{ half: 2, key: "turnovers", playerId: "a", remaining: 600 }],
  teamFouls: { 2: 1 }, foulEvents: [{ half: 2, side: "us", remaining: 1000 }],
};

test("partido guardado: se reparte bien entre partes sin tocar los totales", () => {
  assert.deepEqual(savedHalfCut(saved), { len: 1200, cut: 900, played2: 720, max: 300 });
  const f = fixSavedHalf(saved, 300);
  assert.equal(f.halves[0].players[0].seconds, 1200);
  assert.equal(f.halves[1].players[0].seconds, 420);
  assert.equal(f.halves[0].players[0].goals, 1);
  assert.equal(f.halves[1].players[0].turnovers, 1);
  assert.equal(f.halves[1].players[0].saves, 2);
  assert.deepEqual(f.goalEvents[0], { half: 1, type: "for", authorId: "a", remaining: 200 });
  assert.equal(f.zonedEvents[0].remaining, 900);
  assert.deepEqual(f.teamFouls, { 1: 1, 2: 0 });
  assert.deepEqual(f.rotations.map((r) => [r.half, r.startRemaining, r.endRemaining]), [[1, 1200, 0], [2, 1200, 780]]);
  assert.equal(f.players, saved.players);
  assert.equal(savedHalfCut(f), null);
});
