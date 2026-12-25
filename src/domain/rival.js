/* Lo que se sabe del rival: solo dorsales y notas tácticas, nunca nombres. */
import { GOAL_PHASES } from "./catalog.js";
import { rivalKey } from "./filters.js";
const fase = (k) => (GOAL_PHASES.find((p) => p.key === k) || { label: k || "sin fase" }).label;
export const mismoRival = (partidos, nombre) => (rivalKey(nombre) && rivalKey(nombre) !== rivalKey("Rival") ? (partidos || []).filter((m) => rivalKey(m.rivalName) === rivalKey(nombre)) : []);

/* Por dorsal, sumando los partidos que se pasen: goles (y de qué fase), tiros sin gol y tarjetas. */
export function resumenDorsales(partidos) {
  const by = new Map();
  const de = (d) => { const k = String(d); if (!by.has(k)) by.set(k, { dorsal: k, goles: 0, tiros: 0, expulsiones: 0, fases: [], nota: "" }); return by.get(k); };
  (partidos || []).forEach((m) => {
    (m.goalEvents || []).forEach((g) => { if (g.type === "against" && g.dorsalRival) { const e = de(g.dorsalRival); e.goles += 1; e.fases.push(fase(g.phase)); } });
    (m.rivalShots || []).forEach((s) => { if (s.dorsalRival) de(s.dorsalRival).tiros += 1; });
    (m.rivalExpulsionEvents || []).forEach((s) => { if (s.dorsalRival) de(s.dorsalRival).expulsiones += 1; });
    Object.entries(m.notasRival || {}).forEach(([d, n]) => { if (n) de(d).nota = n; });
  });
  return [...by.values()].sort((a, b) => b.goles - a.goles || b.tiros - a.tiros || Number(a.dorsal) - Number(b.dorsal));
}
/* Tiros del rival de un partido por resultado. null si no se anotó ninguno. */
export function tirosRival(m) {
  if (!Array.isArray(m.rivalShots) || !m.rivalShots.length) return null;
  const cuenta = (r) => m.rivalShots.filter((s) => (s.result || (s.saved ? "save" : "out")) === r).length;
  const goles = (m.goalEvents || []).filter((g) => g.type === "against").length;
  const o = { fuera: cuenta("out"), palo: cuenta("post"), paradas: cuenta("save"), goles };
  return { ...o, total: o.fuera + o.palo + o.paradas + o.goles };
}
