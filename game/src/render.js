// render.js — all canvas art for Lantern Loop Grand Prix: the dusk harbor
// circuit (asphalt ribbon, kerbs, lanterns, houses, boats), karts with
// drivers and drift flames, item boxes and hazards, the HUD (position, lap,
// timer, item slot, minimap), title/countdown/pause screens and the podium.

import { WORLD, TOTAL_LAPS } from './track.js';
import { ITEM_DEFS } from './items.js';

export const VIEW_W = 1280, VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS","Segoe UI",sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,6,26,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// ---------------------------------------------------------------- world ----
function drawGround(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2c4a3e'); g.addColorStop(1, '#1d362c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown grass bands in world space.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = -400; x < WORLD.w + 400; x += 240) ctx.fillRect(x, -300, 120, WORLD.h + 600);
  // Harbor water along the south edge with lantern reflections.
  const wg = ctx.createLinearGradient(0, 1310, 0, WORLD.h + 200);
  wg.addColorStop(0, '#1d4e6b'); wg.addColorStop(1, '#0e2c47');
  ctx.fillStyle = wg;
  ctx.fillRect(-400, 1320, WORLD.w + 800, WORLD.h);
  ctx.strokeStyle = 'rgba(140,220,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173) % (WORLD.w + 200)) - 100;
    const y = 1350 + ((i * 67) % 150);
    const w = 26 + ((i * 31) % 40);
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(time * 1.4 + i) * 5, y);
    ctx.lineTo(x + w + Math.sin(time * 1.4 + i) * 5, y);
    ctx.stroke();
  }
  ctx.restore();
}

function ribbon(ctx, track, halfWidth, style) {
  const c = track.center;
  ctx.beginPath();
  for (let i = 0; i <= track.samples; i++) {
    const p = c[i % track.samples];
    const x = p.x + p.nx * halfWidth, y = p.y + p.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = track.samples; i >= 0; i--) {
    const p = c[i % track.samples];
    ctx.lineTo(p.x - p.nx * halfWidth, p.y - p.ny * halfWidth);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawTrack(ctx, track, anchors, time) {
  ctx.save();
  // Sand apron, kerb stripes, asphalt.
  ribbon(ctx, track, track.width / 2 + 34, '#c9a86a');
  ribbon(ctx, track, track.width / 2 + 15, '#e8e3d8');
  const c = track.center;
  for (let i = 0; i < track.samples; i += 6) {
    if ((i / 6) % 2) continue;
    const p = c[i], q = c[(i + 6) % track.samples];
    ctx.fillStyle = '#d63a2f';
    for (const side of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + p.nx * side * (track.width / 2 + 15), p.y + p.ny * side * (track.width / 2 + 15));
      ctx.lineTo(q.x + q.nx * side * (track.width / 2 + 15), q.y + q.ny * side * (track.width / 2 + 15));
      ctx.lineTo(q.x + q.nx * side * (track.width / 2), q.y + q.ny * side * (track.width / 2));
      ctx.lineTo(p.x + p.nx * side * (track.width / 2), p.y + p.ny * side * (track.width / 2));
      ctx.closePath(); ctx.fill();
    }
  }
  const ag = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  ag.addColorStop(0, '#4a4a58'); ag.addColorStop(0.5, '#3d3d4a'); ag.addColorStop(1, '#46424f');
  ribbon(ctx, track, track.width / 2, ag);
  // Center dashes + drift chevrons on tight bends.
  ctx.fillStyle = 'rgba(255,240,200,0.75)';
  for (let i = 0; i < track.samples; i += 16) {
    const p = c[i];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillRect(-9, -2.5, 18, 5);
    ctx.restore();
  }
  for (let i = 0; i < track.samples; i += 24) {
    const p = c[i];
    if (Math.abs(p.curve) < 0.55) continue;
    const side = p.curve > 0 ? -1 : 1;
    ctx.save();
    ctx.translate(p.x + p.nx * side * (track.width / 2 - 16), p.y + p.ny * side * (track.width / 2 - 16));
    ctx.rotate(p.angle);
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -11); ctx.lineTo(6, 0); ctx.lineTo(-8, 11);
    ctx.stroke();
    ctx.restore();
  }
  // Start/finish checker band + gantry posts.
  const s = c[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  const sq = 14;
  for (let r = 0; r < 2; r++) {
    for (let colI = 0; colI < Math.floor(track.width / sq); colI++) {
      ctx.fillStyle = (r + colI) % 2 ? '#14141c' : '#f5f2ea';
      ctx.fillRect(-sq + r * sq, -track.width / 2 + colI * sq, sq, sq);
    }
  }
  ctx.restore();
  drawScenery(ctx, anchors, time);
  ctx.restore();
}

function drawScenery(ctx, anchors, time) {
  for (const b of anchors.boats) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.s, b.s);
    ctx.fillStyle = ['#b5522f', '#2f6db5', '#3f9e63'][Math.floor(b.hue * 3)];
    ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(22, 15); ctx.lineTo(-22, 15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3ead8';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(0, -44); ctx.lineTo(24, -6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const h of anchors.houses) {
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.scale(h.s, h.s);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-26, -18 + 6, 56, 44);
    ctx.fillStyle = ['#e8dcc4', '#dcc7a8', '#e3cdbb'][Math.floor(h.hue * 3)];
    ctx.fillRect(-28, -20, 56, 44);
    ctx.fillStyle = ['#a63d2f', '#7a4a8c', '#2f6d8c'][Math.floor(h.hue * 3)];
    ctx.beginPath();
    ctx.moveTo(-34, -20); ctx.lineTo(0, -44); ctx.lineTo(34, -20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(-18, -6, 11, 13); ctx.fillRect(8, -6, 11, 13);
    ctx.restore();
  }
  for (const t of anchors.trees) {
    ctx.save(); ctx.translate(t.x, t.y); ctx.scale(t.s, t.s);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(5, 8, 26, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = t.hue < 0.3 ? '#7a4a6b' : '#2e6b46';
    for (const [ox, oy, r] of [[0, -8, 26], [-18, 4, 19], [18, 4, 19], [0, 8, 21]]) {
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,217,138,0.85)';
    ctx.beginPath(); ctx.arc(-8, -14, 3.4, 0, 7); ctx.arc(11, -4, 3, 0, 7); ctx.fill();
    ctx.restore();
  }
  // Paper lanterns on poles — the loop's namesake glow.
  for (let i = 0; i < anchors.lanterns.length; i++) {
    const L = anchors.lanterns[i];
    const flicker = 0.82 + 0.18 * Math.sin(time * 3.1 + i * 1.7);
    const glow = ctx.createRadialGradient(L.x, L.y, 2, L.x, L.y, 52);
    glow.addColorStop(0, `rgba(255,196,86,${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(L.x, L.y, 52, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(L.x, L.y + 20); ctx.lineTo(L.x, L.y - 6); ctx.stroke();
    ctx.fillStyle = i % 3 === 0 ? '#ff8a5c' : '#ffc456';
    ctx.beginPath(); ctx.ellipse(L.x, L.y - 14, 10, 13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,10,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(L.x, L.y - 14, 5.5, 13, 0, 0, 7); ctx.stroke();
  }
}

// ---------------------------------------------------------------- items ----
export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save(); ctx.translate(x, y);
  const s = size / 30;
  ctx.scale(s, s);
  if (item === 'banana') {
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -4, 13, 0.25 * Math.PI, 0.95 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, -13); ctx.lineTo(13, -19); ctx.stroke();
  } else if (item === 'rocket') {
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.quadraticCurveTo(10, -4, 8, 9);
    ctx.lineTo(-8, 9); ctx.quadraticCurveTo(-10, -4, 0, -17);
    ctx.fill();
    ctx.fillStyle = '#ffe3ec';
    ctx.beginPath(); ctx.arc(0, -4, 4.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(-5, 11); ctx.lineTo(0, 20); ctx.lineTo(5, 11);
    ctx.closePath(); ctx.fill();
  } else if (item === 'shield') {
    ctx.fillStyle = '#4dd8ff';
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(13, -10); ctx.lineTo(13, 2);
    ctx.quadraticCurveTo(13, 13, 0, 18);
    ctx.quadraticCurveTo(-13, 13, -13, 2);
    ctx.lineTo(-13, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawItemsAndHazards(ctx, state, time) {
  for (const oil of state.anchors.oil) {
    ctx.save(); ctx.translate(oil.x, oil.y);
    ctx.fillStyle = 'rgba(16,14,30,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, oil.r, oil.r * 0.72, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,220,0.5)';
    ctx.beginPath(); ctx.ellipse(-8, -5, 12, 6, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(80,200,255,0.4)';
    ctx.beginPath(); ctx.ellipse(9, 6, 9, 4.5, 0.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const cone of state.anchors.cones) {
    const tipped = cone.hit > 0;
    ctx.save(); ctx.translate(cone.x, cone.y);
    if (tipped) ctx.rotate(1.25);
    ctx.fillStyle = '#e8590c';
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(10, 10); ctx.lineTo(-10, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-6.5, -2, 13, 5);
    ctx.fillStyle = '#c24e02';
    ctx.fillRect(-12, 10, 24, 4);
    ctx.restore();
  }
  for (const peel of state.peels) {
    ctx.save(); ctx.translate(peel.x, peel.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(2, 4, 13, 6, 0, 0, 7); ctx.fill();
    drawItemIcon(ctx, 'banana', 0, 2, 30);
    ctx.restore();
  }
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3 + box.bob) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, 'rgba(255,220,120,0.55)');
    glow.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(time * 2 + box.bob) * 0.16);
    const bg = ctx.createLinearGradient(-17, -17, 17, 17);
    bg.addColorStop(0, '#ffe066'); bg.addColorStop(0.5, '#ffb43e'); bg.addColorStop(1, '#ff8a3d');
    ctx.fillStyle = bg;
    roundRect(ctx, -17, -17, 34, 34, 7); ctx.fill();
    ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 2.5;
    roundRect(ctx, -17, -17, 34, 34, 7); ctx.stroke();
    text(ctx, '?', 0, 1, 27, '#7a3b00', 'center', 900);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- karts ----
function drawKart(ctx, kart, time, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground shadow + shield bubble under the body rotation.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 7, 24, 15, kart.angle, 0, 7); ctx.fill();
  if (kart.shieldTime > 0) {
    const pulse = 34 + Math.sin(time * 6) * 2.5;
    ctx.fillStyle = 'rgba(77,216,255,0.16)';
    ctx.strokeStyle = 'rgba(77,216,255,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, pulse, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.rotate(kart.angle);
  const squash = 1 - kart.squash * 0.14;
  ctx.scale(1 / squash, squash);
  // Drift sparks / boost flames behind the kart.
  if (kart.boostTime > 0) {
    const flame = 26 + Math.random() * 16 + (kart.boostTier === 2 ? 14 : 0);
    for (const oy of [-8, 8]) {
      const fg = ctx.createLinearGradient(-20, oy, -20 - flame, oy);
      fg.addColorStop(0, '#fff3bf'); fg.addColorStop(0.4, '#ff922b'); fg.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-19, oy - 5); ctx.lineTo(-20 - flame, oy); ctx.lineTo(-19, oy + 5);
      ctx.closePath(); ctx.fill();
    }
  } else if (kart.drifting) {
    const tier = kart.driftCharge > 1.5 ? '#4dd8ff' : kart.driftCharge > 0.55 ? '#ffb43e' : '#ffe8a3';
    ctx.fillStyle = tier;
    for (let i = 0; i < 7; i++) {
      const px = -20 - Math.random() * 18, py = (Math.random() - 0.5) * 26;
      ctx.beginPath(); ctx.arc(px, py, 2 + Math.random() * 2.4, 0, 7); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#17171f';
  for (const [wx, wy] of [[13, -15], [13, 15], [-13, -16], [-13, 16]]) {
    roundRect(ctx, wx - 7, wy - 4.5, 14, 9, 3); ctx.fill();
    ctx.fillStyle = '#3a3a46';
    ctx.fillRect(wx - 2, wy - 4.5, 4, 9);
    ctx.fillStyle = '#17171f';
  }
  // Body: nose, side pods, seat, spoiler.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.quadraticCurveTo(22, -13, 6, -14);
  ctx.lineTo(-14, -15);
  ctx.quadraticCurveTo(-22, -15, -22, -7);
  ctx.lineTo(-22, 7);
  ctx.quadraticCurveTo(-22, 15, -14, 15);
  ctx.lineTo(6, 14);
  ctx.quadraticCurveTo(22, 13, 26, 0);
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.quadraticCurveTo(18, -7, 8, -7);
  ctx.lineTo(8, 7); ctx.quadraticCurveTo(18, 7, 26, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, -16, -11, 20, 22, 6); ctx.fill();          // cockpit
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -26, -17, 7, 34, 3); ctx.fill();           // spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(15, 0, 5.5, 0, 7); ctx.fill();  // number roundel
  text(ctx, String(kart.slot + 1), 15, 0.5, 9, '#22222e', 'center', 900);
  // Driver: suit, helmet with visor, arms to the wheel.
  ctx.strokeStyle = kart.body; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(5, -5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 7); ctx.lineTo(5, 5); ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.arc(-5, 0, 9.5, 0, 7); ctx.fill();  // helmet
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-5, 0, 9.5, -0.7, 0.7); ctx.lineTo(-5, 0); ctx.fill();
  ctx.fillStyle = '#1b2432';
  roundRect(ctx, 0, -6, 6, 12, 3); ctx.fill();             // visor
  ctx.restore();
  // Name plate + player marker.
  if (kart.hidePlate) { /* podium portrait: label drawn by caller */ }
  else if (!isPlayer) text(ctx, kart.name, kart.x, kart.y - 34, 14, 'rgba(255,255,255,0.92)', 'center', 700);
  else {
    ctx.save();
    ctx.translate(kart.x, kart.y - 40 + Math.sin(time * 5) * 3);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(-9, -4); ctx.lineTo(9, -4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ HUD ----
function drawMinimap(ctx, state) {
  const x0 = VIEW_W - 252, y0 = 18, w = 234, h = 150;
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,34,0.62)';
  roundRect(ctx, x0, y0, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,86,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, w, h, 12); ctx.stroke();
  const sx = (x) => x0 + 12 + (x / WORLD.w) * (w - 24);
  const sy = (y) => y0 + 10 + (y / WORLD.h) * (h - 20);
  ctx.beginPath();
  state.track.center.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath();
  ctx.strokeStyle = '#e8e3d8'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#4a4a58'; ctx.lineWidth = 4; ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.slot === 0 ? '#fff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = kart.slot === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.slot === 0 ? 6 : 4.4, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHUD(ctx, state) {
  const p = state.karts[0];
  // Position + lap, top-left.
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,34,0.62)';
  roundRect(ctx, 18, 18, 218, 104, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,86,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, 18, 18, 218, 104, 12); ctx.stroke();
  const suffix = ['st', 'nd', 'rd'][p.place - 1] || 'th';
  text(ctx, `${p.place}`, 44, 62, 58, '#ffd23e', 'left', 900);
  text(ctx, suffix, 44 + (p.place > 9 ? 66 : 38), 78, 24, '#ffd98a', 'left', 800);
  text(ctx, `/ ${state.karts.length}`, 150, 78, 20, 'rgba(255,255,255,0.75)', 'left', 700);
  text(ctx, `LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 40, 108, 21, '#ffffff', 'left', 800);
  // Timer block, top-center.
  ctx.fillStyle = 'rgba(14,10,34,0.62)';
  roundRect(ctx, VIEW_W / 2 - 130, 18, 260, 62, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,86,0.5)';
  roundRect(ctx, VIEW_W / 2 - 130, 18, 260, 62, 12); ctx.stroke();
  text(ctx, fmtTime(state.raceTime), VIEW_W / 2, 40, 30, '#ffffff', 'center', 900);
  text(ctx, `BEST LAP  ${fmtTime(p.bestLap)}`, VIEW_W / 2, 66, 15, '#ffd98a', 'center', 700);
  drawMinimap(ctx, state);
  // Item slot, bottom-left.
  ctx.fillStyle = 'rgba(14,10,34,0.68)';
  roundRect(ctx, 18, VIEW_H - 116, 98, 98, 14); ctx.fill();
  ctx.strokeStyle = p.item ? ITEM_DEFS[p.item].color : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  roundRect(ctx, 18, VIEW_H - 116, 98, 98, 14); ctx.stroke();
  if (p.item) {
    drawItemIcon(ctx, p.item, 67, VIEW_H - 72, 58);
    text(ctx, 'E / ENTER', 67, VIEW_H - 30, 13, '#ffd98a', 'center', 800);
  } else {
    text(ctx, 'ITEM', 67, VIEW_H - 76, 16, 'rgba(255,255,255,0.45)', 'center', 800);
    text(ctx, 'grab a ?', 67, VIEW_H - 52, 13, 'rgba(255,255,255,0.4)', 'center', 600);
  }
  // Speed + drift charge, bottom-right.
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  text(ctx, `${kmh}`, VIEW_W - 118, VIEW_H - 58, 52, '#ffffff', 'right', 900);
  text(ctx, 'km/h', VIEW_W - 104, VIEW_H - 44, 17, '#ffd98a', 'left', 700);
  if (p.drifting || p.boostTime > 0) {
    const frac = p.boostTime > 0 ? 1 : Math.min(1, p.driftCharge / 1.5);
    ctx.fillStyle = 'rgba(14,10,34,0.65)';
    roundRect(ctx, VIEW_W - 268, VIEW_H - 116, 240, 20, 9); ctx.fill();
    ctx.fillStyle = p.boostTime > 0 ? '#ff6b35' : p.driftCharge > 1.5 ? '#4dd8ff' : '#ffb43e';
    roundRect(ctx, VIEW_W - 264, VIEW_H - 112, 232 * frac, 12, 6); ctx.fill();
    text(ctx, p.boostTime > 0 ? 'BOOST!' : 'DRIFT', VIEW_W - 148, VIEW_H - 132, 16, '#ffd98a', 'center', 900);
  }
  if (p.offTrack && state.phase === 'race') {
    text(ctx, 'OFF TRACK — sand slows you down', VIEW_W / 2, VIEW_H - 34, 17, '#ffd98a', 'center', 700);
  }
  ctx.restore();
}

function drawToast(ctx, state) {
  if (!state.toast || state.time > state.toast.until) return;
  const a = Math.min(1, (state.toast.until - state.time) / 0.4);
  ctx.save();
  ctx.globalAlpha = a;
  text(ctx, state.toast.text, VIEW_W / 2, 150, 34, state.toast.color || '#ffd23e', 'center', 900);
  ctx.restore();
}

// --------------------------------------------------------------- screens ---
function drawTitle(ctx, state) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(24,14,52,0.30)');
  g.addColorStop(0.55, 'rgba(24,14,52,0.08)');
  g.addColorStop(1, 'rgba(16,10,38,0.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'LANTERN LOOP', VIEW_W / 2, 118, 84, '#ffd23e', 'center', 900);
  text(ctx, 'G R A N D   P R I X', VIEW_W / 2, 182, 40, '#ffffff', 'center', 900);
  text(ctx, '3 laps around the dusk harbor  ·  8 karts  ·  drift, boost, outsmart the pack',
    VIEW_W / 2, 226, 20, '#ffe3ec', 'center', 600);
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', VIEW_W / 2, VIEW_H - 128, 30, '#ffffff', 'center', 900);
  ctx.globalAlpha = 1;
  text(ctx, 'Drive  Arrows / WASD      Drift  Shift / Space (hold in corners, release for boost)',
    VIEW_W / 2, VIEW_H - 84, 18, '#ffd98a', 'center', 700);
  text(ctx, 'Item  E / Enter      Pause  P      Restart  R      Sound  M',
    VIEW_W / 2, VIEW_H - 54, 18, '#ffd98a', 'center', 700);
  ctx.restore();
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,34,0.28)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const frac = state.countdown - Math.floor(state.countdown);
  const scale = 1 + frac * 0.35;
  ctx.translate(VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.scale(scale, scale);
  text(ctx, state.countdown > 0.05 ? String(Math.max(1, n)) : 'GO!', 0, 0, 150,
    state.countdown > 0.05 ? '#ffffff' : '#7bf59a', 'center', 900);
  ctx.restore();
  text(ctx, 'Hold GAS for a launch boost — but not too early!', VIEW_W / 2, VIEW_H - 90, 19, '#ffd98a', 'center', 700);
}

function drawResults(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,10,38,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const order = state.results;
  const player = state.karts[0];
  text(ctx, player.place === 1 ? 'YOU WIN THE LANTERN LOOP!' : `FINISHED ${player.place}${['st', 'nd', 'rd'][player.place - 1] || 'th'}`,
    VIEW_W / 2, 84, 52, player.place === 1 ? '#ffd23e' : '#ffffff', 'center', 900);
  // Podium blocks for the top three.
  const podiumX = [VIEW_W / 2, VIEW_W / 2 - 210, VIEW_W / 2 + 210];
  const podiumH = [150, 104, 76];
  const medals = ['#ffd23e', '#d7dde8', '#e8a05c'];
  for (let i = 0; i < 3; i++) {
    const kart = order[i];
    if (!kart) continue;
    const x = podiumX[i], base = 448, h = podiumH[i];
    ctx.fillStyle = i === 0 ? '#8a6d1f' : '#4a4468';
    roundRect(ctx, x - 86, base - h, 172, h, 8); ctx.fill();
    ctx.fillStyle = medals[i];
    ctx.beginPath(); ctx.arc(x, base - h + 30, 19, 0, 7); ctx.fill();
    text(ctx, String(i + 1), x, base - h + 31, 24, '#2b2118', 'center', 900);
    // Kart portrait on the step.
    const ghost = { ...kart, x, y: base - h - 34, angle: -0.5, boostTime: 0, drifting: false, shieldTime: 0, squash: 0, hidePlate: true };
    drawKart(ctx, ghost, state.time, false);
    text(ctx, kart.name, x, base - h - 84, 24, kart.slot === 0 ? '#ffd23e' : '#ffffff', 'center', 900);
    text(ctx, fmtTime(kart.finishTime), x, base - h + 64, 18, '#ffe9b8', 'center', 700);
  }
  // Full classification.
  order.forEach((kart, i) => {
    const y = 486 + i * 23;
    const x = VIEW_W / 2 - 230;
    ctx.fillStyle = kart.body;
    roundRect(ctx, x, y - 9, 20, 18, 4); ctx.fill();
    text(ctx, `${i + 1}.  ${kart.name}`, x + 32, y, 19,
      kart.slot === 0 ? '#ffd23e' : '#ffffff', 'left', kart.slot === 0 ? 900 : 700);
    text(ctx, kart.finishTime ? fmtTime(kart.finishTime) : 'DNF', x + 460, y, 19, '#ffd98a', 'right', 700);
  });
  text(ctx, 'PRESS R OR ENTER TO RACE AGAIN', VIEW_W / 2, VIEW_H - 26, 20, '#ffffff', 'center', 900);
  ctx.restore();
}

// ----------------------------------------------------------------- frame ---
export function render(ctx, state) {
  const p = state.karts[0];
  let camX, camY, zoom = 1;
  if (state.phase === 'title') {
    // Slow orbit over the start grid so the cover shot shows track + karts.
    const t = state.time * 0.05;
    camX = p.x - VIEW_W / 2 + Math.sin(t) * 60;
    camY = p.y - VIEW_H / 2 - 90 + Math.cos(t * 0.8) * 30;
  } else {
    const lookX = Math.cos(p.angle) * Math.min(120, Math.abs(p.speed) * 0.3);
    const lookY = Math.sin(p.angle) * Math.min(120, Math.abs(p.speed) * 0.3);
    camX = p.x + lookX - VIEW_W / 2;
    camY = p.y + lookY - VIEW_H / 2;
    zoom = p.boostTime > 0 ? 0.94 : 1;
  }
  const cam = { x: camX, y: camY };
  // Dusk sky wash at the frame edges.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#241547'); sky.addColorStop(1, '#191038');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (zoom !== 1) {
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-VIEW_W / 2, -VIEW_H / 2);
  }
  drawGround(ctx, cam, state.time);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, state.track, state.anchors, state.time);
  drawItemsAndHazards(ctx, state, state.time);
  // Skid marks fade under the karts.
  for (const m of state.skidMarks) {
    ctx.fillStyle = `rgba(20,18,28,${0.4 * m.life})`;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, 7, 4, m.angle, 0, 7); ctx.fill();
  }
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time, kart.slot === 0);
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.restore();
  // Warm vignette for the dusk mood.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vg.addColorStop(0, 'rgba(255,150,60,0)');
  vg.addColorStop(1, 'rgba(30,10,60,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'results') drawResults(ctx, state);
  else {
    drawHUD(ctx, state);
    drawToast(ctx, state);
    if (state.phase === 'countdown') drawCountdown(ctx, state);
    if (state.phase === 'paused') {
      ctx.fillStyle = 'rgba(16,10,38,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 30, 64, '#ffffff', 'center', 900);
      text(ctx, 'P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 30, 21, '#ffd98a', 'center', 700);
    }
  }
}
