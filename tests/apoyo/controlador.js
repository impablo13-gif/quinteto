/* Ejecuta el controlador REAL de la app en Node, sin navegador ni dependencias
 * nuevas: Vite (ya instalado) lo compila y unos «hooks» mínimos hacen de React.
 * El tiempo lo mueve la prueba con pasar(segundos). */
import { createServer } from "vite";
import * as React from "react";

export let pintadas = 0; // veces que se recalcula el controlador
let estado = [], i = 0, sucio = false, efectos = [], montado = null, reloj = 0, cadas = [];
const cambian = (a, b) => !a || !b || a.length !== b.length || a.some((x, k) => !Object.is(x, b[k]));
const hooks = {
  useState(ini) {
    const k = i++;
    if (!estado[k]) { const c = estado[k] = { v: typeof ini === "function" ? ini() : ini, cola: [] }; c.set = (n) => { c.cola.push(n); sucio = true; }; }
    const c = estado[k];
    while (c.cola.length) { const n = c.cola.shift(); c.v = typeof n === "function" ? n(c.v) : n; }
    return [c.v, c.set];
  },
  useRef(v) { const k = i++; return (estado[k] ||= { current: v }); },
  useMemo(f, deps) { const k = i++; const c = estado[k]; if (!c || cambian(c.deps, deps)) estado[k] = { v: f(), deps }; return estado[k].v; },
  useCallback(f, deps) { return hooks.useMemo(() => f, deps); },
  useEffect(f, deps) { const k = i++; const c = (estado[k] ||= {}); if (cambian(c.deps, deps)) { c.deps = deps; efectos.push(() => { if (c.fin) c.fin(); c.fin = f(); }); } },
};
hooks.useLayoutEffect = hooks.useEffect;
const interno = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE; // React pregunta aquí quién lleva los hooks

function pintar() {
  let vueltas = 0;
  do {
    if (++vueltas > 60) throw new Error("el controlador no se estabiliza");
    sucio = false; i = 0; efectos = []; pintadas += 1;
    interno.H = hooks;
    try { montado.api = montado.hook(); } finally { interno.H = null; }
    efectos.forEach((f) => f());
  } while (sucio);
}
export const asentar = async () => { for (let n = 0; n < 12; n++) { await new Promise((r) => setImmediate(r)); if (sucio) pintar(); } };

/* Avanza el reloj real `s` segundos y dispara los temporizadores de la app. */
export async function pasar(s) {
  for (let q = 0; q < s; q++) { reloj += 1000; for (const c of [...cadas]) c.f(); if (sucio) pintar(); }
  await asentar();
}
export async function hacer(f) { const r = await f(montado.api); if (sucio) pintar(); await asentar(); return r; }
export const app = () => montado.api;

let servidor, modulo, storage;
const nada = () => {};
export async function preparar() {
  const oyente = { addEventListener: nada, removeEventListener: nada, dispatchEvent: nada };
  const guardado = new Map();
  Object.assign(globalThis, {
    __APP_VERSION__: "prueba", __APP_BUILD_DATE__: "prueba",
    window: { ...oyente, confirm: () => true, matchMedia: () => ({ matches: false, ...oyente }), innerWidth: 1200, innerHeight: 800 },
    document: { ...oyente, visibilityState: "visible", documentElement: {}, createElement: () => ({ style: {}, click: nada, remove: nada, setAttribute: nada }), body: { appendChild: nada } },
    localStorage: { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) },
  });
  globalThis.matchMedia = window.matchMedia;
  globalThis.navigator ??= {}; // Node 20 (el de publicar) no lo trae
  servidor = await createServer({
    configFile: false, logLevel: "error", appType: "custom", server: { middlewareMode: true, hmr: false, watch: null, ws: false }, optimizeDeps: { noDiscovery: true },
    oxc: { jsx: { runtime: "automatic" } },
    plugins: [{
      name: "sin-excel", enforce: "pre",
      resolveId: (id) => (id.endsWith("reports/excel.js") ? "\0excel" : null),
      load: (id) => (id === "\0excel" ? "export const exportSingleMatchToExcel = async () => {};" : null),
    }],
  });
  modulo = await servidor.ssrLoadModule("/src/state/useAppController.jsx");
  ({ storage } = await servidor.ssrLoadModule("/src/storage.js"));
  const inicio = Date.now();
  Date.now = () => inicio + reloj;
  performance.now = () => reloj;
  globalThis.setInterval = (f) => { const c = { f }; cadas.push(c); return c; };
  globalThis.clearInterval = (c) => { cadas = cadas.filter((x) => x !== c); };
}
export const cerrar = () => servidor.close();

/* App recién abierta. `datos`: claves guardadas; sin ellos, sigue con lo que haya (recargar). */
export async function abrir(datos) {
  estado.forEach((c) => c && typeof c.fin === "function" && c.fin());
  estado = []; cadas = []; sucio = false;
  if (datos) { await storage.clear(); await storage.setMany(datos); }
  montado = { hook: modulo.useAppController };
  pintar();
  await asentar();
}
export const leer = async (k) => { const r = await storage.get(k); return r && r.value ? JSON.parse(r.value) : null; };
export const claves = async (p) => (await storage.list(p)).keys;
