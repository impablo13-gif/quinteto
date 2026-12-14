import test from "node:test";
import assert from "node:assert/strict";
import { avisosDirecto, resumenCierre, IDLE_SECONDS } from "../src/domain/avisosDirecto.js";

test("aviso de inactividad solo con el reloj en marcha y tras el umbral", () => {
  assert.equal(avisosDirecto({ running: true, idleSeconds: IDLE_SECONDS }).some((a) => a.key === "idle"), true);
  assert.equal(avisosDirecto({ running: true, idleSeconds: IDLE_SECONDS - 60 }).length, 0);
  assert.equal(avisosDirecto({ running: false, idleSeconds: 9999 }).length, 0);
});

test("avisa de goles sin fase y de marcador incoherente", () => {
  const goals = [{ type: "for", phase: "" }, { type: "for", phase: "abp" }];
  const k = avisosDirecto({ running: false, goalEvents: goals, teamGoals: 3, rivalScore: 0 }).map((a) => a.key);
  assert.deepEqual(k, ["phase", "score"]);
  assert.equal(avisosDirecto({ running: false, goalEvents: [{ type: "for", phase: "abp" }], teamGoals: 1, rivalScore: 0 }).length, 0);
});

test("resumen de cierre suma estadisticas reales", () => {
  const r = Object.fromEntries(resumenCierre({ players: [{ id: "a" }, { id: "b" }], stats: { a: { shotsOn: 2, seconds: 60 }, b: { shotsOn: 1, turnovers: 3 } }, teamGoals: 2, rivalScore: 1, goalEvents: [{}, {}] }));
  assert.equal(r["Marcador"], "2-1");
  assert.equal(r["Tiros a puerta"], 3);
  assert.equal(r["Jugadores con minutos"], 1);
});

test("ayudante de banquillo: tramo largo, faltas al límite y quinteto que encaja", async () => {
  const { avisosBanquillo, STINT_SECONDS } = await import("../src/domain/avisosDirecto.js");
  const enPista = [{ id: "a", name: "Ana" }, { id: "g", name: "Gol", isGK: true }];
  const gol = { type: "against", onCourt: [{ id: "g" }, { id: "a" }] };
  const k = avisosBanquillo({ enPista, tramos: { a: STINT_SECONDS, g: 9999 }, faltas: 5, faltasRival: 2, goalEvents: [gol, gol] }).map((x) => x.key);
  assert.deepEqual(k, ["tramo-a", "faltas", "quinteto"]);
  assert.equal(avisosBanquillo().length, 0);
});
