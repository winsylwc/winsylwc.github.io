/* Don't Trust Anything! — tiny i18n runtime (11 languages) */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});

  const LANGS = [
    { id: 'zh-CN', label: '简体中文', short: '简中' },
    { id: 'zh-TW', label: '繁體中文', short: '繁中' },
    { id: 'en-US', label: 'English (US)', short: 'EN-US' },
    { id: 'en-GB', label: 'English (UK)', short: 'EN-GB' },
    { id: 'ja', label: '日本語', short: '日本語' },
    { id: 'ko', label: '한국어', short: '한국어' },
    { id: 'fr', label: 'Français', short: 'FR' },
    { id: 'es', label: 'Español', short: 'ES' },
    { id: 'it', label: 'Italiano', short: 'IT' },
    { id: 'th', label: 'ไทย', short: 'TH' },
    { id: 'de', label: 'Deutsch', short: 'DE' }
  ];
  const BASE = 'zh-CN';
  const dicts = {};
  let current = BASE;

  function register(id, dict) {
    if (!dict) return;
    dicts[id] = dict;
  }
  function raw(id) { return dicts[id] || null; }
  function isLang(id) { return LANGS.some(l => l.id === id); }
  function langInfo(id) { return LANGS.find(l => l.id === id) || LANGS[0]; }
  function normalize(id) {
    if (!id) return null;
    const s = String(id).replace('_', '-');
    if (isLang(s)) return s;
    const low = s.toLowerCase();
    if (low.startsWith('zh')) {
      if (/(tw|hk|mo|hant|traditional)/.test(low)) return 'zh-TW';
      return 'zh-CN';
    }
    if (low.startsWith('en')) {
      if (/(gb|uk|au|nz|ie|britain|england)/.test(low)) return 'en-GB';
      return 'en-US';
    }
    if (low.startsWith('ja')) return 'ja';
    if (low.startsWith('ko')) return 'ko';
    if (low.startsWith('fr')) return 'fr';
    if (low.startsWith('es')) return 'es';
    if (low.startsWith('it')) return 'it';
    if (low.startsWith('th')) return 'th';
    if (low.startsWith('de')) return 'de';
    return null;
  }
  function pickLang(tag) {
    let list = [];
    if (tag) list = [tag];
    else if (typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages) && navigator.languages.length) list = navigator.languages.slice();
      if (navigator.language) list.push(navigator.language);
    }
    for (const t of list) {
      const n = normalize(t);
      if (n) return n;
    }
    return BASE;
  }
  function lookup(id, key) {
    const d = dicts[id];
    if (d && Object.prototype.hasOwnProperty.call(d, key)) return d[key];
    return undefined;
  }
  function t(key, params, fallback) {
    let s = lookup(current, key);
    if (s === undefined) s = lookup(BASE, key);
    if (s === undefined) s = lookup('en-US', key);
    if (s === undefined) s = fallback !== undefined ? fallback : key;
    if (params) {
      s = String(s).replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined && params[k] !== null ? String(params[k]) : m));
    }
    return s;
  }
  function has(key) {
    return lookup(current, key) !== undefined || lookup(BASE, key) !== undefined;
  }
  function setLang(id) {
    const n = normalize(id);
    if (!n) return false;
    current = n;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = n;
      document.documentElement.setAttribute('data-lang', n);
    }
    return true;
  }
  function getLang() { return current; }
  function isEnglish() { return current.indexOf('en') === 0; }

  DTA.I18n = { LANGS, register, raw, t, has, setLang, getLang, pickLang, isLang, langInfo, normalize, isEnglish };
})(typeof window !== 'undefined' ? window : globalThis);
