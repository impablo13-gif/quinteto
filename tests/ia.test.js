import test from "node:test";
import assert from "node:assert/strict";
import { buildContext, cifrasNoVerificadas, preguntarIA, PROVEEDORES } from "../src/ia.js";
import { isTransientKey } from "../src/backup.js";
import * as fx from "./fixtures/partidos.js";

const m = (fx.completo && (fx.completo.match || fx.completo)) || Object.values(fx)[0];
const matches = [{ ...m, date: "2026-01-10" }, { ...m, date: "2026-01-17" }];

test("la clave de la IA no entra en copias ni nube", () => assert.equal(isTransientKey("ia:config"), true));

test("el contexto enviado es anonimo (sin nombres de jugadores ni rival)", () => {
  const s = JSON.stringify(buildContext(matches));
  (m.players || []).forEach((p) => p.name && assert.ok(!s.includes(p.name), p.name));
  const rival = m.rivalName || m.rival;
  if (rival) assert.ok(!s.includes(rival));
});

test("detecta cifras inventadas y acepta las del contexto", () => {
  const ctx = { a: 12, b: 0.5 };
  assert.deepEqual(cifrasNoVerificadas("Hubo 12 y un 50%", ctx), []);
  assert.deepEqual(cifrasNoVerificadas("Hubo 12 y 77 recuperaciones", ctx), [77]);
});

test("llama al proveedor con la clave en cabecera y devuelve texto validado", async () => {
  let visto;
  const fetchFake = async (url, o) => { visto = { url, o }; return { ok: true, json: async () => ({ choices: [{ message: { content: "Sin datos de 999." } }] }) }; };
  const r = await preguntarIA("¿Qué tal?", matches, { provider: "groq", model: "x", key: "K" }, fetchFake);
  assert.match(visto.url, /groq/);
  assert.equal(visto.o.headers.Authorization, "Bearer K");
  assert.ok(!visto.url.includes("K="));
  assert.deepEqual(r.noVerificadas, [999]);
  await assert.rejects(preguntarIA("x", matches, { provider: "groq", model: "x", key: "" }, fetchFake), /configurar/);
  await assert.rejects(preguntarIA("x", matches, { provider: "gemini", model: "m", key: "K" }, async () => ({ ok: false, status: 429 })), /429/);
  assert.ok(Object.keys(PROVEEDORES).length === 3);
});
