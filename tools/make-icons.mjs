/* Genera los iconos de la PWA sin depender de ninguna libreria de imagen:
 * dibuja los pixeles a mano y los empaqueta en PNG con el zlib de Node.
 *
 * Simbolo de Quinteto: la pista vista desde arriba (linea volt, circulo
 * central, areas y balon) (paleta B, «Volt»).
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

/* ---- geometria del simbolo, en coordenadas 0..100 (igual que el SVG) ---- */
const TILE_RX = 22;
// Pista vista desde arriba: rectangulo, linea de medio campo, circulo central y balon
const W = 4; // grosor de linea
const COURT = { x: 14, y: 26, w: 72, h: 48, r: 3 };
const RING = { x: 50, y: 50, r: 8 };
const AREA_R = 12; // areas: semicirculos centrados en cada linea de fondo
const BALL = { x: 50, y: 50, r: 3 };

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
// distancia con signo al borde de un rectangulo redondeado
function rrDist(px, py, R) {
  const qx = Math.abs(px - R.x - R.w / 2) - (R.w / 2 - R.r);
  const qy = Math.abs(py - R.y - R.h / 2) - (R.h / 2 - R.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R.r;
}

function shapeAt(px, py) {
  if (Math.hypot(px - BALL.x, py - BALL.y) <= BALL.r) return [DOT, 1];
  if (Math.abs(rrDist(px, py, COURT)) <= W / 2) return [ACCENT, 1];
  if (Math.abs(Math.hypot(px - RING.x, py - RING.y) - RING.r) <= W / 2) return [ACCENT, 1];
  const xl = COURT.x, xr = COURT.x + COURT.w;
  if (px >= xl && Math.abs(Math.hypot(px - xl, py - 50) - AREA_R) <= W / 2) return [ACCENT, 1];
  if (px <= xr && Math.abs(Math.hypot(px - xr, py - 50) - AREA_R) <= W / 2) return [ACCENT, 1];
  if (Math.abs(px - 50) <= W / 2 && py >= COURT.y && py <= COURT.y + COURT.h) return [ACCENT, 1];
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
  <rect x="${COURT.x}" y="${COURT.y}" width="${COURT.w}" height="${COURT.h}" rx="${COURT.r}" fill="none" stroke="${hex(ACCENT)}" stroke-width="${W}"/>
  <path d="M50 ${COURT.y}V${COURT.y + COURT.h}" stroke="${hex(ACCENT)}" stroke-width="${W}"/>
  <path d="M${COURT.x} ${50 - AREA_R}A${AREA_R} ${AREA_R} 0 0 1 ${COURT.x} ${50 + AREA_R}M${COURT.x + COURT.w} ${50 - AREA_R}A${AREA_R} ${AREA_R} 0 0 0 ${COURT.x + COURT.w} ${50 + AREA_R}" fill="none" stroke="${hex(ACCENT)}" stroke-width="${W}"/>
  <circle cx="${RING.x}" cy="${RING.y}" r="${RING.r}" fill="none" stroke="${hex(ACCENT)}" stroke-width="${W}"/>
  <circle cx="${BALL.x}" cy="${BALL.y}" r="${BALL.r}" fill="${hex(DOT)}"/>
</svg>
`;
writeFileSync(join(OUT, "favicon.svg"), favicon);
console.log("escrito favicon.svg");
