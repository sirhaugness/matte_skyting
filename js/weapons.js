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
        sparkle: { colors: [0xffe27a, 0xffffff, 0xffd23a], rate: 18 }, glint: { color: 0xb07a00 } } },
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

  // Standard-materiale: blankhet (shininess) og specular gjøres om til ruhet og metall. Gull og is blir ekte blanke.
  function mat(color, o) {
    o = o || {};
    const sh = o.shininess == null ? 50 : o.shininess;
    const params = { color: color, roughness: Math.max(0.12, 1 - Math.min(sh, 150) / 170), metalness: o.metal != null ? o.metal : (sh >= 100 ? 0.75 : 0.08), envMapIntensity: 0.85 };
    if (o.transparent) { params.transparent = true; params.opacity = o.opacity == null ? 1 : o.opacity; }
    return new THREE.MeshStandardMaterial(params);
  }
  function put(g, geo, material, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }
  // Animerte deler: spin = { axis, speed }. Glitrende materialer: userData.glint = true
  function spinner(obj, axis, speed) { obj.userData.spin = { axis: axis, speed: speed }; return obj; }
  function glints(m) { m.userData.glint = true; return m; }

  // Hånd og rød genserarm (Leo) + skjefte
  function arm(g, handleColor) {
    put(g, new THREE.BoxGeometry(0.09, 0.2, 0.1), mat(handleColor), 0, -0.15, 0.13, 0.3);
    put(g, new THREE.BoxGeometry(0.11, 0.1, 0.15), mat(0xf2c29b, { shininess: 5 }), 0, -0.2, 0.14);
    put(g, new THREE.BoxGeometry(0.15, 0.15, 0.45), mat(0xe03b3b, { shininess: 5 }), 0.02, -0.24, 0.42, -0.15);
  }

  // Sylinder mellom to punkter (brukes til greiner og strikk)
  function limb(g, a, b, r, material) {
    const va = new THREE.Vector3(a[0], a[1], a[2]), vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = vb.clone().sub(va), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 7), material);
    m.position.copy(va).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.add(m);
    return m;
  }

  const builders = {
    sling: function (g) {
      const wood = mat(0x8a5a2b, { shininess: 20 }), band = mat(0x2a2428, { shininess: 5 });
      limb(g, [0, -0.12, 0.04], [0, 0.1, -0.28], 0.042, wood);
      limb(g, [0, 0.1, -0.28], [-0.11, 0.26, -0.42], 0.03, wood);
      limb(g, [0, 0.1, -0.28], [0.11, 0.26, -0.42], 0.03, wood);
      limb(g, [-0.11, 0.26, -0.42], [0, 0.17, -0.1], 0.009, band);
      limb(g, [0.11, 0.26, -0.42], [0, 0.17, -0.1], 0.009, band);
      put(g, new THREE.BoxGeometry(0.07, 0.025, 0.05), mat(0x7a4a2b), 0, 0.17, -0.1);
      put(g, new THREE.SphereGeometry(0.05, 10, 8), mat(0x8d9097, { shininess: 15 }), 0, 0.21, -0.12);
      arm(g, 0x6b4a2b);
      return -0.52;
    },
    blaster: function (g) {
      put(g, new THREE.BoxGeometry(0.13, 0.16, 0.5), mat(0x2b6fe0), 0, 0, 0);
      put(g, new THREE.BoxGeometry(0.135, 0.03, 0.3), mat(0xffffff), 0, 0.02, -0.02);
      put(g, new THREE.CylinderGeometry(0.045, 0.05, 0.36, 12), mat(0xffd23f), 0, 0.04, -0.4, Math.PI / 2);
      put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12), mat(0xff5a36), 0, 0.04, -0.6, Math.PI / 2);
      put(g, new THREE.SphereGeometry(0.075, 12, 10), mat(0x7fe3ff, { transparent: true, opacity: 0.8 }), 0, 0.14, -0.05);
      arm(g, 0x1c4aa8);
      return -0.66;
    },
    sun: function (g) {
      put(g, new THREE.BoxGeometry(0.13, 0.15, 0.42), glints(mat(0xffb81c, { shininess: 90 })), 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.34, 12), mat(0xff7a00), 0, 0.04, -0.38, Math.PI / 2);
      [-0.22, -0.31].forEach(function (z) { put(g, new THREE.TorusGeometry(0.058, 0.014, 8, 16), mat(0xffe14a), 0, 0.04, z); });
      // Solhode som roterer: kjerne + stråler
      const head = new THREE.Group();
      head.position.set(0, 0.04, -0.62);
      head.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe14a })));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        put(head, new THREE.ConeGeometry(0.02, 0.09, 4), new THREE.MeshBasicMaterial({ color: 0xffa31a }),
          Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0, 0, 0, a - Math.PI / 2);
      }
      spinner(head, 'z', 2.5);
      g.add(head);
      arm(g, 0xc4730a);
      return -0.74;
    },
    ice: function (g) {
      put(g, new THREE.BoxGeometry(0.13, 0.15, 0.45), glints(mat(0x7fd8ff, { shininess: 110 })), 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6), glints(mat(0xe8f8ff, { shininess: 110 })), 0, 0.04, -0.4, Math.PI / 2);
      const shard = glints(mat(0xbdeeff, { shininess: 120, transparent: true, opacity: 0.92 }));
      [[-0.07, 0.1, -0.2, 0.2], [0.07, 0.1, -0.28, -0.2], [0, 0.14, -0.36, 0], [-0.08, 0.0, -0.32, 0.4], [0.08, 0.0, -0.4, -0.4]].forEach(function (s) {
        put(g, new THREE.ConeGeometry(0.03, 0.17, 5), shard, s[0], s[1], s[2], -Math.PI / 2, 0, s[3]);
      });
      spinner(put(g, new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: 0x9fe9ff }), 0, 0.04, -0.68), 'y', 3);
      arm(g, 0x3b8fc4);
      return -0.76;
    },
    rocket: function (g) {
      put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.72, 16), mat(0xe5392f), 0, 0.03, -0.25, Math.PI / 2);
      put(g, new THREE.ConeGeometry(0.085, 0.2, 16), mat(0xfff4d6), 0, 0.03, -0.7, -Math.PI / 2);
      [-0.08, -0.42].forEach(function (z) { put(g, new THREE.TorusGeometry(0.088, 0.016, 8, 20), mat(0xffd23f), 0, 0.03, z); });
      put(g, new THREE.BoxGeometry(0.03, 0.05, 0.14), mat(0x333844), 0, 0.14, -0.2);
      [-1, 1].forEach(function (s) { put(g, new THREE.BoxGeometry(0.16, 0.02, 0.12), mat(0xffd23f), 0.09 * s, 0.03, 0.08); });
      // Flamme i bakenden som flakker
      spinner(put(g, new THREE.ConeGeometry(0.05, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0xff9a1a }), 0, 0.03, 0.17, Math.PI / 2), 'y', 14);
      arm(g, 0x8f1f18);
      return -0.82;
    },
    cannon: function (g) {
      const s = put(g, new THREE.SphereGeometry(0.13, 16, 12), mat(0xff8a00, { shininess: 30 }), 0, 0, 0);
      s.scale.set(1, 0.95, 1.3);
      put(g, new THREE.CylinderGeometry(0.06, 0.115, 0.46, 16), mat(0xff9a1a, { shininess: 30 }), 0, 0.02, -0.36, Math.PI / 2);
      put(g, new THREE.TorusGeometry(0.115, 0.02, 8, 20), mat(0x3fae3a), 0, 0.02, -0.6);
      const leaf = new THREE.SphereGeometry(0.06, 8, 6);
      const l1 = put(g, leaf, mat(0x3fae3a), 0.05, 0.15, -0.02, 0, 0, 0.5); l1.scale.set(1.8, 0.35, 1);
      const l2 = put(g, leaf, mat(0x3fae3a), -0.05, 0.15, 0.02, 0, 0, -0.5); l2.scale.set(1.8, 0.35, 1);
      arm(g, 0xb85f00);
      return -0.68;
    },
    rainbow: function (g) {
      put(g, new THREE.BoxGeometry(0.13, 0.15, 0.4), mat(0xffffff, { shininess: 80 }), 0, 0, -0.02);
      RB.forEach(function (c, i) {
        put(g, new THREE.CylinderGeometry(0.052, 0.052, 0.072, 14), mat(c, { shininess: 90 }), 0, 0.04, -0.28 - i * 0.072, Math.PI / 2);
      });
      spinner(put(g, new THREE.OctahedronGeometry(0.075), mat(0xffd23f, { shininess: 100 }), 0, 0.16, -0.04), 'y', 3.5);
      arm(g, 0x8a4bd1);
      return -0.76;
    },
    gold: function (g) {
      const gold = glints(mat(0xf2c230, { shininess: 130, specular: 0xffffff }));
      put(g, new THREE.BoxGeometry(0.12, 0.14, 0.36), gold, 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.043, 0.32, 14), gold, 0, 0.03, -0.34, Math.PI / 2);
      put(g, new THREE.TorusGeometry(0.045, 0.012, 8, 16), glints(mat(0xffe27a, { shininess: 130 })), 0, 0.03, -0.5);
      // Mynt som snurrer på siden
      const coinHolder = new THREE.Group();
      coinHolder.position.set(0.08, 0.01, 0);
      put(coinHolder, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), glints(mat(0xffe27a, { shininess: 150, specular: 0xffffff })), 0, 0, 0, 0, 0, Math.PI / 2);
      spinner(coinHolder, 'y', 3);
      g.add(coinHolder);
      put(g, new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b5c }), 0, 0.09, -0.1);
      arm(g, 0xa87a10);
      return -0.58;
    }
  };

  // Bygger våpenet inn i gruppen (fjerner det gamle). Returnerer mynningsblitsen.
  // group.userData.spin = animerte deler, group.userData.glint = glitrende materialer
  function build(group, id) {
    while (group.children.length) group.remove(group.children[0]);
    const w = byId(id);
    const tipZ = builders[w.build](group);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: w.flash }));
    flash.position.set(0, 0.04, tipZ - 0.04);
    flash.visible = false;
    group.add(flash);
    const spins = [], glintMats = [];
    group.traverse(function (o) {
      if (o.userData && o.userData.spin) spins.push(o);
      if (o.isMesh && o.material && o.material.userData && o.material.userData.glint && glintMats.indexOf(o.material) === -1) glintMats.push(o.material);
    });
    group.userData.spin = spins;
    group.userData.glint = glintMats;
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

  root.Weapons = { list: LIST, byId: byId, forType: forType, build: build, tracerColor: tracerColor, RAINBOW: RB };
})(window);
