/* Menú «Partido»: lo que no hace falta tener delante mientras se juega,
 * agrupado por lo que provoca. El cierre va el último y aparte. */
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, ChevronRight, ClipboardList, Clock3, Crosshair, Flag, Maximize2, Minimize2, Minus, Plus, Timer, Undo2, UserX, X } from "lucide-react";
import { T, iconBtnSm, modalCard } from "../theme/theme.js";
import { MAX_HALVES, clamp, fmtClock, halfLabel } from "../domain/match.js";
import { COMPETITION_SUGGESTIONS } from "../domain/catalog.js";
import { CrestAvatar } from "../ui/common.jsx";
import { Button, Field, Overlay } from "../ui/kit.jsx";

const STEPS = [[1, "0:01"], [5, "0:05"], [10, "0:10"], [30, "0:30"], [60, "1:00"]];

/* Corrección del reloj con el antes y el después a la vista. */
function ClockFix({ remaining, onAdjust }) {
  const [from, setFrom] = useState(null);
  const step = (s) => { if (from === null) setFrom(remaining); onAdjust(s); };
  return (
    <div className="mm-clock">
      <div className="mm-clock-now" role="status">
        {from !== null && <><span>Antes <b className="display">{fmtClock(from)}</b></span><ArrowRight size={16} aria-hidden="true" /></>}
        <span>Ahora <b className="display">{fmtClock(remaining)}</b></span>
      </div>
      {[[-1, "Bajar", Minus], [1, "Subir", Plus]].map(([sign, label, Icon]) => (
        <div key={label} className="mm-steps">
          <span>{label}</span>
          {STEPS.map(([secs, txt]) => <button key={secs} type="button" onClick={() => step(sign * secs)} aria-label={`${label} el reloj ${txt}`}><Icon size={12} aria-hidden="true" />{txt}</button>)}
        </div>
      ))}
      <p className="mm-note">Los minutos de quien está en pista cambian lo mismo que el reloj.</p>
    </div>
  );
}

export function MatchMenu({ app, focus, onClose }) {
  const {
    half, remaining, halfLength, setHalfLength, durationLocked, overtimeLength, rivalName, setRivalName, rivalCrest, venue, setVenue, competition, setCompetition,
    matchStartTime, convocados, liveAvisos, avisosBanco, toggleAvisosBanco, isFullscreen, toggleFullscreen, rivalScore,
  } = app;
  const box = useRef(null);
  useEffect(() => { const el = box.current && box.current.querySelector(`[data-sec="${focus}"]`); if (el) el.scrollIntoView({ block: "start" }); }, [focus]);
  // Las acciones que abren otra ventana o cambian de fase cierran el menú.
  const go = (fn) => () => { onClose(); fn(); };
  const phoneOnly = window.matchMedia("(max-width: 599px)").matches;
  return (
    <Overlay onClose={onClose} label="Menú del partido">
      <div ref={box} className="fadein mm" style={modalCard} onClick={(e) => e.stopPropagation()}>
        <div className="mm-top"><h2 className="display">Partido</h2><button type="button" onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={20} /></button></div>

        <section data-sec="avisos"><h3>Avisos</h3>
          {liveAvisos.length ? <ul className="mm-avisos">{liveAvisos.map((a) => <li key={a.key}><AlertTriangle size={16} color={T.warning} aria-hidden="true" /><span>{a.text}</span>{a.accion === "arrancar" && <Button size="sm" variant="primary" onClick={go(() => app.setClockRunning(true))}>Poner en marcha</Button>}</li>)}</ul> : <p className="mm-note">Ahora mismo no hay nada que revisar.</p>}
          <label className="mm-check"><input type="checkbox" checked={avisosBanco} onChange={toggleAvisosBanco} />Avisarme de relevos, límite de faltas y quintetos que encajan</label>
        </section>

        <section><h3>Durante el juego</h3>
          <div className="mm-grid">
            {phoneOnly && <Button icon={Crosshair} onClick={go(() => app.armRivalChance())}>Ocasión rival</Button>}
            {phoneOnly && <Button icon={Clock3} onClick={go(() => app.registerTimeout("for"))}>T.M. nuestro</Button>}
            {phoneOnly && <Button icon={Clock3} onClick={go(() => app.registerTimeout("against"))}>T.M. rival</Button>}
            <Button icon={UserX} onClick={go(app.armRivalExpulsion)}>Expulsión del rival</Button>
            <Button icon={Timer} onClick={go(() => app.setSummaryOpen(true))}>Resumen</Button>
            <Button icon={Undo2} disabled={!rivalScore} onClick={go(app.removeRivalGoal)}>Quitar último gol rival</Button>
          </div>
        </section>

        <section data-sec="reloj"><h3>Corregir el reloj</h3><ClockFix remaining={remaining} onAdjust={app.adjustClock} /></section>

        <section><h3>Partes</h3>
          <div className="mm-grid">
            {(half === 1 || (half < MAX_HALVES && remaining <= 0)) && <Button icon={ChevronRight} onClick={go(app.startNextHalf)}>Empezar {halfLabel(half + 1).toLowerCase()}{half >= 2 ? ` (${overtimeLength} min)` : ""}</Button>}
            {half >= 2 && <Button icon={Undo2} onClick={go(app.backToPrevHalf)}>Volver a la {halfLabel(half - 1).toLowerCase()}</Button>}
          </div>
          {half >= 2 && <p className="mm-note">Volver sirve si cambiaste de parte sin querer. No se pierde nada de lo anotado.</p>}
        </section>

        <section data-sec="datos"><h3>Preparación</h3>
          <div className="mm-fields">
            <div className="mm-rival">
              <CrestAvatar crest={rivalCrest} size={48} onPick={app.handleRivalCrestFile} onReframe={app.handleRivalCrestReframe} onRemove={app.handleRivalCrestRemove} />
              <Field label="Rival"><input value={rivalName} onChange={(e) => setRivalName(e.target.value)} onFocus={(e) => e.target.select()} /></Field>
            </div>
            <Field label="Pabellón"><input value={venue} onChange={(e) => setVenue(e.target.value)} /></Field>
            <Field label="Competición"><input value={competition} onChange={(e) => setCompetition(e.target.value)} list="live-competition-suggestions" /></Field>
            <datalist id="live-competition-suggestions">{COMPETITION_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
            <Field label="Minutos por parte" hint={durationLocked ? "Solo se cambia antes de empezar" : undefined}>
              <input type="number" inputMode="numeric" min={1} max={60} value={halfLength} disabled={durationLocked} onChange={(e) => { if (e.target.value === "") return; setHalfLength(clamp(Math.round(Number(e.target.value)) || 1, 1, 60)); }} />
            </Field>
          </div>
          <div className="mm-grid">
            <Button icon={ClipboardList} onClick={go(() => app.setConvocatoriaMode(convocados ? "editar" : "nuevo"))}>{convocados ? `Convocatoria (${convocados.length})` : "Hacer convocatoria"}</Button>
            <Button icon={isFullscreen ? Minimize2 : Maximize2} onClick={go(toggleFullscreen)}>{isFullscreen ? "Vista normal" : "Pantalla completa"}</Button>
          </div>
          {matchStartTime && <p className="mm-note">Hora de inicio: {matchStartTime}</p>}
          <p className="mm-note mm-keys">Teclado: espacio, reloj · G, gol · R, gol rival · A, acciones · T, tarjeta · O, ocasión rival · Z, deshacer · Esc, cancelar.</p>
        </section>

        <section className="mm-end"><h3>Cierre</h3>
          <p className="mm-note">Antes de guardar verás el resultado y lo que convenga revisar.</p>
          <Button icon={Flag} onClick={go(() => app.setConfirmEnd(true))}>Finalizar partido</Button>
        </section>
      </div>
    </Overlay>
  );
}
