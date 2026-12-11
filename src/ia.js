/* IA libre opcional (fase 8). El usuario pega SU propia clave de un plan gratuito;
 * queda solo en este dispositivo (clave "ia:config", excluida de copias y nube).
 * La IA no calcula nada: recibe un contexto agregado y anonimo (sin nombres de
 * jugadores ni rivales) calculado por la logica determinista, y sus cifras se validan. */
import { storage } from "./storage.js";
import { METRICS, averageMetrics, matchMetrics } from "./domain/insights.js";

export const CONFIG_KEY = "ia:config";

// Modelos por defecto: SIN verificar hoy; cambian con frecuencia, por eso el campo es editable.
export const PROVEEDORES = {
  gemini: {
    nombre: "Google Gemini (AI Studio)", modelo: "gemini-3.8-flash",
    req: (cfg, system, user) => ({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`,
      headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.key },
      body: { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }] },
    }),
    parse: (j) => (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts || []).map((p) => p.text).join(""),
  },
  groq: {
    nombre: "Groq", modelo: "llama-3.3-70b-versatile",
    req: (cfg, system, user) => ({
      url: "https://api.groq.com/openai/v1/chat/completions",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
      body: { model: cfg.model, temperature: 0.2, messages: [{ role: "system", content: system }, { role: "user", content: user }] },
    }),
    parse: (j) => (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "",
  },
  openrouter: {
    nombre: "OpenRouter (modelos :free)", modelo: "meta-llama/llama-3.3-70b-instruct:free",
    req: (cfg, system, user) => ({
      url: "https://openrouter.ai/api/v1/chat/completions",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
      body: { model: cfg.model, temperature: 0.2, messages: [{ role: "system", content: system }, { role: "user", content: user }] },
    }),
    parse: (j) => (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "",
  },
};

export async function getConfig() {
  const r = await storage.get(CONFIG_KEY);
  try {
    const c = r && r.value ? JSON.parse(r.value) : null;
    // Google retiro gemini-2.5-flash (1-12-2026): se actualiza tambien lo ya guardado.
    return c?.model === "gemini-2.5-flash" ? { ...c, model: PROVEEDORES.gemini.modelo } : c;
  } catch { return null; }
}
export const saveConfig = (cfg) => storage.set(CONFIG_KEY, JSON.stringify(cfg));
export const clearConfig = () => storage.del(CONFIG_KEY);

export const SYSTEM = [
  "Eres un asistente de analisis de futbol sala para un cuerpo tecnico.",
  "Respondes en espanol, breve y claro.",
  "Usa SOLO las cifras del CONTEXTO. No inventes datos ni completes lo que falte: di que no consta.",
  "No atribuyas causas ni cualidades que los datos no justifiquen; una asociacion no es causalidad.",
  "Presenta las recomendaciones como propuestas, no como verdades.",
  "Si la pregunta no se puede responder con el contexto, dilo.",
].join(" ");

/* Contexto minimo y anonimo: medias de temporada y metricas de los ultimos partidos. */
export function buildContext(matches, last = 5) {
  const sorted = [...(matches || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
  const round = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
  const pick = (o) => Object.fromEntries(METRICS.map(({ key }) => [key, round(o[key])]));
  return {
    partidos_guardados: sorted.length,
    metricas: METRICS.map(({ key, label, better }) => ({ key, label, mejor: better === "high" ? "mas alto" : "mas bajo" })),
    media_por_partido: pick(averageMetrics(sorted)),
    ultimos_partidos: sorted.slice(-last).map((m) => ({ fecha: String(m.date).slice(0, 10), ...pick(matchMetrics(m)) })),
  };
}

const numsOf = (s) => (String(s).match(/\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(",", ".")));

/* Cifras de la respuesta que no aparecen en el contexto (control de alucinaciones). */
export function cifrasNoVerificadas(texto, contexto) {
  const known = new Set(numsOf(JSON.stringify(contexto)));
  const ok = (v) => known.has(v) || known.has(v / 100) || known.has(Math.round(v * 10) / 10);
  return [...new Set(numsOf(texto))].filter((v) => !ok(v));
}

export async function preguntarIA(pregunta, matches, cfg, fetchImpl = fetch, contextoExtra = null) {
  const p = PROVEEDORES[cfg && cfg.provider];
  if (!p || !cfg.key || !cfg.model) throw new Error("Falta configurar proveedor, modelo y clave.");
  if (!matches || !matches.length) throw new Error("No hay partidos guardados.");
  const contexto = contextoExtra || buildContext(matches);
  const user = `CONTEXTO (JSON):\n${JSON.stringify(contexto)}\n\nPREGUNTA: ${String(pregunta).slice(0, 500)}`;
  const { url, headers, body } = p.req(cfg, SYSTEM, user);
  const res = await fetchImpl(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(res.status === 429 ? "Limite del plan gratuito alcanzado (429). Prueba mas tarde." : `El proveedor respondio ${res.status}. Revisa la clave y el modelo.`);
  const texto = p.parse(await res.json()).trim();
  if (!texto) throw new Error("El proveedor no devolvio texto.");
  return { texto, contexto, noVerificadas: cifrasNoVerificadas(texto, contexto) };
}
