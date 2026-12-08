import { useMemo, useState } from "react";
import { REPORT as R } from "../../brand/tokens.js";
import { fmtClock } from "../../domain/match.js";
import { filtrarPartido, filasJugadores, partesDe, compararJugadores, serieBarras, quintetosPartido, PLAYER_COLS as INFORME_COLS } from "../../informeFiltros.js";
import { resumenPartesHtml, halfName } from "../../resumenPartes.js";
import { QUINTET_LOW_SAMPLE } from "../../analisis.js";

/* Informe interactivo: los mismos datos del informe, con filtros de parte y
   jugador. Todo el cálculo está en informeFiltros.js / resumenPartes.js; aquí
   solo se pinta. El PDF/impresión siguen siendo el informe estático. */
export function InformeInteractivo({ match }) {
  const [half, setHalf] = useState("all");
  const [playerId, setPlayerId] = useState(null);
  const [por40, setPor40] = useState(false);
  const [cmp, setCmp] = useState(null); // null = fuera de comparar; si no, hasta 2 claves
  const [graf, setGraf] = useState("goals");
  const [quinteto, setQuinteto] = useState(null);
  const partes = partesDe(match);
  const filtrado = useMemo(() => filtrarPartido(match, { half, playerId, quinteto }), [match, half, playerId, quinteto]);
  const quintetos = useMemo(() => quintetosPartido(match, half), [match, half]);
  const qSel = quinteto === null ? null : quintetos.find((q) => q.key === quinteto);
  const filas = useMemo(() => filasJugadores(match, half), [match, half]);
  const comp = cmp && cmp.length === 2 ? compararJugadores(filas, cmp[0], cmp[1]) : null;
  const sel = playerId === null ? null : filas.find((f) => f.key === playerId);
  const chip = (activo) => ({ border: "1px solid " + (activo ? R.accent : R.faint), background: activo ? R.accent : R.onDark, color: activo ? R.onDark : R.ink, borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" });
  const th = { padding: "6px 6px", fontSize: 10, textAlign: "right", background: R.ink, color: R.onDark, position: "sticky", top: 0 };
  const td = { padding: "5px 6px", fontSize: 12, textAlign: "right", borderBottom: "1px solid " + R.line };
  const hayFiltro = half !== "all" || playerId !== null || quinteto !== null;
  const goles = filtrado.goalEvents || [];
  return (
    <div style={{ fontFamily: "Arial, Helvetica, sans-serif", color: R.ink, padding: 16, maxWidth: 900, margin: "0 auto", background: R.onDark }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: R.muted, textTransform: "uppercase" }}>Periodo</span>
        <button style={chip(half === "all")} onClick={() => setHalf("all")}>Partido completo</button>
        {partes.map((h) => <button key={h} style={chip(half === h)} onClick={() => setHalf(h)}>{halfName(h)}</button>)}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 14, minHeight: 30 }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: R.muted, textTransform: "uppercase" }}>Filtros activos</span>
        {!hayFiltro && <span style={{ fontSize: 12, color: R.muted }}>ninguno: se ve todo el partido</span>}
        {half !== "all" && <span style={chip(true)}>{halfName(half)}</span>}
        {sel && <span style={chip(true)}>#{sel.number} {sel.name}</span>}
        {quinteto !== null && <span style={chip(true)}>Quinteto: {qSel ? qSel.players.map((p) => p.number || p.name).join("-") : "sin goles en este periodo"}</span>}
        {hayFiltro && <button style={chip(false)} onClick={() => { setHalf("all"); setPlayerId(null); setQuinteto(null); }}>Restablecer</button>}
      </div>

      {quinteto === null ? <div dangerouslySetInnerHTML={{ __html: resumenPartesHtml(filtrado) }} /> : <div style={{ fontSize: 12, color: R.muted }}>Con un quinteto elegido solo se filtran los goles: no hay minutos ni estadísticas por quinteto.</div>}
      {sel && <div style={{ fontSize: 11, color: R.muted, marginTop: 6 }}>Con un jugador seleccionado, los goles incluyen aquellos con él en pista o participando: es presencia, no causalidad.</div>}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "26px 0 8px" }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, color: R.accent, textTransform: "uppercase" }}>Jugadores · toca una fila para filtrar</div>
        <span style={{ display: "flex", gap: 6 }}>
          <button style={chip(!!cmp)} onClick={() => { setCmp(cmp ? null : []); setPlayerId(null); }}>Comparar</button>
          <button style={chip(por40)} onClick={() => setPor40((v) => !v)}>{por40 ? "Por 40'" : "Totales"}</button>
        </span>
      </div>
      {por40 && <div style={{ fontSize: 11, color: R.muted, marginBottom: 6 }}>Tasa por 40' de juego. No se calcula con menos de 5' jugados.</div>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>
            <th style={{ ...th, textAlign: "left" }}>Jugador</th><th style={th}>Min</th>
            {INFORME_COLS.map(([k, l]) => <th key={k} style={th}>{l}</th>)}
          </tr></thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.key} onClick={() => (cmp ? setCmp(cmp.includes(f.key) ? cmp.filter((k) => k !== f.key) : [...cmp, f.key].slice(-2)) : setPlayerId(playerId === f.key ? null : f.key))}
                style={{ cursor: "pointer", background: (cmp ? cmp.includes(f.key) : playerId === f.key) ? R.negativeBg : "transparent", opacity: !cmp && playerId !== null && playerId !== f.key ? 0.55 : 1 }}>
                <td style={{ ...td, textAlign: "left", fontWeight: 700 }}>#{f.number} {f.name}</td>
                <td style={td}>{Math.floor(f.seconds / 60)}'</td>
                {INFORME_COLS.map(([k]) => <td key={k} style={td}>{por40 ? (f.por40 ? f.por40[k] : "—") : (f.stats[k] || 0)}</td>)}
              </tr>
            ))}
            {!filas.length && <tr><td colSpan={INFORME_COLS.length + 2} style={{ ...td, textAlign: "center", color: R.muted }}>Sin actividad registrada en este periodo.</td></tr>}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: 13.5, fontWeight: 800, color: R.accent, textTransform: "uppercase", margin: "26px 0 8px" }}>Gráfico por jugador</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        {INFORME_COLS.map(([k, l]) => <button key={k} style={chip(graf === k)} onClick={() => setGraf(k)}>{l}</button>)}
      </div>
      {(() => {
        const { items, max } = serieBarras(filas, graf, por40);
        if (!items.length || !max) return <div style={{ fontSize: 12, color: R.muted }}>Sin datos de esta estadística en este periodo{por40 ? " (o con menos de 5' jugados)" : ""}.</div>;
        return items.map((i) => (
          <div key={i.key} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, fontSize: 12 }}>
            <div style={{ width: 130, flexShrink: 0, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.label}</div>
            <div style={{ flex: 1, background: R.track, borderRadius: 4, height: 16 }}>
              <div style={{ width: (i.v / max * 100) + "%", background: R.accent, height: "100%", borderRadius: 4 }} />
            </div>
            <div style={{ width: 36, textAlign: "right" }}>{i.v}</div>
          </div>
        ));
      })()}
      <div style={{ fontSize: 11, color: R.muted, marginTop: 4 }}>Sigue el selector "Totales / Por 40'" y el periodo elegido.</div>

      {cmp && (
        <div style={{ marginTop: 18 }}>
          {!comp ? <div style={{ fontSize: 12, color: R.muted }}>Toca dos jugadores de la tabla para compararlos ({cmp.length}/2).</div> : (
            <table style={{ width: "100%", borderCollapse: "collapse", maxWidth: 480 }}>
              <thead><tr><th style={{ ...th, textAlign: "left" }}> </th><th style={th}>#{comp.a.number} {comp.a.name}</th><th style={th}>#{comp.b.number} {comp.b.name}</th></tr></thead>
              <tbody>{comp.lineas.map((l) => {
                const m = (v, v40) => (por40 && l.k !== "seconds" ? (v40 === null ? "—" : v40) : v);
                const peor = ["turnovers", "fouls", "yellow", "red"].includes(l.k); // en pérdidas, faltas y tarjetas, menos es mejor
                const x = m(l.a, l.a40), y = m(l.b, l.b40), num = typeof x === "number" && typeof y === "number";
                return (<tr key={l.k}><td style={{ ...td, textAlign: "left" }}>{(INFORME_COLS.find(([k]) => k === l.k) || [0, l.l])[1]}</td>
                  <td style={{ ...td, fontWeight: num && (peor ? x < y : x > y) ? 800 : 400 }}>{x}</td><td style={{ ...td, fontWeight: num && (peor ? y < x : y > x) ? 800 : 400 }}>{y}</td></tr>);
              })}</tbody>
            </table>
          )}
          <div style={{ fontSize: 11, color: R.muted, marginTop: 6 }}>Comparar minutos distintos engaña: usa "Por 40'" para igualar. Más no es siempre mejor (pérdidas, faltas).</div>
        </div>
      )}

      <div style={{ fontSize: 13.5, fontWeight: 800, color: R.accent, textTransform: "uppercase", margin: "26px 0 8px" }}>Quintetos · toca uno para filtrar los goles</div>
      {!quintetos.length && <div style={{ fontSize: 12, color: R.muted }}>Sin goles con quinteto registrado en este periodo.</div>}
      {quintetos.map((q) => (
        <div key={q.key} onClick={() => setQuinteto(quinteto === q.key ? null : q.key)}
          style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "6px 8px", marginBottom: 4, borderRadius: 6, cursor: "pointer", border: "1px solid " + (quinteto === q.key ? R.accent : R.line), background: quinteto === q.key ? R.negativeBg : R.onDark }}>
          <span>{q.players.map((p) => "#" + (p.number || "?") + " " + p.name).join(" · ")}</span>
          <b style={{ whiteSpace: "nowrap" }}>{q.favor}–{q.contra}{q.lowSample ? " *" : ""}</b>
        </div>
      ))}
      {quintetos.some((q) => q.lowSample) && <div style={{ fontSize: 11, color: R.muted }}>* Menos de {QUINTET_LOW_SAMPLE} goles: dato anecdótico. Balance de goles a favor–en contra, no de minutos.</div>}

      <div style={{ fontSize: 13.5, fontWeight: 800, color: R.accent, textTransform: "uppercase", margin: "26px 0 8px" }}>Goles ({goles.length})</div>
      {goles.length === 0 && <div style={{ fontSize: 12, color: R.muted }}>Ninguno con estos filtros.</div>}
      {goles.map((ev, i) => (
        <div key={ev.id || i} style={{ fontSize: 12, padding: "5px 8px", marginBottom: 4, borderRadius: 6, background: ev.type === "for" ? R.positiveBg : R.negativeBg }}>
          <b>{halfName(Number(ev.half) || 1)}</b> · {fmtClock(ev.remaining !== undefined ? ev.remaining : ev.seconds)} · {ev.phase || "—"} · {ev.type === "for" ? (ev.authorName || "Autogol del rival") : "Gol del rival"}
        </div>
      ))}
    </div>
  );
}
