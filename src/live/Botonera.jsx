import { useState } from "react";
import { Undo2 } from "lucide-react";
import { makeTag } from "../domain/botonera.js";

/* Botones propios del entrenador. Cada uno enseña su nombre, cuántas veces se
 * ha usado y, si es manual, que está grabando. */
export function Botonera({ buttons, tags, clock, onAdd, onUndo }) {
  // botones manuales abiertos: nombre -> lo que había al empezar
  const [open, setOpen] = useState({});
  const [flash, setFlash] = useState(null);
  const press = (b) => {
    setFlash(b.name); setTimeout(() => setFlash((f) => (f === b.name ? null : f)), 260);
    if (b.mode !== "manual") return onAdd(makeTag(b, clock()));
    const start = open[b.name];
    if (!start) return setOpen({ ...open, [b.name]: { ...clock(), startedAt: Date.now() } });
    onAdd(makeTag(b, start));
    const { [b.name]: _done, ...rest } = open;
    setOpen(rest);
  };
  const last = tags[tags.length - 1];
  return (
    <section className="bo" aria-label="Mi botonera">
      <div className="bo-row">
        {buttons.map((b) => {
          const n = tags.filter((t) => t.name === b.name).length;
          return (
            <button key={b.name} type="button" className={`bo-btn${open[b.name] ? " bo-open" : ""}${flash === b.name ? " bo-flash" : ""}`}
              aria-pressed={b.mode === "manual" ? !!open[b.name] : undefined} onClick={() => press(b)}>
              <span>{b.name}</span>{open[b.name] ? <b>Parar</b> : n > 0 && <b aria-label={`${n} ${n === 1 ? "corte" : "cortes"}`}>{n}</b>}
            </button>
          );
        })}
      </div>
      <button type="button" className="bo-undo" disabled={!last} onClick={onUndo} aria-label={last ? `Quitar el último corte, ${last.name}` : "Sin cortes que quitar"} title={last ? `Quitar «${last.name}»` : undefined}><Undo2 size={18} aria-hidden="true" /></button>
    </section>
  );
}
