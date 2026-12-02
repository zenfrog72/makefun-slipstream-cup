// shot-staging.js — deterministic staged states for screenshot capture.
//
// applyShot(name, seed) returns { screen, cup, race, summary } with every
// racer placed by hand so each shot tells its story at a glance. Main renders
// the staged screen without physics, advancing only fxTime.

import { createCupState, createRaceState, updateStandings } from './race-state.js';
import { SEGMENT_LENGTH, findCorner } from './track-data.js';
import { finishRace } from './cup-standings.js';

function rivalById(race, id) {
  return (
    race.rivals.find((r) => r.id === id) ||
    race.rivals.find((r) => String(r.name || '').toLowerCase() === id) ||
    null
  );
}

function place(racer, distance, x, speed, extra = {}) {
  if (!racer) return;
  racer.distance = distance;
  racer.x = x;
  racer.speed = speed;
  Object.assign(racer, extra);
}

// Safety net for the staged race shots: if the hand-placed distances ever
// drift from the story (a standings tie-break change, say), nudge the
// nearest rival behind the player until the staged position matches.
function ensurePlayerPosition(race, target) {
  updateStandings(race);
  let guard = 0;
  while (race.playerPosition > target && guard < 8) {
    const ahead = race.standings[race.playerPosition - 2];
    if (!ahead || !ahead.racer || ahead.racer === race.player) break;
    ahead.racer.distance = race.player.distance - 90 - guard * 120;
    updateStandings(race);
    guard += 1;
  }
}

// Cover: lap 2 at the Coastal hairpin apex — drifting, slipstream locked,
// nitro burning, door-to-door with Vex while Mara and Kobalt run ahead.
function coverShot(seed) {
  const cup = createCupState();
  const race = createRaceState(cup, 'coastal', seed);
  const track = race.track;
  race.phase = 'racing';
  race.fxTime = 2.0;
  race.time = 127.4;

  const hairpin = findCorner(track, 'HAIRPIN') || track.corners[0];
  const apexDist = (hairpin.segmentIndex + 3) * SEGMENT_LENGTH;
  const player = race.player;
  player.distance = track.trackLength + apexDist;
  player.lap = 2;
  player.lapStartTime = race.time - 41.2;
  player.lapTimes = [88.2];
  player.bestLap = 88.2;
  player.lastLap = 88.2;
  player.speed = 10600;
  player.x = 0.5;
  race.playerSteerVisual = 0.8;

  race.drift.held = true;
  race.drift.active = true;
  race.drift.angle = 0.85;
  race.drift.time = 3.4;
  race.drift.chain = 4;
  race.drift.points = 640;

  race.slipstream.meter = 1;
  race.slipstream.locked = true;
  race.slipstream.nitro = 0.62;
  race.slipstream.active = true;
  race.slipstream.boost = 1.26;

  race.banner = 'SLIPSTREAM LOCKED — NITRO!';
  race.bannerTime = 0.4;

  const pd = player.distance;
  const lap2 = { lap: 2, lapStartTime: race.time - 41.2 };
  place(rivalById(race, 'mara'), pd + 1500, -0.2, 10200,
    { ...lap2, bestLap: 87.4, lapTimes: [87.4] });
  // Vex runs ahead-left in clear view (not hidden behind the player), so
  // the standings read P3 with Mara and Vex ahead. Lateral offset is set
  // from the renderer's projection: at +750 ahead with the player at
  // x=0.5, x=-0.8 projects off-frame (cx≈-202); x=-0.25 lands at cx≈178.
  place(rivalById(race, 'vex'), pd + 750, -0.25, 10400,
    { ...lap2, drifting: true, bestLap: 88.0, lapTimes: [88.0] });
  place(rivalById(race, 'kobalt'), pd - 1500, 0.3, 10100,
    { ...lap2, bestLap: 87.9, lapTimes: [87.9] });
  place(rivalById(race, 'june'), pd - 900, 0.4, 9900,
    { ...lap2, bestLap: 89.1, lapTimes: [89.1] });
  place(rivalById(race, 'pia'), pd - 1700, -0.35, 9700,
    { ...lap2, bestLap: 89.8, lapTimes: [89.8] });
  place(rivalById(race, 'orlo'), pd - 2600, 0.2, 9600,
    { ...lap2, bestLap: 90.6, lapTimes: [90.6] });
  place(rivalById(race, 'drex'), pd - 3400, -0.15, 9500,
    { ...lap2, bestLap: 91.7, lapTimes: [91.7] });

  race.camera.playerScale = 1.55;
  race.camera.height = 1080;
  race.showDepthStrip = true;
  ensurePlayerPosition(race, 3);
  return { screen: 'race', cup, race, summary: null };
}

// Drift: Neon approach to a brake board — big drift angle, apex bonus popup,
// and Vex scraping the wall ahead while braking.
function driftShot(seed) {
  const cup = createCupState();
  const race = createRaceState(cup, 'neon', seed);
  const track = race.track;
  race.phase = 'racing';
  race.fxTime = 2.0;
  race.time = 131.6;

  const corner = findCorner(track, 'ARCADE') || track.corners[2] || track.corners[0];
  const boardSeg = corner.segmentIndex - corner.brakeSegments;

  const player = race.player;
  // 12 segments before the BRAKE 80m board on lap 2, so both the board
  // and the road bending into the ARCADE 90 corner are in frame.
  player.distance = (boardSeg - 12) * SEGMENT_LENGTH + track.trackLength;
  player.lap = 2;
  player.lapStartTime = race.time - 42.1;
  player.lapTimes = [89.5];
  player.bestLap = 89.5;
  player.lastLap = 89.5;
  player.speed = 8800;
  player.x = -0.35;
  race.playerSteerVisual = -0.9;
  race.playerBraking = true;

  race.drift.held = true;
  race.drift.active = true;
  race.drift.angle = 1.0;
  race.drift.time = 2.1;
  race.drift.chain = 2;
  race.drift.points = 480;
  race.drift.popup = 'DRIFT +480 · APEX BONUS';
  race.drift.popupTime = 0.3;

  race.slipstream.meter = 0.45;
  race.slipstream.locked = false;
  race.slipstream.nitro = 0.3;
  race.slipstream.active = false;
  race.slipstream.boost = 1;

  race.banner = null;
  race.bannerTime = 99;
  race.scrape = { racerId: 'vex', time: 0.1, side: 1 };

  const pd = player.distance;
  const lap2 = { lap: 2, lapStartTime: race.time - 42.1 };
  place(rivalById(race, 'mara'), pd + 2200, -0.1, 9400,
    { ...lap2, bestLap: 88.6, lapTimes: [88.6] });
  // Vex runs at +1100 ahead, x=0.2, braking and drifting into the
  // corner with scrape sparks on him via race.scrape above. At x=0.9
  // he projected off-frame right (cx≈1387 > 1280) because the road
  // center is already shifted right by the player's x=-0.35; at x=0.2
  // he projects to cx≈940 — clearly visible right-of-center ahead of
  // the player, above the player car's roofline, with the sparks.
  // Mara (+2200) and Vex (+1100) are both ahead of the player, so the
  // standings still read P3.
  place(rivalById(race, 'vex'), pd + 1100, 0.2, 8200,
    { ...lap2, braking: true, drifting: true, bestLap: 89.0, lapTimes: [89.0] });
  place(rivalById(race, 'kobalt'), pd - 1200, 0.3, 9600,
    { ...lap2, bestLap: 89.9, lapTimes: [89.9] });
  place(rivalById(race, 'june'), pd - 1600, -0.4, 9400,
    { ...lap2, bestLap: 90.4, lapTimes: [90.4] });
  place(rivalById(race, 'pia'), pd - 2400, 0.15, 9300,
    { ...lap2, bestLap: 91.0, lapTimes: [91.0] });
  place(rivalById(race, 'orlo'), pd - 3200, -0.2, 9200,
    { ...lap2, bestLap: 91.8, lapTimes: [91.8] });
  place(rivalById(race, 'drex'), pd - 4000, 0.35, 9100,
    { ...lap2, bestLap: 92.5, lapTimes: [92.5] });

  race.camera.playerScale = 1.3;
  race.camera.height = 1050;
  race.showDepthStrip = false;
  ensurePlayerPosition(race, 3);
  return { screen: 'race', cup, race, summary: null };
}

// Garage: mid-cup — race 1 won, Wasp selected, two upgrade tiers bought.
function garageShot() {
  const cup = createCupState();
  cup.raceIndex = 1;
  cup.points = { you: 25, vex: 18, mara: 15, kobalt: 12, june: 10, pia: 8, orlo: 6, drex: 4 };
  cup.credits = 850;
  cup.upgrades = { engine: 1, tires: 0, nitro: 1 };
  cup.selectedCarId = 'wasp';
  cup.selectedTrackId = 'neon';
  cup.results = [{
    trackId: 'coastal',
    order: [
      { id: 'you', name: 'YOU', position: 1, gapSeconds: 0, bestLap: 86.42, points: 25 },
      { id: 'vex', name: 'VEX', position: 2, gapSeconds: 1.64, bestLap: 87.10, points: 18 },
      { id: 'mara', name: 'MARA', position: 3, gapSeconds: 3.05, bestLap: 87.44, points: 15 },
      { id: 'kobalt', name: 'KOBALT', position: 4, gapSeconds: 4.71, bestLap: 87.92, points: 12 },
      { id: 'june', name: 'JUNE', position: 5, gapSeconds: 6.88, bestLap: 88.61, points: 10 },
      { id: 'pia', name: 'PIA', position: 6, gapSeconds: 9.12, bestLap: 89.30, points: 8 },
      { id: 'orlo', name: 'ORLO', position: 7, gapSeconds: 11.47, bestLap: 90.08, points: 6 },
      { id: 'drex', name: 'DREX', position: 8, gapSeconds: 14.20, bestLap: 91.02, points: 4 },
    ],
    playerPosition: 1,
    playerBestLap: 86.42,
    newBestLap: true,
    creditsEarned: 500,
    cupPointsTotal: 25,
    cupComplete: false,
    grade: null,
    playerLapTimes: [88.10, 87.03, 86.42],
  }];
  return { screen: 'garage', cup, race: null, summary: null };
}

// Results: Alpine finale won from the front — cup complete, grade S.
function resultsShot(seed) {
  const cup = createCupState();
  cup.raceIndex = 2;
  cup.points = { you: 43, vex: 36, mara: 33, kobalt: 27, june: 20, pia: 16, orlo: 14, drex: 11 };
  cup.credits = 300;
  cup.upgrades = { engine: 1, tires: 0, nitro: 0 };
  cup.selectedTrackId = 'alpine';
  cup.results = [
    { trackId: 'coastal', playerPosition: 1, points: 25 },
    { trackId: 'neon', playerPosition: 2, points: 18 },
  ];

  const race = createRaceState(cup, 'alpine', seed);
  const track = race.track;
  race.phase = 'racing';
  race.fxTime = 2.0;
  // 256.40 ≈ sum of lap times (4:15.53) plus the grid run.
  race.time = 256.40;
  race.finishedAt = 256.40;

  const finishLine = 3 * track.trackLength + 150;
  const player = race.player;
  player.distance = finishLine;
  player.lap = 3;
  player.finished = true;
  player.finishTime = 256.40;
  player.lapTimes = [86.12, 85.04, 84.37];
  player.bestLap = 84.37;
  player.lastLap = 84.37;
  player.speed = 9200;
  player.x = 0.1;

  const gaps = [
    ['vex', 1.84, 85.9, -0.3],
    ['mara', 3.27, 86.4, 0.25],
    ['kobalt', 5.10, 86.9, -0.15],
    ['june', 7.42, 87.5, 0.4],
    ['pia', 9.85, 88.1, -0.4],
    ['orlo', 12.30, 88.8, 0.1],
    ['drex', 15.66, 89.4, -0.2],
  ];
  for (const [id, gap, best, x] of gaps) {
    const finishTime = 256.40 + gap;
    const rem = finishTime - 3 * best;
    place(rivalById(race, id), finishLine - gap * 8000, x, 9000, {
      lap: 3,
      finished: true,
      finishTime,
      bestLap: best,
      lastLap: best,
      lapTimes: [best + rem * 0.6, best + rem * 0.4, best],
    });
  }

  race.camera.playerScale = 1.35;
  race.showDepthStrip = false;
  updateStandings(race);
  const summary = finishRace(cup, race);
  return { screen: 'results', cup, race, summary };
}

export function applyShot(shotName, seed) {
  switch (shotName) {
    case 'cover':
      return coverShot(seed);
    case 'drift':
      return driftShot(seed);
    case 'garage':
      return garageShot();
    case 'results':
      return resultsShot(seed);
    default:
      return { screen: 'garage', cup: createCupState(), race: null, summary: null };
  }
}
