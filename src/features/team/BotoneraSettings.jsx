import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { T } from "../../theme/theme.js";
import { Button, Card, Eyebrow, Segmented } from "../../ui/kit.jsx";
import { MAX_TAG_BUTTONS } from "../../domain/botonera.js";

const input = { background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 9, color: T.text, padding: "8px 10px", fontSize: 16, minHeight: 44, boxSizing: "border-box" };
const small = { fontSize: 14, color: T.dim, lineHeight: 1.45 };

export function BotoneraSettings({ team, onChange }) {
  const botonera = (team.config && team.config.botonera) || { on: false, buttons: [] };
  const [name, setName] = useState("");
  const save = (patch) => onChange({ ...team.config, botonera: { ...botonera, ...patch } });
  const edit = (i, patch) => save({ buttons: botonera.buttons.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const move = (i, d) => { const b = [...botonera.buttons]; [b[i], b[i + d]] = [b[i + d], b[i]]; save({ buttons: b }); };
  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    save({ on: true, buttons: [...botonera.buttons, { name, mode: "tap", pre: 10, post: 3 }] });
    setName("");
  };
  return (
    <Card>
      <Eyebrow>Botonera propia (opcional)</Eyebrow>
      <p style={small}>Tus botones debajo del partido en directo. Se guardan con el partido y, al exportarlo, se pueden importar como cortes de vídeo.</p>
      <label style={{ ...small, display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
        <input type="checkbox" checked={botonera.on} onChange={(e) => save({ on: e.target.checked })} /> Mostrar en el partido en directo
      </label>
      {botonera.buttons.map((b, i) => (
        <div key={b.name} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "6px 0", borderTop: `1px solid ${T.line}` }}>
          <Button size="sm" variant="ghost" icon={ArrowUp} aria-label={`Subir ${b.name}, posición ${i + 1} de ${botonera.buttons.length}`} disabled={i === 0} onClick={() => move(i, -1)} />
          <Button size="sm" variant="ghost" icon={ArrowDown} aria-label={`Bajar ${b.name}, posición ${i + 1} de ${botonera.buttons.length}`} disabled={i === botonera.buttons.length - 1} onClick={() => move(i, 1)} />
          <strong style={{ fontSize: 15, minWidth: 110 }}>{b.name}</strong>
          <Segmented label={`Modo de ${b.name}`} value={b.mode} onChange={(mode) => edit(i, { mode })}
            options={[{ value: "tap", label: "Un toque" }, { value: "manual", label: "Manual" }]} />
          {b.mode !== "manual" && [["pre", "antes"], ["post", "después"]].map(([k, label]) => (
            <label key={k} style={small}>Segundos {label} <input style={{ ...input, width: 68 }} type="number" min={0} max={60} value={b[k]} onChange={(e) => edit(i, { [k]: e.target.value })} /></label>
          ))}
          <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Borrar ${b.name}`} onClick={() => save({ buttons: botonera.buttons.filter((_, j) => j !== i) })} />
        </div>
      ))}
      {botonera.buttons.length < MAX_TAG_BUTTONS && (
        <form onSubmit={add} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...input, flex: 1 }} value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Nombre del botón (p. ej. Salida de presión)" aria-label="Nombre del nuevo botón" />
          <Button type="submit" size="sm" icon={Plus}>Añadir</Button>
        </form>
      )}
    </Card>
  );
}
