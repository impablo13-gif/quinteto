/* Partidos guardados: cargar, borrar, corregir y su informe.
 * Sacado de useAppController.jsx moviendo el código tal cual (Q46). */
import { aPapelera } from "../papelera.js";
import { useCallback, useState } from "react";
import { storage } from "../storage.js";
import { hideUnnamed } from "../domain/match.js";
import { dateLabelOf, sanitizeFileName } from "../lib/files.js";
import { buildMatchReportHtml, matchReportTitle } from "../reports/matchReport.js";

export function useHistorial({ activeTeamId, showToast, activeTeam, players }) {
  const [savedMatches, setSavedMatches] = useState([]);

  const [confirmDeleteMatch, setConfirmDeleteMatch] = useState(null); // partido guardado a punto de borrarse
  const [reportMetaFor, setReportMetaFor] = useState(null); // partido guardado para el que se están pidiendo los datos del informe
  const [viewingReport, setViewingReport] = useState(null); // { html, title } del informe que se está mostrando

  const [editingSavedGoal, setEditingSavedGoal] = useState(null); // { match, event } de un partido ya guardado, en el Historial

  const [historySubTab, setHistorySubTab] = useState("partidos");

  const loadHistoryFor = useCallback(async (teamId) => {
    try {
      const list = await storage.list(`matches:${teamId}:`);
      if (!list || !list.keys) return setSavedMatches([]);
      const items = [];
      for (const key of list.keys) {
        try { const r = await storage.get(key); if (r && r.value) items.push(hideUnnamed(JSON.parse(r.value))); } catch (e) {}
      }
      items.sort((a, b) => new Date(b.date) - new Date(a.date));
      setSavedMatches(items);
    } catch (e) { setSavedMatches([]); }
  }, []);

  const deleteMatch = async (date) => {
    const movido = await aPapelera(storage, `matches:${activeTeamId}:${date}`).catch(() => false);
    setConfirmDeleteMatch(null);
    showToast(movido ? "Partido movido a la papelera" : "No se pudo borrar el partido");
    loadHistoryFor(activeTeamId);
  };

  // Guarda los datos de cabecera del informe (ciudad, pabellón, competición,
  // horas, observaciones, rival) en el propio partido guardado -- así, si se
  // vuelve a generar más adelante, no hay que volver a rellenarlos -- y
  // entonces lo muestra a pantalla completa dentro de la propia app. También
  // guarda el HTML completo ya generado (reportHtml/reportGeneratedAt) en el
  // partido: viaja tal cual dentro del export de "Copia de seguridad" ya
  // existente (buildBackup copia cada clave entera, sin filtrar campos), así
  // que otra herramienta que lea las copias puede recogerlo sin que aquí haga
  // falta ningún export/endpoint nuevo.
  const generateReport = (patch, opts = {}) => {
    const updated = { ...reportMetaFor, ...patch };
    const summary = !!opts.summary;
    const html = buildMatchReportHtml(updated, activeTeam.name, players, activeTeam.crest, activeTeam.colors, { summary });
    const fileName = `${sanitizeFileName(activeTeam.name) || "equipo"}_${dateLabelOf(updated.date)}_vs_${sanitizeFileName(updated.rivalName) || "rival"}_${summary ? "resumen" : "informe"}.pdf`;
    const reportGeneratedAt = new Date().toISOString();
    setViewingReport({ html, title: `${summary ? "Resumen · " : ""}${matchReportTitle(updated, activeTeam.name)}`, fileName, matchData: { ...updated, reportGeneratedAt }, teamName: activeTeam.name });
    // El resumido no sustituye al informe completo guardado: solo guarda los datos del formulario.
    const toSave = summary ? { ...reportMetaFor, ...patch } : { ...updated, reportHtml: html, reportGeneratedAt };
    storage.set(`matches:${activeTeamId}:${updated.date}`, JSON.stringify(toSave)).catch(() => {});
    loadHistoryFor(activeTeamId);
    setReportMetaFor(null);
  };

  // Lo mismo que saveGoalEdit, pero para un gol de un partido que ya está
  // guardado en el Historial: en vez de bump() sobre el estado en vivo,
  // ajusta directamente los goles del jugador en las filas guardadas (total
  // y la parte en que se marcó) y persiste el partido entero.
  // Guardar un partido ya guardado tras corregirlo (editor de acciones, RPE,
  // acta). Se sustituye entero por su versión corregida.
  const updateSavedMatch = async (updated) => {
    const lista = (Array.isArray(updated) ? updated : [updated]).filter((m) => m && m.date);
    if (!lista.length || !activeTeamId) return;
    try { for (const m of lista) await storage.set(`matches:${activeTeamId}:${m.date}`, JSON.stringify(m)); showToast(lista.length > 1 ? `${lista.length} partidos actualizados` : "Partido actualizado"); }
    catch (e) { showToast("No se pudo guardar el partido"); }
    loadHistoryFor(activeTeamId);
  };

  const saveSavedGoalEdit = async (patch) => {
    if (!editingSavedGoal) return;
    const { match, event } = editingSavedGoal;
    const rosterMatch = (row, playerId) => {
      if (row.id) return row.id === playerId;
      const rp = players.find((p) => p.id === playerId);
      return rp ? row.name === rp.name && String(row.number) === String(rp.number) : false;
    };
    const adjustGoals = (rows, playerId, delta, key = "goals") => rows.map((p) => (rosterMatch(p, playerId) ? { ...p, [key]: Math.max(0, (p[key] || 0) + delta) } : p));
    let matchPlayers = match.players;
    let halvesArr = Array.isArray(match.halves) ? match.halves : [];
    const newHalf = patch.half !== undefined ? patch.half : event.half;
    const newAuthorId = patch.authorId !== undefined ? patch.authorId : event.authorId;
    if (event.type === "for" && (newAuthorId !== event.authorId || newHalf !== event.half)) {
      if (event.authorId) {
        matchPlayers = adjustGoals(matchPlayers, event.authorId, -1);
        halvesArr = halvesArr.map((h) => (h.half === event.half ? { ...h, players: adjustGoals(h.players, event.authorId, -1) } : h));
      }
      if (newAuthorId) {
        matchPlayers = adjustGoals(matchPlayers, newAuthorId, 1);
        halvesArr = halvesArr.map((h) => (h.half === newHalf ? { ...h, players: adjustGoals(h.players, newAuthorId, 1) } : h));
      }
    }
    const newAssistId = patch.assistId !== undefined ? patch.assistId : event.assistId;
    if (event.type === "for" && ((newAssistId || null) !== (event.assistId || null) || newHalf !== event.half)) {
      [[event.assistId, event.half, -1], [newAssistId, newHalf, 1]].filter(([id]) => id).forEach(([id, h0, d]) => {
        matchPlayers = adjustGoals(matchPlayers, id, d, "assists");
        halvesArr = halvesArr.map((h) => (h.half === h0 ? { ...h, players: adjustGoals(h.players, id, d, "assists") } : h));
      });
    }
    const goalEvents = (match.goalEvents || []).map((e) => (e.id === event.id ? { ...e, ...patch } : e));
    const updated = { ...match, players: matchPlayers, halves: halvesArr, goalEvents };
    try { await storage.set(`matches:${activeTeamId}:${updated.date}`, JSON.stringify(updated)); } catch (e) {}
    setEditingSavedGoal(null);
    showToast("Gol editado");
    loadHistoryFor(activeTeamId);
  };

  return { loadHistoryFor, setHistorySubTab, setEditingSavedGoal, setViewingReport, setReportMetaFor, historySubTab, confirmDeleteMatch, deleteMatch, editingSavedGoal, generateReport, updateSavedMatch, reportMetaFor, saveSavedGoalEdit, savedMatches, setConfirmDeleteMatch, viewingReport };
}
