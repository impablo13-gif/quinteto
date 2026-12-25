/* Modo práctica (Q41): esta pestaña trabaja en memoria con un equipo inventado.
 * Nada llega a IndexedDB, a las copias ni a la nube, y al salir desaparece. */
const MARCA = "quinteto:practica";
export const enPractica = (() => { try { return sessionStorage.getItem(MARCA) === "1"; } catch (e) { return false; } })();
export function entrarEnPractica() { sessionStorage.setItem(MARCA, "1"); window.location.reload(); }
export function salirDePractica() { sessionStorage.removeItem(MARCA); window.location.reload(); }

export function datosDePractica() {
  const nombres = ["Alba", "Bruno", "Celia", "Darío", "Elsa", "Félix", "Gala", "Hugo", "Iris", "Joel"];
  const pos = ["POR", "CIE", "ALA", "ALA", "PIV", "POR", "CIE", "ALA", "ALA", "PIV"];
  return {
    teams: JSON.stringify([{ id: "practica", name: "Equipo de práctica", subtitle: "Datos inventados", crest: null }]),
    activeTeamId: "practica",
    "roster:practica": JSON.stringify(nombres.map((name, i) => ({ id: `pr${i + 1}`, name, number: i + 1, position: pos[i], isGK: pos[i] === "POR", photo: null }))),
  };
}
