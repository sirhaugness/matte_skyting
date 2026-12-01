/* Tegninger til Bukkekampen (SVG): bakgrunn med stup, Leo og den store steinbukken.
 * Alt tegnes i en viewBox på 1280 x 720. Figurene har origo ved føttene. */
(function (root) {
  'use strict';

  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function f(n) { return Math.round(n * 10) / 10; }

  /* ---------------- Bakgrunn ---------------- */
  function scene() {
    const R = seeded(77);
    const lerp = function (pts, y) {   // kantlinje (x som funksjon av y) langs polygonet
      for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) { const a = pts[i - 1], b = pts[i], t = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; }
      return pts[pts.length - 1][0];
    };
    const leftEdge = [[184, 592], [250, 690], [330, 780], [450, 900]], rightEdge = [[1100, 592], [1052, 690], [1000, 760], [930, 900]];
    let strata = '';
    for (let y = 610; y < 890; y += 19 + R() * 6) {
      const xl = lerp(leftEdge, y) + 8, xr = lerp(rightEdge, y) - 8;
      let d = 'M' + f(xl) + ' ' + f(y), x = xl;
      while (x < xr) { const dx = 50 + R() * 70, nx = Math.min(xr, x + dx); d += ' Q' + f((x + nx) / 2) + ' ' + f(y + (R() - 0.5) * 9) + ' ' + f(nx) + ' ' + f(y + (R() - 0.5) * 5); x = nx; }
      strata += '<path d="' + d + '" stroke="#2f5b92" stroke-width="2.5" fill="none" opacity="0.2" stroke-linecap="round"/>' +
                '<path d="' + d + '" stroke="#ffffff" stroke-width="1.6" fill="none" opacity="0.16" transform="translate(0 3.5)" stroke-linecap="round"/>';
    }
    let speck = '';
    for (let i = 0; i < 170; i++) {
      const y = 563 + R() * 27, xl = 150 + (y - 560) * 1.06, xr = 1130 - (y - 560) * 0.94, x = xl + 10 + R() * (xr - xl - 20);
      speck += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(0.7 + R() * 1.4) + '" fill="' + (R() < 0.5 ? '#ffffff' : '#a9c6e6') + '" opacity="' + f(0.55 + R() * 0.4) + '"/>';
    }
    let striae = '';
    [[-10, 92, 250], [70, 158, 376], [1000, 1122, 170], [1110, 1208, 356], [1190, 1300, 284]].forEach(function (p) {
      for (let i = 0; i < 7; i++) {
        const x = p[0] + 8 + R() * (p[1] - p[0] - 16), top = p[2] + 30 + R() * 140;
        striae += '<path d="M' + f(x) + ' 640 L' + f(x + (R() - 0.5) * 6) + ' ' + f(top) + '" stroke="#ffffff" stroke-width="2" opacity="' + f(0.1 + R() * 0.12) + '" fill="none" stroke-linecap="round"/>';
      }
    });
    return `
<defs>
  <linearGradient id="dSky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2a7cc0"/><stop offset="0.5" stop-color="#5eb0d9"/><stop offset="1" stop-color="#bfe6ef"/>
  </linearGradient>
  <radialGradient id="dSun" cx="0.72" cy="0.32" r="0.28">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="dRockFace" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b9d3ee"/><stop offset="0.45" stop-color="#7ea8d8"/><stop offset="1" stop-color="#4f7fb8"/>
  </linearGradient>
  <linearGradient id="dRockTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f3f8fd"/><stop offset="1" stop-color="#d3e3f4"/>
  </linearGradient>
  <linearGradient id="dPillar" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#9fcbe6"/><stop offset="1" stop-color="#7fb7d8"/>
  </linearGradient>
  <linearGradient id="dMist" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0.7"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
</defs>
<rect x="0" y="0" width="1280" height="720" fill="url(#dSun)"/>
<!-- fjerne fjellsøyler -->
<g opacity="0.55" fill="url(#dPillar)">
  <path d="M-10 640 L-10 330 Q-10 250 40 240 Q92 250 92 330 L92 640 Z"/>
  <path d="M70 640 L74 430 Q84 380 118 376 Q150 382 154 430 L158 640 Z"/>
  <path d="M1000 640 L1004 300 Q1006 190 1062 170 Q1116 190 1118 300 L1122 640 Z"/>
  <path d="M1110 640 L1112 420 Q1122 360 1158 356 Q1196 362 1204 420 L1208 640 Z"/>
  <path d="M1190 640 L1194 360 Q1204 290 1250 284 Q1296 292 1300 360 L1304 640 Z"/>
</g>
<g opacity="0.55">${striae}</g>
<g opacity="0.8" fill="#8ac0de">
  <path d="M250 640 L270 560 L330 590 L380 530 L450 600 L520 640 Z"/>
  <path d="M760 640 L800 570 L850 600 L920 540 L990 620 L1010 640 Z"/>
</g>
<!-- tåkebånd -->
<g fill="#ffffff">
  <ellipse class="mist" cx="300" cy="585" rx="330" ry="26" opacity="0.35"/>
  <ellipse class="mist" cx="1050" cy="610" rx="360" ry="30" opacity="0.4"/>
  <ellipse class="mist" cx="640" cy="660" rx="520" ry="34" opacity="0.45"/>
</g>
<!-- fjern øy med trær og hytte -->
<g transform="translate(930 655)">
  <path d="M-40 20 Q100 -34 290 -8 Q320 6 330 24 Q120 44 -40 20 Z" fill="#6bc274"/>
  <path d="M-10 24 Q110 -8 300 6 Q320 14 326 24 Q120 40 -10 24 Z" fill="#4fa95e" opacity="0.8"/>
  <g transform="translate(160 -18)">
    <rect x="-18" y="-22" width="36" height="24" fill="#c0392b"/><path d="M-24 -22 L0 -44 L24 -22 Z" fill="#7a2b22"/>
    <rect x="-5" y="-14" width="10" height="16" fill="#f7e8d0"/>
  </g>
  <g fill="#2f8f4f">
    <path d="M60 -4 L74 -36 L88 -4 Z"/><path d="M96 -2 L108 -30 L120 -2 Z"/><path d="M220 -2 L234 -34 L248 -2 Z"/><path d="M256 0 L266 -24 L276 0 Z"/>
  </g>
  <path d="M130 8 Q70 14 20 26" stroke="#ffffff" stroke-width="5" fill="none" opacity="0.8" stroke-linecap="round"/>
</g>
<!-- klippeplatået -->
<g>
  <path d="M150 560 L1130 560 L1100 592 L184 592 Z" fill="url(#dRockTop)" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
  <path d="M184 592 L1100 592 L1052 690 L1000 760 L930 900 L450 900 L330 780 L250 690 Z" fill="url(#dRockFace)"/>
  <g fill="#3f6ea8" opacity="0.35">
    <path d="M330 592 L470 592 L420 720 L350 690 Z"/><path d="M640 592 L790 592 L760 760 L690 900 L600 900 L640 700 Z"/>
    <path d="M900 592 L1050 592 L1000 700 L940 760 Z"/>
  </g>
  <g fill="#ffffff" opacity="0.28">
    <path d="M184 592 L330 592 L260 690 L228 660 Z"/><path d="M470 592 L640 592 L600 700 L520 680 Z"/>
  </g>
  <g stroke="#2f5b92" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.55">
    <path d="M300 592 L286 640 L312 672"/><path d="M560 592 L548 650 L580 700"/><path d="M860 592 L880 650 L850 704"/>
  </g>
  <!-- sprekker i toppflaten -->
  <g stroke="#9db8d6" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8">
    <path d="M420 566 L470 580 L520 570"/><path d="M880 566 L930 582 L990 572"/>
  </g>
  <path d="M150 560 L184 592" stroke="#ffffff" stroke-width="3"/><path d="M1130 560 L1100 592" stroke="#ffffff" stroke-width="3"/>
</g>
<g>${strata}</g>
<g>${speck}</g>
<rect x="-600" y="600" width="2480" height="330" fill="url(#dMist)"/>
`;
  }

  /* ---------------- Leo (fra siden, vendt mot høyre) ---------------- */
  function leo() {
    const R = seeded(2024);
    const OUT = '#3a2519';
    // Hår som står rett opp i kaos: spisse totter med forskjellig lengde og helning
    let spikes = '';
    const cols = ['#c99f45', '#b58a32', '#d8b25a', '#a97d28'];
    for (let i = 0; i < 15; i++) {
      const x0 = -42 + i * (84 / 14);
      const yr = -Math.sqrt(Math.max(30, 46 * 46 - x0 * x0)) + 10;
      const tipX = x0 * 1.15 + (R() - 0.5) * 56;
      const tipY = -52 - (24 + R() * 50) - (Math.abs(x0) < 18 ? 14 : 0);
      const w = 6 + R() * 5;
      const midY = (yr + tipY) / 2;
      const bend = (R() - 0.5) * 18;
      spikes += `<path d="M${f(x0 - w)} ${f(yr)} Q${f(x0 - w * 0.3 + bend)} ${f(midY)} ${f(tipX)} ${f(tipY)} Q${f(x0 + w * 0.5 + bend)} ${f(midY)} ${f(x0 + w)} ${f(yr)} Z" fill="${cols[i % 4]}" stroke="#6a4a1c" stroke-width="3" stroke-linejoin="round"/>`;
    }
    let ribs = '', strands = '', knit = '';
    for (let i = 0; i < 12; i++) ribs += '<path d="M' + f(-30 + i * 6.2) + ' -96 L' + f(-31 + i * 6.3) + ' -82" stroke="#a82e2b" stroke-width="2.4" opacity="0.55" stroke-linecap="round"/>';
    for (let i = 0; i < 26; i++) {
      const x = -26 + R() * 62, y = -138 + R() * 46;
      knit += '<path d="M' + f(x) + ' ' + f(y) + ' q4 -3 8 0" stroke="#a82e2b" stroke-width="2" fill="none" opacity="0.28" stroke-linecap="round"/>';
    }
    for (let i = 0; i < 22; i++) {
      const x = -34 + R() * 70, y0 = -62 - R() * 8, len = 22 + R() * 46;
      strands += '<path d="M' + f(x) + ' ' + f(y0) + ' q' + f((R() - 0.5) * 12) + ' ' + f(-len * 0.5) + ' ' + f((R() - 0.5) * 16) + ' ' + f(-len) + '" stroke="' + (R() < 0.5 ? '#f5d98a' : '#8a6420') + '" stroke-width="1.8" fill="none" opacity="0.55" stroke-linecap="round"/>';
    }
    return `
<ellipse cx="0" cy="5" rx="64" ry="10" fill="rgba(15,40,80,0.28)"/>
<g id="leoBody">
  <!-- bakre arm -->
  <path d="M-22 -126 Q-50 -112 -48 -88" stroke="${OUT}" stroke-width="20" stroke-linecap="round" fill="none"/>
  <path d="M-22 -126 Q-50 -112 -48 -88" stroke="#c43a33" stroke-width="13" stroke-linecap="round" fill="none"/>
  <circle cx="-48" cy="-82" r="9" fill="#fff0e6" stroke="${OUT}" stroke-width="3"/>
  <!-- bein -->
  <path d="M-28 -84 L-12 -84 L-20 -14 L-40 -14 Z" fill="#2d3f6b" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-46 -16 Q-46 -2 -32 -2 L-12 -2 Q-10 -12 -18 -16 Z" fill="#6b3f26" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M6 -84 L24 -84 L28 -14 L6 -14 Z" fill="#35497a" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M2 -16 Q0 -2 16 -2 L40 -2 Q40 -12 30 -16 Z" fill="#7b4b2d" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <!-- genser -->
  <path d="M-36 -82 Q-42 -128 -22 -140 L28 -140 Q46 -128 40 -82 Z" fill="#d9423a" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-34 -92 Q2 -78 38 -92" stroke="#a82e2b" stroke-width="5" fill="none" stroke-linecap="round"/>
  <g>${ribs}${knit}</g>
  <path d="M-30 -130 Q-34 -112 -33 -98" stroke="#ffb3a8" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/>
  <!-- kasterarm (roterer rundt skulderen) -->
  <g id="leoArm" transform="rotate(0 24 -128)">
    <path d="M24 -128 Q48 -116 52 -96" stroke="${OUT}" stroke-width="20" stroke-linecap="round" fill="none"/>
    <path d="M24 -128 Q48 -116 52 -96" stroke="#d9423a" stroke-width="13" stroke-linecap="round" fill="none"/>
    <circle cx="53" cy="-90" r="9.5" fill="#fff0e6" stroke="${OUT}" stroke-width="3"/>
    <g id="leoHandStone"><path d="M52 -108 L64 -112 L74 -102 L72 -90 L58 -86 L48 -96 Z" fill="#8d9097" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/><path d="M56 -104 L64 -106" stroke="#c9cdd3" stroke-width="3" stroke-linecap="round"/></g>
  </g>
  <!-- hals -->
  <rect x="-10" y="-132" width="26" height="22" fill="#f6d9c6" stroke="${OUT}" stroke-width="3"/>
  <!-- hode -->
  <g id="leoHead" transform="translate(6 -158)">
    <circle cx="-44" cy="4" r="9" fill="#fbe3d3" stroke="${OUT}" stroke-width="3.5"/>
    <circle cx="46" cy="6" r="9" fill="#fbe3d3" stroke="${OUT}" stroke-width="3.5"/>
    <circle cx="0" cy="0" r="46" fill="#fff0e6" stroke="${OUT}" stroke-width="4.5"/>
    <path d="M30 -30 Q48 -6 36 26 Q50 -4 30 -30 Z" fill="#f0cdb7" opacity="0.8"/>
    <!-- hår: masse + spisse totter, sitter bak pannebåndet -->
    <path d="M-48 -16 Q-58 -52 -26 -62 Q0 -70 28 -62 Q58 -52 48 -16 Z" fill="#c99f45" stroke="#6a4a1c" stroke-width="3.5" stroke-linejoin="round"/>
    ${spikes}
    <g transform="translate(0 -2)">${strands}</g>
    <!-- ansikt -->
    <path d="M-34 7 Q-18 -6 -2 7 Q-18 15 -34 7 Z" fill="#ffffff" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="-17" cy="7" r="7" fill="#8fb7cc"/><circle cx="-17" cy="7" r="3.3" fill="#1f2630"/><circle cx="-19.5" cy="4.6" r="2.2" fill="#fff"/>
    <path d="M8 7 Q24 -6 40 7 Q24 15 8 7 Z" fill="#ffffff" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="25" cy="7" r="7" fill="#8fb7cc"/><circle cx="25" cy="7" r="3.3" fill="#1f2630"/><circle cx="22.5" cy="4.6" r="2.2" fill="#fff"/>
    <path d="M-36 3 Q-18 -9 -1 3" stroke="${OUT}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <path d="M7 3 Q25 -9 42 3" stroke="${OUT}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <path d="M-34 -5 Q-18 -14 -4 -8" stroke="#b58a32" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M10 -8 Q26 -14 40 -5" stroke="#b58a32" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M3 14 Q-1 24 8 26" stroke="#b5775a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M-8 36 Q10 42 26 34" id="leoMouth" stroke="#7c3f3f" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="-26" cy="26" rx="9" ry="5.5" fill="#ff8f7f" opacity="0.35"/><ellipse cx="38" cy="26" rx="9" ry="5.5" fill="#ff8f7f" opacity="0.35"/>
    <g fill="#c8744a" opacity="0.8"><circle cx="-6" cy="19" r="1.6"/><circle cx="14" cy="20" r="1.6"/><circle cx="-22" cy="22" r="1.5"/><circle cx="34" cy="22" r="1.5"/></g>
    <!-- pannebånd (halsvarmer) -->
    <path d="M-47 -20 Q2 -38 49 -20 L51 -2 Q2 -18 -49 -2 Z" fill="#19a3a8" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M-47 -12 Q2 -29 50 -12" stroke="#7fe0dc" stroke-width="4" fill="none" opacity="0.8"/>
    <g stroke="#0e7c82" stroke-width="1.6" opacity="0.45" fill="none"><path d="M-44 -18 Q2 -34 48 -18"/><path d="M-45 -15 Q2 -31 49 -15"/><path d="M-46 -4 Q2 -20 50 -4"/></g>
    <path d="M-48 -7 Q2 -24 50 -7" stroke="#0e7c82" stroke-width="3" fill="none" opacity="0.7"/>
    <g stroke="#0e7c82" stroke-width="3" opacity="0.7"><path d="M-24 -28 L-26 -10"/><path d="M0 -31 L-2 -13"/><path d="M24 -28 L22 -10"/></g>
    <!-- noen hårstrå foran bånd -->
    <path d="M-20 -24 Q-16 -36 -8 -44" stroke="#c99f45" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M14 -26 Q22 -38 26 -50" stroke="#d8b25a" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>
</g>`;
  }

  /* ---------------- Steinbukken (vendt mot venstre) ---------------- */
  function goat() {
    const OUT = '#0b090d';
    const G = seeded(9);
    let hair = '';
    for (let i = 0; i < 150; i++) {
      const x = -70 + G() * 260, y = -226 + G() * 170;
      const dx = 5 + G() * 11, dy = 9 + G() * 17, bend = (G() - 0.5) * 8;
      hair += '<path d="M' + f(x) + ' ' + f(y) + ' q' + f(bend) + ' ' + f(dy * 0.5) + ' ' + f(dx) + ' ' + f(dy) + '" stroke="' + (G() < 0.55 ? '#3b363f' : '#0c0a0e') + '" stroke-width="' + f(1.8 + G() * 1.6) + '" fill="none" opacity="' + f(0.35 + G() * 0.4) + '" stroke-linecap="round"/>';
    }
    let neckHair = '';
    for (let i = 0; i < 34; i++) {
      const x = -128 + G() * 100, y = -250 + G() * 100;
      neckHair += '<path d="M' + f(x) + ' ' + f(y) + ' q' + f((G() - 0.4) * 10) + ' ' + f(10 + G() * 8) + ' ' + f((G() - 0.2) * 14) + ' ' + f(20 + G() * 16) + '" stroke="#4a454e" stroke-width="2.2" fill="none" opacity="0.55" stroke-linecap="round"/>';
    }
    let rings = '';
    for (let i = 0; i < 9; i++) {
      const t = 0.08 + i * 0.1;
      const cx = -118 + t * 192, cy = -258 - Math.sin(Math.PI * t * 0.95) * 92 + t * 8;
      rings += '<path d="M' + f(cx - 11) + ' ' + f(cy + 14) + ' Q' + f(cx) + ' ' + f(cy - 2) + ' ' + f(cx + 13) + ' ' + f(cy + 4) + '" stroke="#8c7646" stroke-width="2.2" fill="none" opacity="0.6" stroke-linecap="round"/>';
    }
    // Lange hårstrå som henger fra magen
    let fur = '';
    for (let i = 0; i < 9; i++) {
      const x = -34 + i * 18;
      fur += `<path d="M${x} -66 L${x + 6} -42 L${x + 12} -66" fill="#1d1a1e"/>`;
    }
    return `
<ellipse cx="10" cy="5" rx="190" ry="15" fill="rgba(10,30,70,0.3)"/>
<g id="goatBody">
  <!-- bakben (bak kroppen) -->
  <path d="M90 -112 L124 -112 L122 -16 L92 -16 Z" fill="#18161a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M86 -18 L128 -18 L130 0 L82 0 Z" fill="#35323a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M138 -108 L170 -102 L162 -16 L136 -16 Z" fill="#141216" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M130 -18 L170 -18 L174 0 L126 0 Z" fill="#35323a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <!-- hale -->
  <path d="M182 -164 Q222 -176 226 -140 Q204 -150 184 -136 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <!-- kropp -->
  <path d="M-70 -142 C-60 -208 30 -238 112 -216 C178 -200 206 -142 190 -96 C184 -76 166 -66 150 -56 L136 -70 L118 -46 L98 -68 L78 -44 L58 -66 L38 -44 L18 -66 L0 -46 L-18 -70 L-36 -50 L-50 -78 C-74 -92 -82 -116 -70 -142 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <g stroke="#4a454e" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.75">
    <path d="M20 -200 Q60 -214 104 -200"/><path d="M0 -176 Q60 -196 150 -180"/><path d="M-10 -150 Q70 -176 176 -150"/><path d="M10 -120 Q80 -140 170 -118"/><path d="M40 -94 Q100 -110 160 -92"/>
  </g>
  <path d="M110 -214 C150 -204 180 -176 186 -146" stroke="#5a5560" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.6"/>
  <clipPath id="gBodyClip"><path d="M-70 -142 C-60 -208 30 -238 112 -216 C178 -200 206 -142 190 -96 C184 -76 166 -66 150 -56 L136 -70 L118 -46 L98 -68 L78 -44 L58 -66 L38 -44 L18 -66 L0 -46 L-18 -70 L-36 -50 L-50 -78 C-74 -92 -82 -116 -70 -142 Z"/></clipPath>
  <g clip-path="url(#gBodyClip)">${hair}</g>
  <!-- hår under magen -->
  <g stroke="${OUT}" stroke-width="3" stroke-linejoin="round">${fur}</g>
  <!-- forben -->
  <path d="M-58 -96 L-26 -96 L-30 -16 L-62 -16 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M-68 -18 L-24 -18 L-22 0 L-74 0 Z" fill="#35323a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M-62 -14 L-30 -14" stroke="#6d6877" stroke-width="2.5" opacity="0.7" stroke-linecap="round"/>
  <path d="M-4 -104 L28 -100 L22 -16 L-8 -16 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M-14 -18 L28 -18 L32 0 L-18 0 Z" fill="#35323a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <!-- mankje / hals med lang pels -->
  <path d="M-62 -144 C-104 -160 -126 -190 -130 -240 L-92 -258 C-84 -222 -46 -198 -14 -196 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M-60 -148 L-76 -112 L-64 -118 L-62 -90 L-46 -122 L-40 -100 L-26 -140 Z" fill="#18161a" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <g>${neckHair}</g>
  <g stroke="#4a454e" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"><path d="M-110 -190 Q-96 -214 -90 -236"/><path d="M-90 -170 Q-60 -192 -40 -196"/></g>
  <!-- horn (bakerste) -->
  <path d="M-110 -258 C-92 -338 8 -370 88 -318 C34 -334 -26 -322 -72 -262 Z" fill="#a89870" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <!-- hode -->
  <path d="M-98 -258 Q-142 -270 -180 -240 Q-206 -220 -202 -200 Q-198 -176 -170 -170 Q-140 -166 -110 -178 Z" fill="#27242b" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <ellipse cx="-187" cy="-197" rx="21" ry="15" fill="#5a555e" stroke="${OUT}" stroke-width="4"/>
  <ellipse cx="-197" cy="-203" rx="4.5" ry="3" fill="#0b090d"/><ellipse cx="-185" cy="-208" rx="3.5" ry="2.4" fill="#0b090d"/>
  <path d="M-200 -190 Q-172 -180 -150 -186" stroke="${OUT}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M-178 -172 Q-190 -136 -170 -106 Q-158 -138 -146 -170 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M-170 -150 L-166 -122" stroke="#4a454e" stroke-width="3" stroke-linecap="round"/>
  <!-- ører -->
  <path d="M-104 -246 Q-76 -270 -44 -258 Q-62 -240 -98 -234 Z" fill="#1d1a1e" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M-96 -246 Q-78 -258 -62 -254 Q-74 -244 -92 -240 Z" fill="#7a4a4a" opacity="0.8"/>
  <!-- øye: glødende rav med smal vannrett pupill -->
  <ellipse cx="-148" cy="-228" rx="20" ry="14" fill="#ffb224" opacity="0.35"/>
  <ellipse cx="-148" cy="-228" rx="12" ry="8.5" fill="#ffb224" stroke="${OUT}" stroke-width="3.5"/>
  <ellipse cx="-148" cy="-228" rx="9" ry="2.8" fill="#0b090d"/>
  <ellipse cx="-153" cy="-231" rx="2.6" ry="1.6" fill="#ffffff" opacity="0.9"/>
  <path d="M-158 -219 Q-148 -214 -138 -220" stroke="#ffd27a" stroke-width="1.6" fill="none" opacity="0.6"/>
  <path d="M-176 -230 L-126 -254 L-122 -243 L-172 -218 Z" fill="${OUT}"/>
  <!-- horn (nærmeste): stort, buet bakover, med ringer -->
  <path d="M-124 -254 C-116 -340 -14 -376 76 -318 C12 -328 -52 -312 -94 -254 Z" fill="#dccb9a" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <g stroke="#8c7646" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.9">
    <path d="M-118 -292 Q-100 -300 -88 -288"/><path d="M-102 -318 Q-82 -326 -68 -312"/><path d="M-78 -336 Q-56 -342 -44 -326"/>
    <path d="M-48 -346 Q-26 -348 -14 -332"/><path d="M-16 -346 Q6 -344 16 -328"/><path d="M16 -338 Q36 -332 44 -318"/>
  </g>
  <path d="M60 -332 Q76 -324 80 -318 Q66 -322 52 -320 Z" fill="#f3ead0" stroke="${OUT}" stroke-width="3"/>
  <g>${rings}</g>
  <path d="M-116 -270 C-106 -336 -20 -366 62 -322" stroke="#fff6d8" stroke-width="5" fill="none" opacity="0.55" stroke-linecap="round"/>
  <path d="M-96 -258 C-60 -300 -10 -314 40 -312" stroke="#7a6638" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round"/>
</g>`;
  }

  root.DuelArt = { scene: scene, leo: leo, goat: goat };
})(window);
