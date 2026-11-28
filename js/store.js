/* Lagring i nettleseren (localStorage): highscore per oppgavetype, våpen og valgte oppgavetyper. */
(function (root) {
  'use strict';
  const KEY = 'leo-mattesauene-v2';
  const data = { owned: ['ball'], weapon: 'ball', high: {}, types: null };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.owned)) data.owned = d.owned;
      if (typeof d.weapon === 'string') data.weapon = d.weapon;
      if (d.high && typeof d.high === 'object') data.high = d.high;
      if (Array.isArray(d.types)) data.types = d.types;
    } catch (e) { /* ingen lagring tilgjengelig – fortsett uten */ }
    if (data.owned.indexOf('ball') === -1) data.owned.unshift('ball');
    if (data.owned.indexOf(data.weapon) === -1) data.weapon = 'ball';
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignorer */ }
  }
  load();

  root.Store = {
    owns: function (id) { return data.owned.indexOf(id) !== -1; },
    unlock: function (id) { if (!this.owns(id)) { data.owned.push(id); save(); return true; } return false; },
    getWeapon: function () { return data.weapon; },
    setWeapon: function (id) { if (this.owns(id)) { data.weapon = id; save(); } },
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
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignorer */ } }
  };
})(window);
