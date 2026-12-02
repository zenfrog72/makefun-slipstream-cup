// SLIPSTREAM CUP — championship points, credits, upgrades shop, grades.
// Pure logic only: no DOM access.

import {
  RACER_DEFS,
  createCupState,
  formatLapTime,
  updateStandings,
} from './race-state.js';

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4];
export const CREDITS_TABLE = [500, 380, 300, 240, 190, 150, 120, 100];

// 3 upgrade kinds x 3 tiers = 9 upgrades. applyUpgrades() in race-state.js
// scales per tier count, so tier labels are cumulative totals.
export const UPGRADES = {
  engine: {
    name: 'ENGINE',
    blurb: 'Top speed',
    tiers: [
      { price: 400, label: '+12% top speed' },
      { price: 750, label: '+24% top speed' },
      { price: 1200, label: '+36% top speed' },
    ],
  },
  tires: {
    name: 'TIRES',
    blurb: 'Grip',
    tiers: [
      { price: 350, label: '+15% grip' },
      { price: 650, label: '+30% grip' },
      { price: 1050, label: '+45% grip' },
    ],
  },
  nitro: {
    name: 'NITRO',
    blurb: 'Charge rate',
    tiers: [
      { price: 300, label: '+35% charge' },
      { price: 600, label: '+70% charge' },
      { price: 950, label: '+105% charge' },
    ],
  },
};

export function upgradePrice(cup, kind) {
  const def = UPGRADES[kind];
  if (!def) return null;
  const tier = cup.upgrades[kind] || 0;
  if (tier >= def.tiers.length) return null;
  return def.tiers[tier].price;
}

export function buyUpgrade(cup, kind) {
  const price = upgradePrice(cup, kind);
  if (price == null || cup.credits < price) return false;
  cup.credits -= price;
  cup.upgrades[kind] += 1;
  return true;
}

// Championship table sorted by points; ties break on countback — most race
// wins first, then most podiums — before falling back to RACER_DEFS order.
export function cupStandings(cup) {
  const countback = {};
  for (const def of RACER_DEFS) countback[def.id] = { wins: 0, podiums: 0 };
  for (const result of cup.results || []) {
    // Defensive: staged or legacy results may lack a finishing order;
    // skip those instead of crashing the countback.
    if (!result || !Array.isArray(result.order)) continue;
    for (const row of result.order) {
      if (!countback[row.id]) continue;
      if (row.position === 1) countback[row.id].wins += 1;
      if (row.position <= 3) countback[row.id].podiums += 1;
    }
  }
  return RACER_DEFS.map((def) => ({
    id: def.id,
    name: def.name,
    points: cup.points[def.id] || 0,
  })).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (countback[b.id].wins !== countback[a.id].wins) {
      return countback[b.id].wins - countback[a.id].wins;
    }
    return countback[b.id].podiums - countback[a.id].podiums;
  });
}

export function championshipGrade(cup) {
  const pts = cup.points.you || 0;
  const table = cupStandings(cup);
  const rank = table.findIndex((entry) => entry.id === 'you') + 1;
  const grade = pts >= 62 ? 'S' : pts >= 46 ? 'A' : pts >= 30 ? 'B' : 'C';
  return { grade, points: pts, rank };
}

// ---------------------------------------------------------------------------
// Settle a finished race: award points + credits, build the results summary,
// then advance the cup to the next track (or complete it).
// ---------------------------------------------------------------------------
export function finishRace(cup, race) {
  const standings = updateStandings(race);
  const playerPosition = race.playerPosition;
  const isFinalRace = cup.raceIndex >= 2;

  for (const entry of standings) {
    cup.points[entry.racer.id] += POINTS_TABLE[entry.position - 1];
  }

  const creditsEarned = CREDITS_TABLE[playerPosition - 1];
  cup.credits += creditsEarned;

  const lapTimes = race.player.lapTimes;
  const bestLap = race.player.bestLap;
  const newBestLap =
    bestLap != null &&
    lapTimes.length > 0 &&
    bestLap === Math.min(...lapTimes) &&
    lapTimes[lapTimes.length - 1] === bestLap;

  const summary = {
    trackId: race.trackId,
    order: standings.map((entry) => ({
      id: entry.racer.id,
      name: entry.racer.name,
      position: entry.position,
      gapSeconds: entry.gapSeconds,
      bestLap: entry.racer.bestLap,
      points: POINTS_TABLE[entry.position - 1],
    })),
    playerPosition,
    playerBestLap: bestLap,
    newBestLap,
    creditsEarned,
    cupPointsTotal: cup.points.you,
    cupComplete: isFinalRace,
    grade: isFinalRace ? championshipGrade(cup) : null,
    playerLapTimes: [...lapTimes],
  };

  cup.results.push(summary);
  cup.raceIndex += 1;
  if (cup.raceIndex >= 3) {
    cup.cupComplete = true;
  } else {
    cup.selectedTrackId = cup.trackOrder[cup.raceIndex];
  }
  return summary;
}

// Reset the cup in place (keeps object identity for holders of the ref),
// bumping the seed so the next cup run shuffles differently.
export function resetCup(cup) {
  const fresh = createCupState();
  fresh.seed = (cup.seed || 1) + 1;
  Object.assign(cup, fresh);
  return cup;
}

// Convenience for results screens: "P3 · 1:24.37" style rows.
export function describeResultRow(row) {
  return `P${row.position} ${row.name} · best ${formatLapTime(row.bestLap)} · ${row.points} pts`;
}
