import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { T } from "../theme/theme.js";
import { Button, Card, Eyebrow } from "../ui/kit.jsx";
import { makeTag } from "../domain/botonera.js";

export function Botonera({ buttons, tags, clock, onAdd, onUndo }) {
  // botones manuales abiertos: nombre -> lo que había al empezar
  const [open, setOpen] = useState({});
  const press = (b) => {
    if (b.mode !== "manual") return onAdd(makeTag(b, clock()));
    const start = open[b.name];
    if (!start) return setOpen({ ...open, [b.name]: { ...clock(), startedAt: Date.now() } });
    onAdd(makeTag(b, start));
    const { [b.name]: _done, ...rest } = open;
    setOpen(rest);
  };
  const last = tags[tags.length - 1];
  return (
    <Card style={{ marginBottom: 14 }}>
      <Eyebrow>Mi botonera</Eyebrow>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "8px 0" }}>
        {buttons.map((b) => (
          <Button key={b.name} variant={open[b.name] ? "primary" : "secondary"} aria-pressed={b.mode === "manual" ? !!open[b.name] : undefined}
            onClick={() => press(b)} style={{ minHeight: 48 }}>
            {open[b.name] ? `${b.name} · parar` : b.name} ({tags.filter((t) => t.name === b.name).length})
          </Button>
        ))}
      </div>
      {last && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onUndo}>Quitar «{last.name}»</Button>}
    </Card>
  );
}
