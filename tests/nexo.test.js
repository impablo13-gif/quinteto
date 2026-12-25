/* Convocatoria que llega de Nexo (C02, C05, C06) y enlaces (C12). */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { emparejarNexo, leerConvocatoria, partidoDeEnlace, planDesdeTramos } from "../src/domain/nexo.js";
import { buildMatchJsonPayload } from "../src/reports/matchReport.js";
import { abrir, app, cerrar, claves, hacer, leer, pasar, preparar } from "./apoyo/controlador.js";

const J = JSON.stringify;
const jug = (i) => ({ id: `p${i}`, name: `Jugador ${"ABCDEFG"[i - 1]}`, number: i, position: i === 1 ? "POR" : "ALA", isGK: i === 1, photo: null });
const roster = [1, 2, 3, 4, 5, 6].map(jug);
const archivo = (extra = {}) => ({
  formato: "nexo-convocatoria", version: 1, nexo: "https://ejemplo.test/nexo/",
  partido: { id: "m-7", rival: "Rival Uno", competicion: "Liga", fecha: "2026-12-27", hora: "18:00", pabellon: "Pabellón Demo" },
  jugadores: [
    ...roster.slice(0, 5).map((p, i) => ({ id: `n${i + 1}`, nombre: p.name, dorsal: i === 4 ? 15 : p.number, posicion: p.position, titular: i !== 1, capitan: i === 2 })),
    { id: "n8", nombre: "Nueva Ficha", dorsal: 8, posicion: "PIV", titular: true },
  ],
  plan: { consignas: ["Una", "Dos", "Tres", "Cuatro"], abp: [{ nombre: "Córner 1", papeles: "Saca A", dibujo: "<svg xmlns='x'></svg>" }, { nombre: "Mala", dibujo: "<img onerror=x>" }], lanzadores: [{ accion: "Doble penalti", nombre: "Jugador C" }], rival: "Presiona arriba" },
  rotaciones: [{ parte: 1, desde: 0, hasta: 4, jugadores: ["n1", "n2", "n3", "n4", "n5"] }, { parte: 1, desde: 4, hasta: 10, jugadores: ["n1", "n8", "n3", "n4", "n5"] }],
  ...extra,
});

before(preparar);
after(cerrar);

test("lee solo lo que conoce y explica lo que no", () => {
  const { datos } = leerConvocatoria(archivo({ salud: "no debe pasar" }));
  assert.equal(J(datos).includes("no debe pasar"), false);
  assert.deepEqual(datos.plan.consignas, ["Una", "Dos", "Tres"]);
  assert.equal(datos.plan.abp[1].dibujo, null);
  assert.equal(leerConvocatoria(archivo({ nexo: "javascript:alert(1)" })).datos.url, null);
  assert.match(leerConvocatoria(archivo({ version: 2 })).error, /más nueva/);
  assert.equal(leerConvocatoria({ formato: "quinteto-partido" }).ok, false);
  assert.equal(leerConvocatoria(null).ok, false);
});

test("empareja por ficha ya confirmada o nombre igual; lo parecido se pregunta", () => {
  const r = [{ id: "a", name: "Otro Nombre", number: 4, nexoId: "n1" }, { id: "b", name: "Leo", number: 5 }, { id: "c", name: "Leo", number: 9 }, { id: "d", name: "Marco Demo", number: 3 }];
  const de = (id, nombre, dorsal) => { const [x] = emparejarNexo([{ id, nombre, dorsal }], r); return [x.id, x.segura]; };
  assert.deepEqual(de("n1", "Uno", 1), ["a", true]);
  assert.deepEqual(de("n2", "marco demo", 3), ["d", true]);
  assert.deepEqual(de("n3", "Leo", 9), ["c", false]);
  assert.deepEqual(de("n4", "Marco", 77), ["d", false]);
  assert.deepEqual(de("n5", "Nadie", 77), ["", false]);
});

test("tramos sueltos a tramos iguales", () => {
  const p = planDesdeTramos(leerConvocatoria(archivo()).datos.rotaciones, { n1: "p1", n2: "p2", n3: "p3", n4: "p4", n5: "p5", n8: "p8" }, 20);
  assert.equal(p.cada, 2);
  assert.deepEqual(p.partes[1].map((t) => t[1] || "-").join(), "p2,p2,p8,p8,p8,-,-,-,-,-");
  assert.equal(planDesdeTramos([], {}, 20), null);
});

test("deja el partido listo, sin repetir fichas, y la segunda vez no pregunta", async () => {
  await abrir({ teams: J([{ id: "t", name: "Prueba", subtitle: "" }]), activeTeamId: "t", "roster:t": J(roster) });
  const { datos } = leerConvocatoria(archivo());
  await hacer((a) => a.empezarDesdeNexo(datos, { n1: "p1", n2: "p2", n3: "p3", n4: "p4", n5: "p5", n8: "NUEVO" }));
  const nuevo = app().players.find((p) => p.name === "Nueva Ficha");
  assert.deepEqual([app().rivalName, app().competition, app().venue, app().seconds, app().running], ["Rival Uno", "Liga", "Pabellón Demo", 0, false]);
  assert.deepEqual([...app().onCourt].sort(), ["p1", "p3", "p4", "p5", nuevo.id].sort());
  assert.equal(app().players.find((p) => p.id === "p5").number, 15);
  assert.equal(app().extra.nexo.capitan, "Jugador C");
  assert.equal(app().extra.plan.partes[1][2].includes(nuevo.id), true);
  const guardada = await leer("roster:t");
  assert.equal(guardada.length, 7);
  assert.ok(emparejarNexo(datos.jugadores, guardada).every((x) => x.segura));
  await hacer((a) => a.setClockRunning(true)); await pasar(30); await hacer((a) => a.setClockRunning(false));
  await hacer((a) => a.ponExtra({ lesionados: ["p4"] }));
  await hacer((a) => a.finishMatch());
  const m = await leer((await claves("matches:t:"))[0]);
  const { partido } = buildMatchJsonPayload(m, "Prueba");
  assert.deepEqual([partido.nexoId, partido.lesionados, partido.plan.cada], ["m-7", ["p4"], 2]);
  assert.equal(partido.players.find((p) => p.id === "p3").nexoId, "n3");
});

test("el enlace solo lleva un identificador", () => {
  assert.equal(partidoDeEnlace("?partido=2026-10-18T16%3A00%3A00.000Z"), "2026-10-18T16:00:00.000Z");
  assert.equal(partidoDeEnlace("?partido=<script>"), null);
  assert.equal(partidoDeEnlace(""), null);
});
