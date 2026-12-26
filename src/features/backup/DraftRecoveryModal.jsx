/* Aviso al abrir la app si quedó un partido o un entreno sin cerrar.
 * Retomar va primero (recibe el foco) y descartar pide confirmación. */
import { useState } from "react";
import { Play, Trash2 } from "lucide-react";
import { T, modalCard } from "../../theme/theme.js";
import { fmtClock, fmtMin, halfLabel, halfMinutesFor } from "../../domain/match.js";
import { Button, Overlay } from "../../ui/kit.jsx";
const golesPropios = (m) => Object.values(m.statsByHalf || { 1: m.stats || {} }).flatMap((h) => Object.values(h || {})).reduce((s, x) => s + (x.goals || 0), 0)
  + (m.goalEvents || []).filter((e) => e.type === "for" && e.ownGoal).length;

const when = (iso) => {
  try { return new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
};

function Draft({ children, resume, scope, onResume, onDiscard }) {
  const [asking, setAsking] = useState(false);
  return (
    <section style={{ background: T.surface2, border: `1px solid ${T.outline}`, borderRadius: 12, padding: 16, marginTop: 12 }}>
      {children}
      {asking ? (
        <div role="alert" style={{ marginTop: 12 }}>
          <p style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.5 }}>{scope}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button onClick={() => setAsking(false)}>No, conservarlo</Button>
            <Button variant="danger" icon={Trash2} onClick={onDiscard}>Descartar</Button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          <Button size="lg" variant="primary" icon={Play} onClick={onResume}>{resume}</Button>
          <Button variant="ghost" onClick={() => setAsking(true)} style={{ border: "none", color: T.dim }}>Descartar…</Button>
        </div>
      )}
    </section>
  );
}

export function DraftRecoveryModal({ drafts, teamName, onResumeMatch, onDiscardMatch, onResumeTraining, onDiscardTraining }) {
  const m = drafts.match;
  // Segundos con la app cerrada y el reloj en marcha. Más de una hora ya no es el mismo partido.
  const fuera = m && m.running ? Math.floor((Date.now() - new Date(m.savedAt).getTime()) / 1000) : 0;
  const ofrecerFuera = fuera > 0 && fuera < 3600;
  const t = drafts.training;
  const line = { fontSize: 14, color: T.dim, lineHeight: 1.5 };
  return (
    <Overlay style={{ alignItems: "center", zIndex: 95 }} label="Hay algo sin terminar">
      <div style={{ ...modalCard, maxWidth: 440, borderRadius: 16 }} className="fadein">
        <h2 className="display" style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>{m ? "Tienes un partido a medias" : "Tienes un entrenamiento a medias"}</h2>
        {m && (
          <Draft resume={ofrecerFuera ? "Retomar con el reloj parado" : "Retomar partido"} onResume={() => onResumeMatch(m)} onDiscard={onDiscardMatch}
            scope={`Se borrará solo este partido sin terminar${m.rivalName ? ` contra ${m.rivalName}` : ""}. Los partidos guardados y la plantilla no cambian. No se puede deshacer.`}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{teamName || "Equipo"}</div>
            <div className="display" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{golesPropios(m)} – {m.rivalScore || 0} <span style={{ fontSize: 20 }}>{m.rivalName || "Rival"}</span></div>
            <div style={line}>{halfLabel(m.half)}, quedan {fmtClock(Math.max(0, halfMinutesFor(m.half, m.halfLength || 20, m.overtimeLength) * 60 - (m.seconds || 0)))}</div>
            <div style={line}>Último guardado: {when(m.savedAt)}</div>
            {ofrecerFuera ? (
              <Button size="lg" icon={Play} style={{ width: "100%", marginTop: 12 }} onClick={() => onResumeMatch(m, Math.floor((Date.now() - new Date(m.savedAt).getTime()) / 1000))}>Seguir y sumar el tiempo fuera ({fmtClock(fuera)})</Button>
            ) : <div style={line}>Al retomarlo, el reloj estará parado.</div>}
          </Draft>
        )}
        {t && (
          <Draft resume="Retomar entrenamiento" onResume={() => onResumeTraining(t)} onDiscard={onDiscardTraining}
            scope="Se borrará solo este entrenamiento sin terminar. Lo ya guardado no cambia. No se puede deshacer.">
            <div style={{ fontSize: 15, fontWeight: 600 }}>Entrenamiento de {fmtMin(t.trainingSeconds || 0)}</div>
            <div style={line}>Último guardado: {when(t.savedAt)}</div>
          </Draft>
        )}
      </div>
    </Overlay>
  );
}
