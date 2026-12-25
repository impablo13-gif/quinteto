/* Lo que viene de Nexo: traer la convocatoria y consultar el plan de partido. */
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { T } from "../theme/theme.js";
import { REPORT } from "../brand/tokens.js";
import { Button } from "../ui/kit.jsx";
import { campo, small, Ventana } from "./Herramientas.jsx";
import { emparejarNexo, leerConvocatoria } from "../domain/nexo.js";

export function TraerDeNexo({ roster, hayPartido, onEmpezar }) {
  const input = useRef(null);
  const [st, setSt] = useState(null); // { error } | { datos, filas: { idNexo: idQuinteto | "NUEVO" | "INVITADO" | "NO" | "" } }
  const abrir = async (file) => {
    if (!file) return;
    let raw = null;
    try { raw = JSON.parse(await file.text()); } catch (e) { setSt({ error: "El archivo no se puede leer." }); return; }
    const r = leerConvocatoria(raw);
    if (!r.ok) { setSt({ error: r.error }); return; }
    const parejas = emparejarNexo(r.datos.jugadores, roster);
    setSt({ datos: r.datos, parejas, filas: Object.fromEntries(parejas.map((x) => [x.jugador.id, x.segura ? x.id : x.jugador.deOtroEquipo && !x.id ? "INVITADO" : ""])) });
  };
  const cerrar = () => { setSt(null); if (input.current) input.current.value = ""; };
  const elegidos = st && st.filas ? Object.values(st.filas) : [];
  const faltan = elegidos.filter((v) => !v).length;
  const repetido = elegidos.find((v, i) => v && !["NUEVO", "INVITADO", "NO"].includes(v) && elegidos.indexOf(v) !== i);
  const p = st && st.datos && st.datos.partido;
  const hoy = new Date().toLocaleDateString("sv-SE");
  const dorsal = (j, id) => { const q = roster.find((x) => x.id === id); return q && j.dorsal != null && Number(q.number) !== j.dorsal ? ` · pasa del ${q.number} al ${j.dorsal}` : ""; };
  return (
    <>
      <Button size="sm" variant="ghost" icon={FileUp} onClick={() => input.current.click()}>Traer de Nexo</Button>
      <input ref={input} type="file" accept="application/json,.json" aria-label="Convocatoria de Nexo" style={{ display: "none" }} onChange={(e) => abrir(e.target.files[0])} />
      {st && (
        <Ventana titulo="Convocatoria de Nexo" onClose={cerrar} ancho={560}>
          {st.error ? <div role="alert" style={{ color: T.negative, fontSize: 14 }}>{st.error}</div> : (
            <>
              <div style={{ fontSize: 14, marginBottom: 4 }}><strong>{p.rival || "Rival por poner"}</strong>{[p.competicion, p.fecha.split("-").reverse().join("/"), p.hora, p.pabellon].filter(Boolean).map((x) => ` · ${x}`)}</div>
              {p.fecha && p.fecha !== hoy && <div style={{ ...small, color: T.warning }}>Ese partido no es de hoy. Si lo empiezas ahora, se guarda con la fecha de hoy.</div>}
              {hayPartido && <div role="alert" style={{ ...small, color: T.warning }}>Hay un partido a medias: empezar este lo sustituye.</div>}
              <div style={{ ...small, margin: "8px 0" }}>{faltan ? `Di quién es cada uno de los ${faltan} que no están claros. Solo se pregunta la primera vez.` : "Todos los jugadores están claros."}</div>
              {st.parejas.map(({ jugador: j, id, segura }) => (
                <label key={j.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", padding: "6px 0", borderTop: `1px solid ${T.line}`, fontSize: 13 }}>
                  <span>{j.dorsal != null ? `${j.dorsal} · ` : ""}{j.nombre}{j.titular ? " · titular" : ""}{j.capitan ? " · capitán" : ""}{dorsal(j, st.filas[j.id])}</span>
                  <select value={st.filas[j.id]} onChange={(e) => setSt({ ...st, filas: { ...st.filas, [j.id]: e.target.value } })} style={{ ...campo, minWidth: 190, borderColor: st.filas[j.id] ? T.line : T.warning }}>
                    <option value="" disabled>{!segura && id ? `¿Es ${roster.find((x) => x.id === id).name}? Elige` : "Elige…"}</option>
                    {roster.map((q) => <option key={q.id} value={q.id}>{q.number} · {q.name}</option>)}
                    <option value="NUEVO">Añadir a la plantilla</option>
                    <option value="INVITADO">Invitado, solo hoy</option>
                    <option value="NO">No traerlo</option>
                  </select>
                </label>
              ))}
              {repetido && <div role="alert" style={{ ...small, color: T.negative }}>Dos convocados apuntan al mismo jugador: {roster.find((x) => x.id === repetido).name}.</div>}
              <Button variant="primary" disabled={faltan > 0 || !!repetido || elegidos.every((v) => v === "NO")} onClick={() => { onEmpezar(st.datos, st.filas); cerrar(); }} style={{ width: "100%", marginTop: 12 }}>Dejar el partido listo</Button>
            </>
          )}
        </Ventana>
      )}
    </>
  );
}

export const hayPlanNexo = (nexo) => !!nexo && !!(nexo.capitan || (nexo.plan && (nexo.plan.consignas.length || nexo.plan.abp.length || nexo.plan.lanzadores.length || nexo.plan.rival)));

/* Solo lectura y dentro de la página: no tapa el reloj ni toca el partido. */
export function PlanNexo({ nexo, onClose }) {
  const { consignas = [], abp = [], lanzadores = [], rival = "" } = nexo.plan || {};
  const bloque = (titulo, hijos) => <section style={{ minWidth: 0 }}><strong style={{ fontSize: 12, color: T.dim }}>{titulo}</strong>{hijos}</section>;
  return (
    <div role="region" aria-label="Plan de partido" style={{ border: `1.5px solid ${T.line}`, borderRadius: 12, padding: 12, marginBottom: 14, maxHeight: "50vh", overflowY: "auto", fontSize: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}><strong>Plan de partido</strong><Button size="sm" onClick={onClose}>Cerrar plan</Button></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
        {consignas.length > 0 && bloque("Consignas", <ol style={{ margin: "4px 0", paddingLeft: 20, fontSize: 16 }}>{consignas.map((c) => <li key={c}>{c}</li>)}</ol>)}
        {(lanzadores.length > 0 || nexo.capitan) && bloque("Quién", <ul style={{ margin: "4px 0", paddingLeft: 18 }}>{nexo.capitan && <li>Capitán: {nexo.capitan}</li>}{lanzadores.map((l) => <li key={l.accion}>{l.accion}: {l.nombre}</li>)}</ul>)}
        {rival && bloque("El rival", <p style={{ margin: "4px 0", whiteSpace: "pre-line" }}>{rival}</p>)}
        {abp.map((a) => <div key={a.nombre}>{bloque(a.nombre, <>
          {a.dibujo && <img alt={`Dibujo de ${a.nombre}`} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(a.dibujo)}`} style={{ width: "100%", background: REPORT.bg, borderRadius: 6, marginTop: 4 }} />}
          {a.papeles && <p style={{ margin: "4px 0", whiteSpace: "pre-line" }}>{a.papeles}</p>}</>)}</div>)}
      </div>
    </div>
  );
}
