// Swing-arrow encoding. All visual constants live here so they are easy to tune.
import { COLORS } from './parties.js';

export const ARROW = {
  /** Fixed upward tilt, degrees above horizontal ("rising toward a side"). */
  ANGLE_DEG: 35,
  /** Extra tilt per point of swing (0 = constant angle). Kept at 0: angle is not a data channel. */
  ANGLE_PER_PT: 0,
  /** Swing (percentage points) at which length stops growing. 2026 swings are large (median booth 2PP swing
   *  ~16 pts; One Nation primary p90 ~40 pts), so 30 keeps most arrows unsaturated. One scale for every metric. */
  CAP: 30,
  /** Screen pixels for a swing >= CAP. Same at every zoom. */
  MAX_LEN: 60,
  MAX_LEN_MOBILE: 44,
  /** Minimum drawn length so tiny swings still read as a direction. */
  MIN_LEN: 3,
  /** Stroke width grows gently with formal votes: W_MIN + (W_MAX - W_MIN) * sqrt(votes / V_REF). */
  W_MIN: 1.1,
  W_MAX: 3.8,
  V_REF: 12000,
  /** Primary mode: losses are drawn lighter than gains. */
  LOSS_ALPHA: 0.5,
  GAIN_ALPHA: 0.95,
  /** Zoom at which "auto" switches from district arrows to booth arrows. */
  AUTO_BOOTH_ZOOM: 9.2
};

export const arrowLength = (abs, maxLen) => (abs == null ? 0 : Math.max(ARROW.MIN_LEN, (Math.min(abs, ARROW.CAP) / ARROW.CAP) * maxLen));
export const strokeWidth = (votes) => Math.min(ARROW.W_MAX, ARROW.W_MIN + (ARROW.W_MAX - ARROW.W_MIN) * Math.sqrt(Math.max(0, votes) / ARROW.V_REF));

/** Value whose sign is the arrow direction (+ = right). 2PP: + = swing to Coalition. Primary: + = gain. */
export const boothValue = (p, metric) => (metric === 'top' ? p.ts : metric === '2pp' ? p.t : p['s' + metric]) ?? null;
export const districtValue = (d, metric) => (metric === 'top' ? d.top?.swing : metric === '2pp' ? d.tpp?.swing : d.swing?.[metric]) ?? null;
/** Party an arrow belongs to in 'top' mode (colour = the party gaining most). */
export const boothParty = (p, metric) => (metric === 'top' ? p.tc : null);
export const districtParty = (d, metric) => (metric === 'top' ? d.top?.code : null);

export function arrowStyle(value, metric, party = null) {
  if (metric === 'top') return { color: COLORS[party] ?? COLORS.OTH, alpha: ARROW.GAIN_ALPHA };
  if (metric === '2pp') return { color: value >= 0 ? COLORS.COAL : COLORS.ALP, alpha: ARROW.GAIN_ALPHA };
  return { color: COLORS[metric], alpha: value >= 0 ? ARROW.GAIN_ALPHA : ARROW.LOSS_ALPHA };
}

/**
 * Draw one arrow whose tail sits at (x, y). Returns the tip, for hit testing.
 * A 2px white halo under each arrow keeps overlapping arrows legible.
 */
export function drawArrow(ctx, x, y, value, metric, width, maxLen, highlight = false, party = null) {
  const dir = value >= 0 ? 1 : -1;
  const len = arrowLength(Math.abs(value), maxLen);
  const ang = ((ARROW.ANGLE_DEG + ARROW.ANGLE_PER_PT * Math.min(Math.abs(value), ARROW.CAP)) * Math.PI) / 180;
  const tx = x + dir * len * Math.cos(ang);
  const ty = y - len * Math.sin(ang);
  const head = Math.min(len * 0.6, 4 + width * 1.6);
  const back = Math.atan2(ty - y, tx - x);
  const hx1 = tx - head * Math.cos(back - 0.5), hy1 = ty - head * Math.sin(back - 0.5);
  const hx2 = tx - head * Math.cos(back + 0.5), hy2 = ty - head * Math.sin(back + 0.5);
  const { color, alpha } = arrowStyle(value, metric, party);
  const w = highlight ? width + 1.5 : width;

  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx - dir * 0.5 * Math.cos(ang) * head * 0.6, ty + 0.5 * Math.sin(ang) * head * 0.6);
  };
  const headPath = () => {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx1, hy1);
    ctx.lineTo(hx2, hy2);
    ctx.closePath();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // halo
  ctx.globalAlpha = highlight ? 1 : 0.85;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = w + 2.5;
  path(); ctx.stroke();
  headPath(); ctx.lineWidth = 2.5; ctx.stroke();
  // arrow
  ctx.globalAlpha = highlight ? 1 : alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = w;
  path(); ctx.stroke();
  headPath(); ctx.fill();
  if (highlight) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1; headPath(); ctx.stroke(); }
  ctx.globalAlpha = 1;
  return [tx, ty];
}
