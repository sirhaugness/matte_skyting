/* Våpen: data (navn, premie-type, lyd, effekter) og 3D-modeller som vises i Leos hånd.
 * Hvert våpen (unntatt startvåpenet) er premie for en oppgavetype.
 * fx = visuelle effekter: prosjektil, spor, treff, sprut (splat), glitter på våpenet. */
(function (root) {
  'use strict';

  const RB = [0xff3b3b, 0xff9a1a, 0xffe14a, 0x4fd35a, 0x3aa0ff, 0xb26bff];   // regnbuefarger

  const LIST = [
    { id: 'ball', name: 'Ballblaster', icon: '🔫', type: null, color: '#2b6fe0',
      desc: 'Leos vanlige blaster.',
      tracer: 0xffe066, flash: 0xfff1a0, sfx: { f: 900, to: 140, type: 'square', noise: 2600, vol: 0.1 }, build: 'blaster',
      fx: { proj: 'ball', pcolor: 0xffd23f, psize: 0.09, trail: [0xffe066, 0xffffff], tracer: 0.9,
        impact: [0xffe066, 0xffffff, 0xffb347], n: 8, speed: 2.4, up: 3, splat: null,
        muzzle: [0xffe066, 0xffffff], kick: 1, shake: 0, sparkle: null, glint: null } },
    { id: 'sun', name: 'Solstråle', icon: '☀️', type: 'add', color: '#ffb81c',
      desc: 'Skyter lysende solkuler med stråler.',
      tracer: 0xffd23f, flash: 0xfff3a0, sfx: { f: 1300, to: 520, type: 'triangle', noise: 4200, vol: 0.14 }, build: 'sun',
      fx: { proj: 'orb', pcolor: 0xffe14a, glow: 0xff9a1a, psize: 0.17, trail: [0xffd23f, 0xff9a1a, 0xfff3a0], tracer: 0.35,
        impact: [0xffd23f, 0xff9a1a, 0xfff3a0, 0xffffff], n: 22, speed: 3.6, up: 5.5,
        splat: { color: 0xffd23f, size: 1.1, life: 3 },
        muzzle: [0xffd23f, 0xff9a1a, 0xffffff], kick: 1.2, shake: 0,
        sparkle: { colors: [0xffe14a, 0xffffff, 0xff9a1a], rate: 9 }, glint: { color: 0xff9a00 } } },
    { id: 'ice', name: 'Isblaster', icon: '❄️', type: 'sub', color: '#7fd8ff',
      desc: 'Skyter iskalde krystaller som sprer frost.',
      tracer: 0xaee8ff, flash: 0xd8f6ff, sfx: { f: 1900, to: 320, type: 'sine', noise: 6500, vol: 0.14 }, build: 'ice',
      fx: { proj: 'shard', pcolor: 0xaee8ff, psize: 0.13, trail: [0xffffff, 0xaee8ff, 0x7fd8ff], tracer: 0.35,
        impact: [0xffffff, 0xaee8ff, 0x7fd8ff], n: 22, speed: 3, up: 4.5,
        splat: { color: 0xbfeaff, size: 1.2, life: 5 },
        muzzle: [0xffffff, 0xaee8ff], kick: 0.9, shake: 0,
        sparkle: { colors: [0xffffff, 0xaee8ff, 0xd8f6ff], rate: 11 }, glint: { color: 0x4aa8d8 } } },
    { id: 'rocket', name: 'Rakettkaster', icon: '🚀', type: 'mul', color: '#e5392f',
      desc: 'Raketter med flammespor og eksplosjon!',
      tracer: 0xff8a3c, flash: 0xffb347, sfx: { f: 320, to: 60, type: 'sawtooth', noise: 900, vol: 0.14 }, build: 'rocket',
      fx: { proj: 'rocket', pcolor: 0xfff4d6, psize: 0.12, trail: [0xff9a1a, 0xffd23f, 0x999999, 0xff5a36], trailN: 2, tracer: 0,
        impact: [0xff5a36, 0xff9a1a, 0xffd23f, 0x555555], n: 38, speed: 5.5, up: 7,
        splat: { color: 0x2a2a2a, size: 1.7, life: 6 },
        muzzle: [0xff9a1a, 0xffd23f, 0x999999], kick: 2, shake: 0.25,
        sparkle: { colors: [0xff9a1a, 0xffd23f], rate: 6 }, glint: null } },
    { id: 'cannon', name: 'Appelsinkanon', icon: '🍊', type: 'div', color: '#ff8a00',
      desc: 'Dunker avgårde saftige appelsiner som sprutes ut!',
      tracer: 0xff9a1a, flash: 0xffd27a, sfx: { f: 520, to: 90, type: 'square', noise: 1500, vol: 0.14 }, build: 'cannon',
      fx: { proj: 'ball', pcolor: 0xff8a00, psize: 0.17, trail: [0xff9a1a, 0xffc15a], tracer: 0,
        impact: [0xff9a1a, 0xffc15a, 0xffe2a0, 0x3fae3a], n: 24, speed: 3.6, up: 5.5,
        splat: { color: 0xff8a00, size: 1.4, life: 6 },
        muzzle: [0xff9a1a, 0xffc15a], kick: 1.5, shake: 0,
        sparkle: { colors: [0xff9a1a, 0x3fae3a, 0xffe2a0], rate: 5 }, glint: null } },
    { id: 'rainbow', name: 'Regnbuekanon', icon: '🌈', type: 'pattern', color: '#b26bff',
      desc: 'Regnbuestjerner og konfetti i alle farger.',
      tracer: 'rainbow', flash: 0xffffff, sfx: { f: 700, to: 1500, type: 'triangle', noise: 3200, vol: 0.14 }, build: 'rainbow',
      fx: { proj: 'star', pcolor: 'rainbow', psize: 0.14, trail: RB, tracer: 0.8,
        impact: RB.concat([0xffffff]), n: 32, speed: 4, up: 6,
        splat: { color: 'rainbow', size: 1.3, life: 5 },
        muzzle: RB, kick: 1.1, shake: 0,
        sparkle: { colors: RB, rate: 14 }, glint: null } },
    { id: 'gold', name: 'Gullpistolen', icon: '🪙', type: 'money', color: '#f2c230',
      desc: 'Sprøyter en gylden gullkladd og glitrer som en skatt.',
      tracer: 0xffe27a, flash: 0xfff0a8, sfx: { f: 1500, to: 900, type: 'sine', noise: 5200, vol: 0.14 }, build: 'gold',
      fx: { proj: 'blob', pcolor: 0xffd23a, psize: 0.16, trail: [0xffd23a, 0xfff3a0, 0xffffff], tracer: 0,
        impact: [0xffd23a, 0xfff3a0, 0xffb81c, 0xffffff], n: 34, speed: 3.8, up: 6.5,
        splat: { color: 0xffc21a, size: 1.6, life: 7 },
        muzzle: [0xffd23a, 0xfff3a0], kick: 1.2, shake: 0,
        sparkle: { colors: [0xffe27a, 0xffffff, 0xffd23a], rate: 18 }, glint: { color: 0x4a3200 } } },
    { id: 'sling', name: 'Steinslynge', icon: '🪨', type: 'goat', color: '#8d9097',
      desc: 'Slynger harde steiner. Bukken rekker ikke unna!',
      tracer: 0xb9bcc4, flash: 0xdddddd, sfx: { f: 260, to: 70, type: 'triangle', noise: 1200, vol: 0.16 }, build: 'sling',
      fx: { proj: 'ball', pcolor: 0x8d9097, psize: 0.13, trail: [0xb9bcc4, 0x8d9097], tracer: 0,
        impact: [0x8d9097, 0xb9bcc4, 0xd9d2c4, 0x6b5a45], n: 20, speed: 3.2, up: 4.5,
        splat: { color: 0x6b5a45, size: 1.0, life: 4 },
        muzzle: [0xb9bcc4, 0xd9d2c4], kick: 1.4, shake: 0.1, sparkle: null, glint: null } }
  ];

  function byId(id) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }
  function forType(type) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].type === type) return LIST[i];
    return null;
  }

  /* ================================================================== */
  /* Verktøy for modellene: avrundede former, dreide profiler, teksturer */
  /* ================================================================== */
  const T = THREE;
  let ctx = null;   // samler animerte deler mens ett våpen bygges

  // ---- Teksturer (tegnes én gang på lerret og gjenbrukes) ----
  const texCache = {};
  function ctex(key, w, h, draw) {
    if (!texCache[key]) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      texCache[key] = t;
    }
    return texCache[key];
  }
  function rep(tex, rx, ry) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; }
  function gray(c, w, h, fn) {
    const im = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(255, fn(x, y))), o = (y * w + x) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  }
  function knurlTex() {   // rutemønster som gir grep på skjefter
    return ctex('knurl', 64, 64, function (c, w, h) {
      gray(c, w, h, function (x, y) { return 60 + 195 * Math.abs(Math.sin(Math.PI * (x + y) / 8)) * Math.abs(Math.sin(Math.PI * (x - y) / 8)); });
    });
  }
  function scratchTex() {   // fine riper i metall
    return ctex('scratch', 128, 128, function (c, w, h) {
      c.fillStyle = '#b8b8b8'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 320; i++) {
        const v = 120 + Math.floor(Math.random() * 135);
        c.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.7)'; c.lineWidth = 0.5 + Math.random() * 0.7;
        const x = Math.random() * w, y = Math.random() * h;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + Math.random() * 34, y + Math.random() * 3 - 1.5); c.stroke();
      }
    });
  }
  function knitTex() {   // strikk (Leos genser): V-masker
    return ctex('knit', 64, 64, function (c, w, h) {
      c.fillStyle = '#707070'; c.fillRect(0, 0, w, h);
      c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2.8;
      for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) {
        const x = q * 8 + (r % 2) * 0, y = r * 8;
        c.strokeStyle = '#f2f2f2'; c.beginPath(); c.moveTo(x + 0.8, y + 1.2); c.lineTo(x + 4, y + 7); c.lineTo(x + 7.2, y + 1.2); c.stroke();
      }
    });
  }
  function ribTex() {
    return ctex('rib', 32, 32, function (c, w, h) {
      gray(c, w, h, function (x) { return 110 + 145 * (0.5 + 0.5 * Math.cos(x * Math.PI / 2)); });
    });
  }
  function woodTex() {
    return ctex('wood', 256, 128, function (c, w, h) {
      c.fillStyle = '#92602f'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        const v = 0.5 + 0.5 * Math.sin(y * 0.95 + Math.sin(y * 0.17) * 3);
        c.fillStyle = 'rgba(' + Math.floor(40 + v * 40) + ',' + Math.floor(22 + v * 24) + ',10,' + (0.15 + 0.3 * v).toFixed(2) + ')';
        c.fillRect(0, y, w, 1);
      }
      for (let k = 0; k < 46; k++) {
        c.strokeStyle = 'rgba(50,28,10,' + (0.18 + Math.random() * 0.3).toFixed(2) + ')'; c.lineWidth = 0.6 + Math.random();
        const y0 = Math.random() * h, a = Math.random() * 6, f = 0.02 + Math.random() * 0.03;
        c.beginPath();
        for (let x = 0; x <= w; x += 8) { const y = y0 + Math.sin(x * f + a) * 3; if (x) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      }
      for (let k = 0; k < 2; k++) {   // kvister
        const cx = 40 + Math.random() * 170, cy = 20 + Math.random() * 90;
        for (let r = 9; r > 1; r -= 2) { c.strokeStyle = 'rgba(40,20,6,' + (0.55 - r * 0.03).toFixed(2) + ')'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(cx, cy, r * 1.7, r, 0, 0, 6.3); c.stroke(); }
      }
    });
  }
  function dimpleTex() {   // appelsinhud
    return ctex('dimple', 64, 64, function (c, w, h) {
      c.fillStyle = '#d0d0d0'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        for (let dx = -w; dx <= w; dx += w) for (let dy = -h; dy <= h; dy += h) {
          const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, 3.2);
          g.addColorStop(0, 'rgba(40,40,40,0.95)'); g.addColorStop(1, 'rgba(40,40,40,0)');
          c.fillStyle = g; c.fillRect(x + dx - 4, y + dy - 4, 8, 8);
        }
      }
    });
  }
  function engraveTex() {   // snirkler i gull
    return ctex('engrave', 128, 128, function (c, w, h) {
      c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, w, h);
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = i * 32 + 16, y = j * 32 + 16;
        c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 12, 0, 6.3); c.stroke();
        c.strokeStyle = '#2c2c2c'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6, 0.4, 5.4); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(x + 16, y + 16, 6, 0, 6.3); c.stroke();
      }
    });
  }
  function glowTex() {
    return ctex('glow', 64, 64, function (c) {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    });
  }
  function flareTex() {   // munningsblink: glød + fire stråler
    return ctex('flare', 128, 128, function (c) {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,0.9)'); g.addColorStop(0.42, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 4; k++) {
        c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 4 + 0.2);
        const L = k % 2 ? 40 : 63;
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.beginPath(); c.moveTo(-L, 0); c.lineTo(0, 4.5); c.lineTo(L, 0); c.lineTo(0, -4.5); c.closePath(); c.fill();
        c.restore();
      }
    });
  }
  function coinTex() {
    return ctex('coin', 128, 128, function (c) {
      const g = c.createRadialGradient(50, 46, 6, 64, 64, 64);
      g.addColorStop(0, '#fff0a8'); g.addColorStop(0.6, '#f0c23a'); g.addColorStop(1, '#b8861a');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#8a5f0c'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 54, 0, 6.3); c.stroke();
      c.strokeStyle = '#fff2b0'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 46, 0, 6.3); c.stroke();
      c.fillStyle = '#8a5f0c'; c.font = 'bold 58px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('10', 64, 68);
    });
  }
  function gaugeFace() {
    return ctex('gauge', 128, 128, function (c) {
      c.fillStyle = '#f7f3e6'; c.beginPath(); c.arc(64, 64, 62, 0, 6.3); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 3;
      for (let i = 0; i <= 10; i++) { const a = 2.4 + i * 0.4; c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); }
      c.strokeStyle = '#e03030'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 40, 2.4 + 3.2, 2.4 + 4.0); c.stroke();
      c.strokeStyle = '#c4201b'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(4.2) * 44, 64 + Math.sin(4.2) * 44); c.stroke();
      c.fillStyle = '#222'; c.beginPath(); c.arc(64, 64, 7, 0, 6.3); c.fill();
    });
  }

  // ---- Materialer ----
  function metal(c, rough, o) { return new T.MeshStandardMaterial(Object.assign({ color: c, metalness: 0.92, roughness: rough == null ? 0.28 : rough, envMapIntensity: 1.25 }, o || {})); }
  function paint(c, o) { return new T.MeshPhysicalMaterial(Object.assign({ color: c, metalness: 0.12, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 1 }, o || {})); }
  function matte(c, o) { return new T.MeshStandardMaterial(Object.assign({ color: c, metalness: 0, roughness: 0.85, envMapIntensity: 0.4 }, o || {})); }
  function rubberMat(c) { return new T.MeshStandardMaterial({ color: c, metalness: 0, roughness: 0.9, envMapIntensity: 0.3, bumpMap: rep(knurlTex(), 12, 12), bumpScale: 0.004 }); }
  function scratched(c, rough) { return metal(c, rough, { bumpMap: rep(scratchTex(), 8, 8), bumpScale: 0.0012 }); }
  function glow(c, i) { return new T.MeshStandardMaterial({ color: new T.Color(c).multiplyScalar(0.35), emissive: c, emissiveIntensity: i == null ? 1 : i, roughness: 0.4, metalness: 0 }); }
  function glass(c, op) { return new T.MeshPhysicalMaterial({ color: c, transparent: true, opacity: op == null ? 0.4 : op, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, depthWrite: false }); }
  function additive(c, map) { return new T.MeshBasicMaterial({ color: c, map: map || glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); }

  // ---- Geometri ----
  function rrect(w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    r = Math.max(0.0005, Math.min(r, w / 2, h / 2));
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // Boks med fasede (avrundede) kanter, sentrert i origo
  function rbox(w, h, d, b, rc) {
    b = Math.min(b, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005);
    const geo = new T.ExtrudeGeometry(rrect(w - 2 * b, h - 2 * b, rc == null ? b * 1.5 : Math.max(0.0005, rc - b)),
      { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 });
    geo.translate(0, 0, -(d / 2 - b));
    return geo;
  }
  // Sideprofil [[z, y], ...] strukket ut i bredden (x), med fasede kanter
  function side(pts, w, b) {
    const s = new T.Shape();
    pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    b = b == null ? 0.008 : b;
    const geo = new T.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3 });
    geo.translate(0, 0, -(w / 2 - b));
    geo.rotateY(-Math.PI / 2);
    return geo;
  }
  // Dreid profil [[radius, z], ...] (z stigende), akse langs z
  function lathe(pts, seg) {
    const geo = new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 28);
    geo.rotateX(Math.PI / 2);
    return geo;
  }
  // Sylinder langs z: radius foran (mot -z), radius bak, lengde
  function cylz(rf, rb, len, seg) {
    const geo = new T.CylinderGeometry(rb, rf, len, seg || 24);
    geo.rotateX(Math.PI / 2);
    return geo;
  }
  function torus(r, t, seg) { return new T.TorusGeometry(r, t, 10, seg || 32); }
  function put(g, geo, material, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }
  function V3(p) { return new T.Vector3(p[0], p[1], p[2]); }
  function tube(g, pts, r, material, seg, closed) {
    const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V3)), seg || 24, r, 10, !!closed);
    const m = new T.Mesh(geo, material); g.add(m); return m;
  }
  function cone(g, a, b, r1, r2, material, seg) {   // avkortet kjegle fra a (radius r1) til b (radius r2)
    const va = V3(a), vb = V3(b), dir = vb.clone().sub(va), len = dir.length();
    const m = new T.Mesh(new T.CylinderGeometry(r2, r1, len, seg || 14), material);
    m.position.copy(va).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    g.add(m); return m;
  }
  function strap(g, a, b, w, t, material) {   // flatt bånd mellom to punkter
    const va = V3(a), vb = V3(b), len = va.distanceTo(vb);
    const m = new T.Mesh(new T.BoxGeometry(w, t, len), material);
    m.position.copy(va).lerp(vb, 0.5); m.lookAt(vb); g.add(m); return m;
  }
  function ball(g, r, material, x, y, z, sx, sy, sz) {
    const m = put(g, new T.SphereGeometry(r, 18, 14), material, x, y, z);
    if (sx) m.scale.set(sx, sy, sz);
    return m;
  }
  function screws(g, material, list) {   // små skruehoder (på begge sider)
    list.forEach(function (p) {
      [-1, 1].forEach(function (s) {
        const m = put(g, new T.CylinderGeometry(0.0085, 0.0085, 0.004, 10), material, p[0] * s, p[1], p[2], 0, 0, Math.PI / 2);
        m.rotation.z = s * Math.PI / 2;
      });
    });
  }

  // ---- Animasjon ----
  function glints(m) { m.userData.glint = true; return m; }
  function spinner(obj, axis, speed) { obj.userData.spin = { axis: axis, speed: speed }; return obj; }
  function pulse(m, base, amp, speed) { ctx.pulses.push({ m: m, base: base, amp: amp, speed: speed, ph: Math.random() * 6 }); return m; }
  function hue(m, off, i) { ctx.hues.push({ m: m, off: off, i: i == null ? 0.6 : i }); return m; }
  function recoil(o, amt) { ctx.recoils.push({ o: o, z0: o.position.z, amt: amt }); return o; }
  function flicker(o, amp) { ctx.flicks.push({ o: o, base: o.scale.y, amp: amp, ph: Math.random() * 6 }); return o; }

  // Kalles hver ramme: pulserende glød, hue-skifte, rekyl og flammer
  function animate(group, t, kick) {
    const u = group.userData;
    (u.pulses || []).forEach(function (p) { p.m.emissiveIntensity = p.base + p.amp * (0.5 + 0.5 * Math.sin(t * p.speed + p.ph)); });
    (u.hues || []).forEach(function (h) { h.m.emissive.setHSL((t * 0.3 + h.off) % 1, 1, 0.5); h.m.emissiveIntensity = h.i; });
    (u.recoils || []).forEach(function (r) { r.o.position.z = r.z0 + (kick || 0) * r.amt; });
    (u.flicks || []).forEach(function (f) { f.o.scale.y = f.base * (1 + f.amp * (0.6 * Math.sin(t * 43 + f.ph) + 0.4 * Math.sin(t * 29 + f.ph * 2))); });
  }

  /* ================================================================== */
  /* Hånd, genser og skjefte                                             */
  /* ================================================================== */
  // Pistolskjefte med grep og avtrekkerbøyle (toppen ved y = -0.05)
  function grip(g, frame, rubber) {
    put(g, side([[-0.055, -0.045], [0.105, -0.045], [0.172, -0.31], [0.07, -0.31]], 0.08, 0.012), frame);
    put(g, side([[-0.028, -0.1], [0.097, -0.1], [0.156, -0.292], [0.083, -0.292]], 0.093, 0.01), rubber);
    const steel = scratched(0x6d7480, 0.35);
    tube(g, [[0, -0.05, -0.095], [0, -0.1, -0.1], [0, -0.132, -0.06], [0, -0.12, 0.0], [0, -0.05, 0.005]], 0.0075, steel, 24);
    put(g, rbox(0.014, 0.05, 0.016, 0.005), steel, 0, -0.095, -0.04, 0.3);
    put(g, new T.CylinderGeometry(0.012, 0.012, 0.096, 10), steel, 0, -0.31, 0.12, 0, 0, Math.PI / 2).scale.set(1, 1, 0.7);
  }

  // Leos høyre hånd rundt skjeftet, med fingre, tommel og strikkegenser
  function hand(g) {
    const skin = new T.MeshStandardMaterial({ color: 0xdc9a74, roughness: 0.6, metalness: 0, envMapIntensity: 0.22 });
    const nail = new T.MeshStandardMaterial({ color: 0xf7cdb4, roughness: 0.25, metalness: 0, envMapIntensity: 0.6 });
    const kn = rep(knitTex(), 9, 4);
    const wool = new T.MeshStandardMaterial({ color: 0xe23a3f, map: kn, bumpMap: kn, bumpScale: 0.012, roughness: 0.96, metalness: 0, envMapIntensity: 0.18 });
    const rb = rep(ribTex(), 18, 1);
    const cuff = new T.MeshStandardMaterial({ color: 0xb02a32, map: rb, bumpMap: rb, bumpScale: 0.01, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 });
    // håndbak
    put(g, rbox(0.106, 0.15, 0.07, 0.028), skin, 0.012, -0.168, 0.178, -0.26);
    ball(g, 0.026, skin, 0.05, -0.1, 0.16, 1.1, 1, 0.9);
    // fire fingre som vikler seg rundt fronten av skjeftet
    [[-0.112, 0.0215], [-0.154, 0.0215], [-0.196, 0.0215], [-0.238, 0.0185]].forEach(function (f) {
      const y = f[0], r = f[1];
      const zf = -0.055 + 0.125 * ((-0.045 - y) / 0.265), zb = 0.105 + 0.065 * ((-0.045 - y) / 0.265);
      tube(g, [[0.056, y, zb + 0.03], [0.058, y, zf + 0.03], [0.054, y, zf - 0.012], [0.02, y, zf - 0.026], [-0.026, y, zf - 0.024], [-0.054, y, zf - 0.008], [-0.058, y + 0.004, zf + 0.026]], r, skin, 28);
      ball(g, r, skin, -0.058, y + 0.004, zf + 0.026);
      put(g, new T.SphereGeometry(r * 0.62, 10, 8), nail, -0.066, y + 0.006, zf + 0.022).scale.set(0.5, 0.95, 1.25);
    });
    // tommelen ligger langs venstre side av våpenet
    tube(g, [[-0.04, -0.125, 0.21], [-0.084, -0.088, 0.13], [-0.092, -0.055, 0.03], [-0.088, -0.038, -0.07]], 0.024, skin, 22);
    ball(g, 0.024, skin, -0.088, -0.038, -0.07);
    put(g, new T.SphereGeometry(0.016, 10, 8), nail, -0.093, -0.03, -0.078).scale.set(0.55, 0.8, 1.5);
    // håndledd, ribbet mansjett og genserarm mot kameraet
    const dir = new T.Vector3(0.035, -0.195, 0.485).normalize();
    const w0 = [0.015, -0.232, 0.222];
    const at = function (d) { return [w0[0] + dir.x * d, w0[1] + dir.y * d, w0[2] + dir.z * d]; };
    cone(g, w0, at(0.07), 0.041, 0.046, skin, 14);
    cone(g, at(0.045), at(0.12), 0.064, 0.064, cuff, 18);
    cone(g, at(0.11), at(0.6), 0.068, 0.1, wool, 18);
    const ring = put(g, torus(0.064, 0.007, 18), cuff, at(0.121)[0], at(0.121)[1], at(0.121)[2]);
    ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir);
  }

  /* ================================================================== */
  /* De åtte våpnene                                                     */
  /* ================================================================== */
  const builders = {
    /* Ballblaster: blå leke-blaster med energitank */
    blaster: function (g) {
      const blue = paint(0x2b6fe0), navy = paint(0x173a8c), white = paint(0xf6f8ff), yellow = paint(0xffcf2e), orange = paint(0xff5a36);
      const dark = scratched(0x232831, 0.4), steel = scratched(0xc9d0da, 0.22);
      put(g, side([[-0.30, -0.02], [-0.27, 0.07], [-0.12, 0.095], [0.06, 0.095], [0.13, 0.07], [0.145, -0.02], [0.11, -0.055], [-0.25, -0.055]], 0.105, 0.013), blue);
      put(g, rbox(0.112, 0.02, 0.34, 0.007), white, 0, 0.058, -0.06);
      put(g, rbox(0.112, 0.01, 0.34, 0.004), orange, 0, 0.036, -0.06);
      for (let i = 0; i < 5; i++) [-1, 1].forEach(function (s) { put(g, rbox(0.006, 0.026, 0.014, 0.002), dark, 0.054 * s, -0.008, -0.2 + i * 0.03); });
      screws(g, steel, [[0.0535, 0.03, 0.1], [0.0535, -0.03, 0.1], [0.0535, 0.03, -0.26]]);
      // løp (glir litt tilbake når man skyter)
      const barrel = new T.Group(); g.add(barrel); recoil(barrel, 0.03);
      put(barrel, cylz(0.05, 0.056, 0.34, 28), yellow, 0, 0.035, -0.4);
      [-0.27, -0.33, -0.39].forEach(function (z) { put(barrel, torus(0.057, 0.009), navy, 0, 0.035, z); });
      put(barrel, cylz(0.063, 0.063, 0.05, 28), steel, 0, 0.035, -0.225);
      put(barrel, lathe([[0.052, -0.65], [0.066, -0.642], [0.074, -0.62], [0.07, -0.595], [0.058, -0.57]], 28), orange, 0, 0.035, 0);
      put(barrel, torus(0.062, 0.008), steel, 0, 0.035, -0.648);
      put(barrel, rbox(0.012, 0.03, 0.02, 0.004), navy, 0, 0.1, -0.5);
      // energitank av glass med lysende kjerne
      const coreM = glow(0x25d6ff, 1.1);
      put(g, cylz(0.024, 0.024, 0.17, 20), coreM, 0, 0.132, -0.04);
      put(g, cylz(0.036, 0.036, 0.18, 28), glass(0x9ff0ff, 0.4), 0, 0.132, -0.04);
      [-0.13, 0.05].forEach(function (z) { put(g, torus(0.037, 0.007), steel, 0, 0.132, z); });
      [-0.07, -0.01].forEach(function (z) { put(g, torus(0.0375, 0.005), steel, 0, 0.132, z); });
      put(g, rbox(0.03, 0.03, 0.05, 0.008), navy, 0, 0.102, -0.04);
      put(g, rbox(0.06, 0.02, 0.02, 0.006), dark, 0, 0.102, 0.11);
      pulse(coreM, 1.0, 0.9, 4);
      grip(g, navy, rubberMat(0x14234f));
      hand(g);
      return -0.66;
    },

    /* Solstråle: gyllen solkanon med roterende solhode */
    sun: function (g) {
      const gold = glints(paint(0xffb81c, { metalness: 0.4, roughness: 0.3 })), copper = scratched(0xe06a10, 0.3), brass = scratched(0xffd24a, 0.2), dark = scratched(0x2b2220, 0.4);
      put(g, side([[-0.28, 0.0], [-0.24, 0.08], [0.0, 0.1], [0.1, 0.085], [0.14, 0.03], [0.13, -0.04], [0.1, -0.055], [-0.24, -0.055]], 0.11, 0.013), gold);
      put(g, rbox(0.114, 0.014, 0.3, 0.005), copper, 0, 0.03, -0.1);
      for (let i = 0; i < 5; i++) put(g, rbox(0.092, 0.05, 0.012, 0.004), copper, 0, 0.122, 0.07 - i * 0.048);
      for (let i = 0; i < 4; i++) [-1, 1].forEach(function (s) { put(g, rbox(0.006, 0.03, 0.02, 0.002), dark, 0.057 * s, -0.008, -0.17 + i * 0.04); });
      put(g, cylz(0.042, 0.05, 0.34, 28), copper, 0, 0.035, -0.4);
      [-0.25, -0.34, -0.43, -0.52].forEach(function (z) { put(g, torus(0.052, 0.01), brass, 0, 0.035, z); });
      put(g, cylz(0.06, 0.06, 0.05, 28), brass, 0, 0.035, -0.225);
      // solvindu av rav
      const coreM = glow(0xffa200, 1.0);
      ball(g, 0.036, coreM, 0, 0.12, -0.115);
      pulse(coreM, 1.0, 0.8, 3);
      put(g, new T.SphereGeometry(0.048, 22, 16, 0, 6.3, 0, 1.7), glass(0xffc860, 0.45), 0, 0.105, -0.115);
      // solhode
      const head = new T.Group(); head.position.set(0, 0.035, -0.66); g.add(head);
      const sunM = glow(0xffd23a, 1.4); sunM.color.setHex(0xffa000); pulse(sunM, 1.3, 0.7, 4);
      ball(head, 0.07, sunM, 0, 0, 0);
      put(head, torus(0.097, 0.008), brass, 0, 0, 0);
      const ringA = new T.Group(), ringB = new T.Group(); head.add(ringA); head.add(ringB);
      const rayA = paint(0xffa31a, { emissive: 0xff7a00, emissiveIntensity: 0.5 }), rayB = paint(0xffe27a, { emissive: 0xffc23a, emissiveIntensity: 0.6 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; put(ringA, new T.ConeGeometry(0.016, 0.1, 6), rayA, Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0, 0, 0, a - Math.PI / 2); }
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.2832; put(ringB, new T.ConeGeometry(0.012, 0.075, 6), rayB, Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0, 0, 0, a - Math.PI / 2); }
      spinner(ringA, 'z', 1.6); spinner(ringB, 'z', -2.6);
      put(head, new T.PlaneGeometry(0.5, 0.5), additive(0xff9a1a), 0, 0, 0.02);
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; cone(g, [Math.cos(a) * 0.04, 0.035 + Math.sin(a) * 0.04, -0.54], [Math.cos(a) * 0.092, 0.035 + Math.sin(a) * 0.092, -0.64], 0.007, 0.007, brass, 8); }
      grip(g, copper, rubberMat(0x6b3a08));
      hand(g);
      return -0.74;
    },

    /* Isblaster: frostet kropp med iskrystaller */
    ice: function (g) {
      const frost = glints(paint(0x8fd0ee, { metalness: 0.1, roughness: 0.25 })), deep = paint(0x3b9fd8), steel = scratched(0xdfeaf2, 0.2);
      const crystal = new T.MeshPhysicalMaterial({ color: 0x86d4f2, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.8, clearcoat: 1, flatShading: true, envMapIntensity: 1.2 });
      const coreM = glow(0x35d0ff, 1.4), snow = matte(0xf4fbff, { roughness: 0.95 });
      put(g, side([[-0.27, -0.01], [-0.2, 0.08], [-0.02, 0.1], [0.1, 0.08], [0.14, 0.0], [0.1, -0.055], [-0.22, -0.055]], 0.11, 0.012), frost);
      put(g, rbox(0.114, 0.03, 0.32, 0.008), deep, 0, -0.03, -0.06);
      // sekskantet krystalløp med lysende kjerne
      put(g, cylz(0.05, 0.056, 0.44, 6), crystal, 0, 0.035, -0.46);
      put(g, cylz(0.021, 0.021, 0.44, 10), coreM, 0, 0.035, -0.46);
      [-0.25, -0.68].forEach(function (z) { put(g, cylz(0.062, 0.062, 0.03, 6), steel, 0, 0.035, z); });
      // krystallklynge på toppen
      [[0.0, 0.1, -0.2, 0.17, 0.03, -0.35], [-0.035, 0.1, -0.1, 0.13, 0.026, -0.15], [0.038, 0.1, -0.12, 0.15, 0.027, 0.05], [0.0, 0.1, 0.0, 0.2, 0.034, 0.5],
        [-0.03, 0.1, 0.07, 0.1, 0.022, 0.3], [0.03, 0.1, -0.28, 0.1, 0.02, -0.6]].forEach(function (s) {
        put(g, new T.ConeGeometry(s[4], s[3], 5), crystal, s[0], s[1] + s[3] / 2 - 0.01, s[2], s[5], 0.4 * s[0] * 30, 0);
      });
      // istapper under løpet
      [[-0.3, 0.09], [-0.37, 0.065], [-0.44, 0.1], [-0.52, 0.07], [-0.6, 0.085]].forEach(function (s) {
        put(g, new T.ConeGeometry(0.014, s[1], 5), crystal, 0, -0.012 - s[1] / 2 + 0.01, s[0], Math.PI);
      });
      [[-0.054, 0.045, -0.15, 0.028], [-0.054, -0.015, 0.06, 0.022], [0.054, 0.03, -0.18, 0.03]].forEach(function (s) {
        ball(g, s[3], snow, s[0], s[1], s[2], 0.1, 0.6, 1.4);
      });
      // krystall på snuten
      const tipC = put(g, new T.OctahedronGeometry(0.07), crystal, 0, 0.035, -0.74); spinner(tipC, 'y', 2.4);
      const tipCore = put(g, new T.OctahedronGeometry(0.035), coreM, 0, 0.035, -0.74); spinner(tipCore, 'y', -3.1);
      put(g, new T.PlaneGeometry(0.34, 0.34), additive(0x7fd8ff), 0, 0.035, -0.74);
      pulse(coreM, 1.1, 1.0, 3.2);
      grip(g, deep, rubberMat(0x15486b));
      hand(g);
      return -0.76;
    },

    /* Rakettkaster: skulderrør med rakettnese, sikte og flamme */
    rocket: function (g) {
      const red = paint(0xe5392f), cream = paint(0xfff4d6), yellow = paint(0xffd23f), white = paint(0xf4f4f4);
      const dark = scratched(0x2a2e38, 0.38), steel = scratched(0xb7bfc9, 0.25);
      put(g, lathe([[0.092, -0.56], [0.098, -0.545], [0.09, -0.53], [0.088, -0.5], [0.088, -0.02], [0.095, 0.0]], 40), red, 0, 0.03, 0);
      const nozzleM = metal(0x30343e, 0.4, { side: T.DoubleSide, bumpMap: rep(scratchTex(), 8, 8), bumpScale: 0.0012 });
      put(g, lathe([[0.097, 0.0], [0.1, 0.03], [0.112, 0.1], [0.12, 0.15]], 40), nozzleM, 0, 0.03, 0);
      put(g, torus(0.12, 0.008), steel, 0, 0.03, 0.15);
      put(g, cylz(0.0895, 0.0895, 0.06, 40), white, 0, 0.03, -0.27);
      [-0.45, -0.1].forEach(function (z) { put(g, cylz(0.0905, 0.0905, 0.03, 40), yellow, 0, 0.03, z); });
      [-0.52, -0.05].forEach(function (z) { put(g, torus(0.092, 0.009), steel, 0, 0.03, z); });
      // raketten stikker ut foran
      put(g, lathe([[0.0, -0.86], [0.026, -0.84], [0.05, -0.8], [0.068, -0.74], [0.079, -0.68], [0.084, -0.62], [0.084, -0.54]], 36), cream, 0, 0.03, 0);
      put(g, lathe([[0.0, -0.86], [0.026, -0.84], [0.042, -0.815], [0.047, -0.8]], 24), red, 0, 0.03, 0);
      put(g, cylz(0.085, 0.085, 0.022, 36), red, 0, 0.03, -0.64);
      // sikte med linse
      put(g, rbox(0.044, 0.03, 0.13, 0.009), dark, 0, 0.134, -0.2);
      put(g, cylz(0.024, 0.024, 0.15, 20), dark, 0, 0.167, -0.2);
      const lens = glow(0x7dffb0, 0.9); put(g, cylz(0.02, 0.02, 0.006, 20), lens, 0, 0.167, -0.275); pulse(lens, 0.8, 0.5, 2);
      put(g, torus(0.026, 0.005), steel, 0, 0.167, -0.275);
      put(g, torus(0.026, 0.005), steel, 0, 0.167, -0.125);
      // håndtak foran
      put(g, rbox(0.05, 0.14, 0.05, 0.015), rubberMat(0x2a2a2a), 0, -0.14, -0.3);
      put(g, rbox(0.06, 0.03, 0.09, 0.01), dark, 0, -0.065, -0.3);
      // flamme bak
      const flame = new T.Group(); flame.position.set(0, 0.03, 0.15); g.add(flame);
      const f1 = put(flame, new T.ConeGeometry(0.1, 0.3, 14), additive(0xff6a1a, glowTex()), 0, 0.15, 0, 0, 0, 0);
      const outer = put(flame, new T.ConeGeometry(0.075, 0.26, 14), new T.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false }), 0, 0.13, 0);
      const inner = put(flame, new T.ConeGeometry(0.045, 0.19, 12), new T.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }), 0, 0.095, 0);
      f1.visible = false;
      flame.rotation.x = Math.PI / 2;
      flicker(outer, 0.18); flicker(inner, 0.25);
      grip(g, red, rubberMat(0x2a1a18));
      hand(g);
      return -0.86;
    },

    /* Appelsinkanon: saftig appelsin med blader, messing og trykkmåler */
    cannon: function (g) {
      const peel = new T.MeshPhysicalMaterial({ color: 0xf06a00, roughness: 0.55, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.9, bumpMap: rep(dimpleTex(), 10, 5), bumpScale: 0.006 });
      const peel2 = new T.MeshPhysicalMaterial({ color: 0xf47a08, roughness: 0.5, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.9, bumpMap: rep(dimpleTex(), 14, 3), bumpScale: 0.005, side: T.DoubleSide });
      const brass = scratched(0xe2b24a, 0.24), leafM = paint(0x3fae3a, { roughness: 0.45 }), stem = matte(0x6a4a1c, { roughness: 0.8 });
      ball(g, 0.13, peel, 0, 0, 0, 1, 0.95, 1.3);
      put(g, lathe([[0.13, -0.66], [0.121, -0.64], [0.1, -0.6], [0.078, -0.5], [0.065, -0.4], [0.064, -0.3], [0.085, -0.2]], 40), peel2, 0, 0.02, 0);
      put(g, torus(0.131, 0.013), brass, 0, 0.02, -0.655);
      put(g, torus(0.083, 0.011), brass, 0, 0.02, -0.5);
      put(g, torus(0.069, 0.011), brass, 0, 0.02, -0.36);
      for (let i = 0; i < 10; i++) { const a = i * 0.6283; ball(g, 0.0075, brass, Math.cos(a) * 0.092, 0.02 + Math.sin(a) * 0.092, -0.5); }
      // stilk og blader
      put(g, new T.CylinderGeometry(0.012, 0.016, 0.05, 8), stem, 0, 0.158, -0.02);
      const leaf = function (x, z, ry, len) {
        const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.05, len * 0.45, 0, len); s.quadraticCurveTo(-0.05, len * 0.45, 0, 0);
        const m = put(g, new T.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), leafM, x, 0.17, z, -1.25, ry, 0);
        return m;
      };
      leaf(0.01, -0.02, 0.3, 0.13); leaf(-0.01, -0.02, -0.5, 0.115); leaf(0, -0.015, 2.7, 0.1);
      // trykkmåler på venstre side
      const faceM = new T.MeshStandardMaterial({ map: gaugeFace(), roughness: 0.3, metalness: 0, envMapIntensity: 0.6 });
      put(g, new T.CylinderGeometry(0.042, 0.042, 0.024, 28), [brass, faceM, brass], -0.145, 0.04, -0.03, 0, 0, Math.PI / 2);
      put(g, new T.CylinderGeometry(0.044, 0.044, 0.006, 28), glass(0xffffff, 0.2), -0.159, 0.04, -0.03, 0, 0, Math.PI / 2);
      tube(g, [[-0.14, 0.0, -0.03], [-0.15, -0.06, -0.01], [-0.11, -0.1, 0.05], [-0.08, -0.1, 0.1]], 0.008, matte(0x222222, { roughness: 0.5 }), 18);
      grip(g, paint(0xc96a00), rubberMat(0x4a2a08));
      hand(g);
      return -0.68;
    },

    /* Regnbuekanon: perlemor med regnbuebue, glødende ringer og stjerne */
    rainbow: function (g) {
      const pearl = paint(0xfdfdff, { roughness: 0.25, metalness: 0.1 }), dark = scratched(0x8a7aa8, 0.3), steel = scratched(0xe7e3f2, 0.2);
      put(g, side([[-0.27, -0.01], [-0.23, 0.075], [-0.02, 0.1], [0.1, 0.08], [0.14, 0.01], [0.1, -0.055], [-0.22, -0.055]], 0.11, 0.013), pearl);
      RB.forEach(function (c, i) { [-1, 1].forEach(function (s) { put(g, rbox(0.006, 0.011, 0.26, 0.002), paint(c, { emissive: c, emissiveIntensity: 0.25 }), 0.056 * s, 0.065 - i * 0.0125, -0.07); }); });
      // løp av seks fargede ringer
      RB.forEach(function (c, i) {
        const m = paint(c, { roughness: 0.25, emissive: c, emissiveIntensity: 0.3 });
        put(g, cylz(0.052, 0.052, 0.062, 28), m, 0, 0.035, -0.31 - i * 0.07);
        put(g, torus(0.055, 0.006), steel, 0, 0.035, -0.28 - i * 0.07);
      });
      put(g, lathe([[0.052, -0.76], [0.07, -0.745], [0.078, -0.72], [0.072, -0.7], [0.056, -0.69]], 28), pearl, 0, 0.035, 0);
      put(g, torus(0.07, 0.008), steel, 0, 0.035, -0.758);
      // regnbuebue på toppen
      RB.forEach(function (c, i) {
        const m = paint(c, { roughness: 0.2, emissive: c, emissiveIntensity: 0.4 });
        put(g, new T.TorusGeometry(0.04 + i * 0.0105, 0.0072, 10, 32, Math.PI), m, 0, 0.09, -0.06);
      });
      [-0.0925, 0.0925].forEach(function (x) { [[0, 0], [0.028, 0.012], [-0.028, 0.012]].forEach(function (o) { ball(g, 0.026, matte(0xffffff, { roughness: 0.9 }), x + o[0] * 0.8, 0.09 + o[1], -0.06); }); });
      // gullstjerne som snurrer
      const starS = new T.Shape();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.03 : 0.07; if (i) starS.lineTo(Math.cos(a) * r, Math.sin(a) * r); else starS.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const starM = metal(0xffd23f, 0.2, { emissive: 0xffa000, emissiveIntensity: 0.4 }); hue(starM, 0.1, 0.35);
      const starG = new T.Group(); starG.position.set(0, 0.235, -0.06); g.add(starG);
      put(starG, new T.ExtrudeGeometry(starS, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }), starM, 0, 0, -0.007);
      spinner(starG, 'y', 3.2);
      put(g, new T.PlaneGeometry(0.28, 0.28), additive(0xffe27a), 0, 0.235, -0.06);
      put(g, rbox(0.016, 0.06, 0.016, 0.004), steel, 0, 0.18, -0.06);
      put(g, rbox(0.07, 0.025, 0.02, 0.006), dark, 0, 0.108, 0.1);
      grip(g, paint(0x8a4bd1), rubberMat(0x3b1f66));
      hand(g);
      return -0.76;
    },

    /* Gullpistolen: ornamentert gull med snurrende mynt og juveler */
    gold: function (g) {
      const gm = new T.MeshStandardMaterial({ color: 0xd6a01c, metalness: 1, roughness: 0.3, envMapIntensity: 1.0, bumpMap: rep(engraveTex(), 12, 12), bumpScale: 0.00016 });
      glints(gm);
      const gold2 = glints(metal(0xf0c040, 0.22, { envMapIntensity: 1.2 })), ebony = paint(0x1a1210, { roughness: 0.35 }), dark = scratched(0x3a2a10, 0.4);
      // sleide og ramme
      put(g, side([[-0.255, 0.0], [-0.235, 0.075], [-0.1, 0.09], [0.1, 0.09], [0.135, 0.06], [0.13, -0.01], [0.115, -0.015], [-0.07, -0.015], [-0.07, -0.055], [0.11, -0.055], [0.135, -0.03], [-0.22, -0.055]], 0.112, 0.012), gm);
      put(g, rbox(0.116, 0.03, 0.2, 0.006), gold2, 0, 0.0, -0.06);
      // tannet bakstykke og utkastervindu
      for (let i = 0; i < 7; i++) put(g, rbox(0.12, 0.07, 0.006, 0.002), gold2, 0, 0.045, 0.045 + i * 0.011);
      put(g, rbox(0.006, 0.03, 0.09, 0.002), dark, 0.058, 0.055, -0.06);
      put(g, rbox(0.006, 0.03, 0.09, 0.002), dark, -0.058, 0.055, -0.06);
      // løp med rib og siktepunkter
      const barrel = new T.Group(); g.add(barrel); recoil(barrel, 0.03);
      put(barrel, cylz(0.042, 0.045, 0.3, 8), gm, 0, 0.03, -0.35);
      put(barrel, rbox(0.016, 0.014, 0.3, 0.004), gold2, 0, 0.082, -0.35);
      put(barrel, rbox(0.012, 0.028, 0.018, 0.004), gold2, 0, 0.1, -0.48);
      put(barrel, lathe([[0.04, -0.54], [0.052, -0.535], [0.052, -0.52], [0.045, -0.5]], 8), gold2, 0, 0.03, 0);
      [-0.22, -0.3, -0.38].forEach(function (z) { put(barrel, torus(0.048, 0.008), gold2, 0, 0.03, z); });
      put(g, rbox(0.02, 0.026, 0.02, 0.005), gold2, 0, 0.103, 0.11);
      // juveler
      const ruby = new T.MeshPhysicalMaterial({ color: 0xd01040, emissive: 0xff1a50, emissiveIntensity: 0.8, roughness: 0.06, metalness: 0, clearcoat: 1, flatShading: true });
      put(g, new T.OctahedronGeometry(0.03), ruby, 0, 0.115, -0.04, 0, 0.5, 0).scale.set(1, 0.8, 1.2);
      pulse(ruby, 0.8, 0.9, 3);
      // snurrende mynt på venstre side
      const coinHolder = new T.Group(); coinHolder.position.set(-0.092, 0.02, -0.04);
      const coinM = new T.MeshStandardMaterial({ map: coinTex(), metalness: 0.85, roughness: 0.28, envMapIntensity: 1.4 }); glints(coinM);
      const edgeM = glints(metal(0xe0a82a, 0.22));
      put(coinHolder, new T.CylinderGeometry(0.068, 0.068, 0.014, 32), [edgeM, coinM, coinM], 0, 0, 0, 0, 0, Math.PI / 2);
      put(coinHolder, torus(0.066, 0.005, 32), gold2, 0.0, 0, 0, 0, Math.PI / 2, 0);
      spinner(coinHolder, 'y', 2.6); g.add(coinHolder);
      put(g, rbox(0.012, 0.012, 0.012, 0.003), gold2, -0.07, 0.02, -0.04);
      const emerald = new T.MeshPhysicalMaterial({ color: 0x14a05a, emissive: 0x16c46a, emissiveIntensity: 0.35, roughness: 0.06, metalness: 0, clearcoat: 1, flatShading: true });
      [[-0.1, 0.0], [-0.07, 0.0]].forEach(function (p, i) { put(g, new T.OctahedronGeometry(0.014), emerald, -0.0475 - 0.0, -0.12 - i * 0.07, 0.115 + i * 0.03); });
      pulse(emerald, 0.35, 0.3, 2.4);
      grip(g, gm, paint(0x1a1210, { roughness: 0.4 }));
      hand(g);
      return -0.58;
    },

    /* Steinslynge: tregaffel med lærvrang, lærbånd og stein */
    sling: function (g) {
      const woodM = new T.MeshStandardMaterial({ color: 0xc58a4e, map: rep(woodTex(), 2, 1), roughness: 0.72, metalness: 0, envMapIntensity: 0.45 });
      const leather = new T.MeshStandardMaterial({ color: 0x5a3818, roughness: 0.75, metalness: 0, envMapIntensity: 0.3, bumpMap: rep(scratchTex(), 3, 3), bumpScale: 0.002 });
      const cord = matte(0xd8c8a0, { roughness: 0.9 }), steel = scratched(0xaab0ba, 0.3), band = new T.MeshStandardMaterial({ color: 0x3a2518, roughness: 0.55, metalness: 0, envMapIntensity: 0.4 });
      // håndtak (trestamme) og to gafler
      cone(g, [0, -0.23, 0.12], [0, 0.1, -0.28], 0.043, 0.036, woodM, 16);
      ball(g, 0.041, woodM, 0, 0.1, -0.28);
      tube(g, [[0, 0.1, -0.28], [-0.035, 0.15, -0.32], [-0.085, 0.215, -0.365], [-0.115, 0.275, -0.425]], 0.028, woodM, 22);
      tube(g, [[0, 0.1, -0.28], [0.035, 0.15, -0.32], [0.085, 0.215, -0.365], [0.115, 0.275, -0.425]], 0.028, woodM, 22);
      [[-0.115, 0.275, -0.425], [0.115, 0.275, -0.425]].forEach(function (p) {
        ball(g, 0.028, woodM, p[0], p[1], p[2]);
        put(g, torus(0.03, 0.007, 16), steel, p[0], p[1] - 0.012, p[2], 0.6, p[0] > 0 ? -0.3 : 0.3, 0);
      });
      // lærvrang med snor
      cone(g, [0, -0.17, 0.073], [0, -0.04, -0.07], 0.05, 0.048, leather, 18);
      for (let i = 0; i < 6; i++) { const t = i / 5, p = [0, -0.165 + t * 0.12, 0.068 - t * 0.138]; put(g, torus(0.0505, 0.0045, 18), cord, p[0], p[1], p[2], 0.87, 0, 0); }
      // strikk, lærlomme og stein
      strap(g, [-0.115, 0.275, -0.425], [-0.045, 0.18, -0.12], 0.018, 0.008, band);
      strap(g, [0.115, 0.275, -0.425], [0.045, 0.18, -0.12], 0.018, 0.008, band);
      const pouch = new T.Group(); g.add(pouch);
      ball(pouch, 0.065, leather, 0, 0.19, -0.115, 1.25, 0.42, 1.0);
      put(pouch, torus(0.062, 0.005, 24), cord, 0, 0.196, -0.115, Math.PI / 2, 0, 0).scale.set(1.2, 1, 1);
      const stone = new T.IcosahedronGeometry(0.052, 1), pa = stone.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const k = 1 + 0.16 * Math.sin(x * 61 + y * 37) * Math.cos(z * 53 - x * 29) + 0.07 * Math.sin(y * 113 + z * 71);
        pa.setXYZ(i, x * k, y * k * 0.92, z * k);
      }
      stone.computeVertexNormals();
      const rock = new T.MeshStandardMaterial({ color: 0x9a9da4, roughness: 0.92, metalness: 0, flatShading: false, envMapIntensity: 0.3, bumpMap: rep(scratchTex(), 2, 2), bumpScale: 0.003 });
      put(pouch, stone, rock, 0, 0.225, -0.118);
      g.userData.tipY = 0.22;
      hand(g);
      return -0.5;
    }
  };

  function disposeTree(o) {
    o.traverse(function (n) {
      if (n.geometry) n.geometry.dispose();
      if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) {
        ['map', 'bumpMap', 'emissiveMap'].forEach(function (k) { if (m[k]) m[k].dispose(); });
        m.dispose();
      });
    });
  }

  // Bygger våpenet inn i gruppen (fjerner det gamle). Returnerer mynningsblitsen.
  // group.userData.spin = roterende deler, .glint = glitrende materialer, .pulses/.hues/.recoils/.flicks = animasjon (se animate)
  function build(group, id) {
    while (group.children.length) { const o = group.children[0]; group.remove(o); disposeTree(o); }
    const w = byId(id);
    ctx = { pulses: [], hues: [], recoils: [], flicks: [] };
    group.userData.tipY = undefined;
    const tipZ = builders[w.build](group);
    const tipY = group.userData.tipY == null ? 0.04 : group.userData.tipY;
    // Munningsblink: stjerne + glød i to kryssede plan og en hvit kjerne
    const fm = additive(w.flash, flareTex());
    const flash = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), fm);
    const side2 = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), fm); side2.rotation.y = Math.PI / 2; flash.add(side2);
    const core = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
    flash.add(core);
    flash.position.set(0, tipY, tipZ - 0.05);
    flash.visible = false;
    group.add(flash);
    const spins = [], glintMats = [];
    group.traverse(function (o) {
      if (o.userData && o.userData.spin) spins.push(o);
      const ms = o.isMesh && o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(function (m) { if (m.userData && m.userData.glint && glintMats.indexOf(m) === -1) glintMats.push(m); });
    });
    group.userData.spin = spins;
    group.userData.glint = glintMats;
    group.userData.pulses = ctx.pulses; group.userData.hues = ctx.hues; group.userData.recoils = ctx.recoils; group.userData.flicks = ctx.flicks;
    ctx = null;
    return flash;
  }

  let shotCounter = 0;
  function tracerColor(w) {
    if (w.tracer === 'rainbow') {
      shotCounter++;
      return new THREE.Color().setHSL((shotCounter * 0.17) % 1, 1, 0.6).getHex();
    }
    return w.tracer;
  }

  root.Weapons = { list: LIST, byId: byId, forType: forType, build: build, animate: animate, tracerColor: tracerColor, RAINBOW: RB };
})(window);
