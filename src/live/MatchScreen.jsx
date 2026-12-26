/* Partido en directo. Una sola pantalla en tres bandas que no se pisan:
 *   cabecera (marcador, reloj, estado) · quinteto y banquillo · registro.
 * Lo que se usa de vez en cuando (preparación, partes, correcciones y cierre)
 * vive en el menú «Partido» (MatchMenu.jsx). El estado y las reglas siguen en
 * useAppController: aquí solo se pinta y se llama. */
import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Check, ChevronLeft, ChevronRight, ClipboardList, Clock3, Cloud, CloudOff, Crosshair, Flag, Footprints, Hand, Menu, Minus, Pause, Play, Plus, Save, Timer, Undo2, X } from "lucide-react";
import { T, alpha } from "../theme/theme.js";
import { emptyStats, fmtClock, fmtMin, halfLabel, halfMinutesFor, MAX_HALVES, safeImgSrc } from "../domain/match.js";
import { clockState } from "../domain/cambios.js";
import { BallIcon, CardIcon } from "../ui/icons.jsx";
import { Avatar, useIsNarrow } from "../ui/common.jsx";
import { Button, Segmented } from "../ui/kit.jsx";
import { Botonera } from "./Botonera.jsx";
import { describeLastRecord } from "./lastRecord.js";
import { MatchMenu } from "./MatchMenu.jsx";
import { useAtajos } from "./atajos.js";
import { ExtrasDirecto } from "./ExtrasDirecto.jsx";
import { marcaDisciplina } from "../domain/avisosDirecto.js";
import { ritmoObjetivo } from "../domain/banquillo.js";
import { textoTanda } from "../domain/tanda.js";
import { leerAjuste } from "../lib/ajustes.js";

// Tramo seguido en pista: aviso a los 4 minutos y barra llena a los 6.
const STINT_WARN = 4 * 60, STINT_FULL = 6 * 60;
const RITMO = { "por debajo": "▼ min", "en línea": "● min", "por encima": "▲ min" };
const TONES = { accent: T.accent, positive: T.positive, negative: T.negative, warning: T.warning, neutral: T.outline };

function Crest({ src }) {
  return src ? <img className="mh-crest" src={src} alt="" /> : null;
}

/* Faltas acumuladas: puntos, número y aviso en palabras cuando toca. */
function Fouls({ team, value, limit, onInc, onDec }) {
  const free = Math.max(1, limit - 1);
  const color = value >= free ? T.negative : value === free - 1 ? T.warning : T.dim;
  const text = value >= limit ? `${value} faltas: 10 m` : value === free ? `${value} faltas: próxima, 10 m` : `${value} falta${value === 1 ? "" : "s"}`;
  return (
    <div className="mh-fouls" role="group" aria-label={`Faltas acumuladas, ${team}`}>
      <button type="button" className="mh-step mh-minus" onClick={onDec} disabled={!value} aria-label={`Quitar falta a ${team}`}><Minus size={16} aria-hidden="true" /></button>
      <span className="mh-foul-count">
        <span className="mh-dots" aria-hidden="true">
          {Array.from({ length: free }, (_, i) => <i key={i} style={{ borderColor: i < value ? color : T.outline, background: i < value ? color : "transparent" }} />)}
        </span>
        <span style={{ color: value >= free - 1 ? color : T.text }}>{text}</span>
      </span>
      <button type="button" className="mh-step" onClick={onInc} aria-label={`Sumar falta a ${team}`}><Plus size={16} aria-hidden="true" /></button>
    </div>
  );
}

const CLOUD_TEXT = { sincronizando: "Sincronizando", al_dia: "Cuenta al día", error: "Error al sincronizar", sin_conexion: "Sincronización pendiente", apagada: "Conectando con tu cuenta" };

/* Dónde están los datos ahora mismo. Solo dice lo que sabe. */
function SaveState({ saveStatus, cuenta }) {
  const failed = saveStatus === "error";
  const cloud = cuenta && cuenta.usuario ? CLOUD_TEXT[cuenta.estado.fase] : null;
  const pending = cloud && cuenta.estado.fase !== "al_dia";
  return (
    <>
      <span role={failed ? "alert" : undefined} className="mh-chip" style={{ color: failed ? T.negative : saveStatus ? T.positive : T.dim }}>
        {failed ? <AlertTriangle size={14} aria-hidden="true" /> : saveStatus ? <Check size={14} aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
        {failed ? "No se pudo guardar: descarga una copia" : saveStatus ? <>Guardado<span className="mh-long"> en este dispositivo</span> {saveStatus}</> : "Aún sin guardar"}
      </span>
      {cloud && <span className="mh-chip" style={{ color: pending ? T.warning : T.positive }}>{pending ? <CloudOff size={14} aria-hidden="true" /> : <Cloud size={14} aria-hidden="true" />}{cloud}</span>}
    </>
  );
}

function CourtCard({ p, stats, stint, before, keeper, actingKeeper, leaving, armed, compact, riesgo, ritmo, onTap, onStats }) {
  const photo = safeImgSrc(p.photo);
  const tired = !keeper && stint >= STINT_WARN;
  const counts = [
    [stats.goals, "gol", "goles", <BallIcon key="i" size={13} />], [stats.fouls, "falta", "faltas", <AlertTriangle key="i" size={13} aria-hidden="true" />],
    [stats.yellow, "amarilla", "amarillas", <CardIcon key="i" size={14} color={T.cardYellow} />], [stats.saves, "parada", "paradas", <Hand key="i" size={13} aria-hidden="true" />],
  ].filter(([n]) => n > 0);
  const label = [`${p.number}, ${p.name}`, keeper ? (actingKeeper ? "portero-jugador" : "portero") : p.position, "en pista", `lleva ${fmtMin(stint)} seguidos`, ...counts.map(([n, one, many]) => `${n} ${n === 1 ? one : many}`), riesgo && `aviso: ${riesgo.corto}`, ritmo && `minutos ${ritmo} respecto a su objetivo`].filter(Boolean).join(", ");
  return (
    <div className={`cc${keeper ? " cc-gk" : ""}${leaving ? " cc-sel" : ""}${photo && !compact ? " cc-photo" : ""}${armed ? " cc-armed" : ""}`}
      style={photo && !compact ? { backgroundImage: `linear-gradient(180deg, ${alpha(T.shade, 0.1)} 0%, ${alpha(T.shade, 0.25)} 35%, ${alpha(T.shade, 0.92)} 72%), url("${photo}")` } : undefined}>
      <button type="button" className="cc-main tap-target" data-court={p.id} aria-pressed={leaving} aria-label={label} onClick={onTap}>
        <span className="cc-num display">{p.number}</span>
        {compact && photo && <Avatar player={p} size={40} />}
        <span className="cc-id">
          <span className="cc-name">{p.name}</span>
          <span className="cc-tags">
            {leaving ? <b className="tag tag-sel">Sale</b> : keeper ? <b className="tag tag-gk">{actingKeeper ? "POR-JUG" : "POR"}</b> : <span className="cc-pos">{p.position}</span>}
            {counts.map(([n, one, , icon]) => <span key={one} className="cc-count">{icon}{n}</span>)}
            {riesgo && <b style={{ color: T.warning }}>{riesgo.corto}</b>}
            {ritmo && <span title={`Minutos ${ritmo} respecto a su objetivo`}>{RITMO[ritmo]}</span>}
          </span>
        </span>
        <span className="cc-time">
          <span className="cc-stint display" style={{ color: tired ? T.warning : undefined }}>{fmtMin(stint)}</span>
          <span className="cc-part">{tired ? "Relevo · " : ""}antes {fmtMin(before)}</span>
        </span>
        {!keeper && <span className="cc-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (stint / STINT_FULL) * 100)}%`, background: tired ? T.warning : T.outline }} /></span>}
      </button>
      <button type="button" className="cc-more" onClick={onStats} aria-label={`Ficha de ${p.name}`} title="Ficha"><BarChart3 size={18} aria-hidden="true" /></button>
    </div>
  );
}

function BenchTile({ p, seconds, stats, entering, armed, onTap, onStats }) {
  const label = `${p.number}, ${p.name}, ${p.isGK ? "portero" : p.position}, en el banquillo, ${fmtMin(seconds)} en esta parte${stats.yellow ? ", con amarilla" : ""}`;
  return (
    <div className={`bt${entering ? " bt-sel" : ""}${armed ? " cc-armed" : ""}`}>
      <button type="button" className="bt-main tap-target" data-bench={p.id} aria-pressed={entering} aria-label={label} onClick={onTap}>
        <span className="bt-num display">{p.number}</span>
        <span className="bt-id">
          <span className="bt-name">{p.name}</span>
          <span className="bt-sub">
            {entering ? <b className="tag tag-sel">Entra</b> : p.isGK ? <b className="tag tag-gk">POR</b> : null}
            <span className="display">{fmtMin(seconds)}</span>
            {stats.yellow > 0 && <CardIcon size={13} color={T.cardYellow} />}
          </span>
        </span>
      </button>
      <button type="button" className="bt-more" onClick={onStats} aria-label={`Ficha de ${p.name}`} title="Ficha"><BarChart3 size={16} aria-hidden="true" /></button>
    </div>
  );
}

function BarButton({ icon, label, onClick, disabled, tone, primary, title }) {
  return (
    <button type="button" className={`mb-btn${primary ? " mb-primary" : ""}`} onClick={onClick} disabled={disabled} title={title}>
      <span aria-hidden="true" style={{ color: primary ? undefined : tone, display: "flex" }}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

export function MatchScreen({ app, cuenta, onComprobar }) {
  const phone = useIsNarrow(599);
  const wide = !useIsNarrow(1199);
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState("pista");
  const [q, setQ] = useState("");
  const barra = phone ? "abajo" : leerAjuste("barra", "abajo"); // ajuste de este dispositivo
  const {
    activeTeam, rivalName, rivalCrest, teamGoals, rivalScore, currentTeamFouls, currentRivalTeamFouls, setTeamFouls, setRivalTeamFouls, half, seconds,
    remaining, running, matchStartTime, setClockRunning, setMatchStartTime, teamConfig, saveStatus, liveAvisos, activeShortHanded, activeRivalShortHanded,
    restrictionTimeLeft, players, onCourt, maxOnCourt, convocados, sentOffIds, stats, statsByHalf, stintsRef, keeperOnCourtId, isActingKeeper, swap, cancelSwap,
    removeWithoutSub, pendingAction, cancelPendingAction, goalWizard, cancelGoalWizard, registerRivalOwnGoal, zonedActionWizard, cancelZonedWizard, toast,
    undoStack, undoLast, goalEvents, disciplineEvents, zonedEvents, timeouts, tagEvents, setTagEvents, currentRemaining, setEditingGoal, setEditingAction, extra, directo,
  } = app;

  const byId = new Map(players.map((p) => [p.id, p]));
  const court = onCourt.map((id) => byId.get(id)).filter(Boolean).sort((a, b) => (b.id === keeperOnCourtId) - (a.id === keeperOnCourtId));
  const bench = players.filter((p) => !onCourt.includes(p.id) && !sentOffIds.has(p.id) && (!convocados || convocados.includes(p.id))).sort((a, b) => a.number - b.number);
  const sentOff = players.filter((p) => sentOffIds.has(p.id));
  const out = byId.get(swap.outId), into = byId.get(swap.inId);
  const secondsIn = (id) => ((statsByHalf[half] || {})[id] || {}).seconds || 0;
  const stintOf = (id) => { const s = stintsRef.current.get(id); return s && s.half === half ? Math.max(0, s.startRemaining - remaining) : 0; };

  // Partido jugado y total hasta ahora: base del objetivo de minutos de cada uno.
  const mins = (h) => halfMinutesFor(h, app.halfLength, app.overtimeLength) * 60;
  const jugadoHasta = Array.from({ length: half - 1 }, (_, i) => app.halfCuts[i + 1] ?? mins(i + 1)).reduce((a, b) => a + b, 0) + mins(half) - remaining;
  const parado = liveAvisos.find((a) => a.accion === "arrancar");

  const pickScorer = goalWizard && goalWizard.type === "for" && !goalWizard.authorId;
  const pickZoned = zonedActionWizard && !zonedActionWizard.playerId;
  const armed = Boolean(pendingAction || pickScorer || pickZoned);

  // En el móvil solo cabe una lista: el cambio lleva solo a la que falta.
  useEffect(() => { if (swap.outId) setTab("banco"); else if (swap.inId || !swap.inId) setTab("pista"); setQ(""); }, [swap.outId, swap.inId]);

  const toggleClock = () => {
    if (remaining <= 0) return;
    const next = !running;
    setClockRunning(next);
    if (next && !matchStartTime) setMatchStartTime(new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }));
  };
  const foul = (set, d) => () => set((v) => ({ ...v, [half]: Math.max(0, (v[half] || 0) + d) }));
  const records = { players, goalEvents, disciplineEvents, zonedEvents, timeouts };
  const lastEntry = undoStack[undoStack.length - 1];
  const last = describeLastRecord(lastEntry, records);
  const editLast = (() => {
    if (!lastEntry) return null;
    if (lastEntry.kind === "goal") { const g = goalEvents.find((e) => e.id === lastEntry.id); return g ? () => setEditingGoal(g) : null; }
    return lastEntry.kind === "action" && lastEntry.playerId ? () => setEditingAction(lastEntry) : null;
  })();
  const buttons = teamConfig.botonera?.on ? teamConfig.botonera.buttons : [];
  const botonera = buttons.length > 0 && (
    <Botonera buttons={buttons} tags={tagEvents} clock={() => ({ half, remaining: currentRemaining() })}
      onAdd={(t) => setTagEvents((prev) => [...prev, t])} onUndo={() => setTagEvents((prev) => prev.slice(0, -1))} />
  );
  const cancelAll = () => { if (pickScorer) cancelGoalWizard(); else if (pickZoned) cancelZonedWizard(); else if (pendingAction) cancelPendingAction(); else cancelSwap(); };

  useAtajos({
    " ": toggleClock, g: app.armGoal, r: app.armRivalGoal, a: () => app.setActionsPopoverOpen(true), t: () => app.setCardsPopoverOpen(true),
    o: () => app.armRivalChance(), z: undoLast, escape: cancelAll,
  });

  const state = clockState({ running, half, seconds, remaining, started: Boolean(matchStartTime) });
  const over = remaining <= 0;
  const rival = rivalName || "Rival";
  const nTimeouts = (team) => timeouts.filter((t) => t.team === team && t.half === half).length;
  const tmLimit = half <= 2 ? teamConfig.rules.timeoutsPerHalf : 0;
  const tmButton = (team) => {
    const used = tmLimit > 0 && nTimeouts(team) >= tmLimit;
    return <BarButton icon={<Clock3 size={22} />} label={used ? "T.M. usado" : team === "for" ? "T.M. nuestro" : "T.M. rival"} disabled={used} onClick={() => app.registerTimeout(team)} title={used ? `Tiempo muerto ${team === "for" ? "nuestro" : "del rival"} ya usado en esta parte` : `Tiempo muerto ${team === "for" ? "nuestro" : "del rival"}`} />;
  };

  // Una sola línea de contexto, siempre en el mismo sitio y con la misma
  // altura: qué se está anotando, qué cambio está a medias o qué acaba de pasar.
  let prompt = null;
  if (pickScorer) prompt = { text: "Gol: ¿quién marcó?", extra: <Button size="sm" onClick={registerRivalOwnGoal}>Autogol del rival</Button> };
  else if (pickZoned) prompt = { text: `${zonedActionWizard.label}: toca al jugador` };
  else if (pendingAction) prompt = { text: `${pendingAction.label}: toca al jugador` };
  else if (out) prompt = { text: `Sale ${out.number} · ${out.name}. ¿Quién entra?${out.id === keeperOnCourtId ? " Quedará de portero." : ""}`, extra: <Button size="sm" onClick={removeWithoutSub}>Sacar sin cambio</Button> };
  else if (into) prompt = { text: `Entra ${into.number} · ${into.name}. ¿Quién sale?` };

  const context = (
    <div className={`ms-context${prompt ? " ms-context-on" : ""}`}>
      <span role="status" aria-live="polite" className="ms-context-text">
        {toast || (prompt ? prompt.text : over ? (half === 1 ? "Fin de la 1ª parte" : `Fin de la ${halfLabel(half).toLowerCase()}`) : "")}
        {!toast && !prompt && !over && <span className="ms-hint">{running || seconds > 0 ? "Toca quién sale y quién entra" : "Cambia el cinco inicial tocando quién sale y quién entra"}</span>}
      </span>
      {prompt && prompt.extra}
      {prompt && <Button size="sm" icon={X} onClick={cancelAll}>Cancelar</Button>}
      {!prompt && over && half < MAX_HALVES && <Button size="sm" variant={half === 1 ? "primary" : "secondary"} icon={ChevronRight} onClick={app.startNextHalf}>Empezar {halfLabel(half + 1).toLowerCase()}</Button>}
      {!prompt && over && half >= 2 && <Button size="sm" variant="primary" icon={Flag} onClick={() => app.setConfirmEnd(true)}>Finalizar partido</Button>}
    </div>
  );

  const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const benchShown = q ? bench.filter((p) => norm(`${p.number} ${p.name}`).includes(norm(q))) : bench;
  const empty = Math.max(0, maxOnCourt - court.length);

  const courtBlock = (
    <section aria-label="Quinteto en pista" className="ms-court">
      <h2 className="ms-h">Quinteto en pista <span>{court.length} de {maxOnCourt}</span></h2>
      <div className="ms-five">
        {court.map((p) => (
          <CourtCard key={p.id} p={p} stats={stats[p.id] || emptyStats()} stint={stintOf(p.id)} before={Math.max(0, secondsIn(p.id) - stintOf(p.id))}
            keeper={p.id === keeperOnCourtId} actingKeeper={p.id === keeperOnCourtId && isActingKeeper} leaving={swap.outId === p.id} armed={armed || Boolean(into)} compact={phone}
            riesgo={marcaDisciplina(stats[p.id], directo)} ritmo={extra.objetivos ? ritmoObjetivo(extra.objetivos[p.id], (stats[p.id] || {}).seconds || 0, jugadoHasta, app.halfLength * 120) : null}
            onTap={() => app.handlePlayerTap(p)} onStats={() => app.setStatPlayer(p.id)} />
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <button key={`e${i}`} type="button" className="cc-empty" onClick={() => setTab("banco")}>Hueco libre: toca a quien entra</button>
        ))}
      </div>
    </section>
  );
  const benchBlock = (
    <section aria-label="Banquillo" className="ms-bench">
      <h2 className="ms-h">Banquillo <span>{bench.length} disponible{bench.length === 1 ? "" : "s"}{sentOff.length ? ` · Expulsado${sentOff.length === 1 ? "" : "s"}: ${sentOff.map((p) => `${p.number} ${p.name}`).join(", ")}` : ""}</span></h2>
      {phone && bench.length > 8 && (
        <input className="ms-filter" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o dorsal" aria-label="Buscar en el banquillo" />
      )}
      <div className="ms-tiles" tabIndex={-1}>
        {benchShown.map((p) => (
          <BenchTile key={p.id} p={p} seconds={secondsIn(p.id)} stats={stats[p.id] || emptyStats()} entering={swap.inId === p.id} armed={armed || Boolean(out)}
            onTap={() => app.handlePlayerTap(p)} onStats={() => app.setStatPlayer(p.id)} />
        ))}
        {!benchShown.length && <p className="ms-none">{q ? "Nadie con ese nombre o dorsal." : "No queda nadie disponible."} {!q && <Button size="sm" onClick={() => app.setConvocatoriaMode(convocados ? "editar" : "nuevo")}>Editar convocatoria</Button>}</p>}
      </div>
    </section>
  );

  return (
    <div className="ms" data-barra={barra}>
      <header className="mh">
        <button type="button" className="mh-exit" aria-label="Salir" onClick={() => app.setView("inicio")} title="Volver a la app (el partido se sigue guardando)"><ChevronLeft size={20} aria-hidden="true" /><span>Salir</span></button>
        <div className="mh-board">
          <div className="mh-team mh-own">
            <span className="mh-name" title={activeTeam.name}><Crest src={activeTeam.crest} /><span>{activeTeam.name || "Equipo"}</span></span>
            <Fouls team={activeTeam.name || "nosotros"} value={currentTeamFouls} limit={teamConfig.rules.foulsForDoublePenalty} onInc={foul(setTeamFouls, 1)} onDec={foul(setTeamFouls, -1)} />
          </div>
          <div className="mh-score display" role="img" aria-label={`${activeTeam.name} ${teamGoals}, ${rival} ${rivalScore}`}><span>{teamGoals}</span><i>–</i><span>{rivalScore}</span>{extra.tanda && <small>{textoTanda({ tanda: extra.tanda })}</small>}</div>
          <div className="mh-team mh-rival">
            <button type="button" className="mh-name" onClick={() => setMenu("datos")} title="Cambiar el nombre o el escudo del rival"><Crest src={rivalCrest} /><span>{rival}</span></button>
            <Fouls team={rival} value={currentRivalTeamFouls} limit={teamConfig.rules.foulsForDoublePenalty} onInc={foul(setRivalTeamFouls, 1)} onDec={foul(setRivalTeamFouls, -1)} />
          </div>
        </div>
        <div className="mh-clock">
          <span className="mh-time display" role="timer" aria-live="off" style={{ color: !over && remaining <= 60 ? T.warning : undefined }}>{fmtClock(remaining)}</span>
          <span className="mh-state"><span>{halfLabel(half)}</span><b style={{ color: running ? T.positive : T.warning }}>{running ? <Play size={12} fill="currentColor" aria-hidden="true" /> : <Pause size={12} fill="currentColor" aria-hidden="true" />}{state}</b></span>
        </div>
        <button type="button" className={`mh-play${running ? " mh-running" : ""}`} onClick={toggleClock} disabled={over}>
          {running ? <Pause size={24} aria-hidden="true" /> : <Play size={24} aria-hidden="true" />}{running ? "Pausar" : seconds > 0 || matchStartTime ? "Reanudar" : "Iniciar"}
        </button>
        <button type="button" className="mh-menu" aria-label="Partido" onClick={() => setMenu("todo")} aria-haspopup="dialog"><Menu size={20} aria-hidden="true" /><span>Partido</span></button>
        <div className="mh-status">
          <SaveState saveStatus={saveStatus} cuenta={cuenta} />
          {activeShortHanded.map((r) => <span key={r.id} className="mh-chip mh-alert" style={{ color: T.negative }}><CardIcon size={14} color={T.cardRed} />Con uno menos <b className="display">{fmtClock(restrictionTimeLeft(r))}</b></span>)}
          {activeRivalShortHanded.map((r) => <span key={r.id} className="mh-chip mh-alert" style={{ color: T.info }}><CardIcon size={14} color={T.cardRed} />Superioridad <b className="display">{fmtClock(restrictionTimeLeft(r))}</b></span>)}
          {parado && <button type="button" className="mh-avisos" onClick={toggleClock} style={{ color: T.warning }}><Play size={14} aria-hidden="true" /><span>{parado.text} Poner en marcha</span></button>}
          {!parado && liveAvisos.length > 0 && (
            <button type="button" className="mh-avisos" onClick={() => setMenu("avisos")} style={{ color: T.warning }}>
              <AlertTriangle size={14} aria-hidden="true" /><span>{liveAvisos[0].text}</span>{liveAvisos.length > 1 && <b>+{liveAvisos.length - 1}</b>}
            </button>
          )}
          {!matchStartTime && !liveAvisos.length && <button type="button" className="mh-avisos" onClick={() => setMenu("datos")}><ClipboardList size={14} aria-hidden="true" /><span>Rival, pabellón y competición</span></button>}
          {half === 1 && seconds === 0 && <button type="button" className="mh-avisos" onClick={onComprobar}><Check size={14} aria-hidden="true" /><span>¿Todo listo?</span></button>}
        </div>
      </header>

      <div className="ms-body">
        <div className="ms-main">
          {context}
          {!wide && <ExtrasDirecto c={app} />}
          {phone && <Segmented label="Quién se ve" value={tab} onChange={setTab} options={[{ value: "pista", label: `En pista ${court.length}` }, { value: "banco", label: `Banquillo ${bench.length}` }]} />}
          {(!phone || tab === "pista") && courtBlock}
          {!wide && botonera}
          {(!phone || tab === "banco") && benchBlock}
        </div>
        {wide && (
          <aside className="ms-side" aria-label="Botonera e historial">
            <ExtrasDirecto c={app} />
            {botonera}
            <h2 className="ms-h">Lo último anotado</h2>
            {undoStack.length ? (
              <ol className="ms-log">
                {undoStack.slice(-12).reverse().map((e, i) => { const r = describeLastRecord(e, records); return r && <li key={undoStack.length - i}><b style={{ color: TONES[r.tone] === T.outline ? T.text : TONES[r.tone] }}>{r.label}</b> {r.detail}</li>; })}
              </ol>
            ) : <p className="ms-none">Aquí verás cada gol, acción y cambio según los anotes.</p>}
          </aside>
        )}
      </div>

      <footer className="mb">
        <div className="mb-last">
          {last ? (
            <>
              <b className="mb-tag" style={{ borderColor: TONES[last.tone], color: last.tone === "neutral" ? T.text : TONES[last.tone] }}>{last.label}</b>
              <span className="mb-detail">{last.detail}</span>
              {editLast && <Button size="sm" onClick={editLast}>Editar</Button>}
            </>
          ) : <span className="mb-detail" style={{ color: T.dim }}>Sin nada que deshacer</span>}
        </div>
        <div className="mb-row">
          <BarButton primary icon={<BallIcon size={24} />} label="Gol" onClick={app.armGoal} title="Gol nuestro (G)" />
          <BarButton icon={<BallIcon size={24} />} tone={T.rival} label="Gol rival" onClick={app.armRivalGoal} title="Gol del rival (R)" />
          <BarButton icon={<Footprints size={22} />} label="Acciones" onClick={() => app.setActionsPopoverOpen(true)} title="Tiros, pérdidas, faltas, portero (A)" />
          <BarButton icon={<CardIcon size={26} color={T.cardYellow} />} label="Tarjeta" onClick={() => app.setCardsPopoverOpen(true)} title="Amarilla o roja (T)" />
          {!phone && <BarButton icon={<Crosshair size={22} />} tone={T.rival} label="Ocasión rival" onClick={() => app.armRivalChance()} title="Ocasión del rival (O)" />}
          {!phone && tmButton("for")}
          {!phone && tmButton("against")}
          <BarButton icon={<Undo2 size={22} />} label="Deshacer" disabled={!last} onClick={undoLast} title={last ? `Deshacer: ${last.label} · ${last.detail} (Z)` : "Nada que deshacer"} />
          {!phone && <BarButton icon={<Timer size={22} />} label="Resumen" onClick={() => app.setSummaryOpen(true)} />}
        </div>
      </footer>

      {menu && <MatchMenu app={app} focus={menu} onClose={() => setMenu(false)} />}
    </div>
  );
}
