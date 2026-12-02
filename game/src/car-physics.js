// SLIPSTREAM CUP — player car physics, launch, laps, contact, banners.
// Pure logic only: no DOM access. Physics owns race.time advancement
// (main.js does NOT advance it).

import { segmentAt, updateStandings } from './race-state.js';
import { updateSlipstream } from './slipstream-nitro.js';
import { updateDrift } from './drift-scoring.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Banner priorities: position changes 1, launch 2, slipstream lock 3,
// FINAL LAP 4. A banner can be replaced once it has shown for 1.4s, or
// immediately by an equal-or-higher priority banner.
function setBanner(race, text, priority = 1) {
  if (!race.banner || race.bannerTime > 1.4 || priority >= (race.bannerPriority || 0)) {
    race.banner = text;
    race.bannerTime = 0;
    race.bannerPriority = priority;
  }
}

function triggerScrape(race, side) {
  race.scrape = { racerId: 'you', time: 0, side };
}

// Lap crossing handling shared shape with rival-ai.js. The first crossing of
// the start line (grid sits behind it) only arms the lap timer.
function updatePlayerLap(race, prevDistance) {
  const player = race.player;
  const trackLength = race.track.trackLength;
  const lapDist = ((player.distance % trackLength) + trackLength) % trackLength;

  if (!player._started) {
    if (prevDistance < 0 && player.distance >= 0) {
      player._started = true;
      player.lapStartTime = race.time;
    }
  } else if (player._lapDist > lapDist && player.speed > 0 && player.distance > 0) {
    const lapTime = race.time - player.lapStartTime;
    if (lapTime > 5) {
      player.lastLap = lapTime;
      player.lapTimes.push(lapTime);
      player.bestLap = player.bestLap == null ? lapTime : Math.min(player.bestLap, lapTime);
    }
    player.lap += 1;
    player.lapStartTime = race.time;
    if (player.lap > race.totalLaps && !player.finished) {
      player.finished = true;
      player.finishTime = race.time;
      race.finishedAt = race.time;
    } else if (player.lap === race.totalLaps) {
      setBanner(race, 'FINAL LAP', 4);
    }
  }
  player._lapDist = lapDist;
}

export function updatePlayerPhysics(race, input, dt) {
  const player = race.player;
  const effective = race.effective;
  race._input = input || {};

  // --- countdown: car held on the grid, watch for a jumped start ----------
  if (race.phase === 'countdown') {
    player.speed = 0;
    if (race._input.up && race.countdown > 0.35) {
      race.launch.pressedEarly = true;
    }
    // Keep the car visually alive on the grid: wheel turns with steering
    // input and brake lights respond, so the launch frame has no pop.
    const gridSteer = (race._input.right ? 1 : 0) - (race._input.left ? 1 : 0);
    const gridStep = clamp(8 * dt, 0, 1);
    race.playerSteerVisual += (gridSteer - race.playerSteerVisual) * gridStep;
    race.playerBraking = !!race._input.down;
    player.braking = race.playerBraking;
    return;
  }
  if (race.phase !== 'racing') return;

  race.time += dt;
  race.fxTime += dt;
  race.bannerTime += dt;

  // --- launch: throttle inside the first 0.3s without jumping = perfect ---
  if (race.launch.result === null) {
    if (race._input.up && !race.launch.pressedEarly) {
      race.launch.result = 'perfect';
      player.speed = Math.max(player.speed, 2600);
      setBanner(race, 'PERFECT LAUNCH!', 2);
    } else if (race.launch.pressedEarly) {
      race.launch.result = 'slow';
      player.speed = Math.max(player.speed, 600);
      setBanner(race, 'SLOW START', 2);
    } else if (race.time >= 0.3) {
      race.launch.result = 'normal';
    }
  }

  // --- slipstream first so this frame's boost feeds the accel below -------
  updateSlipstream(race, dt);

  const top = effective.topSpeed * race.slipstream.boost;
  const speedRatio = clamp(player.speed / top, 0, 1.1);

  // --- steering -------------------------------------------------------------
  const steer = (race._input.right ? 1 : 0) - (race._input.left ? 1 : 0);
  const steerStep = clamp(8 * dt, 0, 1);
  race.playerSteerVisual += (steer - race.playerSteerVisual) * steerStep;

  race.drift.held = !!(race._input.drift && steer !== 0 && speedRatio > 0.35);

  let dx = steer * dt * 2.1 * (0.35 + 0.65 * speedRatio) * effective.gripFactor;
  if (race.drift.held) {
    dx *= 1.55;
    // Drift scrub: wasp (driftFactor 1.25) bleeds ~6%/s, bruiser (0.55) ~14%/s.
    player.speed -= player.speed * (0.075 / effective.driftFactor) * dt;
  }

  // --- curve push (centrifugal) + parallax ----------------------------------
  const seg = segmentAt(race.track, player.distance);
  player.x += dx - seg.curve * speedRatio * dt * 0.42;
  race.parallaxX += seg.curve * speedRatio * dt * 26;

  // --- throttle / brake -------------------------------------------------------
  if (race._input.up) {
    player.speed += effective.accelRate * dt * (1 - (player.speed / top) * 0.4);
  } else {
    player.speed -= 900 * dt; // engine braking
  }
  if (race._input.down) {
    player.speed -= 5200 * dt;
  }
  race.playerBraking = !!(race._input.down && player.speed > 100);
  player.braking = race.playerBraking;

  // --- offroad ----------------------------------------------------------------
  if (Math.abs(player.x) > 1) {
    if (player.speed > top * 0.38) player.speed -= 3800 * dt;
    race.shake = 1;
  } else {
    race.shake = Math.max(0, race.shake - dt * 3);
  }

  player.speed = clamp(player.speed, 0, top * 1.02);

  // --- wall clamp + scrape ------------------------------------------------------
  if (player.x > 2.1 || player.x < -2.1) {
    const side = Math.sign(player.x);
    player.x = clamp(player.x, -2.1, 2.1);
    if (player.speed > 1500) triggerScrape(race, side);
  }

  // --- rival contact --------------------------------------------------------------
  for (const rival of race.rivals) {
    const dz = Math.abs(rival.distance - player.distance);
    const dxr = player.x - rival.x;
    if (dz < 420 && Math.abs(dxr) < 0.5) {
      const overlap = 0.5 - Math.abs(dxr);
      const pushDir = dxr === 0 ? (player.x >= 0 ? 1 : -1) : Math.sign(dxr);
      player.x += pushDir * overlap * 0.6;
      if (player.distance < rival.distance) {
        player.speed = Math.min(player.speed, rival.speed * 1.02);
      }
      triggerScrape(race, pushDir);
    }
  }
  player.x = clamp(player.x, -2.1, 2.1);

  // --- advance + laps ---------------------------------------------------------------
  const prevDistance = player.distance;
  player.distance += player.speed * dt;
  updatePlayerLap(race, prevDistance);

  // --- drift scoring after movement ---------------------------------------------------
  updateDrift(race, dt);

  // --- standings + position-change banner ------------------------------------------------
  updateStandings(race);
  const nowPos = race.playerPosition;
  const prevPos = race.prevPlayerPosition;
  if (nowPos !== prevPos) {
    if (race.time > 3) setBanner(race, `P${prevPos} → P${nowPos}`, 1);
    race.prevPlayerPosition = nowPos;
  }

  // --- scrape lifetime ---------------------------------------------------------------------
  if (race.scrape) {
    race.scrape.time += dt;
    if (race.scrape.time > 0.5) race.scrape = null;
  }
}
