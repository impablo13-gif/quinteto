/* Opciones del partido en directo, por equipo (`team.config.directo`). Todas
 * son opcionales: solo se guarda lo que se cambia respecto a lo de serie. En
 * las numéricas, 0 = apagado. */
export const DIRECTO_DEF = Object.freeze({
  relojAnotando: 45, // s con el reloj parado y anotando: avisa
  relojParado: 120, // s parado fuera del descanso y del tiempo muerto: avisa
  golRapido: false, // Gol + autor y listo; el resto queda por completar
  jugadorPrimero: false, // tocar a uno de pista abre sus acciones
  avisoAmarilla: true,
  faltasPersonales: 3,
  hojaDescanso: true,
  panelFinal: false,
  penaltisIniciales: 5,
});
export const DIRECTO_LIMITES = Object.freeze({ relojAnotando: [0, 600], relojParado: [0, 900], faltasPersonales: [0, 10], penaltisIniciales: [1, 10] });

/* null si no hay nada distinto de lo de serie. */
export function normalizarDirecto(raw) {
  const out = {};
  Object.entries(DIRECTO_DEF).forEach(([k, def]) => {
    const v = raw && raw[k];
    if (typeof def === "boolean") { if (typeof v === "boolean" && v !== def) out[k] = v; return; }
    const x = Math.round(Number(v));
    if (v == null || v === "" || !Number.isFinite(x)) return;
    const [min, max] = DIRECTO_LIMITES[k];
    const c = Math.min(max, Math.max(min, x));
    if (c !== def) out[k] = c;
  });
  return Object.keys(out).length ? out : null;
}
export const opcionesDirecto = (config) => ({ ...DIRECTO_DEF, ...(normalizarDirecto(config && config.directo) || {}) });
