/* All on Diamond: Neon Survivors – models3d2.js
 * 3D-Figuren, Teil 2 (Runde 17): Urek, Kyra, Waffen/Geschosse, Gegner + Bosse + Deko für Karaoke-Bar, Disco und Casino.
 * Blickrichtung aller Modelle: +X, oben: +Y, rechts: +Z. Maße in Welteinheiten (Helden ≈ 27 hoch).
 */
(function () {
  'use strict';
  var L3 = window.L3; if (!L3 || !L3.mk) return;
  var K = L3.kit, Geo = K.Geo, trs = K.trs, mm = K.mm, mp = K.mp, rig = K.rig, hum = K.hum, humEnemy = K.humEnemy, dirM = K.dirM, lerp = K.lerp, clamp = K.clamp, def = L3.def, em = L3.mk.em, face = L3.mk.face, SD = L3.mk.SD;
  var M = Math, PI = M.PI, TAU = PI * 2, sin = M.sin, cos = M.cos, abs = M.abs, min = M.min, max = M.max;
  var CY = 0x18e8ff, MG = 0xff2bd6, YE = 0xffd21f, OR = 0xff7a1f, RD = 0xff2a4a, GN = 0x3dff7a, VI = 0x9a4aff, IC = 0x8fe8ff, WH = 0xffffff, STEEL = 0x8c98bc, DST = 0x3a4160, INK = 0x14151f;
  var EM = { e: 1 }, MT = { m: .9 };
  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function ez(t) { return t * t * (3 - 2 * t); }

  /* Grundhaltung der Kämpfer (Urek, Kyra): Stand mit Atmung, Lauf, Dash · gibt {p, chY, r, low} zurück */
  /* Sprint: Fußbahn aus Schlüsselposen (Phase, vor/zurück, Höhe, Fußneigung) – Aufsetzen, Abdruck, Anfersen, Kniehub */
  var GAIT = [[0, 4.8, 0, .12], [.12, 1.5, 0, 0], [.25, -2.2, 0, -.08], [.36, -5.4, .6, -.75], [.48, -6.8, 4.4, -1.35], [.62, -2.6, 5.8, -1.05], [.76, 3.0, 5.2, -.4], [.9, 6.4, 2.6, .22], [1, 4.8, 0, .12]];
  function gait(q, z) { q = ((q % 1) + 1) % 1; var i = 0; while (i < 7 && GAIT[i + 1][0] <= q) i++; var A = GAIT[i], B = GAIT[i + 1], Z = i ? GAIT[i - 1] : [GAIT[7][0] - 1, 6.4, 2.6, .22], C = i < 7 ? GAIT[i + 2] : [1.12, 1.5, 0, 0], h = B[0] - A[0], t = (q - A[0]) / h, o = [0, 0, z, 0];
    [1, 2, 3].forEach(function (k) { var m0 = (B[k] - Z[k]) / (B[0] - Z[0]) * h, m1 = (C[k] - A[k]) / (C[0] - A[0]) * h, t2 = t * t, t3 = t2 * t, v = (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * m1; o[k === 1 ? 0 : k === 2 ? 1 : 3] = k === 2 ? max(0, v) : v; }); return o; }
  /* s.ly: Laufrichtung relativ zum Oberkörper – die Beine rennen dorthin, während oben zugeschlagen wird */
  function stance(R, s, o) {
    var r = s.run || 0, br = sin(s.t * 2.4), dash = s.dash || 0, p = {}, ac = s.act || 0, k = max(r, dash), c = cos((s.q - .93) * TAU), ly = (s.ly || 0) * r;
    var bob = (-.35 - .85 * cos((s.q - .17) * 2 * TAU)) * r + (1 - r) * abs(sin(s.t * 3.1)) * (o.hop || 0), low = lerp((o.low || .9) + ac * (o.alow || 1.2), .15, r) + dash * 2.2, cl = cos(ly), sl = sin(ly);
    p.pel = [0, bob - low, 0, c * .2 * r - ly * .85, -.15 * r - dash * .35, c * .06 * r];
    p.ch = [-c * .5 * r * (1 - ac * .8) + ly * .85, -(.12 + .3 * r * (1 - ac * .4) + dash * .5), -c * .07 * r]; p.hd = [c * .3 * r * (1 - ac * .8), .1 + .32 * r + dash * .45 + br * .015, 0];
    var fR = gait(s.q, o.hw * .8), fL = gait(s.q + .5, -o.hw * .8), iR = [-2.2 - ac * 1.8, 0, o.hw + .7, 0, -.35], iL = [2.4 + ac * 2.4, 0, -o.hw - .5, 0, 0];
    if (dash > 0) { fR = [6.5, 1.2, 1.6, .3]; fL = [-8.5, 1.8, -1.6, -.9]; }
    p.fR = [0, 1, 2, 3].map(function (i) { return lerp(iR[i], fR[i], k); }); p.fL = [0, 1, 2, 3].map(function (i) { return lerp(iL[i], fL[i], k); });
    if (ly) { [p.fR, p.fL].forEach(function (f) { var x = f[0], z = f[2]; f[0] = x * cl - z * sl; f[2] = x * sl + z * cl; f[4] = -ly; }); p.kR = [cl - .2 * sl, .15, sl + .2 * cl]; p.kL = [cl + .2 * sl, .15, sl - .2 * cl]; }
    return { p: p, y: R.hipY + R.chY - low + bob, r: r, sn: -c, cs: c, br: br, dash: dash, c: c };
  }

  /* ===================================================== UREK ===================================================== */
  var USK = 0x99603a, USD = 0x6e3e22, OBS = 0x211c3c;
  /* Offener Mantel-/Westenkörper: rows = [[y, rx, rz], …] zwischen den Winkeln a0…a1 (0 = vorn), außen + innen, dazu Saum */
  function shell(g, a0, a1, rows, n, col, o, edge) {
    var i, j, A, B; function P3(r, a, d) { return [cos(a) * (r[1] - (d || 0)), r[0], sin(a) * (r[2] - (d || 0))]; } function N(r, a, f, sl) { var x = cos(a) / r[1], z = sin(a) / r[2], l = M.sqrt(x * x + z * z); return [f * x / l, f * sl, f * z / l]; }
    col = [(col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255];
    for (i = 0; i < n; i++) { A = lerp(a0, a1, i / n); B = lerp(a0, a1, (i + 1) / n); for (j = 0; j < rows.length - 1; j++) { var r = rows[j], q = rows[j + 1], sl = clamp((r[1] - q[1]) / max(.1, q[0] - r[0]), -1.2, 1.2);
      g.quad(P3(r, A), P3(q, A), P3(q, B), P3(r, B), N(r, A, 1, sl), N(q, A, 1, sl), N(q, B, 1, sl), N(r, B, 1, sl), col, o || {}); g.quad(P3(r, B, .3), P3(q, B, .3), P3(q, A, .3), P3(r, A, .3), N(r, B, -1, sl), N(q, B, -1, sl), N(q, A, -1, sl), N(r, A, -1, sl), col, o || {}); } }
    if (edge) { for (j = 0; j < rows.length - 1; j++) [a0, a1].forEach(function (a) { g.limb(P3(rows[j], a, .1), P3(rows[j + 1], a, .1), edge.w, edge.w, edge.c, edge.o); }); for (i = 0; i < n; i++) g.limb(P3(rows[0], lerp(a0, a1, i / n), .1), P3(rows[0], lerp(a0, a1, (i + 1) / n), .1), edge.w, edge.w, edge.c, edge.o); }
    return g;
  }
  /* Skins (nur Optik): Grundfarben überschreiben, x() baut die Extras */
  function mix(b, o) { var r = {}, k; for (k in b) r[k] = b[k]; for (k in o) r[k] = o[k]; return r; }
  var UBASE = { eye: 0xffc93c, hair: 0x1a1020, beard: 0x5a3420, au: 0xffc21f, vi: VI, pan: 0x241142, pan2: 0x36196a, pan3: 0x2a124e, ob: OBS, ob2: 0x3a3466, ob3: 0x4a4282, boot: 0x17131f, sole: 0xf2eefc, cap: 0x301660, cap2: 0x2c1458, t1: 0xffd860, t2: 0xa84aff, t3: 0xff962a, tp: 0x3a1a52 };
  var USKIN = {
    'default': UBASE,
    // Blonde Legende: heller Schopf unter der Kappe, rote Augen, Flanellhemd um die Hüfte, gesprengte Fußfessel
    legende: mix(UBASE, { eye: 0xff1430, hair: 0xdba632, beard: 0x9a6e34, au: 0xf2c04a, vi: 0xffe27a, pan: 0x14141c, pan2: 0x9a1226, pan3: 0x20202a, ob: 0x1a1a24, ob2: 0x343442, ob3: 0xc8ccdc, boot: 0x101018, cap: 0x14141e, cap2: 0x0e0e16, t1: 0xffe27a, t2: 0xffc83a, t3: 0xfff0b0, tp: 0x2a1c18, x: function (g, C) {
      var i, a, h = g.head, H2 = 0xb07a1c; for (i = 0; i < 7; i++) h.cone([1.5 - abs(i - 3) * .22, 3.5, -1.5 + i * .5], .62, 2.3 + (i % 2) * .8, i % 2 ? C.hair : 0xf2cc62, { r: [(i - 3) * -.2, -.95 - (i % 3) * .16, (i - 3) * .2], n: 6 });
      for (i = 0; i < 9; i++) { a = PI / 2 + .25 + i / 8 * (PI - .5); h.cone([cos(a) * 1.7 - .1, 2.5, sin(a) * 1.85], .66, 2.7 + (i % 2) * .7, i % 3 ? C.hair : H2, { r: [-a, -2.5, 0], n: 6 }); }
      for (i = -1; i < 2; i += 2) h.limb([.7, 2.5, i * 2.1], [.95, .4, i * 2.05], .5, .08, C.hair, { n: 6 }).limb([.1, 2.5, i * 2.2], [0, -.1, i * 2.2], .5, .1, H2, { n: 6 });
      ['bl1', 'bl2'].forEach(function (n) { for (i = 0; i < 4; i++) g[n].box([0, -.9 - i * 1.5, 0], .95, .2, .24, 0x0c0c14, { b: .3 }); g[n].box([-.35, -3, 0], .13, 3, .25, 0x0c0c14, { b: .3 }).box([.4, -3, 0], .13, 3, .25, 0x0c0c14, { b: .3 }); });
      g.pel.sph([-2.4, .9, .4], .95, C.pan2).box([-2.7, .7, .4], .5, .5, .3, 0x0c0c14, { b: .4 });
      g.shL.tor([0, -4.3, 0], 1.65, .34, 0xd8dcec, { m: 1 }).box([1.6, -4.3, 0], .16, .5, .22, 0xff1430, EM).limb([0, -4.5, -1.6], [-.8, -5.6, -2.3], .2, .16, 0xd8dcec, { m: 1, n: 5 });
      g.chest.limb([2.55, 6.6, 1.0], [2.35, 4.4, 2.7], .1, .05, 0xd89a78); // Narbe
    } }),
    // Block-König: rote Pufferweste, Pelzkragen, Leuchtvisier, dicker Diamant an der Kette, goldene Fäuste
    block: mix(UBASE, { eye: 0xffffff, au: 0xffcf3a, vi: 0xff2a4a, pan: 0x1a1a26, pan2: 0x2a2a38, pan3: 0x262634, ob: 0xc88a14, ob2: 0xf0b428, ob3: 0xffe08a, boot: 0xb8b8d0, sole: 0xffffff, cap: 0xc4c2d8, cap2: 0x9a0c22, nobl: 1, x: function (g, C) {
      var c = g.chest, i, a, RE = 0x9a0c22, k; var rows = []; for (i = 0; i < 5; i++) { rows.push([-.9 + i * 1.75, 3.0 + i * .09, 3.7 + i * .16], [-.1 + i * 1.75, 3.62 + i * .1, 4.3 + i * .17]); } rows.push([7.9, 2.6, 3.5]);
      shell(c, .62, TAU - .62, rows, 16, RE, { m: .35 }, { w: .22, c: 0xffcf3a, o: { m: 1, e: .4 } });
      for (i = 0; i < 13; i++) { a = 1.25 + i / 12 * (TAU - 2.5); c.sph([cos(a) * 2.35 - .2, 8.35 + (cos(a) < 0 ? .7 : 0), sin(a) * 2.9], 1.0, i % 2 ? 0xc8c6dc : 0xa4a4c4, { n: 7 }); }
      c.ext([3.35, 3.2, 0], [[-1.2, .75], [-.65, 1.35], [.65, 1.35], [1.2, .75], [0, -1.35]], .5, 0x8ff4ff, em({ r: [PI / 2, 0, 0], e: .95 })).ext([3.2, 3.2, 0], [[-1.6, .85], [-.85, 1.75], [.85, 1.75], [1.6, .85], [0, -1.85]], .4, 0xffcf3a, { m: 1, e: .3, r: [PI / 2, 0, 0] });
      c.ext([-3.95, 4.2, 0], [[0, 2.3], [1.7, 0], [0, -2.3], [-1.7, 0]], .35, 0xffcf3a, em({ r: [PI / 2, 0, 0], e: .7 })).ext([-4.05, 4.2, 0], [[0, 1.5], [1.1, 0], [0, -1.5], [-1.1, 0]], .4, 0x8ff4ff, em({ r: [PI / 2, 0, 0] }));
      SD.forEach(function (q) { k = q[0]; for (i = 0; i < 2; i++) g['ua' + k].sph([.1, .1 - i * 1.35, q[1] * .25], 2.25 - i * .12, i ? 0x7a081a : RE, { s: [1, .62, 1], m: .35 }); g['ua' + k].tor([0, -2.2, 0], 1.75, .22, 0xffcf3a, { m: 1, e: .4 }); g['th' + k].box([0, -2.4, q[1] * 2.05], .5, 2.3, .1, 0xffffff, { b: .3 }).box([0, -2.4, q[1] * 2.1], .18, 2.3, .1, RD, EM); g['ft' + k].box([.9, -.5, q[1] * .95], 1.3, .14, .16, RD, EM); });
      g.head.box([2.1, 2.1, 0], .32, .46, 1.72, 0x10101c, { m: 1, b: .35 }).box([2.38, 2.12, 0], .1, .2, 1.5, CY, EM).box([1.0, 2.2, 1.98], 1.3, .16, .14, 0xffcf3a, { m: 1 }).box([1.0, 2.2, -1.98], 1.3, .16, .14, 0xffcf3a, { m: 1 }).box([2.08, .62, 0], .16, .12, .5, 0xffe27a, { m: 1, e: .5 });
    } }),
    // Himmelsfürst: weißer Goldmantel, blonde Mähne, Strahlenkranz, Schwingen auf dem Rücken
    himmel: mix(UBASE, { eye: 0xff2038, hair: 0xb87a1a, beard: 0x9a6e34, au: 0xffd45a, vi: 0xfff2b0, pan: 0x1c1636, pan2: 0xf0ecff, pan3: 0x2a2250, ob: 0xb0acd4, ob2: 0xd89a20, ob3: 0xc8c4e4, boot: 0xaca8ce, sole: 0xffd45a, mane: 1, nobl: 1, x: function (g, C) {
      var c = g.chest, h = g.head, i, j, a, W = 0x948fbe, G2 = 0xf0b42e, HL = 0xdca838, H3 = 0x885610, k;
      h.sph([-.3, 2.8, 0], 2.42, C.hair, { s: [1.02, .95, 1.04] });
      for (i = 0; i < 9; i++) h.cone([.9 - abs(i - 4) * .2, 4.0, -1.7 + i * .42], .62, 2.5 + (i % 2) * .7, i % 2 ? C.hair : HL, { r: [(i - 4) * -.16, -.35 + (i % 3) * .28, (i - 4) * .17], n: 6 });
      for (i = 0; i < 11; i++) { a = PI / 2 - .1 + i / 10 * (PI + .2); h.cone([cos(a) * 1.7 - .3, 3.3, sin(a) * 1.9], .8, 5.6 + (i % 3) * .9, i % 3 ? C.hair : i % 2 ? HL : H3, { r: [-a, -2.35 - (i % 2) * .25, 0], n: 6 }); }
      for (i = 0; i < 7; i++) h.cone([-1.6, 4.0, -1.5 + i * .5], .75, 4.2, i % 2 ? HL : C.hair, { r: [(i - 3) * -.2, 1.75, 0], n: 6 });
      for (i = -1; i < 2; i += 2) h.limb([1.3, 3.6, i * 1.7], [1.7, 1.0, i * 2.15], .5, .08, HL, { n: 6 }).limb([.5, 3.2, i * 2.1], [.5, -1.2, i * 2.4], .6, .1, C.hair, { n: 6 });
      h.tor([-2.6, 3.4, 0], 4.1, .2, G2, em({ r: [0, PI / 2, 0], n: 28 })); for (i = 0; i < 12; i++) { a = i / 12 * TAU; h.limb([-2.6, 3.4 + sin(a) * 4.5, cos(a) * 4.5], [-2.6, 3.4 + sin(a) * (i % 3 ? 5.3 : 6.4), cos(a) * (i % 3 ? 5.3 : 6.4)], .24, .05, i % 3 ? G2 : 0xffffff, em({ n: 5 })); }
      shell(c, .66, TAU - .66, [[-1.4, 3.2, 3.7], [1.6, 3.1, 3.75], [4.4, 3.35, 4.25], [6.8, 3.3, 4.5], [8.2, 2.7, 3.7]], 16, W, { m: .15 }, { w: .26, c: G2, o: { m: 1, e: .5 } });
      shell(c, 1.15, TAU - 1.15, [[7.6, 2.5, 3.3], [8.8, 2.6, 3.0], [10.3, 3.5, 3.6]], 12, W, { m: .15 }, { w: .2, c: G2, o: { m: 1, e: .5 } });
      for (j = -1; j < 2; j += 2) { for (i = 0; i < 6; i++) { a = [7.2, 6.4, 5.3, 4.0, 2.7, 1.6][i]; var z = [3.4, 3.5, 3.3, 2.7, 2.0, 1.4][i]; c.limb([-3.45, 4.9 - i * .55, j * .5], [-3.5 + z * z * .11, a, j * z], .34, .08, i % 2 ? G2 : 0xffb02a, em({ n: 6 })); }
        for (i = 0; i < 3; i++) c.sph([0, 7.7 - i * .95, j * (4.4 + i * .55)], 2.35 - i * .2, i % 2 ? W : G2, { m: 1, s: [1, .5, 1] }); c.cone([-.2, 8.2, j * 5.0], .55, 3.4, HL, em({ e: .8, r: [0, .35, j * .75], n: 5 })); }
      c.sph([-3.5, 5.2, 0], .7, 0xffffff, EM);
      SD.forEach(function (q) { k = q[0]; g['ua' + k].limb([0, 0, 0], [0, -4.4, 0], 1.95, 1.75, W, { m: .15 }).tor([0, -4.4, 0], 1.75, .24, G2, { m: 1, e: .5 }).tor([0, -2.8, 0], 1.86, .14, G2, { m: 1, e: .5 }); });
      ['ct1', 'ct2', 'ct3'].forEach(function (n, u) { var w = u ? 2.5 : 3.1, L = u ? 9.6 : 11; g[n].ext([0, 0, 0], [[-w * .8, 0], [w * .8, 0], [w * 1.15, -L + 1], [w * .4, -L + 2.2], [0, -L], [-w * .4, -L + 2.2], [-w * 1.15, -L + 1]], .34, W).ext([0, 0, 0], [[-w * 1.15, -L + 1], [-w * .4, -L + 2.2], [0, -L], [w * .4, -L + 2.2], [w * 1.15, -L + 1], [w * .95, -L + 2.8], [w * .4, -L + 3.4], [0, -L + 1.4], [-w * .4, -L + 3.4], [-w * .95, -L + 2.8]], .5, G2, em({ e: .6 })); if (!u) g[n].ext([0, -4.4, 0], [[0, 2], [1.1, 0], [0, -2.6], [-1.1, 0]], .5, G2, em({ e: .7 })); });
    } })
  };
  function urek(sk) { return function () {
    var C = USKIN[sk], h = hum({ top: USK, sleeve: USK, fore: USK, skin: USK, pants: C.pan, boots: C.boot, glove: USK, arm: 1.42, leg: 1.55, fat: 1.12, dim: { hipY: 12.2, th: 6.2, sh: 6.3, shW: 4.25, hipW: 1.75, ua: 5.1, fa: 5.2, nk: 7.9 } }), g = h.geo, R = h.R, i, j, a;
    ['bl1', 'bl2', 'fx', 'ct1', 'ct2', 'ct3', 'cp'].forEach(function (n) { g[n] = new Geo(); });
    // Kopf: Kappe rückwärts, Undercut, goldene Augen, Stoppelbart
    face(g.head, { eye: C.eye, brow: C.hair, skin: USK, dark: USD });
    g.head.box([.9, .0, 0], 1.2, .46, 1.45, C.beard, { b: .55 }).box([2.02, .92, 0], .12, .1, .6, C.beard, { b: .5 });
    if (!C.mane) {
    g.head.sph([-.15, 2.75, 0], 2.42, C.cap, { s: [1.02, 1.0, 1.02] }).tor([-.12, 2.85, 0], 2.36, .3, C.au, { m: .9 }).box([-2.9, 2.55, 0], 1.5, .18, 1.55, C.cap2, { b: .5, r: [0, .22, 0] }).box([-3.1, 2.42, 0], 1.5, .08, 1.62, C.au, em({ r: [0, .22, 0], e: .5 })).sph([-.15, 5.1, 0], .32, C.au, { m: 1 });
    g.head.ext([2.1, 3.7, 0], [[0, 1.0], [.12, -.3], [-.1, -.5]], .9, C.au, em({ e: .7 })); for (i = 0; i < 6; i++) g.head.limb([-.15, 5.15, 0], [cos(i / 6 * TAU) * 2.35 - .15, 3.1, sin(i / 6 * TAU) * 2.35], .08, .08, C.cap2, { n: 5 });
    for (i = -1; i < 2; i++) g.head.cone([1.75, 3.45, i * .62], .42, 1.5, C.hair, { r: [0, -1.2, i * .3], n: 6 });
    }
    g.head.sph([.05, 1.2, 2.1], .24, C.au, { m: 1, n: 7 }).sph([.05, 1.2, -2.1], .24, C.au, { m: 1, n: 7 });
    // Oberkörper: ausgearbeitete Muskeln
    for (i = -1; i < 2; i += 2) {
      g.chest.sph([1.75, 5.6, i * 1.5], 1.72, USK, { s: [.62, .8, 1.02] }).sph([-1.75, 5.4, i * 1.9], 1.75, USK, { s: [.5, 1.25, .95] }).sph([-.2, 8.3, i * 1.9], 1.55, USK, { s: [.8, .62, 1.2] }).sph([-.4, 3.4, i * 2.5], 1.1, USK, { s: [.9, 1.6, .6] });
      for (j = 0; j < 3; j++) g.chest.sph([1.98 - j * .16, 3.6 - j * 1.25, i * .68], .74, USK, { s: [.5, .82, .95] });
      g.chest.box([2.62, 5.1, i * 1.7], .05, .14, .18, USD, { b: .3 });
    }
    g.chest.box([2.62, 4.7, 0], .05, 2.6, .06, USD).box([2.5, 4.62, 0], .06, .07, 2.5, USD);
    // Kette mit Leuchtturm-Anhänger
    for (i = 0; i < 15; i++) { a = i / 15 * TAU; g.chest.sph([.35 + cos(a) * 2.35, 8.2 - (cos(a) + 1) * 1.15, sin(a) * 2.35], .3, C.au, { m: 1, e: .2, n: 6 }); }
    g.chest.ext([2.85, 5.1, 0], [[0, .9], [.12, 0], [0, -.9]], .8, C.au, em({ e: .8 }));
    // großes Rückentattoo: Leuchtturm im Zentrum, Phönixflügel, Strahlenkranz (glüht)
    var bx = -2.62; function ink(y, z, hy, hz, rx, c, dx) { g.chest.box([bx + (dx || 0) + abs(z) * .13, y, z], .1, hy, hz, c, em({ r: [rx || 0, 0, 0], b: .3 })); }
    g.chest.ext([bx + .02, 4.2, 0], [[0, -2.4], [.02, 2.6], [.3, 2.6], [.3, -2.4]], 1.9, C.tp, { b: .2 });
    ink(4.0, 0, 2.0, .42, 0, C.au, -.16); ink(2.0, 0, .3, 1.0, 0, C.au, -.12); ink(6.3, 0, .26, .85, 0, C.au, -.18); ink(7.05, 0, .5, .5, PI / 4, 0xfff2c0, -.18); for (i = 0; i < 3; i++) ink(2.9 + i * 1.15, 0, .2, .5, 0, C.t2, -.24);
    function bk(z) { return bx - .02 + z * z * .105; }
    for (j = -1; j < 2; j += 2) { for (i = 0; i < 4; i++) { a = .1 + i * .42; g.chest.limb([bk(.8) - .1, 7.05 + sin(a) * .5, j * .75], [bk(1.9), 7.1 + sin(a) * 1.9, j * (.8 + cos(a) * 1.7)], .13, .06, C.t1, em({ n: 5 })); }
      for (i = 0; i < 6; i++) { a = [6.6, 5.7, 4.6, 3.4, 2.3, 1.4][i]; var zo = [3.0, 3.2, 2.9, 2.4, 1.8, 1.3][i]; g.chest.limb([bk(.8) - .05, 4.9 - i * .5, j * .72], [bk(zo) + .1, a, j * zo], .36, .09, i % 2 ? C.t2 : C.t3, em({ n: 6 })); } } // Phönixschwingen
    // Arme: Tattoo-Bänder rechts, Bandagen, Goldknöchel
    SD.forEach(function (q) { var k = q[0], z = q[1], n;
      g['ua' + k].sph([.35, -2.2, 0], 1.62, USK, { s: [1, 1.25, .95] }).sph([0, .1, z * .35], 1.95, USK); g['fa' + k].sph([.1, -1.3, 0], 1.45, USK, { s: [1, 1.3, 1] });
      if (z > 0) for (n = 0; n < 16; n++) { a = n * .62; g.uaR.box([cos(a) * (1.72 - n * .02), -.2 - n * .27, sin(a) * (1.68 - n * .02)], .2, .3, .2, n % 3 ? C.vi : C.au, em({ r: [0, 0, .7] })); } else { g.uaL.tor([0, -3.3, 0], 1.5, .16, C.au, em({ e: .8 })).tor([0, -3.9, 0], 1.42, .12, C.vi, EM); }
      // Panzerhandschuhe: Obsidianplatten, Goldkanten, violette Adern, vier Knöcheldorne, Finne am Unterarm
      g['fa' + k].cyl([0, -4.9, 0], 1.35, 1.95, 3.8, C.ob, { m: .75, s: [1, 1, .94] }).tor([0, -1.5, 0], 1.72, .26, C.au, { m: 1, e: .35 }).tor([0, -4.75, 0], 1.3, .24, C.au, { m: 1, e: .35 }).box([1.6, -3, 0], .28, 1.3, .2, C.vi, em({ b: .4 })).ext([-1.5, -1.6, 0], [[0, .4], [-1.5, 2.7], [-1.1, .2], [-.5, -1.6], [0, -1.8]], .3, C.ob2, { m: .9 }).ext([-1.5, -1.6, 0], [[-1.0, .9], [-1.6, 2.9], [-1.25, .2], [-.6, -1.4]], .18, C.au, em({ e: .7 }));
      g['ha' + k].box([.3, -.8, 0], 1.22, 1.08, 1.3, C.ob, { m: .75, b: .35 }).box([1.15, -.35, 0], .42, .8, 1.05, C.ob2, { m: .9, b: .5 }).box([1.42, -.3, 0], .2, .5, .5, C.vi, EM); for (n = -1.5; n < 2; n++) g['ha' + k].box([.55, -1.85, n * .62], .62, .42, .26, C.ob3, { m: .9, b: .5 }).cone([.85, -2.2, n * .62], .32, 1.7, C.au, em({ r: [0, PI, 0], n: 5, e: .75, m: 1 }));
    });
    // Hose, Schärpe, Schuhe
    g.pel.cyl([0, .1, 0], 3.05, 2.9, 1.8, C.pan2, { s: [.86, 1, 1.08] }).tor([0, 1.6, 0], 2.95, .3, C.au, { m: .9, s: [.87, 1, 1.08] }).tor([0, .3, 0], 3.0, .22, C.au, { m: .9, s: [.87, 1, 1.08] }).box([2.55, .95, 0], .35, .8, 1.0, C.au, { m: 1, e: .3 }).box([2.9, .95, 0], .1, .4, .5, C.vi, em({ r: [PI / 4, 0, 0] }));
    if (!C.nobl) ['bl1', 'bl2'].forEach(function (n, k) { g[n].ext([0, 0, 0], [[-.9, .3], [.9, .3], [1.15, -4.2], [.7, -7.2 + k], [-.6, -6.6 + k], [-1.05, -4]], .34, C.pan2).ext([0, 0, 0], [[-1.05, -4], [-.6, -6.6 + k], [.7, -7.2 + k], [1.15, -4.2], [.9, -4.6], [.5, -6.5 + k], [-.45, -6 + k], [-.8, -4.2]], .42, C.au, em({ e: .6 })); });
    SD.forEach(function (q) { var k = q[0], z = q[1]; g['th' + k].sph([0, -2.6, 0], 2.0, C.pan, { s: [1, 1.5, 1] }).box([0, -2.4, z * 2.0], .22, 2.2, .1, C.au, EM).box([.4, -4.6, z * 1.8], .7, .9, .4, C.pan3, { b: .4 }); g['sh' + k].sph([0, -1, 0], 1.75, C.pan, { s: [1, 1.5, 1] }).tor([0, -3.1, 0], 1.35, .3, C.pan3).cyl([0, -5, 0], 1.3, 1.45, 1.8, C.boot).box([.9, -4.2, 0], .7, .22, .8, C.au, em({ e: .7 }));
      g['ft' + k].box([.9, -1.4, 0], 2.4, .28, 1.25, C.sole, { b: .4 }).box([2.4, -.8, 0], .9, .5, 1.05, C.pan2, { b: .6 }).box([.4, -.2, z * .98], 1.1, .16, .12, C.au, em({ e: .8 })); });
    if (C.x) C.x(g, C, R);
    var B = { geo: g, R: R, bw: 78, bh: 66, fy: .62, sc: .98, hh: 12, ownWep: true };
    B.bones = function (s) { return urekBones(B, s); }; B.pose = function (q) { return urekBones(B, { q: q, t: q * 6, run: 0 }); };
    return B;
  }; }
  /* s: {q, t, run, dash, pn Armstreckung −.5…1, side ±1, pa Schlagwinkel relativ, big, up Arme oben (Ulti), sl beide Fäuste in den Boden, act} */
  function urekBones(m, s) {
    var R = m.R, st = stance(R, s, { hw: 1.9, low: 1, alow: 1.3, hop: .35 }), p = st.p, y = st.y, r = st.r, pn = s.pn || 0, sd = s.side || 1, i, up = s.up || 0, sl = s.sl || 0, pa = clamp(s.pa || 0, -1.2, 1.2);
    // Deckung: Fäuste vor dem Kinn, wippend; Lauf: Arme pumpen
    var gR = [4.6 + st.br * .2, y + 5.6 + st.br * .25, 2.3], gL = [6.2 - st.br * .2, y + 6 - st.br * .25, -1.9], u0 = .5 - st.c * .5, wR = [lerp(-4.2, 6.2, u0), y + lerp(.9, 5.6, u0 * u0), lerp(5.6, 2.4, u0)], wL = [lerp(6.2, -4.2, u0), y + lerp(5.6, .9, 1 - (1 - u0) * (1 - u0)), lerp(-2.4, -5.6, u0)], k = r * (1 - (s.act || 0));
    p.hR = lerp3(gR, wR, k); p.hL = lerp3(gL, wL, k); p.eR = [-.6, -.8, .9]; p.eL = [-.6, -.8, -.9];
    if (st.dash > 0) { p.hR = lerp3(p.hR, [-4, y + 2, 5], st.dash); p.hL = lerp3(p.hL, [6.5, y + 6, -2], st.dash); }
    if (pn) { // Schlag: Hüfte und Schulter drehen ein, Gegenarm zieht zurück
      var ext = max(0, pn), wb = max(0, -pn) * 2, S = [0, y + R.shY - .6, sd * R.shW], T = [cos(pa) * 13 + 2, y + 5.2 + (s.big ? .8 : 0), sin(pa) * 10 + sd * .9], G0 = sd > 0 ? p.hR : p.hL, bk = [-3.4, y + 2.4, sd * 5.6];
      var hh = lerp3(lerp3(G0, bk, wb), T, ext); if (sd > 0) { p.hR = hh; p.hL = lerp3(p.hL, [1.2, y + 4.6, -4.6], ext); } else { p.hL = hh; p.hR = lerp3(p.hR, [1.2, y + 4.6, 4.6], ext); }
      p.ch[0] += (sd * .62 * ext - sd * .5 * wb) * -1 * -1 + pa * .35 * ext; p.ch[1] -= .16 * ext; p.pel[0] += 2.4 * ext - 1.2 * wb; p.pel[3] += sd * .3 * ext; p.hd[0] -= p.ch[0] * .8;
      p.pel[1] -= .5 * ext; if (r > .5) { } else if (sd > 0) p.fL[0] += 1.4 * ext; else { var t0 = p.fR; p.fR = [p.fL[0] + 1.4 * ext, p.fL[1], -p.fL[2], p.fL[3]]; p.fL = [t0[0], t0[1], -t0[2], t0[3], .35]; }
    }
    if (up) { p.hR = lerp3(p.hR, [1.2, y + 17, 3], up); p.hL = lerp3(p.hL, [1.2, y + 17, -3], up); p.ch[1] = lerp(p.ch[1], .22, up); p.hd[1] = lerp(p.hd[1], .5, up); p.eR = [-.3, .1, 1]; p.eL = [-.3, .1, -1]; }
    if (sl) { p.hR = lerp3(p.hR, [8.4, 2.4, 1.6], sl); p.hL = lerp3(p.hL, [8.2, 2.6, -1.6], sl); p.pel[1] -= 4.4 * sl; p.pel[0] += 1.4 * sl; p.ch[1] = lerp(p.ch[1], -.95, sl); p.hd[1] = lerp(p.hd[1], .6, sl); p.fR = [-4.4 * sl + p.fR[0] * (1 - sl), 0, 3, 0]; p.fL = [3.6 * sl + p.fL[0] * (1 - sl), 0, -3, 0]; }
    var b = rig(R, p), w = r * .9 + st.dash, f1 = sin(s.t * 11) * (.05 + .13 * r), f2 = sin(s.t * 9 + 2) * (.06 + .15 * r);
    b.bl1 = mm(b.pel, trs(-2.2, .8, 1.1, -1.4, -.1 - w * .8 + f1, .1)); b.bl2 = mm(b.pel, trs(-2.3, .8, -.6, -1.75, -.18 - w * .95 + f2, -.12)); b.fx = null;
    if (m.geo.ct1.v.length) { b.ct1 = mm(b.pel, trs(-3.1, 1.3, 0, PI / 2, f1 * .5, .16 + w * .75 + f2 * .6)); b.ct2 = mm(b.pel, trs(-1.5, 1.3, 2.9, PI / 2 - .95, f2 * .4, .14 + w * .5 + f1 * .5)); b.ct3 = mm(b.pel, trs(-1.5, 1.3, -2.9, PI / 2 + .95, f1 * .4, .14 + w * .5 + f2 * .5)); }
    return b;
  }
  L3.urekBones = urekBones;
  Object.keys(USKIN).forEach(function (sk) { def(sk === 'default' ? 'urek' : 'urek_' + sk, urek(sk)); });

  /* ===================================================== KYRA ===================================================== */
  var KSK = 0xd29a78, KSD = 0xa06a4c, BLO = 0xd0a02c, BLO2 = 0xeec860, KIC = 0x5ad0ff;
  var KBASE = { ac: KIC, sp: IC, h1: BLO, h2: BLO2, h3: 0xb8862a, v1: 0x18233e, v2: 0x24386a, v3: 0x1e2c50, pl: 0x8a9cc8, bt: 0x9aa8cc, pan: 0x141b30, gl: 0x1c2a4c, hb: 0x142a5a, be: 0x0c0e18, bet: 0xffd21f, eye: 0x1f9cff };
  function crack(g, pts, c, w) { for (var i = 0; i < pts.length - 1; i++) g.limb(pts[i], pts[i + 1], w, i === pts.length - 2 ? w * .3 : w, c, em({ n: 5 })); return g; }
  var KSKIN = {
    'default': KBASE,
    // Schwarzgurt: weißer Gi, rotes Stirnband, Bandagen, barfuß
    gurt: mix(KBASE, { gi: 1, ac: 0xf00a28, sp: 0xf4f4ff, v1: 0xb8b6d0, v2: 0xb8b6d0, v3: 0xb8b6d0, pan: 0xb8b6d0, gl: 0xb8ac94, bt: KSK, hb: 0xd8142e, be: 0x0a0a12, bet: 0xffd21f, x: function (g, C) {
      var c = g.chest, i, j, k, W = 0xb8b6d0, SH = 0x8c8cae, BL = 0x15151f, WR = 0xb8ac94;
      c.lathe([0, -1.7, 0], [[0, 0], [2.25, .1], [2.1, 1.8], [2.3, 3.8], [2.7, 5.4]], 14, W, { s: [.86, 1, 1.12] }).sph([1.35, 7.0, 0], 1.3, KSK, { s: [.75, 1.1, .85] });
      for (i = -1; i < 2; i += 2) c.limb([-.2, 9.0, i * 1.5], [1.75, 7.9, i * 1.35], .46, .46, BL).limb([1.75, 7.9, i * 1.35], [2.75, 5.6, i * .35], .46, .46, BL);
      c.limb([2.75, 5.6, .35], [2.75, 4.2, -.5], .46, .46, BL).limb([2.75, 4.2, -.5], [2.05, -.6, -1.4], .46, .4, BL).limb([2.75, 5.6, -.35], [2.7, 4.9, .3], .4, .3, BL).limb([2.15, 7.6, 1.9], [3.0, 4.6, .15], .13, .13, 0xf00a28, EM).limb([3.0, 4.6, .15], [2.35, -.4, -.95], .13, .13, 0xf00a28, EM);
      c.cyl([-2.35, 5.0, 0], 1.7, 1.7, .3, 0xf00a28, em({ r: [0, PI / 2, 0], n: 18 })).ext([-2.75, 5.0, 0], [[0, 1.1], [.8, 0], [0, -1.1], [-.8, 0]], .3, 0xffffff, em({ r: [PI / 2, 0, 0] }));
      SD.forEach(function (q) { k = q[0]; var z = q[1], n; g['ua' + k].limb([0, .1, 0], [0, -3.4, 0], 1.5, 1.75, W).tor([0, -3.6, 0], 1.72, .26, SH).tor([0, -3.95, 0], 1.7, .12, 0xf00a28, EM);
        for (n = 0; n < 6; n++) g['fa' + k].tor([0, -1.0 - n * .62, 0], 1.12 - n * .035, .27, n % 2 ? WR : 0x94886e, { r: [0, .16 * (n % 2 ? 1 : -1), 0] }); g['ha' + k].box([.45, -.35, 0], .62, .62, .88, WR, { b: .5 }).box([1.0, -.1, 0], .2, .3, .7, 0xf00a28, em({ b: .4, e: .8 }));
        g['th' + k].limb([0, .2, 0], [0, -6, 0], 1.95, 2.0, W).limb([0, -.6, z * 1.5], [0, -6, z * 1.75], .5, .5, SH); g['sh' + k].limb([0, .3, 0], [0, -3.6, 0], 2.0, 2.2, W).tor([0, -4.0, 0], 2.0, .28, SH).tor([0, -5.1, 0], 1.12, .26, WR).tor([0, -5.6, 0], 1.12, .26, 0x94886e);
        for (j = 0; j < 4; j++) g['ft' + k].sph([3.0 - j * .12, -1.05, z * (-.6 + j * .42)], .36, KSK, { n: 6 }); g['ft' + k].box([.4, -.7, 0], .7, .55, 1.2, WR, { b: .5 }); });
      g.pel.cyl([0, -2.6, 0], 3.05, 2.45, 3.0, W, { s: [.92, 1, 1.12] }).tor([0, -2.5, 0], 3.0, .14, 0xf00a28, em({ s: [.92, 1, 1.12] })).tor([0, .55, 0], 2.85, .5, 0x0a0a12, { s: [.9, 1, 1.1] }).sph([2.9, .8, 0], .85, 0x0a0a12);
      g.head.sph([-2.4, 2.8, 0], .55, 0xd8142e).limb([-2.5, 2.8, .3], [-5.6, 1.6, 1.3], .34, .22, 0xd8142e).limb([-2.5, 2.8, -.3], [-6.0, .6, -1.0], .34, .22, 0xb01024).cyl([2.28, 2.98, 0], .36, .36, .3, 0xffffff, em({ r: [0, -PI / 2, 0] }));
    } }),
    // Frost-Walküre: Flügelhelm, Silberharnisch mit Gold, Schwingen aus Eis
    walk: mix(KBASE, { h1: 0xd8b45c, h2: 0xf0d890, h3: 0xb08838, v1: 0x2444a0, v2: 0x5a78cc, v3: 0x9aa8d8, pl: 0xd08c1c, bt: 0x94a2cc, pan: 0x2a3a78, gl: 0x94a2cc, hb: 0xd08c1c, be: 0xc89a30, bet: 0x8fe8ff, eye: 0x38c8ff, x: function (g, C) {
      var c = g.chest, h = g.head, i, j, S1 = 0x94a2cc, G2 = 0xd89a24, k;
      h.sph([-.45, 3.15, 0], 2.62, S1, { m: 1, s: [1, .92, 1.03] }).tor([-.1, 3.1, 0], 2.55, .3, G2, { m: 1, e: .3 }).limb([2.2, 3.4, 0], [-1.2, 5.9, 0], .26, .3, G2, { m: 1, e: .3 }).ext([2.35, 3.2, 0], [[-.7, .6], [0, 1.5], [.7, .6], [0, -1.0]], .4, G2, { m: 1, e: .4, r: [PI / 2, 0, 0] }).sph([2.6, 3.4, 0], .34, 0x8ff4ff, EM);
      for (j = -1; j < 2; j += 2) { h.sph([.1, 3.2, j * 2.6], .85, G2, { m: 1, e: .3 }); for (i = 0; i < 5; i++) h.ext([-.1 - i * .5, 3.3, j * (2.75 + i * .08)], [[0, 0], [-.7, 1.6], [-1.2, 4.9 - i * .55], [-.2, 3.6 - i * .4], [.45, .4]], .26, i % 2 ? 0xffffff : 0xbfe8ff, { e: .55, r: [j * -.16, .2 + i * .27, j * .22] }); }
      for (i = -1; i < 2; i += 2) c.sph([1.4, 5.25, i * 1.15], 1.52, S1, { m: 1, s: [.86, .92, 1] }).tor([1.75, 5.2, i * 1.2], 1.25, .14, G2, { m: 1, e: .4, r: [i * -.25, PI / 2, 0] });
      c.lathe([0, -1.2, 0], [[2.12, 0], [1.98, 1.4], [2.2, 3.2]], 14, S1, { m: 1, s: [.86, 1, 1.12] }).ext([2.35, 3.4, 0], [[0, 1.6], [.75, .3], [0, -2.6], [-.75, .3]], .4, G2, { m: 1, e: .4, r: [PI / 2, 0, 0] }).ext([2.5, 3.4, 0], [[0, .8], [.36, 0], [0, -1], [-.36, 0]], .42, 0x8ff4ff, em({ r: [PI / 2, 0, 0] }));
      for (j = 0; j < 3; j++) c.sph([0, 7.2 - j * .85, -3.4 - j * .45], 1.75 - j * .14, j % 2 ? 0x5a78cc : G2, { m: .9, s: [1, .55, 1] });
      ['wgR', 'wgL'].forEach(function (n, u) { var z = u ? -1 : 1; for (i = 0; i < 7; i++) { var L = 13.5 - i * 1.35, a = 1.05 - i * .27; g[n].ext([0, -i * .35, z * i * .1], [[0, .35], [L * .45, .95], [L * .85, .6], [L, -.1], [L * .8, -.55], [L * .3, -.55]], .24, i % 2 ? 0xbff2ff : 0x6ad4ff, em({ e: .72, r: [z * -PI / 2, a, 0] })); if (i < 5) g[n].ext([.15, .2 - i * .35, z * i * .1], [[0, .4], [L * .3, .8], [L * .48, .1], [L * .25, -.5]], .4, 0xffffff, em({ e: .8, r: [z * -PI / 2, a - .06, 0] })); } g[n].limb([0, .6, 0], [0, -2.6, 0], .55, .3, G2, { m: 1, e: .3 }); });
      ['sk1', 'sk2'].forEach(function (n, u) { var w = u ? 2.5 : 1.1, L = u ? 7.4 : 5.8; g[n].ext([0, 0, 0], [[-w * .8, 0], [w * .8, 0], [w * 1.2, -L * .8], [0, -L], [-w * 1.2, -L * .8]], .3, 0xb4bce0).ext([0, 0, 0], [[-w * 1.2, -L * .8], [0, -L], [w * 1.2, -L * .8], [w * 1.1, -L * .7], [0, -L * .88], [-w * 1.1, -L * .7]], .44, G2, em({ e: .5 })); });
      SD.forEach(function (q) { k = q[0]; var z = q[1]; g.pel.ext([.1, .5, z * 2.6], [[-1.5, 0], [1.5, 0], [1.2, -3.2], [0, -4.2], [-1.2, -3.2]], .4, S1, { m: 1, r: [0, 0, z * -.3] }).ext([.1, .4, z * 2.85], [[0, -.8], [.5, -1.8], [0, -3], [-.5, -1.8]], .4, 0x8ff4ff, em({ r: [0, 0, z * -.3] })); g['sh' + k].ext([-.4, -.8, z * 1.6], [[0, 0], [-.9, 1.2], [-2.7, 2.9], [-1.4, .2], [-.5, -1.2]], .24, 0xffffff, { e: .55 }); });
    } }),
    // Glutschmiedin: Obsidianpanzer mit Lavarissen, Feuermähne, Hörner, glühender Hammer
    glut: mix(KBASE, { ham: 'glut', ac: 0xff5a14, sp: 0xffa22a, h1: 0xd42a0c, h2: 0xff7a1c, h3: 0x8c1606, v1: 0x1c1418, v2: 0x2c1e24, v3: 0x34222a, pl: 0x4a3a44, bt: 0x33272d, pan: 0x171014, gl: 0x241a1e, hb: 0x1c1216, be: 0x4a2412, bet: 0xff7a1a, eye: 0xffa01a, x: function (g, C) {
      var c = g.chest, h = g.head, i, j, k, L1 = 0xff5a14, L2 = 0xffc23a;
      for (j = -1; j < 2; j += 2) { h.limb([-.1, 3.9, j * 1.9], [-.5, 5.3, j * 3.4], .72, .56, 0x2a1c22, { m: .7 }).limb([-.5, 5.3, j * 3.4], [.5, 7.2, j * 3.7], .56, .34, 0x2a1c22, { m: .7 }).limb([.5, 7.2, j * 3.7], [1.7, 8.5, j * 3.0], .34, .05, L2, EM).tor([-.3, 4.6, j * 2.7], .66, .14, L1, em({ r: [0, 0, j * 1.1], n: 8 })); h.limb([1.75, 1.15, j * 1.05], [1.3, .3, j * 1.3], .07, .03, L1, EM); }
      for (i = 0; i < 5; i++) h.cone([.2 - i * .5, 4.6 - i * .12, (i % 2 ? .5 : -.5)], .62, 2.6 - i * .15, i % 2 ? L2 : 0xff7a1c, em({ e: .7, r: [0, .5 + i * .2, (i % 2 ? .25 : -.25)], n: 6 }));
      g.pt3.limb([0, 0, 0], [-4.6, .2, 0], .55, .05, L2, EM); g.pt2.limb([0, .6, .5], [-3.6, .7, .4], .3, .3, L2, em({ e: .7 }));
      crack(c, [[2.62, 6.4, 1.9], [2.85, 5.6, 1.2], [2.75, 5.0, 1.5], [2.62, 4.2, .6], [2.3, 3.2, .3]], L1, .15); crack(c, [[2.7, 6.2, -1.6], [2.85, 5.4, -1.0], [2.72, 4.6, -1.4], [2.3, 3.6, -.9]], L2, .13); crack(c, [[-2.6, 7.4, .9], [-2.75, 6, .3], [-2.7, 4.6, 1.0], [-2.5, 3, .2]], L1, .16);
      c.lathe([0, -1.4, 0], [[2.05, 0], [1.9, 1.5], [2.15, 3.4]], 14, 0x241a1e, { m: .6, s: [.86, 1, 1.12] }); crack(c, [[1.9, 1.9, -.5], [1.85, 1.0, .3], [1.75, .2, -.2], [1.85, -.8, .4]], L1, .13);
      for (j = 0; j < 2; j++) c.sph([0, 7.2 - j * .9, -3.5 - j * .5], 1.85 - j * .14, j ? 0x2c1e24 : 0x4a3a44, { m: .9, s: [1, .58, 1] }); c.cone([.1, 7.9, -3.9], .5, 2.2, L2, em({ e: .8, r: [0, 0, -.6], n: 5 })).tor([0, 7.0, -3.6], 1.8, .15, L1, EM);
      SD.forEach(function (q) { k = q[0]; var z = q[1]; crack(g['th' + k], [[1.5, -.6, z * .6], [1.6, -1.9, z * .1], [1.45, -3, z * .7], [1.3, -4.6, z * .2]], L1, .14); crack(g['fa' + k], [[1.3, -.8, 0], [1.25, -1.8, z * .5], [1.1, -3, 0]], L2, .12); g['ha' + k].box([1.05, -.05, 0], .3, .34, .8, L1, em({ e: .9, b: .5 })); g['ft' + k].box([.9, -1.62, 0], 2.2, .1, 1.2, L1, EM); });
      ['sk1', 'sk2'].forEach(function (n, u) { var w = u ? 2.3 : 1.5, L = u ? 6.6 : 7; g[n].ext([0, 0, 0], [[-w * .9, 0], [w * .9, 0], [w * 1.1, -L * .82], [w * .35, -L * .9], [0, -L], [-w * .5, -L * .86], [-w * 1.1, -L * .78]], .32, 0x3a1c12).ext([0, 0, 0], [[-w * 1.1, -L * .78], [-w * .5, -L * .86], [0, -L], [w * .35, -L * .9], [w * 1.1, -L * .82], [w, -L * .72], [0, -L * .88], [-w, -L * .7]], .46, L1, em({ e: .85 })); });
    } })
  };
  function kyra(sk) { return function () {
    var C = KSKIN[sk], h = hum({ top: C.v1, sleeve: KSK, fore: C.gl, skin: KSK, pants: C.pan, boots: C.bt, glove: C.gl, arm: 1.02, leg: 1.36, fat: .94, noTorso: true, dim: { hipY: 12.6, th: 6.5, sh: 6.5, shW: 3.2, hipW: 1.7, ua: 4.8, fa: 4.8, shY: 6 } }), g = h.geo, R = h.R, i, j, a;
    ['pt1', 'pt2', 'pt3', 'bt1', 'bt2', 'ham', 'sk1', 'sk2', 'wgR', 'wgL'].forEach(function (n) { g[n] = new Geo(); });
    // Kopf: blonde Mähne mit Pony, eisblaue Augen, Stirnband
    var f = g.head = new Geo(); f.sph([0, 2.05, 0], 2.12, KSK, { s: [1, 1.05, .92], e: .42 }).sph([.62, .72, 0], 1.32, KSK, { s: [.98, .86, .86], e: .42 }).cyl([-.2, -1.1, 0], .95, .9, 1.8, KSK); // weiches, schmales Gesicht
    for (i = -1; i < 2; i += 2) f.sph([0, 1.75, i * 1.9], .42, KSK, { s: [.8, 1.1, .5] }).sph([1.84, 1.72, i * .82], .39, 0xf4f8ff, { s: [.42, .92, 1.02], e: .3 }).sph([1.98, 1.68, i * .8], .31, C.eye, em({ s: [.4, 1.12, .92], e: .8 })).sph([2.1, 1.64, i * .79], .13, 0x061226, { s: [.4, 1.2, 1] }).sph([2.1, 1.86, i * .72], .08, 0xffffff, EM).box([1.9, 2.2, i * .88], .16, .055, .5, 0x5a3a28, { r: [i * -.08, 0, i * -.2], b: .5 }).sph([.1, .95, i * 1.86], .2, C.ac, EM);
    f.cone([1.9, 1.0, 0], .13, .4, KSK, { n: 6, e: .5 }).box([1.8, .5, 0], .06, .045, .24, 0xc8485e, { b: .5, e: .3 });
    f.sph([-.35, 2.75, 0], 2.42, C.h1, { s: [1.04, 1.0, 1.05] }).tor([-.05, 2.95, 0], 2.36, .2, C.hb).box([2.3, 2.98, 0], .14, .26, .6, C.ac, em({ b: .4 }));
    for (i = 0; i < 7; i++) f.cone([1.3 - abs(i - 3) * .16, 4.3, -1.5 + i * .5], .55, 2.2 + (i % 2) * .5, i % 2 ? C.h1 : C.h2, { r: [0, -2.05 + abs(i - 3) * .08, (i - 3) * .2], n: 6 }); // Pony
    for (i = -1; i < 2; i += 2) f.limb([1.1, 3.4, i * 1.8], [1.35, -.9, i * 1.95], .5, .16, C.h2).limb([.4, 3.3, i * 2.1], [.3, -.4, i * 2.2], .55, .2, C.h1);
    for (i = 0; i < 7; i++) f.cone([-1.3, 3.4, -1.5 + i * .5], .7, 2.6, i % 2 ? C.h1 : C.h2, { r: [(i - 3) * -.22, 2.1, 0], n: 6 });
    f.tor([-2.3, 4.5, 0], .75, .3, C.ac, em({ r: [0, .9, 0], n: 10 }));
    ['pt1', 'pt2', 'pt3'].forEach(function (n, k) { var w = [1.15, 1.25, .95][k]; g[n].limb([0, 0, 0], [-3.6, 0, 0], w, [1.3, 1.0, .12][k], C.h1); for (i = 0; i < 4; i++) g[n].limb([0, sin(i * 1.6) * w * .6, cos(i * 1.6) * w * .6], [-3.7 - (k === 2 ? i * .3 : 0), sin(i * 1.6) * (k === 2 ? .5 : w * .7), cos(i * 1.6) * (k === 2 ? .5 : w * .7)], w * .5, [w * .55, w * .45, .08][k], i % 2 ? C.h2 : C.h3, { n: 6 }); });
    // Oberkörper: Kampfweste mit Neon-Nähten, freie Taille
    var c = g.chest; c.lathe([0, -1.8, 0], [[0, 0], [2.0, .1], [1.75, 1.8], [2.0, 3.4], [2.55, 5.8], [2.5, 7.2], [1.8, 8.6], [.95, 9.3], [0, 9.4]], 14, KSK, { s: [.8, 1, 1.12] });
    c.lathe([0, 1.9, 0], [[1.95, 0], [2.24, .3], [2.75, 2.4], [2.82, 3.8], [2.3, 5.4], [1.5, 6.4]], 14, C.v1, { s: [.84, 1, 1.12] }).tor([0, 2.05, 0], 2.05, .24, C.ac, em({ s: [.84, 1, 1.12] }));
    for (i = -1; i < 2; i += 2) c.sph([1.35, 5.2, i * 1.15], 1.42, C.v3, { s: [.85, .92, 1] }); if (!C.gi) for (i = -1; i < 2; i += 2) c.box([2.2, 6.6, i * 1.3], .16, 1.3, .13, C.ac, em({ r: [i * -.45, 0, 0] })).limb([-.1, 8.2, i * 1.5], [1.7, 6.4, i * 1.7], .4, .4, C.v2);
    if (!C.gi) c.box([2.42, 4.3, 0], .1, 1.6, .1, STEEL, { m: 1 }).tor([0, 7.35, 0], 1.45, .42, C.v2).tor([.1, 7.7, 0], 1.4, .13, C.ac, EM);
    for (i = 0; i < 2; i++) c.sph([1.52 - i * .05, .9 - i * 1.1, .5], .55, KSK, { s: [.27, .85, .9] }).sph([1.52 - i * .05, .9 - i * 1.1, -.5], .55, KSK, { s: [.27, .85, .9] });
    if (!C.gi) c.box([-2.0, 5, 0], .5, 2.1, 1.3, C.v2, { b: .4, m: .5 }).box([-2.55, 5.3, 0], .1, 1.2, .16, C.ac, EM).box([-2.55, 5.8, 0], .1, .16, .75, C.ac, EM); // Hammerhalterung: Rückenplatte
    if (!C.gi) {
    // Schulterpanzer (Hammerseite groß, links schmal)
    for (j = 0; j < 3; j++) c.sph([0, 7.2 - j * .85, 3.6 + j * .5], 2.0 - j * .14, j % 2 ? C.v2 : C.pl, { m: .9, s: [1, .55, 1] }); c.tor([0, 7.0, 3.8], 1.95, .16, C.ac, EM).cone([.2, 7.9, 4.0], .5, 2.6, C.sp, em({ e: .7, r: [.6, 0, 0], n: 5 })).cone([-.9, 7.7, 4.1], .4, 1.8, C.sp, em({ e: .7, r: [.8, .4, 0], n: 5 })).cone([1.1, 7.7, 4.1], .36, 1.6, C.sp, em({ e: .7, r: [.8, -.4, 0], n: 5 }));
    c.sph([0, 6.9, -3.5], 1.5, C.v2, { m: .8, s: [1, .6, 1] });
    }
    SD.forEach(function (q) { var k = q[0], z = q[1], n; g['ua' + k].tor([0, -3, 0], .98, .2, C.hb); if (z < 0) for (n = 0; n < 8; n++) g.uaL.box([cos(n * .8) * 1.12, -.8 - n * .28, sin(n * .8) * 1.12], .14, .2, .14, C.ac, EM); if (C.gi) return;
      g['fa' + k].lathe([0, -4.5, 0], [[1.0, 0], [.9, .8], [1.2, 2.6], [1.4, 3.8]], 12, z > 0 ? C.pl : C.v2, { m: .8 }).box([0, -2.2, z * 1.2], .14, 1.3, .13, C.ac, EM).box([.9, -.6, 0], .4, .7, .6, C.pl, { m: .9, b: .4 });
      g['ha' + k].box([.5, -.4, 0], .52, .62, .85, C.pan, { b: .5 }); for (n = -1; n < 2; n++) g['ha' + k].box([1.0, -.05, n * .5], .22, .24, .19, C.sp, { m: .8, e: .4 });
      g['th' + k].box([0, -1.9, z * 1.62], .18, 1.7, .1, C.ac, EM).tor([0, -3.8, 0], 1.5, .22, C.v2); if (z > 0) g.thR.box([.2, -3.2, 1.6], .8, 1, .45, C.v2, { b: .35 });
      g['sh' + k].lathe([0, -5.6, 0], [[1.3, 0], [1.15, 1.4], [1.5, 4], [1.65, 5]], 12, C.bt, { m: .3 }).box([1.4, -2.6, 0], .3, 1.9, .5, C.v2, { b: .4, m: .6 }).box([1.6, -.1, 0], .5, 1.0, 1.0, C.pl, { m: .9, b: .45 }).box([2.1, -.1, 0], .12, .5, .2, C.ac, EM).tor([0, -4.6, 0], 1.32, .16, C.ac, EM);
      g['ft' + k].box([.9, -1.36, 0], 2.15, .3, 1.15, C.hb, { b: .4 }).box([2.3, -.8, 0], .85, .55, .98, C.pl, { b: .55, m: .6 }).box([-1.1, -1.0, 0], .3, .6, .9, C.ac, em({ b: .4 })); });
    // Hüfte: schwarzer Gürtel mit wehenden Enden
    g.pel.sph([-.5, -.3, .9], 1.9, C.pan).sph([-.5, -.3, -.9], 1.9, C.pan).cyl([0, .5, 0], 2.55, 2.4, 1.3, C.be, { s: [.88, 1, 1.1] }).tor([0, .55, 0], 2.55, .13, C.ac, em({ s: [.88, 1, 1.1] })).box([2.3, 1.1, 0], .4, .6, .7, C.be, { b: .5 }); if (!C.gi) for (i = -1; i < 2; i += 2) g.pel.box([.2, -.7, i * 2.55], 1.3, 1.1, .28, C.v2, { b: .3, m: .6, r: [i * -.22, 0, 0] }).box([.2, -.7, i * 2.86], .9, .12, .06, C.ac, em({ r: [i * -.22, 0, 0] }));
    ['bt1', 'bt2'].forEach(function (n, k) { g[n].box([0, -2.6 + k * .3, 0], .16, 2.7 - k * .3, .5, C.be, { b: .5 }).box([0, -4.7 + k * .6, 0], .18, .2, .52, C.bet, em({ e: .6 })).box([0, -4.1 + k * .6, 0], .18, .1, .52, C.bet, em({ e: .6 })); });
    if (C.x) C.x(g, C, R);
    var B = { geo: g, R: R, bw: 92, bh: 78, fy: .62, sc: .97, hh: 12, ownWep: true };
    B.bones = function (s) { return kyraBones(B, s); }; B.pose = function (q) { return kyraBones(B, { q: q, t: q * 6, run: 0 }); };
    return B;
  }; }
  /* Hammer: Griff bei 0, Stiel entlang +X, Schlagachse des Kopfes = ±Y */
  function hamGeo(him, gt) { // gt: Glut-Ausführung (Skin Glutschmiedin)
    var g = new Geo(), i, j, HB = him ? 0xa07a2a : gt ? 0x2a1e24 : 0x46527c, HD = him ? 0x8a6a1c : gt ? 0x241a20 : 0x2c3658, GL = gt ? 0xff5a14 : him ? 0xffe27a : KIC, SP = gt ? 0xffa22a : him ? 0xffe27a : IC, L = 19;
    g.limb([-5, 0, 0], [L - 3, 0, 0], .58, .52, him ? 0x3a2c5c : 0x2a2238).sph([-5.6, 0, 0], .95, HB, { m: 1 }).cone([-6, 0, 0], .5, 1.8, GL, em({ r: [0, PI / 2, 0], n: 5 })); for (i = 0; i < 7; i++) g.tor([-4 + i * 1.1, 0, 0], .6, .2, i % 2 ? 0x14151f : HD, { r: [.25 * (i % 2 ? 1 : -1), PI / 2, 0], n: 8 }); g.tor([L - 5.6, 0, 0], .8, .3, HB, { m: 1, r: [0, PI / 2, 0], n: 10 }).limb([6, .6, 0], [L - 5, .55, 0], .12, .12, GL, EM);
    g.box([L, 0, 0], 2.6, 2.8, 2.6, HB, { m: 1, b: .22 }).box([L, 0, 0], 2.8, 1.1, 2.8, HD, { m: .9, b: .3 }).box([L, 0, 0], 2, .5, 3.02, GL, em({ b: .3 })).box([L, 0, 0], 3.02, .5, 2, GL, em({ b: .3 }));
    for (j = -1; j < 2; j += 2) { g.box([L, j * 4.3, 0], 3.3, 1.75, 3.3, HB, { m: 1, b: .3 }).box([L, j * 2.9, 0], 2.9, .3, 2.9, GL, EM).box([L, j * 6.1, 0], 2.6, .4, 2.6, him ? 0xffe9a8 : gt ? 0x5c4a54 : 0x7c8cb8, { m: 1, b: .3 }); for (i = 0; i < 4; i++) { var a = i / 4 * TAU + PI / 4; g.cone([L + cos(a) * 3.2, j * 4.3, sin(a) * 3.2], .8, 2.2, SP, em({ r: [sin(a) * 1.35, -cos(a) * 1.35, 0], n: 5, e: .75 })); } }
    g.cone([L + 2.6, 0, 0], 1.0, 4.2, GL, em({ r: [0, -PI / 2, 0], n: 5, e: .85 }));
    if (gt) for (j = -1; j < 2; j += 2) for (i = 0; i < 4; i++) { a = i / 4 * TAU; var X = cos(a), Z = sin(a), P0 = function (u, y) { return [L + X * 3.35 - Z * u, y * j, Z * 3.35 + X * u]; }; crack(g, [P0(-2.4, 5.6), P0(-1.1, 4.7), P0(-.2, 5.2), P0(.9, 3.8), P0(2.3, 3.3)], i % 2 ? 0xff5a14 : 0xffa22a, .26); if (!i) g.box([L, j * 6.45, 0], 1.7, .12, 1.7, 0xff5a14, EM); } // Lavarisse
    if (him) for (j = -1; j < 2; j += 2) g.ext([L - 1.2, 0, j * 3.2], [[0, 1], [-3.2, 4.6], [-6.4, 5.2], [-3.6, 2.2], [-5.6, 2.2], [-2.6, .4]], .4, 0xfff6da, em({ e: .5, r: [j * .7, 0, 0] }));
    return g;
  }
  /* s: {q, t, run, dash, act 0..1 Hammer im Einsatz, ba Winkel waagrecht (rel.), el Steigung, tw Schlagrichtung ±1 (0 = von oben), k0/k1/k2 Kick: Kammer/Tritt/Landung, away Hammer weg, up Anrufung} */
  function kyraBones(m, s) {
    var R = m.R, st = stance(R, s, { hw: 1.75, low: .7, alow: 1.6, hop: .15 }), p = st.p, y = st.y, r = st.r, ac = s.act || 0, k0 = s.k0 || 0, k1 = s.k1 || 0, k2 = s.k2 || 0, ba = clamp(s.ba || 0, -2.4, 2.4), el = s.el == null ? .9 : s.el, ham = !s.away, up = s.up || 0;
    // Ruhe: Hammer über der rechten Schulter, linke Hand frei
    var rR = [3.4 - st.sn * .6 * r, y + 4.4, 4.2], rL = lerp3([1.6, y + .2, -4.6], [1 + st.sn * 4.4, y + .2 + abs(st.sn) * 1.6, -4.4], r), rd = [-.86, .5 + st.br * .02, .16];
    if (!ham) { rR = lerp3([4.4, y + 4.6, 2.6], [1 - st.sn * 4.4, y + .2 + abs(st.sn) * 1.6, 4.4], r); rL = lerp3([5.8, y + 5.2, -2], rL, r); }
    var ce = cos(el), D = [cos(ba) * ce, sin(el), sin(ba) * ce], hy = y + 3.6 + max(0, sin(el)) * 7 - max(0, -sin(el)) * 2, H = [cos(ba) * 4.6 * max(.3, ce) + 1.2, hy, sin(ba) * 4.6 + .8], d;
    p.hR = lerp3(rR, H, ac); d = K.nrm(lerp3(rd, D, ac)); p.hL = lerp3(rL, K.add(H, K.mul(D, 4.4)), ham ? ac : 0); p.eR = [-.5, -.7, .9]; p.eL = [-.5, -.7, -.9];
    p.ch[0] += ba * .38 * ac; p.pel[3] += ba * .22 * ac; p.hd[0] -= ba * .4 * ac; p.ch[1] += (sin(el) > 0 ? .3 * sin(el) : .55 * sin(el)) * ac; p.hd[1] -= (sin(el) > 0 ? .1 : -.25) * ac; if (sin(el) < .2) p.pel[1] -= 1.5 * ac;
    if (up) { p.hR = lerp3(p.hR, [2, y + 14, 1.4], up); d = K.nrm(lerp3(d, [.1, 1, 0], up)); p.hL = lerp3(p.hL, [1.8, y + 10.5, .6], up); p.ch[1] = lerp(p.ch[1], .2, up); p.hd[1] = lerp(p.hd[1], .4, up); }
    var kk = max(k0, k1, k2); if (kk) { // Karate
      p.hR = lerp3(p.hR, [3.6 - k1 * 5, y + 5 - k1 * 1.6, 3.4], kk); p.hL = lerp3(p.hL, [5.4 - k1 * 3, y + 6 - k1 * .6, -2.4 - k1 * 2.6], kk);
      if (k0) { p.fR = lerp4(p.fR, [4.6, 9.4, 2, -.5], k0); p.fL = lerp4(p.fL, [-.6, 0, -1, 0], k0); p.ch[1] = lerp(p.ch[1], .02, k0); }
      if (k1) { p.pel[4] = lerp(p.pel[4], .75, k1); p.pel[3] += .55 * k1; p.pel[1] += 2 * k1; p.ch[1] = lerp(p.ch[1], .1, k1); p.hd[1] = lerp(p.hd[1], -.55, k1); p.fR = lerp4(p.fR, [13.4, 15.4, 1.4, 1.25], k1); p.fL = lerp4(p.fL, [-1.6, 6.4, -2.4, -.9], k1); p.kR = [.2, 1, .2]; }
      if (k2) { p.pel[1] -= 5 * k2; p.fR = lerp4(p.fR, [4.6, 0, 2.6, 0], k2); p.fL = lerp4(p.fL, [-4.4, 0, -2.6, 0], k2); p.ch[1] = lerp(p.ch[1], -.55, k2); p.hR = lerp3(p.hR, [6, 2.2, 2], k2); }
    }
    var b = rig(R, p); b.ham = ham ? dirM(b.hR, d, s.tw && ac > .5 ? [-sin(ba) * s.tw, .12, cos(ba) * s.tw] : [-d[1] * d[0], 1 - d[1] * d[1] + .01, -d[1] * d[2]]) : null;
    var w = r * .75 + st.dash * .9 + ac * .15 + k1 * .8, f1 = sin(s.t * 12) * (.05 + .12 * r), f2 = sin(s.t * 10 + 1.4) * (.06 + .16 * r), sw = s.sw || 0, a1 = 1.25 - w * 1.0;
    var q0 = mp(b.head, [-2.7, 4.5, 0]); b.pt1 = trs(q0[0], q0[1], q0[2], sw * .4 + f2 * .6, a1 * .55 + f1); var q1 = mp(b.pt1, [-3.5, 0, 0]); b.pt2 = trs(q1[0], q1[1], q1[2], sw * .8 + f1 * 1.6, a1 + f2); var q2 = mp(b.pt2, [-3.5, 0, 0]); b.pt3 = trs(q2[0], q2[1], q2[2], sw * 1.1 + f2 * 2.4, a1 * 1.1 - f1 * 2);
    if (m.geo.sk1.v.length) { b.sk1 = mm(b.pel, trs(2.45, .5, 0, PI / 2, f1 * .3, -.1 + w * .35 - max(0, st.sn) * .3 * r)); b.sk2 = mm(b.pel, trs(-2.35, .6, 0, PI / 2, f2 * .3, .16 + w * .7 + f1 * .6)); var fl = .28 + sin(s.t * 3) * .09 + r * .12 - ac * .16 - st.dash * .2; b.wgR = mm(b.chest, trs(-2.7, 7, 1.0, fl + .25, .1)); b.wgL = mm(b.chest, trs(-2.7, 7, -1.0, -fl - .25, .1)); }
    b.bt1 = mm(b.pel, trs(2.5, .9, .5, .1, .06 + w * .35 + f1, .12 + f2)); b.bt2 = mm(b.pel, trs(2.5, .9, -.4, -.1, .02 + w * .25 + f2, -.14 + f1));
    return b;
  }
  function lerp4(a, b, t) { return [0, 1, 2, 3].map(function (i) { return lerp(a[i] || 0, b[i] || 0, t); }); }
  L3.kyraBones = kyraBones;
  Object.keys(KSKIN).forEach(function (sk) { def(sk === 'default' ? 'kyra' : 'kyra_' + sk, kyra(sk)); });
  [['ham', false], ['himham', true], ['ham_glut', false, true], ['himham_glut', true, true]].forEach(function (q) {
    def('blade_' + q[0], function () { return { geo: { ham: hamGeo(q[1], q[2]) }, bw: 10, bh: 10, fy: .5, pose: function () { return { ham: trs(0, 0, 0) }; } }; });
    // fliegender Hammer: dreht sich flach um seinen Schwerpunkt (16 Bilder)
    def('w_' + q[0], function () { return { geo: { h: hamGeo(q[1], q[2]) }, bw: 44, bh: 40, fy: .5, n: 12, dirs: 1, noHit: true, hh: 1, pose: function (f) { var A = f * TAU; return { h: mm(trs(0, 0, 0, -A, 0, 0), trs(-10, 0, 0, 0, 0, .5)) }; } }; });
  });

  /* ===================================================== WAFFEN & GESCHOSSE ===================================================== */
  function spin(name, n, bw, bh, fn, y) { def(name, function () { var g = new Geo(); fn(g); return { geo: { g: g }, bw: bw, bh: bh, fy: .5, n: n, dirs: 1, noHit: true, hh: 1, res: 1.15, pose: function (q) { return { g: mm(trs(0, 0, 0, -q * TAU, 0, 0), trs(0, 0, 0, 0, 0, y || 0)) }; } }; }); }
  def('w_drone', function () { var g = { c: new Geo(), b: new Geo() }, i, a; g.c.sph([0, 0, 0], 2.5, 0x1e3a14, { m: .9, s: [1, .7, 1] }).tor([0, 0, 0], 2.5, .4, 0x9aff2a, EM).sph([0, 1.2, 0], 1.3, 0xd8ff9a, EM).sph([0, -1.4, 0], 1.2, 0x101c0a, MT);
    for (i = 0; i < 4; i++) { a = i / 4 * TAU; g.b.ext([0, .2, 0], [[1.6, .9], [4, 2.1], [9, .6], [10.4, -1.6], [6.4, -.5], [1.6, -.9]], .4, 0xc4d6b4, { m: 1, r: [a, 0, PI / 2] }).ext([0, .25, 0], [[4, 2.3], [9, .8], [10.6, -1.7], [8.8, .2], [4, 1.6]], .5, 0x9aff2a, em({ r: [a, 0, PI / 2] })); }
    return { geo: g, bw: 28, bh: 24, fy: .55, n: 6, dirs: 1, noHit: true, hh: 1, res: 1.15, pose: function (q) { return { c: trs(0, 3, 0), b: trs(0, 3, 0, q * TAU / 4) }; } }; });
  spin('w_axe', 12, 44, 38, function (g) { var i; g.limb([-11, 0, 0], [9, 0, 0], .75, .62, 0x5a3418).sph([-11.6, 0, 0], 1.1, 0xc8a030, { m: 1 }); for (i = 0; i < 5; i++) g.tor([-9 + i * 1.3, 0, 0], .8, .22, 0x1c120a, { r: [0, PI / 2, 0], n: 8 }); g.cyl([8.6, -1.2, 0], 1.3, 1.3, 2.4, 0x3a4a28, MT);
    [1, -1].forEach(function (s) { g.ext([8.6, 0, 0], [[-1.6, s * .8], [-3.6, s * 6], [-2.6, s * 9.4], [1, s * 10.6], [5, s * 9], [6.4, s * 6.4], [2.4, s * 3.8], [1.6, s * .8]], 1, 0xb6c8a0, { m: 1 }).ext([8.6, 0, 0], [[-3.4, s * 8], [-2.8, s * 10], [1, s * 11.4], [5.6, s * 9.6], [7, s * 6.6], [4.8, s * 8.6], [1, s * 10], [-2, s * 9]], .7, 0xc8ff4a, EM).ext([8.6, 0, 0], [[-1, s * 3], [-1.6, s * 6], [1, s * 7.4], [2.4, s * 5.6]], 1.2, 0x5a8a1c, em({ e: .5 })); }); g.cone([9.8, 0, 0], 1, 4, 0xc8ff4a, em({ r: [0, -PI / 2, 0] })); }, PI / 2);
  def('w_nade', function () { var g = new Geo(), i; g.sph([0, 0, 0], 2.7, 0x3a2614, MT).tor([0, 0, 0], 2.7, .5, 0xffa030, EM).tor([0, 0, 0], 2.6, .4, 0xffd080, em({ r: [0, PI / 2, 0] })).cyl([0, 2.4, 0], 1, .9, 1.3, STEEL, MT).box([.9, 3, 0], .9, .22, .4, 0xff3a1a, EM); return { geo: { g: g }, bw: 14, bh: 14, fy: .5, n: 8, dirs: 1, noHit: true, hh: 1, res: 1.2, pose: function (q) { return { g: trs(0, 0, 0, q * TAU, q * TAU, 0) }; } }; });
  function tumble(name, bw, fn) { def(name, function () { var g = new Geo(); fn(g); return { geo: { g: g }, bw: bw, bh: bw, fy: .5, n: 10, dirs: 1, noHit: true, hh: 1, res: 1.3, pose: function (q) { return { g: trs(0, 0, 0, q * TAU, .4 + .5 * sin(q * TAU), q * TAU) }; } }; }); }
  tumble('b_card', 16, function (g) { g.box([0, 0, 0], 2.6, 3.7, .16, 0xf6f4ff, { b: .1, e: .25 }).ext([0, 0, 0], [[0, 1.6], [1.3, 0], [0, -1.6], [-1.3, 0]], .5, 0xff2650, EM).box([0, 0, 0], 2.8, 3.9, .08, 0x18e8ff, EM); });
  tumble('b_coin', 13, function (g) { g.cyl([0, -.4, 0], 2.6, 2.6, .8, 0xffc21f, { m: 1, e: .3, n: 18 }).tor([0, 0, 0], 2.4, .4, 0xfff0a0, { m: 1, e: .4, n: 18 }).ext([0, 0, 0], [[0, 1.3], [1, 0], [0, -1.3], [-1, 0]], 1.1, 0xfff6c8, em({ r: [0, 0, PI / 2] })); });
  tumble('b_note', 16, function (g) { g.sph([-1.4, -2, 0], 1.3, 0xff6ae0, em({ s: [1.2, .85, .6], e: .8 })).box([-.2, .6, 0], .22, 2.8, .22, 0xff6ae0, { e: .8 }).ext([-.2, 3.2, 0], [[0, .4], [2.4, -1], [2.2, -2.4], [0, -1.2]], .3, 0xffb0f0, em({ e: .8 })); });
  tumble('b_bottle', 16, function (g) { g.cyl([0, -3, 0], 1.3, 1.3, 3.6, 0x2a9a5a, { e: .35 }).cyl([0, .5, 0], 1.25, .5, 1.3, 0x2a9a5a, { e: .35 }).cyl([0, 1.7, 0], .48, .5, 1.8, 0x3ac07a, { e: .35 }).tor([0, -1.2, 0], 1.32, .5, 0xffe27a, { e: .3 }); });
  L3.mk2 = { spin: spin, tumble: tumble };

  /* ---- Energiefaust (Urek): goldene Geisterfaust und Lavafaust, zeigen nach +X ---- */
  function fistGeo(fire) { // Drachenklaue: gepanzerte Hand mit gespreizten Klingenfingern, Zeigerichtung +X
    var g = new Geo(), j, i, A = fire ? 0x2a100c : OBS, B = fire ? 0x45170e : 0x3a3466, H = fire ? 0xff7a18 : 0xffc21f, T = fire ? 0xffd45a : 0xb45aff, o = { m: .75 };
    g.sph([1.4, .2, 0], 3.1, A, { m: .75, s: [1.15, .8, 1.2] }).ext([1.4, 2.5, 0], [[-3, 0], [0, 1.4], [3.4, .2], [2, -.5], [-2.4, -.5]], 1.5, B, { m: .9 }).sph([1.5, 3, 0], 1, T, em({ s: [1.3, .6, .9] }));
    for (j = 0; j < 4; j++) { var z = -3.3 + j * 2.2, k = j === 1 || j === 2 ? 1.3 : 0, sp = 1.42, x1 = 7 + k, x2 = 10.8 + k;
      g.limb([3.4, .8, z * .85], [x1, 2.4, z * sp], 1.15, .95, A, o).sph([x1, 2.5, z * sp], 1.2, B, { m: .9 }).limb([x1, 2.4, z * sp], [x2, .8, z * sp * 1.04], .92, .66, B, { m: .9 }).box([(x1 + 3.4) / 2, 2.7, z * 1.15], 1.6, .3, .42, H, em({ b: .4, r: [-(z * sp - z * .85) / (x1 - 3.4), .35, 0] })).cone([x2 - .2, .8, z * sp * 1.04], .8, 5.2, H, em({ r: [0, -PI / 2 - .3, 0], n: 6, e: .85 })); }
    g.limb([.6, -.6, 3.2], [4, -.6, 6.4], 1.2, .95, A, o).limb([4, -.6, 6.4], [6.6, -1.2, 6.4], .85, .6, B, o).cone([6.4, -1.2, 6.4], .7, 3.6, H, em({ r: [0, -PI / 2 - .2, 0], n: 6, e: .85 }));
    g.limb([-1.4, 0, 0], [-13, 0, 0], 2.3, 3.6, A, o); for (i = 0; i < 4; i++) g.tor([-2.6 - i * 2.9, 0, 0], 2.7 + i * .34, .42, i % 2 ? B : H, i % 2 ? { m: .9, r: [0, PI / 2, 0], n: 12 } : em({ r: [0, PI / 2, 0], n: 12 }));
    for (j = -1; j < 2; j++) g.ext([-4 - abs(j), 2.2, j * 2.7], [[2, 0], [-6.4, 3.6], [-4.2, .4], [-7, .2], [-4.4, -.8], [0, -.8]], .4, B, { m: .9, r: [j * .22, 0, 0] }).ext([-4 - abs(j), 2.3, j * 2.7], [[1.4, .1], [-6.7, 3.9], [-4.6, 1.2]], .24, H, em({ r: [j * .22, 0, 0], e: .8 }));
    g.box([-6.4, 3.1, 0], 4, .3, .4, T, EM);
    return g;
  }
  [['w_fist', false], ['w_firefist', true]].forEach(function (q) { def(q[0], function () { return { geo: { f: fistGeo(q[1]) }, bw: 44, bh: 30, fy: .5, n: 1, dirs: 1, noHit: true, sc: 1, hh: 0, pose: function () { return { f: trs(0, 0, 0, 0, 0, 0) }; } }; }); });
})();
