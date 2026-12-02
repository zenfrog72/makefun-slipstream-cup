// autotest.js — a simple autopilot used by main's headless test mode.
// It steers toward the inside of the upcoming curve, brakes for fast
// corners, drifts the medium ones and spends nitro on straights.

import { segmentAt } from './race-state.js';
import { SEGMENT_LENGTH } from './track-data.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function autopilotInput(race) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
    drift: false,
    confirmPressed: false,
    mutePressed: false,
    mouseX: 0,
    mouseY: 0,
    consumeConfirm() { return false; },
    consumeMute() { return false; },
  };
  if (!race || !race.player) return input;

  if (race.phase === 'countdown') {
    // Press the throttle just before GO for a clean launch.
    input.up = race.countdown <= 0.85;
    return input;
  }

  const track = race.track;
  const player = race.player;
  const curveAhead = segmentAt(track, player.distance + 9 * SEGMENT_LENGTH).curve;
  const targetX = clamp(-curveAhead * 0.11, -0.7, 0.7);
  input.left = player.x > targetX + 0.07;
  input.right = player.x < targetX - 0.07;

  // Brake for the strongest curve anywhere in the approach window, not just
  // the steering sample, so a hairpin never arrives unannounced.
  let brakeCurve = curveAhead;
  for (let s = 6; s <= 16; s += 2) {
    const c = segmentAt(track, player.distance + s * SEGMENT_LENGTH).curve;
    if (Math.abs(c) > Math.abs(brakeCurve)) brakeCurve = c;
  }

  const topSpeed = (race.effective && race.effective.topSpeed) || 12000;
  const speedRatio = player.speed / topSpeed;
  const brake = Math.abs(brakeCurve) > 4.3 && speedRatio > 0.74;
  input.drift = Math.abs(curveAhead) > 3.3 && speedRatio > 0.52 && (input.left || input.right);
  input.nitro = race.slipstream.nitro > 0.55 && Math.abs(curveAhead) < 1.2;
  input.up = !brake;
  input.down = brake;
  return input;
}
