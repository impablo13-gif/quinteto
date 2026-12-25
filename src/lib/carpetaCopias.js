/* Copia automática en una carpeta elegida (Q43): al acabar cada partido. Solo
 * donde el navegador deja escribir en carpetas (Chrome y Edge de ordenador). El
 * permiso vive en su propia base: no viaja en las copias ni en la nube. */
import { buildBackup } from "../backup.js";
import { enPractica } from "./practica.js";

const DB = "quinteto-carpeta", ESTADO = "quinteto:copia-carpeta", MAXIMO = 10;
export const permiteCarpeta = () => typeof window !== "undefined" && "showDirectoryPicker" in window;
export const estadoCarpeta = () => { try { return JSON.parse(localStorage.getItem(ESTADO)); } catch (e) { return null; } };
const anota = (e) => { try { localStorage.setItem(ESTADO, JSON.stringify(e)); } catch (x) { /* sin sitio: la copia ya está hecha */ } return e; };

function db(run, modo) {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("h");
    r.onerror = () => mal(r.error);
    r.onsuccess = () => { const t = r.result.transaction("h", modo), q = run(t.objectStore("h")); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => mal(t.error); };
  });
}

/* De los archivos que creó la app, los que sobran. Nunca propone otro. */
export const sobrantes = (creados, maximo = MAXIMO) => [...creados].sort().slice(0, Math.max(0, creados.length - maximo));

export async function copiarEnCarpeta(carpeta) {
  if (enPractica) return null;
  const previo = estadoCarpeta();
  const h = carpeta || (previo && await db((s) => s.get("carpeta"), "readonly").catch(() => null));
  if (!h) return null;
  const base = { carpeta: h.name, creados: (previo && previo.carpeta === h.name && previo.creados) || [], ultima: previo && previo.ultima };
  try {
    if (await h.queryPermission({ mode: "readwrite" }) !== "granted" && await h.requestPermission({ mode: "readwrite" }) !== "granted") return anota({ ...base, error: "Falta el permiso de la carpeta: vuelve a elegirla." });
    const copia = await buildBackup();
    const nombre = `quinteto-auto-${copia.creada.slice(0, 19).replace(/[:T]/g, "-")}.json`;
    const w = await (await h.getFileHandle(nombre, { create: true })).createWritable();
    await w.write(JSON.stringify(copia)); await w.close();
    const creados = [...base.creados, nombre], fuera = sobrantes(creados);
    for (const n of fuera) await h.removeEntry(n).catch(() => {}); // ya no estaba
    return anota({ ...base, creados: creados.filter((n) => !fuera.includes(n)), ultima: copia.creada, error: null });
  } catch (e) { return anota({ ...base, error: `No se pudo escribir en la carpeta (${(e && e.message) || "error desconocido"}).` }); }
}
export async function elegirCarpeta() {
  const h = await window.showDirectoryPicker({ id: "quinteto-copias", mode: "readwrite" });
  await db((s) => s.put(h, "carpeta"), "readwrite");
  return copiarEnCarpeta(h);
}
export async function quitarCarpeta() { localStorage.removeItem(ESTADO); await db((s) => s.delete("carpeta"), "readwrite").catch(() => {}); }
