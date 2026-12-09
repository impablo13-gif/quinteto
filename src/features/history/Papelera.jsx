import { useEffect, useState } from "react";
import { T, ghostBtn } from "../../theme/theme.js";
import { storage } from "../../storage.js";
import { listarPapelera, restaurar } from "../../papelera.js";

// `matches` solo sirve para releer la papelera cuando cambia el historial.
export function Papelera({ teamId, matches, onRestored }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let vivo = true;
    listarPapelera(storage, teamId).then((x) => vivo && setItems(x));
    return () => { vivo = false; };
  }, [teamId, matches]);
  if (!items.length) return null;
  return (
    <details style={{ marginTop: 16, fontSize: 13, color: T.dim }}>
      <summary style={{ cursor: "pointer" }}>Papelera ({items.length})</summary>
      {items.map(({ key, match }) => (
        <div key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
          <span>{match.rivalName || "Rival"} · {new Date(match.date).toLocaleDateString("es-ES", { day: "2-digit", month: "long", year: "numeric" })}</span>
          <button style={ghostBtn} onClick={async () => { await restaurar(storage, key); onRestored(); }}>Restaurar</button>
        </div>
      ))}
    </details>
  );
}
