import test from "node:test";
import assert from "node:assert/strict";
import { runMigrations, SCHEMA_KEY, PRE_BACKUP_KEY, ERROR_KEY } from "../src/migraciones.js";

const fakeStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return {
    m,
    get: async (k) => (m.has(k) ? { value: m.get(k) } : null),
    set: async (k, v) => { m.set(k, v); return true; },
    del: async (k) => { m.delete(k); return true; },
    all: async () => Object.fromEntries(m),
  };
};

test("datos sin version: la linea base solo marca version y no toca nada ni hace copia", async () => {
  const s = fakeStore({ teams: "[1]", "matches:t:1": "{}" });
  const r = await runMigrations(s);
  assert.deepEqual(r.ran, [1]);
  assert.equal(s.m.get(SCHEMA_KEY), "1");
  assert.equal(s.m.get("teams"), "[1]");
  assert.equal(s.m.has(PRE_BACKUP_KEY), false);
});

test("ya en la ultima version: no hace nada", async () => {
  const s = fakeStore({ [SCHEMA_KEY]: "1" });
  assert.deepEqual((await runMigrations(s)).ran, []);
});

test("migracion que modifica datos: copia previa antes y version despues", async () => {
  const s = fakeStore({ [SCHEMA_KEY]: "1", teams: "[1]" });
  const list = [{ version: 2, name: "x", up: async (st) => { await st.set("teams", "[2]"); } }];
  const r = await runMigrations(s, list);
  assert.equal(r.to, 2);
  assert.equal(s.m.get("teams"), "[2]");
  assert.equal(JSON.parse(s.m.get(PRE_BACKUP_KEY)).datos.teams, "[1]");
});

test("migracion que falla: no sube version, no lanza y deja la copia", async () => {
  const s = fakeStore({ [SCHEMA_KEY]: "1", teams: "[1]" });
  const list = [{ version: 2, name: "x", up: async () => { throw new Error("boom"); } }];
  const r = await runMigrations(s, list);
  assert.equal(r.to, 1);
  assert.match(r.error, /boom/);
  assert.equal(s.m.get(SCHEMA_KEY), "1");
  assert.ok(s.m.has(ERROR_KEY));
  assert.ok(s.m.has(PRE_BACKUP_KEY));
});
