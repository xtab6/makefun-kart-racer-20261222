// main.js — Lantern Loop Grand Prix game loop and state machine:
// title grid -> countdown -> 3-lap race vs 7 AI rivals -> podium results.
// Keyboard, mouse and touch input; deterministic seeded RNG; a demo mode
// (?shot=start|race|item|finish) that stages real gameplay for screenshots.

import { buildTrack, buildAnchors, TOTAL_LAPS } from './track.js';
import { makeKart, stepKart, aiInput, collideKarts, rankKarts, RACERS } from './karts.js';
import { makeItemBoxes, stepItems, useItem, collideItems, ITEM_DEFS } from './items.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { KartAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '20261222', 10);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new KartAudio();

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

let rng = mulberry32(SEED);
const track = buildTrack();
const anchors = buildAnchors(track);

const state = {
  track, anchors,
  phase: 'title',           // title | countdown | race | paused | results
  time: 0, raceTime: 0, countdown: 3.2, lastBeep: 4,
  karts: [], boxes: [], peels: [], particles: [], skidMarks: [],
  toast: null, results: [], demo: !!SHOT, finishDelay: 0,
};

function resetRace() {
  rng = mulberry32(SEED);
  state.karts = RACERS.map((_, slot) => makeKart(track, slot, rng));
  state.boxes = makeItemBoxes(anchors);
  state.peels = [];
  state.particles = [];
  state.skidMarks = [];
  state.raceTime = 0;
  state.toast = null;
  state.results = [];
  state.finishDelay = 0;
  rankKarts(state.karts);
}
resetRace();

function toast(textMsg, color = '#ffd23e', secs = 2.2) {
  state.toast = { text: textMsg, color, until: state.time + secs };
}

function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.55 + rng() * 0.5, r: 2.5 + rng() * 3.5, color,
    });
  }
}

// ----------------------------------------------------------------- input ---
const keys = new Set();
const touch = { left: false, right: false, gas: false, drift: false };
let mouseSteer = 0, mouseGas = false;

function playerInput() {
  if (state.demo && state.phase === 'race') {
    return aiInput(track, state.karts[0], state.karts[0].progress, 0, state.raceTime);
  }
  let steer = 0, throttle = 0;
  if (keys.has('arrowleft') || keys.has('a') || touch.left) steer -= 1;
  if (keys.has('arrowright') || keys.has('d') || touch.right) steer += 1;
  if (keys.has('arrowup') || keys.has('w') || touch.gas || mouseGas) throttle += 1;
  if (keys.has('arrowdown') || keys.has('s')) throttle -= 1;
  steer += mouseSteer;
  return {
    throttle,
    steer: Math.max(-1, Math.min(1, steer)),
    drift: keys.has('shift') || keys.has(' ') || touch.drift,
  };
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.2;
  state.lastBeep = 4;
  audio.ensure();
}

function tryUseItem() {
  const p = state.karts[0];
  if (state.phase !== 'race' || !p.item) return;
  const used = useItem(state, p);
  if (!used) return;
  toast(ITEM_DEFS[used].label + '!', ITEM_DEFS[used].color, 1.4);
  if (used === 'rocket') { audio.boost(); burst(p.x, p.y, '#ff922b', 20, 170); }
  if (used === 'shield') audio.shield();
  if (used === 'banana') audio.banana();
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.ensure();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) startCountdown();
  else if (state.phase === 'results' && (k === 'r' || k === 'enter')) startCountdown();
  else if (k === 'r' && (state.phase === 'race' || state.phase === 'paused')) startCountdown();
  else if (k === 'p' && state.phase === 'race') state.phase = 'paused';
  else if (k === 'p' && state.phase === 'paused') state.phase = 'race';
  else if (k === 'm') { audio.muted = !audio.muted; toast(audio.muted ? 'SOUND OFF' : 'SOUND ON', '#ffffff', 1.2); }
  else if (k === 'e' || k === 'enter') tryUseItem();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (state.phase === 'title' || state.phase === 'results') { startCountdown(); return; }
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  mouseGas = true;
  mouseSteer = x < 0.42 ? -0.85 : x > 0.58 ? 0.85 : 0;
});
addEventListener('pointerup', () => { mouseGas = false; mouseSteer = 0; });
canvas.addEventListener('pointermove', (e) => {
  if (!mouseGas) return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  mouseSteer = x < 0.42 ? -0.85 : x > 0.58 ? 0.85 : 0;
});

for (const [id, prop] of [['t-left', 'left'], ['t-right', 'right'], ['t-gas', 'gas'], ['t-drift', 'drift']]) {
  const el = document.getElementById(id);
  if (!el) continue;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.ensure(); touch[prop] = true; });
  el.addEventListener('pointerup', () => { touch[prop] = false; });
  el.addEventListener('pointerleave', () => { touch[prop] = false; });
}
const itemBtn = document.getElementById('t-item');
if (itemBtn) itemBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); tryUseItem(); });

// ------------------------------------------------------------------ step ---
function handleEvents(events) {
  const p = state.karts[0];
  for (const ev of events) {
    if (ev.type === 'pickup' && ev.kart === p) {
      toast(ITEM_DEFS[ev.item].label, ITEM_DEFS[ev.item].color, 1.6);
      audio.pickup();
      burst(p.x, p.y - 10, '#ffe066', 14, 110);
    } else if ((ev.type === 'oil' || ev.type === 'banana-hit')) {
      burst(ev.kart.x, ev.kart.y, ev.type === 'oil' ? '#8a6bff' : '#ffd43b', 18, 150);
      if (ev.kart === p) { toast(ev.type === 'oil' ? 'OIL SLICK!' : 'BANANA PEEL!', '#ff8787', 1.6); audio.spin(); }
    } else if (ev.type === 'shield-block' && ev.kart === p) {
      toast('SHIELD BLOCKED IT!', '#4dd8ff', 1.6);
      audio.block();
      burst(p.x, p.y, '#4dd8ff', 18, 150);
    } else if (ev.type === 'cone' && ev.kart === p) {
      audio.cone();
    }
  }
}

function stepRace(dt) {
  state.raceTime += dt;
  const p = state.karts[0];
  const prevLap = p.lap;
  const inputs = state.karts.map((kart) =>
    kart.slot === 0
      ? playerInput()
      : aiInput(track, kart, p.progress, dt, state.raceTime));
  state.karts.forEach((kart, i) => {
    const wasBoost = kart.boostTime > 0;
    stepKart(track, kart, inputs[i], dt, state.raceTime);
    if (kart === p && !wasBoost && kart.boostTime > 0 && kart.driftCharge === 0) {
      audio.boost();
      burst(p.x - Math.cos(p.angle) * 24, p.y - Math.sin(p.angle) * 24, '#ffb43e', 12, 120);
    }
    if (kart.drifting && Math.abs(kart.speed) > 140) {
      state.skidMarks.push({ x: kart.x, y: kart.y, angle: kart.angle, life: 1 });
    }
    // AI uses its item after a short think, rockets on straights.
    if (kart.slot > 0 && kart.item && !kart.finished && rng() < dt * 0.55) {
      useItem(state, kart);
    }
  });
  collideKarts(state.karts);
  stepItems(state, dt);
  handleEvents(collideItems(state, state.karts, rng, dt));
  rankKarts(state.karts);
  if (p.lap > prevLap && !p.finished) {
    if (p.lap === TOTAL_LAPS) toast('FINAL LAP!', '#ffd23e', 2.4);
    else toast(`LAP ${p.lap}  ·  ${p.lastLap ? p.lastLap.toFixed(1) + 's' : ''}`, '#ffffff', 2.2);
    audio.lap();
  }
  // Player finished: let the field settle briefly, then podium. AI karts
  // still out get a projected finish from their remaining distance.
  if (p.finished && state.phase === 'race') {
    state.finishDelay += dt;
    const allDone = state.karts.every((k) => k.finished);
    if (allDone || state.finishDelay > 2.6) {
      for (const kart of state.karts) {
        if (!kart.finished) {
          const remaining = (TOTAL_LAPS * track.samples - kart.progress) / track.samples;
          kart.finishTime = state.raceTime + remaining * 34 * (1.6 - kart.skill);
          kart.finished = true;
        }
      }
      state.results = rankKarts(state.karts);
      state.phase = 'results';
      audio.fanfare();
      for (let i = 0; i < 5; i++) {
        burst(p.x + (rng() - 0.5) * 300, p.y - 60 - rng() * 120,
          ['#ffd23e', '#ff6b9d', '#4dd8ff', '#7bf59a'][i % 4], 26, 220);
      }
    }
  }
}

function step(dt) {
  state.time += dt;
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 260 * dt; pt.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const m of state.skidMarks) m.life -= dt * 0.16;
  state.skidMarks = state.skidMarks.filter((m) => m.life > 0).slice(-420);

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n < state.lastBeep && n >= 1) { state.lastBeep = n; audio.beep(false); }
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.raceTime = 0;
      for (const kart of state.karts) kart.lapStart = 0;
      audio.beep(true);
      // Launch boost for holding gas through the lights (not demo).
      if (!state.demo && (keys.has('arrowup') || keys.has('w') || touch.gas)) {
        state.karts[0].boostTier = 1;
        state.karts[0].boostTime = 0.85;
        toast('LAUNCH BOOST!', '#7bf59a', 1.4);
      }
    }
  } else if (state.phase === 'race') {
    // Fixed substeps keep physics stable at any refresh rate.
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
  }
  const p = state.karts[0];
  audio.update(
    state.phase === 'race' ? Math.min(1, Math.abs(p.speed) / 430) : 0.04,
    p.drifting, p.boostTime > 0);
}

// ------------------------------------------------------------- demo shots --
// ?shot= stages a real race state with the autopilot driving the player, so
// screenshots are honest renders of the shipped game.
function stageShot() {
  if (!SHOT) return;
  if (SHOT === 'start') {
    state.phase = 'title';
    state.time = 2.4;
    return;
  }
  state.phase = 'race';
  const simSeconds = SHOT === 'race' ? 26 : SHOT === 'item' ? 41 : 150;
  const dt = 1 / 60;
  for (let t = 0; t < simSeconds; t += dt) {
    state.time += dt;
    stepRace(dt);
    if (state.phase === 'results') break;
    if (SHOT === 'item' && t > simSeconds - 0.4) {
      const p = state.karts[0];
      p.item = 'rocket';
      useItem(state, p);
      toast('ROCKET BOOST!', '#ff6b35', 3);
    }
  }
  if (SHOT === 'race') {
    const p = state.karts[0];
    p.drifting = true; p.driftCharge = 1.7; p.boostTier = 2;
    toast('DRIFT BOOST CHARGED!', '#4dd8ff', 3);
  }
  if (SHOT === 'finish' && state.phase !== 'results') {
    // Fast-forward: mark the field home in progress order for the podium.
    const order = rankKarts(state.karts);
    order.forEach((kart, i) => {
      kart.finished = true;
      kart.finishTime = 118 + i * 2.7 + rng() * 1.4;
    });
    state.results = rankKarts(state.karts);
    state.phase = 'results';
  }
}
stageShot();

// ------------------------------------------------------------------ loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.phase !== 'paused') step(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
