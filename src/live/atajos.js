/* Atajos de teclado del directo. No actúan con una ventana abierta, al
 * escribir en un campo, ni al mantener la tecla pulsada; el espacio respeta el
 * botón que tenga el foco. */
import { useEffect, useRef } from "react";

export function useAtajos(map) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      const el = e.target;
      if (el.closest && el.closest("input, select, textarea")) return;
      const key = e.key.toLowerCase();
      if (key === " " && el.closest && el.closest("button, a")) return;
      if (!ref.current[key]) return;
      e.preventDefault();
      ref.current[key]();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
