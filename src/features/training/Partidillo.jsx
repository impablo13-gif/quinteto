/* Partidillo de entreno (Q39): equipos por petos, marcador, reloj propio y goles. */
import { useEffect, useRef, useState } from "react";
import { T, bigBtn, ghostBtn } from "../../theme/theme.js";
import { storage } from "../../storage.js";
import { fmtClock, fmtMin } from "../../domain/match.js";
import { avance, marca } from "../../domain/reloj.js";
import { PETOS, balance, marcador, nuevoPartidillo, partidilloDraftKey, partidilloKey, sumarTiempo } from "../../domain/partidillos.js";
import { Card, Eyebrow } from "../../ui/kit.jsx";

const color = [T.gk, T.orange, T.text];
const toque = { ...ghostBtn, minHeight: 44 };

export function Partidillo({ teamId, players, showToast, onGuardado }) {
  const [abierto, setAbierto] = useState(false);
  const [p, setP] = useState(null);
  const [peto, setPeto] = useState({}); // id -> 0 | 1 | 2
  const [corre, setCorre] = useState(false);
  const ancla = useRef(null);

  useEffect(() => {
    let vivo = true;
    storage.get(partidilloDraftKey(teamId)).then((r) => { if (vivo && r && r.value) { setP(JSON.parse(r.value)); setAbierto(true); } }).catch(() => {});
    return () => { vivo = false; };
  }, [teamId]);
  useEffect(() => { if (p) storage.set(partidilloDraftKey(teamId), JSON.stringify(p)); }, [p, teamId]);
  useEffect(() => {
    if (!corre) return undefined;
    ancla.current = marca();
    const id = setInterval(() => {
      const { whole, desde } = avance(ancla.current, marca());
      if (whole > 0) { ancla.current = desde; setP((x) => x && sumarTiempo(x, whole)); }
    }, 500);
    return () => clearInterval(id);
  }, [corre]);

  if (!abierto) return <button onClick={() => setAbierto(true)} style={{ ...toque, marginBottom: 12 }}>Jugar un partidillo</button>;

  if (!p) {
    const grupos = PETOS.map((_, i) => players.filter((j) => peto[j.id] === i).map((j) => ({ id: j.id, name: j.name, number: j.number })));
    const usados = grupos[2].length ? 3 : 2;
    const listo = grupos.slice(0, usados).every((g) => g.length);
    return (
      <Card style={{ display: "grid", gap: 10, marginBottom: 14 }}>
        <Eyebrow>Partidillo · reparte los petos</Eyebrow>
        <div style={{ fontSize: 12, color: T.dim }}>Toca a cada jugador para cambiarle el peto. Con el tercero, uno de los equipos descansa. No cuenta como partido de la temporada.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {players.map((j) => {
            const i = peto[j.id];
            return <button key={j.id} onClick={() => setPeto((v) => ({ ...v, [j.id]: i === undefined ? 0 : i >= 2 ? undefined : i + 1 }))} style={{ ...toque, borderColor: i === undefined ? T.line : color[i], color: i === undefined ? T.dim : T.text }}>{j.number} {j.name}{i === undefined ? "" : ` · ${PETOS[i]}`}</button>;
          })}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button disabled={!listo} onClick={() => setP(nuevoPartidillo(grupos.slice(0, usados)))} style={{ ...bigBtn, background: listo ? T.action : T.surface3, color: listo ? T.ink : T.dim }}>Empezar</button>
          <button onClick={() => setAbierto(false)} style={toque}>Cerrar</button>
        </div>
      </Card>
    );
  }

  const goles = marcador(p);
  const cerrar = async (guardar) => {
    if (!guardar && !window.confirm("¿Descartar este partidillo? No se guardará.")) return;
    setCorre(false);
    if (guardar) {
      const date = new Date().toISOString();
      if (await storage.set(partidilloKey(teamId, date), JSON.stringify({ date, ...p })) === false) { showToast("No se pudo guardar el partidillo"); return; }
      showToast("Partidillo guardado");
      if (onGuardado) onGuardado();
    }
    await storage.del(partidilloDraftKey(teamId));
    setP(null); setPeto({}); setAbierto(false);
  };
  return (
    <Card style={{ display: "grid", gap: 12, marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Eyebrow>Partidillo</Eyebrow>
        <span className="display" style={{ fontSize: 28, fontWeight: 700 }}>{fmtClock(p.segundos)}</span>
        <button onClick={() => setCorre((v) => !v)} style={{ ...bigBtn, background: corre ? T.negative : T.action, color: corre ? T.onTone : T.ink }}>{corre ? "Pausar" : "Iniciar"}</button>
        {p.goles.length > 0 && <button onClick={() => setP({ ...p, goles: p.goles.slice(0, -1) })} style={toque}>Quitar último gol</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
        {p.equipos.map((eq, i) => {
          const juega = p.juegan.includes(i);
          return (
            <div key={eq.nombre} style={{ border: `2px solid ${juega ? color[i] : T.line}`, borderRadius: 12, padding: 10, display: "grid", gap: 6, alignContent: "start" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{eq.nombre}{juega ? "" : " · descansa"}</strong>
                <span className="display" style={{ fontSize: 34, fontWeight: 700 }}>{goles[i]}</span>
              </div>
              {!juega && <button onClick={() => setP({ ...p, juegan: [p.juegan[1], i].sort() })} style={toque}>Entra (sale {p.equipos[p.juegan[0]].nombre})</button>}
              {eq.jugadores.map((j) => (
                <button key={j.id} disabled={!juega} aria-label={`Gol de ${j.name}`} onClick={() => setP({ ...p, goles: [...p.goles, { equipo: i, id: j.id, t: p.segundos }] })} style={{ ...toque, justifyContent: "space-between", opacity: juega ? 1 : 0.5 }}>
                  <span>{j.number} {j.name}</span>
                  <span style={{ color: T.dim, fontSize: 12 }}>{p.goles.filter((g) => g.id === j.id).length || ""}{p.goles.some((g) => g.id === j.id) ? " gol · " : ""}{fmtMin(p.tiempos[j.id] || 0)}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: T.dim }}>Toca a un jugador para apuntarle un gol.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => cerrar(true)} style={{ ...bigBtn, background: T.action, color: T.ink }}>Terminar y guardar</button>
        <button onClick={() => cerrar(false)} style={toque}>Descartar</button>
      </div>
    </Card>
  );
}

export function HistorialPartidillos({ teamId }) {
  const [lista, setLista] = useState([]);
  const cargar = async () => {
    const r = await storage.list(`partidillos:${teamId}:`);
    const l = [];
    for (const k of (r && r.keys) || []) { try { l.push(JSON.parse((await storage.get(k)).value)); } catch (e) { /* uno dañado no tapa los demás */ } }
    setLista(l.sort((a, b) => new Date(b.date) - new Date(a.date)));
  };
  useEffect(() => { cargar(); }, [teamId]);
  if (!lista.length) return null;
  const { jugadores, parejas } = balance(lista);
  const borrar = async (d) => { if (!window.confirm("¿Borrar este partidillo?")) return; await storage.del(partidilloKey(teamId, d)); cargar(); };
  const td = { padding: "4px 6px", borderTop: `1px solid ${T.line}` };
  return (
    <Card style={{ display: "grid", gap: 12, marginTop: 14 }}>
      <Eyebrow>Partidillos de entreno · {lista.length}</Eyebrow>
      {lista.slice(0, 10).map((p) => (
        <div key={p.date} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, flexWrap: "wrap" }}>
          <span style={{ color: T.dim }}>{new Date(p.date).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</span>
          <strong>{p.equipos.map((e, i) => `${e.nombre} ${marcador(p)[i]}`).join(" – ")}</strong>
          <span style={{ color: T.dim }}>{fmtClock(p.segundos)}</span>
          <button onClick={() => borrar(p.date)} style={{ ...ghostBtn, fontSize: 11, padding: "4px 8px", marginLeft: "auto" }}>Borrar</button>
        </div>
      ))}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ color: T.dim, textAlign: "left" }}><th style={{ padding: "4px 6px" }}>Jugador</th><th>Ganados</th><th>Goles</th><th>Minutos</th></tr></thead>
          <tbody>{jugadores.map((j) => <tr key={j.id}><td style={td}>{j.name}</td><td style={td}>{j.ganados} de {j.jugados}</td><td style={td}>{j.goles}</td><td style={td}>{fmtMin(j.segundos)}</td></tr>)}</tbody>
        </table>
      </div>
      {parejas.length > 0 && <div style={{ fontSize: 13 }}><span style={{ color: T.dim }}>Con quién ganan más (juntos 2 veces o más): </span>{parejas.slice(0, 5).map((x) => `${x.a} y ${x.b} (${x.ganados} de ${x.jugados})`).join(" · ")}</div>}
    </Card>
  );
}
