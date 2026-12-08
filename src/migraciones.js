/* Migraciones del almacenamiento (AUDIT T3 / P6).
 *
 * El esquema vive en la clave `schemaVersion` (IndexedDB sigue en DB_VERSION 1:
 * todo son JSON dentro de un unico almacen, asi que el cambio de esquema es de
 * contenido, no de estructura).
 *
 * Reglas:
 *  - Sin `schemaVersion` = 0 (datos de antes de este sistema). La migracion 1 es
 *    la linea base: no toca ningun dato, solo marca la version.
 *  - Antes de ejecutar una migracion que modifique datos (needsBackup distinto
 *    de false) se guarda una copia completa en `premigration:backup`.
 *  - Si una migracion falla se PARA, no se sube la version, no se lanza el error
 *    y los datos que ya habia quedan como estaban; se anota en `migrationError`.
 *  - `schemaVersion`, `premigration:backup` y `migrationError` no viajan en las
 *    copias de seguridad: un backup antiguo se migra al abrirse en esta app.
 */
export const SCHEMA_KEY = "schemaVersion";
export const PRE_BACKUP_KEY = "premigration:backup";
export const ERROR_KEY = "migrationError";

export const MIGRATIONS = [
  { version: 1, name: "linea base", needsBackup: false, up: async () => {} },
];

export const pendingMigrations = (current, list = MIGRATIONS) =>
  list.filter((m) => m.version > current).sort((a, b) => a.version - b.version);

export async function runMigrations(store, list = MIGRATIONS) {
  const raw = await store.get(SCHEMA_KEY);
  const current = raw && Number(raw.value) > 0 ? Number(raw.value) : 0;
  const pending = pendingMigrations(current, list);
  if (!pending.length) return { from: current, to: current, ran: [], error: null };
  let version = current;
  const ran = [];
  try {
    for (const m of pending) {
      if (m.needsBackup !== false) {
        const all = await store.all();
        const snapshot = {};
        Object.entries(all).forEach(([k, v]) => { if (typeof v === "string" && k !== PRE_BACKUP_KEY) snapshot[k] = v; });
        await store.set(PRE_BACKUP_KEY, JSON.stringify({ desdeVersion: version, creada: new Date().toISOString(), datos: snapshot }));
      }
      await m.up(store);
      version = m.version;
      await store.set(SCHEMA_KEY, String(version));
      ran.push(m.version);
    }
    await store.del(ERROR_KEY);
    return { from: current, to: version, ran, error: null };
  } catch (e) {
    const error = `migracion ${version + 1}: ${e && e.message ? e.message : e}`;
    try { await store.set(ERROR_KEY, error); } catch (_) {}
    return { from: current, to: version, ran, error };
  }
}
