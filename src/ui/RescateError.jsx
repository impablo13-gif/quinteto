/* Pantalla de rescate: si algo falla al pintar, no se queda la app en blanco.
 * Hay dos: una alrededor de la app entera (al continuar relee el borrador) y
 * otra dentro, donde el estado y el reloj del partido siguen vivos. */
import { Component } from "react";
import { T, bigBtn, ghostBtn } from "../theme/theme.js";
import { FONTS } from "../brand/tokens.js";
import { storage } from "../storage.js";
import { backupFileName, buildBackup, shareOrDownload } from "../backup.js";

/* Fecha real del último borrador guardado, o null si no hay ninguno. */
async function ultimoGuardado() {
  const all = await storage.all();
  return Object.entries(all).filter(([k]) => k.startsWith("draft:")).map(([, v]) => { try { return JSON.parse(v).savedAt; } catch (e) { return null; } }).filter(Boolean).sort().pop() || null;
}

export class RescateError extends Component {
  state = { error: null, guardado: undefined, aviso: "" };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    console.error(error);
    Promise.resolve(this.props.onFallo && this.props.onFallo())
      .then(ultimoGuardado)
      .then((guardado) => this.setState({ guardado }), () => this.setState({ guardado: "error" }));
  }
  continuar = () => { if (this.props.onContinuar) this.props.onContinuar(); this.setState({ error: null, guardado: undefined, aviso: "" }); };
  descargar = async () => {
    try {
      const res = await shareOrDownload(JSON.stringify(await buildBackup({ conBorradores: true })), backupFileName());
      this.setState({ aviso: res === "cancelado" ? "" : "Copia guardada, con el partido en curso incluido." });
    } catch (e) { this.setState({ aviso: "No se pudo crear la copia." }); }
  };
  render() {
    const { error, guardado, aviso } = this.state;
    if (!error) return this.props.children;
    const estado = guardado === undefined ? "Comprobando lo guardado…"
      : guardado === "error" ? "No se ha podido leer lo guardado en este dispositivo."
      : guardado ? `Último guardado del partido o entreno en curso: ${new Date(guardado).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}.`
      : "No hay ningún partido a medias. Lo que ya habías guardado sigue en el dispositivo.";
    const btn = { ...ghostBtn, minHeight: 56, justifyContent: "center", fontSize: 16, width: "100%" };
    return (
      <div role="alert" style={{ minHeight: "100dvh", background: T.bg, color: T.text, fontFamily: FONTS.ui, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="display" style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Algo ha fallado</h1>
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>{estado}{this.props.relojVivo && " El reloj sigue contando."}</div>
          <button type="button" onClick={this.continuar} style={{ ...bigBtn, ...btn, background: T.action, color: T.ink, border: "none" }}>{this.props.textoContinuar || "Continuar"}</button>
          <button type="button" onClick={this.descargar} style={btn}>Descargar una copia</button>
          <button type="button" onClick={() => window.location.reload()} style={btn}>Recargar</button>
          {aviso && <div role="status" style={{ fontSize: 13 }}>{aviso}</div>}
          <details style={{ fontSize: 12, color: T.dim }}><summary>Detalle del error</summary>{String((error && error.message) || error)}</details>
        </div>
      </div>
    );
  }
}
