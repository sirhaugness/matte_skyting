/* Mattegenerator for 4. trinn.
 * Oppgavetyper: Pluss, Minus, Gange, Dele (appelsiner), Tallmønster og Penger.
 * Hver type får PER_TYPE oppgaver per runde, med økende vanskelighet.
 * Hver oppgave har en tidsgrense (for våpenpremie) og en "par"-tid (full fartsbonus).
 */
(function (root) {
  'use strict';

  const PER_TYPE = 5;
  const LEVELS = [0, 0, 1, 1, 2];     // vanskelighetsgrad for oppgave 1..5 av hver type

  const TYPES = [
    { id: 'add',     name: 'Pluss',       icon: '➕' },
    { id: 'sub',     name: 'Minus',       icon: '➖' },
    { id: 'mul',     name: 'Gange',       icon: '✖️' },
    { id: 'div',     name: 'Dele',        icon: '➗' },
    { id: 'pattern', name: 'Tallmønster', icon: '🔢' },
    { id: 'money',   name: 'Penger',      icon: '💰' }
  ];
  const TYPE_IDS = TYPES.map(function (t) { return t.id; });

  const MUL = '×', SUB = '−', DIV = '÷';

  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const TABLES = [
    [2, 5, 10],
    [2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6, 7, 8, 9, 10]
  ];
  const SHEEP_HINT = 'Skyt sauen med riktig tall over seg!';

  /* ---------------- Generatorer ---------------- */
  function genAdd(L) {
    const range = [[2, 25], [10, 60], [30, 450]][L];
    const a = rnd(range[0], range[1]);
    const x = rnd(range[0], range[1]);
    const c = a + x;
    const text = Math.random() < 0.5 ? a + ' + X = ' + c : 'X + ' + a + ' = ' + c;
    return { text: text, answers: [x], extra: [c, a, a + c], hint: SHEEP_HINT };
  }

  function genSub(L) {
    const range = [[2, 25], [5, 50], [20, 300]][L];
    const c = rnd(range[0], range[1]);
    const x = rnd(range[0], range[1]);
    const a = c + x;
    if (Math.random() < 0.5) {
      return { text: a + ' ' + SUB + ' X = ' + c, answers: [x], extra: [a + c, c], hint: SHEEP_HINT };
    }
    return { text: 'X ' + SUB + ' ' + x + ' = ' + c, answers: [a], extra: [c - x > 0 ? c - x : c + 2 * x, x], hint: SHEEP_HINT };
  }

  function genMul(L) {
    const f1 = pick(TABLES[L]);
    const f2 = rnd(2, 10);
    const p = f1 * f2;
    const text = Math.random() < 0.5 ? f1 + ' ' + MUL + ' X = ' + p : 'X ' + MUL + ' ' + f1 + ' = ' + p;
    return { text: text, answers: [f2], extra: [f1 + f2, p - f1], hint: SHEEP_HINT };
  }

  // Delestykker: n appelsiner på skytebanen deles på d. Svaret er antall appelsiner man skal skyte.
  function genDiv(L) {
    const maxN = [12, 20, 30][L];
    const divisors = [[2, 3, 4, 5], [2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 7, 8, 9, 10]][L];
    let d, q, n, guard = 0;
    do {
      d = pick(divisors);
      q = rnd(2, 10);
      n = d * q;
    } while (n > maxN && guard++ < 200);
    if (n > maxN) { d = 2; q = 3; n = 6; }
    return {
      text: n + ' ' + DIV + ' ' + d + ' = X',
      answers: [q],
      n: n,
      d: d,
      hint: 'Del ' + n + ' appelsiner på ' + d + '. Skyt så mange appelsiner hver får, og så blinken «Svaret er avgitt»!'
    };
  }

  // Tallmønster: aldri enklere enn 3-gangeren (steg minst 3).
  function genPattern(L) {
    let step, start, desc = false, xi;
    if (L === 0) {
      step = pick([3, 4, 5, 10]);
      start = rnd(1, 10);
      xi = 4;
    } else if (L === 1) {
      step = rnd(3, 9);
      desc = Math.random() < 0.3;
      xi = pick([2, 3, 4, 4]);
      start = desc ? step * 4 + rnd(1, 30) : rnd(2, 40);
    } else {
      step = pick([6, 7, 8, 9, 11, 12, 15, 20, 25]);
      desc = Math.random() < 0.35;
      xi = rnd(0, 4);
      start = desc ? step * 4 + rnd(5, 150) : rnd(5, 150);
    }
    const seq = [];
    for (let i = 0; i < 5; i++) seq.push(start + (desc ? -1 : 1) * step * i);
    const ans = seq[xi];
    const text = seq.map(function (v, i) { return i === xi ? 'X' : String(v); }).join(', ');
    return {
      text: text,
      answers: [ans],
      step: step,
      deltas: [step, -step, step + 1, step - 1, -(step - 1), 1, -1, 2, -2, 10, -10],
      hint: 'Finn regelen i tallrekka. Skyt sauen med tallet som mangler!'
    };
  }

  // Penger: skyt mynter og sedler som til sammen blir målet. Summen telles opp på skjermen.
  function genMoney(L) {
    const denoms = [[1, 5, 10, 20], [1, 5, 10, 20, 50], [1, 5, 10, 20, 50, 100]][L];
    const range = [[7, 35], [20, 85], [40, 190]][L];
    let target, combo, guard = 0;
    do {
      target = rnd(range[0], range[1]);
      combo = [];
      let rem = target;
      while (rem > 0 && combo.length <= 6) {
        const ok = denoms.filter(function (d) { return d <= rem; });
        const d = Math.random() < 0.6 ? ok[ok.length - 1] : pick(ok);
        combo.push(d);
        rem -= d;
      }
      if (rem !== 0) combo = null;
    } while ((!combo || combo.length < 2 || combo.length > 5) && guard++ < 500);
    if (!combo || combo.length < 2 || combo.length > 5) { target = 35; combo = [20, 10, 5]; }
    const total = 7 + L * 2;
    const items = combo.slice();
    while (items.length < total) items.push(pick(denoms));
    return {
      text: 'X kr = ' + target + ' kr',
      answers: [target],
      target: target,
      combo: combo,
      items: shuffle(items),
      hint: 'Skyt mynter og sedler som blir ' + target + ' kr til sammen, og så blinken «Svaret er avgitt»!'
    };
  }

  function makeDistractors(correct, n, extra, deltasIn) {
    const taken = new Set(correct);
    const out = [];
    const deltas = (deltasIn || [1, -1, 2, -2, 3, -3, 5, -5, 10, -10]).slice();
    if (!deltasIn && Math.max.apply(null, correct) > 100) deltas.push(20, -20, 50, -50, 100, -100);
    let pool = [];
    correct.forEach(function (c) { deltas.forEach(function (d) { pool.push(c + d); }); });
    pool = shuffle(pool).concat(shuffle(extra || []).slice(0, 1));
    pool = shuffle(pool);
    for (let i = 0; i < pool.length && out.length < n; i++) {
      const v = pool[i];
      if (v >= 1 && !taken.has(v)) { taken.add(v); out.push(v); }
    }
    const hi = Math.max.apply(null, correct) + 12;
    let guard = 0;
    while (out.length < n && guard++ < 1000) {
      const v = rnd(1, hi);
      if (!taken.has(v)) { taken.add(v); out.push(v); }
    }
    return out;
  }

  const GENERATORS = { add: genAdd, sub: genSub, mul: genMul, div: genDiv, pattern: genPattern, money: genMoney };

  // Tidsgrense i sekunder for våpenpremie (alt riktig OG innenfor tiden)
  const SHEEP_LIMITS = { add: [9, 12, 18], sub: [10, 13, 20], mul: [8, 10, 12], pattern: [12, 15, 18] };
  function timeLimit(type, L, g) {
    if (type === 'div') return Math.round(8 + 1.5 * g.answers[0]);
    if (type === 'money') return Math.round(10 + 3 * g.combo.length + 2 * L);
    return SHEEP_LIMITS[type][L];
  }

  function makeTask(ordinal, type) {
    const L = LEVELS[Math.min(ordinal, LEVELS.length - 1)];
    const g = GENERATORS[type](L);
    const kind = (type === 'div' || type === 'money') ? 'range' : 'sheep';
    const answers = g.answers.slice().sort(function (a, b) { return a - b; });
    const options = kind === 'sheep' ? shuffle(answers.concat(makeDistractors(answers, 5, g.extra, g.deltas))) : [];
    const limit = timeLimit(type, L, g);
    return {
      ordinal: ordinal,
      level: L,
      type: type,
      kind: kind,
      text: g.text,
      hint: g.hint,
      answers: answers,
      options: options,
      n: g.n,
      d: g.d,
      step: g.step,
      target: g.target,
      combo: g.combo,
      items: g.items,
      limit: limit,
      par: Math.round(limit * 0.45)
    };
  }

  // En runde = PER_TYPE oppgaver av hver valgte type, blandet, med økende vanskelighet.
  function makeRound(types) {
    types = (types && types.length ? types : TYPE_IDS).filter(function (t) { return GENERATORS[t]; });
    if (!types.length) types = TYPE_IDS.slice();
    const tasks = [];
    const lastText = {};
    let prev = null;
    for (let i = 0; i < PER_TYPE; i++) {
      let order = shuffle(types);
      if (order.length > 1 && order[0] === prev) order.push(order.shift());
      order.forEach(function (type) {
        let t, guard = 0;
        do { t = makeTask(i, type); } while (t.text === lastText[type] && guard++ < 10);
        lastText[type] = t.text;
        tasks.push(t);
      });
      prev = order[order.length - 1];
    }
    return tasks;
  }

  function check(task, values) {
    const v = values.slice().sort(function (a, b) { return a - b; });
    if (v.length !== task.answers.length) return false;
    for (let i = 0; i < v.length; i++) if (v[i] !== task.answers[i]) return false;
    return true;
  }

  /* ---------------- Poeng ----------------
   * Nøyaktighet: 50 poeng, minus 25 for hver feil (kan bli negativt).
   * Fart: opptil 50 poeng. Full bonus innenfor "par"-tiden, synker jevnt til 0 ved 2 × tidsgrensen.
   * Maks 100 per oppgave, 500 per oppgavetype i en runde.
   */
  function scoreTask(task, mistakes, seconds) {
    const accuracy = 50 - 25 * mistakes;
    const span = 2 * task.limit - task.par;
    const speed = Math.round(50 * clamp(1 - (seconds - task.par) / span, 0, 1));
    return {
      accuracy: accuracy,
      speed: speed,
      total: accuracy + speed,
      perfect: mistakes === 0,
      inTime: seconds <= task.limit
    };
  }

  const api = {
    PER_TYPE: PER_TYPE, TYPES: TYPES, TYPE_IDS: TYPE_IDS,
    makeRound: makeRound, makeTask: makeTask, check: check, scoreTask: scoreTask
  };
  root.MathGen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
