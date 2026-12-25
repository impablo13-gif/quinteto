/* Ajustes de ESTE dispositivo (no viajan en la copia ni en la nube). */
import { useState } from "react";

export function leerAjuste(clave, porDefecto) {
  try { const v = JSON.parse(localStorage.getItem(`quinteto:${clave}`)); return v == null ? porDefecto : v; } catch (e) { return porDefecto; }
}
/* Identifica este dispositivo al pasar un partido a otro; no sale de ahí. */
export function idDispositivo() {
  let id = leerAjuste("dispositivo", null);
  if (!id) { id = Math.random().toString(36).slice(2); try { localStorage.setItem("quinteto:dispositivo", JSON.stringify(id)); } catch (e) { /* solo esta sesión */ } }
  return id;
}
export function useAjuste(clave, porDefecto) {
  const [valor, setValor] = useState(() => leerAjuste(clave, porDefecto));
  const guardar = (v) => { setValor(v); try { localStorage.setItem(`quinteto:${clave}`, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: vale solo esta sesión */ } };
  return [valor, guardar];
}
