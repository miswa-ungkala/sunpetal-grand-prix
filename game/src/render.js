// Drawing only: race state in, pixels out. A pseudo-3D segment road under a
// bright sky, karts sorted far-to-near, then a grouped HUD — position and lap
// top-left, standings top-right, minimap bottom-left, item and speed
// bottom-right — so the whole race reads in one glance, even shrunk.
import {
  CAM_DEPTH, CAM_H, DRAW_DIST, FIELD, FOG_DENSITY, GRASS, INK, ITEMS, LANE,
  LAPS, MAX_SPEED, PANEL, RACERS, ROAD, ROAD_W, RUMBLE_COL, SEG_LEN, SKY,
} from './config.js';
import { drawItemBox, drawItemIcon, drawKart, drawPeel, drawRocket } from './kart-art.js';
import { rivalIntent, standings } from './race.js';

const W = FIELD.width;
const H = FIELD.height;
const PLAYER_Z = CAM_H * CAM_DEPTH;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,50,79,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function drawSky(ctx, race) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.55, SKY.mid);
  grad.addColorStop(1, SKY.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun with a petal ring, top-left where the HUD panel leaves sky.
  const sunX = 1180; const sunY = 74;
  ctx.fillStyle = 'rgba(255,194,31,0.35)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();
  // Clouds drift with distance travelled (parallax, deterministic).
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const drift = (race.player.total * 0.004) % 1500;
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 317 + 90 - drift) % 1500 + 1500) % 1500 - 110;
    const cy = 46 + (i % 3) * 44;
    const s = 34 + (i % 4) * 10;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.5, s * 0.52, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.7, cy + 6, s, s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rolling hills on the horizon.
  ctx.fillStyle = '#9be15d';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.56);
  for (let x = 0; x <= W; x += 80) {
    ctx.quadraticCurveTo(x + 40, H * 0.56 - 46 - 26 * Math.sin(x * 0.011 + race.player.total * 0.00004), x + 80, H * 0.56);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
}

function project(point, cameraX, cameraY, cameraZ) {
  point.camera = { x: cameraX, y: cameraY, z: cameraZ };
  const scale = CAM_DEPTH / Math.max(1, cameraZ);
  point.screen = {
    scale,
    x: W / 2 + scale * cameraX * (W / 2),
    y: H / 2 - scale * cameraY * (H / 2),
    w: scale * ROAD_W * (W / 2),
  };
}

function drawScenery(ctx, kind, x, y, w) {
  if (w < 3) return;
  if (kind === 'tree') {
    const h = w * 1.5;
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(x - w * 0.06, y - h * 0.42, w * 0.12, h * 0.42);
    ctx.fillStyle = '#2f9e57';
    ctx.beginPath(); ctx.arc(x, y - h * 0.72, w * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3cb866';
    ctx.beginPath(); ctx.arc(x - w * 0.3, y - h * 0.5, w * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, y - h * 0.52, w * 0.28, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'sunflower') {
    const h = w * 1.7;
    ctx.strokeStyle = '#2f9e57';
    ctx.lineWidth = Math.max(1.5, w * 0.07);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.72); ctx.stroke();
    ctx.fillStyle = '#ffb02e';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * w * 0.3, y - h * 0.82 + Math.sin(a) * w * 0.3, w * 0.2, w * 0.11, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(x, y - h * 0.82, w * 0.24, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'banner') {
    const h = w * 1.15;
    ctx.fillStyle = '#17324f';
    ctx.fillRect(x - w * 0.04, y - h, w * 0.08, h);
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w * 0.85, y - h * 0.88);
    ctx.lineTo(x, y - h * 0.74);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc21f';
    ctx.beginPath(); ctx.arc(x + w * 0.3, y - h * 0.87, w * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'grandstand') {
    const h = w * 0.52;
    ctx.fillStyle = '#f2f6fc';
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(x - w / 2, y - h, w, h * 0.16);
    const crowd = ['#3c8bff', '#ff4f9a', '#ffc21f', '#37c978', '#9b5cff', '#ff7a2f'];
    const rows = 5; const cols = 16;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = crowd[(r * 7 + c * 3) % crowd.length];
        const px = x - w / 2 + (c + 0.5) * (w / cols);
        const py = y - h * 0.72 + r * h * 0.15;
        ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, w * 0.016), 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'sign-cut') {
    const h = w * 1.25;
    ctx.fillStyle = '#17324f';
    ctx.fillRect(x - w * 0.05, y - h * 0.62, w * 0.1, h * 0.62);
    ctx.fillStyle = '#ffc21f';
    ctx.beginPath(); ctx.roundRect(x - w * 0.62, y - h, w * 1.24, h * 0.44, w * 0.08); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
    if (w > 34) text(ctx, 'CUT →', x, y - h * 0.78, w * 0.34, INK, 'center', 900);
  }
}

const SPRITE_W = { tree: 1500, sunflower: 520, banner: 1250, grandstand: 3600, 'sign-cut': 950 };

function drawRoadAndWorld(ctx, race, opts) {
  const track = race.track;
  const p = race.player;
  const baseIndex = ((Math.floor(p.total / SEG_LEN) % track.count) + track.count) % track.count;
  const basePct = (((p.total % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segments[baseIndex];
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * basePct;

  let maxY = H;
  let x = 0;
  let dx = -(playerSeg.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseIndex + n) % track.count];
    seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2)) * -1 + 1; // 0 near, 1 far
    seg.clip = maxY;
    const z1 = PLAYER_Z - basePct * SEG_LEN + n * SEG_LEN;
    project(seg.p1, x - p.x * ROAD_W, seg.p1.world.y - playerY - CAM_H, z1);
    x += dx;
    dx += seg.curve;
    project(seg.p2, x - p.x * ROAD_W, seg.p2.world.y - playerY - CAM_H, z1 + SEG_LEN);
    seg.renderX = seg.p1.screen.x;
    drawn.push(seg);
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    const c = seg.color;
    const x1 = seg.p1.screen.x; const y1 = seg.p1.screen.y; const w1 = seg.p1.screen.w;
    const x2 = seg.p2.screen.x; const y2 = seg.p2.screen.y; const w2 = seg.p2.screen.w;
    ctx.fillStyle = GRASS[c];
    ctx.fillRect(0, y2, W, y1 - y2);
    const r1 = w1 * 1.14; const r2 = w2 * 1.14;
    polygon(ctx, x1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - r2, y2, RUMBLE_COL[c]);
    polygon(ctx, x1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + r2, y2, RUMBLE_COL[c]);
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, ROAD[c]);
    if (seg.shortcut) {
      // The Petal Cut: a tan paved lane along the right edge, chevron-marked.
      polygon(ctx, x1 + w1 * 0.42, y1, x1 + w1 * 1.28, y1, x2 + w2 * 1.28, y2, x2 + w2 * 0.42, y2, c ? '#e8c98a' : '#dfbd78');
      if (seg.index % 6 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        polygon(ctx, x1 + w1 * 0.68, y1, x1 + w1 * 0.98, y1, x2 + w2 * 0.98, y2, x2 + w2 * 0.68, y2, 'rgba(255,255,255,0.55)');
      }
    }
    if (c === 0) {
      const l1 = w1 * 0.035; const l2 = w2 * 0.035;
      polygon(ctx, x1 - l1, y1, x1 + l1, y1, x2 + l2, y2, x2 - l2, y2, LANE);
      polygon(ctx, x1 - w1 * 0.55 - l1, y1, x1 - w1 * 0.55 + l1, y1, x2 - w2 * 0.55 + l2, y2, x2 - w2 * 0.55 - l2, y2, 'rgba(247,251,255,0.65)');
      polygon(ctx, x1 + w1 * 0.55 - l1, y1, x1 + w1 * 0.55 + l1, y1, x2 + w2 * 0.55 + l2, y2, x2 + w2 * 0.55 - l2, y2, 'rgba(247,251,255,0.65)');
    }
    if (seg.pad !== 0) {
      const px1 = x1 + seg.pad * w1; const px2 = x2 + seg.pad * w2;
      polygon(ctx, px1 - w1 * 0.3, y1, px1 + w1 * 0.3, y1, px2 + w2 * 0.3, y2, px2 - w2 * 0.3, y2, '#29c7d8');
      polygon(ctx, px1 - w1 * 0.16, y1, px1 + w1 * 0.16, y1, px2 + w2 * 0.16, y2, px2 - w2 * 0.16, y2, '#bff3ff');
    }
    if (seg.index === 0) {
      // Chequered finish line across the whole road.
      const cols = 10;
      for (let i = 0; i < cols; i++) {
        const a = -1 + (i / cols) * 2;
        const b = -1 + ((i + 1) / cols) * 2;
        polygon(ctx, x1 + a * w1, y1, x1 + b * w1, y1, x2 + b * w2, y2, x2 + a * w2, y2, i % 2 ? '#17324f' : '#ffffff');
      }
    }
    if (seg.index >= track.count - 18 && seg.index % 4 === 2) {
      // Painted grid slots behind the line.
      for (const side of [-0.45, 0.45]) {
        const gx1 = x1 + side * w1; const gx2 = x2 + side * w2;
        polygon(ctx, gx1 - w1 * 0.3, y1, gx1 + w1 * 0.3, y1, gx2 + w2 * 0.3, y2, gx2 - w2 * 0.3, y2, 'rgba(255,255,255,0.5)');
      }
    }
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(210,240,255,${(seg.fog * 0.72).toFixed(3)})`;
      ctx.fillRect(0, y2, W, y1 - y2);
    }
    maxY = y2;
  }

  // Sprites, boxes, peels, rockets and rival karts, far to near.
  const order = standings(race);
  const placeOf = new Map(order.map((k, i) => [k.index, i + 1]));
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = drawn[n];
    if (!seg) continue;
    const scale = seg.p1.screen.scale;
    for (const sprite of seg.hidden ? [] : seg.sprites) {
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_W * (W / 2);
      const destW = scale * (SPRITE_W[sprite.kind] ?? 1000) * (W / 2);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      drawScenery(ctx, sprite.kind, destX, seg.p1.screen.y, destW);
      ctx.restore();
    }
    if (seg.index === 0 && !seg.hidden) drawFinishArch(ctx, seg);
    for (const lane of seg.hidden ? [] : seg.boxes) {
      const key = `${seg.index}:${lane}`;
      if ((race.boxesTaken.get(key) ?? 0) > race.time) continue;
      const bx = seg.p1.screen.x + lane * seg.p1.screen.w;
      const size = Math.min(82, scale * 620 * (W / 2));
      if (size > 7) drawItemBox(ctx, bx, seg.p1.screen.y - size * 0.55, size, race.time);
    }
    // Anything whose total falls inside this segment.
    const segStart = Math.floor(p.total / SEG_LEN) * SEG_LEN + n * SEG_LEN;
    const inSeg = (total) => total >= segStart && total < segStart + SEG_LEN;
    for (const peel of race.peels) {
      if (!inSeg(peel.total)) continue;
      const pos = trackPosition(race, drawn, baseIndex, peel.total, peel.x);
      if (pos) drawPeel(ctx, pos.x, pos.y, Math.min(74, pos.scale * 520 * (W / 2)));
    }
    for (const rocket of race.rockets) {
      if (!inSeg(rocket.total)) continue;
      const pos = trackPosition(race, drawn, baseIndex, rocket.total, rocket.x);
      if (pos) drawRocket(ctx, pos.x, pos.y - 26 * pos.scale * 900, Math.min(84, pos.scale * 600 * (W / 2)));
    }
    for (const rival of race.rivals) {
      if (!inSeg(rival.total)) continue;
      const pos = trackPosition(race, drawn, baseIndex, rival.total, rival.x);
      if (!pos) continue;
      const kartW = Math.min(400, pos.scale * 980 * (W / 2));
      if (kartW < 8) continue;
      drawKart(ctx, pos.x, pos.y, kartW, rival.index, {
        spin: rival.spinT > 0 ? (0.95 - rival.spinT) * Math.PI * 2 : 0,
        boost: rival.boostT > 0,
        shield: rival.shieldT > 0,
        lean: Math.sin(race.time * 2 + rival.wobble) * 0.4,
      });
      if (kartW > 52) {
        const label = `${placeOf.get(rival.index)} ${rival.name}`;
        const tw = Math.max(64, label.length * 11);
        panel(ctx, pos.x - tw / 2, pos.y - kartW * 1.02 - 30, tw, 26, 13);
        ctx.fillStyle = RACERS[rival.index].body;
        ctx.beginPath(); ctx.arc(pos.x - tw / 2 + 15, pos.y - kartW * 1.02 - 17, 7, 0, Math.PI * 2); ctx.fill();
        text(ctx, label, pos.x + 8, pos.y - kartW * 1.02 - 16, 17, INK, 'center', 900);
      }
    }
  }

  // Your kart, big at the bottom centre, leaning and bouncing with the road.
  const bounce = Math.abs(p.x) > 1 && p.speed > 3000 ? Math.sin(race.time * 46) * 3.5 : Math.sin(race.time * 9) * 1.4;
  const spin = p.spinT > 0 ? (0.95 - p.spinT) * Math.PI * 2 : 0;
  drawKart(ctx, W / 2 + (opts.steer ?? 0) * 16, H - 18 + bounce, 298, 0, {
    lean: (opts.steer ?? 0) + (p.drift.active ? p.drift.dir * 0.7 : 0),
    spin,
    boost: p.boostT > 0,
    shield: p.shieldT > 0,
    drift: p.drift.active,
    brake: opts.brake,
  });
}

function trackPosition(race, drawn, baseIndex, total, lateralX) {
  const p = race.player;
  const dz = total - p.total;
  if (dz < -1400 || dz > DRAW_DIST * SEG_LEN) return null;
  const n = Math.floor((total - Math.floor(p.total / SEG_LEN) * SEG_LEN) / SEG_LEN);
  const seg = drawn[n];
  if (!seg) return null;
  const frac = ((total % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const centerX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * frac;
  const y = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * frac;
  const scale = CAM_DEPTH / Math.max(60, dz + PLAYER_Z);
  return { x: centerX + lateralX * scale * ROAD_W * (W / 2), y, scale };
}

function drawFinishArch(ctx, seg) {
  const { x, y, w, scale } = seg.p1.screen;
  const pillarH = scale * 3300 * (H / 2);
  if (pillarH < 26) return;
  for (const side of [-1, 1]) {
    const px = x + side * w * 1.18;
    ctx.fillStyle = '#17324f';
    ctx.fillRect(px - w * 0.07, y - pillarH, w * 0.14, pillarH);
    ctx.fillStyle = '#ffc21f';
    ctx.fillRect(px - w * 0.07, y - pillarH, w * 0.14, pillarH * 0.12);
  }
  const bannerH = pillarH * 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x - w * 1.25, y - pillarH - bannerH * 0.4, w * 2.5, bannerH, 8);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.stroke();
  // Chequer strip along the banner foot.
  const cols = 14;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 ? INK : '#ffffff';
    ctx.fillRect(x - w * 1.25 + (i / cols) * w * 2.5, y - pillarH + bannerH * 0.42, (w * 2.5) / cols, bannerH * 0.18);
  }
  if (w > 90) text(ctx, 'SUNPETAL GRAND PRIX', x, y - pillarH + bannerH * 0.02, Math.min(40, w * 0.255), INK, 'center', 900);
}

function drawHud(ctx, race) {
  const p = race.player;
  const order = standings(race);
  // Position + lap, top-left, the two numbers that decide the race.
  panel(ctx, 18, 16, 232, 118);
  text(ctx, 'POSITION', 38, 42, 19, '#5b7a99', 'left', 800);
  text(ctx, `${p.place}`, 38, 94, 64, INK, 'left', 900);
  text(ctx, `/ 8`, 96, 104, 30, '#5b7a99', 'left', 800);
  text(ctx, `LAP ${p.lap}/${LAPS}`, 150, 94, 34, p.lap === LAPS ? '#ff5a3c' : INK, 'left', 900);

  // Race clock + nearest rival's intent, top-centre.
  panel(ctx, W / 2 - 118, 16, 236, 52);
  text(ctx, `⏱ ${formatTime(race.time)}`, W / 2, 43, 30, INK, 'center', 900);
  const intent = rivalIntent(race);
  if (intent) {
    const label = `${intent.name} · ${intent.text}`;
    const tw = Math.max(280, label.length * 13.5);
    panel(ctx, W / 2 - tw / 2, 78, tw, 40, 20);
    ctx.fillStyle = RACERS[intent.index].body;
    ctx.beginPath(); ctx.arc(W / 2 - tw / 2 + 24, 98, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, W / 2 + 12, 99, 21, INK, 'center', 900);
  }

  // Standings, top-right: all eight, gaps to you in seconds.
  panel(ctx, W - 268, 16, 250, 32 + 8 * 27);
  text(ctx, 'STANDINGS', W - 248, 36, 18, '#5b7a99', 'left', 800);
  order.forEach((kart, i) => {
    const y = 66 + i * 27;
    if (kart.index === 0) {
      ctx.fillStyle = 'rgba(255,194,31,0.35)';
      ctx.beginPath(); ctx.roundRect(W - 260, y - 13, 234, 26, 8); ctx.fill();
    }
    ctx.fillStyle = RACERS[kart.index].body;
    ctx.beginPath(); ctx.arc(W - 238, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}  ${kart.name}`, W - 220, y + 1, 21, INK, 'left', 900);
    const gap = kart.index === 0 ? 'YOU' : kart.finished ? 'FIN' : `${kart.total > p.total ? '+' : '−'}${Math.abs(kart.total - p.total) / MAX_SPEED < 0.05 ? '0.0' : (Math.abs(kart.total - p.total) / MAX_SPEED).toFixed(1)}s`;
    text(ctx, gap, W - 34, y + 1, 19, '#5b7a99', 'right', 800);
  });

  // Minimap, bottom-left: the whole loop, every kart a coloured dot.
  panel(ctx, 18, H - 196, 196, 178);
  text(ctx, 'TRACK MAP', 34, H - 172, 17, '#5b7a99', 'left', 800);
  const pts = race.track.mapPoints;
  ctx.strokeStyle = '#8490ab';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const mx = 34 + pt.x * 164;
    const my = H - 152 + pt.y * 118;
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  for (const kart of [...race.rivals, p]) {
    const frac = (((kart.total % race.track.length) + race.track.length) % race.track.length) / race.track.length;
    const pt = pts[Math.floor(frac * (pts.length - 1))];
    ctx.fillStyle = RACERS[kart.index].body;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = kart.index === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(34 + pt.x * 164, H - 152 + pt.y * 118, kart.index === 0 ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // Item slot + speed, bottom-right.
  panel(ctx, W - 402, H - 196, 168, 118);
  text(ctx, 'ITEM', W - 386, H - 172, 17, '#5b7a99', 'left', 800);
  if (p.item) {
    drawItemIcon(ctx, p.item, W - 318, H - 134, 60);
    text(ctx, ITEMS[p.item].label, W - 318, H - 94, 19, INK, 'center', 900);
  } else {
    text(ctx, '— empty —', W - 318, H - 126, 22, '#9db4cc', 'center', 800);
    text(ctx, 'grab a star box', W - 318, H - 98, 17, '#5b7a99', 'center', 700);
  }
  panel(ctx, W - 218, H - 196, 200, 118);
  const kmh = Math.round((p.speed / MAX_SPEED) * 168);
  text(ctx, `${kmh}`, W - 118, H - 138, 62, p.boostT > 0 ? '#ff7a2f' : INK, 'center', 900);
  text(ctx, 'km/h', W - 118, H - 98, 20, '#5b7a99', 'center', 800);
  if (p.boostT > 0) text(ctx, 'BOOST!', W - 118, H - 176, 21, '#ff7a2f', 'center', 900);

  // Drift charge meter, bottom-centre above your kart.
  const meterW = 300;
  panel(ctx, W / 2 - meterW / 2, H - 86, meterW, 40, 20);
  text(ctx, 'DRIFT', W / 2 - meterW / 2 + 16, H - 65, 17, '#5b7a99', 'left', 900);
  ctx.fillStyle = '#dce8f5';
  ctx.beginPath(); ctx.roundRect(W / 2 - meterW / 2 + 84, H - 76, meterW - 104, 20, 10); ctx.fill();
  const charge = p.drift.active ? Math.min(1, p.drift.charge / 1.4) : 0;
  if (charge > 0) {
    ctx.fillStyle = p.drift.charge >= 1.4 ? '#ff7a2f' : p.drift.charge >= 0.7 ? '#29b7d8' : '#9db4cc';
    ctx.beginPath(); ctx.roundRect(W / 2 - meterW / 2 + 84, H - 76, (meterW - 104) * charge, 20, 10); ctx.fill();
  }
  text(ctx, '↑ drive · ←→ steer · SHIFT drift · SPACE item · P pause', W / 2, H - 20, 17, 'rgba(23,50,79,0.75)', 'center', 700);
}

export function render(ctx, race, opts = {}) {
  drawSky(ctx, race);
  drawRoadAndWorld(ctx, race, opts);
  if (opts.screen !== 'title') drawHud(ctx, race);

  if (opts.banner) {
    const tw = Math.max(320, opts.banner.length * 23);
    panel(ctx, W / 2 - tw / 2, 128, tw, 64, 18);
    text(ctx, opts.banner, W / 2, 161, 37, INK, 'center', 900);
  }
  if (opts.screen === 'title') drawTitle(ctx, race);
  if (opts.screen === 'countdown') drawCountdown(ctx, opts.count);
  if (opts.screen === 'paused') {
    ctx.fillStyle = 'rgba(23,50,79,0.45)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 240, H / 2 - 110, 480, 220);
    text(ctx, 'PAUSED', W / 2, H / 2 - 52, 54, INK, 'center', 900);
    text(ctx, 'P resume · R restart race', W / 2, H / 2 + 14, 24, '#5b7a99', 'center', 700);
    text(ctx, 'M mute sound', W / 2, H / 2 + 52, 24, '#5b7a99', 'center', 700);
  }
  if (opts.screen === 'finish') drawFinish(ctx, race);
}

function drawTitle(ctx, race) {
  panel(ctx, W / 2 - 430, 92, 860, 470, 26);
  text(ctx, 'SUNPETAL', W / 2, 168, 84, '#ff8a1f', 'center', 900);
  text(ctx, 'GRAND PRIX', W / 2, 244, 84, INK, 'center', 900);
  text(ctx, '8 karts · 3 laps · items that bite back · one sneaky shortcut', W / 2, 306, 26, '#5b7a99', 'center', 800);
  const lines = [
    '↑ / W drive      ↓ / S brake      ← → / A D steer',
    'SHIFT + steer: drift — release for a blue or orange boost',
    'SPACE: use item   ·   star boxes favour whoever is losing',
    'Find the Petal Cut on the left-hander. First across the line wins.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 356 + i * 40, 24, INK, 'center', 700));
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.roundRect(W / 2 - 210, 496, 420, 58, 29); ctx.fill();
  text(ctx, 'PRESS ENTER TO RACE', W / 2, 526, 28, '#ffffff', 'center', 900);
  void race;
}

function drawCountdown(ctx, count) {
  // Start lights: three reds, then green on GO.
  panel(ctx, W / 2 - 150, 120, 300, 96, 20);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = count > 0 && i < 4 - count ? '#ff2e2e' : count === 0 ? '#37c978' : '#dce8f5';
    ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 168, 30, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, count > 0 ? `${count}` : 'GO!', W / 2, 262, 96, count > 0 ? '#ff5a3c' : '#37c978', 'center', 900);
}

function drawFinish(ctx, race) {
  const p = race.player;
  const order = standings(race);
  panel(ctx, W / 2 - 360, 84, 720, 520, 26);
  const headline = p.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${p.place}${['st', 'nd', 'rd'][p.place - 1] ?? 'th'} OF 8`;
  text(ctx, headline, W / 2, 146, 58, p.place === 1 ? '#ff8a1f' : INK, 'center', 900);
  text(ctx, `your time ${formatTime(p.finishTime)} · 3 laps of Sunpetal`, W / 2, 196, 24, '#5b7a99', 'center', 700);
  order.forEach((kart, i) => {
    const y = 248 + i * 40;
    if (kart.index === 0) {
      ctx.fillStyle = 'rgba(255,194,31,0.4)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 320, y - 18, 640, 36, 10); ctx.fill();
    }
    ctx.fillStyle = RACERS[kart.index].body;
    ctx.beginPath(); ctx.arc(W / 2 - 280, y, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}.  ${kart.name}`, W / 2 - 250, y + 1, 28, INK, 'left', 900);
    const detail = kart.finished ? formatTime(kart.finishTime) : `+${((raceDistanceGap(race, kart)) / MAX_SPEED).toFixed(1)}s back`;
    text(ctx, detail, W / 2 + 300, y + 1, 24, '#5b7a99', 'right', 800);
  });
  text(ctx, 'ENTER race again', W / 2, 578, 26, '#ff5a3c', 'center', 900);
}

function raceDistanceGap(race, kart) {
  return Math.max(0, LAPS * race.track.length - kart.total);
}
