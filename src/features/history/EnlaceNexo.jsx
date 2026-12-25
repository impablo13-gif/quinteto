/* Enlace «Abrir en Quinteto» de Nexo: ?partido=<identificador interno>. Lo busca
 * en los equipos de este dispositivo; si no está, lo explica y ofrece importarlo. */
import { useEffect, useState } from "react";
import { storage } from "../../storage.js";
import { partidoDeEnlace } from "../../domain/nexo.js";
import { Button } from "../../ui/kit.jsx";
import { Ventana } from "../../live/Herramientas.jsx";

export function EnlaceNexo({ teams, activeTeamId, matches, matchInProgress, onSwitchTeam, onAbrir, onImportar }) {
  const [id, setId] = useState(() => partidoDeEnlace(window.location.search));
  const [aviso, setAviso] = useState(null);
  useEffect(() => {
    if (!id || !activeTeamId) return;
    // La dirección se limpia al acabar: cambiar de equipo desmonta esta pantalla y hay que poder seguir.
    const acabar = () => { window.history.replaceState(null, "", window.location.pathname + window.location.hash); setId(null); };
    if (matchInProgress) { acabar(); setAviso("Hay un partido en marcha, así que no se ha abierto nada. Termínalo y vuelve a pulsar el enlace en Nexo."); return; }
    if (matches.some((m) => m.date === id)) { acabar(); onAbrir(id); return; }
    let vivo = true;
    (async () => {
      let otro = null;
      for (const t of teams) if (await storage.get(`matches:${t.id}:${id}`).catch(() => null)) { otro = t; break; }
      if (!vivo) return;
      if (otro) { if (otro.id !== activeTeamId) await onSwitchTeam(otro.id); return; } // al cargar sus partidos vuelve a pasar por aquí
      acabar(); setAviso("importar");
    })();
    return () => { vivo = false; };
  }, [id, activeTeamId, matches]);
  if (!aviso) return null;
  return (
    <Ventana titulo="Partido de Nexo" onClose={() => setAviso(null)} ancho={440}>
      <p style={{ marginTop: 0 }}>{aviso === "importar" ? "Ese partido no está en este dispositivo. Si lo anotaste en otro, haz allí una copia (Equipo › Copia de seguridad) y ábrela aquí, o entra con tu cuenta para sincronizar." : aviso}</p>
      {aviso === "importar" && <Button variant="primary" onClick={() => { setAviso(null); onImportar(); }}>Importar una copia</Button>}
    </Ventana>
  );
}
