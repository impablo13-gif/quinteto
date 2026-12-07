// Logica pura de la sincronizacion en la nube (sin Firebase, para poder probarla).
// Tres vias: se compara lo local y lo remoto con la huella de lo ultimo sincronizado (base).
export const MAX_TROZO = 700000;

export function partir(texto, max = MAX_TROZO) {
  const s = String(texto ?? "");
  if (s.length <= max) return [s];
  const out = [];
  for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max));
  return out;
}
export const unir = (trozos) => trozos.join("");

export function huella(texto) {
  let h = 0x811c9dc5;
  const s = String(texto ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + ":" + s.length;
}

export const idDoc = (clave) => clave.replace(/[/#?[\]]/g, "_");

// local/remoto: texto o null (ausente). base: huella de lo ultimo sincronizado o undefined.
// borrado: el remoto lleva marca de borrado (otro dispositivo lo elimino).
export function decidir({ local, remoto, base, borrado = false }) {
  if (local == null && remoto == null) return "igual";
  if (local == null) return base && huella(remoto) === base ? "borrar-nube" : "bajar";
  if (remoto == null) return borrado && huella(local) === base ? "borrar-local" : "subir";
  const hl = huella(local);
  const hr = huella(remoto);
  if (hl === hr) return "igual";
  if (hl === base) return "bajar";
  if (hr === base) return "subir";
  return "fusionar";
}

// Conflicto real (ambos cambiaron): une listas con id y objetos; lo local manda si no hay mas dato.
const esLista = (v) => Array.isArray(v) && v.every((x) => x && typeof x === "object" && "id" in x);
const esObjeto = (v) => v && typeof v === "object" && !Array.isArray(v);
export function fusionarValor(local, remoto) {
  if (local == null) return remoto;
  if (remoto == null) return local;
  if (esLista(local) && esLista(remoto)) {
    const porId = new Map(local.map((x) => [x.id, x]));
    remoto.forEach((r) => { if (!porId.has(r.id)) porId.set(r.id, r); });
    return [...porId.values()];
  }
  if (esObjeto(local) && esObjeto(remoto)) {
    const out = { ...local };
    Object.keys(remoto).forEach((k) => { out[k] = fusionarValor(local[k], remoto[k]); });
    return out;
  }
  return local;
}

export function fusionarTexto(local, remoto) {
  try { return JSON.stringify(fusionarValor(JSON.parse(local), JSON.parse(remoto))); } catch { return local; }
}
