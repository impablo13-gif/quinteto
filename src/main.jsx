import React from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.jsx";
import { RescateError } from "./ui/RescateError.jsx";
import { storage } from "./storage.js";
import { runMigrations } from "./migraciones.js";
import "./index.css";
import { appEvent } from "./brand/brand.js";
import { cssVariables } from "./brand/tokens.js";
import { PALETTE, temaClaro } from "./theme/theme.js";

// Los tokens de marca, publicados como variables CSS antes de pintar nada
// (index.css y los estilos globales los leen de aqui).
{
  const tokensStyle = document.createElement("style");
  tokensStyle.id = "brand-tokens";
  tokensStyle.textContent = cssVariables(PALETTE);
  document.head.appendChild(tokensStyle);
  if (temaClaro) { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = PALETTE.bg; }
}

/* El service worker es lo que hace que la app arranque sin conexion: guarda
   todos sus archivos en el dispositivo la primera vez que se abre con wifi.
   `onNeedRefresh` no interrumpe nada — la version nueva se aplicara la
   proxima vez que se pulse "Actualizar ahora", nunca en mitad de un partido.
   El enlace de la app no cambia nunca: siempre es el mismo, es la propia app
   la que se renueva sola por debajo. */
let refreshPending = false;
let swRegistration = null;
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(swUrl, registration) {
    swRegistration = registration || null;
  },
  onNeedRefresh() {
    refreshPending = true;
    // Ademas del evento, queda una marca: si la app aun no habia montado su
    // escucha cuando esto salto (arranque en un movil lento), la lee al montar.
    window.__appUpdateReady = true;
    window.dispatchEvent(new CustomEvent(appEvent("update-ready")));
  },
});

/* El navegador solo revisa si hay una versión nueva al cargar la página desde
   cero — y una PWA instalada casi nunca se recarga: se abre desde el icono y
   se queda ahí, a veces días, así que ese chequeo nunca llegaba a pasar. Aquí
   se fuerza esa comprobación cada vez que la app vuelve a primer plano (abrir
   la tablet, cambiar de app y volver) y, por si se queda abierta mucho rato
   sin moverse, también cada hora. */
function checkForUpdate() {
  if (swRegistration) swRegistration.update().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkForUpdate();
});
window.addEventListener("focus", checkForUpdate);
setInterval(checkForUpdate, 60 * 60 * 1000);

/* Botón "Buscar actualizaciones" en Inicio: fuerza la comprobación en el
   momento, sin esperar a que la app vuelva a primer plano o pase una hora. */
window.addEventListener(appEvent("check-update"), checkForUpdate);

/* "Forzar actualización": para móviles donde la versión nueva no llega por el
   camino normal (instalación vieja o service worker atascado). Quita el service
   worker y vacía la caché de ARCHIVOS de la app y recarga: al volver a abrir con
   conexión se descarga la versión actual desde cero. NO toca IndexedDB, que es
   donde están los equipos, partidos y copias: los datos se conservan. */
window.addEventListener(appEvent("force-update"), async () => {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  } catch (e) { /* sin service worker: nada que quitar */ }
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch (e) { /* sin Cache API */ }
  window.location.reload();
});

/* Solo se recarga cuando la app lleva un rato en segundo plano y no hay nada
   en juego, para no perder datos de un partido en curso. */
window.addEventListener(appEvent("apply-update"), () => {
  if (refreshPending) updateSW(true);
});

// Las migraciones van antes de pintar: nunca lanzan, y si fallan la app abre con los datos como estaban.
runMigrations(storage).catch(() => {}).then(() => {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <RescateError textoContinuar="Continuar donde estaba"><App /></RescateError>
    </React.StrictMode>
  );
});
