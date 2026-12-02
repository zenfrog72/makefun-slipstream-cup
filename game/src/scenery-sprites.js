// scenery-sprites.js — SLIPSTREAM CUP roadside sprites (Canvas 2D vectors).
// scale = screen pixels per world unit; screen height ≈ scale * worldHeight.
// Most sprites are designed ~2600 world units tall max; the lighthouse ~3800.

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function ellipsePath(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
}

function fitFont(ctx, text, maxWidth, startSize) {
  let size = startSize;
  ctx.font = `bold ${size}px Arial, sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > maxWidth && w > 0) {
    size = Math.max(40, size * (maxWidth / w));
    ctx.font = `bold ${size}px Arial, sans-serif`;
  }
  return size;
}

const WORLD_H = {
  palm: 2600,
  lighthouse: 3800,
  rock: 850,
  grandstand: 2200,
  sign: 1400,
  pine: 2600,
  snowbank: 650,
  building: 2600,
  neon: 1800,
  lamp: 2300,
  brakeboard: 960,
  gantry: 3000,
  flag: 2100,
};

// opts: { text, color, time }
export function drawScenery(ctx, type, cx, groundY, scale, palette, opts = {}) {
  const u = scale;
  if (!u || u <= 0) return;
  const worldH = WORLD_H[type] || 1500;
  if (u * worldH < 2) return;
  const pal = palette || {};
  const accent = pal.accent || '#e63946';
  const time = opts.time || 0;

  ctx.save();
  ctx.globalAlpha *= 0.92;
  ctx.translate(cx, groundY);
  ctx.scale(u, u);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ellipsePath(ctx, 0, -15, worldH * 0.34, 95);
  ctx.fill();

  if (type === 'palm') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 150;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(60, -1000, 240, -1850);
    ctx.stroke();
    ctx.strokeStyle = '#2e9e5b';
    ctx.lineWidth = 95;
    for (let i = 0; i < 7; i++) {
      const a = -0.25 - i * 0.42;
      const len = 950 - (i % 3) * 120;
      ctx.beginPath();
      ctx.moveTo(240, -1900);
      ctx.quadraticCurveTo(
        240 + Math.cos(a) * len * 0.6,
        -1900 + Math.sin(a) * len * 0.55 - 160,
        240 + Math.cos(a) * len,
        -1900 + Math.sin(a) * len * 0.55 + 260
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4226';
    ellipsePath(ctx, 190, -1820, 95, 95);
    ctx.fill();
    ellipsePath(ctx, 300, -1800, 85, 85);
    ctx.fill();
  } else if (type === 'lighthouse') {
    // Drawn at 3800/5320 ≈ 0.714 of the original geometry so the full
    // tower (base, stripes, lamp room, roof apex) stands ~3800 world
    // units tall and fits in frame when seen ~80 segments ahead.
    ctx.save();
    ctx.scale(0.714, 0.714);
    // Tapered striped tower.
    ctx.beginPath();
    ctx.moveTo(-470, 0);
    ctx.lineTo(-320, -4300);
    ctx.lineTo(320, -4300);
    ctx.lineTo(470, 0);
    ctx.closePath();
    ctx.fillStyle = '#f7f3ea';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#d62828';
    for (let i = 0; i < 3; i++) {
      const y = -750 - i * 1350;
      ctx.fillRect(-500, y - 330, 1000, 660);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(-470, 0);
    ctx.lineTo(-320, -4300);
    ctx.lineTo(320, -4300);
    ctx.lineTo(470, 0);
    ctx.stroke();
    // Gallery + lamp room.
    ctx.fillStyle = '#26303e';
    ctx.fillRect(-430, -4480, 860, 180);
    ctx.fillRect(-250, -4950, 500, 470);
    const glow = ctx.createRadialGradient(0, -4720, 40, 0, -4720, 900);
    glow.addColorStop(0, 'rgba(255,240,170,0.85)');
    glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow;
    ellipsePath(ctx, 0, -4720, 900, 900);
    ctx.fill();
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(-190, -4900, 380, 360);
    // Slowly sweeping light beam from the lamp.
    const beamA = time * 0.55;
    const beamDir = Math.cos(beamA) >= 0 ? 1 : -1;
    const beamLen = 2600 * Math.abs(Math.cos(beamA)) + 500;
    const beamGrad = ctx.createLinearGradient(0, -4720, beamDir * beamLen, -4720);
    beamGrad.addColorStop(0, 'rgba(255,240,170,0.38)');
    beamGrad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4780);
    ctx.lineTo(beamDir * beamLen, -4720 - 260 - Math.sin(beamA) * 120);
    ctx.lineTo(beamDir * beamLen, -4720 + 260 + Math.sin(beamA) * 120);
    ctx.lineTo(0, -4660);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#26303e';
    ctx.beginPath();
    ctx.moveTo(-330, -4950);
    ctx.lineTo(0, -5320);
    ctx.lineTo(330, -4950);
    ctx.closePath();
    ctx.fill();
    // Base rocks.
    ctx.fillStyle = '#7d8590';
    ctx.beginPath();
    ctx.moveTo(-820, 0);
    ctx.lineTo(-560, -260);
    ctx.lineTo(-240, -120);
    ctx.lineTo(120, -300);
    ctx.lineTo(520, -140);
    ctx.lineTo(840, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (type === 'rock') {
    ctx.fillStyle = '#8b939e';
    ctx.beginPath();
    ctx.moveTo(-850, 0);
    ctx.lineTo(-620, -520);
    ctx.lineTo(-180, -820);
    ctx.lineTo(320, -640);
    ctx.lineTo(780, -280);
    ctx.lineTo(860, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9b2bd';
    ctx.beginPath();
    ctx.moveTo(-180, -820);
    ctx.lineTo(320, -640);
    ctx.lineTo(140, -180);
    ctx.lineTo(-360, -240);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6e7681';
    ctx.beginPath();
    ctx.moveTo(320, -640);
    ctx.lineTo(780, -280);
    ctx.lineTo(860, 0);
    ctx.lineTo(140, -180);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'grandstand') {
    // Tiered stand.
    ctx.fillStyle = '#d8dee8';
    ctx.beginPath();
    ctx.moveTo(-2200, 0);
    ctx.lineTo(-1850, -1450);
    ctx.lineTo(1850, -1450);
    ctx.lineTo(2200, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b9c3d4';
    for (let r = 0; r < 4; r++) {
      const y = -320 - r * 280;
      ctx.fillRect(-2050 + r * 90, y, 4100 - r * 180, 60);
    }
    // Crowd dots.
    const crowd = ['#e63946', '#ffd166', '#2a9d8f', '#f4f1de', '#4361ee', '#ff8fab'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 26; c++) {
        const x = -1900 + c * 150 + hash01(r * 40 + c) * 60;
        const y = -420 - r * 280 + hash01(c * 7 + r) * 50;
        ctx.fillStyle = crowd[Math.floor(hash01(r * 100 + c * 3) * crowd.length) % crowd.length];
        ellipsePath(ctx, x, y, 46, 46);
        ctx.fill();
      }
    }
    // Roof on posts + banner.
    ctx.fillStyle = '#3d4657';
    ctx.fillRect(-2050, -1450, 90, -520);
    ctx.fillRect(1960, -1450, 90, -520);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-2350, -1970);
    ctx.lineTo(2350, -1970);
    ctx.lineTo(2150, -2200);
    ctx.lineTo(-2150, -2200);
    ctx.closePath();
    ctx.fill();
    if (u * 4400 > 60) {
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fitFont(ctx, 'SLIPSTREAM CUP', 3400, 300);
      ctx.fillText('SLIPSTREAM CUP', 0, -2075);
    }
  } else if (type === 'sign') {
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(-42, -1400, 84, 1400);
    ctx.fillStyle = accent;
    ctx.fillRect(-580, -1400, 1160, 600);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 34;
    ctx.strokeRect(-580, -1400, 1160, 600);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, opts.text || '>>', 940, 400);
    ctx.fillText(opts.text || '>>', 0, -1100);
  } else if (type === 'pine') {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-80, -420, 160, 420);
    const tiers = [
      { y: -380, w: 1150, h: 950 },
      { y: -1050, w: 920, h: 900 },
      { y: -1680, w: 660, h: 920 },
    ];
    for (const t of tiers) {
      ctx.fillStyle = '#1f6f4a';
      ctx.beginPath();
      ctx.moveTo(-t.w / 2, t.y);
      ctx.lineTo(0, t.y - t.h);
      ctx.lineTo(t.w / 2, t.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(-t.w * 0.16, t.y - t.h * 0.72);
      ctx.lineTo(0, t.y - t.h);
      ctx.lineTo(t.w * 0.16, t.y - t.h * 0.72);
      ctx.lineTo(t.w * 0.05, t.y - t.h * 0.60);
      ctx.lineTo(-t.w * 0.05, t.y - t.h * 0.60);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'snowbank') {
    ctx.fillStyle = '#ffffff';
    ellipsePath(ctx, -520, -60, 620, 300);
    ctx.fill();
    ellipsePath(ctx, 120, -90, 760, 380);
    ctx.fill();
    ellipsePath(ctx, 700, -50, 520, 250);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,190,220,0.45)';
    ellipsePath(ctx, 260, -140, 420, 150);
    ctx.fill();
  } else if (type === 'building') {
    ctx.fillStyle = '#2a2f45';
    ctx.fillRect(-880, -2600, 1760, 2600);
    ctx.fillStyle = '#1c2033';
    ctx.fillRect(-880, -2600, 1760, 170);
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        const lit = hash01(r * 31 + c * 17 + Math.round(cx)) > 0.42;
        ctx.fillStyle = lit ? (hash01(r + c * 3) > 0.5 ? '#ffd166' : '#9be7ff') : '#12162a';
        ctx.fillRect(-720 + c * 320, -2280 + r * 310, 190, 200);
      }
    }
  } else if (type === 'neon') {
    const color = opts.color || accent;
    ctx.fillStyle = '#141428';
    ctx.fillRect(-640, -1800, 1280, 1800);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = hash01(r * 13 + c * 7) > 0.5 ? 'rgba(255,209,102,0.75)' : '#0c0e20';
        ctx.fillRect(-510 + c * 270, -860 + r * 205, 150, 130);
      }
    }
    // Glowing sign (layered rects instead of shadowBlur, which ignores scale).
    ctx.fillStyle = color;
    ctx.globalAlpha *= 0.22;
    ctx.fillRect(-615, -1785, 1230, 570);
    ctx.globalAlpha /= 0.22;
    ctx.globalAlpha *= 0.45;
    ctx.fillRect(-585, -1755, 1170, 510);
    ctx.globalAlpha /= 0.45;
    ctx.fillStyle = '#0b0b18';
    ctx.fillRect(-555, -1725, 1110, 450);
    ctx.strokeStyle = color;
    ctx.lineWidth = 32;
    ctx.strokeRect(-555, -1725, 1110, 450);
    if (u * 1110 > 26) {
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fitFont(ctx, opts.text || 'NEON', 980, 290);
      ctx.fillText(opts.text || 'NEON', 0, -1495);
    }
  } else if (type === 'lamp') {
    ctx.strokeStyle = '#2c3242';
    ctx.lineWidth = 80;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -2050);
    ctx.quadraticCurveTo(0, -2300, 340, -2320);
    ctx.stroke();
    const glow = ctx.createRadialGradient(380, -2300, 30, 380, -2300, 620);
    glow.addColorStop(0, 'rgba(255,240,180,0.9)');
    glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ellipsePath(ctx, 380, -2300, 620, 620);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ellipsePath(ctx, 380, -2300, 110, 110);
    ctx.fill();
  } else if (type === 'brakeboard') {
    // Board scaled to 1500 world units wide (≈0.75× the old board) so it
    // no longer fills a third of the frame or clips at approach distance.
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(-560, -320, 90, 320);
    ctx.fillRect(470, -320, 90, 320);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(-750, -960, 1500, 640);
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 42;
    ctx.strokeRect(-750, -960, 1500, 640);
    const text = opts.text || 'BRAKE 80m';
    let lines = [text];
    if (text.includes('—')) lines = text.split('—').map((s) => s.trim());
    else if (text.length > 11) {
      const parts = text.split(' ');
      lines = [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
    }
    // Text is fit to 1300 world units, inside the 1500-wide board.
    ctx.fillStyle = '#111318';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      fitFont(ctx, lines[0], 1300, 320);
      ctx.fillText(lines[0], 0, -635);
    } else {
      fitFont(ctx, lines[0], 1300, 270);
      ctx.fillText(lines[0], 0, -775);
      fitFont(ctx, lines[1], 1300, 270);
      ctx.fillText(lines[1], 0, -490);
    }
  } else if (type === 'gantry') {
    ctx.strokeStyle = '#39415a';
    ctx.lineWidth = 90;
    for (const sx of [-2600, 2600]) {
      ctx.beginPath();
      ctx.moveTo(sx - 140, 0);
      ctx.lineTo(sx - 140, -3000);
      ctx.moveTo(sx + 140, 0);
      ctx.lineTo(sx + 140, -3000);
      ctx.stroke();
      ctx.lineWidth = 55;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const y0 = -i * 600;
        ctx.moveTo(sx - 140, y0);
        ctx.lineTo(sx + 140, y0 - 600);
        ctx.moveTo(sx + 140, y0);
        ctx.lineTo(sx - 140, y0 - 600);
      }
      ctx.stroke();
      ctx.lineWidth = 90;
    }
    ctx.fillStyle = '#39415a';
    ctx.fillRect(-2900, -3000, 5800, 200);
    // Banner.
    ctx.fillStyle = '#101830';
    ctx.fillRect(-1950, -2980, 3900, 580);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 40;
    ctx.strokeRect(-1950, -2980, 3900, 580);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, opts.text || 'SLIPSTREAM CUP', 3600, 360);
    ctx.fillText(opts.text || 'SLIPSTREAM CUP', 0, -2680);
    // Checkered strip under the banner.
    const sq = 195;
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#111318' : '#f8f8f8';
      ctx.fillRect(-1950 + i * sq, -2400, sq, 170);
    }
  } else if (type === 'flag') {
    ctx.strokeStyle = '#3d4657';
    ctx.lineWidth = 60;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -2100);
    ctx.stroke();
    const cols = 5;
    const rows = 3;
    const fw = 980;
    const fh = 580;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const wave = Math.sin(time * 7 + c * 0.9) * 55 * (c / cols);
        ctx.fillStyle = (c + r) % 2 === 0 ? '#111318' : '#f8f8f8';
        ctx.fillRect(30 + (fw / cols) * c, -2100 + (fh / rows) * r + wave, fw / cols + 4, fh / rows + 4);
      }
    }
  }

  ctx.restore();
}
