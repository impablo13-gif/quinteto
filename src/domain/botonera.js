/* Botonera propia (opcional, apagada de serie): botones que define el
 * entrenador. Cada pulsación se guarda en `match.tagEvents` (campo aditivo) y
 * sale en la exportación del partido para convertirse en cortes de vídeo. */
export const MAX_TAG_BUTTONS = 24;

const text = (s) => String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
const secs = (v, fallback) => (v !== "" && Number.isFinite(Number(v)) ? Math.min(60, Math.max(0, Math.round(Number(v)))) : fallback);

/* null si no hay nada que guardar (equipo que nunca la ha tocado). */
export function normalizeBotonera(raw) {
  const seen = new Set();
  const buttons = [];
  (Array.isArray(raw && raw.buttons) ? raw.buttons : []).forEach((b) => {
    const name = text(b && b.name);
    if (!name || seen.has(name) || buttons.length >= MAX_TAG_BUTTONS) return;
    seen.add(name);
    buttons.push({ name, mode: b.mode === "manual" ? "manual" : "tap", pre: secs(b.pre, 10), post: secs(b.post, 3) });
  });
  const on = !!(raw && raw.on === true);
  return on || buttons.length ? { on, buttons } : null;
}

/* Un toque: margen antes y después. Manual: de la primera pulsación a la segunda. */
export function makeTag(button, { half, remaining, startedAt, now = Date.now() }) {
  const base = { id: `tag-${now}-${Math.floor(Math.random() * 1000)}`, name: button.name, half, remaining };
  return button.mode === "manual"
    ? { ...base, pre: 0, post: Math.max(1, Math.round((now - startedAt) / 1000)) }
    : { ...base, pre: button.pre, post: button.post };
}
