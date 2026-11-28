/* Våpen: data (navn, premie-type, lyd, farger) og 3D-modeller som vises i Leos hånd.
 * Hvert våpen (unntatt startvåpenet) er premie for en oppgavetype. */
(function (root) {
  'use strict';

  const LIST = [
    { id: 'ball', name: 'Ballblaster', icon: '🔫', type: null, color: '#2b6fe0',
      desc: 'Leos vanlige blaster.',
      tracer: 0xffe066, flash: 0xfff1a0, sfx: { f: 900, to: 140, type: 'square', noise: 2600, vol: 0.1 }, build: 'blaster' },
    { id: 'sun', name: 'Solstråle', icon: '☀️', type: 'add', color: '#ffb81c',
      desc: 'Skyter varme solstråler.',
      tracer: 0xffd23f, flash: 0xfff3a0, sfx: { f: 1300, to: 520, type: 'triangle', noise: 4200, vol: 0.14 }, build: 'sun' },
    { id: 'ice', name: 'Isblaster', icon: '❄️', type: 'sub', color: '#7fd8ff',
      desc: 'Skyter iskalde krystaller.',
      tracer: 0xaee8ff, flash: 0xd8f6ff, sfx: { f: 1900, to: 320, type: 'sine', noise: 6500, vol: 0.14 }, build: 'ice' },
    { id: 'rocket', name: 'Rakettkaster', icon: '🚀', type: 'mul', color: '#e5392f',
      desc: 'Stor og brølende rakett.',
      tracer: 0xff8a3c, flash: 0xffb347, sfx: { f: 320, to: 60, type: 'sawtooth', noise: 900, vol: 0.14 }, build: 'rocket' },
    { id: 'cannon', name: 'Appelsinkanon', icon: '🍊', type: 'div', color: '#ff8a00',
      desc: 'Dunker avgårde saftige skudd.',
      tracer: 0xff9a1a, flash: 0xffd27a, sfx: { f: 520, to: 90, type: 'square', noise: 1500, vol: 0.14 }, build: 'cannon' },
    { id: 'rainbow', name: 'Regnbuekanon', icon: '🌈', type: 'pattern', color: '#b26bff',
      desc: 'Hvert skudd får nye farger.',
      tracer: 'rainbow', flash: 0xffffff, sfx: { f: 700, to: 1500, type: 'triangle', noise: 3200, vol: 0.14 }, build: 'rainbow' },
    { id: 'gold', name: 'Gullpistolen', icon: '🪙', type: 'money', color: '#f2c230',
      desc: 'Skinner som gull og klinger.',
      tracer: 0xffe27a, flash: 0xfff0a8, sfx: { f: 1500, to: 900, type: 'sine', noise: 5200, vol: 0.14 }, build: 'gold' }
  ];

  function byId(id) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }
  function forType(type) {
    for (let i = 0; i < LIST.length; i++) if (LIST[i].type === type) return LIST[i];
    return null;
  }

  function mat(color, o) { return new THREE.MeshPhongMaterial(Object.assign({ color: color, shininess: 50 }, o || {})); }
  function put(g, geo, material, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }
  // Hånd og rød genserarm (Leo) + skjefte
  function arm(g, handleColor) {
    const h = put(g, new THREE.BoxGeometry(0.09, 0.2, 0.1), mat(handleColor), 0, -0.15, 0.13, 0.3);
    put(g, new THREE.BoxGeometry(0.11, 0.1, 0.15), mat(0xf2c29b, { shininess: 5 }), 0, -0.2, 0.14);
    put(g, new THREE.BoxGeometry(0.15, 0.15, 0.45), mat(0xe03b3b, { shininess: 5 }), 0.02, -0.24, 0.42, -0.15);
    return h;
  }

  const builders = {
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
      put(g, new THREE.BoxGeometry(0.13, 0.15, 0.42), mat(0xffb81c, { shininess: 90 }), 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.34, 12), mat(0xff7a00), 0, 0.04, -0.38, Math.PI / 2);
      [-0.22, -0.31].forEach(function (z) { put(g, new THREE.TorusGeometry(0.058, 0.014, 8, 16), mat(0xffe14a), 0, 0.04, z); });
      put(g, new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe14a }), 0, 0.04, -0.62);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        put(g, new THREE.ConeGeometry(0.02, 0.09, 4), new THREE.MeshBasicMaterial({ color: 0xffa31a }),
          Math.cos(a) * 0.11, 0.04 + Math.sin(a) * 0.11, -0.62, 0, 0, a - Math.PI / 2);
      }
      arm(g, 0xc4730a);
      return -0.74;
    },
    ice: function (g) {
      put(g, new THREE.BoxGeometry(0.13, 0.15, 0.45), mat(0x7fd8ff, { shininess: 110 }), 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6), mat(0xe8f8ff, { shininess: 110 }), 0, 0.04, -0.4, Math.PI / 2);
      const shard = mat(0xbdeeff, { shininess: 120, transparent: true, opacity: 0.92 });
      [[-0.07, 0.1, -0.2, 0.2], [0.07, 0.1, -0.28, -0.2], [0, 0.14, -0.36, 0], [-0.08, 0.0, -0.32, 0.4], [0.08, 0.0, -0.4, -0.4]].forEach(function (s) {
        put(g, new THREE.ConeGeometry(0.03, 0.17, 5), shard, s[0], s[1], s[2], -Math.PI / 2, 0, s[3]);
      });
      put(g, new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: 0x9fe9ff }), 0, 0.04, -0.68);
      arm(g, 0x3b8fc4);
      return -0.76;
    },
    rocket: function (g) {
      put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.72, 16), mat(0xe5392f), 0, 0.03, -0.25, Math.PI / 2);
      put(g, new THREE.ConeGeometry(0.085, 0.2, 16), mat(0xfff4d6), 0, 0.03, -0.7, -Math.PI / 2);
      [-0.08, -0.42].forEach(function (z) { put(g, new THREE.TorusGeometry(0.088, 0.016, 8, 20), mat(0xffd23f), 0, 0.03, z); });
      put(g, new THREE.BoxGeometry(0.03, 0.05, 0.14), mat(0x333844), 0, 0.14, -0.2);
      [-1, 1].forEach(function (s) { put(g, new THREE.BoxGeometry(0.16, 0.02, 0.12), mat(0xffd23f), 0.09 * s, 0.03, 0.08); });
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
      const cols = [0xff3b3b, 0xff9a1a, 0xffe14a, 0x4fd35a, 0x3aa0ff, 0xb26bff];
      cols.forEach(function (c, i) {
        put(g, new THREE.CylinderGeometry(0.052, 0.052, 0.072, 14), mat(c, { shininess: 90 }), 0, 0.04, -0.28 - i * 0.072, Math.PI / 2);
      });
      const star = put(g, new THREE.OctahedronGeometry(0.075), mat(0xffd23f, { shininess: 100 }), 0, 0.16, -0.04);
      star.rotation.y = 0.8;
      arm(g, 0x8a4bd1);
      return -0.76;
    },
    gold: function (g) {
      const gold = mat(0xf2c230, { shininess: 130, specular: 0xffffff });
      put(g, new THREE.BoxGeometry(0.12, 0.14, 0.36), gold, 0, 0, -0.02);
      put(g, new THREE.CylinderGeometry(0.04, 0.043, 0.32, 14), gold, 0, 0.03, -0.34, Math.PI / 2);
      put(g, new THREE.TorusGeometry(0.045, 0.012, 8, 16), mat(0xffe27a, { shininess: 130 }), 0, 0.03, -0.5);
      put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), mat(0xffe27a, { shininess: 150, specular: 0xffffff }), 0.066, 0.01, 0, 0, 0, Math.PI / 2);
      put(g, new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b5c }), 0, 0.09, -0.1);
      arm(g, 0xa87a10);
      return -0.58;
    }
  };

  // Bygger våpenet inn i gruppen (fjerner det gamle). Returnerer mynningsblitsen.
  function build(group, id) {
    while (group.children.length) group.remove(group.children[0]);
    const w = byId(id);
    const tipZ = builders[w.build](group);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: w.flash }));
    flash.position.set(0, 0.04, tipZ - 0.04);
    flash.visible = false;
    group.add(flash);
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

  root.Weapons = { list: LIST, byId: byId, forType: forType, build: build, tracerColor: tracerColor };
})(window);
