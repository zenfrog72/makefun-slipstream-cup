// car-sprites.js — SLIPSTREAM CUP car drawing (rear 3/4 view, Canvas 2D vectors).

export function shadeColor(hex, factor) {
  if (typeof hex !== 'string') return '#888888';
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return '#888888';
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) * factor);
  const g = clamp(((num >> 8) & 255) * factor);
  const b = clamp((num & 255) * factor);
  return `rgb(${r},${g},${b})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function ellipsePath(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
}

function drawWheel(ctx, x, bottomY, wheelW, wheelH) {
  // Dark tire block with a lighter hub, sized to read as a wheel at the
  // lower body corners rather than a dot.
  ctx.fillStyle = '#101116';
  roundRectPath(ctx, x - wheelW / 2, bottomY - wheelH, wheelW, wheelH, wheelW * 0.30);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x - wheelW / 2, bottomY - wheelH * 0.78, wheelW, Math.max(1, wheelH * 0.06));
  ctx.fillRect(x - wheelW / 2, bottomY - wheelH * 0.24, wheelW, Math.max(1, wheelH * 0.06));
  ctx.fillStyle = '#d7deea';
  ellipsePath(ctx, x, bottomY - wheelH * 0.40, wheelW * 0.34, wheelW * 0.34);
  ctx.fill();
  ctx.fillStyle = '#454e61';
  ellipsePath(ctx, x, bottomY - wheelH * 0.40, wheelW * 0.15, wheelW * 0.15);
  ctx.fill();
}

// opts: { steer, driftAngle, brake, nitro, smoke, time, name, number }
export function drawCar(ctx, cx, groundY, widthPx, carId, color, opts = {}) {
  const w = Math.max(4, widthPx);
  const id = carId === 'bruiser' || carId === 'wasp' ? carId : 'dart';
  const time = opts.time || 0;
  const steer = Math.max(-1, Math.min(1, opts.steer || 0));
  const drift = Math.max(0, Math.min(1, opts.driftAngle || 0));
  const dir = steer < 0 ? -1 : 1;
  const base = color || '#e63946';
  const dark = shadeColor(base, 0.62);
  const darker = shadeColor(base, 0.42);
  const light = shadeColor(base, 1.35);
  const lowerBand = shadeColor(base, 0.68);
  const topH = id === 'bruiser' ? w * 0.65 : id === 'wasp' ? w * 0.62 : w * 0.46;
  // Central twin exhausts; the nitro cones share these origins.
  const exhaustOffs = id === 'bruiser' ? [-w * 0.09, w * 0.09] : [-w * 0.07, w * 0.07];

  // Soft shadow (stays ground-aligned).
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ellipsePath(ctx, cx, groundY - w * 0.012, w * 0.56, w * 0.065);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ellipsePath(ctx, cx, groundY - w * 0.012, w * 0.68, w * 0.085);
  ctx.fill();

  // Tire smoke: five small puffs (radius 0.08–0.12× width, alpha
  // 0.32–0.42) trailing mostly sideways opposite the drift with only a
  // slight rise, so they stay low by the rear wheels instead of ballooning
  // into big grey circles at player-car scale or up over the HUD/minimap.
  // The first puffs draw behind the car; the rest draw after the body
  // (below) so the smoke still reads over the rear bumper in the cover shot.
  const drawSmokePuffs = (from, to) => {
    if (!opts.smoke) return;
    for (let i = from; i < to; i++) {
      const phase = (time * 1.4 + i / 5) % 1;
      const wheelX = cx + (i % 2 === 0 ? -w * 0.43 : w * 0.44);
      const px = wheelX - dir * phase * w * 0.55;
      const py = groundY - w * 0.04 - phase * w * 0.08;
      const r = w * (0.08 + phase * 0.04);
      ctx.fillStyle = `rgba(212,218,226,${(0.42 - phase * 0.10).toFixed(3)})`;
      ellipsePath(ctx, px, py, r, r * 0.78);
      ctx.fill();
    }
  };
  drawSmokePuffs(0, 2);

  // Nitro flame cones behind the exhausts (toward the viewer = downward):
  // orange outer cone with a blue core, flickering with time.
  if (opts.nitro) {
    for (const off of exhaustOffs) {
      const flicker = 0.82 + 0.18 * Math.sin(time * 46 + off * 0.05);
      const len = w * 0.35 * flicker;
      const ex = cx + off;
      const ey = groundY - w * 0.045;
      ctx.fillStyle = 'rgba(255,122,26,0.88)';
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.050, ey);
      ctx.quadraticCurveTo(ex, ey + len, ex + w * 0.050, ey);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(66,165,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.032, ey);
      ctx.quadraticCurveTo(ex, ey + len * 0.70, ex + w * 0.032, ey);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,230,0.95)';
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.014, ey);
      ctx.quadraticCurveTo(ex, ey + len * 0.34, ex + w * 0.014, ey);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(drift * 0.16 * dir + steer * 0.015);
  ctx.translate(-drift * dir * w * 0.05, 0);

  // Rear wheels at the lower body corners, partially outside the body
  // silhouette (near-side right wheel slightly larger for the 3/4 feel).
  const wheelW = id === 'bruiser' ? w * 0.19 : id === 'wasp' ? w * 0.17 : w * 0.16;
  const wheelH = id === 'bruiser' ? w * 0.25 : w * 0.21;
  drawWheel(ctx, -w * 0.45, 0, wheelW, wheelH);
  drawWheel(ctx, w * 0.45, 0, wheelW * 1.08, wheelH * 1.05);

  // Body silhouette per car; shading is clipped to it below.
  function bodyPath() {
    ctx.beginPath();
    if (id === 'dart') {
      ctx.moveTo(-w * 0.48, -w * 0.055);
      ctx.lineTo(-w * 0.50, -w * 0.20);
      ctx.lineTo(-w * 0.34, -w * 0.30);
      ctx.lineTo(-w * 0.16, -w * 0.375);
      ctx.lineTo(w * 0.18, -w * 0.375);
      ctx.lineTo(w * 0.38, -w * 0.28);
      ctx.lineTo(w * 0.50, -w * 0.175);
      ctx.lineTo(w * 0.48, -w * 0.055);
    } else if (id === 'bruiser') {
      const r = w * 0.045;
      ctx.moveTo(-w * 0.50 + r, -w * 0.365);
      ctx.lineTo(w * 0.50 - r, -w * 0.365);
      ctx.arcTo(w * 0.50, -w * 0.365, w * 0.50, -w * 0.365 + r, r);
      ctx.lineTo(w * 0.50, -w * 0.055 - r);
      ctx.arcTo(w * 0.50, -w * 0.055, w * 0.50 - r, -w * 0.055, r);
      ctx.lineTo(-w * 0.50 + r, -w * 0.055);
      ctx.arcTo(-w * 0.50, -w * 0.055, -w * 0.50, -w * 0.055 - r, r);
      ctx.lineTo(-w * 0.50, -w * 0.365 + r);
      ctx.arcTo(-w * 0.50, -w * 0.365, -w * 0.50 + r, -w * 0.365, r);
    } else {
      ctx.moveTo(-w * 0.48, -w * 0.055);
      ctx.quadraticCurveTo(-w * 0.52, -w * 0.26, -w * 0.30, -w * 0.345);
      ctx.quadraticCurveTo(-w * 0.22, -w * 0.48, w * 0.02, -w * 0.485);
      ctx.quadraticCurveTo(w * 0.28, -w * 0.48, w * 0.40, -w * 0.32);
      ctx.quadraticCurveTo(w * 0.52, -w * 0.24, w * 0.48, -w * 0.055);
    }
    ctx.closePath();
  }

  ctx.fillStyle = base;
  bodyPath();
  ctx.fill();

  // Panel shading clipped to the body: darker lower band, lighter top
  // highlight along the upper shoulder.
  ctx.save();
  bodyPath();
  ctx.clip();
  ctx.fillStyle = lowerBand;
  ctx.fillRect(-w * 0.52, -w * 0.155, w * 1.04, w * 0.10);
  ctx.fillStyle = light;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-w * 0.52, -w * 0.40, w * 1.04, w * 0.045);
  ctx.globalAlpha = 1;
  ctx.restore();

  if (id === 'dart') {
    // Cabin, shifted left so the right flank reads.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-w * 0.27, -w * 0.36);
    ctx.lineTo(-w * 0.17, -w * 0.445);
    ctx.lineTo(w * 0.09, -w * 0.445);
    ctx.lineTo(w * 0.19, -w * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-w * 0.17, -w * 0.445, w * 0.26, w * 0.018);
    ctx.globalAlpha = 1;
    // Small lip spoiler (≤0.8× body width) with tiny endplates.
    ctx.fillStyle = darker;
    roundRectPath(ctx, -w * 0.39, -w * 0.255, w * 0.78, w * 0.032, w * 0.014);
    ctx.fill();
    ctx.fillRect(-w * 0.39, -w * 0.275, w * 0.022, w * 0.052);
    ctx.fillRect(w * 0.368, -w * 0.275, w * 0.022, w * 0.052);
  } else if (id === 'bruiser') {
    // Squared cabin with a top highlight.
    ctx.fillStyle = dark;
    roundRectPath(ctx, -w * 0.31, -w * 0.505, w * 0.60, w * 0.16, w * 0.03);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-w * 0.31, -w * 0.505, w * 0.60, w * 0.02);
    ctx.globalAlpha = 1;
    // Tall rear wing on struts (0.8× body width) with endplates.
    ctx.fillStyle = darker;
    ctx.fillRect(-w * 0.26, -w * 0.60, w * 0.045, w * 0.16);
    ctx.fillRect(w * 0.215, -w * 0.60, w * 0.045, w * 0.16);
    roundRectPath(ctx, -w * 0.40, -w * 0.645, w * 0.80, w * 0.06, w * 0.02);
    ctx.fill();
    ctx.fillRect(-w * 0.40, -w * 0.66, w * 0.03, w * 0.115);
    ctx.fillRect(w * 0.37, -w * 0.66, w * 0.03, w * 0.115);
  } else {
    // Wasp: small swept roof fin + wing (0.8× body width) with endplates.
    ctx.fillStyle = darker;
    ctx.beginPath();
    ctx.moveTo(-w * 0.012, -w * 0.48);
    ctx.lineTo(w * 0.012, -w * 0.48);
    ctx.lineTo(w * 0.012, -w * 0.545);
    ctx.lineTo(-w * 0.012, -w * 0.528);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-w * 0.24, -w * 0.585, w * 0.04, w * 0.14);
    ctx.fillRect(w * 0.20, -w * 0.585, w * 0.04, w * 0.14);
    roundRectPath(ctx, -w * 0.40, -w * 0.62, w * 0.80, w * 0.055, w * 0.02);
    ctx.fill();
    ctx.fillRect(-w * 0.40, -w * 0.635, w * 0.028, w * 0.105);
    ctx.fillRect(w * 0.372, -w * 0.635, w * 0.028, w * 0.105);
  }

  // Right flank panel + side stripe (lighter shade) for the 3/4 read.
  ctx.fillStyle = shadeColor(base, 0.86);
  ctx.beginPath();
  ctx.moveTo(w * 0.16, -w * 0.30);
  ctx.lineTo(w * 0.495, -w * 0.19);
  ctx.lineTo(w * 0.485, -w * 0.06);
  ctx.lineTo(w * 0.16, -w * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(w * 0.17, -w * 0.155);
  ctx.lineTo(w * 0.49, -w * 0.115);
  ctx.lineTo(w * 0.49, -w * 0.085);
  ctx.lineTo(w * 0.17, -w * 0.115);
  ctx.closePath();
  ctx.fill();

  // Rear window with a light streak.
  const winY = id === 'bruiser' ? -w * 0.49 : id === 'wasp' ? -w * 0.465 : -w * 0.435;
  ctx.fillStyle = '#16202e';
  ctx.beginPath();
  ctx.moveTo(-w * 0.20, winY + w * 0.075);
  ctx.lineTo(-w * 0.13, winY);
  ctx.lineTo(w * 0.10, winY);
  ctx.lineTo(w * 0.16, winY + w * 0.075);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.10, winY + w * 0.07);
  ctx.lineTo(-w * 0.045, winY + w * 0.005);
  ctx.lineTo(w * 0.015, winY + w * 0.005);
  ctx.lineTo(-w * 0.04, winY + w * 0.07);
  ctx.closePath();
  ctx.fill();

  // Segmented taillight bar: five lit segments with dark gaps between.
  const tailY = id === 'dart' ? -w * 0.215 : -w * 0.27;
  if (opts.brake) {
    ctx.fillStyle = 'rgba(255,42,42,0.35)';
    roundRectPath(ctx, -w * 0.43, tailY - w * 0.018, w * 0.86, w * 0.085, w * 0.03);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,10,14,0.9)';
  roundRectPath(ctx, -w * 0.41, tailY - w * 0.006, w * 0.82, w * 0.062, w * 0.02);
  ctx.fill();
  const segCount = 5;
  const segGap = w * 0.016;
  const segW = (w * 0.80 - segGap * (segCount - 1)) / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = -w * 0.40 + i * (segW + segGap);
    ctx.fillStyle = opts.brake ? '#ff2a2a' : '#8c1424';
    roundRectPath(ctx, sx, tailY, segW, w * 0.05, w * 0.012);
    ctx.fill();
    ctx.fillStyle = opts.brake ? 'rgba(255,180,160,0.85)' : 'rgba(255,120,130,0.45)';
    ctx.fillRect(sx + segW * 0.12, tailY + w * 0.008, segW * 0.76, Math.max(1, w * 0.010));
  }

  // Rear diffuser: dark panel with pronounced vertical fins.
  ctx.fillStyle = 'rgba(12,13,18,0.92)';
  roundRectPath(ctx, -w * 0.46, -w * 0.090, w * 0.92, w * 0.052, w * 0.015);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const fx = -w * 0.375 + i * w * 0.15;
    ctx.fillStyle = 'rgba(210,220,238,0.55)';
    ctx.fillRect(fx, -w * 0.088, Math.max(1, w * 0.016), w * 0.046);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(fx + Math.max(1, w * 0.016), -w * 0.088, Math.max(1, w * 0.008), w * 0.046);
  }

  // Door seam + side mirror on the visible flank (3/4 detail).
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.beginPath();
  ctx.moveTo(w * 0.30, -w * 0.27);
  ctx.quadraticCurveTo(w * 0.34, -w * 0.17, w * 0.31, -w * 0.07);
  ctx.stroke();
  ctx.fillStyle = darker;
  roundRectPath(ctx, w * 0.205, -w * 0.335, w * 0.055, w * 0.035, w * 0.012);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,220,255,0.85)';
  roundRectPath(ctx, w * 0.215, -w * 0.328, w * 0.035, w * 0.021, w * 0.008);
  ctx.fill();

  // Number roundel (≈0.15× width) on the right side of the rear.
  const num = opts.number != null ? opts.number : 7;
  ctx.fillStyle = '#ffffff';
  ellipsePath(ctx, w * 0.28, -w * 0.125, w * 0.075, w * 0.075);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();
  ctx.fillStyle = '#111318';
  ctx.font = `bold ${Math.max(6, w * 0.095)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), w * 0.28, -w * 0.122);

  // Central twin exhausts.
  for (const off of exhaustOffs) {
    ctx.fillStyle = '#22242c';
    ellipsePath(ctx, off, -w * 0.045, w * 0.028, w * 0.028);
    ctx.fill();
    ctx.strokeStyle = '#9aa3b5';
    ctx.lineWidth = Math.max(1, w * 0.007);
    ctx.stroke();
    if (opts.nitro) {
      ctx.fillStyle = 'rgba(255,170,60,0.95)';
      ellipsePath(ctx, off, -w * 0.045, w * 0.014, w * 0.014);
      ctx.fill();
    }
  }

  ctx.restore();

  // Remaining drift smoke puffs, over the rear bumper.
  drawSmokePuffs(2, 5);

  // Name plate above the car.
  if (opts.name && w > 70) {
    const fontPx = Math.max(11, w * 0.06);
    ctx.font = `bold ${fontPx}px Arial, sans-serif`;
    const textW = ctx.measureText(String(opts.name)).width;
    const plateW = textW + fontPx * 1.1;
    const plateH = fontPx * 1.55;
    const px = cx - plateW / 2;
    const py = groundY - topH - plateH - w * 0.03;
    ctx.fillStyle = 'rgba(10,12,20,0.85)';
    roundRectPath(ctx, px, py, plateW, plateH, plateH * 0.32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.name), cx, py + plateH / 2 + 1);
  }
}
