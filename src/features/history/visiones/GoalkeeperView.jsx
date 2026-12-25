/* Visión de porteros: temporada y últimos partidos con lo que ya se guarda
 * (paradas, goles encajados en pista, 1c1, interceptaciones, distribución).
 * «≈» = aproximado: faltan tiros del rival por anotar en algún partido. */
import { fmtMin } from "../../../domain/match.js";
import { goalkeeperSeason } from "../../../domain/insights.js";
import { Empty, Section, Table } from "./shared.jsx";

const pct = (v) => (v === null ? "—" : `${Math.round(v * 100)}%`);

export function GoalkeeperView({ matches }) {
  const gks = goalkeeperSeason(matches);
  return (
    <div className="fadein">
      <Section title="Porteros de la temporada" hint="Suma de todos los partidos filtrados. % paradas = paradas / (paradas + goles encajados con el portero en pista); los que salen fuera no cuentan. ≈ = aproximado: en algún partido no se anotaron todos los tiros del rival. Los partidos antiguos sin acciones de portero cuentan 0.">
        {gks.length ? <Table minWidth={560} head={["Portero", "Partidos", "Minutos", "Paradas", "Encajados", "% paradas", "Enc. / 40'", "1c1", "Interc.", "Distrib. ok"]} rows={gks.map((g) => [
          `${g.number} · ${g.name}`, g.matches, fmtMin(g.seconds), g.saves, g.conceded, (g.approx && g.savePct !== null ? "≈ " : "") + pct(g.savePct),
          g.concededPer40 === null ? "—" : String(Math.round(g.concededPer40 * 10) / 10).replace(".", ","),
          g.oneVsOne, g.interceptions, pct(g.distPct),
        ])} /> : <Empty>Ningún partido tiene minutos o acciones de portero.</Empty>}
      </Section>
      {gks.map((g) => (
        <Section key={`${g.name}#${g.number}`} title={`Últimos partidos · ${g.number} · ${g.name}`}>
          <Table head={["Fecha", "Rival", "Paradas", "Encajados", "% paradas"]} rows={[...g.last].reverse().map((l) => [
            new Date(l.date).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "2-digit" }), l.rival || "Rival", l.saves, l.conceded, (l.approx && l.savePct !== null ? "≈ " : "") + pct(l.savePct),
          ])} />
        </Section>
      ))}
    </div>
  );
}
