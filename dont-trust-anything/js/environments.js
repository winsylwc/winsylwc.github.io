/* Don't Trust Anything! — twelve pastel toy-box environments, platforms, traps & hazards */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const U = DTA.Util;
  const C = DTA.Config;
  const W = C.SCREEN_W, H = C.SCREEN_H, GY = C.GROUND_Y;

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
    ctx.fillStyle = style; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function stroke(ctx, style, lw, cap) {
    ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function wrap(v, m) { return ((v % m) + m) % m; }
  function seeded(envId, n, salt) {
    const rng = U.mulberry32(U.hashString(envId + ':' + (salt || 0)));
    const a = []; for (let i = 0; i < n; i++) a.push(rng());
    return a;
  }
  function cloud(ctx, x, y, s, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 0.85 : alpha; ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, 48 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 38 * s, y + 8 * s, 30 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, y + 9 * s, 34 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 6 * s, y - 14 * s, 28 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 20 * s, y - 6 * s, 24 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }
  function sunGlow(ctx, x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, U.rgba(color, alpha));
    g.addColorStop(0.45, U.rgba(color, alpha * 0.35));
    g.addColorStop(1, U.rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function hill(ctx, baseY, amp, freq, phase, color, bottom) {
    ctx.beginPath(); ctx.moveTo(-40, bottom || 760);
    for (let x = -40; x <= W + 40; x += 18) {
      const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.34;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 40, bottom || 760); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function snowflake(ctx, x, y, r, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1, r * 0.35); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
    }
    ctx.restore();
  }
  function drawBirdFar(ctx, x, y, s, color, flap) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const f = Math.sin(flap) * 4;
    ctx.beginPath(); ctx.moveTo(-9, -f); ctx.quadraticCurveTo(-4, -4, 0, 0); ctx.quadraticCurveTo(4, -4, 9, -f); ctx.stroke();
    ctx.restore();
  }
  // soft elliptical contact shadow built from a radial gradient
  function softShadow(ctx, cx, cy, rx, ry, color, alpha) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0, U.rgba(color || '#2A1740', alpha == null ? 0.30 : alpha));
    g.addColorStop(0.55, U.rgba(color || '#2A1740', (alpha == null ? 0.30 : alpha) * 0.45));
    g.addColorStop(1, U.rgba(color || '#2A1740', 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // animated specular glint sweep (clipped to current path by caller)
  function glintSweep(ctx, cx, cy, r, t, phase, alpha) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-0.5);
    const p = ((t * 0.55 + (phase || 0)) % 1 + 1) % 1;
    const gx = -r * 1.5 + p * r * 3;
    ctx.fillStyle = lin(ctx, gx - r * 0.3, 0, gx + r * 0.3, 0, [[0, 'rgba(255,255,255,0)'], [0.5, `rgba(255,255,255,${alpha == null ? 0.55 : alpha})`], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(gx - r * 0.3, -r * 1.4, r * 0.6, r * 2.8);
    ctx.restore();
  }

  // ===========================================================================
  // BACKGROUNDS
  // ===========================================================================
  const SKY = {
    polar: ['#A6DCFF', '#DFF3FF', '#FFF1FA'],
    grassland: ['#9CDFFF', '#D6F6E4', '#FFF8DF'],
    city: ['#FFD0B5', '#FFBFD8', '#C5B6FF'],
    underwater: ['#7FE7E0', '#2E9CC4', '#1B4F8E'],
    highland: ['#FFE4B0', '#FFCBA7', '#BCD9FF'],
    european: ['#FFE0E8', '#FFD8C3', '#D0E0FF'],
    ruins: ['#C3E8CE', '#7DCDA3', '#2F7E63'],
    space: ['#110D33', '#281C5E', '#553A99'],
    tech: ['#0B1636', '#1A2B63', '#351C5C'],
    sky: ['#8FD3FF', '#C9EAFF', '#FFE9F6'],
    abyss: ['#120E30', '#22205A', '#0E3A50'],
    cave: ['#4A3A34', '#2B2630', '#151E29'],
    music: ['#C9B0FF', '#E9D8FF', '#FFE3F0'],
    museum: ['#F3E1BC', '#E3D1B4', '#D3DBE8'],
    palace: ['#FFC9B0', '#FFDDB0', '#FFEECF']
  };

  const BG = {
    polar(ctx, camX, t) {
      sunGlow(ctx, 1010, 135, 190, '#FFFFFF', 0.7);
      U.circle(ctx, 1010, 135, 46); fill(ctx, '#FFFDF4');
      // aurora ribbons
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const grad = ctx.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, 'rgba(140,246,214,0)');
        grad.addColorStop(0.3, k === 1 ? 'rgba(190,170,255,0.3)' : 'rgba(130,245,210,0.3)');
        grad.addColorStop(0.62, k === 2 ? 'rgba(255,170,225,0.26)' : 'rgba(150,220,255,0.26)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (let x = -60; x <= W + 60; x += 36) {
            const y = 105 + k * 42 + Math.sin(x * 0.0052 + t * 0.42 + k * 1.4) * 36 + Math.sin(x * 0.012 - t * 0.27 + k) * 13;
            if (x === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = grad; ctx.lineWidth = pass === 0 ? 46 - k * 8 : 18 - k * 3; ctx.lineCap = 'round'; ctx.stroke();
        }
      }
      ctx.restore();
      // far mountains
      let off = -(camX * 0.07 % 560);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 560;
        ctx.beginPath(); ctx.moveTo(bx - 20, 500); ctx.lineTo(bx + 140, 280 + (i & 1) * 34); ctx.lineTo(bx + 300, 500); ctx.closePath();
        fill(ctx, lin(ctx, 0, 280, 0, 500, [[0, '#D7ECFF'], [1, '#A9D2F2']]));
        ctx.beginPath(); ctx.moveTo(bx + 95, 347 + (i & 1) * 10); ctx.lineTo(bx + 140, 280 + (i & 1) * 34); ctx.lineTo(bx + 186, 347 + (i & 1) * 10);
        ctx.lineTo(bx + 162, 358 + (i & 1) * 10); ctx.lineTo(bx + 140, 340 + (i & 1) * 10); ctx.lineTo(bx + 118, 362 + (i & 1) * 10); ctx.closePath();
        fill(ctx, '#FFFFFF');
        // second smaller peak
        ctx.beginPath(); ctx.moveTo(bx + 250, 500); ctx.lineTo(bx + 360, 340); ctx.lineTo(bx + 480, 500); ctx.closePath();
        fill(ctx, lin(ctx, 0, 340, 0, 500, [[0, '#CDE6FC'], [1, '#A2CBEE']]));
        ctx.beginPath(); ctx.moveTo(bx + 325, 388); ctx.lineTo(bx + 360, 340); ctx.lineTo(bx + 398, 388); ctx.lineTo(bx + 360, 376); ctx.closePath(); fill(ctx, '#FFFFFF');
      }
      // mid ice hills
      off = -(camX * 0.2 % 480);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 480;
        ctx.beginPath(); ctx.moveTo(bx - 30, 620); ctx.quadraticCurveTo(bx + 60, 470, bx + 170, 505); ctx.quadraticCurveTo(bx + 250, 525, bx + 330, 620); ctx.closePath();
        fill(ctx, lin(ctx, 0, 480, 0, 620, [[0, '#F2FBFF'], [1, '#BEE4FA']]), 'rgba(150,200,235,0.35)', 2);
        ctx.beginPath(); ctx.moveTo(bx + 70, 540); ctx.quadraticCurveTo(bx + 150, 505, bx + 235, 560); stroke(ctx, 'rgba(255,255,255,0.7)', 5);
      }
      // falling snow
      const a = seeded('polar', 70, 3);
      for (let i = 0; i < 12; i++) {
        const sp = 0.5 + (i % 5) * 0.22;
        const x = wrap(a[i] * 1400 - camX * 0.25 + Math.sin(t * 0.8 + i) * 24, 1400) - 60;
        const y = wrap(a[(i * 7 + 3) % 70] * 760 + t * (22 + sp * 34), 780) - 30;
        const r = 2.4 + (i % 4) * 1.1;
        if (i % 6 === 0) snowflake(ctx, x, y, r * 2.2, 0.75);
        else { U.circle(ctx, x, y, r); fill(ctx, `rgba(255,255,255,${0.45 + sp * 0.3})`); }
      }
    },

    grassland(ctx, camX, t) {
      sunGlow(ctx, 1035, 125, 180, '#FFF4C2', 0.8);
      U.circle(ctx, 1035, 125, 44); fill(ctx, '#FFF7D6');
      // clouds
      const cs = seeded('grassland', 12, 1);
      for (let i = 0; i < 4; i++) {
        const x = wrap(cs[i] * 1500 - camX * 0.05 + t * 4, 1500) - 120;
        cloud(ctx, x, 95 + i * 42, 0.8 + cs[i + 4] * 0.55, '#FFFFFF', 0.9);
      }
      // far hills
      hill(ctx, 462, 34, 0.0042, 0.6 + camX * 0.0005, '#C4EBBE');
      hill(ctx, 512, 40, 0.0058, 2.1 + camX * 0.0009, '#9CDBA4');
      // far trees
      let off = -(camX * 0.14 % 380);
      for (let i = -1; i < 5; i++) {
        const x = off + i * 380 + 70, y = 476 + Math.sin((off + i * 380) * 0.0058 + 2.1) * 30;
        ctx.fillStyle = '#B98A6A'; ctx.fillRect(x - 4, y - 8, 8, 36);
        U.circle(ctx, x, y - 22, 24); fill(ctx, '#8FD19B');
        U.circle(ctx, x - 16, y - 10, 16); fill(ctx, '#9FDDA7');
        U.circle(ctx, x + 15, y - 12, 17); fill(ctx, '#84C892');
        U.circle(ctx, x - 6, y - 30, 12); fill(ctx, 'rgba(255,255,255,0.18)');
      }
      // mid hill flowers
      hill(ctx, 558, 26, 0.007, 4.0 + camX * 0.0014, '#82CF95');
      const fs = seeded('grassland', 30, 5);
      for (let i = 0; i < 8; i++) {
        const x = wrap(fs[i] * 1400 - camX * 0.3, 1400) - 40;
        const y = 560 + Math.sin((x - camX * 0.3) * 0.007 + 4.0) * 20 + fs[i + 6] * 22;
        U.circle(ctx, x, y, 3); fill(ctx, i % 3 === 0 ? '#FFE27A' : i % 3 === 1 ? '#FFB3CB' : '#FFFFFF');
        U.circle(ctx, x, y, 1.2); fill(ctx, '#FFB347');
      }
    },

    city(ctx, camX, t) {
      sunGlow(ctx, 270, 170, 220, '#FFF1C8', 0.8);
      U.circle(ctx, 270, 170, 74); fill(ctx, '#FFF3D6');
      for (let i = 0; i < 3; i++) {
        const x = wrap(i * 520 + 180 - camX * 0.04 + t * 3, 1500) - 100;
        cloud(ctx, x, 110 + i * 46, 1.0 + i * 0.2, i === 1 ? '#FFE1EE' : '#FFFFFF', 0.65);
      }
      // far skyline
      let off = -(camX * 0.06 % 1040);
      const hs = seeded('city', 30, 2);
      for (let i = -1; i < 17; i++) {
        const x = off + i * 64, bh = 110 + hs[(i + 30) % 30] * 180;
        ctx.fillStyle = 'rgba(201,172,236,0.85)';
        ctx.fillRect(x, 580 - bh, 52, bh + 20);
        if (i % 3 === 0) ctx.fillRect(x + 22, 580 - bh - 26, 5, 26);
        ctx.fillStyle = 'rgba(255,245,210,0.5)';
        for (let wy = 580 - bh + 16; wy < 560; wy += 22) for (let wx = x + 8; wx < x + 44; wx += 14) ctx.fillRect(wx, wy, 6, 9);
      }
      // mid skyline
      off = -(camX * 0.17 % 1120);
      const hs2 = seeded('city', 24, 7);
      for (let i = -1; i < 11; i++) {
        const x = off + i * 112, bh = 190 + hs2[(i + 24) % 24] * 190, bw = 82 + ((i + 3) % 3) * 12;
        ctx.fillStyle = lin(ctx, 0, 600 - bh, 0, 600, [[0, '#9A88D8'], [1, '#6C5DB6']]);
        ctx.fillRect(x, 600 - bh, bw, bh + 20);
        // roof details
        if (i % 2 === 0) { ctx.fillStyle = '#6C5DB6'; ctx.fillRect(x + bw / 2 - 3, 600 - bh - 34, 6, 34); U.circle(ctx, x + bw / 2, 600 - bh - 36, 4); fill(ctx, '#FF8FA3'); }
        else { ctx.fillStyle = '#5D50A6'; ctx.fillRect(x + 12, 600 - bh - 16, 24, 16); ctx.fillRect(x + 15, 600 - bh - 22, 18, 7); }
        // windows
        for (let r = 0; r < Math.floor((bh - 20) / 30); r++) {
          for (let c = 0; c < Math.floor((bw - 12) / 20); c++) {
            const lit = ((i * 7 + r * 3 + c * 5) % 7) < 3;
            ctx.fillStyle = lit ? 'rgba(255,235,160,0.9)' : 'rgba(255,255,255,0.13)';
            ctx.fillRect(x + 10 + c * 20, 600 - bh + 18 + r * 30, 11, 15);
          }
        }
      }
      // bottom haze
      ctx.fillStyle = lin(ctx, 0, 520, 0, 720, [[0, 'rgba(255,200,225,0)'], [1, 'rgba(255,190,220,0.35)']]);
      ctx.fillRect(0, 500, W, 220);
      // drifting balloons
      for (let i = 0; i < 4; i++) {
        const x = wrap(i * 370 + 140 - camX * 0.12 + Math.sin(t * 0.5 + i) * 30, 1500) - 80;
        const y = 190 + i * 52 + Math.sin(t * 0.8 + i * 2) * 16;
        ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.quadraticCurveTo(x + 5, y + 30, x, y + 46); stroke(ctx, 'rgba(255,255,255,0.55)', 1.4);
        U.ellipse(ctx, x, y, 12, 15, 0); fill(ctx, ['#FF9FB2', '#9CC9FF', '#FFE27A', '#C4A1FF'][i], 'rgba(255,255,255,0.5)', 1.2);
        U.ellipse(ctx, x - 4, y - 5, 3, 4, -0.4); fill(ctx, 'rgba(255,255,255,0.45)');
      }
    },

    underwater(ctx, camX, t) {
      // light rays
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = 140 + i * 190 + Math.sin(t * 0.3 + i) * 30;
        ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 70, -10); ctx.lineTo(x + 180 + i * 30, 620); ctx.lineTo(x - 40, 620); ctx.closePath();
        ctx.fillStyle = 'rgba(220,255,250,0.07)'; ctx.fill();
      }
      ctx.restore();
      // far rocks / corals
      hill(ctx, 590, 40, 0.004, 1.2 + camX * 0.0004, 'rgba(38,121,164,0.75)');
      let off = -(camX * 0.12 % 420);
      for (let i = -1; i < 5; i++) {
        const bx = off + i * 420 + 90, by = 640;
        ctx.save(); ctx.globalAlpha = 0.65; stroke(ctx, '#2A7FA8', 12);
        [[-30, -110, -50, -160, -18, -190], [0, -120, 14, -190, -8, -215], [34, -100, 56, -150, 40, -175]].forEach(b => {
          ctx.beginPath(); ctx.moveTo(bx + b[0], by); ctx.quadraticCurveTo(bx + b[1], by + b[3] * 0.55, bx + b[2], by + b[3]); ctx.stroke();
        });
        ctx.restore();
      }
      // fish schools
      for (let s = 0; s < 3; s++) {
        const dir = s % 2 === 0 ? 1 : -1;
        const bx = wrap(s * 430 + 200 - camX * 0.16 + t * 26 * dir, 1500) - 80;
        const by = 230 + s * 70;
        for (let i = 0; i < 5; i++) {
          const fx = bx + i * 34 + (i % 2) * 8, fy = by + Math.sin(t * 1.2 + i * 0.7 + s) * 8 + (i % 2) * 14;
          ctx.save(); ctx.translate(fx, fy); ctx.scale(dir, 1);
          U.ellipse(ctx, 0, 0, 10, 5, 0); fill(ctx, s === 1 ? 'rgba(255,190,205,0.8)' : 'rgba(255,225,180,0.8)');
          ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-16, -6); ctx.lineTo(-16, 6); ctx.closePath(); fill(ctx, s === 1 ? 'rgba(255,170,195,0.8)' : 'rgba(255,205,150,0.8)');
          U.circle(ctx, 5, -1, 1.2); fill(ctx, '#1B4F8E'); ctx.restore();
        }
      }
      // seaweed
      off = -(camX * 0.24 % 360);
      for (let i = -1; i < 6; i++) {
        const bx = off + i * 360 + 60, hgt = 150 + (i & 1) * 50;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let yy = 0; yy <= hgt; yy += 14) {
            const xx = bx + k * 16 + Math.sin(yy * 0.028 + t * 1.4 + i + k) * (10 + yy * 0.05);
            if (yy === 0) ctx.moveTo(xx, 720); else ctx.lineTo(xx, 720 - yy);
          }
          stroke(ctx, k === 1 ? 'rgba(70,180,150,0.7)' : 'rgba(52,155,148,0.6)', 9 - k * 2);
        }
      }
      // bubbles
      const bs = seeded('underwater', 50, 4);
      for (let i = 0; i < 10; i++) {
        const sp = 18 + (i % 5) * 9;
        const x = wrap(bs[i] * 1360 - camX * 0.28 + Math.sin(t * 0.9 + i * 1.3) * 18, 1360) - 40;
        const y = wrap(720 - (bs[(i * 3 + 7) % 50] * 720 + t * sp), 760);
        const r = 2 + (i % 4) * 1.5;
        U.circle(ctx, x, y, r); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
        U.circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.25); fill(ctx, 'rgba(255,255,255,0.7)');
      }
      // distant jellyfish decor
      for (let i = 0; i < 3; i++) {
        const x = wrap(i * 470 + 260 - camX * 0.1, 1500) - 60, y = 170 + i * 40 + Math.sin(t * 0.7 + i) * 18;
        ctx.save(); ctx.globalAlpha = 0.35;
        U.ellipse(ctx, x, y, 20, 15, 0); fill(ctx, i % 2 ? '#FFC1E3' : '#C7B8FF');
        for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + k * 9, y + 10); ctx.quadraticCurveTo(x + k * 9 + Math.sin(t + k) * 8, y + 28, x + k * 9, y + 44); stroke(ctx, '#FFD6EE', 2.5); }
        ctx.restore();
      }
      // depth vignette
      ctx.fillStyle = lin(ctx, 0, 480, 0, 720, [[0, 'rgba(12,60,110,0)'], [1, 'rgba(12,50,100,0.4)']]);
      ctx.fillRect(0, 460, W, 260);
    },

    highland(ctx, camX, t) {
      sunGlow(ctx, 950, 150, 210, '#FFF2C4', 0.8);
      U.circle(ctx, 950, 150, 52); fill(ctx, '#FFF8DE');
      for (let i = 0; i < 3; i++) cloud(ctx, wrap(i * 480 + 220 - camX * 0.04 + t * 4, 1500) - 100, 205 + i * 28, 0.85, '#FFFFFF', 0.7);
      // far snow peaks
      let off = -(camX * 0.06 % 520);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 520;
        ctx.beginPath(); ctx.moveTo(bx - 30, 520); ctx.lineTo(bx + 170, 265 + (i & 1) * 45); ctx.lineTo(bx + 390, 520); ctx.closePath();
        fill(ctx, lin(ctx, 0, 270, 0, 520, [[0, '#C6D4F7'], [1, '#9FB6E8']]));
        ctx.beginPath(); ctx.moveTo(bx + 118, 340 + (i & 1) * 22); ctx.lineTo(bx + 170, 265 + (i & 1) * 45); ctx.lineTo(bx + 226, 340 + (i & 1) * 22);
        ctx.lineTo(bx + 196, 356 + (i & 1) * 22); ctx.lineTo(bx + 170, 332 + (i & 1) * 22); ctx.lineTo(bx + 144, 360 + (i & 1) * 22); ctx.closePath(); fill(ctx, '#FFFFFF');
        ctx.beginPath(); ctx.moveTo(bx + 280, 520); ctx.lineTo(bx + 420, 350); ctx.lineTo(bx + 590, 520); ctx.closePath();
        fill(ctx, lin(ctx, 0, 350, 0, 520, [[0, '#B7C9F2'], [1, '#90A9DF']]));
        ctx.beginPath(); ctx.moveTo(bx + 388, 392); ctx.lineTo(bx + 420, 350); ctx.lineTo(bx + 458, 392); ctx.lineTo(bx + 420, 380); ctx.closePath(); fill(ctx, '#FFFFFF');
      }
      // mid mesas
      off = -(camX * 0.18 % 600);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 600, top = 430 + (i & 1) * 28;
        ctx.beginPath(); ctx.moveTo(bx - 20, 640); ctx.lineTo(bx + 70, top); ctx.lineTo(bx + 330, top); ctx.lineTo(bx + 430, 640); ctx.closePath();
        fill(ctx, lin(ctx, 0, top, 0, 640, [[0, '#E9AE6A'], [0.55, '#DA9553'], [1, '#C07D46']]));
        // strata
        ctx.save(); ctx.globalAlpha = 0.25;
        [top + 40, top + 86, top + 134].forEach((sy, k) => { ctx.beginPath(); ctx.moveTo(bx + 40 + k * 8, sy); ctx.lineTo(bx + 350 - k * 8, sy); stroke(ctx, '#8F5A33', 5); });
        ctx.restore();
        // grass top
        ctx.beginPath(); ctx.moveTo(bx + 64, top + 2); ctx.lineTo(bx + 72, top - 12); ctx.lineTo(bx + 330, top - 12); ctx.lineTo(bx + 338, top + 2); ctx.closePath();
        fill(ctx, lin(ctx, 0, top - 12, 0, top + 2, [[0, '#C9D67E'], [1, '#A8BC62']]));
        // shadowed side
        ctx.beginPath(); ctx.moveTo(bx + 330, top - 12); ctx.lineTo(bx + 430, 640); ctx.lineTo(bx + 340, 640); ctx.lineTo(bx + 300, top + 2); ctx.closePath();
        ctx.fillStyle = 'rgba(120,70,40,0.16)'; ctx.fill();
      }
      hill(ctx, 588, 22, 0.006, 2.0 + camX * 0.0012, '#CE8C52');
      // tiny far birds
      for (let i = 0; i < 4; i++) {
        drawBirdFar(ctx, wrap(i * 340 + 200 - camX * 0.08 + t * 12, 1400) - 50, 190 + i * 26 + Math.sin(t * 0.8 + i) * 10, 1.1, 'rgba(110,90,120,0.5)', t * 6 + i * 1.7);
      }
    },

    european(ctx, camX, t) {
      sunGlow(ctx, 310, 140, 210, '#FFF3D8', 0.75);
      for (let i = 0; i < 4; i++) cloud(ctx, wrap(i * 400 + 150 - camX * 0.04 + t * 3, 1500) - 100, 95 + (i % 3) * 44, 0.85 + (i % 2) * 0.3, '#FFFFFF', 0.8);
      // far chateaux / pastel town
      let off = -(camX * 0.07 % 880);
      const hs = seeded('european', 20, 3);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 880 + 60;
        const bld = (x, w, h, body, roof, roofH, tower) => {
          ctx.fillStyle = body; ctx.fillRect(x, 560 - h, w, h + 30);
          ctx.beginPath(); ctx.moveTo(x - 8, 560 - h); ctx.lineTo(x + w / 2, 560 - h - roofH); ctx.lineTo(x + w + 8, 560 - h); ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
          if (tower) {
            ctx.fillStyle = body; ctx.fillRect(x + w / 2 - 15, 560 - h - roofH - 46, 30, 60);
            ctx.beginPath(); ctx.moveTo(x + w / 2 - 21, 560 - h - roofH - 44); ctx.lineTo(x + w / 2, 560 - h - roofH - 98); ctx.lineTo(x + w / 2 + 21, 560 - h - roofH - 44); ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
            ctx.beginPath(); ctx.moveTo(x + w / 2, 560 - h - roofH - 98); ctx.lineTo(x + w / 2, 560 - h - roofH - 114); stroke(ctx, '#8B7A9A', 2);
            ctx.beginPath(); ctx.moveTo(x + w / 2, 560 - h - roofH - 114); ctx.lineTo(x + w / 2 + 14, 560 - h - roofH - 108); ctx.lineTo(x + w / 2, 560 - h - roofH - 102); ctx.closePath(); ctx.fillStyle = '#FF9FB2'; ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          for (let wy = 560 - h + 18; wy < 545; wy += 28) for (let wx = x + 12; wx < x + w - 14; wx += 24) { U.rr(ctx, wx, wy, 10, 15, 3); ctx.fill(); }
        };
        bld(bx, 120, 130 + hs[(i + 4) % 20] * 40, '#F5C6D3', '#D98FA8', 56, true);
        bld(bx + 150, 100, 100 + hs[(i + 7) % 20] * 34, '#D6C9F5', '#A592DE', 46, false);
        bld(bx + 280, 140, 120 + hs[(i + 2) % 20] * 30, '#FFE6C4', '#E5B27C', 50, true);
        bld(bx + 450, 110, 110 + hs[(i + 9) % 20] * 30, '#C4E8DA', '#82C4AE', 52, false);
        bld(bx + 600, 130, 140 + hs[(i + 5) % 20] * 30, '#F8D9E6', '#DD9AB4', 60, true);
      }
      // mid row of facades
      off = -(camX * 0.19 % 1100);
      for (let i = -1; i < 3; i++) {
        const bx = off + i * 1100;
        const cols = ['#F6D8C8', '#E8D5F2', '#FFF0D4', '#D6E9F5'];
        for (let k = 0; k < 8; k++) {
          const x = bx + k * 138, w = 130, h = 140 + ((k * 37) % 40);
          ctx.fillStyle = cols[k % 4]; ctx.fillRect(x, 600 - h, w, h + 20);
          ctx.fillStyle = 'rgba(180,140,150,0.35)'; ctx.fillRect(x, 600 - h, w, 8);
          // windows with awnings
          for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
            const wx = x + 24 + c * 52, wy = 600 - h + 26 + r * 54;
            U.rr(ctx, wx, wy, 30, 36, 6); fill(ctx, 'rgba(255,250,235,0.75)', 'rgba(160,120,130,0.35)', 2);
            ctx.fillStyle = ['#FF9FB2', '#7FD8C4', '#FFD36E', '#B8A6FF'][k % 4];
            ctx.beginPath(); ctx.moveTo(wx - 5, wy); ctx.lineTo(wx + 35, wy); ctx.lineTo(wx + 30, wy - 10); ctx.lineTo(wx, wy - 10); ctx.closePath(); ctx.fill();
          }
        }
      }
      // bunting
      for (let s = 0; s < 2; s++) {
        const y0 = 170 + s * 74, sag = 46;
        ctx.beginPath(); ctx.moveTo(-40, y0);
        for (let x = -40; x <= W + 40; x += 40) ctx.lineTo(x, y0 + Math.sin((x + camX * 0.22 + s * 200) * 0.0042) * sag + sag);
        stroke(ctx, 'rgba(150,120,130,0.35)', 2);
        const cols = ['#FF9FB2', '#FFD36E', '#9FE3D0', '#B8A6FF', '#FFB56B'];
        for (let x = -30; x <= W + 40; x += 44) {
          const wx = x - wrap(camX * 0.22 + s * 200, 44);
          const yy = y0 + Math.sin((wx + camX * 0.22 + s * 200) * 0.0042) * sag + sag;
          ctx.beginPath(); ctx.moveTo(wx - 10, yy); ctx.lineTo(wx + 10, yy); ctx.lineTo(wx, yy + 20); ctx.closePath();
          ctx.fillStyle = cols[Math.floor(wrap(wx, 220) / 44) % 5]; ctx.fill();
        }
      }
      // lamp posts
      off = -(camX * 0.28 % 520);
      for (let i = -1; i < 4; i++) {
        const x = off + i * 520 + 80;
        ctx.fillStyle = '#7C6B8F'; ctx.fillRect(x - 3, 470, 6, 140); ctx.fillRect(x - 9, 604, 18, 8);
        ctx.beginPath(); ctx.moveTo(x, 472); ctx.quadraticCurveTo(x, 448, x + 18, 450); stroke(ctx, '#7C6B8F', 4);
        U.circle(ctx, x + 20, 456, 9); fill(ctx, '#FFF1B8', 'rgba(160,130,100,0.5)', 2);
        sunGlow(ctx, x + 20, 456, 42, '#FFE9A0', 0.5);
      }
      ctx.fillStyle = lin(ctx, 0, 560, 0, 720, [[0, 'rgba(255,220,235,0)'], [1, 'rgba(255,205,225,0.28)']]); ctx.fillRect(0, 540, W, 180);
    },

    ruins(ctx, camX, t) {
      // god rays
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(140 + i * 190, -10); ctx.lineTo(240 + i * 190, -10); ctx.lineTo(540 + i * 240, 700); ctx.lineTo(250 + i * 200, 700); ctx.closePath();
        ctx.fillStyle = 'rgba(240,255,200,0.07)'; ctx.fill();
      }
      ctx.restore();
      // far canopy / hills
      hill(ctx, 500, 34, 0.004, 1.5 + camX * 0.0004, 'rgba(74,150,124,0.55)');
      // far temple pyramid
      let off = wrap(520 - camX * 0.07, 1600) - 200;
      for (let s = 0; s < 6; s++) {
        const w = 380 - s * 56, x = off + s * 28, y = 560 - s * 34;
        ctx.fillStyle = s % 2 ? 'rgba(62,143,118,0.85)' : 'rgba(72,156,128,0.85)';
        ctx.fillRect(x, y - 34, w, 34);
        ctx.fillStyle = 'rgba(160,215,170,0.35)'; ctx.fillRect(x, y - 34, w, 6);
      }
      ctx.fillStyle = 'rgba(56,130,108,0.9)'; ctx.fillRect(off + 158, 356, 64, 44);
      ctx.beginPath(); ctx.moveTo(off + 148, 360); ctx.lineTo(off + 190, 326); ctx.lineTo(off + 232, 360); ctx.closePath(); ctx.fill();
      // second temple
      off = wrap(1150 - camX * 0.07, 1600) - 200;
      for (let s = 0; s < 4; s++) { const w = 250 - s * 48, x = off + s * 24, y = 560 - s * 36; ctx.fillStyle = 'rgba(78,158,132,0.7)'; ctx.fillRect(x, y - 36, w, 36); }
      // hanging vines from top
      const vs = seeded('ruins', 20, 2);
      for (let i = 0; i < 9; i++) {
        const x = wrap(vs[i] * 1400 - camX * 0.12, 1400) - 40, len = 90 + vs[i + 9] * 150;
        ctx.beginPath(); ctx.moveTo(x, -10);
        for (let yy = 0; yy <= len; yy += 16) ctx.lineTo(x + Math.sin(yy * 0.05 + t * 0.8 + i) * 12, yy);
        stroke(ctx, 'rgba(46,120,96,0.7)', 4);
        for (let k = 1; k <= 5; k++) { const yy = (len / 5) * k, xx = x + Math.sin(yy * 0.05 + t * 0.8 + i) * 12; ctx.save(); ctx.translate(xx, yy); ctx.rotate(0.5 + k); U.ellipse(ctx, 0, 0, 9, 4, 0); fill(ctx, k % 2 ? 'rgba(86,166,124,0.85)' : 'rgba(116,190,140,0.85)'); ctx.restore(); }
      }
      // mid broken columns and arches
      off = -(camX * 0.23 % 500);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 500 + 70;
        // column
        ctx.fillStyle = lin(ctx, 0, 420, 0, 620, [[0, '#9BC0AB'], [1, '#6E9C8B']]);
        ctx.fillRect(bx, 448, 46, 170);
        ctx.fillRect(bx - 9, 438, 64, 16); ctx.fillRect(bx - 7, 606, 60, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(bx + 6, 456, 8, 150);
        for (let yy = 470; yy < 600; yy += 26) { ctx.fillStyle = 'rgba(40,90,75,0.22)'; ctx.fillRect(bx, yy, 46, 3); }
        // moss cap
        U.rr(ctx, bx - 11, 430, 68, 12, 6); fill(ctx, '#86C48B');
        // arch fragment
        ctx.beginPath(); ctx.arc(bx + 250, 560, 90, Math.PI, 0); ctx.lineTo(bx + 340, 520); ctx.lineTo(bx + 250, 520); ctx.lineTo(bx + 160, 520); ctx.closePath();
        ctx.fillStyle = 'rgba(120,166,148,0.75)'; ctx.fill();
        ctx.fillStyle = '#78A895'; ctx.fillRect(bx + 158, 520, 26, 96); ctx.fillRect(bx + 314, 520, 26, 96);
        ctx.save(); ctx.globalAlpha = 0.7;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(bx + 200 + k * 30, 520); ctx.quadraticCurveTo(bx + 205 + k * 30, 550, bx + 198 + k * 30, 580); stroke(ctx, '#7CC28C', 4); }
        ctx.restore();
      }
      // foliage foreground bottom corners
      ctx.save(); ctx.globalAlpha = 0.85;
      [[0, 720, 1], [1280, 720, -1]].forEach(c => {
        for (let k = 0; k < 5; k++) { U.ellipse(ctx, c[0] + c[2] * (20 + k * 26), 720 - k * 12, 58, 26, c[2] * (-0.5 + k * 0.2)); fill(ctx, k % 2 ? '#3E8B72' : '#4FA383'); }
      });
      ctx.restore();
    },

    space(ctx, camX, t) {
      // nebula blobs
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const blobs = [[300, 230, 330, '#FF6FD8', 0.2], [980, 300, 380, '#5FD8FF', 0.16], [640, 520, 420, '#9C6BFF', 0.2], [1180, 120, 260, '#FFB86B', 0.1]];
      blobs.forEach((b, i) => {
        const bx = b[0] + Math.sin(t * 0.08 + i * 1.4) * 36, by = b[1] + Math.cos(t * 0.06 + i) * 24;
        const g = ctx.createRadialGradient(bx, by, 10, bx, by, b[2]);
        g.addColorStop(0, U.rgba(b[3], b[4])); g.addColorStop(0.6, U.rgba(b[3], b[4] * 0.35)); g.addColorStop(1, U.rgba(b[3], 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, b[2], 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
      // stars
      const ss = seeded('space', 180, 2);
      for (let i = 0; i < 26; i++) {
        const x = wrap(ss[i] * 1280 - camX * 0.02, 1280), y = ss[i + 90] * 700;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + (i % 5) * 0.25) + i * 1.9));
        const r = 1.5 + (i % 4) * 0.7;
        U.circle(ctx, x, y, r); fill(ctx, `rgba(255,${240 - (i % 3) * 20},${255 - (i % 4) * 15},${0.35 + tw * 0.6})`);
        if (i % 7 === 0) { ctx.save(); ctx.globalAlpha = tw * 0.8; U.starPath(ctx, x, y, 4, 6, 1.6, t * 0.4 + i); fill(ctx, '#FFFFFF'); ctx.restore(); }
      }
      // ringed planet
      const px = 1020, py = 150;
      ctx.save(); ctx.translate(px, py); ctx.rotate(-0.32);
      U.ellipse(ctx, 0, 0, 108, 26, 0); ctx.strokeStyle = 'rgba(255,205,245,0.55)'; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = 4; U.ellipse(ctx, 0, 0, 122, 32, 0); ctx.stroke();
      ctx.restore();
      U.circle(ctx, px, py, 58); fill(ctx, rad(ctx, px - 20, py - 22, 4, px, py, 64, [[0, '#E4D6FF'], [0.45, '#B79EFF'], [1, '#6F57C9']]));
      ctx.save(); ctx.globalAlpha = 0.25; [['#FFB3E6', 18], ['#FFF0B8', 34]].forEach((s, k) => { U.ellipse(ctx, px, py - 8 + k * 22, 56, 7, 0.05); fill(ctx, s[0]); }); ctx.restore();
      ctx.save(); ctx.translate(px, py); ctx.rotate(-0.32); ctx.beginPath(); ctx.ellipse(0, 0, 108, 26, 0, 0, Math.PI); ctx.strokeStyle = 'rgba(255,215,245,0.8)'; ctx.lineWidth = 10; ctx.stroke(); ctx.restore();
      U.circle(ctx, px - 20, py - 20, 10); fill(ctx, 'rgba(255,255,255,0.22)');
      // moon
      U.circle(ctx, 175, 135, 27); fill(ctx, rad(ctx, 167, 126, 2, 175, 135, 30, [[0, '#FFF6E6'], [1, '#E8CBB2']]));
      [[-8, -5, 5], [6, 6, 4], [10, -9, 3]].forEach(c => { U.circle(ctx, 175 + c[0], 135 + c[1], c[2]); fill(ctx, 'rgba(200,160,140,0.45)'); });
      // far asteroids
      const as = seeded('space', 30, 6);
      for (let i = 0; i < 7; i++) {
        const x = wrap(as[i] * 1500 - camX * 0.1 + t * (2 + i % 3), 1500) - 80, y = 180 + as[i + 7] * 360 + Math.sin(t * 0.5 + i) * 10, r = 12 + as[i + 14] * 20;
        U.circle(ctx, x, y, r); fill(ctx, lin(ctx, x - r, y - r, x + r, y + r, [[0, '#55489B'], [1, '#2C2560']]), 'rgba(180,160,255,0.22)', 1.5);
        U.circle(ctx, x - r * 0.3, y - r * 0.2, r * 0.22); fill(ctx, 'rgba(20,15,50,0.3)');
        U.circle(ctx, x + r * 0.25, y + r * 0.3, r * 0.15); fill(ctx, 'rgba(20,15,50,0.28)');
      }
      // shooting star
      const st = t % 7;
      if (st < 0.7) {
        const p = st / 0.7, sx = 250 + p * 320, sy = 80 + p * 130;
        ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 90, sy - 38); stroke(ctx, lin(ctx, sx, sy, sx - 90, sy - 38, [[0, '#FFFFFF'], [1, 'rgba(255,255,255,0)']]), 2.5); ctx.restore();
      }
    },

    tech(ctx, camX, t) {
      // grid horizon
      const hy = 438;
      const gl = ctx.createLinearGradient(0, hy - 30, 0, hy + 20);
      gl.addColorStop(0, 'rgba(95,227,240,0)'); gl.addColorStop(0.5, 'rgba(95,227,240,0.45)'); gl.addColorStop(1, 'rgba(255,126,219,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, hy - 30, W, 50);
      ctx.save(); ctx.lineWidth = 1.2;
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath(); ctx.moveTo(640 + i * 26, hy); ctx.lineTo(640 + i * 240, 760);
        ctx.strokeStyle = `rgba(95,227,240,${0.1 + (i % 2 === 0 ? 0.07 : 0)})`; ctx.stroke();
      }
      for (let i = 1; i <= 12; i++) {
        const y = hy + i * i * 2.3 + i * 6;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y);
        ctx.strokeStyle = `rgba(95,227,240,${Math.max(0.03, 0.16 - i * 0.01)})`; ctx.stroke();
      }
      ctx.restore();
      // vertical light pillars
      let off = -(camX * 0.1 % 460);
      for (let i = -1; i < 4; i++) {
        const x = off + i * 460 + 60;
        ctx.fillStyle = lin(ctx, 0, 150, 0, 600, [[0, 'rgba(95,227,240,0)'], [0.4, 'rgba(95,227,240,0.12)'], [1, 'rgba(95,227,240,0)']]);
        ctx.fillRect(x, 100, 54, 520);
        ctx.fillStyle = 'rgba(255,126,219,0.22)'; ctx.fillRect(x + 20, 160, 3, 380);
      }
      // floating holo panels
      const panels = [[220, 150, 190, 110, '#5FE3F0'], [840, 120, 220, 130, '#FF7EDB'], [540, 250, 150, 86, '#A78BFF']];
      panels.forEach((p, i) => {
        const x = wrap(p[0] - camX * 0.06 + Math.sin(t * 0.5 + i) * 16, 1600) - 160, y = p[1] + Math.sin(t * 0.8 + i * 2) * 10;
        U.rr(ctx, x, y, p[2], p[3], 14); ctx.fillStyle = U.rgba(p[4], 0.07); ctx.fill(); ctx.strokeStyle = U.rgba(p[4], 0.42); ctx.lineWidth = 2; ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const lw = (0.3 + ((i * 3 + k * 5) % 7) * 0.09) * (p[2] - 34);
          U.rr(ctx, x + 18, y + 22 + k * 18, lw, 6, 3); ctx.fillStyle = U.rgba(k === 0 ? '#FF7EDB' : p[4], 0.5); ctx.fill();
        }
      });
      // circuit traces
      const cs = seeded('tech', 20, 3);
      ctx.save(); ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const x = wrap(cs[i] * 1400 - camX * 0.14, 1400) - 60, y = 70 + i * 58;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 60, y); ctx.lineTo(x + 84, y + 24); ctx.lineTo(x + 150, y + 24);
        ctx.strokeStyle = i % 2 ? 'rgba(95,227,240,0.22)' : 'rgba(255,126,219,0.2)'; ctx.stroke();
        U.circle(ctx, x + 150, y + 24, 4); fill(ctx, i % 2 ? 'rgba(95,227,240,0.5)' : 'rgba(255,126,219,0.5)');
      }
      ctx.restore();
    },

    sky(ctx, camX, t) {
      sunGlow(ctx, 1040, 130, 210, '#FFF6D8', 0.85);
      U.circle(ctx, 1040, 130, 50); fill(ctx, '#FFFCEB');
      // soft rainbow arcs across the far sky
      ctx.save(); ctx.globalAlpha = 0.42; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ['#FFB3C6', '#FFD79A', '#FFF1A8', '#B6E8A8', '#A8DCF5', '#C7B8F5'].forEach((col, i) => {
        ctx.beginPath(); ctx.arc(300 - camX * 0.02, 700, 430 + i * 15, Math.PI * 1.08, Math.PI * 1.92);
        ctx.strokeStyle = col; ctx.stroke();
      });
      ctx.restore();
      // layered drifting clouds
      const cs = seeded('sky', 18, 1);
      for (let i = 0; i < 7; i++) {
        const depth = i % 3 === 0 ? 0.04 : 0.11;
        const x = wrap(cs[i] * 1600 - camX * depth + t * (2 + i % 3), 1600) - 160;
        const y = 118 + (i % 4) * 78 + Math.sin(t * 0.5 + i) * 6;
        cloud(ctx, x, y, 0.7 + cs[i + 9] * 0.7, i % 4 === 2 ? '#FFF0F8' : '#FFFFFF', 0.78);
      }
      // floating islands with grassy tops and tiny waterfalls
      const is = seeded('sky', 12, 6);
      for (let i = 0; i < 5; i++) {
        const x = wrap(is[i] * 1500 - camX * 0.16, 1500) - 100;
        const y = 300 + is[i + 6] * 180 + Math.sin(t * 0.6 + i) * 10;
        const w = 90 + (i % 3) * 26;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x, y + 18, x + w / 2, y);
        ctx.quadraticCurveTo(x + w * 0.2, y + 52, x, y + 58); ctx.quadraticCurveTo(x - w * 0.2, y + 46, x - w / 2, y); ctx.closePath();
        fill(ctx, lin(ctx, 0, y, 0, y + 58, [[0, '#B79AE8'], [1, '#7D6BB8']]), 'rgba(90,70,140,0.35)', 2);
        ctx.beginPath(); ctx.ellipse(x, y, w / 2, 9, 0, 0, Math.PI * 2);
        fill(ctx, lin(ctx, 0, y - 9, 0, y + 6, [[0, '#CDEFA8'], [1, '#8FCB7E']]));
        ctx.beginPath(); ctx.moveTo(x + w * 0.22, y + 20); ctx.lineTo(x + w * 0.24, y + 70 + Math.sin(t * 2 + i) * 6);
        stroke(ctx, 'rgba(190,235,255,0.55)', 3);
      }
      for (let i = 0; i < 4; i++) drawBirdFar(ctx, wrap(i * 330 + 170 - camX * 0.1 + t * 14, 1400) - 60, 210 + i * 24 + Math.sin(t * 0.7 + i) * 9, 1.0, 'rgba(120,130,170,0.55)', t * 6 + i * 1.5);
      const ps = seeded('sky', 40, 9);
      for (let i = 0; i < 14; i++) {
        const x = wrap(ps[i] * 1400 - camX * 0.22 + Math.sin(t * 0.8 + i) * 20, 1400) - 40;
        const y = wrap(ps[i + 14] * 720 + t * (12 + (i % 4) * 6), 760) - 20;
        U.ellipse(ctx, x, y, 3.5, 2, Math.sin(t + i) * 0.8); fill(ctx, i % 3 === 0 ? 'rgba(255,190,215,0.7)' : 'rgba(255,255,255,0.7)');
      }
    },

    abyss(ctx, camX, t) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = 160 + i * 260 + Math.sin(t * 0.25 + i) * 24;
        ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 58, -10); ctx.lineTo(x + 150 + i * 20, 640); ctx.lineTo(x - 30, 640); ctx.closePath();
        ctx.fillStyle = lin(ctx, 0, 0, 0, 640, [[0, 'rgba(120,220,240,0.12)'], [1, 'rgba(120,220,240,0)']]); ctx.fill();
      }
      ctx.restore();
      hill(ctx, 520, 40, 0.0036, 1.4 + camX * 0.0004, 'rgba(24,22,66,0.8)');
      const cs = seeded('abyss', 26, 3);
      for (let i = 0; i < 7; i++) {
        const x = wrap(cs[i] * 1500 - camX * 0.12, 1500) - 80;
        const base = 690 - (i % 3) * 40, hgt = 100 + cs[i + 9] * 150;
        const col = i % 2 ? '#4FE0D0' : '#A98BFF';
        ctx.save(); ctx.globalAlpha = 0.55; sunGlow(ctx, x, base - hgt * 0.6, hgt * 0.9, col, 0.45); ctx.restore();
        ctx.beginPath(); ctx.moveTo(x - 14, base); ctx.lineTo(x - 5, base - hgt); ctx.lineTo(x + 3, base - hgt * 0.7); ctx.lineTo(x + 16, base); ctx.closePath();
        fill(ctx, lin(ctx, x, base - hgt, x, base, [[0, U.rgba(col, 0.95)], [0.55, U.rgba(col, 0.45)], [1, U.rgba(col, 0.08)]]), U.rgba(col, 0.5), 1.6);
        ctx.beginPath(); ctx.moveTo(x + 6, base); ctx.lineTo(x + 2, base - hgt * 0.8); ctx.lineTo(x + 9, base - hgt * 0.5); ctx.lineTo(x + 18, base); ctx.closePath();
        fill(ctx, U.rgba(col, 0.35));
      }
      const ws = seeded('abyss', 18, 7);
      for (let i = 0; i < 6; i++) {
        const x = wrap(ws[i] * 1400 - camX * 0.18 + Math.sin(t * 0.6 + i) * 26, 1400) - 60;
        const y = 180 + ws[i + 9] * 300 + Math.sin(t * 0.9 + i * 1.4) * 16;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; sunGlow(ctx, x, y, 26, i % 2 ? '#7FE6DC' : '#B79EFF', 0.5); ctx.restore();
        U.circle(ctx, x, y, 4.5); fill(ctx, 'rgba(255,255,255,0.8)');
      }
      const ms = seeded('abyss', 50, 11);
      for (let i = 0; i < 18; i++) {
        const x = wrap(ms[i] * 1400 - camX * 0.25, 1400) - 30;
        const y = wrap(ms[i + 25] * 740 - t * (8 + (i % 5) * 5), 760);
        U.circle(ctx, x, y, 1.2 + (i % 3) * 0.7); fill(ctx, i % 2 ? 'rgba(140,240,230,0.55)' : 'rgba(190,160,255,0.55)');
      }
      ctx.fillStyle = lin(ctx, 0, 520, 0, 720, [[0, 'rgba(8,10,40,0)'], [1, 'rgba(6,12,36,0.55)']]); ctx.fillRect(0, 500, W, 220);
    },

    cave(ctx, camX, t) {
      sunGlow(ctx, 620, 470, 420, '#FFB86B', 0.12);
      hill(ctx, 470, 30, 0.0042, 0.8 + camX * 0.0005, 'rgba(60,48,44,0.7)');
      hill(ctx, 545, 26, 0.0058, 2.4 + camX * 0.0009, 'rgba(46,38,38,0.85)');
      let off = -(camX * 0.18 % 420);
      const ss = seeded('cave', 24, 2);
      for (let i = -1; i < 5; i++) {
        const x = off + i * 420 + 40 + ss[(i + 24) % 24] * 90;
        const len = 70 + ss[(i + 7 + 24) % 24] * 150;
        ctx.beginPath(); ctx.moveTo(x - 26, -10); ctx.lineTo(x, -10); ctx.lineTo(x + 8, len); ctx.lineTo(x + 26, -10); ctx.closePath();
        fill(ctx, lin(ctx, 0, 0, 0, len, [[0, '#6B5647'], [0.6, '#4C3B32'], [1, '#2E2422']]), 'rgba(30,22,18,0.5)', 1.5);
        ctx.beginPath(); ctx.moveTo(x - 4, -10); ctx.lineTo(x + 4, len * 0.8); stroke(ctx, 'rgba(255,210,160,0.14)', 3);
      }
      off = -(camX * 0.3 % 520);
      for (let i = -1; i < 4; i++) {
        const x = off + i * 520 + 120, len = 90 + ((i + 5) % 3) * 45;
        ctx.beginPath(); ctx.moveTo(x - 34, 720); ctx.lineTo(x - 10, 720 - len); ctx.lineTo(x + 4, 720 - len * 0.75); ctx.lineTo(x + 36, 720); ctx.closePath();
        fill(ctx, lin(ctx, 0, 720 - len, 0, 720, [[0, '#5A483A'], [1, '#2A201C']]), 'rgba(30,22,18,0.45)', 1.5);
      }
      const gs = seeded('cave', 20, 5);
      for (let i = 0; i < 7; i++) {
        const x = wrap(gs[i] * 1400 - camX * 0.22, 1400) - 50, y = 560 + gs[i + 10] * 100, r = 7 + gs[i + 5] * 6;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; sunGlow(ctx, x, y, r * 2.4, i % 2 ? '#8FE0B8' : '#FFD08A', 0.4); ctx.restore();
        ctx.fillStyle = '#C9B08A'; ctx.fillRect(x - 2, y, 4, 16);
        U.ellipse(ctx, x, y, r, r * 0.6, 0); fill(ctx, i % 2 ? '#8FE0B8' : '#FFD08A', 'rgba(80,60,40,0.4)', 1.2);
        U.circle(ctx, x - r * 0.3, y - 2, 1.6); fill(ctx, 'rgba(255,255,255,0.7)');
      }
      const ps = seeded('cave', 36, 8);
      for (let i = 0; i < 14; i++) {
        const x = wrap(ps[i] * 1400 - camX * 0.16 + Math.sin(t * 0.6 + i) * 18, 1400) - 30;
        const y = wrap(ps[i + 18] * 720 - t * (7 + (i % 4) * 4), 760);
        U.circle(ctx, x, y, 1 + (i % 3) * 0.6); fill(ctx, 'rgba(255,220,160,0.6)');
      }
      ctx.fillStyle = lin(ctx, 0, 560, 0, 720, [[0, 'rgba(30,20,18,0)'], [1, 'rgba(24,16,16,0.42)']]); ctx.fillRect(0, 540, W, 180);
    },

    music(ctx, camX, t) {
      // distant concert stage with a glowing spotlight halo
      sunGlow(ctx, 640, 300, 340, '#F0C8FF', 0.32);
      // floating staff lines that ripple gently
      for (let s = 0; s < 4; s++) {
        const y0 = 210 + s * 82;
        ctx.beginPath();
        for (let x = -40; x <= W + 40; x += 22) {
          const y = y0 + Math.sin((x + camX * 0.18) * 0.006 + t * 0.9 + s) * 12;
          if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        stroke(ctx, 'rgba(150,110,210,0.28)', 2.2);
      }
      // big soft notes drifting in the back
      const ns = seeded('music', 22, 3);
      const noteCols = ['#C4A1FF', '#FF9EC4', '#9FD8FF', '#FFD98A'];
      for (let i = 0; i < 9; i++) {
        const x = wrap(ns[i] * 1440 - camX * (0.08 + (i % 3) * 0.05) + t * 8, 1440) - 60;
        const y = 130 + ns[i + 11] * 350 + Math.sin(t * 0.8 + i) * 14;
        const r = 8 + (i % 3) * 3;
        ctx.save(); ctx.globalAlpha = 0.35; sunGlow(ctx, x, y, 30, noteCols[i % 4], 0.5); ctx.restore();
        U.ellipse(ctx, x, y, r, r * 0.72, -0.35); fill(ctx, noteCols[i % 4]);
        ctx.beginPath(); ctx.moveTo(x + r * 0.8, y - 2); ctx.lineTo(x + r * 0.8, y - 34); stroke(ctx, noteCols[i % 4], 3);
        ctx.beginPath(); ctx.moveTo(x + r * 0.8, y - 34); ctx.quadraticCurveTo(x + r * 2.6, y - 26, x + r * 2.2, y - 12); stroke(ctx, noteCols[i % 4], 3);
      }
      // speaker stacks / stage pillars
      let off = -(camX * 0.22 % 520);
      for (let i = -1; i < 5; i++) {
        const bx = off + i * 520 + 90, top = 430 + (i & 1) * 30;
        U.rr(ctx, bx, top, 84, 200, 12); fill(ctx, lin(ctx, 0, top, 0, top + 200, [[0, '#B49AE8'], [1, '#7C63BC']]), 'rgba(70,45,110,0.4)', 2);
        U.circle(ctx, bx + 42, top + 66, 24); fill(ctx, '#4B3A7C');
        U.circle(ctx, bx + 42, top + 66, 9); fill(ctx, '#C9A6F0');
        U.circle(ctx, bx + 42, top + 138, 17); fill(ctx, '#4B3A7C');
        U.circle(ctx, bx + 42, top + 138, 6); fill(ctx, '#FFB3D1');
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(bx + 8, top + 8, 6, 184);
      }
      // equalizer bars along the bottom
      off = -(camX * 0.3 % 96);
      const eq = seeded('music', 40, 7);
      for (let i = -1; i < 16; i++) {
        const bx = off + i * 96, bh = 40 + Math.abs(Math.sin(t * 3 + i * 0.9)) * (60 + eq[(i + 40) % 40] * 90);
        U.rr(ctx, bx + 20, 620 - bh, 44, bh, 10);
        fill(ctx, lin(ctx, 0, 620 - bh, 0, 620, [[0, 'rgba(255,158,196,0.5)'], [1, 'rgba(150,110,220,0.18)']]));
      }
    },

    museum(ctx, camX, t) {
      sunGlow(ctx, 300, 150, 230, '#FFF0CC', 0.7);
      // tall gallery hall: arched windows in the far wall
      let off = -(camX * 0.08 % 460);
      for (let i = -1; i < 5; i++) {
        const bx = off + i * 460 + 60;
        ctx.fillStyle = 'rgba(214,190,152,0.55)'; ctx.fillRect(bx, 300, 150, 300);
        ctx.beginPath(); ctx.moveTo(bx, 300); ctx.quadraticCurveTo(bx + 75, 210, bx + 150, 300); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx + 18, 300); ctx.quadraticCurveTo(bx + 75, 232, bx + 132, 300);
        ctx.lineTo(bx + 132, 560); ctx.lineTo(bx + 18, 560); ctx.closePath();
        fill(ctx, lin(ctx, 0, 260, 0, 560, [[0, 'rgba(190,222,244,0.85)'], [1, 'rgba(150,185,215,0.7)']]), 'rgba(150,120,85,0.45)', 2);
        ctx.beginPath(); ctx.moveTo(bx + 75, 240); ctx.lineTo(bx + 75, 560); ctx.moveTo(bx + 18, 430); ctx.lineTo(bx + 132, 430);
        stroke(ctx, 'rgba(160,130,95,0.5)', 3);
      }
      // ornate cornice near the top
      ctx.fillStyle = 'rgba(180,150,110,0.4)'; ctx.fillRect(0, 262, W, 20);
      for (let x = 0; x <= W; x += 58) { U.circle(ctx, x, 272, 6); fill(ctx, 'rgba(200,170,125,0.55)'); }
      // framed paintings floating in the mid-ground
      off = -(camX * 0.2 % 560);
      const cols = ['#F0C4B8', '#BFD8EF', '#E6D59A', '#D4BEEA'];
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 560 + 120, by = 330 + (i & 1) * 26;
        U.rr(ctx, bx, by, 110, 86, 6); fill(ctx, '#B98C55', 'rgba(105,75,45,0.6)', 3);
        U.rr(ctx, bx + 8, by + 8, 94, 70, 3); fill(ctx, cols[(i + 8) % 4], 'rgba(255,255,255,0.5)', 1.5);
        // tiny landscape inside the frame
        ctx.beginPath(); ctx.moveTo(bx + 12, by + 62); ctx.lineTo(bx + 42, by + 32); ctx.lineTo(bx + 62, by + 54); ctx.lineTo(bx + 84, by + 30); ctx.lineTo(bx + 98, by + 62); ctx.closePath();
        fill(ctx, 'rgba(120,160,130,0.65)');
        U.circle(ctx, bx + 78, by + 22, 8); fill(ctx, 'rgba(255,236,170,0.85)');
      }
      // marble statues on pedestals, standing between the tall windows
      off = -(camX * 0.16 % 460);
      for (let i = -1; i < 5; i++) {
        const sx = off + i * 460 + 320;
        ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#6B5538';
        ctx.beginPath(); ctx.ellipse(sx, 562, 34, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        // stepped stone plinth
        ctx.fillStyle = '#C6BCA8'; ctx.fillRect(sx - 26, 536, 52, 24);
        ctx.fillStyle = '#E2D9C6'; ctx.fillRect(sx - 31, 528, 62, 9);
        ctx.fillStyle = '#B4A88F'; ctx.fillRect(sx - 31, 558, 62, 4);
        // draped marble body
        ctx.beginPath(); ctx.moveTo(sx - 20, 528); ctx.lineTo(sx - 16, 468);
        ctx.quadraticCurveTo(sx - 12, 448, sx - 5, 446); ctx.lineTo(sx + 6, 446);
        ctx.quadraticCurveTo(sx + 15, 452, sx + 17, 470); ctx.lineTo(sx + 21, 528); ctx.closePath();
        fill(ctx, lin(ctx, sx - 20, 446, sx + 20, 528, [[0, '#FBF8F0'], [0.5, '#DED6C4'], [1, '#A99F89']]), 'rgba(120,105,80,0.55)', 1.8);
        ctx.beginPath(); ctx.moveTo(sx - 9, 466); ctx.quadraticCurveTo(sx - 2, 490, sx - 7, 524);
        ctx.moveTo(sx + 8, 466); ctx.quadraticCurveTo(sx + 2, 492, sx + 9, 524);
        stroke(ctx, 'rgba(130,115,90,0.4)', 1.8);
        ctx.beginPath(); ctx.moveTo(sx - 15, 462); ctx.quadraticCurveTo(sx - 27, 478, sx - 20, 502); stroke(ctx, '#EDE5D5', 6);
        ctx.beginPath(); ctx.moveTo(sx + 15, 462); ctx.quadraticCurveTo(sx + 26, 480, sx + 19, 500); stroke(ctx, '#EDE5D5', 6);
        // head, hair and neck
        ctx.fillStyle = '#DCD3C0'; ctx.fillRect(sx - 4, 443, 8, 8);
        U.ellipse(ctx, sx + 1, 430, 13, 15, 0); fill(ctx, rad(ctx, sx - 4, 423, 1, sx + 1, 430, 17, [[0, '#FFFDF6'], [1, '#C7BDAA']]), 'rgba(120,105,80,0.5)', 1.6);
        ctx.beginPath(); ctx.arc(sx + 1, 426, 13, Math.PI * 1.04, Math.PI * 1.96); stroke(ctx, '#C4BAA6', 5);
        U.ellipse(ctx, sx - 4, 424, 4, 2.4, -0.4); fill(ctx, 'rgba(255,255,255,0.5)');
        // small brass plaque on the plinth
        U.rr(ctx, sx - 12, 542, 24, 10, 2); fill(ctx, '#C9A05E', '#7A5A30', 1);
        ctx.fillStyle = 'rgba(90,65,35,0.7)'; ctx.fillRect(sx - 8, 545, 16, 1.5); ctx.fillRect(sx - 8, 548, 11, 1.5);
      }
      // glass display cases with blue-and-white porcelain vases and bronze ware
      off = -(camX * 0.16 % 460);
      for (let i = -1; i < 5; i++) {
        const vx = off + i * 460 + 90;
        U.rr(ctx, vx, 470, 100, 90, 4); fill(ctx, 'rgba(215,235,240,0.3)', 'rgba(150,175,180,0.65)', 2);
        ctx.fillStyle = '#B99A6E'; ctx.fillRect(vx - 4, 556, 108, 6);
        ctx.fillStyle = '#A58558'; ctx.fillRect(vx + 16, 550, 68, 5);
        // porcelain vase
        ctx.beginPath(); ctx.moveTo(vx + 44, 490); ctx.lineTo(vx + 39, 504);
        ctx.quadraticCurveTo(vx + 22, 516, vx + 27, 548); ctx.lineTo(vx + 63, 548);
        ctx.quadraticCurveTo(vx + 68, 516, vx + 51, 504); ctx.lineTo(vx + 46, 490); ctx.closePath();
        fill(ctx, lin(ctx, vx + 27, 490, vx + 63, 548, [[0, '#FBF8EC'], [1, '#CFDCE8']]), '#7E97B4', 1.8);
        ctx.strokeStyle = '#3F6BA4'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(vx + 28, 534); ctx.quadraticCurveTo(vx + 45, 542, vx + 62, 534); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(vx + 31, 518); ctx.quadraticCurveTo(vx + 45, 524, vx + 59, 518); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(vx + 45, 526); ctx.quadraticCurveTo(vx + 40, 534, vx + 45, 540); ctx.quadraticCurveTo(vx + 50, 534, vx + 45, 526); ctx.stroke();
        ctx.fillStyle = '#3F6BA4'; ctx.fillRect(vx + 42, 486, 6, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(vx + 7, 476, 8, 78);
      }
      // velvet ropes / barriers along the bottom
      off = -(camX * 0.32 % 420);
      for (let i = -1; i < 5; i++) {
        const bx = off + i * 420 + 50;
        ctx.fillStyle = '#8C6A46'; ctx.fillRect(bx, 560, 6, 120); U.circle(ctx, bx + 3, 558, 8); fill(ctx, '#C9A05E');
        ctx.beginPath(); ctx.moveTo(bx + 3, 566); ctx.quadraticCurveTo(bx + 110, 618, bx + 210, 566);
        stroke(ctx, 'rgba(150,70,80,0.75)', 5);
      }
      ctx.fillStyle = lin(ctx, 0, 560, 0, 720, [[0, 'rgba(120,90,60,0)'], [1, 'rgba(110,80,55,0.28)']]); ctx.fillRect(0, 560, W, 160);
    },

    palace(ctx, camX, t) {
      sunGlow(ctx, 1040, 130, 200, '#FFF0C0', 0.75);
      U.circle(ctx, 1040, 130, 46); fill(ctx, '#FFF6DA');
      for (let i = 0; i < 3; i++) cloud(ctx, wrap(i * 500 + 200 - camX * 0.04 + t * 3, 1500) - 120, 120 + i * 34, 0.8, '#FFFFFF', 0.6);
      hill(ctx, 470, 30, 0.0038, 1.1 + camX * 0.0004, 'rgba(150,120,130,0.35)');

      // A sweeping glazed-tile hip roof with upturned eaves, ridge beasts and tile ribs.
      const roof = (x, ridgeY, halfW, y0, y1) => {
        ctx.beginPath();
        ctx.moveTo(x - halfW - 26, y1); ctx.quadraticCurveTo(x, y0, x + halfW + 26, y1);
        ctx.quadraticCurveTo(x + halfW - 12, y1 + 22, x, y1 + 16);
        ctx.quadraticCurveTo(x - halfW + 12, y1 + 22, x - halfW - 26, y1); ctx.closePath();
        fill(ctx, lin(ctx, 0, y0 - 6, 0, y1 + 22, [[0, '#F8D574'], [0.5, '#E0A23E'], [1, '#B2701F']]), 'rgba(118,56,20,0.55)', 2);
        ctx.save(); ctx.globalAlpha = 0.38;
        for (let k = -6; k <= 6; k++) {
          const tx = x + k * (halfW / 6);
          ctx.beginPath(); ctx.moveTo(x + k * 7, y0 + 4); ctx.quadraticCurveTo(tx, y1 - 8, tx, y1 + 13);
          stroke(ctx, '#9A601C', 1.5);
        }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(x - halfW * 0.72, ridgeY); ctx.lineTo(x + halfW * 0.72, ridgeY); stroke(ctx, '#8A5218', 6);
        [x - halfW * 0.72, x + halfW * 0.72].forEach(rx => { U.circle(ctx, rx, ridgeY - 7, 7); fill(ctx, '#C88A32', '#7E4A14', 1.4); });
        for (let k = 0; k < 4; k++) { U.circle(ctx, x - halfW * 0.55 + k * 19, ridgeY - 3, 2.6); fill(ctx, '#F0C46A'); }
        ctx.beginPath(); ctx.moveTo(x - halfW - 26, y1); ctx.quadraticCurveTo(x - halfW - 34, y1 - 12, x - halfW - 8, y1 - 14); stroke(ctx, '#F0B24E', 4);
        ctx.beginPath(); ctx.moveTo(x + halfW + 26, y1); ctx.quadraticCurveTo(x + halfW + 34, y1 - 12, x + halfW + 8, y1 - 14); stroke(ctx, '#F0B24E', 4);
      };

      let off = -(camX * 0.14 % 680);
      for (let i = -1; i < 4; i++) {
        const bx = off + i * 680 + 40;
        // main vermilion wall
        ctx.fillStyle = lin(ctx, 0, 430, 0, 556, [[0, '#D9604C'], [1, '#A83B2E']]); ctx.fillRect(bx, 430, 592, 126);
        ctx.fillStyle = 'rgba(255,190,150,0.14)'; ctx.fillRect(bx, 434, 592, 6);
        // gilded lattice windows
        for (let k = 0; k < 3; k++) {
          const wx = bx + 40 + k * 180, wy = 462;
          U.rr(ctx, wx, wy, 92, 88, 4); fill(ctx, 'rgba(60,32,26,0.65)', '#E8C07A', 3);
          ctx.strokeStyle = 'rgba(232,192,122,0.8)'; ctx.lineWidth = 2;
          for (let a = 1; a < 5; a++) { ctx.beginPath(); ctx.moveTo(wx + a * 18, wy); ctx.lineTo(wx + a * 18, wy + 88); ctx.stroke(); }
          for (let b = 1; b < 5; b++) { ctx.beginPath(); ctx.moveTo(wx, wy + b * 18); ctx.lineTo(wx + 92, wy + b * 18); ctx.stroke(); }
        }
        // grand gate with rows of golden studs and ring handles
        const gx = bx + 250, gy = 460;
        ctx.fillStyle = '#B2372A'; ctx.fillRect(gx, gy, 92, 96);
        ctx.strokeStyle = '#E0B85A'; ctx.lineWidth = 3; ctx.strokeRect(gx, gy, 92, 96);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { U.circle(ctx, gx + 12 + c * 23, gy + 13 + r * 25, 3.6); fill(ctx, '#ECC25E'); }
        U.circle(ctx, gx + 30, gy + 62, 7); fill(ctx, '#E0B85A', '#8A5A1E', 2);
        U.circle(ctx, gx + 62, gy + 62, 7); fill(ctx, '#E0B85A', '#8A5A1E', 2);
        // painted dougong frieze under the eaves
        ctx.fillStyle = '#3F7E86'; ctx.fillRect(bx, 414, 592, 16);
        ctx.fillStyle = '#C9A03E'; ctx.fillRect(bx, 414, 592, 3); ctx.fillRect(bx, 427, 592, 3);
        for (let k = 0; k < 11; k++) {
          const px = bx + 18 + k * 54;
          ctx.fillStyle = '#5AA79A'; ctx.fillRect(px, 418, 16, 9);
          ctx.fillStyle = '#E0B85A'; ctx.fillRect(px + 4, 420, 8, 4);
        }
        // lower wide roof, then the raised upper storey with its own roof
        roof(bx + 296, 322, 320, 332, 392);
        ctx.fillStyle = '#C0503E'; ctx.fillRect(bx + 138, 308, 316, 24);
        for (let k = 0; k < 4; k++) {
          const wx = bx + 166 + k * 74, wy = 312;
          U.rr(ctx, wx, wy, 50, 14, 2); fill(ctx, 'rgba(50,28,22,0.6)', '#E8C07A', 1.5);
        }
        roof(bx + 296, 258, 224, 268, 306);
        // white marble terrace with a balustrade of carved posts
        ctx.fillStyle = '#EDE2CE'; ctx.fillRect(bx - 24, 556, 640, 50);
        ctx.fillStyle = 'rgba(150,130,105,0.4)'; ctx.fillRect(bx - 24, 566, 640, 3); ctx.fillRect(bx - 24, 588, 640, 3);
        ctx.fillStyle = '#F6EFE0'; ctx.fillRect(bx - 28, 548, 648, 10);
        for (let px = bx - 14; px < bx + 610; px += 44) {
          ctx.fillStyle = '#F7F1E4'; ctx.fillRect(px, 520, 9, 30);
          U.circle(ctx, px + 4.5, 518, 5.5); fill(ctx, '#FFF9EC');
        }
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(bx - 24, 544, 640, 4);
      }
      // carved huabiao columns standing in front
      off = -(camX * 0.2 % 640);
      for (let i = -1; i < 4; i++) {
        const hx = off + i * 640 + 300;
        ctx.fillStyle = '#EFE6D4'; ctx.fillRect(hx - 6, 452, 12, 110);
        ctx.fillStyle = 'rgba(150,130,105,0.35)'; ctx.fillRect(hx + 2, 452, 4, 110);
        ctx.fillStyle = '#E8DCC6'; ctx.fillRect(hx - 16, 446, 32, 8);
        ctx.beginPath(); ctx.arc(hx, 462, 14, Math.PI * 1.1, Math.PI * 1.9); stroke(ctx, '#D8C8AC', 4);
        U.circle(ctx, hx, 442, 8); fill(ctx, '#F4ECDD', '#C9B89C', 1.5);
      }
      // hanging red lanterns in the foreground
      off = -(camX * 0.26 % 340);
      for (let i = -1; i < 6; i++) {
        const lx = off + i * 340 + 120, ly = 200 + Math.sin(t * 1.2 + i) * 6;
        ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly - 18); stroke(ctx, 'rgba(120,60,30,0.6)', 2);
        U.ellipse(ctx, lx, ly, 20, 24, 0); fill(ctx, rad(ctx, lx - 6, ly - 8, 2, lx, ly, 26, [[0, '#FF8A7A'], [0.6, '#E8443C'], [1, '#B22A28']]), '#8E2420', 1.8);
        ctx.fillStyle = '#FFD98A'; ctx.fillRect(lx - 19, ly - 3, 38, 5); ctx.fillRect(lx - 12, ly + 20, 24, 4);
        ctx.fillStyle = '#C9A03E'; ctx.fillRect(lx - 2, ly + 24, 4, 20);
      }
    }
  };

  // atmospheric depth pass per environment: light shafts, horizon haze, top bloom
  const DEPTH_FX = {
    polar: { fog: '#EAF7FF', ray: '#FFFFFF', rayA: 0.07, top: 'rgba(255,255,255,0.32)' },
    grassland: { fog: '#FFF8DC', ray: '#FFF6C8', rayA: 0.08, top: 'rgba(255,250,220,0.30)' },
    city: { fog: '#FFD9EA', ray: '#FFE8C0', rayA: 0.07, top: 'rgba(255,236,214,0.26)' },
    underwater: { fog: '#2A8FB8', ray: '#D6FFF8', rayA: 0.08, top: 'rgba(190,255,250,0.22)' },
    highland: { fog: '#FFE8C6', ray: '#FFF1CC', rayA: 0.08, top: 'rgba(255,240,210,0.28)' },
    european: { fog: '#FFE6EE', ray: '#FFF4DC', rayA: 0.07, top: 'rgba(255,246,236,0.28)' },
    ruins: { fog: '#B9E7C9', ray: '#F2FFC4', rayA: 0.08, top: 'rgba(224,255,220,0.22)' },
    space: { fog: '#2B1F63', ray: '#B79EFF', rayA: 0.05, top: 'rgba(120,90,220,0.18)' },
    tech: { fog: '#13224F', ray: '#5FE3F0', rayA: 0.05, top: 'rgba(95,227,240,0.13)' },
    sky: { fog: '#FFF4E6', ray: '#FFFFFF', rayA: 0.09, top: 'rgba(255,252,238,0.32)' },
    abyss: { fog: '#3B2E7A', ray: '#6FE0D8', rayA: 0.06, top: 'rgba(90,120,220,0.16)' },
    cave: { fog: '#6B4A38', ray: '#FFD08A', rayA: 0.06, top: 'rgba(255,190,120,0.14)' },
    music: { fog: '#F0E0FF', ray: '#FFD9F0', rayA: 0.08, top: 'rgba(245,230,255,0.28)' },
    museum: { fog: '#F5E6CC', ray: '#FFEBC0', rayA: 0.07, top: 'rgba(255,240,215,0.26)' },
    palace: { fog: '#FFE0C4', ray: '#FFD08A', rayA: 0.08, top: 'rgba(255,235,200,0.3)' }
  };

  function drawBackground(ctx, env, camX, t) {
    const id = env && env.id ? env.id : 'grassland';
    const colors = SKY[id] || SKY.grassland;
    const dark = id === 'space' || id === 'tech' || id === 'abyss' || id === 'cave';
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, colors[0]); g.addColorStop(0.55, colors[1]); g.addColorStop(1, colors[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    (BG[id] || BG.grassland)(ctx, camX, t);
    // --- 3D depth pass: volumetric light shafts, horizon haze, top bloom ---
    const fx = DEPTH_FX[id] || DEPTH_FX.grassland;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const bx = wrap(120 + i * 430 - camX * 0.05 + Math.sin(t * 0.16 + i * 1.7) * 26, 1500) - 130;
      ctx.beginPath();
      ctx.moveTo(bx, -24); ctx.lineTo(bx + 86, -24);
      ctx.lineTo(bx + 310 + i * 24, 660); ctx.lineTo(bx + 96, 660); ctx.closePath();
      ctx.fillStyle = lin(ctx, 0, 0, 0, 660, [[0, U.rgba(fx.ray, fx.rayA)], [0.55, U.rgba(fx.ray, fx.rayA * 0.45)], [1, U.rgba(fx.ray, 0)]]);
      ctx.fill();
    }
    ctx.restore();
    // horizon haze band
    ctx.fillStyle = lin(ctx, 0, 390, 0, 650, [[0, U.rgba(fx.fog, 0)], [0.62, U.rgba(fx.fog, dark ? 0.12 : 0.20)], [1, U.rgba(fx.fog, 0)]]);
    ctx.fillRect(0, 390, W, 260);
    // top light bloom
    ctx.fillStyle = lin(ctx, 0, 0, 0, 220, [[0, fx.top], [1, U.rgba(fx.fog, 0)]]);
    ctx.fillRect(0, 0, W, 220);
    // soft vignette to focus the play field
    const v = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 800);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, dark ? 'rgba(5,8,30,0.38)' : 'rgba(70,50,90,0.17)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  // ===========================================================================
  // PLATFORM / GROUND STYLES
  // ===========================================================================
  const STYLE = {
    polar: { body: ['#E9F8FF', '#B9E1F8', '#8EC8ED'], cap: ['#FFFFFF', '#E4F5FF'], edge: '#8DC6E8', outline: 'rgba(70,105,145,0.3)' },
    grassland: { body: ['#E6B582', '#D0955F', '#B07848'], cap: ['#C2F0A2', '#7ED48A'], edge: '#6FBE7B', outline: 'rgba(100,70,45,0.3)' },
    city: { body: ['#8375C7', '#5F539F', '#41397A'], cap: ['#FBF5FF', '#E4D7F5'], edge: '#C3B0E6', outline: 'rgba(55,45,100,0.35)' },
    underwater: { body: ['#E2A99B', '#C4828C', '#9C627E'], cap: ['#FFEBCB', '#F3C796'], edge: '#E7A98A', outline: 'rgba(95,55,80,0.3)' },
    highland: { body: ['#E5A964', '#CE8A4D', '#AB6B3A'], cap: ['#D3E18B', '#A6BE60'], edge: '#8FA54F', outline: 'rgba(95,60,35,0.3)' },
    european: { body: ['#F9E8D1', '#E8CEAD', '#D2B28D'], cap: ['#FFFBF0', '#F3E3CB'], edge: '#D8B98F', outline: 'rgba(120,90,70,0.3)' },
    ruins: { body: ['#A6B7A2', '#819888', '#607A70'], cap: ['#A5DD96', '#6FB67C'], edge: '#5E9F6C', outline: 'rgba(45,75,65,0.32)' },
    space: { body: ['#53459A', '#352C70', '#211B4C'], cap: ['#A593F0', '#6D5BC2'], edge: '#8A78E0', outline: 'rgba(15,10,45,0.45)' },
    tech: { body: ['#233C74', '#172A56', '#0D1838'], cap: ['#32589F', '#203E79'], edge: '#5FE3F0', outline: 'rgba(5,12,35,0.5)' },
    sky: { body: ['#EAF4FF', '#BAD7F4', '#92B4E4'], cap: ['#FFFFFF', '#E4F0FF'], edge: '#B6D6F2', outline: 'rgba(70,110,160,0.28)' },
    abyss: { body: ['#4B4690', '#2E2A6A', '#1B1A47'], cap: ['#7FE6DC', '#3FA9B8'], edge: '#5FE0D0', outline: 'rgba(10,10,40,0.5)' },
    cave: { body: ['#A78A6B', '#7C634B', '#54412F'], cap: ['#E8D3A8', '#B99B6C'], edge: '#C9A878', outline: 'rgba(45,32,24,0.4)' },
    music: { body: ['#B9A0F0', '#8F75D6', '#634CA8'], cap: ['#FFE9F6', '#E6C4F5'], edge: '#C9A6F0', outline: 'rgba(80,55,130,0.32)' },
    museum: { body: ['#EFD9B4', '#D8BE95', '#B89A70'], cap: ['#FFF6E4', '#EADCC0'], edge: '#D8C49A', outline: 'rgba(110,85,55,0.32)' },
    palace: { body: ['#E8735E', '#C9503F', '#9C3629'], cap: ['#FFD98A', '#E8A83E'], edge: '#F0B24E', outline: 'rgba(110,35,25,0.4)' }
  };

  function drawGround(ctx, run, env, t) {
    const id = env.id, st = STYLE[id] || STYLE.grassland;
    const x = run.x, y = GY, w = run.w, h = 195;
    ctx.save();
    U.rr(ctx, x, y, w, h, 18);
    ctx.save(); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, y, 0, y + 130, [[0, st.body[0]], [0.45, st.body[1]], [1, st.body[2]]]);
    ctx.fillRect(x, y, w, h);
    drawGroundTexture(ctx, id, x, y, w, t);
    // 3D side shading: soft light from the left, cool falloff to the right
    const sw = Math.min(w, 420);
    ctx.fillStyle = lin(ctx, x, 0, x + sw, 0, [[0, 'rgba(255,255,255,0.16)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(20,10,40,0)']]);
    ctx.fillRect(x, y, sw, h);
    if (w > sw) {
      ctx.fillStyle = lin(ctx, x + w - sw, 0, x + w, 0, [[0, 'rgba(20,10,40,0)'], [1, 'rgba(20,10,40,0.22)']]);
      ctx.fillRect(x + w - sw, y, sw, h);
    }
    // bottom occlusion (slab thickness in shadow)
    ctx.fillStyle = lin(ctx, 0, y + 112, 0, y + h, [[0, 'rgba(24,12,44,0)'], [1, 'rgba(24,12,44,0.32)']]);
    ctx.fillRect(x, y + 112, w, h - 112);
    // ambient occlusion right under the cap lip
    ctx.fillStyle = lin(ctx, 0, y + 15, 0, y + 56, [[0, 'rgba(30,16,50,0.32)'], [1, 'rgba(30,16,50,0)']]);
    ctx.fillRect(x, y + 15, w, 42);
    ctx.restore();
    U.rr(ctx, x, y, w, h, 18); stroke(ctx, st.outline, 2.2);
    // top cap: glossy 3D rim
    U.rr(ctx, x - 4, y - 6, w + 8, 22, 11);
    fill(ctx, lin(ctx, 0, y - 6, 0, y + 16, [[0, st.cap[0]], [0.52, st.cap[1]], [1, U.shade(st.cap[1], -0.2)]]), st.edge, 2.2);
    ctx.save(); U.rr(ctx, x - 4, y - 6, w + 8, 22, 11); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, y - 6, 0, y + 16, [[0, 'rgba(255,255,255,0.58)'], [0.42, 'rgba(255,255,255,0.10)'], [0.72, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.16)']]);
    ctx.fillRect(x - 4, y - 6, w + 8, 22);
    ctx.fillStyle = lin(ctx, x - 4, 0, x + 90, 0, [[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(x - 4, y - 6, 94, 22);
    ctx.fillStyle = lin(ctx, x + w - 90, 0, x + w + 4, 0, [[0, 'rgba(30,20,60,0)'], [1, 'rgba(30,20,60,0.22)']]);
    ctx.fillRect(x + w - 90, y - 6, 94, 22);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; U.rr(ctx, x + 8, y - 3.4, Math.max(0, w - 16), 3.4, 1.7); ctx.fill();
    drawCapDecor(ctx, id, x, y, w, t);
    ctx.restore();
  }

  function drawGroundTexture(ctx, id, x, y, w, t) {
    if (id === 'polar') {
      ctx.save(); ctx.globalAlpha = 0.5;
      for (let sx = x + 40; sx < x + w - 30; sx += 110) {
        ctx.beginPath(); ctx.moveTo(sx, y + 30 + (sx % 37)); ctx.lineTo(sx + 22, y + 48); ctx.lineTo(sx + 8, y + 72); ctx.lineTo(sx + 30, y + 94);
        stroke(ctx, 'rgba(255,255,255,0.75)', 2.4);
      }
      ctx.restore();
    } else if (id === 'grassland') {
      ctx.save(); ctx.globalAlpha = 0.3;
      for (let sx = x + 50; sx < x + w - 20; sx += 130) { ctx.beginPath(); ctx.moveTo(sx, y + 40); ctx.quadraticCurveTo(sx + 14, y + 70, sx - 4, y + 100); stroke(ctx, '#8F5F3A', 3); }
      ctx.restore();
    } else if (id === 'city') {
      // facade windows
      for (let wx = x + 26; wx < x + w - 26; wx += 46) {
        for (let r = 0; r < 3; r++) {
          const wy = y + 42 + r * 48;
          if (wy > y + 175) break;
          const lit = ((Math.floor(wx / 46) * 7 + r * 3 + Math.floor(x / 100)) % 5) < 2;
          U.rr(ctx, wx, wy, 28, 32, 5); fill(ctx, lit ? 'rgba(255,231,166,0.88)' : 'rgba(255,255,255,0.12)', 'rgba(40,30,80,0.25)', 1.5);
          if (lit) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx + 4, wy + 4, 6, 24); }
        }
      }
      // neon strip
      ctx.fillStyle = lin(ctx, x, 0, x + w, 0, [[0, '#FF8FD0'], [0.5, '#9CC9FF'], [1, '#FFE27A']]);
      ctx.globalAlpha = 0.75; ctx.fillRect(x, y + 21, w, 4); ctx.globalAlpha = 1;
    } else if (id === 'underwater') {
      for (let sx = x + 46; sx < x + w - 30; sx += 96) {
        const sy = y + 62 + ((sx * 7) % 50);
        // little shell fan
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(sx, sy + 10); ctx.lineTo(sx + k * 6, sy - 6 + Math.abs(k) * 2); stroke(ctx, 'rgba(255,225,205,0.5)', 2.2); }
        U.circle(ctx, sx, sy + 10, 3); fill(ctx, 'rgba(255,235,215,0.6)');
      }
    } else if (id === 'highland') {
      ctx.save(); ctx.globalAlpha = 0.25;
      [y + 48, y + 86, y + 128].forEach((sy, k) => { ctx.beginPath(); ctx.moveTo(x + 6, sy); ctx.lineTo(x + w - 6, sy + (k % 2 ? 4 : -3)); stroke(ctx, '#7E4A25', 4); });
      ctx.restore();
    } else if (id === 'european') {
      ctx.save(); ctx.globalAlpha = 0.3;
      for (let r = 0; r < 6; r++) {
        const yy = y + 34 + r * 26;
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); stroke(ctx, '#B58F6A', 1.6);
        for (let bx = x + (r % 2 ? 24 : 0); bx < x + w; bx += 58) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx, yy + 26); stroke(ctx, '#B58F6A', 1.4); }
      }
      ctx.restore();
      for (let wx = x + 52; wx < x + w - 50; wx += 118) {
        const wy = y + 58;
        ctx.beginPath(); ctx.moveTo(wx, wy + 74); ctx.lineTo(wx, wy + 24); ctx.quadraticCurveTo(wx, wy, wx + 24, wy); ctx.quadraticCurveTo(wx + 48, wy, wx + 48, wy + 24); ctx.lineTo(wx + 48, wy + 74); ctx.closePath();
        fill(ctx, 'rgba(140,170,215,0.35)', 'rgba(150,115,85,0.45)', 2.4);
      }
    } else if (id === 'ruins') {
      for (let sx = x + 56; sx < x + w - 40; sx += 104) {
        const sy = y + 76;
        ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 1.6); stroke(ctx, 'rgba(50,85,75,0.35)', 4);
        U.circle(ctx, sx, sy, 5); fill(ctx, 'rgba(50,85,75,0.3)');
        ctx.beginPath(); ctx.moveTo(sx + 34, y + 34); ctx.lineTo(sx + 46, y + 58); ctx.lineTo(sx + 36, y + 84); stroke(ctx, 'rgba(45,75,65,0.28)', 2.4);
      }
    } else if (id === 'space') {
      ctx.save(); ctx.globalAlpha = 0.55;
      for (let sx = x + 60; sx < x + w - 40; sx += 170) {
        ctx.beginPath(); ctx.moveTo(sx, y + 34); ctx.lineTo(sx + 18, y + 58); ctx.lineTo(sx + 4, y + 82); ctx.lineTo(sx + 26, y + 112);
        stroke(ctx, (Math.floor(sx / 170) % 2) ? '#7FE3E0' : '#FF9EDB', 2.2);
      }
      ctx.restore();
    } else if (id === 'tech') {
      ctx.save(); ctx.globalAlpha = 0.5;
      for (let gx = x + 20; gx < x + w - 10; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, y + 28); ctx.lineTo(gx, y + 190); stroke(ctx, 'rgba(95,227,240,0.22)', 1.5); }
      [y + 62, y + 118, y + 168].forEach(yy => { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); stroke(ctx, 'rgba(95,227,240,0.18)', 1.5); });
      for (let gx = x + 20; gx < x + w - 10; gx += 64) { U.circle(ctx, gx, y + 62, 3.5); fill(ctx, 'rgba(95,227,240,0.65)'); U.circle(ctx, gx, y + 118, 3.5); fill(ctx, 'rgba(255,126,219,0.55)'); }
      ctx.restore();
      ctx.fillStyle = lin(ctx, x, 0, x + w, 0, [[0, '#FF7EDB'], [0.5, '#A78BFF'], [1, '#5FE3F0']]);
      ctx.globalAlpha = 0.55; ctx.fillRect(x, y + 30, w, 3); ctx.globalAlpha = 1;
    } else if (id === 'sky') {
      ctx.save(); ctx.globalAlpha = 0.4;
      for (let sx = x + 52; sx < x + w - 30; sx += 118) {
        cloud(ctx, sx, y + 74, 0.34, '#FFFFFF', 0.8);
        ctx.beginPath(); ctx.moveTo(sx + 34, y + 40); ctx.lineTo(sx + 44, y + 66); ctx.lineTo(sx + 30, y + 92);
        stroke(ctx, 'rgba(255,255,255,0.85)', 2.6);
      }
      ctx.restore();
    } else if (id === 'abyss') {
      ctx.save(); ctx.globalAlpha = 0.6;
      for (let sx = x + 46; sx < x + w - 30; sx += 104) {
        const sy = y + 58 + ((sx * 7) % 48);
        ctx.beginPath(); ctx.moveTo(sx, sy + 24); ctx.lineTo(sx - 7, sy); ctx.lineTo(sx, sy - 16); ctx.lineTo(sx + 7, sy); ctx.closePath();
        stroke(ctx, (sx / 104 | 0) % 2 ? '#4FE0D0' : '#A98BFF', 2.2);
        U.circle(ctx, sx, sy, 2); fill(ctx, '#FFFFFF');
      }
      ctx.restore();
    } else if (id === 'cave') {
      ctx.save(); ctx.globalAlpha = 0.28;
      [y + 46, y + 92, y + 138].forEach((sy, k) => { ctx.beginPath(); ctx.moveTo(x + 6, sy); ctx.lineTo(x + w - 6, sy + (k % 2 ? 6 : -5)); stroke(ctx, '#3B2A20', 4); });
      ctx.restore();
      for (let sx = x + 40; sx < x + w - 24; sx += 92) {
        const sy = y + 70 + ((sx * 5) % 60);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; sunGlow(ctx, sx, sy, 14, '#FFD08A', 0.35); ctx.restore();
        U.circle(ctx, sx, sy, 2.4); fill(ctx, 'rgba(255,214,150,0.8)');
      }
    } else if (id === 'music') {
      ctx.save(); ctx.globalAlpha = 0.35;
      for (let gx = x + 20; gx < x + w - 10; gx += 52) { ctx.beginPath(); ctx.moveTo(gx, y + 28); ctx.lineTo(gx, y + 190); stroke(ctx, 'rgba(255,255,255,0.5)', 1.4); }
      for (let k = 0; k < 5; k++) {
        const sy = y + 40 + k * 32;
        ctx.beginPath();
        for (let gx = x + 10; gx <= x + w - 10; gx += 16) {
          const yy = sy + Math.sin(gx * 0.02 + t * 2 + k) * 5;
          if (gx === x + 10) ctx.moveTo(gx, yy); else ctx.lineTo(gx, yy);
        }
        stroke(ctx, k % 2 ? 'rgba(255,158,196,0.5)' : 'rgba(196,161,255,0.5)', 2);
      }
      ctx.restore();
    } else if (id === 'museum') {
      ctx.save(); ctx.globalAlpha = 0.25;
      for (let r = 0; r < 6; r++) {
        const yy = y + 34 + r * 26;
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); stroke(ctx, '#A68355', 1.6);
        for (let bx = x + (r % 2 ? 30 : 0); bx < x + w; bx += 68) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx, yy + 26); stroke(ctx, '#A68355', 1.4); }
      }
      ctx.restore();
      for (let sx = x + 54; sx < x + w - 40; sx += 120) {
        U.rr(ctx, sx, y + 56, 46, 36, 4); fill(ctx, 'rgba(205,170,120,0.4)', 'rgba(140,105,60,0.5)', 2.4);
        U.circle(ctx, sx + 23, y + 74, 8); fill(ctx, 'rgba(255,240,205,0.5)');
      }
    } else if (id === 'palace') {
      ctx.save(); ctx.globalAlpha = 0.3;
      for (let sx = x + 40; sx < x + w - 26; sx += 96) {
        ctx.beginPath(); ctx.arc(sx, y + 78, 20, Math.PI * 1.15, Math.PI * 1.85); stroke(ctx, '#8E2E24', 3);
        U.circle(ctx, sx, y + 100, 4); fill(ctx, '#E8A83E');
      }
      ctx.restore();
      [y + 44, y + 128].forEach((yy, k) => { ctx.fillStyle = 'rgba(255,216,138,0.5)'; ctx.fillRect(x, yy, w, 3); });
    }
  }

  function drawCapDecor(ctx, id, x, y, w, t) {
    if (id === 'polar') {
      for (let sx = x + 26; sx < x + w - 20; sx += 86) {
        const len = 10 + ((sx * 13) % 14);
        ctx.beginPath(); ctx.moveTo(sx, y + 15); ctx.lineTo(sx + 6, y + 15 + len); ctx.lineTo(sx + 12, y + 15); ctx.closePath();
        fill(ctx, 'rgba(205,236,252,0.95)', 'rgba(140,195,230,0.6)', 1.4);
      }
    } else if (id === 'grassland') {
      for (let sx = x + 30; sx < x + w - 20; sx += 72) {
        const col = ((Math.floor(sx / 72) % 3) === 0) ? '#FFD86B' : ((Math.floor(sx / 72) % 3) === 1) ? '#FFB3CB' : '#FFFFFF';
        const fy = y + 7;
        U.circle(ctx, sx, fy, 4); fill(ctx, col, 'rgba(120,90,60,0.25)', 1);
        U.circle(ctx, sx, fy, 1.6); fill(ctx, '#FFB347');
      }
    } else if (id === 'city') {
      // neon underline under cap
      ctx.fillStyle = lin(ctx, x, 0, x + w, 0, [[0, '#FF8FD0'], [0.5, '#9CC9FF'], [1, '#FFE27A']]);
      ctx.globalAlpha = 0.85; ctx.fillRect(x + 6, y + 17, Math.max(0, w - 12), 3); ctx.globalAlpha = 1;
    } else if (id === 'underwater') {
      for (let sx = x + 40; sx < x + w - 20; sx += 120) {
        // tiny coral nubs on cap face
        [[0, 0, 5], [7, 3, 4], [-6, 3, 3.5]].forEach(p => { U.circle(ctx, sx + p[0], y + 15 + p[1], p[2]); fill(ctx, 'rgba(255,160,180,0.75)'); });
      }
    } else if (id === 'highland') {
      for (let sx = x + 24; sx < x + w - 16; sx += 54) {
        ctx.beginPath(); ctx.moveTo(sx, y + 8); ctx.lineTo(sx + 4, y - 1); ctx.lineTo(sx + 8, y + 8); ctx.closePath(); fill(ctx, 'rgba(190,215,110,0.85)');
      }
    } else if (id === 'european') {
      ctx.fillStyle = 'rgba(232,193,107,0.85)'; ctx.fillRect(x + 8, y + 15, Math.max(0, w - 16), 3);
      for (let sx = x + 76; sx < x + w - 50; sx += 168) {
        U.rr(ctx, sx, y + 12, 36, 14, 4); fill(ctx, '#E9CFAE', 'rgba(140,100,70,0.5)', 1.5);
        [[8, 8, '#FF9FB2'], [18, 10, '#FFD36E'], [28, 8, '#FFB3D1']].forEach(f => { U.circle(ctx, sx + f[0], y + 9, 4.5); fill(ctx, f[2], 'rgba(140,100,70,0.3)', 1); });
      }
    } else if (id === 'ruins') {
      for (let sx = x + 50; sx < x + w - 30; sx += 116) {
        const len = 22 + ((sx * 11) % 26);
        ctx.beginPath(); ctx.moveTo(sx, y + 14); ctx.quadraticCurveTo(sx + Math.sin(t * 1.2 + sx) * 6, y + 14 + len * 0.5, sx + Math.sin(t * 1.2 + sx) * 4, y + 14 + len);
        stroke(ctx, 'rgba(86,155,105,0.85)', 3.2);
        U.ellipse(ctx, sx + 6, y + 14 + len * 0.55, 5, 2.6, 0.7); fill(ctx, 'rgba(120,185,120,0.9)');
      }
    } else if (id === 'space') {
      ctx.fillStyle = 'rgba(150,230,255,0.55)'; ctx.fillRect(x + 8, y - 5, Math.max(0, w - 16), 2.5);
      for (let sx = x + 36; sx < x + w - 24; sx += 140) {
        // tiny crystals embedded on cap face
        ctx.beginPath(); ctx.moveTo(sx - 7, y + 15); ctx.lineTo(sx, y + 5); ctx.lineTo(sx + 7, y + 15); ctx.closePath(); fill(ctx, 'rgba(127,227,224,0.85)');
        U.circle(ctx, sx, y + 11, 2); fill(ctx, 'rgba(255,255,255,0.8)');
      }
    } else if (id === 'tech') {
      ctx.fillStyle = '#5FE3F0'; ctx.globalAlpha = 0.9; ctx.fillRect(x + 8, y - 4, Math.max(0, w - 16), 3); ctx.globalAlpha = 1;
      ctx.fillStyle = '#FF7EDB'; ctx.globalAlpha = 0.65; ctx.fillRect(x + 8, y + 15, Math.max(0, w - 16), 2.5); ctx.globalAlpha = 1;
    } else if (id === 'sky') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x + 8, y - 4, Math.max(0, w - 16), 3);
      for (let sx = x + 34; sx < x + w - 20; sx += 82) {
        U.ellipse(ctx, sx, y + 12, 11, 4.5, 0); fill(ctx, 'rgba(255,255,255,0.92)');
        U.circle(ctx, sx - 4, y + 10, 4); fill(ctx, 'rgba(255,255,255,0.92)');
      }
    } else if (id === 'abyss') {
      ctx.fillStyle = 'rgba(95,224,208,0.85)'; ctx.fillRect(x + 8, y - 4, Math.max(0, w - 16), 3);
      for (let sx = x + 32; sx < x + w - 20; sx += 80) {
        ctx.beginPath(); ctx.moveTo(sx, y + 4); ctx.lineTo(sx + 6, y + 15); ctx.lineTo(sx, y + 18); ctx.lineTo(sx - 6, y + 15); ctx.closePath();
        fill(ctx, (sx / 80 | 0) % 2 ? '#4FE0D0' : '#B79EFF', 'rgba(255,255,255,0.4)', 1.1);
      }
    } else if (id === 'cave') {
      ctx.fillStyle = 'rgba(232,211,168,0.9)'; ctx.fillRect(x + 8, y - 4, Math.max(0, w - 16), 3);
      for (let sx = x + 34; sx < x + w - 20; sx += 86) {
        U.ellipse(ctx, sx, y + 13, 9, 4.5, 0); fill(ctx, '#E8C48A', 'rgba(80,55,35,0.45)', 1.2);
        U.circle(ctx, sx - 3, y + 11, 1.4); fill(ctx, 'rgba(255,245,220,0.85)');
      }
    } else if (id === 'music') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x + 8, y - 5, Math.max(0, w - 16), 3);
      for (let sx = x + 38; sx < x + w - 22; sx += 78) {
        U.ellipse(ctx, sx, y + 13, 5, 3.6, -0.4); fill(ctx, sx % 156 < 78 ? '#FF9EC4' : '#C4A1FF', 'rgba(255,255,255,0.6)', 1);
        ctx.beginPath(); ctx.moveTo(sx + 4, y + 12); ctx.lineTo(sx + 4, y + 1); stroke(ctx, sx % 156 < 78 ? '#FF9EC4' : '#C4A1FF', 2.2);
      }
    } else if (id === 'museum') {
      ctx.fillStyle = 'rgba(232,192,122,0.85)'; ctx.fillRect(x + 8, y + 15, Math.max(0, w - 16), 3);
      for (let sx = x + 70; sx < x + w - 50; sx += 152) {
        U.rr(ctx, sx, y + 12, 42, 14, 3); fill(ctx, '#C9A05E', 'rgba(110,80,45,0.5)', 1.5);
        U.rr(ctx, sx + 5, y + 15, 32, 8, 2); fill(ctx, 'rgba(255,240,205,0.7)');
      }
    } else if (id === 'palace') {
      ctx.fillStyle = '#FFD98A'; ctx.fillRect(x + 8, y - 4, Math.max(0, w - 16), 3);
      for (let sx = x + 36; sx < x + w - 20; sx += 74) {
        U.ellipse(ctx, sx, y + 12, 7, 8, 0); fill(ctx, '#E8443C', '#8E2420', 1.2);
        ctx.fillStyle = '#FFD98A'; ctx.fillRect(sx - 6, y + 8, 12, 2);
      }
    }
  }

  function drawPlatform(ctx, p, env, t, opts) {
    opts = opts || {};
    const id = env.id, st = STYLE[id] || STYLE.grassland;
    const x = opts.x != null ? opts.x : p.x;
    const y = opts.y != null ? opts.y : p.y;
    const w = p.w, h = p.h || 26;
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    if (opts.rot || opts.ox || opts.oy) {
      ctx.translate(x + w / 2 + (opts.ox || 0), y + h / 2 + (opts.oy || 0));
      ctx.rotate(opts.rot || 0);
      ctx.translate(-(w / 2), -(h / 2));
    } else {
      ctx.translate(x, y);
    }
    // soft floating drop shadow beneath the platform
    ctx.save();
    ctx.translate(w / 2, h + 12); ctx.scale(1, 0.42);
    const shg = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.56);
    shg.addColorStop(0, 'rgba(44,26,74,0.28)'); shg.addColorStop(0.55, 'rgba(44,26,74,0.11)'); shg.addColorStop(1, 'rgba(44,26,74,0)');
    ctx.fillStyle = shg; ctx.beginPath(); ctx.arc(0, 0, w * 0.56, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // underside thickness rim (darker, peeking below)
    U.rr(ctx, 0, 3.2, w, h, h / 2);
    fill(ctx, lin(ctx, 0, 0, 0, h + 4, [[0, st.body[2]], [1, U.shade(st.body[2], -0.24)]]), st.outline, 2.0);
    // body
    U.rr(ctx, 0, 0, w, h, h / 2);
    fill(ctx, lin(ctx, 0, 0, 0, h, [[0, st.body[0]], [0.55, st.body[1]], [1, st.body[2]]]), st.outline, 2.2);
    // top cap highlight
    ctx.save(); U.rr(ctx, 0, 0, w, h, h / 2); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, 0, 0, h * 0.62, [[0, st.cap[0]], [1, st.cap[1]]]);
    ctx.fillRect(0, 0, w, h * 0.52);
    // env details
    if (id === 'grassland' || id === 'highland' || id === 'ruins') {
      // grass/moss drips
      for (let dx = 14; dx < w - 10; dx += 34) { U.circle(ctx, dx, h * 0.52, 4.5); fill(ctx, st.cap[1]); }
      ctx.fillStyle = st.cap[1]; ctx.fillRect(0, h * 0.48, w, 4);
    } else if (id === 'polar') {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, 8);
      for (let dx = 22; dx < w - 12; dx += 54) { ctx.beginPath(); ctx.moveTo(dx, h * 0.55); ctx.lineTo(dx + 5, h * 0.55 + 9); ctx.lineTo(dx + 10, h * 0.55); ctx.closePath(); fill(ctx, '#CDEBFB'); }
    } else if (id === 'city') {
      ctx.fillStyle = 'rgba(255,143,208,0.85)'; ctx.fillRect(0, h * 0.55, w, 3);
      for (let dx = 18; dx < w - 24; dx += 72) { U.rr(ctx, dx, h * 0.62, 26, 5, 2.5); fill(ctx, 'rgba(255,255,255,0.18)'); }
    } else if (id === 'underwater') {
      ctx.fillStyle = 'rgba(255,180,200,0.6)'; ctx.fillRect(0, h * 0.5, w, 3);
      for (let dx = 20; dx < w - 16; dx += 58) { U.circle(ctx, dx, h * 0.68, 2.6); fill(ctx, 'rgba(255,235,215,0.5)'); }
    } else if (id === 'european') {
      ctx.fillStyle = 'rgba(232,193,107,0.9)'; ctx.fillRect(0, h * 0.55, w, 3);
      for (let dx = 20; dx < w - 30; dx += 64) { ctx.beginPath(); ctx.moveTo(dx, h * 0.58); ctx.lineTo(dx, h * 0.86); ctx.lineTo(dx + 12, h * 0.58); ctx.closePath(); fill(ctx, 'rgba(214,185,143,0.6)'); }
    } else if (id === 'space') {
      ctx.fillStyle = 'rgba(140,230,255,0.55)'; ctx.fillRect(0, 3, w, 3);
      for (let dx = 26; dx < w - 20; dx += 74) { U.ellipse(ctx, dx, h * 0.68, 7, 3.5, 0); fill(ctx, 'rgba(20,14,55,0.45)'); }
    } else if (id === 'tech') {
      ctx.fillStyle = '#5FE3F0'; ctx.fillRect(0, 2, w, 3);
      ctx.fillStyle = 'rgba(255,126,219,0.8)'; ctx.fillRect(0, h - 5, w, 3);
      for (let dx = 26; dx < w - 16; dx += 48) { U.circle(ctx, dx, h * 0.55, 2.2); fill(ctx, 'rgba(95,227,240,0.75)'); }
    } else if (id === 'sky') {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 2, w, 4);
      for (let dx = 30; dx < w - 20; dx += 76) {
        U.ellipse(ctx, dx, h * 0.68, 12, 4.5, 0); fill(ctx, 'rgba(255,255,255,0.9)');
        U.circle(ctx, dx - 5, h * 0.64, 4); fill(ctx, 'rgba(255,255,255,0.9)');
      }
    } else if (id === 'abyss') {
      ctx.fillStyle = 'rgba(95,224,208,0.8)'; ctx.fillRect(0, 2, w, 3);
      for (let dx = 26; dx < w - 18; dx += 70) {
        ctx.beginPath(); ctx.moveTo(dx, h * 0.82); ctx.lineTo(dx - 5, h * 0.55); ctx.lineTo(dx, h * 0.4); ctx.lineTo(dx + 5, h * 0.55); ctx.closePath();
        fill(ctx, (dx / 70 | 0) % 2 ? 'rgba(79,224,208,0.8)' : 'rgba(169,139,255,0.8)');
      }
    } else if (id === 'cave') {
      ctx.fillStyle = 'rgba(232,211,168,0.9)'; ctx.fillRect(0, 2, w, 4);
      for (let dx = 26; dx < w - 18; dx += 64) {
        ctx.beginPath(); ctx.moveTo(dx - 9, h * 0.7); ctx.lineTo(dx, h * 0.58); ctx.lineTo(dx + 9, h * 0.7); ctx.closePath();
        fill(ctx, 'rgba(255,208,138,0.75)', 'rgba(80,55,35,0.4)', 1.1);
      }
    } else if (id === 'music') {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 2, w, 3);
      for (let dx = 30; dx < w - 20; dx += 66) {
        const col = (dx / 66 | 0) % 2 ? '#FF9EC4' : '#C4A1FF';
        U.ellipse(ctx, dx, h * 0.68, 5, 3.6, -0.35); fill(ctx, col);
        ctx.beginPath(); ctx.moveTo(dx + 4, h * 0.66); ctx.lineTo(dx + 4, h * 0.35); stroke(ctx, col, 2.2);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(0, h * 0.5, w, 2);
    } else if (id === 'museum') {
      ctx.fillStyle = 'rgba(232,192,122,0.9)'; ctx.fillRect(0, 2, w, 3);
      for (let dx = 24; dx < w - 30; dx += 74) {
        U.rr(ctx, dx, h * 0.5, 28, h * 0.32, 3); fill(ctx, 'rgba(205,170,120,0.55)', 'rgba(140,105,60,0.55)', 1.6);
        U.circle(ctx, dx + 14, h * 0.66, 4); fill(ctx, 'rgba(255,240,205,0.7)');
      }
    } else if (id === 'palace') {
      ctx.fillStyle = '#FFD98A'; ctx.fillRect(0, 2, w, 4);
      for (let dx = 28; dx < w - 20; dx += 60) {
        U.ellipse(ctx, dx, h * 0.6, 6, 7, 0); fill(ctx, '#E8443C', '#8E2420', 1.2);
        ctx.fillStyle = '#FFD98A'; ctx.fillRect(dx - 5, h * 0.6 - 2, 10, 2);
      }
    }
    // 3D form shading: bottom occlusion, left highlight, right shade
    ctx.fillStyle = lin(ctx, 0, h * 0.42, 0, h, [[0, 'rgba(24,12,46,0)'], [1, 'rgba(24,12,46,0.28)']]);
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
    const edgeW = Math.min(26, w * 0.28);
    ctx.fillStyle = lin(ctx, 0, 0, edgeW, 0, [[0, 'rgba(255,255,255,0.26)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(0, 0, edgeW, h);
    ctx.fillStyle = lin(ctx, w - edgeW, 0, w, 0, [[0, 'rgba(20,10,40,0)'], [1, 'rgba(20,10,40,0.22)']]);
    ctx.fillRect(w - edgeW, 0, edgeW, h);
    // glossy pillow highlight along the top
    const gg = ctx.createLinearGradient(0, 1, 0, h * 0.44);
    gg.addColorStop(0, 'rgba(255,255,255,0.74)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    const gl0 = Math.min(h * 0.8, w * 0.16), gl1 = Math.max(gl0 + 4, w - Math.min(h * 1.5, w * 0.32));
    U.rr(ctx, gl0, 2.6, gl1 - gl0, h * 0.32, h * 0.16);
    ctx.fillStyle = gg; ctx.fill();
    ctx.restore();
    // outline again for crispness
    U.rr(ctx, 0, 0, w, h, h / 2); stroke(ctx, st.outline, 2.0);
    // bottom rim shade for thickness
    ctx.save(); U.rr(ctx, 0, 0, w, h, h / 2); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, h - 5, 0, h, [[0, 'rgba(20,10,40,0)'], [1, 'rgba(20,10,40,0.36)']]);
    ctx.fillRect(0, h - 5, w, 5);
    ctx.restore();
    // crisp gloss streak
    ctx.beginPath(); ctx.moveTo(h * 0.9, 5.2); ctx.lineTo(Math.max(h * 1.0, w - h * 0.9), 5.2); stroke(ctx, 'rgba(255,255,255,0.62)', 2.2);
    // collapsing cracks
    if (p.collapse) {
      ctx.save(); ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(w * 0.3, 3); ctx.lineTo(w * 0.36, 12); ctx.lineTo(w * 0.31, 18); ctx.lineTo(w * 0.38, h - 3);
      ctx.moveTo(w * 0.66, 2); ctx.lineTo(w * 0.61, 11); ctx.lineTo(w * 0.68, 17); ctx.lineTo(w * 0.63, h - 2);
      stroke(ctx, 'rgba(50,35,55,0.6)', 2.0);
      ctx.restore();
    }
    // mover arrows / thrusters
    if (p.mover) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 6 + p.phase);
      ctx.save(); ctx.globalAlpha = 0.9;
      [[-8, -1], [w + 8, 1]].forEach((a, k) => {
        ctx.save(); ctx.translate(a[0], h / 2); ctx.scale(a[1], 1);
        ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(2, 0); ctx.lineTo(-4, 5); stroke(ctx, '#FFFFFF', 2.6);
        ctx.beginPath(); ctx.moveTo(-9, -5); ctx.lineTo(-3, 0); ctx.lineTo(-9, 5); stroke(ctx, `rgba(255,255,255,${0.4 + pulse * 0.4})`, 2.2);
        ctx.restore();
      });
      // glow dots underneath
      sunGlow(ctx, 18, h + 6, 16, '#9FEFFF', 0.55 * pulse);
      sunGlow(ctx, w - 18, h + 6, 16, '#FFB3F0', 0.45 * pulse);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFakeGround(ctx, b, env, t) {
    const id = env.id, st = STYLE[id] || STYLE.grassland;
    const x = b.x, y = GY, w = b.w, h = 195;
    ctx.save();
    if (b.crumble >= 0) ctx.translate(Math.sin(t * 70) * 2.4, 0);
    U.rr(ctx, x, y, w, h, 10);
    ctx.save(); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, y, 0, y + 130, [[0, st.body[0]], [0.45, st.body[1]], [1, st.body[2]]]); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = lin(ctx, 0, y + 112, 0, y + h, [[0, 'rgba(24,12,44,0)'], [1, 'rgba(24,12,44,0.32)']]); ctx.fillRect(x, y + 112, w, h - 112);
    ctx.fillStyle = lin(ctx, 0, y + 15, 0, y + 56, [[0, 'rgba(30,16,50,0.32)'], [1, 'rgba(30,16,50,0)']]); ctx.fillRect(x, y + 15, w, 42);
    ctx.fillStyle = lin(ctx, x, 0, x + 70, 0, [[0, 'rgba(255,255,255,0.16)'], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(x, y, 70, h);
    ctx.restore();
    U.rr(ctx, x, y, w, h, 10); stroke(ctx, st.outline, 2.2);
    U.rr(ctx, x - 4, y - 6, w + 8, 22, 11); fill(ctx, lin(ctx, 0, y - 6, 0, y + 16, [[0, st.cap[0]], [0.52, st.cap[1]], [1, U.shade(st.cap[1], -0.2)]]), st.edge, 2.2);
    ctx.fillStyle = 'rgba(255,255,255,0.68)'; U.rr(ctx, x + 6, y - 3.2, Math.max(0, w - 12), 3.2, 1.6); ctx.fill();
    if (b.crumble >= 0) {
      ctx.save(); ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, y); ctx.lineTo(x + w * 0.42, y + 26); ctx.lineTo(x + w * 0.3, y + 52); ctx.lineTo(x + w * 0.48, y + 86);
      ctx.moveTo(x + w * 0.72, y); ctx.lineTo(x + w * 0.6, y + 24); ctx.lineTo(x + w * 0.74, y + 58); ctx.lineTo(x + w * 0.58, y + 96);
      ctx.moveTo(x + w * 0.42, y + 26); ctx.lineTo(x + w * 0.6, y + 24);
      stroke(ctx, 'rgba(40,25,45,0.75)', 2.8);
      ctx.restore();
    }
    ctx.restore();
  }

  // ===========================================================================
  // COINS, GIFTS, SPIKES
  // ===========================================================================
  function drawCoin(ctx, c, t) {
    if (c.taken) return;
    const bob = Math.sin(t * 2.6 + c.phase) * 3;
    const x = c.x, y = c.y + bob + (c.pop ? Math.sin(c.pop * Math.PI) * 14 : 0);
    const spin = Math.abs(Math.cos(t * 2.7 + c.phase));
    const sx = 0.28 + spin * 0.72;
    ctx.save(); ctx.translate(x, y);
    // A fake coin is deliberately indistinguishable from a real one — the trap
    // must not telegraph itself visually (game.js still kills on contact).
    sunGlow(ctx, 0, 0, 36, '#FFE27A', 0.5);
    // 3D coin edge / thickness behind the face
    ctx.save();
    ctx.scale(sx, 1);
    U.circle(ctx, 2.4, 1.8, 14.2);
    fill(ctx, '#BF7D18');
    ctx.restore();
    ctx.scale(sx, 1);
    U.circle(ctx, 0, 0, 14); fill(ctx, rad(ctx, -5, -6, 1, 0, 0, 16, [[0, '#FFFBE0'], [0.38, '#FFD95E'], [0.8, '#F2B233'], [1, '#D8901A']]), '#C9871C', 2.2);
    // embossed inner ring
    ctx.beginPath(); ctx.arc(0, 0, 9.8, -0.2, Math.PI * 0.9); stroke(ctx, 'rgba(170,105,20,0.5)', 1.8);
    ctx.beginPath(); ctx.arc(0, 0, 9.8, Math.PI * 0.95, Math.PI * 1.8); stroke(ctx, 'rgba(255,255,255,0.75)', 1.8);
    U.starPath(ctx, 0, 0.5, 5, 5.6, 2.5, 0); fill(ctx, lin(ctx, -4, -5, 4, 5, [[0, '#FFFFFF'], [1, '#FFE9A6']]));
    ctx.beginPath(); ctx.arc(-2, -2, 8, Math.PI * 1.05, Math.PI * 1.55); stroke(ctx, 'rgba(255,255,255,0.88)', 2.2);
    // glossy sweep across the face
    ctx.save(); U.circle(ctx, 0, 0, 13.4); ctx.clip();
    glintSweep(ctx, 0, 0, 13, t, c.phase * 0.31, 0.55);
    ctx.restore();
    ctx.restore();
    // small drop shadow under the floating coin
    softShadow(ctx, x, c.y + 26, 14, 4, '#2A1740', 0.16);
    // sparkle for shifty coins (a tiny hint)
    if (c.shifty && !c.shifted) {
      ctx.save(); ctx.translate(x + 13, y - 15 + Math.sin(t * 4 + c.phase) * 2); ctx.globalAlpha = 0.75;
      U.starPath(ctx, 0, 0, 4, 5, 1.6, t * 2); fill(ctx, '#9FEFFF'); ctx.restore();
    }
  }

  function drawGift(ctx, g, t) {
    if (g.taken) return;
    const x = g.x, y = g.y + Math.sin(t * 2.4 + g.phase) * 4;
    ctx.save(); ctx.translate(x, y);
    // drop shadow on the floor below the floating box
    softShadow(ctx, 0, 34, 24, 6, '#2A1740', 0.18);
    sunGlow(ctx, 0, 0, 42, '#FFB3D9', 0.48);
    ctx.save(); ctx.rotate(Math.sin(t * 1.6 + g.phase) * 0.06);
    // box
    U.rr(ctx, -19, -12, 38, 30, 8); fill(ctx, lin(ctx, 0, -12, 0, 18, [[0, '#FFC9E2'], [0.5, '#FF8FBB'], [1, '#DE5F99']]), '#B34D80', 2.2);
    // box side shading (cylindrical form)
    ctx.save(); U.rr(ctx, -19, -12, 38, 30, 8); ctx.clip();
    ctx.fillStyle = lin(ctx, -19, 0, 19, 0, [[0, 'rgba(255,255,255,0.30)'], [0.35, 'rgba(255,255,255,0)'], [0.72, 'rgba(110,30,80,0)'], [1, 'rgba(110,30,80,0.28)']]);
    ctx.fillRect(-19, -12, 38, 30);
    ctx.fillStyle = lin(ctx, 0, 4, 0, 18, [[0, 'rgba(110,30,80,0)'], [1, 'rgba(110,30,80,0.30)']]);
    ctx.fillRect(-19, 4, 38, 14);
    // glossy sweep
    glintSweep(ctx, 0, 3, 22, t, g.phase * 0.27, 0.5);
    ctx.restore();
    // lid shadow cast on the box
    ctx.fillStyle = 'rgba(110,30,80,0.30)'; ctx.fillRect(-16, -8.5, 32, 3);
    // lid
    U.rr(ctx, -22, -19, 44, 11, 5.5); fill(ctx, lin(ctx, 0, -19, 0, -8, [[0, '#FFE9F3'], [0.5, '#FFA9CB'], [1, '#EC76A9']]), '#B34D80', 2.2);
    ctx.save(); U.rr(ctx, -22, -19, 44, 11, 5.5); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, -19, 0, -8, [[0, 'rgba(255,255,255,0.55)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(110,30,80,0.25)']]);
    ctx.fillRect(-22, -19, 44, 11);
    ctx.restore();
    // ribbons
    ctx.fillStyle = lin(ctx, -4, 0, 4, 0, [[0, '#FFFBE0'], [0.5, '#FFF0B0'], [1, '#F2D070']]); ctx.fillRect(-4, -19, 8, 37);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-1.5, -19, 2.2, 37);
    // bow
    [[-1, -1], [1, 1]].forEach((d, i) => {
      ctx.save(); ctx.translate(0, -19); ctx.scale(d[0], 1);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(2, -14, 20, -16, 17, -3); ctx.bezierCurveTo(15, 6, 5, 4, 0, 0); ctx.closePath();
      fill(ctx, lin(ctx, 0, -14, 18, 4, [[0, '#FFFBE0'], [0.55, '#FFE27A'], [1, '#F0BE4A']]), '#C9A23C', 1.8);
      ctx.beginPath(); ctx.moveTo(3, -2); ctx.quadraticCurveTo(8, -9, 14, -6); stroke(ctx, 'rgba(255,255,255,0.6)', 1.6);
      ctx.restore();
    });
    U.circle(ctx, 0, -19, 4.2); fill(ctx, rad(ctx, -1.2, -20.5, 0.6, 0, -19, 5, [[0, '#FFFBE0'], [0.6, '#FFE27A'], [1, '#E0A93A']]), '#C9A23C', 1.6);
    // tag
    U.rr(ctx, 7, 2, 14, 14, 4); fill(ctx, '#FFFFFF', '#B34D80', 1.4);
    ctx.fillStyle = '#E4669E'; ctx.font = '900 11px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 14, 9.5);
    ctx.restore();
    ctx.restore();
  }

  function drawSpikes(ctx, s, env, t) {
    const x = s.x, y = s.y, w = s.w, h = s.h;
    ctx.save(); ctx.translate(x, y);
    if (!s.triggered) {
      // subtle seam hint on the ground
      ctx.save(); ctx.globalAlpha = 0.55;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.24 - 5, 1.5); ctx.lineTo(i * w * 0.24 + 5, 1.5); stroke(ctx, 'rgba(70,45,60,0.45)', 2.2); }
      ctx.restore();
      ctx.restore(); return;
    }
    let sy = 1;
    if (s.t < 0.14) sy = U.easeOutBack(U.clamp(s.t / 0.14, 0, 1));
    else sy = 1 + Math.sin(t * 20) * 0.03;
    ctx.scale(1, sy);
    const n = 4, sw = w / n;
    for (let i = 0; i < n; i++) {
      const bx = -w / 2 + i * sw + sw / 2;
      const spikePath = () => { ctx.beginPath(); ctx.moveTo(bx - sw * 0.46, 2); ctx.quadraticCurveTo(bx - sw * 0.2, -h * 0.45, bx, -h); ctx.quadraticCurveTo(bx + sw * 0.2, -h * 0.45, bx + sw * 0.46, 2); ctx.closePath(); };
      spikePath();
      fill(ctx, lin(ctx, 0, -h, 0, 2, [[0, '#FFF0F3'], [0.35, '#FFA8BC'], [1, '#DE5C7C']]), '#B34A67', 2.0);
      // 3D side shading (light from the left)
      spikePath();
      ctx.fillStyle = lin(ctx, bx - sw * 0.46, 0, bx + sw * 0.46, 0, [[0, 'rgba(255,255,255,0.42)'], [0.4, 'rgba(255,255,255,0)'], [0.72, 'rgba(110,25,60,0)'], [1, 'rgba(110,25,60,0.36)']]);
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - sw * 0.16, -4); ctx.quadraticCurveTo(bx - sw * 0.08, -h * 0.55, bx - 1, -h * 0.82); stroke(ctx, 'rgba(255,255,255,0.8)', 2.0);
    }
    // base plate
    U.rr(ctx, -w / 2 - 4, -2, w + 8, 8, 4); fill(ctx, lin(ctx, 0, -2, 0, 6, [[0, '#FFD3DE'], [1, '#E58BA4']]), '#B34A67', 1.8);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; U.rr(ctx, -w / 2 + 2, -0.6, Math.max(0, w - 4), 2.2, 1.1); ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // ENEMIES / HAZARDS / FLAG
  // ===========================================================================
  function drawTrouble(ctx, x, y, t, opts) {
    opts = opts || {};
    const scale = opts.scale || 1;
    const sy = opts.sy || 1, sx = opts.sx || 1;
    const seed = opts.seed || 0;
    const body = opts.body || ['#C4A6FF', '#8E63F0', '#5C38BE'];
    ctx.save(); ctx.translate(x, y); ctx.scale(sx * scale, sy * scale);
    // soft contact shadow
    softShadow(ctx, 0, 1.5, 20, 5.4, '#2A1740', 0.30);
    // feet
    [[-8, -2], [8, -2]].forEach((f, i) => {
      U.ellipse(ctx, f[0], f[1], 6.5, 4.2, 0);
      fill(ctx, lin(ctx, 0, -6, 0, 2, [[0, U.shade(body[1], -0.1)], [1, U.shade(body[2], -0.2)]]), 'rgba(45,25,80,0.5)', 1.4);
    });
    // body
    U.ellipse(ctx, 0, -19, 18.5, 18, 0);
    fill(ctx, rad(ctx, -6, -27, 2, 0, -18, 22, [[0, body[0]], [0.5, body[1]], [1, body[2]]]), 'rgba(45,25,80,0.55)', 2.0);
    // 3D form shading: bottom occlusion + rim light on the right
    ctx.save(); U.ellipse(ctx, 0, -19, 18.5, 18, 0); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, -22, 0, 0, [[0, 'rgba(255,255,255,0.16)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(18,8,48,0.34)']]);
    ctx.fillRect(-20, -38, 40, 40);
    ctx.fillStyle = lin(ctx, 2, 0, 19, 0, [[0, 'rgba(255,240,210,0)'], [1, 'rgba(255,240,210,0.30)']]);
    ctx.fillRect(-20, -38, 40, 40);
    ctx.fillStyle = lin(ctx, -19, 0, -4, 0, [[0, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(-20, -38, 16, 40);
    // spherical ambient occlusion toward the lower rim
    ctx.fillStyle = rad(ctx, -3, -30, 3, 0, -18, 30, [[0, 'rgba(24,10,54,0)'], [0.62, 'rgba(24,10,54,0)'], [1, 'rgba(24,10,54,0.30)']]);
    ctx.fillRect(-20, -38, 40, 40);
    // fine fleece fibers, deterministic so the look never flickers between frames
    ctx.lineCap = 'round';
    const ph = (opts.seed || 0) * 0.37;
    for (let i = 0; i < 54; i++) {
      const a = i * 2.399 + ph;
      const rr = Math.sqrt((i % 17 + 1) / 18) * 17;
      const fx = Math.cos(a) * rr, fy = -19 + Math.sin(a) * rr;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,248,236,0.34)' : 'rgba(46,20,74,0.16)';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 0.8, fy + 2.1); ctx.stroke();
    }
    ctx.restore();
    // soft fuzzy outline just outside the silhouette
    ctx.save();
    ctx.globalAlpha = 0.16;
    U.ellipse(ctx, 0, -19, 19.4, 18.9, 0);
    stroke(ctx, U.shade(body[1], 0.25), 2.6);
    ctx.restore();
    // horns (shaded)
    ctx.beginPath(); ctx.moveTo(-10, -34); ctx.lineTo(-13, -45); ctx.lineTo(-3, -37); ctx.closePath();
    fill(ctx, lin(ctx, -13, -45, -3, -34, [[0, '#FFF0B8'], [0.5, '#FFD36E'], [1, '#D99A2E']]), '#A9741F', 1.6);
    ctx.beginPath(); ctx.moveTo(10, -34); ctx.lineTo(13, -45); ctx.lineTo(3, -37); ctx.closePath();
    fill(ctx, lin(ctx, 3, -37, 13, -45, [[0, '#FFE9A0'], [0.5, '#FFD36E'], [1, '#D99A2E']]), '#A9741F', 1.6);
    // eyes (glossy)
    const look = opts.lookX || 0;
    [[-6.5, -6], [6.5, 7]].forEach((e, idx) => {
      U.ellipse(ctx, e[0], -22, 5.4, 6.4, 0);
      fill(ctx, rad(ctx, e[0] - 1.5, -24.5, 0.6, e[0], -22, 7, [[0, '#FFFFFF'], [0.7, '#F6F1FF'], [1, '#D9CDEC']]), 'rgba(45,25,80,0.45)', 1.2);
      U.circle(ctx, e[1] + look, -21.5, 2.6);
      fill(ctx, rad(ctx, e[1] + look - 0.8, -23, 0.4, e[1] + look, -21.5, 3.2, [[0, '#5B466E'], [1, '#1E122E']]));
      U.circle(ctx, e[1] + look - 0.9, -22.6, 0.95); fill(ctx, 'rgba(255,255,255,0.92)');
      ctx.beginPath(); ctx.arc(e[1] + look, -20.8, 2.0, Math.PI * 0.2, Math.PI * 0.8); stroke(ctx, 'rgba(255,255,255,0.45)', 0.9);
    });
    // angry brows
    ctx.beginPath(); ctx.moveTo(-12, -29); ctx.lineTo(-2.5, -26); ctx.moveTo(12, -29); ctx.lineTo(2.5, -26); stroke(ctx, '#3A2360', 2.4);
    // mouth + fang
    ctx.beginPath(); ctx.moveTo(-5, -12.5); ctx.quadraticCurveTo(0, -8.5, 5, -12.5); stroke(ctx, '#3A2360', 2.0);
    ctx.beginPath(); ctx.moveTo(1, -11); ctx.lineTo(3, -7); ctx.lineTo(4.5, -11.5); ctx.closePath(); fill(ctx, '#FFFFFF');
    // highlight
    U.ellipse(ctx, -7, -29, 6, 3, -0.4); fill(ctx, 'rgba(255,255,255,0.25)');
    ctx.restore();
  }

  // C) Soft candy jelly minion — translucent gummy body, internal bubbles,
  //    wavy base and a squishy silhouette for the swarm spawns.
  function drawJelly(ctx, x, y, t, opts) {
    opts = opts || {};
    const scale = opts.scale || 1, sy = opts.sy || 1, sx = opts.sx || 1;
    const seed = opts.seed || 0;
    const wob = Math.sin(t * 5 + seed) * 1.6;
    ctx.save(); ctx.translate(x, y); ctx.scale(sx * scale, sy * scale);
    softShadow(ctx, 0, 1.5, 22, 6, '#1B4A5A', 0.26);
    // little sprout
    ctx.save(); ctx.translate(0, -36);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-1 + wob * 0.4, -9, 7, -13); stroke(ctx, '#57B98F', 2.2);
    U.ellipse(ctx, 9, -13, 6, 3.2, -0.4); fill(ctx, '#8FDBA8', '#3F9E78', 1.2);
    ctx.restore();
    // gummy body with a scalloped bottom
    ctx.beginPath();
    ctx.moveTo(-19, -24);
    ctx.quadraticCurveTo(-21, -36, -8, -37);
    ctx.quadraticCurveTo(0, -38 + wob * 0.2, 8, -37);
    ctx.quadraticCurveTo(21, -36, 19, -24);
    ctx.lineTo(19, -5);
    ctx.quadraticCurveTo(14, 3, 9, -4);
    ctx.quadraticCurveTo(4, 3, 0, -4);
    ctx.quadraticCurveTo(-5, 3, -10, -4);
    ctx.quadraticCurveTo(-15, 3, -19, -5);
    ctx.closePath();
    fill(ctx, rad(ctx, -7, -28, 2, 0, -18, 30, [[0, '#E4FFF7'], [0.42, '#8FE7D2'], [0.8, '#4FC3B4'], [1, '#2E9EA0']]), '#2C8E9C', 2.0);
    ctx.save(); ctx.clip();
    ctx.fillStyle = lin(ctx, -19, 0, 19, 0, [[0, 'rgba(255,255,255,0.34)'], [0.36, 'rgba(255,255,255,0)'], [0.74, 'rgba(12,80,100,0)'], [1, 'rgba(12,80,100,0.28)']]);
    ctx.fillRect(-22, -40, 44, 44);
    ctx.fillStyle = rad(ctx, -2, -26, 3, 0, -18, 30, [[0, 'rgba(255,255,255,0.10)'], [0.62, 'rgba(8,70,90,0)'], [1, 'rgba(8,70,90,0.30)']]);
    ctx.fillRect(-22, -40, 44, 44);
    [[-11, -28, 3], [9, -30, 2.2], [12, -13, 3.4], [-9, -10, 2.2], [1, -33, 1.6], [-3, -14, 1.8]].forEach(b => {
      U.circle(ctx, b[0], b[1], b[2]); fill(ctx, 'rgba(255,255,255,0.42)');
      U.circle(ctx, b[0] - b[2] * 0.3, b[1] - b[2] * 0.3, b[2] * 0.35); fill(ctx, 'rgba(255,255,255,0.7)');
    });
    U.ellipse(ctx, -6, -32, 9, 3.4, -0.35); fill(ctx, 'rgba(255,255,255,0.45)');
    ctx.restore();
    // big glassy eyes
    const look = opts.lookX || 0;
    [-7.5, 7.5].forEach(ex => {
      U.ellipse(ctx, ex, -21, 6.2, 8, 0);
      fill(ctx, rad(ctx, ex - 2, -25, 1, ex, -21, 9, [[0, '#FFFFFF'], [0.6, '#F2FFFB'], [1, '#C4E9E4']]), 'rgba(24,90,100,0.45)', 1.2);
      U.circle(ctx, ex + look, -20, 3.5);
      fill(ctx, rad(ctx, ex + look - 1.2, -22, 0.5, ex + look, -20, 4.4, [[0, '#5A7180'], [1, '#1D2A3A']]));
      U.circle(ctx, ex + look - 1.2, -21.6, 1.35); fill(ctx, '#FFFFFF');
      U.circle(ctx, ex + look + 1.4, -18.6, 0.7); fill(ctx, 'rgba(255,255,255,0.8)');
    });
    U.ellipse(ctx, -13, -12, 4, 2.4, 0); fill(ctx, 'rgba(255,130,170,0.45)');
    U.ellipse(ctx, 13, -12, 4, 2.4, 0); fill(ctx, 'rgba(255,130,170,0.45)');
    ctx.beginPath(); ctx.moveTo(-4, -11); ctx.quadraticCurveTo(0, -7, 4, -11); stroke(ctx, '#276F7A', 1.6);
    ctx.beginPath(); ctx.arc(0, -18, 17.5, Math.PI * 1.05, Math.PI * 1.55); stroke(ctx, 'rgba(255,255,255,0.6)', 2.0);
    ctx.restore();
  }

  // D) Mechanical minion — brushed metal sphere, single scanning lens,
  //    antenna and rivets; the lens flares red when the enemy lunges.
  function drawMech(ctx, x, y, t, opts) {
    opts = opts || {};
    const scale = opts.scale || 1, sy = opts.sy || 1, sx = opts.sx || 1;
    const alert = !!opts.alert;
    const pulse = 0.6 + 0.4 * Math.sin(t * 6 + (opts.seed || 0));
    ctx.save(); ctx.translate(x, y); ctx.scale(sx * scale, sy * scale);
    softShadow(ctx, 0, 1.5, 22, 6, '#1A2340', 0.32);
    // antenna
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -46); stroke(ctx, '#6E7D99', 2.2);
    U.circle(ctx, 0, -48, 4.2); fill(ctx, alert ? '#FF7E9E' : '#FFD36E', '#4A5373', 1.4);
    if (alert) sunGlow(ctx, 0, -48, 14, '#FF7E9E', 0.35 * pulse);
    // stubby arms
    [-20, 20].forEach(ax => {
      U.rr(ctx, ax - 4, -22, 8, 20, 4);
      fill(ctx, lin(ctx, ax - 4, 0, ax + 4, 0, [[0, '#B9C7E0'], [0.5, '#8092B4'], [1, '#4E5C7E']]), '#39445F', 1.4);
      U.circle(ctx, ax, 0, 4.6); fill(ctx, '#5C6B8C', '#39445F', 1.2);
    });
    // metal body
    U.circle(ctx, 0, -19, 19);
    fill(ctx, rad(ctx, -7, -28, 2, 0, -17, 23, [[0, '#EAF2FF'], [0.35, '#B9CCE8'], [0.72, '#7C93BC'], [1, '#4A5B82']]), '#39445F', 2.0);
    ctx.save(); U.circle(ctx, 0, -19, 18); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, -38, 0, 2, [[0, 'rgba(255,255,255,0.32)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(16,26,54,0.36)']]);
    ctx.fillRect(-20, -40, 40, 42);
    ctx.fillStyle = lin(ctx, 3, 0, 19, 0, [[0, 'rgba(255,246,220,0)'], [1, 'rgba(255,246,220,0.34)']]);
    ctx.fillRect(-20, -40, 40, 42);
    ctx.restore();
    // panel seam + rivets
    ctx.beginPath(); ctx.arc(0, -19, 15.5, Math.PI * 0.12, Math.PI * 0.88); stroke(ctx, 'rgba(36,48,76,0.45)', 1.2);
    [[-12, -29], [12, -29], [-12, -9], [12, -9]].forEach(p => { U.circle(ctx, p[0], p[1], 1.8); fill(ctx, '#E3ECFA', '#4A5B82', 0.8); });
    // single scanning lens
    U.circle(ctx, 0, -19, 10.5); fill(ctx, lin(ctx, 0, -30, 0, -8, [[0, '#F4F8FF'], [1, '#C3D2E8']]), '#39445F', 1.6);
    U.circle(ctx, 0, -19, 7.4);
    fill(ctx, rad(ctx, -2, -22, 1, 0, -19, 8, [[0, alert ? '#FF9EB4' : '#8AD8E8'], [0.5, alert ? '#F0516F' : '#3D8FC4'], [1, '#1E2A48']]));
    if (alert) sunGlow(ctx, 0, -19, 16, '#FF6B8B', 0.32 * pulse);
    U.ellipse(ctx, -2.6, -22.4, 2.4, 1.6, -0.5); fill(ctx, 'rgba(255,255,255,0.85)');
    const scan = -19 + Math.sin(t * 4) * 2;
    ctx.beginPath(); ctx.moveTo(-6, scan); ctx.lineTo(6, scan); stroke(ctx, 'rgba(255,255,255,0.45)', 1.0);
    ctx.restore();
  }

  // Which enemy look to use: a deterministic per-enemy mix, with the neon
  // world favouring mechanical minions so the silhouette matches the set.
  function enemyStyle(e, env) {
    const id = env && env.id;
    if (id === 'tech') return 'mech';
    if (id === 'space') return (e.phase || 0) > 1.6 ? 'mech' : 'plush';
    return (e.phase || 0) > 3.14 ? 'mech' : 'plush';
  }

  function drawEnemy(ctx, e, env, t) {
    const jumpY = e.y;
    const bob = e.state === 'idle' ? Math.sin(t * 3 + e.phase) * 1.5 : 0;
    let sy = 1, sx = 1;
    if (e.state === 'jump') { sy = 1.1; sx = 0.92; }
    if (e.squash != null && e.squash > 0) { sy = 1 - e.squash * 0.25; sx = 1 + e.squash * 0.25; }
    // shadow stays on surface (soft gradient, shrinks when jumping)
    ctx.save(); const dy = Math.max(0, e.surfaceY - e.y);
    softShadow(ctx, e.x, e.surfaceY + 2, Math.max(11, 21 - dy * 0.05), Math.max(3.6, 6 - dy * 0.012), '#2A1740', Math.max(0.12, 0.30 - dy * 0.0012));
    ctx.restore();
    if (enemyStyle(e, env) === 'mech') {
      drawMech(ctx, e.x, jumpY + bob, t, { sy, sx, seed: e.phase, alert: e.state === 'jump' });
    } else {
      drawTrouble(ctx, e.x, jumpY + bob, t, { sy, sx, body: ['#FFC2A8', '#FF8A7A', '#D9535B'], lookX: e.state === 'jump' ? (e.vx >= 0 ? 2 : -2) : 0, seed: e.phase });
    }
  }

  function drawMinion(ctx, m, t) {
    const sy = m.vy < 0 ? 1.12 : 1.0, sx = m.vy < 0 ? 0.92 : 1.0;
    drawJelly(ctx, m.x, m.y, t, { scale: 0.95, sy, sx, lookX: m.vx >= 0 ? 1.2 : -1.2, seed: m.phase });
  }

  function drawHazard(ctx, kind, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    const flap = Math.sin(t * 24);
    // soft ambient drop shadow behind flying hazards
    sunGlow(ctx, 2, 4, 34, '#2A1740', 0.16);
    if (kind === 'bird') {
      // motion streaks
      ctx.save(); ctx.globalAlpha = 0.35; [-12, 0, 12].forEach(o => { ctx.beginPath(); ctx.moveTo(24, o); ctx.lineTo(48, o); stroke(ctx, '#FFFFFF', 3); }); ctx.restore();
      U.ellipse(ctx, 0, 0, 18, 14, 0); fill(ctx, rad(ctx, -5, -5, 2, 0, 0, 20, [[0, '#FFF6B8'], [0.5, '#FFD95E'], [1, '#F0A92E']]), '#B77B25', 2.0);
      // wing
      ctx.save(); ctx.translate(-2, -4); ctx.rotate(flap * 0.55);
      U.ellipse(ctx, 0, -8, 9, 15, 0.3); fill(ctx, lin(ctx, 0, -22, 0, 6, [[0, '#FFF0A0'], [1, '#FFB84D']]), '#B77B25', 1.8);
      ctx.restore();
      // tail
      ctx.beginPath(); ctx.moveTo(15, -2); ctx.lineTo(29, -9); ctx.lineTo(26, 2); ctx.lineTo(31, 9); ctx.lineTo(14, 5); ctx.closePath(); fill(ctx, '#FFB84D', '#B77B25', 1.6);
      // beak
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(-27, 2); ctx.lineTo(-15, 6); ctx.closePath(); fill(ctx, '#FF8A4C', '#B7521F', 1.6);
      // eye
      U.circle(ctx, -7, -4, 4.6); fill(ctx, '#FFFFFF', 'rgba(80,50,30,0.5)', 1.2); U.circle(ctx, -8, -4, 2.4); fill(ctx, '#3A2A2A');
      U.circle(ctx, -9, -5, 0.9); fill(ctx, '#FFFFFF');
      // cheek
      U.ellipse(ctx, -2, 2, 3.5, 2, 0); fill(ctx, 'rgba(255,120,140,0.5)');
    } else if (kind === 'owl') {
      ctx.save(); ctx.globalAlpha = 0.35; [-10, 2, 14].forEach(o => { ctx.beginPath(); ctx.moveTo(22, o); ctx.lineTo(46, o); stroke(ctx, '#FFFFFF', 3); }); ctx.restore();
      U.ellipse(ctx, 0, 0, 19, 17, 0); fill(ctx, rad(ctx, -5, -6, 2, 0, 0, 22, [[0, '#FFFFFF'], [0.55, '#D8ECFF'], [1, '#9CC4EE']]), '#6E95C4', 2.0);
      // wings
      ctx.save(); ctx.translate(-6, -2); ctx.rotate(flap * 0.5);
      U.ellipse(ctx, -6, -9, 8, 15, -0.45); fill(ctx, '#C6E2FB', '#6E95C4', 1.8); ctx.restore();
      // ear tufts
      ctx.beginPath(); ctx.moveTo(-13, -14); ctx.lineTo(-16, -25); ctx.lineTo(-5, -17); ctx.closePath(); fill(ctx, '#B7D6F4', '#6E95C4', 1.6);
      ctx.beginPath(); ctx.moveTo(9, -15); ctx.lineTo(13, -25); ctx.lineTo(2, -17); ctx.closePath(); fill(ctx, '#B7D6F4', '#6E95C4', 1.6);
      // eyes
      U.circle(ctx, -7, -4, 6.5); fill(ctx, '#FFFFFF', '#6E95C4', 1.4); U.circle(ctx, 7, -4, 6.5); fill(ctx, '#FFFFFF', '#6E95C4', 1.4);
      U.circle(ctx, -8, -4, 3); fill(ctx, '#3A3350'); U.circle(ctx, 6, -4, 3); fill(ctx, '#3A3350');
      ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(0, 8); ctx.lineTo(3, 2); ctx.closePath(); fill(ctx, '#FFB347', '#B77B25', 1.4);
      // belly feathers
      ctx.beginPath(); ctx.moveTo(-6, 12); ctx.quadraticCurveTo(0, 16, 6, 12); stroke(ctx, 'rgba(110,149,196,0.6)', 1.6);
    } else if (kind === 'pigeon') {
      ctx.save(); ctx.globalAlpha = 0.35; [-10, 2, 14].forEach(o => { ctx.beginPath(); ctx.moveTo(24, o); ctx.lineTo(48, o); stroke(ctx, '#FFFFFF', 3); }); ctx.restore();
      U.ellipse(ctx, 0, 0, 19, 14, 0); fill(ctx, rad(ctx, -5, -6, 2, 0, 0, 21, [[0, '#E9EEFA'], [0.55, '#AEBBD9'], [1, '#7C8DB6']]), '#5A6A94', 2.0);
      ctx.save(); ctx.translate(-2, -5); ctx.rotate(flap * 0.6);
      U.ellipse(ctx, 2, -9, 10, 15, 0.4); fill(ctx, '#C9D4EC', '#5A6A94', 1.8);
      ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(8, -19); ctx.lineTo(8, -11); ctx.closePath(); fill(ctx, '#8FA2C8'); ctx.restore();
      ctx.beginPath(); ctx.moveTo(14, -3); ctx.lineTo(29, 0); ctx.lineTo(15, 6); ctx.closePath(); fill(ctx, '#7C8DB6', '#5A6A94', 1.6);
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(-25, 1); ctx.lineTo(-15, 5); ctx.closePath(); fill(ctx, '#FFB347', '#B77B25', 1.5);
      U.circle(ctx, -7, -4, 4.4); fill(ctx, '#FFFFFF', '#5A6A94', 1.2); U.circle(ctx, -8, -4, 2.3); fill(ctx, '#FF8A4C');
      U.ellipse(ctx, -2, 3, 3.4, 2, 0); fill(ctx, 'rgba(255,130,160,0.45)');
      U.ellipse(ctx, 0, 6, 7, 4, 0); fill(ctx, 'rgba(160,190,235,0.6)');
    } else if (kind === 'jelly') {
      // tentacles
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(k * 7, 6);
        ctx.bezierCurveTo(k * 7 + Math.sin(t * 6 + k) * 9, 18, k * 7 - Math.sin(t * 6 + k) * 9, 28, k * 7 + Math.sin(t * 5 + k * 2) * 7, 42);
        stroke(ctx, k % 2 ? 'rgba(255,180,225,0.9)' : 'rgba(205,180,255,0.9)', 4);
      }
      U.ellipse(ctx, 0, 0, 21, 18, 0); fill(ctx, rad(ctx, -6, -7, 2, 0, 0, 24, [[0, '#FFF0FA'], [0.5, '#FFB8E0'], [1, '#D77BC2']]), '#B3579F', 2.0);
      ctx.beginPath(); ctx.moveTo(-21, 3); ctx.quadraticCurveTo(-12, 12, -4, 5); ctx.quadraticCurveTo(4, 12, 12, 5); ctx.quadraticCurveTo(17, 10, 21, 3); stroke(ctx, '#B3579F', 2.0);
      // sleepy eyes
      ctx.beginPath(); ctx.arc(-7, -3, 4, Math.PI * 0.15, Math.PI * 0.85); ctx.strokeStyle = '#6E2F6A'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(7, -3, 4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      U.ellipse(ctx, -13, 2, 3.4, 2, 0); fill(ctx, 'rgba(255,255,255,0.35)');
      ctx.beginPath(); ctx.arc(-6, -9, 7, Math.PI * 1.05, Math.PI * 1.55); stroke(ctx, 'rgba(255,255,255,0.75)', 2.4);
    } else if (kind === 'eagle') {
      ctx.save(); ctx.globalAlpha = 0.35; [-12, 0, 12].forEach(o => { ctx.beginPath(); ctx.moveTo(26, o); ctx.lineTo(52, o); stroke(ctx, '#FFFFFF', 3.5); }); ctx.restore();
      // wide wings
      ctx.save(); ctx.translate(0, -4);
      [[-1, flap], [1, -flap]].forEach((w, i) => {
        ctx.save(); ctx.scale(w[0], 1); ctx.rotate(w[1] * 0.45);
        ctx.beginPath(); ctx.moveTo(4, -4); ctx.quadraticCurveTo(24, -22, 46, -8); ctx.quadraticCurveTo(34, -2, 30, 4); ctx.quadraticCurveTo(18, 0, 6, 6); ctx.closePath();
        fill(ctx, lin(ctx, 4, -14, 40, 6, [[0, '#B98A5E'], [0.6, '#8F6240'], [1, '#6B452C']]), '#5B3A26', 1.8);
        ctx.restore();
      });
      ctx.restore();
      U.ellipse(ctx, 0, 2, 17, 13, 0); fill(ctx, rad(ctx, -4, -3, 2, 0, 2, 19, [[0, '#FFF3E0'], [0.55, '#D9A878'], [1, '#9A6A45']]), '#6B452C', 2.0);
      // white head
      U.circle(ctx, -8, -5, 11); fill(ctx, '#FFF6EA', '#6B452C', 2.0);
      ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(-27, -2); ctx.lineTo(-17, 2); ctx.lineTo(-14, -1); ctx.closePath(); fill(ctx, '#FFC247', '#A9741F', 1.6);
      ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(-9, -9); ctx.lineTo(-12, -7); ctx.closePath(); fill(ctx, '#6B452C');
      U.circle(ctx, -8, -5, 4.2); fill(ctx, '#FFFFFF', '#6B452C', 1.2); U.circle(ctx, -9, -5, 2.2); fill(ctx, '#2E2220');
      U.circle(ctx, -10, -6, 0.8); fill(ctx, '#FFFFFF');
      // tail
      ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(29, -4); ctx.lineTo(26, 8); ctx.lineTo(16, 8); ctx.closePath(); fill(ctx, '#8F6240', '#5B3A26', 1.6);
    } else if (kind === 'dove') {
      ctx.save(); ctx.globalAlpha = 0.35; [-10, 2, 14].forEach(o => { ctx.beginPath(); ctx.moveTo(24, o); ctx.lineTo(48, o); stroke(ctx, '#FFFFFF', 3); }); ctx.restore();
      ctx.save(); ctx.translate(0, -3);
      [[-1, flap], [1, -flap]].forEach(w => {
        ctx.save(); ctx.scale(w[0], 1); ctx.rotate(w[1] * 0.5);
        ctx.beginPath(); ctx.moveTo(2, -4); ctx.quadraticCurveTo(18, -25, 38, -10); ctx.quadraticCurveTo(26, -5, 22, 3); ctx.quadraticCurveTo(12, 0, 4, 5); ctx.closePath();
        fill(ctx, lin(ctx, 4, -16, 34, 6, [[0, '#FFFFFF'], [0.6, '#E4ECFA'], [1, '#BFCFE8']]), '#8CA2C4', 1.8);
        ctx.restore();
      });
      ctx.restore();
      U.ellipse(ctx, 0, 2, 17, 13, 0); fill(ctx, rad(ctx, -4, -3, 2, 0, 2, 19, [[0, '#FFFFFF'], [0.65, '#F2F6FF'], [1, '#C5D4EC']]), '#8CA2C4', 2.0);
      U.circle(ctx, -9, -4, 9.5); fill(ctx, '#FFFFFF', '#8CA2C4', 2.0);
      ctx.beginPath(); ctx.moveTo(-17, -5); ctx.lineTo(-26, -2); ctx.lineTo(-17, 1); ctx.closePath(); fill(ctx, '#FFB347', '#B77B25', 1.5);
      U.circle(ctx, -9, -4, 3.8); fill(ctx, '#FFFFFF', '#8CA2C4', 1.1); U.circle(ctx, -10, -4, 2.0); fill(ctx, '#3A3350');
      // olive branch
      ctx.beginPath(); ctx.moveTo(-20, 3); ctx.quadraticCurveTo(-30, 10, -36, 6); stroke(ctx, '#7DBE8A', 2.6);
      U.ellipse(ctx, -28, 5, 5, 2.6, -0.5); fill(ctx, '#9AD6A2'); U.ellipse(ctx, -34, 3, 4.5, 2.3, 0.4); fill(ctx, '#8CCB96');
      ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(28, -3); ctx.lineTo(26, 7); ctx.lineTo(15, 8); ctx.closePath(); fill(ctx, '#E4ECFA', '#8CA2C4', 1.6);
    } else if (kind === 'bat') {
      ctx.save(); ctx.translate(0, 0);
      [[-1, 1], [1, -1]].forEach(w => {
        ctx.save(); ctx.scale(w[0], 1); ctx.rotate(flap * 0.32 * w[1]);
        ctx.beginPath(); ctx.moveTo(6, -3); ctx.quadraticCurveTo(18, -18, 38, -12); ctx.quadraticCurveTo(30, -6, 30, 2); ctx.quadraticCurveTo(22, -2, 18, 7); ctx.quadraticCurveTo(13, 1, 8, 8); ctx.closePath();
        fill(ctx, lin(ctx, 6, -14, 36, 6, [[0, '#B79CFF'], [0.6, '#7E5BD9'], [1, '#53379E']]), '#3C2578', 1.8);
        ctx.restore();
      });
      ctx.restore();
      U.ellipse(ctx, 0, 1, 14, 13, 0); fill(ctx, rad(ctx, -4, -3, 2, 0, 2, 16, [[0, '#A98CFF'], [0.6, '#7C59D6'], [1, '#4D3296']]), '#3C2578', 2.0);
      // ears
      ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-14, -22); ctx.lineTo(-3, -11); ctx.closePath(); fill(ctx, '#7C59D6', '#3C2578', 1.6);
      ctx.beginPath(); ctx.moveTo(11, -8); ctx.lineTo(14, -22); ctx.lineTo(3, -11); ctx.closePath(); fill(ctx, '#7C59D6', '#3C2578', 1.6);
      // eyes + fangs
      U.circle(ctx, -5, -2, 3.6); fill(ctx, '#FFE27A'); U.circle(ctx, 5, -2, 3.6); fill(ctx, '#FFE27A');
      U.circle(ctx, -5, -2, 1.3); fill(ctx, '#3A2360'); U.circle(ctx, 5, -2, 1.3); fill(ctx, '#3A2360');
      ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(-2, 10); ctx.lineTo(0, 6); ctx.moveTo(2, 6); ctx.lineTo(4, 10); ctx.lineTo(6, 6); fill(ctx, '#FFFFFF');
    } else if (kind === 'ufo') {
      sunGlow(ctx, 0, 10, 44, '#9FEFFF', 0.45);
      // beam
      ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(-26, 42); ctx.lineTo(26, 42); ctx.lineTo(14, 12); ctx.closePath();
      ctx.fillStyle = lin(ctx, 0, 12, 0, 42, [[0, 'rgba(160,240,255,0.55)'], [1, 'rgba(160,240,255,0)']]); ctx.fill();
      // dome
      ctx.beginPath(); ctx.arc(0, -4, 15, Math.PI, 0); ctx.closePath(); fill(ctx, rad(ctx, -5, -12, 1, 0, -4, 17, [[0, '#FFFFFF'], [0.5, '#B8F2FF'], [1, '#6FC9E8']]), '#4C7FB0', 2.0);
      // saucer
      U.ellipse(ctx, 0, 2, 28, 10, 0); fill(ctx, lin(ctx, 0, -8, 0, 12, [[0, '#E9E4FF'], [0.5, '#B8A6FF'], [1, '#7D63D6']]), '#5B45A8', 2.0);
      // lights
      [-18, -9, 0, 9, 18].forEach((lx, i) => {
        const on = Math.sin(t * 8 + i * 1.3) > 0;
        U.circle(ctx, lx, 3, 3); fill(ctx, on ? ['#FFE27A', '#FF9EDB', '#9FEFFF'][i % 3] : 'rgba(255,255,255,0.35)');
      });
      // little alien inside dome
      U.circle(ctx, 0, -9, 4.5); fill(ctx, '#9FE3A1'); U.circle(ctx, -1.6, -9.5, 1.3); fill(ctx, '#2B3A2B'); U.circle(ctx, 1.6, -9.5, 1.3); fill(ctx, '#2B3A2B');
    } else if (kind === 'drone') {
      sunGlow(ctx, 0, 0, 36, '#5FE3F0', 0.35);
      // arms
      ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(22, -6); stroke(ctx, '#8FA6D9', 4);
      // rotors
      [-22, 22].forEach((rx, i) => {
        const rw = 12 + Math.sin(t * 30 + i) * 3;
        U.ellipse(ctx, rx, -10, rw, 3, 0); fill(ctx, 'rgba(200,235,255,0.7)', 'rgba(95,227,240,0.7)', 1.2);
        ctx.fillStyle = '#5A6EA8'; ctx.fillRect(rx - 2, -9, 4, 7);
      });
      // body
      U.rr(ctx, -14, -8, 28, 20, 8); fill(ctx, lin(ctx, 0, -8, 0, 12, [[0, '#5F82C9'], [0.5, '#3A559B'], [1, '#233670']]), '#16234F', 2.0);
      // camera eye
      U.circle(ctx, -1, 2, 6.5); fill(ctx, rad(ctx, -3, 0, 1, -1, 2, 7, [[0, '#D6FBFF'], [0.5, '#5FE3F0'], [1, '#237C9A']]), '#122A52', 1.8);
      U.circle(ctx, -2.5, 0.5, 1.8); fill(ctx, '#FFFFFF');
      // lights
      U.circle(ctx, -9, -4, 1.8); fill(ctx, Math.sin(t * 10) > 0 ? '#FF7EDB' : '#7A3A80');
      U.circle(ctx, 8, -4, 1.8); fill(ctx, '#FFE27A');
      // skids
      ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(-12, 17); ctx.lineTo(12, 17); ctx.lineTo(10, 12); stroke(ctx, '#8FA6D9', 2.4);
    } else if (kind === 'plane') {
      // little pastel aeroplane, nose pointing left (it flies right-to-left)
      ctx.rotate(Math.sin(t * 3) * 0.07);
      ctx.save(); ctx.globalAlpha = 0.32; [-13, -3, 9].forEach(o => { ctx.beginPath(); ctx.moveTo(26, o); ctx.lineTo(52, o); stroke(ctx, '#FFFFFF', 3); }); ctx.restore();
      // lower wing
      ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-2, 20); ctx.lineTo(8, 20); ctx.lineTo(9, -2); ctx.closePath();
      fill(ctx, lin(ctx, 0, 0, 0, 20, [[0, '#FFFFFF'], [1, '#BBD8F5']]), '#7E9EC4', 1.8);
      // fuselage
      U.ellipse(ctx, 0, 0, 24, 12, 0); fill(ctx, lin(ctx, 0, -12, 0, 12, [[0, '#FFFFFF'], [0.5, '#F3E2F6'], [1, '#B9C8EC']]), '#7E8FC4', 2.0);
      // top wing across the body
      ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-12, -13); ctx.lineTo(12, -13); ctx.lineTo(8, -4); ctx.closePath();
      fill(ctx, lin(ctx, 0, -13, 0, -4, [[0, '#FFF0A8'], [1, '#F0C26E']]), '#B98A4E', 1.8);
      // tail fin
      ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(25, -16); ctx.lineTo(27, -3); ctx.closePath(); fill(ctx, '#FF9FB2', '#C46E86', 1.6);
      ctx.beginPath(); ctx.moveTo(18, 3); ctx.lineTo(28, 6); ctx.lineTo(24, 10); ctx.closePath(); fill(ctx, '#FFC6D8', '#C46E86', 1.4);
      // cockpit window
      U.ellipse(ctx, -6, -2, 6, 5, 0); fill(ctx, rad(ctx, -8, -4, 0.6, -6, -2, 7, [[0, '#DFF8FF'], [1, '#6FB4DE']]), '#4C7FB0', 1.6);
      U.ellipse(ctx, -8, -4, 2, 1.2, -0.5); fill(ctx, 'rgba(255,255,255,0.8)');
      // spinning propeller at the nose (left)
      ctx.save(); ctx.translate(-24, 0);
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 2); stroke(ctx, '#7E8FC4', 3);
      const spin = Math.abs(Math.cos(t * 22));
      U.ellipse(ctx, 0, 0, 2.5, 13 * spin + 2, 0); fill(ctx, 'rgba(255,214,120,0.8)', '#C48A3E', 1.2);
      U.circle(ctx, 0, 0, 3); fill(ctx, '#FFE27A', '#B77B25', 1.2);
      ctx.restore();
      // stripe + gloss
      ctx.fillStyle = 'rgba(255,145,170,0.85)'; ctx.fillRect(-6, 5, 22, 2.6);
      U.ellipse(ctx, 2, -6, 9, 2.4, -0.15); fill(ctx, 'rgba(255,255,255,0.55)');
    } else if (kind === 'wisp') {
      // glowing will-o'-wisp with flame tendrils
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; sunGlow(ctx, 0, 0, 46, '#7FE6DC', 0.55); ctx.restore();
      for (let k = 0; k < 5; k++) {
        const ox = (k - 2) * 8;
        ctx.beginPath(); ctx.moveTo(ox, 8);
        ctx.bezierCurveTo(ox + Math.sin(t * 5 + k) * 12, 22, ox - Math.sin(t * 4 + k) * 10, 34, ox + Math.sin(t * 6 + k) * 8, 46);
        stroke(ctx, k % 2 ? 'rgba(79,224,208,0.75)' : 'rgba(169,139,255,0.75)', 4);
      }
      U.ellipse(ctx, 0, 0, 17, 19, 0); fill(ctx, rad(ctx, -5, -6, 2, 0, 0, 22, [[0, '#FFFFFF'], [0.45, '#9FF5E6'], [1, '#6A63C8']]), '#4A5AA8', 1.8);
      U.circle(ctx, -6, -3, 3.4); fill(ctx, '#23305E'); U.circle(ctx, 6, -3, 3.4); fill(ctx, '#23305E');
      U.circle(ctx, -7, -4, 1.1); fill(ctx, '#FFFFFF'); U.circle(ctx, 5, -4, 1.1); fill(ctx, '#FFFFFF');
      U.ellipse(ctx, 0, 7, 4, 2.4, 0); fill(ctx, 'rgba(255,255,255,0.55)');
    } else if (kind === 'glowbug') {
      // firefly with softly glowing abdomen and blurred wings
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; sunGlow(ctx, 6, 6, 40, '#FFD98A', 0.72); ctx.restore();
      const flap = Math.sin(t * 26);
      [-1, 1].forEach(s => {
        ctx.save(); ctx.translate(-3, -8); ctx.rotate(s * (0.5 + flap * 0.35));
        U.ellipse(ctx, -s * 10, -8, 14, 7, s * 0.5); fill(ctx, 'rgba(220,255,240,0.55)');
        ctx.restore();
      });
      U.ellipse(ctx, 0, -2, 12, 9, -0.2); fill(ctx, '#4A4038', '#2E2620', 1.8);
      U.ellipse(ctx, 8, 5, 9, 8, 0.15); fill(ctx, rad(ctx, 6, 3, 1, 8, 5, 11, [[0, '#FFF6BE'], [0.6, '#FFD06A'], [1, '#EBA34A']]), '#B77B25', 1.6);
      U.circle(ctx, -9, -4, 3.6); fill(ctx, '#2E2620');
      U.circle(ctx, -10, -5, 1.1); fill(ctx, 'rgba(255,255,255,0.85)');
      ctx.beginPath(); ctx.moveTo(-12, -7); ctx.lineTo(-17, -11); ctx.moveTo(-12, -3); ctx.lineTo(-17, -1); stroke(ctx, '#2E2620', 1.4);
    } else if (kind === 'note') {
      // bouncing colourful quaver with a musical halo
      const bob = Math.sin(t * 9) * 3;
      ctx.translate(0, bob); ctx.rotate(Math.sin(t * 5) * 0.18);
      sunGlow(ctx, -6, 8, 34, '#FFB3D1', 0.42);
      // note head
      U.ellipse(ctx, -7, 9, 11, 8, -0.4); fill(ctx, rad(ctx, -11, 5, 1, -7, 9, 13, [[0, '#FFE7F2'], [0.55, '#FF9EC4'], [1, '#D05C97']]), '#9E4478', 1.8);
      // stem + flag
      ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(3, -24); stroke(ctx, '#C4A1FF', 4.4);
      ctx.beginPath(); ctx.moveTo(3, -24); ctx.quadraticCurveTo(22, -18, 18, -2); ctx.quadraticCurveTo(16, -10, 3, -12); ctx.closePath();
      fill(ctx, lin(ctx, 3, -24, 18, -2, [[0, '#D8B4FF'], [1, '#9E76E0']]), '#6F4BB0', 1.6);
      U.ellipse(ctx, -10, 6, 3.5, 2.2, -0.4); fill(ctx, 'rgba(255,255,255,0.7)');
      // little sound sparks
      for (let k = 0; k < 3; k++) { U.circle(ctx, 20 + k * 5, -14 + k * 9, 1.8); fill(ctx, `rgba(196,161,255,${0.7 - k * 0.15})`); }
    } else if (kind === 'exhibit') {
      // a little museum exhibit that has come to life — framed portrait with eyes
      const bob = Math.sin(t * 7) * 2;
      ctx.translate(0, bob); ctx.rotate(Math.sin(t * 4) * 0.12);
      sunGlow(ctx, 0, 0, 34, '#FFE0A0', 0.3);
      U.rr(ctx, -19, -22, 38, 44, 4); fill(ctx, lin(ctx, -19, -22, 19, 22, [[0, '#D8AE6C'], [1, '#A27842']]), '#6E4E28', 2.4);
      U.rr(ctx, -13, -16, 26, 32, 2); fill(ctx, lin(ctx, 0, -16, 0, 16, [[0, '#EDE0C4'], [1, '#CDBB98']]), 'rgba(255,255,255,0.5)', 1.4);
      // painted figure
      U.circle(ctx, 0, -6, 6.5); fill(ctx, '#C9886E');
      ctx.beginPath(); ctx.moveTo(-10, 15); ctx.quadraticCurveTo(0, 2, 10, 15); ctx.closePath(); fill(ctx, '#8E6BA8');
      // glowing mischievous eyes
      U.circle(ctx, -3, -7, 2.2); fill(ctx, '#FFF3C0'); U.circle(ctx, 3, -7, 2.2); fill(ctx, '#FFF3C0');
      U.circle(ctx, -3, -7, 1); fill(ctx, '#4A2E1E'); U.circle(ctx, 3, -7, 1); fill(ctx, '#4A2E1E');
      // little hands gripping the frame
      U.circle(ctx, -17, 6, 4); fill(ctx, '#C9886E', '#6E4E28', 1.2);
      U.circle(ctx, 17, 6, 4); fill(ctx, '#C9886E', '#6E4E28', 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-15, -14, 4, 28);
    } else if (kind === 'lantern') {
      // swaying red palace lantern with golden tassels
      ctx.rotate(Math.sin(t * 4.2) * 0.22);
      sunGlow(ctx, 0, 2, 40, '#FF9E6A', 0.5);
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, -16); stroke(ctx, '#8E2E24', 2);
      ctx.fillStyle = '#E8A83E'; ctx.fillRect(-11, -18, 22, 4); ctx.fillRect(-11, 16, 22, 4);
      U.ellipse(ctx, 0, 0, 15, 18, 0); fill(ctx, rad(ctx, -5, -7, 2, 0, 0, 22, [[0, '#FFB29E'], [0.5, '#F05248'], [1, '#B22A28']]), '#8E2420', 2.0);
      ctx.strokeStyle = 'rgba(255,216,138,0.7)'; ctx.lineWidth = 1.6;
      [-8, 0, 8].forEach(ox => { ctx.beginPath(); ctx.moveTo(ox, -14); ctx.quadraticCurveTo(ox * 1.2, 0, ox, 14); ctx.stroke(); });
      // golden character-like glyph
      ctx.fillStyle = '#FFD98A'; ctx.font = 'bold 14px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('福', 0, 1);
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 6, 20); ctx.lineTo(k * 6 + Math.sin(t * 6 + k) * 2, 36); stroke(ctx, '#E8A83E', 2.4); }
    }
    ctx.restore();
  }

  function drawFlag(ctx, flag, env, t, opts) {
    opts = opts || {};
    const x = opts.x != null ? opts.x : flag.x;
    const y = opts.y != null ? opts.y : flag.y;
    const scale = opts.scale == null ? 1 : opts.scale;
    const rot = opts.rot || 0;
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    const legs = opts.legs != null ? opts.legs : (flag.mode !== 'none' && flag.state !== 'idle');
    const running = !!opts.running;
    const hop = opts.hop || 0;
    const accent = (env && env.accent) || '#FF8FA3';
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.rotate(rot); ctx.scale(scale, scale);
    // shadow
    softShadow(ctx, 0, 1.5, 26, 6.4, '#2A1740', 0.30);
    ctx.translate(0, -hop);
    // legs
    let poleBottom = 0;
    if (legs) {
      poleBottom = -16;
      const ph = running ? t * 22 : t * 3;
      const sw = running ? Math.sin(ph) * 7 : Math.sin(ph) * 1.2;
      [[-7, sw, '#FFD36E'], [7, -sw, '#FF9FB2']].forEach((l, i) => {
        const lift = running ? Math.max(0, Math.cos(ph + i * Math.PI)) * 5 : 0;
        ctx.beginPath(); ctx.moveTo(l[0] * 0.6, poleBottom + 4); ctx.quadraticCurveTo(l[0] + l[1] * 0.3, -6, l[0] + l[1], -3 - lift);
        stroke(ctx, '#4A3550', 6.2); ctx.beginPath(); ctx.moveTo(l[0] * 0.6, poleBottom + 4); ctx.quadraticCurveTo(l[0] + l[1] * 0.3, -6, l[0] + l[1], -3 - lift); stroke(ctx, '#FFF3E6', 3.6);
        // sneaker
        ctx.save(); ctx.translate(l[0] + l[1], -3 - lift); ctx.rotate(i === 0 ? -0.1 : 0.1);
        U.rr(ctx, -9, -4, 18, 9, 4.5); fill(ctx, l[2], '#8A5A3A', 1.8);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-8, 2, 16, 3);
        ctx.restore();
      });
    }
    // pole
    U.rr(ctx, -3.5, -96 + poleBottom, 7, 96, 3.5); fill(ctx, lin(ctx, -3, 0, 3, 0, [[0, '#FFFFFF'], [0.5, '#F0E6DA'], [1, '#C9B8A8']]), '#8A7A72', 1.8);
    // finial
    U.starPath(ctx, 0, -99 + poleBottom, 5, 8, 3.6, 0); fill(ctx, rad(ctx, -2, -102 + poleBottom, 1, 0, -99 + poleBottom, 9, [[0, '#FFFBE0'], [0.55, '#FFE27A'], [1, '#E8B23E']]), '#C99A2E', 1.6);
    U.circle(ctx, -2.2, -101.5 + poleBottom, 1.6); fill(ctx, 'rgba(255,255,255,0.85)');
    // pennant
    const wave = Math.sin(t * 5 + (running ? 4 : 0)) * 4;
    ctx.beginPath();
    ctx.moveTo(3, -92 + poleBottom);
    ctx.quadraticCurveTo(22, -98 + poleBottom + wave, 46, -86 + poleBottom + wave);
    ctx.quadraticCurveTo(34, -76 + poleBottom + wave * 0.4, 46, -64 + poleBottom - wave * 0.3);
    ctx.quadraticCurveTo(24, -64 + poleBottom - wave, 3, -64 + poleBottom);
    ctx.closePath();
    fill(ctx, lin(ctx, 0, -94 + poleBottom, 44, -64 + poleBottom, [[0, '#FF7E9E'], [0.5, '#FF9D8A'], [1, '#FFD36E']]), '#B34D6E', 2.2);
    // cloth fold shading + top light
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(3, -92 + poleBottom);
    ctx.quadraticCurveTo(22, -98 + poleBottom + wave, 46, -86 + poleBottom + wave);
    ctx.quadraticCurveTo(34, -76 + poleBottom + wave * 0.4, 46, -64 + poleBottom - wave * 0.3);
    ctx.quadraticCurveTo(24, -64 + poleBottom - wave, 3, -64 + poleBottom);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, -95 + poleBottom, 0, -63 + poleBottom, [[0, 'rgba(255,255,255,0.45)'], [0.42, 'rgba(255,255,255,0)'], [0.75, 'rgba(140,40,70,0)'], [1, 'rgba(140,40,70,0.32)']]);
    ctx.fillRect(0, -100 + poleBottom, 54, 40);
    ctx.beginPath(); ctx.moveTo(8, -88 + poleBottom); ctx.quadraticCurveTo(22, -93 + poleBottom + wave * 0.6, 38, -85 + poleBottom + wave * 0.8); stroke(ctx, 'rgba(255,255,255,0.6)', 2.2);
    ctx.restore();
    // checkered tip
    ctx.save();
    ctx.beginPath(); ctx.moveTo(34, -90 + poleBottom + wave * 0.5); ctx.quadraticCurveTo(42, -88 + poleBottom + wave * 0.8, 46, -86 + poleBottom + wave); ctx.quadraticCurveTo(40, -82 + poleBottom, 40, -80 + poleBottom); ctx.lineTo(34, -84 + poleBottom); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    ctx.restore();
    // star emblem
    U.starPath(ctx, 21, -78 + poleBottom, 5, 8.5, 3.8, 0.1); fill(ctx, '#FFFFFF', 'rgba(180,90,110,0.35)', 1.2);
    // little face when it has legs (mischievous)
    if (legs) {
      U.circle(ctx, 12, -79 + poleBottom, 2.2); fill(ctx, '#5A2E45'); U.circle(ctx, 24, -79 + poleBottom, 2.2); fill(ctx, '#5A2E45');
      ctx.beginPath(); ctx.arc(18, -73 + poleBottom, 5, Math.PI * 0.15, Math.PI * 0.85); stroke(ctx, '#5A2E45', 1.8);
    }
    ctx.restore();
  }

  function drawWarning(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 18) * 2);
    const s = 1 + Math.sin(t * 22) * 0.08; ctx.scale(s, s);
    softShadow(ctx, 1.5, 4, 18, 16, '#2A1740', 0.22);
    U.circle(ctx, 0, 0, 15); fill(ctx, rad(ctx, -5, -6, 1, 0, 0, 17, [[0, '#FFFFFF'], [0.6, '#FFF1F5'], [1, '#FFD0DD']]), '#FF7E9E', 3);
    ctx.beginPath(); ctx.arc(-3, -3, 9, Math.PI * 1.05, Math.PI * 1.5); stroke(ctx, 'rgba(255,255,255,0.9)', 2.2);
    ctx.fillStyle = '#FF5C86'; ctx.font = '900 22px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1);
    ctx.restore();
  }

  DTA.Envs = { drawBackground, drawGround, drawFakeGround, drawPlatform, drawCoin, drawGift, drawSpikes, drawEnemy, drawMinion, drawHazard, drawFlag, drawWarning, drawTrouble, drawJelly, drawMech, STYLE };
})(typeof window !== 'undefined' ? window : globalThis);
