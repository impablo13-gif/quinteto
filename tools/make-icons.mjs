/* Genera los iconos de la PWA sin depender de ninguna libreria de imagen:
 * dibuja los pixeles a mano y los empaqueta en PNG con el zlib de Node.
 *
 * Simbolo de Quinteto: cinco puntos, un portero (anillo) y cuatro jugadores en
 * rombo 1-2-1, con el pivot en el color de marca (paleta B, «Volt»). Ver
 * DISENO-TRANSFORMACION.md §6.2.
 *
 *   npm run icons
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
mkdirSync(OUT, { recursive: true });

const BG = [0x0e, 0x11, 0x10];     // grafito
const DOT = [0xee, 0xf2, 0xec];    // texto claro
const ACCENT = [0xc6, 0xf4, 0x32]; // volt
const LINK_ALPHA = 0.24;           // lineas del rombo: texto claro muy tenue

/* ---- geometria del simbolo, en coordenadas 0..100 (igual que el SVG) ---- */
const TILE_RX = 22;
const DOTS = [
  { x: 50, y: 24, r: 8.5, c: ACCENT }, // pivot
  { x: 28, y: 45, r: 8.5, c: DOT },    // ala
  { x: 72, y: 45, r: 8.5, c: DOT },    // ala
  { x: 50, y: 62, r: 8.5, c: DOT },    // cierre
];
const GK = { x: 50, y: 81, r: 6.5, w: 3.5 }; // portero: anillo
// lineas tenues que unen el rombo 1-2-1: se lee como «formacion», no como dado
const LINKS = [[0, 1], [0, 2], [1, 3], [2, 3]];
const LINK_W = 2.6;

function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
}

function inTile(px, py) {
  const cx = Math.min(Math.max(px, TILE_RX), 100 - TILE_RX);
  const cy = Math.min(Math.max(py, TILE_RX), 100 - TILE_RX);
  return px >= 0 && px <= 100 && py >= 0 && py <= 100 && (px - cx) ** 2 + (py - cy) ** 2 <= TILE_RX ** 2;
}

/* Devuelve [color, opacidad] de la figura en ese punto, o null si es fondo. */
function shapeAt(px, py) {
  for (const d of DOTS) if ((px - d.x) ** 2 + (py - d.y) ** 2 <= d.r ** 2) return [d.c, 1];
  if (Math.abs(Math.hypot(px - GK.x, py - GK.y) - GK.r) <= GK.w / 2) return [DOT, 1];
  for (const [i, j] of LINKS) if (segDist(px, py, DOTS[i], DOTS[j]) <= LINK_W / 2) return [DOT, LINK_ALPHA];
  return null;
}

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

/* mode: "full" cuadrado opaco (iOS y maskable: el sistema recorta),
         "tile" baldosa redondeada con esquinas transparentes (escritorio),
         "mono" silueta blanca sobre transparente (iconos tematicos de Android).
   `scale` < 1 encoge el dibujo: los "maskable" se recortan en circulo y todo
   lo importante debe caber en el 80% central. */
function colorAt(u, v, scale, mode) {
  const px = (0.5 + (u - 0.5) / scale) * 100;
  const py = (0.5 + (v - 0.5) / scale) * 100;
  const s = shapeAt(px, py);
  if (mode === "mono") return s ? [255, 255, 255, s[1]] : [0, 0, 0, 0];
  if (mode === "tile" && !inTile(u * 100, v * 100)) return [0, 0, 0, 0];
  return [...(s ? mix(BG, s[0], s[1]) : BG), 1];
}

function renderRGBA(size, scale, mode) {
  const SS = 4; // supermuestreo 4x4 por pixel, para que los bordes no salgan dentados
  const data = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colorAt((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size, scale, mode);
          r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
        }
      }
      const i = (y * size + x) * 4;
      data[i] = a ? Math.round(r / a) : 0; // color sin premultiplicar
      data[i + 1] = a ? Math.round(g / a) : 0;
      data[i + 2] = a ? Math.round(b / a) : 0;
      data[i + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  return data;
}

/* ---- PNG minimo (RGBA, sin filtros) ---- */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function toPng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;    // bits por canal
  ihdr[9] = 6;    // color RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // sin filtro
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const targets = [
  { file: "icon-192.png", size: 192, scale: 1, mode: "tile" },
  { file: "icon-512.png", size: 512, scale: 1, mode: "tile" },
  { file: "icon-512-maskable.png", size: 512, scale: 0.8, mode: "full" },
  { file: "icon-512-monochrome.png", size: 512, scale: 0.8, mode: "mono" },
  { file: "apple-touch-icon-180.png", size: 180, scale: 1, mode: "full" },
];

for (const t of targets) {
  writeFileSync(join(OUT, t.file), toPng(t.size, renderRGBA(t.size, t.scale, t.mode)));
  console.log("escrito", t.file);
}

const hex = (c) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${TILE_RX}" fill="${hex(BG)}"/>
  <path d="${LINKS.map(([i, j]) => `M${DOTS[i].x} ${DOTS[i].y}L${DOTS[j].x} ${DOTS[j].y}`).join("")}" stroke="${hex(DOT)}" stroke-opacity="${LINK_ALPHA}" stroke-width="${LINK_W}"/>
${DOTS.map((d) => `  <circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="${hex(d.c)}"/>`).join("\n")}
  <circle cx="${GK.x}" cy="${GK.y}" r="${GK.r}" fill="none" stroke="${hex(DOT)}" stroke-width="${GK.w}"/>
</svg>
`;
writeFileSync(join(OUT, "favicon.svg"), favicon);
console.log("escrito favicon.svg");
