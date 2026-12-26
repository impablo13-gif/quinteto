/* Tema de la interfaz: lo que leen los componentes. Todo sale de
 * src/brand/tokens.js. Ningun componente debe escribir un color literal. */
import { PALETTE, PAPER, alpha, cssName } from "../brand/tokens.js";

export { alpha, PAPER };

// Cada color es una variable CSS: al cambiar de tema se repinta todo sin que
// los componentes sepan en cuál están.
export const T = {
  ...Object.fromEntries(Object.keys(PALETTE).map((k) => [k, `var(${cssName(k)})`])),
  dim: `var(${cssName("textMuted")})`,
};

// Colores del marcador +/- y de las barras a favor / en contra en paneles claros.
export const PAL_FAVOR = PAPER.positive, PAL_CONTRA = PAPER.negative;

/* estilos compartidos */
export const bigBtn = { display: "flex", alignItems: "center", gap: 6, border: "none", borderRadius: 10, padding: "10px 16px", minHeight: 44, fontWeight: 600, fontSize: 14, cursor: "pointer" };
export const ghostBtn = { display: "flex", alignItems: "center", gap: 6, background: "transparent", border: `1px solid ${T.outline}`, borderRadius: 10, padding: "8px 14px", minHeight: 40, color: T.text, fontSize: 13, cursor: "pointer" };
export const iconBtnSm = { display: "flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, flexShrink: 0, borderRadius: 10, border: "none", background: T.surface3, color: T.text, cursor: "pointer" };
export const overlayStyle = { position: "fixed", inset: 0, background: T.overlay, display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 90, padding: 16 };
// Con desplazamiento propio: ninguna ventana se sale de la pantalla.
export const modalCard = { maxHeight: "calc(100dvh - 24px)", overflowY: "auto", background: T.surface, border: `1px solid ${T.line}`, borderRadius: 16, padding: 18, width: "100%", boxShadow: `0 -8px 32px ${T.shadow}` };
