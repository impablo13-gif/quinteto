/* Equipo: plantilla, datos del club, datos guardados y la propia app.
 * Reúne lo que antes estaba repartido entre la pestaña Plantilla y los
 * accesos y el pie de Inicio. */
import { useState } from "react";
import { DatabaseBackup, FileSpreadsheet, Settings } from "lucide-react";
import { T } from "../../theme/theme.js";
import { Button, Card, SectionHeader, Segmented } from "../../ui/kit.jsx";
import { applyTheme, readMode, saveMode, themeFor } from "../../theme/mode.js";
import { CrestAvatar } from "../../ui/common.jsx";
import { RosterEditor } from "../roster/RosterEditor.jsx";
import { AppMaintenance } from "./AppMaintenance.jsx";
import { ClaveGemini } from "./ClaveGemini.jsx";
import { ClubColors } from "./ClubColors.jsx";
import { CuentaNube } from "./CuentaNube.jsx";
import { TeamRules } from "./TeamRules.jsx";
import { BotoneraSettings } from "./BotoneraSettings.jsx";
import { DirectoSettings } from "./DirectoSettings.jsx";
import { RosterImport } from "../roster/RosterImport.jsx";

function Group({ id, title, children }) {
  return (
    <section aria-labelledby={`eq-${id}`} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 id={`eq-${id}`} tabIndex={-1} className="display" style={{ margin: 0, fontSize: 22, fontWeight: 600, scrollMarginTop: 76, outline: "none" }}>{title}</h2>
      {children}
    </section>
  );
}

export function TeamView({
  team, teamCount, onOpenTeams, onPickCrest, onReframeCrest, onRemoveCrest, onChangeColors, onChangeConfig, matches,
  roster, onImportRoster, rosterLocked, hasHistory, onExport, onOpenBackup, lastBackupAt,
  maintenance, cuenta,
}) {
  const backupText = !lastBackupAt ? "Todavía no hay ninguna copia de seguridad en este dispositivo."
    : `Última copia: ${new Date(lastBackupAt).toLocaleDateString("es-ES", { day: "2-digit", month: "long", year: "numeric" })}.`;
  const [mode, setMode] = useState(readMode);
  const pickMode = (m) => { setMode(m); saveMode(m); applyTheme(themeFor(m, false)); };
  return (
    <div className="fadein" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <SectionHeader title="Equipo" subtitle="Plantilla, reglas, personalización y datos" />
      <nav aria-label="Grupos de Equipo" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: -16 }}>
        {[["reglas", "Reglas"], ["personalizacion", "Personalización y botonera"], ["sincronizacion", "Sincronización"], ["copias", "Copias"], ["mantenimiento", "Mantenimiento"]].map(([id, label]) => (
          <Button key={id} size="sm" variant="ghost" onClick={() => { const h = document.getElementById(`eq-${id}`); if (h) { h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); } }}>{label}</Button>
        ))}
      </nav>

      <Group id="plantilla" title="Plantilla">
        <Card>
          {onImportRoster && <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}><RosterImport roster={roster.players} onApply={onImportRoster} replaceLocked={rosterLocked} /></div>}
          <RosterEditor {...roster} />
        </Card>
      </Group>

      {onChangeConfig && team.id && <Group id="reglas" title="Reglas del partido"><TeamRules team={team} matches={matches} onChange={onChangeConfig} /><DirectoSettings key={team.id} team={team} onChange={onChangeConfig} /></Group>}

      <Group id="personalizacion" title="Personalización">
        <Card style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <CrestAvatar crest={team.crest} size={52} onPick={onPickCrest} onReframe={onReframeCrest} onRemove={onRemoveCrest} shape="circle" />
            <div style={{ minWidth: 0 }}>
              <div className="display" style={{ fontSize: 20, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{team.name}</div>
              {team.subtitle && <div style={{ fontSize: 13, color: T.dim }}>{team.subtitle}</div>}
            </div>
          </div>
          <div><Button size="sm" variant="ghost" icon={Settings} onClick={onOpenTeams}>{teamCount > 1 ? `Cambiar o editar equipos (${teamCount})` : "Editar o añadir equipos"}</Button></div>
          {onChangeColors && team.id && <ClubColors team={team} onChange={onChangeColors} />}
        </Card>
        <Card style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <strong style={{ fontSize: 15 }}>Aspecto en este dispositivo</strong>
          <Segmented label="Aspecto" value={mode} onChange={pickMode} options={[{ value: "auto", label: "Automático" }, { value: "light", label: "Claro" }, { value: "dark", label: "Oscuro" }]} />
          <span style={{ fontSize: 14, color: T.dim }}>Automático: el directo en oscuro y el resto en claro.</span>
        </Card>
        {onChangeConfig && team.id && <BotoneraSettings team={team} onChange={onChangeConfig} />}
      </Group>

      {cuenta && <Group id="sincronizacion" title="Sincronización"><Card><CuentaNube usuario={cuenta.usuario} estado={cuenta.estado} /></Card></Group>}

      <Group id="copias" title="Copias y exportación">
        <Card style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 14, color: T.dim, lineHeight: 1.5 }}>{cuenta?.usuario ? "Tus datos se sincronizan con tu cuenta." : "Los datos viven solo en este dispositivo."} {backupText}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button icon={DatabaseBackup} onClick={onOpenBackup}>Copia de seguridad</Button>
            <Button icon={FileSpreadsheet} onClick={onExport} disabled={!hasHistory} title={hasHistory ? "Descarga todas las estadísticas" : "Disponible cuando haya datos guardados"}>Exportar a Excel</Button>
          </div>
        </Card>
      </Group>

      <Group id="mantenimiento" title="Mantenimiento">
        <ClaveGemini />
        <AppMaintenance {...maintenance} />
      </Group>
    </div>
  );
}
