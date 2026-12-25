/* Pasar el partido en curso a otro dispositivo, por archivo o por la nube.
 * Los dos comparten `fechaPartido`, que es la clave con la que se guarda: si
 * ambos lo finalizan queda un solo partido, nunca dos. */
import { matchDraftKey } from "./match.js";

export const TRASPASO_FORMATO = "quinteto-partido-en-curso";
export const traspasoKey = (teamId) => `traspaso:${teamId}`;

export const esTraspaso = (x) => !!(x && x.formato === TRASPASO_FORMATO && Number(x.version) <= 1 && x.equipo && x.equipo.id && Array.isArray(x.plantilla) && x.partido && x.partido.fechaPartido);

export function crearTraspaso({ equipo, plantilla, partido, origen, ahora = new Date() }) {
  const { cedido, ...resto } = partido;
  return { formato: TRASPASO_FORMATO, version: 1, creado: ahora.toISOString(), origen, equipo, plantilla, partido: { ...resto, savedAt: ahora.toISOString(), fechaPartido: partido.fechaPartido || ahora.toISOString() } };
}

/* Escribe el equipo (si falta), los jugadores que falten y el borrador. No pisa
 * otro partido a medias salvo que se pida. -> "ok" | "ocupado" */
export async function aplicarTraspaso(storage, t, { reemplazar = false } = {}) {
  const leer = async (k) => { try { return JSON.parse((await storage.get(k)).value); } catch (e) { return null; } };
  const id = t.equipo.id;
  const local = await leer(matchDraftKey(id));
  if (local && local.fechaPartido !== t.partido.fechaPartido && !reemplazar) return "ocupado";
  const teams = (await leer("teams")) || [];
  const roster = (await leer(`roster:${id}`)) || [];
  const ids = new Set(roster.map((p) => p.id));
  await storage.putAll({
    ...(teams.some((x) => x.id === id) ? {} : { teams: JSON.stringify([...teams, t.equipo]) }),
    [`roster:${id}`]: JSON.stringify([...roster, ...t.plantilla.filter((p) => !ids.has(p.id))]),
    [matchDraftKey(id)]: JSON.stringify(t.partido),
    activeTeamId: id,
  });
  return "ok";
}
