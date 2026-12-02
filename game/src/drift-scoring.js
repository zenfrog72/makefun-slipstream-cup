// SLIPSTREAM CUP — drift angle, chain multiplier, apex bonuses, banking.
// Pure logic only: no DOM access. Physics sets race.drift.held each step.

import { segmentAt } from './race-state.js';

const CHAIN_LADDER = [1, 2, 4, 6, 8];
const APEX_POINTS = 250;
const MIN_BANK_POINTS = 40;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Segment-index distance that wraps around the lap seam.
function segmentGap(track, a, b) {
  const n = track.segments.length;
  const diff = Math.abs(a - b) % n;
  return Math.min(diff, n - diff);
}

export function updateDrift(race, dt) {
  const drift = race.drift;
  const player = race.player;
  const effective = race.effective;

  drift.popupTime += dt;

  // --- angle eases toward the held target ----------------------------------
  // Faster drifts sit at a bigger angle: full lock at top speed reaches 1.0,
  // while a slow hairpin slide stays shallower and scores less per second.
  const steerMag = Math.abs(race.playerSteerVisual);
  const speedRatioNow = clamp(player.speed / effective.topSpeed, 0, 1);
  const targetAngle = drift.held
    ? Math.min(1, (0.45 + steerMag * 0.55) * (0.7 + 0.3 * speedRatioNow))
    : 0;
  const step = clamp(5 * dt, 0, 1);
  drift.angle += (targetAngle - drift.angle) * step;

  const wasActive = drift.active;
  drift.active = drift.angle > 0.22;
  player.drifting = drift.active;

  if (drift.active) {
    drift.time += dt;
    const ladderIndex = Math.min(CHAIN_LADDER.length - 1, Math.floor(drift.time / 1.5));
    drift.chain = CHAIN_LADDER[ladderIndex];

    const speedRatio = player.speed / effective.topSpeed;
    drift.points += drift.angle * speedRatio * 300 * drift.chain * dt;

    // --- apex bonus: drifting on the inside line through a named corner ---
    const segIndex = segmentAt(race.track, player.distance).index;
    for (const corner of race.track.corners || []) {
      if (segmentGap(race.track, segIndex, corner.segmentIndex) > 7) continue;
      const insideLine = -corner.direction * 0.55;
      const onInside =
        Math.sign(player.x) === -Math.sign(corner.direction) ||
        Math.abs(player.x - insideLine) < 0.55;
      if (!onInside) continue;
      const key = `${corner.name}-${player.lap}`;
      if (!drift.apexAwarded[key]) {
        drift.apexAwarded[key] = true;
        drift.points += APEX_POINTS;
        drift.apexThisDrift = true;
      }
    }
  } else if (wasActive) {
    // --- drift just ended: bank the points ---------------------------------
    if (drift.points >= MIN_BANK_POINTS) {
      drift.banked += drift.points;
      drift.popup =
        `DRIFT +${Math.round(drift.points)}` + (drift.apexThisDrift ? ' · APEX BONUS' : '');
      drift.popupTime = 0;
    }
    drift.points = 0;
    drift.time = 0;
    drift.chain = 1;
    drift.apexThisDrift = false;
  }
}
