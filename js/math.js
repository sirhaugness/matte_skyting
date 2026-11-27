/* Mattegenerator for 4. trinn.
 * Lager en runde med oppgaver. Hver oppgave har et uttrykk med ukjent X (og evt. Y = rest),
 * riktige svar og et sett svaralternativer (sauer eller appelsiner).
 */
(function (root) {
  'use strict';

  const ROUND_LENGTH = 12;
  // Rekkefølgen på oppgavetypene i en runde. "mix" blir en tilfeldig vanlig type.
  const SCHEDULE = ['add', 'mul', 'sub', 'div', 'mul', 'add', 'divRest', 'sub', 'mul', 'div', 'divRest', 'mix'];

  const MUL = '×', SUB = '−', DIV = '÷';

  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function levelOf(i) { return i < 4 ? 0 : (i < 8 ? 1 : 2); }

  const TABLES = [
    [2, 5, 10],
    [2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6, 7, 8, 9, 10]
  ];

  function genAdd(L) {
    const range = [[2, 25], [10, 60], [30, 450]][L];
    const a = rnd(range[0], range[1]);
    const x = rnd(range[0], range[1]);
    const c = a + x;
    const text = Math.random() < 0.5 ? `${a} + X = ${c}` : `X + ${a} = ${c}`;
    return { text, answers: [x], extra: [c, a, a + c], hint: 'Skyt sauen med riktig tall over seg!' };
  }

  function genSub(L) {
    const range = [[2, 25], [5, 50], [20, 300]][L];
    const c = rnd(range[0], range[1]);
    const x = rnd(range[0], range[1]);
    const a = c + x;
    if (Math.random() < 0.5) {
      return { text: `${a} ${SUB} X = ${c}`, answers: [x], extra: [a + c, c], hint: 'Skyt sauen med riktig tall over seg!' };
    }
    return { text: `X ${SUB} ${x} = ${c}`, answers: [a], extra: [c - x > 0 ? c - x : c + 2 * x, x], hint: 'Skyt sauen med riktig tall over seg!' };
  }

  function genMul(L) {
    const f1 = pick(TABLES[L]);
    const f2 = rnd(2, 10);
    const p = f1 * f2;
    const text = Math.random() < 0.5 ? `${f1} ${MUL} X = ${p}` : `X ${MUL} ${f1} = ${p}`;
    return { text, answers: [f2], extra: [f1 + f2, p - f1], hint: 'Skyt sauen med riktig tall over seg!' };
  }

  function genDiv(L) {
    const d = pick(TABLES[L]);
    const q = rnd(2, 10);
    const n = d * q;
    return {
      text: `${n} ${DIV} ${d} = X`,
      answers: [q],
      extra: [d, n - d],
      hint: 'Skyt appelsinen med riktig svar – og så blinken «Svaret er avgitt»!'
    };
  }

  function genDivRest(L) {
    const dRange = L === 2 ? [3, 9] : [3, 6];
    const qMax = L === 2 ? 9 : 6;
    let d, q, r;
    do {
      d = rnd(dRange[0], dRange[1]);
      q = rnd(2, qMax);
      r = rnd(1, d - 1);
    } while (q === r); // svar og rest skal ikke være like tall
    const n = d * q + r;
    return {
      text: `${n} ${DIV} ${d} = X rest Y`,
      answers: [q, r],
      extra: [d, q + 1],
      hint: 'Dette stykket går ikke opp! Skyt både svaret og resten – og så blinken!'
    };
  }

  function makeDistractors(correct, n, extra) {
    const taken = new Set(correct);
    const out = [];
    const deltas = [1, -1, 2, -2, 3, -3, 5, -5, 10, -10];
    if (Math.max.apply(null, correct) > 100) deltas.push(20, -20, 50, -50, 100, -100);
    let pool = [];
    correct.forEach(function (c) { deltas.forEach(function (d) { pool.push(c + d); }); });
    // Noen "typiske feil" blandes inn, men ikke for mange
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

  const GENERATORS = { add: genAdd, sub: genSub, mul: genMul, div: genDiv, divRest: genDivRest };

  function makeTask(index, type) {
    if (type === 'mix') type = pick(['add', 'sub', 'mul', 'div']);
    const L = levelOf(index);
    const g = GENERATORS[type](L);
    const isOrange = type === 'div' || type === 'divRest';
    const total = isOrange ? 7 : 6;
    const answers = g.answers.slice().sort(function (a, b) { return a - b; });
    const distractors = makeDistractors(answers, total - answers.length, g.extra);
    return {
      index: index,
      level: L,
      type: type,
      kind: isOrange ? 'orange' : 'sheep',
      text: g.text,
      hint: g.hint,
      answers: answers,
      options: shuffle(answers.concat(distractors))
    };
  }

  function makeRound() {
    const tasks = [];
    let prevText = '';
    for (let i = 0; i < ROUND_LENGTH; i++) {
      let t, guard = 0;
      do { t = makeTask(i, SCHEDULE[i]); } while (t.text === prevText && guard++ < 10);
      prevText = t.text;
      tasks.push(t);
    }
    return tasks;
  }

  function check(task, values) {
    const v = values.slice().sort(function (a, b) { return a - b; });
    if (v.length !== task.answers.length) return false;
    for (let i = 0; i < v.length; i++) if (v[i] !== task.answers[i]) return false;
    return true;
  }

  const api = { ROUND_LENGTH: ROUND_LENGTH, makeRound: makeRound, makeTask: makeTask, check: check };
  root.MathGen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
