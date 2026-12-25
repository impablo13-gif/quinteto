/* Copia automática en una carpeta (Q43). */
import { useState } from "react";
import { T, ghostBtn } from "../../theme/theme.js";
import { elegirCarpeta, estadoCarpeta, permiteCarpeta, quitarCarpeta } from "../../lib/carpetaCopias.js";

export function CarpetaCopias({ onHecha }) {
  const [e, setE] = useState(estadoCarpeta);
  const [busy, setBusy] = useState(false);
  const elegir = async () => {
    setBusy(true);
    try { const r = await elegirCarpeta(); setE(r); if (r && !r.error && onHecha) onHecha(); }
    catch (err) { if (!err || err.name !== "AbortError") setE({ ...(e || {}), error: "No se pudo usar esa carpeta." }); }
    finally { setBusy(false); }
  };
  return (
    <div style={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, marginBottom: 10 }}>
      <div className="display" style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Copia automática en una carpeta</div>
      <div style={{ fontSize: 12, color: T.dim, lineHeight: 1.5, marginBottom: 10 }}>
        {!permiteCarpeta() ? "Este navegador no permite guardar solo en una carpeta. Seguirás viendo el recordatorio de siempre."
          : !e ? "Al acabar cada partido se guarda una copia en la carpeta que elijas. Se conservan las 10 últimas y no se toca ningún otro archivo."
            : <>Carpeta: <strong style={{ color: T.text }}>{e.carpeta || "sin elegir"}</strong>. {e.ultima ? `Última copia: ${new Date(e.ultima).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}.` : "Todavía sin copias."}</>}
        {e && e.error && <div role="status" style={{ color: T.warning, marginTop: 6 }}>{e.error}</div>}
      </div>
      {permiteCarpeta() && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={elegir} disabled={busy} style={ghostBtn}>{busy ? "Guardando…" : e ? "Elegir otra vez y copiar ahora" : "Elegir carpeta"}</button>
          {e && <button onClick={() => quitarCarpeta().then(() => setE(null))} disabled={busy} style={ghostBtn}>Dejar de copiar</button>}
        </div>
      )}
    </div>
  );
}
