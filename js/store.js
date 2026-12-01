/* Lagring i nettleseren: våpen, valgt våpen, highscore, valgte oppgavetyper, statistikk og lydvalg.
 * Lagres i localStorage og som reserve i en informasjonskapsel (cookie). Den nyeste kopien vinner ved oppstart.
 * Lagrer med en gang noe endrer seg, og en gang til når siden lukkes eller skjules. */
(function (root) {
  'use strict';
  const KEY = 'leo-mattesauene-v2';

  const data = {
    owned: ['ball'], weapon: 'ball', high: {}, types: null,
    stats: { blocks: 0, score: 0, goatWins: 0, goatPlayed: 0 },
    muted: false, savedAt: 0
  };
  let canSave = false;

  /* ---------------- Lesing og skriving ---------------- */
  function readCookie() {
    try {
      const m = document.cookie.match(new RegExp('(?:^|; )' + KEY + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : null;
    } catch (e) { return null; }
  }
  function readLocal() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function parse(raw) {
    if (!raw) return null;
    try { const d = JSON.parse(raw); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
  }

  function apply(d) {
    if (Array.isArray(d.owned)) data.owned = d.owned.filter(function (x) { return typeof x === 'string'; });
    if (typeof d.weapon === 'string') data.weapon = d.weapon;
    if (d.high && typeof d.high === 'object') data.high = d.high;
    if (Array.isArray(d.types)) data.types = d.types;
    if (d.stats && typeof d.stats === 'object') Object.keys(data.stats).forEach(function (k) { if (typeof d.stats[k] === 'number') data.stats[k] = d.stats[k]; });
    if (typeof d.muted === 'boolean') data.muted = d.muted;
    if (typeof d.savedAt === 'number') data.savedAt = d.savedAt;
  }

  function load() {
    const a = parse(readLocal()), b = parse(readCookie());
    // Bruk den nyeste kopien (hvis den ene er slettet eller eldre)
    const best = a && b ? ((b.savedAt || 0) > (a.savedAt || 0) ? b : a) : (a || b);
    if (best) apply(best);
    if (data.owned.indexOf('ball') === -1) data.owned.unshift('ball');
    if (data.owned.indexOf(data.weapon) === -1) data.weapon = 'ball';
  }

  function save() {
    data.savedAt = Date.now();
    const str = JSON.stringify(data);
    let ok = false;
    try { localStorage.setItem(KEY, str); ok = localStorage.getItem(KEY) === str; } catch (e) { /* blokkert */ }
    try {
      document.cookie = KEY + '=' + encodeURIComponent(str) + '; max-age=31536000; path=/; SameSite=Lax';
      if (!ok) ok = readCookie() === str;
    } catch (e) { /* ingen cookies */ }
    canSave = ok;
  }

  load();
  // Sjekk om lagring virker i denne nettleseren (f.eks. ikke i privat modus)
  save();

  // Be nettleseren om å ikke slette dataene når plassen blir knapp
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignorer */ }
  // Lagre en gang til når siden lukkes eller skjules
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  /* ---------------- Åpent grensesnitt ---------------- */
  root.Store = {
    owns: function (id) { return data.owned.indexOf(id) !== -1; },
    unlock: function (id) { if (!this.owns(id)) { data.owned.push(id); save(); return true; } return false; },
    getWeapon: function () { return data.weapon; },
    setWeapon: function (id) { if (this.owns(id) && data.weapon !== id) { data.weapon = id; save(); } },
    ownedList: function () { return data.owned.slice(); },
    getHigh: function (type) { return typeof data.high[type] === 'number' ? data.high[type] : null; },
    // Returnerer true hvis det er ny rekord
    setHigh: function (type, score) {
      const old = this.getHigh(type);
      if (old === null || score > old) { data.high[type] = score; save(); return true; }
      return false;
    },
    getTypes: function (allIds) {
      const t = (data.types || allIds).filter(function (x) { return allIds.indexOf(x) !== -1; });
      return t.length ? t : allIds.slice();
    },
    setTypes: function (types) { data.types = types.slice(); save(); },
    // Statistikk (antall blokker spilt, poeng totalt, bukkekamper)
    stat: function (name) { return data.stats[name] || 0; },
    addStat: function (name, n) { data.stats[name] = (data.stats[name] || 0) + (n || 1); save(); },
    isMuted: function () { return !!data.muted; },
    setMuted: function (m) { if (data.muted !== !!m) { data.muted = !!m; save(); } },
    canSave: function () { return canSave; },
    reset: function () {
      data.owned = ['ball']; data.weapon = 'ball'; data.high = {}; data.types = null; data.muted = false;
      data.stats = { blocks: 0, score: 0, goatWins: 0, goatPlayed: 0 };
      try { localStorage.removeItem(KEY); } catch (e) { /* ignorer */ }
      try { document.cookie = KEY + '=; max-age=0; path=/'; } catch (e) { /* ignorer */ }
    }
  };
})(window);
