import test from "node:test";
import assert from "node:assert/strict";
import { canRevertSub, clockState, revertSub } from "../src/domain/cambios.js";
import { describeLastRecord } from "../src/live/lastRecord.js";

// A juega 100 s (de 1200 a 1100), entra B y pasan 40 s (quedan 1060).
const sub = { kind: "sub", inId: "B", outId: "A", half: 1, outStint: { half: 1, startRemaining: 1200 }, rotationId: "r1", keeperId: null };
const state = () => ({
  statsByHalf: { 1: { A: { seconds: 100, goals: 1 }, B: { seconds: 40, fouls: 2 }, C: { seconds: 140 } } },
  rotations: [{ id: "r0" }, { id: "r1" }],
  openStints: new Map([["B", { half: 1, startRemaining: 1100 }], ["C", { half: 1, startRemaining: 1200 }]]),
  onCourt: ["C", "B"], half: 1, remaining: 1060,
});

test("revertir un cambio devuelve los minutos exactos y no toca goles ni faltas", () => {
  const s = state();
  assert.equal(canRevertSub(sub, s), true);
  const r = revertSub(sub, s);
  assert.deepEqual(r.statsByHalf[1], { A: { seconds: 140, goals: 1 }, B: { seconds: 0, fouls: 2 }, C: { seconds: 140 } });
  assert.deepEqual(r.rotations, [{ id: "r0" }]);
  assert.deepEqual(r.onCourt, ["C", "A"]); // recupera su sitio
  assert.deepEqual([...r.openStints.keys()].sort(), ["A", "C"]);
  assert.equal(r.openStints.get("A").startRemaining, 1200); // un solo tramo
});

test("no se revierte si ya cambió la parte o el cinco", () => {
  assert.equal(canRevertSub(sub, { ...state(), half: 2 }), false);
  assert.equal(canRevertSub(sub, { ...state(), onCourt: ["C", "D"] }), false);
  assert.equal(canRevertSub(sub, { ...state(), onCourt: ["C", "B", "A"] }), false);
});

test("la franja «Último» explica el cambio", () => {
  const r = describeLastRecord(sub, { players: [{ id: "A", number: 7, name: "Ana" }, { id: "B", number: 9, name: "Bea" }] });
  assert.deepEqual([r.label, r.detail], ["Cambio", "entra 9 · Bea, sale 7 · Ana"]);
});

test("estado del reloj en palabras", () => {
  const c = (o) => clockState({ running: false, half: 1, seconds: 0, remaining: 1200, started: false, ...o });
  assert.equal(c({}), "Sin empezar");
  assert.equal(c({ running: true }), "Corriendo");
  assert.equal(c({ seconds: 5, started: true }), "Pausado");
  assert.equal(c({ seconds: 1200, remaining: 0 }), "Descanso");
  assert.equal(c({ half: 2, started: true }), "Descanso");
  assert.equal(c({ half: 2, seconds: 1200, remaining: 0 }), "Tiempo cumplido");
});
