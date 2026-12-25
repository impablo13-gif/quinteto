/* Opciones del partido en directo del equipo (viajan en la copia). */
import { T } from "../../theme/theme.js";
import { Card, Eyebrow } from "../../ui/kit.jsx";
import { Button } from "../../ui/kit.jsx";
import { useAjuste } from "../../lib/ajustes.js";
import { hayVibracion, sonar, vibrar } from "../../lib/senales.js";
import { DIRECTO_LIMITES, opcionesDirecto } from "../../domain/opcionesDirecto.js";

export function DirectoSettings({ team, onChange }) {
  const o = opcionesDirecto(team.config);
  const set = (k, v) => onChange({ ...team.config, directo: { ...o, [k]: v } });
  const numero = (k, label, hint) => (
    <label key={k} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
      <input type="number" inputMode="numeric" min={DIRECTO_LIMITES[k][0]} max={DIRECTO_LIMITES[k][1]} defaultValue={o[k]} onBlur={(e) => { if (e.target.value !== "") set(k, e.target.value); }}
        style={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 9, color: T.text, padding: "8px 10px", fontSize: 13, minHeight: 36, width: "100%", boxSizing: "border-box" }} />
      <span style={{ fontSize: 11, color: T.dim }}>{hint}</span>
    </label>
  );
  const casilla = (label, checked, onChange) => <label key={label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, minHeight: 36 }}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
  const [vibra, setVibra] = useAjuste("vibrar", true);
  const [sonido, setSonido] = useAjuste("sonido", false);
  const [barra, setBarra] = useAjuste("barra", "abajo");
  return (
    <Card style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
      <Eyebrow>Partido en directo (opcional)</Eyebrow>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
        {numero("relojAnotando", "Aviso: reloj parado y anotando", "Segundos; 0 = apagado")}
        {numero("relojParado", "Aviso: reloj parado en juego", "Segundos; 0 = apagado")}
        {numero("faltasPersonales", "Aviso: faltas de un jugador", "Con cuántas avisa; 0 = apagado")}
        {numero("penaltisIniciales", "Penaltis antes de la muerte súbita", "Por equipo, en la tanda")}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 4 }}>
        {casilla("Gol rápido: guardar con el autor y completar luego", o.golRapido, (v) => set("golRapido", v))}
        {casilla("Tocar a uno de pista abre sus acciones (y «Sacar»)", o.jugadorPrimero, (v) => set("jugadorPrimero", v))}
        {casilla("Avisar de quien está en pista con amarilla", o.avisoAmarilla, (v) => set("avisoAmarilla", v))}
        {casilla("Abrir la hoja del descanso al acabar la 1ª parte", o.hojaDescanso, (v) => set("hojaDescanso", v))}
        {casilla("Panel de los últimos 5 minutos", o.panelFinal, (v) => set("panelFinal", v))}
      </div>
      <Eyebrow>En este dispositivo</Eyebrow>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>
        {hayVibracion() && casilla("Vibrar al anotar y al deshacer", vibra, (v) => { setVibra(v); if (v) vibrar("ok"); })}
        {casilla("Sonidos: fin de parte, de tiempo muerto y de inferioridad", sonido, setSonido)}
        <Button size="sm" variant="ghost" onClick={() => sonar("parte", true)}>Probar sonido</Button>
        <label style={{ fontSize: 13 }}>Botones de acción <select value={barra} onChange={(e) => setBarra(e.target.value)} style={{ background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 9, color: T.text, padding: "8px 10px", minHeight: 36, marginLeft: 6 }}><option value="abajo">Abajo</option><option value="izquierda">A la izquierda</option><option value="derecha">A la derecha</option></select></label>
        <span style={{ fontSize: 11, color: T.dim }}>En pantallas estrechas siempre van abajo.</span>
      </div>
    </Card>
  );
}
