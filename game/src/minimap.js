// minimap.js — track outline with live racer dots.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawMinimap(ctx, track, race, x, y, w, h) {
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const pts = (track && track.minimap) || [];
  if (pts.length > 1) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = 10;
    const topPad = 18;
    const availW = w - pad * 2;
    const availH = h - pad - topPad;
    const spanX = Math.max(0.0001, maxX - minX);
    const spanY = Math.max(0.0001, maxY - minY);
    const scale = Math.min(availW / spanX, availH / spanY);
    const offX = x + pad + (availW - spanX * scale) / 2 - minX * scale;
    const offY = y + topPad + (availH - spanY * scale) / 2 - minY * scale;
    const map = (p) => ({ x: offX + p.x * scale, y: offY + p.y * scale });

    ctx.beginPath();
    pts.forEach((p, i) => {
      const m = map(p);
      if (i === 0) ctx.moveTo(m.x, m.y);
      else ctx.lineTo(m.x, m.y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#e8f2ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Start tick across the line at the first minimap point.
    const s0 = map(pts[0]);
    const s1 = map(pts[1]);
    const dx = s1.x - s0.x;
    const dy = s1.y - s0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 5;
    const ny = (dx / len) * 5;
    ctx.beginPath();
    ctx.moveTo(s0.x - nx, s0.y - ny);
    ctx.lineTo(s0.x + nx, s0.y + ny);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (race) {
      const trackLength = track.trackLength || 1;
      const posFor = (racer) => {
        const progress =
          (((racer.distance % trackLength) + trackLength) % trackLength) / trackLength;
        const idxFloat = progress * pts.length;
        const i = Math.floor(idxFloat) % pts.length;
        const f = idxFloat - Math.floor(idxFloat);
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        return map({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      };
      // Named corners as small amber dots so the outline reads as a track
      // map, not just a loop.
      const segCount = (track.segments && track.segments.length) || 0;
      if (segCount > 0) {
        for (const corner of track.corners || []) {
          const m = posFor({ distance: (corner.segmentIndex / segCount) * trackLength });
          ctx.beginPath();
          ctx.arc(m.x, m.y, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#ffb020';
          ctx.fill();
        }
      }
      for (const rival of race.rivals || []) {
        const m = posFor(rival);
        ctx.beginPath();
        ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = rival.color || '#9fb7ff';
        ctx.fill();
      }
      // Player dot with a soft pulsing ring so it never gets lost in a pack.
      const pm = posFor(race.player);
      const pulseR = 6.5 + Math.sin((race.fxTime || 0) * 5) * 1.2;
      ctx.beginPath();
      ctx.arc(pm.x, pm.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,210,63,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pm.x, pm.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = '#cfe0ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const label = track && track.def ? track.def.name : track ? track.id : '';
  ctx.fillText(String(label || '').toUpperCase(), x + 8, y + 14);
  ctx.restore();
}
