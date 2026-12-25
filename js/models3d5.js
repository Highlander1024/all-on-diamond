/* Florian: Lehrer und Endgegner des Tutorials, Verkäufer im Upgrade-Shop. Eigene Figur: Flammenfrisur und Kampfpanzer eines stolzen Kriegers,
   markante Nase, überhebliches Lächeln, geflickte Kutte und rote Schuhe eines gescheiterten Zauberers. Modell „florian“ (Boss-Gerüst aus models3d.js). */
(function () {
  'use strict';
  var L3 = window.L3; if (!L3 || !L3.mk || !L3.mk.boss) return;
  var K = L3.kit, Geo = K.Geo, trs = K.trs, mm = K.mm, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var SKIN = 0xd9a47e, SKD = 0xa8714f, HAIR = 0x15121f, HAIR2 = 0x3b2a6e, SUIT = 0x22357e, BONE = 0xb4ad9f, OCHRE = 0xe0a02c, ROBE = 0x221c30, VIO = 0xb45aff, RED = 0xd6203a, WHITE = 0xcfd0dc, INK = 0x0d0b14;
  function em(o) { var r = { e: 1 }; for (var k in o) r[k] = o[k]; return r; }
  function head(h) { // stolzes, menschliches Gesicht (Rojhat 25.12.: weniger hässlich, menschlicher); nur Nase und Schatten erinnern noch an den Zauberer
    var i, a, r;
    h.limb([.55, .75, 0], [1.05, .3, 0], 1.62, 1.12, SKIN, { s: [1, 1, 1] }).sph([1.5, -.2, 0], .7, SKIN, { s: [.8, .75, 1.1] }); // Kiefer und Kinn
    for (i = -1; i < 2; i += 2) {
      h.sph([-.05, 1.75, i * 2.02], .56, SKIN, { s: [.8, 1.2, .5] }); // Ohren
      h.sph([1.12, 1.3, i * .98], .9, SKIN, { s: [.85, .75, .95] }); // Wangenknochen
      h.sph([1.8, 1.98, i * .82], .56, 0xe9e6f2, { s: [.5, .62, 1.05], e: .2 }).sph([2.03, 1.98, i * .76], .34, 0x5a2a9a, { s: [.4, 1, .9], e: .4 }).sph([2.14, 1.98, i * .75], .17, INK, { s: [.4, 1, 1] }); // Augen mit violetter Iris
      h.box([2.0, 2.3, i * .84], .16, .06, .56, INK, { r: [i * -.12, 0, i * -.18], b: .5 }); // Lidstrich: leicht zusammengekniffen
      h.box([2.0, 2.78, i * .92], .2, .13, .64, HAIR, { r: [i * -.16, 0, i * -.3], b: .6 }); // schmale, stolze Brauen
      
    }
    h.limb([1.98, 2.25, 0], [2.46, 1.42, 0], .17, .27, SKIN).sph([2.44, 1.3, 0], .3, SKIN, { s: [.95, .8, 1.1] }); // gerade, etwas markante Nase
    h.limb([2.12, .5, -.55], [2.24, .47, .1], .05, .09, 0x5a2026).limb([2.24, .47, .1], [2.05, .74, .78], .09, .04, 0x5a2026).limb([2.1, .27, -.3], [2.1, .27, .32], .1, .1, 0xc08068); // schiefes, überhebliches Lächeln
    // Haaransatz als Spitze, dahinter die Flammenfrisur (kürzer und geschlossener als früher)
    h.sph([.25, 3.0, 0], 1.98, SKIN, { s: [.95, .72, .98] }).cone([1.5, 4.0, 0], .55, 1.35, HAIR, { r: [0, -2.2, 0], n: 7 });
    h.sph([-.55, 3.05, 0], 2.22, HAIR, { s: [.98, 1, 1.03] });
    h.cone([-.35, 3.7, 0], 1.6, 5.4, HAIR, { r: [0, .1, 0], n: 8 }).cone([.05, 3.9, 0], .95, 4.4, HAIR2, { r: [0, .04, 0], n: 7 });
    for (i = 0; i < 7; i++) { a = i / 7 * PI * 2 + .45; r = 1.05; h.cone([-.45 + cos(a) * r, 3.5, sin(a) * r], 1.0, 4.1 + (i % 2) * .6, i % 3 ? HAIR : HAIR2, { r: [0, .1 - cos(a) * .14, sin(a) * .24], n: 7 }); }
    for (i = 0; i < 9; i++) { a = i / 8 * PI * 1.46 + PI * .27; r = 1.7; h.cone([-.5 + cos(a) * r, 2.9, sin(a) * r], .85, 3.1 + (i % 2) * .45, i % 4 === 2 ? HAIR2 : HAIR, { r: [0, .1 - cos(a) * .3, sin(a) * .42], n: 7 }); }
    for (i = -1; i < 2; i += 2) h.box([.45, 2.0, i * 1.92], .5, .95, .16, HAIR, { b: .5 }); // Koteletten
    for (i = 0; i < h.v.length; i += 12) for (a = 0; a < 3; a++) h.v[i + a] *= 1.16; // Kopf etwas größer: Gesicht bleibt im Spiel lesbar
  }
  L3.def('florian', function () {
    return L3.mk.boss({ sc: 1.5, skin: SKIN, top: SUIT, sleeve: ROBE, fore: ROBE, pants: SUIT, shin: SUIT, boots: RED, glove: WHITE, arm: 1.12, leg: 1.2, fat: 1.05,
      dim: { hipY: 11.6, th: 5.8, sh: 5.8, shW: 3.9, hipW: 1.6, shY: 6.5, nk: 8.6, ua: 5.1, fa: 5.1 },
      fn: function (g) {
        var i, j, z, c = g.chest; head(g.head);
        // Kampfpanzer: Brustplatte in Knochenweiß, Bauchlamellen und ausladende Schulterflügel in Ocker
        c.lathe([.12, 1.9, 0], [[0, 0], [2.75, 0], [3.2, 1.6], [3.35, 4.2], [2.8, 6], [1.5, 6.7], [0, 6.7]], 14, BONE, { s: [.84, 1, 1.16], m: .25 });
        for (i = -1; i < 2; i += 2) {
          c.box([2.2, 5.35, i * 1.4], .62, 1.0, 1.25, BONE, { b: .75, m: .25, r: [0, .1, 0] });
          c.sph([0, 7.0, i * 2.6], 1.7, BONE, { s: [1, .55, 1.1], m: .25 });
          c.limb([0, 7.2, i * 3.5], [0, 7.5, i * 6.1], 1.65, .95, OCHRE, { m: .35 }).limb([0, 7.5, i * 6.1], [0, 8.1, i * 7.3], .95, .2, OCHRE, { m: .35 });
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
          g['ha' + k].box([.35, -.75, 0], .62, .75, .95, WHITE, { b: .5 }).box([.7, -.35, -z * .95], .55, .32, .3, WHITE, { b: .6 }); for (j = -1.5; j < 2; j++) g['ha' + k].box([.72, -1.35, j * .46], .5, .34, .2, WHITE, { b: .6 });
          g['sh' + k].cyl([0, -5, 0], 1.05, 1.35, 2.6, WHITE, { m: .1 }).tor([0, -2.4, 0], 1.28, .2, OCHRE, { m: .6 });
          g['ft' + k].cone([1.9, -.95, 0], .85, 1.7, RED, { r: [0, -1.45, 0] }).box([.5, -.1, 0], 1.0, .2, .95, OCHRE, { m: .6, b: .5 }); // spitze rote Stiefel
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
