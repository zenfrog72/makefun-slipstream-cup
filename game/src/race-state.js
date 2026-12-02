// SLIPSTREAM CUP — race state, car roster, cup state, standings helpers.
// Pure logic only: no DOM access (main.js owns rendering and input).

import { buildTrack, SEGMENT_LENGTH } from './track-data.js';

// ---------------------------------------------------------------------------
// Seeded RNG (mulberry32). Returns a function producing floats in [0, 1).
// ---------------------------------------------------------------------------
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Cars. Speed units are distance-units/second; display km/h = speed * 0.02
// (11800 -> 236 km/h).
// ---------------------------------------------------------------------------
export const CARS = {
  dart: {
    id: 'dart',
    name: 'Dart',
    tagline: 'Light · quick · loose',
    stats: { speed: 6, accel: 9, grip: 5, drift: 7 },
    topSpeed: 11200,
    accelRate: 2600,
    gripFactor: 0.82,
    driftFactor: 0.9,
    color: '#facc15',
  },
  bruiser: {
    id: 'bruiser',
    name: 'Bruiser',
    tagline: 'Heavy · top speed · planted',
    stats: { speed: 9, accel: 5, grip: 6, drift: 4 },
    topSpeed: 12400,
    accelRate: 1900,
    gripFactor: 0.95,
    driftFactor: 0.55,
    color: '#e83e6b',
  },
  wasp: {
    id: 'wasp',
    name: 'Wasp',
    tagline: 'Balanced · drift king',
    stats: { speed: 7, accel: 7, grip: 8, drift: 9 },
    topSpeed: 11800,
    accelRate: 2250,
    gripFactor: 1.08,
    driftFactor: 1.25,
    color: '#22d3ee',
  },
};

// ---------------------------------------------------------------------------
// Racers. 'you' takes car/color from the cup; rivals carry their own.
// skill is the fraction of their car's pace a rival drives at (before
// corner braking and rubber-banding).
// ---------------------------------------------------------------------------
export const RACER_DEFS = [
  { id: 'you', name: 'YOU', number: 7 },
  { id: 'vex', name: 'VEX', carId: 'dart', color: '#e83e6b', skill: 0.985, number: 3 },
  { id: 'mara', name: 'MARA', carId: 'bruiser', color: '#f59e0b', skill: 0.975, number: 5 },
  { id: 'kobalt', name: 'KOBALT', carId: 'wasp', color: '#38bdf8', skill: 0.965, number: 9 },
  { id: 'june', name: 'JUNE', carId: 'dart', color: '#a3e635', skill: 0.95, number: 2 },
  { id: 'orlo', name: 'ORLO', carId: 'bruiser', color: '#c084fc', skill: 0.94, number: 8 },
  { id: 'pia', name: 'PIA', carId: 'wasp', color: '#fb7185', skill: 0.925, number: 4 },
  { id: 'drex', name: 'DREX', carId: 'dart', color: '#f97316', skill: 0.91, number: 6 },
];

// Grid order front-to-back. The player starts slot 4 (P4).
const GRID_ORDER = ['mara', 'vex', 'kobalt', 'you', 'june', 'pia', 'orlo', 'drex'];

// ---------------------------------------------------------------------------
// Cup state (persists across the 3 races of a cup run).
// ---------------------------------------------------------------------------
export function createCupState() {
  return {
    selectedCarId: 'wasp',
    selectedTrackId: 'coastal',
    credits: 650,
    upgrades: { engine: 0, tires: 0, nitro: 0 },
    raceIndex: 0,
    trackOrder: ['coastal', 'neon', 'alpine'],
    points: { you: 0, vex: 0, mara: 0, kobalt: 0, june: 0, orlo: 0, pia: 0, drex: 0 },
    results: [],
    seed: 1,
    cupComplete: false,
  };
}

// ---------------------------------------------------------------------------
// Upgrades. Engine: topSpeed x(1+0.12t), accel x(1+0.08t).
// Tires: grip x(1+0.15t). Nitro: charge rate 0.55 x(1+0.35t), capacity 1
// (charge speed is the lever, capacity stays 1).
// ---------------------------------------------------------------------------
export function applyUpgrades(car, upgrades) {
  const engine = upgrades?.engine || 0;
  const tires = upgrades?.tires || 0;
  const nitro = upgrades?.nitro || 0;
  return {
    topSpeed: car.topSpeed * (1 + 0.12 * engine),
    accelRate: car.accelRate * (1 + 0.08 * engine),
    gripFactor: car.gripFactor * (1 + 0.15 * tires),
    driftFactor: car.driftFactor,
    nitroChargeRate: 0.55 * (1 + 0.35 * nitro),
    nitroCapacity: 1,
  };
}

function wrapDistance(track, distance) {
  const len = track.trackLength;
  return ((distance % len) + len) % len;
}

function makeRacer(def, slot, track, playerCar) {
  const isPlayer = def.id === 'you';
  const carId = isPlayer ? playerCar.id : def.carId;
  const distance = -slot * 650;
  return {
    id: def.id,
    name: def.name,
    carId,
    color: isPlayer ? playerCar.color : def.color,
    number: def.number,
    isPlayer,
    skill: isPlayer ? 1 : def.skill,
    distance,
    x: slot % 2 === 0 ? -0.45 : 0.45,
    speed: 0,
    lap: 1,
    lapStartTime: 0,
    bestLap: null,
    lastLap: null,
    lapTimes: [],
    finished: false,
    finishTime: null,
    drifting: false,
    braking: false,
    _lapDist: wrapDistance(track, distance),
    _started: false,
  };
}

// ---------------------------------------------------------------------------
// Build a fresh race. Phase starts at 'countdown'; main.js counts
// race.countdown down and flips phase to 'racing'.
// ---------------------------------------------------------------------------
export function createRaceState(cup, trackId, seed) {
  const track = buildTrack(trackId);
  const playerCar = CARS[cup.selectedCarId] || CARS.wasp;
  const defsById = {};
  for (const def of RACER_DEFS) defsById[def.id] = def;

  let player = null;
  const rivals = [];
  GRID_ORDER.forEach((id, slot) => {
    const racer = makeRacer(defsById[id], slot, track, playerCar);
    if (racer.isPlayer) player = racer;
    else rivals.push(racer);
  });

  const race = {
    trackId,
    track,
    cup,
    phase: 'countdown',
    countdown: 3.4,
    time: 0,
    fxTime: 0,
    totalLaps: track.def.laps ?? 3,
    player,
    rivals,
    racers: [player, ...rivals],
    standings: [],
    playerPosition: 4,
    prevPlayerPosition: 4,
    banner: null,
    bannerTime: 0,
    bannerPriority: 0,
    camera: { height: 1150, depth: 0.84, playerScale: 1 },
    parallaxX: 0,
    playerSteerVisual: 0,
    playerBraking: false,
    shake: 0,
    scrape: null,
    launch: { pressedEarly: false, result: null },
    slipstream: { meter: 0, locked: false, nitro: 0.35, active: false, boost: 1 },
    drift: {
      held: false,
      active: false,
      angle: 0,
      time: 0,
      chain: 1,
      points: 0,
      banked: 0,
      popup: null,
      popupTime: 0,
      apexAwarded: {},
      apexThisDrift: false,
    },
    showDepthStrip: false,
    rng: makeRng(seed),
    effective: applyUpgrades(playerCar, cup.upgrades),
    finishedAt: null,
    _input: null,
  };

  updateStandings(race);
  race.prevPlayerPosition = race.playerPosition;
  return race;
}

// ---------------------------------------------------------------------------
// Segment lookup for a (possibly negative) distance, wrapping around the lap.
// ---------------------------------------------------------------------------
export function segmentAt(track, distance) {
  const wrapped = wrapDistance(track, distance);
  const index = Math.floor(wrapped / SEGMENT_LENGTH) % track.segments.length;
  return track.segments[index];
}

// ---------------------------------------------------------------------------
// Standings: finished racers first (by finishTime), then by distance.
// gapSeconds is measured against the leader.
// ---------------------------------------------------------------------------
export function updateStandings(race) {
  const sorted = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) {
      // Dead-heat finish times fall back to who rolled further past the line.
      return a.finishTime - b.finishTime || b.distance - a.distance;
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });

  const leader = sorted[0];
  race.standings = sorted.map((racer, i) => {
    let gapSeconds = 0;
    if (i > 0) {
      if (racer.finished && leader.finished) {
        gapSeconds = racer.finishTime - leader.finishTime;
      } else if (leader.finished) {
        // Leader already home: gap = time since they finished, plus the
        // time this racer still needs to cover the remaining distance.
        const remaining = (leader.distance - racer.distance) / Math.max(racer.speed, 2500);
        gapSeconds = Math.max(0, race.time - leader.finishTime) + remaining;
      } else {
        gapSeconds = (leader.distance - racer.distance) / Math.max(racer.speed, 2500);
      }
    }
    return { racer, position: i + 1, gapSeconds };
  });

  const playerEntry = race.standings.find((s) => s.racer.isPlayer);
  if (playerEntry) race.playerPosition = playerEntry.position;
  return race.standings;
}

// ---------------------------------------------------------------------------
// Formatting helpers.
// ---------------------------------------------------------------------------
export function formatLapTime(sec) {
  if (sec == null || !Number.isFinite(sec)) return '--:--.--';
  const minutes = Math.floor(sec / 60);
  const seconds = sec - minutes * 60;
  const whole = Math.floor(seconds);
  const centis = Math.floor((seconds - whole) * 100);
  const ss = String(whole).padStart(2, '0');
  const cc = String(centis).padStart(2, '0');
  return `${minutes}:${ss}.${cc}`;
}

export function kmh(speed) {
  return Math.round(speed * 0.02);
}
