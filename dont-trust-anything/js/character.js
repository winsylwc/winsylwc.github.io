/* Don't Trust Anything! — plush-style animal character renderer (vector, no assets) */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const U = DTA.Util;
  const OUT = 'rgba(74,46,64,0.34)';
  const OUT_SOFT = 'rgba(74,46,64,0.2)';

  const SPECIES = {
    cat: {
      base: '#F6B26B', light: '#FFE0B8', dark: '#D98C4A', belly: '#FFF3E2', muzzle: '#FFF6EA',
      innerEar: '#FFC1CE', nose: '#E8778C', eye: '#3A2A34', mouth: '#7A4A50', tail: '#F6B26B', hatY: -79
    },
    dog: {
      base: '#D9A066', light: '#F5D2A7', dark: '#B47B47', belly: '#FBEBD5', muzzle: '#FFF0DD',
      innerEar: '#E9B7A0', earInner: '#C98F70', saddle: '#B47B47', nose: '#5B3B34', eye: '#3A2A2A', mouth: '#6E4438', ear: '#A97043', tail: '#D9A066', hatY: -79
    },
    raccoon: {
      base: '#9AA5B5', light: '#CCD4E0', dark: '#6F7A8C', belly: '#EDF1F7', muzzle: '#F8FAFD',
      innerEar: '#F3C3CF', earDark: '#4E586C', nose: '#3F3A48', eye: '#2F2B3A', mouth: '#4A4254', mask: '#4E586C', tail: '#9AA5B5', hatY: -79
    },
    penguin: {
      base: '#586890', light: '#8194BC', dark: '#3A4668', belly: '#FFFFFF', muzzle: '#FFFFFF',
      innerEar: '#FFC1CE', cap: '#3A4668', nose: '#FFA94D', eye: '#2B2D42', mouth: '#B96A2A', beak: '#FFA94D', beakDark: '#E58A2E', feet: '#FFA94D', hatY: -79
    },
    koala: {
      base: '#AEB7C4', light: '#D8DFE8', dark: '#8893A3', belly: '#F0F3F8', muzzle: '#C9D1DC',
      innerEar: '#F7C6D3', nose: '#5A5361', eye: '#332F3C', mouth: '#5A5361', ear: '#AEB7C4', hatY: -80
    },
    sheep: {
      base: '#FFF5E6', light: '#FFFFFF', dark: '#E8D4BC', belly: '#FFF9F0', muzzle: '#FBEADB',
      face: '#F4D7BE', innerEar: '#F5BFC6', nose: '#C9838F', eye: '#3A2A2A', mouth: '#9A6470', horn: '#E3BE8A', hoof: '#B88E6C', hatY: -85
    },
    redpanda: {
      base: '#E27C5F', light: '#F8B49A', dark: '#B8573F', belly: '#FFF2E8', muzzle: '#FFF7EF',
      innerEar: '#FFC3C9', earInner: '#8B4438', nose: '#4C2E2E', eye: '#2F2528', mouth: '#6A3B36', mask: '#7A3A35', white: '#FFF4E8', tail: '#E27C5F', hatY: -79
    },
    fox: {
      base: '#F28C4B', light: '#FFC28E', dark: '#C9652E', belly: '#FFF6EC', muzzle: '#FFF9F2',
      innerEar: '#FFD0C2', nose: '#4C2F2B', eye: '#332528', mouth: '#6B4034', darkTip: '#5B3A35', white: '#FFFFFF', tail: '#F28C4B', hatY: -79
    },
    rabbit: {
      base: '#FFF0F3', light: '#FFFFFF', dark: '#F0CEDA', belly: '#FFFFFF', muzzle: '#FFFFFF',
      innerEar: '#FFB8CB', nose: '#F07A98', eye: '#3A2A34', mouth: '#B06A80', tail: '#FFFFFF', hatY: -79
    },
    wolf: {
      base: '#7F8FA8', light: '#B8C4D6', dark: '#5A6880', belly: '#E9EEF5', muzzle: '#F0F4FA',
      innerEar: '#E5B7C6', earInner: '#C9B4C0', ruff: '#D8E0EC', iris: '#D8A54A', nose: '#3E3B4A', eye: '#2A2B3A', mouth: '#4E4C60', white: '#F2F6FB', tail: '#7F8FA8', hatY: -79
    },
    deer: {
      base: '#D9A373', light: '#F5D2AD', dark: '#B27A4C', belly: '#FFF3E1', muzzle: '#FFF8EE',
      innerEar: '#F7C3C8', nose: '#5A3A32', eye: '#33272A', mouth: '#7A4C40', antler: '#B9814E', white: '#FFF8EE', tail: '#D9A373', hatY: -79
    }
  };

  function lin(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    return g;
  }
  function rad(ctx, x0, y0, r0, x1, y1, r1, stops) {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    return g;
  }
  function fill(ctx, style, stroke, lw) {
    ctx.fillStyle = style;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function stroke(ctx, style, lw, cap) {
    ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function colorInfo(hex) {
    return { base: hex, light: U.shade(hex, 0.4), dark: U.shade(hex, -0.26), deep: U.shade(hex, -0.42) };
  }

  // ===========================================================================
  // Off-screen 3D shading buffers (plush figure is painted into a buffer, then
  // receives key light / rim light / ambient occlusion before compositing)
  // ===========================================================================
  const PADX = 84, PADY = 128, PADB = 18;
  const BOXW = PADX * 2, BOXH = PADY + PADB;
  let bufBody = null, bufTint = null;

  function prepBuf(cv, w, h) {
    if (!cv) cv = document.createElement('canvas');
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return cv;
  }

  function drawContactShadow(ctx, bob) {
    const lift = Math.min(1, Math.abs(bob) * 0.16);
    ctx.save();
    ctx.translate(0, 2.5);
    ctx.scale(1, 0.30);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
    g.addColorStop(0, `rgba(46,26,70,${0.40 - lift * 0.12})`);
    g.addColorStop(0.42, `rgba(46,26,70,${0.22 - lift * 0.08})`);
    g.addColorStop(0.78, 'rgba(46,26,70,0.07)');
    g.addColorStop(1, 'rgba(46,26,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 36 - lift * 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function applyPlushLighting(bctx, k, ls) {
    bctx.save();
    bctx.setTransform(k, 0, 0, k, PADX * k, PADY * k);
    bctx.globalCompositeOperation = 'source-atop';
    // 1) key light from upper-left: warm highlight fading into cool shade
    let g = bctx.createLinearGradient(-58 * ls, -122, 40 * ls, 8);
    g.addColorStop(0, 'rgba(255,251,238,0.34)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.60, 'rgba(84,54,116,0.03)');
    g.addColorStop(1, 'rgba(68,40,104,0.26)');
    bctx.fillStyle = g; bctx.fillRect(-PADX, -PADY, BOXW, BOXH);
    // 2) rim light hugging the shadow-side edge (+x side, mirrored with facing)
    g = bctx.createLinearGradient(4 * ls, 0, 46 * ls, 0);
    g.addColorStop(0, 'rgba(255,244,220,0)');
    g.addColorStop(0.62, 'rgba(255,244,220,0.10)');
    g.addColorStop(1, 'rgba(255,244,220,0.42)');
    bctx.fillStyle = g; bctx.fillRect(-PADX, -PADY, BOXW, BOXH);
    // 3) soft specular sheen on the upper body / forehead
    g = bctx.createRadialGradient(-10 * ls, -84, 2, -10 * ls, -84, 46);
    g.addColorStop(0, 'rgba(255,255,255,0.20)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = g; bctx.fillRect(-64, -132, 128, 96);
    // 4) ground bounce / ambient occlusion at the feet
    g = bctx.createLinearGradient(0, -24, 0, 8);
    g.addColorStop(0, 'rgba(74,46,106,0)');
    g.addColorStop(1, 'rgba(74,46,106,0.32)');
    bctx.fillStyle = g; bctx.fillRect(-PADX, -30, BOXW, 50);
    // 5) spherical form shading — the plush reads as a rounded volume rather
    //    than a flat sticker: everything away from the upper-left falls off.
    g = bctx.createRadialGradient(-8 * ls, -68, 12, -2 * ls, -60, 92);
    g.addColorStop(0, 'rgba(255,246,226,0.10)');
    g.addColorStop(0.52, 'rgba(90,54,120,0)');
    g.addColorStop(0.82, 'rgba(74,42,108,0.10)');
    g.addColorStop(1, 'rgba(62,34,96,0.26)');
    bctx.fillStyle = g; bctx.fillRect(-PADX, -PADY, BOXW, BOXH);
    // 6) warm subsurface scatter on the cheek/forehead facing the key light
    g = bctx.createRadialGradient(-16 * ls, -72, 1, -16 * ls, -72, 30);
    g.addColorStop(0, 'rgba(255,214,168,0.16)');
    g.addColorStop(0.6, 'rgba(255,222,188,0.05)');
    g.addColorStop(1, 'rgba(255,222,188,0)');
    bctx.fillStyle = g; bctx.fillRect(-48, -104, 64, 64);
    bctx.restore();
  }

  function paintCharacter(ctx, look, sp, cfg, t, pose, dead, headHex, neckHex, bob) {
    const head = look.head || {};
    const neck = look.neck || {};
    ctx.translate(0, bob * 0.35);
    if (neck.on !== false && neck.id === 'cape') drawCapeBack(ctx, neckHex, t, pose);
    drawTail(ctx, sp, cfg, t, pose, look);
    drawFeet(ctx, sp, cfg, t, pose);
    ctx.save();
    ctx.translate(0, bob * 0.65);
    drawBody(ctx, sp, cfg, t, pose, look);
    drawArms(ctx, sp, cfg, t, pose);
    ctx.restore();
    ctx.save();
    ctx.translate(0, bob);
    drawHead(ctx, sp, cfg, t, dead, pose, look);
    ctx.restore();
    if (neck.on !== false) drawNeck(ctx, neck.id, neckHex, t, pose, cfg);
    if (head.on !== false) drawHeadAcc(ctx, head.id, headHex, t, cfg);
  }

  // ===========================================================================
  // Tail / back parts
  // ===========================================================================
  function drawTail(ctx, sp, cfg, t, pose, look) {
    const wag = Math.sin(t * 3.1 + 0.5) * 0.14 + (pose === 'run' ? Math.sin(t * 12) * 0.1 : 0);
    ctx.save();
    ctx.translate(-13, -24);
    if (sp === 'cat') {
      ctx.rotate(wag);
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(-14, 0, -28, -10, -26, -28);
      stroke(ctx, OUT, 12.5, 'round');
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.bezierCurveTo(-14, 0, -28, -10, -26, -28);
      stroke(ctx, lin(ctx, 0, 0, -26, -28, [[0, cfg.dark], [0.45, cfg.base], [1, cfg.light]]), 9.5, 'round');
      ctx.save(); ctx.globalAlpha = 0.55;
      [[-15, -6], [-22, -14], [-26, -22]].forEach(p => { U.ellipse(ctx, p[0], p[1], 2.2, 5, 0.7); fill(ctx, cfg.dark); });
      ctx.restore();
    } else if (sp === 'dog') {
      // Tang dog: a curved, upward-carried sickle tail, one continuous shape.
      ctx.rotate(Math.sin(t * 9) * 0.28);
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.bezierCurveTo(-12, 9, -25, 1, -26, -12);
      ctx.bezierCurveTo(-27, -20, -23, -25, -18, -24);
      ctx.bezierCurveTo(-22, -18, -19, -8, 4, -4);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, 6, -26, -24, [[0, cfg.dark], [0.5, cfg.base], [1, cfg.light]]), OUT, 1.5);
      U.ellipse(ctx, -21, -21, 4.2, 3.4, -0.4); fill(ctx, cfg.light, null);
    } else if (sp === 'fox') {
      // Fox: a huge low-sweeping brush with a clean white tip.
      ctx.rotate(wag);
      ctx.beginPath();
      ctx.moveTo(3, 5);
      ctx.bezierCurveTo(-14, 8, -34, 2, -45, -16);
      ctx.bezierCurveTo(-52, -30, -45, -43, -35, -40);
      ctx.bezierCurveTo(-28, -38, -26, -25, -20, -15);
      ctx.bezierCurveTo(-13, -4, -3, -6, 6, -7);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, 4, -46, -38, [[0, cfg.dark], [0.42, cfg.base], [1, cfg.light]]), OUT, 1.5);
      ctx.save();
      ctx.beginPath(); U.ellipse(ctx, -39, -31, 11, 12, -0.5); ctx.clip();
      ctx.beginPath(); U.ellipse(ctx, -38, -30, 12, 13, -0.5); fill(ctx, cfg.white, null);
      ctx.restore();
      U.ellipse(ctx, -40, -32, 5, 4, -0.5); fill(ctx, 'rgba(255,255,255,0.75)');
    } else if (sp === 'wolf') {
      // Wolf: a thicker, straighter drooping tail, no white tip.
      ctx.rotate(wag * 0.5);
      ctx.beginPath();
      ctx.moveTo(3, 5);
      ctx.bezierCurveTo(-13, 10, -28, 8, -38, -2);
      ctx.bezierCurveTo(-45, -9, -44, -19, -37, -21);
      ctx.bezierCurveTo(-31, -22, -28, -12, -21, -7);
      ctx.bezierCurveTo(-13, -2, -3, -6, 6, -7);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, 6, -40, -18, [[0, cfg.dark], [0.5, cfg.base], [1, cfg.light]]), OUT, 1.5);
      ctx.save(); ctx.beginPath(); U.ellipse(ctx, -38, -12, 8, 10, -0.5); ctx.clip();
      U.ellipse(ctx, -39, -13, 9, 11, -0.5); fill(ctx, cfg.ruff || cfg.light, null); ctx.restore();
    } else if (sp === 'raccoon' || sp === 'redpanda') {
      // One continuous bushy tail; rings are soft bands clipped inside it,
      // never a row of separate circles.
      ctx.rotate(wag * 0.8);
      ctx.beginPath();
      ctx.moveTo(3, 6);
      ctx.bezierCurveTo(-11, 9, -25, 3, -34, -9);
      ctx.bezierCurveTo(-43, -22, -42, -37, -34, -41);
      ctx.bezierCurveTo(-27, -44, -24, -32, -26, -24);
      ctx.bezierCurveTo(-20, -9, -9, -6, 5, -7);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, 6, -40, -40, [[0, cfg.dark], [0.45, cfg.base], [1, cfg.light]]), OUT, 1.5);
      ctx.save(); ctx.clip();
      const ringColor = sp === 'raccoon' ? cfg.mask : cfg.mask;
      [[-5, 0, 0.72], [-12, -1, 0.85], [-19, -6, 1.0], [-26, -14, 1.25], [-32, -24, 1.55], [-36, -34, 1.85]].forEach(r => {
        ctx.save(); ctx.translate(r[0], r[1]); ctx.rotate(r[2]);
        U.ellipse(ctx, 0, 0, 3.6, 13, 0); fill(ctx, U.rgba(ringColor, 0.78));
        ctx.restore();
      });
      // soft volume shading along the tail
      const sh = ctx.createLinearGradient(-6, -2, -38, -38);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, U.rgba(cfg.dark, 0.28));
      ctx.fillStyle = sh; ctx.fillRect(-50, -50, 60, 60);
      ctx.restore();
      U.ellipse(ctx, -35, -38, 5, 4, -0.5); fill(ctx, cfg.light, null);
    } else if (sp === 'rabbit') {
      ctx.rotate(wag * 0.5);
      U.circle(ctx, -8, 4, 8.5);
      fill(ctx, rad(ctx, -11, 1, 1, -8, 4, 9, [[0, '#FFFFFF'], [1, cfg.dark]]), OUT, 1.4);
    } else if (sp === 'sheep') {
      // A single wool teardrop instead of stacked balls.
      ctx.rotate(wag * 0.4);
      ctx.beginPath();
      ctx.moveTo(-2, 8); ctx.bezierCurveTo(-12, 8, -18, 0, -16, -8);
      ctx.bezierCurveTo(-14, -15, -6, -14, -3, -7);
      ctx.bezierCurveTo(0, -1, 2, 3, -2, 8); ctx.closePath();
      fill(ctx, rad(ctx, -12, -6, 1, -9, 0, 12, [[0, '#FFFFFF'], [1, '#EEDCC6']]), OUT_SOFT, 1.3);
    } else if (sp === 'koala') {
      U.circle(ctx, -8, 4, 5.5); fill(ctx, cfg.light, OUT, 1.3);
    } else if (sp === 'deer') {
      ctx.rotate(wag * 0.5);
      U.ellipse(ctx, -8, 0, 6, 8.5, 0.5); fill(ctx, cfg.base, OUT, 1.3);
      U.ellipse(ctx, -10, 3, 3.5, 5, 0.5); fill(ctx, cfg.white, null);
    }
    ctx.restore();
  }

  function drawCapeBack(ctx, hex, t, pose) {
    const c = colorInfo(hex);
    const sway = Math.sin(t * 3 + (pose === 'run' ? 2 : 0)) * 2.5;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-14, -43);
    ctx.bezierCurveTo(-26, -34, -35 + sway * 0.4, -14, -31 + sway, 2);
    ctx.quadraticCurveTo(-8 + sway, 8, 16 + sway * 0.6, 3);
    ctx.bezierCurveTo(24, -14, 22, -34, 15, -43);
    ctx.closePath();
    fill(ctx, lin(ctx, -20, -40, 20, 5, [[0, c.light], [0.45, c.base], [1, c.dark]]), OUT, 1.5);
    // fold lines
    ctx.beginPath(); ctx.moveTo(-9, -32); ctx.quadraticCurveTo(-14, -12, -13 + sway * 0.5, 0);
    stroke(ctx, U.rgba(c.deep, 0.28), 1.6);
    ctx.beginPath(); ctx.moveTo(7, -32); ctx.quadraticCurveTo(10, -14, 9 + sway * 0.4, -1);
    stroke(ctx, U.rgba(c.deep, 0.22), 1.6);
    ctx.restore();
  }

  // ===========================================================================
  // Legs & body
  // ===========================================================================
  function drawFeet(ctx, sp, cfg, t, pose) {
    let lx = -9, ly = -4, rx = 9, ry = -4, tiltL = 0, tiltR = 0;
    if (pose === 'run') {
      const ph = t * 15;
      const s = Math.sin(ph), c2 = Math.cos(ph);
      lx = -8 + s * 6; ly = -4 - Math.max(0, c2) * 4.5; tiltL = s * 0.25;
      rx = 9 - s * 6; ry = -4 - Math.max(0, -c2) * 4.5; tiltR = -s * 0.25;
    } else if (pose === 'jump') {
      lx = -9; ly = -6; rx = 10; ry = -9; tiltL = -0.35; tiltR = 0.3;
    } else if (pose === 'fall') {
      lx = -11; ly = -2; rx = 12; ry = -3; tiltL = -0.15; tiltR = 0.15;
    } else if (pose === 'cheer') {
      const b = Math.abs(Math.sin(t * 7)) * 2;
      ly = -4 - b; ry = -4 - b;
    } else {
      const b = Math.sin(t * 2.3) * 0.6;
      ly = -4 + b * 0.5; ry = -4 - b * 0.5;
    }
    const footFill = sp === 'penguin' ? lin(ctx, 0, -8, 0, 2, [[0, '#FFC06B'], [1, cfg.feet]])
      : sp === 'sheep' ? lin(ctx, 0, -8, 0, 2, [[0, '#D2A983'], [1, cfg.hoof]])
      : lin(ctx, 0, -9, 0, 2, [[0, cfg.light], [0.5, cfg.base], [1, cfg.dark]]);
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(tiltL); U.ellipse(ctx, 0, 0, 8.5, 5.4, 0); fill(ctx, footFill, OUT, 1.4); ctx.restore();
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(tiltR); U.ellipse(ctx, 0, 0, 8.5, 5.4, 0); fill(ctx, footFill, OUT, 1.4); ctx.restore();
  }

  function drawBody(ctx, sp, cfg, t, pose, look) {
    const breathe = pose === 'idle' ? 1 + Math.sin(t * 2.3) * 0.012 : 1;
    if (sp === 'sheep') {
      // cloud-like wool body
      ctx.save();
      ctx.translate(0, -27);
      ctx.scale(1, breathe);
      const puffs = [[0, -8, 18], [-14, -2, 14], [14, -2, 14], [-9, 9, 13.5], [9, 9, 13.5], [0, 1, 18], [-17, -11, 10], [17, -11, 10]];
      puffs.forEach(p => { U.circle(ctx, p[0], p[1], p[2] + 1.3); fill(ctx, OUT, null); });
      puffs.forEach(p => {
        U.circle(ctx, p[0], p[1], p[2]);
        fill(ctx, rad(ctx, p[0] - p[2] * 0.3, p[1] - p[2] * 0.35, 1, p[0], p[1], p[2], [[0, '#FFFFFF'], [0.7, '#FFF8EC'], [1, '#EEDCC6']]), null);
      });
      puffs.slice(0, 5).forEach(p => { U.circle(ctx, p[0], p[1], p[2]); stroke(ctx, OUT_SOFT, 1.3); });
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(0, -27);
    ctx.scale(1, breathe);
    U.ellipse(ctx, 0, 0, 20.5, 22, 0);
    fill(ctx, rad(ctx, -7, -10, 2, 0, 4, 27, [[0, cfg.light], [0.55, cfg.base], [1, cfg.dark]]), OUT, 1.6);
    U.ellipse(ctx, 3, 3, 12.5, 15, 0);
    fill(ctx, sp === 'penguin'
      ? rad(ctx, 0, 0, 2, 2, 3, 18, [[0, '#FFFFFF'], [0.8, '#FFFFFF'], [1, '#E6ECF5']])
      : rad(ctx, 1, 1, 2, 3, 3, 16, [[0, cfg.belly], [0.8, cfg.belly], [1, U.mix(cfg.belly, cfg.dark, 0.2)]]), null);
    if (sp === 'deer') {
      ctx.save(); ctx.globalAlpha = 0.82;
      [[-9, -8, 2.6], [-2, -12, 2.1], [-4, -3, 1.9]].forEach(p => { U.circle(ctx, p[0], p[1], p[2]); fill(ctx, '#FFF8EE'); });
      ctx.restore();
    }
    if (sp === 'penguin') {
      U.ellipse(ctx, -2, -4, 5, 9, 0.2); fill(ctx, 'rgba(255,255,255,0.65)');
    }
    if (sp === 'dog') {
      // Tang dog saddle patch on the back
      U.ellipse(ctx, -2, -8, 15, 11, -0.1); fill(ctx, U.rgba(cfg.saddle, 0.42));
    }
    if (sp === 'redpanda') {
      // dark rusty chest/legs shading
      U.ellipse(ctx, 0, 14, 14, 6, 0); fill(ctx, U.rgba(cfg.dark, 0.28));
    }
    if (sp === 'wolf') {
      // pale shaggy ruff across the chest
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-6, -6); ctx.lineTo(0, -13);
      ctx.lineTo(6, -6); ctx.lineTo(14, -14); ctx.quadraticCurveTo(0, -2, -14, -14); ctx.closePath();
      fill(ctx, U.rgba(cfg.ruff, 0.75));
    }
    if (sp === 'raccoon' || sp === 'wolf') {
      ctx.beginPath(); ctx.moveTo(-5, -14); ctx.lineTo(1, -4); ctx.lineTo(6, -14); ctx.closePath(); fill(ctx, cfg.belly, null);
    }
    ctx.restore();
  }

  function drawArms(ctx, sp, cfg, t, pose) {
    if (sp === 'penguin') {
      const flap = pose === 'jump' || pose === 'cheer' ? -0.9 : pose === 'run' ? Math.sin(t * 15) * 0.3 : Math.sin(t * 2.3) * 0.08;
      [[-18, -31, 0.32 + flap], [20, -31, -0.32 - flap]].forEach(a => {
        ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(a[2]);
        U.ellipse(ctx, 0, 8, 6.2, 13.5, 0); fill(ctx, lin(ctx, -6, 0, 6, 20, [[0, cfg.light], [0.5, cfg.base], [1, cfg.dark]]), OUT, 1.4);
        ctx.restore();
      });
      return;
    }
    let la = 0.3, ra = -0.3, ly = -29, ry = -29;
    if (pose === 'run') { la = 0.3 + Math.sin(t * 15) * 0.55; ra = -0.3 - Math.sin(t * 15) * 0.55; }
    else if (pose === 'jump') { la = 2.1; ra = -2.1; ly = -31; ry = -31; }
    else if (pose === 'fall') { la = 1.2; ra = -1.2; }
    else if (pose === 'cheer') { la = 2.4 + Math.sin(t * 9) * 0.2; ra = -2.4 - Math.sin(t * 9) * 0.2; ly = -32; ry = -32; }
    else { la = 0.32 + Math.sin(t * 2.3) * 0.05; ra = -0.32 - Math.sin(t * 2.3) * 0.05; }
    if (sp === 'sheep') {
      [[-18, ly, la], [19, ry, ra]].forEach(a => {
        ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(a[2] * 0.4);
        U.circle(ctx, 0, 4, 7.2); fill(ctx, rad(ctx, -2, 1, 1, 0, 4, 8, [[0, '#FFFFFF'], [1, '#EEDCC6']]), OUT_SOFT, 1.2);
        ctx.restore();
      });
      return;
    }
    const armFill = (sp === 'redpanda' || sp === 'wolf') ? cfg.dark : cfg.base;
    ctx.save(); ctx.translate(-17, ly); ctx.rotate(la * 0.55);
    U.ellipse(ctx, 0, 5, 6.2, 9.2, 0); fill(ctx, lin(ctx, -5, 0, 5, 14, [[0, cfg.light], [0.6, armFill], [1, cfg.dark]]), OUT, 1.4);
    ctx.restore();
    ctx.save(); ctx.translate(19, ry); ctx.rotate(ra * 0.55);
    U.ellipse(ctx, 0, 5, 6.2, 9.2, 0); fill(ctx, lin(ctx, -5, 0, 5, 14, [[0, cfg.light], [0.6, armFill], [1, cfg.dark]]), OUT, 1.4);
    ctx.restore();
  }

  // ===========================================================================
  // Ears / head back parts
  // ===========================================================================
  function drawEarsBack(ctx, sp, cfg, t) {
    const wig = Math.sin(t * 2.2) * 0.03;
    if (sp === 'cat') {
      ctx.save(); ctx.translate(-15, -72); ctx.rotate(-0.12 + wig);
      ctx.beginPath(); ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-8, -12, 1, -18); ctx.quadraticCurveTo(9, -8, 10, 10); ctx.closePath();
      fill(ctx, lin(ctx, 0, -18, 0, 10, [[0, cfg.base], [1, cfg.dark]]), OUT, 1.5);
      ctx.beginPath(); ctx.moveTo(-5, 5); ctx.quadraticCurveTo(-4, -6, 0, -10); ctx.quadraticCurveTo(5, -4, 5, 6); ctx.closePath(); fill(ctx, cfg.innerEar);
      ctx.restore();
      ctx.save(); ctx.translate(14, -73); ctx.rotate(0.1 - wig);
      ctx.beginPath(); ctx.moveTo(-10, 9); ctx.quadraticCurveTo(-8, -11, 0, -18); ctx.quadraticCurveTo(10, -10, 11, 8); ctx.closePath();
      fill(ctx, lin(ctx, 0, -18, 0, 10, [[0, cfg.base], [1, cfg.dark]]), OUT, 1.5);
      ctx.beginPath(); ctx.moveTo(-5, 6); ctx.quadraticCurveTo(-4, -5, 0, -10); ctx.quadraticCurveTo(5, -5, 6, 5); ctx.closePath(); fill(ctx, cfg.innerEar);
      ctx.restore();
    } else if (sp === 'dog') {
      // Floppy drop ears: rounded flaps hanging from the top sides of the skull,
      // swinging slightly, with a darker crease along the fold.
      [[-16, -74, 0.46 + wig], [18, -74, -0.46 - wig]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]);
        ctx.beginPath();
        ctx.moveTo(-6, -5);
        ctx.bezierCurveTo(9, -8, 14, 4, 12, 20);
        ctx.bezierCurveTo(10, 34, -5, 35, -9, 24);
        ctx.bezierCurveTo(-12, 12, -11, 2, -6, -5);
        ctx.closePath();
        fill(ctx, lin(ctx, 0, -6, 0, 35, [[0, cfg.ear], [0.5, cfg.saddle], [1, U.shade(cfg.saddle, -0.22)]]), OUT, 1.6);
        ctx.beginPath(); ctx.moveTo(2, 2); ctx.quadraticCurveTo(5, 14, 1, 27);
        stroke(ctx, U.rgba(U.shade(cfg.saddle, -0.3), 0.45), 1.4);
        ctx.restore();
      });
    } else if (sp === 'raccoon') {
      // Rounded, dark-rimmed ears with a pale inner — the classic raccoon silhouette.
      [[-19, -71, -0.24 + wig], [19, -71, 0.24 - wig]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]);
        ctx.beginPath(); ctx.moveTo(-12, 10); ctx.quadraticCurveTo(-12, -12, 0, -19);
        ctx.quadraticCurveTo(12, -12, 12, 10); ctx.quadraticCurveTo(0, 14, -12, 10); ctx.closePath();
        fill(ctx, lin(ctx, 0, -19, 0, 12, [[0, cfg.earDark], [0.6, cfg.base], [1, cfg.dark]]), OUT, 1.6);
        ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-8, -7, 0, -12);
        ctx.quadraticCurveTo(8, -7, 8, 8); ctx.quadraticCurveTo(0, 11, -8, 8); ctx.closePath();
        fill(ctx, cfg.innerEar, null);
        U.ellipse(ctx, 0, -14, 8.5, 3.8, 0); fill(ctx, U.rgba(cfg.belly, 0.75));
        ctx.restore();
      });
    } else if (sp === 'fox') {
      [[-16, -72, -0.2 + wig, 1], [15, -73, 0.16 - wig, -1]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]); ctx.scale(e[3], 1);
        ctx.beginPath(); ctx.moveTo(-13, 10); ctx.quadraticCurveTo(-11, -17, 3, -27); ctx.quadraticCurveTo(13, -8, 14, 11); ctx.closePath();
        fill(ctx, lin(ctx, 0, -27, 0, 12, [[0, cfg.base], [0.65, cfg.base], [1, cfg.dark]]), OUT, 1.5);
        ctx.beginPath(); ctx.moveTo(-2, -19); ctx.quadraticCurveTo(1, -24, 3, -27); ctx.quadraticCurveTo(7, -20, 8, -14); ctx.quadraticCurveTo(2, -17, -2, -19); ctx.closePath();
        fill(ctx, cfg.darkTip, null);
        ctx.beginPath(); ctx.moveTo(-6, 7); ctx.quadraticCurveTo(-5, -9, 1, -14); ctx.quadraticCurveTo(7, -5, 8, 7); ctx.closePath();
        fill(ctx, '#FFE2D2');
        ctx.restore();
      });
    } else if (sp === 'wolf') {
      // Broad, shorter triangular ears — clearly canine, not a recoloured fox.
      [[-19, -70, -0.3 + wig, 1], [18, -70, 0.3 - wig, -1]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]); ctx.scale(e[3], 1);
        ctx.beginPath(); ctx.moveTo(-13, 11); ctx.quadraticCurveTo(-12, -9, 1, -20);
        ctx.quadraticCurveTo(13, -8, 13, 11); ctx.quadraticCurveTo(0, 15, -13, 11); ctx.closePath();
        fill(ctx, lin(ctx, 0, -20, 0, 12, [[0, cfg.light], [0.5, cfg.base], [1, cfg.dark]]), OUT, 1.6);
        ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-7, -6, 1, -13);
        ctx.quadraticCurveTo(8, -5, 9, 8); ctx.quadraticCurveTo(0, 11, -8, 8); ctx.closePath();
        fill(ctx, cfg.earInner, null);
        // shaggy inner tuft
        ctx.beginPath(); ctx.moveTo(-4, 5); ctx.quadraticCurveTo(-2, -4, 1, -10);
        ctx.quadraticCurveTo(3, -2, 5, 6); ctx.closePath(); fill(ctx, U.rgba(cfg.ruff, 0.62));
        ctx.restore();
      });
    } else if (sp === 'redpanda') {
      // Large white-rimmed rounded ears with a rusty centre.
      [[-19, -71, -0.24 + wig], [19, -71, 0.24 - wig]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]);
        U.ellipse(ctx, 0, 0, 12.5, 12, 0); fill(ctx, cfg.white, OUT, 1.6);
        ctx.beginPath(); ctx.moveTo(-9, 8); ctx.quadraticCurveTo(-9, -9, 0, -11);
        ctx.quadraticCurveTo(9, -9, 9, 8); ctx.quadraticCurveTo(0, 11, -9, 8); ctx.closePath();
        fill(ctx, lin(ctx, 0, -11, 0, 9, [[0, cfg.earInner], [1, cfg.dark]]), null);
        U.ellipse(ctx, -3, -6, 3.4, 2, -0.4); fill(ctx, U.rgba('#FFFFFF', 0.42));
        ctx.restore();
      });
    } else if (sp === 'koala') {
      [[-24, -64], [25, -64]].forEach(e => {
        U.circle(ctx, e[0], e[1], 14.5); fill(ctx, rad(ctx, e[0] - 3, e[1] - 4, 1, e[0], e[1], 15, [[0, cfg.light], [0.7, cfg.base], [1, cfg.dark]]), OUT, 1.5);
        U.circle(ctx, e[0], e[1] + 1, 9); fill(ctx, cfg.innerEar);
        U.circle(ctx, e[0] - 1, e[1] - 1, 6.8); fill(ctx, U.rgba('#FFFFFF', 0.25));
      });
    } else if (sp === 'deer') {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const drawAntler = (flip) => {
        ctx.save(); ctx.scale(flip, 1);
        ctx.beginPath(); ctx.moveTo(8, -71); ctx.quadraticCurveTo(10, -82, 13, -92); stroke(ctx, OUT, 5.4);
        ctx.beginPath(); ctx.moveTo(11, -84); ctx.quadraticCurveTo(18, -86, 21, -93); stroke(ctx, OUT, 5.0);
        ctx.beginPath(); ctx.moveTo(9, -77); ctx.quadraticCurveTo(3, -81, 1, -88); stroke(ctx, OUT, 4.8);
        ctx.beginPath(); ctx.moveTo(8, -71); ctx.quadraticCurveTo(10, -82, 13, -92); stroke(ctx, cfg.antler, 3.2);
        ctx.beginPath(); ctx.moveTo(11, -84); ctx.quadraticCurveTo(18, -86, 21, -93); stroke(ctx, cfg.antler, 3.0);
        ctx.beginPath(); ctx.moveTo(9, -77); ctx.quadraticCurveTo(3, -81, 1, -88); stroke(ctx, cfg.antler, 2.8);
        ctx.restore();
      };
      drawAntler(-1); drawAntler(1);
      ctx.restore();
      [[-24, -64, -0.5], [26, -64, 0.5]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2] + wig * 2);
        U.ellipse(ctx, 0, 0, 10.5, 6, 0); fill(ctx, lin(ctx, 0, -6, 0, 6, [[0, cfg.base], [1, cfg.dark]]), OUT, 1.4);
        U.ellipse(ctx, 0, 0.4, 6.5, 3.2, 0); fill(ctx, cfg.innerEar);
        ctx.restore();
      });
    } else if (sp === 'rabbit') {
      [[-10, -92, -0.12 + wig], [11, -94, 0.1 - wig]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]);
        U.ellipse(ctx, 0, 0, 8.2, 23, 0); fill(ctx, lin(ctx, 0, -23, 0, 23, [[0, '#FFFFFF'], [0.5, cfg.base], [1, cfg.dark]]), OUT, 1.5);
        U.ellipse(ctx, 0, 2, 4.0, 15.5, 0); fill(ctx, cfg.innerEar);
        ctx.restore();
      });
    } else if (sp === 'sheep') {
      [[-19, -70, -1], [20, -70, 1]].forEach(h => {
        ctx.save(); ctx.translate(h[0], h[1]); ctx.scale(h[2], 1);
        ctx.beginPath(); ctx.arc(0, 0, 7, Math.PI * 0.9, Math.PI * 2.15);
        stroke(ctx, OUT, 6.2); ctx.beginPath(); ctx.arc(0, 0, 7, Math.PI * 0.9, Math.PI * 2.15); stroke(ctx, cfg.horn, 4.0);
        ctx.restore();
      });
    }
  }

  // ===========================================================================
  // Head + face
  // ===========================================================================
  function drawEyes(ctx, sp, cfg, t, dead, blink, ex1, ex2, ey) {
    const eyeColor = cfg.eye || '#33252C';
    [ex1, ex2].forEach((ex, idx) => {
      const eyy = ey + (idx === 0 ? 0.4 : -0.4);
      if (dead) {
        ctx.save(); ctx.translate(ex, eyy); ctx.rotate(0.78);
        ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(4, 4); ctx.moveTo(4, -4); ctx.lineTo(-4, 4);
        stroke(ctx, eyeColor, 2.4); ctx.restore();
        return;
      }
      if (blink) {
        ctx.beginPath(); ctx.arc(ex, eyy + 1.5, 4.2, Math.PI * 1.12, Math.PI * 1.88);
        stroke(ctx, eyeColor, 2.2);
        return;
      }
      U.ellipse(ctx, ex, eyy + 0.8, 5.4, 6.5, 0); fill(ctx, U.rgba(eyeColor, 0.12));
      U.ellipse(ctx, ex, eyy, 4.4, 5.6, 0);
      fill(ctx, rad(ctx, ex - 1.6, eyy - 2.2, 0.5, ex, eyy, 6.2, [[0, U.mix(eyeColor, '#7B6A86', 0.32)], [0.55, eyeColor], [1, U.shade(eyeColor, -0.35)]]));
      if (cfg.iris) {
        U.circle(ctx, ex + 0.4, eyy + 0.4, 2.9); fill(ctx, U.rgba(cfg.iris, 0.85));
        U.ellipse(ctx, ex + 0.4, eyy + 0.4, 1.3, 2.6, 0); fill(ctx, eyeColor);
      }
      U.circle(ctx, ex - 1.5, eyy - 1.9, 1.75); fill(ctx, '#FFFFFF');
      U.circle(ctx, ex + 1.6, eyy + 1.8, 0.85); fill(ctx, 'rgba(255,255,255,0.75)');
      ctx.beginPath(); ctx.arc(ex, eyy + 1.6, 3.0, Math.PI * 0.18, Math.PI * 0.82); stroke(ctx, 'rgba(255,255,255,0.32)', 1.0);
      ctx.beginPath(); ctx.arc(ex, eyy + 0.5, 5.2, Math.PI * 0.15, Math.PI * 0.85); stroke(ctx, U.rgba(eyeColor, 0.25), 1.1);
    });
  }

  function drawHead(ctx, sp, cfg, t, dead, pose, look) {
    const blinkCycle = (t * 0.9 + 0.4) % 3.4;
    const blink = blinkCycle > 3.25;
    const hx = 1, hy = -55;
    drawEarsBack(ctx, sp, cfg, t);

    if (sp === 'sheep') {
      const puffs = [[0, -73, 15], [-15, -67, 12], [16, -67, 12], [-11, -59, 10], [13, -59, 10], [0, -80, 12]];
      puffs.forEach(p => { U.circle(ctx, p[0], p[1], p[2] + 1.3); fill(ctx, OUT, null); });
      puffs.forEach(p => { U.circle(ctx, p[0], p[1], p[2]); fill(ctx, rad(ctx, p[0] - 4, p[1] - 5, 1, p[0], p[1], p[2], [[0, '#FFFFFF'], [0.72, '#FFF8ED'], [1, '#ECDAC4']]), null); });
      puffs.slice(0, 4).forEach(p => { U.circle(ctx, p[0], p[1], p[2]); stroke(ctx, OUT_SOFT, 1.3); });
      [[-17, -55, -0.35], [20, -55, 0.35]].forEach(e => {
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(e[2]);
        U.ellipse(ctx, 0, 0, 6.2, 9.2, 0); fill(ctx, lin(ctx, 0, -9, 0, 9, [[0, cfg.face], [1, cfg.dark]]), OUT, 1.3);
        U.ellipse(ctx, 0, 1, 3.2, 5.2, 0); fill(ctx, cfg.innerEar);
        ctx.restore();
      });
      U.ellipse(ctx, 2, -52, 14.8, 15.6, 0); fill(ctx, rad(ctx, -3, -60, 2, 2, -52, 18, [[0, '#FBE5D2'], [0.7, cfg.face], [1, cfg.dark]]), OUT, 1.5);
      [[-7, -65, 6.2], [2, -67, 7], [10, -65, 5.6]].forEach(p => { U.circle(ctx, p[0], p[1], p[2]); fill(ctx, '#FFF9EF', OUT_SOFT, 1.1); });
      U.ellipse(ctx, 4, -44, 8.6, 6.2, 0); fill(ctx, cfg.muzzle, null);
      U.ellipse(ctx, -8, -45, 3.8, 2.3, 0); fill(ctx, 'rgba(255,143,163,0.42)');
      U.ellipse(ctx, 17, -45, 3.8, 2.3, 0); fill(ctx, 'rgba(255,143,163,0.42)');
      drawEyes(ctx, sp, cfg, t, dead, blink, -5, 10, -54);
      U.ellipse(ctx, 4, -47, 3.0, 2.4, 0); fill(ctx, cfg.nose);
      ctx.beginPath(); ctx.moveTo(4, -44.6); ctx.quadraticCurveTo(1.5, -41.8, -1.2, -43.2); ctx.moveTo(4, -44.6); ctx.quadraticCurveTo(6.5, -41.8, 9.2, -43.2); stroke(ctx, cfg.mouth, 1.6);
      return;
    }

    if (sp === 'penguin') {
      // A true penguin silhouette: tall dark hood, white face/front, short
      // wedge beak and no feathery bird tuft.
      U.ellipse(ctx, hx, hy - 1, 23.5, 25, 0);
      fill(ctx, rad(ctx, hx - 7, hy - 10, 2, hx, hy + 3, 28, [[0, cfg.light], [0.48, cfg.base], [1, cfg.cap]]), OUT, 1.6);
      // white face patch shaped like a heart, plus a white chin
      ctx.beginPath();
      ctx.moveTo(hx - 1, -66);
      ctx.bezierCurveTo(-16, -71, -22, -58, -18, -45);
      ctx.bezierCurveTo(-14, -35, 2, -33, 4, -38);
      ctx.bezierCurveTo(7, -33, 22, -36, 23, -47);
      ctx.bezierCurveTo(24, -59, 15, -71, hx - 1, -66);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, -70, 0, -34, [[0, '#FFFFFF'], [1, '#E9EFF8']]), null);
      // king-penguin style warm patches on the upper cheeks (no dark shadow on the face)
      U.ellipse(ctx, -13, -59, 5.2, 2.6, 0.5); fill(ctx, 'rgba(255,196,107,0.55)');
      U.ellipse(ctx, 20, -59, 5.2, 2.6, -0.5); fill(ctx, 'rgba(255,196,107,0.55)');
      U.ellipse(ctx, -12, -45, 3.8, 2.3, 0); fill(ctx, 'rgba(255,143,163,0.45)');
      U.ellipse(ctx, 19, -45, 3.6, 2.3, 0); fill(ctx, 'rgba(255,143,163,0.45)');
      drawEyes(ctx, sp, cfg, t, dead, blink, -6, 11, -55);
      // short, thick triangular beak — penguin, not a songbird
      ctx.save(); ctx.translate(3, -46);
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.quadraticCurveTo(2, -7, 12, -2);
      ctx.quadraticCurveTo(9, 2, 2, 3); ctx.closePath();
      fill(ctx, lin(ctx, 0, -6, 8, 3, [[0, '#FFC46B'], [1, cfg.beak]]), OUT, 1.3);
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(3, 2.5, 11, -1);
      ctx.quadraticCurveTo(5, 6, -3, 3.6); ctx.closePath();
      fill(ctx, cfg.beakDark, OUT, 1.2);
      U.ellipse(ctx, 3, -3.6, 3.2, 1.1, -0.15); fill(ctx, 'rgba(255,255,255,0.45)');
      ctx.restore();
      return;
    }
    // default round head
    U.ellipse(ctx, hx, hy, 24, 23, 0);
    fill(ctx, rad(ctx, hx - 8, hy - 10, 2, hx, hy + 2, 28, [[0, cfg.light], [0.5, cfg.base], [1, cfg.dark]]), OUT, 1.6);

    if (sp === 'koala') {
      // soft forehead highlight + big nose
      U.ellipse(ctx, -7, -67, 9, 4.5, -0.25); fill(ctx, 'rgba(255,255,255,0.28)');
      U.ellipse(ctx, 4, -46, 11, 8, 0); fill(ctx, cfg.muzzle, null);
      U.ellipse(ctx, -11, -47, 4.2, 2.5, 0); fill(ctx, 'rgba(255,143,163,0.45)');
      U.ellipse(ctx, 20, -47, 4.2, 2.5, 0); fill(ctx, 'rgba(255,143,163,0.45)');
      drawEyes(ctx, sp, cfg, t, dead, blink, -8, 10, -56);
      U.ellipse(ctx, 3, -48, 6.8, 8.8, 0); fill(ctx, rad(ctx, 1, -51, 1, 3, -48, 9, [[0, '#7C7484'], [0.55, cfg.nose], [1, '#3F3946']]), OUT, 1.4);
      U.ellipse(ctx, 1, -51.5, 2.4, 1.4, -0.3); fill(ctx, 'rgba(255,255,255,0.35)');
      ctx.beginPath(); ctx.moveTo(3, -39.5); ctx.quadraticCurveTo(1, -37.2, -1, -38.6); ctx.moveTo(3, -39.5); ctx.quadraticCurveTo(5, -37.2, 7, -38.6); stroke(ctx, cfg.mouth, 1.5);
      return;
    }

    if (sp === 'raccoon') {
      // white brow patches + dark bandit mask
      U.ellipse(ctx, -8, -66, 10, 6, -0.2); fill(ctx, cfg.belly, null);
      U.ellipse(ctx, 13, -66, 10, 6, 0.2); fill(ctx, cfg.belly, null);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-23, -60); ctx.quadraticCurveTo(-20, -68, -8, -64);
      ctx.quadraticCurveTo(2, -67, 12, -64); ctx.quadraticCurveTo(23, -68, 24, -58);
      ctx.quadraticCurveTo(23, -47, 12, -48); ctx.quadraticCurveTo(2, -52, -8, -48);
      ctx.quadraticCurveTo(-21, -47, -23, -60); ctx.closePath();
      fill(ctx, cfg.mask, null);
      U.ellipse(ctx, -8, -55, 8.8, 6.6, 0.1); fill(ctx, '#FFFFFF');
      U.ellipse(ctx, 13, -55, 8.8, 6.6, -0.1); fill(ctx, '#FFFFFF');
      ctx.restore();
      // pale stripe between the eyes and a rounded white muzzle
      ctx.beginPath(); ctx.moveTo(1, -66); ctx.quadraticCurveTo(4, -59, 3, -52);
      ctx.quadraticCurveTo(0, -57, -1, -66); ctx.closePath(); fill(ctx, U.rgba(cfg.belly, 0.9));
      U.ellipse(ctx, 3, -43.5, 13, 9.2, 0); fill(ctx, cfg.muzzle, OUT_SOFT, 1.1);
      U.ellipse(ctx, 3, -37.5, 6, 3.2, 0); fill(ctx, cfg.belly, null);
      drawEyes(ctx, sp, cfg, t, dead, blink, -8, 13, -54.5);
      // nose + mouth
      ctx.beginPath(); ctx.moveTo(0, -47.5); ctx.quadraticCurveTo(3, -50, 6, -47.5); ctx.quadraticCurveTo(4.2, -44.4, 3, -44.2); ctx.quadraticCurveTo(1.8, -44.4, 0, -47.5); ctx.closePath(); fill(ctx, cfg.nose);
      ctx.beginPath(); ctx.moveTo(3, -44.2); ctx.quadraticCurveTo(0.5, -41.4, -2.2, -42.8); ctx.moveTo(3, -44.2); ctx.quadraticCurveTo(5.5, -41.4, 8.2, -42.8); stroke(ctx, cfg.mouth, 1.6);
      return;
    }

    // Tang dog: darker brow ridge, longer squared muzzle and cheek shading.
    if (sp === 'dog') {
      U.ellipse(ctx, -8, -66, 9, 4.6, -0.2); fill(ctx, U.rgba(cfg.saddle, 0.55));
      U.ellipse(ctx, 12, -66, 8, 4.4, 0.2); fill(ctx, U.rgba(cfg.saddle, 0.55));
      U.ellipse(ctx, 3, -62, 6, 3.2, 0); fill(ctx, U.rgba(cfg.saddle, 0.32));
    }

    // Muzzle for remaining animals
    if (sp === 'dog') {
      U.ellipse(ctx, 4, -44, 14, 9.6, 0); fill(ctx, cfg.muzzle, OUT_SOFT, 1.0);
      U.ellipse(ctx, 4, -40.5, 8, 4.2, 0); fill(ctx, U.rgba(cfg.belly, 0.85));
    } else if (sp === 'wolf') {
      U.ellipse(ctx, 4, -44, 14.5, 9, 0); fill(ctx, cfg.muzzle, OUT_SOFT, 1.0);
    } else if (sp === 'fox') {
      U.ellipse(ctx, 5, -45, 12, 8, 0); fill(ctx, cfg.muzzle, OUT_SOFT, 1.0);
    } else {
      U.ellipse(ctx, 3, -45, 12.5, 8.8, 0);
      fill(ctx, sp === 'redpanda' ? cfg.muzzle : (cfg.muzzle || cfg.belly), OUT_SOFT, 1.0);
    }

    if (sp === 'redpanda') {
      // rusty forehead stripe + white brows, cheeks and whisker pads
      ctx.beginPath(); ctx.moveTo(1, -76); ctx.quadraticCurveTo(5, -68, 3, -60);
      ctx.quadraticCurveTo(-1, -68, 1, -76); ctx.closePath(); fill(ctx, U.rgba(cfg.dark, 0.55));
      U.ellipse(ctx, -13, -49, 8, 9.5, 0.2); fill(ctx, cfg.white, null);
      U.ellipse(ctx, 19, -49, 8, 9.5, -0.2); fill(ctx, cfg.white, null);
      U.ellipse(ctx, -8, -66, 9.5, 5.4, -0.2); fill(ctx, cfg.white, null);
      U.ellipse(ctx, 14, -66, 9.5, 5.4, 0.2); fill(ctx, cfg.white, null);
      U.ellipse(ctx, -8, -55, 7, 5.4, 0.15); fill(ctx, U.rgba(cfg.mask, 0.42));
      U.ellipse(ctx, 14, -55, 7, 5.4, -0.15); fill(ctx, U.rgba(cfg.mask, 0.42));
      U.ellipse(ctx, 3, -39.5, 7.5, 3.6, 0); fill(ctx, cfg.white, null);
      // tear streaks
      ctx.save(); ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.moveTo(-12, -53); ctx.quadraticCurveTo(-15, -46, -11, -42); ctx.quadraticCurveTo(-8, -47, -8, -52); ctx.closePath(); fill(ctx, cfg.mask, null);
      ctx.beginPath(); ctx.moveTo(17, -53); ctx.quadraticCurveTo(20, -46, 16, -42); ctx.quadraticCurveTo(13, -47, 13, -52); ctx.closePath(); fill(ctx, cfg.mask, null);
      ctx.restore();
    }
    if (sp === 'fox') {
      // wide white cheek ruffs, dark tear line, slim pointed snout
      ctx.beginPath(); ctx.moveTo(-20, -54); ctx.lineTo(-33, -45); ctx.lineTo(-25, -40); ctx.lineTo(-18, -43); ctx.closePath(); fill(ctx, cfg.white, null);
      ctx.beginPath(); ctx.moveTo(24, -54); ctx.lineTo(36, -45); ctx.lineTo(28, -40); ctx.lineTo(21, -43); ctx.closePath(); fill(ctx, cfg.white, null);
      ctx.beginPath(); ctx.moveTo(-8, -62); ctx.quadraticCurveTo(-10, -53, -6, -48);
      ctx.quadraticCurveTo(-3, -54, -8, -62); ctx.closePath(); fill(ctx, U.rgba(cfg.darkTip, 0.34));
      U.ellipse(ctx, 3, -68, 9, 3.6, 0); fill(ctx, U.rgba('#FFFFFF', 0.24));
    }
    if (sp === 'wolf') {
      // shaggy grey ruff, dark brow mask and a pale muzzle bridge
      [[-1, -0.3], [1, 0.3]].forEach(sd => {
        ctx.save(); ctx.scale(sd[0], 1);
        ctx.beginPath(); ctx.moveTo(18, -58); ctx.lineTo(31, -52); ctx.lineTo(34, -42);
        ctx.lineTo(26, -45); ctx.lineTo(30, -37); ctx.lineTo(19, -40); ctx.closePath();
        fill(ctx, cfg.ruff, OUT_SOFT, 1.1); ctx.restore();
      });
      U.ellipse(ctx, -8, -63, 9, 4.6, -0.2); fill(ctx, U.rgba(cfg.dark, 0.5));
      U.ellipse(ctx, 14, -63, 9, 4.6, 0.2); fill(ctx, U.rgba(cfg.dark, 0.5));
      ctx.beginPath(); ctx.moveTo(1, -72); ctx.quadraticCurveTo(6, -60, 4, -48);
      ctx.quadraticCurveTo(0, -60, 1, -72); ctx.closePath(); fill(ctx, U.rgba(cfg.ruff, 0.55));
    }
    if (sp === 'deer') {
      // forehead spots
      ctx.save(); ctx.globalAlpha = 0.85;
      [[-6, -70, 2.5], [3, -73, 2.1], [10, -68, 2.0], [-1, -65, 1.7]].forEach(p => { U.circle(ctx, p[0], p[1], p[2]); fill(ctx, cfg.white, null); });
      ctx.restore();
    }

    // blush
    U.ellipse(ctx, -15, -47, 4.2, 2.5, 0); fill(ctx, 'rgba(255,143,163,0.45)');
    U.ellipse(ctx, 20, -47, 4.2, 2.5, 0); fill(ctx, 'rgba(255,143,163,0.45)');

    // eyes
    drawEyes(ctx, sp, cfg, t, dead, blink, -8, 12, -56);

    // nose
    if (sp === 'cat' || sp === 'dog' || sp === 'rabbit') {
      ctx.beginPath(); ctx.moveTo(0.2, -48.6); ctx.quadraticCurveTo(3, -50.8, 5.8, -48.6); ctx.quadraticCurveTo(4.3, -45.6, 3, -45.4); ctx.quadraticCurveTo(1.7, -45.6, 0.2, -48.6); ctx.closePath();
      fill(ctx, cfg.nose, null);
    } else {
      U.ellipse(ctx, 3, -48.2, 3.8, 2.9, 0); fill(ctx, cfg.nose, null);
      U.ellipse(ctx, 1.9, -49.2, 1.2, 0.7, -0.3); fill(ctx, 'rgba(255,255,255,0.4)');
    }
    // mouth
    ctx.beginPath(); ctx.moveTo(3, -45.2); ctx.quadraticCurveTo(0.5, -42.2, -2.3, -43.8); ctx.moveTo(3, -45.2); ctx.quadraticCurveTo(5.5, -42.2, 8.3, -43.8); stroke(ctx, cfg.mouth, 1.6);
    if (sp === 'dog' && (pose === 'run' || pose === 'jump' || pose === 'cheer')) {
      ctx.save(); U.ellipse(ctx, 4.5, -41.4, 3.2, 4.6, 0.1); fill(ctx, '#FF8FA3', OUT_SOFT, 1.0);
      ctx.beginPath(); ctx.moveTo(4.5, -43); ctx.lineTo(4.5, -39.4); stroke(ctx, '#E06A85', 1.0); ctx.restore();
    }
    if (sp === 'cat') {
      // tabby forehead stripes — the quickest "that's a cat" cue
      ctx.save(); ctx.globalAlpha = 0.5;
      [[-8, -72, -9.5, -66], [-1, -74, -1, -67.5], [6, -73, 7.5, -66.5]].forEach(s => {
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo((s[0] + s[2]) / 2 - 0.8, (s[1] + s[3]) / 2, s[2], s[3]); stroke(ctx, cfg.dark, 1.9);
      });
      // whiskers fan upward from the muzzle and stop above any collar
      ctx.globalAlpha = 0.55;
      [[17, -50.5, 27, -54.5], [17, -48.5, 26, -49.5], [-13, -50.5, -23, -54.5], [-13, -48.5, -22, -49.5]].forEach(w => {
        ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); stroke(ctx, '#FFFFFF', 1.1);
      });
      ctx.restore();
    }
    if (sp === 'rabbit') {
      // tiny buck teeth
      U.rr(ctx, 1.3, -43.2, 3.4, 3.2, 1.2); fill(ctx, '#FFFFFF', OUT_SOFT, 0.8);
    }
  }

  // ===========================================================================
  // Accessories
  // ===========================================================================
  // Accessories are drawn in head/body coordinates (no floating translate):
  // bands follow the head ellipse and cast a contact shadow onto the fur.
  function headFitShadow(ctx, topY) {
    ctx.save();
    const sh = ctx.createLinearGradient(0, topY, 0, topY + 13);
    sh.addColorStop(0, 'rgba(58,34,84,0.30)');
    sh.addColorStop(1, 'rgba(58,34,84,0)');
    ctx.beginPath();
    ctx.moveTo(-22, topY); ctx.bezierCurveTo(-14, topY + 5, 16, topY + 5, 24, topY);
    ctx.lineTo(24, topY + 13); ctx.lineTo(-22, topY + 13); ctx.closePath();
    ctx.fillStyle = sh; ctx.fill();
    ctx.restore();
  }
  function headFitBand(ctx, c, y, h) {
    ctx.beginPath();
    ctx.moveTo(-23, y);
    ctx.bezierCurveTo(-16, y + 5.5, 18, y + 5.5, 25, y);
    ctx.bezierCurveTo(21, y - h, -19, y - h, -23, y);
    ctx.closePath();
    fill(ctx, lin(ctx, 0, y - h, 0, y + 6, [[0, c.light], [0.45, c.base], [1, c.dark]]), OUT, 1.5);
  }

  function drawNeck(ctx, id, hex, t, pose, cfg) {
    const c = colorInfo(hex);
    const sway = Math.sin(t * 2.6) * 1.2 + (pose === 'run' ? Math.sin(t * 15) * 1.4 : 0);
    // every collar hugs the neck/chest curve and casts its own shadow
    const collarShadow = () => {
      ctx.save();
      const sh = ctx.createLinearGradient(0, -33, 0, -20);
      sh.addColorStop(0, 'rgba(58,34,84,0.30)'); sh.addColorStop(1, 'rgba(58,34,84,0)');
      ctx.beginPath(); ctx.moveTo(-21, -33); ctx.bezierCurveTo(-12, -28, 14, -28, 22, -33);
      ctx.lineTo(22, -20); ctx.lineTo(-21, -20); ctx.closePath(); ctx.fillStyle = sh; ctx.fill(); ctx.restore();
    };
    // The band sits at the throat: its top edge rises along the cheeks and dips
    // under the chin, so the mouth stays clear. Volume comes from the gradient
    // only — no pale highlight strokes (they read as stray white streaks).
    const collarBand = (y, h) => {
      ctx.beginPath();
      ctx.moveTo(-21, y); ctx.bezierCurveTo(-12, y + 5, 14, y + 5, 22, y);
      ctx.quadraticCurveTo(23, y - h, 11, y - h + 3);
      ctx.quadraticCurveTo(0, y - 1, -10, y - h + 3);
      ctx.quadraticCurveTo(-22, y - h, -21, y);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, y - h, 0, y + 6, [[0, c.light], [0.45, c.base], [1, c.dark]]), OUT, 1.5);
    };
    if (id === 'scarf') {
      ctx.save();
      collarShadow();
      // hanging tail starts under the collar, so it reads as wrapped cloth
      ctx.beginPath();
      ctx.moveTo(5, -33);
      ctx.bezierCurveTo(6, -27, 7 + sway * 0.4, -18, 9 + sway, -9);
      ctx.quadraticCurveTo(14 + sway, -7, 21 + sway, -11);
      ctx.bezierCurveTo(19 + sway * 0.4, -19, 17, -28, 16, -33);
      ctx.closePath();
      fill(ctx, lin(ctx, 5, -33, 20, -8, [[0, c.base], [1, c.dark]]), OUT, 1.5);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(11 + i * 3.6 + sway, -9.2 + i * 0.2); ctx.lineTo(11 + i * 3.6 + sway, -5.4 + i * 0.2);
        stroke(ctx, c.dark, 1.7);
      }
      collarBand(-33, 12);
      U.ellipse(ctx, 9, -30.5, 4.8, 4.0, 0); fill(ctx, c.base, OUT, 1.3);
      ctx.restore();
    } else if (id === 'bowtie') {
      ctx.save(); collarShadow(); collarBand(-33, 10); ctx.translate(2, -29);
      ctx.beginPath(); ctx.moveTo(-1, 0); ctx.bezierCurveTo(-10, -11, -21, -9, -19, 1); ctx.bezierCurveTo(-17, 10, -8, 8, -1, 2); ctx.closePath();
      fill(ctx, lin(ctx, -19, -8, -1, 8, [[0, c.light], [0.6, c.base], [1, c.dark]]), OUT, 1.5);
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.bezierCurveTo(13, -11, 24, -9, 22, 1); ctx.bezierCurveTo(20, 10, 11, 8, 4, 2); ctx.closePath();
      fill(ctx, lin(ctx, 22, -8, 4, 8, [[0, c.light], [0.6, c.base], [1, c.dark]]), OUT, 1.5);
      ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(-6, 0); ctx.moveTo(-13, 4); ctx.lineTo(-6, 1.5); stroke(ctx, U.rgba(c.dark, 0.5), 1.3);
      ctx.beginPath(); ctx.moveTo(16, -3); ctx.lineTo(9, 0); ctx.moveTo(16, 4); ctx.lineTo(9, 1.5); stroke(ctx, U.rgba(c.dark, 0.5), 1.3);
      U.rr(ctx, -3.6, -5.5, 10, 11, 4.5); fill(ctx, lin(ctx, 0, -5, 0, 6, [[0, c.light], [1, c.dark]]), OUT, 1.5);
      ctx.restore();
    } else if (id === 'bell') {
      ctx.save(); collarShadow(); collarBand(-33, 9);
      U.circle(ctx, 3, -26.5, 8);
      fill(ctx, rad(ctx, 0, -30, 1, 3, -26, 9, [[0, '#FFF5B8'], [0.45, '#FFD766'], [1, '#EFA92F']]), '#B77B25', 1.6);
      U.circle(ctx, 3, -24.6, 1.7); fill(ctx, '#8A5A22');
      ctx.beginPath(); ctx.moveTo(3, -23.2); ctx.lineTo(3, -20.6); stroke(ctx, '#8A5A22', 1.5);
      U.ellipse(ctx, 3, -32.6, 4.2, 2.0, 0); fill(ctx, c.dark, OUT_SOFT, 1.0);
      ctx.restore();
    } else if (id === 'bandana') {
      ctx.save(); collarShadow(); collarBand(-33, 10);
      ctx.beginPath(); ctx.moveTo(-15, -31); ctx.quadraticCurveTo(2, -29, 22, -31); ctx.quadraticCurveTo(14, -22, 4 + sway * 0.4, -11); ctx.quadraticCurveTo(-6, -20, -15, -31); ctx.closePath();
      fill(ctx, lin(ctx, 0, -31, 0, -11, [[0, c.base], [1, c.dark]]), OUT, 1.5);
      // crisp polka dots
      [[-5, -27], [6, -27], [14, -27], [1, -20], [9, -20], [4, -15]].forEach(p => { U.circle(ctx, p[0] + sway * 0.15, p[1], 1.9); fill(ctx, '#FFFFFF', null); });
      U.circle(ctx, 21, -33, 4.2); fill(ctx, c.base, OUT, 1.3);
      ctx.restore();
    } else if (id === 'cape') {
      ctx.save(); collarShadow(); collarBand(-33, 9);
      U.circle(ctx, 4, -31.5, 4.4); fill(ctx, rad(ctx, 2.5, -33.5, 0.5, 4, -31.5, 5, [[0, '#FFF2B0'], [1, '#F0B23C']]), '#B77B25', 1.3);
      ctx.restore();
    }
  }

  function drawHeadAcc(ctx, id, hex, t, cfg) {
    const c = colorInfo(hex);
    ctx.save();
    if (id === 'beret') {
      headFitShadow(ctx, -67);
      ctx.save(); ctx.translate(0, -79); ctx.rotate(-0.16);
      U.ellipse(ctx, 0, -2, 25, 11.5, 0);
      fill(ctx, rad(ctx, -8, -7, 1, 0, 0, 27, [[0, c.light], [0.5, c.base], [1, c.dark]]), OUT, 1.6);
      U.ellipse(ctx, -8, -6, 8, 3.2, -0.1); fill(ctx, 'rgba(255,255,255,0.3)');
      ctx.beginPath(); ctx.moveTo(1, -12); ctx.lineTo(2, -18); stroke(ctx, OUT, 3.2);
      U.circle(ctx, 2, -19, 3.0); fill(ctx, c.dark, OUT, 1.3);
      ctx.restore();
      // the soft brim grips the head instead of floating above it
      headFitBand(ctx, c, -69, 9);
    } else if (id === 'wreath') {
      // Flower crown hugging the head: a vine arc, leaves and small blossoms.
      headFitShadow(ctx, -68);
      ctx.beginPath();
      ctx.moveTo(-23, -71); ctx.bezierCurveTo(-16, -63, 18, -63, 25, -71);
      ctx.bezierCurveTo(20, -77, -18, -77, -23, -71); ctx.closePath();
      fill(ctx, lin(ctx, 0, -77, 0, -63, [[0, '#A9D89B'], [0.5, '#7FBF86'], [1, '#5E9C72']]), OUT, 1.4);
      ctx.beginPath(); ctx.moveTo(-21, -72); ctx.bezierCurveTo(-14, -65, 16, -65, 23, -72);
      stroke(ctx, U.rgba(c.deep, 0.6), 1.5);
      const leaves = [[-19, -75, -0.7], [-11, -71, -0.4], [-3, -68, 0], [7, -68, 0.3], [15, -71, 0.6], [21, -75, 0.8]];
      leaves.forEach(p => {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(p[2]);
        U.ellipse(ctx, 0, 0, 5.2, 2.8, -0.35); fill(ctx, '#8FCB8A', OUT_SOFT, 0.9);
        ctx.restore();
      });
      const petals = [[-17, -73], [-7, -68], [3, -66], [13, -69], [21, -74]];
      petals.forEach((p, i) => {
        const pf = i % 2 ? '#FFF3C4' : '#FFFFFF';
        for (let k = 0; k < 5; k++) {
          ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(k * Math.PI * 2 / 5 + i);
          U.ellipse(ctx, 0, -3.6, 3.1, 3.7, 0); fill(ctx, i % 3 === 0 ? U.mix(c.base, '#FFFFFF', 0.45) : pf, U.rgba(c.deep, 0.35), 0.8);
          ctx.restore();
        }
        U.circle(ctx, p[0], p[1], 2.1); fill(ctx, '#FFD86B', null);
      });
      // a small ribbon tail tucked behind the left ear
      ctx.beginPath(); ctx.moveTo(-22, -70); ctx.quadraticCurveTo(-30, -63, -28, -55);
      ctx.quadraticCurveTo(-25, -60, -20, -66); ctx.closePath(); fill(ctx, U.rgba(c.base, 0.85), OUT_SOFT, 1.0);
    } else if (id === 'crown') {
      headFitShadow(ctx, -67);
      ctx.save(); ctx.translate(0, -76);
      ctx.beginPath();
      ctx.moveTo(-18, 7); ctx.lineTo(-21, -11); ctx.lineTo(-9, -2); ctx.lineTo(0, -18); ctx.lineTo(9, -2); ctx.lineTo(21, -11); ctx.lineTo(18, 7); ctx.closePath();
      fill(ctx, lin(ctx, 0, -18, 0, 8, [[0, c.light], [0.5, c.base], [1, c.dark]]), '#F3BD4E', 2.4);
      [[-21, -11], [0, -18], [21, -11]].forEach(p => { U.circle(ctx, p[0], p[1], 2.8); fill(ctx, '#FFF4C8', '#D9A23E', 1.2); });
      U.ellipse(ctx, -8, -5, 3.6, 1.8, -0.5); fill(ctx, 'rgba(255,255,255,0.35)');
      const gl = 0.5 + 0.5 * Math.sin(t * 2.6);
      ctx.save(); ctx.globalAlpha = 0.35 + gl * 0.6;
      U.starPath(ctx, -13, -7, 4, 3.5 + gl * 3, 1.4, t * 0.6); fill(ctx, '#FFFFFF');
      ctx.restore();
      ctx.restore();
      headFitBand(ctx, c, -69, 9);
      [[-9, -67.5, '#FF8FA3'], [0, -65.5, '#7FE3E0'], [9, -67.5, '#FFE066']].forEach(g2 => {
        U.circle(ctx, g2[0], g2[1], 2.4); fill(ctx, g2[2], 'rgba(255,255,255,0.7)', 0.8);
      });
    } else if (id === 'cap') {
      // Baseball cap: a dome that wraps the skull and exactly one visor, fixed
      // to the front lower edge of the dome. No extra band underneath — that
      // used to read as a second brim.
      headFitShadow(ctx, -66);
      ctx.beginPath();
      ctx.moveTo(-24, -67);
      ctx.bezierCurveTo(-25, -86, -12, -95, 1, -95);
      ctx.bezierCurveTo(14, -95, 25, -86, 25, -67);
      ctx.bezierCurveTo(14, -62, -12, -62, -24, -67);
      ctx.closePath();
      fill(ctx, lin(ctx, -14, -95, 18, -64, [[0, c.light], [0.45, c.base], [1, c.dark]]), OUT, 1.7);
      // panel seams following the dome
      ctx.save(); ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.moveTo(1, -94); ctx.quadraticCurveTo(1, -80, 1, -64); stroke(ctx, c.deep, 1.5);
      ctx.beginPath(); ctx.moveTo(-14, -90); ctx.quadraticCurveTo(-12, -78, -8, -64); stroke(ctx, c.deep, 1.3);
      ctx.beginPath(); ctx.moveTo(15, -89); ctx.quadraticCurveTo(12, -78, 10, -64); stroke(ctx, c.deep, 1.3);
      ctx.restore();
      U.circle(ctx, 1, -94, 2.8); fill(ctx, c.dark, OUT_SOFT, 1.0);
      // the single visor, tucked under the dome's front edge
      ctx.beginPath();
      ctx.moveTo(4, -68);
      ctx.bezierCurveTo(24, -73, 46, -71, 54, -63);
      ctx.bezierCurveTo(44, -56, 18, -57, 4, -63);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, -72, 0, -56, [[0, c.light], [0.55, c.base], [1, c.dark]]), OUT, 1.6);
      ctx.save(); ctx.globalAlpha = 0.28;
      ctx.beginPath(); ctx.moveTo(8, -61); ctx.bezierCurveTo(22, -58, 42, -58, 50, -62); stroke(ctx, c.deep, 1.6);
      ctx.restore();
    } else if (id === 'goggles') {
      headFitShadow(ctx, -66);
      // strap wraps around the skull
      ctx.beginPath();
      ctx.moveTo(-25, -70); ctx.bezierCurveTo(-16, -64, 18, -64, 26, -70);
      ctx.bezierCurveTo(22, -77, -21, -77, -25, -70); ctx.closePath();
      fill(ctx, lin(ctx, 0, -77, 0, -64, [[0, '#8A625C'], [1, '#5B3D3C']]), OUT, 1.4);
      U.rr(ctx, -3, -76, 6, 9, 2.6); fill(ctx, c.base, c.deep, 1.2);
      [[-11, -70], [12, -70]].forEach(p => {
        U.circle(ctx, p[0], p[1], 10.8);
        fill(ctx, rad(ctx, p[0] - 3, p[1] - 4, 1, p[0], p[1], 11, [[0, '#F2FCFF'], [0.5, '#B8ECFF'], [1, '#7EC9F2']]), null);
        ctx.save(); U.circle(ctx, p[0], p[1], 10.8); ctx.strokeStyle = c.base; ctx.lineWidth = 4.6; ctx.stroke();
        ctx.strokeStyle = U.rgba(c.dark, 0.75); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p[0], p[1], 12.9, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        ctx.beginPath(); ctx.arc(p[0] - 2, p[1] - 2, 5.2, Math.PI * 1.05, Math.PI * 1.55); stroke(ctx, 'rgba(255,255,255,0.85)', 2.0);
      });
      U.rr(ctx, -1.2, -72, 3.4, 6, 1.6); fill(ctx, '#6B4C4B');
    }
    ctx.restore();
  }

  // ===========================================================================
  // Main draw (3D shaded composite)
  // ===========================================================================
  function draw(ctx, o) {
    const look = o.look || {};
    const sp = SPECIES[look.animal] ? look.animal : 'cat';
    const cfg = SPECIES[sp];
    const t = o.t || 0;
    const pose = o.pose || 'idle';
    const scale = o.scale == null ? 1 : o.scale;
    const facing = o.facing === -1 ? -1 : 1;
    const sx = (o.sx == null ? 1 : o.sx) * facing;
    const sy = o.sy == null ? 1 : o.sy;
    const head = look.head || {};
    const neck = look.neck || {};
    const dead = pose === 'dead';
    const headHex = head.colorHex || '#FF8FA3';
    const neckHex = neck.colorHex || '#FFE066';

    let bob = 0;
    if (pose === 'idle') bob = Math.sin(t * 2.3) * 1.4;
    else if (pose === 'run') bob = -Math.abs(Math.sin(t * 15)) * 2.4;
    else if (pose === 'cheer') bob = -Math.abs(Math.sin(t * 7)) * 4;
    else if (pose === 'dead') bob = 0;

    ctx.save();
    ctx.translate(o.x || 0, o.y || 0);
    if (o.rot) ctx.rotate(o.rot);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.scale(sx * scale, sy * scale);

    // soft contact shadow (drawn before body, not affected by bob)
    if (o.shadow !== false) drawContactShadow(ctx, bob);

    const canBuffer = typeof document !== 'undefined' && typeof ctx.getTransform === 'function';
    if (!canBuffer) {
      ctx.save();
      paintCharacter(ctx, look, sp, cfg, t, pose, dead, headHex, neckHex, bob);
      ctx.restore();
      ctx.restore();
      return;
    }

    // pixel density of the current transform → buffer resolution
    const m = ctx.getTransform();
    let k = Math.hypot(m.a, m.b);
    if (!(k > 0)) k = 1;
    k = Math.max(0.7, Math.min(5.2, k));
    let pw = Math.ceil(BOXW * k), ph = Math.ceil(BOXH * k);
    const MAXD = 1024;
    if (pw > MAXD || ph > MAXD) {
      const f = MAXD / Math.max(pw, ph);
      k *= f; pw = Math.ceil(BOXW * k); ph = Math.ceil(BOXH * k);
    }

    bufBody = prepBuf(bufBody, pw, ph);
    bufTint = prepBuf(bufTint, pw, ph);
    const bctx = bufBody.getContext('2d');
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalCompositeOperation = 'source-over';
    bctx.globalAlpha = 1;
    bctx.clearRect(0, 0, pw, ph);
    bctx.setTransform(k, 0, 0, k, PADX * k, PADY * k);
    bctx.save();
    paintCharacter(bctx, look, sp, cfg, t, pose, dead, headHex, neckHex, bob);
    bctx.restore();
    // key light / rim light / AO / subsurface
    applyPlushLighting(bctx, k, facing);

    // tinted silhouette used as a warm back-rim peeking out on the shadow side
    const tctx = bufTint.getContext('2d');
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.clearRect(0, 0, pw, ph);
    tctx.drawImage(bufBody, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = '#FFF1D6';
    tctx.fillRect(0, 0, pw, ph);
    tctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

    ctx.save();
    ctx.globalAlpha *= 0.46;
    ctx.drawImage(bufTint, -PADX + 1.6 * facing, -PADY + 1.8, BOXW, BOXH);
    ctx.restore();
    ctx.drawImage(bufBody, -PADX, -PADY, BOXW, BOXH);
    ctx.restore();

    ctx.restore();
  }

  // Resolve color hexes from look
  function resolveLook(look) {
    const l = Object.assign({}, look);
    const mh = DTA.Config.MACARON.find(c => c.id === (l.head && l.head.color)) || DTA.Config.MACARON[0];
    const mn = DTA.Config.MACARON.find(c => c.id === (l.neck && l.neck.color)) || DTA.Config.MACARON[2];
    l.head = Object.assign({}, l.head, { colorHex: mh.hex });
    l.neck = Object.assign({}, l.neck, { colorHex: mn.hex });
    return l;
  }

  // Render a transparent thumbnail (used in selection cards)
  function renderThumb(canvas, look, opts) {
    opts = opts || {};
    const w = opts.w || 72, h = opts.h || 78;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = opts.scale || (h / 108);
    draw(ctx, {
      look: resolveLook(look), x: w * 0.5, y: h * 0.93, scale, t: opts.t || 0.6,
      pose: opts.pose || 'idle', facing: 1, shadow: opts.shadow !== false
    });
  }

  // Animated 3D stage preview (lobby / dress-up)
  function renderStage(canvas, look, t, opts) {
    opts = opts || {};
    const w = opts.w || 380, h = opts.h || 400;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, baseY = h * 0.86;
    const rx = w * 0.28, ry = 25, topY = baseY + 2, depth = 13;

    // 1) soft studio backlight
    let g = ctx.createRadialGradient(cx, baseY - 96, 8, cx, baseY - 96, w * 0.66);
    g.addColorStop(0, 'rgba(255,255,255,0.88)');
    g.addColorStop(0.45, 'rgba(255,243,250,0.36)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // 2) volumetric spotlight cone from above
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(0, -12, 0, baseY + 16);
    cone.addColorStop(0, 'rgba(255,250,236,0.30)');
    cone.addColorStop(0.55, 'rgba(255,246,228,0.11)');
    cone.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.07, -12); ctx.lineTo(cx + w * 0.07, -12);
    ctx.lineTo(cx + w * 0.42, baseY + 14); ctx.lineTo(cx - w * 0.42, baseY + 14);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // 3) podium drop shadow (soft ellipse on the floor)
    ctx.save();
    ctx.translate(0, topY + depth + ry);
    ctx.scale(1, 0.30);
    const sg = ctx.createRadialGradient(cx, 0, 4, cx, 0, rx * 1.3);
    sg.addColorStop(0, 'rgba(84,54,120,0.34)');
    sg.addColorStop(0.55, 'rgba(84,54,120,0.14)');
    sg.addColorStop(1, 'rgba(84,54,120,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, 0, rx * 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 5) 3D podium disc: side wall + top face
    const side = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    side.addColorStop(0, '#F6DCEB'); side.addColorStop(0.28, '#FFFFFF');
    side.addColorStop(0.62, '#EBD9F6'); side.addColorStop(1, '#C3AADF');
    ctx.beginPath();
    ctx.moveTo(cx - rx, topY);
    ctx.lineTo(cx - rx, topY + depth);
    ctx.ellipse(cx, topY + depth, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rx, topY);
    ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = side; ctx.fill();
    // side wall specular streak
    ctx.save(); ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(cx - rx * 0.58, topY + depth * 0.55);
    ctx.quadraticCurveTo(cx, topY + depth + ry * 0.9, cx + rx * 0.42, topY + depth * 0.55);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
    // top face
    const topG = ctx.createRadialGradient(cx - rx * 0.34, topY - ry * 0.55, 3, cx, topY, rx * 1.06);
    topG.addColorStop(0, '#FFFFFF'); topG.addColorStop(0.52, '#FDF3FB'); topG.addColorStop(1, '#E0CCF0');
    ctx.fillStyle = topG; ctx.beginPath(); ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(206,170,232,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(cx, topY, rx * 0.78, ry * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    // rim highlight on the back edge of the disc
    ctx.beginPath(); ctx.ellipse(cx, topY, rx * 0.955, ry * 0.9, 0, Math.PI * 1.06, Math.PI * 1.56);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3; ctx.stroke();

    const scale = opts.scale || (h / 150);
    const pose = opts.pose || 'idle';
    const jumpT = opts.jumpT || 0;
    const chPose = jumpT > 0 ? (jumpT > 0.18 ? 'jump' : 'cheer') : pose;
    const feetY = baseY - 12;

    // 6) mirrored reflection on the glossy podium top
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, topY, rx * 0.97, ry * 0.94, 0, 0, Math.PI * 2); ctx.clip();
    ctx.save();
    ctx.translate(cx, feetY); ctx.scale(1, -0.5); ctx.translate(-cx, -feetY);
    draw(ctx, {
      look: resolveLook(look), x: cx, y: feetY, scale, t, pose: chPose,
      facing: opts.facing || 1, shadow: false, alpha: 0.24
    });
    ctx.restore();
    const fade = ctx.createLinearGradient(0, feetY, 0, topY + ry);
    fade.addColorStop(0, 'rgba(255,249,252,0)');
    fade.addColorStop(1, 'rgba(255,249,252,0.82)');
    ctx.fillStyle = fade; ctx.fillRect(cx - rx, feetY - 2, rx * 2, ry + 6);
    ctx.restore();

    // 7) the plush star
    draw(ctx, {
      look: resolveLook(look), x: cx, y: feetY, scale, t, pose: chPose,
      facing: opts.facing || 1, shadow: true
    });

    // 8) gentle studio vignette — soft falloff pushes the plush forward
    const vg = ctx.createRadialGradient(cx, baseY - h * 0.30, w * 0.10, cx, baseY - h * 0.30, w * 0.78);
    vg.addColorStop(0, 'rgba(92,62,120,0)');
    vg.addColorStop(0.68, 'rgba(92,62,120,0.02)');
    vg.addColorStop(1, 'rgba(92,62,120,0.11)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  DTA.Character = { draw, resolveLook, renderThumb, renderStage, SPECIES };
})(typeof window !== 'undefined' ? window : globalThis);
