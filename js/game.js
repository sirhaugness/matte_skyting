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
  const SPAWN = { x: 0, z: ARENA - 4 };
  const TARGET = { x: 0, y: 5.5, z: -3.5, r: 1.9 };   // blinken henger over appelsinene på skytebanen
  // Skytebane for delestykker
  const RANGE = { playerZ: 12.6, counterZ: 11.3, tierZ0: 3, tierDZ: 2.0, tierH0: 0.8, tierDH: 0.9, spacing: 1.35, perRow: 10 };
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

  const SKY = 0xe3f2ff;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 48, 170);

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
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  // Planketekstur med årer og knaster. repeatX = hvor mange ganger den gjentas langs lengden.
  function woodTexture(base, repeatX) {
    const t = canvasTex(128, 128, function (ctx, w, h) {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const y = Math.random() * h;
        ctx.strokeStyle = Math.random() < 0.6 ? 'rgba(70,40,15,0.16)' : 'rgba(255,230,180,0.14)';
        ctx.lineWidth = 1 + Math.random() * 2;
        ctx.beginPath(); ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 8, w * 0.7, y + (Math.random() - 0.5) * 8, w, y + (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
      for (let i = 0; i < 2; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        ctx.strokeStyle = 'rgba(60,35,12,0.3)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(60,35,12,0.18)'; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h - 3, w, 3);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX || 1, 1);
    return t;
  }

  // Vertikale (dir 'v') eller horisontale (dir 'h') planker med årer, knaster, skjøter og spikerhull
  function plankTexture(base, dir) {
    const t = canvasTex(256, 256, function (c, w, h) {
      if (dir === 'h') { c.translate(w, 0); c.rotate(Math.PI / 2); }
      const col = new THREE.Color(base);
      const n = 8, bw = 256 / n;
      for (let i = 0; i < n; i++) {
        const k = 0.9 + Math.random() * 0.2;
        c.fillStyle = 'rgb(' + Math.round(col.r * 255 * k) + ',' + Math.round(col.g * 255 * k) + ',' + Math.round(col.b * 255 * k) + ')';
        c.fillRect(i * bw, 0, bw, 256);
        for (let j = 0; j < 22; j++) {
          const x = i * bw + 2 + Math.random() * (bw - 4);
          c.strokeStyle = Math.random() < 0.6 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)';
          c.lineWidth = 0.8 + Math.random() * 1.2;
          c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (Math.random() - 0.5) * 5, 85, x + (Math.random() - 0.5) * 5, 170, x + (Math.random() - 0.5) * 3, 256); c.stroke();
        }
        if (Math.random() < 0.6) { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.ellipse(i * bw + bw * 0.5, 30 + Math.random() * 190, 4, 8, 0, 0, Math.PI * 2); c.stroke(); }
        c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(i * bw, 0, 2.5, 256);
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(i * bw + 3, 0, 1.2, 256);
        c.fillStyle = 'rgba(0,0,0,0.35)';
        [24, 232].forEach(function (y) { c.beginPath(); c.arc(i * bw + bw * 0.5, y, 1.5, 0, 7); c.fill(); });
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // Takspon i forskjøvne rader
  function shingleTexture(base) {
    const t = canvasTex(256, 256, function (c, w, h) {
      const col = new THREE.Color(base), rows = 8, rh = 256 / rows, sw = 42;
      for (let r = 0; r < rows; r++) {
        for (let x = -(r % 2) * sw / 2; x < 256; x += sw) {
          const k = 0.82 + Math.random() * 0.3;
          c.fillStyle = 'rgb(' + Math.round(col.r * 255 * k) + ',' + Math.round(col.g * 255 * k) + ',' + Math.round(col.b * 255 * k) + ')';
          c.fillRect(x, r * rh, sw, rh);
          const gr = c.createLinearGradient(0, r * rh, 0, r * rh + rh);
          gr.addColorStop(0, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)');
          c.fillStyle = gr; c.fillRect(x, r * rh, sw, rh);
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, r * rh, 1.5, rh);
        }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // Puss med skjolder og fine korn
  function stuccoTexture(base) {
    const t = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 12 + Math.random() * 40;
        const gr = c.createRadialGradient(x, y, 0, x, y, r);
        const v = Math.random() < 0.5 ? '0,0,0' : '255,255,255';
        gr.addColorStop(0, 'rgba(' + v + ',0.07)'); gr.addColorStop(1, 'rgba(' + v + ',0)');
        c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
      for (let i = 0; i < 1800; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.1)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // Bølgeblikk (siloen): vertikale rifler
  function corrugatedTexture(base) {
    const t = canvasTex(256, 64, function (c, w, h) {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) {
        const g = c.createLinearGradient(x, 0, x + 8, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
        c.fillStyle = g; c.fillRect(x, 0, 8, h);
      }
      for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(80,60,40,0.08)'; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 6, 1 + Math.random() * 3); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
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
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x7aa65a, 0.74));
  const sun = new THREE.DirectionalLight(0xfff0cc, 0.92);
  sun.position.set(30, 30, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(COARSE ? 2048 : 4096, COARSE ? 2048 : 4096);
  sun.shadow.camera.left = -31; sun.shadow.camera.right = 31;
  sun.shadow.camera.top = 31; sun.shadow.camera.bottom = -31;
  sun.shadow.camera.near = 5; sun.shadow.camera.far = 100;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  // Omgivelseslys fra en liten himmel-og-gress-scene. Materialer av typen "Standard" får realistiske speilinger.
  (function buildEnvironment() {
    try {
      const envScene = new THREE.Scene();
      const geo = new THREE.SphereGeometry(50, 32, 20);
      const p = geo.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color();
      const zen = new THREE.Color(0x2f78d6), hor = new THREE.Color(0xe6f3ff), gnd = new THREE.Color(0x5c9a3e), gdk = new THREE.Color(0x35602a);
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / 50;
        if (y >= 0) c.copy(hor).lerp(zen, Math.pow(y, 0.6)); else c.copy(gnd).lerp(gdk, Math.min(1, -y * 1.3));
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      envScene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      const sunBall = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.2, 6.5) }));
      sunBall.position.set(30, 30, 18).normalize().multiplyScalar(40);
      envScene.add(sunBall);
      const pm = new THREE.PMREMGenerator(renderer);
      const rt = pm.fromScene(envScene, 0.03);
      scene.environment = rt.texture;
      gunScene.environment = rt.texture;
      pm.dispose();
    } catch (e) { /* uten omgivelseslys brukes bare vanlige lys */ }
  })();
  const fill = new THREE.DirectionalLight(0xbcd8ff, 0.28);   // kjølig motlys gir mer dybde
  fill.position.set(-18, 12, -22);
  scene.add(fill);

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
    const wood = new THREE.MeshLambertMaterial({ map: woodTexture('#b98a55', 22) });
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
    const top = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, fog: false });
    const under = new THREE.MeshBasicMaterial({ color: 0xd5e3f3, transparent: true, opacity: 0.95, fog: false });
    for (let i = 0; i < 11; i++) {
      const g = new THREE.Group();
      const n = 5 + Math.floor(wr(0, 4));
      for (let j = 0; j < n; j++) {
        const r = wr(3.2, 6.5);
        const x = j * 4.2 - n * 2;
        const u = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 10, 8), under);
        u.position.set(x, wr(-2.2, -1.4), wr(-1.5, 1.5)); u.scale.y = 0.45; g.add(u);
        const p = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), top);
        p.position.set(x, wr(-0.5, 1.8), wr(-2, 2)); p.scale.y = 0.62; g.add(p);
      }
      g.position.set(wr(-120, 120), wr(38, 58), wr(-120, 60));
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
    const spruceMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 8, specular: 0x233323 });

    function addTree(x, z, s, solid) {
      wr(0, 3);   // beholder samme tilfeldighetsrekkefølge som før, så brettet ser likt ut
      const mesh = new THREE.Mesh(Detail.spruce(), spruceMat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.position.set(x, 0, z); mesh.scale.setScalar(s * 0.86); mesh.rotation.y = wr(0, 6);
      if (solid) { arenaProps.add(mesh); obstacles.push({ x: x, z: z, r: 0.95 * s, h: 5.5 * s, shape: 'tree', s: s }); } else scene.add(mesh);
    }

    for (let i = 0; i < 9; i++) { const p = placeFreely(1, 3.5); if (p) addTree(p.x, p.z, wr(0.9, 1.3), true); }

    // Steiner: fin overflate, lag i berget og mose på toppen
    const rockGeos = [1.3, 4.7, 8.9].map(function (sd) { return Detail.rock(sd); });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.22 });
    const rockRnd = mulberry32(321);
    for (let i = 0; i < 6; i++) {
      const p = placeFreely(1.2, 3);
      if (!p) continue;
      const s = wr(0.9, 1.3);
      const rock = new THREE.Mesh(rockGeos[Math.floor(rockRnd() * 3)], rockMat);
      rock.scale.set(1.2 * s, 0.8 * s, s);
      rock.position.set(p.x, 0.5 * s, p.z); rock.rotation.set(wr(0, 3), wr(0, 6), wr(0, 3));
      rock.castShadow = true; rock.receiveShadow = true;
      arenaProps.add(rock);
      obstacles.push({ x: p.x, z: p.z, r: 1.1 * s, h: 1.1 * s, br: 1.0 * s });
    }

    const hayTex = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#e3b948'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        c.strokeStyle = Math.random() < 0.5 ? 'rgba(150,100,20,0.35)' : 'rgba(255,230,140,0.45)';
        c.lineWidth = 1 + Math.random() * 1.6;
        const y = Math.random() * h;
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (Math.random() - 0.5) * 6); c.stroke();
      }
    });
    hayTex.wrapS = hayTex.wrapT = THREE.RepeatWrapping;
    const baleMat = new THREE.MeshLambertMaterial({ map: hayTex });
    const strapMat = new THREE.MeshLambertMaterial({ color: 0x3a3228 });
    const baleGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.3, 36);
    for (let i = 0; i < 5; i++) {
      const p = placeFreely(1.1, 3);
      if (!p) continue;
      const bale = new THREE.Mesh(baleGeo, baleMat);
      [-0.38, 0.38].forEach(function (yy) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.955, 0.035, 6, 22), strapMat);
        band.rotation.x = Math.PI / 2; band.position.y = yy; bale.add(band);
      });
      bale.rotation.z = Math.PI / 2; bale.rotation.y = wr(0, 3);
      bale.position.set(p.x, 0.95, p.z);
      bale.castShadow = true; bale.receiveShadow = true;
      arenaProps.add(bale);
      obstacles.push({ x: p.x, z: p.z, r: 1.15, h: 1.9, br: 1.0 });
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
    const wallTex = plankTexture('#b5322b', 'v'); wallTex.repeat.set(6, 3);
    const red = new THREE.MeshLambertMaterial({ map: wallTex });
    const trim = new THREE.MeshLambertMaterial({ map: (function () { const t = plankTexture('#f1ede2', 'v'); t.repeat.set(1, 3); return t; })() });
    const doorTex = plankTexture('#e9e3d4', 'v'); doorTex.repeat.set(2, 1);
    const doorMat = new THREE.MeshLambertMaterial({ map: doorTex });
    const roofTex = shingleTexture('#5a4a44'); roofTex.repeat.set(7, 3);
    const glass = new THREE.MeshPhongMaterial({ color: 0x2b3a52, shininess: 90, specular: 0x8899bb });
    const box = function (w, h, d, m, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };

    box(12, 6, 9, red, 0, 3, 0);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 9.4, 3), new THREE.MeshLambertMaterial({ map: roofTex }));
    roof.rotation.x = -Math.PI / 2;
    roof.scale.set(1, 1, 0.55);
    roof.position.y = 6.4; g.add(roof);
    // Hvite hjørnebord, sokkel og vindskier langs gavlen
    [[-6, -4.5], [6, -4.5], [-6, 4.5], [6, 4.5]].forEach(function (c) { box(0.34, 6.1, 0.34, trim, c[0], 3.05, c[1]); });
    box(12.3, 0.4, 9.3, trim, 0, 0.2, 0);
    box(12.3, 0.22, 9.3, trim, 0, 5.95, 0);
    // Dør med ramme og kryss
    box(4.1, 4.6, 0.18, trim, 0, 2.3, 4.52);
    box(3.6, 4.2, 0.22, doorMat, 0, 2.1, 4.58);
    const brace = new THREE.MeshLambertMaterial({ color: 0xb5322b });
    [0.8, -0.8].forEach(function (a) { const b = box(0.3, 4.6, 0.12, brace, 0, 2.1, 4.74); b.rotation.z = a; });
    box(3.7, 0.22, 0.16, trim, 0, 2.1, 4.74);
    box(0.3, 0.3, 0.2, new THREE.MeshPhongMaterial({ color: 0x222222, shininess: 80 }), 1.4, 2.0, 4.75);
    // Høyloft-luke og to vinduer med ramme
    box(1.9, 1.9, 0.14, trim, 0, 5.0, 4.52);
    box(1.5, 1.5, 0.18, glass, 0, 5.0, 4.58);
    box(0.1, 1.5, 0.2, trim, 0, 5.0, 4.62); box(1.5, 0.1, 0.2, trim, 0, 5.0, 4.62);
    [-4, 4].forEach(function (x) {
      box(1.5, 1.7, 0.14, trim, x, 3.3, 4.52);
      box(1.1, 1.3, 0.18, glass, x, 3.3, 4.58);
      box(0.08, 1.3, 0.2, trim, x, 3.3, 4.62); box(1.1, 0.08, 0.2, trim, x, 3.3, 4.62);
    });
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(-ARENA - 14, 0, -6); g.rotation.y = Math.PI / 2;
    scene.add(g);
  }

  const butterflies = [];
  let windBlades = null;
  function buildSky() {
    const tex = canvasTex(8, 256, function (ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2f78d6'); g.addColorStop(0.35, '#68b0f3'); g.addColorStop(0.62, '#a9d8ff');
      g.addColorStop(0.82, '#dff1ff'); g.addColorStop(1, '#f2f9ff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(360, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -2;
    scene.add(dome);
    // Sol med glød
    const glow = canvasTex(128, 128, function (ctx, w, h) {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.18, 'rgba(255,240,190,0.9)');
      g.addColorStop(0.45, 'rgba(255,220,140,0.28)'); g.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    sunSpr.position.copy(sun.position).normalize().multiplyScalar(320);
    sunSpr.scale.set(120, 120, 1);
    scene.add(sunSpr);
  }

  function buildDecor() {
    const r2 = mulberry32(777);
    const R = function (a, b) { return a + r2() * (b - a); };

    // Klippede gressstriper over beitet
    const stripeTex = canvasTex(64, 8, function (ctx, w, h) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, 0, w / 2, h);
      ctx.fillStyle = 'rgba(0,40,0,0.09)'; ctx.fillRect(w / 2, 0, w / 2, h);
    });
    stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
    stripeTex.repeat.set(7, 1);
    const stripes = new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2 + 2, ARENA * 2 + 2),
      new THREE.MeshBasicMaterial({ map: stripeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    stripes.rotation.x = -Math.PI / 2; stripes.position.y = 0.012;
    scene.add(stripes);

    // Jordsti fra start mot blinken
    const pathTex = canvasTex(256, 512, function (ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(150,115,70,0)'); g.addColorStop(0.2, 'rgba(150,115,70,0.85)');
      g.addColorStop(0.8, 'rgba(150,115,70,0.85)'); g.addColorStop(1, 'rgba(150,115,70,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(90,65,35,0.35)' : 'rgba(210,180,125,0.45)';
        const x = w * 0.2 + Math.random() * w * 0.6, y = Math.random() * h;
        ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 2.5);
      }
      for (let i = 0; i < 160; i++) {   // småstein og hjulspor
        const x = w * 0.22 + Math.random() * w * 0.56, y = Math.random() * h, r = 1.5 + Math.random() * 3.5;
        ctx.fillStyle = 'rgba(' + (120 + Math.random() * 70 | 0) + ',' + (105 + Math.random() * 60 | 0) + ',' + (85 + Math.random() * 50 | 0) + ',0.85)';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, Math.random() * 3, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(70,50,30,0.22)'; ctx.fillRect(w * 0.32, 0, 7, h); ctx.fillRect(w * 0.62, 0, 7, h);
    });
    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 36),
      new THREE.MeshBasicMaterial({ map: pathTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, 1);
    scene.add(path);

    // Busker langs gjerdet
    const bushMat = [0x2f7a3a, 0x3a8a43, 0x4a9a4a].map(function (c) { return new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 0 }); });
    for (let i = 0; i < (COARSE ? 12 : 22); i++) {
      const side = Math.floor(R(0, 4)), t = R(-ARENA, ARENA), off = ARENA + R(0.9, 2.4);
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(R(0.45, 0.85), 8, 6), bushMat[k]);
        b.position.set(R(-0.6, 0.6), R(0.3, 0.6), R(-0.6, 0.6)); b.castShadow = true;
        g.add(b);
      }
      if (side === 0) g.position.set(t, 0, -off); else if (side === 1) g.position.set(t, 0, off);
      else if (side === 2) g.position.set(-off, 0, t); else g.position.set(off, 0, t);
      scene.add(g);
    }

    // Vindmølle med snurrende vinger
    (function () {
      const g = new THREE.Group();
      const stuc = stuccoTexture('#eee6d2'); stuc.repeat.set(3, 3);
      const stone = new THREE.MeshLambertMaterial({ map: stuc });
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 10, 20), stone); tower.position.y = 5; g.add(tower);
      const mRoofTex = shingleTexture('#b8322b'); mRoofTex.repeat.set(5, 2);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 20), new THREE.MeshLambertMaterial({ map: mRoofTex })); roof.position.y = 11.3; g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.3), new THREE.MeshLambertMaterial({ color: 0x7a4a2b })); door.position.set(0, 0.95, 2.5); g.add(door);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.3), new THREE.MeshLambertMaterial({ color: 0x4a6fa8 })); win.position.set(0, 5.5, 2.05); g.add(win);
      const hub = new THREE.Group(); hub.position.set(0, 9.6, 2.1); g.add(hub);
      hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshLambertMaterial({ color: 0x5a3b22 })));
      const woodM = new THREE.MeshLambertMaterial({ color: 0x8a5a2b }), cloth = new THREE.MeshLambertMaterial({ color: 0xfff6e6, side: THREE.DoubleSide });
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.14), woodM); frame.position.y = 3.8; arm.add(frame);
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.4), cloth); sail.position.set(0.85, 4.1, 0.08); arm.add(sail);
        for (let bi = 0; bi < 6; bi++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.07), woodM); bar.position.set(0.85, 1.6 + bi * 1.0, 0.1); arm.add(bar); }
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 0.07), woodM); spine.position.set(0.85, 4.1, 0.1); arm.add(spine);
        hub.add(arm);
      }
      windBlades = hub;
      g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      g.position.set(36, 0, -26);
      g.rotation.y = Math.atan2(-36, 26);
      scene.add(g);
    })();

    // Sommerfugler
    const wingGeo = new THREE.PlaneGeometry(0.22, 0.16).rotateX(-Math.PI / 2);
    for (let i = 0; i < (COARSE ? 4 : 9); i++) {
      const g = new THREE.Group();
      const wm = new THREE.MeshBasicMaterial({ color: [0xffd23f, 0xff8fc0, 0xffffff, 0x8fd0ff, 0xffa24a][i % 5], side: THREE.DoubleSide });
      const pl = new THREE.Group(), pr = new THREE.Group();
      const wl = new THREE.Mesh(wingGeo, wm); wl.position.x = -0.11; pl.add(wl);
      const wR = new THREE.Mesh(wingGeo, wm); wR.position.x = 0.11; pr.add(wR);
      g.add(pl); g.add(pr);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a2c26 }));
      g.add(body);
      g.userData = { cx: R(-15, 15), cz: R(-15, 12), ph: R(0, 6.28), speed: R(0.25, 0.5), pl: pl, pr: pr };
      scene.add(g);
      butterflies.push(g);
    }
  }

  let decorT = 0;
  function animateDecor(dt) {
    decorT += dt;
    if (windBlades) windBlades.rotation.z += dt * 0.5;
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i], u = b.userData, t = decorT * u.speed + u.ph;
      b.position.set(u.cx + Math.sin(t) * 4, 1.1 + Math.sin(t * 2.3) * 0.5, u.cz + Math.cos(t * 0.8) * 4);
      b.rotation.y = Math.atan2(Math.cos(t) * 4, -Math.sin(t * 0.8) * 3.2);
      const a = 0.25 + Math.sin(decorT * 24 + u.ph) * 0.7;
      u.pl.rotation.z = a; u.pr.rotation.z = -a;
    }
    for (let i = 0; i < rangeFlags.length; i++) rangeFlags[i].rotation.y = Math.sin(decorT * 3 + i * 1.7) * 0.35;
  }

  // Landskapet (terreng, innsjø, skog, fjell, gress, skyer, fugler, støv) bygges i js/scenery.js
  const scenery = Scenery.init({ scene: scene, sun: sun, ARENA: ARENA, COARSE: COARSE, canvasTex: canvasTex, mulberry32: mulberry32 });

  // Gårdsbygninger utenfor gjerdet: silo og våningshus
  function buildFarm() {
    const g = new THREE.Group();
    const stone = new THREE.MeshLambertMaterial({ color: 0xeee6d2 });
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, 13, 28), new THREE.MeshLambertMaterial({ map: (function () { const t = corrugatedTexture('#d6cfc0'); t.repeat.set(10, 3); return t; })() }));
    silo.position.set(-39, 6.5, 6);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x8a949e, shininess: 70 }));
    dome.position.set(-39, 13, 6);
    g.add(silo); g.add(dome);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.06, 6, 20), new THREE.MeshLambertMaterial({ color: 0x9a948a }));
      ring.rotation.x = Math.PI / 2; ring.position.set(-39, 2.5 + i * 3, 6); g.add(ring);
    }
    // Våningshus
    const house = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, 6), new THREE.MeshLambertMaterial({ map: (function () { const t = plankTexture('#f0e6cc', 'h'); t.repeat.set(3, 2); return t; })() }));
    wall.position.y = 2.3; house.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3, 4), new THREE.MeshLambertMaterial({ map: (function () { const t = shingleTexture('#8e3b2f'); t.repeat.set(4, 2); return t; })() }));
    roof.rotation.y = Math.PI / 4; roof.position.y = 6.1; roof.scale.set(1, 1, 0.78); house.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 0.2), new THREE.MeshLambertMaterial({ color: 0x5a3b22 }));
    door.position.set(0, 1.2, 3.05); house.add(door);
    [-2.6, 2.6].forEach(function (x) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.2), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
      win.position.set(x, 2.8, 3.05); house.add(win);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.15), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      frame.position.set(x, 2.8, 3.0); house.add(frame);
    });
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), new THREE.MeshLambertMaterial({ color: 0x9a5a48 }));
    chimney.position.set(2.2, 7.2, 0.6); house.add(chimney);
    house.position.set(-41, 0, 18);
    house.rotation.y = Math.PI / 2 - 0.3;
    g.add(house);
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
  }

  buildFence(); buildObstacles(); buildBarn(); buildFarm();
  buildSky(); buildDecor();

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
  const rangeFlags = [];
  (function buildRange() {
    const wood = new THREE.MeshLambertMaterial({ map: woodTexture('#b9884f', 6) });
    const woodLight = new THREE.MeshLambertMaterial({ map: woodTexture('#dcb67d', 6) });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const add = function (mesh, x, y, z, parent) {
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || rangeGroup).add(mesh); return mesh;
    };
    // Trapper med hyller (en per rad appelsiner)
    for (let i = 0; i < 3; i++) {
      const h = RANGE.tierH0 + i * RANGE.tierDH;
      const tier = new THREE.Group();
      tier.position.z = RANGE.tierZ0 - i * RANGE.tierDZ;
      add(new THREE.Mesh(new THREE.BoxGeometry(17.4, h, 1.5), wood), 0, h / 2, 0, tier);
      add(new THREE.Mesh(new THREE.BoxGeometry(17.7, 0.07, 1.65), woodLight), 0, h + 0.035, 0, tier);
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
    // Stolper med vimpler i hver ende av banen
    [-9.6, 9.6].forEach(function (x, i) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.4, 8), wood), x, 2.7, 1.5);
      const flag = new THREE.Group();
      flag.position.set(x, 5.0, 1.5);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(1.7, 0.4); shape.lineTo(0, 0.8); shape.lineTo(0, 0);
      const cloth = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: i ? 0xffd23f : 0xe53935, side: THREE.DoubleSide }));
      flag.add(cloth);
      rangeGroup.add(flag);
      rangeFlags.push(flag);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshPhongMaterial({ color: 0xffd23f, shininess: 100 })), x, 5.5, 1.5);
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
    canvas.width = 512; canvas.height = 256;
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
    const st = BUBBLE_STYLES[style];
    const ctx = b.canvas.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 256, 128);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    roundRect(ctx, 10, 6, 236, 96, 32);
    ctx.fillStyle = st.fill; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 8; ctx.strokeStyle = st.border; ctx.stroke();
    // hale som peker ned mot sauen
    ctx.beginPath(); ctx.moveTo(106, 98); ctx.lineTo(128, 125); ctx.lineTo(150, 98); ctx.closePath();
    ctx.fillStyle = st.fill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(106, 98); ctx.lineTo(128, 125); ctx.lineTo(150, 98);
    ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeStyle = st.border; ctx.stroke();
    ctx.fillStyle = st.fill; ctx.fillRect(112, 94, 32, 9);
    ctx.fillStyle = st.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const len = b.text.length;
    ctx.font = '900 ' + (len >= 4 ? 62 : len === 3 ? 74 : 84) + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(b.text, 128, 56);
    b.tex.needsUpdate = true;
  }

  /* ------------------------------------------------------------------ */
  /* Sauer og appelsiner                                                 */
  /* ------------------------------------------------------------------ */
  const sheepMats = {
    wool: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, envMapIntensity: 0.38 }),
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.65 })
  };

  function buildSheepModel() {
    const D = Detail.sheep();
    const m = new THREE.Group();
    m.add(new THREE.Mesh(D.wool, sheepMats.wool));
    const head = new THREE.Group();
    head.position.set(0, 0.98, 0.64);
    head.add(new THREE.Mesh(D.head, sheepMats.skin));
    m.add(head);
    const legs = [];
    [[-0.3, 0.45], [0.3, 0.45], [-0.3, -0.45], [0.3, -0.45]].forEach(function (p) {
      const pivot = new THREE.Group();
      pivot.position.set(p[0], 0.52, p[1]);
      pivot.add(new THREE.Mesh(D.leg, sheepMats.skin));
      m.add(pivot); legs.push(pivot);
    });
    m.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    m.scale.setScalar(1.15);
    return { model: m, legs: legs, head: head };
  }

  const orangeTex = canvasTex(256, 256, function (ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffb02e'); g.addColorStop(0.5, '#ff9a1a'); g.addColorStop(1, '#e8780a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(200,90,0,0.35)' : 'rgba(255,215,120,0.4)';
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 0.8 + Math.random() * 1.8, 0, 7); ctx.fill();
    }
  });
  // Skallets små groper (brukes som uhevet relieff)
  const orangePeel = canvasTex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 1.6 + Math.random() * 2.2;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(30,30,30,0.8)'); gr.addColorStop(1, 'rgba(154,154,154,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  });
  orangePeel.wrapS = orangePeel.wrapT = THREE.RepeatWrapping;
  const orangeShotTex = canvasTex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#3d9bff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(20,80,200,0.4)' : 'rgba(170,215,255,0.45)';
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 0, 7); ctx.fill();
    }
  });
  const orangeGeo = {
    fruit: new THREE.SphereGeometry(0.48, 36, 26),
    leaf: new THREE.SphereGeometry(0.16, 8, 6),
    stump: new THREE.CylinderGeometry(0.55, 0.7, 0.95, 12),
    stumpTop: new THREE.CylinderGeometry(0.5, 0.5, 0.04, 12),
    ring: new THREE.TorusGeometry(0.7, 0.045, 8, 28)
  };
  const orangeMat = {
    fruit: new THREE.MeshStandardMaterial({ map: orangeTex, bumpMap: orangePeel, bumpScale: 0.9, roughness: 0.4, metalness: 0, envMapIntensity: 0.6 }),
    fruitShot: new THREE.MeshStandardMaterial({ map: orangeShotTex, bumpMap: orangePeel, bumpScale: 0.9, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.7 }),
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
    group.add(scenery.blobShadow(2.4));
    const bubble = makeBubble(value);
    bubble.sprite.position.y = 2.35;
    group.add(bubble.sprite);
    group.position.set(spot.x, 0, spot.z);
    const e = {
      type: 'sheep', value: value, correct: correct, group: group, model: parts.model, legs: parts.legs, head: parts.head,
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
    let prevXs = null;
    for (let r = 0; r < rows; r++) {
      const count = base + (r < extra ? 1 : 0);
      const topY = RANGE.tierH0 + r * RANGE.tierDH + 0.07;
      const z = RANGE.tierZ0 - r * RANGE.tierDZ;
      const xs = layoutRow(count, RANGE.spacing, prevXs);
      prevXs = xs;
      for (let c = 0; c < count; c++) {
        const x = xs[c] * (RANGE.playerZ - z) / (RANGE.playerZ - RANGE.tierZ0);   // perspektiv: bakre rader bredere
        const parts = buildOrangeModel();
        const group = new THREE.Group();
        parts.model.position.y = 0.42;
        group.add(parts.model);
        group.position.set(x, topY, z);
        addEntity({
          type: 'orange', value: 1, correct: false, baseScale: 0.85, baseY: 0.42, group: group, model: parts.model, fruit: parts.fruit,
          bubble: null, state: 'idle', t: 0, spawnT: -Math.random() * 0.5, phase: Math.random() * 6,
          selected: false, shakeT: 0, leaveT: 0, scale: 0
        });
      }
    }
    return rows;
  }
  // Valgt (skutt) gjenstand: appelsiner blir blå, penger får blå tone og en ring
  function setItemSelected(e, on) {
    e.selected = on;
    if (e.type === 'orange') {
      e.fruit.material = on ? orangeMat.fruitShot : orangeMat.fruit;
    } else {
      e.faceMat.color.setHex(on ? 0x7fb4ff : 0xffffff);
      e.bodyMat.color.setHex(on ? 0x7fb4ff : e.bodyColor);
      e.ring.visible = on;
    }
  }

  /* ---------------- Penger: mynter og sedler ---------------- */
  const COIN_R = { 1: 0.3, 5: 0.38, 10: 0.34, 20: 0.44 };
  const COIN_COL = { 1: '#d3dae2', 5: '#d3dae2', 10: '#d3dae2', 20: '#e6b93c' };
  const BILL_COL = { 50: ['#3f9d5a', '#c4ecce'], 100: ['#d6453d', '#ffd4cf'] };
  const moneyTex = {};
  function coinTexture(v) {
    const key = 'c' + v;
    if (!moneyTex[key]) moneyTex[key] = canvasTex(128, 128, function (ctx, w, h) {
      ctx.fillStyle = COIN_COL[v]; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#2b3342'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + (v >= 10 ? 62 : 74) + 'px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(String(v), w / 2, h / 2 - 8);
      ctx.font = '800 26px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('kr', w / 2, h / 2 + 40);
    });
    return moneyTex[key];
  }
  function billTexture(v) {
    const key = 'b' + v;
    if (!moneyTex[key]) moneyTex[key] = canvasTex(256, 128, function (ctx, w, h) {
      const c = BILL_COL[v];
      ctx.fillStyle = c[0]; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = c[1]; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(w - 52, h / 2, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + (v >= 100 ? 70 : 78) + 'px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(String(v), w / 2 - 22, h / 2 - 4);
      ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('kr', w - 52, h / 2 + 2);
    });
    return moneyTex[key];
  }

  function buildMoneyModel(v) {
    const g = new THREE.Group();
    let faceMat, bodyMat, bodyColor, ringR;
    if (COIN_R[v]) {
      const r = COIN_R[v], th = 0.08;
      bodyColor = v === 20 ? 0xcfa02a : 0xaeb6c0;
      bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.78, roughness: 0.3, envMapIntensity: 0.55 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, th, 28), bodyMat);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      faceMat = new THREE.MeshStandardMaterial({ map: coinTexture(v), metalness: 0.45, roughness: 0.4, envMapIntensity: 0.5 });
      const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.97, 28), faceMat);
      face.position.z = th / 2 + 0.003;
      g.add(face);
      ringR = r + 0.14;
    } else {
      const w = 1.3, h = 0.65, th = 0.03;
      bodyColor = 0xf3f1ea;
      bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0, roughness: 0.85, envMapIntensity: 0.4 });
      g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, th), bodyMat));
      faceMat = new THREE.MeshStandardMaterial({ map: billTexture(v), metalness: 0.05, roughness: 0.6, envMapIntensity: 0.5 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      face.position.z = th / 2 + 0.003;
      g.add(face);
      ringR = 0.82;
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.04, 8, 32), orangeMat.ring);
    ring.visible = false;
    g.add(ring);
    g.rotation.x = -0.18;   // lener seg litt bakover
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return { model: g, ring: ring, faceMat: faceMat, bodyMat: bodyMat, bodyColor: bodyColor };
  }

  // x-posisjoner for en rad. Velger forskyvning slik at gjenstandene står i gapene til raden foran (ingen skjuler hverandre)
  function layoutRow(count, spacing, prevXs) {
    const base = [];
    for (let c = 0; c < count; c++) base.push((c - (count - 1) / 2) * spacing);
    if (!prevXs || !prevXs.length) return base;
    let best = base, bestScore = -1;
    [0, spacing / 2, -spacing / 2].forEach(function (off) {
      const xs = base.map(function (x) { return x + off; });
      let score = Infinity;
      xs.forEach(function (x) { prevXs.forEach(function (px) { score = Math.min(score, Math.abs(x - px)); }); });
      if (score > bestScore + 1e-6) { bestScore = score; best = xs; }
    });
    return best;
  }

  const MONEY_PER_ROW = 6;
  const MONEY_SCALE = 1.6;      // penger er store så tallene kan leses fra benken
  function spawnRangeMoney(items) {
    const n = items.length;
    const rows = Math.ceil(n / MONEY_PER_ROW);
    const base = Math.floor(n / rows), extra = n % rows;
    let k = 0, prevXs = null;
    for (let r = 0; r < rows; r++) {
      const count = base + (r < extra ? 1 : 0);
      const topY = RANGE.tierH0 + r * RANGE.tierDH + 0.07;
      const z = RANGE.tierZ0 - r * RANGE.tierDZ;
      const xs = layoutRow(count, 2.4, prevXs);
      prevXs = xs;
      for (let c = 0; c < count; c++) {
        const v = items[k++];
        const x = xs[c] * (RANGE.playerZ - z) / (RANGE.playerZ - RANGE.tierZ0);   // perspektiv: bakre rader bredere
        const parts = buildMoneyModel(v);
        const group = new THREE.Group();
        parts.model.position.y = 0.5 * MONEY_SCALE;
        parts.model.scale.setScalar(MONEY_SCALE);
        group.add(parts.model);
        group.position.set(x, topY, z);
        addEntity({
          type: 'money', value: v, correct: false, group: group, model: parts.model, ring: parts.ring,
          faceMat: parts.faceMat, bodyMat: parts.bodyMat, bodyColor: parts.bodyColor, baseScale: MONEY_SCALE, baseY: 0.5 * MONEY_SCALE, hitR: 0.85,
          bubble: null, state: 'idle', t: 0, spawnT: -Math.random() * 0.5, phase: Math.random() * 6,
          selected: false, shakeT: 0, leaveT: 0, scale: 0
        });
      }
    }
    return rows;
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
      // Hodet: beiter når den står stille, nikker lett når den går
      if (e.head) {
        const tgt = (e.waitT > 0 && Math.sin(e.t * 0.9 + e.phase) > 0.1) ? 0.7 : (walking ? Math.sin(e.phase * 0.5) * 0.06 : 0);
        e.head.rotation.x += (tgt - e.head.rotation.x) * Math.min(1, 6 * dt);
      }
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

    const baseY = e.baseY;
    if (e.type === 'orange') m.rotation.y += dt * (e.selected ? 3.5 : 0.35);
    else if (e.ring) e.ring.rotation.z = e.t * 2;
    const target = e.baseScale * (e.selected ? 1.18 : 1);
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
    for (let i = 0; i < 260; i++) {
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
  function spawnTracer(a, b, color, opacity) {
    const tr = tracers.find(function (t) { return t.life <= 0; }) || tracers[0];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    tr.m.position.copy(a).addScaledVector(dir, 0.5);
    tr.m.scale.set(1, len, 1);
    tr.m.quaternion.setFromUnitVectors(_up, dir.normalize());
    tr.m.material.color.setHex(color || 0xffe066);
    tr.base = opacity || 0.9;
    tr.m.material.opacity = tr.base; tr.m.visible = true; tr.life = 0.12;
  }
  function updateTracers(dt) {
    tracers.forEach(function (t) {
      if (t.life <= 0) return;
      t.life -= dt;
      t.m.material.opacity = Math.max(0, t.life / 0.12) * (t.base || 0.9);
      if (t.life <= 0) t.m.visible = false;
    });
  }

  /* ---------------- Våpeneffekter: prosjektiler, sprut (splat) og glitter ---------------- */
  const RAINBOW = Weapons.RAINBOW;
  function fxColors(spec) { return spec === 'rainbow' ? RAINBOW : spec; }
  function pickOf(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  let camShake = 0;
  const _toCam = new THREE.Vector3();

  const projectiles = [];
  const _sphereGeo = new THREE.SphereGeometry(1, 14, 10);
  const _octaGeo = new THREE.OctahedronGeometry(1);
  const _coneGeo = new THREE.ConeGeometry(1, 2, 10);
  function makeProjectile(fx) {
    const g = new THREE.Group();
    const sz = fx.psize;
    const col = fx.pcolor === 'rainbow' ? 0xffffff : fx.pcolor;
    function add(geo, material, sx, sy, sz2) { const m = new THREE.Mesh(geo, material); m.scale.set(sx, sy, sz2); g.add(m); return m; }
    if (fx.proj === 'rocket') {
      const nose = add(_coneGeo, new THREE.MeshBasicMaterial({ color: col }), sz * 0.8, sz * 1.6, sz * 0.8);
      nose.rotation.x = Math.PI / 2;                         // spissen peker mot +z (retningen den flyr)
      const flame = add(_coneGeo, new THREE.MeshBasicMaterial({ color: 0xff9a1a }), sz * 0.6, sz * 1.5, sz * 0.6);
      flame.rotation.x = -Math.PI / 2; flame.position.z = -sz * 2.6;
    } else if (fx.proj === 'orb') {
      add(_sphereGeo, new THREE.MeshBasicMaterial({ color: col }), sz, sz, sz);
      add(_sphereGeo, new THREE.MeshBasicMaterial({ color: fx.glow, transparent: true, opacity: 0.35, depthWrite: false }), sz * 2, sz * 2, sz * 2);
    } else if (fx.proj === 'shard' || fx.proj === 'star') {
      add(_octaGeo, new THREE.MeshBasicMaterial({ color: col }), sz, sz * 1.5, sz);
    } else if (fx.proj === 'blob') {
      add(_sphereGeo, new THREE.MeshPhongMaterial({ color: col, shininess: 120, specular: 0xffffff, emissive: 0x553300 }), sz, sz, sz);
    } else {
      add(_sphereGeo, new THREE.MeshBasicMaterial({ color: col }), sz, sz, sz);
    }
    return g;
  }

  function launchProjectile(a, b, kind) {
    const w = currentWeapon, fx = w.fx;
    const g = makeProjectile(fx);
    g.position.copy(a);
    g.lookAt(b);
    scene.add(g);
    projectiles.push({ g: g, a: a.clone(), b: b.clone(), t: 0, T: clamp(a.distanceTo(b) / 80, 0.08, 0.5), w: w, kind: kind, hue: Math.random() });
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i], fx = p.w.fx;
      p.t += dt;
      const k = Math.min(1, p.t / p.T);
      p.g.position.lerpVectors(p.a, p.b, k);
      if (fx.proj === 'shard' || fx.proj === 'star') p.g.rotation.z += dt * 14;
      if (fx.proj === 'blob') { const w = 1 + Math.sin(p.t * 60) * 0.18; p.g.scale.set(w, 1 / w, w); }
      if (fx.pcolor === 'rainbow') p.g.children.forEach(function (m) { m.material.color.setHSL((p.hue + p.t * 3) % 1, 1, 0.6); });
      const n = fx.trailN || 1;
      for (let j = 0; j < n; j++) burst(p.g.position, fxColors(fx.trail), 1, 0.5, 0.6);
      if (k >= 1) {
        weaponImpact(p.w, p.b, p.kind);
        scene.remove(p.g);
        p.g.traverse(function (o) { if (o.material) o.material.dispose(); });
        projectiles.splice(i, 1);
      }
    }
  }

  // Sprut: flate klatter som blir liggende en stund (gullkladd, appelsinjuice, frost, sot ...)
  const splats = [];
  const splatGeo = new THREE.PlaneGeometry(1, 1);
  const splatTex = canvasTex(128, 128, function (ctx, w, h) {
    ctx.fillStyle = '#ffffff';
    function dot(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    dot(w / 2, h / 2, 34);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, d = 24 + Math.random() * 14;
      dot(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 12 + Math.random() * 10);
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = 46 + Math.random() * 14;
      dot(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 2 + Math.random() * 4);
    }
  });
  (function () {
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ map: splatTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.visible = false; scene.add(m);
      splats.push({ m: m, life: 0, max: 1, active: false });
    }
  })();
  function spawnSplat(pos, kind, spec) {
    let sp = splats.find(function (x) { return !x.active; });
    if (!sp) sp = splats.reduce(function (a, b) { return a.life / a.max > b.life / b.max ? a : b; });
    sp.m.material.color.setHex(spec.color === 'rainbow' ? pickOf(RAINBOW) : spec.color);
    sp.m.material.opacity = 1;
    sp.m.visible = true; sp.active = true; sp.life = 0; sp.max = spec.life || 5;
    // Flekker langt unna gjøres større så de synes
    const dist = pos.distanceTo(camera.position);
    const size = spec.size * rr(0.85, 1.2) * clamp(0.6 + dist * 0.12, 1, 3.2);
    sp.m.scale.set(size, size, 1);
    if (kind === 'ground') {
      sp.m.rotation.set(-Math.PI / 2, 0, rr(0, 6.28));
      sp.m.position.set(pos.x, 0.04 + Math.random() * 0.01, pos.z);
    } else {
      sp.m.position.copy(pos);
      sp.m.lookAt(camera.position);
      sp.m.position.addScaledVector(_toCam.subVectors(camera.position, pos).normalize(), 0.12);
      sp.m.rotateZ(rr(0, 6.28));
    }
  }
  function updateSplats(dt) {
    for (let i = 0; i < splats.length; i++) {
      const sp = splats[i];
      if (!sp.active) continue;
      sp.life += dt;
      const f = sp.life / sp.max;
      sp.m.material.opacity = f > 0.7 ? Math.max(0, 1 - (f - 0.7) / 0.3) : 1;
      if (f >= 1) { sp.active = false; sp.m.visible = false; }
    }
  }
  function clearSplats() { splats.forEach(function (sp) { sp.active = false; sp.m.visible = false; }); }

  function weaponImpact(w, pos, kind) {
    const fx = w.fx;
    if (kind === 'none') return;
    burst(pos, fxColors(fx.impact), fx.n, fx.speed, fx.up);
    if (fx.splat) spawnSplat(pos, kind, fx.splat);
    if (fx.shake) camShake = Math.max(camShake, fx.shake);
  }

  function muzzleFx(pos) {
    const fx = currentWeapon.fx;
    burst(pos, fxColors(fx.muzzle), 5, 1.2, 1.6);
    if (fx.proj === 'rocket') burst(pos, [0x999999, 0x777777], 4, 0.8, 0.8);
    if (fx.shake) camShake = Math.max(camShake, fx.shake * 0.6);
    muzzleFlash.material.color.setHex(Array.isArray(fx.muzzle) ? pickOf(fx.muzzle) : currentWeapon.flash);
    muzzleFlash.scale.setScalar(0.8 + fx.kick * 0.5);
    muzzleFlash.rotation.z = Math.random() * 6.28;
    muzzleLight.color.copy(muzzleFlash.material.color);
  }

  function fireFx(muz, end, kind) {
    const fx = currentWeapon.fx;
    if (fx.tracer > 0) spawnTracer(muz, end, Weapons.tracerColor(currentWeapon), fx.tracer);
    launchProjectile(muz, end, kind);
    muzzleFx(muz);
  }

  // Glitter og animerte deler på selve våpenet (i våpen-scenen)
  const sparkles = [];
  const sparkleGroup = new THREE.Group();
  gunScene.add(sparkleGroup);
  (function () {
    const geo = new THREE.OctahedronGeometry(1);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false; sparkleGroup.add(m);
      sparkles.push({ m: m, life: 0, max: 1, active: false, base: 0.03 });
    }
  })();
  let sparkleAcc = 0, fxTime = 0;
  function clearSparkles() { sparkles.forEach(function (sp) { sp.active = false; sp.m.visible = false; }); sparkleAcc = 0; }
  function updateSparkles(dt) {
    sparkleGroup.position.copy(gun.position);
    sparkleGroup.rotation.copy(gun.rotation);
    sparkleGroup.scale.copy(gun.scale);
    const spec = currentWeapon.fx.sparkle;
    if (spec) {
      sparkleAcc += dt * spec.rate;
      while (sparkleAcc >= 1) {
        sparkleAcc -= 1;
        const sp = sparkles.find(function (x) { return !x.active; });
        if (!sp) break;
        sp.active = true; sp.life = 0; sp.max = rr(0.4, 0.8); sp.base = rr(0.025, 0.06);
        sp.m.position.set(rr(-0.13, 0.13), rr(-0.12, 0.2), rr(-0.75, 0.1));
        sp.m.material.color.setHex(pickOf(fxColors(spec.colors)));
        sp.m.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3));
        sp.m.visible = true;
      }
    }
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      if (!sp.active) continue;
      sp.life += dt;
      const f = sp.life / sp.max;
      sp.m.scale.setScalar(Math.max(0.0001, sp.base * Math.sin(Math.PI * Math.min(1, f))));
      sp.m.rotation.y += dt * 6;
      if (f >= 1) { sp.active = false; sp.m.visible = false; }
    }
  }
  function updateGunAnim(dt) {
    fxTime += dt;
    Weapons.animate(gun, fxTime, gunKick);
    // Lys fra munningen mens blinken vises (lyset finnes alltid, så lysoppsettet aldri endres)
    muzzleLight.intensity = flashT > 0 ? 2.6 : 0;
    if (muzzleFlash) { muzzleLight.position.copy(muzzleFlash.position); gun.localToWorld(muzzleLight.position); }
    const spins = gun.userData.spin || [];
    for (let i = 0; i < spins.length; i++) spins[i].rotation[spins[i].userData.spin.axis] += spins[i].userData.spin.speed * dt;
    const gl = currentWeapon.fx.glint, mats = gun.userData.glint || [];
    if (gl) for (let i = 0; i < mats.length; i++) { mats[i].emissive.setHex(gl.color); mats[i].emissiveIntensity = 0.1 + 0.28 * (0.5 + 0.5 * Math.sin(fxTime * 5)); }
  }

  /* ------------------------------------------------------------------ */
  /* Våpen (vises i egen scene så det aldri går inn i vegger)            */
  /* ------------------------------------------------------------------ */
  const gun = new THREE.Group();
  let muzzleFlash;
  // Belysning av våpenet: himmel/bakke-lys, varmt hovedlys, kjølig kantlys bakfra og lys fra munningen
  gunScene.add(new THREE.HemisphereLight(0xdcecff, 0x7a6248, 0.4));
  (function () {
    const key = new THREE.DirectionalLight(0xfff0d8, 0.8); key.position.set(1.5, 2.2, 1.2); gunScene.add(key);
    const rim = new THREE.DirectionalLight(0x9cc8ff, 0.55); rim.position.set(-2, 1.2, -1.6); gunScene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.12); fill.position.set(-1, -0.5, 1.5); gunScene.add(fill);
  })();
  const muzzleLight = new THREE.PointLight(0xffffff, 0, 1.6, 2);
  gunScene.add(muzzleLight);
  gun.scale.setScalar(0.8);
  gun.position.set(0.27, -0.24, -0.66); gun.rotation.y = 0.07;
  gunScene.add(gun);

  let currentWeapon = Weapons.byId(Store.getWeapon());
  function equipWeapon(id, announce) {
    if (!Store.owns(id)) id = 'ball';
    currentWeapon = Weapons.byId(id);
    muzzleFlash = Weapons.build(gun, id);
    clearSparkles();
    Store.setWeapon(id);
    $('btnWeapon').textContent = currentWeapon.icon;
    Menu.refresh();
    if (announce) toast(currentWeapon.icon + ' ' + currentWeapon.name, 'info', 1200);
  }
  function cycleWeapon(dir) {
    const owned = Weapons.list.filter(function (w) { return Store.owns(w.id); });
    if (owned.length < 2) { toast('Du har bare ett våpen ennå – tjen flere som premie!', 'info', 1800); return; }
    let i = owned.indexOf(currentWeapon);
    i = (i + dir + owned.length) % owned.length;
    equipWeapon(owned[i].id, true);
  }
  function selectWeaponByNumber(n) {
    const w = Weapons.list[n];
    if (w && Store.owns(w.id)) equipWeapon(w.id, true);
  }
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
    if (window.__freeCam) { const fc = window.__freeCam; camera.position.set(fc.x, fc.y, fc.z); camera.rotation.set(fc.pitch, fc.yaw, 0); }   // bare til testing
    if (camShake > 0) {
      camShake = Math.max(0, camShake - dt * 1.2);
      camera.position.x += (Math.random() - 0.5) * camShake * 0.4;
      camera.position.y += (Math.random() - 0.5) * camShake * 0.4;
      camera.rotation.z = (Math.random() - 0.5) * camShake * 0.08;
    } else camera.rotation.z = 0;

    gunKick *= Math.exp(-11 * dt);
    gun.position.set(0.27 + Math.sin(bobT * 0.5) * 0.012 * moveAmount,
      -0.24 + Math.abs(Math.sin(bobT)) * 0.012 * moveAmount - gunKick * 0.02,
      -0.65 + gunKick * 0.08);
    gun.rotation.x = gunKick * 0.22;
    if (window.__gunPose) { const gp = window.__gunPose; gun.position.set(gp.p[0], gp.p[1], gp.p[2]); gun.rotation.set(gp.r[0], gp.r[1], gp.r[2]); gun.scale.setScalar(gp.s); }   // testverktøy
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
  // Trær: tynn stamme nederst, bredere grankrone høyere opp (ikke en stor usynlig sylinder)
  function treeRadiusAt(ob, y) {
    const s = ob.s;
    if (y < 0 || y > 5.6 * s) return 0;
    if (y < 1.3 * s) return 0.42 * s;
    return Math.max(0.42 * s, 1.75 * s * (1 - (y - 1.3 * s) / (4.4 * s)));
  }
  function rayTree(o, d, ob) {
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-8) return null;
    const R = 1.75 * ob.s;
    const ox = o.x - ob.x, oz = o.z - ob.z;
    const b = 2 * (ox * d.x + oz * d.z);
    const c = ox * ox + oz * oz - R * R;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    let t1 = (-b - sq) / (2 * a);
    const t2 = (-b + sq) / (2 * a);
    if (t2 <= 0) return null;
    t1 = Math.max(t1, 0.01);
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = t1 + (t2 - t1) * i / steps;
      if (Math.hypot(ox + d.x * t, oz + d.z * t) < treeRadiusAt(ob, o.y + d.y * t)) return t;
    }
    return null;
  }
  function rayCylinder(o, d, ob) {
    if (ob.shape === 'tree') return rayTree(o, d, ob);
    const a = d.x * d.x + d.z * d.z;
    if (a < 1e-8) return null;
    const ox = o.x - ob.x, oz = o.z - ob.z;
    const b = 2 * (ox * d.x + oz * d.z);
    const R = ob.br || ob.r;
    const c = ox * ox + oz * oz - R * R;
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
      spheres = [[p.x, 1.0, p.z, 1.3], [p.x, 2.35, p.z, br]];
    } else {
      spheres = [[p.x, p.y + e.model.position.y, p.z, e.hitR || 0.62]];   // appelsin (litt raus treffflate)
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
    Sfx.shoot(currentWeapon.sfx);
    gunKick = currentWeapon.fx.kick; flashT = 0.06; muzzleFlash.visible = true;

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
    fireFx(_muz, _end, best.kind);

    if (best.kind === 'ground' || best.kind === 'obstacle') {
      burst(_end, [0x8a6b3f, 0x6f8f46, 0xb59a6a], 5, 1.4, 2.2);
    } else if (best.kind === 'entity') {
      hitMarker();
      if (best.e.type === 'sheep') onSheepHit(best.e); else onItemHit(best.e);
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
  let taskTime = 0;      // sekunder brukt på nåværende oppgave (teller ikke i pause/overgang)
  let results = [];      // ett resultat per løste oppgave
  let roundNew = [];     // våpen vunnet i denne runden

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

  function typeInfo(id) { return MathGen.TYPES.filter(function (t) { return t.id === id; })[0]; }
  function isItem(e) { return e.type === 'orange' || e.type === 'money'; }
  function selectedItems() {
    return entities.filter(function (e) { return isItem(e) && e.selected && e.state === 'idle'; });
  }
  // Det som telles opp i regnestykket: antall appelsiner (dele) eller sum kroner (penger)
  function shotValue() {
    const sel = selectedItems();
    if (task && task.type === 'money') return sel.reduce(function (sum, e) { return sum + e.value; }, 0);
    return sel.length;
  }

  function renderProblem() {
    // X byttes med et farget tall som viser det Leo har skutt så langt
    let xHtml = '<span class="x">X</span>';
    if (task.kind === 'range' && selectedItems().length > 0) xHtml = '<span class="count">' + shotValue() + '</span>';
    $('problemText').innerHTML = task.text.replace('X', xHtml);
    $('qnum').textContent = String(taskIdx + 1);
    $('score').textContent = String(score);
    const ti = typeInfo(task.type);
    $('typeLabel').textContent = ti.icon + ' ' + ti.name;
  }

  function updateAnswerBox() {
    const box = $('answerBox');
    if (!task || task.kind !== 'range') { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const sel = selectedItems();
    if (task.type === 'money') {
      box.textContent = sel.length === 0
        ? '💰 Skyt mynter og sedler som blir ' + task.target + ' kr!'
        : '💰 Du har skutt ' + shotValue() + ' kr  →  skyt blinken «Svaret er avgitt»!';
    } else {
      const c = sel.length;
      box.textContent = c === 0
        ? '🍊 Skyt appelsiner – så mange som svaret er!'
        : '🍊 Du har skutt ' + c + (c === 1 ? ' appelsin' : ' appelsiner') + '  →  skyt blinken «Svaret er avgitt»!';
    }
  }

  function loadTask(i) {
    clearEntities();
    clearSplats();
    cooldown = 0;
    taskIdx = i;
    task = tasks[i];
    if (task.kind === 'duel') { startDuelTask(); return; }
    taskMistakes = 0;
    taskTime = 0;
    state = 'playing';
    $('problemHint').textContent = task.hint;
    $('timerLimit').textContent = '🎁 ' + task.limit + ' s';
    if (task.kind === 'sheep') {
      if (rangeMode) {   // tilbake fra skytebanen til beitet
        player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.vx = player.vz = 0;
      }
      setRangeMode(false);
      targetGroup.visible = false;
      task.options.forEach(function (v) { spawnSheep(v, task.answers.indexOf(v) !== -1); });
    } else {
      player.x = 0; player.z = RANGE.playerZ; player.yaw = 0; player.pitch = 0.1; player.vx = player.vz = 0; player.y = 0;
      targetGroup.visible = true;
      if (task.type === 'div') {
        setRangeMode(true, Math.ceil(task.n / RANGE.perRow));
        spawnRangeOranges(task.n);
        toast('🍊 Skytebane! ' + task.n + ' ÷ ' + task.d, 'info', 2600);
      } else {
        setRangeMode(true, Math.ceil(task.items.length / MONEY_PER_ROW));
        spawnRangeMoney(task.items);
        toast('💰 Skytebane! Skyt ' + task.target + ' kr', 'info', 2600);
      }
    }
    renderProblem();
    updateAnswerBox();
    hudT = 1;
    updateTimerHud(0);
  }

  function showHints() {
    if (task.kind === 'sheep') {
      entities.forEach(function (e) {
        if (e.correct && e.state === 'idle') setBubbleStyle(e.bubble, 'hint');
      });
    } else if (task.type === 'div') {
      $('problemHint').textContent = 'Tips: ' + task.d + ' × ? = ' + task.n;
    } else {
      $('problemHint').textContent = 'Tips: Det går an å få ' + task.target + ' kr med ' + task.combo.length + ' penger.';
    }
  }

  function recordMistake() {
    mistakes++; taskMistakes++;
    flash('red');
    Sfx.wrong();
    const need = task.kind === 'sheep' ? 3 : 2;
    if (taskMistakes >= need) { showHints(); }
  }

  let blockSummaries = [];   // én oppsummering per ferdig blokk i denne runden

  // Når alle 5 oppgavene av en type er løst: samlet score, rekord og våpenpremie.
  // Premie: ALLE oppgavene riktig første gang (0 feil) OG innenfor tidsgrensen på hver. Våpenet huskes videre.
  function evaluateBlock(type) {
    const rs = results.filter(function (r) { return r.type === type; });
    const score = rs.reduce(function (sum, r) { return sum + r.score; }, 0);
    const correct = rs.filter(function (r) { return r.mistakes === 0; }).length;
    const mist = rs.reduce(function (sum, r) { return sum + r.mistakes; }, 0);
    const time = rs.reduce(function (sum, r) { return sum + r.time; }, 0);
    const slow = rs.filter(function (r) { return !r.inTime; }).length;
    const newHigh = Store.setHigh(type, score);
    Store.addStat('blocks', 1); Store.addStat('score', Math.max(0, score));
    const w = Weapons.forType(type);
    let prize;
    if (rs.length === MathGen.PER_TYPE && mist === 0 && slow === 0) {
      if (Store.unlock(w.id)) { prize = { state: 'new' }; roundNew.push(w); equipWeapon(w.id); }
      else prize = { state: 'owned' };
    } else {
      const reasons = [];
      if (mist) reasons.push(mist + (mist === 1 ? ' feil' : ' feil'));
      if (slow) reasons.push(slow + ' for sakte');
      prize = { state: 'fail', reasons: reasons };
    }
    return { type: type, score: score, correct: correct, mistakes: mist, slow: slow, time: time, newHigh: newHigh, prize: prize, weapon: w };
  }

  function solved(entitiesHit) {
    const sc = MathGen.scoreTask(task, taskMistakes, taskTime);
    score += sc.total;
    results.push({
      type: task.type, level: task.level, mistakes: taskMistakes, time: taskTime, limit: task.limit,
      score: sc.total, perfect: sc.perfect, inTime: sc.inTime
    });
    $('score').textContent = String(score);
    state = 'transition';
    transitionT = 1.9;
    flash('green');
    Sfx.correct();
    Sfx.happyBleat();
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
      toast(BAD[Math.floor(Math.random() * BAD.length)] + '  −25', 'bad', 1500);
    }
    e.shakeT = 0.6;
    Sfx.sadBleat();
    const pos = e.group.position.clone(); pos.y = 1.2;
    burst(pos, [0xffffff, 0xf2efe6], 8, 2.4, 3.5);
  }

  // Skyt en appelsin eller et pengestykke: den skifter farge og tallet i regnestykket teller opp. Skyt igjen for å angre.
  function onItemHit(e) {
    setItemSelected(e, !e.selected);
    if (e.type === 'money') { if (e.selected) Sfx.coin(); else Sfx.deselect(); }
    else if (e.selected) Sfx.select(); else Sfx.deselect();
    const pos = e.group.position.clone(); pos.y += 0.5;
    const on = e.type === 'money' ? [0x3d9bff, 0xaed6ff, 0xffe27a] : [0x3d9bff, 0xaed6ff, 0xffffff];
    const off = e.type === 'money' ? [0xffe27a, 0xd3dae2, 0xffffff] : [0xff9a1a, 0xffc15a, 0xffffff];
    burst(pos, e.selected ? on : off, 8, 2.2, 3);
    renderProblem();
    updateAnswerBox();
  }

  let targetPulse = 0;
  function onTargetHit() {
    Sfx.ding();
    targetPulse = 1;
    const sel = selectedItems();
    if (sel.length === 0) {
      toast(task.type === 'money' ? 'Skyt først noen penger!' : 'Skyt først noen appelsiner!', 'info', 1800);
      return;
    }
    if (MathGen.check(task, [shotValue()])) {
      solved(sel);
    } else {
      recordMistake();
      toast('Ikke helt riktig – prøv igjen!  −25', 'bad', 2000);
      sel.forEach(function (e) { setItemSelected(e, false); e.shakeT = 0.6; });
      renderProblem();
      updateAnswerBox();
    }
  }

  function nextTask() {
    // Etter 5. oppgave av en type vises resultatskjermen med scorebaren. Ellers rett til neste oppgave.
    if (task.ordinal === MathGen.PER_TYPE - 1) showBlockResult(taskIdx + 1 >= tasks.length);
    else loadTask(taskIdx + 1);
  }

  /* ---------------- Tid i HUD ---------------- */
  let hudT = 0;
  function updateTimerHud(dt) {
    hudT += dt;
    if (hudT < 0.1 || !task) return;
    hudT = 0;
    $('timerText').textContent = '⏱ ' + taskTime.toFixed(1) + ' s';
    $('timerFill').style.width = (clamp(taskTime / (2 * task.limit), 0, 1) * 100) + '%';
    $('statsLeft').classList.toggle('over', taskTime > task.limit);
  }

  /* ---------------- Start / slutt ---------------- */
  function spawnMenuSheep() { [7, 12, 24, 9, 16, 5].forEach(function (v) { spawnSheep(v, false); }); }

  function startGame() {
    Sfx.init();
    Menu.closeWeapons();
    tasks = MathGen.makeRound(Menu.selectedTypes());
    score = 0; mistakes = 0; playTime = 0; results = []; roundNew = []; blockSummaries = [];
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.vx = player.vz = 0; player.y = 0;
    $('qtotal').textContent = String(tasks.length);
    $('menu').classList.add('hidden');
    $('finish').classList.add('hidden');
    $('pause').classList.add('hidden');
    $('hud').classList.remove('hidden');
    loadTask(0);
    if (state !== 'duel') { if (touchMode) $('touch').classList.remove('hidden'); else requestLock(); }
  }

  function toggleSound() {
    const muted = Sfx.toggleMute();
    Store.setMuted(muted);                                  // lydvalget huskes
    $('pauseMute').textContent = muted ? '🔇 Lyd av' : '🔊 Lyd på';
    if (state === 'playing' || state === 'transition') toast(muted ? '🔇 Lyd av' : '🔊 Lyd på', 'info', 900);
  }

  // Avbryter runden og går tilbake til startsiden
  function abortToMenu() {
    Duel.stop();
    if (document.pointerLockElement) document.exitPointerLock();
    Menu.closeWeapons();
    setRangeMode(false);
    targetGroup.visible = false;
    clearEntities();
    clearSplats();
    resetTouch();
    task = null;
    showMenu();
  }

  function showMenu() {
    state = 'menu';
    $('finish').classList.add('hidden');
    $('pause').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    $('menu').classList.remove('hidden');
    Menu.refresh();
    if (!entities.length) spawnMenuSheep();
  }

  function fmtTime(s) {
    s = Math.round(s);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  /* ---------------- Bukkekamp (2D-duell) ---------------- */
  let duelResult = null;

  function startDuelTask() {
    state = 'duel';
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    resetTouch();
    if (document.pointerLockElement) document.exitPointerLock();
    setRangeMode(false);
    targetGroup.visible = false;
    clearEntities();
    clearSplats();
    Duel.start({ onEnd: onDuelEnd, onQuit: abortToMenu });
  }

  // Score 0–500 for duellen: seier gir mye, men både nøyaktighet og fart teller
  function duelScore(r) {
    const total = r.correct + r.wrong + r.timeouts;
    const acc = total ? r.correct / total : 0;
    const speed = clamp((4.5 - r.avgTime) / (4.5 - 1.5), 0, 1);
    if (r.won) return Math.round(200 + 200 * acc + 100 * speed);
    return Math.round(Math.min(240, 120 * acc + 80 * speed + 8 * r.correct));
  }

  function onDuelEnd(res) {
    Duel.stop();
    duelResult = res;
    const sc = duelScore(res);
    const bad = res.wrong + res.timeouts;
    score += sc;
    mistakes += bad;
    results.push({
      type: 'goat', level: 0, mistakes: bad, time: res.times.reduce(function (a, b) { return a + b; }, 0), limit: 0,
      score: sc, perfect: bad === 0, inTime: true
    });
    showBlockResult(taskIdx + 1 >= tasks.length);
  }

  // Premie (Steinslynge): vinn uten en eneste feil og med snitt under 3 sekunder
  function evaluateDuel() {
    const r = duelResult;
    const sc = duelScore(r);
    const bad = r.wrong + r.timeouts;
    const newHigh = Store.setHigh('goat', sc);
    Store.addStat('blocks', 1); Store.addStat('score', Math.max(0, sc)); Store.addStat('goatPlayed', 1);
    if (r.won) Store.addStat('goatWins', 1);
    const w = Weapons.forType('goat');
    let prize;
    if (r.won && bad === 0 && r.avgTime <= 3.0) {
      if (Store.unlock(w.id)) { prize = { state: 'new' }; roundNew.push(w); equipWeapon(w.id); }
      else prize = { state: 'owned' };
    } else {
      const reasons = [];
      if (!r.won) reasons.push('Leo tapte kampen');
      if (bad) reasons.push(bad + (bad === 1 ? ' feil' : ' feil'));
      if (r.avgTime > 3.0) reasons.push('snitt ' + r.avgTime.toFixed(1) + ' s (maks 3,0)');
      prize = { state: 'fail', reasons: reasons };
    }
    return {
      type: 'goat', score: sc, correct: r.correct, mistakes: bad, slow: 0,
      time: r.times.reduce(function (a, b) { return a + b; }, 0), newHigh: newHigh, prize: prize, weapon: w,
      chips: [
        r.won ? '🐐 Bukken falt i stupet!' : '😵 Leo ble stanget utfor',
        '✔ ' + r.correct + ' riktige' + (bad ? ' · ❌ ' + bad + ' feil' : ''),
        '⏱ snitt ' + r.avgTime.toFixed(1) + ' s',
        '⭐ ' + sc + ' / ' + (MathGen.PER_TYPE * 100) + ' poeng'
      ]
    };
  }

  // Resultatskjerm etter hver blokk (final = siste blokk i runden → viser også samlet oppsummering)
  function showBlockResult(final) {
    const info = task.type === 'goat' ? evaluateDuel() : evaluateBlock(task.type);
    blockSummaries.push(info);
    state = final ? 'finished' : 'blockresult';
    setRangeMode(false);
    targetGroup.visible = false;
    clearEntities();
    clearSplats();
    spawnMenuSheep();
    if (document.pointerLockElement) document.exitPointerLock();

    const total = results.reduce(function (sum, r) { return sum + r.score; }, 0);
    Menu.renderResult({
      mode: final ? 'final' : 'block', info: info, summaries: blockSummaries, total: total, mistakes: mistakes,
      nextType: final ? null : tasks[taskIdx + 1].type
    });
    Menu.refresh();

    if (info.prize.state === 'new') Sfx.fanfare(); else Sfx.correct();
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    resetTouch();
    $('finish').classList.remove('hidden');
    if (info.prize.state === 'new' || info.score >= MathGen.PER_TYPE * 80) {
      burst(new THREE.Vector3(player.x, 2, player.z - 3), CONFETTI, 40, 5, 7);
    }
  }

  // Videre fra resultatskjermen til neste blokk
  function continueAfterBlock() {
    if (state !== 'blockresult') return;
    $('finish').classList.add('hidden');
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0; player.vx = player.vz = 0; player.y = 0;
    $('hud').classList.remove('hidden');
    loadTask(taskIdx + 1);
    if (state !== 'duel') { if (touchMode) $('touch').classList.remove('hidden'); else requestLock(); }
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
  $('nextBtn').addEventListener('click', continueAfterBlock);
  $('toMenuBtn').addEventListener('click', showMenu);
  $('finishWeapons').addEventListener('click', function () { Menu.openWeapons(); });
  $('pauseWeapons').addEventListener('click', function (e) { e.stopPropagation(); Menu.openWeapons(); });
  $('pauseMenu').addEventListener('click', function (e) { e.stopPropagation(); abortToMenu(); });
  $('pauseMute').addEventListener('click', function (e) { e.stopPropagation(); toggleSound(); });

  /* ---------------- Input ---------------- */
  window.addEventListener('keydown', function (e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) e.preventDefault();
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    if (e.code === 'KeyM') toggleSound();
    if (e.code === 'KeyF' && (state === 'playing' || state === 'transition')) shoot();
    if (state === 'playing' || state === 'transition') {
      if (e.code === 'KeyQ') cycleWeapon(-1);
      else if (e.code === 'KeyE') cycleWeapon(1);
      else if (/^Digit[1-9]$/.test(e.code)) selectWeaponByNumber(Number(e.code.slice(5)) - 1);
    }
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
      if (document.pointerLockElement !== canvas && !fallbackMode) requestLock();   // skyt likevel – ikke svelg klikket
      shoot();
    }
  });

  /* ---------------- Berøringsstyring (iPad / nettbrett) ---------------- */
  // Venstre side: flytende joystick for å gå. Høyre side: dra for å se deg rundt,
  // trykk på en sau/appelsin for å skyte på den. Knapper: SKYT (rett frem), hopp, pause, lyd.
  const touchEl = $('touch');
  const JOY_R = 56;
  let joyId = null, joyOx = 0, joyOy = 0;
  let lookId = null, lookLast = null, lookStart = null, joyStart = null;
  const btnTouches = {}; // touch-id -> knappeelement

  function resetTouch() {
    joyId = null; lookId = null; lookLast = null; lookStart = null; joyStart = null;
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

  // Trykk på skjermen: regn om til skjermkoordinater i selve tegneflaten, og hjelp til å treffe.
  // En finger er mye mindre presis enn en mus, så vi sikter mot nærmeste sau/appelsin/mynt (kropp eller tallboble)
  // hvis trykket er innenfor ca. 110 piksler fra den. Er det ingenting i nærheten, skytes det rett frem mot siktet (som den røde knappen gjorde).
  const _pv = new THREE.Vector3();
  function tapShoot(x, y) {
    const r = renderer.domElement.getBoundingClientRect();
    const w = r.width || window.innerWidth, h = r.height || window.innerHeight;
    const nx = ((x - r.left) / w) * 2 - 1, ny = -((y - r.top) / h) * 2 + 1;
    if (state === 'playing') {
      camera.updateMatrixWorld();
      let bestD = 110, bx = null, by = null;
      for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (e.state !== 'idle') continue;
        const p = e.group.position;
        const pts = e.type === 'sheep' ? [[p.x, 1.2, p.z], [p.x, 2.35, p.z]] : [[p.x, p.y + e.model.position.y, p.z]];
        for (let k = 0; k < pts.length; k++) {
          _pv.set(pts[k][0], pts[k][1], pts[k][2]).project(camera);
          if (_pv.z > 1 || _pv.z < -1) continue;
          const d = Math.hypot((_pv.x - nx) * w / 2, (_pv.y - ny) * h / 2);
          if (d < bestD) {
            bestD = d;
            if (e.type === 'sheep') { _pv.set(p.x, 1.2, p.z).project(camera); }
            bx = _pv.x; by = _pv.y;
          }
        }
      }
      if (bx !== null) { shoot(bx, by); return; }
    }
    shoot();
  }

  // Fjern "hengende" fingre (f.eks. hvis en finger ble løftet mens skjermen skiftet)
  function dropStaleTouches(e) {
    const live = function (id) { for (let k = 0; k < e.touches.length; k++) if (e.touches[k].identifier === id) return true; return false; };
    if (joyId !== null && !live(joyId)) {
      joyId = null; joyStart = null; touchMove.x = 0; touchMove.y = 0;
      $('joyBase').style.display = 'none'; $('joyHint').style.display = '';
    }
    if (lookId !== null && !live(lookId)) { lookId = null; lookStart = null; lookLast = null; }
  }

  touchEl.addEventListener('touchstart', function (e) {
    e.preventDefault();
    if (state !== 'playing' && state !== 'transition') return;
    dropStaleTouches(e);
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const btn = t.target && t.target.closest ? t.target.closest('.tbtn') : null;
      if (btn) {
        btn.classList.add('down');
        btnTouches[t.identifier] = btn;
        if (btn.id === 'btnFire') shoot();
        else if (btn.id === 'btnJump') touchJump = true;
        else if (btn.id === 'btnWeapon') cycleWeapon(1);
        else if (btn.id === 'btnPause') { resetTouch(); pauseGame(); return; }
        continue;
      }
      if (t.clientX < window.innerWidth * 0.42 && joyId === null) {
        joyId = t.identifier; joyOx = t.clientX; joyOy = t.clientY;
        joyStart = { t: performance.now(), moved: 0 };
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
        if (joyStart) joyStart.moved = Math.max(joyStart.moved, d);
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
        // Kort trykk uten å dra = skyt der man trykket (også på venstre side)
        if (e.type === 'touchend' && joyStart && joyStart.moved < 40 && performance.now() - joyStart.t < 650) tapShoot(t.clientX, t.clientY);
        joyStart = null;
        joyId = null; touchMove.x = 0; touchMove.y = 0;
        $('joyBase').style.display = 'none'; $('joyHint').style.display = '';
      }
      if (t.identifier === lookId) {
        // Kort trykk uten å dra = skyt der man trykket
        if (e.type === 'touchend' && lookStart && lookStart.moved < 44 && performance.now() - lookStart.t < 650) {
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
  document.addEventListener('touchmove', function (e) { if (state !== 'menu' && state !== 'finished' && state !== 'blockresult' && state !== 'duel' && state !== 'paused') e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', function () { if (document.hidden && fallbackMode && !window.__noAutoPause) pauseGame(); });

  if (COARSE) enableTouchMode();
  window.addEventListener('touchstart', enableTouchMode, { passive: true, capture: true });

  /* ------------------------------------------------------------------ */
  /* Hovedløkke                                                          */
  /* ------------------------------------------------------------------ */
  let last = performance.now();
  let menuAngle = 0.6;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'duel') return;   // 2D-duellen tegner seg selv
    update(dt);
    renderer.clear();
    renderer.render(scene, camera);
    if (state !== 'menu' && state !== 'finished' && state !== 'blockresult') {   // våpenet vises ikke på startsiden
      renderer.clearDepth();
      renderer.render(gunScene, gunCam);
    }
  }

  function update(dt) {
    const active = state === 'playing' || state === 'transition';
    if (state === 'paused' || state === 'duel') { return; }
    if (active) {
      playTime += dt;
      if (state === 'playing') taskTime += dt;
      updateTimerHud(dt);
      movePlayer(dt);
      cooldown = Math.max(0, cooldown - dt);
    } else if (state === 'menu' || state === 'finished' || state === 'blockresult') {
      // rolig kamerakjøring rundt beitet i menyen
      menuAngle += dt * 0.07;
      const R = 12.5;
      player.x = Math.sin(menuAngle) * R; player.z = Math.cos(menuAngle) * R;
      player.yaw = menuAngle; player.pitch = -0.1; player.y = 0; moveAmount = 0;
    }
    updateCamera(dt);
    updateEntities(dt);
    updateParticles(dt);
    updateTracers(dt);
    updateProjectiles(dt);
    updateSplats(dt);
    if (state !== 'menu' && state !== 'finished' && state !== 'blockresult') { updateSparkles(dt); updateGunAnim(dt); }

    if (state === 'transition') {
      transitionT -= dt;
      if (transitionT <= 0) nextTask();
    }
    // Blinken pulserer litt
    if (targetGroup.visible) {
      targetPulse = Math.max(0, targetPulse - dt * 2.5);
      const hasSel = entities.some(function (e) { return isItem(e) && e.selected; });
      const s = 1 + targetPulse * 0.12 + (hasSel ? Math.sin(performance.now() / 160) * 0.025 : 0);
      targetBoard.scale.setScalar(s);
    }
    animateDecor(dt);
    scenery.update(dt);
  }

  /* Meny: oppgavetyper og våpen + sauer i bakgrunnen */
  Menu.init({ onWeapon: function (id) { equipWeapon(id, false); } });
  equipWeapon(Store.getWeapon());
  if (Store.isMuted()) { Sfx.setMuted(true); $('pauseMute').textContent = '🔇 Lyd av'; }
  spawnMenuSheep();

  requestAnimationFrame(frame);

  /* Testkrok (brukes bare til automatisk testing) */
  window.__leo = {
    get gun() { return gun; },
    get flash() { return muzzleFlash; },
    holdFlash: function () { flashT = 99; muzzleFlash.visible = true; },
    get state() { return state; },
    get task() { return task; },
    get entities() { return entities; },
    get score() { return score; },
    get mistakes() { return mistakes; },
    get results() { return results; },
    get duelResult() { return duelResult; },
    measure: function (n) {
      renderer.info.reset(); renderer.clear(); renderer.render(scene, camera);
      const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      const t0 = performance.now(); for (let i = 0; i < (n || 20); i++) { renderer.clear(); renderer.render(scene, camera); } renderer.getContext().finish();
      info.msPerFrame = (performance.now() - t0) / (n || 20);
      return info;
    },
    get blocks() { return blockSummaries; },
    continueAfterBlock: continueAfterBlock,
    get tasks() { return tasks; },
    get taskTime() { return taskTime; },
    set taskTime(v) { taskTime = v; },
    equipWeapon: equipWeapon,
    get weapon() { return currentWeapon; },
    showMenu: showMenu,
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
