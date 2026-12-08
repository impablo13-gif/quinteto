import test from "node:test";
import assert from "node:assert/strict";
import { quintetPerformance } from "../src/analisis.js";

const P = (id) => ({ id, name: `J${id}`, number: Number(id) });
const rot = (id, half, s, e) => ({ playerId: id, half, startRemaining: s, endRemaining: e });
// 1ª parte: A,B,C,D,E juntos de 1200 a 600; luego F sustituye a E de 600 a 0.
const m = {
  players: ["a", "b", "c", "d", "e", "f"].map(P),
  rotations: [
    ...["a", "b", "c", "d"].map((id) => rot(id, 1, 1200, 0)),
    rot("e", 1, 1200, 600), rot("f", 1, 600, 0),
  ],
  goalEvents: [
    { type: "for", half: 1, remaining: 900, onCourt: ["a", "b", "c", "d", "e"].map(P) },
    { type: "against", half: 1, remaining: 300, onCourt: ["a", "b", "c", "d", "f"].map(P) },
  ],
};

test("minutos reales por quinteto exacto y goles con ese grupo", () => {
  const q = quintetPerformance([m]);
  assert.equal(q.length, 2);
  const abcde = q.find((x) => x.key === "a|b|c|d|e");
  assert.equal(abcde.seconds, 600);
  assert.equal(abcde.favor, 1);
  assert.equal(abcde.contra, 0);
  assert.equal(abcde.favorPer40, 4); // 1 gol en 10 min = 4 por 40
  const abcdf = q.find((x) => x.key === "a|b|c|d|f");
  assert.equal(abcdf.seconds, 600);
  assert.equal(abcdf.contra, 1);
});

test("gol sin rotaciones: aparece sin minutos, nunca se inventan", () => {
  const q = quintetPerformance([{ players: [], rotations: [], goalEvents: m.goalEvents }]);
  assert.ok(q.every((x) => x.seconds === 0 && x.noMinutes));
});

test("sin datos: vacio", () => assert.deepEqual(quintetPerformance([]), []));
