/* Nombres usados sin definir ni importar: la compilación no los detecta y en
 * directo tirarían la pantalla entera. Usa el analizador que ya trae Vite/React. */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { parseSync, traverse } = require("@babel/core");

const raiz = join(import.meta.dirname, "..", "src");
const archivos = readdirSync(raiz, { recursive: true }).filter((f) => /\.jsx?$/.test(f)).map((f) => join(raiz, f));
const CONOCIDOS = new Set([...Object.getOwnPropertyNames(globalThis), "window", "document", "localStorage", "sessionStorage", "indexedDB", "caches", "location", "history", "screen", "navigator", "alert", "confirm", "self",
  "Image", "FileReader", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "matchMedia", "IntersectionObserver", "ResizeObserver", "MutationObserver", "DOMParser", "DOMPoint", "XMLSerializer", "HTMLElement", "Element", "Node", "Notification", "AudioContext", "IDBKeyRange", "createImageBitmap", "SpeechRecognition", "__APP_VERSION__", "__APP_BUILD_DATE__", "undefined", "arguments"]);

test("ningún archivo usa un nombre sin definir", () => {
  const malos = [];
  archivos.forEach((f) => {
    const ast = parseSync(readFileSync(f, "utf8"), { filename: f, babelrc: false, configFile: false, sourceType: "module", parserOpts: { plugins: ["jsx"] } });
    traverse(ast, {
      Program(path) {
        Object.keys(path.scope.globals).filter((n) => !CONOCIDOS.has(n)).forEach((n) => malos.push(`${f.slice(raiz.length + 1)}: ${n}`));
      },
    });
  });
  assert.deepEqual(malos, []);
});

test("la interfaz solo pide al controlador lo que el controlador da", () => {
  const app = readFileSync(join(raiz, "App.jsx"), "utf8");
  const ctl = readFileSync(join(raiz, "state", "useAppController.jsx"), "utf8");
  const nombres = (s) => new Set(s.replace(/\/\/.*$/gm, "").split(",").map((x) => x.trim().split(":")[0].trim()).filter((x) => /^[\w$]+$/.test(x)));
  const directo = ["MatchScreen", "MatchMenu"].map((f) => readFileSync(join(raiz, "live", `${f}.jsx`), "utf8"));
  const pide = new Set([app, ...directo].flatMap((s) => [...nombres(s.match(/const \{([^}]*)\} = app;/)[1])]));
  const extras = readFileSync(join(raiz, "live", "ExtrasDirecto.jsx"), "utf8");
  for (const [, n] of [...extras.matchAll(/\bc\.(\w+)/g), ...[app, ...directo].flatMap((s) => [...s.matchAll(/\bapp\.(\w+)/g)])]) pide.add(n);
  const da = nombres(ctl.slice(ctl.lastIndexOf("  return {") + 10));
  assert.deepEqual([...pide].filter((n) => !da.has(n)), []);
});
