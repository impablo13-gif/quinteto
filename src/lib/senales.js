/* Vibración y pitidos del directo. Ajuste de este dispositivo; el sonido viene apagado. */
import { leerAjuste } from "./ajustes.js";
export const hayVibracion = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && navigator.maxTouchPoints > 0;
export const vibrar = (tipo) => { if (hayVibracion() && leerAjuste("vibrar", true)) navigator.vibrate(tipo === "deshacer" ? [30, 60, 30] : 35); };

let ctx = null;
const PITIDOS = { parte: [[880, 0.5], [660, 0.7]], tiempoMuerto: [[880, 0.2], [880, 0.2]], inferioridad: [[1040, 0.3]] };
export function sonar(tipo, forzar = false) {
  if (!forzar && !leerAjuste("sonido", false)) return;
  try {
    ctx = ctx || new AudioContext();
    ctx.resume();
    let t = ctx.currentTime;
    (PITIDOS[tipo] || PITIDOS.inferioridad).forEach(([hz, dur]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur); t += dur + 0.08;
    });
  } catch (e) { /* sin audio */ }
}
