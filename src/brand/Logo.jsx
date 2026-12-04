/* Símbolo y logotipo de Quinteto: la pista vista desde arriba. Misma
 * geometría que los iconos de la PWA (tools/make-icons.mjs). */
import { PALETTE } from "./tokens.js";
import { BRAND } from "./brand.js";

export function LogoMark({ size = 28, tile = PALETTE.surface2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <rect x="0" y="0" width="100" height="100" rx="22" fill={tile} />
      <rect x="16" y="28" width="68" height="44" rx="3" fill="none" stroke={PALETTE.accent} strokeWidth="6" />
      <path d="M50 28V72" stroke={PALETTE.accent} strokeWidth="6" />
      <circle cx="50" cy="50" r="10" fill="none" stroke={PALETTE.accent} strokeWidth="6" />
      <circle cx="50" cy="50" r="3.5" fill={PALETTE.text} />
    </svg>
  );
}

export function Logo({ size = 28, showName = true }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }} aria-label={BRAND.name}>
      <LogoMark size={size} />
      {showName && <span className="display" style={{ fontSize: size * 0.82, fontWeight: 600, letterSpacing: 0.6, color: PALETTE.text, lineHeight: 1 }}>{BRAND.name.toLowerCase()}</span>}
    </span>
  );
}
