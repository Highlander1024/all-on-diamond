/* Florian: Lehrer und Endgegner des Tutorials, Verkäufer im Upgrade-Shop. Eigene Figur: Flammenfrisur und Kampfpanzer eines stolzen Kriegers,
   Hakennase, durchgehende Braue, geflickte Kutte und rote Schuhe eines gescheiterten Zauberers. Modell „florian“ (Boss-Gerüst aus models3d.js). */
(function () {
  'use strict';
  var L3 = window.L3; if (!L3 || !L3.mk || !L3.mk.boss) return;
  var K = L3.kit, Geo = K.Geo, trs = K.trs, mm = K.mm, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var SKIN = 0xe9b68e, SKD = 0xb9805c, HAIR = 0x15121f, HAIR2 = 0x3b2a6e, SUIT = 0x22357e, BONE = 0xf1ead6, OCHRE = 0xe0a02c, ROBE = 0x221c30, VIO = 0xb45aff, RED = 0xd6203a, WHITE = 0xf6f6ff, INK = 0x0d0b14;
  function em(o) { var r = { e: 1 }; for (var k in o) r[k] = o[k]; return r; }
  function head(h) {
    var i, a, r;
    // langes, hageres Gesicht mit spitzem Kinn
    h.box([.85, .1, 0], 1.15, 1.15, 1.2, SKIN, { b: .6 }).cone([1.35, -.55, 0], .85, 1.7, SKIN, { r: [0, PI - .35, 0] });
    for (i = -1; i < 2; i += 2) {
      h.sph([-.05, 1.75, i * 2.1], .72, SKIN, { s: [.75, 1.35, .5] }); // große Ohren
      h.sph([1.85, 2.0, i * .92], .56, WHITE, { s: [.5, .8, 1], e: .35 }).box([2.16, 1.95, i * .8], .1, .24, .17, INK, { b: .3 }); // Augen
      h.box([2.02, 1.42, i * .95], .14, .13, .55, SKD, { b: .5 }); // Augenringe
      h.box([2.1, 2.72, i * .84], .34, .27, 1.02, HAIR, { r: [i * -.12, 0, i * -.42], b: .5 }); // eine durchgehende, finstere Braue
      h.limb([1.75, .95, i * 1.35], [1.15, -.1, i * 1.25], .2, .12, SKD); // eingefallene Wangen
    }
    h.box([2.2, 2.42, 0], .3, .22, .42, HAIR, { b: .5 });
    h.limb([1.9, 2.1, 0], [3.3, 1.6, 0], .3, .4, SKIN).limb([3.3, 1.6, 0], [3.6, .6, 0], .4, .2, SKIN).sph([3.3, 1.68, 0], .4, 0xf0a48a); // Hakennase
    h.box([1.98, .08, 0], .22, .3, .85, 0x3a0c18, { b: .4 }); for (i = -2; i <= 2; i++) if (i !== 1) h.box([2.17, .16, i * .3], .06, .15, .12, 0xfff3c8, { b: .2 }); // Grinsen mit Zahnlücke
    // hohe Stirn, Haaransatz als Spitze, dahinter die Flammenfrisur
    h.sph([.35, 3.25, 0], 1.95, SKIN, { s: [.95, .72, .98] }).cone([1.35, 4.35, 0], .72, 2.0, HAIR, { r: [0, -2.15, 0], n: 6 });
    h.sph([-.75, 3.2, 0], 2.25, HAIR, { s: [.95, 1.05, 1.02] });
    h.cone([-.5, 3.7, 0], 1.7, 7.6, HAIR, { r: [0, .14, 0], n: 7 }).cone([-.1, 4.0, 0], .95, 6.4, HAIR2, { r: [0, .1, 0], n: 6 });
    for (i = 0; i < 6; i++) { a = i / 6 * PI * 2 + .5; r = 1.15; h.cone([-.6 + cos(a) * r, 3.6, sin(a) * r], 1.05, 5.6 + (i % 2) * .9, i % 3 ? HAIR : HAIR2, { r: [0, .14 - cos(a) * .17, sin(a) * .2], n: 6 }); }
    for (i = 0; i < 9; i++) { a = i / 8 * PI * 1.5 + PI * .25; r = 1.8; h.cone([-.6 + cos(a) * r, 3.0, sin(a) * r], .85, 3.9 + (i % 2) * .6, i % 4 === 2 ? HAIR2 : HAIR, { r: [0, .12 - cos(a) * .34, sin(a) * .4], n: 6 }); }
    for (i = -1; i < 2; i += 2) for (a = 0; a < 3; a++) h.cone([-.35 - a * .5, 1.5 + a * .5, i * 1.95], .62, 2.3 - a * .25, a === 1 ? HAIR2 : HAIR, { r: [0, 0, i * (1.25 - a * .2)], n: 6 }); // Büschel über den Ohren
    for (i = 0; i < h.v.length; i += 12) for (a = 0; a < 3; a++) h.v[i + a] *= 1.22; // Kopf etwas größer: Gesicht bleibt im Spiel lesbar
  }
  L3.def('florian', function () {
    return L3.mk.boss({ sc: 1.5, skin: SKIN, top: SUIT, sleeve: ROBE, fore: ROBE, pants: SUIT, shin: SUIT, boots: RED, glove: WHITE, arm: 1.12, leg: 1.2, fat: 1.05,
      dim: { hipY: 11.6, th: 5.8, sh: 5.8, shW: 3.9, hipW: 1.6, shY: 6.5, nk: 8.6, ua: 5.1, fa: 5.1 },
      fn: function (g) {
        var i, j, z, c = g.chest; head(g.head);
        // Kampfpanzer: Brustplatte in Knochenweiß, Bauchlamellen und ausladende Schulterflügel in Ocker
        c.lathe([.12, 1.9, 0], [[0, 0], [2.75, 0], [3.2, 1.6], [3.35, 4.2], [2.8, 6], [1.5, 6.7], [0, 6.7]], 14, BONE, { s: [.84, 1, 1.16], m: .25 });
        for (i = -1; i < 2; i += 2) {
          c.box([2.35, 5.4, i * 1.45], .75, 1.15, 1.3, BONE, { b: .6, m: .25 });
          c.ext([0, 7.3, i * 3.1], [[-2, -.5], [2, -.5], [1.7, .5], [-1.7, .5]], 2.2, BONE, { m: .25 });
          c.limb([0, 7.4, i * 3.6], [0, 8.1, i * 7.4], 1.7, .75, OCHRE, { m: .35, s: [1, 1, 1] }).limb([0, 8.1, i * 7.3], [0, 9.1, i * 8.5], .75, .16, OCHRE, { m: .35 });
        }
        for (i = 0; i < 3; i++) c.box([2.2 - i * .06, 2.7 - i * 1.15, 0], .75, .46, 1.7 - i * .12, OCHRE, { b: .5, m: .3 });
        c.sph([2.85, 5.5, 0], .72, VIO, em({ s: [.6, 1, 1] })).tor([2.75, 5.5, 0], .85, .2, OCHRE, { r: [0, PI / 2, 0], m: 1 });
        c.tor([0, 8.5, 0], 1.75, .5, SUIT);
        // Kutte: ausgefranste Bahnen mit Flicken, Kordel als Gürtel
        g.pel.cyl([0, -.6, 0], 2.7, 2.55, 1.6, ROBE, { s: [.9, 1, 1.12] }).tor([0, .5, 0], 2.55, .32, 0xb99052, { s: [.92, 1, 1.12] });
        for (i = 0; i < 12; i++) { var a = i / 12 * PI * 2, x = cos(a) * 2.2, zz = sin(a) * 2.75, L = i % 2 ? 7.4 : 6.2;
          g.pel.ext([x, .1, zz], [[-1.05, 0], [1.05, 0], [1.25, -L + 1], [.5, -L + .2], [.1, -L - .8], [-.5, -L + .4], [-1.25, -L + .9]], .34, i % 3 ? ROBE : 0x2c2440, { r: [PI / 2 - a, 0, 0] }); }
        g.pel.box([2.75, -3.2, 1.0], .14, .85, .8, 0x4d8a4a, { b: .1, r: [0, 0, .2] }).box([2.6, -4.6, -1.3], .14, .7, .75, 0xa8503a, { b: .1, r: [0, 0, -.25] }).box([.4, -3.6, 3.15], .8, .8, .14, 0x6a5ab0, { b: .1 }).box([.2, -3.9, -3.15], .8, .7, .14, 0x4d8a4a, { b: .1 });
        g.pel.limb([2.6, .3, -.5], [2.9, -3.2, -.9], .16, .12, 0xb99052).sph([2.9, -3.5, -.9], .32, 0xb99052);
        ['R', 'L'].forEach(function (k, q) {
          z = q ? -1 : 1;
          g['ua' + k].box([0, -2.8, z * 1.05], .7, .75, .16, q ? 0xa8503a : 0x4d8a4a, { b: .1, r: [0, 0, z * .1] }); g['fa' + k].lathe([0, -1.7, 0], [[1.15, 1.2], [1.75, 0], [1.6, -.5]], 9, ROBE, { flat: 1 });
          g['fa' + k].cyl([0, -4.5, 0], 1.12, 1.4, 2.4, WHITE, { m: .1 }).tor([0, -2.2, 0], 1.32, .22, OCHRE, { m: .6 });
          g['ha' + k].box([.55, -.35, 0], .5, .6, .82, WHITE, { b: .5 });
          g['sh' + k].cyl([0, -5, 0], 1.05, 1.35, 2.6, WHITE, { m: .1 }).tor([0, -2.4, 0], 1.28, .2, OCHRE, { m: .6 });
          g['ft' + k].cone([2.2, -.95, 0], .85, 2.6, RED, { r: [0, -1.35, 0] }).sph([4.5, -.35, 0], .32, OCHRE, { m: 1 }); // rote Schnabelschuhe
        });
        g.cape = new Geo(); g.cape.ext([0, 0, 0], [[-3.6, 0], [3.6, 0], [5, -9.6], [3.6, -8.4], [2.2, -11.4], [.7, -9.2], [-.8, -11.8], [-2.3, -8.8], [-3.7, -11], [-5, -9]], .4, 0x3a1238).ext([0, 0, -.16], [[-3.6, 0], [3.6, 0], [3.8, -1.1], [-3.8, -1.1]], .5, VIO, em());
        g.orb = new Geo(); g.orb.sph([0, 0, 0], 1.15, 0xf3e2ff, em()).tor([0, 0, 0], 1.9, .16, VIO, em({ r: [.4, .5, 0] })).tor([0, 0, 0], 1.9, .16, 0xff2bd6, em({ r: [2, -.6, 0] }));
      },
      post: function (b, s) {
        var t = s.t || 0, k = .7 + .15 * sin(t * 6) + (s.wind || 0) * 1.1;
        b.cape = mm(b.chest, trs(-2.7, 7.6, 0, PI / 2, sin(t * 3) * .04, .2 + sin(t * 4) * .07 + .25 * (s.move || 0)));
        b.orb = mm(trs(b.hR[0] + 1.2, b.hR[1] + 2.3 + sin(t * 3) * .25, b.hR[2], t * 2, t * 1.3, 0), [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]);
      } });
  });
})();
