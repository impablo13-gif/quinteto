import { useEffect, useState } from "react";
import { T } from "../../theme/theme.js";
import { Button, Card, Eyebrow } from "../../ui/kit.jsx";
import { PROVEEDORES, clearConfig, getConfig, saveConfig } from "../../ia.js";

/* Misma configuracion que usa "Preguntar a una IA": solo en este dispositivo, fuera de copias y nube. */
export function ClaveGemini() {
  const [guardada, setGuardada] = useState(false);
  const [key, setKey] = useState("");
  useEffect(() => { getConfig().then((c) => setGuardada(c?.provider === "gemini" && !!c.key)); }, []);

  const save = async (e) => {
    e.preventDefault();
    await saveConfig({ provider: "gemini", model: PROVEEDORES.gemini.modelo, key: key.trim() });
    setGuardada(true); setKey("");
  };
  const remove = async () => { await clearConfig(); setGuardada(false); };

  return (
    <Card style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Eyebrow>API key de Google Gemini</Eyebrow>
      <div style={{ fontSize: 14, color: T.dim, lineHeight: 1.5 }}>
        {guardada ? "Hay una clave guardada en este dispositivo." : "Pega tu clave para usar la IA."} No entra en copias ni en la nube.{" "}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ color: "inherit" }}>Crear una clave</a>
      </div>
      <form onSubmit={save} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input aria-label="API key de Google Gemini" type="password" autoComplete="off" placeholder="Pegar API key" value={key} onChange={(e) => setKey(e.target.value)}
          style={{ flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.line}`, background: T.bg, color: T.text, fontSize: 14 }} />
        <Button size="sm" variant="primary" type="submit" disabled={!key.trim()}>Guardar</Button>
        {guardada && <Button size="sm" variant="ghost" onClick={remove}>Borrar</Button>}
      </form>
    </Card>
  );
}
