/* Imagen vertical con el resultado, para mandar por el móvil. Se dibuja en el
 * propio dispositivo. Por defecto sin nombres: solo dorsales. */
import { useEffect, useRef, useState } from "react";
import { Share2, X } from "lucide-react";
import { T, iconBtnSm, modalCard } from "../../theme/theme.js";
import { FONTS, reportTheme } from "../../brand/tokens.js";
import { Button, Overlay, Segmented } from "../../ui/kit.jsx";
import { competitionOf } from "../../domain/filters.js";
import { textoTanda } from "../../domain/tanda.js";
import { matchSecondOf } from "../../reports/csv.js";
import { downloadBlob, sanitizeFileName, dateLabelOf } from "../../lib/files.js";

export function lineasGoleadores(m, modo) {
  if (modo === "no") return [];
  return (m.goalEvents || []).filter((g) => g.type === "for").map((g) => {
    const p = (m.players || []).find((x) => (g.authorId && x.id === g.authorId) || (g.authorName && x.name === g.authorName));
    const t = matchSecondOf(m, g.half, g.remaining);
    const quien = g.ownGoal ? "En propia puerta" : modo === "nombres" ? g.authorName || "Gol" : p && p.number !== undefined && p.number !== "" ? `Nº ${p.number}` : "Gol";
    return `${quien}${t === null ? "" : ` · ${Math.floor(t / 60) + 1}'`}`;
  });
}
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

async function dibujar(canvas, { m, teamName, teamCrest, teamColors, modo }) {
  const [a, b] = await Promise.all([imagen(teamCrest), imagen(m.rivalCrest)]);
  const th = reportTheme(teamColors), W = 1080, H = 1350, c = canvas.getContext("2d");
  canvas.width = W; canvas.height = H;
  const fondo = c.createLinearGradient(0, 0, W, H); // los mismos dos tonos que la cabecera del informe
  th.header.match(/#[0-9a-f]{6}/gi).forEach((x, i, l) => fondo.addColorStop(l.length > 1 ? i / (l.length - 1) : 0, x));
  c.fillStyle = fondo; c.fillRect(0, 0, W, H);
  const y = a || b ? 0 : -130; // sin escudos, todo sube y no queda un hueco
  if (th.stripe) { c.fillStyle = th.stripe; c.fillRect(0, H - 24, W, 24); }
  c.fillStyle = th.onHeader; c.textAlign = "center"; c.textBaseline = "middle";
  // Achica la letra hasta que quepa: los nombres largos no se cortan.
  const texto = (t, x, y, px, ancho, peso = 700) => { let s = px; do { c.font = `${peso} ${s}px ${FONTS.ui}`; s -= 2; } while (c.measureText(t).width > ancho && s > 18); c.fillText(t, x, y); };
  texto([competitionOf(m), new Date(m.date).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(" · "), W / 2, 90, 36, W - 100, 600);
  [[a, 290, teamName || "Equipo"], [b, 790, m.rivalName || "Rival"]].forEach(([img, x, nombre]) => {
    if (img) { const k = Math.min(260 / img.width, 260 / img.height); c.drawImage(img, x - (img.width * k) / 2, 300 - (img.height * k) / 2, img.width * k, img.height * k); }
    texto(nombre, x, 490 + y, 48, 440, 800);
  });
  texto(`${m.teamGoals ?? 0} - ${m.rivalScore ?? 0}`, W / 2, 660 + y, 200, W - 120, 800);
  const pen = textoTanda(m).trim();
  if (pen) texto(pen, W / 2, 790 + y, 44, W - 120);
  const l = lineasGoleadores(m, modo), max = 10, col = l.length > 5 ? 2 : 1;
  l.slice(0, max).forEach((t, i) => texto(t, col === 1 ? W / 2 : i % 2 ? 790 : 290, 890 + y + Math.floor(i / col) * 76, 42, col === 1 ? W - 120 : 460, 600));
  if (l.length > max) texto(`y ${l.length - max} más`, W / 2, 1285 + y, 34, W - 120, 600);
}

export function CompartirResumen({ match: m, teamName, teamCrest, teamColors, onClose }) {
  const ref = useRef(null);
  const [modo, setModo] = useState("dorsales");
  const [msg, setMsg] = useState("");
  useEffect(() => { dibujar(ref.current, { m, teamName, teamCrest, teamColors, modo }).catch(() => setMsg("No se pudo dibujar la imagen.")); }, [m, modo, teamName, teamCrest, teamColors]);
  const compartir = () => ref.current.toBlob(async (blob) => {
    if (!blob) { setMsg("No se pudo crear la imagen."); return; }
    const nombre = `${sanitizeFileName(teamName) || "equipo"}_${dateLabelOf(m.date)}_resultado.png`;
    const files = [new File([blob], nombre, { type: "image/png" })];
    if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    downloadBlob(blob, nombre); setMsg("Imagen descargada.");
  }, "image/png");
  return (
    <Overlay onClose={onClose} label="Compartir resumen">
      <div style={{ ...modalCard, maxWidth: 420, maxHeight: "92vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()} className="fadein">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}><div className="display" style={{ fontSize: 17, fontWeight: 600 }}>Compartir resumen</div><button onClick={onClose} style={iconBtnSm} aria-label="Cerrar"><X size={16} /></button></div>
        <canvas ref={ref} role="img" aria-label={`${teamName} ${m.teamGoals ?? 0}, ${m.rivalName || "Rival"} ${m.rivalScore ?? 0}`} style={{ width: "100%", maxHeight: "52vh", objectFit: "contain", borderRadius: 10, display: "block", marginBottom: 10 }} />
        <Segmented label="Goleadores" value={modo} onChange={setModo} options={[{ value: "dorsales", label: "Dorsales" }, { value: "no", label: "Sin goleadores" }, { value: "nombres", label: "Nombres" }]} />
        {modo === "nombres" && <div style={{ fontSize: 12, color: T.warning, margin: "8px 0 0" }}>Saldrán los nombres. Si son menores, comprueba que tienes permiso para publicarlos.</div>}
        <Button variant="primary" icon={Share2} onClick={compartir} style={{ width: "100%", justifyContent: "center", marginTop: 12 }}>Compartir</Button>
        <div role="status" style={{ fontSize: 12, color: T.dim, marginTop: 6 }}>{msg}</div>
      </div>
    </Overlay>
  );
}
