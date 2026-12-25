/* Partidillos de entreno: equipos por petos, marcador, tiempo y goles.
 * Van aparte de los partidos: nunca entran en la temporada. Funciones puras.
 *
 * { date, segundos, equipos: [{ nombre, jugadores: [{ id, name, number }] }],
 *   juegan: [i, j], goles: [{ equipo, id, t }], tiempos: { [id]: seg } } */
export const PETOS = ["Azul", "Naranja", "Blanco"];
export const partidilloDraftKey = (teamId) => `draft:partidillo:${teamId}`; // «draft:» no viaja en copias ni en la nube
export const partidilloKey = (teamId, date) => `partidillos:${teamId}:${date}`;

export const nuevoPartidillo = (grupos) => ({
  segundos: 0, goles: [], tiempos: {}, juegan: [0, 1],
  equipos: grupos.map((jugadores, i) => ({ nombre: PETOS[i], jugadores })),
});

/* Suma tiempo solo a los dos equipos que juegan (con tres, uno descansa). */
export function sumarTiempo(p, seg) {
  if (!(seg > 0)) return p;
  const tiempos = { ...p.tiempos };
  p.juegan.forEach((i) => p.equipos[i].jugadores.forEach((j) => { tiempos[j.id] = (tiempos[j.id] || 0) + seg; }));
  return { ...p, segundos: p.segundos + seg, tiempos };
}
export const marcador = (p) => p.equipos.map((_, i) => p.goles.filter((g) => g.equipo === i).length);

/* Índice del equipo que ganó, o null si empatan los primeros. */
export function ganador(p) {
  const m = marcador(p), max = Math.max(...m);
  return m.filter((x) => x === max).length === 1 ? m.indexOf(max) : null;
}

/* Quién gana más y con quién: por jugador y por pareja del mismo equipo. */
export function balance(lista) {
  const jug = new Map(), par = new Map();
  const suma = (mapa, k, base, res) => { const e = mapa.get(k) || { ...base, jugados: 0, ganados: 0 }; e.jugados += 1; if (res) e.ganados += 1; mapa.set(k, e); return e; };
  lista.forEach((p) => {
    const g = ganador(p);
    p.equipos.forEach((eq, i) => eq.jugadores.forEach((a, n) => {
      const e = suma(jug, String(a.id), { id: a.id, name: a.name, number: a.number, goles: 0, segundos: 0 }, g === i);
      e.goles += p.goles.filter((x) => x.id === a.id).length; e.segundos += (p.tiempos || {})[a.id] || 0;
      eq.jugadores.slice(n + 1).forEach((b) => suma(par, [String(a.id), String(b.id)].sort().join("|"), { a: a.name, b: b.name }, g === i));
    }));
  });
  const orden = (x, y) => y.ganados / y.jugados - x.ganados / x.jugados || y.jugados - x.jugados;
  return { jugadores: [...jug.values()].sort(orden), parejas: [...par.values()].filter((p) => p.jugados >= 2).sort(orden) };
}
