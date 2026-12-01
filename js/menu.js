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
      else if (w.type === 'goat') info = 'Låses opp: vinn Bukkekampen uten en eneste feil og med snitt under 3 sekunder!';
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
    // Fremgang: våpen og poeng totalt (og en advarsel hvis nettleseren ikke kan lagre)
    const pl = $('progressLine');
    if (pl) {
      const owned = Weapons.list.filter(function (x) { return Store.owns(x.id); }).length;
      if (!Store.canSave()) pl.textContent = '⚠ Denne nettleseren kan ikke lagre fremgangen din (privat modus?)';
      else if (Store.stat('blocks') > 0 || owned > 1) pl.textContent = '🔫 ' + owned + '/' + Weapons.list.length + ' våpen  ·  ⭐ ' + Store.stat('score').toLocaleString('nb-NO') + ' poeng totalt  ·  💾 lagret';
      else pl.textContent = '';
    }
  }

  /* ---------------- Resultatskjerm ---------------- */
  const LEVELS = [
    { max: 0.2, label: 'Elendig', emoji: '😖' },
    { max: 0.4, label: 'Svak', emoji: '😕' },
    { max: 0.6, label: 'Ok', emoji: '🙂' },
    { max: 0.8, label: 'Bra', emoji: '😀' },
    { max: 0.95, label: 'Kjempebra', emoji: '🤩' },
    { max: 1.01, label: 'Perfekt!', emoji: '🏆' }
  ];
  function levelFor(f) {
    for (let i = 0; i < LEVELS.length; i++) if (f < LEVELS[i].max) return LEVELS[i];
    return LEVELS[LEVELS.length - 1];
  }
  function typeObj(id) { return MathGen.TYPES.filter(function (x) { return x.id === id; })[0]; }
  function barColor(f) {
    // rød → oransje → gul → grønn
    const stops = [[0, [229, 57, 53]], [0.3, [255, 138, 60]], [0.55, [255, 210, 63]], [0.8, [143, 220, 74]], [1, [37, 164, 49]]];
    for (let i = 1; i < stops.length; i++) {
      if (f <= stops[i][0]) {
        const a = stops[i - 1], b = stops[i], k = (f - a[0]) / (b[0] - a[0]);
        return 'rgb(' + [0, 1, 2].map(function (j) { return Math.round(a[1][j] + (b[1][j] - a[1][j]) * k); }).join(',') + ')';
      }
    }
    return 'rgb(37,164,49)';
  }

  let barAnim = 0, barTimer = 0;
  function animateBar(finalScore, max) {
    const pin = $('sbPin'), num = $('sbNum'), emo = $('sbEmoji');
    const pct = Math.max(0, Math.min(1, finalScore / max));
    cancelAnimationFrame(barAnim);
    pin.style.left = '0%'; num.textContent = '0'; emo.textContent = LEVELS[0].emoji;
    $('blockVerdict').textContent = '';
    const dur = 1500, t0 = performance.now();
    // Sikkerhetsnett: ender alltid i riktig sluttstilling, selv om animasjonen stopper (f.eks. fanen i bakgrunnen)
    function settle() {
      cancelAnimationFrame(barAnim);
      const lv = levelFor(pct);
      pin.style.left = (pct * 100) + '%';
      num.textContent = String(finalScore);
      emo.textContent = lv.emoji;
      $('blockVerdict').textContent = lv.emoji + ' ' + lv.label;
    }
    clearTimeout(barTimer);
    barTimer = setTimeout(settle, dur + 400);
    function tick(now) {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);                       // ease-out
      const f = pct * e;
      pin.style.left = (f * 100) + '%';
      num.textContent = String(Math.round(finalScore * e));
      emo.textContent = levelFor(f).emoji;
      if (k < 1) barAnim = requestAnimationFrame(tick);
      else {
        const lv = levelFor(pct);
        $('blockVerdict').textContent = lv.emoji + ' ' + lv.label;
        num.textContent = String(finalScore);
      }
    }
    barAnim = requestAnimationFrame(tick);
  }

  // s = { mode: 'block'|'final', info: {type, score, correct, mistakes, slow, time, newHigh, prize, weapon}, summaries: [info], total, mistakes, nextType }
  function renderResult(s) {
    const info = s.info, t = typeObj(info.type), max = MathGen.PER_TYPE * 100;
    $('blockTitle').textContent = t.icon + ' ' + t.name + ' – ferdig!';
    const avg = info.time / MathGen.PER_TYPE;
    let chips;
    if (info.chips) {
      chips = info.chips.map(function (c) { return '<span class="chip">' + c + '</span>'; }).join('');
    } else {
      chips =
        '<span class="chip">✔ ' + info.correct + ' av ' + MathGen.PER_TYPE + ' riktig første gang</span>' +
        '<span class="chip">⏱ ' + Math.round(info.time) + ' s (snitt ' + avg.toFixed(1) + ' s)</span>' +
        '<span class="chip">⭐ ' + info.score + ' / ' + max + ' poeng</span>';
    }
    $('blockStats').innerHTML = chips + (info.newHigh ? '<span class="chip rec">🏆 Ny rekord!</span>' : '');
    // Premie
    let prize = '';
    const w = info.weapon;
    if (info.prize.state === 'new') {
      prize = '<div class="prize-card"><span class="prize-icon">' + w.icon + '</span><div><b>🎁 Du låste opp ' + esc(w.name) + '!</b><br>' + esc(w.desc) + ' (valgt nå)</div></div>';
    } else if (info.prize.state === 'owned') {
      prize = '<div class="fprize ok">✅ Perfekt – du har allerede ' + w.icon + ' ' + esc(w.name) + '</div>';
    } else {
      prize = '<div class="fprize bad">' + w.icon + ' Ingen ' + esc(w.name) + ' denne gangen: ' + esc(info.prize.reasons.join(', ')) + '. Alt må være riktig og raskt!</div>';
    }
    $('prizeBox').innerHTML = prize;
    // Oppsummering av hele runden (bare på slutten, og bare hvis flere typer)
    let sum = '';
    if (s.mode === 'final' && s.summaries.length > 1) {
      sum = '<h3>Hele runden</h3>';
      s.summaries.forEach(function (x) {
        const ty = typeObj(x.type), f = Math.max(0, Math.min(1, x.score / max));
        sum += '<div class="sumrow"><span>' + ty.icon + ' ' + esc(ty.name) + '</span>' +
          '<span class="mini"><i style="width:' + (f * 100) + '%;background:' + barColor(f) + '"></i></span><b>' + x.score + '</b></div>';
      });
      sum += '<div class="sumtotal">Samlet: ' + s.total + ' poeng · ' + s.mistakes + ' feil</div>';
    }
    $('roundSummary').innerHTML = sum;
    // Knapper
    const final = s.mode === 'final';
    $('nextBtn').classList.toggle('hidden', final);
    $('againBtn').classList.toggle('hidden', !final);
    $('finishWeapons').classList.toggle('hidden', !final);
    if (!final && s.nextType) { const nt = typeObj(s.nextType); $('nextBtn').textContent = 'Neste: ' + nt.icon + ' ' + nt.name + ' ▶'; }
    animateBar(info.score, max);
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
    renderResult: renderResult,
    selectedTypes: function () { return selected.slice(); }
  };
})(window);
