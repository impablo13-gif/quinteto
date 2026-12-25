/* Revisar una copia sin tocar nada y sacar de ella un partido o un equipo (Q44). Puro. */
const leer = (v) => { try { return JSON.parse(v); } catch (e) { return undefined; } };
const igual = (a, b) => JSON.stringify(leer(a)) === JSON.stringify(leer(b));

/* `actuales`: las claves de este dispositivo. estado de cada partido: nuevo | igual | distinto. */
export function revisarCopia(backup, actuales = {}) {
  const d = backup.datos || {}, danos = [];
  const teams = leer(d.teams);
  if (!Array.isArray(teams)) danos.push("La lista de equipos no se puede leer.");
  Object.entries(d).forEach(([k, v]) => { if (/^(roster|matches|trainings):/.test(k) && leer(v) === undefined) danos.push(`No se puede leer: ${k.split(":")[0] === "matches" ? "un partido" : k.split(":")[0] === "roster" ? "una plantilla" : "un entreno"} (${k.split(":").slice(2).join(":") || "sin fecha"}).`); });
  const equipos = (Array.isArray(teams) ? teams : []).map((t) => {
    const partidos = Object.entries(d).filter(([k]) => k.startsWith(`matches:${t.id}:`)).map(([key, v]) => {
      const m = leer(v);
      if (!m) return null;
      if (!m.date || Number.isNaN(Date.parse(m.date))) danos.push(`Un partido de ${t.name} no tiene fecha válida.`);
      return { key, date: m.date, rival: m.rivalName || "Rival", marcador: `${m.teamGoals ?? "?"}-${m.rivalScore ?? "?"}`, estado: !(key in actuales) ? "nuevo" : igual(actuales[key], v) ? "igual" : "distinto" };
    }).filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const r = leer(d[`roster:${t.id}`]);
    if (!Array.isArray(r)) danos.push(`${t.name} no trae plantilla.`);
    return { id: t.id, name: t.name, jugadores: Array.isArray(r) ? r.map((p) => p.name) : [], partidos, entrenos: Object.keys(d).filter((k) => k.startsWith(`trainings:${t.id}:`)).length };
  });
  const ids = new Set(equipos.map((e) => e.id));
  const sueltos = Object.keys(d).filter((k) => k.startsWith("matches:") && !ids.has(k.split(":")[1])).length;
  if (sueltos) danos.push(`${sueltos} partido${sueltos === 1 ? "" : "s"} de un equipo que no viene en la copia.`);
  return { equipos, danos };
}

/* Copia reducida a un equipo, o a un partido: se aplica con el «añadir» de
 * siempre. Lo dañado no se trae: pisaría lo bueno. Con un partido, el equipo y la plantilla de aquí mandan si ya están. */
export function soloDe(backup, { teamId, matchKey }, actuales = {}) {
  const d = backup.datos, team = (leer(d.teams) || []).find((t) => t.id === teamId);
  const aqui = (leer(actuales.teams) || []).find((t) => t.id === teamId);
  const claves = matchKey ? [matchKey, ...(aqui ? [] : [`roster:${teamId}`])] : Object.keys(d).filter((k) => k.split(":")[1] === teamId);
  const datos = Object.fromEntries(claves.filter((k) => k in d && leer(d[k]) !== undefined).map((k) => [k, d[k]]));
  return { ...backup, borradores: undefined, datos: { ...datos, teams: JSON.stringify([matchKey && aqui ? aqui : team]) } };
}
