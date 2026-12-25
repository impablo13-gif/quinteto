/* Convocatoria preparada en Nexo: se lee, se empareja con la plantilla y se
 * convierte en un partido listo para empezar. Funciones puras. */
import { POSITIONS } from "./match.js";

export const NEXO_FORMAT = "nexo-convocatoria";
export const NEXO_VERSION = 1;

const texto = (v, max = 200) => (typeof v === "string" ? v : "").trim().slice(0, max);
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const plano = (s) => texto(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const direccion = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.origin + u.pathname : null; } catch { return null; } };

/* Archivo -> { ok, datos } o { ok: false, error }. Solo pasa lo que se conoce. */
export function leerConvocatoria(raw) {
  if (!raw || raw.formato !== NEXO_FORMAT || !raw.partido) return { ok: false, error: "Ese archivo no es una convocatoria de Nexo. En Nexo: Jornada › Enviar a Quinteto." };
  if (Number(raw.version) > NEXO_VERSION) return { ok: false, error: "La convocatoria viene de una versión más nueva de Nexo. Actualiza Quinteto antes de abrirla." };
  const jugadores = lista(raw.jugadores, 30).map((j) => ({
    id: texto(j.id, 80), nombre: texto(j.nombre, 60), dorsal: Number.isInteger(j.dorsal) && j.dorsal >= 0 && j.dorsal <= 99 ? j.dorsal : null,
    posicion: POSITIONS.includes(j.posicion) ? j.posicion : "ALA", titular: j.titular === true, capitan: j.capitan === true, deOtroEquipo: j.deOtroEquipo === true,
  })).filter((j) => j.id && j.nombre);
  if (!jugadores.length) return { ok: false, error: "La convocatoria no trae jugadores." };
  const p = raw.partido, b = raw.plan || {};
  return { ok: true, datos: {
    id: texto(p.id, 80), url: direccion(raw.nexo), jugadores,
    partido: { rival: texto(p.rival, 60), competicion: texto(p.competicion, 60), fecha: texto(p.fecha, 10), hora: texto(p.hora, 5), pabellon: texto(p.pabellon, 80) },
    plan: {
      consignas: lista(b.consignas, 3).map((x) => texto(x)).filter(Boolean),
      abp: lista(b.abp, 8).map((x) => ({ nombre: texto(x.nombre, 60), papeles: texto(x.papeles, 300), dibujo: /^<svg[\s>]/.test(x.dibujo || "") && x.dibujo.length < 60000 ? x.dibujo : null })).filter((x) => x.nombre),
      lanzadores: lista(b.lanzadores, 20).map((x) => ({ accion: texto(x.accion, 40), nombre: texto(x.nombre, 60) })).filter((x) => x.accion && x.nombre),
      rival: texto(b.rival, 600),
    },
    rotaciones: lista(raw.rotaciones, 40).map((t) => ({ parte: Number(t.parte), desde: Number(t.desde), hasta: Number(t.hasta), jugadores: lista(t.jugadores, 5).map((x) => texto(x, 80)) }))
      .filter((t) => [1, 2].includes(t.parte) && t.desde >= 0 && t.hasta > t.desde && t.jugadores.length),
  } };
}

/* Quién es cada convocado en la plantilla. Solo `segura` se da por buena; el resto se pregunta.
 * -> [{ jugador, id, segura }]; id "" = no hay candidato. */
export function emparejarNexo(jugadores, roster) {
  return jugadores.map((j) => {
    const ya = roster.find((p) => p.nexoId === j.id);
    if (ya) return { jugador: j, id: ya.id, segura: true };
    const libres = roster.filter((p) => !p.nexoId);
    const iguales = libres.filter((p) => plano(p.name) === plano(j.nombre));
    if (iguales.length === 1) return { jugador: j, id: iguales[0].id, segura: true };
    const palabras = plano(j.nombre).split(/\s+/).filter((x) => x.length > 2);
    const parecidos = (iguales.length ? iguales : libres).map((p) => ({ p, n: plano(p.name).split(/\s+/).filter((x) => palabras.includes(x)).length * 2 + (j.dorsal != null && Number(p.number) === j.dorsal ? 2 : 0) }))
      .filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
    const unico = parecidos.length && (parecidos.length === 1 || parecidos[0].n > parecidos[1].n);
    return { jugador: j, id: unico ? parecidos[0].p.id : "", segura: false };
  });
}

/* Tramos libres de Nexo («del 3 al 8») -> plan de cambios de Quinteto (tramos iguales). */
export function planDesdeTramos(tramos, idDe, minutosParte) {
  const buenos = tramos.filter((t) => t.hasta <= minutosParte && Number.isInteger(t.desde) && Number.isInteger(t.hasta));
  if (!buenos.length) return null;
  const mcd = (a, b) => (b ? mcd(b, a % b) : a);
  const cada = buenos.reduce((g, t) => mcd(mcd(g, t.desde), t.hasta), 0);
  const parte = (h) => Array.from({ length: Math.ceil(minutosParte / cada) }, (_, i) => {
    const t = buenos.find((x) => x.parte === h && x.desde <= i * cada && x.hasta > i * cada);
    return t ? t.jugadores.map((id) => idDe[id]).filter(Boolean) : [];
  });
  return { cada, partes: { 1: parte(1), 2: parte(2) } };
}

/* Partido guardado que corresponde a un enlace de Nexo. La dirección solo trae un
 * identificador interno: la fecha exacta con la que se guardó. */
export function partidoDeEnlace(search) {
  const id = new URLSearchParams(search).get("partido");
  return id && !Number.isNaN(Date.parse(id)) ? id : null;
}
