/* Tanda de penaltis (match.tanda, campo opcional). Va aparte de los goles: no
 * suma en el marcador, ni en las estadísticas, ni en el balance. */
export const RESULTADOS = [["gol", "Gol"], ["parada", "Parada"], ["fuera", "Fuera o palo"]];
export const nuevaTanda = ({ iniciales = 5, empieza = "for" } = {}) => ({ iniciales, empieza, lanzamientos: [] });
const otro = (lado) => (lado === "for" ? "against" : "for");
export const turno = (t) => (t.lanzamientos.length % 2 === 0 ? t.empieza : otro(t.empieza));

/* -> { favor, contra, decidida, ganador }. Decidida cuando al que va perdiendo
 * no le quedan lanzamientos para igualar; pasados los iniciales, muerte súbita. */
export function estadoTanda(t) {
  const cuenta = (lado) => t.lanzamientos.filter((x) => x.lado === lado);
  const f = cuenta("for"), c = cuenta("against");
  const favor = f.filter((x) => x.res === "gol").length, contra = c.filter((x) => x.res === "gol").length;
  const n = Math.max(t.iniciales, f.length, c.length);
  const ganador = favor > contra + (n - c.length) ? "for" : contra > favor + (n - f.length) ? "against" : null;
  return { favor, contra, decidida: !!ganador, ganador };
}
export const textoTanda = (m) => {
  if (!m || !m.tanda || !(m.tanda.lanzamientos || []).length) return "";
  const { favor, contra } = estadoTanda(m.tanda);
  return ` (${favor}-${contra} pen.)`;
};
export const filasTanda = (m) => ((m.tanda && m.tanda.lanzamientos) || []).map((x, i) => ({
  n: i + 1, equipo: x.lado === "for" ? "Nuestro" : "Rival", lanzador: `${x.numero ?? ""}${x.nombre ? ` ${x.nombre}` : ""}`.trim() || "—",
  resultado: (RESULTADOS.find(([k]) => k === x.res) || [0, x.res])[1], portero: x.portero || "",
}));
