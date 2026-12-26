/* Tema de la pantalla. En «auto», banquillo (partido y entreno) en oscuro y el
 * resto de la app en claro. Es una preferencia del dispositivo, no del equipo. */
import { PALETTE, PALETTE_LIGHT } from "../brand/tokens.js";

const KEY = "quinteto:tema";
export const readMode = () => { try { return localStorage.getItem(KEY) || "auto"; } catch (e) { return "auto"; } };
export const saveMode = (mode) => { try { localStorage.setItem(KEY, mode); } catch (e) { /* modo privado: vale para esta sesión */ } };
export const themeFor = (mode, focus) => (mode === "auto" ? (focus ? "dark" : "light") : mode);

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = (theme === "light" ? PALETTE_LIGHT : PALETTE).bg;
}
