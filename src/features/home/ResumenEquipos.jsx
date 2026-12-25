/* Inicio con varios equipos (Q40): último resultado, balance y acceso directo. */
import { useEffect, useState } from "react";
import { T, ghostBtn } from "../../theme/theme.js";
import { storage } from "../../storage.js";
import { hideUnnamed } from "../../domain/match.js";
import { enDosEquipos, resumenEquipo } from "../../domain/equipos.js";
import { Button, Card, Eyebrow } from "../../ui/kit.jsx";

export function ResumenEquipos({ teams, activeId, matches, onOpen }) {
  const [datos, setDatos] = useState([]);
  const [confirmados, setConfirmados] = useState([]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const out = [];
      for (const team of teams) {
        const { keys } = await storage.list(`matches:${team.id}:`);
        const ms = [];
        for (const k of keys) { try { ms.push(hideUnnamed(JSON.parse((await storage.get(k)).value))); } catch (e) { /* un partido dañado no tapa el resto */ } }
        out.push({ team, matches: ms });
      }
      const c = await storage.get("mismapersona");
      if (vivo) { setDatos(out); try { setConfirmados(JSON.parse((c && c.value) || "[]")); } catch (e) { /* sin confirmar */ } }
    })();
    return () => { vivo = false; };
  }, [teams, matches]);
  if (teams.length < 2) return null;
  const dobles = enDosEquipos(datos, confirmados);
  const confirmar = (d) => {
    if (!window.confirm(`¿${d.name} es la misma persona en ${d.partes.map((p) => p.equipo).join(" y ")}? Se sumarán sus minutos aquí. Los datos de cada equipo no cambian.`)) return;
    const n = [...confirmados, d.clave];
    setConfirmados(n); storage.set("mismapersona", JSON.stringify(n));
  };
  const min = (s) => `${Math.round(s / 60)}'`;
  return (
    <Card style={{ display: "grid", gap: 10 }}>
      <Eyebrow>Tus equipos</Eyebrow>
      {datos.map(({ team, matches: ms }) => {
        const r = resumenEquipo(team, ms);
        return (
          <div key={team.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13 }}>
            <strong style={{ flex: "1 1 140px", minWidth: 0 }}>{team.name}</strong>
            <span style={{ color: T.dim, flex: "2 1 220px" }}>{r.ultimo ? `Último: ${r.ultimo.gf}-${r.ultimo.ga} vs ${r.ultimo.rival} · ${r.balance} (G-E-P) en ${r.jugados}` : "Sin partidos todavía"}</span>
            {team.id === activeId ? <span style={{ color: T.accent, fontWeight: 700 }}>Abierto</span> : <Button size="sm" variant="secondary" onClick={() => onOpen(team.id)}>Abrir</Button>}
          </div>
        );
      })}
      {dobles.map((d) => (
        <div key={d.clave} style={{ fontSize: 13, color: T.dim, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {d.ok ? <span><strong style={{ color: T.text }}>{d.name}</strong>: {min(d.total)} en total ({d.partes.map((p) => `${p.equipo} ${min(p.segundos)}`).join(" + ")})</span>
            : <><span>{d.name} aparece en {d.partes.map((p) => p.equipo).join(" y ")}.</span><button onClick={() => confirmar(d)} style={{ ...ghostBtn, fontSize: 12, padding: "6px 10px" }}>Es la misma persona</button></>}
        </div>
      ))}
    </Card>
  );
}
