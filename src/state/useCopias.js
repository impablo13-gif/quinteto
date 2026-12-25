/* Copia de seguridad: ventana y fecha de la última.
 * Sacado de useAppController.jsx moviendo el código tal cual (Q46). */
import { useEffect, useState } from "react";
import { storage } from "../storage.js";
import { marca } from "../domain/reloj.js";

export function useCopias({  }) {
  const [backupOpen, setBackupOpen] = useState(false);
  // Cuándo se hizo la última copia de seguridad (para el aviso de Inicio). No
  // viaja dentro de la propia copia: es una marca de ESTE dispositivo.
  const [lastBackupAt, setLastBackupAt] = useState(null);
  useEffect(() => {
    let alive = true;
    storage.get("lastBackupAt").then((r) => { if (alive && r && typeof r.value === "string") setLastBackupAt(r.value); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const markBackupDone = () => {
    const iso = new Date().toISOString();
    setLastBackupAt(iso);
    storage.set("lastBackupAt", iso).catch(() => {});
  };

  return { setBackupOpen, markBackupDone, lastBackupAt, backupOpen };
}
