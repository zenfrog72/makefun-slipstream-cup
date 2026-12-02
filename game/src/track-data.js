// track-data.js — SLIPSTREAM CUP track definitions and segment builder.
// Pure data + math. No canvas, no assets, no network.

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2000;
// Every addRoad phase (enter/hold/leave) is stretched by this factor so a
// lap runs ~85s at racing speed instead of ~5s. Corner brake distances
// scale with it; the minimap heading step divides by it (see below).
export const LENGTH_SCALE = 16;

export const TRACK_DEFS = [
  {
    id: 'coastal',
    name: 'Coastal Hook',
    subtitle: 'Lighthouse hairpin · sunset',
    laps: 3,
    palette: {
      skyTop: '#2b1055',
      skyMid: '#ff7e5f',
      skyBot: '#ffd27a',
      sun: '#fff3b0',
      sea: '#1b9aaa',
      groundA: '#e8c98a',
      groundB: '#dcb877',
      roadA: '#7a6a63',
      roadB: '#6f605a',
      rumbleA: '#e63946',
      rumbleB: '#f1faee',
      lane: '#fff7e0',
      fog: '#ffb27a',
      accent: '#ff5d8f',
    },
  },
  {
    id: 'neon',
    name: 'Neon Downtown',
    subtitle: '90-degree corners · night',
    laps: 3,
    palette: {
      skyTop: '#070b24',
      skyMid: '#1b1040',
      skyBot: '#3b1163',
      sun: '#e8f4ff',
      sea: '#0d1b3e',
      groundA: '#141428',
      groundB: '#10101f',
      roadA: '#2a2a38',
      roadB: '#242430',
      rumbleA: '#ff2e88',
      rumbleB: '#22d3ee',
      lane: '#a5f3fc',
      fog: '#241447',
      accent: '#ff2e88',
    },
  },
  {
    id: 'alpine',
    name: 'Alpine Pass',
    subtitle: 'Snow switchbacks · dawn',
    laps: 3,
    palette: {
      skyTop: '#8ec9e8',
      skyMid: '#cfe8f7',
      skyBot: '#ffe9b8',
      sun: '#fff7d6',
      sea: '#bcd9ea',
      groundA: '#f4f8fb',
      groundB: '#e6eef5',
      roadA: '#5d6b7a',
      roadB: '#54626f',
      rumbleA: '#e63946',
      rumbleB: '#ffffff',
      lane: '#ffffff',
      fog: '#dcebf5',
      accent: '#e63946',
    },
  },
];

function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

// Deterministic pseudo-random in 0..1 from an integer seed.
function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const NEON_TEXTS = ['RAMEN', 'HOTEL', 'ARCADE', 'BAR', '24H'];
const NEON_COLORS = ['#ff2e88', '#22d3ee', '#ffe14d', '#7CFC98', '#ff7e5f'];

export function buildTrack(trackId) {
  const def = TRACK_DEFS.find((d) => d.id === trackId) || TRACK_DEFS[0];
  const segments = [];
  const corners = [];

  function lastY() {
    return segments.length === 0 ? 0 : segments[segments.length - 1].y;
  }

  function addSegment(curve, y) {
    segments.push({ index: segments.length, curve, y, sprites: [], board: null });
  }

  // corner: optional { name, board, brakeSegments }
  function addRoad(enter, hold, leave, curve, hill, corner) {
    const startIndex = segments.length;
    const startY = lastY();
    const endY = startY + hill * SEGMENT_LENGTH;
    const e = enter * LENGTH_SCALE;
    const h = hold * LENGTH_SCALE;
    const l = leave * LENGTH_SCALE;
    const total = e + h + l;
    for (let n = 0; n < e; n++) {
      addSegment(easeIn(0, curve, n / e), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < h; n++) {
      addSegment(curve, easeInOut(startY, endY, (e + n) / total));
    }
    for (let n = 0; n < l; n++) {
      addSegment(easeInOut(curve, 0, n / l), easeInOut(startY, endY, (e + h + n) / total));
    }
    if (corner) {
      corners.push({
        name: corner.name,
        segmentIndex: startIndex + e,
        brakeSegments: (corner.brakeSegments != null ? corner.brakeSegments : 9) * LENGTH_SCALE,
        direction: curve >= 0 ? 1 : -1,
        directionName: curve >= 0 ? 'right' : 'left',
        curve,
        boardText: corner.board || null,
      });
    }
    return startIndex;
  }

  if (def.id === 'coastal') {
    addRoad(18, 18, 18, 0, 0);
    addRoad(12, 16, 12, 2, 12, { name: 'SUNSET BEND', board: null, brakeSegments: 8 });
    addRoad(12, 14, 12, 3, 4, { name: 'CLIFF SWEEP', board: 'BRAKE 80m', brakeSegments: 9 });
    addRoad(10, 12, 10, -2, -16, { name: 'HARBOR KINK', board: null, brakeSegments: 8 });
    addRoad(10, 16, 10, 6, 0, { name: 'LIGHTHOUSE HAIRPIN', board: 'HAIRPIN — BRAKE 80m', brakeSegments: 10 });
    addRoad(12, 16, 12, 2, 10, { name: 'PALM BEND', board: null, brakeSegments: 8 });
    addRoad(15, 15, 15, 2, -10, { name: 'HOME CURVE', board: null, brakeSegments: 8 });
  } else if (def.id === 'neon') {
    addRoad(12, 12, 12, 0, 0);
    const cornerNames = ['RAMEN 90', 'HOTEL 90', 'ARCADE 90', 'BAR 90'];
    const straightHills = [6, -6, 4, -4];
    for (let i = 0; i < 4; i++) {
      addRoad(10, 14, 10, 0, straightHills[i]);
      // Stored brake distances (after the LENGTH_SCALE multiply in
      // addRoad): ARCADE 90 brakes late at 55 segments, the other three
      // corners keep 160. The board text stays 'BRAKE 80m' everywhere.
      const brakeSegments = cornerNames[i] === 'ARCADE 90' ? 55 / LENGTH_SCALE : 10;
      addRoad(8, 14, 8, 5, 0, { name: cornerNames[i], board: 'BRAKE 80m', brakeSegments });
    }
  } else {
    // alpine
    addRoad(14, 18, 14, 3, 16, { name: 'SUMMIT SWEEP', board: 'BRAKE 80m', brakeSegments: 9 });
    addRoad(8, 14, 8, -5, 8, { name: 'SWITCHBACK 1', board: 'BRAKE 80m', brakeSegments: 8 });
    addRoad(8, 14, 8, 5, 8, { name: 'SWITCHBACK 2', board: 'BRAKE 80m', brakeSegments: 8 });
    addRoad(8, 14, 8, -5, -10, { name: 'SWITCHBACK 3', board: 'BRAKE 80m', brakeSegments: 8 });
    addRoad(8, 14, 8, 5, -12, { name: 'SWITCHBACK 4', board: 'BRAKE 80m', brakeSegments: 8 });
    addRoad(12, 18, 12, 3, -10, { name: 'DESCENT SWEEP', board: 'BRAKE 80m', brakeSegments: 9 });
    addRoad(10, 12, 10, 2, 0);
    addRoad(14, 16, 14, 1, 0);
  }

  const count = segments.length;
  const trackLength = count * SEGMENT_LENGTH;

  // Brake boards: board field (for AI / staging) + brakeboard sprite (for rendering).
  for (const corner of corners) {
    if (!corner.boardText) continue;
    const bi = ((corner.segmentIndex - corner.brakeSegments) % count + count) % count;
    segments[bi].board = { text: corner.boardText };
    segments[bi].sprites.push({
      type: 'brakeboard',
      offset: corner.direction > 0 ? -1.85 : 1.85,
      text: corner.boardText,
    });
  }

  // Scenery placement, deterministic by segment index.
  const hairpin = corners.find((c) => c.name.includes('HAIRPIN'));
  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    const h = hash01(i * 3 + 7);
    const side = i % 2 === 0 ? -1 : 1;
    if (def.id === 'coastal') {
      if (i % 7 === 0) seg.sprites.push({ type: 'palm', offset: side * (2.3 + h * 0.5) });
      if (i % 11 === 4) seg.sprites.push({ type: 'rock', offset: -side * (3.0 + h * 0.6) });
      if (i % 19 === 6) seg.sprites.push({ type: 'sign', offset: side * 1.9, text: '>>' });
      if (i === 6) seg.sprites.push({ type: 'grandstand', offset: -3.4 });
      if (i === 14) seg.sprites.push({ type: 'grandstand', offset: 3.4 });
      // Lighthouse 80 segments past the hairpin apex at offset -3.4, so
      // from the cover-shot apex it sits far enough ahead and far enough
      // left that the whole tower (base, stripes, lamp room, roof) fits
      // in frame instead of a giant cropped pole at top-center.
      if (hairpin && i === ((hairpin.segmentIndex + 80) % count + count) % count) {
        seg.sprites.push({ type: 'lighthouse', offset: -3.4 });
      }
    } else if (def.id === 'neon') {
      if (i % 4 === 0) seg.sprites.push({ type: 'building', offset: side * (2.9 + h * 0.9) });
      if (i % 8 === 0) seg.sprites.push({ type: 'building', offset: -side * (3.3 + h * 0.7) });
      if (i % 9 === 3) {
        const k = Math.floor(i / 9) % NEON_TEXTS.length;
        seg.sprites.push({ type: 'neon', offset: side * 2.25, text: NEON_TEXTS[k], color: NEON_COLORS[k] });
      }
      if (i % 5 === 1) seg.sprites.push({ type: 'lamp', offset: side * 1.55 });
      // Chevron signs at offset magnitude 1.7 so they stay inside the
      // frame edges in the drift shot instead of clipping.
      if (i % 23 === 7) seg.sprites.push({ type: 'sign', offset: -side * 1.7, text: '>>' });
    } else {
      if (i % 5 === 0) seg.sprites.push({ type: 'pine', offset: side * (2.3 + h * 0.6) });
      if (i % 4 === 2) seg.sprites.push({ type: 'snowbank', offset: side * 1.65 });
      if (i % 13 === 5) seg.sprites.push({ type: 'rock', offset: -side * (2.9 + h * 0.5) });
      if (i % 21 === 9) seg.sprites.push({ type: 'sign', offset: side * 1.9, text: '>>' });
    }
  }

  // Background layer: a sparser second row farther from the road so the
  // roadside has depth instead of a single flat line of sprites.
  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    const h = hash01(i * 5 + 21);
    const side = i % 2 === 0 ? 1 : -1;
    if (def.id === 'coastal') {
      if (i % 13 === 5) seg.sprites.push({ type: 'palm', offset: side * (4.6 + h * 0.8) });
      if (i % 17 === 8) seg.sprites.push({ type: 'rock', offset: -side * (4.4 + h * 0.7) });
    } else if (def.id === 'neon') {
      if (i % 6 === 2) seg.sprites.push({ type: 'building', offset: side * (4.8 + h * 1.0) });
      if (i % 15 === 6) {
        const k = Math.floor(i / 15) % NEON_TEXTS.length;
        seg.sprites.push({ type: 'neon', offset: -side * 4.5, text: NEON_TEXTS[k], color: NEON_COLORS[k] });
      }
    } else {
      if (i % 9 === 4) seg.sprites.push({ type: 'pine', offset: side * (4.5 + h * 0.9) });
      if (i % 11 === 3) seg.sprites.push({ type: 'snowbank', offset: -side * (3.6 + h * 0.6) });
    }
  }

  // Start/finish dressing: gantry at segment 10, flags just past it.
  segments[10].sprites.push({ type: 'gantry', offset: 0, text: 'SLIPSTREAM CUP' });
  segments[11].sprites.push({ type: 'flag', offset: -1.7 });
  segments[11].sprites.push({ type: 'flag', offset: 1.7 });

  const minimap = computeMinimap(segments);

  return { id: def.id, def, segments, trackLength, corners, minimap };
}

function computeMinimap(segments) {
  // Integrate heading from curve. Base step is curve * 0.004 per segment,
  // divided by LENGTH_SCALE so each corner keeps its original share of
  // turn across the stretched segment count; the whole heading set is
  // then scaled so total turn is exactly 2π, which keeps the loop closed
  // and preserves each corner's share of turn.
  const base = 0.004 / LENGTH_SCALE;
  let net = 0;
  for (const s of segments) net += s.curve;
  const scale = net > 1 ? (Math.PI * 2) / (net * base) : 1;

  const n = segments.length;
  const pts = [{ x: 0, y: 0 }];
  let heading = 0;
  let x = 0;
  let y = 0;
  for (const s of segments) {
    heading += s.curve * base * scale;
    x += Math.sin(heading);
    y += -Math.cos(heading);
    pts.push({ x, y });
  }
  // Distribute the closure error linearly so the loop closes smoothly.
  const errX = pts[n].x - pts[0].x;
  const errY = pts[n].y - pts[0].y;
  const closed = [];
  for (let i = 0; i < n; i++) {
    closed.push({ x: pts[i].x - errX * (i / n), y: pts[i].y - errY * (i / n) });
  }
  // Normalize into the unit box with padding, preserving aspect.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of closed) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const range = Math.max(maxX - minX, maxY - minY, 0.0001);
  const s = 0.84 / range;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return closed.map((p) => ({ x: 0.5 + (p.x - cx) * s, y: 0.5 + (p.y - cy) * s }));
}

export function findCorner(track, namePart) {
  if (!track || !track.corners || !namePart) return null;
  const q = String(namePart).toLowerCase();
  return track.corners.find((c) => c.name.toLowerCase().includes(q)) || null;
}
