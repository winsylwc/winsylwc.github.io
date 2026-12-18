/* Don't Trust Anything! — route solver
 * Proves, for a generated level, that it can be cleared in at least three
 * different ways and that every trap has a way around it. The solver uses the
 * real physics constants and the real hit-boxes, models every trap
 * conservatively (spikes always up, enemies mid-lunge) and searches a graph
 * whose nodes are safe standing spots and whose edges are:
 *   jump  — a full jump from rest (hold, or release forward at tau seconds)
 *   drop  — walking off the right edge of a platform
 *   wait  — a one-shot trap (inversion / screen flip / bird / swarm) that is
 *           crossed by stopping and letting it play out (birds: duck)
 * The ground-only route must always exist; two more routes that use floating
 * platforms are required on top of it. Every step of every route is exported
 * in world coordinates so a replay bot can walk it in the real engine.
 */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const C = DTA.Config;
  const PHYS = C.PHYS, GY = C.GROUND_Y;
  const DT = 1 / 60, HW = PHYS.playerW / 2;
  const Z = { spike: 16, enemy: 64, swarm: 110, trig: 46, bird: 90 };
  const MAX_STEPS = 60000;
  const EDGE = 14;   // px of slack wanted around every landing edge

  function approach(v, target, step) {
    return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
  }

  // ---------------------------------------------------------------------------
  // View: a direction-normalised copy of the level. With mirror=true every x
  // is flipped so the solver can also plan a right-to-left trip (the "flag
  // runs back to the middle" mode) using the same right-moving machinery.
  // ---------------------------------------------------------------------------
  function makeView(level, opts) {
    opts = opts || {};
    const mx = opts.mirror ? (level.endRight + 60) : 0;
    const bx = (x, w) => opts.mirror ? mx - x - w : x;
    const px = x => opts.mirror ? mx - x : x;
    const surfaces = [];
    for (const b of level.grounds) if (!b.fake) surfaces.push({ x: bx(b.x, b.w), w: b.w, y: GY, kind: 'g', id: 'g' + surfaces.length });
    for (const lane of [level.mid, level.high]) for (const p of lane) {
      surfaces.push({
        x: bx(p.baseX != null ? p.baseX : p.x, p.w), w: p.w, y: p.baseY != null ? p.baseY : p.y, kind: 'p',
        id: 'p' + surfaces.length, mover: !!p.mover, amp: p.amp || 0, vAmp: p.vAmp || 0, collapse: !!p.collapse,
        ref: p
      });
    }
    const view = {
      mirror: !!opts.mirror, axis: mx, surfaces,
      fakes: level.grounds.filter(b => b.fake).map(b => ({ x: bx(b.x, b.w), w: b.w })),
      spikes: level.spikes.map(s => ({ c: px(s.x), w: s.w })),
      fakeCoins: level.coins.filter(c => c.fake).map(c => ({ x: px(c.x), y: c.y })),
      enemies: level.enemies.map(e => ({ x: px(e.baseX), y: e.surfaceY })),
      swarms: [],
      triggers: [],
      start: px(opts.startX != null ? opts.startX : PHYS.startX),
      goal: px(opts.goalX != null ? opts.goalX : level.flag.targetX)
    };
    for (const sw of level.swarms) view.swarms.push({ x: px(sw.x) });
    // Trigger strips run in the direction of travel. A bird line arms inside a
    // 90px window after it (before it, when the trip goes right to left).
    for (const t of level.triggers) {
      if (t.type === 'airBird') view.triggers.push({ x: opts.mirror ? px(t.x) - Z.bird : px(t.x), w: Z.bird, pad: 2, type: t.type, line: px(t.x) });
      else view.triggers.push({ x: px(t.x), w: 0, pad: 30, type: t.type, line: px(t.x) });
    }
    view.toWorld = x => opts.mirror ? mx - x : x;
    return view;
  }

  // ---------------------------------------------------------------------------
  // Physics: one jump from rest, exactly as the engine steps the player
  // ---------------------------------------------------------------------------
  function simulate(view, x0, y0, tau, from) {
    const near = s => s.x + s.w > x0 - 80 && s.x < x0 + 320;
    const surfaces = view.surfaces.filter(near);
    const spikes = view.spikes.filter(s => s.c + s.w > x0 - 60 && s.c - s.w < x0 + 320);
    const coins = view.fakeCoins.filter(c => c.x > x0 - 60 && c.x < x0 + 320);
    const enemies = view.enemies.filter(e => e.x > x0 - 60 && e.x < x0 + 320);
    const swarms = view.swarms.filter(s => s.x > x0 - 80 && s.x < x0 + 320);
    const lines = view.triggers.filter(t => t.x + t.w > x0 - 60 && t.x < x0 + 320);
    const walk = !!from;
    let x = x0, y = y0, vx = walk ? PHYS.runSpeed : 0, vy = walk ? 0 : -PHYS.jumpVel;
    let t = 0, prevY;
    for (let f = 0; f < 170; f++) {
      if (!walk) vx = approach(vx, t < tau ? PHYS.runSpeed : 0, (f === 0 ? PHYS.accel : PHYS.airAccel) * DT);
      prevY = y;
      x += vx * DT;
      vy += PHYS.gravity * DT;
      y += vy * DT;
      t += DT;
      if (walk) {
        if (x - HW < from.x + from.w - 3) continue;   // still standing on the platform
      }
      // --- hazards along the arc
      const feet = y - 3, cx = x, cy = y - 28;
      for (const s of spikes) if (Math.abs(x - s.c) < s.w / 2 + HW - 3 && feet > GY - 36) return { why: 'spike' };
      for (const c of coins) if ((cx - c.x) * (cx - c.x) + (cy - c.y) * (cy - c.y) < 44 * 44) return { why: 'fakeCoin' };
      // enemy mid-lunge: up to 20px toward the player, 34px up, 13px box, 16px patrol
      for (const e of enemies) if (Math.abs(x - e.x) < 62 && feet > e.y - 66) return { why: 'enemy' };
      for (const s of swarms) if (Math.abs(x - s.x) < Z.swarm && y > GY - 150) return { why: 'swarm' };
      for (const l of lines) if (x > l.x - l.pad && x < l.x + l.w + l.pad) return { why: 'trigger-in-air' };
      // --- landing (highest surface crossed from above). A landing that only
      // just clears (or only just reaches) an edge is rejected: one frame of
      // timing slack in the real engine would change the outcome.
      if (vy > 0) {
        let best = null;
        for (const s of surfaces) {
          const top = s.y - (s.vAmp || 0);
          const l = s.x - (s.amp || 0), r = s.x + s.w + (s.amp || 0);
          if (prevY <= top + 4 && y >= top) {
            if (x + HW > l + 3 && x - HW < r - 3) { if (!best || top < best.y) best = s; }
            else if (x + HW > l + 3 - EDGE && x - HW < r - 3 + EDGE && (!best || top < best.y)) return { why: 'edge-landing', surface: s };
          }
        }
        if (best) {
          const bl = best.x - (best.amp || 0), br = best.x + best.w + (best.amp || 0);
          if (x + HW < bl + 3 + EDGE || x - HW > br - 3 - EDGE) return { why: 'edge-landing', surface: best };
          if (best.mover || best.collapse) return { why: 'unreliable-landing', surface: best };
          return { land: best, x, y: best.y, vx };
        }
      }
      if (y > GY + 40) return { why: 'pit' };
    }
    return { why: 'timeout' };
  }

  // ---------------------------------------------------------------------------
  // Graph
  // ---------------------------------------------------------------------------
  // room for the touchdown slide (vx decays at 3600), or enough width to brake just before landing
  function roomFor(tn, x, vx) {
    if (x + vx * vx / 7200 + 8 <= tn.hi) return true;
    return tn.hi - tn.lo >= 70 && x >= tn.lo + 40 && x <= tn.hi + 4;
  }

  function buildGraph(view) {
    const { surfaces } = view;
    const blocksOf = s => {
      const bl = [];
      if (s.kind === 'g') {
        for (const z of view.spikes) if (z.c > s.x && z.c < s.x + s.w) bl.push({ a: z.c - z.w / 2 - Z.spike, b: z.c + z.w / 2 + Z.spike, sub: 'spike' });
        for (const e of view.enemies) if (e.y === s.y && e.x > s.x && e.x < s.x + s.w) bl.push({ a: e.x - Z.enemy, b: e.x + Z.enemy, sub: 'enemy' });
        for (const w of view.swarms) if (w.x > s.x && w.x < s.x + s.w) bl.push({ a: w.x - Z.swarm, b: w.x + Z.swarm, sub: 'swarm' });
      }
      for (const e of view.enemies) if (s.kind === 'p' && e.y === s.y && e.x > s.x && e.x < s.x + s.w) bl.push({ a: e.x - Z.enemy, b: e.x + Z.enemy, sub: 'enemy' });
      for (const t of view.triggers) if (t.x - t.pad > s.x && t.x + t.w + t.pad < s.x + s.w) bl.push({ a: t.x - t.pad, b: t.x + t.w + t.pad, sub: t.type, t });
      return bl.sort((p, q) => p.a - q.a);
    };
    const nodes = [];
    for (const s of surfaces) {
      if (s.mover || s.collapse) continue;
      const bl = blocksOf(s);
      // the engine keeps the player on a surface while the player's box still
      // overlaps it: the centre may hang up to ~14px past either edge
      let cur = s.x - 6;
      let end = s.x + s.w + 6;
      // ... unless a fake block continues the ground there: stepping that far means stepping on it
      if (s.kind === 'g') for (const f of view.fakes) {
        if (Math.abs(f.x - (s.x + s.w)) < 1) end = Math.min(end, f.x - 15);
        if (Math.abs(f.x + f.w - s.x) < 1) cur = Math.max(cur, f.x + f.w + 15);
      }
      const parts = [];
      for (const b of bl) {
        if (b.b <= cur || b.a >= end) continue;
        if (b.a > cur) parts.push([cur, Math.min(b.a, end)]);
        cur = Math.max(cur, b.b);
      }
      if (cur < end) parts.push([cur, end]);
      for (const [lo, hi] of parts) {
        if (hi - lo < 20) continue;
        nodes.push({ id: nodes.length, s, lo, hi });
      }
    }
    // landing may overlap a surface by as little as the player half-width, so
    // positions up to 16px before an interval still count as standing there
    const nodeAt = (s, x) => nodes.find(n => n.s === s && x >= n.lo - 16 && x <= n.hi + 4) || null;
    const edges = Array.from({ length: nodes.length }, () => []);
    for (const n of nodes) {
      const variants = [Infinity, 0.30, 0.45];
      const best = new Map();
      for (let xs = n.lo; ; xs += 16) {
        const x0 = Math.min(xs, n.hi);
        for (const tau of variants) {
          const r = simulate(view, x0, n.s.y, tau, false);
          if (!r.land) continue;
          const tn = nodeAt(r.land, r.x);
          if (!tn || tn === n) continue;
          // a human lets go at touchdown and slides to a stop: that slide must stay inside the safe
          // interval — or the landing is far enough into a wide interval to brake just before touchdown
          if (!roomFor(tn, r.x, r.vx)) continue;
          const key = tn.id + ':' + tau;
          if (r.x < tn.lo) r.x = tn.lo;
          const score = Math.abs(r.x - (tn.lo + tn.hi) / 2);
          if (!best.has(key) || best.get(key).score > score) best.set(key, { score, e: { kind: 'jump', from: n.id, to: tn.id, x0, tau, lx: r.x, lvx: r.vx } });
        }
        if (xs >= n.hi) break;
      }
      // walking off the right edge of a platform
      if (n.s.kind === 'p' && n.hi >= n.s.x + n.s.w - 12) {
        const r = simulate(view, n.hi, n.s.y, 0, n.s);
        const tn = r.land ? nodeAt(r.land, r.x) : null;
        if (tn && tn !== n && roomFor(tn, r.x, r.vx)) best.set('drop:' + tn.id, { e: { kind: 'drop', from: n.id, to: tn.id, x0: n.hi, lx: r.x, lvx: r.vx } });
      }
      for (const v of best.values()) edges[n.id].push(v.e);
    }
    // one-shot traps: cross the strip on foot, then wait for it to play out
    const waits = [];
    for (const s of surfaces) {
      const strips = [];
      for (const t of view.triggers) if (t.x - t.pad > s.x && t.x + t.w + t.pad < s.x + s.w) strips.push({ a: t.x - t.pad, b: t.x + t.w + t.pad, sub: t.type, t });
      if (s.kind === 'g') for (const w of view.swarms) if (w.x - Z.swarm > s.x && w.x + Z.swarm < s.x + s.w) strips.push({ a: w.x - Z.swarm, b: w.x + Z.swarm, sub: 'swarm', w });
      for (const st of strips) {
        const L = nodes.find(n => n.s === s && Math.abs(n.hi - st.a) < 1.5);
        const R = nodes.find(n => n.s === s && Math.abs(n.lo - st.b) < 1.5);
        if (!L || !R) continue;
        const clash = view.spikes.some(z => z.c > st.a - 30 && z.c < st.b + 30) ||
          view.enemies.some(e => e.y === s.y && e.x > st.a - 70 && e.x < st.b + 70) ||
          view.swarms.some(w => w !== st.w && w.x > st.a - 160 && w.x < st.b + 160) ||
          view.triggers.some(t => t !== st.t && t.x + t.w > st.a - 120 && t.x < st.b + 120);
        let ok = !clash;
        if (ok && st.sub === 'airBird') ok = s.x + s.w >= st.t.line + 130;   // room to stop and duck
        if (ok) { edges[L.id].push({ kind: 'wait', from: L.id, to: R.id, sub: st.sub, a: st.a, b: st.b, line: st.t ? st.t.line : st.w.x }); waits.push(st); }
      }
    }
    return { nodes, edges, waits };
  }

  // ---------------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------------
  function solve(level, opts) {
    opts = opts || {};
    const view = makeView(level, opts);
    const g = buildGraph(view);
    const { nodes, edges } = g;
    const start = nodes.find(n => n.s.kind === 'g' && view.start >= n.lo - 4 && view.start <= n.hi + 4);
    const goals = nodes.filter(n => n.s.kind === 'g' && view.goal >= n.lo - 4 && view.goal <= n.hi + 4);
    const errors = [];
    if (!start) return { ok: false, errors: ['start is not on safe ground'], view, nodes, edges };
    if (!goals.length) return { ok: false, errors: ['goal is not on safe ground'], view, nodes, edges };

    // 1. the ground-only route. A jump may land on a steady floating step and
    //    walk off its far edge (a "hop") — that still never leaves the ground
    //    route at the mercy of a trap, so it counts as ground.
    const isGoal = n => goals.includes(n);
    const hops = nodes.map(() => []);
    for (const n of nodes) {
      if (n.s.kind !== 'g') continue;
      for (const e1 of edges[n.id]) {
        const P = nodes[e1.to];
        if (P.s.kind !== 'p') continue;
        if (e1.lx + e1.lvx * e1.lvx / 7200 + 8 > P.hi) continue;   // landing on the step must leave room to stop on it
        for (const e2 of edges[P.id]) if (nodes[e2.to].s.kind === 'g') hops[n.id].push({ to: e2.to, via: P.id, x0: e1.x0, tau: e1.tau, x1: e2.x0, tau1: e2.tau, kind1: e2.kind });
      }
    }
    let groundPath = null;
    {
      const prev = new Map([[start, null]]);
      const q = [start];
      while (q.length) {
        const n = q.shift();
        if (isGoal(n) && n !== start) {
          groundPath = [];
          for (let c = n; c; c = prev.get(c) ? prev.get(c).from : null) groundPath.unshift({ id: c.id, hop: (prev.get(c) || {}).hop || null });
          break;
        }
        const push = (to, hop) => { if (!prev.has(nodes[to])) { prev.set(nodes[to], { from: n, hop }); q.push(nodes[to]); } };
        for (const e of edges[n.id]) if (nodes[e.to].s.kind === 'g') push(e.to, null);
        for (const h of hops[n.id]) push(h.to, h);
      }
    }
    if (!groundPath) errors.push('routes: no clear ground-only route');
    if (view.triggers.length && !g.waits.some(x => x.sub !== 'swarm')) errors.push('routes: a trigger cannot be waited out safely');
    for (const w of view.swarms) {
      if (!g.waits.some(x => x.sub === 'swarm' && Math.abs(x.w.x - w.x) < 1)) errors.push('routes: swarm has no safe waiting spot');
    }

    // 2. routes through floating platforms: a route qualifies when it leaps
    //    from one floating step to another (it really travels by air); one
    //    route per first such step, so the routes branch apart.
    const routes = [];
    const banned = new Set();
    let steps = 0, abort = false;
    (function dfs(n, path, firstQ) {
      if (abort || routes.length >= 40) return;
      if (++steps > MAX_STEPS) { abort = true; return; }
      if (firstQ != null && banned.has(firstQ)) return;
      if (isGoal(n) && n !== start) {
        if (firstQ != null && !banned.has(firstQ)) { banned.add(firstQ); routes.push({ moves: path.map(c => c.id) }); }
        return;
      }
      for (const e of edges[n.id]) {
        const to = nodes[e.to];
        if (path.includes(to)) continue;
        const fq = firstQ != null ? firstQ : (n.s.kind === 'p' && e.kind === 'jump' ? n.id : null);
        path.push(to);
        dfs(to, path, fq);
        path.pop();
      }
    })(start, [start], null);
    const picked = routes.slice(0, 2);
    if (picked.length < 2) errors.push(`routes: only ${picked.length} platform route(s) besides the ground route`);
    const out = [];
    if (groundPath) {
      const r = { moves: groundPath.map(c => c.id) };
      r.steps = [];
      for (let i = 0; i < groundPath.length - 1; i++) {
        const a = groundPath[i], b = groundPath[i + 1], to = nodes[b.id];
        const e = b.hop ? { kind: 'hop', x0: b.hop.x0, tau: b.hop.tau, via: b.hop.via, x1: b.hop.x1, tau1: b.hop.tau1, kind1: b.hop.kind1 } : edges[a.id].find(e => e.to === b.id);
        r.steps.push(Object.assign({ from: a.id, to: b.id }, e, { lo: to.lo, hi: to.hi, fy: nodes[a.id].s.y, ty: to.s.y }));
      }
      out.push(r);
    }
    out.push(...picked);
    for (const r of out) {
      if (!r.steps) {
        r.steps = [];
        for (let i = 0; i < r.moves.length - 1; i++) {
          const e = edges[r.moves[i]].find(e => e.to === r.moves[i + 1]);
          const to = nodes[e.to];
          r.steps.push(Object.assign({}, e, { lo: to.lo, hi: to.hi, fy: nodes[e.from].s.y, ty: to.s.y }));
        }
      }
    }
    const X = view.toWorld;
    out.forEach(r => {
      for (const st of r.steps) {
        const lo = st.lo, hi = st.hi;
        st.x0 = X(st.x0);                        // take-off (jump / hop) or edge (drop), world x
        if (st.x1 != null) st.x1 = X(st.x1);      // hop: second take-off on the step, world x
        st.lo = Math.min(X(lo), X(hi)); st.hi = Math.max(X(lo), X(hi));   // landing interval, world x
        if (st.kind === 'wait') { st.a = X(st.a); st.b = X(st.b); st.line = X(st.line); }
      }
      r.dir = view.mirror ? -1 : 1;
      r.groundOnly = r.moves.every(id => nodes[id].s.kind === 'g') || !!r.steps.find(s => s.kind === 'hop');
      r.platforms = r.moves.filter(id => nodes[id].s.kind === 'p').length;
      delete r.moves;
    });
    return { ok: errors.length === 0, errors, routes: out, view, nodes, edges, groundPath };
  }

  DTA.Routes = { solve, makeView, simulate };
})(typeof window !== 'undefined' ? window : globalThis);
