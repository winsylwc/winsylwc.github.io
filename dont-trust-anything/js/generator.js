/* Don't Trust Anything! — random level generator + route validator
 * Promises baked into every generated map:
 *   1. The ground is always passable and every floating step is reachable
 *      (routes: ground + lower tier + upper tier of floating platforms)
 *   2. Trap density <= 50% of route slots
 *   3. Difficulty scales gently with clears (tier 0..9)
 */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const U = DTA.Util;
  const C = DTA.Config;
  const { PX_PER_M, GROUND_Y, MID_Y, HIGH_Y, LANE, PHYS, TIERS } = C;

  const TRAP_UNLOCK = {
    spike: 0, fakeCoin: 0, collapse: 0, enemyJump: 0,
    coinShift: 1, airBird: 1, fakeGround: 1,
    controlInvert: 2, enemySwarm: 3, screenFlip: 4
  };

  /** Maximum horizontal jump distance for a landing `rise` px above takeoff. */
  function maxJumpDistance(rise) {
    const v = PHYS.jumpVel, g = PHYS.gravity;
    const disc = v * v - 2 * g * rise;
    if (disc < 0) return -1;
    const t = (v + Math.sqrt(disc)) / g;
    return PHYS.runSpeed * t;
  }

  // ---------------------------------------------------------------------------
  // Floating platforms — Super Mario style: the ground is the main road, and
  // sparse clusters of floating steps hover above it. Each cluster picks its
  // own base height and step pattern (up / down / level, in any order), and
  // long stretches of plain ground separate the clusters, so the sky never
  // reads as two tidy carpet lanes. Reachability is checked afterwards.
  // ---------------------------------------------------------------------------
  const MAX_RISE = 150;      // highest step a normal jump can climb (px)
  const HIGH_SPLIT = 460;    // platforms above this line form the upper tier
  const PLAT_X0 = 420, PLAT_X1_PAD = 480;

  // A steady step that reaches past a pit's far edge catches the landing of a
  // jump over that pit. The player then walks off its end, so the next ground
  // block has to keep going ~90px beyond the step (enough to drop onto).
  // Mirrored on the take-off side for the return trip. Steps are one-way, so
  // a step hovering over the take-off itself never blocks the jump.
  function clearOfPitLandings(x, w, gaps, blocks) {
    const blockAt = x0 => blocks.find(b => b.x === x0);
    for (const g of gaps) {
      if (x + w > g.x + g.w + 30 && x < g.x + g.w + 250) {
        const b = blockAt(g.x + g.w);
        if (!b || b.x + b.w < x + w + 90) return false;
      }
      if (x < g.x - 30 && x + w > g.x - 250) {
        const b = blocks.find(b => b.x + b.w === g.x);
        if (!b || b.x > x - 90) return false;
      }
    }
    return true;
  }
  // The route solver never lands on a mover (it may have swung away), so a
  // mover's whole swing must stay clear of every pit's take-off and landing
  // strips in both directions (a running jump reaches ~185px past an edge).
  function moverClear(x, w, amp, gaps) {
    const l = x - amp, r = x + w + amp;
    return !gaps.some(g => (l < g.x + g.w + 200 && r > g.x + g.w - 15) || (l < g.x + 15 && r > g.x - 200));
  }
  function gapsBetween(blocks) {
    const out = [];
    for (let i = 0; i < blocks.length - 1; i++) {
      const g = blocks[i + 1].x - (blocks[i].x + blocks[i].w);
      if (g > 1) out.push({ x: blocks[i].x + blocks[i].w, w: g });
    }
    return out;
  }
  function platformOver(plats, x, w) {
    return plats.some(p => p.x < x + (w || 0) && p.x + p.w > x);
  }

  function mkPlatform(rng, x, y, w, tcfg, forceMover) {
    const isMover = forceMover != null ? forceMover : rng() < tcfg.moverProb;
    const axis = isMover ? (rng() < 0.24 ? 'y' : 'x') : null;
    return {
      x, y, w, h: LANE.platH, kind: 'plat',
      mover: isMover, moverAxis: axis, baseX: x, baseY: y,
      amp: axis === 'x' ? U.randInt(rng, LANE.moverAmpMin, LANE.moverAmpMax) : 0,
      vAmp: axis === 'y' ? U.randInt(rng, 14, 24) : 0,
      speed: axis === 'x' ? U.randRange(rng, 1.0, 1.5) : 0,
      vSpeed: axis === 'y' ? U.randRange(rng, 0.8, 1.25) : 0,
      phase: rng() * Math.PI * 2,
      collapse: false
    };
  }

  function buildFloating(rng, worldW, tier, tcfg, pits, blocks) {
    const plats = [];
    const endX = worldW - PLAT_X1_PAD;
    const maxN = tier < 2 ? 2 : tier < 5 ? 3 : 4;
    const restScale = 1 + tier * 0.1;
    let x = PLAT_X0 + U.randInt(rng, 0, 180);
    let guard = 0;
    while (x < endX && guard++ < 400) {
      // empty stretch of plain ground before the next cluster
      x += Math.round((U.randInt(rng, 240, 520) + (tier < 2 ? 120 : 0)) * restScale);
      if (x >= endX) break;
      let n = 1;
      if (rng() < 0.42 + tier * 0.04) n = 2;
      while (n < maxN && rng() < 0.22 + tier * 0.03) n++;
      let y = U.randInt(rng, 476, 530);
      for (let i = 0; i < n; i++) {
        const narrow = rng() < 0.3;
        const w = narrow ? U.randInt(rng, 96, 132) : U.randInt(rng, tcfg.platMinW, tcfg.platMaxW);
        if (x + w > endX) break;
        if (!clearOfPitLandings(x, w, pits, blocks)) { x += 40; i--; guard--; if (x + w > endX) break; continue; }   // nudge forward to the next legal spot
        const canMove = moverClear(x, w, LANE.moverAmpMax, pits);
        const plat = mkPlatform(rng, x, y, w, tcfg, (narrow || !canMove) ? false : null);
        plats.push(plat);
        // gap after this step; the next one may rise, sink or stay level
        const gMax = plat.mover ? LANE.moverGapMax : tcfg.gapMax;
        const g = U.randInt(rng, LANE.minGap, gMax);
        const step = U.pick(rng, [0, 0, -62, -74, 54, 66]);
        x += w + (step < 0 ? Math.min(g, 112) : g);
        y = U.clamp(y + step, 392, 536);
      }
      x += U.randInt(rng, 20, 120);
    }
    // A few lone stepping stones hovering right above the wider pits.
    for (const pit of pits) {
      if (pit.w < 90 || rng() > 0.34) continue;
      const w = Math.min(U.randInt(rng, 100, 136), pit.w + 50);
      const sx = Math.round(pit.x + pit.w / 2 - w / 2);
      if (sx < PLAT_X0 || sx + w > endX) continue;
      if (platformOver(plats, sx - 70, w + 140)) continue;
      plats.push(mkPlatform(rng, sx, U.randInt(rng, 500, 530), w, tcfg, false));
    }
    // Top-up: every level needs a handful of steady steps for the two platform
    // routes, whatever the pits allowed. Scan for legal spots and fill up.
    const need = tier < 3 ? 5 : 6;
    const steady = () => plats.filter(p => !p.mover).length;
    let guard2 = 0;
    while (steady() < need && guard2++ < 200) {
      const w = U.randInt(rng, 110, 150);
      const legal = [];
      for (let x = PLAT_X0; x + w < endX; x += 24) {
        if (!clearOfPitLandings(x, w, pits, blocks)) continue;
        if (plats.some(p => p.x < x + w + 58 && p.x + p.w > x - 58)) continue;
        legal.push(x);
      }
      if (!legal.length) break;
      plats.push(mkPlatform(rng, U.pick(rng, legal), U.randInt(rng, 476, 530), w, tcfg, false));
    }
    return plats;
  }

  // ---------------------------------------------------------------------------
  // Ground
  // ---------------------------------------------------------------------------
  function buildGroundRegion(rng, x0, x1, tcfg) {
    const segs = [];
    let cur = x0;
    let guard = 0;
    while (cur < x1 - 1 && guard++ < 500) {
      const remain = x1 - cur;
      if (remain <= tcfg.groundMin + tcfg.pitMin + 50) {
        segs.push({ x: cur, w: remain });
        break;
      }
      let w = U.randInt(rng, tcfg.groundMin, tcfg.groundMax);
      w = Math.min(w, remain - (tcfg.pitMin + 130));
      w = Math.max(w, 130);
      segs.push({ x: cur, w });
      cur += w;
      const remain2 = x1 - cur;
      if (remain2 <= 130) {
        segs[segs.length - 1].w += remain2;
        break;
      }
      let pitW = U.randInt(rng, tcfg.pitMin, tcfg.pitMax);
      pitW = Math.min(pitW, remain2 - 130);
      if (pitW < 44) {
        segs[segs.length - 1].w += remain2;
        break;
      }
      cur += pitW;
    }
    return segs;
  }

  // ---------------------------------------------------------------------------
  // Trap plan
  // ---------------------------------------------------------------------------
  function planTrapCounts(tier, maxTraps, rng) {
    const counts = {};
    const add = (t, n) => { counts[t] = (counts[t] || 0) + n; };
    add('spike', 1); add('fakeCoin', 1); add('enemyJump', 1); add('collapse', 1);
    if (tier >= 1) {
      add('airBird', 1 + Math.floor((tier - 1) / 3));
      add('fakeGround', 1 + Math.floor((tier - 1) / 4));
      add('coinShift', 1);
    }
    if (tier >= 2) add('controlInvert', tier >= 6 ? 2 : 1);
    if (tier >= 3) add('enemySwarm', tier >= 7 ? 2 : 1);
    if (tier >= 4) add('screenFlip', tier >= 8 ? 2 : 1);

    const caps = {
      spike: 6 + Math.floor(tier * 1.2),
      fakeCoin: 3 + Math.floor(tier * 0.8),
      collapse: 3 + Math.floor(tier * 0.6),
      enemyJump: 4 + Math.floor(tier * 1.0),
      coinShift: 3 + Math.floor(tier * 0.8),
      airBird: 2 + Math.floor(tier * 0.7),
      fakeGround: 2 + Math.floor(tier / 3),
      controlInvert: 3,
      enemySwarm: 2 + Math.floor(tier / 2),
      screenFlip: 2
    };
    const weights = {
      spike: 1.25, fakeCoin: 0.9, collapse: 1.0, enemyJump: 1.15, coinShift: 0.75,
      airBird: 0.85, fakeGround: 0.6, controlInvert: 0.4, enemySwarm: 0.5, screenFlip: 0.26
    };
    const sum = () => Object.keys(counts).reduce((s, k) => s + counts[k], 0);
    const target = Math.max(sum(), Math.round(maxTraps * (0.5 + 0.5 * tier / 9)));
    let guard = 0;
    while (sum() < target && guard++ < 2000) {
      const avail = Object.keys(weights).filter(t =>
        weights[t] > 0 && TRAP_UNLOCK[t] <= tier && (counts[t] || 0) < caps[t]);
      if (!avail.length) break;
      const totalW = avail.reduce((s, t) => s + weights[t], 0);
      let r = rng() * totalW, chosen = avail[avail.length - 1];
      for (const t of avail) {
        r -= weights[t];
        if (r <= 0) { chosen = t; break; }
      }
      counts[chosen] = (counts[chosen] || 0) + 1;
    }
    // Never exceed the 50% hard cap
    const trimOrder = ['screenFlip', 'controlInvert', 'enemySwarm', 'fakeGround', 'airBird', 'coinShift', 'fakeCoin', 'collapse', 'enemyJump', 'spike'];
    let g2 = 0;
    while (sum() > maxTraps && g2++ < 500) {
      let removed = false;
      for (const t of trimOrder) {
        if ((counts[t] || 0) > 0) { counts[t]--; removed = true; break; }
      }
      if (!removed) break;
    }
    return counts;
  }

  // ---------------------------------------------------------------------------
  // One generation attempt
  // ---------------------------------------------------------------------------
  function tryGenerate(rng, seed, envId, clears) {
    const tier = C.tierForClears(clears);
    const L = C.levelLength(clears);
    const worldW = L * PX_PER_M;
    const tcfg = TIERS[tier];
    const totalSlots = Math.floor(L / 12);
    const maxTraps = Math.floor(totalSlots * 0.5);

    const midPlaza = { x: Math.round(worldW * 0.5 - 150), w: 300 };
    const midStart = midPlaza.x, midEnd = midPlaza.x + midPlaza.w;
    const midFinishX = Math.round(worldW * 0.5);
    const endPlazaStart = worldW - 440;
    const endRight = worldW + 440;
    const finishX = worldW - 260;

    // ---- 1. Ground layout (start plaza, left region, mid plaza, right region, end plaza)
    const leftSegs = buildGroundRegion(rng, 360, midStart, tcfg);
    const rightSegs = buildGroundRegion(rng, midEnd, endPlazaStart, tcfg);
    const grounds = [];
    const addGround = (x, w, plaza) => grounds.push({
      x, w, y: GROUND_Y, h: 200, fake: false, plaza: !!plaza, disabled: false, crumble: -1, shakeT: 0
    });
    addGround(0, 360, true);
    leftSegs.forEach(s => addGround(s.x, s.w, false));
    addGround(midStart, midPlaza.w, true);
    rightSegs.forEach(s => addGround(s.x, s.w, false));
    addGround(endPlazaStart, endRight - endPlazaStart, true);

    // Original pits (before fake-ground splitting) — used for coin arcs & decor
    const originalPits = [];
    for (let i = 0; i < grounds.length - 1; i++) {
      const gap = grounds[i + 1].x - (grounds[i].x + grounds[i].w);
      if (gap > 1) originalPits.push({ x: grounds[i].x + grounds[i].w, w: gap });
    }

    // ---- 2. Floating platforms (lower tier + upper tier, split by height)
    const allPlats = buildFloating(rng, worldW, tier, tcfg, originalPits, grounds);
    const mid = allPlats.filter(p => p.y >= HIGH_SPLIT);
    const high = allPlats.filter(p => p.y < HIGH_SPLIT);
    // A ground jump rises ~160px. Any step whose top is lower than that (y >
    // 440) catches the landing of a jump over a ground trap if it hovers over
    // the strip around the trap, so that strip must stay empty.
    const ARC_Y = 440;
    const stepOverStrip = (x0, x1) => allPlats.some(p => p.y > ARC_Y && p.x < x1 && p.x + p.w > x0);
    const trapClear = x => !stepOverStrip(x - 210, x + 210);
    // ground block with at least `pad` of room on both sides of x
    const groundRoom = (x, pad) => grounds.some(b => !b.fake && !b.plaza && b.x <= x - pad && b.x + b.w >= x + pad);

    // ---- 3. Trap plan
    const plan = planTrapCounts(tier, maxTraps, rng);
    let actualTraps = 0;
    const groundUsed = [];      // {x, r}
    const platformUsed = [];    // {x, r}
    const triggerXs = [];

    const groundFree = (x, r) => !groundUsed.some(u => Math.abs(u.x - x) < u.r + r);
    const platformFree = (x, r) => !platformUsed.some(u => Math.abs(u.x - x) < u.r + r);
    const isProtectedX = (x, pad) =>
      Math.abs(x - midFinishX) < (pad + 120) || Math.abs(x - finishX) < (pad + 110) || x < 470;
    const addGroundUse = (x, r) => groundUsed.push({ x, r });

    // ---- 3a. Fake ground (split a real block into left + fake + right)
    function placeFakeGround() {
      const idxs = [];
      grounds.forEach((b, i) => {
        if (!b.fake && !b.plaza && b.w >= 224 && b.x > 500 && b.x + b.w < worldW - 420 &&
            !allPlats.some(p => (p.mover || p.collapse) && p.x + p.w > b.x - 20 && p.x < b.x + b.w + 270) &&
            !stepOverStrip(b.x - 20, b.x + b.w + 20) &&
            !groundUsed.some(u => b.x < u.x + u.r + 20 && b.x + b.w > u.x - u.r - 20)) idxs.push(i);
      });
      if (!idxs.length) return false;
      const i = U.pick(rng, idxs);
      const b = grounds[i];
      const fakeW = U.randInt(rng, 76, 96);
      const leftW = U.randInt(rng, 58, b.w - fakeW - 58);
      const rightW = b.w - leftW - fakeW;
      const fakeX = b.x + leftW;
      grounds.splice(i, 1,
        { x: b.x, w: leftW, y: GROUND_Y, h: 200, fake: false, plaza: false, disabled: false, crumble: -1, shakeT: 0 },
        { x: fakeX, w: fakeW, y: GROUND_Y, h: 200, fake: true, plaza: false, disabled: false, crumble: -1, shakeT: 0 },
        { x: fakeX + fakeW, w: rightW, y: GROUND_Y, h: 200, fake: false, plaza: false, disabled: false, crumble: -1, shakeT: 0 }
      );
      addGroundUse(fakeX + fakeW / 2, fakeW / 2 + 28);
      actualTraps++;
      return true;
    }
    for (let i = 0; i < (plan.fakeGround || 0); i++) placeFakeGround();

    // ---- 3b. Collapsing platforms
    // A collapsing step must never drop the player onto another step: nothing
    // may float directly underneath it, so falling really means falling.
    function placeCollapse() {
      const cands = allPlats.filter(p => {
        if (p.kind !== 'plat' || p.mover || p.collapse || p.w < 96 || p.w > 200) return false;
        const c = p.x + p.w / 2;
        if (c < 760 || c > worldW - 380 || isProtectedX(c, 80)) return false;
        if (allPlats.some(q => q !== p && q.y > p.y && q.x < p.x + p.w && q.x + q.w > p.x)) return false;
        return true;   // the route solver re-checks every pit jump against collapsing steps
      });
      // never turn most of the steady steps into traps: the platform routes need them
      const steady = allPlats.filter(p => !p.mover && !p.collapse).length;
      if (!cands.length || steady <= 3) return false;
      const p = U.pick(rng, U.shuffle(rng, cands));
      p.collapse = true;
      actualTraps++;
      return true;
    }
    for (let i = 0; i < (plan.collapse || 0); i++) placeCollapse();

    // ---- 4. Coins
    const coins = [];
    const coinNear = (x, y, d) => coins.some(c => Math.hypot(c.x - x, c.y - y) < d);
    function addCoin(x, y, extra) {
      x = Math.round(x); y = Math.round(y);
      if (x < 420 || x > worldW + 330 || y < 250 || y > GROUND_Y - 40) return null;
      if (coinNear(x, y, 34)) return null;
      const c = Object.assign({
        x, y, taken: false, fake: false, shifty: false, shifted: false, altX: 0, altY: 0,
        pitArc: false, phase: rng() * Math.PI * 2, pop: 0
      }, extra || {});
      coins.push(c);
      return c;
    }
    // Ground rows
    for (const b of grounds) {
      if (b.fake || b.disabled) continue;
      const start = Math.max(b.x + 66, b.x === 0 ? 440 : b.x + 66);
      const end = Math.min(b.x + b.w - 48, worldW + 330);
      let x = start + U.randInt(rng, 0, 55);
      let guard = 0;
      while (x < end && guard++ < 80) {
        if (!isProtectedX(x, 120) && !groundUsed.some(u => Math.abs(u.x - x) < u.r + 55) &&
            !platformOver(allPlats, x - 18, 36) && rng() < 0.74) {
          const n = U.randInt(rng, 1, 3);
          for (let i = 0; i < n; i++) {
            const cx = x + i * 36;
            if (cx > end) break;
            addCoin(cx, GROUND_Y - 78, {});
          }
          x += 36 * n + U.randInt(rng, 200, 310);
        } else {
          x += U.randInt(rng, 95, 160);
        }
      }
    }
    // Platform coins
    for (const lane of [mid, high]) {
      for (const p of lane) {
        if (p.mover || p.collapse || p.w < 105) continue;
        if (rng() > 0.52) continue;
        const two = p.w > 235 && rng() < 0.35;
        const spots = two ? [0.34, 0.66] : [0.5];
        for (const s of spots) {
          const x = p.x + p.w * s + U.randInt(rng, -12, 12);
          if (isProtectedX(x, 100)) continue;
          addCoin(x, p.y - 78, {});
        }
      }
    }
    // Pit arcs (a pit with a stepping stone over it gets no arc — the stone is the reward route)
    for (const pit of originalPits) {
      if (platformOver(allPlats, pit.x - 20, pit.w + 40)) continue;
      if (rng() < 0.48) {
        for (const t of [0.22, 0.5, 0.78]) {
          addCoin(pit.x + pit.w * t, GROUND_Y - 52 - 58 * Math.sin(Math.PI * t), { pitArc: true });
        }
      }
    }

    // ---- 5. Gifts (not counted as traps)
    const gifts = [];
    function placeGifts() {
      const want = Math.min(5, 1 + Math.floor(tier / 3) + (L >= 900 ? 1 : 0));
      let guard = 0;
      while (gifts.length < want && guard++ < 220) {
        let x, y, surfY;
        if (rng() < 0.5) {
          const cands = grounds.filter(b => !b.fake && b.w >= 140 && b.x + b.w > 560 && b.x < worldW - 420 &&
            !isProtectedX(b.x + b.w / 2, 90));
          if (!cands.length) continue;
          const b = U.pick(rng, cands);
          x = U.randRange(rng, b.x + 64, b.x + b.w - 64);
          surfY = GROUND_Y;
        } else {
          const lane = rng() < 0.5 ? mid : high;
          const cands = lane.filter(p => p.kind === 'plat' && !p.mover && !p.collapse && p.w >= 130 &&
            p.x + p.w > 560 && p.x < worldW - 420);
          if (!cands.length) continue;
          const p = U.pick(rng, cands);
          x = U.randRange(rng, p.x + 46, p.x + p.w - 46);
          surfY = p.y;
        }
        y = surfY - 62;
        if (coinNear(x, y, 58)) continue;
        if (grounds.some(b => b.fake && Math.abs((b.x + b.w / 2) - x) < 90)) continue;
        if (gifts.some(g => Math.abs(g.x - x) < 180)) continue;
        if (isProtectedX(x, 130)) continue;
        const doubleChance = tier === 0 ? 0.66 : 0.5;
        gifts.push({
          x: Math.round(x), y: Math.round(y), taken: false, pop: 0,
          kind: rng() < doubleChance ? 'double' : 'halve', phase: rng() * Math.PI * 2
        });
      }
    }
    placeGifts();

    // ---- 6. Ground hazards
    const spikes = [], swarms = [];
    function placeSpike() {
      for (let t = 0; t < 60; t++) {
        const cands = grounds.filter(b => !b.fake && !b.plaza && b.w >= 130 && b.x > 520 && b.x + b.w < worldW - 400);
        if (!cands.length) return false;
        const b = U.pick(rng, cands);
        const x = Math.round(U.randRange(rng, b.x + 70, b.x + b.w - 70));
        if (isProtectedX(x, 70) || !groundFree(x, 96) || !trapClear(x)) continue;
        const w = U.randInt(rng, 46, 64);
        spikes.push({ x, y: GROUND_Y, w, h: 36, triggered: false, t: 0, active: false, phase: rng() * 6.28 });
        addGroundUse(x, 96);
        actualTraps++;
        return true;
      }
      return false;
    }
    for (let i = 0; i < (plan.spike || 0); i++) placeSpike();

    function placeSwarm() {
      for (let t = 0; t < 70; t++) {
        const cands = grounds.filter(b => !b.fake && !b.plaza && b.w >= 270 && b.x > 640 && b.x + b.w < worldW - 440);
        if (!cands.length) return false;
        const b = U.pick(rng, cands);
        const x = Math.round(U.randRange(rng, b.x + 135, b.x + b.w - 135));
        if (isProtectedX(x, 100) || !groundFree(x, 118)) continue;
        swarms.push({ x, y: GROUND_Y, triggered: false, spawned: 0, spawnTimer: 0, duration: 0, phase: rng() * 6.28 });
        addGroundUse(x, 118);
        actualTraps++;
        return true;
      }
      return false;
    }
    for (let i = 0; i < (plan.enemySwarm || 0); i++) placeSwarm();

    // ---- 7. Jumping enemies
    const enemies = [];
    function placeEnemy() {
      // try ground first, then platforms
      for (let t = 0; t < 50; t++) {
        const cands = grounds.filter(b => !b.fake && !b.plaza && b.w >= 216 && b.x > 540 && b.x + b.w < worldW - 420);
        if (!cands.length) break;
        const b = U.pick(rng, cands);
        const x = Math.round(U.randRange(rng, b.x + 104, b.x + b.w - 104));
        if (isProtectedX(x, 80) || !groundFree(x, 105) || !trapClear(x)) continue;
        enemies.push(mkEnemy(x, GROUND_Y));
        addGroundUse(x, 105);
        actualTraps++;
        return true;
      }
      for (let t = 0; t < 50; t++) {
        const lane = rng() < 0.5 ? mid : high;
        const cands = lane.filter(p => p.kind === 'plat' && !p.mover && !p.collapse && p.w >= 190 &&
          p.x > 600 && p.x + p.w < worldW - 420);
        if (!cands.length) break;
        const p = U.pick(rng, cands);
        const x = Math.round(U.randRange(rng, p.x + 84, p.x + p.w - 84));
        if (isProtectedX(x, 70) || !platformFree(x, 90)) continue;
        enemies.push(mkEnemy(x, p.y));
        platformUsed.push({ x, r: 90 });
        actualTraps++;
        return true;
      }
      return false;
    }
    function mkEnemy(x, y) {
      return {
        x, baseX: x, y, surfaceY: y, vy: 0, vx: 0, state: 'idle', cooldown: 0,
        triggered: false, patrol: U.randInt(rng, 18, 36), phase: rng() * 6.28, alive: true
      };
    }
    for (let i = 0; i < (plan.enemyJump || 0); i++) placeEnemy();

    // ---- 8. Coin traps
    function eligibleCoins() {
      return coins.filter(c => !c.taken && !c.fake && !c.shifty && !c.pitArc &&
        c.x > 620 && c.x < worldW - 460);
    }
    for (let i = 0; i < (plan.fakeCoin || 0); i++) {
      // Only ground-row coins: a fake coin floating over a pit, right on the forced jump arc,
      // or sitting on a platform's walk line would be nearly unavoidable. Ground coins can
      // always be recognised and hopped over, so keep them clear of neighbouring hazards.
      const pool = eligibleCoins().filter(c => c.y >= GROUND_Y - 80 &&
        originalPits.every(p => c.x < p.x - 60 || c.x > p.x + p.w + 60) &&
        grounds.every(b => !b.fake || c.x < b.x - 110 || c.x > b.x + b.w + 110) &&
        spikes.every(s => c.x < s.x - 120 || c.x > s.x + s.w + 120) &&
        enemies.every(e => Math.abs(e.baseX - c.x) > 120) &&
        swarms.every(s => Math.abs(s.x - c.x) > 120) &&
        gifts.every(g => Math.abs(g.x - c.x) > 70) &&
        coins.every(o => o === c || Math.hypot(o.x - c.x, o.y - c.y) > 80));   // its neighbours can still be jumped for safely
      if (!pool.length) break;
      // Prefer coins not sitting at the very first few spots
      const c = U.pick(rng, pool);
      c.fake = true;
      actualTraps++;
    }
    for (let i = 0; i < (plan.coinShift || 0); i++) {
      const pool = eligibleCoins();
      if (!pool.length) break;
      const c = U.pick(rng, pool);
      c.shifty = true;
      const dir = rng() < 0.72 ? 1 : -1;
      for (let t = 0; t < 30; t++) {
        const ax = U.clamp(Math.round(c.x + dir * U.randInt(rng, 130, 210)), 430, finishX - 90);
        const ay = U.clamp(Math.round(c.y - U.randInt(rng, 42, 82)), 280, GROUND_Y - 46);
        if (Math.abs(ax - c.x) < 100) continue;
        if (coins.some(o => o !== c && Math.hypot(o.x - ax, o.y - ay) < 44)) continue;
        c.altX = ax; c.altY = ay;
        break;
      }
      if (!c.altX) { c.altX = Math.min(finishX - 90, Math.max(430, c.x + 160)); c.altY = Math.max(300, c.y - 60); }
      actualTraps++;
    }

    // ---- 9. Triggers: air birds, control invert, screen flip
    const triggers = [];
    function pickTriggerX(minSpacing, lo, hi) {
      lo = lo || 640; hi = hi || worldW - 520;
      for (let t = 0; t < 120; t++) {
        const x = Math.round(U.randRange(rng, lo, hi));
        if (Math.abs(x - midFinishX) < 300 || x > finishX - 320) continue;
        if (minSpacing > 380 && !grounds.some(b => !b.fake && !b.plaza && b.x <= x - 130 && b.x + b.w >= x + 130)) continue;   // bird: stop + duck (either direction)
        if (minSpacing <= 380 && !grounds.some(b => !b.fake && !b.plaza && b.x <= x - 60 && b.x + b.w >= x + 60)) continue;
        if (grounds.some(b => b.fake && b.x < x + 280 && b.x + b.w > x - 150)) continue;
        if (spikes.some(sp => Math.abs(sp.x - x) < 220) || enemies.some(e => Math.abs(e.baseX - x) < 220) || swarms.some(sw => Math.abs(sw.x - x) < 330)) continue;
        if (triggerXs.every(tx => Math.abs(tx - x) >= minSpacing)) {
          triggerXs.push(x);
          return x;
        }
      }
      return null;
    }
    for (let i = 0; i < (plan.airBird || 0); i++) {
      const x = pickTriggerX(400);
      if (x == null) break;
      triggers.push({ type: 'airBird', x, triggered: false, delay: 0, spawned: false, phase: rng() * 6.28 });
      actualTraps++;
    }
    for (let i = 0; i < (plan.controlInvert || 0); i++) {
      const x = pickTriggerX(340);
      if (x == null) break;
      triggers.push({ type: 'controlInvert', x, triggered: false, t: 0, phase: rng() * 6.28 });
      actualTraps++;
    }
    // Screen-flip triggers are tied to obstacles (pits, spikes, fake ground, collapsing platforms)
    {
      const need = plan.screenFlip || 0;
      const spots = [];
      for (const pit of originalPits) spots.push(pit.x - 150);
      for (const b of grounds) if (b.fake) spots.push(b.x - 150);
      for (const s of spikes) spots.push(s.x - 95);
      for (const lane of [mid, high]) for (const p of lane) if (p.collapse) spots.push(p.x - 80);
      const shuffled = U.shuffle(rng, spots);
      let placedFlip = 0;
      for (const sx of shuffled) {
        if (placedFlip >= need) break;
        const x = Math.round(sx);
        if (x < 680 || x > worldW - 540) continue;
        if (!groundRoom(x, 60)) continue;   // the player must be able to stand and wait on both sides
        if (spikes.some(sp => Math.abs(sp.x - x) < 220) || enemies.some(e => Math.abs(e.baseX - x) < 220) || swarms.some(sw => Math.abs(sw.x - x) < 330)) continue;
        if (Math.abs(x - midFinishX) < 280 || Math.abs(x - finishX) < 300) continue;
        if (triggerXs.some(tx => Math.abs(tx - x) < 360)) continue;
        triggerXs.push(x);
        triggers.push({ type: 'screenFlip', x, triggered: false, t: 0, phase: rng() * 6.28 });
        actualTraps++; placedFlip++;
      }
      while (placedFlip < need) {
        const x = pickTriggerX(360, 700, worldW - 560);
        if (x == null) break;
        triggers.push({ type: 'screenFlip', x, triggered: false, t: 0, phase: rng() * 6.28 });
        actualTraps++; placedFlip++;
      }
    }

    // ---- 10. Finish flag
    let mode = 'none';
    const fr = rng();
    if (tier >= 5) mode = fr < 0.72 ? 'backMid' : 'runRight';
    else if (tier >= 1) mode = fr < 0.16 ? 'none' : 'runRight';
    else mode = fr < 0.42 ? 'none' : 'runRight';
    let flagTargetX = finishX;
    if (mode === 'runRight') flagTargetX = finishX + U.randInt(rng, 220, 320);
    if (mode === 'backMid') flagTargetX = midFinishX;
    const flag = {
      x: finishX, baseX: finishX, y: GROUND_Y, mode, state: 'idle', targetX: flagTargetX,
      runT: 0, runDur: 1.05, triggered: false, phase: rng() * 6.28, hop: 0, alpha: 1
    };

    // ---- 10b. The finish is the end: no coins, gifts, hazards or enemies
    //           may sit on or beyond the flag line.
    const stopX = finishX - 40;
    function trimPastFinish(arr) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const o = arr[i];
        const x = o.x != null ? o.x : o.baseX;
        if (x > stopX) arr.splice(i, 1);
      }
    }
    [coins, gifts, spikes, enemies, swarms, triggers].forEach(trimPastFinish);
    for (const c of coins) if (c.altX > stopX) c.altX = stopX - 30;
    for (const lane of [mid, high]) for (const p of lane) if (p.collapse && p.x > stopX) p.collapse = false;

    // ---- 11. Merged visual ground runs
    const visualGrounds = [];
    for (const b of grounds) {
      if (b.fake) continue;
      const last = visualGrounds[visualGrounds.length - 1];
      if (last && last.x + last.w === b.x) last.w += b.w;
      else visualGrounds.push({ x: b.x, w: b.w, y: GROUND_Y });
    }

    const level = {
      seed, envId, clears, tier, length: L, worldW,
      startX: PHYS.startX, finishX, midFinishX, midPlaza, endPlazaStart, endRight,
      grounds, visualGrounds, originalPits, mid, high, coins, gifts, spikes, enemies, swarms, triggers, flag,
      trapCount: actualTraps, totalSlots, maxTraps,
      density: actualTraps / totalSlots, trapPlan: plan
    };
    Object.defineProperty(level, 'tierName', { enumerable: true, get() { return tcfg.name; } });
    return level;
  }

  // ---------------------------------------------------------------------------
  // Validator
  // ---------------------------------------------------------------------------
  function validateLevel(level) {
    const errors = [];
    const safety = 0.9;
    const routes = [];

    // Low lane: real ground blocks, fake blocks count as holes that must be jumped
    {
      const solids = level.grounds.filter(b => !b.fake).sort((a, b) => a.x - b.x);
      let ok = solids.length > 0;
      if (!solids.length) errors.push('low: no ground');
      else {
        if (solids[0].x > 5) errors.push('low: start not covered');
        const limit = maxJumpDistance(0) * safety;
        for (let i = 0; i < solids.length - 1; i++) {
          const gap = solids[i + 1].x - (solids[i].x + solids[i].w);
          if (gap > limit + 0.01) {
            ok = false;
            errors.push(`low: gap ${gap.toFixed(1)} at x=${solids[i].x + solids[i].w} > ${limit.toFixed(1)}`);
          }
        }
        const last = solids[solids.length - 1];
        const needEnd = Math.max(level.finishX + 330, level.flag.baseX + 330);
        if (last.x + last.w < needEnd) { ok = false; errors.push('low: finish area not covered'); }
        if (ok) routes.push('low');
      }
    }

    // Floating platforms: every step must be reachable — from a real ground
    // block or from another reachable step — with a normal jump (worst case
    // for moving platforms). Anything unreachable fails the level.
    const plats = level.mid.concat(level.high);
    const sources = level.grounds.filter(b => !b.fake).map(b => ({ x: b.x, w: b.w, y: b.y, baseX: b.x, amp: 0, vAmp: 0 }));
    const linkOk = (s, p) => {
      const rise = s.y - p.y + (s.vAmp || 0) + (p.vAmp || 0);
      if (rise > MAX_RISE) return false;
      const limit = maxJumpDistance(Math.max(0, rise)) * safety;
      const sL = s.baseX + (s.amp || 0), sR = s.baseX + s.w - (s.amp || 0);
      const pL = p.baseX + (p.amp || 0), pR = p.baseX + p.w - (p.amp || 0);
      return Math.max(pL - sR, sL - pR) <= limit + 0.01;
    };
    const reach = [];
    let grew = true;
    while (grew) {
      grew = false;
      for (const p of plats) {
        if (reach.includes(p)) continue;
        if (sources.some(s => linkOk(s, p))) { reach.push(p); sources.push(p); grew = true; }
      }
    }
    const unreachable = plats.length - reach.length;
    if (unreachable) errors.push(`floating: ${unreachable} platform(s) unreachable`);
    // no step may float directly underneath a collapsing one
    for (const p of plats) {
      if (!p.collapse) continue;
      if (plats.some(q => q !== p && q.y > p.y && q.x < p.x + p.w && q.x + q.w > p.x)) errors.push(`collapse: platform stacked under a collapsing step at x=${p.x}`);
    }
    if (reach.length) {
      if (reach.some(p => p.y >= HIGH_SPLIT)) routes.push('mid');
      if (reach.some(p => p.y < HIGH_SPLIT)) routes.push('high');
    }

    // Flag target must sit on solid ground
    {
      const tx = level.flag.targetX;
      const g = level.grounds.some(b => !b.fake && b.x <= tx - 28 && b.x + b.w >= tx + 28);
      if (!g) errors.push('flag: target not on solid ground');
    }

    // Trap density hard cap
    const countTrap = () =>
      level.grounds.filter(b => b.fake).length +
      level.mid.filter(p => p.collapse).length +
      level.high.filter(p => p.collapse).length +
      level.coins.filter(c => c.fake || c.shifty).length +
      level.spikes.length + level.enemies.length + level.swarms.length + level.triggers.length;
    const counted = countTrap();
    if (counted !== level.trapCount) errors.push(`trapCount mismatch: ${level.trapCount} vs ${counted}`);
    if (level.trapCount > level.maxTraps) errors.push(`too many traps: ${level.trapCount} > ${level.maxTraps}`);
    if (level.density > 0.5 + 1e-9) errors.push(`density too high: ${level.density}`);
    if (level.length > 1500) errors.push('length over 1500m');

    // Route solver: proves with the real physics that the level has a ground
    // route plus two platform routes, and that every trap can be walked around.
    let ways = [];
    if (DTA.Routes) {
      const flag = level.flag;
      const fwd = DTA.Routes.solve(level, { goalX: flag.mode === 'backMid' ? flag.baseX : flag.targetX });
      for (const e of fwd.errors) errors.push(e);
      ways = fwd.routes;
      level.routes = ways;
      level.backRoutes = null;
      if (flag.mode === 'backMid') {
        const back = DTA.Routes.solve(level, { mirror: true, startX: flag.baseX, goalX: flag.targetX });
        for (const e of back.errors) errors.push('back: ' + e);
        level.backRoutes = back.routes;
      }
      if (ways.length < 3) errors.push(`routes: only ${ways.length} way(s) to clear (need 3)`);
    }

    // Basic sanity: all interactables inside world bounds
    for (const c of level.coins) {
      if (c.x < 0 || c.x > level.endRight || c.y < 0 || c.y > GROUND_Y) { errors.push('coin out of bounds'); break; }
    }

    const ok = errors.length === 0 && routes.length >= 2;
    return {
      ok, routes, routeCount: routes.length, errors, clearWays: ways.length,
      trapCount: counted, maxTraps: level.maxTraps, totalSlots: level.totalSlots,
      density: level.density, platforms: level.mid.length + level.high.length, unreachable
    };
  }

  function generateLevel(opts) {
    const seed = (opts.seed >>> 0) || 1;
    const envId = opts.envId || 'grassland';
    const clears = Math.max(0, opts.clears | 0);
    const rng = U.mulberry32(seed);
    for (let attempt = 0; attempt < 80; attempt++) {
      const level = tryGenerate(rng, seed, envId, clears);
      if (!level) continue;
      const report = validateLevel(level);
      if (report.ok) {
        level.validation = report;
        level.attempts = attempt + 1;
        return level;
      }
    }
    throw new Error(`Failed to generate a valid level (seed=${seed}, clears=${clears})`);
  }

  DTA.Generator = {
    generateLevel, validateLevel, maxJumpDistance, planTrapCounts, _tryGenerate: tryGenerate,
    TRAP_UNLOCK
  };
})(typeof window !== 'undefined' ? window : globalThis);
