/* Leo og Mattesauene – 3D-skytespill i nettleseren (Three.js r128) */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  if (typeof THREE === 'undefined') {
    $('menu').classList.add('hidden');
    $('loaderror').classList.remove('hidden');
    return;
  }

  /* ------------------------------------------------------------------ */
  /* Konstanter                                                          */
  /* ------------------------------------------------------------------ */
  const ARENA = 20;               // halv bredde på brettet
  const EYE = 1.7;                // øyehøyde
  const PLAYER_R = 0.45;
  const TOTAL = MathGen.ROUND_LENGTH;
  const SPAWN = { x: 0, z: ARENA - 4 };
  const TARGET = { x: 0, y: 5.5, z: -3.5, r: 1.9 };   // blinken henger over appelsinene på skytebanen
  // Skytebane for delestykker
  const RANGE = { playerZ: 12.6, counterZ: 11.3, tierZ0: 3, tierDZ: 1.7, tierH0: 0.8, tierDH: 0.6, spacing: 1.35, perRow: 10 };
  // Nettbrett/telefon: litt lettere grafikk
  const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  /* ------------------------------------------------------------------ */
  /* Renderer, scener, kamera                                            */
  /* ------------------------------------------------------------------ */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
  } catch (e) {
    $('menu').classList.add('hidden');
    $('loaderrorText').textContent = 'Nettleseren din klarer ikke å vise 3D (WebGL). Prøv en annen nettleser, f.eks. Chrome.';
    $('loaderror').classList.remove('hidden');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const SKY = 0xbfe3ff;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 30, 120);

  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 400);
  camera.rotation.order = 'YXZ';

  const gunScene = new THREE.Scene();
  const gunCam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    // Hold iPaden gjerne på tvers, men i høydeformat åpner vi synsfeltet litt
    camera.fov = aspect >= 1.33 ? 75
      : Math.min(105, (180 / Math.PI) * 2 * Math.atan(Math.tan(75 * Math.PI / 360) * 1.33 / aspect));
    camera.aspect = aspect; camera.updateProjectionMatrix();
    gunCam.aspect = w / h; gunCam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  /* ------------------------------------------------------------------ */
  /* Hjelpere                                                            */
  /* ------------------------------------------------------------------ */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const wrand = mulberry32(20241127); // fast seed = samme brett hver gang
  function wr(a, b) { return a + wrand() * (b - a); }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------ */
  /* Lys                                                                 */
  /* ------------------------------------------------------------------ */
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6f9a4a, 0.85));
  const sun = new THREE.DirectionalLight(0xfff0cc, 0.8);
  sun.position.set(22, 38, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
  sun.shadow.camera.left = -34; sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34; sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 5; sun.shadow.camera.far = 100;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  /* ------------------------------------------------------------------ */
  /* Verden                                                              */
  /* ------------------------------------------------------------------ */
  const obstacles = [];   // {x,z,r,h} – sylindere man ikke kan gå gjennom / skyte gjennom
  const arenaProps = new THREE.Group();   // trær, steiner og høyballer inne på brettet (skjules på skytebanen)
  scene.add(arenaProps);
  let rangeMode = false;
  function solids() { return rangeMode ? [] : obstacles; }

  function buildGround() {
    const tex = canvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = '#5fa83c'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(40,110,30,0.35)' : 'rgba(150,215,90,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 5); ctx.stroke();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(50, 50);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240),
      new THREE.MeshLambertMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Lyse flekker for variasjon
    const patchMat = new THREE.MeshLambertMaterial({ color: 0x7fc24f, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 14; i++) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(wr(2, 5), 20), patchMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(wr(-ARENA, ARENA), 0.02, wr(-ARENA, ARENA));
      p.receiveShadow = true;
      scene.add(p);
    }
  }

  function buildFence() {
    const half = ARENA + 0.6;
    const wood = new THREE.MeshLambertMaterial({ color: 0xb98a55 });
    const postGeo = new THREE.BoxGeometry(0.2, 1.3, 0.2);
    const sides = [
      { x: 0, z: -half, ry: 0 }, { x: 0, z: half, ry: 0 },
      { x: -half, z: 0, ry: Math.PI / 2 }, { x: half, z: 0, ry: Math.PI / 2 }
    ];
    sides.forEach(function (s) {
      [0.45, 0.95].forEach(function (y) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.12, 0.08), wood);
        rail.position.set(s.x, y, s.z); rail.rotation.y = s.ry; rail.castShadow = true;
        scene.add(rail);
      });
      for (let i = -half; i <= half + 0.01; i += 2) {
        const post = new THREE.Mesh(postGeo, wood);
        if (s.ry === 0) post.position.set(i, 0.65, s.z); else post.position.set(s.x, 0.65, i);
        post.castShadow = true;
        scene.add(post);
      }
    });
  }

  function buildHills() {
    const mats = [0x5d9a55, 0x4f8a64, 0x6b8f8f, 0x7a95a8];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + wr(-0.1, 0.1);
      const d = wr(80, 105);
      const h = wr(14, 34), r = wr(18, 32);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshPhongMaterial({ color: mats[i % mats.length], flatShading: true, shininess: 0 }));
      hill.position.set(Math.cos(a) * d, h / 2 - 1, Math.sin(a) * d);
      hill.rotation.y = wr(0, 6);
      scene.add(hill);
      if (h > 26) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, h * 0.28, 7),
          new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 0 }));
        cap.position.set(hill.position.x, h - h * 0.14 - 1, hill.position.z);
        scene.add(cap);
      }
    }
  }

  const clouds = [];
  function buildClouds() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const n = 4 + Math.floor(wr(0, 3));
      for (let j = 0; j < n; j++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(wr(3, 6), 10, 8), mat);
        s.position.set(j * 4.2 - n * 2, wr(-1, 1.5), wr(-2, 2));
        s.scale.y = 0.6;
        g.add(s);
      }
      g.position.set(wr(-110, 110), wr(38, 55), wr(-110, 60));
      scene.add(g);
      clouds.push(g);
    }
  }

  function placeFreely(r, extraGap) {
    for (let k = 0; k < 400; k++) {
      const x = wr(-ARENA + 2.5, ARENA - 2.5), z = wr(-ARENA + 2.5, ARENA - 2.5);
      if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 5) continue;
      if (Math.abs(x - TARGET.x) < 6.5 && z < -ARENA + 8) continue;
      if (Math.abs(x) < 3.2) continue; // åpen sti fra start til blinken
      let ok = true;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (Math.hypot(x - o.x, z - o.z) < r + o.r + extraGap) { ok = false; break; }
      }
      if (ok) return { x: x, z: z };
    }
    return null;
  }

  function buildObstacles() {
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
    const greens = [0x2f7a3a, 0x3a8a43, 0x276b34].map(function (c) { return new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 0 }); });
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.38, 1.6, 8);
    const cone1 = new THREE.ConeGeometry(1.8, 2.4, 8);
    const cone2 = new THREE.ConeGeometry(1.4, 2.1, 8);
    const cone3 = new THREE.ConeGeometry(0.95, 1.9, 8);

    function addTree(x, z, s, solid) {
      const g = new THREE.Group();
      const t = new THREE.Mesh(trunkGeo, trunkMat); t.position.y = 0.8; g.add(t);
      const m = greens[Math.floor(wr(0, 3))];
      [[cone1, 2.5], [cone2, 3.9], [cone3, 5.1]].forEach(function (c) {
        const cm = new THREE.Mesh(c[0], m); cm.position.y = c[1]; g.add(cm);
      });
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = wr(0, 6);
      if (solid) { arenaProps.add(g); obstacles.push({ x: x, z: z, r: 0.95 * s, h: 5.5 * s }); } else scene.add(g);
    }

    for (let i = 0; i < 9; i++) { const p = placeFreely(1, 3.5); if (p) addTree(p.x, p.z, wr(0.9, 1.3), true); }

    // Trær utenfor gjerdet (kun pynt)
    for (let i = 0; i < 40; i++) {
      const a = wr(0, Math.PI * 2), d = wr(ARENA + 5, ARENA + 38);
      addTree(Math.cos(a) * d * 1.0, Math.sin(a) * d * 1.0, wr(1.1, 1.9), false);
    }

    const rockMat = new THREE.MeshPhongMaterial({ color: 0x8d9097, flatShading: true, shininess: 0 });
    for (let i = 0; i < 6; i++) {
      const p = placeFreely(1.2, 3);
      if (!p) continue;
      const s = wr(0.9, 1.3);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
      rock.scale.set(1.2 * s, 0.8 * s, s);
      rock.position.set(p.x, 0.5 * s, p.z); rock.rotation.set(wr(0, 3), wr(0, 6), wr(0, 3));
      rock.castShadow = true; rock.receiveShadow = true;
      arenaProps.add(rock);
      obstacles.push({ x: p.x, z: p.z, r: 1.1 * s, h: 1.1 * s });
    }

    const baleMat = new THREE.MeshLambertMaterial({ color: 0xe3b948 });
    const baleGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.3, 18);
    for (let i = 0; i < 5; i++) {
      const p = placeFreely(1.1, 3);
      if (!p) continue;
      const bale = new THREE.Mesh(baleGeo, baleMat);
      bale.rotation.z = Math.PI / 2; bale.rotation.y = wr(0, 3);
      bale.position.set(p.x, 0.95, p.z);
      bale.castShadow = true; bale.receiveShadow = true;
      arenaProps.add(bale);
      obstacles.push({ x: p.x, z: p.z, r: 1.15, h: 1.9 });
    }
  }

  function buildFlowers() {
    const geo = new THREE.SphereGeometry(0.09, 6, 5);
    const mats = [0xffffff, 0xffe45c, 0xff7aa8, 0xb48cff].map(function (c) { return new THREE.MeshBasicMaterial({ color: c }); });
    for (let i = 0; i < 160; i++) {
      const f = new THREE.Mesh(geo, mats[i % mats.length]);
      f.position.set(wr(-ARENA - 1, ARENA + 1), 0.14, wr(-ARENA - 1, ARENA + 1));
      scene.add(f);
    }
  }

  function buildBarn() {
    const g = new THREE.Group();
    const red = new THREE.MeshLambertMaterial({ color: 0xb8322b });
    const white = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 9), red);
    body.position.y = 3; g.add(body);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 9.4, 3),
      new THREE.MeshLambertMaterial({ color: 0x4a3b36 }));
    roof.rotation.x = -Math.PI / 2; roof.rotation.z = 0;
    roof.scale.set(1, 1, 0.55);
    roof.position.y = 6.4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.2, 0.2), white);
    door.position.set(0, 2.1, 4.55); g.add(door);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 0.25), red);
    cross.position.set(0, 2.1, 4.7); cross.rotation.z = 0.8; g.add(cross);
    const cross2 = cross.clone(); cross2.rotation.z = -0.8; g.add(cross2);
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    g.position.set(-ARENA - 14, 0, -6); g.rotation.y = Math.PI / 2;
    scene.add(g);
  }

  buildGround(); buildFence(); buildHills(); buildClouds(); buildObstacles(); buildFlowers(); buildBarn();

  /* ---------------- Blinken «Svaret er avgitt» ---------------- */
  const targetGroup = new THREE.Group();
  const targetBoard = new THREE.Group();
  (function buildTarget() {
    const tex = canvasTex(512, 512, function (ctx, w, h) {
      const cx = w / 2, cy = h / 2;
      const cols = ['#e53935', '#ffffff', '#e53935', '#ffffff', '#e53935'];
      for (let i = 0; i < cols.length; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath(); ctx.arc(cx, cy, cx - i * 46, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.fill();
      // Skiltbånd med tekst
      ctx.fillStyle = '#1b2a6b';
      roundRect(ctx, 28, cy - 62, w - 56, 124, 26); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 62px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('Svaret er', cx, cy - 22);
      ctx.fillText('avgitt', cx, cy + 34);
    });
    const face = new THREE.Mesh(new THREE.CircleGeometry(TARGET.r, 48),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    targetBoard.add(face);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(TARGET.r, 0.12, 10, 48),
      new THREE.MeshLambertMaterial({ color: 0x8a5a2b }));
    targetBoard.add(frame);
    targetBoard.position.set(TARGET.x, TARGET.y, TARGET.z);
    targetBoard.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    targetGroup.add(targetBoard);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, TARGET.y, 8),
      new THREE.MeshLambertMaterial({ color: 0x8a5a2b }));
    pole.position.set(TARGET.x, TARGET.y / 2, TARGET.z - 0.15);
    pole.castShadow = true;
    targetGroup.add(pole);
    targetGroup.visible = false;
    scene.add(targetGroup);
  })();

  /* ---------------- Skytebane (vises bare i delestykker) ---------------- */
  const rangeGroup = new THREE.Group();
  const rangeTiers = [];
  (function buildRange() {
    const wood = new THREE.MeshLambertMaterial({ color: 0xb9884f });
    const woodLight = new THREE.MeshLambertMaterial({ color: 0xdcb67d });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const add = function (mesh, x, y, z, parent) {
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || rangeGroup).add(mesh); return mesh;
    };
    // Trapper med hyller (en per rad appelsiner)
    for (let i = 0; i < 3; i++) {
      const h = RANGE.tierH0 + i * RANGE.tierDH;
      const tier = new THREE.Group();
      tier.position.z = RANGE.tierZ0 - i * RANGE.tierDZ;
      add(new THREE.Mesh(new THREE.BoxGeometry(15.2, h, 1.5), wood), 0, h / 2, 0, tier);
      add(new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.07, 1.65), woodLight), 0, h + 0.035, 0, tier);
      rangeGroup.add(tier);
      rangeTiers.push(tier);
    }
    // Skuddbenk der Leo står
    add(new THREE.Mesh(new THREE.BoxGeometry(16, 0.95, 0.5), wood), 0, 0.475, RANGE.counterZ);
    add(new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.08, 0.95), woodLight), 0, 0.99, RANGE.counterZ);
    [-7.6, 7.6].forEach(function (x) { add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), wood), x, 1.1, RANGE.counterZ); });
    // Banelinjer
    [-7.6, 7.6].forEach(function (x) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.15, RANGE.counterZ - RANGE.tierZ0), white);
      line.rotation.x = -Math.PI / 2; line.position.set(x, 0.03, (RANGE.counterZ + RANGE.tierZ0) / 2);
      rangeGroup.add(line);
    });
    rangeGroup.visible = false;
    scene.add(rangeGroup);
  })();

  function setRangeMode(on, rows) {
    rangeMode = on;
    arenaProps.visible = !on;
    rangeGroup.visible = on;
    if (on) rangeTiers.forEach(function (t, i) { t.visible = i < (rows || 3); });
  }


  /* ------------------------------------------------------------------ */
  /* Tallbobler                                                          */
  /* ------------------------------------------------------------------ */
  const BUBBLE_STYLES = {
    normal:   { fill: '#ffffff', text: '#1b2a49', border: '#2f6fed' },
    wrong:    { fill: '#ffd9d9', text: '#b00020', border: '#e53935' },
    selected: { fill: '#2f6fed', text: '#ffffff', border: '#ffffff' },
    correct:  { fill: '#c9f7c4', text: '#0b6b1d', border: '#25a431' },
    hint:     { fill: '#fff2a8', text: '#7a4a00', border: '#ff9d00' }
  };

  function makeBubble(value) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    const b = { canvas: canvas, tex: tex, sprite: sprite, text: String(value), style: '' };
    setBubbleStyle(b, 'normal');
    return b;
  }
  function setBubbleStyle(b, style) {
    if (b.style === style) return;
    b.style = style;
    const s = BUBBLE_STYLES[style];
    const ctx = b.canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    roundRect(ctx, 8, 8, 240, 112, 34);
    ctx.fillStyle = s.fill; ctx.fill();
    ctx.lineWidth = 9; ctx.strokeStyle = s.border; ctx.stroke();
    ctx.fillStyle = s.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const len = b.text.length;
    ctx.font = '900 ' + (len >= 4 ? 64 : len === 3 ? 76 : 88) + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(b.text, 128, 68);
    b.tex.needsUpdate = true;
  }

  /* ------------------------------------------------------------------ */
  /* Sauer og appelsiner                                                 */
  /* ------------------------------------------------------------------ */
  const sheepGeo = {
    body: new THREE.SphereGeometry(0.55, 14, 10),
    puff: new THREE.SphereGeometry(0.3, 8, 6),
    head: new THREE.SphereGeometry(0.24, 10, 8),
    ear: new THREE.BoxGeometry(0.2, 0.07, 0.12),
    eye: new THREE.SphereGeometry(0.06, 6, 5),
    pupil: new THREE.SphereGeometry(0.03, 5, 4),
    leg: new THREE.CylinderGeometry(0.06, 0.05, 0.5, 6)
  };
  const sheepMat = {
    wool: new THREE.MeshLambertMaterial({ color: 0xf7f4ec }),
    dark: new THREE.MeshLambertMaterial({ color: 0x3b3b40 }),
    white: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    black: new THREE.MeshBasicMaterial({ color: 0x000000 })
  };

  function buildSheepModel() {
    const m = new THREE.Group();
    const body = new THREE.Mesh(sheepGeo.body, sheepMat.wool);
    body.scale.set(0.95, 0.85, 1.3); body.position.y = 0.88; m.add(body);
    const puffs = [[0.35, 1.05, 0.3], [-0.35, 1.05, 0.3], [0, 1.2, 0], [0.38, 1.0, -0.35], [-0.38, 1.0, -0.35], [0, 1.1, -0.55], [0, 1.1, 0.5]];
    puffs.forEach(function (p) {
      const pf = new THREE.Mesh(sheepGeo.puff, sheepMat.wool);
      pf.position.set(p[0], p[1] - 0.1, p[2]); m.add(pf);
    });
    const head = new THREE.Mesh(sheepGeo.head, sheepMat.dark);
    head.scale.set(0.9, 1, 1.2); head.position.set(0, 1.02, 0.78); m.add(head);
    [-1, 1].forEach(function (s) {
      const ear = new THREE.Mesh(sheepGeo.ear, sheepMat.dark);
      ear.position.set(0.22 * s, 1.1, 0.74); ear.rotation.z = -0.4 * s; m.add(ear);
      const eye = new THREE.Mesh(sheepGeo.eye, sheepMat.white);
      eye.position.set(0.11 * s, 1.08, 0.93); m.add(eye);
      const pupil = new THREE.Mesh(sheepGeo.pupil, sheepMat.black);
      pupil.position.set(0.11 * s, 1.08, 0.98); m.add(pupil);
    });
    const tail = new THREE.Mesh(sheepGeo.puff, sheepMat.wool);
    tail.scale.setScalar(0.45); tail.position.set(0, 1.0, -0.78); m.add(tail);

    const legs = [];
    [[-0.28, 0.4], [0.28, 0.4], [-0.28, -0.4], [0.28, -0.4]].forEach(function (p) {
      const pivot = new THREE.Group();
      pivot.position.set(p[0], 0.55, p[1]);
      const leg = new THREE.Mesh(sheepGeo.leg, sheepMat.dark);
      leg.position.y = -0.25; pivot.add(leg);
      m.add(pivot); legs.push(pivot);
    });
    m.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    m.scale.setScalar(1.15);
    return { model: m, legs: legs };
  }

  const orangeTex = canvasTex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#ff9a1a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(210,100,0,0.4)' : 'rgba(255,200,90,0.4)';
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 0, 7); ctx.fill();
    }
  });
  const orangeShotTex = canvasTex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#3d9bff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(20,80,200,0.4)' : 'rgba(170,215,255,0.45)';
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 0, 7); ctx.fill();
    }
  });
  const orangeGeo = {
    fruit: new THREE.SphereGeometry(0.48, 20, 16),
    leaf: new THREE.SphereGeometry(0.16, 8, 6),
    stump: new THREE.CylinderGeometry(0.55, 0.7, 0.95, 12),
    stumpTop: new THREE.CylinderGeometry(0.5, 0.5, 0.04, 12),
    ring: new THREE.TorusGeometry(0.7, 0.045, 8, 28)
  };
  const orangeMat = {
    fruit: new THREE.MeshPhongMaterial({ map: orangeTex, shininess: 30 }),
    fruitShot: new THREE.MeshPhongMaterial({ map: orangeShotTex, shininess: 60 }),
    leaf: new THREE.MeshLambertMaterial({ color: 0x3fae3a }),
    stump: new THREE.MeshLambertMaterial({ color: 0x7a5230 }),
    stumpTop: new THREE.MeshLambertMaterial({ color: 0xd1a56e }),
    ring: new THREE.MeshBasicMaterial({ color: 0x3aa0ff })
  };

  function buildOrangeModel() {
    const g = new THREE.Group();
    const fruit = new THREE.Mesh(orangeGeo.fruit, orangeMat.fruit); g.add(fruit);
    const leaf = new THREE.Mesh(orangeGeo.leaf, orangeMat.leaf);
    leaf.scale.set(1.8, 0.35, 1); leaf.position.set(0.1, 0.5, 0); leaf.rotation.z = 0.3; g.add(leaf);
    const leaf2 = leaf.clone(); leaf2.position.set(-0.1, 0.5, 0.05); leaf2.rotation.z = -0.3; g.add(leaf2);
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    g.scale.setScalar(0.85);
    return { model: g, fruit: fruit };
  }

  /* ------------------------------------------------------------------ */
  /* Entiteter                                                           */
  /* ------------------------------------------------------------------ */
  let entities = [];

  function addEntity(e) { entities.push(e); scene.add(e.group); }
  function disposeEntity(e) {
    scene.remove(e.group);
    if (e.bubble) { e.bubble.tex.dispose(); e.bubble.sprite.material.dispose(); }
  }
  function clearEntities() { entities.forEach(disposeEntity); entities = []; }

  function findSpot(minPlayer, minSep) {
    for (let k = 0; k < 400; k++) {
      const x = rr(-ARENA + 3, ARENA - 3), z = rr(-ARENA + 3, ARENA - 3);
      if (Math.hypot(x - player.x, z - player.z) < minPlayer) continue;
      if (Math.abs(x - TARGET.x) < 6 && z < -ARENA + 7) continue;
      let ok = true;
      for (let i = 0; i < obstacles.length && ok; i++) {
        if (Math.hypot(x - obstacles[i].x, z - obstacles[i].z) < obstacles[i].r + 1.6) ok = false;
      }
      for (let i = 0; i < entities.length && ok; i++) {
        if (Math.hypot(x - entities[i].group.position.x, z - entities[i].group.position.z) < minSep) ok = false;
      }
      if (ok) return { x: x, z: z };
    }
    return { x: rr(-10, 10), z: rr(-10, 10) };
  }

  function spawnSheep(value, correct) {
    const spot = findSpot(6, 4.5);
    const parts = buildSheepModel();
    const group = new THREE.Group();
    group.add(parts.model);
    const bubble = makeBubble(value);
    bubble.sprite.position.y = 2.35;
    group.add(bubble.sprite);
    group.position.set(spot.x, 0, spot.z);
    const e = {
      type: 'sheep', value: value, correct: correct, group: group, model: parts.model, legs: parts.legs,
      bubble: bubble, state: 'idle', t: 0, spawnT: -Math.random() * 0.3, heading: rr(0, 6.28),
      speed: rr(0.9, 1.4), target: null, waitT: rr(0, 2), phase: Math.random() * 6, tried: false,
      shakeT: 0, leaveT: 0, scale: 0, stuckT: 0
    };
    addEntity(e);
    return e;
  }

  // Appelsiner står på hyllene i rader. Ingen tall – man skyter riktig antall.
  function spawnRangeOranges(n) {
    const rows = Math.ceil(n / RANGE.perRow);
    const base = Math.floor(n / rows), extra = n % rows;
    for (let r = 0; r < rows; r++) {
      const count = base + (r < extra ? 1 : 0);
      const topY = RANGE.tierH0 + r * RANGE.tierDH + 0.07;
      const z = RANGE.tierZ0 - r * RANGE.tierDZ;
      for (let c = 0; c < count; c++) {
        const x = (c - (count - 1) / 2) * RANGE.spacing;
        const parts = buildOrangeModel();
        const group = new THREE.Group();
        parts.model.position.y = 0.42;
        group.add(parts.model);
        group.position.set(x, topY, z);
        addEntity({
          type: 'orange', value: 1, correct: false, group: group, model: parts.model, fruit: parts.fruit,
          bubble: null, state: 'idle', t: 0, spawnT: -Math.random() * 0.5, phase: Math.random() * 6,
          selected: false, shakeT: 0, leaveT: 0, scale: 0
        });
      }
    }
    return rows;
  }
  function setOrangeSelected(e, on) {
    e.selected = on;
    e.fruit.material = on ? orangeMat.fruitShot : orangeMat.fruit;
  }

  function wanderTarget(e) {
    const p = e.group.position;
    for (let k = 0; k < 20; k++) {
      const a = rr(0, Math.PI * 2), d = rr(3, 9);
      const x = clamp(p.x + Math.cos(a) * d, -ARENA + 2, ARENA - 2);
      const z = clamp(p.z + Math.sin(a) * d, -ARENA + 2, ARENA - 2);
      let ok = true;
      for (let i = 0; i < obstacles.length; i++) if (Math.hypot(x - obstacles[i].x, z - obstacles[i].z) < obstacles[i].r + 1.2) { ok = false; break; }
      if (ok) return { x: x, z: z };
    }
    return { x: 0, z: 0 };
  }

  function updateSheep(e, dt) {
    e.t += dt;
    const p = e.group.position;
    const m = e.model;

    if (e.state === 'idle') {
      let walking = false;
      if (e.waitT > 0) {
        e.waitT -= dt;
      } else {
        if (!e.target) e.target = wanderTarget(e);
        const dx = e.target.x - p.x, dz = e.target.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) { e.target = null; e.waitT = rr(1, 3.5); }
        else {
          const want = Math.atan2(dx, dz);
          const diff = wrapAngle(want - e.heading);
          e.heading += clamp(diff, -3 * dt, 3 * dt);
          const px = p.x, pz = p.z;
          p.x += Math.sin(e.heading) * e.speed * dt;
          p.z += Math.cos(e.heading) * e.speed * dt;
          walking = true;
          e.stuckT += Math.hypot(p.x - px, p.z - pz) < e.speed * dt * 0.3 ? dt : -e.stuckT;
          if (e.stuckT > 1) { e.target = null; e.stuckT = 0; e.waitT = 0.2; }
        }
      }
      // Kollisjoner: kant, hindringer, andre sauer
      p.x = clamp(p.x, -ARENA + 1.2, ARENA - 1.2);
      p.z = clamp(p.z, -ARENA + 1.2, ARENA - 1.2);
      for (let i = 0; i < obstacles.length; i++) pushOut(p, obstacles[i], 0.75);
      for (let i = 0; i < entities.length; i++) {
        const o = entities[i];
        if (o === e || o.type !== 'sheep' || o.state === 'gone') continue;
        const dx = p.x - o.group.position.x, dz = p.z - o.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.4 && d > 0.001) { p.x += (dx / d) * (1.4 - d) * 0.5; p.z += (dz / d) * (1.4 - d) * 0.5; }
      }
      if (walking) e.phase += dt * 8;
      for (let i = 0; i < 4; i++) {
        const target = walking ? Math.sin(e.phase + (i === 1 || i === 2 ? Math.PI : 0)) * 0.55 : 0;
        e.legs[i].rotation.x += (target - e.legs[i].rotation.x) * Math.min(1, 14 * dt);
      }
      m.position.y = walking ? Math.abs(Math.sin(e.phase)) * 0.05 : 0;
    }

    // Spawn-animasjon
    e.spawnT += dt;
    let sc = e.state === 'leaving' ? 1 - clamp(e.leaveT / 0.45, 0, 1) : easeOutBack(clamp(e.spawnT / 0.5, 0, 1));
    if (e.state === 'celebrate') sc = 1;
    e.scale = sc;
    e.group.scale.setScalar(Math.max(0.001, sc));

    // Skjelving ved feil
    if (e.shakeT > 0) {
      e.shakeT -= dt;
      m.rotation.z = Math.sin(e.t * 45) * 0.16 * clamp(e.shakeT * 2, 0, 1);
    } else m.rotation.z = 0;

    if (e.state === 'celebrate') {
      e.celT += dt;
      e.vy -= 14 * dt;
      p.y = Math.max(0, p.y + e.vy * dt);
      if (p.y === 0 && e.vy < 0) e.vy = 3.2 * Math.max(0, 1 - e.celT / 1.4);
      m.rotation.y += dt * 9;
      const fade = clamp((e.celT - 1.3) / 0.4, 0, 1);
      e.group.scale.setScalar(Math.max(0.001, 1 - fade));
      if (e.celT > 1.7) e.state = 'gone';
    } else {
      m.rotation.y = e.heading;
    }
    if (e.state === 'leaving') { e.leaveT += dt; if (e.leaveT >= 0.45) e.state = 'gone'; }
  }

  function updateOrange(e, dt) {
    e.t += dt;
    const m = e.model;
    e.spawnT += dt;
    let sc = e.state === 'leaving' ? 1 - clamp(e.leaveT / 0.45, 0, 1) : easeOutBack(clamp(e.spawnT / 0.5, 0, 1));
    if (e.state === 'celebrate') sc = 1;
    e.group.scale.setScalar(Math.max(0.001, sc));
    e.scale = sc;

    const baseY = 0.42;
    m.rotation.y += dt * (e.selected ? 3.5 : 0.35);
    const target = e.selected ? 0.85 * 1.18 : 0.85;
    m.scale.setScalar(m.scale.x + (target - m.scale.x) * Math.min(1, 10 * dt));
    m.position.y = baseY;

    if (e.shakeT > 0) {
      e.shakeT -= dt;
      m.position.x = Math.sin(e.t * 50) * 0.1 * clamp(e.shakeT * 2, 0, 1);
    } else m.position.x = 0;

    if (e.state === 'celebrate') {
      e.celT += dt;
      m.position.y = baseY + e.celT * 2.2;
      m.rotation.y += dt * 8;
      const fade = clamp((e.celT - 1.2) / 0.4, 0, 1);
      e.group.scale.setScalar(Math.max(0.001, 1 - fade));
      if (e.celT > 1.6) e.state = 'gone';
    }
    if (e.state === 'leaving') { e.leaveT += dt; if (e.leaveT >= 0.45) e.state = 'gone'; }
  }

  function pushOut(p, o, margin) {
    const dx = p.x - o.x, dz = p.z - o.z;
    const d = Math.hypot(dx, dz), min = o.r + margin;
    if (d < min) {
      if (d < 0.0001) { p.x += min; return; }
      p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min;
    }
  }

  function updateEntities(dt) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.type === 'sheep') updateSheep(e, dt); else updateOrange(e, dt);
      if (!e.bubble) continue;
      // Bobla skal være lett å lese på avstand
      const dist = Math.hypot(e.group.position.x - camera.position.x, e.group.position.z - camera.position.z);
      const bs = clamp(1.5 + dist * 0.075, 1.6, 3.6);
      const k = e.group.scale.x > 0.001 ? 1 / e.group.scale.x : 1; // motvirk gruppens skalering
      let pulse = 1;
      if (e.bubble.style === 'hint') pulse = 1 + Math.sin(e.t * 7) * 0.12;
      e.bubble.sprite.scale.set(bs * 2 * 0.5 * k * pulse * 1.0, bs * 0.5 * k * pulse * 1.0, 1);
    }
    entities = entities.filter(function (e) {
      if (e.state === 'gone') { disposeEntity(e); return false; }
      return true;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Partikler og spor                                                   */
  /* ------------------------------------------------------------------ */
  const particles = [];
  (function () {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false; scene.add(m);
      particles.push({ m: m, vel: new THREE.Vector3(), life: 0, max: 1, active: false });
    }
  })();
  function burst(pos, colors, n, speed, up) {
    let spawned = 0;
    for (let i = 0; i < particles.length && spawned < n; i++) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true; p.life = 0; p.max = rr(0.6, 1.2);
      p.m.visible = true; p.m.position.copy(pos);
      p.m.material.color.setHex(colors[Math.floor(Math.random() * colors.length)]);
      p.vel.set(rr(-1, 1) * speed, rr(0.2, 1) * up, rr(-1, 1) * speed);
      p.m.scale.setScalar(rr(0.6, 1.3));
      spawned++;
    }
  }
  function updateParticles(dt) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.life += dt;
      p.vel.y -= 11 * dt;
      p.m.position.addScaledVector(p.vel, dt);
      if (p.m.position.y < 0.07) { p.m.position.y = 0.07; p.vel.multiplyScalar(0.4); p.vel.y = Math.abs(p.vel.y) * 0.3; }
      p.m.rotation.x += dt * 6; p.m.rotation.y += dt * 5;
      const f = 1 - p.life / p.max;
      p.m.scale.setScalar(Math.max(0.01, f * 1.1));
      if (p.life >= p.max) { p.active = false; p.m.visible = false; }
    }
  }
  const CONFETTI = [0xff4d4d, 0xffd23f, 0x4fd35a, 0x3aa0ff, 0xff7aa8, 0xffffff];

  const tracers = [];
  (function () {
    const geo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true }));
      m.visible = false; scene.add(m);
      tracers.push({ m: m, life: 0 });
    }
  })();
  const _up = new THREE.Vector3(0, 1, 0);
  function spawnTracer(a, b) {
    const tr = tracers.find(function (t) { return t.life <= 0; }) || tracers[0];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    tr.m.position.copy(a).addScaledVector(dir, 0.5);
    tr.m.scale.set(1, len, 1);
    tr.m.quaternion.setFromUnitVectors(_up, dir.normalize());
    tr.m.material.opacity = 0.9; tr.m.visible = true; tr.life = 0.12;
  }
  function updateTracers(dt) {
    tracers.forEach(function (t) {
      if (t.life <= 0) return;
      t.life -= dt;
      t.m.material.opacity = Math.max(0, t.life / 0.12) * 0.9;
      if (t.life <= 0) t.m.visible = false;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Våpen (vises i egen scene så det aldri går inn i vegger)            */
  /* ------------------------------------------------------------------ */
  const gun = new THREE.Group();
  let muzzleFlash;
  (function buildGun() {
    gunScene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dl = new THREE.DirectionalLight(0xffffff, 0.6); dl.position.set(1, 2, 1); gunScene.add(dl);
    const mk = function (geo, color, x, y, z) {
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: color }));
      m.position.set(x, y, z); gun.add(m); return m;
    };
    mk(new THREE.BoxGeometry(0.13, 0.16, 0.5), 0x2b6fe0, 0, 0, 0);
    mk(new THREE.BoxGeometry(0.135, 0.03, 0.3), 0xffffff, 0, 0.02, -0.02);
    const barrel = mk(new THREE.CylinderGeometry(0.045, 0.05, 0.36, 12), 0xffd23f, 0, 0.04, -0.4);
    barrel.rotation.x = Math.PI / 2;
    const tip = mk(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12), 0xff5a36, 0, 0.04, -0.6);
    tip.rotation.x = Math.PI / 2;
    const tank = mk(new THREE.SphereGeometry(0.075, 12, 10), 0x7fe3ff, 0, 0.14, -0.05);
    tank.material.transparent = true; tank.material.opacity = 0.8;
    const handle = mk(new THREE.BoxGeometry(0.09, 0.2, 0.1), 0x1c4aa8, 0, -0.15, 0.13);
    handle.rotation.x = 0.3;
    mk(new THREE.BoxGeometry(0.11, 0.1, 0.15), 0xf2c29b, 0, -0.2, 0.14);            // hånd
    const sleeve = mk(new THREE.BoxGeometry(0.15, 0.15, 0.45), 0xe03b3b, 0.02, -0.24, 0.42); // Leos røde genser
    sleeve.rotation.x = -0.15;
    muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1a0 }));
    muzzleFlash.position.set(0, 0.04, -0.68); muzzleFlash.visible = false; gun.add(muzzleFlash);
    gun.scale.setScalar(0.62);
    gun.position.set(0.3, -0.27, -0.65); gun.rotation.y = 0.07;
    gunScene.add(gun);
  })();
  let gunKick = 0, flashT = 0, bobT = 0, moveAmount = 0;

  /* ------------------------------------------------------------------ */
  /* Spiller                                                             */
  /* ------------------------------------------------------------------ */
  const player = { x: SPAWN.x, z: SPAWN.z, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0 };
  const keys = {};
  const touchMove = { x: 0, y: 0 };   // joystick
  let touchJump = false;

  function movePlayer(dt) {
    // Piltaster = siktehjelp (viktig hvis musefangst ikke virker)
    if (keys.ArrowLeft) player.yaw += 2.0 * dt;
    if (keys.ArrowRight) player.yaw -= 2.0 * dt;
    if (keys.ArrowUp) player.pitch += 1.4 * dt;
    if (keys.ArrowDown) player.pitch -= 1.4 * dt;
    player.pitch = clamp(player.pitch, -1.4, 1.4);

    let f = 0, s = 0;
    if (keys.KeyW) f += 1; if (keys.KeyS) f -= 1;
    if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
    f -= touchMove.y; s += touchMove.x;      // joystick (analog 0..1)
    const len = Math.max(1, Math.hypot(f, s));
    const speed = 7;
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    const tx = (-sy * f + cy * s) / len * speed;
    const tz = (-cy * f - sy * s) / len * speed;
    const k = Math.min(1, 12 * dt);
    player.vx += (tx - player.vx) * k;
    player.vz += (tz - player.vz) * k;
    player.x += player.vx * dt;
    player.z += player.vz * dt;

    if ((keys.Space || touchJump) && player.y <= 0.001) player.vy = 7.2;
    player.vy -= 21 * dt;
    player.y += player.vy * dt;
    if (player.y < 0) { player.y = 0; player.vy = 0; }

    const lim = ARENA - 0.7;
    player.x = clamp(player.x, -lim, lim);
    player.z = clamp(player.z, -lim, lim);
    const pp = { x: player.x, z: player.z };
    const sol = solids();
    for (let i = 0; i < sol.length; i++) {
      const o = sol[i];
      if (player.y < o.h - 0.3 || o.h < 2.5) pushOut(pp, o, PLAYER_R);
    }
    player.x = pp.x; player.z = pp.z;
    if (rangeMode) player.z = Math.max(player.z, RANGE.counterZ + 0.8);   // bak skuddbenken
    moveAmount = Math.min(1, Math.hypot(player.vx, player.vz) / speed) * (player.y <= 0.001 ? 1 : 0);
  }

  function updateCamera(dt) {
    bobT += dt * (2 + moveAmount * 9);
    const bob = Math.sin(bobT) * 0.035 * moveAmount;
    camera.position.set(player.x, EYE + player.y + bob, player.z);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    gunKick *= Math.exp(-11 * dt);
    gun.position.set(0.3 + Math.sin(bobT * 0.5) * 0.012 * moveAmount,
      -0.27 + Math.abs(Math.sin(bobT)) * 0.012 * moveAmount - gunKick * 0.02,
      -0.65 + gunKick * 0.08);
    gun.rotation.x = gunKick * 0.22;
    if (flashT > 0) { flashT -= dt; muzzleFlash.visible = flashT > 0; }
  }

  /* ------------------------------------------------------------------ */
  /* Skyting (hitscan)                                                   */
  /* ------------------------------------------------------------------ */
  function raySphere(o, d, cx, cy, cz, r) {
    const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    let t = -b - s;
    if (t < 0) t = -b + s;
    return t > 0 ? t : null;
  }
  function rayCylinder(o, d, ob) {
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-8) return null;
    const ox = o.x - ob.x, oz = o.z - ob.z;
    const b = 2 * (ox * d.x + oz * d.z);
    const c = ox * ox + oz * oz - ob.r * ob.r;
    if (c < 0) return null;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t <= 0) return null;
    const y = o.y + d.y * t;
    if (y < 0 || y > ob.h) return null;
    return t;
  }
  function hitEntity(e, o, d) {
    const p = e.group.position;
    let best = null;
    let spheres;
    if (e.type === 'sheep') {
      const br = Math.max(0.55, e.bubble.sprite.scale.x * e.group.scale.x * 0.3);
      spheres = [[p.x, 1.0, p.z, 1.2], [p.x, 2.35, p.z, br]];
    } else {
      spheres = [[p.x, p.y + e.model.position.y, p.z, 0.62]];   // appelsin (litt raus treffflate)
    }
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      const t = raySphere(o, d, s[0], s[1], s[2], s[3]);
      if (t !== null && (best === null || t < best)) best = t;
    }
    return best;
  }
  function hitTarget(o, d) {
    if (Math.abs(d.z) < 1e-5) return null;
    const t = (TARGET.z - o.z) / d.z;
    if (t <= 0) return null;
    const x = o.x + d.x * t - TARGET.x, y = o.y + d.y * t - TARGET.y;
    return Math.hypot(x, y) <= TARGET.r + 0.15 ? t : null;
  }

  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _end = new THREE.Vector3(), _muz = new THREE.Vector3();
  let cooldown = 0;

  // shoot() skyter rett frem. shoot(ndcX, ndcY) skyter mot et punkt på skjermen (trykk på nettbrett).
  function shoot(ndcX, ndcY) {
    if (state !== 'playing' && state !== 'transition') return;
    if (cooldown > 0) return;
    cooldown = 0.25;
    Sfx.shoot();
    gunKick = 1; flashT = 0.06; muzzleFlash.visible = true;

    camera.updateMatrixWorld();
    _o.copy(camera.position);
    if (typeof ndcX === 'number' && typeof ndcY === 'number') {
      _d.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
    } else {
      camera.getWorldDirection(_d);
    }
    let best = { t: 90, kind: 'none', e: null };

    if (_d.y < -1e-4) { const t = -_o.y / _d.y; if (t > 0 && t < best.t) best = { t: t, kind: 'ground', e: null }; }
    const sol = solids();
    for (let i = 0; i < sol.length; i++) {
      const t = rayCylinder(_o, _d, sol[i]);
      if (t !== null && t < best.t) best = { t: t, kind: 'obstacle', e: null };
    }
    if (state === 'playing') {
      for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (e.state !== 'idle') continue;
        const t = hitEntity(e, _o, _d);
        if (t !== null && t < best.t) best = { t: t, kind: 'entity', e: e };
      }
      if (targetGroup.visible) {
        const t = hitTarget(_o, _d);
        if (t !== null && t < best.t) best = { t: t, kind: 'target', e: null };
      }
    }

    _end.copy(_o).addScaledVector(_d, Math.min(best.t, 70));
    _muz.set(0.3, -0.22, -1.1).applyMatrix4(camera.matrixWorld);
    spawnTracer(_muz, _end);

    if (best.kind === 'ground' || best.kind === 'obstacle') {
      burst(_end, [0x8a6b3f, 0x6f8f46, 0xb59a6a], 5, 1.4, 2.2);
    } else if (best.kind === 'entity') {
      hitMarker();
      if (best.e.type === 'sheep') onSheepHit(best.e); else onOrangeHit(best.e);
    } else if (best.kind === 'target') {
      hitMarker();
      onTargetHit();
    }
  }

  function hitMarker() {
    const c = $('crosshair');
    c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
  }

  /* ------------------------------------------------------------------ */
  /* Spillstatus                                                         */
  /* ------------------------------------------------------------------ */
  let state = 'menu';        // menu | playing | transition | paused | finished
  let pausedFrom = 'playing';
  let tasks = [], taskIdx = 0, task = null;
  let score = 0, mistakes = 0, taskMistakes = 0, playTime = 0, transitionT = 0;
  let lastCorrectTask = 0;

  const GOOD = ['Riktig! 🎉', 'Supert, Leo! ⭐', 'Bullseye! 🎯', 'Helt rått! 💪', 'Du er en mattehelt! 🦸', 'Perfekt! 👏', 'Kjempebra! 🌟'];
  const BAD = ['Æsj, feil sau! Prøv igjen.', 'Nesten! Regn en gang til.', 'Bæ-bæ! Det var ikke riktig.', 'Ikke den! Tenk litt til.'];

  let toastTimer = null;
  function toast(text, cls, ms) {
    const t = $('toast');
    t.textContent = text;
    t.className = '';
    void t.offsetWidth;
    t.className = 'show ' + (cls || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, ms || 1700);
  }
  function flash(color) {
    const f = $('flash');
    f.className = ''; void f.offsetWidth; f.className = color;
  }

  function shotCount() {
    return entities.filter(function (e) { return e.type === 'orange' && e.selected && e.state === 'idle'; }).length;
  }

  function renderProblem() {
    // I delestykker byttes X med et farget tall: antall appelsiner Leo har skutt så langt
    let xHtml = '<span class="x">X</span>';
    if (task.kind === 'orange') {
      const c = shotCount();
      if (c > 0) xHtml = '<span class="count">' + c + '</span>';
    }
    $('problemText').innerHTML = task.text.replace('X', xHtml);
    $('qnum').textContent = String(taskIdx + 1);
    $('score').textContent = String(score);
  }

  function updateAnswerBox() {
    const box = $('answerBox');
    if (!task || task.kind !== 'orange') { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const c = shotCount();
    box.textContent = c === 0
      ? '🍊 Skyt appelsiner – så mange som svaret er!'
      : '🍊 Du har skutt ' + c + (c === 1 ? ' appelsin' : ' appelsiner') + '  →  skyt blinken «Svaret er avgitt»!';
  }

  function loadTask(i) {
    clearEntities();
    taskIdx = i;
    task = tasks[i];
    taskMistakes = 0;
    state = 'playing';
    $('problemHint').textContent = task.hint;
    if (task.kind === 'sheep') {
      if (rangeMode) {   // tilbake fra skytebanen til beitet
        player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.vx = player.vz = 0;
      }
      setRangeMode(false);
      targetGroup.visible = false;
      task.options.forEach(function (v) { spawnSheep(v, task.answers.indexOf(v) !== -1); });
    } else {
      player.x = 0; player.z = RANGE.playerZ; player.yaw = 0; player.pitch = 0.1; player.vx = player.vz = 0; player.y = 0;
      setRangeMode(true, Math.ceil(task.n / RANGE.perRow));
      targetGroup.visible = true;
      spawnRangeOranges(task.n);
      toast('🍊 Skytebane! ' + task.n + ' ÷ ' + task.d, 'info', 2600);
    }
    renderProblem();
    updateAnswerBox();
  }

  function showHints() {
    if (task.kind === 'sheep') {
      entities.forEach(function (e) {
        if (e.correct && e.state === 'idle') setBubbleStyle(e.bubble, 'hint');
      });
    } else {
      $('problemHint').textContent = 'Tips: ' + task.d + ' × ? = ' + task.n;
    }
  }

  function recordMistake() {
    mistakes++; taskMistakes++;
    flash('red');
    Sfx.wrong();
    const need = task.kind === 'sheep' ? 3 : 2;
    if (taskMistakes >= need) { showHints(); }
  }

  function solved(entitiesHit) {
    const pts = Math.max(25, 100 - taskMistakes * 25);
    score += pts;
    $('score').textContent = String(score);
    state = 'transition';
    transitionT = 1.9;
    flash('green');
    Sfx.correct();
    Sfx.happyBleat();
    toast(GOOD[Math.floor(Math.random() * GOOD.length)] + '  +' + pts, 'good', 1700);
    entities.forEach(function (e) {
      if (entitiesHit.indexOf(e) !== -1) {
        e.state = 'celebrate'; e.celT = 0; e.vy = 4.5;
        if (e.bubble) setBubbleStyle(e.bubble, 'correct');
        const pos = e.group.position.clone(); pos.y += 1.0;
        burst(pos, CONFETTI, e.type === 'sheep' ? 26 : 5, 4.2, 6);
      } else if (e.state === 'idle') {
        e.state = 'leaving'; e.leaveT = 0;
      }
    });
    targetPulse = 1;
  }

  function onSheepHit(e) {
    if (e.correct) { solved([e]); return; }
    if (!e.tried) {
      e.tried = true;
      setBubbleStyle(e.bubble, 'wrong');
      recordMistake();
      toast(BAD[Math.floor(Math.random() * BAD.length)], 'bad', 1500);
    }
    e.shakeT = 0.6;
    Sfx.sadBleat();
    const pos = e.group.position.clone(); pos.y = 1.2;
    burst(pos, [0xffffff, 0xf2efe6], 8, 2.4, 3.5);
  }

  // Skyt en appelsin: den skifter farge (og tallet i regnestykket teller opp). Skyt igjen for å angre.
  function onOrangeHit(e) {
    setOrangeSelected(e, !e.selected);
    if (e.selected) Sfx.select(); else Sfx.deselect();
    const pos = e.group.position.clone(); pos.y += 0.5;
    burst(pos, e.selected ? [0x3d9bff, 0xaed6ff, 0xffffff] : [0xff9a1a, 0xffc15a, 0xffffff], 8, 2.2, 3);
    renderProblem();
    updateAnswerBox();
  }

  let targetPulse = 0;
  function onTargetHit() {
    Sfx.ding();
    targetPulse = 1;
    const sel = entities.filter(function (e) { return e.type === 'orange' && e.selected && e.state === 'idle'; });
    if (sel.length === 0) {
      toast('Skyt først noen appelsiner!', 'info', 1800);
      return;
    }
    if (MathGen.check(task, [sel.length])) {
      solved(sel);
    } else {
      recordMistake();
      toast('Ikke helt riktig – prøv igjen!', 'bad', 2000);
      sel.forEach(function (e) { setOrangeSelected(e, false); e.shakeT = 0.6; });
      renderProblem();
      updateAnswerBox();
    }
  }

  function nextTask() {
    if (taskIdx + 1 >= TOTAL) finish();
    else loadTask(taskIdx + 1);
  }

  /* ---------------- Start / slutt ---------------- */
  function startGame() {
    Sfx.init();
    tasks = MathGen.makeRound();
    score = 0; mistakes = 0; playTime = 0;
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.vx = player.vz = 0; player.y = 0;
    $('qtotal').textContent = String(TOTAL);
    $('menu').classList.add('hidden');
    $('finish').classList.add('hidden');
    $('pause').classList.add('hidden');
    $('hud').classList.remove('hidden');
    loadTask(0);
    if (touchMode) $('touch').classList.remove('hidden'); else requestLock();
  }

  function fmtTime(s) {
    s = Math.round(s);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function finish() {
    state = 'finished';
    setRangeMode(false);
    targetGroup.visible = false;
    clearEntities();
    if (document.pointerLockElement) document.exitPointerLock();
    Sfx.fanfare();
    const stars = mistakes <= 3 ? 3 : (mistakes <= 8 ? 2 : 1);
    let best = 0;
    try { best = Number(localStorage.getItem('leo-mattesauene-best')) || 0; } catch (e) { /* ignorer */ }
    const newBest = score > best;
    if (newBest) { try { localStorage.setItem('leo-mattesauene-best', String(score)); } catch (e) { /* ignorer */ } best = score; }
    $('stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    $('finishText').textContent = stars === 3 ? 'Wow! Nesten helt feilfritt! Du er en ekte mattehelt!'
      : stars === 2 ? 'Veldig bra jobba! Du klarte alle stykkene.' : 'Du klarte alle stykkene! Prøv igjen for å få flere stjerner.';
    $('finishStats').innerHTML =
      '<div><b>' + score + '</b>poeng' + (newBest ? ' 🏆 ny rekord!' : '') + '</div>' +
      '<div><b>' + mistakes + '</b>feil</div>' +
      '<div><b>' + fmtTime(playTime) + '</b>tid</div>';
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    resetTouch();
    $('finish').classList.remove('hidden');
    const pos = new THREE.Vector3(player.x, 2, player.z - 3);
    burst(pos, CONFETTI, 40, 5, 7);
  }

  /* ---------------- Pause / musefangst ---------------- */
  let hadLock = false, fallbackMode = false, touchMode = false;
  const canvas = $('game');

  function requestLock() {
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { /* håndteres av pointerlockerror */ });
    } catch (e) { fallbackMode = !hadLock; }
  }
  function pauseGame(msg) {
    if (state !== 'playing' && state !== 'transition') return;
    pausedFrom = state; state = 'paused';
    resetTouch();
    $('pauseMsg').textContent = msg || (touchMode ? 'Trykk for å fortsette.' : 'Klikk for å fortsette.');
    $('pause').classList.remove('hidden');
  }
  function resumeGame() {
    if (state !== 'paused') return;
    state = pausedFrom;
    $('pause').classList.add('hidden');
  }
  document.addEventListener('pointerlockchange', function () {
    const locked = document.pointerLockElement === canvas;
    if (locked) { hadLock = true; fallbackMode = false; resumeGame(); }
    else if (hadLock) pauseGame();
  });
  document.addEventListener('pointerlockerror', function () {
    if (!hadLock) {
      fallbackMode = true;
      toast('Musen ble ikke låst. Bruk piltastene til å sikte, og klikk eller trykk F for å skyte.', 'info', 4500);
    } else if (state === 'paused') {
      $('pauseMsg').textContent = 'Vent et lite øyeblikk og klikk igjen.';
    }
  });
  window.addEventListener('blur', function () { if (touchMode) pauseGame(); });

  function onResumeClick() {
    if (fallbackMode) resumeGame(); else requestLock();
  }
  $('pause').addEventListener('click', onResumeClick);
  $('startBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);

  /* ---------------- Input ---------------- */
  window.addEventListener('keydown', function (e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) e.preventDefault();
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    if (e.code === 'KeyM') {
      const muted = Sfx.toggleMute();
      $('muteHint').textContent = (muted ? '🔇' : '🔊') + ' M';
    }
    if (e.code === 'KeyF' && (state === 'playing' || state === 'transition')) shoot();
    if (e.code === 'KeyP' || (e.code === 'Escape' && fallbackMode)) {
      if (state === 'playing' || state === 'transition') {
        if (document.pointerLockElement) document.exitPointerLock(); else pauseGame();
      } else if (state === 'paused' && e.code === 'KeyP') onResumeClick();
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; });

  document.addEventListener('mousemove', function (e) {
    if (document.pointerLockElement !== canvas) return;
    if (state !== 'playing' && state !== 'transition') return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch = clamp(player.pitch - e.movementY * 0.0022, -1.4, 1.4);
  });
  canvas.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    if (state === 'playing' || state === 'transition') {
      if (document.pointerLockElement !== canvas && !fallbackMode) { requestLock(); return; }
      shoot();
    }
  });

  /* ---------------- Berøringsstyring (iPad / nettbrett) ---------------- */
  // Venstre side: flytende joystick for å gå. Høyre side: dra for å se deg rundt,
  // trykk på en sau/appelsin for å skyte på den. Knapper: SKYT (rett frem), hopp, pause, lyd.
  const touchEl = $('touch');
  const JOY_R = 56;
  let joyId = null, joyOx = 0, joyOy = 0;
  let lookId = null, lookLast = null, lookStart = null;
  const btnTouches = {}; // touch-id -> knappeelement

  function resetTouch() {
    joyId = null; lookId = null; lookLast = null; lookStart = null;
    touchMove.x = 0; touchMove.y = 0; touchJump = false;
    for (const id in btnTouches) { btnTouches[id].classList.remove('down'); delete btnTouches[id]; }
    $('joyBase').style.display = 'none';
    $('joyHint').style.display = '';
  }

  function enableTouchMode() {
    if (touchMode) return;
    touchMode = true; fallbackMode = true;
    document.body.classList.add('touch');
    if (state === 'playing' || state === 'transition') touchEl.classList.remove('hidden');
  }

  function findTouch(list, id) {
    for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
    return null;
  }

  function tapShoot(x, y) {
    shoot((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  }

  touchEl.addEventListener('touchstart', function (e) {
    e.preventDefault();
    if (state !== 'playing' && state !== 'transition') return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const btn = t.target && t.target.closest ? t.target.closest('.tbtn') : null;
      if (btn) {
        btn.classList.add('down');
        btnTouches[t.identifier] = btn;
        if (btn.id === 'btnFire') shoot();
        else if (btn.id === 'btnJump') touchJump = true;
        else if (btn.id === 'btnPause') { resetTouch(); pauseGame(); return; }
        else if (btn.id === 'btnMute') {
          const muted = Sfx.toggleMute();
          btn.textContent = muted ? '🔇' : '🔊';
        }
        continue;
      }
      if (t.clientX < window.innerWidth * 0.42 && joyId === null) {
        joyId = t.identifier; joyOx = t.clientX; joyOy = t.clientY;
        const base = $('joyBase');
        base.style.left = joyOx + 'px'; base.style.top = joyOy + 'px'; base.style.display = 'block';
        $('joyKnob').style.transform = 'translate(0px, 0px)';
        $('joyHint').style.display = 'none';
      } else if (lookId === null) {
        lookId = t.identifier;
        lookLast = { x: t.clientX, y: t.clientY };
        lookStart = { x: t.clientX, y: t.clientY, t: performance.now(), moved: 0 };
      }
    }
  }, { passive: false });

  touchEl.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (state !== 'playing' && state !== 'transition') return;
    if (joyId !== null) {
      const t = findTouch(e.changedTouches, joyId);
      if (t) {
        let dx = t.clientX - joyOx, dy = t.clientY - joyOy;
        const d = Math.hypot(dx, dy);
        if (d > JOY_R) { dx = dx / d * JOY_R; dy = dy / d * JOY_R; }
        touchMove.x = dx / JOY_R; touchMove.y = dy / JOY_R;
        $('joyKnob').style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      }
    }
    if (lookId !== null) {
      const t = findTouch(e.changedTouches, lookId);
      if (t) {
        const dx = t.clientX - lookLast.x, dy = t.clientY - lookLast.y;
        lookLast.x = t.clientX; lookLast.y = t.clientY;
        lookStart.moved += Math.abs(dx) + Math.abs(dy);
        player.yaw -= dx * 0.0052;
        player.pitch = clamp(player.pitch - dy * 0.0052, -1.4, 1.4);
      }
    }
  }, { passive: false });

  function touchEnd(e) {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (btnTouches[t.identifier]) {
        const b = btnTouches[t.identifier];
        b.classList.remove('down');
        if (b.id === 'btnJump') touchJump = false;
        delete btnTouches[t.identifier];
      }
      if (t.identifier === joyId) {
        joyId = null; touchMove.x = 0; touchMove.y = 0;
        $('joyBase').style.display = 'none'; $('joyHint').style.display = '';
      }
      if (t.identifier === lookId) {
        // Kort trykk uten å dra = skyt der man trykket
        if (e.type === 'touchend' && lookStart && lookStart.moved < 14 && performance.now() - lookStart.t < 320) {
          tapShoot(t.clientX, t.clientY);
        }
        lookId = null; lookStart = null; lookLast = null;
      }
    }
  }
  touchEl.addEventListener('touchend', touchEnd, { passive: false });
  touchEl.addEventListener('touchcancel', touchEnd, { passive: false });

  // Ikke la iPad zoome/rulle siden
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) { if (state !== 'menu' && state !== 'finished' && state !== 'paused') e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', function () { if (document.hidden && fallbackMode && !window.__noAutoPause) pauseGame(); });

  if (COARSE) enableTouchMode();
  window.addEventListener('touchstart', enableTouchMode, { passive: true, capture: true });

  /* ------------------------------------------------------------------ */
  /* Hovedløkke                                                          */
  /* ------------------------------------------------------------------ */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(gunScene, gunCam);
  }

  function update(dt) {
    const active = state === 'playing' || state === 'transition';
    if (state === 'paused') { return; }
    if (active) {
      playTime += dt;
      movePlayer(dt);
      cooldown = Math.max(0, cooldown - dt);
    } else if (state === 'menu' || state === 'finished') {
      // rolig kamerasving i menyen
      player.yaw += dt * 0.08;
      player.x = 0; player.z = SPAWN.z - 2; player.pitch = -0.05; moveAmount = 0;
    }
    updateCamera(dt);
    updateEntities(dt);
    updateParticles(dt);
    updateTracers(dt);

    if (state === 'transition') {
      transitionT -= dt;
      if (transitionT <= 0) nextTask();
    }
    // Blinken pulserer litt
    if (targetGroup.visible) {
      targetPulse = Math.max(0, targetPulse - dt * 2.5);
      const hasSel = entities.some(function (e) { return e.type === 'orange' && e.selected; });
      const s = 1 + targetPulse * 0.12 + (hasSel ? Math.sin(performance.now() / 160) * 0.025 : 0);
      targetBoard.scale.setScalar(s);
    }
    clouds.forEach(function (c) { c.position.x += dt * 0.8; if (c.position.x > 130) c.position.x = -130; });
  }

  /* Meny: litt sauer i bakgrunnen og rekordlinje */
  (function menuSetup() {
    try {
      const best = Number(localStorage.getItem('leo-mattesauene-best')) || 0;
      if (best > 0) $('bestLine').textContent = '🏆 Din rekord: ' + best + ' poeng';
    } catch (e) { /* ignorer */ }
    tasks = MathGen.makeRound();
    for (let i = 0; i < 5; i++) spawnSheep(10 + i, false);
  })();

  requestAnimationFrame(frame);

  /* Testkrok (brukes bare til automatisk testing) */
  window.__leo = {
    get state() { return state; },
    get task() { return task; },
    get entities() { return entities; },
    get score() { return score; },
    get mistakes() { return mistakes; },
    player: player,
    shoot: shoot,
    startGame: startGame,
    step: function (dt, n) { for (let i = 0; i < (n || 1); i++) update(dt); },
    aimAt: function (x, y, z) {
      const dx = x - player.x, dy = y - (EYE + player.y), dz = z - player.z;
      player.yaw = Math.atan2(-dx, -dz);
      player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      cooldown = 0;
    },
    target: TARGET,
    obstacles: obstacles
  };
})();
