/* Mantiene la pantalla encendida mientras `activo` (partido o entrenamiento en
 * directo). El navegador suelta el bloqueo al cambiar de app: se vuelve a pedir. */
import { useEffect, useRef } from "react";

export function usePantallaEncendida(activo, alNoPoder) {
  const avisoRef = useRef(alNoPoder);
  avisoRef.current = alNoPoder;
  useEffect(() => {
    if (!activo) return undefined;
    if (!navigator.wakeLock) { avisoRef.current(); return undefined; }
    let vivo = true, lock = null;
    const pedir = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen")
        .then((l) => { if (vivo) lock = l; else l.release().catch(() => {}); })
        .catch(() => {}); // ahorro de batería: el sistema lo niega y se reintenta al volver
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => { vivo = false; document.removeEventListener("visibilitychange", pedir); if (lock) lock.release().catch(() => {}); };
  }, [activo]);
}
