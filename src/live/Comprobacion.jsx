/* «¿Todo listo?»: comprobación opcional antes de empezar el partido. */
import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { T, iconBtnSm, modalCard } from "../theme/theme.js";
import { Button, Overlay } from "../ui/kit.jsx";
import { comprobaciones } from "../domain/comprobacion.js";
import { listaSinConexion } from "../lib/sinConexion.js";

const BOTON = { copia: "Hacer copia", convocatoria: "Hacer convocatoria", cerrar: "Ir a la pista", plantilla: "Ir a la plantilla" };

export function Comprobacion({ datos, onAccion, onClose }) {
  const [dispositivo, setDispositivo] = useState(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const [bat, est, off] = await Promise.all([
        navigator.getBattery ? navigator.getBattery().catch(() => null) : null,
        navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : null,
        listaSinConexion().catch(() => ({ ok: false, motivo: "No se pudo comprobar el modo sin conexión" })),
      ]);
      if (vivo) setDispositivo({
        bateria: bat && { nivel: bat.level, cargando: bat.charging },
        espacioMB: est && est.quota ? (est.quota - est.usage) / 1048576 : null, sinConexion: off,
      });
    })();
    return () => { vivo = false; };
  }, []);
  const lista = comprobaciones({ ...datos, ...(dispositivo || {}) });
  const mal = lista.filter((x) => !x.ok).length;
  return (
    <Overlay onClose={onClose} label="Comprobación antes del partido">
      <div style={{ ...modalCard, maxWidth: 440, maxHeight: "86vh", overflowY: "auto" }} className="fadein" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div className="display" style={{ fontSize: 18, fontWeight: 600 }}>{!dispositivo ? "Comprobando…" : mal ? `${mal} cosa${mal === 1 ? "" : "s"} por revisar` : "Todo listo"}</div>
          <button onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button>
        </div>
        {lista.map((x) => (
          <div key={x.key} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, borderTop: `1px solid ${T.line}`, padding: "4px 0", fontSize: 14 }}>
            {x.ok ? <CheckCircle2 size={18} color={T.positive} aria-label="Bien" /> : <CircleAlert size={18} color={T.warning} aria-label="Revisar" />}
            <span style={{ flex: 1 }}>{x.texto}</span>
            {x.accion && <Button size="sm" onClick={() => onAccion(x.accion)}>{BOTON[x.accion]}</Button>}
          </div>
        ))}
        <Button variant="primary" onClick={onClose} style={{ width: "100%", marginTop: 12 }}>Cerrar</Button>
      </div>
    </Overlay>
  );
}
