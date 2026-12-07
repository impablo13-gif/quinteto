// Cuenta y sincronizacion entre dispositivos (Firebase Auth + Firestore, plan gratuito).
// Cada clave del almacenamiento local es un documento; las grandes se parten en trozos.
import { NUBE_CONFIG } from "./nubeConfig.js";
import { storage } from "./storage.js";
import { isTransientKey } from "./backup.js";
import { decidir, fusionarTexto, huella, idDoc, partir, unir } from "./nubeLogica.js";

let fb = null;
let usuario = null;
let temporizador = null;
let cancelarEscucha = null;
let estado = { fase: "apagada", ultima: null, error: "" };
const oyentesEstado = new Set();
const oyentesDatos = new Set();

export const nubeDisponible = () => !!NUBE_CONFIG && !!NUBE_CONFIG.apiKey;

function setEstado(parche) {
  estado = { ...estado, ...parche };
  oyentesEstado.forEach((f) => f(estado));
}
export function alCambiarEstado(f) { oyentesEstado.add(f); f(estado); return () => oyentesEstado.delete(f); }
export function alLlegarDatos(f) { oyentesDatos.add(f); return () => oyentesDatos.delete(f); }

async function cargar() {
  if (fb) return fb;
  const [A, auth, F] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
  const app = A.getApps().find((a) => a.name === "quinteto") || A.initializeApp(NUBE_CONFIG, "quinteto");
  const a = auth.getAuth(app);
  await auth.setPersistence(a, auth.browserLocalPersistence);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch {
    db = F.getFirestore(app);
  }
  fb = { app, auth: a, db, A: auth, F };
  return fb;
}

export async function observarSesion(cb) {
  if (!nubeDisponible()) { cb(null); return () => {}; }
  const { auth, A } = await cargar();
  return A.onAuthStateChanged(auth, (u) => {
    usuario = u ? { uid: u.uid, email: u.email } : null;
    cb(usuario);
  });
}

function traducir(e) {
  const m = {
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "Correo o contraseña incorrectos.",
    "auth/invalid-email": "El correo no es válido.",
    "auth/network-request-failed": "Sin conexión. Prueba de nuevo cuando tengas internet.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento.",
  };
  return m[e?.code] || "No se pudo completar la operación.";
}

export async function entrar(email, pass) {
  try {
    const { auth, A } = await cargar();
    await A.signInWithEmailAndPassword(auth, email.trim(), pass);
  } catch (e) { throw new Error(traducir(e)); }
}
export async function recuperarContrasena(email) {
  try {
    const { auth, A } = await cargar();
    await A.sendPasswordResetEmail(auth, email.trim());
  } catch (e) { throw new Error(traducir(e)); }
}
export async function salir() {
  pararSincronizacion();
  if (fb) await fb.A.signOut(fb.auth);
}

/* ---- sincronizacion ---- */
const dispositivo = () => {
  let d = localStorage.getItem("quinteto:nube:disp");
  if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem("quinteto:nube:disp", d); }
  return d;
};
const claveBase = () => `quinteto:nube:base:${usuario.uid}`;
const leerBase = () => { try { return JSON.parse(localStorage.getItem(claveBase())) || {}; } catch { return {}; } };
const guardarBase = (b) => localStorage.setItem(claveBase(), JSON.stringify(b));

const coleccion = () => fb.F.collection(fb.db, "users", usuario.uid, "quinteto", "datos", "claves");
const refDoc = (id) => fb.F.doc(fb.db, "users", usuario.uid, "quinteto", "datos", "claves", id);

async function leerRemotas() {
  const snap = await fb.F.getDocs(coleccion());
  const trozos = new Map();
  const principales = [];
  snap.forEach((d) => {
    const x = d.data();
    if (x.parteDe) { (trozos.get(x.parteDe) || trozos.set(x.parteDe, []).get(x.parteDe))[x.i] = x.v; }
    else principales.push(x);
  });
  const out = new Map();
  principales.forEach((x) => {
    if (x.borrado) { out.set(x.clave, { v: null, borrado: true }); return; }
    const t = trozos.get(idDoc(x.clave)) || [];
    const lista = [x.v, ...t.slice(1)];
    // trozos incompletos (subida a medias): se ignora esta clave en esta pasada
    if (lista.length !== x.partes || lista.some((s) => typeof s !== "string")) return;
    out.set(x.clave, { v: unir(lista), borrado: false });
  });
  return out;
}

async function subirClave(clave, valor, borrado = false) {
  const { F } = fb;
  const id = idDoc(clave);
  const trozos = borrado ? [""] : partir(valor);
  const b = F.writeBatch(fb.db);
  b.set(refDoc(id), { clave, v: trozos[0], partes: trozos.length, disp: dispositivo(), borrado, t: Date.now() });
  trozos.slice(1).forEach((v, k) => b.set(refDoc(`${id}__p${k + 1}`), { parteDe: id, i: k + 1, v }));
  await b.commit();
}

async function locales() {
  const todo = await storage.all();
  const out = {};
  Object.entries(todo || {}).forEach(([k, v]) => { if (!isTransientKey(k) && typeof v === "string") out[k] = v; });
  return out;
}

let enCurso = false;
let repetir = false;

export async function sincronizarAhora() {
  if (!usuario || !fb) return;
  // shortcut: sin IndexedDB (memoria) no se sincroniza, para no borrar la nube desde un estado vacio.
  if (!storage.persistent()) return;
  if (!navigator.onLine) { setEstado({ fase: "sin_conexion" }); return; }
  if (enCurso) { repetir = true; return; }
  enCurso = true;
  let bajadas = 0;
  try {
    do {
      repetir = false;
      setEstado({ fase: "sincronizando", error: "" });
      const loc = await locales();
      const remotas = await leerRemotas();
      let base = leerBase();
      // dispositivo vacio (datos borrados por el navegador): nunca se interpreta como "borrado a mano"
      if (Object.keys(loc).length === 0) base = {};
      const claves = new Set([...Object.keys(loc), ...remotas.keys(), ...Object.keys(base)]);
      for (const k of claves) {
        const r = remotas.get(k);
        const l = loc[k] ?? null;
        const accion = decidir({ local: l, remoto: r ? r.v : null, base: base[k], borrado: !!r?.borrado });
        if (accion === "subir") { await subirClave(k, l); base[k] = huella(l); }
        else if (accion === "bajar") { if (await storage.set(k, r.v)) { base[k] = huella(r.v); bajadas++; } }
        else if (accion === "fusionar") {
          const m = fusionarTexto(l, r.v);
          if (await storage.set(k, m)) { await subirClave(k, m); base[k] = huella(m); bajadas++; }
        } else if (accion === "borrar-nube") { await subirClave(k, "", true); delete base[k]; }
        else if (accion === "borrar-local") { await storage.del(k); delete base[k]; bajadas++; }
        else if (l != null) base[k] = huella(l);
        else delete base[k];
      }
      guardarBase(base);
    } while (repetir);
    setEstado({ fase: "al_dia", ultima: Date.now() });
  } catch (e) {
    setEstado({ fase: navigator.onLine ? "error" : "sin_conexion", error: String(e?.message || e) });
  } finally {
    enCurso = false;
    if (bajadas) oyentesDatos.forEach((f) => f());
  }
}

async function hayCambiosLocales() {
  const base = leerBase();
  const loc = await locales();
  const ks = Object.keys(loc);
  return ks.length !== Object.keys(base).length || ks.some((k) => base[k] !== huella(loc[k]));
}

export async function iniciarSincronizacion() {
  if (!usuario) return;
  await cargar();
  pararSincronizacion(false);
  await sincronizarAhora();
  temporizador = setInterval(async () => { if (await hayCambiosLocales()) sincronizarAhora(); }, 5000);
  cancelarEscucha = fb.F.onSnapshot(coleccion(), (snap) => {
    const ajenos = snap.docChanges().some((c) => c.type !== "removed" && !c.doc.metadata.hasPendingWrites && c.doc.data().disp && c.doc.data().disp !== dispositivo());
    if (ajenos) sincronizarAhora();
  }, () => {});
  window.addEventListener("online", sincronizarAhora);
}

export function pararSincronizacion(apagar = true) {
  if (temporizador) clearInterval(temporizador);
  if (cancelarEscucha) cancelarEscucha();
  temporizador = null;
  cancelarEscucha = null;
  window.removeEventListener("online", sincronizarAhora);
  if (apagar) setEstado({ fase: "apagada" });
}
