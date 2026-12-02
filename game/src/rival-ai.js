// SLIPSTREAM CUP — rival AI: corner braking, rubber-banding, racing line,
// player avoidance, late-brake flavor, laps/finishes.
// Pure logic only: no DOM access.

import { CARS, segmentAt } from './race-state.js';
import { SEGMENT_LENGTH } from './track-data.js';

const LOOKAHEAD_SEGMENTS = 14;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Max |curve| over the next LOOKAHEAD_SEGMENTS segments, plus the signed
// curve a little way ahead (drives the racing-line target).
function scanAhead(track, distance) {
  let maxAbsCurve = 0;
  for (let i = 0; i <= LOOKAHEAD_SEGMENTS; i += 1) {
    const seg = segmentAt(track, distance + i * SEGMENT_LENGTH);
    const abs = Math.abs(seg.curve);
    if (abs > maxAbsCurve) maxAbsCurve = abs;
  }
  const signedCurve = segmentAt(track, distance + 8 * SEGMENT_LENGTH).curve;
  return { maxAbsCurve, signedCurve };
}

// Lap crossing handling, same shape as the player's in car-physics.js.
function updateRivalLap(race, rival, prevDistance) {
  const trackLength = race.track.trackLength;
  const lapDist = ((rival.distance % trackLength) + trackLength) % trackLength;

  if (!rival._started) {
    if (prevDistance < 0 && rival.distance >= 0) {
      rival._started = true;
      rival.lapStartTime = race.time;
    }
  } else if (rival._lapDist > lapDist && rival.speed > 0 && rival.distance > 0) {
    const lapTime = race.time - rival.lapStartTime;
    if (lapTime > 5) {
      rival.lastLap = lapTime;
      rival.lapTimes.push(lapTime);
      rival.bestLap = rival.bestLap == null ? lapTime : Math.min(rival.bestLap, lapTime);
    }
    rival.lap += 1;
    rival.lapStartTime = race.time;
    if (rival.lap > race.totalLaps && !rival.finished) {
      rival.finished = true;
      rival.finishTime = race.time;
    }
  }
  rival._lapDist = lapDist;
}

export function updateRivals(race, dt) {
  const player = race.player;

  if (race.phase === 'countdown') {
    for (const rival of race.rivals) rival.speed = 0;
    return;
  }
  if (race.phase !== 'racing') return;

  for (const rival of race.rivals) {
    const car = CARS[rival.carId];

    // Finished rivals coast down but keep rolling so they clear the line.
    if (rival.finished) {
      rival.speed = Math.max(2500, rival.speed - 2000 * dt);
      rival.braking = false;
      rival.drifting = false;
      const prev = rival.distance;
      rival.distance += rival.speed * dt;
      updateRivalLap(race, rival, prev);
      continue;
    }

    const { maxAbsCurve, signedCurve } = scanAhead(race.track, rival.distance);

    // --- target speed: skill pace, braked for corners, rubber-banded -------
    const cornerFactor = 1 - Math.min(0.52, maxAbsCurve * 0.085);
    const gap = rival.distance - player.distance;
    let rubberFactor;
    if (gap > 3500) rubberFactor = 0.93;
    else if (gap < -3500) rubberFactor = 1.06;
    else rubberFactor = 1 + (-gap / 3500) * 0.03;

    const target = car.topSpeed * rival.skill * cornerFactor * rubberFactor;
    rival.braking = target < rival.speed * 0.98;

    if (rival.speed < target) {
      rival.speed = Math.min(target, rival.speed + car.accelRate * 0.9 * dt);
    } else {
      rival.speed = Math.max(target, rival.speed - 4600 * dt);
    }

    const speedRatio = rival.speed / car.topSpeed;
    rival.drifting = maxAbsCurve > 3.4 && speedRatio > 0.62;

    // --- racing line: hug the inside, with a slow weave for life ------------
    let targetX = clamp(-signedCurve * 0.13, -0.75, 0.75);
    targetX += Math.sin(race.time * 0.35 + rival.number * 1.7) * 0.18;

    // Avoid the player when alongside.
    if (Math.abs(rival.distance - player.distance) < 500 && Math.abs(rival.x - player.x) < 0.6) {
      targetX += rival.x < player.x ? -0.5 : 0.5;
    }

    // Avoid stacking on another rival: if a rival is just ahead in the same
    // lane, offset toward the emptier side and check up slightly so the
    // field strings out instead of driving through each other.
    for (const other of race.rivals) {
      if (other === rival || other.finished) continue;
      const dzOther = other.distance - rival.distance;
      if (dzOther > 0 && dzOther < 550 && Math.abs(other.x - rival.x) < 0.45) {
        targetX += rival.x < other.x ? -0.45 : 0.45;
        rival.speed = Math.min(rival.speed, other.speed * 1.01);
        break;
      }
    }

    // --- late-brake flavor: weaker rivals run wide in hard corners ----------
    const runningWide =
      rival.skill < 0.95 && maxAbsCurve > 4.5 && rival.speed > target * 1.12;
    if (runningWide) {
      rival.drifting = true;
      targetX += Math.sign(signedCurve || 1) * 0.9;
    }

    const xStep = clamp(1.6 * dt, 0, 1);
    rival.x += (clamp(targetX, -1.95, 1.95) - rival.x) * xStep;
    rival.x = clamp(rival.x, -2.05, 2.05);

    // Scrapes: rivals only trigger; car-physics.js owns scrape.time.
    if (Math.abs(rival.x) > 1.8) {
      const dzAhead = rival.distance - player.distance;
      if (dzAhead > 0 && dzAhead < 3000 && (!race.scrape || race.scrape.time > 0.3)) {
        race.scrape = { racerId: rival.id, time: 0, side: Math.sign(rival.x) };
      }
    }

    // --- advance + laps -------------------------------------------------------
    const prevDistance = rival.distance;
    rival.distance += rival.speed * dt;
    updateRivalLap(race, rival, prevDistance);
  }
}
