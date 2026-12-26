/* Tokens de diseño de Quinteto: la ÚNICA fuente de colores y tipografías.
 *
 * Paleta «pizarra azul y amarillo marcador», con dos temas:
 *   · oscuro (azul noche): banquillo, partido en directo y entrenamiento;
 *   · claro (azul muy frío): análisis, histórico, informes y ajustes.
 * Reglas que estos valores ya respetan (tests/tokens.test.js):
 *   · `action` es el relleno amarillo de la acción principal y siempre lleva
 *     `ink` encima. `accent` es su versión legible como texto, icono o borde.
 *   · `onTone` es el texto sobre rellenos de significado (positivo, error…).
 *   · Propio, rival y portero tienen color, y siempre además nombre o etiqueta.
 *   · Los informes (papel) usan PAPER y REPORT: no cambian con el tema.
 *
 * Los componentes no escriben colores: leen `T` (src/theme/theme.js), que
 * apunta a las variables CSS que publica `cssVariables()`.
 */

const shared = { white: "#FFFFFF", shade: "#060A10", action: "#FFD34E", ink: "#261D08", cardYellow: "#FFD21F", cardRed: "#E0233E" };

export const PALETTE = Object.freeze({
  ...shared,
  // superficies
  bg: "#10151D",
  surface: "#192330",
  surface2: "#232F40",
  surface3: "#2F3E54",
  line: "#3A4B61",
  outline: "#8093AB",
  overlay: "rgba(6,10,16,0.66)",
  shadow: "rgba(0,0,0,0.45)",
  // texto
  text: "#F3F6FB",
  textMuted: "#B3C1D2",
  // marca y foco
  accent: "#FFD34E",
  focus: "#99C6FF",
  // significado
  own: "#8FE5FF",
  rival: "#FFC2DC",
  positive: "#88E1AB",
  negative: "#FFADB9",
  warning: "#FFD18A",
  gk: "#CDBBFF",
  info: "#99C6FF",
  orange: "#F5AE72",
  onTone: "#10151D",
});

export const PALETTE_LIGHT = Object.freeze({
  ...shared,
  bg: "#F3F6FA",
  surface: "#FFFFFF",
  surface2: "#E8EEF6",
  surface3: "#D9E3EF",
  line: "#CAD6E4",
  outline: "#6C829A",
  overlay: "rgba(22,36,55,0.5)",
  shadow: "rgba(22,36,55,0.18)",
  text: "#162437",
  textMuted: "#4C6077",
  accent: "#7D5200",
  focus: "#165398",
  own: "#005E78",
  rival: "#913B56",
  positive: "#12633F",
  negative: "#A32238",
  warning: "#805004",
  gk: "#5B3E99",
  info: "#165398",
  orange: "#8A4300",
  onTone: "#FFFFFF",
});

/* Para fondos claros dentro de la app (marcador de fases) y para informes. */
export const PAPER = Object.freeze({
  bg: "#FFFFFF",
  bgAlt: "#FAFBFC",
  highlight: "#FDF6DD",
  track: "#F0F1F3",
  line: "#EEF0F2",
  ink: "#15181C",
  inkSoft: "#3A3A3A",
  muted: "#6B7280",
  subtle: "#9AA0A6",
  faint: "#AAAAAA",
  onDark: "#FFFFFF",
  accent: "#7D5200",
  positive: "#1FA971",
  negative: "#D93B4A",
  shadow: "rgba(15,23,32,0.08)",
});

/* Colores categóricos de los grupos de fases de gol (una sola definición para
 * app, informe y Excel). Son categorías, no «bueno/malo». */
export const PHASE_COLORS = Object.freeze({
  abp: "#8E5FD9",
  positional: "#E0A030",
  transition: "#2FBF87",
  powerPlay: "#3B82C4",
  numerical: "#E08A3C",
  penalty: "#F0525F",
  doublePenalty: "#B8323F",
  ownGoal: "#6B7280",
  other: "#5B8DA6", // fases que añade cada equipo (grupo «Otras»)
});

/* Colores por posición en el informe (categóricos). */
export const POSITION_COLORS = Object.freeze({ POR: "#E0A030", CIE: "#2E9BD6", ALA: "#16B889", PIV: "#E2574C" });

export const FONTS = Object.freeze({
  ui: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
  display: '"Barlow Condensed", "Inter", "Arial Narrow", sans-serif',
});
// La letra de la app también en los informes (comillas simples: va dentro de style="...").
export const REPORT_FONT = FONTS.ui.replace(/"/g, "'");

/* "#RRGGBB" -> "R,G,B" (para rgba(...) en SVG y CSS). */
export function rgbTriplet(hex) {
  const h = String(hex).replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/* Color con transparencia, desde un token hexadecimal o una variable del tema. */
export const alpha = (color, a) => (String(color).startsWith("var(")
  ? `color-mix(in srgb, ${color} ${Math.round(a * 1000) / 10}%, transparent)`
  : `rgba(${rgbTriplet(color)},${a})`);

/* Nombre de la variable CSS de cada token («textMuted» -> «--q-text-muted»). */
export const cssName = (key) => `--q-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/* Variables CSS de los dos temas. `data-theme` en <html> elige (src/theme/mode.js). */
export function cssVariables() {
  const vars = (p) => Object.entries(p).map(([k, v]) => `${cssName(k)}:${v}`).join(";");
  return `:root{${vars(PALETTE)};color-scheme:dark;--q-font-ui:${FONTS.ui};--q-font-display:${FONTS.display}}`
    + `:root[data-theme="light"]{${vars(PALETTE_LIGHT)};color-scheme:light}`;
}

/* Papel de los informes (informe de partido, ficha, memoria, balance, PDF y
 * Excel). Mismos significados que en la app: positivo verde, negativo rojo,
 * aviso ámbar, información azul. La marca del club (si la hay) se suma con
 * `reportTheme()`; sin colores de club, la cabecera va en tinta. */
export const REPORT = Object.freeze({
  bg: "#FFFFFF",
  soft: "#F6F7F8",
  track: "#F0F1F3",
  line: "#E6E8EB",
  lineSoft: "#F2F3F5",
  ink: "#162437",
  inkRaised: "#2B405C",
  inkSoft: "#3A3D42",
  muted: "#6B7280",
  subtle: "#8A9099",
  faint: "#B7BCC2",
  onDark: "#FFFFFF",
  accent: PAPER.accent,
  brand: PALETTE.action,
  positive: "#147A52",
  positiveBg: "#EAFBF3",
  positiveLine: "#C8F0DD",
  negative: "#C93545",
  negativeBg: "#FDEEF0",
  negativeLine: "#F6D0D5",
  info: "#1C74A8",
  infoBg: "#EAF4FC",
  warning: "#9A6A12",
  warningBg: "#FEF8E7",
  warningLine: "#F0DCA0",
  // categorías de tiro (no son «bueno/malo»)
  shotOn: "#2E9BD6",
  shotOff: "#E08A3C",
  shotPost: "#D4A62A",
  shotPostBg: "#FBF1D8",
  shotOffBg: "#FBF1E1",
  // tarjetas
  yellowCard: "#E3B23C",
  yellowInk: "#7A5C12",
  redCard: "#B8323F",
  redCardBg: "#FBE6E9",
  // pista dibujada
  courtLine: "#B8D9F0",
  courtGrid: "#D6E9F7",
  courtBorder: "#BFDDF3",
  courtA: "#EFF6FC",
  courtB: "#F8FBFE",
  courtLabel: "#3A75A3",
  // calor de las zonas (ficha y campogramas)
  heat: { finish: "#C93545", shotsOff: "#787878", shotsPost: "#C8961E", recoveries: "#147A52", turnovers: "#C8961E", fouls: "#E08A3C", foulsReceived: "#2E9BD6" },
  // Excel
  sheetHead: "#162437",
  sheetHeadAlt: "#3A3D42",
  sheetTotal: "#FDE9A8",
  sheetBorder: "#D9D9D9",
});

const HEX6 = /^#[0-9A-Fa-f]{6}$/;
export const isHexColor = (v) => typeof v === "string" && HEX6.test(v);

/* Luminancia relativa y contraste WCAG entre dos colores "#RRGGBB". */
export function relativeLuminance(hex) {
  return rgbTriplet(hex).split(",").map(Number).map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrastRatio(a, b) {
  const [x, y] = [relativeLuminance(a), relativeLuminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/* Mezcla un color hacia negro (amount 0..1). */
export function darken(hex, amount) {
  const [r, g, b] = rgbTriplet(hex).split(",").map(Number).map((c) => Math.round(c * (1 - amount)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/* Tema del informe a partir de los colores del club (opcionales).
 *   header      fondo de la cabecera (degradado)
 *   onHeader    texto sobre la cabecera (blanco o tinta, el que se lea)
 *   stripe      franja bajo la cabecera (color secundario del club o el amarillo de marca)
 *   title       color de los títulos de sección sobre papel (≥ 4,5:1)
 * Un color mal escrito se ignora: nunca llega al HTML. */
export function reportTheme(colors) {
  const primary = colors && isHexColor(colors.primary) ? colors.primary : null;
  const secondary = colors && isHexColor(colors.secondary) ? colors.secondary : null;
  const base = primary || REPORT.ink;
  const onHeader = contrastRatio(REPORT.onDark, base) >= 4.5 || contrastRatio(REPORT.onDark, base) >= contrastRatio(REPORT.ink, base) ? REPORT.onDark : REPORT.ink;
  let title = REPORT.accent;
  if (primary) {
    title = primary;
    for (let k = 0.1; contrastRatio(title, REPORT.bg) < 4.5 && k <= 0.8; k += 0.1) title = darken(primary, k);
    if (contrastRatio(title, REPORT.bg) < 4.5) title = REPORT.ink;
  }
  return {
    clubColors: Boolean(primary),
    header: primary ? `linear-gradient(120deg, ${darken(primary, 0.35)}, ${primary})` : `linear-gradient(120deg, ${REPORT.ink}, ${REPORT.inkRaised})`,
    onHeader,
    stripe: secondary || (primary ? null : REPORT.brand),
    title,
    bar: primary ? title : REPORT.accent,
  };
}

/* El mismo tono, oscurecido lo justo para leerse como texto sobre papel
 * (≥ 4,5:1). Para etiquetas de colores categóricos claros (naranja, ámbar). */
export function legibleOn(color, bg = REPORT.bg) {
  if (!isHexColor(color)) return REPORT.ink;
  let c = color;
  for (let k = 0.1; contrastRatio(c, bg) < 4.5 && k <= 0.8; k += 0.1) c = darken(color, k);
  return contrastRatio(c, bg) >= 4.5 ? c : REPORT.ink;
}
