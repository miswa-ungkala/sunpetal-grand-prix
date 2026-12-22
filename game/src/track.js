// The Sunpetal circuit: one closed loop built from road segments. Each segment
// carries its curve, its height, the scenery standing beside it, and any item
// boxes or boost pads painted on it. The layout is fixed (same track every race)
// so racing lines and the shortcut are worth learning; only item draws and rival
// moods change with the seed.
import { RUMBLE, SEG_LEN } from './config.js';
import { createRandom } from './random.js';

const LENGTH = { short: 8, medium: 14, long: 22 }; // ~560 segments: a ~12s lap
const CURVE = { easy: 2, medium: 4, hard: 6 };
const HILL = { low: 4, medium: 9, high: 15 }; // gentle crests, camera height is 1080

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    boxes: [], // lateral offsets of item boxes on this segment
    pad: 0, // lateral offset of a boost pad, 0 = none (pads sit off-centre)
    shortcut: false, // the paved Petal Cut lane runs along the right edge here
    color: Math.floor(n / RUMBLE) % 2,
    fog: 0,
    clip: 0,
    looped: false,
  });
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

export function buildTrack() {
  const segments = [];
  // Start/finish straight under the arch, then the circuit in order.
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, 0, 0);
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, CURVE.easy, HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, 0, -HILL.medium);
  addRoad(segments, LENGTH.long, LENGTH.medium, LENGTH.long, CURVE.hard, 0); // the big right sweeper
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.easy, 0);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.hard, HILL.high); // hairpin climb
  addRoad(segments, LENGTH.short, LENGTH.medium, LENGTH.short, CURVE.medium, -HILL.low);
  addRoad(segments, LENGTH.long, LENGTH.long, LENGTH.long, 0, -HILL.high); // downhill item straight
  const shortcutStart = segments.length + LENGTH.short;
  addRoad(segments, LENGTH.medium, LENGTH.long, LENGTH.medium, -CURVE.hard, 0); // Petal Cut bends left…
  const shortcutEnd = segments.length - LENGTH.short;
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, CURVE.easy, 0);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.easy, -HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, 0); // run to the line
  // Flatten the tail back to the start height so the loop joins cleanly.
  const drop = lastY(segments);
  for (let n = 0; n < LENGTH.medium; n++) {
    addSegment(segments, 0, easeInOut(drop, 0, (n + 1) / LENGTH.medium));
  }

  const random = createRandom(20261222);
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    seg.shortcut = n >= shortcutStart && n < shortcutEnd;
    // Scenery: sunflowers and trees crowd the verges, banners mark the straights.
    if (n % 4 === 0) seg.sprites.push({ kind: 'sunflower', offset: -1.7 - random() * 1.6 });
    if (n % 5 === 2) seg.sprites.push({ kind: 'tree', offset: 1.8 + random() * 2.2 });
    if (n % 7 === 3) seg.sprites.push({ kind: 'tree', offset: -2.4 - random() * 2.4 });
    if (n % 11 === 5) seg.sprites.push({ kind: 'sunflower', offset: 1.55 + random() * 0.8 });
    if (n % 46 === 20) seg.sprites.push({ kind: 'banner', offset: n % 92 === 20 ? -2.1 : 2.1 });
  }
  // Grandstands flank the start/finish straight.
  for (const n of [4, 12, segments.length - 30]) {
    segments[n].sprites.push({ kind: 'grandstand', offset: -4.3 });
    segments[n].sprites.push({ kind: 'grandstand', offset: 4.3 });
  }
  // Signs: the shortcut is findable by trying, but a first-timer gets one hint.
  segments[shortcutStart - 14].sprites.push({ kind: 'sign-cut', offset: 1.65 });
  segments[shortcutStart - 4].sprites.push({ kind: 'sign-cut', offset: 1.65 });

  // Item boxes: three lanes, roughly every nine seconds of racing.
  const boxRows = [];
  // Anchored so a row sits just before the finish arch on every lap.
  for (let n = segments.length - 14; n > 30; n -= 78) {
    segments[n].boxes = [-0.55, 0, 0.55];
    boxRows.unshift(n);
  }
  // Boost pads reward the racing line on two exits, and line the Petal Cut.
  const pads = [];
  for (const n of [128, 132, 238, 242]) {
    if (segments[n]) { segments[n].pad = n % 2 === 0 ? -0.5 : 0.5; pads.push(n); }
  }
  for (let n = shortcutStart + 4; n < shortcutEnd - 2; n += 9) {
    segments[n].pad = 0.78;
    pads.push(n);
  }

  return {
    segments,
    length: segments.length * SEG_LEN,
    count: segments.length,
    shortcutStart,
    shortcutEnd,
    boxRows,
    pads,
    mapPoints: buildMapPoints(segments),
  };
}

// A schematic outline of the circuit for the minimap: a closed loop through
// hand-placed control points (start straight, sweeper, hairpin, the Petal Cut
// notch), resampled so point i sits at the same race fraction as segment i.
function buildMapPoints(segments) {
  const control = [
    [0.18, 0.82], [0.52, 0.88], [0.82, 0.78], [0.94, 0.52], [0.8, 0.3],
    [0.58, 0.38], [0.52, 0.16], [0.3, 0.08], [0.12, 0.24], [0.22, 0.46],
    [0.1, 0.62], [0.16, 0.78],
  ];
  const curve = [];
  for (let i = 0; i < control.length; i++) {
    const p0 = control[(i - 1 + control.length) % control.length];
    const p1 = control[i];
    const p2 = control[(i + 1) % control.length];
    const p3 = control[(i + 2) % control.length];
    for (let t = 0; t < 24; t++) {
      const u = t / 24;
      const u2 = u * u; const u3 = u2 * u;
      curve.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
      });
    }
  }
  const points = [];
  for (let i = 0; i <= segments.length; i++) {
    points.push(curve[Math.floor((i / segments.length) * curve.length) % curve.length]);
  }
  return points;
}

export function segmentAt(track, z) {
  const n = track.count;
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEG_LEN) % n];
}

export function increaseZ(z, dz, trackLength) {
  let result = z + dz;
  while (result >= trackLength) result -= trackLength;
  while (result < 0) result += trackLength;
  return result;
}
