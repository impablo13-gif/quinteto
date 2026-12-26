/* Cambios de jugador en directo: qué se guarda para poder revertir uno y cómo
 * se deshace. Funciones puras; el controlador aplica el resultado.
 *
 * Un cambio apilado en «Deshacer»:
 *   { kind: "sub", inId, outId, half, outStint, rotationId, keeperId }
 *   outStint    tramo que llevaba abierto quien salió ({ half, startRemaining })
 *   rotationId  la rotación que se cerró al salir (null si duró menos de 1 s)
 *   keeperId    portero elegido a mano antes del cambio */
export function canRevertSub(sub, { half, onCourt, openStints }) {
  const inStint = openStints.get(sub.inId);
  return sub.half === half && onCourt.includes(sub.inId) && !onCourt.includes(sub.outId)
    && Boolean(inStint) && inStint.startRemaining <= (sub.outStint ? sub.outStint.startRemaining : Infinity);
}

/* Como si el cambio no hubiera ocurrido: los segundos jugados desde entonces
 * vuelven a quien salió, y su tramo sigue siendo uno solo. */
export function revertSub(sub, { statsByHalf, rotations, openStints, onCourt, remaining }) {
  const inStint = openStints.get(sub.inId);
  const played = Math.max(0, inStint.startRemaining - remaining);
  const halfMap = statsByHalf[sub.half] || {};
  const add = (id, d) => ({ ...halfMap[id], seconds: Math.max(0, ((halfMap[id] || {}).seconds || 0) + d) });
  const stints = new Map(openStints);
  stints.delete(sub.inId);
  stints.set(sub.outId, { half: sub.half, startRemaining: Math.max(remaining, sub.outStint ? sub.outStint.startRemaining : remaining) });
  return {
    statsByHalf: { ...statsByHalf, [sub.half]: { ...halfMap, [sub.inId]: add(sub.inId, -played), [sub.outId]: add(sub.outId, played) } },
    rotations: rotations.filter((r) => r.id !== sub.rotationId),
    openStints: stints,
    onCourt: onCourt.map((id) => (id === sub.inId ? sub.outId : id)),
  };
}

/* Estado del reloj en palabras, para leerlo de reojo. */
export function clockState({ running, half, seconds, remaining, started }) {
  if (running) return "Corriendo";
  if (remaining <= 0) return half === 1 ? "Descanso" : "Tiempo cumplido";
  if (seconds > 0) return "Pausado";
  if (half === 1) return started ? "Pausado" : "Sin empezar";
  return half === 2 ? "Descanso" : "Pausado";
}
