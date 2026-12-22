// karts.js — kart physics (grip, drift charge, boost tiers, spin-outs),
// the seven AI rivals with seeded skill/lines, and race-progress tracking
// that only counts a lap when the checkpoints were driven in order.

import { nearestOnTrack, pointAt, gridSlot, TOTAL_LAPS } from './track.js';

export const RACERS = [
  { name: 'YOU',        body: '#e63b2e', trim: '#ffd23e', skill: 1.0,  line: 0 },
  { name: 'Mira',       body: '#2e9be6', trim: '#ffffff', skill: 0.985, line: -26 },
  { name: 'Bram',       body: '#37b24d', trim: '#ffe066', skill: 0.972, line: 24 },
  { name: 'Sable',      body: '#7048e8', trim: '#e5dbff', skill: 0.960, line: -8 },
  { name: 'Pip',        body: '#f08c00', trim: '#fff3bf', skill: 0.948, line: 34 },
  { name: 'Odette',     body: '#e64980', trim: '#ffe3ec', skill: 0.936, line: -36 },
  { name: 'Kaito',      body: '#0ca678', trim: '#c3fae8', skill: 0.925, line: 10 },
  { name: 'Rook',       body: '#495057', trim: '#ffd43b', skill: 0.912, line: -16 },
];

const MAX_SPEED = 392;          // world units / second on asphalt
const ACCEL = 300;
const BRAKE = 460;
const REVERSE_MAX = -110;
const TURN = 2.55;              // rad/s at full lock
const DRIFT_TURN = 3.5;

export function makeKart(track, slot, rng) {
  const g = gridSlot(track, slot);
  const def = RACERS[slot];
  return {
    slot, name: def.name, body: def.body, trim: def.trim,
    skill: def.skill * (0.995 + rng() * 0.01), line: def.line + (rng() - 0.5) * 14,
    x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
    index: g.index, lateral: g.lateral, progress: -14 - Math.floor(slot / 2) * 13,
    lap: 1, lapStart: 0, bestLap: null, lastLap: null, finished: false, finishTime: null,
    drifting: false, driftCharge: 0, driftDir: 0, boostTime: 0, boostTier: 0,
    spinTime: 0, shieldTime: 0, item: null, itemCooldown: 0,
    offTrack: false, wheelSpin: 0, squash: 0, aiWobble: rng() * Math.PI * 2,
    place: slot + 1,
  };
}

// input: {throttle:-1..1, steer:-1..1, drift:bool}
export function stepKart(track, kart, input, dt, raceTime) {
  const fwdX = Math.cos(kart.angle), fwdY = Math.sin(kart.angle);
  let fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
  const latX = -fwdY, latY = fwdX;
  let latSpeed = kart.vx * latX + kart.vy * latY;

  const near = nearestOnTrack(track, kart.x, kart.y, kart.index);
  kart.index = near.index;
  kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > track.width / 2 + 6;

  // --- progress / lap validation -------------------------------------------
  // Progress only moves by the sample delta actually driven (clamped), so
  // cutting the infield cannot bank a lap: you must pass every sector.
  const prevIdx = ((Math.round(kart.progress) % track.samples) + track.samples) % track.samples;
  let delta = near.index - prevIdx;
  if (delta > track.samples / 2) delta -= track.samples;
  if (delta < -track.samples / 2) delta += track.samples;
  delta = Math.max(-26, Math.min(26, delta));
  const beforeLap = Math.floor(kart.progress / track.samples);
  kart.progress += delta;
  const afterLap = Math.floor(kart.progress / track.samples);
  if (afterLap > beforeLap && kart.progress > 0) {
    const lapTime = raceTime - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 8) {
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStart = raceTime;
    kart.lap = afterLap + 1;
    if (afterLap >= TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = raceTime;
    }
  }

  // --- steering & drift ------------------------------------------------------
  const spinning = kart.spinTime > 0;
  if (spinning) {
    kart.spinTime -= dt;
    kart.angle += 11 * dt * (kart.spinTime > 0.25 ? 1 : 0.4);
    fwdSpeed *= Math.pow(0.12, dt);
    latSpeed *= Math.pow(0.12, dt);
  } else {
    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 130);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwdSpeed > 165;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(input.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || fwdSpeed < 110) {
        // Release: charged drift becomes a boost.
        if (kart.driftCharge > 0.55) {
          kart.boostTier = kart.driftCharge > 1.5 ? 2 : 1;
          kart.boostTime = kart.boostTier === 2 ? 1.25 : 0.75;
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge += dt * (0.75 + Math.abs(input.steer) * 0.45);
        kart.angle += kart.driftDir * DRIFT_TURN * (0.62 + 0.38 * Math.abs(input.steer)) * speedFactor * dt;
      }
    }
    if (!kart.drifting) {
      const reverseFlip = fwdSpeed < -4 ? -1 : 1;
      kart.angle += input.steer * TURN * speedFactor * reverseFlip * dt;
    }
  }

  // --- longitudinal ----------------------------------------------------------
  const boosting = kart.boostTime > 0;
  if (boosting) kart.boostTime -= dt;
  let cap = MAX_SPEED * (kart.slot === 0 ? 1 : kart.skill);
  if (boosting) cap += kart.boostTier === 2 ? 215 : 150;
  if (kart.offTrack && !boosting) cap = Math.min(cap, 168);   // sand & grass drag
  if (!spinning) {
    if (input.throttle > 0) {
      const push = ACCEL * input.throttle * (kart.offTrack ? 0.55 : 1);
      fwdSpeed += push * dt * Math.max(0.12, 1 - fwdSpeed / (cap * 1.22));
    } else if (input.throttle < 0) {
      if (fwdSpeed > 12) fwdSpeed -= BRAKE * dt;
      else fwdSpeed = Math.max(REVERSE_MAX, fwdSpeed - ACCEL * 0.6 * dt);
    }
    if (boosting) fwdSpeed += 520 * dt;
  }
  // Drag toward the cap, rolling resistance, lateral grip.
  if (fwdSpeed > cap) fwdSpeed -= (fwdSpeed - cap) * Math.min(1, 1.7 * dt);
  fwdSpeed -= fwdSpeed * 0.22 * dt;
  const grip = kart.drifting ? 2.1 : 9.5;
  latSpeed -= latSpeed * Math.min(1, grip * dt);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwdSpeed - nfy * latSpeed;
  kart.vy = nfy * fwdSpeed + nfx * latSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwdSpeed;
  kart.wheelSpin += fwdSpeed * dt * 0.09;
  kart.squash = Math.max(0, kart.squash - dt * 5);
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  if (kart.itemCooldown > 0) kart.itemCooldown -= dt;
  return { boosting, spinning };
}

// AI driver: aim at a lookahead point on its racing line, brake for curvature,
// drift the tight bends, and rubber-band very gently so the pack stays honest.
export function aiInput(track, kart, playerProgress, dt, raceTime) {
  const look = 26 + Math.abs(kart.speed) * 0.11;
  const wobble = Math.sin(raceTime * 0.35 + kart.aiWobble) * 13;
  const target = pointAt(track, kart.index + look, kart.line + wobble);
  let want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const curveAhead = Math.abs(pointAt(track, kart.index + 34, 0).curve);
  const cornerCap = MAX_SPEED * kart.skill * (curveAhead > 0.85 ? 0.52 : curveAhead > 0.5 ? 0.72 : 1.02);
  const gap = playerProgress - kart.progress;      // + when AI trails player
  const band = Math.max(-0.035, Math.min(0.05, gap / 9000));
  const throttle = kart.speed < cornerCap * (1 + band) ? 1 : (kart.speed > cornerCap * 1.12 ? -0.6 : 0.25);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const drift = curveAhead > 0.62 && kart.speed > 230 && Math.abs(steer) > 0.4;
  return { throttle, steer, drift };
}

// Kart-to-kart bumps: soft circle push-apart with a squash, no tunneling.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = 34;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2), push = (min - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        a.squash = b.squash = 1;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
          b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
        }
      }
    }
  }
}

export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((k, i) => { k.place = i + 1; });
  return order;
}
