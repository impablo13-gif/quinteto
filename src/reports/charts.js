/* Gráficos del informe (HTML/SVG en texto, con la paleta de papel): momentos
 * del partido, portería en 9 zonas y cronología. Los usan el informe de
 * partido, los informes por perfil y la app (se pintan igual en los tres). */
import { REPORT as R, alpha as tint } from "../brand/tokens.js";
import { fmtClock, halfLabel } from "../domain/match.js";
import { GOAL_MOUTH_LABEL, GOAL_MOUTH_ZONES, GOAL_PHASES, PITCH_ZONE_LABEL } from "../domain/catalog.js";
import { momentsOf } from "../domain/insights.js";
import { icon, ballIcon } from "./icons.js";

const esc = (v) => String(v === undefined || v === null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const phaseLabel = (k) => (GOAL_PHASES.find((p) => p.key === k) || { label: k || "" }).label;
const minuteOf = (t) => `${Math.floor(t / 60) + 1}'`; // minuto «de fútbol»: 0:00-0:59 es el 1'

const legend = (items) => `<div style="display:flex; flex-wrap:wrap; gap:12px; margin-top:6px; font-size:9.5px; color:${R.inkSoft};">${items.map(([c, t]) => `<span style="display:inline-flex; align-items:center; gap:5px;"><span style="width:10px; height:10px; border-radius:3px; background:${c};"></span>${esc(t)}</span>`).join("")}</div>`;

/* Momentos del partido: barras por tramos de 2' (arriba nuestras ocasiones,
 * abajo goles rivales) con cada gol marcado en su minuto y el marcador. */
export function momentsSvg(m) {
  const mo = momentsOf(m);
  if (!mo.goals.length && !mo.hasShots) return "";
  const W = 860, gap = 16, top = 40, up = 74, down = 74, axisY = top + up, H = axisY + down + 22;
  const total = mo.halves.reduce((s, h) => s + h.len, 0);
  const avail = W - gap * (mo.halves.length - 1);
  const unit = Math.min(up - 14, down - 14) / Math.max(mo.maxUp, mo.maxDown);
  let x0 = 0;
  const parts = mo.halves.map((h) => {
    const w = (h.len / total) * avail;
    const X = (t) => x0 + (t / h.len) * w;
    const bars = h.buckets.map((b) => {
      const bx = X(b.from) + 1.5, bw = Math.max(2, X(b.to) - X(b.from) - 3);
      let y = axisY;
      const seg = (n, c) => { if (!n) return ""; const hh = n * unit; y -= hh; return `<rect x="${bx}" y="${y}" width="${bw}" height="${hh}" rx="2" fill="${c}" />`; };
      const upBars = seg(b.gf, R.positive) + seg(b.on, R.shotOn) + seg(b.post, R.shotPost) + seg(b.off, R.shotOff);
      const downBar = b.ga ? `<rect x="${bx}" y="${axisY}" width="${bw}" height="${b.ga * unit}" rx="2" fill="${R.negative}" />` : "";
      return upBars + downBar;
    }).join("");
    const ticks = [];
    for (let s = 0; s <= h.len; s += h.len > 600 ? 300 : 60) ticks.push(`<text x="${X(s)}" y="${H - 6}" text-anchor="${s === 0 ? "start" : s >= h.len ? "end" : "middle"}" font-size="9" fill="${R.subtle}">${Math.round(s / 60)}'</text>`);
    const goals = mo.goals.filter((g) => g.half === h.half).map((g) => {
      const gx = X(g.t), isFor = g.type === "for";
      const ly = isFor ? top + 9 : H - 26;
      return `<line x1="${gx}" y1="${isFor ? top + 12 : axisY}" x2="${gx}" y2="${isFor ? axisY : H - 34}" stroke="${isFor ? R.positive : R.negative}" stroke-width="1" stroke-dasharray="2 2" />
        <circle cx="${gx}" cy="${axisY}" r="7.5" fill="${isFor ? R.positive : R.negative}" stroke="${R.bg}" stroke-width="2" />
        <text x="${gx}" y="${ly}" text-anchor="middle" font-size="10" font-weight="800" fill="${isFor ? R.positive : R.negative}">${esc(g.score)}</text>`;
    }).join("");
    const out = `<rect x="${x0}" y="${top - 4}" width="${w}" height="${up + down + 8}" rx="8" fill="${R.soft}" />
      <text x="${x0 + 2}" y="14" font-size="10.5" font-weight="800" fill="${R.inkSoft}">${esc(halfLabel(h.half))}</text>
      ${bars}
      <line x1="${x0}" y1="${axisY}" x2="${x0 + w}" y2="${axisY}" stroke="${R.faint}" stroke-width="1.5" />
      ${ticks.join("")}${goals}`;
    x0 += w + gap;
    return out;
  }).join("");
  return `<div data-pdf-block="true">
    <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block;" role="img" aria-label="Momentos del partido">${parts}</svg>
    ${legend([[R.positive, "Gol a favor"], [R.shotOn, "Tiro a puerta"], [R.shotPost, "Al palo"], [R.shotOff, "Fuera"], [R.negative, "Gol en contra"]])}
    <div style="font-size:9px; color:${R.muted}; margin-top:4px;">Tramos de 2 minutos (1 en la prórroga). Arriba, nuestras ocasiones; abajo, los goles del rival. ${mo.hasShots ? "" : "Este partido no tiene tiros con minuto: solo se ven los goles."}</div>
  </div>`;
}

/* Portería en 9 zonas (vista desde quien tira). counts = goalMouthCounts(). */
export function goalMouthSvg(counts, { side = "for", title = "" } = {}) {
  const vals = GOAL_MOUTH_ZONES.map((z) => ({ z, c: counts[z.key] || { shots: 0, goals: 0 } }));
  const tot = (c) => (side === "for" ? c.shots + c.goals : c.goals);
  const max = Math.max(0, ...vals.map((v) => tot(v.c)));
  if (!max) return "";
  const W = 300, H = 186, px = 14, top = 14, gw = W - px * 2, gh = H - top - 10, cw = gw / 3, ch = gh / 3;
  const base = side === "for" ? R.shotOn : R.negative;
  const cells = vals.map(({ z, c }) => {
    const n = tot(c);
    const x = px + z.col * cw, y = top + z.row * ch;
    const strong = n / max > 0.55;
    const sub = side === "for" ? (c.goals ? `${c.goals} gol${c.goals === 1 ? "" : "es"}` : "") : "";
    return `<rect x="${x + 2}" y="${y + 2}" width="${cw - 4}" height="${ch - 4}" rx="6" fill="${n ? tint(base, 0.15 + 0.7 * (n / max)) : R.bg}" stroke="${R.lineSoft}" />
      <text x="${x + cw / 2}" y="${y + ch / 2 + (sub ? -2 : 5)}" text-anchor="middle" font-size="17" font-weight="800" fill="${n ? (strong ? R.onDark : R.ink) : R.faint}">${n || "·"}</text>
      ${sub ? `<text x="${x + cw / 2}" y="${y + ch / 2 + 13}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${strong ? R.onDark : R.inkSoft}">${sub}</text>` : ""}`;
  }).join("");
  return `<div data-pdf-block="true" style="flex:1 1 260px; min-width:0;">
    <div style="font-size:10px; font-weight:800; color:${R.inkSoft}; text-transform:uppercase; letter-spacing:0.4px; margin-bottom:4px;">${esc(title)}</div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%; max-width:340px; height:auto; display:block;" role="img" aria-label="${esc(title)}">
      ${cells}
      <path d="M ${px} ${top + gh} L ${px} ${top} L ${px + gw} ${top} L ${px + gw} ${top + gh}" fill="none" stroke="${R.ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" />
      <line x1="${px - 8}" y1="${top + gh + 1}" x2="${px + gw + 8}" y2="${top + gh + 1}" stroke="${R.faint}" stroke-width="1.5" />
    </svg>
  </div>`;
}

/* Cronología a dos columnas: lo nuestro a la izquierda, lo del rival a la
 * derecha, el minuto en el centro. Dos versiones: mode "goals" (solo goles, con
 * el marcador) y mode "other" (el resto: tiros, recuperaciones, pérdidas,
 * faltas, tarjetas y tiempos muertos). */
const OTHER = {
  shotsOn: ["Tiro a puerta", R.shotOn], shotsOff: ["Tiro fuera", R.shotOff], shotsPost: ["Tiro al palo", R.shotPost],
  recoveries: ["Recuperación", R.positive], turnovers: ["Pérdida", R.muted],
  fouls: ["Falta cometida", R.negative], foulsReceived: ["Falta recibida", R.info],
  yellow: ["Amarilla", R.yellowCard], red: ["Roja", R.redCard],
};
export function chronologyHtml(m, { teamName = "Equipo", mode = "goals" } = {}) {
  const ev = [];
  let gf = 0, ga = 0;
  const halfLen = (h) => (h <= 2 ? (Number(m.halfLength) || 20) : (Number(m.overtimeLength) || 3)) * 60;
  [...(m.goalEvents || [])].filter((g) => typeof g.remaining === "number")
    .sort((a, b) => (Number(a.half) || 1) - (Number(b.half) || 1) || b.remaining - a.remaining)
    .forEach((g) => { if (g.type === "for") gf += 1; else ga += 1; if (mode === "goals") ev.push({ kind: "goal", side: g.type === "for" ? "L" : "R", half: Number(g.half) || 1, rem: g.remaining, g, score: `${gf}-${ga}` }); });
  if (mode === "other") {
    const add = (kind, x) => { if (OTHER[kind] && typeof x.remaining === "number") ev.push({ kind, side: "L", half: Number(x.half) || 1, rem: x.remaining, x }); };
    (m.disciplineEvents || []).forEach((d) => add(d.type, d));
    (m.zonedEvents || []).forEach((z) => { if (z.key !== "fouls" && z.key !== "foulsReceived") add(z.key, z); });
    (m.timeouts || []).forEach((t) => ev.push({ kind: "timeout", side: t.team === "for" ? "L" : "R", half: Number(t.half) || 1, rem: t.remaining }));
  }
  if (!ev.length) return "";
  ev.forEach((e) => { e.t = Math.max(0, halfLen(e.half) - (e.rem || 0)); });
  ev.sort((a, b) => a.half - b.half || a.t - b.t);

  const halves = [...new Set(ev.map((e) => e.half))];
  const scoreAt = (h) => { const lastG = ev.filter((e) => e.kind === "goal" && e.half <= h).pop(); return lastG ? lastG.score : "0-0"; };
  const card = (e) => {
    if (e.kind === "timeout") return `<div style="display:flex; align-items:center; gap:7px; font-size:10.5px; color:${R.inkSoft}; padding:3px 10px;">${icon("time", { size: 13, color: R.muted })}<span>Tiempo muerto${e.side === "R" ? " del rival" : ""}</span></div>`;
    if (e.kind !== "goal") {
      const [label, c] = OTHER[e.kind];
      const zone = e.x.zone ? PITCH_ZONE_LABEL[e.x.zone] || "" : "";
      const mouth = e.x.goalZone ? GOAL_MOUTH_LABEL[e.x.goalZone] || "" : "";
      return `<div style="display:flex; align-items:center; gap:8px; font-size:10.5px; color:${R.ink}; padding:3px 10px; border:1px solid ${R.lineSoft}; border-radius:8px;"><span style="flex-shrink:0; width:9px; height:9px; border-radius:${e.kind === "yellow" || e.kind === "red" ? "2px" : "50%"}; background:${c};"></span><span style="flex:1; min-width:0;"><b>${esc(label)}</b> · ${esc([e.x.playerNumber, e.x.playerName].filter((v) => v !== undefined && v !== null && v !== "").join(" "))}${zone || mouth ? `<span style="color:${R.muted};"> · ${esc([zone, mouth ? `portería: ${mouth.toLowerCase()}` : ""].filter(Boolean).join(" · "))}</span>` : ""}</span></div>`;
    }
    if (e.kind === "goal") {
      const isFor = e.side === "L";
      const c = isFor ? R.positive : R.negative;
      const who = isFor ? (e.g.ownGoal ? "Autogol del rival" : e.g.authorName || "Gol") : "Gol del rival";
      const sub = [phaseLabel(e.g.phase), isFor && e.g.assistName ? `asist. ${e.g.assistName}` : ""].filter(Boolean).join(" · ");
      return `<div style="display:flex; align-items:center; gap:8px; ${isFor ? "" : "flex-direction:row-reverse; text-align:right;"} background:${isFor ? R.positiveBg : R.negativeBg}; border:1px solid ${isFor ? R.positiveLine : R.negativeLine}; border-radius:10px; padding:7px 10px;">
        <span style="flex-shrink:0; display:inline-flex;">${ballIcon({ size: 15, color: c })}</span>
        <span style="flex:1; min-width:0;"><span style="display:block; font-size:11.5px; font-weight:800; color:${R.ink};">${esc(who)}</span>${sub ? `<span style="display:block; font-size:9.5px; color:${R.inkSoft};">${esc(sub)}</span>` : ""}</span>
        <span style="flex-shrink:0; font-size:12px; font-weight:800; color:${R.onDark}; background:${c}; border-radius:7px; padding:2px 8px;">${esc(e.score)}</span>
      </div>`;
    }
  };
  const rows = halves.map((h) => {
    const head = `<div data-pdf-block="true" style="display:flex; align-items:center; gap:10px; margin:${h === halves[0] ? 0 : 12}px 0 6px;">
        <span style="font-size:10px; font-weight:800; letter-spacing:0.4px; text-transform:uppercase; color:${R.inkSoft};">${esc(halfLabel(h))}</span>
        <span style="flex:1; height:1px; background:${R.line};"></span>
        <span style="font-size:10px; font-weight:700; color:${R.muted};">${mode === "goals" ? `Al final: ${esc(scoreAt(h))}` : `${ev.filter((e) => e.half === h).length} acciones`}</span>
      </div>`;
    const minute = (e) => `<div style="text-align:center;"><span style="display:inline-block; min-width:40px; font-size:11px; font-weight:800; color:${R.ink}; background:${R.bg}; border:1.5px solid ${R.faint}; border-radius:999px; padding:2px 8px;">${minuteOf(e.t)}</span><div style="font-size:8px; color:${R.subtle}; margin-top:1px;">${fmtClock(e.rem || 0)}</div></div>`;
    // Acciones: casi todas son nuestras, así que una sola columna con el minuto delante.
    if (mode === "other") return head + ev.filter((e) => e.half === h).map((e) => `<div data-pdf-block="true" style="display:grid; grid-template-columns:64px minmax(0,1fr); align-items:center; gap:8px; margin-bottom:4px;">${minute(e)}<div>${card(e)}</div></div>`).join("");
    const list = ev.filter((e) => e.half === h).map((e) => `<div data-pdf-block="true" style="display:grid; grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr); align-items:center; gap:8px; margin-bottom:5px;">
        <div>${e.side === "L" ? card(e) : ""}</div>
        <div style="text-align:center;"><span style="display:inline-block; min-width:40px; font-size:11px; font-weight:800; color:${R.ink}; background:${R.bg}; border:1.5px solid ${R.faint}; border-radius:999px; padding:2px 8px;">${minuteOf(e.t)}</span><div style="font-size:8px; color:${R.subtle}; margin-top:1px;">${fmtClock(e.rem || 0)}</div></div>
        <div>${e.side === "R" ? card(e) : ""}</div>
      </div>`).join("");
    return head + list;
  }).join("");
  return mode === "other" ? `<div>${rows}</div>` : `<div>
    <div data-pdf-block="true" style="display:grid; grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr); gap:8px; font-size:9.5px; font-weight:800; color:${R.muted}; text-transform:uppercase; letter-spacing:0.4px; margin-bottom:6px;">
      <span>${esc(teamName)}</span><span style="text-align:center;">Minuto</span><span style="text-align:right;">${esc(m.rivalName || "Rival")}</span>
    </div>
    ${rows}
  </div>`;
}
