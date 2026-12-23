import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("un alta sin nombre no sale en partido ni informes, salvo que tenga cifras", async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  try {
    const { hideUnnamed, isNamed } = await vite.ssrLoadModule("/src/domain/match.js");
    assert.equal(isNamed({ name: " Nuevo jugador " }), false);
    assert.equal(isNamed({ name: "" }), false);
    const rows = [{ id: "a", name: "Ana", seconds: 0 }, { id: "b", name: "Nuevo jugador", seconds: 0 }, { id: "c", name: "Nuevo jugador", goals: 1 }];
    const m = hideUnnamed({ players: rows, halves: [{ half: 1, players: rows }], convocados: rows });
    assert.deepEqual(m.players.map((p) => p.id), ["a", "c"]);
    assert.deepEqual(m.halves[0].players.map((p) => p.id), ["a", "c"]);
    assert.deepEqual(m.convocados.map((p) => p.id), ["a"]);
  } finally { await vite.close(); }
});
