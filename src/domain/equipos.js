/* Resumen de cada equipo para el inicio y minutos de quien juega en dos. Puro. */
import { seasonSummary } from "../analisis.js";
import { seasonTable } from "../jugadores.js";
import { rivalKey } from "./filters.js";

export function resumenEquipo(team, matches) {
  const s = seasonSummary(matches);
  return { team, jugados: s.played, balance: `${s.wins}-${s.draws}-${s.losses}`, ultimo: s.results[s.results.length - 1] || null };
}

/* Mismo nombre en dos equipos. `ok` solo si el usuario lo confirmó. */
export function enDosEquipos(porEquipo, confirmados = []) {
  const por = new Map();
  porEquipo.forEach(({ team, matches }) => seasonTable(matches).forEach((p) => {
    const k = rivalKey(p.name);
    por.set(k, [...(por.get(k) || []), { equipo: team.name, teamId: team.id, segundos: p.total.seconds, name: p.name, ref: `${team.id}/${p.key}` }]);
  }));
  return [...por.values()].filter((l) => new Set(l.map((x) => x.teamId)).size > 1).map((l) => {
    const clave = l.map((x) => x.ref).sort().join("|");
    return { clave, name: l[0].name, partes: l, total: l.reduce((a, x) => a + x.segundos, 0), ok: confirmados.includes(clave) };
  });
}
