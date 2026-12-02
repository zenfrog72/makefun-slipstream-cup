// road-renderer.js — SLIPSTREAM CUP race renderer (classic segment projection).
import { SEGMENT_LENGTH, RUMBLE_LENGTH, ROAD_WIDTH } from './track-data.js';
import { drawCar } from './car-sprites.js';
import { drawScenery } from './scenery-sprites.js';

const DRAW_DISTANCE = 170;
const LANES = 3;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function wrap(v, m) {
  return ((v % m) + m) % m;
}

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, race, width, height, horizonY, palette) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY * 1.15);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(1, palette.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizonY + 2);
  // Base ground so any road gap still reads as ground.
  ctx.fillStyle = palette.groundA;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  const parallaxX = race.parallaxX || 0;
  const trackId = race.track.id;

  // Sun / moon disc.
  const sunX = wrap(width * 0.72 - parallaxX * 0.2 + 120, width + 240) - 120;
  if (trackId === 'coastal') {
    const sunY = horizonY * 0.80;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255,243,176,0.75)');
    glow.addColorStop(1, 'rgba(255,243,176,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
    ctx.fill();
  } else if (trackId === 'neon') {
    const moonY = height * 0.14;
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, moonY, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(sunX + 13, moonY - 6, 23, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sunY = height * 0.20;
    ctx.fillStyle = 'rgba(255,247,214,0.35)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sky detail: stars at night, soft clouds by day/sunset.
  if (trackId === 'neon') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const sx = wrap(hash01(i * 11) * (width + 200) - parallaxX * 0.12, width + 40) - 20;
      const sy = hash01(i * 23) * horizonY * 0.62;
      const r = hash01(i * 5) > 0.85 ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = trackId === 'coastal' ? 'rgba(255,205,190,0.5)' : 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 6; i++) {
      const cxp = wrap(i * 263 + 90 - parallaxX * 0.35, width + 320) - 160;
      const cyp = horizonY * (0.16 + (i % 3) * 0.13);
      const cw = 90 + hash01(i * 7) * 110;
      ctx.beginPath();
      ctx.ellipse(cxp, cyp, cw, cw * 0.20, 0, 0, Math.PI * 2);
      ctx.ellipse(cxp + cw * 0.45, cyp + 4, cw * 0.62, cw * 0.16, 0, 0, Math.PI * 2);
      ctx.ellipse(cxp - cw * 0.45, cyp + 5, cw * 0.55, cw * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Parallax silhouette band.
  if (trackId === 'coastal') {
    // Sea band between sky and headland silhouette so the coast reads
    // seaside: a broad water strip with sparkle and a sun glitter column,
    // with low headland hills overlapping only its lower edge.
    const seaTop = horizonY - 46;
    ctx.fillStyle = palette.sea;
    ctx.fillRect(0, seaTop, width, horizonY + 2 - seaTop);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, seaTop, width, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let i = 0; i < 30; i++) {
      const sx = wrap(i * 149 + parallaxX * 0.6, width + 80) - 40;
      ctx.fillRect(sx, seaTop + 6 + (i % 4) * 8, 24 + (i % 3) * 8, 2);
    }
    // Sun glitter path on the water under the sun disc.
    ctx.fillStyle = 'rgba(255,243,176,0.35)';
    for (let i = 0; i < 9; i++) {
      const gy = seaTop + 5 + i * 5;
      const gw = 26 + i * 9;
      ctx.fillRect(sunX - gw / 2 + Math.sin(i * 2.7) * 6, gy, gw, 2);
    }
    // Headland hills (low profile so the sea band stays visible above).
    ctx.fillStyle = 'rgba(58,42,94,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let sx = 0; sx <= width; sx += 32) {
      const y = horizonY - 5 - 13 * (0.5 + 0.5 * Math.sin((sx + parallaxX) * 0.008))
        - 8 * (0.5 + 0.5 * Math.sin((sx + parallaxX) * 0.021 + 1.7));
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();
  } else if (trackId === 'neon') {
    const patternW = 1600;
    const shift = wrap(parallaxX, patternW);
    for (let baseX = -shift; baseX < width; baseX += patternW) {
      let bx = baseX;
      let bi = 0;
      while (bx < baseX + patternW) {
        const bw = 90 + hash01(bi * 7 + 1) * 110;
        const bh = 60 + hash01(bi * 13 + 4) * 150;
        ctx.fillStyle = bi % 2 === 0 ? '#0d1026' : '#12163a';
        ctx.fillRect(bx, horizonY - bh, bw, bh);
        for (let wy = horizonY - bh + 12; wy < horizonY - 12; wy += 18) {
          for (let wx = bx + 10; wx < bx + bw - 12; wx += 20) {
            if (hash01(wx * 3 + wy * 7) > 0.55) {
              ctx.fillStyle = hash01(wx + wy) > 0.5 ? 'rgba(255,209,102,0.9)' : 'rgba(155,231,255,0.9)';
              ctx.fillRect(wx, wy, 7, 9);
            }
          }
        }
        bx += bw + 14;
        bi++;
      }
    }
  } else {
    // Alpine mountain range, two layers with snow caps.
    const layers = [
      { par: 0.5, color: '#a8c6e0', amp: 74, base: 26 },
      { par: 1.0, color: '#6f93b8', amp: 52, base: 8 },
    ];
    for (const layer of layers) {
      const off = parallaxX * layer.par;
      const peaks = [];
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let sx = 0; sx <= width; sx += 90) {
        const y = horizonY - layer.base - layer.amp * (0.35 + 0.65 * hash01(Math.floor((sx + off) / 90) * 3 + layer.amp));
        peaks.push({ x: sx, y });
        ctx.lineTo(sx, y);
      }
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (const p of peaks) {
        if (p.y < horizonY - layer.base - layer.amp * 0.72) {
          ctx.beginPath();
          ctx.moveTo(p.x - 22, p.y + 20);
          ctx.lineTo(p.x, p.y);
          ctx.lineTo(p.x + 22, p.y + 20);
          ctx.lineTo(p.x + 6, p.y + 12);
          ctx.lineTo(p.x - 6, p.y + 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
}

function drawFinishLine(ctx, x1, y1, w1, x2, y2, w2) {
  const rows = 2;
  const cols = 10;
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const yA = lerp(y2, y1, t0);
    const yB = lerp(y2, y1, t1);
    const leftA = lerp(x2 - w2, x1 - w1, t0);
    const rightA = lerp(x2 + w2, x1 + w1, t0);
    const leftB = lerp(x2 - w2, x1 - w1, t1);
    const rightB = lerp(x2 + w2, x1 + w1, t1);
    for (let c = 0; c < cols; c++) {
      const f0 = c / cols;
      const f1 = (c + 1) / cols;
      poly(
        ctx,
        lerp(leftB, rightB, f0), yB,
        lerp(leftB, rightB, f1), yB,
        lerp(leftA, rightA, f1), yA,
        lerp(leftA, rightA, f0), yA,
        (r + c) % 2 === 0 ? '#111318' : '#f8f8f8'
      );
    }
  }
}

function drawSparks(ctx, x, y, carW, fxTime, age) {
  const alpha = age == null ? 1 : clamp(1 - age * 1.4, 0.3, 1);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  // Bright core flash at the contact point.
  ctx.fillStyle = 'rgba(255,246,200,0.9)';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2, carW * 0.035), 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 16; i++) {
    const a = hash01(i * 17 + Math.floor(fxTime * 18)) * Math.PI * 2;
    const len = carW * (0.14 + hash01(i * 29 + Math.floor(fxTime * 18)) * 0.20);
    ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe95e' : '#ffd21f';
    ctx.lineWidth = Math.max(2, carW * 0.011);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * len * 1.15, y + Math.sin(a) * len * 0.8, Math.max(2, carW * 0.016), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderRace(ctx, race, width, height) {
  if (!race || !race.track || !race.track.segments) return;
  const track = race.track;
  const segments = track.segments;
  const count = segments.length;
  const trackLength = track.trackLength;
  const palette = (track.def && track.def.palette) || {};
  const player = race.player || {};
  const rivals = race.rivals || [];
  const camera = race.camera || {};
  const fxTime = race.fxTime || 0;

  const cameraHeight = camera.height != null ? camera.height : 1100;
  const cameraDepth = camera.depth != null ? camera.depth : 0.84;
  const playerZ = cameraHeight * cameraDepth;
  const horizonY = height * 0.42;

  drawSky(ctx, race, width, height, horizonY, palette);

  // --- Road projection pass -------------------------------------------------
  const playerDist = player.distance || 0;
  const cameraDist = wrap(playerDist - playerZ, trackLength);
  const baseIndex = Math.floor(cameraDist / SEGMENT_LENGTH) % count;
  const basePercent = (cameraDist % SEGMENT_LENGTH) / SEGMENT_LENGTH;

  const playerSegIndex = Math.floor(wrap(playerDist, trackLength) / SEGMENT_LENGTH) % count;
  const playerPercent = (wrap(playerDist, trackLength) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = segments[playerSegIndex];
  const playerNext = segments[(playerSegIndex + 1) % count];
  const playerY = lerp(playerSeg.y, playerNext.y, playerPercent);
  const playerX = player.x || 0;

  const entries = [];
  let maxY = height;
  let x = 0;
  let dx = -(segments[baseIndex].curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const idx = (baseIndex + n) % count;
    const seg = segments[idx];
    const nextSeg = segments[(idx + 1) % count];
    const relZ1 = n * SEGMENT_LENGTH - basePercent * SEGMENT_LENGTH;
    const relZ2 = relZ1 + SEGMENT_LENGTH;
    const clip = maxY;

    const scale1 = cameraDepth / Math.max(relZ1, 0.001);
    const scale2 = cameraDepth / Math.max(relZ2, 0.001);
    const x1 = width / 2 + scale1 * (x - playerX * ROAD_WIDTH) * (width / 2);
    const x2 = width / 2 + scale2 * (x + dx - playerX * ROAD_WIDTH) * (width / 2);
    const y1 = horizonY + scale1 * (cameraHeight + playerY - seg.y) * (height / 2);
    const y2 = horizonY + scale2 * (cameraHeight + playerY - nextSeg.y) * (height / 2);
    const w1 = scale1 * ROAD_WIDTH * (width / 2);
    const w2 = scale2 * ROAD_WIDTH * (width / 2);

    const entry = {
      seg, idx, n, x1, y1, w1, scale1, x2, y2, w2, scale2, clip,
      fogAlpha: Math.pow(n / DRAW_DISTANCE, 2) * 0.55,
      visible: false,
    };
    entries.push(entry);

    x += dx;
    dx += seg.curve;

    if (relZ1 <= cameraDepth || y2 >= y1 || y2 >= maxY) continue;
    entry.visible = true;

    const alt = Math.floor(idx / RUMBLE_LENGTH) % 2 === 0;
    // Ground.
    ctx.fillStyle = alt ? palette.groundA : palette.groundB;
    ctx.fillRect(0, y2, width, y1 - y2);
    // Rumble strips.
    const r1 = w1 * 0.16;
    const r2 = w2 * 0.16;
    const rumbleColor = alt ? palette.rumbleA : palette.rumbleB;
    poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumbleColor);
    poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumbleColor);
    // Road.
    poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? palette.roadA : palette.roadB);
    // Edge lines.
    const e1 = Math.max(1, w1 * 0.02);
    const e2 = Math.max(1, w2 * 0.02);
    poly(ctx, x1 - w1, y1, x1 - w1 + e1, y1, x2 - w2 + e2, y2, x2 - w2, y2, palette.lane);
    poly(ctx, x1 + w1 - e1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 - e2, y2, palette.lane);

    if (idx === 0) {
      drawFinishLine(ctx, x1, y1, w1, x2, y2, w2);
    } else if (idx % 2 === 0) {
      // Lane dashes: LANES = 3 → 2 dash lines at ±1/3 of the half width.
      const d1 = Math.max(1, w1 * 0.022);
      const d2 = Math.max(1, w2 * 0.022);
      for (let lane = 1; lane < LANES; lane++) {
        const f = -1 + (2 * lane) / LANES;
        poly(
          ctx,
          x1 + f * w1 - d1, y1, x1 + f * w1 + d1, y1,
          x2 + f * w2 + d2, y2, x2 + f * w2 - d2, y2,
          palette.lane
        );
      }
    }

    // Fog over the road band.
    if (entry.fogAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = entry.fogAlpha;
      ctx.fillStyle = palette.fog;
      ctx.fillRect(0, y2, width, y1 - y2);
      ctx.restore();
    }

    maxY = y1;
  }

  // --- Sprites + cars pass (far → near) --------------------------------------
  const items = [];
  for (const entry of entries) {
    const sprites = entry.seg.sprites || [];
    for (const sprite of sprites) {
      items.push({ dist: entry.n, kind: 'sprite', entry, sprite });
    }
    if (entry.seg.board && !sprites.some((s) => s.type === 'brakeboard')) {
      items.push({
        dist: entry.n,
        kind: 'sprite',
        entry,
        sprite: {
          type: 'brakeboard',
          offset: entry.seg.curve > 0 ? -1.85 : 1.85,
          text: entry.seg.board.text,
        },
      });
    }
  }

  const rivalScreen = new Map();
  for (const rival of rivals) {
    const rel = wrap((rival.distance || 0) - (playerDist - playerZ), trackLength);
    const nFloat = rel / SEGMENT_LENGTH;
    if (nFloat < 0.4 || nFloat > DRAW_DISTANCE - 2) continue;
    const ni = Math.floor(nFloat);
    const pct = nFloat - ni;
    const e1 = entries[ni];
    const e2 = entries[ni + 1];
    if (!e1 || !e2) continue;
    const roadX = lerp(e1.x1, e1.x2, pct);
    const roadY = lerp(e1.y1, e1.y2, pct);
    const roadW = lerp(e1.w1, e1.w2, pct);
    const scale = lerp(e1.scale1, e1.scale2, pct);
    const cx = roadX + (rival.x || 0) * roadW;
    // Tuned so a rival level with the player renders ≈380px wide at 1280.
    const carW = Math.max(2, scale * playerZ * width * 0.30);
    const info = { cx, groundY: roadY, carW, entry: e1 };
    rivalScreen.set(rival, info);
    items.push({ dist: nFloat, kind: 'car', entry: e1, rival, info });
  }

  items.sort((a, b) => b.dist - a.dist);

  for (const item of items) {
    const entry = item.entry;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, Math.max(0, entry.clip));
    ctx.clip();
    if (item.kind === 'sprite') {
      const sprite = item.sprite;
      const spriteScale = entry.scale1 * (width / 2);
      const cx = entry.x1 + (sprite.offset || 0) * entry.w1;
      const groundY = entry.y1;
      drawScenery(ctx, sprite.type, cx, groundY, spriteScale, palette, {
        text: sprite.text,
        color: sprite.color,
        time: fxTime,
      });
      if (entry.fogAlpha > 0.03) {
        ctx.save();
        ctx.globalAlpha = entry.fogAlpha * 0.7;
        ctx.fillStyle = palette.fog;
        const fw = spriteScale * 3200;
        const fh = spriteScale * 3200;
        ctx.fillRect(cx - fw / 2, groundY - fh, fw, fh);
        ctx.restore();
      }
    } else {
      const rival = item.rival;
      const info = item.info;
      drawCar(ctx, info.cx, info.groundY, info.carW, rival.carId, rival.color, {
        name: rival.name,
        brake: !!rival.braking,
        smoke: !!rival.drifting,
        driftAngle: rival.drifting ? 0.7 : 0,
        steer: rival.steer || 0,
        time: fxTime,
        number: rival.number != null ? rival.number : 7,
      });
      if (entry.fogAlpha > 0.03) {
        ctx.save();
        ctx.globalAlpha = entry.fogAlpha * 0.7;
        ctx.fillStyle = palette.fog;
        ctx.fillRect(info.cx - info.carW * 0.6, info.groundY - info.carW * 0.7, info.carW * 1.2, info.carW * 0.75);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // --- Player car -------------------------------------------------------------
  const playerScale = camera.playerScale != null ? camera.playerScale : 1;
  const playerW = width * 0.30 * playerScale;
  const playerCx = width / 2 + playerX * width * 0.06;
  // Ground line at 96% of frame height so the nitro flames and wheels
  // sit fully inside the frame at playerScale 1.55; the guard reserves
  // 0.70×widthPx above it (tallest wing + name plate) so the car never
  // clips the top of the frame.
  let playerGroundY = height * 0.96;
  const minGroundY = playerW * 0.70 + 8;
  if (playerGroundY < minGroundY) playerGroundY = Math.min(minGroundY, height - 4);
  playerGroundY += Math.sin(fxTime * 30) * (race.shake || 0) * 3;

  // Scrape sparks at the scraping racer's screen position.
  if (race.scrape) {
    const scrape = race.scrape;
    const side = scrape.side || 1;
    const age = scrape.time != null ? fxTime - scrape.time : null;
    let sx = null;
    let sy = null;
    let sw = playerW;
    const isPlayer = scrape.racerId === 'player'
      || scrape.racerId === player.name
      || (player.id != null && scrape.racerId === player.id);
    if (isPlayer) {
      sx = playerCx + side * playerW * 0.52;
      sy = playerGroundY - playerW * 0.16;
    } else {
      for (const rival of rivals) {
        if (rival.id === scrape.racerId || rival.name === scrape.racerId) {
          const info = rivalScreen.get(rival);
          if (info) {
            sx = info.cx + side * info.carW * 0.52;
            sy = info.groundY - info.carW * 0.16;
            sw = info.carW;
          }
          break;
        }
      }
    }
    if (sx != null) drawSparks(ctx, sx, sy, sw, fxTime, age);
  }

  // Slipstream airflow streaks around the player car.
  const slipActive = !!(race.slipstream && race.slipstream.active);
  if (slipActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(190,235,255,0.55)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const sideSign = i % 2 === 0 ? -1 : 1;
      const phase = (fxTime * 2.2 + i * 0.17) % 1;
      const sx = playerCx + sideSign * playerW * (0.30 + phase * 0.30);
      const sy = playerGroundY - playerW * (0.12 + (i % 3) * 0.10) + phase * playerW * 0.10;
      ctx.lineWidth = Math.max(2, playerW * 0.012);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + sideSign * playerW * 0.10,
        sy - playerW * 0.06,
        sx + sideSign * playerW * 0.05,
        sy + playerW * 0.16
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCar(ctx, playerCx, playerGroundY, playerW, player.carId, player.color, {
    steer: race.playerSteerVisual || 0,
    driftAngle: race.drift ? race.drift.angle || 0 : 0,
    brake: !!race.playerBraking,
    nitro: slipActive,
    smoke: !!(race.drift && race.drift.active),
    time: fxTime,
    number: 7,
  });

  // --- Speed lines ------------------------------------------------------------
  const speedRatio = race.speedRatio != null
    ? race.speedRatio
    : player.speedRatio != null
      ? player.speedRatio
      : race.maxSpeed
        ? (player.speed || 0) / race.maxSpeed
        : (player.speed || 0) / 14000;
  if (slipActive || speedRatio > 0.88) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const left = i % 2 === 0;
      const speed = 700 + (i % 3) * 260;
      const y = wrap(i * 113 + fxTime * speed, height + 80) - 40;
      const len = 60 + hash01(i * 7) * 90;
      const x = left ? 14 + hash01(i * 3) * 70 : width - 14 - hash01(i * 3) * 70;
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (left ? len * 0.25 : -len * 0.25), y + len);
      ctx.stroke();
    }
    ctx.restore();
  }
}
