/* Herramientas opcionales del directo: grupos, plan de cambios, objetivo de
 * minutos y notas del final. Se abren desde «Más»; ninguna cambia nada sola. */
import { useState } from "react";
import { AlertTriangle, ArrowRight, Check, Plus, Trash2, X } from "lucide-react";
import { T, iconBtnSm, modalCard, alpha } from "../theme/theme.js";
import { Button, Eyebrow, Overlay } from "../ui/kit.jsx";
import { fmtClock, fmtMin } from "../domain/match.js";
import { SITUACIONES, meterGrupo, repartoIgual, segundosPrevistos, situacion, tramosPorParte } from "../domain/banquillo.js";

export const small = { fontSize: 12, color: T.dim, lineHeight: 1.45 };
export const campo = { background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 9, color: T.text, padding: "8px 10px", fontSize: 14, minHeight: 40, boxSizing: "border-box" };
export const Ventana = ({ titulo, sub, onClose, ancho = 520, children }) => (
  <Overlay onClose={onClose} label={titulo}>
    <div style={{ ...modalCard, maxWidth: ancho, maxHeight: "88vh", overflowY: "auto" }} className="fadein" onClick={(e) => e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 10 }}>
        <div><div className="display" style={{ fontSize: 18, fontWeight: 600 }}>{titulo}</div>{sub && <div style={small}>{sub}</div>}</div>
        <button onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button>
      </div>
      {children}
    </div>
  </Overlay>
);
const Ficha = ({ p, on, onClick, disabled }) => (
  <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} style={{ border: `1.5px solid ${on ? T.accent : T.line}`, background: on ? alpha(T.accent, 0.12) : T.surface2, color: T.text, borderRadius: 10, padding: "6px 10px", minHeight: 40, fontSize: 13, fontWeight: 600, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.45 : 1 }}>
    {on && <Check size={12} aria-hidden="true" />} {p.number} · {p.name}
  </button>
);

export function MenuMas({ opciones, onClose }) {
  return (
    <Ventana titulo="Más herramientas" onClose={onClose} ancho={420}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {opciones.map(([label, onClick]) => <Button key={label} onClick={() => { onClose(); onClick(); }} style={{ minHeight: 56, justifyContent: "center" }}>{label}</Button>)}
      </div>
    </Ventana>
  );
}

/* Tocar primero al jugador: sus acciones, y «Sacar» para no perder el gesto de siempre. */
export function AccionesJugador({ player, onPick, onSacar, onClose }) {
  const A = [["shotsOn", "Tiro a puerta"], ["shotsOff", "Tiro fuera"], ["shotsPost", "Tiro al palo"], ["goals", "Gol"], ["turnovers", "Pérdida"], ["recoveries", "Recuperación"], ["fouls", "Falta cometida"], ["foulsReceived", "Falta recibida"], ["yellow", "Amarilla"], ["red", "Roja"]];
  return (
    <Ventana titulo={`${player.number} · ${player.name}`} onClose={onClose} ancho={420}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {A.map(([k, label]) => <Button key={k} onClick={() => onPick(k, label)} style={{ minHeight: 52, justifyContent: "center" }}>{label}</Button>)}
      </div>
      <Button variant="ghost" onClick={onSacar} style={{ width: "100%", marginTop: 10, minHeight: 48, justifyContent: "center" }}>Sacar de la pista</Button>
    </Ventana>
  );
}

/* Dorsal del rival, opcional: primero los que ya han salido. */
export function DorsalRival({ valor, usados, onChange }) {
  const [otro, setOtro] = useState("");
  const lista = [...new Set([...(valor ? [valor] : []), ...usados])].slice(0, 8);
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", margin: "4px 0 12px" }}>
      <span style={small}>Dorsal rival (opcional)</span>
      {lista.map((d) => <button key={d} type="button" aria-pressed={valor === d} onClick={() => onChange(valor === d ? null : d)} style={{ minWidth: 40, minHeight: 36, borderRadius: 9, border: `1.5px solid ${valor === d ? T.accent : T.line}`, background: valor === d ? T.accent : T.surface2, color: valor === d ? T.ink : T.text, fontWeight: 700, cursor: "pointer" }}>{d}</button>)}
      <input value={otro} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 2); setOtro(v); onChange(v || null); }} inputMode="numeric" placeholder="Nº" aria-label="Otro dorsal rival" style={{ ...campo, width: 56, minHeight: 36, padding: "4px 8px" }} />
    </div>
  );
}

export function Grupos({ grupos, players, onCourt, porteroId, noDisponibles, max, onGuardar, onMeter, onClose }) {
  const [elegido, setElegido] = useState(null);
  const [sust, setSust] = useState({});
  const [nuevo, setNuevo] = useState(null); // { nombre, ids }
  const nombre = (id) => { const p = players.find((x) => x.id === id); return p ? `${p.number} · ${p.name}` : "ya no está"; };
  const campoJ = players.filter((p) => !p.isGK);
  if (nuevo) {
    const repetido = grupos.some((g) => g.nombre === nuevo.nombre.trim());
    return (
      <Ventana titulo="Grupo nuevo" sub="Hasta cuatro jugadores de campo; el portero se conserva siempre." onClose={() => setNuevo(null)}>
        <input autoFocus value={nuevo.nombre} maxLength={24} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Nombre (p. ej. Primer cuarteto)" aria-label="Nombre del grupo" style={{ ...campo, width: "100%", marginBottom: 10 }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {campoJ.map((p) => { const on = nuevo.ids.includes(p.id); return <Ficha key={p.id} p={p} on={on} disabled={!on && nuevo.ids.length >= 4} onClick={() => setNuevo({ ...nuevo, ids: on ? nuevo.ids.filter((x) => x !== p.id) : [...nuevo.ids, p.id] })} />; })}
        </div>
        {repetido && <div style={{ ...small, color: T.warning, marginTop: 8 }}>Ya hay un grupo con ese nombre.</div>}
        <Button variant="primary" disabled={!nuevo.nombre.trim() || !nuevo.ids.length || repetido} onClick={() => { onGuardar([...grupos, nuevo]); setNuevo(null); }} style={{ width: "100%", marginTop: 12 }}>Guardar grupo</Button>
      </Ventana>
    );
  }
  if (elegido) {
    const r = meterGrupo({ grupo: elegido.ids, onCourt, porteroId, noDisponibles, sustitutos: sust, max });
    const libres = players.filter((p) => !noDisponibles.has(p.id) && p.id !== porteroId && !elegido.ids.includes(p.id));
    return (
      <Ventana titulo={elegido.nombre} onClose={() => { setElegido(null); setSust({}); }}>
        {elegido.ids.filter((id) => noDisponibles.has(id)).map((id) => (
          <label key={id} style={{ display: "block", marginBottom: 10, fontSize: 13 }}>
            <AlertTriangle size={13} color={T.warning} aria-hidden="true" /> {nombre(id)} no puede jugar. Sustituto:
            <select value={sust[id] || ""} onChange={(e) => setSust({ ...sust, [id]: e.target.value })} style={{ ...campo, width: "100%", marginTop: 4 }}>
              <option value="">Elegir…</option>
              {libres.filter((p) => !Object.entries(sust).some(([k, v]) => k !== id && v === p.id)).map((p) => <option key={p.id} value={p.id}>{p.number} · {p.name}</option>)}
            </select>
          </label>
        ))}
        <Eyebrow>Entran</Eyebrow><div style={{ fontSize: 15, margin: "4px 0 10px", color: T.positive }}>{r.entran.map(nombre).join(", ") || "Nadie: ya están"}</div>
        <Eyebrow>Salen</Eyebrow><div style={{ fontSize: 15, margin: "4px 0 12px" }}>{r.salen.map(nombre).join(", ") || "Nadie"}</div>
        <Button variant="primary" disabled={r.faltan.length > 0 || !r.entran.length} onClick={() => { onMeter(r.final, elegido.nombre); onClose(); }} style={{ width: "100%", minHeight: 52, justifyContent: "center" }}>Hacer el cambio</Button>
      </Ventana>
    );
  }
  return (
    <Ventana titulo="Grupos" sub="Mételos en pista de un toque." onClose={onClose}>
      {!grupos.length && <p style={small}>Aún no hay grupos. Crea uno con los jugadores que suelen entrar juntos.</p>}
      {grupos.map((g) => (
        <div key={g.nombre} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <Button onClick={() => setElegido(g)} style={{ flex: 1, minHeight: 52, justifyContent: "flex-start" }}><span style={{ textAlign: "left" }}>{g.nombre}<span style={{ ...small, display: "block", fontWeight: 400 }}>{g.ids.map(nombre).join(", ")}</span></span></Button>
          <Button variant="ghost" icon={Trash2} aria-label={`Borrar ${g.nombre}`} onClick={() => onGuardar(grupos.filter((x) => x !== g))} />
        </div>
      ))}
      {grupos.length < 8 && <Button icon={Plus} onClick={() => setNuevo({ nombre: "", ids: [] })}>Grupo nuevo</Button>}
    </Ventana>
  );
}

export function PlanCambios({ plan, players, halfMinutes, onGuardar, onClose }) {
  const [p, setP] = useState(() => plan || { cada: 4, partes: { 1: [], 2: [] } });
  const [parte, setParte] = useState(1);
  const n = tramosPorParte(halfMinutes, p.cada);
  const tramos = Array.from({ length: n }, (_, i) => (p.partes[parte] || [])[i] || []);
  const poner = (i, ids) => setP({ ...p, partes: { ...p.partes, [parte]: tramos.map((t, j) => (j === i ? ids : t)) } });
  const prev = segundosPrevistos(p, halfMinutes);
  const mal = tramos.some((t) => t.length && (t.length !== 5 || players.filter((x) => t.includes(x.id) && x.isGK).length !== 1));
  return (
    <Ventana titulo="Plan de cambios" sub="Quién está en pista en cada tramo. En el partido te avisa; el cambio lo haces tú." onClose={onClose} ancho={760}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        <label style={small}>Tramos de <input type="number" min={1} max={halfMinutes} defaultValue={p.cada} onBlur={(e) => { const c = Math.min(halfMinutes, Math.max(1, Math.round(Number(e.target.value)) || 4)); setP({ ...p, cada: c }); }} style={{ ...campo, width: 64 }} /> min</label>
        {[1, 2].map((h) => <Button key={h} size="sm" variant={parte === h ? "primary" : "secondary"} aria-pressed={parte === h} onClick={() => setParte(h)}>{h}ª parte</Button>)}
        {parte === 2 && <Button size="sm" variant="ghost" onClick={() => setP({ ...p, partes: { ...p.partes, 2: p.partes[1] || [] } })}>Copiar la 1ª</Button>}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
          <thead><tr><th style={{ textAlign: "left", padding: 4 }}>Jugador</th>{tramos.map((t, i) => <th key={i} style={{ padding: 4, color: t.length === 5 ? T.text : T.warning }}>{i * p.cada}'<div style={{ fontSize: 10, fontWeight: 400 }}>{t.length}/5</div></th>)}<th style={{ padding: 4 }}>Total</th></tr></thead>
          <tbody>{players.map((j) => (
            <tr key={j.id} style={{ borderTop: `1px solid ${T.line}` }}>
              <td style={{ padding: 4, whiteSpace: "nowrap" }}>{j.number} · {j.name}{j.isGK ? " (P)" : ""}</td>
              {tramos.map((t, i) => { const on = t.includes(j.id); return (
                <td key={i} style={{ padding: 2, textAlign: "center" }}><button type="button" aria-pressed={on} aria-label={`${j.name}, minuto ${i * p.cada}`} onClick={() => (on ? poner(i, t.filter((x) => x !== j.id)) : t.length < 5 && poner(i, [...t, j.id]))} style={{ width: 40, height: 36, borderRadius: 8, border: `1px solid ${on ? T.accent : T.line}`, background: on ? T.accent : "transparent", color: T.ink, cursor: "pointer" }}>{on && <Check size={14} />}</button></td>
              ); })}
              <td style={{ padding: 4, textAlign: "center" }}>{fmtMin(prev[j.id] || 0)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {mal && <div style={{ ...small, color: T.warning, marginTop: 8 }}>Hay tramos sin cinco jugadores o sin un portero. Puedes guardar igual.</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        {plan && <Button variant="ghost" onClick={() => { onGuardar(null); onClose(); }}>Quitar el plan</Button>}
        <Button variant="primary" style={{ flex: 1 }} onClick={() => { onGuardar(p); onClose(); }}>Guardar plan</Button>
      </div>
    </Ventana>
  );
}

export function ProximoCambio({ sig, players, onHacer, onSaltar }) {
  if (!sig) return null;
  const nombre = (id) => (players.find((p) => p.id === id) || { name: "?" }).name;
  const toca = sig.en <= 0;
  return (
    <div role="status" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, border: `1.5px solid ${toca ? T.accent : T.line}`, borderRadius: 12, padding: "8px 12px", marginBottom: 14, fontSize: 13 }}>
      <strong className="display" style={{ fontSize: 16 }}>{toca ? "Toca cambio" : `Cambio en ${fmtClock(sig.en)}`}</strong>
      <span style={{ flex: 1, minWidth: 160 }}><span style={{ color: T.positive }}>{sig.entran.map(nombre).join(", ") || "—"}</span> <ArrowRight size={12} aria-label="por" /> {sig.salen.map(nombre).join(", ") || "—"}
        {sig.afectados.length > 0 && <span style={{ color: T.warning, display: "block" }}>No puede jugar: {sig.afectados.map(nombre).join(", ")}</span>}</span>
      <Button size="sm" variant={toca ? "primary" : "secondary"} disabled={!sig.entran.length} onClick={onHacer}>Hacerlo</Button>
      <Button size="sm" variant="ghost" onClick={onSaltar}>Saltar</Button>
    </div>
  );
}

export function Objetivos({ objetivos, players, minutosPartido, onGuardar, onClose }) {
  const [o, setO] = useState(objetivos || {});
  return (
    <Ventana titulo="Objetivo de minutos" sub="Cada tarjeta dirá si va por debajo, en línea o por encima. No se cambia a nadie solo." onClose={onClose}>
      <Button onClick={() => setO(repartoIgual(players, minutosPartido))} style={{ marginBottom: 10 }}>Repartir a partes iguales</Button>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
        {players.map((p) => (
          <label key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input type="number" inputMode="numeric" min={0} max={minutosPartido} value={o[p.id] ?? ""} onChange={(e) => { const { [p.id]: _, ...r } = o; setO(e.target.value === "" ? r : { ...r, [p.id]: Math.max(0, Math.min(minutosPartido, Number(e.target.value))) }); }} style={{ ...campo, width: 70 }} /> {p.number} · {p.name}
          </label>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        {objetivos && <Button variant="ghost" onClick={() => { onGuardar(null); onClose(); }}>Quitar</Button>}
        <Button variant="primary" style={{ flex: 1 }} onClick={() => { onGuardar(Object.keys(o).length ? o : null); onClose(); }}>Guardar</Button>
      </div>
    </Ventana>
  );
}

export function NoDisponibles({ ids, players, onGuardar, onClose }) {
  return (
    <Ventana titulo="No disponibles" sub="Lesionados o tocados: el plan y los grupos no contarán con ellos. No los saca de la pista." onClose={onClose}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{players.map((p) => { const on = ids.includes(p.id); return <Ficha key={p.id} p={p} on={on} onClick={() => onGuardar(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])} />; })}</div>
    </Ventana>
  );
}

export function NotasFinal({ finales, players, onGuardar, onClose }) {
  const [f, setF] = useState(finales || {});
  const pon = (k, patch) => setF({ ...f, [k]: { texto: "", ids: [], ...f[k], ...patch } });
  return (
    <Ventana titulo="Final del partido" sub="Consigna y quinteto para los últimos 5 minutos. Se quedan guardados para el siguiente partido." onClose={onClose}>
      {SITUACIONES.map(([k, label]) => { const x = f[k] || { texto: "", ids: [] }; return (
        <div key={k} style={{ borderTop: `1px solid ${T.line}`, padding: "10px 0" }}>
          <Eyebrow>{label}</Eyebrow>
          <textarea value={x.texto} maxLength={240} rows={2} onChange={(e) => pon(k, { texto: e.target.value })} aria-label={`Consigna ${label.toLowerCase()}`} style={{ ...campo, width: "100%", margin: "6px 0", resize: "vertical" }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{players.map((p) => { const on = x.ids.includes(p.id); return <Ficha key={p.id} p={p} on={on} disabled={!on && x.ids.length >= 5} onClick={() => pon(k, { ids: on ? x.ids.filter((i) => i !== p.id) : [...x.ids, p.id] })} />; })}</div>
        </div>
      ); })}
      <Button variant="primary" style={{ width: "100%" }} onClick={() => { onGuardar(f); onClose(); }}>Guardar</Button>
    </Ventana>
  );
}

export function PanelFinal({ favor, contra, remaining, faltas, faltasRival, tiempos, finales, players }) {
  const s = situacion(favor, contra), x = (finales || {})[s];
  const dato = (label, v) => <div><div style={{ fontSize: 11, color: T.dim }}>{label}</div><div className="display" style={{ fontSize: 24, fontWeight: 700 }}>{v}</div></div>;
  return (
    <div style={{ border: `1.5px solid ${T.warning}`, borderRadius: 14, padding: 12, marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>{dato("Marcador", `${favor}-${contra}`)}{dato("Quedan", fmtClock(remaining))}{dato("Faltas", `${faltas}-${faltasRival}`)}{dato("T.M. nuestros / rival", tiempos)}</div>
      <div style={{ marginTop: 8, fontSize: 16 }}><strong>{SITUACIONES.find(([k]) => k === s)[1]}:</strong> {x && (x.texto || x.ids.length) ? x.texto : <span style={small}>sin consigna preparada (Más → Final del partido)</span>}</div>
      {x && x.ids.length > 0 && <div style={{ fontSize: 14, marginTop: 4 }}>{x.ids.map((id) => players.find((p) => p.id === id)).filter(Boolean).map((p) => `${p.number} ${p.name}`).join(" · ")}</div>}
    </div>
  );
}
