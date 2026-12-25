/* Entrenamiento en curso y entrenos guardados.
 * Sacado de useAppController.jsx moviendo el código tal cual (Q46). */
import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "../storage.js";
import { trainingDraftKey } from "../domain/match.js";
import { avance, marca } from "../domain/reloj.js";

export function useEntrenos({ players, setPendingDrafts, setView, showToast, activeTeamId, autosaveSuspended, setHistorySubTab }) {
  const [trainingRunning, setTrainingRunning] = useState(false);
  const [trainingSeconds, setTrainingSeconds] = useState(0);
  const [trainingActive, setTrainingActive] = useState([]);
  const [trainingStats, setTrainingStats] = useState({});
  const [savedTrainings, setSavedTrainings] = useState([]);
  const [confirmEndTraining, setConfirmEndTraining] = useState(false);

  const trainingRunningRef = useRef(false);
  const trainingActiveRef = useRef([]);
  const trainingAnchorRef = useRef(null);

  useEffect(() => { trainingActiveRef.current = trainingActive; }, [trainingActive]);
  useEffect(() => { trainingRunningRef.current = trainingRunning; }, [trainingRunning]);

  const commitTrainingTime = useCallback(() => {
    const now = marca();
    if (!trainingRunningRef.current || trainingAnchorRef.current == null) { trainingAnchorRef.current = now; return; }
    const { whole, desde } = avance(trainingAnchorRef.current, now);
    if (whole <= 0) return;
    trainingAnchorRef.current = desde;
    setTrainingSeconds((s) => s + whole);
    const ids = trainingActiveRef.current;
    if (ids.length) {
      setTrainingStats((prev) => {
        const next = { ...prev };
        ids.forEach((id) => {
          const cur = next[id] || { seconds: 0 };
          next[id] = { seconds: cur.seconds + whole };
        });
        return next;
      });
    }
  }, []);

  const setTrainingClockRunning = useCallback((next) => {
    commitTrainingTime();
    trainingRunningRef.current = next;
    trainingAnchorRef.current = next ? marca() : null;
    setTrainingRunning(next);
  }, [commitTrainingTime]);

  useEffect(() => {
    if (!trainingRunning) return;
    const id = setInterval(commitTrainingTime, 500);
    return () => clearInterval(id);
  }, [trainingRunning, commitTrainingTime]);

  const trainingInProgress = trainingSeconds > 0;

  const clearTrainingDraft = useCallback(async (teamId) => {
    try { await storage.del(trainingDraftKey(teamId)); } catch (e) {}
  }, []);

  const loadTrainingHistoryFor = useCallback(async (teamId) => {
    try {
      const list = await storage.list(`trainings:${teamId}:`);
      if (!list || !list.keys) return setSavedTrainings([]);
      const items = [];
      for (const key of list.keys) {
        try { const r = await storage.get(key); if (r && r.value) items.push(JSON.parse(r.value)); } catch (e) {}
      }
      items.sort((a, b) => new Date(b.date) - new Date(a.date));
      setSavedTrainings(items);
    } catch (e) { setSavedTrainings([]); }
  }, []);

  const resumeTrainingDraft = (d) => {
    setTrainingClockRunning(false);
    setTrainingSeconds(d.trainingSeconds || 0);
    const saved = d.trainingStats || {};
    const merged = {};
    players.forEach((p) => { merged[p.id] = { seconds: (saved[p.id] && saved[p.id].seconds) || 0 }; });
    setTrainingStats(merged);
    const active = (d.trainingActive || []).filter((id) => merged[id]);
    setTrainingActive(active);
    trainingActiveRef.current = active;
    setPendingDrafts((prev) => (prev && prev.match ? { match: prev.match } : null));
    setView("entrenamiento");
    showToast("Entrenamiento retomado — el reloj sigue parado");
  };

  const discardTrainingDraft = async () => {
    await clearTrainingDraft(activeTeamId);
    setPendingDrafts((prev) => (prev && prev.match ? { match: prev.match } : null));
  };

  const toggleTrainingActive = (id) => {
    commitTrainingTime();
    setTrainingActive((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const setAllTrainingActive = (active) => {
    commitTrainingTime();
    setTrainingActive(active ? players.map((p) => p.id) : []);
  };

  const resetTraining = () => {
    setTrainingClockRunning(false);
    setTrainingSeconds(0);
    const ts = {}; players.forEach((p) => (ts[p.id] = { seconds: 0 })); setTrainingStats(ts);
    const all = players.map((p) => p.id);
    setTrainingActive(all);
    trainingActiveRef.current = all;
    clearTrainingDraft(activeTeamId);
  };

  const finishTraining = async () => {
    commitTrainingTime();
    autosaveSuspended.current = true;
    const record = {
      date: new Date().toISOString(),
      durationSeconds: trainingSeconds,
      players: players.map((p) => ({ name: p.name, number: p.number, position: p.position, seconds: (trainingStats[p.id] && trainingStats[p.id].seconds) || 0 })),
    };
    try {
      await storage.set(`trainings:${activeTeamId}:${record.date}`, JSON.stringify(record));
      showToast("Entrenamiento guardado en el historial");
    } catch (e) { showToast("No se pudo guardar el entrenamiento"); }
    await clearTrainingDraft(activeTeamId);
    setConfirmEndTraining(false); resetTraining(); loadTrainingHistoryFor(activeTeamId);
    setHistorySubTab("entrenamientos"); setView("historial");
    autosaveSuspended.current = false;
  };

  return { trainingInProgress, trainingSeconds, trainingActive, trainingStats, commitTrainingTime, trainingRunning, setTrainingActive, setTrainingStats, loadTrainingHistoryFor, setTrainingClockRunning, setTrainingSeconds, confirmEndTraining, discardTrainingDraft, finishTraining, resetTraining, resumeTrainingDraft, savedTrainings, setAllTrainingActive, setConfirmEndTraining, toggleTrainingActive };
}
