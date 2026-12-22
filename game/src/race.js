// The race itself: eight karts, three laps, items, drift-boosts and the Petal
// Cut shortcut. Pure simulation with no drawing and no browser in it, stepped at
// a fixed 60 Hz from a seeded random source, so the same seed and the same inputs
// always produce the same race (the tests and screenshot scenes rely on that).
import {
  ACCEL, BOOST_SPEED, BRAKE, CENTRIFUGAL, DECEL, ITEM_WEIGHTS, LAPS,
  MAX_SPEED, OFFROAD_SPEED, RACERS, SEG_LEN, STEER_RATE,
} from './config.js';
import { segmentAt } from './track.js';

const ITEM_KINDS = ['rocket', 'boost', 'shield', 'peel'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeKart(index, total, x) {
  return {
    index, name: RACERS[index].name, total, x, speed: 0,
    spinT: 0, boostT: 0, shieldT: 0, finished: false, finishTime: 0,
    mood: 'cruise', moodT: 0, wobble: index * 1.7, onCut: false,
  };
}

export function createRace(track, random) {
  // Grid: four rows of two behind the line. You start eighth, outside of row
  // four — the whole field is in front of you and the items favour a comeback.
  const rivals = [];
  for (let i = 1; i < RACERS.length; i++) {
    const row = Math.floor((i - 1) / 2);
    const side = (i - 1) % 2 === 0 ? -0.45 : 0.45;
    const kart = makeKart(i, -1300 - row * 1500, side);
    kart.moodT = 2 + random() * 4;
    rivals.push(kart);
  }
  const player = makeKart(0, -1300 - 3 * 1500, 0.45);
  player.item = null;
  player.drift = { active: false, dir: 0, charge: 0 };
  player.lap = 1;
  player.place = 8;
  return {
    track, random, player, rivals,
    time: 0, over: false, events: [],
    boxesTaken: new Map(), // "segment:lane" -> time the box comes back
    peels: [], rockets: [],
    padCooldown: 0, bumpCooldown: 0, cutAnnouncedLap: 0,
    banner: '', bannerT: 0,
  };
}

export function raceDistance(track) { return LAPS * track.length; }

export function standings(race) {
  const all = [race.player, ...race.rivals];
  return all.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (b.total !== a.total) return b.total - a.total;
    if (a.index === 0) return 1; // grid ties: you start last
    if (b.index === 0) return -1;
    return a.index - b.index;
  });
}

function drawItem(race, place) {
  const band = place === 1 ? 0 : place <= 3 ? 1 : place <= 6 ? 2 : 3;
  const weights = ITEM_WEIGHTS[band];
  const sum = weights.reduce((a, b) => a + b, 0);
  let roll = race.random() * sum;
  for (let i = 0; i < ITEM_KINDS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return ITEM_KINDS[i];
  }
  return 'boost';
}

function spinKart(race, kart, byPlayer) {
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    race.events.push(kart.index === 0 ? 'shield-block' : 'rival-shield-block');
    return false;
  }
  kart.spinT = 0.95; // exactly one spin, then you are rolling again
  kart.speed *= 0.45;
  race.events.push(kart.index === 0 ? 'player-spin' : byPlayer ? 'hit-rival' : 'rival-spin');
  return true;
}

function useItem(race) {
  const p = race.player;
  if (!p.item || p.spinT > 0) return;
  const item = p.item;
  p.item = null;
  if (item === 'boost') { p.boostT = Math.max(p.boostT, 1.6); race.events.push('boost'); }
  if (item === 'shield') { p.shieldT = 6; race.events.push('shield'); }
  if (item === 'rocket') {
    race.rockets.push({ total: p.total + 900, x: p.x, speed: BOOST_SPEED + 3800, owner: 0, life: 3.2 });
    race.events.push('rocket-fire');
  }
  if (item === 'peel') {
    race.peels.push({ total: p.total - 800, x: p.x, owner: 0, age: 0 });
    race.events.push('peel-drop');
  }
}

function stepPlayer(race, input, dt) {
  const p = race.player;
  const track = race.track;
  const seg = segmentAt(track, p.total);
  const speedPct = p.speed / MAX_SPEED;
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // Drift: hold Shift into a steer to charge, release for the boost. Orange
  // charge (1.4s) burns longer than blue (0.7s).
  const wantDrift = input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.52 && p.spinT <= 0;
  if (wantDrift && !p.drift.active) { p.drift.active = true; p.drift.dir = steer; p.drift.charge = 0; }
  if (p.drift.active) {
    if (input.drift && p.speed > MAX_SPEED * 0.4) {
      p.drift.charge += dt;
      if (steer !== 0) p.drift.dir = steer;
    } else {
      if (p.drift.charge >= 1.4) { p.boostT = Math.max(p.boostT, 1.5); race.events.push('drift-boost-orange'); }
      else if (p.drift.charge >= 0.7) { p.boostT = Math.max(p.boostT, 0.85); race.events.push('drift-boost-blue'); }
      p.drift.active = false; p.drift.charge = 0;
    }
  }

  const onCut = seg.shortcut && p.x > 0.42 && p.x < 1.25;
  p.onCut = onCut;
  if (onCut && race.cutAnnouncedLap !== p.lap) {
    race.cutAnnouncedLap = p.lap;
    race.events.push('shortcut');
  }

  if (p.spinT > 0) {
    p.spinT -= dt;
    p.speed = Math.max(1500, p.speed - 5200 * dt);
  } else {
    const top = p.boostT > 0 ? BOOST_SPEED : MAX_SPEED;
    if (input.up) p.speed += ACCEL * dt * (p.boostT > 0 ? 1.7 : 1);
    else p.speed -= DECEL * dt;
    if (input.down) p.speed -= BRAKE * dt;
    if (Math.abs(p.x) > 1 && !onCut && p.speed > OFFROAD_SPEED) {
      p.speed -= 4600 * dt; // grass drags you down to offroad speed
    }
    p.speed = clamp(p.speed, 0, top);
    if (p.boostT <= 0 && p.speed > MAX_SPEED) p.speed = Math.max(MAX_SPEED, p.speed - 2600 * dt);
  }
  p.boostT = Math.max(0, p.boostT - dt);
  p.shieldT = Math.max(0, p.shieldT - dt);

  const steerPower = STEER_RATE * (0.35 + 0.65 * speedPct) * (p.drift.active ? 1.45 : 1);
  p.x += steer * steerPower * dt;
  if (!onCut) p.x -= CENTRIFUGAL * speedPct * seg.curve * dt; // curves throw you wide
  p.x = clamp(p.x, -2.35, 2.35);

  // The Petal Cut is a genuinely shorter line: same speed, more ground covered.
  p.total += p.speed * dt * (onCut ? 1.24 : 1);

  // Item boxes: only taken with empty hands, back after six seconds.
  if (!p.item && seg.boxes.length) {
    for (const lane of seg.boxes) {
      const key = `${seg.index}:${lane}`;
      if (Math.abs(p.x - lane) < 0.34 && (race.boxesTaken.get(key) ?? 0) <= race.time) {
        race.boxesTaken.set(key, race.time + 6);
        p.item = drawItem(race, p.place);
        race.events.push(`pickup:${p.item}`);
        break;
      }
    }
  }
  // Boost pads.
  race.padCooldown = Math.max(0, race.padCooldown - dt);
  if (seg.pad !== 0 && Math.abs(p.x - seg.pad) < 0.4 && race.padCooldown <= 0 && p.speed > 2000) {
    p.boostT = Math.max(p.boostT, 0.95);
    race.padCooldown = 1.4;
    race.events.push('pad');
  }
  if (input.useItem) useItem(race);

  // Bumping a rival scrubs your speed and shoves you sideways.
  race.bumpCooldown = Math.max(0, race.bumpCooldown - dt);
  for (const r of race.rivals) {
    const dz = r.total - p.total;
    if (Math.abs(dz) < 620 && Math.abs(r.x - p.x) < 0.4 && p.spinT <= 0) {
      p.x += (p.x < r.x ? -1 : 1) * 1.6 * dt;
      if (dz > 0) p.speed = Math.min(p.speed, r.speed + 500);
      if (race.bumpCooldown <= 0) { race.events.push('bump'); race.bumpCooldown = 0.6; }
    }
  }

  const lap = clamp(Math.floor(p.total / track.length) + 1, 1, LAPS);
  if (lap !== p.lap && !p.finished) {
    p.lap = lap;
    race.events.push(lap === LAPS ? 'final-lap' : `lap:${lap}`);
  }
  if (!p.finished && p.total >= raceDistance(track)) {
    p.finished = true;
    p.finishTime = race.time;
    race.over = true;
    race.events.push('finish');
  }
}

function stepRival(race, r, dt) {
  const p = race.player;
  const seg = segmentAt(race.track, r.total);
  r.boostT = Math.max(0, r.boostT - dt);
  r.shieldT = Math.max(0, r.shieldT - dt);

  // Moods are the rival's visible intent: block your line, hunt with a rocket,
  // shield up, or just cruise the racing line. The HUD names the nearest one.
  r.moodT -= dt;
  if (r.moodT <= 0 && !r.finished) {
    r.moodT = 3.5 + race.random() * 3.5;
    const gap = r.total - p.total;
    const roll = race.random();
    if (gap > 0 && gap < 9000 && roll < 0.42) r.mood = 'block';
    else if (gap < 0 && gap > -11000 && roll < 0.17) {
      r.mood = 'hunt';
      race.rockets.push({ total: r.total + 900, x: r.x, speed: BOOST_SPEED + 3200, owner: r.index, life: 3.2 });
      race.events.push('rival-rocket');
    } else if (p.item === 'rocket' && gap > 0 && gap < 12000 && roll < 0.55) {
      r.mood = 'shield'; r.shieldT = 5;
    } else if (gap > 0 && gap < 7000 && roll < 0.62) {
      r.mood = 'peel';
      race.peels.push({ total: r.total - 800, x: r.x, owner: r.index, age: 0 });
    } else if (roll < 0.78) { r.mood = 'boost'; r.boostT = Math.max(r.boostT, 1.1); }
    else r.mood = 'cruise';
  }

  if (r.spinT > 0) {
    r.spinT -= dt;
    r.speed = Math.max(1400, r.speed - 5000 * dt);
  } else {
    const curveFactor = 1 - Math.min(0.2, Math.abs(seg.curve) * 0.026);
    // Gentle rubber-banding keeps the pack in sight without deciding the race.
    const rubber = clamp((p.total - r.total) * 0.012, -420, 420);
    let target = MAX_SPEED * RACERS[r.index].skill * curveFactor + rubber;
    if (r.boostT > 0) target = BOOST_SPEED * 0.94;
    if (r.finished) target *= 0.72;
    const rate = r.speed < target ? 2500 : 4200;
    r.speed += clamp(target - r.speed, -rate * dt, rate * dt);
  }

  let targetX = clamp(-seg.curve * 0.085, -0.62, 0.62) + Math.sin(race.time * 0.7 + r.wobble) * 0.16;
  if (seg.shortcut && r.index % 3 === 0) targetX = 0.8; // some rivals know the Cut
  if (r.mood === 'block') targetX = clamp(p.x * 0.88, -0.8, 0.8);
  r.x += clamp(targetX - r.x, -1.15 * dt, 1.15 * dt);
  r.onCut = seg.shortcut && r.x > 0.42 && r.x < 1.25;
  r.total += r.speed * dt * (r.onCut ? 1.24 : 1);

  if (!r.finished && r.total >= raceDistance(race.track)) {
    r.finished = true;
    r.finishTime = race.time;
  }
}

function stepProjectiles(race, dt) {
  const p = race.player;
  for (const rocket of race.rockets) {
    rocket.total += rocket.speed * dt;
    rocket.life -= dt;
    if (rocket.owner === 0) {
      // Home gently toward the nearest rival ahead: readable, dodgeable.
      let best = null;
      for (const r of race.rivals) {
        const dz = r.total - rocket.total;
        if (dz > -400 && dz < 9000 && (!best || dz < best.total - rocket.total)) best = r;
      }
      if (best) rocket.x += clamp(best.x - rocket.x, -1.5 * dt, 1.5 * dt);
      for (const r of race.rivals) {
        if (Math.abs(r.total - rocket.total) < 650 && Math.abs(r.x - rocket.x) < 0.42) {
          spinKart(race, r, true);
          rocket.life = 0;
          break;
        }
      }
    } else if (Math.abs(p.total - rocket.total) < 650 && Math.abs(p.x - rocket.x) < 0.42) {
      spinKart(race, p, false);
      rocket.life = 0;
    }
  }
  race.rockets = race.rockets.filter((r) => r.life > 0);

  for (const peel of race.peels) {
    peel.age += dt;
    const victims = [p, ...race.rivals];
    for (const kart of victims) {
      if (kart.spinT > 0) continue;
      if (Math.abs(kart.total - peel.total) < 520 && Math.abs(kart.x - peel.x) < 0.36) {
        if (spinKart(race, kart, peel.owner === 0)) peel.age = 999;
        else peel.age = 999;
        break;
      }
    }
  }
  race.peels = race.peels.filter((peel) => peel.age < 26);
}

export function stepRace(race, input, dt) {
  race.time += dt;
  stepPlayer(race, input, dt);
  for (const r of race.rivals) stepRival(race, r, dt);
  stepProjectiles(race, dt);
  const order = standings(race);
  race.player.place = order.indexOf(race.player) + 1;
  race.order = order;
  return race.events.splice(0);
}

// The nearest rival's intent, for the HUD pill: what they are about to do to you.
export function rivalIntent(race) {
  const p = race.player;
  let best = null;
  for (const r of race.rivals) {
    const gap = Math.abs(r.total - p.total);
    if (!best || gap < Math.abs(best.total - p.total)) best = r;
  }
  if (!best || Math.abs(best.total - p.total) > 16000) return null;
  const ahead = best.total > p.total;
  const words = {
    block: 'BLOCKING YOUR LINE',
    hunt: 'ROCKET AWAY — DODGE!',
    shield: 'SHIELD UP',
    peel: 'DROPPED A PEEL',
    boost: 'BOOSTING',
    cruise: ahead ? 'HOLDING THE RACING LINE' : 'CLOSING IN',
  };
  return { name: best.name, index: best.index, text: words[best.mood] ?? words.cruise, ahead };
}

export { SEG_LEN };
