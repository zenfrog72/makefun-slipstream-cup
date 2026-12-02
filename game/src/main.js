// main.js — boot, game loop and screen flow for SLIPSTREAM CUP.
//
// Modes (URL params): ?shot=cover|drift|garage|results renders a staged
// screenshot state; ?autotest runs the autopilot headlessly and publishes
// window.__testResult; otherwise the game is fully playable.

import { createCupState, createRaceState, updateStandings } from './race-state.js';
import { updatePlayerPhysics } from './car-physics.js';
import { updateRivals } from './rival-ai.js';
import { renderRace } from './road-renderer.js';
import { buyUpgrade, finishRace, resetCup } from './cup-standings.js';
import { createInput, pointInRect } from './input.js';
import { createAudio } from './audio-synth.js';
import { drawHud } from './hud.js';
import { drawGarage, garageButtons } from './garage-screen.js';
import { drawResults, layoutResults } from './results-screen.js';
import { applyShot } from './shot-staging.js';
import { autopilotInput } from './autotest.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const autotestMode = params.has('autotest');
const shotMode = Boolean(shot);

const errors = [];
window.__errors = errors;
window.addEventListener('error', (e) => {
  errors.push(String(e.message || (e.error && e.error.message) || 'error'));
});
const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
  errors.push(args.map((a) => String(a)).join(' '));
  originalConsoleError(...args);
};

let cup = createCupState();
let screen = 'garage';
let race = null;
let summary = null;
let freezeTimer = null;
let lastCountdown = null;
let lastScrape = null;
let prevSlipActive = false;
let prevDriftPopup = null;
let lastStatus = '';
let shotFrames = 0;
let simTime = 0;
let testDone = false;

const garageUi = { hoverId: null };
const audio = createAudio();

function setStatus(text) {
  if (statusEl && text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

function startRace() {
  race = createRaceState(cup, cup.selectedTrackId, cup.seed + cup.raceIndex * 17);
  updateStandings(race);
  summary = null;
  freezeTimer = null;
  lastCountdown = race.countdown;
  lastScrape = null;
  prevSlipActive = false;
  prevDriftPopup = null;
  screen = 'race';
  window.__race = race;
  window.__cup = cup;
  setStatus('Racing');
}

function doStart() {
  audio.resume();
  if (cup.cupComplete) resetCup(cup);
  startRace();
}

function toGarage() {
  screen = 'garage';
  setStatus('Garage');
}

function handleClick(x, y) {
  audio.resume();
  if (screen === 'garage') {
    const hit = garageButtons(cup, W, H).find((b) => pointInRect(x, y, b));
    if (!hit) return;
    if (hit.id === 'start') {
      doStart();
    } else if (hit.id.startsWith('car:')) {
      cup.selectedCarId = hit.id.slice(4);
      audio.click();
    } else if (hit.id.startsWith('upgrade:')) {
      if (buyUpgrade(cup, hit.id.slice(8))) audio.click();
      else audio.deny();
    } else if (hit.id.startsWith('track:')) {
      cup.selectedTrackId = hit.id.slice(6);
      audio.click();
    }
  } else if (screen === 'results') {
    if (pointInRect(x, y, layoutResults(W, H).continueButton)) {
      audio.click();
      toGarage();
    }
  }
  // Clicks during a race are ignored.
}

const input = createInput(canvas, handleClick);
window.addEventListener('keydown', () => audio.resume(), { once: true });

// One simulation step, shared by the live loop (real dt) and the autotest
// (fixed 1/60 substeps). Owns countdown, physics, audio edges and the
// finish freeze that hands over to the results screen.
function stepRace(inputObj, dt) {
  if (!race) return;
  race.fxTime += dt;

  if (freezeTimer != null) {
    freezeTimer += dt;
    if (freezeTimer >= 1.4 && summary == null) {
      summary = finishRace(cup, race);
      screen = 'results';
      audio.finish();
      setStatus('Results');
    }
    return;
  }

  if (race.phase === 'countdown') {
    const prev = race.countdown;
    race.countdown -= dt;
    for (const thr of [2.4, 1.6]) {
      if (prev > thr && race.countdown <= thr) audio.countBeep(false);
    }
    lastCountdown = race.countdown;
    updatePlayerPhysics(race, inputObj, dt);
    if (race.countdown <= 0.8) {
      race.phase = 'racing';
      race.banner = 'GO!';
      race.bannerTime = 0;
      audio.countBeep(true);
      audio.launch();
    }
    return;
  }

  updatePlayerPhysics(race, inputObj, dt);
  updateRivals(race, dt);
  updateStandings(race);
  race.bannerTime += dt;

  const topSpeed = (race.effective && race.effective.topSpeed) || 12000;
  audio.setEngine(race.player.speed / topSpeed, race.drift.active, race.slipstream.active);
  if (race.scrape && race.scrape !== lastScrape) {
    audio.scrape();
    lastScrape = race.scrape;
  }
  if (race.slipstream.active && !prevSlipActive) audio.nitroBurst();
  prevSlipActive = race.slipstream.active;
  if (race.drift.popup && race.drift.popup !== prevDriftPopup) audio.driftBank();
  prevDriftPopup = race.drift.popup;

  setStatus(`Racing — lap ${race.player.lap} of ${race.totalLaps}, position ${race.playerPosition}`);

  if (race.player.finished && summary == null) {
    freezeTimer = 0;
  }
}

function renderRaceScreen() {
  renderRace(ctx, race, W, H);
  drawHud(ctx, race, W, H);
}

function renderResultsScreen(dt) {
  race.fxTime += dt;
  renderRace(ctx, race, W, H);
  drawResults(ctx, race, cup, summary, W, H);
}

function renderShot(dt) {
  if (race) race.fxTime += dt;
  if (screen === 'garage') {
    drawGarage(ctx, cup, { hoverId: null }, W, H);
  } else if (screen === 'results') {
    renderRace(ctx, race, W, H);
    drawResults(ctx, race, cup, summary, W, H);
  } else {
    renderRaceScreen();
  }
  shotFrames += 1;
  if (shotFrames >= 3) window.__shotReady = true;
}

function finishTest(finished) {
  testDone = true;
  window.__testResult = {
    finished,
    position: summary ? summary.playerPosition : race.playerPosition,
    raceTime: race.time,
    simSeconds: simTime,
    errors,
    bestLap: race.player.bestLap,
    lapTimes: [...race.player.lapTimes],
  };
}

function runAutotestFrame() {
  if (!testDone) {
    for (let i = 0; i < 16; i++) {
      stepRace(autopilotInput(race), 1 / 60);
      simTime += 1 / 60;
      if (summary != null) {
        finishTest(true);
        break;
      }
      if (simTime > 480) {
        finishTest(false);
        break;
      }
    }
  }
  if (screen === 'results') {
    renderRace(ctx, race, W, H);
    drawResults(ctx, race, cup, summary, W, H);
  } else {
    renderRaceScreen();
  }
}

let lastNow = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastNow == null ? 0 : Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
  lastNow = now;
  // Hidden tab: hold the simulation instead of lurching on return. Shot and
  // autotest modes keep running so headless captures never stall.
  if (document.hidden && !shotMode && !autotestMode) return;

  if (shotMode) {
    renderShot(dt);
    return;
  }
  if (autotestMode) {
    runAutotestFrame();
    return;
  }

  if (input.consumeMute()) audio.toggleMute();

  if (screen === 'garage') {
    const hit = garageButtons(cup, W, H).find((b) => pointInRect(input.mouseX, input.mouseY, b));
    garageUi.hoverId = hit ? hit.id : null;
    if (input.consumeConfirm()) doStart();
    if (screen === 'garage') drawGarage(ctx, cup, garageUi, W, H);
    else renderRaceScreen();
  } else if (screen === 'race') {
    input.consumeConfirm();
    stepRace(input, dt);
    if (screen === 'race') renderRaceScreen();
    else renderResultsScreen(dt);
  } else if (screen === 'results') {
    if (input.consumeConfirm()) toGarage();
    if (screen === 'results') renderResultsScreen(dt);
    else drawGarage(ctx, cup, garageUi, W, H);
  }
}

// Mode setup.
if (shotMode) {
  const staged = applyShot(shot, seed);
  cup = staged.cup;
  race = staged.race;
  summary = staged.summary;
  screen = staged.screen;
  window.__shotReady = false;
  window.__race = race;
  window.__cup = cup;
  setStatus(screen === 'garage' ? 'Garage' : screen === 'results' ? 'Results' : 'Racing');
} else if (autotestMode) {
  cup.seed = seed;
  cup.selectedTrackId = 'coastal';
  window.__testResult = null;
  startRace();
} else {
  window.__cup = cup;
  setStatus('Garage');
}

requestAnimationFrame(frame);
