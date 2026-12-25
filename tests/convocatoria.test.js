import test from "node:test";
import assert from "node:assert/strict";
import { cincoInicial, dorsalesRepetidos, invitadosPrevios, invitadosRepetidos, motivo, ultimaConvocatoria, unirInvitado } from "../src/domain/convocatoria.js";
import { seasonTable } from "../src/jugadores.js";

const plantilla = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: `p${i}`, name: `J${i}`, number: i, position: i <= 2 ? "POR" : "ALA" }));
const rot = (id, s) => ({ playerId: id, playerName: id, half: 1, startRemaining: s, endRemaining: 0 });

test("repetir la última: ids de ahora, cinco que empezó y quién ya no está", () => {
  const viejo = { date: "2026-01-01", convocados: [{ id: "p7", name: "J7", number: 7 }] };
  const m = { date: "2026-02-01", rivalName: "R", convocados: [...plantilla.slice(0, 6), { id: "x", name: "Fuera", number: 20 }, { id: "inv-1", name: "Inv", number: 30 }],
    players: [{ id: "inv-1", name: "Inv", invitado: true }], rotations: [rot("p2", 1200), rot("p3", 1200), rot("p4", 1200), rot("p5", 1200), rot("p6", 1200), rot("p1", 600)] };
  const u = ultimaConvocatoria([viejo, m], plantilla);
  assert.deepEqual(u.ids, ["p1", "p2", "p3", "p4", "p5", "p6"]);
  assert.deepEqual(u.titulares, ["p2", "p3", "p4", "p5", "p6"]);
  assert.deepEqual(u.faltan, ["Fuera"]);
  assert.equal(ultimaConvocatoria([], plantilla), null);
});

test("el cinco elegido manda y se completa sin un segundo portero", () => {
  assert.deepEqual(cincoInicial(["p2", "p7"], plantilla.map((p) => p.id), plantilla), ["p2", "p7", "p3", "p4", "p5"]);
});

test("dorsales repetidos y motivo con vuelta vencida", () => {
  assert.deepEqual(dorsalesRepetidos([...plantilla, { name: "Otro", number: "3" }]), [{ number: 3, nombres: ["J3", "Otro"] }]);
  assert.equal(motivo({ estado: null }), null);
  assert.deepEqual(motivo({ estado: { tipo: "lesionado", vuelta: "2026-03-01" } }, "2026-03-01"), { texto: "Lesionado · vuelta prevista 01/03/2026", vencido: true });
});

test("invitado: fuera de la tabla de temporada hasta que se une", () => {
  const p = (id, date) => ({ date, convocados: [{ id, name: "Leo", number: 30 }], players: [{ id, name: "Leo", number: 30, seconds: 600, goals: 1, invitado: true }], goalEvents: [{ type: "for", authorId: id, onCourt: [{ id, name: "Leo" }] }] });
  const ms = [p("inv-1", "2026-01-01"), p("inv-2", "2026-02-01")];
  assert.equal(seasonTable(ms).length, 0);
  assert.equal(invitadosPrevios(ms)[0].id, "inv-2");
  const [r] = invitadosRepetidos(ms);
  assert.equal(r.partidos, 2);
  const unidos = unirInvitado(ms, r.ids);
  const t = seasonTable(unidos);
  assert.equal(t.length, 1);
  assert.equal(t[0].total.goals, 2);
  assert.equal(t[0].total.balanceFavor, 2);
  assert.equal(invitadosRepetidos(unidos).length, 0);
});
