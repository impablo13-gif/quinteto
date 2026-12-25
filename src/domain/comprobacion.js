/* Comprobación opcional antes del partido. Solo informa: nada impide empezar.
 * Lo que el dispositivo no sabe decir (null) se omite, no se da por bueno. */
export function comprobaciones({ bateria = null, espacioMB = null, sinConexion = null, lastBackupAt = null, convocados = null, onCourt = [], players = [], now = Date.now() } = {}) {
  const out = [];
  const add = (key, ok, texto, accion) => out.push({ key, ok, texto, ...(ok || !accion ? {} : { accion }) });
  if (bateria) {
    const pct = Math.round(bateria.nivel * 100);
    add("bateria", bateria.cargando || pct >= 40, `Batería al ${pct}%${bateria.cargando ? ", cargando" : pct < 40 ? ": ponla a cargar" : ""}`);
  }
  if (espacioMB !== null) add("espacio", espacioMB >= 50, espacioMB >= 50 ? "Hay espacio para guardar" : `Quedan ${Math.round(espacioMB)} MB libres`, "copia");
  if (sinConexion) add("offline", sinConexion.ok, sinConexion.ok ? "Lista para usar sin conexión" : sinConexion.motivo);
  const dias = lastBackupAt ? Math.floor((now - new Date(lastBackupAt).getTime()) / 86400000) : null;
  add("copia", dias !== null && dias <= 7, dias === null ? "Aún no has hecho ninguna copia" : dias <= 0 ? "Última copia: hoy" : `Última copia: hace ${dias} día${dias === 1 ? "" : "s"}`, "copia");
  const lista = convocados ? players.filter((p) => convocados.includes(p.id)) : [];
  add("convocados", lista.length >= 5, convocados ? `${lista.length} convocados` : "Falta la convocatoria", "convocatoria");
  const pista = players.filter((p) => onCourt.includes(p.id));
  const portero = pista.some((p) => p.isGK || p.position === "POR");
  add("quinteto", pista.length === 5 && portero, pista.length !== 5 ? `Hay ${pista.length} en pista: faltan ${5 - pista.length}` : portero ? "Cinco inicial con portero" : "El cinco inicial no tiene portero", "cerrar");
  const vistos = new Set(), repetidos = new Set();
  (convocados ? lista : players).forEach((p) => { const n = String(p.number); if (vistos.has(n)) repetidos.add(n); vistos.add(n); });
  add("dorsales", !repetidos.size, repetidos.size ? `Dorsal repetido: ${[...repetidos].join(", ")}` : "Sin dorsales repetidos", "plantilla");
  return out;
}
