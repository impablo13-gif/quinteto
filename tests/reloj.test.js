import test from "node:test";
import assert from "node:assert/strict";
import { avance, salto, sumarTiempoFuera, transcurridoMs } from "../src/domain/reloj.js";

const m = (d, p) => ({ d, p });

test("pantalla bloqueada: el monótono se para y manda la hora del sistema", () => {
  assert.equal(transcurridoMs(m(0, 0), m(40000, 500)), 40000);
});

test("cambiar de app 5 minutos cuenta los 5 minutos y conserva la fracción", () => {
  const r = avance(m(0, 0), m(300400, 300400));
  assert.equal(r.whole, 300);
  assert.deepEqual(r.desde, m(300000, 300000));
  assert.equal(avance(r.desde, m(300999, 300999)).whole, 0);
});

test("atrasar la hora del sistema no para el reloj; adelantarla se detecta", () => {
  const r = avance(m(3600000, 1000), m(3000, 4000)); // una hora atrás, 3 s reales
  assert.equal(r.whole, 3);
  assert.equal(avance(r.desde, m(4000, 5000)).whole, 1);
  assert.equal(salto(m(0, 0), m(3600000, 500)), true);
  assert.equal(salto(m(0, 0), m(300000, 300000)), false);
});

test("recargar con el reloj en marcha: reloj y minutos de pista suben igual, con tope en la parte", () => {
  const d = { seconds: 100, half: 1, onCourt: ["a", "b"], statsByHalf: { 1: { a: { seconds: 100, goals: 1 }, c: { seconds: 5 } } } };
  const r = sumarTiempoFuera(d, 30, 1200);
  assert.equal(r.seconds, 130);
  assert.deepEqual(r.statsByHalf[1], { a: { seconds: 130, goals: 1 }, b: { seconds: 30 }, c: { seconds: 5 } });
  assert.equal(sumarTiempoFuera(d, 99999, 1200).seconds, 1200);
  assert.equal(d.seconds, 100);
  assert.equal(sumarTiempoFuera(d, -5, 1200), d);
});
