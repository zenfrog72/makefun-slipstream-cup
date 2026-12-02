// garage-screen.js — car choice, upgrades, track choice and cup standings.

import { CARS } from './race-state.js';
import {
  UPGRADES, upgradePrice, cupStandings, POINTS_TABLE, CREDITS_TABLE,
} from './cup-standings.js';
import { TRACK_DEFS, buildTrack } from './track-data.js';
import { drawCar } from './car-sprites.js';

const ACCENT = '#ffd23f';
const FONT = "'Arial Black', Arial, sans-serif";
const CAR_ORDER = ['dart', 'bruiser', 'wasp'];
const UPGRADE_ORDER = ['engine', 'tires', 'nitro'];
const TRACK_ORDER = TRACK_DEFS.map((t) => t.id);

const trackCache = new Map();
function cachedTrack(trackId) {
  if (!trackCache.has(trackId)) trackCache.set(trackId, buildTrack(trackId));
  return trackCache.get(trackId);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function card(ctx, x, y, w, h, border, borderW) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(14,20,38,0.94)';
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = borderW;
  ctx.stroke();
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines += 1;
      line = word;
      if (lines >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

export function layoutGarage(width, height) {
  const margin = 24;
  const cardW = 304;
  const gap = 12;
  const xs = [0, 1, 2].map((i) => margin + i * (cardW + gap));
  return {
    carCards: CAR_ORDER.map((carId, i) => ({ carId, x: xs[i], y: 120, w: cardW, h: 250 })),
    upgradeCards: UPGRADE_ORDER.map((kind, i) => ({ kind, x: xs[i], y: 392, w: cardW, h: 128 })),
    trackCards: TRACK_ORDER.map((trackId, i) => ({ trackId, x: xs[i], y: 536, w: cardW, h: 104 })),
    startButton: { x: width - 280, y: 560, w: 250, h: 64 },
    standingsPanel: { x: width - 280, y: 120, w: 250, h: 272 },
  };
}

export function garageButtons(cup, width, height) {
  const layout = layoutGarage(width, height);
  const buttons = [];
  for (const c of layout.carCards) {
    buttons.push({ id: `car:${c.carId}`, x: c.x, y: c.y, w: c.w, h: c.h });
  }
  for (const u of layout.upgradeCards) {
    buttons.push({ id: `upgrade:${u.kind}`, x: u.x, y: u.y, w: u.w, h: u.h });
  }
  for (const t of layout.trackCards) {
    buttons.push({ id: `track:${t.trackId}`, x: t.x, y: t.y, w: t.w, h: t.h });
  }
  buttons.push({
    id: 'start',
    x: layout.startButton.x, y: layout.startButton.y,
    w: layout.startButton.w, h: layout.startButton.h,
  });
  return buttons;
}

function drawMiniTrack(ctx, track, x, y, w, h) {
  const pts = track.minimap || [];
  if (pts.length < 2) return;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const scale = Math.min(
    w / Math.max(0.0001, maxX - minX),
    h / Math.max(0.0001, maxY - minY));
  const offX = x + (w - (maxX - minX) * scale) / 2 - minX * scale;
  const offY = y + (h - (maxY - minY) * scale) / 2 - minY * scale;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = offX + p.x * scale;
    const py = offY + p.y * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#e8f2ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(offX + pts[0].x * scale, offY + pts[0].y * scale, 3, 0, Math.PI * 2);
  ctx.fillStyle = ACCENT;
  ctx.fill();
}

export function drawGarage(ctx, cup, ui, width, height) {
  const hoverId = ui ? ui.hoverId : null;
  const layout = layoutGarage(width, height);
  ctx.save();

  // Background: dark garage interior with wall panels, side shelves, floor.
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#101830');
  grad.addColorStop(0.7, '#0b1020');
  grad.addColorStop(1, '#070a14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let x = 160; x < width; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height - 70);
    ctx.stroke();
  }
  ctx.fillStyle = '#0a0d16';
  ctx.fillRect(0, height - 70, width, 70);
  ctx.strokeStyle = 'rgba(255,210,63,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, height - 70);
  ctx.lineTo(width, height - 70);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(6, 90, 12, 300);
  ctx.fillRect(width - 18, 90, 12, 300);
  ctx.fillRect(2, 170, 20, 6);
  ctx.fillRect(2, 250, 20, 6);
  ctx.fillRect(width - 22, 170, 20, 6);
  ctx.fillRect(width - 22, 250, 20, 6);

  // Hanging work lights: soft cones over the car row.
  for (const lx of [176, 492, 808]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 96);
    ctx.stroke();
    const cone = ctx.createLinearGradient(0, 96, 0, 380);
    cone.addColorStop(0, 'rgba(255,230,160,0.13)');
    cone.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 8, 96);
    ctx.lineTo(lx + 8, 96);
    ctx.lineTo(lx + 130, 380);
    ctx.lineTo(lx - 130, 380);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe6a0';
    ctx.fillRect(lx - 10, 92, 20, 6);
  }

  // Hanging banner.
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 190, 0);
  ctx.lineTo(width / 2 - 190, 14);
  ctx.moveTo(width / 2 + 190, 0);
  ctx.lineTo(width / 2 + 190, 14);
  ctx.stroke();
  rr(ctx, width / 2 - 210, 14, 420, 52, 6);
  ctx.fillStyle = '#7a1622';
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SLIPSTREAM CUP', width / 2, 48);

  // Header.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('GARAGE', 24, 58);
  const nextTrackId = cup.trackOrder[Math.min(cup.raceIndex, cup.trackOrder.length - 1)];
  const nextDef = TRACK_DEFS.find((t) => t.id === nextTrackId);
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillStyle = ACCENT;
  // Subtitle carries only the race number; the track name already sits
  // in the NEXT RACE panel and on the selected track card.
  const subtitle = cup.cupComplete
    ? 'CUP COMPLETE'
    : `RACE ${Math.min(cup.raceIndex + 1, 3)} OF 3`;
  ctx.fillText(subtitle, 26, 88);

  // Credits pill.
  const pillX = width - 280;
  rr(ctx, pillX, 24, 250, 42, 21);
  ctx.fillStyle = 'rgba(8,12,24,0.9)';
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.fillText(`CREDITS ${cup.credits}cr`, pillX + 125, 54);

  // Car cards.
  layout.carCards.forEach((cardRect, i) => {
    const car = CARS[cardRect.carId];
    if (!car) return;
    const selected = cup.selectedCarId === car.id;
    const hover = hoverId === `car:${car.id}`;
    card(ctx, cardRect.x, cardRect.y, cardRect.w, cardRect.h,
      selected ? ACCENT : hover ? '#9fb7ff' : 'rgba(255,255,255,0.18)', selected ? 3 : 2);
    const cx = cardRect.x + cardRect.w / 2;
    // The selected car idles with a gentle suspension bob and live sprite
    // time so the garage feels alive; the others sit still.
    const nowS = performance.now() / 1000;
    const bob = selected ? Math.sin(nowS * 3.2) * 1.6 : 0;
    // No name plate here: the card already carries the big car name below,
    // and a plate above the car would overlap the banner.
    drawCar(ctx, cx, cardRect.y + 106 + bob, 230, car.id, car.color, {
      steer: 0, driftAngle: 0, brake: false, nitro: false, smoke: false,
      time: selected ? nowS : 0, name: null, number: i + 1,
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(car.name, cx, cardRect.y + 140);
    ctx.font = '13px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    wrap(ctx, car.tagline, cx, cardRect.y + 160, cardRect.w - 28, 15, 1);
    const stats = [
      ['SPEED', car.stats.speed],
      ['ACCEL', car.stats.accel],
      ['GRIP', car.stats.grip],
      ['DRIFT', car.stats.drift],
    ];
    stats.forEach(([label, value], si) => {
      const sy = cardRect.y + 176 + si * 18;
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillStyle = '#cfe0ff';
      ctx.fillText(label, cardRect.x + 16, sy + 10);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(cardRect.x + 86, sy, 150, 10);
      ctx.fillStyle = ACCENT;
      ctx.fillRect(cardRect.x + 86, sy, 150 * Math.max(0, Math.min(1, value / 10)), 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.fillText(String(value), cardRect.x + 244, sy + 10);
    });
    if (selected) {
      rr(ctx, cardRect.x + cardRect.w - 104, cardRect.y + 10, 94, 22, 11);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#141414';
      ctx.fillText('SELECTED', cardRect.x + cardRect.w - 57, cardRect.y + 25);
    }
  });

  // Upgrade cards.
  layout.upgradeCards.forEach((cardRect) => {
    const def = UPGRADES[cardRect.kind];
    if (!def) return;
    const tier = cup.upgrades[cardRect.kind] || 0;
    const price = upgradePrice(cup, cardRect.kind);
    const hover = hoverId === `upgrade:${cardRect.kind}`;
    card(ctx, cardRect.x, cardRect.y, cardRect.w, cardRect.h,
      hover ? '#9fb7ff' : 'rgba(255,255,255,0.18)', 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(def.name, cardRect.x + 16, cardRect.y + 30);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    wrap(ctx, def.blurb, cardRect.x + 16, cardRect.y + 48, cardRect.w - 32, 14, 2);
    for (let p = 0; p < 3; p++) {
      ctx.beginPath();
      ctx.arc(cardRect.x + 22 + p * 22, cardRect.y + 68, 6, 0, Math.PI * 2);
      ctx.fillStyle = p < tier ? ACCENT : 'rgba(255,255,255,0.2)';
      ctx.fill();
    }
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(tier < 3 ? def.tiers[tier].label : 'MAXED', cardRect.x + 96, cardRect.y + 72);
    const bx = cardRect.x + 16;
    const by = cardRect.y + cardRect.h - 42;
    const bw = cardRect.w - 32;
    const bh = 30;
    rr(ctx, bx, by, bw, bh, 8);
    if (price == null) ctx.fillStyle = '#3a3f4a';
    else if (cup.credits >= price) ctx.fillStyle = ACCENT;
    else ctx.fillStyle = '#5a6274';
    ctx.fill();
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = price != null && cup.credits >= price ? '#141414' : '#e8ecf5';
    ctx.fillText(price == null ? 'MAXED' : `BUY ${price}cr`, bx + bw / 2, by + 21);
  });

  // Track cards.
  layout.trackCards.forEach((cardRect) => {
    const def = TRACK_DEFS.find((t) => t.id === cardRect.trackId);
    if (!def) return;
    const selected = cup.selectedTrackId === def.id;
    const hover = hoverId === `track:${def.id}`;
    card(ctx, cardRect.x, cardRect.y, cardRect.w, cardRect.h,
      selected ? ACCENT : hover ? '#9fb7ff' : 'rgba(255,255,255,0.18)', selected ? 3 : 2);
    drawMiniTrack(ctx, cachedTrack(def.id), cardRect.x + 12, cardRect.y + 12, 100, 80);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(def.name, cardRect.x + 126, cardRect.y + 34);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    wrap(ctx, def.subtitle, cardRect.x + 126, cardRect.y + 54, cardRect.w - 140, 14, 2);
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`${def.laps} LAPS`, cardRect.x + 126, cardRect.y + 92);
    if (selected) {
      rr(ctx, cardRect.x + cardRect.w - 88, cardRect.y + 8, 80, 20, 10);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#141414';
      ctx.fillText('SELECTED', cardRect.x + cardRect.w - 48, cardRect.y + 22);
    }
  });

  // Cup standings panel.
  const sp = layout.standingsPanel;
  card(ctx, sp.x, sp.y, sp.w, sp.h, 'rgba(255,255,255,0.18)', 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('CUP STANDINGS', sp.x + 16, sp.y + 30);
  cupStandings(cup).forEach((row, i) => {
    const ry = sp.y + 44 + i * 27;
    const isPlayer = row.id === 'you';
    if (isPlayer) {
      ctx.fillStyle = ACCENT;
      ctx.fillRect(sp.x + 8, ry, sp.w - 16, 24);
    }
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillStyle = isPlayer ? '#141414' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${row.name}`, sp.x + 16, ry + 17);
    ctx.textAlign = 'right';
    ctx.fillText(`${row.points}`, sp.x + sp.w - 16, ry + 17);
  });

  // Next race panel.
  const np = { x: sp.x, y: 404, w: sp.w, h: 144 };
  card(ctx, np.x, np.y, np.w, np.h, 'rgba(255,255,255,0.18)', 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('NEXT RACE', np.x + 16, np.y + 30);
  if (nextDef) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = ACCENT;
    ctx.fillText(nextDef.name, np.x + 16, np.y + 60);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#9fb7ff';
    wrap(ctx, nextDef.subtitle, np.x + 16, np.y + 80, np.w - 32, 14, 2);
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`${nextDef.laps} LAPS · 8 RACERS`, np.x + 16, np.y + 116);
    if (POINTS_TABLE && CREDITS_TABLE) {
      ctx.fillText(`P1 PAYS ${POINTS_TABLE[0]} PTS · ${CREDITS_TABLE[0]}cr`, np.x + 16, np.y + 134);
    }
  }

  // Start button.
  const sb = layout.startButton;
  rr(ctx, sb.x, sb.y, sb.w, sb.h, 12);
  ctx.fillStyle = hoverId === 'start' ? '#ffe066' : ACCENT;
  ctx.fill();
  ctx.font = `bold 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#141414';
  ctx.fillText(cup.cupComplete ? 'NEW CUP' : 'START RACE', sb.x + sb.w / 2, sb.y + 42);

  // Controls hint.
  ctx.textAlign = 'left';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText(
    '←→ steer · ↑ accelerate · ↓ brake · SPACE nitro · SHIFT drift · ENTER start · click to choose',
    24, height - 16);

  ctx.restore();
}
