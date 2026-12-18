/* Don't Trust Anything! — platformer engine, trap logic and canvas renderer */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const U = DTA.Util, C = DTA.Config, PHYS = C.PHYS, W = C.SCREEN_W, H = C.SCREEN_H;
  const I18n = DTA.I18n;
  const GY = C.GROUND_Y;

  const G = {
    canvas: null, ctx: null, dpr: 1, callbacks: {}, active: false, running: false,
    raf: 0, lastTs: 0,
    env: null, level: null, profile: null, look: null,
    envId: 'grassland', clears: 0, seed: 1, levelDeaths: 0, attempt: 1,
    state: 'idle', stateTime: 0, time: 0, levelTime: 0,
    camX: 0, shake: 0, shakeT: 0,
    coins: 0, coinsCollected: 0,
    player: null,
    hazards: [], minions: [], particles: [], floatTexts: [],
    controlInvert: 0, screenFlip: 0, flipWasActive: false, invertWasActive: false,
    flagNote: '', flagNoteT: 0,
    deathCause: '', deathInfo: null,
    keys: { left: false, right: false, jump: false, down: false },
    confettiDone: false,
    result: null,
    _hud: {}
  };

  // ===========================================================================
  // Setup / lifecycle
  // ===========================================================================
  function init(canvas, callbacks) {
    G.canvas = canvas;
    G.ctx = canvas.getContext('2d');
    G.callbacks = callbacks || {};
    resizeCanvas();
    global.addEventListener('resize', resizeCanvas);
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);
    global.addEventListener('blur', () => {
      clearKeys();
      if (G.active && G.state === 'playing') pause();
    });
  }

  function resizeCanvas() {
    if (!G.canvas) return;
    G.dpr = Math.min(global.devicePixelRatio || 1, 2);
    G.canvas.width = Math.round(W * G.dpr);
    G.canvas.height = Math.round(H * G.dpr);
  }

  function loadLevel(opts) {
    G.active = true;
    G.profile = opts.profile;
    G.envId = opts.envId;
    G.clears = opts.clears | 0;
    G.seed = (opts.seed >>> 0) || ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    G.levelDeaths = opts.levelDeaths || 0;
    G.attempt = 1;
    resetAttempt();
    G.state = 'intro';
    G.stateTime = 0;
    G.time = 0;
    clearKeys();
    startLoop();
    emitState('intro', introPayload());
    emitHud();
  }

  function introPayload() {
    const lvl = G.level;
    return {
      envId: G.envId, envName: G.env.name, levelNumber: G.clears + 1, clears: G.clears,
      length: lvl.length, tier: lvl.tier, tierName: lvl.tierName,
      densityPct: Math.round(lvl.density * 100), trapCount: lvl.trapCount, maxTraps: lvl.maxTraps,
      routes: lvl.validation.routeCount, flagMode: lvl.flag.mode, seed: G.seed
    };
  }

  function resetAttempt() {
    const lvl = DTA.Generator.generateLevel({ seed: G.seed, envId: G.envId, clears: G.clears });
    G.level = lvl;
    G.env = C.ENVS.find(e => e.id === G.envId) || C.ENVS[0];
    G.look = DTA.Character.resolveLook(G.profile || {});
    // runtime platform state
    lvl.mid.concat(lvl.high).forEach(p => {
      p.curX = p.baseX;
      p.curY = p.baseY != null ? p.baseY : p.y;
      p.rt = { state: 'solid', timer: 0, fallY: 0, fallVy: 0, rot: 0, alpha: 1, shakeX: 0, dir: 1 };
    });
    // flag runtime
    const f = lvl.flag;
    f.x = f.baseX; f.state = 'idle'; f.runT = 0; f.hop = 0; f.triggered = false;
    f.initTargetX = f.targetX;
    // coin runtime
    lvl.coins.forEach(c => { c.taken = false; c.shifted = false; c.pop = 0; });
    lvl.gifts.forEach(g => { g.taken = false; g.pop = 0; });
    lvl.spikes.forEach(s => { s.triggered = false; s.t = 0; s.active = false; });
    lvl.enemies.forEach(e => { e.x = e.baseX; e.y = e.surfaceY; e.state = 'idle'; e.vy = 0; e.vx = 0; e.triggered = false; e.cooldown = 0; e.squash = 0; });
    lvl.swarms.forEach(s => { s.triggered = false; s.spawned = 0; s.spawnTimer = 0; s.duration = 0; });
    lvl.triggers.forEach(t => { t.triggered = false; t.delay = 0; t.spawned = false; t.warnX = 0; t.warnY = 0; });
    lvl.grounds.forEach(b => { b.disabled = false; b.crumble = -1; b.shakeT = 0; });

    G.hazards = []; G.minions = []; G.particles = []; G.floatTexts = [];
    G.coins = 0; G.coinsCollected = 0;
    G.controlInvert = 0; G.screenFlip = 0; G.flipWasActive = false; G.invertWasActive = false;
    G.flagNote = ''; G.flagNoteT = 0;
    G.levelTime = 0; G.stateTime = 0; G.shake = 0; G.shakeT = 0;
    G.deathCause = ''; G.deathInfo = null; G.result = null; G.confettiDone = false;
    G.player = {
      x: lvl.startX, y: GY, vx: 0, vy: 0, facing: 1, w: PHYS.playerW, h: PHYS.playerH,
      onGround: true, ground: null, coyote: 0, jumpBuffer: 0, jumping: false,
      squash: 0, dead: false, deathT: 0, rot: 0, rotV: 0, wasGround: true
    };
    G.camX = 0;
  }

  function startLoop() {
    if (G.running) return;
    G.running = true;
    G.lastTs = 0;
    G.raf = global.requestAnimationFrame(loop);
  }
  function stop() {
    G.active = false; G.running = false; G.state = 'idle';
    if (G.raf) { global.cancelAnimationFrame(G.raf); G.raf = 0; }
    clearKeys();
  }

  function loop(ts) {
    if (!G.running) return;
    G.raf = global.requestAnimationFrame(loop);
    if (!G.lastTs) G.lastTs = ts;
    let dt = (ts - G.lastTs) / 1000;
    G.lastTs = ts;
    if (dt > 0.045) dt = 0.045;
    if (dt < 0) dt = 0;
    update(dt);
    render();
  }

  // ===========================================================================
  // Input
  // ===========================================================================
  const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
  const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
  const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
  const HANDLED = LEFT_KEYS.concat(RIGHT_KEYS, JUMP_KEYS, ['KeyR', 'Escape', 'KeyP', 'Enter']);

  function onKeyDown(e) {
    if (!G.active) return;
    const code = e.code;
    if (HANDLED.indexOf(code) !== -1) e.preventDefault();
    if (e.repeat) return;
    if (LEFT_KEYS.indexOf(code) !== -1) G.keys.left = true;
    else if (RIGHT_KEYS.indexOf(code) !== -1) G.keys.right = true;
    else if (JUMP_KEYS.indexOf(code) !== -1) {
      G.keys.jump = true;
      if (G.state === 'playing') G.player.jumpBuffer = PHYS.jumpBuffer;
    } else if (code === 'KeyR') {
      if (G.state === 'playing') emitAction('restartRequested');
      else if (G.state === 'dead') emitAction('retryRequested');
      else if (G.state === 'paused') emitAction('restartRequested');
    } else if (code === 'Escape' || code === 'KeyP') {
      if (G.state === 'playing') pause();
      else if (G.state === 'paused') resume();
      else if (G.state === 'dead') emitAction('retryRequested');
    }
  }
  function onKeyUp(e) {
    if (!G.active) return;
    const code = e.code;
    if (LEFT_KEYS.indexOf(code) !== -1) G.keys.left = false;
    else if (RIGHT_KEYS.indexOf(code) !== -1) G.keys.right = false;
    else if (JUMP_KEYS.indexOf(code) !== -1) G.keys.jump = false;
  }
  function clearKeys() { G.keys.left = false; G.keys.right = false; G.keys.jump = false; G.keys.down = false; }
  function setVirtualKey(name, down) {
    if (!G.active) return;
    if (name === 'left') G.keys.left = !!down;
    else if (name === 'right') G.keys.right = !!down;
    else if (name === 'jump' || name === 'up') {
      if (down && !G.keys.jump && G.state === 'playing') G.player.jumpBuffer = PHYS.jumpBuffer;
      G.keys.jump = !!down;
    } else if (name === 'down') G.keys.down = !!down;
  }

  function emitState(state, payload) {
    G.state = state; G.stateTime = 0;
    if (G.callbacks.onState) G.callbacks.onState(state, payload || {});
  }
  function emitAction(action) { if (G.callbacks.onAction) G.callbacks.onAction(action); }
  function emitDirty() { if (G.callbacks.onDirty) G.callbacks.onDirty(); }
  function emitToast(text, kind, duration) { if (G.callbacks.onToast) G.callbacks.onToast({ text, kind: kind || 'info', duration: duration || 2.6 }); }

  function beginPlay() {
    if (G.state !== 'intro') return;
    G.time = 0; G.levelTime = 0; clearKeys();
    G.player.jumpBuffer = 0;
    emitState('playing', { retry: false });
  }
  function retry(opts) {
    opts = opts || {};
    if (opts.countDeath) {
      G.levelDeaths++;
      if (G.profile) G.profile.totalDeaths = (G.profile.totalDeaths || 0) + 1;
      emitDirty();
    }
    resetAttempt();
    G.attempt++;
    clearKeys();
    emitState('playing', { retry: true });
    DTA.Audio.playSfx('retry');
  }
  function pause() {
    if (G.state !== 'playing') return;
    clearKeys();
    emitState('paused', {});
  }
  function resume() {
    if (G.state !== 'paused') return;
    clearKeys();
    G.lastTs = 0;
    emitState('playing', { resumed: true });
  }

  // ===========================================================================
  // Helpers
  // ===========================================================================
  function platX(p) { return p.mover ? p.curX : p.x; }
  function platY(p) { return p.vAmp ? p.curY : p.y; }
  function platActive(p) { return p.rt && (p.rt.state === 'solid' || p.rt.state === 'shaking'); }
  function finishNowX() {
    const f = G.level.flag;
    if (f.mode === 'none' || f.state === 'idle') return f.baseX;
    return f.targetX;
  }
  function playerCenter() { return { x: G.player.x, y: G.player.y - 28 }; }
  function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function playerHurtBox() {
    const p = G.player;
    if (G.keys.down && p.onGround) return { x: p.x - 12, y: p.y - 18, w: 24, h: 15 };   // ducking
    return { x: p.x - 12, y: p.y - 40, w: 24, h: 37 };
  }

  // ===========================================================================
  // Particles / float texts
  // ===========================================================================
  function addParticle(o) {
    G.particles.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 0.6, max: 0.6, size: 5, color: '#FFFFFF',
      shape: 'circle', rot: 0, rotV: 0, drag: 0, floorY: null
    }, o));
    if (G.particles.length > 420) G.particles.splice(0, G.particles.length - 420);
  }
  function burst(x, y, n, colors, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || Math.PI * 2) : Math.random() * Math.PI * 2;
      const sp = (opts.speed || 180) * (0.45 + Math.random() * 0.8);
      const life = (opts.life || 0.6) * (0.7 + Math.random() * 0.6);
      addParticle({
        x: x + (Math.random() - 0.5) * (opts.jitter || 8), y: y + (Math.random() - 0.5) * (opts.jitter || 8),
        vx: Math.cos(a) * sp + (opts.vx || 0), vy: Math.sin(a) * sp + (opts.vy || 0),
        g: opts.g != null ? opts.g : 700, life, max: life,
        size: (opts.size || 5) * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: opts.shape || (Math.random() < 0.4 ? 'star' : 'circle'),
        rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 8, drag: opts.drag || 0
      });
    }
  }
  function dust(x, y, color, n) {
    for (let i = 0; i < (n || 4); i++) {
      addParticle({
        x: x + (Math.random() - 0.5) * 18, y: y - Math.random() * 4, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 50,
        g: 60, life: 0.38 + Math.random() * 0.2, max: 0.55, size: 4 + Math.random() * 4, color: color || 'rgba(255,255,255,0.85)', shape: 'circle', drag: 1.5
      });
    }
  }
  function floatText(x, y, text, color, size) {
    G.floatTexts.push({ x, y, text, color: color || '#FFFFFF', size: size || 24, life: 1.25, max: 1.25, vy: -46 });
    if (G.floatTexts.length > 24) G.floatTexts.shift();
  }

  // ===========================================================================
  // Update
  // ===========================================================================
  function update(dt) {
    if (!G.active) return;
    const st = G.state;
    if (st === 'paused' || st === 'dead' || st === 'idle') return;
    G.stateTime += dt;
    if (st === 'intro' || st === 'complete') {
      G.time += dt;
      updateParticles(dt);
      updateFloatTexts(dt);
      if (st === 'complete' && !G.confettiDone && G.stateTime > 0.15) { spawnConfetti(); G.confettiDone = true; }
      if (st === 'complete') G.shake = Math.max(0, G.shake - dt * 30);
      emitHud();
      return;
    }
    if (st === 'dying') {
      G.time += dt;
      G.player.deathT += dt;
      G.player.vy += PHYS.gravity * 0.55 * dt;
      G.player.x += G.player.vx * dt;
      G.player.y += G.player.vy * dt;
      G.player.rot += G.player.rotV * dt;
      G.shake = Math.max(0, G.shake - dt * 28);
      updateParticles(dt);
      updateFloatTexts(dt);
      emitHud();
      if (G.player.deathT >= 0.74) {
        emitState('dead', G.deathInfo || {});
      }
      return;
    }
    if (st !== 'playing') return;

    G.time += dt;
    G.levelTime += dt;
    G.shake = Math.max(0, G.shake - dt * 34);

    // --- effect timers
    if (G.controlInvert > 0) {
      G.controlInvert -= dt; G.invertWasActive = true;
      if (G.controlInvert <= 0) { G.controlInvert = 0; G.invertWasActive = false; floatText(G.player.x, G.player.y - 100, I18n.t('float.dirRestore'), '#8FE3D0', 20); DTA.Audio.playSfx('restore'); }
    }
    if (G.screenFlip > 0) {
      G.screenFlip -= dt; G.flipWasActive = true;
      if (G.screenFlip <= 0) { G.screenFlip = 0; G.flipWasActive = false; floatText(G.player.x, G.player.y - 100, I18n.t('float.screenRestore'), '#C4A1FF', 20); DTA.Audio.playSfx('restore'); }
    }

    updateMovers(dt);
    updateCollapsing(dt);
    updatePlayer(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }

    updateFakeGrounds(dt);
    updateSpikes(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }
    updateEnemies(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }
    updateSwarms(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }
    updateCoinsGifts(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }
    updateTriggers(dt);
    updateHazards(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }
    updateFlag(dt);
    if (G.state !== 'playing') { updateParticles(dt); updateFloatTexts(dt); emitHud(); return; }

    updateParticles(dt);
    updateFloatTexts(dt);
    updateCamera(dt);
    emitHud();
  }

  function updateCamera(dt) {
    const maxCam = Math.max(0, G.level.endRight - W + 40);
    const target = U.clamp(G.player.x - 430, 0, maxCam);
    G.camX += (target - G.camX) * (1 - Math.exp(-9 * dt));
  }

  function updateMovers(dt) {
    const p = G.player;
    for (const lane of [G.level.mid, G.level.high]) {
      for (const pl of lane) {
        if (!pl.mover) continue;
        const prev = pl.curX, prevY = pl.curY;
        pl.curX = pl.baseX + Math.sin(G.time * pl.speed + pl.phase) * pl.amp;
        pl.curY = (pl.baseY != null ? pl.baseY : pl.y) + (pl.vAmp ? Math.sin(G.time * pl.vSpeed + pl.phase) * pl.vAmp : 0);
        const dx = pl.curX - prev, dy = pl.curY - prevY;
        if (p.onGround && p.ground === pl) { p.x += dx; p.y += dy; }
      }
    }
  }

  function updateCollapsing(dt) {
    const p = G.player;
    for (const lane of [G.level.mid, G.level.high]) {
      for (const pl of lane) {
        if (!pl.collapse) continue;
        const rt = pl.rt;
        if (rt.state === 'shaking') {
          rt.timer -= dt;
          rt.shakeX = Math.sin(G.time * 62 + pl.phase) * 2.6;
          if (rt.timer <= 0) {
            rt.state = 'falling'; rt.fallVy = 20; rt.fallY = 0; rt.rot = 0; rt.dir = (pl.phase > Math.PI ? 1 : -1);
            rt.shakeX = 0;
            if (p.ground === pl) { p.ground = null; p.onGround = false; }
            DTA.Audio.playSfx('collapse');
            G.shake = Math.max(G.shake, 7);
            const cx = platX(pl) + pl.w / 2;
            burst(cx, pl.y + 10, 10, ['#FFFFFF', '#E8DDF5', DTA.Envs.STYLE[G.envId].body[1]], { speed: 170, size: 6, life: 0.7, g: 900, shape: 'rect', vy: -80 });
          }
        } else if (rt.state === 'falling') {
          rt.fallVy += 2100 * dt; rt.fallY += rt.fallVy * dt; rt.rot += dt * 2.0 * rt.dir; rt.alpha = Math.max(0, 1 - rt.fallY / 330);
          if (rt.fallY > 330) { rt.state = 'gone'; rt.alpha = 0; }
        }
      }
    }
  }

  function updatePlayer(dt) {
    const p = G.player;
    const lvl = G.level;
    const halfW = p.w / 2, h = p.h;
    p.squash = U.approach(p.squash, 0, dt * 6.5);

    // --- horizontal input
    let dir = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
    if (G.controlInvert > 0) dir = -dir;
    const targetVx = dir * PHYS.runSpeed;
    const accel = p.onGround ? (dir !== 0 ? PHYS.accel : PHYS.decel) : PHYS.airAccel;
    p.vx = U.approach(p.vx, targetVx, accel * dt);
    if (dir !== 0) p.facing = dir;

    // --- jump buffer & coyote
    if (p.jumpBuffer > 0) p.jumpBuffer -= dt;
    if (p.onGround) p.coyote = PHYS.coyote; else p.coyote -= dt;
    if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
      p.vy = -PHYS.jumpVel; p.onGround = false; p.ground = null; p.coyote = 0; p.jumpBuffer = 0; p.jumping = true;
      p.squash = -0.8;
      DTA.Audio.playSfx('jump');
      dust(p.x, p.y, 'rgba(255,255,255,0.85)', 4);
    }
    if (!G.keys.jump && p.vy < -PHYS.jumpVel * PHYS.jumpCut) p.vy = -PHYS.jumpVel * PHYS.jumpCut;

    // --- horizontal movement + solid ground walls
    p.x += p.vx * dt;
    p.x = U.clamp(p.x, 24, lvl.endRight - 24);
    for (const b of lvl.grounds) {
      if (b.fake && b.disabled) continue;
      if (p.y > b.y + 2 && p.y - h < b.y + b.h) {
        if (p.x + halfW > b.x && p.x - halfW < b.x + b.w) {
          if (p.vx > 0) { p.x = b.x - halfW; p.vx = 0; }
          else if (p.vx < 0) { p.x = b.x + b.w + halfW; p.vx = 0; }
          else {
            // pushed by wall when not moving: resolve to nearest side
            if (p.x < b.x + b.w / 2) p.x = b.x - halfW; else p.x = b.x + b.w + halfW;
          }
        }
      }
    }

    // --- vertical movement
    const prevY = p.y;
    p.vy += PHYS.gravity * (G.keys.down ? 1.75 : 1) * dt;
    if (p.vy > PHYS.maxFall) p.vy = PHYS.maxFall;
    p.y += p.vy * dt;
    p.wasGround = p.onGround;
    p.onGround = false; p.ground = null;

    // landing candidates: choose the highest surface crossed from above
    let bestY = Infinity, bestObj = null;
    if (p.vy >= 0) {
      for (const b of lvl.grounds) {
        if (b.fake && b.disabled) continue;
        if (p.x + halfW > b.x + 2 && p.x - halfW < b.x + b.w - 2) {
          if (prevY <= b.y + 1.5 && p.y >= b.y && b.y < bestY) { bestY = b.y; bestObj = b; }
        }
      }
      for (const lane of [lvl.mid, lvl.high]) {
        for (const pl of lane) {
          if (!platActive(pl)) continue;
          const px = platX(pl), py = platY(pl);
          if (p.x + halfW > px + 3 && p.x - halfW < px + pl.w - 3) {
            if (prevY <= py + 4 && p.y >= py && py < bestY) { bestY = py; bestObj = pl; }
          }
        }
      }
    }
    if (bestObj) {
      p.y = bestY; p.vy = 0; p.onGround = true; p.ground = bestObj; p.jumping = false;
      if (!p.wasGround) {
        const impact = Math.abs(p.vy);
        p.squash = 0.9;
        dust(p.x, p.y, 'rgba(255,255,255,0.8)', 3);
        DTA.Audio.playSfx('land');
      }
    } else if (p.vy < 0) {
      // ceiling bump against solid ground blocks
      for (const b of lvl.grounds) {
        if (b.fake && b.disabled) continue;
        if (p.x + halfW > b.x + 2 && p.x - halfW < b.x + b.w - 2) {
          if (prevY - h >= b.y + b.h - 2 && p.y - h < b.y + b.h) {
            p.y = b.y + b.h + h; p.vy = 0; break;
          }
        }
      }
    }

    // landing interactions
    if (p.onGround && p.ground) {
      const g = p.ground;
      if (g.plaza !== undefined) {
        // ground block
        if (g.fake && !g.disabled && g.crumble < 0) {
          g.crumble = 0.26;
          DTA.Audio.playSfx('whoosh');
        }
      } else if (g.collapse) {
        if (g.rt.state === 'solid') {
          g.rt.state = 'shaking'; g.rt.timer = 0.66;
          floatText(platX(g) + g.w / 2, g.y - 22, I18n.t('float.crumble'), '#FFE27A', 20);
          DTA.Audio.playSfx('whoosh');
        }
      }
    }

    // fell into a pit — attribute it to a collapsing platform / fake ground when it was right here
    if (p.y > PHYS.fallDeathY) {
      let cause = 'fall';
      if (lvl.mid.concat(lvl.high).some(pl => pl.collapse && pl.rt && (pl.rt.state === 'falling' || pl.rt.state === 'gone') &&
        p.x > platX(pl) - 80 && p.x < platX(pl) + pl.w + 80)) cause = 'collapse';
      else if (lvl.grounds.some(b => b.fake && b.disabled && p.x > b.x - 60 && p.x < b.x + b.w + 60)) cause = 'fakeGround';
      die(cause); return;
    }
  }

  function updateFakeGrounds(dt) {
    const p = G.player;
    for (const b of G.level.grounds) {
      if (!b.fake || b.disabled || b.crumble < 0) continue;
      b.crumble -= dt;
      if (b.crumble <= 0) {
        b.disabled = true;
        DTA.Audio.playSfx('crumble');
        G.shake = Math.max(G.shake, 5);
        burst(b.x + b.w / 2, b.y + 16, 12, ['#FFFFFF', '#FFD9B0', DTA.Envs.STYLE[G.envId].body[1]], { speed: 190, size: 7, life: 0.7, g: 1000, shape: 'rect', vy: -100 });
        if (p.ground === b) { p.ground = null; p.onGround = false; }
      }
    }
  }

  function updateSpikes(dt) {
    const p = G.player;
    for (const s of G.level.spikes) {
      if (!s.triggered) {
        if (Math.abs(p.x - s.x) < 80 && Math.abs(p.y - GY) < 84) {
          s.triggered = true; s.t = 0; s.active = false;
          DTA.Audio.playSfx('spike');
        }
      } else {
        s.t += dt;
        if (s.t >= 0.14) s.active = true;
      }
      if (s.active) {
        const hb = { x: s.x - s.w / 2 + 2, y: s.y - s.h + 4, w: s.w - 4, h: s.h - 4 };
        if (rectsOverlap(playerHurtBox(), hb)) { die('spike'); return; }
      }
    }
  }

  function updateEnemies(dt) {
    const p = G.player;
    const hurt = playerHurtBox();
    for (const e of G.level.enemies) {
      if (e.state === 'idle') {
        e.x = e.baseX + Math.sin(G.time * 1.7 + e.phase) * e.patrol * 0.45;
        e.y = e.surfaceY;
        if (e.cooldown > 0) e.cooldown -= dt;
        if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 4);
        if (e.cooldown <= 0) {
          const dx = p.x - e.x, dy = p.y - e.y;
          // Platform enemies only ambush players who are on (or landing on) their platform;
          // a full jump on the ground far below should not trigger a dive-bomb.
          const reachY = e.surfaceY > GY - 40 ? 96 : 54;
          if (Math.abs(dx) < 128 && Math.abs(dy) < reachY) {
            // Quick low lunge: catches a player who just runs in, clears cleanly if you hop as it springs.
            e.state = 'jump'; e.vy = -380; e.vx = (dx >= 0 ? 1 : -1) * 60; e.triggered = true; e.cooldown = 0;
            DTA.Audio.playSfx('whoosh');
          }
        }
      } else if (e.state === 'jump') {
        e.vy += 2100 * dt;
        e.x = U.clamp(e.x + e.vx * dt, e.baseX - 130, e.baseX + 130);
        e.y += e.vy * dt;
        if (e.vy > 0 && e.y >= e.surfaceY) {
          e.y = e.surfaceY; e.vy = 0; e.vx = 0; e.state = 'idle'; e.cooldown = 0.95; e.squash = 0.9; e.triggered = false;
          dust(e.x, e.surfaceY, 'rgba(255,255,255,0.8)', 3);
        }
      }
      const eb = { x: e.x - 13, y: e.y - 32, w: 26, h: 30 };
      if (rectsOverlap(hurt, eb)) { die('enemyJump'); return; }
    }
  }

  function updateSwarms(dt) {
    const p = G.player;
    for (const sw of G.level.swarms) {
      if (!sw.triggered) {
        // The vent only wakes when the player is close; its critters stay around
        // the vent, so waiting just outside their range is always safe.
        if (Math.abs(p.x - sw.x) < 200 && Math.abs(p.y - GY) < 112) {
          sw.triggered = true; sw.spawned = 0; sw.spawnTimer = 0.04; sw.duration = 0;
          floatText(sw.x, GY - 96, I18n.t('float.swarm'), '#FFB25E', 22);
          DTA.Audio.playSfx('whoosh');
          G.shake = Math.max(G.shake, 4);
        }
      } else {
        sw.duration += dt;
        sw.spawnTimer -= dt;
        const toward = p.x < sw.x ? -1 : 1;
        while (sw.spawned < 6 && sw.spawnTimer <= 0) {
          sw.spawned++;
          sw.spawnTimer += 0.3;
          G.minions.push({
            x: sw.x + U.randInt(Math.random, -12, 12), y: GY - 28, home: sw.x,
            vx: toward * (55 + Math.random() * 55), vy: -560 - Math.random() * 120,
            life: 1.95, phase: Math.random() * 6.28, bounce: 0
          });
          burst(sw.x, GY - 10, 5, ['#FFE0A8', '#FFB25E', '#FFFFFF'], { speed: 130, size: 5, life: 0.45, g: 500 });
        }
      }
    }
    // minions
    const hurt = playerHurtBox();
    for (let i = G.minions.length - 1; i >= 0; i--) {
      const m = G.minions[i];
      m.vy += 2200 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      // critters never leave the vent's range: hop toward the player, bounce off an invisible fence
      if (m.x < m.home - 78 || m.x > m.home + 78) {
        m.x = U.clamp(m.x, m.home - 78, m.home + 78);
        m.vx = -Math.sign(m.vx || 1) * Math.abs(m.vx);
      }
      if (m.y >= GY && m.vy > 0) {
        // keep hopping so the swarm really blocks the way for a moment
        m.y = GY;
        m.vy = -Math.max(270, Math.abs(m.vy) * 0.58);
        const towardHome = m.x < m.home - 60 ? 1 : m.x > m.home + 60 ? -1 : (p.x < m.x ? -1 : 1);
        m.vx = towardHome * (50 + Math.random() * 45);
        m.bounce++;
      }
      m.life -= dt;
      if (m.life <= 0) { G.minions.splice(i, 1); continue; }
      if (m.life < 0.3) continue; // fade-out grace
      const mb = { x: m.x - 11, y: m.y - 27, w: 22, h: 25 };
      if (rectsOverlap(hurt, mb)) { die('enemySwarm'); return; }
    }
  }

  function updateCoinsGifts(dt) {
    const p = G.player;
    const pc = playerCenter();
    const lvl = G.level;
    for (const c of lvl.coins) {
      if (c.taken) continue;
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt);
      if (c.shifty && !c.shifted) {
        const dx = p.x - c.x, dy = pc.y - c.y;
        if (dx * dx + dy * dy < 108 * 108) {
          c.shifted = true;
          const ox = c.x, oy = c.y;
          c.x = c.altX; c.y = c.altY; c.pop = 0.36;
          burst(ox, oy, 8, ['#FFE27A', '#FFFFFF', '#9FEFFF'], { speed: 150, size: 5, life: 0.5 });
          burst(c.x, c.y, 8, ['#FFE27A', '#FFFFFF', '#9FEFFF'], { speed: 150, size: 5, life: 0.5 });
          floatText(ox, oy - 26, I18n.t('float.shift'), '#9FEFFF', 22);
          DTA.Audio.playSfx('whoosh');
        }
      }
      const dx = p.x - c.x, dy = pc.y - c.y;
      if (dx * dx + dy * dy < 38 * 38) {
        if (c.fake) { die('fakeCoin'); return; }
        c.taken = true; c.pop = 0;
        G.coins += C.COIN_VALUE; G.coinsCollected++;
        burst(c.x, c.y, 7, ['#FFE27A', '#FFF3B0', '#FFFFFF'], { speed: 130, size: 5, life: 0.5, g: 300, shape: 'star' });
        floatText(c.x, c.y - 22, '+' + C.COIN_VALUE, '#FFD34D', 22);
        DTA.Audio.playSfx('coin');
      }
    }
    for (const g of lvl.gifts) {
      if (g.taken) continue;
      const dx = p.x - g.x, dy = pc.y - g.y;
      if (dx * dx + dy * dy < 42 * 42) {
        g.taken = true;
        if (g.kind === 'double') {
          G.coins *= 2;
          floatText(g.x, g.y - 30, I18n.t('float.giftDouble'), '#FF7EB3', 26);
          burst(g.x, g.y, 18, ['#FF8FBB', '#FFE27A', '#9FE3D0', '#FFFFFF', '#C4A1FF'], { speed: 240, size: 7, life: 0.8, g: 650, shape: 'rect' });
          DTA.Audio.playSfx('giftDouble');
        } else {
          const before = G.coins;
          G.coins = Math.floor(G.coins / 2 / C.COIN_VALUE) * C.COIN_VALUE;
          floatText(g.x, g.y - 30, before > 0 ? I18n.t('float.giftHalve') : I18n.t('float.giftHalveZero'), '#9C8BC4', 24);
          burst(g.x, g.y, 12, ['#B8A6FF', '#8E7CC3', '#FFFFFF'], { speed: 150, size: 6, life: 0.7, g: 500 });
          DTA.Audio.playSfx('giftHalve');
        }
        G.shake = Math.max(G.shake, 3);
      }
    }
  }

  function updateTriggers(dt) {
    const p = G.player;
    const lvl = G.level;
    for (const t of lvl.triggers) {
      if (t.type === 'airBird') {
        if (!t.triggered) {
          if (p.x >= t.x && p.x < t.x + 90) {
            t.triggered = true; t.delay = 0.3; t.spawned = false;
            t.warnX = p.x + 520; t.warnY = p.y - 40;   // head height: ducks pass under it
            floatText(p.x, p.y - 96, I18n.t('float.birdWarn'), '#FFFFFF', 20);
          }
        } else if (!t.spawned) {
          t.delay -= dt;
          if (t.delay <= 0) {
            t.spawned = true;
            G.hazards.push({ kind: G.env.hazardKind, x: t.warnX, y: t.warnY, vx: -570, t: 0, life: 2.6 });
            DTA.Audio.playSfx('whoosh');
          }
        }
      } else if (t.type === 'controlInvert') {
        if (!t.triggered && Math.abs(p.x - t.x) < 46) {
          if (G.controlInvert <= 0) {
            t.triggered = true;
            G.controlInvert = 2.4 + G.level.tier * 0.08;
            floatText(p.x, p.y - 98, I18n.t('float.invert'), '#FF8FA3', 26);
            burst(p.x, p.y - 40, 10, ['#FF8FA3', '#FFE27A', '#FFFFFF'], { speed: 160, size: 6, life: 0.6 });
            DTA.Audio.playSfx('invert');
            G.shake = Math.max(G.shake, 4);
          }
        }
      } else if (t.type === 'screenFlip') {
        if (!t.triggered && Math.abs(p.x - t.x) < 50) {
          if (G.screenFlip <= 0) {
            t.triggered = true;
            G.screenFlip = 2.7 + G.level.tier * 0.08;
            floatText(p.x, p.y - 98, I18n.t('float.flip'), '#C4A1FF', 26);
            burst(p.x, p.y - 40, 12, ['#C4A1FF', '#9FEFFF', '#FFFFFF'], { speed: 180, size: 6, life: 0.6, shape: 'star' });
            DTA.Audio.playSfx('flip');
            G.shake = Math.max(G.shake, 7);
          }
        }
      }
    }
  }

  function updateHazards(dt) {
    const hurt = playerHurtBox();
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      h.x += h.vx * dt; h.t += dt; h.life -= dt;
      if (h.life <= 0 || h.x < G.camX - 120) { G.hazards.splice(i, 1); continue; }
      const hb = { x: h.x - 19, y: h.y - 13, w: 38, h: 26 };
      if (rectsOverlap(hurt, hb)) { die('airBird'); return; }
    }
  }

  function updateFlag(dt) {
    const p = G.player;
    const f = G.level.flag;
    if (f.mode !== 'none') {
      if (f.state === 'idle' && !f.triggered) {
        if (p.x >= f.baseX - 175 && p.x <= f.baseX + 45) {
          f.triggered = true; f.runT = 0;
          if (f.mode === 'runRight') {
            f.state = 'running'; f.runDur = 1.05;
            DTA.Audio.playSfx('flag');
            floatText(f.x, f.y - 116, I18n.t('float.flagRun'), '#FF7E9E', 28);
            dust(f.x, f.y, 'rgba(255,255,255,0.9)', 8);
            G.shake = Math.max(G.shake, 6);
            emitToast(I18n.t('toast.flagRun'), 'flag', 3.2);
          } else if (f.mode === 'backMid') {
            f.state = 'escaping'; f.runDur = 0.86;
            DTA.Audio.playSfx('flag');
            floatText(f.x, f.y - 116, I18n.t('float.flagBack'), '#FF7E9E', 28);
            G.shake = Math.max(G.shake, 8);
            emitToast(I18n.t('toast.flagBack'), 'back', 5.0);
          }
        }
      } else if (f.state === 'running') {
        f.runT += dt;
        const k = U.clamp(f.runT / f.runDur, 0, 1);
        const prevX = f.x;
        f.x = U.lerp(f.baseX, f.targetX, U.easeOutCubic(k));
        f.hop = Math.abs(Math.sin(f.runT * 16)) * 11;
        if (Math.random() < 0.5) dust(prevX, f.y, 'rgba(255,255,255,0.75)', 1);
        if (k >= 1) {
          f.state = 'done'; f.x = f.targetX; f.hop = 0;
          floatText(f.x, f.y - 112, I18n.t('float.flagTaunt'), '#FF7E9E', 24);
          burst(f.x, f.y - 50, 10, ['#FF7E9E', '#FFD36E', '#FFFFFF'], { speed: 150, size: 6, life: 0.6 });
        }
      } else if (f.state === 'escaping') {
        f.runT += dt;
        const k = U.clamp(f.runT / f.runDur, 0, 1);
        f.hop = Math.sin(k * Math.PI) * 22;
        if (Math.random() < 0.6) burst(f.baseX + (Math.random() - 0.5) * 30, f.y - 30 - k * 40, 1, ['#FF7E9E', '#FFD36E', '#FFFFFF'], { speed: 90, size: 6, life: 0.5 });
        if (k >= 1) {
          const ox = f.baseX, oy = f.y;
          f.state = 'done'; f.x = f.targetX; f.hop = 0;
          burst(ox, oy - 40, 16, ['#FF7E9E', '#FFD36E', '#FFFFFF', '#C4A1FF'], { speed: 230, size: 7, life: 0.8, shape: 'star' });
          burst(f.x, f.y - 40, 18, ['#FF7E9E', '#FFD36E', '#FFFFFF', '#C4A1FF'], { speed: 230, size: 7, life: 0.8, shape: 'star' });
          floatText(f.x, f.y - 114, I18n.t('float.flagHere'), '#FF7E9E', 26);
          G.shake = Math.max(G.shake, 7);
          DTA.Audio.playSfx('whoosh');
        }
      }
    }
    // finish check
    const canFinish = (f.mode === 'none') || f.state === 'done';
    if (canFinish) {
      const dx = Math.abs(p.x - f.x);
      const dy = p.y - GY;
      // Reach the flag on the ground, or slide down the pole from the lane right above it.
      if (dx < 46 && dy < 74 && dy > -132) completeLevel();
    }
  }

  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= Math.max(0, 1 - p.drag * dt); p.vy *= Math.max(0, 1 - p.drag * dt); }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.floorY != null && p.y > p.floorY) { p.y = p.floorY; p.vy *= -0.35; p.vx *= 0.7; }
      p.rot += p.rotV * dt;
      p.life -= dt;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
  }
  function updateFloatTexts(dt) {
    for (let i = G.floatTexts.length - 1; i >= 0; i--) {
      const f = G.floatTexts[i];
      f.y += f.vy * dt; f.vy *= Math.max(0, 1 - 1.2 * dt); f.life -= dt;
      if (f.life <= 0) G.floatTexts.splice(i, 1);
    }
  }

  function spawnConfetti() {
    const colors = ['#FF8FA3', '#FFB56B', '#FFE066', '#A8E6A1', '#7FE3E0', '#93C5FD', '#C4A1FF', '#FFFFFF'];
    for (let i = 0; i < 110; i++) {
      addParticle({
        x: G.camX + Math.random() * W, y: -20 - Math.random() * 260,
        vx: (Math.random() - 0.5) * 90, vy: 80 + Math.random() * 160, g: 180,
        life: 2.4 + Math.random() * 1.2, max: 3.4, size: 6 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)], shape: 'rect',
        rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 9, drag: 0.5
      });
    }
  }

  // ===========================================================================
  // Death / complete
  // ===========================================================================
  function die(cause) {
    if (G.state !== 'playing' || G.player.dead) return;
    const p = G.player;
    p.dead = true;
    G.deathCause = cause;
    G.levelDeaths++;
    if (G.profile) G.profile.totalDeaths = (G.profile.totalDeaths || 0) + 1;
    emitDirty();
    p.vy = -560; p.vx = -p.facing * 150; p.rot = 0; p.rotV = (Math.random() < 0.5 ? -1 : 1) * 6.5;
    G.shake = 12;
    const lost = G.coins;
    G.deathInfo = { cause, message: deathMessage(cause), tip: deathTip(cause), deaths: G.levelDeaths, lostCoins: lost, coins: 0 };
    G.coins = 0;
    const accent = G.env.accent || '#FF8FA3';
    burst(p.x, p.y - 30, 16, ['#FFFFFF', accent, '#FFE27A', '#FF8FA3'], { speed: 260, size: 7, life: 0.8, shape: 'star', g: 700 });
    burst(p.x, p.y - 26, 10, ['rgba(255,255,255,0.9)', '#E8DDF5'], { speed: 160, size: 9, life: 0.7, shape: 'circle', g: 300, drag: 2 });
    floatText(p.x, p.y - 96, I18n.t('float.dead'), '#FF7E9E', 28);
    DTA.Audio.playSfx(cause === 'spike' ? 'spike' : cause === 'collapse' ? 'collapse' : 'death');
    G.state = 'dying'; G.stateTime = 0;
    G.player.deathT = 0;
  }

  function deathMessage(cause) {
    const key = C.DEATH_MESSAGES[cause] ? 'death.' + cause : 'death.default';
    // Never name the sky hazard — the world cards must only describe scenery.
    return I18n.t(key);
  }
  function deathTip(cause) {
    return I18n.t('deathtip.' + cause, null, I18n.t('deathtip.default'));
  }

  function completeLevel() {
    if (G.state !== 'playing') return;
    const lvl = G.level;
    const rating = C.ratingForDeaths(G.levelDeaths);
    const nextClears = G.clears + 1;
    G.result = {
      rating, deaths: G.levelDeaths, coinsEarned: G.coins, time: G.levelTime,
      length: lvl.length, tier: lvl.tier, tierName: lvl.tierName,
      envId: G.envId, envName: G.env.name, levelNumber: G.clears + 1,
      attempts: G.attempt, densityPct: Math.round(lvl.density * 100), trapCount: lvl.trapCount,
      routes: lvl.validation.routeCount, flagMode: lvl.flag.mode,
      nextClears, nextTier: C.tierForClears(nextClears), nextTierName: C.TIERS[C.tierForClears(nextClears)].name,
      nextLength: C.levelLength(nextClears), seed: G.seed
    };
    G.shake = Math.max(G.shake, 5);
    burst(G.player.x, G.player.y - 40, 26, ['#FFE27A', '#FF8FA3', '#9FE3D0', '#C4A1FF', '#FFFFFF'], { speed: 300, size: 8, life: 1.1, shape: 'star', g: 500 });
    DTA.Audio.playSfx('complete');
    G.confettiDone = false;
    G.time = G.levelTime; // keep anim time continuous
    emitState('complete', G.result);
    emitHud();
  }

  // ===========================================================================
  // HUD
  // ===========================================================================
  function emitHud() {
    if (!G.callbacks.onHud || !G.level) return;
    const lvl = G.level, p = G.player, f = lvl.flag;
    const barMin = lvl.startX, barMax = lvl.endRight - 80;
    const dot = U.clamp((p.x - barMin) / (barMax - barMin), 0, 1);
    const marker = U.clamp((finishNowX() - barMin) / (barMax - barMin), 0, 1);
    let note = '';
    if (f.mode === 'backMid' && f.state !== 'idle') note = I18n.t('hud.flag.mid');
    else if (f.mode === 'runRight' && f.state === 'running') note = I18n.t('hud.flag.running');
    else if (f.mode === 'runRight' && f.state === 'done') note = I18n.t('hud.flag.done');
    const hud = G._hud;
    hud.coins = G.coins; hud.deaths = G.levelDeaths; hud.time = G.levelTime;
    hud.dot = dot; hud.marker = marker; hud.distance = U.clamp(Math.round(p.x / C.PX_PER_M), 0, lvl.length);
    hud.length = lvl.length; hud.flip = G.screenFlip; hud.invert = G.controlInvert;
    hud.flagNote = note; hud.state = G.state; hud.attempt = G.attempt;
    G.callbacks.onHud(hud);
  }

  // ===========================================================================
  // Render
  // ===========================================================================
  function render() {
    if (!G.ctx || !G.level) return;
    const ctx = G.ctx, lvl = G.level, env = G.env, t = G.time;
    const dpr = G.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // shake offsets
    let shx = 0, shy = 0;
    if (G.shake > 0.2) {
      shx = (Math.random() - 0.5) * G.shake * 1.3;
      shy = (Math.random() - 0.5) * G.shake * 1.1;
    }
    ctx.save();
    if (G.screenFlip > 0 && (G.state === 'playing' || G.state === 'dying' || G.state === 'paused')) {
      ctx.translate(shx, H + shy);
      ctx.scale(1, -1);
    } else {
      ctx.translate(shx, shy);
    }

    DTA.Envs.drawBackground(ctx, env, G.camX, t);

    ctx.save();
    ctx.translate(-G.camX, 0);
    const viewL = G.camX - 120, viewR = G.camX + W + 120;
    const inView = (x, w) => x + (w || 0) > viewL && x < viewR;

    // ground runs
    for (const run of lvl.visualGrounds) {
      if (inView(run.x, run.w)) DTA.Envs.drawGround(ctx, run, env, t);
    }
    for (const b of lvl.grounds) {
      if (b.fake && !b.disabled && inView(b.x, b.w)) DTA.Envs.drawFakeGround(ctx, b, env, t);
    }
    // platforms
    for (const lane of [lvl.mid, lvl.high]) {
      for (const p of lane) {
        const rt = p.rt;
        if (rt.state === 'gone') continue;
        const px = platX(p) + (rt.state === 'shaking' ? rt.shakeX : 0);
        if (!inView(px, p.w)) continue;
        const opts = { x: px, y: platY(p) + rt.fallY, rot: rt.rot, alpha: rt.alpha };
        DTA.Envs.drawPlatform(ctx, p, env, t, opts);
      }
    }
    // spikes
    for (const s of lvl.spikes) if (inView(s.x - 50, 100)) DTA.Envs.drawSpikes(ctx, s, env, t);
    // gifts & coins
    for (const g of lvl.gifts) if (!g.taken && inView(g.x - 40, 80)) DTA.Envs.drawGift(ctx, g, t);
    for (const c of lvl.coins) if (!c.taken && inView(c.x - 30, 60)) DTA.Envs.drawCoin(ctx, c, t);
    // swarm vents (small pulsing sparkles when triggered)
    for (const sw of lvl.swarms) {
      if (sw.triggered && sw.spawned < 6 && inView(sw.x - 40, 80)) {
        const pul = 0.5 + 0.5 * Math.sin(t * 14);
        ctx.save(); ctx.globalAlpha = 0.65;
        U.ellipse(ctx, sw.x, GY - 4, 26 + pul * 8, 7 + pul * 2, 0); ctx.fillStyle = 'rgba(255,178,94,0.45)'; ctx.fill();
        U.starPath(ctx, sw.x, GY - 18 - pul * 6, 5, 8, 3, t * 3); ctx.fillStyle = '#FFE27A'; ctx.fill(); ctx.restore();
      }
    }
    // air-bird warning
    for (const tr of lvl.triggers) {
      if (tr.type === 'airBird' && tr.triggered && !tr.spawned && tr.delay > 0) {
        DTA.Envs.drawWarning(ctx, tr.warnX, tr.warnY, t);
      }
    }
    // flag
    {
      const f = lvl.flag;
      if (inView(f.x - 60, 120)) {
        let opts = { x: f.x, y: f.y, hop: f.hop || 0, legs: f.mode !== 'none' && f.state !== 'idle', running: f.state === 'running' };
        if (f.state === 'escaping') {
          const k = U.clamp(f.runT / f.runDur, 0, 1);
          opts.rot = k * 9; opts.scale = 1 - k * 0.35; opts.alpha = 1 - k * 0.25; opts.running = true;
        }
        DTA.Envs.drawFlag(ctx, f, env, t, opts);
      }
    }
    // enemies & minions & hazards
    for (const e of lvl.enemies) if (inView(e.x - 40, 80)) DTA.Envs.drawEnemy(ctx, e, env, t);
    for (const m of G.minions) {
      ctx.save(); if (m.life < 0.3) ctx.globalAlpha = Math.max(0, m.life / 0.3);
      DTA.Envs.drawMinion(ctx, m, t); ctx.restore();
    }
    for (const h of G.hazards) DTA.Envs.drawHazard(ctx, h.kind, h.x, h.y, h.t);

    // player
    renderPlayer(ctx, t);

    // particles
    renderParticles(ctx);
    // float texts
    renderFloatTexts(ctx);

    ctx.restore(); // camera
    ctx.restore(); // flip/shake

    // optional flipped indicator watermark on canvas
    if (G.screenFlip > 0 && G.state === 'playing') {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.font = '900 20px ' + C.FONT; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.strokeStyle = 'rgba(70,45,90,0.5)'; ctx.lineWidth = 4;
      const msg = I18n.t('canvas.flip', { s: G.screenFlip.toFixed(1) });
      ctx.strokeText(msg, W / 2, H - 22); ctx.fillText(msg, W / 2, H - 22);
      ctx.restore();
    }
  }

  function renderPlayer(ctx, t) {
    const p = G.player, look = G.look;
    if (!look) return;
    if (G.state === 'complete') {
      DTA.Character.draw(ctx, { look, x: p.x, y: p.y, scale: 0.86, facing: 1, pose: 'cheer', t, shadow: true });
      return;
    }
    if (p.dead) {
      DTA.Character.draw(ctx, { look, x: p.x, y: p.y, scale: 0.86, facing: 1, pose: 'dead', t, rot: p.rot, shadow: false });
      return;
    }
    let pose = 'idle';
    if (!p.onGround) pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 45) pose = 'run';
    // Ducking (hold Down on the ground) shrinks the hurt box so a low-flying
    // hazard passes over the player. In the air, Down is the fast-fall.
    const sq = p.squash;
    const duck = G.keys.down && p.onGround;
    const sx = (1 + sq * 0.2) * (duck ? 1.16 : 1), sy = (1 - sq * 0.24) * (duck ? 0.52 : 1);
    DTA.Character.draw(ctx, { look, x: p.x, y: p.y, scale: 0.86, facing: p.facing, pose, t, sx, sy, shadow: true });
    // small effect icon above head when controls are inverted
    if (G.controlInvert > 0 && G.state === 'playing') {
      ctx.save(); ctx.globalAlpha = 0.9;
      U.rr(ctx, p.x - 22, p.y - 106, 44, 20, 10); ctx.fillStyle = 'rgba(255,143,163,0.92)'; ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 12px ' + C.FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(I18n.t('canvas.invertChip'), p.x, p.y - 95.5); ctx.restore();
    }
  }

  function renderParticles(ctx) {
    for (const p of G.particles) {
      const a = U.clamp(p.life / p.max, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (p.shape === 'rect') { ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); }
      else if (p.shape === 'star') { U.starPath(ctx, 0, 0, 5, p.size, p.size * 0.46, 0); ctx.fillStyle = p.color; ctx.fill(); }
      else if (p.shape === 'ring') { U.circle(ctx, 0, 0, p.size); ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.stroke(); }
      else if (p.shape === 'feather') { U.ellipse(ctx, 0, 0, p.size, p.size * 0.42, 0.5); ctx.fillStyle = p.color; ctx.fill(); }
      else { U.circle(ctx, 0, 0, p.size); ctx.fillStyle = p.color; ctx.fill(); }
      ctx.restore();
    }
  }

  function renderFloatTexts(ctx) {
    for (const f of G.floatTexts) {
      const a = U.clamp(f.life / (f.max * 0.4), 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = `900 ${f.size}px "Arial Rounded MT Bold", ` + C.FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 6;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  // Re-emit localized payloads after a language switch.
  function refreshLanguage() {
    if (!G.active || !G.level) return;
    emitHud();
    if (G.state === 'intro') emitState('intro', introPayload());
    else if (G.state === 'paused') emitState('paused', {});
    else if (G.state === 'dying' || G.state === 'dead') {
      if (G.deathInfo) {
        G.deathInfo.message = deathMessage(G.deathCause);
        G.deathInfo.tip = deathTip(G.deathCause);
        emitState('dead', G.deathInfo);
      }
    } else if (G.state === 'complete' && G.result) {
      const r = G.result;
      r.rating = C.ratingForDeaths(r.deaths);
      r.envName = G.env.name;
      r.tierName = C.TIERS[r.tier].name;
      r.nextTierName = C.TIERS[r.nextTier].name;
      emitState('complete', r);
    }
  }

  DTA.Game = {
    init, loadLevel, beginPlay, retry, pause, resume, stop, setVirtualKey, resizeCanvas, refreshLanguage,
    getState: () => G.state,
    getLevel: () => G.level,
    _G: G
  };
})(typeof window !== 'undefined' ? window : globalThis);
