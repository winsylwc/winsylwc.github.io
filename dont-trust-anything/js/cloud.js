/* Don't Trust Anything! — real global leaderboard backend (Appwrite)
 *
 * How it works:
 *  - Every player gets an anonymous Appwrite session (no login, no personal
 *    data) tied to their local profile id. Each player owns exactly one row
 *    in the `players` collection; only that player's session may update it.
 *  - Once a day (first visitor after 00:00 local), a snapshot of the top 100
 *    of each board is written to `board_daily`. Everyone else just reads that
 *    snapshot, so the board is identical for all players and only refreshes
 *    at midnight — matching the "榜单每日 00:00 更新" note in the UI.
 *  - If anything fails (offline, file://, blocked region, …) the game quietly
 *    falls back to the built-in simulated board.
 */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const CFG = {
    endpoint: 'https://sgp.cloud.appwrite.io/v1',
    project: '6b2554e6000368bbd18d',
    db: 'dta', players: 'players', daily: 'board_daily',
    sdkUrl: 'https://cdn.jsdelivr.net/npm/appwrite@30.1.0/dist/iife/sdk.min.js',
    topN: 100
  };

  let state = 'idle';               // idle | connecting | ready | off
  let account = null, db = null, sessionUid = null;
  let submitTimer = null, lastSubmit = 0;

  function loadSdk() {
    return new Promise((resolve, reject) => {
      if (global.Appwrite) return resolve();
      const s = document.createElement('script');
      s.src = CFG.sdkUrl;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('appwrite sdk failed to load'));
      document.head.appendChild(s);
    });
  }

  async function init() {
    if (state !== 'idle') return state === 'ready';
    state = 'connecting';
    try {
      if (typeof document === 'undefined' || typeof fetch !== 'function') throw new Error('no browser');
      await loadSdk();
      const client = new Appwrite.Client().setEndpoint(CFG.endpoint).setProject(CFG.project);
      account = new Appwrite.Account(client);
      db = new Appwrite.Databases(client);
      try {
        const me = await account.get();
        sessionUid = me.$id;
      } catch (e) {
        const s = await account.createAnonymousSession();
        sessionUid = s.userId;
      }
      state = 'ready';
    } catch (e) {
      state = 'off';
    }
    return state === 'ready';
  }

  function ready() { return state === 'ready'; }

  function docPermissions() {
    return ['read("any")', 'update("user:' + sessionUid + '")', 'delete("user:' + sessionUid + '")'];
  }

  async function submitNow(profile) {
    if (!ready() || !profile || !profile.uid || !profile.nameSet) return;
    const data = {
      // the row id is the profile uid, so no separate pid column is stored
      name: profile.name.slice(0, 12),
      animal: profile.animal,
      clears: profile.clears,
      coins: profile.totalCoins,
      bestPct: profile.bestPct,
      updatedAt: new Date().toISOString()
    };
    try {
      await db.updateDocument(CFG.db, CFG.players, profile.uid, data);
    } catch (e) {
      await db.createDocument(CFG.db, CFG.players, profile.uid, data, docPermissions());
    }
  }

  // Debounced submit: burst saves (every coin) collapse into one write.
  function submit(profile, immediate) {
    if (!ready()) return;
    clearTimeout(submitTimer);
    if (immediate) { lastSubmit = Date.now(); submitNow(profile).catch(() => {}); return; }
    submitTimer = setTimeout(() => {
      lastSubmit = Date.now();
      submitNow(profile).catch(() => {});
    }, 8000);
  }

  // Today's snapshot, computing it if this is the first visitor of the day.
  async function getBoard(day) {
    if (!ready()) return null;
    const dayId = String(day != null ? day : DTA.Storage.dayNumber());
    try {
      const doc = await db.getDocument(CFG.db, CFG.daily, dayId);
      return JSON.parse(doc.payload);
    } catch (e) { /* not created yet — compute it */ }

    const pick = d => ({ pid: d.$id, name: d.name, animal: d.animal, clears: d.clears, coins: d.coins, bestPct: d.bestPct });
    const [byClears, byCoins] = await Promise.all([
      db.listDocuments(CFG.db, CFG.players, [Appwrite.Query.orderDesc('clears'), Appwrite.Query.limit(CFG.topN)]),
      db.listDocuments(CFG.db, CFG.players, [Appwrite.Query.orderDesc('coins'), Appwrite.Query.limit(CFG.topN)])
    ]);
    const payload = {
      day: dayId,
      createdAt: new Date().toISOString(),
      total: Math.max(byClears.total, byCoins.total),
      clears: byClears.documents.map(pick),
      coins: byCoins.documents.map(pick)
    };
    try {
      await db.createDocument(CFG.db, CFG.daily, dayId, { payload: JSON.stringify(payload) }, docPermissions());
    } catch (e) {
      // Another player wrote today's snapshot first — use theirs.
      try {
        const doc = await db.getDocument(CFG.db, CFG.daily, dayId);
        return JSON.parse(doc.payload);
      } catch (e2) { /* keep our own copy */ }
    }
    return payload;
  }

  DTA.Cloud = { init, ready, submit, getBoard, config: CFG };
})(typeof window !== 'undefined' ? window : globalThis);
