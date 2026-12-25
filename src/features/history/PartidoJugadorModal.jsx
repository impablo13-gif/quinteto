/* Una hoja por jugador de un partido, con mi comentario. */
import { useState } from "react";
import { FileDown, X } from "lucide-react";
import { T, iconBtnSm, modalCard } from "../../theme/theme.js";
import { Button, Overlay } from "../../ui/kit.jsx";
import { playerMatchRows } from "../../jugadores.js";
import { jugadorPartidoHtml } from "../../reports/hoja.js";
import { exportReportToPdf } from "../../reports/pdf.js";
import { sanitizeFileName } from "../../lib/files.js";
import { Paper, selectStyle } from "./visiones/shared.jsx";

export function PartidoJugadorModal({ match: m, matches, teamName, teamColors, base, onUpdateMatch, onClose }) {
  const lista = playerMatchRows([m]).filter((r) => r.played).sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999));
  const [key, setKey] = useState(lista[0] && lista[0].key);
  const [comentarios, setComentarios] = useState(m.comentarios || {});
  const [msg, setMsg] = useState("");
  const html = (k) => jugadorPartidoHtml({ match: m, matches, playerKey: k, teamName, teamColors, comentario: comentarios[k] || "" });
  const guardar = () => { if (JSON.stringify(comentarios) !== JSON.stringify(m.comentarios || {})) onUpdateMatch({ ...m, comentarios }); };
  const pdf = async (filas) => {
    setMsg("Generando…");
    try { await exportReportToPdf(filas.map((r) => html(r.key)).join(""), `${base}_${filas.length > 1 ? "jugadores" : sanitizeFileName(filas[0].name) || "jugador"}.pdf`); setMsg(""); guardar(); }
    catch (e) { setMsg("No se pudo generar el PDF. Prueba otra vez."); }
  };
  const jug = lista.find((r) => r.key === key);
  const cerrar = () => { guardar(); onClose(); };
  return (
    <Overlay onClose={cerrar} label="Partido por jugador">
      <div style={{ ...modalCard, maxWidth: 860, maxHeight: "92vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()} className="fadein">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}><div className="display" style={{ fontSize: 17, fontWeight: 600 }}>Partido por jugador</div><button onClick={cerrar} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button></div>
        {!jug ? <div style={{ fontSize: 13, color: T.dim }}>Nadie tiene minutos en este partido.</div> : <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <select aria-label="Jugador" value={key} onChange={(e) => setKey(e.target.value)} style={{ ...selectStyle, flex: "1 1 180px" }}>{lista.map((r) => <option key={r.key} value={r.key}>{r.number} · {r.name}</option>)}</select>
            <Button variant="primary" icon={FileDown} disabled={msg === "Generando…"} onClick={() => pdf([jug])}>PDF</Button>
            <Button icon={FileDown} disabled={msg === "Generando…"} onClick={() => pdf(lista)}>PDF de todos ({lista.length})</Button>
          </div>
          <textarea aria-label="Mi comentario para el jugador" placeholder="Mi comentario (opcional). Saldrá en su hoja." value={comentarios[key] || ""} onChange={(e) => setComentarios({ ...comentarios, [key]: e.target.value })} style={{ ...selectStyle, width: "100%", minHeight: 64, boxSizing: "border-box", marginBottom: 10, fontFamily: "inherit" }} />
          <div role="status" style={{ fontSize: 12, color: T.dim }}>{msg}</div>
          <Paper html={html(key)} />
        </>}
      </div>
    </Overlay>
  );
}
