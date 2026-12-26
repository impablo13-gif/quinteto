/* Tarjeta del entrenamiento y ficha rápida de un jugador. El partido en
 * directo se pinta en MatchScreen.jsx. */
import { Minus, Plus, X } from "lucide-react";
import { T, iconBtnSm, modalCard, alpha } from "../theme/theme.js";
import { FONTS } from "../brand/tokens.js";
import { fmtMin } from "../domain/match.js";
import { GK_ACTIONS, STAT_DEFS } from "../ui/catalog.jsx";
import { Avatar } from "../ui/common.jsx";
import { Overlay } from "../ui/kit.jsx";

export function TrainingPlayerCard({ player, seconds, active, onToggle }) {
  return (
    <button
      type="button" aria-pressed={active} aria-label={`${player.number}, ${player.name}, ${active ? "activo" : "parado"}`}
      onClick={onToggle}
      className="tap-target"
      style={{
        background: active ? alpha(T.accent, 0.15) : T.surface,
        border: `2px solid ${active ? T.accent : T.line}`,
        borderRadius: 14, padding: 12, cursor: "pointer", textAlign: "left", color: "inherit", font: "inherit",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Avatar player={player} size={56} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: active ? T.text : T.dim, fontWeight: 600 }}>{player.position}{player.isGK ? " · GK" : ""}</div>
          <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 100 }}>{player.name}</div>
          <div className="display" style={{ fontSize: 18, fontWeight: 700, color: active ? T.accent : T.dim }}>{fmtMin(seconds)}</div>
        </div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, letterSpacing: 0.3, color: active ? T.accent : T.dim }}>
        {active ? "● Activo" : "○ Parado"}
      </div>
    </button>
  );
}

export function StatDrawer({ player, stats, canSave, onClose, onBump }) {
  return (
    <Overlay onClose={onClose}>
      <div style={{ ...modalCard, maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()} className="fadein">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar player={player} size={48} />
            <div>
              <div style={{ fontSize: 12, color: T.dim }}>{player.position}{player.isGK ? " · Portero" : ""} · #{player.number}</div>
              <div className="display" style={{ fontSize: 19, fontWeight: 600 }}>{player.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="display" style={{ fontSize: 24, fontWeight: 700, color: T.accent, margin: "12px 0 14px" }}>{fmtMin(stats.seconds)} <span style={{ fontSize: 13, color: T.dim, fontFamily: FONTS.ui }}>jugados</span></div>

        {/* Goles y asistencias NO se tocan desde aqui: un gol sumado a mano sube el
            marcador pero no deja fase, asistente, zona ni quinteto, y el resumen, la
            tabla de fases y el informe no lo ven. Se anotan con el boton Gol. */}
        <div style={{ fontSize: 12, color: T.dim, marginBottom: 10 }}>
          Goles: <strong style={{ color: T.text }}>{stats.goals || 0}</strong> · Asistencias: <strong style={{ color: T.text }}>{stats.assists || 0}</strong> — se anotan con el botón <strong>Gol</strong>.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {STAT_DEFS.filter((d) => d.key !== "goals" && d.key !== "assists").map((d) => (
            <StatButton key={d.key} def={d} value={stats[d.key] || 0} onInc={() => onBump(d.key, 1)} onDec={() => onBump(d.key, -1)} />
          ))}
          {/* Paradas: solo para quien puede pararlas — el portero de plantilla,
              o quien esté ahora mismo jugando de portero-jugador. */}
          {canSave && GK_ACTIONS.map((d) => (
            <StatButton key={d.key} def={d} value={stats[d.key] || 0} onInc={() => onBump(d.key, 1)} onDec={() => onBump(d.key, -1)} />
          ))}
        </div>
      </div>
    </Overlay>
  );
}

export function StatButton({ def, value, onInc, onDec }) {
  const Icon = def.icon;
  return (
    <div style={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Icon size={16} color={def.color} /><span style={{ fontSize: 14 }}>{def.label}</span></div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onDec} style={iconBtnSm} aria-label={`Restar ${def.label.toLowerCase()}`}><Minus size={12} /></button>
        <span className="display" style={{ minWidth: 16, textAlign: "center", fontWeight: 600 }}>{value}</span>
        <button onClick={onInc} style={{ ...iconBtnSm, border: `2px solid ${def.color}` }} aria-label={`Sumar ${def.label.toLowerCase()}`}><Plus size={12} /></button>
      </div>
    </div>
  );
}
