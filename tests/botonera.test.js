import { test } from "node:test";
import assert from "node:assert/strict";
import { makeTag, normalizeBotonera } from "../src/domain/botonera.js";

test("botonera: nada guardado si no se toca; limpia nombres repetidos y margenes", () => {
  assert.equal(normalizeBotonera(undefined), null);
  const b = normalizeBotonera({ on: true, buttons: [{ name: " Presión ", pre: 999, post: "" }, { name: "Presión" }, { name: "" }] });
  assert.deepEqual(b.buttons, [{ name: "Presión", mode: "tap", pre: 60, post: 3 }]);
});

test("botonera: un toque usa margenes; manual dura lo que medie entre pulsaciones", () => {
  const clock = { half: 1, remaining: 900, now: 20000 };
  assert.equal(makeTag({ name: "a", mode: "tap", pre: 8, post: 2 }, clock).pre, 8);
  const m = makeTag({ name: "a", mode: "manual" }, { ...clock, startedAt: 8000 });
  assert.deepEqual([m.pre, m.post, m.id.startsWith("tag-20000-")], [0, 12, true]);
});

test("botonera: el JSON del partido lleva los cortes, y solo si los hay", async () => {
  const { buildMatchJsonPayload } = await import("../src/reports/matchReport.js");
  const tag = { id: "tag-1", name: "Presión", half: 1, remaining: 900, pre: 8, post: 2 };
  const base = { date: "2026-01-01T10:00:00.000Z", players: [] };
  assert.deepEqual(buildMatchJsonPayload({ ...base, tagEvents: [tag] }, "A").partido.tagEvents, [tag]);
  assert.equal("tagEvents" in buildMatchJsonPayload(base, "A").partido, false);
});
