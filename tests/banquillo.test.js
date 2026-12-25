import test from "node:test";
import assert from "node:assert/strict";
import { estadoTanda, nuevaTanda, textoTanda, turno } from "../src/domain/tanda.js";
import { meterGrupo, normalizarGrupos, repartoIgual, ritmoObjetivo, segundosPrevistos, siguienteCambio } from "../src/domain/banquillo.js";
import { mismoRival, resumenDorsales, tirosRival } from "../src/domain/rival.js";
import { interpretar } from "../src/domain/voz.js";
import { avisosBanquillo } from "../src/domain/avisosDirecto.js";

const tira = (t, s) => [...s].forEach((c) => t.lanzamientos.push({ lado: turno(t), res: c === "g" ? "gol" : "fuera" }));
test("tanda: se decide antes de acabar, en muerte súbita y sin tocar el marcador", () => {
  const t = nuevaTanda({ iniciales: 3 });
  assert.equal(estadoTanda(t).decidida, false);
  tira(t, "gfgf"); // 2-0 con uno por tirar cada uno
  assert.deepEqual(estadoTanda(t), { favor: 2, contra: 0, decidida: true, ganador: "for" });
  const s = nuevaTanda({ iniciales: 2, empieza: "against" });
  tira(s, "gggg"); assert.equal(estadoTanda(s).decidida, false);
  tira(s, "f"); assert.equal(estadoTanda(s).decidida, false); // aún le toca al otro
  tira(s, "g"); assert.equal(estadoTanda(s).ganador, "for");
  assert.equal(textoTanda({ tanda: s }), " (3-2 pen.)");
  assert.equal(textoTanda({}), "");
});

test("grupos: conserva al portero, completa y pide sustituto", () => {
  assert.deepEqual(normalizarGrupos([{ nombre: " A ", ids: ["a", "a", "b"] }, { nombre: "", ids: ["c"] }, { nombre: "A", ids: ["z"] }]), [{ nombre: "A", ids: ["a", "b"] }]);
  const r = meterGrupo({ grupo: ["e", "f", "g", "h"], onCourt: ["p", "a", "b", "c", "d"], porteroId: "p", noDisponibles: new Set(["h"]) });
  assert.deepEqual(r.faltan, ["h"]);
  const s = meterGrupo({ grupo: ["e", "f", "g", "h"], onCourt: ["p", "a", "b", "c", "d"], porteroId: "p", noDisponibles: new Set(["h"]), sustitutos: { h: "a" } });
  assert.deepEqual(s, { final: ["p", "e", "f", "g", "a"], entran: ["e", "f", "g"], salen: ["b", "c", "d"], faltan: [] });
});

test("plan: próximo cambio, saltados, expulsados y minutos previstos", () => {
  const plan = { cada: 5, partes: { 1: [["p", "a", "b", "c", "d"], ["p", "e", "f", "c", "d"]] } };
  const base = { plan, half: 1, onCourt: ["p", "a", "b", "c", "d"] };
  const n = siguienteCambio({ ...base, elapsed: 200 });
  assert.equal(n.en, 100); assert.deepEqual(n.entran, ["e", "f"]); assert.deepEqual(n.salen, ["a", "b"]);
  assert.equal(siguienteCambio({ ...base, elapsed: 310 }).en, 0);
  assert.equal(siguienteCambio({ ...base, elapsed: 310, hechos: ["1-1"] }), null);
  const x = siguienteCambio({ ...base, elapsed: 310, noDisponibles: new Set(["e"]) });
  assert.deepEqual(x.afectados, ["e"]); assert.equal(x.entran.includes("e"), false); assert.equal(x.final.length, 5);
  assert.equal(segundosPrevistos(plan, 8).e, 180);
  assert.equal(siguienteCambio({ ...base, half: 2, elapsed: 0 }), null);
});

test("objetivo de minutos", () => {
  assert.deepEqual(repartoIgual([{ id: "g", isGK: true }, { id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }], 40), { a: 32, b: 32, c: 32, d: 32, e: 32, g: 40 });
  assert.equal(ritmoObjetivo(20, 300, 1200, 2400), "por debajo");
  assert.equal(ritmoObjetivo(20, 620, 1200, 2400), "en línea");
  assert.equal(ritmoObjetivo(undefined, 0, 0, 2400), null);
});

test("rival: dorsales, tiros y mismo rival sin importar tildes", () => {
  const m = { rivalName: "Atlético Ejemplo", goalEvents: [{ type: "against", dorsalRival: "9", phase: "ABP" }], rivalShots: [{ result: "save", dorsalRival: "9" }, { result: "out" }], notasRival: { 9: "gira a la izquierda" } };
  assert.equal(mismoRival([m], "atletico ejemplo").length, 1);
  assert.equal(mismoRival([{ rivalName: "Rival" }], "Rival").length, 0);
  assert.deepEqual(resumenDorsales([m, m])[0], { dorsal: "9", goles: 2, tiros: 2, expulsiones: 0, fases: ["ABP", "ABP"], nota: "gira a la izquierda" });
  assert.deepEqual(tirosRival(m), { fuera: 1, palo: 0, paradas: 1, goles: 1, total: 3 });
  assert.equal(tirosRival({}), null);
});

test("avisos de amarilla y faltas personales, solo de quien está en pista", () => {
  const enPista = [{ id: "a", name: "Ari" }, { id: "b", name: "Beto" }];
  const personales = { a: { yellow: 1 }, b: { fouls: 3 }, c: { yellow: 1 } };
  assert.deepEqual(avisosBanquillo({ enPista, personales, avisoAmarilla: true, faltasPersonales: 3 }).map((x) => x.key), ["amarilla-a", "personales-b"]);
  assert.deepEqual(avisosBanquillo({ enPista, personales, avisoAmarilla: false, faltasPersonales: 0 }), []);
});

const J = [["Ari", 1], ["Beto", 4], ["Cid", 7], ["Dani", 8], ["Eli", 10], ["Fran", 11], ["Gus Mora", 22], ["Hugo", 32]].map(([name, number]) => ({ id: name, name, number }));
const FRASES = [
  ["pérdida del siete", "turnovers", "Cid"], ["Perdida del 7", "turnovers", "Cid"], ["perdía del siete", "turnovers", "Cid"], ["la pierde el diez", "turnovers", "Eli"], ["pérdida de Cid", "turnovers", "Cid"],
  ["tiro fuera del diez", "shotsOff", "Eli"], ["tira fuera el 10", "shotsOff", "Eli"], ["tiro a puerta del ocho", "shotsOn", "Dani"], ["tiro al palo del once", "shotsPost", "Fran"], ["poste del veintidós", "shotsPost", "Gus Mora"],
  ["falta del cuatro", "fouls", "Beto"], ["falta de Beto", "fouls", "Beto"], ["falta recibida del once", "foulsReceived", "Fran"], ["le hacen falta al siete", "foulsReceived", "Cid"], ["falta al diez", "foulsReceived", "Eli"],
  ["recuperación del treinta y dos", "recoveries", "Hugo"], ["roba el 32", "recoveries", "Hugo"], ["robo de Hugo", "recoveries", "Hugo"], ["recupera Mora", "recoveries", "Gus Mora"],
  ["amarilla al cuatro", "yellow", "Beto"], ["tarjeta amarilla para el 4", "yellow", "Beto"], ["roja al ocho", "red", "Dani"], ["gol del siete", "goals", "Cid"], ["parada", "saves", null], ["paradón del portero", "saves", null],
];
const CAMBIOS = [["cambio, entra el ocho por el once", "Dani", "Fran"], ["sale el once entra el ocho", "Dani", "Fran"], ["cambio el ocho por el once", "Dani", "Fran"], ["entra Dani por Fran", "Dani", "Fran"]];
const NADA = ["", "hola qué tal", "pérdida", "pérdida del noventa", "falta del siete y del ocho", "tiro del diez", "cambio del ocho", "entra el ocho por el ocho"];
test(`voz: ${FRASES.length + CAMBIOS.length + NADA.length} frases, también mal dichas o dudosas`, () => {
  FRASES.forEach(([f, key, quien]) => { const r = interpretar(f, J); assert.ok(r, f); assert.equal(r.key, key, f); assert.equal(r.jugador ? r.jugador.name : null, quien, f); });
  CAMBIOS.forEach(([f, e, s]) => { const r = interpretar(f, J); assert.ok(r, f); assert.deepEqual([r.tipo, r.entra.name, r.sale.name], ["cambio", e, s], f); });
  NADA.forEach((f) => assert.equal(interpretar(f, J), null, f));
});
