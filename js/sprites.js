/* 10/24 SURVIVOR – Neon Terminal
 * sprites.js – all pixel graphics generated procedurally on offscreen canvases.
 * Exposes only window.SPR (see SPEC.md). No modules, no libraries.
 */
(function () {
  'use strict';
  var TX = window.I18N ? window.I18N.t : function (t) { return t; }; // Schilder in der gewählten Sprache (js/i18n.js)

  var DOC = document;
  var OUT = '#07060c'; // outline colour

  /* ------------------------------------------------------------------ *
   * helpers
   * ------------------------------------------------------------------ */
  function mk(w, h) {
    var c = DOC.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function gx(c) {
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return g;
  }
  function hexRGB(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, y) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return h >>> 0;
  }

  // drawing primitives bound to a context
  function painter(g) {
    var P = {
      g: g,
      R: function (x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); },
      P: function (x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); },
      L: function (x0, y0, x1, y1, c) { // bresenham
        g.fillStyle = c;
        x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
        var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
        var dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
        var err = dx + dy;
        for (var i = 0; i < 400; i++) {
          g.fillRect(x0, y0, 1, 1);
          if (x0 === x1 && y0 === y1) break;
          var e2 = 2 * err;
          if (e2 >= dy) { err += dy; x0 += sx; }
          if (e2 <= dx) { err += dx; y0 += sy; }
        }
      },
      E: function (cx, cy, rx, ry, c) { // filled ellipse, pixel centres
        g.fillStyle = c;
        for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
            if (dx * dx + dy * dy <= 1.0) g.fillRect(x, y, 1, 1);
          }
        }
      },
      O: function (cx, cy, rx, ry, c) { // ellipse ring, 1px
        g.fillStyle = c;
        for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            var dx = (x + 0.5 - cx), dy = (y + 0.5 - cy);
            var a = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
            var b = (dx * dx) / ((rx - 1) * (rx - 1)) + (dy * dy) / ((ry - 1) * (ry - 1));
            if (a <= 1 && b > 1) g.fillRect(x, y, 1, 1);
          }
        }
      }
    };
    return P;
  }

  // pixel map (array of strings) + palette -> canvas
  function fromMap(rows, pal, w, h) {
    h = h || rows.length;
    w = w || rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var c = mk(w, h), g = gx(c);
    for (var y = 0; y < h && y < rows.length; y++) {
      var r = rows[y];
      for (var x = 0; x < w && x < r.length; x++) {
        var col = pal[r[x]];
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    }
    return c;
  }

  // 1px dark outline on transparent pixels next to opaque ones (in place)
  function outline(c, col) {
    var w = c.width, h = c.height, g = c.getContext('2d');
    var d = g.getImageData(0, 0, w, h), s = d.data;
    var src = new Uint8ClampedArray(s);
    var rgb = hexRGB(col || OUT);
    function op(x, y) { return x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 90; }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (src[i + 3] > 90) continue;
        if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) {
          s[i] = rgb[0]; s[i + 1] = rgb[1]; s[i + 2] = rgb[2]; s[i + 3] = 255;
        }
      }
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  function flipC(c) {
    var o = mk(c.width, c.height), g = gx(o);
    g.translate(c.width, 0); g.scale(-1, 1);
    g.drawImage(c, 0, 0);
    return o;
  }
  function whiteC(c) {
    var o = mk(c.width, c.height), g = gx(o);
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    return o;
  }

  /* ------------------------------------------------------------------ *
   * 3x5 pixel font
   * ------------------------------------------------------------------ */
  var FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
    '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001110', '/': '001001010100100', ' ': '000000000000000',
    '.': '000000000000010', '-': '000000111000000', '!': '010010010000010', ':': '000010000010000',
    '>': '100010001010100', '+': '000010111010000'
  };
  function textW(str) { return Math.max(0, str.length * 4 - 1); }
  function drawText(g, str, x, y, col) {
    g.fillStyle = col;
    str = String(str).toUpperCase();
    for (var i = 0; i < str.length; i++) {
      var f = FONT[str[i]] || FONT[' '];
      for (var b = 0; b < 15; b++) {
        if (f[b] === '1') g.fillRect(x + i * 4 + (b % 3), y + ((b / 3) | 0), 1, 1);
      }
    }
  }
  // neon text with prebaked pixel halo
  function neonText(g, str, x, y, col, glow) {
    g.save();
    g.globalAlpha = 0.28;
    var offs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]];
    for (var k = 0; k < offs.length; k++) drawText(g, str, x + offs[k][0], y + offs[k][1], glow || col);
    g.globalAlpha = 0.12;
    drawText(g, str, x - 2, y, glow || col); drawText(g, str, x + 2, y, glow || col);
    drawText(g, str, x, y - 2, glow || col); drawText(g, str, x, y + 2, glow || col);
    g.restore();
    drawText(g, str, x, y, col);
  }
  function textCanvas(str, col) {
    str = String(str);
    var c = mk(Math.max(1, textW(str)), 5);
    drawText(gx(c), str, 0, 0, col || '#ffffff');
    return c;
  }

  /* ------------------------------------------------------------------ *
   * cache / registry
   * ------------------------------------------------------------------ */
  var CACHE = {};
  function reg(name, frames) {
    var fl = frames.map(flipC), wh = frames.map(whiteC);
    CACHE[name] = { f: frames, fl: fl, w: wh, wf: wh.map(flipC) };
  }
  var PLACEHOLDER = (function () {
    var c = mk(8, 8), g = gx(c);
    g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 8, 8);
    g.fillStyle = '#000000'; g.fillRect(0, 0, 4, 4); g.fillRect(4, 4, 4, 4);
    return c;
  })();

  /* ------------------------------------------------------------------ *
   * Apu (14x20, 2 run frames)
   * ------------------------------------------------------------------ */
  var PAL_APU = {
    h: '#1b1522', H: '#3b2f4c', s: '#d9a27a', S: '#a8714f', e: '#101018',
    b: '#5e4234', y: '#f5d000', Y: '#b89800', j: '#16161e', J: '#34344a',
    c: '#00eaff', m: '#ff2bd6', g: '#3e3e4e', p: '#22263a', P: '#121522', o: '#0b0b10', G: '#f5d000'
  };
  var APU_UP = [
    '......hhhh....',
    '.....hHhhhh...',
    '....hhhhhHhh..',
    '....hhhhssss..',
    '....hhSssesss.',
    '.....hSsssss..',
    '....yySbbbbs..',
    '...yyyyybbb...',
    '...Yyyyyyyy...',
    '..jjJjjjcjjj..',
    '..mjJjjjcjjj..',
    '..jjJjjjcjss..',
    '..jgggGgggss..'
  ];
  function apuFrames() {
    var f0 = ['..............'].concat(APU_UP, [
      '...pppppppp...',
      '...ppPp.ppP...',
      '..ppP....ppP..',
      '..ppP.....ppP.',
      '.ooo......oooo',
      '..............'
    ]);
    var f1 = ['..............', '..............'].concat(APU_UP, [
      '....pppppp....',
      '....ppPpP.....',
      '....ppPpP.....',
      '....oooooo....',
      '..............'
    ]);
    // paint trims on the collar edge after outline: keep simple
    return [f0, f1].map(function (m) { return outline(fromMap(m, PAL_APU, 14, 20)); });
  }

  /* ------------------------------------------------------------------ *
   * enemies
   * ------------------------------------------------------------------ */
  var PAL_DRONE = { g: '#8a93a8', d: '#252c3c', D: '#3d4760', c: '#00eaff', w: '#e8ffff', r: '#ff3355', G: '#5a6070', m: '#ff2bd6', M: '#ffd0f8' };
  var MAPS = {
    drone: [[
      '..........',
      'gggg..gggg',
      '...g..g...',
      '..dddddd..',
      '.dDDDccDd.',
      '.dDDcwwcd.',
      '..dddddd..',
      '...r..r...'
    ], [
      '..........',
      '.gg....gg.',
      '...g..g...',
      '..dddddd..',
      '.dDDDccDd.',
      '.dDDcwwcd.',
      '..dddddd..',
      '...d..d...'
    ]],
    tdrone: [[
      '.ggg...ggg.',
      '...g...g...',
      '..dddddd...',
      '.dDDDDDDd..',
      '.dDDccDDGGG',
      '.dDcwwcDd..',
      '..dddddd...',
      '...r...r...',
      '...........'
    ], [
      'gg.......gg',
      '...g...g...',
      '..dddddd...',
      '.dDDDDDDd..',
      '.dDDccDDGGM',
      '.dDcwwcDd.m',
      '..dddddd...',
      '...d...d...',
      '...........'
    ]],
    junkie: [[
      '...hhh...',
      '..hHHHh..',
      '..hzLzL..',
      '..hzzzz..',
      '...ZvZ...',
      '.hhHHHhh.',
      '.hHvHHhz.',
      'z.hHHvh..',
      '..hhHhh..',
      '..pp.pp..',
      '..pp.pp..',
      '..oo..pp.',
      '......oo.'
    ], [
      '.........',
      '...hhh...',
      '..hHHHh..',
      '..hzLzL..',
      '..hzzzz..',
      '...ZvZ...',
      '.hhHHHhh.',
      'zhHHvHhh.',
      '..hvHHhhz',
      '..hhHhh..',
      '..pp.pp..',
      '.pp...oo.',
      '.oo......'
    ]],
    cyborg: [[
      '...hhhh...',
      '..hHHHHh..',
      '..HHHHHHh.',
      '..HHvvvVv.',
      '..hHHHHHh.',
      '...mmmmm..',
      '.AAuuuuAA.',
      '.AuuUUuuA.',
      '.muuUbuum.',
      '.muuUUuum.',
      '..uuuuuu..',
      '..ll..ll..',
      '..ll..ll..',
      '..ll..ll..',
      '..LL..LL..',
      '.LLL..LLLL'
    ], [
      '...hhhh...',
      '..hHHHHh..',
      '..HHHHHHh.',
      '..HHVvvvv.',
      '..hHHHHHh.',
      '...mmmmm..',
      '.AAuuuuAA.',
      '.AuuUUuuA.',
      '.muuUbuum.',
      '.muuUUuum.',
      '..uuuuuu..',
      '..ll..ll..',
      '..ll...ll.',
      '.ll....ll.',
      '.LL....LL.',
      'LLL....LLL'
    ]],
    bag: [[
      '....kkkk....',
      '....k..k....',
      '.bbbbbbbbbb.',
      '.bBBBBBBBBb.',
      '.bBBwwwwBBb.',
      '.bBwwwrRwBb.',
      '.bBBwwwwBBb.',
      '.yyyyyyyyyy.',
      '.bBBBcBBBBb.',
      '.bbbbbbbbbb.',
      '..oo....oo..',
      '..oo....oo..'
    ], [
      '............',
      '....kkkk....',
      '....k..k....',
      '.bbbbbbbbbb.',
      '.bBBBBBBBBb.',
      '.bBBwwwwBBb.',
      '.bBBwwwrRBb.',
      '.yyyyyyyyyy.',
      '.bBBBBcBBBb.',
      '.bbbbbbbbbb.',
      '.oo......oo.',
      '.oo......oo.'
    ]],
    mech: [[
      '..................',
      '......hhhhhh......',
      '.....hHHHHHHh.....',
      '.....hHHHcccc.....',
      '.....hHHHHHHh.....',
      '..aaAhHHHHHHhAaa..',
      '.aAAAUUUUUUUUAAAa.',
      '.aAyAUUykykUUAyAa.',
      '.aAAAUUUUUUUUAAAa.',
      '.ggggaUUrrUUagggg.',
      '.ggggaUUUUUUagggg.',
      '..g..uUUUUUUu..g..',
      '.....uuuuuuuu.....',
      '....LLL....LLL....',
      '....LlL....LlL....',
      '....LLL....LLL....',
      '....lLL....lLL....',
      '...LLLLL..LLLLL...',
      '...ooooo..ooooo...',
      '..................'
    ], [
      '..................',
      '..................',
      '......hhhhhh......',
      '.....hHHHHHHh.....',
      '.....hHHHcccc.....',
      '..aaAhHHHHHHhAaa..',
      '.aAAAUUUUUUUUAAAa.',
      '.aAyAUUykykUUAyAa.',
      '.aAAAUUUUUUUUAAAa.',
      '.ggggaUUrrUUaggggm',
      '.ggggaUUUUUUaggggM',
      '..g..uUUUUUUu..g..',
      '.....uuuuuuuu.....',
      '....LLL....LLL....',
      '....LlL....LlL....',
      '...LLL.....LLL....',
      '...lLL.....lLL....',
      '..LLLLL...LLLLL...',
      '..ooooo...ooooo...',
      '..................'
    ]]
  };
  var PALS = {
    drone: PAL_DRONE, tdrone: PAL_DRONE,
    junkie: { h: '#22302a', H: '#35493c', z: '#86b070', Z: '#5a7e4a', L: '#b6ff5a', v: '#7dff3a', p: '#2a2a26', o: '#121210' },
    cyborg: { H: '#55607a', h: '#323a4e', v: '#ff2bd6', V: '#ffb0f2', m: '#7a849c', A: '#6a7590', u: '#1e2a46', U: '#2e3d64', b: '#f5d000', l: '#1a2034', L: '#0c0f18' },
    bag: { b: '#1c2640', B: '#2f3e64', k: '#7a8098', w: '#080b14', r: '#ff2bd6', R: '#ffd6f8', y: '#f5d000', o: '#3a3a46', c: '#00eaff' },
    mech: { H: '#56617a', h: '#353d52', c: '#00eaff', A: '#66718a', a: '#3c4458', U: '#2c3650', u: '#1c2436', y: '#f5d000', k: '#121212', g: '#7a849c', r: '#ff3355', L: '#3c4458', l: '#262d3e', o: '#12161f', m: '#ff2bd6', M: '#ffd0f8' }
  };
  var SIZES = { drone: [10, 8], tdrone: [11, 9], junkie: [9, 13], cyborg: [10, 16], bag: [12, 12], mech: [18, 20] };
  function enemyFrames(name) {
    var s = SIZES[name];
    return MAPS[name].map(function (m) { return outline(fromMap(m, PALS[name], s[0], s[1])); });
  }

  /* ------------------------------------------------------------------ *
   * Bosses "BjörN" (cyber-viking), 4 versions
   * ------------------------------------------------------------------ */
  var BJ = [
    { name: 'titan', arm: '#c4561a', dark: '#7a3010', hi: '#ff8a3d', helm: '#5c6272', helmHi: '#8a92a6', beard: '#e0a040', beardD: '#a06a20', visor: '#00eaff', core: '#ffd23d', coreHi: '#ffffff' },
    { name: 'exe', arm: '#8a1a7a', dark: '#46093f', hi: '#ff2bd6', helm: '#2c1c3c', helmHi: '#54386e', beard: '#ff7ae8', beardD: '#b03aa0', visor: '#00eaff', core: '#00eaff', coreHi: '#ffffff' },
    { name: 'turbo', arm: '#2a8a2a', dark: '#145014', hi: '#7dff4a', helm: '#24302a', helmHi: '#46584c', beard: '#b6ff6a', beardD: '#5aa030', visor: '#ff2bd6', core: '#d6ff3a', coreHi: '#ffffff' },
    { name: 'mega', arm: '#a01820', dark: '#560a10', hi: '#ff4a4a', helm: '#34343e', helmHi: '#60606e', beard: '#d8d8e0', beardD: '#8a8a96', visor: '#f5d000', core: '#ff2bd6', coreHi: '#ffe0fa' }
  ];
  var BONE = '#e8dcc0', BONE_D = '#a89878';

  function bjorn(v, f) {
    var C = BJ[v];
    var big = v === 3;
    var W = big ? 30 : 24, H = big ? 30 : 26;
    var c = mk(W, H), g = gx(c), p = painter(g);
    var R = p.R, P = p.P;
    var cx = W >> 1;
    var bob = f ? 1 : 0;
    var hw = v === 2 ? 4 : (big ? 6 : 5);          // helmet half width
    var bh = [8, 7, 5, 10][v];                       // body half width
    var helmY = (big ? 5 : 4) + bob;
    var bodyY = helmY + 8;
    var legY = H - 6;

    // --- thrusters (turbo, behind body)
    if (v === 2) {
      var tx = cx - bh - 3;
      R(tx, bodyY - 1, 3, 9, '#3a4a40'); R(tx + 1, bodyY - 1, 1, 9, '#5a7060');
      R(tx - 1, bodyY + 1, 1, 2, '#7dff4a'); R(tx - 1, bodyY + 5, 1, 2, '#7dff4a');
      var fl = f ? 4 : 2;
      for (var i = 0; i < fl; i++) {
        P(tx - 2 - i, bodyY + 1 + (i & 1), i < 1 ? '#ffffff' : (i < 3 ? '#f5d000' : '#ff7a1a'));
        P(tx - 2 - i, bodyY + 5 + ((i + 1) & 1), i < 1 ? '#ffffff' : (i < 3 ? '#00eaff' : '#ff2bd6'));
      }
    }

    // --- legs
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    var lw = v === 2 ? 3 : 4;
    R(cx - 5, legY + l0, lw, 6 - l0 - 1, C.dark); R(cx - 5, legY + 4, lw + 1, 2, '#141418');
    R(cx + 1, legY + l1, lw, 6 - l1 - 1, C.dark); R(cx + 1, legY + 4, lw + 1, 2, '#141418');
    P(cx - 4, legY + 1 + l0, C.hi); P(cx + 2, legY + 1 + l1, C.hi);

    // --- body / armour
    var bTop = bodyY, bBot = legY + 1;
    R(cx - bh, bTop + 1, bh * 2, bBot - bTop - 1, C.arm);
    R(cx - bh + 1, bTop, bh * 2 - 2, 1, C.arm);
    R(cx - bh, bBot - 2, bh * 2, 2, C.dark);               // belt shade
    R(cx - bh, bTop + 1, 1, bBot - bTop - 1, C.dark);      // back shade
    R(cx - bh + 1, bTop + 1, bh * 2 - 3, 1, C.hi);         // top highlight
    R(cx - bh + 2, bBot - 3, bh * 2 - 4, 1, '#26262e');    // belt
    P(cx, bBot - 3, '#f5d000');

    // luggage plating (titan)
    if (v === 0) {
      R(cx - 7, bTop + 3, 5, 4, '#2a3550'); R(cx - 7, bTop + 3, 5, 1, '#43527a'); P(cx - 5, bTop + 2, '#7a8098');
      R(cx + 3, bTop + 4, 4, 4, '#3a2a50'); R(cx + 3, bTop + 4, 4, 1, '#5a4478'); P(cx + 4, bTop + 3, '#7a8098');
      P(cx - 3, bTop + 5, '#f5d000'); P(cx + 7, bTop + 6, '#f5d000');
      R(cx - bh, bTop + 8, bh * 2, 1, '#f5d000');           // strap
      R(cx - bh + 1, bTop + 8, 1, 1, '#141418'); R(cx + bh - 2, bTop + 8, 1, 1, '#141418');
    }

    // core (glowing)
    var coreY = bTop + (v === 0 ? 4 : 3), coreX = cx - 1;
    if (v === 0) coreX = cx - 1;
    R(coreX - 1, coreY - 1, 4, 4, C.dark);
    R(coreX, coreY, 2, 2, f ? C.coreHi : C.core);
    P(coreX - 1, coreY, C.core); P(coreX + 2, coreY + 1, C.core);
    if (v !== 0) { P(coreX, coreY - 1, C.core); P(coreX + 1, coreY + 2, C.core); }

    // --- shoulders / arms
    var aw = v === 2 ? 2 : 3;
    var sy = bTop - 1;
    R(cx - bh - aw, sy, aw + 2, 4, C.hi); R(cx - bh - aw, sy + 3, aw + 2, 1, C.dark);
    R(cx + bh - 2, sy, aw + 2, 4, C.hi); R(cx + bh - 2, sy + 3, aw + 2, 1, C.dark);
    R(cx - bh - aw, sy + 4, aw, 6, C.dark);                 // back arm
    R(cx + bh, sy + 4, aw, 6 - bob, C.arm);                 // front arm
    R(cx + bh - 1, sy + 9 - bob, aw + 2, 3, '#5c6272');     // fist / gauntlet
    P(cx + bh + aw, sy + 10 - bob, C.hi);
    R(cx - bh - aw - 1, sy + 9, aw + 1, 3, '#3c4050');

    if (big) { // shoulder cannons
      R(cx - bh - 4, sy - 4, 7, 4, '#4a4a58'); R(cx - bh - 4, sy - 4, 7, 1, '#7a7a8a');
      R(cx + bh - 3, sy - 4, 7, 4, '#4a4a58'); R(cx + bh - 3, sy - 4, 7, 1, '#7a7a8a');
      R(cx + bh + 4, sy - 3, 3, 2, '#2a2a34');
      P(cx + bh + 6, sy - 3, f ? '#ffffff' : C.core); P(cx + bh + 6, sy - 2, C.core);
      R(cx - bh + 3, sy - 3, 2, 2, '#2a2a34'); P(cx - bh + 3, sy - 3, C.core);
      P(cx - bh - 2, sy - 2, C.visor); P(cx + bh - 1, sy - 2, C.visor);
    }

    // --- beard (over chest)
    var bdY = helmY + 6;
    var bdL = cx - (big ? 4 : 3), bdR = cx + hw + (v === 2 ? 0 : 1);
    R(bdL, bdY, bdR - bdL, 4, C.beard);
    R(bdL + 1, bdY + 4, bdR - bdL - 2, 2, C.beard);
    R(bdL + 2, bdY + 6, 2, 2, C.beard); R(bdR - 4, bdY + 6, 2, 2 + (big ? 1 : 0), C.beard); // braids
    P(bdL + 2, bdY + 8, C.beardD); P(bdR - 4, bdY + 8 + (big ? 1 : 0), C.beardD);
    for (var bx = bdL; bx < bdR; bx += 2) P(bx, bdY + 2, C.beardD);
    R(bdL, bdY + 3, 1, 2, C.beardD);
    // mouth slit
    R(bdR - 4, bdY + 1, 3, 1, '#1a0f0a');

    // --- helmet
    R(cx - hw, helmY + 1, hw * 2 + 1, 5, C.helm);
    R(cx - hw + 1, helmY, hw * 2 - 1, 1, C.helm);
    R(cx - hw + 2, helmY - 1, hw * 2 - 3, 1, C.helm);
    R(cx - hw + 2, helmY, hw, 1, C.helmHi);
    R(cx - hw + 1, helmY + 1, 2, 1, C.helmHi);
    R(cx - hw, helmY + 5, 1, 2, C.helm);                     // cheek guard back
    R(cx - 1, helmY - 1, 1, 6, C.helmHi);                    // crest ridge
    // visor (faces right)
    R(cx - 1, helmY + 3, hw + 3, 2, '#0a0a12');
    R(cx, helmY + 3, hw + 2, 1, C.visor);
    P(cx + hw + 1, helmY + 4, C.visor);
    if (f) P(cx + 2, helmY + 3, '#ffffff'); else P(cx + hw, helmY + 3, '#ffffff');
    // rivets
    P(cx - hw + 1, helmY + 4, C.helmHi);

    // --- horns
    function horn(x, y, dir, len, rise) {
      for (var k = 0; k < len; k++) {
        var hx = x + dir * k, hy = y - Math.round((k * k) * rise / (len * len) * len) / 1;
        hy = y - Math.round(rise * (k / len) * (k / len) * 1.6 + k * 0.4);
        P(hx, hy, k >= len - 1 ? '#ffffff' : BONE);
        P(hx, hy + 1, BONE_D);
      }
    }
    if (v === 2) { // swept-back horns
      for (var k2 = 0; k2 < 6; k2++) { P(cx - hw - k2, helmY + 1 - (k2 >> 1), BONE); P(cx - hw - k2, helmY + 2 - (k2 >> 1), BONE_D); }
      P(cx - hw - 6, helmY - 2, '#ffffff');
      for (var k3 = 0; k3 < 4; k3++) { P(cx + hw - 1 - k3, helmY - 1 - k3, BONE); P(cx + hw - k3, helmY - 1 - k3, BONE_D); }
    } else {
      horn(cx - hw - 1, helmY + 2, -1, big ? 5 : 4, big ? 5 : 4);
      horn(cx + hw + 1, helmY + 2, 1, big ? 5 : 4, big ? 5 : 4);
      if (big) { // extra pair
        for (var k4 = 0; k4 < 4; k4++) {
          P(cx - 3 - (k4 >> 1), helmY - 2 - k4, BONE); P(cx - 2 - (k4 >> 1), helmY - 2 - k4, BONE_D);
          P(cx + 2 + (k4 >> 1), helmY - 2 - k4, BONE); P(cx + 3 + (k4 >> 1), helmY - 2 - k4, BONE_D);
        }
        P(cx - 4, helmY - 6, '#ffffff'); P(cx + 3, helmY - 6, '#ffffff');
      }
    }
    if (v === 1) { // neon-wired horn tips
      P(cx - hw - 4, helmY - 3, C.hi); P(cx + hw + 4, helmY - 3, C.hi);
    }

    outline(c);

    // glitch post-process for BjörN.EXE
    if (v === 1) {
      var d = g.getImageData(0, 0, W, H), s = d.data, src = new Uint8ClampedArray(s);
      var r = rng(91 + f * 17);
      var rowsShift = f ? [3, 4, 11, 17, 18] : [6, 7, 13, 20];
      for (var ri = 0; ri < rowsShift.length; ri++) {
        var y = rowsShift[ri], sh = (r() < 0.5 ? -1 : 1) * (1 + ((r() * 2) | 0));
        for (var x = 0; x < W; x++) {
          var sx = x - sh, di = (y * W + x) * 4;
          if (sx < 0 || sx >= W) { s[di + 3] = 0; continue; }
          var si = (y * W + sx) * 4;
          s[di] = src[si]; s[di + 1] = src[si + 1]; s[di + 2] = src[si + 2]; s[di + 3] = src[si + 3];
        }
      }
      g.putImageData(d, 0, 0);
      // scan stripes over opaque pixels
      g.globalCompositeOperation = 'source-atop';
      var sy0 = f ? 9 : 15, sy1 = f ? 21 : 5;
      g.fillStyle = 'rgba(0,234,255,0.75)'; g.fillRect(0, sy0, W, 1);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, sy1, W, 1);
      g.globalCompositeOperation = 'source-over';
      // stray glitch pixels / blocks
      for (var q = 0; q < 7; q++) {
        var gx0 = (r() * W) | 0, gy0 = (r() * H) | 0;
        g.fillStyle = q & 1 ? '#00eaff' : '#ff2bd6';
        g.fillRect(gx0, gy0, 1 + ((r() * 3) | 0), 1);
      }
    }
    return c;
  }

  /* ------------------------------------------------------------------ *
   * BjörN Prime – "Tower-Kontrolleur" (Endboss, 34x36)
   * Radar-Schuessel als Krone, Headset, Landebahn-Lichter auf der Ruestung,
   * Umhang, Einweiser-Leuchtstab. enr = Phase 2 (Notfallprotokoll, rot).
   * ------------------------------------------------------------------ */
  var PRIME_PAL = [
    { arm: '#1c3a5a', hi: '#3a78a8', dark: '#0e1e32', trim: '#00eaff', light: '#ffb020', lightHi: '#fff2c0', lightDim: '#5a3a10',
      cape: '#141c30', capeHi: '#26385a', capeLine: '#00eaff', visor: '#7dff4a', helm: '#2a3240', helmHi: '#5a6a80', beacon: '#ff2650', baton: '#ff8a1a', asph: '#20242c' },
    { arm: '#5a1020', hi: '#b02440', dark: '#2a060c', trim: '#ff2bd6', light: '#ff2650', lightHi: '#ffd0d8', lightDim: '#4a0a14',
      cape: '#2a0610', capeHi: '#561020', capeLine: '#ff2650', visor: '#ff2650', helm: '#2c2026', helmHi: '#6a4a56', beacon: '#ffe600', baton: '#ff2650', asph: '#1c1014' }
  ];
  function bjornPrime(f, enr) {
    var C = PRIME_PAL[enr ? 1 : 0];
    var W = 34, H = 36, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E;
    var cx = 17, bob = f ? 1 : 0;
    var helmY = 9 + bob, bodyY = helmY + 9, legY = 29, bh = 9;
    var DISH = '#c8d0dc', DISH_D = '#7a8496', DARK = '#141820';
    var k, y;
    // --- Umhang (hinter dem Koerper, weht nach links)
    for (y = bodyY - 1; y <= H - 2; y++) {
      var dy = y - (bodyY - 1), wav = ((y + f * 2) >> 2) & 1;
      var lx = cx - 8 - Math.round(dy * 0.5) - wav, rx = cx - 1;
      R(lx, y, rx - lx, 1, C.cape);
      P(lx, y, C.capeHi); if (dy > 2) P(lx + 1, y, C.capeHi);
    }
    for (k = cx - 8 - Math.round((H - 2 - bodyY + 1) * 0.5) - 1; k < cx - 1; k += 2) P(k, H - 2, C.capeLine);
    // --- Beine
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(cx - 7, legY + l0, 5, 7 - l0 - 1, C.dark); R(cx - 7, legY + 5, 6, 2, '#101014');
    R(cx + 1, legY + l1, 5, 7 - l1 - 1, C.arm); R(cx + 1, legY + 5, 6, 2, '#101014');
    P(cx - 5, legY + 2 + l0, f ? C.light : C.lightDim); P(cx + 3, legY + 2 + l1, f ? C.lightDim : C.light);
    P(cx + 3, legY + 4 + l1, f ? C.light : C.lightDim);
    // --- hinterer Arm
    R(cx - bh - 3, bodyY + 3, 3, 8, C.dark); R(cx - bh - 4, bodyY + 10, 4, 3, C.helm);
    // --- Rumpf / Panzer
    R(cx - bh, bodyY + 1, bh * 2, legY - bodyY, C.arm);
    R(cx - bh + 1, bodyY, bh * 2 - 2, 1, C.arm);
    R(cx - bh, bodyY + 1, 1, legY - bodyY, C.dark);
    R(cx - bh + 1, bodyY + 1, bh * 2 - 3, 1, C.hi);
    R(cx - bh, legY - 1, bh * 2, 2, C.dark);
    R(cx - bh + 1, legY - 1, bh * 2 - 2, 1, C.trim);                 // Neon-Guertel
    // Landebahn auf der Brust (Asphalt, Mittellinie, Randfeuer – Lauflicht)
    R(cx, bodyY + 2, 7, legY - bodyY - 3, C.asph);
    for (y = bodyY + 2; y < legY - 1; y += 2) {
      var on = (((y >> 1) + f) % 3) === 0;
      P(cx, y, on ? C.lightHi : C.light); P(cx + 6, y, on ? C.lightHi : C.light);
    }
    for (y = bodyY + 3; y < legY - 2; y += 3) P(cx + 3, y, '#e8e8e8');
    R(cx + 1, legY - 2, 5, 1, '#e8e8e8');                              // Schwelle
    // Radar-Kern (gruener Schirm mit Sweep)
    E(cx - 5, bodyY + 6.5, 3.2, 3.2, '#06140a');
    p.O(cx - 5, bodyY + 6.5, 3.6, 3.6, C.visor);
    if (f) L(cx - 5, bodyY + 6, cx - 3, bodyY + 4, C.visor); else L(cx - 5, bodyY + 6, cx - 7, bodyY + 4, C.visor);
    P(cx - 5, bodyY + 6, '#ffffff');
    // Panzerplatten unten
    R(cx - bh + 1, bodyY + 9, 5, 1, C.dark); P(cx - bh + 2, bodyY + 10, C.light);
    // --- Schulterpanzer (gross, mit Hindernisfeuer)
    R(cx - bh - 4, bodyY - 2, 8, 5, C.hi); R(cx - bh - 4, bodyY + 2, 8, 1, C.dark); R(cx - bh - 3, bodyY - 3, 6, 1, C.hi);
    R(cx + bh - 4, bodyY - 2, 8, 5, C.hi); R(cx + bh - 4, bodyY + 2, 8, 1, C.dark); R(cx + bh - 3, bodyY - 3, 6, 1, C.hi);
    R(cx - bh - 3, bodyY, 6, 1, C.trim); R(cx + bh - 3, bodyY, 6, 1, C.trim);
    P(cx - bh, bodyY - 4, f ? '#ffffff' : C.beacon); P(cx + bh, bodyY - 4, f ? C.beacon : '#ffffff');
    // --- vorderer Arm + Einweiser-Leuchtstab
    R(cx + bh, bodyY + 3, 3, 7 - bob, C.arm); R(cx + bh, bodyY + 3, 1, 7 - bob, C.dark);
    R(cx + bh - 1, bodyY + 9 - bob, 5, 3, C.helm); P(cx + bh + 3, bodyY + 9 - bob, C.helmHi);
    var bx0 = cx + bh + 2, by0 = bodyY + 10 - bob, bx1 = cx + bh + 7, by1 = bodyY + 1 - bob - (f ? 1 : 0);
    L(bx0, by0, bx1, by1, C.baton); L(bx0 + 1, by0, bx1 + 1, by1, C.baton);
    P(bx1, by1, C.lightHi); P(bx1 + 1, by1, C.lightHi);
    // --- Bart
    var bdY = helmY + 7;
    R(cx - 3, bdY, 10, 3, '#c8d0dc'); R(cx - 2, bdY + 3, 8, 1, '#c8d0dc');
    R(cx - 2, bdY + 4, 2, 2, '#c8d0dc'); R(cx + 4, bdY + 4, 2, 2, '#c8d0dc');
    P(cx - 2, bdY + 5, '#8a94a6'); P(cx + 5, bdY + 5, '#8a94a6');
    for (k = cx - 3; k < cx + 7; k += 2) P(k, bdY + 2, '#8a94a6');
    R(cx + 3, bdY + 1, 3, 1, '#1a0f0a');                               // Mund
    // --- Helm
    R(cx - 6, helmY + 1, 13, 6, C.helm);
    R(cx - 5, helmY, 11, 1, C.helm); R(cx - 4, helmY - 1, 9, 1, C.helm);
    R(cx - 4, helmY, 6, 1, C.helmHi); R(cx - 5, helmY + 1, 2, 1, C.helmHi);
    for (k = cx - 4; k <= cx + 5; k += 2) P(k, helmY + 1, ((k + f) & 2) ? C.trim : '#0a0a12');   // Tower-Kanzel-Fenster
    R(cx - 6, helmY + 6, 1, 2, C.helm);
    // Visier (Radar-gruen), nach rechts
    R(cx - 1, helmY + 3, 9, 2, '#0a0a12');
    R(cx, helmY + 3, 8, 1, C.visor); P(cx + 7, helmY + 4, C.visor);
    P(f ? cx + 2 : cx + 5, helmY + 3, '#ffffff');
    // Headset: Muschel, Buegel, Mikro-Arm
    R(cx - 7, helmY + 2, 3, 5, DARK); P(cx - 6, helmY + 3, C.trim); P(cx - 6, helmY + 5, C.trim);
    R(cx - 6, helmY - 1, 1, 3, DARK);
    L(cx - 5, helmY + 7, cx + 6, helmY + 9, '#2a3040');
    P(cx + 7, helmY + 9, f ? C.lightHi : C.light); P(cx + 7, helmY + 8, DARK);
    // Antennen-Hoerner mit Warnfeuer
    for (k = 0; k < 4; k++) { P(cx - 7 - k, helmY + 1 - k - (k >> 1), BONE); P(cx - 7 - k, helmY + 2 - k - (k >> 1), BONE_D); }
    for (k = 0; k < 4; k++) { P(cx + 7 + k, helmY + 1 - k - (k >> 1), BONE); P(cx + 7 + k, helmY + 2 - k - (k >> 1), BONE_D); }
    P(cx - 11, helmY - 4, f ? C.beacon : '#ffffff'); P(cx + 11, helmY - 4, f ? '#ffffff' : C.beacon);
    // --- Radar-Schuessel als Krone (dreht sich: Frame 0 breit, Frame 1 schmal/gekippt)
    R(cx, helmY - 3, 1, 3, DISH_D); R(cx - 1, helmY - 2, 3, 1, DISH_D);
    var dw = f ? 4 : 6, dyT = helmY - 7;
    R(cx - dw, dyT, dw * 2 + 1, 1, '#ffffff');                           // Rand
    R(cx - dw + 1, dyT + 1, dw * 2 - 1, 1, DISH);
    R(cx - dw + 2, dyT + 2, dw * 2 - 3, 1, DISH_D);
    R(cx - 1, dyT + 3, 3, 1, DISH_D);
    R(cx - dw + 2, dyT + 1, 2, 1, '#eef4ff');
    L(cx, dyT, cx + (f ? -1 : 1), dyT - 3, DISH_D); P(cx + (f ? -1 : 1), dyT - 4, f ? C.trim : '#ffffff');   // Speisehorn
    P(cx + (f ? -dw - 2 : dw + 2), dyT - 2, C.trim); P(cx + (f ? -dw - 3 : dw + 3), dyT - 3, C.trim);       // Funkwellen
    outline(c);
    // Phase 2: rote Glitch-Streifen
    if (enr) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,38,80,0.55)'; g.fillRect(0, f ? 14 : 24, W, 1);
      g.fillStyle = 'rgba(255,230,0,0.45)'; g.fillRect(0, f ? 27 : 11, W, 1);
      g.globalCompositeOperation = 'source-over';
    }
    return c;
  }
  // Pixel-Pokal fuer Erfolge (16x16)
  function trophyIcon(locked) {
    var c = mk(16, 16), p = painter(gx(c));
    var G1 = locked ? '#3a3450' : '#ffc21a', G2 = locked ? '#2a2440' : '#b07800', G3 = locked ? '#4a4460' : '#fff2a0';
    p.R(4, 2, 8, 1, G1); p.R(4, 3, 8, 5, G1); p.R(5, 8, 6, 1, G1); p.R(6, 9, 4, 1, G2);
    p.R(7, 10, 2, 2, G2); p.R(5, 12, 6, 1, G1); p.R(4, 13, 8, 2, G2);
    p.R(2, 3, 2, 1, G1); p.R(1, 4, 1, 2, G1); p.R(2, 6, 2, 1, G1);
    p.R(12, 3, 2, 1, G1); p.R(14, 4, 1, 2, G1); p.R(12, 6, 2, 1, G1);
    p.R(5, 3, 1, 4, G3); p.R(10, 3, 1, 4, G2);
    if (!locked) { p.P(8, 4, '#00eaff'); p.R(7, 5, 3, 1, '#00eaff'); p.P(8, 6, '#0a8aa0'); p.P(13, 1, '#ffffff'); }
    else { p.R(7, 4, 2, 3, '#14101e'); }
    return outline(c);
  }

  /* ------------------------------------------------------------------ *
   * pickups
   * ------------------------------------------------------------------ */
  function gem(w, h, cols, f) {
    var c = mk(w, h), g = gx(c);
    var cx = (w - 1) / 2, cy = (h - 1) / 2 - 0.5;
    var hw = (w - 3) / 2, hh = (h - 3) / 2;
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var dx = (x - cx) / hw, dy = (y - cy) / hh;
        if (Math.abs(dx) + Math.abs(dy) > 1.02) continue;
        var col;
        if (y < cy - hh * 0.25) col = cols[2];          // crown
        else if (x < cx) col = cols[1];
        else col = cols[0];
        if (x === Math.round(cx) && y >= cy) col = cols[1];
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = cols[3];
    var spx = f ? Math.round(cx + 1) : Math.round(cx - 1), spy = Math.round(cy - hh * 0.35);
    g.fillRect(spx, spy, 1, 1);
    if (f) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(spx - 1, spy, 1, 1); g.fillRect(spx, spy - 1, 1, 1); }
    return outline(c);
  }
  var PAL_RAMEN = { w: '#ece6d6', W: '#b0a890', r: '#e0303a', y: '#f5d000', k: '#c89a5a', s: '#bfe6ff' };
  var RAMEN = [[
    '.s.....kk...',
    '..s...kk....',
    '.s...kk.....',
    'wwwwwwwwwww.',
    'WwwwwwwwwwW.',
    '.wrrrrrrrw..',
    '.wryyryyrw..',
    '.wrrrrrrrw..',
    '.wwwwwwwww..',
    '..WwwwwwW...',
    '..WWWWWWW...'
  ], [
    '..s....kk...',
    '.s....kk....',
    '..s..kk.....',
    'wwwwwwwwwww.',
    'WwwwwwwwwwW.',
    '.wrrrrrrrw..',
    '.wryyryyrw..',
    '.wrrrrrrrw..',
    '.wwwwwwwww..',
    '..WwwwwwW...',
    '..WWWWWWW...'
  ]];
  var PAL_MAG = { r: '#c81e2a', R: '#ff4a55', w: '#c8cdd8', W: '#ffffff', c: '#00eaff' };
  var MAGNET = [
    '...rrrrrr...',
    '..rRRRRRRr..',
    '.rRrrrrrrRr.',
    '.rRr....rRr.',
    '.rRr....rRr.',
    '.rRr....rRr.',
    '.rRr....rRr.',
    '.wWw....wWw.',
    '.wWw....wWw.',
    '.www....www.',
    '............'
  ];
  var PAL_CORE = { k: '#2a1030', m: '#ff2bd6', M: '#a01a8a', c: '#00eaff', w: '#b8ffff', C: '#ffffff' };
  var CORE = [
    '....kkkk....',
    '..kkmmmmkk..',
    '.kmMMMMMMmk.',
    '.kmMccccMmk.',
    'kmMcwwwwcMmk',
    'kmMcwCCwcMmk',
    'kmMcwCCwcMmk',
    'kmMcwwwwcMmk',
    '.kmMccccMmk.',
    '.kmMMMMMMmk.',
    '..kkmmmmkk..',
    '....kkkk....'
  ];
  function swapChars(rows, a, b) {
    return rows.map(function (r) {
      return r.replace(new RegExp('[' + a + b + ']', 'g'), function (ch) { return ch === a ? b : a; });
    });
  }

  /* ------------------------------------------------------------------ *
   * icons (16x16)
   * ------------------------------------------------------------------ */
  var ICON_IDS = ['katana', 'drone', 'emp', 'nade', 'chain', 'laser', 'kraft', 'ziel', 'ueber', 'linse',
    'takt', 'servo', 'panzer', 'nanit', 'magnet', 'lern', 'heal', 'credits',
    // Rarity-Waffen (Selten / Legendaer / Ultra Turbo Transzendiert)
    'dagger', 'arrow', 'club', 'sling', 'knife', 'rapier',
    'mond', 'axt', 'fluch', 'donner', 'lanze', 'dolch', 'terror', 'stecher',
    'rache', 'darm', 'hass', 'chest', 'vamp'];
  var ICONS = {};
  var CY = '#00eaff', MG = '#ff2bd6', YE = '#f5d000', WH = '#ffffff';

  function drawIcon(id) {
    var c = mk(16, 16), g = gx(c), p = painter(g);
    var R = p.R, P = p.P, L = p.L, E = p.E, O = p.O;
    var i;
    switch (id) {
      case 'katana':
        for (i = 0; i < 9; i++) { P(5 + i, 10 - i, '#e8eef8'); P(6 + i, 10 - i, '#7a8aa0'); }
        P(14, 1, WH); P(14, 2, CY); P(13, 2, CY);
        for (i = 0; i < 9; i += 2) P(6 + i, 11 - i, 'rgba(0,234,255,0.6)');
        P(3, 9, YE); P(4, 10, YE); P(5, 11, YE); P(6, 12, YE);
        P(4, 11, '#2a1a30'); P(3, 12, MG); P(2, 13, '#2a1a30'); P(1, 14, MG); P(3, 13, '#2a1a30'); P(2, 14, '#2a1a30');
        P(0, 15, YE);
        break;
      case 'vamp': // Vampir-Chip: Chip mit Blutstropfen
        R(3, 4, 10, 9, '#2a2236'); R(4, 5, 8, 7, '#3d3552');
        for (i = 4; i <= 11; i += 2) { P(i, 3, '#8a93a8'); P(i, 13, '#8a93a8'); P(2, i + 1, '#8a93a8'); P(13, i + 1, '#8a93a8'); }
        E(8, 9, 2.6, 2.6, '#c8102e'); P(8, 5, '#c8102e'); R(7, 6, 3, 1, '#c8102e'); P(7, 8, '#ff5a6e'); P(7, 9, '#ffb0bc');
        P(5, 6, '#4dff88'); P(11, 11, '#4dff88');
        break;
      case 'drone':
        O(8, 8, 7, 7, 'rgba(0,234,255,0.55)');
        R(5, 6, 6, 4, '#3d4760'); R(6, 7, 4, 2, '#252c3c'); P(8, 7, CY); P(9, 7, WH);
        R(3, 4, 4, 1, '#8a93a8'); R(9, 4, 4, 1, '#8a93a8'); P(5, 5, '#8a93a8'); P(10, 5, '#8a93a8');
        // orbiting blades
        L(0, 9, 2, 7, '#e8eef8'); P(1, 9, '#7a8aa0');
        L(13, 13, 15, 11, '#e8eef8'); P(14, 13, '#7a8aa0');
        P(12, 1, MG); P(13, 2, MG);
        break;
      case 'emp':
        O(8, 8, 7.5, 7.5, CY);
        O(8, 8, 5, 5, 'rgba(0,234,255,0.55)');
        E(8, 8, 3, 3, '#0a3a4a');
        L(9, 5, 7, 8, YE); L(7, 8, 9, 8, YE); L(9, 8, 7, 11, YE);
        P(2, 2, WH); P(13, 13, WH);
        break;
      case 'nade':
        E(8, 10, 5, 5, '#2f6a34'); E(7, 9, 3, 3, '#4a9a4a'); P(6, 8, '#9dff7a');
        R(4, 10, 9, 1, '#1e4422');
        R(6, 3, 4, 3, '#8a93a8'); R(6, 3, 4, 1, '#c8cdd8');
        O(12, 4, 2, 2, YE);
        P(8, 13, MG); P(9, 12, MG); P(10, 13, MG);
        P(3, 1, MG); P(1, 3, MG);
        break;
      case 'chain':
        L(10, 0, 5, 6, YE); L(5, 6, 10, 7, YE); L(10, 7, 4, 15, YE);
        L(11, 0, 6, 6, '#fff6a0'); L(6, 7, 11, 8, CY); L(11, 8, 5, 15, CY);
        P(2, 4, CY); P(13, 11, CY); P(14, 3, WH); P(2, 12, WH);
        break;
      case 'laser':
        R(5, 1, 6, 3, '#6a7488'); R(6, 1, 4, 1, '#aab2c4');
        R(0, 2, 4, 1, CY); R(12, 2, 4, 1, CY); R(0, 1, 4, 1, '#0a6a80'); R(12, 1, 4, 1, '#0a6a80');
        R(7, 4, 3, 10, 'rgba(255,43,214,0.55)'); R(8, 4, 1, 10, '#ffd0f8');
        E(8.5, 14, 5, 1.6, MG); R(7, 13, 3, 1, WH);
        break;
      case 'kraft':
        for (i = 0; i < 8; i++) {
          var a = i * Math.PI / 4, len = i & 1 ? 5 : 7;
          L(8, 8, 8 + Math.round(Math.cos(a) * len), 8 + Math.round(Math.sin(a) * len), i & 1 ? '#ff7a1a' : '#ff3355');
        }
        E(8, 8, 3.2, 3.2, '#ff7a1a'); E(8, 8, 2, 2, YE); P(8, 7, WH);
        break;
      case 'ziel':
        O(8, 8, 6.5, 6.5, '#ff3355');
        R(7, 0, 2, 4, MG); R(7, 12, 2, 4, MG); R(0, 7, 4, 2, MG); R(12, 7, 4, 2, MG);
        R(7, 7, 2, 2, YE); P(7, 7, WH);
        break;
      case 'ueber': // overcharge battery
        R(4, 3, 8, 12, '#2a2a3a'); R(6, 1, 4, 2, '#6a7488');
        R(5, 4, 6, 10, '#141420');
        R(5, 10, 6, 4, MG); R(5, 7, 6, 3, '#c01aa0'); R(5, 5, 6, 2, '#701060');
        L(9, 4, 6, 9, YE); L(6, 9, 10, 9, YE); L(10, 9, 7, 14, YE);
        P(1, 5, CY); P(14, 8, CY); P(2, 11, CY); P(13, 3, WH);
        break;
      case 'linse':
        E(6.5, 6.5, 5, 5, '#0b3c4c'); O(6.5, 6.5, 5.5, 5.5, CY);
        P(4, 4, WH); P(5, 3, WH); P(4, 5, 'rgba(255,255,255,0.6)');
        L(10, 10, 14, 14, '#8a93a8'); L(11, 10, 15, 14, '#5a6070'); L(10, 11, 14, 15, '#5a6070');
        break;
      case 'takt':
        E(8, 8.5, 6.5, 6.5, '#141a28'); O(8, 8.5, 7, 7, CY);
        R(7, 0, 3, 2, '#8a93a8');
        L(8, 8, 8, 4, WH); L(8, 8, 11, 10, YE);
        P(8, 2, '#5a6a80'); P(8, 14, '#5a6a80'); P(2, 8, '#5a6a80'); P(14, 8, '#5a6a80');
        P(13, 2, MG); P(14, 3, MG);
        break;
      case 'servo':
        R(7, 3, 4, 7, '#22263a'); R(7, 3, 4, 1, '#3c4260');
        R(7, 9, 8, 3, '#22263a'); R(11, 9, 4, 1, '#3c4260');
        R(7, 12, 8, 1, CY); R(7, 13, 8, 1, '#0a6a80');
        P(9, 6, YE); P(9, 8, YE);
        R(1, 5, 4, 1, YE); R(0, 8, 5, 1, YE); R(2, 11, 3, 1, YE);
        break;
      case 'panzer':
        R(3, 2, 10, 7, '#3a4a6a');
        for (i = 0; i < 6; i++) R(3 + i, 9 + i, 10 - i * 2, 1, '#3a4a6a');
        R(3, 2, 10, 1, CY); R(3, 2, 1, 7, CY); R(12, 2, 1, 7, '#0a6a80');
        for (i = 0; i < 6; i++) { P(3 + i, 9 + i, CY); P(12 - i, 9 + i, '#0a6a80'); }
        R(5, 4, 3, 4, '#55688e');
        R(7, 6, 2, 5, YE); R(6, 7, 4, 2, YE);
        break;
      case 'nanit':
        // hexagon
        R(5, 1, 6, 1, '#7dff4a'); R(5, 14, 6, 1, '#7dff4a');
        L(4, 2, 1, 7, '#7dff4a'); L(1, 8, 4, 13, '#7dff4a'); L(11, 2, 14, 7, '#7dff4a'); L(14, 8, 11, 13, '#7dff4a');
        E(8, 8, 5, 5.5, '#0e2a14');
        R(7, 4, 2, 8, WH); R(4, 7, 8, 2, WH); R(7, 4, 2, 1, '#b6ff8a');
        P(3, 3, CY); P(12, 12, CY);
        break;
      case 'magnet':
        R(3, 2, 10, 3, '#c81e2a'); R(3, 2, 10, 1, '#ff4a55');
        R(2, 3, 4, 8, '#c81e2a'); R(10, 3, 4, 8, '#c81e2a');
        R(3, 3, 1, 8, '#ff4a55'); R(11, 3, 1, 8, '#ff4a55');
        R(2, 11, 4, 3, '#c8cdd8'); R(10, 11, 4, 3, '#c8cdd8'); P(3, 11, WH); P(11, 11, WH);
        P(7, 13, CY); P(8, 12, CY); P(7, 15, CY); P(8, 14, WH);
        break;
      case 'lern':
        R(1, 4, 7, 10, '#e8e4d8'); R(8, 4, 7, 10, '#d0ccbe');
        R(1, 14, 14, 1, MG); R(7, 4, 2, 11, '#7a1a6a');
        for (i = 0; i < 4; i++) { R(2, 6 + i * 2, 4, 1, '#8a8a9a'); R(10, 6 + i * 2, 4, 1, '#8a8a9a'); }
        L(12, 0, 12, 3, '#7dff4a'); L(10, 2, 12, 0, '#7dff4a'); L(14, 2, 12, 0, '#7dff4a');
        break;
      case 'heal':
        E(5, 6, 3.5, 3.5, '#e0303a'); E(11, 6, 3.5, 3.5, '#e0303a');
        for (i = 0; i < 7; i++) R(2 + i, 7 + i, 12 - i * 2, 1, '#e0303a');
        P(3, 4, '#ffb0b8'); P(4, 3, '#ffb0b8'); P(4, 4, '#ff7a85');
        R(7, 6, 2, 5, WH); R(5, 8, 6, 1, WH);
        break;
      case 'credits':
        E(9, 9, 6, 6, '#b89800'); E(8, 8, 6, 6, YE); E(8, 8, 4.5, 4.5, '#d8b400');
        // "C"
        R(6, 5, 4, 1, '#5a4800'); R(5, 6, 1, 4, '#5a4800'); R(6, 10, 4, 1, '#5a4800');
        R(7, 4, 1, 1, '#5a4800'); R(7, 11, 1, 1, '#5a4800');
        P(4, 4, WH); P(5, 3, WH); P(13, 2, CY); P(14, 1, WH);
        break;

      /* ---------- Selten (blau) ---------- */
      case 'dagger': // Heiko's Halbdolch
        for (i = 0; i < 6; i++) { P(7 + i, 8 - i, '#e8eef8'); P(8 + i, 8 - i, '#7a8aa0'); }
        P(13, 2, WH); P(12, 2, '#c8dcff');
        L(4, 6, 8, 10, '#4d8dff'); P(5, 7, '#9cc4ff');
        L(6, 9, 3, 12, '#3a2a20'); L(5, 9, 2, 12, '#5a4030'); P(2, 13, '#4d8dff'); P(1, 14, '#4d8dff');
        P(2, 3, CY); P(3, 2, CY); P(14, 9, '#4d8dff');
        break;
      case 'arrow': // Paul's Pippipfeil
        L(2, 13, 11, 4, '#c8a070'); L(3, 13, 12, 4, '#8a6a40');
        R(11, 2, 3, 1, '#e8eef8'); R(13, 2, 1, 3, '#e8eef8'); P(12, 3, '#c8cdd8'); P(14, 1, WH);
        L(1, 11, 3, 13, '#4d8dff'); L(2, 14, 4, 12, '#4d8dff'); P(1, 12, '#9cc4ff'); P(3, 15, '#9cc4ff');
        P(7, 2, CY); P(14, 8, CY);
        break;
      case 'club': // Nico's Nagelkeule
        L(2, 14, 7, 9, '#6a4020'); L(3, 14, 8, 9, '#4a2a14');
        E(10, 6, 4.5, 4.5, '#6a4a2a'); E(9.5, 5.5, 3, 3, '#8a6038');
        P(10, 1, '#c8cdd8'); P(15, 6, '#c8cdd8'); P(14, 2, '#c8cdd8'); P(5, 4, '#c8cdd8'); P(13, 10, '#c8cdd8'); P(7, 2, '#c8cdd8');
        P(10, 0, WH); P(15, 5, WH);
        P(1, 9, '#4d8dff'); P(2, 7, '#4d8dff'); P(4, 15, '#4d8dff');
        break;
      case 'sling': // Soeren's Streitschleuder
        L(8, 15, 8, 9, '#6a4020'); L(7, 15, 7, 9, '#4a2a14');
        L(8, 9, 4, 4, '#6a4020'); L(8, 9, 12, 4, '#6a4020'); L(7, 9, 3, 4, '#4a2a14');
        L(4, 4, 8, 7, '#4d8dff'); L(12, 4, 8, 7, '#4d8dff');
        E(8, 7, 1.6, 1.6, '#9aa4b8'); P(8, 7, WH);
        P(10, 1, '#ff7a1a'); P(12, 0, '#ff7a1a'); P(14, 1, WH);
        break;
      case 'knife': // Justyn's Jagdmesser
        O(8, 8, 7, 7, 'rgba(77,141,255,0.55)');
        for (i = 0; i < 6; i++) { P(4 + i, 11 - i, '#e8eef8'); P(5 + i, 12 - i, '#9aa4b8'); }
        P(10, 5, '#e8eef8'); P(11, 4, WH); P(11, 5, '#c8cdd8'); P(12, 5, '#9aa4b8');
        R(3, 11, 2, 2, '#3a2a20'); P(2, 13, '#5a4030'); P(1, 14, '#5a4030');
        P(13, 2, '#4dff88'); P(14, 3, '#4dff88');
        break;
      case 'rapier': // Daniel's Degen
        L(4, 11, 15, 0, '#e8eef8'); L(5, 11, 15, 1, '#7a8aa0'); P(15, 0, WH);
        O(4, 11, 2.5, 2.5, '#4d8dff'); P(4, 11, YE);
        L(3, 12, 1, 14, '#3a2a20'); P(0, 15, YE);
        P(10, 9, CY); P(12, 12, CY);
        break;
      /* ---------- Legendaer (gold) ---------- */
      case 'mond': // Moritz's Mondsichel
        E(8, 8, 7, 7, '#ffc21a'); E(8, 8, 5.5, 5.5, '#ffe680');
        g.globalCompositeOperation = 'destination-out'; E(11, 6, 6, 6, '#000'); g.globalCompositeOperation = 'source-over';
        for (i = 0; i < 8; i++) P(6 + i, 12 - i, '#ffffff');
        P(14, 4, YE); P(13, 5, YE); P(5, 13, '#7a4a00'); P(4, 14, '#7a4a00');
        P(14, 13, WH); P(12, 14, '#ffe680');
        break;
      case 'axt': // Ludwig's Langaxt
        L(2, 14, 11, 5, '#7a5030'); L(3, 14, 12, 5, '#4a2a14');
        E(11, 5, 4.5, 4.5, '#ffc21a'); E(11.5, 4.5, 3, 3, '#ffe680');
        g.globalCompositeOperation = 'destination-out'; E(8, 8, 2.5, 2.5, '#000'); g.globalCompositeOperation = 'source-over';
        L(14, 2, 15, 6, WH); P(13, 1, WH);
        P(1, 4, '#ffc21a'); P(3, 2, '#ffc21a');
        break;
      case 'fluch': // Felix's Fluch
        O(8, 8, 7.5, 7.5, '#a040ff'); O(8, 8, 5, 5, 'rgba(160,64,255,0.6)');
        E(8, 8, 4, 2.5, '#ffc21a'); E(8, 8, 1.6, 2.4, '#2a0040'); P(8, 7, WH);
        P(8, 0, YE); P(0, 8, YE); P(15, 8, YE); P(8, 15, YE);
        P(3, 3, '#ff2bd6'); P(12, 12, '#ff2bd6'); P(12, 3, '#ff2bd6'); P(3, 12, '#ff2bd6');
        break;
      case 'donner': // Dennis's Donnerfaust
        R(2, 6, 8, 7, '#ffc21a'); R(2, 6, 8, 1, '#ffe680'); R(3, 9, 6, 1, '#b08000'); R(3, 11, 6, 1, '#b08000');
        R(4, 13, 5, 2, '#b08000'); P(9, 7, WH);
        L(14, 0, 11, 4, CY); L(11, 4, 14, 5, CY); L(14, 5, 10, 10, WH);
        P(12, 12, CY); P(14, 14, YE);
        break;
      case 'lanze': // Lennart's Lanze
        R(7, 0, 3, 12, 'rgba(255,194,26,0.55)'); R(8, 0, 1, 12, '#fff6c0');
        L(8, 9, 6, 13, '#ffc21a'); L(8, 9, 10, 13, '#ffc21a'); P(8, 14, WH);
        E(8.5, 14.5, 6, 1.4, '#ffc21a'); R(7, 14, 3, 1, WH);
        P(2, 3, YE); P(14, 5, YE); P(3, 9, WH);
        break;
      case 'dolch': // Dominik's Dolch
        for (i = 0; i < 7; i++) { P(6 + i, 9 - i, '#fff6c0'); P(7 + i, 9 - i, '#c8a040'); }
        P(14, 1, WH); P(13, 2, YE);
        L(3, 7, 8, 12, '#ffc21a'); P(5, 9, '#ff2650');
        L(5, 10, 2, 13, '#5a3010'); P(1, 14, '#ffc21a'); P(2, 14, '#ffc21a');
        P(2, 2, YE); P(11, 12, YE); P(13, 9, WH);
        break;
      case 'terror': // Tom's Terrorkeule
        L(2, 14, 7, 9, '#4a2a14'); L(3, 14, 8, 9, '#2a1408');
        E(10, 6, 5, 5, '#b05010'); E(9.5, 5.5, 3.5, 3.5, '#ff7a1a');
        P(10, 0, '#ffc21a'); P(15, 6, '#ffc21a'); P(15, 1, '#ffc21a'); P(4, 4, '#ffc21a'); P(14, 11, '#ffc21a'); P(6, 1, '#ffc21a');
        P(9, 5, WH); P(1, 9, YE); P(1, 11, YE);
        break;
      case 'stecher': // Philipp's Panzerstecher
        L(1, 14, 13, 2, '#c8cdd8'); L(2, 14, 14, 2, '#6a7488'); P(14, 1, WH); P(15, 0, WH);
        R(3, 9, 4, 4, '#ffc21a'); R(4, 10, 2, 2, '#b08000'); P(3, 9, '#fff6c0');
        P(10, 9, YE); P(12, 11, YE); P(6, 3, YE);
        break;
      /* ---------- ULTRA TURBO TRANSZENDIERT (rot) ---------- */
      case 'rache': // Rojhat's Rache
        E(8, 8, 7.5, 7.5, '#1a0006');
        E(8, 8, 7, 7, '#ff2650'); E(8, 8, 5.5, 5.5, '#ff7a8a');
        g.globalCompositeOperation = 'destination-out'; E(11, 5.5, 6, 6, '#000'); g.globalCompositeOperation = 'source-over';
        for (i = 0; i < 10; i++) P(4 + i, 13 - i, i & 1 ? '#ffffff' : '#ffd0d8');
        R(11, 3, 3, 1, '#0a0006'); R(12, 2, 2, 1, '#0a0006'); P(13, 4, '#0a0006'); P(12, 3, '#ff2650');
        P(2, 2, '#0a0006'); P(3, 1, '#ff2650'); P(14, 13, '#0a0006'); P(15, 12, '#ff2650');
        break;
      case 'darm': // Dean's Darmbakterien
        E(8, 8, 7.5, 7.5, '#0a2a0a');
        E(5, 6, 3, 2, '#5aff4a'); E(11, 10, 3.2, 2, '#5aff4a'); E(10, 4, 2, 1.4, '#b6ff8a'); E(5, 11, 2, 1.4, '#b6ff8a');
        P(4, 6, '#0a2a0a'); P(6, 6, '#0a2a0a'); P(10, 10, '#0a2a0a'); P(12, 10, '#0a2a0a');
        L(2, 6, 0, 4, '#5aff4a'); L(14, 10, 15, 12, '#5aff4a');
        P(8, 1, '#ff2650'); P(14, 4, '#ff2650'); P(2, 13, '#ff2650');
        break;
      case 'hass': // Henk's Hass
        E(8, 8, 7.5, 7.5, '#1a0006');
        R(6, 0, 4, 12, 'rgba(255,38,80,0.75)'); R(7, 0, 2, 12, '#ffd0d8');
        E(8, 13, 6, 2, '#ff2650'); R(6, 12, 4, 1, WH);
        L(2, 4, 5, 6, '#ff2650'); L(14, 4, 11, 6, '#ff2650');
        P(3, 10, '#ffc21a'); P(13, 10, '#ffc21a'); P(1, 8, WH); P(14, 8, WH);
        break;
      case 'chest': // Diamant-Truhe
        R(2, 7, 12, 7, '#3a1a5a'); R(2, 4, 12, 3, '#5a2a8a'); R(3, 3, 10, 1, '#7a3ab0');
        R(2, 7, 12, 1, '#ffc21a'); R(2, 13, 12, 1, '#b08000'); R(2, 4, 1, 10, '#ffc21a'); R(13, 4, 1, 10, '#b08000');
        P(8, 7, CY); P(7, 8, CY); P(9, 8, CY); P(8, 9, CY); P(8, 8, WH); P(7, 9, '#0a8aa0'); P(9, 9, '#0a8aa0'); P(8, 10, '#0a8aa0');
        P(1, 1, WH); P(14, 1, YE);
        break;
      default:
        return PLACEHOLDER;
    }
    return outline(c);
  }

  /* ------------------------------------------------------------------ *
   * logo badge
   * ------------------------------------------------------------------ */
  var LOGO_SZ = 20;
  var logoPx = null; // small pixelated logo canvas

  function fallbackBadge(sz) {
    var c = mk(sz, sz), g = gx(c), p = painter(g);
    var r = sz / 2;
    p.E(r, r, r, r, '#0a0a0a');
    p.E(r, r, r - 1, r - 1, '#d4202c');
    p.E(r, r, r - 3, r - 3, '#1a1a1e');
    var t = '10/24', tw = textW(t);
    drawText(g, t, Math.round((sz - tw) / 2), Math.round(sz / 2 - 2.5), '#ffffff');
    return c;
  }
  function buildLogoPx(img) {
    try {
      var c = mk(LOGO_SZ, LOGO_SZ), g = c.getContext('2d');
      // two-step downscale with smoothing for clean colour averaging; drawn later without smoothing
      var mid = mk(48, 48), mg = mid.getContext('2d');
      mg.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in mg) mg.imageSmoothingQuality = 'high';
      mg.drawImage(img, 0, 0, 48, 48);
      g.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
      g.save();
      g.beginPath(); g.arc(LOGO_SZ / 2, LOGO_SZ / 2, LOGO_SZ / 2, 0, Math.PI * 2); g.clip();
      g.drawImage(mid, 0, 0, LOGO_SZ, LOGO_SZ);
      g.restore();
      return c;
    } catch (e) {
      return fallbackBadge(LOGO_SZ);
    }
  }

  /* ------------------------------------------------------------------ *
   * portrait (48x64): Apu, 3/4 front, katana over shoulder, rim light
   * ------------------------------------------------------------------ */
  var SK = '#d9a27a', SK_S = '#a8714f', SK_H = '#f0c49c', HAIR = '#17121e', HAIR_H = '#3a2e4c';
  var LEA = '#15151c', LEA_H = '#2e2e40', LEA_HH = '#4a4a62';

  function rimLight(c, split, colL, colR, minY) {
    minY = minY || 0; // neon rim light on silhouette edges
    var w = c.width, h = c.height, g = c.getContext('2d');
    var d = g.getImageData(0, 0, w, h), s = d.data, a = new Uint8ClampedArray(w * h);
    var i, x, y;
    for (i = 0; i < w * h; i++) a[i] = s[i * 4 + 3] > 90 ? 1 : 0;
    var L = hexRGB(colL), Rr = hexRGB(colR);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!a[y * w + x] || y < minY) continue;
      var col = null;
      if (x >= split && (x === w - 1 || !a[y * w + x + 1])) col = Rr;
      else if (x < split && (x === 0 || !a[y * w + x - 1])) col = L;
      if (col) { i = (y * w + x) * 4; s[i] = col[0]; s[i + 1] = col[1]; s[i + 2] = col[2]; }
    }
    g.putImageData(d, 0, 0);
  }

  function buildPortrait() {
    var c = mk(48, 64), g = gx(c), p = painter(g);
    var i, x, y;
    // katana blade behind (from guard at right shoulder up to the upper-left)
    for (i = 0; i <= 30; i++) {
      var bx = 33 - i, by = 37 - Math.round(i * 1.1);
      p.P(bx, by, '#e6ecf6'); p.P(bx - 1, by, '#8e98ac'); p.P(bx + 1, by, '#00eaff');
      if (i % 2 === 0) p.P(bx + 2, by, 'rgba(0,234,255,0.4)');
    }
    p.P(2, 3, WH); p.P(3, 3, WH); p.P(3, 4, CY);

    // figure on its own layer (gets rim light)
    var f = mk(48, 64), fg = gx(f), q = painter(fg);
    var R = q.R, P = q.P, L = q.L, E = q.E;
    // jacket torso
    R(5, 44, 38, 20, LEA);
    E(11, 46, 8, 6, LEA); E(37, 46, 8, 6, LEA);
    R(3, 48, 4, 16, LEA); R(41, 48, 4, 16, LEA);
    L(9, 46, 7, 63, LEA_H); L(14, 49, 13, 63, LEA_H); L(35, 49, 36, 63, LEA_H);
    E(11, 45, 3, 1.5, LEA_H); E(37, 45, 3, 1.5, LEA_H);
    L(5, 47, 12, 41, MG); L(36, 41, 43, 47, CY);              // shoulder seams neon
    L(17, 40, 22, 54, LEA_HH); L(31, 40, 26, 54, LEA_HH);     // lapels
    R(19, 42, 10, 22, '#0c0c12'); R(20, 44, 8, 20, '#1e1e2a'); // shirt
    L(21, 48, 23, 48, '#2c2c3c'); L(25, 52, 27, 52, '#2c2c3c');
    R(24, 46, 1, 18, CY); P(24, 54, WH);                        // centre trim
    R(32, 54, 5, 1, YE); R(9, 57, 4, 1, MG);
    // arm / sleeve coming up to the katana grip
    for (i = 0; i < 5; i++) L(39 + i, 63, 35 + i, 47, i === 0 ? LEA_H : LEA);
    // neck
    R(21, 32, 7, 8, SK_S); R(22, 32, 5, 5, SK);
    // high yellow collar, flared, rising beside the jaw
    for (i = 0; i < 11; i++) {
      R(13 + Math.floor(i / 3), 30 + i, 6, 1, YE);
      R(29 - Math.floor(i / 4), 30 + i, 7, 1, YE);
    }
    L(13, 30, 16, 41, '#fff27a'); L(35, 30, 33, 41, '#fff27a');
    L(18, 31, 20, 41, '#b89800'); L(29, 31, 28, 41, '#b89800');
    R(15, 42, 6, 1, '#8a7200'); R(28, 42, 6, 1, '#8a7200');
    P(15, 34, CY); P(16, 37, CY); P(33, 35, CY);
    // head
    E(24.5, 23.5, 8, 10, SK);
    E(19.5, 24.5, 3, 7.5, SK_S);
    E(27.5, 21.5, 2.5, 2.5, SK_H);
    R(15, 22, 2, 5, SK_S); P(16, 23, '#7a4a32');                 // ear
    // stubble on jaw / chin (ordered dither, not noise)
    for (y = 27; y <= 34; y++) for (x = 16; x <= 33; x++) {
      var ddx = (x + 0.5 - 24.5) / 8, ddy = (y + 0.5 - 23.5) / 10;
      if (ddx * ddx + ddy * ddy > 1) continue;
      if (y < 29 && x > 20 && x < 30) continue;
      P(x, y, (x + y) & 1 ? '#7a5644' : (x < 21 ? '#8a5e46' : '#b08060'));
    }
    R(22, 29, 6, 1, '#5e4234');                                    // moustache shadow
    R(22, 31, 5, 1, '#4a2a22');                                    // mouth
    // eyes / brows
    L(18, 20, 22, 21, HAIR); L(25, 21, 30, 20, HAIR);
    R(19, 22, 3, 2, '#0c0c12'); R(26, 22, 4, 2, '#0c0c12');
    P(20, 23, '#d8d8e4'); P(26, 23, '#d8d8e4'); P(28, 23, CY); P(29, 23, '#d8d8e4');
    // nose
    P(25, 24, SK_S); P(25, 25, SK_S); P(25, 26, SK_S); P(26, 27, SK_S); P(27, 26, SK_H);
    // hair: short, spiky
    E(24.5, 15, 9.5, 6, HAIR);
    R(15, 13, 3, 10, HAIR);
    var spikes = [[15, 9], [18, 7], [21, 6], [24, 6], [27, 6], [30, 7], [33, 10]];
    for (i = 0; i < spikes.length; i++) R(spikes[i][0], spikes[i][1], 2, 3, HAIR);
    R(16, 17, 17, 2, HAIR);
    P(18, 19, HAIR); P(22, 19, HAIR); P(23, 19, HAIR); P(28, 19, HAIR); P(31, 19, HAIR); P(32, 19, HAIR);
    L(18, 11, 23, 9, HAIR_H); L(24, 10, 29, 10, HAIR_H); L(20, 14, 27, 13, HAIR_H); L(29, 12, 31, 14, HAIR_H);
    rimLight(f, 24, MG, CY, 12);
    g.drawImage(f, 0, 0);

    // katana grip in front: guard + wrapped handle + gloved hand
    p.R(31, 36, 5, 3, YE); p.R(31, 36, 5, 1, '#fff27a'); p.P(33, 37, '#8a7200');
    for (i = 0; i < 9; i++) {
      var hx = 34 + Math.round(i * 0.5), hy = 39 + i;
      p.P(hx, hy, i % 2 ? '#2a1a30' : MG); p.P(hx + 1, hy, '#2a1a30');
    }
    p.R(34, 44, 7, 5, '#1a1a24');                       // glove
    p.R(35, 44, 5, 1, SK); p.R(35, 46, 5, 1, SK);       // fingers (fingerless)
    p.P(36, 45, SK_S); p.P(38, 45, SK_S); p.P(40, 45, SK);
    p.P(35, 48, CY); p.P(38, 48, CY);
    outline(c);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * back view (48x64) with logo on jacket
   * ------------------------------------------------------------------ */
  var backCanvas = mk(48, 64);
  function buildBack() {
    var c = backCanvas, g = gx(c), p = painter(g);
    g.clearRect(0, 0, 48, 64);
    var R = p.R, P = p.P, L = p.L, E = p.E;
    var i;
    // jacket
    R(4, 40, 40, 24, LEA);
    E(10, 42, 8, 6, LEA); E(38, 42, 8, 6, LEA);
    R(2, 44, 5, 20, LEA); R(41, 44, 5, 20, LEA);
    // shading / seams
    R(23, 38, 2, 26, '#0c0c12');
    L(12, 42, 10, 63, LEA_H); L(36, 42, 38, 63, LEA_H);
    E(11, 41, 4, 1.5, LEA_H); E(37, 41, 4, 1.5, LEA_H);
    R(4, 60, 40, 1, '#0c0c12');
    // neon trims
    L(3, 44, 12, 37, CY); L(36, 37, 45, 44, CY);
    R(4, 61, 40, 1, MG);
    for (i = 46; i < 64; i++) { P(2, i, i % 2 ? MG : '#b01a94'); P(45, i, i % 2 ? CY : '#0aa0b8'); }
    // neck (barely visible)
    R(20, 28, 8, 4, SK_S);
    // high collar from behind
    R(14, 30, 20, 9, YE); R(13, 32, 1, 7, YE); R(34, 32, 1, 7, YE);
    R(14, 30, 20, 1, '#fff27a'); R(15, 37, 18, 2, '#b89800');
    L(18, 31, 18, 37, '#d8b800'); L(29, 31, 29, 37, '#d8b800');
    P(14, 33, CY); P(33, 33, CY);
    // ears
    R(14, 19, 2, 5, SK_S); R(32, 19, 2, 5, SK_S); P(14, 20, SK); P(33, 20, SK);
    // hair from behind
    E(24, 18, 9.5, 11, HAIR);
    R(16, 22, 16, 8, HAIR);
    var sp = [[16, 9], [19, 7], [22, 6], [25, 6], [28, 7], [31, 9]];
    for (i = 0; i < sp.length; i++) R(sp[i][0], sp[i][1], 2, 3, HAIR);
    L(19, 11, 24, 9, HAIR_H); L(25, 10, 29, 12, HAIR_H); L(20, 15, 27, 14, HAIR_H); L(21, 20, 26, 19, HAIR_H);
    // undercut fade at nape
    for (i = 17; i < 31; i += 2) P(i, 28, '#2a2030');
    P(33, 12, CY); P(34, 14, CY); P(34, 16, CY); P(14, 13, MG); P(13, 15, MG);

    // logo badge on back
    var cx = 24, cy = 50, r = LOGO_SZ / 2;
    E(cx, cy, r + 2, r + 2, '#08080c');
    E(cx, cy, r + 1, r + 1, '#2a2a36');
    var badge = logoPx || fallbackBadge(LOGO_SZ);
    g.imageSmoothingEnabled = false;
    g.drawImage(badge, Math.round(cx - r), Math.round(cy - r));
    outline(c);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * tarmac tile 256x256 (seamless)
   * ------------------------------------------------------------------ */
  function buildTile() {
    var S = 256, c = mk(S, S), g = c.getContext('2d');
    var img = g.createImageData(S, S), d = img.data;
    var r = rng(1024);
    function idx(x, y) { x = ((x % S) + S) % S; y = ((y % S) + S) % S; return (y * S + x) * 4; }
    function set(x, y, rgb) { var i = idx(x, y); d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; }
    function blend(x, y, rgb, a) {
      var i = idx(x, y);
      d[i] = d[i] + (rgb[0] - d[i]) * a; d[i + 1] = d[i + 1] + (rgb[1] - d[i + 1]) * a; d[i + 2] = d[i + 2] + (rgb[2] - d[i + 2]) * a;
    }
    // panels 64x64 with slight tint variation
    var x, y, k;
    for (var py = 0; py < 4; py++) {
      for (var pxx = 0; pxx < 4; pxx++) {
        var v = (r() * 6) | 0;
        var base = [13 + v, 16 + v, 24 + v];
        for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) set(pxx * 64 + x, py * 64 + y, base);
      }
    }
    // fine noise
    for (k = 0; k < 9000; k++) {
      x = (r() * S) | 0; y = (r() * S) | 0;
      var n = r() < 0.5 ? [6, 7, 11] : [30, 34, 44];
      blend(x, y, n, 0.35);
    }
    // subtle grid every 32
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      if (x % 32 === 0 || y % 32 === 0) blend(x, y, [40, 60, 90], 0.10);
    }
    // panel seams
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      if (x % 64 === 0 || y % 64 === 0) set(x, y, [6, 7, 11]);
      else if (x % 64 === 1 || y % 64 === 1) blend(x, y, [36, 42, 58], 0.5);
    }
    // rivets / bolts
    for (y = 0; y < S; y += 64) for (x = 0; x < S; x += 64) {
      blend(x + 4, y + 4, [60, 66, 80], 0.6); blend(x + 60, y + 4, [60, 66, 80], 0.6);
      blend(x + 4, y + 60, [60, 66, 80], 0.6); blend(x + 60, y + 60, [60, 66, 80], 0.6);
    }
    // oil stains / grime blobs (wrapping)
    for (k = 0; k < 14; k++) {
      var ox = r() * S, oy = r() * S, rx = 6 + r() * 16, ry = 4 + r() * 10;
      for (y = -ry; y <= ry; y++) for (x = -rx; x <= rx; x++) {
        var e = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (e <= 1 && r() < 0.85) blend(Math.round(ox + x), Math.round(oy + y), [4, 5, 8], 0.35 * (1 - e) + 0.1);
      }
    }
    // cracks (random walks)
    for (k = 0; k < 10; k++) {
      x = (r() * S) | 0; y = (r() * S) | 0;
      var dx = r() < 0.5 ? 1 : -1, dy = r() < 0.5 ? 1 : -1, len = 10 + (r() * 30 | 0);
      for (var s2 = 0; s2 < len; s2++) {
        blend(x, y, [3, 3, 6], 0.7);
        if (r() < 0.6) x += dx; else y += dy;
        if (r() < 0.1) dx = -dx;
      }
    }
    // taxiway lines: dashed horizontal centre line + solid edge line (worn)
    var YL = [150, 122, 0], YL2 = [190, 160, 0];
    for (x = 0; x < S; x++) {
      if ((x % 32) < 20) {
        for (y = 150; y < 153; y++) if (r() < 0.86) blend(x, y, y === 151 ? YL2 : YL, 0.85);
      }
    }
    for (y = 0; y < S; y++) {
      for (x = 205; x < 207; x++) if (r() < 0.8) blend(x, y, YL, 0.7);
      if (r() < 0.75) blend(210, y, YL, 0.45);
    }
    // puddles with neon reflection
    var pud = [[70, 60, 22, 9, [0, 234, 255]], [180, 215, 26, 10, [255, 43, 214]], [40, 200, 14, 6, [0, 234, 255]], [230, 90, 12, 5, [245, 208, 0]]];
    for (k = 0; k < pud.length; k++) {
      var P0 = pud[k];
      for (y = -P0[3]; y <= P0[3]; y++) for (x = -P0[2]; x <= P0[2]; x++) {
        var ee = (x * x) / (P0[2] * P0[2]) + (y * y) / (P0[3] * P0[3]);
        // wobbly edge
        ee += Math.sin((x + k * 7) * 0.7) * 0.06 + Math.cos(y * 1.3) * 0.05;
        if (ee > 1) continue;
        blend(P0[0] + x, P0[1] + y, [5, 10, 22], 0.8);
        if (ee > 0.82) blend(P0[0] + x, P0[1] + y, [30, 40, 60], 0.35); // rim
      }
      // reflection streaks
      for (var st = 0; st < 5; st++) {
        var sx = P0[0] - P0[2] * 0.6 + r() * P0[2] * 1.2, sy = P0[1] - P0[3] * 0.5 + st * (P0[3] / 3);
        var sl = 2 + (r() * P0[2] * 0.5 | 0);
        for (var q = 0; q < sl; q++) {
          var qx = Math.round(sx + q), qy = Math.round(sy);
          var ex = (qx - P0[0]) / P0[2], ey = (qy - P0[1]) / P0[3];
          if (ex * ex + ey * ey < 0.75) blend(qx, qy, P0[4], 0.28 + 0.2 * (st & 1));
        }
      }
      blend(P0[0] - 2, P0[1] - 1, [255, 255, 255], 0.5);
    }
    // paint flecks
    for (k = 0; k < 40; k++) blend((r() * S) | 0, (r() * S) | 0, YL, 0.25);
    g.putImageData(img, 0, 0);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * decor sprites (cached) + drawDecor
   * ------------------------------------------------------------------ */
  var DECOR = {};
  function glowBlob(rad, rgb) { // prebaked soft pixel halo
    var s = rad * 2 + 1, c = mk(s, s), g = c.getContext('2d');
    var im = g.createImageData(s, s), d = im.data;
    for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
      var dx = x - rad, dy = y - rad, dist = Math.sqrt(dx * dx + dy * dy) / rad;
      if (dist > 1) continue;
      var a = Math.pow(1 - dist, 2) * 0.55;
      a = Math.round(a * 6) / 6; // banded, pixel-art look
      var i = (y * s + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  function signSprite(text, col, glow) {
    var tw = textW(text), w = tw + 10, ph = 13, h = ph + 16;
    var c = mk(w + 6, h + 4), g = gx(c), p = painter(g);
    var ox = 3, oy = 2;
    var rgb = hexRGB(col);
    // halo behind panel
    g.fillStyle = 'rgba(' + rgb.join(',') + ',0.10)'; g.fillRect(0, 0, w + 6, ph + 4);
    g.fillStyle = 'rgba(' + rgb.join(',') + ',0.10)'; g.fillRect(1, 1, w + 4, ph + 2);
    // poles
    p.R(ox + 3, oy + ph, 2, 16, '#2a2e3a'); p.R(ox + w - 5, oy + ph, 2, 16, '#2a2e3a');
    p.R(ox + 3, oy + ph, 1, 16, '#454b5c'); p.R(ox + w - 5, oy + ph, 1, 16, '#454b5c');
    p.R(ox + 1, oy + ph + 15, 6, 1, '#1a1d26'); p.R(ox + w - 7, oy + ph + 15, 6, 1, '#1a1d26');
    // panel
    p.R(ox, oy, w, ph, '#0a0d16');
    p.R(ox, oy, w, 1, col); p.R(ox, oy + ph - 1, w, 1, col); p.R(ox, oy, 1, ph, col); p.R(ox + w - 1, oy, 1, ph, col);
    p.R(ox + 1, oy + 1, w - 2, 1, 'rgba(255,255,255,0.25)');
    neonText(g, text, ox + 5, oy + 4, '#ffffff', glow || col);
    // bolts
    p.P(ox + 2, oy + 2, '#555'); p.P(ox + w - 3, oy + 2, '#555');
    return c;
  }
  function cartSprite(seed) {
    var c = mk(36, 22), g = gx(c), p = painter(g), r = rng(seed);
    var R = p.R, P = p.P;
    // tow bar
    R(30, 14, 5, 1, '#5a6070'); R(34, 13, 2, 3, '#3a3e4a');
    // flatbed
    R(2, 13, 29, 3, '#3a4152'); R(2, 13, 29, 1, '#5a6378'); R(2, 16, 29, 1, '#1a1d26');
    R(2, 9, 1, 4, '#5a6378'); R(30, 9, 1, 4, '#5a6378'); R(2, 9, 29, 1, '#4a5266');
    // suitcases
    var cols = [['#1c2a4a', '#2f4270'], ['#3a1c3a', '#5a2c5a'], ['#2a2a2a', '#444444'], ['#103a3a', '#1c5a5a']];
    var x = 4;
    for (var i = 0; i < 4 && x < 27; i++) {
      var cc = cols[(r() * 4) | 0], w = 5 + ((r() * 3) | 0), h = 5 + ((r() * 4) | 0);
      if (x + w > 29) w = 29 - x;
      R(x, 13 - h, w, h, cc[0]); R(x, 13 - h, w, 1, cc[1]); R(x, 13 - h, 1, h, cc[1]);
      P(x + (w >> 1), 12 - h, '#8a8a9a');
      if (r() < 0.6) P(x + w - 2, 13 - h + 2, r() < 0.5 ? CY : MG);
      if (r() < 0.5) R(x, 13 - (h >> 1), w, 1, YE);
      x += w + 1;
    }
    // wheels
    var wx = [5, 13, 21, 27];
    for (var j = 0; j < wx.length; j++) { R(wx[j], 17, 3, 3, '#0c0d12'); P(wx[j] + 1, 18, '#4a4e5a'); }
    // reflector
    P(2, 14, '#ff3355'); P(30, 14, '#ff9a20');
    outline(c);
    return c;
  }
  function barrierSprite() {
    var c = mk(30, 12), g = gx(c), p = painter(g);
    var R = p.R;
    R(2, 3, 2, 8, '#3a3e4a'); R(26, 3, 2, 8, '#3a3e4a');
    R(0, 10, 6, 1, '#22252e'); R(24, 10, 6, 1, '#22252e');
    R(1, 4, 28, 4, YE);
    g.fillStyle = '#121216';
    for (var x = -4; x < 30; x += 6) {
      for (var y = 0; y < 4; y++) g.fillRect(x + y, 4 + y, 3, 1);
    }
    R(1, 4, 28, 1, 'rgba(255,255,255,0.35)');
    R(2, 2, 2, 1, '#5a1010'); R(26, 2, 2, 1, '#5a1010'); // lamp housings
    outline(c);
    return c;
  }
  function coneSprite() {
    var c = mk(7, 9), g = gx(c), p = painter(g);
    p.R(3, 0, 1, 2, '#ff7a1a'); p.R(2, 2, 3, 2, '#ffffff'); p.R(2, 4, 3, 2, '#ff7a1a'); p.R(1, 6, 5, 1, '#ffffff');
    p.R(0, 7, 7, 1, '#ff7a1a'); p.R(0, 8, 7, 1, '#2a2a2a');
    outline(c);
    return c;
  }
  function lampSprite() {
    var c = mk(5, 5), g = gx(c), p = painter(g);
    p.R(0, 1, 5, 3, '#1c1f28'); p.R(1, 0, 3, 5, '#1c1f28'); p.R(1, 1, 3, 3, '#2a2e3a');
    return c;
  }
  var SIGNS = [
    ['GATE 7', CY], ['10/24 AIR', MG], ['GATE 12', CY], ['EXIT', '#3dff7a'], ['TERMINAL B', YE],
    ['NO ENTRY', '#ff3355'], ['GATE 24', CY], ['10/24 AIR', MG], ['ZOLL', YE], ['GATE 10', CY]
  ];
  function buildSigns() { DECOR.signs = SIGNS.map(function (s) { return signSprite(TX(s[0]), s[1]); }); }
  function buildDecor() {
    buildSigns();
    DECOR.carts = [cartSprite(11), cartSprite(23), cartSprite(47)];
    DECOR.barrier = barrierSprite();
    DECOR.cone = coneSprite();
    DECOR.lamp = lampSprite();
    DECOR.glowY = glowBlob(7, [245, 208, 0]);
    DECOR.glowC = glowBlob(7, [0, 234, 255]);
    DECOR.glowM = glowBlob(7, [255, 43, 214]);
    DECOR.glowR = glowBlob(5, [255, 51, 85]);
  }

  var CELL = 384;
  var LIGHT_COLS = ['#f5d000', '#00eaff', '#ff2bd6'];
  function drawDecor(ctx, camX, camY, vw, vh, t) {
    if (!ctx) return;
    camX = +camX || 0; camY = +camY || 0; vw = +vw || 0; vh = +vh || 0;
    var ts = +t || 0;
    if (ts > 5000) ts = ts / 1000; // tolerate milliseconds
    // generous range: works whether cam is the top-left or the centre of the view
    var x0 = Math.floor((camX - vw * 0.5 - 80) / CELL), x1 = Math.floor((camX + vw + 80) / CELL);
    var y0 = Math.floor((camY - vh * 0.5 - 80) / CELL), y1 = Math.floor((camY + vh + 80) / CELL);
    if (x1 - x0 > 40 || y1 - y0 > 40) return; // absurd viewport – bail
    var prevA = ctx.globalAlpha;
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (cx === 0 && cy === 0) continue; // keep spawn clear
        var h = hash2(cx, cy);
        if ((h % 100) >= 55) continue;
        var type = (h >>> 8) % 10;
        var wx = cx * CELL + 40 + ((h >>> 12) % 280);
        var wy = cy * CELL + 40 + ((h >>> 20) % 280);
        if (laneHit(wy - 4, wy + (type >= 5 && type <= 7 ? 112 : 24))) continue; // Rollweg frei halten
        var spr, i;
        if (type <= 2) { // neon gate sign
          spr = DECOR.signs[(h >>> 4) % DECOR.signs.length];
          if (laneHit(wy, wy + 31)) continue;
          var flk = (h & 3) === 1 && (Math.floor(ts * 11 + (h & 15)) % 13 === 0); // Wackelkontakt
          if (flk) ctx.globalAlpha = 0.35;
          ctx.drawImage(spr, wx, wy);
          ctx.globalAlpha = 1;
        } else if (type <= 4) { // baggage cart (+cones)
          spr = DECOR.carts[(h >>> 3) % DECOR.carts.length];
          ctx.drawImage(spr, wx, wy);
          if (h & 1) ctx.drawImage(DECOR.cone, wx + 40, wy + 12);
        } else if (type <= 7) { // runway light row, blinking chase
          var n = 4 + (h >>> 5) % 4, gap = 16, vert = (h >>> 9) & 1;
          var lc = LIGHT_COLS[(h >>> 6) % 3];
          var glow = lc === '#f5d000' ? DECOR.glowY : (lc === '#00eaff' ? DECOR.glowC : DECOR.glowM);
          var phase = (h % 13) * 0.37;
          var head = Math.floor(ts * 7 + phase) % (n + 3);
          for (i = 0; i < n; i++) {
            var lx = wx + (vert ? 0 : i * gap), ly = wy + (vert ? i * gap : 0);
            ctx.drawImage(DECOR.lamp, lx, ly);
            var on = (i === head) ? 1 : 0.35;
            ctx.globalAlpha = on * 0.9;
            ctx.drawImage(glow, lx - 5, ly - 5);
            ctx.globalAlpha = 1;
            ctx.fillStyle = on === 1 ? '#ffffff' : lc;
            ctx.fillRect(lx + 2, ly + 2, 1, 1);
            if (on === 1) { ctx.fillStyle = lc; ctx.fillRect(lx + 1, ly + 2, 3, 1); ctx.fillRect(lx + 2, ly + 1, 1, 3); }
          }
        } else { // barriers with blinking warning lamps
          var cnt = 1 + (h >>> 7) % 3;
          var blink = (Math.floor(ts * 2.5 + (h & 7)) & 1) === 1;
          for (i = 0; i < cnt; i++) {
            var bx = wx + i * 32;
            ctx.drawImage(DECOR.barrier, bx, wy);
            if (blink) {
              ctx.globalAlpha = 0.8;
              ctx.drawImage(DECOR.glowR, bx - 1, wy - 3);
              ctx.drawImage(DECOR.glowR, bx + 23, wy - 3);
              ctx.globalAlpha = 1;
              ctx.fillStyle = '#ff3355';
              ctx.fillRect(bx + 3, wy + 2, 2, 1); ctx.fillRect(bx + 27, wy + 2, 2, 1);
            }
          }
        }
      }
    }
    ctx.globalAlpha = prevA;
  }

  /* ------------------------------------------------------------------ *
   * build everything
   * ------------------------------------------------------------------ */
  var SPR = {
    ready: null,
    logo: null,
    tile: null,
    portrait: null,
    back: backCanvas,
    names: [],
    get: function (name, frame, flip, white) {
      try {
        var e = CACHE[name];
        if (!e) return PLACEHOLDER;
        var n = e.f.length, i = (frame | 0) % n;
        if (i < 0) i += n;
        var arr = white ? (flip ? e.wf : e.w) : (flip ? e.fl : e.f);
        return arr[i] || PLACEHOLDER;
      } catch (err) { return PLACEHOLDER; }
    },
    frames: function (name) { var e = CACHE[name]; return e ? e.f.length : 0; },
    icon: function (id) { return ICONS[id] || PLACEHOLDER; },
    drawDecor: function (ctx, camX, camY, vw, vh, t) {
      try { drawDecor(ctx, camX, camY, vw, vh, t); } catch (err) { /* never break the frame */ }
    },
    text: textCanvas,       // extra: prebaked 3x5 pixel text -> canvas
    drawText: drawText      // extra: draw 3x5 pixel text onto a ctx
  };

  function safe(fn, fallback) { try { return fn(); } catch (e) { try { (window.__sprErr = window.__sprErr || []).push(String((e && e.stack) || e)); } catch (e2) { /* egal */ } return fallback; } }

  safe(function () { reg('apu', apuFrames()); });
  ['drone', 'junkie', 'cyborg', 'bag', 'tdrone', 'mech'].forEach(function (n) {
    safe(function () { reg(n, enemyFrames(n)); });
  });
  for (var bv = 0; bv < 4; bv++) {
    (function (v) { safe(function () { reg('bjorn' + v, [bjorn(v, 0), bjorn(v, 1)]); }); })(bv);
  }
  safe(function () { reg('bjorn4', [bjornPrime(0, false), bjornPrime(1, false)]); });
  safe(function () { reg('bjorn4r', [bjornPrime(0, true), bjornPrime(1, true)]); });
  safe(function () {
    reg('gem1', [gem(7, 9, ['#1a4ad0', '#3a8bff', '#8fd0ff', '#ffffff'], 0), gem(7, 9, ['#1a4ad0', '#3a8bff', '#8fd0ff', '#ffffff'], 1)]);
    reg('gem2', [gem(9, 11, ['#138a3a', '#2fd060', '#a6ffb8', '#ffffff'], 0), gem(9, 11, ['#138a3a', '#2fd060', '#a6ffb8', '#ffffff'], 1)]);
    reg('gem3', [gem(11, 13, ['#a0101c', '#ff3344', '#ffb0b8', '#ffffff'], 0), gem(11, 13, ['#a0101c', '#ff3344', '#ffb0b8', '#ffffff'], 1)]);
    reg('heal', RAMEN.map(function (m) { return outline(fromMap(m, PAL_RAMEN, 12, 11)); }));
    reg('magnet', [outline(fromMap(MAGNET, PAL_MAG, 12, 11)),
      outline(fromMap(MAGNET.slice(0, 10).concat(['..c......c..']), PAL_MAG, 12, 11))]);
    reg('core', [outline(fromMap(CORE, PAL_CORE, 12, 12)), outline(fromMap(swapChars(CORE, 'c', 'w'), PAL_CORE, 12, 12))]);
  });
  ICON_IDS.forEach(function (id) { ICONS[id] = safe(function () { return drawIcon(id); }, PLACEHOLDER); });
  ICONS.trophy = safe(function () { return trophyIcon(false); }, PLACEHOLDER);
  ICONS.trophyLocked = safe(function () { return trophyIcon(true); }, PLACEHOLDER);
  // Diamant-Truhe als Welt-Pickup (2 Frames, Diamant funkelt)
  safe(function () {
    function chestF(f) {
      var c = mk(16, 14), p = painter(gx(c));
      p.R(1, 6, 14, 7, '#2a1040'); p.R(1, 2, 14, 4, '#4a2070'); p.R(2, 1, 12, 1, '#6a30a0');
      p.R(1, 6, 14, 1, '#ffc21a'); p.R(1, 12, 14, 1, '#b08000'); p.R(1, 2, 1, 11, '#ffc21a'); p.R(14, 2, 1, 11, '#b08000');
      p.R(5, 2, 1, 11, '#d09a10'); p.R(10, 2, 1, 11, '#d09a10');
      p.P(8, 5, '#00eaff'); p.R(7, 6, 3, 1, '#00eaff'); p.R(7, 7, 3, 1, '#0a8aa0'); p.P(8, 8, '#0a8aa0');
      p.P(f ? 7 : 9, f ? 6 : 5, '#ffffff');
      if (f) { p.P(3, 0, '#ffffff'); p.P(12, 3, '#ffe680'); } else { p.P(13, 0, '#ffffff'); p.P(3, 4, '#ffe680'); }
      return outline(c);
    }
    reg('chest', [chestF(0), chestF(1)]);
  });
  /* ------------------------------------------------------------------ *
   * Katana + Saya (Spielwaffe, zeigt nach rechts, Griff links)
   * katana0 / katana2 / katana3 = Basis / Mondsichel / Rojhats Rache, 27x9
   * saya0 / saya2 / saya3 = Scheide, gleicher Koordinatenraum wie die Klinge
   * (Klinge liegt bei identischer Transformation komplett in der Scheide).
   * Drehpunkt (Griff) = SPR.blade.px / py.
   * ------------------------------------------------------------------ */
  var KAT_PAL = {
    0: { back: '#6f7c96', body: '#cfdcf0', hamon: '#8ff4ff', edge: '#ffffff', tsuba: '#f5d000', tsubaD: '#7a5a00', habaki: '#ffe680',
         wrap: '#1c1628', dia: '#00eaff', diaD: '#0a6a80', kashira: '#f5d000', saya: '#17131f', sayaH: '#3d3552', sayaS: '#0b0910', stripe: '#00eaff', fit: '#f5d000' },
    // Playtest 3: Mondsichel = Mondlicht (hellere Variante der Katana-Linie, nicht mehr Seltenheits-Gold)
    2: { back: '#4a7890', body: '#c8f2ff', hamon: '#f0fcff', edge: '#ffffff', tsuba: '#9adcf0', tsubaD: '#1e3a50', habaki: '#e0f6ff',
         wrap: '#0e1a2a', dia: '#7ff6ff', diaD: '#2a5a70', kashira: '#c8f4ff', saya: '#0e1622', sayaH: '#2a4a60', sayaS: '#060a12', stripe: '#7ff6ff', fit: '#e0f6ff' },
    3: { back: '#2e0a14', body: '#6a1226', hamon: '#ff3050', edge: '#ffe0e6', tsuba: '#ff2650', tsubaD: '#5a0014', habaki: '#ff9ab0',
         wrap: '#14040a', dia: '#ff2650', diaD: '#7a0a1e', kashira: '#ff5a7a', saya: '#3a0814', sayaH: '#8a1a30', sayaS: '#18030a', stripe: '#ff4060', fit: '#ff8aa0' }
  };
  var KB0 = 9, KB1 = 23; // Klinge von x=9 (hinter Habaki) bis Spitze x=23 (ohne Rand-Offset)
  function kCurve(x) { var t = (x - KB0) / (KB1 - KB0); return t <= 0 ? 0 : Math.round(t * t * 2); } // Sori (Krümmung nach oben)
  function katanaSprite(tier) {
    var C = KAT_PAL[tier], c = mk(27, 9), p = painter(gx(c)), o = 1, x, y, u;
    // Griff (Tsuka) mit Wicklung
    p.R(o + 0, o + 3, 1, 3, C.kashira);
    for (x = 1; x <= 5; x++) {
      p.P(o + x, o + 3, C.wrap); p.P(o + x, o + 5, C.wrap);
      p.P(o + x, o + 4, (x & 1) ? C.dia : C.wrap);
      if (!(x & 1)) { p.P(o + x, o + 3, C.diaD); p.P(o + x, o + 5, C.diaD); }
    }
    // Tsuba (Stichblatt)
    p.R(o + 6, o + 2, 2, 5, C.tsuba); p.P(o + 6, o + 1, C.tsubaD); p.P(o + 7, o + 1, C.tsuba); p.P(o + 6, o + 7, C.tsubaD); p.P(o + 7, o + 7, C.tsubaD);
    p.R(o + 6, o + 4, 1, 1, C.tsubaD);
    // Habaki
    p.R(o + 8, o + 3, 1, 3, C.habaki);
    // Klinge mit Hamon
    for (x = KB0; x <= KB1; x++) {
      u = kCurve(x);
      if (x <= KB1 - 3) {
        p.P(o + x, o + 3 - u, C.back);
        p.P(o + x, o + 4 - u, (x % 3 === 1) ? C.hamon : C.body);
        p.P(o + x, o + 5 - u, C.edge);
      } else if (x <= KB1 - 1) {
        p.P(o + x, o + 3 - u, C.back);
        p.P(o + x, o + 4 - u, C.edge);
      } else p.P(o + x, o + 3 - u, C.edge); // Kissaki
    }
    return outline(c);
  }
  // Scheide: bewusst schmal, kurz und kontrastarm (2 px, dunkel, ohne Outline) – soll an der Hüfte kaum auffallen
  var SAYA_PAL = { 0: ['#1a1624', '#0c0a12', '#2e2a3c'], 2: ['#101c2a', '#080e16', '#2a4a60'], 3: ['#2a0810', '#140308', '#4a1220'] };
  function sayaSprite(tier) {
    var C = SAYA_PAL[tier] || SAYA_PAL[0], c = mk(27, 9), p = painter(gx(c)), o = 1, x, u;
    for (x = 9; x <= 20; x++) {
      u = kCurve(x);
      p.P(o + x, o + 4 - u, C[0]);
      p.P(o + x, o + 5 - u, C[1]);
    }
    p.P(o + 9, o + 4 - kCurve(9), C[2]);   // Koiguchi, nur angedeutet
    u = kCurve(20); p.P(o + 20, o + 4 - u, C[2]); // Kojiri
    return c;
  }
  [0, 2, 3].forEach(function (t) {
    safe(function () { reg('katana' + t, [katanaSprite(t)]); reg('saya' + t, [sayaSprite(t)]); });
  });
  /* ------------------------------------------------------------------ *
   * Grosse Gegner (Playtest): Zoll-Brute 18x26, Frachtkoloss 24x22, Schwer-Mech 30x32
   * gleicher Stil wie die normalen Gegner (dunkle Panzer, Neon-Akzente, 1px-Outline), 2 Lauf-Frames
   * ------------------------------------------------------------------ */
  function bruteF(f) {
    var W = 18, H = 26, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var arm = '#5a2a1a', armH = '#8a4a2a', armD = '#341408', suit = '#1e2a46', suitH = '#2e3d64', suitD = '#121a2e', vis = '#ff2bd6', visH = '#ffb0f2', hz = '#f5d000', fist = '#55607a';
    // Beine
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(5, 19 + l0, 3, 6 - l0, suitD); R(4, 24, 5, 2, '#0c0f18');
    R(10, 19 + l1, 3, 6 - l1, suitD); R(10, 24, 5, 2, '#0c0f18');
    P(6, 20 + l0, suitH); P(11, 20 + l1, suitH);
    // Rumpf (breit, gebeugt)
    R(3, 9 + b, 12, 11, suit); R(4, 8 + b, 10, 1, suit); R(4, 9 + b, 9, 1, suitH);
    R(3, 9 + b, 1, 11, suitD); R(3, 18 + b, 12, 2, '#26262e'); P(9, 18 + b, hz);
    // Warnstreifen + Zoll-Marke
    for (var i = 0; i < 5; i++) P(5 + i * 2, 13 + b, hz);
    R(10, 10 + b, 3, 2, hz); P(11, 10 + b, '#fff6c0');
    // Schulterpanzer (riesig)
    R(0, 6 + b, 6, 5, arm); R(0, 6 + b, 6, 1, armH); R(0, 10 + b, 6, 1, armD);
    R(12, 6 + b, 6, 5, arm); R(12, 6 + b, 6, 1, armH); R(12, 10 + b, 6, 1, armD);
    P(1, 8 + b, hz); P(16, 8 + b, hz);
    // Arme + Fäuste
    R(0, 11 + b, 3, 6, armD); R(0, 16 + b, 4, 4, '#3c4050');
    R(15, 11 + b, 3, 6 - b, arm); R(14, 16 - b + b, 4, 4, fist); P(17, 17, '#8a92a6'); P(15, 19, '#8a92a6');
    // Kopf klein, tief zwischen den Schultern, Mütze + Visier
    R(6, 3 + b, 6, 5, '#55607a'); R(6, 2 + b, 6, 1, '#323a4e'); R(5, 2 + b, 8, 1, '#323a4e');
    R(5, 1 + b, 7, 1, '#1a2034'); P(11, 1 + b, hz);
    R(7, 5 + b, 6, 2, '#0a0a12'); R(8, 5 + b, 5, 1, vis); P(f ? 12 : 9, 5 + b, visH);
    return outline(c);
  }
  function kolossF(f) {
    var W = 24, H = 22, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var box = '#8a3a12', boxH = '#c45a1a', boxD = '#4a1a08', rib = '#6a2a0c', steel = '#3c4458', steelD = '#262d3e';
    // Beine (4 kurze Mech-Beine)
    var lg = [[2, f ? 0 : 1], [7, f ? 1 : 0], [14, f ? 0 : 1], [19, f ? 1 : 0]];
    for (var i = 0; i < 4; i++) { var lx = lg[i][0], up = lg[i][1]; R(lx, 16 - up, 3, 5, steelD); R(lx - 1, 20 - up, 4, 1, '#12161f'); P(lx + 1, 17 - up, '#56617a'); }
    // Container-Körper
    R(1, 3 + b, 22, 13, box); R(1, 3 + b, 22, 1, boxH); R(1, 15 + b, 22, 1, boxD); R(1, 3 + b, 1, 13, boxD); R(22, 3 + b, 1, 13, boxD);
    for (var x = 4; x < 21; x += 3) R(x, 5 + b, 1, 9, rib);
    // Schablonen-Schrift / Streifen
    R(3, 12 + b, 12, 2, '#f5d000'); for (x = 3; x < 15; x += 3) P(x, 12 + b, '#1a1206');
    // Sensor-Auge vorne (rechts)
    R(17, 6 + b, 5, 5, '#080b14'); R(18, 7 + b, 3, 3, '#00eaff'); P(19, 8 + b, '#ffffff'); P(f ? 20 : 18, 7 + b, '#e8ffff');
    // Gabelstapler-Hauer
    R(22, 13 + b, 2, 1, '#9aa4b8'); R(23, 11 + b, 1, 3, '#9aa4b8');
    // Warnlicht oben
    R(10, 1 + b, 4, 2, steel); R(11, 0 + b, 2, 1, f ? '#ff3355' : '#ffb020');
    // Ketten / Haken
    P(4, 2 + b, '#7a8098'); P(19, 2 + b, '#7a8098');
    return outline(c);
  }
  function hmechF(f) {
    var W = 30, H = 32, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var A = '#56617a', a = '#353d52', U = '#2c3650', u = '#1c2436', L = '#3c4458', l = '#262d3e', o = '#12161f', hz = '#f5d000', core = '#ff2bd6', vis = '#ff3355';
    // Beine (dick, Kolbengelenke)
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(7, 21 + l0, 6, 9 - l0, L); R(6, 29, 8, 3, o); R(8, 23 + l0, 2, 2, l); P(12, 22 + l0, A);
    R(17, 21 + l1, 6, 9 - l1, L); R(16, 29, 8, 3, o); R(18, 23 + l1, 2, 2, l); P(22, 22 + l1, A);
    // Rumpf
    R(5, 10 + b, 20, 12, U); R(6, 9 + b, 18, 1, U); R(6, 10 + b, 17, 1, '#3e4c74'); R(5, 10 + b, 1, 12, u); R(5, 20 + b, 20, 2, u);
    for (var i = 0; i < 9; i++) P(7 + i * 2, 19 + b, (i & 1) ? '#1a1206' : hz);
    // Reaktor-Kern
    R(12, 12 + b, 6, 5, '#0a0a12'); R(13, 13 + b, 4, 3, core); R(14, 14 + b, 2, 1, f ? '#ffffff' : '#ffd0f8');
    // Schulterpanzer
    R(0, 7 + b, 8, 7, A); R(0, 7 + b, 8, 1, '#8a92a6'); R(0, 13 + b, 8, 1, a); P(2, 10 + b, hz); P(5, 10 + b, hz);
    R(22, 7 + b, 8, 7, A); R(22, 7 + b, 8, 1, '#8a92a6'); R(22, 13 + b, 8, 1, a); P(24, 10 + b, hz); P(27, 10 + b, hz);
    // Arm-Kanonen
    R(1, 14 + b, 5, 7, a); R(0, 20 + b, 6, 3, '#7a849c'); R(1, 22 + b, 2, 1, '#121212');
    R(24, 14 + b, 5, 6, a); R(23, 19 + b, 7, 3, '#7a849c'); R(28, 20 + b, 2, 1, '#121212'); P(29, 19 + b, f ? '#ffffff' : vis);
    // Raketen-Pods auf den Schultern
    R(1, 4 + b, 6, 3, '#4a4a58'); P(2, 4 + b, vis); P(4, 4 + b, vis); P(6, 4 + b, '#7a7a8a');
    R(23, 4 + b, 6, 3, '#4a4a58'); P(24, 4 + b, vis); P(26, 4 + b, vis); P(28, 4 + b, '#7a7a8a');
    // Cockpit-Kopf
    R(10, 2 + b, 10, 7, A); R(11, 1 + b, 8, 1, a); R(11, 2 + b, 6, 1, '#8a92a6');
    R(13, 4 + b, 8, 3, '#0a0a12'); R(14, 5 + b, 6, 1, vis); P(f ? 19 : 15, 5 + b, '#ffd0d8');
    P(11, 0 + b, '#7a849c'); P(11, -1 + b + 1, '#7a849c');
    return outline(c);
  }
  safe(function () { reg('brute', [bruteF(0), bruteF(1)]); });
  safe(function () { reg('koloss', [kolossF(0), kolossF(1)]); });
  safe(function () { reg('hmech', [hmechF(0), hmechF(1)]); });

  /* ------------------------------------------------------------------ *
   * Playtest 3: neue Flughafen-Gegner (je 2 Frames, gleicher Stil: dunkle Körper, Neon-Akzente, 1px-Outline)
   * dog 13x9 · bomb 9x12 · snake 12x10 (Kopf) · snakeS 10x8 (Glied) · spider 15x10 · ghost 11x15 · android 10x17 · turret 12x14
   * ------------------------------------------------------------------ */
  function dogF(f) { // Rollfeld-Hund: Roboterhund mit Warnstreifen und orangem Auge
    var c = mk(13, 9), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var body = '#46506c', hi = '#7a88aa', dk = '#1c2130', hz = '#ff9a20';
    R(3, 3 + b, 7, 3, body); R(3, 3 + b, 7, 1, hi); R(4, 5 + b, 5, 1, dk);
    for (var i = 0; i < 3; i++) P(4 + i * 2, 4 + b, hz);
    R(9, 1 + b, 3, 3, body); P(9, 1 + b, hi); P(10, 0 + b, dk); R(11, 2 + b, 2, 1, '#3a4258'); P(11, 2 + b, hz); P(12, 3 + b, '#ffd0a0');
    P(2, 3 + b, dk); P(1, 2 + b, dk); P(0, f ? 2 : 1, hz); // Antennen-Schwanz
    if (f) { R(3, 6, 1, 3, dk); R(5, 6, 1, 2, dk); R(8, 6, 1, 3, dk); R(10, 5, 1, 2, dk); }
    else { R(4, 6, 1, 3, dk); R(3, 6, 1, 2, dk); R(9, 6, 1, 3, dk); R(8, 6, 1, 2, dk); }
    return outline(c);
  }
  function bombF(f) { // Duty-Free-Bombe: Einkaufstüte mit Flasche, Lunte mit Funke
    var c = mk(9, 12), p = painter(gx(c)), R = p.R, P = p.P;
    R(1, 4, 7, 7, '#c0186a'); R(1, 4, 7, 1, '#ff4fa8'); R(1, 10, 7, 1, '#6a0a3a'); R(1, 4, 1, 7, '#8a1050');
    P(3, 6, '#ffffff'); P(4, 6, '#ffd6ec'); P(5, 6, '#ffffff'); P(3, 8, '#ffd6ec'); P(5, 8, '#ffd6ec'); // "DF"-Etikett
    P(2, 3, '#e8dcc0'); P(6, 3, '#e8dcc0'); P(2, 2, '#e8dcc0'); P(6, 2, '#e8dcc0'); // Henkel
    R(4, 1, 2, 3, '#2a8a6a'); P(4, 1, '#7affd0'); // Flaschenhals
    P(5, 0, '#8a7a5a'); P(f ? 6 : 4, 0, f ? '#ffe600' : '#ff9a20'); // Lunte + Funke
    P(2, 11, '#121212'); P(6, 11, '#121212');
    return outline(c);
  }
  function snakeHF(f) { // Gepäckband-Schlange: Kofferkopf mit Gummiband-Maul
    var c = mk(12, 10), p = painter(gx(c)), R = p.R, P = p.P, o = f ? 1 : 0;
    R(1, 2, 8, 6, '#1c3a4a'); R(1, 2, 8, 1, '#3a6a80'); R(1, 7, 8, 1, '#0c1a24');
    R(2, 1, 3, 1, '#7a8098'); // Griff
    R(8, 3 - o, 4, 2, '#2a2a2a'); R(8, 6 + o, 4, 1, '#2a2a2a'); P(11, 3 - o, '#e8e8f0'); P(11, 6 + o, '#e8e8f0'); // Kiefer
    P(9, 5, '#ff2bd6');
    R(6, 3, 2, 2, '#080b14'); P(7, 3, '#00f0ff'); P(6, 4, '#7ff6ff');
    for (var x = 2; x < 8; x += 2) P(x, 6, '#f5d000');
    return outline(c);
  }
  function snakeSF(f) { // Kettenglied: Koffer auf Förderband-Rollen
    var c = mk(10, 8), p = painter(gx(c)), R = p.R, P = p.P;
    R(0, 5, 10, 2, '#262a34'); for (var x = (f ? 1 : 0); x < 10; x += 2) P(x, 6, '#5a6070'); // Bandsegment
    R(1, 1, 8, 4, '#2f3e64'); R(1, 1, 8, 1, '#4a5a8a'); R(1, 4, 8, 1, '#1c2640'); P(4, 0, '#7a8098'); P(5, 0, '#7a8098');
    P(2, 2, '#00f0ff'); P(7, 3, f ? '#ffb020' : '#f5d000'); R(4, 2, 2, 2, '#f5d000');
    return outline(c);
  }
  function spiderF(f) { // Wartungs-Spinne: runder Rumpf mit Warnstreifen, 6 Beine, grünes Visier
    var c = mk(15, 10), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, b = f ? 1 : 0;
    var leg = '#5a6684', legH = '#9aa4c0';
    if (f) { L(4, 4, 1, 1, leg); L(4, 5, 0, 6, leg); L(5, 6, 2, 9, leg); L(10, 4, 13, 1, leg); L(10, 5, 14, 6, leg); L(9, 6, 12, 9, leg); }
    else { L(4, 4, 0, 2, leg); L(4, 5, 1, 8, leg); L(5, 6, 3, 9, leg); L(10, 4, 14, 2, leg); L(10, 5, 13, 8, leg); L(9, 6, 11, 9, leg); }
    P(1, 1 + b, legH); P(13, 1 + b, legH);
    R(4, 2 + b, 7, 5, '#3a4460'); R(5, 1 + b, 5, 1, '#3a4460'); R(5, 2 + b, 5, 1, '#6a7898');
    for (var i = 0; i < 4; i++) P(5 + i * 2, 5 + b, '#f5d000');
    R(8, 3 + b, 3, 2, '#080b14'); P(9, 3 + b, '#9dff5a'); P(10, 4 + b, '#5aff2a'); P(f ? 8 : 10, 3 + b, '#e8ffd0');
    P(7, 0 + b, '#7a849c');
    return outline(c);
  }
  function ghostF(f) { // Pilotengeist: Pilotenmütze mit Schwingen, blasser Körper, Wisp-Schweif
    var c = mk(11, 15), p = painter(gx(c)), R = p.R, P = p.P;
    var bd = '#9ad8f0', bh = '#d8f6ff', bdk = '#4a8aa8';
    R(2, 0, 7, 2, '#1a2236'); R(1, 2, 9, 1, '#0c1220'); P(5, 0, '#f5d000'); P(4, 1, '#f5d000'); P(6, 1, '#f5d000'); // Mütze + Schwingen
    R(2, 3, 7, 6, bd); R(3, 3, 5, 1, bh); R(2, 8, 7, 1, bdk);
    R(4, 4, 1, 2, '#0a1424'); R(7, 4, 1, 2, '#0a1424'); P(4, 4, '#00f0ff'); P(7, 4, '#00f0ff'); // hohle Augen
    R(5, 7, 2, 1, '#2a5a78');
    R(1, 6, 1, 3, bd); R(9, 6, 1, 3, bd); // Arme
    R(3, 9, 5, 2, bd); R(3, 9, 5, 1, '#1a2236'); P(5, 9, '#f5d000'); // Krawatte/Uniform-Rest
    if (f) { R(3, 11, 4, 1, bdk); R(4, 12, 3, 1, bdk); P(6, 13, bdk); P(7, 14, bd); }
    else { R(4, 11, 4, 1, bdk); R(4, 12, 3, 1, bdk); P(4, 13, bdk); P(3, 14, bd); }
    return outline(c, '#04101c');
  }
  function androidF(f) { // Stewardess-Android: Hütchen, Dutt, Halstuch, pinke Augen, Rock
    var c = mk(10, 17), p = painter(gx(c)), R = p.R, P = p.P;
    var skin = '#c8ccd8', skinD = '#8a90a2', uni = '#1e2a52', uniH = '#34468a', hat = '#ff3aa8';
    R(3, 0, 4, 2, hat); P(4, 0, '#ffb0dc'); R(1, 2, 2, 3, '#2a1a2a'); P(1, 3, '#4a2a40'); // Hütchen + Dutt
    R(3, 2, 5, 5, skin); R(3, 2, 5, 1, '#2a1a2a'); P(3, 3, '#2a1a2a'); R(7, 3, 1, 3, skinD);
    P(5, 4, '#ff2bd6'); P(7, 4, '#ff2bd6'); P(6, 6, '#8a4a6a'); // Augen + Mund
    R(2, 7, 6, 1, hat); P(4, 8, hat); P(5, 8, '#ffb0dc'); // Halstuch
    R(2, 8, 6, 4, uni); R(3, 8, 4, 1, uniH); P(5, 10, '#f5d000');
    R(1, 8, 1, 4, uni); R(8, 8, 1, 4, uni); P(1, 12, skin); P(8, 12, skin);
    R(2, 12, 6, 2, '#16203e'); R(2, 12, 6, 1, uniH); // Rock
    if (f) { R(3, 14, 1, 3, skinD); R(6, 14, 1, 2, skinD); P(6, 16, '#121212'); P(3, 16, '#121212'); }
    else { R(4, 14, 1, 3, skinD); R(5, 14, 1, 3, skinD); P(4, 16, '#121212'); P(5, 16, '#121212'); }
    return outline(c);
  }
  function turretF(f) { // Funk-Turret: Dreibein, Mast, Parabolantenne, Emitter
    var c = mk(12, 14), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    L(5, 9, 1, 13, '#3c4458'); L(6, 9, 10, 13, '#3c4458'); R(5, 9, 2, 5, '#262d3e'); // Dreibein
    R(3, 6, 6, 4, '#2c3650'); R(3, 6, 6, 1, '#56617a'); for (var i = 0; i < 3; i++) P(4 + i * 2, 9, '#f5d000');
    R(8, 6, 3, 2, '#121212'); P(10, 6, f ? '#ffffff' : '#ff2bd6'); P(10, 7, '#ff2bd6'); // Emitter
    R(5, 3, 1, 3, '#7a849c'); // Mast
    R(2, 1, 6, 1, '#9aa4b8'); R(1, 0, 2, 1, '#9aa4b8'); R(7, 0, 2, 1, '#9aa4b8'); R(4, 2, 3, 1, '#6a7590'); // Schüssel
    P(5, 0, f ? '#ff2bd6' : '#ffd0f8'); // Blinklicht
    return outline(c);
  }
  [['dog', dogF], ['bomb', bombF], ['snake', snakeHF], ['snakeS', snakeSF], ['spider', spiderF], ['ghost', ghostF], ['android', androidF], ['turret', turretF]].forEach(function (q) {
    safe(function () { reg(q[0], [q[1](0), q[1](1)]); });
  });

  /* ------------------------------------------------------------------ *
   * Zufallsbosse (Playtest 3), je 2 Frames, im Spiel ×2 skaliert:
   * rb0 Zollchef Kalle 22x26 · rb1 Der Duty-Free-Dämon 24x24 · rb2 Kapitän Kerosin 22x26 · rb3 Gepäck-Hydra 28x24
   * ------------------------------------------------------------------ */
  function kalleF(f) {
    var c = mk(22, 26), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var uni = '#2e3d64', uniH = '#46589a', uniD = '#18223e', skin = '#d8a880', skinD = '#a87850', gold = '#ffc21a';
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(6, 19 + l0, 4, 6 - l0, uniD); R(5, 24, 6, 2, '#0c0f18'); R(12, 19 + l1, 4, 6 - l1, uniD); R(11, 24, 6, 2, '#0c0f18');
    R(4, 10 + b, 14, 10, uni); R(5, 10 + b, 12, 1, uniH); R(4, 17 + b, 14, 2, '#26262e'); R(10, 17 + b, 2, 2, gold); // Bauch + Gürtel
    R(10, 11 + b, 1, 6, uniD); P(8, 12 + b, gold); P(8, 15 + b, gold); P(13, 12 + b, gold); P(13, 15 + b, gold); // Knöpfe
    R(13, 11 + b, 3, 2, gold); P(14, 11 + b, '#fff6c0'); // Dienstmarke
    R(1, 10 + b, 3, 7, uni); R(1, 16 + b, 3, 2, skin); // linker Arm
    R(18, 9 + b, 3, 6, uni); R(17, 3 + b, 5, 6, '#ff9a20'); R(17, 3 + b, 5, 1, '#ffd07a'); R(18, 9 + b, 3, 1, '#7a3a08'); R(19, 1 + b, 1, 2, '#5a3a20'); R(18, 0 + b, 3, 1, '#7a5030'); // Riesenstempel
    R(7, 4 + b, 8, 6, skin); R(7, 9 + b, 8, 1, skinD); P(9, 6 + b, '#1a1206'); P(13, 6 + b, '#1a1206');
    R(8, 8 + b, 6, 1, '#4a2a10'); P(7, 8 + b, '#4a2a10'); P(14, 8 + b, '#4a2a10'); // Schnurrbart
    R(6, 1 + b, 10, 3, uniD); R(5, 3 + b, 12, 1, '#0c1220'); R(15, 3 + b, 3, 1, '#0c1220'); R(10, 1 + b, 2, 2, gold); P(10, 1 + b, '#fff6c0'); // Schirmmütze
    return outline(c);
  }
  function daemonF(f) {
    var c = mk(24, 24), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, b = f ? 1 : 0;
    var bag = '#c0186a', bagH = '#ff4fa8', bagD = '#6a0a3a', horn = '#e8dcc0';
    R(5, 1 + b, 2, 3, horn); P(4, 0 + b, horn); R(17, 1 + b, 2, 3, horn); P(19, 0 + b, horn); // Hörner
    E(12, 8 + b, 7, 5, bag); R(6, 4 + b, 12, 1, bagH); // Kopf-Tüte
    R(7, 7 + b, 3, 2, '#1a0010'); R(14, 7 + b, 3, 2, '#1a0010'); P(8, 7 + b, '#ffe600'); P(15, 7 + b, '#ffe600'); P(9, 8 + b, '#fff6c0'); P(16, 8 + b, '#fff6c0');
    R(8, 11 + b, 8, 2, '#1a0010'); for (var x = 8; x < 16; x += 2) P(x, 11 + b, '#ffffff'); // Grinsen
    R(4, 14 + b, 16, 8, bag); R(4, 14 + b, 16, 1, bagH); R(4, 21 + b, 16, 1, bagD); R(4, 14 + b, 1, 8, bagD);
    R(9, 16 + b, 6, 4, '#ffffff'); R(10, 17 + b, 4, 2, '#ff2bd6'); // "SALE"-Schild
    R(6, 12 + b, 1, 3, horn); R(17, 12 + b, 1, 3, horn); // Tütenhenkel
    // Flaschen-Arme
    R(0, 13 + (f ? 0 : 2), 3, 7, '#2a8a6a'); R(1, 11 + (f ? 0 : 2), 1, 2, '#7affd0'); R(0, 15 + (f ? 0 : 2), 3, 1, '#ffe600');
    R(21, 13 + (f ? 2 : 0), 3, 7, '#8a3a12'); R(22, 11 + (f ? 2 : 0), 1, 2, '#ffd07a'); R(21, 15 + (f ? 2 : 0), 3, 1, '#ffe600');
    P(8, 23, '#2a0010'); P(15, 23, '#2a0010'); R(7, 22, 3, 1, bagD); R(14, 22, 3, 1, bagD);
    return outline(c);
  }
  function kerosinF(f) {
    var c = mk(22, 26), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var jac = '#1a2236', jacH = '#2e3d64', gold = '#ffc21a', skin = '#d8a880', tank = '#8a8a96';
    // Tank auf dem Rücken + Flammen
    R(1, 8 + b, 4, 10, tank); R(1, 8 + b, 4, 1, '#c8c8d0'); R(2, 12 + b, 2, 1, '#ff2bd6');
    R(1, 18 + b, 4, 2, '#ff9a20'); P(2, 20 + b, f ? '#ffe600' : '#ff9a20'); P(3, 21 + b, '#ffe600'); P(f ? 1 : 3, 22, '#ffd07a');
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(7, 19 + l0, 3, 6 - l0, '#121a2e'); R(6, 24, 5, 2, '#0c0f18'); R(13, 19 + l1, 3, 6 - l1, '#121a2e'); R(12, 24, 5, 2, '#0c0f18');
    R(5, 10 + b, 12, 10, jac); R(6, 10 + b, 10, 1, jacH); R(10, 10 + b, 2, 9, '#ffffff'); R(10, 11 + b, 1, 4, '#c01830');
    R(5, 15 + b, 1, 1, gold); R(16, 15 + b, 1, 1, gold);
    for (var i = 0; i < 4; i++) R(17, 16 + b + (i & 1), 1, 1, gold); // Ärmelstreifen
    R(16, 11 + b, 3, 6, jac); R(17, 16 + b, 4, 2, '#e8e8f0'); R(19, 13 + b, 2, 3, '#ff9a20'); P(20, 12 + b, '#ffe600'); // Arm mit Zapfpistole
    R(7, 4 + b, 8, 6, skin); R(7, 6 + b, 8, 2, '#3a2a10'); R(8, 6 + b, 3, 1, '#ff9a20'); R(12, 6 + b, 3, 1, '#ff9a20'); P(9, 6 + b, '#fff0c0'); // Fliegerbrille
    R(8, 9 + b, 6, 1, '#e8e8f0'); // Bart
    R(6, 1 + b, 10, 3, jac); R(5, 3 + b, 12, 1, '#05080f'); R(6, 2 + b, 10, 1, gold); R(10, 1 + b, 2, 1, '#fff6c0'); // Kapitänsmütze
    return outline(c);
  }
  function hydraF(f) {
    var c = mk(28, 24), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    var neck = '#262a34', neckH = '#5a6070';
    // Gepäckwagen-Körper
    R(4, 15, 20, 6, '#2a5a70'); R(4, 15, 20, 1, '#5aa0c0'); R(4, 20, 20, 1, '#0c1a24'); R(4, 14, 20, 1, '#9aa4b8');
    for (var x = 6; x < 23; x += 3) P(x, 18, '#f5d000');
    R(5, 21, 3, 3, '#121212'); R(20, 21, 3, 3, '#121212'); P(6, 22, '#5a6070'); P(21, 22, '#5a6070');
    // drei Hälse (Förderband-Schläuche)
    var hs = f ? [[5, 6], [13, 2], [21, 5]] : [[4, 5], [13, 3], [22, 6]];
    for (var i = 0; i < 3; i++) {
      var hx = hs[i][0], hy = hs[i][1];
      L(hx + 2, hy + 5, 8 + i * 6, 15, neck); L(hx + 3, hy + 5, 9 + i * 6, 15, neck); P(hx + 2, hy + 7, neckH);
      // Kofferkopf
      var HC = [['#c4561a', '#ff8a3d', '#7a3010'], ['#1c6a8a', '#4ac8e8', '#0c3a4a'], ['#8a1a7a', '#ff4fd8', '#46093f']][i];
      R(hx, hy, 6, 5, HC[0]); R(hx, hy, 6, 1, HC[1]); R(hx, hy + 4, 6, 1, HC[2]); R(hx + 1, hy - 1, 3, 1, '#9aa4b8'); P(hx + 1, hy + 2, '#f5d000');
      R(hx + 3, hy + 1, 2, 2, '#080b14'); P(hx + 4, hy + 1, '#00f0ff');
      R(hx + 5, hy + 3, 2, 1, '#2a2a2a'); P(hx + 6, hy + 2 + (f ? 0 : 1), '#e8e8f0');
    }
    return outline(c);
  }
  safe(function () { reg('rb0', [kalleF(0), kalleF(1)]); });
  safe(function () { reg('rb1', [daemonF(0), daemonF(1)]); });
  safe(function () { reg('rb2', [kerosinF(0), kerosinF(1)]); });
  safe(function () { reg('rb3', [hydraF(0), hydraF(1)]); });


  /* ------------------------------------------------------------------ *
   * Rojhat's Rache – riesiger Zweihänder (zeigt nach rechts, Griff links), 58x15
   * Rabenkopf-Knauf, Rabenflügel-Parierstange, schwarz-rote Klinge mit glühenden Runen.
   * Drehpunkt (Griff) = SPR.great.px / py. 'great' + 'greatW' (weiße Silhouette über SPR.get(...,white))
   * ------------------------------------------------------------------ */
  function greatSword() {
    var W = 58, H = 15, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cy = 7;
    // Knauf: Rabenkopf
    R(1, cy - 2, 3, 5, '#14040a'); P(0, cy, '#2a0810'); P(2, cy - 1, '#ff2650'); P(1, cy - 3, '#2a0810'); P(0, cy - 2, '#e8dcc0');
    // Griff (lang, zweihändig) mit roter Wicklung
    for (var x = 4; x <= 11; x++) { P(x, cy - 1, '#14040a'); P(x, cy, (x & 1) ? '#8a1028' : '#2a0810'); P(x, cy + 1, '#14040a'); }
    // Parierstange: Rabenflügel
    R(12, cy - 6, 3, 13, '#1a0610'); R(13, cy - 6, 1, 13, '#3a0a18');
    P(11, cy - 6, '#1a0610'); P(10, cy - 7, '#1a0610'); P(11, cy + 6, '#1a0610'); P(10, cy + 7, '#1a0610');
    P(12, cy - 5, '#ff2650'); P(12, cy + 5, '#ff2650'); P(14, cy - 4, '#8a1028'); P(14, cy + 4, '#8a1028');
    R(14, cy - 1, 2, 3, '#ff2650'); P(15, cy, '#ffd0d8'); // Herzstein
    // Klinge: x 16..55, Breite 7 → spitz
    for (x = 16; x <= 56; x++) {
      var t = (x - 16) / 40, hw = x > 49 ? Math.max(0, Math.round((56 - x) * 3 / 7)) : 3;
      if (hw <= 0) { P(x, cy, '#ffe0e6'); continue; }
      R(x, cy - hw, 1, hw * 2 + 1, '#160a10');               // schwarzer Stahl
      P(x, cy - hw, '#5a0a1c');                                // Rücken
      P(x, cy + hw, '#ff2650');                                // Schneide (rot glühend)
      if (hw >= 2) P(x, cy + hw - 1, '#8a1028');
      if (hw >= 3 && x < 48) P(x, cy, (x % 2) ? '#2a0810' : '#3a0a18'); // Hohlkehle
    }
    // Runen in der Hohlkehle (kleine Glyphen)
    var RUN = [[0, -1, 0, 1, 1, 0], [-1, 0, 1, 0, 0, 1], [0, -1, 1, 1, -1, 1], [-1, -1, 1, 1, 0, 0]];
    for (var k = 0, rx = 19; rx < 46; rx += 5, k++) {
      var g = RUN[k % 4];
      P(rx, cy, '#ff3050'); P(rx + g[0], cy + g[1], '#ff6a80'); P(rx + g[2], cy + g[3], '#ff3050'); P(rx + g[4], cy + g[5], '#ffb0b8');
    }
    // Rabenfedern-Gravur nahe der Parierstange
    P(17, cy - 2, '#5a0a1c'); P(18, cy - 3, '#5a0a1c'); P(17, cy + 2, '#5a0a1c'); P(18, cy + 3, '#8a1028');
    return outline(c, '#050003');
  }
  safe(function () { reg('great', [greatSword()]); });
  SPR.great = { px: 7, py: 7, guard: 13, len: 57 };
  SPR.blade = { px: 4, py: 5, guard: 8, len: 25 };
  /* ------------------------------------------------------------------ *
   * Playtest 4: Dean's Darmbakterien – verfluchtes Zauberbuch (15x11, 4 Frames Blättern)
   * und 'bookBig' (weit geöffnet für die Seuchen-Nova, 27x17, 2 Frames)
   * Henk's Hass – Zwillingsdolch 'hdag' (13x5, Griff links, Drehpunkt SPR.hdag.px/py)
   * ------------------------------------------------------------------ */
  function bookF(f) {
    var c = mk(15, 11), p = painter(gx(c)), R = p.R, P = p.P;
    var CV = '#1d4a12', CD = '#0c1f08', PG = '#d6e49a', PS = '#a9b86a', RU = '#d0142e', TG = '#8dff3a';
    R(0, 3, 15, 6, CD); R(0, 8, 15, 2, CV); R(1, 9, 13, 1, CD);           // Deckel (Dicke) unter den Seiten
    P(0, 9, TG); P(14, 9, TG);                                            // giftgrüne Eckbeschläge
    R(1, 3, 6, 6, PG); R(8, 3, 6, 6, PG);                                 // Seiten
    R(1, 2, 5, 1, PG); R(9, 2, 5, 1, PG);                                 // Wölbung zur Mitte
    R(6, 2, 1, 7, PS); R(8, 2, 1, 7, PS); R(7, 1, 1, 9, '#3a1408');        // Bund + Rücken
    // rote Runen-Kritzeleien
    var rows = [[2, 4], [4, 4], [3, 6], [5, 6], [2, 7], [10, 4], [12, 4], [9, 6], [11, 6], [13, 7]];
    for (var i = 0; i < rows.length; i++) { P(rows[i][0], rows[i][1], RU); if (i % 2) P(rows[i][0] + 1, rows[i][1], '#8a0a1c'); }
    P(3, 5, '#4a7a1a'); P(11, 5, '#4a7a1a');
    // Blättern: eine Seite hebt sich rechts, steht senkrecht, landet links
    if (f === 1) { R(9, 0, 4, 7, '#eef6c4'); R(9, 6, 4, 1, PS); P(10, 2, RU); P(11, 4, RU); }
    else if (f === 2) { R(6, 0, 3, 8, '#eef6c4'); P(7, 0, '#ffffff'); P(7, 3, RU); }
    else if (f === 3) { R(2, 0, 4, 7, '#eef6c4'); R(2, 6, 4, 1, PS); P(3, 3, RU); P(4, 1, RU); }
    return outline(c, '#050a03');
  }
  function bookBigF(f) {
    var W = 27, H = 17, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P;
    var CV = '#1d4a12', CD = '#0c1f08', PG = '#dfeaa6', PS = '#a9b86a', RU = f ? '#ff3048' : '#d0142e', TG = '#8dff3a';
    R(0, 4, W, 10, CD); R(0, 13, W, 3, CV); R(1, 15, W - 2, 1, CD);
    P(0, 15, TG); P(W - 1, 15, TG); P(0, 4, TG); P(W - 1, 4, TG);
    R(1, 3, 12, 11, PG); R(14, 3, 12, 11, PG); R(2, 2, 10, 1, PG); R(15, 2, 10, 1, PG);
    R(12, 2, 1, 12, PS); R(14, 2, 1, 12, PS); R(13, 1, 1, 15, '#3a1408');
    // auf jeder Seite ein roter Glyphenkreis
    [[7, 8], [20, 8]].forEach(function (q) {
      p.O(q[0] + .5, q[1] + .5, 4.5, 4.5, RU);
      P(q[0], q[1] - 2, RU); P(q[0], q[1] + 2, RU); P(q[0] - 2, q[1], RU); P(q[0] + 2, q[1], RU); P(q[0], q[1], f ? '#ffffff' : '#8dff3a');
    });
    // Lesebändchen
    R(13, 14, 1, 3, '#c8102e'); P(13, 16, '#ff3048');
    return outline(c, '#050a03');
  }
  function hassDagger() {
    var c = mk(13, 5), p = painter(gx(c)), R = p.R, P = p.P;
    R(0, 2, 4, 1, '#14040a'); P(1, 2, '#c8102e'); P(3, 2, '#c8102e'); P(0, 2, '#ff1744');   // Griff mit roter Wicklung
    R(4, 0, 1, 5, '#2a0810'); P(4, 0, '#ff1744'); P(4, 4, '#ff1744');                      // Parierstange
    R(5, 1, 6, 3, '#160a10'); R(5, 3, 6, 1, '#ff1744'); R(5, 1, 6, 1, '#4a0a18');           // Klinge: schwarz, karmesin Schneide
    P(11, 2, '#160a10'); P(11, 3, '#ff1744'); P(12, 2, '#ffd0d8');                          // Spitze
    P(6, 2, '#ff1744'); P(8, 2, '#8a0a1c');                                                // Runen
    return outline(c, '#050003');
  }
  safe(function () { reg('book', [bookF(0), bookF(1), bookF(2), bookF(3)]); });
  safe(function () { reg('bookBig', [bookBigF(0), bookBigF(1)]); });
  safe(function () { reg('hdag', [hassDagger()]); });
  SPR.hdag = { px: 2, py: 2, len: 13 };
  SPR.names = Object.keys(CACHE);
  SPR.tile = safe(buildTile, mk(256, 256));
  SPR.portrait = safe(buildPortrait, mk(48, 64));
  safe(buildDecor);
  safe(buildBack);

  /* ================================================================== *
   * RUNDE 8 – Maps Karaoke / Disco / Casino: Kacheln, Deko, Map-Gegner,
   * Map-Bosse (BjörN-Familie), Urek (2. Charakter), Map-Vorschau
   * ================================================================== */
  // zusätzliche Glyphen für die 3x5-Schrift ('~' = Musiknote)
  FONT['?'] = '110001010000010'; FONT['~'] = '011010010110110'; FONT['%'] = '101001010100101';
  FONT['*'] = '000101010101000'; FONT['<'] = '001010100010001'; FONT['='] = '000111000111000';
  FONT[','] = '000000000010100'; FONT["'"] = '010010000000000';

  function drawTextS(g, str, x, y, col, sc) {
    if (!sc || sc === 1) return drawText(g, str, x, y, col);
    g.fillStyle = col;
    str = String(str).toUpperCase();
    for (var i = 0; i < str.length; i++) {
      var f = FONT[str[i]] || FONT[' '];
      for (var b = 0; b < 15; b++) if (f[b] === '1') g.fillRect(x + (i * 4 + (b % 3)) * sc, y + ((b / 3) | 0) * sc, sc, sc);
    }
  }
  function neonTextS(g, str, x, y, col, glow, sc) {
    if (!sc || sc === 1) return neonText(g, str, x, y, col, glow);
    g.save();
    var gl = glow || col, k, offs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    g.globalAlpha = 0.3; for (k = 0; k < 4; k++) drawTextS(g, str, x + offs[k][0], y + offs[k][1], gl, sc);
    g.globalAlpha = 0.14; for (k = 0; k < 4; k++) drawTextS(g, str, x + offs[k][0] * 2, y + offs[k][1] * 2, gl, sc);
    g.globalAlpha = 0.07; for (k = 0; k < 4; k++) drawTextS(g, str, x + offs[k][0] * 3, y + offs[k][1] * 3, gl, sc);
    g.restore();
    drawTextS(g, str, x, y, col, sc);
  }
  function mixA(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgbS(c3, a) { return 'rgba(' + (c3[0] | 0) + ',' + (c3[1] | 0) + ',' + (c3[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }

  /* ---------- nahtlose 256er-Kachel: Pixelpuffer mit Wrap ---------- */
  function tbuf(seed) {
    var S = 256, c = mk(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
    function ix(x, y) { x = ((Math.round(x) % S) + S) % S; y = ((Math.round(y) % S) + S) % S; return (y * S + x) * 4; }
    var T = {
      S: S, r: rng(seed),
      set: function (x, y, c3) { var i = ix(x, y); d[i] = c3[0]; d[i + 1] = c3[1]; d[i + 2] = c3[2]; d[i + 3] = 255; },
      mix: function (x, y, c3, a) { var i = ix(x, y); d[i] += (c3[0] - d[i]) * a; d[i + 1] += (c3[1] - d[i + 1]) * a; d[i + 2] += (c3[2] - d[i + 2]) * a; },
      rect: function (x, y, w, h, c3, a) {
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) { if (a == null) T.set(x + xx, y + yy, c3); else T.mix(x + xx, y + yy, c3, a); }
      },
      ell: function (cx, cy, rx, ry, c3, a, wob) {
        for (var y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (var x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
          var e = (x * x) / (rx * rx) + (y * y) / (ry * ry);
          if (wob) e += Math.sin((x + cx) * 0.7) * 0.07 + Math.cos((y + cy) * 1.1) * 0.06;
          if (e <= 1) { if (a == null) T.set(cx + x, cy + y, c3); else T.mix(cx + x, cy + y, c3, a); }
        }
      },
      map: function (bits, x, y, c3, a) { // Bitmuster (Array von Strings, '#')
        for (var yy = 0; yy < bits.length; yy++) for (var xx = 0; xx < bits[yy].length; xx++) if (bits[yy][xx] === '#') T.mix(x + xx, y + yy, c3, a == null ? 1 : a);
      },
      done: function () { g.putImageData(img, 0, 0); return c; }
    };
    return T;
  }
  function tPuddle(T, cx, cy, rx, ry, col, a) { // verschüttetes Getränk mit Glanz
    T.ell(cx, cy, rx, ry, col, a, true);
    T.ell(cx, cy, rx * 0.55, ry * 0.5, mixA(col, [255, 255, 255], 0.25), a * 0.5, true);
    for (var i = 0; i < 3; i++) T.mix(cx - rx * 0.4 + i, cy - ry * 0.4, [255, 255, 255], 0.45);
    T.mix(cx + rx * 0.3, cy + ry * 0.2, [255, 255, 255], 0.3);
    T.ell(cx + rx * 0.9, cy - ry * 0.6, 1.4, 1, col, a * 0.8); T.ell(cx - rx * 1.1, cy + ry * 0.5, 1, 1, col, a * 0.7);
  }
  var NOTE_BITS = ['...###', '...#.#', '...#.#', '...#..', '.###..', '####..', '.##...'];
  var CHIP_COLS = [[[200, 24, 40], [255, 90, 100]], [[30, 70, 200], [110, 160, 255]], [[20, 20, 26], [80, 80, 96]], [[120, 30, 170], [200, 110, 255]], [[20, 140, 70], [90, 230, 140]], [[230, 180, 30], [255, 240, 150]]];
  function tChip(T, x, y, ci) { // Jeton von oben
    var C = CHIP_COLS[ci % CHIP_COLS.length];
    T.ell(x + 1, y + 2, 3, 2, [0, 0, 0], 0.35);
    T.ell(x, y, 3, 2.2, C[0]);
    T.set(x - 3, y, [240, 240, 240]); T.set(x + 3, y, [240, 240, 240]); T.set(x, y - 2, [240, 240, 240]); T.set(x, y + 2, [240, 240, 240]);
    T.set(x, y, C[1]); T.set(x - 1, y, C[1]); T.set(x - 1, y - 1, [255, 255, 255]);
  }

  /* ---------- Karaoke: klebrige dunkle Dielen + Bühnenteppich-Bahn ---------- */
  function tileKaraoke() {
    var T = tbuf(4711), r = T.r, S = 256, x, y, k;
    for (var row = 0; row < 16; row++) {
      var y0 = row * 16, off = (r() * 256) | 0, pos = 0;
      while (pos < 256) {
        var len = 40 + ((r() * 80) | 0); if (pos + len > 256 || 256 - pos - len < 24) len = 256 - pos;
        var v = (r() * 10) | 0, base = [32 + v, 19 + ((v * 0.6) | 0), 25 + (v >> 1)], gs = r() * 9;
        for (y = 1; y < 16; y++) for (x = 0; x < len; x++) {
          var gr = Math.sin(x * 0.07 + gs + Math.sin(x * 0.021 + gs * 3) * 2.4 + y * 0.75);
          T.set(off + pos + x, y0 + y, base);
          if (gr > 0.86) T.mix(off + pos + x, y0 + y, [17, 9, 13], 0.55);
          else if (gr < -0.93) T.mix(off + pos + x, y0 + y, [62, 40, 44], 0.3);
        }
        for (y = 1; y < 16; y++) T.set(off + pos, y0 + y, [9, 5, 8]);
        T.set(off + pos + 3, y0 + 4, [8, 5, 7]); T.set(off + pos + 3, y0 + 11, [8, 5, 7]);
        T.mix(off + pos + 4, y0 + 4, [90, 70, 70], 0.4);
        pos += len;
      }
      for (x = 0; x < S; x++) { T.set(x, y0, [8, 5, 8]); T.mix(x, y0 + 1, [70, 46, 50], 0.3); }
    }
    // klebrige Flecken
    for (k = 0; k < 26; k++) T.ell(r() * S, r() * S, 4 + r() * 12, 3 + r() * 7, [10, 6, 9], 0.28, true);
    // Kabel (nahtlos: ganzzahlige Perioden)
    function cable(base, amp, ph, col, vert) {
      for (var t = 0; t < S; t++) {
        var o = base + amp * Math.sin(t / S * Math.PI * 2 + ph) + 3 * Math.sin(t / S * Math.PI * 6 + ph * 2);
        var px = vert ? o : t, py = vert ? t : o;
        if (vert) { T.mix(px + 2, py, [0, 0, 0], 0.4); T.set(px, py, mixA(col, [255, 255, 255], 0.18)); T.set(px + 1, py, col); }
        else { T.mix(px, py + 2, [0, 0, 0], 0.4); T.set(px, py, mixA(col, [255, 255, 255], 0.18)); T.set(px, py + 1, col); }
      }
      for (var q = 0; q < 3; q++) { // Gaffa-Streifen über dem Kabel
        var tt = (q * 90 + ph * 40) % S, oo = base + amp * Math.sin(tt / S * Math.PI * 2 + ph) + 3 * Math.sin(tt / S * Math.PI * 6 + ph * 2);
        if (vert) T.rect(oo - 2, tt, 6, 4, [80, 80, 88]); else T.rect(tt, oo - 2, 4, 6, [80, 80, 88]);
      }
    }
    cable(96, 22, 0.7, [14, 14, 18], false);
    cable(60, 18, 2.1, [20, 24, 52], true);
    // verschüttete Getränke
    tPuddle(T, 70, 40, 11, 6, [150, 100, 24], 0.3);
    tPuddle(T, 190, 120, 8, 5, [160, 30, 120], 0.28);
    tPuddle(T, 120, 150, 6, 4, [30, 120, 190], 0.26);
    tPuddle(T, 30, 140, 9, 5, [150, 100, 24], 0.26);
    tPuddle(T, 236, 30, 6, 4, [40, 170, 80], 0.22);
    // umgekipptes Glas
    T.rect(83, 37, 5, 3, [170, 200, 215], 0.75); T.rect(88, 37, 1, 3, [230, 245, 255], 0.9); T.mix(84, 38, [255, 255, 255], 0.8);
    // Neon-Noten-Sticker
    T.map(NOTE_BITS, 150, 60, [0, 234, 255], 0.32); T.map(NOTE_BITS, 20, 90, [255, 43, 214], 0.3); T.map(NOTE_BITS, 214, 150, [245, 208, 0], 0.28);
    // Kronkorken, Konfetti, Popcorn
    for (k = 0; k < 18; k++) { x = r() * S; y = r() * S; T.set(x, y, [200, 160, 40]); T.set(x + 1, y, [140, 100, 20]); }
    var CONF = [[255, 43, 214], [0, 234, 255], [245, 208, 0], [61, 255, 122]];
    for (k = 0; k < 50; k++) T.mix(r() * S, r() * S, CONF[k & 3], 0.55);
    for (k = 0; k < 10; k++) { x = r() * S; y = r() * S; T.set(x, y, [230, 220, 180]); T.mix(x + 1, y, [230, 220, 180], 0.6); }
    return T.done();
  }

  /* ---------- Disco: LED-Tanzfläche (dunkel; Licht pulsiert über discoTile / drawDecor) ---------- */
  var DISCO_COLS = [[255, 43, 214], [0, 234, 255], [245, 208, 0], [150, 80, 255], [61, 255, 122], [255, 96, 40]];
  function discoCellCol(ix, iy) { return DISCO_COLS[hash2((ix & 7) + 11, (iy & 7) + 3) % DISCO_COLS.length]; }
  function tileDisco(lit) {
    var T = tbuf(1977), r = T.r, x, y, ix, iy, k;
    for (iy = 0; iy < 8; iy++) for (ix = 0; ix < 8; ix++) {
      var col = discoCellCol(ix, iy), Lv = lit ? lit(ix, iy) : 0, X = ix * 32, Y = iy * 32;
      for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) {
        var c3;
        if (x < 2 || y < 2) c3 = [5, 4, 9];
        else {
          var rad = Math.max(Math.abs(x - 16.5), Math.abs(y - 16.5)) / 15;
          var a = 0.03 + (1 - rad) * 0.05 + Lv * (0.34 + (1 - rad) * 0.4);
          c3 = mixA([11, 9, 19], col, a);
          if ((x & 3) === 0 && (y & 3) === 0 && x > 3 && y > 3) c3 = mixA(c3, col, 0.15 + Lv * 0.5);
          if (x === 2 || y === 2) c3 = mixA(c3, [70, 62, 100], 0.45);
          else if (x === 31 || y === 31) c3 = mixA(c3, [0, 0, 0], 0.5);
          if (Lv > 0.5 && rad < 0.25) c3 = mixA(c3, [255, 255, 255], 0.25 * Lv);
        }
        T.set(X + x, Y + y, c3);
      }
    }
    // Schuhabrieb (Bögen) + Glitzer
    for (k = 0; k < 16; k++) {
      var cx = r() * 256, cy = r() * 256, rr = 4 + r() * 8, a0 = r() * 6;
      for (var s = 0; s < 10; s++) T.mix(cx + Math.cos(a0 + s * 0.12) * rr, cy + Math.sin(a0 + s * 0.12) * rr, [0, 0, 0], 0.3);
    }
    var GL = [[255, 255, 255], [255, 160, 240], [160, 250, 255], [255, 236, 140]];
    for (k = 0; k < 140; k++) { x = r() * 256; y = r() * 256; T.mix(x, y, GL[k & 3], 0.5 + r() * 0.4); }
    for (k = 0; k < 14; k++) {
      x = r() * 256; y = r() * 256; var gc = GL[k & 3];
      T.set(x, y, gc); T.mix(x - 1, y, gc, 0.5); T.mix(x + 1, y, gc, 0.5); T.mix(x, y - 1, gc, 0.5); T.mix(x, y + 1, gc, 0.5);
    }
    return T.done();
  }
  // Runde 10: Tanzfläche ist STATISCH – keine Farbwechsel im Takt. Feste, dezente LED-Akzente.
  var DISCO_STATIC_LIT = function (x, y) { var h = hash2(x * 7 + 1, y * 5 + 2) % 9; return h === 0 ? 0.26 : (h === 1 || h === 2 ? 0.11 : 0); };
  var DISCO_STATIC = null, discoTileUsed = -1e9;
  function discoTile() {
    discoTileUsed = Date.now();
    if (!DISCO_STATIC) DISCO_STATIC = safe(function () { return tileDisco(DISCO_STATIC_LIT); }, null) || SPR.tiles.disco;
    return DISCO_STATIC;
  }

  /* ---------- Casino: Harlekin-Teppich rot/grün mit Gold-Rauten, Goldbordüre, Jetons ---------- */
  function tileCasino() {
    var T = tbuf(1801), r = T.r, x, y, k;
    for (y = 0; y < 256; y++) for (x = 0; x < 256; x++) {
      var a = x + y, b = x - y + 512, kk = Math.floor(a / 32), m = Math.floor(b / 32);
      var green = ((kk + m) & 1) === 1;
      T.set(x, y, green ? [11, 40, 28] : [66, 9, 21]);
      var la = a % 32, lb = b % 32;
      if (la === 0 || lb === 0) T.set(x, y, [148, 106, 34]);
      else if (la === 1 || lb === 1) T.mix(x, y, [0, 0, 0], 0.35);
      else if (la === 31 || lb === 31) T.mix(x, y, [255, 220, 140], 0.06);
    }
    // Motive in den Rautenmitten
    for (y = 0; y < 256; y += 32) for (x = 0; x < 256; x += 32) {
      var cs = [[x + 16, y], [x, y + 16]];
      for (k = 0; k < 2; k++) {
        var cx = cs[k][0], cy = cs[k][1], green2 = ((Math.floor((cx + cy) / 32) + Math.floor((cx - cy + 512) / 32)) & 1) === 1;
        if (!green2) { T.set(cx, cy - 1, [200, 150, 50]); T.set(cx - 1, cy, [200, 150, 50]); T.set(cx + 1, cy, [200, 150, 50]); T.set(cx, cy + 1, [200, 150, 50]); T.set(cx, cy, [255, 230, 150]); }
        else { T.set(cx - 1, cy, [5, 24, 15]); T.set(cx + 1, cy, [5, 24, 15]); T.set(cx, cy - 1, [5, 24, 15]); T.set(cx, cy, [5, 24, 15]); T.set(cx, cy + 1, [5, 24, 15]); T.set(cx, cy + 2, [5, 24, 15]); }
      }
    }
    // Teppichflor
    for (k = 0; k < 12000; k++) T.mix(r() * 256, r() * 256, r() < 0.5 ? [0, 0, 0] : [255, 230, 200], 0.08 + r() * 0.08);
    var chips = [[40, 30], [150, 80], [96, 180], [230, 150]];
    for (k = 0; k < chips.length; k++) tChip(T, chips[k][0], chips[k][1], k * 7 + 1);
    return T.done();
  }

  /* ---------- Deko-Bausteine (vorgebacken) ---------- */
  function carpetSpr(W, H, kind) { // Bühnenteppich (karaoke) bzw. Gold-Läufer (casino), vorgebacken
    var c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data, r = rng(W * 7 + H), x, y;
    function set(x, y, c3, a) { var i = (y * W + x) * 4; if (a == null) { d[i] = c3[0]; d[i + 1] = c3[1]; d[i + 2] = c3[2]; d[i + 3] = 255; } else { d[i] += (c3[0] - d[i]) * a; d[i + 1] += (c3[1] - d[i + 1]) * a; d[i + 2] += (c3[2] - d[i + 2]) * a; } }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var e = Math.min(x, y, W - 1 - x, H - 1 - y), c3;
      if (kind === 'karaoke') {
        var mx = (x + ((y >> 4) & 1) * 8) % 16, dm = Math.abs(mx - 8) + Math.abs((y % 16) - 8);
        c3 = dm === 5 ? [84, 18, 62] : (dm < 2 ? [110, 26, 74] : [44, 9, 33]);
      } else {
        var mx2 = x % 12, dm2 = Math.abs(mx2 - 6) + Math.abs((y % 12) - 6);
        c3 = dm2 === 6 ? [24, 70, 46] : [10, 34, 24];
      }
      set(x, y, c3);
      if (r() < 0.2) set(x, y, r() < 0.5 ? [0, 0, 0] : [255, 230, 210], 0.12);
      if (e === 0) set(x, y, [10, 4, 8]); else if (e === 1 || (kind !== 'karaoke' && e === 4)) set(x, y, [214, 162, 54]);
      else if (e === 2 || (kind !== 'karaoke' && e === 5)) set(x, y, [116, 78, 22]);
      else if (kind !== 'karaoke' && e === 3) set(x, y, [30, 8, 14]);
      if (e === 1 && (x + y) % 8 === 0) set(x, y, [255, 230, 150]);
    }
    g.putImageData(im, 0, 0);
    var p = painter(g), i;
    if (kind === 'karaoke') {
      var tape = [[30, 70, '#ff3cbe'], [W - 40, 84, '#f5d000'], [W >> 1, H - 18, '#00eaff']];
      for (var k = 0; k < 3; k++) for (i = -3; i <= 3; i++) { p.P(tape[k][0] + i, tape[k][1] + i, tape[k][2]); p.P(tape[k][0] + i, tape[k][1] - i, tape[k][2]); }
    } else {
      [[8, 8], [W - 9, 8], [8, H - 9], [W - 9, H - 9]].forEach(function (q) { p.P(q[0], q[1] - 1, CY); p.R(q[0] - 1, q[1], 3, 1, CY); p.P(q[0], q[1] + 1, CY); p.P(q[0], q[1], '#ffffff'); });
    }
    return c;
  }
  function neonSign(text, col, sc, poles, glow) {
    sc = sc || 1;
    var tw = textW(text) * sc, th = 5 * sc, pad = 3 + sc;
    var w = tw + pad * 2 + 2, ph = th + pad * 2, poleH = poles ? 12 : 0;
    var c = mk(w + 6, ph + poleH + 6), g = gx(c), p = painter(g), ox = 3, oy = 3, rgb = hexRGB(col);
    g.fillStyle = rgbS(rgb, 0.08); g.fillRect(0, 0, w + 6, ph + 6); g.fillRect(1, 1, w + 4, ph + 4);
    if (poles) {
      p.R(ox + 3, oy + ph, 2, poleH, '#2a2e3a'); p.R(ox + w - 5, oy + ph, 2, poleH, '#2a2e3a');
      p.R(ox + 3, oy + ph, 1, poleH, '#454b5c'); p.R(ox + w - 5, oy + ph, 1, poleH, '#454b5c');
      p.R(ox + 1, oy + ph + poleH - 1, 6, 1, '#14161e'); p.R(ox + w - 7, oy + ph + poleH - 1, 6, 1, '#14161e');
    }
    p.R(ox, oy, w, ph, '#0a0810');
    p.R(ox, oy, w, 1, col); p.R(ox, oy + ph - 1, w, 1, col); p.R(ox, oy, 1, ph, col); p.R(ox + w - 1, oy, 1, ph, col);
    g.globalAlpha = 0.3; p.R(ox + 2, oy + 2, w - 4, 1, col); p.R(ox + 2, oy + ph - 3, w - 4, 1, col); g.globalAlpha = 1;
    p.R(ox + 1, oy + 1, w - 2, 1, 'rgba(255,255,255,0.2)');
    neonTextS(g, text, ox + pad + 1, oy + pad, '#ffffff', glow || col, sc);
    p.P(ox + 1, oy + 1, '#ffffff');
    return c;
  }
  function spkBox(p, x, y, w, h) {
    p.R(x, y, w, h, '#14141a'); p.R(x, y, w, 1, '#3e3e4c'); p.R(x, y, 1, h, '#2a2a36'); p.R(x, y + h - 1, w, 1, '#08080a');
    var rr = Math.min(w, h * 0.55) / 2 - 1.5, cx = x + w / 2, cy = y + h * 0.64;
    p.E(cx, cy, rr, rr, '#0a0a0e'); p.O(cx, cy, rr, rr, '#4a4a5c'); p.E(cx, cy, rr * 0.38, rr * 0.38, '#2c2c38'); p.P(Math.floor(cx) - 1, Math.floor(cy) - 1, '#6a6a7c');
    var tr = Math.max(1.5, rr * 0.42), ty = y + h * 0.22;
    p.E(cx, ty, tr, tr, '#0a0a0e'); p.O(cx, ty, tr, tr, '#5a5a6c');
  }
  function stageSpr() { // Karaoke-Bühne 128x82
    var W = 128, H = 82, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, x, y, i;
    for (x = 6; x < 122; x++) { // Vorhang
      var q = x & 3;
      R(x, 6, 1, 32, q === 0 ? '#3a0412' : (q === 2 ? '#b02a48' : (q === 1 ? '#8a1430' : '#6a0a24')));
    }
    for (x = 6; x < 122; x += 4) { P(x + 1, 37, '#2a020c'); P(x + 2, 37, '#2a020c'); }
    R(4, 2, 120, 5, '#2a0a14'); R(4, 2, 120, 1, '#e0a838'); R(4, 6, 120, 1, '#8a5a14');
    for (x = 5; x < 123; x += 2) P(x, 7, (x & 2) ? '#e0a838' : '#8a5a14');
    E(16, 30, 2, 2, '#e0a838'); E(112, 30, 2, 2, '#e0a838');             // Raffhalter
    R(2, 38, 124, 26, '#3a0a2e'); R(2, 38, 124, 1, '#e0a838');           // Bühnenteppich
    for (y = 40; y < 63; y += 4) for (x = 4 + ((y >> 2) & 1) * 4; x < 125; x += 8) P(x, y, '#5a1646');
    R(2, 64, 124, 12, '#2a1a14'); R(2, 64, 124, 1, '#6a4a30');            // Bühnenkante (Holz)
    for (x = 6; x < 126; x += 10) R(x, 65, 1, 11, '#160c08');
    R(2, 75, 124, 1, '#0c0806');
    for (i = 0; i < 10; i++) { R(8 + i * 12, 68, 4, 3, '#0c0c10'); P(9 + i * 12, 69, '#3a3a44'); }   // Rampenlicht-Gehäuse
    spkBox(p, 5, 14, 20, 34); spkBox(p, 103, 14, 20, 34);
    R(7, 10, 16, 4, '#1c1c24'); R(105, 10, 16, 4, '#1c1c24'); P(9, 11, '#3dff7a'); P(119, 11, '#ff3355');
    function wedge(wx, wy) { R(wx, wy, 14, 7, '#18181e'); R(wx + 1, wy, 12, 1, '#3e3e4c'); R(wx + 2, wy + 2, 10, 4, '#0a0a0e'); for (var k = 0; k < 5; k++) P(wx + 3 + k * 2, wy + 3, '#2e2e3a'); }
    wedge(32, 54); wedge(82, 54);
    E(64, 57, 5, 1.6, '#16161c'); P(62, 57, '#3a3a46');                   // Mikrofonständer
    L(64, 57, 64, 38, '#8a93a8'); L(65, 57, 65, 40, '#4a5060'); L(64, 38, 70, 33, '#8a93a8');
    R(69, 30, 3, 4, '#2a2a34'); R(70, 30, 2, 2, '#c8cdd8'); P(70, 30, '#ffffff');
    L(64, 58, 56, 61, '#0a0a0e'); L(56, 61, 44, 60, '#0a0a0e');            // Kabel zum Monitor
    for (i = -2; i <= 2; i++) { P(88 + i, 46 + i, '#ff3cbe'); P(88 + i, 46 - i, '#ff3cbe'); }  // Gaffa-X
    R(96, 54, 2, 3, '#e0a020'); P(96, 53, '#ffffff'); P(97, 53, '#ffffff');   // vergessenes Bier
    R(22, 56, 7, 5, '#e8e4d8'); L(23, 57, 27, 57, '#6a6a7a'); L(23, 59, 26, 59, '#6a6a7a'); // Setlist
    outline(c);
    return c;
  }
  function barSpr() { // Bar-Tresen mit Flaschenregal 120x56
    var W = 120, H = 56, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, E = p.E, r = rng(77), x, i;
    R(0, 0, W, 20, '#160a12'); R(0, 0, W, 1, '#2e1a26');
    R(40, 2, 40, 7, '#0c1820'); R(41, 3, 38, 5, '#12303c');                 // Spiegel
    R(0, 9, W, 2, '#4a2a1a'); R(0, 19, W, 2, '#4a2a1a'); R(0, 9, W, 1, '#7a4a2a'); R(0, 19, W, 1, '#7a4a2a');
    var BC = ['#2a8a4a', '#8a3a12', '#c8c8d8', '#5a1a8a', '#c81e3a', '#1a6aaa', '#d8a020'];
    for (var sh = 0; sh < 2; sh++) {
      var by = sh ? 19 : 9;
      for (x = 2; x < W - 3; x += 3 + ((r() * 3) | 0)) {
        if (!sh && x > 38 && x < 80) continue;
        var bh = 4 + ((r() * 4) | 0), bc = BC[(r() * BC.length) | 0];
        R(x, by - bh, 2, bh, bc); P(x, by - bh - 1, bc); P(x, by - bh - 2, '#1a1a1a'); P(x, by - bh + 1, 'rgba(255,255,255,0.5)');
      }
    }
    neonText(g, 'BAR', 54, 3, '#ffffff', MG);
    R(0, 24, W, 8, '#3a2016'); R(0, 24, W, 1, '#7a4a2a'); R(0, 31, W, 1, '#1a0c08');  // Tresenplatte
    R(0, 32, W, 1, '#d8a838');                                               // Messingleiste
    R(0, 33, W, 13, '#22120c'); for (x = 4; x < W; x += 12) { R(x, 35, 9, 9, '#2c1810'); R(x, 35, 9, 1, '#3e2418'); }
    R(0, 45, W, 1, CY);                                                      // LED-Leiste
    for (i = 0; i < 3; i++) { var tx = 12 + i * 6; R(tx, 20, 2, 6, '#9aa4b8'); P(tx, 20, '#ffffff'); R(tx - 1, 17, 4, 3, ['#c81e3a', '#f5d000', '#2a8a4a'][i]); }   // Zapfhähne
    function glass(gx0, gy0, fill) { R(gx0, gy0, 3, 4, 'rgba(190,230,255,0.55)'); R(gx0, gy0 + 4 - fill, 3, fill, '#e0a020'); P(gx0, gy0, '#ffffff'); }
    glass(34, 25, 3); glass(46, 26, 1); glass(88, 25, 4); glass(95, 26, 2);
    R(60, 24, 6, 6, 'rgba(190,230,255,0.4)'); R(60, 27, 6, 3, '#3dbd5a'); P(61, 26, '#f5d000'); P(64, 25, '#ffffff');  // Trinkgeld-Glas
    P(62, 28, '#f5d000'); P(63, 29, '#c8c8d8');
    E(108, 27, 2.5, 1.5, '#d8a838'); P(108, 25, '#fff0a0');                 // Glocke
    E(76, 27, 2, 2, '#f5e020'); P(76, 27, '#fffbe0');                       // einsame Zitrone
    for (i = 0; i < 4; i++) { var sx = 14 + i * 28; R(sx + 2, 50, 1, 5, '#8a93a8'); E(sx + 2.5, 49, 4, 2.2, '#c01830'); P(sx + 1, 48, '#ff5a6a'); R(sx, 55, 6, 1, '#3a3e4a'); }
    outline(c);
    return c;
  }
  var TV_LINES = ['LALALA', 'OH OH OH', 'NANANA', 'TEXT???', 'SCHIEF!', 'JA JA JA'];
  function tvSpr(k) { // Karaoke-Textmonitor 36x34
    var c = mk(36, 34), g = gx(c), p = painter(g), R = p.R, P = p.P;
    R(17, 24, 2, 8, '#3a3e4a'); R(11, 32, 14, 2, '#22252e');
    R(1, 1, 34, 23, '#1a1a22'); R(1, 1, 34, 1, '#3e3e4c');
    R(3, 3, 30, 19, '#0a0a3a'); R(3, 3, 30, 6, '#10104a');
    var s = TX(TV_LINES[k % TV_LINES.length]);
    drawText(g, s, 18 - (textW(s) >> 1), 7, '#ffffff');
    drawText(g, '~', 4, 15, MG); R(9, 17, 22, 1, '#2a2a6a'); R(9, 17, 6 + k * 3, 1, '#f5d000');
    P(33, 23, '#3dff7a');
    outline(c);
    return c;
  }
  function noteSpr(col) { // Neon-Note auf Ständer 16x26
    var c = mk(16, 26), g = gx(c), p = painter(g), L = p.L, E = p.E, rgb = hexRGB(col);
    p.R(7, 19, 2, 6, '#2a2e3a'); p.R(4, 25, 8, 1, '#1a1d26');
    g.fillStyle = rgbS(rgb, 0.12); g.fillRect(0, 0, 16, 20);
    E(5, 15, 3.2, 2.4, col); E(5, 15, 1.6, 1.0, '#0a0810');
    L(8, 15, 8, 2, col); L(8, 2, 13, 5, col); L(13, 5, 13, 9, col); L(9, 3, 12, 6, col);
    p.P(8, 2, '#ffffff'); p.P(7, 14, '#ffffff');
    return c;
  }
  function barTableSpr(seed) { // Stehtisch mit Drinks 22x18
    var c = mk(22, 18), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, r = rng(seed);
    E(11, 9, 10, 7, '#2a1a14'); E(11, 8, 10, 7, '#4a2a1e'); p.O(11, 8, 10, 7, '#d8a838');
    E(11, 8, 1.5, 1.2, '#f5d000'); P(11, 7, '#ffffff');                     // Kerze
    var dc = ['#e0a020', '#ff2bd6', '#00eaff', '#3dff7a'];
    for (var i = 0; i < 3; i++) { var dx = 5 + ((r() * 11) | 0), dy = 5 + ((r() * 5) | 0); R(dx, dy, 2, 2, dc[(r() * 4) | 0]); P(dx, dy, '#ffffff'); }
    P(16, 11, '#c8c8d8'); P(17, 12, '#c8c8d8');                             // Strohhalm
    outline(c);
    return c;
  }
  // Disco
  function djSpr() { // DJ-Pult "INFERNO 1024" 100x56
    var W = 100, H = 56, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, x;
    R(44, 1, 14, 9, '#2a2a34'); R(45, 2, 12, 6, '#101018'); P(51, 4, '#ff2650'); P(50, 5, '#ff2650'); P(52, 5, '#ff2650');  // Laptop
    R(42, 10, 18, 1, '#3a3a46');
    R(0, 10, W, 15, '#1e1a26'); R(0, 10, W, 1, '#4a4458'); R(0, 24, W, 1, '#0c0a10');   // Pultfläche
    [22, 78].forEach(function (tx) {                                           // Plattenspieler
      R(tx - 12, 11, 24, 13, '#2a2632'); R(tx - 12, 11, 24, 1, '#46405a');
      E(tx - 1, 17.5, 6.5, 5.5, '#08080c'); p.O(tx - 1, 17.5, 5, 4, '#22222a'); E(tx - 1, 17.5, 2, 1.6, tx < 50 ? MG : CY);
      L(tx + 8, 12, tx + 9, 18, '#c8cdd8'); L(tx + 9, 18, tx + 5, 20, '#c8cdd8'); P(tx + 8, 12, '#ffffff');
    });
    R(38, 12, 24, 11, '#16141c'); R(38, 12, 24, 1, '#34303e');                 // Mixer
    for (x = 0; x < 4; x++) { P(41 + x * 6, 14, '#9aa4b8'); R(41 + x * 6, 17, 1, 5, '#0a0a0e'); R(40 + x * 6, 18 + (x & 1) * 2, 3, 1, '#c8cdd8'); }
    E(30, 8, 3, 2, '#14141a'); p.O(30, 8, 3, 2, '#5a5a6c');                   // Kopfhörer
    R(0, 25, W, 27, '#120a14'); R(0, 25, W, 1, '#2e1e30');                    // Front
    for (x = 0; x < W; x++) {                                                  // Flammen-Dekor (Inferno!)
      var fh = 6 + Math.round(3 * Math.sin(x * 0.55) + 2 * Math.sin(x * 1.37 + 1));
      R(x, 52 - fh, 1, fh, '#8a1a08'); R(x, 52 - Math.max(1, fh - 3), 1, Math.max(1, fh - 3), '#e0501a');
      if (fh > 7) R(x, 52 - (fh - 6), 1, fh - 6, '#f5c21a');
    }
    neonText(g, 'INFERNO 1024', 50 - (textW('INFERNO 1024') >> 1), 30, '#ffffff', '#ff5a1a');
    R(2, 27, W - 4, 1, '#ff5a1a'); R(2, 38, W - 4, 1, '#3a1410');
    R(0, 52, W, 3, '#0a060c'); R(0, 55, W, 1, '#1a1020');
    outline(c);
    return c;
  }
  function stackSpr() { var c = mk(26, 46), p = painter(gx(c)); spkBox(p, 0, 0, 26, 22); spkBox(p, 0, 22, 26, 22); p.R(1, 44, 24, 2, '#0a0a0e'); p.P(3, 2, '#3dff7a'); return outline(c); }
  function mirrorBallSpr(f) { // Spiegelkugel 20x28 (Kette nach oben)
    var c = mk(20, 28), g = gx(c), p = painter(g), x, y;
    p.R(10, 0, 1, 8, '#5a5a6a'); p.R(9, 7, 3, 2, '#8a8a9a');
    for (y = 9; y < 27; y++) for (x = 1; x < 20; x++) {
      var dx = (x + 0.5 - 10.5) / 9, dy = (y + 0.5 - 18) / 9, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      var fac = (((x >> 1) + (y >> 1)) & 1), sh = (dx - dy) * 0.5;
      var col = fac ? (sh > 0.15 ? '#e8eef8' : '#a8b0c4') : (sh > 0.15 ? '#9aa4b8' : '#5a6276');
      if (d2 > 0.75) col = fac ? '#6a7286' : '#3e4456';
      var hsh = hash2(x >> 1, (y >> 1) + f * 13) % 17;
      if (hsh === 0) col = '#ffffff'; else if (hsh === 1) col = MG; else if (hsh === 2) col = CY;
      p.P(x, y, col);
    }
    p.P(f ? 6 : 14, f ? 13 : 12, '#ffffff'); p.P(f ? 13 : 7, f ? 21 : 22, '#ffffff');
    return outline(c);
  }
  function fixtureSpr() { var c = mk(10, 9), p = painter(gx(c)); p.R(1, 4, 8, 5, '#22222c'); p.R(1, 4, 8, 1, '#44445a'); p.E(5, 3.5, 3.2, 3.2, '#3a3a48'); p.E(5, 3.5, 1.8, 1.8, '#d8e0f0'); p.P(4, 2, '#ffffff'); return outline(c); }
  function ropeSpr() { // Samtkordel mit Messingpfosten + VIP-Schildchen 62x20
    var c = mk(62, 20), g = gx(c), p = painter(g), R = p.R, P = p.P, i, x;
    var posts = [2, 30, 58];
    for (i = 0; i < 2; i++) for (x = posts[i] + 2; x < posts[i + 1]; x++) {
      var t = (x - posts[i]) / (posts[i + 1] - posts[i]), y = 6 + Math.round(Math.sin(t * Math.PI) * 5);
      P(x, y, '#b0102a'); P(x, y + 1, '#6a0818'); if (x % 3 === 0) P(x, y, '#ff3a5a');
    }
    for (i = 0; i < 3; i++) { R(posts[i], 4, 2, 12, '#c89a2a'); P(posts[i], 4, '#fff0a0'); R(posts[i] - 1, 2, 4, 2, '#e8c050'); R(posts[i] - 2, 16, 6, 2, '#8a6a1a'); }
    R(39, 10, 13, 8, '#0a0810'); R(39, 10, 13, 1, '#ffc21a'); R(39, 17, 13, 1, '#ffc21a'); drawText(g, 'VIP', 40, 12, '#ffc21a');
    return outline(c);
  }
  // Casino
  function ravenDiamond(p, cx, cy, s, col) { // Rabe im Diamanten (10/24-Vibe)
    var i;
    for (i = 0; i <= s; i++) { p.P(cx - s + i, cy - i, col); p.P(cx + s - i, cy - i, col); p.P(cx - s + i, cy + i, col); p.P(cx + s - i, cy + i, col); }
    for (i = 1; i < s; i++) { p.R(cx - s + i + 1, cy - i, (s - i) * 2 - 1, 1, '#06080e'); p.R(cx - s + i + 1, cy + i, (s - i) * 2 - 1, 1, '#06080e'); }
    p.R(cx - s + 1, cy, s * 2 - 1, 1, '#06080e');
    // Rabe: Kopf + Schnabel nach rechts, Flügel
    var k = Math.max(1, Math.round(s / 5));
    p.R(cx - k * 2, cy - k * 2, k * 3, k * 2, '#1a1a26'); p.R(cx + k, cy - k, k * 2, k, '#3a3a4a');
    p.R(cx - k * 3, cy, k * 5, k * 2, '#1a1a26'); p.R(cx - k * 3, cy + k * 2, k * 2, k, '#1a1a26');
    p.P(cx, cy - k * 2 + Math.floor(k / 2), '#ff2650');
  }
  function wheelSpr(rot) { // Roulette-Kessel 27x27, rot = 0..1
    var c = mk(27, 27), p = painter(gx(c)), x, y, cx = 13.5, cy = 13.5;
    for (y = 0; y < 27; y++) for (x = 0; x < 27; x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 13.2) continue;
      var col;
      if (d > 11.6) col = '#4a2410'; else if (d > 10.6) col = '#d8a838';
      else if (d > 7) {
        var a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1 + rot) % 1, idx = Math.floor(a * 18);
        col = idx === 0 ? '#1a8a3a' : (idx & 1 ? '#c01828' : '#121216');
        if (d < 7.8) col = '#2a1408';
      } else if (d > 3) col = d < 5 ? '#e8c050' : '#b08020';
      else col = '#5a3a10';
      p.P(x, y, col);
    }
    var a2 = rot * Math.PI * 2;
    for (var k = 0; k < 4; k++) { var aa = a2 + k * Math.PI / 2; p.P(Math.floor(cx + Math.cos(aa) * 4), Math.floor(cy + Math.sin(aa) * 4), '#fff0a0'); }
    p.R(12, 12, 3, 3, '#fff0a0'); p.P(13, 13, '#ffffff');
    return c;
  }
  function rouletteSpr() { // Tisch 78x46 (Kessel wird animiert drübergezeichnet)
    var W = 78, H = 46, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, x, y;
    R(2, 0, W - 4, H, '#3a1c0e'); R(0, 2, W, H - 4, '#3a1c0e'); R(1, 1, W - 2, H - 2, '#3a1c0e');
    R(3, 3, W - 6, H - 6, '#d8a838'); R(4, 4, W - 8, H - 8, '#0e5a32');
    for (y = 5; y < H - 5; y += 2) for (x = 5 + (y & 2); x < W - 5; x += 4) P(x, y, '#0c5029');
    R(4, 4, W - 8, 1, '#1a7a46');
    var gx0 = 36, gy0 = 9;                                                     // Wett-Raster
    R(gx0 - 4, gy0, 4, 24, '#1a8a3a'); P(gx0 - 3, gy0 + 11, '#ffffff'); P(gx0 - 2, gy0 + 11, '#ffffff');
    for (var cy = 0; cy < 3; cy++) for (var cx = 0; cx < 9; cx++) R(gx0 + cx * 4, gy0 + cy * 8, 4, 8, ((cx + cy) & 1) ? '#c01828' : '#121216');
    for (x = 0; x <= 9; x++) R(gx0 + x * 4, gy0, 1, 24, '#d8a838');
    for (y = 0; y <= 3; y++) R(gx0 - 4, gy0 + y * 8, 40, 1, '#d8a838');
    R(gx0, gy0 + 26, 36, 5, '#0a4a28'); R(gx0, gy0 + 26, 36, 1, '#d8a838'); drawText(g, '1-18 EVEN', gx0 + 1, gy0 + 27, '#e8e0c0');
    E2(p, 44, 14, 0); E2(p, 56, 22, 1); E2(p, 63, 13, 3); E2(p, 50, 36, 5);
    outline(c);
    return c;
  }
  function E2(p, x, y, ci) { var C = CHIP_COLS[ci % CHIP_COLS.length]; p.R(x - 1, y, 4, 2, rgbS(C[0])); p.R(x - 1, y - 1, 4, 1, rgbS(C[1])); p.P(x, y - 1, '#ffffff'); }
  var REELS = [['7', '7', '7'], ['D', '7', 'R'], ['C', 'D', '7'], ['R', 'R', 'C']];
  function reelSym(p, g, s, x, y) {
    if (s === '7') drawText(g, '7', x, y, '#e01830');
    else if (s === 'D') { p.P(x + 1, y, CY); p.R(x, y + 1, 3, 2, CY); p.P(x + 1, y + 3, CY); p.P(x + 1, y + 1, '#ffffff'); }
    else if (s === 'C') { p.P(x + 2, y, '#3dbd5a'); p.P(x + 1, y + 1, '#3dbd5a'); p.R(x, y + 2, 2, 2, '#e01830'); p.P(x + 2, y + 3, '#e01830'); }
    else { p.R(x, y + 1, 2, 2, '#1a1a26'); p.P(x + 2, y + 1, '#3a3a4a'); p.R(x, y + 3, 3, 1, '#1a1a26'); p.P(x, y + 1, '#ff2650'); }
  }
  function slotSpr(k) { // Spielautomat 20x32
    var c = mk(20, 32), g = gx(c), p = painter(g), R = p.R, P = p.P;
    var CC = [['#7a0a1a', '#c02a3a', '#3a0410'], ['#4a1a7a', '#8a4ac8', '#220a3a'], ['#0a3a7a', '#2a7ac8', '#041a3a']][k % 3];
    R(1, 6, 16, 24, CC[0]); R(1, 6, 16, 1, CC[1]); R(1, 6, 1, 24, CC[1]); R(16, 6, 1, 24, CC[2]);
    R(3, 1, 12, 5, '#3a3000'); R(4, 0, 10, 1, '#3a3000'); R(3, 5, 12, 1, '#d8a838');   // Lichtkuppel (dunkel, wird animiert)
    R(2, 8, 14, 10, '#d8a838'); R(3, 9, 12, 8, '#f0f0f4');
    R(7, 9, 1, 8, '#9a9aa8'); R(11, 9, 1, 8, '#9a9aa8');
    var rs = REELS[k % REELS.length];
    for (var i = 0; i < 3; i++) reelSym(p, g, rs[i], 4 + i * 4, 11);
    R(3, 19, 12, 2, '#1a1a22'); P(4, 19, '#3dff7a'); P(7, 19, '#ff3355'); P(10, 19, '#f5d000');      // Tasten
    R(4, 24, 10, 3, '#16161c'); R(5, 25, 8, 1, '#2a2a34'); P(6, 25, '#f5c21a'); P(9, 25, '#f5c21a');  // Münzschale
    R(1, 30, 16, 2, '#121216');
    R(17, 9, 1, 9, '#9aa4b8'); R(18, 15, 1, 3, '#6a7488'); R(17, 6, 2, 3, '#e01830'); P(17, 6, '#ff8a96'); // Hebel
    outline(c);
    return c;
  }
  function cardTableSpr() { // Blackjack 66x40
    var W = 66, H = 40, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var dx = (x + 0.5 - 33) / 33, dy = (y + 0.5 - 2) / 37, d = dx * dx + dy * dy;
      if (d > 1) continue;
      P(x, y, d > 0.84 ? '#3a1c0e' : (d > 0.8 ? '#d8a838' : ((x + y) & 3 ? '#0e5a32' : '#0c5029')));
    }
    R(0, 0, W, 2, '#3a1c0e');
    R(22, 3, 22, 5, '#1a1a22'); for (x = 0; x < 6; x++) R(23 + x * 3 + (x > 2 ? 1 : 0), 4, 2, 3, rgbS(CHIP_COLS[x][0]));   // Chip-Rack
    var pay = TX('ZAHLT 3:2'); drawText(g, pay, 33 - (textW(pay) >> 1), 9, '#d8a838');
    var spots = [[12, 22], [22, 29], [33, 32], [44, 29], [54, 22]];
    for (var i = 0; i < spots.length; i++) {
      var sx = spots[i][0], sy = spots[i][1];
      p.O(sx, sy, 3.5, 3, '#6ac890');
      if (i !== 2) { R(sx - 3, sy - 4, 4, 6, '#ececf0'); R(sx, sy - 3, 4, 6, '#ffffff'); P(sx + 1, sy - 1, i & 1 ? '#e01830' : '#121216'); P(sx - 2, sy - 3, '#e01830'); E2(p, sx - 1, sy + 4, i); }
    }
    R(28, 16, 4, 6, '#ececf0'); R(33, 16, 4, 6, '#2a3a9a'); P(29, 18, '#121216'); P(34, 17, '#4a6ad8'); P(35, 19, '#4a6ad8');  // Dealer-Karten
    outline(c);
    return c;
  }
  function casinoSignSpr() { // großes "DIAMOND CASINO" mit Lauflicht-Glühbirnen
    var t1 = 'DIAMOND CASINO', t2 = TX('10/24 - DAS HAUS GEWINNT IMMER');
    var W = 30 + textW(t1) * 2 + 10, PH = 32, H = PH + 14, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, x;
    R(10, PH, 2, 13, '#2a2e3a'); R(W - 12, PH, 2, 13, '#2a2e3a'); R(10, PH, 1, 13, '#454b5c'); R(W - 12, PH, 1, 13, '#454b5c');
    R(8, H - 1, 6, 1, '#14161e'); R(W - 14, H - 1, 6, 1, '#14161e');
    R(0, 0, W, PH, '#3a2a08'); R(1, 1, W - 2, PH - 2, '#0a0810'); R(3, 3, W - 6, PH - 6, '#120c18');
    var bulbs = [];
    for (x = 2; x < W - 2; x += 4) { bulbs.push([x, 1]); bulbs.push([x, PH - 2]); }
    for (var y = 5; y < PH - 3; y += 4) { bulbs.push([1, y]); bulbs.push([W - 2, y]); }
    for (var i = 0; i < bulbs.length; i++) p.P(bulbs[i][0], bulbs[i][1], '#7a5a10');
    ravenDiamond(p, 16, 15, 10, CY);
    neonTextS(g, t1, 30, 6, '#ffffff', CY, 2);
    neonText(g, t2, 30 + ((textW(t1) * 2 - textW(t2)) >> 1), 21, '#f5d000', '#ffc21a');
    c.bulbs = bulbs;
    return c;
  }
  function atmSpr() { // Geldautomat mit fairen 24 % Zinsen
    var c = mk(18, 24), g = gx(c), p = painter(g), R = p.R;
    R(1, 1, 16, 22, '#3a3e4a'); R(1, 1, 16, 1, '#6a7080'); R(16, 1, 1, 22, '#22252e');
    R(3, 3, 12, 8, '#06202a'); drawText(g, '24%', 3, 5, '#3dff7a');
    R(4, 13, 10, 5, '#22252e'); for (var i = 0; i < 9; i++) p.P(5 + (i % 3) * 3, 14 + ((i / 3) | 0) * 2, '#9aa4b8');
    R(5, 20, 8, 1, '#0a0a0e'); p.P(13, 13, '#ff3355');
    return outline(c);
  }
  function chipPileSpr(seed) { // Jeton-Türmchen 22x14
    var c = mk(22, 14), p = painter(gx(c)), r = rng(seed);
    for (var s = 0; s < 4; s++) {
      var x = 2 + s * 5, h = 3 + ((r() * 7) | 0), C = CHIP_COLS[(r() * 6) | 0];
      for (var k = 0; k < h; k++) { p.R(x, 12 - k, 4, 1, k & 1 ? rgbS(C[0]) : rgbS(C[1])); p.P(x + 1, 12 - k, '#ffffff'); }
      p.R(x, 12 - h, 4, 1, rgbS(C[1]));
    }
    return outline(c);
  }

  var DK = null, DD = null, DC = null;
  if (window.I18N) window.I18N.on(function () { DK = DD = DC = null; safe(buildSigns); }); // Schilder neu zeichnen
  function buildKaraokeDecor() {
    DK = {
      stage: stageSpr(), carpet: carpetSpr(196, 128, 'karaoke'), bar: barSpr(), tv: [0, 1, 2, 3, 4, 5].map(tvSpr),
      note: [noteSpr(MG), noteSpr(CY), noteSpr(YE)], tables: [barTableSpr(3), barTableSpr(9), barTableSpr(21)],
      signs: [['~ KARAOKE ~', MG, 2], ['FALSCHER TON', CY, 2], ['HAPPY HOUR 24/7', YE, 1], ['ZUGABE?', '#3dff7a', 1],
        ['BITTE NICHT SINGEN', '#ff3355', 1], ['LAUTER IST BESSER', MG, 1], ['MIKRO NICHT ABLECKEN', CY, 1], ['~ FALSCHER TON ~', MG, 1]]
        .map(function (s) { return neonSign(TX(s[0]), s[1], s[2], true); }),
      spots: [glowBlob(14, [255, 43, 214]), glowBlob(14, [0, 234, 255]), glowBlob(14, [245, 208, 0]), glowBlob(14, [150, 80, 255])],
      lampG: [glowBlob(6, [255, 43, 214]), glowBlob(6, [245, 208, 0]), glowBlob(6, [0, 234, 255])]
    };
  }
  function buildDiscoDecor() {
    DD = {
      dj: djSpr(), stack: stackSpr(), ball: [mirrorBallSpr(0), mirrorBallSpr(1)], fix: fixtureSpr(), rope: ropeSpr(),
      signs: [['INFERNO 1024', '#ff5a1a', 2], ['~ DISCO ~', MG, 2], ['TANZPFLICHT!', YE, 1], ['KEINE SCHNULZEN', CY, 1],
        ['VIP', '#ffc21a', 2], ['DJ NIMMT KEINE WUENSCHE', '#ff3355', 1], ['NUR NOCH EIN LIED', '#3dff7a', 1]]
        .map(function (s) { return neonSign(TX(s[0]), s[1], s[2], true); }),
      glow: [glowBlob(9, [255, 43, 214]), glowBlob(9, [0, 234, 255]), glowBlob(9, [245, 208, 0]), glowBlob(9, [150, 80, 255])],
      dotG: glowBlob(5, [255, 255, 255])
    };
  }
  function buildCasinoDecor() {
    var wf = [];
    for (var i = 0; i < 9; i++) wf.push(wheelSpr(i / 9 / 18 * 2));
    DC = {
      roul: rouletteSpr(), rugR: carpetSpr(110, 74, 'casino'), rugC: carpetSpr(96, 66, 'casino'), wheel: wf, slots: [slotSpr(0), slotSpr(1), slotSpr(2), slotSpr(3)], card: cardTableSpr(), big: casinoSignSpr(),
      atm: atmSpr(), piles: [chipPileSpr(5), chipPileSpr(8), chipPileSpr(13)], rope: ropeSpr(),
      signs: [['JACKPOT', YE, 2], ['ALL IN?', '#3dff7a', 1], ['KEIN KREDIT', '#ff3355', 1], ['GELDAUTOMAT >', CY, 1],
        ['DAS HAUS GEWINNT IMMER', '#ffc21a', 1], ['10/24 DIAMOND', CY, 1], ['NUR NOCH EINE RUNDE', MG, 1]]
        .map(function (s) { return neonSign(TX(s[0]), s[1], s[2], true); }),
      glowY: glowBlob(5, [245, 208, 0]), glowM: glowBlob(7, [255, 43, 214]), glowC: glowBlob(7, [0, 234, 255])
    };
  }

  /* ---------- drawDecor je Map ---------- */
  var MCELL = 360;
  function decorCells(camX, camY, vw, vh, fn) {
    var x0 = Math.floor((camX - vw * 0.5 - 160) / MCELL), x1 = Math.floor((camX + vw + 40) / MCELL);
    var y0 = Math.floor((camY - vh * 0.5 - 120) / MCELL), y1 = Math.floor((camY + vh + 40) / MCELL);
    if (x1 - x0 > 40 || y1 - y0 > 40) return;
    for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
      if (cx === 0 && cy === 0) continue; // Spawn frei halten
      var h = hash2(cx * 3 + 17, cy * 5 - 11);
      if ((h % 100) >= 58) continue;
      fn(h, cx * MCELL, cy * MCELL);
    }
  }
  function place(h, base, size, sh) { return base + 24 + ((h >>> sh) % Math.max(1, MCELL - 48 - size)); }
  function beatOf(t) { var b = SPR.beat; return typeof b === 'number' && isFinite(b) ? b : t * 124 / 60; }
  function inView(x, y, w, h, camX, camY, vw, vh) { return x + w > camX - vw * 0.5 - 40 && x < camX + vw + 40 && y + h > camY - vh * 0.5 - 40 && y < camY + vh + 40; }

  function drawKaraoke(ctx, camX, camY, vw, vh, t) {
    if (!DK) buildKaraokeDecor();
    // Discokugel-Lichtflecken wandern über den ganzen Boden (unter der Deko)
    var sx0 = Math.floor((camX - vw * 0.5) / 240), sx1 = Math.floor((camX + vw + 40) / 240), sy0 = Math.floor((camY - vh * 0.5) / 240), sy1 = Math.floor((camY + vh + 40) / 240);
    if ((sx1 - sx0) * (sy1 - sy0) < 600) {
      ctx.globalAlpha = 0.22;
      for (var gy = sy0; gy <= sy1; gy++) for (var gxx = sx0; gxx <= sx1; gxx++) {
        var hh = hash2(gxx * 13 + 5, gy * 7 + 1);
        if (hh % 3) continue;
        var aa = t * 0.4 * ((hh & 1) ? 1 : -1) + (hh & 63);
        ctx.drawImage(DK.spots[(hh >>> 4) & 3], gxx * 240 + 120 + Math.cos(aa) * 70 - 14, gy * 240 + 120 + Math.sin(aa) * 50 - 14);
      }
      ctx.globalAlpha = 1;
    }
    decorCells(camX, camY, vw, vh, function (h, bx, by) {
      var type = (h >>> 8) % 12, spr, i, wx, wy;
      if (type <= 1) { // Bühne mit Rampenlicht-Lauflicht
        spr = DK.stage; wx = place(h, bx, 196, 4) + 34; wy = place(h, by, 150, 14);
        if (!inView(wx - 34, wy, 196, 150, camX, camY, vw, vh)) return;
        ctx.drawImage(DK.carpet, wx - 34, wy + 22);
        ctx.drawImage(spr, wx, wy);
        var head = Math.floor(t * 6) % 10;
        for (i = 0; i < 10; i++) {
          var on = (i === head || i === (head + 5) % 10), col = i % 3;
          ctx.globalAlpha = on ? 0.95 : 0.35; ctx.drawImage(DK.lampG[col], wx + 4 + i * 12, wy + 63);
          ctx.globalAlpha = 1; ctx.fillStyle = on ? '#ffffff' : ['#ff2bd6', '#f5d000', '#00eaff'][col]; ctx.fillRect(wx + 9 + i * 12, wy + 69, 2, 1);
        }
        // zwei Spot-Kegel auf dem Teppich
        for (i = 0; i < 2; i++) {
          var sx = wx + 64 + Math.sin(t * 0.9 + i * 2.6 + (h & 7)) * 40, sy = wy + 50 + Math.cos(t * 0.7 + i) * 6;
          ctx.globalAlpha = 0.45; ctx.drawImage(DK.spots[i * 2], sx - 14, sy - 14); ctx.globalAlpha = 1;
        }
        lifeStage(ctx, wx, wy, t, h);
      } else if (type <= 3) { // Bar
        spr = DK.bar; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height, 14);
        ctx.drawImage(spr, wx, wy);
        lifeBar(ctx, wx, wy, t, h, spr);
        if (Math.floor(t * 1.3 + (h & 3)) % 7 !== 0) { ctx.globalAlpha = 0.5; ctx.drawImage(DK.lampG[0], wx + 53, wy - 2); ctx.drawImage(DK.lampG[0], wx + 61, wy - 2); ctx.globalAlpha = 1; }
      } else if (type <= 5) { // Neon-Schild (manche flackern – falscher Kontakt)
        spr = DK.signs[(h >>> 3) % DK.signs.length]; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height, 14);
        var fl = (h & 1) && (Math.floor(t * 9 + (h & 15)) % 11 === 0);
        ctx.globalAlpha = fl ? 0.35 : 1; ctx.drawImage(spr, wx, wy); ctx.globalAlpha = 1;
      } else if (type === 6) { // Textmonitor mit hüpfendem Ball
        spr = DK.tv[(h >>> 3) % DK.tv.length]; wx = place(h, bx, 36, 4); wy = place(h, by, 34, 14);
        ctx.drawImage(spr, wx, wy);
        var ph = (t * 1.6 + (h & 7)) % 1, bxp = wx + 6 + ((Math.floor(t * 1.6 + (h & 7)) % 5) * 5), byp = wy + 5 - Math.round(Math.sin(ph * Math.PI) * 3);
        ctx.fillStyle = '#f5d000'; ctx.fillRect(bxp + Math.round(ph * 5), byp, 2, 2);
      } else if (type === 7) { // Neon-Noten
        for (i = 0; i < 2; i++) {
          var nc = (Math.floor(t * 2 + i + (h & 3))) % 3;
          ctx.drawImage(DK.note[nc], place(h, bx, 40, 4) + i * 22, place(h, by, 30, 14) + (i ? 6 : 0));
        }
      } else if (type <= 9) { // Stehtische
        var n = 2 + (h >>> 5) % 2; wx = place(h, bx, 90, 4); wy = place(h, by, 50, 14);
        for (i = 0; i < n; i++) ctx.drawImage(DK.tables[(i + (h >>> 3)) % 3], wx + i * 34, wy + ((i * 13 + (h >>> 9)) % 24));
      } else { // wandernde Discokugel-Lichtflecken
        wx = bx + MCELL / 2; wy = by + MCELL / 2;
        for (i = 0; i < 7; i++) {
          var a = t * (0.35 + (i % 3) * 0.12) * ((h >>> i) & 1 ? 1 : -1) + i * 0.9, rr = 40 + i * 17;
          ctx.globalAlpha = 0.38; ctx.drawImage(DK.spots[(i + h) & 3], wx + Math.cos(a) * rr - 14, wy + Math.sin(a) * rr * 0.7 - 14);
        }
        ctx.globalAlpha = 1;
      }
    });
  }
  var BEAM_COLS = ['rgba(255,43,214,', 'rgba(0,234,255,', 'rgba(245,208,0,', 'rgba(150,80,255,', 'rgba(61,255,122,'];
  function beam(ctx, x, y, ang, len, spread, col, a) {
    ctx.fillStyle = col + a + ')';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang - spread) * len, y + Math.sin(ang - spread) * len);
    ctx.lineTo(x + Math.cos(ang + spread) * len, y + Math.sin(ang + spread) * len);
    ctx.closePath(); ctx.fill();
  }
  function drawDisco(ctx, camX, camY, vw, vh, t) {
    if (!DD) buildDiscoDecor();
    var beat = beatOf(t), bi = Math.floor(beat), env = 1 - (beat - bi); env *= env;
    // Runde 10: kein Boden-Pulsieren mehr (statische LED-Tanzfläche)
    decorCells(camX, camY, vw, vh, function (h, bx, by) {
      var type = (h >>> 8) % 12, spr, i, wx, wy;
      if (type <= 1) { // DJ-Pult
        spr = DD.dj; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height + 20, 14) + 20;
        lifeDJ(ctx, wx, wy, t, beat);
        ctx.drawImage(spr, wx, wy);
        for (i = 0; i < 2; i++) { // drehende Platten
          var tx = wx + (i ? 77 : 21), a = t * 3.5 * (i ? -1 : 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(tx + Math.cos(a) * 4), Math.round(wy + 17 + Math.sin(a) * 3), 1, 1);
        }
        for (i = 0; i < 2; i++) { // VU-Meter
          var lv = Math.round(env * 5 + (hash2(bi, i) % 2));
          for (var k = 0; k < lv; k++) { ctx.fillStyle = k > 3 ? '#ff3355' : (k > 2 ? '#f5d000' : '#3dff7a'); ctx.fillRect(wx + 63 + i * 2, wy + 22 - k * 2, 1, 1); }
        }
        // zwei Strahler hinter dem Pult
        for (i = 0; i < 2; i++) {
          var fx = wx + 8 + i * 80, fy = wy - 12;
          beam(ctx, fx + 5, fy + 3, -Math.PI / 2 + Math.sin(t * 1.3 + i * 2) * 0.9, 150, 0.09, BEAM_COLS[(i + (h & 3)) % 5], 0.09);
          ctx.drawImage(DD.fix, fx, fy);
        }
        lifeDJLasers(ctx, wx, wy, t, beat, env);
      } else if (type <= 3) { // Boxentürme (pumpen im Takt)
        wx = place(h, bx, 90, 4); wy = place(h, by, 46, 14);
        for (i = 0; i < 2; i++) {
          var sx = wx + i * 60;
          ctx.drawImage(DD.stack, sx, wy);
          ctx.globalAlpha = 0.25 + 0.6 * env; ctx.drawImage(DD.glow[(i + (h & 3)) & 3], sx + 4, wy + 5); ctx.drawImage(DD.glow[(i + (h & 3)) & 3], sx + 4, wy + 27); ctx.globalAlpha = 1;
        }
      } else if (type <= 5) { // Spiegelkugel + kreisende Lichtpunkte
        wx = place(h, bx, 20, 4) + 60; wy = place(h, by, 28, 14) + 40;
        for (i = 0; i < 12; i++) {
          var a2 = t * 0.6 + i * (Math.PI * 2 / 12), r2 = 46 + (i % 3) * 18;
          var dx = wx + 10 + Math.cos(a2) * r2, dy = wy + 18 + Math.sin(a2) * r2 * 0.6;
          ctx.globalAlpha = 0.7; ctx.drawImage(DD.dotG, dx - 5, dy - 5); ctx.globalAlpha = 1;
          ctx.fillStyle = i % 4 === 0 ? '#ff9af0' : (i % 4 === 1 ? '#9af8ff' : '#ffffff'); ctx.fillRect(Math.round(dx), Math.round(dy), 1, 1);
        }
        danceRing(ctx, wx + 10, wy + 72, 7, 44, t, h, beat);
        ctx.drawImage(DD.ball[Math.floor(t * 4) & 1], wx, wy);
      } else if (type <= 7) { // Lichtstrahlen von Bodenstrahlern
        wx = place(h, bx, 120, 4); wy = place(h, by, 20, 14) + 100;
        var n = 3 + (h >>> 5) % 2;
        danceRing(ctx, wx + 60, wy - 34, 5, 40, t, h, beat);
        for (i = 0; i < n; i++) {
          var fx2 = wx + i * 40, ang = -Math.PI / 2 + Math.sin(t * (0.8 + i * 0.2) + i * 1.7 + (h & 7)) * 0.8;
          beam(ctx, fx2 + 5, wy + 3, ang, 110, 0.1, BEAM_COLS[(i + (h >>> 4)) % 5], 0.07 + 0.06 * env);
          beam(ctx, fx2 + 5, wy + 3, ang, 70, 0.04, BEAM_COLS[(i + (h >>> 4)) % 5], 0.1);
          ctx.drawImage(DD.fix, fx2, wy);
        }
      } else if (type <= 9) { // Schilder
        spr = DD.signs[(h >>> 3) % DD.signs.length]; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height, 14);
        ctx.drawImage(spr, wx, wy);
      } else if (type === 10) { // VIP-Absperrung
        wx = place(h, bx, 130, 4); wy = place(h, by, 20, 14);
        ctx.drawImage(DD.rope, wx, wy); if (h & 2) ctx.drawImage(DD.rope, wx + 60, wy);
      } else { // zweite Spiegelkugel solo, kleiner Lichtteppich
        wx = place(h, bx, 20, 4); wy = place(h, by, 28, 14);
        for (i = 0; i < 6; i++) {
          var a3 = -t * 0.8 + i * 1.05, dx3 = wx + 10 + Math.cos(a3) * 34, dy3 = wy + 18 + Math.sin(a3) * 20;
          ctx.globalAlpha = 0.35; ctx.drawImage(DD.glow[i & 3], dx3 - 9, dy3 - 9); ctx.globalAlpha = 1;
        }
        ctx.drawImage(DD.ball[(Math.floor(t * 4) + 1) & 1], wx, wy);
      }
    });
  }
  function drawCasino(ctx, camX, camY, vw, vh, t) {
    if (!DC) buildCasinoDecor();
    decorCells(camX, camY, vw, vh, function (h, bx, by) {
      var type = (h >>> 8) % 12, spr, i, wx, wy;
      if (type <= 1) { // Roulette mit drehendem Kessel und Kugel
        spr = DC.roul; wx = place(h, bx, 110, 4) + 16; wy = place(h, by, 74, 14) + 14;
        ctx.drawImage(DC.rugR, wx - 16, wy - 14);
        lifeRoulette(ctx, wx, wy, t, h);
        ctx.drawImage(spr, wx, wy);
        var wfi = Math.floor(t * 12 + (h & 7)) % DC.wheel.length;
        ctx.drawImage(DC.wheel[wfi], wx + 4, wy + 9);
        var ba = -t * 4.2 + (h & 15), br = 9.6;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(wx + 17.5 + Math.cos(ba) * br), Math.round(wy + 22.5 + Math.sin(ba) * br), 1, 1);
      } else if (type <= 3) { // Automaten-Reihe mit Lauflicht
        var n = 2 + (h >>> 5) % 3; wx = place(h, bx, n * 22, 4); wy = place(h, by, 32, 14);
        for (i = 0; i < n; i++) {
          var sx = wx + i * 22;
          ctx.drawImage(DC.slots[(i + (h >>> 3)) % 4], sx, wy);
          var lit = (Math.floor(t * 5) + i) % 3;
          ctx.fillStyle = '#f5d000'; ctx.fillRect(sx + 4 + lit * 4, wy + 1, 3, 4);
          ctx.fillStyle = '#fffbe0'; ctx.fillRect(sx + 5 + lit * 4, wy + 2, 1, 1);
          if (((h >>> i) & 7) === 0 && (Math.floor(t * 3) & 1)) { ctx.globalAlpha = 0.7; ctx.drawImage(DC.glowY, sx + 4, wy - 4); ctx.globalAlpha = 1; }
          lifeSlots(ctx, sx, wy, t, i, h);
        }
      } else if (type === 4) { // Blackjack-Tisch
        spr = DC.card; wx = place(h, bx, 96, 4) + 15; wy = place(h, by, 66, 14) + 10;
        ctx.drawImage(DC.rugC, wx - 15, wy - 10);
        lifeCards(ctx, wx, wy, t, h, false);
        ctx.drawImage(spr, wx, wy);
        lifeCards(ctx, wx, wy, t, h, true);
      } else if (type === 5) { // großes DIAMOND-CASINO-Schild mit Glühbirnen-Lauflicht
        spr = DC.big; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height, 14);
        if (!inView(wx, wy, spr.width, spr.height, camX, camY, vw, vh)) return;
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 2); ctx.drawImage(DC.glowC, wx + 9, wy + 8); ctx.globalAlpha = 1;
        ctx.drawImage(spr, wx, wy);
        var bl = spr.bulbs, st = Math.floor(t * 8);
        ctx.fillStyle = '#ffe680';
        for (i = 0; i < bl.length; i++) if ((i + st) % 3 === 0) ctx.fillRect(wx + bl[i][0], wy + bl[i][1], 1, 1);
      } else if (type <= 7) { // Schilder
        spr = DC.signs[(h >>> 3) % DC.signs.length]; wx = place(h, bx, spr.width, 4); wy = place(h, by, spr.height, 14);
        var jp = spr === DC.signs[0] && (Math.floor(t * 4) & 1);
        ctx.globalAlpha = jp ? 0.55 : 1; ctx.drawImage(spr, wx, wy); ctx.globalAlpha = 1;
      } else if (type === 8) { // Absperrung
        wx = place(h, bx, 130, 4); wy = place(h, by, 20, 14);
        ctx.drawImage(DC.rope, wx, wy); if (h & 2) ctx.drawImage(DC.rope, wx + 60, wy);
      } else if (type === 9) { // Geldautomat + Jetons
        wx = place(h, bx, 50, 4); wy = place(h, by, 26, 14);
        ctx.drawImage(DC.atm, wx, wy); ctx.drawImage(DC.piles[(h >>> 3) % 3], wx + 24, wy + 10);
        if (Math.floor(t * 2) & 1) { ctx.fillStyle = '#ff3355'; ctx.fillRect(wx + 13, wy + 13, 1, 1); }
      } else { // Jeton-Türmchen + zweite Roulette-Reihe
        wx = place(h, bx, 70, 4); wy = place(h, by, 30, 14);
        for (i = 0; i < 2 + (h & 1); i++) ctx.drawImage(DC.piles[(i + h) % 3], wx + i * 26, wy + ((i * 11 + (h >>> 7)) % 16));
      }
    });
  }
  function drawDecorAny(ctx, camX, camY, vw, vh, t, mapId) {
    if (!ctx) return;
    var ts = +t || 0; if (ts > 5000) ts = ts / 1000;
    camX = +camX || 0; camY = +camY || 0; vw = +vw || 0; vh = +vh || 0;
    var prevA = ctx.globalAlpha;
    if (mapId === 'karaoke') drawKaraoke(ctx, camX, camY, vw, vh, ts);
    else if (mapId === 'disco') drawDisco(ctx, camX, camY, vw, vh, ts);
    else if (mapId === 'casino') drawCasino(ctx, camX, camY, vw, vh, ts);
    else { drawDecor(ctx, camX, camY, vw, vh, t); lifeAirport(ctx, camX, camY, vw, vh, ts); }
    if (mapId === 'karaoke' || mapId === 'disco' || mapId === 'casino') lifeCells(ctx, camX, camY, vw, vh, ts, mapId);
    ctx.globalAlpha = prevA; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- Map-Gegner (je 2 Frames, Blick nach rechts) ---------- */
  // Karaoke
  function kDrunkF(f) { // Schief-Sänger 13x17: torkelt, Mikro, rote Nase, Bier
    var c = mk(13, 17), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    var sk = '#e0a888', skD = '#b07858', sh = '#e8e0c8', shD = '#a8a090', pa = '#2a2a3e', ln = f ? 1 : -1;
    if (f) { R(4, 12, 2, 4, pa); R(7, 12, 2, 3, pa); R(8, 15, 2, 1, pa); R(3, 16, 3, 1, '#121212'); R(8, 16, 3, 1, '#121212'); }
    else { R(5, 12, 2, 4, pa); R(6, 12, 2, 2, pa); R(3, 13, 2, 3, pa); R(2, 16, 3, 1, '#121212'); R(6, 16, 3, 1, '#121212'); }
    R(4, 7, 6, 6, sh); R(9, 9, 1, 3, sh); R(4, 7, 1, 6, shD); R(4, 12, 6, 1, shD);   // Hemd + Bierbauch
    L(7, 7, 8, 10, '#d0203a'); P(7, 7, '#ff4a5a');                                // gelockerte Krawatte
    R(4 + ln, 1, 6, 6, sk); R(4 + ln, 1, 6, 1, '#5a3a20'); P(4 + ln, 2, '#5a3a20'); P(6 + ln, 0, '#5a3a20'); // Kopf + Haare
    R(4 + ln, 5, 1, 2, skD); R(7 + ln, 3, 2, 1, '#2a1a10');                       // halb geschlossene Augen
    P(10 + ln, 4, '#ff4a5a'); P(9 + ln, 4, '#ff7a85');                            // Schnapsnase
    P(9 + ln, 6, '#4a1010'); P(8 + ln, 6, '#4a1010');
    R(9, 8, 2, 1, sk); R(10, 6, 1, 2, sk); R(11, 4, 1, 3, '#1a1a22'); R(11, 3, 2, 2, '#9aa4b8'); P(12, 3, '#ffffff');   // Mikro
    R(2, 8, 2, 2, sk); R(1, 6, 2, 3, '#e0a020'); P(1, 5, '#ffffff'); P(2, 5, '#ffffff');   // Bier
    if (f) { P(12, 0, MG); P(12, 1, MG); P(11, 1, MG); }                          // schiefe Note
    return outline(c);
  }
  function kMicF(f) { // Mikro-Drohne 13x11
    var c = mk(13, 11), p = painter(gx(c)), R = p.R, P = p.P, E = p.E;
    if (f) { R(0, 0, 5, 1, '#9aa4b8'); R(8, 0, 5, 1, '#9aa4b8'); } else { R(1, 0, 3, 1, '#9aa4b8'); R(9, 0, 3, 1, '#9aa4b8'); }
    P(2, 1, '#5a6070'); P(10, 1, '#5a6070'); R(2, 2, 9, 1, '#3a3e4a');
    E(6.5, 5, 3.6, 3, '#8a93a8');
    for (var y = 3; y < 8; y++) for (var x = 3; x < 10; x++) if (((x + y) & 1) === 0) P(x, y, '#5a6276');
    P(5, 3, '#e8eef8'); P(4, 4, '#c8d0e0');
    R(3, 7, 7, 1, '#2a2a34'); R(5, 8, 3, 2, '#16161e'); P(6, 8, '#ff2bd6');
    P(f ? 5 : 7, 10, '#16161e'); P(6, 10, '#16161e');
    P(9, 5, '#ff2bd6'); P(9, 4, '#ffd0f8');
    if (f) { P(12, 3, CY); P(12, 7, CY); P(12, 4, '#9af8ff'); P(12, 6, '#9af8ff'); }
    return outline(c);
  }
  function kShotF(f) { // Shotglas 7x9 (winzig, Schwarm)
    var c = mk(7, 9), p = painter(gx(c)), R = p.R, P = p.P;
    R(1, 1, 5, 6, 'rgba(200,235,255,0.55)'); R(1, 1, 1, 6, '#d8f4ff'); R(5, 1, 1, 6, '#9ac8e0'); R(1, 7, 5, 1, '#d8f4ff');
    R(2, 3, 3, 4, '#e0a020'); R(2, 3, 3, 1, '#ffd060');
    P(2, 4, '#1a0a00'); P(4, 4, '#1a0a00'); P(3, 6, '#7a3a00');
    if (f) { P(3, 0, '#ffd060'); P(5, 0, '#ffd060'); P(1, 8, '#1a1a1a'); P(5, 8, '#1a1a1a'); }
    else { P(2, 0, '#ffd060'); P(2, 8, '#1a1a1a'); P(4, 8, '#1a1a1a'); }
    return outline(c);
  }
  function kGroupieF(f) { // Groupie 11x15: Föhnwelle, Herzaugen, Leuchtstab
    var c = mk(11, 15), p = painter(gx(c)), R = p.R, P = p.P, E = p.E;
    var hair = '#ff5ab4', hairD = '#b02a7a', sk = '#f0c09c';
    E(5, 3.5, 4, 3.5, hair); R(1, 4, 2, 5, hair); P(1, 8, hairD);
    R(4, 2, 5, 5, sk); R(4, 2, 5, 1, hair); P(4, 3, hair);
    P(6, 4, '#ff2bd6'); P(8, 4, '#ff2bd6'); P(7, 6, '#c0405a');
    R(3, 7, 6, 4, '#1a1a26'); P(5, 8, MG); P(6, 8, MG); P(5, 9, MG);          // "I <3"-Shirt
    R(3, 11, 6, 1, '#3a2a6a');
    if (f) { R(4, 12, 1, 3, sk); R(7, 12, 1, 2, sk); P(7, 14, '#121212'); P(4, 14, '#121212'); }
    else { R(5, 12, 1, 3, sk); R(6, 12, 1, 3, sk); P(5, 14, '#121212'); P(6, 14, '#121212'); }
    R(9, 6, 1, 2, sk);
    if (f) { R(9, 1, 1, 5, '#7dff4a'); P(9, 0, '#e0ffd0'); P(10, 2, '#7dff4a'); }
    else { p.L(9, 6, 10, 1, '#7dff4a'); P(10, 0, '#e0ffd0'); }
    return outline(c);
  }
  function kStoolF(f) { // Barhocker-Bot 11x15: springt
    var c = mk(11, 15), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, j = f ? -2 : 0;
    E(5.5, 4 + j, 5, 2.4, '#c01830'); R(1, 3 + j, 9, 1, '#ff4a5a'); R(2, 5 + j, 7, 1, '#7a0a18');
    P(6, 4 + j, '#ffffff'); P(8, 4 + j, '#ffffff'); P(7, 4 + j, '#1a0008'); P(9, 4 + j, '#1a0008'); R(5, 3 + j, 2, 1, '#3a0008');
    R(5, 7 + j, 2, 4 - j, '#9aa4b8'); P(5, 7 + j, '#e8eef8');
    R(2, 9, 7, 1, '#7a849c');
    if (f) { P(4, 11, '#c8cdd8'); P(6, 12, '#c8cdd8'); P(4, 13, '#c8cdd8'); R(2, 14, 7, 1, '#3a3e4a'); }
    else { R(3, 11, 5, 1, '#c8cdd8'); R(1, 12, 9, 2, '#3a3e4a'); R(1, 12, 9, 1, '#5a6070'); }
    return outline(c);
  }
  function kBouncerF(f) { // Türsteher 17x21: Glatze, Sonnenbrille, verschränkte Arme
    var c = mk(17, 21), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var sk = '#c48a64', skD = '#94603c', tee = '#121218', teeH = '#2a2a36';
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(4, 15 + l0, 4, 5 - l0, '#1a1a24'); R(3, 19, 5, 2, '#08080c'); R(9, 15 + l1, 4, 5 - l1, '#1a1a24'); R(9, 19, 5, 2, '#08080c');
    R(2, 6 + b, 13, 10, tee); R(3, 6 + b, 11, 1, teeH); R(2, 6 + b, 1, 10, '#08080a');
    R(0, 6 + b, 3, 6, sk); R(14, 6 + b, 3, 6, sk); R(0, 6 + b, 1, 6, skD);     // Oberarme
    R(2, 10 + b, 13, 3, sk); R(2, 12 + b, 13, 1, skD); R(8, 10 + b, 1, 2, skD);   // verschränkt
    R(10, 7 + b, 3, 1, '#f5d000');                                              // Security-Badge
    R(6, 5 + b, 5, 2, skD);                                                     // Nacken
    R(5, 0 + b, 7, 6, sk); R(6, 0 + b, 4, 1, '#e8b08a'); P(6, 1 + b, '#fff0d8');
    R(8, 2 + b, 5, 1, '#05050a'); P(12, 2 + b, CY); P(9, 2 + b, '#3a3a6a');
    R(9, 4 + b, 3, 1, '#5a2a1a'); P(5, 3 + b, '#9aa4b8'); P(5, 4 + b, '#9aa4b8'); P(4, 5 + b, '#9aa4b8');
    return outline(c);
  }
  // Disco
  function dZombieF(f) { // Tanz-Zombie 12x17: Afro, Schlaghose, Fever-Pose
    var c = mk(12, 17), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, L = p.L;
    var sk = '#7ab070', skD = '#4a7a40', afro = '#2a1a10', shirt = '#d02ab0', pa = '#5a2a8a';
    E(5.5, 3, 4.5, 3.2, afro); P(2, 1, '#4a3020');
    R(4, 2, 5, 5, sk); R(4, 2, 5, 1, afro); P(7, 4, '#ffffff'); R(5, 4, 1, 1, '#1a0a00'); P(8, 6, '#2a0a10'); P(6, 6, '#2a0a10'); P(7, 6, '#e8e8d0');
    R(3, 7, 6, 4, shirt); R(5, 7, 2, 2, sk); P(6, 9, '#f5d000');                // offenes Hemd + Goldkette
    P(3, 10, '#8a1a70'); P(8, 8, '#ff6ad8');
    R(3, 11, 6, 2, pa); R(3, 13, 2, 3, pa); R(7, 13, 2, 3, pa);
    if (f) { R(2, 15, 4, 1, pa); R(7, 15, 4, 1, pa); } else { R(1, 15, 4, 1, pa); R(7, 14, 1, 1, pa); R(6, 15, 4, 1, pa); }
    R(2, 16, 3, 1, '#121212'); R(7, 16, 3, 1, '#121212');
    if (!f) { L(9, 7, 11, 1, sk); P(11, 0, skD); R(2, 8, 1, 2, sk); P(3, 10, sk); }   // Arm hoch, Hand an Hüfte
    else { L(9, 8, 11, 12, sk); P(11, 13, skD); L(2, 7, 0, 3, sk); }
    P(9, 7, shirt);
    return outline(c);
  }
  function dBallF(f) { // Discokugel-Drohne 12x13
    var c = mk(12, 13), p = painter(gx(c)), P = p.P, x, y;
    if (f) p.R(2, 0, 8, 1, '#9aa4b8'); else p.R(4, 0, 4, 1, '#9aa4b8');
    p.R(5, 1, 2, 2, '#3a3e4a');
    for (y = 3; y < 13; y++) for (x = 1; x < 11; x++) {
      var dx = (x + 0.5 - 6) / 5, dy = (y + 0.5 - 8) / 5, d = dx * dx + dy * dy;
      if (d > 1) continue;
      var fac = ((x >> 1) + (y >> 1) + f) & 1;
      P(x, y, d > 0.7 ? (fac ? '#5a6276' : '#3e4456') : (fac ? '#d8e0f0' : '#8a93a8'));
    }
    P(f ? 4 : 7, f ? 5 : 6, '#ffffff'); P(f ? 8 : 3, f ? 9 : 10, '#ffffff');
    p.R(7, 7, 2, 2, '#1a0010'); P(8, 7, MG);
    return outline(c);
  }
  function dInfluF(f) { // Glitzer-Influencer 11x17: Selfie-Blitz
    var c = mk(11, 17), p = painter(gx(c)), R = p.R, P = p.P;
    var hair = '#ff8ad8', sk = '#f0c8a8', dr = '#c02aa0';
    R(2, 1, 6, 9, hair); R(3, 0, 4, 1, hair);
    R(4, 2, 4, 4, sk); R(5, 3, 3, 1, '#0a0a12'); P(7, 3, CY); P(6, 5, '#ff4a8a');   // Sonnenbrille, Kussmund
    R(3, 6, 6, 5, dr); R(3, 11, 6, 2, '#a01a8a');
    var sp = f ? [[4, 7], [7, 9], [5, 11]] : [[6, 7], [4, 9], [7, 11]];
    for (var i = 0; i < 3; i++) P(sp[i][0], sp[i][1], '#ffffff');
    R(4, 13, 1, 3, sk); R(7, 13, 1, 3, sk); P(4, 16, '#ff2bd6'); P(7, 16, '#ff2bd6');
    R(8, 6, 1, 2, sk); R(9, 3, 2, 4, '#1a1a22'); P(10, 4, f ? '#ffffff' : '#5a5a6a');   // Handy
    if (f) { P(10, 2, '#ffffff'); P(10, 6, '#fffbd0'); P(10, 3, '#fffbd0'); }
    return outline(c);
  }
  function dFogF(f) { // Nebelmaschine 16x13: Bühnenkiste mit Düse und Griff, quillt Nebel
    var c = mk(16, 13), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, x;
    var bd = '#4a3a6a', bdH = '#7a6aa0', bdD = '#241a38';
    if (f) { E(12.5, 4, 3.4, 3, '#a8a8c4'); E(9.5, 2.5, 2.5, 2, '#d0d0e2'); E(14, 1.8, 1.8, 1.6, '#e8e8f4'); }
    else { E(12.5, 5, 2.6, 2.2, '#a8a8c4'); E(10.5, 3.5, 1.8, 1.5, '#c8c8dc'); }
    R(1, 5, 11, 6, bd); R(1, 5, 11, 1, bdH); R(1, 5, 1, 6, bdH); R(11, 5, 1, 6, bdD); R(1, 10, 11, 1, bdD);
    for (x = 3; x < 7; x += 2) R(x, 7, 1, 2, bdD);
    R(4, 3, 5, 1, '#5a6070'); P(4, 4, '#5a6070'); P(8, 4, '#5a6070');
    R(12, 6, 2, 3, '#8a93a8'); P(13, 6, '#c8cdd8');
    P(2, 6, f ? '#ff3355' : '#5a1010'); P(3, 6, '#3dff7a');
    P(8, 7, '#f5d000'); P(10, 7, '#f5d000'); P(7, 6, '#120a1a'); P(11, 6, '#120a1a'); R(8, 9, 3, 1, '#120a1a');
    R(2, 11, 2, 2, '#121212'); R(8, 11, 2, 2, '#121212'); P(f ? 2 : 3, 11, '#5a6070'); P(f ? 9 : 8, 12, '#5a6070');
    return outline(c);
  }
  function dRollerF(f) { // Rollschuh-Gang 12x16
    var c = mk(12, 16), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    var sk = '#d8a07a', top = '#00c8d8', hair = '#f5c21a';
    R(1, 1, 3, 1, hair); R(0, 2, 2, 1, hair); P(0, 3, hair);                     // Pferdeschwanz weht
    R(4, 0, 5, 5, sk); R(4, 0, 5, 1, hair); R(4, 1, 5, 1, '#ff2bd6'); P(7, 2, '#1a0a00'); P(8, 4, '#c0405a');   // Stirnband
    R(4, 5, 5, 3, top); R(9, 6, 2, 1, sk); P(11, 5, sk); R(3, 6, 1, 2, sk);
    R(4, 8, 5, 2, '#ff2bd6');
    if (f) { L(5, 10, 3, 13, sk); L(7, 10, 9, 13, sk); R(1, 13, 4, 2, '#ffffff'); R(8, 13, 4, 2, '#ffffff'); P(1, 15, '#ff3355'); P(4, 15, '#ff3355'); P(8, 15, '#ff3355'); P(11, 15, '#ff3355'); }
    else { R(5, 10, 1, 3, sk); L(7, 10, 8, 13, sk); R(3, 13, 4, 2, '#ffffff'); R(7, 13, 4, 2, '#ffffff'); P(3, 15, '#ff3355'); P(6, 15, '#ff3355'); P(7, 15, '#ff3355'); P(10, 15, '#ff3355'); }
    P(4, 12, '#ff2bd6'); P(8, 12, CY);                                            // Ringelsocken
    if (f) { P(0, 9, '#9af8ff'); P(1, 11, '#9af8ff'); }
    return outline(c);
  }
  function dBouncerF(f) { // VIP-Türsteher 17x21: Anzug, Goldkette, Klemmbrett, Zopf
    var c = mk(17, 21), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    var sk = '#a86a48', suit = '#16141e', suitH = '#2e2a3e';
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(4, 15 + l0, 4, 5 - l0, suit); R(3, 19, 5, 2, '#05050a'); R(9, 15 + l1, 4, 5 - l1, suit); R(9, 19, 5, 2, '#05050a');
    R(1, 6 + b, 15, 10, suit); R(2, 6 + b, 13, 1, suitH);
    R(7, 6 + b, 3, 5, '#e8e8f0'); P(8, 7 + b, '#121218'); P(8, 8 + b, '#121218');   // Hemd + Krawatte
    P(6, 9 + b, '#f5c21a'); P(7, 10 + b, '#f5c21a'); P(9, 10 + b, '#f5c21a'); P(10, 9 + b, '#f5c21a'); P(8, 11 + b, '#ffe680');  // Goldkette
    R(0, 7 + b, 2, 8, suit); R(15, 7 + b, 2, 6, suit); R(0, 14 + b, 2, 2, sk);
    R(12, 10 + b, 5, 6, '#e8e4d8'); R(13, 9 + b, 3, 1, '#9aa4b8'); R(13, 12 + b, 3, 1, '#6a6a7a'); R(13, 14 + b, 2, 1, '#6a6a7a');
    P(13, 11 + b, '#ff2bd6'); P(15, 11 + b, '#ff2bd6');                         // "VIP"-Liste
    R(5, 0 + b, 7, 6, sk); R(5, 0 + b, 7, 2, '#0a0a10'); R(3, 1 + b, 2, 1, '#0a0a10'); P(2, 2 + b, '#0a0a10');   // Haar + Zopf
    R(8, 3 + b, 5, 1, '#05050a'); P(12, 3 + b, MG); R(9, 5 + b, 3, 1, '#4a1a10');
    P(5, 3 + b, '#9aa4b8'); P(4, 4 + b, '#9aa4b8');
    return outline(c);
  }
  // Casino
  function cChipF(f) { // Jetonstapel 11x12 mit Augen
    var c = mk(11, 12), p = painter(gx(c)), R = p.R, P = p.P;
    var cols = [['#c01828', '#ff5a6a'], ['#1a40c0', '#6a9aff'], ['#121218', '#4a4a5a'], ['#c01828', '#ff5a6a']];
    for (var i = 0; i < 4; i++) {
      var y = 9 - i * 2, ox = (i === 3 && f) ? 1 : 0;
      R(1 + ox, y, 9, 2, cols[i][0]); R(1 + ox, y, 9, 1, cols[i][1]);
      P(2 + ox, y + 1, '#ffffff'); P(5 + ox, y + 1, '#ffffff'); P(8 + ox, y + 1, '#ffffff');
    }
    R(2 + (f ? 1 : 0), 2, 7, 1, '#ff8a96');
    P(6, 5, '#ffffff'); P(8, 5, '#ffffff'); P(7, 5, '#000000'); P(9, 5, '#000000');
    P(f ? 2 : 3, 11, '#121212'); P(f ? 8 : 7, 11, '#121212');
    return outline(c);
  }
  function cDealerF(f) { // Croupier-Android 11x17: Schirmmütze grün, Fliege, Weste, Karten
    var c = mk(11, 17), p = painter(gx(c)), R = p.R, P = p.P;
    var mt = '#b8c0d0', mtD = '#7a8296';
    R(3, 1, 6, 5, mt); R(3, 5, 6, 1, mtD); R(2, 1, 8, 1, 'rgba(40,220,120,0.85)'); R(5, 0, 5, 1, 'rgba(40,220,120,0.6)');   // Augenschirm
    R(5, 3, 4, 1, '#0a0a12'); P(8, 3, '#ff2650'); P(7, 3, '#ff8a96');
    R(3, 6, 6, 6, '#e8e8f0'); R(3, 6, 2, 6, '#a01828'); R(7, 6, 2, 6, '#a01828');   // Weste
    R(5, 6, 2, 1, '#e01830'); P(4, 6, '#e01830'); P(7, 6, '#e01830');             // Fliege
    P(6, 8, '#d8a838'); P(6, 10, '#d8a838');
    R(2, 7, 1, 4, '#16161e'); R(9, 7, 1, 3, '#16161e'); P(9, 10, mt);
    R(3, 12, 2, 4, '#16161e'); R(6, 12, 2, 4, '#16161e'); R(3, 16, 2, 1, '#05050a'); R(6, 16, 3, 1, '#05050a');
    if (f) { R(9, 4, 2, 3, '#ffffff'); P(10, 5, '#e01830'); } else { R(9, 9, 2, 3, '#ffffff'); P(10, 10, '#121216'); R(8, 10, 1, 2, '#f0f0f4'); }
    return outline(c);
  }
  function cSlotF(f) { // Einarmiger Bandit 13x17: Hebel, Walzen, spuckt Münzen
    var c = mk(13, 17), g = gx(c), p = painter(g), R = p.R, P = p.P;
    R(1, 3, 9, 11, '#a01828'); R(1, 3, 9, 1, '#ff4a5a'); R(1, 3, 1, 11, '#d83040'); R(9, 3, 1, 11, '#5a0810');
    R(2, 0, 7, 3, f ? '#f5d000' : '#8a7000'); R(3, 0, 5, 1, f ? '#fffbe0' : '#b89800');
    R(2, 5, 7, 5, '#d8a838'); R(3, 6, 5, 3, '#f0f0f4');
    P(3, 7, '#e01830'); P(5, 7, '#e01830'); P(7, 7, f ? '#e01830' : CY); P(4, 6, '#9a9aa8'); P(6, 6, '#9a9aa8');
    R(3, 11, 5, 2, '#121216'); P(4, 12, '#f5c21a');
    if (f) { R(10, 8, 1, 4, '#9aa4b8'); R(10, 11, 2, 2, '#e01830'); P(11, 14, '#f5c21a'); P(12, 15, '#ffe680'); }
    else { R(10, 4, 1, 6, '#9aa4b8'); R(10, 2, 2, 2, '#e01830'); P(10, 2, '#ff8a96'); }
    if (f) { R(2, 14, 2, 3, '#16161e'); R(7, 14, 2, 2, '#16161e'); } else { R(3, 14, 2, 2, '#16161e'); R(6, 14, 2, 3, '#16161e'); }
    return outline(c);
  }
  function cDiceF(f) { // Würfel-Bot 10x10: rollt (Fünf / gedreht Drei)
    var c = mk(10, 10), p = painter(gx(c)), R = p.R, P = p.P;
    if (!f) {
      R(1, 1, 8, 8, '#f0f0f4'); R(1, 1, 8, 1, '#ffffff'); R(1, 8, 8, 1, '#b8b8c8'); R(8, 1, 1, 8, '#c8c8d8');
      P(2, 2, '#121216'); P(6, 2, '#121216'); P(4, 4, '#e01830'); P(5, 5, '#e01830'); P(4, 5, '#e01830'); P(5, 4, '#e01830'); P(2, 6, '#121216'); P(6, 6, '#121216');
    } else {
      for (var i = 0; i < 5; i++) { R(5 - i, i, 1 + i * 2 - 1 + 1, 1, '#f0f0f4'); R(5 - i, 9 - i, i * 2 + 1, 1, '#d8d8e4'); }
      R(1, 4, 9, 2, '#f0f0f4'); P(5, 0, '#ffffff');
      P(3, 3, '#121216'); P(5, 5, '#e01830'); P(5, 4, '#e01830'); P(7, 6, '#121216');
    }
    return outline(c);
  }
  function cSharkF(f) { // Kredithai 17x11: Hut, Goldzahn, Biss
    var c = mk(17, 11), p = painter(gx(c)), R = p.R, P = p.P;
    var bd = '#4a6a8a', bdH = '#7a9ac0', belly = '#d8e0e8';
    R(0, 2, 2, 2, bd); R(1, 4, 2, 3, bd); R(0, 7, 2, 2, bd);                     // Schwanzflosse
    R(3, 3, 11, 5, bd); R(3, 3, 11, 1, bdH); R(4, 7, 9, 1, belly); R(14, 4, 2, 3, bd);
    R(7, 1, 3, 2, bd); P(8, 0, bdH);                                             // Rückenflosse
    R(10, 0, 5, 1, '#16161e'); R(9, 1, 7, 1, '#16161e'); P(11, 0, '#c01828');     // Hut
    P(13, 3, '#ffffff'); P(13, 4, '#000000');
    if (f) { R(12, 6, 5, 3, '#3a0a10'); P(13, 6, '#ffffff'); P(15, 6, '#f5c21a'); P(14, 8, '#ffffff'); P(16, 8, '#ffffff'); R(14, 5, 3, 1, bd); }
    else { R(12, 6, 5, 1, '#3a0a10'); P(13, 6, '#ffffff'); P(15, 6, '#f5c21a'); }
    P(9, 5, '#f5c21a'); P(9, 6, '#f5c21a');                                       // Goldkette
    if (f) { P(5, 9, bd); P(9, 10, bd); } else { P(6, 9, bd); P(8, 9, bd); }
    return outline(c);
  }
  function cVaultF(f) { // Tresor-Golem 19x21
    var c = mk(19, 21), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, b = f ? 1 : 0;
    var st = '#6a7284', stH = '#9aa4b8', stD = '#3a404e';
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    R(4, 16 + l0, 4, 4 - l0, stD); R(3, 19, 6, 2, '#1a1c22'); R(11, 16 + l1, 4, 4 - l1, stD); R(10, 19, 6, 2, '#1a1c22');
    R(3, 2 + b, 13, 15, st); R(3, 2 + b, 13, 1, stH); R(3, 2 + b, 1, 15, stH); R(15, 2 + b, 1, 15, stD); R(3, 16 + b, 13, 1, stD);
    P(4, 3 + b, '#c8cdd8'); P(14, 3 + b, '#c8cdd8'); P(4, 15 + b, '#c8cdd8'); P(14, 15 + b, '#c8cdd8');
    R(6, 4 + b, 8, 2, '#121216'); R(7, 4 + b, 2, 1, '#f5c21a'); R(11, 4 + b, 2, 1, '#f5c21a');   // Schlitz-Augen
    E(9.5, 11 + b, 3.5, 3.5, '#2a2e38'); p.O(9.5, 11 + b, 3.5, 3.5, '#d8a838'); P(9, 10 + b, '#e8eef8'); P(9, 8 + b, '#ffe680');
    for (var k = 0; k < 4; k++) { var a = k * Math.PI / 2 + f * 0.6; P(Math.round(9.5 + Math.cos(a) * 2 - 0.5), Math.round(11 + b + Math.sin(a) * 2 - 0.5), '#9aa4b8'); }
    R(0, 6 + b, 3, 7, stD); R(0, 12 + b, 3, 3, st); R(16, 6 + b, 3, 7, stD); R(16, 12 + b, 3, 3, st);
    P(17, 13 + b, '#f5c21a');
    return outline(c);
  }

  /* ---------- Map-Bosse: BjörN-Familie (Hörnerhelm) mit Map-Requisiten ---------- */
  function bjHorn(p, x, y, dir, len, col) {
    for (var k = 0; k < len; k++) {
      var hy = y - Math.round(len * 1.6 * (k / len) * (k / len) + k * 0.4);
      p.P(x + dir * k, hy, k >= len - 1 ? '#ffffff' : (col || BONE)); p.P(x + dir * k, hy + 1, BONE_D);
    }
  }
  // Kopf: Bart, Helm, Visier (nach rechts), Hörner. o: {hl, beard, beardD, helm, helmHi, visor, noVisor, noBeard, hornCol}
  function bjHead(p, cx, hy, hw, o) {
    var R = p.R, P = p.P, bx;
    if (!o.noBeard) {
      var bdY = hy + 6, bdL = cx - 3, bdR = cx + hw + 1;
      R(bdL, bdY, bdR - bdL, 4, o.beard);
      if (o.short) { R(bdL + 1, bdY + 4, 2, 1, o.beard); R(bdR - 3, bdY + 4, 2, 1, o.beard); P(bdL + 1, bdY + 4, o.beardD); P(bdR - 2, bdY + 4, o.beardD); }
      else {
        R(bdL + 1, bdY + 4, bdR - bdL - 2, 2, o.beard);
        R(bdL + 1, bdY + 6, 2, 2, o.beard); R(bdR - 3, bdY + 6, 2, 2, o.beard);
        P(bdL + 1, bdY + 7, o.beardD); P(bdR - 3, bdY + 7, o.beardD);
      }
      for (bx = bdL; bx < bdR; bx += 2) P(bx, bdY + 2, o.beardD);
      R(bdL, bdY + 3, 1, 2, o.beardD);
      R(bdR - 4, bdY + 1, 3, 1, '#1a0f0a');
    }
    R(cx - hw, hy + 1, hw * 2 + 1, 5, o.helm); R(cx - hw + 1, hy, hw * 2 - 1, 1, o.helm); R(cx - hw + 2, hy - 1, hw * 2 - 3, 1, o.helm);
    R(cx - hw + 2, hy, hw, 1, o.helmHi); R(cx - hw + 1, hy + 1, 2, 1, o.helmHi); R(cx - hw, hy + 5, 1, 2, o.helm);
    R(cx - 1, hy - 1, 1, 6, o.helmHi); P(cx - hw + 1, hy + 4, o.helmHi);
    if (!o.noVisor) { R(cx - 1, hy + 3, hw + 3, 2, '#0a0a12'); R(cx, hy + 3, hw + 2, 1, o.visor); P(cx + hw + 1, hy + 4, o.visor); }
    var hl = o.hl || 4;
    bjHorn(p, cx - hw - 1, hy + 2, -1, hl, o.hornCol); bjHorn(p, cx + hw + 1, hy + 2, 1, hl, o.hornCol);
  }
  function bjLegs(p, cx, legY, H, f, col, lw, gap) {
    lw = lw || 4; gap = gap == null ? 1 : gap;
    var l0 = f ? -1 : 0, l1 = f ? 0 : -1;
    p.R(cx - lw - gap, legY + l0, lw, H - 2 - legY - l0, col); p.R(cx - lw - gap, H - 2, lw + 1, 2, '#141418');
    p.R(cx + gap, legY + l1, lw, H - 2 - legY - l1, col); p.R(cx + gap, H - 2, lw + 1, 2, '#141418');
  }
  function bjTorso(p, cx, top, bot, bh, C) {
    p.R(cx - bh, top + 1, bh * 2, bot - top - 1, C.arm); p.R(cx - bh + 1, top, bh * 2 - 2, 1, C.arm);
    p.R(cx - bh, bot - 2, bh * 2, 2, C.dark); p.R(cx - bh, top + 1, 1, bot - top - 1, C.dark); p.R(cx - bh + 1, top + 1, bh * 2 - 3, 1, C.hi);
  }
  function bjArms(p, cx, sy, bh, C, bob, fist) {
    p.R(cx - bh - 3, sy, 5, 4, C.hi); p.R(cx - bh - 3, sy + 3, 5, 1, C.dark);
    p.R(cx + bh - 2, sy, 5, 4, C.hi); p.R(cx + bh - 2, sy + 3, 5, 1, C.dark);
    p.R(cx - bh - 3, sy + 4, 3, 6, C.dark); p.R(cx - bh - 4, sy + 9, 4, 3, '#3c4050');
    p.R(cx + bh, sy + 4, 3, 6 - bob, C.arm); if (fist !== false) p.R(cx + bh - 1, sy + 9 - bob, 5, 3, fist || '#5c6272');
  }
  function sparkle(p, x, y, col) { p.P(x, y, '#ffffff'); p.P(x - 1, y, col); p.P(x + 1, y, col); p.P(x, y - 1, col); p.P(x, y + 1, col); }
  function noteGlyph(p, x, y, col, cracked) { p.R(x, y + 3, 2, 2, col); p.R(x + 1, y, 1, 4, col); p.P(x + 2, y, col); p.P(x + 3, y + 1, col); if (cracked) p.P(x + 1, y + 2, '#0a0a12'); }

  // Karaoke
  function kb0F(f) { // Schnulzen-Barde: schlank, Mähne, Gitarre, Rose
    var W = 26, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, E = p.E, cx = 13, b = f ? 1 : 0;
    var C = { arm: '#8a2a6a', hi: '#ff5ab0', dark: '#4a1038' }, hy = 5 + b, top = hy + 8, legY = 21;
    R(cx - 7, hy + 4, 3, 9, '#f0c050'); R(cx - 8, hy + 7, 2, 7, '#f0c050'); P(cx - 8, hy + 13, '#b08020'); P(cx - 6, hy + 12, '#b08020');  // Mähne
    bjLegs(p, cx, legY, H, f, C.dark, 3, 1);
    bjTorso(p, cx, top, legY + 1, 5, C);
    R(cx - 1, top + 1, 2, 5, '#ffd0ec'); P(cx, top + 3, '#ff2bd6');               // Rüschenhemd
    bjArms(p, cx, top - 1, 5, C, b, false);
    E(cx + 6, top + 8, 4, 3.2, '#a0601a'); E(cx + 6, top + 8, 1.4, 1.4, '#2a1408'); P(cx + 4, top + 6, '#e8a050');   // Gitarre
    L(cx + 8, top + 7, cx + 12, top + 1, '#4a2a10'); R(cx + 11, top - 1, 2, 2, '#2a1408'); P(cx + 12, top - 2, '#c8c8d8');
    L(cx + 3, top + 8, cx + 11, top + 1, '#e8e8f0');
    R(cx + 4, top + 3, 3, 2, '#e0a888');                                         // Zupfhand
    bjHead(p, cx, hy, 4, { beard: '#f0c050', beardD: '#b08020', helm: '#6a5a7a', helmHi: '#a898c0', visor: '#ff5ab0', hl: 4 });
    P(cx + 6, hy + 7, '#e01830'); P(cx + 7, hy + 7, '#ff4a5a'); P(cx + 8, hy + 8, '#3dbd5a'); P(cx + 9, hy + 8, '#3dbd5a');  // Rose
    if (f) { P(2, 4, '#ff5ab4'); P(3, 4, '#ff5ab4'); P(2, 5, '#ff5ab4'); P(3, 5, '#ff5ab4'); P(4, 4, '#ff5ab4'); P(3, 6, '#ff5ab4'); }
    else { P(22, 2, '#ff5ab4'); P(24, 2, '#ff5ab4'); R(22, 3, 3, 1, '#ff5ab4'); P(23, 4, '#ff5ab4'); }
    return outline(c);
  }
  function kb1F(f) { // Auto-Tune-BjörN: Roboter, Antenne, EQ-Visier, Vocoder-Mikro
    var W = 26, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 12, b = f ? 1 : 0;
    var C = { arm: '#3a4a6a', hi: '#8ab0ff', dark: '#1a2440' }, hy = 6 + b, top = hy + 8, legY = 21;
    bjLegs(p, cx, legY, H, f, C.dark, 4, 1);
    bjTorso(p, cx, top, legY + 1, 7, C);
    for (var i = 0; i < 4; i++) P(cx - 5 + i * 3, top + 5, (i + f) & 1 ? CY : MG);    // Lautsprechergitter
    R(cx - 3, top + 3, 6, 4, '#0a0a12'); R(cx - 2, top + 4, 4, 2, '#2a3a5a'); P(cx - 1, top + 4, CY);
    bjArms(p, cx, top - 1, 7, C, b, '#8a93a8');
    R(cx + 10, top + 1 - b, 2, 8, '#1a1a22'); R(cx + 9, top - 2 - b, 4, 3, '#c8cdd8'); P(cx + 10, top - 2 - b, '#ffffff');   // Mikro
    R(cx + 9, top + 1 - b, 4, 1, MG);
    bjHead(p, cx, hy, 5, { beard: '#9ab0d8', beardD: '#5a6a90', helm: '#2a3044', helmHi: '#6a7a9a', visor: '#000', noVisor: true, hl: 4 });
    R(cx - 1, hy + 2, 8, 3, '#0a0a12');
    var eq = f ? [1, 3, 2, 3, 1, 2] : [2, 1, 3, 2, 3, 1];
    for (i = 0; i < 6; i++) R(cx + i, hy + 5 - eq[i], 1, eq[i], i < 3 ? CY : MG);
    R(cx - 1, hy - 5, 1, 4, '#8a93a8'); P(cx - 1, hy - 6, f ? '#ffffff' : MG);  // Antenne
    if (f) { P(cx + 13, top - 4, CY); P(cx + 14, top - 5, CY); P(cx + 13, top - 6, CY); }
    else { P(cx + 13, top - 5, MG); P(cx + 14, top - 4, MG); P(cx + 14, top - 6, MG); }
    return outline(c);
  }
  function kb2F(f) { // Bierkönig-BjörN: Kugelbauch, Lederhosen, Krone, Maßkrug
    var W = 28, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, cx = 13, b = f ? 1 : 0;
    var C = { arm: '#7a4a20', hi: '#b07a3a', dark: '#4a2810' }, hy = 5 + b, top = hy + 8, legY = 22;
    bjLegs(p, cx, legY, H, f, '#5a3a1a', 4, 1);
    R(cx - 5, legY - 1, 4, 3, '#e8c8a0'); R(cx + 1, legY - 1, 4, 3, '#e8c8a0');   // Kniestrümpfe-Haut
    E(cx, top + 6, 8.5, 6.5, '#e8e4d8'); E(cx + 1, top + 5, 6, 4, '#ffffff');      // Hemd über dem Bauch
    R(cx - 8, top + 10, 16, 3, C.arm); R(cx - 8, top + 10, 16, 1, C.hi);          // Lederhose
    R(cx - 5, top, 2, 11, '#2a6a3a'); R(cx + 3, top, 2, 11, '#2a6a3a'); R(cx - 5, top + 4, 10, 1, '#2a6a3a');   // Hosenträger
    P(cx, top + 4, '#f5d000');
    bjArms(p, cx, top - 1, 8, C, b, '#e8c8a0');
    R(cx + 9, top + 2 - b, 6, 8, 'rgba(220,240,255,0.7)'); R(cx + 10, top + 4 - b, 4, 6, '#e0a020'); R(cx + 9, top + 1 - b, 6, 2, '#ffffff');   // Maßkrug
    P(cx + 15, top - b, '#ffffff'); R(cx + 15, top + 4 - b, 1, 4, '#c8d8e8'); P(cx + 11, top + 6 - b, '#fff0a0');
    if (f) { P(cx + 12, top - 1, '#ffffff'); P(cx + 13, top - 2, '#ffffff'); }
    bjHead(p, cx, hy, 5, { beard: '#e0702a', beardD: '#a04010', helm: '#6a4a2a', helmHi: '#a07a4a', visor: '#f5d000', hl: 5 });
    R(cx - 3, hy - 4, 6, 2, '#f5c21a'); P(cx - 3, hy - 5, '#f5c21a'); P(cx, hy - 5, '#f5c21a'); P(cx + 2, hy - 5, '#f5c21a'); P(cx - 1, hy - 3, '#e01830'); P(cx + 1, hy - 3, CY);  // Krone
    return outline(c);
  }
  function kb3F(f) { // Duett-BjörN: zwei Köpfe, zweifarbig, ein Mikro
    var W = 32, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 16, b = f ? 1 : 0;
    var CA = { arm: '#a02a7a', hi: '#ff5ac8', dark: '#5a1044' }, CB = { arm: '#1a7a9a', hi: '#5ae0ff', dark: '#0a3a4a' };
    var top = 14, legY = 22;
    bjLegs(p, cx, legY, H, f, '#2a2036', 4, 2);
    R(cx - 10, top + 1, 10, legY - top, CA.arm); R(cx, top + 1, 10, legY - top, CB.arm);
    R(cx - 10, top + 1, 1, legY - top, CA.dark); R(cx - 9, top + 1, 8, 1, CA.hi); R(cx, top + 1, 9, 1, CB.hi); R(cx - 10, legY - 1, 20, 2, '#1a1424');
    R(cx - 3, top + 4, 3, 3, '#ff2bd6'); R(cx, top + 4, 3, 3, CY); P(cx - 2, top + 7, '#ff2bd6'); P(cx + 1, top + 7, CY); P(cx - 1, top + 8, '#ff2bd6'); P(cx, top + 8, CY);   // geteiltes Herz
    R(cx - 13, top, 4, 4, CA.hi); R(cx - 13, top + 4, 3, 6, CA.dark); R(cx + 9, top, 4, 4, CB.hi); R(cx + 10, top + 4, 3, 6, CB.arm);
    R(cx - 1, top + 3 - b, 2, 8, '#1a1a22'); R(cx - 2, top - 1 - b, 4, 4, '#c8cdd8'); P(cx - 1, top - 1 - b, '#ffffff');   // gemeinsames Mikro
    R(cx - 3, top + 7 - b, 3, 2, '#e8c8a0'); R(cx, top + 7 - b, 3, 2, '#e8c8a0');
    bjHead(p, cx - 6, 5 + b, 4, { beard: '#f0d060', beardD: '#a08020', helm: '#5a2a4a', helmHi: '#a05a8a', visor: '#ff5ac8', hl: 4 });
    bjHead(p, cx + 5, 4 + (f ? 0 : 1), 4, { beard: '#2a1a14', beardD: '#5a3a2a', helm: '#1a3a4a', helmHi: '#4a8aa0', visor: CY, hl: 4 });
    noteGlyph(p, f ? 1 : 27, f ? 1 : 0, f ? MG : CY);
    return outline(c);
  }
  function kb4F(f) { // Final: BjörN Superstar · Der Falsche Ton (34x36)
    var W = 34, H = 36, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, cx = 16, b = f ? 1 : 0, y, k;
    var C = { arm: '#d8a020', hi: '#fff07a', dark: '#8a5a10' }, hy = 9 + b, top = hy + 9, legY = 28;
    for (y = top - 1; y <= H - 3; y++) { var dy = y - top, lx = cx - 9 - Math.round(dy * 0.45) - (((y + f * 2) >> 2) & 1); R(lx, y, cx - 1 - lx, 1, '#4a1a7a'); P(lx, y, '#e01830'); if (y % 3 === 0) P(lx + 2, y, '#fff07a'); }   // Umhang
    bjLegs(p, cx, legY, H - 2, f, C.dark, 4, 1);
    R(cx - 6, H - 4, 6, 4, '#e8e8f0'); R(cx + 1, H - 4, 6, 4, '#e8e8f0'); R(cx - 6, H - 1, 6, 1, '#ff2bd6'); R(cx + 1, H - 1, 6, 1, '#ff2bd6');   // Plateaustiefel
    bjTorso(p, cx, top, legY + 1, 8, C);
    for (y = top + 2; y < legY; y += 2) for (k = cx - 7 + ((y >> 1) & 1); k < cx + 8; k += 2) P(k, y, (k + y + f) % 3 ? '#fff07a' : '#ffffff');   // Pailletten
    R(cx - 2, top + 2, 4, 7, '#2a0a20'); P(cx - 1, top + 3, '#ff2bd6'); P(cx, top + 5, '#ff2bd6');   // tiefer Ausschnitt
    bjArms(p, cx, top - 1, 8, C, b, '#fff07a');
    L(cx + 12, H - 2, cx + 14, top - 6, '#c8cdd8'); L(cx + 13, H - 2, cx + 15, top - 6, '#8a93a8');   // Mikroständer als Zepter
    R(cx + 13, top - 9, 3, 3, '#e8eef8'); P(cx + 14, top - 9, '#ffffff'); R(cx + 12, top - 6, 5, 1, '#ff2bd6');
    bjHead(p, cx, hy, 6, { beard: '#ff7ae8', beardD: '#b03aa0', helm: '#4a2a6a', helmHi: '#9a6ac8', visor: '#000', noVisor: true, hl: 6 });
    // Sternenbrille
    function star(sx, sy, col) { P(sx, sy - 1, col); R(sx - 1, sy, 3, 1, col); P(sx - 1, sy + 1, col); P(sx + 1, sy + 1, col); P(sx, sy, '#ffffff'); }
    star(cx + 2, hy + 3, '#ff2bd6'); star(cx + 6, hy + 3, '#ff2bd6'); P(cx + 4, hy + 3, '#ff2bd6');
    P(cx - 7, hy - 4, f ? '#ffffff' : YE); P(cx + 7, hy - 4, f ? YE : '#ffffff');   // Hornspitzen-Spots
    // fliegende kaputte Noten
    if (f) { noteGlyph(p, 1, 2, '#ff2bd6', true); noteGlyph(p, 28, 13, CY, true); }
    else { noteGlyph(p, 3, 6, CY, true); noteGlyph(p, 28, 1, '#ff2bd6', true); }
    return outline(c);
  }
  // Disco
  function db0F(f) { // Bassgewitter-BjörN: Brust-Subwoofer, Blitze
    var W = 28, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, O = p.O, cx = 13, b = f ? 1 : 0;
    var C = { arm: '#2a2a3a', hi: '#5a5a7a', dark: '#14141e' }, hy = 5 + b, top = hy + 8, legY = 22;
    bjLegs(p, cx, legY, H, f, C.dark, 4, 1);
    bjTorso(p, cx, top, legY + 1, 9, C);
    E(cx, top + 8, 4.5, 4.5, '#0a0a0e'); O(cx, top + 8, 4.5, 4.5, '#6a6a8a'); O(cx, top + 8, 3 + f * 0.6, 3 + f * 0.6, '#3a3a5a');
    E(cx, top + 8, 1.5, 1.5, f ? '#ffffff' : CY);
    bjArms(p, cx, top - 1, 9, C, b, '#3c4050');
    E(cx - 10, top + 1, 2, 2, '#0a0a0e'); P(cx - 11, top, CY); E(cx + 10, top + 1, 2, 2, '#0a0a0e'); P(cx + 9, top, CY);  // Schulter-Boxen
    bjHead(p, cx, hy, 5, { beard: '#3a6aff', beardD: '#1a3aa0', helm: '#1e1e2c', helmHi: '#4a4a6a', visor: YE, hl: 5, hornCol: '#c8e0ff', short: true });
    var bolt = f ? [[1, 4], [3, 6], [2, 7], [4, 10]] : [[24, 3], [26, 5], [25, 6], [27, 9]];
    for (var i = 0; i < 3; i++) p.L(bolt[i][0], bolt[i][1], bolt[i + 1][0], bolt[i + 1][1], YE);
    P(bolt[0][0], bolt[0][1], '#ffffff');
    return outline(c);
  }
  function db1F(f) { // Glitzer-BjörN: Spiegelkugel-Helm, Glitzer-Cape
    var W = 26, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 13, b = f ? 1 : 0, x, y;
    var C = { arm: '#a8b0c8', hi: '#ffffff', dark: '#5a6078' }, hy = 5 + b, top = hy + 8, legY = 21;
    for (y = top; y < H - 3; y++) { var lx = cx - 8 - ((y - top) >> 1); R(lx, y, cx - lx, 1, '#c02aa0'); if ((x = (y * 7 + f * 3) % 5) === 0) P(lx + 1, y, '#ffffff'); }   // Cape
    bjLegs(p, cx, legY, H, f, C.dark, 4, 1);
    bjTorso(p, cx, top, legY + 1, 6, C);
    for (y = top + 2; y < legY; y += 2) for (x = cx - 5 + ((y >> 1) & 1); x < cx + 6; x += 2) P(x, y, ((x + y + f) % 4) ? '#d8dcea' : MG);
    bjArms(p, cx, top - 1, 6, C, b, '#d8dcea');
    bjHead(p, cx, hy, 5, { beard: '#ff9ae8', beardD: '#c05ab0', helm: '#8a93a8', helmHi: '#ffffff', visor: MG, hl: 5, hornCol: '#ffd84a' });
    for (y = hy - 1; y < hy + 3; y++) for (x = cx - 5; x <= cx + 5; x++) if (((x + y) & 1) === 0) P(x, y, (x * 3 + y + f) % 5 ? '#d8e0f0' : CY);   // Facetten
    var sp = f ? [[3, 3], [22, 10], [5, 18]] : [[21, 2], [3, 10], [23, 19]];
    for (var i = 0; i < 3; i++) sparkle(p, sp[i][0], sp[i][1], i & 1 ? CY : MG);
    return outline(c);
  }
  function db2F(f) { // BjörN Fever: weißer Anzug, Schlaghose, Afro unterm Helm, Fever-Pose
    var W = 26, H = 30, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, L = p.L, cx = 12, b = f ? 1 : 0;
    var C = { arm: '#e8e8f0', hi: '#ffffff', dark: '#a0a0b8' }, hy = 6 + b, top = hy + 8, legY = 22;
    E(cx - 2, hy + 3, 7.5, 5, '#3a2010'); P(cx - 8, hy + 2, '#5a3a20'); P(cx - 6, hy - 1, '#5a3a20');   // Afro
    p.R(cx - 5, legY, 4, 6, C.arm); p.R(cx + 1, legY, 4, 6, C.arm);
    R(cx - 7, H - 3, 7, 2, C.arm); R(cx + 1, H - 3, 7, 2, C.arm); R(cx - 7, H - 1, 7, 1, '#2a1a10'); R(cx + 1, H - 1, 7, 1, '#2a1a10');   // Schlag!
    if (f) { R(cx - 5, legY, 4, 1, C.dark); }
    bjTorso(p, cx, top, legY + 1, 6, C);
    R(cx - 2, top, 4, 5, '#3a2010'); P(cx - 1, top + 2, '#5a3a20');               // Brusthaar
    L(cx - 4, top, cx - 1, top + 5, C.dark); L(cx + 4, top, cx + 1, top + 5, C.dark);   // Revers
    E(cx, top + 6, 1.5, 1.5, '#f5c21a'); P(cx, top + 6, '#fffbe0'); P(cx - 1, top + 4, '#f5c21a'); P(cx + 1, top + 4, '#f5c21a');   // Medaillon
    R(cx - 9, top - 1, 4, 4, C.hi); R(cx - 9, top + 3, 3, 3, C.dark); R(cx - 7, top + 6, 2, 2, '#e8c8a0');    // Hand in der Hüfte
    R(cx + 5, top - 1, 4, 4, C.hi);
    if (!f) { L(cx + 7, top, cx + 12, top - 10, C.arm); L(cx + 8, top, cx + 13, top - 10, C.arm); R(cx + 12, top - 12, 2, 2, '#e8c8a0'); }
    else { L(cx + 7, top + 2, cx + 12, top + 9, C.arm); L(cx + 8, top + 2, cx + 13, top + 9, C.arm); R(cx + 12, top + 9, 2, 2, '#e8c8a0'); }
    bjHead(p, cx, hy, 5, { beard: '#3a2010', beardD: '#6a4a2a', helm: '#d8d8e8', helmHi: '#ffffff', visor: '#ff9a1a', hl: 4 });
    return outline(c);
  }
  function db3F(f) { // Laser-BjörN: Laservisier, Armkanone, Strahlen
    var W = 28, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 11, b = f ? 1 : 0;
    var C = { arm: '#1a3a2a', hi: '#3aff7a', dark: '#0a1a10' }, hy = 5 + b, top = hy + 8, legY = 21;
    bjLegs(p, cx, legY, H, f, C.dark, 3, 1);
    bjTorso(p, cx, top, legY + 1, 5, C);
    R(cx - 3, top + 3, 6, 1, C.hi); R(cx - 2, top + 6, 4, 1, C.hi); P(cx, top + 4, '#ffffff');
    R(cx - 8, top - 2, 3, 2, C.hi); P(cx - 9, top - 3, C.hi); R(cx + 5, top - 2, 3, 2, C.hi); P(cx + 8, top - 3, C.hi);   // Schulterfinnen
    bjArms(p, cx, top - 1, 5, C, b, false);
    R(cx + 5, top + 6 - b, 7, 3, '#2a3a30'); R(cx + 12, top + 7 - b, 2, 1, '#ff2650'); P(cx + 7, top + 7 - b, C.hi);   // Armkanone
    bjHead(p, cx, hy, 4, { beard: '#1a2a1a', beardD: '#3aff7a', helm: '#142a1e', helmHi: '#3a6a4a', visor: '#ff2650', hl: 4, hornCol: '#c8ffd8' });
    P(cx - 6, hy - 3, '#ff2650'); P(cx + 6, hy - 3, '#ff2650');
    var ly = hy + 3, lx0 = cx + 7;                                               // Laserstrahlen
    for (var x = lx0; x < W; x++) if (f || x < lx0 + 8) P(x, ly, (x & 1) ? '#ff2650' : '#ff8a96');
    for (x = cx + 15; x < W; x++) if (!f || x < cx + 18) P(x, top + 7 - b, (x & 1) ? '#3aff7a' : '#c8ffd8');
    return outline(c);
  }
  function db4F(f) { // Final: DJ BjörN · Drop des Todes (34x36)
    var W = 34, H = 36, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, L = p.L, cx = 16, b = f ? 1 : 0, y;
    var C = { arm: '#2a1a3e', hi: '#7a4ac8', dark: '#140a20' }, hy = 9 + b, top = hy + 9, legY = 28;
    for (y = top - 1; y <= H - 3; y++) { var dy = y - top, lx = cx - 9 - Math.round(dy * 0.5) - (((y + f * 2) >> 2) & 1); R(lx, y, cx - 1 - lx, 1, '#120810'); P(lx, y, '#e0501a'); if (dy > 8 && (y & 1)) { P(lx + 1, y, '#f5c21a'); P(lx + 2, y - 1, '#e0501a'); } }   // Flammen-Cape
    bjLegs(p, cx, legY, H, f, C.dark, 5, 1);
    bjTorso(p, cx, top, legY + 1, 9, C);
    bjArms(p, cx, top - 1, 9, C, b, false);
    E(cx - 12, top - 3, 3, 3, '#0a0a0e'); p.O(cx - 12, top - 3, 3, 3, '#6a4ac8'); P(cx - 12, top - 3, f ? '#ffffff' : '#b45aff');   // Bass-Kanonen
    E(cx + 12, top - 3, 3, 3, '#0a0a0e'); p.O(cx + 12, top - 3, 3, 3, '#6a4ac8'); P(cx + 12, top - 3, f ? '#b45aff' : '#ffffff');
    R(cx - 11, top + 6, 24, 7, '#16141c'); R(cx - 11, top + 6, 24, 1, '#4a4458'); R(cx - 11, top + 12, 24, 1, '#08060a');   // umgeschnallte Decks
    E(cx - 6, top + 9, 3.5, 2.6, '#050508'); E(cx - 6, top + 9, 1, 1, MG); E(cx + 7, top + 9, 3.5, 2.6, '#050508'); E(cx + 7, top + 9, 1, 1, CY);
    for (var i = 0; i < 3; i++) P(cx - 1 + i, top + 8 + ((i + f) % 2) * 2, i === 1 ? YE : '#3dff7a');
    L(cx - 11, top + 6, cx - 7, top, '#2a2a34'); L(cx + 12, top + 6, cx + 8, top, '#2a2a34');   // Gurt
    if (f) { R(cx + 9, top - 12, 3, 4, '#3c4050'); P(cx + 10, top - 13, '#b45aff'); R(cx + 10, top - 8, 2, 5, C.arm); }   // Faust hoch zum Drop
    bjHead(p, cx, hy, 6, { beard: '#b45aff', beardD: '#6a2aa0', helm: '#1a1024', helmHi: '#4a3a6a', visor: '#ff2bd6', hl: 6 });
    R(cx - 8, hy + 2, 3, 5, '#0a0a12'); R(cx - 8, hy + 3, 3, 3, CY); R(cx + 6, hy + 2, 3, 5, '#0a0a12'); R(cx + 6, hy + 3, 3, 3, CY);   // Kopfhörer
    L(cx - 7, hy + 1, cx - 4, hy - 3, '#2a2a34'); L(cx + 7, hy + 1, cx + 4, hy - 3, '#2a2a34'); R(cx - 3, hy - 4, 7, 1, '#2a2a34');
    for (var k = 0; k < 4; k++) P(cx - 2 + k * 2, hy + 12, k & 1 ? CY : MG);    // Bartperlen
    return outline(c);
  }
  // Casino
  function cb0F(f) { // BjörN · Hausvorteil: Pit-Boss, Kamin auf dem Helm, Croupier-Rechen
    var W = 26, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, cx = 12, b = f ? 1 : 0;
    var C = { arm: '#5a1020', hi: '#a02840', dark: '#2a0810' }, hy = 6 + b, top = hy + 8, legY = 21;
    bjLegs(p, cx, legY, H, f, '#16101a', 4, 1);
    bjTorso(p, cx, top, legY + 1, 7, C);
    R(cx - 1, top, 3, 7, '#e8e8f0'); R(cx, top + 1, 1, 5, '#0e5a32'); P(cx - 3, top + 4, '#f5c21a'); P(cx - 3, top + 7, '#f5c21a');   // Hemd + grüne Krawatte
    bjArms(p, cx, top - 1, 7, C, b, '#e8c8a0');
    L(cx + 9, top + 12, cx + 14, top - 6, '#c8a060'); L(cx + 12, top - 7, cx + 16, top - 5, '#e8c070');   // Rechen
    bjHead(p, cx, hy, 5, { beard: '#a8a8b8', beardD: '#6a6a7a', helm: '#3a1a14', helmHi: '#7a4a3a', visor: '#3dff7a', hl: 4 });
    R(cx - 5, hy + 1, 13, 1, 'rgba(40,220,120,0.85)'); R(cx + 4, hy + 2, 5, 1, 'rgba(40,220,120,0.6)');   // grüner Augenschirm
    R(cx + 2, hy - 5, 2, 4, '#6a3a2a'); R(cx + 1, hy - 5, 4, 1, '#8a5a4a');       // Kamin (Haus-Vorteil!)
    if (f) { P(cx + 3, hy - 7, '#c8c8d8'); P(cx + 4, hy - 8, '#e8e8f0'); } else { P(cx + 2, hy - 7, '#e8e8f0'); P(cx + 3, hy - 9, '#c8c8d8'); }
    return outline(c);
  }
  function cb1F(f) { // Jackpot-BjörN: Spielautomat als Torso, Hebelarm, Münzregen
    var W = 26, H = 30, c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, cx = 12, b = f ? 1 : 0;
    var C = { arm: '#a01828', hi: '#ff4a5a', dark: '#5a0810' }, hy = 5 + b, top = hy + 8, legY = 23;
    bjLegs(p, cx, legY, H, f, '#3a0a10', 4, 1);
    R(cx - 8, top, 16, legY - top + 1, C.arm); R(cx - 8, top, 16, 1, C.hi); R(cx - 8, top, 1, legY - top + 1, C.dark);
    R(cx - 7, top + 4, 14, 7, '#d8a838'); R(cx - 6, top + 5, 12, 5, '#f0f0f4'); R(cx - 2, top + 5, 1, 5, '#9a9aa8'); R(cx + 2, top + 5, 1, 5, '#9a9aa8');
    var rs = f ? ['7', '7', '7'] : ['7', 'D', 'C'];
    for (var i = 0; i < 3; i++) reelSym(p, g, rs[i], cx - 5 + i * 4, top + 5);
    R(cx - 5, top + 12, 10, 2, '#121216'); P(cx - 3, top + 13, '#f5c21a'); P(cx + 1, top + 13, '#f5c21a');
    if (f) { P(cx - 2, top + 15, '#f5c21a'); P(cx + 2, top + 16, '#ffe680'); P(cx - 1, top + 17, '#f5c21a'); }
    R(cx - 11, top, 3, 4, C.hi); R(cx - 11, top + 4, 3, 6, C.dark);
    if (f) { R(cx + 8, top + 4, 2, 8, '#9aa4b8'); R(cx + 8, top + 11, 3, 3, '#e01830'); } else { R(cx + 8, top - 3, 2, 8, '#9aa4b8'); R(cx + 8, top - 5, 3, 3, '#e01830'); P(cx + 8, top - 5, '#ff8a96'); }
    bjHead(p, cx, hy, 5, { beard: '#f0f0f4', beardD: '#a8a8b8', helm: '#c89a2a', helmHi: '#fff0a0', visor: CY, hl: 5, short: true });
    if (f) { sparkle(p, 2, 3, YE); sparkle(p, 22, 8, YE); } else { sparkle(p, 21, 2, YE); sparkle(p, 3, 11, YE); }
    return outline(c);
  }
  function cb2F(f) { // All-In-BjörN: schiebt riesigen Jetonberg, schwitzt
    var W = 30, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 11, b = f ? 1 : 0;
    var C = { arm: '#1a1a22', hi: '#4a4a5a', dark: '#0a0a10' }, hy = 5 + b, top = hy + 8, legY = 21;
    bjLegs(p, cx, legY, H, f, C.dark, 4, 1);
    bjTorso(p, cx, top, legY + 1, 7, C);
    R(cx - 7, top + 5, 14, 1, '#f5c21a');
    bjArms(p, cx, top - 1, 7, C, b, false);
    var stacks = [[19, 9, 2], [23, 7, 0], [27, 10, 4], [21, 4, 1], [25, 5, 3]];
    for (var s = 0; s < stacks.length; s++) {
      var sx = stacks[s][0], hh = stacks[s][1], CC = CHIP_COLS[stacks[s][2]];
      for (var k = 0; k < hh; k++) { R(sx - 1 + ((k + f) % 3 === 0 && s === 1 ? 1 : 0), legY - 1 - k * 2, 4, 2, k & 1 ? rgbS(CC[0]) : rgbS(CC[1])); P(sx, legY - 1 - k * 2, '#ffffff'); }
    }
    R(cx + 6, top + 5 - b, 4, 3, '#e8c8a0'); R(cx + 6, top + 10 - b, 4, 3, '#e8c8a0');   // schiebende Hände
    bjHead(p, cx, hy, 5, { beard: '#5a3a20', beardD: '#2a1a10', helm: '#2a2a34', helmHi: '#5a5a6a', visor: '#ff2650', hl: 5 });
    R(cx, hy + 3, 3, 1, '#05050a'); R(cx + 4, hy + 3, 3, 1, '#05050a'); P(cx + 1, hy + 3, '#ff2650');   // Sonnenbrille
    if (f) { P(cx - 4, hy + 1, CY); P(cx - 5, hy + 3, CY); } else { P(cx + 7, hy - 1, CY); P(cx - 5, hy + 2, CY); }
    return outline(c);
  }
  function cb3F(f) { // Pokerface-BjörN: ausdrucksloses Maskengesicht, Kartenfächer, Pik
    var W = 26, H = 28, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, cx = 12, b = f ? 1 : 0;
    var C = { arm: '#1a2050', hi: '#4a5aa0', dark: '#0a1028' }, hy = 5 + b, top = hy + 8, legY = 21;
    bjLegs(p, cx, legY, H, f, C.dark, 4, 1);
    bjTorso(p, cx, top, legY + 1, 6, C);
    P(cx, top + 2, '#e8e8f0'); R(cx - 1, top + 3, 3, 1, '#e8e8f0'); R(cx - 2, top + 4, 5, 2, '#e8e8f0'); P(cx, top + 6, '#e8e8f0'); P(cx - 1, top + 7, '#e8e8f0'); P(cx + 1, top + 7, '#e8e8f0');   // Pik
    bjArms(p, cx, top - 1, 6, C, b, '#e8c8a0');
    var fan = f ? [[17, 7], [19, 6], [21, 6], [23, 7]] : [[17, 8], [19, 7], [21, 7], [23, 8]];
    for (var i = 0; i < 4; i++) { R(fan[i][0], top + fan[i][1] - 8, 3, 5, '#f4f4f8'); P(fan[i][0] + 1, top + fan[i][1] - 7, i & 1 ? '#e01830' : '#121216'); }
    R(fan[0][0], top + fan[0][1] - 8, 1, 5, '#b8b8c8');
    bjHead(p, cx, hy, 5, { beard: '#121218', beardD: '#3a3a4a', helm: '#1a1a2a', helmHi: '#4a4a6a', visor: '#000', noVisor: true, hl: 4 });
    R(cx - 2, hy + 2, 8, 4, '#e8e8f0'); R(cx - 2, hy + 2, 8, 1, '#ffffff');      // Maske: null Emotion
    P(cx + 1, hy + 3, '#121218'); P(cx + 4, hy + 3, '#121218'); R(cx + 1, hy + 5, 4, 1, '#8a8a9a');
    P(cx - 6, hy - 3, '#e01830'); P(cx + 6, hy - 3, '#121218');
    return outline(c);
  }
  function cb4F(f) { // Final: BjörN · Der Croupier (34x36) – Frack, Diamant-Krone mit Rabe, Roulette-Schild
    var W = 34, H = 36, c = mk(W, H), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, cx = 17, b = f ? 1 : 0, y, x;
    var C = { arm: '#121218', hi: '#3a3a4a', dark: '#05050a' }, hy = 10 + b, top = hy + 9, legY = 28;
    for (y = top + 4; y <= H - 3; y++) { var lx = cx - 8 - ((y - top - 4) >> 1) - (((y + f) >> 2) & 1); R(lx, y, 4, 1, '#0a0a10'); P(lx, y, '#3a3a4a'); }   // Frackschöße
    // Roulette-Schild am hinteren Arm
    for (y = -7; y <= 7; y++) for (x = -7; x <= 7; x++) {
      var d = Math.sqrt(x * x + y * y); if (d > 7.2) continue;
      var a = (Math.atan2(y, x) / (Math.PI * 2) + 1 + f * 0.03) % 1, idx = Math.floor(a * 12);
      P(cx - 12 + x, top + 7 + y, d > 6.2 ? '#d8a838' : (d > 3.2 ? (idx === 0 ? '#1a8a3a' : (idx & 1 ? '#c01828' : '#121216')) : (d > 1.5 ? '#e8c050' : '#fff0a0')));
    }
    bjLegs(p, cx, legY, H, f, '#0a0a10', 4, 1);
    bjTorso(p, cx, top, legY + 1, 8, C);
    R(cx - 2, top, 5, 9, '#f0f0f4'); P(cx, top + 4, '#121218'); P(cx, top + 6, '#121218');
    R(cx - 2, top, 5, 2, '#e01830'); P(cx, top, '#ff8a96');                       // Fliege
    L(cx - 5, top, cx - 2, top + 8, '#2a2a36'); L(cx + 6, top, cx + 3, top + 8, '#2a2a36');
    R(cx - 11, top - 2, 5, 2, '#f5c21a'); R(cx + 7, top - 2, 5, 2, '#f5c21a'); for (x = 0; x < 5; x += 2) { P(cx - 11 + x, top, '#f5c21a'); P(cx + 7 + x, top, '#f5c21a'); }   // Epauletten
    bjArms(p, cx, top - 1, 8, C, b, '#f0f0f4');
    L(cx + 10, top + 12 - b, cx + 15, top - 8, '#c8a060'); L(cx + 13, top - 9, cx + 17, top - 7, '#e8c070');   // Croupier-Rechen
    bjHead(p, cx, hy, 6, { beard: '#c8c8d8', beardD: '#8a8a9a', helm: '#1a1a24', helmHi: '#4a4a60', visor: '#ff2650', hl: 6, hornCol: '#e8dcc0' });
    // Diamant-Krone mit Rabe (10/24)
    ravenDiamond(p, cx, hy - 6, 4, CY);
    P(cx - 4, hy - 2, '#f5c21a'); P(cx + 4, hy - 2, '#f5c21a'); R(cx - 4, hy - 1, 9, 1, '#f5c21a');
    P(cx + 5, hy + 3, '#f5c21a'); P(cx + 6, hy + 4, '#f5c21a');                   // Monokel-Glanz
    if (f) { R(1, 4, 3, 4, '#f4f4f8'); P(2, 5, '#e01830'); } else { R(29, 2, 3, 4, '#f4f4f8'); P(30, 3, '#121216'); }
    return outline(c);
  }

  /* ---------- Urek: Faustkämpfer (14x20), Porträt, Rücken mit Neon-Leuchtturm-Tattoo ---------- */
  var U_SK = '#c4885a', U_SKS = '#8e5a36', U_SKH = '#e8b088', U_CAP = '#1c1c2a', U_CAPH = '#3a3a52', U_GOLD = '#f5c21a', U_GOLDD = '#a07808', U_GOLDH = '#fff0a0', U_PANT = '#1a1a24', U_PANTH = '#30304a', U_WRAP = '#ece6d6', U_WRAPS = '#b8b0a0';
  function urekF(f) {
    var c = mk(14, 20), p = painter(gx(c)), R = p.R, P = p.P, b = f ? 1 : 0;
    // Beine
    if (!f) { R(3, 14, 3, 4, U_PANT); R(2, 17, 3, 2, U_PANT); R(8, 14, 3, 3, U_PANT); R(9, 16, 3, 2, U_PANT); R(1, 19, 4, 1, '#0b0b10'); R(9, 18, 4, 2, '#0b0b10'); P(4, 15, U_PANTH); P(9, 15, U_PANTH); }
    else { R(4, 15, 3, 3, U_PANT); R(7, 15, 3, 3, U_PANT); R(3, 18, 4, 2, '#0b0b10'); R(7, 18, 4, 2, '#0b0b10'); P(5, 16, U_PANTH); P(8, 16, U_PANTH); }
    R(3, 13 + b, 8, 2, U_PANT); R(3, 13 + b, 8, 1, '#c81e3a');                     // Hosenbund rot
    // Oberkörper (nackt, breit)
    R(3, 7 + b, 8, 6, U_SK); R(2, 7 + b, 10, 2, U_SK);
    R(2, 7 + b, 1, 3, U_SKS); R(3, 9 + b, 1, 4, U_SKS);                           // Schatten hinten
    R(5, 9 + b, 5, 1, U_SKS); P(7, 9 + b, U_SK);                                  // Brustlinie
    P(6, 11 + b, U_SKS); P(8, 11 + b, U_SKS); P(6, 12 + b, U_SKS); P(8, 12 + b, U_SKS);   // Bauchmuskeln
    P(9, 8 + b, U_SKH); P(6, 8 + b, U_SKH);
    P(3, 8 + b, CY); P(2, 9 + b, MG);                                             // Tattoo-Ansatz an der Schulter
    R(6, 6 + b, 3, 1, U_SKS);                                                     // Nacken
    // Kopf + Kappe (rückwärts: Schirm nach hinten/links)
    R(5, 3 + b, 5, 4, U_SK); R(5, 6 + b, 5, 1, '#5a3a28'); P(9, 6 + b, U_SKS);   // Bartschatten
    P(8, 4 + b, '#120a08'); P(9, 4 + b, U_SK); P(10, 5 + b, U_SK); P(5, 4 + b, U_SKS); P(8, 3 + b, '#3a2418');
    R(5, 1 + b, 5, 2, U_CAP); R(6, 0 + b, 3, 1, U_CAP); R(6, 1 + b, 2, 1, U_CAPH);
    R(2, 2 + b, 3, 1, U_CAP); R(2, 3 + b, 3, 1, '#0c0c14'); P(9, 2 + b, CY);     // Schirm hinten, Neon-Knopf
    // Arme + nackte Fäuste (nur weiße Bandagen am Handgelenk, Deckung)
    var fy = f ? 10 : 9, by = f ? 10 : 11;
    R(1, 9 + b, 2, by - 8 - b, U_SK); R(1, by - 1, 2, 1, U_WRAP);
    R(0, by, 3, 2, U_SK); P(0, by, U_SKH); P(1, by, U_SKH); P(2, by + 1, U_SKS); R(0, by + 2, 2, 1, U_SKS);   // Knöchel oben, Finger eingerollt
    R(10, 8 + b, 2, 2, U_SK); P(10, fy + 1, U_WRAP); P(10, fy + 2, U_WRAP);
    R(11, fy, 2, 3, U_SK); P(13, fy + 1, U_SK); P(12, fy, U_SKH); P(13, fy, U_SKH); P(11, fy + 2, U_SKS); P(12, fy + 2, U_SKS);
    return outline(c);
  }
  function buildPortraitUrek() {
    var c = mk(48, 64), g = gx(c), f = mk(48, 64), fg = gx(f), q = painter(fg), R = q.R, P = q.P, L = q.L, E = q.E, x, y, i;
    // Körper
    E(24, 46, 18, 6, U_SK);                                                       // Trapez
    E(9, 50, 9, 8, U_SK); E(39, 50, 9, 8, U_SK);                                  // Schultern
    R(5, 48, 38, 16, U_SK); R(0, 52, 8, 12, U_SK); R(40, 52, 8, 12, U_SK);
    E(9, 50, 6, 5, U_SKH); E(39, 50, 6, 5, U_SK); E(9, 49, 4, 3, U_SK);
    R(0, 58, 2, 6, U_SKS); R(46, 56, 2, 8, U_SKS);
    E(17, 54, 7.5, 4.5, U_SK); E(31, 54, 7.5, 4.5, U_SK);                         // Brust
    L(10, 58, 23, 59, U_SKS); L(25, 59, 38, 58, U_SKS); R(23, 50, 2, 13, U_SKS);
    L(12, 51, 20, 50, U_SKH); L(28, 50, 35, 51, U_SKH);
    for (y = 61; y < 64; y += 2) { R(19, y, 3, 1, U_SKS); R(26, y, 3, 1, U_SKS); }
    // Neon-Tattoo über die Schultern (Teil des Rückentattoos)
    L(40, 46, 44, 51, YE); L(44, 51, 41, 53, YE); L(41, 53, 46, 58, YE);
    q.O(8, 50, 6, 3, MG); P(3, 47, CY); P(13, 47, CY);
    // Hals
    R(18, 34, 12, 12, U_SKS); R(20, 34, 8, 9, U_SK); L(19, 38, 17, 45, '#7a4a2a'); L(29, 38, 31, 45, '#7a4a2a');
    // Kopf
    E(24.5, 23.5, 8.5, 10, U_SK); R(17, 25, 15, 7, U_SK); E(28, 21, 2.5, 2.5, U_SKH); E(19.5, 25, 3, 7, U_SKS);
    R(15, 22, 2, 6, U_SKS); P(16, 23, '#6a3a20');
    for (y = 26; y <= 35; y++) for (x = 16; x <= 33; x++) {                      // Bart (dichter als Apu)
      var dx = (x + 0.5 - 24.5) / 8.6, dy = (y + 0.5 - 24) / 10.5;
      if (dx * dx + dy * dy > 1) continue;
      if (y < 30 && x > 20 && x < 30) continue;
      P(x, y, (x + y) & 1 ? '#3a2418' : '#5a3a28');
    }
    R(21, 29, 7, 1, '#2a1a10'); R(22, 31, 5, 1, '#4a2016'); R(22, 33, 5, 2, '#2a1a10');   // Schnurrbart, Mund, Kinnbart
    L(18, 20, 22, 21, '#1a0e08'); L(26, 21, 31, 19, '#1a0e08'); L(18, 19, 21, 20, '#1a0e08');   // grimmige Brauen
    R(19, 22, 3, 2, '#0c0c12'); R(26, 22, 4, 2, '#0c0c12'); P(20, 23, '#d8d8e4'); P(27, 23, '#d8d8e4'); P(28, 23, YE);
    L(29, 18, 31, 21, '#e8c0a0');                                                 // Narbe
    P(25, 24, U_SKS); P(25, 25, U_SKS); P(25, 26, U_SKS); P(26, 27, U_SKS); P(27, 26, U_SKH); P(24, 27, U_SKS);
    // Kappe rückwärts
    E(24.5, 15, 9.5, 6, U_CAP); R(15, 15, 19, 3, U_CAP); R(15, 17, 19, 1, '#0c0c14');
    E(26, 12, 5, 2, U_CAPH); R(23, 16, 3, 2, U_SKS); P(24, 16, CY); P(23, 17, '#3a2418');   // Verschluss vorne, Haare
    R(7, 12, 9, 3, U_CAP); R(7, 14, 9, 1, '#0c0c14'); R(8, 12, 7, 1, U_CAPH);    // Schirm hinten
    P(33, 13, CY); P(31, 10, CY);
    // Unterarme hoch, nackte Fäuste (Bandagen nur über Handgelenk/Mittelhand) in Deckung am Kinn
    // linker Unterarm (tief, vor der Brust), rechter Unterarm hoch zum Kinn
    for (i = 0; i < 8; i++) L(5 + i, 64, 10 + i, 55, i === 0 || i === 7 ? '#6a3a1e' : (i > 4 ? U_SKH : U_SK));
    for (i = 0; i < 8; i++) L(33 + i, 44, 38 + i, 64, i === 0 || i === 7 ? '#6a3a1e' : (i < 3 ? U_SKS : U_SK));
    function fist(x0, y0) { // Faust von vorn: vier eingerollte Finger, Daumen quer davor, Bandage am Handgelenk
      R(x0 - 5, y0 + 3, 10, 4, U_WRAP); L(x0 - 5, y0 + 4, x0 + 4, y0 + 5, U_WRAPS); L(x0 - 5, y0 + 6, x0 + 4, y0 + 6, U_WRAPS);   // Handgelenk-Bandage
      R(x0 - 5, y0 - 4, 11, 8, U_SK); R(x0 - 4, y0 - 5, 9, 1, U_SK);              // Fingerblock (eckig, keine Polsterung)
      for (var k = 0; k < 4; k++) { var fx = x0 - 5 + k * 3;
        R(fx, y0 - 5 + (k === 0 || k === 3 ? 1 : 0), 2, 2, U_SKH);              // Knöchel-Lichter
        if (k) R(fx - 1, y0 - 3, 1, 5, U_SKS); }                                  // Fingerfugen
      R(x0 - 5, y0 - 2, 11, 1, '#a46a42');                                        // Mittelgelenk-Falte
      R(x0 - 4, y0 + 1, 8, 2, U_SKH); R(x0 - 4, y0 + 3, 8, 1, U_SKS); P(x0 + 4, y0 + 1, U_SKS);   // Daumen quer
      P(x0 - 3, y0 - 4, '#ffe0c8'); P(x0 + 3, y0 - 4, '#ffe0c8');                // Glanz auf den Knöcheln
      R(x0 - 5, y0 - 4, 1, 7, U_SKS); R(x0 + 5, y0 - 3, 1, 6, U_SKS);
    }
    fist(15, 51); fist(36, 37);
    rimLight(f, 24, MG, CY, 10);
    g.drawImage(f, 0, 0);
    // Blitzfunken an den Fäusten
    var pp = painter(g);
    pp.P(4, 37, YE); pp.P(3, 36, '#ffffff'); pp.P(44, 39, YE); pp.P(45, 38, '#ffffff'); pp.P(2, 2, WH); pp.P(45, 5, CY);
    outline(c);
    return c;
  }
  function buildBackUrek() {
    var c = mk(48, 64), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, x, y, i;
    // Rücken
    E(24, 40, 15, 6, U_SK); E(10, 44, 9, 7, U_SK); E(38, 44, 9, 7, U_SK);
    R(5, 42, 38, 22, U_SK); R(0, 46, 7, 14, U_SK); R(41, 46, 7, 14, U_SK);
    R(0, 46, 2, 14, U_SKS); R(46, 46, 2, 14, U_SKS); R(6, 50, 1, 12, U_SKS); R(41, 50, 1, 12, U_SKS);
    E(10, 42, 5, 3, U_SKH); E(38, 42, 5, 3, U_SKH);
    L(12, 50, 18, 54, U_SKS); L(36, 50, 30, 54, U_SKS);
    L(9, 56, 14, 62, U_SKS); L(39, 56, 34, 62, U_SKS);
    R(23, 44, 2, 18, U_SKS);
    // Hose + Handschuhe unten
    R(5, 61, 38, 3, U_PANT); R(5, 61, 38, 1, '#c81e3a');
    R(0, 58, 6, 6, U_SK); R(0, 58, 6, 1, U_SKH); P(2, 60, U_SKS); P(4, 60, U_SKS); R(0, 62, 6, 1, U_SKS);   // nackte Fäuste (Rückseite)
    R(42, 58, 6, 6, U_SK); R(42, 58, 6, 1, U_SKH); P(43, 60, U_SKS); P(45, 60, U_SKS); R(42, 62, 6, 1, U_SKS);
    R(0, 56, 7, 2, U_WRAP); R(41, 56, 7, 2, U_WRAP); R(0, 57, 7, 1, U_WRAPS); R(41, 57, 7, 1, U_WRAPS);
    // Nacken + Kopf von hinten (kurz rasiert)
    R(18, 28, 12, 13, U_SKS); R(20, 28, 8, 11, U_SK); L(19, 30, 19, 40, '#7a4a2a'); L(28, 30, 28, 40, '#7a4a2a');
    R(14, 19, 2, 5, U_SKS); R(32, 19, 2, 5, U_SKS); P(14, 20, U_SK); P(33, 20, U_SK);
    E(24, 20, 9, 9.5, '#2a1c14'); E(22, 17, 4, 2, '#3e2a1e');
    for (x = 16; x < 33; x++) { P(x, 27 + ((x * 7) % 2), '#4a3020'); if ((x & 1) === 0) P(x, 28, '#7a5038'); }
    // Kappe rückwärts: Schirm zum Betrachter, Front-Logo sichtbar
    E(24, 13, 9.5, 6.5, U_CAP); E(22, 10, 5, 2, U_CAPH);
    R(14, 16, 20, 2, U_CAP); E(24, 19, 9, 2.5, '#121220'); R(15, 18, 18, 1, '#0a0a12');
    L(25, 8, 22, 12, CY); L(22, 12, 26, 12, CY); L(26, 12, 23, 16, CY);
    // Tattoo-Ebene: Leuchtturm im Gewitter mit Gravitationsringen
    var t = mk(48, 64), tg = gx(t), tp = painter(tg), cx = 24, topY = 43, baseY = 60;
    function ring(rx, ry, cy, col, front) {
      for (var a = 0; a < 360; a += 1.5) {
        var rad = a * Math.PI / 180;
        if ((Math.sin(rad) > 0) !== front) continue;
        tp.P(Math.round(cx + Math.cos(rad) * rx - 0.5), Math.round(cy + Math.sin(rad) * ry - 0.5), col);
      }
    }
    // Lichtkegel (zart) + Kanten
    tg.globalAlpha = 0.16;
    for (y = -4; y <= 4; y++) { tp.L(cx - 4, 39, 5, 39 + y * 1.6, YE); tp.L(cx + 4, 39, 43, 39 + y * 1.6, YE); }
    tg.globalAlpha = 1;
    tp.L(cx - 4, 38, 5, 32, YE); tp.L(cx - 4, 40, 5, 46, YE); tp.L(cx + 4, 38, 43, 32, YE); tp.L(cx + 4, 40, 43, 46, YE);
    // Blitze an den Strahl-Enden die Flanken hinab
    function bolt(pts) { for (var k = 0; k < pts.length - 1; k++) { tp.L(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], YE); tp.L(pts[k][0] + 1, pts[k][1], pts[k + 1][0] + 1, pts[k + 1][1], '#ffffff'); } }
    bolt([[6, 46], [10, 50], [6, 52], [10, 58]]); bolt([[41, 46], [37, 50], [41, 52], [37, 58]]);
    ring(15, 3.6, 55, MG, false); ring(10, 2.2, 50, CY, false);
    // Turm
    for (y = topY; y <= baseY; y++) {
      var hw = 2 + Math.round((y - topY) / (baseY - topY) * 3);
      for (x = cx - hw + 1; x < cx + hw; x++) tp.P(x, y, (((y - topY) / 3) | 0) & 1 ? 'rgba(255,43,214,0.85)' : 'rgba(10,20,40,0.35)');
      tp.P(cx - hw, y, CY); tp.P(cx + hw, y, CY);
    }
    tp.R(cx - 6, baseY + 1, 13, 1, CY);
    tp.R(cx - 3, 36, 7, 7, 'rgba(10,20,40,0.4)'); tp.R(cx - 3, 36, 1, 7, CY); tp.R(cx + 3, 36, 1, 7, CY); tp.R(cx - 3, 42, 7, 1, CY);
    tp.R(cx - 1, 37, 3, 4, YE); tp.P(cx, 38, '#ffffff'); tp.P(cx, 39, '#ffffff');
    tp.L(cx - 4, 35, cx, 31, MG); tp.L(cx, 31, cx + 4, 35, MG); tp.R(cx - 4, 35, 9, 1, MG); tp.P(cx, 30, CY); tp.P(cx, 29, '#ffffff');
    ring(15, 3.6, 55, MG, true); ring(10, 2.2, 50, CY, true);
    tp.R(cx - 16, 54, 2, 2, YE); tp.R(cx + 13, 56, 2, 2, CY); tp.P(cx + 10, 51, '#ffffff');
    for (x = 9; x < 40; x++) tp.P(x, 62 - ((x >> 1) & 1), (x & 3) ? 'rgba(0,234,255,0.7)' : CY);
    g.save(); g.globalAlpha = 0.2;
    g.drawImage(t, -1, 0); g.drawImage(t, 1, 0); g.drawImage(t, 0, -1); g.drawImage(t, 0, 1);
    g.restore();
    g.drawImage(t, 0, 0);
    outline(c);
    return c;
  }
  function urekIcon(id) {
    var c = mk(16, 16), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, O = p.O, i;
    if (id === 'fist') {
      R(5, 12, 6, 3, U_WRAP); R(5, 13, 6, 1, U_WRAPS);                            // Handgelenk-Bandage
      R(3, 4, 10, 8, '#6a3a1e'); R(4, 5, 8, 6, U_SK);                                // nackte Faust (Kontur + Haut)
      for (i = 0; i < 4; i++) { R(4 + i * 2, 5, 2, 1, U_SKH); if (i) P(4 + i * 2, 6, U_SKS); if (i) P(4 + i * 2, 7, U_SKS); }   // Knöchel + Fingerfugen
      R(4, 8, 8, 1, '#a46a42'); R(5, 9, 6, 2, U_SKH); R(5, 10, 6, 1, U_SKS);        // Gelenkfalte, Daumen quer
      P(5, 5, '#ffe0c8'); P(9, 5, '#ffe0c8');
      L(0, 3, 2, 5, CY); L(0, 8, 2, 8, CY); L(0, 12, 2, 11, CY);
      P(14, 1, '#ffffff'); P(13, 2, YE); P(15, 2, YE); P(14, 3, YE);
    } else if (id === 'gravity') {
      for (var arm = 0; arm < 2; arm++) for (i = 0; i < 26; i++) {
        var rr = 7.4 - i * 0.24, an = i * 0.42 + arm * Math.PI;
        P(Math.round(8 + Math.cos(an) * rr - 0.5), Math.round(8 + Math.sin(an) * rr * 0.85 - 0.5), i < 8 ? '#6a2ab0' : (i < 17 ? '#b45aff' : MG));
      }
      E(8, 8, 2.2, 2.2, '#0a0414'); O(8, 8, 2.6, 2.6, '#ffd0ff'); P(7, 7, '#ffffff');
      P(1, 2, '#8a93a8'); P(14, 3, '#c8cdd8'); P(2, 13, '#8a93a8'); P(13, 14, '#8a93a8'); P(15, 9, CY); P(0, 7, CY);
    } else { // thunder
      E(5, 4, 3.5, 2.5, '#4a5070'); E(10, 3.5, 4.5, 3, '#5a6084'); E(8, 5, 6, 2.2, '#3a405a'); P(9, 1, '#8a93b8'); P(4, 2, '#7a83a8');
      L(9, 6, 6, 10, YE); L(6, 10, 10, 10, YE); L(10, 10, 6, 15, YE);
      L(10, 6, 7, 10, '#ffffff'); P(11, 10, '#fff6a0'); P(7, 15, '#ffffff');
      P(2, 12, CY); P(13, 13, CY); P(14, 9, '#ffffff'); P(3, 8, YE);
    }
    return c;
  }

  /* ---------- Map-Vorschau (96x54) für die Map-Auswahl ---------- */
  var PREV = {};
  function buildPreview(id) {
    var W = 96, H = 54, c = mk(W, H), g = gx(c), p = painter(g), i;
    var tiles = SPR.tiles || {}, tile = tiles[id] || SPR.tile, col = { airport: YE, karaoke: MG, disco: '#b45aff', casino: '#ffc21a' }[id] || CY;
    if (id === 'disco') tile = discoTile() || tile;
    var off = { airport: [40, 120], karaoke: [20, 150], disco: [16, 16], casino: [30, 70] }[id] || [0, 0];
    if (tile) g.drawImage(tile, -off[0], -off[1]);
    function spr(n, x, y, fr, fl) { var s = SPR.get(n, fr || 0, fl, false); g.drawImage(s, x, y); }
    if (id === 'karaoke') {
      if (!DK) buildKaraokeDecor();
      g.drawImage(DK.stage, 0, 0, 128, 82, -12, -30, 128, 82);
      g.globalAlpha = 0.55; g.drawImage(DK.spots[0], 30, 18); g.globalAlpha = 1;
      g.drawImage(DK.note[1], 80, 26);
      spr('k_drunk', 40, 30, 1); spr('k_mic', 62, 22, 0, true); spr('k_shot', 70, 42, 0, true); spr('k_shot', 78, 45, 1, true);
    } else if (id === 'disco') {
      if (!DD) buildDiscoDecor();
      g.save(); g.globalCompositeOperation = 'lighter';
      beam(g, 12, 54, -1.1, 70, 0.1, BEAM_COLS[0], 0.2); beam(g, 84, 54, -2.0, 70, 0.1, BEAM_COLS[1], 0.2);
      g.restore();
      g.drawImage(DD.ball[0], 38, -6);
      spr('d_zombie', 20, 30, 0); spr('d_roller', 58, 34, 1, true); spr('d_ball', 70, 16, 0, true);
      g.drawImage(DD.fix, 7, 45); g.drawImage(DD.fix, 79, 45);
    } else if (id === 'casino') {
      if (!DC) buildCasinoDecor();
      g.drawImage(DC.slots[0], 4, 4); g.drawImage(DC.slots[1], 26, 4); g.drawImage(DC.slots[2], 48, 4);
      g.fillStyle = '#f5d000'; g.fillRect(8, 5, 3, 4); g.fillRect(34, 5, 3, 4);
      g.drawImage(DC.wheel[0], 68, 4);
      spr('c_dice', 14, 40, 0); spr('c_chip', 30, 38, 0); spr('c_shark', 60, 40, 1, true);
      g.drawImage(DC.piles[0], 72, 30);
    } else {
      g.drawImage(DECOR.carts[0] || PLACEHOLDER, 6, 30);
      g.drawImage(DECOR.signs[1] || PLACEHOLDER, 46, 2);
      spr('drone', 56, 36, 0, true); spr('junkie', 72, 32, 1, true); spr('drone', 78, 18, 1, true);
    }
    // Vignette + Neon-Rahmen
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, 2); g.fillRect(0, H - 2, W, 2); g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(2, 2, W - 4, 2); g.fillRect(2, H - 4, W - 4, 2);
    p.R(0, 0, W, 1, col); p.R(0, H - 1, W, 1, col); p.R(0, 0, 1, H, col); p.R(W - 1, 0, 1, H, col);
    p.P(0, 0, '#ffffff'); p.P(W - 1, H - 1, '#ffffff');
    return c;
  }
  function mapPreview(id) {
    id = (id === 'karaoke' || id === 'disco' || id === 'casino') ? id : 'airport';
    if (!PREV[id]) PREV[id] = safe(function () { return buildPreview(id); }, null) || mk(96, 54);
    return PREV[id];
  }

  /* ---------- Registrierung ---------- */
  [['k_drunk', kDrunkF], ['k_mic', kMicF], ['k_shot', kShotF], ['k_groupie', kGroupieF], ['k_stool', kStoolF], ['k_bouncer', kBouncerF],
    ['d_zombie', dZombieF], ['d_ball', dBallF], ['d_influ', dInfluF], ['d_fog', dFogF], ['d_roller', dRollerF], ['d_bouncer', dBouncerF],
    ['c_chip', cChipF], ['c_dealer', cDealerF], ['c_slot', cSlotF], ['c_dice', cDiceF], ['c_shark', cSharkF], ['c_vault', cVaultF],
    ['kb0', kb0F], ['kb1', kb1F], ['kb2', kb2F], ['kb3', kb3F], ['kb4', kb4F],
    ['db0', db0F], ['db1', db1F], ['db2', db2F], ['db3', db3F], ['db4', db4F],
    ['cb0', cb0F], ['cb1', cb1F], ['cb2', cb2F], ['cb3', cb3F], ['cb4', cb4F],
    ['urek', urekF]].forEach(function (q) {
    safe(function () { reg(q[0], [q[1](0), q[1](1)]); });
  });
  ['fist', 'gravity', 'thunder'].forEach(function (id) { ICONS[id] = safe(function () { return urekIcon(id); }, PLACEHOLDER); });
  SPR.tiles = {
    airport: SPR.tile,
    karaoke: safe(tileKaraoke, null) || SPR.tile,
    disco: safe(function () { return tileDisco(DISCO_STATIC_LIT); }, null) || SPR.tile,
    casino: safe(tileCasino, null) || SPR.tile
  };
  SPR.discoTile = function (phase) { try { return discoTile(phase) || SPR.tiles.disco; } catch (e) { return SPR.tiles.disco; } };
  SPR.drawDecor = function (ctx, camX, camY, vw, vh, t, mapId) {
    try { drawDecorAny(ctx, camX, camY, vw, vh, t, mapId); } catch (err) { /* never break the frame */ }
  };
  SPR.portraitUrek = safe(buildPortraitUrek, mk(48, 64));
  SPR.backUrek = safe(buildBackUrek, mk(48, 64));
  SPR.mapPreview = function (id) { try { return mapPreview(id); } catch (e) { return PLACEHOLDER; } };

  /* ================================================================== *
   * RUNDE 9 – Pixel-Overhaul
   * - shadeSpr: 2–3-Ton-Rampen (Oberkante hell, Unterkante 2-stufig dunkel)
   *   + Neon-Rimlight (vorn Cyan, hinten Magenta, wie die Porträts)
   * - 4-Frame-Animationen: Gegner [A, A-gestaucht, B, B-gestaucht+Neon-Puls],
   *   Bosse mit Atmung + Glüh-Puls, Pickups mit Glanz-Schimmer
   * - Apu neu (4 Lauf-Frames) + Skins pilot / knight / tattoo
   * ================================================================== */
  function opqAt(d, w, h, x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] >= 90; }
  function emis(r, g, b) { var mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx >= 200 && (mx - mn) >= 0.5 * mx; }
  function mixPx(d, i, c3, a) { d[i] += (c3[0] - d[i]) * a; d[i + 1] += (c3[1] - d[i + 1]) * a; d[i + 2] += (c3[2] - d[i + 2]) * a; }
  function mulPx(d, i, k) { d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  var WARM_W = [255, 248, 236], WHITE3 = [255, 255, 255];

  // Schattierung + Rimlight auf fertig umrandeten Sprites (in place)
  function shadeSpr(c, o) {
    o = o || {};
    var w = c.width, h = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), d = im.data, s = new Uint8ClampedArray(d);
    var cls = new Uint8Array(w * h), x, y, i, j;
    var rimR = hexRGB(o.rim || CY), rimL = hexRGB(o.rimL || MG);
    var ra = o.ra == null ? 0.42 : o.ra, la = o.la == null ? 0.2 : o.la, hi = o.hi == null ? 0.22 : o.hi;
    var sh = o.sh == null ? 0.7 : o.sh, sh2 = o.sh2 == null ? 0.87 : o.sh2;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; j = i * 4;
      if (s[j + 3] < 90) continue;
      var dark = s[j] * 0.299 + s[j + 1] * 0.587 + s[j + 2] * 0.114 < 30;
      cls[i] = (dark && (!opqAt(s, w, h, x - 1, y) || !opqAt(s, w, h, x + 1, y) || !opqAt(s, w, h, x, y - 1) || !opqAt(s, w, h, x, y + 1))) ? 1 : 2;
    }
    function edge(xx, yy) { return xx < 0 || yy < 0 || xx >= w || yy >= h || cls[yy * w + xx] !== 2; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; if (cls[i] !== 2) continue; j = i * 4;
      if (emis(s[j], s[j + 1], s[j + 2])) continue;          // Neon bleibt rein
      var up = edge(x, y - 1), dn = edge(x, y + 1), lf = edge(x - 1, y), rt = edge(x + 1, y);
      if (dn && !up) mulPx(d, j, sh); else if (!up && edge(x, y + 2)) mulPx(d, j, sh2);
      if (up && !dn) mixPx(d, j, WARM_W, hi);
      var lk = 1 - (s[j] * 0.299 + s[j + 1] * 0.587 + s[j + 2] * 0.114) / 255 * 0.75; // helle Flächen bekommen weniger Rim
      if (rt && !lf) mixPx(d, j, rimR, ra * lk);
      else if (lf && !rt) { mulPx(d, j, 0.84); mixPx(d, j, rimL, la * lk); }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  // Glüh-Puls: Neon-Pixel strahlen auf Nachbarn ab (Lichtüberlauf + halbtransparenter Halo), L 0..1
  var GLOW_N = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 0.6], [1, -1, 0.6], [-1, 1, 0.6], [1, 1, 0.6], [-2, 0, 0.4], [2, 0, 0.4], [0, -2, 0.4], [0, 2, 0.4]];
  function glowSpr(c, L, maxFrac) {
    if (!(L > 0)) return c;
    var w = c.width, h = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), d = im.data, s = new Uint8ClampedArray(d), x, y, i, j, k, n;
    var em = [], tot = 0;
    for (i = 0; i < w * h; i++) { j = i * 4; if (s[j + 3] < 90) continue; tot++; if (emis(s[j], s[j + 1], s[j + 2])) em.push(i); }
    if (!em.length) return c;
    var spill = em.length <= tot * (maxFrac || 0.3);
    var halo = new Float32Array(w * h), hc = new Int32Array(w * h);
    for (i = 0; i < w * h; i++) hc[i] = -1;
    if (spill) for (k = 0; k < em.length; k++) {
      i = em[k]; x = i % w; y = (i / w) | 0;
      for (n = 0; n < GLOW_N.length; n++) {
        var xx = x + GLOW_N[n][0], yy = y + GLOW_N[n][1]; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        var ii = yy * w + xx, a = GLOW_N[n][2] * L; if (a > halo[ii]) { halo[ii] = a; hc[ii] = i; }
      }
    }
    for (i = 0; i < w * h; i++) {
      if (hc[i] < 0) continue; j = i * 4; var e = hc[i] * 4, a2 = halo[i], ec = [s[e], s[e + 1], s[e + 2]];
      if (s[j + 3] < 90) { if (s[j + 3] > 0) continue; d[j] = ec[0]; d[j + 1] = ec[1]; d[j + 2] = ec[2]; d[j + 3] = Math.round(a2 * 64); }
      else if (!emis(s[j], s[j + 1], s[j + 2])) mixPx(d, j, ec, a2 * 0.32);
    }
    for (k = 0; k < em.length; k++) mixPx(d, em[k] * 4, WHITE3, 0.3 * L);
    g.putImageData(im, 0, 0);
    return c;
  }
  function copyC(c) { var o = mk(c.width, c.height); gx(o).drawImage(c, 0, 0); return o; }
  // Stauchen: Oberkörper 1px nach unten (Atmen / Gewicht im Schritt)
  function squashSpr(c, split) {
    var w = c.width, h = c.height, o = mk(w, h), g = gx(o);
    split = split || Math.round(h * 0.6);
    g.drawImage(c, 0, split, w, h - split, 0, split, w, h - split);
    g.drawImage(c, 0, 0, w, split, 0, 1, w, split);
    return o;
  }
  // diagonale Glanzkante (Pickups)
  function shimmerSpr(c, ph) {
    var o = copyC(c), g = o.getContext('2d'), w = o.width, h = o.height, im = g.getImageData(0, 0, w, h), d = im.data, x, y;
    var pos = -2 + ph * (w + h + 2);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var j = (y * w + x) * 4; if (d[j + 3] < 90) continue;
      if (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114 < 30) continue;
      var dd = Math.abs(x + y - pos);
      if (dd < 1) mixPx(d, j, WHITE3, 0.62); else if (dd < 2) mixPx(d, j, WHITE3, 0.26);
    }
    g.putImageData(im, 0, 0);
    return o;
  }
  function baseFrames(name) { var e = CACHE[name]; return e ? e.f.slice(0, 2) : null; }
  // Gegner: [A, A gestaucht, B, B gestaucht + Neon-Puls]
  function mob4(name, o) {
    var fr = baseFrames(name); if (!fr) return;
    o = o || {};
    var a = shadeSpr(copyC(fr[0]), o), b = shadeSpr(copyC(fr[1] || fr[0]), o);
    var sp = o.split;
    reg(name, [a, squashSpr(a, sp), b, glowSpr(squashSpr(b, sp), o.pulse == null ? 0.45 : o.pulse)]);
  }
  // Bosse: Atmung (Frames 1/3 gestaucht) + Glüh-Puls 0.15 → 0.6 → 1 → 0.6
  function boss4(name, o) {
    var fr = baseFrames(name); if (!fr) return;
    o = o || {};
    var a = shadeSpr(copyC(fr[0]), o), b = shadeSpr(copyC(fr[1] || fr[0]), o), sp = o.split, mf = o.maxFrac || 0.3;
    reg(name, [glowSpr(copyC(a), 0.2, mf), glowSpr(squashSpr(a, sp), 0.6, mf), glowSpr(copyC(b), 1, mf), glowSpr(squashSpr(b, sp), 0.6, mf)]);
  }
  // Pickups: [A, A+Glanz, B, B+Glanz]
  function pick4(name) {
    var fr = baseFrames(name); if (!fr) return;
    var a = fr[0], b = fr[1] || fr[0];
    reg(name, [a, shimmerSpr(a, 0.35), b, shimmerSpr(b, 0.8)]);
  }

  /* ---------- Apu neu: 14x20, 4 Lauf-Frames, Skins ---------- */
  // Frames: 0 Schritt (nahes Bein vorn), 1 Passieren, 2 Schritt (nahes Bein hinten), 3 Passieren
  // (0/1 entsprechen den alten 2 Frames → Spiel-Code mit "% 2" läuft weiter)
  var APU_SK = {
    'default': { hair: ['#17121e', '#2a2236', '#4c3e66'], skin: ['#dca37b', '#a8714f', '#f4caa2'], stub: ['#7a5644', '#5a3a2c'],
      jk: ['#14141c', '#262636', '#46465f'], col: ['#f5d000', '#fff27a', '#a88a00'], pant: ['#252a40', '#151826', '#3a4466'],
      boot: ['#0b0b10', '#34344a'], acc: CY, acc2: MG, belt: '#30303f' },
    pilot: { hair: ['#17121e', '#2a2236', '#4c3e66'], skin: ['#dca37b', '#a8714f', '#f4caa2'], stub: ['#7a5644', '#5a3a2c'],
      jk: ['#18224a', '#25356c', '#40589a'], col: ['#e8eef8', '#ffffff', '#a8b0c4'], pant: ['#1a2142', '#0e1226', '#2e3a6a'],
      boot: ['#07070b', '#5a5a74'], acc: YE, acc2: '#ffe680', belt: '#0e1226' },
    knight: { hair: ['#17121e', '#2a2236', '#4c3e66'], skin: ['#dca37b', '#a8714f', '#f4caa2'], stub: ['#7a5644', '#5a3a2c'],
      jk: ['#262c40', '#3c4462', '#7480a6'], col: ['#f5d000', '#fff27a', '#a88a00'], pant: ['#2c3246', '#181c2a', '#5a6484'],
      boot: ['#1a1e2c', '#6a7698'], acc: CY, acc2: MG, belt: '#141824', cape: ['#2c0a3e', '#5a1a7e', MG] },
    tattoo: { hair: ['#17121e', '#2a2236', '#4c3e66'], skin: ['#dca37b', '#a8714f', '#f4caa2'], stub: ['#7a5644', '#5a3a2c'],
      jk: ['#191523', '#2a2440', '#4c4270'], col: ['#191523', '#2a2440', '#4c4270'], pant: ['#1a1a20', '#0e0e12', '#34343e'],
      boot: ['#0b0b10', '#34344a'], acc: CY, acc2: MG, belt: '#f5d000' }
  };
  function apuRig(f, id) {
    var K = APU_SK[id] || APU_SK['default'], c = mk(14, 20), p = painter(gx(c)), R = p.R, P = p.P, y, t;
    var b = f & 1, near = f === 0 ? 1 : (f === 2 ? -1 : 0);
    var H = K.hair, S = K.skin, J = K.jk, C = K.col, PA = K.pant, BT = K.boot;
    var knight = id === 'knight', pilot = id === 'pilot', tat = id === 'tattoo';
    function u(v) { return v + b; }
    // 1) Umhang (Ritter), weht nach hinten, wellt sich pro Frame
    if (K.cape) {
      for (y = 9; y <= 17; y++) {
        t = y - 9;
        var lx = 4 - Math.round(t * 0.42) - (near !== 0 && t > 2 ? 1 : 0) - ((((y + f) >> 1) & 1) && t > 3 ? 1 : 0);
        if (lx < 0) lx = 0;
        if (u(y) > 18) continue;
        R(lx, u(y), 6 - lx, 1, K.cape[0]); P(lx, u(y), K.cape[1]); if (t > 1) P(lx + 1, u(y), K.cape[1]);
      }
      for (y = 0; y < 5; y++) P(y + ((f >> 1) & 1), Math.min(18, u(17)), y & 1 ? K.cape[2] : K.cape[1]);
    }
    // 2) hinterer Arm (nur sichtbar, wenn er nach hinten schwingt)
    if (near === -1) { R(1, u(10), 2, 2, J[1]); P(1, u(12), J[0]); P(1, u(13), tat ? J[1] : S[1]); P(2, u(12), K.acc2); }
    // 3) Beine
    var h0 = 14 + b, PM = PA[0], PD = PA[1], PH = PA[2];
    R(4, h0, 7, 1, PM); P(4, h0, PD); P(10, h0, PH);
    if (near === 1) {
      R(4, 15, 2, 1, PD); R(3, 16, 2, 1, PD); P(3, 17, PD); R(1, 18, 3, 1, BT[0]); P(2, 17, BT[0]);            // hinten
      R(7, 15, 3, 1, PM); R(8, 16, 3, 1, PM); R(9, 17, 2, 1, PM); P(10, 16, PH); P(10, 17, PH);              // vorn
      R(9, 18, 4, 1, BT[0]); P(12, 18, BT[1]); P(11, 18, BT[1]);
    } else if (near === -1) {
      R(7, 15, 3, 1, PD); R(8, 16, 3, 1, PD); R(9, 17, 2, 1, PD); R(9, 18, 4, 1, BT[0]);                   // vorn (fern)
      R(4, 15, 3, 1, PM); R(3, 16, 3, 1, PM); R(2, 17, 2, 1, PM); P(5, 15, PH); P(4, 16, PH);              // hinten (nah)
      R(1, 18, 3, 1, BT[0]); P(3, 18, BT[1]);
    } else if (f === 1) {
      R(5, 16, 2, 1, PD); R(3, 17, 3, 1, BT[0]);                                                         // fernes Bein angehoben
      R(7, 16, 3, 1, PM); R(7, 17, 3, 1, PM); P(9, 16, PH); P(9, 17, PH); R(7, 18, 5, 1, BT[0]); P(11, 18, BT[1]);
    } else {
      R(5, 16, 2, 2, PD); R(4, 18, 4, 1, BT[0]);                                                         // fernes Bein steht
      R(7, 16, 3, 1, PM); P(9, 16, PH); R(8, 17, 4, 1, BT[0]); P(11, 17, BT[1]);                          // nahes Bein hebt ab
    }
    // 4) Rumpf
    R(2, u(10), 10, 3, J[0]);
    R(3, u(10), 8, 1, J[1]); R(5, u(10), 4, 1, J[2]);
    R(4, u(11), 1, 2, J[1]);
    if (pilot) { R(8, u(10), 1, 3, '#0a0a12'); P(6, u(11), YE); P(6, u(12), YE); P(9, u(10), '#b89020'); P(10, u(10), YE); P(11, u(10), '#b89020'); }
    else if (knight) { R(8, u(10), 1, 3, K.acc); P(8, u(11), '#c8ffff'); R(5, u(12), 2, 1, J[1]); P(10, u(11), J[2]); }
    else if (tat) { P(5, u(11), CY); P(6, u(12), CY); P(7, u(11), J[2]); P(9, u(11), MG); P(10, u(12), MG); P(9, u(12), J[2]); }
    else { R(8, u(10), 1, 3, K.acc); P(8, u(11), '#bffbff'); }
    P(2, u(11), K.acc2);
    R(3, u(13), 8, 1, K.belt); P(2, u(13), J[0]); P(7, u(13), tat ? '#fff27a' : YE);
    // 5) Kragen / Halsbereich
    if (tat) {
      R(4, u(7), 2, 1, J[0]); R(3, u(8), 5, 1, J[0]); R(3, u(9), 9, 1, J[0]); P(4, u(8), J[2]); P(5, u(9), CY); P(9, u(9), MG); P(6, u(7), J[1]);
    } else {
      if (pilot) {
        R(4, u(7), 2, 1, J[1]); R(3, u(8), 5, 1, J[0]); P(3, u(8), J[2]); R(3, u(9), 9, 1, J[0]); P(4, u(9), YE); P(5, u(9), YE);
        P(7, u(8), '#e8eef8'); R(7, u(9), 3, 1, '#e8eef8'); P(10, u(9), '#ffffff'); P(8, u(9), '#0a0a12');
      } else {
      R(4, u(7), 2, 1, C[0]); P(4, u(7), C[1]); P(6, u(7), C[2]);
      R(3, u(8), 5, 1, C[0]); R(3, u(8), 2, 1, C[1]);
      R(3, u(9), 9, 1, C[0]); P(3, u(9), C[2]); P(11, u(9), C[2]); R(8, u(9), 2, 1, C[1]);
      if (knight) { R(4, u(8), 3, 1, J[2]); P(7, u(9), J[2]); }
      }
    }
    // 6) Kopf
    if (knight) {
      var ST = K.jk;
      R(5, u(1), 5, 1, ST[1]); R(4, u(2), 7, 1, ST[1]); R(4, u(3), 8, 5, ST[1]);
      R(4, u(3), 2, 5, ST[0]); R(6, u(2), 3, 1, ST[2]); P(6, u(3), ST[2]);
      R(10, u(4), 2, 4, ST[1]); P(12, u(5), ST[1]); P(12, u(6), ST[0]);
      R(8, u(5), 4, 1, '#05050a'); R(9, u(5), 3, 1, CY); P(11, u(5), '#d8ffff');
      P(10, u(7), ST[0]); P(11, u(7), '#05050a'); P(7, u(6), ST[0]);
      R(5, u(1), 4, 1, MG); P(5, u(1), '#ff9af0'); P(4, u(2), MG);
      P(6, u(4), YE);
    } else {
      // Haare (bei Pilot unter der Mütze nur hinten/seitlich)
      if (!pilot) {
        R(6, u(1), 4, 1, H[0]); P(8, u(1), H[1]);
        R(5, u(2), 6, 1, H[0]); P(6, u(2), H[2]); P(7, u(2), H[1]); P(9, u(2), H[1]);
        R(4, u(3), 8, 1, H[0]); P(6, u(3), H[1]); P(7, u(3), H[2]); P(9, u(3), H[1]); P(11, u(3), H[1]);
      }
      R(4, u(4), 4, 1, H[0]); P(5, u(4), H[1]);
      R(4, u(5), 2, 1, H[0]); P(5, u(5), H[1]); P(5, u(6), H[0]);
      // Gesicht
      R(8, u(4), 4, 1, S[0]); P(9, u(4), '#2a1e2a'); P(10, u(4), S[2]);
      P(6, u(5), S[1]); R(7, u(5), 2, 1, S[0]); P(9, u(5), '#101018'); P(10, u(5), S[0]); P(11, u(5), S[2]); P(12, u(5), S[1]);
      P(6, u(6), S[1]); R(7, u(6), 5, 1, S[0]); P(7, u(6), S[1]); P(10, u(6), S[2]);
      P(6, u(7), tat ? J[1] : S[1]); R(7, u(7), 3, 1, K.stub[0]); P(10, u(7), K.stub[1]); P(11, u(7), S[0]);
      R(8, u(8), 3, 1, K.stub[0]); P(10, u(8), K.stub[1]);
      if (tat) { P(7, u(7), J[0]); P(11, u(6), CY); }
      if (pilot) {
        R(5, u(1), 5, 1, '#e8eef8'); P(6, u(1), '#ffffff');
        R(4, u(2), 7, 1, '#f4f8ff'); P(4, u(2), '#a8b0c4'); P(10, u(2), '#c8d0e0');
        R(4, u(3), 8, 1, '#18224a'); P(9, u(3), YE); P(8, u(3), '#b89020');
        R(9, u(4), 4, 1, '#0a0a12'); P(12, u(4), '#3a3a52');
        P(8, u(5), YE); R(9, u(5), 3, 1, '#10101a'); P(10, u(5), '#6a8aff'); P(11, u(5), '#2a2a4a');
      }
    }
    // 7) naher Arm (über dem Rumpf)
    var SL = J[1], HD = tat ? J[1] : (knight ? J[2] : S[0]);
    if (near === 1) {
      R(7, u(10), 2, 1, SL); P(8, u(10), J[2]); R(6, u(11), 2, 1, SL); P(6, u(12), SL);
      P(5, u(12), K.acc); if (pilot) P(6, u(12), YE);
      P(5, u(13), HD);
    } else if (near === -1) {
      R(9, u(10), 2, 1, SL); P(9, u(10), J[2]); R(10, u(11), 2, 1, SL);
      P(11, u(12), K.acc); if (pilot) P(10, u(11), YE);
      P(12, u(12), HD); if (!tat && !knight) P(12, u(11), S[2]);
    } else {
      R(9, u(10), 2, 2, SL); P(9, u(10), J[2]);
      R(9, u(12), 2, 1, K.acc); if (pilot) P(10, u(11), YE);
      R(9, u(13), 2, 1, HD);
    }
    if (tat) { P(10, u(10), MG); P(near === 1 ? 7 : 10, u(11), CY); }
    if (knight) { R(7, u(9), 3, 1, J[2]); P(9, u(9), '#ffffff'); }       // Schulterplatte
    outline(c);
    shadeSpr(c, { ra: 0.34, la: 0.16, hi: 0.12, sh: 0.8, sh2: 0.93 });
    return c;
  }

  /* ---------- Skin-Porträts (48x64) ---------- */
  var INK = ['#16121e', '#241e36', '#3a3256'];
  function portraitSkin(id) {
    var c = mk(48, 64), g = gx(c), p = painter(g), i, x, y;
    for (i = 0; i <= 30; i++) { // Katana hinter dem Kopf
      var bx = 33 - i, by = 37 - Math.round(i * 1.1);
      p.P(bx, by, '#e6ecf6'); p.P(bx - 1, by, '#8e98ac'); p.P(bx + 1, by, CY);
      if (i % 2 === 0) p.P(bx + 2, by, 'rgba(0,234,255,0.4)');
    }
    p.P(2, 3, WH); p.P(3, 3, WH); p.P(3, 4, CY);
    var f = mk(48, 64), fg = gx(f), q = painter(fg), R = q.R, P = q.P, L = q.L, E = q.E, O = q.O;
    var knight = id === 'knight', pilot = id === 'pilot', tat = id === 'tattoo';
    var ST0 = '#20263a', ST1 = '#3a4262', ST2 = '#6a7698', ST3 = '#a8b4d8';
    // --- Umhang (Ritter)
    if (knight) {
      R(1, 44, 46, 20, '#2c0a3e'); E(24, 45, 23, 7, '#2c0a3e');
      L(1, 46, 0, 63, MG); L(46, 46, 47, 63, MG); L(3, 50, 2, 63, '#5a1a7e'); L(44, 50, 45, 63, '#5a1a7e');
    }
    // --- Rumpf
    if (pilot) {
      var NV = '#18224a', NVH = '#2c3e78', NVHH = '#4a62a8';
      R(5, 44, 38, 20, NV); E(11, 46, 8, 6, NV); E(37, 46, 8, 6, NV); R(3, 48, 4, 16, NV); R(41, 48, 4, 16, NV);
      L(9, 46, 7, 63, NVH); L(14, 49, 13, 63, NVH); L(35, 49, 36, 63, NVH);
      R(5, 42, 11, 3, '#0a0e1e'); R(33, 42, 11, 3, '#0a0e1e');                       // Schulterklappen
      for (i = 0; i < 4; i++) { R(7 + i * 2, 42, 1, 3, YE); R(35 + i * 2, 42, 1, 3, YE); }
      R(19, 42, 10, 22, '#e8eef8'); R(20, 44, 8, 20, '#d4dcec');                      // Hemd
      L(19, 40, 23, 45, '#ffffff'); L(29, 40, 25, 45, '#ffffff');
      L(17, 41, 22, 56, NVHH); L(31, 41, 26, 56, NVHH);                              // Revers
      R(22, 44, 4, 2, '#14141e'); R(23, 46, 2, 15, '#0a0a14'); P(24, 47, '#2a2a3a');  // Krawatte
      R(22, 53, 4, 1, YE);                                                           // Krawattennadel
      P(16, 52, YE); P(16, 56, YE); P(16, 60, YE); P(32, 52, YE); P(32, 56, YE);    // Knöpfe
      R(28, 49, 3, 2, '#c8102e'); P(29, 49, '#ff5a6a');                              // 10/24-Schwingen
      L(25, 48, 27, 49, YE); L(25, 50, 27, 50, '#b89020'); L(31, 49, 34, 48, YE); L(31, 50, 33, 50, '#b89020'); P(24, 48, '#fff27a'); P(34, 47, '#fff27a');
      for (i = 0; i < 5; i++) L(39 + i, 63, 35 + i, 47, i === 0 ? NVH : NV);          // Arm zum Griff
      L(36, 56, 42, 54, YE); L(36, 58, 42, 56, YE); L(37, 60, 43, 58, YE);           // Ärmelstreifen
    } else if (knight) {
      R(8, 44, 32, 20, ST1); E(24, 50, 15, 9, ST1); E(20, 48, 6, 4, ST2); L(24, 44, 24, 63, ST2);
      L(9, 56, 39, 56, ST0); L(10, 60, 38, 60, ST0); L(10, 57, 38, 57, ST2);
      L(14, 50, 20, 58, CY); L(34, 50, 28, 58, CY); P(20, 58, WH); P(28, 58, WH);
      ravenDiamond(q, 24, 50, 4, CY);
      E(10, 46, 9, 6, ST1); E(38, 46, 9, 6, ST1); E(9, 45, 6, 3, ST2); E(37, 45, 6, 3, ST2);
      L(2, 49, 17, 49, ST0); L(31, 49, 46, 49, ST0); L(3, 51, 16, 51, ST2); L(32, 51, 45, 51, ST2);
      P(6, 46, ST3); P(14, 46, ST3); P(34, 46, ST3); P(42, 46, ST3);
      R(3, 52, 5, 12, ST1); R(40, 52, 5, 12, ST1); R(3, 52, 1, 12, ST0);
      for (i = 0; i < 5; i++) L(39 + i, 63, 35 + i, 47, i === 0 ? ST2 : ST1);
      L(36, 55, 42, 53, ST0); L(36, 56, 42, 54, YE);
    } else if (tat) {
      E(24, 46, 16, 6, INK[0]); E(10, 50, 8, 7, INK[0]); E(38, 50, 8, 7, INK[0]);
      R(5, 48, 38, 16, INK[0]); R(2, 52, 6, 12, INK[0]); R(40, 52, 6, 12, INK[0]);
      E(17, 54, 7, 4.5, INK[1]); E(31, 54, 7, 4.5, INK[1]); L(11, 51, 19, 50, INK[2]); L(29, 50, 36, 51, INK[2]);
      R(23, 50, 2, 13, '#0c0a12');
      for (y = 60; y < 64; y += 2) { R(19, y, 3, 1, INK[1]); R(26, y, 3, 1, INK[1]); }
      // Neon-Linien (Schaltkreis + Federn, die vom Rücken-Raben über die Schultern greifen)
      L(9, 46, 15, 51, CY); L(15, 51, 15, 57, CY); P(15, 58, WH); L(15, 54, 20, 54, CY); P(21, 54, WH);
      L(39, 46, 33, 51, MG); L(33, 51, 33, 57, MG); P(33, 58, WH); L(33, 54, 28, 54, MG); P(27, 54, WH);
      for (i = 0; i < 4; i++) { L(3 + i * 3, 46 - i, 6 + i * 3, 49 - i, '#b45aff'); L(45 - i * 3, 46 - i, 42 - i * 3, 49 - i, '#b45aff'); }
      L(18, 41, 24, 45, YE); L(24, 45, 30, 41, YE); for (x = 19; x < 30; x += 2) P(x, 41 + Math.abs(24 - x) * 4 / 6 | 0, '#fff27a');   // Neon-Kette
      for (i = 0; i < 5; i++) L(39 + i, 63, 35 + i, 47, i === 0 ? INK[2] : INK[0]);
      P(37, 55, CY); P(38, 58, CY); P(39, 61, MG);
    } else {
      R(5, 44, 38, 20, LEA);
    }
    // --- Hals + Kragen
    if (knight) {
      R(17, 33, 15, 9, ST1); R(18, 34, 13, 2, ST2);
      for (i = 0; i < 11; i++) { R(13 + Math.floor(i / 3), 31 + i, 5, 1, ST1); R(30 - Math.floor(i / 4), 31 + i, 6, 1, ST1); }
      L(13, 31, 16, 41, YE); L(35, 31, 33, 41, YE); L(17, 32, 19, 41, ST2); L(29, 32, 28, 41, ST0);
      R(15, 42, 18, 1, YE); P(16, 36, CY); P(32, 36, CY);
    } else {
      R(21, 32, 7, 8, tat ? INK[0] : SK_S); R(22, 32, 5, 5, tat ? INK[1] : SK);
      if (tat) { L(22, 33, 22, 39, CY); P(26, 35, MG); P(26, 37, MG); }
      if (pilot) {
        L(18, 34, 23, 41, '#ffffff'); L(30, 34, 25, 41, '#ffffff'); L(19, 35, 23, 40, '#c8d0e0'); L(29, 35, 25, 40, '#c8d0e0');
      } else if (!tat) {
        for (i = 0; i < 11; i++) { R(13 + Math.floor(i / 3), 30 + i, 6, 1, YE); R(29 - Math.floor(i / 4), 30 + i, 7, 1, YE); }
        L(13, 30, 16, 41, '#fff27a'); L(35, 30, 33, 41, '#fff27a'); L(18, 31, 20, 41, '#b89800'); L(29, 31, 28, 41, '#b89800');
      }
    }
    // --- Kopf
    if (knight) {
      E(24.5, 21, 10, 12, ST1); E(20, 17, 5, 6, ST2); E(19, 15, 2, 3, ST3);
      R(15, 22, 20, 10, ST1); R(15, 22, 3, 10, ST0); E(25, 31, 9, 3, ST1);
      R(16, 22, 19, 3, '#05050a'); R(19, 23, 4, 1, CY); R(27, 23, 4, 1, CY); P(20, 23, WH); P(28, 23, WH);
      L(16, 25, 34, 25, ST2);
      for (x = 21; x < 33; x += 2) { P(x, 28, '#0a0a12'); P(x + 1, 30, '#0a0a12'); }
      L(24, 26, 24, 33, ST2); P(17, 27, ST3); P(33, 27, ST3);
      R(23, 5, 3, 10, MG); L(24, 5, 24, 14, '#ffb0f4'); R(22, 9, 1, 6, '#a01a8a'); P(24, 4, WH);
      E(24.5, 10, 3, 1, ST0);
    } else {
      E(24.5, 23.5, 8, 10, SK); E(19.5, 24.5, 3, 7.5, SK_S); E(27.5, 21.5, 2.5, 2.5, SK_H);
      R(15, 22, 2, 5, SK_S); P(16, 23, '#7a4a32');
      for (y = 27; y <= 34; y++) for (x = 16; x <= 33; x++) {
        var ddx = (x + 0.5 - 24.5) / 8, ddy = (y + 0.5 - 23.5) / 10;
        if (ddx * ddx + ddy * ddy > 1) continue;
        if (y < 29 && x > 20 && x < 30) continue;
        P(x, y, (x + y) & 1 ? '#7a5644' : (x < 21 ? '#8a5e46' : '#b08060'));
      }
      R(22, 29, 6, 1, '#5e4234'); R(22, 31, 5, 1, '#4a2a22');
      L(18, 20, 22, 21, HAIR); L(25, 21, 30, 20, HAIR);
      R(19, 22, 3, 2, '#0c0c12'); R(26, 22, 4, 2, '#0c0c12');
      P(20, 23, '#d8d8e4'); P(26, 23, '#d8d8e4'); P(28, 23, CY); P(29, 23, '#d8d8e4');
      P(25, 24, SK_S); P(25, 25, SK_S); P(25, 26, SK_S); P(26, 27, SK_S); P(27, 26, SK_H);
      if (tat) { L(16, 30, 18, 34, INK[0]); L(32, 31, 30, 34, INK[0]); P(29, 26, CY); P(30, 27, MG); }   // Tinte bis zum Kiefer, Neon-Punkte
      if (pilot) {
        R(17, 21, 6, 4, '#0a0a14'); R(25, 21, 6, 4, '#0a0a14'); R(18, 25, 4, 1, '#0a0a14'); R(26, 25, 4, 1, '#0a0a14');
        R(17, 20, 6, 1, YE); R(25, 20, 6, 1, YE); R(23, 21, 2, 1, YE); L(16, 21, 14, 22, YE);
        P(18, 22, '#5a7aff'); P(19, 22, '#9ab0ff'); P(19, 23, '#5a7aff'); P(26, 22, '#ff7ae8'); P(27, 22, '#ffb0f0'); P(27, 23, '#ff7ae8');
        R(15, 15, 2, 9, HAIR);                                                       // Koteletten
        E(24.5, 11.5, 11, 5, '#e8eef8'); E(23, 10.5, 8, 3, '#ffffff'); L(14, 13, 35, 13, '#a8b0c4');
        R(14, 13, 21, 4, '#141a34'); R(14, 16, 21, 1, YE); R(14, 13, 21, 1, '#2a3460');
        R(22, 12, 5, 4, YE); P(24, 13, '#c8102e'); L(19, 13, 21, 14, YE); L(27, 14, 29, 13, YE); P(24, 12, '#fff27a');
        E(25, 18.5, 11, 2.4, '#0a0a12'); L(17, 18, 31, 18, '#3a3a52'); P(30, 18, '#8a8aa8');
      }
      if (!pilot) {
        E(24.5, 15, 9.5, 6, HAIR); R(15, 13, 3, 10, HAIR);
        var spikes = [[15, 9], [18, 7], [21, 6], [24, 6], [27, 6], [30, 7], [33, 10]];
        for (i = 0; i < spikes.length; i++) R(spikes[i][0], spikes[i][1], 2, 3, HAIR);
        R(16, 17, 17, 2, HAIR);
        P(18, 19, HAIR); P(22, 19, HAIR); P(23, 19, HAIR); P(28, 19, HAIR); P(31, 19, HAIR); P(32, 19, HAIR);
        L(18, 11, 23, 9, HAIR_H); L(24, 10, 29, 10, HAIR_H); L(20, 14, 27, 13, HAIR_H); L(29, 12, 31, 14, HAIR_H);
      }
    }
    rimLight(f, 24, MG, CY, 6);
    g.drawImage(f, 0, 0);
    // Katana-Griff + Hand vorn
    p.R(31, 36, 5, 3, YE); p.R(31, 36, 5, 1, '#fff27a'); p.P(33, 37, '#8a7200');
    for (i = 0; i < 9; i++) { var hx = 34 + Math.round(i * 0.5), hy = 39 + i; p.P(hx, hy, i % 2 ? '#2a1a30' : MG); p.P(hx + 1, hy, '#2a1a30'); }
    if (knight) { p.R(34, 44, 7, 5, ST1); p.R(34, 44, 7, 1, ST3); p.R(35, 46, 5, 1, ST0); p.P(40, 45, CY); }
    else if (tat) { p.R(34, 44, 7, 5, INK[1]); p.R(35, 44, 5, 1, INK[2]); p.P(35, 46, CY); p.P(37, 46, CY); p.P(39, 46, MG); }
    else if (pilot) { p.R(34, 44, 7, 5, '#f4f4f8'); p.R(35, 46, 5, 1, '#c8ccd8'); p.P(35, 48, YE); p.P(38, 48, YE); }
    outline(c);
    return c;
  }
  /* ---------- Skin-Rückansichten (48x64) ---------- */
  var BACKS = { pilot: mk(48, 64), knight: mk(48, 64), tattoo: mk(48, 64) };
  function backHairAndEars(p) {
    var R = p.R, P = p.P, L = p.L, E = p.E, i;
    R(14, 19, 2, 5, SK_S); R(32, 19, 2, 5, SK_S); P(14, 20, SK); P(33, 20, SK);
    E(24, 18, 9.5, 11, HAIR); R(16, 22, 16, 8, HAIR);
    var sp = [[16, 9], [19, 7], [22, 6], [25, 6], [28, 7], [31, 9]];
    for (i = 0; i < sp.length; i++) R(sp[i][0], sp[i][1], 2, 3, HAIR);
    L(19, 11, 24, 9, HAIR_H); L(25, 10, 29, 12, HAIR_H); L(20, 15, 27, 14, HAIR_H); L(21, 20, 26, 19, HAIR_H);
    for (i = 17; i < 31; i += 2) P(i, 28, '#2a2030');
  }
  function buildBackSkin(id) {
    var c = BACKS[id], g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, i, x, y;
    g.clearRect(0, 0, 48, 64);
    if (id === 'pilot') {
      var NV = '#18224a', NVH = '#2c3e78';
      R(4, 40, 40, 24, NV); E(10, 42, 8, 6, NV); E(38, 42, 8, 6, NV); R(2, 44, 5, 20, NV); R(41, 44, 5, 20, NV);
      R(23, 38, 2, 26, '#0e1430'); L(12, 42, 10, 63, NVH); L(36, 42, 38, 63, NVH);
      R(4, 38, 11, 3, '#0a0e1e'); R(33, 38, 11, 3, '#0a0e1e');
      for (i = 0; i < 4; i++) { R(6 + i * 2, 38, 1, 3, YE); R(35 + i * 2, 38, 1, 3, YE); }
      for (i = 0; i < 3; i++) { R(2, 56 + i * 2, 5, 1, YE); R(41, 56 + i * 2, 5, 1, YE); }  // Ärmelstreifen
      R(20, 28, 8, 4, SK_S);
      R(15, 31, 18, 6, '#e8eef8'); R(15, 31, 18, 1, '#ffffff'); R(16, 36, 16, 1, '#a8b0c4');
      R(14, 19, 2, 5, SK_S); R(32, 19, 2, 5, SK_S); P(14, 20, SK); P(33, 20, SK);
      E(24, 22, 9, 7, HAIR); R(16, 22, 16, 8, HAIR); for (i = 17; i < 31; i += 2) P(i, 28, '#2a2030');
      E(24, 13, 11.5, 5.5, '#e8eef8'); E(22, 11, 7, 3, '#ffffff'); R(13, 15, 22, 4, '#141a34'); R(13, 18, 22, 1, YE); R(13, 15, 22, 1, '#2a3460');
      // goldene Schwingen mit 10/24-Abzeichen
      var cx = 24, cy = 49;
      for (var side = -1; side <= 1; side += 2) for (var fr = 0; fr < 4; fr++) {
        var len = 15 - fr * 3, y0 = cy - 3 + fr * 2;
        for (i = 0; i < len; i++) { var xx = cx + side * (10 + i), yy = y0 - Math.round(Math.sin(i / len * 2.2) * 3); P(xx, yy, fr === 0 ? '#fff27a' : (fr & 1 ? YE : '#b89020')); }
      }
      E(cx, cy, 12, 12, '#08080c'); E(cx, cy, 11, 11, '#b89020');
      g.imageSmoothingEnabled = false; g.drawImage(logoPx || fallbackBadge(LOGO_SZ), cx - 10, cy - 10);
      drawText(g, '10/24 AIR', 24 - (textW('10/24 AIR') >> 1), 58, YE);
    } else if (id === 'knight') {
      var ST1 = '#3a4262', ST2 = '#6a7698', ST0 = '#20263a';
      E(10, 42, 9, 6, ST1); E(38, 42, 9, 6, ST1); E(10, 41, 6, 3, ST2); E(38, 41, 6, 3, ST2);
      R(3, 44, 42, 20, '#2c0a3e'); E(24, 43, 20, 5, '#2c0a3e');
      for (x = 6; x < 44; x += 5) L(x, 46, x + ((x * 7) % 3) - 1, 63, '#3e1256');
      L(3, 44, 1, 63, MG); L(44, 44, 46, 63, MG); R(3, 62, 42, 1, MG);
      for (x = 4; x < 44; x += 3) P(x, 63, '#ff9af0');
      ravenDiamond(p, 24, 52, 9, CY);
      R(18, 30, 12, 10, ST1); R(19, 31, 10, 2, ST2); R(15, 38, 18, 2, YE);
      E(24, 19, 10, 12, ST1); E(21, 15, 5, 6, ST2); E(20, 13, 2, 3, '#a8b4d8');
      L(14, 26, 34, 26, ST0); L(15, 29, 33, 29, ST0);
      R(23, 4, 3, 12, MG); L(24, 4, 24, 15, '#ffb0f4'); P(24, 3, WH);
      P(16, 22, CY); P(32, 22, CY);
    } else { // tattoo
      E(24, 40, 15, 6, INK[0]); E(10, 44, 9, 7, INK[0]); E(38, 44, 9, 7, INK[0]);
      R(5, 42, 38, 22, INK[0]); R(0, 46, 7, 14, INK[0]); R(41, 46, 7, 14, INK[0]);
      E(10, 42, 5, 3, INK[1]); E(38, 42, 5, 3, INK[1]); R(23, 44, 2, 18, '#0c0a12');
      L(12, 50, 18, 54, INK[1]); L(36, 50, 30, 54, INK[1]);
      R(5, 61, 38, 3, '#1a1a20'); R(5, 61, 38, 1, YE);
      R(18, 28, 12, 13, INK[0]); R(20, 28, 8, 11, INK[1]);
      backHairAndEars(p);
      // Der 10/24-Rabe: Flügel über die Schulterblätter, Karten 10-2-4 darunter
      var t = mk(48, 64), tp = painter(gx(t)), tg = t.getContext('2d'), RC = '#ff2650';
      for (var s2 = -1; s2 <= 1; s2 += 2) for (var k = 0; k < 6; k++) {
        var ax = 24 + s2 * 4, ay = 44 + k, ex = 24 + s2 * (21 - k * 2), ey = 39 + k * 3;
        tp.L(ax, ay, ex, ey, k === 0 ? CY : (k & 1 ? '#b45aff' : MG)); tp.P(ex, ey, WH);
      }
      tp.E(24, 47, 4, 6, '#05040a'); tp.O(24, 47, 4.5, 6.5, CY);
      tp.E(25, 41, 2.6, 2.6, '#05040a'); tp.O(25, 41, 3, 3, CY); tp.P(26, 40, RC); tp.L(27, 42, 30, 43, YE); tp.P(29, 42, YE);
      tp.L(22, 53, 20, 56, CY); tp.L(26, 53, 28, 56, CY);
      var cards = [['10', -9, 0], ['2', 0, -2], ['4', 9, 0]];
      for (i = 0; i < 3; i++) {
        var kx = 24 + cards[i][1] - 3, ky = 55 + cards[i][2];
        tp.R(kx, ky, 7, 8, '#f0f0f4'); tp.R(kx, ky, 7, 1, '#ffffff'); tp.R(kx + 6, ky, 1, 8, '#b8b8c8');
        drawText(tg, cards[i][0], kx + (cards[i][0].length > 1 ? 0 : 2), ky + 2, RC);
      }
      g.save(); g.globalAlpha = 0.22; g.drawImage(t, -1, 0); g.drawImage(t, 1, 0); g.drawImage(t, 0, -1); g.drawImage(t, 0, 1); g.restore();
      g.drawImage(t, 0, 0);
      P(9, 47, CY); P(39, 47, MG); L(3, 50, 3, 58, CY); L(44, 50, 44, 58, MG);
    }
    outline(c);
    return c;
  }

  /* ---------- Registrierung Runde 9 (überschreibt die 2-Frame-Versionen) ---------- */
  safe(function () { reg('apu', [0, 1, 2, 3].map(function (f) { return apuRig(f, 'default'); })); });
  ['pilot', 'knight', 'tattoo'].forEach(function (id) {
    safe(function () { reg('apu_' + id, [0, 1, 2, 3].map(function (f) { return apuRig(f, id); })); });
  });
  ['drone', 'tdrone', 'junkie', 'cyborg', 'bag', 'mech', 'brute', 'koloss', 'hmech', 'dog', 'bomb', 'snake', 'snakeS', 'spider', 'ghost', 'android', 'turret',
    'k_drunk', 'k_mic', 'k_shot', 'k_groupie', 'k_stool', 'k_bouncer', 'd_zombie', 'd_ball', 'd_influ', 'd_fog', 'd_roller', 'd_bouncer',
    'c_chip', 'c_dealer', 'c_slot', 'c_dice', 'c_shark', 'c_vault'].forEach(function (n) { safe(function () { mob4(n); }); });
  ['bjorn0', 'bjorn1', 'bjorn2', 'bjorn3', 'bjorn4', 'bjorn4r', 'rb0', 'rb1', 'rb2', 'rb3',
    'kb0', 'kb1', 'kb2', 'kb3', 'kb4', 'db0', 'db1', 'db2', 'db3', 'db4', 'cb0', 'cb1', 'cb2', 'cb3', 'cb4'].forEach(function (n) { safe(function () { boss4(n); }); });
  safe(function () { // Urek: Frames 0/1 bleiben das alte Paar (Spiel-Code "% 2"), 2/3 gestaucht
    var fr = baseFrames('urek'); if (!fr) return;
    var a = shadeSpr(copyC(fr[0]), { ra: 0.38 }), b = shadeSpr(copyC(fr[1]), { ra: 0.38 });
    reg('urek', [a, b, squashSpr(a, 12), squashSpr(b, 12)]);
  });
  ['gem1', 'gem2', 'gem3', 'heal', 'magnet', 'core', 'chest'].forEach(function (n) { safe(function () { pick4(n); }); });

  var SKINS = [{ id: 'default', name: 'Standard' }, { id: 'pilot', name: 'Kapit\u00e4n Apu' }, { id: 'knight', name: 'Neon-Ritter' }, { id: 'tattoo', name: 'Tinte & Neon' }];
  var PORTRAITS = {};
  function skinId(id) { return (id === 'pilot' || id === 'knight' || id === 'tattoo') ? id : 'default'; }
  SPR.skins = SKINS.map(function (s) { return { id: s.id, name: s.name }; });
  SPR.apuSprite = function (id) { id = skinId(id); return id === 'default' || !CACHE['apu_' + id] ? 'apu' : 'apu_' + id; };
  SPR.portraitSkin = function (id) {
    id = skinId(id);
    if (id === 'default') return SPR.portrait;
    if (!PORTRAITS[id]) PORTRAITS[id] = safe(function () { return portraitSkin(id); }, null) || SPR.portrait;
    return PORTRAITS[id];
  };
  SPR.backSkin = function (id) {
    id = skinId(id);
    if (id === 'default') return SPR.back;
    if (!BACKS[id].built) { BACKS[id].built = !!safe(function () { return buildBackSkin(id); }, null); if (!BACKS[id].built) return SPR.back; }
    return BACKS[id];
  };
  function rebuildSkinBacks() { ['pilot', 'knight', 'tattoo'].forEach(function (id) { if (BACKS[id].built) safe(function () { return buildBackSkin(id); }); }); }

  /* ---------- BjörN HD: Gepäck-Titan / BjörN.EXE / Turbo-BjörN / Mega-BjörN ----------
   * 28x30 (Mega 34x34), 4 Frames: 0 Schritt, 1 Atmen (gestaucht), 2 Gegenschritt, 3 Atmen.
   * Pelzkragen, 3-Ton-Panzer, genietete Helme, Zopfbart mit Goldperlen, Kern pulsiert. */
  var BJX = [
    { fur: ['#4a3626', '#6e5236', '#9a7a52'], metal: ['#3e4352', '#6a7286', '#a8b2c8'] },
    { fur: ['#2a1430', '#46224e', '#6a3a74'], metal: ['#241a30', '#463656', '#7a6894'] },
    { fur: ['#1c2a1e', '#2e4430', '#4a6a4a'], metal: ['#1e2822', '#3a4a40', '#6a806e'] },
    { fur: ['#5a5a66', '#8a8a98', '#c8c8d4'], metal: ['#2c2c36', '#50505e', '#8a8a9c'] }
  ];
  function lerpHex(a, b, t) { var A = hexRGB(a), B = hexRGB(b); return rgbS([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); }
  function bjornHD(v, f) {
    var C = BJ[v], X = BJX[v], big = v === 3, W = big ? 34 : 28, H = big ? 34 : 30;
    var c = mk(W, H), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, k, y, x;
    var cx = (W >> 1) - 1, b = f & 1, step = f === 0 ? 1 : (f === 2 ? -1 : 0), gl = [0.25, 0.6, 1, 0.6][f];
    var hw = v === 2 ? 5 : (big ? 7 : 6), bh = [8, 7, 6, 10][v];
    var helmY = (big ? 6 : 5) + b, top = helmY + 8, legY = H - 8, bot = legY + 1;
    var M = X.metal, F = X.fur;
    var coreC = lerpHex(C.core, C.coreHi, gl * 0.7);
    // --- hinter dem Körper: Umhang (Mega) / Triebwerke (Turbo) / Koffer-Schild (Titan)
    if (big) {
      for (y = top; y <= H - 2; y++) {
        var dy = y - top, lx = cx - bh - 1 - Math.round(dy * 0.35) - ((((y + f) >> 2) & 1) ? 1 : 0);
        R(lx, y, cx - lx, 1, '#3a0610'); P(lx, y, '#7a1020'); if (dy > 2 && (y & 1)) P(lx + 1, y, '#5a0a18');
      }
      for (x = cx - bh - 6; x < cx; x += 2) P(x, H - 2, C.hi);
    }
    if (v === 2) {
      var tx = cx - bh - 4;
      R(tx, top, 4, 9, M[0]); R(tx + 1, top, 2, 9, M[1]); P(tx + 1, top, M[2]); R(tx, top + 3, 4, 1, C.hi);
      R(tx - 1, top + 1, 1, 2, '#2a2a30'); R(tx - 1, top + 6, 1, 2, '#2a2a30');
      var fl = [3, 5, 4, 6][f];
      for (k = 0; k < fl; k++) {
        var fc = k < 1 ? '#ffffff' : (k < 3 ? '#f5d000' : (k < 5 ? '#ff7a1a' : '#a02a10'));
        P(tx - 2 - k, top + 1 + ((k + f) & 1), fc); P(tx - 2 - k, top + 6 + ((k + f + 1) & 1), k < 1 ? '#ffffff' : (k < 3 ? CY : MG));
        if (k < 2) { P(tx - 2 - k, top + 2, fc); P(tx - 2 - k, top + 7, k < 1 ? '#ffffff' : CY); }
      }
    }
    // --- Beine (hinteres dunkler, Knieplatte, Stiefel)
    var l0 = step === 1 ? -1 : (step === -1 ? 1 : 0), lw = v === 2 ? 4 : 5;
    function leg(lx, off, near) {
      var base = near ? C.dark : lerpHex(C.dark, '#000000', 0.35);
      R(lx, legY + off, lw, H - 3 - legY - off, base);
      R(lx + (near ? lw - 1 : 0), legY + off, 1, H - 3 - legY - off, near ? C.arm : base);
      R(lx, legY + 2 + off, lw, 2, near ? M[1] : M[0]); P(lx + 1, legY + 2 + off, near ? M[2] : M[1]);   // Knie
      R(lx - (near ? 0 : 1), H - 3, lw + 1, 2, '#16161c'); R(lx - (near ? 0 : 1), H - 3, lw + 1, 1, near ? M[1] : '#26262e');
      if (near) P(lx + lw, H - 2, '#16161c');
    }
    leg(cx - lw - 1 + (step === -1 ? 1 : 0) - (step === 1 ? 1 : 0), l0, false);
    // --- hinterer Arm
    var sy = top - 1;
    R(cx - bh - 3, sy + 3, 3, 7, lerpHex(C.dark, '#000000', 0.3));
    R(cx - bh - 4, sy + 9 + (step === 1 ? 1 : 0), 5, 4, M[0]); P(cx - bh - 3, sy + 9 + (step === 1 ? 1 : 0), M[1]);
    if (v === 0) { // Koffer-Schild am hinteren Arm
      var kx = cx - bh - 8, ky = sy + 5;
      R(kx, ky, 7, 9, '#2a3550'); R(kx, ky, 7, 1, '#4a5a86'); R(kx, ky + 8, 7, 1, '#141a2a'); R(kx, ky, 1, 9, '#3a4870');
      R(kx + 2, ky - 1, 3, 1, '#7a8098'); R(kx, ky + 4, 7, 1, YE); P(kx + 3, ky + 4, '#8a7200');
      P(kx + 5, ky + 2, MG); P(kx + 2, ky + 6, CY); P(kx + 1, ky + 2, '#e8e8f0'); P(kx + 1, ky + 3, '#e8e8f0');
    }
    // --- Rumpf: 3-Ton-Rampe
    R(cx - bh, top + 1, bh * 2, bot - top - 1, C.arm); R(cx - bh + 1, top, bh * 2 - 2, 1, C.arm);
    R(cx - bh + 1, top + 1, bh * 2 - 2, 2, C.hi);
    R(cx - bh, bot - 4, bh * 2, 3, C.dark); R(cx - bh, top + 1, 2, bot - top - 1, C.dark);
    R(cx + bh - 1, top + 2, 1, bot - top - 5, lerpHex(C.arm, C.hi, 0.5));
    // Brustplatte mit Nieten
    R(cx - bh + 3, top + 3, bh * 2 - 6, 5, lerpHex(C.arm, C.hi, 0.35)); R(cx - bh + 3, top + 3, bh * 2 - 6, 1, C.hi);
    P(cx - bh + 3, top + 7, M[2]); P(cx + bh - 4, top + 7, M[2]); P(cx - bh + 3, top + 3, M[2]); P(cx + bh - 4, top + 3, M[2]);
    if (v === 0) { // Gepäckgurte + Banderolen
      R(cx - bh, top + 9, bh * 2, 1, YE); P(cx - bh + 2, top + 9, '#8a7200'); P(cx + bh - 3, top + 9, '#8a7200');
      R(cx + 3, top + 4, 3, 2, '#e8e8f0'); P(cx + 4, top + 4, '#c01830');                             // Gepäckanhänger
      L(cx - bh + 1, top + 1, cx + bh - 2, top + 8, '#7a3010');
    } else if (v === 1) { // Datenkabel
      for (k = 0; k < 3; k++) L(cx - bh + 1, top + 2 + k * 3, cx - bh - 2 - k, top + 8 + k * 3, k & 1 ? CY : MG);
    } else if (v === 2) { // Rennstreifen
      R(cx - 1, top, 2, bot - top - 2, '#d6ff3a'); R(cx, top, 1, bot - top - 2, '#ffffff');
    } else { // Mega: Brustrippen
      for (k = 0; k < 3; k++) R(cx - bh + 2, top + 9 + k * 2, bh * 2 - 4, 1, C.dark);
    }
    // Gürtel + Schnalle
    R(cx - bh, bot - 3, bh * 2, 2, '#1e1e26'); R(cx - bh, bot - 3, bh * 2, 1, '#34343e');
    R(cx - 1, bot - 4, 4, 4, '#c89a2a'); R(cx, bot - 3, 2, 2, '#1e1e26'); P(cx - 1, bot - 4, '#fff0a0');
    // --- vorderes Bein
    leg(cx + 1 + (step === 1 ? 1 : 0) - (step === -1 ? 1 : 0), -l0, true);
    // --- Pelzkragen über den Schultern
    var fx0 = cx - bh - 3, fx1 = cx + bh + 2;
    R(fx0, top - 1, fx1 - fx0, 3, F[1]); R(fx0 + 1, top - 2, fx1 - fx0 - 2, 1, F[1]);
    for (x = fx0; x < fx1; x++) {
      var sh = ((x * 7 + 3) % 3);
      P(x, top + 2, sh ? F[0] : F[1]); if (sh === 2) P(x, top + 3, F[0]);
      if (((x + f) % 3) === 0) P(x, top - 1, F[2]);
    }
    P(fx0, top - 1, F[0]); P(fx1 - 1, top, F[2]);
    // --- Bart (Zöpfe mit Goldperlen)
    var bdY = helmY + 6, bdL = cx - (big ? 4 : 3), bdR = cx + hw + 1;
    R(bdL, bdY, bdR - bdL, 4, C.beard); R(bdL + 1, bdY + 4, bdR - bdL - 2, 1, C.beard);
    R(bdL, bdY + 2, 1, 2, C.beardD); for (x = bdL + 1; x < bdR; x += 3) { P(x, bdY + 2, C.beardD); P(x + 1, bdY + 3, C.beardD); }
    R(bdL + 1, bdY + 4, bdR - bdL - 2, 1, C.beardD);
    var sway = (f === 1 || f === 2) ? 1 : 0;
    R(bdL - sway, bdY + 4, 2, 4, C.beard); R(bdR - 2 - sway, bdY + 4, 2, 4 + (big ? 1 : 0), C.beard);
    R(bdL - sway, bdY + 6, 2, 1, '#f5c21a'); R(bdR - 2 - sway, bdY + 6, 2, 1, '#f5c21a');
    P(bdL - sway, bdY + 7, C.beardD); P(bdR - 1 - sway, bdY + 7 + (big ? 1 : 0), C.beardD);
    R(bdR - 4, bdY + 1, 3, 1, '#1a0f0a'); if (f === 2) P(bdR - 4, bdY + 2, '#1a0f0a');            // Mund (brüllt im Gegenschritt)
    // Kern (Reaktor) mit Ring
    var coreY = top + 4, coreX = cx;
    E(coreX + 1, coreY + 1, 2.8, 2.8, '#0a0a10'); p.O(coreX + 1, coreY + 1, 3.2, 3.2, M[1]);
    R(coreX, coreY, 2, 2, coreC); P(coreX - 1, coreY, C.core); P(coreX + 2, coreY + 1, C.core); P(coreX, coreY - 1, C.core); P(coreX + 1, coreY + 2, C.core);
    if (gl > 0.9) { P(coreX, coreY, '#ffffff'); P(coreX - 2, coreY, C.core); P(coreX + 3, coreY + 1, C.core); }
    // --- Helm: Kuppel 3-Ton, Nietenband, Nasenschutz, Visier
    R(cx - hw, helmY + 1, hw * 2 + 1, 5, C.helm); R(cx - hw + 1, helmY, hw * 2 - 1, 1, C.helm); R(cx - hw + 2, helmY - 1, hw * 2 - 3, 1, C.helm);
    R(cx - hw + 2, helmY - 1, hw - 1, 1, C.helmHi); R(cx - hw + 1, helmY, hw, 1, C.helmHi); P(cx - hw + 3, helmY - 1, '#ffffff');
    R(cx - hw, helmY + 4, 2, 3, lerpHex(C.helm, '#000000', 0.35));
    R(cx - hw, helmY + 2, hw * 2 + 1, 1, lerpHex(C.helm, '#000000', 0.3));
    for (x = cx - hw + 1; x < cx + hw; x += 2) P(x, helmY + 2, C.helmHi);
    R(cx - 1, helmY - 1, 1, 3, C.helmHi);                                                             // Kamm
    R(cx - 1, helmY + 3, hw + 3, 2, '#0a0a12');
    R(cx, helmY + 3, hw + 2, 1, C.visor); P(cx + hw + 1, helmY + 4, C.visor);
    P(cx + [1, 3, 5, 3][f] + (big ? 1 : 0), helmY + 3, '#ffffff');                                     // Visier-Scan
    R(cx + hw - 1, helmY + 2, 1, 4, C.helmHi);                                                        // Nasenschutz
    // --- Hörner
    function hornHD(x0, y0, dir, len, rise) {
      for (var q = 0; q < len; q++) {
        var hx = x0 + dir * q, hy = y0 - Math.round(rise * (q / len) * (q / len) * 1.6 + q * 0.4);
        P(hx, hy, q >= len - 1 ? '#ffffff' : (q > len * 0.6 ? '#fff6e0' : BONE)); P(hx, hy + 1, BONE_D);
        if (q === 0) { P(hx, hy - 1, M[2]); P(hx, hy + 2, M[1]); }
      }
    }
    if (v === 2) {
      for (k = 0; k < 7; k++) { P(cx - hw - k, helmY + 1 - (k >> 1), k > 4 ? '#ffffff' : BONE); P(cx - hw - k, helmY + 2 - (k >> 1), BONE_D); }
      for (k = 0; k < 5; k++) { P(cx + hw - 1 - k, helmY - 1 - k, BONE); P(cx + hw - k, helmY - 1 - k, BONE_D); }
      P(cx + hw - 5, helmY - 6, '#ffffff');
    } else {
      hornHD(cx - hw - 1, helmY + 2, -1, big ? 6 : 5, big ? 5 : 4);
      hornHD(cx + hw + 1, helmY + 2, 1, big ? 6 : 5, big ? 5 : 4);
      if (big) for (k = 0; k < 4; k++) {
        P(cx - 3 - (k >> 1), helmY - 2 - k, BONE); P(cx - 2 - (k >> 1), helmY - 2 - k, BONE_D);
        P(cx + 2 + (k >> 1), helmY - 2 - k, BONE); P(cx + 3 + (k >> 1), helmY - 2 - k, BONE_D);
        if (k === 3) { P(cx - 4, helmY - 6, '#ffffff'); P(cx + 3, helmY - 6, '#ffffff'); }
      }
    }
    if (v === 1) { P(cx - hw - 5, helmY - 3, C.hi); P(cx + hw + 5, helmY - 3, C.hi); }
    // --- Schulterpanzer + vorderer Arm mit Panzerhandschuh
    var swing = step === 1 ? -1 : (step === -1 ? 1 : 0);
    E(cx + bh, sy + 1.5, 3, 2.5, C.hi); R(cx + bh - 2, sy + 3, 5, 1, C.dark); P(cx + bh, sy, '#ffffff');
    E(cx - bh - 1, sy + 1.5, 3, 2.5, lerpHex(C.hi, C.dark, 0.4));
    R(cx + bh, sy + 4, 3, 5 + swing, C.arm); R(cx + bh, sy + 4, 1, 5 + swing, C.dark);
    var gy = sy + 9 + swing;
    R(cx + bh - 1, gy, 5, 4, M[1]); R(cx + bh - 1, gy, 5, 1, M[2]); R(cx + bh - 1, gy + 3, 5, 1, M[0]);
    P(cx + bh + 4, gy + 1, M[2]); P(cx + bh + 4, gy + 2, M[2]);                                        // Knöchel
    if (big) { // Schulterkanonen
      R(cx - bh - 4, sy - 5, 7, 4, '#4a4a58'); R(cx - bh - 4, sy - 5, 7, 1, '#8a8a9a');
      R(cx + bh - 3, sy - 5, 7, 4, '#4a4a58'); R(cx + bh - 3, sy - 5, 7, 1, '#8a8a9a');
      R(cx + bh + 4, sy - 4, 3, 2, '#2a2a34'); P(cx + bh + 6, sy - 4, gl > 0.9 ? '#ffffff' : C.core); P(cx + bh + 6, sy - 3, C.core);
      R(cx - bh + 3, sy - 4, 2, 2, '#2a2a34'); P(cx - bh + 3, sy - 4, C.core);
      P(cx - bh - 2, sy - 3, C.visor); P(cx + bh - 1, sy - 3, C.visor);
    }
    outline(c);
    // BjörN.EXE: Glitch-Nachbearbeitung (Zeilen-Versatz + Scanstreifen), pro Frame anders
    if (v === 1) {
      var d = g.getImageData(0, 0, W, H), s = d.data, src = new Uint8ClampedArray(s), r = rng(91 + f * 17);
      var rowsShift = [[6, 7, 13, 20], [3, 4, 11, 17], [9, 15, 16, 22], [5, 12, 19]][f];
      for (var ri = 0; ri < rowsShift.length; ri++) {
        var yy = rowsShift[ri], shf = (r() < 0.5 ? -1 : 1) * (1 + ((r() * 2) | 0));
        for (x = 0; x < W; x++) {
          var sx2 = x - shf, di = (yy * W + x) * 4;
          if (sx2 < 0 || sx2 >= W) { s[di + 3] = 0; continue; }
          var si = (yy * W + sx2) * 4;
          s[di] = src[si]; s[di + 1] = src[si + 1]; s[di + 2] = src[si + 2]; s[di + 3] = src[si + 3];
        }
      }
      g.putImageData(d, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(0,234,255,0.7)'; g.fillRect(0, [15, 9, 21, 12][f], W, 1);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, [5, 21, 8, 25][f], W, 1);
      g.globalCompositeOperation = 'source-over';
      for (var q2 = 0; q2 < 6; q2++) { g.fillStyle = q2 & 1 ? CY : MG; g.fillRect((r() * W) | 0, (r() * H) | 0, 1 + ((r() * 3) | 0), 1); }
    }
    shadeSpr(c, { ra: 0.3, la: 0.16, hi: 0.1, sh: 0.8, sh2: 0.92, rim: v === 2 ? '#d6ff3a' : CY });
    return glowSpr(c, gl * 0.9, 0.22);
  }

  /* ---------- häufige Gegner neu gezeichnet (4 echte Frames) ---------- */
  function droneF4(f) { // Sicherheitsdrohne 11x10: Rotoren drehen, Auge scannt, Schweben
    var c = mk(11, 10), p = painter(gx(c)), R = p.R, P = p.P, b = (f === 1 || f === 2) ? 1 : 0, ix = 4 + [0, 1, 2, 1][f];
    if (f & 1) { R(1, 1 + b, 3, 1, '#6a7286'); R(7, 1 + b, 3, 1, '#6a7286'); P(0, 1 + b, '#3a4050'); P(10, 1 + b, '#3a4050'); }
    else { R(0, 1 + b, 5, 1, '#9aa4b8'); R(6, 1 + b, 5, 1, '#9aa4b8'); P(0, 1 + b, '#e8eef8'); P(10, 1 + b, '#e8eef8'); }
    P(2, 1 + b, '#c8d0e0'); P(8, 1 + b, '#c8d0e0'); P(2, 2 + b, '#5a6070'); P(8, 2 + b, '#5a6070');
    R(2, 3 + b, 7, 4, '#252c3c'); R(1, 4 + b, 9, 2, '#2e3650'); R(3, 3 + b, 5, 1, '#4a5676'); P(4, 3 + b, '#7a88aa');
    R(4, 4 + b, 3, 2, '#0a0e18'); P(ix, 4 + b, CY); P(ix, 5 + b, '#0a8aa8'); if (ix !== 6) P(6, 4 + b, '#e8ffff');
    P(1, 5 + b, MG); P(9, 5 + b, MG);
    R(3, 7 + b, 5, 1, '#1c2230');
    var on = f === 0 || f === 2;
    P(3, 8 + b, on ? '#ff3355' : '#6a1020'); P(7, 8 + b, on ? '#ff3355' : '#6a1020');
    outline(c); return shadeSpr(c, { ra: 0.38 });
  }
  function junkieF4(f) { // Kerosin-Junkie 10x14: Kapuze, glühende Adern, schlurft
    var c = mk(10, 14), p = painter(gx(c)), R = p.R, P = p.P, b = f & 1, lean = (f === 0 || f === 2) ? 1 : 0;
    var hd = '#22302a', hdM = '#34483c', hdH = '#4e6a56', sk = '#86b070', skD = '#5a7e4a', gl = '#b6ff5a', vn = '#7dff3a', pa = '#2c2c28', paD = '#1a1a16';
    // Beine (schlurfend)
    if (f === 0) { R(3, 10, 2, 2, paD); P(2, 12, '#121210'); P(3, 12, '#121210'); R(6, 10, 2, 2, pa); R(7, 12, 2, 1, '#121210'); }
    else if (f === 2) { R(3, 10, 2, 2, pa); R(2, 12, 2, 1, '#121210'); R(6, 10, 2, 2, paD); P(7, 12, '#121210'); P(6, 12, '#121210'); }
    else { R(4, 10, 2, 2, paD); R(6, 10, 1, 2, pa); R(4, 12, 4, 1, '#121210'); }
    // Rumpf (gebeugt)
    R(2 + lean, 5 + b, 6, 5, hd); R(3 + lean, 5 + b, 4, 1, hdM); R(2 + lean, 5 + b, 1, 5, '#18221e');
    P(4 + lean, 7 + b, vn); P(5 + lean, 8 + b, vn); P(6 + lean, 6 + b, gl);                         // Adern/Leuchtschrift
    R(3 + lean, 9 + b, 4, 1, '#3a3a30');
    // Kanister am hinteren Arm
    R(0 + lean, 7 + b, 2, 3, '#a02a10'); P(0 + lean, 7 + b, '#ff6a3a'); P(1 + lean, 6 + b, '#5a5a50');
    // Kopf mit Kapuze
    R(3 + lean, 1 + b, 4, 1, hd); R(2 + lean, 2 + b, 6, 3, hd); P(3 + lean, 1 + b, hdH); P(4 + lean, 1 + b, hdH); P(2 + lean, 2 + b, hdM);
    R(5 + lean, 2 + b, 3, 3, sk); P(5 + lean, 4 + b, skD);
    P(6 + lean, 3 + b, gl); P(7 + lean, 3 + b, f === 3 ? skD : gl); P(7 + lean, 4 + b, '#2a3a20');
    // vorderer Arm baumelt
    var ay = [7, 8, 7, 6][f];
    R(7 + lean, 6 + b, 1, 2, hdM); P(8 + lean, ay + b, sk); P(8 + lean, ay + 1 + b, skD);
    if (f === 1) P(9, 4, vn);
    outline(c); return shadeSpr(c, { ra: 0.36, rim: '#b6ff5a' });
  }
  function kDrunkF4(f) { // Schief-Sänger 13x17: torkelt (Kippen links/rechts), Mikro, Bier, schiefe Note
    var c = mk(13, 17), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    var sk = '#e0a888', skD = '#b07858', sh = '#e8e0c8', shD = '#a8a090', pa = '#2a2a3e', ln = [1, 0, -1, 0][f], b = f & 1;
    if (f === 0) { R(4, 12, 2, 4, pa); R(7, 12, 2, 3, pa); R(8, 15, 2, 1, pa); R(3, 16, 3, 1, '#121212'); R(8, 16, 3, 1, '#121212'); }
    else if (f === 2) { R(5, 12, 2, 4, pa); R(6, 12, 2, 2, pa); R(3, 13, 2, 3, pa); R(2, 16, 3, 1, '#121212'); R(6, 16, 3, 1, '#121212'); }
    else { R(5, 12, 2, 4, pa); R(7, 12, 1, 4, '#1c1c2c'); R(4, 16, 5, 1, '#121212'); }
    R(4, 7 + b, 6, 6 - b, sh); R(9, 9 + b, 1, 3 - b, sh); R(4, 7 + b, 1, 6 - b, shD); R(4, 12, 6, 1, shD); P(8, 8 + b, '#ffffff');
    L(7, 7 + b, 8, 10 + b, '#d0203a'); P(7, 7 + b, '#ff4a5a');
    R(4 + ln, 1 + b, 6, 6, sk); R(4 + ln, 1 + b, 6, 1, '#5a3a20'); P(4 + ln, 2 + b, '#5a3a20'); P(6 + ln, 0 + b, '#5a3a20'); P(8 + ln, 0 + b, '#5a3a20');
    R(4 + ln, 5 + b, 1, 2, skD); R(7 + ln, 3 + b, 2, 1, '#2a1a10'); if (f === 3) P(7 + ln, 3 + b, sk);
    P(10 + ln, 4 + b, '#ff4a5a'); P(9 + ln, 4 + b, '#ff7a85'); P(5 + ln, 4 + b, '#ff9a9a');
    P(9 + ln, 6 + b, '#4a1010'); P(8 + ln, 6 + b, '#4a1010'); if (f === 0 || f === 2) P(9 + ln, 5 + b, '#4a1010');
    var my = [3, 3, 4, 3][f];
    R(9, 8 + b, 2, 1, sk); R(10, my + 3, 1, 8 + b - my - 3, sk); R(11, my + 1, 1, 3, '#1a1a22'); R(11, my, 2, 2, '#9aa4b8'); P(12, my, '#ffffff');
    var by2 = [6, 5, 6, 7][f];
    R(2, 8 + b, 2, 2, sk); R(1, by2, 2, 3, '#e0a020'); P(1, by2 - 1, '#ffffff'); P(2, by2 - 1, '#ffffff'); P(1, by2 + 1, '#ffe080');
    if (f === 0 || f === 1) { P(12, 0, MG); P(12, 1, MG); P(11, 1, MG); } else { P(1, 0, CY); P(1, 1, CY); P(0, 1, CY); }
    outline(c); return shadeSpr(c);
  }
  function kShotF4(f) { // Shotglas 7x9: hüpft, Schnaps schwappt
    var c = mk(7, 10), p = painter(gx(c)), R = p.R, P = p.P, j = [0, -1, -1, 0][f], sl = [0, 1, 0, -1][f];
    R(1, 2 + j, 5, 6, 'rgba(200,235,255,0.55)'); R(1, 2 + j, 1, 6, '#e8f8ff'); R(5, 2 + j, 1, 6, '#9ac8e0'); R(1, 8 + j, 5, 1, '#e8f8ff');
    R(2, 4 + j, 3, 4, '#e0a020'); P(2 + (sl > 0 ? 0 : 2), 4 + j, '#ffd060'); P(3, 4 + j, '#ffd060'); if (sl) P(2 + (sl > 0 ? 2 : 0), 4 + j + 1, '#c07a10');
    P(2, 5 + j, '#1a0a00'); P(4, 5 + j, '#1a0a00'); P(3, 7 + j, '#7a3a00');
    if (f === 1) { P(3, 0, '#ffd060'); P(5, 1, '#ffd060'); }
    if (f === 2) P(1, 1, '#ffd060');
    if (j) { P(2, 9, '#1a1a1a'); P(4, 9, '#1a1a1a'); } else { P(1, 9, '#1a1a1a'); P(5, 9, '#1a1a1a'); }
    outline(c); return shadeSpr(c, { ra: 0.3 });
  }
  function dZombieF4(f) { // Tanz-Zombie 12x17: 4 Fever-Posen (bewegt sich im Takt)
    var c = mk(12, 17), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, L = p.L;
    var sk = '#7ab070', skD = '#4a7a40', afro = '#2a1a10', shirt = '#d02ab0', pa = '#5a2a8a', b = f & 1;
    E(5.5, 3 + b, 4.5, 3.2, afro); P(2, 1 + b, '#4a3020'); P(7, 0 + b, '#4a3020');
    R(4, 2 + b, 5, 5, sk); R(4, 2 + b, 5, 1, afro); P(7, 4 + b, '#ffffff'); P(5, 4 + b, '#1a0a00'); P(8, 6 + b, '#2a0a10'); P(6, 6 + b, '#2a0a10'); P(7, 6 + b, '#e8e8d0'); P(4, 5 + b, skD);
    R(3, 7 + b, 6, 4, shirt); R(5, 7 + b, 2, 2, sk); P(6, 9 + b, '#f5d000'); P(3, 10, '#8a1a70'); P(8, 8 + b, '#ff6ad8');
    R(3, 11, 6, 2, pa); R(3, 13, 2, 3, pa); R(7, 13, 2, 3, pa);
    if (f === 0 || f === 3) { R(1, 15, 4, 1, pa); R(7, 15, 4, 1, pa); } else { R(2, 15, 4, 1, pa); R(6, 15, 4, 1, pa); }
    R(2, 16, 3, 1, '#121212'); R(7, 16, 3, 1, '#121212');
    if (f === 0) { L(9, 7 + b, 11, 1, sk); P(11, 0, skD); R(2, 8 + b, 1, 2, sk); P(3, 10, sk); }          // Zeigefinger hoch
    else if (f === 1) { L(9, 8 + b, 11, 12, sk); P(11, 13, skD); L(2, 7 + b, 0, 3, sk); }                // runter, anderer Arm hoch
    else if (f === 2) { L(9, 7 + b, 11, 4, sk); L(2, 7 + b, 0, 4, sk); P(11, 3, skD); P(0, 3, skD); }    // beide hoch
    else { L(9, 8 + b, 11, 10, sk); L(2, 8 + b, 0, 10, sk); }                                         // Arme seitlich
    P(9, 7 + b, shirt);
    outline(c); return shadeSpr(c, { rim: '#ff6ad8', rimL: CY });
  }
  function cChipF4(f) { // Jetonstapel 11x13: hüpft (Landung staucht), oberster Jeton kippelt, Augen blinzeln
    var c = mk(11, 13), p = painter(gx(c)), R = p.R, P = p.P, lift = [0, 0, 1, 1][f], sq = [0, 1, 0, 0][f], wob = [0, 0, 1, -1][f];
    var cols = [['#c01828', '#ff5a6a'], ['#1a40c0', '#6a9aff'], ['#121218', '#4a4a5a'], ['#c01828', '#ff5a6a']], ys = [];
    for (var i = 0; i < 4; i++) {
      var y = 10 - i * 2 - lift + (i ? sq : 0), ox = i === 3 ? wob : 0; ys.push(y);
      R(1 + ox, y, 9, 2, cols[i][0]); R(1 + ox, y, 9, 1, cols[i][1]);
      P(2 + ox, y + 1, '#ffffff'); P(5 + ox, y + 1, '#ffffff'); P(8 + ox, y + 1, '#ffffff');
    }
    R(2 + wob, ys[3] - 1, 7, 1, '#ff8a96');
    var ey = ys[2];
    if (f === 3) { R(6, ey, 4, 1, '#3a3a4a'); }
    else { P(6, ey, '#ffffff'); P(8, ey, '#ffffff'); P(7, ey, '#000000'); P(9, ey, '#000000'); }
    if (!lift) { P(3, 12, '#121212'); P(7, 12, '#121212'); }
    outline(c); return shadeSpr(c, { ra: 0.34 });
  }
  function kGroupieF4(f) { // Groupie 11x15: Leuchtstab schwenkt
    var c = mk(11, 15), p = painter(gx(c)), R = p.R, P = p.P, E = p.E, L = p.L, b = f & 1;
    var hair = '#ff5ab4', hairD = '#b02a7a', sk = '#f0c09c';
    E(5, 3.5 + b, 4, 3.5, hair); R(1, 4 + b, 2, 5, hair); P(1, 8 + b, hairD); P(3, 1 + b, '#ffb0dc');
    R(4, 2 + b, 5, 5, sk); R(4, 2 + b, 5, 1, hair); P(4, 3 + b, hair);
    P(6, 4 + b, '#ff2bd6'); P(8, 4 + b, '#ff2bd6'); P(7, 6 + b, '#c0405a');
    R(3, 7 + b, 6, 4 - b, '#1a1a26'); P(5, 8 + b, MG); P(6, 8 + b, MG); P(5, 9 + b, MG);
    R(3, 11, 6, 1, '#3a2a6a');
    if (f === 0) { R(4, 12, 1, 3, sk); R(7, 12, 1, 2, sk); P(7, 14, '#121212'); P(4, 14, '#121212'); }
    else if (f === 2) { R(5, 12, 1, 2, sk); R(7, 12, 1, 3, sk); P(7, 14, '#121212'); P(4, 14, '#121212'); P(4, 13, sk); }
    else { R(5, 12, 1, 3, sk); R(6, 12, 1, 3, sk); P(5, 14, '#121212'); P(6, 14, '#121212'); }
    R(9, 6 + b, 1, 2, sk);
    var tip = [[10, 1], [10, 0], [8, 0], [10, 2]][f];
    L(9, 6 + b, tip[0], tip[1], '#7dff4a'); P(tip[0], tip[1], '#e0ffd0');
    outline(c); return shadeSpr(c, { ra: 0.32 });
  }
  function bjorn4F(v) { return [0, 1, 2, 3].map(function (f) { return bjornHD(v, f); }); }
  for (var bv9 = 0; bv9 < 4; bv9++) (function (v) { safe(function () { reg('bjorn' + v, bjorn4F(v)); }); })(bv9);
  [['drone', droneF4], ['junkie', junkieF4], ['k_drunk', kDrunkF4], ['k_shot', kShotF4], ['d_zombie', dZombieF4], ['c_chip', cChipF4], ['k_groupie', kGroupieF4]].forEach(function (q) {
    safe(function () { reg(q[0], [0, 1, 2, 3].map(q[1])); });
  });

  /* ================================================================== *
   * RUNDE 9 – Lebendige Maps: NPCs, Lichter, Rauch (Welt, in drawDecor)
   * + SPR.drawAmbient (Bildschirm-Vordergrund). Alles vorgebacken,
   * pro Frame nur drawImage/fillRect/wenige Pfade, kein shadowBlur.
   * ================================================================== */
  var SIL = '#241e34';
  // kleine NPC-Figur 11x18 (frontal oder von hinten)
  // o: {sk, hair, top, top2, pants, shoe, back, sil, hat, visor, phones, arms:[l, r], legs, bob, rim, rimL, prop}
  // Arm-Posen: d unten, u hoch, o seitlich, p schräg hoch, m Hand am Mund, f vorn (hält etwas)
  function npc(o) {
    var c = mk(11, 18), p = painter(gx(c)), R = p.R, P = p.P, L = p.L, b = o.bob ? 1 : 0;
    var S = o.sil, sk = S ? SIL : (o.sk || '#d8a07a'), top = S ? SIL : (o.top || '#2a2a3a'), top2 = S ? SIL : (o.top2 || top),
      pa = S ? SIL : (o.pants || '#1a1a24'), sh = S ? SIL : (o.shoe || '#0a0a0e'), hair = S ? SIL : (o.hair || '#1a1210');
    if (o.legs) { R(2, 12, 2, 4, pa); R(7, 12, 2, 4, pa); R(1, 16, 3, 1, sh); R(7, 16, 3, 1, sh); }
    else { R(3, 12, 2, 4, pa); R(6, 12, 2, 4, pa); R(3, 16, 2, 1, sh); R(6, 16, 2, 1, sh); }
    R(3, 11, 5, 1, pa);
    R(3, 5 + b, 5, 6 - b, top); R(2, 6 + b, 7, 2, top); R(4, 5 + b, 3, 1, top2); if (!S && !o.back) R(5, 6 + b, 1, 4, top2);
    function arm(side, pose) {
      var x = side < 0 ? 1 : 9, xo = side < 0 ? 0 : 10;
      if (pose === 'u') { R(x, 1 + b, 1, 5, top); P(x, 0 + b, sk); }
      else if (pose === 'o') { R(side < 0 ? 0 : 9, 6 + b, 2, 1, top); P(xo, 5 + b, sk); }
      else if (pose === 'p') { L(x, 6 + b, xo, 2 + b, top); P(xo, 1 + b, sk); }
      else if (pose === 'm') { R(x, 6 + b, 1, 2, top); P(side < 0 ? 2 : 8, 5 + b, top); P(side < 0 ? 3 : 7, 4 + b, sk); }
      else if (pose === 'f') { R(x, 6 + b, 1, 3, top); P(x, 9 + b, sk); P(side < 0 ? 2 : 8, 9 + b, sk); }
      else { R(x, 6 + b, 1, 5, top); P(x, 11 + b, sk); }
    }
    var A = o.arms || ['d', 'd'];
    arm(-1, A[0]); arm(1, A[1]);
    if (o.back) { R(3, 1 + b, 5, 4, hair); P(3, 3 + b, sk); P(7, 3 + b, sk); R(4, 1 + b, 2, 1, S ? SIL : lerpHex(hair, '#ffffff', 0.2)); }
    else {
      R(3, 1 + b, 5, 4, sk); R(3, 1 + b, 5, 1, hair); P(3, 2 + b, hair); P(7, 2 + b, hair);
      if (!S) { P(4, 3 + b, '#1a1018'); P(6, 3 + b, '#1a1018'); P(5, 4 + b, lerpHex(sk, '#000000', 0.25)); }
    }
    if (o.hat) { R(2, 1 + b, 7, 1, o.hat); R(3, 0 + b, 5, 1, o.hat); }
    if (o.visor) R(2, 2 + b, 7, 1, 'rgba(40,220,120,0.9)');
    if (o.phones) { R(3, 0 + b, 5, 1, '#2a2a34'); R(2, 2 + b, 1, 2, o.phones); R(8, 2 + b, 1, 2, o.phones); }
    if (o.prop) o.prop(p, b);
    outline(c);
    if (!S) shadeSpr(c, { ra: 0.3, hi: 0.12 });
    else shadeSpr(c, { rim: o.rim || CY, rimL: o.rimL || MG, ra: 0.9, la: 0.8, hi: 0.25, sh: 1, sh2: 1 });
    return c;
  }
  function puffSpr(rad, rgb, a0) { // weicher Rauch-/Nebelballen, gebändert
    var s = rad * 2 + 1, c = mk(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), d = im.data, r = rng(rad * 31 + rgb[0]);
    for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
      var dx = (x - rad) / rad, dy = (y - rad) / rad, dist = Math.sqrt(dx * dx + dy * dy * 1.3) + (r() - 0.5) * 0.12;
      if (dist > 1) continue;
      var a = Math.round((1 - dist) * 4) / 4 * (a0 || 0.5), i = (y * s + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  function noteSprS(col) { var c = mk(5, 6), p = painter(gx(c)); noteGlyph(p, 0, 0, col); p.P(1, 0, '#ffffff'); return c; }

  /* ---------- Flughafen: Flugzeug (Draufsicht), Einweiser, Reisende, Dampf, Suchscheinwerfer ---------- */
  function planeShape(p, body, hi, dk, wing, wingD) {
    var R = p.R, P = p.P, y, t;
    for (y = 3; y <= 24; y++) { t = (y - 3) / 21; var xl = Math.round(18 + 12 * t), xr = Math.round(24 + 20 * t); R(xl, y, xr - xl, 1, y < 5 ? wingD : wing); P(xr - 1, y, wingD); }
    for (y = 32; y <= 53; y++) { t = (53 - y) / 21; var xl2 = Math.round(18 + 12 * t), xr2 = Math.round(24 + 20 * t); R(xl2, y, xr2 - xl2, 1, y > 51 ? dk : wingD); }
    for (y = 18; y <= 24; y++) { t = (y - 18) / 6; R(Math.round(2 + 6 * t), y, Math.round(5 + 4 * t), 1, wing); }
    for (y = 32; y <= 38; y++) { t = (38 - y) / 6; R(Math.round(2 + 6 * t), y, Math.round(5 + 4 * t), 1, wingD); }
    R(30, 11, 9, 4, '#2a2e38'); R(30, 11, 9, 1, '#5a6070'); R(38, 11, 1, 4, '#0a0a10');
    R(30, 41, 9, 4, '#22262e'); R(30, 41, 9, 1, '#4a5060'); R(38, 41, 1, 4, '#0a0a10');
    R(6, 25, 56, 7, body); p.E(62, 28.5, 7, 3.4, body); R(2, 26, 6, 5, body);
    R(6, 25, 58, 1, hi); R(6, 26, 56, 1, hi); R(6, 31, 56, 1, dk);
  }
  function planeSpr(flip) {
    var W = 84, H = 70, c = mk(W, H), g = gx(c), sh = mk(72, 56), sp = painter(gx(sh));
    planeShape(sp, '#000', '#000', '#000', '#000', '#000');
    g.globalAlpha = 0.32; g.drawImage(sh, 10, 13); g.globalAlpha = 1;
    var pl = mk(72, 56), pg = gx(pl), p = painter(pg);
    planeShape(p, '#6a7488', '#9aa6c0', '#2e3240', '#5a647c', '#3e4658');
    for (var y = 3; y <= 24; y++) p.P(Math.round(24 + 20 * (y - 3) / 21) - 1, y, y & 1 ? CY : '#9af8ff');      // LED-Vorderkante
    for (y = 32; y <= 53; y++) p.P(Math.round(24 + 20 * (53 - y) / 21) - 1, y, y & 1 ? CY : '#9af8ff');
    p.R(2, 27, 12, 3, '#a0127a'); p.R(2, 27, 12, 1, MG);                     // Leitwerk-Lackierung
    p.R(14, 31, 46, 1, MG); p.R(14, 25, 46, 1, '#c8f4ff');
    drawText(pg, '10/24', 34, 26, '#ffffff');
    p.R(63, 27, 2, 3, '#0a0a14'); p.P(66, 28, '#0a0a14'); p.P(63, 27, '#5a8aff');
    outline(pl);
    if (flip) pl = flipC(pl);
    g.drawImage(pl, 0, 0);
    return c;
  }
  var LIFE = {};
  function lifeAirportBuild() {
    var A = {};
    A.plane = [planeSpr(false), planeSpr(true)];
    A.mar = [0, 1, 2, 3].map(function (f) {
      return npc({ sk: '#c88a60', hair: '#1a1210', top: '#ff8a1a', top2: '#f5d000', pants: '#22263a', hat: '#f5d000',
        arms: [['u', 'o', 'u', 'p'][f], ['o', 'u', 'p', 'u'][f]], bob: f & 1,
        prop: function (p, b) { var tips = [[[0, 0], [10, 5]], [[0, 5], [10, 0]], [[0, 0], [10, 1]], [[0, 1], [10, 0]]][f]; p.P(tips[0][0], tips[0][1] + b, '#ff5a1a'); p.P(tips[1][0], tips[1][1] + b, '#ff5a1a'); } });
    });
    var trav = [['#3a2a5a', '#c8a080', '#2a1a10'], ['#1a4a5a', '#e0b090', '#8a5a2a'], ['#5a1a2a', '#a87050', '#101010']];
    A.trav = trav.map(function (q, k) {
      return [0, 1, 2, 3].map(function (f) {
        return npc({ top: q[0], sk: q[1], hair: q[2], pants: '#20202a', legs: f === 0 || f === 2 ? 1 : 0, bob: f & 1, arms: ['d', 'f'],
          prop: function (p) { p.R(9, 10, 2, 5, ['#1c2a4a', '#3a1c3a', '#103a3a'][k]); p.P(9, 9, '#8a8a9a'); p.P(10, 15, '#0a0a0e'); p.P(9, 12, k === 1 ? CY : MG); } });
      });
    });
    A.grate = (function () { var c = mk(16, 10), p = painter(gx(c)); p.R(0, 0, 16, 10, '#14161e'); p.R(0, 0, 16, 1, '#3a3e4a'); for (var x = 2; x < 16; x += 3) p.R(x, 2, 1, 7, '#05060a'); p.P(1, 1, '#5a6070'); p.P(14, 8, '#5a6070'); return outline(c); })();
    A.puff = [puffSpr(5, [200, 210, 230], 0.45), puffSpr(8, [180, 190, 214], 0.4), puffSpr(11, [160, 170, 196], 0.32)];
    A.tower = (function () { var c = mk(14, 30), p = painter(gx(c)); p.R(5, 8, 4, 22, '#2a2e3a'); p.R(5, 8, 1, 22, '#4a5060'); p.R(2, 4, 10, 5, '#3a3e4a'); p.R(2, 4, 10, 1, '#6a7080'); p.R(3, 5, 8, 2, '#fff0b0'); p.P(7, 2, '#ff3355'); p.R(6, 3, 2, 1, '#2a2e3a'); for (var y = 12; y < 30; y += 4) p.L(5, y, 8, y + 3, '#1a1d26'); return outline(c); })();
    A.glowO = glowBlob(4, [255, 120, 30]); A.glowR = glowBlob(4, [255, 40, 70]); A.glowG = glowBlob(4, [60, 255, 120]); A.glowW = glowBlob(5, [230, 240, 255]);
    LIFE.airport = A;
  }
  var LANE = 1536, LANE_OFF = 1000, PLANE_GAP = 1150, PLANE_V = 24;
  function lifeAirport(ctx, camX, camY, vw, vh, t) {
    var A = LIFE.airport || (lifeAirportBuild(), LIFE.airport);
    var X0 = camX - vw * 0.5 - 100, X1 = camX + vw + 100, Y0 = camY - vh * 0.5 - 100, Y1 = camY + vh + 100, i, k, x, y;
    // Rollwege mit Mittellinien-Feuer + Flugzeuge, die rollen
    for (var j = Math.floor((Y0 - LANE_OFF - 60) / LANE); j <= Math.floor((Y1 - LANE_OFF + 60) / LANE); j++) {
      var ly = j * LANE + LANE_OFF, dir = (j & 1) ? -1 : 1, ph = (hash2(j, 77) % 1000);
      if (ly < Y0 - 60 || ly > Y1 + 60) continue;
      var gx0 = Math.floor(X0 / 32) * 32, chase = Math.floor(t * 8);
      for (x = gx0; x < X1; x += 32) {
        var on = (((x / 32) | 0) + chase * dir) % 6 === 0;
        ctx.fillStyle = on ? '#c8ffd8' : 'rgba(61,255,122,0.55)'; ctx.fillRect(x, ly, 2, 1);
        if (((x / 32) & 1) === 0) { ctx.fillStyle = 'rgba(58,122,255,0.7)'; ctx.fillRect(x, ly - 46, 1, 1); ctx.fillRect(x, ly + 46, 1, 1); }
      }
      var off = ((t * PLANE_V * dir + ph) % PLANE_GAP + PLANE_GAP) % PLANE_GAP;
      for (k = Math.floor((X0 - off - 90) / PLANE_GAP); k <= Math.floor((X1 - off) / PLANE_GAP); k++) {
        var px = k * PLANE_GAP + off, py = ly - 28, spr = A.plane[dir < 0 ? 1 : 0];
        if (px + 84 < X0 || px > X1) continue;
        ctx.drawImage(spr, Math.round(px), py);
        var bl = Math.floor(t * 2.2 + k) & 1, st = (t * 1.3 + k * 0.37) % 1 < 0.08;
        var wl = dir > 0 ? A.glowR : A.glowG, wr = dir > 0 ? A.glowG : A.glowR, nx = dir > 0 ? 0 : 1;
        ctx.globalAlpha = 0.8; ctx.drawImage(wl, Math.round(px) + (nx ? 72 - 22 : 21) - 4, py + 3 - 4); ctx.drawImage(wr, Math.round(px) + (nx ? 72 - 22 : 21) - 4, py + 53 - 4);
        if (bl) ctx.drawImage(A.glowR, Math.round(px) + (nx ? 72 - 41 : 40) - 4, py + 28 - 4);
        if (st) ctx.drawImage(A.glowW, Math.round(px) + (nx ? 72 - 3 : 2) - 5, py + 28 - 5);
        ctx.globalAlpha = 1;
      }
      // Einweiser mit Leuchtstäben am Rollweg
      var mg = 2600, mo = hash2(j, 5) % mg;
      for (k = Math.floor((X0 - mo) / mg); k <= Math.floor((X1 - mo) / mg); k++) {
        var mx = k * mg + mo, my = ly + 52, mf = Math.floor(t * 3 + k) & 3;
        if (mx < X0 || mx > X1) continue;
        ctx.drawImage(A.mar[mf], mx, my);
        ctx.globalAlpha = 0.55; ctx.drawImage(A.glowO, mx - 4, my - 3); ctx.drawImage(A.glowO, mx + 6, my - 3); ctx.globalAlpha = 1;
      }
    }
    // Leben im Terminal: Reisende pendeln, Dampf aus Gittern, Suchscheinwerfer
    var LC = 560;
    for (var cy = Math.floor(Y0 / LC); cy <= Math.floor(Y1 / LC); cy++) for (var cx = Math.floor(X0 / LC); cx <= Math.floor(X1 / LC); cx++) {
      var h = hash2(cx * 11 + 3, cy * 17 + 9); if (h % 100 >= 46) continue;
      var bx = cx * LC + 60 + ((h >>> 8) % (LC - 160)), by = cy * LC + 60 + ((h >>> 16) % (LC - 160)), ty = (h >>> 4) % 3;
      if (laneHit(by - 50, by + 30)) continue;
      var dcx = Math.floor(bx / CELL), dcy = Math.floor(by / CELL);
      if (!(dcx === 0 && dcy === 0) && hash2(dcx, dcy) % 100 < 55) continue;                 // nicht in belegte Deko-Zellen
      if (ty === 0) { // Reisende mit Koffern
        var n = 2 + (h & 1);
        for (i = 0; i < n; i++) {
          var per = 9 + i * 2 + (h & 3), ph2 = (t / per + i * 0.31) % 1, tri = ph2 < 0.5 ? ph2 * 2 : 2 - ph2 * 2, dir2 = ph2 < 0.5;
          var tx = bx + i * 14 + Math.round(tri * 70), tyy = by + i * 9;
          var fr = A.trav[(i + h) % 3][Math.floor(t * 6 + i) & 3];
          ctx.drawImage(dir2 ? fr : (fr.flip || (fr.flip = flipC(fr))), tx, tyy);
        }
      } else if (ty === 1) { // Dampf aus Bodengitter
        ctx.drawImage(A.grate, bx, by);
        for (i = 0; i < 4; i++) {
          var q = (t * 0.45 + i * 0.25 + (h & 7) * 0.1) % 1, pf = A.puff[Math.min(2, (q * 3) | 0)];
          ctx.globalAlpha = (1 - q) * 0.55; ctx.drawImage(pf, bx + 8 - (pf.width >> 1) + Math.round(Math.sin(q * 5 + i) * 4 + q * 10), by - Math.round(q * 46) - (pf.height >> 1));
        }
        ctx.globalAlpha = 1;
      } else { // Suchscheinwerfer-Mast, Lichtkegel streicht über den Boden
        ctx.drawImage(A.tower, bx, by);
        var prevOp = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
        var ang = Math.PI * 0.5 + Math.sin(t * 0.5 + (h & 15)) * 1.1;
        beam(ctx, bx + 7, by + 6, ang, 150, 0.16, 'rgba(255,240,176,', 0.05);
        beam(ctx, bx + 7, by + 6, ang, 110, 0.06, 'rgba(255,250,220,', 0.06);
        ctx.globalCompositeOperation = prevOp;
        if (Math.floor(t * 1.5 + h) & 1) { ctx.fillStyle = '#ff3355'; ctx.fillRect(bx + 7, by + 2, 1, 1); }
      }
    }
  }

  /* ---------- Karaoke: Sänger*in, Publikum, Barkeeper ---------- */
  function lifeKaraokeBuild() {
    var K = {};
    K.singer = [0, 1, 2, 3].map(function (f) {
      return npc({ sk: '#e8b090', hair: '#ff3cbe', top: '#c01a8a', top2: '#ffd0f0', pants: '#1a1a2a', bob: f & 1, legs: f === 2 ? 1 : 0,
        arms: [['o', 'd', 'u', 'o'][f], 'm'], prop: function (p, b) { p.P(7, 3 + b, '#c8cdd8'); p.P(7, 2 + b, '#ffffff'); } });
    });
    var rc = [[CY, MG], [MG, '#b45aff'], [YE, MG], ['#3dff7a', CY]];
    K.crowd = rc.map(function (r, k) {
      return [0, 1, 2, 3].map(function (f) {
        var ar = [[['u', 'u'], ['d', 'u'], ['u', 'u'], ['u', 'd']], [['d', 'd'], ['o', 'd'], ['d', 'd'], ['d', 'o']], [['p', 'd'], ['u', 'd'], ['p', 'd'], ['d', 'd']], [['d', 'p'], ['d', 'u'], ['d', 'p'], ['d', 'd']]][k][f];
        return npc({ sil: true, back: true, rim: r[0], rimL: r[1], arms: ar, bob: f & 1 });
      });
    });
    K.bart = [0, 1, 2, 3].map(function (f) {
      return npc({ sk: '#c08a68', hair: '#2a1a10', top: '#e8e8f0', top2: '#121218', arms: ['d', f & 1 ? 'f' : 'o'], bob: 0,
        prop: function (p) { if (f & 1) { p.R(8, 8, 2, 3, 'rgba(200,235,255,0.8)'); p.P(8, 8, '#ffffff'); } else { p.R(9, 4, 2, 3, 'rgba(200,235,255,0.8)'); p.P(10, 3, '#e8e8f0'); } } });
    });
    K.notes = [noteSprS(MG), noteSprS(CY), noteSprS(YE)];
    K.light = [glowBlob(3, [255, 220, 120]), glowBlob(3, [200, 230, 255])];
    LIFE.karaoke = K;
  }
  function lifeStage(ctx, wx, wy, t, h) { // wx/wy = Bühnen-Sprite (128x82); Teppich davor
    var K = LIFE.karaoke || (lifeKaraokeBuild(), LIFE.karaoke), i;
    var sf = Math.floor(t * 2.5) & 3, sx = wx + 56, sy = wy + 39;
    ctx.drawImage(K.singer[sf], sx, sy);
    for (i = 0; i < 3; i++) {
      var q = (t * 0.55 + i / 3) % 1;
      ctx.globalAlpha = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
      ctx.drawImage(K.notes[(i + (h & 3)) % 3], Math.round(sx + 8 + Math.sin(q * 6 + i * 2) * 6 + q * 8), Math.round(sy - 4 - q * 30));
    }
    ctx.globalAlpha = 1;
    var prevOp = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    beam(ctx, wx + 8, wy + 4, 0.9 + Math.sin(t * 0.8) * 0.35, 120, 0.12, 'rgba(255,43,214,', 0.06);
    beam(ctx, wx + 120, wy + 4, Math.PI - 0.9 - Math.sin(t * 0.7 + 1) * 0.35, 120, 0.12, 'rgba(0,234,255,', 0.06);
    ctx.globalCompositeOperation = prevOp;
    // Publikum vor der Bühne (von hinten, Neon-Kanten), wippt im Takt, Feuerzeuge/Handys
    var bt = Math.floor(t * 2.07);
    for (i = 0; i < 8; i++) {
      var k = (i * 7 + (h & 7)) & 3, cxp = wx - 4 + i * 17 + ((i * 5) % 7), cyp = wy + 86 + (i & 1) * 7 + ((i * 3) % 4);
      ctx.drawImage(K.crowd[k][(bt + i) & 3], cxp, cyp);
      if (((i + (h >>> 3)) % 3) === 0 && ((bt + i) & 1)) { ctx.globalAlpha = 0.85; ctx.drawImage(K.light[i & 1], cxp + (k === 0 ? -2 : 6), cyp - 6); ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(cxp + (k === 0 ? 1 : 9), cyp - 3, 1, 1); }
    }
  }
  function lifeBar(ctx, wx, wy, t, h, bar) {
    var K = LIFE.karaoke || (lifeKaraokeBuild(), LIFE.karaoke);
    var per = 14 + (h & 7), q = (t / per) % 1, tri = q < 0.5 ? q * 2 : 2 - q * 2, bx = wx + 18 + Math.round(tri * 78);
    ctx.drawImage(K.bart[Math.floor(t * 3) & 3], bx, wy + 9);
    ctx.drawImage(bar, 0, 22, bar.width, bar.height - 22, wx, wy + 22, bar.width, bar.height - 22);   // Tresen wieder davor
  }

  /* ---------- Disco: tanzende Menge, DJ, Laser, Bodennebel ---------- */
  function lifeDiscoBuild() {
    var D = {};
    var rc = [[MG, CY], [CY, '#b45aff'], [YE, MG], ['#3dff7a', '#ff5a1a'], ['#b45aff', YE]];
    var POSES = [
      [['u', 'u'], ['o', 'o'], ['u', 'u'], ['d', 'd']],
      [['d', 'p'], ['d', 'd'], ['d', 'p'], ['o', 'd']],
      [['o', 'o'], ['u', 'd'], ['o', 'o'], ['d', 'u']],
      [['m', 'u'], ['m', 'o'], ['u', 'u'], ['m', 'd']]
    ];
    D.dance = [];
    for (var v = 0; v < 4; v++) for (var r = 0; r < rc.length; r++) {
      D.dance.push([0, 1, 2, 3].map(function (f) { return npc({ sil: true, rim: rc[r][0], rimL: rc[r][1], arms: POSES[v][f], legs: (f + v) & 1, bob: (f & 1) ^ (v & 1) }); }));
    }
    D.dj = [0, 1, 2, 3].map(function (f) {
      return npc({ sk: '#b07a58', hair: '#101014', top: '#2a1a3e', top2: '#ff2bd6', phones: CY, bob: f & 1, arms: [f === 2 ? 'u' : 'f', f === 0 ? 'p' : 'f'] });
    });
    D.fog = [puffSpr(14, [190, 170, 230], 0.28), puffSpr(20, [170, 160, 220], 0.22)];
    LIFE.disco = D;
  }
  function danceRing(ctx, cx, cy, n, rad, t, h, beat) {
    var D = LIFE.disco || (lifeDiscoBuild(), LIFE.disco), bi = Math.floor(beat);
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + (h & 15) * 0.4 + t * 0.05, rr = rad * (0.6 + ((i * 7 + h) % 5) * 0.1);
      var spr = D.dance[(i * 3 + (h >>> 5)) % D.dance.length][(bi + i * ((h >>> 9) & 1 ? 1 : 2)) & 3];
      ctx.drawImage(spr, Math.round(cx + Math.cos(a) * rr) - 5, Math.round(cy + Math.sin(a) * rr * 0.55) - 16);
    }
  }
  var LASER_COLS = ['rgba(255,43,214,', 'rgba(0,234,255,', 'rgba(61,255,122,', 'rgba(245,208,0,'];
  function lasers(ctx, x, y, n, len, base, spread, t, beat, col, a) {
    ctx.strokeStyle = col + a + ')'; ctx.lineWidth = 1;
    ctx.beginPath();
    var sw = Math.sin(t * 1.7 + beat * 0.25) * 0.5;
    for (var i = 0; i < n; i++) { var an = base + sw + (i - (n - 1) / 2) * spread; ctx.moveTo(x + 0.5, y + 0.5); ctx.lineTo(x + Math.cos(an) * len, y + Math.sin(an) * len); }
    ctx.stroke();
  }
  function lifeDJ(ctx, wx, wy, t, beat) { // vor dem Pult zeichnen (Pult verdeckt Unterkörper)
    var D = LIFE.disco || (lifeDiscoBuild(), LIFE.disco), bi = Math.floor(beat);
    ctx.drawImage(D.dj[bi % 8 === 7 ? 2 : (bi & 1)], wx + 62, wy - 9);
  }
  function lifeDJLasers(ctx, wx, wy, t, beat, env) {
    var prevOp = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    var c1 = LASER_COLS[Math.floor(beat / 4) & 3], c2 = LASER_COLS[(Math.floor(beat / 4) + 1) & 3];
    lasers(ctx, wx + 50, wy + 2, 5, 170, Math.PI * 0.5, 0.22, t, beat, c1, 0.18 + env * 0.25);
    lasers(ctx, wx + 50, wy + 2, 4, 140, Math.PI * 0.5 + 0.11, 0.3, -t * 1.3, beat, c2, 0.12 + env * 0.2);
    ctx.globalCompositeOperation = prevOp;
  }
  function lifeFog(ctx, x, y, t, h) {
    var D = LIFE.disco || (lifeDiscoBuild(), LIFE.disco);
    for (var i = 0; i < 3; i++) {
      var q = (t * 0.06 + i / 3 + (h & 7) * 0.13) % 1, f = D.fog[i & 1];
      ctx.globalAlpha = Math.sin(q * Math.PI) * 0.8;
      ctx.drawImage(f, Math.round(x + (q - 0.5) * 120 - f.width / 2 + i * 20), Math.round(y + Math.sin(q * 4 + i) * 6 - f.height / 2));
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Casino: Croupier, Spieler*innen, Automaten-Zocker, Zigarrenrauch ---------- */
  function lifeCasinoBuild() {
    var Cc = {};
    var G = [['#1a1a24', '#e8c8a0', '#3a2414', '#e8e8f0'], ['#5a1a3a', '#c88a68', '#f0d060', '#ffd0e0'], ['#1a3a2a', '#a87050', '#101010', '#d8a838'], ['#3a3a4a', '#e0b090', '#8a8a9a', '#ffffff'], ['#2a1a4a', '#8a5a40', '#2a1a10', '#b45aff']];
    Cc.gam = G.map(function (q) {
      return [0, 1, 2, 3].map(function (f) {
        return npc({ top: q[0], top2: q[3], sk: q[1], hair: q[2], arms: [['f', 'f', 'u', 'f'][f], ['f', 'd', 'u', 'm'][f]], bob: f === 1 ? 1 : 0,
          prop: f === 3 ? function (p, b) { p.P(8, 4 + b, '#8a5a2a'); p.P(9, 4 + b, '#ff7a1a'); } : null });
      });
    });
    Cc.back = G.map(function (q) {
      return [0, 1, 2, 3].map(function (f) { return npc({ back: true, top: q[0], hair: q[2], sk: q[1], arms: [f === 2 ? 'u' : 'f', f === 1 ? 'u' : (f === 2 ? 'u' : 'f')], bob: f & 1 }); });
    });
    Cc.crou = [0, 1, 2, 3].map(function (f) {
      return npc({ sk: '#d8b090', hair: '#1a1a1a', top: '#a01828', top2: '#e8e8f0', visor: true, arms: ['f', ['f', 'o', 'f', 'p'][f]], bob: f === 2 ? 1 : 0,
        prop: function (p, b) { if (f === 1) { p.L(10, 5 + b, 10, 10 + b, '#c8a060'); } } });
    });
    Cc.smoke = [puffSpr(3, [200, 200, 210], 0.5), puffSpr(5, [180, 180, 196], 0.4), puffSpr(7, [160, 160, 180], 0.3)];
    Cc.pool = glowBlob(26, [255, 200, 110]);
    Cc.spark = glowBlob(3, [255, 230, 140]);
    LIFE.casino = Cc;
  }
  function smokeAt(ctx, x, y, t, k) {
    var Cc = LIFE.casino;
    for (var i = 0; i < 3; i++) {
      var q = (t * 0.32 + i / 3 + k * 0.17) % 1, s = Cc.smoke[Math.min(2, (q * 3) | 0)];
      ctx.globalAlpha = (1 - q) * 0.6;
      ctx.drawImage(s, Math.round(x + Math.sin(q * 5 + k) * 3 + q * 6 - s.width / 2), Math.round(y - q * 26 - s.height / 2));
    }
    ctx.globalAlpha = 1;
  }
  function gamF(t, i, h) { // Idle, ab und zu jubeln / rauchen
    var cyc = Math.floor(t * 0.4 + i * 1.7 + (h & 7)) % 9;
    return cyc === 0 ? 2 : (cyc === 4 ? 3 : (Math.floor(t * 1.2 + i) & 1));
  }
  function lifeRoulette(ctx, wx, wy, t, h) { // vor dem Tisch-Sprite zeichnen (hinter dem Tisch stehende Figuren)
    var Cc = LIFE.casino || (lifeCasinoBuild(), LIFE.casino);
    ctx.globalAlpha = 0.22 + 0.04 * Math.sin(t * 3 + h); ctx.drawImage(Cc.pool, wx + 39 - 26, wy + 23 - 26); ctx.globalAlpha = 1;
    ctx.drawImage(Cc.crou[Math.floor(t * 1.5) & 3], wx + 10, wy - 13);
    for (var i = 0; i < 3; i++) {
      var k = (i + (h >>> 4)) % Cc.gam.length, f = gamF(t, i, h);
      ctx.drawImage(Cc.gam[k][f], wx + 34 + i * 13, wy - 12);
      if (f === 3) smokeAt(ctx, wx + 34 + i * 13 + 9, wy - 10, t, i);
    }
  }
  function lifeCards(ctx, wx, wy, t, h, after) { // Blackjack: Dealer hinten (vorher), zwei Spieler vorn von hinten (nachher)
    var Cc = LIFE.casino || (lifeCasinoBuild(), LIFE.casino);
    if (!after) { ctx.drawImage(Cc.crou[(Math.floor(t * 1.2) + 2) & 3], wx + 28, wy - 13); return; }
    for (var i = 0; i < 2; i++) {
      var k = (i * 2 + (h >>> 6)) % Cc.back.length, f = gamF(t, i + 3, h);
      ctx.drawImage(Cc.back[k][f === 3 ? 0 : f], wx + (i ? 46 : 9), wy + 25);
    }
  }
  function lifeSlots(ctx, sx, wy, t, i, h) {
    var Cc = LIFE.casino || (lifeCasinoBuild(), LIFE.casino);
    if (((h >>> (i + 2)) & 3) === 0) return;
    var k = (i + (h >>> 7)) % Cc.back.length, pull = (Math.floor(t * 0.9 + i * 1.3 + (h & 3)) % 4) === 0;
    ctx.drawImage(Cc.back[k][pull ? 1 : 0], sx + 4, wy + 20);
    if (pull && (Math.floor(t * 8) & 1)) { ctx.drawImage(Cc.spark, sx + 3, wy + 22); }
  }

  /* ---------- Freie Zellen: Extra-Leben (Tanzgruppen, Nebel, Spieler, Rauchschwaden) ---------- */
  function lifeCells(ctx, camX, camY, vw, vh, t, mapId) {
    var LC = 480, X0 = camX - vw * 0.5 - 80, X1 = camX + vw + 80, Y0 = camY - vh * 0.5 - 80, Y1 = camY + vh + 80;
    for (var cy = Math.floor(Y0 / LC); cy <= Math.floor(Y1 / LC); cy++) for (var cx = Math.floor(X0 / LC); cx <= Math.floor(X1 / LC); cx++) {
      if (cx === 0 && cy === 0) continue;
      var h = hash2(cx * 29 + 7, cy * 13 + 5); if (h % 100 >= 62) continue;
      var bx = cx * LC + 80 + ((h >>> 8) % (LC - 160)), by = cy * LC + 80 + ((h >>> 16) % (LC - 160));
      if (bx < X0 - 60 || bx > X1 + 60 || by < Y0 - 40 || by > Y1 + 40) continue;
      var dcx = Math.floor(bx / MCELL), dcy = Math.floor(by / MCELL);
      if (!(dcx === 0 && dcy === 0) && hash2(dcx * 3 + 17, dcy * 5 - 11) % 100 < 58) continue;   // nicht in belegte Deko-Zellen
      if (mapId === 'disco') {
        if ((h >>> 4) % 3) danceRing(ctx, bx, by, 5 + (h % 4), 34 + (h % 20), t, h, beatOf(t));
        else lifeFog(ctx, bx, by, t, h);
      } else if (mapId === 'karaoke') {
        var K = LIFE.karaoke || (lifeKaraokeBuild(), LIFE.karaoke), bt = Math.floor(t * 2.07);
        for (var i = 0; i < 3 + (h & 1); i++) ctx.drawImage(K.crowd[(i + h) & 3][(bt + i) & 3], bx + i * 15, by + (i & 1) * 5);
      } else if (mapId === 'casino') {
        var Cc = LIFE.casino || (lifeCasinoBuild(), LIFE.casino), n = 2 + (h & 1);
        for (var k = 0; k < n; k++) {
          var per = 11 + k * 3, q = (t / per + k * 0.4) % 1, tri = q < 0.5 ? q * 2 : 2 - q * 2;
          var fr = Cc.gam[(k + h) % Cc.gam.length][Math.floor(t * 2 + k) & 1];
          ctx.drawImage(q < 0.5 ? fr : (fr.flip || (fr.flip = flipC(fr))), bx + Math.round(tri * 60) + k * 12, by + k * 8);
        }
        smokeAt(ctx, bx + 30, by - 2, t, h & 7);
      }
    }
  }

  /* ---------- SPR.drawAmbient: Bildschirm-Vordergrund ---------- */
  var AMB = null;
  function ambBuild() {
    AMB = { smoke: [puffSpr(22, [200, 190, 230], 0.22), puffSpr(30, [180, 170, 220], 0.18)], warm: puffSpr(26, [230, 190, 140], 0.16),
      fog: puffSpr(26, [170, 150, 230], 0.22), sparkG: glowBlob(2, [255, 220, 130]) };
    var sh = mk(72, 56); planeShape(painter(gx(sh)), '#000', '#000', '#000', '#000', '#000');
    var big = mk(216, 168), bg = gx(big); bg.imageSmoothingEnabled = false; bg.drawImage(sh, 0, 0, 216, 168);
    AMB.shadow = big;
  }
  function fract(x) { return x - Math.floor(x); }
  var CONF = ['#ff2bd6', '#00eaff', '#f5d000', '#3dff7a', '#b45aff', '#ffffff'];
  function drawAmbient(ctx, vw, vh, t, mapId, camX, camY) {
    if (!ctx || !(vw > 0) || !(vh > 0)) return;
    if (!AMB) ambBuild();
    t = +t || 0; if (t > 5000) t /= 1000;
    camX = +camX || 0; camY = +camY || 0;
    var i, x, y, q, prevA = ctx.globalAlpha, prevOp = ctx.globalCompositeOperation;
    var pxo = camX * 0.15, pyo = camY * 0.15;   // Parallax: Vordergrund-Partikel wandern leicht gegen die Kamera
    if (mapId === 'disco') {
      var beat = beatOf(t), env = 1 - (beat - Math.floor(beat)); env *= env;
      for (i = 0; i < 36; i++) { // Konfetti
        var sp = 14 + (i % 5) * 5;
        x = fract(i * 0.6180339 + Math.sin(t * 0.7 + i) * 0.01 - pxo / vw) * (vw + 8) - 4 + Math.sin(t * 1.6 + i * 1.3) * 6;
        y = fract(i * 0.3819 + t * sp / vh - pyo / vh) * (vh + 8) - 4;
        ctx.globalAlpha = 0.75; ctx.fillStyle = CONF[i % 6];
        if ((Math.floor(t * 6 + i) & 1)) ctx.fillRect(x | 0, y | 0, 2, 1); else ctx.fillRect(x | 0, y | 0, 1, 2);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 2; i++) { // Laserfächer über den Bildschirm im Takt
        var c0 = LASER_COLS[(Math.floor(beat / 8) + i) & 3];
        lasers(ctx, i ? vw + 10 : -10, -10, 2, vw * 1.2, i ? Math.PI * 0.72 : Math.PI * 0.28, 0.12, t * (i ? -0.8 : 0.8), beat, c0, 0.05 + env * 0.1);
      }
      ctx.globalAlpha = 1;
      for (i = 0; i < 3; i++) { // Bodennebel am unteren Rand
        x = fract(i * 0.37 + t * 0.012 - pxo / vw * 0.5) * (vw + 120) - 60; y = vh - 10 - (i & 1) * 8;
        ctx.globalAlpha = 0.5; ctx.drawImage(AMB.fog, Math.round(x - 26), Math.round(y - 26));
      }
    } else if (mapId === 'karaoke') {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 2; i++) { // Bühnenlicht-Schächte
        var ax = vw * (i ? 0.78 : 0.22) - pxo % 40, an = Math.PI * 0.5 + Math.sin(t * 0.35 + i * 2.1) * 0.35;
        beam(ctx, ax, -20, an, vh * 1.25, 0.09, i ? 'rgba(0,234,255,' : 'rgba(255,43,214,', 0.045);
      }
      ctx.globalCompositeOperation = prevOp;
      for (i = 0; i < 2; i++) { // Bar-Dunst
        var s = AMB.smoke[i & 1];
        x = fract(i * 0.37 + t * 0.008 - pxo / vw * 0.6) * (vw + 120) - 60; y = fract(i * 0.61 - pyo / vh * 0.6) * vh;
        ctx.globalAlpha = 0.5; ctx.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2));
      }
      for (i = 0; i < 18; i++) { // Staub im Licht
        x = fract(i * 0.7548 - pxo / vw + Math.sin(t * 0.3 + i) * 0.01) * vw; y = fract(i * 0.5698 + t * 0.01 * (1 + (i % 3)) - pyo / vh) * vh;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + i); ctx.fillStyle = i & 1 ? '#ffd0f4' : '#d0f8ff'; ctx.fillRect(x | 0, y | 0, 1, 1);
      }
    } else if (mapId === 'casino') {
      for (i = 0; i < 28; i++) { // Gold-Glitzer
        x = fract(i * 0.6180339 - pxo / vw) * vw; y = fract(i * 0.4142 + t * 0.006 * (1 + (i % 4)) - pyo / vh) * vh;
        q = 0.5 + 0.5 * Math.sin(t * (1.5 + (i % 5) * 0.4) + i * 2.3);
        if (q > 0.85) { ctx.globalAlpha = (q - 0.85) * 5; ctx.drawImage(AMB.sparkG, (x | 0) - 2, (y | 0) - 2); ctx.fillStyle = '#fff6d0'; ctx.fillRect(x | 0, y | 0, 1, 1); }
        else { ctx.globalAlpha = 0.18 + q * 0.3; ctx.fillStyle = '#ffd86a'; ctx.fillRect(x | 0, y | 0, 1, 1); }
      }
      for (i = 0; i < 3; i++) { // Zigarrendunst
        x = fract(i * 0.41 + t * 0.006 - pxo / vw * 0.6) * (vw + 100) - 50; y = fract(i * 0.53 - t * 0.004 - pyo / vh * 0.6) * vh;
        ctx.globalAlpha = 0.55; ctx.drawImage(AMB.warm, Math.round(x - 26), Math.round(y - 26));
      }
    } else { // Flughafen
      for (i = 0; i < 20; i++) { // Staub / Kerosin-Schwebeteilchen
        x = fract(i * 0.6180339 + t * 0.004 * (1 + (i % 3)) - pxo / vw) * vw; y = fract(i * 0.381966 + t * 0.003 - pyo / vh) * vh;
        ctx.globalAlpha = 0.18 + 0.18 * Math.sin(t * 1.3 + i); ctx.fillStyle = i % 3 ? '#c8d8ff' : '#ffe08a'; ctx.fillRect(x | 0, y | 0, 1, 1);
      }
      // startendes Flugzeug zieht als Schatten über die Szene (alle ~28 s, 6 s lang)
      var per = 28, k = Math.floor(t / per), ph = (t - k * per) / 6;
      if (ph < 1) {
        var hh = hash2(k, 99), fromL = hh & 1, sx = fromL ? -230 + ph * (vw + 460) : vw + 230 - ph * (vw + 460);
        var sy2 = vh * (0.15 + ((hh >>> 3) % 50) / 100) - ph * 40 - camY * 0.05;
        ctx.globalAlpha = 0.2 * Math.sin(ph * Math.PI);
        if (fromL) ctx.drawImage(AMB.shadow, Math.round(sx - 108), Math.round(sy2 - 84));
        else { ctx.save(); ctx.translate(Math.round(sx), Math.round(sy2)); ctx.scale(-1, 1); ctx.drawImage(AMB.shadow, -108, -84); ctx.restore(); }
        ctx.globalAlpha = Math.sin(ph * Math.PI);
        var blink = Math.floor(t * 3) & 1, dx = fromL ? 1 : -1;
        ctx.fillStyle = '#ff3355'; ctx.fillRect(Math.round(sx - dx * 45), Math.round(sy2 - 75), 2, 2);
        ctx.fillStyle = '#3dff7a'; ctx.fillRect(Math.round(sx - dx * 45), Math.round(sy2 + 75), 2, 2);
        if (blink) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(sx - dx * 102), Math.round(sy2), 2, 2); }
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      var sa = Math.sin(t * 0.21); // ferner Suchscheinwerfer
      beam(ctx, vw * 0.5 + sa * vw * 0.6, vh + 40, -Math.PI * 0.5 + sa * 0.5, vh * 1.6, 0.07, 'rgba(200,220,255,', 0.025);
    }
    ctx.globalAlpha = prevA; ctx.globalCompositeOperation = prevOp;
  }
  SPR.drawAmbient = function (ctx, vw, vh, t, mapId, camX, camY) {
    try { drawAmbient(ctx, vw, vh, t, mapId, camX, camY); } catch (err) { try { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } catch (e2) { /* egal */ } }
  };
  function laneHit(y0, y1) { var m = ((y0 - (LANE_OFF - 78)) % LANE + LANE) % LANE; return m < 156 || m > LANE - (y1 - y0); }


  /* ================================================================== *
   * Kyra (3. spielbarer Charakter): blonde Kämpferin mit Kampfhammer
   * - 'kyra' 14x20, 4 Lauf-Frames (Blick rechts), Hammer zeichnet das Spiel ('kyra_hammer', Griff unten)
   * - SPR.portraitKyra / SPR.backKyra 48x64, Icon 'hammer'
   * ================================================================== */
  var KY_H = '#ffd45e', KY_HS = '#c8962e', KY_HH = '#fff2b4', KY_SK = '#f4c8a2', KY_SKS = '#c98e6a', KY_SKH = '#ffe2c8',
    KY_TOP = '#f2f4fc', KY_TOPS = '#b8c0d8', KY_JN = '#1f3c80', KY_JND = '#13285a', KY_JNH = '#3a64b4', KY_BT = '#18141e', KY_BTH = '#3a3448',
    KY_EYE = '#2a9cff', KY_STEEL = '#5a6278', KY_STEELD = '#2c3040', KY_STEELH = '#b4bed4', KY_WOOD = '#4a2e1c', KY_WOODH = '#7a5034';
  function kyraF(f) {
    var c = mk(14, 20), p = painter(gx(c)), R = p.R, P = p.P, b = f & 1, near = f === 0 ? 1 : (f === 2 ? -1 : 0);
    function u(v) { return v + b; }
    // Pferdeschwanz (weht nach hinten, schwingt pro Frame)
    var sw = f === 0 ? 0 : f === 2 ? 1 : (f === 1 ? 0 : 1);
    R(3, u(2), 2, 2, KY_H); R(2 - sw, u(3), 2, 2, KY_H); R(1 - sw, u(5), 2, 2, KY_HS); P(1 - sw, u(7), KY_HS); P(2, u(3), KY_HH);
    P(4, u(2), '#9fe8ff');                                                        // Haargummi (Eis-Kristall, Runde 15: Eiskönigin)
    R(3, u(8), 1, 5, '#bfe8ff'); R(2, u(10), 1, 4, '#8fd0f4'); P(2, u(14), '#d8f4ff'); P(3, u(13), '#6ab8e8'); // kurzer Frost-Umhang (Runde 15)
    // hinterer Arm
    if (near === -1) { R(3, u(9), 2, 3, KY_SK); P(3, u(12), KY_SKS); }
    else R(4, u(9), 1, 3, KY_SKS);
    // Beine (dunkle Jeans) + Stiefel
    var h0 = 14 + b;
    R(4, h0, 7, 1, KY_JN); P(4, h0, KY_JND);
    if (near === 1) {
      R(4, 15, 2, 1, KY_JND); R(3, 16, 2, 1, KY_JND); P(3, 17, KY_JND); R(1, 18, 3, 1, KY_BT); P(2, 17, KY_BT);
      R(7, 15, 3, 1, KY_JN); R(8, 16, 3, 1, KY_JN); R(9, 17, 2, 1, KY_JN); P(10, 16, KY_JNH); P(10, 17, KY_JNH);
      R(9, 18, 4, 1, KY_BT); P(12, 18, KY_BTH);
    } else if (near === -1) {
      R(7, 15, 3, 1, KY_JND); R(8, 16, 3, 1, KY_JND); R(9, 17, 2, 1, KY_JND); R(9, 18, 4, 1, KY_BT);
      R(4, 15, 3, 1, KY_JN); R(3, 16, 3, 1, KY_JN); R(2, 17, 2, 1, KY_JN); P(5, 15, KY_JNH); P(4, 16, KY_JNH);
      R(1, 18, 3, 1, KY_BT); P(3, 18, KY_BTH);
    } else if (f === 1) {
      R(5, 16, 2, 1, KY_JND); R(3, 17, 3, 1, KY_BT);
      R(7, 16, 3, 1, KY_JN); R(7, 17, 3, 1, KY_JN); P(9, 16, KY_JNH); P(9, 17, KY_JNH); R(7, 18, 5, 1, KY_BT); P(11, 18, KY_BTH);
    } else {
      R(5, 16, 2, 2, KY_JND); R(4, 18, 4, 1, KY_BT);
      R(7, 16, 3, 1, KY_JN); P(9, 16, KY_JNH); R(8, 17, 4, 1, KY_BT); P(11, 17, KY_BTH);
    }
    // Hüfte: Gürtel mit Neon-Schnalle
    R(4, u(13), 7, 1, KY_JN); R(4, u(13), 7, 1, '#20182a'); P(8, u(13), CY);
    // Rumpf: weißes Top (bauchfrei), schmale Taille
    R(5, u(8), 5, 4, KY_TOP); R(4, u(9), 1, 2, KY_TOPS); R(5, u(11), 5, 1, KY_TOPS);
    P(9, u(8), '#ffffff'); P(8, u(9), '#ffffff');
    R(5, u(12), 5, 1, KY_SK); P(7, u(12), KY_SKS);                                // Bauch
    P(7, u(9), '#7ac8f0'); P(6, u(10), '#7ac8f0'); P(8, u(10), '#7ac8f0'); P(7, u(11), '#7ac8f0'); P(7, u(10), '#d8f4ff'); // Schneeflocke auf dem Top (Runde 15)
    P(9, u(8), '#d8f4ff');                                                        // Reif an der Schulter
    // Hals + Kopf (Blick rechts)
    R(7, u(7), 2, 1, KY_SKS);
    R(6, u(2), 5, 5, KY_SK); P(11, u(4), KY_SK); R(10, u(6), 1, 1, KY_SKS);
    P(9, u(5), KY_EYE); P(10, u(5), KY_SK); P(9, u(4), '#8a5a1e');                  // blaues Auge (Zeile 5, Spalte 9), Braue
    P(10, u(6), '#d0566a');                                                       // Lippen
    // Haare: Pony + Oberkopf
    R(5, u(0), 5, 1, KY_H); R(4, u(1), 7, 2, KY_H); R(5, u(2), 2, 3, KY_H); P(10, u(2), KY_H); P(11, u(2), KY_HS);
    R(6, u(0), 3, 1, KY_HH); P(7, u(1), KY_HH); P(5, u(4), KY_HS); P(6, u(5), KY_HS);
    // vorderer Arm (hält den Hammer, Hand bei x 10–11 / y 11)
    if (near === -1) { R(9, u(9), 2, 2, KY_SK); R(10, u(11), 2, 1, KY_SK); P(11, u(11), KY_SKH); }
    else { R(9, u(9), 2, 2, KY_SK); R(10, u(10), 2, 2, KY_SK); P(11, u(10), KY_SKH); P(10, u(11), KY_SKS); }
    return outline(c);
  }
  function kyraHammer() { // 9x18, Griff unten (Drehpunkt ~ (4,16)), Kopf oben
    var c = mk(9, 18), p = painter(gx(c)), R = p.R, P = p.P;
    R(4, 5, 2, 12, KY_WOOD); R(4, 5, 1, 12, KY_WOODH);
    for (var y = 11; y < 17; y += 2) R(4, y, 2, 1, '#1a1420');                   // Griffband
    P(4, 17, '#2c3040'); P(5, 17, '#2c3040');
    R(0, 0, 9, 6, KY_STEEL); R(0, 0, 9, 1, KY_STEELH); R(0, 5, 9, 1, KY_STEELD); R(0, 0, 1, 6, KY_STEELH); R(8, 0, 1, 6, KY_STEELD);
    R(1, 2, 7, 2, '#00b8ff'); R(2, 2, 5, 1, '#9ae6ff');                          // Neon-Band
    P(4, 3, '#ffffff');
    return outline(c);
  }
  function buildPortraitKyra() {
    var c = mk(48, 64), g = gx(c), f = mk(48, 64), fg = gx(f), q = painter(fg), R = q.R, P = q.P, L = q.L, E = q.E, x, y, i;
    // Hammerstiel über der rechten Schulter, Kopf oben rechts
    for (i = 0; i < 34; i++) { var hx = 34 + Math.round(i * 0.26), hy = 62 - i; P(hx, hy, KY_WOOD); P(hx + 1, hy, KY_WOODH); }
    R(36, 22, 2, 8, '#1a1420');
    R(33, 16, 14, 9, KY_STEEL); R(33, 16, 14, 1, KY_STEELH); R(33, 24, 14, 1, KY_STEELD); R(33, 16, 1, 9, KY_STEELH);
    R(34, 19, 12, 3, '#00b8ff'); R(35, 19, 10, 1, '#9ae6ff'); P(40, 20, '#ffffff');
    // Haare hinten (lang, Pferdeschwanz fällt über die linke Schulter)
    E(23, 24, 12, 13, KY_HS); E(11, 40, 4, 10, KY_H); E(10, 46, 3, 7, KY_HS); R(9, 30, 5, 10, KY_H);
    // Körper: weißes Top, Schultern
    E(24, 52, 17, 8, KY_SK); R(7, 52, 34, 12, KY_SK);
    E(24, 57, 13, 9, KY_TOP); R(11, 55, 26, 9, KY_TOP);
    L(11, 55, 15, 50, KY_TOP); L(37, 55, 33, 50, KY_TOP); L(12, 55, 15, 51, KY_TOP); L(36, 55, 33, 51, KY_TOP);   // Träger
    R(11, 62, 26, 2, KY_TOPS); L(18, 56, 30, 56, KY_TOPS); P(24, 58, '#ffffff');
    L(20, 59, 23, 57, '#2a9cff'); L(23, 57, 22, 60, '#2a9cff'); L(22, 60, 26, 58, '#2a9cff');   // Neon-Blitz-Print
    R(7, 58, 3, 6, KY_SKS); R(38, 58, 3, 6, KY_SKS);
    // Hals
    R(20, 38, 9, 12, KY_SKS); R(21, 38, 7, 10, KY_SK);
    // Kopf
    E(24, 25, 9, 11, KY_SK); R(16, 22, 17, 8, KY_SK); E(20, 26, 2.5, 6, KY_SKH);
    E(24, 34, 6, 3, KY_SK);
    // Augen (blau), Brauen, Nase, Mund
    R(18, 25, 4, 2, '#ffffff'); R(27, 25, 4, 2, '#ffffff'); R(19, 25, 2, 2, KY_EYE); R(28, 25, 2, 2, KY_EYE); P(19, 25, '#9ae0ff'); P(28, 25, '#9ae0ff');
    L(17, 24, 21, 23, '#3a2410'); L(17, 24, 22, 24, '#3a2410'); L(27, 23, 31, 24, '#3a2410'); L(27, 24, 31, 24, '#3a2410');
    L(17, 22, 21, 21, '#a07028'); L(27, 21, 31, 22, '#a07028');
    P(24, 28, KY_SKS); P(24, 29, KY_SKS); P(25, 30, KY_SKS);
    R(21, 33, 6, 1, '#c84a60'); R(22, 34, 4, 1, '#e86a80'); P(27, 32, '#c84a60');  // schiefes Grinsen
    P(18, 30, '#ff9aa8'); P(30, 30, '#ff9aa8');                                   // Wangen
    // Haare vorn: Pony + seitliche Strähnen
    E(24, 16, 11, 6, KY_H); R(14, 16, 21, 4, KY_H);
    for (x = 14; x < 34; x++) { var l = 19 + ((x * 5) % 4) + (x < 20 ? 2 : 0); for (y = 19; y < l; y++) P(x, y, (x + y) & 1 ? KY_H : KY_HS); }
    R(14, 18, 3, 16, KY_H); R(32, 18, 3, 13, KY_H); R(14, 26, 2, 10, KY_HS); P(33, 30, KY_HS);
    E(21, 13, 5, 2, KY_HH); L(16, 17, 30, 14, KY_HH);
    R(11, 14, 3, 3, '#ff2bd6'); P(12, 15, '#ffd0f4');                            // Neon-Haargummi
    rimLight(f, 24, MG, CY, 8);
    g.drawImage(f, 0, 0);
    var pp = painter(g);
    pp.P(40, 13, '#ffffff'); pp.P(44, 14, CY); pp.P(46, 12, '#9ae6ff'); pp.P(3, 4, WH); pp.P(5, 9, CY); pp.P(43, 26, '#9ae6ff');
    outline(c);
    return c;
  }
  function buildBackKyra() {
    var c = mk(48, 64), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, x, y, i;
    // Hammer quer über dem Rücken (Kopf links oben, Stiel nach rechts unten)
    for (i = 0; i < 40; i++) { var hx = 8 + i, hy = 30 + Math.round(i * 0.62); if (hy < 64) { P(hx, hy, KY_WOOD); P(hx, hy + 1, KY_WOODH); } }
    // Schultern + Rücken (weißes Top mit Neon-Emblem)
    E(24, 46, 17, 7, KY_SK); R(6, 46, 36, 18, KY_SK);
    R(0, 50, 7, 14, KY_SK); R(41, 50, 7, 14, KY_SK); R(0, 50, 2, 14, KY_SKS); R(46, 50, 2, 14, KY_SKS);
    E(24, 52, 13, 6, KY_TOP); R(11, 50, 26, 12, KY_TOP); L(13, 50, 16, 44, KY_TOP); L(35, 50, 32, 44, KY_TOP);
    R(11, 61, 26, 1, KY_TOPS); R(11, 50, 1, 11, KY_TOPS); R(36, 50, 1, 11, KY_TOPS);
    R(12, 62, 24, 2, KY_SK);                                                      // Rücken-Haut über der Jeans
    R(4, 63, 40, 1, KY_JN);
    // Emblem: Hammer mit Blitz in einem Ring (Neon)
    var cx = 24, cy = 55;
    p.O(cx, cy, 6, 6, '#2a9cff'); R(cx - 3, cy - 3, 7, 3, '#00b8ff'); R(cx, cy, 1, 4, '#00b8ff'); P(cx, cy - 2, '#ffffff');
    L(cx + 4, cy - 6, cx + 2, cy - 2, MG); L(cx + 2, cy - 2, cx + 5, cy - 2, MG); L(cx + 5, cy - 2, cx + 3, cy + 2, MG);
    // Hals + Kopf von hinten
    R(20, 34, 9, 12, KY_SKS); R(21, 34, 7, 10, KY_SK);
    R(14, 20, 2, 5, KY_SKS); R(33, 20, 2, 5, KY_SKS);
    E(24, 21, 10, 11, KY_H); E(22, 16, 5, 3, KY_HH);
    for (y = 12; y < 32; y++) for (x = 15; x < 34; x++) if (((x * 3 + y) % 7) === 0) P(x, y, KY_HS);
    // Pferdeschwanz mittig nach unten
    R(22, 28, 5, 3, '#ff2bd6'); P(24, 29, '#ffd0f4');
    E(24.5, 38, 4, 7, KY_H); E(24.5, 45, 3, 5, KY_HS); P(24, 50, KY_HS); L(23, 33, 23, 44, KY_HH);
    // Hammerkopf links oben (über die Schulter ragend)
    R(1, 22, 13, 10, KY_STEEL); R(1, 22, 13, 1, KY_STEELH); R(1, 31, 13, 1, KY_STEELD); R(1, 22, 1, 10, KY_STEELH);
    R(2, 25, 11, 3, '#00b8ff'); R(3, 25, 9, 1, '#9ae6ff'); P(7, 26, '#ffffff');
    // Funken
    P(2, 18, '#ffffff'); P(15, 20, CY); P(44, 40, '#9ae6ff'); P(46, 8, WH);
    outline(c);
    return c;
  }
  function kyraIcon() {
    var c = mk(16, 16), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    for (var i = 0; i < 9; i++) { P(4 + i, 15 - i, KY_WOOD); P(5 + i, 15 - i, KY_WOODH); }   // Stiel diagonal
    R(1, 2, 9, 6, KY_STEEL); R(1, 2, 9, 1, KY_STEELH); R(1, 7, 9, 1, KY_STEELD);
    R(2, 4, 7, 2, '#00b8ff'); R(3, 4, 5, 1, '#9ae6ff');
    L(12, 1, 10, 5, YE); L(10, 5, 13, 5, YE); L(13, 5, 11, 9, YE);
    P(14, 11, CY); P(0, 12, CY); P(13, 14, '#ffffff');
    return outline(c);
  }
  safe(function () {
    var fr = [0, 1, 2, 3].map(function (f) { return shadeSpr(kyraF(f), { ra: 0.4 }); });
    reg('kyra', fr);
  });
  safe(function () { reg('kyra_hammer', [kyraHammer()]); });
  /* ---- Kyra: Karatekick-Posen (Ulti Teil 2) · 'kyra_kick' 30x22, Blick rechts, Hüfte bei (15,14)
   *  Frame 0 = Kammer (Knie hoch), 1 = gestreckter fliegender Seittritt, 2 = Landung (tiefe Hocke) ---- */
  function kyraKickF(f) {
    var c = mk(30, 22), p = painter(gx(c)), R = p.R, P = p.P, L = p.L;
    function TL(x0, y0, x1, y1, w, col) { for (var k = 0; k < w; k++) L(x0, y0 + k, x1, y1 + k, col); }
    function head(hx, hy, shout) { // Gesicht 5x5 ab (hx, hy), Blick rechts
      R(hx, hy, 5, 5, KY_SK); P(hx + 5, hy + 2, KY_SK); P(hx + 4, hy + 4, KY_SKS);
      P(hx + 3, hy + 3, KY_EYE); P(hx + 3, hy + 2, '#3a2410'); P(hx + 4, hy + 2, '#3a2410');             // Auge + zornige Braue
      if (shout) { R(hx + 3, hy + 5, 2, 1, '#7a1a2a'); P(hx + 4, hy + 5, '#d0566a'); } else P(hx + 4, hy + 4, '#d0566a');
      R(hx, hy - 2, 5, 1, KY_H); R(hx - 1, hy - 1, 7, 2, KY_H); R(hx - 1, hy, 2, 3, KY_H); P(hx + 5, hy, KY_HS);
      R(hx + 1, hy - 2, 3, 1, KY_HH); P(hx + 2, hy - 1, KY_HH); P(hx - 1, hy + 2, KY_HS);
      P(hx - 2, hy, '#ff2bd6');                                                                         // Neon-Haargummi
    }
    if (f === 0) { // Kammer: Knie bis zur Brust, Fäuste in Deckung
      R(8, 3, 3, 2, KY_H); R(5, 4, 4, 2, KY_H); R(3, 5, 3, 1, KY_HS); P(2, 6, KY_HS);                  // Pferdeschwanz weht
      R(11, 9, 1, 3, KY_SKS); P(11, 12, KY_SKS);                                                         // hinterer Arm
      R(12, 14, 2, 5, KY_JND); P(13, 15, KY_JN); R(11, 19, 4, 2, KY_BT); P(14, 19, KY_BTH);              // Standbein
      R(12, 8, 5, 4, KY_TOP); R(12, 11, 5, 1, KY_TOPS); P(16, 8, '#ffffff'); P(13, 9, '#2a9cff'); P(14, 10, '#2a9cff');
      R(12, 12, 5, 1, KY_SK); R(12, 13, 5, 1, '#20182a'); P(15, 13, CY);                                // Bauch + Gürtel
      R(14, 7, 2, 1, KY_SKS); head(13, 2, false);
      TL(15, 13, 20, 10, 3, KY_JN); P(19, 10, KY_JNH); P(20, 10, KY_JNH);                                 // Oberschenkel hoch
      TL(20, 11, 18, 15, 2, KY_JN); P(21, 11, KY_JND);                                                   // Unterschenkel zurückgefaltet
      R(16, 16, 4, 2, KY_BT); P(19, 16, KY_BTH);                                                         // Stiefel
      R(16, 9, 2, 2, KY_SK); R(18, 7, 2, 2, KY_SK); P(19, 7, KY_SKH);                                    // vordere Faust vor dem Kinn
    } else if (f === 1) { // fliegender Seittritt: Körper nach hinten gelehnt, Bein voll gestreckt
      R(3, 5, 4, 2, KY_H); R(0, 6, 4, 1, KY_H); R(0, 7, 3, 1, KY_HS);                                    // Pferdeschwanz fliegt nach hinten
      TL(9, 11, 4, 13, 2, KY_SK); R(2, 13, 2, 2, KY_SKS); P(2, 13, KY_SK);                               // hinterer Arm ausgestreckt nach hinten
      TL(12, 15, 10, 18, 2, KY_JND); TL(10, 18, 13, 19, 2, KY_JND); R(13, 18, 3, 3, KY_BT);              // hinteres Bein angezogen
      R(9, 9, 5, 4, KY_TOP); R(10, 8, 3, 1, KY_TOP); R(9, 12, 5, 1, KY_TOPS); P(12, 9, '#ffffff'); P(10, 10, '#2a9cff'); P(11, 11, '#2a9cff');
      R(10, 13, 5, 1, KY_SK); R(11, 14, 5, 1, '#20182a'); P(14, 14, CY);
      R(10, 7, 2, 1, KY_SKS); head(8, 3, true);
      R(14, 12, 10, 3, KY_JN); R(14, 12, 10, 1, KY_JNH); R(14, 14, 10, 1, KY_JND);                       // Trittbein gestreckt
      R(24, 11, 4, 4, KY_BT); R(28, 12, 1, 3, KY_BT); R(24, 11, 4, 1, KY_BTH); P(28, 12, '#ffffff');     // Stiefel, Ferse vorn
      R(13, 9, 2, 2, KY_SK); R(14, 8, 2, 1, KY_SK); P(15, 8, KY_SKH);                                    // vordere Faust an der Brust
    } else { // Landung: tiefe Hocke, eine Hand am Boden
      R(8, 7, 3, 2, KY_H); R(5, 8, 3, 1, KY_H); R(4, 9, 2, 1, KY_HS);
      TL(12, 13, 9, 18, 2, KY_SK); R(8, 19, 3, 1, KY_SKS);                                               // Hand stützt am Boden
      TL(13, 16, 7, 20, 2, KY_JND); R(4, 20, 4, 2, KY_BT);                                               // hinteres Bein weit gestreckt
      R(12, 11, 5, 4, KY_TOP); R(12, 14, 5, 1, KY_TOPS); P(16, 11, '#ffffff'); P(13, 12, '#2a9cff'); P(14, 13, '#2a9cff');
      R(12, 15, 5, 1, '#20182a'); P(15, 15, CY);
      R(14, 10, 2, 1, KY_SKS); head(13, 5, false);
      TL(15, 16, 19, 16, 2, KY_JN); TL(19, 17, 20, 20, 2, KY_JN); P(18, 16, KY_JNH); R(19, 20, 4, 2, KY_BT); P(22, 20, KY_BTH); // vorderes Bein gebeugt
      R(16, 12, 2, 2, KY_SK); R(18, 10, 2, 2, KY_SK); P(19, 10, KY_SKH);                                 // Faust oben
    }
    return outline(c);
  }
  function buildKyraKickPor() { // Cut-in-Bild „KARATEKICK!": Kyra im fliegenden Seittritt, 64x44, doppelt so fein wie das Spiel-Sprite
    var c = mk(64, 44), g = gx(c), src = kyraKickF(1), p = painter(g), R = p.R, P = p.P, L = p.L, i;
    for (i = 0; i < 9; i++) { var ly = 6 + i * 4; R(0, ly, 10 + ((i * 7) % 5) * 3, 1, i % 2 ? '#2a9cff' : '#9ae6ff'); } // Speed-Lines hinter ihr
    g.imageSmoothingEnabled = false; g.drawImage(src, 2, 0, 60, 44);
    // Details in doppelter Auflösung: großes Auge, Kiai-Schrei, Haar-Glanz, Muskel-Linie am Bein
    R(24, 13, 3, 2, '#ffffff'); R(25, 13, 2, 2, KY_EYE); P(26, 13, '#9ae0ff'); L(23, 11, 27, 12, '#3a2410');
    R(25, 17, 4, 3, '#5a0a1a'); R(26, 18, 2, 1, '#ff6a80'); P(25, 17, '#ffffff'); P(28, 17, '#ffffff');
    L(18, 4, 26, 3, KY_HH); L(8, 12, 14, 11, KY_HH);
    L(32, 25, 48, 25, KY_JNH); L(34, 29, 47, 29, KY_JND);
    // Treffer-Stern an der Ferse
    var fx = 59, fy = 27;
    L(fx - 4, fy, fx + 4, fy, '#ffffff'); L(fx, fy - 6, fx, fy + 6, '#ffffff'); L(fx - 3, fy - 3, fx + 3, fy + 3, CY); L(fx - 3, fy + 3, fx + 3, fy - 3, CY);
    P(fx, fy, '#ffffff'); P(fx + 2, fy - 8, '#9ae6ff'); P(fx - 2, fy + 8, MG);
    rimLight(c, 30, MG, CY, 4);
    return c;
  }
  safe(function () { reg('kyra_kick', [0, 1, 2].map(function (f) { return shadeSpr(kyraKickF(f), { ra: 0.4 }); })); });
  SPR.portraitKyraKick = safe(buildKyraKickPor, mk(64, 44));
  ICONS.hammer = safe(kyraIcon, PLACEHOLDER);
  SPR.portraitKyra = safe(buildPortraitKyra, mk(48, 64));
  SPR.backKyra = safe(buildBackKyra, mk(48, 64));
  SPR.beat = null; // optional: Spiel darf den Beat-Zähler setzen (Disco-Puls), sonst 124 BPM aus t
  /* ---------- Runde 13: Icons für Charakter-Perks und charakter-eigene Legendäre ---------- */
  function r13Icon(id) {
    var c = mk(16, 16), g = gx(c), p = painter(g), R = p.R, P = p.P, L = p.L, E = p.E, i;
    var K = '#0a0414';
    switch (id) {
      case 'rabe': // Raben-Instinkt: Rabenkopf mit Neon-Auge, Feder
        E(8, 8, 6, 5.5, '#141024'); E(7, 7, 4.5, 4, '#221a3a');
        L(11, 7, 15, 9, '#3a3050'); L(11, 8, 14, 9, '#ffd84a'); P(15, 9, '#fff6c8');
        R(9, 5, 2, 2, '#00f0ff'); P(9, 5, '#ffffff');
        L(2, 12, 6, 6, '#ff2bd6'); L(3, 13, 7, 7, '#7a1a6a'); L(1, 14, 3, 12, '#ff2bd6');
        P(4, 3, '#00f0ff'); P(13, 13, '#ff2bd6');
        break;
      case 'kuro': // Kurohane: schwarze Klinge mit Magenta-Schneide, Feder am Griff
        for (i = 0; i < 10; i++) { P(4 + i, 11 - i, '#1a1428'); P(5 + i, 11 - i, '#ff2bd6'); }
        for (i = 0; i < 10; i += 3) P(5 + i, 10 - i, '#ffffff');
        P(14, 1, '#00f0ff'); P(15, 0, '#ffffff');
        R(2, 11, 3, 3, '#00f0ff'); P(3, 12, '#ffffff');
        L(0, 15, 2, 13, '#2a2040'); P(1, 14, '#ff2bd6');
        L(6, 13, 10, 15, '#2a1a3a'); L(7, 13, 10, 14, '#00f0ff');
        break;
      case 'leucht': // Leuchtturm-Herz: Leuchtturm mit Herz-Licht und Strahlen
        R(6, 6, 4, 9, '#e8e0d0'); R(6, 8, 4, 2, '#d03030'); R(6, 12, 4, 2, '#d03030'); R(5, 14, 6, 2, '#5a4a3a');
        R(6, 3, 4, 3, '#3a3050'); P(7, 4, '#ffd84a'); P(8, 4, '#ffd84a'); P(7, 5, '#ff6a80'); P(8, 5, '#ff6a80');
        R(7, 2, 2, 1, '#8a7a6a');
        L(10, 4, 15, 2, '#ffe9a0'); L(10, 5, 15, 6, '#ffc23c'); L(5, 4, 0, 2, '#ffe9a0'); L(5, 5, 0, 6, '#ffc23c');
        break;
      case 'flut': // Sturmflut-Fäuste: goldene Faust über einer Welle, Blitz
        E(8, 13, 7, 2.6, '#1a4a8a'); L(1, 12, 15, 12, '#9ae6ff'); P(3, 11, '#ffffff'); P(11, 11, '#ffffff');
        R(5, 4, 7, 6, '#2a1408'); R(6, 5, 5, 4, '#ffc23c'); R(6, 5, 5, 1, '#fff0b0'); P(7, 7, '#b0781a'); P(9, 7, '#b0781a'); R(4, 6, 1, 3, '#2a1408'); R(5, 6, 1, 2, '#e8b088');
        L(13, 1, 11, 4, '#e8f8ff'); L(11, 4, 13, 5, '#e8f8ff'); L(13, 5, 11, 8, '#9ae6ff');
        break;
      case 'kampf': // Kampfgeist: geballte Faust mit Stirnband-Bändern, eisblaue Funken
        R(4, 5, 8, 7, K); R(5, 6, 6, 5, '#f0c8a0'); R(5, 6, 6, 1, '#ffe6cc'); P(7, 8, '#b08060'); P(9, 8, '#b08060');
        R(4, 12, 8, 2, '#2a9cff'); L(11, 13, 15, 15, '#2a9cff'); L(11, 12, 15, 11, '#9ae6ff');
        P(2, 3, '#9ae6ff'); P(13, 3, '#ffffff'); P(14, 7, '#9ae6ff'); P(1, 9, '#ffffff');
        break;
      case 'himmel': // Himmelsbrecher: Hammer mit Blitz aus einer Wolke
        E(8, 2.5, 6, 2.2, '#3a4a6a'); E(7, 2, 4, 1.5, '#5a6a8a');
        L(8, 4, 6, 7, '#e8f8ff'); L(6, 7, 9, 7, '#e8f8ff'); L(9, 7, 7, 10, '#9ae6ff');
        R(3, 9, 10, 4, K); R(4, 10, 8, 2, '#7ad0ff'); R(4, 10, 8, 1, '#e8f8ff');
        R(7, 13, 2, 3, '#5a3a20');
        P(2, 8, '#2a9cff'); P(14, 12, '#2a9cff');
        break;
    }
    return c;
  }
  ['rabe', 'kuro', 'leucht', 'flut', 'kampf', 'himmel'].forEach(function (id) { ICONS[id] = safe(function () { return r13Icon(id); }, PLACEHOLDER); });
  /* ---------- Runde 11: Fernkampf-Gegner (Drohnen-Schütze, Scharfschütze) ---------- */
  function rGunF(f) { // Wach-Drohne 15x12: Untertassen-Rumpf, Kamera-Auge, Unterlauf-Kanone, Rotoren
    var c = mk(15, 12), p = painter(gx(c)), R = p.R, P = p.P, E = p.E;
    if (f) { R(0, 0, 6, 1, '#9aa4b8'); R(9, 0, 6, 1, '#9aa4b8'); } else { R(1, 0, 4, 1, '#c8d0e0'); R(10, 0, 4, 1, '#c8d0e0'); }
    P(3, 1, '#5a6070'); P(11, 1, '#5a6070'); R(3, 2, 9, 1, '#2a2e3a');
    E(7.5, 5, 6, 2.6, '#3a4256'); R(2, 4, 11, 2, '#566078'); R(3, 3, 9, 1, '#7a86a0'); R(2, 6, 11, 1, '#1e2230');
    P(4, 3, '#c8d4ec'); P(5, 3, '#e8eef8');
    E(7.5, 4.6, 1.9, 1.6, '#0a0e18'); P(7, 4, CY); P(8, 4, '#9af8ff'); P(7, 5, '#00a8c0');
    R(1, 5, 1, 1, MG); R(13, 5, 1, 1, MG);
    R(6, 7, 3, 2, '#262a36'); R(7, 9, 1, 2, '#3a3e4a'); R(6, 11, 3, 1, f ? '#ffd0f8' : MG);
    if (f) { P(5, 11, MG); P(9, 11, MG); }
    return outline(c);
  }
  function rSnipF(f) { // Scharfschütze 16x17: Kapuze, rotes Zielfernrohr-Auge, langes Gewehr
    var c = mk(16, 17), p = painter(gx(c)), R = p.R, P = p.P, E = p.E;
    var cl = '#2a2438', clD = '#17121f', clH = '#463c5e';
    E(5, 4, 3.4, 3.6, cl); R(2, 4, 6, 4, cl); R(3, 2, 4, 1, clH);               // Kapuze
    R(4, 4, 3, 3, '#0a0810'); P(5, 5, '#ff2650'); P(6, 5, '#ffb0c0'); P(4, 5, '#a01030'); // Visier
    R(2, 8, 7, 5, cl); R(2, 8, 1, 5, clH); R(7, 9, 2, 4, clD); R(3, 10, 5, 1, '#3a3050');
    P(4, 9, '#ff2650'); P(5, 11, CY);
    R(2, 13, 2, 3, clD); R(6, 13, 2, 3, clD); R(f ? 1 : 2, 16, 3, 1, '#0a0810'); R(f ? 6 : 5, 16, 3, 1, '#0a0810');
    R(4, 9, 12, 1, '#4a5064'); R(5, 10, 4, 1, '#2a2e3a'); R(8, 8, 3, 1, '#1a1e28');   // Gewehr + Zielfernrohr
    P(9, 7, '#ff2650'); P(10, 7, '#ff6080'); R(13, 8, 1, 1, '#6a7088');
    P(15, 9, f ? '#ffffff' : '#ff6080');
    R(3, 10, 2, 2, '#c8a080');                                                          // Hand
    return outline(c);
  }
  safe(function () { reg('r_gun', [rGunF(0), rGunF(1)]); mob4('r_gun'); });
  safe(function () { reg('r_snip', [rSnipF(0), rSnipF(1)]); mob4('r_snip'); });

  SPR.names = Object.keys(CACHE);

  SPR.ready = new Promise(function (resolve) {
    var done = false;
    function finish() { if (done) return; done = true; safe(buildBack); rebuildSkinBacks(); resolve(SPR); }
    try {
      var img = new Image();
      img.onload = function () {
        SPR.logo = img;
        logoPx = buildLogoPx(img);
        if (done) { safe(buildBack); rebuildSkinBacks(); }
        finish();
      };
      img.onerror = function () {
        SPR.logo = null;
        if (!logoPx) logoPx = fallbackBadge(LOGO_SZ);
        finish();
      };
      img.src = 'assets/logo.png';
      setTimeout(function () { if (!done) finish(); }, 4000);
    } catch (e) {
      logoPx = fallbackBadge(LOGO_SZ);
      finish();
    }
  });

  window.SPR = SPR;
})();
