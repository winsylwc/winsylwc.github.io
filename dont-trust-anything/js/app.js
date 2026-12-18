/* Don't Trust Anything! — screens, menus, dress-up, leaderboard & game glue */
(function (global) {
  'use strict';
  const DTA = global.DTA;
  const U = DTA.Util, C = DTA.Config, Ch = DTA.Character, Envs = DTA.Envs, Game = DTA.Game, Storage = DTA.Storage, Audio = DTA.Audio, I18n = DTA.I18n;
  const $ = id => document.getElementById(id);
  const t = (key, params) => I18n.t(key, params);

  const App = { profile: null, state: {} };
  App.state = {
    screen: 'home', selectedEnv: 'grassland', rankTab: 'clears', modal: null, nameFirst: false,
    tipIndex: 0, tipT: 0, previewJumpT: 0, lastUiT: 0,
    introPayload: null, result: null, deadPayload: null,
    hudCache: {}, toastTimer: 0, savedTimer: 0, audioStarted: false
  };

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------
  function setText(id, text) { const el = $(id); if (el) el.textContent = text; }
  function animalById(id) { return C.ANIMALS.find(a => a.id === id) || C.ANIMALS[0]; }
  function accById(cat, id) { const list = cat === 'head' ? C.HEAD_ACCS : C.NECK_ACCS; return list.find(a => a.id === id) || list[0]; }
  function colorById(id) { return C.MACARON.find(c => c.id === id) || C.MACARON[0]; }
  function currentEnv() { return C.ENVS.find(e => e.id === App.state.selectedEnv) || C.ENVS[0]; }
  function newSeed() { const s = ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0; return s || 1; }
  function persist() { Storage.saveProfile(App.profile); if (DTA.Cloud) DTA.Cloud.submit(App.profile); }
  function lookLabel() {
    const p = App.profile, a = animalById(p.animal);
    const h = p.head.on ? `${accById('head', p.head.id).name}·${colorById(p.head.color).name}` : t('dress.nohead');
    const n = p.neck.on ? `${accById('neck', p.neck.id).name}·${colorById(p.neck.color).name}` : t('dress.noneck');
    return `${a.name} · ${h} / ${n}`;
  }
  // Detect the hardware/input profile once per session. Nothing is sent anywhere;
  // this only decides whether keyboard hints or the touch pad are shown.
  function detectDevice() {
    const ua = navigator.userAgent || '';
    const mq = q => !!(global.matchMedia && global.matchMedia(q).matches);
    const coarse = mq('(pointer: coarse)');
    const fine = mq('(pointer: fine)');
    const hover = mq('(hover: hover)');
    const touchPoints = navigator.maxTouchPoints || 0;
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|Windows Phone|HarmonyOS/i.test(ua);
    const tabletish = /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
      (touchPoints > 0 && Math.min(global.innerWidth, global.innerHeight) >= 600 && coarse);
    // Headless/desktop Chromium can report a large maxTouchPoints while still
    // having a real mouse, so a fine pointer + hover capability wins.
    const touch = mobileUA || !fine || !hover || (coarse && !hover);
    const kind = touch ? (tabletish ? 'tablet' : 'phone') : 'desktop';
    const device = { kind, coarse, fine, hover, touchPoints, touch };
    App.state.device = device;
    document.documentElement.setAttribute('data-device', kind);
    document.documentElement.classList.toggle('is-touch', touch);
    if (global.addEventListener) {
      global.addEventListener('resize', () => {
        // A touch laptop can switch primary pointer; keep the flag fresh.
        const nowCoarse = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
        device.coarse = nowCoarse;
      });
    }
    return device;
  }

  // ---------------------------------------------------------------------------
  // Static i18n binding
  // ---------------------------------------------------------------------------
  function applyStaticI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.title = t('doc.title');
    document.documentElement.lang = I18n.getLang();
    // Controls hint follows the actual input hardware.
    if (App.state.device && App.state.device.touch) {
      const el = document.querySelector('[data-i18n-html="help.controls.body"]');
      const hint = t('help.controls.touch', null, '');
      if (el && hint) el.innerHTML = hint;
    }
  }

  // ---------------------------------------------------------------------------
  // Topbar / sound / tips
  // ---------------------------------------------------------------------------
  function updateTopbar() {
    document.querySelectorAll('.js-top-name').forEach(el => { el.textContent = App.profile.name || t('ui.unnamed'); });
    const info = I18n.langInfo(I18n.getLang());
    document.querySelectorAll('.js-lang-label').forEach(el => { el.textContent = info.label; });
    const look = Ch.resolveLook(App.profile);
    document.querySelectorAll('.js-top-avatar').forEach(cv => {
      Ch.renderThumb(cv, look, { w: 40, h: 40, scale: 0.36, shadow: false });
    });
    renderSoundBtn();
  }
  function renderSoundBtn() {
    const on = App.profile.soundOn;
    document.querySelectorAll('.js-sound-btn').forEach(b => {
      b.textContent = on ? '🔊' : '🔇';
      b.classList.toggle('muted', !on);
      b.setAttribute('aria-label', on ? t('ui.sound.aria.on') : t('ui.sound.aria.off'));
      b.title = on ? t('ui.sound.on') : t('ui.sound.off');
    });
    const ps = $('btn-pause-sound');
    if (ps) ps.textContent = on ? t('ui.sound.on') : t('ui.sound.off');
  }
  function toggleSound() {
    App.profile.soundOn = !App.profile.soundOn;
    Audio.unlock();
    Audio.setEnabled(App.profile.soundOn);
    persist();
    renderSoundBtn();
    if (App.profile.soundOn) Audio.playSfx('click');
  }
  function setTipText() {
    const el = $('home-tip');
    if (el) el.textContent = t('tip.' + (App.state.tipIndex % C.TIP_COUNT));
  }
  function rotateTip(ts) {
    App.state.tipT = ts;
    App.state.tipIndex++;
    const el = $('home-tip');
    if (!el) return;
    el.classList.add('tip-fade');
    setTimeout(() => {
      el.textContent = t('tip.' + (App.state.tipIndex % C.TIP_COUNT));
      el.classList.remove('tip-fade');
    }, 240);
  }

  // ---------------------------------------------------------------------------
  // Screens
  // ---------------------------------------------------------------------------
  function showScreen(name) {
    App.state.screen = name;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    document.body.setAttribute('data-screen', name);
    if (name === 'home') {
      renderHome();
    } else if (name === 'dress') {
      renderDress();
    } else if (name === 'env') {
      renderEnv();
    }
    if (App.state.audioStarted) Audio.setMusicMode(name === 'game' ? 'game' : 'menu');
    if (name !== 'game') global.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------------------
  // Leaderboard view — global snapshot (Appwrite) when reachable, else the
  // built-in simulated board. Same shape either way.
  // ---------------------------------------------------------------------------
  function nextMidnightLocal() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  }
  function cloudBoardView(cloud) {
    const p = App.profile;
    const toRow = e => ({
      id: e.pid, name: String(e.name || '').slice(0, 12) || '?', animal: e.animal,
      clears: Math.max(0, e.clears | 0), coins: Math.max(0, e.coins | 0), bestPct: Math.max(0, Math.min(100, e.bestPct | 0)),
      title: Storage.bestTitleForPct(e.bestPct | 0), isPlayer: false
    });
    const sorters = {
      clears: (a, b) => b.clears - a.clears || b.coins - a.coins || a.name.localeCompare(b.name),
      coins: (a, b) => b.coins - a.coins || b.clears - a.clears || a.name.localeCompare(b.name)
    };
    const view = { nextUpdate: nextMidnightLocal() };
    for (const key of ['clears', 'coins']) {
      const list = (cloud[key] || []).filter(e => e && e.pid !== p.uid).map(toRow);
      list.push({
        id: 'player', name: p.name || t('ui.unnamed', '未命名小兽'), animal: p.animal,
        clears: p.clears, coins: p.totalCoins, bestPct: p.bestPct,
        title: Storage.bestTitleForPct(p.bestPct), isPlayer: true
      });
      list.sort(sorters[key]);
      list.forEach((e, i) => { e.rank = i + 1; });
      view[key] = list;
    }
    view.totalPlayers = Math.max(cloud.total || 0, view.clears.length, view.coins.length);
    view.playerRankClears = view.clears.find(e => e.isPlayer).rank;
    view.playerRankCoins = view.coins.find(e => e.isPlayer).rank;
    return view;
  }
  async function boardView() {
    if (DTA.Cloud && DTA.Cloud.ready()) {
      try {
        const cloud = await DTA.Cloud.getBoard();
        if (cloud) return cloudBoardView(cloud);
      } catch (e) { /* fall back to the local board */ }
    }
    return Storage.getLeaderboard(App.profile);
  }

  // ---------------------------------------------------------------------------
  // Home
  // ---------------------------------------------------------------------------
  function renderHome() {
    const p = App.profile, env = currentEnv();
    setText('stat-clears', p.clears);
    setText('stat-coins', U.formatNum(p.totalCoins));
    setText('stat-best', U.formatNum(p.bestCoins));
    setText('stat-deaths', p.totalDeaths);
    setText('stage-level-pill', t('home.next', { n: p.clears + 1 }));
    setText('stage-env-pill', `${env.icon} ${env.name}`);
    setText('home-char-name', lookLabel());
    boardView().then(view => setText('home-rank-badge', t('home.rankbadge', { c: view.playerRankClears, g: view.playerRankCoins })));
    setTipText();
    App.state.tipT = performance.now() / 1000;
    updateTopbar();
  }
  function previewJump() { App.state.previewJumpT = 0.46; }

  // ---------------------------------------------------------------------------
  // Dress-up
  // ---------------------------------------------------------------------------
  function flashSaved() {
    const note = $('autosave-note');
    if (!note) return;
    note.classList.add('saved-flash');
    clearTimeout(App.state.savedTimer);
    App.state.savedTimer = setTimeout(() => note.classList.remove('saved-flash'), 600);
  }
  function persistLook(sfx) {
    persist();
    Audio.playSfx(sfx || 'select');
    flashSaved();
    updateTopbar();
  }
  function renderColorRow(cat) {
    const obj = cat === 'head' ? App.profile.head : App.profile.neck;
    const col = colorById(obj.color);
    const el = $(cat + '-colors');
    if (!el) return;
    el.innerHTML = `<span class="color-label">${t(cat === 'head' ? 'dress.color.head' : 'dress.color.neck')}</span>` +
      C.MACARON.map(c => `<button class="swatch ${c.id === obj.color ? 'active' : ''}" type="button" data-color="${c.id}" data-cat="${cat}" style="background:${c.hex}" aria-label="${c.name}" title="${c.name}"></button>`).join('') +
      `<span class="swatch-name">${col.name}</span>`;
  }
  function renderDress() {
    const p = App.profile;
    const a = animalById(p.animal);
    setText('dress-name', `${a.name} · ${a.tag}`);
    setText('dress-desc', lookLabel());

    const ag = $('animal-grid');
    ag.innerHTML = C.ANIMALS.map(an => `<button class="animal-card ${an.id === p.animal ? 'active' : ''}" type="button" data-animal="${an.id}"><canvas width="58" height="62"></canvas><b>${an.name}</b><small>${an.tag}</small></button>`).join('');
    ag.querySelectorAll('canvas').forEach((cv, i) => {
      Ch.renderThumb(cv, Object.assign({}, p, { animal: C.ANIMALS[i].id }), { w: 58, h: 62, scale: 0.52 });
    });

    const hg = $('head-grid');
    hg.innerHTML = C.HEAD_ACCS.map(ac => `<button class="acc-card ${ac.id === p.head.id ? 'active' : ''}" type="button" data-head="${ac.id}"><canvas width="58" height="62"></canvas><b>${ac.name}</b></button>`).join('');
    hg.querySelectorAll('canvas').forEach((cv, i) => {
      const look = Object.assign({}, p, { head: { id: C.HEAD_ACCS[i].id, color: p.head.color, on: true } });
      Ch.renderThumb(cv, look, { w: 58, h: 62, scale: 0.52 });
    });

    const ng = $('neck-grid');
    ng.innerHTML = C.NECK_ACCS.map(ac => `<button class="acc-card ${ac.id === p.neck.id ? 'active' : ''}" type="button" data-neck="${ac.id}"><canvas width="58" height="62"></canvas><b>${ac.name}</b></button>`).join('');
    ng.querySelectorAll('canvas').forEach((cv, i) => {
      const look = Object.assign({}, p, { neck: { id: C.NECK_ACCS[i].id, color: p.neck.color, on: true } });
      Ch.renderThumb(cv, look, { w: 58, h: 62, scale: 0.52 });
    });

    renderColorRow('head');
    renderColorRow('neck');
    $('head-on').checked = p.head.on;
    $('neck-on').checked = p.neck.on;
    updateTopbar();
  }
  function randomLook() {
    const p = App.profile;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    p.animal = pick(C.ANIMALS).id;
    p.head.id = pick(C.HEAD_ACCS).id; p.head.color = pick(C.MACARON).id; p.head.on = true;
    p.neck.id = pick(C.NECK_ACCS).id; p.neck.color = pick(C.MACARON).id; p.neck.on = true;
    persistLook('select');
    renderDress();
    previewJump();
  }

  // ---------------------------------------------------------------------------
  // Environment select
  // ---------------------------------------------------------------------------
  function drawEnvPreview(canvas, env) {
    const w = 300, h = 142, dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr * w / 1280, 0, 0, dpr * h / 720, 0, 0);
    Envs.drawBackground(ctx, env, 0, 1.4);
  }
  let envCardsLang = null;
  function buildEnvCards() {
    const grid = $('env-grid');
    envCardsLang = I18n.getLang();
    grid.innerHTML = C.ENVS.map(env => {
      const enHtml = env.en ? ` <em>${env.en}</em>` : '';
      return `<button class="env-card" type="button" data-env="${env.id}">
        <canvas class="env-preview" width="300" height="142"></canvas>
        <span class="env-check">✓</span>
        <span class="env-body">
          <span class="env-icon" style="background:${env.uiGrad}">${env.icon}</span>
          <span class="env-text"><b>${env.name}${enHtml}</b><small>${env.tag}</small></span>
        </span>
      </button>`;
    }).join('');
    grid.querySelectorAll('.env-card').forEach((card, i) => drawEnvPreview(card.querySelector('canvas'), C.ENVS[i]));
  }
  function renderEnv() {
    // Cards contain baked-in localized strings: rebuild whenever the language
    // changed since the last build (e.g. language switched on the home screen).
    if (envCardsLang !== I18n.getLang()) buildEnvCards();
    document.querySelectorAll('.env-card').forEach(card => card.classList.toggle('active', card.dataset.env === App.state.selectedEnv));
    updateEnvFooter();
    updateTopbar();
  }
  function updateEnvFooter() {
    const env = currentEnv(), p = App.profile;
    const enHtml = env.en ? ` <span class="env-en">${env.en}</span>` : '';
    $('env-selected-title').innerHTML = `${env.icon} ${env.name}${enHtml}`;
    setText('env-selected-desc', env.desc);
    setText('btn-start-level', t('env.enter', { n: p.clears + 1 }));
  }
  function openEnvSelect() {
    App.state.selectedEnv = App.profile.lastEnv || App.state.selectedEnv || 'grassland';
    Audio.playSfx('click');
    showScreen('env');
  }
  function startRun() {
    const p = App.profile;
    p.lastEnv = App.state.selectedEnv;
    persist();
    Audio.unlock(); Audio.playSfx('click');
    App.state.introPayload = null; App.state.result = null;
    showScreen('game');
    Game.loadLevel({ profile: p, envId: p.lastEnv, clears: p.clears, seed: newSeed(), levelDeaths: 0 });
  }

  // ---------------------------------------------------------------------------
  // Game callbacks
  // ---------------------------------------------------------------------------
  function hideOverlays() {
    ['overlay-intro', 'overlay-pause', 'overlay-dead', 'overlay-complete'].forEach(id => { const el = $(id); if (el) el.classList.add('hidden'); });
    $('game-frame').classList.remove('overlay-open');
  }
  function showOverlay(id) {
    hideOverlays();
    $(id).classList.remove('hidden');
    $('game-frame').classList.add('overlay-open');
  }
  function resetHudCache() {
    App.state.hudCache = {};
    $('hud-chips').innerHTML = '';
    $('game-toast').classList.add('hidden');
  }
  function setHudLevel(p) {
    setText('hud-level-badge', t('hud.level', { n: p.levelNumber }));
    setText('hud-env-name', p.envName);
    setText('hud-tier', `Lv.${p.tier} ${p.tierName}`);
  }
  function fillIntro(p) {
    const env = C.ENVS.find(e => e.id === p.envId) || C.ENVS[0];
    const envLabel = env.en ? env.name + ' ' + env.en : env.name;
    setText('intro-kicker', t('intro.kicker', { n: p.levelNumber, env: envLabel }));
    const titleKey = 'intro.title.' + env.id;
    setText('intro-title', I18n.has(titleKey) ? t(titleKey) : t('intro.title.grassland'));
    setText('intro-desc', env.desc);
    setText('intro-length', `${p.length}m`);
    setText('intro-tier', `Lv.${p.tier} ${p.tierName}`);
  }
  function onGameState(state, payload) {
    if (state === 'intro') {
      App.state.introPayload = payload;
      resetHudCache();
      fillIntro(payload);
      setHudLevel(payload);
      showOverlay('overlay-intro');
      Audio.setMusicMode('game');
    } else if (state === 'playing') {
      hideOverlays();
      Audio.setMusicMode('game');
    } else if (state === 'paused') {
      showOverlay('overlay-pause');
      renderSoundBtn();
    } else if (state === 'dead') {
      App.state.deadPayload = payload;
      fillDead(payload);
      showOverlay('overlay-dead');
    } else if (state === 'complete') {
      if (App.state.result && App.state.result === payload) {
        fillComplete(payload);
      } else {
        handleComplete(payload);
      }
      showOverlay('overlay-complete');
    }
  }
  function onHud(h) {
    const c = App.state.hudCache;
    if (c.coins !== h.coins) { c.coins = h.coins; $('hud-coins').textContent = h.coins; }
    if (c.deaths !== h.deaths) { c.deaths = h.deaths; $('hud-deaths').textContent = h.deaths; }
    const timeStr = U.formatTime(h.time);
    if (c.time !== timeStr) { c.time = timeStr; $('hud-time').textContent = timeStr; }
    const distStr = `${h.distance} / ${h.length}m`;
    if (c.dist !== distStr) { c.dist = distStr; $('hud-dist').textContent = distStr; }
    const dotPct = (h.dot * 100).toFixed(2), markPct = (h.marker * 100).toFixed(2);
    if (c.dot !== dotPct) {
      c.dot = dotPct;
      $('hud-player-dot').style.left = dotPct + '%';
      $('hud-progress-fill').style.width = dotPct + '%';
    }
    if (c.mark !== markPct) { c.mark = markPct; $('hud-flag-marker').style.left = markPct + '%'; }
    let chips = '';
    if (h.flip > 0) chips += `<span class="chip chip-flip">${t('hud.chip.flip', { s: Math.ceil(h.flip) })}</span>`;
    if (h.invert > 0) chips += `<span class="chip chip-invert">${t('hud.chip.invert', { s: Math.ceil(h.invert) })}</span>`;
    if (h.flagNote) chips += `<span class="chip chip-flag">⚑ ${h.flagNote}</span>`;
    if (c.chips !== chips) { c.chips = chips; $('hud-chips').innerHTML = chips; }
  }
  function onGameAction(action) {
    if (action === 'restartRequested') Game.retry({ countDeath: true });
    else if (action === 'retryRequested') Game.retry({ countDeath: false });
  }
  function showToast(toast) {
    const el = $('game-toast');
    el.textContent = toast.text;
    el.className = 'game-toast kind-' + (toast.kind || 'info');
    el.classList.remove('hidden');
    clearTimeout(App.state.toastTimer);
    App.state.toastTimer = setTimeout(() => el.classList.add('hidden'), (toast.duration || 2.6) * 1000);
  }

  // ---------------------------------------------------------------------------
  // Intro / dead / complete
  // ---------------------------------------------------------------------------
  function startFromIntro() {
    Audio.unlock(); Audio.playSfx('click');
    Game.beginPlay();
  }
  function retryFromDead() {
    Audio.playSfx('click');
    Game.retry({ countDeath: false });
  }
  const DEAD_EMOJI = { spike: '🌵', fakeCoin: '🪙', collapse: '🧱', enemyJump: '👾', enemySwarm: '👾', fakeGround: '🕳', fall: '🕳', airBird: '🐦' };
  function fillDead(d) {
    setText('dead-emoji', DEAD_EMOJI[d.cause] || '💥');
    setText('dead-title', d.message);
    setText('dead-tip', d.tip);
    setText('dead-count', d.deaths);
    setText('dead-lost', U.formatNum(d.lostCoins));
  }
  function handleComplete(res) {
    const p = App.profile;
    p.clears += 1;
    p.totalCoins += res.coinsEarned;
    p.bestCoins = Math.max(p.bestCoins || 0, res.coinsEarned);
    p.bestPct = Math.max(p.bestPct || 0, res.rating.pct);
    p.history.push({
      envId: res.envId, length: res.length, coins: res.coinsEarned, deaths: res.deaths,
      pct: res.rating.pct, title: res.rating.title, tier: res.tier, date: Date.now()
    });
    if (p.history.length > 60) p.history = p.history.slice(-60);
    persist();
    App.state.result = res;
    fillComplete(res);
    updateTopbar();
  }
  function fillComplete(res) {
    const r = res.rating;
    const card = $('result-card');
    card.style.setProperty('--ring-color', r.color);
    card.style.setProperty('--rating-color', r.color);
    setText('rating-pct', r.pct + '%');
    setText('rating-emoji', r.emoji);
    setText('rating-title', r.title);
    setText('rating-comment', r.comment);
    const env = C.ENVS.find(e => e.id === res.envId) || C.ENVS[0];
    setText('res-kicker', t('res.kicker', { n: res.levelNumber, env: env.name }));
    setText('res-deaths', res.deaths);
    setText('res-coins', '+' + U.formatNum(res.coinsEarned));
    setText('res-time', U.formatTime(res.time));
    setText('res-length', `${res.length}m`);
    setText('res-tier', `Lv.${res.tier} ${C.TIERS[res.tier].name}`);
    const ring = $('ring-fg');
    const circ = 2 * Math.PI * 58;
    ring.style.strokeDasharray = circ.toFixed(2);
    ring.style.strokeDashoffset = (circ * (1 - r.pct / 100)).toFixed(2);
    const nextTierName = C.TIERS[res.nextTier].name;
    let nextText;
    if (res.length >= 1500) {
      nextText = t('res.nextmax', { n: res.levelNumber + 1, t: res.nextTier, name: nextTierName });
    } else {
      nextText = t('res.next', { n: res.levelNumber + 1, t: res.nextTier, name: nextTierName, l: res.nextLength, clears: res.nextClears });
    }
    setText('res-next', nextText);
  }
  function nextLevel() {
    const p = App.profile, res = App.state.result;
    if (!res) return;
    Audio.playSfx('click');
    const envId = res.envId;
    App.state.result = null;
    Game.loadLevel({ profile: p, envId, clears: p.clears, seed: newSeed(), levelDeaths: 0 });
  }
  function changeEnvAfterResult() {
    if (App.state.result) App.state.selectedEnv = App.state.result.envId;
    App.state.result = null;
    Audio.playSfx('click');
    Game.stop();
    showScreen('env');
  }
  function goHomeFromGame() {
    Audio.playSfx('click');
    Game.stop();
    App.state.result = null;
    showScreen('home');
  }

  // ---------------------------------------------------------------------------
  // Name modal
  // ---------------------------------------------------------------------------
  function nameSuggestionPool() {
    const pool = [];
    for (let i = 0; i < 10; i++) pool.push(t('name.sug.' + i));
    return pool;
  }
  function updateNameCount() {
    const v = $('name-input').value;
    setText('name-count', `${v.length}/12`);
  }
  function renderNameSuggestions() {
    const shuffled = U.shuffle(Math.random, nameSuggestionPool()).slice(0, 4);
    const el = $('name-suggest');
    el.innerHTML = shuffled.map(n => `<button class="suggest-chip" type="button" data-suggest="${U.escapeHtml(n)}">${U.escapeHtml(n)}</button>`).join('');
  }
  function updateNameModalTexts(first) {
    setText('name-modal-title', first ? t('name.welcome', { name: t('doc.title') }) : t('name.rename'));
    setText('name-modal-sub', first ? t('name.sub.first') : t('name.sub.rename'));
    $('name-input').placeholder = t('name.placeholder');
    $('btn-name-cancel').style.display = first ? 'none' : '';
  }
  function openNameModal(first) {
    App.state.modal = 'name';
    App.state.nameFirst = !!first;
    $('modal-name').classList.remove('hidden');
    updateNameModalTexts(first);
    const input = $('name-input');
    input.value = App.profile.name || '';
    renderNameSuggestions();
    updateNameCount();
    setTimeout(() => { try { input.focus(); input.select(); } catch (e) { /* ignore */ } }, 80);
  }
  function closeNameModal() {
    $('modal-name').classList.add('hidden');
    App.state.nameFirst = false;
    if ($('modal-rank').classList.contains('hidden')) App.state.modal = null;
    else { App.state.modal = 'rank'; renderRank(); }
  }
  function saveName() {
    const input = $('name-input'), wrap = $('name-input-wrap');
    let name = input.value.replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!name) {
      wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
      input.focus(); input.placeholder = t('name.placeholder.empty');
      return;
    }
    App.profile.name = name;
    App.profile.nameSet = true;
    persist();
    Audio.playSfx('select');
    closeNameModal();
    updateTopbar();
    if (App.state.screen === 'home') renderHome();
    else if (App.state.screen === 'dress') renderDress();
    else if (App.state.screen === 'env') renderEnv();
  }
  function cancelName() {
    if (App.state.nameFirst) return;
    closeNameModal();
  }

  // ---------------------------------------------------------------------------
  // Ranking modal
  // ---------------------------------------------------------------------------
  async function renderRank() {
    const board = await boardView();
    const tab = App.state.rankTab;
    const list = tab === 'clears' ? board.clears : board.coins;
    document.querySelectorAll('.rank-tab').forEach(b => b.classList.toggle('active', b.dataset.rankTab === tab));
    setText('rank-summary', t('rank.summary', { c: board.playerRankClears, g: board.playerRankCoins, total: board.totalPlayers }));
    const metric = e => tab === 'clears' ? t('rank.metric.clears', { n: e.clears }) : U.formatNum(e.coins);
    const sub = e => tab === 'clears' ? t('rank.sub.clears', { coins: U.formatNum(e.coins) }) : t('rank.sub.coins', { n: e.clears });
    const medal = ['🥇', '🥈', '🥉'];
    const top3 = list.slice(0, 3);
    const order = [top3[1], top3[0], top3[2]].filter(Boolean);
    const youBadge = `<span class="you-badge">${t('rank.you')}</span>`;
    const podiumHtml = `<div class="podium">` + order.map(e => {
      const place = e.rank;
      return `<div class="podium-card place-${place} ${e.isPlayer ? 'is-player' : ''}">
        <div class="podium-medal">${medal[place - 1] || '#' + place}</div>
        <canvas class="podium-avatar" data-animal="${e.animal}" data-player="${e.isPlayer ? '1' : '0'}" data-size="podium"></canvas>
        <div class="podium-name">${U.escapeHtml(e.name)}${e.isPlayer ? youBadge : ''}</div>
        <div class="podium-title">${U.escapeHtml(e.title)}</div>
        <div class="podium-metric">${metric(e)}</div>
        <div class="podium-sub">${sub(e)}</div>
      </div>`;
    }).join('') + `</div>`;
    const rowsHtml = list.slice(3).map(e => `<div class="rank-row ${e.isPlayer ? 'is-player' : ''}">
        <span class="rank-num">#${e.rank}</span>
        <canvas class="rank-avatar" data-animal="${e.animal}" data-player="${e.isPlayer ? '1' : '0'}" data-size="row"></canvas>
        <div class="rank-info"><b>${U.escapeHtml(e.name)}${e.isPlayer ? youBadge : ''}</b><small>${U.escapeHtml(e.title)}</small></div>
        <div class="rank-metric"><b>${metric(e)}</b><small>${sub(e)}</small></div>
      </div>`).join('');
    const body = $('rank-body');
    body.innerHTML = podiumHtml + `<div class="rank-list">${rowsHtml}</div>`;
    const playerLook = Ch.resolveLook(App.profile);
    body.querySelectorAll('canvas').forEach(cv => {
      const isPlayer = cv.dataset.player === '1';
      const look = isPlayer ? playerLook : { animal: cv.dataset.animal, head: { id: 'beret', color: 'red', on: false }, neck: { id: 'scarf', color: 'yellow', on: false } };
      if (cv.dataset.size === 'podium') Ch.renderThumb(cv, look, { w: 64, h: 68, scale: 0.58, shadow: false });
      else Ch.renderThumb(cv, look, { w: 40, h: 42, scale: 0.37, shadow: false });
    });
  }
  function openRank(tab) {
    App.state.rankTab = tab || App.state.rankTab || 'clears';
    App.state.modal = 'rank';
    $('modal-rank').classList.remove('hidden');
    Audio.playSfx('click');
    renderRank();
  }

  // ---------------------------------------------------------------------------
  // Help modal
  // ---------------------------------------------------------------------------
  function buildHelp() {
    const ratingEl = $('help-rating');
    if (ratingEl) {
      ratingEl.innerHTML = C.RATING_TIERS.map((r, i) => {
        const prevMax = i === 0 ? -1 : C.RATING_TIERS[i - 1].maxDeaths;
        const a = prevMax + 1;
        let range;
        if (r.maxDeaths === Infinity) range = t('help.rating.rangemax', { a });
        else if (a === r.maxDeaths) range = t('help.rating.single', { a });
        else range = t('help.rating.range', { a, b: r.maxDeaths });
        return `<div class="rating-row" style="--rr:${r.color};--rrbg:${r.bg}"><span class="rr-emoji">${r.emoji}</span><div class="rr-main"><b>${r.title}</b><small>${range}</small><p>${r.comment}</p></div></div>`;
      }).join('');
    }
  }
  function openHelp() {
    App.state.modal = 'help';
    $('modal-help').classList.remove('hidden');
    Audio.playSfx('click');
  }

  // ---------------------------------------------------------------------------
  // Language modal
  // ---------------------------------------------------------------------------
  function renderLangGrid() {
    const grid = $('lang-grid');
    if (!grid) return;
    const cur = I18n.getLang();
    grid.innerHTML = I18n.LANGS.map(l => `<button class="lang-card-btn ${l.id === cur ? 'active' : ''}" type="button" data-lang="${l.id}">
        <span class="lang-code">${l.short}</span>
        <span class="lang-name">${l.label}</span>
        <span class="lang-tick">✓</span>
      </button>`).join('');
  }
  function openLangModal(first) {
    App.state.modal = 'lang';
    App.state.langFirst = !!first;
    const el = $('modal-lang');
    el.classList.remove('hidden');
    el.classList.toggle('lang-first', App.state.langFirst);
    // First launch shows the options only — no explanatory line above them.
    setText('lang-sub', App.state.langFirst ? '' : t('lang.sub'));
    renderLangGrid();
    Audio.playSfx('click');
  }
  function setLanguage(id) {
    if (!I18n.setLang(id)) return;
    App.profile.lang = I18n.getLang();
    const wasFirst = !!App.state.langFirst;
    if (wasFirst) App.profile.langSet = true;
    persist();
    App.state.langFirst = false;
    $('modal-lang').classList.remove('lang-first');
    applyLanguageUI();
    Audio.playSfx('select');
    // First launch: language choice precedes the name prompt.
    if (wasFirst && !App.profile.nameSet) {
      App.state.modal = null;
      $('modal-lang').classList.add('hidden');
      setTimeout(() => openNameModal(true), 260);
    }
  }
  function applyLanguageUI() {
    applyStaticI18n();
    renderLangGrid();
    buildHelp();
    updateTopbar();
    renderSoundBtn();
    if (App.state.modal === 'rank') renderRank();
    if (App.state.modal === 'name') updateNameModalTexts(App.state.nameFirst);
    if (App.state.screen === 'home') renderHome();
    else if (App.state.screen === 'dress') renderDress();
    else if (App.state.screen === 'env') { buildEnvCards(); renderEnv(); }
    else if (App.state.screen === 'game') {
      const st = Game.getState();
      const lvl = Game.getLevel();
      const g = Game._G;
      if (lvl && g && g.env) {
        setHudLevel({ levelNumber: g.clears + 1, envName: g.env.name, tier: lvl.tier, tierName: lvl.tierName });
        App.state.hudCache.chips = null;
        if (st !== 'complete') Game.refreshLanguage();
        else if (App.state.result) {
          const r = App.state.result;
          r.rating = C.ratingForDeaths(r.deaths);
          r.envName = g.env.name;
          r.tierName = C.TIERS[r.tier].name;
          r.nextTierName = C.TIERS[r.nextTier].name;
          fillComplete(r);
        }
      }
    }
  }
  function closeModal() {
    if (App.state.langFirst) return;
    if (App.state.modal === 'name' && App.state.nameFirst) return;
    ['modal-rank', 'modal-help', 'modal-name', 'modal-lang'].forEach(id => { const el = $(id); if (el) el.classList.add('hidden'); });
    App.state.modal = null;
    App.state.nameFirst = false;
  }

  // ---------------------------------------------------------------------------
  // UI animation loop (previews)
  // ---------------------------------------------------------------------------
  function uiLoop(ts) {
    global.requestAnimationFrame(uiLoop);
    const time = ts / 1000;
    const dt = Math.min(0.06, time - (App.state.lastUiT || time));
    App.state.lastUiT = time;
    if (App.state.previewJumpT > 0) App.state.previewJumpT = Math.max(0, App.state.previewJumpT - dt);
    const look = Ch.resolveLook(App.profile);
    if (App.state.screen === 'home') {
      const cv = $('home-stage');
      if (cv) Ch.renderStage(cv, look, time, { w: 380, h: 380, jumpT: App.state.previewJumpT });
      if (time - App.state.tipT > 4.4) rotateTip(time);
    } else if (App.state.screen === 'dress') {
      const cv = $('dress-stage');
      if (cv) Ch.renderStage(cv, look, time, { w: 380, h: 380, jumpT: App.state.previewJumpT });
    }
  }

  // ---------------------------------------------------------------------------
  // Event binding
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // audio unlock (must run early)
    const unlock = () => {
      Audio.unlock();
      if (!App.state.audioStarted) {
        App.state.audioStarted = true;
        Audio.startMusic();
        Audio.setMusicMode(App.state.screen === 'game' ? 'game' : 'menu');
      }
    };
    global.addEventListener('pointerdown', unlock);
    global.addEventListener('keydown', unlock);

    // home
    $('btn-play').addEventListener('click', openEnvSelect);
    $('btn-dress').addEventListener('click', () => { Audio.playSfx('click'); showScreen('dress'); });
    $('btn-dress-2').addEventListener('click', () => { Audio.playSfx('click'); showScreen('dress'); });
    $('btn-rank').addEventListener('click', () => openRank('clears'));
    $('btn-help').addEventListener('click', openHelp);
    $('home-stage').addEventListener('click', previewJump);
    document.querySelectorAll('.js-open-name').forEach(b => b.addEventListener('click', () => openNameModal(false)));
    document.querySelectorAll('.js-sound-btn').forEach(b => b.addEventListener('click', toggleSound));
    document.querySelectorAll('.js-lang-btn').forEach(b => b.addEventListener('click', openLangModal));
    document.querySelectorAll('[data-go-home]').forEach(b => b.addEventListener('click', () => { Audio.playSfx('click'); showScreen('home'); }));

    // dress
    $('animal-grid').addEventListener('click', e => {
      const b = e.target.closest('[data-animal]'); if (!b) return;
      if (App.profile.animal === b.dataset.animal) return;
      App.profile.animal = b.dataset.animal;
      persistLook('select'); renderDress(); previewJump();
    });
    $('head-grid').addEventListener('click', e => {
      const b = e.target.closest('[data-head]'); if (!b) return;
      if (App.profile.head.id === b.dataset.head && App.profile.head.on) return;
      App.profile.head.id = b.dataset.head; App.profile.head.on = true;
      persistLook('select'); renderDress(); previewJump();
    });
    $('neck-grid').addEventListener('click', e => {
      const b = e.target.closest('[data-neck]'); if (!b) return;
      if (App.profile.neck.id === b.dataset.neck && App.profile.neck.on) return;
      App.profile.neck.id = b.dataset.neck; App.profile.neck.on = true;
      persistLook('select'); renderDress(); previewJump();
    });
    ['head-colors', 'neck-colors'].forEach(id => {
      $(id).addEventListener('click', e => {
        const b = e.target.closest('[data-color]'); if (!b) return;
        const cat = b.dataset.cat, obj = cat === 'head' ? App.profile.head : App.profile.neck;
        if (obj.color === b.dataset.color) return;
        obj.color = b.dataset.color;
        persistLook('select'); renderDress(); previewJump();
      });
    });
    $('head-on').addEventListener('change', e => { App.profile.head.on = e.target.checked; persistLook('click'); renderDress(); });
    $('neck-on').addEventListener('change', e => { App.profile.neck.on = e.target.checked; persistLook('click'); renderDress(); });
    $('btn-preview-jump').addEventListener('click', () => { Audio.playSfx('jump'); previewJump(); });
    $('dress-stage').addEventListener('click', previewJump);
    $('btn-random-look').addEventListener('click', randomLook);
    $('btn-dress-done').addEventListener('click', () => { persist(); Audio.playSfx('click'); showScreen('home'); });
    $('btn-dress-play').addEventListener('click', () => { persist(); Audio.playSfx('click'); openEnvSelect(); });

    // env
    $('env-grid').addEventListener('click', e => {
      const card = e.target.closest('[data-env]'); if (!card) return;
      if (App.state.selectedEnv === card.dataset.env) return;
      App.state.selectedEnv = card.dataset.env;
      Audio.playSfx('select');
      renderEnv();
    });
    $('env-grid').addEventListener('dblclick', e => {
      const card = e.target.closest('[data-env]'); if (!card) return;
      App.state.selectedEnv = card.dataset.env;
      startRun();
    });
    $('btn-start-level').addEventListener('click', startRun);

    // game overlays
    $('hud-pause').addEventListener('click', () => { Audio.playSfx('click'); Game.pause(); });
    $('btn-intro-start').addEventListener('click', startFromIntro);
    $('btn-intro-back').addEventListener('click', () => { Audio.playSfx('click'); Game.stop(); showScreen('env'); });
    $('btn-pause-resume').addEventListener('click', () => { Audio.playSfx('click'); Game.resume(); });
    $('btn-pause-retry').addEventListener('click', () => { Audio.playSfx('click'); Game.retry({ countDeath: true }); });
    $('btn-pause-sound').addEventListener('click', toggleSound);
    $('btn-pause-lang').addEventListener('click', openLangModal);
    $('btn-pause-home').addEventListener('click', goHomeFromGame);
    $('btn-dead-retry').addEventListener('click', retryFromDead);
    $('btn-dead-home').addEventListener('click', goHomeFromGame);
    $('btn-next-level').addEventListener('click', nextLevel);
    $('btn-change-env').addEventListener('click', changeEnvAfterResult);
    $('btn-result-home').addEventListener('click', goHomeFromGame);

    // touch controls — circular direction pad (drag up / down / left / right)
    const pad = $('touch-pad'), knob = $('pad-knob');
    if (pad && knob) {
      let padPointer = null;
      const held = { left: false, right: false, jump: false, down: false };
      const setPadKey = (name, down) => {
        if (held[name] === down) return;
        held[name] = down;
        Game.setVirtualKey(name, down);
      };
      const clearPad = () => {
        setPadKey('left', false); setPadKey('right', false); setPadKey('jump', false); setPadKey('down', false);
        pad.classList.remove('active');
        knob.style.transform = 'translate(0px, 0px)';
      };
      const movePad = e => {
        const r = pad.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const maxR = r.width * 0.34;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        const dead = r.width * 0.12;
        setPadKey('left', dx < -dead);
        setPadKey('right', dx > dead);
        // Up doubles as jump; down is a visual direction with no gameplay key.
        setPadKey('jump', dy < -dead);
        setPadKey('down', dy > dead);
      };
      pad.addEventListener('pointerdown', e => {
        if (padPointer !== null) return;
        e.preventDefault();
        padPointer = e.pointerId;
        pad.classList.add('active');
        try { pad.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        movePad(e);
      });
      pad.addEventListener('pointermove', e => { if (e.pointerId === padPointer) { e.preventDefault(); movePad(e); } });
      const endPad = e => { if (e.pointerId !== padPointer) return; padPointer = null; clearPad(); };
      pad.addEventListener('pointerup', endPad);
      pad.addEventListener('pointercancel', endPad);
      pad.addEventListener('lostpointercapture', endPad);
      global.addEventListener('blur', () => { if (padPointer !== null) { padPointer = null; clearPad(); } });
    }

    document.querySelectorAll('[data-touch]').forEach(btn => {
      const key = btn.dataset.touch;
      const down = e => { e.preventDefault(); btn.classList.add('pressed'); Game.setVirtualKey(key, true); };
      const up = e => { e.preventDefault(); btn.classList.remove('pressed'); Game.setVirtualKey(key, false); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });

    // name modal
    $('btn-name-save').addEventListener('click', saveName);
    $('btn-name-cancel').addEventListener('click', cancelName);
    $('name-input').addEventListener('input', () => { updateNameCount(); $('name-input-wrap').classList.remove('shake'); });
    $('name-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveName(); } });
    $('name-suggest').addEventListener('click', e => {
      const b = e.target.closest('[data-suggest]'); if (!b) return;
      const input = $('name-input');
      input.value = b.dataset.suggest.slice(0, 12); updateNameCount(); input.focus();
      Audio.playSfx('click');
    });
    $('modal-name').addEventListener('click', e => { if (e.target.id === 'modal-name') cancelName(); });

    // rank / help / lang modals
    $('modal-rank').addEventListener('click', e => { if (e.target.id === 'modal-rank') closeModal(); });
    $('modal-help').addEventListener('click', e => { if (e.target.id === 'modal-help') closeModal(); });
    $('modal-lang').addEventListener('click', e => { if (e.target.id === 'modal-lang') closeModal(); });
    document.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', closeModal));
    $('btn-rank-rename').addEventListener('click', () => { Audio.playSfx('click'); openNameModal(false); });
    document.querySelectorAll('.rank-tab').forEach(b => b.addEventListener('click', () => {
      App.state.rankTab = b.dataset.rankTab; Audio.playSfx('click'); renderRank();
    }));
    $('lang-grid').addEventListener('click', e => {
      const b = e.target.closest('[data-lang]'); if (!b) return;
      // On the first run the language modal cannot be dismissed: picking the
      // already-highlighted language still has to complete the first-run step.
      if (b.dataset.lang === I18n.getLang() && App.state.langFirst) {
        setLanguage(b.dataset.lang);
        return;
      }
      setLanguage(b.dataset.lang);
      closeModal();
    });

    // overlay keyboard shortcuts (gameplay keys are handled inside Game)
    global.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (App.state.modal === 'name') { return; }
      if (App.state.modal) { if (e.code === 'Escape') { e.preventDefault(); closeModal(); } return; }
      if (App.state.screen !== 'game') return;
      const gs = Game.getState();
      if (e.code === 'Space' || e.code === 'Enter') {
        if (gs === 'intro') { e.preventDefault(); startFromIntro(); }
        else if (gs === 'dead') { e.preventDefault(); retryFromDead(); }
        else if (gs === 'complete') { e.preventDefault(); nextLevel(); }
      }
    });

    // pause automatically if the tab goes hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && App.state.screen === 'game' && Game.getState() === 'playing') Game.pause();
    });
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  function init() {
    App.profile = Storage.loadProfile();
    detectDevice();
    I18n.setLang(App.profile.lang);
    App.state.selectedEnv = App.profile.lastEnv || 'grassland';
    Audio.setEnabled(App.profile.soundOn);
    applyStaticI18n();
    buildEnvCards();
    buildHelp();
    renderLangGrid();
    Game.init($('game-canvas'), {
      onState: onGameState,
      onHud: onHud,
      onAction: onGameAction,
      onDirty: () => persist(),
      onToast: showToast
    });
    bindEvents();
    renderSoundBtn();
    updateTopbar();
    showScreen('home');
    // Connect the global leaderboard in the background; UI falls back to the
    // built-in board until (and unless) the connection succeeds.
    if (DTA.Cloud) DTA.Cloud.init().then(ok => {
      if (!ok) return;
      DTA.Cloud.submit(App.profile, true);
      if (App.state.screen === 'home') renderHome();
      if (App.state.modal === 'rank') renderRank();
    });
    if (!App.profile.langSet) {
      setTimeout(() => openLangModal(true), 360);
    } else if (!App.profile.nameSet) {
      setTimeout(() => openNameModal(true), 480);
    }
    global.requestAnimationFrame(uiLoop);
  }

  App._state = App.state;
  DTA.App = App;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
