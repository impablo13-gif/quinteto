import test from "node:test";
import assert from "node:assert/strict";
import { preguntar, interpretar, findMetric } from "../src/asistente.js";
import { matchMetrics } from "../src/domain/insights.js";
import * as fx from "./fixtures/partidos.js";

const m = (fx.completo && (fx.completo.match || fx.completo)) || Object.values(fx)[0];
const matches = [{ ...m, date: "2026-01-10" }, { ...m, date: "2026-01-17" }, { ...m, date: "2026-01-24" }];

test("interpreta metricas, quintetos y participacion", () => {
  assert.equal(findMetric("Recuperaciones en los ultimos 5 partidos"), "recoveries");
  assert.equal(findMetric("goles en contra"), "ga");
  assert.deepEqual(interpretar("Pérdidas últimos 3"), { tool: "metricaPorPartido", params: { key: "turnovers", n: 3 } });
  assert.equal(interpretar("¿Qué quintetos hemos usado?").tool, "quintetos");
  assert.equal(interpretar("quien ha participado mas").tool, "participacion");
});

test("los numeros salen de las estadisticas deterministas y se limita a lo guardado", () => {
  const r = preguntar("recuperaciones ultimos 5 partidos", matches);
  assert.equal(r.ok, true);
  assert.equal(r.rows.length, 3);
  assert.equal(r.rows[0][2], String(matchMetrics(m).recoveries).replace(".", ","));
  assert.match(r.notes[0], /Solo hay 3/);
});

test("peticion no entendida o sin datos: no inventa", () => {
  assert.equal(preguntar("borra todos los partidos", matches).ok, false);
  assert.equal(preguntar("recuperaciones", []).ok, false);
  assert.equal(preguntar("resumen", matches).ok, true);
});
