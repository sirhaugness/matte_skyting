/* Bukkekampen: en rask 2D-duell i sideperspektiv.
 * Leo svarer på enkle regnestykker (3 alternativer). Riktig = Leo kaster en stein og bukken rykker ett steg
 * bakover mot stupet. Feil eller for sakte = bukken byks nærmere. Kommer bukken helt bort til Leo, stanger den ham
 * utfor stupet. Faller bukken utfor stupet bak seg, har Leo vunnet.
 *
 * Bukken går også sakte mot Leo mens han tenker (litt raskere langt unna enn nær, for ekstra spenning).
 * Posisjonen g er et desimaltall: 1 = helt inntil Leo, 8 = utenfor stupet.
 *
 * Bruk: Duel.start({ onEnd(result), onQuit() }) og Duel.stop().
 * result = { won, correct, wrong, timeouts, times[], avgTime }
 */
(function (root) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const SLOTS = 7;            // bukkens plasser 1..7 (1 = helt inntil Leo, 8 = utenfor stupet)
  const START = 4.5;          // startposisjon (desimal: litt over midten)
  const GROUND = 560;
  const X_LEO = 250;
  const GOAT_SCALE = 0.9;
  const GRAVITY = 1500;
  // Bukken kryper mot Leo hele tiden. Fart i plasser per sekund: ørlite raskere langt unna, roligere helt nær,
  // og lav nok til at det fortsatt er lett å få den utfor kanten (hvert riktige svar gir +1 plass).
  const CREEP_NEAR = 0.055, CREEP_FAR = 0.075;
  function creepSpeed(pos) { return CREEP_NEAR + (CREEP_FAR - CREEP_NEAR) * clamp((pos - 1) / (SLOTS - 1), 0, 1); }

  function slotX(s) { return 520 + (s - 1) * 70; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

  let built = false, active = false, cfg = null, rafId = 0, lastT = 0, time = 0;
  const els = {};
  const goat = { x: slotX(START), y: 0, rot: 0, sx: 1, sy: 1 };
  const leo = { x: X_LEO, y: 0, rot: 0, arm: 0, sy: 1, stone: true };
  const stone = { vis: false, u: 0, sx: 0, sy: 0, tx: 0, ty: 0, rot: 0 };
  const bodies = [];
  const tweens = [];
  const puffs = [];
  let phase = 'idle', g = START, q = null, qTime = 0, qLimit = 4.8, shake = 0;
  let correct = 0, wrong = 0, timeouts = 0, times = [];

  /* ---------------- Animasjon ---------------- */
  const EASE = {
    linear: function (t) { return t; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    in: function (t) { return t * t * t; },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  };
  function tween(obj, to, dur, easing) {
    return new Promise(function (resolve) {
      const from = {};
      Object.keys(to).forEach(function (k) { from[k] = obj[k]; });
      tweens.push({ obj: obj, from: from, to: to, t: 0, dur: Math.max(0.001, dur), ease: EASE[easing || 'inOut'], resolve: resolve });
    });
  }
  function wait(sec) { return tween({ v: 0 }, { v: 1 }, sec, 'linear'); }

  function puff(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      el.setAttribute('fill', color || '#ffffff');
      els.fx.appendChild(el);
      puffs.push({ el: el, x: x + (Math.random() - 0.5) * 30, y: y, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 200, life: 0, max: 0.5 + Math.random() * 0.4, r: 6 + Math.random() * 10 });
    }
  }

  function advance(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur), e = tw.ease(k);
      for (const p in tw.to) tw.obj[p] = tw.from[p] + (tw.to[p] - tw.from[p]) * e;
      if (k >= 1) { tweens.splice(i, 1); tw.resolve(); }
    }
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      b.vy += GRAVITY * dt;
      b.obj.x += b.vx * dt; b.obj.y += b.vy * dt; b.obj.rot += b.vr * dt;
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.life / p.max;
      p.el.setAttribute('cx', p.x.toFixed(1)); p.el.setAttribute('cy', p.y.toFixed(1));
      p.el.setAttribute('r', (p.r * (1 - f * 0.5)).toFixed(1)); p.el.setAttribute('opacity', Math.max(0, 0.9 * (1 - f)).toFixed(2));
      if (f >= 1) { p.el.remove(); puffs.splice(i, 1); }
    }
  }

  /* ---------------- Tegning ---------------- */
  function render() {
    const bobG = Math.sin(time * 2.2) * 2, bobL = Math.sin(time * 2.6 + 1) * 1.5;
    els.goat.setAttribute('transform', 'translate(' + goat.x.toFixed(1) + ' ' + (GROUND + goat.y + bobG).toFixed(1) + ') rotate(' + goat.rot.toFixed(1) + ') scale(' + (GOAT_SCALE * goat.sx).toFixed(3) + ' ' + (GOAT_SCALE * goat.sy * (1 + Math.sin(time * 2.2) * 0.012)).toFixed(3) + ')');
    els.leo.setAttribute('transform', 'translate(' + leo.x.toFixed(1) + ' ' + (GROUND + leo.y + bobL).toFixed(1) + ') rotate(' + leo.rot.toFixed(1) + ') scale(1 ' + leo.sy.toFixed(3) + ')');
    els.arm.setAttribute('transform', 'rotate(' + leo.arm.toFixed(1) + ' 24 -128)');
    els.handStone.style.display = leo.stone ? '' : 'none';
    if (stone.vis) {
      const u = stone.u;
      const x = stone.sx + (stone.tx - stone.sx) * u;
      const y = stone.sy + (stone.ty - stone.sy) * u - Math.sin(Math.PI * u) * 70;
      els.stone.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (u * 540).toFixed(0) + ')');
      els.stone.style.display = '';
    } else els.stone.style.display = 'none';
    els.mists.forEach(function (m, i) { m.setAttribute('transform', 'translate(' + (Math.sin(time * 0.25 + i * 2) * 40).toFixed(1) + ' 0)'); });
    const sh = shake > 0 ? shake : 0;
    els.world.setAttribute('transform', sh ? 'translate(' + ((Math.random() - 0.5) * 18 * sh).toFixed(1) + ' ' + ((Math.random() - 0.5) * 12 * sh).toFixed(1) + ')' : '');
    els.pin.style.left = (clamp(g, 0, SLOTS + 1) / (SLOTS + 1) * 100) + '%';
    if (phase === 'question') {
      const f = clamp(1 - qTime / qLimit, 0, 1);
      els.timer.style.width = (f * 100) + '%';
      els.timer.style.background = f > 0.5 ? '#4fd35a' : f > 0.25 ? '#ffb02e' : '#ff4d45';
    }
  }

  function stepFrame(dt) {
    time += dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);
    advance(dt);
    if (phase === 'question') {
      qTime += dt;
      g -= creepSpeed(g) * dt;                                  // bukken sniker seg nærmere
      goat.x = slotX(g);
      goat.y = -Math.abs(Math.sin(time * 4.4)) * 4;             // små skritt
      if (g <= 1) { creepAttack(); return; }
      if (qTime >= qLimit) timeout();
    }
    render();
  }
  function loop(now) {
    if (!active) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    stepFrame(dt);
  }

  /* ---------------- Oppbygging ---------------- */
  function build() {
    if (built) return;
    built = true;
    const ns = 'http://www.w3.org/2000/svg';
    $('duel').innerHTML =
      '<svg id="duelSvg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="' + ns + '">' +
        '<g id="duelScene">' + DuelArt.scene() + '</g>' +
        '<g id="duelWorld">' +
          '<g id="duelGoat">' + DuelArt.goat() + '</g>' +
          '<g id="duelLeo">' + DuelArt.leo() + '</g>' +
          '<g id="duelStone" style="display:none"><path d="M-12 -6 L-4 -14 L9 -11 L14 0 L8 11 L-6 12 L-14 4 Z" fill="#8d9097" stroke="#3a2519" stroke-width="3.5" stroke-linejoin="round"/><path d="M-6 -6 L2 -9" stroke="#c9cdd3" stroke-width="3" stroke-linecap="round"/></g>' +
          '<g id="duelFx"></g>' +
        '</g>' +
      '</svg>' +
      '<div id="duelMeter"><div class="lbls"><span>Fare</span><span>Seier</span></div><div class="bar"><span class="pin">🐐</span></div></div>' +
      '<div id="duelTop"><div id="duelQ"></div><div id="duelTimer"><i></i></div></div>' +
      '<div id="duelAnswers">' +
        [1, 2, 3].map(function (n) { return '<button class="dbtn" data-i="' + (n - 1) + '"><span class="k">' + n + '</span><b>?</b></button>'; }).join('') +
      '</div>' +
      '<button id="duelQuit" title="Tilbake til menyen">✕</button>' +
      '<div id="duelBanner" class="hidden"></div>';
    els.svg = $('duelSvg');
    els.goat = $('duelGoat'); els.leo = $('duelLeo'); els.arm = $('leoArm'); els.handStone = $('leoHandStone');
    els.stone = $('duelStone'); els.fx = $('duelFx'); els.world = $('duelWorld');
    els.mists = Array.prototype.slice.call(els.svg.querySelectorAll('.mist'));
    els.q = $('duelQ'); els.timer = document.querySelector('#duelTimer i'); els.pin = document.querySelector('#duelMeter .pin');
    els.btns = Array.prototype.slice.call(document.querySelectorAll('#duelAnswers .dbtn'));
    els.banner = $('duelBanner');
    els.btns.forEach(function (b) { b.addEventListener('click', function () { answer(Number(b.dataset.i)); }); });
    $('duelQuit').addEventListener('click', function () { if (cfg && cfg.onQuit) cfg.onQuit(); });
    window.addEventListener('resize', applyAspect);
    document.addEventListener('keydown', onKey);
  }

  function applyAspect() {
    if (!els.svg) return;
    els.svg.setAttribute('preserveAspectRatio', window.innerWidth / window.innerHeight >= 1.65 ? 'xMidYMid slice' : 'xMidYMid meet');
  }

  function onKey(e) {
    if (!active) return;
    let i = -1;
    if (e.code === 'Digit1' || e.code === 'Numpad1' || e.code === 'ArrowLeft') i = 0;
    else if (e.code === 'Digit2' || e.code === 'Numpad2' || e.code === 'ArrowUp' || e.code === 'ArrowDown') i = 1;
    else if (e.code === 'Digit3' || e.code === 'Numpad3' || e.code === 'ArrowRight') i = 2;
    else if (e.code === 'Escape') { if (cfg && cfg.onQuit) cfg.onQuit(); return; }
    if (i >= 0) { e.preventDefault(); answer(i); }
  }

  function banner(text, small) {
    els.banner.textContent = text;
    els.banner.className = small ? 'small' : '';
  }
  function hideBanner() { els.banner.className = 'hidden'; }

  /* ---------------- Spill ---------------- */
  function showQuestion() {
    q = MathGen.makeDuelQuestion(correct);
    qLimit = clamp(4.8 - 0.2 * correct, 2.8, 4.8);
    qTime = 0;
    const chars = (q.text + ' = ?').split('');
    els.q.innerHTML = chars.map(function (ch) {
      if (ch === ' ') return '<i class="sp"></i>';
      return '<span class="tile' + (ch === '?' ? ' q' : '') + '">' + esc(ch) + '</span>';
    }).join('');
    els.btns.forEach(function (b, i) { b.className = 'dbtn'; b.disabled = false; b.querySelector('b').textContent = String(q.options[i]); });
    phase = 'question';
  }

  function markButtons(chosen, ok) {
    els.btns.forEach(function (b, i) {
      b.disabled = true;
      if (q.options[i] === q.answer) b.classList.add('ok');
      else if (i === chosen) b.classList.add('bad');
    });
  }

  function answer(i) {
    if (!active || phase !== 'question' || i < 0 || i >= q.options.length) return;
    phase = 'anim';
    goat.y = 0;
    const ok = q.options[i] === q.answer;
    markButtons(i, ok);
    if (ok) { times.push(qTime); correct++; onCorrect(); }
    else { wrong++; onWrong(); }
  }

  // Bukken har krøpet helt frem til Leo
  function creepAttack() {
    if (phase !== 'question') return;
    phase = 'anim';
    goat.y = 0;
    markButtons(-1, false);
    banner('Bukken kom helt frem!', true);
    wait(0.6).then(hideBanner);
    Sfx.snort();
    butt().then(function () { end(false); });
  }

  function timeout() {
    if (phase !== 'question') return;
    phase = 'anim';
    goat.y = 0;
    timeouts++;
    markButtons(-1, false);
    banner('For sakte!', true);
    wait(0.5).then(hideBanner);
    onWrong();
  }

  async function throwStone() {
    await tween(leo, { arm: -105 }, 0.12, 'out');
    leo.stone = false;
    Sfx.whoosh();
    stone.vis = true; stone.u = 0;
    stone.sx = leo.x + 70; stone.sy = GROUND + leo.y - 100;
    stone.tx = goat.x - 135 * (GOAT_SCALE / 0.9); stone.ty = GROUND + goat.y - 190;
    tween(leo, { arm: 38 }, 0.09, 'in');
    await tween(stone, { u: 1 }, 0.3, 'linear');
    stone.vis = false;
    tween(leo, { arm: 0 }, 0.3, 'out').then(function () { leo.stone = true; });
  }

  async function onCorrect() {
    await throwStone();
    Sfx.thud();
    puff(goat.x - 130, GROUND + goat.y - 190, 8, '#e8f1fb');
    shake = 0.35;
    g += 1;
    tween(goat, { sx: 0.92, sy: 1.06 }, 0.08, 'out').then(function () { return tween(goat, { sx: 1, sy: 1 }, 0.25, 'out'); });
    if (g > SLOTS) {
      await goatFalls();
      end(true);
    } else {
      await tween(goat, { x: slotX(g) }, 0.4, 'back');
      showQuestion();
    }
  }

  async function onWrong() {
    Sfx.snort();
    g -= 1;
    if (g < 1) {
      await butt();
      end(false);
      return;
    }
    tween(goat, { y: -70 }, 0.22, 'out').then(function () { return tween(goat, { y: 0 }, 0.26, 'in'); });
    await tween(goat, { x: slotX(g) }, 0.48, 'inOut');
    Sfx.thud();
    puff(goat.x - 80, GROUND, 8, '#e8f1fb');
    shake = 0.4;
    tween(leo, { rot: -7 }, 0.1, 'out').then(function () { return tween(leo, { rot: 0 }, 0.3, 'out'); });
    await wait(0.25);
    showQuestion();
  }

  async function butt() {
    await tween(goat, { x: goat.x + 28, rot: 4 }, 0.2, 'out');
    Sfx.whoosh();
    await tween(goat, { x: X_LEO + 215, rot: -5 }, 0.22, 'in');
    Sfx.thud();
    puff(X_LEO + 40, GROUND - 100, 12, '#ffffff');
    shake = 0.8;
    Sfx.fall();
    bodies.push({ obj: leo, vx: -640, vy: -470, vr: -380 });
    await tween(goat, { rot: 0 }, 0.3, 'out');
    await wait(1.1);
  }

  async function goatFalls() {
    Sfx.sadBleat();
    await tween(goat, { x: slotX(SLOTS + 1) + 30, rot: 6 }, 0.3, 'out');
    Sfx.fall();
    bodies.push({ obj: goat, vx: 210, vy: -140, vr: 130 });
    tween(leo, { y: -50, arm: -150 }, 0.2, 'out').then(function () { return tween(leo, { y: 0 }, 0.22, 'in'); });
    Sfx.correct();
    await wait(1.3);
  }

  function end(won) {
    phase = 'over';
    const sum = times.reduce(function (a, b) { return a + b; }, 0);
    const res = { won: won, correct: correct, wrong: wrong, timeouts: timeouts, times: times.slice(), avgTime: times.length ? sum / times.length : 5 };
    banner(won ? 'Bukken falt i stupet! 🎉' : 'Bukken stanget Leo utfor! 😵', !won);
    els.btns.forEach(function (b) { b.disabled = true; });
    wait(1.8).then(function () { if (active && cfg && cfg.onEnd) cfg.onEnd(res); });
  }

  /* ---------------- Start / stopp ---------------- */
  function resetState() {
    tweens.length = 0; bodies.length = 0;
    puffs.forEach(function (p) { p.el.remove(); }); puffs.length = 0;
    goat.x = slotX(START); goat.y = 0; goat.rot = 0; goat.sx = 1; goat.sy = 1;
    leo.x = X_LEO; leo.y = 0; leo.rot = 0; leo.arm = 0; leo.sy = 1; leo.stone = true;
    stone.vis = false; shake = 0;
    g = START; correct = 0; wrong = 0; timeouts = 0; times = []; q = null; qTime = 0;
  }

  function start(config) {
    build();
    cfg = config || {};
    resetState();
    active = true;
    phase = 'intro';
    els.q.innerHTML = '';
    els.btns.forEach(function (b) { b.className = 'dbtn'; b.disabled = true; b.querySelector('b').textContent = '?'; });
    $('duel').classList.remove('hidden');
    applyAspect();
    time = 0;
    lastT = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
    banner('Bukkekamp! 🐐');
    Sfx.snort();
    render();
    wait(1.3).then(function () { if (!active) return; hideBanner(); showQuestion(); });
  }

  function stop() {
    active = false;
    cancelAnimationFrame(rafId);
    tweens.length = 0; bodies.length = 0;
    if (built) { $('duel').classList.add('hidden'); hideBanner(); }
  }

  root.Duel = {
    start: start, stop: stop, answer: answer,
    isActive: function () { return active; },
    // Testkroker
    _step: function (dt, n) { for (let i = 0; i < (n || 1); i++) stepFrame(dt); },
    _state: function () { return { phase: phase, g: g, correct: correct, wrong: wrong, timeouts: timeouts, q: q, qLimit: qLimit, qTime: qTime, goatX: goat.x, leoX: leo.x, leoY: leo.y, goatY: goat.y }; }
  };
})(window);
