import test from "node:test";
import assert from "node:assert/strict";
import { revisarCopia, soloDe } from "../src/domain/copia.js";
import { sobrantes } from "../src/lib/carpetaCopias.js";
import { balance, ganador, marcador, nuevoPartidillo, sumarTiempo } from "../src/domain/partidillos.js";
import { enDosEquipos, resumenEquipo } from "../src/domain/equipos.js";
import { marca, ponRitmo } from "../src/domain/reloj.js";

const J = JSON.stringify;
const m = (date, gf) => J({ date, rivalName: "R", teamGoals: gf, rivalScore: 1 });
const copia = { formato: "quinteto-copia", version: 1, datos: { teams: J([{ id: "a", name: "A" }, { id: "b", name: "B" }]), "roster:a": J([{ id: "1", name: "Uno" }]), "matches:a:2026-01-01": m("2026-01-01", 2), "matches:a:2026-01-08": m("2026-01-08", 3), "matches:a:2026-01-15": "{roto", "matches:z:2026-01-01": m("2026-01-01", 1) } };

test("revisar una copia: estado de cada partido y daños, sin cambiarla", () => {
  const antes = J(copia);
  const r = revisarCopia(copia, { "matches:a:2026-01-01": m("2026-01-01", 2), "matches:a:2026-01-08": m("2026-01-08", 9) });
  assert.deepEqual(r.equipos[0].partidos.map((p) => p.estado), ["distinto", "igual"]);
  assert.equal(r.danos.length, 3); // partido roto, B sin plantilla y partido de un equipo que no viene
  assert.equal(J(copia), antes);
});

test("recuperar un partido no pisa el equipo ni la plantilla de aquí", () => {
  const aqui = { teams: J([{ id: "a", name: "A de aquí" }]), "roster:a": "[]" };
  const s = soloDe(copia, { teamId: "a", matchKey: "matches:a:2026-01-08" }, aqui).datos;
  assert.deepEqual(Object.keys(s).sort(), ["matches:a:2026-01-08", "teams"]);
  assert.equal(JSON.parse(s.teams)[0].name, "A de aquí");
  assert.ok("roster:a" in soloDe(copia, { teamId: "a", matchKey: "matches:a:2026-01-08" }, {}).datos);
  assert.deepEqual(Object.keys(soloDe(copia, { teamId: "a" }).datos).filter((k) => k.includes(":z:") || k.endsWith("01-15")), []);
});

test("carpeta: solo sobran las más viejas de la app", () => {
  assert.deepEqual(sobrantes(["c", "a", "b"], 2), ["a"]);
  assert.deepEqual(sobrantes(["a"], 10), []);
});

test("partidillo: tiempo solo para quien juega, ganador y parejas", () => {
  const j = (i) => ({ id: i, name: `J${i}`, number: i });
  let p = nuevoPartidillo([[j(1), j(2)], [j(3)], [j(4)]]);
  p = sumarTiempo(p, 60);
  assert.deepEqual(p.tiempos, { 1: 60, 2: 60, 3: 60 });
  p = { ...p, goles: [{ equipo: 0, id: 1, t: 5 }] };
  assert.deepEqual(marcador(p), [1, 0, 0]);
  assert.equal(ganador(p), 0);
  assert.equal(ganador({ ...p, goles: [] }), null);
  const b = balance([p, p]);
  assert.equal(b.jugadores[0].ganados, 2);
  assert.deepEqual(b.parejas.map((x) => [x.a, x.b, x.ganados, x.jugados]), [["J1", "J2", 2, 2]]);
});

test("equipos: resumen y minutos sumados solo si se confirma", () => {
  const ms = [{ date: "2026-01-01", rivalName: "R", teamGoals: 2, rivalScore: 1, players: [{ id: "x", name: "Leo", number: 9, seconds: 600 }], goalEvents: [] }];
  assert.equal(resumenEquipo({ id: "a" }, ms).balance, "1-0-0");
  const datos = [{ team: { id: "a", name: "A" }, matches: ms }, { team: { id: "b", name: "B" }, matches: ms }];
  const [d] = enDosEquipos(datos);
  assert.equal(d.ok, false);
  assert.equal(d.total, 1200);
  assert.equal(enDosEquipos(datos, [d.clave])[0].ok, true);
});

test("reloj de práctica: al volver al ritmo normal no hay salto hacia atrás", () => {
  const a = marca(); ponRitmo(20); const b = marca(); ponRitmo(1); const c = marca();
  assert.ok(b.d >= a.d - 1 && c.d >= b.d - 1);
});
