import test from "node:test";
import assert from "node:assert/strict";
import { DIRECTO_DEF, normalizarDirecto, opcionesDirecto } from "../src/domain/opcionesDirecto.js";
import { normalizeConfig } from "../src/domain/config.js";
import { avisoRelojParado } from "../src/domain/avisosDirecto.js";
import { comprobaciones } from "../src/domain/comprobacion.js";
import { aplicarTraspaso, crearTraspaso, esTraspaso } from "../src/domain/traspaso.js";

test("opciones del directo: solo se guarda lo distinto y dentro de límites", () => {
  assert.equal(normalizarDirecto({ relojAnotando: 45 }), null);
  assert.deepEqual(normalizarDirecto({ relojAnotando: 9999, golRapido: true, otra: 1 }), { relojAnotando: 600, golRapido: true });
  assert.equal(opcionesDirecto(null).relojParado, DIRECTO_DEF.relojParado);
  assert.equal("directo" in normalizeConfig({}), false);
  assert.deepEqual(normalizeConfig({ directo: { golRapido: true } }).directo, { golRapido: true });
});

test("reloj parado: avisa al anotar o tras dos minutos, y calla en descanso y tiempo muerto", () => {
  const b = { running: false, seconds: 300, remaining: 900 };
  assert.equal(avisoRelojParado({ ...b, parado: 50 }).length, 0);
  assert.equal(avisoRelojParado({ ...b, parado: 50, anotado: true })[0].accion, "arrancar");
  assert.equal(avisoRelojParado({ ...b, parado: 125 }).length, 1);
  assert.equal(avisoRelojParado({ ...b, parado: 125, enPausa: true }).length, 0);
  assert.equal(avisoRelojParado({ ...b, seconds: 0, parado: 600 }).length, 0); // parte sin empezar
  assert.equal(avisoRelojParado({ ...b, remaining: 0, parado: 600, anotado: true }).length, 0); // fin de parte
  assert.equal(avisoRelojParado({ ...b, running: true, parado: 600, anotado: true }).length, 0);
  assert.equal(avisoRelojParado({ ...b, parado: 600, anotado: true, opciones: { relojAnotando: 0, relojParado: 0 } }).length, 0);
});

test("comprobación previa: verde, ámbar y datos que el dispositivo no da", () => {
  const players = [1, 2, 3, 4, 5].map((n) => ({ id: `p${n}`, name: `J${n}`, number: n, isGK: n === 1 }));
  const ids = players.map((p) => p.id);
  const bien = comprobaciones({ players, convocados: ids, onCourt: ids, lastBackupAt: "2026-01-01T10:00:00Z", now: Date.parse("2026-01-02T10:00:00Z") });
  assert.equal(bien.every((x) => x.ok), true);
  assert.equal(bien.some((x) => x.key === "bateria"), false);
  const mal = comprobaciones({ players: [...players, { id: "x", name: "X", number: 2 }], onCourt: ids.slice(1), bateria: { nivel: 0.2, cargando: false } });
  assert.deepEqual(mal.filter((x) => !x.ok).map((x) => x.key), ["bateria", "copia", "convocados", "quinteto", "dorsales"]);
});

test("traspaso: añade lo que falta, no pisa otro partido y conserva la fecha común", async () => {
  const datos = { teams: JSON.stringify([{ id: "otro" }]), "roster:t": JSON.stringify([{ id: "a", name: "Local" }]) };
  const storage = { get: async (k) => (k in datos ? { value: datos[k] } : null), putAll: async (o) => { Object.assign(datos, o); } };
  const t = crearTraspaso({ equipo: { id: "t", name: "T" }, plantilla: [{ id: "a", name: "A" }, { id: "b", name: "B" }], partido: { seconds: 30, cedido: true } });
  assert.equal(esTraspaso(JSON.parse(JSON.stringify(t))), true);
  assert.equal(esTraspaso({ formato: "quinteto-copia" }), false);
  assert.equal(t.partido.cedido, undefined);
  assert.equal(await aplicarTraspaso(storage, t), "ok");
  assert.deepEqual(JSON.parse(datos["roster:t"]).map((p) => p.name), ["Local", "B"]);
  assert.equal(JSON.parse(datos.teams).length, 2);
  assert.equal(await aplicarTraspaso(storage, t), "ok"); // el mismo partido otra vez
  datos["draft:match:t"] = JSON.stringify({ seconds: 5 });
  assert.equal(await aplicarTraspaso(storage, t), "ocupado");
  assert.equal(await aplicarTraspaso(storage, t, { reemplazar: true }), "ok");
});
