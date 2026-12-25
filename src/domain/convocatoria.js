/* Convocatoria: disponibilidad, «repetir la última» e invitados. Funciones puras. */
import { pickStartingFive } from "./match.js";
import { rivalKey } from "./filters.js";
import { rowKey } from "../jugadores.js";

export const ESTADOS = [
  { value: "", label: "Disponible" },
  { value: "lesionado", label: "Lesionado" },
  { value: "sancionado", label: "Sancionado" },
  { value: "otro", label: "Con otro equipo" },
];
export const disponible = (p) => !(p && p.estado && p.estado.tipo);

const hoyLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fecha = (iso) => iso.split("-").reverse().join("/");
/* { texto, vencido }: `vencido` = la vuelta prevista ya llegó y falta confirmarla. */
export function motivo(p, hoy = hoyLocal()) {
  if (disponible(p)) return null;
  const e = ESTADOS.find((x) => x.value === p.estado.tipo) || { label: "No disponible" };
  const v = p.estado.vuelta;
  return { texto: e.label + (v ? ` · vuelta prevista ${fecha(v)}` : ""), vencido: !!v && v <= hoy };
}

/* Quién fue la última vez y con qué cinco empezó, con los ids de la plantilla
 * de ahora. `faltan`: los que ya no están en la plantilla. */
export function ultimaConvocatoria(matches, players) {
  const m = [...(matches || [])].filter((x) => Array.isArray(x.convocados) && x.convocados.length).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  if (!m) return null;
  const deAhora = (c) => players.find((p) => p.id === c.id) || (c.id ? null : players.find((p) => rowKey({ name: p.name, number: p.number }) === rowKey(c))) || null;
  const invitados = new Set((m.players || []).filter((p) => p.invitado).map((p) => p.id));
  const ids = [], faltan = [];
  m.convocados.filter((c) => !invitados.has(c.id)).forEach((c) => { const p = deAhora(c); if (p) ids.push(p.id); else faltan.push(c.name); });
  const primera = (m.rotations || []).filter((r) => (Number(r.half) || 1) === 1);
  const inicio = Math.max(...primera.map((r) => r.startRemaining));
  const titulares = [...new Set(primera.filter((r) => r.startRemaining === inicio).map((r) => (deAhora({ id: r.playerId, name: r.playerName, number: r.playerNumber }) || {}).id).filter(Boolean))];
  return { date: m.date, rival: m.rivalName, ids, faltan, titulares: titulares.length <= 5 ? titulares : [] };
}

export function dorsalesRepetidos(list) {
  const por = new Map();
  list.forEach((p) => por.set(Number(p.number), [...(por.get(Number(p.number)) || []), p.name]));
  return [...por].filter(([, n]) => n.length > 1).map(([number, nombres]) => ({ number, nombres }));
}

/* El cinco elegido, completado con el criterio de siempre si falta gente. */
export function cincoInicial(titulares, ids, players) {
  const t = (titulares || []).filter((id) => ids.includes(id));
  return pickStartingFive([...t, ...ids.filter((id) => !t.includes(id))], players);
}

/* ---- invitados: juegan un partido sin entrar en la plantilla ---- */
const filasInvitado = (matches) => (matches || []).flatMap((m) => (m.players || []).filter((p) => p.invitado).map((p) => ({ ...p, date: m.date })));

/* Uno por ficha (id), el más reciente primero: para volver a llamarlo con la misma ficha. */
export function invitadosPrevios(matches) {
  const por = new Map();
  filasInvitado(matches).sort((a, b) => new Date(b.date) - new Date(a.date)).forEach((p) => { if (!por.has(p.id)) por.set(p.id, { id: p.id, name: p.name, number: p.number, position: p.position, isGK: !!p.isGK, photo: null, invitado: true }); });
  return [...por.values()];
}

/* Mismo nombre en dos partidos o más: candidatos a unir (siempre con confirmación). */
export function invitadosRepetidos(matches) {
  const por = new Map();
  filasInvitado(matches).forEach((p) => { const k = rivalKey(p.name); por.set(k, [...(por.get(k) || []), p]); });
  return [...por.values()].map((l) => ({ name: l[l.length - 1].name, ids: [...new Set(l.map((p) => p.id))], partidos: new Set(l.map((p) => p.date)).size })).filter((x) => x.partidos > 1);
}

/* Partidos cambiados: todas sus apariciones con el primer id y ya como un
 * jugador más (cuenta en las tablas de temporada). */
export function unirInvitado(matches, ids) {
  const id = ids[0];
  const cambia = (v, k) => {
    if (Array.isArray(v)) return v.map((x) => cambia(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([kk, x]) => [ids.includes(kk) ? id : kk, cambia(x, kk)]));
    return typeof v === "string" && k !== "name" && ids.includes(v) ? id : v;
  };
  return (matches || []).filter((m) => (m.players || []).some((p) => ids.includes(p.id))).map((m) => {
    const n = cambia(m);
    const limpia = (l) => (l || []).map((p) => { if (p.id !== id) return p; const { invitado, ...r } = p; return r; });
    return { ...n, players: limpia(n.players), ...(n.halves ? { halves: n.halves.map((h) => ({ ...h, players: limpia(h.players) })) } : {}) };
  });
}
