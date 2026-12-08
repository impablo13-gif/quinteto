import { useMemo } from "react";
import { T } from "../../theme/theme.js";
import { fmtMetric, keyFacts } from "../../domain/insights.js";
import { GLOSARIO, contextoInforme, contextoMetricas, crucePlayerFase, fiabilidad, golesTrasGol, rendimientoPorMarcador } from "../../informeAvanzado.js";
import { ConsultaIA } from "../history/ConsultaIA.jsx";

const th = { textAlign: "right", padding: "4px 6px", fontSize: 10, color: T.dim, fontWeight: 700 };
const td = { textAlign: "right", padding: "5px 6px", fontSize: 12, fontVariantNumeric: "tabular-nums" };
const card = { background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, marginBottom: 12, color: T.text };
const h = { fontSize: 12, fontWeight: 700, marginBottom: 6 };
const note = { fontSize: 11, color: T.dim, marginTop: 6 };
const mins = (s) => `${Math.round(s / 60)}'`;
const per = (v) => (v === null ? "—" : String(Math.round(v * 10) / 10).replace(".", ","));

/* Contexto, cruces, fiabilidad, glosario y preguntas a la IA sobre un partido. */
export function AnalisisAmpliado({ match, historial = [] }) {
  const ctx = useMemo(() => contextoMetricas(match, historial), [match, historial]);
  const marcador = useMemo(() => rendimientoPorMarcador(match), [match]);
  const tras = useMemo(() => golesTrasGol(match), [match]);
  const cruce = useMemo(() => crucePlayerFase([match]).slice(0, 8), [match]);
  const fiab = useMemo(() => fiabilidad(match), [match]);
  const hechos = useMemo(() => keyFacts(match, historial, 3), [match, historial]);
  const contexto = useMemo(() => contextoInforme(match, historial), [match, historial]);
  const n = ctx[0] ? ctx[0].n : 0;
  const color = (c) => (c.good === null ? T.dim : c.good ? T.positive : T.negative);

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", padding: 14 }}>
      {hechos.length > 0 && (
        <section style={card} aria-label="Lo más destacado">
          <div style={h}>Lo más destacado</div>
          {hechos.map((f, i) => <div key={i} style={{ fontSize: 12, padding: "2px 0" }}>{typeof f === "string" ? f : f.text}</div>)}
        </section>
      )}

      <section style={card} aria-label="Cada cifra con su referencia">
        <div style={h}>Cada cifra frente a la media de tus otros partidos</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={{ ...th, textAlign: "left" }}>Métrica</th><th style={th}>Este partido</th><th style={th}>Media ({n})</th><th style={th}>Frente a la media</th></tr></thead>
            <tbody>{ctx.map((c) => (
              <tr key={c.key} style={{ borderTop: `1px solid ${T.line}` }}>
                <td style={{ ...td, textAlign: "left" }} title={GLOSARIO[c.key]}>{c.label}</td>
                <td style={td}>{fmtMetric(c.key, c.value)}</td>
                <td style={td}>{c.avg === null ? "—" : fmtMetric(c.key, c.avg)}</td>
                <td style={{ ...td, color: color(c) }}>{c.avg === null ? "—" : c.dir === "igual" ? "igual" : c.dir === "sube" ? "por encima" : "por debajo"}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <div style={note}>{n === 0 ? "No hay otros partidos con los que comparar." : n < 5 ? `Solo ${n} partido${n === 1 ? "" : "s"} de referencia: la media es orientativa.` : `Media de ${n} partidos.`} Verde = mejor que la media; rojo = peor. Pasa el cursor sobre una métrica para ver su definición.</div>
      </section>

      <section style={card} aria-label="Según el marcador">
        <div style={h}>Cómo jugamos según el marcador</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ ...th, textAlign: "left" }}>Estado</th><th style={th}>Tiempo</th><th style={th}>GF</th><th style={th}>GC</th><th style={th}>GF/40'</th><th style={th}>GC/40'</th></tr></thead>
          <tbody>{marcador.rows.map((r) => (
            <tr key={r.estado} style={{ borderTop: `1px solid ${T.line}` }}><td style={{ ...td, textAlign: "left" }}>{r.estado}</td><td style={td}>{mins(r.seconds)}</td><td style={td}>{r.gf}</td><td style={td}>{r.ga}</td><td style={td}>{per(r.gfPer40)}</td><td style={td}>{per(r.gaPer40)}</td></tr>))}</tbody>
        </table>
        <div style={note}>El ritmo por 40' solo se calcula con 5 minutos o más en ese estado.{marcador.sinTiempo ? ` ${marcador.sinTiempo} gol(es) sin minuto no cuentan aquí.` : ""}</div>
        <div style={{ fontSize: 12, marginTop: 8 }}>
          Tras marcar ({tras.tras_marcar.total}): encajamos en {tras.ventanaSeg / 60} min {tras.tras_marcar.encajamos} {tras.tras_marcar.encajamos === 1 ? "vez" : "veces"}.
          {" "}Tras encajar ({tras.tras_encajar.total}): respondemos {tras.tras_encajar.respondemos} y encajamos otro {tras.tras_encajar.encajamos_otro}.
        </div>
      </section>

      {cruce.length > 0 && (
        <section style={card} aria-label="Goles y asistencias por fase">
          <div style={h}>Goles (G) y asistencias (A) por fase de gol</div>
          {cruce.map((p) => (
            <div key={`${p.number}|${p.name}`} style={{ fontSize: 12, padding: "3px 0", borderTop: `1px solid ${T.line}` }}>
              <b>{p.number !== null ? `${p.number} ` : ""}{p.name}</b>: {Object.entries(p.fases).map(([f, v]) => `${f} ${v.goles}G ${v.asistencias}A`).join(" · ")}
            </div>))}
        </section>
      )}

      <section style={card} aria-label="Fiabilidad de los datos">
        <div style={h}>Fiabilidad de los datos: {fiab.nivel}</div>
        {fiab.avisos.length ? fiab.avisos.map((a, i) => <div key={i} style={{ fontSize: 12, padding: "2px 0" }}>{a}</div>) : <div style={{ fontSize: 12 }}>No se detectan huecos en los datos de este partido.</div>}
        <div style={note}>Comparar con partidos con menos datos (sin rotaciones, zonas o minutos) puede dar medias engañosas.</div>
      </section>

      <details style={card}>
        <summary style={{ ...h, cursor: "pointer", marginBottom: 0 }}>Qué significa cada métrica</summary>
        {ctx.map((c) => <div key={c.key} style={{ fontSize: 12, padding: "3px 0" }}><b>{c.label}:</b> {GLOSARIO[c.key]}</div>)}
      </details>

      <ConsultaIA matches={[match]} contexto={contexto} titulo="Preguntar a la IA sobre este informe" />
    </div>
  );
}
