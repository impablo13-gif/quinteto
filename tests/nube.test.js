import test from "node:test";
import assert from "node:assert/strict";
import { decidir, fusionarTexto, huella, partir, unir } from "../src/nubeLogica.js";

test("partir/unir recompone textos grandes", () => {
  const t = "x".repeat(1500000);
  const p = partir(t, 700000);
  assert.equal(p.length, 3);
  assert.equal(unir(p), t);
});

test("decidir: tres vias y borrados", () => {
  const a = "a", b = "b", c = "c";
  const base = huella(a);
  assert.equal(decidir({ local: a, remoto: a, base }), "igual");
  assert.equal(decidir({ local: b, remoto: a, base }), "subir");
  assert.equal(decidir({ local: a, remoto: b, base }), "bajar");
  assert.equal(decidir({ local: b, remoto: c, base }), "fusionar");
  assert.equal(decidir({ local: null, remoto: a, base }), "borrar-nube");
  assert.equal(decidir({ local: null, remoto: b, base }), "bajar"); // editar gana a borrar
  assert.equal(decidir({ local: null, remoto: a }), "bajar"); // dispositivo nuevo
  assert.equal(decidir({ local: a, remoto: null, base, borrado: true }), "borrar-local");
  assert.equal(decidir({ local: b, remoto: null, base, borrado: true }), "subir");
  assert.equal(decidir({ local: a, remoto: null, base }), "subir"); // nube sin marca de borrado: se repone
});

test("fusionarTexto une listas con id sin perder lo local", () => {
  const m = JSON.parse(fusionarTexto(JSON.stringify([{ id: 1, n: "L" }]), JSON.stringify([{ id: 1, n: "R" }, { id: 2, n: "R2" }])));
  assert.deepEqual(m, [{ id: 1, n: "L" }, { id: 2, n: "R2" }]);
  assert.equal(fusionarTexto("no json", "{}"), "no json");
});
