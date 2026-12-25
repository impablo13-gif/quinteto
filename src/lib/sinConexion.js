/* ¿De verdad se puede usar sin red? Mira que en la caché estén la página, los
 * archivos que se están usando y las librerías de PDF y Excel, no solo que haya
 * un service worker. */
export async function listaSinConexion() {
  if (!navigator.serviceWorker || typeof caches === "undefined") return { ok: false, motivo: "Este navegador no permite usarla sin conexión" };
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg || !reg.active) return { ok: false, motivo: "Sin descargar todavía: ábrela una vez con conexión" };
  const rutas = [];
  for (const k of await caches.keys()) (await (await caches.open(k)).keys()).forEach((r) => rutas.push(new URL(r.url).pathname));
  const enUso = [...document.querySelectorAll("script[src]")].map((s) => new URL(s.src).pathname);
  const faltan = ["/index.html", "/xlsx", "/jspdf", "/html2canvas", ...enUso].filter((n) => !rutas.some((r) => r.includes(n)));
  return faltan.length ? { ok: false, motivo: "Descarga incompleta: ábrela con conexión unos segundos más", faltan } : { ok: true };
}
