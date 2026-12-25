/* Anotar por voz. Escucha una frase, enseña lo entendido y lo guarda a los 3 s. */
import { useEffect, useRef, useState } from "react";
import { Mic, X } from "lucide-react";
import { T } from "../theme/theme.js";
import { Button } from "../ui/kit.jsx";
import { useAjuste } from "../lib/ajustes.js";
import { interpretar } from "../domain/voz.js";
import { DISCIPLINE_LABEL, ZONED_LABEL } from "../domain/catalog.js";

const Reconocedor = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const hayVoz = () => !!Reconocedor;
const LABEL = { ...ZONED_LABEL, ...DISCIPLINE_LABEL, saves: "Parada", goals: "Gol" };
const describe = (r) => (r.tipo === "cambio" ? `Entra ${r.entra.name} por ${r.sale.name}` : `${LABEL[r.key]}${r.jugador ? ` — ${r.jugador.number} · ${r.jugador.name}` : ""}`);

export function BotonVoz({ players, onAnotar }) {
  const [aceptado, setAceptado] = useAjuste("voz-aceptada", false);
  const [estado, setEstado] = useState(null); // { fase: aviso | oye | entendido | nada | error, texto, r }
  const rec = useRef(null), anota = useRef(onAnotar);
  anota.current = onAnotar;
  useEffect(() => () => { if (rec.current) rec.current.abort(); }, []);
  useEffect(() => {
    if (!estado || estado.fase !== "entendido") return undefined;
    const id = setTimeout(() => { anota.current(estado.r); setEstado(null); }, 3000);
    return () => clearTimeout(id);
  }, [estado]);
  const escuchar = () => {
    const r = new Reconocedor(); rec.current = r;
    r.lang = "es-ES"; r.maxAlternatives = 4;
    let hubo = false;
    r.onresult = (e) => {
      hubo = true;
      const frases = [...e.results[0]].map((a) => a.transcript);
      const buena = frases.map((f) => [f, interpretar(f, players)]).find(([, x]) => x);
      setEstado(buena ? { fase: "entendido", texto: buena[0], r: buena[1] } : { fase: "nada", texto: frases[0] });
    };
    r.onerror = (e) => { hubo = true; setEstado({ fase: "error", texto: { "not-allowed": "No hay permiso para usar el micrófono.", network: "El reconocimiento de voz de este navegador necesita internet." }[e.error] || "No se ha oído nada." }); };
    r.onend = () => { if (!hubo) setEstado(null); };
    r.start(); setEstado({ fase: "oye" });
  };
  if (!Reconocedor) return null;
  return (
    <>
      <Button size="sm" variant="ghost" icon={Mic} onClick={() => (aceptado ? escuchar() : setEstado({ fase: "aviso" }))}>Voz</Button>
      {estado && (
        <div role="status" style={{ flexBasis: "100%", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, border: `1.5px solid ${estado.fase === "entendido" ? T.accent : T.line}`, borderRadius: 12, padding: "10px 12px", fontSize: 14 }}>
          {estado.fase === "aviso" && <><span style={{ flex: 1, minWidth: 220 }}>El reconocimiento de voz lo hace el navegador: puede necesitar internet y enviar el audio a su proveedor. Quinteto no guarda el audio.</span><Button size="sm" variant="primary" onClick={() => { setAceptado(true); escuchar(); }}>Entendido, usar voz</Button></>}
          {estado.fase === "oye" && <span style={{ flex: 1 }}>Te escucho… «pérdida del siete», «entra el ocho por el once»</span>}
          {estado.fase === "entendido" && <span style={{ flex: 1 }}><strong>{describe(estado.r)}</strong><span style={{ color: T.dim, display: "block", fontSize: 12 }}>Se guarda en 3 segundos</span></span>}
          {(estado.fase === "nada" || estado.fase === "error") && <span style={{ flex: 1 }}>{estado.fase === "nada" ? `No lo he entendido: «${estado.texto}»` : estado.texto}</span>}
          <Button size="sm" variant="ghost" icon={X} onClick={() => { if (rec.current) rec.current.abort(); setEstado(null); }}>{estado.fase === "entendido" ? "Cancelar" : "Cerrar"}</Button>
        </div>
      )}
    </>
  );
}
