/* Startmeny (oppgavetyper + highscore), våpenvalg og sluttskjerm. Ren DOM – ingen 3D her. */
(function (root) {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };
  let selected = Store.getTypes(MathGen.TYPE_IDS);
  let hooks = { onWeapon: function () {} };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function typeName(id) {
    for (let i = 0; i < MathGen.TYPES.length; i++) if (MathGen.TYPES[i].id === id) return MathGen.TYPES[i].name;
    return id;
  }

  /* ---------------- Oppgavetyper ---------------- */
  function renderTypes() {
    const grid = $('typeGrid');
    grid.innerHTML = '';
    MathGen.TYPES.forEach(function (t) {
      const on = selected.indexOf(t.id) !== -1;
      const hs = Store.getHigh(t.id);
      const w = Weapons.forType(t.id);
      const owned = !!(w && Store.owns(w.id));
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tcard' + (on ? ' on' : '');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML =
        '<span class="tcheck">✔</span>' +
        '<span class="ticon">' + t.icon + '</span>' +
        '<span class="tname">' + esc(t.name) + '</span>' +
        '<span class="thigh">🏆 ' + (hs === null ? '–' : hs) + '</span>' +
        '<span class="tweapon' + (owned ? ' got' : '') + '">' + (owned ? '' : '🔒') + (w ? w.icon : '') + '</span>';
      b.addEventListener('click', function () { toggleType(t.id); });
      grid.appendChild(b);
    });
  }
  function toggleType(id) {
    const i = selected.indexOf(id);
    if (i >= 0) { if (selected.length > 1) selected.splice(i, 1); }
    else selected.push(id);
    selected = MathGen.TYPE_IDS.filter(function (x) { return selected.indexOf(x) !== -1; });
    Store.setTypes(selected);
    renderTypes();
  }

  /* ---------------- Våpenvalg ---------------- */
  function renderWeapons() {
    const grid = $('weaponGrid');
    grid.innerHTML = '';
    const current = Store.getWeapon();
    Weapons.list.forEach(function (w) {
      const owned = Store.owns(w.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wcard' + (owned ? ' owned' : ' locked') + (owned && w.id === current ? ' selected' : '');
      let info;
      if (!w.type) info = w.desc;
      else if (owned) info = w.desc;
      else info = 'Låses opp: klar alle ' + MathGen.PER_TYPE + ' «' + typeName(w.type) + '»-oppgavene uten feil og innen tidsgrensen!';
      b.innerHTML =
        '<span class="wicon" style="--wc:' + w.color + '">' + w.icon + '</span>' +
        '<span class="wname">' + esc(w.name) + '</span>' +
        '<span class="winfo">' + esc(info) + '</span>' +
        '<span class="wstate">' + (owned ? (w.id === current ? '✔ Valgt' : 'Velg') : '🔒 Låst') + '</span>';
      if (owned) {
        b.addEventListener('click', function () {
          Store.setWeapon(w.id);
          hooks.onWeapon(w.id);
          renderWeapons();
          refresh();
        });
      } else {
        b.disabled = true;
      }
      grid.appendChild(b);
    });
  }
  function openWeapons() { renderWeapons(); $('weapons').classList.remove('hidden'); }
  function closeWeapons() { $('weapons').classList.add('hidden'); }

  function refresh() {
    renderTypes();
    const w = Weapons.byId(Store.getWeapon());
    $('weaponsBtnName').textContent = w.name;
  }

  /* ---------------- Sluttskjerm ---------------- */
  // summary: { total, avg, time, mistakes, rows: [{type, score, newHigh, prize: {state, reasons}, weapon}], newWeapons: [w] }
  function renderFinish(s) {
    const stars = s.avg >= 75 ? 3 : (s.avg >= 45 ? 2 : (s.avg >= 15 ? 1 : 0));
    $('stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    $('finishTotal').innerHTML =
      '<div class="ftotal"><b>' + s.total + '</b> poeng</div>' +
      '<div class="fsub">⏱ ' + s.time + ' &nbsp;·&nbsp; ❌ ' + s.mistakes + ' feil</div>';
    let html = '';
    s.rows.forEach(function (r) {
      const t = MathGen.TYPES.filter(function (x) { return x.id === r.type; })[0];
      let prize;
      if (r.prize.state === 'new') prize = '<span class="fprize good">🎁 Nytt våpen: ' + r.weapon.icon + ' ' + esc(r.weapon.name) + '!</span>';
      else if (r.prize.state === 'owned') prize = '<span class="fprize ok">✅ Perfekt – du har allerede ' + r.weapon.icon + '</span>';
      else prize = '<span class="fprize bad">' + r.weapon.icon + ' ' + esc(r.prize.reasons.join(', ')) + '</span>';
      html += '<div class="frow"><span class="fname">' + t.icon + ' ' + esc(t.name) + '</span>' +
        '<span class="fscore">' + r.score + ' <small>/ ' + (MathGen.PER_TYPE * 100) + '</small></span>' +
        (r.newHigh ? '<span class="fnew">🏆 Ny rekord!</span>' : '<span class="fnew"></span>') + prize + '</div>';
    });
    $('finishRows').innerHTML = html;
    let prizeHtml = '';
    if (s.newWeapons.length === 1) {
      const w = s.newWeapons[0];
      prizeHtml = '<div class="prize-card"><span class="prize-icon">' + w.icon + '</span><div><b>Du låste opp ' + esc(w.name) + '!</b><br>' + esc(w.desc) + ' (valgt nå)</div></div>';
    } else if (s.newWeapons.length > 1) {
      const last = s.newWeapons[s.newWeapons.length - 1];
      prizeHtml = '<div class="prize-card"><span class="prize-icon">' + s.newWeapons.map(function (w) { return w.icon; }).join(' ') + '</span>' +
        '<div><b>Wow! ' + s.newWeapons.length + ' nye våpen!</b><br>Valgt nå: ' + last.icon + ' ' + esc(last.name) + '</div></div>';
    }
    $('prizeBox').innerHTML = prizeHtml;
  }

  function init(h) {
    hooks = Object.assign(hooks, h || {});
    $('weaponsBtn').addEventListener('click', openWeapons);
    $('weaponsClose').addEventListener('click', function (e) { e.stopPropagation(); closeWeapons(); });
    $('weapons').addEventListener('click', function (e) { e.stopPropagation(); });
    refresh();
  }

  root.Menu = {
    init: init, refresh: refresh, openWeapons: openWeapons, closeWeapons: closeWeapons,
    renderFinish: renderFinish,
    selectedTypes: function () { return selected.slice(); }
  };
})(window);
