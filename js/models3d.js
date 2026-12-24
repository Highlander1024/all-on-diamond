/* All on Diamond: Neon Survivors – models3d.js
 * 3D-Figuren (Runde 16): Apu + Skins, Flughafen-Gegner, BjörN-Bosse, Zufallsbosse, Gegenstände, Flughafen-Deko.
 * Blickrichtung aller Modelle: +X, oben: +Y, rechts: +Z. Maße in Welteinheiten (Apu ≈ 27 hoch).
 */
(function () {
  'use strict';
  var L3 = window.L3; if (!L3) return;
  var K = L3.kit, Geo = K.Geo, trs = K.trs, mm = K.mm, mp = K.mp, rig = K.rig, hum = K.hum, humEnemy = K.humEnemy, dirM = K.dirM, lerp = K.lerp, clamp = K.clamp, def = L3.def;
  var M = Math, PI = M.PI, TAU = PI * 2, sin = M.sin, cos = M.cos, abs = M.abs, min = M.min, max = M.max;
  var CY = 0x18e8ff, MG = 0xff2bd6, YE = 0xffd21f, OR = 0xff7a1f, RD = 0xff2a4a, GN = 0x3dff7a, STEEL = 0x8c98bc, DST = 0x3a4160, INK = 0x14151f;
  var EM = { e: 1 }, MT = { m: .9 };
  function em(o) { var r = { e: 1 }; for (var k in o) r[k] = o[k]; return r; }

  /* ===================================================== APU ===================================================== */
  var SKIN = {
    default: { top: 0x20222f, sleeve: 0x2a2d40, pants: 0x2b3458, boots: 0x15161f, glove: 0x1b1c28, coat: 0x1b1d2a, trim: 0x474d6e, line: CY, line2: MG, scarf: 0xffc81a, hair: 0x35234e, hair2: 0x6a48a0, logo: true },
    pilot: { top: 0x1c2f6a, sleeve: 0x223a80, pants: 0x18224a, boots: 0x101018, glove: 0xf0f2fa, coat: 0x182654, trim: 0x2e4aa0, line: YE, line2: YE, scarf: 0xf4f6ff, hair: 0x2a1c3c, hair2: 0x4a3568, hat: true, logo: true },
    knight: { top: 0x5a668e, sleeve: 0x3c4568, pants: 0x3a4260, boots: 0x5a668e, glove: 0x5a668e, coat: 0x5a1f86, trim: 0x8c98bc, line: CY, line2: MG, scarf: 0x8a2be0, hair: 0x35234e, hair2: 0x6a48a0, helm: true, metal: .85 },
    tattoo: { top: 0xc08458, sleeve: 0xc08458, pants: 0x191b2c, boots: 0x15161f, glove: 0xc08458, coat: 0, trim: 0x8a1f3c, line: CY, line2: MG, scarf: 0, hair: 0x35234e, hair2: 0x6a48a0, tattoo: true }
  };
  var SD = [['R', 1], ['L', -1]], SK0 = 0xe0a882, SKD = 0xb87a58;
  function em2(e) { return { e: e }; }
  // Gesicht: Kiefer, Ohren, Nase, Brauen, Mund, schmale Augen (glühend)
  function face(h, o) {
    var sk = o.skin || SK0, dk = o.dark || SKD, i;
    for (i = -1; i < 2; i += 2) h.sph([0, 1.9, i * 2.02], .55, sk, { s: [.8, 1.15, .5] }).box([1.98, 2.02, i * .88], .24, .2, .52, o.eye, em({ r: [i * -.18, 0, i * -.26] })).box([2.05, 2.46, i * .92], .26, .15, .68, o.brow, { r: [i * -.2, 0, i * -.34], b: .5 }).sph([1.55, 1.35, i * 1.15], .72, sk);
    h.box([2.24, 1.42, 0], .34, .52, .24, sk, { b: .6 }).box([2.02, .62, 0], .16, .1, .62, dk, { b: .5 }).box([1.1, .15, 0], 1.02, .5, 1.0, sk, { b: .55 });
  }
  function hairSpikes(h, c1, c2) { // Stachelfrisur in drei Lagen
    var i, a; h.sph([-.3, 2.85, 0], 2.4, c1, { s: [1.02, .92, 1.03] });
    for (i = 0; i < 11; i++) { a = i / 10 * PI - PI / 2; h.cone([-1.5 + cos(a) * .3, 3.1 + cos(a) * 1.1, sin(a) * 1.9], .72, 3.1, i % 3 ? c1 : c2, { r: [-sin(a) * .9, 1.25 + (i % 2) * .2, sin(a) * .5], n: 6 }); }
    for (i = 0; i < 8; i++) h.cone([-.7 + (i % 3) * .7, 4.2, -1.5 + i * .43], .7, 2.5, i % 2 ? c1 : c2, { r: [0, .75 + (i % 3) * .14, (i - 3.5) * .13], n: 6 });
    for (i = 0; i < 6; i++) h.cone([1.2, 4.15, -1.45 + i * .58], .46, 1.5 + (i % 2) * .5, i % 2 ? c1 : c2, { r: [0, -1.35 - .12 * (i % 3), (i - 2.5) * .12], n: 6 });
    for (i = -1; i < 2; i += 2) h.box([.5, 1.9, i * 1.98], .55, 1.05, .18, c1, { b: .5 });
  }
  function boots(g, C, o) { // Stiefel mit Sohle, Schaft, Riemen + Knieschoner
    SD.forEach(function (q) { var k = q[0], z = q[1];
      g['ft' + k].box([.9, -1.36, 0], 2.05, .24, 1.12, 0x07080e, { b: .4 }).box([2.25, -.9, 0], .75, .5, .92, o.toe || C.trim, { b: .6, m: .5 });
      g['sh' + k].cyl([0, -4.7, 0], 1.18, 1.42, 2.5, C.boots, { m: (C.metal || 0) * .6 }).tor([0, -2.35, 0], 1.32, .24, C.trim).box([.9, -3.6, 0], .5, .22, .75, C.line, em({ b: .4 }));
      g['sh' + k].box([1.15, -.15, 0], .55, 1.05, 1.0, C.trim, { b: .45, m: .55 }).box([1.62, -.1, 0], .16, .55, .22, C.line, EM);
      g['th' + k].tor([0, -3.4, 0], 1.45, .2, 0x0e0f18).box([.1, -3.3, z * 1.4], .8, .75, .42, C.pouch || C.trim, { b: .3 }).box([0, -1.7, z * 1.6], .16, 1.5, .1, C.line2, EM);
    });
  }
  function hands(g, c, kn) { SD.forEach(function (q) { var h = g['ha' + q[0]]; h.box([.55, -.35, 0], .5, .6, .82, c, { b: .5 }).box([.2, -.1, -q[1] * .85], .55, .3, .28, c, { b: .6 }); if (kn) for (var i = -1; i < 2; i++) h.box([1.0, .1, i * .5], .2, .22, .18, kn, { m: .8 }); }); }
  function apu(sk) {
    return function () {
      var C = SKIN[sk], h = hum({ top: C.top, sleeve: C.sleeve, pants: C.pants, boots: C.boots, glove: C.glove, metal: C.metal, arm: C.tattoo ? 1.18 : 1.06, leg: 1.3, dim: { hipY: 12.2, th: 6.3, sh: 6.3, shW: C.tattoo ? 3.75 : 3.5, ua: 4.9, fa: 5 } }), g = h.geo, R = h.R, i, a;
      ['ct1', 'ct2', 'sc1', 'sc2', 'sc3', 'saya', 'blade', 'blade2', 'hilt'].forEach(function (n) { g[n] = new Geo(); });
      // ---- Kopf ----
      if (!C.helm) { face(g.head, { eye: 0x7ff4ff, brow: C.hair, skin: C.tattoo ? 0xc08458 : SK0 }); if (C.hat) { g.head.sph([-.35, 2.6, 0], 2.3, C.hair, { s: [1, .95, 1.03] }); } else hairSpikes(g.head, C.hair, C.hair2);
        g.head.box([.75, -.02, 0], 1.25, .42, 1.5, 0x4a3228, { b: .55 }).box([1.72, .02, 0], .42, .42, .72, 0x4a3228, { b: .5 }).box([2.06, .92, 0], .14, .12, .74, 0x4a3228, { b: .5 }); for (i = -1; i < 2; i += 2) g.head.box([.55, .8, i * 1.75], .5, .75, .22, 0x4a3228, { b: .5 }); } // gepflegter Bart
      if (sk === 'default') g.head.tor([.1, 1.9, 2.15], .5, .17, STEEL, { r: [0, 0, PI / 2], m: 1, n: 10 }).sph([.1, 1.9, 2.3], .3, CY, EM); // Ohr-Funk
      if (C.hat) { // Kapitän: Schirmmütze, Schwinge, Fliegerbrille, Headset
        g.head.cyl([-.25, 4.0, 0], 2.55, 3.35, 1.5, 0x1c2f6a).sph([-.25, 5.35, 0], 3.25, 0x223a80, { s: [1, .22, 1] }).cyl([-.2, 3.55, 0], 2.62, 2.62, .72, 0x0c0d16).tor([-.2, 3.95, 0], 2.62, .16, YE, { m: 1 }).box([2.3, 3.52, 0], 1.25, .14, 1.9, 0x08090f, { m: .8, r: [0, -.18, 0] }).tor([1.1, 3.72, 0], 2.1, .14, YE, { m: 1, arc: 1.7, r: [.85, 0, 0] });
        g.head.sph([2.75, 4.75, 0], .5, YE, em({ s: [.4, 1, 1] })); for (i = -1; i < 2; i += 2) { g.head.ext([2.62, 4.75, i * .3], [[0, -.2], [.1, .3], [i * 0, .36], [-.1, .1]], .1, YE, EM).box([2.6, 4.8, i * 1.05], .1, .2, .7, YE, { m: 1, e: .4, r: [0, 0, i * .25] }); g.head.box([2.12, 2.05, i * .92], .16, .5, .78, 0x0a0f1c, { m: 1, b: .5 }).box([2.26, 2.18, i * .8], .05, .16, .4, CY, EM).cyl([0, 1.2, i * 2.05], .85, .85, .5, 0x0c0d16, { r: [i * PI / 2, 0, 0] }); }
        g.head.box([2.12, 2.3, 0], .1, .1, .3, YE, { m: 1 }).limb([.2, 1, -2.4], [2.1, .2, -1.2], .12, .12, 0x0c0d16).sph([2.2, .2, -1.1], .28, RD, EM);
      }
      if (C.helm) { // Ritter: geschlossener Helm mit Sehschlitz, Kamm und Neon-Federbusch
        g.head.sph([0, 2.2, 0], 2.72, 0x6c78a2, { m: 1 }).lathe([0, -.6, 0], [[0, 0], [1.7, .1], [2.35, 1.2], [2.62, 2.4]], 14, 0x4e5a82, { m: 1 }).box([1.75, 2.05, 0], .95, .34, 1.85, 0x05060c, { b: .4 }).box([2.55, 2.05, 0], .12, .17, 1.35, CY, EM).ext([2.3, .55, 0], [[.4, 1.1], [.95, .2], [.5, -1.2], [-.4, -1.1], [-.4, 1.1]], .5, 0x8c98c0, { m: 1 });
        for (i = 0; i < 4; i++) for (var j = -1; j < 2; j += 2) g.head.box([2.1 - i * .06, .95 - i * .42, j * (.95 + i * .02)], .12, .1, .32, 0x05060c);
        g.head.ext([-.2, 2.4, 0], [[2.4, 1.1], [1.6, 2.5], [0, 3.1], [-1.8, 2.6], [-2.9, 1], [-2.4, .6], [0, 2.2]], .42, YE, { m: 1 });
        for (i = 0; i < 9; i++) g.head.cone([1.1 - i * .42, 5.0 - i * i * .035, 0], .62, 3 + sin(i * 2.1) * .4, i % 3 === 1 ? 0xff7ae6 : MG, { r: [0, .35 + i * .14, sin(i * 5) * .16], e: .45, n: 6 });
        for (j = -1; j < 2; j += 2) g.head.sph([.3, 2.05, j * 2.6], .5, YE, { m: 1 }).cone([-.1, 2.8, j * 2.4], .45, 2.4, 0x8c98c0, { m: 1, r: [j * .5, .7, 0] });
      }
      // ---- Oberkörper ----
      if (C.tattoo) { // Oberkörperfrei: Muskeln, Neon-Tattoos, Gebetskette, Bandagen
        var T1 = MG, T2 = CY;
        for (i = -1; i < 2; i += 2) { g.chest.sph([1.55, 5.5, i * 1.25], 1.42, 0xc08458, { s: [.62, .82, 1] }).sph([-1.5, 5.4, i * 1.5], 1.4, 0xc08458, { s: [.5, 1.2, .9] }).sph([0, 8.1, i * 1.7], 1.3, 0xc08458, { s: [.8, .6, 1.1] }); for (var y = 0; y < 3; y++) g.chest.sph([1.72 - y * .12, 3.6 - y * 1.15, i * .58], .62, 0xc08458, { s: [.5, .82, .95] }); }
        g.chest.box([2.3, 4.7, 0], .05, 2.4, .05, 0x7a4a2c);
        for (i = 0; i < 34; i++) { a = i / 33; var dz = sin(a * TAU * 1.15) * 1.8, dw = .2 + .34 * sin(a * PI); g.chest.box([-2.32 - sin(a * PI) * .14 + abs(dz) * .16, .4 + a * 7.4, dz], .12, dw, dw * 1.05, i % 6 ? T1 : T2, em({ r: [cos(a * TAU * 1.15) * .8, 0, 0] })); if (i % 4 === 2) g.chest.cone([-2.3, .4 + a * 7.4, dz], .17, 1.5, T2, em({ r: [i % 8 === 2 ? 1.3 : -1.3, .1, 0], n: 5 })); } // Drache schlängelt sich über den Rücken
        g.chest.sph([-2.35, 7.9, .9], .6, T1, em({ s: [.35, 1, 1] })).cone([-2.3, 8.2, 1.2], .2, 1.1, T2, em({ r: [.6, .4, 0] })).cone([-2.3, 8.2, .6], .2, 1.1, T2, em({ r: [-.2, .4, 0] }));
        for (i = 0; i < 7; i++) g.chest.box([-2.2, 5.9 - i * .8, (i % 2 ? 1 : -1) * (2 - i * .12)], .1, .1, .5, T2, em({ r: [(i % 2 ? .6 : -.6), 0, 0] }));
        for (i = 0; i < 9; i++) { a = i / 8; g.chest.box([2.42 - abs(a - .5) * .7, 6.6 - sin(a * PI) * 1.2, -1.9 + a * 3.8], .08, .13, .24, a < .5 ? T1 : T2, EM); }
        SD.forEach(function (q, j) { for (var n = 0; n < 22; n++) { var A = n * .52, r0 = 1.42 - n * .013; g['ua' + q[0]].box([cos(A) * r0, .3 - n * .21, sin(A) * r0], .24, .26, .24, n % 3 ? T1 : T2, em({ r: [0, 0, .7] })); } g['ua' + q[0]].tor([0, -4.2, 0], 1.12, .13, T2, EM); if (j) for (n = 0; n < 6; n++) g.faL.tor([0, -.7 - n * .62, 0], 1.1 - n * .05, .3, n % 2 ? 0xe8e4da : 0xcfc9ba, { r: [.12 * (n % 2 ? 1 : -1), 0, 0] }); else for (n = 0; n < 16; n++) { A = n * .6; g.faR.box([cos(A) * (1.16 - n * .012), -.3 - n * .24, sin(A) * (1.16 - n * .012)], .2, .22, .2, n % 2 ? T2 : T1, EM); } });
        for (i = 0; i < 13; i++) { a = i / 13 * TAU; g.chest.sph([.35 + cos(a) * 2.05, 8.1 - (cos(a) + 1) * 1.05, sin(a) * 2.15], .42, i ? 0x5a1420 : 0xffc21f, { m: .5, n: 7 }); }
        g.pel.cyl([0, .2, 0], 2.72, 2.6, 1.9, C.trim, { s: [.86, 1, 1.08] }).tor([0, .6, 0], 2.75, .2, YE, { m: .9, s: [.87, 1, 1.08] }).tor([0, 1.5, 0], 2.7, .2, YE, { m: .9, s: [.87, 1, 1.08] }).sph([2.3, 1, .6], .7, 0xe8e4da).limb([2.4, .8, .7], [2.8, -3.6, 1.5], .3, .22, 0xe8e4da).limb([2.4, .8, .5], [2.7, -2.6, .2], .3, .22, 0xe8e4da);
      } else if (sk === 'pilot') { // Uniform: Zweireiher, Krawatte, Epauletten, Ärmelstreifen, Orden
        g.chest.ext([1.95, 5.8, 0], [[0, 2.4], [.55, -1.4], [.2, -2]], 1.5, 0xf4f6ff).box([2.42, 5.4, 0], .14, 1.9, .3, 0xd0142c, { b: .4 }).box([2.3, 7.4, 0], .3, .36, .4, 0xd0142c);
        for (i = -1; i < 2; i += 2) { g.chest.ext([2.15, 5.6, i * .95], [[.1, 2.4], [.55, .6], [.35, -1.8], [-.2, -1.6]], .75, 0x2e4aa0, { r: [i * -.25, 0, 0] }); for (y = 0; y < 3; y++) g.chest.sph([2.62 - y * .12, 3.3 - y * 1.25, i * .85], .26, YE, { m: 1, e: .3, n: 7 });
          g.chest.box([0, 7.05, i * 3.5], 1.25, .24, 1.6, 0x0c1230, { r: [0, 0, i * .3] }); for (y = 0; y < 3; y++) g.chest.box([0, 7.28 - y * .16, i * (2.9 + y * .55)], 1.2, .1, .17, YE, { m: 1, e: .3, r: [0, 0, i * .3] }); for (y = 0; y < 6; y++) g.chest.limb([-1 + y * .4, 6.6, i * 4.9], [-1 + y * .4, 5.6, i * 5.1], .12, .1, YE, { m: 1, n: 5 }); }
        g.chest.box([2.6, 5.9, -1.75], .1, .3, .7, YE, { m: 1, e: .5 }).box([2.6, 5.1, -1.7], .1, .16, .5, RD, EM).box([2.6, 5.1, -1.2], .1, .16, .22, CY, EM).tor([0, 8.2, 0], 1.95, .55, 0xf4f6ff);
        SD.forEach(function (q) { for (var n = 0; n < 4; n++) g['fa' + q[0]].tor([0, -2.4 - n * .55, 0], 1.02 - n * .02, .15, YE, { m: 1, e: .25 }); });
        g.pel.cyl([0, .5, 0], 2.56, 2.56, 1, 0x0c0d16, { s: [.86, 1, 1.08] }).box([2.2, 1, 0], .28, .5, .7, YE, { m: 1 });
      } else if (sk === 'knight') { // Vollplatte: Brustgrat, Halsberge, gestufte Schulterplatten, Tassetten, Neon-Wappen
        g.chest.ext([1.5, 4.5, 0], [[-.4, 3.4], [1.0, 2.6], [1.5, .4], [1.0, -2.6], [-.4, -3]], 3.6, 0x6c78a2, { m: 1 }).ext([2.72, 5.2, 0], [[0, 1.5], [.1, 0], [0, -1.5]], .1, CY, EM); for (i = 0; i < 4; i++) g.chest.box([2.9, 5.2 + [.85, 0, -.85, 0][i], [0, .75, 0, -.75][i]], .12, .62, .13, i % 2 ? CY : MG, em({ r: [i % 2 ? (i - 2) * -.7 : .7, 0, 0] })); g.chest.box([2.9, 5.2, 0], .14, .32, .32, 0xffffff, em({ r: [PI / 4, 0, 0] }));
        g.chest.lathe([0, 7.2, 0], [[2.6, 0], [2.3, 1], [2.1, 2]], 14, 0x4e5a82, { m: 1 }).tor([0, 9.2, 0], 2.1, .2, YE, { m: 1 }).tor([0, 1.1, 0], 2.3, .26, YE, { m: 1, s: [.84, 1, 1.18] });
        for (i = -1; i < 2; i += 2) { for (y = 0; y < 3; y++) g.chest.sph([0, 7.3 - y * .85, i * (4.1 + y * .5)], 2.05 - y * .16, y % 2 ? 0x4e5a82 : 0x8c98c0, { m: 1, s: [1, .55, 1] }); g.chest.tor([0, 7.15, i * 4.2], 1.95, .16, YE, { m: 1 }).cone([0, 8, i * 4.6], .62, 3, 0x8c98c0, { m: 1, r: [i * .75, 0, 0] }).box([1.95, 6.6, i * 4.5], .1, .5, .35, CY, EM); }
        SD.forEach(function (q) { var k = q[0], z = q[1]; g['fa' + k].lathe([0, -4.6, 0], [[1.35, 0], [1.05, 1.2], [1.3, 3.2], [1.6, 4]], 12, 0x6c78a2, { m: 1 }).box([0, -2.4, z * 1.35], .16, 1.4, .14, CY, EM).cone([-.6, .2, z * .6], .5, 2, 0x8c98c0, { m: 1, r: [z * .6, .7, 0] }); g['th' + k].lathe([0, -5, 0], [[1.35, 0], [1.55, 2], [1.85, 4.4]], 12, 0x4e5a82, { m: 1 }); g['sh' + k].lathe([0, -5.4, 0], [[1.4, 0], [1.2, 1.4], [1.5, 4], [1.7, 5]], 12, 0x6c78a2, { m: 1 }).ext([1.5, .2, 0], [[0, 1.6], [.7, 0], [0, -1.4]], .9, YE, { m: 1 });
          for (var n = 0; n < 2; n++) g.pel.box([.5 - n * .2, -.6 - n * 1.2, z * (2.7 + n * .25)], 1.7, .8, .3, n ? 0x4e5a82 : 0x6c78a2, { m: 1, r: [0, 0, z * .22] }); });
        g.pel.cyl([0, .5, 0], 2.62, 2.62, 1.1, 0x3a2412, { s: [.88, 1, 1.1] }).box([2.35, 1.1, 0], .28, .7, .8, YE, { m: 1 }).box([2.5, 1.1, 0], .2, .3, .3, MG, em({ r: [PI / 4, 0, 0] })).ext([2.3, -.2, 0], [[-.1, .4], [.1, .4], [.3, -4.4], [0, -4.2]], 1.7, 0x5a1f86);
      } else { // Lederjacke: Revers, Reißverschluss, Taschen, Schulterplatten, Riemen
        for (i = -1; i < 2; i += 2) {
          g.chest.ext([2.05, 6, i * 1.05], [[.1, 2.3], [.6, .8], [.35, -1.2], [-.3, -.6]], .95, C.coat, { r: [i * -.3, 0, 0] }).box([2.26, 2.9, i * .72], .15, 2.7, .15, C.line, EM).box([2.15, 4.4, i * 1.75], .22, .55, .62, C.trim, { b: .4 }).box([2.36, 4.72, i * 1.75], .1, .09, .56, STEEL, { m: 1 }).box([1.95, 1.6, i * 1.7], .22, .16, .6, STEEL, { m: 1, r: [0, 0, i * .5] });
          g.chest.box([-.05, 7.05, i * 3.55], 1.62, .42, 1.35, 0x3a3f5c, { m: .7, r: [0, 0, i * .35] }).box([-.05, 6.35, i * 4.2], 1.5, .4, 1.05, 0x2c3150, { m: .7, r: [0, 0, i * .6] }).box([1.45, 7.05, i * 3.7], .14, .16, .95, C.line2, em({ r: [0, 0, i * .35] })); for (y = 0; y < 3; y++) g.chest.cone([-1 + y, 7.35, i * 3.7], .2, .7, STEEL, { m: 1, n: 6, r: [i * .4, 0, 0] });
        }
        g.chest.limb([2.25, 6.8, -1.9], [2.1, .6, 1.9], .3, .3, 0x3a2a1c).limb([-2.3, 6.8, -1.9], [-2.2, .6, 1.9], .3, .3, 0x3a2a1c).box([2.5, 3.8, 0], .2, .42, .42, YE, { m: 1, r: [.5, 0, 0] }); // Schultergurt
        g.chest.tor([0, 8.25, 0], 2.05, .66, C.coat).box([-.4, 9.3, 1.8], 1.3, .7, .24, C.coat, { r: [.25, 0, 0] }).box([-.4, 9.3, -1.8], 1.3, .7, .24, C.coat, { r: [-.25, 0, 0] }).box([-2, 9.3, 0], .24, .75, 1.6, C.coat).tor([0, -.9, 0], 2.25, .42, C.trim, { s: [.84, 1, 1.12] });
        SD.forEach(function (q) { var k = q[0], z = q[1]; g['ua' + k].box([0, -2.2, z * 1.12], .24, 1.9, .16, C.line2, EM).tor([0, -1.4, 0], 1.3, .2, 0x0e0f18).tor([0, -3.6, 0], 1.12, .2, 0x0e0f18); g['fa' + k].box([-.75, -.3, 0], .5, .8, .8, C.trim, { m: .5, b: .5 }).tor([0, -3.4, 0], 1.0, .26, 0x0e0f18).tor([0, -2.9, 0], 1.04, .14, C.line, EM).box([0, -2, z * .95], .55, .75, .3, C.trim, { m: .6 }).box([0, -2, z * 1.28], .3, .4, .05, C.line, EM); });
        g.pel.cyl([0, .55, 0], 2.55, 2.55, 1.05, 0x0e0f18, { s: [.87, 1, 1.09] }).box([2.25, 1.1, 0], .28, .55, .8, YE, { m: .9 }).box([2.45, 1.1, 0], .1, .25, .4, 0x0e0f18).box([.3, -.1, 2.75], .95, .95, .5, C.trim, { b: .3 }).box([.3, .35, 3.1], .8, .3, .24, 0x0e0f18).box([-2.2, .1, 1.1], .5, .8, .8, C.trim, { b: .3 });
      }
      if (C.logo) { g.chest.cyl([-2.3, 4.7, 0], 2.1, 2.1, .34, 0xe8e8f0, { r: [0, PI / 2, 0], n: 20 }).cyl([-2.44, 4.7, 0], 1.82, 1.82, .36, 0xd0142c, { r: [0, PI / 2, 0], e: .4, n: 20 }).ext([-2.9, 4.7, 0], [[0, 1.3], [1.05, .15], [.35, -.2], [0, -1.3], [-.35, -.2], [-1.05, .15]], .1, 0x0a0a10, { r: [PI / 2, 0, 0] }).tor([-2.62, 4.7, 0], 2.12, .14, C.line2, em({ r: [0, PI / 2, 0], n: 22 })); }
      if (sk !== 'knight') boots(g, C, {}); else SD.forEach(function (q) { g['ft' + q[0]].box([.9, -1.36, 0], 2.1, .24, 1.12, 0x07080e, { b: .4 }).cone([2.4, -.8, 0], .9, 1.9, 0xc4cfee, { m: 1, r: [0, -PI / 2, 0] }); });
      hands(g, C.glove, C.tattoo ? 0 : C.metal ? YE : STEEL);
      // ---- Mantelschöße, Schal, Scheide ----
      if (C.coat) [['ct1', 1], ['ct2', -1]].forEach(function (q) { var w = sk === 'knight' ? 1.5 : 1, L = sk === 'knight' ? 1.35 : 1; g[q[0]].ext([0, 0, 0], [[.7, .6], [-1.9, .5], [-2.4, -3.4 * L], [-2.9, -6.8 * L], [-1.9, -6.3 * L], [-1.3, -7.6 * L], [-.4, -6.6 * L], [.9, -3 * L]], .42 * w, C.coat).ext([0, -.05, q[1] * .28 * w], [[-1.95, .2], [-2.35, .2], [-2.8, -3.4 * L], [-3.2, -6.9 * L], [-2.8, -6.8 * L], [-2.4, -3.4 * L]], .16, C.line2, EM).box([-.9, -1.6, q[1] * .3 * w], .5, .12, .12, C.trim).box([-1, -3.6 * L, q[1] * .3 * w], .8, .1, .1, C.trim); });
      if (C.scarf) { g.chest.tor([.1, 8.6, 0], 1.98, .95, C.scarf).tor([.2, 9.3, 0], 1.75, .62, C.scarf, { r: [.1, .12, 0] }); ['sc1', 'sc2', 'sc3'].forEach(function (n, j) { g[n].box([-1.7, 0, 0], 2, .5 - j * .06, 1.1 - j * .15, C.scarf, { b: .8 }).box([-1.7, .1, .5 - j * .1], 2, .5 - j * .06, .12, C.line2, em2(.7)); }); for (i = -2; i < 3; i++) g.sc3.limb([-3.4, 0, i * .3], [-4.8, 0, i * .38], .16, .06, C.scarf, { n: 5 }); }
      g.saya.limb([1, 0, 0], [-15, 0, 0], .56, .44, 0x15161f).cyl([0, 0, 0], .68, .68, .8, YE, { m: 1, r: [0, PI / 2, 0] }).cyl([-14.4, 0, 0], .56, .56, .9, YE, { m: 1, r: [0, PI / 2, 0] }).limb([-1, .5, 0], [-13, .42, 0], .12, .1, C.line, EM); for (i = 0; i < 3; i++) g.saya.tor([-3 - i * .5, 0, 0], .62, .16, C.scarf || C.trim, { r: [0, PI / 2, 0], n: 8 });
      g.hilt.limb([-4.4, 0, 0], [0, 0, 0], .5, .5, 0xe0b81a).cyl([0, 0, 0], 1.3, 1.3, .42, CY, { r: [0, -PI / 2, 0], e: .7 }); for (i = 0; i < 4; i++) g.hilt.tor([-4 + i * 1.05, 0, 0], .5, .15, 0x15161f, { r: [0, PI / 2, 0], n: 8 });
      var B = { geo: g, R: R, bw: 74, bh: 64, fy: .62, sc: .94, hh: 12, blades: {} };
      B.bones = function (s) { return apuBones(B, s); };
      B.pose = function (q) { return apuBones(B, { run: 0, q: q, t: q * 6, aim: 0, yaw: 0 }); };
      return B;
    };
  }
  /* Klingen je Stufe (eigene Modelle; werden an den Handknochen gehängt) */
  function bladeGeo(kind) {
    var g = new Geo(), i;
    if (kind === 'great') { // Rojhat's Rache: gewaltiger Zweihänder
      g.limb([-7, 0, 0], [0, 0, 0], .62, .62, 0x2a0d16).sph([-7.6, 0, 0], 1.15, 0xffc21f, { m: 1 }).box([.6, 0, 0], .8, 5, .9, 0xffc21f, { m: 1 }).sph([.7, 0, 0], 1.5, 0xff2038, EM);
      g.ext([0, 0, 0], [[1, 2], [31, 2.5], [38, 0], [31, -2.5], [1, -2]], .9, 0x3a0a16, { m: .8 }).ext([0, 0, 0], [[2, .7], [31, .8], [35, 0], [31, -.8], [2, -.7]], 1.15, 0xff2a45, EM);
      g.ext([0, 0, 0], [[1, 2.05], [31, 2.6], [38.4, 0], [31, 2]], .5, 0xffd0d6, em()).ext([0, 0, 0], [[1, -2.05], [31, -2.6], [38.4, 0], [31, -2]], .5, 0xffd0d6, em());
      return g;
    }
    if (kind === 'dag') { // Henk's Hass: gezackte Zwillingsdolche
      g.limb([-3.4, 0, 0], [0, 0, 0], .5, .5, 0x2a0d16).sph([-3.9, 0, 0], .7, 0xffc21f, { m: 1, n: 8 }).box([0, 0, 0], .5, 1.9, .55, 0xffc21f, { m: 1 }).cone([.2, 1.8, 0], .4, 1.4, 0xffc21f, { m: 1, r: [0, -.5, 0] }).cone([.2, -1.8, 0], .4, 1.4, 0xffc21f, { m: 1, r: [0, -2.6, 0] }).sph([.1, 0, 0], .62, 0xff2038, EM);
      g.ext([0, 0, 0], [[.4, 1], [8, 1.7], [14, 0], [10, -.6], [7.6, -1.1], [6.4, -.4], [4.2, -1.2], [3.2, -.5], [.4, -1]], .46, 0x5a0a1c, { m: 1 }).ext([0, 0, 0], [[.4, 1.4], [8.2, 2.1], [14.4, 0], [8, 1.4], [.4, .8]], .3, 0xff4a62, EM).ext([0, 0, 0], [[1.4, .2], [9, .5], [1.4, -.2]], .56, 0xff9aa8, EM);
      return g;
    }
    var mo = kind === 'mond', ku = kind === 'kuro', L = mo ? 26 : ku ? 24 : 23, w = mo ? .95 : .82, body = ku ? 0x181422 : 0xdfeaff, edge = ku ? MG : mo ? 0xffe9a0 : 0x5cf0ff, grip = ku ? 0x3a1030 : mo ? 0x24407a : 0xe0b81a;
    g.limb([-5.4, 0, 0], [0, 0, 0], .56, .56, grip); for (i = 0; i < 5; i++) g.tor([-4.9 + i * 1.05, 0, 0], .56, .17, 0x15161f, { r: [.3 * (i % 2 ? 1 : -1), PI / 2, 0], n: 8 });
    g.sph([-5.9, 0, 0], .72, 0xffc21f, { m: 1, n: 8 }).cyl([0, 0, 0], 1.6, 1.6, .4, ku ? 0x2a1c3e : mo ? 0xffd86a : 0x2c3558, { r: [0, -PI / 2, 0], m: 1 }).tor([.2, 0, 0], 1.55, .2, ku ? MG : CY, em({ r: [0, PI / 2, 0] })).cyl([.4, 0, 0], .8, .72, 1, 0xffc21f, { r: [0, -PI / 2, 0], m: 1 });
    if (mo) g.tor([-6.6, 0, 0], .9, .22, 0xffd86a, { m: 1, arc: 4.2, r: [PI / 2, 0, 0], n: 12 }); if (ku) for (i = 0; i < 5; i++) g.ext([-.2 - i * .4, 0, 0], [[0, 0], [-1.6, 1.4 + i * .3], [-3.2, 1.2 + i * .4]], .16, i % 2 ? 0x241a38 : 0x120c1e); // Mondring / Rabenfedern
    var n = 9, up = [], a, b; for (i = 0; i <= n; i++) { a = i / n; up.push([1 + a * L, a * a * 2.7]); }
    for (i = 0; i < n; i++) { a = up[i]; b = up[i + 1]; var last = i === n - 1, w1 = last ? .05 : w;
      g.ext([0, 0, 0], [[a[0], a[1] + w], [b[0], b[1] + (last ? .6 : w)], [b[0], b[1] - w1 * .4], [a[0], a[1] - w * .4]], .42, body, { m: 1, e: ku ? 0 : .3 });
      g.ext([0, 0, 0], [[a[0], a[1] + w * .55], [b[0], b[1] + (last ? .4 : w * .55)], [b[0], b[1] + (last ? .3 : w * .25)], [a[0], a[1] + w * .25]], .5, ku ? 0x5a2a8a : 0x8fa4d8, { m: 1 }); // Hohlkehle
      g.ext([0, 0, 0], [[a[0], a[1] - w * .32], [b[0], b[1] - w1 * .32], [b[0], b[1] - w1 * 1.05], [a[0], a[1] - w * 1.05]], .28, edge, EM); }
    return g;
  }
  /* Apu-Haltung. s: {run 0..1, q Laufphase, t Zeit, yaw Körperdrehung (Welt), aim Klingenwinkel relativ zum Körper, e 0..1 gezogen, ph, up Klingenhöhe, dash, air, ult, great, hx/hy Schal-Trägheit} */
  function apuBones(m, s) {
    var R = m.R, r = s.run || 0, a = s.q * TAU, sn = sin(a), cs = cos(a), br = sin(s.t * 2.2), e = s.e || 0, ba = clamp(s.ba || 0, -2.9, 2.9), p = {}, dash = s.dash || 0;
    // Apu schwebt: kein Laufzyklus. Der Körper liegt im Flug nach vorn, die Beine ziehen gestreckt nach, im Stand hängt ein Knie locker an.
    var fx = (s.vx == null ? 1 : s.vx) * r, fz = (s.vz || 0) * r, w1 = sin(s.t * 2.5), w2 = sin(s.t * 2.5 - .9), w3 = sin(s.t * 1.7 + .6), sw0 = s.sw || 0;
    var L = (3 + w1 * .75) * (1 - dash * .5), lunge = e * (1 - r * .5), chY = R.hipY + R.chY + 4.4 + L, up = s.up || 0;
    p.pel = [lunge * 1.3 + fx * .8, L - e * .5, fz * .6, ba * .22 * e, -.34 * fx - .1 * e - dash * .35, .26 * fz - sw0 * .34 * r + w3 * .035 * (1 - r)];
    p.ch = [ba * .42 * e, -(.03 + .2 * max(0, fx) + .14 * e + dash * .4) + w2 * .03, .1 * fz - sw0 * .1 * r]; p.hd = [-ba * .4 * e, .05 + .5 * fx * (1 - e * .3) + .16 * e + dash * .55 - w2 * .02, -.2 * fz];
    var fR = [lerp(.9 + w2 * .3, -8.4 * fx, r), lerp(L + .5 + w2 * .3, L + 1.1 + w2 * .8, r), 1.25 - fz * 6, lerp(-.62, -1.12, r), 0], fL = [lerp(-1.5 - w2 * .2, -9.6 * fx - 1.4 * abs(fz), r), lerp(L + 3 + w3 * .3, L + 3.4 - w2 * .9, r), -1.2 - fz * 6.4, lerp(-.95, -1.3, r), 0];
    var aR = [4.6, L + 1.5, 2.6, -.35, 0], aL = [-5.2, L + 1.1, -2.4, -1, 0], ae = e * (1 - r * .75);
    if (dash > 0) { fR = fR.map(function (v, i) { return lerp(v, [-6.2, L + 3.4, 1.2, -1.2, 0][i], dash); }); fL = fL.map(function (v, i) { return lerp(v, [-8.4, L + 4.4, -1.2, -1.4, 0][i], dash); }); }
    p.fR = fR.map(function (v, i) { return lerp(v, aR[i], ae); }); p.fL = fL.map(function (v, i) { return lerp(v, aL[i], ae); }); p.kR = [1, .1, .22]; p.kL = [1, .1, -.22];
    // Ruhe: rechte Hand locker am Griff der Scheide; im Flug ziehen beide Arme nach hinten
    var rest = [lerp(3.2, -1.6 - fx * 1.6, r), lerp(chY - 3.2 + w2 * .3, chY - 3.2 + w2 * .5, r), lerp(.6, 5.4 - fz, r)], restL = [lerp(1.2, -1.4 - fx * 2, r), lerp(chY - 3.8 + w3 * .3, chY - 2.8 - w2 * .5, r), lerp(-4.4, -5.6 - fz, r)];
    if (dash > 0) { rest = [-4, chY + .5, 5]; restL = [-3.4, chY - .4, -5]; }
    var reach = 8.4, hp = [cos(ba) * reach + 1 + lunge * 1.2, chY + .6 + up * 7, sin(ba) * reach * .86];
    if (s.great) { hp = [cos(ba) * 6.6 + 1, chY - .4 + up * 9, sin(ba) * 6.6]; }
    p.hR = [0, 1, 2].map(function (i) { return lerp(rest[i], hp[i], e); }); p.eR = [-.5, -.7 + up, 1];
    p.hL = s.great ? [0, 1, 2].map(function (i) { return lerp(restL[i], hp[i] - [cos(ba), .1, sin(ba)][i] * 3.2, max(e, .6)); }) : [0, 1, 2].map(function (i) { return lerp(restL[i], [-1.6 - e, chY + .6, -6.2][i], e); });
    if (s.cast > 0) { p.hL = [0, 1, 2].map(function (i) { return lerp(p.hL[i], [7.5, chY + 3.4, -1.5][i], s.cast); }); }
    if (s.pray > 0) { p.hR = [0, 1, 2].map(function (i) { return lerp(p.hR[i], [2.2, chY + 11.5, .5][i], s.pray); }); p.hL = [0, 1, 2].map(function (i) { return lerp(p.hL[i], [2, chY + 9.5, -.5][i], s.pray); }); p.ch[1] = lerp(p.ch[1], .16, s.pray); p.hd[1] = lerp(p.hd[1], .2, s.pray); }
    var b = rig(R, p);
    // Klinge: Richtung = Klingenwinkel, leicht nach unten geneigt; im Schwung flach
    var bd = [cos(ba), lerp(-.12, 1.6, up), sin(ba)]; if (s.pray > 0) bd = K.add(K.mul(bd, 1 - s.pray), [0, s.pray, 0]);
    b.blade2 = s.dual ? dirM(b.hL, [cos(ba - .5), -.1, sin(ba - .5)], [0, 1, 0]) : null;
    b.blade = e > .02 || s.great ? dirM(b.hR, bd, [-sin(ba) * .8, .6, cos(ba) * .8].map(function (v) { return v * (s.dir || 1); })) : null; // Klinge liegt flach: die breite Seite zeigt zur Kamera
    if (s.great && e < .5) b.blade = dirM(K.add(b.hR, [0, 0, 0]), [-.75, .62, .25], [0, 1, 0]);
    var hipL = mp(b.pel, [.6, .9, -2.9]); b.saya = s.great || s.bare ? null : dirM(hipL, [.92, .3 + br * .02 - .12 * r, -.18], [0, 1, 0]);
    if (e <= .02 && b.saya) b.hilt = dirM(mp(b.saya, [.9, 0, 0]), [-.92, -.3 + .12 * r, .18], [0, 1, 0]);
    // Stoff: Schöße und Schal wehen gegen die Laufrichtung
    var w = r * .85 + dash * .9 + e * .25, fl = sin(s.t * 13 + 1) * (.06 + .12 * r), f2 = sin(s.t * 11 + 2.4) * (.07 + .14 * r);
    b.ct1 = mm(b.pel, trs(-1.5, .9, 1.5, -.12, -.12 - w - fl, .16 + .1 * w)); b.ct2 = mm(b.pel, trs(-1.5, .9, -1.5, .12, -.12 - w - f2, -.16 - .1 * w));
    var sw = s.sw || 0, s0 = mp(b.chest, [-1.6, 8.8, -.6]), a1 = .95 - w * .95; b.sc1 = trs(s0[0], s0[1], s0[2], .25 + sw * .5 + f2, a1 + fl); var s1 = mp(b.sc1, [-3.4, 0, 0]); b.sc2 = trs(s1[0], s1[1], s1[2], .3 + sw * .8 + fl * 2, a1 * .9 + f2 * 1.6); var s2 = mp(b.sc2, [-3.3, 0, 0]); b.sc3 = trs(s2[0], s2[1], s2[2], .25 + sw + f2 * 2.4, a1 * .8 - fl * 2.2);
    return b;
  }
  L3.apuBones = apuBones; L3.mk = { face: face, boots: boots, hands: hands, em: em, SD: SD };
  for (var sk in SKIN) def(sk === 'default' ? 'apu' : 'apu_' + sk, apu(sk));
  ['kat', 'mond', 'kuro', 'great', 'dag'].forEach(function (k) { def('blade_' + k, function () { return { geo: { blade: bladeGeo(k) }, bw: 10, bh: 10, fy: .5, pose: function () { return { blade: trs(0, 0, 0) }; } }; }); });
  L3.bladeGeo = bladeGeo;

  /* ===================================================== FLUGHAFEN-GEGNER ===================================================== */
  function rotors(g, r, y, d) { [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { g.body.limb([0, y - .4, 0], [q[0] * d, y + .3, q[1] * d], .5, .42, DST, MT).cyl([q[0] * d, y + .2, q[1] * d], .55, .45, .8, STEEL, MT); }); for (var i = 0; i < 4; i++) { g['ro' + i] = new Geo(); g['ro' + i].box([0, 0, 0], r, .07, .26, 0x9fc4ea, { e: .2 }); } }
  function hover(col, prong) { return function () {
    var g = { body: new Geo() }; g.body.sph([0, 0, 0], 3, DST, { m: .8, s: [1.2, .8, 1.1] }).sph([-.4, .9, 0], 2.3, 0x5a658c, { m: .8, s: [1.15, .75, 1] }).sph([2.5, -.1, 0], 1.55, 0x0a0b14).sph([3.1, -.1, 0], 1.15, col, EM).box([-3, .8, 0], .7, .35, 1.5, col, EM);
    rotors(g, 2.7, 1.2, 4.3); if (prong) g.body.limb([1.4, -1.6, 1.1], [4.6, -2.8, 1.1], .35, .2, STEEL, MT).limb([1.4, -1.6, -1.1], [4.6, -2.8, -1.1], .35, .2, STEEL, MT).sph([4.8, -2.8, 0], .85, col, em({ s: [.6, .6, 1.8] })); else g.body.limb([.6, -1.8, 0], [3, -2.4, 0], .5, .4, STEEL, MT);
    return { geo: g, bw: 26, bh: 30, fy: .82, n: 4, sc: .95, hh: 4, pose: function (q, hit) { var b = {}, y = 9 + sin(q * TAU) * .5; b.body = trs(0, y, 0, hit ? .4 : 0, hit ? .7 : -.16, hit ? .5 : sin(q * TAU) * .06); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c, i) { b['ro' + i] = mm(b.body, trs(c[0] * 4.3, 2.2, c[1] * 4.3, q * TAU * .75 * (i % 2 ? 1 : -1) + i)); }); return b; } };
  }; }
  def('drone', hover(CY)); def('tdrone', hover(MG, true));
  def('r_gun', function () { var m = hover(0xff4ab8)(); m.geo.body.box([1.6, -2.4, 0], 2.4, .9, .9, 0x2a2f48, MT).cyl([3.6, -2.4, 0], .75, .6, 4, STEEL, { m: 1, r: [0, -PI / 2, 0] }).sph([7.8, -2.4, 0], .7, MG, EM); m.bw = 30; m.sc = 1.05; return m; });

  def('junkie', function () { return humEnemy({ sc: .78, skin: 0x86c890, top: 0x2f6a4c, sleeve: 0x2f6a4c, fore: 0x86c890, pants: 0x34405e, boots: 0x20202c, dim: { hipY: 10.6, th: 5.5, sh: 5.6, shW: 3.2 },
    fn: function (g) { g.head.sph([-.45, 2.6, 0], 2.6, 0x24513c, { s: [1, 1, 1.02] }).box([1.95, 2.05, .8], .3, .4, .55, 0xff3a5a, EM).box([1.95, 2.05, -.8], .3, .4, .55, 0xff3a5a, EM).box([1.75, .35, 0], .4, .35, .8, 0x1a0a10); g.chest.tor([-.2, 8, 0], 2.1, .9, 0x24513c).box([2.2, 4, 0], .2, 1, 1.3, 0x9affb0, { e: .5, r: [0, 0, .3] });
      ['R', 'L'].forEach(function (k) { for (var i = -1; i < 2; i++) g['ha' + k].cone([0, -.6, i * .65], .42, 2.6, GN, em({ r: [0, PI, 0] })); g['ha' + k].cyl([0, -1.4, 0], .5, .5, 1.6, 0x9affb0, { e: .6 }); }); } }, { arms: 'zombie', st: 2.8, lean: .42, loll: .18, crouch: 1.1, lift: 1.6 }); });

  def('cyborg', function () { return humEnemy({ sc: .86, skin: 0x7884ac, top: 0x4e5880, sleeve: 0x7884ac, pants: 0x343c5c, shin: 0x7884ac, boots: 0x2a3048, glove: 0x343c5c, metal: .85, arm: 1.3, leg: 1.45, fat: 1.08, dim: { shW: 3.9 },
    fn: function (g) { g.head.box([.1, 2.4, 0], 1.95, 2.05, 1.85, 0x7884ac, { m: .9, b: .4 }).box([1.75, 2.6, 0], .4, .5, 1.6, OR, EM).box([-.2, 4.4, 0], 1.5, .3, .4, OR, { e: .6 }); g.chest.sph([2.05, 5, 0], 1.05, OR, em({ s: [.6, 1, 1] })).box([-2.4, 4.6, 0], .9, 2.2, 1.9, DST, MT);
      ['R', 'L'].forEach(function (k, j) { g.chest.box([0, 6.8, (j ? -1 : 1) * 4.1], 1.7, 1.1, 1.5, 0x5e698f, { m: .9, b: .5 }); }); g.haR.ext([0, 0, 0], [[-.5, .2], [.6, .2], [1.5, -4.5], [.2, -8.2], [-.7, -4]], .5, 0xffb070, EM).box([0, 0, 0], 1.1, .9, 1, DST, MT); } }, { arms: 'march', st: 3.4, lean: .2 }); });

  def('android', function () { return humEnemy({ sc: .84, skin: 0xffd8dc, top: 0x283a78, sleeve: 0xf4f0ff, fore: 0xffd8dc, pants: 0x283a78, shin: 0x20203a, boots: MG, arm: .82, leg: 1.02, fat: .84, dim: { shW: 2.8 },
    fn: function (g) { g.head.sph([-.35, 2.9, 0], 2.35, 0xff6ab8).sph([-2.1, 3.6, 0], 1.2, 0xff6ab8).cyl([.2, 4.6, .3], 1.4, 1.2, .9, 0x283a78).box([1.95, 1.95, .75], .22, .36, .42, MG, EM).box([1.95, 1.95, -.75], .22, .36, .42, MG, EM); g.pel.cyl([0, -4.2, 0], 3.6, 2.3, 4.6, 0x283a78); g.pel.tor([0, -4, 0], 3.5, .22, MG, EM); g.chest.tor([.2, 8.4, 0], 1.7, .7, MG, { e: .6 }); g.haL.box([0, -1.6, 0], 1.6, .25, 2.2, STEEL, MT).sph([0, -1.1, 0], .9, MG, EM); } }, { arms: 'claw', st: 2.4, lean: .05, crouch: .2, sway: .1 }); });

  def('ghost', function () { return humEnemy({ sc: .9, bh: 38, skin: 0xbff0ff, top: 0x8fd6f4, sleeve: 0x8fd6f4, pants: 0x6abfe8, glove: 0xd8f8ff, fat: .95, dim: { hipY: 13 },
    fn: function (g) { ['thR', 'thL', 'shR', 'shL', 'ftR', 'ftL'].forEach(function (k) { g[k] = new Geo(); }); g.pel = new Geo(); g.pel.lathe([0, 0, 0], [[0, -9], [.5, -8], [1.2, -5], [2.4, -1.6], [2.2, 1.4], [0, 2]], 12, 0x8fe8ff, { e: .55 }); g.head.cyl([-.1, 4, 0], 2.6, 3.1, 1.5, 0x24489a).cyl([-.1, 3.7, 0], 2.55, 2.55, .5, 0x10162c).box([2, 3.6, 0], 1.3, .15, 1.9, 0x10162c).sph([2.7, 4.8, 0], .65, YE, em({ s: [.4, 1, 1.4] })).box([1.95, 1.9, .8], .3, .5, .5, 0xffffff, EM).box([1.95, 1.9, -.8], .3, .5, .5, 0xffffff, EM);
      g.chest.box([2.2, 4, 0], .2, 2.4, .5, 0x24489a); for (var i = -1; i < 2; i += 2) g.chest.ext([-1.4, 6, i * 1.6], [[0, .6], [-2.4, 3], [-6.4, 2.8], [-4.6, 1], [-3, .2], [-1, -1]], .3, 0xd8f8ff, { e: .7, r: [i * 1.05, .1, 0] }); },
    pp: function (p, q) { p.pel[1] = 1.4 + sin(q * TAU) * .9; } }, { arms: 'zombie', st: .1, lift: 0, lean: .4 }); });

  function officer(g, col, hatCol) { g.head.cyl([-.1, 3.9, 0], 2.6, 3.3, 1.6, hatCol || col).cyl([-.1, 3.5, 0], 2.5, 2.5, .7, 0x0c0d16).box([2.1, 3.5, 0], 1.3, .17, 1.9, 0x0c0d16).sph([2.8, 4.6, 0], .75, YE, em({ s: [.4, 1, 1.2] })); }
  def('brute', function () { return humEnemy({ sc: 1.12, bw: 46, bh: 46, skin: 0xd59a74, top: 0x24356e, sleeve: 0x24356e, pants: 0x1b2448, boots: 0x101018, glove: 0x101018, arm: 1.7, leg: 1.75, fat: 1.38, dim: { shW: 5, hipW: 2.1, ua: 5.2, fa: 5.2 },
    fn: function (g) { officer(g, 0x24356e); g.head.box([1.95, 2.2, 0], .32, .42, 1.7, RD, EM).box([1.4, .2, 0], .9, .7, 1.3, 0x4a2a1c); g.chest.box([3.1, 5.6, 1.5], .25, .8, .7, YE, { m: 1, e: .3 }); for (var i = 0; i < 4; i++) g.chest.sph([3.2 - i * .12, 6 - i * 1.6, 0], .35, YE, { m: 1 }); ['R', 'L'].forEach(function (k, j) { g.chest.box([0, 7.4, (j ? -1 : 1) * 5], 2, .5, 1.7, YE, { m: 1, e: .25 }); }); g.pel.cyl([0, .4, 0], 3.7, 3.7, 1.3, 0x0c0d16, { s: [.86, 1, 1.05] });
      g.haR.limb([0, 1, 0], [0, -9, 0], .7, .62, 0x15161f).cyl([0, -9.4, 0], .8, .8, 3, OR, EM); } }, { arms: 'brute', st: 3.4, lean: .16, crouch: .9, sway: .12 }); });

  def('mech', function () { return humEnemy({ sc: .98, bw: 44, bh: 42, noHead: true, noTorso: true, top: 0x5b489c, sleeve: 0x5b489c, fore: DST, pants: DST, shin: 0x5b489c, boots: DST, glove: DST, metal: .85, arm: 1.7, leg: 1.8, dim: { hipY: 10.5, th: 5.4, sh: 5.4, shW: 5.8, hipW: 2.8, shY: 6, ft: 1.2 },
    fn: function (g) { g.chest.box([0, 4.6, 0], 4, 4.4, 5, 0x5b489c, { m: .85, b: .35 }).box([-.6, 9.2, 0], 2.8, 1.3, 3.4, DST, MT).box([3.6, 6, 0], .7, 1.2, 3.4, MG, EM).box([3.8, 2.4, 0], .4, .5, 2, YE, EM).limb([-2.6, 9, 2.6], [-3.4, 13, 2.8], .3, .2, STEEL, MT); g.chest.sph([0, 6.4, 6], 2.6, 0x7a64c4, { m: .9 }).sph([0, 6.4, -6], 2.6, 0x7a64c4, { m: .9 }); ['R', 'L'].forEach(function (k) { g['ha' + k].cyl([0, -4.6, 0], 1.5, 1.9, 5.4, STEEL, { m: 1 }).cyl([0, -5, 0], 1.05, 1.05, .8, MG, EM); }); },
    pp: function (p, q, hit) { if (!hit) { p.hR = [7.4, 15.6, 6]; p.hL = [7.4, 15.6, -6]; } } }, { arms: 'march', st: 3, lean: .05, lift: 2.2, wide: 1.1, sway: .09 }); });

  def('koloss', function () { return humEnemy({ sc: 1.12, bw: 56, bh: 50, noHead: true, noTorso: true, top: 0xb4581c, sleeve: 0x4a5272, fore: 0x4a5272, pants: 0x3a4160, shin: 0x4a5272, boots: 0x2a3048, glove: 0xb4581c, metal: .6, arm: 1.8, leg: 1.9, dim: { hipY: 8.5, th: 4.6, sh: 4.6, shW: 8, hipW: 4, shY: 5, ua: 5, fa: 5, ft: 1.2 },
    fn: function (g) { var i; g.chest.box([0, 5, 0], 5.4, 5.4, 7.6, 0xb4581c, { m: .5, b: .14 }); for (i = -3; i <= 3; i++) g.chest.box([0, 5, i * 2.05], 5.62, 4.6, .42, 0x8a3e10, { m: .5 }); g.chest.box([5.2, 7.4, 3.4], .6, 1.5, 2, 0x0a0b14).box([5.6, 7.4, 3.4], .4, 1, 1.5, CY, EM).box([5.5, 1.6, 0], .4, .55, 6.6, YE, { e: .7 }); for (i = 0; i < 4; i++) g.chest.sph([(i & 1 ? 1 : -1) * 4.6, 10.5, (i & 2 ? 1 : -1) * 6.6], .75, OR, EM); g.haR.box([0, -1, 0], 1.9, 1.7, 1.9, 0xb4581c, MT); g.haL.box([0, -1, 0], 1.9, 1.7, 1.9, 0xb4581c, MT); } }, { arms: 'brute', st: 2.4, lean: .04, crouch: .6, sway: .13, wide: 1 }); });

  def('hmech', function () { return humEnemy({ sc: 1.36, bw: 62, bh: 58, noHead: true, noTorso: true, top: 0x3c4c86, sleeve: 0x3c4c86, fore: 0x5a6ca8, pants: 0x2c3558, shin: 0x5a6ca8, boots: 0x2c3558, glove: 0x2c3558, metal: .9, arm: 2, leg: 2, dim: { hipY: 11, th: 5.8, sh: 5.6, shW: 6.6, hipW: 3, shY: 6.4, ua: 5.4, fa: 5.6, ft: 1.4 },
    fn: function (g) { g.chest.box([0, 5, 0], 4.4, 4.8, 5.8, 0x3c4c86, { m: .9, b: .35 }).box([4, 4.6, 0], .7, 1.6, 1.6, MG, EM).box([.6, 10.8, 0], 2, 1.7, 2.1, 0x5a6ca8, { m: .9, b: .4 }).box([2.5, 10.9, 0], .4, .5, 1.7, RD, EM); ['R', 'L'].forEach(function (k, j) { var s = j ? -1 : 1; g.chest.box([-.2, 8.6, s * 7], 3, 2.2, 2.6, 0x5a6ca8, { m: .9, b: .4 }).box([1.4, 11.6, s * 6.4], 2.6, 1.2, 1.4, DST, MT); for (var i = 0; i < 3; i++) g.chest.cyl([4, 11.6, s * 6.4 - 1 + i], .42, .42, .5, OR, em({ r: [0, -PI / 2, 0] })); g['ha' + k].box([0, -.6, 0], 2.2, 2.1, 2, 0x5a6ca8, { m: .9 }).box([0, -2.4, 0], 1.7, .4, 1.5, CY, EM); }); g.chest.box([-4.6, 5.6, 0], 1.6, 3.4, 3.6, DST, MT).cyl([-6, 7.6, 2], 1, 1.2, 2.4, OR, { e: .5 }).cyl([-6, 7.6, -2], 1, 1.2, 2.4, OR, { e: .5 }); } }, { arms: 'brute', st: 3, lean: .08, crouch: .9, sway: .1 }); });

  def('r_snip', function () { return humEnemy({ sc: .88, bw: 46, bh: 36, skin: 0x2c2440, top: 0x3a2c58, sleeve: 0x3a2c58, pants: 0x261e3c, boots: 0x14101e, glove: 0x14101e, dim: {},
    fn: function (g) { g.head.sph([-.4, 2.4, 0], 2.7, 0x3a2c58).cone([-1.6, 3.4, 0], 1.6, 3.4, 0x3a2c58, { r: [0, 1.7, 0] }).box([2, 2.1, 0], .4, .36, 1.3, RD, EM); g.chest.ext([-2, 7.6, 0], [[0, 0], [-1, -12], [-5, -11], [-3, -4]], 5, 0x2a1f44, { ao: .9 }); g.haR.limb([0, 0, 0], [0, 0, 0], .1, .1, INK); g.gun = new Geo(); g.gun.limb([-3, 0, 0], [15, 0, 0], .55, .42, 0x2a2f48, MT).box([-3.6, -.6, 0], 2, .9, .5, 0x6a3a1c).box([2, 1.2, 0], 1.7, .5, .5, STEEL, MT).sph([3.8, 1.2, 0], .5, RD, EM).cyl([14.4, 0, 0], .75, .75, 1.6, RD, em({ r: [0, -PI / 2, 0] })).box([4, -.9, 0], .5, 1, .4, 0x2a2f48); },
    post: function (b) { b.gun = dirM(b.hR, K.sub(b.hL, b.hR), [0, 1, 0]); } }, { arms: 'gun', st: 2.4, lean: .2, crouch: 1.6 }); });

  /* ---- Sonderformen ---- */
  function quadLegs(b, body, pts, l1, l2, q, st, lift, phs) { pts.forEach(function (p, i) { var h = mp(body, p.h), f = K.step(q + phs[i], st, lift, 0), L = K.ik(h, [p.f[0] + f[0], .5 + f[1], p.f[1]], l1, l2, p.k); b['l' + i] = L[0]; b['m' + i] = L[1]; }); }
  def('dog', function () {
    var g = { body: new Geo(), head: new Geo(), tail: new Geo() }, i;
    g.body.limb([-3.6, 0, 0], [3.4, .3, 0], 1.7, 2.1, 0x5a658c, MT).cyl([-1, 0, 0], 2.12, 2.12, 1.5, YE, { r: [0, -PI / 2, 0], e: .4 }).box([-.4, 1.8, 0], 3, .35, .5, OR, EM);
    g.head.box([1.2, 1, 0], 1.9, 1.35, 1.35, 0x6d7aa4, { m: .8, b: .4 }).box([3.5, .5, 0], 1.4, .75, .95, DST, MT).box([2.6, 1.6, 0], .5, .35, 1.25, OR, EM).cone([.2, 2.1, .8], .6, 2.2, DST, MT).cone([.2, 2.1, -.8], .6, 2.2, DST, MT); for (i = 0; i < 4; i++) g.head.cone([3.4 + (i & 1) * .9, -.1, (i & 2 ? .6 : -.6)], .25, .9, 0xffffff, { r: [0, PI, 0], e: .4 });
    g.tail.limb([0, 0, 0], [-3.6, 2.4, 0], .5, .22, DST, MT).sph([-3.8, 2.5, 0], .5, OR, EM);
    for (i = 0; i < 4; i++) { g['l' + i] = new Geo(); g['m' + i] = new Geo(); g['l' + i].limb([0, 0, 0], [0, -2.7, 0], 1, .62, 0x5a658c, MT); g['m' + i].limb([0, 0, 0], [0, -2.6, 0], .6, .42, STEEL, MT).box([.3, -2.7, 0], .75, .35, .5, INK); }
    return { geo: g, bw: 32, bh: 26, fy: .68, n: 6, sc: 1, hh: 6, pose: function (q, hit) { var b = {}, a = q * TAU; b.body = trs(0, 5 + abs(sin(a)) * 1.2, 0, 0, hit ? .5 : sin(a) * .16, hit ? .6 : 0); b.head = mm(b.body, trs(4, 1.4, 0, 0, hit ? .8 : -.1 - sin(a) * .2)); b.tail = mm(b.body, trs(-3.8, .8, 0, sin(a * 2) * .4)); quadLegs(b, b.body, [{ h: [2.8, -.6, 1.5], f: [3, 1.7], k: [1, 0, 0] }, { h: [2.8, -.6, -1.5], f: [3, -1.7], k: [1, 0, 0] }, { h: [-3, -.4, 1.5], f: [-3, 1.7], k: [-1, 0, 0] }, { h: [-3, -.4, -1.5], f: [-3, -1.7], k: [-1, 0, 0] }], 2.7, 2.7, q, 3.4, 2, [0, .12, .5, .62]); return b; } };
  });
  def('spider', function () {
    var g = { body: new Geo() }, i, z; g.body.sph([0, 0, 0], 3.3, 0x46506e, { m: .8, s: [1.1, .8, 1] }).tor([0, .3, 0], 3.35, .45, YE, { e: .4 }).box([3, .4, 0], .6, .6, 1.8, GN, EM).sph([-.6, 2, 0], 1.6, DST, MT).limb([-.6, 3, 0], [-.6, 5.4, 0], .25, .2, STEEL, MT).sph([-.6, 5.6, 0], .5, RD, EM);
    for (i = 0; i < 6; i++) { g['l' + i] = new Geo(); g['m' + i] = new Geo(); g['l' + i].limb([0, 0, 0], [0, -4.4, 0], .72, .55, STEEL, MT); g['m' + i].limb([0, 0, 0], [0, -5.4, 0], .6, .2, DST, MT).sph([0, 0, 0], .72, GN, { e: .7 }); }
    var P = []; for (i = 0; i < 6; i++) { z = i % 2 ? -1 : 1; var a = [.75, 0, -.75][i >> 1]; P.push({ h: [a * 2.6, 0, z * 2], f: [a * 6.4, z * (6.6 - abs(a))], k: [a * .4, 1, z * .6] }); }
    return { geo: g, bw: 32, bh: 30, fy: .62, n: 6, sc: .92, hh: 6, pose: function (q, hit) { var b = {}; b.body = trs(0, 5.2 + sin(q * TAU * 2) * .3, 0, 0, hit ? .5 : 0, hit ? .4 : 0); quadLegs(b, b.body, P, 4.4, 5.4, q, 1.7, 1.8, [0, .5, .5, 0, 0, .5]); return b; } };
  });
  function luggage(col, dk, teeth) { return function () {
    var g = { body: new Geo(), lid: new Geo() }, i;
    g.body.box([0, 0, 0], 3.6, 2.6, 4.6, col, { b: .3 }).box([0, .2, 0], 3.8, .5, 4.8, dk, MT); for (i = -1; i < 2; i += 2) g.body.sph([1.6, -2.8, i * 3.2], .95, INK).sph([-1.8, -2.8, i * 3.2], .95, INK);
    g.lid.box([2.9, 2, 0], 3.6, 2, 4.6, col, { b: .35 }).tor([1.6, 4.1, 0], 1.7, .42, STEEL, { r: [0, -PI / 2, 0], m: 1 }).box([6.4, 2.4, 1.7], .35, .75, .9, YE, EM).box([6.4, 2.4, -1.7], .35, .75, .9, YE, EM).box([2.9, 2, 0], 3.75, .42, 4.75, dk, MT);
    if (teeth) for (i = -3; i <= 3; i++) { g.lid.cone([6, .2, i * 1.2], .55, 1.7, 0xffffff, { r: [0, PI, 0], e: .35 }); g.body.cone([3, 2.4, i * 1.2 + .5], .5, 1.5, 0xffffff, { e: .35 }); }
    g.body.box([.2, 2.5, 0], 3, .3, 4, 0x4a0a2c, { e: .4 });
    return { geo: g, bw: 32, bh: 34, fy: .7, n: 6, sc: .92, hh: 7, pose: function (q, hit) { var b = {}, s = sin(q * PI), hop = teeth ? s * 3.4 : 0, op = teeth ? .2 + .75 * s : .05; if (hit) { hop = 2; op = 1.1; } b.body = trs(0, 3.9 + hop, 0, 0, hit ? .4 : -.12 * cos(q * TAU), 0); b.lid = mm(b.body, trs(-3, 2.5, 0, 0, op)); return b; } };
  }; }
  def('bag', luggage(0x2f5cc0, 0x18306e, true));
  def('snake', function () { var m = luggage(0x2a9ec0, 0x145468, true)(); m.sc = .95; m.geo.lid.cone([1, 4, 2.4], .7, 3, CY, em({ r: [.4, .4, 0] })).cone([1, 4, -2.4], .7, 3, CY, em({ r: [-.4, .4, 0] })); var p0 = m.pose; m.pose = function (q, hit) { var b = {}, op = hit ? 1 : .35 + .3 * sin(q * TAU); b.body = trs(0, 3.8, 0, sin(q * TAU) * .12, hit ? .4 : 0, 0); b.lid = mm(b.body, trs(-3, 2.5, 0, 0, op)); return b; }; return m; });
  def('snakeS', function () { var m = luggage(0x35527c, 0x1c2c4a, false)(); m.sc = .84; m.geo.lid.v = m.geo.lid.v; m.pose = function (q, hit) { var b = {}; b.body = trs(0, 3.8, 0, sin(q * TAU) * .18, hit ? .3 : 0, sin(q * TAU) * .06); b.lid = mm(b.body, trs(-3, 2.5, 0, 0, 0)); return b; }; return m; });
  def('bomb', function () { return humEnemy({ sc: .74, bh: 36, noHead: true, noTorso: true, top: 0xd8287e, sleeve: 0x8a1a58, pants: 0x8a1a58, boots: INK, glove: 0xffffff, arm: .9, leg: 1.05, dim: { hipY: 7.4, th: 3.6, sh: 3.6, shW: 4.2, hipW: 1.8, shY: 3.6, ua: 3.6, fa: 3.6 },
    fn: function (g) { g.chest.box([0, 3.6, 0], 3.2, 4.4, 3.9, 0xe83a90, { b: .16 }).box([3.1, 3.4, 0], .25, 1.6, 2.6, 0xffffff).box([3.35, 4, 1], .2, .55, .5, INK).box([3.35, 4, -1], .2, .55, .5, INK).box([3.35, 2.7, 0], .2, .28, 1.2, RD).tor([1.4, 8.2, 0], 1.5, .28, YE, { r: [0, -PI / 2, 0] }).tor([-1.4, 8.2, 0], 1.5, .28, YE, { r: [0, -PI / 2, 0] }).cyl([0, 7, 0], 1.2, 1.2, 3.6, 0x3a7a4a).cyl([0, 10.4, 0], .5, .55, 2, 0xc8a060).sph([0, 13, 0], 1, 0xffe27a, EM); } }, { arms: 'march', st: 2.6, lean: .1, lift: 1.8, crouch: .3 }); });
  def('turret', function () { var g = { base: new Geo(), top: new Geo() }, i; for (i = 0; i < 3; i++) { var a = i / 3 * TAU + .5; g.base.limb([0, 7, 0], [cos(a) * 5.2, .5, sin(a) * 5.2], .8, .55, DST, MT).box([cos(a) * 5.2, .4, sin(a) * 5.2], 1.1, .4, 1.1, STEEL, MT); } g.base.cyl([0, 6, 0], 1.2, 1, 5, STEEL, MT); g.top.box([-.6, 0, 0], 2.2, 1.6, 2, 0x4a4470, MT).lathe([1.4, .2, 0], [[0, 0], [1.8, .6], [4, 2.6], [3.7, 2.7], [1.5, 1.1], [0, .7]], 14, 0x9aa6cc, { r: [0, -PI / 2, 0], m: .7, flat: 1 }).limb([1.4, .2, 0], [5.4, .2, 0], .35, .3, STEEL, MT).sph([5.8, .2, 0], 1, MG, EM).box([-2.6, .4, 0], .3, .9, 1.4, MG, EM); return { geo: g, bw: 30, bh: 36, fy: .74, n: 1, sc: .92, hh: 8, pose: function (q, hit) { return { base: trs(0, 0, 0), top: trs(0, 12.4, 0, 0, hit ? .5 : -.08, 0) }; } }; });

  /* ===================================================== BOSSE: BjörN ===================================================== */
  var BJ = [
    { arm: 0xd4601c, dk: 0x6a2a10, hi: 0xff9a4a, helm: 0x707a96, beard: 0xf0b040, vis: CY, core: YE, fat: 1.7, wep: 'axe' },
    { arm: 0xa01e90, dk: 0x46093f, hi: MG, helm: 0x3c2c54, beard: 0xff8af0, vis: CY, core: CY, fat: 1.5, wep: 'blades' },
    { arm: 0x2f9c30, dk: 0x145014, hi: 0x8dff5a, helm: 0x36483e, beard: 0xc6ff7a, vis: MG, core: 0xd6ff3a, fat: 1.25, wep: 'jet' },
    { arm: 0xb41c26, dk: 0x560a10, hi: 0xff5a5a, helm: 0x4a4a5a, beard: 0xe4e4ee, vis: YE, core: MG, fat: 2, wep: 'hammer', horn4: true },
    { arm: 0x1c4a86, dk: 0x0c2040, hi: CY, helm: 0x3a4a70, beard: 0xd8ecff, vis: GN, core: CY, fat: 1.9, wep: 'radar', cape: 0x101a34 },
    { arm: 0xa01430, dk: 0x3a0614, hi: RD, helm: 0x50203a, beard: 0xffd0d8, vis: RD, core: RD, fat: 1.9, wep: 'radar', cape: 0x2c0410 }
  ];
  function horn(g, x, y, z, s, c, l) { var p0 = [x, y, z], p1 = [x - .2, y + 1.2 * l, z + s * 2.1 * l], p2 = [x + .2, y + 3.2 * l, z + s * 2.7 * l], p3 = [x + 1, y + 5 * l, z + s * 2.2 * l]; g.limb(p0, p1, 1, .85, c).limb(p1, p2, .85, .55, c).limb(p2, p3, .55, .12, c); }
  function bossPose(R, s) { // s: {q, move 0..1, wind 0..1 (Ausholen), slam 0..1, t, hit}
    var p = K.walkPose(R, s.q, { arms: 'brute', st: 3.6 * (s.move == null ? 1 : s.move), lean: .04, crouch: 1, sway: .11, lift: 2.2 * (s.move == null ? 1 : s.move) }), y = R.hipY + R.chY + R.shY, w = s.wind || 0, sl = s.slam || 0, i;
    if (w) { var A = [-1.4, y + 9.4, 2.6], B = [-1.6, y + 9, -2.2]; for (i = 0; i < 3; i++) { p.hR[i] = lerp(p.hR[i], A[i], w); p.hL[i] = lerp(p.hL[i], B[i], w); } p.ch[1] = lerp(p.ch[1], .34, w); p.hd[1] = lerp(p.hd[1], .1, w); p.eR = [-.4, .2, 1]; p.eL = [-.4, .2, -1]; }
    if (sl) { A = [9.4, y - 7, 1.8]; B = [9, y - 6.6, -1.8]; for (i = 0; i < 3; i++) { p.hR[i] = lerp(p.hR[i], A[i], sl); p.hL[i] = lerp(p.hL[i], B[i], sl); } p.ch[1] = lerp(p.ch[1], -.75, sl); p.pel[1] -= 2 * sl; p.hd[1] = lerp(p.hd[1], .5, sl); p.fR = [5 * sl + p.fR[0] * (1 - sl), 0, R.hipW * 1.3, 0]; p.fL = [-4.4 * sl + p.fL[0] * (1 - sl), 0, -R.hipW * 1.3, 0]; }
    p.hd[0] += sin((s.t || 0) * 1.7) * .1; return p;
  }
  function boss(o) { var h = hum(o), R = h.R; if (o.fn) o.fn(h.geo, R); var m = { geo: h.geo, R: R, bw: 84, bh: 78, fy: .7, sc: o.sc || 1.4, hh: 14, boss: true, noHit: true }; m.bones = function (s) { var b = rig(R, bossPose(R, s)); if (o.post) o.post(b, s); return b; }; m.pose = function (q) { return m.bones({ q: q, t: q * 5 }); }; return m; }
  function wepBone(b, s) { var w = s.wind || 0, sl = s.slam || 0, d = [lerp(lerp(.12, -.5, w), .95, sl), lerp(lerp(.86, .85, w), -.12, sl), lerp(.5, .05, max(w, sl))]; b.wep = dirM(b.hR, d, [0, 0, 1]); }
  function bjorn(C, sc, ex, px) { // BjörN-Grundkörper; ex(g) ergänzt Teile, px(b, s) deren Knochen
      var f = C.fat; return boss({ sc: sc, skin: 0xd9a07c, top: C.arm, sleeve: C.dk, fore: C.arm, pants: C.dk, shin: C.helm, boots: 0x1a1a26, glove: C.helm, metal: .55, arm: 1.55 + f * .15, leg: 1.6 + f * .15, fat: f, dim: { hipY: 10.4, th: 5.4, sh: 5.4, shW: 3 + f * 1.5, hipW: 1.4 + f * .7, shY: 6.6, nk: 9.2, ua: 5.2, fa: 5.2, ft: 1.2 },
        fn: function (g) {
          var j, z; g.head.sph([-.1, 2.9, 0], 2.9, C.helm, { m: .95 }).tor([0, 2.3, 0], 2.75, .42, C.hi, { m: .8, e: .35 }).box([2.2, 2.3, 0], .8, .75, 2, 0x0a0b14).box([2.95, 2.3, 0], .2, .4, 1.7, C.vis, EM).box([2.7, 1.6, 0], .4, 1.2, .35, C.helm, MT);
          horn(g.head, 0, 3.8, 2.2, 1, 0xf0e4c8, 1.05); horn(g.head, 0, 3.8, -2.2, -1, 0xf0e4c8, 1.05); if (C.horn4) { horn(g.head, -1.2, 4.6, 1.5, 1, 0xf0e4c8, .7); horn(g.head, -1.2, 4.6, -1.5, -1, 0xf0e4c8, .7); }
          for (j = -3; j <= 3; j++) g.head.cone([1.5 - abs(j) * .16, .9, j * .62], .85, 4.6 - abs(j) * .7, C.beard, { r: [0, PI + .38, j * .06], n: 6 });
          for (j = -1; j < 2; j += 2) g.head.limb([1.2, .2, j * 1.9], [2.4, -3.8, j * 1.5], .55, .35, C.beard);
          g.chest.sph([2.75 * f * .82, 3.4, 0], 1.6, C.core, em({ s: [.55, 1, 1] })).tor([2.68 * f * .82, 3.4, 0], 1.75, .35, C.helm, { r: [0, PI / 2, 0], m: 1 }); for (j = -1; j < 2; j += 2) { z = R0(f) * j; g.chest.sph([0, 7.2, z], 2.7, C.arm, { m: .8 }).tor([0, 6.8, z], 2.65, .3, C.hi, EM).cone([0, 9, z], .8, 2.8, C.helm, { m: 1 }); g.chest.box([1.7 * f * .8, 2, j * 1.8], .6, .35, 1, C.hi, EM); }
          g.chest.sph([-.4, 7.9, 0], 2.9 * f * .66, 0x6a4a34, { s: [.9, .4, 1.3] }); g.pel.cyl([0, .2, 0], 2.7 * f, 2.6 * f, 1.5, 0x2a1a14, { s: [.86, 1, 1.06] }).box([2.3 * f, .9, 0], .5, .95, 1.1, YE, { m: 1, e: .3 }); for (j = -2; j <= 2; j++) g.pel.ext([.4, 0, j * 1.1 * f * .7], [[-1.6, 0], [1.6, 0], [1.2, -4.2], [-1.2, -4.2]], .5, C.dk);
          g.wep = new Geo();
          if (C.wep === 'axe') g.wep.limb([-6, 0, 0], [13, 0, 0], .7, .6, 0x5a3a22).ext([10.5, 0, 0], [[-2, .6], [-3, 5.4], [1.4, 6.6], [4.6, 3.6], [2.6, .6]], .8, 0xb8c4e0, { m: 1 }).ext([10.5, 0, 0], [[-2, -.6], [-3, -5.4], [1.4, -6.6], [4.6, -3.6], [2.6, -.6]], .8, 0xb8c4e0, { m: 1 }).ext([10.5, 0, 0], [[-3.4, 5.6], [1.4, 7], [5, 3.6], [1.4, 6.2]], .5, OR, EM).ext([10.5, 0, 0], [[-3.4, -5.6], [1.4, -7], [5, -3.6], [1.4, -6.2]], .5, OR, EM);
          if (C.wep === 'hammer') g.wep.limb([-6, 0, 0], [12, 0, 0], .8, .7, 0x3a3a4a).box([13, 0, 0], 2.8, 5.2, 2.8, 0x6a6a7e, { m: 1, b: .25 }).box([13, 5.2, 0], 2.3, .4, 2.3, MG, EM).box([13, -5.2, 0], 2.3, .4, 2.3, MG, EM);
          if (C.wep === 'blades') { g.wep.limb([-2.4, 0, 0], [1, 0, 0], .6, .6, INK).ext([0, 0, 0], [[1, 1.2], [13, 2.2], [17, 0], [13, -.6], [1, -1]], .5, MG, EM); g.haL.ext([0, 0, 0], [[-1, 0], [1.2, 0], [2, -12], [0, -16], [-.6, -12]], .5, CY, EM); }
          if (C.wep === 'jet') { g.chest.cyl([-4, 1.4, 2], 1.5, 1.7, 6.4, C.helm, { m: 1 }).cyl([-4, 1.4, -2], 1.5, 1.7, 6.4, C.helm, { m: 1 }).cone([-4, 1.6, 2], 1.3, 4.6, MG, em({ r: [0, PI, 0] })).cone([-4, 1.6, -2], 1.3, 4.6, MG, em({ r: [0, PI, 0] })); g.wep.limb([-2, 0, 0], [5, 0, 0], .8, .8, C.helm, MT).cyl([4, 0, 0], 1.6, 1.9, 6, C.helm, { m: 1, r: [0, -PI / 2, 0] }).cyl([9.6, 0, 0], 1.4, 1.4, .8, C.hi, em({ r: [0, -PI / 2, 0] })); }
          if (C.wep === 'radar') { g.wep.limb([-9, 0, 0], [15, 0, 0], .65, .55, C.helm, MT).ext([13, 0, 0], [[-1, .5], [0, 5], [3, 1.4], [9, 0], [3, -1.4], [0, -5], [-1, -.5]], .8, C.hi, EM); g.dish = new Geo(); g.dish.cyl([0, 0, 0], .5, .5, 3, STEEL, MT).lathe([0, 3, 0], [[0, 0], [3, .5], [6, 2.4], [5.7, 2.6], [2.8, .9], [0, .5]], 16, 0xa8b8dc, { m: .8, r: [0, -.9, 0], flat: 1 }).sph([2.6, 5.6, 0], .7, C.hi, EM); }
          if (ex) ex(g, f);
          if (C.cape) { g.cape = new Geo(); g.cape.ext([0, 0, 0], [[-5.4, 0], [5.4, 0], [7.6, -15.6], [3.6, -14.4], [0, -16.6], [-3.6, -14.4], [-7.6, -15.6]], .5, C.cape).ext([0, 0, -.1], [[-7.6, -15.6], [-3.6, -14.4], [0, -16.6], [3.6, -14.4], [7.6, -15.6], [7.4, -14.6], [3.5, -13.4], [0, -15.6], [-3.5, -13.4], [-7.4, -14.6]], .56, C.hi, EM); }
        },
        post: function (b, s) { wepBone(b, s); if (px) px(b, s); var t = s.t || 0; b.dish = mm(b.head, trs(-.4, 5.2, 0, t * 2.4)); if (C.cape) b.cape = mm(b.chest, trs(-3.2, 8.2, 0, PI / 2, sin(t * 3) * .04, .22 + sin(t * 4) * .07 + .2 * (s.move || 0))); } })
  }
  BJ.forEach(function (C, i) { def(i === 5 ? 'bjorn4r' : 'bjorn' + i, function () { return bjorn(C, [1.62, 1.6, 1.55, 1.8, 1.8, 1.8][i]); }); });
  function R0(f) { return 3.6 + f * 1.5; }
  L3.mk.boss = boss; L3.mk.bjorn = bjorn; L3.mk.prop = prop; L3.mk.wepBone = wepBone; L3.mk.horn = horn; L3.mk.quadLegs = quadLegs;
  /* ---- Zufallsbosse ---- */
  def('rb0', function () { return boss({ sc: 1.45, skin: 0xe0a47c, top: 0x2c4a92, sleeve: 0x2c4a92, pants: 0x1c2a58, boots: INK, glove: 0xffffff, arm: 1.9, leg: 1.85, fat: 1.75, dim: { shW: 5.4, hipW: 2.4, hipY: 10.6, th: 5.4, sh: 5.4 }, // Koffer-Kalle / Zollchef
    fn: function (g) { officer(g, 0x2c4a92); g.head.box([2, 2, .85], .25, .32, .5, YE, EM).box([2, 2, -.85], .25, .32, .5, YE, EM).box([2, .6, 0], .6, .42, 1.6, 0x4a2a1c); for (var i = 0; i < 4; i++) g.chest.sph([4 - i * .1, 6 - i * 1.7, 0], .45, YE, { m: 1, e: .3 }); for (i = -1; i < 2; i += 2) g.chest.box([0, 7.8, i * 5.4], 2.2, .6, 1.9, YE, { m: 1, e: .3 }); g.pel.cyl([0, .3, 0], 4.6, 4.5, 1.4, INK, { s: [.86, 1, 1.05] }); g.wep = new Geo(); g.wep.limb([-3, 0, 0], [5, 0, 0], .6, .6, INK).cyl([9, 0, -.4], 4.4, 4.4, .8, OR, em({ r: [0, 0, PI / 2] })).cyl([9, 0, -.6], 3.2, 3.2, 1.2, 0xffffff, em({ r: [0, 0, PI / 2] })); g.haL.box([0, -4, 0], 3, 3.2, 1.6, 0x7a3a1c).box([0, -4, 0], 3.1, .4, 1.7, YE, { m: 1 }); }, post: wepBone }); });
  def('rb1', function () { return boss({ sc: 1.5, skin: 0xd01c5c, top: 0xb0164e, sleeve: 0xb0164e, pants: 0x5a0a2c, boots: 0x2a0616, glove: 0x5a0a2c, arm: 2, leg: 1.9, fat: 1.85, noHead: true, dim: { shW: 5.8, hipW: 2.6, hipY: 9.4, th: 4.8, sh: 4.8 },
    fn: function (g) { var i; g.head.sph([0, 2.2, 0], 3.6, 0xd01c5c, { s: [1, .95, 1.1] }).box([2.8, 3, 1.4], .7, .7, .8, YE, EM).box([2.8, 3, -1.4], .7, .7, .8, YE, EM).box([2.8, .6, 0], 1.1, 1, 2.6, 0x1a0208); for (i = -3; i <= 3; i++) g.head.cone([3.7, 1.7, i * .75], .36, 1.3, 0xffffff, { r: [0, PI, 0], e: .4 }).cone([3.7, -.4, i * .75], .36, 1.1, 0xffffff, { e: .4 }); horn(g.head, -.4, 4.4, 2.2, 1, 0x2a1018, 1.2); horn(g.head, -.4, 4.4, -2.2, -1, 0x2a1018, 1.2); g.chest.sph([3.8, 4.4, 0], 1.5, OR, em({ s: [.5, 1.3, 1.3] })); ['R', 'L'].forEach(function (k) { for (i = -1; i < 2; i++) g['ha' + k].cone([0, -1, i * 1.1], .7, 4, GN, em({ r: [0, PI, 0] })); }); for (i = -1; i < 2; i += 2) g.chest.cone([0, 7.8, i * 5.6], 1.6, 4.4, 0x2a1018).cone([-2.6, 7, i * 2.4], 1.3, 4, 0x2a1018, { r: [0, .7, 0] }); } }); });
  def('rb2', function () { return boss({ sc: 1.4, skin: 0xe6b08c, top: 0x141a34, sleeve: 0x141a34, pants: 0x141a34, boots: INK, glove: 0xffffff, arm: 1.45, leg: 1.55, fat: 1.25, dim: { shW: 4.3, hipW: 1.8 },
    fn: function (g) { officer(g, 0xf2f4ff, 0xf2f4ff); g.head.box([1.95, 2.1, 0], .35, .55, 1.8, OR, EM).box([1.7, .3, 0], .6, .5, 1.4, 0xb06a28); g.chest.box([2.5, 5.6, 0], .3, 2.6, .9, 0xffffff).box([2.8, 5.4, 0], .2, 2.2, .35, RD, EM); ['R', 'L'].forEach(function (k, j) { for (var i = 0; i < 3; i++) g['fa' + k].tor([0, -2.4 - i * .7, 0], 1.45, .18, YE, em()); g.chest.box([0, 7.2, (j ? -1 : 1) * 4.3], 1.8, .45, 1.6, YE, { m: 1, e: .4 }); }); g.wep = new Geo(); g.wep.limb([-3, 0, 0], [2, 0, 0], .6, .6, INK).ext([0, 0, 0], [[2, 1.4], [17, 3.4], [20, 1.2], [18, -1], [2, -1.4]], .8, 0xaab6d4, { m: 1 }).ext([0, 0, 0], [[2, -1.3], [18, -.9], [20, 1.2], [18.6, -2], [2, -2.1]], .5, OR, EM); g.chest.cyl([-3.4, 1.6, 0], 2, 2, 6.4, RD, { e: .25 }).cyl([-3.4, 7.6, 0], .9, .9, 1.4, YE, EM); }, post: wepBone }); });
  def('rb3', function () { // Gepäckband-Hydra: drei Köpfe auf Schläuchen
    var g = { body: new Geo() }, i, j; g.body.box([-1, 3.4, 0], 7.6, 2.4, 7, 0x35466e, { m: .7, b: .3 }).box([-1, 5.9, 0], 7, .35, 6.4, 0x15161f); for (i = -3; i <= 3; i++) g.body.box([-1 + i * 2.1, 6.2, 0], .35, .2, 6.2, 0x4a5a86); for (i = -1; i < 2; i += 2) { g.body.box([-1, 3.4, i * 7.1], 7.2, .5, .25, YE, em()); for (j = -2; j <= 2; j++) g.body.cyl([-1 + j * 3, 1.5, i * 7.1 - .5], 1.5, 1.5, 1, INK, { r: [0, 0, PI / 2] }); }
    for (i = 0; i < 3; i++) { g['n' + i] = new Geo(); g['k' + i] = new Geo(); g['h' + i] = new Geo(); var col = [CY, OR, MG][i], cs = [0x2f7ca8, 0xb05a22, 0x98287e][i]; g['n' + i].limb([0, 0, 0], [0, -7, 0], 1.7, 1.4, 0x4a5a86, MT).tor([0, -2, 0], 1.7, .35, col, EM).tor([0, -4.6, 0], 1.6, .35, col, EM); g['k' + i].limb([0, 0, 0], [0, -7, 0], 1.45, 1.2, 0x4a5a86, MT).tor([0, -3, 0], 1.5, .35, col, EM); g['h' + i].box([2, 1.4, 0], 3.2, 1.7, 2.6, cs, { m: .5, b: .4 }).box([2.4, -1.2, 0], 2.8, .8, 2.3, cs, { m: .5, r: [0, -.3, 0] }).box([4.6, 2, 1.2], .8, .55, .6, col, EM).box([4.6, 2, -1.2], .8, .55, .6, col, EM); for (j = -2; j <= 2; j++) g['h' + i].cone([4.6, .1, j * .95], .38, 1.4, 0xffffff, { r: [0, PI, 0], e: .4 }); horn(g['h' + i], 0, 2.6, 1.4, 1, 0xf0e4c8, .55); horn(g['h' + i], 0, 2.6, -1.4, -1, 0xf0e4c8, .55); }
    var m = { geo: g, bw: 80, bh: 74, fy: .7, sc: 1.36, hh: 14, boss: true, noHit: true }; m.bones = function (s) { var b = { body: trs(0, abs(sin(s.q * TAU)) * .5, 0, 0, 0, sin(s.q * TAU) * .03) }; for (var i = 0; i < 3; i++) { var z = (i - 1) * 4.6, t = (s.t || 0) * 2 + i * 2.1, w = s.wind || 0, S = [2, 6, z], T = [7.4 + sin(t) * 1.6 - 5 * w + (s.slam || 0) * 4, 14.6 + cos(t * 1.3) * 1.3 + (i === 1 ? 2.6 : 0) + 2 * w - (s.slam || 0) * 5, z * 1.7 + sin(t * .7) * 1.4], A = K.ik(S, T, 7, 7, [-1, .4, z * .1]); b['n' + i] = A[0]; b['k' + i] = A[1]; b['h' + i] = trs(A[2][0], A[2][1], A[2][2], -z * .06 + sin(t * .8) * .2, -.22 + sin(t * 1.4) * .14 + w * .5); } return b; }; m.pose = function (q) { return m.bones({ q: q, t: q * 5 }); }; return m;
  });

  /* ===================================================== GEGENSTÄNDE + DEKO ===================================================== */
  function spin(g, o) { o = o || {}; return function () { var gg = { a: new Geo() }; g(gg.a); return { geo: gg, bw: o.bw || 18, bh: o.bh || 22, fy: o.fy || .72, n: 8, dirs: 1, noHit: true, sc: o.sc || 1, hh: 3, res: 1.2, pose: function (q) { return { a: trs(0, (o.y || 5) + sin(q * TAU) * .5, 0, q * TAU / (o.sym || 1), o.pit || 0) }; } }; }; }
  function gemG(c, c2, s) { return function (g) { g.lathe([0, 0, 0], [[0, -4 * s], [2.2 * s, .4 * s], [1.7 * s, 1.6 * s], [0, 3 * s]], 6, c, { flat: 1, e: .55, m: 1 }).lathe([0, .1, 0], [[0, -2.2 * s], [1 * s, .4 * s], [0, 1.8 * s]], 6, c2, em()); }; }
  def('gem1', spin(gemG(0x2f8cff, 0xbfe4ff, .8), { sym: 6, bw: 12, bh: 16 })); def('gem2', spin(gemG(0x22d862, 0xc8ffd8, 1), { sym: 6, bw: 14, bh: 18 })); def('gem3', spin(gemG(0xff2a4c, 0xffd0d8, 1.25), { sym: 6, bw: 16, bh: 20, y: 6 }));
  def('heal', spin(function (g) { g.lathe([0, -2, 0], [[0, 0], [2, 0], [4, 3], [3.8, 3.2], [3.4, 2.4], [0, 2]], 14, 0xf4f4ff, { flat: 1 }).tor([0, -.4, 0], 3.3, .3, RD).cyl([0, .2, 0], 3.2, 3.3, .6, 0xffa030, { e: .4 }).sph([1, 1, .6], .9, 0xffffff).sph([1, 1.3, .6], .5, YE, EM).box([-1.4, 1.2, -.6], 1, .25, .8, 0xe04a5a).limb([-1, 1, 1.4], [3.6, 4.4, 2.2], .2, .16, 0xa05a2c).limb([-.6, 1, 1.9], [4, 4.2, 2.9], .2, .16, 0xa05a2c); }, { sc: 1.1 }));
  def('magnet', spin(function (g) { for (var i = 0; i < 8; i++) { var a = i / 8 * PI, b = (i + 1) / 8 * PI; g.limb([0, .6 + sin(a) * 2.7, cos(a) * 2.7], [0, .6 + sin(b) * 2.7, cos(b) * 2.7], 1.1, 1.1, RD); } g.box([0, -.6, 2.7], 1.05, 1.3, 1.05, RD).box([0, -.6, -2.7], 1.05, 1.3, 1.05, RD).box([0, -2.4, 2.7], 1.1, .8, 1.1, 0xf4f8ff, { e: .5 }).box([0, -2.4, -2.7], 1.1, .8, 1.1, 0xf4f8ff, { e: .5 }); }, { sc: 1.05 }));
  def('core', spin(function (g) { g.sph([0, 0, 0], 2.2, 0xd8ffff, EM).tor([0, 0, 0], 3.7, .42, CY, EM).tor([0, 0, 0], 3.7, .42, MG, em({ r: [0, 0, PI / 2] })).tor([0, 0, 0], 3.2, .35, YE, em({ r: [0, PI / 2, 0] })); }, { sc: 1.1, y: 6 }));
  def('chest', function () { var g = { a: new Geo(), l: new Geo() }, i; g.a.box([0, 2.4, 0], 3.6, 2.4, 5, 0x4a2a9a, { b: .2 }); for (i = -1; i < 2; i++) g.a.box([0, 2.4, i * 3.6], 3.75, 2.5, .5, YE, { m: 1, e: .25 }); g.a.box([3.6, 4, 0], .5, 1.2, 1, YE, { m: 1, e: .5 }).box([4.1, 4, 0], .2, .5, .4, CY, EM); g.l.lathe([0, 0, -5], [[0, 0], [3.7, 0], [3.7, 10], [0, 10]], 14, 0x6238c8, { r: [0, 0, PI / 2], flat: 0 }); for (i = -1; i < 2; i++) g.l.tor([0, 0, i * 3.6], 3.75, .42, YE, { r: [0, 0, PI / 2], m: 1, e: .3 }); return { geo: g, bw: 24, bh: 24, fy: .68, n: 8, dirs: 1, noHit: true, hh: 4, res: 1.2, pose: function (q) { var y = abs(sin(q * PI)) * .5; return { a: trs(0, y, 0, .5 - PI / 2 + .9), l: mm(trs(0, y, 0, .5 - PI / 2 + .9), trs(0, 4.8, 0)) }; } }; });

  def('book', function () { // Dean's Darmbakterien: schwebendes Zauberbuch
    var g = { a: new Geo(), l: new Geo() }; ['a', 'l'].forEach(function (k, j) { var s = j ? -1 : 1; g[k].box([0, 0, s * 2.7], 3.6, .35, 2.6, 0x16321a, { b: .15 }).box([0, .5, s * 2.5], 3.3, .35, 2.3, 0xe8ffd0, { e: .35 }).box([0, .9, s * 2.4], 2.4, .06, 1.5, 0x7aff30, EM).box([3.3, .1, s * 4.8], .5, .5, .5, 0xffc21f, { m: 1, e: .4 }).box([-3.3, .1, s * 4.8], .5, .5, .5, 0xffc21f, { m: 1, e: .4 }); });
    return { geo: g, bw: 22, bh: 20, fy: .6, n: 8, dirs: 1, noHit: true, hh: 3, res: 1.2, pose: function (q) { var o = .35 + .16 * sin(q * TAU), y = 3 + sin(q * TAU) * .5; return { a: trs(0, y, 0, .5, 0, -o), l: trs(0, y, 0, .5, 0, o) }; } };
  });
  // Deko: einmalige Bilder (dirs = 1, n = 1)
  function prop(bw, bh, fy, fn, yaw) { return function () { var g = { a: new Geo() }; fn(g.a); return { geo: g, bw: bw, bh: bh, fy: fy, n: 1, dirs: 1, noHit: true, hh: 10, pose: function () { return { a: trs(0, 0, 0, yaw || 0) }; } }; }; }
  var CASE = [0x2f5cc0, 0xb83a5e, 0x2a9a7a, 0xc07a2a, 0x7a4ac0];
  def('p_cart', prop(70, 50, .62, function (g) { g.box([0, 3, 0], 14, 1, 7, 0x39415f, MT); for (var i = 0; i < 4; i++) g.cyl([(i & 1 ? 1 : -1) * 10, 1.9, (i & 2 ? 6.2 : -7.2)], 1.9, 1.9, 1.2, INK, { r: [0, 0, PI / 2] }); g.limb([14, 3, 0], [21, 1.6, 0], .5, .4, STEEL, MT).box([0, 3, 7.1], 13.6, .5, .2, YE, em()); [[-8, 7, 1, 4, 4.4], [1, 6.4, -2, 3.6, 3.6], [9, 7.4, 1.6, 3.4, 4.6], [-4, 13.4, 0, 4, 2.6], [5.6, 12.8, -1, 3.6, 2.4]].forEach(function (q, i) { g.box([q[0], q[1], q[2]], q[3], i < 3 ? 3.2 : 2.6, q[4], CASE[i], { b: .3 }).box([q[0], q[1], q[2]], q[3] + .12, .35, q[4] + .12, 0x101018).tor([q[0], q[1] + (i < 3 ? 3.2 : 2.6), q[2]], 1.1, .28, STEEL, { r: [0, -PI / 2, 0] }); }); }, .45));
  def('p_tug', prop(80, 56, .62, function (g) { g.box([0, 5, 0], 14, 3.4, 8, 0xe0a818, { b: .3 }).box([4, 9.6, 0], 7.4, 2.4, 7.2, 0xe0a818, { b: .35 }).box([-6.6, 9, 0], 3, 4.4, 6.6, 0x1a1c2a, { b: .3 }).box([14, 5, 5.4], .5, 1, 1.5, 0xfff0c0, EM).box([14, 5, -5.4], .5, 1, 1.5, 0xfff0c0, EM).box([0, 3, 8.1], 12, .5, .2, OR, EM).cyl([-6, 13.6, 0], .9, .9, 1.7, OR, EM); for (var i = 0; i < 4; i++) g.cyl([(i & 1 ? 1 : -1) * 9, 3.2, (i & 2 ? 6.4 : -8.6)], 3.2, 3.2, 2.2, INK, { r: [0, 0, PI / 2] }); for (i = -3; i < 4; i++) g.box([i * 3.6, 7.2, 8.05], .8, .7, .15, INK, { r: [0, .6, 0] }); }, -.5));
  def('p_cone', prop(14, 18, .72, function (g) { g.box([0, .4, 0], 2.8, .4, 2.8, 0x20202c).lathe([0, .6, 0], [[0, 0], [2.2, 0], [.5, 8], [0, 8.2]], 12, OR, { e: .25 }).lathe([0, 0, 0], [[1.75, 2.8], [1.4, 4.4]], 12, 0xffffff, { e: .5, s: [1.05, 1, 1.05] }); }));
  def('p_barrier', prop(48, 30, .66, function (g) { for (var i = 0; i < 6; i++) g.box([-12.5 + i * 5, 6, 0], 2.5, 1.5, .6, i % 2 ? 0xffffff : RD, { e: .25, b: .1 }); g.limb([-11, 0, 2], [-11, 7, 0], .5, .5, STEEL, MT).limb([-11, 0, -2], [-11, 7, 0], .5, .5, STEEL, MT).limb([11, 0, 2], [11, 7, 0], .5, .5, STEEL, MT).limb([11, 0, -2], [11, 7, 0], .5, .5, STEEL, MT).sph([-11, 8.4, 0], 1, OR, EM).sph([11, 8.4, 0], 1, OR, EM); }));
  def('p_box', prop(50, 48, .64, function (g) { g.box([0, 7, 0], 11, 7, 7.6, 0x24487a, { b: .06, m: .4 }); for (var i = -4; i <= 4; i++) g.box([i * 2.4, 7, 0], .4, 6.2, 7.8, 0x1a3460, { m: .4 }); g.box([0, 13, 7.7], 10.4, .3, .15, CY, EM).box([6, 7, 7.8], 3, 2, .1, YE, { e: .4 }); }, .3));
  def('p_box2', prop(50, 48, .64, function (g) { g.box([0, 7, 0], 11, 7, 7.6, 0x7a2450, { b: .06, m: .4 }); for (var i = -4; i <= 4; i++) g.box([i * 2.4, 7, 0], .4, 6.2, 7.8, 0x5a1638, { m: .4 }); g.box([0, 13, 7.7], 10.4, .3, .15, MG, EM); }, -.35));
  def('p_lamp', prop(40, 60, .82, function (g) { g.cyl([0, 0, 0], 2, 1.4, 1.6, DST, MT).limb([0, 1, 0], [0, 38, 0], .8, .55, 0x4a5272, MT).limb([0, 38, 0], [7, 41, 0], .55, .45, 0x4a5272, MT).box([8.4, 40.8, 0], 2.6, .6, 1.5, DST, MT).box([8.4, 40.1, 0], 2.2, .25, 1.2, 0xd8f8ff, EM); for (var i = 0; i < 3; i++) g.tor([0, 6 + i * 2, 0], 1, .3, i % 2 ? MG : CY, EM); }));
  def('p_seat', prop(60, 34, .64, function (g) { for (var i = 0; i < 4; i++) { var x = -12 + i * 8; g.box([x, 4.6, 0], 3.4, .8, 3.2, 0x2a3a6a, { b: .4 }).box([x, 8.6, -3.2], 3.4, 3.6, .7, 0x34488a, { b: .4 }).box([x, 12, -3.3], 3, .3, .5, CY, EM); } g.box([0, 3, 0], 15.5, .5, .6, STEEL, MT).limb([-13, 0, 0], [-13, 3, 0], .6, .6, STEEL, MT).limb([13, 0, 0], [13, 3, 0], .6, .6, STEEL, MT); }));
  def('p_engine', prop(64, 50, .64, function (g) { g.lathe([-10, 9, 0], [[0, 0], [5, 0], [7.4, 4], [8.2, 14], [7.6, 20], [6.6, 20.4], [6.4, 17], [0, 16]], 20, 0xb8c2e0, { r: [0, -PI / 2, 0], m: .8, flat: 1 }).cone([6, 9, 0], 2, 4.4, 0x20202c, { r: [0, -PI / 2, 0] }); for (var i = 0; i < 10; i++) { var a = i / 10 * TAU; g.box([6.6, 9 + sin(a) * 4, cos(a) * 4], .3, 2.4, .8, 0x4a5272, { r: [0, 0, -a + PI / 2], m: 1 }); } g.tor([9.6, 9, 0], 7.2, .45, MG, em({ r: [0, PI / 2, 0] })).box([-2, 1, 0], 9, 1, 5, DST, MT); }, -.6));
})();
