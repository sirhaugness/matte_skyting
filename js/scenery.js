/* Landskap: rullende terreng, innsjø, skog, fjell, bølgende gress og blomster, skyer, fugler og støv i lufta.
 * Alt er tegnet i kode (ingen bildefiler). Tunge ting er "instansiert", så det koster få tegnekall. */
(function (root) {
  'use strict';

  function init(ctx) {
    const scene = ctx.scene, ARENA = ctx.ARENA, COARSE = ctx.COARSE;
    const canvasTex = ctx.canvasTex;

    /* ---------------- Hjelpere ---------------- */
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function sstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

    function makeNoise(seed) {
      const rnd = ctx.mulberry32(seed);
      const G = 256, grid = new Float32Array(G * G);
      for (let i = 0; i < grid.length; i++) grid[i] = rnd();
      function v(x, y) {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
        const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = yi & 255, y1 = (yi + 1) & 255;
        const a = grid[(y0 << 8) | x0], b = grid[(y0 << 8) | x1], c = grid[(y1 << 8) | x0], d = grid[(y1 << 8) | x1];
        return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
      }
      function fbm(x, y, oct) {
        let s = 0, a = 0.5, f = 1;
        for (let i = 0; i < (oct || 4); i++) { s += a * v(x * f, y * f); f *= 2; a *= 0.5; }
        return s;
      }
      return { v: v, fbm: fbm };
    }
    const N = makeNoise(1234);
    const N2 = makeNoise(777);

    const LAKE = { x: -30, z: -64, r: 20 };
    const BARN = { x: -34, z: -6 }, MILL = { x: 36, z: -26 };

    // Høyde i terrenget: flatt rundt beitet, rolige åser lenger ut, og et basseng for innsjøen
    const LAKE_ANG = Math.atan2(LAKE.z, LAKE.x);
    function heightAt(x, z) {
      const r = Math.hypot(x, z);
      const t = sstep(55, 160, r);
      let h = t * (4 + 26 * N.fbm(x * 0.011 + 3, z * 0.011 + 9));
      h += sstep(40, 170, r) * 3 * (N.fbm(x * 0.05, z * 0.05) - 0.4);
      // Lavere åser i retning innsjøen, så den synes fra beitet
      let da = Math.abs(Math.atan2(z, x) - LAKE_ANG); if (da > Math.PI) da = Math.PI * 2 - da;
      h *= 1 - 0.93 * clamp(1 - da / 0.55, 0, 1) * (1 - sstep(95, 150, r));
      const d = Math.hypot(x - LAKE.x, z - LAKE.z);
      if (d < 32) { const k = 1 - sstep(LAKE.r * 0.55, 32, d); h = h * (1 - k * 0.9) - 3.2 * k; }
      return h;
    }

    /* ---------------- Terreng ---------------- */
    const grassTex = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#e4e4e4'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        c.strokeStyle = Math.random() < 0.55 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.28)';
        c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 6); c.stroke();
      }
      for (let i = 0; i < 40; i++) {
        c.fillStyle = 'rgba(0,0,0,0.035)';
        c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 16, 0, 7); c.fill();
      }
    });
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(110, 110);

    (function buildTerrain() {
      const SEG = COARSE ? 96 : 140;
      const geo = new THREE.PlaneGeometry(440, 440, SEG, SEG);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position, colors = new Float32Array(p.count * 3);
      const meadow = new THREE.Color(0x68b542), dark = new THREE.Color(0x3d8a3b), rock = new THREE.Color(0x8a9378);
      const sand = new THREE.Color(0xd2c492), tmp = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z);
        p.setY(i, h);
        const r = Math.hypot(x, z), n = N.v(x * 0.07 + 11, z * 0.07 + 5);
        tmp.copy(meadow).lerp(dark, clamp(n * 0.8 + sstep(60, 150, r) * 0.45, 0, 1) * 0.75);
        if (h > 10) tmp.lerp(rock, clamp((h - 10) / 16, 0, 0.65));
        const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
        if (h < 0.35 && dl < 36) tmp.lerp(sand, clamp((0.35 - h) / 1.6, 0, 0.9));
        colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      // Relieff i gresset: normalkart av tilfeldige blader og klumper, så lyset danner fine skygger i bakken
      const S = 256, hh = new Float32Array(S * S), rr = ctx.mulberry32(5);
      for (let i = 0; i < 2600; i++) {
        const cx = rr() * S, cy = rr() * S, r = 1.5 + rr() * 5, a = rr() * 6.28, hgt = 0.4 + rr() * 0.6;
        for (let k = -r * 2; k <= r * 2; k += 0.75) {
          const x = Math.floor((cx + Math.cos(a) * k + S) % S), y = Math.floor((cy + Math.sin(a) * k + S) % S);
          hh[y * S + x] += hgt * (1 - Math.abs(k) / (r * 2));
        }
      }
      const cvn = document.createElement('canvas'); cvn.width = cvn.height = S;
      const cn = cvn.getContext('2d'), im = cn.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = hh[y * S + ((x + 1) % S)] - hh[y * S + ((x + S - 1) % S)], dy = hh[((y + 1) % S) * S + x] - hh[((y + S - 1) % S) * S + x];
        let nx = -dx * 1.4, ny = -dy * 1.4, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const o = (y * S + x) * 4; im.data[o] = (nx * 0.5 + 0.5) * 255; im.data[o + 1] = (ny * 0.5 + 0.5) * 255; im.data[o + 2] = (nz * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
      }
      cn.putImageData(im, 0, 0);
      const grassNormal = new THREE.CanvasTexture(cvn);
      grassNormal.wrapS = grassNormal.wrapT = THREE.RepeatWrapping; grassNormal.repeat.set(110, 110);
      grassNormal.anisotropy = grassTex.anisotropy;
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, normalMap: grassNormal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95, metalness: 0, envMapIntensity: 0.3 }));
      mesh.receiveShadow = true;
      scene.add(mesh);
    })();

    /* ---------------- Fjell i det fjerne ---------------- */
    (function buildMountains() {
      const SEG = 200, RINGS = COARSE ? 10 : 16, r0 = 188, r1 = 335;
      const pos = [], col = [], idx = [];
      const haze = new THREE.Color(0xbcd4e8), low = new THREE.Color(0x4a8758), mid = new THREE.Color(0x7c8a8e), snow = new THREE.Color(0xf6faff), c = new THREE.Color();
      for (let j = 0; j <= RINGS; j++) {
        const dist = j / RINGS, rr = r0 + (r1 - r0) * dist;
        for (let i = 0; i <= SEG; i++) {
          const a = (i / SEG) * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
          const sil = N2.fbm(Math.cos(a) * 2.3 + 5, Math.sin(a) * 2.3 + 9, 5);
          const ridge = 1 - Math.abs(2 * N2.fbm(x * 0.011 + 40, z * 0.011 + 17, 4) - 1);
          const bell = Math.pow(Math.sin(Math.PI * dist), 1.15);
          const y = 18 + (20 + 105 * sil) * (0.35 + 0.9 * ridge) * bell;
          pos.push(x, y, z);
          if (y < 34) c.copy(low).lerp(mid, sstep(18, 34, y));
          else c.copy(mid).lerp(snow, sstep(58, 82, y));
          c.lerp(haze, 0.32 + 0.22 * (1 - bell));
          col.push(c.r, c.g, c.b);
        }
      }
      for (let j = 0; j < RINGS; j++) for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i, b = a + 1, d = a + SEG + 1, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0, fog: false, side: THREE.DoubleSide }));
      scene.add(m);
    })();

    /* ---------------- Innsjø ---------------- */
    let waterNormal = null;
    (function buildLake() {
      // Normalkart av bølger (summerte sinus-bølger)
      const S = 128, hgt = new Float32Array(S * S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S * Math.PI * 2, v = y / S * Math.PI * 2;
        hgt[y * S + x] = Math.sin(u * 3 + Math.sin(v * 2) * 1.5) * 0.5 + Math.sin(v * 4 + u) * 0.35 + Math.sin((u + v) * 6) * 0.18;
      }
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const cc = cv.getContext('2d'), img = cc.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x + S - 1) % S)];
        const dy = hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x];
        let nx = -dx * 2.2, ny = -dy * 2.2, nz = 1;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const o = (y * S + x) * 4;
        img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
      }
      cc.putImageData(img, 0, 0);
      waterNormal = new THREE.CanvasTexture(cv);
      waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
      waterNormal.repeat.set(9, 9);
      const water = new THREE.Mesh(new THREE.CircleGeometry(32, 64),
        new THREE.MeshPhongMaterial({ color: 0x2c88c4, shininess: 150, specular: 0xffffff, normalMap: waterNormal, normalScale: new THREE.Vector2(0.45, 0.45), transparent: true, opacity: 0.93 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(LAKE.x, -0.35, LAKE.z);
      scene.add(water);

      // Siv rundt bredden og vannliljeblader
      const rnd = ctx.mulberry32(31);
      const reedGeo = new THREE.ConeGeometry(0.035, 1.3, 4).translate(0, 0.65, 0);
      const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 170);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pp = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      let n = 0;
      for (let i = 0; i < 520 && n < 170; i++) {
        const a = rnd() * Math.PI * 2, rr = 22 + rnd() * 10;
        const x = LAKE.x + Math.cos(a) * rr, z = LAKE.z + Math.sin(a) * rr, h = heightAt(x, z);
        if (h < -0.7 || h > 0.5) continue;
        pp.set(x, Math.max(h, -0.35) - 0.05, z);
        e.set((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3); q.setFromEuler(e);
        sc.set(1, 0.7 + rnd() * 0.9, 1);
        m4.compose(pp, q, sc); reeds.setMatrixAt(n, m4);
        col.setHSL(0.22 + rnd() * 0.08, 0.45, 0.3 + rnd() * 0.12); reeds.setColorAt(n, col);
        n++;
      }
      reeds.count = n; reeds.instanceMatrix.needsUpdate = true; if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true;
      scene.add(reeds);

      const padGeo = new THREE.CircleGeometry(0.45, 10).rotateX(-Math.PI / 2);
      const pads = new THREE.InstancedMesh(padGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 40);
      let k = 0;
      for (let i = 0; i < 40; i++) {
        const a = rnd() * Math.PI * 2, rr = 10 + rnd() * 14;
        pp.set(LAKE.x + Math.cos(a) * rr, -0.3, LAKE.z + Math.sin(a) * rr);
        e.set(0, rnd() * 6.28, 0); q.setFromEuler(e); sc.setScalar(0.7 + rnd() * 0.9);
        m4.compose(pp, q, sc); pads.setMatrixAt(k, m4);
        col.setHSL(0.3, 0.5, 0.32 + rnd() * 0.1); pads.setColorAt(k, col); k++;
      }
      pads.instanceMatrix.needsUpdate = true; if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
      scene.add(pads);
    })();

    /* ---------------- Skog (instansiert, detaljerte trær) ---------------- */
    (function buildForest() {
      const rnd = ctx.mulberry32(9001);
      const count = COARSE ? 170 : 430;
      const list = [];
      let tries = 0;
      while (list.length < count && tries < count * 40) {
        tries++;
        const a = rnd() * Math.PI * 2, rr = 26 + Math.pow(rnd(), 0.85) * 135;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if (Math.abs(x) < 24 && Math.abs(z) < 24) continue;
        if (Math.hypot(x - LAKE.x, z - LAKE.z) < 33) continue;
        // Trefritt gap mot innsjøen, så den synes fra beitet
        if (rr < 85) { let da = Math.abs(a - Math.atan2(LAKE.z, LAKE.x)); if (da > Math.PI) da = Math.PI * 2 - da; if (da < 0.2) continue; }
        if (Math.hypot(x - BARN.x, z - BARN.z) < 15 || Math.hypot(x - MILL.x, z - MILL.z) < 11) continue;
        if (N.fbm(x * 0.045 + 20, z * 0.045 + 4, 3) < (rr < 45 ? 0.5 : 0.43)) continue;
        list.push({ x: x, z: z, y: heightAt(x, z), s: 0.85 + rnd() * 0.9, ry: rnd() * 6.28, kind: rnd() < 0.72 ? 0 : 1, tint: rnd() });
      }
      const spruce = list.filter(function (t) { return t.kind === 0; });
      const broad = list.filter(function (t) { return t.kind === 1; });
      const mk = function (geo, n) {
        return new THREE.InstancedMesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6, specular: 0x223322 }), Math.max(1, n));
      };
      const meshes = [mk(Detail.spruce(), spruce.length), mk(Detail.broadleaf(), broad.length)];
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pp = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      [spruce, broad].forEach(function (arr, k) {
        arr.forEach(function (t, i) {
          pp.set(t.x, t.y, t.z); eu.set(0, t.ry, 0); q.setFromEuler(eu); sc.setScalar(t.s * (k === 0 ? 1.15 : 1));
          m4.compose(pp, q, sc); meshes[k].setMatrixAt(i, m4);
          // Fargen ganges med fargene i selve treet: nær hvitt gir små variasjoner mellom trær
          col.setHSL(0.3 + (t.tint - 0.5) * 0.12, 0.2 * t.tint, 0.8 + t.tint * 0.2);
          meshes[k].setColorAt(i, col);
        });
        meshes[k].count = arr.length;
        meshes[k].instanceMatrix.needsUpdate = true; if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true;
        scene.add(meshes[k]);
      });
    })();

    /* ---------------- Bølgende gress og blomster ---------------- */
    const timeU = { value: 0 };
    function applySway(material, amp) {
      material.onBeforeCompile = function (shader) {
        shader.uniforms.uTime = timeU;
        shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' +
          ' float ph = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.45;\n' +
          ' float sw = sin(uTime * 1.7 + ph) * 0.09 + sin(uTime * 3.1 + ph * 1.7) * 0.03;\n' +
          ' transformed.x += sw * position.y * ' + (amp || 3).toFixed(1) + ';\n' +
          ' transformed.z += sw * position.y * ' + ((amp || 3) * 0.55).toFixed(1) + ';\n#endif');
      };
    }

    (function buildGrass() {
      const rnd = ctx.mulberry32(4242);
      // Én tuft = 5 spisse blader med mørk bunn og lys tupp
      const pos = [], cols = [];
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + rnd() * 0.6, len = 0.26 + rnd() * 0.2, wid = 0.04;
        const ca = Math.cos(ang), sa = Math.sin(ang), bx = ca * 0.04, bz = sa * 0.04, tx = bx + ca * 0.13, tz = bz + sa * 0.13;
        pos.push(bx - sa * wid, 0, bz + ca * wid, bx + sa * wid, 0, bz - ca * wid, tx, len, tz);
        cols.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      applySway(mat, 3);
      const spots = COARSE ? 1100 : 2800;
      const mesh = new THREE.InstancedMesh(g, mat, spots);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pp = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      let n = 0;
      for (let i = 0; i < spots * 2 && n < spots; i++) {
        const far = rnd() < 0.3;
        const x = (rnd() * 2 - 1) * (far ? 70 : ARENA + 6), z = (rnd() * 2 - 1) * (far ? 70 : ARENA + 6);
        if (Math.abs(x) < 2.2 && z > -17 && z < 19) continue;              // ikke på stien
        if (Math.hypot(x - LAKE.x, z - LAKE.z) < 33) continue;
        pp.set(x, heightAt(x, z), z);
        eu.set((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3); q.setFromEuler(eu);
        sc.setScalar(0.7 + rnd() * 0.7);
        m4.compose(pp, q, sc); mesh.setMatrixAt(n, m4);
        col.setHSL(0.2 + rnd() * 0.12, 0.55 + rnd() * 0.2, 0.3 + rnd() * 0.16); mesh.setColorAt(n, col);
        n++;
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);

      // Blomster: stilk + hode
      const fcount = COARSE ? 220 : 650;
      const stemMat = new THREE.MeshLambertMaterial({ color: 0x4f9a3a });
      const headMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      applySway(stemMat, 3); applySway(headMat, 3);
      const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 3).translate(0, 0.15, 0), stemMat, fcount);
      const heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0).scale(1, 0.55, 1).translate(0, 0.31, 0), headMat, fcount);
      const palette = [0xffffff, 0xffe45c, 0xff7aa8, 0xb48cff, 0xff9a3c, 0x7fc8ff];
      let f = 0;
      for (let i = 0; i < fcount * 3 && f < fcount; i++) {
        const x = (rnd() * 2 - 1) * (ARENA + 8), z = (rnd() * 2 - 1) * (ARENA + 8);
        if (Math.abs(x) < 2.4 && z > -17 && z < 19) continue;
        pp.set(x, heightAt(x, z), z);
        eu.set(0, rnd() * 6.28, 0); q.setFromEuler(eu); sc.setScalar(0.8 + rnd() * 0.6);
        m4.compose(pp, q, sc); stems.setMatrixAt(f, m4); heads.setMatrixAt(f, m4);
        col.setHex(palette[Math.floor(rnd() * palette.length)]); heads.setColorAt(f, col);
        stems.setColorAt(f, col.setHex(0xffffff));
        f++;
      }
      stems.count = heads.count = f;
      stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; heads.instanceColor.needsUpdate = true; stems.instanceColor.needsUpdate = true;
      scene.add(stems); scene.add(heads);
    })();

    /* ---------------- Skyer (myke sprites) ---------------- */
    const clouds = [];
    (function buildClouds() {
      const rnd = ctx.mulberry32(555);
      const puff = canvasTex(128, 128, function (c, w, h) {
        for (let i = 0; i < 10; i++) {
          const x = w * (0.25 + rnd() * 0.5), y = h * (0.3 + rnd() * 0.4), r = w * (0.16 + rnd() * 0.2);
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        }
      });
      const top = new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false, opacity: 0.95 });
      const under = new THREE.SpriteMaterial({ map: puff, color: 0xbfd0e6, transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
      const nCl = COARSE ? 6 : 9;
      for (let i = 0; i < nCl; i++) {
        const g = new THREE.Group();
        const n = COARSE ? 5 : 8;
        const size = 34 + rnd() * 30;
        for (let j = 0; j < n; j++) {
          const lower = j < n * 0.4;
          const s = new THREE.Sprite(lower ? under : top);
          const k = size * (0.7 + rnd() * 0.7);
          s.scale.set(k, k * 0.62, 1);
          s.position.set((j - n / 2) * size * 0.42 + (rnd() - 0.5) * 8, lower ? -size * 0.12 : (rnd() * 0.12) * size, (rnd() - 0.5) * 10);
          g.add(s);
        }
        const a = rnd() * Math.PI * 2, rr = 140 + rnd() * 160;
        g.position.set(Math.cos(a) * rr, 62 + rnd() * 40, Math.sin(a) * rr);
        g.userData = { a: a, rr: rr, speed: 0.0035 + rnd() * 0.004, y: g.position.y };
        scene.add(g);
        clouds.push(g);
      }
    })();

    /* ---------------- Fugler ---------------- */
    const birds = [];
    (function buildBirds() {
      const rnd = ctx.mulberry32(88);
      const wingGeo = new THREE.PlaneGeometry(0.9, 0.34).rotateX(-Math.PI / 2).translate(0.45, 0, 0);
      const mat = new THREE.MeshBasicMaterial({ color: 0x2a3142, side: THREE.DoubleSide });
      for (let i = 0; i < (COARSE ? 4 : 8); i++) {
        const g = new THREE.Group();
        const wl = new THREE.Group(), wr = new THREE.Group();
        wl.add(new THREE.Mesh(wingGeo, mat)); const rw = new THREE.Mesh(wingGeo, mat); rw.scale.x = -1; wr.add(rw);
        g.add(wl); g.add(wr);
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), mat); body.scale.set(1, 0.8, 2); g.add(body);
        g.scale.setScalar(1.4);
        g.userData = { a: rnd() * 6.28, rr: 45 + rnd() * 60, y: 38 + rnd() * 24, speed: (0.07 + rnd() * 0.07) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6.28, wl: wl, wr: wr };
        scene.add(g);
        birds.push(g);
      }
    })();

    /* ---------------- Støv og frøtotter i lufta ---------------- */
    let pollen = null, pollenBase = null;
    (function buildPollen() {
      const n = COARSE ? 70 : 170, rnd = ctx.mulberry32(99);
      const pos = new Float32Array(n * 3);
      pollenBase = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pollenBase[i * 3] = (rnd() * 2 - 1) * (ARENA + 4); pollenBase[i * 3 + 1] = 0.4 + rnd() * 6; pollenBase[i * 3 + 2] = (rnd() * 2 - 1) * (ARENA + 4);
      }
      pos.set(pollenBase);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dot = canvasTex(32, 32, function (c, w, h) {
        const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
        gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.4, 'rgba(255,240,170,0.5)'); gr.addColorStop(1, 'rgba(255,240,170,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      });
      pollen = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75 }));
      pollen.frustumCulled = false;
      scene.add(pollen);
    })();

    /* ---------------- Kontaktskygge under figurer ---------------- */
    const blobTex = canvasTex(64, 64, function (c, w, h) {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.55, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    function blobShadow(size) {
      const m = new THREE.Mesh(blobGeo, blobMat);
      m.scale.set(size, 1, size);
      m.position.y = 0.045;
      m.renderOrder = 1;
      return m;
    }

    /* ---------------- Oppdatering hver frame ---------------- */
    let t = 0;
    function update(dt) {
      t += dt;
      timeU.value = t;
      if (waterNormal) { waterNormal.offset.x += dt * 0.012; waterNormal.offset.y += dt * 0.007; }
      for (let i = 0; i < clouds.length; i++) {
        const g = clouds[i], u = g.userData;
        u.a += dt * u.speed;
        g.position.set(Math.cos(u.a) * u.rr, u.y, Math.sin(u.a) * u.rr);
      }
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i], u = b.userData;
        u.a += dt * u.speed;
        b.position.set(Math.cos(u.a) * u.rr, u.y + Math.sin(t * 0.5 + u.ph) * 3, Math.sin(u.a) * u.rr);
        b.rotation.y = -u.a + (u.speed > 0 ? 0 : Math.PI);
        const f = Math.sin(t * 7 + u.ph) * 0.7;
        u.wl.rotation.z = f; u.wr.rotation.z = -f;
      }
      if (pollen) {
        const p = pollen.geometry.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          p[i] = pollenBase[i] + Math.sin(t * 0.35 + i) * 0.9;
          p[i + 1] = pollenBase[i + 1] + Math.sin(t * 0.5 + i * 0.7) * 0.5 + ((t * 0.12 + i) % 3.0) * 0.15;
          p[i + 2] = pollenBase[i + 2] + Math.cos(t * 0.3 + i) * 0.9;
        }
        pollen.geometry.attributes.position.needsUpdate = true;
      }
    }

    return { heightAt: heightAt, update: update, blobShadow: blobShadow };
  }

  root.Scenery = { init: init };
})(window);
