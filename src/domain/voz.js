/* Intérprete de anotación por voz: reglas propias, sin IA. Devuelve lo entendido
 * o null; ante la duda no adivina. */
const NUM = { cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const normal = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/* «el treinta y dos» -> «el 32» */
const conCifras = (s) => normal(s)
  .replace(/\b(diez|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa) y (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g, (_, a, b) => NUM[a] + NUM[b])
  .replace(/\b[a-z]+\b/g, (w) => (w in NUM ? NUM[w] : w));

const ACCIONES = [ // orden: lo más concreto primero
  ["yellow", /\b(amarill[ao])\b/], ["red", /\b(tarjeta roja|roja|rojo|expulsad[ao]|expulsion)\b/],
  ["foulsReceived", /\bfalta (recibida|a favor|al?)\b|\ble (hacen|han hecho|hicieron) (una )?falta\b|\brecibe (una )?falta\b/], ["fouls", /\bfaltas?\b/],
  ["saves", /\b(parada|para|paradon)\b/],
  ["turnovers", /\b(perdid[ao]|perdia|perdio|pierde|la pierde)\b/], ["recoveries", /\b(recuperacion|recupera|recupero|recuperado|robo|roba|robada)\b/],
  ["shotsPost", /\b(palo|poste|larguero|travesano)\b/], ["shotsOff", /\b(fuera|afuera|desviad[ao])\b/], ["shotsOn", /\b(a puerta|a porteria|tiro puerta)\b/],
  ["goals", /\b(gol|golazo)\b/],
];

export function interpretar(frase, players) {
  const t = conCifras(frase);
  if (!t) return null;
  const porNumero = (n) => players.find((p) => Number(p.number) === Number(n));
  // Jugadores en el orden en que se nombran: por dorsal o por su nombre.
  const nombres = players.flatMap((p) => normal(p.name).split(" ").filter((w) => w.length > 2).map((w) => [w, p]));
  const lista = (s) => s.split(" ").map((w) => (/^\d+$/.test(w) ? porNumero(w) || "?" : (nombres.filter(([x]) => x === w).length === 1 ? nombres.find(([x]) => x === w)[1] : null))).filter(Boolean);
  if (/\b(cambio|entra|sale|sustitucion)\b/.test(t)) {
    const tras = (verbo) => { const m = t.match(new RegExp(`\\b${verbo}\\b(.*?)(?=\\b(?:entra|sale|por)\\b|$)`)); return m ? lista(m[1])[0] : null; };
    let entra = tras("entra"), sale = tras("sale") || tras("por");
    if (!entra && /\bpor\b/.test(t)) entra = lista(t.split(/\bpor\b/)[0])[0];
    if (!entra || !sale || entra === "?" || sale === "?" || entra.id === sale.id) return null;
    return { tipo: "cambio", entra, sale };
  }
  const a = ACCIONES.find(([, re]) => re.test(t));
  if (!a) return null;
  const js = lista(t);
  if (a[0] === "saves") return { tipo: "accion", key: "saves", jugador: null };
  if (js.length !== 1 || js[0] === "?") return null; // nadie, varios o un dorsal que no existe
  return { tipo: a[0] === "goals" ? "gol" : "accion", key: a[0], jugador: js[0] };
}
