import test from "node:test";
import assert from "node:assert/strict";
import { inferCut, mergeHalfBack } from "../src/domain/halves.js";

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
