import test from "node:test";
import assert from "node:assert/strict";
import { contextoMetricas, rendimientoPorMarcador, golesTrasGol, crucePlayerFase, fiabilidad, contextoInforme, GLOSARIO } from "../src/informeAvanzado.js";
import { METRICS } from "../src/domain/insights.js";

// 2 partes de 20' (1200 s). Gol nuestro al min 5, rival al 6 (1ª parte); rival a los 10' de la 2ª.
const m = {
  date: "2026-02-01", halfLength: 20, teamGoals: 1, rivalScore: 2,
  players: [{ id: "a", name: "Ala Siete", number: 7 }, { id: "b", name: "Pivot Nueve", number: 9 }],
  goalEvents: [
    { type: "for", half: 1, remaining: 900, phase: "ABP", authorId: "a", authorName: "Ala Siete", assistId: "b" },
    { type: "against", half: 1, remaining: 840 },
    { type: "against", half: 2, remaining: 600 },
  ],
};

test("rendimiento por marcador: tiempo y goles en cada estado", () => {
  const { rows } = rendimientoPorMarcador(m);
  const r = Object.fromEntries(rows.map((x) => [x.estado, x]));

  assert.equal(r.Empatando.gf, 1);          // el 1-0 llega con 0-0
  assert.equal(r.Ganando.ga, 1);            // el 1-1 llega ganando
  assert.equal(r.Empatando.ga, 1);          // el 1-2 llega empatando
  assert.equal(r.Ganando.seconds, 60);      // del min 5 al 6
  assert.equal(rows.reduce((s, x) => s + x.seconds, 0), 2400);
});

test("que pasa tras un gol", () => {
  const t = golesTrasGol(m, 120);
  assert.deepEqual(t.tras_marcar, { total: 1, encajamos: 1 });
  assert.equal(t.tras_encajar.total, 2);
  assert.equal(t.tras_encajar.respondemos, 0);
});

test("cruce jugador x fase y contexto con muestra pequena", () => {
  const c = crucePlayerFase([m]);
  assert.equal(c[0].fases.ABP.goles + c[0].fases.ABP.asistencias, 1);
  const cm = contextoMetricas(m, [m, { ...m, date: "2026-01-01", teamGoals: 3 }]);
  const gf = cm.find((x) => x.key === "gf");
  assert.equal(gf.n, 1);
  assert.equal(gf.pequena, true);
  assert.equal(gf.dir, "baja"); // 1 frente a media 3
});

test("el contexto de la IA es anonimo y trae glosario completo", () => {
  const s = JSON.stringify(contextoInforme(m, [m]));
  assert.ok(!s.includes("Ala Siete") && !s.includes("Pivot"));
  assert.ok(s.includes("J7"));
  METRICS.forEach((d) => assert.ok(GLOSARIO[d.key], d.key));
  assert.ok(Array.isArray(fiabilidad(m).avisos));
});
