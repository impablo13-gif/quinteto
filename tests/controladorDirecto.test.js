/* El partido en directo de punta a punta, con el controlador real (Q45). */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { abrir, app, cerrar, claves, hacer, leer, pasar, preparar } from "./apoyo/controlador.js";

const J = JSON.stringify, IDS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"];
const jug = (i) => ({ id: `p${i}`, name: `J${i}`, number: i, position: i === 1 || i === 7 ? "POR" : "ALA", isGK: i === 1 || i === 7, photo: null });
const datos = (config = {}) => ({ teams: J([{ id: "t", name: "Prueba", subtitle: "", config }]), activeTeamId: "t", "roster:t": J([1, 2, 3, 4, 5, 6, 7].map(jug)) });
const P = (id) => app().players.find((p) => p.id === id);
const seg = (id) => (app().stats[id] || {}).seconds || 0;
const empezar = async (config) => { await abrir(datos(config)); await hacer((a) => a.confirmConvocatoria(IDS, "nuevo")); };
const marcha = (v) => hacer((a) => a.setClockRunning(v));
const gol = async (w) => { await hacer((a) => a.setGoalWizard(w)); await hacer((a) => a.finalizeGoalMouth(null)); };
const roja = async (id) => { await hacer((a) => a.armCardAction("red", "Roja")); await hacer((a) => a.handlePlayerTap(P(id))); };

before(preparar);
after(cerrar);

test("reloj: reparte el tiempo a los cinco, para, corrige y acaba solo la parte", async () => {
  await empezar();
  assert.deepEqual(app().onCourt, ["p1", "p2", "p3", "p4", "p5"]);
  await marcha(true); await pasar(90); await marcha(false); await pasar(30);
  assert.equal(app().seconds, 90);
  assert.equal(seg("p2"), 90);
  assert.equal(seg("p6"), 0);
  await hacer((a) => a.adjustClock(30));
  assert.equal(app().seconds, 60);
  assert.equal(seg("p2"), 60);
  await marcha(true); await pasar(1300);
  assert.equal(app().seconds, 1200); // ni un segundo más que la parte
  assert.equal(app().running, false);
  assert.equal(seg("p1"), 1200);
});

test("cambios: minutos, portero-jugador y nunca dos porteros", async () => {
  await empezar();
  await marcha(true); await pasar(60);
  await hacer((a) => a.handlePlayerTap(P("p2")));
  await hacer((a) => a.handlePlayerTap(P("p6")));
  await pasar(40);
  assert.equal(seg("p2"), 60);
  assert.equal(seg("p6"), 40);
  await hacer((a) => a.handlePlayerTap(P("p3")));
  await hacer((a) => a.handlePlayerTap(P("p7"))); // otro portero por un jugador de campo: no se deja
  assert.ok(app().onCourt.includes("p3") && !app().onCourt.includes("p7"));
  await hacer((a) => a.handlePlayerTap(P("p1")));
  await hacer((a) => a.handlePlayerTap(P("p2")));
  assert.equal(app().keeperOnCourtId, "p2");
  assert.equal(app().onCourt.length, 5);
  await hacer((a) => a.undoLast()); // vuelve el portero
  await pasar(20);
  await hacer((a) => a.undoLast()); // y el primer cambio: los minutos, a quien estaba
  assert.equal(app().keeperOnCourtId, "p1");
  assert.deepEqual([seg("p2"), seg("p6")], [120, 0]);
});

test("gol y deshacer: marcador, autor, asistencia y minuto; se quita entero", async () => {
  await empezar();
  await marcha(true); await pasar(75);
  await gol({ type: "for", authorId: "p3", authorName: "J3", assistId: "p4", assistName: "J4", phase: "Contraataque", zone: "F1" });
  assert.equal(app().teamGoals, 1);
  assert.equal(app().goalEvents[0].remaining, 1200 - 75);
  assert.equal(app().goalEvents[0].onCourt.length, 5);
  await pasar(1);
  await hacer((a) => a.armRivalGoal({ phase: "ABP", goalZone: "C" }));
  assert.equal(app().rivalScore, 1);
  await hacer((a) => a.undoLast());
  assert.equal(app().rivalScore, 0);
  await hacer((a) => a.undoLast());
  assert.equal(app().teamGoals, 0);
  assert.equal(app().stats.p4.assists, 0);
  assert.equal(app().goalEvents.length, 0);
});

test("cambio de parte: el tiempo va a la parte nueva y se puede volver sin perder nada", async () => {
  await empezar();
  await marcha(true); await pasar(100);
  await hacer((a) => a.startNextHalf());
  assert.equal(app().half, 2);
  assert.equal(app().seconds, 0);
  assert.equal(app().running, false);
  await marcha(true); await pasar(20);
  assert.equal(app().statsByHalf[2].p1.seconds, 20);
  assert.equal(seg("p1"), 120);
  await hacer((a) => a.backToPrevHalf());
  assert.equal(app().half, 1);
  assert.equal(app().seconds, 120);
  assert.equal(seg("p1"), 120);
});

test("expulsión: sale, no vuelve, se juega con cuatro dos minutos y deshacer la quita", async () => {
  await empezar();
  await marcha(true); await pasar(10);
  await roja("p3");
  assert.equal(app().onCourt.length, 4);
  assert.ok(app().sentOffIds.has("p3"));
  assert.equal(app().maxOnCourt, 4);
  await pasar(121);
  assert.equal(app().maxOnCourt, 5);
  await hacer((a) => a.handlePlayerTap(P("p2"))); await hacer((a) => a.handlePlayerTap(P("p3")));
  assert.ok(!app().onCourt.includes("p3"));
  await hacer((a) => a.undoLast());
  assert.ok(!app().sentOffIds.has("p3"));
});

test("dos amarillas al mismo jugador son roja", async () => {
  await empezar();
  for (let n = 0; n < 2; n++) { await hacer((a) => a.armCardAction("yellow", "Amarilla")); await hacer((a) => a.handlePlayerTap(P("p2"))); }
  await new Promise((r) => setTimeout(r, 5)); await pasar(1);
  assert.equal(app().stats.p2.red, 1);
  assert.ok(app().sentOffIds.has("p2"));
});

test("prórroga: usa su duración y se guarda como parte aparte", async () => {
  await empezar({ rules: { overtimeHalfMinutes: 5 } });
  await hacer((a) => a.startNextHalf()); await hacer((a) => a.startNextHalf());
  assert.equal(app().half, 3);
  const larga = app().overtimeLength * 60;
  await marcha(true); await pasar(larga + 30);
  assert.equal(app().seconds, larga);
  await hacer((a) => a.finishMatch());
  const [k] = await claves("matches:t:");
  const m = await leer(k);
  assert.deepEqual(m.halves.map((h) => h.half), [1, 2, 3]);
  assert.equal(m.players.find((p) => p.id === "p1").seconds, larga);
});

test("borrador: al recargar se ofrece y se retoma igual, con el reloj parado", async () => {
  await empezar();
  await marcha(true); await pasar(50);
  await gol({ type: "for", authorId: "p5", authorName: "J5", phase: "ABP" });
  await marcha(false); await hacer((a) => a.saveDraftNow());
  await abrir(); // recarga
  assert.equal(app().teamGoals, 0);
  const d = app().pendingDrafts.match;
  assert.equal(d.seconds, 50);
  await hacer((a) => a.resumeMatchDraft(d));
  assert.equal(app().teamGoals, 1);
  assert.equal(app().seconds, 50);
  assert.equal(seg("p5"), 50);
  assert.equal(app().running, false);
  await hacer((a) => a.finishMatch());
  assert.equal((await claves("matches:t:")).length, 1);
  assert.equal(await leer("draft:match:t"), null);
});

test("invitado: suma minutos, sobrevive a una recarga y se guarda marcado", async () => {
  await abrir(datos());
  const inv = { id: "inv-1", name: "Visita", number: 30, position: "ALA", isGK: false, photo: null, invitado: true };
  await hacer((a) => a.confirmConvocatoria([...IDS.slice(0, 4), "inv-1"], "nuevo", { titulares: ["inv-1"], invitados: [inv] }));
  assert.equal(app().onCourt[0], "inv-1");
  await marcha(true); await pasar(30); await marcha(false); await hacer((a) => a.saveDraftNow());
  await abrir();
  await hacer((a) => a.resumeMatchDraft(app().pendingDrafts.match));
  assert.equal(seg("inv-1"), 30);
  await hacer((a) => a.finishMatch());
  const m = await leer((await claves("matches:t:"))[0]);
  assert.equal(m.players.find((p) => p.id === "inv-1").invitado, true);
  assert.equal((await leer("roster:t")).length, 7);
});

test("hora real: queda en cada acción y en cada arranque, y corregir el reloj no la cambia", async () => {
  await empezar();
  const t0 = Date.now();
  await marcha(true); await pasar(60); await marcha(false); await pasar(45); await marcha(true); await pasar(10);
  await gol({ type: "for", authorId: "p3", authorName: "J3", phase: "ABP" });
  const antes = app().goalEvents[0].at;
  assert.equal(Math.round((antes - t0) / 1000), 115); // 70 s de reloj, 115 s de verdad
  await hacer((a) => a.adjustClock(30));
  assert.equal(app().goalEvents[0].at, antes);
  await hacer((a) => a.handlePlayerTap(P("p2")));
  await hacer((a) => a.handlePlayerTap(P("p6")));
  await marcha(false); await hacer((a) => a.saveDraftNow());
  await abrir(); await hacer((a) => a.resumeMatchDraft(app().pendingDrafts.match));
  await hacer((a) => a.finishMatch());
  const m = await leer((await claves("matches:t:"))[0]);
  assert.deepEqual(m.marchas.map((x) => [x.corre, x.half, x.remaining]), [[true, 1, 1200], [false, 1, 1140], [true, 1, 1140], [false, 1, 1160]]);
  assert.equal(Math.round((m.marchas[2].at - m.marchas[1].at) / 1000), 45);
  const sale = m.rotations.find((r) => r.playerId === "p2");
  assert.equal(Math.round((sale.endAt - sale.at) / 1000), 115);
});
