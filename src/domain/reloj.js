/* Cuentas del reloj, sin React ni temporizadores, para poder probarlas.
 * Una marca lleva dos relojes: `d` (hora del sistema) y `p` (reloj monótono).
 * Manda la hora del sistema porque sigue contando con la tablet dormida; el
 * monótono solo entra si alguien atrasa la hora, que dejaba el reloj clavado. */
export const marca = () => { const d = Date.now(), p = performance.now(); return ritmo === 1 && !desvio ? { d, p } : { d: d + desvio + (p - desde) * (ritmo - 1), p: p + desvio + (p - desde) * (ritmo - 1) }; };
/* Reloj acelerado, solo para el modo práctica: al cambiar de ritmo no hay saltos. */
let ritmo = 1, desvio = 0, desde = 0;
export function ponRitmo(r) { const p = performance.now(); desvio += (p - desde) * (ritmo - 1); desde = p; ritmo = r; }

export function transcurridoMs(desde, ahora) {
  const d = ahora.d - desde.d, p = ahora.p - desde.p;
  return Math.max(0, d < p - 1000 ? p : d);
}

/* Segundos enteros desde `desde` y la marca nueva, que conserva la fracción. */
export function avance(desde, ahora) {
  const ms = transcurridoMs(desde, ahora);
  const whole = Math.floor(ms / 1000);
  if (whole <= 0) return { whole: 0, desde };
  const resto = ms - whole * 1000;
  return { whole, desde: { d: ahora.d - resto, p: ahora.p - resto } };
}

/* La hora ha saltado hacia delante con la app a la vista: puede ser real (la
 * tablet se durmió) o un cambio de hora. No se puede saber: se avisa. */
export const salto = (desde, ahora) => (ahora.d - desde.d) - (ahora.p - desde.p) > 60000;

/* Borrador guardado con el reloj en marcha: suma el tiempo que pasó fuera al
 * reloj y a quienes estaban en pista, con el tope del final de la parte. */
export function sumarTiempoFuera(draft, segundos, totalParte) {
  const extra = Math.min(Math.max(0, Math.floor(segundos)), Math.max(0, totalParte - (draft.seconds || 0)));
  if (!extra) return draft;
  const half = draft.half || 1;
  const parte = { ...((draft.statsByHalf || {})[half] || {}) };
  (draft.onCourt || []).forEach((id) => { parte[id] = { ...(parte[id] || {}), seconds: ((parte[id] && parte[id].seconds) || 0) + extra }; });
  return { ...draft, seconds: (draft.seconds || 0) + extra, statsByHalf: { ...(draft.statsByHalf || {}), [half]: parte } };
}
