/* Opciones del partido en directo del equipo (viajan en la copia). */
import { T } from "../../theme/theme.js";
import { Card, Eyebrow } from "../../ui/kit.jsx";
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
  return (
    <Card style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
      <Eyebrow>Partido en directo (opcional)</Eyebrow>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
        {numero("relojAnotando", "Aviso: reloj parado y anotando", "Segundos; 0 = apagado")}
        {numero("relojParado", "Aviso: reloj parado en juego", "Segundos; 0 = apagado")}
      </div>
    </Card>
  );
}
