/* Don't Trust Anything! — local persistence & leaderboard */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const C = DTA.Config, U = DTA.Util;
  const COOKIE_NAME = 'dta-profile-v1';
  const COOKIE_HISTORY = 8;   // history entries kept in the compact cookie mirror

  function tr(key, fb, params) {
    const I = DTA.I18n;
    return I ? I.t(key, params, fb) : fb;
  }
  function pickDefaultLang() {
    const I = DTA.I18n;
    return I && I.pickLang ? I.pickLang() : 'zh-CN';
  }

  function makeUid() {
    if (typeof global.crypto !== 'undefined' && global.crypto.randomUUID) return global.crypto.randomUUID();
    return 'p' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function defaultProfile() {
    return {
      version: 2,
      uid: makeUid(),   // stable player id — also the row id on the global board
      name: '',
      nameSet: false,
      lang: pickDefaultLang(),
      langSet: false,
      animal: 'cat',
      head: { id: 'beret', color: 'red', on: true },
      neck: { id: 'scarf', color: 'yellow', on: true },
      clears: 0,
      totalCoins: 0,
      totalDeaths: 0,
      bestCoins: 0,
      bestPct: 0,
      history: [],
      soundOn: true,
      lastEnv: 'grassland',
      createdAt: Date.now(),
      savedAt: 0
    };
  }

  // ---------------------------------------------------------------------------
  // Storage backends
  //   1. localStorage  — full profile, scoped to the exact origin (host + port)
  //   2. cookie mirror — compact copy, scoped to the host only (cookies ignore
  //      the port), so a profile saved on http://127.0.0.1:8765 is still found
  //      the next time the same game is served on another port.
  //   3. memory        — last resort while the tab stays open.
  // On load the newest copy wins and is written back to every backend.
  // ---------------------------------------------------------------------------
  let memoryFallback = null;

  function storageAvailable() {
    try {
      const k = '__dta_test__';
      global.localStorage.setItem(k, '1');
      global.localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }
  const hasStorage = storageAvailable();

  function readLS() {
    if (!hasStorage) return memoryFallback;
    try { return global.localStorage.getItem(C.STORAGE_KEY); } catch (e) { return null; }
  }
  function writeLS(raw) {
    if (hasStorage) {
      try { global.localStorage.setItem(C.STORAGE_KEY, raw); return true; } catch (e) { /* quota / blocked */ }
    }
    memoryFallback = raw;
    return false;
  }

  function utf8Encode(str) {
    try { return new TextEncoder().encode(str); } catch (e) { return null; }
  }
  function utf8Decode(bytes) {
    try { return new TextDecoder().decode(bytes); } catch (e) { return null; }
  }
  function pack(raw) {
    // base64 of UTF-8 bytes (falls back to URI encoding when APIs are missing)
    if (typeof global.btoa === 'function') {
      const bytes = utf8Encode(raw);
      if (bytes) {
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return 'b' + global.btoa(bin);
      }
    }
    return 'u' + encodeURIComponent(raw);
  }
  function unpack(val) {
    try {
      if (val.charAt(0) === 'b' && typeof global.atob === 'function') {
        const bin = global.atob(val.slice(1));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return utf8Decode(bytes);
      }
      if (val.charAt(0) === 'u') return decodeURIComponent(val.slice(1));
    } catch (e) { /* corrupt mirror */ }
    return null;
  }

  function cookieEnabled() {
    if (typeof document === 'undefined' || typeof document.cookie !== 'string') return false;
    try {
      document.cookie = COOKIE_NAME + '=; Max-Age=0; path=/';
      return true;
    } catch (e) { return false; }
  }
  function readCookie() {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const parts = document.cookie.split(';');
    for (let i = 0; i < parts.length; i++) {
      const s = parts[i].trim();
      if (s.indexOf(COOKIE_NAME + '=') === 0) return unpack(s.slice(COOKIE_NAME.length + 1));
    }
    return null;
  }
  function writeCookie(profile) {
    if (!cookieEnabled()) return false;
    const compact = Object.assign({}, profile, { history: (profile.history || []).slice(-COOKIE_HISTORY) });
    try {
      document.cookie = COOKIE_NAME + '=' + pack(JSON.stringify(compact)) + '; path=/; Max-Age=31536000; SameSite=Lax';
      return true;
    } catch (e) { return false; }
  }
  function clearCookie() {
    if (typeof document === 'undefined') return;
    try { document.cookie = COOKIE_NAME + '=; Max-Age=0; path=/'; } catch (e) { /* ignore */ }
  }

  function sanitize(profile) {
    const p = Object.assign(defaultProfile(), profile || {});
    if (typeof p.uid !== 'string' || p.uid.length < 8) p.uid = makeUid();
    if (typeof p.name !== 'string') p.name = '';
    p.name = p.name.trim().slice(0, 12);
    const I = DTA.I18n;
    p.lang = (I && I.normalize(p.lang)) || pickDefaultLang();
    if (!C.ANIMALS.some(a => a.id === p.animal)) p.animal = 'cat';
    if (!p.head || typeof p.head !== 'object') p.head = { id: 'beret', color: 'red', on: true };
    if (!p.neck || typeof p.neck !== 'object') p.neck = { id: 'scarf', color: 'yellow', on: true };
    if (!C.HEAD_ACCS.some(a => a.id === p.head.id)) p.head.id = 'beret';
    if (!C.NECK_ACCS.some(a => a.id === p.neck.id)) p.neck.id = 'scarf';
    if (!C.MACARON.some(c => c.id === p.head.color)) p.head.color = 'red';
    if (!C.MACARON.some(c => c.id === p.neck.color)) p.neck.color = 'yellow';
    p.head.on = p.head.on !== false;
    p.neck.on = p.neck.on !== false;
    p.clears = Math.max(0, Math.floor(Number(p.clears) || 0));
    p.totalCoins = Math.max(0, Math.floor(Number(p.totalCoins) || 0));
    p.totalDeaths = Math.max(0, Math.floor(Number(p.totalDeaths) || 0));
    p.bestCoins = Math.max(0, Math.floor(Number(p.bestCoins) || 0));
    p.bestPct = Math.max(0, Math.min(100, Math.floor(Number(p.bestPct) || 0)));
    p.history = Array.isArray(p.history) ? p.history.slice(-60) : [];
    if (!C.ENVS.some(e => e.id === p.lastEnv)) p.lastEnv = 'grassland';
    p.soundOn = p.soundOn !== false;
    p.createdAt = Math.max(0, Math.floor(Number(p.createdAt) || 0)) || Date.now();
    p.savedAt = Math.max(0, Math.floor(Number(p.savedAt) || 0));
    p.nameSet = !!p.nameSet && p.name.length > 0;
    p.langSet = !!p.langSet;
    return p;
  }

  function parse(raw) {
    if (!raw) return null;
    try {
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return null;
      // Profiles created before the first-run language step already picked a
      // language implicitly, so don't ask those returning players again.
      if (!('langSet' in saved)) saved.langSet = true;
      return sanitize(saved);
    } catch (e) { return null; }
  }

  // History is append-only with timestamps, so two copies merge cleanly by date.
  function mergeHistory(a, b) {
    const seen = new Set(), out = [];
    for (const h of (a || []).concat(b || [])) {
      const k = String(h && h.date) + '|' + String(h && h.envId);
      if (seen.has(k)) continue;
      seen.add(k); out.push(h);
    }
    out.sort((x, y) => (x.date || 0) - (y.date || 0));
    return out.slice(-60);
  }

  function loadProfile() {
    const fromLS = parse(readLS());
    const fromCookie = parse(readCookie());
    let best = fromLS;
    if (fromCookie && (!fromLS || fromCookie.savedAt > fromLS.savedAt)) {
      if (fromLS) fromCookie.history = mergeHistory(fromCookie.history, fromLS.history);
      best = fromCookie;
    }
    if (!best) return defaultProfile();
    // keep whatever the other copy remembers about past runs
    const other = best === fromLS ? fromCookie : fromLS;
    if (other) best.history = mergeHistory(best.history, other.history);
    saveProfile(best);
    return best;
  }

  function saveProfile(profile) {
    const clean = sanitize(profile);
    clean.savedAt = Date.now();
    const raw = JSON.stringify(clean);
    writeLS(raw);
    writeCookie(clean);
    return clean;
  }

  function resetProfile() {
    memoryFallback = null;
    if (hasStorage) { try { global.localStorage.removeItem(C.STORAGE_KEY); } catch (e) { /* ignore */ } }
    clearCookie();
    return defaultProfile();
  }

  // ---------------------------------------------------------------------------
  // Leaderboard
  // The player's row always mirrors the live profile. Every other challenger
  // is seeded from the calendar date, so the whole board refreshes together
  // at 00:00 each day (and slowly grows from one day to the next).
  // ---------------------------------------------------------------------------
  const BOARD_EPOCH_UTC = Date.UTC(2026, 0, 1);
  function todayUTC(now) {
    const d = now || new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function dayNumber(now) {
    return Math.max(0, Math.floor((todayUTC(now) - BOARD_EPOCH_UTC) / 86400000));
  }
  function challengerRoster(now) {
    const d = now || new Date();
    const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const days = dayNumber(d);
    const rng = U.mulberry32((U.hashString('board-' + key) >>> 0) || 1);
    return C.BOTS.map((b, i) => {
      const grows = 0.3 + rng() * 0.7;
      const clears = b.clears + Math.floor(days * 0.03 * grows * (1 + i * 0.05)) + U.randInt(rng, 0, 2);
      const coins = b.coins + Math.floor(days * 6 * grows) + U.randInt(rng, 0, 60);
      return { animal: b.animal, name: b.name, clears, coins, bestPct: b.bestPct };
    });
  }
  function nextMidnight(now) {
    const d = now || new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  }

  function bestTitleForPct(pct) {
    return C.ratingTitleForPct(pct);
  }

  function getLeaderboard(profile, now) {
    const p = sanitize(profile);
    const entries = challengerRoster(now).map((b, i) => ({
      id: 'bot-' + i,
      name: b.name,
      animal: b.animal,
      clears: b.clears,
      coins: b.coins,
      bestPct: b.bestPct,
      title: bestTitleForPct(b.bestPct),
      isPlayer: false
    }));
    entries.push({
      id: 'player',
      name: p.name || tr('ui.unnamed', '未命名小兽'),
      animal: p.animal,
      clears: p.clears,
      coins: p.totalCoins,
      bestPct: p.bestPct,
      title: bestTitleForPct(p.bestPct),
      isPlayer: true
    });
    // Clone per list: both share the same entry objects, so writing `rank`
    // into one list must not clobber the ordering of the other.
    const byClears = entries.map(e => Object.assign({}, e)).sort((a, b) => b.clears - a.clears || b.coins - a.coins || (b.isPlayer ? 1 : 0) - (a.isPlayer ? 1 : 0) || a.name.localeCompare(b.name));
    const byCoins = entries.map(e => Object.assign({}, e)).sort((a, b) => b.coins - a.coins || b.clears - a.clears || (b.isPlayer ? 1 : 0) - (a.isPlayer ? 1 : 0) || a.name.localeCompare(b.name));
    byClears.forEach((e, i) => { e.rank = i + 1; });
    byCoins.forEach((e, i) => { e.rank = i + 1; });
    return {
      clears: byClears,
      coins: byCoins,
      totalPlayers: entries.length,
      playerRankClears: byClears.find(e => e.isPlayer).rank,
      playerRankCoins: byCoins.find(e => e.isPlayer).rank,
      nextUpdate: nextMidnight(now)
    };
  }

  DTA.Storage = { defaultProfile, sanitize, loadProfile, saveProfile, resetProfile, getLeaderboard, bestTitleForPct, challengerRoster, dayNumber };
})(typeof window !== 'undefined' ? window : globalThis);
