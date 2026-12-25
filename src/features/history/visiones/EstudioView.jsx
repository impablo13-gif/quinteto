/* Análisis › A fondo: preguntas concretas sobre los partidos guardados. La
 * lógica está en domain/estudio.js; aquí solo hay pantalla. */
import { useEffect, useMemo, useState } from "react";
import { FileDown, FileText, Star, Trash2 } from "lucide-react";
import { T } from "../../../theme/theme.js";
import { Button, Segmented } from "../../../ui/kit.jsx";
import { storage } from "../../../storage.js";
import { fmtClock, halfLabel } from "../../../domain/match.js";
import { GOAL_PHASES } from "../../../domain/catalog.js";
import { fmtMetric, metricDef } from "../../../domain/insights.js";
import { competitionsIn, rivalKey, rivalsIn, seasonsIn } from "../../../domain/filters.js";
import { ZONE_LABELS, ZONES_FINE } from "../../../zonas.js";
import { dateLabelOf, downloadTextFile, sanitizeFileName } from "../../../lib/files.js";
import { exportReportToPdf } from "../../../reports/pdf.js";
import { rivalReportHtml } from "../../../reports/hoja.js";
import {
  CONTEXTOS, GRUPOS_LINEA, MIN_CASOS, SERIES, TIPOS, arbitrosDe, buscarSituaciones, compararTemporadas, describir, efectoTiemposMuertos,
  lineaTiempo, minutoDe, parejas, porArbitro, porContexto, porTramo, rivalesParecidos, situacionesCsv,
} from "../../../domain/estudio.js";
import { Empty, MatchPicker, Paper, Section, Table, box, labelStyle, matchLabel, pickMatch, selectStyle } from "./shared.jsx";

const VISTAS = [["linea", "Línea de tiempo"], ["buscar", "Buscar jugadas"], ["tm", "Tiempos muertos"], ["tramos", "Tiempo seguido"], ["parejas", "Parejas"], ["rival", "Próximo rival"], ["temporadas", "Temporadas"], ["contexto", "Contexto"], ["arbitros", "Árbitros"]];
const COLOR = { goalFor: T.positive, goalAgainst: T.negative, shotsOn: T.accent, shotsOff: T.dim, shotsPost: T.warning, rivalShot: T.negative, turnovers: T.negative, recoveries: T.positive, fouls: T.warning, foulsReceived: T.dim, yellow: T.warning, red: T.negative, timeoutFor: T.accent, timeoutAgainst: T.dim };
const dec = (v) => (v === null || v === undefined ? "—" : String(Math.round(v * 100) / 100).replace(".", ","));
const Campo = ({ label, children, w = 150 }) => <label style={{ flex: `1 1 ${w}px`, minWidth: 0 }}><span style={labelStyle}>{label}</span>{children}</label>;
const Sel = ({ value, onChange, options, ...r }) => <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...selectStyle, width: "100%" }} {...r}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
const jugadoresDe = (matches) => {
  const map = new Map();
  [...matches].sort((a, b) => new Date(a.date) - new Date(b.date)).forEach((m) => (m.players || []).forEach((p) => { if (p.id) map.set(String(p.id), [String(p.id), `${p.number} · ${p.name}`]); }));
  return [...map.values()].sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10));
};

function Linea({ matches, onEditGoal, onEditarAcciones }) {
  const [date, setDate] = useState(null);
  const [grupos, setGrupos] = useState(GRUPOS_LINEA.map(([k]) => k));
  const [jugador, setJugador] = useState("");
  const [sel, setSel] = useState(null);
  const m = pickMatch(matches, date);
  const { eventos, sinMinuto } = useMemo(() => lineaTiempo(m), [m]);
  useEffect(() => { setSel(null); }, [m && m.date]);
  const visibles = eventos.filter((e) => grupos.includes(e.grupo) && (!jugador || (e.jugador && String(e.jugador.id) === jugador)));
  const partes = [...new Set([...(m.rotations || []).map((r) => Number(r.half) || 1), ...eventos.map((e) => e.half)])].sort((a, b) => a - b);
  const e = visibles.find((x) => x.id === sel);
  const jug = (m.players || []).filter((p) => p.seconds > 0);
  const filas = jugador ? jug.filter((p) => String(p.id) === jugador) : jug;
  const W = 720, L = 86, RY = 16, ALTO = 66;
  return (
    <Section title="Línea de tiempo del partido" hint="Toca una marca para ver quién estaba en pista. Las barras son el tiempo en pista de cada jugador.">
      <MatchPicker matches={matches} value={m.date} onChange={setDate} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        {GRUPOS_LINEA.map(([k, l]) => <Button key={k} size="sm" variant={grupos.includes(k) ? "primary" : "ghost"} aria-pressed={grupos.includes(k)} onClick={() => setGrupos((g) => (g.includes(k) ? g.filter((x) => x !== k) : [...g, k]))}>{l}</Button>)}
        <Sel aria-label="Jugador" value={jugador} onChange={setJugador} options={[["", "Todos los jugadores"], ...jug.map((p) => [String(p.id), `${p.number} · ${p.name}`])]} />
      </div>
      {partes.map((h) => {
        const evs = visibles.filter((x) => x.half === h);
        const largo = Math.max(1, ...evs.map((x) => x.t + x.remaining), ...(m.rotations || []).filter((r) => (Number(r.half) || 1) === h).map((r) => r.startRemaining));
        const x = (t) => L + (t / largo) * (W - L - 10);
        const alto = ALTO + filas.length * RY + 14;
        // Marcas que caen juntas se apilan para poder tocarlas por separado.
        const pila = [];
        return (
          <div key={h} style={{ overflowX: "auto", marginBottom: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{halfLabel(h)}</div>
            <svg viewBox={`0 0 ${W} ${alto}`} style={{ width: "100%", minWidth: 560, display: "block" }} role="group" aria-label={`Línea de tiempo, ${halfLabel(h)}`}>
              <line x1={L} x2={W - 10} y1={ALTO - 8} y2={ALTO - 8} stroke={T.line} strokeWidth="2" />
              {Array.from({ length: Math.floor(largo / 300) + 1 }, (_, i) => <text key={i} x={x(i * 300)} y={alto - 2} fontSize="9" fill={T.dim} textAnchor="middle">{i * 5}'</text>)}
              {filas.map((p, i) => (
                <g key={p.id || p.name}>
                  <text x="0" y={ALTO + i * RY + 11} fontSize="10" fill={T.dim}>{`${p.number} ${p.name}`.slice(0, 13)}</text>
                  {(m.rotations || []).filter((r) => (Number(r.half) || 1) === h && String(r.playerId) === String(p.id) && r.startRemaining > r.endRemaining).map((r, j) => <rect key={j} x={x(largo - r.startRemaining)} width={Math.max(1, x(largo - r.endRemaining) - x(largo - r.startRemaining))} y={ALTO + i * RY + 3} height="9" rx="2" fill={T.accent} opacity={e && !e.quinteto.some((q) => String(q.id) === String(p.id)) ? 0.25 : 0.7} />)}
                </g>
              ))}
              {evs.map((ev) => {
                const cx = x(ev.t), nivel = pila.filter((v) => Math.abs(v - cx) < 13).length % 4;
                pila.push(cx);
                const tocar = () => setSel(ev.id === sel ? null : ev.id);
                return (
                  <g key={ev.id} role="button" tabIndex={0} aria-label={`${minutoDe(ev)}: ${describir(ev)}`} onClick={tocar} onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); tocar(); } }} style={{ cursor: "pointer" }}>
                    <circle cx={cx} cy={ALTO - 8 - nivel * 14} r="11" fill="transparent" />
                    {ev.grupo === "tm" ? <rect x={cx - 2} y={ALTO - 22} width="4" height="22" fill={COLOR[ev.kind]} /> : <circle cx={cx} cy={ALTO - 8 - nivel * 14} r={ev.grupo === "goles" ? 7 : 5} fill={COLOR[ev.kind]} stroke={ev.id === sel ? T.white : T.surface} strokeWidth="2" />}
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
      {e ? (
        <div role="status" style={{ ...box, marginBottom: 0, background: T.surface2 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{minutoDe(e)} · {describir(e)}</div>
          <div style={{ fontSize: 12.5, color: T.dim, margin: "4px 0 8px" }}>Marcador antes: {e.marcador.join("-")} · En pista: {e.quinteto.length ? e.quinteto.map((q) => `${q.number ?? ""} ${q.name}`.trim()).join(", ") : "no quedó guardado"}</div>
          {e.ref && (e.ref.lista === "goalEvents" ? <Button size="sm" onClick={() => onEditGoal(m, e.ref.ev)}>Editar gol</Button> : <Button size="sm" onClick={onEditarAcciones}>Corregir en Anotador</Button>)}
        </div>
      ) : <Empty>{visibles.length ? "Verde: a favor. Rojo: en contra. Naranja: faltas, tarjetas y palos." : "Nada que mostrar con estos filtros."}</Empty>}
      {sinMinuto > 0 && <Empty>{sinMinuto} acciones no tienen minuto guardado y no se pueden situar.</Empty>}
    </Section>
  );
}

const VACIO = { tipo: "", fase: "", zona: "", desde: "", hasta: "", marcador: "", rival: "", jugador: "", luego: "", seg: "10" };
function Buscar({ matches, teamId, teamName, onOpenMatch }) {
  const clave = `busquedas:${teamId}`;
  const [f, setF] = useState(VACIO);
  const [favoritas, setFavoritas] = useState([]);
  const [nombre, setNombre] = useState("");
  useEffect(() => {
    let vivo = true;
    setFavoritas([]);
    storage.get(clave).then((r) => { if (vivo && r && r.value) { try { const v = JSON.parse(r.value); if (Array.isArray(v)) setFavoritas(v); } catch (e) {} } });
    return () => { vivo = false; };
  }, [clave]);
  const guardar = (l) => { setFavoritas(l); if (l.length) storage.set(clave, JSON.stringify(l)); else storage.del(clave); };
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const activo = Object.keys(VACIO).some((k) => k !== "seg" && f[k] !== "");
  const lista = useMemo(() => (activo ? buscarSituaciones(matches, { ...f, seguido: f.luego ? { tipo: f.luego, seg: Number(f.seg) || 10 } : null }) : []), [matches, f, activo]);
  const partidos = new Set(lista.map((e) => e.partido.date)).size;
  const tipos = Object.entries(TIPOS);
  const num = (k, l) => <Campo label={l} w={80}><input inputMode="numeric" aria-label={l} value={f[k]} onChange={(e) => set(k)(e.target.value.replace(/\D/g, "").slice(0, 2))} style={{ ...selectStyle, width: "100%", boxSizing: "border-box" }} /></Campo>;
  return (
    <Section title="Buscar jugadas en la temporada" hint="Combina filtros. «Seguido de» busca lo que pasa después, en la misma parte.">
      {favoritas.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{favoritas.map((x, i) => (
        <span key={i} style={{ display: "inline-flex" }}><Button size="sm" variant="ghost" icon={Star} onClick={() => setF({ ...VACIO, ...x.filtros })}>{x.nombre}</Button><Button size="sm" variant="ghost" icon={Trash2} aria-label={`Quitar ${x.nombre}`} onClick={() => guardar(favoritas.filter((_, j) => j !== i))} /></span>))}</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <Campo label="Acción"><Sel value={f.tipo} onChange={set("tipo")} options={[["", "Cualquiera"], ["tiro", "Cualquier tiro nuestro"], ...tipos]} /></Campo>
        <Campo label="Seguido de"><Sel value={f.luego} onChange={set("luego")} options={[["", "Da igual"], ["tiro", "Cualquier tiro nuestro"], ...tipos]} /></Campo>
        {f.luego && num("seg", "En segundos")}
        <Campo label="Fase del gol"><Sel value={f.fase} onChange={set("fase")} options={[["", "Cualquiera"], ...GOAL_PHASES.map((p) => [p.key, p.label])]} /></Campo>
        <Campo label="Zona"><Sel value={f.zona} onChange={set("zona")} options={[["", "Cualquiera"], ...ZONES_FINE.map((z) => [z.key, ZONE_LABELS[z.key]])]} /></Campo>
        {num("desde", "Desde el min")}{num("hasta", "Hasta el min")}
        <Campo label="Marcador"><Sel value={f.marcador} onChange={set("marcador")} options={[["", "Cualquiera"], ["ganando", "Ganando"], ["empatando", "Empatando"], ["perdiendo", "Perdiendo"]]} /></Campo>
        <Campo label="Rival"><Sel value={f.rival} onChange={set("rival")} options={[["", "Todos"], ...rivalsIn(matches).map((r) => [r.key, r.label])]} /></Campo>
        <Campo label="Jugador"><Sel value={f.jugador} onChange={set("jugador")} options={[["", "Todos"], ...jugadoresDe(matches)]} /></Campo>
      </div>
      {!activo ? <Empty>Elige al menos un filtro.</Empty> : <>
        <div role="status" style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>{lista.length} {lista.length === 1 ? "caso" : "casos"} en {partidos} de {matches.length} partidos</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          <Button size="sm" icon={FileDown} disabled={!lista.length} onClick={() => downloadTextFile(situacionesCsv(lista), `${sanitizeFileName(teamName) || "equipo"}_jugadas_${dateLabelOf(new Date())}.csv`, "text/csv;charset=utf-8")}>CSV</Button>
          <input aria-label="Nombre para guardar la búsqueda" placeholder="Nombre de la búsqueda" value={nombre} onChange={(e) => setNombre(e.target.value)} style={{ ...selectStyle, flex: "0 1 200px" }} />
          <Button size="sm" variant="ghost" icon={Star} disabled={!nombre.trim()} onClick={() => { guardar([...favoritas, { nombre: nombre.trim(), filtros: f }]); setNombre(""); }}>Guardar búsqueda</Button>
          <Button size="sm" variant="ghost" onClick={() => setF(VACIO)}>Limpiar</Button>
        </div>
        {lista.length > 0 && <div style={{ maxHeight: 420, overflowY: "auto" }}><Table minWidth={520} head={["Partido", "Minuto", "Jugada", "Marcador", ""]} rows={lista.slice(0, 200).map((e, i) => [matchLabel(e.partido), minutoDe(e), describir(e) + (e.despues ? ` → ${TIPOS[e.despues.kind]} (+${Math.round(e.despues.t - e.t)} s)` : ""), e.marcador.join("-"), <Button key={i} size="sm" variant="ghost" onClick={() => onOpenMatch(e.partido.date)}>Ver</Button>])} /></div>}
        {lista.length > 200 && <Empty>Se ven los 200 primeros; el CSV los lleva todos.</Empty>}
      </>}
    </Section>
  );
}

function TiemposMuertos({ matches }) {
  const r = useMemo(() => efectoTiemposMuertos(matches), [matches]);
  const campos = [["gf", "Goles nuestros"], ["ga", "Goles del rival"], ["tiros", "Tiros nuestros"], ["tirosRival", "Tiros del rival"], ["perdidas", "Pérdidas nuestras"]];
  const bloque = (titulo, d, lado) => (
    <Section title={`${titulo}: ${d.n} ${d.n === 1 ? "caso" : "casos"}`}>
      {!d.n ? <Empty>Ninguno anotado.</Empty> : d.n < MIN_CASOS ? <><Empty>Hay menos de {MIN_CASOS}: se listan sin sumar.</Empty><Table head={["Partido", "Minuto", "Goles 3' antes", "Goles 3' después"]} rows={r.casos.filter((c) => c.lado === lado).map((c) => [matchLabel(c.partido), minutoDe(c.tm), `${c.antes.gf}-${c.antes.ga}`, `${c.despues.gf}-${c.despues.ga}`])} /></>
        : <Table head={["En total", "3 min antes", "3 min después"]} rows={[...campos.map(([k, l]) => [l, d.antes[k], d.despues[k]]), ["Minutos contados", dec(d.antes.segundos / 60), dec(d.despues.segundos / 60)]]} />}
    </Section>
  );
  return <>{bloque("Tiempos muertos nuestros", r.propios, "for")}{bloque("Tiempos muertos del rival", r.rivales, "against")}<Empty>Describe lo que pasó antes y después; no demuestra que fuera por el tiempo muerto. Cerca del inicio o del final de la parte se cuentan menos minutos.</Empty></>;
}

function Tramos({ matches }) {
  const [jugador, setJugador] = useState("");
  const f = useMemo(() => porTramo(matches, jugador || null), [matches, jugador]);
  return (
    <Section title="Según el tiempo seguido en pista" hint="Cada vez que un jugador entra, cuenta desde cero. Acciones por minuto en pista.">
      <div style={{ maxWidth: 280, marginBottom: 10 }}><Sel aria-label="Jugador" value={jugador} onChange={setJugador} options={[["", "Todo el equipo"], ...jugadoresDe(matches)]} /></div>
      <Table head={["Seguido en pista", "Minutos", "Pérdidas/min", "Recup./min", "Tiros/min"]} rows={f.map((x) => [x.label, dec(x.segundos / 60), ...(x.porMinuto ? [dec(x.porMinuto.turnovers), dec(x.porMinuto.recoveries), dec(x.porMinuto.tiros)] : [`pocos min (${x.turnovers})`, `(${x.recoveries})`, `(${x.tiros})`])])} />
      <Empty>Con menos de 10 minutos en un tramo no se calcula la media: se ve el total entre paréntesis. No mide el cansancio: también influyen el marcador, el rival y quién juega más.</Empty>
    </Section>
  );
}

function Parejas({ matches }) {
  const [min, setMin] = useState(20);
  const [orden, setOrden] = useState("tiempo");
  const todas = useMemo(() => parejas(matches), [matches]);
  const l = todas.filter((p) => p.segundos >= min * 60).sort((a, b) => (orden === "tiempo" ? b.segundos - a.segundos : orden === "mejor" ? b.balance - a.balance : a.balance - b.balance) || b.segundos - a.segundos);
  const gente = [...new Map(l.flatMap((p) => [[p.a.key, p.a], [p.b.key, p.b]])).values()].sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999));
  const por = new Map(l.flatMap((p) => [[`${p.a.key}|${p.b.key}`, p], [`${p.b.key}|${p.a.key}`, p]]));
  const signo = (v) => (v > 0 ? `+${v}` : String(v));
  return (
    <Section title="Parejas en pista" hint="Minutos juntos y diferencia de goles con los dos en pista.">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <Campo label="Mínimo juntos"><Sel value={String(min)} onChange={(v) => setMin(Number(v))} options={[5, 10, 20, 40, 80].map((x) => [String(x), `${x} minutos`])} /></Campo>
        <Campo label="Ordenar por"><Sel value={orden} onChange={setOrden} options={[["tiempo", "Más tiempo juntos"], ["mejor", "Mejor balance"], ["peor", "Peor balance"]]} /></Campo>
      </div>
      {!l.length ? <Empty>Ninguna pareja llega a {min} minutos juntos.</Empty> : <>
        <div style={{ overflowX: "auto", marginBottom: 12 }}><table style={{ borderCollapse: "collapse", fontSize: 11.5 }}><thead><tr><th />{gente.map((p) => <th key={p.key} title={p.name} style={{ padding: 4, color: T.dim }}>{p.number}</th>)}</tr></thead>
          <tbody>{gente.map((a) => <tr key={a.key}><th style={{ textAlign: "left", padding: "4px 8px 4px 0", color: T.dim, whiteSpace: "nowrap" }}>{a.number} {a.name}</th>{gente.map((b) => { const p = por.get(`${a.key}|${b.key}`); return <td key={b.key} title={p ? `${a.name} y ${b.name}: ${fmtClock(p.segundos)} juntos` : undefined} style={{ width: 34, height: 30, textAlign: "center", border: `1px solid ${T.line}`, fontWeight: 700, color: !p ? T.dim : p.balance > 0 ? T.positive : p.balance < 0 ? T.negative : T.text }}>{a.key === b.key ? "" : p ? signo(p.balance) : "·"}</td>; })}</tr>)}</tbody></table></div>
        <Table head={["Pareja", "Juntos", "A favor", "En contra", "Balance"]} rows={l.slice(0, 40).map((p) => [`${p.a.number} ${p.a.name} + ${p.b.number} ${p.b.name}`, fmtClock(p.segundos), p.favor, p.contra, signo(p.balance)])} />
      </>}
      <Empty>Con pocos minutos, uno o dos goles cambian el balance: úsalo como pista, no como nota.</Empty>
    </Section>
  );
}

function Rival({ matches, teamName, teamColors, onUpdateMatch }) {
  const rivales = rivalsIn(matches).filter((r) => r.key !== "rival");
  const [elegido, setKey] = useState("");
  const [msg, setMsg] = useState("");
  const [ignorados, setIgnorados] = useState([]);
  const r = rivales.find((x) => x.key === elegido) || rivales[0];
  const parecidos = rivalesParecidos(matches).filter(([a, b]) => !ignorados.includes(`${a.key}|${b.key}`));
  const html = useMemo(() => (r ? rivalReportHtml({ matches: matches.filter((m) => rivalKey(m.rivalName) === r.key), rivalLabel: r.label, teamName, teamColors }) : ""), [matches, r && r.key, teamName, teamColors]);
  if (!r) return <Section title="Próximo rival"><Empty>No hay partidos con el nombre del rival puesto.</Empty></Section>;
  const juntar = (bueno, otro) => {
    const l = matches.filter((m) => rivalKey(m.rivalName) === otro.key);
    if (window.confirm(`Se cambiará «${otro.label}» por «${bueno.label}» en ${l.length} ${l.length === 1 ? "partido" : "partidos"}. ¿Seguir?`)) onUpdateMatch(l.map((m) => ({ ...m, rivalName: bueno.label })));
  };
  const pdf = async () => { setMsg("Generando…"); try { await exportReportToPdf(html, `${sanitizeFileName(teamName) || "equipo"}_proximo_rival_${sanitizeFileName(r.label)}.pdf`); setMsg(""); } catch (e) { setMsg("No se pudo generar el PDF. Prueba otra vez."); } };
  return (
    <Section title="Próximo rival" hint="Lo que ya sabes de los partidos anteriores contra él. Solo dorsales, nunca nombres.">
      {parecidos.map(([a, b]) => (
        <div key={a.key + b.key} style={{ ...box, background: T.surface2, fontSize: 13 }}>¿«{a.label}» y «{b.label}» son el mismo equipo?
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}><Button size="sm" onClick={() => juntar(a, b)}>Sí, dejar «{a.label}»</Button><Button size="sm" onClick={() => juntar(b, a)}>Sí, dejar «{b.label}»</Button><Button size="sm" variant="ghost" onClick={() => setIgnorados([...ignorados, `${a.key}|${b.key}`])}>No</Button></div>
        </div>))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 10 }}>
        <Campo label="Rival" w={220}><Sel value={r.key} onChange={setKey} options={rivales.map((x) => [x.key, `${x.label} (${x.n})`])} /></Campo>
        <Button variant="primary" icon={FileText} onClick={pdf} disabled={msg === "Generando…"}>PDF</Button><span role="status" style={{ fontSize: 12, color: T.dim }}>{msg}</span>
      </div>
      <Paper html={html} />
    </Section>
  );
}

function Temporadas({ matches }) {
  const ts = seasonsIn(matches), cs = competitionsIn(matches);
  const [a, setA] = useState(ts[0]);
  const [b, setB] = useState(ts[1] || "");
  const [comp, setComp] = useState("");
  const [serie, setSerie] = useState("puntos");
  if (ts.length < 2) return <Section title="Comparar temporadas"><Empty>Hacen falta partidos de dos temporadas. Si las tienes, quita el filtro de temporada de arriba.</Empty></Section>;
  const c = compararTemporadas(matches, a, b, comp || null);
  const A = c.a.slice(0, c.jornadas), B = c.b.slice(0, c.jornadas), fin = c.jornadas - 1;
  const todo = [...A, ...B].map((x) => x[serie] || 0), max = Math.max(serie === "efficiency" ? 0.1 : 1, ...todo);
  const pts = (l) => l.map((x, i) => `${40 + (c.jornadas > 1 ? i / fin : 0) * 540},${170 - ((x[serie] || 0) / max) * 150}`).join(" ");
  return (
    <Section title="Comparar temporadas" hint={`A igual número de jornadas: ${c.jornadas} (${a}: ${c.a.length}, ${b}: ${c.b.length}).`}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <Campo label="Temporada"><Sel value={a} onChange={setA} options={ts.map((t) => [t, t])} /></Campo><Campo label="Con"><Sel value={b} onChange={setB} options={ts.map((t) => [t, t])} /></Campo>
        <Campo label="Competición"><Sel value={comp} onChange={setComp} options={[["", "Todas"], ...cs.map((x) => [x, x])]} /></Campo><Campo label="Dato"><Sel value={serie} onChange={setSerie} options={SERIES} /></Campo>
      </div>
      {!c.jornadas ? <Empty>Una de las dos no tiene partidos con estos filtros.</Empty> : <>
        <svg viewBox="0 0 600 190" role="img" aria-label={`${SERIES.find(([k]) => k === serie)[1]} jornada a jornada`} style={{ width: "100%", maxWidth: 700 }}>
          <line x1="40" x2="580" y1="170" y2="170" stroke={T.line} /><text x="34" y="24" fontSize="11" textAnchor="end" fill={T.dim}>{fmtMetric(serie, max)}</text><text x="34" y="174" fontSize="11" textAnchor="end" fill={T.dim}>0</text><text x="580" y="186" fontSize="11" textAnchor="end" fill={T.dim}>jornada {c.jornadas}</text>
          <polyline points={pts(B)} fill="none" stroke={T.dim} strokeWidth="2.5" strokeDasharray="6 4" /><polyline points={pts(A)} fill="none" stroke={T.accent} strokeWidth="3" />
          {[[A, T.accent], [B, T.dim]].map(([l, col], j) => l.length > 0 && <circle key={j} cx={40 + (c.jornadas > 1 ? 540 : 0)} cy={170 - ((l[fin][serie] || 0) / max) * 150} r="4" fill={col} />)}
        </svg>
        <div style={{ fontSize: 12, marginBottom: 8 }}><span style={{ color: T.accent }}>▬ {a}</span> · <span style={{ color: T.dim }}>╌ {b}</span></div>
        <Table head={[`En la jornada ${c.jornadas}`, a, b]} rows={SERIES.map(([k, l]) => [l, fmtMetric(k, A[fin][k]), fmtMetric(k, B[fin][k])])} />
        {c.sinAcciones.some(Boolean) && <Empty>Partidos sin acciones anotadas: {c.sinAcciones[0]} en {a} y {c.sinAcciones[1]} en {b}. Ahí las pérdidas y los tiros salen más bajos de lo que fueron.</Empty>}
      </>}
    </Section>
  );
}

function Contexto({ matches }) {
  const [tipo, setTipo] = useState("localia");
  const g = porContexto(matches, tipo);
  const col = ["gf", "ga", "finishes", "turnovers", "recoveries", "fouls"];
  return (
    <Section title="¿Cambia según el contexto?" hint="Medias por partido. Casa o fuera se marca al crear el informe del partido.">
      <div style={{ maxWidth: 300, marginBottom: 10 }}><Sel aria-label="Contexto" value={tipo} onChange={setTipo} options={CONTEXTOS} /></div>
      <Table minWidth={620} head={["", "Partidos", "V-E-D", ...col.map((k) => metricDef(k).label)]} rows={g.map((x) => [x.grupo + (x.fiable ? "" : " *"), x.n, `${x.resumen.wins}-${x.resumen.draws}-${x.resumen.losses}`, ...col.map((k) => fmtMetric(k, x.medias[k]))])} />
      {g.some((x) => !x.fiable) && <Empty>* Menos de {MIN_CASOS} partidos: no saques conclusiones.</Empty>}
      {g.filter((x) => x.fiable).length < 2 && <Empty>Todavía no hay dos grupos con {MIN_CASOS} partidos para comparar.</Empty>}
    </Section>
  );
}

function Arbitros({ matches }) {
  const l = porArbitro(matches), sin = matches.filter((m) => !arbitrosDe(m).length).length;
  const media = (v, n) => dec(v / n);
  return (
    <Section title="Árbitros" hint="Solo cuenta hechos: faltas y tarjetas por parte en sus partidos. No sale en los informes ni en los datos que se comparten.">
      {!l.length ? <Empty>Escribe los árbitros al crear el informe de un partido (es opcional).</Empty> : l.map((r) => (
        <div key={r.key} style={{ marginBottom: 14 }}><b style={{ fontSize: 13 }}>{r.nombre} · {r.partidos.length} {r.partidos.length === 1 ? "partido" : "partidos"}</b>
          {r.partidos.length < 3 ? <Empty>{r.partidos.map(matchLabel).join(" · ")}</Empty>
            : <Table head={["Media por partido", "1ª parte", "2ª parte"]} rows={[["Faltas nuestras", "nuestras"], ["Faltas del rival", "rival"], ["Amarillas nuestras", "amarillas"], ["Rojas nuestras", "rojas"]].map(([t, k]) => [t, ...r.partes.map((p) => media(p[k], r.partidos.length))])} />}
        </div>))}
      {sin > 0 && l.length > 0 && <Empty>{sin} partidos no tienen árbitro anotado.</Empty>}
    </Section>
  );
}

export function EstudioView(props) {
  const [v, setV] = useState("linea");
  const V = { linea: Linea, buscar: Buscar, tm: TiemposMuertos, tramos: Tramos, parejas: Parejas, rival: Rival, temporadas: Temporadas, contexto: Contexto, arbitros: Arbitros }[v];
  return <div className="fadein"><div style={{ marginBottom: 12 }}><Segmented label="Qué quieres ver" value={v} onChange={setV} options={VISTAS.map(([value, label]) => ({ value, label }))} /></div><V {...props} /></div>;
}
