/* Símbolo y logotipo de Quinteto: la pista vista desde arriba. Misma
 * geometría que los iconos de la PWA (tools/make-icons.mjs). */
import { PALETTE } from "../theme/theme.js";
import { BRAND } from "./brand.js";

export function LogoMark({ size = 28, tile = PALETTE.surface2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <rect x="0" y="0" width="100" height="100" rx="22" fill={tile} />
      <g fill="none" stroke={PALETTE.accent} strokeWidth="4">
        <rect x="14" y="26" width="72" height="48" rx="3" />
        <path d="M50 26V74M14 38A12 12 0 0 1 14 62M86 38A12 12 0 0 0 86 62" />
        <circle cx="50" cy="50" r="8" />
      </g>
      <circle cx="50" cy="50" r="3" fill={PALETTE.text} />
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
