/* Ayudas opcionales del directo, reunidas aquí para no cargar App.jsx: avisos
 * del plan y del tiempo muerto, panel final, goles por completar y sus
 * ventanas. `c` es lo que devuelve useAppController. */
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { T } from "../theme/theme.js";
import { Button, Overlay } from "../ui/kit.jsx";
import { modalCard } from "../theme/theme.js";
import { fmtClock } from "../domain/match.js";
import { siguienteCambio } from "../domain/banquillo.js";
import { mismoRival, resumenDorsales } from "../domain/rival.js";
import { sonar } from "../lib/senales.js";
import { AccionesJugador, DorsalRival, Grupos, MenuMas, NoDisponibles, NotasFinal, Objetivos, PanelFinal, PlanCambios, ProximoCambio } from "./Herramientas.jsx";
import { hayPlanNexo, PlanNexo } from "./Nexo.jsx";
import { Tanda } from "./Tanda.jsx";
import { Descanso } from "./Descanso.jsx";
import { CuentaAtras, Pizarra } from "./Pizarra.jsx";
import { BotonVoz } from "./Voz.jsx";
import { DorsalesRival } from "../ui/ExtrasPartido.jsx";

export function ExtrasDirecto({ c }) {
  const [ventana, setVentana] = useState(null); // mas | plan | grupos | objetivos | final | lesion | rival | descanso | pizarra | tanda
  const cerrar = () => setVentana(null);
  const [verPlan, setVerPlan] = useState(false);
  const convocables = c.players.filter((p) => !c.convocados || c.convocados.includes(p.id));
  const config = c.teams.find((t) => t.id === c.activeTeamId)?.config || {};
  const guardarConfig = (patch) => c.handleTeamConfig(c.activeTeamId, { ...config, ...patch });
  const enPista = c.players.filter((p) => c.onCourt.includes(p.id));

  // Fin de parte, de inferioridad y de tiempo muerto: sonido (si está activado) y hoja del descanso.
  const antes = useRef({ remaining: c.remaining, inferior: c.activeShortHanded.length, half: c.half });
  useEffect(() => {
    const a = antes.current;
    antes.current = { remaining: c.remaining, inferior: c.activeShortHanded.length, half: c.half };
    if (a.half !== c.half) return;
    if (a.remaining > 0 && c.remaining === 0) {
      sonar("parte");
      if (c.half === 1 && c.directo.hojaDescanso) setVentana("descanso");
    } else if (a.inferior > c.activeShortHanded.length) sonar("inferioridad");
  }, [c.remaining, c.activeShortHanded.length, c.half]);
  useEffect(() => {
    if (!c.tmHasta) return undefined;
    const id = setTimeout(() => sonar("tiempoMuerto"), Math.max(0, c.tmHasta - Date.now()));
    return () => clearTimeout(id);
  }, [c.tmHasta]);
  useEffect(() => { if (c.running) c.setTmHasta(null); }, [c.running]);

  const sig = siguienteCambio({ plan: c.extra.plan, half: c.half, elapsed: c.seconds, onCourt: c.onCourt, noDisponibles: c.noDisponibles, hechos: c.extra.planHechos || [] });
  const pendientes = c.running ? [] : c.goalEvents.filter((g) => !g.phase);
  const empate = c.half >= 2 && c.remaining === 0 && c.teamGoals === c.rivalScore;
  const opciones = [
    ["Pizarra", "pizarra"], ["Grupos", "grupos"], ["Plan de cambios", "plan"], ["Objetivo de minutos", "objetivos"],
    ["Hoja del descanso", "descanso"], ["Final del partido", "final"], ["No disponibles", "lesion"], ["Dorsales del rival", "rival"], ["Tanda de penaltis", "tanda"],
  ].map(([label, k]) => [label, () => setVentana(k)]);
  const partido = ventana === "descanso" || ventana === "rival" ? c.armarPartido() : null;

  return (
    <>
      {c.tmHasta && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, border: `1.5px solid ${T.line}`, borderRadius: 12, padding: "8px 12px", marginBottom: 14 }}>
          <CuentaAtras hasta={c.tmHasta} /><Button size="sm" variant="primary" onClick={() => setVentana("pizarra")}>Pizarra</Button><Button size="sm" variant="ghost" onClick={() => c.setTmHasta(null)}>Ocultar</Button>
        </div>
      )}
      {c.directo.panelFinal && c.half >= 2 && c.remaining > 0 && c.remaining <= 300 && (
        <PanelFinal favor={c.teamGoals} contra={c.rivalScore} remaining={c.remaining} faltas={c.currentTeamFouls} faltasRival={c.currentRivalTeamFouls} players={c.players} finales={config.finales}
          tiempos={c.half > 2 || !c.teamConfig.rules.timeoutsPerHalf ? "sin límite" : ["for", "against"].map((t) => Math.max(0, c.teamConfig.rules.timeoutsPerHalf - c.timeouts.filter((x) => x.team === t && x.half === c.half).length)).join(" / ")} />
      )}
      <ProximoCambio sig={sig} players={c.players} onHacer={() => c.ponerQuinteto(sig.final, "Cambio del plan hecho", sig.clave)} onSaltar={() => c.ponExtra({ planHechos: [...(c.extra.planHechos || []), sig.clave] })} />
      {pendientes.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, border: `1.5px solid ${T.warning}`, borderRadius: 12, padding: "8px 12px", marginBottom: 14, fontSize: 13 }}>
          <strong>Por completar</strong>
          {pendientes.map((g) => <Button key={g.id} size="sm" onClick={() => c.setEditingGoal(g)}>{g.type === "for" ? `Gol de ${g.authorName || "—"}` : "Gol rival"} · {fmtClock(g.remaining)}</Button>)}
        </div>
      )}
      {c.activeRivalShortHanded.map((r) => { const ev = c.rivalExpulsionEvents.find((e) => e.id === r.id); return ev ? <DorsalRival key={r.id} valor={ev.dorsalRival || null} usados={[]} onChange={(d) => c.setRivalExpulsionEvents((l) => l.map((e) => (e.id === r.id ? { ...e, dorsalRival: d || undefined } : e)))} /> : null; })}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <Button size="sm" variant="ghost" icon={MoreHorizontal} onClick={() => setVentana("mas")}>Más</Button>
        {hayPlanNexo(c.extra.nexo) && <Button size="sm" variant="ghost" aria-expanded={verPlan} onClick={() => setVerPlan(!verPlan)}>Plan</Button>}
        {(config.grupos || []).length > 0 && <Button size="sm" variant="ghost" onClick={() => setVentana("grupos")}>Grupos</Button>}
        {(empate || c.extra.tanda) && <Button size="sm" variant="primary" onClick={() => setVentana("tanda")}>Tanda de penaltis</Button>}
        <BotonVoz players={convocables} onAnotar={c.anotarVoz} />
      </div>

      {verPlan && c.extra.nexo && <PlanNexo nexo={c.extra.nexo} onClose={() => setVerPlan(false)} />}

      {ventana === "mas" && <MenuMas opciones={opciones} onClose={() => setVentana((v) => (v === "mas" ? null : v))} />}
      {c.menuJugador && <AccionesJugador player={c.menuJugador} onPick={(k, label) => c.accionDeJugador(c.menuJugador, k, label)} onSacar={() => c.tocarPista(c.menuJugador)} onClose={() => c.setMenuJugador(null)} />}
      {ventana === "grupos" && <Grupos grupos={config.grupos || []} players={c.players} onCourt={c.onCourt} porteroId={c.keeperOnCourtId} noDisponibles={c.noDisponibles} max={c.maxOnCourt} onGuardar={(grupos) => guardarConfig({ grupos })} onMeter={(final, nombre) => c.ponerQuinteto(final, `Entra ${nombre}`)} onClose={cerrar} />}
      {ventana === "plan" && <PlanCambios plan={c.extra.plan} players={convocables} halfMinutes={c.halfLength} onGuardar={(plan) => c.ponExtra({ plan, planHechos: [] })} onClose={cerrar} />}
      {ventana === "objetivos" && <Objetivos objetivos={c.extra.objetivos} players={convocables} minutosPartido={c.halfLength * 2} onGuardar={(objetivos) => c.ponExtra({ objetivos })} onClose={cerrar} />}
      {ventana === "final" && <NotasFinal finales={config.finales} players={c.players} onGuardar={(finales) => guardarConfig({ finales, directo: { ...c.directo, panelFinal: true } })} onClose={cerrar} />}
      {ventana === "lesion" && <NoDisponibles ids={c.extra.lesionados || []} players={convocables} onGuardar={(lesionados) => c.ponExtra({ lesionados })} onClose={cerrar} />}
      {ventana === "pizarra" && <Pizarra enPista={enPista} tm={c.tmHasta} onClose={cerrar} />}
      {ventana === "tanda" && <Tanda tanda={c.extra.tanda} iniciales={c.directo.penaltisIniciales} players={convocables.filter((p) => !c.sentOffIds.has(p.id))} porteroId={c.keeperOnCourtId} teamName={c.activeTeam.name || "Equipo"} rivalName={c.rivalName || "Rival"} onChange={(tanda) => c.ponExtra({ tanda })} onClose={cerrar} />}
      {ventana === "descanso" && <Descanso partido={partido} previos={c.savedMatches} nota={c.extra.notaDescanso} onNota={(notaDescanso) => c.ponExtra({ notaDescanso })} onClose={cerrar} />}
      {ventana === "rival" && (
        <Overlay onClose={cerrar} label="Dorsales del rival">
          <div style={{ ...modalCard, maxWidth: 560, maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="display" style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>Dorsales del rival</div>
            <DorsalesRival partidos={[...mismoRival(c.savedMatches, c.rivalName), partido]} notas={c.extra.notasRival || {}} onNota={(d, n) => c.ponExtra({ notasRival: { ...(c.extra.notasRival || {}), [d]: n } })} />
            <Button variant="primary" onClick={cerrar} style={{ width: "100%", marginTop: 12 }}>Cerrar</Button>
          </div>
        </Overlay>
      )}
    </>
  );
}

/* Dorsales que ya han salido: primero los de este partido, luego los de otros contra el mismo rival. */
export const dorsalesUsados = (c) => [
  ...resumenDorsales([{ goalEvents: c.goalEvents, rivalShots: c.rivalShots, rivalExpulsionEvents: c.rivalExpulsionEvents }]),
  ...resumenDorsales(mismoRival(c.savedMatches, c.rivalName)),
].map((x) => x.dorsal);
