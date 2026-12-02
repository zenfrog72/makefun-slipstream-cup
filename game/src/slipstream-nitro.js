// SLIPSTREAM CUP — slipstream charge + nitro boost for the player.
// Pure logic only: no DOM access.

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerpToward(current, target, rate, dt) {
  const step = clamp(rate * dt, 0, 1);
  return current + (target - current) * step;
}

// ---------------------------------------------------------------------------
// Slipstream: sit behind a rival (150 < dz < 2800, |dx| < 0.5) to charge the
// meter. A full meter locks and dumps +0.45 nitro. Nitro burns while the
// nitro input is held (physics stashes the frame input on race._input).
// ---------------------------------------------------------------------------
export function updateSlipstream(race, dt) {
  const slip = race.slipstream;
  const player = race.player;
  const effective = race.effective;

  // --- find the nearest rival ahead inside the slipstream cone ------------
  let bestDz = Infinity;
  for (const rival of race.rivals) {
    const dz = rival.distance - player.distance;
    if (dz > 150 && dz < 2800 && Math.abs(rival.x - player.x) < 0.5) {
      if (dz < bestDz) bestDz = dz;
    }
  }

  if (bestDz !== Infinity) {
    // Closer tow = faster charge (factor 1.6 at the bumper, ~0.6 at range).
    slip.meter += dt * effective.nitroChargeRate * (1.6 - bestDz / 2800);
    if (slip.meter >= 1 && !slip.locked) {
      slip.locked = true;
      slip.nitro = Math.min(effective.nitroCapacity, slip.nitro + 0.45);
      race.banner = 'SLIPSTREAM LOCKED — NITRO!';
      race.bannerTime = 0;
      race.bannerPriority = 3;
    }
  } else {
    // A locked meter drains slower, so briefly losing the tow in a corner
    // does not instantly throw away a full charge.
    const decay = slip.locked ? 0.12 : 0.25;
    slip.meter = Math.max(0, slip.meter - dt * decay);
    if (slip.meter < 0.4) slip.locked = false;
  }
  slip.meter = clamp(slip.meter, 0, 1);

  // --- nitro burn ----------------------------------------------------------
  const speedRatio = player.speed / effective.topSpeed;
  const wantsNitro = !!(race._input && race._input.nitro);
  if (wantsNitro && slip.nitro > 0.02 && speedRatio > 0.3) {
    slip.active = true;
    // Boost ramps in fast (rate 6/s) instead of snapping, so the speed
    // surge reads as thrust rather than a teleport.
    slip.boost = lerpToward(slip.boost, 1.26, 6, dt);
    slip.nitro = Math.max(0, slip.nitro - dt * 0.34);
  } else {
    slip.active = false;
    slip.boost = lerpToward(slip.boost, 1, 2, dt);
  }

  // --- camera widens under boost -------------------------------------------
  const targetDepth = slip.active ? 0.96 : 0.84;
  race.camera.depth = lerpToward(race.camera.depth, targetDepth, 3, dt);
}
