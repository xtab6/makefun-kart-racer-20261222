// track.js — the Lantern Loop harbor circuit: a closed Catmull-Rom spline
// sampled into a centerline, with surface tests, checkpoints and scenery
// anchors (lanterns, item boxes, oil, cones) placed along it.

export const TRACK_WIDTH = 168;          // drivable asphalt, world units
export const SAMPLES = 720;              // centerline samples per lap
export const TOTAL_LAPS = 3;

// Control points of the harbor loop (world units). The start/finish straight
// runs along the south quay; the north side climbs past the lighthouse bend.
const CONTROL = [
  [420, 1180], [900, 1240], [1420, 1220], [1880, 1120], [2140, 880],
  [2060, 600], [1760, 470], [1820, 250], [1500, 140], [1080, 210],
  [820, 110], [520, 230], [560, 500], [330, 700], [300, 960],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  while (pts.length > SAMPLES) pts.pop();
  while (pts.length < SAMPLES) pts.push(pts[pts.length - 1].slice());
  const center = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % SAMPLES];
    const [px, py] = pts[(i - 1 + SAMPLES) % SAMPLES];
    let tx = nx - px, ty = ny - py;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, angle: Math.atan2(ty, tx) };
  });
  // Curvature per sample (heading change over a short window) drives AI
  // braking and the drift-hint chevrons painted on the tight bends.
  for (let i = 0; i < SAMPLES; i++) {
    const a = center[(i + 14) % SAMPLES].angle, b = center[i].angle;
    let d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    center[i].curve = d;
  }
  return { center, width: TRACK_WIDTH, samples: SAMPLES };
}

// Nearest centerline sample to (x,y), searching a window around `hint` so a
// kart can never teleport its progress across the infield.
export function nearestOnTrack(track, x, y, hint) {
  const c = track.center, N = track.samples;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % N + N) % N;
    const dx = x - c[i].x, dy = y - c[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = c[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, dist: Math.sqrt(bestD) };
}

export function pointAt(track, index, lateral) {
  const N = track.samples;
  const p = track.center[((Math.round(index) % N) + N) % N];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, curve: p.curve };
}

// Deterministic scenery + gameplay anchors, derived from the spline so the
// circuit dressing always hugs the road.
export function buildAnchors(track) {
  const lanterns = [], trees = [], houses = [], boats = [];
  for (let i = 0; i < track.samples; i += 18) {
    const side = (i / 18) % 2 === 0 ? 1 : -1;
    lanterns.push(pointAt(track, i, side * (track.width / 2 + 26)));
  }
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 90; i++) {
    const idx = Math.floor(rnd() * track.samples);
    const side = rnd() < 0.5 ? -1 : 1;
    const lat = side * (track.width / 2 + 125 + rnd() * 240);
    const p = pointAt(track, idx, lat);
    if (p.x < 60 || p.y < 40 || p.x > 2380 || p.y > 1460) continue;
    if (rnd() < 0.62) trees.push({ ...p, s: 0.8 + rnd() * 0.9, hue: rnd() });
    else houses.push({ ...p, s: 0.85 + rnd() * 0.7, hue: rnd(), rot: p.angle });
  }
  for (let i = 0; i < 9; i++) {
    boats.push({ x: 120 + rnd() * 2200, y: 1330 + rnd() * 130, s: 0.7 + rnd() * 0.8, hue: rnd() });
  }
  // Item-box rows across the road at four places, plus pre-placed hazards.
  const itemRows = [90, 265, 430, 610].map((idx) =>
    [-52, 0, 52].map((lat) => ({ ...pointAt(track, idx, lat), index: idx, lateral: lat })));
  const oil = [170, 355, 520, 665].map((idx, i) =>
    ({ ...pointAt(track, idx, i % 2 ? 34 : -30), index: idx, r: 30 }));
  const cones = [];
  for (const idx of [128, 300, 478, 648]) {
    for (const lat of [-64, 64]) cones.push({ ...pointAt(track, idx, lat), index: idx, hit: 0 });
  }
  return { lanterns, trees, houses, boats, itemRows, oil, cones };
}

// Start grid: two staggered columns behind the line (sample 0), pole on the
// inside. Slot 0 is the player.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const index = track.samples - 14 - row * 13;
  const lateral = col === 0 ? -38 : 38;
  const p = pointAt(track, index, lateral);
  return { ...p, index: ((index % track.samples) + track.samples) % track.samples, lateral };
}

export const WORLD = { w: 2440, h: 1520 };
