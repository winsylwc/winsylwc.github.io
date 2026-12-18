/* Don't Trust Anything! — tiny WebAudio synth (no external assets) */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});

  let ctx = null, master = null, musicGain = null;
  let enabled = true;
  let musicOn = false, musicTimer = null, nextStepTime = 0, stepIndex = 0;

  function ensure() {
    if (ctx) return true;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.85 : 0;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.55;
      musicGain.connect(master);
      return true;
    } catch (e) { ctx = null; return false; }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (musicOn && !musicTimer) startScheduler();
  }

  function setEnabled(on) {
    enabled = !!on;
    if (master && ctx) master.gain.setTargetAtTime(enabled ? 0.85 : 0, ctx.currentTime, 0.02);
  }

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function tone(o) {
    if (!ctx || !enabled) return;
    const t0 = (o.when || ctx.currentTime) + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    const vol = o.vol == null ? 0.15 : o.vol;
    const atk = o.attack == null ? 0.008 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(o.bus || master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.03);
  }

  function noise(o) {
    if (!ctx || !enabled) return;
    const t0 = (o.when || ctx.currentTime) + (o.delay || 0);
    const dur = o.dur || 0.15;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = o.type || 'lowpass';
    filt.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.to) filt.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.12 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0);
  }

  const SFX = {
    click() { tone({ freq: 660, to: 880, dur: 0.07, type: 'triangle', vol: 0.08 }); },
    select() { tone({ freq: 520, to: 780, dur: 0.09, type: 'sine', vol: 0.1 }); },
    jump() { tone({ freq: 360, to: 720, dur: 0.15, type: 'sine', vol: 0.16 }); },
    land() { tone({ freq: 150, to: 85, dur: 0.09, type: 'sine', vol: 0.12 }); noise({ dur: 0.06, vol: 0.04, freq: 500 }); },
    coin() {
      tone({ freq: 988, dur: 0.09, type: 'triangle', vol: 0.13 });
      tone({ freq: 1319, dur: 0.16, type: 'triangle', vol: 0.13, delay: 0.07 });
    },
    death() {
      tone({ freq: 460, to: 110, dur: 0.48, type: 'sawtooth', vol: 0.11 });
      tone({ freq: 300, to: 80, dur: 0.5, type: 'square', vol: 0.05, delay: 0.03 });
      noise({ dur: 0.22, vol: 0.1, freq: 900, to: 200 });
    },
    spike() {
      noise({ dur: 0.1, vol: 0.14, freq: 3000, to: 900, type: 'highpass' });
      tone({ freq: 190, to: 70, dur: 0.16, type: 'square', vol: 0.1 });
    },
    collapse() {
      noise({ dur: 0.42, vol: 0.15, freq: 500, to: 90 });
      tone({ freq: 95, to: 45, dur: 0.42, type: 'triangle', vol: 0.15 });
    },
    crumble() {
      noise({ dur: 0.18, vol: 0.12, freq: 900, to: 200 });
      tone({ freq: 160, to: 70, dur: 0.15, type: 'triangle', vol: 0.1 });
    },
    giftDouble() {
      [72, 76, 79, 84].forEach((n, i) => tone({ freq: midi(n), dur: 0.2, type: 'triangle', vol: 0.13, delay: i * 0.075 }));
    },
    giftHalve() {
      [72, 69, 65, 60].forEach((n, i) => tone({ freq: midi(n), dur: 0.22, type: 'sine', vol: 0.13, delay: i * 0.085 }));
    },
    flag() {
      tone({ freq: 300, to: 1100, dur: 0.32, type: 'sawtooth', vol: 0.06 });
      noise({ dur: 0.28, vol: 0.1, freq: 700, to: 2600, type: 'bandpass' });
      [0, 0.12, 0.24].forEach((d, i) => tone({ freq: 180 + i * 30, to: 110, dur: 0.06, type: 'sine', vol: 0.12, delay: d }));
    },
    whoosh() { noise({ dur: 0.25, vol: 0.1, freq: 500, to: 2200, type: 'bandpass' }); },
    invert() {
      tone({ freq: 520, to: 260, dur: 0.16, type: 'triangle', vol: 0.12 });
      tone({ freq: 260, to: 520, dur: 0.18, type: 'triangle', vol: 0.12, delay: 0.16 });
    },
    flip() {
      tone({ freq: 440, to: 180, dur: 0.3, type: 'sine', vol: 0.13 });
      tone({ freq: 180, to: 520, dur: 0.35, type: 'sine', vol: 0.13, delay: 0.3 });
    },
    restore() { tone({ freq: 700, to: 980, dur: 0.12, type: 'sine', vol: 0.07 }); },
    complete() {
      const seq = [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.52], [84, 0.64]];
      seq.forEach(([n, d]) => tone({ freq: midi(n), dur: 0.34, type: 'triangle', vol: 0.15, delay: d }));
      [60, 64, 67, 72].forEach(n => tone({ freq: midi(n), dur: 0.9, type: 'sine', vol: 0.07, delay: 0.64 }));
    },
    retry() { tone({ freq: 420, to: 760, dur: 0.14, type: 'triangle', vol: 0.1 }); }
  };

  function playSfx(name) {
    if (!enabled) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const fn = SFX[name];
    if (fn) { try { fn(); } catch (e) { /* ignore */ } }
  }

  // ---- Looping background tune (soft toy-piano / marimba vibe) ----
  const STEP_DUR = 0.21;
  const BARS = [
    { bass: 48, chord: [60, 64, 67] }, // C
    { bass: 45, chord: [57, 60, 64] }, // Am
    { bass: 41, chord: [53, 57, 60] }, // F
    { bass: 43, chord: [55, 59, 62] }  // G
  ];
  const MELODY = [
    72, 0, 76, 0, 79, 0, 76, 0,
    74, 0, 72, 0, 69, 0, 0, 0,
    72, 0, 76, 0, 81, 0, 79, 0,
    76, 0, 74, 0, 72, 0, 0, 0
  ];

  function scheduleStep(step, when) {
    const bar = Math.floor(step / 8) % 4;
    const s = step % 8;
    const b = BARS[bar];
    if (s === 0 || s === 4) {
      tone({ freq: midi(b.bass), dur: 0.42, type: 'triangle', vol: 0.085, when, bus: musicGain, attack: 0.02 });
    }
    const arp = [0, 1, 2, 1, 0, 2, 1, 2][s];
    tone({ freq: midi(b.chord[arp]), dur: 0.24, type: 'sine', vol: 0.032, when, bus: musicGain, attack: 0.015 });
    if (s === 2 || s === 6) {
      const c = b.chord[s === 2 ? 0 : 2];
      tone({ freq: midi(c), dur: 0.5, type: 'sine', vol: 0.022, when, bus: musicGain, attack: 0.03 });
    }
    const m = MELODY[step % MELODY.length];
    if (m) tone({ freq: midi(m), dur: 0.28, type: 'triangle', vol: 0.05, when, bus: musicGain, attack: 0.012 });
  }

  function startScheduler() {
    if (!ctx || musicTimer) return;
    nextStepTime = ctx.currentTime + 0.08;
    musicTimer = setInterval(() => {
      if (!ctx || !musicOn) return;
      while (nextStepTime < ctx.currentTime + 0.35) {
        if (enabled) scheduleStep(stepIndex, nextStepTime);
        stepIndex = (stepIndex + 1) % 32;
        nextStepTime += STEP_DUR;
      }
    }, 110);
  }

  function startMusic() {
    musicOn = true;
    if (!ensure()) return;
    if (ctx.state === 'suspended') { /* wait for gesture */ }
    startScheduler();
  }
  function stopMusic() {
    musicOn = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }
  function setMusicMode(mode) {
    // mode: 'menu' | 'game' | 'off' — subtle volume differences
    if (!musicGain || !ctx) return;
    const v = mode === 'game' ? 0.42 : 0.55;
    musicGain.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  }

  DTA.Audio = { unlock, setEnabled, isEnabled: () => enabled, playSfx, startMusic, stopMusic, setMusicMode };
})(typeof window !== 'undefined' ? window : globalThis);
