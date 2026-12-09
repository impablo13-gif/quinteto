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

import { cargasYBanquillo, faltasPorParte, situacionesNumericas, tendenciaTemporadas } from "../src/informeAvanzado.js";

test("carga y banquillo: fuera = duracion - jugado", () => {
  const mm = { ...m, players: [{ id: "a", name: "A", number: 7, seconds: 600 }, { id: "b", name: "B", number: 9, seconds: 0 }], convocados: [{ id: "a" }, { id: "b" }] };
  const c = cargasYBanquillo(mm);
  assert.equal(c.duracion, 2400);
  assert.equal(c.rows.find((r) => r.number === 7).bench, 1800);
  assert.equal(c.rows.length, 2);
  assert.equal(c.sinRotaciones, true);
});

test("faltas por parte y limite", () => {
  const f = faltasPorParte({ teamFouls: { 1: 6, 2: 2 }, rivalTeamFouls: { 1: 3 } });
  assert.deepEqual(f.map((x) => [x.parte, x.nuestras, x.rival, x.nosotrosLimite, x.rivalLimite]), [[1, 6, 3, true, false], [2, 2, 0, false, false]]);
});

test("situaciones: goles en contra en 2' tras roja propia", () => {
  const s = situacionesNumericas({ ...m, disciplineEvents: [{ type: "red", half: 1, remaining: 900 }], goalEvents: [{ type: "against", half: 1, remaining: 840 }, { type: "against", half: 1, remaining: 600 }] });
  assert.equal(s.rojasPropias, 1);
  assert.equal(s.golesContraEn2minTrasRoja, 1);
});

test("tendencia entre temporadas: agrupa por temporada y compara las dos ultimas", () => {
  const a = { ...m, date: "2025-10-01T10:00:00Z", teamGoals: 2 };
  const b = { ...m, date: "2026-10-01T10:00:00Z", teamGoals: 4 };
  const t = tendenciaTemporadas([a, b]);
  assert.deepEqual(t.temporadas.map((x) => x.season), ["2025-26", "2026-27"]);
  const gf = t.rows.find((r) => r.key === "gf");
  assert.equal(gf.dir, "sube");
  assert.equal(t.pequena, true);
  assert.equal(tendenciaTemporadas([a]).rows[0].delta, null);
});

import { faltasEnElTiempo, superioridadRival } from "../src/informeAvanzado.js";

test("faltas con minuto: el rival llega a 5 y se mide lo que pasa despues", () => {
  const ev = [1100, 1000, 900, 800, 700, 600, 500].map((remaining, i) => ({ id: "f" + i, side: "rival", half: 1, remaining }));
  const r = faltasEnElTiempo({ foulEvents: ev, goalEvents: [
    { type: "for", half: 1, remaining: 800, phase: "ABP" },
    { type: "for", half: 1, remaining: 650, phase: "10M (Doble penalti)" },
    { type: "against", half: 1, remaining: 300 },
  ] });
  assert.equal(r.tieneMinutos, true);
  assert.deepEqual(r.rows[0], { side: "rival", half: 1, segundosHastaFinal: 700, faltasTrasLimite: 2, gf: 1, ga: 1, dobles: 1 });
  assert.equal(faltasEnElTiempo({ foulEvents: ev.slice(0, 4) }).rows.length, 0);
  assert.equal(faltasEnElTiempo({}).tieneMinutos, false);
});

test("superioridad por expulsion rival: dura 2' o hasta marcar", () => {
  const s = superioridadRival({ rivalExpulsionEvents: [{ id: "x", half: 1, remaining: 900 }], goalEvents: [
    { type: "against", half: 1, remaining: 880 }, { type: "for", half: 1, remaining: 840 }, { type: "against", half: 1, remaining: 800 },
  ] });
  assert.deepEqual(s, { n: 1, seconds: 60, gf: 1, ga: 1, resueltas: 1 });
  assert.equal(superioridadRival({}).n, 0);
});
