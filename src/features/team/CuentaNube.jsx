import { useEffect, useState } from "react";
import { T } from "../../theme/theme.js";
import { Button, Field } from "../../ui/kit.jsx";
import { alCambiarEstado, entrar, nubeDisponible, observarSesion, recuperarContrasena, salir } from "../../nube.js";

const TEXTO = {
  sincronizando: "Sincronizando…",
  al_dia: "Al día",
  error: "Error al sincronizar",
  sin_conexion: "Sin conexión: se sincroniza al volver",
  apagada: "Conectando…",
};

export function useCuenta() {
  const [usuario, setUsuario] = useState(null);
  const [estado, setEstado] = useState({ fase: "apagada" });
  useEffect(() => {
    let baja = () => {};
    let vivo = true;
    observarSesion((u) => vivo && setUsuario(u)).then((f) => { baja = f; });
    const off = alCambiarEstado(setEstado);
    return () => { vivo = false; baja(); off(); };
  }, []);
  return { usuario, estado };
}

const input = { width: "100%", background: T.surface2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.text, padding: "10px 12px", fontSize: 16, minHeight: 44, boxSizing: "border-box" };

export function CuentaNube({ usuario, estado }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState({ error: "", info: "" });
  const [cargando, setCargando] = useState(false);
  if (!nubeDisponible()) return null;

  if (usuario) {
    return (
      <div style={{ display: "grid", gap: 8, fontSize: 14, color: T.dim }}>
        <div>Sesión: {usuario.email} · {TEXTO[estado.fase] || ""}</div>
        <Button size="sm" onClick={() => { if (window.confirm("¿Cerrar la sesión en este dispositivo? Los datos se quedan guardados en tu cuenta.")) salir(); }}>
          Cerrar sesión
        </Button>
      </div>
    );
  }

  const enviar = async (e) => {
    e.preventDefault();
    setCargando(true);
    setMsg({ error: "", info: "" });
    try { await entrar(email, pass); } catch (err) { setMsg({ error: err.message, info: "" }); }
    setCargando(false);
  };
  const olvido = async () => {
    if (!email) return setMsg({ error: "", info: "Escribe tu correo y pulsa de nuevo." });
    try { await recuperarContrasena(email); setMsg({ error: "", info: "Te hemos enviado un correo para cambiar la contraseña." }); }
    catch (err) { setMsg({ error: err.message, info: "" }); }
  };
  return (
    <form onSubmit={enviar} style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 14, color: T.dim }}>Inicia sesión para tener tus datos en todos tus dispositivos.</div>
      <Field label="Correo"><input style={input} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Contraseña"><input style={input} type="password" autoComplete="current-password" required minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
      {msg.error && <div role="alert" style={{ fontSize: 14, color: T.negative }}>{msg.error}</div>}
      {msg.info && <div role="status" style={{ fontSize: 14, color: T.dim }}>{msg.info}</div>}
      <Button type="submit" disabled={cargando}>{cargando ? "Entrando…" : "Iniciar sesión"}</Button>
      <Button size="sm" variant="ghost" onClick={olvido}>He olvidado la contraseña</Button>
    </form>
  );
}
