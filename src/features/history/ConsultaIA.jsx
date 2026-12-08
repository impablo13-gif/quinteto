import { useEffect, useMemo, useState } from "react";
import { T, ghostBtn } from "../../theme/theme.js";
import { PROVEEDORES, buildContext, clearConfig, getConfig, preguntarIA, saveConfig } from "../../ia.js";

/* IA libre opcional: clave propia y gratuita del usuario, guardada solo en este dispositivo. */
export function ConsultaIA({ matches, contexto = null, titulo = "Preguntar a una IA (opcional)" }) {
  const [cfg, setCfg] = useState(null); // configuracion guardada
  const [draft, setDraft] = useState({ provider: "gemini", model: PROVEEDORES.gemini.modelo, key: "" });
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");
  const ctx = useMemo(() => JSON.stringify(contexto || buildContext(matches), null, 1), [matches, contexto]);

  useEffect(() => { getConfig().then((c) => { if (c) { setCfg(c); setDraft(c); } }); }, []);

  const save = async () => { await saveConfig(draft); setCfg(draft); };
  const remove = async () => { await clearConfig(); setCfg(null); setDraft({ provider: "gemini", model: PROVEEDORES.gemini.modelo, key: "" }); setRes(null); };
  const ask = async (e) => {
    e.preventDefault();
    setBusy(true); setError(""); setRes(null);
    try { setRes(await preguntarIA(q, matches, cfg, fetch, contexto)); } catch (err) { setError(err.message || "Error"); }
    setBusy(false);
  };
  const input = { padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.line}`, background: T.bg, color: T.text, fontSize: 13, minWidth: 0 };

  return (
    <section aria-label="IA libre" style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{titulo}</div>
      <div style={{ fontSize: 11, color: T.dim, marginBottom: 8 }}>
        Usa tu propia clave de un plan gratuito. Se guarda solo en este dispositivo y no entra en copias ni en la nube. Se envían únicamente cifras agregadas (medias y métricas; en el informe, los datos de este partido con los jugadores solo por dorsal), sin nombres de jugadores ni de rivales. El plan gratuito tiene límites y condiciones del proveedor que debes revisar tú.
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        <select aria-label="Proveedor" value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value, model: PROVEEDORES[e.target.value].modelo })} style={input}>
          {Object.entries(PROVEEDORES).map(([k, p]) => <option key={k} value={k}>{p.nombre}</option>)}
        </select>
        <input aria-label="Modelo" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} style={{ ...input, flex: 1 }} />
        <input aria-label="Clave" type="password" autoComplete="off" placeholder="Clave" value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} style={{ ...input, flex: 1 }} />
        <button type="button" onClick={save} disabled={!draft.key || !draft.model} style={ghostBtn}>Guardar</button>
        {cfg && <button type="button" onClick={remove} style={ghostBtn}>Borrar clave</button>}
      </div>

      <details style={{ marginBottom: 8 }}>
        <summary style={{ fontSize: 11, color: T.dim, cursor: "pointer" }}>Ver exactamente qué se envía</summary>
        <pre style={{ fontSize: 10, color: T.dim, whiteSpace: "pre-wrap", maxHeight: 160, overflow: "auto" }}>{ctx}</pre>
      </details>

      <form onSubmit={ask} style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <input aria-label="Pregunta a la IA" value={q} onChange={(e) => setQ(e.target.value)} placeholder={cfg ? "Ej.: ¿en qué hemos mejorado en los últimos partidos?" : "Guarda antes una clave"} disabled={!cfg} style={{ ...input, flex: 1 }} />
        <button type="submit" disabled={!cfg || !q.trim() || busy} style={ghostBtn}>{busy ? "Consultando…" : "Preguntar"}</button>
      </form>

      {error && <div role="alert" style={{ fontSize: 12, color: T.dim }}>{error}</div>}
      {res && (
        <div>
          <div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{res.texto}</div>
          <div style={{ fontSize: 11, color: T.dim, marginTop: 6 }}>
            Texto generado por IA: puede equivocarse; contrástalo con las tablas.
            {res.noVerificadas.length > 0 && ` Cifras que no constan en los datos enviados: ${res.noVerificadas.join(", ")}.`}
          </div>
        </div>
      )}
    </section>
  );
}
