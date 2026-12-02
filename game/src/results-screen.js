// results-screen.js — post-race results over the frozen race scene.
// Main renders the race first; this module only draws the overlay.

import { formatLapTime } from './race-state.js';
import { TRACK_DEFS } from './track-data.js';

const ACCENT = '#ffd23f';
const FONT = "'Arial Black', Arial, sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(10,14,26,0.93)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawCheckeredFlag(ctx, x, y, w, h, time) {
  const cols = 8;
  const rows = 5;
  const cw = w / cols;
  const ch = h / rows;
  for (let c = 0; c < cols; c++) {
    const wave = Math.sin(time * 4 + c * 0.6) * 3;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#f5f5f5' : '#14161c';
      ctx.fillRect(x + c * cw, y + r * ch + wave, cw, ch);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y - 3, w, h + 6);
}

export function layoutResults(width, height) {
  return { continueButton: { x: width - 290, y: height - 84, w: 250, h: 56 } };
}

export function drawResults(ctx, race, cup, summary, width, height) {
  if (!summary) return;
  const fxTime = race ? race.fxTime || 0 : 0;
  ctx.save();

  // Dim the frozen race, heavier toward the bottom.
  const grad = ctx.createLinearGradient(0, height / 3, 0, height);
  grad.addColorStop(0, 'rgba(4,6,12,0)');
  grad.addColorStop(0.45, 'rgba(4,6,12,0.72)');
  grad.addColorStop(1, 'rgba(4,6,12,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(4,6,12,0.35)';
  ctx.fillRect(0, 0, width, height / 3);

  // Top banner with a waving checkered flag.
  const p = summary.playerPosition;
  const bannerText = p === 1 ? 'P1 — RACE WIN' : p <= 3 ? `P${p} — PODIUM` : `P${p} — FINISH`;
  ctx.font = `bold 48px ${FONT}`;
  const tw = ctx.measureText(bannerText).width;
  const bx = (width - tw) / 2;
  rr(ctx, bx - 110, 28, tw + 170, 84, 16);
  ctx.fillStyle = 'rgba(8,12,24,0.88)';
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawCheckeredFlag(ctx, bx - 96, 44, 64, 40, fxTime);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(bannerText, bx - 16, 86);

  // Podium confetti drifting down behind the panels.
  if (p <= 3) {
    const colors = ['#ffd23f', '#39d0ff', '#ff7a1a', '#3ddc5a', '#ffffff'];
    for (let i = 0; i < 70; i++) {
      const seedX = (i * 137.5) % width;
      const speed = 40 + (i % 5) * 18;
      const yy = ((i * 89 + fxTime * speed) % (height + 20)) - 10;
      const sway = Math.sin(fxTime * 3 + i) * 8;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(seedX + sway, yy, 6, 10);
    }
  }

  // Left panel: full race order.
  const lp = { x: 40, y: 150, w: 560, h: 430 };
  panel(ctx, lp.x, lp.y, lp.w, lp.h);
  const trackName = race && race.track && race.track.def ? race.track.def.name : '';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(`RESULTS — ${String(trackName).toUpperCase()}`, lp.x + 20, lp.y + 36);
  const cols = { pos: lp.x + 20, name: lp.x + 76, gap: lp.x + 250, best: lp.x + 360, pts: lp.x + lp.w - 20 };
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#9fb7ff';
  ctx.fillText('POS', cols.pos, lp.y + 66);
  ctx.fillText('RACER', cols.name, lp.y + 66);
  ctx.fillText('GAP', cols.gap, lp.y + 66);
  ctx.fillText('BEST LAP', cols.best, lp.y + 66);
  ctx.textAlign = 'right';
  ctx.fillText('PTS', cols.pts, lp.y + 66);
  summary.order.forEach((row, i) => {
    const ry = lp.y + 76 + i * 32;
    const isPlayer = row.id === 'you';
    if (isPlayer) {
      ctx.fillStyle = ACCENT;
      ctx.fillRect(lp.x + 10, ry, lp.w - 20, 30);
    }
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillStyle = isPlayer ? '#141414' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${row.position}`, cols.pos, ry + 21);
    ctx.fillText(isPlayer ? 'YOU' : row.name, cols.name, ry + 21);
    ctx.fillText(row.position === 1 ? '—' : `+${(row.gapSeconds || 0).toFixed(2)}s`, cols.gap, ry + 21);
    ctx.fillText(row.bestLap != null ? formatLapTime(row.bestLap) : '—', cols.best, ry + 21);
    ctx.textAlign = 'right';
    ctx.fillText(`+${row.points}`, cols.pts, ry + 21);
  });
  if (race) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`YOUR TIME ${formatLapTime(race.time)}`, lp.x + 20, lp.y + 400);
  }

  // Right panel: your laps, best-lap chart and the cup block.
  const rp = { x: 640, y: 150, w: 600, h: 430 };
  panel(ctx, rp.x, rp.y, rp.w, rp.h);
  let cy = rp.y + 38;
  if (summary.newBestLap) {
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = ACCENT;
    ctx.textAlign = 'left';
    ctx.fillText(`NEW BEST LAP ${formatLapTime(summary.playerBestLap)}`, rp.x + 20, cy);
    cy += 30;
  }
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('YOUR LAPS', rp.x + 20, cy);
  cy += 10;
  const laps = summary.playerLapTimes || [];
  const boxW = (rp.w - 40 - 16) / 3;
  laps.slice(0, 3).forEach((t, i) => {
    const bx2 = rp.x + 20 + i * (boxW + 8);
    rr(ctx, bx2, cy, boxW, 46, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    ctx.fillText(`LAP ${i + 1}`, bx2 + boxW / 2, cy + 18);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(formatLapTime(t), bx2 + boxW / 2, cy + 40);
  });
  // 12px extra clearance so the BEST LAPS label clears the lap boxes.
  cy += 70;
  ctx.textAlign = 'left';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('BEST LAPS', rp.x + 20, cy);
  cy += 8;
  const bests = summary.order.map((r) => r.bestLap).filter((v) => v != null);
  const minB = bests.length ? Math.min(...bests) : 0;
  const maxB = bests.length ? Math.max(...bests) : 1;
  summary.order.forEach((row, i) => {
    // Pitch tightened from 21 to 19.5 to reclaim the 12px moved above.
    const ry = cy + i * 19.5;
    const isPlayer = row.id === 'you';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillStyle = isPlayer ? ACCENT : '#cfe0ff';
    ctx.textAlign = 'left';
    ctx.fillText(isPlayer ? 'YOU' : row.name, rp.x + 20, ry + 15);
    const frac = row.bestLap != null
      ? 1 - ((row.bestLap - minB) / Math.max(0.001, maxB - minB)) * 0.55
      : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(rp.x + 130, ry, 300, 14);
    ctx.fillStyle = isPlayer ? ACCENT : '#5b7fb8';
    ctx.fillRect(rp.x + 130, ry, 300 * frac, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row.bestLap != null ? formatLapTime(row.bestLap) : '—', rp.x + 440, ry + 15);
  });
  cy += 8 * 19.5 + 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rp.x + 20, cy);
  ctx.lineTo(rp.x + rp.w - 20, cy);
  ctx.stroke();
  cy += 26;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`CUP POINTS ${summary.cupPointsTotal}`, rp.x + 20, cy);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = ACCENT;
  ctx.fillText(`+${summary.creditsEarned}cr EARNED`, rp.x + 20, cy + 26);
  if (summary.cupComplete && summary.grade) {
    const g = summary.grade;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CHAMPIONSHIP GRADE', rp.x + 20, cy + 54);
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`P${g.rank} OVERALL`, rp.x + 20, cy + 76);
    const cx = rp.x + rp.w - 84;
    const cyy = cy + 26;
    ctx.beginPath();
    ctx.arc(cx, cyy, 46, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,210,63,0.15)';
    ctx.fill();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = `bold 56px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.fillText(g.grade, cx, cyy + 20);
  } else {
    const nextId = cup.trackOrder[cup.raceIndex];
    const nextDef = TRACK_DEFS.find((t) => t.id === nextId);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`NEXT: ${nextDef ? nextDef.name.toUpperCase() : ''}`, rp.x + 20, cy + 54);
  }

  // Continue button.
  const cb = layoutResults(width, height).continueButton;
  rr(ctx, cb.x, cb.y, cb.w, cb.h, 12);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#141414';
  ctx.fillText(summary.cupComplete ? 'NEW CUP' : 'CONTINUE', cb.x + cb.w / 2, cb.y + 37);

  ctx.restore();
}
