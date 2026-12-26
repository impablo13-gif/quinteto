/* Visión del anotador: calidad del dato de cada partido, avisos, editor de
 * acciones después del partido (corregir jugador o zona, borrar, añadir la que
 * se olvidó) y cotejo con el acta oficial. Los goles se corrigen en Partidos. */
import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { T } from "../../../theme/theme.js";
import { Button } from "../../../ui/kit.jsx";
import { fmtClock, halfLabel, halfMinutesFor } from "../../../domain/match.js";
import { DISCIPLINE_LABEL, ZONED_LABEL, PITCH_ZONES_FINE, PITCH_ZONE_LABEL } from "../../../domain/catalog.js";
import { compareWithActa, dataHealth } from "../../../domain/insights.js";
import { addEvent, deleteEvent, editableEvents, updateEvent } from "../../../domain/eventEdit.js";
import { fixSavedHalf, savedHalfCut } from "../../../domain/halves.js";
import { Empty, MatchPicker, Section, Table, labelStyle, matchLabel, pickMatch, selectStyle } from "./shared.jsx";

const LEVEL = { verde: ["Bien", T.positive], ambar: ["Revisar", T.warning], rojo: ["Incompleto", T.negative] };
const KEY_LABEL = { ...ZONED_LABEL, ...DISCIPLINE_LABEL };
const ADDABLE = ["turnovers", "recoveries", "shotsOn", "shotsOff", "shotsPost", "fouls", "foulsReceived", "yellow", "red"];
const ordenar = (l) => [...l].sort((a, b) => (a.half - b.half) || (b.remaining - a.remaining));
const pct = (v) => (v === null ? "—" : `${Math.round(v * 100)}%`);

function Badge({ level }) {
  const [txt, color] = LEVEL[level];
  return <span style={{ fontSize: 12, fontWeight: 800, color: T.onTone, background: color, borderRadius: 6, padding: "2px 8px" }}>{txt}</span>;
}

/* Para partidos ya guardados en los que se empezó la 2ª parte sin querer. */
function HalfFix({ match, onApply }) {
  const info = savedHalfCut(match);
  const [value, setValue] = useState(null); // { mm, ss } escrito a mano; null = lo propuesto
  if (!info) return null;
  const mm = value ? value.mm : String(Math.floor(info.max / 60));
  const ss = value ? value.ss : String(info.max % 60);
  const x = Math.min(info.max, (Number(mm) || 0) * 60 + (Number(ss) || 0));
  const fixed = fixSavedHalf(match, x);
  const secs = (mm_, h, id) => (((mm_.halves || []).find((d) => d.half === h) || { players: [] }).players.find((p) => p.id === id) || {}).seconds || 0;
  const rows = (match.players || []).filter((p) => p.seconds > 0);
  const input = (label, v, key) => (
    <input aria-label={label} inputMode="numeric" value={v} onChange={(e) => setValue({ mm, ss, [key]: e.target.value.replace(/\D/g, "").slice(0, 2) })} style={{ ...selectStyle, width: 56 }} />
  );
  return (
    <details style={{ marginBottom: 14, border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px" }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 14 }}>Corregir cambio de parte</summary>
      <div style={{ fontSize: 13, color: T.dim, margin: "8px 0", lineHeight: 1.5 }}>
        La 1ª parte se cerró quedando {fmtClock(info.len - info.cut)}. Si se empezó la 2ª sin querer, indica cuánto tiempo de lo anotado como 2ª (de {fmtClock(info.played2)} jugados) era todavía la 1ª.
        Los totales no cambian: se reparten bien entre las dos partes. Lo anotado sin minuto (como las paradas) se queda en la 2ª salvo que pase entera. Si el reloj llegó a 00:00 antes del final real, ese tiempo no se registró.
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 8 }}>
        {input("Minutos de 1ª", mm, "mm")}<span>:</span>{input("Segundos de 1ª", ss, "ss")}
        <span style={{ fontSize: 11.5, color: T.dim }}>min:seg que pasan a la 1ª</span>
      </div>
      <Table head={["Jugador", "1ª ahora", "1ª corregida", "2ª ahora", "2ª corregida"]} rows={rows.map((p) => [p.name, fmtClock(secs(match, 1, p.id)), fmtClock(secs(fixed, 1, p.id)), fmtClock(secs(match, 2, p.id)), fmtClock(secs(fixed, 2, p.id))])} />
      <Button size="sm" variant="secondary" disabled={!x} onClick={() => { onApply(fixed); setValue(null); }}>Aplicar corrección</Button>
      <span style={{ fontSize: 11.5, color: T.dim, marginLeft: 8 }}>Después pulsa «Guardar cambios».</span>
    </details>
  );
}

export function ScorerView({ matches, onUpdateMatch }) {
  const [date, setDate] = useState(null);
  const m = pickMatch(matches, date);
  const sorted = [...matches].sort((a, b) => new Date(b.date) - new Date(a.date));
  const [draft, setDraft] = useState(null); // copia del partido con cambios sin guardar
  useEffect(() => { setDraft(null); }, [m && m.date]);
  const work = draft || m;
  const events = work ? editableEvents(work) : [];
  const players = work ? (work.players || []) : [];
  const [add, setAdd] = useState({ key: "turnovers", playerIdx: 0, half: 1, mm: "", ss: "", zone: "" });
  const [acta, setActa] = useState({});
  useEffect(() => { setActa((m && m.acta) || {}); }, [m && m.date]);
  const health = work ? dataHealth(work) : null;
  const zoneOptions = [{ key: "", label: "Sin zona" }, ...PITCH_ZONES_FINE.map((z) => ({ key: z.key, label: z.label.replace("\n", " ") }))];
  const playerIdxOf = (ev) => players.findIndex((p) => (p.id && ev.playerId ? p.id === ev.playerId : p.name === ev.playerName && String(p.number) === String(ev.playerNumber)));
  const [addT, setAddT] = useState({ kind: "rival", half: 1, mm: "", ss: "" });
  const teamLists = { us: "foulEvents", rival: "foulEvents", exp: "rivalExpulsionEvents" };
  const timeline = work ? [
    ...(work.foulEvents || []).map((e) => ({ ...e, kind: e.side })),
    ...(work.rivalExpulsionEvents || []).map((e) => ({ ...e, kind: "exp" })),
  ].sort((a, b) => (a.half - b.half) || (b.remaining - a.remaining)) : [];
  const KIND_LABEL = { us: "Falta nuestra", rival: "Falta del rival", exp: "Expulsión del rival" };
  const patchTimeline = (ev, patch) => {
    const list = teamLists[ev.kind];
    setDraft({ ...work, [list]: ordenar((work[list] || []).map((e) => (e.id === ev.id ? { ...e, ...patch } : e))) });
  };
  const dropTimeline = (ev) => {
    const list = teamLists[ev.kind];
    setDraft({ ...work, [list]: (work[list] || []).filter((e) => e.id !== ev.id) });
  };
  const addTimeline = () => {
    const max = halfMinutesFor(addT.half, Number(work.halfLength) || 20, work.overtimeLength) * 60;
    const remaining = Math.min(max, (Number(addT.mm) || 0) * 60 + (Number(addT.ss) || 0));
    const list = teamLists[addT.kind];
    const ev = { id: `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`, half: addT.half, remaining, ...(addT.kind === "exp" ? {} : { side: addT.kind }) };
    setDraft({ ...work, [list]: ordenar([...(work[list] || []), ev]) });
  };
  const actaCmp = work ? compareWithActa(work, acta) : [];

  return (
    <div className="fadein">
      <Section title="Calidad del dato por partido" hint="Acciones con zona, goles con fase y zona, eventos con minuto y rotaciones. «Revisar» o «Incompleto» indican qué partidos repasar.">
        <Table minWidth={560} head={["Partido", "Estado", "Acciones con zona", "Goles con fase", "Goles con zona", "Rotaciones", "Avisos"]} rows={sorted.map((mm) => {
          const h = dataHealth(mm);
          return [matchLabel(mm), <Badge key="b" level={h.level} />, pct(h.zonedWithZone), pct(h.goalsWithPhase), pct(h.goalsForWithZone), h.hasRotations ? "Sí" : "No", h.checks.length];
        })} />
      </Section>

      <Section title="Repaso de un partido">
        <MatchPicker matches={matches} value={m && m.date} onChange={setDate} />
        {!work ? <Empty>Sin partidos.</Empty> : <>
          <HalfFix key={work.date} match={work} onApply={setDraft} />
          {health.checks.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              {health.checks.map((c, i) => <div key={i} style={{ fontSize: 12.5, marginBottom: 4, color: c.level === "warn" ? T.warning : T.dim }}>{c.level === "warn" ? "Aviso: " : "Nota: "}{c.text}</div>)}
            </div>
          )}
          <div style={{ fontSize: 11.5, color: T.dim, marginBottom: 8 }}>Al cambiar de jugador o borrar, se ajustan solos sus contadores, los de su parte y las faltas acumuladas. Los goles se corrigen desde Partidos.</div>
          {!events.length ? <Empty>Sin acciones anotadas.</Empty> : (
            <div style={{ maxHeight: 360, overflowY: "auto", border: `1px solid ${T.line}`, borderRadius: 10 }}>
              {events.map((ev) => (
                <div key={`${ev.list}-${ev.index}`} style={{ display: "grid", gridTemplateColumns: "88px minmax(110px, 1fr) minmax(130px, 1.3fr) minmax(120px, 1.2fr) 40px", gap: 6, alignItems: "center", padding: "6px 8px", borderTop: `1px solid ${T.line}`, fontSize: 13 }}>
                  <span style={{ color: T.dim, fontVariantNumeric: "tabular-nums" }}>{halfLabel(Number(ev.half) || 1).replace(" parte", "")} · {typeof ev.remaining === "number" ? fmtClock(ev.remaining) : "—"}</span>
                  <span style={{ fontWeight: 600 }}>{KEY_LABEL[ev.key] || ev.key}</span>
                  <select aria-label="Jugador" value={playerIdxOf(ev)} onChange={(e) => setDraft(updateEvent(work, ev.list, ev.index, { player: players[Number(e.target.value)] }))} style={{ ...selectStyle, minHeight: 34, padding: "4px 6px" }}>
                    {playerIdxOf(ev) < 0 && <option value={-1}>{ev.playerName || "?"}</option>}
                    {players.map((p, i) => <option key={i} value={i}>{p.number} · {p.name}</option>)}
                  </select>
                  <select aria-label="Zona" value={ev.zone || ""} onChange={(e) => setDraft(updateEvent(work, ev.list, ev.index, { zone: e.target.value }))} style={{ ...selectStyle, minHeight: 34, padding: "4px 6px" }}>
                    {ev.zone && !zoneOptions.some((z) => z.key === ev.zone) && <option value={ev.zone}>{PITCH_ZONE_LABEL[ev.zone] || ev.zone}</option>}
                    {zoneOptions.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}
                  </select>
                  <button type="button" onClick={() => setDraft(deleteEvent(work, ev.list, ev.index))} aria-label="Borrar esta acción" style={{ width: 36, height: 36, borderRadius: 8, border: `1px solid ${T.line}`, background: "transparent", color: T.negative, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-end", marginTop: 12 }}>
            <label><span style={labelStyle}>Añadir acción</span>
              <select value={add.key} onChange={(e) => setAdd({ ...add, key: e.target.value })} style={selectStyle}>{ADDABLE.map((k) => <option key={k} value={k}>{KEY_LABEL[k]}</option>)}</select></label>
            <label><span style={labelStyle}>Jugador</span>
              <select value={add.playerIdx} onChange={(e) => setAdd({ ...add, playerIdx: Number(e.target.value) })} style={selectStyle}>{players.map((p, i) => <option key={i} value={i}>{p.number} · {p.name}</option>)}</select></label>
            <label><span style={labelStyle}>Parte</span>
              <select value={add.half} onChange={(e) => setAdd({ ...add, half: Number(e.target.value) })} style={selectStyle}>{[1, 2, 3, 4].map((h) => <option key={h} value={h}>{halfLabel(h)}</option>)}</select></label>
            <label><span style={labelStyle}>Reloj (mm:ss)</span>
              <span style={{ display: "flex", gap: 4 }}>
                <input aria-label="Minutos" inputMode="numeric" value={add.mm} onChange={(e) => setAdd({ ...add, mm: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="mm" style={{ ...selectStyle, width: 48 }} />
                <input aria-label="Segundos" inputMode="numeric" value={add.ss} onChange={(e) => setAdd({ ...add, ss: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="ss" style={{ ...selectStyle, width: 48 }} />
              </span></label>
            <label><span style={labelStyle}>Zona</span>
              <select value={add.zone} onChange={(e) => setAdd({ ...add, zone: e.target.value })} style={selectStyle}>{zoneOptions.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}</select></label>
            <Button size="sm" variant="secondary" icon={Plus} disabled={!players.length} onClick={() => {
              const max = halfMinutesFor(add.half, Number(work.halfLength) || 20, work.overtimeLength) * 60;
              const remaining = Math.min(max, (Number(add.mm) || 0) * 60 + (Number(add.ss) || 0));
              setDraft(addEvent(work, { key: add.key, player: players[add.playerIdx], half: add.half, remaining, zone: add.zone || null }));
            }}>Añadir</Button>
          </div>

          <div style={{ fontWeight: 700, fontSize: 14, marginTop: 16, marginBottom: 4 }}>Faltas de equipo y expulsiones del rival, con minuto</div>
          <div style={{ fontSize: 11.5, color: T.dim, marginBottom: 8 }}>Sirven para saber cuándo se llegó a 5 faltas y cuánto duró la superioridad. Corregir aquí el minuto no cambia los contadores de faltas del partido.</div>
          {!timeline.length ? <Empty>Sin faltas de equipo ni expulsiones con minuto en este partido.</Empty> : (
            <div style={{ maxHeight: 260, overflowY: "auto", border: `1px solid ${T.line}`, borderRadius: 10 }}>
              {timeline.map((ev) => {
                const [mm, ss] = [Math.floor(ev.remaining / 60), ev.remaining % 60];
                const setClock = (nm, ns) => patchTimeline(ev, { remaining: Math.max(0, Math.min(halfMinutesFor(ev.half, Number(work.halfLength) || 20, work.overtimeLength) * 60, nm * 60 + ns)) });
                return (
                  <div key={ev.id} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "6px 8px", borderTop: `1px solid ${T.line}`, fontSize: 13 }}>
                    <span style={{ fontWeight: 600, minWidth: 130 }}>{KIND_LABEL[ev.kind] || ev.kind}</span>
                    <select aria-label="Parte" value={ev.half} onChange={(e) => patchTimeline(ev, { half: Number(e.target.value) })} style={{ ...selectStyle, minHeight: 34, padding: "4px 6px" }}>{[1, 2, 3, 4].map((h) => <option key={h} value={h}>{halfLabel(h)}</option>)}</select>
                    <input aria-label="Minutos" inputMode="numeric" value={mm} onChange={(e) => setClock(Number(e.target.value.replace(/\D/g, "").slice(0, 2)) || 0, ss)} style={{ ...selectStyle, width: 48, minHeight: 34 }} />
                    <input aria-label="Segundos" inputMode="numeric" value={ss} onChange={(e) => setClock(mm, Math.min(59, Number(e.target.value.replace(/\D/g, "").slice(0, 2)) || 0))} style={{ ...selectStyle, width: 48, minHeight: 34 }} />
                    <span style={{ color: T.dim }}>(tiempo que quedaba)</span>
                    <button type="button" onClick={() => dropTimeline(ev)} aria-label="Borrar" style={{ marginLeft: "auto", width: 36, height: 36, borderRadius: 8, border: `1px solid ${T.line}`, background: "transparent", color: T.negative, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-end", marginTop: 10 }}>
            <label><span style={labelStyle}>Añadir</span>
              <select value={addT.kind} onChange={(e) => setAddT({ ...addT, kind: e.target.value })} style={selectStyle}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label><span style={labelStyle}>Parte</span>
              <select value={addT.half} onChange={(e) => setAddT({ ...addT, half: Number(e.target.value) })} style={selectStyle}>{[1, 2, 3, 4].map((h) => <option key={h} value={h}>{halfLabel(h)}</option>)}</select></label>
            <label><span style={labelStyle}>Reloj (mm:ss)</span>
              <span style={{ display: "flex", gap: 4 }}>
                <input aria-label="Minutos" inputMode="numeric" value={addT.mm} onChange={(e) => setAddT({ ...addT, mm: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="mm" style={{ ...selectStyle, width: 48 }} />
                <input aria-label="Segundos" inputMode="numeric" value={addT.ss} onChange={(e) => setAddT({ ...addT, ss: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="ss" style={{ ...selectStyle, width: 48 }} />
              </span></label>
            <Button size="sm" variant="secondary" icon={Plus} onClick={addTimeline}>Añadir</Button>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <Button size="sm" variant="primary" icon={Save} disabled={!draft} onClick={() => { onUpdateMatch(draft); setDraft(null); }}>Guardar cambios</Button>
            {draft && <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Descartar cambios</Button>}
          </div>
        </>}
      </Section>

      {work && (
        <Section title="Cotejo con el acta" hint="Escribe lo que pone el acta oficial y compáralo con lo anotado. Se guarda con el partido."
          right={<Button size="sm" variant="ghost" icon={Save} disabled={JSON.stringify(acta) === JSON.stringify(m.acta || {})} onClick={() => onUpdateMatch({ ...(draft || m), acta })}>Guardar acta</Button>}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            {[["gf", "Goles a favor"], ["ga", "Goles en contra"], ["fouls1", "Faltas 1ª parte"], ["fouls2", "Faltas 2ª parte"], ["yellow", "Amarillas"], ["red", "Rojas"]].map(([k, l]) => (
              <label key={k} style={{ width: 110 }}><span style={labelStyle}>{l}</span>
                <input inputMode="numeric" value={acta[k] ?? ""} onChange={(e) => setActa({ ...acta, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) })} style={{ ...selectStyle, width: "100%", boxSizing: "border-box" }} /></label>
            ))}
          </div>
          {actaCmp.length ? <Table head={["Dato", "Anotado", "Acta", ""]} rows={actaCmp.map((r) => [r.label, r.ours, r.acta, <b key="c" style={{ color: r.ok ? T.positive : T.negative }}>{r.ok ? "Cuadra" : "No cuadra"}</b>])} /> : <Empty>Escribe algún dato del acta para comparar.</Empty>}
        </Section>
      )}
    </div>
  );
}
