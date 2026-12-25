/* Ajustes de ESTE dispositivo (no viajan en la copia ni en la nube). */
import { useState } from "react";

export function leerAjuste(clave, porDefecto) {
  try { const v = JSON.parse(localStorage.getItem(`quinteto:${clave}`)); return v == null ? porDefecto : v; } catch (e) { return porDefecto; }
}
export function useAjuste(clave, porDefecto) {
  const [valor, setValor] = useState(() => leerAjuste(clave, porDefecto));
  const guardar = (v) => { setValor(v); try { localStorage.setItem(`quinteto:${clave}`, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: vale solo esta sesión */ } };
  return [valor, guardar];
}
