// Kart and item artwork, drawn as chunky vector shapes so every racer reads by
// colour alone at screenshot size: fat rear tyres, a spoiler, the driver's
// helmet, and exhaust flames when a boost is burning. No image files at all.
import { RACERS } from './config.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// Draw one kart from behind, centred at (x, y) on the road surface, w pixels wide.
// opts: lean (-1..1 steering tilt), spin (radians while spun), boost, shield,
// drift (smoke), brake (brake lights).
export function drawKart(ctx, x, y, w, racerIndex, opts = {}) {
  const racer = RACERS[racerIndex];
  const h = w * 0.78;
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow first, unrotated, so a spinning kart still sits on the road.
  ctx.fillStyle = 'rgba(23,50,79,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.56, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  if (opts.drift) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * w * 0.52, -h * 0.05, w * 0.17, h * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.rotate((opts.spin ?? 0) + (opts.lean ?? 0) * 0.09);

  // Boost flames behind the exhausts.
  if (opts.boost) {
    for (const s of [-1, 1]) {
      const fx = s * w * 0.2;
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, h * 0.22);
      grad.addColorStop(0, '#fff3a6');
      grad.addColorStop(0.45, '#ffb02e');
      grad.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.075, -h * 0.18);
      ctx.lineTo(fx + w * 0.075, -h * 0.18);
      ctx.lineTo(fx, h * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear tyres with hubs.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#232a36';
    rounded(ctx, s * w * 0.5 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.06);
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.arc(s * w * 0.5, -h * 0.16, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body shell and darker lower trim.
  ctx.fillStyle = racer.body;
  rounded(ctx, -w * 0.46, -h * 0.52, w * 0.92, h * 0.4, w * 0.13);
  ctx.fillStyle = racer.dark;
  rounded(ctx, -w * 0.46, -h * 0.3, w * 0.92, h * 0.18, w * 0.08);
  // White racing stripe up the back.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  rounded(ctx, -w * 0.09, -h * 0.52, w * 0.18, h * 0.4, w * 0.05);
  // Brake lights.
  ctx.fillStyle = opts.brake ? '#ff2e2e' : '#b8433a';
  rounded(ctx, -w * 0.42, -h * 0.34, w * 0.16, h * 0.09, w * 0.03);
  rounded(ctx, w * 0.26, -h * 0.34, w * 0.16, h * 0.09, w * 0.03);
  // Spoiler on two struts.
  ctx.fillStyle = racer.dark;
  rounded(ctx, -w * 0.34, -h * 0.72, w * 0.09, h * 0.22, w * 0.03);
  rounded(ctx, w * 0.25, -h * 0.72, w * 0.09, h * 0.22, w * 0.03);
  ctx.fillStyle = racer.body;
  rounded(ctx, -w * 0.47, -h * 0.82, w * 0.94, h * 0.13, w * 0.06);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rounded(ctx, -w * 0.47, -h * 0.82, w * 0.94, h * 0.045, w * 0.03);

  // Driver: suit shoulders, arms to the wheel, big helmet with a stripe.
  ctx.fillStyle = racer.dark;
  rounded(ctx, -w * 0.24, -h * 0.78, w * 0.48, h * 0.34, w * 0.14);
  ctx.strokeStyle = racer.dark;
  ctx.lineWidth = w * 0.09;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.2, -h * 0.66);
    ctx.lineTo(s * w * 0.34, -h * 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = racer.helmet;
  ctx.beginPath();
  ctx.arc(0, -h * 0.86, w * 0.165, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  rounded(ctx, -w * 0.045, -h * 1.03, w * 0.09, h * 0.34, w * 0.04);

  ctx.restore();

  // Bubble shield wraps the whole kart.
  if (opts.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(90,220,255,0.95)';
    ctx.fillStyle = 'rgba(140,230,255,0.20)';
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.48, w * 0.68, h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.34, y - h * 0.92, w * 0.13, h * 0.07, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Item icons, drawn the same in the HUD slot and floating over the track.
export function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size;
  if (kind === 'rocket') {
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.34, -s * 0.1, s * 0.26, s * 0.34);
    ctx.lineTo(-s * 0.26, s * 0.34);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.1, 0, -s * 0.55);
    ctx.fill();
    ctx.fillStyle = '#ffc21f';
    ctx.beginPath();
    ctx.arc(0, -s * 0.08, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17324f';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.24, s * 0.12);
      ctx.lineTo(side * s * 0.52, s * 0.52);
      ctx.lineTo(side * s * 0.2, s * 0.44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, s * 0.4);
    ctx.lineTo(s * 0.16, s * 0.4);
    ctx.lineTo(0, s * 0.72);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'boost') {
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.moveTo(s * 0.08, -s * 0.58);
    ctx.lineTo(-s * 0.34, s * 0.12);
    ctx.lineTo(-s * 0.02, s * 0.12);
    ctx.lineTo(-s * 0.14, s * 0.58);
    ctx.lineTo(s * 0.38, -s * 0.14);
    ctx.lineTo(s * 0.04, -s * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d98e00';
    ctx.lineWidth = s * 0.06;
    ctx.stroke();
  } else if (kind === 'shield') {
    ctx.strokeStyle = '#29b7d8';
    ctx.fillStyle = 'rgba(140,230,255,0.45)';
    ctx.lineWidth = s * 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.18, -s * 0.22, s * 0.13, s * 0.07, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'peel') {
    ctx.fillStyle = '#ffe14d';
    for (const a of [-0.9, -0.3, 0.3, 0.9]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.2, s * 0.05, -s * 0.55);
      ctx.quadraticCurveTo(-s * 0.1, -s * 0.15, -s * 0.12, s * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#37c978';
    rounded(ctx, -s * 0.07, -s * 0.62, s * 0.14, s * 0.24, s * 0.05);
  }
  ctx.restore();
}

// A floating item box on the track: bright crate, big star, bobbing glow ring.
export function drawItemBox(ctx, x, y, size, t) {
  const bob = Math.sin(t * 3.2 + x * 0.01) * size * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(23,50,79,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.62 - bob, size * 0.5, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a1f';
  rounded(ctx, -size / 2, -size / 2, size, size, size * 0.16);
  ctx.fillStyle = '#ffc21f';
  rounded(ctx, -size / 2, -size / 2, size, size * 0.34, size * 0.16);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.16);
  ctx.stroke();
  // Star.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size * 0.32 : size * 0.14;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r + size * 0.06;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPeel(ctx, x, y, size) {
  drawItemIcon(ctx, 'peel', x, y - size * 0.2, size);
}

export function drawRocket(ctx, x, y, size) {
  ctx.save();
  ctx.rotate(0.5); // nose up-forward, seen from behind-side
  drawItemIcon(ctx, 'rocket', x, y, size);
  ctx.restore();
}
