/* Reloj del partido: segundos, marcha y reparto del tiempo a quien está en pista.
 * Sacado de useAppController.jsx moviendo el código tal cual (Q46). */
import { useCallback, useEffect, useRef, useState } from "react";
import { emptyStats, fmtClock, halfMinutesFor } from "../domain/match.js";
import { avance, marca, salto } from "../domain/reloj.js";

export function useReloj({ showToast, halfRef, halfLenRef, otLenRef, onCourtRef, setStatsByHalf, undoStack, goalEvents }) {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);

  /* ---------------------------------------------------------------- */
  /* RELOJ                                                             */
  /*                                                                   */
  /* El tiempo no se cuenta sumando "un segundo por cada tic": los     */
  /* navegadores de tablet frenan o congelan los temporizadores cuando */
  /* la pantalla se apaga o se cambia de app, y así los minutos        */
  /* jugados salían cortos. Aquí cada actualización mira el reloj real */
  /* del sistema y reparte los segundos que hayan pasado de verdad,    */
  /* aunque hayan sido 40 de golpe al volver a la app.                 */
  /*                                                                   */
  /* Además, al vivir el contador en refs y no en las dependencias del */
  /* efecto, cambiar el quinteto ya no reinicia el intervalo — que era */
  /* lo que hacía perder hasta un segundo en cada sustitución.         */
  /* ---------------------------------------------------------------- */
  const runningRef = useRef(false);

  const secondsRef = useRef(0);

  const anchorRef = useRef(null); // instante real del último reparto de tiempo

  // Hora real de cada arranque y parada, para cuadrar el vídeo. Corregir el reloj no la toca.
  const marchasRef = useRef([]);
  const anotarMarcha = (corre, at = Date.now()) => { marchasRef.current = [...marchasRef.current, { at, corre, half: halfRef.current, remaining: Math.max(0, halfMinutesFor(halfRef.current, halfLenRef.current, otLenRef.current) * 60 - secondsRef.current) }]; };

  useEffect(() => { secondsRef.current = seconds; }, [seconds]);

  useEffect(() => { runningRef.current = running; }, [running]);

  // Reparte el tiempo transcurrido desde el último reparto entre el reloj del
  // partido y los jugadores que estaban en pista durante ese intervalo.
  const commitTime = useCallback(() => {
    const now = marca();
    if (!runningRef.current || anchorRef.current == null) { anchorRef.current = now; return; }
    const { whole, desde } = avance(anchorRef.current, now);
    if (whole <= 0) return;
    if (salto(anchorRef.current, now)) showToast(`El reloj ha avanzado ${fmtClock(whole)} de golpe: revísalo con «Corregir reloj»`);
    anchorRef.current = desde;

    const total = Math.max(1, halfMinutesFor(halfRef.current, halfLenRef.current, otLenRef.current) * 60);
    const allowed = Math.max(0, Math.min(whole, total - secondsRef.current));

    if (allowed > 0) {
      secondsRef.current += allowed;
      setSeconds(secondsRef.current);
      const ids = onCourtRef.current;
      if (ids.length) {
        const h = halfRef.current;
        setStatsByHalf((prev) => {
          const halfMap = { ...(prev[h] || {}) };
          ids.forEach((id) => {
            const cur = halfMap[id] || emptyStats();
            halfMap[id] = { ...cur, seconds: cur.seconds + allowed };
          });
          return { ...prev, [h]: halfMap };
        });
      }
    }

    if (secondsRef.current >= total) {
      runningRef.current = false;
      anotarMarcha(false, Date.now() - (whole - allowed) * 1000);
      anchorRef.current = null;
      setRunning(false);
      showToast("Fin de la parte");
    }
  }, [showToast]);

  // Único punto donde arranca o para el reloj: siempre liquida antes lo que
  // llevaba corrido, para que ni un segundo se quede sin asignar.
  const setClockRunning = useCallback((next) => {
    commitTime();
    if (next !== runningRef.current) anotarMarcha(next);
    runningRef.current = next;
    anchorRef.current = next ? marca() : null;
    setRunning(next);
  }, [commitTime]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(commitTime, 500);
    return () => clearInterval(id);
  }, [running, commitTime]);

  // Minutos sin ninguna anotacion (para el aviso de inactividad). Granularidad de 1 min: casi no re-renderiza.
  const lastActivityRef = useRef(Date.now());
  const [idleSeconds, setIdleSeconds] = useState(0);
  useEffect(() => { lastActivityRef.current = Date.now(); setIdleSeconds(0); }, [undoStack.length, goalEvents.length, running]);
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setIdleSeconds(Math.floor((Date.now() - lastActivityRef.current) / 60000) * 60), 15000);
    return () => clearInterval(id);
  }, [running]);

  return { marchasRef, secondsRef, commitTime, setSeconds, runningRef, anchorRef, seconds, running, setClockRunning, idleSeconds };
}
