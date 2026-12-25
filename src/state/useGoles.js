/* Asistente de gol: a favor, del rival, en propia, corregir y quitar.
 * Sacado de useAppController.jsx moviendo el código tal cual (Q46). */
import { useState } from "react";
import { halfMinutesFor } from "../domain/match.js";
import { marca } from "../domain/reloj.js";

export function useGoles({ setActionsPopoverOpen, setPendingAction, directo, goalEvents, setRivalScore, setGoalEvents, setLastEvent, setUndoStack, showToast, saveDraftNow, players, onCourt, half, halfLength, overtimeLength, seconds, pushUndo, bump, setRivalShortHandedRestrictions, remaining, setShortHandedRestrictions }) {
  const [editingGoal, setEditingGoal] = useState(null); // gol del partido en curso que se está corrigiendo

  const [goalWizard, setGoalWizard] = useState(null); // { type, authorId, authorName, phase, assistId, assistName, assistChosen, zone } — mid-flow goal registration

  const [lastGoalEvent, setLastGoalEvent] = useState(null); // { id, type, authorId } of the most recent goal, for "Deshacer"

  // Goal registration — GOL → AUTOR → FASE → ASISTENCIA (o "sin asistencia")
  // → ZONA de finalización → registro automático. GOL RIVAL → FASE
  // (obligatoria) → registro automático, sin asistencia ni zona (esa zona
  // solo tiene sentido para los tiros propios, y es la que luego se ve en
  // el campograma de "Tiros" del informe). En cualquier caso, los 5
  // jugadores en pista se capturan en el instante exacto del gol desde la
  // fuente única de verdad (`onCourt`) — nunca se recalculan después, así
  // el historial no se desincroniza con sustituciones posteriores.
  const armGoal = () => { setActionsPopoverOpen(false); setPendingAction(null); setGoalWizard({ type: "for", authorId: null, authorName: null }); };
  const armRivalGoal = ({ phase = null, dorsalRival = null, goalZone = null } = {}) => {
    setPendingAction(null);
    const w = { type: "against", authorId: null, authorName: null, phase, dorsalRival, goalZone };
    if (directo.golRapido || (phase && goalZone)) finalizeGoalEvent(w); else setGoalWizard({ ...w, mouthPending: !!phase });
  };
  // Autogol del rival: gol a favor que no es de ningún jugador nuestro. Se
  // registra directo (sin autor, asistencia ni zona de finalización).
  const registerRivalOwnGoal = () => finalizeGoalEvent({ type: "for", authorId: null, authorName: null, assistId: null, assistName: null, phase: "En propia", zone: null, ownGoal: true });
  const cancelGoalWizard = () => setGoalWizard(null);
  // Gol rápido (opcional): se guarda ya, con su minuto y su quinteto; la fase y lo demás quedan por completar.
  const golDe = (player) => {
    const w = { type: "for", authorId: player.id, authorName: player.name };
    if (directo.golRapido) finalizeGoalEvent({ ...w, phase: null }); else setGoalWizard(w);
  };

  // El "−" del marcador rival quita el ultimo gol rival de verdad (su evento),
  // no solo el numero: si no, el marcador y el resumen/fases/informe se
  // contradicen. Sin eventos (borrador antiguo) solo baja el contador.
  const removeRivalGoal = () => {
    const lastIdx = goalEvents.map((e) => e.type).lastIndexOf("against");
    if (lastIdx === -1) { setRivalScore((v) => Math.max(0, v - 1)); return; }
    const removed = goalEvents[lastIdx];
    setGoalEvents((prev) => prev.filter((e) => e.id !== removed.id));
    setRivalScore((v) => Math.max(0, v - 1));
    if (lastGoalEvent && lastGoalEvent.id === removed.id) { setLastGoalEvent(null); setLastEvent(null); }
    setUndoStack((prev) => prev.filter((e) => e.id !== removed.id));
    showToast("Gol rival quitado");
    saveDraftNow();
  };

  const finalizeGoalEvent = (wizard) => {
    const onCourtSnapshot = players
      .filter((p) => onCourt.includes(p.id))
      .map((p) => ({ id: p.id, name: p.name, number: p.number }));
    const remainingAtGoal = Math.max(0, halfMinutesFor(half, halfLength, overtimeLength) * 60 - seconds); // exactamente lo que marca el reloj ahora
    const isFor = wizard.type === "for";
    const event = {
      id: `g${Date.now()}`, at: Date.now(),
      type: wizard.type,
      authorId: isFor ? wizard.authorId : null,
      authorName: isFor ? wizard.authorName : null,
      ownGoal: isFor && !!wizard.ownGoal, // autogol del rival: suma a favor sin autor nuestro
      assistId: isFor ? (wizard.assistId || null) : null,
      assistName: isFor ? (wizard.assistName || null) : null,
      phase: wizard.phase || null, // null = por completar
      ...(!isFor && wizard.dorsalRival ? { dorsalRival: wizard.dorsalRival } : {}),
      goalZone: wizard.goalZone || null, // additive: dónde entró en la portería
      zone: isFor ? (wizard.zone || null) : null,
      half,
      remaining: remainingAtGoal,
      onCourt: onCourtSnapshot,
    };
    setGoalEvents((prev) => [...prev, event]);
    setLastGoalEvent({ id: event.id, type: event.type, authorId: event.authorId, assistId: event.assistId });
    pushUndo({ kind: "goal", id: event.id, type: event.type, authorId: event.authorId, assistId: event.assistId, half: event.half });

    if (isFor) {
      if (wizard.authorId) bump(wizard.authorId, "goals", 1);
      if (wizard.assistId) bump(wizard.assistId, "assists", 1);
      showToast(wizard.ownGoal ? "Autogol del rival — a favor" : `Gol de ${wizard.authorName}${wizard.assistId ? ` — asist. ${wizard.assistName}` : ""} — ${wizard.phase || "fase por completar"}`);
      // Marcar nosotros resuelve la expulsión del rival más antigua que
      // siga sirviéndose -- la superioridad dura 2 minutos de juego o hasta
      // que marquemos, lo que pase antes.
      setRivalShortHandedRestrictions((prev) => {
        const idx = prev.findIndex((r) => r.half === half && (r.startRemaining - remaining) < 120);
        if (idx === -1) return prev;
        return prev.filter((_, i) => i !== idx);
      });
    } else {
      setRivalScore((v) => v + 1);
      showToast(`Gol rival — ${wizard.phase || "fase por completar"}`);
      // El gol del rival resuelve la roja más antigua que siga sirviéndose
      // -- es justo la otra condición (además de los 2 minutos) que
      // devuelve al equipo a jugar con los de siempre.
      setShortHandedRestrictions((prev) => {
        const idx = prev.findIndex((r) => r.half === half && (r.startRemaining - remaining) < 120);
        if (idx === -1) return prev;
        return prev.filter((_, i) => i !== idx);
      });
    }
    setGoalWizard(null);
    saveDraftNow();
  };

  // Fase elegida: si es gol rival ya está todo, se registra directamente.
  // Si es propio, todavía faltan la asistencia y la zona de finalización.
  const choosePhase = (phaseKey) => {
    if (!goalWizard) return;
    // Gol rival: falta solo dónde entró en la portería (opcional).
    if (goalWizard.type === "against") { armRivalGoal({ phase: phaseKey, dorsalRival: goalWizard.dorsalRival, goalZone: goalWizard.goalZone }); return; }
    setGoalWizard({ ...goalWizard, phase: phaseKey });
  };

  // assistId/assistName llegan null cuando se pulsa "Sin asistencia".
  const chooseAssist = (assistId, assistName) => {
    if (!goalWizard) return;
    setGoalWizard({ ...goalWizard, assistId: assistId || null, assistName: assistName || null, assistChosen: true });
  };

  const finalizeGoalZone = (zoneKey) => {
    if (!goalWizard) return;
    setGoalWizard({ ...goalWizard, zone: zoneKey, mouthPending: true });
  };
  // Último paso de cualquier gol: zona de la portería (o null = sin dato).
  const finalizeGoalMouth = (goalZone) => {
    if (!goalWizard) return;
    finalizeGoalEvent({ ...goalWizard, goalZone: goalZone || null });
  };

  // Corrige un gol ya registrado: quién marcó y de qué fase. Si cambia el
  // autor, se le resta el gol a quien tenía antes y se le suma a quien
  // corresponde ahora, en la misma parte en la que se marcó — no en la parte
  // actual, que podría ser otra si el gol es de antes.
  const saveGoalEdit = (patch) => {
    if (!editingGoal) return;
    const ev = editingGoal;
    const newHalf = patch.half !== undefined ? patch.half : ev.half;
    const newAuthorId = patch.authorId !== undefined ? patch.authorId : ev.authorId;
    if (ev.type === "for" && (newAuthorId !== ev.authorId || newHalf !== ev.half)) {
      if (ev.authorId) bump(ev.authorId, "goals", -1, ev.half);
      if (newAuthorId) bump(newAuthorId, "goals", 1, newHalf);
    }
    const newAssistId = patch.assistId !== undefined ? patch.assistId : ev.assistId;
    if (ev.type === "for" && ((newAssistId || null) !== (ev.assistId || null) || newHalf !== ev.half)) {
      if (ev.assistId) bump(ev.assistId, "assists", -1, ev.half);
      if (newAssistId) bump(newAssistId, "assists", 1, newHalf);
    }
    setGoalEvents((prev) => prev.map((e) => (e.id === ev.id ? { ...e, ...patch } : e)));
    setEditingGoal(null);
    showToast("Gol editado");
    saveDraftNow();
  };

  return { setLastGoalEvent, goalWizard, golDe, finalizeGoalEvent, armRivalGoal, setGoalWizard, setEditingGoal, armGoal, cancelGoalWizard, chooseAssist, choosePhase, editingGoal, finalizeGoalZone, finalizeGoalMouth, registerRivalOwnGoal, removeRivalGoal, saveGoalEdit };
}
