import test from "node:test";
import assert from "node:assert/strict";
import { lineaTiempo, enPista, buscarSituaciones, situacionesCsv, efectoTiemposMuertos, porTramo, parejas, sugerirObjetivos, evolucionObjetivos, rivalesParecidos, compararTemporadas, porArbitro, porContexto } from "../src/domain/estudio.js";

const R = (playerId, half, startRemaining, endRemaining) => ({ playerId, playerName: playerId.toUpperCase(), playerNumber: { a: 1, b: 2, c: 3 }[playerId], half, startRemaining, endRemaining, durationSeconds: startRemaining - endRemaining });
const partido = (x = {}) => ({
  date: "2026-10-10T18:00:00.000Z", rivalName: "C.D. Ejemplo", halfLength: 20, teamGoals: 1, rivalScore: 1, startTime: "18:30", teamFouls: { 1: 3, 2: 2 }, rivalTeamFouls: { 1: 1 },
  players: [{ id: "a", name: "A", number: 1, goals: 1, turnovers: 2 }, { id: "b", name: "B", number: 2 }, { id: "c", name: "C", number: 3 }],
  rotations: [R("a", 1, 1200, 0), R("b", 1, 1200, 600), R("c", 1, 600, 0)],
  goalEvents: [{ type: "for", half: 1, remaining: 890, authorId: "a", authorName: "A", phase: "ABP", onCourt: [{ id: "a", name: "A", number: 1 }, { id: "b", name: "B", number: 2 }] }, { type: "against", half: 1, remaining: 500, onCourt: [{ id: "a", name: "A", number: 1 }, { id: "c", name: "C", number: 3 }] }],
  zonedEvents: [{ key: "recoveries", half: 1, remaining: 896, playerId: "a", playerName: "A", zone: "f4-centro" }, { key: "turnovers", half: 1, remaining: 1150, playerId: "a", playerName: "A" }, { key: "turnovers", half: 1, remaining: 510, playerId: "a", playerName: "A" }],
  timeouts: [{ team: "for", half: 1, remaining: 880 }], ...x,
});

test("línea de tiempo: orden, marcador antes de cada acción y quién estaba", () => {
  const { eventos } = lineaTiempo(partido());
  assert.deepEqual(eventos.map((e) => e.kind), ["turnovers", "recoveries", "goalFor", "timeoutFor", "turnovers", "goalAgainst"]);
  assert.deepEqual(eventos[4].marcador, [1, 0]);
  assert.deepEqual(eventos[4].quinteto.map((p) => p.id), ["a", "c"]);
  assert.deepEqual(enPista(partido(), 1, 600).map((p) => p.id), ["a", "c"]);
  assert.deepEqual(enPista(partido(), 1, 0).map((p) => p.id), ["a", "c"]);
});
test("buscador: seguido de, marcador y CSV sin fórmulas", () => {
  const ms = [partido()];
  assert.equal(buscarSituaciones(ms, { tipo: "recoveries", seguido: { tipo: "tiro", seg: 10 } }).length, 1);
  assert.equal(buscarSituaciones(ms, { tipo: "recoveries", seguido: { tipo: "tiro", seg: 3 } }).length, 0);
  assert.equal(buscarSituaciones(ms, { tipo: "turnovers", marcador: "ganando" }).length, 1);
  assert.match(situacionesCsv(buscarSituaciones([partido({ rivalName: "=1+1" })], {})), /"'=1\+1"/);
});
test("tiempos muertos: ventana recortada a su parte", () => {
  const { propios, rivales } = efectoTiemposMuertos([partido()]);
  assert.equal(propios.n, 1); assert.equal(rivales.n, 0);
  assert.equal(propios.antes.gf, 1); assert.equal(propios.despues.gf, 0);
  assert.equal(propios.antes.segundos, 180);
});
test("tramos seguidos: minutos por banda y sin tasa si hay pocos", () => {
  const f = porTramo([partido()]);
  assert.deepEqual(f.map((x) => x.segundos), [360, 360, 360, 1320]);
  assert.equal(f[0].porMinuto, null); assert.equal(f[0].turnovers, 1); assert.equal(f[3].turnovers, 1);
});
test("parejas: tiempo juntos y balance", () => {
  const p = parejas([partido()]);
  const ab = p.find((x) => x.a.name === "A" && x.b.name === "B");
  assert.equal(ab.segundos, 600); assert.equal(ab.balance, 1);
  assert.equal(p.find((x) => x.a.name === "B" && x.b.name === "C"), undefined);
});
test("objetivos sugeridos solo con 5 partidos y de lo que empeora", () => {
  const ms = Array.from({ length: 10 }, (_, i) => partido({ date: `2026-10-${10 + i}T18:00:00.000Z`, players: [{ id: "a", name: "A", number: 1, turnovers: i < 5 ? 2 : 12 }] }));
  assert.deepEqual(sugerirObjetivos(ms.slice(0, 4)), []);
  const s = sugerirObjetivos(ms);
  assert.equal(s[0].metric, "turnovers"); assert.equal(s[0].value, 7);
  assert.equal(evolucionObjetivos([s[0]], ms, ms[6])[0].serie.length, 5);
});
test("rivales parecidos se proponen, los distintos no", () => {
  const ms = ["C.D. Ejemplo", "Ejenplo FS", "Otro Club", "Rival A", "Rival B"].map((rivalName) => partido({ rivalName }));
  assert.equal(rivalesParecidos(ms).length, 1);
});
test("temporadas a igual número de jornadas", () => {
  const c = compararTemporadas([partido(), partido({ date: "2025-10-10T18:00:00.000Z" }), partido({ date: "2025-11-10T18:00:00.000Z", teamGoals: 3 })], "2026-27", "2025-26");
  assert.equal(c.jornadas, 1); assert.equal(c.b[1].puntos, 4);
});
test("árbitros y contexto: solo hechos, lo no anotado aparte", () => {
  const ms = [partido({ arbitros: "Uno Prueba, Dos Prueba", localia: "casa" }), partido({ date: "2026-10-12T21:00:00.000Z", arbitros: "uno prueba", startTime: "21:00" })];
  const ar = porArbitro(ms);
  assert.equal(ar[0].partidos.length, 2); assert.equal(ar[0].partes[0].nuestras, 6);
  assert.deepEqual(porContexto(ms, "localia").map((g) => g.grupo).sort(), ["En casa", "Sin anotar"]);
  assert.equal(porContexto(ms, "descanso").find((g) => g.grupo === "3 días o menos").n, 1);
  assert.equal(porContexto(ms, "franja").every((g) => !g.fiable), true);
});

test("hojas de rival y de jugador: escapan texto y avisan de pocos datos", async () => {
  const { rivalReportHtml, jugadorPartidoHtml } = await import("../src/reports/hoja.js");
  const m = partido({ rivalName: "<b>X</b>", conclusions: "<script>" });
  const r = rivalReportHtml({ matches: [m], rivalLabel: "<b>X</b>", teamName: "T" });
  assert.ok(!r.includes("<script>") && !r.includes("<b>X</b>")); assert.match(r, /Son pocos partidos/);
  const players = [{ id: "a", name: "A", number: 1, seconds: 1200, goals: 1 }];
  const j = jugadorPartidoHtml({ match: { ...m, players }, matches: [{ ...m, players }, partido({ date: "2026-10-01T18:00:00.000Z", players })], playerKey: "a", comentario: "Bien <i>" });
  assert.match(j, /Su media sale de 1 partido:/); assert.match(j, /Bien &lt;i&gt;/);
});
test("informe a medida: solo lo pedido, en orden, y avisa de lo vacío", async () => {
  const { buildMatchReportHtml, buildMatchJsonPayload, SECCIONES } = await import("../src/reports/matchReport.js");
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true }); // el donut se pinta en un canvas
  globalThis.document = { createElement: () => ({ getContext: () => ctx, toDataURL: () => "data:," }) };
  const m = partido({ conclusions: "Texto final", arbitros: "Uno Prueba", comentarios: { a: "x" } });
  const h = buildMatchReportHtml(m, "T", [], null, null, { secciones: ["conclusiones", "goles", "rival"] });
  assert.ok(h.indexOf("Texto final") < h.indexOf("Goles del partido")); assert.match(h, /no aparece: Rival y penaltis/); assert.ok(!h.includes("Fichas de jugadores"));
  assert.ok(!buildMatchReportHtml(m, "T", [], null, null, { secciones: SECCIONES.map(([k]) => k) }).includes("Uno Prueba"));
  assert.ok(!JSON.stringify(buildMatchJsonPayload(m, "T")).includes("Uno Prueba"));
});
