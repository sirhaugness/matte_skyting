/* Detaljert geometri: sauer med krøllete ull, grantrær med mange etasjer, løvtrær og steiner med lag og mose.
 * Hver ting slås sammen til ÉN geometri med fargede hjørner (vertex colors), så den ser mye mer detaljert ut
 * uten å koste flere tegnekall. */
(function (root) {
  'use strict';

  // Lavere oppløsning på berøringsskjermer
  const LOW = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const PW = LOW ? 10 : 15, PH = LOW ? 7 : 11;

  function placeM(x, y, z, sx, sy, sz, rx, ry, rz) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
    const ux = sx == null ? 1 : sx;
    m.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, new THREE.Vector3(ux, sy == null ? ux : sy, sz == null ? ux : sz));
    return m;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rgb(hex) { return new THREE.Color(hex); }
  const _tmp = new THREE.Color();
  function lerpC(a, b, t) { return _tmp.copy(a).lerp(b, clamp(t, 0, 1)); }

  // Slår sammen deler til én geometri. part = { geo, m (Matrix4), color: Color | fn(x,y,z,nx,ny,nz) -> Color }
  function bake(parts) {
    const geos = parts.map(function (p) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      if (p.m) g.applyMatrix4(p.m);
      return g;
    });
    let n = 0;
    geos.forEach(function (g) { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    geos.forEach(function (g, gi) {
      const P = g.attributes.position, N = g.attributes.normal, p = parts[gi];
      for (let i = 0; i < P.count; i++) {
        const k = (o + i) * 3;
        pos[k] = P.getX(i); pos[k + 1] = P.getY(i); pos[k + 2] = P.getZ(i);
        nor[k] = N.getX(i); nor[k + 1] = N.getY(i); nor[k + 2] = N.getZ(i);
        const c = typeof p.color === 'function' ? p.color(pos[k], pos[k + 1], pos[k + 2], nor[k], nor[k + 1], nor[k + 2]) : p.color;
        col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
      }
      o += P.count;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  // Kule med klumper (brukes til ullkrøller og løvverk). Normalene regnes ut på nytt så skyggene følger formen.
  function lumpy(wseg, hseg, phase, amp, freq) {
    const g = new THREE.SphereGeometry(1, wseg, hseg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + amp * Math.sin(x * freq + phase) * Math.cos(y * freq * 1.1 + phase * 1.7) + amp * 0.55 * Math.sin(z * freq * 1.9 + x * 2.3 + phase * 0.6);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------------- Sau ---------------- */
  let sheepCache = null;
  function sheep() {
    if (sheepCache) return sheepCache;
    const rnd = seeded(11);
    const woolLight = rgb(0xfdfaf2), woolDark = rgb(0xcfc8b8), woolWarm = rgb(0xf3ecdc);
    const woolColor = function (x, y, z, nx, ny, nz) {
      // Mørkere under og inne mellom krøllene (billig skygge), lysere på toppen
      const up = clamp((y - 0.4) / 1.1, 0, 1);
      const c = lerpC(woolDark, woolLight, 0.25 + 0.75 * up);
      c.lerp(woolWarm, clamp(0.5 - ny * 0.3, 0, 0.5) * 0.3);
      c.multiplyScalar(0.92 + 0.08 * Math.sin(x * 31 + z * 27 + y * 19));
      return c.clone();
    };
    const wool = [];
    wool.push({ geo: lumpy(LOW ? 18 : 24, LOW ? 12 : 16, 0.5, 0.03, 5), m: placeM(0, 0.88, 0, 0.55, 0.49, 0.74), color: woolColor });
    const N = 30;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996, k = (i + 0.5) / N, yy = k * 2 - 1;
      const rad = Math.sqrt(Math.max(0.03, 1 - yy * yy));
      const sc = 0.2 + (i % 4) * 0.028 + rnd() * 0.02;
      wool.push({
        geo: lumpy(PW, PH, i * 1.3, 0.13, 6.5),
        m: placeM(Math.cos(a) * 0.5 * rad, 0.88 + yy * 0.46, Math.sin(a) * 0.72 * rad, sc * (0.95 + rnd() * 0.15), sc * 0.9, sc, rnd() * 3, rnd() * 6, rnd() * 3),
        color: woolColor
      });
    }
    // Litt ekstra krøller langs ryggen og bakparten, og halen
    for (let i = 0; i < 7; i++) {
      const z = -0.55 + i * 0.18;
      wool.push({ geo: lumpy(PW, PH, i * 2.1, 0.12, 6), m: placeM((rnd() - 0.5) * 0.3, 1.32 + rnd() * 0.04, z, 0.19, 0.17, 0.19, rnd() * 3, rnd() * 6, 0), color: woolColor });
    }
    wool.push({ geo: lumpy(PW, PH, 4, 0.14, 6), m: placeM(0, 0.97, -0.84, 0.17), color: woolColor });
    const woolGeo = bake(wool);

    // Hode (lokale koordinater rundt nakken)
    const dark = rgb(0x4b4247), muz = rgb(0x6a5d63), pink = rgb(0xe99aa6), white = rgb(0xffffff), black = rgb(0x0b0b0e), earD = rgb(0x3b3438);
    const sph = function (w, h) { return new THREE.SphereGeometry(1, w || 18, h || 12); };
    const head = [];
    head.push({ geo: sph(22, 16), m: placeM(0, 0, 0.14, 0.216, 0.24, 0.30), color: function (x, y) { return lerpC(rgb(0x3f373c), dark, clamp((y + 0.2) / 0.4, 0, 1)).clone(); } });
    head.push({ geo: sph(), m: placeM(0, -0.07, 0.33, 0.13, 0.12, 0.144), color: muz });
    head.push({ geo: sph(10, 8), m: placeM(0, -0.04, 0.455, 0.065, 0.046, 0.052), color: pink });
    head.push({ geo: lumpy(12, 9, 2, 0.15, 6), m: placeM(0, 0.2, 0.08, 0.13), color: woolLight });
    [-1, 1].forEach(function (sd) {
      head.push({ geo: sph(12, 8), m: placeM(0.21 * sd, 0.07, 0.03, 0.16, 0.045, 0.09, 0, 0, -0.45 * sd), color: earD });
      head.push({ geo: sph(10, 8), m: placeM(0.21 * sd, 0.062, 0.06, 0.1, 0.03, 0.055, 0, 0, -0.45 * sd), color: pink });
      head.push({ geo: sph(14, 10), m: placeM(0.105 * sd, 0.07, 0.36, 0.065), color: white });
      head.push({ geo: sph(12, 8), m: placeM(0.105 * sd, 0.07, 0.405, 0.04), color: black });
      head.push({ geo: sph(8, 6), m: placeM(0.118 * sd, 0.098, 0.435, 0.016), color: white });
    });
    const headGeo = bake(head);

    // Ett ben med hov (brukes på alle fire)
    const legParts = [
      { geo: new THREE.CylinderGeometry(0.06, 0.05, 0.42, 10), m: placeM(0, -0.21, 0), color: rgb(0x3b3438) },
      { geo: new THREE.CylinderGeometry(0.066, 0.072, 0.1, 10), m: placeM(0, -0.44, 0), color: rgb(0x2a2428) }
    ];
    const legGeo = bake(legParts);
    sheepCache = { wool: woolGeo, head: headGeo, leg: legGeo };
    return sheepCache;
  }

  /* ---------------- Grantre: 6 etasjer med hengende, takkete skjørt ---------------- */
  let spruceCache = null;
  function spruce() {
    if (spruceCache) return spruceCache;
    const parts = [];
    const bark = function (x, y) { return lerpC(rgb(0x3a2a1a), rgb(0x6a4c30), clamp(y / 2.2, 0, 1)).clone(); };
    parts.push({ geo: new THREE.CylinderGeometry(0.2, 0.4, 2.2, 9), m: placeM(0, 1.1, 0), color: bark });
    for (let k = 0; k < 6; k++) {
      const r = 2.05 - k * 0.29, h = 1.6 - k * 0.07, yb = 1.1 + k * 0.98;
      const g = new THREE.ConeGeometry(r, h, 16, 1, true);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < -h * 0.49) {
          const x = p.getX(i), z = p.getZ(i), ang = Math.atan2(z, x);
          const spike = 0.5 + 0.5 * Math.sin(ang * 8 + k * 1.3);
          const f = 1 - 0.24 * spike;
          p.setXYZ(i, x * f, p.getY(i) - 0.16 * (1 - spike), z * f);
        }
      }
      g.computeVertexNormals();
      const dk = rgb(0x1b5129).clone().offsetHSL(0, 0, k * 0.012), lt = rgb(0x4f9f48).clone().offsetHSL(0, 0, k * 0.01);
      parts.push({
        geo: g, m: placeM(0, yb + h / 2, 0, 1, 1, 1, 0, k * 0.55, 0),
        color: function (x, y, z, nx, ny) {
          const t = clamp((y - yb) / h, 0, 1);
          const c = lerpC(dk, lt, Math.pow(t, 0.8) * 0.9).clone();
          if (ny < -0.1) c.multiplyScalar(0.72);     // undersiden i skygge
          return c;
        }
      });
    }
    parts.push({ geo: new THREE.ConeGeometry(0.34, 1.0, 8), m: placeM(0, 7.0, 0), color: rgb(0x62b256) });
    spruceCache = bake(parts);
    return spruceCache;
  }

  /* ---------------- Løvtre: stamme, greiner og klumpete krone ---------------- */
  let broadCache = null;
  function broadleaf() {
    if (broadCache) return broadCache;
    const parts = [];
    const bark = function (x, y) { return lerpC(rgb(0x5a4430), rgb(0x8a7258), clamp(y / 3, 0, 1)).clone(); };
    parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.3, 3.0, 8), m: placeM(0, 1.5, 0), color: bark });
    parts.push({ geo: new THREE.CylinderGeometry(0.07, 0.12, 1.4, 6), m: placeM(0.5, 2.9, 0.1, 1, 1, 1, 0, 0, -0.7), color: bark });
    parts.push({ geo: new THREE.CylinderGeometry(0.06, 0.1, 1.2, 6), m: placeM(-0.45, 3.0, -0.15, 1, 1, 1, 0, 0, 0.7), color: bark });
    const leaf = function (base) {
      const lo = rgb(base).clone().multiplyScalar(0.62), hi = rgb(base).clone().offsetHSL(0.01, 0.02, 0.1);
      return function (x, y, z, nx, ny) { return lerpC(lo, hi, clamp(0.35 + ny * 0.5 + (Math.sin(x * 9 + z * 7) * 0.12), 0, 1)).clone(); };
    };
    [[0, 3.9, 0, 1.55, 0x3f8f3a, 1], [0.9, 3.3, 0.3, 1.05, 0x4a9a3e, 2], [-0.9, 3.4, -0.2, 1.1, 0x3b8636, 3], [0.2, 4.6, -0.3, 1.0, 0x58a84a, 4], [-0.2, 3.1, 0.9, 0.95, 0x3f8f3a, 5]].forEach(function (b) {
      parts.push({ geo: lumpy(LOW ? 8 : 11, LOW ? 6 : 8, b[5] * 1.7, 0.2, 5), m: placeM(b[0], b[1], b[2], b[3], b[3] * 0.88, b[3]), color: leaf(b[4]) });
    });
    broadCache = bake(parts);
    return broadCache;
  }

  /* ---------------- Stein: grov overflate, lag og mose på toppen ---------------- */
  const rockCache = {};
  function rock(seed) {
    if (rockCache[seed]) return rockCache[seed];
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3);
    const base = rgb(0x8d9097), dkc = rgb(0x5f636c), moss = rgb(0x6f9a4c), moss2 = rgb(0x8bb25a);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.84 + 0.2 * Math.sin(x * 3.1 + y * 2.3 + z * 1.7 + seed) + 0.1 * Math.sin(x * 7.3 - z * 5.1 + seed * 2)
        + 0.05 * Math.sin(x * 17 + y * 13 + z * 11 + seed * 3) + 0.025 * Math.sin(x * 41 + z * 37 - y * 29);
      p.setXYZ(i, x * k, y * k * 0.9, z * k);
      const strata = 0.5 + 0.5 * Math.sin(y * 11 + seed + Math.sin(x * 3) * 1.5);
      c.copy(base).lerp(dkc, strata * 0.45 + 0.1 * Math.sin(x * 23 + z * 19));
      if (y > 0.2) c.lerp(Math.sin(x * 13 + z * 9) > 0 ? moss : moss2, clamp((y - 0.2) * 1.5, 0, 0.88));
      if (y < -0.3) c.multiplyScalar(0.7);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    rockCache[seed] = g;
    return g;
  }

  root.Detail = { bake: bake, lumpy: lumpy, sheep: sheep, spruce: spruce, broadleaf: broadleaf, rock: rock, placeM: placeM };
})(window);
