// hud.js — in-race heads-up display. Panels hug the screen edges so the
// road center stays clear; the banner and drift popup are transient
// narration in the center third.

import { formatLapTime, kmh } from './race-state.js';
import { drawMinimap } from './minimap.js';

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
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(8,12,24,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function outlined(ctx, text, x, y, fill) {
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawCheckeredStrip(ctx, width, time) {
  const cell = 16;
  for (let col = 0; col * cell < width + cell; col++) {
    const wave = Math.sin(time * 6 + col * 0.5) * 2;
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (col + row) % 2 === 0 ? '#f5f5f5' : '#14161c';
      ctx.fillRect(col * cell, row * cell + wave, cell, cell);
    }
  }
}

export function drawHud(ctx, race, width, height) {
  if (!race || !race.player) return;
  const player = race.player;
  const fxTime = race.fxTime || 0;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Nitro edge glow: a warm vignette that breathes while boost is burning,
  // so the boost state reads even with eyes on the road center.
  if (race.slipstream && race.slipstream.active) {
    const glow = ctx.createRadialGradient(
      width / 2, height / 2, Math.min(width, height) * 0.42,
      width / 2, height / 2, Math.max(width, height) * 0.72);
    const a = 0.16 + 0.07 * Math.sin(fxTime * 12);
    glow.addColorStop(0, 'rgba(255,122,26,0)');
    glow.addColorStop(1, `rgba(255,122,26,${a.toFixed(3)})`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  let topY = 12;
  if (race.showDepthStrip) {
    ctx.fillStyle = 'rgba(6,9,18,0.88)';
    ctx.fillRect(0, 0, width, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SLIPSTREAM CUP', 20, 44);
    ctx.fillStyle = ACCENT;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('3 TRACKS · 3 CARS · 8 RACERS · 9 UPGRADES · 3-RACE CUP', width - 20, 42);
    topY = 74;
  }

  if (race.finishedAt != null) {
    drawCheckeredStrip(ctx, width, fxTime);
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    outlined(ctx, 'FINISH', width / 2, 66, '#ffffff');
  }

  // Top-left: lap and race time.
  const tlH = player.lastLap != null ? 98 : 76;
  panel(ctx, 12, topY, 216, tlH);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`LAP ${player.lap}/${race.totalLaps}`, 26, topY + 36);
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText(formatLapTime(race.time), 26, topY + 60);
  if (player.lastLap != null) {
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    ctx.fillText(`LAST ${formatLapTime(player.lastLap)}`, 26, topY + 82);
  }

  // Top-right: position readout and gap tower. The tower carries names and
  // gaps only — the P3/8 readout already states the position.
  const total = (race.standings && race.standings.length) || 8;
  ctx.textAlign = 'right';
  ctx.font = `bold 44px ${FONT}`;
  outlined(ctx, `P${race.playerPosition}/${total}`, width - 14, topY + 44, '#ffffff');
  const towerX = width - 208;
  const towerY = topY + 58;
  const rowH = 22;
  panel(ctx, towerX, towerY, 196, rowH * 8 + 12);
  ctx.font = 'bold 15px Arial, sans-serif';
  (race.standings || []).slice(0, 8).forEach((entry, i) => {
    const ry = towerY + 6 + i * rowH;
    const isPlayer =
      entry.racer === player ||
      (entry.racer && entry.racer.id === player.id) ||
      (entry.racer && entry.racer.isPlayer);
    if (isPlayer) {
      ctx.fillStyle = ACCENT;
      ctx.fillRect(towerX + 4, ry, 188, rowH - 2);
    }
    ctx.fillStyle = isPlayer ? '#141414' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(entry.racer ? entry.racer.name : '', towerX + 12, ry + 16);
    ctx.textAlign = 'right';
    const gap = entry.position === 1 ? 'LEADER' : `+${(entry.gapSeconds || 0).toFixed(2)}s`;
    ctx.fillText(gap, towerX + 184, ry + 16);
  });

  // Bottom-left: speedometer.
  const topSpeed = (race.effective && race.effective.topSpeed) || 12000;
  const speedRatio = clamp01(player.speed / topSpeed);
  panel(ctx, 12, height - 112, 256, 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${FONT}`;
  const speedText = String(kmh(player.speed));
  ctx.fillText(speedText, 24, height - 44);
  const speedW = ctx.measureText(speedText).width;
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText('km/h', 30 + speedW, height - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(24, height - 30, 220, 10);
  ctx.fillStyle = speedRatio < 0.55 ? '#3ddc5a' : speedRatio < 0.8 ? '#ffb020' : '#ff4d4d';
  ctx.fillRect(24, height - 30, 220 * speedRatio, 10);

  // Bottom-right: minimap, slipstream meter and nitro tank.
  drawMinimap(ctx, race.track, race, width - 196, height - 176, 180, 120);
  const slip = race.slipstream || { meter: 0, locked: false, nitro: 0, active: false };
  const barX = width - 196;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = slip.locked ? '#7fe7ff' : '#9fb7ff';
  ctx.fillText('SLIPSTREAM', barX, height - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(barX + 86, height - 50, 94, 9);
  const pulse = slip.locked ? 0.7 + 0.3 * Math.sin(fxTime * 10) : 1;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#39d0ff';
  ctx.fillRect(barX + 86, height - 50, 94 * clamp01(slip.meter), 9);
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillStyle = slip.active ? '#ffb020' : '#ffd9a0';
  ctx.fillText('NITRO', barX, height - 18);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(barX + 52, height - 28, 128, 13);
  ctx.fillStyle = slip.active ? '#ff7a1a' : '#c85a12';
  ctx.fillRect(barX + 52, height - 28, 128 * clamp01(slip.nitro), 13);

  // Drift narration, centered above the player car. The banked-chain
  // popup already states its points, so while it shows it replaces the
  // live chain block instead of duplicating the same number.
  const drift = race.drift || {};
  ctx.textAlign = 'center';
  const popupShowing = !!(drift.popup && drift.popupTime < 1.8);
  if (drift.active && !popupShowing) {
    ctx.font = `bold 30px ${FONT}`;
    outlined(ctx, `DRIFT CHAIN ×${drift.chain || 1}`, width / 2, height - 310, '#ffb020');
    ctx.font = `bold 24px ${FONT}`;
    outlined(ctx, `${Math.round(drift.points || 0)}`, width / 2, height - 282, '#ffffff');
  }
  if (popupShowing) {
    const t = drift.popupTime;
    const alpha = t < 0.2 ? t / 0.2 : t > 1.4 ? Math.max(0, (1.8 - t) / 0.4) : 1;
    ctx.globalAlpha = alpha;
    ctx.font = `bold 28px ${FONT}`;
    outlined(ctx, drift.popup, width / 2, height - 310, ACCENT);
    ctx.globalAlpha = 1;
  }

  // Banner pill: launch, final lap, slipstream lock and friends.
  if (race.banner && race.bannerTime < 2.2) {
    const t = race.bannerTime;
    const alpha = t < 0.15 ? t / 0.15 : t > 1.8 ? Math.max(0, (2.2 - t) / 0.4) : 1;
    ctx.globalAlpha = alpha;
    ctx.font = `bold 36px ${FONT}`;
    const tw = ctx.measureText(race.banner).width;
    const bw = tw + 56;
    const bh = 58;
    const bx = (width - bw) / 2;
    const by = height * 0.26 - bh / 2;
    rr(ctx, bx, by, bw, bh, 29);
    ctx.fillStyle = 'rgba(8,12,24,0.85)';
    ctx.fill();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.banner, width / 2, by + 40);
    ctx.globalAlpha = 1;
  }

  // Countdown lights. The GO! moment itself is a banner set by main.
  if (race.phase === 'countdown') {
    const cd = race.countdown;
    const lit = cd > 2.4 ? 0 : cd > 1.6 ? 1 : cd > 0.8 ? 2 : 3;
    const cy = height * 0.4;
    rr(ctx, width / 2 - 130, cy - 44, 260, 88, 16);
    ctx.fillStyle = 'rgba(8,12,24,0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const cx = width / 2 - 70 + i * 70;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      if (i < lit) {
        ctx.fillStyle = '#ff3b30';
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = 18;
      } else {
        ctx.fillStyle = '#3a3f4a';
        ctx.shadowBlur = 0;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.font = `bold 28px ${FONT}`;
    ctx.textAlign = 'center';
    outlined(ctx, 'READY', width / 2, cy + 84, '#ffffff');
  }

  ctx.restore();
}
