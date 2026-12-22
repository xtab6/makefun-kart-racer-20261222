// items.js — item boxes and the three pickups: banana peel (drop behind),
// rocket boost (self), lantern shield (blocks one spin). Plus the hazards
// they interact with: oil slicks, dropped peels and traffic cones.

export const ITEM_DEFS = {
  banana: { label: 'BANANA PEEL', color: '#ffd43b', icon: 'banana' },
  rocket: { label: 'ROCKET BOOST', color: '#ff6b35', icon: 'rocket' },
  shield: { label: 'LANTERN SHIELD', color: '#4dd8ff', icon: 'shield' },
};

// Comeback-weighted draw: leaders mostly get defense, the back gets rockets.
export function drawItem(place, total, rng) {
  const back = total > 1 ? (place - 1) / (total - 1) : 0;   // 0 leader .. 1 last
  const r = rng();
  const rocketW = 0.14 + back * 0.5;
  const shieldW = 0.42 - back * 0.18;
  if (r < rocketW) return 'rocket';
  if (r < rocketW + shieldW) return 'shield';
  return 'banana';
}

export function makeItemBoxes(anchors) {
  return anchors.itemRows.flat().map((p) => ({ x: p.x, y: p.y, index: p.index, active: true, respawn: 0, bob: Math.random() * 6 }));
}

export function stepItems(state, dt) {
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
    }
  }
  state.peels = state.peels.filter((p) => (p.life -= dt) > 0);
}

// Returns an event string for sound/HUD, or null.
export function useItem(state, kart) {
  if (!kart.item || kart.finished) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'rocket') {
    kart.boostTier = 2;
    kart.boostTime = Math.max(kart.boostTime, 1.5);
    return 'rocket';
  }
  if (item === 'shield') {
    kart.shieldTime = 9;
    return 'shield';
  }
  // banana: drop a peel just behind the kart
  const bx = kart.x - Math.cos(kart.angle) * 34;
  const by = kart.y - Math.sin(kart.angle) * 34;
  state.peels.push({ x: bx, y: by, life: 26, owner: kart.slot, armTime: 0.8 });
  return 'banana';
}

function spinOrBlock(kart, events, kind) {
  if (kart.spinTime > 0 || kart.finished) return;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.squash = 1;
    events.push({ type: 'shield-block', kart });
    return;
  }
  kart.spinTime = 1.05;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boostTime = 0;
  events.push({ type: kind, kart });
}

// Pickups + hazard collisions for every kart. Events feed audio and toasts.
export function collideItems(state, karts, rng, dt) {
  const events = [];
  for (const kart of karts) {
    if (kart.finished) continue;
    if (!kart.item && kart.itemCooldown <= 0) {
      for (const box of state.boxes) {
        if (!box.active) continue;
        const dx = kart.x - box.x, dy = kart.y - box.y;
        if (dx * dx + dy * dy < 30 * 30) {
          box.active = false;
          box.respawn = 6;
          kart.item = drawItem(kart.place, karts.length, rng);
          kart.itemCooldown = 1.2;
          events.push({ type: 'pickup', kart, item: kart.item });
          break;
        }
      }
    }
    for (const oil of state.anchors.oil) {
      const dx = kart.x - oil.x, dy = kart.y - oil.y;
      if (dx * dx + dy * dy < oil.r * oil.r) spinOrBlock(kart, events, 'oil');
    }
    for (const peel of state.peels) {
      if (peel.armTime > 0) { peel.armTime -= dt; continue; }
      const dx = kart.x - peel.x, dy = kart.y - peel.y;
      if (dx * dx + dy * dy < 24 * 24) {
        peel.life = 0;
        spinOrBlock(kart, events, 'banana-hit');
      }
    }
    for (const cone of state.anchors.cones) {
      if (cone.hit > 0) { cone.hit -= dt; continue; }
      const dx = kart.x - cone.x, dy = kart.y - cone.y;
      if (dx * dx + dy * dy < 22 * 22 && Math.abs(kart.speed) > 60) {
        cone.hit = 2.5;
        kart.vx *= 0.72; kart.vy *= 0.72;
        kart.squash = 1;
        events.push({ type: 'cone', kart });
      }
    }
  }
  return events;
}
