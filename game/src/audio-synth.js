// audio-synth.js — all sound is synthesized with WebAudio. No audio files.
//
// createAudio() returns { resume, setEngine, countBeep, launch, nitroBurst,
// scrape, driftBank, finish, click, deny, toggleMute }.
// The AudioContext is created lazily on resume() (first key/click), and every
// method is a guarded no-op until then. Volumes stay modest throughout.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineSub = null;
  let engineGain = null;
  let engineFilter = null;
  let driftGain = null;
  let muted = false;

  function makeNoiseBuffer() {
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function buildEngine() {
    // Engine voice: sawtooth fundamental + square sub-oscillator through a
    // lowpass whose cutoff opens with speed (and wider under nitro).
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 500;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineSub = ctx.createOscillator();
    engineSub.type = 'square';
    engineSub.frequency.value = 30;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    engineOsc.connect(engineFilter);
    engineSub.connect(subGain);
    subGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineSub.start();

    // Drift voice: looping filtered noise, gain driven by setEngine.
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer();
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.8;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    noise.connect(band);
    band.connect(driftGain);
    driftGain.connect(master);
    noise.start();
  }

  function tone(freq, dur, type, gain, delay = 0, slideTo = null) {
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* audio is best-effort */ }
  }

  function noiseBurst(dur, gain, freq, type = 'highpass', delay = 0) {
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer();
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (e) { /* audio is best-effort */ }
  }

  return {
    resume() {
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = muted ? 0 : 0.9;
          // A gentle compressor keeps engine + effects from clipping when
          // several voices stack up (nitro burst over a scrape, etc.).
          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.value = -18;
          compressor.ratio.value = 6;
          master.connect(compressor);
          compressor.connect(ctx.destination);
          buildEngine();
        }
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { /* audio is best-effort */ }
    },

    setEngine(speedRatio, drifting, nitroActive) {
      if (!ctx || !engineOsc) return;
      try {
        const t = ctx.currentTime;
        const ratio = Math.max(0, Math.min(1.2, speedRatio || 0));
        const freq = 60 + ratio * 220;
        engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
        engineSub.frequency.setTargetAtTime(freq / 2, t, 0.06);
        engineGain.gain.setTargetAtTime(0.035 + ratio * 0.05, t, 0.08);
        engineFilter.frequency.setTargetAtTime(
          400 + ratio * 1100 + (nitroActive ? 700 : 0), t, 0.08);
        driftGain.gain.setTargetAtTime(drifting ? 0.07 : 0, t, 0.05);
      } catch (e) { /* audio is best-effort */ }
    },

    countBeep(final) {
      if (final) tone(880, 0.35, 'square', 0.12);
      else tone(440, 0.14, 'square', 0.1);
    },

    launch() {
      tone(180, 0.4, 'sawtooth', 0.1, 0, 620);
      noiseBurst(0.25, 0.05, 1200);
    },

    nitroBurst() {
      noiseBurst(0.5, 0.12, 600, 'bandpass');
      tone(300, 0.45, 'sawtooth', 0.06, 0, 900);
    },

    scrape() {
      noiseBurst(0.18, 0.14, 2500);
    },

    driftBank() {
      tone(660, 0.12, 'triangle', 0.12);
      tone(990, 0.2, 'triangle', 0.12, 0.09);
    },

    finish() {
      tone(523, 0.16, 'triangle', 0.14);
      tone(659, 0.16, 'triangle', 0.14, 0.14);
      tone(784, 0.16, 'triangle', 0.14, 0.28);
      tone(1047, 0.4, 'triangle', 0.16, 0.42);
    },

    click() {
      tone(720, 0.06, 'square', 0.08);
    },

    deny() {
      tone(150, 0.16, 'square', 0.1);
    },

    toggleMute() {
      muted = !muted;
      if (master) {
        try {
          master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
        } catch (e) { /* audio is best-effort */ }
      }
      return muted;
    },
  };
}
