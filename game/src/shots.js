// The screenshot scenes behind ?shot=cover|grid|items|finish. Each stages a
// real race state (positions, speeds, items, moods all consistent with the
// rules) and lets the normal renderer paint it, so the frame is exactly what
// that moment of a race looks like. Same seed, same frame, every time.
import { LAPS, SEG_LEN } from './config.js';
import { createRace, standings, stepRace } from './race.js';

function settle(race, steps, input) {
  for (let i = 0; i < steps; i++) stepRace(race, input, 1 / 60);
  race.events.length = 0;
  race.order = standings(race);
  race.player.place = race.order.indexOf(race.player) + 1;
}

const DRIVE = { left: false, right: false, up: true, down: false, drift: false, useItem: false };

// Cover: final lap, third place, boost burning, a Sun Rocket in hand, two
// rivals and the finish arch ahead, star boxes on the road, fourth place
// alongside. Every system the game has is in this one frame.
function coverScene(track, random) {
  const race = createRace(track, random);
  const finish = LAPS * track.length;
  const p = race.player;
  p.total = finish - 26 * SEG_LEN;
  p.x = 0.08;
  p.speed = 11600;
  p.boostT = 1.2;
  p.item = 'rocket';
  p.lap = LAPS;
  p.drift = { active: true, dir: 1, charge: 1.5 };
  const ahead = [
    [2600, -0.42, 9850, 'block'], // MILO leads and blocks your line
    [1350, 0.52, 10050, 'boost'], // SANA second, boosting
    [-950, 0.82, 10400, 'cruise'], // BRAM fourth, alongside you
    [-2750, -0.68, 9600, 'cruise'],
    [-5400, 0.3, 9300, 'shield'],
    [-8200, -0.3, 9050, 'cruise'],
    [-11200, 0.62, 8800, 'cruise'],
  ];
  race.rivals.forEach((r, i) => {
    r.total = p.total + ahead[i][0];
    r.x = ahead[i][1];
    r.speed = ahead[i][2];
    r.mood = ahead[i][3];
    r.moodT = 9;
    if (r.mood === 'boost') r.boostT = 1;
    if (r.mood === 'shield') r.shieldT = 4;
  });
  race.time = 31.4;
  settle(race, 2, { ...DRIVE, right: true, drift: true });
  return { race, opts: { screen: 'race', steer: 1, banner: 'FINAL LAP — ROCKET READY!' } };
}

// Grid: all eight karts on their painted slots under the arch, lights red.
function gridScene(track, random) {
  const race = createRace(track, random);
  race.time = 0;
  race.order = standings(race);
  race.player.place = 8;
  return { race, opts: { screen: 'countdown', count: 3, steer: 0 } };
}

// Items: lap two, your rocket has just spun PIP, LUNE's shield is up, a peel
// waits on the racing line and the next star boxes are dead ahead.
function itemsScene(track, random) {
  const race = createRace(track, random);
  const row = track.boxRows[3] ?? 200;
  const p = race.player;
  p.total = track.length + (row - 14) * SEG_LEN;
  p.x = -0.18;
  p.speed = 10100;
  p.item = 'boost';
  p.lap = 2;
  const spots = [
    [5200, -0.4, 9900, 'cruise', 0, 0],
    [3900, 0.45, 9750, 'block', 0, 0],
    [2600, 0.1, 9550, 'cruise', 0, 0],
    [1650, -0.35, 3200, 'cruise', 0.62, 0], // PIP, spinning from your rocket
    [-1500, 0.7, 9650, 'boost', 0, 0],
    [3050, -0.72, 9400, 'shield', 0, 4], // LUNE, bubble up
    [-3400, -0.55, 9100, 'cruise', 0, 0],
  ];
  race.rivals.forEach((r, i) => {
    r.total = p.total + spots[i][0];
    r.x = spots[i][1];
    r.speed = spots[i][2];
    r.mood = spots[i][3];
    r.moodT = 9;
    r.spinT = spots[i][4];
    r.shieldT = spots[i][5];
    if (r.mood === 'boost') r.boostT = 1;
  });
  race.peels.push({ total: p.total + 2100, x: 0.34, owner: 2, age: 3 });
  race.time = 17.8;
  settle(race, 1, DRIVE);
  return { race, opts: { screen: 'race', steer: -1, banner: 'ROCKET HIT — PIP SPINS!' } };
}

// Finish: you crossed first; the results board over the slowing field.
function finishScene(track, random) {
  const race = createRace(track, random);
  const finish = LAPS * track.length;
  const p = race.player;
  p.total = finish + 2400;
  p.x = 0;
  p.speed = 7600;
  p.lap = LAPS;
  p.finished = true;
  p.finishTime = 38.6;
  const gaps = [0.7, 1.4, 2.3, 3.5, 4.8, 6.2, 7.9];
  race.rivals.forEach((r, i) => {
    r.total = finish - gaps[i] * 9200 + 2400;
    r.x = [-0.45, 0.5, -0.2, 0.68, -0.66, 0.25, -0.4][i];
    r.speed = 8200 - i * 240;
    r.moodT = 9;
  });
  race.time = 38.6;
  race.over = true;
  race.order = standings(race);
  race.player.place = 1;
  return { race, opts: { screen: 'finish', steer: 0 } };
}

export function stageShot(name, track, random) {
  if (name === 'grid') return gridScene(track, random);
  if (name === 'items') return itemsScene(track, random);
  if (name === 'finish') return finishScene(track, random);
  return coverScene(track, random);
}
