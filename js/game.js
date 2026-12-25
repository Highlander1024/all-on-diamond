/* All on Diamond: Neon Survivors (10/24 SURVIVOR – Neon Terminal) · game.js
   Spiellogik, Rendering, Menüs. Erwartet window.AUD (audio.js) und window.SPR (sprites.js),
   laeuft aber auch ohne (No-op-Stubs / Platzhalter-Grafiken). */
(function () {
'use strict';
var W = window, D = document;
var noop = function () {};
/* Sprache (js/i18n.js): TX('deutscher Text') liefert den Text in der gewählten Sprache */
var I18 = W.I18N || { t: function (s) { return s; }, bind: noop, set: noop, on: noop, lang: function () { return 'de'; } }, TX = I18.t;

/* ======================= Schnittstellen-Stubs ======================= */
if (!W.AUD || typeof W.AUD !== 'object') W.AUD = {};
if (typeof W.AUD.init !== 'function') W.AUD.init = noop;
if (typeof W.AUD.setVol !== 'function') W.AUD.setVol = noop;
if (typeof W.AUD.music !== 'function') W.AUD.music = noop;
if (!W.AUD.sfx || typeof W.AUD.sfx !== 'object') W.AUD.sfx = {};
if (!W.SPR || typeof W.SPR !== 'object') W.SPR = {};

function sfx(n, a, b) {
  try { var f = W.AUD.sfx && W.AUD.sfx[n]; if (typeof f === 'function') f.call(W.AUD.sfx, a, b); } catch (e) {}
}
/* Runde 15: nicht charaktergebundene Waffen leiser + dumpfer (Hintergrund-Bus in audio.js); Orbital-Laser/Lanze noch leiser */
var BGW = { drone: .55, axt: .55, emp: .5, fluch: .5, nade: .5, chain: .5, donner: .55, laser: .35, lanze: .4, dagger: .55, dolch: .55,
  arrow: .55, club: .5, terror: .55, sling: .55, knife: .55, rapier: .55, stecher: .55 };
function sfxBg(k, n, a, b) { // k = Pegelfaktor (0..1); ohne Hintergrund-API normal abspielen
  try { var A = W.AUD; if (k && A && typeof A.sfxBg === 'function') A.sfxBg(k, n, a, b); else sfx(n, a, b); } catch (e) {}
}
function sfxS(n, a, b) { var k = BGW[SRC]; if (k) sfxBg(k, n, a, b); else sfx(n, a, b); } // nach der aktuellen Quelle (SRC)
var curMusic = null, audOn = false;
function music(m) {
  if (m === curMusic) return;
  curMusic = m;
  if (!audOn) return;
  try { W.AUD.music(m); } catch (e) {}
}
function audInit() {
  if (audOn) return;
  try { W.AUD.init(); audOn = true; applyVol(); if (curMusic) W.AUD.music(curMusic); } catch (e) {}
  audLP = null; audLowPower();
}
function applyVol() { try { W.AUD.setVol(save.vol[0] / 100, save.vol[1] / 100); } catch (e) {} }

/* ---- Sprite-Zugriff mit Platzhaltern ---- */
function mk(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
var PHS = {
  apu: [14, 20, '#20e8ff'], drone: [10, 8, '#3cf'], junkie: [9, 13, '#5f5'], cyborg: [10, 16, '#fa3'],
  bag: [12, 12, '#fe4'], tdrone: [11, 9, '#f4d'], mech: [18, 20, '#f45'], brute: [18, 26, '#c63'], koloss: [24, 22, '#c52'], hmech: [30, 32, '#d34'], great: [58, 15, '#a12'],
  dog: [13, 9, '#f92'], bomb: [9, 12, '#c17'], snake: [12, 10, '#3ac'], snakeS: [10, 8, '#35a'], spider: [15, 10, '#9f5'], ghost: [11, 15, '#9df'], android: [10, 17, '#f6b'], turret: [12, 14, '#c3c'],
  rb0: [22, 26, '#f92'], rb1: [24, 24, '#f3a'], rb2: [22, 26, '#fd3'], rb3: [28, 24, '#3cf'],
  bjorn0: [24, 26, '#f90'], bjorn1: [24, 26, '#f3d'], bjorn2: [24, 26, '#7f2'], bjorn3: [24, 26, '#f23'], bjorn4: [34, 36, '#3cf'], bjorn4r: [34, 36, '#f24'],
  book: [15, 11, '#3a6'], bookBig: [27, 17, '#3a6'], hdag: [13, 5, '#f14'],
  katana0: [27, 9, '#cde'], katana2: [27, 9, '#fd6'], katana3: [27, 9, '#a12'], saya0: [27, 9, '#213'], saya2: [27, 9, '#320'], saya3: [27, 9, '#200'],
  gem1: [4, 5, '#39f'], gem2: [5, 6, '#3f6'], gem3: [6, 8, '#f34'], heal: [9, 8, '#fff'], magnet: [9, 9, '#f33'], core: [10, 10, '#0ff'], chest: [14, 12, '#fc2']
};
var PHC = {};
function ph(name, white) {
  var k = name + (white ? '|w' : ''); if (PHC[k]) return PHC[k];
  var s = PHS[name] || [10, 10, '#f0f'], c = mk(s[0], s[1]), x = c.getContext('2d');
  x.fillStyle = white ? '#fff' : s[2]; x.fillRect(0, 0, s[0], s[1]);
  if (!white) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(1, 1, s[0] - 2, 1); x.fillStyle = '#fff'; x.fillRect(s[0] - 3, 2, 1, 1); }
  return (PHC[k] = c);
}
/* Runde 8: fehlende Sprites (Grafik-Agent arbeitet parallel) → eingefärbte Variante eines vorhandenen Sprites */
var HASC = {};
function hasSpr(name) {
  if (HASC[name] !== undefined) return HASC[name];
  var S = W.SPR, ok = false;
  try {
    if (S && typeof S.frames === 'function') ok = S.frames(name) > 0;
    else if (S && typeof S.get === 'function') { var a = S.get(name, 0, false, false), b = S.get('__kein_sprite__', 0, false, false); ok = !!a && a !== b && a.width > 0; }
  } catch (e) { ok = false; }
  return (HASC[name] = ok);
}
var SALIAS = {
  urek: ['apu', '#d07a3a'],
  k_drunk: ['junkie', '#ff6be0'], k_mic: ['tdrone', '#ffd84a'], k_shot: ['drone', '#ffe680'], k_groupie: ['android', '#ff9ad6'], k_stool: ['spider', '#c0803a'], k_bouncer: ['brute', '#6a4aff'],
  d_zombie: ['junkie', '#3affd0'], d_ball: ['tdrone', '#e8e8ff'], d_influ: ['android', '#ff3ad0'], d_fog: ['bag', '#a8a8d0'], d_roller: ['dog', '#3ad0ff'], d_bouncer: ['koloss', '#ff2bd6'],
  r_gun: ['tdrone', '#ff2bd6'], r_snip: ['android', '#ff2650'],
  c_chip: ['bag', '#ff2650'], c_dealer: ['cyborg', '#ffc21a'], c_slot: ['mech', '#ffd84a'], c_dice: ['bag', '#f4f4ff'], c_shark: ['dog', '#3a8aff'], c_vault: ['hmech', '#c8c8d8'],
  kb0: ['bjorn0', '#ff6be0'], kb1: ['bjorn1', '#b45aff'], kb2: ['bjorn2', '#ffc21a'], kb3: ['bjorn3', '#ff4a8a'], kb4: ['bjorn4', '#ff2bd6'],
  db0: ['bjorn0', '#3a6aff'], db1: ['bjorn1', '#f0f0ff'], db2: ['bjorn2', '#ff9a1a'], db3: ['bjorn3', '#3affd0'], db4: ['bjorn4', '#b45aff'],
  cb0: ['bjorn0', '#ffc21a'], cb1: ['bjorn1', '#ffe680'], cb2: ['bjorn2', '#ff2650'], cb3: ['bjorn3', '#3a3a5a'], cb4: ['bjorn4', '#e8c060'],
  rk0: ['rb0', '#ff6be0'], rk1: ['rb1', '#b45aff'], rk2: ['rb2', '#ff9ad6'], rk3: ['rb3', '#ffd84a'],
  rd0: ['rb0', '#a8a8d0'], rd1: ['rb1', '#3affd0'], rd2: ['rb2', '#3ad0ff'], rd3: ['rb3', '#f0f0ff'],
  rc0: ['rb0', '#3a8aff'], rc1: ['rb1', '#ffd84a'], rc2: ['rb2', '#ff2650'], rc3: ['rb3', '#e8c060']
};
var TINTC = {};
function tintSpr(name, f, flip, white) {
  var al = SALIAS[name], k = name + '|' + f + (flip ? 'f' : '') + (white ? 'w' : '');
  if (TINTC[k]) return TINTC[k];
  var src = sget(al[0], f, flip, white);
  if (white) return (TINTC[k] = src);
  var c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .55; x.fillStyle = al[1]; x.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = .35; x.globalCompositeOperation = 'source-atop'; x.drawImage(src, 0, 0);
  return (TINTC[k] = c);
}
function sget(name, f, flip, white) {
  var S = W.SPR;
  if (SALIAS[name] && !hasSpr(name)) { var fr = S && typeof S.frames === 'function' ? max(1, S.frames(SALIAS[name][0]) | 0) : 2; return tintSpr(name, ((f | 0) % fr + fr) % fr, !!flip, !!white); }
  if (S && typeof S.get === 'function') {
    try { var c = S.get(name, f | 0, !!flip, !!white); if (c && c.width > 0) return c; } catch (e) {}
  }
  return ph(name, white);
}
var ICONC = {};
var IALIAS = { fist: 'club', gravity: 'emp', thunder: 'donner', koffer: 'club', eiswand: 'hammer' };
function hasIcon(id) {
  var S = W.SPR; if (!S || typeof S.icon !== 'function') return false;
  try { var a = S.icon(id), b = S.icon('__kein_icon__'); return !!a && a !== b && a.width > 0; } catch (e) { return false; }
}
function sicon(id) {
  var S = W.SPR;
  if (IALIAS[id] && !hasIcon(id)) {
    if (ICONC[id]) return ICONC[id];
    var base = sicon(IALIAS[id]), ci = mk(16, 16), xi = ci.getContext('2d'); xi.drawImage(base, 0, 0);
    xi.globalCompositeOperation = 'source-atop'; xi.globalAlpha = .45; xi.fillStyle = id === 'fist' ? '#ffc21a' : id === 'gravity' ? '#b45aff' : '#9ad6ff'; xi.fillRect(0, 0, 16, 16);
    return (ICONC[id] = ci);
  }
  if (S && typeof S.icon === 'function') {
    try { var c = S.icon(id); if (c && c.width > 0) return c; } catch (e) {}
  }
  if (ICONC[id]) return ICONC[id];
  var c2 = mk(16, 16), x = c2.getContext('2d');
  x.fillStyle = '#1a0f2e'; x.fillRect(0, 0, 16, 16); x.strokeStyle = '#0ff'; x.strokeRect(.5, .5, 15, 15);
  x.fillStyle = '#ff2bd6'; x.font = '9px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((id || '?').charAt(0).toUpperCase(), 8, 8.5);
  return (ICONC[id] = c2);
}
function sprFrames(name) { // Runde 9: Frame-Anzahl aus sprites.js (Apu 4, Mobs/Bosse 4, Fallback 2)
  var S = W.SPR, n = 0;
  try { if (S && typeof S.frames === 'function') n = S.frames(SALIAS[name] && !hasSpr(name) ? SALIAS[name][0] : name) | 0; } catch (e) { n = 0; }
  return n > 0 ? n : 2;
}
function sprCanvas(key) { var S = W.SPR, c = S && S[key]; return (c && c.width > 0) ? c : null; }
var fbTile = null;
var TILEOV = { karaoke: 'rgba(255,40,200,.16)', disco: 'rgba(40,120,255,.18)', casino: 'rgba(255,190,30,.13)' }, tileOvC = {};
function getTile(mapId) {
  if (mapId && mapId !== 'airport') {
    var TS = W.SPR && W.SPR.tiles, mt = TS && TS[mapId];
    if (mapId === 'disco' && G && mode === 'play' && typeof W.SPR.discoTile === 'function') { try { W.SPR.beat = G.t * BEAT_HZ; var dt0 = W.SPR.discoTile(0); if (dt0 && dt0.width > 0) return dt0; } catch (e) {} }
    if (mt && mt.width > 0) return mt;
    if (tileOvC[mapId]) return tileOvC[mapId];
    var bt = getTile(), oc = mk(bt.width || 256, bt.height || 256), ox = oc.getContext('2d'); // Platzhalter: Flughafen-Boden eingefärbt
    ox.drawImage(bt, 0, 0); ox.fillStyle = TILEOV[mapId] || 'rgba(0,0,0,0)'; ox.fillRect(0, 0, oc.width, oc.height);
    return (tileOvC[mapId] = oc);
  }
  var t = sprCanvas('tile'); if (t) return t;
  if (fbTile) return fbTile;
  fbTile = mk(256, 256); var x = fbTile.getContext('2d');
  x.fillStyle = '#0c0a16'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#120f20'; for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) if ((i + j) & 1) x.fillRect(i * 32, j * 32, 32, 32);
  x.fillStyle = '#1b1830'; for (i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 1, 256); x.fillRect(0, i * 32, 256, 1); }
  x.fillStyle = '#5a4a10'; x.fillRect(0, 126, 256, 3);
  return fbTile;
}
var ambBroken = false, ambCost = 0;
function drawAmbient(mapId) { // Runde 9: Bildschirm-Vordergrund (Konfetti, Lichtschächte, Glitzer, Flugzeugschatten) – Mobil im Sparmodus aus
  if (R3 || ambBroken || lowQ || !W.SPR || typeof W.SPR.drawAmbient !== 'function') return;
  if (MOB && ambCost > 2.5) return; // zu teuer auf diesem Gerät
  var t0 = MOB && W.performance ? performance.now() : 0;
  try { ctx.save(); W.SPR.drawAmbient(ctx, VW, VH, realT, mapId || 'airport', camX, camY); ctx.restore(); } catch (e) { ambBroken = true; try { ctx.restore(); } catch (e2) {} }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (t0) ambCost = lerp(ambCost, performance.now() - t0, .05);
}
var decorBroken = false;
function drawDecor(c, cx, cy, vw, vh, t, mapId) {
  if (decorBroken || !W.SPR || typeof W.SPR.drawDecor !== 'function') return;
  if (mapId && mapId !== 'airport' && !W.SPR.tiles) return; // alte sprites.js ohne Map-Deko: keine Flughafen-Deko in fremden Maps
  try { c.save(); W.SPR.drawDecor(c, cx, cy, vw, vh, t, mapId || 'airport'); c.restore(); } catch (e) { decorBroken = true; try { c.restore(); } catch (e2) {} }
}

/* ======================= Utilities ======================= */
var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, atan2 = Math.atan2,
    min = Math.min, max = Math.max, abs = Math.abs, floor = Math.floor, round = Math.round, rnd = Math.random;
function rr(a, b) { return a + rnd() * (b - a); }
function ri(a, b) { return (a + rnd() * (b - a + 1)) | 0; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function wrapA(a) { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; }
function lerp(a, b, t) { return a + (b - a) * t; }
function pick(a) { return a[(rnd() * a.length) | 0]; }
function fmtT(s) { s = max(0, floor(s)); var m = floor(s / 60), x = s % 60; return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, I18.lang() === 'en' ? ',' : '.'); }
function easeOut(t) { return 1 - (1 - t) * (1 - t) * (1 - t); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function segDist2(px, py, ax, ay, bx, by) {
  var vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, t = l ? ((px - ax) * vx + (py - ay) * vy) / l : 0;
  t = clamp(t, 0, 1); var dx = ax + vx * t - px, dy = ay + vy * t - py; return dx * dx + dy * dy;
}

/* ======================= Speicher ======================= */
var SKEY = 'ns1024_save_v1';
var save = { credits: 0, shop: {}, board: [], name: 'Spieler', vol: [70, 80], runs: 0, codex: {}, ach: {}, char: 'apu', map: 'airport', mode: 'classic', cleared: {}, dpsOn: false, ctrl: 'auto', autoAim: true, skins: {}, skin: 'default', skinBy: {}, nums: 0, lang: 'de' }; // nums (Runde 10): Schadenszahlen 0 An · 1 Nur Krits · 2 Aus
(function load() {
  try {
    var s = W.localStorage.getItem(SKEY);
    if (s) {
      var o = JSON.parse(s);
      if (o && typeof o === 'object') {
        if (typeof o.credits === 'number') save.credits = max(0, o.credits | 0);
        if (o.shop && typeof o.shop === 'object') save.shop = o.shop;
        if (Array.isArray(o.board)) save.board = o.board.slice(0, 120);
        if (typeof o.name === 'string' && o.name.trim()) save.name = o.name.slice(0, 16);
        if (Array.isArray(o.vol) && o.vol.length === 2) save.vol = [clamp(+o.vol[0] || 0, 0, 100), clamp(+o.vol[1] || 0, 0, 100)];
        if (typeof o.runs === 'number') save.runs = o.runs;
        if (o.codex && typeof o.codex === 'object') save.codex = o.codex;
        if (o.ach && typeof o.ach === 'object' && !Array.isArray(o.ach)) save.ach = o.ach;
        // Runde 8: Charakter, Map, Modus, geschaffte Maps (Freischalt-Kette), DPS-Anzeige
        if (o.char === 'apu' || o.char === 'urek' || o.char === 'kyra') save.char = o.char;
        if (typeof o.map === 'string') save.map = o.map;
        if (o.mode === 'classic' || o.mode === 'endless' || o.mode === 'rush') save.mode = o.mode;
        if (o.rush && typeof o.rush === 'object' && !Array.isArray(o.rush)) save.rush = o.rush; // Boss-Rush: Bestzeit je Map
        if (o.cleared && typeof o.cleared === 'object' && !Array.isArray(o.cleared)) save.cleared = o.cleared;
        ['story', 'pax'].forEach(function (k) { if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) save[k] = o[k]; }); // Story: gezeigte Kapitel, eingecheckte Passagiere
        if (typeof o.dpsOn === 'boolean') save.dpsOn = o.dpsOn;
        // Mobil: Steuerung (auto | mouse | touch), Auto-Zielen
        if (o.ctrl === 'auto' || o.ctrl === 'mouse' || o.ctrl === 'touch') save.ctrl = o.ctrl;
        if (typeof o.autoAim === 'boolean') save.autoAim = o.autoAim;
        if (o.lang === 'en') save.lang = 'en';
        // Runde 9: gekaufte Apu-Skins + Auswahl
        if (o.skins && typeof o.skins === 'object' && !Array.isArray(o.skins)) save.skins = o.skins;
        if (typeof o.skin === 'string') save.skin = o.skin;
        if (o.skinBy && typeof o.skinBy === 'object' && !Array.isArray(o.skinBy)) save.skinBy = o.skinBy; // Skins für Urek/Kyra
        if (o.nums === 0 || o.nums === 1 || o.nums === 2) save.nums = o.nums; // Runde 10
      }
    }
  } catch (e) {}
})();
function persist() { try { W.localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) {} }
function shopLv(id) { return save.shop[id] | 0; }

/* ======================= Canvas ======================= */
var cv = D.getElementById('c');
if (!cv) { cv = mk(640, 360); cv.id = 'c'; D.body.appendChild(cv); }
var ctx = cv.getContext('2d', { alpha: false }) || cv.getContext('2d');
var PVW = 640, PVH = 360, R3 = false, R3OFF = /[?&]pixel\b/.test(W.location ? W.location.search : ''); // Runde 16: 3D-Look aktiv (siehe r3Sync)
var DPR = 1, S = 2, VW = 640, VH = 360, CW = 1280, CH = 720;
var vign = null, vignR = null, vignV = null, vignDev = null;
function resize() {
  DPR = min(2, W.devicePixelRatio || 1);
  var iw = max(320, W.innerWidth || 1280), ih = max(200, W.innerHeight || 720);
  mobDetect(iw, ih);
  if (MOB) { // Mobil: kurze Bildschirmseite ≈ 240 Spielpixel, ganzzahliger Faktor, effektive Auflösung ≤ 2× (Leistung)
    var sh = min(iw, ih), dm = min(2, W.devicePixelRatio || 1);
    var msh = R3 ? 208 : MOB_SHORT; // Runde 16: 3D-Look – Kamera näher, Faktor darf krumm sein
    S = R3 ? max(2, min(lowQ ? 2.3 : 3.4, sh * dm / msh)) : lowQ ? 2 : max(2, min(3, floor(sh * dm / MOB_SHORT)));
    DPR = S * msh / sh;
    CW = round(iw * DPR); CH = round(ih * DPR);
  } else { CW = floor(iw * DPR); CH = floor(ih * DPR); S = R3 ? max(1.5, CH / 267) : max(1, round(CH / 360)); }
  cv.width = CW; cv.height = CH;
  if (R3 && W.L3) W.L3.setRes(S * 1.12);
  VW = CW / S; VH = CH / S;
  var S0 = !R3 ? S : max(1, round(CH / 360)); // Spielregeln (Spawn-Abstand, Reichweiten) rechnen mit der bisherigen Sichtweite
  PVW = R3 ? (MOB ? iw / min(iw, ih) * MOB_SHORT : CW / S0) : VW; PVH = R3 ? (MOB ? ih / min(iw, ih) * MOB_SHORT : CH / S0) : VH;
  CSSW = iw; CSSH = ih; PORT = MOB && VH > VW * 1.15;
  readSafe(); mobRendered = false;
  ctx.imageSmoothingEnabled = false;
  qgReset(); audLowPower(); vignDev = null;
  buildVignettes();
  initRain();
}
function buildVignettes() {
  vign = mk(192, 108); var x = vign.getContext('2d');
  var g = x.createRadialGradient(96, 54, 30, 96, 54, 112);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.6, 'rgba(6,0,18,.25)'); g.addColorStop(1, 'rgba(3,0,10,.85)');
  x.fillStyle = g; x.fillRect(0, 0, 192, 108);
  vignR = mk(192, 108); x = vignR.getContext('2d');
  g = x.createRadialGradient(96, 54, 20, 96, 54, 110);
  g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(.55, 'rgba(255,0,40,.15)'); g.addColorStop(1, 'rgba(255,0,40,.85)');
  x.fillStyle = g; x.fillRect(0, 0, 192, 108);
  vignV = mk(192, 108); x = vignV.getContext('2d');
  g = x.createRadialGradient(96, 54, 20, 96, 54, 110);
  g.addColorStop(0, 'rgba(150,40,255,0)'); g.addColorStop(.55, 'rgba(150,40,255,.15)'); g.addColorStop(1, 'rgba(120,20,255,.85)');
  x.fillStyle = g; x.fillRect(0, 0, 192, 108);
}

/* ---- Glow-Sprites (vorgerendert, additiv) ---- */
var COL = {
  cy: [0, 240, 255], mg: [255, 43, 214], ye: [255, 230, 0], rd: [255, 40, 70], gr: [80, 255, 120], wh: [255, 255, 255],
  or: [255, 140, 20], bl: [60, 120, 255], pu: [170, 60, 255], dr: [210, 0, 36],
  // Playtest 3: eigene Angriffsfarbe pro Waffe (unabhängig von der Seltenheit); Legendär = hellere/stärkere Variante der Linienfarbe
  li: [150, 255, 40], lx: [215, 255, 120], eb: [40, 150, 255], ebx: [130, 205, 255], vi: [165, 80, 255], vx: [215, 160, 255],
  te: [0, 225, 190], tx: [130, 255, 228], sv: [185, 196, 214], sx: [240, 244, 255], am: [215, 135, 45], ax: [255, 196, 80],
  pk: [255, 100, 180], px: [255, 170, 225], ic: [150, 225, 255], mo: [205, 245, 255],
  // Playtest 4: Giftgrün (Dean's Darmbakterien), Karmesin (Henk's Hass), Heiliges Gold (Aura-Farm / Ulti-Aura)
  tg: [120, 255, 50], hr: [235, 20, 60], au: [255, 196, 60]
};
var GLOW = {};
function glowSpr(k) {
  if (GLOW[k]) return GLOW[k];
  var c = COL[k] || COL.wh, s = mk(64, 64), x = s.getContext('2d'), r = c[0], g = c[1], b = c[2];
  var gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
  gr.addColorStop(.18, 'rgba(' + r + ',' + g + ',' + b + ',.6)');
  gr.addColorStop(.45, 'rgba(' + r + ',' + g + ',' + b + ',.18)');
  gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return (GLOW[k] = s);
}
var CSTR1 = {};
function cstr(k, a) { if (a === 1) { var s1 = CSTR1[k]; if (s1) return s1; } var c = COL[k] || COL.wh, s2 = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; if (a === 1) CSTR1[k] = s2; return s2; } // Runde 10: volle Farben gecacht
// Schatten
var shadowSpr = (function () { var c = mk(16, 6), x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(8, 3, 8, 3, 0, 0, TAU); x.fill(); return c; })();
// Nebel
var fogSpr = (function () {
  var c = mk(256, 256), x = c.getContext('2d');
  for (var i = 0; i < 26; i++) {
    var px = rnd() * 256, py = rnd() * 256, r = rr(30, 80), col = rnd() < .5 ? '120,40,200' : '0,140,200';
    for (var ox = -256; ox <= 256; ox += 256) for (var oy = -256; oy <= 256; oy += 256) {
      var g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
      g.addColorStop(0, 'rgba(' + col + ',.22)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
    }
  }
  return c;
})();
var rain = [];
function initRain() {
  rain.length = 0;
  var n = floor(VW * VH / 9000); // Playtest: −80% Regen
  for (var i = 0; i < n; i++) rain.push({ x: rnd() * VW, y: rnd() * VH, l: rr(5, 11), v: rr(260, 380) });
}

/* ======================= Input ======================= */
var mouse = { x: 0, y: 0, down: false, has: false };
var keys = {};

/* ======================= Spieldaten ======================= */
var RUN_LEN = 600;
var BOSS_TIMES = [120, 240, 360, 480, 570]; // Runde 8: wird je Map in setupMapTimes() neu gesetzt
var BOSS_NAMES = ['BjörN · Gepäck-Titan', 'BjörN.EXE', 'Turbo-BjörN', 'Mega-BjörN', 'BjörN Prime · Tower-Kontrolleur'];
var BOSS_HP = [2312, 5750, 10580, 21160, 39675]; // Playtest 2: +15% (inkl. Prime) · Playtest 3: nochmals +15%
var DMG_OUT = 1.1, DMG_IN = 1.242 * .97; // +10% Spielerschaden; erlittener Schaden +20% (Playtest 2: zu leicht) · Playtest 4: Gegnerschaden +15 % · Runde 10: Gegnerschaden −3 %
var MOB_K = .62, BOSS_MOB_K = .4, BOSS_SWARM_K = .4; // Runde 19 (Playtest): −38 % normale Gegner; im BjörN-Kampf Nachschub nur noch 40 %, Schwärme ebenso
var KILL_W = 1 / MOB_K;                    // je Kill entsprechend mehr XP, Ulti-Ladung und Credits, damit das Tempo gleich bleibt
var DIFF_HP = 1.2, DIFF_N = 2.484 * MOB_K;       // Playtest 2: Gegner-HP +20%, Gegneranzahl +20% · Playtest 3: Anzahl nochmals +15% · Playtest 4: Anzahl +50 % · Runde 8: Dichte +20 %
var ESPD = 1.5;                          // Playtest 4: Gegner-Tempo +20 % (normale Gegner, nicht Bosse) · Runde 8: nochmals +25 %
var BOSS_COL = ['or', 'mg', 'gr', 'rd', 'cy'];

var ETYPES = {
  // Tempo ×1,2 (spd), Kontaktschaden ×0,85 (dmg)
  drone:  { hp: 9,   spd: 65, dmg: 5,  r: 5, xp: 1,  kb: 0,   col: 'cy', unlock: 0 },
  junkie: { hp: 16,  spd: 49, dmg: 7,  r: 5, xp: 1,  kb: 0,   col: 'gr', unlock: 25 },
  bag:    { hp: 34,  spd: 37, dmg: 8.5, r: 6, xp: 2,  kb: .4,  col: 'ye', unlock: 65 },
  tdrone: { hp: 24,  spd: 43, dmg: 6,  r: 5, xp: 2,  kb: .1,  col: 'mg', unlock: 130 },
  cyborg: { hp: 46,  spd: 44, dmg: 10, r: 6, xp: 3,  kb: .3,  col: 'or', unlock: 180 },
  mech:   { hp: 190, spd: 30, dmg: 15, r: 9, xp: 10, kb: .75, col: 'rd', unlock: 280 },
  // Playtest 2: große Gegner (1,6–2× Größe, langsam, kaum Rückstoß)
  brute:  { hp: 240, spd: 31, dmg: 12, r: 9,  xp: 12, kb: .9,  col: 'or', unlock: 150, big: 1 },
  koloss: { hp: 520, spd: 24, dmg: 13, r: 11, xp: 18, kb: .93, col: 'or', unlock: 215, big: 1 },
  hmech:  { hp: 1000, spd: 22, dmg: 20, r: 14, xp: 30, kb: .96, col: 'rd', unlock: 330, big: 1 },
  // Playtest 3: neue Flughafen-Gegner mit eigenem Verhalten (siehe MOB_AI)
  dog:     { hp: 12,  spd: 80, dmg: 4,  r: 4, xp: 1, kb: 0,   col: 'or', unlock: 45 },
  bomb:    { hp: 20,  spd: 44, dmg: 6,  r: 5, xp: 2, kb: .1,  col: 'ye', unlock: 75 },
  snake:   { hp: 44,  spd: 50, dmg: 8,  r: 6, xp: 2, kb: .6,  col: 'cy', unlock: 100 },
  snakeS:  { hp: 28,  spd: 50, dmg: 7,  r: 5, xp: 1, kb: .6,  col: 'cy', unlock: 1e9 },
  spider:  { hp: 40,  spd: 48, dmg: 9,  r: 6, xp: 3, kb: .3,  col: 'gr', unlock: 140 },
  ghost:   { hp: 34,  spd: 40, dmg: 8,  r: 5, xp: 3, kb: .2,  col: 'ic', unlock: 190 },
  android: { hp: 75,  spd: 36, dmg: 7,  r: 5, xp: 4, kb: .3,  col: 'pk', unlock: 225 },
  turret:  { hp: 95,  spd: 0,  dmg: 6,  r: 6, xp: 4, kb: 1,   col: 'mg', unlock: 255 },
  /* ---- Runde 8: Map-Gegner (map = eigene Map; wt/wg = Gewicht + Zuwachs pro Minute, siehe eWeight) ---- */
  // Karaoke-Bar „Falscher Ton"
  k_drunk:   { hp: 15,  spd: 47, dmg: 6,  r: 5, xp: 1, kb: .1,  col: 'pk', unlock: 0,   map: 'karaoke', wt: 9, wg: -.45 },
  k_shot:    { hp: 7,   spd: 82, dmg: 4,  r: 4, xp: 1, kb: 0,   col: 'ye', unlock: 30,  map: 'karaoke', wt: 1.6, wg: 0 },
  k_mic:     { hp: 24,  spd: 42, dmg: 6,  r: 5, xp: 2, kb: .1,  col: 'ye', unlock: 70,  map: 'karaoke', wt: 1.5, wg: .05 },
  k_groupie: { hp: 22,  spd: 50, dmg: 7,  r: 5, xp: 2, kb: .2,  col: 'pk', unlock: 120, map: 'karaoke', wt: 1.2, wg: .05 },
  k_stool:   { hp: 44,  spd: 46, dmg: 9,  r: 6, xp: 3, kb: .3,  col: 'am', unlock: 200, map: 'karaoke', wt: 1.8, wg: .08 },
  k_bouncer: { hp: 620, spd: 25, dmg: 15, r: 11, xp: 18, kb: .93, col: 'vi', unlock: 280, map: 'karaoke', wt: .5, wg: .1, big: 1 },
  // Disco „Inferno 1024"
  d_zombie:  { hp: 18,  spd: 48, dmg: 6,  r: 5, xp: 1, kb: .1,  col: 'te', unlock: 0,   map: 'disco', wt: 9, wg: -.4 },
  d_roller:  { hp: 22,  spd: 60, dmg: 6,  r: 5, xp: 1, kb: .1,  col: 'cy', unlock: 40,  map: 'disco', wt: 1.3, wg: .03 },
  d_ball:    { hp: 28,  spd: 40, dmg: 6,  r: 5, xp: 2, kb: .1,  col: 'wh', unlock: 80,  map: 'disco', wt: 1.3, wg: .04 },
  d_influ:   { hp: 32,  spd: 46, dmg: 7,  r: 5, xp: 3, kb: .2,  col: 'pk', unlock: 150, map: 'disco', wt: 1, wg: .04 },
  d_fog:     { hp: 55,  spd: 30, dmg: 7,  r: 6, xp: 3, kb: .5,  col: 'sv', unlock: 210, map: 'disco', wt: .8, wg: .03 },
  d_bouncer: { hp: 660, spd: 25, dmg: 12, r: 11, xp: 18, kb: .93, col: 'mg', unlock: 280, map: 'disco', wt: .5, wg: .1, big: 1 },
  // Diamond Casino
  c_chip:    { hp: 20,  spd: 46, dmg: 6,  r: 5, xp: 1, kb: .2,  col: 'rd', unlock: 0,   map: 'casino', wt: 9, wg: -.4 },
  c_dice:    { hp: 36,  spd: 42, dmg: 7,  r: 5, xp: 2, kb: .3,  col: 'wh', unlock: 30,  map: 'casino', wt: 1.6, wg: .03 },
  c_dealer:  { hp: 30,  spd: 40, dmg: 6,  r: 5, xp: 2, kb: .2,  col: 'ye', unlock: 70,  map: 'casino', wt: 1.3, wg: .04 },
  c_shark:   { hp: 30,  spd: 74, dmg: 6,  r: 5, xp: 2, kb: .1,  col: 'bl', unlock: 110, map: 'casino', wt: 1.1, wg: .05 },
  c_slot:    { hp: 70,  spd: 28, dmg: 8,  r: 6, xp: 4, kb: .6,  col: 'ye', unlock: 170, map: 'casino', wt: .8, wg: .04 },
  c_vault:   { hp: 720, spd: 24, dmg: 16, r: 11, xp: 22, kb: .94, col: 'sv', unlock: 280, map: 'casino', wt: .5, wg: .1, big: 1 },
  // Runde 11: Fernkämpfer auf allen Maps (any; unlock/Gewicht in Inhalts-Sekunden, siehe tS)
  r_gun:     { hp: 30,  spd: 40, dmg: 6,  r: 6, xp: 3, kb: .3,  col: 'mg', unlock: 140, any: 1, wt: .9, wg: .06 },
  r_snip:    { hp: 42,  spd: 30, dmg: 6,  r: 6, xp: 4, kb: .4,  col: 'rd', unlock: 260, any: 1, wt: .55, wg: .04 }
};
var BIG_NAMES = { brute: 'Zoll-Brute', koloss: 'Frachtkoloss', hmech: 'Schwer-Mech' };
function eWeight(type, t) {
  switch (type) {
    case 'drone': return max(1.5, 10 - t / 50);
    case 'junkie': return 6;
    case 'bag': return 4;
    case 'tdrone': return 2.2;
    case 'cyborg': return 4 + t / 200;
    case 'mech': return 1 + (t - 280) / 140;
    case 'brute': return .45 + (t - 150) / 260;
    case 'koloss': return .35 + (t - 215) / 300;
    case 'hmech': return .3 + (t - 330) / 280;
    // neue Typen: sanft einblenden (Rudel/Ketten zählen mehrfach)
    case 'dog': return 1.3 * min(1, .3 + (t - 45) / 40);
    case 'bomb': return 1.7 * min(1, .3 + (t - 75) / 40);
    case 'snake': return .75 * min(1, .3 + (t - 100) / 40);
    case 'spider': return 1.7 * min(1, .3 + (t - 140) / 40);
    case 'ghost': return 1.6 * min(1, .3 + (t - 190) / 40);
    case 'android': return .65 * min(1, .3 + (t - 225) / 40);
    case 'turret': return .55 * min(1, .3 + (t - 255) / 40);
  }
  var T = ETYPES[type];
  if (T && T.wt != null) return max(.3, T.wt + T.wg * t / 60) * min(1, .3 + (t - T.unlock) / 40);
  return 1;
}
var TK15 = 1.2; // Runde 11: 10-Minuten-Maps (früher 15 min × 0,8) → am Ende ≈ alter Flughafen 12:00
var G_TK = 1; // Runde 8: Schwierigkeits-Zeitfaktor je Map (Runde 11: Flughafen 1,25 · 10-Minuten-Maps 1,2)
/* Runde 11: Runs komprimiert (Flughafen 8:00, sonst 10:00). G_TS = Inhalts-Zeitfaktor: Freischaltungen, Gewichte, Dichte,
   Schwärme und XP laufen auf der alten Zeitachse (Flughafen 10:00, sonst 15:00) – nur schneller. tS() = „Inhalts-Sekunden“ */
var G_TS = 1;
function tS(t) { return (t == null ? (G ? G.t : 0) : t) * G_TS; }
function hpMul(t) { var m = t * G_TK / 60; return 1 + .12 * m + .06 * m * m; } // Playtest 2: skaliert spät deutlich stärker (5:00 ≈ ×3,1 · 10:00 ≈ ×8,2)
function dmgMul(t) { var m = t * G_TK / 60; return (1 + .02 * m + .01 * m * m) * Math.pow(endK(t), END_DK); }
/* Runde 9 (Auto-Balancing): Endlos-Rampe ab 10:00 – Gegner-HP/-Schaden steigen zusätzlich (15:00 ×1,9 · 20:00 ×3,5 · 25:00 ×5,7), damit starke Builds bei ~15–25 min fallen */
var END_T0 = 600, END_K = .9, END_DK = .75;
function endK(t) { var t0 = G && G.len || END_T0; if (!G || !G.endless || t <= t0) return 1; return 1 + END_K * Math.pow((t - t0) * G_TS / 300, 1.5); } // Playtest 2: Gegnerschaden wächst mit der Zeit (5:00 ≈ ×1,35 · 10:00 ≈ ×2,2)

/* Seltenheit: 0 = Basis, 1 = Selten (blau), 2 = Legendär (gold), 3 = ULTRA TURBO TRANSZENDIERT (rot) */
var RAR = [
  { n: 'Basis', c: '#00f0ff', k: 'cy', cls: 'r0' },
  { n: 'Selten', c: '#4d8dff', k: 'bl', cls: 'r1' },
  { n: 'Legendär', c: '#ffc21a', k: 'ye', cls: 'r2' },
  { n: 'ULTRA TURBO TRANSZENDIERT', c: '#ff2650', k: 'rd', cls: 'r3' }
];
var MAXW = 6, MAXP = 6, TRANS_LV = 4, TRANS_T = 355; // Transzendenz: Legendär + zweites Modul auf Stufe TRANS_LV, erst ab ~6:00
function transT() { return TRANS_T / G_TS; } // Runde 11: in Inhalts-Zeit (Flughafen ≈ 4:44, 10-Minuten-Maps ≈ 3:57)
var WEAPONS = {
  katana: { name: 'Katana', icon: 'katana', max: 8, rar: 0, evo: { to: 'mond', pas: 'ueber' }, evo2: { to: 'kuro', pas: 'rabe' }, desc: [
    'Iaijutsu-Bogenhieb in Zielrichtung.', '+45% Schaden, +18% Reichweite.', 'Doppelschnitt: ein zweiter Kreuzhieb folgt, +10% Schaden.',
    '+25% Schaden, −22% Abklingzeit, +6% Reichweite.', 'Wirbelsturm: jeder 3. Angriff trifft 360°, +10% Schaden.', '+23% Schaden, +12% Reichweite, breiterer Bogen.',
    'Klingenwelle: durchdringendes Klingen-Projektil, +10% Schaden.', 'Neon-Sensei: +15% Krit-Chance, +100% Krit-Schaden, Doppel-Klingenwelle.'] },
  fist: { name: 'Fäuste', icon: 'fist', max: 8, rar: 0, char: 'urek', evo: { to: 'flut', pas: 'leucht' }, desc: [
    'Wuchtige Faust-Kombo in Zielrichtung.', '+50% Schaden, +15% Reichweite.', 'Goldfaust: jeder 3. Schlag schießt eine durchschlagende Goldfaust.',
    'Bodenbeben-Stampf: regelmäßiges Beben um dich herum, verlangsamt.', 'Blitz-Kombo: Treffer springen als Kettenblitz weiter.', '+25% Schaden, −15% Abklingzeit, dreifache Goldfaust.',
    'Donnerschlag: Blitze schlagen in Gegnergruppen ein.', 'Gravitationsfeld: zieht Gegner in einen Schacht und zerquetscht sie. +15% Krit, +100% Krit-Schaden.'] },
  hammer: { name: 'Kampfhammer', icon: 'hammer', max: 8, rar: 0, char: 'kyra', evo: { to: 'himmel', pas: 'kampf' }, desc: [
    'Überkopf-Schlag in Zielrichtung mit Schockwellen-Ring.', 'Breitseite: jeder 2. Angriff ist ein weiter Horizontal-Schwung. +45% Schaden.', 'Hammer-Wirbel: jeder 4. Angriff trifft 360°.',
    'Erdspalte: jeder 3. Angriff reißt den Boden Richtung Ziel auf.', 'Bumerang-Hammer: wirft regelmäßig einen Neon-Hammer, der zurückkehrt.', 'Ketten-Schläge: zwei Nachbeben in Zielrichtung. +25% Schaden, −15% Abklingzeit.',
    'Elektro-Hammer: Treffer entladen sich als Schock-Feld und Kettenblitz, doppelter Bumerang.', 'Erdbeben-Finale: jeder 6. Angriff erschüttert alles im weiten Umkreis. +15% Krit, +100% Krit-Schaden.'] },
  drone: { name: 'Drohnen-Klingen', icon: 'drone', max: 5, rar: 0, evo: { to: 'axt', pas: 'panzer' }, desc: [
    '2 Klingen-Drohnen umkreisen dich.', '+1 Drohne, +30% Schaden.', '+30% Schaden, schnellere Rotation.',
    '+1 Drohne, +25% Schaden, größere Klingen.', '+1 Drohne, +10% Schaden, größerer Orbit.'] },
  emp: { name: 'EMP-Feld', icon: 'emp', max: 5, rar: 0, evo: { to: 'fluch', pas: 'nanit' }, desc: [
    'Aura schadet und verlangsamt Gegner.', '+20% Radius, +40% Schaden.', 'Schnellere Pulse, +5% Radius.',
    '+15% Radius, +35% Schaden.', 'Überlast: doppelter Puls-Schaden, +5% Radius.'] },
  nade: { name: 'Plasma-Granate', icon: 'nade', max: 5, rar: 0, desc: [
    'Wirft explodierende Plasma-Granaten.', '+40% Schaden, +20% Radius.', '+1 Granate, +7% Schaden.',
    '+35% Schaden, −15% Abklingzeit.', '+1 Granate, +25% Radius, +10% Schaden.'] },
  chain: { name: 'Kettenblitz', icon: 'chain', max: 5, rar: 0, evo: { to: 'donner', pas: 'servo' }, desc: [
    'Blitz springt zwischen 3 Gegnern.', '+1 Sprung, +30% Schaden.', '+2 Sprünge, +8% Schaden.',
    '+30% Schaden, −20% Abklingzeit.', 'Zweiter Blitz, +2 Sprünge, +10% Schaden.'] },
  laser: { name: 'Orbital-Laser', icon: 'laser', max: 5, rar: 0, evo: { to: 'lanze', pas: 'takt' }, desc: [
    'Satellit feuert verheerende Strahlen.', '+1 Strahl, +10% Schaden.', '+30% Schaden, größerer Radius.',
    '+1 Strahl, −15% Abklingzeit.', '+2 Strahlen, +35% Schaden, größerer Radius.'] },
  /* ---- Selten (blau) ---- */
  dagger: { name: "Heiko's Halbdolch", icon: 'dagger', max: 5, rar: 1, evo: { to: 'dolch', pas: 'ziel' }, desc: [
    'Wirft Halbdolche in Zielrichtung.', '+1 Dolch, +20% Schaden.', 'Dolche durchbohren +1 Gegner.',
    '+1 Dolch, +25% Schaden.', '+1 Dolch, −20% Abklingzeit, +1 Durchbohren.'] },
  arrow: { name: "Paul's Pippipfeil", icon: 'arrow', max: 5, rar: 1, desc: [
    'Zielsuchende Pfeile auf nahe Gegner.', '+1 Pfeil.', '+30% Schaden, schnellere Pfeile.',
    '+1 Pfeil, +1 Durchbohren.', '+2 Pfeile, +25% Schaden.'] },
  club: { name: "Nico's Nagelkeule", icon: 'club', max: 5, rar: 1, evo: { to: 'terror', pas: 'kraft' }, desc: [
    'Keulenschlag: Bodenwelle um dich herum.', '+40% Schaden, +20% Radius.', '−15% Abklingzeit, +8% Schaden.',
    '+35% Schaden, +15% Radius.', 'Nachbeben: eine zweite, größere Welle folgt.'] },
  sling: { name: "Sören's Streitschleuder", icon: 'sling', max: 5, rar: 1, desc: [
    'Steine prallen zwischen Gegnern ab.', '+1 Abpraller, +20% Schaden.', '+1 Stein.',
    '+2 Abpraller, +25% Schaden.', '+1 Stein, +2 Abpraller.'] },
  knife: { name: "Justyn's Jagdmesser", icon: 'knife', max: 5, rar: 1, desc: [
    'Jagdmesser fliegt wie ein Bumerang zurück.', '+25% Schaden, größere Klinge.', '+1 Messer.',
    '+25% Schaden, schnellerer Wurf.', '+1 Messer, +30% Schaden.'] },
  rapier: { name: "Daniel's Degen", icon: 'rapier', max: 5, rar: 1, evo: { to: 'stecher', pas: 'lern' }, desc: [
    'Blitzschneller Degenstich in Zielrichtung.', '+25% Schaden, +15% Reichweite.', 'Riposte: +15% Krit-Chance beim Stich.',
    '+25% Schaden, −18% Abklingzeit.', 'Doppelstich in Fächerform.'] },
  /* ---- Legendär (gold) – Evolutionen ---- */
  mond: { name: "Moritz's Mondsichel", icon: 'mond', max: 1, rar: 2, from: 'katana', trans: { to: 'rache', pas: 'kraft' }, desc: [
    'Katana-Evolution mit wechselnden Angriffen: Sichelschnitt, Halbmond-Wirbel, Mondfall (Flächenschlag).'] },
  /* Runde 13: charakter-eigene Legendäre (Basiswaffe Stufe 8 + exklusiver Perk) */
  kuro: { name: 'Kurohane', icon: 'kuro', max: 1, rar: 2, from: 'katana', char: 'apu', trans: { to: 'rache', pas: 'kraft' }, desc: [
    'Rabenpfad des Katanas: Schattenschritt-Schnitt mit Nachbildern, Federsturm, Rabenkreis und Mitternachts-Iai (Kreuzschnitte auf bis zu 3 Ziele).'] },
  flut: { name: 'Sturmflut-Fäuste', icon: 'flut', max: 1, rar: 2, from: 'fist', char: 'urek', desc: [
    'Fäuste der Brandung: jeder Finisher rollt eine Sturmflut-Welle mit Donner-Ende, alle 5 s kreist der Leuchtfeuer-Strahl, Gravitationsfeld zerquetscht mit Blitzschlag.'] },
  himmel: { name: 'Himmelsbrecher', icon: 'himmel', max: 1, rar: 2, from: 'hammer', char: 'kyra', desc: [
    'Sturmhammer: jeder Einschlag ruft einen Himmelsblitz mit Kettendonner, alle 6 s drei elektrische Donnerkreise, drei Bumerang-Hämmer.'] },
  axt: { name: "Ludwig's Langaxt", icon: 'axt', max: 1, rar: 2, from: 'drone', desc: [
    'Vier riesige Langäxte kreisen um dich und schleudern Gegner weit weg.'] },
  fluch: { name: "Felix's Fluch", icon: 'fluch', max: 1, rar: 2, from: 'emp', trans: { to: 'darm', pas: 'linse' }, desc: [
    'Riesiges Fluchfeld: verfluchte Gegner sind verlangsamt und nehmen +30% Schaden.'] },
  donner: { name: "Dennis's Donnerfaust", icon: 'donner', max: 1, rar: 2, from: 'chain', desc: [
    'Drei Donnerkeile springen je 12× und explodieren bei jedem Treffer.'] },
  lanze: { name: "Lennart's Lanze", icon: 'lanze', max: 1, rar: 2, from: 'laser', trans: { to: 'hass', pas: 'ziel' }, desc: [
    'Goldene Lichtlanzen regnen vom Himmel und schlagen doppelt ein.'] },
  dolch: { name: "Dominik's Dolch", icon: 'dolch', max: 1, rar: 2, from: 'dagger', desc: [
    'Dolchsturm: Fächer aus 7 durchbohrenden Dolchen, +20% Krit-Chance.'] },
  terror: { name: "Tom's Terrorkeule", icon: 'terror', max: 1, rar: 2, from: 'club', desc: [
    'Dreifache Schockwelle: zerschmettert und lähmt alles im weiten Umkreis.'] },
  stecher: { name: "Philipp's Panzerstecher", icon: 'stecher', max: 1, rar: 2, from: 'rapier', desc: [
    'Dreifacher Lanzenstich mit riesiger Reichweite, +50% Schaden gegen Bosse.'] },
  /* ---- ULTRA TURBO TRANSZENDIERT (rot) ---- */
  rache: { name: "Rojhat's Rache", icon: 'rache', max: 1, rar: 3, from: 'mond', desc: [
    'Gigantischer Zweihänder (ersetzt alle Waffen): vernichtende Rabenhiebe, alle 7 s die heilige Aura-Farm-Schockwelle.'] },
  darm: { name: "Dean's Darmbakterien", icon: 'darm', max: 1, rar: 3, from: 'fluch', desc: [
    'Verfluchtes Zauberbuch (ersetzt alle Waffen): Giftkugeln, Seuchenwolken und Kettenplagen, alle 8 s die Seuchen-Nova.'] },
  hass: { name: "Henk's Hass", icon: 'hass', max: 1, rar: 3, from: 'lanze', desc: [
    'Zwillingsdolche (ersetzt alle Waffen): Klingen-Kombo mit Kreuzriss, Schatten-Doppelgänger jagen markierte Gegner, Kills entfesseln den Hass-Rausch.'] }
};
// Linien-Wurzel (Basiswaffe) jeder Waffe
(function () { for (var k in WEAPONS) { var r = k, g = 0; while (WEAPONS[r].from && g++ < 5) r = WEAPONS[r].from; WEAPONS[k].line = r; } })();
var CODEX_ORDER = ['katana', 'fist', 'hammer', 'drone', 'emp', 'nade', 'chain', 'laser', 'dagger', 'arrow', 'club', 'sling', 'knife', 'rapier',
  'mond', 'kuro', 'flut', 'himmel', 'axt', 'fluch', 'donner', 'lanze', 'dolch', 'terror', 'stecher', 'rache', 'darm', 'hass'];
function rarOf(id) { var w = WEAPONS[id]; return w ? (w.rar | 0) : 0; }
function discover(id) { if (WEAPONS[id] && !save.codex[id]) { save.codex[id] = 1; return true; } return false; }
var PASSIVES = {
  kraft:  { name: 'Kraftkern', icon: 'kraft', d: '+15% Schaden' },
  ziel:   { name: 'Zielsensor', icon: 'ziel', d: '+4% Krit-Chance' },
  ueber:  { name: 'Überladung', icon: 'ueber', d: '+25% Krit-Schaden' },
  linse:  { name: 'Fokuslinse', icon: 'linse', d: '+15% Fläche' },
  takt:   { name: 'Turbotakt', icon: 'takt', d: '−7% Abklingzeit' },
  servo:  { name: 'Servobeine', icon: 'servo', d: '+8% Tempo' },
  panzer: { name: 'Nanopanzer', icon: 'panzer', d: '+15 Max-HP, +1 Rüstung' },
  nanit:  { name: 'Reparatur-Naniten', icon: 'nanit', d: '+0,4 HP/s Regeneration' },
  magnet: { name: 'Datenmagnet', icon: 'magnet', d: '+25% Sammelradius' },
  lern:   { name: 'Lernchip', icon: 'lern', d: '+10% XP' },
  vamp:   { name: 'Vampir-Chip', icon: 'vamp', d: '+0,8% Lebensraub (alle Waffen), +1 HP/s Heil-Limit' },
  /* Runde 13: exklusive Charakter-Perks (nur dem jeweiligen Charakter angeboten, 5 Stufen) */
  rabe:   { name: 'Raben-Instinkt', icon: 'rabe', char: 'apu', d: '+3% Krit-Chance, +10% Krit-Schaden · Rabenkonter: nach erlittenem Treffer 2 s lang +5% Krit-Chance' },
  leucht: { name: 'Leuchtturm-Herz', icon: 'leucht', char: 'urek', d: '+12 Max-HP, +5% Schaden · Leuchtfeuer: unter 40% HP +0,6 HP/s' },
  kampf:  { name: 'Kampfgeist', icon: 'kampf', char: 'kyra', d: '+5% Schaden, −5% Abklingzeit · Kiai: jeder 25. Kill lädt 1% Ulti' }
};
function pasOk(id) { var P0 = PASSIVES[id]; return !!P0 && (!P0.char || (G && P0.char === G.char)); } // Perks nur für ihren Charakter
var SHOP = [
  { id: 'str', name: 'Stärke', d: '+5% Schaden pro Stufe', max: 5, base: 120 },
  { id: 'arm', name: 'Panzerung', d: '+10 Max-HP pro Stufe', max: 5, base: 100 },
  { id: 'agi', name: 'Agilität', d: '+4% Tempo pro Stufe', max: 5, base: 110 },
  { id: 'pre', name: 'Präzision', d: '+2% Krit-Chance pro Stufe', max: 5, base: 140 },
  { id: 'mag', name: 'Magnetfeld', d: '+15% Sammelradius pro Stufe', max: 5, base: 80 },
  { id: 'xp',  name: 'Lernalgorithmus', d: '+5% XP pro Stufe', max: 5, base: 130 },
  { id: 'ult', name: 'Ulti-Akku', d: '+20% Ulti-Ladung zum Start', max: 4, base: 150 },
  { id: 'vamp', name: 'Blutdurst', d: '+0,3% Lebensraub, +0,3 HP/s Limit pro Stufe', max: 3, base: 160 },
  { id: 'rev', name: 'Wiederbelebung', d: '1× pro Lauf mit 50% HP zurück', max: 1, base: 1500 },
  { id: 'skl', name: 'Skill-Training', d: 'Q und E: +10% Schaden, −6% Abklingzeit pro Stufe', max: 3, base: 260 } // Runde 14
];
var SHOP_K = 2; // Playtest 4: alle Shop-Preise ×2
function shopCost(it) { var l = shopLv(it.id); return round(it.base * SHOP_K * 1.1 * (1 + l * 0.6 + l * l * 0.55 + l * l * l * 0.12) / 10) * 10; } // Runde 8: erste Stufen kaum teurer, letzte deutlich steiler

/* ======================= Runde 8: Charaktere · Maps · Modi ======================= */
var CHARS = {
  apu: { id: 'apu', name: 'APU', spr: 'apu', wep: 'katana', hp: 175, spd: 122, crit: .12, dmg: 1.45, armor: 2, ult: 'Neon-Iaido', wname: 'Katana',
    por: 'portrait', back: 'back', desc: 'Iaijutsu-Klinge, Neon-Iaido-Ulti.' },
  urek: { id: 'urek', name: 'UREK', spr: 'urek', wep: 'fist', hp: 160, spd: 124, crit: .12, dmg: 1.3, armor: 1, ult: 'Leuchtturm-Sturz', wname: 'Fäuste',
    por: 'portraitUrek', back: 'backUrek', desc: 'Faustkämpfer mit Leuchtturm-Tattoo. Hyper-DPS mit dickem Fell: schlägt Löcher in die Realität.' },
  kyra: { id: 'kyra', name: 'KYRA', spr: 'kyra', wep: 'hammer', hp: 140, spd: 118, crit: .1, dmg: 1.1, armor: 1, ult: "Kyra's Karatekick", wname: 'Kampfhammer',
    por: 'portraitKyra', back: 'backKyra', desc: 'Blond, blauäugig, Kampfhammer. Wirft ihn – und tritt hinterher.', hint: 'Karaoke-Bar · Classic schaffen' }
};
/* ======================= Runde 13: Charakter-Kits (datengetrieben) =======================
   Ein Kit beschreibt alles, was einen Charakter ausmacht: Startwaffe (Linie), exklusiver Perk, charakter-eigene
   legendäre Evolution (Waffe Stufe max + Perk), Ulti-Name und aktive Fähigkeiten (Slots [Q, E, Leertaste]; Leertaste = Neon-Dash für alle;
   Ulti auf R / Rechtsklick; Mobil: Knöpfe neben ULTI). Fähigkeiten stehen in SKILLS (s. unten bei „Aktive Fähigkeiten“); API-Doku: docs/CHARACTER_KITS.md. */
var CHAR_KITS = {
  apu:  { weapon: 'katana', perk: 'rabe',   legendary: 'kuro',   ult: 'Neon-Iaido',        aura: ['cy', 'mg'], skills: ['sturm', 'tausch', 'dash'] },
  urek: { weapon: 'fist',   perk: 'leucht', legendary: 'flut',   ult: 'Leuchtturm-Sturz',  aura: ['au', 'wh'], skills: ['brecher', 'gepaeck', 'dash'] },
  kyra: { weapon: 'hammer', perk: 'kampf',  legendary: 'himmel', ult: "Kyra's Karatekick", aura: ['ic', 'eb'], skills: ['eiszeit', 'eiswall', 'dash'] }
};
function kitOf(id) { return CHAR_KITS[id || (G && G.char) || save.char] || CHAR_KITS.apu; }
// Evolutionen einer Waffe (eine Waffe darf zwei Pfade haben: Katana → Mondsichel ODER Kurohane)
function evoL(W0) { return !W0 || !W0.evo ? [] : W0.evo2 ? [W0.evo, W0.evo2] : [W0.evo]; }
function evoName(id) { return save.codex[id] ? WEAPONS[id].name : '???'; }
/* Skins (nur Optik): Apu in models3d.js, Urek + Kyra in models3d2.js · ch = Charakter (ohne: Apu) */
var SKIN_SHOP = [
  { id: 'pilot', name: 'Kapitän Apu', cost: 1500, d: 'Pilotenuniform mit Goldstreifen. Bitte anschnallen – es wird turbulent.' },
  { id: 'knight', name: 'Neon-Ritter', cost: 2500, d: 'Schulterplatte, Neon-Wappen, null Rüstungsbonus. Aber Stil.' },
  { id: 'tattoo', name: 'Tinte & Neon', cost: 4000, d: 'Ärmellos, voll tätowiert, leuchtet im Dunkeln. Die Mutter weiß Bescheid.' },
  { id: 'legende', ch: 'urek', name: 'Blonde Legende', cost: 1500, d: 'Blonder Schopf, rote Augen, gesprengte Fußfessel. Die hielt genau fünf Prozent aus.' },
  { id: 'block', ch: 'urek', name: 'Block-König', cost: 2500, d: 'Pufferweste, Leuchtvisier, Diamant an der Kette. All on Diamond, wörtlich.' },
  { id: 'himmel', ch: 'urek', name: 'Himmelsfürst', cost: 4000, d: 'Weißer Goldmantel, wilde Mähne, Strahlenkranz. Kommt nicht zu spät, sondern herab.' },
  { id: 'gurt', ch: 'kyra', name: 'Schwarzgurt', cost: 1500, d: 'Weißer Gi, rotes Stirnband, barfuß. Der Karatekick hat jetzt den passenden Dresscode.' },
  { id: 'walk', ch: 'kyra', name: 'Frost-Walküre', cost: 2500, d: 'Flügelhelm, Silberharnisch, Schwingen aus Eis. Bestellt wird trotzdem am Tresen.' },
  { id: 'glut', ch: 'kyra', name: 'Glutschmiedin', cost: 4000, d: 'Obsidianpanzer, Feuermähne, Hörner. Der Hammer kommt frisch aus der Lava.' }
];
function skinCh(id) { for (var i = 0; i < SKIN_SHOP.length; i++) if (SKIN_SHOP[i].id === id) return SKIN_SHOP[i].ch || 'apu'; return ''; }
function selSkin(ch) { var s = ch === 'apu' ? save.skin : save.skinBy[ch]; return s && s !== 'default' && skinOwned(s) && skinCh(s) === ch ? s : 'default'; } // gewählter Skin eines Charakters
function setSkin(ch, id) { if (ch === 'apu') save.skin = id; else save.skinBy[ch] = id; }
function skMdl(ch, sk) { var n = ch + '_' + sk; return sk && sk !== 'default' && W.L3 && W.L3.defs[n] ? n : ch; } // Name des 3D-Modells
function skinName(id) {
  var L = W.SPR && W.SPR.skins; if (Array.isArray(L)) for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id && L[i].name) return L[i].name;
  for (i = 0; i < SKIN_SHOP.length; i++) if (SKIN_SHOP[i].id === id) return SKIN_SHOP[i].name;
  return TX('Standard');
}
function skinOwned(id) { return id === 'default' || !!(save.skins && save.skins[id]); }
function skinList(ch) { var o = ['default']; SKIN_SHOP.forEach(function (k) { if ((k.ch || 'apu') === ch && skinOwned(k.id)) o.push(k.id); }); return o; }
function curSkin() { return G ? (G.skin && skinOwned(G.skin) ? G.skin : 'default') : selSkin(charDef().id); }
function pSprName() { // Spieler-Sprite (Apu mit Skin)
  var C = charDef();
  if (C.id === 'apu') { var sk = curSkin(); if (sk !== 'default' && W.SPR && typeof W.SPR.apuSprite === 'function') { try { var n = W.SPR.apuSprite(sk); if (n) return n; } catch (e) {} } }
  return C.spr;
}
function charDef() { return CHARS[(G && G.char) || save.char] || CHARS.apu; }
function isUrek() { return !!G && G.char === 'urek'; }
function urekUnlocked() { return !!(save.cleared && save.cleared.airport); }
var MAPS = {
  airport: { id: 'airport', name: 'Flughafen · Terminal Zero', short: 'Flughafen', len: 480, tk: 1.25, ts: 1.25, col: 'cy', hx: '#00f0ff',
    gim: 'Der Klassiker: Gepäck-Bots, Zoll-Cyborgs und BjörN im Anflug. Mini-Spiele: Gepäckband-Rallye, Sicherheitskontrolle.', unlock: null, hint: '',
    bossT: [100, 200, 300, 390, 460], swarms: [40, 76, 128, 172, 224, 264, 320, 360, 416, 448], chests: [144, 240, 336, 432],
    tick: 'DURCHSAGE', stamp: 'ZOLL', sub: 'Flughafen · Terminal 10/24', finSub: 'DAS TERMINAL GEHÖRT DIR', win: 'Das Terminal ist gesäubert.' },
  karaoke: { id: 'karaoke', name: 'Karaoke-Bar „Falscher Ton"', short: 'Karaoke-Bar', len: 600, tk: TK15, ts: 1.5, col: 'mg', hx: '#ff2bd6',
    gim: 'Wandernder Spotlight-Kreis: darin +50 % Schaden. Alle ~60 s Ohrwurm-Refrain mit Schallwellen. Mini-Spiel: Karaoke-Duell.', unlock: 'airport', hint: 'Schaffe Flughafen · Classic',
    bossT: [120, 240, 360, 480, 570], swarms: [40, 87, 147, 200, 260, 313, 373, 427, 487, 540, 568], chests: [120, 220, 320, 420, 520],
    tick: 'MC-ANSAGE', stamp: 'BIER', sub: 'Karaoke-Bar „Falscher Ton"', finSub: 'DIE BÜHNE GEHÖRT DIR', win: 'Die Bühne ist frei. Endlich Ruhe.',
    elite: ['k_groupie', 'k_stool', 'k_bouncer'], summon: ['k_drunk', 'k_groupie'],
    pools: [['k_drunk', 'k_drunk', 'k_shot'], ['k_drunk', 'k_shot', 'k_groupie', 'k_mic'], ['k_groupie', 'k_stool', 'k_drunk', 'k_mic', 'k_shot']] },
  disco: { id: 'disco', name: 'Disco „Inferno 1024"', short: 'Disco', len: 600, tk: TK15, ts: 1.5, xpK: 1.35, col: 'bl', hx: '#4d8dff',
    gim: 'Erreiche nacheinander 5 Plattenteller und halte sie kurz – alle 5 bis 10:00 nötig für den Sieg. Mini-Spiel: Dance-Off.', unlock: 'karaoke', hint: 'Schaffe Karaoke-Bar · Classic',
    bossT: [120, 240, 360, 480, 570], swarms: [40, 87, 147, 200, 260, 313, 373, 427, 487, 540, 568], chests: [120, 220, 320, 420, 520],
    tick: 'DJ-PULT', stamp: 'DROP', sub: 'Disco „Inferno 1024"', finSub: 'DER DANCEFLOOR GEHÖRT DIR', win: 'Letzter Song gespielt. Licht an.',
    elite: ['d_roller', 'd_influ', 'd_bouncer'], summon: ['d_zombie', 'd_roller'],
    pools: [['d_zombie', 'd_zombie', 'd_roller'], ['d_zombie', 'd_roller', 'd_ball', 'd_influ'], ['d_roller', 'd_influ', 'd_zombie', 'd_ball', 'd_fog']] },
  casino: { id: 'casino', name: 'Diamond Casino', short: 'Casino', len: 600, tk: TK15, ts: 1.5, col: 'ye', hx: '#ffc21a',
    gim: 'Roulette alle ~90 s: zufälliger Modifikator für 30 s – doppelte XP, Turbo-Gegner, Gold-Regen, Krit-Fieber … Mini-Spiele: High Roller, Jackpot-Jagd.', unlock: 'disco', hint: 'Schaffe Disco · Classic',
    bossT: [120, 240, 360, 480, 570], swarms: [40, 87, 147, 200, 260, 313, 373, 427, 487, 540, 568], chests: [120, 220, 320, 420, 520],
    tick: 'CROUPIER', stamp: '$$$', sub: 'Diamond Casino', finSub: 'DIE BANK GEHÖRT DIR', win: 'Die Bank ist gesprengt.',
    elite: ['c_dice', 'c_slot', 'c_vault'], summon: ['c_chip', 'c_shark'],
    pools: [['c_chip', 'c_chip', 'c_dice'], ['c_chip', 'c_dice', 'c_dealer', 'c_shark'], ['c_shark', 'c_slot', 'c_chip', 'c_dealer', 'c_dice']] }
};
var MAP_ORDER = ['airport', 'karaoke', 'disco', 'casino'];
function mapDef() { return MAPS[(G && G.map) || 'airport'] || MAPS.airport; }
function mapUnlocked(id) { var M = MAPS[id]; return !!M && (!M.unlock || !!(save.cleared && save.cleared[M.unlock])); }
function runLen() { return G ? (G.endless ? 1e9 : G.len) : RUN_LEN; }
/* Map-Bosse (BjörN-Familie), Namen + Sprüche (erste Zeile = Auftritt) */
var MAP_BOSS = {
  karaoke: { spr: ['kb0', 'kb1', 'kb2', 'kb3', 'kb4'], col: ['pk', 'vi', 'ye', 'mg', 'mg'],
    names: ['Schnulzen-Barde', 'Auto-Tune-BjörN', 'Bierkönig-BjörN', 'Duett-BjörN', 'BjörN Superstar · Der Falsche Ton'],
    lines: [['Dieses Lied ist für dich.', 'Noch eine Strophe. Und noch eine.', 'Mein Herz bricht. Deins gleich auch.', 'Kein Applaus? Dann eben Gewalt.'],
      ['Ich treffe jeden Ton. Digital.', 'Pitch-Korrektur: Ziel erfasst.', 'Bitte nicht live.', 'Robotik ist die neue Romantik.'],
      ['Freibier für alle. Außer dich.', 'Prost. Und tschüss.', 'Die Theke gehört mir.', 'Noch eine Runde. Geht auf dich.'],
      ['Zwei Köpfe, null Taktgefühl.', 'Wir singen im Kanon. Du nicht.', 'Er singt falsch. – Nein, er.', 'Strophe zwei.'],
      ['BjörN Superstar. Autogramme später.', 'Falscher Ton? Das ist Kunst.', 'Lauter.', 'Die Bühne gehört mir.']] },
  disco: { spr: ['db0', 'db1', 'db2', 'db3', 'db4'], col: ['bl', 'wh', 'or', 'te', 'vi'],
    names: ['Bassgewitter-BjörN', 'Glitzer-BjörN', 'BjörN Fever', 'Laser-BjörN', 'DJ BjörN · Drop des Todes'],
    lines: [['Spürst du den Bass?', 'Subwoofer auf elf.', 'Wumm. Wumm. Wumm.', 'Der Boden bebt.'],
      ['Glitzer ist für immer. Du nicht.', 'Ich funkle, du flackerst.', 'Pailletten. Überall.', 'Du bist dran.'],
      ['Diagnose: Fieber.', 'Hüftschwung. Bitte Abstand.', 'Du tanzt wie ein Gepäckband.', 'Disco Inferno. Wörtlich.'],
      ['Laser-Lizenz abgelaufen. Egal.', 'Bitte nicht in den Strahl blicken.', 'Lichtshow. Ohne Sicherheitsabstand.', 'Pew. Ernst gemeint.'],
      ['DJ BjörN legt auf.', 'Warte auf den Drop …', 'Hände hoch. Zum Aufgeben.', 'Mein Set. Du bist Publikum.']] },
  casino: { spr: ['cb0', 'cb1', 'cb2', 'cb3', 'cb4'], col: ['ye', 'ye', 'rd', 'sv', 'au'],
    names: ['BjörN · Hausvorteil', 'Jackpot-BjörN', 'All-In-BjörN', 'Pokerface-BjörN', 'BjörN · Der Croupier'],
    lines: [['Die Bank gewinnt immer.', 'Statistisch bist du schon raus.', 'Hausvorteil: 100 %.', 'Ihr Einsatz, bitte.'],
      ['Drei Kirschen. Du bist Kompott.', 'Jackpot. Für mich.', 'Münzregen.', 'Einmal ziehen, bitte.'],
      ['Alles auf Rot.', 'Ich setze alles. Auf dich.', 'All in.', 'Kein Limit.'],
      ['…', 'Mein Gesicht verrät nichts. Meine Faust schon.', 'Royal Flush.', 'Ich bluffe nie. Fast nie.'],
      ['Faites vos jeux.', 'Die Kugel rollt. Auf dich.', 'Rien ne va plus.', 'Rouge oder noir?']] }
};
var MAP_BOSS_HP = [2800, 7000, 13200, 22100, 39100]; // Runde 9 (Auto-Balancing): −15 % (Kämpfe gegen schwächere Builds zogen sich > 90 s)
/* Zufallsbosse je Map (Muster 0–3 wie am Flughafen: 0 Stempel/Dash, 1 Bomben/Fächer, 2 Dash mit Spur, 3 Fächer/Spirale) */
var MAP_RBOSS = {
  karaoke: [
    { n: 'Barkeeper Brutalo', type: 'rk0', col: 'pk', spd: 44, r: 15, dmg: 16, p: 0, lines: ['Letzte Runde. Für dich.', 'Der Tresen ist zu.', 'Bier verschüttet? Du gleich auch.', 'Trinkgeld? Ich nehm Rache.'] },
    { n: 'DJ Rückkopplung', type: 'rk1', col: 'vi', spd: 52, r: 14, dmg: 15, p: 1, lines: ['Fiiiep.', 'Feedback aufgedreht.', 'Konfetti im Anflug.', 'Wer hält das Mikro vor die Box?'] },
    { n: 'Mister Mikrofonständer', type: 'rk2', col: 'pk', spd: 48, r: 14, dmg: 17, p: 2, lines: ['Ich steh hier nur rum.', 'Kabelsalat für alle.', 'Ständig im Weg.', 'Check, check. Schach.'] },
    { n: 'Die Playback-Queen', type: 'rk3', col: 'ye', spd: 38, r: 16, dmg: 16, p: 3, lines: ['Ich singe nicht. Ich lasse singen.', 'Lippensynchron.', 'Vom Band ist ehrlicher.', 'Stimme? Wozu?'] }],
  disco: [
    { n: 'Nebel-Norbert', type: 'rd0', col: 'sv', spd: 44, r: 15, dmg: 16, p: 0, lines: ['Siehst du mich? Gut.', 'Mehr Nebel.', 'Ich bin die Atmosphäre.', 'Trockeneis im Herzen.'] },
    { n: 'Die Glitzer-Chefin', type: 'rd1', col: 'te', spd: 52, r: 14, dmg: 15, p: 1, lines: ['Selfie mit Explosion?', 'Filter: Zerstörung.', 'Likes oder Leben.', 'Glitzerbomben.'] },
    { n: 'Rollschuh-Rudi', type: 'rd2', col: 'cy', spd: 48, r: 14, dmg: 17, p: 2, lines: ['Achtung, Gegenverkehr.', 'Bremsen? Nie gelernt.', 'Ich roll dich platt.', 'Rollen ist Leben.'] },
    { n: 'Spiegelkugel-Sigrid', type: 'rd3', col: 'wh', spd: 38, r: 16, dmg: 16, p: 3, lines: ['Tausend Spiegel.', 'Dreh dich mit.', 'Ich reflektiere nur.', 'Funkel, funkel.'] }],
  casino: [
    { n: 'Pitboss Pablo', type: 'rc0', col: 'bl', spd: 44, r: 15, dmg: 16, p: 0, lines: ['Sie sind gesperrt.', 'Kartenzähler? Raus.', 'Die Security bin ich.', 'Hausverbot. Auf Lebenszeit.'] },
    { n: 'Die Einarmige Erna', type: 'rc1', col: 'ye', spd: 52, r: 14, dmg: 15, p: 1, lines: ['Ein Arm reicht.', 'Münzen? Bomben.', 'Drück den Hebel.', 'Klingeling. Pech gehabt.'] },
    { n: 'Kredithai Karl', type: 'rc2', col: 'rd', spd: 48, r: 14, dmg: 17, p: 2, lines: ['Zinsen werden fällig.', 'Zahltag. Deiner.', 'Ich beiße. Wie meine Zinsen.', 'Kredit abgelehnt.'] },
    { n: 'Madame Martingale', type: 'rc3', col: 'au', spd: 38, r: 16, dmg: 16, p: 3, lines: ['Ich verdopple einfach.', 'Nach Pech kommt Glück. Für mich.', 'System schlägt Samurai.', 'Noch eine Runde, mon chéri.'] }]
};
/* Durchsagen je Map (Freundes-Easter-Eggs inklusive) */
var MAP_ANNOUNCE = {
  karaoke: [
    'Heiko singt gleich „Halbherzig durch die Nacht". Bitte Ohrstöpsel bereithalten.',
    'Der Song „Henks Hass-Ballade" wurde aus rechtlichen Gründen gestrichen.',
    'Dean, die Bar empfiehlt heute alkoholfrei. Ihre Darmflora hat angerufen.',
    'Paul, bitte singen Sie nicht schon wieder „Pippifax im Mondschein".',
    'Lennart, das Mikrofon ist keine Lanze. Bitte zurücklegen.',
    'Dennis, Ihre Donnerstimme hat das Glas an Tisch 4 zerstört.',
    'Felix, Ihr Fluch auf die Musikbox wurde erfolgreich gelöscht.',
    'Moritz, Ihr Mondschein-Medley beginnt in 3 Minuten.',
    'Tom, das Wort „Terror" steht nicht im Liedtext.',
    'Rojhat, Ihre Rache-Rap-Battle ist für 02:00 Uhr angesetzt.',
    'Sören, bitte zielen Sie mit dem Mikro sorgfältig auf den Mund.',
    'Wichtig: Wer den Refrain nicht kann, singt bitte trotzdem. Lauter.',
    'BjörN wurde auf der Bühne gesichtet. Es ist zu spät für Ohrenschutz.',
    'Happy Hour: Jeder schiefe Ton zählt doppelt.'],
  disco: [
    'Daniel, das Parkett ist kein Fechtboden. En garde – aber im Takt.',
    'Dominik, Ihre Frisur blendet die Lichtanlage. Bitte abdunkeln.',
    'Justyn, Ihr Bumerang-Move ist schon wieder zurückgekommen.',
    'Ludwig, die Langaxt passt nicht in die Garderobe.',
    'Nico, keine Nagelkeulen auf der Tanzfläche. Auch nicht im Takt.',
    'Philipp, der Panzerstecher-Tanz ist verboten. Bitte wieder hinsetzen.',
    'Heiko hat halb getanzt und halb geschlafen. Weiter so.',
    'Henk tanzt aus Hass. Bitte Abstand halten.',
    'Dean, der Darm-Shuffle verunsichert die Gäste.',
    'Rojhat, Ihre Rache ist der Drop. Bitte warten.',
    'Hinweis: Der Nebel ist kein Feueralarm. Meistens.',
    'Die Discokugel ist bewaffnet. Wir übernehmen keine Haftung.',
    'DJ BjörN bittet um Ruhe. Für den Drop.',
    'Noch fünf Platten bis zum Sonnenaufgang. Legt sie auf!'],
  casino: [
    'Paul, Ihr Pippipfeil hat den Roulettekessel getroffen. Rot gewinnt.',
    'Henk, bitte hassen Sie den Croupier nicht so offensichtlich.',
    'Felix, verfluchte Würfel sind am Tisch nicht zugelassen.',
    'Lennart, die Lanze ist kein Billardqueue.',
    'Dennis, Donnerfäuste am Spielautomaten führen zum Hausverbot.',
    'Sören, bitte setzen Sie Ihre Streitschleuder-Steine nicht als Jetons ein.',
    'Tom, der Terror am Pokertisch ist beendet. Danke.',
    'Moritz, der Mond ist kein gültiger Einsatz.',
    'Dean, die Darmbakterien haben das Buffet gewonnen.',
    'Rojhat, Ihre Rache wird an der Kasse ausgezahlt.',
    'Wir erinnern: Die Bank gewinnt immer. Außer heute vielleicht.',
    'Glücksspiel kann süchtig machen. Neon-Samurai auch.',
    'BjörN wurde beim Kartenzählen erwischt. Er zählt bis drei.',
    'Am Tisch 7 wird gerade ein Jetonstapel lebendig. Bitte ignorieren.']
};
/* Apu-/Urek-Sprüche je Map und für Urek */
var LINES_MAP = {
  karaoke: ['Wer hat den Song gewählt?', 'Falscher Ton.', 'Ich sing nicht.', 'Applaus ist optional.', 'Zugabe? Lieber nicht.'],
  disco: ['Ich schneide im Takt.', 'Zu viel Nebel.', 'Nächste Platte.', 'Die Kugel blendet.', 'Der Bass ist okay.'],
  casino: ['Ich setze auf mich.', 'Die Bank verliert heute.', 'Rien ne va plus.', 'Glück ist überbewertet.', 'Kein Einsatz. Nur Klinge.']
};
var LINES_UREK = {
  idle: ['Katana? Ich hab Fäuste.', 'Komm her. Alle.', 'Zu leicht.', 'Ich spür nichts.', 'Das war Aufwärmen.', 'Mehr Gewicht, bitte.', 'Ruhig bleiben. Zuschlagen.', 'Das Licht bleibt an.'],
  level: ['Schwerer.', 'Stärker. Gut.', 'Merkt man.', 'Noch ein Satz.'],
  boss: ['Du bist groß. Egal.', 'Endlich was zum Schlagen.', 'Eine Runde, BjörN.', 'Handschuhe brauch ich nicht.'],
  bossKill: ['K.O.', 'Bleib liegen.', 'Nächster.', 'Ring frei.'],
  rboss: ['Noch einer. Her damit.', 'Ring frei.', 'Du stehst im Weg.'],
  rbossKill: ['Erste Runde.', 'Danke für die Truhe.', 'Zu weich.'],
  lowHp: ['Nur ein Kratzer.', 'Jetzt werd ich wach.', 'Schmerz ist Training.', 'Steh noch.'],
  ult: ['Licht aus.', 'Platt.', 'Leuchtturm.', 'Das war\'s.'],
  evo: ['Neues Spielzeug.', 'Gefällt mir.', 'Mehr Wumms.'],
  streak: ['Wie Sandsäcke.', 'Weiter.', 'Kombo.', 'Alle auf einmal. Auch gut.']
};

/* ======================= Zustand ======================= */
var mode = 'menu';           // menu | play
var paused = false, levelOpen = false, ended = false;
var G = null;                // aktueller Lauf
var P = null;                // Spieler
var ST = {};                 // abgeleitete Werte
var en = [];                 // Gegner
var ebul = [];               // Gegner-Projektile
var proj = [];               // Spieler-Projektile (Klingenwellen, Granaten)
var strikes = [];            // Orbital-Laser
var bolts = [];              // Blitz-Visuals
var slashes = [];            // Katana-Visuals
var gems = [];
var items = [];              // heal / magnet / core
var cuts = [];               // Ulti-Schnittlinien
var clouds = [];             // Giftwolken (Dean's Darmbakterien)
var hass = [];               // Hass-Strahlen (Henk's Hass)
var thrusts = [];            // Degen-/Lanzenstiche
var rcuts = [];              // bildschirmweite Schnitte (Rojhat's Rache)
var shocks = [];             // Keulen-Schockwellen
var PROJCAP = 240, CLOUDCAP = 26, HASSCAP = 5;
var SRC = 'katana';          // aktuelle Schadensquelle (Statistik pro Waffe)
var evoOpen = false, evoChoices = [], evoT0 = 0;
var flashC = 0, flashCK = 'ye';
var CHEST_TIMES = [180, 300, 420, 540];
var eid = 1;
var realT = 0;
var trauma = 0, shakeX = 0, shakeY = 0;
var hitstop = 0, hitstopCd = 0;
var flashW = 0, flashR = 0;
var frameHits = 0, frameCrit = false, lightHits = 0, lightCd = 0, gemSfxCd = 0, hitCd = 0, frameHitFn = null, frameHitMain = false, lightMain = false, hitBgK = .55;
/* Playtest 4: weniger Sound-Aufrufe – jeder Effekt-Sound höchstens einmal pro Frame, Treffer-Sound höchstens alle 70 ms
   (Treffer aller Waffen werden gesammelt; rote Waffen haben eigene Treffer-Sounds, die den normalen ersetzen) */
var sfxF = {};
function sfx1(n, a, b) { var k = n + (a === true ? '!' : ''); if (sfxF[k]) return; sfxF[k] = 1; sfx(n, a, b); }
function sfx1S(n, a, b) { var k = n + (a === true ? '!' : ''); if (sfxF[k]) return; sfxF[k] = 1; sfxS(n, a, b); }
var HITSFX = { rache: 'greatHit', darm: 'spellHit', hass: 'daggerHit', fist: 'punch', hammer: 'hammerHit', flut: 'punch', himmel: 'hammerHit' };
var camX = 0, camY = 0;
var alertTxt = '', alertT = 0, alertCol = 'mg', alertSub = '';
var ult = null, fin = null;
var fps = 60;

/* ---- Runde 10: adaptiver Qualitäts-Regler (VFX-Dichte 0,3–1) ----
   Misst die echte Bildrate (rAF-Abstand) in 0,5-s-Fenstern: zu langsam → weniger Funken/Glows/Zahlen, stabil schnell → langsam wieder mehr.
   Desktop startet bei 1 (Aussehen wie bisher), Mobil bei 0,7 (max. 0,85), Sparmodus (lowQ) bei 0,5 (max. 0,6). */
var QG = 1, QP = 1, QGT = 0, QGN = 0, QGS = 0, QGgood = 0, dbgQG = null;
var fxHitN = 0, fxKillN = 0, fxGlowN = 0; // VFX-Budget je Frame (Treffer-Funken, Todes-Explosionen, kleine Glows)
function glowOk() { return ++fxGlowN <= 6 + 24 * QG; }
function qgMax() { return lowQ ? .6 : MOB ? .85 : 1; }
function qgSet(v) { QG = clamp(v, .3, 1); QP = MOB ? QG * .7 : QG; }
function qgReset() { qgSet(dbgQG != null ? dbgQG : lowQ ? .5 : MOB ? .7 : 1); QGT = QGN = QGS = 0; QGgood = 0; }
function qgWatch(raw) {
  if (dbgQG != null) { if (QG !== dbgQG) qgSet(dbgQG); return; }
  if (mode !== 'play' || !G || paused || levelOpen || evoOpen || ended || G.dead || dbgSpeed > 1 || dbgNoAutoQ || raw > .25 || raw <= 0) { QGT = QGN = QGS = 0; return; }
  QGT += raw; QGN++; QGS += raw;
  if (QGT < .5) return;
  var avg = QGS / QGN * 1000; QGT = QGN = QGS = 0; // ms je Frame im Fenster
  if (avg > 21) { qgSet(QG - (avg > 33 ? .15 : .08)); QGgood = 0; }
  else if (avg < 18.2) { if (++QGgood >= 4 && QG < qgMax()) { qgSet(min(qgMax(), QG + .05)); QGgood = 2; } }
  else QGgood = 0;
  if (QG > qgMax()) qgSet(qgMax());
}
var audLP = null;
function audLowPower() { // Audio-Sparmodus (audio.js) auf Mobil / im Grafik-Sparmodus
  var on = !!(MOB || lowQ); if (on === audLP) return; audLP = on;
  try { if (W.AUD && typeof W.AUD.setLowPower === 'function') W.AUD.setLowPower(on); } catch (e) {}
}

/* ---- Pools (Ringpuffer) ---- */
var PCAP = 900, parts = new Array(PCAP), pIdx = 0;
for (var _i = 0; _i < PCAP; _i++) parts[_i] = { l: 0, m: 1, x: 0, y: 0, vx: 0, vy: 0, c: 'wh', s: 1, t: 0, d: 0, g: 0 };
// t: 0 = Pixel, 1 = Funken-Strich, 2 = Ring, 3 = Glow
function part(x, y, vx, vy, life, c, s, t, drag, g) {
  if (QP < .999) { // Runde 10: Dichte nach Qualitäts-Regler (Mobil −30 %); Ringe bleiben, Glows erst bei niedriger Qualität weniger
    if (t === 2) {} else if (t === 3) { if (QG < .7 && rnd() > QG * 1.4) return PDUMMY; } else if (rnd() > QP) return PDUMMY;
  }
  var p = parts[pIdx]; pIdx = (pIdx + 1) % PCAP;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.l = life; p.m = life; p.c = c; p.s = s; p.t = t | 0; p.d = drag || 0; p.g = g || 0;
  return p;
}
function sec3() { return R3 && !!BGW[SRC]; } // Zweitwaffe (nicht die Charakterwaffe): Effekte zurückgenommen
function burst(x, y, n, c, spd, life, size) {
  if (sec3()) { n = ceil(n * .4); spd *= .8; size = 1; }
  for (var i = 0; i < n; i++) {
    var a = rnd() * TAU, v = spd * rr(.3, 1);
    part(x, y, cos(a) * v, sin(a) * v, life * rr(.6, 1.2), c, size || 1, rnd() < .35 ? 1 : 0, 4);
  }
}
function ring(x, y, r, c, life) { if (sec3()) { if (c === 'wh') return; r *= .85; life *= .7; } part(x, y, r, 0, life, c, 1, 2); }

var NCAP = 180, nums = new Array(NCAP), nIdx = 0, nLive = 0;
for (_i = 0; _i < NCAP; _i++) nums[_i] = { l: 0, x: 0, y: 0, vx: 0, vy: 0, v: 0, c: false, m: 1, k: 0, s: '', st: 'n', e: null, cs: null, cst: '', cw: 0, ch: 0, cR: 1, cx: 0, cy: 0 };
var NUMSTY = { rache: 1, ulti: 0, darm: 2, hass: 3 }; // Playtest 4: rote Waffen mit eigenen Zahlenfarben
/* Runde 10: Option „Schadenszahlen" (0 An · 1 Nur Krits · 2 Aus), Obergrenze sichtbarer Zahlen (Mobil niedriger, sinkt mit dem Qualitäts-Regler),
   schnelle Folgetreffer auf denselben Gegner werden zu einer Zahl zusammengefasst */
function numCap() { return MOB ? round(26 + 44 * QG) : round(70 + 110 * QG); }
function dmgNum(x, y, v, crit, e) {
  var ns = save.nums | 0; if (ns === 2 || (ns === 1 && !crit)) return;
  var k = NUMSTY[SRC] || 0, n;
  if (e) { // Zusammenfassen: Zahl desselben Gegners, gleicher Stil, noch jung
    n = e.dn;
    if (n && n.e === e && n.l > 0 && n.c === crit && n.k === k && n.m - n.l < (MOB ? .32 : .14)) {
      n.v += v; n.s = crit ? n.v + '!' : String(n.v); if (!crit) n.vy = min(n.vy, -30); return;
    }
  }
  var cap = numCap(); if (nLive >= (crit ? cap * 1.35 : cap)) return; // Krits dürfen etwas über die Grenze
  nLive++;
  n = nums[nIdx]; nIdx = (nIdx + 1) % NCAP;
  n.x = x + rr(-4, 4); n.y = y - 4; n.vx = rr(-14, 14); n.vy = crit ? -70 : -48; n.v = v; n.c = crit; n.k = k;
  n.s = crit ? v + '!' : String(v); n.st = crit ? (k ? 'C' + k : 'c') : (k ? 'r' + k : 'n'); n.e = e || null;
  n.l = n.m = crit ? .95 : .62;
  if (e) e.dn = n;
}

/* Rabenfedern (nicht additiv, dunkel) */
var FCAP = 160, feath = new Array(FCAP), fIdx = 0;
for (_i = 0; _i < FCAP; _i++) feath[_i] = { l: 0, m: 1, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 };
function feathers(x, y, n, spd) {
  if (QP < .999) n = max(1, round(n * QP)); // Runde 10: Dichte nach Qualitäts-Regler
  for (var i = 0; i < n; i++) {
    var f = feath[fIdx], a = rnd() * TAU, v = (spd || 80) * rr(.3, 1); fIdx = (fIdx + 1) % FCAP;
    f.x = x + rr(-4, 4); f.y = y + rr(-4, 4); f.vx = cos(a) * v; f.vy = sin(a) * v - 20; f.r = rnd() * TAU; f.vr = rr(-6, 6); f.l = f.m = rr(.7, 1.4);
  }
}

var GEMCAP = 400;
function dropGem(x, y, v) {
  if (gems.length > 60) { // Runde 10: bei vielen Kristallen nahe beieinander liegende zusammenlegen (gleiche XP, weniger Zeichenaufrufe)
    for (var i = gems.length - 1, j = 0; i >= 0 && j < 14; i--, j++) { var o = gems[i]; if (!o.pull && abs(o.x - x) < 7 && abs(o.y - y) < 7) { o.v += v; o.k = gemKind(o.v); return; } }
  }
  if (gems.length >= (MOB ? round(140 + 160 * QG) : GEMCAP)) {
    var g0 = gems[(rnd() * gems.length) | 0]; g0.v += v; g0.k = gemKind(g0.v); return;
  }
  gems.push({ x: x + rr(-3, 3), y: y + rr(-3, 3), v: v, k: gemKind(v), pull: false, sp: 0, ph: rnd() * TAU });
}
function gemKind(v) { return v <= 1 ? 'gem1' : v <= 5 ? 'gem2' : 'gem3'; }

/* ---- Spatial Hash ---- */
var GS = 32, HB = 4096, head = new Int32Array(HB), nxt = new Int32Array(4096), qstamp = 1;
function hk(cx, cy) { return (Math.imul(cx, 92837111) ^ Math.imul(cy, 689287499)) & (HB - 1); }
function gridBuild() {
  head.fill(-1);
  var n = min(en.length, nxt.length);
  for (var i = 0; i < n; i++) { var e = en[i], k = hk(floor(e.x / GS), floor(e.y / GS)); nxt[i] = head[k]; head[k] = i; }
}
function query(x, y, r, fn) {
  qstamp++;
  var m = r + 28, x0 = floor((x - m) / GS), x1 = floor((x + m) / GS), y0 = floor((y - m) / GS), y1 = floor((y + m) / GS), cnt = 0;
  for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
    for (var i = head[hk(cx, cy)]; i >= 0; i = nxt[i]) {
      var e = en[i]; if (!e || e.q === qstamp) continue; e.q = qstamp;
      if (e.dead) continue;
      var dx = e.x - x, dy = e.y - y, rr2 = r + e.r;
      if (dx * dx + dy * dy <= rr2 * rr2) { cnt++; if (fn(e, dx, dy) === false) return cnt; }
    }
  }
  return cnt;
}
function nearest(x, y, maxD, exclude) {
  var best = null, bd = maxD * maxD;
  query(x, y, maxD, function (e, dx, dy) {
    if (exclude && exclude[e.id]) return; var d = dx * dx + dy * dy; if (d < bd) { bd = d; best = e; }
  });
  return best;
}

/* ======================= Werte berechnen ======================= */
function pl(id) { return (G && G.pas[id]) | 0; }
function wl(id) { return (G && G.wep[id]) | 0; }
/* Runde 17 (Playtest): Spielerschaden wächst im späteren Lauf mit – ab Stufe 10 je Stufe +1,3 % (Apu +1,8 %, er fiel in der Simulation ab Minute 5 zurück), dazu +10 % je legendärer und +20 % für eine rote Waffe */
function lateDmgK() {
  if (!G) return 1; var n = 0, r = 0, k; for (k in G.wep) { if (WEAPONS[k].rar === 2) n++; else if (WEAPONS[k].rar === 3) r = 1; }
  return (1 + (G.char === 'apu' ? .018 : .013) * clamp((G.level | 0) - 10, 0, 60)) * (1 + .1 * min(n, 5) + .2 * r);
}
function recalc() {
  var oldMax = ST.maxHp || 0, C = charDef(), ov = (G && G.ovN) | 0;
  ST.dmg = (1 + .15 * pl('kraft')) * (1 + .05 * shopLv('str')) * DMG_OUT * C.dmg * (1 + .08 * ov) * (1 + .05 * pl('leucht') + .05 * pl('kampf')) * lateDmgK(); // Runde 8: Überlauf-Bonus nach „alles ausgebaut" · Runde 13: Perks
  ST.crit = C.crit + .04 * pl('ziel') + .02 * shopLv('pre') + .03 * pl('rabe');
  ST.critMul = 2 + .25 * pl('ueber') + .15 * ov + .1 * pl('rabe');
  ST.area = 1 + .15 * pl('linse');
  ST.cd = max(.42, 1 - .07 * pl('takt') - .05 * pl('kampf')) / 1.2 / min(1.25, 1 + .01 * ov); // Tempo ×1,2 · Überlauf: +1 % Tempo pro Stufe (max +25 %)
  ST.spd = C.spd * (1 + .08 * pl('servo')) * (1 + .04 * shopLv('agi'));
  ST.maxHp = C.hp + 15 * pl('panzer') + 10 * shopLv('arm') + 12 * pl('leucht');
  ST.armor = pl('panzer') + C.armor;
  ST.regen = .4 * pl('nanit');
  ST.magnet = 40 * (1 + .25 * pl('magnet')) * (1 + .15 * shopLv('mag'));
  ST.xp = (1 + .10 * pl('lern')) * (1 + .05 * shopLv('xp'));
  // Lebensraub: Katana-Linie heilt immer etwas (1 HP / 70 Schaden), Vampir-Chip + Blutdurst wirken auf alle Waffen; Limit pro Sekunde
  ST.lsKat = 1 / 70;
  ST.ls = .008 * pl('vamp') + .003 * shopLv('vamp');
  ST.lsCap = 1.5 + 1 * pl('vamp') + .3 * shopLv('vamp');
  if (G && G.buf) { // Runde 9: Mini-Spiel-Buffs
    if (bufOn('goose')) ST.dmg *= 1.25;
    if (bufOn('prio')) { ST.spd *= 1.25; ST.magnet *= 1.5; }
    if (bufOn('fever')) ST.cd /= 1.2;
    if (bufOn('luck')) ST.crit += .15;
  }
  arcST(); // Runde 15: ARCANA-Karten
  if (P && oldMax && ST.maxHp > oldMax) P.hp += ST.maxHp - oldMax;
  if (P) P.hp = min(P.hp, ST.maxHp);
}

/* ======================= Lauf starten ======================= */
function newRun() {
  var chId = CHARS[save.char] && charUnlocked(save.char) ? save.char : 'apu', mapId = MAPS[save.map] && mapUnlocked(save.map) ? save.map : 'airport', M = MAPS[mapId];
  var endless = save.mode === 'endless', w0 = CHARS[chId].wep, wst = {}; wst[w0] = 1;
  setupMapTimes(M, endless);
  G_TK = M.tk; G_TS = M.ts || 1;
  G = {
    char: chId, skin: selSkin(chId), map: mapId, endless: endless, len: M.len, ovN: 0, auraSeen: 0, dpsCur: {}, dpsHist: [], dpsT: 0, dpsBi: 0, stCur: 0, stHist: [],
    t: 0, kills: 0, level: 1, xp: 0, need: xpNeed(1), pend: 0,
    wep: wst, wepOrder: [w0], pas: {}, pasOrder: [],
    maxHit: 0, totalDmg: 0, bossKills: 0, bossNext: 0, bossWarned: -1, crBonus: 0,
    ult: min(1, .2 * shopLv('ult')), ultUses: 0, revive: shopLv('rev') > 0, won: false, over: false,
    spawnT: 0, swarmIdx: 0, katT: .3, katN: 0, kat2: -1, droneA: 0, empT: 0, empPulse: 0, nadeT: 1.2, chainT: 1.6, laserT: 2.5,
    dagT: .8, arT: 1, clubT: 1.5, slT: 1.2, knT: 1, rapT: .6, toxT: .5, infT: .3, hassT: 1,
    kan: null, evoQ: [], evoN: 0, banner: null, chestIdx: 0, dmgBy: {}, found: [],
    regenAcc: 0, dead: false, deadT: 0, god: false,
    lsAcc: 0, lsBud: 0, lsShow: 0, lsShowT: 0, rerolls: REROLLS, lvStreak: [], puK: [], puT: -1e9, puN: 0, full: false, killWin: 0, killStreakCd: 0,
    eliteT: rr(60, 75), eliteUsed: {}, eliteKills: 0, annT: rr(20, 28), annN: 0, annUsed: {}, stUsed: {}, apuQ: null,
    gemsN: 0, chests: 0, hurtN: 0, revUsed: false, primeKill: false, primeFin: false, achT: .5, achRun: [],
    hurtBy: {}, gs: null, gsT: .5, gsN: 0, aura: null, auraT: 4, autoFb: null, ultTierSeen: 0, ultBanner: null,
    rbT: rr(60, 75), rbN: 0, rbKills: 0, rbLast: -1
  };
  if (discover(w0)) persist();
  initMapState();
  ST = {};
  recalc();
  if (save.mode === 'rush') G.rushOn = true;
  skInit(); // Runde 13: Fähigkeiten-Slots aus dem Charakter-Kit
  P = { x: 0, y: 0, hp: ST.maxHp, r: 5, tx: 0, ty: 0, mv: false, aim: 0, fl: false, inv: 0, anim: 0, mk: 0, vx: 0, vy: 0, hold: 0 };
  en.length = 0; ebul.length = 0; proj.length = 0; strikes.length = 0; bolts.length = 0; slashes.length = 0;
  gems.length = 0; items.length = 0; cuts.length = 0;
  clouds.length = 0; hass.length = 0; thrusts.length = 0; rcuts.length = 0; shocks.length = 0; hzs.length = 0;
  kcuts.length = 0; kghost.length = 0; nfeath.length = 0; tides.length = 0; hrings.length = 0; auraFx.length = 0; // Runde 13
  lanes.length = 0; talks.length = 0; tick = null; hudB = 0;
  head.fill(-1); // Spatial-Hash leeren (keine veralteten Indizes aus dem letzten Lauf)
  for (i = 0; i < FCAP; i++) feath[i].l = 0;
  evoOpen = false; flashC = 0; arcMode = null; arcDraw = null; redOffer = null; // Runde 15
  for (var i = 0; i < PCAP; i++) parts[i].l = 0;
  for (i = 0; i < NCAP; i++) nums[i].l = 0;
  cracks.length = 0; eyeSmoke.length = 0; floats.length = 0; bubble = null; flashD = 0; slowMo = 0; sakT = 0; sakRate = 0; sayCd = 0; idleT = rr(18, 28); rrBusy = false;
  for (i = 0; i < PETCAP; i++) petals[i].l = 0;
  trauma = 0; shakeBoost = 0; zoomP = 0; chroma = 0; bloomK = 0; hitstop = 0; hitstopCd = 0; flashW = 0; flashR = 0; ult = null; fin = null; alertT = 0;
  camX = -VW / 2; camY = -VH / 2;
  paused = false; levelOpen = false; ended = false; evoOpen = false;
  mode = 'play';
  showScreen(null);
  setMapAud(mapId);
  music('game');
  if (G.rushOn) { rushInit(); showAlert(TX('BJÖRN-KONFERENZ'), TX('Fünf BjörN, keine Pause. Stell dein Team zusammen.'), 'rd', 2.6); return; }
  showAlert(endless ? TX('ENDLOS-MODUS') : TX('ÜBERLEBE ') + fmtT(M.len), M.sub + (endless ? TX(' · so lange du kannst') : ''), M.col === 'bl' ? 'cy' : M.col === 'ye' ? 'ye' : M.col, 2.4);
}
/* Runde 8: Termine je Map; Endlos: Bosse/Schwärme/Truhen laufen weiter (Bosse rotieren, HP steigt pro Runde) */
function setupMapTimes(M, endless) {
  BOSS_TIMES = M.bossT.slice(); SWARMS = M.swarms.slice(); CHEST_TIMES = M.chests.slice();
  if (!endless) return;
  var bi = M.id === 'airport' ? 100 : 120, lb = BOSS_TIMES[BOSS_TIMES.length - 1], k;
  for (k = 1; k <= 120; k++) BOSS_TIMES.push(lb + k * bi);
  var ls = SWARMS[SWARMS.length - 1]; for (k = 1; k <= 300; k++) SWARMS.push(ls + k * 45);
  var lc = CHEST_TIMES[CHEST_TIMES.length - 1]; for (k = 1; k <= 120; k++) CHEST_TIMES.push(lc + k * 100);
}
/* ======================= Boss-Rush „BjörN-Konferenz" (25.12.) =======================
   Erst RUSH_START Stufen (als Power-Ups zu 2–3) wählen, dann die fünf BjörN der Map nacheinander, ohne Wellen, Events und Map-Gimmicks. Zwischen den Kämpfen gibt es
   RUSH_PER Upgrades und eine Karte (Heilung, Extra-Upgrades oder Ulti). Gewertet wird die reine Kampfzeit (G.rush.time). Boss-HP sind fest (RUSH_HP),
   damit Zeiten vergleichbar sind; G.t springt je Boss auf seinen Termin im Classic-Lauf, damit Gegnerschaden und Transzendenz passen.
   G.rush = { n: aktueller Boss, ph: 'build' | 'warn' | 'fight' | 'rest', t, time, split: [Kampfzeiten], ask: Karte noch offen } · Bestzeiten: save.rush[map] = { t, char, d } */
var RUSH_START = 14, RUSH_PER = 5, RUSH_UP = 3, RUSH_HP = [8500, 28000, 80000, 180000, 330000], RUSH_ULT = .03;
function fmtR(s) { var n = floor(max(0, s) * 10 + .01), m = floor(n / 600), x = (n - m * 600) / 10; return m + ':' + (x < 10 ? '0' : '') + x.toFixed(1).replace('.', I18.lang() === 'en' ? '.' : ','); }
function rushBest(map) { var r = save.rush && save.rush[map]; return r && r.t > 0 ? r : null; }
function rushLv(n) { G.level += n; for (var k; n > 0; n -= k) { k = n === 4 || n === 2 ? 2 : min(3, n); puAdd(k); } G.xp = 0; G.need = xpNeed(G.level); recalc(); checkUltTier(); checkAuraStage(); }
function rushInit() {
  G.rush = { n: 0, ph: 'build', t: 0, time: 0, split: [], ask: false }; G.len = 1e9; G.cp = null; G.rou = null; G.spot = null; G.bossNext = BOSS_TIMES.length; G.eliteT = G.rbT = G.annT = 1e9; G.t = 1;
  rushLv(RUSH_START);
}
function rushAsk() { // Karte zwischen den Kämpfen
  curChoices = [{ t: 'r', id: 'heal' }, { t: 'r', id: 'up' }, { t: 'r', id: 'ult' }]; G.pend++; levelOpen = true; rrBusy = false; tapMark(); sfx('levelup');
  var box = D.getElementById('cards'); if (!box) { levelOpen = false; G.pend--; return; }
  box.classList.remove('shuffle'); renderCards(box); showScreen('scr-level');
}
function rushCard(id) {
  if (id === 'heal') return { icon: 'heal', name: TX('Kaffeepause'), kind: TX('TAGESORDNUNG'), lv: 0, desc: TX('Heilt 70 % deiner HP.'), rar: -1 };
  if (id === 'up') return { icon: 'lern', name: TX('Überstunden'), kind: TX('TAGESORDNUNG'), lv: 0, desc: TX('Ein zusätzliches Power-Up mit 3 Stufen.'), rar: -1 };
  return { icon: 'kraft', name: TX('Chefsache'), kind: TX('TAGESORDNUNG'), lv: 0, desc: TX('Ulti sofort voll geladen, +20 % HP.'), rar: -1 };
}
function rushApply(id) {
  if (id === 'heal') { P.hp = min(ST.maxHp, P.hp + ST.maxHp * .7); sfx('heal'); }
  else if (id === 'up') rushLv(RUSH_UP);
  else { G.ult = 1; P.hp = min(ST.maxHp, P.hp + ST.maxHp * .2); }
}
function rushBossOn() { for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead) return true; return false; }
function rushUpdate(dt) {
  var R = G.rush, i;
  if (R.ph === 'build') { // Karten werden gewählt (update() öffnet sie über G.pend), danach Vorwarnung
    if (G.pend > 0 || G.evoQ.length) return;
    if (R.ask) { R.ask = false; rushAsk(); return; }
    R.ph = 'warn'; R.t = 0; sfx('siren');
    showAlert(R.n === 4 ? TX('LETZTER TAGESORDNUNGSPUNKT') : TX('TAGESORDNUNGSPUNKT ') + (R.n + 1), bossNameOf(R.n), 'rd', 2.4); return;
  }
  R.t += dt;
  if (R.ph === 'warn') {
    if (R.t < 2.4) return;
    G.t = max(G.t, BOSS_TIMES[R.n]); spawnBoss(R.n); R.ph = 'fight'; R.t = 0;
  } else if (R.ph === 'fight') {
    R.time += dt; G.ult = min(1, G.ult + RUSH_ULT * dt);
    if (rushBossOn()) return;
    R.split.push(R.t); R.ph = 'rest'; R.t = 0; ebul.length = 0; hzs.length = 0; lanes.length = 0; SRC = 'debug';
    for (i = 0; i < en.length; i++) if (!en[i].dead) killEnemy(en[i], rnd() * TAU);
    floatLabel('BjörN ' + (R.n + 1) + '/5 · ' + fmtR(R.split[R.n]), '#ffd84a');
  } else if (R.ph === 'rest') { // Zeit zum Einsammeln des Datenkerns
    P.inv = max(P.inv, .3); if (R.t < (R.n === 4 ? 1.6 : 3)) return;
    if (R.n === 4) { startFinisher(); return; }
    for (i = 0; i < items.length; i++) if (items[i].k === 'core' || items[i].k === 'chest') { items[i].x = P.x; items[i].y = P.y; }
    R.n++; R.ph = 'build'; R.ask = true; rushLv(RUSH_PER);
  }
}
function rushEnd(won) { // Bestzeit speichern
  var R = G.rush, b = rushBest(G.map); if (!won || G.cheat || (b && b.t <= R.time)) return false;
  save.rush = save.rush || {}; save.rush[G.map] = { t: floor(R.time * 10) / 10, char: G.char, d: Date.now() }; return true;
}
function xpBase(lv) { // Playtest 2: ab Lv 18 zunehmend steiler (Ziel ≈ Lv 30 bei 5:00, ≈ Lv 55 bei 10:00)
  var b = 5 + (lv - 1) * 4.3 + Math.pow(lv - 1, 1.82) * .58, a = max(0, lv - 18);
  var early = 1 + .55 * max(0, 11 - lv) / 10; // Runde 8: Level 1–10 langsamer (Lv 1 ≈ +50 %, ab Lv 11 unverändert)
  return b * (1 + .165 * a) * early;
}
function xpNeed(lv) { // Runde 16: Lv 1–15 etwa halb so schnell, danach ~30 % günstiger (Lv 15 ≈ 1:15 statt 0:40, Endlevel wie vorher)
  if (lv <= 15) return floor(xpBase(lv) * (3.5 - .7 * (lv - 1) / 14));
  return floor(max(xpBase(15) * 2.8, xpBase(lv) * .7));
}
function showAlert(t, sub, col, dur) { alertTxt = t; alertSub = sub || ''; alertCol = col || 'mg'; alertT = dur || 2; }
function addTrauma(v) { trauma = min(1, trauma + v); }
function doHitstop(d, cdv) { if (hitstopCd > 0) return; hitstop = max(hitstop, d); hitstopCd = cdv || .22; }

/* ======================= Gegner ======================= */
var ECAP = 850; // Runde 8: +20 %
var ECAP_OLD = 1104; // Playtest 2: +20% Gegner · Playtest 3: +15% · Playtest 4: +50 % (Ziel max. 828 + Schwärme)
function spawnEnemy(type, x, y, hm) {
  if (en.length >= ECAP) return null;
  var T = ETYPES[type], hp = T.hp * (hm || hpMul(G.t)) * DIFF_HP * (G.rouMod === 'hp' ? 1.5 : 1) * endK(G.t) * arcK('ehp'); // Runde 15: Arcana-Fluch Gegner-HP
  var e = { id: eid++, type: type, x: x, y: y, hp: hp, mhp: hp, spd: T.spd * ESPD * spdCls(type) * rr(.9, 1.1), dmg: T.dmg * dmgMul(G.t) * arcK('edmg'), r: T.r, xp: T.xp, kbr: T.kb, big: !!T.big,
    col: T.col, kx: 0, ky: 0, fl: 0, slow: 0, cdD: 0, ph: rnd() * 10, q: 0, dead: false, boss: false, fire: rr(1.5, 3), mx: 0, my: 0, mt: 0 };
  en.push(e); return e;
}
function spawnPos(ahead, a) { // Runde 11: Richtung aus den aktiven Wellen-Sektoren (nie aus der Lückenrichtung)
  if (a == null) a = G ? wvAngle() : rnd() * TAU;
  var R = sqrt(PVW * PVW + PVH * PVH) / 2 + rr(12, 40);
  return [P.x + cos(a) * R, P.y + sin(a) * R];
}
function pickType() {
  var t = tS(), tot = 0, k, w = [];
  var mp = G.map || 'airport';
  for (k in ETYPES) if (t >= ETYPES[k].unlock && (ETYPES[k].any || (ETYPES[k].map || 'airport') === mp)) { var v = eWeight(k, t); w.push(k, v); tot += v; }
  var r = rnd() * tot;
  for (var i = 0; i < w.length; i += 2) { r -= w[i + 1]; if (r <= 0) return w[i]; }
  return mp === 'airport' ? 'drone' : MAPS[mp].pools[0][0];
}
var SWARMS = [50, 95, 160, 215, 280, 330, 400, 450, 520, 565];
function updateSpawns(dt) {
  if (dbgNoSpawn) return;
  var t = G.t;
  wvUpdate(dt); evUpdate(dt); // Runde 11
  var bossK = 1; for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead) bossK = min(bossK, en[i].rb != null ? .7 : BOSS_MOB_K);
  var tc = tS(t), target = min(994 * MOB_K, (18 + tc * .7 * (G.map !== 'airport' ? .8 : 1)) * DIFF_N) * bossK * (bufOn('boo') ? 1.35 : 1) * min(1.6, arcK('cnt')); // Runde 15: Arcana-Fluch +Gegner (gedeckelt, ECAP bleibt)
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    G.spawnT = .1;
    var need = target - en.length, n = min(need, (3 + tc / 50) * DIFF_N);
    var ba = wvAngle(), stp = min(.07, 1.1 / max(1, n)); // Runde 11: pro Tick ein kleiner Bogen im Sektor
    for (i = 0; i < n; i++) { var p = spawnPos(false, ba + (i - n / 2) * stp + rr(-.03, .03)); spawnMob(pickType(), p[0], p[1]); }
  }
  // Schwarm-Events
  if (G.swarmIdx < SWARMS.length && t >= SWARMS[G.swarmIdx]) { swarm(G.swarmIdx); G.swarmIdx++; }
  // Diamant-Truhen
  if (G.chestIdx < CHEST_TIMES.length && t >= CHEST_TIMES[G.chestIdx]) { G.chestIdx++; spawnChest(); }
  // Bosse
  var bn = G.bossNext;
  if (bn < BOSS_TIMES.length) {
    if (G.bossWarned < bn && t >= BOSS_TIMES[bn] - 3) {
      G.bossWarned = bn; sfx('siren');
      var bwi = bn % 5;
      if (bwi === 4 && G.map === 'airport') showAlert(TX('TOWER-ALARM'), TX('BjörN Prime übernimmt den Luftraum!'), 'rd', 3);
      else showAlert(bwi === 4 ? TX('FINALBOSS') : TX('WARNUNG'), bossNameOf(bwi) + (bn >= 5 ? TX(' (Runde ') + (floor(bn / 5) + 1) + ')' : '') + TX(' nähert sich!'), 'rd', 3);
    }
    if (t >= BOSS_TIMES[bn]) { spawnBoss(bn); G.bossNext++; }
  }
  updateRBoss(dt);
}
function spawnChest(x, y) {
  if (x === undefined) { var a = rnd() * TAU; x = P.x + cos(a) * 75; y = P.y + sin(a) * 55; }
  items.push({ k: 'chest', x: x, y: y, ph: 0 });
  burst(x, y, 24, 'ye', 120, .6, 2); ring(x, y, 40, 'ye', .5);
  showAlert(TX('DIAMANT-TRUHE'), TX('Ganz in deiner Nähe aufgetaucht!'), 'ye', 2.2); sfx('chest');
}
function swarm(i) {
  var t = tS(), hm = hpMul(G.t) * .8, type, n, k;
  var pool = t < 120 ? ['drone', 'drone', 'dog'] : t < 240 ? ['junkie', 'drone', 'dog', 'bomb'] : t < 400 ? ['bag', 'junkie', 'cyborg', 'spider', 'ghost', 'bomb'] : ['cyborg', 'bag', 'mech', 'junkie', 'spider', 'ghost', 'dog'];
  var MP = mapDef(); if (MP.pools) pool = MP.pools[t < 200 ? 0 : t < 480 ? 1 : 2];
  showAlert(TX('SCHWARM!'), MP.id === 'karaoke' ? (i % 4 ? TX('Die Polonaise kommt') : TX('Das Publikum kreist dich ein')) : MP.id === 'disco' ? (i % 4 ? TX('Formation auf der Tanzfläche') : TX('Tanzkreis um dich herum')) : MP.id === 'casino' ? (i % 4 ? TX('Die Bank schickt Verstärkung') : TX('Alle Tische gegen dich')) : (i % 4 ? TX('Formation im Anflug') : TX('Sie kreisen dich ein')), 'mg', 2);
  addTrauma(.25);
  var bk = evBossOn() ? BOSS_SWARM_K : 1; // Runde 19: im BjörN-Kampf nur kleine Schwärme
  var V = wvState(), kind = i % 4 === 0 ? 0 : i % 2 ? 1 : 2; // Runde 11: 0 Kessel (Ring mit breiter Lücke, selten) · 1 Wand · 2 Bogen aus der Hauptrichtung
  if (kind !== 1) {
    n = round(min(70, 34 + floor(t / 12)) * DIFF_N * bk * (kind === 2 ? .7 : 1));
    var R = max(PVW, PVH) * .62, gw = 1.9, a0 = kind === 0 ? V.gap + gw / 2 : V.a - 1.2, span = kind === 0 ? TAU - gw : 2.4;
    for (k = 0; k < n; k++) {
      var a = a0 + k / max(1, n - 1) * span; type = pick(pool); if (type === 'mech' && rnd() < .7) type = 'cyborg';
      var se = spawnEnemy(type, P.x + cos(a) * R, P.y + sin(a) * R, hm); if (se) initMob(se, true);
    }
  } else { // Linie / Wand
    n = round(min(60, 28 + floor(t / 14)) * DIFF_N * bk);
    var dir = V.a + PI + rr(-.3, .3), dx = cos(dir), dy = sin(dir), px = -dy, py = dx, D0 = max(PVW, PVH) * .62;
    for (k = 0; k < n; k++) {
      var off = (k / (n - 1) - .5) * max(PVW, PVH) * 1.3; type = pick(pool); if (type === 'mech') type = 'bag';
      var e = spawnEnemy(type, P.x - dx * D0 + px * off + rr(-6, 6), P.y - dy * D0 + py * off + rr(-6, 6), hm);
      if (e) { initMob(e, true); e.mx = dx; e.my = dy; e.mt = 7.5; e.spd *= 1.35; }
    }
  }
}
function bossNameOf(i) { var MB = MAP_BOSS[G && G.map]; return MB ? MB.names[i] : BOSS_NAMES[i]; }
function spawnBoss(n) {
  var i = n % 5, cyc = floor(n / 5), MB = MAP_BOSS[G.map], air = !MB; // Runde 8: n = laufende Boss-Nummer (Endlos: Rotation, HP ×1,45 pro Runde)
  var nb = 0; for (var q = 0; q < en.length; q++) if (en[q].boss && !en[q].dead) nb++;
  for (q = 0; q < en.length && nb >= 2; q++) if (en[q].boss && !en[q].dead && en[q].rb != null) { rbFlee(en[q]); nb--; } // nie mehr als 2 Bosse
  var a = rnd() * TAU, R = 170;
  var e = spawnEnemy('mech', P.x + cos(a) * R, P.y + sin(a) * R, 1);
  if (!e) { en.pop(); e = spawnEnemy('mech', P.x + cos(a) * R, P.y + sin(a) * R, 1); }
  if (!e) return;
  var nm = air ? BOSS_NAMES[i] : MB.names[i], lines = air ? BOSS_LINES[i] : MB.lines[i];
  e.boss = true; e.bi = i; e.bcyc = cyc; e.bname = nm + (cyc ? ' ' + ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][min(7, cyc)] : ''); e.lines = lines;
  e.type = air ? 'bjorn' + i : MB.spr[i]; e.r = i === 3 ? 26 : i === 4 ? 27 : 17; e.sc = i >= 3 ? 3 : 2;
  e.dmg = (i === 4 ? 26 : 18 + i * 3.5) * (1 + .25 * cyc); e.kbr = .97; e.col = air ? BOSS_COL[i] : MB.col[i]; e.spd = [41, 43, 60, 36, 40][i];
  e.bq = []; e.step = null; e.chase = 2; e.cyc = 0; e.dir = 0; e.tele = 0; e.spiralA = 0; e.shield = 0; e.dirS = 1;
  if (!air) e.mb = G.map;
  if (i === 4 && air) { e.prime = true; e.enr = false; e.radar = null; e.sq = null; e.chase = 1.4; }
  setBossHP(e, (air ? BOSS_HP[i] : MAP_BOSS_HP[i]) * Math.pow(1.45, cyc), BOSS_EST_S);
  G.bossObj = e; music('boss');
  burst(e.x, e.y, 40, e.col, 160, .8, 2); ring(e.x, e.y, 60, e.col, .5);
  if (i === 4) { ring(e.x, e.y, 110, 'ye', .7); burst(e.x, e.y, 40, 'ye', 220, .9, 2); flashC = max(flashC, .35); flashCK = air ? 'cy' : e.col; punch(.6, .8, .5, .6); }
  showAlert(i === 4 && air ? 'BjörN PRIME' : e.bname.split(' · ')[0].toUpperCase(), i === 4 ? (air ? TX('Der Tower-Kontrolleur erscheint!') : (nm.split(' · ')[1] || TX('Der Finalboss erscheint!'))) : TX('Boss erscheint!'), 'rd', 2.4);
  addTrauma(.5);
  e.talkT = rr(9, 13); entTalk(e, save.cleared && save.cleared.casino && !cyc && !G.rush ? STORY.bjorn[i] : lines[0], true);
  G.apuQ = { k: 'boss', t: 3.1 };
}
function bossPattern(e) {
  var i = e.bi, c = e.cyc++;
  if (e.rb != null) return rbPattern(e, c);
  if (e.mb) return mapBossPattern(e, c);
  if (i === 4) return primePattern(e, c);
  if (i === 0) { e.chaseN = 1.75; return [['tele', .7], ['dash', .46, 360], ['wait', .42]].concat(c % 2 ? [['ring', 0, 12]] : []); }
  if (i === 1) { e.chaseN = 1.35; return (c % 2 ? [['tp'], ['wait', .22]] : []).concat([['ring', 0, 18], ['wait', .34], ['ring', 0, 18, .17], ['wait', .42]]); }
  if (i === 2) { e.chaseN = 1.5; return [['tele', .55], ['dash', .25, 430], ['tele', .45], ['dash', .25, 430], ['tele', .45], ['dash', .25, 430], ['wait', .5], ['summon', 0, 6], ['wait', .5]]; }
  e.chaseN = 1.1;
  var m = c % 3;
  if (m === 0) return [['ring', 0, 26], ['wait', .35], ['ring', 0, 26, .12], ['wait', .4], ['spiral', 2.2], ['wait', .4]];
  if (m === 1) return [['tele', .55], ['dash', .42, 400], ['tele', .42], ['dash', .42, 400], ['wait', .3], ['summon', 0, 10]];
  return [['tp'], ['ring', 0, 30], ['spiral', 1.4], ['tele', .48], ['dash', .42, 430], ['wait', .34]];
}
function bossBullet(e, a, sp) {
  if (ebul.length > 500) return;
  ebul.push({ x: e.x + cos(a) * e.r * .6, y: e.y + sin(a) * e.r * .6, vx: cos(a) * sp, vy: sin(a) * sp, l: 6, r: 3, dmg: e.prime ? 11 : e.rb != null ? 6.5 + e.bi * 1.5 : 8.5 + e.bi * 1.7, c: e.col });
}
function updateBoss(e, dt, dx, dy, d) {
  var st = e.step;
  if (!st) {
    if (e.bq.length) { st = e.step = e.bq.shift(); e.st0 = true; e.stT = st[1] || 0; }
    else if (e.chase > 0) {
      e.chase -= dt;
      var sp = e.spd * (e.slow > 0 ? .75 : 1);
      e.x += dx / d * sp * dt; e.y += dy / d * sp * dt;
      if (e.chase <= 0) e.bq = bossPattern(e);
      return;
    } else { e.chase = e.chaseN || 1.6; return; }
  }
  var k = st[0];
  if (e.st0) { // Schritt-Start
    e.st0 = false;
    if (k === 'tele') { e.dir = atan2(dy, dx); e.tele = st[1]; }
    else if (k === 'dash') { e.tele = 0; sfx('slash'); }
    else if (k === 'ring') { var n = st[2], off = st[3] || 0; for (var j = 0; j < n; j++) bossBullet(e, off + j / n * TAU, 86 + e.bi * 7); ring(e.x, e.y, 30, e.col, .35); sfx('zap'); }
    else if (k === 'tp') {
      burst(e.x, e.y, 26, e.col, 120, .5, 2);
      var a = rnd() * TAU; e.x = P.x + cos(a) * 110; e.y = P.y + sin(a) * 110;
      burst(e.x, e.y, 26, 'wh', 140, .5, 2); ring(e.x, e.y, 40, e.col, .3); sfx('shing');
    }
    else if (k === 'summon') {
      for (j = 0; j < st[2]; j++) { var aa = j / st[2] * TAU; var s = spawnMob(st[3] || (e.bi === 3 && j % 2 ? 'cyborg' : 'drone'), e.x + cos(aa) * 30, e.y + sin(aa) * 30, hpMul(G.t)); if (s) burst(s.x, s.y, 6, e.col, 60, .3); }
      ring(e.x, e.y, 50, e.col, .4);
    }
    else if (k === 'charge') { ring(e.x, e.y, 70, e.col, st[1]); sfx('zap'); }
    else if (k === 'stamp') { // Zollchef Kalle: Stempel-Einschläge mit Vorwarnung
      for (j = 0; j < st[2]; j++) addHazard('stamp', j ? P.x + rr(-55, 55) : P.x + P.vx * .3, j ? P.y + rr(-40, 40) : P.y + P.vy * .3, 26, st[1], 12 * dmgMul(G.t));
      sfx('runway');
    }
    else if (k === 'fan') { var fa0 = atan2(P.y - e.y, P.x - e.x) + (st[3] || 0), fn = st[2]; for (j = 0; j < fn; j++) bossBullet(e, fa0 + (j / (fn - 1) - .5) * 1.0, 108); ring(e.x, e.y, 24, e.col, .3); sfx('zap'); }
    else if (k === 'bombs') { // Duty-Free-Dämon wirft Bomben-Gegner
      for (j = 0; j < st[2]; j++) { var bb = spawnEnemy('bomb', e.x + rr(-10, 10), e.y + rr(-10, 10), hpMul(G.t)); if (bb) { var ba2 = atan2(P.y - e.y, P.x - e.x) + rr(-.7, .7); bb.mx = cos(ba2); bb.my = sin(ba2); bb.mt = .5; bb.spd *= 2.6; burst(bb.x, bb.y, 5, e.col, 70, .3); } }
      ring(e.x, e.y, 34, e.col, .35);
    }
    else if (k === 'radar') { startRadar(e, st[2] || 1); e.stT = RADAR_TELE + st[1]; }
    else if (k === 'lanes') { spawnLanes(e, st[2] || 1); }
    else if (k === 'squad') { e.sq = { a: rnd() * TAU, cx: P.x, cy: P.y, n: st[2] || 8, t: 0, d: st[1] }; sfx('runway'); }
    else if (k === 'sonic') { for (j = 0; j < (st[2] || 1); j++) addWave(e.x, e.y, st[3] || 120, 1.25, 9 * dmgMul(G.t) * (1 + .25 * (e.bcyc | 0)), j * .38, e.col); ring(e.x, e.y, 26, e.col, .3); sfx('zap'); }
    else if (k === 'flash') { e.flashT = st[1]; }
  }
  if (k === 'tele') { e.tele = max(0, e.stT); }
  else if (k === 'dash') {
    e.x += cos(e.dir) * st[2] * dt; e.y += sin(e.dir) * st[2] * dt;
    if (e.rbp === 2) { e.trailT -= dt; if (e.trailT <= 0) { e.trailT = .045; addHazard('fire', e.x, e.y + 4, 9, 0, 9 * dmgMul(G.t), 2.4); } } // Kapitän Kerosin: Feuerspur
    if (rnd() < .7) part(e.x + rr(-8, 8), e.y + rr(-8, 8), -cos(e.dir) * 60, -sin(e.dir) * 60, .35, e.col, 2, 0, 3);
  }
  else if (k === 'spiral') {
    e.spiralT = (e.spiralT || 0) - dt;
    if (e.spiralT <= 0) {
      var arms = st[2] || 2;
      e.spiralT = e.prime ? .1 : .065; e.spiralA += e.prime ? .29 * e.dirS : .37;
      for (var q = 0; q < arms; q++) bossBullet(e, e.spiralA + q / arms * TAU, e.prime ? 78 : 96);
    }
  }
  else if (k === 'radar') updateRadar(e, dt);
  else if (k === 'squad' && e.sq) e.sq.t += dt;
  e.stT -= dt;
  if (e.stT <= 0) {
    if (k === 'squad') spawnSquad(e);
    else if (k === 'radar') e.radar = null;
    else if (k === 'flash') bossFlash(e);
    e.step = null; e.tele = 0; if (!e.bq.length) e.chase = e.chaseN || 1.6;
  }
}

function updateEnemies(dt) {
  var farR = max(PVW, PVH) * .95, farR2 = farR * farR, simR = max(PVW, PVH) * .62, simR2 = simR * simR; // Playtest 4: Gegner außerhalb des Bilds laufen nur noch direkt (billig)
  cntTur = 0; cntAnd = 0; for (var mk2 in MOBCAP) MOBCNT[mk2] = 0;
  // Runde 10: Gegner-Tempo −10 % solange der Spieler unter Level 20 ist; ab Level 20 gleitend (≈2 s) zurück auf normal
  G.eLvK = G.eLvK == null ? (G.level >= 20 ? 1 : .9) : G.eLvK + ((G.level >= 20 ? 1 : .9) - G.eLvK) * min(1, dt * .6);
  var eSpK = (G.rouMod === 'fast' ? 1.6 : 1) * G.eLvK;
  for (var i = 0; i < en.length; i++) {
    var e = en[i]; if (e.dead) continue;
    if (e.type === 'turret') cntTur++; else if (e.type === 'android') cntAnd++; else if (MOBCAP[e.type]) MOBCNT[e.type]++;
    var dx = P.x - e.x, dy = P.y - e.y, d2 = dx * dx + dy * dy, d = sqrt(d2) || 1;
    if (e.fl > 0) e.fl -= dt;
    if (e.slow > 0) e.slow -= dt;
    if (e.boss) {
      if (e.shield > 0) e.shield -= dt;
      updateBoss(e, dt, dx, dy, d);
      bossTalkTick(e, dt);
    } else {
      var sp = e.spd * (e.slow > 0 ? .55 : 1) * (e.buf > G.t ? 1.3 : 1) * eSpK * (e.grav > 0 ? .15 : 1) * (e.stn > G.t ? .1 : 1), vx, vy;
      if (e.gob) { gobAI(e, dt, dx, dy, d); vx = AIX; vy = AIY; }
      else if (e.mt > 0) { e.mt -= dt; vx = e.mx * sp; vy = e.my * sp; }
      else if (d2 > simR2 && !e.lead && e.type !== 'turret' && !e.js && !e.gs && !(e.lt > 0) && e.type !== 'd_zombie') { vx = dx / d * sp; vy = dy / d * sp; }
      else if (e.type === 'tdrone') {
        var want = d > 120 ? 1 : d < 85 ? -1 : 0;
        vx = dx / d * sp * want + (-dy / d) * sp * .4; vy = dy / d * sp * want + (dx / d) * sp * .4;
        e.fire -= dt;
        if (e.fire <= 0 && d < 220) {
          e.fire = rr(2.1, 3);
          if (ebul.length < 500) ebul.push({ x: e.x, y: e.y, vx: dx / d * 75, vy: dy / d * 75, l: 5, r: 2.5, dmg: 6 * dmgMul(G.t), c: 'mg' });
        }
      } else if (MOB_AI[e.type]) { MOB_AI[e.type](e, dt, dx, dy, d, sp); if (e.dead) continue; vx = AIX; vy = AIY; }
      else { vx = dx / d * sp; vy = dy / d * sp; }
      e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
      // Reposition weit entfernter Gegner (Kettenglieder folgen ihrem Vordermann, Turrets landen neu in der Nähe)
      if (d2 > farR2 && !(e.lead && !e.lead.dead) && !e.gob) {
        if (e.type === 'turret') { var ta = rnd() * TAU, tR = rr(120, 165); e.x = P.x + cos(ta) * tR; e.y = P.y + sin(ta) * tR * .72; e.ls = 0; e.lcd = rr(1, 2); }
        else { var p = spawnPos(true); e.x = p[0]; e.y = p[1]; e.mt = 0; if (e.js) { e.js = 0; e.hz = 0; } if (e.gs) e.gs = 0; }
      }
    }
    if (e.boss) {
      e.x += e.kx * dt; e.y += e.ky * dt;
      if (d2 > farR2 * 2.25 && !e.step) { var bp = spawnPos(true); e.x = lerp(P.x, bp[0], .8); e.y = lerp(P.y, bp[1], .8); burst(e.x, e.y, 20, e.col, 120, .5, 2); }
    }
    var kd = Math.exp(-9 * dt); e.kx *= kd; e.ky *= kd;
    // Kontakt
    var rr2 = e.r + P.r;
    if (d2 < rr2 * rr2 && !G.dead && !(e.hz > 6) && e.gs !== 1 && !e.gob) { hurtSrc = e.boss ? 'boss' : e.elite ? 'elite' : e.type; hurt(e.dmg); }
  }
  // billige Separation: nur gleiche Zelle
  for (var b = 0; b < HB; b++) {
    var h = head[b]; if (h < 0) continue;
    var c = 0;
    for (var a = h; a >= 0 && c < 7; a = nxt[a], c++) {
      var A = en[a]; if (!A) break;
      for (var o = nxt[a], c2 = 0; o >= 0 && c2 < 5; o = nxt[o], c2++) {
        var B = en[o]; if (!B) break;
        var sx = B.x - A.x, sy = B.y - A.y, md = A.r + B.r, dd = sx * sx + sy * sy;
        if (dd < md * md && dd > .0001) {
          var dl = sqrt(dd), push = (md - dl) * .5 / dl;
          var wa = A.boss || A.type === 'turret' ? 0 : B.boss || B.type === 'turret' ? 1 : .5, wb = 1 - wa;
          A.x -= sx * push * wa * 1.0; A.y -= sy * push * wa; B.x += sx * push * wb; B.y += sy * push * wb;
        }
      }
    }
  }
  // Gegner-Projektile
  for (i = ebul.length - 1; i >= 0; i--) {
    var bl = ebul[i]; bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.l -= dt;
    var bx = bl.x - P.x, by = bl.y - P.y;
    if (bx * bx + by * by < (bl.r + P.r - 1) * (bl.r + P.r - 1) && !G.dead) { hurtSrc = 'bullet'; hurt(bl.dmg); burst(bl.x, bl.y, 6, bl.c, 80, .3); bl.l = 0; }
    if (bl.l <= 0) { ebul[i] = ebul[ebul.length - 1]; ebul.pop(); }
  }
}

/* ======================= Playtest 3: neue Flughafen-Gegner · Gefahrenzonen · Zufallsbosse ======================= */
var AIX = 0, AIY = 0, cntTur = 0, cntAnd = 0;
var MOB_NAMES = { dog: 'Rollfeld-Hund', bomb: 'Duty-Free-Bombe', snake: 'Gepäckband-Schlange', snakeS: 'Gepäckband-Schlange', spider: 'Wartungs-Spinne',
  ghost: 'Pilotengeist', android: 'Stewardess-Android', turret: 'Funk-Turret',
  k_drunk: 'Schief-Sänger', k_mic: 'Mikro-Drohne', k_shot: 'Shotglas', k_groupie: 'Groupie', k_stool: 'Barhocker-Bot', k_bouncer: 'Türsteher',
  d_zombie: 'Tanz-Zombie', d_ball: 'Discokugel-Drohne', d_influ: 'Glitzer-Influencer', d_fog: 'Nebelmaschine', d_roller: 'Rollschuh-Gang', d_bouncer: 'VIP-Türsteher',
  c_chip: 'Jetonstapel', c_dealer: 'Croupier-Android', c_slot: 'Einarmiger Bandit', c_dice: 'Würfel-Bot', c_shark: 'Kredithai', c_vault: 'Tresor-Golem' };
var MOBCNT = {}, MOBCAP = { k_mic: 6, d_ball: 5, d_influ: 4, d_fog: 3, c_dealer: 6, c_slot: 3 };
function initMob(e) {
  switch (e.type) {
    case 'spider': e.js = 0; e.jcd = rr(1, 2.4); e.hz = 0; break;
    case 'ghost': e.gs = 0; e.gcd = rr(1.2, 2.6); break;
    case 'android': e.bt = rr(0, .4); break;
    case 'turret': e.ls = 0; e.lcd = rr(1.2, 2.4); e.la = 0; break;
    case 'dog': case 'c_shark': e.fa = rr(-.9, .9); e.lg = rr(.5, 1.5); e.lt = 0; break;
    case 'k_stool': e.js = 0; e.jcd = rr(1, 2.4); e.hz = 0; break;
    case 'k_mic': case 'd_ball': case 'c_dealer': case 'c_slot': case 'd_influ': case 'd_fog': e.fire = rr(1.2, 3); e.rot = rnd() * TAU; break;
    case 'k_bouncer': case 'd_bouncer': e.lg = rr(2, 4); e.lt = 0; break;
    case 'd_roller': case 'c_dice': e.lg = rr(.6, 1.6); break;
    case 'r_gun': case 'r_snip': rngInit(e); break;
  }
}
function spawnSnake(x, y, hm, n) { // Kopf + Kettensegmente (Koffer auf Förderband-Gliedern), jedes folgt dem vorigen
  var h = spawnEnemy('snake', x, y, hm); if (!h) return null;
  var a = atan2(P.y - y, P.x - x), prev = h;
  for (var i = 1; i <= n; i++) {
    var s = spawnEnemy('snakeS', x - cos(a) * 9 * i, y - sin(a) * 9 * i, hm); if (!s) break;
    s.lead = prev; s.ph = h.ph + i * .7; prev = s;
  }
  return h;
}
function spawnMob(type, x, y, hm) {
  var e, i;
  if (type === 'dog') { // Rudel aus 3–5 Hunden, fächern beim Anlauf auf
    var n = ri(3, 5), first = null;
    for (i = 0; i < n; i++) { e = spawnEnemy('dog', x + rr(-14, 14), y + rr(-14, 14), hm); if (e) { initMob(e); e.fa = (i - (n - 1) / 2) * .5 + rr(-.1, .1); first = first || e; } }
    return first;
  }
  if (type === 'snake') return spawnSnake(x, y, hm, ri(4, 6));
  if (type === 'turret') {
    if (cntTur >= 4) type = 'cyborg';
    else { // landet sichtbar in der Nähe und bleibt stehen
      var a = rnd() * TAU, R = rr(120, 165);
      e = spawnEnemy('turret', P.x + cos(a) * R, P.y + sin(a) * R * .72, hm);
      if (e) { cntTur++; initMob(e); ring(e.x, e.y, 18, 'mg', .4); burst(e.x, e.y, 10, 'mg', 80, .4); }
      return e;
    }
  }
  if (type === 'android') { if (cntAnd >= 3) type = 'junkie'; else cntAnd++; }
  // Runde 8: Gruppen-Spawns und Obergrenzen für Schützen
  if (MOBCAP[type] && (MOBCNT[type] | 0) >= MOBCAP[type]) type = mapDef().pools ? mapDef().pools[0][0] : 'drone';
  if (type === 'k_shot' || type === 'k_groupie' || type === 'd_roller') {
    var gn = type === 'k_shot' ? ri(5, 7) : type === 'k_groupie' ? ri(6, 9) : ri(3, 4), g0 = null, ga = atan2(P.y - y, P.x - x), gx = -sin(ga), gy = cos(ga);
    for (i = 0; i < gn; i++) {
      var ox = type === 'd_roller' ? gx * (i - (gn - 1) / 2) * 11 : rr(-13, 13), oy = type === 'd_roller' ? gy * (i - (gn - 1) / 2) * 11 : rr(-13, 13);
      e = spawnEnemy(type, x + ox, y + oy, hm); if (e) { initMob(e); if (type === 'd_roller') e.lg = .2 + i * .05; g0 = g0 || e; }
    }
    return g0;
  }
  e = spawnEnemy(type, x, y, hm);
  if (e) { initMob(e); if (MOBCAP[type]) MOBCNT[type] = (MOBCNT[type] | 0) + 1; }
  return e;
}
var MOB_AI = {
  dog: function (e, dt, dx, dy, d, sp) { // schneller Rudeljäger: flankiert, dann Sprint-Biss
    e.lg -= dt;
    if (e.lt > 0) { e.lt -= dt; AIX = e.lx * sp * 2.1; AIY = e.ly * sp * 2.1; if (rnd() < .3) part(e.x, e.y + 3, -e.lx * 30, -e.ly * 30, .25, 'or', 1, 0, 3); return; }
    if (d < 58 && e.lg <= 0) { e.lt = .42; e.lg = rr(1.8, 2.6); e.lx = dx / d; e.ly = dy / d; AIX = e.lx * sp * 2.1; AIY = e.ly * sp * 2.1; return; }
    var a = atan2(dy, dx) + e.fa * clamp((d - 40) / 110, 0, 1);
    AIX = cos(a) * sp; AIY = sin(a) * sp;
  },
  bomb: function (e, dt, dx, dy, d, sp) { // läuft auf dich zu, zündet in Kontakt (und beim Tod) – mit Vorwarnung
    if (d < 17 + P.r && !G.dead) { e.selfDet = true; killEnemy(e, 0); AIX = AIY = 0; return; }
    AIX = dx / d * sp; AIY = dy / d * sp;
  },
  snake: function (e, dt, dx, dy, d, sp) { var a = atan2(dy, dx) + sin(G.t * 3.2 + e.ph) * .55; AIX = cos(a) * sp; AIY = sin(a) * sp; },
  snakeS: function (e, dt, dx, dy, d, sp) {
    var L = e.lead;
    if (!L || L.dead) { e.lead = null; e.type = 'snake'; e.r = ETYPES.snake.r; MOB_AI.snake(e, dt, dx, dy, d, sp); return; } // vorderstes Glied wird zum Kopf
    var lx = L.x - e.x, ly = L.y - e.y, ld = sqrt(lx * lx + ly * ly) || 1;
    if (ld > 60) { e.x = L.x - lx / ld * 9; e.y = L.y - ly / ld * 9; AIX = AIY = 0; return; }
    var v = clamp((ld - 9) * 9, -sp, sp * 2.4); AIX = lx / ld * v; AIY = ly / ld * v;
  },
  spider: function (e, dt, dx, dy, d, sp) { // duckt sich (Zielmarker) und springt auf deine Position
    e.jcd -= dt;
    if (e.js === 1) { e.st -= dt; AIX = AIY = 0; if (e.st <= 0) { e.js = 2; e.st = .42; e.jx = e.x; e.jy = e.y; } return; }
    if (e.js === 2) {
      e.st -= dt; var k = clamp(1 - e.st / .42, 0, 1);
      e.x = lerp(e.jx, e.tx, k); e.y = lerp(e.jy, e.ty, k); e.kx = e.ky = 0; e.hz = sin(k * PI) * 22; AIX = AIY = 0;
      if (e.st <= 0) {
        e.js = 0; e.hz = 0; e.jcd = rr(2.2, 3.4); ring(e.x, e.y, 16, 'gr', .3); burst(e.x, e.y, 8, 'gr', 80, .3);
        var px = P.x - e.x, py = P.y - e.y; if (px * px + py * py < 324 && !G.dead) { hurtSrc = 'spider'; hurt(e.dmg * 1.4); }
      }
      return;
    }
    if (d < 125 && d > 30 && e.jcd <= 0) { e.js = 1; e.st = .55; e.tx = P.x + P.vx * .35; e.ty = P.y + P.vy * .35; AIX = AIY = 0; return; }
    AIX = dx / d * sp; AIY = dy / d * sp;
  },
  ghost: function (e, dt, dx, dy, d, sp) { // halb durchsichtig, verblasst (unverwundbar) und taucht ein Stück näher wieder auf
    e.gcd -= dt;
    if (e.gs === 1) { e.st -= dt; AIX = AIY = 0; if (e.st <= 0) { burst(e.x, e.y, 8, 'ic', 70, .35); e.x = e.tx; e.y = e.ty; e.gs = 2; e.st = .3; ring(e.x, e.y, 14, 'ic', .3); } return; }
    if (e.gs === 2) { e.st -= dt; if (e.st <= 0) e.gs = 0; }
    if (!e.gs && e.gcd <= 0 && d < 220 && d > 40) {
      e.gs = 1; e.st = .42; e.gcd = rr(2.4, 3.8);
      var a = atan2(dy, dx) + rr(-.9, .9), j = min(d - 24, rr(50, 75)); e.tx = e.x + cos(a) * j; e.ty = e.y + sin(a) * j;
    }
    var a2 = atan2(dy, dx) + sin(G.t * 4 + e.ph) * .7; AIX = cos(a2) * sp; AIY = sin(a2) * sp;
  },
  android: function (e, dt, dx, dy, d, sp) { // hält Abstand, stärkt Gegner in der Nähe (+30% Tempo, −25% Schaden)
    var want = d > 100 ? 1 : d < 70 ? -1 : 0;
    AIX = dx / d * sp * want + (-dy / d) * sp * .5; AIY = dy / d * sp * want + (dx / d) * sp * .5;
    e.bt -= dt;
    if (e.bt <= 0) { e.bt = .4; query(e.x, e.y, 72, function (q) { if (q !== e && !q.boss && q.type !== 'android') q.buf = G.t + .7; }); }
  },
  turret: function (e, dt, dx, dy, d, sp) { // steht still: Zielstrahl (Vorwarnung) → Laser
    AIX = AIY = 0; e.kx = e.ky = 0; e.lcd -= dt;
    if (e.ls === 1) { e.st -= dt; if (e.st > .4) e.la = atan2(dy, dx); if (e.st <= 0) { e.ls = 2; e.st = .26; e.lhit = false; sfx('zap'); } return; }
    if (e.ls === 2) {
      e.st -= dt;
      if (!e.lhit && !G.dead) {
        var bx = e.x + cos(e.la) * TUR_LEN, by = e.y + sin(e.la) * TUR_LEN;
        if (segDist2(P.x, P.y, e.x, e.y, bx, by) < (4 + P.r) * (4 + P.r)) { e.lhit = true; hurtSrc = 'turret'; hurt(e.dmg * 1.7); }
      }
      if (e.st <= 0) { e.ls = 0; e.lcd = rr(2.8, 3.8); }
      return;
    }
    if (e.lcd <= 0 && d < 250) { e.ls = 1; e.st = 1.05; e.la = atan2(dy, dx); }
  },
  /* ---- Runde 8: Karaoke ---- */
  k_drunk: function (e, dt, dx, dy, d, sp) { // torkelt: schwankender Kurs, wechselndes Tempo
    var a = atan2(dy, dx) + sin(G.t * 2.3 + e.ph) * 1.15 + sin(G.t * .7 + e.ph * 3) * .5, v = sp * (.55 + .7 * abs(sin(G.t * 1.7 + e.ph)));
    AIX = cos(a) * v; AIY = sin(a) * v;
  },
  k_shot: function (e, dt, dx, dy, d, sp) { var a = atan2(dy, dx) + sin(G.t * 9 + e.ph) * .25; AIX = cos(a) * sp; AIY = sin(a) * sp; },
  k_groupie: function (e, dt, dx, dy, d, sp) { var a = atan2(dy, dx) + sin(G.t * 1.3 + e.ph) * .35; AIX = cos(a) * sp; AIY = sin(a) * sp; },
  k_mic: function (e, dt, dx, dy, d, sp) { // hält Abstand und sendet Schallringe
    var want = d > 115 ? 1 : d < 80 ? -1 : 0;
    AIX = dx / d * sp * want + (-dy / d) * sp * .45; AIY = dy / d * sp * want + (dx / d) * sp * .45;
    e.fire -= dt;
    if (e.fire <= 0 && d < 175) { e.fire = rr(3, 4.2); addWave(e.x, e.y, 58, 1.0, 6 * dmgMul(G.t), 0, 'ye'); }
  },
  k_bouncer: function (e, dt, dx, dy, d, sp) { // Türsteher: schiebt sich heran, rammt kurz
    e.lg -= dt;
    if (e.lt > 0) { e.lt -= dt; AIX = e.lx * sp * 3.2; AIY = e.ly * sp * 3.2; return; }
    if (d < 90 && e.lg <= 0) { e.lt = .45; e.lg = rr(3.5, 5); e.lx = dx / d; e.ly = dy / d; ring(e.x, e.y, 14, e.col, .3); }
    AIX = dx / d * sp; AIY = dy / d * sp;
  },
  /* ---- Disco ---- */
  d_zombie: function (e, dt, dx, dy, d, sp) { // bewegt sich nur auf den Beat
    var bp = beatPh(), k = bp < .3 ? 2.6 * (1 - bp / .3) + .4 : .12;
    var a = atan2(dy, dx) + sin(floor(G.t * BEAT_HZ) * 1.7 + e.ph) * .4; AIX = cos(a) * sp * k; AIY = sin(a) * sp * k;
  },
  d_roller: function (e, dt, dx, dy, d, sp) { // Rollschuh-Gang: rauscht in geraden Linien durch
    e.lg -= dt;
    if (e.lg <= 0 && d < 220) { e.lg = rr(1.6, 2.4); e.mx = dx / d; e.my = dy / d; e.mt = .9; AIX = e.mx * sp * 2; AIY = e.my * sp * 2; return; }
    AIX = dx / d * sp; AIY = dy / d * sp;
  },
  d_ball: function (e, dt, dx, dy, d, sp) { // Discokugel: kreist, feuert Lichtstrahlen im Kreuz
    var want = d > 120 ? 1 : d < 85 ? -1 : 0;
    AIX = dx / d * sp * want + (-dy / d) * sp * .5; AIY = dy / d * sp * want + (dx / d) * sp * .5;
    e.fire -= dt;
    if (e.fire <= 0 && d < 200) { e.fire = rr(2.6, 3.4); e.rot += .45; for (var q = 0; q < 4; q++) mobBullet(e, e.rot + q * PI / 2, 80, 5.5, 'px'); sfx1('zap'); }
  },
  d_influ: function (e, dt, dx, dy, d, sp) { // Selfie-Blitz: Vorwarnung, dann kurz geblendet
    var want = d > 95 ? 1 : d < 60 ? -1 : 0;
    AIX = dx / d * sp * want + (-dy / d) * sp * .3; AIY = dy / d * sp * want + (dx / d) * sp * .3;
    if (e.flT > 0) { e.flT -= dt; AIX *= .2; AIY *= .2; if (e.flT <= 0) { burst(e.x, e.y - 4, 14, 'wh', 140, .3); ring(e.x, e.y, 30, 'wh', .3); if (d < 135 && !G.dead) { G.blind = max(G.blind || 0, .7); sfx1('zap'); } } return; }
    e.fire -= dt;
    if (e.fire <= 0 && d < 130) { e.fire = rr(4, 5.5); e.flT = .7; }
  },
  d_fog: function (e, dt, dx, dy, d, sp) { // Nebelmaschine: legt Nebel (verlangsamt dich)
    AIX = dx / d * sp; AIY = dy / d * sp;
    e.fire -= dt;
    if (e.fire <= 0 && d < 260) { e.fire = rr(1.8, 2.6); addHazard('fog', e.x + rr(-6, 6), e.y + rr(-6, 6), 30, 0, 0, 6); }
  },
  /* ---- Casino ---- */
  c_dice: function (e, dt, dx, dy, d, sp) { // Würfel-Bot: rollt in geraden Stößen
    e.lg -= dt;
    if (e.lg <= 0) { e.lg = rr(1.3, 1.9); e.mx = dx / d; e.my = dy / d; e.mt = .65; e.roll = (e.roll || 0) + 1; burst(e.x, e.y + 3, 3, 'wh', 50, .2); }
    AIX = dx / d * sp * .25; AIY = dy / d * sp * .25;
  },
  c_dealer: function (e, dt, dx, dy, d, sp) { // Croupier-Android: wirft Karten-Fächer
    var want = d > 125 ? 1 : d < 90 ? -1 : 0;
    AIX = dx / d * sp * want + (-dy / d) * sp * .4; AIY = dy / d * sp * want + (dx / d) * sp * .4;
    e.fire -= dt;
    if (e.fire <= 0 && d < 200) { e.fire = rr(2.4, 3.2); var fa = atan2(dy, dx); for (var q = -1; q <= 1; q++) mobBullet(e, fa + q * .28, 95, 5.5, 'wh', 'card'); }
  },
  c_slot: function (e, dt, dx, dy, d, sp) { // Einarmiger Bandit: bleibt stehen und spuckt Münzringe
    e.fire -= dt;
    if (e.fire < .5 && e.fire > 0) { AIX = AIY = 0; return; }
    if (e.fire <= 0 && d < 210) { e.fire = rr(3.2, 4); e.rot += .3; for (var q = 0; q < 8; q++) mobBullet(e, e.rot + q / 8 * TAU, 70, 5.5, 'ye', 'coin'); sfx1('pickup'); }
    AIX = dx / d * sp; AIY = dy / d * sp;
  }
};
MOB_AI.c_shark = MOB_AI.dog; MOB_AI.k_stool = MOB_AI.spider; MOB_AI.d_bouncer = MOB_AI.k_bouncer; MOB_AI.c_chip = MOB_AI.k_groupie;
var BEAT_HZ = 124 / 60; // Runde 9: passend zum neuen disco.mp3 (124 BPM)
function beatPh() { return (G.t * BEAT_HZ) % 1; }
function mobBullet(e, a, sp, dmg, c, sh) { if (ebul.length > 500) return; ebul.push({ x: e.x, y: e.y, vx: cos(a) * sp, vy: sin(a) * sp, l: 5, r: 2.5, dmg: dmg * dmgMul(G.t), c: c || 'mg', sh: sh || null }); }
var TUR_LEN = 280;
/* ---- Gefahrenzonen: Bomben-/Stempel-Explosion mit Vorwarnung, Kerosin-Feuerspur ---- */
var hzs = [];
function addHazard(k, x, y, r, tele, dmg, d) { if (hzs.length >= 64) return null; var h = { k: k, x: x, y: y, r: r, tele: tele, dmg: dmg, d: d || 0, t: 0, done: false, lb: mapDef().stamp }; hzs.push(h); return h; }
function addWave(x, y, R, dur, dmg, delay, col) { var h = addHazard('wave', x, y, R, 0, dmg, dur); if (h) { h.t = -(delay || 0); h.c = col || 'mg'; } return h; }
function updateHazards(dt) {
  for (var i = hzs.length - 1; i >= 0; i--) {
    var h = hzs[i], px = P.x - h.x, py = P.y - h.y, inR = px * px + py * py < (h.r + P.r) * (h.r + P.r);
    h.t += dt;
    if (h.k === 'wave') { // Runde 8: Schallwellen-Ring (Ohrwurm, Mikro-Drohne, Bass) – trifft einmal, wenn die Front dich erreicht
      if (h.t >= 0) {
        var wr = h.r * min(1, h.t / h.d), wd = sqrt(px * px + py * py);
        if (!h.hit && !G.dead && abs(wd - wr) < 4 + P.r && h.t < h.d) { h.hit = true; hurtSrc = 'wave'; hurt(h.dmg); }
      }
      if (h.t >= h.d) { hzs[i] = hzs[hzs.length - 1]; hzs.pop(); }
      continue;
    }
    if (h.k === 'fog') { if (h.t >= h.d) { hzs[i] = hzs[hzs.length - 1]; hzs.pop(); } continue; }
    if (h.k === 'fire') {
      if (h.t > .12 && inR && !G.dead) { hurtSrc = 'boss'; hurt(h.dmg); }
      if (rnd() < .2) part(h.x + rr(-h.r, h.r) * .6, h.y + rr(-3, 3), rr(-6, 6), rr(-40, -16), rr(.25, .45), rnd() < .6 ? 'or' : 'ye', 1, 0, 1);
      if (h.t >= h.d) { hzs[i] = hzs[hzs.length - 1]; hzs.pop(); }
      continue;
    }
    if (!h.done && h.t >= h.tele) {
      h.done = true;
      if (inR && !G.dead) { hurtSrc = h.k === 'bomb' ? 'bomb' : 'boss'; hurt(h.dmg); }
      query(h.x, h.y, h.r, function (e, dx, dy) { if (!e.boss) { var a = atan2(dy, dx), k = 170 * (1 - e.kbr); e.kx += cos(a) * k; e.ky += sin(a) * k; } });
      var hc = h.k === 'stamp' ? 'ye' : 'or';
      ring(h.x, h.y, h.r, hc, .35); ring(h.x, h.y, h.r * .55, 'wh', .2); burst(h.x, h.y, 18, hc, 170, .45, 2); part(h.x, h.y, 0, 0, .25, hc, h.r * 2, 3);
      addTrauma(.15); sfx('boom', false);
    }
    if (h.done && h.t > h.tele + .3) { hzs[i] = hzs[hzs.length - 1]; hzs.pop(); }
  }
}
function drawHazardsGround(t) {
  for (var i = 0; i < hzs.length; i++) {
    var h = hzs[i]; if (R3) { haz3(h, t); continue; }
    if (h.k === 'fire') { var ff = min(1, (h.d - h.t) * 2); ctx.globalAlpha = .55 * ff; ctx.fillStyle = '#1a0a02'; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * .6, 0, 0, TAU); ctx.fill(); continue; }
    if (h.k === 'wave') {
      if (h.t < 0) { ctx.globalAlpha = .35; ctx.strokeStyle = cstr(h.c || 'mg', 1); ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(h.x, h.y, 6, 0, TAU); ctx.stroke(); ctx.setLineDash([]); continue; }
      var wk = min(1, h.t / h.d), wr = h.r * wk, wa = 1 - wk * .6;
      ctx.globalAlpha = .9 * wa; ctx.strokeStyle = '#0a0414'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(h.x, h.y, wr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = cstr(h.c || 'mg', 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, wr, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .5 * wa; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(h.x, h.y, wr * .82, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = wa;
      for (var nq = 0; nq < 6; nq++) { var na = nq / 6 * TAU + h.x * .01 + wk * 1.2, nx2 = round(h.x + cos(na) * wr), ny2 = round(h.y + sin(na) * wr); ctx.fillRect(nx2, ny2 - 3, 1, 4); ctx.fillRect(nx2 - 2, ny2, 3, 2); } // Noten-Symbole
      continue;
    }
    if (h.k === 'fog') {
      var fa2 = min(1, h.t * 2) * min(1, (h.d - h.t) * 1.5);
      ctx.globalAlpha = .38 * fa2; ctx.fillStyle = '#b8b8d8';
      for (var fq = 0; fq < 3; fq++) { var fo = h.x * .03 + fq * 2.1 + t * .6; ctx.beginPath(); ctx.arc(h.x + cos(fo) * h.r * .3, h.y + sin(fo) * h.r * .2, h.r * (.65 + .12 * fq), 0, TAU); ctx.fill(); }
      continue;
    }
    if (h.done) continue;
    var p = clamp(h.t / h.tele, 0, 1), bl = .45 + .45 * abs(sin(t * (10 + p * 20))), col = h.k === 'stamp' ? '#ffe600' : '#ff9a20';
    ctx.globalAlpha = .16 + .2 * p; ctx.fillStyle = col;
    if (h.k === 'stamp') { var s = h.r * p; ctx.fillRect(h.x - s, h.y - s * .7, s * 2, s * 1.4); }
    else { ctx.beginPath(); ctx.arc(h.x, h.y, h.r * p, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = bl; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -t * 20;
    if (h.k === 'stamp') { ctx.strokeRect(h.x - h.r, h.y - h.r * .7, h.r * 2, h.r * 1.4); worldLabel(h.lb || TX('ZOLL'), h.x, h.y, '#ffe600'); }
    else { ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
}
function drawHazardsLight() { for (var i = 0; i < hzs.length; i++) { var h = hzs[i]; if (h.k === 'fire') glowAt('or', h.x, h.y - 2, h.r * 2, .45 * min(1, (h.d - h.t) * 2) * (.8 + .2 * sin(realT * 30 + i))); } }
/* ======================= Runde 11: Fernkämpfer · Wellen-Richtungen · In-Run-Events ======================= */
/* ---- Tempo-Klassen: langsam (Tanks), normal, schnell (wenige, fragile Flitzer) ---- */
var SPD_CLS = { fast: 1, normal: .72, slow: .78 }; // Multiplikator auf ETYPES.spd × ESPD (langsame Typen haben schon niedrige Grundwerte)
var SPD_OF = { dog: 'fast', k_shot: 'fast', c_shark: 'fast', d_roller: 'fast',
  bag: 'slow', mech: 'slow', brute: 'slow', koloss: 'slow', hmech: 'slow', turret: 'slow', android: 'slow', k_bouncer: 'slow', d_bouncer: 'slow',
  c_vault: 'slow', d_fog: 'slow', c_slot: 'slow', c_dice: 'slow', r_snip: 'slow' };
function spdCls(type) { return SPD_CLS[SPD_OF[type] || 'normal']; }

/* ---- Fernkampf-Gegner: Wach-Drohne (langsame Plasmakugeln) · Neon-Scharfschütze (Ziel-Laser, dann schneller Schuss) ---- */
MOB_NAMES.r_gun = 'Wach-Drohne'; MOB_NAMES.r_snip = 'Neon-Scharfschütze';
MOBCAP.r_gun = 5; MOBCAP.r_snip = 2;
var RNG_BCAP = 20, SNIP_LEN = 330, SNIP_AIM = 1.25, SNIP_LOCK = .45, GUN_TEL = .55;
function rngBulN() { var n = 0; for (var i = 0; i < ebul.length; i++) if (ebul[i].rg) n++; return n; }
function rngInit(e) {
  G.rngN = (G.rngN || 0) + 1; e.rng = 1; e.tel = 0; e.str = rnd() < .5 ? 1 : -1; e.strT = rr(2, 4);
  if (e.type === 'r_snip') { e.fire = rr(2.2, 3.6); e.pd = rr(165, 205); e.ls = 0; e.st = 0; e.la = 0; }
  else { e.fire = rr(1.4, 2.6); e.pd = rr(115, 150); }
}
function rngKeep(e, dt, dx, dy, d, sp, k) { // Abstand halten, langsam seitlich kreisen
  var pd = min(e.pd, max(PVW, PVH) * .44), want = d > pd + 18 ? 1 : d < pd - 18 ? -1.1 : 0, nx = dx / d, ny = dy / d;
  e.strT -= dt; if (e.strT <= 0) { e.strT = rr(2.5, 4.5); e.str = -e.str; }
  AIX = (nx * want - ny * e.str * .55) * sp * k; AIY = (ny * want + nx * e.str * .55) * sp * k;
}
MOB_AI.r_gun = function (e, dt, dx, dy, d, sp) {
  rngKeep(e, dt, dx, dy, d, sp, e.tel > 0 ? .2 : 1);
  if (e.tel > 0) {
    e.tel -= dt;
    if (e.tel <= 0 && ebul.length < 500) {
      var a = atan2(dy, dx);
      ebul.push({ x: e.x + cos(a) * 6, y: e.y + 4 + sin(a) * 6, vx: cos(a) * 66, vy: sin(a) * 66, l: 5.5, r: 3.5, dmg: 7 * dmgMul(G.t), c: 'mg', sh: 'orb', rg: 1 });
      sfx1('zap');
    }
    return;
  }
  e.fire -= dt;
  if (e.fire <= 0) { e.fire = rr(2.8, 3.8); if (d < 250 && rngBulN() < RNG_BCAP) e.tel = GUN_TEL; }
};
MOB_AI.r_snip = function (e, dt, dx, dy, d, sp) {
  if (e.ls) {
    AIX = 0; AIY = 0; e.st -= dt;
    if (e.ls === 1) { var df = atan2(dy, dx) - e.la; df = atan2(sin(df), cos(df)); e.la += df * min(1, dt * 7); if (e.st <= SNIP_LOCK) e.ls = 2; }
    if (e.st <= 0) {
      e.ls = 0; e.fire = rr(4.6, 6.2);
      if (ebul.length < 500) ebul.push({ x: e.x + cos(e.la) * 8, y: e.y - 2 + sin(e.la) * 8, vx: cos(e.la) * 240, vy: sin(e.la) * 240, l: SNIP_LEN / 240, r: 2.5, dmg: 13 * dmgMul(G.t), c: 'rd', sh: 'slug', rg: 1 });
      e.kx -= cos(e.la) * 40; e.ky -= sin(e.la) * 40; sfx1('zap');
    }
    return;
  }
  rngKeep(e, dt, dx, dy, d, sp, 1);
  e.fire -= dt;
  if (e.fire <= 0) { if (d < 270 && rngBulN() < RNG_BCAP) { e.ls = 1; e.st = SNIP_AIM; e.la = atan2(dy, dx); } else e.fire = .8; }
};
function drawRngBul(b) {
  var x = round(b.x), y = round(b.y);
  if (b.sh === 'orb') { // gut sichtbare, pulsierende Plasmakugel
    var pu = (realT * 8 + x * .1) % 2 < 1;
    ctx.fillStyle = '#2a0024'; ctx.fillRect(x - 3, y - 2, 7, 5); ctx.fillRect(x - 2, y - 3, 5, 7);
    ctx.fillStyle = pu ? '#ff2bd6' : '#ff6be0'; ctx.fillRect(x - 2, y - 1, 5, 3); ctx.fillRect(x - 1, y - 2, 3, 5);
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 1, 1, 2); ctx.fillRect(x - 1, y, 2, 1);
  } else { // Scharfschützen-Projektil: Leuchtspur in Flugrichtung
    var v = sqrt(b.vx * b.vx + b.vy * b.vy) || 1, ux = b.vx / v, uy = b.vy / v;
    ctx.globalAlpha = .9; ctx.strokeStyle = '#ff2650'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x - ux * 12, b.y - uy * 12); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}
function drawRngTells(t) { // Lichtpass (additiv): Mündungsglühen + Ziel-Laser, auch im Stromausfall sichtbar
  for (var i = 0; i < en.length; i++) {
    var e = en[i]; if (e.dead || !e.rng) continue;
    if (e.type === 'r_gun') glowW('mg', e.x, e.y + 4, e.tel > 0 ? 5 + 9 * (1 - e.tel / GUN_TEL) : 6, e.tel > 0 ? .85 : .35);
    else if (e.type === 'r_snip' && e.ls) {
      var lk = e.ls === 2, k = 1 - max(0, e.st - SNIP_LOCK) / (SNIP_AIM - SNIP_LOCK); if (R3) { r3Aim(e.x, e.y - 8, e.la, SNIP_LEN, lk ? 'wh' : 'rd', k, lk); glowW('rd', e.x, e.y - 8, 8 + 8 * k, .8); continue; } var x0 = e.x + cos(e.la) * 6, y0 = e.y - 2 + sin(e.la) * 6;
      ctx.globalAlpha = lk ? .55 + .45 * abs(sin(t * 34)) : .2 + .35 * k; ctx.strokeStyle = lk ? '#ffffff' : '#ff2650'; ctx.lineWidth = lk ? 1.5 : 1;
      ctx.setLineDash(lk ? [] : [5, 3]); ctx.lineDashOffset = -t * 50;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + cos(e.la) * SNIP_LEN, y0 + sin(e.la) * SNIP_LEN); ctx.stroke(); ctx.setLineDash([]);
      glowW('rd', e.x, e.y - 3, 6 + 6 * k, .8);
    } else if (e.type === 'r_snip') glowW('rd', e.x + 2, e.y - 4, 4, .45);
  }
  ctx.globalAlpha = 1;
}

/* ---- Wellen-Richtungen: Spawns aus 1–2 Sektoren, eine Lückenrichtung bleibt immer frei ---- */
function wvState() { if (!G.wv) G.wv = { a: rnd() * TAU, b: null, gap: 0, t: 0, hw: .55 }; return G.wv; }
function wvUpdate(dt) {
  var V = wvState(), tc = tS(); V.t -= dt;
  if (V.t > 0) return;
  V.t = rr(9, 14);
  V.a = (abs(P.vx) + abs(P.vy) > 5 && rnd() < .45) ? atan2(P.vy, P.vx) + rr(-.6, .6) : V.a + rr(-1.2, 1.2); // Hauptrichtung driftet
  V.b = tc > 90 && rnd() < (tc > 300 ? .55 : .3) ? V.a + (rnd() < .5 ? 1 : -1) * rr(1.3, 2.1) : null;      // optional zweiter Sektor
  var c = V.b == null ? V.a : atan2(sin(V.a) + sin(V.b), cos(V.a) + cos(V.b));
  V.gap = c + PI; // Fluchtweg: gegenüber der Sektoren-Mitte (≥ ~55° frei auf jeder Seite)
}
function wvAngle() { var V = wvState(); return (V.b != null && rnd() < .4 ? V.b : V.a) + rr(-V.hw, V.hw); }

/* ---- In-Run-Events (2–3 pro Lauf, dezente Ansage über die Laufschrift) ---- */
var EV_INFO = {
  gold: { d: 20, c: '#ffd84a', s: 'Gegner droppen Credits!', n: { airport: 'DUTY-FREE-RAUSCH', karaoke: 'TRINKGELD-REGEN', disco: 'GLITZER-RAUSCH', casino: 'JACKPOT-WELLE' } },
  black: { d: 16, c: '#9ad8ff', s: 'Licht aus – Gegner leuchten im Dunkeln.', n: { airport: 'STROMAUSFALL', karaoke: 'KURZSCHLUSS AM MISCHPULT', disco: 'BLACKOUT', casino: 'NOTSTROM' } },
  stamp: { d: 11, c: '#ff8a3a', s: 'Eine Herde rast quer durchs Bild – ausweichen!', n: { airport: 'KOFFER-LAWINE', karaoke: 'POLONAISE', disco: 'ROLLSCHUH-RENNEN', casino: 'CHIP-LAWINE' } },
  bounty: { d: 25, c: '#ff5a5a', s: 'Markiertes Ziel flieht – schnapp es dir!', n: { airport: 'KOPFGELD: SCHMUGGLER', karaoke: 'KOPFGELD: ZECHPRELLER', disco: 'KOPFGELD: VIP-DIEB', casino: 'KOPFGELD: FALSCHSPIELER' } },
  drop: { d: 30, c: '#5affb0', s: 'Kiste landet – halte die Zone!', n: { airport: 'FRACHTABWURF', karaoke: 'GETRÄNKE-LIEFERUNG', disco: 'MERCH-ABWURF', casino: 'GELDTRANSPORT' } }
};
var EV_HERD = { airport: 'bag', karaoke: 'k_drunk', disco: 'd_roller', casino: 'c_chip' };
function shuf(a) { for (var i = a.length - 1; i > 0; i--) { var j = floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function evInit() {
  var air = G.map === 'airport', Wn = air ? [[130, 172], [228, 275], [322, 368]] : [[150, 212], [270, 332], [392, 452], [500, 545]];
  var n = air ? (rnd() < .5 ? 2 : 3) : 3, pick0 = shuf(Wn.map(function (w, i) { return i; })).slice(0, n).sort(function (a, b) { return a - b; });
  G.evQ = pick0.map(function (i) { return rr(Wn[i][0], Wn[i][1]); });
  G.evBag = shuf(Object.keys(EV_INFO)); G.ev = null; G.evN = 0; G.evDelay = 0; G.evLog = [];
}
function evBlocked() {
  if (fin || ult || G.dead) return true;
  if (G.mg && G.mg.cur) return true;
  if (G.rou && G.rou.spin > 0) return true;
  if (!G.endless && G.len - G.t < 40) return true;
  var bn = G.bossNext; if (bn < BOSS_TIMES.length && BOSS_TIMES[bn] - G.t < 12) return true;
  return false;
}
function evBossOn() { for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead && en[i].rb == null) return true; return false; }
var EV_BOSSOK = { gold: 1, bounty: 1, black: 1 }; // während eines BjörN-Kampfs nur diese (keine Herde/Kiste mitten im Bosskampf)
function evDbg() { // Test-Helfer (an __dbg angehängt, sobald vorhanden): ev('stamp'), evS() Status, rng('r_snip', 2)
  var Dg = W.__dbg; if (!Dg || Dg.ev) return;
  Dg.ev = function (k) { if (!G || !EV_INFO[k]) return false; if (G.ev) { G.ev.done = true; G.ev = null; } evStart(k); return !!G.ev; };
  Dg.evS = function () { var E = G && G.ev; return G ? { cur: E ? { k: E.k, t: +E.t.toFixed(1), hold: E.hold, cr: E.cr } : null, q: G.evQ, log: G.evLog, gap: G.wv ? +G.wv.gap.toFixed(2) : null } : null; };
  Dg.rng = function (ty, n) { var out = 0; for (var i = 0; i < (n || 1); i++) { var a = wvAngle(), e = spawnEnemy(ty, P.x + cos(a) * 140, P.y + sin(a) * 100, hpMul(G.t)); if (e) { initMob(e); out++; } } return out; };
}
function evUpdate(dt) {
  evDbg();
  if (G.evQ == null) evInit();
  var E = G.ev;
  if (!E) {
    if (!G.evQ.length) { if (G.endless && G.t > G.len - 60) G.evQ.push(G.t + rr(110, 150)); return; }
    if (G.t < G.evQ[0]) return;
    if (evBlocked()) { G.evDelay += dt; if (G.evDelay > 70) { G.evQ.shift(); G.evDelay = 0; } return; }
    var k = null, bossOn = evBossOn();
    for (var q = 0; q < G.evBag.length; q++) { var kk = G.evBag[q]; if (kk === 'drop' && G.cp && G.cp.cur) continue; if (bossOn && !EV_BOSSOK[kk]) continue; if (kk === 'gold' && G.rouMod === 'gold') continue; k = kk; G.evBag.splice(q, 1); break; }
    if (!k) { G.evDelay += dt; if (G.evDelay > 70) { G.evQ.shift(); G.evDelay = 0; } return; } // passt gerade nichts (z. B. Bosskampf) → kurz warten
    G.evQ.shift(); G.evDelay = 0;
    if (!G.evBag.length) G.evBag = shuf(Object.keys(EV_INFO));
    evStart(k);
    return;
  }
  E.t += dt;
  var I = EV_INFO[E.k], i, e;
  if (E.k === 'stamp') {
    if (!E.go && E.t >= 1.6) evHerd(E);
    if (E.go) for (i = 0; i < en.length; i++) { e = en[i]; if (e.dead || !e.stp) continue; if ((e.x - E.x) * E.ux + (e.y - E.y) * E.uy > E.D + 30) e.dead = true; }
  } else if (E.k === 'bounty') {
    e = E.e;
    if (!e || e.dead) { if (!E.done) evEnd(false); return; }
    var dx = e.x - P.x, dy = e.y - P.y, d = sqrt(dx * dx + dy * dy) || 1;
    E.wt -= dt; if (E.wt <= 0) { E.wt = rr(.5, .9); E.wa = rr(-.9, .9); }
    var fa = d < 215 ? atan2(dy, dx) + E.wa : atan2(dy, dx) + PI / 2 * (E.wa > 0 ? 1 : -1) + (d > 250 ? .7 * (E.wa > 0 ? 1 : -1) : 0);
    e.mx = cos(fa); e.my = sin(fa); e.mt = .2;
    if (rnd() < .3) part(e.x + rr(-3, 3), e.y + 5, 0, rr(-20, -5), .4, 'rd', 1, 0, 1);
  } else if (E.k === 'drop') {
    if (!E.land && E.t >= 1.8) { E.land = true; burst(E.x, E.y, 30, 'gr', 160, .6, 2); ring(E.x, E.y, 46, 'gr', .5); addTrauma(.3); sfx('boom'); }
    if (E.land) {
      var px = P.x - E.x, py = (P.y - E.y) / .75, inn = px * px + py * py < 46 * 46;
      E.hold = inn ? E.hold + dt : max(0, E.hold - dt * .3);
      E.sp -= dt;
      if (E.sp <= 0) { E.sp = 4; var ba = wvAngle(), nn = round(5 + tS() / 90); for (i = 0; i < nn; i++) { var p = spawnPos(false, ba + (i - nn / 2) * .08); spawnMob(pickType(), p[0], p[1]); } }
      if (E.hold >= 8) { evEnd(true); return; }
    }
  } else if (E.k === 'gold') {
    if (E.t > E.d - .1 && !E.done) { evEnd(true); return; }
  }
  if (E.t >= E.d && !E.done) evEnd(E.k === 'black' || E.k === 'stamp');
}
function evStart(k) {
  var I = EV_INFO[k], V = wvState(), E = G.ev = { k: k, t: 0, d: I.d, n: I.n[G.map] || I.n.airport, cr: 0, done: false };
  G.evN++; if (G.evLog) G.evLog.push(k + '@' + round(G.t));
  announce(E.n + ' – ' + I.s); floatLabel(E.n, I.c);
  if (k === 'stamp') { // Laufbahn quer durch die Spielerposition, kommt aus der Hauptrichtung
    var dir = V.a + PI; E.ux = cos(dir); E.uy = sin(dir); E.x = P.x; E.y = P.y; E.D = max(PVW, PVH) * .62; E.w = 24; E.go = false; sfx('siren');
  } else if (k === 'bounty') {
    var ET = mapDef().elite, ty = ET ? ET[1] : 'cyborg', a = wvAngle(), e = spawnEnemy(ty, P.x + cos(a) * 170, P.y + sin(a) * 125, hpMul(G.t));
    if (!e) { G.ev = null; return; }
    initMob(e); e.bty = 1; e.hp = e.mhp = round(max(e.mhp * 3, (dpsEst() || 0) * 7)); e.spd = ST.spd * .8; e.kbr = .85; e.r = max(e.r, 7); e.mt = .2; e.mx = 0; e.my = 0;
    E.e = e; E.wt = 0; E.wa = 0; ring(e.x, e.y, 30, 'rd', .5); sfx('elite');
  } else if (k === 'drop') {
    var da = V.gap + rr(-.8, .8), dd = rr(105, 135); E.x = P.x + cos(da) * dd; E.y = P.y + sin(da) * dd * .75; E.hold = 0; E.land = false; E.sp = 3;
  } else if (k === 'black') { sfx('zap'); flashD = max(flashD, .2); }
}
function evHerd(E) {
  E.go = true; addTrauma(.25); sfx('quake');
  var ty = EV_HERD[G.map] || 'bag', n = round(16 + min(10, tS() / 60)), px = -E.uy, py = E.ux;
  for (var i = 0; i < n; i++) {
    var row = i % 3, col = floor(i / 3), off = (row - 1) * E.w * .8 + rr(-4, 4), back = E.D + col * 15 + rr(-3, 3);
    var e = spawnEnemy(ty, E.x - E.ux * back + px * off, E.y - E.uy * back + py * off, hpMul(G.t) * .7);
    if (!e) break;
    initMob(e); e.stp = 1; e.small = 1; e.mt = 9; e.mx = E.ux; e.my = E.uy; e.spd = 165; e.kbr = .92;
  }
}
function evEnd(ok) {
  var E = G.ev, I = EV_INFO[E.k], i; if (!E || E.done) return;
  E.done = true;
  if (E.k === 'gold') floatLabel(E.n + TX(' VORBEI · +') + E.cr + ' CR', I.c);
  else if (E.k === 'black') floatLabel(TX('Licht ist wieder an'), I.c);
  else if (E.k === 'stamp') { for (i = 0; i < en.length; i++) if (en[i].stp && !en[i].dead) { en[i].stp = 0; en[i].mt = 0; en[i].spd = ETYPES[en[i].type].spd * ESPD * spdCls(en[i].type); } }
  else if (E.k === 'bounty') {
    var e = E.e;
    if (ok && e) { prizeChest(e.x, e.y); G.crBonus += 60; for (i = 0; i < 6; i++) dropGem(e.x + rr(-14, 14), e.y + rr(-10, 10), 5); wText(TX('KOPFGELD! +60 CR'), e.x, e.y - 16, '#ffe680', 1.6); }
    else if (e && !e.dead) { e.dead = true; burst(e.x, e.y, 24, 'rd', 140, .5, 2); wText(TX('ENTKOMMEN!'), e.x, e.y - 14, '#ff8a8a', 1.2); }
  } else if (E.k === 'drop') {
    if (ok) { prizeChest(E.x, E.y); P.hp = min(ST.maxHp, P.hp + ST.maxHp * .25); G.crBonus += 40; wText(TX('LIEFERUNG GESICHERT! +40 CR'), E.x, E.y - 18, '#9dffcf', 1.6); }
    else { burst(E.x, E.y, 20, 'gr', 120, .5, 2); wText(TX('LIEFERUNG VERLOREN'), E.x, E.y - 14, '#9ab', 1.2); }
  }
  G.ev = null;
}
function evKill(e) { // aus killEnemy (normale Gegner)
  var E = G.ev; if (!E || E.done) return;
  if (E.k === 'gold') { var c = e.big ? 4 : e.xp >= 3 ? 2 : 1; G.crBonus += c; E.cr += c; if (rnd() < .5) part(e.x, e.y - 4, rr(-40, 40), rr(-80, -40), .5, 'ye', 2, 1, 1, 200); sfx1('coin'); }
  if (e.bty && E.k === 'bounty') evEnd(true);
}
function evDrawWorld(cx, cy) { // Weltpass (nach den Gegnern): Stromausfall-Abdunklung, Laufbahn, Kopfgeld-Marker, Kiste
  var E = G && G.ev; if (!E || E.done) return;
  var t = realT, i; if (R3 && ev3World(E, t, cx, cy)) { ctx.globalAlpha = 1; return; }
  if (E.k === 'black') {
    var f = min(1, E.t * 2, (E.d - E.t) * 1.5); if (f <= 0) return;
    var g = ctx.createRadialGradient(P.x, P.y, 36, P.x, P.y, 120);
    g.addColorStop(0, 'rgba(2,0,12,0)'); g.addColorStop(1, 'rgba(2,0,12,' + (.9 * f).toFixed(3) + ')');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(cx - 2, cy - 2, VW + 4, VH + 4);
  } else if (E.k === 'stamp') {
    var px = -E.uy, py = E.ux, L = E.D + 60, w = E.w + 8, warn = !E.go;
    ctx.globalAlpha = warn ? .22 + .12 * abs(sin(t * 10)) : .12; ctx.fillStyle = '#ff8a3a';
    ctx.beginPath(); ctx.moveTo(E.x - E.ux * L + px * w, E.y - E.uy * L + py * w); ctx.lineTo(E.x + E.ux * L + px * w, E.y + E.uy * L + py * w);
    ctx.lineTo(E.x + E.ux * L - px * w, E.y + E.uy * L - py * w); ctx.lineTo(E.x - E.ux * L - px * w, E.y - E.uy * L - py * w); ctx.closePath(); ctx.fill();
    if (warn) { ctx.globalAlpha = .7; ctx.strokeStyle = '#ffb070'; ctx.lineWidth = 1.5;
      for (i = -4; i <= 4; i++) { var s = ((t * 60) % 40) + i * 40, ax = E.x + E.ux * s, ay = E.y + E.uy * s;
        ctx.beginPath(); ctx.moveTo(ax - E.ux * 6 + px * 8, ay - E.uy * 6 + py * 8); ctx.lineTo(ax, ay); ctx.lineTo(ax - E.ux * 6 - px * 8, ay - E.uy * 6 - py * 8); ctx.stroke(); } }
  } else if (E.k === 'bounty' && E.e && !E.e.dead) {
    var e = E.e, r = 11 + 2 * sin(t * 6), x0 = cx + 10, y0 = cy + 16, x1 = cx + VW - 10, y1 = cy + VH - 10;
    ctx.globalAlpha = .9; ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1;
    for (i = 0; i < 4; i++) { var a = t * 2 + i * PI / 2; ctx.beginPath(); ctx.arc(e.x, e.y, r, a, a + .9); ctx.stroke(); }
    if (e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) { // Randpfeil zum Ziel
      var ex = clamp(e.x, x0, x1), ey = clamp(e.y, y0, y1), aa = atan2(e.y - P.y, e.x - P.x);
      ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.moveTo(ex + cos(aa) * 6, ey + sin(aa) * 6); ctx.lineTo(ex + cos(aa + 2.4) * 6, ey + sin(aa + 2.4) * 6); ctx.lineTo(ex + cos(aa - 2.4) * 6, ey + sin(aa - 2.4) * 6); ctx.fill();
    }
  } else if (E.k === 'drop') {
    var fall = !E.land, k = fall ? E.t / 1.8 : 1, bx = round(E.x), by = round(E.y);
    ctx.globalAlpha = .35 + .3 * k; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(bx, by + 4, 4 + 6 * k, 2 + 2 * k, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .8; ctx.strokeStyle = '#5affb0'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.ellipse(E.x, E.y, 46, 46 * .75, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (E.land && E.hold > 0) { ctx.globalAlpha = 1; ctx.strokeStyle = '#d8ffe8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(E.x, E.y, 46, 46 * .75, 0, -PI / 2, -PI / 2 + TAU * min(1, E.hold / 8)); ctx.stroke(); }
    var cyy = fall ? by - (1 - k) * 140 : by; ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a2a22'; ctx.fillRect(bx - 7, cyy - 8, 14, 11); ctx.fillStyle = '#3a6a4e'; ctx.fillRect(bx - 6, cyy - 7, 12, 9);
    ctx.fillStyle = '#5affb0'; ctx.fillRect(bx - 6, cyy - 7, 12, 1); ctx.fillRect(bx - 1, cyy - 7, 2, 9); ctx.fillStyle = '#d8ffe8'; ctx.fillRect(bx - 5, cyy - 5, 2, 1);
    if (fall) { ctx.fillStyle = '#e8eef8'; ctx.fillRect(bx - 1, cyy - 16, 2, 8); }
  }
  ctx.globalAlpha = 1;
}
function evDrawLight(t) { // Lichtpass: Gegner leuchten im Stromausfall, Kopfgeld-/Kisten-Glühen
  drawRngTells(t);
  var E = G && G.ev; if (!E || E.done) return;
  if (E.k === 'black') {
    var x0 = camX - 12, y0 = camY - 12, x1 = camX + VW + 12, y1 = camY + VH + 12, n = 0, f = min(1, E.t * 2, (E.d - E.t) * 1.5);
    for (var i = 0; i < en.length && n < 160; i++) { var e = en[i]; if (e.dead || e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) continue; n++; glowW(e.col, e.x, e.y, e.big ? 18 : 10, .55 * f); }
  } else if (E.k === 'bounty' && E.e && !E.e.dead) glowW('rd', E.e.x, E.e.y, 20, .5 + .2 * sin(t * 8));
  else if (E.k === 'drop' && E.land) glowW('gr', E.x, E.y, 22, .4 + .15 * sin(t * 5));
  ctx.globalAlpha = 1;
}
function evDrawHud() { // kleine Statuszeile unter dem Timer
  var E = G && G.ev; if (!E || E.done || fin) return;
  var I = EV_INFO[E.k], s = E.n, left = max(0, ceil(E.d - E.t));
  if (E.k === 'gold') s += ' · +' + E.cr + ' CR';
  else if (E.k === 'drop') s += E.land ? ' · ' + floor(min(1, E.hold / 8) * 100) + TX(' %') : TX(' · LANDUNG');
  else if (E.k === 'stamp' && !E.go) s += TX(' · ACHTUNG');
  if (PORT) txt(s + ' · ' + left + ' s', VW / 2, hudGy + 16, 5, I.c, 'center'); // Hochformat: unter Boss-Leisten (Mini-Spiele laufen nie gleichzeitig)
  else txt(s + ' · ' + left + ' s', VW - 4, 28, 5, I.c, 'right');
}
/* ---- Gegner-Telegraphen (Spinnen-Ziel, Geist-Ziel, Turret-Zielstrahl, Android-Aura) ---- */
function drawMobTells(t) {
  for (var i = 0; i < en.length; i++) {
    var e = en[i]; if (e.dead) continue; if (R3) { tell3(e, t); continue; }
    if ((e.type === 'spider' || e.type === 'k_stool') && e.js) {
      var pu = .5 + .5 * abs(sin(t * 18));
      ctx.globalAlpha = pu; ctx.strokeStyle = '#9dff5a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 9, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#9dff5a'; ctx.fillRect(round(e.tx) - 5, round(e.ty), 3, 1); ctx.fillRect(round(e.tx) + 3, round(e.ty), 3, 1); ctx.fillRect(round(e.tx), round(e.ty) - 5, 1, 3); ctx.fillRect(round(e.tx), round(e.ty) + 3, 1, 3);
    } else if (e.type === 'ghost' && e.gs === 1) {
      ctx.globalAlpha = .6; ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 7 + 3 * (1 - e.st / .42), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    } else if (e.type === 'turret' && e.ls === 1) {
      var k = 1 - e.st / 1.05, lk = e.st <= .4;
      ctx.globalAlpha = (lk ? .55 + .45 * abs(sin(t * 30)) : .25 + .3 * k); ctx.strokeStyle = lk ? '#ffffff' : '#ff6be0'; ctx.lineWidth = lk ? 1.5 : 1;
      ctx.setLineDash(lk ? [] : [4, 3]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - 4); ctx.lineTo(e.x + cos(e.la) * TUR_LEN, e.y - 4 + sin(e.la) * TUR_LEN); ctx.stroke(); ctx.setLineDash([]);
    } else if (e.type === 'android') {
      ctx.globalAlpha = .22 + .1 * sin(t * 4 + e.ph); ctx.strokeStyle = '#ff7ac8'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.lineDashOffset = t * 12;
      ctx.beginPath(); ctx.arc(e.x, e.y + 2, 72, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  ctx.globalAlpha = 1;
}
function drawMobLight(t) { // Turret-Laser, Bomben-Lunte, Geist-Schimmer, Buff-Marker
  for (var i = 0; i < drawList.length; i++) {
    var e = drawList[i]; if (e === P || e.dead) continue;
    if (e.type === 'turret' && e.ls === 2) {
      var f = e.st / .26, bx = e.x + cos(e.la) * TUR_LEN, by = e.y - 4 + sin(e.la) * TUR_LEN;
      ctx.globalAlpha = .6 * f; ctx.strokeStyle = cstr('mg', 1); ctx.lineWidth = 6 * f + 1; ctx.beginPath(); ctx.moveTo(e.x, e.y - 4); ctx.lineTo(bx, by); ctx.stroke();
      ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.x, e.y - 4); ctx.lineTo(bx, by); ctx.stroke();
      glowAt('mg', e.x, e.y - 4, 14, .8 * f);
    } else if (e.type === 'turret' && e.ls === 1) glowAt('mg', e.x, e.y - 4, 6 + 8 * (1 - e.st / 1.05), .6);
    else if (e.type === 'bomb') { var dd = (P.x - e.x) * (P.x - e.x) + (P.y - e.y) * (P.y - e.y), fq = dd < 3600 ? 22 : 8; if (sin(t * fq + e.ph) > 0) glowAt('ye', e.x + 1, e.y - 7, 6, .9); }
    else if (e.type === 'ghost') glowAt('ic', e.x, e.y, 12, .18);
    if (e.buf > G.t) glowAt('pk', e.x, e.y - e.r - 4, 5, .7);
  }
  ctx.globalAlpha = 1;
}

/* ---- Zufallsbosse: zwischen den BjörN-Terminen, eigene Namen, Muster und Sprites, lassen eine Diamant-Truhe fallen ---- */
var RBOSS = [
  { n: 'Zollchef Kalle', type: 'rb0', col: 'or', spd: 44, r: 15, dmg: 16,
    lines: ['Zollkontrolle. Alles auspacken.', 'Das ist anmeldepflichtig.', 'Stempel drauf. Weg damit.', 'Überschreitet die Freimenge.'] },
  { n: 'Der Duty-Free-Dämon', type: 'rb1', col: 'mg', spd: 52, r: 14, dmg: 15,
    lines: ['Alles muss raus. Auch du.', 'Heute: zwei Bomben zum Preis von einer.', 'Steuerfrei. Gnadenlos.', 'Parfüm? Plasma.'] },
  { n: 'Kapitän Kerosin', type: 'rb2', col: 'ye', spd: 48, r: 14, dmg: 17,
    lines: ['Hier spricht Ihr Kapitän. Es wird heiß.', 'Einmal volltanken.', 'Startfreigabe für die Feuerspur.', 'Turbulenzen voraus.'] },
  { n: 'Gepäck-Hydra', type: 'rb3', col: 'cy', spd: 38, r: 16, dmg: 16,
    lines: ['Drei Köpfe. Null Handgepäck.', 'Schlag einen ab. Zwei kommen nach.', 'Das Förderband gehört uns.', 'Gepäckausgabe geschlossen.'] }
];
var RB_HPK = 1.15; // Playtest 3: +15 % wie BjörN
function rbHP(t) { var m = t / 60; return round(RB_HPK * (380 + 330 * Math.pow(m, 1.55))); } // ≈ 55–60 % eines BjörN zur selben Zeit (1:00 ≈ 800 · 5:00 ≈ 4.900 · 9:00 ≈ 11.900)
function bossCount() { var n = 0; for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead) n++; return n; }
function spawnRBoss(k) {
  if (!G) return null;
  var RL = MAP_RBOSS[G.map] || RBOSS;
  if (!(k >= 0 && k < RL.length)) { k = ri(0, RL.length - 1); if (k === G.rbLast) k = (k + ri(1, RL.length - 1)) % RL.length; }
  G.rbLast = k;
  var R = RL[k], a = rnd() * TAU, x = P.x + cos(a) * 165, y = P.y + sin(a) * 120;
  var e = spawnEnemy('mech', x, y, 1);
  if (!e) { for (var i = en.length - 1; i >= 0; i--) if (!en[i].boss && !en[i].elite) { en[i] = en[en.length - 1]; en.pop(); break; } e = spawnEnemy('mech', x, y, 1); }
  if (!e) return null;
  e.boss = true; e.rb = k; e.rbp = R.p != null ? R.p : k; e.bi = min(3, floor(tS() / 150)); e.bname = R.n; e.lines = R.lines; e.type = R.type;
  setBossHP(e, rbHP(tS()), RBOSS_EST_S); e.r = R.r; e.sc = 2; e.dmg = R.dmg * .7 + tS() / 60 * 1.3; e.kbr = .95; e.col = R.col; e.spd = R.spd;
  e.bq = []; e.step = null; e.chase = 1.6; e.cyc = 0; e.dir = 0; e.tele = 0; e.spiralA = 0; e.shield = 0; e.dirS = 1; e.trailT = 0;
  music('boss'); sfx('siren'); addTrauma(.4);
  burst(e.x, e.y, 36, e.col, 160, .8, 2); ring(e.x, e.y, 56, e.col, .5); ring(e.x, e.y, 30, 'wh', .3);
  showAlert(TX('ZUFALLSBOSS'), R.n + TX(' erscheint!'), 'or', 2.4);
  e.talkT = rr(9, 13); entTalk(e, R.lines[0], true);
  G.apuQ = { k: 'rboss', t: 3.1 }; G.rbN++;
  return e;
}
function updateRBoss(dt) {
  if (G.t < 55 || G.t > runLen() - 55 || fin) return;
  G.rbT -= dt; if (G.rbT > 0) return;
  var due = G.bossNext < BOSS_TIMES.length && BOSS_TIMES[G.bossNext] - G.t < 30 ? 1 : 0;
  if (bossCount() + due >= 2) { G.rbT = 6; return; } // nie mehr als 2 Bosse gleichzeitig
  G.rbT = rr(75, 110);
  spawnRBoss();
}
function rbFlee(e) { // Zufallsboss zieht sich zurück (Platz für BjörN)
  e.dead = true; burst(e.x, e.y, 30, e.col, 150, .6, 2); ring(e.x, e.y, 40, e.col, .4);
  for (var i = talks.length - 1; i >= 0; i--) if (talks[i].e === e) talks.splice(i, 1);
}
function rbPattern(e, c) {
  var k = e.rbp != null ? e.rbp : e.rb, m = c % 2, MS = mapDef().summon || ['cyborg', 'snake'];
  if (k === 0) { e.chaseN = 1.5; return m ? [['tele', .55], ['dash', .4, 330], ['wait', .3], ['stamp', .9, 1], ['wait', .5]] : [['stamp', .95, 3], ['wait', .6], ['summon', 0, 4, MS[0]], ['wait', .4]]; }
  if (k === 1) { e.chaseN = 1.3; return m ? [['tp'], ['wait', .2], ['ring', 0, 14], ['wait', .5], ['bombs', 0, 3], ['wait', .4]] : [['fan', 0, 7], ['wait', .45], ['fan', 0, 9], ['wait', .45], ['bombs', 0, 2], ['wait', .4]]; }
  if (k === 2) { e.chaseN = 1.4; return m ? [['ring', 0, 16], ['wait', .4], ['fan', 0, 5], ['wait', .5]] : [['tele', .6], ['dash', .5, 390], ['wait', .3], ['tele', .5], ['dash', .5, 390], ['wait', .5]]; }
  e.chaseN = 1.6;
  return m ? [['fan', 0, 5], ['wait', .3], ['fan', 0, 5, .3], ['wait', .3], ['fan', 0, 5], ['wait', .5]] : [['spiral', 2, 3], ['wait', .4], ['summon', 0, MS[1] === 'snake' ? 1 : 4, MS[1]], ['wait', .5]];
}
/* Runde 8: Muster der Map-Bosse */
function mapBossPattern(e, c) {
  var i = e.bi, mp = e.mb, m = c % 2, m3 = c % 3;
  e.chaseN = [1.6, 1.3, 1.4, 1.2, 1.0][i];
  if (mp === 'karaoke') {
    if (i === 0) return m ? [['tele', .6], ['dash', .42, 340], ['wait', .4], ['sonic', .4, 1, 90]] : [['sonic', .6, 2, 110], ['wait', .5], ['fan', 0, 7], ['wait', .5]];
    if (i === 1) return m ? [['sonic', .8, 3, 130], ['wait', .4], ['fan', 0, 9], ['wait', .4]] : [['tp'], ['wait', .2], ['ring', 0, 16], ['wait', .35], ['ring', 0, 16, .2], ['wait', .4]];
    if (i === 2) return m ? [['tele', .5], ['dash', .35, 420], ['tele', .4], ['dash', .35, 420], ['wait', .4]] : [['stamp', .95, 4], ['wait', .5], ['summon', 0, 6, 'k_shot'], ['wait', .4]];
    if (i === 3) return m ? [['fan', 0, 9], ['wait', .3], ['fan', 0, 9, .17], ['wait', .3], ['summon', 0, 6, 'k_groupie'], ['wait', .4]] : [['spiral', 2, 2], ['wait', .3], ['sonic', .5, 2, 120], ['wait', .4]];
    if (m3 === 0) return [['sonic', .6, 3, 150], ['wait', .3], ['spiral', 2.2, 3], ['wait', .4]];
    if (m3 === 1) return [['lanes', .5, 1], ['wait', .8], ['ring', 0, 24], ['wait', .4], ['summon', 0, 8, 'k_drunk']];
    return [['tp'], ['fan', 0, 11], ['wait', .3], ['tele', .5], ['dash', .4, 430], ['wait', .3], ['stamp', .9, 5], ['wait', .4]];
  }
  if (mp === 'disco') {
    if (i === 0) return m ? [['ring', 0, 20], ['wait', .4], ['sonic', .5, 2, 100], ['wait', .4]] : [['sonic', .5, 3, 140], ['wait', .4], ['tele', .5], ['dash', .4, 380], ['wait', .4]];
    if (i === 1) return m ? [['spiral', 1.8, 3], ['wait', .4]] : [['ring', 0, 18], ['wait', .3], ['tp'], ['flash', .8], ['fan', 0, 7], ['wait', .4]];
    if (i === 2) return m ? [['spiral', 2, 2], ['wait', .4], ['ring', 0, 16], ['wait', .3]] : [['tele', .35], ['dash', .25, 480], ['tele', .3], ['dash', .25, 480], ['tele', .3], ['dash', .25, 480], ['wait', .3], ['summon', 0, 6, 'd_zombie']];
    if (i === 3) return m ? [['lanes', .5, 1], ['wait', .8], ['fan', 0, 9], ['wait', .4]] : [['radar', 3.2, 1], ['wait', .4]];
    if (m3 === 0) return [['radar', 3.4, 2], ['sonic', .5, 2, 140], ['wait', .4]];
    if (m3 === 1) return [['lanes', .4, 2], ['wait', .6], ['spiral', 2.2, 3], ['wait', .4]];
    return [['flash', .7], ['summon', 0, 6, 'd_roller'], ['ring', 0, 24], ['tele', .5], ['dash', .4, 430], ['wait', .4]];
  }
  if (i === 0) return m ? [['tele', .55], ['dash', .4, 360], ['wait', .4]] : [['fan', 0, 5], ['wait', .3], ['fan', 0, 5, .25], ['wait', .3], ['stamp', .95, 3], ['wait', .5]];
  if (i === 1) return m ? [['bombs', 0, 3], ['wait', .4], ['fan', 0, 7], ['wait', .4]] : [['stamp', .9, 6], ['wait', .5], ['ring', 0, 16], ['wait', .4]];
  if (i === 2) return m ? [['spiral', 2, 2], ['wait', .4]] : [['tele', .35], ['dash', .3, 500], ['tele', .3], ['dash', .3, 500], ['tele', .3], ['dash', .3, 500], ['wait', .3], ['ring', 0, 20]];
  if (i === 3) return m ? [['ring', 0, 18], ['wait', .3], ['tp'], ['ring', 0, 18, .17], ['wait', .4]] : [['tp'], ['fan', 0, 9], ['wait', .35], ['fan', 0, 9, .17], ['wait', .35], ['summon', 0, 4, 'c_shark']];
  if (m3 === 0) return [['radar', 3.4, 2], ['fan', 0, 9], ['wait', .4]];
  if (m3 === 1) return [['stamp', .9, 6], ['wait', .4], ['spiral', 2.2, 3], ['wait', .3]];
  return [['lanes', .45, 2], ['wait', .6], ['summon', 0, 6, 'c_chip'], ['tele', .5], ['dash', .4, 430], ['wait', .4]];
}
function bossFlash(e) { // Glitzer-Blitz: blendet kurz, wenn man in der Nähe ist
  ring(e.x, e.y, 80, 'wh', .4); burst(e.x, e.y, 24, 'wh', 200, .4, 2);
  var dx = P.x - e.x, dy = P.y - e.y; if (dx * dx + dy * dy < 240 * 240 && !G.dead) { G.blind = max(G.blind || 0, .9); sfx('zap'); }
}

/* ======================= Schaden ======================= */
var rD = 0, rC = false;
function roll(base, cb, cmb) {
  var fev = G && G.rouMod === 'crit';
  rC = rnd() < ST.crit + (cb || 0) + (fev ? .3 : 0) + (G && G.rabeT > G.t ? .05 * pl('rabe') : 0); // Runde 13: Rabenkonter
  rD = base * ST.dmg * rr(.9, 1.1) * (G && G.inSpot ? 1.5 : 1); // Runde 8: Karaoke-Spotlight +50 %
  if (rC) rD *= ST.critMul + (cmb || 0) + (fev ? 1 : 0);
  rD = max(1, round(rD));
}
function hitEnemy(e, dmg, crit, kbA, kbP, heavy) {
  if (e.dead || (e.held && SRC !== 'debug')) return; // held: Urek hält ihn gerade (Handgepäck)
  if (e.shield > 0) { e.fl = .05; return; }
  if (e.gs === 1) return; // Pilotengeist beim Verblassen nicht treffbar
  if (e.curse > G.t) dmg = round(dmg * 1.3);
  if (e.buf > G.t) dmg = max(1, round(dmg * .75)); // Stewardess-Android-Buff
  if (!(dmg >= 0)) dmg = 1; // Runde 8: Schutz gegen NaN-Schaden
  if (SRC !== 'ulti' && SRC !== 'finale' && SRC !== 'debug') stTrack(e, dmg);
  if ((e.boss || e.elite) && SRC !== 'finale' && SRC !== 'debug' && !e.dummy) dmg = bossDmgCap(e, dmg);
  else if (e.gob && SRC !== 'debug') dmg = gobHit(e, dmg); // Runde 9: Jeton-Kobold // Runde 8: kein One-Shot, Mindest-Kampfdauer
  var dealt = min(dmg, max(0, e.hp));
  G.dmgBy[SRC] = (G.dmgBy[SRC] || 0) + dealt;
  G.dpsCur[SRC] = (G.dpsCur[SRC] || 0) + dealt;
  e.hp -= dmg; e.fl = .09;
  if (e.prime && !e.enr && !fin && e.hp <= e.mhp * .5) { e.hp = e.mhp * .5; primeEnrage(e); }
  G.totalDmg += dealt; if (dmg > G.maxHit) G.maxHit = dmg;
  if (dealt > 0 && SRC !== 'debug' && SRC !== 'finale') G.lsAcc += dealt * (ST.ls + (SRC === 'katana' || SRC === 'mond' || SRC === 'kuro' || SRC === 'fist' || SRC === 'flut' || SRC === 'hammer' || SRC === 'himmel' || RED[SRC] ? ST.lsKat : 0));
  dmgNum(e.x, e.y - e.r - 2, dmg, crit, e);
  if (kbP) { var k = kbP * (1 - e.kbr); e.kx += cos(kbA) * k; e.ky += sin(kbA) * k; }
  var c = crit ? 'ye' : 'wh';
  for (var i = 0, sm3 = R3 && !e.boss && !e.big && !e.elite, n = ++fxHitN > 30 + 110 * QG ? 0 : sm3 ? (crit ? 2 : rnd() < .3 ? 1 : 0) : crit ? 5 : 2; i < n; i++) { // Runde 10: Treffer-Funken mit Budget je Frame (AoE trifft Hunderte)
    var a = kbA + rr(-.8, .8), v = rr(60, crit ? 200 : 130);
    part(e.x, e.y, cos(a) * v, sin(a) * v, rr(.12, .25), i ? e.col : c, 1, 1, 6);
  }
  if (R3) r3Hit(e, dmg, crit, kbA, heavy);
  if (heavy) { frameHits++; if (crit) frameCrit = true; if (HITSFX[SRC]) frameHitFn = HITSFX[SRC]; if (!BGW[SRC]) frameHitMain = true; else hitBgK = BGW[SRC]; } else { lightHits++; if (!BGW[SRC]) lightMain = true; }
  if (e.hp <= 0) killEnemy(e, kbA);
}
function killEnemy(e, a) {
  if (e.dead) return;
  e.dead = true;
  if (e.gob) { gobDown(e); return; }
  if (e.type === 'bomb') { addHazard('bomb', e.x, e.y, 24, .9, 8 * dmgMul(G.t)); sfx('zap'); } // Duty-Free-Bombe: Explosion nach Vorwarnung
  if (e.selfDet) { burst(e.x, e.y, 10, 'ye', 90, .3); return; }
  G.kills++; G.killWin++; if (G.wep.hass && G.shades) hassKill(e); if (G.kills % 25 === 0 && pl('kampf')) G.ult = min(1, G.ult + .01 * KILL_W); // Runde 13: Kiai (Kampfgeist)
  G.ult = min(1, G.ult + (e.boss ? (e.rb != null ? ULT_RBOSS : ULT_BOSS) : ultFill() * (e.big ? 4 : e.type === 'mech' ? 2.5 : e.type === 'turret' || e.type === 'android' ? 2 : 1)));
  // Neon-Tod (Runde 10: bei Massen-Kills im selben Frame nur noch wenige Funken)
  if (R3) r3Kill(e, a);
  var fxk = e.boss || ++fxKillN <= 12 + 48 * QG, n = e.boss ? 60 : !fxk ? 2 : e.big ? 24 : e.type === 'mech' ? 16 : 9;
  for (var i = 0; i < n; i++) {
    var aa = (a || 0) + rr(-1.4, 1.4) + (rnd() < .3 ? PI : 0), v = rr(30, e.boss ? 260 : 150);
    part(e.x + rr(-3, 3), e.y + rr(-3, 3), cos(aa) * v, sin(aa) * v, rr(.25, .6), rnd() < .25 ? 'wh' : e.col, rnd() < .3 ? 2 : 1, rnd() < .4 ? 1 : 0, 3.5);
  }
  if (fxk && (e.boss || glowOk())) part(e.x, e.y, 0, 0, .22, e.col, e.boss ? 40 : e.r * 2.6, 3);
  if (fxk && (e.type === 'mech' || e.big || e.boss)) ring(e.x, e.y, e.boss ? 90 : e.big ? 40 : 26, e.col, .4);
  if (e.boss) {
    hitstop = max(hitstop, .14); addTrauma(.8); if (!R3) r3Shake(3.4, .42); flashW = max(flashW, .6); sfx('boom', true); punch(.5, .8, .5, .4);
    if (e.rb != null) { // Zufallsboss: Diamant-Truhe
      G.rbKills++; items.push({ k: 'chest', x: e.x, y: e.y, ph: 0, boss: 1 });
      showAlert(TX('ZUFALLSBOSS BESIEGT!'), e.bname + TX(' lässt eine Diamant-Truhe da!'), 'ye', 2.4); say('rbossKill', true); sfx('chest');
    } else {
      G.bossKills++; items.push({ k: 'core', x: e.x, y: e.y, ph: 0, boss: 1 });
      showAlert(e.prime ? TX('TOWER GESTÜRZT!') : e.mb && e.bi === 4 ? TX('FINALBOSS BESIEGT!') : TX('BjörN BESIEGT!'), e.bname, 'ye', 2.6); say('bossKill', true);
      crowdEvent('boss'); // Runde 9: Publikum reagiert
    }
    for (i = talks.length - 1; i >= 0; i--) if (talks[i].e === e) talks.splice(i, 1);
    if (G.blog && G.blog.length < 200) G.blog.push([e.rb != null ? -1 : e.bi, round(G.t), round((G.t - (e.bornT == null ? G.t : e.bornT)) * 10) / 10, e.mhp]); // Statistik: Boss-Kampfdauer
    if (e.prime) primeDeathFx(e);
    for (i = 0; i < 8; i++) dropGem(e.x + rr(-20, 20), e.y + rr(-20, 20), 8);
    var other = false; for (i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead) other = true;
    if (!other && !fin) music('game');
    return;
  }
  if (G.ev) evKill(e); // Runde 11: Events (Goldrausch, Kopfgeld)
  dropGem(e.x, e.y, e.xp);
  if (e.elite) eliteDown(e);
  if (e.inf > G.t && G.wep.darm && rnd() < .35) addCloud(e.x, e.y, 30 * ST.area); // Seuche springt beim Tod über
  // Runde 8: Map-Gegner-Eigenheiten beim Tod
  if (e.type === 'c_chip' && !e.small && !e.elite) { for (var cs = 0; cs < 2; cs++) { var ch = spawnEnemy('c_chip', e.x + rr(-6, 6), e.y + rr(-6, 6), hpMul(G.t) * .5); if (ch) { ch.small = 1; ch.r = 4; ch.xp = 1; ch.kx = cos(a + (cs ? 1 : -1)) * 120; ch.ky = sin(a + (cs ? 1 : -1)) * 120; } } burst(e.x, e.y, 6, 'rd', 90, .3); }
  else if (e.type === 'c_slot' && rnd() < .2) { for (var js = 0; js < 6; js++) dropGem(e.x + rr(-12, 12), e.y + rr(-12, 12), 3); worldPop(e.x, e.y, 'JACKPOT!'); sfx('chest'); }
  else if (e.type === 'c_vault') { for (var vs = 0; vs < 5; vs++) dropGem(e.x + rr(-14, 14), e.y + rr(-14, 14), 5); }
  var r = rnd();
  if (r < .00225) items.push({ k: 'heal', x: e.x, y: e.y, ph: rnd() * 6 }); // Runde 8: Heil-Drops −50 %
  else if (r < .00455) items.push({ k: 'magnet', x: e.x, y: e.y, ph: rnd() * 6 });
}

var hurtSrc = 'other';
function hurt(d) {
  if (P.inv > 0 || G.god || ult || fin) return;
  var dm = max(1, d * DMG_IN * (G.skDR > G.t ? .6 : 1) - ST.armor); // Runde 15: Bruchpunkt (Urek Q) −40 %
  G.hurtN++; G.hurtBy[hurtSrc] = round((G.hurtBy[hurtSrc] || 0) + dm); hurtSrc = 'other';
  P.hp -= dm; P.inv = .6; flashR = .35; addTrauma(.32); sfx('hurt');
  if (pl('rabe')) { if (!(G.rabeT > G.t)) feathers(P.x, P.y - 4, 3, 60); G.rabeT = G.t + 2; } // Runde 13: Rabenkonter
  burst(P.x, P.y, 10, 'rd', 120, .35);
  if (P.hp <= 0) {
    if (G.revive) {
      G.revive = false; G.revUsed = true; P.hp = ST.maxHp * .5; P.inv = 2.2; flashW = .8; addTrauma(.7);
      showAlert(TX('WIEDERBELEBT!'), TX('Systemneustart'), 'cy', 2);
      query(P.x, P.y, 140, function (e, dx, dy) { var a = atan2(dy, dx); if (!e.boss) { e.kx += cos(a) * 400; e.ky += sin(a) * 400; } });
      ebul.length = 0; ring(P.x, P.y, 140, 'cy', .5); sfx('levelup');
    } else {
      P.hp = 0; G.dead = true; G.deadT = 0; sfx('death'); music('off'); achCheck();
      burst(P.x, P.y, 50, 'cy', 180, 1, 2); burst(P.x, P.y, 30, 'mg', 140, 1, 2); addTrauma(.9);
    }
  }
}

/* ======================= Katana ======================= */
var KDMG = [1, 1.45, 1.6, 2, 2.2, 2.7, 3, 3.3], KRNG = [1, 1.18, 1.18, 1.25, 1.25, 1.4, 1.4, 1.4];
var KAOE = 1.2; // Playtest: +20% Fläche für Katana-Linie (Reichweite, Bogen, Sicheln, Schnitte)
var KAT_DK = .95; // Runde 10: Katana-Linie (Katana, Mondsichel) −5 % Schaden
function katTier() { return G.wep.rache ? 3 : G.wep.mond || G.wep.kuro ? 2 : 0; }
/* ---- Runde 15: 1-2-3-Kombo der aufgewerteten Katana – drei schnelle Schnitte in wechselnden Winkeln (der dritte größer),
   zusammen ≈ Schaden von Hieb + Nachschlag (0,55 + 0,55 + 0,75 = 1,85 × statt 1 + 0,85), eigene helle Schnitt-Sounds mit steigender Tonhöhe ---- */
var KC_DT = [0, .07, .15], KC_OFF = [-.34, .34, 0], KC_DM = [.55, .55, .75];
function katCombo(K, rng, dmg, col, kuro) {
  var q = G.kcq || (G.kcq = []); q.length = 0;
  for (var i = 0; i < 3; i++) q.push({ t: KC_DT[i], i: i, K: K, rng: rng, dmg: dmg, col: col, kuro: kuro });
}
function katComboUpd(dt) {
  var q = G.kcq; if (!q || !q.length) return;
  for (var i = 0; i < q.length; i++) { q[i].t -= dt; if (q[i].t <= 0) { var c = q.splice(i, 1)[0]; i--; katCut(c); } }
}
function katCut(c) {
  var K = c.K, i = c.i, big = i === 2, a = P.aim + KC_OFF[i], dir = i === 1 ? -1 : 1, os = SRC;
  var arc = min(TAU * .95, (big ? 2.6 : 1.6) * KAOE), rng = c.rng * (big ? 1.18 : .95), dmg = c.dmg * KC_DM[i], anyCrit = false;
  SRC = c.kuro ? 'kuro' : 'mond';
  var col = i === 1 ? (c.kuro ? 'cy' : 'wh') : c.col, kd = katAnimStart(a - dir * arc / 2, a + dir * arc / 2, dir, false, col);
  slashes.push({ a: a, arc: arc, r: rng, dir: dir, t: -kd * .5, d: KAN_SLASH * (big ? 1.1 : .75) + .02, w: false, c: col, kb: c.kuro, ln: true, big: big });
  sfx('katCut', i);
  query(P.x, P.y, rng, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (abs(wrapA(ea - a)) > arc / 2 + Math.asin(min(1, e.r / d))) return;
    roll(dmg, K.cb, K.cmb); hitEnemy(e, rD, rC, ea, rC ? 220 : (big ? 200 : 120), true); if (rC) anyCrit = true;
  });
  if (anyCrit) { doHitstop(.03, .26); addTrauma(.1); }
  if (big) { addTrauma(.06); var m = [P.x + cos(a) * rng * .6, P.y + sin(a) * rng * .6]; part(m[0], m[1], 0, 0, .12, 'wh', 10, 3); }
  SRC = os;
}
function isKuro() { return !!(G && G.wep.kuro); } // Runde 13: Apus Rabenpfad (Legendär, Alternative zur Mondsichel)
function katVisTier() { return isKuro() ? 0 : katTier(); } // Kurohane nutzt die schwarze Grundklinge (eigene Effekte)
function katLv() { return G.wep.katana || (katTier() ? 8 : 0); }
function katBase() {
  var lv = max(1, katLv()), tr = katTier();
  var dm = tr === 3 ? 3.1 : tr === 2 ? (G.wep.kuro ? KURO_DK : 2.1) : 1, rm = tr === 3 ? 1.45 : tr === 2 ? 1.22 : 1;
  return { lv: lv, tr: tr, dmg: 20 * KDMG[lv - 1] * dm * KAT_DK, rng: 44 * KRNG[lv - 1] * ST.area * rm * KAOE, // Reichweite +22%, Playtest +20%
    cd: .72 * (lv >= 4 ? .78 : 1) * ST.cd * (tr === 3 ? .85 : tr === 2 ? .92 : 1),
    cb: (lv >= 8 ? .15 : 0) + (tr === 3 ? .1 : 0), cmb: (lv >= 8 ? 1 : 0) + (tr === 3 ? 1.5 : tr === 2 ? .5 : 0) };
}
// Sichel-/Klingenwelle als Projektil
function crescent(a, spd, r, dmg, life, K, c, big) {
  if (proj.length >= PROJCAP) return;
  proj.push({ k: 'wave', x: P.x + cos(a) * 8, y: P.y + sin(a) * 8, vx: cos(a) * spd, vy: sin(a) * spd, a: a, l: life, r: r, dmg: dmg, hit: {},
    cb: K.cb, cmb: K.cmb, c: c || 'cy', big: !!big, src: SRC });
}
// bildschirmweiter Schnitt (Rojhat's Rache) – trifft alles entlang der Linie
function screenCut(mx, my, ang, len, w, dmg, K) {
  var dx = cos(ang) * len, dy = sin(ang) * len, x1 = mx - dx, y1 = my - dy, x2 = mx + dx, y2 = my + dy;
  if (rcuts.length < 14) rcuts.push({ ax: x1, ay: y1, bx: x2, by: y2, t: 0, d: .42, w: w });
  var nx = -sin(ang), ny = cos(ang);
  for (var i = 0; i < en.length; i++) {
    var e = en[i]; if (e.dead) continue;
    var rr2 = w + e.r;
    if (segDist2(e.x, e.y, x1, y1, x2, y2) < rr2 * rr2) {
      var side = ((e.x - mx) * nx + (e.y - my) * ny) >= 0 ? 1 : -1;
      roll(dmg, K.cb, K.cmb); hitEnemy(e, rD, rC, atan2(ny * side, nx * side), 230, true);
    }
  }
  for (var k = 0; k < 5; k++) { var tt = rnd(), fx = lerp(x1, x2, tt), fy = lerp(y1, y2, tt); feathers(fx, fy, 1, 60); burst(fx, fy, 2, rnd() < .5 ? 'rd' : 'wh', 160, .4, 2); }
}
function katanaAttack(second) {
  var K = katBase(), tr = K.tr, kuro = isKuro();
  SRC = tr === 3 ? 'rache' : kuro ? 'kuro' : tr === 2 ? 'mond' : 'katana';
  var mv = tr === 3 ? (G.katN - 1) % 4 : kuro ? (G.katN - 1) % 4 : tr === 2 ? (G.katN - 1) % 3 : -1;
  var whirl = !second && ((tr < 2 && K.lv >= 5 && G.katN % 3 === 0) || (tr === 2 && !kuro && mv === 1) || (kuro && mv === 2) || (tr === 3 && mv === 2));
  var a = P.aim, arc = whirl ? TAU : min(TAU * .95, (tr === 3 && !second ? 2.8 : (K.lv >= 6 ? 2.5 : 2.15)) * KAOE);
  var rng = K.rng * (whirl ? (tr === 3 ? 1.35 : 1.12) : 1), dmg = K.dmg * (whirl ? 1.15 : 1) * (second ? .85 : 1);
  var dir = second ? -1 : 1;
  var col = tr === 3 ? (second ? 'dr' : 'rd') : kuro ? (second ? 'cy' : 'mg') : tr === 2 ? (second ? 'cy' : 'mo') : (second || whirl ? 'wh' : 'cy'); // Katana cyan/weiß · Mondsichel Mondlicht · Kurohane Neon-Magenta · Rot nur Rache
  var combo = false;
  if (tr === 2) { // Runde 15: aufgewertete Katana (Mondsichel/Kurohane): schnelle 1-2-3-Schnittkombo statt Einzel-Slash + Nachschlag
    if (second && G.kcSkip) { G.kcSkip = false; return; }
    if (!second) { G.kcSkip = !whirl; if (!whirl) { combo = true; katCombo(K, rng, dmg, col, kuro); } }
  }
  if (!combo) {
  var kd = katAnimStart(a - dir * arc / 2, a + dir * arc / 2, dir, whirl, col);
  slashes.push({ a: a, arc: arc, r: rng, dir: dir, t: -kd, d: (whirl ? KAN_WHIRL : KAN_SLASH) + .02, w: whirl, c: col, dk: tr === 3, kb: kuro });
  sfx(tr === 3 ? 'slashBig' : 'slash');
  var anyCrit = false;
  query(P.x, P.y, rng, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (!whirl) { var diff = abs(wrapA(ea - a)); if (diff > arc / 2 + Math.asin(min(1, e.r / d))) return; }
    roll(dmg, K.cb, K.cmb);
    hitEnemy(e, rD, rC, ea, rC ? 260 : 170, true);
    if (rC) anyCrit = true;
  });
  if (anyCrit) { doHitstop(.035, .26); addTrauma(.14); }
  }
  if (second) return;
  var i;
  if (kuro) { kuroMove(mv, a, K); return; }
  if (tr === 2) { // ---- Moritz's Mondsichel ----
    if (mv === 0) { for (i = -1; i <= 1; i += 2) crescent(a + i * .22, 300, 16 * ST.area * KAOE, K.dmg * .9, .9, K, 'mo', false); }
    else if (mv === 1) { for (i = 0; i < 6; i++) crescent(a + i / 6 * TAU, 252, 12 * ST.area * KAOE, K.dmg * .6, .6, K, 'mo', false); }
    else {
      var mx = P.x + cos(a) * 70 * KAOE, my = P.y + sin(a) * 70 * KAOE;
      explode(mx, my, 64 * ST.area * KAOE, K.dmg * 1.6, 'mo', false);
      slashes.push({ a: a + PI / 2, arc: PI, r: 37 * ST.area * KAOE, dir: 1, t: 0, d: .16, w: false, c: 'mo', ox: mx - P.x, oy: my - P.y });
    }
  } else if (tr === 3) { // ---- Rojhat's Rache ----
    addTrauma(.12);
    if (mv === 0) { // Rabenflügel: drei riesige Blutmond-Sicheln
      for (i = -1; i <= 1; i++) crescent(a + i * .3, 396, 29 * ST.area * KAOE, K.dmg * 1.1, 1.25, K, 'rd', true);
      feathers(P.x, P.y, 10, 120);
    } else if (mv === 1) { // Kreuz der Rache: zwei bildschirmweite Schnitte
      var cx2 = P.x + cos(a) * 85, cy2 = P.y + sin(a) * 85, L = max(PVW, PVH) * .85;
      screenCut(cx2, cy2, a + PI / 4, L, 18 * KAOE, K.dmg * 1.4, K); screenCut(cx2, cy2, a - PI / 4, L, 18 * KAOE, K.dmg * 1.4, K);
      flashC = max(flashC, .25); flashCK = 'rd'; sfx('shing'); sfx('raven');
    } else if (mv === 2) { // Blutmond-Wirbel
      for (i = 0; i < 10; i++) crescent(a + i / 10 * TAU, 312, 20 * ST.area * KAOE, K.dmg * .75, .8, K, 'rd', true);
      ring(P.x, P.y, rng * 1.2, 'rd', .4); feathers(P.x, P.y, 14, 140);
    } else { // Rabensturm: Schnitte quer über den Bildschirm durch Gegner
      var L2 = max(PVW, PVH) * .9;
      for (i = 0; i < 4; i++) {
        var tg = randomEnemyNear(min(PVW, PVH) * .66);
        var tx = tg ? tg.x : P.x + rr(-90, 90), ty = tg ? tg.y : P.y + rr(-60, 60);
        screenCut(tx, ty, rnd() * PI, L2, 15 * KAOE, K.dmg * 1.2, K);
      }
      sfx('shing'); sfx('raven'); addTrauma(.2);
    }
  } else if (K.lv >= 7) {
    var spd = 312, n = K.lv >= 8 ? 2 : 1;
    for (i = 0; i < n; i++) crescent(a + (n > 1 ? (i - .5) * .3 : 0), spd, 12.5 * ST.area * KAOE, K.dmg * .9, .85, K, 'cy', false);
  }
}
/* ======================= Runde 13: Kurohane (Apus Rabenpfad, legendär) =======================
   Katana Stufe 8 + Raben-Instinkt. Vier wechselnde Angriffe (neben dem normalen Iai-Hieb):
   0 Schattenschritt – geradliniger Neon-Schnitt nach vorn mit drei Nachbildern Apus
   1 Federsturm     – Fächer aus 7 durchbohrenden Neon-Federn
   2 Rabenkreis     – 360°-Hieb + Federring
   3 Mitternachts-Iai – Kreuzschnitte (X) auf bis zu 3 Ziele (Bosse/Gruppen bevorzugt), kurz versetzt
   Farben: schwarzer Kern, Magenta/Cyan-Kanten (Rot bleibt Rojhat's Rache vorbehalten). */
var KURO_DK = 2.15, kcuts = [], kghost = [];
function kuroCut(ax, ay, bx, by, w, dmg, K, delay) { // Schnitt entlang einer Strecke; trifft beim Erscheinen (delay ≥ 0)
  if (kcuts.length >= 24) kcuts.shift();
  kcuts.push({ ax: ax, ay: ay, bx: bx, by: by, w: w, dmg: dmg, K: K, t: -(delay || 0), d: .34, done: false });
}
function kuroCutHit(c) {
  SRC = 'kuro'; var any = false, ang = atan2(c.by - c.ay, c.bx - c.ax);
  for (var i = 0; i < en.length; i++) {
    var e = en[i]; if (e.dead) continue; var rr2 = c.w + e.r;
    if (segDist2(e.x, e.y, c.ax, c.ay, c.bx, c.by) < rr2 * rr2) { roll(c.dmg, c.K.cb, c.K.cmb); hitEnemy(e, rD, rC, ang, 200, true); any = true; if (rC) G.kcrit = (G.kcrit | 0) + 1; }
  }
  if (any) { addTrauma(.08); }
  burst((c.ax + c.bx) / 2, (c.ay + c.by) / 2, 4, rnd() < .5 ? 'mg' : 'cy', 140, .3, 1);
}
function kuroDart(a, K, dmg, spd) { // Neon-Feder (durchbohrend)
  if (proj.length >= PROJCAP) return;
  proj.push({ k: 'wave', fe: true, x: P.x + cos(a) * 6, y: P.y + sin(a) * 6 - 2, vx: cos(a) * spd, vy: sin(a) * spd, a: a, l: .62, r: 7 * ST.area, dmg: dmg, hit: {}, cb: K.cb, cmb: K.cmb, c: 'mg', big: false, src: 'kuro' });
}
function kuroMove(mv, a, K) {
  var i;
  if (mv === 0) { // Schattenschritt
    var L = 150 * ST.area * KAOE, ex = P.x + cos(a) * L, ey = P.y + sin(a) * L;
    kuroCut(P.x + cos(a) * 8, P.y + sin(a) * 8, ex, ey, 11 * KAOE, K.dmg * 1.25, K, 0);
    for (i = 1; i <= 3; i++) kghost.push({ x: P.x + cos(a) * L * i / 3.4, y: P.y + sin(a) * L * i / 3.4, t: -i * .03, d: .32, fl: P.fl, f: 0 });
    if (kghost.length > 9) kghost.splice(0, kghost.length - 9);
    sfx(hasSfx('shing') ? 'shing' : 'slashBig');
  } else if (mv === 1) { // Federsturm
    for (i = 0; i < 7; i++) kuroDart(a + (i - 3) * .15, K, K.dmg * .62, 390);
    sfx('slashBig');
  } else if (mv === 2) { // Rabenkreis
    for (i = 0; i < 10; i++) kuroDart(a + i / 10 * TAU, K, K.dmg * .5, 300);
    kuroFeathers(P.x, P.y, 6);
  } else { // Mitternachts-Iai: X auf bis zu 3 Ziele
    var tg = [], seen = {};
    for (i = 0; i < 12 && tg.length < 3; i++) { var e = randomEnemyNear(min(PVW, PVH) * .5); if (e && !seen[e.id]) { seen[e.id] = 1; tg.push(e); } }
    if (!tg.length) tg.push({ x: P.x + cos(a) * 60, y: P.y + sin(a) * 60 });
    for (i = 0; i < tg.length; i++) {
      var x = tg[i].x, y = tg[i].y, r = 30 * KAOE * ST.area, q = rnd() * .5;
      kuroCut(x - cos(.78 + q) * r, y - sin(.78 + q) * r, x + cos(.78 + q) * r, y + sin(.78 + q) * r, 9, K.dmg * 1.45, K, .08 + i * .09);
      kuroCut(x - cos(2.36 + q) * r, y - sin(2.36 + q) * r, x + cos(2.36 + q) * r, y + sin(2.36 + q) * r, 9, K.dmg * 1.45, K, .13 + i * .09);
    }
    sfx(hasSfx('shing') ? 'shing' : 'slashBig'); if (hasSfx('raven')) sfx('raven');
  }
}
var nfeath = []; // Neon-Federn (Kurohane / Apus Aura) – klein, wenige, eigene Farben
function kuroFeathers(x, y, n) {
  n = max(1, round(n * QP));
  for (var i = 0; i < n; i++) { if (nfeath.length >= 40) nfeath.shift(); var a = rnd() * TAU, v = rr(20, 70); nfeath.push({ x: x + rr(-4, 4), y: y + rr(-6, 2), vx: cos(a) * v, vy: sin(a) * v - 15, r: rnd() * TAU, vr: rr(-4, 4), l: rr(.7, 1.3), m: 1.3, c: rnd() < .5 ? 'mg' : 'cy' }); }
}
function updateKuro(dt) {
  var i, c;
  for (i = kcuts.length - 1; i >= 0; i--) { c = kcuts[i]; var t0 = c.t; c.t += dt; if (!c.done && c.t >= 0) { c.done = true; kuroCutHit(c); } if (c.t >= c.d) kcuts.splice(i, 1); }
  for (i = kghost.length - 1; i >= 0; i--) { kghost[i].t += dt; if (kghost[i].t >= kghost[i].d) kghost.splice(i, 1); }
  for (i = nfeath.length - 1; i >= 0; i--) { var f = nfeath[i]; f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 2 * dt; f.vy = f.vy * (1 - 2 * dt) + 12 * dt; f.r += f.vr * dt; if (f.l <= 0) { nfeath[i] = nfeath[nfeath.length - 1]; nfeath.pop(); } }
}
var KGTINT = {};
function kuroGhostSpr(f, fl) { // Apu als Magenta-Silhouette (Nachbild)
  var psn = pSprName(), key = psn + f + (fl ? 'f' : ''); if (KGTINT[key]) return KGTINT[key];
  var src = sget(psn, f, fl, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#ff2bd6'; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = .25; x.fillStyle = '#00f0ff'; x.fillRect(0, 0, c.width, 2);
  return (KGTINT[key] = c);
}
function drawKuroDark() { // normaler Pass: schwarzer Schnittkern + Nachbilder
  var i;
  for (i = 0; i < kghost.length; i++) {
    var g = kghost[i]; if (g.t < 0) continue; var k = 1 - g.t / g.d, sp = kuroGhostSpr(0, g.fl), sc = pScale();
    ctx.globalAlpha = .42 * k; ctx.drawImage(sp, round(g.x - sp.width * sc / 2), round(g.y - sp.height * sc / 2), round(sp.width * sc), round(sp.height * sc));
  }
  ctx.lineCap = 'round';
  for (i = 0; i < kcuts.length; i++) {
    var c = kcuts[i]; if (c.t < 0) continue; var g2 = min(1, c.t / .04), f = 1 - c.t / c.d, mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2;
    ctx.globalAlpha = .75 * f; ctx.strokeStyle = '#0a0010'; ctx.lineWidth = c.w * .7 * f + 1;
    ctx.beginPath(); ctx.moveTo(lerp(mx, c.ax, g2), lerp(my, c.ay, g2)); ctx.lineTo(lerp(mx, c.bx, g2), lerp(my, c.by, g2)); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}
function drawKuroLight() { if (R3) { kuro3(); return; } // Lichtpass: Neon-Kanten der Schnitte, Federn
  var i;
  ctx.lineCap = 'round';
  for (i = 0; i < kcuts.length; i++) {
    var c = kcuts[i];
    if (c.t < 0) { // Vorwarnung: feiner Strich
      ctx.globalAlpha = .25 * (1 + c.t / .3); ctx.strokeStyle = cstr('mg', 1); ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(c.ax, c.ay); ctx.lineTo(c.bx, c.by); ctx.stroke(); continue;
    }
    var g = min(1, c.t / .04), f = 1 - c.t / c.d, mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2, nx = -(c.by - c.ay), ny = c.bx - c.ax, nl = sqrt(nx * nx + ny * ny) || 1;
    nx = nx / nl * c.w * .32 * f; ny = ny / nl * c.w * .32 * f;
    var x0 = lerp(mx, c.ax, g), y0 = lerp(my, c.ay, g), x1 = lerp(mx, c.bx, g), y1 = lerp(my, c.by, g);
    ctx.globalAlpha = .7 * f; ctx.lineWidth = 1.4;
    ctx.strokeStyle = cstr('mg', 1); ctx.beginPath(); ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.stroke();
    ctx.strokeStyle = cstr('cy', 1); ctx.beginPath(); ctx.moveTo(x0 - nx, y0 - ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.stroke();
    ctx.globalAlpha = f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (c.t < .1) glowAt('mg', mx, my, 14 + c.w, .35 * (1 - c.t / .1));
  }
  for (i = 0; i < nfeath.length; i++) {
    var fe = nfeath[i], fa = min(1, fe.l / fe.m * 2) * .7, cr = cos(fe.r) * 3, sr = sin(fe.r) * 3;
    ctx.globalAlpha = fa; ctx.strokeStyle = cstr(fe.c, 1); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(fe.x - cr, fe.y - sr); ctx.lineTo(fe.x + cr, fe.y + sr); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}
function drawFeatherDart(p) { // Neon-Feder-Projektil
  var f = min(1, p.l / .15), ca = cos(p.a), sa = sin(p.a), L = 7;
  ctx.lineCap = 'round';
  ctx.globalAlpha = .55 * f; ctx.strokeStyle = cstr('mg', 1); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(p.x - ca * L * 1.6, p.y - sa * L * 1.6); ctx.lineTo(p.x + ca * L * .6, p.y + sa * L * .6); ctx.stroke();
  ctx.globalAlpha = .9 * f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .9;
  ctx.beginPath(); ctx.moveTo(p.x - ca * L, p.y - sa * L); ctx.lineTo(p.x + ca * L * .7, p.y + sa * L * .7); ctx.stroke();
  ctx.strokeStyle = cstr('cy', 1); ctx.globalAlpha = .6 * f; // Federfahne
  ctx.beginPath(); ctx.moveTo(p.x - ca * L * .9 - sa * 2, p.y - sa * L * .9 + ca * 2); ctx.lineTo(p.x - ca * L * .2, p.y - sa * L * .2); ctx.stroke();
  ctx.lineCap = 'butt';
  glowAt('mg', p.x, p.y, 7, .3 * f);
}
/* ---- Katana-Animation: Scheide → Iaijutsu-Ziehen → Schwung → zurück in die Scheide (≈0,22 s) ----
   Reine Optik: der Treffer passiert sofort beim Angriff, die Animation bremst nie das Angriffstempo.
   Kommt der nächste Hieb vor dem Wegstecken, wird direkt aus der aktuellen Pose weitergeschwungen. */
var KAN_DRAW = .04, KAN_CHAIN = .022, KAN_SLASH = .085, KAN_WHIRL = .13, KAN_HOLD = .03, KAN_SHEATHE = .075, kanClick = 0;
function sayaAng() { return P.fl ? .32 : PI - .32; }
function kanTotal(k) { return k.dD + k.sD + KAN_HOLD + KAN_SHEATHE; }
function katPose(k) { // → {a, e (0 = in der Scheide, 1 = gezogen), ph (0 Scheide,1 Ziehen,2 Schwung,3 Halten,4 Wegstecken), f, dir}
  var o = katPose.o || (katPose.o = { a: 0, e: 0, ph: 0, f: 0, dir: 1 });
  if (!k) { o.a = sayaAng(); o.e = 0; o.ph = 0; o.f = 0; o.dir = 1; return o; }
  var t = k.t, f;
  o.dir = k.dir;
  if (t < k.dD) { f = easeOut(clamp(t / k.dD, 0, 1)); o.a = k.sa + wrapA(k.a0 - k.sa) * f; o.e = lerp(k.se, 1, f); o.ph = 1; o.f = f; return o; }
  t -= k.dD;
  if (t < k.sD) { f = t / k.sD; f = 1 - (1 - f) * (1 - f); o.a = k.a0 + (k.a1 - k.a0) * f; o.e = 1; o.ph = 2; o.f = f; return o; }
  t -= k.sD;
  if (t < KAN_HOLD) { o.a = k.a1; o.e = 1; o.ph = 3; o.f = t / KAN_HOLD; return o; }
  t -= KAN_HOLD;
  f = clamp(t / KAN_SHEATHE, 0, 1); f = f * f * (3 - 2 * f);
  o.a = k.a1 + wrapA(sayaAng() - k.a1) * f; o.e = 1 - f; o.ph = 4; o.f = f; return o;
}
function katAnimStart(a0, a1, dir, whirl, col) {
  var old = G.kan, cur = katPose(old), chain = !!old && cur.e > .35;
  var dD = chain ? KAN_CHAIN : KAN_DRAW;
  G.kan = { t: 0, sa: cur.a, se: cur.e, a0: a0, a1: a1, dir: dir, dD: dD, sD: whirl ? KAN_WHIRL : KAN_SLASH, w: whirl, c: col, tr: katTier() };
  if (!chain) { // Ziehen aus der Scheide: Funke an der Mündung
    var m = sayaMouth();
    part(m[0], m[1], 0, 0, .12, 'wh', 7, 3);
    for (var i = 0; i < 3; i++) part(m[0], m[1], rr(-60, 60), rr(-70, -10), .15, col, 1, 1, 6);
  }
  return dD;
}
function katSheatheFrom(a) { // nach der Ulti: Klinge zurückstecken
  if (!G) return;
  G.kan = { t: 0, sa: a, se: 1, a0: a, a1: a, dir: 1, dD: 0, sD: 0, w: false, c: 'cy', tr: katTier() };
}
function sayaMouth() { return [P.x + (P.fl ? 1 : -1), P.y + 4]; }
function updateKatana(dt) {
  updateKuro(dt); katComboUpd(dt);
  if (G.kan) {
    G.kan.t += dt;
    if (G.kan.t >= kanTotal(G.kan)) { G.kan = null; if (realT - kanClick > .28) { kanClick = realT; sfx('click'); } }
  }
  if (!katLv()) return;
  if (katTier() === 3) { updateGreat(dt); return; }
  var K = katBase();
  G.katT -= dt;
  if (G.katT <= 0) { G.katT = K.cd; G.katN++; katanaAttack(false); if (K.lv >= 3) G.kat2 = .1; }
  if (G.kat2 > 0) { G.kat2 -= dt; if (G.kat2 <= 0) { G.kat2 = -1; katanaAttack(true); } }
}

/* ======================= Rojhat's Rache: Zweihänder (Playtest 2) =======================
   Ersetzt alle Waffen. Schwere Bogenhiebe (Ausholen → Hieb → Halten → Zurück auf die Schulter),
   jeder 3. Hieb ein 360°-Rabenwirbel. Alle ~7 s "Aura-Farm": Schwert hoch, Lichtsäule, Runenkreis,
   Federring, dann Schockwelle über fast den ganzen Bildschirm. */
var GS_WIND = .1, GS_SWING = .14, GS_SPIN = .22, GS_HOLD = .08, GS_BACK = .24, AURA_CD = 7 / 1.15, AURA_UP = .8, AURA_END = 1.7; // Runde 8: rote Waffen +15 % Tempo
var GS_ARC = 3.4 * 1.5; // Playtest 4: Hiebfläche +50 % (Bogen ≈ 290°)
function hasSfx(n) { try { return typeof (W.AUD.sfx && W.AUD.sfx[n]) === 'function'; } catch (e) { return false; } }
/* Playtest 4: alle drei roten Waffen ersetzen sämtliche anderen Waffen (Module bleiben) */
var RED = { rache: 1, darm: 1, hass: 1 };
function redWep() { return G ? (G.wep.rache ? 'rache' : G.wep.darm ? 'darm' : G.wep.hass ? 'hass' : null) : null; }
function takeover(id) {
  var lost = 0;
  for (var k in G.wep) if (k !== id) lost++;
  G.wep = {}; G.wep[id] = 1; G.wepOrder = [id]; // gilt für alle Charaktere, auch Ureks Fäuste und Kyras Hammer
  clouds.length = 0; hass.length = 0; strikes.length = 0; shocks.length = 0; thrusts.length = 0; rcuts.length = 0; bolts.length = 0; proj.length = 0;
  // laufende Angriffe der alten Waffen sofort beenden (sonst schlagen sie noch nach)
  slashes.length = 0; kcuts.length = 0; kghost.length = 0; if (G.kcq) G.kcq.length = 0; G.kcSkip = false; G.kat2 = -1;
  fpunch.length = 0; tides.length = 0; G.grav = null; G.beam = null; for (var i = 0; i < en.length; i++) en[i].grav = 0;
  hsw.length = 0; hsl.length = 0; hfis.length = 0; hbm.length = 0; hrings.length = 0;
  G.kan = null; G.gs = null; G.gsT = .7; G.gsN = 0; G.aura = null; G.auraT = 2.6;
  G.bk = null; G.bkT = .5; G.bkN = 0; G.novaT = 3; G.nova = null;
  hassReset();
  recalc();
  return lost;
}
function racheTakeover() { return takeover('rache'); }
/* Runde 8: rote Waffen ×2 Schaden, +15 % Tempo, skalieren zusätzlich mit dem Level (ab Lv 25 +1,2 % pro Level) */
var RED_SOLO = 1.35; // Urek/Kyra: Ausgleich dafür, dass rote Waffen auch Fäuste/Hammer ersetzen
function redK() { return 2 * (1 + .012 * max(0, G.level - 25)) * (G.char === 'apu' ? 1 : RED_SOLO); }
function greatBase() {
  var hm = hpMul(G.t);
  return { dmg: 420 * hm * redK() * 1.15, rng: 129 * ST.area, cd: .95 * ST.cd / 1.2 / 1.15, cb: .1, cmb: 1.5 }; // Playtest 4: Reichweite +50 %, Tempo +20 % · Rache bleibt klar die stärkste
}
function greatRest() { return P.fl ? -PI / 2 + .62 : -PI / 2 - .62; }
function greatSwing() {
  var K = greatBase(); G.gsN++;
  var spin = G.gsN % 3 === 0, dir = G.gsN & 1 ? 1 : -1, a = P.aim, arc = spin ? TAU * 1.08 : GS_ARC;
  var a0 = a - dir * arc / 2, a1 = a0 + dir * arc, sw = spin ? GS_SPIN : GS_SWING;
  var cur = greatPose(), sa = cur ? cur.a : greatRest();
  G.gs = { t: 0, sa: sa, a0: a0, a1: a1, dir: dir, sw: sw, spin: spin, a: a, hit: false, rng: K.rng * (spin ? 1.15 : 1), dmg: K.dmg * (spin ? 1.1 : 1), K: K };
  if (!R3) slashes.push({ a: a, arc: spin ? TAU : arc, r: G.gs.rng, dir: dir, t: -GS_WIND, d: sw + .04, w: spin, c: 'rd', dk: true });
  if (hasSfx('greatSwing')) sfx('greatSwing'); else sfx('slashBig');
}
function greatHitNow(g) {
  SRC = 'rache';
  var n = 0, anyCrit = false;
  query(P.x, P.y, g.rng, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (!g.spin) { var diff = abs(wrapA(ea - g.a)); if (diff > GS_ARC / 2 + .05 + Math.asin(min(1, e.r / d))) return; }
    var dm = g.dmg * (e.boss ? .6 : e.elite ? 3 : e.big ? 1.5 : 1);
    roll(dm, g.K.cb, g.K.cmb);
    hitEnemy(e, rD, rC, ea, e.boss ? 120 : 330, true); n++;
    if (rC) anyCrit = true;
    if (rnd() < .5 && glowOk()) part(e.x, e.y, 0, 0, .16, 'rd', 14, 3);
  });
  if (n) {
    doHitstop(anyCrit ? .06 : .04, .3); punch(.14, .25, anyCrit ? .25 : .1, 0); addTrauma(.2);
    feathers(P.x + cos(g.a) * g.rng * .6, P.y + sin(g.a) * g.rng * .6, R3 ? 3 : min(8, 2 + n), 110);
  }
}
function auraStart() {
  G.aura = { t: 0, slam: false, x: P.x, y: P.y, snd: false };
  G.gs = null;
  sfx('raven');
}
function auraSlam() {
  var A = G.aura, R = max(PVW, PVH) * .56 * (.85 + .15 * ST.area), K = greatBase();
  A.slam = true; A.ts = A.t; A.R = R; A.x = P.x; A.y = P.y; SRC = 'rache';
  query(P.x, P.y, R, function (e, dx, dy) {
    var dm = K.dmg * 2.2 * (e.boss ? .5 : e.elite ? 2 : 1);
    roll(dm, K.cb, K.cmb); hitEnemy(e, rD, rC, atan2(dy, dx), e.boss ? 160 : 520, true);
  });
  ebul.length = 0;
  if (hasSfx('thunderStrike')) sfx('thunderStrike'); else if (!A.snd) { A.snd = true; if (hasSfx('holyBlast')) sfx('holyBlast'); else sfx('boom', true); } // Runde 8: Blitzeinschlag statt Heiliger Explosion
  skyBolts(P.x, P.y + 3, 3, 'au'); for (var sb = 0; sb < 5; sb++) { var sa = rnd() * TAU, sr = rr(.25, .8) * R; skyBolts(P.x + cos(sa) * sr, P.y + sin(sa) * sr * .6, 1, sb % 2 ? 'wh' : 'au'); }
  flashC = max(flashC, .55); flashCK = 'au'; flashW = max(flashW, .25); punch(.9, 1.3, .9, 0); addTrauma(.8); hitstop = max(hitstop, .07);
  for (var i = 0; i < 5; i++) ring(P.x, P.y, R * (.35 + i * .17), i % 2 ? 'ye' : 'rd', .5 + i * .12);
  shockRings(P.x, P.y, R * .7, 'rd', 'dr'); groundCrack(P.x, P.y, R * .55, 16, '#ff2650');
  burst(P.x, P.y, 50, 'rd', 380, .9, 2); burst(P.x, P.y, 40, 'ye', 300, .8, 2); feathers(P.x, P.y, 40, 300);
  part(P.x, P.y, 0, 0, .45, 'ye', 160, 3);
}
function updateGreat(dt) {
  var g = G.gs;
  if (G.aura) {
    var A = G.aura; A.t += dt;
    if (!A.slam) {
      if (rnd() < .7) { var fa = rnd() * TAU; part(P.x + cos(fa) * 40, P.y + sin(fa) * 22, -cos(fa) * 30, -sin(fa) * 18 - 30, .5, rnd() < .5 ? 'au' : 'rd', 1, 0, 1); }
      if (!A.snd && A.t >= AURA_UP - .32 && hasSfx('holyBlast') && !hasSfx('thunderStrike')) { A.snd = true; sfx('holyBlast'); } // Explosion des Sounds (+0,32 s) fällt auf den Schlag
      if (rnd() < .18) skyBolts(P.x + rr(-30, 30), P.y + rr(-16, 16), 1, 'au', true); // Vorbote: Blitze zucken um das Kreuz
      if (A.t >= AURA_UP) auraSlam();
    } else if (A.t >= AURA_END) { G.aura = null; G.auraT = AURA_CD * (ST.cd * 1.2); G.gsT = .25; }
    return;
  }
  if (g) {
    g.t += dt;
    if (!g.hit && g.t >= GS_WIND + g.sw * .35) { g.hit = true; greatHitNow(g); }
    if (g.t >= GS_WIND + g.sw + GS_HOLD + GS_BACK) G.gs = null;
  }
  G.auraT -= dt;
  G.gsT -= dt;
  if (G.auraT <= 0 && (!G.gs || G.gs.t > GS_WIND + G.gs.sw + GS_HOLD)) { auraStart(); return; }
  if (G.gsT <= 0) { G.gsT = greatBase().cd; greatSwing(); }
}
// Pose: {a, ph (0 Ruhe, 1 Ausholen, 2 Hieb, 3 Halten, 4 Zurück, 5 Aura hoch, 6 Aura Schlag), f}
function greatPose() {
  var o = greatPose.o || (greatPose.o = { a: 0, ph: 0, f: 0, dir: 1 }), g = G.gs, A = G.aura;
  if (A) {
    if (!A.slam) { var k = easeOut(min(1, A.t / .3)); o.a = lerp(greatRest(), -PI / 2, k) + sin(realT * 60) * .02 * k; o.ph = 5; o.f = A.t / AURA_UP; o.dir = 1; return o; }
    var s2 = min(1, (A.t - A.ts) / .06), dn = P.fl ? PI - .25 : .25; o.a = lerp(-PI / 2, dn + (P.fl ? -TAU : 0), s2); o.ph = 6; o.f = s2; o.dir = P.fl ? -1 : 1; return o;
  }
  if (!g) { o.a = greatRest(); o.ph = 0; o.f = 0; o.dir = 1; return o; }
  var t = g.t, f; o.dir = g.dir;
  if (t < GS_WIND) { f = easeOut(t / GS_WIND); o.a = g.sa + wrapA(g.a0 - g.sa) * f; o.ph = 1; o.f = f; return o; }
  t -= GS_WIND;
  if (t < g.sw) { f = t / g.sw; f = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f); o.a = g.a0 + (g.a1 - g.a0) * f; o.ph = 2; o.f = f; return o; }
  t -= g.sw;
  if (t < GS_HOLD) { o.a = g.a1; o.ph = 3; o.f = t / GS_HOLD; return o; }
  t -= GS_HOLD;
  f = clamp(t / GS_BACK, 0, 1); f = f * f * (3 - 2 * f);
  o.a = g.a1 + wrapA(greatRest() - g.a1) * f; o.ph = 4; o.f = f; return o;
}
var GINFO = { px: 7, py: 7, guard: 13, len: 57 };
function greatInfo() { var b = W.SPR && W.SPR.great; return b && b.px != null ? b : GINFO; }
function greatPivot(o, out) {
  var lf = pLift();
  if (o.ph === 0) { out[0] = P.x + (P.fl ? 3 : -3); out[1] = P.y + 1 - lf; return out; }
  if (o.ph === 5) { out[0] = P.x + (P.fl ? -1 : 1); out[1] = P.y - 3 - lf; return out; }
  out[0] = P.x + (P.fl ? -1 : 1) + cos(o.a) * 4; out[1] = P.y + 2 + sin(o.a) * 3 - lf; return out;
}
var GTINT = {};
function greatTint(ck) {
  if (GTINT[ck]) return GTINT[ck];
  var src = sget('great', 0, false, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = cstr(ck, 1); x.fillRect(0, 0, c.width, c.height);
  return (GTINT[ck] = c);
}
function drawGreat(behind) { // behind=true: Ruhe-Pose hinter Apu (normaler Pass), sonst gezogene Klinge über den Effekten
  var o, B = greatInfo();
  if (ult && ult.idx > 0 && !ult.boom && !ult.back) { if (behind) return; o = { a: P.aim, ph: 2, f: 1, dir: 1 }; }
  else { o = greatPose(); if ((o.ph === 0) !== !!behind) return; }
  greatPivot(o, kpv);
  blit(sget('great', 0, false, false), kpv[0], kpv[1], o.a, o.ph === 0 ? P.fl : o.dir < 0, B);
}
function drawGreatFx() { // Lichtpass: Bewegungsschleier, Runenglühen, Aura-Farm-Licht
  var o = greatPose(), B = greatInfo(), L = B.len - B.px, t = realT, i;
  if (ult && ult.idx > 0 && !ult.boom && !ult.back) { greatPivot({ a: P.aim, ph: 2 }, kpv); glowAt('rd', kpv[0] + cos(P.aim) * 30, kpv[1] + sin(P.aim) * 30, 30, .6); return; }
  greatPivot(o, kpv);
  // Runen glühen entlang der Klinge
  var pul = .22 + .12 * sin(t * 6);
  for (i = 1; i <= 4; i++) glowAt('rd', kpv[0] + cos(o.a) * L * i / 4.6, kpv[1] + sin(o.a) * L * i / 4.6, 7, pul);
  var g = G.gs;
  if (g && (o.ph === 2 || o.ph === 3)) {
    var cur = o.a, a0 = g.a0, fade = o.ph === 3 ? 1 - o.f : 1, ccw = g.dir < 0, back = (cur - a0);
    var trail = abs(back) > 2.2 ? cur - (back > 0 ? 2.2 : -2.2) : a0;
    // Bewegungsschleier (Keil zwischen Klingenspur und aktueller Lage)
    ctx.globalAlpha = .38 * fade; ctx.fillStyle = cstr('rd', 1);
    ctx.beginPath(); ctx.arc(kpv[0], kpv[1], L + 4, trail, cur, ccw); ctx.arc(kpv[0], kpv[1], 12, cur, trail, !ccw); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .55 * fade; ctx.fillStyle = cstr('or', 1);
    var mid = cur - (cur - trail) * .3;
    ctx.beginPath(); ctx.arc(kpv[0], kpv[1], L + 2, mid, cur, ccw); ctx.arc(kpv[0], kpv[1], L * .55, cur, mid, !ccw); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = fade; ctx.strokeStyle = '#ffe0e6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(kpv[0], kpv[1], L + 3, mid, cur, ccw); ctx.stroke();
    var img = greatTint('rd');
    for (i = 4; i >= 1; i--) { // Nachbilder
      var ga = cur - (cur - trail) * i / 5;
      ctx.globalAlpha = (.42 - i * .08) * fade; blit(img, kpv[0], kpv[1], ga, g.dir < 0, B);
    }
    glowAt('rd', kpv[0] + cos(cur) * L * .7, kpv[1] + sin(cur) * L * .7, 30, .6 * fade);
    glowAt('wh', kpv[0] + cos(cur) * L, kpv[1] + sin(cur) * L, 9, .9 * fade);
  }
  var A = G.aura;
  if (A) {
    var cy0 = camY;
    if (!A.slam) { // Lichtsäule (rot/gold) + Glühen der erhobenen Klinge
      var k = min(1, A.t / AURA_UP), w = lerp(3, 20, easeOut(k)) * (.9 + .1 * sin(t * 40));
      var ctop = P.y - 13 - pLift() - cy0; // Lichtsäule endet über Apus Kopf (er bleibt sichtbar)
      ctx.globalAlpha = .35 * k; ctx.fillStyle = cstr('rd', 1); ctx.fillRect(P.x - w * 1.6, cy0 - 10, w * 3.2, ctop + 10);
      ctx.globalAlpha = .5 * k; ctx.fillStyle = cstr('au', 1); ctx.fillRect(P.x - w * .6, cy0 - 10, w * 1.2, ctop + 10);
      ctx.globalAlpha = .9 * k; ctx.fillStyle = '#fff6d0'; ctx.fillRect(P.x - 1, cy0 - 10, 2, ctop + 10);
      glowAt('ye', P.x, P.y - 40, 60 * k, .7 * k); glowAt('rd', kpv[0], kpv[1] - L * .8, 26, .8 * k);
    } else {
      var p = (A.t - A.ts) / .6;
      if (p < 1) { // Schockwelle
        var r = A.R * easeOut(p), th = 26 * (1 - p) + 2;
        ctx.globalAlpha = .55 * (1 - p); ctx.strokeStyle = cstr('ye', 1); ctx.lineWidth = th; ctx.beginPath(); ctx.arc(A.x, A.y, r, 0, TAU); ctx.stroke();
        ctx.globalAlpha = .7 * (1 - p); ctx.strokeStyle = cstr('rd', 1); ctx.lineWidth = th * .45; ctx.beginPath(); ctx.arc(A.x, A.y, r * .93, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(A.x, A.y, r, 0, TAU); ctx.stroke();
        var hp = max(0, 1 - p * 2.5); // Säule bricht zusammen
        if (hp > 0) { ctx.globalAlpha = .7 * hp; ctx.fillStyle = cstr('ye', 1); ctx.fillRect(A.x - 26 * hp, cy0 - 10, 52 * hp, A.y - cy0 + 10); }
      }
      var rf = max(0, 1 - (A.t - A.ts) / 1);
    }
  }
  ctx.globalAlpha = 1;
}
function crossPath(r) { // lateinisches Kreuz am Boden: Querbalken durch Apus Füße, langer Balken zum Betrachter
  var w = r * .13, top = -r * .62, bot = r * 1.15, arm = r * .62;
  ctx.beginPath();
  ctx.moveTo(-w, top); ctx.lineTo(w, top); ctx.lineTo(w, -w); ctx.lineTo(arm, -w); ctx.lineTo(arm, w); ctx.lineTo(w, w);
  ctx.lineTo(w, bot); ctx.lineTo(-w, bot); ctx.lineTo(-w, w); ctx.lineTo(-arm, w); ctx.lineTo(-arm, -w); ctx.lineTo(-w, -w); ctx.closePath();
}
function drawHolyCross(x, y, r, a, light) { // Playtest 4: leuchtendes Kreuz (gold/rot) statt Runenkreis unter Apu
  if (r < 2 || a <= 0) return;
  var t = realT, i, sy = .5;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
  if (!light) { // Boden: verbrannter dunkler Abdruck für Kontrast
    ctx.globalAlpha = .6 * a; ctx.fillStyle = '#1a0004'; ctx.save(); ctx.scale(1.12, 1.08); crossPath(r); ctx.fill(); ctx.restore();
    ctx.globalAlpha = .5 * a; ctx.strokeStyle = '#2a0008'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, TAU); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1; return;
  }
  // Strahlenkranz (rotierend, abwechselnd gold/rot)
  for (i = 0; i < 16; i += QG < .6 ? 2 : 1) { // Runde 10: Sparmodus nur die goldenen Strahlen
    var ra = t * .35 + i / 16 * TAU, rl = r * (i & 1 ? 1.25 : 1.55) * (.92 + .08 * sin(t * 9 + i)), rw = i & 1 ? .05 : .085;
    ctx.globalAlpha = (i & 1 ? .22 : .3) * a; ctx.fillStyle = i & 1 ? cstr('rd', 1) : cstr('au', 1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cos(ra - rw) * rl, sin(ra - rw) * rl); ctx.lineTo(cos(ra + rw) * rl, sin(ra + rw) * rl); ctx.closePath(); ctx.fill();
  }
  // Heiligenschein-Ring
  ctx.globalAlpha = .55 * a; ctx.strokeStyle = cstr('au', 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, TAU); ctx.stroke();
  ctx.globalAlpha = .35 * a; ctx.strokeStyle = cstr('rd', 1); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, TAU); ctx.stroke();
  // Kreuz: roter Glutsaum → goldene Fläche → weißer Kern
  var pul = .85 + .15 * sin(t * 12);
  ctx.globalAlpha = .45 * a * pul; ctx.strokeStyle = cstr('rd', 1); ctx.lineWidth = 9; ctx.lineJoin = 'round'; crossPath(r); ctx.stroke();
  ctx.globalAlpha = .42 * a; ctx.fillStyle = cstr('au', 1); crossPath(r); ctx.fill();
  ctx.globalAlpha = .9 * a * pul; ctx.strokeStyle = '#fff4c8'; ctx.lineWidth = 1.5; crossPath(r); ctx.stroke();
  ctx.globalAlpha = .55 * a; ctx.fillStyle = '#fffbe8';
  var cw = r * .04; ctx.fillRect(-cw, -r * .58, cw * 2, r * 1.68); ctx.fillRect(-r * .58, -cw, r * 1.16, cw * 2);
  ctx.lineJoin = 'miter'; ctx.restore();
  ctx.globalAlpha = .7 * a; ctx.drawImage(glowSpr('au'), x - r * .7, y - r * .35, r * 1.4, r * .7);
  ctx.globalAlpha = .45 * a; ctx.drawImage(glowSpr('rd'), x - r * 1.2, y - r * .6, r * 2.4, r * 1.2);
  ctx.globalAlpha = 1;
}
function drawGroundSigil(A, fn, r0, grow, up) { // Bodenzeichen unter den Figuren: dunkler Abdruck + additives Leuchten (Apu und Gegner bleiben darüber sichtbar)
  ctx.imageSmoothingEnabled = true;
  if (!A.slam) {
    var r = r0 * easeOut(min(1, A.t / .45));
    fn(P.x, P.y + 3, r, min(1, A.t * 3), false);
    ctx.globalCompositeOperation = 'lighter'; fn(P.x, P.y + 3, r, min(1, A.t / up), true);
  } else {
    var lq = QG < .75, rf = max(0, 1 - (A.t - A.ts) * (lq ? 1.8 : 1)); // Runde 10: Sparmodus – Zeichen wächst weniger und verblasst schneller (große Fläche)
    if (rf > 0) { ctx.globalCompositeOperation = 'lighter'; fn(A.x, A.y + 3, r0 + (A.t - A.ts) * grow * (lq ? .45 : 1), rf, true); }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}
function drawAuraDark(ground) { // normaler Pass: Kreuz am Boden / Ring aus Rabenfedern (über den Figuren)
  var A = G && G.aura; if (!A || !P) return;
  if (ground) { drawGroundSigil(A, drawHolyCross, 54, 130, AURA_UP); return; }
  if (A.slam) return;
  var k = min(1, A.t / .35), n = 14, t = realT;
  ctx.lineCap = 'round';
  for (var i = 0; i < n; i++) {
    var a = t * 2.4 + i / n * TAU, rr2 = 34 + 6 * sin(t * 3 + i), fx = P.x + cos(a) * rr2, fy = P.y - 6 + sin(a) * rr2 * .55 - A.t * 10;
    var fr = a + PI / 2 + sin(t * 5 + i) * .4, cr = cos(fr) * 5, sr = sin(fr) * 5;
    ctx.globalAlpha = k; ctx.strokeStyle = '#0a0208'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx - cr, fy - sr); ctx.lineTo(fx + cr, fy + sr); ctx.stroke();
    ctx.strokeStyle = i & 1 ? '#ff2650' : '#ffc21a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + cr, fy + sr); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}

/* ======================= Weitere Waffen ======================= */
function droneGeom() {
  if (G.wep.axt) return { cnt: 4, orb: 58 * ST.area, hr: 14 * ST.area, axe: true };
  var lv = wl('drone'); if (!lv) return null;
  return { cnt: [2, 3, 3, 4, 5][lv - 1], orb: (lv >= 5 ? 48 : 38) * ST.area, hr: (lv >= 4 ? 7.5 : 6) * ST.area, axe: false };
}
function empTier() { return G.wep.fluch ? 2 : 0; } // Dean's Darmbakterien hat ein eigenes System (Zauberbuch)
function empLv() { return wl('emp') || (empTier() ? 5 : 0); }
function empRad() {
  var lv = empLv(), et = empTier(); if (!lv) return 0;
  return 42 * [1, 1.2, 1.26, 1.45, 1.52][lv - 1] * ST.area * (et === 3 ? 1.75 : et === 2 ? 1.4 : 1);
}
function shoot(k, a, sp, dmg, pc, o) {
  if (proj.length >= PROJCAP) return null;
  var p = { k: k, x: P.x + cos(a) * 6, y: P.y + sin(a) * 6 - 2, vx: cos(a) * sp, vy: sin(a) * sp, a: a, sp: sp, l: o.l || 1, m: o.l || 1,
    r: o.r || 4, dmg: dmg, pc: pc, hit: {}, src: o.src, c: o.c || 'wh', cb: o.cb || 0, cmb: o.cmb || 0, bn: o.bn || 0, tg: o.tg || null,
    kb: o.kb || 110, heavy: o.heavy !== false, gold: !!o.gold };
  proj.push(p); return p;
}
function addCloud(x, y, r) {
  if (clouds.length >= CLOUDCAP) return;
  clouds.push({ x: x, y: y, r: r * .35, R: r, t: 0, d: 3.2, tk: 0, ph: rnd() * 6 });
}
function thrust(a, len, w, dmg, cb, gold) {
  SRC = gold ? 'stecher' : 'rapier';
  var x1 = P.x + cos(a) * 4, y1 = P.y + sin(a) * 4, x2 = P.x + cos(a) * len, y2 = P.y + sin(a) * len;
  query((x1 + x2) / 2, (y1 + y2) / 2, len / 2 + w, function (e) {
    if (segDist2(e.x, e.y, x1, y1, x2, y2) >= (w + e.r) * (w + e.r)) return;
    roll(dmg, cb, gold ? .5 : 0); var dd = rD; if (gold && e.boss) dd = round(dd * 1.5);
    hitEnemy(e, dd, rC, a, gold ? 210 : 120, true);
  });
  if (thrusts.length < 24) thrusts.push({ x1: x1, y1: y1, x2: x2, y2: y2, t: 0, d: gold ? .2 : .13, w: w, c: gold ? 'px' : 'pk' });
  if (gold) burst(x2, y2, 6, 'px', 120, .3);
}
function updateWeapons(dt) {
  var lv, i, n;
  if (G.wep.darm) { updateBook(dt); return; }   // rote Waffen ersetzen alle anderen
  if (G.wep.hass) { updateDaggers(dt); return; }
  // Drohnen-Klingen / Ludwig's Langaxt
  var dg = droneGeom();
  if (dg) {
    lv = wl('drone');
    SRC = dg.axe ? 'axt' : 'drone';
    var dmgD = dg.axe ? 105 : 10 * [1, 1.3, 1.7, 2.1, 2.3][lv - 1], kbD = dg.axe ? 170 : 90;
    G.droneA += dt * (dg.axe ? 4 : lv >= 3 ? 4.7 : 3.7);
    for (i = 0; i < dg.cnt; i++) {
      var a = G.droneA + i / dg.cnt * TAU, x = P.x + cos(a) * dg.orb, y = P.y + sin(a) * dg.orb;
      query(x, y, dg.hr, function (e, dx, dy) {
        if (e.cdD > G.t) return; e.cdD = G.t + (dg.axe ? .35 : .3);
        roll(dmgD); hitEnemy(e, rD, rC, atan2(dy, dx), kbD, dg.axe);
        if (dg.axe && rnd() < .5) burst(e.x, e.y, 3, 'lx', 120, .25);
      });
      if (dg.axe && rnd() < .3) part(x, y, 0, 0, .25, 'li', 2, 0);
    }
  }
  // EMP-Feld / Felix's Fluch / Dean's Darmbakterien
  var et = empTier(); lv = empLv();
  if (lv) {
    SRC = et === 3 ? 'darm' : et === 2 ? 'fluch' : 'emp';
    var rad = empRad(), dmgE = 6 * [1, 1.4, 1.4, 1.9, 3.8][lv - 1] * (et === 3 ? 4.4 : et === 2 ? 2.6 : 1);
    G.empT -= dt; G.empPulse = max(0, G.empPulse - dt * 3);
    if (G.empT <= 0) {
      G.empT = (lv >= 3 ? .42 : .6) * ST.cd * (et ? .8 : 1); G.empPulse = 1;
      query(P.x, P.y, rad, function (e, dx, dy) {
        e.slow = et ? 1 : .7; if (et) e.curse = G.t + 2.5; if (et === 3) e.inf = G.t + 3;
        roll(dmgE); hitEnemy(e, rD, rC, atan2(dy, dx), 30, false);
      });
      if (et === 2 && rnd() < .5) burst(P.x + rr(-rad, rad) * .6, P.y + rr(-rad, rad) * .6, 3, 'ebx', 60, .5);
      else if (!et && rnd() < .35) burst(P.x + rr(-rad, rad) * .6, P.y + rr(-rad, rad) * .6, 2, 'eb', 50, .3);
    }
  }
  // Plasma-Granate
  lv = wl('nade');
  if (lv) {
    G.nadeT -= dt;
    if (G.nadeT <= 0) {
      G.nadeT = 2.2 * (lv >= 4 ? .85 : 1) * ST.cd;
      var nn = [1, 1, 2, 2, 3][lv - 1], nr = 34 * [1, 1.2, 1.2, 1.2, 1.5][lv - 1] * ST.area, nd = 32 * [1, 1.4, 1.5, 2, 2.2][lv - 1];
      for (i = 0; i < nn; i++) {
        var tg = randomEnemyNear(170), tx, ty;
        if (tg) { tx = tg.x; ty = tg.y; } else { var ra = P.aim + rr(-.6, .6), rd2 = rr(50, 110); tx = P.x + cos(ra) * rd2; ty = P.y + sin(ra) * rd2; }
        if (proj.length < PROJCAP) proj.push({ k: 'nade', x0: P.x, y0: P.y, x: P.x, y: P.y, tx: tx + rr(-8, 8), ty: ty + rr(-8, 8), t: 0, d: .35 + i * .07, r: nr, dmg: nd, src: 'nade' });
      }
    }
  }
  // Kettenblitz / Dennis's Donnerfaust
  var dn = !!G.wep.donner; lv = wl('chain') || (dn ? 5 : 0);
  if (lv) {
    G.chainT -= dt;
    if (G.chainT <= 0) {
      SRC = dn ? 'donner' : 'chain';
      G.chainT = 1.5 * (lv >= 4 ? .8 : 1) * ST.cd * (dn ? .8 : 1);
      var jumps = dn ? 12 : [3, 4, 6, 6, 8][lv - 1], cd = 20 * [1, 1.3, 1.4, 1.8, 2][lv - 1] * (dn ? 2 : 1);
      for (var b = 0; b < (dn ? 3 : lv >= 5 ? 2 : 1); b++) chainBolt(jumps, cd, dn);
      if (dn) { sfx1S('boom', false); addTrauma(.12); }
    }
  }
  // Orbital-Laser / Lennart's Lanze (Henk's Hass separat)
  var lt = G.wep.lanze ? 2 : 0; lv = wl('laser') || (lt ? 5 : 0);
  if (lv && lt < 3) {
    G.laserT -= dt;
    if (G.laserT <= 0) {
      G.laserT = 3.8 * (lv >= 4 ? .85 : 1) * ST.cd * (lt ? .7 : 1);
      var ln = lt ? 7 : [1, 2, 2, 3, 5][lv - 1], lr = (lt ? 30 : lv >= 5 ? 28 : lv >= 3 ? 24 : 18) * ST.area, ld = 70 * [1, 1.1, 1.45, 1.45, 1.95][lv - 1] * (lt ? 1.6 : 1);
      for (i = 0; i < ln; i++) {
        var t2 = randomEnemyNear(min(PVW, PVH) * .6), sx, sy;
        if (t2) { sx = t2.x; sy = t2.y; } else { sx = P.x + rr(-80, 80); sy = P.y + rr(-60, 60); }
        strikes.push({ x: sx, y: sy, t: -i * (lt ? .08 : .12), tele: lt ? .3 : .42, r: lr, dmg: ld, fired: false, c: lt ? 'tx' : 'te', echo: !!lt, src: lt ? 'lanze' : 'laser' });
      }
    }
  }
  // Heiko's Halbdolch / Dominik's Dolch
  var dd = !!G.wep.dolch; lv = wl('dagger') || (dd ? 5 : 0);
  if (lv) {
    G.dagT -= dt;
    if (G.dagT <= 0) {
      var dgn, dgd, dgp;
      if (dd) { dgn = 7; dgd = 36; dgp = 5; G.dagT = .62 * ST.cd; }
      else { dgn = [1, 2, 2, 3, 4][lv - 1]; dgd = 12 * [1, 1.2, 1.2, 1.5, 1.5][lv - 1]; dgp = [1, 1, 2, 2, 3][lv - 1]; G.dagT = (lv >= 5 ? .72 : .9) * ST.cd; }
      var spr = dd ? 1.1 : .34;
      for (i = 0; i < dgn; i++) shoot('dag', P.aim + (dgn > 1 ? (i / (dgn - 1) - .5) * spr : 0) + rr(-.04, .04), dd ? 408 : 360, dgd, dgp,
        { src: dd ? 'dolch' : 'dagger', c: dd ? 'sx' : 'sv', cb: dd ? .2 : 0, l: .9, r: 4, heavy: dd, gold: dd });
      sfxBg(.55, 'light');
    }
  }
  // Paul's Pippipfeil
  lv = wl('arrow');
  if (lv) {
    G.arT -= dt;
    if (G.arT <= 0) {
      G.arT = 1.05 * ST.cd;
      n = [1, 2, 2, 3, 5][lv - 1];
      for (i = 0; i < n; i++) {
        var at = randomEnemyNear(220), aa = at ? atan2(at.y - P.y, at.x - P.x) : P.aim + rr(-.5, .5);
        shoot('arrow', aa + rr(-.1, .1), lv >= 3 ? 468 : 384, 14 * [1, 1, 1.3, 1.3, 1.62][lv - 1], lv >= 4 ? 2 : 1, { src: 'arrow', c: 'gr', l: 1.2, r: 4, tg: at, heavy: false });
      }
    }
  }
  // Nico's Nagelkeule / Tom's Terrorkeule
  var tc = !!G.wep.terror; lv = wl('club') || (tc ? 5 : 0);
  if (lv) {
    G.clubT -= dt;
    if (G.clubT <= 0) {
      if (tc) {
        G.clubT = 1.7 * ST.cd;
        for (i = 0; i < 3; i++) shocks.push({ x: P.x, y: P.y, r: (52 + i * 30) * ST.area, dmg: 80, t: -i * .16, c: 'ax', stun: 1.2, src: 'terror', big: i === 2 });
      } else {
        G.clubT = 2.0 * (lv >= 3 ? .85 : 1) * ST.cd;
        var cr = 38 * [1, 1.2, 1.2, 1.38, 1.38][lv - 1] * ST.area, cdm = 30 * [1, 1.4, 1.5, 2, 2][lv - 1];
        shocks.push({ x: P.x, y: P.y, r: cr, dmg: cdm, t: 0, c: 'am', stun: 0, src: 'club' });
        if (lv >= 5) shocks.push({ x: P.x, y: P.y, r: cr * 1.4, dmg: cdm * .6, t: -.25, c: 'am', stun: 0, src: 'club' });
      }
    }
  }
  // Sören's Streitschleuder
  lv = wl('sling');
  if (lv) {
    G.slT -= dt;
    if (G.slT <= 0) {
      G.slT = 1.3 * ST.cd;
      n = lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      for (i = 0; i < n; i++) {
        var st = randomEnemyNear(200), sa = st ? atan2(st.y - P.y, st.x - P.x) : P.aim + rr(-.3, .3);
        shoot('stone', sa, 348, 18 * [1, 1.2, 1.2, 1.5, 1.5][lv - 1], 0, { src: 'sling', c: 'ye', bn: [2, 3, 3, 5, 7][lv - 1], l: 1.1, r: 4, kb: 150 });
      }
    }
  }
  // Justyn's Jagdmesser
  lv = wl('knife');
  if (lv) {
    G.knT -= dt;
    if (G.knT <= 0) {
      G.knT = 1.6 * (lv >= 4 ? .85 : 1) * ST.cd;
      n = [1, 1, 2, 2, 3][lv - 1];
      for (i = 0; i < n; i++) shoot('knife', P.aim + (i - (n - 1) / 2) * .55, lv >= 4 ? 360 : 312, 16 * [1, 1.25, 1.25, 1.56, 2.03][lv - 1], 99,
        { src: 'knife', c: 'ic', l: 1.7, r: (lv >= 2 ? 8 : 6) * ST.area, kb: 90, heavy: false });
    }
  }
  // Daniel's Degen / Philipp's Panzerstecher
  var ps = !!G.wep.stecher; lv = wl('rapier') || (ps ? 5 : 0);
  if (lv) {
    G.rapT -= dt;
    if (G.rapT <= 0) {
      if (ps) { G.rapT = .6 * ST.cd; for (i = -1; i <= 1; i++) thrust(P.aim + i * .22, 150 * ST.area, 9, 80, .2, true); sfxBg(.55, 'shing'); }
      else {
        G.rapT = (lv >= 4 ? .66 : .8) * ST.cd;
        var rl = (lv >= 2 ? 64 : 56) * ST.area, rdm = 22 * [1, 1.25, 1.25, 1.56, 1.56][lv - 1], rcb = lv >= 3 ? .15 : 0;
        if (lv >= 5) { thrust(P.aim - .14, rl, 5, rdm, rcb, false); thrust(P.aim + .14, rl, 5, rdm, rcb, false); }
        else thrust(P.aim, rl, 5, rdm, rcb, false);
        sfxBg(.55, 'slash');
      }
    }
  }
}
/* ======================= Playtest 4: rote Waffen – Schweben, Dean's Zauberbuch, Henk's Zwillingsdolche ======================= */
function pLift() { // Apu schwebt während der großen AoE (Aura-Farm, Seuchen-Nova, Dolchwald) ein paar Pixel über dem Boden und wippt
  if (!G || !P) return 0;
  if (ult && ult.urek) return urekLift();
  if (ult && ult.kyra) return kyraLift();
  if (P.skLift > 0) return P.skLift; // Runde 14: Donnersprung (Kyra Q)
  var A = G.aura || G.nova || G.storm; if (!A) return 0;
  var up = easeOut(min(1, A.t / .3)), dn = A.slam ? max(0, 1 - (A.t - A.ts) / .5) : 1;
  return (5 + 1.6 * sin(realT * 7)) * up * dn;
}
/* ---- Dean's Darmbakterien: verfluchtes Zauberbuch ---- */
var BK_CD = .5 / 1.15, NOVA_CD = 8 / 1.15, NOVA_UP = .95, NOVA_END = 1.7;
function bookBase() { var hm = hpMul(G.t); return { dmg: 106 * hm * redK(), cd: BK_CD * ST.cd, cb: .08, cmb: .5 }; }
var bkp = [0, 0];
function bookPos(out) { // schwebt neben Apu auf Schulterhöhe; während der Nova weit geöffnet über seinem Kopf
  var N = G.nova, side = P.fl ? 1 : -1;
  var bx = P.x + side * 12, by = P.y - 9 + sin(realT * 2.6) * 2 - pLift();
  if (N) { var k = N.slam ? max(0, 1 - (N.t - N.ts) / .6) : easeOut(min(1, N.t / .3)); bx = lerp(bx, P.x, k); by = lerp(by, P.y - 30 - pLift(), k); }
  out[0] = bx; out[1] = by; return out;
}
function infect(e, s) { e.inf = G.t + (s || 3); }
function orbBurst(x, y, r, dmg, K) { // kleine Seuchen-Explosion (Giftkugel / Kettenglied)
  query(x, y, r, function (e, dx, dy) { roll(dmg, K.cb, K.cmb); infect(e); hitEnemy(e, rD, rC, atan2(dy, dx), 150, true); });
  ring(x, y, r, 'tg', .3); ring(x, y, r * .6, 'rd', .22); if (glowOk()) part(x, y, 0, 0, .22, 'tg', r * 2, 3);
  for (var i = 0; i < 7; i++) { var a = rnd() * TAU, v = rr(40, 140); part(x, y, cos(a) * v, sin(a) * v, rr(.2, .4), rnd() < .5 ? 'tg' : 'rd', 1, rnd() < .4 ? 1 : 0, 4); }
}
function plagueChain(K) { // Kettenplage: springt von Gegner zu Gegner und platzt an jedem
  var hit = {}, x = bkp[0], y = bkp[1], pts = [x, y], cur = nearest(P.x, P.y, 230, null);
  if (!cur) return;
  for (var j = 0; j < 7 && cur; j++) {
    hit[cur.id] = 1; pts.push(cur.x, cur.y);
    roll(K.dmg * .9, K.cb, K.cmb); infect(cur); hitEnemy(cur, rD, rC, atan2(cur.y - y, cur.x - x), 120, true);
    orbBurst(cur.x, cur.y, 26 * ST.area, K.dmg * .45, K);
    x = cur.x; y = cur.y; cur = nearest(x, y, 105, hit);
  }
  var zz = [];
  for (var i = 0; i + 3 < pts.length; i += 2) for (var s = 0; s <= 4; s++) { var t = s / 4, jt = s && s < 4; zz.push(lerp(pts[i], pts[i + 2], t) + (jt ? rr(-5, 5) : 0), lerp(pts[i + 1], pts[i + 3], t) + (jt ? rr(-5, 5) : 0)); }
  if (bolts.length < 30) bolts.push({ p: zz, h: pts, l: .34, m: .34, c: 'tg', w: 6, r2: true });
}
function updateClouds(dt, K) {
  for (var i = clouds.length - 1; i >= 0; i--) {
    var c = clouds[i]; c.t += dt;
    c.r = lerp(c.r, c.R, min(1, dt * 3));
    c.tk -= dt;
    if (c.tk <= 0) {
      c.tk = .3;
      query(c.x, c.y, c.r, function (e, dx, dy) { infect(e); e.slow = .6; e.curse = G.t + 1.5; roll(K.dmg * .24); hitEnemy(e, rD, rC, atan2(dy, dx), 20, false); });
    }
    if (rnd() < .35 * QP) part(c.x + rr(-c.r, c.r) * .7, c.y + rr(-c.r, c.r) * .6, rr(-6, 6), rr(-26, -8), rr(.4, .8), rnd() < .5 ? 'tg' : 'rd', rnd() < .3 ? 2 : 1, 0, 1);
    if (c.t >= c.d) { clouds[i] = clouds[clouds.length - 1]; clouds.pop(); }
  }
}
function updateBook(dt) {
  SRC = 'darm';
  var K = bookBase();
  G.infT -= dt;
  if (G.infT <= 0) { // Infektion: Schaden über Zeit
    G.infT = .3;
    for (var i = 0; i < en.length; i++) {
      var e = en[i]; if (e.dead || !(e.inf > G.t)) continue;
      roll(K.dmg * .11); hitEnemy(e, rD, rC, 0, 0, false);
      if (rnd() < .2) part(e.x + rr(-3, 3), e.y - 4, rr(-8, 8), rr(-30, -12), .5, rnd() < .7 ? 'tg' : 'rd', 1, 0, 1);
    }
  }
  updateClouds(dt, K);
  if (G.bk) { G.bk.t += dt; if (G.bk.t > .35) G.bk = null; }
  var N = G.nova;
  if (N) {
    N.t += dt;
    if (!N.slam) {
      if (!N.snd && N.t >= NOVA_UP - .45) { N.snd = true; if (hasSfx('bookNova')) sfx('bookNova'); else sfx('toxic'); }
      if (rnd() < .85) { var fa = rnd() * TAU, r0 = rr(55, 95); part(P.x + cos(fa) * r0, P.y + sin(fa) * r0 * .55, -cos(fa) * 110, -sin(fa) * 60 - 25, .45, rnd() < .55 ? 'tg' : 'rd', 1, 1, 1); }
      if (N.t >= NOVA_UP) novaSlam(K);
    } else if (N.t >= NOVA_END) { G.nova = null; G.novaT = NOVA_CD * ST.cd * 1.2; G.bkT = .25; }
    return;
  }
  G.novaT -= dt; G.bkT -= dt;
  if (G.novaT <= 0) { G.nova = { t: 0, slam: false, snd: false }; G.bk = null; sfx('bookCast'); return; }
  if (G.bkT <= 0) { G.bkT = K.cd; bookCast(K); }
}
function bookCast(K) {
  var m = G.bkN++ % 3, i; bookPos(bkp);
  G.bk = { t: 0, m: m };
  if (m === 0) { // zielsuchende Giftkugeln
    for (i = 0; i < 3; i++) {
      var tg = randomEnemyNear(240), a = (tg ? atan2(tg.y - bkp[1], tg.x - bkp[0]) : P.aim) + (i - 1) * .7;
      if (proj.length < PROJCAP) proj.push({ k: 'orb', x: bkp[0], y: bkp[1], vx: cos(a) * 170, vy: sin(a) * 170, a: a, sp: 250, l: 2.2, m: 2.2, r: 6, tg: tg, dmg: K.dmg * 1.15, src: 'darm', K: K, hit: {} });
    }
  } else if (m === 1) { // Seuchenwolke auf einem Gegner-Haufen
    var tc = randomEnemyNear(220);
    if (tc) addCloud(tc.x, tc.y, 60 * ST.area); else addCloud(P.x + cos(P.aim) * 60, P.y + sin(P.aim) * 60, 60 * ST.area);
  } else plagueChain(K);
  sfx(hasSfx('bookCast') ? 'bookCast' : 'toxic');
  for (i = 0; i < 6; i++) part(bkp[0], bkp[1], rr(-50, 50), rr(-60, 10), .4, rnd() < .5 ? 'tg' : 'rd', 1, 1, 4);
}
function novaSlam(K) {
  var N = G.nova, R = max(PVW, PVH) * .5 * (.85 + .15 * ST.area);
  N.slam = true; N.ts = N.t; N.R = R; N.x = P.x; N.y = P.y; SRC = 'darm';
  query(P.x, P.y, R, function (e, dx, dy) {
    var dm = K.dmg * 5.2 * (e.boss ? .5 : e.elite ? 2 : 1);
    roll(dm, K.cb, K.cmb); infect(e, 4); e.slow = 1.2; e.curse = G.t + 3; hitEnemy(e, rD, rC, atan2(dy, dx), e.boss ? 120 : 430, true);
  });
  ebul.length = 0;
  for (var i = 0; i < 6; i++) { var a = i / 6 * TAU + rnd() * .5; addCloud(P.x + cos(a) * R * .42, P.y + sin(a) * R * .3, 44 * ST.area); }
  flashC = max(flashC, .35); flashCK = 'tg'; flashW = max(flashW, .1); punch(.8, 1.1, .7, 0); addTrauma(.75); hitstop = max(hitstop, .06);
  for (i = 0; i < 5; i++) ring(P.x, P.y, R * (.3 + i * .18), i % 2 ? 'rd' : 'tg', .5 + i * .12);
  shockRings(P.x, P.y, R * .7, 'tg', 'dr'); groundCrack(P.x, P.y, R * .5, 14, '#7dff3a');
  burst(P.x, P.y, 50, 'tg', 360, .9, 2); burst(P.x, P.y, 40, 'rd', 300, .8, 2);
  part(P.x, P.y, 0, 0, .45, 'tg', 150, 3);
}
/* ---- Henk's Hass: Zwillingsdolche + Hass-Schatten ----
   Klingen-Kombo in Zielrichtung (Kreuzschnitt, Rückhand, Doppelwirbel, Stichhagel, Kreuzriss). Dolchtreffer setzen Blutmale (max. 3).
   Schatten-Doppelgänger springen aus der Figur, jagen markierte Gegner und lassen deren Male platzen.
   Kills laden den Hass-Rausch: schneller, weiter, mehr Schatten; am Ende bricht ein Wald aus Dolchen aus dem Boden. */
var HD_STEP = .26, HD_FIN = .36, SH_CD = 3, SH_N = 3, SH_J = 4, SH_REACH = 150, RAGE_T = 4, RAGE_MAX = 6, WALD_UP = .32, WALD_END = 1.15;
function hassBase() { var hm = hpMul(G.t), r = G.rage > 0; return { dmg: 72 * hm * redK(), cd: ST.cd / (r ? 1.7 : 1), rng: 100 * ST.area * (r ? 1.2 : 1), cb: .15, cmb: .8 }; }
function hassReset() { G.hd = null; G.hdT = .3; G.hdN = 0; G.hq = []; G.shT = 1.2; G.shades = []; G.blades = []; G.storm = null; G.rage = 0; G.rageT = 0; G.hate = 0; G.hateQ = 0; }
function hassMark(e, n) { e.hm = min(3, (e.hmT > G.t ? e.hm : 0) + n); e.hmT = G.t + 4; }
function hassKill(e) { // Kills füttern den Hass; im Rausch verlängern sie ihn
  if (G.rage > 0) { G.rage = min(G.rage + .03, max(0, RAGE_MAX - G.rageT)); return; }
  G.hateQ = min(.2, G.hateQ + (e.boss ? .2 : e.elite || e.big ? .08 : .015));
}
function hassHit(e, dmg, K, a, kb, mark) { roll(dmg * (e.elite ? 1.5 : 1), K.cb, K.cmb); if (mark) hassMark(e, mark); hitEnemy(e, rD, rC, a, e.boss ? min(kb, 60) : kb, true); return rC; }
function hassCone(a, half, rng, dmg, K, kb, mark) {
  var hit = 0;
  query(P.x, P.y, rng, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (half < PI && d > 18 && abs(wrapA(ea - a)) > half + Math.asin(min(1, e.r / d))) return;
    hassHit(e, dmg, K, ea, kb, mark); hit++;
  });
  return hit;
}
function hassSlashFx(a, arc, r, dir, t, d) { slashes.push({ a: a, arc: arc, r: r, dir: dir, t: -t, d: d, w: false, c: 'hr', dk: true, hs: true }); }
function hassStep(K) { // ein Schlag der Kombo → Dauer bis zum nächsten
  var k = G.hdN++ % 5, a = P.aim, dir = k & 1 ? -1 : 1, i;
  G.hd = { k: k, a: a, dir: dir, st: realT, t: 0 };
  sfx(hasSfx('daggerSlash') ? 'daggerSlash' : 'slash');
  if (k < 2) { // Kreuzschnitt: beide Dolche kreuzen vor der Figur
    hassSlashFx(a, 2.5, K.rng, dir, 0, .09); hassSlashFx(a, 2.5, K.rng * .9, -dir, .05, .09);
    hassCone(a, 1.3, K.rng, K.dmg * 1.05, K, 150, 1);
  } else if (k === 2) { // Doppelwirbel: beide Klingen rundum
    hassSlashFx(a, TAU * .98, K.rng * .96, 1, 0, .17); hassSlashFx(a + PI, TAU * .98, K.rng * .72, 1, .02, .17);
    hassCone(a, PI, K.rng * .96, K.dmg * 1.05, K, 190, 1);
  } else if (k === 3) { // Stichhagel: sechs Stiche in schmalem Fächer, weit nach vorn
    for (i = 0; i < 6; i++) G.hq.push({ k: 'stab', t: i * .028, a: a + (i % 2 ? 1 : -1) * (.06 + i * .05), L: K.rng * (1.45 + .12 * (i % 3)) });
    hassCone(a, .5, K.rng * 1.6, K.dmg * 1.25, K, 90, 1);
  } else { // Kreuzriss: Sprung-X vor der Figur, reißt einen Moment später auf
    var cx = P.x + cos(a) * K.rng * .8, cy = P.y + sin(a) * K.rng * .8;
    G.hq.push({ k: 'riss', t: .1, x: cx, y: cy, a: a, R: K.rng * .92 }); hassSlashFx(a, 1.5, K.rng * .8, dir, 0, .08);
  }
  return (k === 4 ? HD_FIN : HD_STEP) * K.cd;
}
function hassRiss(q, K) {
  var i, R = q.R, n = 0;
  query(q.x, q.y, R, function (e, dx, dy) { hassHit(e, K.dmg * 2.3, K, atan2(dy, dx), 260, 2); n++; });
  sfx(hasSfx('hateCross') ? 'hateCross' : 'slashBig'); if (n) doHitstop(.03, .3);
  if (R3) {
    for (i = -1; i < 2; i += 2) { var b = q.a + i * .72, c = cos(b) * R * 1.12, s = sin(b) * R * 1.12; r3Rift(q.x - c, q.y - s, q.x + c, q.y + s, 9, 'hr', 'rd', .42, i > 0 ? .035 : 0); r3CrackLine(q.x - c * .8, q.y - s * .8 + 4, q.x + c * .8, q.y + s * .8 + 4, 2, '#ff2848', 1.3); }
    fx3('spike', q.x, q.y, q.a, 16, R * .6, .16, 'rd', .9, { must: 1 }); debris3Add(q.x, q.y, 7, 170, '#ff3050');
  } else { for (i = -1; i < 2; i += 2) thrusts.push({ x1: q.x - cos(q.a + i * .72) * R, y1: q.y - sin(q.a + i * .72) * R, x2: q.x + cos(q.a + i * .72) * R, y2: q.y + sin(q.a + i * .72) * R, t: 0, d: .25, w: 5, c: 'hr' }); ring(q.x, q.y, R, 'hr', .3); }
}
/* Hass-Schatten: ph 0 Heraustreten, 1 Sprung, 2 Schnitt halten, 3 Zerfallen */
function shadeCast(n, J) {
  var used = {}, i;
  for (i = 0; i < n && G.shades.length < 8; i++) {
    var a = P.aim + (i - (n - 1) / 2) * min(1.1, TAU / n);
    G.shades.push({ i: i, u: used, x: P.x, y: P.y, x0: P.x, y0: P.y, x1: P.x + cos(a) * 30, y1: P.y + sin(a) * 26, a: a, ph: 0, k: -i * .5, j: 0, J: J, d: .12, z: 0, sd: i & 1 ? 1 : -1 });
  }
  sfx(hasSfx('shadowCast') ? 'shadowCast' : 'dash');
  ring(P.x, P.y + 3, 26, 'hr', .28); if (R3) fx3('smoke', P.x, P.y, 0, 10, 34, .4, 'wh', .7, { n: 1, v: 1 });
}
function shadeTarget(s) { // markierte Gegner zuerst, dann nahe; möglichst jeder Schatten andere; nie weiter weg als der sichtbare Bereich
  var best = null, bs = 1e9, rx = PVW * .5, ry = PVH * .5;
  query(s.x, s.y, SH_REACH, function (e, dx, dy) {
    if (abs(e.x - P.x) > rx || abs(e.y - P.y) > ry) return;
    var d = sqrt(dx * dx + dy * dy), v = d - (e.hmT > G.t ? 45 * e.hm : 0) - (e.boss ? 60 : e.elite || e.big ? 40 : 0) + (s.u[e.id] ? 240 * s.u[e.id] : 0) + (d < 20 ? 40 : 0);
    if (v < bs) { bs = v; best = e; }
  });
  return best;
}
function shadeJump(s) {
  var e = s.j < s.J ? shadeTarget(s) : null; if (!e) { s.ph = 3; s.k = 0; s.d = .26; return; }
  s.u[e.id] = (s.u[e.id] || 0) + 1; var dx = e.x - s.x, dy = e.y - s.y, d = sqrt(dx * dx + dy * dy), a = d > 4 ? atan2(dy, dx) : s.a + 2.4, o = 20 + e.r;
  s.x0 = s.x; s.y0 = s.y; s.x1 = e.x + cos(a) * o; s.y1 = e.y + sin(a) * o; s.tx = e.x; s.ty = e.y; s.f = s.u[e.id] > 1 ? (e.boss || e.elite ? .5 : .22) : 1; s.a = a; s.sd = -s.sd; s.ph = 1; s.k = 0; s.d = .06 + (d + o) / 2600; s.j++;
}
function shadeCut(s, K) { // Schnitt entlang des Sprungs, am Ziel platzen die Blutmale
  var x0 = s.x0, y0 = s.y0, x1 = s.x1, y1 = s.y1, len = sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)), w = 13, m = 0;
  SRC = 'hass';
  query((x0 + x1) / 2, (y0 + y1) / 2, len / 2 + w, function (e) {
    if (segDist2(e.x, e.y, x0, y0, x1, y1) > (w + e.r) * (w + e.r)) return;
    var n = e.hmT > G.t ? e.hm : 0; if (n) { m += n; e.hm = 0; e.hmT = 0; if (R3) fx3('spike', e.x, e.y - 5, s.a, 6, 12 + 5 * n, .16, 'rd', .95); else ring(e.x, e.y, 12 + 4 * n, 'hr', .2); }
    hassHit(e, K.dmg * (.8 + .35 * n) * s.f, K, s.a, 120, 0);
  });
  var R = 34 * ST.area; query(s.tx, s.ty, R, function (e, dx, dy) { hassHit(e, K.dmg * (.6 + .06 * min(m, 10)) * s.f, K, atan2(dy, dx), 130, 0); });
  sfx(hasSfx('shadowCut') ? 'shadowCut' : 'daggerSlash');
  if (R3) { r3Rift(x0, y0 - 5, x1, y1 - 5, 3.2, 'hr', 'rd', .3); fx3('cut', s.tx, s.ty - 5, s.a + s.sd * 1.1, 20, R * 1.05, .2, 'hr', 1, { must: 1 }); fx3('cut', s.tx, s.ty - 5, s.a - s.sd * 1.1, 20, R * 1.05, .2, 'rd', .9, { dl: .03 }); }
  else if (thrusts.length < 24) thrusts.push({ x1: x0, y1: y0, x2: x1, y2: y1, t: 0, d: .16, w: 3, c: 'hr' });
}
function updateShades(dt, K) {
  for (var i = G.shades.length - 1; i >= 0; i--) {
    var s = G.shades[i], k; s.k += dt / s.d;
    if (s.k < 0) { s.x1 += P.x - s.x0; s.y1 += P.y - s.y0; s.x = s.x0 = P.x; s.y = s.y0 = P.y; continue; }
    if (s.ph < 2) {
      k = min(1, s.k); s.x = lerp(s.x0, s.x1, s.ph ? k : easeOut(k)); s.y = lerp(s.y0, s.y1, s.ph ? k : easeOut(k)); s.z = s.ph ? sin(k * PI) * 11 : 0;
      if (s.k >= 1) { if (s.ph) { shadeCut(s, K); s.ph = 2; s.k = 0; s.d = .085; } else shadeJump(s); }
    } else if (s.k >= 1) { if (s.ph === 2) shadeJump(s); else { G.shades[i] = G.shades[G.shades.length - 1]; G.shades.pop(); } }
  }
}
/* Dolchwald: Abschluss des Rauschs. Vier Ringe aus Riesendolchen brechen von innen nach außen aus dem Boden */
function waldBurst(K) {
  var S2 = G.storm, i, j; S2.slam = true; S2.ts = S2.t; S2.x = P.x; S2.y = P.y; S2.n = 0; S2.ring = 48 * (.6 + .4 * ST.area); S2.K = K; ebul.length = 0;
  for (i = 0; i < 4; i++) for (j = 0; j < 6 + i * 5; j++) {
    var a = (j + (i & 1) * .5) / (6 + i * 5) * TAU + rr(-.06, .06), r = S2.ring * (i + .75) + rr(-7, 7);
    G.blades.push({ hb: 1, x: P.x + cos(a) * r, y: P.y + sin(a) * r * .8, t: -i * .075 - rnd() * .03, d: rr(.62, .8), sc: rr(2.5, 3) + i * .3, ln: cos(a) * .3 + rr(-.08, .08) });
  }
  sfx(hasSfx('bladeForest') ? 'bladeForest' : 'boom', true); doHitstop(.05, .3); 
  groundCrack(P.x, P.y, S2.ring * 3.6, 16, '#ff1744'); if (!R3) shockRings(P.x, P.y, S2.ring * 4, 'hr', 'dr'); else { r3Shock(P.x, P.y, S2.ring * 4.3, 'hr', .5); debris3Add(P.x, P.y, 22, 260, '#ff3050'); }
}
function waldRing(S2) {
  var i = S2.n++, r0 = i ? S2.ring * (i + .1) : 0, r1 = S2.ring * (i + 1.25), K = S2.K;
  query(S2.x, S2.y, r1, function (e, dx, dy) { if (sqrt(dx * dx + dy * dy) + e.r < r0) return; hassHit(e, K.dmg * (e.boss ? 3 : 3.4), K, atan2(dy, dx), 330, 0); });
}
function updateDaggers(dt) {
  SRC = 'hass'; if (!G.shades) hassReset();
  var K = hassBase(), i, q, S2 = G.storm;
  updateShades(dt, K); SRC = 'hass';
  for (i = G.blades.length - 1; i >= 0; i--) { q = G.blades[i]; q.t += dt; if (q.t >= q.d) { G.blades[i] = G.blades[G.blades.length - 1]; G.blades.pop(); } }
  for (i = G.hq.length - 1; i >= 0; i--) { // verzögerte Teile der Kombo
    q = G.hq[i]; q.t -= dt; if (q.t > 0) continue; G.hq.splice(i, 1);
    if (q.k === 'riss') hassRiss(q, K);
    else if (R3) { var h = rr(8, 20), sx = P.x - sin(q.a) * rr(-7, 7), sy = P.y - 4 + cos(q.a) * rr(-7, 7); fx3('cut', sx + cos(q.a) * (q.L * .5 + h), sy + sin(q.a) * (q.L * .5 + h), q.a, q.L * .42, q.L * .5, .12, 'hr', 1, { must: 1, vx: cos(q.a) * 260, vy: sin(q.a) * 260 }); fx3('spike', sx + cos(q.a) * q.L, sy + sin(q.a) * q.L, q.a, 5, 13, .1, 'rd', .9); }
    else if (thrusts.length < 24) thrusts.push({ x1: P.x, y1: P.y, x2: P.x + cos(q.a) * q.L, y2: P.y + sin(q.a) * q.L, t: 0, d: .1, w: 2, c: 'hr' });
  }
  if (G.hd) { G.hd.t += dt; if (G.hd.t > .3) G.hd = null; }
  if (S2) {
    S2.t += dt;
    if (!S2.slam) { if (S2.t >= WALD_UP) waldBurst(K); }
    else { while (S2.n < 4 && S2.t - S2.ts >= S2.n * .075) waldRing(S2); if (S2.t >= WALD_END) { G.storm = null; G.hdT = .1; } }
    return;
  }
  if (G.rage > 0) {
    G.rage -= dt; G.rageT += dt;
    if (R3 && (G.rgT = (G.rgT || 0) - dt) <= 0) { G.rgT = .07; if (P.mv) r3After(P.x, P.y - pLift(), .26, .6, 'hr'); if (rnd() < .6 * QG) fx3('fire', P.x + rr(-9, 9), P.y + rr(-2, 6), rnd() * TAU, 5, 13, .4, 'hr', .5, { v: floor(rnd() * 3), vy: -46 }); }
    if (G.rage <= 0) { G.rage = 0; G.rageT = 0; G.hate = 0; G.hateQ = 0; G.storm = { t: 0, slam: false }; G.hd = null; G.hq.length = 0; sfx(hasSfx('hateRise') ? 'hateRise' : 'rage', 1); return; }
  } else {
    var add = min(G.hateQ, dt / 11); G.hateQ -= add; G.hate += add + dt / 24;
    if (G.hate >= 1) { G.hate = 1; G.rage = RAGE_T; G.rageT = 0; G.shT = 0; sfx(hasSfx('hateRise') ? 'hateRise' : 'rage', 0); ring(P.x, P.y, 60, 'hr', .4); if (R3) { r3Focus(.35, 1); r3Shock(P.x, P.y, 80, 'hr', .4); fx3('ringfire', P.x, P.y, 0, 20, 74, .45, 'hr', .9, { must: 1, vr: 6 }); } }
  }
  G.hdT -= dt; if (G.hdT <= 0) G.hdT = hassStep(K);
  G.shT -= dt; if (G.shT <= 0) { var rg = G.rage > 0; if (nearest(P.x, P.y, SH_REACH, null)) { G.shT = SH_CD * ST.cd * (rg ? .55 : 1); shadeCast(rg ? 4 : SH_N, SH_J); } else G.shT = .2; }
}
function randomEnemyNear(r) {
  var cand = null, n = 0;
  query(P.x, P.y, r, function (e) { n++; if (rnd() * n < 1) cand = e; });
  return cand;
}
function chainBolt(jumps, dmg, dn) {
  var hit = {}, x = P.x, y = P.y, pts = [P.x, P.y - 4], cur = nearest(P.x, P.y, dn ? 190 : 160, null);
  if (!cur) return;
  sfx1S('zap');
  for (var j = 0; j < jumps && cur; j++) {
    hit[cur.id] = 1; pts.push(cur.x, cur.y);
    roll(dmg); hitEnemy(cur, rD, rC, atan2(cur.y - y, cur.x - x), dn ? 120 : 60, true);
    burst(cur.x, cur.y, dn ? 6 : 4, dn ? 'vx' : 'vi', dn ? 140 : 90, .25);
    if (dn) { // Donnerschlag am Einschlag
      var cx3 = cur.x, cy3 = cur.y, r3 = 22 * ST.area;
      query(cx3, cy3, r3, function (e, dx, dy) { if (hit[e.id]) return; roll(dmg * .45); hitEnemy(e, rD, rC, atan2(dy, dx), 140, false); });
      ring(cx3, cy3, r3, 'vx', .25); part(cx3, cy3, 0, 0, .18, 'vi', r3 * 1.6, 3);
    }
    x = cur.x; y = cur.y;
    cur = nearest(x, y, dn ? 95 : 75, hit);
  }
  // Zickzack vorberechnen
  var zz = [];
  for (var i = 0; i + 3 < pts.length; i += 2) {
    var ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3], segs = 4;
    for (var s = 0; s <= segs; s++) {
      var t = s / segs, jx = (s && s < segs) ? rr(-5, 5) : 0, jy = (s && s < segs) ? rr(-5, 5) : 0;
      zz.push(lerp(ax, bx, t) + jx, lerp(ay, by, t) + jy);
    }
  }
  if (bolts.length < 40) bolts.push({ p: zz, h: pts, l: dn ? .32 : .24, m: dn ? .32 : .24, c: dn ? 'vx' : 'vi', w: dn ? 5.4 : 2.8, k: dn ? .95 : .7 });
}
function explode(x, y, r, dmg, col, big) {
  query(x, y, r, function (e, dx, dy) { roll(dmg); hitEnemy(e, rD, rC, atan2(dy, dx), 220, true); });
  ring(x, y, r, col, .32); ring(x, y, r * .6, 'wh', .2);
  if (R3) r3Boom(x, y, r, col, big);
  part(x, y, 0, 0, .25, col, r * (sec3() ? 1.1 : 2.2), 3);
  burst(x, y, big ? 30 : 16, col, r * 4, .5, 2);
  addTrauma(big ? .45 : .18);
  sfx1S('boom', !!big);
}
function updateProj(dt) {
  for (var i = proj.length - 1; i >= 0; i--) {
    var p = proj[i], kill = false;
    if (p.k === 'wave') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
      SRC = p.src || 'katana';
      query(p.x, p.y, p.r, function (e, dx, dy) {
        if (p.hit[e.id]) return; p.hit[e.id] = 1;
        roll(p.dmg, p.cb, p.cmb); hitEnemy(e, rD, rC, p.a, p.big ? 220 : 160, true);
      });
      if (!p.fe && rnd() < .6) part(p.x + rr(-4, 4), p.y + rr(-4, 4), -p.vx * .1, -p.vy * .1, .25, p.c, p.big ? 2 : 1, 0, 2);
      if (p.big && rnd() < .12) feathers(p.x, p.y, 1, 40);
      if (p.l <= 0) kill = true;
    } else if (p.k === 'nade') {
      p.t += dt; var t = min(1, p.t / p.d);
      p.x = lerp(p.x0, p.tx, t); p.y = lerp(p.y0, p.ty, t); p.h = sin(t * PI) * 26;
      if (rnd() < .5) part(p.x, p.y - p.h, rr(-10, 10), rr(-10, 10), .2, 'or', 1, 0);
      if (t >= 1) { SRC = 'nade'; explode(p.x, p.y, p.r, p.dmg, 'or', false); kill = true; }
    } else if (p.k === 'orb') { // Dean's Giftkugel: zielsuchend, platzt beim ersten Kontakt
      if (!p.tg || p.tg.dead) p.tg = nearest(p.x, p.y, 170, null);
      if (p.tg) { var oa = wrapA(atan2(p.tg.y - p.y, p.tg.x - p.x) - p.a); p.a += clamp(oa, -9 * dt, 9 * dt); }
      var osp = min(p.sp, sqrt(p.vx * p.vx + p.vy * p.vy) + 400 * dt); p.vx = cos(p.a) * osp; p.vy = sin(p.a) * osp;
      p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
      if (rnd() < .7) part(p.x + rr(-2, 2), p.y + rr(-2, 2), -p.vx * .15, -p.vy * .15, .3, rnd() < .65 ? 'tg' : 'rd', 1, 0, 2);
      var ohit = false;
      query(p.x, p.y, p.r, function () { ohit = true; return false; });
      if (ohit || p.l <= 0) { SRC = 'darm'; orbBurst(p.x, p.y, 32 * ST.area, p.dmg, p.K); kill = true; }
    } else { // dag / arrow / stone / knife
      if (p.k === 'arrow' && p.tg && !p.tg.dead) {
        var da = wrapA(atan2(p.tg.y - p.y, p.tg.x - p.x) - p.a); p.a += clamp(da, -7 * dt, 7 * dt);
        p.vx = cos(p.a) * p.sp; p.vy = sin(p.a) * p.sp;
      }
      if (p.k === 'knife') {
        var age = p.m - p.l;
        if (age > .36) {
          var kx = P.x - p.x, ky = P.y - p.y, kd = sqrt(kx * kx + ky * ky) || 1;
          p.vx += kx / kd * 1000 * dt; p.vy += ky / kd * 1000 * dt;
          var vs = sqrt(p.vx * p.vx + p.vy * p.vy), vm = p.sp * 1.4; if (vs > vm) { p.vx *= vm / vs; p.vy *= vm / vs; }
          if (kd < 9 && age > .55) kill = true;
        } else { p.vx *= (1 - 1.6 * dt); p.vy *= (1 - 1.6 * dt); }
        p.a += dt * 24;
      } else if (p.k === 'stone') p.a += dt * 12;
      else p.a = atan2(p.vy, p.vx);
      p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
      SRC = p.src;
      if (!kill) query(p.x, p.y, p.r, function (e) {
        if (p.k === 'knife') { if ((p.hit[e.id] || 0) > G.t) return; p.hit[e.id] = G.t + .3; }
        else { if (p.hit[e.id]) return; p.hit[e.id] = 1; }
        roll(p.dmg, p.cb, p.cmb); hitEnemy(e, rD, rC, atan2(p.vy, p.vx), p.kb, p.heavy);
        if (p.k === 'stone') {
          p.bn--; burst(p.x, p.y, 3, p.c, 90, .2);
          if (p.bn < 0) { kill = true; return false; }
          var nx = nearest(e.x, e.y, 110, p.hit);
          if (nx) { var ba = atan2(nx.y - p.y, nx.x - p.x); p.vx = cos(ba) * p.sp; p.vy = sin(ba) * p.sp; p.l = max(p.l, .6); }
          else kill = true;
          return false;
        }
        if (p.k !== 'knife') { p.pc--; if (p.pc < 0) { kill = true; return false; } }
      });
      if (p.gold && rnd() < .3) part(p.x, p.y, 0, 0, .2, p.c, 1, 0);
      if (p.l <= 0) kill = true;
    }
    if (kill) { proj[i] = proj[proj.length - 1]; proj.pop(); }
  }
  for (i = strikes.length - 1; i >= 0; i--) {
    var s = strikes[i]; s.t += dt;
    if (!s.fired && s.t >= s.tele) {
      s.fired = true; SRC = s.src || 'laser'; if (s.bolt) skyBolts(s.x, s.y, 1, s.c || 'ic', false, s.thin);
      query(s.x, s.y, s.r, function (e, dx, dy) { roll(s.dmg); hitEnemy(e, rD, rC, atan2(dy, dx), 120, true); });
      var sc = s.c || 'te';
      if (s.src === 'laser' || s.src === 'lanze') { ring(s.x, s.y, s.r * .9, sc, .18); burst(s.x, s.y, 4, sc, 110, .25, 1); part(s.x, s.y, 0, 0, .12, sc, s.r * .9, 3); addTrauma(.06); } // Runde 15: Orbital-Laser schlank, kaum Nachglühen
      else if (s.thin) { ring(s.x, s.y, s.r * 1.1, sc, .25); burst(s.x, s.y, 7, sc, 140, .35, 1); if (!R3) part(s.x, s.y, 0, 0, .18, 'wh', s.r * 1.1, 3); addTrauma(.1); } // Runde 13: schmale Legendär-Blitze, weniger Überstrahlung
      else { ring(s.x, s.y, s.r * 1.4, sc, .35); burst(s.x, s.y, 18, sc, 160, .45, 2); part(s.x, s.y, 0, 0, R3 ? .16 : .3, R3 ? sc : 'wh', s.r * (R3 ? 1.6 : 2.5), 3); addTrauma(.22); }
      sfx1S('boom', false); sfx1S('zap');
    }
    if (s.echo && s.fired && !s.e2 && s.t >= s.tele + .22) { // zweiter Einschlag der Lichtlanze
      s.e2 = true; SRC = s.src;
      query(s.x, s.y, s.r * 1.2, function (e, dx, dy) { roll(s.dmg * .6); hitEnemy(e, rD, rC, atan2(dy, dx), 160, true); });
      ring(s.x, s.y, s.r * 1.2, 'tx', .2); burst(s.x, s.y, 4, 'wh', 140, .25);
    }
    if (s.t > s.tele + (s.echo ? .5 : s.src === 'laser' ? .2 : .32)) { strikes[i] = strikes[strikes.length - 1]; strikes.pop(); }
  }
  for (i = shocks.length - 1; i >= 0; i--) {
    var sh = shocks[i]; sh.t += dt;
    if (!sh.done && sh.t >= 0) {
      sh.done = true; SRC = sh.src;
      query(sh.x, sh.y, sh.r, function (e, dx, dy) { if (sh.stun) e.slow = sh.stun; roll(sh.dmg); hitEnemy(e, rD, rC, atan2(dy, dx), 260, true); });
      ring(sh.x, sh.y, sh.r, sh.c, .4); ring(sh.x, sh.y, sh.r * .7, 'wh', .25);
      for (var k = 0; k < 12; k++) { var na = rnd() * TAU, nv = rr(60, 200); part(sh.x + cos(na) * sh.r * .3, sh.y + sin(na) * sh.r * .3, cos(na) * nv, sin(na) * nv, rr(.2, .45), rnd() < .5 ? 'wh' : sh.c, 1, 1, 4); }
      addTrauma(sh.big ? .4 : .2); sfx1S('boom', !!sh.big);
    }
    if (sh.t > .4) { shocks[i] = shocks[shocks.length - 1]; shocks.pop(); }
  }
  for (i = thrusts.length - 1; i >= 0; i--) { thrusts[i].t += dt; if (thrusts[i].t >= thrusts[i].d) { thrusts[i] = thrusts[thrusts.length - 1]; thrusts.pop(); } }
  for (i = rcuts.length - 1; i >= 0; i--) { rcuts[i].t += dt; if (rcuts[i].t >= rcuts[i].d) { rcuts[i] = rcuts[rcuts.length - 1]; rcuts.pop(); } }
  for (i = bolts.length - 1; i >= 0; i--) { bolts[i].l -= dt; if (bolts[i].l <= 0) { bolts[i] = bolts[bolts.length - 1]; bolts.pop(); } }
  for (i = slashes.length - 1; i >= 0; i--) { slashes[i].t += dt; if (slashes[i].t >= slashes[i].d + .1) { slashes[i] = slashes[slashes.length - 1]; slashes.pop(); } }
  // Federn
  for (i = 0; i < FCAP; i++) {
    var f = feath[i]; if (f.l <= 0) continue;
    f.l -= dt; var kk = 1 - min(1, 3 * dt); f.vx *= kk; f.vy = f.vy * kk + 24 * dt; f.x += (f.vx + sin(f.l * 6 + i) * 10) * dt; f.y += f.vy * dt; f.r += f.vr * dt;
  }
}

/* ======================= Pickups ======================= */
function updatePickups(dt) {
  var mr = ST.magnet, mr2 = mr * mr;
  for (var i = gems.length - 1; i >= 0; i--) {
    var g = gems[i], dx = P.x - g.x, dy = P.y - g.y, d2 = dx * dx + dy * dy;
    if (g.pull || d2 < mr2) {
      g.pull = true; g.sp = min(520, g.sp + 700 * dt);
      var d = sqrt(d2) || 1; g.x += dx / d * g.sp * dt; g.y += dy / d * g.sp * dt;
      if (d < 7) {
        gainXp(g.v); G.gemsN++;
        if (gemSfxCd <= 0) { sfx('gem'); gemSfxCd = MOB || lowQ ? .07 : .035; }
        part(P.x + rr(-3, 3), P.y + rr(-5, 3), rr(-20, 20), rr(-50, -20), .25, g.k === 'gem3' ? 'rd' : g.k === 'gem2' ? 'gr' : 'bl', 1, 0, 2);
        gems[i] = gems[gems.length - 1]; gems.pop();
      }
    }
  }
  for (i = items.length - 1; i >= 0; i--) {
    var it = items[i]; it.ph += dt;
    var ix = P.x - it.x, iy = P.y - it.y, id2 = ix * ix + iy * iy;
    if (id2 < mr2 * .5 || it.pull) { it.pull = true; var dd = sqrt(id2) || 1; it.x += ix / dd * 240 * dt; it.y += iy / dd * 240 * dt; }
    if (id2 < 100) {
      sfx('pickup');
      if (it.k === 'heal') { var h = round(ST.maxHp * .3); P.hp = min(ST.maxHp, P.hp + h); dmgNumHeal(h); burst(P.x, P.y, 14, 'gr', 90, .5); }
      else if (it.k === 'magnet') { for (var j = 0; j < gems.length; j++) gems[j].pull = true; ring(P.x, P.y, 120, 'rd', .4); showAlert(TX('DATENMAGNET'), TX('Alle XP werden angezogen'), 'cy', 1.2); }
      else if (it.k === 'core') { G.crBonus += 60; G.evoQ.push(it.boss ? { kind: 'core', boss: 1 } : 'core'); burst(P.x, P.y, 30, 'cy', 150, .6, 2); ring(P.x, P.y, 60, 'cy', .4); }
      else if (it.k === 'chest') { G.evoQ.push(it.fr ? { kind: 'chest', fr: it.fr } : it.boss ? { kind: 'chest', boss: 1 } : 'chest'); G.chests++; sfx('chest'); burst(P.x, P.y, 30, 'ye', 150, .6, 2); ring(P.x, P.y, 60, 'ye', .4); }
      items[i] = items[items.length - 1]; items.pop();
    }
  }
}
function dmgNumHeal(h, small) { var n = nums[nIdx]; nIdx = (nIdx + 1) % NCAP; n.k = 0; n.x = P.x + (small ? rr(-6, 6) : 0); n.y = P.y - (small ? 12 : 16); n.vx = 0; n.vy = small ? -30 : -40; n.v = '+' + h; n.s = n.v; n.st = small ? 'hs' : 'hl'; n.e = null; n.c = small ? 'hs' : 'heal'; n.l = n.m = small ? .7 : 1; }
/* Runde 19: Power-Ups statt Dauer-Level-ups. Level laufen ohne Pause weiter (Ulti-Stufen, Aura, lateDmgK wie bisher). Eine Auswahl gibt es
   nur auf Power-Up-Leveln (bis 10 jedes 2., danach jedes 3.), dafür mit 2 bzw. 3 Stufen je Karte und mindestens PU_GAP s Spielzeit Abstand.
   G.pend = offene Power-Ups, G.puK = deren Stufenzahl (fehlt ein Eintrag, zählt puSteps()), G.full = alles ausgebaut → jedes Level zählt als Überlauf. */
var PU_GAP = 15;
function puAt(lv) { return lv <= 10 ? lv % 2 === 0 : (lv - 10) % 3 === 0; }
function puSteps(lv) { return (lv || G.level) <= 10 ? 2 : 3; }
function puAdd(k) { G.pend++; G.puK.length = min(G.puK.length, G.pend - 1); while (G.puK.length < G.pend - 1) G.puK.push(puSteps()); G.puK.push(k); }
function puNow() { return G.puK[0] || puSteps(); } // Stufen der aktuellen Auswahl
function puReady() { if (G.full && !allFallback(buildChoices())) G.full = false; return G.full || !!G.rush || G.t - G.puT >= PU_GAP; }
function puProg() { // Fortschritt bis zum nächsten Power-Up: { f: 0–1, n: [Level-Marken 0–1] }
  if (G.full) return { f: clamp(G.xp / G.need, 0, 1), n: [] };
  if (G.pend > 0) return { f: 1, n: [], rdy: true };
  var a = G.level, b = G.level + 1, l, sum = 0, done = 0, n = []; while (a > 1 && !puAt(a)) a--; while (!puAt(b)) b++;
  for (l = a; l < b; l++) { if (l > a) n.push(sum); if (l < G.level) done += xpNeed(l); sum += xpNeed(l); }
  return { f: clamp((done + G.xp) / sum, 0, 1), n: n.map(function (v) { return v / sum; }) };
}
function levelPop() { // Level ohne Auswahl: kurzes Licht an der Figur, das Spiel läuft weiter
  floatLabel('LV ' + G.level, '#7ff6ff'); ring(P.x, P.y, 26, 'cy', .35); part(P.x, P.y, 0, 0, .25, 'cy', 34, 3);
  for (var i = 0; i < 8; i++) part(P.x + rr(-6, 6), P.y + rr(-2, 8), rr(-14, 14), rr(-80, -40), rr(.3, .5), 'cy', 1, 0, 2);
}
function gainXp(v) {
  var up = false;
  G.xp += v * KILL_W * ST.xp * (G.rouMod === 'xp' ? 2 : 1) * (mapDef().xpK || 1) * G_TS * (G_TS > 1.3 ? 1.14 : 1.1); // Runde 11: komprimierte Runs → XP × Zeitfaktor (+ Ausgleich für langsamere Gegner/weniger Kontakt-Kills) // Runde 9: Disco-Gegner kommen nur im Takt → mehr XP je Kill // Runde 8: Casino „Doppelte XP"
  while (G.xp >= G.need) { G.xp -= G.need; G.level++; G.need = xpNeed(G.level); up = true; if (G.full) G.pend++; else if (puAt(G.level)) puAdd(puSteps()); }
  if (up) { if (!G.full && !G.pend) levelPop(); G.lvStreak.push(G.t); while (G.lvStreak.length && G.t - G.lvStreak[0] > 25) G.lvStreak.shift(); if (G.lvStreak.length >= 5 && say('level')) G.lvStreak.length = 0; }
  checkUltTier(); checkAuraStage();
}

/* ======================= Level-Up ======================= */
var curChoices = [];
function lineOwned(root) { for (var k in G.wep) if (WEAPONS[k] && WEAPONS[k].line === root) return k; return null; }
function evoKeyPassives() { // Passive, die für eine Evolution/Transzendenz der eigenen Waffen gebraucht werden
  var o = {};
  for (var k in G.wep) {
    var W0 = WEAPONS[k]; if (!W0) continue;
    evoL(W0).forEach(function (ev) { if (!(o[ev.pas] && o[ev.pas].tier > 2)) o[ev.pas] = { to: ev.to, tier: 2, from: k }; });
    if (W0.trans) o[W0.trans.pas] = { to: W0.trans.to, tier: 3, from: k };
  }
  return o;
}
// Welche Waffen brauchen dieses Modul? (für "Entwickelt mit:" auf Modul-Karten)
var PAS_PARTNERS = {};
(function () {
  for (var k in WEAPONS) {
    var W0 = WEAPONS[k];
    evoL(W0).forEach(function (ev) { (PAS_PARTNERS[ev.pas] = PAS_PARTNERS[ev.pas] || []).push({ w: k, tier: 2, to: ev.to }); });
    if (W0.trans) (PAS_PARTNERS[W0.trans.pas] = PAS_PARTNERS[W0.trans.pas] || []).push({ w: k, tier: 3 });
  }
})();
// Partner einer Wahl: [{kind:'p'|'w', id, ok, known, sub}]
function choicePartners(c) {
  var out = [];
  if (c.t === 'w') {
    var W0 = WEAPONS[c.id];
    var EL = evoL(W0).filter(function (ev) { return pasOk(ev.pas); });
    if (EL.length) EL.forEach(function (ev) { out.push({ kind: 'p', id: ev.pas, ok: pl(ev.pas) >= 1, known: true, sub: pl(ev.pas) ? 'Lv ' + pl(ev.pas) : '' }); });
    else if (W0.trans) out.push({ kind: 'p', id: W0.trans.pas, ok: pl(W0.trans.pas) >= TRANS_LV, known: true, sub: pl(W0.trans.pas) + '/' + TRANS_LV });
  } else if (c.t === 'p') {
    var L = (PAS_PARTNERS[c.id] || []).slice();
    L.sort(function (a, b) { return (lineOwned(WEAPONS[b.w].line) === b.w ? 1 : 0) - (lineOwned(WEAPONS[a.w].line) === a.w ? 1 : 0); });
    for (var i = 0; i < L.length && out.length < 2; i++) {
      var w = L[i].w, W1 = WEAPONS[w], own = G.wep[w] | 0;
      if ((W1.char && W1.char !== G.char) || (G.char !== 'apu' && W1.line === 'katana')) continue;
      out.push({ kind: 'w', id: w, known: !!save.codex[w], ok: L[i].tier === 3 ? own > 0 : own >= W1.max, sub: own && L[i].tier === 2 && own < W1.max ? own + '/' + W1.max : '' });
      if (PASSIVES[c.id].char && L[i].to) out.push({ kind: 'w', id: L[i].to, known: !!save.codex[L[i].to], ok: false, sub: '', arrow: true }); // Perk → Ziel-Legendär (mit (?) solange unentdeckt)
    }
  }
  return out;
}
// Fortschritt einer Evolution? → {prog: bool, ev: 0 | 2 (ermöglicht Evolution) | 3 (ermöglicht Transzendenz)}
function evoProgress(c, key) {
  var n = puNow();
  key = key || evoKeyPassives();
  if (c.t === 'w') {
    var W0 = WEAPONS[c.id], l = G.wep[c.id] | 0, EL = evoL(W0); if (!EL.length) return { prog: false, ev: 0 };
    var anyP = EL.some(function (ev) { return pl(ev.pas) >= 1; });
    return { prog: l > 0 || anyP, ev: l + n >= W0.max && anyP ? 2 : 0 };
  }
  if (c.t === 'p' && key[c.id]) {
    var K = key[c.id], lv = pl(c.id);
    if (K.tier === 3) return { prog: true, ev: lv < TRANS_LV && lv + n >= TRANS_LV ? 3 : 0 };
    var F = WEAPONS[K.from]; return { prog: true, ev: lv === 0 && (G.wep[K.from] | 0) >= F.max ? 2 : 0 };
  }
  return { prog: false, ev: 0 };
}
function buildChoices() {
  var pool = [], k, nW = G.wepOrder.length, nP = G.pasOrder.length, key = evoKeyPassives();
  for (k in WEAPONS) {
    var W0 = WEAPONS[k]; if (W0.rar >= 2 || redWep()) continue; // rote Waffen belegen alle Waffenplätze
    if (W0.char && W0.char !== G.char) continue; if (G.char !== 'apu' && W0.line === 'katana') continue; // Runde 8: Charakter-Startwaffen
    var l = G.wep[k] | 0, wb = W0.evo ? (evoL(W0).some(function (ev) { return pl(ev.pas); }) ? 1.5 : 1.2) : 1; // Playtest: Evolutions-Linien bevorzugen
    if (l && l < W0.max) pool.push({ t: 'w', id: k, w: k === 'katana' || k === 'fist' || k === 'hammer' ? 4.4 : 2.2 * wb });
    else if (!l && nW < MAXW && !lineOwned(k)) pool.push({ t: 'w', id: k, w: (W0.rar === 1 ? 1.1 : 1.4) * wb });
  }
  for (k in PASSIVES) {
    if (!pasOk(k)) continue; // Runde 13: exklusive Perks nur für ihren Charakter
    var pv = G.pas[k] | 0, bonus = (key[k] ? (key[k].tier === 3 ? 3.4 : 2.6) : 1) * (PASSIVES[k].char ? 1.25 : 1);
    if (pv && pv < 5) pool.push({ t: 'p', id: k, w: 1.6 * bonus });
    else if (!pv && nP < MAXP) pool.push({ t: 'p', id: k, w: 1 * bonus });
  }
  var sq = skQ(); if (sq && sq.def.up && (G.skLv | 0) < SK_UP.length && G.level >= 3) pool.push({ t: 's', id: sq.id, w: 1.5 }); // Runde 14: Q-Fähigkeit verbessern
  var out = [];
  while (out.length < 3 && pool.length) {
    var tot = 0, i; for (i = 0; i < pool.length; i++) tot += pool[i].w;
    var r = rnd() * tot;
    for (i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) break; }
    out.push(pool.splice(min(i, pool.length - 1), 1)[0]);
  }
  if (out.length < 3) out.push({ t: 'f', id: 'heal' });
  if (out.length < 3) out.push({ t: 'f', id: 'credits' });
  for (i = 0; i < out.length; i++) { var ep = evoProgress(out[i], key); out[i].ev = ep.ev; out[i].prog = ep.prog; }
  return out;
}
function mulDesc(d, k) { // '+15% Schaden' × 3 → '+45% Schaden'; Zusatzregeln hinter ' · ' bleiben unverändert
  if (k < 2) return d; var a = d.split(' · ');
  a[0] = a[0].replace(/([+−])(\d+)(?:([.,])(\d+))?/g, function (m, sg, i, c, f) { var v = parseFloat(i + '.' + (f || 0)) * k; return sg + String(round(v * 100) / 100).replace('.', c || '.'); });
  return a.join(' · ');
}
function choiceInfo(c) {
  if (c.t === 'r') return rushCard(c.id);
  if (c.t === 'w') {
    var W0 = WEAPONS[c.id], l0 = G.wep[c.id] | 0, l = min(W0.max, l0 + puNow()), hint = '';
    var EL = evoL(W0).filter(function (ev) { return pasOk(ev.pas); });
    if (EL.length) hint = TX('Evolution: Stufe ') + W0.max + ' + ' + EL.map(function (ev) { return PASSIVES[ev.pas].name + ' → ' + evoName(ev.to); }).join(TX(' · oder ')) + TX(' (Datenkern / Diamant-Truhe)');
    if (c.ev === 2) hint = TX('ERMÖGLICHT EVOLUTION → ') + EL.filter(function (ev) { return pl(ev.pas) >= 1; }).map(function (ev) { return evoName(ev.to); }).join(' / ') + '!';
    return { icon: W0.icon, name: W0.name, kind: W0.rar === 1 ? TX('SELTENE WAFFE') : TX('WAFFE'), lv: l, l0: l0, ex: l0 + puNow() - l, nw: !l0, desc: W0.desc.slice(l0, l).join('\n'), rar: W0.rar, hint: hint, ht: 2 };
  }
  if (c.t === 'p') {
    var P0 = PASSIVES[c.id], p0 = G.pas[c.id] | 0, pl2 = min(5, p0 + puNow()), key = evoKeyPassives()[c.id], h2 = '';
    if (key) h2 = key.tier === 3 ? (pl2 >= TRANS_LV ? (G.t >= transT() ? TX('ERMÖGLICHT TRANSZENDENZ → ') : TX('Ab ') + fmtT(transT()) + TX(' bereit: ')) : TX('Stufe ') + TRANS_LV + ' → ') + (save.codex[key.to] ? WEAPONS[key.to].name : '???') + '!' + (RED[key.to] && save.codex[key.to] ? TX(' (ersetzt alle Waffen)') : '') : (c.ev === 2 ? TX('ERMÖGLICHT EVOLUTION → ') : TX('Schlüssel für ')) + (save.codex[key.to] ? WEAPONS[key.to].name : '???');
    if (P0.char && !h2) h2 = TX('Exklusiver Perk von ') + CHARS[P0.char].name + TX(' · Schlüssel für ') + evoName(kitOf(P0.char).legendary);
    return { icon: P0.icon, name: P0.name, kind: P0.char ? 'PERK · ' + CHARS[P0.char].name : TX('MODUL'), perk: !!P0.char, lv: pl2, l0: p0, ex: p0 + puNow() - pl2, nw: !p0, desc: mulDesc(P0.d, pl2 - p0), rar: -1, hint: h2, ht: key ? key.tier : 0 };
  }
  if (c.t === 's') { var SD = SKILLS[c.id], s0 = (G.skLv | 0) + 1, sl = min(SK_UP.length + 1, s0 + puNow()); return { icon: SD.icon, name: SD.name + (skSlot(1) ? ' + ' + skSlot(1).def.name : ''), kind: TX('FÄHIGKEITEN · Q + E'), perk: true, lv: sl, l0: s0, ex: s0 + puNow() - sl, nw: false, desc: SK_UP.slice(s0 - 1, sl - 1).map(function (u) { return u.t; }).join('\n'), rar: -1, hint: TX('Q + E · Stufe ') + sl + '/' + (SK_UP.length + 1), ht: 0 }; } // Runde 14
  if (c.id === 'heal') return { icon: 'heal', name: TX('Ramen-Pause'), kind: 'BONUS', lv: 0, nw: false, desc: TX('Stellt 40% HP wieder her.'), rar: -1 };
  return { icon: 'credits', name: TX('Credit-Chip'), kind: 'BONUS', lv: 0, nw: false, desc: TX('+40 Credits für den Shop.'), rar: -1 };
}
function applyChoice(c) {
  if (c.t === 'r') { rushApply(c.id); recalc(); return; }
  if (c.t === 'w') { if (!G.wep[c.id]) { G.wepOrder.push(c.id); if (discover(c.id)) G.found.push(c.id); } G.wep[c.id] = (G.wep[c.id] | 0) + 1; }
  else if (c.t === 'p') { if (!G.pas[c.id]) G.pasOrder.push(c.id); G.pas[c.id] = (G.pas[c.id] | 0) + 1; }
  else if (c.t === 's') { G.skLv = min(SK_UP.length, (G.skLv | 0) + 1); } // Runde 14: Q-Fähigkeit
  else if (c.id === 'heal') { P.hp = min(ST.maxHp, P.hp + ST.maxHp * .4); }
  else G.crBonus += 40;
  recalc();
}
function puRoom(c) { return c.t === 'w' ? WEAPONS[c.id].max - (G.wep[c.id] | 0) : c.t === 'p' ? 5 - (G.pas[c.id] | 0) : c.t === 's' ? SK_UP.length - (G.skLv | 0) : 1; }
function puBonus() { // übrige Stufe: zufälliges eigenes Upgrade, sonst ein beliebiges aus dem Pool
  var own = [], k, c; for (k in G.wep) if (WEAPONS[k].rar < 2) own.push({ t: 'w', id: k }); for (k in G.pas) own.push({ t: 'p', id: k });
  own = own.filter(function (o) { return puRoom(o) > 0; });
  c = own.length ? pick(own) : buildChoices()[0]; return c.t === 'f' ? null : c;
}
function applyPack(c) { // Karte mit mehreren Stufen anwenden; was nicht mehr passt, geht in ein anderes Upgrade, zuletzt in den Überlauf
  var n = c.t === 'f' || c.t === 'r' ? 1 : puNow(), m = min(n, puRoom(c)), i, b, got = {};
  for (i = 0; i < m; i++) applyChoice(c);
  for (; i < n; i++) { b = puBonus(); if (!b) { G.ovN += n - i; recalc(); break; } applyChoice(b); got[b.t + ':' + b.id] = b; }
  for (i in got) { b = got[i]; floatLabel('+' + (b.t === 'w' ? WEAPONS[b.id].name + ' Lv ' + G.wep[b.id] : b.t === 'p' ? PASSIVES[b.id].name + ' Lv ' + G.pas[b.id] : SKILLS[b.id].name), '#ffd84a'); }
}
function iconCanvas(id, sz) { // doppelt aufgelöst (scharf auf Retina), Anzeigegröße kommt aus dem CSS
  var n = max(sz, min(192, sz * 2)), cv2 = mk(n, n), x = cv2.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  try { x.drawImage(hicon(id), 0, 0, n, n); } catch (e) {}
  return cv2;
}
/* Runde 16: Symbole hochaufgelöst – 16×16-Vorlage zweimal kantenglättend verdreifacht (Scale3x), dann Licht und Kontur */
function scale3x(src) {
  var w = src.width, h = src.height, sd = src.getContext('2d').getImageData(0, 0, w, h), s = new Uint32Array(sd.data.buffer), c = mk(w * 3, h * 3), g = c.getContext('2d'), od = g.createImageData(w * 3, h * 3), o = new Uint32Array(od.data.buffer), W3 = w * 3;
  function px(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : s[y * w + x]; }
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var A = px(x - 1, y - 1), B = px(x, y - 1), C = px(x + 1, y - 1), D0 = px(x - 1, y), E = px(x, y), F = px(x + 1, y), G0 = px(x - 1, y + 1), H = px(x, y + 1), I = px(x + 1, y + 1), p = y * 3 * W3 + x * 3, e = [E, E, E, E, E, E, E, E, E];
    if (B !== H && D0 !== F) { e[0] = D0 === B ? D0 : E; e[1] = (D0 === B && E !== C) || (B === F && E !== A) ? B : E; e[2] = B === F ? F : E; e[3] = (D0 === B && E !== G0) || (D0 === H && E !== A) ? D0 : E; e[5] = (B === F && E !== I) || (H === F && E !== C) ? F : E; e[6] = D0 === H ? D0 : E; e[7] = (D0 === H && E !== I) || (H === F && E !== G0) ? H : E; e[8] = H === F ? F : E; }
    for (var k = 0; k < 9; k++) o[p + (k / 3 | 0) * W3 + k % 3] = e[k];
  }
  g.putImageData(od, 0, 0); return c;
}
var HICON = {};
function hicon(id) {
  if (HICON[id]) return HICON[id];
  if (r3Can() && W.L3.defs['i_' + id]) { var c3 = W.L3.shot('i_' + id, 160, 160, { el: .22, yaw: 0, out: .24, noShadow: true, ra: [.1, .8, 1], rb: [.9, .2, .7] }); if (c3) return (HICON[id] = c3); } // Runde 17: Waffen und Module als 3D-Symbol
  var b = sicon(id), c;
  try { var m = mk(b.width, b.height); m.getContext('2d').drawImage(b, 0, 0); c = scale3x(scale3x(m)); } catch (e) { return b; }
  var n = 128, o = mk(n, n), g = o.getContext('2d'), k = n / max(c.width, c.height), w = c.width * k, h = c.height * k; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  var hf = mk(72, 72), hg = hf.getContext('2d'); hg.imageSmoothingEnabled = true; hg.drawImage(c, 0, 0, c.width, c.height, 0, 0, 72, 72 * c.height / c.width); // leicht weichzeichnen, damit Treppchen verschwinden
  g.drawImage(hf, 0, 0, 72, 72, (n - w) / 2, (n - w) / 2 + (w - h) / 2, w, w); g.globalAlpha = .55; g.drawImage(c, (n - w) / 2, (n - h) / 2, w, h); g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-atop'; var l = g.createLinearGradient(0, 0, n * .7, n); l.addColorStop(0, 'rgba(255,255,255,.34)'); l.addColorStop(.42, 'rgba(255,255,255,0)'); l.addColorStop(.6, 'rgba(10,0,40,0)'); l.addColorStop(1, 'rgba(10,0,40,.42)'); g.fillStyle = l; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
  return (HICON[id] = o);
}
var ICONURL = {};
function iconURL(id) { if (ICONURL[id]) return ICONURL[id]; var u = ''; try { u = iconCanvas(id, 32).toDataURL(); } catch (e) {} return (ICONURL[id] = u); }
function partnerHTML(list, compact, lbl) { // "Entwickelt mit:" + Mini-Icon (+ Haken / (?))
  if (!list || !list.length) return '';
  var h = '<span class="evreq' + (compact ? ' cp' : '') + '"><span class="evl">' + (lbl || TX('Entwickelt mit:')) + '</span>';
  list.forEach(function (q) {
    var nm = q.kind === 'p' ? PASSIVES[q.id].name : WEAPONS[q.id].name, ic = q.kind === 'p' ? PASSIVES[q.id].icon : WEAPONS[q.id].icon;
    if (q.arrow) h += '<span class="eva">➜</span>';
    if (q.kind === 'w' && !q.known) { h += '<span class="evp unk' + (q.arrow ? ' lg' : '') + TX('" title="Noch nicht entdeckt"><i class="q">?</i><b>(?)</b></span>'); return; }
    h += '<span class="evp' + (q.ok ? ' ok' : '') + (q.arrow ? ' lg' : '') + '" title="' + esc(nm) + '"><img src="' + iconURL(ic) + '" alt=""><b>' + (q.ok ? '✓' : esc(q.sub || '')) + '</b>' +
      (compact ? '' : '<em>' + esc(nm) + '</em>') + '</span>';
  });
  return h + '</span>';
}
var REROLLS = 5, rrBusy = false;
function allFallback(list) { return !!list.length && list.every(function (c) { return c.t === 'f'; }); }
function fbName(id) { return id === 'heal' ? TX('Ramen-Pause') : TX('Credit-Chip'); }
function setAutoFb(id) { if (!G) return; G.autoFb = id || null; }
function autoApplyFb() { // alles ausgebaut + Auto-Wahl aktiv: Level-ups ohne Bildschirm anwenden
  var n = max(1, G.pend), c = { t: 'f', id: G.autoFb };
  for (var i = 0; i < n; i++) applyChoice(c);
  G.pend = 0;
  floatLabel('+' + fbName(c.id) + (n > 1 ? ' ×' + n : '') + ' (auto)', c.id === 'heal' ? '#6dff9a' : '#ffe680');
  ring(P.x, P.y, 26, 'gr', .35); burst(P.x, P.y, 10, c.id === 'heal' ? 'gr' : 'ye', 90, .4);
  sfx('upgrade', 0);
}
function renderCards(box) {
  box.innerHTML = '';
  var fbAll = allFallback(curChoices);
  box.classList.toggle('fball', fbAll);
  curChoices.forEach(function (c, i) {
    var inf = choiceInfo(c), b = D.createElement('button'), cr = max(inf.rar, c.ev || 0);
    b.className = 'card' + (cr >= 1 ? ' ' + RAR[cr].cls : '') + (c.prog && !c.ev ? ' evp' : '') + (c.ev ? ' evu' : '') + (inf.perk ? ' perk' : ''); b.type = 'button';
    b.innerHTML = (cr === 3 ? '<span class="fire" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' : cr === 2 ? '<span class="spark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' : '') +
      '<span class="k">[' + (i + 1) + '] ' + inf.kind + '</span>';
    b.appendChild(iconCanvas(inf.icon, 48));
    b.insertAdjacentHTML('beforeend', '<span class="nm">' + esc(inf.name) + '</span>' +
      (inf.rar >= 1 ? '<span class="rar ' + RAR[inf.rar].cls + '">' + esc(RAR[inf.rar].n) + '</span>' : c.ev ? '<span class="rar ' + RAR[c.ev].cls + '">' + (c.ev === 3 ? TX('TRANSZENDENZ-SCHLÜSSEL') : TX('EVOLUTIONS-SCHLÜSSEL')) + '</span>' : '') +
      (inf.lv ? '<span class="lv new">' + (inf.nw ? TX('NEU') + ' · ' + TX('Stufe ') : TX('Stufe ') + inf.l0 + ' ➜ ') + inf.lv + '</span>' : '<span class="lv">BONUS</span>') +
      '<span class="ds">' + String(inf.desc).split('\n').map(function (d) { return '<span class="dl">' + esc(d) + '</span>'; }).join('') + '</span>' +
      (inf.ex > 0 ? '<span class="pux">' + (inf.ex > 1 ? TX('+2 Stufen für andere Upgrades') : TX('+1 Stufe für ein anderes Upgrade')) + '</span>' : '') +
      partnerHTML(choicePartners(c), false) +
      (inf.hint ? '<span class="evh t' + (c.ev || inf.ht) + '">' + esc(inf.hint) + '</span>' : ''));
    b.addEventListener('click', function () { if (tapGuard()) return; chooseCard(i); });
    if (fbAll) { // Playtest 2: alles ausgebaut → Option "Automatisch wählen"
      var wrap = D.createElement('div'); wrap.className = 'cardwrap';
      var ab = D.createElement('button'); ab.type = 'button'; ab.className = 'autopick';
      ab.innerHTML = TX('<span class="box" aria-hidden="true"></span>Automatisch wählen');
      ab.title = TX('Künftige Level-ups wählen automatisch ') + inf.name + TX(' (in der Pause zurücksetzbar)');
      ab.addEventListener('click', function (ev) { ev.stopPropagation(); if (tapGuard()) return; setAutoFb(c.id); ab.classList.add('on'); sfx('click'); setTimeout(function () { chooseCard(i); }, 140); });
      wrap.appendChild(b); wrap.appendChild(ab); box.appendChild(wrap);
    } else box.appendChild(b);
  });
  var fbh = D.getElementById('fbhint');
  if (fbh) fbh.style.display = fbAll ? '' : 'none';
  var rb = D.getElementById('reroll');
  if (rb) { rb.textContent = TX('Neu würfeln (') + G.rerolls + ')'; rb.disabled = G.rerolls <= 0; rb.style.display = fbAll || curChoices[0].t === 'r' ? 'none' : ''; }
  var lh = D.querySelector('#scr-level h2'); if (lh) lh.textContent = curChoices[0].t === 'r' ? TX('SITZUNGSPAUSE') : G.rush && G.pend > 1 ? TX('NOCH ') + G.pend + TX(' POWER-UPS') : 'POWER-UP!';
}
function openLevelUp() {
  curChoices = buildChoices();
  G.full = allFallback(curChoices);
  if (G.full) { overflowLevel(); return; } // Runde 8: alles ausgebaut → automatischer Überlauf-Bonus statt Ramen/Credits
  levelOpen = true; rrBusy = false; tapMark(); G.puT = G.t; G.puN++;
  sfx('levelup');
  var box = D.getElementById('cards'); if (!box) { levelOpen = false; G.pend = 0; G.puK.length = 0; return; }
  box.classList.remove('shuffle');
  renderCards(box);
  showScreen('scr-level');
  setTimeout(function () { var f = box.querySelector('.card'); if (f && levelOpen) try { f.focus({ preventScroll: true }); } catch (e) {} }, 60);
}
function reroll() {
  if (!levelOpen || rrBusy || !G || G.rerolls <= 0 || (curChoices[0] && curChoices[0].t === 'r')) return false;
  var box = D.getElementById('cards'); if (!box) return false;
  G.rerolls--; rrBusy = true; sfx('reroll');
  var old = curChoices.map(function (c) { return c.t + c.id; }).join(), nc = null;
  for (var g = 0; g < 6; g++) { nc = buildChoices(); if (nc.map(function (c) { return c.t + c.id; }).join() !== old) break; }
  curChoices = nc;
  box.classList.remove('shuffle'); void box.offsetWidth; box.classList.add('shuffle');
  setTimeout(function () {
    if (!levelOpen) { rrBusy = false; return; }
    box.classList.remove('shuffle'); renderCards(box); rrBusy = false;
    var f = box.querySelector('.card'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }, 230);
  var rb = D.getElementById('reroll'); if (rb) { rb.textContent = TX('Neu würfeln (') + G.rerolls + ')'; rb.disabled = G.rerolls <= 0; }
  return true;
}
function chooseCard(i) {
  if (!levelOpen || rrBusy || !curChoices[i]) return;
  var c = curChoices[i];
  sfx('click'); applyPack(c);
  G.pend = max(0, G.pend - 1); if (c.t !== 'r') G.puK.shift();
  levelOpen = false;
  showScreen(null);
  P.inv = max(P.inv, .6);
  upgradeFx(c);
  if (G.pend > 0) setTimeout(function () { if (mode === 'play' && !levelOpen && !evoOpen && !ended && !paused && G.pend > 0 && puReady()) openLevelUp(); }, 120);
}

/* ======================= Evolution / Transzendenz ======================= */
function evoCands() {
  var out = [];
  for (var k in G.wep) {
    var W0 = WEAPONS[k]; if (!W0) continue;
    if (W0.trans && pl(W0.trans.pas) >= TRANS_LV && G.t >= transT()) out.push({ from: k, to: W0.trans.to, tier: 3 });
    else if ((G.wep[k] | 0) >= W0.max) evoL(W0).forEach(function (ev) { if (pl(ev.pas) >= 1) out.push({ from: k, to: ev.to, tier: 2 }); });
  }
  out.sort(function (a, b) { return b.tier - a.tier; });
  return out.slice(0, 3);
}
function reqText(id) { // Wie entsteht diese Waffe?
  var W0 = WEAPONS[id]; if (!W0 || !W0.from) return '';
  var F = WEAPONS[W0.from];
  if (W0.rar === 3) { // Runde 13: Rojhat's Rache entsteht aus Mondsichel ODER Kurohane
    var srcs = []; for (var k in WEAPONS) if (WEAPONS[k].trans && WEAPONS[k].trans.to === id) srcs.push(save.codex[k] || k === W0.from ? WEAPONS[k].name : '???');
    return TX('Aus ') + srcs.join(TX(' oder ')) + ' + ' + PASSIVES[F.trans.pas].name + TX(' Stufe ') + TRANS_LV + TX(' · Datenkern oder Diamant-Truhe ab ca. 4:00 (Flughafen ca. 4:45)');
  }
  var ev = evoL(F).filter(function (e) { return e.to === id; })[0] || F.evo;
  return TX('Aus ') + F.name + TX(' Stufe ') + F.max + ' + ' + PASSIVES[ev.pas].name + (PASSIVES[ev.pas].char ? TX(' (Perk von ') + CHARS[PASSIVES[ev.pas].char].name + ')' : '') + TX(' · Datenkern oder Diamant-Truhe öffnen');
}
function openEvo() {
  var q = G.evoQ.shift() || 'core', kind = typeof q === 'string' ? q : (q.kind || 'chest'), fr = typeof q === 'object' && FRIENDS[q.fr] ? q.fr : null;
  if (kind === 'arcana') { openArcana(); return; } // Runde 15
  if (kind === 'red') { openRedOffer(q.id); return; }
  var c = evoCands();
  if (typeof q === 'object' && q.boss) bossBoxRoll(c.length); // Runde 15: Boss-Box → Chance auf rote Waffe, ARCANA bei vollem Build
  if (fr) { // Gast-Truhe: bevorzugt die Waffen-Linie des Freundes
    var LN = FRIENDS[fr].line, isMine = function (x) { return WEAPONS[x.from].line === LN; };
    var mine = c.filter(isMine);
    if (!mine.length) {
      var boosted = friendBoost(fr);
      c = evoCands(); mine = c.filter(isMine);
      if (!mine.length && boosted) return;
      if (!mine.length) G.crBonus += 30;
    }
    if (mine.length) c = mine.concat(c.filter(function (x) { return !isMine(x); })).slice(0, 3);
  }
  if (!c.length) { // keine Evolution möglich → klassische Belohnung
    if (kind === 'core') { puAdd(puSteps()); showAlert(TX('DATENKERN'), TX('+1 Power-Up · +60 Credits'), 'cy', 2); }
    else {
      G.crBonus += 50; P.hp = min(ST.maxHp, P.hp + ST.maxHp * .25); for (var j = 0; j < gems.length; j++) gems[j].pull = true;
      showAlert(TX('DIAMANT-TRUHE'), TX('+50 Credits · Heilung · XP-Sog'), 'ye', 2);
    }
    return;
  }
  evoOpen = true; evoChoices = c; evoT0 = realT; mouse.down = false; keys = {}; alertT = 0;
  var top = c[0].tier, sc = D.getElementById('scr-evo');
  if (!sc) { claimEvo(0, true); return; }
  sc.className = 'screen dim evo t' + top;
  var tt = D.getElementById('evo-title'); if (tt) tt.textContent = top === 3 ? TX('TRANSZENDENZ!') : 'EVOLUTION!';
  var st = D.getElementById('evo-sub'); if (st) st.textContent = (fr ? TX('Gast-Truhe von ') + fr : kind === 'chest' ? TX('Diamant-Truhe') : TX('Datenkern')) + TX(' geöffnet') + (c.length > 1 ? TX(' · wähle eine Waffe') : '');
  var bx = D.getElementById('evo-box');
  if (bx) { bx.innerHTML = ''; var bc = mk(96, 96), bxx = bc.getContext('2d'); bxx.imageSmoothingEnabled = false; var spr = kind === 'chest' ? sicon('chest') : sget('core', 0, false, false); var k6 = floor(96 / max(spr.width, spr.height)); bxx.drawImage(spr, round((96 - spr.width * k6) / 2), round((96 - spr.height * k6) / 2), spr.width * k6, spr.height * k6); bx.appendChild(bc); }
  var box = D.getElementById('evocards');
  if (box) {
    box.innerHTML = '';
    c.forEach(function (ch, i) {
      var W0 = WEAPONS[ch.to], b = D.createElement('button');
      b.className = 'card ' + RAR[ch.tier].cls; b.type = 'button';
      b.innerHTML = (ch.tier === 3 ? '<span class="fire" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' : '<span class="spark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>') +
        '<span class="k">[' + (i + 1) + '] ' + (ch.tier === 3 ? TX('TRANSZENDENZ') : 'EVOLUTION') + '</span>';
      b.appendChild(iconCanvas(W0.icon, 48));
      b.insertAdjacentHTML('beforeend', '<span class="nm">' + esc(W0.name) + '</span><span class="rar ' + RAR[ch.tier].cls + '">' + esc(RAR[ch.tier].n) + '</span>' +
        '<span class="from">' + esc(WEAPONS[ch.from].name) + ' ➜</span><span class="ds">' + esc(W0.desc[0]) + '</span>' +
        (RED[ch.to] ? TX('<span class="evwarn">⚠ ERSETZT ALLE WAFFEN<em>') + esc(Object.keys(G.wep).filter(function (k) { return k !== ch.from; }).map(function (k) { return WEAPONS[k].name; }).join(' · ') || '–') + '</em></span>' : ''));
      b.addEventListener('click', function () { claimEvo(i); });
      box.appendChild(b);
    });
  }
  showScreen('scr-evo');
  sfx('evolve', top);
  setTimeout(function () { if (evoOpen) { flashC = 1; flashCK = top === 3 ? 'rd' : 'ye'; var f = box && box.querySelector('.card'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} } }, 1000);
}
function claimEvo(i, force) {
  if (arcMode) { arcKey(i, force); return; } // Runde 15: ARCANA / rote Waffe nutzen denselben Overlay-Zustand
  if (!evoOpen && !force) return;
  if (!force && realT - evoT0 < 1.1) return; // erst nach der Enthüllung wählbar
  var c = evoChoices[i]; if (!c) return;
  evoOpen = false;
  var idx = G.wepOrder.indexOf(c.from);
  if (idx >= 0) G.wepOrder[idx] = c.to; else G.wepOrder.push(c.to);
  delete G.wep[c.from]; G.wep[c.to] = 1; G.evoN++;
  if (c.to === 'mond' || c.to === 'kuro' || c.to === 'rache') { G.katN = 0; G.katT = .2; }
  if (c.to === 'flut') { G.fbT = 1.5; G.fistN = 0; } if (c.to === 'himmel') { G.hrT = 1.5; G.hmN = 0; }
  if (RED[c.to]) takeover(c.to);
  if (discover(c.to)) G.found.push(c.to);
  persist();
  showScreen(null);
  P.inv = max(P.inv, 1.6);
  var ck = c.tier === 3 ? 'rd' : 'ye';
  G.banner = { t: 0, name: WEAPONS[c.to].name, tier: c.tier, rache: !!RED[c.to] };
  recalc();
  flashC = 1; flashCK = ck; addTrauma(.7); flashW = max(flashW, .35); punch(.6, .9, .6, .5);
  ring(P.x, P.y, 140, ck, .6); ring(P.x, P.y, 90, 'wh', .4); burst(P.x, P.y, 60, ck, 280, .9, 2); part(P.x, P.y, 0, 0, .5, ck, 120, 3);
  say('evo', true); achCheck();
  if (c.tier === 3) { feathers(P.x, P.y, 40, 220); burst(P.x, P.y, 30, 'wh', 320, .8, 2); sfx('raven'); }
  query(P.x, P.y, 150, function (e, dx, dy) { if (!e.boss) { var a = atan2(dy, dx); e.kx += cos(a) * 380; e.ky += sin(a) * 380; } });
  sfx('ultBoom');
}

/* ======================= Ulti: NEON-IAIDO ======================= */
/* Ulti-Stufen (Playtest 2): ab Level 30 / 50 stärker + neue Animation */
var ULT_TIERS = [
  // Playtest 3: Rot ist den roten Waffen vorbehalten → Ulti violett/cyan/gold; nur mit Rojhat's Rache rot (ultPal)
  { n: 'NEON-IAIDO', sub: 'APU · KLINGE DES TERMINALS', hud: 'NEON-IAIDO', tg: 10, dmg: 1, aoe: 1, cap: .12, cA: 'mg', cB: 'cy', c1: 'cy', c2: 'mg', d: 'pu', hx: '#ff2bd6' },
  { n: 'NEON-IAIDO II', sub: 'ZWILLINGSKLINGE · VIOLETT UND CYAN', hud: 'NEON-IAIDO II', tg: 16, dmg: 1.6, aoe: 1.3, cap: .15, cA: 'vi', cB: 'cy', c1: 'vi', c2: 'cy', d: 'pu', hx: '#b45aff' },
  { n: 'NEON-IAIDO: SHIN', sub: 'DER LETZTE SCHNITT · KAMI NO KIRI', hud: 'IAIDO: SHIN', tg: 24, dmg: 2.4, aoe: 1.6, cap: .18, cA: 'ye', cB: 'wh', c1: 'wh', c2: 'ye', d: 'or', hx: '#ffd84a' }
];
var ULT_RC = { cA: 'rd', cB: 'wh', c1: 'rd', c2: 'wh', d: 'dr', hx: '#ff2650' };
function ultPal(tr, rc) { // Runde 8 Fix: Rache-Palette übernimmt Schaden/Deckel der Stufe (vorher NaN-Schaden bei Ulti mit Rache)
  var U = ULT_TIERS[tr]; if (!rc) return U;
  var o = {}; for (var k in U) o[k] = U[k];
  o.cA = ULT_RC.cA; o.cB = tr ? ULT_RC.cB : 'mg'; o.c1 = ULT_RC.c1; o.c2 = tr ? ULT_RC.c2 : 'mg'; o.d = ULT_RC.d; o.hx = ULT_RC.hx; return o;
}
var ULT_LV = [0, 30, 50]; // Playtest 4: SHIN ab Level 50
/* Playtest 3: Ulti lädt deutlich langsamer (≈ 2–3 Ultis pro normalem 10-Minuten-Lauf). Kills pro Ladung steigen mit jeder Nutzung. Playtest 4: +30 % schneller (2200 → 1692) */
var ULT_K0 = 1538, ULT_KU = 1.7, ULT_BOSS = .12, ULT_RBOSS = .06; // Kills für die n-te Ladung ≈ 2200 · 1,7^n (Großgegner zählen mehrfach), Bosse geben einen kleinen Bonus
function ultFill() { return KILL_W * arcK('ult') / (ULT_K0 * Math.pow(ULT_KU, G.ultUses)); }
function ultTier() { return G ? (G.level >= ULT_LV[2] ? 2 : G.level >= ULT_LV[1] ? 1 : 0) : 0; }
function checkUltTier() { // Ulti-Entwicklung ankündigen (Banner + Alarm), sobald Level 30 / 50 erreicht
  if (!G) return;
  var tr = ultTier();
  if (tr > (G.ultTierSeen | 0)) {
    G.ultTierSeen = tr; var U = ULT_TIERS[tr];
    G.ultBanner = { t: 0, tier: tr };
    U = ultTiers()[tr];
    showAlert(TX('ULTI ENTWICKELT'), U.n + (isUrek() ? TX(' · größere Kugel, mehr Wucht') : isKyra() ? TX(' · weiterer Wurf, breiterer Tritt') : TX(' · mehr Schnitte, mehr Schaden')), tr === 2 ? 'ye' : 'mg', 3);
    floatLabel(U.n + '!', tr === 2 ? '#ffd84a' : '#ff6be0');
    if (P) powerUpBurst(tr);
  }
}
function tryUlt() {
  if (mode !== 'play' || paused || levelOpen || evoOpen || ended || ult || fin || !G || G.dead || G.ult < 1) return;
  G.ult = 0; G.ultUses++;
  if (G.char === 'urek') { startUrekUlt(ultTier()); return; } // Runde 8: Ureks Leuchtturm-Sturz
  if (G.char === 'kyra') { startKyraUlt(ultTier()); return; } // Kyras Karatekick
  var tr = ultTier(), U = ULT_TIERS[tr], rc = !!G.wep.rache;
  // Rojhat's Rache: Ulti dauert ~70 % länger, mehr Schnitte
  var o = { tier: tr, rc: rc, pal: ultPal(tr, rc), n: round(U.tg * (rc ? 1.6 : 1)), step: ULT_STEP * (rc ? 1.35 : 1), tin: ULT_IN * (rc ? 1.2 : 1) + (tr === 2 ? .1 : 0),
    hold: ULT_HOLD * (rc ? 1.8 : 1) + (tr === 2 ? .1 : 0), out: ULT_OUT * (rc ? 1.75 : 1) + tr * .1, aoe: ULT_AOE * U.aoe * (rc ? 1.15 : 1) };
  o.k = tr ? ULT_FAST : 1; // Runde 14: Stufe II/SHIN ≈ 40 % kürzer (gleicher Schaden, gleiche Zielzahl)
  if (tr) { o.tin *= .7; o.step *= .55; o.hold *= .6; o.out *= .6; }
  var list = [];
  query(P.x, P.y, max(PVW, PVH) * .6 * ULT_AOE * (1 + tr * .15), function (e, dx, dy) { list.push([dx * dx + dy * dy, e]); });
  list.sort(function (a, b) { return a[0] - b[0]; });
  var tg = []; for (var i = 0; i < list.length && tg.length < o.n; i++) tg.push(list[i][1]);
  o.n = [7, 9, 12][tr] + (rc ? 3 : 0); o.step = [.115, .092, .078][tr] * (rc ? 1.15 : 1); // Runde 17: Dash von Bildrand zu Bildrand statt kurzer Sprünge
  ult = { t: 0, tg: tg, idx: 0, sx: P.x, sy: P.y, lx: P.x, ly: P.y, boom: false, stepT: 0, o: o, tier: tr, ln: ultLines(o.n, tg), aim0: P.aim };
  cuts.length = 0;
  sfx('ultCharge', tr); addTrauma(.35); punch(.35 + tr * .1, .5 + tr * .2, tr * .3, .3);
  sakura(4.5 + tr * 1.5, 1 + tr * .8);
  if (tr === 2) { flashC = max(flashC, .3); flashCK = o.pal.c2; }
}
var ULT_IN = .5, ULT_STEP = .045, ULT_HOLD = .25, ULT_OUT = .4, ULT_AOE = 1.25, ULT_FAST = .6; // Playtest: +25% Fläche · Runde 14: ULT_FAST = Zeitfaktor Stufe II/SHIN (Effekt-Timings)
function ultTiers() { return isUrek() ? URK_TIERS : isKyra() ? KYR_TIERS : ULT_TIERS; }
function ultTimes() { if (ult.urek || ult.kyra) return ult.T; var o = ult.o, n = ult.ln.length; var tEnd = o.tin + n * o.step; return { tEnd: tEnd, tBoom: tEnd + o.hold, tDone: tEnd + o.hold + o.out }; }
function updateUlt(dt) {
  if (ult.urek) { updateUrekUlt(dt); return; }
  if (ult.kyra) { updateKyraUlt(dt); return; }
  ult.t += dt;
  var T = ultTimes(), o = ult.o, tr = o.tier, U = o.pal, A = o.aoe;
  if (ult.t >= o.tin) {
    var want = min(ult.ln.length, floor((ult.t - o.tin) / o.step) + 1);
    while (ult.idx < want) {
      var l3 = ult.ln[ult.idx++], ci = { ax: l3.ax, ay: l3.ay, bx: l3.bx, by: l3.by, a: l3.a, t: realT };
      cuts.push(ci); ultDashFx(ci, ult.idx, tr, U); ult.gx = null;
      if (o.rc && ult.idx % 2) feathers(P.x + rr(-60, 60), P.y + rr(-40, 40), 3, 120);
      for (var h3 = 0; h3 < en.length; h3++) if (!en[h3].dead && segDist2(en[h3].x, en[h3].y, ci.ax, ci.ay, ci.bx, ci.by) < 900) en[h3].h3 = realT;
      P.aim = l3.a; P.fl = cos(l3.a) < 0;
      sfx('shing'); addTrauma(.2); punch(.25 + tr * .05, .35, .25 + tr * .1, .4);
      flashC = max(flashC, tr ? .1 : .13); flashCK = ult.idx % 2 ? U.c1 : U.c2;
    }
    if (ult.t < T.tEnd && ult.idx) { // Position auf der aktuellen Bahn + Nachbilder in dichter Folge
      var L3n = ult.ln[ult.idx - 1], u3 = clamp((ult.t - o.tin) / o.step - (ult.idx - 1), 0, 1), d3 = VW > VH ? VW * .13 : VH * .13;
      P.x = lerp(L3n.ax, L3n.bx, u3); P.y = lerp(L3n.ay, L3n.by, u3);
      if (R3 && (ult.gx == null || abs(P.x - ult.gx) + abs(P.y - ult.gy) > d3)) { ult.gx = P.x; ult.gy = P.y; r3After(P.x, P.y, .3, .85, ult.idx % 2 ? U.cA : U.cB, 0, 1); }
    } else if (!ult.back && ult.t >= T.tEnd) { ult.back = true; P.x = ult.sx; P.y = ult.sy; P.aim = ult.aim0; P.fl = cos(P.aim) < 0; fx3('spike', P.x, P.y - 8, .3, 20, 64, .2, 'wh', 1, { must: 1 }); fx3('ringfire', P.x, P.y, 0, 60, 14, .22, U.cA, .9, { must: 1 }); }
  }
  if (!ult.boom && ult.t >= T.tBoom) {
    ult.boom = true; ult.tb = ult.t; SRC = 'ulti'; P.x = ult.sx; P.y = ult.sy; if (R3) ultBoomFx(tr, U);
    var base = (320 + 28 * G.level) * U.dmg * (o.rc ? 1.25 : 1), seen = {}, cw = 30 * A;
    for (var c = 0; c < cuts.length; c++) {
      var C = cuts[c], mx = (C.ax + C.bx) / 2, my = (C.ay + C.by) / 2, hl = sqrt((C.bx - C.ax) * (C.bx - C.ax) + (C.by - C.ay) * (C.by - C.ay)) / 2;
      query(mx, my, hl + cw, function (e) {
        if (seen[e.id]) return;
        if (segDist2(e.x, e.y, C.ax, C.ay, C.bx, C.by) < (cw + e.r) * (cw + e.r)) seen[e.id] = 1;
      });
      if (c % 2 === 0) { var tt = rnd(); burst(lerp(C.ax, C.bx, tt), lerp(C.ay, C.by, tt), 2, rnd() < .5 ? U.c1 : U.c2, 160, .45, 2); } // Runde 14: weniger Funken
    }
    var UR = 130 * ST.area * A;
    query(P.x, P.y, UR, function (e) { seen[e.id] = 1; });
    if (tr === 2) { // SHIN: bildschirmweites Kreuz – trifft alles entlang der beiden Diagonalen
      ult.cross = [];
      for (var q = 0; q < 4; q++) {
        var off = (q & 1 ? 1 : -1) * rr(10, 40);
        ult.cross.push({ a: q < 2 ? -.62 + rr(-.08, .08) : .62 + rr(-.08, .08), o: off, d: q * .05 });
      }
      var L = max(PVW, PVH) * .9;
      for (q = 0; q < ult.cross.length; q++) {
        var X = ult.cross[q], ax = P.x - cos(X.a) * L, ay = P.y - sin(X.a) * L + X.o, bx = P.x + cos(X.a) * L, by = P.y + sin(X.a) * L + X.o;
        for (var j = 0; j < en.length; j++) { var ee = en[j]; if (!ee.dead && !seen[ee.id] && segDist2(ee.x, ee.y, ax, ay, bx, by) < (24 + ee.r) * (24 + ee.r)) seen[ee.id] = 1; }
      }
    }
    for (var i = 0; i < en.length; i++) {
      var e2 = en[i]; if (e2.dead || !seen[e2.id]) continue;
      roll(base, .25, 1); var dm = e2.boss ? min(rD, e2.mhp * U.cap + rD * .2) : rD;
      hitEnemy(e2, round(dm), rC, atan2(e2.y - P.y, e2.x - P.x), 420, true);
      if (e2.boss || e2.elite) ultBossBonus(e2);
    }
    ebul.length = 0;
    addTrauma(1); sfx('ultBoom', tr);
    punch(1.2 + tr * .2, 1.4 + tr * .3, 1.4 + tr * .4, 2.2);
    flashD = R3 ? .28 : .8; flashDK = o.rc ? 0 : 1; slowMo = (.7 + tr * .25 + (o.rc ? .2 : 0)) * (tr ? ULT_FAST * 1.2 : 1); trauma = 1; // dunkler Blitz, Zeitlupe (Stufe II/SHIN kürzer), maximaler Shake
    if (tr === 2) ult.invT = realT + .12; // Schwarz-Weiß-Negativ-Blitz (Echtzeit, unabhängig von der Zeitlupe)
    ultImpact(P.x, P.y, 260 * A * (1 + tr * .3), U.c2 === 'wh' ? 'ye' : U.c2, tr); flashCK = U.d; // Runde 14: Hitstop + Blitz + EIN Ring + Bass
    part(P.x, P.y, 0, 0, .4, 'wh', 120 * A, 3);
    burst(P.x, P.y, MOB ? 14 : 26, U.c1 === 'wh' ? 'ye' : U.c1, 300, .7, 2); burst(P.x, P.y, MOB ? 8 : 14, U.c2, 240, .7, 2);
    groundCrack(P.x, P.y, UR * 1.15, 10 + tr * 4, U.hx);
    if (o.rc) feathers(P.x, P.y, 24, 260);
    sakura(3.5 + tr * 1.2, 1.4 + tr);
  }
  if (ult.t >= T.tDone) { ult = null; P.inv = max(P.inv, 1); P.mv = false; katSheatheFrom(P.aim); say('ult'); }
}

/* ======================= Finale ======================= */
function startFinisher() {
  bubble = null; talks.length = 0; lanes.length = 0;
  fin = { t: 0, lines: [], killed: false, done: false, prime: null, pcut: false, pboom: false, pa: rr(-.95, -.55), end: 3.6 };
  ult = null; ebul.length = 0;
  for (var j = 0; j < en.length; j++) if (en[j].prime && !en[j].dead) fin.prime = en[j];
  if (fin.prime) { // BjörN Prime lebt noch: Sonder-Moment – er wird zerteilt und explodiert
    var pe = fin.prime; pe.step = null; pe.bq = []; pe.radar = null; pe.sq = null; pe.tele = 0; pe.shield = 0; pe.chase = 99;
    var sx = pe.x - P.x, sy = pe.y - P.y;
    if (abs(sx) > VW * .42 || abs(sy) > VH * .36) { var sd = P.fl ? -1 : 1; pe.x = P.x + sd * 95; pe.y = P.y - 14; burst(pe.x, pe.y, 30, pe.col, 160, .5, 2); }
    fin.end = 4.9;
  }
  for (var i = 0; i < 7; i++) {
    var a = rr(-.5, .5) + (i % 2 ? PI / 2 : 0) + (i % 3 === 2 ? PI / 4 : 0);
    fin.lines.push({ a: a, o: rr(-.35, .35), t: .9 + i * .1 });
  }
  sfx('finisher'); music('off'); addTrauma(.45); punch(.4, .6, .3, .5);
  sakura(8, 2.5);
}
function updateFinisher(dt) {
  fin.t += dt;
  for (var i = 0; i < fin.lines.length; i++) if (!fin.lines[i].s && fin.t >= fin.lines[i].t) {
    fin.lines[i].s = true; sfx('shing'); addTrauma(.26); punch(.4, .5, .35, .6); flashC = max(flashC, .3); flashCK = i % 2 ? 'mg' : 'cy';
  }
  if (!fin.killed && fin.t >= 1.85) {
    fin.killed = true;
    flashW = 1; addTrauma(1); sfx('ultBoom');
    flashC = .7; flashCK = 'ye'; punch(1.2, 1.8, 1.4, 1.5);
    flashD = .8; flashDK = G.wep.rache ? 0 : 1; groundCrack(P.x, P.y, max(PVW, PVH) * .55, 18, G.wep.rache ? '#ff2650' : '#ffe600'); shockRings(P.x, P.y, max(PVW, PVH) * .5, G.wep.rache ? 'rd' : 'mg', G.wep.rache ? 'dr' : 'pu');
    var list = en.filter(function (q) { return q !== fin.prime; });
    list.sort(function (a, b) { return ((a.x - P.x) * (a.x - P.x) + (a.y - P.y) * (a.y - P.y)) - ((b.x - P.x) * (b.x - P.x) + (b.y - P.y) * (b.y - P.y)); });
    fin.q = list; fin.qi = 0;
  }
  if (fin.q && fin.qi < fin.q.length) {
    SRC = 'finale';
    var per = max(6, ceil(fin.q.length / 40));
    for (var k = 0; k < per && fin.qi < fin.q.length; k++) {
      var e = fin.q[fin.qi++]; if (e.dead) continue;
      roll(999 + G.level * 50, .5, 2); e.hp = min(e.hp, rD);
      hitEnemy(e, rD, rC, atan2(e.y - P.y, e.x - P.x), 300, true);
    }
  }
  if (fin.prime) updatePrimeFinale(dt);
  if (fin.t >= fin.end && !fin.done) { fin.done = true; G.won = true; endRun(true); }
}
var ceil = Math.ceil;

/* ======================= Spieler ======================= */
function updatePlayer(dt) {
  if (P.inv > 0) P.inv -= dt;
  var rg = ST.regen + (G.rouMod === 'heal' ? 3 : 0) + (pl('leucht') && P.hp < ST.maxHp * .4 ? .6 * pl('leucht') : 0); // Runde 13: Leuchtfeuer
  if (rg > 0 && P.hp < ST.maxHp) P.hp = min(ST.maxHp, P.hp + rg * dt);
  // Lebensraub mit Limit pro Sekunde (kein Ansparen über eine Sekunde hinaus)
  G.lsBud = min(ST.lsCap, G.lsBud + ST.lsCap * dt);
  G.lsAcc = min(G.lsAcc, ST.lsCap);
  var hl = min(G.lsAcc, G.lsBud, max(0, ST.maxHp - P.hp));
  if (hl > 0) { P.hp += hl; G.lsAcc -= hl; G.lsBud -= hl; G.lsShow += hl; }
  if (P.hp >= ST.maxHp) G.lsAcc = 0;
  G.lsShowT -= dt;
  if (G.lsShowT <= 0 && G.lsShow >= 1) { var hs = floor(G.lsShow); G.lsShow -= hs; G.lsShowT = .45; dmgNumHeal(hs, true); }
  // Zielen
  var cx = P.x - VW / 2, cy = P.y - VH / 2;
  var kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0),
      ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  var jv = TOUCH ? joyVec(JV) : null; // Mobil: virtueller Stick (analog) + Auto-Zielen
  if (mouse.has) P.aim = atan2(mouse.y + cy - P.y, mouse.x + cx - P.x);
  else if (TOUCH) touchAim(dt, jv);
  else if (kx || ky) P.aim = atan2(ky, kx);
  if (mouse.down && !kx && !ky) { P.tx = mouse.x + cx; P.ty = mouse.y + cy; P.mv = true; }
  var ox = P.x, oy = P.y, sp = ST.spd * fogSlow();
  if (jv && jv[2] > 0 && !kx && !ky) {
    P.x += jv[0] * jv[2] * sp * dt; P.y += jv[1] * jv[2] * sp * dt; P.mv = false;
  } else if (kx || ky) {
    var l = sqrt(kx * kx + ky * ky); P.x += kx / l * sp * dt; P.y += ky / l * sp * dt; P.mv = false;
  } else if (P.mv) {
    var dx = P.tx - P.x, dy = P.ty - P.y, d = sqrt(dx * dx + dy * dy);
    if (d < 1.5) P.mv = false;
    else { var st = min(d, sp * dt); P.x += dx / d * st; P.y += dy / d * st; }
  }
  P.vx = (P.x - ox) / dt; P.vy = (P.y - oy) / dt;
  var moved = abs(P.x - ox) + abs(P.y - oy);
  P.anim += moved;
  P.fl = cos(P.aim) < 0;
  if (P.mk > 0) P.mk -= dt;
}

/* ======================= Partikel / Zahlen ======================= */
function updateParticles(dt) {
  for (var i = 0; i < PCAP; i++) {
    var p = parts[i]; if (p.l <= 0) continue;
    p.l -= dt;
    if (p.t === 2 || p.t === 3) continue;
    if (p.d) { var k = 1 - min(1, p.d * dt); p.vx *= k; p.vy *= k; }
    p.vy += p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function updateNums(dt) {
  var c = 0;
  for (var i = 0; i < NCAP; i++) {
    var n = nums[i]; if (n.l <= 0) continue;
    n.l -= dt; n.x += n.vx * dt; n.y += n.vy * dt; n.vy *= (1 - min(1, 4.5 * dt)); n.vx *= (1 - min(1, 3 * dt));
    if (n.l > 0) c++;
  }
  nLive = c;
}
function compact() {
  var j = 0;
  for (var i = 0; i < en.length; i++) { var e = en[i]; if (!e.dead) en[j++] = e; }
  en.length = j;
}
function flushHits(dt) {
  hitCd -= dt;
  if (R3 && frameHits > 0 && frameHitMain && !ult && hitstopCd <= 0) doHitstop(frameCrit ? .042 : .026, .34); // Runde 16: kurzer Biss bei jedem Hieb
  if (frameHits > 0 && hitCd <= 0) {
    if (frameHitFn && hasSfx(frameHitFn)) sfx(frameHitFn, frameHits, frameCrit); else if (!frameHitMain) sfxBg(hitBgK, 'hit', frameHits, frameCrit); else sfx('hit', frameHits, frameCrit);
    hitCd = MOB || lowQ ? .1 : .07; frameHits = 0; frameCrit = false; frameHitFn = null; frameHitMain = false; // Runde 10: Mobil seltener (Audio-Last)
  }
  if (frameHits > 40) frameHits = 40;
  lightCd -= dt;
  if (lightHits > 0 && lightCd <= 0) { if (lightMain) sfx('light'); else sfxBg(.5, 'light'); lightCd = MOB || lowQ ? .13 : .07; }
  lightHits = 0; lightMain = false;
  gemSfxCd -= dt;
}
var SHAKE_K = .01;
function updateShake(dt) {
  trauma = max(0, trauma - dt * 1.7);
  shakeBoost = max(0, shakeBoost - dt * 1.1); zoomP = max(0, zoomP - dt * 3.2); chroma = max(0, chroma - dt * 2.2); bloomK = max(0, bloomK - dt * 1.6);
  var s = trauma * trauma * (9 + 13 * shakeBoost) * SHAKE_K, tt = realT * 60; // Playtest 2: Screenshake −99 %
  shakeX = s * (sin(tt * 1.13) * .6 + sin(tt * 2.71 + 1) * .4);
  shakeY = s * (sin(tt * 1.37 + 2) * .6 + sin(tt * 3.11 + 4) * .4);
  if (r3Sh.t > 0) { var sk = r3Sh.m * (r3Sh.t / r3Sh.d) * (r3Sh.t / r3Sh.d); shakeX += sk * sin(realT * 71); shakeY += sk * sin(realT * 83 + 1.3); if (!R3) r3Sh.t = max(0, r3Sh.t - dt); } // Runde 16: kurzer Stoß nur bei Ulti + Boss-Kill
  shakeR = shakeBoost > 0 ? trauma * trauma * shakeBoost * .045 * SHAKE_K * sin(tt * .93 + 3) : 0;
}
/* Kino-Effekte: Zoom-Punch, Bloom-Spitze, chromatischer Versatz, starker Shake */
var shakeBoost = 0, shakeR = 0, zoomP = 0, chroma = 0, bloomK = 0, punchSeed = 0;
function punch(z, bl, ch, sb) { zoomP = max(zoomP, z || 0); bloomK = max(bloomK, bl || 0); chroma = max(chroma, ch || 0); shakeBoost = max(shakeBoost, sb || 0); if (z > .5) punchSeed = rnd() * 1000; }


/* ======================= Playtest-Effekte: Risse, Schockwellen, Sakura, Labels, Sprechblasen, Cursor ======================= */
var flashD = 0, flashDK = 0, slowMo = 0; // flashDK: 0 = dunkelrot (Rache), 1 = violett
var cracks = [];   // Bodenrisse (Welt): {x, y, pts:[...], t, d}
function groundCrack(x, y, R0, n, col) {
  if (QG < .95) n = max(6, round(n * (.35 + .6 * QG))); // Runde 10: weniger Risse bei niedriger Qualität
  var cmx = QG < .95 ? 24 : R3 ? 80 : 40;
  if (cracks.length > cmx) cracks.splice(0, cracks.length - cmx);
  for (var i = 0; i < n; i++) {
    var a = i / n * TAU + rr(-.2, .2), len = R0 * rr(.45, 1), pts = [x, y], cx = x, cy = y, seg = 6;
    for (var k = 1; k <= seg; k++) {
      var aa = a + rr(-.45, .45), l = len / seg;
      cx += cos(aa) * l; cy += sin(aa) * l; pts.push(cx, cy);
    }
    cracks.push({ p: pts, t: 0, d: rr(1.6, 2.2), w: rr(1.5, 3), c: col || '#ff2bd6' });
    if (R3 && QG > .7) { var kb = ri(2, 4) * 2, bx = pts[kb], by = pts[kb + 1], ba = a + (rnd() < .5 ? 1 : -1) * rr(.6, 1.1), bp = [bx, by]; for (k = 0; k < 3; k++) { bx += cos(ba) * len * .13; by += sin(ba) * len * .13; ba += rr(-.4, .4); bp.push(bx, by); } cracks.push({ p: bp, t: -.05, d: rr(1.2, 1.7), w: rr(1, 1.8), c: col || '#ff2bd6' }); }
  }
}
function updateCracks(dt) { for (var i = cracks.length - 1; i >= 0; i--) { cracks[i].t += dt; if (cracks[i].t >= cracks[i].d) { cracks[i] = cracks[cracks.length - 1]; cracks.pop(); } } }
function drawCracks() { // normaler Pass: schwarze Spalte mit glühendem Rand
  if (R3) { drawCracks3(); return; }
  if (!cracks.length) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Runde 10: gebündelt – je Alpha-Stufe (×Breite bzw. ×Farbe) ein Pfad statt zwei Striche je Riss
  var lv, pass, i, j, c, f, n, col, any, cols = [];
  for (i = 0; i < cracks.length; i++) if (cols.indexOf(cracks[i].c) < 0) cols.push(cracks[i].c);
  for (pass = 0; pass < 2; pass++) for (lv = 0; lv < 4; lv++) for (var wv = 0; wv < (pass ? cols.length : 2); wv++) {
    any = false; col = pass ? cols[wv] : null;
    for (i = 0; i < cracks.length; i++) {
      c = cracks[i]; f = 1 - c.t / c.d;
      var a = pass ? f * f : f, al = a > .75 ? 3 : a > .5 ? 2 : a > .25 ? 1 : 0;
      if (al !== lv) continue;
      if (pass === 0) { if ((c.w > 2.25 ? 1 : 0) !== wv) continue; } else if (c.c !== col) continue;
      if (!any) { any = true; ctx.beginPath(); }
      n = max(2, round(c.p.length / 2 * min(1, c.t / .12))) * 2;
      ctx.moveTo(c.p[0], c.p[1]); for (j = 2; j < n && j < c.p.length; j += 2) ctx.lineTo(c.p[j], c.p[j + 1]);
    }
    if (!any) continue;
    var av = [.15, .38, .62, .88][lv];
    if (pass === 0) { ctx.globalAlpha = .85 * av; ctx.strokeStyle = '#050003'; ctx.lineWidth = wv ? 4.6 : 3.3; }
    else { ctx.globalAlpha = .9 * av; ctx.strokeStyle = col; ctx.lineWidth = 1; }
    ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
function shockRings(x, y, R0, c1, c2) { // gestaffelte Schockwellen (Farben: Standard Magenta/Violett, Rot nur für Rojhat's Rache)
  for (var i = 0; i < 4; i++) {
    part(x, y, R0 * (.7 + i * .35), 0, .55 + i * .18, i % 2 ? (c1 || 'mg') : 'wh', 1, 2);
  }
  part(x, y, 0, 0, .5, c2 || 'pu', R0 * 1.4, 3);
}
/* ---- Sakura: Bildschirm-Blütenblätter (eigener Pool, billig: 1–2 Rechtecke pro Blatt) ---- */
var PETCAP = 260, petals = [], sakT = 0, sakRate = 0;
for (var _p = 0; _p < PETCAP; _p++) petals.push({ l: 0, x: 0, y: 0, vx: 0, vy: 0, ph: 0, sw: 0, s: 2, c: 0, r: 0, vr: 0 });
var PETC = ['#ffb7d5', '#ff8fc0', '#ffd6e8', '#ff6fae', '#ffc4dc'];
function sakura(dur, intensity) { sakT = max(sakT, dur); sakRate = max(sakRate, 70 * (intensity || 1)); }
function spawnPetal(top) {
  for (var i = 0; i < PETCAP; i++) {
    var p = petals[i]; if (p.l > 0) continue;
    p.x = rr(-20, VW + 10); p.y = top ? rr(-20, -4) : rr(-10, VH * .9); p.vx = rr(8, 26); p.vy = rr(22, 46);
    p.ph = rnd() * TAU; p.sw = rr(10, 22); p.s = rnd() < .35 ? 4 : 3; p.c = (rnd() * PETC.length) | 0; p.r = rnd() * TAU; p.vr = rr(2, 6); p.l = rr(4, 7);
    return;
  }
}
function drawPetals(dt) {
  var fr = mode === 'play' && (paused || levelOpen || evoOpen);
  if (fr) dt = 0;
  if (sakT > 0 && dt > 0) {
    sakT -= dt;
    var want = sakRate * dt; if (want > 0 && rnd() < want % 1) want += 1;
    for (var k = 0; k < floor(want); k++) spawnPetal(true);
    if (sakT <= 0) sakRate = 0;
  }
  var any = false;
  for (var i = 0; i < PETCAP; i++) {
    var p = petals[i]; if (p.l <= 0) continue; any = true;
    p.l -= dt; p.ph += dt * 2.2; p.r += p.vr * dt;
    p.x += (p.vx + cos(p.ph) * p.sw) * dt; p.y += p.vy * dt;
    if (p.y > VH + 8 || p.x > VW + 30) { p.l = 0; continue; }
    var w = max(1, round(abs(cos(p.r)) * p.s + .4)), a = min(1, p.l * 1.5), px = round(p.x), py = round(p.y);
    ctx.globalAlpha = a * .95; ctx.fillStyle = PETC[p.c];
    if (R3) { ctx.beginPath(); ctx.ellipse(p.x, p.y, max(.5, abs(cos(p.r)) * 2), 1.2, p.r, 0, TAU); ctx.fill(); continue; }
    ctx.fillRect(px, py, w, 2); if (w > 1) ctx.fillRect(px + 1, py + 2, w - 1, 1); // Blütenblatt: 2–4 px, kippt beim Drehen
    ctx.fillStyle = '#fff0f6'; ctx.fillRect(px, py, 1, 1);
  }
  ctx.globalAlpha = 1;
  return any;
}
/* ---- schwebende Labels über Apu (Upgrade-Belohnung) ---- */
var floats = [];
function floatLabel(text, col) { if (floats.length > 6) floats.shift(); floats.push({ s: text, c: col, t: 0, d: 1.6, o: floats.length * 9 }); }
function drawFloats(dt) {
  if (!floats.length || !P) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = fp(6);
  for (var i = floats.length - 1; i >= 0; i--) {
    var f = floats[i]; f.t += dt; if (f.t >= f.d) { floats.splice(i, 1); continue; }
    var k = f.t / f.d, sc = f.t < .12 ? lerp(.5, 1.25, f.t / .12) : f.t < .25 ? lerp(1.25, 1, (f.t - .12) / .13) : 1;
    var x = round(P.x - camX), y = round(P.y - camY - 26 - (pScale() - 1) * 20 - f.o - easeOut(k) * 14 - (bubble && !bubble.hid ? bubbleH + 4 : 0));
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
    ctx.lineWidth = 3; ctx.strokeStyle = '#0a0414'; ctx.strokeText(f.s, 0, 0);
    ctx.fillStyle = f.c; ctx.fillText(f.s, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
}
var RARCOLK = ['cy', 'bl', 'ye', 'rd'];
function upgradeFx(c) { // kleine Belohnung beim Wählen einer Karte
  var tier = 0, ck = 'cy', hx = '#00f0ff', label = '';
  if (c.t === 'w') { var W0 = WEAPONS[c.id]; tier = W0.rar | 0; ck = RARCOLK[tier]; hx = RAR[tier].c; label = '+' + W0.name + ' Lv ' + G.wep[c.id]; if (G.wep[c.id] >= W0.max) { label = W0.name + ' MAX!'; tier = max(tier, 1); } }
  else if (c.t === 'p') { ck = 'mg'; hx = '#ff6be0'; label = '+' + PASSIVES[c.id].name + ' Lv ' + G.pas[c.id]; }
  else if (c.t === 's') { ck = 'cy'; hx = '#9ff8ff'; tier = 1; label = '+' + SKILLS[c.id].name + ' Lv ' + ((G.skLv | 0) + 1); }
  else { ck = 'gr'; hx = '#6dff9a'; label = c.id === 'heal' ? '+40% HP' : TX('+40 Credits'); }
  if (c.ev) { tier = max(tier, c.ev); ck = RARCOLK[c.ev]; hx = RAR[c.ev].c; }
  ring(P.x, P.y, 34 + tier * 10, ck, .45); ring(P.x, P.y, 18 + tier * 6, 'wh', .3);
  part(P.x, P.y, 0, 0, .3, ck, 40 + tier * 10, 3);
  for (var i = 0; i < 22 + tier * 8; i++) { var a = i / (22 + tier * 8) * TAU, v = rr(70, 150 + tier * 30); part(P.x, P.y, cos(a) * v, sin(a) * v, rr(.3, .6), rnd() < .3 ? 'wh' : ck, rnd() < .4 ? 2 : 1, rnd() < .5 ? 1 : 0, 4); }
  floatLabel(label, hx);
  sfx('upgrade', tier);
}
/* ---- Sprechblasen (Apu) ---- */
var LINES = { // Runde 15: entschärft – kürzer, trockener
  idle: ['Leute ohne Glück brauchen wir nicht.', 'Ruhiger Flug bisher.', 'Mehr kommt da nicht?', 'Klinge sauber. Noch.', 'Ich hab Zeit. Ihr nicht.',
    'Gate 7. Wie immer.', 'Kein Handgepäck. Nur die Klinge.', 'Pünktlich, wie immer.', 'Weiter.', 'Gut. Der Nächste.', 'Hier zieht\'s.', 'Durchsage ignoriert.'],
  level: ['Besser.', 'Merk ich.', 'Schärfer.', 'Kleiner Schritt. Reicht.', 'Gut.'],
  boss: ['Da ist er ja.', 'Großer Koffer.', 'Du bist spät, BjörN.', 'Also gut.', 'Na dann.'],
  bossKill: ['Too easy.', 'Gepäck verloren, BjörN?', 'Erledigt.', 'Nächster.', 'Das war\'s.'],
  rboss: ['Stand nicht auf dem Plan.', 'Bitte zur Seite treten.', 'Na gut. Kurz.', 'Noch einer.', 'Zoll? Nur die Klinge.'],
  rbossKill: ['Abgefertigt.', 'Danke für die Truhe.', 'Ab ins Fundbüro.', 'Erledigt.'],
  lowHp: ['Nur ein Kratzer.', 'Okay. Konzentration.', 'Nicht heute.', 'Gemerkt.', 'Ich brauch Ramen.'],
  ult: ['Ein Schnitt.', 'Zu langsam.', 'Ruhe.', 'Sauber.'],
  evo: ['Neue Klinge.', 'Liegt gut in der Hand.', 'Das passt.'],
  streak: ['Wie Butter.', 'Läuft.', 'Massenabfertigung.', 'Weiter so.']
};
var bubbleH = 0, bubble = null, lastLine = '', sayCd = 0, idleT = 30;
function say(kind, force) {
  if (!G || G.dead || fin) return false;
  if (!force && (sayCd > 0 || bubble)) return false;
  var set = (G.char === 'urek' ? LINES_UREK[kind] : G.char === 'kyra' ? LINES_KYRA[kind] : null) || LINES[kind] || LINES.idle, line, g = 0;
  if (kind === 'idle' && G.char === 'apu' && LINES_MAP[G.map] && rnd() < .6) set = LINES_MAP[G.map]; // Runde 8: Sprüche je Map
  line = pick(set);
  while (line === lastLine && g++ < 8) line = pick(set);
  if (line === lastLine) return false;
  lastLine = line; bubble = { s: line, t: 0, d: 2.6 }; sayCd = 7.5; idleT = rr(31, 56); // Runde 15: −20 % Häufigkeit
  sfx('voice');
  return true;
}
function updateSpeech(dt) {
  if (sayCd > 0) sayCd -= dt;
  if (bubble && !bubble.hid) { bubble.t += dt; if (bubble.t >= bubble.d) bubble = null; }
  idleT -= dt; if (idleT <= 0) { if (!say('idle')) idleT = 4; }
  if (P.hp / ST.maxHp < .3 && !(G.lowHpT > G.t)) { G.lowHpT = G.t + 31; say('lowHp', true); }
  G.killWin = max(0, G.killWin - dt * 14); // ~>45 Kills in wenigen Sekunden = Serie
  if (G.killStreakCd > 0) G.killStreakCd -= dt;
  if (G.killWin > 45 && G.killStreakCd <= 0) { G.killStreakCd = 37.5; G.killWin = 0; say('streak'); }
}
function wrapLines(s, maxW) {
  var words = s.split(' '), out = [], cur = '';
  for (var i = 0; i < words.length; i++) {
    var tst = cur ? cur + ' ' + words[i] : words[i];
    if (ctx.measureText(tst).width > maxW && cur) { out.push(cur); cur = words[i]; } else cur = tst;
  }
  if (cur) out.push(cur);
  return out;
}
function alertBox() { // Bildschirm-Rechteck des Alarm-Banners in Welt-Bildschirmkoordinaten (Sprechblasen warten, solange sie es überdecken würden)
  if (!(alertT > 0) || fin || !alertTxt) return null;
  var k = 1 / (hudK || 1), sc = min(1.6, alertT > 1.7 ? 1 + (alertT - 1.7) * 1.5 : 1) * k, fz = alertTxt.length > 14 ? 12 : 17;
  ctx.font = fh(fz); var w = ctx.measureText(alertTxt).width;
  if (alertSub) { ctx.font = fp(7); w = max(w, ctx.measureText(alertSub).width); }
  var cx = VW / 2, cy = hudAYw * k;
  return [cx - w / 2 * sc - 10, cy - (fz + 8) * sc, cx + w / 2 * sc + 10, cy + (alertSub ? 22 : 8) * sc + 10];
}
function overlapsAlert(AB, x, y, w, h) { return !!AB && x < AB[2] && x + w > AB[0] && y < AB[3] && y + h > AB[1]; }
function bubBox(x, y, w, h, tl, fill, col, al) { // Sprechblase: gekappte Ecken, dünner Neonrand, Spitze bei tl
  var c = 3.5; ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c); ctx.lineTo(x + w - c, y + h); if (tl != null) { ctx.lineTo(tl + 4, y + h); ctx.lineTo(tl, y + h + 6); ctx.lineTo(tl - 2.5, y + h); } ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath();
  ctx.globalAlpha = al; ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(4,2,14,.7)'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
}
function drawBubble() { if (R3 && (r3Cl || ult)) return;
  if (!bubble || !P || G.dead || fin) return;
  var AB = alertBox();
  var b = bubble, k = b.t, pop = k < .12 ? easeOut(k / .12) : 1, fade = b.d - k < .25 ? (b.d - k) / .25 : 1;
  ctx.font = fp(6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  var ls = wrapLines(b.s, 120), w = 0, i;
  for (i = 0; i < ls.length; i++) w = max(w, ctx.measureText(ls[i]).width);
  var bw = round(w + 10), bh = ls.length * 9 + 6; bubbleH = bh; var px = round(P.x - camX), py = round(P.y - camY - 16 - (pScale() - 1) * 20); // Runde 15: über dem Kopf, auch bei großer Figur
  var bx = round(clamp(px - bw / 2, 2, VW - bw - 2)), by = round(py - bh - 6);
  b.hid = overlapsAlert(AB, bx - 2, by - 2, bw + 4, bh + 10); // Playtest 3: nicht unter dem Boss-/Alarm-Banner – Blase wartet
  if (b.hid) { ctx.textBaseline = 'alphabetic'; return; }
  ctx.save(); ctx.globalAlpha = fade;
  ctx.translate(px, py); ctx.scale(pop, pop); ctx.translate(-px, -py);
  // Runde 16: glatte, halbtransparente Blase mit gekappten Ecken
  bubBox(bx, by, bw, bh, clamp(px, bx + 8, bx + bw - 8), 'rgba(236,244,255,.8)', '#00d8f0', fade);
  ctx.fillStyle = '#1a0f2e';
  for (i = 0; i < ls.length; i++) ctx.fillText(ls[i], bx + bw / 2, by + 7 + i * 9);
  ctx.restore(); ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
}
/* ---- Fadenkreuz (statt System-Cursor über dem Canvas) ---- */
function drawCursor() { // Playtest 4: +20 % größer, stärkerer Kontrast (schwarzer Rand + weiße Kontur + Farbe + Glow)
  if (!mouse.has || mode !== 'play' || !G || paused || levelOpen || evoOpen || ended) return;
  var x = mouse.x * S, y = mouse.y * S, k = DPR * 1.1, t = realT, rdy = G.ult >= 1 && !ult && !fin; // Runde 8: Fadenkreuz +10 %
  var pul = 1 + .08 * sin(t * (rdy ? 9 : 4)), r = 13.2 * k * pul, gap = 4.8 * k, len = 9.6 * k;
  var col = rdy ? (floor(t * 6) % 2 ? '#ffe600' : '#ff2bd6') : '#00f0ff';
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = rdy ? .6 : .42; var gs = r * 2.6; ctx.drawImage(glowSpr(rdy ? 'ye' : 'cy'), x - gs, y - gs, gs * 2, gs * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1; ctx.lineCap = 'square';
  for (var pass = 0; pass < 3; pass++) {
    ctx.strokeStyle = pass === 0 ? 'rgba(0,0,0,.95)' : pass === 1 ? '#ffffff' : col; ctx.lineWidth = (pass === 0 ? 7.5 : pass === 1 ? 4.2 : 2.4) * k;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - len + gap, y); ctx.lineTo(x - r + gap, y); ctx.moveTo(x + r - gap, y); ctx.lineTo(x + r + len - gap, y);
    ctx.moveTo(x, y - r - len + gap); ctx.lineTo(x, y - r + gap); ctx.moveTo(x, y + r - gap); ctx.lineTo(x, y + r + len - gap);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#000'; ctx.fillRect(x - 3.2 * k, y - 3.2 * k, 6.4 * k, 6.4 * k);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1.6 * k, y - 1.6 * k, 3.2 * k, 3.2 * k);
  ctx.globalAlpha = 1;
}

/* ======================= BjörN Prime · Boss-Sprüche · Gast-Elite · Durchsagen · Erfolge ======================= */
/* ---- Boss-Sprüche (erste Zeile = Auftritt) ---- */
var BOSS_LINES = [
  ['Dein Boarding ist storniert.', 'Ab aufs Förderband.', 'Kein Platz im Gepäckfach.', 'Gepäckkontrolle. Arme hoch.'],
  ['Fehler 10/24: Gegner nicht gefunden.', 'Neustart in 3 ... 2 ... 1 ...', 'Bitte warten. Update läuft.', 'Zugriff verweigert.'],
  ['Zu langsam für die Startbahn.', 'Nachbrenner an.', 'Ich lande nicht. Nie.', 'Vollgas durch die Kontrolle.'],
  ['Ich bin das Übergepäck.', 'Verspätung: unbestimmt.', 'Schwimmweste anlegen.', 'Notlandung. Auf dir.'],
  ['Tower an Boden: Landeerlaubnis verweigert.', 'Radar erfasst. Ziel markiert.', 'Startbahn frei. Für mich.', 'Alle Staffeln: Abfangkurs.']
];
var PRIME_ENR_LINES = ['Mayday. Notfallprotokoll aktiv.', 'Code Rot. Alle Lichter auf Angriff.', 'Luftraum gesperrt. Für immer.'];
var talks = [];   // Sprechblasen über Bossen / Gast-Elite: {e, s, t, d, big}
function entTalk(e, s, big) {
  for (var i = talks.length - 1; i >= 0; i--) if (talks[i].e === e) talks.splice(i, 1);
  if (talks.length >= 4) talks.shift();
  talks.push({ e: e, s: s, t: 0, d: big ? 3.4 : 2.8, big: !!big });
  sfx(big ? 'bossVoice' : 'voice');
}
function bossTalkTick(e, dt) {
  if (e.talkT === undefined || fin) return;
  e.talkT -= dt;
  if (e.talkT <= 0) {
    e.talkT = rr(12.5, 19); // Runde 15: −20 %
    var L = e.lines || BOSS_LINES[e.bi] || BOSS_LINES[0], s = pick(L.slice(1));
    if (e.prime && e.enr && rnd() < .5) s = pick(PRIME_ENR_LINES);
    entTalk(e, s, true);
  }
}
function updateTalks(dt) {
  for (var i = talks.length - 1; i >= 0; i--) { var k = talks[i]; if (!k.hid) k.t += dt; if (k.t >= k.d || k.e.dead) talks.splice(i, 1); }
}
function drawTalks() { if (R3 && ult) return;
  if (!talks.length || !G || fin || G.dead) return;
  var AB = alertBox();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (var i = 0; i < talks.length; i++) {
    var b = talks[i], e = b.e, big = b.big, k3 = R3 ? .8 : 1, fs = (big ? 8 : 6) * k3, lh = (big ? 11 : 9) * k3;
    ctx.font = fp(fs);
    var ls = wrapLines(b.s, big ? 190 : 120), w = 0, j;
    for (j = 0; j < ls.length; j++) w = max(w, ctx.measureText(ls[j]).width);
    var bw = round(w + (big ? 14 : 10)), bh = ls.length * lh + (big ? 8 : 6);
    var top = e.boss ? (sget(e.type, 0, false, false).height * (e.sc || 2)) / 2 + 4 : e.r + 14;
    var ax = round(e.x - camX), ay = round(e.y - camY - top);
    var bx = round(clamp(ax - bw / 2, 3, VW - bw - 3)), by = round(clamp(ay - bh - 6, e.boss ? 76 : 50, VH - bh - 28));
    b.hid = overlapsAlert(AB, bx - 3, by - 9, bw + 6, bh + 15);
    if (b.hid) { ctx.font = fp(fs); continue; }
    var pop = b.t < .14 ? easeOut(b.t / .14) : 1, fade = b.d - b.t < .3 ? (b.d - b.t) / .3 : 1;
    var col = big ? cstr(e.col || 'rd', 1) : '#ffc21a', tcol = big ? '#ffffff' : '#ffe9a0';
    ctx.save(); ctx.globalAlpha = fade;
    var pcx = bx + bw / 2, pcy = by + bh;
    ctx.translate(pcx, pcy); ctx.scale(pop, pop); ctx.translate(-pcx, -pcy);
    var tl = ax > 0 && ax < VW && ay > 40 && ay < VH ? clamp(ax, bx + 8, bx + bw - 8) : null;
    bubBox(bx, by, bw, bh, tl, big ? 'rgba(24,8,34,.82)' : 'rgba(34,24,8,.8)', col, fade);
    // Namensschild
    var nm = e.boss ? (e.prime ? 'BjörN Prime' : (e.bname || BOSS_NAMES[e.bi]).split(' · ')[0]) : e.elite;
    ctx.font = fp(5);
    var nw = ctx.measureText(nm).width + 6;
    ctx.fillStyle = col; skewBar(bx + 4, by - 6.5, nw + 2, 7.5, 2.5); ctx.fill(); nw += 4;
    ctx.fillStyle = '#0a0414'; ctx.fillText(nm, bx + 3 + nw / 2, by - 3);
    // Text
    ctx.font = fp(fs);
    for (j = 0; j < ls.length; j++) {
      var ly = by + (big ? 4 : 3) + lh / 2 + j * lh + 1;
      ctx.fillStyle = '#000'; ctx.fillText(ls[j], pcx + 1, ly + 1);
      ctx.fillStyle = tcol; ctx.fillText(ls[j], pcx, ly);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
}
function worldLabel(s, x, y, col) {
  ctx.font = fp(5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#140800'; ctx.strokeText(s, round(x), round(y));
  ctx.fillStyle = col; ctx.fillText(s, round(x), round(y));
  ctx.textBaseline = 'alphabetic';
}

/* ---- BjörN Prime: Muster, Radar, Landebahn, Drohnen-Staffel, Phase 2, Finale ---- */
var RADAR_TELE = 1.0;
var lanes = [];
function primePattern(e, c) {
  e.dirS = c % 2 ? -1 : 1;
  var m = c % 3;
  if (!e.enr) {
    e.chaseN = 1.25;
    if (m === 0) return [['charge', .55], ['radar', 3.4, 1], ['wait', .5]];
    if (m === 1) return [['lanes', .5, 1], ['wait', .9], ['squad', .95, 8], ['wait', .5]];
    return [['charge', .6], ['spiral', 2.3, 2], ['wait', .35], ['tele', .6], ['dash', .42, 380], ['wait', .45]];
  }
  e.chaseN = .95;
  if (m === 0) return [['lanes', .35, 2], ['wait', .55], ['charge', .5], ['radar', 3.8, 2], ['wait', .45]];
  if (m === 1) return [['squad', .85, 12], ['wait', .2], ['charge', .5], ['spiral', 2.5, 3], ['wait', .4]];
  return [['tp'], ['wait', .3], ['ring', 0, 22], ['wait', .4], ['tele', .5], ['dash', .4, 430], ['wait', .2], ['lanes', .4, 1], ['wait', .5]];
}
function startRadar(e, n) {
  var dir = rnd() < .5 ? 1 : -1, toP = atan2(P.y - e.y, P.x - e.x);
  e.radar = { a: toP - dir * 1.3, dir: dir, w: e.enr ? 1.12 : .95, t: 0, n: n, len: 215 };
  sfx('radar');
}
function updateRadar(e, dt) {
  var r = e.radar; if (!r) return;
  r.t += dt;
  if (r.t < RADAR_TELE) return; // Vorwarnung: Strahl steht still
  r.a += r.dir * r.w * dt;
  if (rnd() < .5) { var ra = r.a + ((rnd() * r.n) | 0) * TAU / r.n, rl = rr(.3, 1) * r.len; part(e.x + cos(ra) * rl, e.y + sin(ra) * rl, rr(-20, 20), rr(-20, 20), .3, e.enr ? 'rd' : 'gr', 1, 0, 3); }
  if (G.dead) return;
  var dx = P.x - e.x, dy = P.y - e.y, d = sqrt(dx * dx + dy * dy);
  if (d > r.len + P.r || d < e.r * .5) return;
  var pa = atan2(dy, dx);
  for (var k = 0; k < r.n; k++) {
    var diff = abs(wrapA(pa - (r.a + k * TAU / r.n)));
    if (diff < PI / 2 && sin(diff) * d < 4 + P.r) { hurt(16); break; }
  }
}
function spawnLanes(e, mode) {
  var a = atan2(P.y - e.y, P.x - e.x), tele = e.enr ? 1.0 : 1.2;
  laneSet(P.x, P.y, a, tele, e);
  if (mode === 2) laneSet(P.x, P.y, a + PI / 2, tele + .8, e);
  sfx('runway');
}
function laneSet(x0, y0, a, tele, e) {
  var nx = -sin(a), ny = cos(a), sh = rr(-16, 16), n = 5, sp = 56;
  for (var i = 0; i < n; i++) {
    var off = (i - (n - 1) / 2) * sp + sh;
    if (lanes.length < 16) lanes.push({ x: x0 + nx * off, y: y0 + ny * off, a: a, len: 540, w: 26, t: 0, tele: tele, fired: false, dmg: 20, red: !!e.enr });
  }
}
function updateLanes(dt) {
  var fx = false;
  for (var i = lanes.length - 1; i >= 0; i--) {
    var L = lanes[i]; L.t += dt;
    if (L.t >= L.tele && L.t < L.tele + .12) {
      if (!L.fired) { L.fired = true; fx = true; for (var k = 0; k < 6; k++) { var o = rr(-.5, .5) * L.len; burst(L.x + cos(L.a) * o, L.y + sin(L.a) * o, 3, L.red ? 'rd' : 'ye', 140, .35, 2); } }
      if (!G.dead) {
        var dx = P.x - L.x, dy = P.y - L.y, al = dx * cos(L.a) + dy * sin(L.a), pp = -dx * sin(L.a) + dy * cos(L.a);
        if (abs(pp) < L.w / 2 + P.r * .5 && abs(al) < L.len / 2) hurt(L.dmg);
      }
    }
    if (L.t > L.tele + .4) { lanes[i] = lanes[lanes.length - 1]; lanes.pop(); }
  }
  if (fx) { sfx('zap'); sfx('boom'); addTrauma(.18); }
}
function spawnSquad(e) {
  var s = e.sq; if (!s) return; e.sq = null;
  var dx = cos(s.a), dy = sin(s.a), px = -dy, py = dx, sx = s.cx - dx * 250, sy = s.cy - dy * 250;
  for (var j = 0; j < s.n; j++) {
    var rank = (j + 1) >> 1, side = j === 0 ? 0 : (j % 2 ? 1 : -1);
    var m = spawnEnemy(e.enr && j % 4 === 3 ? 'tdrone' : 'drone', sx - dx * rank * 14 + px * side * rank * 14, sy - dy * rank * 14 + py * side * rank * 14, hpMul(G.t));
    if (m) { m.mx = dx; m.my = dy; m.mt = 5.5; m.spd = 128; m.col = e.enr ? 'rd' : 'cy'; burst(m.x, m.y, 4, m.col, 60, .3); }
  }
  sfx('zap');
}
function primeEnrage(e) {
  e.enr = true; e.shield = 1.6; e.step = null; e.bq = [['wait', 1.6]]; e.chase = 0; e.radar = null; e.sq = null; e.tele = 0;
  e.type = 'bjorn4r'; e.col = 'rd'; e.spd *= 1.2;
  lanes.length = 0; ebul.length = 0;
  query(e.x, e.y, 160, function (q, dx, dy) { if (!q.boss) { var a = atan2(dy, dx); q.kx += cos(a) * 420; q.ky += sin(a) * 420; } });
  ring(e.x, e.y, 120, 'rd', .7); ring(e.x, e.y, 80, 'ye', .5); burst(e.x, e.y, 60, 'rd', 260, .9, 2); burst(e.x, e.y, 30, 'ye', 200, .7, 2);
  flashC = max(flashC, .6); flashCK = 'rd'; addTrauma(.8); punch(.8, 1, .9, .8);
  sfx('siren'); sfx('rage'); sfx('boom', true);
  showAlert(TX('NOTFALLPROTOKOLL'), 'BjörN Prime · Phase 2', 'rd', 2.4);
  entTalk(e, pick(PRIME_ENR_LINES), true); e.talkT = rr(10, 14);
}
function primeDeathFx(e) {
  if (SRC === 'finale') G.primeFin = true; else G.primeKill = true;
  lanes.length = 0; ebul.length = 0;
  flashW = max(flashW, .9); addTrauma(1); punch(1.3, 1.8, 1.4, 1.8); flashC = .6; flashCK = 'ye';
  for (var i = 0; i < 4; i++) ring(e.x, e.y, 70 + i * 60, i % 2 ? 'ye' : 'cy', .6 + i * .2);
  burst(e.x, e.y, 80, 'ye', 340, 1.1, 2); burst(e.x, e.y, 50, 'cy', 280, 1, 2); burst(e.x, e.y, 40, 'wh', 360, .8, 2);
  part(e.x, e.y, 0, 0, .6, 'ye', 200, 3);
  groundCrack(e.x, e.y, 170, 16, '#ffe600'); shockRings(e.x, e.y, 160, 'ye', 'cy');
  sfx('ultBoom'); sfx('boom', true);
  if (SRC !== 'finale') { sakura(4, 1.5); achCheck(); }
}
function updatePrimeFinale(dt) {
  var e = fin.prime; if (!e || e.dead) return;
  if (!fin.pcut && fin.t >= 1.45) { // ein gewaltiger Schnitt durch den Tower
    fin.pcut = true; fin.pcT = fin.t; sfx('slashBig'); sfx('shing'); flashC = max(flashC, .5); flashCK = 'wh'; addTrauma(.6); punch(.7, .9, .8, .9);
    for (var k = 0; k < 14; k++) { var o = rr(-1, 1) * 60; burst(e.x + cos(fin.pa) * o, e.y + sin(fin.pa) * o, 2, k % 2 ? 'wh' : 'ye', 180, .4, 2); }
  }
  if (fin.t >= 1.85 && !fin.pboom) {
    e.split = fin.t - 1.85;
    if (rnd() < .8) { var so = rr(-1, 1) * 50; part(e.x + cos(fin.pa) * so, e.y + sin(fin.pa) * so, rr(-80, 80), rr(-100, 20), .4, rnd() < .5 ? 'ye' : 'wh', 2, 1, 3); }
  }
  if (!fin.pboom && fin.t >= 2.95) {
    fin.pboom = true; fin.pbT = fin.t; e.split = null; e.shield = 0;
    SRC = 'finale'; hitEnemy(e, round(e.hp + 1), true, fin.pa, 0, true);
    flashW = 1; trauma = 1; sakura(6, 2.5);
  }
}
function drawSplitBoss(e, spr, w, h, hov) {
  var s = e.split, a = fin ? fin.pa : 0, sep = easeOut(min(1, s / .8)) * 20 + s * 8, ca = cos(a), sa = sin(a), nx = -sa, ny = ca;
  for (var side = -1; side <= 1; side += 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e.x - ca * 200, e.y - sa * 200); ctx.lineTo(e.x + ca * 200, e.y + sa * 200);
    ctx.lineTo(e.x + ca * 200 + nx * side * 200, e.y + sa * 200 + ny * side * 200); ctx.lineTo(e.x - ca * 200 + nx * side * 200, e.y - sa * 200 + ny * side * 200);
    ctx.closePath(); ctx.clip();
    ctx.translate(round(nx * side * sep + ca * side * sep * .35), round(ny * side * sep + sa * side * sep * .35));
    ctx.translate(e.x, e.y); ctx.rotate(side * s * .12); ctx.translate(-e.x, -e.y);
    ctx.drawImage(spr, round(e.x - w / 2), round(e.y - h / 2 + hov), w, h);
    ctx.restore();
  }
}
function drawPrimeGround(t) {
  var i, e;
  // Landebahn-Telegraphen: beleuchtete Streifen mit Lauflicht + Fortschritt
  for (i = 0; i < lanes.length; i++) {
    var L = lanes[i]; if (L.fired) continue;
    var p = clamp(L.t / L.tele, 0, 1), hl = L.len / 2, hw = L.w / 2, lc = L.red ? '#ff2650' : '#ffb020', lb = L.red ? '#ffd0d8' : '#fff2c0';
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
    ctx.globalAlpha = .38 + .2 * p; ctx.fillStyle = '#07070c'; ctx.fillRect(-hl, -hw, L.len, L.w);
    ctx.globalAlpha = .1 + .3 * p; ctx.fillStyle = lc; ctx.fillRect(-hl, -hw + 2, L.len * p, L.w - 4);
    ctx.globalAlpha = .55; ctx.fillStyle = '#e8e8f0';
    for (var x = -hl + 8; x < hl - 8; x += 18) ctx.fillRect(x, -.5, 9, 1);
    var ph = floor(t * 26);
    for (var j = 0, xx = -hl + 3; xx < hl - 2; xx += 9, j++) {
      var on = ((j - ph) % 6 + 6) % 6 === 0;
      ctx.globalAlpha = on ? 1 : .6; ctx.fillStyle = on ? lb : lc;
      ctx.fillRect(round(xx), -hw, 2, 2); ctx.fillRect(round(xx), hw - 2, 2, 2);
    }
    ctx.globalAlpha = .8 * (.5 + .5 * abs(sin(t * 14))); ctx.fillStyle = '#ffffff';
    for (j = -hw + 4; j < hw - 3; j += 4) { ctx.fillRect(-hl + 2, j, 6, 2); ctx.fillRect(hl - 8, j, 6, 2); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (i = 0; i < en.length; i++) {
    e = en[i]; if (!e.prime || e.dead) continue;
    // Radar-Vorwarnung
    var r = e.radar;
    if (r && r.t < RADAR_TELE) {
      var pu = .45 + .45 * abs(sin(t * 16)), col = cstr(e.enr ? 'rd' : 'gr', 1);
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.globalAlpha = .3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(e.x, e.y, r.len, 0, TAU); ctx.stroke();
      ctx.globalAlpha = pu; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
      for (var k = 0; k < r.n; k++) { var aa = r.a + k * TAU / r.n; ctx.beginPath(); ctx.moveTo(e.x + cos(aa) * e.r, e.y + sin(aa) * e.r); ctx.lineTo(e.x + cos(aa) * r.len, e.y + sin(aa) * r.len); ctx.stroke(); }
      ctx.setLineDash([]);
      for (k = 0; k < r.n; k++) { // Drehrichtungs-Pfeile
        for (var rad = 70; rad <= 150; rad += 80) {
          var a0 = r.a + k * TAU / r.n, a1 = a0 + r.dir * .55;
          ctx.globalAlpha = pu; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, rad, min(a0, a1), max(a0, a1)); ctx.stroke();
          var hx = e.x + cos(a1) * rad, hy = e.y + sin(a1) * rad, ta = a1 + r.dir * PI / 2;
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx + cos(ta) * 5, hy + sin(ta) * 5); ctx.lineTo(hx + cos(ta + 2.5) * 5, hy + sin(ta + 2.5) * 5); ctx.lineTo(hx + cos(ta - 2.5) * 5, hy + sin(ta - 2.5) * 5); ctx.closePath(); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    // Drohnen-Staffel: Anflugkorridor
    var s = e.sq;
    if (s) {
      var dx = cos(s.a), dy = sin(s.a), px = -dy, py = dx, ln = 300, cw = 34;
      ctx.save(); ctx.translate(s.cx, s.cy); ctx.rotate(s.a);
      ctx.globalAlpha = .14 + .1 * abs(sin(t * 10)); ctx.fillStyle = e.enr ? '#ff2650' : '#00f0ff'; ctx.fillRect(-ln, -cw, ln * 2, cw * 2);
      ctx.globalAlpha = .8; ctx.fillRect(-ln, -cw, ln * 2, 1); ctx.fillRect(-ln, cw - 1, ln * 2, 1);
      ctx.strokeStyle = e.enr ? '#ff8aa0' : '#bff8ff'; ctx.lineWidth = 2;
      for (var cxv = -ln + ((t * 140) % 40); cxv < ln; cxv += 40) { ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(cxv - 6, -10); ctx.lineTo(cxv + 2, 0); ctx.lineTo(cxv - 6, 10); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
      worldLabel(TX('STAFFEL IM ANFLUG'), s.cx - dx * 150 + px * (cw + 8), s.cy - dy * 150 + py * (cw + 8), e.enr ? '#ff5070' : '#7ff6ff');
    }
  }
}
function drawPrimeLight(t) {
  var i, e;
  for (i = 0; i < lanes.length; i++) {
    var L = lanes[i];
    if (!L.fired) continue;
    var f = 1 - (L.t - L.tele) / .4; if (f <= 0) continue;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
    ctx.globalAlpha = .5 * f; ctx.fillStyle = L.red ? '#ff2650' : '#ffb020'; ctx.fillRect(-L.len / 2, -L.w / 2 - 2, L.len, L.w + 4);
    ctx.globalAlpha = .9 * f; ctx.fillStyle = '#ffffff'; ctx.fillRect(-L.len / 2, -L.w * .3 * f, L.len, L.w * .6 * f);
    ctx.restore();
  }
  for (i = 0; i < en.length; i++) {
    e = en[i]; if (!e.prime || e.dead) continue;
    var r = e.radar, ck = e.enr ? 'rd' : 'gr';
    if (r && r.t >= RADAR_TELE) {
      for (var k = 0; k < r.n; k++) {
        var a = r.a + k * TAU / r.n;
        for (var sl = 0; sl < 6; sl++) { // Nachleuchten (Radar-Fächer)
          var a1 = a - r.dir * sl * .08, a2 = a - r.dir * (sl + 1) * .08;
          ctx.globalAlpha = .2 * (1 - sl / 6); ctx.fillStyle = cstr(ck, 1);
          ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + cos(a1) * r.len, e.y + sin(a1) * r.len); ctx.lineTo(e.x + cos(a2) * r.len, e.y + sin(a2) * r.len); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = .55; ctx.strokeStyle = cstr(ck, 1); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + cos(a) * r.len, e.y + sin(a) * r.len); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + cos(a) * r.len, e.y + sin(a) * r.len); ctx.stroke();
        glowAt(ck, e.x + cos(a) * r.len, e.y + sin(a) * r.len, 14, .8);
      }
    }
    if (e.step && e.step[0] === 'charge') {
      var cp = 1 - clamp(e.stT / (e.step[1] || .5), 0, 1), cr = lerp(78, e.r, cp);
      ctx.globalAlpha = .4 + .6 * cp; ctx.strokeStyle = cstr(e.col, 1); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, cr, 0, TAU); ctx.stroke();
      glowAt(e.col, e.x, e.y, e.r * 2 * (1 + cp), .25 + .35 * cp);
    }
    if (e.shield > 0) glowAt(floor(t * 12) % 2 ? 'rd' : 'ye', e.x, e.y, e.r * 3.2, .55);
    else if (e.enr) glowAt('rd', e.x, e.y, e.r * 2.8, .18 + .1 * abs(sin(t * 5)));
  }
  // Finale: Schnittlinie durch BjörN Prime
  if (fin && fin.prime && fin.pcut && !fin.pboom) {
    var fe = fin.prime, age = fin.t - fin.pcT, g = min(1, age / .1), len = 120 * g, ca = cos(fin.pa), sa = sin(fin.pa);
    ctx.globalAlpha = .6; ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(fe.x - ca * len, fe.y - sa * len); ctx.lineTo(fe.x + ca * len, fe.y + sa * len); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fe.x - ca * len, fe.y - sa * len); ctx.lineTo(fe.x + ca * len, fe.y + sa * len); ctx.stroke();
    glowAt('ye', fe.x, fe.y, 50 + 30 * (fe.split || 0), .7);
  }
  ctx.globalAlpha = 1;
}

/* ---- Gast-Elite (Freunde) ---- */
var FRIENDS = {
  Heiko:   { line: 'dagger', l: ['Halbe Sachen? Nicht mit mir!', 'Heute mal mit ganzem Herzen!'] },
  Henk:    { line: 'laser',  l: ['Ich hasse nur verspätete Flüge!', 'Ein bisschen Hass muss sein.'] },
  Dean:    { line: 'emp',    l: ['Mir ist irgendwie flau im Magen ...', 'Bakterien? Das sind Freunde!'] },
  Dominik: { line: 'dagger', l: ['Dolch poliert, Frisur sitzt.', 'Spitze Bemerkung gefällig?'] },
  Dennis:  { line: 'chain',  l: ['Hat wer meine Donnerfaust gesehen?', 'Gleich donnert\'s, Apu!'] },
  Lennart: { line: 'laser',  l: ['Lanze bereit, Boarding bereit!', 'Ich hab die Startbahn vermessen.'] },
  Daniel:  { line: 'rapier', l: ['En garde, Apu!', 'Ein Stich, ein Lacher!'] },
  Felix:   { line: 'emp',    l: ['Verflucht gutes Timing!', 'Ich verfluch dich - nett gemeint!'] },
  Justyn:  { line: 'knife',  l: ['Die Jagdsaison ist eröffnet!', 'Mein Messer kommt immer zurück.'] },
  Ludwig:  { line: 'drone',  l: ['Achtung, breite Axt!', 'Ich passe in kein Handgepäck.'] },
  Moritz:  { line: 'katana', l: ['Bei Mondschein kämpf ich am besten.', 'Halbmond, ganzer Einsatz!'] },
  Nico:    { line: 'club',   l: ['Nagelneu und kampfbereit!', 'Keule frisch geschliffen!'] },
  Paul:    { line: 'arrow',  l: ['Pippifax! Fang mich doch!', 'Pfeil schneller als dein Schatten!'] },
  Philipp: { line: 'rapier', l: ['Panzer an, Spaß an!', 'Durch jede Sicherheitskontrolle!'] },
  'Sören': { line: 'sling',  l: ['Sorgfältig zielen ... und los!', 'Steine? Sorgfältig ausgewählt.'] },
  Tom:     { line: 'club',   l: ['Terror? Nur auf der Tanzfläche!', 'Wer hat hier Lust auf Keule?'] },
  Rojhat:  { line: 'katana', l: ['Rache serviert man am Gate.', 'Klinge gegen Klinge, Bruder!'] }
};
var FRIEND_NAMES = Object.keys(FRIENDS);
var GOLDC = {};
function goldSil(type, f, flip) {
  f = (f | 0) % sprFrames(type); var k = type + '|' + f + (flip ? 'f' : ''); if (GOLDC[k]) return GOLDC[k];
  var src = sget(type, f, flip, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#ffc21a'; x.fillRect(0, 0, c.width, c.height);
  return (GOLDC[k] = c);
}
function spawnElite(name) {
  if (!G) return null;
  if (!FRIENDS[name]) {
    var pool = FRIEND_NAMES.filter(function (n) { return !G.eliteUsed[n]; });
    if (!pool.length) { G.eliteUsed = {}; pool = FRIEND_NAMES.slice(); }
    name = pick(pool);
  }
  G.eliteUsed[name] = 1;
  if (en.length >= ECAP) { for (var i = en.length - 1; i >= 0; i--) if (!en[i].boss && !en[i].elite) { en[i] = en[en.length - 1]; en.pop(); break; } }
  var t = tS(), ET = mapDef().elite, type = ET ? (t < 200 ? ET[0] : t < 480 ? ET[1] : ET[2]) : t < 150 ? 'bag' : t < 320 ? 'cyborg' : 'mech', a = rnd() * TAU;
  var e = spawnEnemy(type, P.x + cos(a) * 150, P.y + sin(a) * 110, hpMul(t) * (type === 'mech' ? 5 : ETYPES[type].big ? 1.6 : 9));
  if (!e) return null;
  e.elite = name; e.spd *= 1.25; e.col = 'ye'; e.dmg = round(e.dmg * 1.3); e.xp *= 6; e.kbr = max(e.kbr, .5); e.r += 1;
  var ehp = max(e.mhp, dpsEst() * 4.5); e.hp = e.mhp = round(ehp); // Runde 8: Gast-Elite hält mindestens ~4 s
  initMob(e);
  ring(e.x, e.y, 36, 'ye', .5); ring(e.x, e.y, 20, 'wh', .3); burst(e.x, e.y, 26, 'ye', 160, .6, 2);
  showAlert(TX('GAST-ELITE'), name + TX(' ist gelandet!'), 'ye', 2.2); sfx('elite');
  entTalk(e, pick(FRIENDS[name].l), false);
  return e;
}
function updateElites(dt) {
  if (dbgNoSpawn) return;
  G.eliteT -= dt;
  if (G.eliteT > 0 || G.t < 60 || G.t > runLen() - 38) return;
  var alive = 0, boss = false;
  for (var i = 0; i < en.length; i++) { if (en[i].dead) continue; if (en[i].elite) alive++; if (en[i].boss && en[i].rb == null) boss = true; }
  if (boss || alive >= 2) { G.eliteT = 6; return; }
  G.eliteT = rr(60, 90) / arcK('elite'); // Runde 15: Arcana-Fluch Elite-Spawns
  spawnElite();
}
function eliteDown(e) {
  G.eliteKills++;
  items.push({ k: 'chest', x: e.x, y: e.y, ph: 0, fr: e.elite }); paxCheck(e.elite);
  for (var i = 0; i < 4; i++) dropGem(e.x + rr(-10, 10), e.y + rr(-10, 10), 5);
  ring(e.x, e.y, 50, 'ye', .5); burst(e.x, e.y, 30, 'ye', 200, .7, 2);
  showAlert(TX('GAST-ELITE BESIEGT'), e.elite + TX(' lässt eine Diamant-Truhe da!'), 'ye', 2.2); sfx('chest');
  for (i = talks.length - 1; i >= 0; i--) if (talks[i].e === e) talks.splice(i, 1);
  achCheck();
}
function friendBoost(fr) { // Gast-Truhe ohne mögliche Evolution: bringt die Linie des Freundes voran
  var LN = FRIENDS[fr].line, W0, msg = null;
  if (G.char !== 'apu' && LN === 'katana') LN = kitOf().weapon; // Runde 8: Urek/Kyra tragen kein Katana
  var own = lineOwned(LN);
  if (redWep()) return false; // rote Waffen dulden keine anderen Waffen
  if (!own) {
    if (G.wepOrder.length >= MAXW) return false;
    G.wepOrder.push(LN); G.wep[LN] = min(2, WEAPONS[LN].max); if (discover(LN)) G.found.push(LN);
    msg = WEAPONS[LN].name + TX(' erhalten!');
  } else {
    W0 = WEAPONS[own];
    var EL0 = evoL(W0).filter(function (ev) { return pasOk(ev.pas); }), ev0 = EL0.filter(function (ev) { return pl(ev.pas) > 0; })[0] || EL0[0];
    var pas = ev0 ? ev0.pas : W0.trans ? W0.trans.pas : null, need = ev0 ? 1 : TRANS_LV;
    if (W0.rar < 2 && G.wep[own] < W0.max) { G.wep[own] = min(W0.max, G.wep[own] + 2); msg = W0.name + TX(' +2 Stufen!'); }
    else if (pas && pl(pas) < need && (G.pas[pas] || G.pasOrder.length < MAXP)) {
      if (!G.pas[pas]) G.pasOrder.push(pas);
      G.pas[pas] = min(5, pl(pas) + 1); msg = PASSIVES[pas].name + TX(' Stufe ') + G.pas[pas] + '!';
    }
  }
  if (!msg) return false;
  recalc(); persist();
  showAlert(TX('GAST-TRUHE · ') + fr.toUpperCase(), msg, 'ye', 2.4); floatLabel(msg, '#ffc21a'); sfx('upgrade', 2);
  ring(P.x, P.y, 60, 'ye', .5); burst(P.x, P.y, 30, 'ye', 160, .6, 2);
  return true;
}

/* ======================= Story „Boarding verweigert" (25.12.) =======================
   Ohne Dialoge und Pausen: ein Kapitel im Endscreen beim ersten Classic-Sieg je Map (save.story), Durchsagen je Fortschritt, andere BjörN-Sprüche nach dem
   Casino und die Passagierliste (Hauptmenü): 17 Freunde checken ein, sobald ihr Gast-Elite besiegt ist (save.pax), dazu Apu, Urek und Kyra.
   Nächster Schritt später: Rabenstadt (5. Map, der Rabe gibt die Karten). */
var STORY = {
  ch: {
    airport: { t: 'Kapitel 1 · Flug gestrichen', s: 'Zwanzig Tickets nach Rabenstadt, Flug AOD-1024. Dann streicht BjörN den Flug. Am leeren Schalter liegt nur ein Gutschein: „Einmal Karaoke, gültig bis zur letzten Runde“.' },
    karaoke: { t: 'Kapitel 2 · Kleingedrucktes', s: 'Der Gutschein gilt nur hier und nur für noch mehr Karaoke. Kyra zerlegt die Anlage. Der Wirt sagt, die nächste Maschine geht bei Sonnenaufgang, und zeigt auf die Disco.' },
    disco: { t: 'Kapitel 3 · Kein Sonnenaufgang', s: 'Die Disco hat keine Fenster, hier wird es nie Morgen. Am Ausgang steht wieder ein BjörN. Es ist nicht derselbe: zwanzig BjörN, jeder eine Schicht. Und jeder schickt euch ins Casino.' },
    casino: { t: 'Kapitel 4 · All on Diamond', s: 'Du setzt dein Ticket und gewinnst. Der letzte BjörN seufzt: „Ich wollte euch nur aufhalten. In Rabenstadt steht ein Tisch mit zwanzig Stühlen, und der Rabe gibt immer noch eine Runde.“ Gate 10/24 ist jetzt geöffnet.' }
  },
  // Durchsagen: ab [so vielen geschafften Maps], nur auf der genannten Map ('' = überall)
  ann: [
    [0, 'airport', 'Flug AOD-1024 nach Rabenstadt wurde gestrichen. Grund: BjörN.', 1], [0, 'airport', 'Zwanzig Tickets, null Flugzeuge. Wir arbeiten daran.'],
    [0, 'airport', 'Gutscheine für gestrichene Flüge gibt es am Schalter. Der Schalter ist gestrichen.'],
    [1, '', 'Zwanzig Passagiere nach Rabenstadt werden weiterhin vermisst.'], [1, 'karaoke', 'Fluggutscheine gelten nur an der Bar und nur für Karaoke.'],
    [1, 'karaoke', 'Gerücht an Tisch 10: Der BjörN von eben war gar nicht der BjörN von vorhin.'], [1, 'airport', 'BjörN hat Feierabend. BjörN übernimmt.'],
    [2, '', 'Schichtwechsel bei BjörN. Bitte zwanzig Mal Hallo sagen.'], [2, 'disco', 'Die nächste Maschine geht bei Sonnenaufgang. Dieser Raum hat keine Fenster.'],
    [2, 'disco', 'Wer hat dem Raben einen Platz auf der Gästeliste gegeben?'], [2, 'karaoke', 'Am Fenster sitzt ein Rabe. Er mischt Karten.'],
    [3, '', 'Ein Rabe wurde in der Abflughalle gesehen. Er hatte ein Ass im Flügel.'], [3, 'casino', 'Tickets nach Rabenstadt werden als Einsatz akzeptiert.'],
    [3, 'casino', 'Der Rabe lässt ausrichten: zwanzig Stühle, ein Tisch, kein Ende.'], [3, 'casino', 'Die 10 auf dem Abzeichen ist Kreuz. Wer hat behauptet, es sei alles Karo?'],
    [4, '', 'Gate 10/24 ist geöffnet. Bitte noch nicht einsteigen.'], [4, '', 'BjörN bittet ein letztes Mal: Bleibt hier. Bitte.'],
    [4, 'airport', 'Rabenstadt meldet: Der Tisch ist gedeckt.'], [4, 'casino', 'Die Bank hat verloren. Der Rabe lächelt trotzdem.']
  ],
  bjorn: [ // Auftritt je Boss-Nummer nach dem Casino
    'Schon wieder ihr. Ich meine es doch nur gut.', 'Ihr wisst nicht, was in Rabenstadt wartet.', 'Zwanzig Schichten, und keiner hört auf mich.', 'Bleibt. Hier endet wenigstens irgendwann die Runde.', 'Letzte Schicht. Danach kann euch keiner mehr aufhalten.'
  ]
};
function storyN() { var n = 0; MAP_ORDER.forEach(function (id) { if (STORY.ch[id] && save.cleared && save.cleared[id]) n++; }); return n; }
function storyAnn() { // passende, in diesem Lauf noch nicht gehörte Story-Durchsage oder ''
  var n = storyN(), pool = [], i, a;
  for (i = 0; i < STORY.ann.length; i++) { a = STORY.ann[i]; if (a[0] <= n && (a[1] ? a[1] === G.map : a[0] >= n - 1) && !G.stUsed[i]) { if (a[3] && !n) { pool = [i]; break; } pool.push(i); } }
  if (!pool.length) return '';
  i = pick(pool); G.stUsed[i] = 1; return STORY.ann[i][2];
}
function paxIn(name) { return name === 'Apu' || (name === 'Urek' ? urekUnlocked() : name === 'Kyra' ? kyraUnlocked() : !!(save.pax && save.pax[name])); }
function paxList() { return ['Apu', 'Urek', 'Kyra'].concat(FRIEND_NAMES); }
function paxCount() { return paxList().filter(paxIn).length; }
function paxCheck(name) { // Gast-Elite besiegt: Passagier eingecheckt
  if (G.cheat || !FRIENDS[name] || paxIn(name)) return;
  save.pax = save.pax || {}; save.pax[name] = Date.now(); persist();
  floatLabel(name + TX(' eingecheckt · ') + paxCount() + '/20', '#7ff6ff');
}
function storyHTML(id) { var c = STORY.ch[id]; return '<b>' + esc(c.t) + '</b><p>' + esc(c.s) + '</p>'; }
function renderPax() {
  var box = D.getElementById('paxlist'); if (!box) return;
  var n = paxCount(), h = '<div class="ccount">' + TX('Flug AOD-1024 · Rabenstadt · Eingecheckt: ') + n + ' / 20</div><div class="paxg">';
  paxList().forEach(function (nm, i) {
    var on = paxIn(nm);
    h += '<div class="pax' + (on ? ' on' : '') + '"><i>' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</i><span>' + esc(nm) + '</span><em>' + (on ? TX('EINGECHECKT') : i < 3 ? TX('GESPERRT') : TX('VERMISST')) + '</em></div>';
  });
  h += '</div><div class="paxh">' + (n >= 20 ? TX('Alle zwanzig sind da. Der Flug wartet auf Rabenstadt.') : TX('Besiege Gast-Elites, damit deine Freunde einchecken.')) + '</div>';
  MAP_ORDER.forEach(function (id, i) {
    if (!STORY.ch[id]) return; var ok = save.cleared && save.cleared[id];
    h += '<div class="stch' + (ok ? '' : ' off') + '">' + (ok ? storyHTML(id) : '<b>' + TX('Kapitel ') + (i + 1) + '</b><p>' + TX('Schaffe ') + esc(MAPS[id].short) + TX(' im Classic-Modus.') + '</p>') + '</div>';
  });
  box.innerHTML = h;
}

/* ---- Flughafen-Durchsagen (Laufschrift) ---- */
var ANNOUNCE = [
  'Passagier Heiko, bitte umgehend zu Gate 10/24.',
  'Letzter Aufruf für Flug AOD-1024 nach Rabenstadt.',
  'Dennis, Ihre Donnerfaust wurde im Fundbüro abgegeben.',
  'Herr Henk wird gebeten, seinen Hass an der Sicherheitskontrolle abzugeben.',
  'Dean, Ihre Darmflora hat das Boarding bereits abgeschlossen.',
  'Paul, Ihr Pippipfeil blockiert Laufband B. Pippifax!',
  'Lennart, bitte vermessen Sie die Startbahn nicht mehr mit Ihrer Lanze.',
  'Dominik, Ihr Dolch wartet frisch poliert an Gepäckband 7.',
  'Felix, bitte entfernen Sie den Fluch von Ihrem Handgepäck.',
  'Justyn, Ihr Jagdmesser ist schon wieder von allein zurückgekommen.',
  'Ludwig, die Langaxt passt leider nicht ins Handgepäckfach.',
  'Moritz, der Mond über Terminal 10/24 ist für Sie reserviert.',
  'Nico, Nagelkeulen bitte ausschließlich im Frachtraum.',
  'Philipp, Ihr Panzerstecher hat die Kontrolle bestanden. Knapp.',
  'Sören, bitte sammeln Sie Ihre Streitschleuder-Steine sorgfältig ein.',
  'Tom, bitte beenden Sie den Terror im Duty-Free-Shop.',
  'Daniel, Ihr Degen wurde an Gate 3 gefunden. En garde!',
  'Rojhat, Ihre Rache ist pünktlich gelandet.',
  'Hinweis: BjörN wurde am Gepäckband gesichtet. Bitte Ruhe bewahren.',
  'Letzter Aufruf für Passagier Apu. Ihr Flug wartet nicht. BjörN schon.',
  'Gate 10 wurde verlegt nach Gate 24. Gate 24 wurde verlegt nach Gate 10.',
  'Bitte lassen Sie Ihr Gepäck nicht unbeaufsichtigt. Es könnte sich bewaffnen.',
  'Flug AOD-1024 nach Rabenstadt: Verspätung wegen Drohnen auf dem Rollfeld.',
  'Gepäckwagen sind keine Bowlingkugeln. Wir bitten trotzdem um einen Strike.'
];
var tick = null, hudB = 0, ledPat = null, ledS = 0, hudGy = 60, hudBB = 0;
function announce(s) {
  if (!G || fin) return null;
  if (s === undefined && (G.annN === 0 || rnd() < .35)) s = storyAnn() || undefined; // Story: erste Durchsage und danach etwa jede dritte
  if (typeof s !== 'string') {
    var AL = MAP_ANNOUNCE[G.map] || ANNOUNCE; // Runde 8: Durchsagen je Map
    var pool = []; for (var i = 0; i < AL.length; i++) if (!G.annUsed[i]) pool.push(i);
    if (!pool.length) { G.annUsed = {}; for (i = 0; i < AL.length; i++) pool.push(i); }
    var k = typeof s === 'number' ? ((s | 0) % AL.length + AL.length) % AL.length : pick(pool);
    G.annUsed[k] = 1; s = AL[k];
  }
  ctx.font = fp(6);
  tick = { s: s, t: 0, w: ctx.measureText(s).width || s.length * 6, out: -1 };
  G.annN++; sfx('chime');
  return s;
}
function updateTicker(dt) {
  G.annT -= dt;
  if (G.annT <= 0) { G.annT = rr(33, 50); if (!tick && !fin) announce(); } // Playtest 3: Durchsagen 20 % häufiger
  if (tick) {
    tick.t += dt;
    if (tick.out < 0 && VW - (tick.t - .3) * TICK_SP + tick.w < TICK_LW) tick.out = tick.t;
    if (tick.out >= 0 && tick.t - tick.out > .4) tick = null;
  }
}
var TICK_LW = 64, TICK_SP = 52;
function drawTicker(dt) {
  if (!tick || !G || fin) { hudB = max(0, hudB - (dt || 0) * 40); return; }
  var k = tick, sl = k.t < .35 ? easeOut(k.t / .35) : 1;
  if (k.out >= 0) sl = max(0, 1 - (k.t - k.out) / .35);
  var bh = 11, y0 = round(VH - bh * sl);
  hudB = bh * sl;
  ctx.font = fp(6); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,4,2,.92)'; ctx.fillRect(0, y0, VW, bh);
  ctx.fillStyle = '#5a3a10'; ctx.fillRect(0, y0, VW, 1);
  // Label
  var MT = mapDef(), tcol = MT.id === 'karaoke' ? '#ff6be0' : MT.id === 'disco' ? '#5aa0ff' : MT.id === 'casino' ? '#ffd84a' : '#ffb020';
  ctx.fillStyle = tcol; ctx.fillRect(0, y0 + 1, TICK_LW, bh - 1);
  ctx.fillStyle = '#1a0e00';
  var px0 = 4, py0 = y0 + 3;
  if (MT.id === 'airport') { ctx.fillRect(px0, py0 + 2, 9, 1); ctx.fillRect(px0 + 4, py0, 2, 5); ctx.fillRect(px0, py0 + 1, 1, 3); ctx.fillRect(px0 + 9, py0 + 2, 1, 1); } // Mini-Flugzeug
  else if (MT.id === 'karaoke') { ctx.fillRect(px0 + 2, py0, 3, 3); ctx.fillRect(px0 + 3, py0 + 3, 1, 3); } // Mikro
  else if (MT.id === 'disco') { ctx.fillRect(px0 + 1, py0, 5, 5); ctx.fillStyle = tcol; ctx.fillRect(px0 + 3, py0 + 2, 1, 1); ctx.fillStyle = '#1a0e00'; } // Platte
  else { ctx.fillRect(px0 + 3, py0, 1, 1); ctx.fillRect(px0 + 2, py0 + 1, 3, 1); ctx.fillRect(px0 + 1, py0 + 2, 5, 1); ctx.fillRect(px0 + 2, py0 + 3, 3, 1); ctx.fillRect(px0 + 3, py0 + 4, 1, 1); } // Diamant
  ctx.font = fp(5); ctx.fillText(MT.tick || TX('DURCHSAGE'), 16, y0 + bh / 2 + 1);
  // Laufschrift
  ctx.font = fp(6);
  var x = VW - (k.t - .3) * TICK_SP;
  ctx.save(); ctx.beginPath(); ctx.rect(TICK_LW + 2, y0 + 1, VW - TICK_LW - 2, bh - 1); ctx.clip();
  if (!MOB) { ctx.shadowColor = tcol; ctx.shadowBlur = 4 * DPR; } // Runde 10: shadowBlur auf Mobil (WebKit) sehr teuer
  ctx.fillStyle = tcol; ctx.fillText(k.s, round(x), y0 + bh / 2 + 1);
  ctx.shadowBlur = 0; ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

/* ---- Erfolge ---- */
var ACH = [
  { id: 'henk', n: "Henk's Hass", d: 'Erziele 1000 Kills in einer Runde.', cr: 150 },
  { id: 'heiko', n: "Heiko's Halbherzigkeit", d: 'Stirb in der ersten Minute. Halbherzig eben.', cr: 50 },
  { id: 'dean', n: "Dean's Darmflora", d: "Entwickle Dean's Darmbakterien.", cr: 250 },
  { id: 'rojhat', n: "Rojhat's Rache", d: 'Besiege BjörN Prime, bevor der Finale Schnitt fällt.', cr: 400 },
  { id: 'paul', n: "Paul's Pippifax", d: 'Sammle 500 XP-Kristalle in einer Runde.', cr: 80 },
  { id: 'soeren', n: "Sören's Sorgfalt", d: 'Gewinne einen Classic-Lauf ohne Wiederbelebung.', cr: 250 },
  { id: 'dennis', n: "Dennis's Donnerwetter", d: "Entwickle Dennis's Donnerfaust.", cr: 150 },
  { id: 'lennart', n: "Lennart's Landeverbot", d: 'Besiege alle fünf BjörN in einem Lauf.', cr: 350 },
  { id: 'daniel', n: "Daniel's Duell", d: 'Besiege eine Gast-Elite.', cr: 60 },
  { id: 'felix', n: "Felix's Fundbüro", d: 'Höre 3 Flughafen-Durchsagen in einer Runde.', cr: 40 },
  { id: 'justyn', n: "Justyn's Jagdfieber", d: 'Erreiche Level 30.', cr: 150 },
  { id: 'ludwig', n: "Ludwig's Lagerhalle", d: 'Belege alle 6 Waffenplätze.', cr: 100 },
  { id: 'moritz', n: "Moritz's Mondfinsternis", d: 'Setze Neon-Iaido 5x in einer Runde ein.', cr: 120 },
  { id: 'nico', n: "Nico's Nagelprobe", d: 'Überstehe die ersten 2:00 ohne Schaden.', cr: 120 },
  { id: 'philipp', n: "Philipp's Pünktlichkeit", d: 'Überlebe einen vollen Classic-Lauf.', cr: 150 },
  { id: 'tom', n: "Tom's Turmabriss", d: 'Lass BjörN Prime vom Finalen Schnitt zerteilen.', cr: 150 },
  { id: 'dominik', n: "Dominik's Diamantenfieber", d: 'Öffne 5 Diamant-Truhen in einem Lauf.', cr: 120 },
  { id: 'kyraA', n: "Kyra's Kampfansage", d: "Setze Kyra's Karatekick 3x in einem Lauf ein.", cr: 120 },
  { id: 'kyraK', n: "Kyra's Kahlschlag", d: 'Triff mit einem einzigen Karatekick 50 Gegner.', cr: 150 }
];
var ACH_BY = {}; ACH.forEach(function (a) { ACH_BY[a.id] = a; });
function achHas(id) { return !!(save.ach && save.ach[id]); }
function achUnlock(id) {
  var A = ACH_BY[id]; if (!A || achHas(id)) return false;
  save.ach[id] = Date.now(); save.credits += A.cr; persist(); updateCredits();
  if (G) G.achRun.push(id);
  achToast(A); sfx('achieve');
  return true;
}
function achCheck() {
  if (!G || G.cheat || G.rush) return; // Boss-Rush zählt nicht für Erfolge · Debug-Eingriffe (skip, god, give …) schalten keine Erfolge frei
  if (G.kills >= 1000) achUnlock('henk');
  if (G.dead && G.t < 60) achUnlock('heiko');
  if (G.wep.darm) achUnlock('dean');
  if (G.primeKill) achUnlock('rojhat');
  if (G.gemsN >= 500) achUnlock('paul');
  if (G.won && !G.revUsed) achUnlock('soeren');
  if (G.wep.donner) achUnlock('dennis');
  if (G.char === 'kyra' && G.ultUses >= 3) achUnlock('kyraA');
  if (G.primeKill && G.bossKills >= 5) achUnlock('lennart');
  if (G.eliteKills >= 1) achUnlock('daniel');
  if (G.annN >= 3) achUnlock('felix');
  if (G.level >= 30) achUnlock('justyn');
  if (G.wepOrder.length >= MAXW) achUnlock('ludwig');
  if (G.ultUses >= 5) achUnlock('moritz');
  if (G.t >= 120 && !G.hurtN && !G.dead) achUnlock('nico');
  if (G.won) achUnlock('philipp');
  if (G.primeFin) achUnlock('tom');
  if (G.chests >= 5) achUnlock('dominik');
}
var toastQ = [], toastOn = false;
function achToast(A) { toastQ.push(A); if (!toastOn) nextToast(); }
function nextToast() {
  var box = D.getElementById('toasts'), A = toastQ.shift();
  if (!A || !box) { toastOn = false; return; }
  toastOn = true;
  var el = D.createElement('div'); el.className = 'toast';
  el.appendChild(iconCanvas('trophy', 32));
  el.insertAdjacentHTML('beforeend', TX('<div class="tx"><div class="tt">ERFOLG FREIGESCHALTET!</div><div class="tn">') + esc(A.n) + '</div><div class="td">' + esc(A.d) +
    '</div><div class="tc">+' + fmtN(A.cr) + ' CREDITS</div></div>');
  box.appendChild(el);
  setTimeout(function () { el.classList.add('out'); }, 3400);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); nextToast(); }, 3800);
}
function renderAch() {
  var box = D.getElementById('achlist'); if (!box) return;
  var n = 0, crs = 0, h = '<div class="agrid">';
  ACH.forEach(function (A) {
    var ok = achHas(A.id); if (ok) { n++; crs += A.cr; }
    h += '<div class="aentry' + (ok ? ' ok' : ' lock') + '" data-id="' + A.id + '"><div class="aic"></div><div class="atx"><div class="an">' + (ok ? esc(A.n) : '???') + '</div>' +
      '<div class="ad">' + (ok ? '' : TX('Hinweis: ')) + esc(A.d) + '</div><div class="ac">' + (ok ? TX('Freigeschaltet · +') : TX('Belohnung: ')) + fmtN(A.cr) + ' CR</div></div></div>';
  });
  box.innerHTML = TX('<div class="ccount">Freigeschaltet: ') + n + ' / ' + ACH.length + TX(' · Verdient: ') + fmtN(crs) + ' CR</div>' + h + '</div>';
  var ents = box.querySelectorAll('.aentry');
  for (var i = 0; i < ents.length; i++) {
    var slot = ents[i].querySelector('.aic'); if (slot) slot.appendChild(iconCanvas(achHas(ents[i].getAttribute('data-id')) ? 'trophy' : 'trophyLocked', 32));
  }
}

/* ---- Sammel-Update ---- */
function updateExtras(dt) {
  updateLanes(dt);
  updateTalks(dt);
  updateElites(dt);
  updateTicker(dt);
  if (G.apuQ) { G.apuQ.t -= dt; if (G.apuQ.t <= 0) { var q = G.apuQ; G.apuQ = null; say(q.k, true); } }
  G.achT -= dt; if (G.achT <= 0) { G.achT = .5; achCheck(); }
}

/* ======================= Haupt-Update ======================= */
var menuX = 0, menuY = 0;
function update(dt) {
  if (dbgFreeze) return;
  sfxF = {}; fxHitN = 0; fxKillN = 0; fxGlowN = 0;
  updateShake(dt);
  if (alertT > 0 && !paused && !levelOpen && !evoOpen) alertT -= dt;
  if (mode !== 'play') { menuX += 22 * dt; menuY += 8 * dt; updateParticles(dt); return; }
  if (levelOpen && dbgAuto) {
    var dk = dbgPickFn ? dbgPickFn(curChoices.map(function (c) { return c.t + ':' + c.id; })) | 0 : 0;
    if (dk < 0) { levelOpen = false; G.pend = 0; G.puK.length = 0; showScreen(null); } else chooseCard(clamp(dk, 0, curChoices.length - 1));
  }
  if (evoOpen && dbgAuto && realT - evoT0 > 1.3) claimEvo(0);
  if (paused || levelOpen || evoOpen || ended) { if (TC.joy || TC.aim) tcReset(); return; }
  flashW = max(0, flashW - dt * 2.2); flashR = max(0, flashR - dt * 2); flashC = max(0, flashC - dt * 1.8); flashD = max(0, flashD - dt * 1.1);
  updateCracks(dt);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 1.7) G.banner = null; }
  else if (G.ultBanner && !ult) { G.ultBanner.t += dt; if (G.ultBanner.t > 1.9) G.ultBanner = null; }
  hitstopCd -= dt;
  if (hitstop > 0) { hitstop -= dt; return; }
  if (slowMo > 0) { slowMo -= dt; dt *= slowMo > .45 ? .25 : .25 + (.45 - slowMo) / .45 * .75; } // Zeitlupe nach dem Ulti-Einschlag
  if (G.dead) {
    G.deadT += dt; updateParticles(dt * .5); updateNums(dt * .5);
    if (G.deadT > 1.7 && !ended) endRun(false);
    return;
  }
  if (fin) { updateFinisher(dt); updateParticles(dt); updateNums(dt); flushHits(dt); return; }
  if (ult) { if (bubble && !bubble.hid) { bubble.t += dt; if (bubble.t >= bubble.d) bubble = null; } updateUlt(dt); updateParticles(dt * (ult && (ult.boom || ult.kyra) ? 1 : .25)); updateNums(dt); flushHits(dt); return; }
  G.t += dt;
  G.ult = min(1, G.ult + .01 * dt); // Runde 8: +1 % Ulti-Ladung pro Sekunde
  if (!G.endless && G.t >= G.len) {
    G.t = G.len;
    if (G.map === 'disco' && G.cp && G.cp.n < 5) { G.dead = true; G.deadT = 1.2; G.lostCp = true; music('off'); sfx('death'); showAlert(TX('DIE PARTY IST VORBEI'), TX('Nicht alle 5 Plattenteller erreicht'), 'rd', 3); return; }
    startFinisher(); return;
  }
  compact(); gridBuild();
  dpsTick();
  updatePlayer(dt);
  updatePlayerFx(dt);
  if (G.rush) rushUpdate(dt);
  else { updateSpawns(dt); updateMapGimmick(dt); updateMinigames(dt); }
  updateEnemies(dt);
  updateHazards(dt);
  updateKatana(dt);
  updateFists(dt);
  updateHammer(dt);
  skUpdate(dt); // Runde 13: aktive Fähigkeiten
  updateWeapons(dt);
  updateProj(dt);
  updatePickups(dt);
  updateSpeech(dt);
  updateExtras(dt);
  updateParticles(dt); updateNums(dt);
  flushHits(dt);
  if (G.evoQ.length && !levelOpen && !evoOpen && !G.dead && !ult) openEvo();
  else if (G.pend > 0 && !levelOpen && !evoOpen && !G.dead && !ult && puReady()) openLevelUp();
}

/* ======================= Rendering ======================= */
var drawList = [], wtLast = 0, chLast = 0;
/* Runde 16: neue Schrift – Chakra Petch (Text) und Orbitron (Überschriften); Größen bleiben in den alten „Pixel“-Einheiten */
var F3 = '"Chakra Petch", "Segoe UI", sans-serif', F3T = '"Orbitron", "Chakra Petch", sans-serif', FPC = {};
function fp(n) { return FPC[n] || (FPC[n] = '600 ' + (n * 1.34).toFixed(2) + 'px ' + F3); }
function fh(n) { return '900 ' + (n * 1.12).toFixed(2) + 'px ' + F3T; }
function fn3(n) { return 'italic 700 ' + (n * 1.38).toFixed(2) + 'px ' + F3; } // Schadenszahlen
function txt(s, x, y, size, col, align, sh) {
  ctx.font = size >= 11 ? fh(size) : fp(size);
  ctx.textAlign = align || 'left';
  if (sh !== false) { ctx.fillStyle = 'rgba(3,1,12,.85)'; ctx.fillText(s, x + .6, y + .7); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function dImg(img, x, y) { ctx.drawImage(img, round(x - img.width / 2), round(y - img.height / 2)); }
function glowAt(k, x, y, r, a) { ctx.globalAlpha = a; ctx.drawImage(glowSpr(k), x - r, y - r, r * 2, r * 2); }
/* Runde 10: Glow fester Größe in Gerätepixeln vorgerendert (1:1-Kopie statt skaliertem Zeichnen; z. B. für Hunderte Kristalle) */
var GLOWF = {};
function glowFix(k, x, y, r, a) {
  var key = k + r, c = GLOWF[key];
  if (!c || c.s !== S) { var d = Math.ceil(r * 2 * S); c = mk(d, d); var gx = c.getContext('2d'); gx.imageSmoothingEnabled = true; gx.drawImage(glowSpr(k), 0, 0, d, d); c.s = S; GLOWF[key] = c; }
  ctx.globalAlpha = a; ctx.drawImage(c, round(x - r), round(y - r), r * 2, r * 2);
}
/* Runde 10: Welt-Glow – außerhalb des Bilds weglassen, sehr große Glows auf den sichtbaren Ausschnitt zuschneiden (spart Füllrate) */
function glowW(k, x, y, r, a) {
  if (a <= .004 || r <= .5) return;
  var l = x - r, t = y - r, d = r * 2, vx0 = camX - 6, vy0 = camY - 6, vx1 = camX + VW + 6, vy1 = camY + VH + 6;
  if (l > vx1 || t > vy1 || l + d < vx0 || t + d < vy0) return;
  ctx.globalAlpha = a > 1 ? 1 : a;
  if (d < 140 || (l >= vx0 && t >= vy0 && l + d <= vx1 && t + d <= vy1)) { ctx.drawImage(glowSpr(k), l, t, d, d); return; }
  var cl = max(l, vx0), ct = max(t, vy0), cr = min(l + d, vx1), cb = min(t + d, vy1), q = 64 / d;
  if (cr - cl < 1 || cb - ct < 1) return;
  ctx.drawImage(glowSpr(k), (cl - l) * q, (ct - t) * q, (cr - cl) * q, (cb - ct) * q, cl, ct, cr - cl, cb - ct);
}

function pfMark(k) { // Runde 10: Abschnitts-Profiler (nur __dbg.perf mit sect) – erzwingt Rasterisierung je Abschnitt
  if (!PF.sec) return;
  try { ctx.getImageData(0, 0, 1, 1); } catch (e) {}
  var n = performance.now(); PF.st[k] = (PF.st[k] || 0) + n - PF.lt; PF.lt = n;
}
function render(dt) {
  if (hudSv) hudPop();
  r3Sync(dt);
  if (PF.sec) { try { ctx.getImageData(0, 0, 1, 1); } catch (e) {} PF.lt = performance.now(); PF.sn++; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  var fx, fy;
  if (mode === 'play' && P) { fx = P.x; fy = P.y; if (G && G.camO) { fx += G.camO.x; fy += G.camO.y; } if (ult && ult.ln) { fx = ult.sx; fy = ult.sy; } } else { fx = menuX; fy = menuY; }
  var cx = round(fx - VW / 2 + shakeX), cy = round(fy - VH / 2 + shakeY);
  if (R3) { cx = round((fx - VW / 2 + shakeX) * S) / S; cy = round((fy - VH / 2 - 4 + shakeY) * S) / S; } // Runde 16: weiche Kamera (Gerätepixel)
  camX = cx; camY = cy;
  setWorld();
  // Boden
  var mapNow = mode === 'play' && G ? G.map : (curScreen === 'scr-maps' && MAPS[selMap] ? selMap : 'airport');
  if (R3) { if (mapNow === 'airport') r3Floor(cx, cy); else r3FloorX(cx, cy, mapNow); }
  else {
    var tile = getTile(mapNow), tw = tile.width || 256, th = tile.height || 256;
    var x0 = floor(cx / tw) * tw, y0 = floor(cy / th) * th;
    for (var y = y0; y < cy + VH; y += th) for (var x = x0; x < cx + VW; x += tw) ctx.drawImage(tile, x, y);
    if (mode === 'play' && G) drawMapFloor(cx, cy);
    drawDecor(ctx, cx, cy, VW, VH, realT, mapNow);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  pfMark('floor');
  if (mode === 'play' && G) drawWorld(cx, cy);
  else drawMenuWorld(cx, cy);
  pfMark('wtext+hp');
  bloomPass();
  pfMark('bloom');
  // Bildschirm-Overlays
  ctx.setTransform(S, 0, 0, S, 0, 0);
  drawAmbient(mapNow);
  pfMark('ambient');
  drawAtmo(dt);
  pfMark('atmo');
  if (mode === 'play' && G) { drawPunchFx(); drawFistScreenFx(); }
  if (mode === 'play' && G) { var fdt = paused || levelOpen || evoOpen ? 0 : dt; drawBubble(); drawTalks(); drawFloats(fdt); drawCinematics(); pfMark('bubbles+cin'); hudPush(); drawHUD(); evDrawHud(); drawTicker(dt); hudPop(); }
  pfMark('hud');
  r3SplitScreen();
  // Blitze
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (flashW > 0) { ctx.globalAlpha = min(1, flashW) * .85; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH); }
  if (flashC > 0) { ctx.globalAlpha = min(1, flashC) * .5; ctx.fillStyle = cstr(flashCK, 1); ctx.fillRect(0, 0, CW, CH); }
  if (flashR > 0) { ctx.globalAlpha = min(1, flashR * 1.6); ctx.imageSmoothingEnabled = true; ctx.drawImage(vignR, 0, 0, CW, CH); ctx.imageSmoothingEnabled = false; }
  if (flashD > 0) { // dunkelroter/schwarzer Ulti-Blitz (Kontrast zum Weiß)
    var fd = min(1, flashD);
    ctx.globalAlpha = fd > .88 ? (1 - fd) / .12 * .82 : min(.82, fd * .95); ctx.fillStyle = flashDK ? '#0a0016' : '#12000a'; ctx.fillRect(0, 0, CW, CH);
    ctx.globalAlpha = fd * .55; ctx.imageSmoothingEnabled = true; ctx.drawImage(flashDK ? vignV : vignR, 0, 0, CW, CH); ctx.imageSmoothingEnabled = false;
  }
  if (ult && ult.invT > realT) { // NEON-IAIDO: SHIN – Schwarz-Weiß-Negativ-Blitz
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, CW, CH);
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, CW, CH);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(S, 0, 0, S, 0, 0);
  pfMark('flash');
  drawPetals(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawCursor();
  drawTouchUI(dt);
  ctx.globalAlpha = 1;
  pfMark('touch');
}
function setWorld() { // Welt-Transformation inkl. Zoom-Punch und Dreh-Shake (um die Bildmitte)
  var z = 1 + zoomP * .1;
  if (z === 1 && !shakeR) { ctx.setTransform(S, 0, 0, S, -camX * S, -camY * S); return; }
  ctx.setTransform(1, 0, 0, 1, CW / 2, CH / 2);
  if (shakeR) ctx.rotate(shakeR);
  ctx.scale(S * z, S * z); ctx.translate(-(camX + VW / 2), -(camY + VH / 2));
}
/* ---- Bloom: Viertelauflösung, Helligkeits-Schwelle per Multiply (x^4), Blur per Down-/Upscale, additiv ---- */
var blA = null, blB = null, blT = null, blW = 0, blH = 0, blFilter = null, blCost = 0, blN = 0, blOff = false;
var IS_WEBKIT = (function () { try { var u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/AppleWebKit/.test(u) && !/(Chrome|Chromium|Edg|OPR|Firefox)\//.test(u)) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (e) { return false; } })();
function bloomPass() {
  var amt = R3 ? bloomK * .5 : bloomK; // nur bei Kino-Momenten (Ulti, Finale, Evolution, Boss-Kill) → normales Spiel ohne Zusatzkosten
  if (amt <= .03 || dbgBloom === 0 || (blOff && dbgBloom !== 2) || ((MOB || QG < .8) && dbgBloom !== 2)) return; // Mobil / niedrige Qualität: Bloom aus
  var t0 = W.performance && performance.now ? performance.now() : 0;
  try {
    var bw = max(256, ceil(CW / 4)), bh = max(144, ceil(CH / 4)); // ≥256 px: bleibt GPU-beschleunigt
    if (!blA || blW !== bw || blH !== bh) {
      blW = bw; blH = bh; blA = mk(bw, bh); blB = mk(max(4, ceil(bw / 4)), max(4, ceil(bh / 4))); blT = mk(bw, bh);
      blFilter = typeof blA.getContext('2d').filter === 'string' && !IS_WEBKIT; // Runde 10: kein ctx.filter auf WebKit (Safari/iOS: Software-Blur, sehr langsam)
    }
    var a = blA.getContext('2d'), b = blB.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    a.imageSmoothingEnabled = true; a.globalAlpha = 1;
    a.globalCompositeOperation = 'copy'; a.drawImage(cv, 0, 0, CW, CH, 0, 0, bw, bh);
    a.globalCompositeOperation = 'multiply'; a.drawImage(blA, 0, 0); a.drawImage(blA, 0, 0); // Schwelle: nur Helles bleibt
    b.imageSmoothingEnabled = true; b.globalCompositeOperation = 'copy'; b.drawImage(blA, 0, 0, blB.width, blB.height);
    if (blFilter) { a.globalCompositeOperation = 'copy'; a.filter = 'blur(1.5px)'; a.drawImage(blA, 0, 0); a.filter = 'none'; }
    ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = min(1, amt * .75); ctx.drawImage(blA, 0, 0, CW, CH);
    ctx.globalAlpha = min(1, amt * .7); ctx.drawImage(blB, 0, 0, CW, CH);
    if (chroma > .02) { // chromatischer Versatz: rote/cyan Säume radial nach außen
      var t = blT.getContext('2d'), k = chroma, i, tints = ['#ff2040', '#00e0ff'], sc = [1 + .05 * k, 1 - .025 * k];
      for (i = 0; i < 2; i++) {
        t.globalCompositeOperation = 'copy'; t.globalAlpha = 1; t.drawImage(blA, 0, 0);
        t.globalCompositeOperation = 'multiply'; t.fillStyle = tints[i]; t.fillRect(0, 0, bw, bh);
        var w2 = CW * sc[i], h2 = CH * sc[i], ox = (CW - w2) / 2 + (i ? -1 : 1) * k * 6 * DPR, oy = (CH - h2) / 2;
        ctx.globalAlpha = min(.6, .45 * k); ctx.drawImage(blT, ox, oy, w2, h2);
      }
    }
  } catch (e) { bloomK = 0; blOff = true; }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  if (t0) { // Schutz: ist der Pass auf diesem Gerät zu teuer (z. B. Software-Rendering), wird er abgeschaltet
    blCost = lerp(blCost, performance.now() - t0, .2); blN++;
    if (blN > 12 && blCost > 6) blOff = true;
  }
}
/* ---- radiale Speedlines beim Zoom-Punch (Bildschirmraum) ---- */
function drawPunchFx() {
  if (zoomP < .05) return;
  var k = min(1, zoomP), cxp = VW / 2, cyp = VH / 2, R0 = max(VW, VH), n = 34;
  ctx.globalCompositeOperation = 'lighter';
  for (var i = 0; i < n; i++) {
    var h = (Math.sin(i * 12.9898 + punchSeed) * 43758.5453) % 1; h = h < 0 ? h + 1 : h;
    var a = i / n * TAU + h * .3, r1 = R0 * (.22 + .5 * (1 - k) + h * .1), r2 = r1 + R0 * (.25 + .35 * k);
    ctx.globalAlpha = .55 * k * (.5 + h * .5); ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#00f0ff' : '#ff2bd6'; ctx.lineWidth = 1 + h * 2.5 * k;
    ctx.beginPath(); ctx.moveTo(cxp + cos(a) * r1, cyp + sin(a) * r1); ctx.lineTo(cxp + cos(a) * r2, cyp + sin(a) * r2); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
function drawMenuWorld(cx, cy) {
  if (R3) { r3Menu(cx, cy); return; }
  // ein paar schwebende Drohnen fuer Atmosphaere
  for (var i = 0; i < 7; i++) {
    var t = realT * .3 + i * 1.7, x = cx + ((i * 97 + realT * (14 + i * 3)) % (VW + 40)) - 20, y = cy + 40 + ((i * 53) % (VH - 80)) + sin(t * 2) * 8;
    var spr = sget(i % 3 ? 'drone' : 'tdrone', floor(realT * 6 + i), false, false);
    dImg(spr, x, y);
  }
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  for (i = 0; i < 7; i++) {
    var x2 = cx + ((i * 97 + realT * (14 + i * 3)) % (VW + 40)) - 20, y2 = cy + 40 + ((i * 53) % (VH - 80)) + sin((realT * .3 + i * 1.7) * 2) * 8;
    glowAt(i % 3 ? 'cy' : 'mg', x2, y2, 14, .35);
  }
  drawParticlesLight();
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}

function drawWorld(cx, cy) {
  var i, e, spr, t = realT, x1 = cx + VW, y1 = cy + VH;
  // Zielmarker
  if (P.mv && !ult && !fin) {
    var pr = 4 + (sin(t * 10) + 1) * 1.5;
    ctx.strokeStyle = 'rgba(0,240,255,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(round(P.tx) + .5, round(P.ty) + .5, pr, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(round(P.tx), round(P.ty), 1, 1);
  }
  // EMP-Boden
  var empL = empLv(), eT = empTier();
  if (empL && R3) emp3(P.x, P.y, empRad(), eT);
  else if (empL) {
    var er = empRad(), eFill = eT === 3 ? '#1f8a1a' : eT === 2 ? '#0a50e0' : '#1a5cff', eLine = eT === 3 ? '#ff3a4a' : eT === 2 ? '#9ad6ff' : '#3aa0ff';
    ctx.globalAlpha = .08 + G.empPulse * .14; ctx.fillStyle = eFill;
    ctx.beginPath(); ctx.arc(P.x, P.y, er, 0, TAU); ctx.fill();
    ctx.globalAlpha = .45 + G.empPulse * .4; ctx.strokeStyle = eLine; ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.arc(P.x, P.y, er, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (G.empPulse > 0) { ctx.globalAlpha = G.empPulse * .6; ctx.beginPath(); ctx.arc(P.x, P.y, er * (1.05 - G.empPulse * .3), 0, TAU); ctx.stroke(); }
    if (eT) { // rotierende Fluch-Runen
      ctx.globalAlpha = .8;
      for (i = 0; i < 8; i++) { var ra = t * (eT === 3 ? -.8 : .9) + i / 8 * TAU; ctx.fillStyle = eT === 3 ? (i & 1 ? '#ff2650' : '#b6ff8a') : '#e6f6ff'; ctx.fillRect(round(P.x + cos(ra) * er) - 1, round(P.y + sin(ra) * er) - 1, 2, 2); }
    }
    ctx.globalAlpha = 1;
  }
  pfMark('emp');
  drawCracks();
  drawAuraDark(true);
  if (G.nova && !R3) drawGroundSigil(G.nova, drawArcaneCircle, 60, 140, NOVA_UP);
  // Giftwolken (Untergrund)
  ctx.fillStyle = '#0d3a0a';
  for (i = 0; i < clouds.length; i++) {
    var cl = clouds[i], cf = min(1, cl.t * 3) * min(1, (cl.d - cl.t) * 2);
    if (cl.x + cl.r < cx || cl.x - cl.r > x1 || cl.y + cl.r < cy || cl.y - cl.r > y1) continue; // Runde 10: außerhalb nicht zeichnen
    ctx.globalAlpha = .32 * cf;
    if (QG < .75) { ctx.globalAlpha = .4 * cf; ctx.beginPath(); ctx.arc(cl.x, cl.y, cl.r * .62, 0, TAU); ctx.fill(); continue; } // Sparmodus: ein kleinerer Fleck statt drei
    for (var cj = 0; cj < 3; cj++) { var co = cl.ph + cj * 2.1 + t * .7; ctx.beginPath(); ctx.arc(cl.x + cos(co) * cl.r * .3, cl.y + sin(co) * cl.r * .25, cl.r * (.7 + .1 * cj), 0, TAU); ctx.fill(); }
  }
  // Hass-Brandflecken
  for (i = 0; i < hass.length; i++) { ctx.globalAlpha = .45; ctx.fillStyle = '#1a0004'; ctx.beginPath(); ctx.ellipse(hass[i].x, hass[i].y + 2, hass[i].r, hass[i].r * .55, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // Laser-Telegraph
  for (i = 0; i < strikes.length; i++) {
    var s = strikes[i]; if (s.t < 0 || s.fired || (R3 && s.bolt)) continue;
    var tp = s.t / s.tele, lzT = s.src === 'laser' || s.src === 'lanze';
    ctx.strokeStyle = cstr(s.c || 'te', lzT ? .18 + .17 * abs(sin(t * 12)) : .4 + .5 * abs(sin(t * 25))); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (1.6 - tp * .6), 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x - s.r, s.y); ctx.lineTo(s.x + s.r, s.y); ctx.moveTo(s.x, s.y - s.r); ctx.lineTo(s.x, s.y + s.r); ctx.stroke();
  }
  // Boss-Warnlinien
  for (i = 0; i < en.length; i++) {
    e = en[i]; if (!e.boss || e.tele <= 0 || e.dead) continue;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir);
    ctx.globalAlpha = .18 + .22 * abs(sin(t * 18)); ctx.fillStyle = '#ff2650'; ctx.fillRect(0, -e.r, 340, e.r * 2);
    ctx.globalAlpha = .8; ctx.fillRect(0, -1, 340, 1); ctx.fillRect(0, -e.r, 340, 1); ctx.fillRect(0, e.r - 1, 340, 1);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  pfMark('ground');
  drawPrimeGround(t);
  drawHazardsGround(t); drawMobTells(t);
  mgGround(t);
  // Gems & Items
  var g;
  if (R3) r3Actors(cx, cy, t); else {
  for (i = 0; i < gems.length; i++) {
    g = gems[i]; if (g.x < cx - 8 || g.x > x1 + 8 || g.y < cy - 8 || g.y > y1 + 8) continue;
    dImg(sget(g.k, floor(t * 4 + g.ph), false, false), g.x, g.y + sin(t * 4 + g.ph) * 1.2);
  }
  for (i = 0; i < items.length; i++) {
    var it = items[i];
    dImg(shadowSpr, it.x, it.y + 6);
    dImg(sget(it.k, floor(t * 4), false, false), it.x, it.y - 2 + sin(it.ph * 3) * 2);
    if (it.fr) worldLabel(it.fr, it.x, it.y - 13, '#ffc21a');
  }
  drawProps(t);
  // Schatten + Sortierung
  drawList.length = 0;
  for (i = 0; i < en.length; i++) {
    e = en[i]; if (e.dead) continue;
    var m = e.boss ? 60 : e.big ? 34 : 20;
    if (e.x < cx - m || e.x > x1 + m || e.y < cy - m || e.y > y1 + m) continue;
    drawList.push(e);
  }
  var shCap = (LOWFX || QG < .6) && drawList.length > (QG < .5 ? 120 : 220); // Mobil/Sparmodus: bei vielen Gegnern nur Schatten großer Gegner
  if (QG < .95) { // Runde 10: Schatten als EIN Pfad (statt ein drawImage je Gegner)
    ctx.globalAlpha = .45; ctx.fillStyle = '#000'; ctx.beginPath();
    for (i = 0; i < drawList.length; i++) {
      e = drawList[i];
      if (shCap && !e.boss && !e.big) continue;
      var shr = e.boss ? e.r * 1.2 : e.r + 1, shy = e.boss ? round(e.y + e.r * .7) + 4 : round(e.y + e.r - 1) + 2, shh = e.boss ? 4 : 2;
      ctx.moveTo(e.x + shr, shy); ctx.ellipse(e.x, shy, shr, shh, 0, 0, TAU);
    }
    ctx.fill(); ctx.globalAlpha = 1;
  } else for (i = 0; i < drawList.length; i++) {
    e = drawList[i];
    if (shCap && !e.boss && !e.big) continue;
    if (e.boss) ctx.drawImage(shadowSpr, round(e.x - e.r * 1.2), round(e.y + e.r * .7), round(e.r * 2.4), 8);
    else ctx.drawImage(shadowSpr, round(e.x - e.r - 1), round(e.y + e.r - 1), e.r * 2 + 2, 4);
  }
  if (!G.dead) { var plf = pLift(), shw = 14 - plf * .9; ctx.drawImage(shadowSpr, round(P.x - shw / 2), round(P.y + 7), round(shw), 5); }
  drawList.push(P);
  pfMark('shadows');
  drawList.sort(function (a, b) { return a.y - b.y; });
  for (i = 0; i < drawList.length; i++) {
    e = drawList[i];
    if (e === P) { drawPlayer(); continue; }
    var hov = e.type === 'drone' || e.type === 'tdrone' || e.type === 'ghost' || e.boss ? sin(t * 5 + e.ph) * 1.5 : 0;
    if (e.hz) hov -= e.hz; // Wartungs-Spinne im Sprung
    if (e.type === 'ghost') ctx.globalAlpha = max(.1, e.gs === 1 ? 1 - .85 * (1 - e.st / .42) : e.gs === 2 ? .15 + .85 * (1 - e.st / .3) : .7 + .12 * sin(t * 6 + e.ph));
    spr = sget(e.type, floor(t * (e.boss ? 5 : e.type === 'dog' ? 11 : 7) + e.ph), P.x < e.x, e.fl > 0 && (!e.boss || floor(t * 12) % 3 === 0)); // Runde 8: Bosse blitzen nur kurz auf (Grafik bleibt sichtbar)
    if (e.boss) {
      var sc = e.sc || 2, w = spr.width * sc, h = spr.height * sc;
      if (e.split != null) drawSplitBoss(e, spr, w, h, hov);
      else ctx.drawImage(spr, round(e.x - w / 2), round(e.y - h / 2 + hov), w, h);
    } else if (e.gob) { // Runde 9: goldener Jeton-Kobold (doppelt so groß, golden)
      var gs2 = goldSil(e.type, floor(t * 9 + e.ph), P.x < e.x), gw = gs2.width * 2, gh = gs2.height * 2, gx2 = round(e.x - gw / 2), gy2 = round(e.y + hov - gh / 2 - 3);
      ctx.drawImage(gs2, gx2 - 2, gy2, gw, gh); ctx.drawImage(gs2, gx2 + 2, gy2, gw, gh); ctx.drawImage(gs2, gx2, gy2 - 2, gw, gh); ctx.drawImage(gs2, gx2, gy2 + 2, gw, gh);
      ctx.globalAlpha = e.fl > 0 ? .2 : .6; ctx.drawImage(spr, gx2, gy2, gw, gh); ctx.globalAlpha = 1;
    } else if (e.elite) {
      var gsl = goldSil(e.type, floor(t * 7 + e.ph), P.x < e.x), gx0 = round(e.x - gsl.width / 2), gy0 = round(e.y + hov - gsl.height / 2);
      ctx.drawImage(gsl, gx0 - 1, gy0); ctx.drawImage(gsl, gx0 + 1, gy0); ctx.drawImage(gsl, gx0, gy0 - 1); ctx.drawImage(gsl, gx0, gy0 + 1);
      dImg(spr, e.x, e.y + hov);
    } else dImg(spr, e.x, e.y + hov);
    ctx.globalAlpha = 1;
  }
  }
  for (i = 0; i < drawList.length; i++) { e = drawList[i]; if (R3 && e !== P && (e.elite || e.gob)) { worldLabel(e.elite ? e.elite.toUpperCase() : 'JACKPOT', e.x, e.y - e.r - 24, e.elite ? '#ffd84a' : '#ffe680'); continue; } if (e !== P && e.elite) worldLabel(e.elite.toUpperCase(), e.x, e.y - e.r - 9, '#ffd84a'); else if (e !== P && e.gob) worldLabel('JACKPOT', e.x, e.y - e.r - 9, '#ffe680'); }
  // Drohnen-Klingen
  var dgm = droneGeom(), dl = !!dgm, cnt = dgm ? dgm.cnt : 0, orb = dgm ? dgm.orb : 0;
  if (dgm && R3) orb3Draw(dgm, false);
  else if (dgm) {
    for (i = 0; i < cnt; i++) {
      var a = G.droneA + i / cnt * TAU, dx = round(P.x + cos(a) * orb), dy = round(P.y + sin(a) * orb);
      if (dgm.axe) { // Ludwig's Langaxt
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(t * 9 + i * 2);
        ctx.fillStyle = '#4a2a14'; ctx.fillRect(-11, -1, 22, 2);
        ctx.fillStyle = '#b8ff3a'; ctx.beginPath(); ctx.moveTo(7, -1); ctx.quadraticCurveTo(15, -10, 13, -11); ctx.lineTo(8, -6); ctx.lineTo(8, 6); ctx.lineTo(13, 11); ctx.quadraticCurveTo(15, 10, 7, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4ffd8'; ctx.fillRect(12, -8, 1, 16);
        ctx.restore();
      } else {
        ctx.fillStyle = '#142a08'; ctx.fillRect(dx - 3, dy - 2, 6, 4);
        ctx.fillStyle = '#96ff28'; ctx.fillRect(dx - 2, dy - 1, 4, 2);
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(t * 25 + i);
        ctx.fillStyle = '#f0ffd8'; ctx.fillRect(-6, 0, 12, 1); ctx.fillRect(0, -6, 1, 12);
        ctx.restore();
      }
    }
  }
  // Rabenfedern + dunkle Kerne der Rache-Schnitte
  if (R3) fx3Dark();
  drawDarkFx();
  drawR8Dark();
  // Projektile (Basis)
  for (i = 0; i < proj.length; i++) {
    var p = proj[i]; if (R3 && proj3Dark(p)) continue;
    if (p.k === 'nade') {
      ctx.drawImage(shadowSpr, round(p.x - 4), round(p.y - 1), 8, 3);
      ctx.fillStyle = '#301606'; ctx.fillRect(round(p.x - 2), round(p.y - p.h - 2), 5, 5);
      ctx.fillStyle = '#ffa030'; ctx.fillRect(round(p.x - 1), round(p.y - p.h - 1), 3, 3); ctx.fillStyle = '#fff2c0'; ctx.fillRect(round(p.x), round(p.y - p.h - 1), 1, 1);
    }
  }
  for (i = 0; i < ebul.length; i++) {
    var b = ebul[i]; if (R3) { bul3(b); continue; }
    if (b.sh === 'card') { ctx.fillStyle = '#0a0414'; ctx.fillRect(round(b.x - 2), round(b.y - 3), 5, 7); ctx.fillStyle = '#fff'; ctx.fillRect(round(b.x - 1), round(b.y - 2), 3, 5); ctx.fillStyle = '#ff2650'; ctx.fillRect(round(b.x), round(b.y - 1), 1, 2); }
    else if (b.sh === 'coin') { ctx.fillStyle = '#5a3a00'; ctx.fillRect(round(b.x - 2), round(b.y - 2), 4, 4); ctx.fillStyle = '#ffd84a'; ctx.fillRect(round(b.x - 1), round(b.y - 2), 3, 3); ctx.fillStyle = '#fff6c8'; ctx.fillRect(round(b.x - 1), round(b.y - 2), 1, 1); }
    else if (b.sh === 'orb' || b.sh === 'slug') drawRngBul(b);
    else if (R3) r3Bul(b); else { ctx.fillStyle = '#fff'; ctx.fillRect(round(b.x - 1), round(b.y - 1), 3, 3); }
  }

  evDrawWorld(cx, cy); // Runde 11: Events (Stromausfall, Laufbahn, Kiste, Kopfgeld)
  // Ulti/Finale: Abdunkeln, Spieler oben drauf
  var dark = 0;
  if (ult) dark = ult.urek ? urekDark() : ult.boom ? max(0, .6 - (ult.t - ultTimes().tBoom) * 1.6) : min(.6, ult.t * 2.5);
  if (fin) dark = fin.killed ? max(.15, .65 - (fin.t - 1.85) * .6) : min(.65, fin.t * 1.6);
  if (dark > 0) {
    ctx.globalAlpha = dark; ctx.fillStyle = '#05001a'; ctx.fillRect(cx - 2, cy - 2, VW + 4, VH + 4); ctx.globalAlpha = 1;
    if (R3 && fin && fin.prime && !fin.prime.dead) r3Boss(fin.prime, t);
    else if (fin && fin.prime && !fin.prime.dead) { var fpe = fin.prime, fsp = sget(fpe.type, floor(t * 5 + fpe.ph), P.x < fpe.x, fpe.fl > 0), fw = fsp.width * fpe.sc, fh = fsp.height * fpe.sc;
      if (fpe.split != null) drawSplitBoss(fpe, fsp, fw, fh, 0); else ctx.drawImage(fsp, round(fpe.x - fw / 2), round(fpe.y - fh / 2), fw, fh); }
    if (!G.dead) drawPlayer();
  }

  pfMark('enemies+dark');
  // ======= Lichtpass (additiv) =======
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  // Spieler-Aura
  if (!G.dead && G.ult >= 1) glowAt(kitOf().aura[0], P.x, P.y, 22, .16 * abs(sin(t * 4))); // Runde 13: Körper-Aura kommt aus drawAuraLight (Charakterfarbe); hier nur noch der Ulti-bereit-Puls
  if (!G.dead) drawPlayerLight();
  pfMark('L:player');
  var gemCap = (LOWFX || QG < .9) && gems.length > (QG < .6 ? 60 : 120), gmax = QG >= .95 ? 1e9 : round(20 + 120 * QG), gn = 0; // Runde 10: Glow-Obergrenze
  for (i = 0; i < gems.length && gn < gmax; i++) {
    g = gems[i]; if (gemCap && g.k === 'gem1') continue; if (g.x < cx - 8 || g.x > x1 + 8 || g.y < cy - 8 || g.y > y1 + 8) continue;
    gn++;
    glowFix(g.k === 'gem3' ? 'rd' : g.k === 'gem2' ? 'gr' : 'bl', g.x, g.y, g.k === 'gem3' ? 12 : 8, .4); // Runde 13: etwas ruhiger
  }
  pfMark('L:gems');
  for (i = 0; i < items.length; i++) glowAt(items[i].k === 'core' ? 'cy' : items[i].k === 'heal' || items[i].k === 'chest' ? 'ye' : 'rd', items[i].x, items[i].y, items[i].k === 'chest' ? 26 : 16, .5 + .2 * sin(t * 6));
  for (i = 0; i < drawList.length; i++) { e = drawList[i]; if (e !== P && e.boss) glowAt(e.col, e.x, e.y, e.r * 2.5, .35); else if (e !== P && e.elite) glowAt('ye', e.x, e.y, 18, .4 + .15 * sin(t * 6 + e.ph)); }
  pfMark('L:items+boss');
  drawMobLight(t); drawHazardsLight(); evDrawLight(t);
  if (dl && R3) orb3Draw(dgm, true);
  else if (dl) {
    for (i = 0; i < cnt; i++) { a = G.droneA + i / cnt * TAU; glowAt(dgm.axe ? 'lx' : 'li', P.x + cos(a) * orb, P.y + sin(a) * orb, dgm.axe ? 18 : 10, .6); }
  }
  for (i = 0; i < ebul.length; i++) { b = ebul[i]; glowW(b.c, b.x, b.y, 8, .9); }
  pfMark('glowsL');
  for (i = 0; i < proj.length; i++) {
    p = proj[i];
    if (p.k === 'nade') glowAt('or', p.x, p.y - p.h, 9, .8);
    else if (R3 && p.k === 'orb') { r3Dir(txFire('gr', 0), p.x, p.y, realT * 9 + p.x, -11, -11, 22, 22, 1); r3Dir(txVortex('tg'), p.x, p.y, -realT * 12, -9, -9, 18, 18, 1); glowW('rd', p.x, p.y, 7, .8); glowW('wh', p.x, p.y, 4, 1); if (rnd() < .4) fx3('fire', p.x, p.y, rnd() * TAU, 5, 11, .28, 'gr', .8, { v: 1 }); }
    else if (p.k === 'orb') { glowW('tg', p.x, p.y, 11, .85); glowW('rd', p.x, p.y, 5, .7); ctx.globalAlpha = 1; ctx.fillStyle = '#eaffd0'; ctx.fillRect(round(p.x) - 1, round(p.y) - 1, 2, 2); }
    else if (p.k === 'wave') { if (p.fe) drawFeatherDart(p); else drawWave(p); }
    else drawShot(p);
  }
  for (i = 0; i < slashes.length; i++) drawSlash(slashes[i]);
  pfMark('proj+slash');
  drawKatanaFx();
  if (G.wep.darm && !G.dead) drawBookFx(); else if (G.wep.hass && !G.dead) drawDaggerFx();
  pfMark('redfx');
  drawBolts();
  drawStrikes(cy);
  drawPrimeLight(t);
  drawRarityFx(cy);
  pfMark('bolts+rarity');
  drawR8Light(cy);
  pfMark('r8light');
  drawParticlesLight(); if (R3) fx3Light();
  pfMark('parts');
  drawCuts();
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
  drawKatana(true);
  pfMark('cuts');
  drawNumbers(cx, cy);
  pfMark('nums');
  var wdt = paused || levelOpen || evoOpen ? 0 : clamp(realT - wtLast, 0, .05); wtLast = realT;
  drawWText(wdt);
  // Spieler-HP
  if (!G.dead && !fin) {
    var hw = 16, hx = round(P.x - hw / 2), hy = round(P.y + (R3 ? 15 : 13));
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(hx - 1, hy - 1, hw + 2, 4);
    ctx.fillStyle = P.hp / ST.maxHp < .3 ? '#ff2650' : '#36ff7a'; ctx.fillRect(hx, hy, round(hw * clamp(P.hp / ST.maxHp, 0, 1)), 2);
  }
}
function drawPlayer() {
  if (G.dead) return;
  if (R3) { r3Player(); return; }
  var ast = auraStage();
  if (!fin) drawAuraBack(ast); // Runde 8: Level-Auren (ab Lv 40) – Apu: Blitze + Flammen, Urek: Blitze + Gravitationsringe
  if (P.inv > 0 && !ult && !(P.skI > 0) && floor(realT * 20) % 2 === 0 && P.inv < 1.5) ctx.globalAlpha = .45; // Runde 14: kein Blinken während Dash/Sprung
  var psn = pSprName(), f = P.mv || P.vx || P.vy ? floor(P.anim / 7) % sprFrames(psn) : 0;
  var spr = sget(psn, f, P.fl, false), psc = pScale();
  var lgU = isUrek() ? urekLunge() : null; if (lgU) ctx.translate(lgU[0], lgU[1]); // Runde 11: Ausfallschritt beim Schlag
  if (katTier() === 3) drawGreat(true); // Zweihänder über der Schulter (hinter Apu)
  var kyB = isKyra() && kyHamBehind(); if (kyB && (!redWep() || ult)) drawKyraHammer(); // Kyra: Hammer in Ruhe hinter dem Rücken
  var kyK = isKyra() ? kyPose() : -1; // Runde 12: Karatekick-Posen während der Ulti
  if (kyK < 0 && !(P.inv > 0 && !ult && !(P.skI > 0) && P.inv < 1.5 && floor(realT * 20) % 2 === 0)) { var ga0 = ctx.globalAlpha; drawPresenceBack(spr, psn, f, psc); ctx.globalAlpha = ga0; } // Runde 13: Randlicht + Bodenschein
  if (kyK >= 0) drawKyraKick(kyK);
  else if (psc === 1) dImg(spr, P.x, apuDrawY());
  else { // wächst ab den Füßen · Runde 15: ab Lv 80 fein aufgelöste Figur (hdSpr)
    var pw = spr.width * psc, ph2 = spr.height * psc, fy = apuDrawY() + spr.height / 2, hd = G.level >= 80 ? hdSpr(psn, f, P.fl, lvViolet() ? 'vx' : kitOf().aura[0]) : null;
    if (hd) { ctx.imageSmoothingEnabled = true; ctx.drawImage(hd, round(P.x - pw / 2), round(fy - ph2), round(pw), round(ph2)); ctx.imageSmoothingEnabled = false; }
    else ctx.drawImage(spr, round(P.x - pw / 2), round(fy - ph2), round(pw), round(ph2));
  }
  ctx.globalAlpha = 1;
  if (kyK < 0) drawOniEyes(true);
  drawEyeSmoke();
  if (isUrek()) drawUrekGloves();
  if (lgU) ctx.translate(-lgU[0], -lgU[1]);
  else if (isKyra() && !kyB && (!redWep() || ult)) drawKyraHammer();
  drawKatana(false);
  if (G.wep.darm) drawBook(); else if (G.wep.hass) drawTwinDaggers();
}
/* ======================= Playtest 4: Apu-Pose (Schweben), Ulti-Stufen-Aura, rote Waffen zeichnen ======================= */
var epv = [0, 0];
function apuDrawY() { return P.y + (P.mv ? -abs(sin(P.anim * .45)) : 0) - pLift(); }
function eyePos(out) { if (R3) return r3Eye(out); // Augen-Pixel im Apu-Sprite (14x20): Zeile 5, Spalte 9 (gespiegelt 4) · Runde 8: mit Wachstum
  var k = pScale(), fy = apuDrawY() + 10, u = G && G.char === 'urek', cx = u ? 8.5 : 9.5, ry = u ? 4.5 : 5.5; // Runde 15: Urek-Auge Spalte 8 / Zeile 4
  out[0] = P.x + ((P.fl ? 14 - cx : cx) - 7) * k; out[1] = fy - (20 - ry) * k; return out;
}
/* ---- Runde 15: Lv 80 – fein aufgelöste Figur (Scale3x-Kanten + Randlicht, Schattierung, Glanzlichter), Lv 100 – Oni-Feueraugen ---- */
var HDC = {}, HDN = 0;
function hdSpr(psn, f, fl, rim) {
  var key = psn + '|' + f + (fl ? 'f' : '') + rim, c = HDC[key]; if (c) return c;
  var src = sget(psn, f, fl, false), w = src.width, h = src.height;
  if (!src.getContext || w > 64 || h > 64) return null;
  if (++HDN > 48) { HDC = {}; HDN = 1; }
  var sd = src.getContext('2d').getImageData(0, 0, w, h).data, K = 3, W3 = w * K, H3 = h * K;
  c = mk(W3, H3); var g = c.getContext('2d'), im = g.createImageData(W3, H3), d = im.data, x, y, i, o = new Int32Array(W3 * H3);
  function px(xx, yy) { if (xx < 0 || yy < 0 || xx >= w || yy >= h) return -1; var q = (yy * w + xx) * 4; return sd[q + 3] < 128 ? -1 : (sd[q] << 16 | sd[q + 1] << 8 | sd[q + 2]); }
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) { // Scale3x: glättet Treppenkanten, behält Pixel-Farben
    var A = px(x - 1, y - 1), B = px(x, y - 1), C = px(x + 1, y - 1), D = px(x - 1, y), E = px(x, y), F = px(x + 1, y), Gq = px(x - 1, y + 1), H = px(x, y + 1), I = px(x + 1, y + 1), e = [E, E, E, E, E, E, E, E, E];
    if (B !== H && D !== F) {
      e[0] = D === B ? D : E; e[1] = (D === B && E !== C) || (B === F && E !== A) ? B : E; e[2] = B === F ? F : E;
      e[3] = (D === B && E !== Gq) || (D === H && E !== A) ? D : E; e[5] = (B === F && E !== I) || (H === F && E !== C) ? F : E;
      e[6] = D === H ? D : E; e[7] = (D === H && E !== I) || (H === F && E !== Gq) ? H : E; e[8] = H === F ? F : E;
    }
    for (i = 0; i < 9; i++) o[(y * K + (i / 3 | 0)) * W3 + x * K + i % 3] = e[i];
  }
  var RC = COL[rim] || COL.wh, lx = fl ? 1 : -1; // Licht von oben + vorne-hinten (Randlicht auf der Rückseite)
  for (y = 0; y < H3; y++) for (x = 0; x < W3; x++) {
    var v = o[y * W3 + x]; if (v < 0) continue;
    var r = v >> 16 & 255, gg = v >> 8 & 255, bb = v & 255, q4 = (y * W3 + x) * 4;
    var up = y > 0 ? o[(y - 1) * W3 + x] : -1, dn = y < H3 - 1 ? o[(y + 1) * W3 + x] : -1, sl = x + lx >= 0 && x + lx < W3 ? o[y * W3 + x + lx] : -1, sr = x - lx >= 0 && x - lx < W3 ? o[y * W3 + x - lx] : -1;
    var lum = (r * 3 + gg * 6 + bb) / 2550, sh = 1.08 - .16 * y / H3; // weicher Verlauf von oben (hell) nach unten (dunkel)
    if (lum < .12) { sh = 1; } // Kontur bleibt schwarz
    r *= sh; gg *= sh; bb *= sh;
    if (lum >= .12 && (up < 0 || sl < 0)) { var m = up < 0 ? .55 : .4; r += (RC[0] - r) * m; gg += (RC[1] - gg) * m; bb += (RC[2] - bb) * m; } // Randlicht
    else if (lum >= .12 && up >= 0 && up !== v && ((up >> 16 & 255) * 3 + (up >> 8 & 255) * 6 + (up & 255)) / 2550 < lum - .08 && x % 3 === 1) { r += (255 - r) * .35; gg += (255 - gg) * .35; bb += (255 - bb) * .35; } // Glanzlicht an Kanten
    if (lum >= .12 && (dn < 0 || sr < 0)) { r *= .72; gg *= .72; bb *= .78; } // Eigenschatten unten/vorn
    d[q4] = min(255, r); d[q4 + 1] = min(255, gg); d[q4 + 2] = min(255, bb); d[q4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return (HDC[key] = c);
}
var eyeSmoke = []; // Lv 100: Rauchschwaden aus den Feueraugen {x, y, vx, vy, t, d, r}
function updateEyeSmoke(dt) {
  for (var i = eyeSmoke.length - 1; i >= 0; i--) { var m = eyeSmoke[i]; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt * .8; if (m.t >= m.d) { eyeSmoke[i] = eyeSmoke[eyeSmoke.length - 1]; eyeSmoke.pop(); } }
  if (!lvViolet() || G.dead || fin || ult) return;
  G.smT = (G.smT || 0) - dt;
  if (G.smT <= 0 && eyeSmoke.length < (MOB ? 10 : 18)) {
    G.smT = MOB ? .11 : .07; var side = P.fl ? -1 : 1, k = pScale();
    eyeSmoke.push({ x: epv[0] - side * 2, y: epv[1] - 1, vx: -side * rr(14, 26) * k * .6 + P.vx * .3, vy: rr(-16, -8), t: 0, d: rr(.7, 1.1), r: rr(1.2, 2) * k * .6 });
  }
}
function drawEyeSmoke() { // normaler Pass: weiche, graue Schwaden (nach hinten oben)
  if (!eyeSmoke.length) return;
  ctx.fillStyle = '#c8c0d8';
  for (var i = 0; i < eyeSmoke.length; i++) { var m = eyeSmoke[i], q = m.t / m.d, r = m.r * (1 + 2.2 * q); ctx.globalAlpha = .22 * sin(PI * min(1, q * 1.3 + .05)) * (1 - q); ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawOniEyes(body) { // Augen aus brennendem Feuer: body = normaler Pass (deckende Flammenzungen nach hinten oben), sonst Lichtpass (Glut-Glow)
  if (!lvViolet() || G.dead || fin) return;
  eyePos(epv); var ex = epv[0], ey = epv[1], side = P.fl ? -1 : 1, t = realT, k = pScale() * .7, i;
  if (!body) { glowAt('vi', ex, ey, 7 * k, .35); glowAt('or', ex, ey, 3.5 * k, .5); glowAt('wh', ex, ey, 1.8 * k, .8); ctx.globalAlpha = 1; return; }
  for (i = 4; i >= 0; i--) { // hinten (violett, lang) → vorne (gelb, kurz)
    var fl = .6 + .4 * sin(t * 19 + i * 1.7) * sin(t * 7.7 + i * 2.9), L = (4 + 4 * fl + i * 1.6) * k, ang = -PI / 2 - side * (.45 + i * .22) + sin(t * 9 + i) * .14;
    var tx = ex + cos(ang) * L, ty = ey + sin(ang) * L, w = (1.1 + i * .12) * k, nx = -sin(ang) * w, ny = cos(ang) * w;
    ctx.globalAlpha = .9 - i * .1; ctx.fillStyle = i === 0 ? '#fff0a0' : i === 1 ? '#ffb020' : i === 2 ? '#ff5a1a' : i === 3 ? '#c03cff' : '#7a2ad8';
    ctx.beginPath(); ctx.moveTo(ex + nx, ey + ny); ctx.quadraticCurveTo((ex + tx) / 2 + nx * 1.3, (ey + ty) / 2 + ny * 1.3, tx, ty); ctx.quadraticCurveTo((ex + tx) / 2 - nx * .5, (ey + ty) / 2 - ny * .5, ex - nx, ey - ny); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(round(ex - .6 * k), round(ey - .6 * k), max(1, round(1.2 * k)), max(1, round(1.2 * k)));
}
function updatePlayerFx(dt) {
  var tr = ultTier(); eyePos(epv);
  var et = P.etr || (P.etr = []);
  et.unshift(epv[0], epv[1]); if (et.length > 20) et.length = 20;
  if (G.pwr) { G.pwr.t += dt; if (G.pwr.t > 1.3) G.pwr = null; }
  var ast = auraStage();
  if (ast >= 1 && rnd() < (.03 + .012 * ast) + .25 * auraBurst()) auraSpark(ast); // Runde 13: Funken fast nur während der Entladung
  auraIdle(dt);
  if (G.level >= 80) { G.bigK = min(1.5, (G.bigK || 1) + dt * .9); P.r = 6; } else { G.bigK = 1; P.r = 5; } // Runde 15: Lv 80 – Figur wächst weich, Hitbox nur leicht größer
  if (G.level >= 50 && !fin && rnd() < (.12 + .004 * (G.level - 50)) * QP) { var vio = lvViolet(); part(P.x + rr(-8, 8) * pScale(), apuDrawY() + rr(-4, 10), rr(-8, 8), rr(-60, -30), rr(.35, .7), vio ? (rnd() < .6 ? 'vi' : 'vx') : (rnd() < .6 ? 'or' : 'ye'), 1, 0, 1, -30); } // Glut-Funken
  updateEyeSmoke(dt);
  if (tr === 2 && G.char === 'apu') {
    var side = P.fl ? -1 : 1;
    if (rnd() < .35) part(epv[0], epv[1], -side * rr(10, 45) + P.vx * .3, rr(-75, -35), rr(.16, .3), rnd() < .5 ? 'au' : 'or', 1, 1, 2, -40); // Flammen aus den Augen
    if (rnd() < .18) part(P.x + rr(-9, 9), apuDrawY() + rr(-6, 11), rr(-8, 8), rr(-65, -30), rr(.4, .8), rnd() < .6 ? 'au' : 'ye', 1, 0, 1, -30); // aufsteigende Funken (Runde 13: weniger)
  }
}
function powerUpBurst(tr) { // kurzer Verwandlungs-Moment beim Erreichen einer neuen Ulti-Stufe
  G.pwr = { t: 0, tier: tr };
  var ck = tr === 2 ? 'au' : 'vi';
  if (hasSfx('powerUp')) sfx('powerUp', tr); else if (hasSfx('ultTier')) sfx('ultTier', tr); else sfx('evolve', tr + 1);
  ring(P.x, P.y, 70, ck, .6); ring(P.x, P.y, 46, 'wh', .4); ring(P.x, P.y, 110, ck, .9);
  burst(P.x, P.y, 46, ck, 260, .8, 2); burst(P.x, P.y, 20, 'wh', 200, .5, 1); part(P.x, P.y, 0, 0, .5, ck, 90, 3);
  flashC = max(flashC, .4); flashCK = ck; punch(.5, .9, .4, .3); addTrauma(.4);
  query(P.x, P.y, 90, function (e, dx, dy) { if (!e.boss) { var a = atan2(dy, dx); e.kx += cos(a) * 300; e.ky += sin(a) * 300; } });
}
function flameTongues(cx, cy, n, a, front, pal) { // flackernde Flammenzungen rund um Apus Körper (additiv) · Runde 15: pal = [außen, innen]
  var t = realT, c0 = pal ? pal[0] : '#ff9a1a', c1 = pal ? pal[1] : '#ffe680';
  for (var i = 0; i < n; i++) {
    var an = i / n * TAU + .2, bx = cx + cos(an) * 8.5, by = cy + sin(an) * 9 + 2;
    if (front && sin(an) < .2) continue;
    var fl = .5 + .5 * sin(t * 17 + i * 2.3) * sin(t * 7.1 + i), h = 8 + 9 * fl + (sin(an) < 0 ? 4 : 0), w = 2.6 + fl, sw = sin(t * 9 + i * 1.7) * 2.5;
    ctx.globalAlpha = .3 * a; ctx.fillStyle = c0;
    ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.quadraticCurveTo(bx - w * .7, by - h * .55, bx + sw, by - h); ctx.quadraticCurveTo(bx + w * .7, by - h * .55, bx + w, by); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .4 * a; ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(bx - w * .45, by); ctx.quadraticCurveTo(bx - w * .3, by - h * .4, bx + sw * .6, by - h * .7); ctx.quadraticCurveTo(bx + w * .3, by - h * .4, bx + w * .45, by); ctx.closePath(); ctx.fill();
  }
}
var FL_VIO = ['#8a3cff', '#d2a0ff'];
function drawFlameAuraBack(k, al, vio) { // Stufe 2: goldene Flammen-Aura hinter Apu · Runde 8: k = Größe · Runde 15: al = Deckkraft, vio = violettes Oni-Feuer (Lv 100)
  var cy = apuDrawY(); k = k || 1; al = al || .6;
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  glowAt(vio ? 'vi' : 'au', P.x, cy - 1, (26 + 3 * sin(realT * 13)) * k, vio ? .38 : .3); // Runde 13: dezenter (weniger überlagerte Glows um den Spieler)
  glowAt(vio ? 'pu' : 'or', P.x, cy + 4, 14 * k, vio ? .28 : .2);
  ctx.save(); ctx.translate(P.x, cy + 10); ctx.scale(k, k); ctx.translate(-P.x, -(cy + 10));
  flameTongues(P.x, cy - 1, round(12 + 3 * (k - 1) * 4), al, false, vio ? FL_VIO : null);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}
function drawPlayerLight() { // Lichtpass: Augen (je Ulti-Stufe heller), Lichtspuren, Flammen vorn, Verwandlungs-Blitz
  if (G.dead || fin) return;
  var tr = ultTier(), t = realT, et = P.etr, i; eyePos(epv);
  var ex = epv[0], ey = epv[1], side = P.fl ? -1 : 1;
  if (lvViolet()) {} // Runde 15: Lv 100 – Oni-Feueraugen ersetzen Augen-Glow + Glanzstreif (drawOniEyes)
  else if (tr === 0) glowAt('cy', ex, ey, 3, .5);
  else {
    var ck = tr === 2 ? 'au' : 'vi';
    if (et && et.length >= 4) {
      ctx.lineCap = 'round'; ctx.strokeStyle = cstr(ck, 1); ctx.lineWidth = tr === 2 ? 2 : 1.3;
      for (i = 2; i < et.length; i += 2) { ctx.globalAlpha = (1 - i / et.length) * (tr === 2 ? .6 : .5); ctx.beginPath(); ctx.moveTo(et[i - 2], et[i - 1]); ctx.lineTo(et[i], et[i + 1]); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = .75; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; // kurzer Glanzstreif
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - side * (tr === 2 ? 7 : 5), ey - 1); ctx.stroke();
    glowAt(ck, ex, ey, tr === 2 ? 9 : 7, .95);
    glowAt('wh', ex, ey, tr === 2 ? 4.5 : 3.2, 1);
    if (tr === 2 && G.char === 'apu' && G.level < 50) flameTongues(P.x, apuDrawY() - 1, 16, .13, true); // nur dünne Zungen vor den Beinen – Apu bleibt sichtbar (Runde 13: dezenter)
  }
  if (G.level >= 50 && !ult) { // Runde 15: Feuer-Aura vorn – dünne Zungen an den Beinen (Figur bleibt sichtbar)
    var fs0 = pScale() * .8, fcy = apuDrawY() - 1;
    ctx.save(); ctx.translate(P.x, fcy + 11); ctx.scale(fs0, fs0); ctx.translate(-P.x, -(fcy + 11));
    flameTongues(P.x, fcy, 16, lvViolet() ? .14 : .13, true, lvViolet() ? FL_VIO : null); ctx.restore();
  }
  drawOniEyes();
  var W2 = G.pwr;
  if (W2) {
    var k = W2.t / 1.3, ck2 = W2.tier === 2 ? 'au' : 'vi', fa = 1 - k;
    glowAt(ck2, P.x, P.y - 6, 30 + 70 * easeOut(min(1, k * 3)), .9 * fa);
    var bw = 14 * fa + 2; ctx.globalAlpha = .55 * fa; ctx.fillStyle = cstr(ck2, 1); ctx.fillRect(P.x - bw, camY - 10, bw * 2, P.y - camY + 8);
    ctx.globalAlpha = .8 * fa; ctx.fillStyle = '#ffffff'; ctx.fillRect(P.x - bw * .25, camY - 10, bw * .5, P.y - camY + 8);
  }
  ctx.globalAlpha = 1;
}
/* ---- Zauberbuch ---- */
function drawBook() {
  bookPos(bkp);
  var N = G.nova, t = realT, open = N ? (N.slam ? max(0, 1 - (N.t - N.ts) / .6) : easeOut(min(1, N.t / .3))) : 0;
  ctx.globalAlpha = .45; ctx.drawImage(shadowSpr, round(bkp[0] - 5), round(P.y + 8), 10, 3); ctx.globalAlpha = 1;
  if (open > .25) {
    var spr = sget('bookBig', floor(t * 8), false, false), sc = .8 + .9 * open, w = spr.width * sc, h = spr.height * sc;
    ctx.drawImage(spr, round(bkp[0] - w / 2), round(bkp[1] - h / 2), round(w), round(h));
  } else dImg(sget('book', floor(t * (G.bk ? 18 : 5)), P.fl, false), bkp[0], bkp[1]);
}
function drawArcaneCircle(x, y, r, a, light) { // geometrischer Glyphenkreis (Ringe, Glyphen, Trabanten) – kein Pentagramm
  if (r < 2 || a <= 0) return;
  var t = realT, i;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .5);
  if (!light) {
    ctx.globalAlpha = .55 * a; ctx.strokeStyle = '#041204'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1; return;
  }
  ctx.globalAlpha = .8 * a; ctx.strokeStyle = cstr('tg', 1); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r * .9, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ff4a5e'; // Glyphenring (gegenläufig)
  for (i = 0; i < 24; i++) {
    var ga = -t * .8 + i / 24 * TAU, gx = cos(ga) * r * .95, gy = sin(ga) * r * .95;
    ctx.fillRect(gx - 1, gy - 2, 2, 4); if (i % 3 === 0) ctx.fillRect(gx - 2, gy - 1, 4, 1); else if (i % 3 === 1) ctx.fillRect(gx, gy - 3, 2, 1); else ctx.fillRect(gx - 2, gy + 1, 2, 1);
  }
  ctx.strokeStyle = cstr('rd', 1); ctx.globalAlpha = .75 * a; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); ctx.stroke();
  for (i = 0; i < 12; i++) { var ta = t * .5 + i / 12 * TAU; ctx.beginPath(); ctx.moveTo(cos(ta) * r * .62, sin(ta) * r * .62); ctx.lineTo(cos(ta) * r * (i & 1 ? .7 : .78), sin(ta) * r * (i & 1 ? .7 : .78)); ctx.stroke(); }
  ctx.strokeStyle = cstr('tg', 1); ctx.lineWidth = 1;
  for (i = 0; i < 6; i++) { var sa = -t * 1.1 + i / 6 * TAU; ctx.beginPath(); ctx.arc(cos(sa) * r * .62, sin(sa) * r * .62, r * .1, 0, TAU); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, r * .32, 0, TAU); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = .3 * a; ctx.drawImage(glowSpr('tg'), x - r, y - r * .5, r * 2, r);
  ctx.globalAlpha = .35 * a; ctx.drawImage(glowSpr('rd'), x - r * .5, y - r * .25, r, r * .5);
  ctx.globalAlpha = 1;
}
function drawBookFx() { if (R3) { book3(); return; } // Lichtpass: Buch-Glühen, Runen, Cast-Blitz, Nova (Glyphenkreis, Säule, Schockwelle)
  bookPos(bkp);
  var t = realT, N = G.nova, i;
  glowAt('tg', bkp[0], bkp[1], 13, .4 + .1 * sin(t * 8));
  ctx.fillStyle = cstr('rd', 1);
  for (i = 0; i < 3; i++) { var ra = t * 3 + i / 3 * TAU; ctx.globalAlpha = .9; ctx.fillRect(round(bkp[0] + cos(ra) * 10) - 1, round(bkp[1] + sin(ra) * 5) - 1, 2, 2); }
  if (G.bk) glowAt(G.bk.m === 2 ? 'rd' : 'tg', bkp[0], bkp[1], 20, .9 * (1 - G.bk.t / .35));
  if (N) {
    if (!N.slam) {
      var k = min(1, N.t / NOVA_UP);
      var w = lerp(2, 16, easeOut(k)) * (.9 + .1 * sin(t * 40));
      ctx.globalAlpha = .3 * k; ctx.fillStyle = cstr('tg', 1); ctx.fillRect(bkp[0] - w, camY - 10, w * 2, bkp[1] - camY + 10);
      ctx.globalAlpha = .6 * k; ctx.fillStyle = '#eaffd0'; ctx.fillRect(bkp[0] - 1, camY - 10, 2, bkp[1] - camY + 10);
      glowAt('tg', bkp[0], bkp[1], 40 * k, .8 * k); glowAt('rd', bkp[0], bkp[1], 18, .7 * k);
    } else {
      var p = (N.t - N.ts) / .6;
      if (p < 1) {
        var r = N.R * easeOut(p), th = 24 * (1 - p) + 2;
        ctx.globalAlpha = .5 * (1 - p); ctx.strokeStyle = cstr('tg', 1); ctx.lineWidth = th; ctx.beginPath(); ctx.arc(N.x, N.y, r, 0, TAU); ctx.stroke();
        ctx.globalAlpha = .7 * (1 - p); ctx.strokeStyle = cstr('rd', 1); ctx.lineWidth = th * .45; ctx.beginPath(); ctx.arc(N.x, N.y, r * .93, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#f0ffe0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(N.x, N.y, r, 0, TAU); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}
/* ---- Zwillingsdolche ---- */
function hdInfo() { var b = W.SPR && W.SPR.hdag; return b && b.px != null ? b : { px: 2, py: 2, len: 13 }; }
function drawTwinDaggers() {
  var F = G.hd, t = realT, img = sget('hdag', 0, false, false), B = hdInfo(), ly = apuDrawY(), i, q;
  if (!ult && G.shades) for (i = 0; i < G.shades.length; i++) { q = G.shades[i]; if (q.k < 0) continue; var im = apuTint('hr', cos(q.a) < 0); ctx.globalAlpha = q.ph === 3 ? .85 * (1 - min(1, q.k)) : .85; ctx.drawImage(im, round(q.x - im.width / 2), round(q.y - q.z - im.height / 2)); blit(img, q.x + cos(q.a) * 8, q.y - q.z, q.a, cos(q.a) < 0, B); }
  ctx.globalAlpha = 1;
  if (G.blades) for (i = 0; i < G.blades.length; i++) { q = G.blades[i]; if (q.t < 0) continue; ctx.save(); ctx.globalAlpha = min(1, (q.d - q.t) / .2); ctx.translate(q.x, q.y); ctx.scale(q.sc, q.sc); blit(img, 0, 0, -PI / 2 + q.ln, false, B); ctx.restore(); }
  for (var k = 0; k < 2; k++) {
    var s = k ? 1 : -1, an, ox, oy;
    if (F && realT - F.st < .09) { // Schnitt: Dolch fegt durch den Bogen
      var sw = (realT - F.st) / .09; an = F.a + F.dir * (s * .5 + 1.3 - 2.6 * easeOut(sw)); ox = cos(an) * 7; oy = sin(an) * 5;
    } else { an = P.aim + s * .3; ox = s * 8 + cos(P.aim) * 2; oy = 1 + sin(t * 3 + k * 2) * 1.4; }
    blit(img, P.x + ox, ly + oy, an, cos(an) < 0, B);
  }
}
var APUT = {};
function apuTint(ck, fl) {
  var key = ck + (fl ? 'f' : '') + pSprName(); if (APUT[key]) return APUT[key];
  var src = sget(pSprName(), 0, fl, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = cstr(ck, 1); x.fillRect(0, 0, c.width, c.height);
  return (APUT[key] = c);
}
function drawDaggerFx() { if (R3) { dagger3(); return; } // Lichtpass (alte Grafik): Dolch-Glühen, Male, Hass-Anzeige
  var ly = apuDrawY(), i, e, r, h = G.rage > 0 ? min(1, G.rage / RAGE_T) : G.hate || 0;
  glowAt('hr', P.x - 8, ly + 1, 7, .5); glowAt('hr', P.x + 8, ly + 1, 7, .5); if (G.rage > 0) glowAt('hr', P.x, ly, 32, .6);
  ctx.strokeStyle = cstr('hr', 1); ctx.lineWidth = 1.5;
  for (i = 0; i < en.length; i++) { e = en[i]; if (e.dead || !(e.hmT > G.t) || !e.hm) continue; r = 2 + e.hm; ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(e.x - r, e.y - r); ctx.lineTo(e.x + r, e.y + r); ctx.moveTo(e.x + r, e.y - r); ctx.lineTo(e.x - r, e.y + r); ctx.stroke(); }
  if (h > .01) { ctx.globalAlpha = .8; ctx.beginPath(); ctx.ellipse(P.x, P.y + 9, 13, 6, 0, -PI / 2, -PI / 2 + TAU * h); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
/* ---- Katana + Saya zeichnen (normaler Pass) ---- */
var KTINT = {};
function katSpr(kind, tr) { return sget(kind + (tr === 3 ? 3 : tr === 2 ? 2 : 0), 0, false, false); }
function bladeInfo() { var b = W.SPR && W.SPR.blade; return b && b.px != null ? b : { px: 4, py: 5, guard: 8, len: 25 }; }
function katTint(tr, ck) { // eingefärbte Silhouette für Nachbilder (gecacht)
  var key = tr + ck; if (KTINT[key]) return KTINT[key];
  var src = sget('katana' + (tr === 3 ? 3 : tr === 2 ? 2 : 0), 0, false, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = cstr(ck, 1); x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = .35; x.drawImage(src, 0, 0);
  return (KTINT[key] = c);
}
function katPivot(o, out) { // Griffpunkt für Pose o
  var B = bladeInfo(), sa = sayaAng(), m = sayaMouth(), gd = B.guard - B.px;
  var sx = m[0] - cos(sa) * gd, sy = m[1] - sin(sa) * gd;              // in der Scheide: Griff ragt nach vorn
  var hx = P.x + (P.fl ? -1 : 1) + cos(o.a) * 3, hy = P.y + 1 + sin(o.a) * 2; // gezogen: in Apus Hand, Arm schwingt mit
  out[0] = lerp(sx, hx, o.e); out[1] = lerp(sy, hy, o.e); return out;
}
var kpv = [0, 0];
function blit(img, x, y, a, vf, B) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (vf) ctx.scale(1, -1);
  ctx.drawImage(img, -B.px, -B.py); ctx.restore();
}
function blitHilt(img, x, y, a, vf, B) { // eingesteckt: nur Griff + Tsuba sichtbar, Klinge steckt in der (kürzeren) Scheide
  var hw = min(img.width, B.guard + 2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (vf) ctx.scale(1, -1);
  ctx.drawImage(img, 0, 0, hw, img.height, -B.px, -B.py, hw, img.height); ctx.restore();
}
function drawKatana(top) { if (R3) return; // top=false: Scheide (+ eingesteckte Klinge) beim Spieler; top=true: gezogene Klinge über den Lichteffekten
  if (!G || !katLv() || G.dead) return;
  if (katTier() === 3) { if (top) drawGreat(false); return; }
  var B = bladeInfo(), tr = katVisTier(), k = G.kan, o;
  if (ult && ult.idx > 0 && !ult.boom && !ult.back) { o = katPose(null); o.a = P.aim; o.e = 1; o.ph = 2; o.dir = 1; }
  else o = katPose(k);
  var sa = sayaAng(), m = sayaMouth(), gd = B.guard - B.px, sx = m[0] - cos(sa) * gd, sy = m[1] - sin(sa) * gd;
  var blade = katSpr('katana', tr), saya = katSpr('saya', tr);
  var vfS = P.fl;                                   // Scheide: Schneide oben (wie im Obi getragen)
  var vfB = (o.ph === 0 || o.ph === 4) ? P.fl : o.dir < 0; // Schwung: Schneide führt
  if (o.e <= 0.001) { if (!top) { blitHilt(blade, round(sx), round(sy), sa, vfS, B); ctx.globalAlpha = .85; blit(saya, round(sx), round(sy), sa, vfS, B); ctx.globalAlpha = 1; } return; }
  if (!top) { ctx.globalAlpha = .85; blit(saya, round(sx), round(sy), sa, vfS, B); ctx.globalAlpha = 1; return; }
  katPivot(o, kpv);
  blit(blade, kpv[0], kpv[1], o.a, vfB, B);
}
/* ---- Nachbilder + Glint der Klinge (Lichtpass) ---- */
function drawKatanaFx() {
  if (R3 && katTier() !== 3) { if (G && !G.dead) drawKat3(); return; } // Runde 16: Schweif kommt aus den Sichel-Texturen
  if (!G || !katLv() || G.dead) return;
  if (katTier() === 3) { if (R3) drawGreat3(); else drawGreatFx(); return; }
  var k = G.kan, B = bladeInfo(), tr = katVisTier();
  if (ult && ult.idx > 0 && !ult.boom && !ult.back) {
    katPivot({ a: P.aim, e: 1 }, kpv); glowAt(tr === 3 ? 'rd' : 'cy', kpv[0] + cos(P.aim) * 16, kpv[1] + sin(P.aim) * 16, 16, .5);
    return;
  }
  if (!k) return;
  var o = katPose(k), ph = o.ph, ck = k.c || 'cy';
  if (ph === 1) { // Iaijutsu-Blitz an der Mündung
    var m = sayaMouth(); glowAt('wh', m[0], m[1], 10, .7 * (1 - o.f)); glowAt(ck, m[0], m[1], 18, .6);
    return;
  }
  if (ph !== 2 && ph !== 3) return;
  var img = katTint(tr, ck), sweep = (k.a1 - k.a0), cur = o.a, fade = ph === 3 ? 1 - o.f : 1;
  var vf = k.dir < 0, n = 5;
  for (var i = n; i >= 1; i--) { // Bewegungsunschärfe: Nachbilder hinter der Klinge
    var back = min(abs(sweep) * (ph === 2 ? o.f : 1), abs(sweep) * .5) * i / n;
    var ga = cur - (sweep >= 0 ? 1 : -1) * back;
    katPivot({ a: ga, e: 1 }, kpv);
    ctx.globalAlpha = (.55 - i * .09) * fade;
    blit(img, kpv[0], kpv[1], ga, vf, B);
  }
  katPivot(o, kpv);
  var tipL = B.len - B.px - 2;
  glowAt(ck, kpv[0] + cos(cur) * tipL * .6, kpv[1] + sin(cur) * tipL * .6, 18, .55 * fade);
  glowAt('wh', kpv[0] + cos(cur) * tipL, kpv[1] + sin(cur) * tipL, 7, .9 * fade);
  ctx.globalAlpha = 1;
}
function drawSlash(s) {
  if (R3) { drawSlash3(s); return; }
  if (s.t < 0) return;
  var p = min(1, s.t / s.d), fade = s.t > s.d ? max(0, 1 - (s.t - s.d) / .1) : 1;
  var a0 = s.a - s.dir * s.arc / 2, sw = s.arc * easeOut(p), lead = a0 + s.dir * sw, trail = a0 + s.dir * max(0, sw - s.arc * (s.w ? .55 : .8));
  if (s.t > s.d) trail = lead - s.dir * s.arc * .8 * fade;
  var ccw = s.dir < 0, x = P.x + (s.ox || 0), y = P.y + 1 + (s.oy || 0);
  if (abs(lead - trail) < .02) return;
  if (s.dk || s.kb) { // Rojhat's Rache / Kurohane: schwarzer Kern unter dem Neon
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (s.kb ? .4 : .55) * fade; ctx.fillStyle = s.kb ? '#0a0010' : '#12000a';
    ctx.beginPath(); ctx.arc(x, y, s.r * .92, trail, lead, ccw); ctx.arc(x, y, s.r * .55, lead, trail, !ccw); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
  }
  // breite Sichel
  ctx.fillStyle = cstr(s.c, 1);
  ctx.globalAlpha = (s.w ? (s.dk ? .09 : .14) : .22) * fade;
  ctx.beginPath(); ctx.arc(x, y, s.r + 2, trail, lead, ccw); ctx.arc(x, y, s.r * .35, lead, trail, !ccw); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = (s.w ? (s.dk ? .18 : .28) : .42) * fade;
  var mid = trail + (lead - trail) * .45;
  ctx.beginPath(); ctx.arc(x, y, s.r, mid, lead, ccw); ctx.arc(x, y, s.r * .62, lead, mid, !ccw); ctx.closePath(); ctx.fill();
  // heller Rand
  ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, s.r, trail + (lead - trail) * .6, lead, ccw); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = cstr(s.c, 1);
  ctx.beginPath(); ctx.arc(x, y, s.r + 3, trail + (lead - trail) * .3, lead, ccw); ctx.stroke();
  glowAt(s.c, x + cos(lead) * s.r * .8, y + sin(lead) * s.r * .8, 14, .7 * fade);
  if (s.ln) { // Runde 15: 1-2-3-Kombo – scharfe Schnittsehne quer über den Bogen
    var ex = x + cos(a0) * s.r * .92, ey = y + sin(a0) * s.r * .92, fx = x + cos(lead) * s.r * .92, fy = y + sin(lead) * s.r * .92;
    ctx.lineCap = 'round'; ctx.globalAlpha = .5 * fade; ctx.strokeStyle = cstr(s.c, 1); ctx.lineWidth = s.big ? 4 : 2.5;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.globalAlpha = .95 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s.big ? 1.6 : 1;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(fx, fy); ctx.stroke(); ctx.lineCap = 'butt';
    if (s.big) glowAt('wh', (ex + fx) / 2, (ey + fy) / 2, 12, .6 * fade);
  }
  ctx.globalAlpha = 1;
}
function drawWave(p) {
  if (R3) { drawWave3(p); return; }
  var c = p.c || 'cy';
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
  var r = p.r, f = min(1, p.l / .2);
  if (p.big) { // dunkler Blutmond-Kern
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .6 * f; ctx.fillStyle = '#14000a';
    ctx.beginPath(); ctx.arc(-r * .7, 0, r * 1.2, -1.0, 1.0); ctx.arc(-r * 1.05, 0, r * 1.1, .95, -.95, true); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalAlpha = .6 * f; ctx.fillStyle = cstr(c, 1);
  ctx.beginPath(); ctx.arc(-r * .6, 0, r * 1.3, -1.1, 1.1); ctx.arc(-r * 1.1, 0, r * 1.2, 1.0, -1.0, true); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = p.big ? 2.5 : 1.5;
  ctx.beginPath(); ctx.arc(-r * .6, 0, r * 1.3, -.9, .9); ctx.stroke();
  ctx.restore();
  glowAt(c, p.x, p.y, r * (p.big ? 2.4 : 1.8), (p.big ? .6 : .45) * f);
}
function drawShot(p) {
  if (R3 && p.k === 'gfist') { var gf = min(1, p.l / .15), gl3 = p.r * 6.4, gc = isFlut() ? 'or' : 'au'; drill3(p.x - cos(p.a) * gl3 * .82, p.y - sin(p.a) * gl3 * .82, p.a, gl3, p.r * 2.7, gc, gf); for (var gm = 0; gm < 2; gm++) { var gq = (realT * 3.4 + gm * .5) % 1; mach3(p.x - cos(p.a) * p.r * 4.6 * gq, p.y - sin(p.a) * p.r * 4.6 * gq, p.a, p.r * (.7 + 1.1 * gq), gm ? 'vi' : gc, .8 * (1 - gq) * gf); } glowW(gc, p.x, p.y, p.r * 1.8, .5 * gf); ctx.globalAlpha = 1; return; }
  if (R3) { drawShot3(p); return; }
  var f = min(1, p.l / .15), ca = cos(p.a), sa = sin(p.a);
  ctx.globalAlpha = f; ctx.lineCap = 'round';
  if (p.k === 'gfist') { // Runde 8: Ureks Goldfaust
    ctx.strokeStyle = cstr('au', .55); ctx.lineWidth = p.r * 1.3; ctx.beginPath(); ctx.moveTo(p.x - ca * p.r * 2.6, p.y - sa * p.r * 2.6); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1.5; for (var gl = -1; gl <= 1; gl++) { ctx.beginPath(); ctx.moveTo(p.x - ca * p.r * 3.2 - sa * gl * p.r * .5, p.y - sa * p.r * 3.2 + ca * gl * p.r * .5); ctx.lineTo(p.x - ca * p.r * 1.2 - sa * gl * p.r * .5, p.y - sa * p.r * 1.2 + ca * gl * p.r * .5); ctx.stroke(); }
    glowAt('au', p.x, p.y, p.r * 2.6, .9 * f); glowAt('wh', p.x, p.y, p.r * .9, f);
    ctx.globalAlpha = f; ctx.fillStyle = '#2a1408'; ctx.fillRect(round(p.x) - 3, round(p.y) - 3, 6, 6); // Energie-Faust: nackte Faust im Goldschein
    ctx.fillStyle = '#d8985e'; ctx.fillRect(round(p.x) - 2, round(p.y) - 2, 4, 4); ctx.fillStyle = '#ffd0a0'; ctx.fillRect(round(p.x + ca * 1.5) - 1, round(p.y + sa * 1.5) - 1, 2, 2);
  } else if (p.k === 'dag') {
    ctx.strokeStyle = cstr(p.c, 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - ca * 5, p.y - sa * 5); ctx.lineTo(p.x + ca * 4, p.y + sa * 4); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - ca * 2, p.y - sa * 2); ctx.lineTo(p.x + ca * 5, p.y + sa * 5); ctx.stroke();
    glowAt(p.c, p.x, p.y, p.gold ? 10 : 7, .6 * f);
  } else if (p.k === 'arrow') {
    ctx.strokeStyle = '#a8e8a0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x - ca * 8, p.y - sa * 8); ctx.lineTo(p.x + ca * 3, p.y + sa * 3); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(round(p.x + ca * 3) - 1, round(p.y + sa * 3) - 1, 2, 2);
    ctx.fillStyle = cstr(p.c, 1); ctx.fillRect(round(p.x - ca * 8) - 1, round(p.y - sa * 8) - 1, 2, 2);
    glowAt(p.c, p.x, p.y, 6, .5 * f);
  } else if (p.k === 'stone') {
    ctx.fillStyle = '#e8d870'; ctx.fillRect(round(p.x) - 2, round(p.y) - 2, 4, 4); ctx.fillStyle = '#fff'; ctx.fillRect(round(p.x) - 1, round(p.y) - 2, 1, 1);
    glowAt(p.c, p.x, p.y, 8, .55 * f);
  } else if (p.k === 'knife') {
    var r = p.r;
    ctx.strokeStyle = cstr(p.c, .8); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - ca * r, p.y - sa * r); ctx.lineTo(p.x + ca * r, p.y + sa * r); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ca * r, p.y + sa * r); ctx.stroke();
    glowAt(p.c, p.x, p.y, r * 1.6, .45 * f);
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
}
function drawDarkFx() { // normaler Pass: Federn + dunkle Schnittkerne
  var i;
  drawAuraDark(false);
  if (!R3) drawKuroDark(); skDraw(true);
  for (i = 0; i < rcuts.length; i++) {
    var c = rcuts[i], g = min(1, c.t / .05), f = 1 - c.t / c.d;
    var mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2;
    ctx.globalAlpha = .7 * f; ctx.strokeStyle = '#12000a'; ctx.lineWidth = c.w * 1.1 * f + 1;
    ctx.beginPath(); ctx.moveTo(lerp(mx, c.ax, g), lerp(my, c.ay, g)); ctx.lineTo(lerp(mx, c.bx, g), lerp(my, c.by, g)); ctx.stroke();
  }
  ctx.lineCap = 'round';
  var vx0 = camX - 8, vy0 = camY - 8, vx1 = camX + VW + 8, vy1 = camY + VH + 8, lv, pass; // Runde 10: Federn gebündelt (4 Alpha-Stufen × 3 Pfade statt 2 Striche je Feder)
  for (lv = 0; lv < 4; lv++) for (pass = 0; pass < 3; pass++) {
    var any = false;
    for (i = 0; i < FCAP; i++) {
      var fe = feath[i]; if (fe.l <= 0 || fe.x < vx0 || fe.x > vx1 || fe.y < vy0 || fe.y > vy1) continue;
      var fa = min(1, fe.l / fe.m * 2), fl = fa > .8 ? 3 : fa > .55 ? 2 : fa > .3 ? 1 : 0;
      if (fl !== lv || (pass === 1 && !(i & 1)) || (pass === 2 && (i & 1))) continue;
      if (!any) { any = true; ctx.beginPath(); }
      var cr = cos(fe.r) * 4.5, sr = sin(fe.r) * 4.5;
      if (pass === 0) { ctx.moveTo(fe.x - cr, fe.y - sr); ctx.lineTo(fe.x + cr, fe.y + sr); } else { ctx.moveTo(fe.x, fe.y); ctx.lineTo(fe.x + cr, fe.y + sr); }
    }
    if (!any) continue;
    ctx.globalAlpha = [.2, .45, .7, 1][lv]; ctx.strokeStyle = pass === 0 ? '#0a0208' : pass === 1 ? '#ff2650' : '#8a1028'; ctx.lineWidth = pass === 0 ? 3 : 1; ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}
var cloudC = null;
function cloudSpr() { // Runde 10: Giftwolke als ein vorgerendertes additives Bild (grün, roter Kern)
  if (cloudC) return cloudC;
  var c = mk(96, 96), x = c.getContext('2d'); x.globalCompositeOperation = 'lighter'; // straffer Verlauf: wird nur ~1,8 × r groß gezeichnet
  x.globalAlpha = .55; x.drawImage(glowSpr('gr'), 0, 0, 96, 96);
  x.globalAlpha = .3; x.drawImage(glowSpr('gr'), 14, 14, 68, 68);
  x.globalAlpha = .38; x.drawImage(glowSpr('rd'), 20, 20, 56, 56);
  x.globalAlpha = .45; x.drawImage(glowSpr('dr'), 34, 34, 28, 28);
  return (cloudC = c);
}
function drawRarityFx(cy) { if (R3) { rarity3(cy); return; } // Lichtpass: Giftwolken, Hass-Strahlen, Rache-Schnitte, Stiche
  var i, t = realT;
  var cmax = QG >= .9 ? 99 : round(4 + 16 * QG), cn = 0; // Runde 10: Giftwolken waren der größte Füllraten-Fresser (5 große additive Glows je Wolke, bis 26 Wolken)
  for (i = 0; i < clouds.length && cn < cmax; i++) {
    var cl = clouds[i], cf = min(1, cl.t * 3) * min(1, (cl.d - cl.t) * 2);
    if (cl.x + cl.r * 1.5 < camX || cl.x - cl.r * 1.5 > camX + VW || cl.y + cl.r * 1.5 < cy || cl.y - cl.r * 1.5 > cy + VH) continue;
    cn++;
    if (QG >= .9) {
      for (var j = 0; j < 3; j++) { var co = cl.ph + j * 2.1 + t * .7; glowW('gr', cl.x + cos(co) * cl.r * .35, cl.y + sin(co) * cl.r * .3, cl.r * 1.1, .28 * cf); }
      glowW('rd', cl.x, cl.y, cl.r * .8, .34 * cf); glowW('dr', cl.x, cl.y, cl.r * .4, .4 * cf);
    } else { // vorgerenderte Wolke (ein Bild) + ein wandernder Schimmer
      var cs = cloudSpr(), cr = cl.r * .92;
      ctx.globalAlpha = cf; ctx.drawImage(cs, cl.x - cr, cl.y - cr, cr * 2, cr * 2);
      if (QG >= .8) { var co2 = cl.ph + t * .7; glowW('gr', cl.x + cos(co2) * cl.r * .35, cl.y + sin(co2) * cl.r * .3, cl.r * .8, .22 * cf); }
    }
  }
  for (i = 0; i < hass.length; i++) {
    var h = hass[i], hf = min(1, h.t * 5) * min(1, (h.d - h.t) * 4), pul = .75 + .25 * sin(t * 40 + i), w = h.r * .75 * pul;
    ctx.globalAlpha = .38 * hf; ctx.fillStyle = cstr('rd', 1); ctx.fillRect(h.x - w, cy - 10, w * 2, h.y - cy + 10);
    ctx.globalAlpha = .45 * hf; ctx.fillStyle = cstr('rd', 1); ctx.fillRect(h.x - w * .45, cy - 10, w * .9, h.y - cy + 10);
    ctx.globalAlpha = .8 * hf; ctx.fillStyle = '#ffd0d8'; ctx.fillRect(h.x - 1, cy - 10, 2, h.y - cy + 10);
    glowAt('rd', h.x, h.y, h.r * 2.6, .9 * hf); glowAt('or', h.x, h.y, h.r * .8, .45 * hf);
  }
  for (i = 0; i < rcuts.length; i++) {
    var c = rcuts[i], g = min(1, c.t / .05), f = 1 - c.t / c.d, mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2;
    var x1 = lerp(mx, c.ax, g), y1 = lerp(my, c.ay, g), x2 = lerp(mx, c.bx, g), y2 = lerp(my, c.by, g);
    ctx.globalAlpha = .55 * f; ctx.strokeStyle = cstr('rd', 1); ctx.lineWidth = c.w * 1.6 * f + 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = f; ctx.strokeStyle = '#ffe0e6'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  for (i = 0; i < thrusts.length; i++) {
    var th = thrusts[i], tf = 1 - th.t / th.d, ext = min(1, th.t / (th.d * .35));
    var ex = lerp(th.x1, th.x2, ext), ey = lerp(th.y1, th.y2, ext);
    ctx.globalAlpha = .5 * tf; ctx.strokeStyle = cstr(th.c, 1); ctx.lineWidth = th.w * 1.4;
    ctx.beginPath(); ctx.moveTo(th.x1, th.y1); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalAlpha = tf; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(th.x1, th.y1); ctx.lineTo(ex, ey); ctx.stroke();
    glowAt(th.c, ex, ey, th.w * 2.2, .8 * tf);
  }
  ctx.globalAlpha = 1;
}
function drawBolts() {
  if (R3) { drawBolts3(); return; }
  for (var i = 0; i < bolts.length; i++) {
    var b = bolts[i], pts = b.p, f = b.l / b.m; if (pts.length < 4) continue;
    ctx.globalAlpha = f * .6; ctx.strokeStyle = cstr(b.c || 'vi', 1); ctx.lineWidth = b.w || 4;
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (var j = 2; j < pts.length; j += 2) ctx.lineTo(pts[j], pts[j + 1]); ctx.stroke();
    ctx.globalAlpha = f; ctx.strokeStyle = '#f4e8ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (j = 2; j < pts.length; j += 2) ctx.lineTo(pts[j] + rr(-1, 1), pts[j + 1] + rr(-1, 1)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawStrikes(cy) {
  if (R3) { drawStrikes3(cy); return; }
  for (var i = 0; i < strikes.length; i++) {
    var s = strikes[i], sc = s.c || 'te', lz = s.src === 'laser' || s.src === 'lanze'; if (!s.fired) { if (s.t > 0) glowAt(sc, s.x, s.y, s.r * (lz ? .7 : 1.2), (lz ? .12 : .25) * (s.t / s.tele)); continue; }
    if (lz) { // Runde 15: Orbital-Laser – schmaler Strahl, kurzes Nachglühen (0,2 s), kleiner Bodenglow
      var fl = 1 - (s.t - s.tele) / .2; if (fl <= 0) continue; var wl0 = (s.src === 'lanze' ? 3.2 : 2.4) * fl + .6;
      ctx.globalAlpha = .4 * fl; ctx.fillStyle = cstr(sc, 1); ctx.fillRect(s.x - wl0, cy - 10, wl0 * 2, s.y - cy + 10);
      ctx.globalAlpha = .85 * fl; ctx.fillStyle = '#fff'; ctx.fillRect(s.x - .6, cy - 10, 1.2, s.y - cy + 10);
      glowAt(sc, s.x, s.y, s.r * .8, .45 * fl); continue;
    }
    var f = 1 - (s.t - s.tele) / .32; if (f <= 0) continue;
    var w = s.r * 1.1 * f * (s.thin ? .4 : 1);
    ctx.globalAlpha = .55 * f; ctx.fillStyle = cstr(sc, 1); ctx.fillRect(s.x - w, cy - 10, w * 2, s.y - cy + 10);
    ctx.globalAlpha = .9 * f; ctx.fillStyle = '#fff'; ctx.fillRect(s.x - w * .35, cy - 10, w * .7, s.y - cy + 10);
    glowAt(sc, s.x, s.y, s.r * (s.thin ? 1.5 : 2.2), (s.thin ? .7 : 1) * f);
  }
  ctx.globalAlpha = 1;
}
/* Runde 10: Partikel gebündelt zeichnen – additiv ist reihenfolgeunabhängig, daher je Farbe/Alpha-Stufe/Art EIN Pfad
   (vorher bis zu 900 einzelne fill/stroke-Aufrufe pro Frame); außerhalb des Bilds wird nichts gezeichnet */
var PB_AL = [.12, .3, .48, .66, .84, 1], PCI = {}, PCK = [], PB = [], PBU = [];
function pbKey(c, al, kind) { var ci = PCI[c]; if (ci === undefined) { ci = PCI[c] = PCK.length; PCK.push(c); } return (ci * 6 + al) * 4 + kind; }
function drawParticlesLight() {
  var x0 = camX - 12, y0 = camY - 12, x1 = camX + VW + 12, y1 = camY + VH + 12, i, j, p, f, a, al, key, b, kind, r;
  PBU.length = 0;
  for (i = 0; i < PCAP; i++) {
    p = parts[i]; if (p.l <= 0) continue;
    f = p.l / p.m;
    if (p.t === 3) { if (QG < .75 && p.s > 110) continue; glowW(p.c, p.x, p.y, p.s * (1.2 - f * .4), f); continue; } // Sparmodus: bildschirmgroße Glows weglassen (Ringe/Blitz bleiben)
    if (p.t === 2) { r = p.vx * (1 - f * f * .9); if (p.x + r < x0 || p.x - r > x1 || p.y + r < y0 || p.y - r > y1) continue; if (R3) { ctx.globalAlpha = .8 * f; r *= 1.07; ctx.drawImage(txShock(p.c), p.x - r, p.y - r, r * 2, r * 2); continue; } a = f; kind = 3; }
    else { if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue; a = min(1, f * 1.5); kind = p.t === 0 ? 0 : p.s > 1.5 ? 2 : 1; }
    al = a > .93 ? 5 : a > .75 ? 4 : a > .57 ? 3 : a > .39 ? 2 : a > .21 ? 1 : 0;
    key = pbKey(p.c, al, kind); b = PB[key];
    if (!b) b = PB[key] = [];
    if (!b.length) PBU.push(key);
    b.push(p);
  }
  for (i = 0; i < PBU.length; i++) {
    key = PBU[i]; b = PB[key]; kind = key & 3; al = (key >> 2) % 6;
    var col = cstr(PCK[(key >> 2) / 6 | 0], 1);
    ctx.globalAlpha = PB_AL[al]; ctx.beginPath();
    if (kind === 0 && R3) { ctx.lineCap = 'round'; for (j = 0; j < b.length; j++) { p = b[j]; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .022, p.y - p.vy * .022 + .1); } ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.stroke(); ctx.lineCap = 'butt'; }
    else if (kind === 0) { for (j = 0; j < b.length; j++) { p = b[j]; ctx.rect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } ctx.fillStyle = col; ctx.fill(); }
    else if (kind === 3) {
      for (j = 0; j < b.length; j++) { p = b[j]; f = p.l / p.m; r = max(.5, p.vx * (1 - f * f * .9)); ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, TAU); }
      ctx.strokeStyle = col; ctx.lineWidth = 1 + PB_AL[al] * 2; ctx.stroke();
    } else {
      for (j = 0; j < b.length; j++) { p = b[j]; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); }
      ctx.strokeStyle = col; ctx.lineWidth = kind === 2 ? 2 : 1; ctx.stroke();
    }
    b.length = 0;
  }
  ctx.globalAlpha = 1;
}
function drawCuts() {
  if (R3) { drawCuts3(); return; }
  if (!cuts.length) return;
  if (!ult) { cuts.length = 0; return; }
  var f = 1, T = ultTimes();
  if (ult.boom) f = max(0, 1 - (ult.t - T.tBoom) / .3);
  if (f <= 0) return;
  var tr = ult.tier | 0, U = ult.o.pal;
  for (var i = 0; i < cuts.length; i++) {
    var c = cuts[i], age = min(1, (realT - c.t) / .06);
    var ex = lerp(c.ax, c.bx, age), ey = lerp(c.ay, c.by, age);
    ctx.globalAlpha = .5 * f; ctx.strokeStyle = cstr(i % 2 ? U.c2 : (U.c1 === 'wh' ? U.cA : U.c1), 1); ctx.lineWidth = 6 + tr * 2;
    ctx.beginPath(); ctx.moveTo(c.ax, c.ay); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 + tr * .5;
    ctx.beginPath(); ctx.moveTo(c.ax, c.ay); ctx.lineTo(ex, ey); ctx.stroke();
    if (tr >= 1) { // Doppelschnitt: zwei versetzte Parallel-Linien
      var dx = ex - c.ax, dy = ey - c.ay, dl = sqrt(dx * dx + dy * dy) || 1, nx = -dy / dl * 4, ny = dx / dl * 4;
      ctx.globalAlpha = .85 * f; ctx.lineWidth = 1.2;
      ctx.strokeStyle = cstr(tr === 2 ? U.cA : U.c2, 1); ctx.beginPath(); ctx.moveTo(c.ax + nx, c.ay + ny); ctx.lineTo(ex + nx, ey + ny); ctx.stroke();
      ctx.strokeStyle = cstr(tr === 2 ? 'wh' : U.c1, 1); ctx.beginPath(); ctx.moveTo(c.ax - nx, c.ay - ny); ctx.lineTo(ex - nx, ey - ny); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
/* ---- Schadenszahlen · Runde 10: −20 % kleiner, aus vorgerenderten Glyphen-Atlanten (drawImage statt 2–3× strokeText je Zahl,
   das war auf Safari/iOS mit den roten Waffen der größte Bremsklotz), Stil je Waffe wie bisher ---- */
var NUMK = .8;
var NOUT = [null, ['#1a0004', 3.2, '#5a0010', 1.4], ['#04140a', 3.4, '#d0142e', 1.8], ['#2a0008', 3.6, '#ffffff', 1.8]];
function numStyle(st) { // → [Schriftgröße (Welt-px), [[Umrissfarbe, Breite]...], Füllung ('g1'/'g2' = Rache-Verlauf), Atlas-Überskalierung]
  var k = NUMK, c = st.charAt(0), n = +st.charAt(1), O = NOUT[n];
  if (st === 'n') return [5 * k, [['#0a0418', 2 * k]], '#ffffff', 1];
  if (st === 'hl') return [6.3 * k, [['#140820', 2 * k]], '#4dff88', 1];
  if (st === 'hs') return [4.5 * k, [['#140820', 2 * k]], '#4dff88', 1];
  if (st === 'c') return [6.8 * k, [['#1a0410', 4 * k], ['#c8300a', 1.7 * k]], '#ffe04a', 1.15];
  if (st === 'B') return [11.5 * k, [['#06001a', 5.5 * k], ['#00eaff', 2.8 * k]], '#ffffff', 1.25]; // Ulti-Bonus gegen Bosse
  if (st === 'Bl') return [4.6 * k, [['#06001a', 2.6 * k]], '#00eaff', 1];
  if (c === 'r') return [5.4 * k, [[O[0], O[1] * k], [O[2], O[3] * k]], n === 1 ? 'g1' : n === 2 ? '#9dff3a' : '#ff1f4b', 1];
  return [7.2 * k, [[O[0], (O[1] + 1.2) * k], [O[2], (O[3] + .6) * k]], n === 1 ? 'g2' : n === 2 ? '#9dff3a' : '#ff1f4b', 1.15];
}
var NATL = {}, NCHARS = '0123456789!+-.', natlOk = null;
function fontsReady() {
  if (natlOk) return true;
  try { if (!D.fonts || !D.fonts.check || D.fonts.check('italic 700 8px ' + F3)) { natlOk = true; return true; } } catch (e) { natlOk = true; return true; }
  return false;
}
try { if (D.fonts && D.fonts.addEventListener) D.fonts.addEventListener('loadingdone', function () { NATL = {}; natlOk = null; }); } catch (e) {}
function numAtlas(st) {
  var A = NATL[st];
  if (A && A.S === S) return A;
  if (A === false || !fontsReady()) return null;
  try {
    var Y = numStyle(st), R = S * Y[3], fs = Y[0] * R, outs = Y[1], mw = 0, i, j;
    for (i = 0; i < outs.length; i++) mw = max(mw, outs[i][1]);
    var pad = Math.ceil(mw * R / 2) + 2, font = fn3(fs);
    var mx = mk(4, 4).getContext('2d'); mx.font = font;
    var g = {}, cw = 0;
    for (i = 0; i < NCHARS.length; i++) { var w = Math.ceil(mx.measureText(NCHARS[i]).width); g[NCHARS.charCodeAt(i)] = { x: 0, a: w }; cw = max(cw, w); }
    cw += pad * 2; var ch = Math.ceil(fs * 1.5) + pad * 2, rows = outs.length + 1;
    var c = mk(cw * NCHARS.length, ch * rows), x = c.getContext('2d');
    x.font = font; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (j = 0; j < rows; j++) {
      var cy = j * ch + ch / 2, fill = j === rows - 1;
      if (fill) {
        if (Y[2] === 'g1' || Y[2] === 'g2') { var h = (Y[2] === 'g1' ? 3.2 : 4.2) * NUMK * R, gr = x.createLinearGradient(0, cy - h, 0, cy + h); gr.addColorStop(0, '#ffe36a'); gr.addColorStop(.45, '#ff9a2a'); gr.addColorStop(1, '#c0001e'); x.fillStyle = gr; }
        else x.fillStyle = Y[2];
      } else { x.strokeStyle = outs[j][0]; x.lineWidth = outs[j][1] * R; }
      for (i = 0; i < NCHARS.length; i++) {
        var gx = i * cw + pad;
        if (fill) x.fillText(NCHARS[i], gx, cy); else x.strokeText(NCHARS[i], gx, cy);
        g[NCHARS.charCodeAt(i)].x = i * cw;
      }
    }
    A = NATL[st] = { c: c, g: g, cw: cw, ch: ch, rows: rows, pad: pad, R: R, S: S };
    return A;
  } catch (e) { NATL[st] = false; return null; }
}
function drawNumAtlas(A, s, x, y, sc) { // Zahl mittig bei (x, y) in Weltkoordinaten; erst alle Umrisse, dann die Füllung (wie strokeText → fillText)
  var k = sc / A.R, wd = 0, i, g, L = s.length;
  for (i = 0; i < L; i++) { g = A.g[s.charCodeAt(i)]; if (!g) return false; wd += g.a; }
  var x0 = x - wd * k / 2 - A.pad * k, y0 = y - A.ch * k / 2, cw = A.cw, ch = A.ch, dw = cw * k, dh = ch * k, c = A.c;
  if (abs(k * S - 1) < .001) { x0 = round(x0 * S) / S; y0 = round(y0 * S) / S; } // 1:1 auf Gerätepixel
  for (var r = 0; r < A.rows; r++) {
    var gx = x0, sy = r * ch;
    for (i = 0; i < L; i++) { g = A.g[s.charCodeAt(i)]; ctx.drawImage(c, g.x, sy, cw, ch, gx, y0, dw, dh); gx += g.a * k; }
  }
  return true;
}
function drawNumText(n, Y, x, y, sc) { // Rückfall (Schrift noch nicht geladen / Zeichen nicht im Atlas)
  ctx.font = fn3(Y[0] * sc);
  var o = Y[1]; ctx.strokeStyle = o[0][0]; ctx.lineWidth = o[0][1] * sc; ctx.strokeText(n.s, x, y);
  ctx.fillStyle = Y[2].charAt(0) === 'g' ? '#ff9a2a' : Y[2]; ctx.fillText(n.s, x, y);
}
/* Zahlen-Blatt: jede lebende Zahl hat einen festen Platz in EINEM Canvas; neu zusammengesetzt nur beim Entstehen/Zusammenfassen,
   danach pro Frame genau ein drawImage je Zahl */
var NSH = null, NSH_X = null, NSH_SW = 0, NSH_SH = 0, NSH_S = 0, NSH_COLS = 8;
function numSheet() {
  if (NSH && NSH_S === S) return NSH;
  var A = numAtlas('C1') || numAtlas('c'); if (!A) return null;
  var adv = 0; for (var k in A.g) adv = max(adv, A.g[k].a);
  NSH_SW = Math.ceil(adv * 8 + A.pad * 2 + 2); NSH_SH = A.ch; NSH_S = S;
  NSH = mk(NSH_SW * NSH_COLS, NSH_SH * Math.ceil(NCAP / NSH_COLS)); NSH_X = NSH.getContext('2d'); NSH_X.imageSmoothingEnabled = false;
  for (var i = 0; i < NCAP; i++) nums[i].cs = null;
  return NSH;
}
function numCompose(n, i, A) { // → true, wenn die Zahl im Blatt liegt
  var s = n.s, L = s.length, wd = 0, j, g, r;
  for (j = 0; j < L; j++) { g = A.g[s.charCodeAt(j)]; if (!g) return false; wd += g.a; }
  var w = wd + A.pad * 2; if (w > NSH_SW || A.ch > NSH_SH) return false;
  var sx = (i % NSH_COLS) * NSH_SW, sy = floor(i / NSH_COLS) * NSH_SH, x = NSH_X;
  x.clearRect(sx, sy, NSH_SW, NSH_SH);
  for (r = 0; r < A.rows; r++) { var gx = sx; for (j = 0; j < L; j++) { g = A.g[s.charCodeAt(j)]; x.drawImage(A.c, g.x, r * A.ch, A.cw, A.ch, gx, sy, A.cw, A.ch); gx += g.a; } }
  n.cs = s; n.cst = n.st; n.cw = w; n.ch = A.ch; n.cR = A.R; n.cx = sx; n.cy = sy;
  return true;
}
function drawNumbers(cx, cy) {
  var i, n, a, pass, x0 = cx - 40, x1 = cx + VW + 40, y0 = cy - 24, y1 = cy + VH + 24, A, sc, age, crit, sh = numSheet();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.imageSmoothingEnabled = false;
  if (sh) for (i = 0; i < NCAP; i++) { // erst alle neuen Zahlen ins Blatt schreiben, dann zeichnen (sonst Kopie des Blatts je Zahl)
    n = nums[i]; if (n.l <= 0 || (n.cs === n.s && n.cst === n.st) || n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
    A = numAtlas(n.st || 'n'); if (A && !numCompose(n, i, A)) n.cs = null;
  }
  for (pass = 0; pass < 2; pass++) { // erst normale Zahlen, Krits obenauf
    for (i = 0; i < NCAP; i++) {
      n = nums[i]; if (n.l <= 0) continue;
      crit = n.c === true; if (crit !== (pass === 1)) continue;
      if (n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
      if (crit) { age = n.m - n.l; sc = age < .07 ? lerp(.6, 1.8, age / .07) : age < .2 ? lerp(1.8, 1.15, (age - .07) / .13) : 1.15; a = min(1, n.l / .2); }
      else { sc = 1; a = min(1, n.l / .18); }
      ctx.globalAlpha = a;
      var st = n.st || 'n', str = n.s || String(n.v), nx = round(n.x), ny = round(n.y);
      A = numAtlas(st);
      if (A && sh && n.cs === str && n.cst === st) {
        var k = sc / n.cR, dw = n.cw * k, dh = n.ch * k, dx = nx - dw / 2, dy = ny - dh / 2;
        if (abs(k * S - 1) < .001) { dx = round(dx * S) / S; dy = round(dy * S) / S; }
        ctx.drawImage(sh, n.cx, n.cy, n.cw, n.ch, dx, dy, dw, dh);
      } else if (!A || !drawNumAtlas(A, str, nx, ny, sc)) drawNumText(n, numStyle(st), nx, ny, sc);
    }
  }
  ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'miter';
}

function drawAtmo(dt) {
  // Nebel (Parallax)
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = .55; ctx.globalCompositeOperation = 'lighter';
  var fs = 2, fw = 256 * fs, ox = -((camX * .5 + realT * 6) % fw + fw) % fw, oy = -((camY * .5) % fw + fw) % fw;
  if (QG >= .84 && !lowQ) for (var y = oy; y < VH; y += fw) for (var x = ox; x < VW; x += fw) ctx.drawImage(fogSpr, x, y, fw, fw); // Runde 10: Nebel nur bei hoher Qualität (bildschirmfüllend, teuer)
  ctx.globalCompositeOperation = 'source-over';
  // Regen (drinnen stattdessen schwebender Staub im Licht)
  var ins = R3 && mode === 'play' && G && G.map !== 'airport'; if (ins) { ctx.globalCompositeOperation = 'lighter'; for (var di = 0; di < 22; di++) { var dz = r3Hash(di, 4, 9), dx0 = ((r3Hash(di, 1, 9) * (VW + 40) - camX * (.5 + dz * .5) + sin(realT * .4 + di) * 14) % (VW + 40) + VW + 40) % (VW + 40) - 20, dy0 = ((r3Hash(di, 2, 9) * (VH + 40) - camY * (.5 + dz * .5) - realT * (3 + dz * 5)) % (VH + 40) + VH + 40) % (VH + 40) - 20; ctx.globalAlpha = .14 + .3 * abs(sin(realT * .7 + di * 1.7)); ctx.drawImage(glowSpr(di % 4 ? 'wh' : 'ye'), dx0 - 2 - dz * 2, dy0 - 2 - dz * 2, 4 + dz * 4, 4 + dz * 4); } ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = ins ? 0 : .28; ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = .6;
  ctx.beginPath();
  var frozen = mode === 'play' && (paused || levelOpen || evoOpen || hitstop > 0 || ult || fin);
  var rdt = frozen ? dt * .08 : dt;
  for (var i = 0; i < rain.length; i++) {
    var r = rain[i]; r.y += r.v * rdt; r.x -= r.v * .18 * rdt;
    if (r.y > VH + 10) { r.y = -10; r.x = rnd() * (VW + 60); }
    if (r.x < -10) r.x += VW + 20;
    ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.l * .18, r.y - r.l);
  }
  if (!ins) ctx.stroke();
  // Vignette (Runde 10: Mobil einmal in Bildschirmauflösung vorgerendert → 1:1 statt hochskaliert)
  ctx.globalAlpha = 1;
  if (MOB) {
    if (!vignDev || vignDev.width !== CW || vignDev.height !== CH) { vignDev = mk(CW, CH); var vx = vignDev.getContext('2d'); vx.imageSmoothingEnabled = true; vx.drawImage(vign, 0, 0, CW, CH); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(vignDev, 0, 0); ctx.setTransform(S, 0, 0, S, 0, 0);
  } else ctx.drawImage(vign, 0, 0, VW, VH);
  ctx.imageSmoothingEnabled = false;
}

/* ---- Cut-in-Banner ---- */
function drawCutIn(p, img, title, sub, cA, cB, tFill, tStroke, edge, mir) { // mir: gespiegelt (von rechts, Bild rechts, Gegen-Neigung) – Kyras zweites Cut-in
  if (p <= 0 || p >= 1) return;
  var im3 = R3 && img ? r3Por(skMdl(G.char, curSkin()), 520, 520, 'cut') : null; if (im3) img = im3;
  var inT = easeOut(clamp(p / .2, 0, 1)), outT = clamp((p - .8) / .2, 0, 1), sg = mir ? -1 : 1;
  var off = ((1 - inT) * -VW * 1.3 + outT * outT * VW * 1.3) * sg;
  var bh = min(110, VH * .3);
  ctx.save();
  ctx.translate(VW / 2 + off, VH / 2); ctx.rotate(-.2 * sg);
  var gr = ctx.createLinearGradient(-VW, 0, VW, 0);
  gr.addColorStop(0, cstr(cA, .95)); gr.addColorStop(.5, 'rgba(12,4,30,.95)'); gr.addColorStop(1, cstr(cB, .95));
  ctx.fillStyle = gr; ctx.fillRect(-VW, -bh / 2, VW * 2, bh);
  ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < 26; i++) { ctx.globalAlpha = .1 + .22 * r3Hash(i, 3, 1); var sl0 = VW * (.3 + .5 * r3Hash(i, 5, 1)), sx0 = VW - (r3Hash(i, 7, 1) * VW * 2.6 + realT * (900 + 700 * r3Hash(i, 9, 1))) % (VW * 2.6); ctx.drawImage(txCut(i % 3 ? 'wh' : cA), sx0, -bh / 2 + bh * r3Hash(i, 11, 1), sl0, 2.4); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; // Tempolinien
  ctx.fillStyle = edge || '#ffe600'; ctx.fillRect(-VW, -bh / 2 - 3, VW * 2, 3); ctx.fillRect(-VW, bh / 2, VW * 2, 3);
  ctx.fillStyle = '#fff'; ctx.fillRect(-VW, -bh / 2 - 6, VW * 2, 1); ctx.fillRect(-VW, bh / 2 + 4, VW * 2, 1);
  // Portrait
  if (img) {
    ctx.save(); ctx.beginPath(); ctx.rect(-VW, -bh / 2, VW * 2, bh); ctx.clip();
    var wide = img.width > img.height, sc = im3 ? bh * 1.5 / img.height : max(1, floor(bh * (wide ? 1.15 : 1.6) / img.height)), iw = img.width * sc, ih = img.height * sc;
    ctx.imageSmoothingEnabled = !!im3; if (im3) ctx.beginPath();
    if (mir) { ctx.save(); ctx.translate(round(VW * .3 + (1 - inT) * -60), 0); ctx.scale(-1, 1); ctx.drawImage(img, round(-iw / 2), round(wide ? -ih / 2 : -ih * .38), iw, ih); ctx.restore(); }
    else ctx.drawImage(img, round(-VW * .34 - iw / 2 + (1 - inT) * 60), round(im3 ? -ih * .5 : wide ? -ih / 2 : -ih * .38), iw, ih);
    ctx.restore();
  }
  // Text
  var fsz = min(26, floor(VW / (title.length + 6)));
  ctx.font = fh(fsz); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  var tx = (VW * .1 + (1 - inT) * -80) * sg;
  ctx.lineWidth = 6; ctx.strokeStyle = '#1a0020'; ctx.strokeText(title, tx, -4);
  ctx.lineWidth = 3; ctx.strokeStyle = tStroke || '#ff2bd6'; ctx.strokeText(title, tx, -4);
  ctx.fillStyle = tFill || '#ffe600'; ctx.fillText(title, tx, -4);
  ctx.font = fp(8); ctx.fillStyle = '#e8ffff'; ctx.fillText(sub, tx, fsz * .5 + 12);
  ctx.restore(); ctx.textBaseline = 'alphabetic';
}
/* ---- Ulti-Stufen-Effekte (Bildschirmraum): Pinsel-Emblem, bildschirmweites Kreuz ---- */
// abstrakte Pinselstriche (kein echter Text): [x0,y0, x1,y1, x2,y2, Breite Anfang, Breite Ende] in Einheiten von -1..1
var GLYPH = [
  [-.62, -.52, -.05, -.6, .6, -.5, .11, .05],
  [-.05, -.82, .02, -.1, -.08, .78, .13, .03],
  [-.5, .02, -.25, .3, -.68, .62, .1, .02],
  [.12, -.05, .4, .25, .7, .68, .12, .03],
  [-.4, -.25, -.2, -.2, -.05, -.24, .07, .04],
  [.5, -.82, .58, -.74, .62, -.66, .09, .06]
];
function brush(cx, cy, R, st, col) {
  var n = 14, i, t, L = [], Rr = [];
  for (i = 0; i <= n; i++) {
    t = i / n;
    var x = (1 - t) * (1 - t) * st[0] + 2 * (1 - t) * t * st[2] + t * t * st[4], y = (1 - t) * (1 - t) * st[1] + 2 * (1 - t) * t * st[3] + t * t * st[5];
    var dx = 2 * (1 - t) * (st[2] - st[0]) + 2 * t * (st[4] - st[2]), dy = 2 * (1 - t) * (st[3] - st[1]) + 2 * t * (st[5] - st[3]), dl = sqrt(dx * dx + dy * dy) || 1;
    var w = lerp(st[6], st[7], t) * (t < .12 ? .6 + t * 3.3 : 1) * R;
    L.push(cx + x * R - dy / dl * w, cy + y * R + dx / dl * w); Rr.push(cx + x * R + dy / dl * w, cy + y * R - dx / dl * w);
  }
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(L[0], L[1]);
  for (i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]);
  for (i = Rr.length - 2; i >= 0; i -= 2) ctx.lineTo(Rr[i], Rr[i + 1]);
  ctx.closePath(); ctx.fill();
}
function drawUltFx() {
  if (!ult || !ult.o) return;
  var tr = ult.tier | 0, T = ultTimes(), i, UP = ult.o.pal, hx = UP.hx;
  if (tr === 2) {
    // Pinsel-Emblem: erscheint kurz vor dem Einschlag, wächst, verblasst
    var gk = ult.o.k || 1, g0 = T.tBoom - .3 * gk, ga = (ult.t - g0) / gk; // Runde 14: Timings folgen der verkürzten Ulti
    if (ga > 0 && ga < 1.2) {
      var k = ga < .18 ? easeOut(ga / .18) : 1, fade = ga > .75 ? max(0, 1 - (ga - .75) / .45) : 1, R = min(VW, VH) * .36 * (1.5 - .5 * k);
      var cx = VW / 2, cy = VH / 2 - 6;
      ctx.save(); ctx.globalAlpha = .85 * fade * k;
      ctx.strokeStyle = hx; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, -2.2, 3.6); ctx.stroke(); // Ensō
      for (i = 0; i < GLYPH.length; i++) { // roter Rand, dann schwarze Tusche
        var st = GLYPH[i], sh = st.slice(); sh[6] *= 1.35; sh[7] *= 1.6;
        if (i / GLYPH.length <= k * 1.2) brush(cx, cy, R, sh, hx);
      }
      for (i = 0; i < GLYPH.length; i++) if (i / GLYPH.length <= k * 1.2) brush(cx + 1, cy + 1, R, GLYPH[i], '#06000a');
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; glowAt(UP.cA, cx, cy, R * 1.5, .35 * fade); ctx.imageSmoothingEnabled = false;
      ctx.restore();
    }
    // bildschirmweite Kreuz-Schnitte nach dem Einschlag
    if (ult.boom && ult.cross) {
      var age0 = ult.t - ult.tb;
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < ult.cross.length; i++) {
        var X = ult.cross[i], age = (age0 - X.d) / (ult.o.k || 1); if (age < 0) continue;
        var gr = min(1, age / .07), fd = max(0, 1 - age / .7); if (fd <= 0) continue;
        var cxp = P.x - camX, cyp = P.y - camY + X.o, len = max(VW, VH) * 1.1 * gr, dx = cos(X.a) * len, dy = sin(X.a) * len;
        ctx.globalAlpha = .5 * fd; ctx.strokeStyle = i % 2 ? hx : '#ffffff'; ctx.lineWidth = 10 * fd + 2;
        ctx.beginPath(); ctx.moveTo(cxp - dx, cyp - dy); ctx.lineTo(cxp + dx, cyp + dy); ctx.stroke();
        ctx.globalAlpha = fd; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cxp - dx, cyp - dy); ctx.lineTo(cxp + dx, cyp + dy); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  } else if (tr === 1 && !ult.boom && ult.t > ult.o.tin) { // Zwillingsklinge: rot/cyan Randleuchten während der Schnitte
    var pp = .25 + .15 * sin(realT * 30);
    ctx.globalAlpha = pp; ctx.fillStyle = hx; ctx.fillRect(0, 0, 3, VH); ctx.fillRect(0, 0, VW, 2);
    ctx.fillStyle = '#00f0ff'; ctx.fillRect(VW - 3, 0, 3, VH); ctx.fillRect(0, VH - 2, VW, 2); ctx.globalAlpha = 1;
  }
}
function drawCinematics() {
  var img;
  if (G.banner && !ult && !fin) {
    var B = G.banner; img = charImg('por');
    if (B.tier === 3) drawCutIn(B.t / 1.7, img, B.name.toUpperCase(), B.rache ? TX('TRANSZENDIERT · ERSETZT ALLE WAFFEN') : TX('ULTRA TURBO TRANSZENDIERT'), 'rd', 'rd', '#ffffff', '#ff2650', floor(realT * 10) % 2 ? '#ff2650' : '#120008');
    else drawCutIn(B.t / 1.7, img, B.name.toUpperCase(), TX('LEGENDÄR · EVOLUTION'), 'ye', 'or', '#ffe680', '#7a3a00', '#ffc21a');
  }
  if (G.ultBanner && !ult && !fin && !G.banner) { // Ulti-Entwicklung (Level 30 / 50)
    var UB = G.ultBanner, UT = ultTiers()[UB.tier];
    img = charImg('back');
    drawCutIn(UB.t / 1.9, img, UT.n, TX('ULTI ENTWICKELT · ') + UT.sub, UT.cA, UT.cB, UB.tier === 2 ? '#ffffff' : '#ffe600', UT.hx, UB.tier === 2 ? (floor(realT * 10) % 2 ? UT.hx : '#ffffff') : '#00f0ff');
  }
  if (ult && ult.urek) { drawUrekUltCin(); }
  else if (ult && ult.kyra) { drawKyraUltCin(); }
  else if (ult) {
    var UO = ULT_TIERS[ult.tier | 0], UQ = ult.o.pal;
    img = charImg('back');
    drawCutIn(ult.t / (ult.o.tin + .05), img, UO.n, ult.o.rc ? TX('ROJHAT\'S RACHE · ') + UO.sub : UO.sub, UQ.cA, UQ.cB, ult.tier === 2 ? '#ffffff' : null, ult.tier || ult.o.rc ? UQ.hx : null, ult.tier === 2 || ult.o.rc ? UQ.hx : null);
    drawUltFx();
  }
  if (fin) {
    img = charImg('por');
    drawCutIn((fin.t - .05) / 1.0, img, G.char !== 'apu' ? TX('FINALER SCHLAG') : TX('FINALER SCHNITT'), (G.rush ? fmtR(G.rush.time) : fmtT(G.len)) + ' · ' + mapDef().finSub, 'ye', 'mg');
    // bildschirmweite Schnitte
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < fin.lines.length; i++) {
      var L = fin.lines[i]; if (!L.s) continue;
      var age = fin.t - L.t, grow = min(1, age / .08), fade = fin.killed ? max(0, 1 - (fin.t - 1.85) / .6) : 1;
      if (fade <= 0) continue;
      var cxp = VW / 2 + L.o * VW * .5, cyp = VH / 2 + L.o * VH * .3, len = max(VW, VH) * 1.2 * grow;
      var dx = cos(L.a) * len, dy = sin(L.a) * len;
      ctx.globalAlpha = .45 * fade; ctx.strokeStyle = i % 2 ? '#ff2bd6' : '#00f0ff'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(cxp - dx, cyp - dy); ctx.lineTo(cxp + dx, cyp + dy); ctx.stroke();
      ctx.globalAlpha = fade; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cxp - dx, cyp - dy); ctx.lineTo(cxp + dx, cyp + dy); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  drawUltPop(); // Runde 14: kleines Pop-up für Teil 2 der Ultis
}

/* ---- HUD (Runde 16 neu: Lebens-/Ulti-Block unten Mitte, Fähigkeiten daneben, mehrlagige Bossleiste) ---- */
function cutBox(x, y, w, h, c) { ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c); ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath(); }
function hGrad(y, h, a, b) { var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function hPanel(x, y, w, h, col, al) { cutBox(x, y, w, h, 4); ctx.fillStyle = hGrad(y, h, 'rgba(24,18,58,.9)', 'rgba(7,4,20,.9)'); ctx.fill(); var a = ctx.globalAlpha; ctx.globalAlpha = a * al; ctx.strokeStyle = col; ctx.lineWidth = .8; ctx.stroke(); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(x + 4, y, 14, 1.2); }
function skewBar(x, y, w, h, k) { ctx.beginPath(); ctx.moveTo(x + k, y); ctx.lineTo(x + w + k, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
var hudHp = 1, hudHpG = null;
var hudAYw = 100; function hudAY() { return (hudAYw = max(VH * .3, (hudBB || 60) + (mgPanH ? mgPanH + 4 : 0) + 24)); }
function hBar(x, y, w, h, f, g, c0, c1, tick) { // schräge Leiste: Hintergrund, verzögerter weißer Rest (g), Füllung mit Glanzkante, Teilstriche
  var k = h * .5; skewBar(x - 1, y - 1, w + 2, h + 2, k); ctx.fillStyle = 'rgba(5,3,16,.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,170,255,.4)'; ctx.lineWidth = .6; ctx.stroke();
  if (g > f + .002) { skewBar(x, y, w * g, h, k); ctx.fillStyle = 'rgba(255,245,235,.85)'; ctx.fill(); }
  if (f > 0) { skewBar(x, y, w * f, h, k); ctx.fillStyle = hGrad(y, h, c0, c1); ctx.fill(); skewBar(x + k * .6, y + h * .12, w * f, h * .22, k * .22); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(); }
  if (tick) { ctx.fillStyle = 'rgba(4,2,14,.55)'; for (var i = 1; i < tick; i++) ctx.fillRect(x + w * i / tick + k * .5 - .3, y, .6, h); }
}
var BLAY = [['#ff5a72', '#b00a2c'], ['#ffa24a', '#c24a06'], ['#c06bff', '#5a1ab8'], ['#4ab4ff', '#1550c0'], ['#ff62d6', '#a80c86']];
function hudBoss(b, x, y, w, h, t) { // Lost-Ark-Prinzip: viele Lebensbalken übereinander, „×N“ zählt herunter
  var N = b.prime ? 40 : b.rb != null ? 15 : 20 + (b.bi | 0) * 5, f = clamp(b.hp / b.mhp, 0, 1), d = r3Dt || 0;
  if (b.hv == null || b.hv < f) b.hv = f; if (b.hvL !== f) { b.hvL = f; b.hvT = .28; } if ((b.hvT -= d) <= 0) b.hv = max(f, b.hv - d * max(.04, (b.hv - f) * 3.2));
  var v = f * N, n = f > 0 ? Math.ceil(v - 1e-6) : 0, lf = n ? v - (n - 1) : 0, vv = b.hv * N - (n - 1), A = BLAY[n % 5], B = n > 1 ? BLAY[(n - 1) % 5] : null, k = h * .5;
  skewBar(x - 2, y - 2, w + 4, h + 4, k); ctx.fillStyle = 'rgba(5,3,16,.94)'; ctx.fill(); ctx.strokeStyle = b.enr ? '#ff2650' : cstr(b.col, .9); ctx.lineWidth = .9; ctx.stroke();
  if (B) { skewBar(x, y, w, h, k); ctx.fillStyle = hGrad(y, h, B[0], B[1]); ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1; }
  if (vv > lf) { skewBar(x, y, w * min(1, vv), h, k); ctx.fillStyle = '#fff4e0'; ctx.fill(); }
  skewBar(x, y, w * lf, h, k); ctx.fillStyle = b.shield > 0 && floor(t * 12) % 2 ? '#ffffff' : hGrad(y, h, A[0], A[1]); ctx.fill();
  skewBar(x + k * .7, y + h * .12, w * lf, h * .2, k * .2); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
  if (b.prime) { ctx.fillStyle = '#ffe600'; ctx.fillRect(x + w / 2, y - 2, .8, h + 4); }
  txt('×' + n, x + w - 3, y + h - 1.4, h * .72, '#ffffff', 'right');
  txt(Math.ceil(f * 100) + TX(' %'), x + 5, y + h - 1.6, h * .55, 'rgba(255,255,255,.85)', 'left');
}
function hDiamond(x, y, r, col, s) { // Stufe im Karo (All on Diamond)
  ctx.globalCompositeOperation = 'lighter'; glowAt('cy', x, y, r * 1.9, .3); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fillStyle = hGrad(y - r, r * 2, '#1a2c5e', '#0a0620'); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - r + 2.6); ctx.lineTo(x + r - 2.6, y); ctx.lineTo(x, y + r - 2.6); ctx.lineTo(x - r + 2.6, y); ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = .5; ctx.stroke();
  txt(s, x, y + r * .26, r * (s.length > 2 ? .46 : .58), '#ffffff', 'center');
}
function drawHUD() {
  var t = realT, i, PT = PORT, RX = hudRX(), MX = mouse.x * hudK, MY = mouse.y * hudK;
  ctx.textBaseline = 'alphabetic'; ctx.imageSmoothingEnabled = true;
  var sh = ctx.createLinearGradient(0, 0, 0, 46); sh.addColorStop(0, 'rgba(6,2,20,.62)'); sh.addColorStop(1, 'rgba(6,2,20,0)'); ctx.fillStyle = sh; ctx.fillRect(-60, 0, VW + 120, 46);
  // Erfahrungsleiste: schmale Lichtlinie ganz oben
  var PG = puProg(), fr = PG.f; // Runde 19: Leiste zeigt den Weg bis zum nächsten Power-Up, Marken = Level dazwischen
  ctx.fillStyle = 'rgba(6,3,20,.9)'; ctx.fillRect(-60, 0, VW + 120, 4.4);
  var xg = ctx.createLinearGradient(0, 0, VW, 0); xg.addColorStop(0, PG.rdy ? '#ff9a00' : '#0a78ff'); xg.addColorStop(.6, PG.rdy ? '#ffe600' : '#00e4ff'); xg.addColorStop(1, PG.rdy ? '#fff3a0' : '#a8fbff'); ctx.fillStyle = xg; ctx.fillRect(0, .8, VW * fr, 2.8);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; for (i = 0; i < PG.n.length; i++) ctx.fillRect(VW * PG.n[i] - .4, .4, .8, 3.6);
  ctx.globalCompositeOperation = 'lighter'; glowAt('cy', VW * fr, 2.2, 12, .75); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,43,214,.8)'; ctx.fillRect(-60, 4.4, VW + 120, .6);
  // Zeit
  var tl = G.rush ? fmtR(G.rush.time) : fmtT(G.t), tcol = G.rush ? (G.rush.ph === 'fight' ? '#f4fbff' : '#ffd84a') : !G.endless && G.t >= G.len - 30 ? (floor(t * 4) % 2 ? '#ffe600' : '#ff2bd6') : '#f4fbff', tw0 = PT ? 62 : 96, th0 = PT ? 15 : 20, ty0 = PT ? 11 : 9;
  skewBar(VW / 2 - tw0 / 2 - 4, ty0, tw0, th0, 8); ctx.fillStyle = 'rgba(10,5,30,.72)'; ctx.fill(); ctx.strokeStyle = 'rgba(0,240,255,.45)'; ctx.lineWidth = .7; ctx.stroke();
  txt(tl, VW / 2, ty0 + (PT ? 12 : 15.6), PT ? 11 : 14, tcol, 'center');
  if (G.rush) txt('BJÖRN ' + (G.rush.n + 1) + '/5' + (rushBest(G.map) ? TX(' · BESTZEIT ') + fmtR(rushBest(G.map).t) : PT ? '' : ' · ' + mapDef().short.toUpperCase()), VW / 2, ty0 + th0 + 7, 4.4, '#ff9ab0', 'center');
  else txt((G.endless ? TX('ENDLOS · ') : PT ? '' : TX('ZIEL ') + fmtT(G.len) + ' · ') + mapDef().short.toUpperCase(), VW / 2, ty0 + th0 + 7, 4.4, G.endless ? '#ff6be0' : '#9fe4f2', 'center');
  if (PT) txt(G.kills + ' KILLS', VW / 2, 42, 5, '#ff8be8', 'center');
  else { txt(G.kills + '', RX, 21, 9, '#ffffff', 'right'); ctx.font = fp(9); txt('KILLS', RX - ctx.measureText(G.kills + '').width - 4, 21, 5, '#ff6be0', 'right'); }
  // Waffen + Module
  var x0 = 6, y0 = 10, tip = null, gp = 20;
  if (PT) { ctx.save(); ctx.translate(3, 11); ctx.scale(.7, .7); x0 = 0; y0 = 0; }
  for (i = 0; i < G.wepOrder.length; i++) {
    var wid = G.wepOrder[i], W0 = WEAPONS[wid], sx0 = x0 + i * gp;
    drawSlot(hicon(W0.icon), sx0, y0, G.wep[wid], W0.max, W0.rar >= 1 ? RAR[W0.rar].c : '#00f0ff', W0.rar);
    var wp = evoPartner(W0);
    if (wp) { // kleines Symbol des Evolutions-Partners unten rechts
      ctx.globalAlpha = wp.ok ? 1 : .5; ctx.drawImage(hicon(PASSIVES[wp.id].icon), sx0 + 10, y0 + 10, 8, 8); ctx.globalAlpha = 1;
      if (wp.ok) { ctx.fillStyle = '#0a0414'; ctx.beginPath(); ctx.arc(sx0 + 16.5, y0 + 9.5, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.arc(sx0 + 16.5, y0 + 9.5, 1.4, 0, TAU); ctx.fill(); }
    }
    if (mouse.has && MX >= sx0 - 1 && MX < sx0 + 18 && MY >= y0 - 1 && MY < y0 + 21)
      tip = [W0.name, W0.rar >= 2 ? RAR[W0.rar].n : (W0.rar === 1 ? TX('Selten · ') : '') + TX('Stufe ') + G.wep[wid] + '/' + W0.max, RAR[W0.rar].c,
        wp ? (W0.trans ? TX('Transzendiert mit: ') : TX('Entwickelt mit: ')) + wp.names + wp.tl + (wp.ok ? ' ✓' : '') : '', wp ? PASSIVES[wp.id].icon : null, wp && wp.ok];
  }
  for (i = 0; i < G.pasOrder.length; i++) {
    var pid = G.pasOrder[i], sx1 = x0 + i * gp;
    drawSlot(hicon(PASSIVES[pid].icon), sx1, y0 + 24, G.pas[pid], 5, '#ff2bd6', -1);
    if (mouse.has && MX >= sx1 - 1 && MX < sx1 + 18 && MY >= y0 + 23 && MY < y0 + 45)
      tip = [PASSIVES[pid].name, PASSIVES[pid].d + TX(' · Stufe ') + G.pas[pid], '#ff6be0'];
  }
  if (PT) { ctx.restore(); tip = null; }
  if (tip) {
    ctx.font = fp(6); var tw = ctx.measureText(tip[0]).width; ctx.font = fp(5); tw = max(tw, ctx.measureText(tip[1]).width) + 12; var th2 = tip[3] ? 37 : 25;
    if (tip[3]) tw = max(tw, ctx.measureText(tip[3]).width + 24);
    var tx0 = min(VW - tw - 2, MX + 12), ty1 = MY + 12; hPanel(tx0, ty1, tw, th2, tip[2], 1);
    txt(tip[0], tx0 + 6, ty1 + 11, 6, tip[2], 'left'); txt(tip[1], tx0 + 6, ty1 + 20, 5, '#dde8f6', 'left');
    if (tip[3]) { ctx.drawImage(hicon(tip[4]), tx0 + 5, ty1 + 24, 10, 10); txt(tip[3], tx0 + 18, ty1 + 32, 5, tip[5] ? '#6dff9a' : '#ffd77a', 'left'); }
  }
  // Leben
  var hpF = clamp(P.hp / ST.maxHp, 0, 1), low = hpF < .3, h0 = low ? '#ff5a78' : '#5dffa0', h1 = low ? '#b00828' : '#0a9a58', hpS = ceil(max(0, P.hp)) + ' / ' + ST.maxHp;
  if (hudHpG !== G || hudHp < hpF) { hudHpG = G; hudHp = hpF; } hudHp = max(hpF, hudHp - (r3Dt || 0) * .45);
  if (PT) { hBar(5, 46, 74, 6, hpF, hudHp, h0, h1, 0); txt(hpS, 45, 51.4, 4.4, '#ffffff', 'center'); hDiamond(VW - 14, hudPauseBot() + 14, 11, '#00f0ff', G.level + ''); }
  else if (TOUCH) { var tw3 = min(150, VW * .3), tx3a = VW / 2 - tw3 / 2, tyh = VH - 14 - hudB; hBar(tx3a, tyh, tw3, 8, hpF, hudHp, h0, h1, 10); txt(hpS, VW / 2, tyh + 6.6, 5, '#ffffff', 'center'); hDiamond(tx3a - 15, tyh + 3, 12, '#00f0ff', G.level + ''); }
  else {
    var nS = G.sk ? G.sk.length : 0, bw0 = 190, tot = 30 + bw0 + 12 + 25 + nS * 25, bx0 = round(VW / 2 - tot / 2), byy = VH - 32 - hudB, full = G.ult >= 1, utr = ultTier();
    var gs = ctx.createLinearGradient(0, byy - 16, 0, VH - hudB); gs.addColorStop(0, 'rgba(6,2,20,0)'); gs.addColorStop(1, 'rgba(6,2,20,.72)'); ctx.fillStyle = gs; ctx.fillRect(-60, byy - 16, VW + 120, VH - hudB - byy + 16);
    hDiamond(bx0 + 13, byy + 9, 15, full ? '#ffe600' : '#00f0ff', G.level + '');
    var lx = bx0 + 32; hBar(lx, byy, bw0, 10, hpF, hudHp, h0, h1, 10); txt(hpS, lx + bw0 / 2 + 2, byy + 8, 6, '#ffffff', 'center');
    if (low && floor(t * 6) % 2) { skewBar(lx - 1, byy - 1, bw0 + 2, 12, 5); ctx.strokeStyle = '#ff2650'; ctx.lineWidth = 1.2; ctx.stroke(); }
    var U0 = full ? ['#fff3a0', '#ff9a00'] : utr === 2 ? ['#ffe28a', '#c07a10'] : utr ? ['#d09aff', '#5a1ab8'] : ['#ff7ae6', '#a00c86'];
    hBar(lx - 3, byy + 14, bw0, 5, clamp(G.ult, 0, 1), 0, U0[0], U0[1], 0);
    txt(ultTiers()[utr].hud, lx - 2, byy + 27, 4.4, full ? '#ffe600' : utr === 2 ? '#ffe9a0' : utr ? '#d6a8ff' : '#e0b8ee', 'left'); txt(floor(G.ult * 100) + TX(' %'), lx + bw0 - 4, byy + 27, 4.4, '#e0b8ee', 'right');
    var kx = lx + bw0 + 14; kx += skHUD(kx, byy - 2);
    var ux = kx, uy = byy - 2, pu = .55 + .45 * sin(t * 7); // Ulti-Feld (R)
    if (full && !ult) { ctx.globalCompositeOperation = 'lighter'; glowAt('ye', ux + 11, uy + 11, 26, .6 * pu); glowAt('mg', ux + 11, uy + 11, 34, .3); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    hSlot(ux, uy, 22, hicon((WEAPONS[G.wepOrder[0]] || {}).icon || 'crit'), 0, 0, full ? '#ffe600' : '#7a3a8a', 'R', false);
    if (!full) { ctx.save(); cutBox(ux, uy, 22, 22, 4.4); ctx.clip(); ctx.fillStyle = 'rgba(4,2,14,.72)'; ctx.fillRect(ux, uy, 22, 22 * (1 - clamp(G.ult, 0, 1))); ctx.restore(); }
    if (full && !ult && !fin) { ctx.globalAlpha = pu; txt(TX('ULTI BEREIT'), VW / 2, byy - 9, 7, '#ffe600', 'center'); ctx.globalAlpha = 1; }
  }
  // Bossleiste
  var bossL = []; for (i = 0; i < en.length && bossL.length < 2; i++) if (en[i].boss && !en[i].dead) bossL.push(en[i]);
  var by0 = PT ? 74 : 54, bst = PT ? 21 : 24;
  hudGy = PT ? 66 + bossL.length * bst : 64; hudBB = bossL.length ? by0 + bossL.length * bst - 6 : 0;
  for (var bj = 0; bj < bossL.length; bj++) {
    var boss = bossL[bj], bw = PT ? VW - 24 : min(290, VW * .6), bx = VW / 2 - bw / 2 - 3, by = by0 + bj * bst, bh = PT ? 8 : 10;
    var ng = ctx.createLinearGradient(bx, 0, bx + bw, 0); ng.addColorStop(0, 'rgba(6,2,20,0)'); ng.addColorStop(.3, 'rgba(6,2,20,.7)'); ng.addColorStop(.7, 'rgba(6,2,20,.7)'); ng.addColorStop(1, 'rgba(6,2,20,0)'); ctx.fillStyle = ng; ctx.fillRect(bx, by - 13, bw, 11);
    txtFit((boss.bname || BOSS_NAMES[boss.bi]) + (boss.prime ? boss.enr ? ' · PHASE 2' : ' · PHASE 1' : ''), VW / 2, by - 4.5, 7, boss.prime ? (boss.enr ? '#ff5070' : '#7ff6ff') : boss.rb != null ? '#ffb020' : '#ff8a9e', 'center', VW - 8);
    hudBoss(boss, bx, by, bw, bh, t);
    var sx = hsx(boss.x), sy = hsy(boss.y); // Richtungspfeil, wenn außerhalb
    if (sx < 0 || sx > VW || sy < 0 || sy > VH) {
      var a = atan2(boss.y - P.y, boss.x - P.x), ax = clamp(VW / 2 + cos(a) * VW, 14, VW - 14), ay = clamp(VH / 2 + sin(a) * VH, PT ? 96 : 66, VH - 46);
      chestArrow(ax, ay, a, floor(t * 6) % 2 ? '#ff2650' : '#ffe600', 1.3);
    }
  }
  drawChestArrows();
  drawR8HUD();
  // Alarm-Texte: Lichtstreifen + große Schrift
  if (alertT > 0 && !fin && !(ult && !ult.idx)) {
    var at = alertT, ap = min(1, at / .3), sc = min(1.6, at > 1.7 ? 1 + (at - 1.7) * 1.5 : 1), ck = COL[alertCol] ? alertCol : 'mg', col = alertCol === 'rd' ? '#ff3a5c' : alertCol === 'cy' ? '#00f0ff' : alertCol === 'ye' ? '#ffe600' : alertCol === 'or' ? '#ffa020' : '#ff4fe0';
    var fz = alertTxt.length > 14 ? 12 : 17, fitK = 1; ctx.font = fh(fz); var aw = ctx.measureText(alertTxt).width;
    if (alertSub) { ctx.font = fp(7); aw = max(aw, ctx.measureText(alertSub).width); }
    if (aw > VW - 12) fitK = (VW - 12) / aw;
    ctx.save(); ctx.translate(VW / 2, hudAY()); ctx.globalAlpha = ap;
    var hb = alertSub ? 34 : 24, lg = ctx.createLinearGradient(-VW * .42, 0, VW * .42, 0); lg.addColorStop(0, 'rgba(8,2,24,0)'); lg.addColorStop(.3, 'rgba(8,2,24,.72)'); lg.addColorStop(.7, 'rgba(8,2,24,.72)'); lg.addColorStop(1, 'rgba(8,2,24,0)'); ctx.fillStyle = lg; ctx.fillRect(-VW * .42, -fz - 3, VW * .84, hb);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ap * .9; var lw = min(1, (2.4 - min(2.4, at)) * 5 + .15) * VW * .4; ctx.drawImage(txCut(ck), -lw, -fz - 5, lw * 2, 4); ctx.drawImage(txCut(ck), -lw, -fz - 5 + hb, lw * 2, 4); ctx.globalCompositeOperation = 'source-over';
    ctx.scale(sc * fitK, sc * fitK); ctx.globalAlpha = ap; if (alertCol === 'rd' && floor(t * 8) % 2) col = '#ffe600';
    ctx.font = fh(fz); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,2,20,.9)'; ctx.strokeText(alertTxt, 0, 0); ctx.fillStyle = col; ctx.fillText(alertTxt, 0, 0);
    if (alertSub) txt(alertSub, 0, 12.5, 7, '#eef6ff', 'center');
    ctx.restore(); ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.lineJoin = 'miter';
  }
  if (G.dead) { ctx.globalAlpha = min(.8, G.deadT * .6); ctx.fillStyle = '#000'; ctx.fillRect(-60, -60, VW + 120, VH + 120); ctx.globalAlpha = 1; }
}
function chestArrow(x, y, a, col, s) { // Pfeil (Spitze bei x,y) mit dunklem Rand
  ctx.save(); ctx.translate(round(x), round(y)); ctx.rotate(a); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -6); ctx.lineTo(-6, -2); ctx.lineTo(-14, -2); ctx.lineTo(-14, 2); ctx.lineTo(-6, 2); ctx.lineTo(-9, 6); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#0a0414'; ctx.stroke();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#fff6c8'; ctx.globalAlpha *= .8; ctx.stroke();
  ctx.restore(); ctx.lineJoin = 'miter';
}
function drawChestArrows() { // Playtest 4: jede Truhe immer markiert – Randpfeil außerhalb, wippender Pfeil darüber im Bild
  if (fin || G.dead) return;
  var t = realT, cxs = VW / 2, cys = VH / 2;
  for (var i = 0; i < items.length; i++) {
    var it = items[i]; if (it.k !== 'chest') continue;
    var col = floor(t * 5) % 2 ? '#ffc21a' : '#ffd84a', sx = hsx(it.x), sy = hsy(it.y), m = 10;
    ctx.globalAlpha = 1;
    if (sx > m && sx < VW - m && sy > max(36, hudBB + 10) && sy < VH - m) {
      var bob = abs(sin(t * 5 + it.ph)) * 4;
      chestArrow(sx, sy - 14 - bob, PI / 2, col, 1);
    } else {
      var dx = sx - cxs, dy = sy - cys, tx = dx ? (cxs - 14) / abs(dx) : 1e9, ty = dy ? (cys - 16) / abs(dy) : 1e9, tt = min(tx, ty);
      var ax = cxs + dx * tt, ay = clamp(cys + dy * tt, max(60, hudBB + 12) + (mgPanH ? mgPanH + 6 : 0), VH - (TOUCH ? 26 : 46)), a = atan2(dy, dx), pu = 1.4 + .15 * sin(t * 8);
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; glowAt('ye', ax - cos(a) * 8, ay - sin(a) * 8, 20, .45); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      chestArrow(ax, ay, a, col, pu);
      var dist = round(sqrt((it.x - P.x) * (it.x - P.x) + (it.y - P.y) * (it.y - P.y)) / 10);
      txt(dist + 'm', ax - cos(a) * 42, ay - sin(a) * 26 + 3, 6, '#ffd84a', 'center');
    }
  }
  ctx.globalAlpha = 1;
}
function evoPartner(W0) { // Partner-Modul für HUD-Slot/Tooltip: Transzendenz, sonst das (am weitesten ausgebaute) Evolutions-Modul
  if (W0.trans) return { id: W0.trans.pas, ok: pl(W0.trans.pas) >= TRANS_LV, tl: ' Lv ' + TRANS_LV, names: PASSIVES[W0.trans.pas].name };
  var EL = evoL(W0).filter(function (ev) { return pasOk(ev.pas); }); if (!EL.length) return null;
  var b = EL.slice().sort(function (a, c) { return pl(c.pas) - pl(a.pas); })[0];
  return { id: b.pas, ok: pl(b.pas) >= 1, tl: '', names: EL.map(function (ev) { return PASSIVES[ev.pas].name; }).join(' / ') };
}
function drawSlot(ic, x, y, lv, mx, col, rar) { // 17×17-Rahmen mit gekappten Ecken, Stufen-Striche darunter
  var pul = rar === 3 ? .55 + .45 * abs(sin(realT * 6)) : 1;
  if (rar >= 2) { ctx.globalCompositeOperation = 'lighter'; glowAt(RAR[rar].k, x + 8.5, y + 8.5, rar === 3 ? 17 : 13, (rar === 3 ? .5 : .32) * pul); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  cutBox(x, y, 17, 17, 3.2); ctx.fillStyle = hGrad(y, 17, rar >= 0 ? '#15203f' : '#2a1238', '#070512'); ctx.fill();
  ctx.drawImage(ic, x + 1.5, y + 1.5, 14, 14);
  cutBox(x, y, 17, 17, 3.2); ctx.globalAlpha = rar >= 1 ? pul : .8; ctx.strokeStyle = col; ctx.lineWidth = rar >= 1 ? 1 : .7; ctx.stroke(); ctx.globalAlpha = 1;
  if (rar >= 2) { ctx.fillStyle = col; ctx.fillRect(x + 3, y + 18.4, 11, 1.2); if (rar === 3) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 3 + (realT * 20) % 9, y + 18.4, 2, 1.2); } return; }
  var w = 14 / mx; for (var i = 0; i < mx; i++) { ctx.fillStyle = i < lv ? col : 'rgba(120,110,170,.35)'; ctx.fillRect(x + 1.5 + i * w, y + 18.4, w - .6, 1.2); }
}
function gearHTML(withDmg) {
  if (!G) return '';
  var h = '<div class="gear">';
  G.wepOrder.forEach(function (id) {
    var W0 = WEAPONS[id], r = W0.rar;
    var EL = evoL(W0).filter(function (ev) { return pasOk(ev.pas); });
    var pq = EL.length ? EL.map(function (ev) { return { kind: 'p', id: ev.pas, ok: pl(ev.pas) >= 1, known: true, sub: '' }; }) : W0.trans ? [{ kind: 'p', id: W0.trans.pas, ok: pl(W0.trans.pas) >= TRANS_LV, known: true, sub: pl(W0.trans.pas) + '/' + TRANS_LV }] : null;
    h += '<div class="g ' + RAR[r].cls + '"><span class="gn">' + esc(W0.name) + '</span><span class="gl">' +
      (r >= 2 ? esc(RAR[r].n) : (r === 1 ? TX('Selten · ') : '') + TX('Stufe ') + G.wep[id]) + '</span>' +
      (withDmg ? '<span class="gd">' + fmtN(G.dmgBy[id] || 0) + TX(' Schaden</span>') : '') + (!withDmg && pq ? partnerHTML(pq, false, W0.trans ? TX('Transzendiert mit:') : '') : '') + '</div>';
  });
  return h + '</div>';
}

/* ======================= Rundenende ======================= */
var lastEntryId = 0;
function endRun(won, sub) {
  if (ended) return;
  ended = true; paused = false; levelOpen = false; evoOpen = false; arcMode = null; arcDraw = null; redOffer = null;
  achCheck();
  var RU = G.rush, rec = RU && rushEnd(won);
  var earned = round(max(0, floor(G.kills * KILL_W / 8) + floor(tS() / 60) * 15 + G.bossKills * (RU ? 50 : 120) + G.rbKills * 60 + (won ? (RU ? 200 : 400) : 0) + G.crBonus) * arcK('cr')); // Runde 15: Arcana-Credits
  save.credits += earned; save.runs = (save.runs | 0) + 1;
  var score = RU ? G.bossKills * 1000 + (won ? max(0, 20000 - round(RU.time * 20)) : 0) : G.endless ? G.kills + floor(G.t) : G.kills * 10 + floor(G.t) * 5 + G.level * 50 + G.bossKills * 1000 + G.rbKills * 400 + (won ? 5000 : 0); // Runde 8: Endlos-Wertung = Kills + Zeit
  // Runde 8: Freischalt-Kette (Classic geschafft → nächste Map, Flughafen → Urek)
  var unl = [];
  if (won && !G.endless && !RU && !G.cheat && !(save.cleared && save.cleared[G.map])) {
    save.cleared[G.map] = Date.now();
    if (G.map === 'airport') unl.push(TX('Urek ist jetzt spielbar!'));
    if (G.map === 'karaoke') unl.push(TX('Kyra ist jetzt spielbar!'));
    MAP_ORDER.forEach(function (id) { if (MAPS[id].unlock === G.map) unl.push(TX('Neue Map: ') + MAPS[id].name); });
  }
  lastEntryId = Date.now();
  var entry = { id: lastEntryId, name: save.name || 'Spieler', score: score, time: RU ? floor(RU.time * 10) / 10 : floor(G.t), kills: G.kills, lvl: G.level, won: !!won, map: G.map, mode: RU ? 'rush' : G.endless ? 'endless' : 'classic', char: G.char };
  if (!RU || won) save.board.push(entry); // Boss-Rush: nur geschaffte Läufe
  save.board.sort(function (a, b) { return (b.kills | 0) - (a.kills | 0) || b.score - a.score; });
  var brd = save.board.filter(function (e) { return e.mode === 'rush'; }).sort(function (a, b) { return a.time - b.time; }).slice(0, 60);
  save.board = save.board.filter(function (e) { return e.mode !== 'rush'; }).slice(0, 120).concat(brd); // Runde 15: mehr Platz, weil pro Map/Modus gefiltert wird
  lbEndRow(entry, !G.cheat && (!RU || won));
  var rank = -1, i, rl = RU ? lbLocal(G.map, 'rush') : save.board; for (i = 0; i < rl.length; i++) if (rl[i].id === lastEntryId) rank = i;
  persist();
  var tEl = D.getElementById('endtitle'), sEl = D.getElementById('endsub'), stEl = D.getElementById('endstats');
  if (tEl) {
    tEl.className = 'big px ' + (won ? 'glow-y pulse' : 'glow-r glitch');
    tEl.textContent = RU && won ? TX('KONFERENZ BEENDET') : won ? 'YOU SURVIVED' : 'SYSTEM OFFLINE';
  }
  var cnm = isUrek() ? 'Urek' : isKyra() ? 'Kyra' : 'Apu';
  if (RU && !sub) sub = won ? TX('Alle fünf BjörN in ') + fmtR(RU.time) + (rec ? TX('. Neue Bestzeit!') : '.') : TX('Sitzung abgebrochen bei BjörN ') + (RU.n + 1) + '/5.';
  if (G.lostCp && !sub) sub = TX('Die Party ist vorbei – nur ') + G.cp.n + TX(' von 5 Plattentellern erreicht.');
  if (sEl) sEl.textContent = sub || (won ? mapDef().win + ' ' + cnm + (isUrek() ? TX(' lässt die Fäuste sinken.') : isKyra() ? TX(' schultert den Hammer.') : TX(' hält die Stellung.')) : cnm + TX(' wurde überwältigt …'));
  if (stEl) {
    var rows = [
      [TX('Zeit'), fmtT(G.t)], ['Kills', fmtN(G.kills)], ['Level', G.level], [TX('Höchster Treffer'), fmtN(G.maxHit)],
      [TX('Gesamtschaden'), fmtN(G.totalDmg)], [TX('Bosse besiegt'), G.bossKills + (G.endless ? '' : ' / ' + BOSS_TIMES.length) + (G.rbKills ? TX(' · Zufallsbosse ') + G.rbKills : '')], [TX('Map · Modus'), mapDef().short + ' · ' + (G.endless ? TX('Endlos') : 'Classic')],
      [TX('Punkte'), fmtN(score) + (rank === 0 ? TX('  PLATZ 1!') : rank > 0 ? '  #' + (rank + 1) : '')],
      [TX('Verdiente Credits'), '+' + fmtN(earned)]
    ];
    if (RU) { rows[0] = [TX('Kampfzeit'), fmtR(RU.time) + (rec ? TX('  BESTZEIT!') : rushBest(G.map) ? TX(' · Bestzeit ') + fmtR(rushBest(G.map).t) : '')]; rows[1] = [TX('Je Boss'), RU.split.map(fmtR).join(' · ') || '–']; rows[5] = [TX('Bosse besiegt'), G.bossKills + ' / 5']; rows[6] = [TX('Map · Modus'), mapDef().short + ' · Boss-Rush']; }
    if (G.achRun.length) { var acr = 0; G.achRun.forEach(function (id) { acr += ACH_BY[id].cr; }); rows.push([TX('Neue Erfolge'), G.achRun.length + ' (+' + fmtN(acr) + ' CR)']); }
    unl.forEach(function (u) { rows.push([TX('FREIGESCHALTET'), u]); });
    stEl.innerHTML = rows.map(function (r, j) { return '<div>' + esc(r[0]) + '</div><div' + (j >= 7 ? ' class="hl"' : '') + '>' + esc(r[1]) + '</div>'; }).join('');
  }
  var cEl = D.getElementById('endstory'); // Story: Kapitel beim ersten Classic-Sieg je Map
  if (cEl) {
    var chap = won && !G.endless && !RU && !G.cheat && STORY.ch[G.map] && !(save.story && save.story[G.map]);
    cEl.hidden = !chap; cEl.innerHTML = chap ? storyHTML(G.map) : '';
    if (chap) { save.story = save.story || {}; save.story[G.map] = Date.now(); persist(); }
  }
  var gEl = D.getElementById('endgear');
  if (gEl) {
    var fnd = G.found.length ? TX('<div class="newfound">Neu im Waffenarchiv: ') + G.found.map(function (id) { return '<b class="' + RAR[rarOf(id)].cls + '">' + esc(WEAPONS[id].name) + '</b>'; }).join(', ') + '</div>' : '';
    gEl.innerHTML = gearHTML(true) + fnd + arcHTML();
  }
  updateCredits();
  if (won) { sfx('win'); music('menu'); } else music('off');
  setTimeout(function () { if (ended && mode === 'play') showScreen('scr-end'); }, won ? 50 : 50);
}

/* ======================= Menues ======================= */
var curScreen = 'scr-main';
function showScreen(id) {
  curScreen = id;
  var all = D.querySelectorAll('.screen');
  for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].id === id);
  if (id && id !== 'scr-level' && id !== 'scr-evo') {
    setTimeout(function () {
      var el = D.getElementById(id); if (!el || curScreen !== id) return;
      var b = el.querySelector('button.primary') || el.querySelector('button');
      if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
    }, 30);
  }
}
function updateCredits() {
  var els = D.querySelectorAll('.crv');
  for (var i = 0; i < els.length; i++) els[i].textContent = fmtN(save.credits);
}
function toMain() {
  mode = 'menu'; ended = false; paused = false; levelOpen = false; evoOpen = false; G = G; // Lauf bleibt fuer Hintergrund nicht noetig
  showScreen('scr-main'); music('menu'); updateCredits();
}
function renderChars() { renderCharsR8(); }
function renderShop() {
  var box = D.getElementById('shoplist'); if (!box) return;
  box.innerHTML = '';
  SHOP.forEach(function (it) {
    var l = shopLv(it.id), mx = l >= it.max, cost = shopCost(it);
    var d = D.createElement('div'); d.className = 'item';
    var pips = ''; for (var i = 0; i < it.max; i++) pips += '<i' + (i < l ? ' class="f"' : '') + '></i>';
    d.innerHTML = '<div class="nm">' + esc(it.name) + '</div><div class="ds">' + esc(it.d) + '</div><div class="pips">' + pips + '</div>';
    var b = D.createElement('button'); b.type = 'button';
    b.textContent = mx ? TX('MAXIMAL') : TX('Kaufen · ') + fmtN(cost) + ' CR';
    b.disabled = mx || save.credits < cost;
    b.addEventListener('click', function () {
      if (shopLv(it.id) >= it.max || save.credits < shopCost(it)) return;
      save.credits -= shopCost(it); save.shop[it.id] = shopLv(it.id) + 1; persist(); sfx('pickup');
      renderShop(); updateCredits();
    });
    d.appendChild(b); box.appendChild(d);
  });
  renderSkinShop();
}
var SKTAB = '';
function renderSkinShop() { // Skins je Charakter, umschaltbar
  var box = D.getElementById('skinlist'), tabs = D.getElementById('skintabs'); if (!box) return;
  var ch = SKTAB || (SKTAB = CHARS[save.char] ? save.char : 'apu'), lock = !charUnlocked(ch), cur = selSkin(ch), nm = CHARS[ch].name;
  box.innerHTML = '';
  if (tabs) { tabs.innerHTML = ''; ['apu', 'urek', 'kyra'].forEach(function (id) {
    var t = D.createElement('button'); t.type = 'button'; t.className = 'sktab' + (id === ch ? ' on' : ''); t.textContent = CHARS[id].name;
    t.addEventListener('click', function () { SKTAB = id; sfx('click'); renderSkinShop(); }); tabs.appendChild(t); }); }
  var STD = { id: 'default', cost: 0, d: ch === 'urek' ? TX('Kappe, Kette, Leuchtturm auf dem Rücken. Oberteil? Überbewertet.') : ch === 'kyra' ? TX('Kampfweste, Eiskristalle, Hammer. Mehr braucht es nicht.') : TX('Lederjacke, gelber Kragen, Katana. Der Klassiker.') };
  [STD].concat(SKIN_SHOP.filter(function (k) { return (k.ch || 'apu') === ch; })).forEach(function (k) {
    var own = skinOwned(k.id), on = cur === k.id;
    var d = D.createElement('div'); d.className = 'item skin' + (own ? ' own' : '') + (on ? ' on' : '');
    var pv = D.createElement('div'); pv.className = 'skpv';
    pv.appendChild(charCv('por', ch, k.id)); pv.appendChild(charCv('back', ch, k.id));
    d.appendChild(pv);
    d.insertAdjacentHTML('beforeend', '<div class="nm">' + esc(skinName(k.id)) + '</div><div class="ds">' + esc(k.d) + '</div>');
    var b = D.createElement('button'); b.type = 'button';
    b.textContent = lock ? TX('Erst ') + nm + TX(' freischalten') : on ? TX('AUSGERÜSTET') : own ? TX('Ausrüsten') : TX('Kaufen · ') + fmtN(k.cost) + ' CR';
    b.disabled = lock || on || (!own && save.credits < k.cost);
    b.addEventListener('click', function () {
      if (!skinOwned(k.id)) {
        if (save.credits < k.cost) return;
        save.credits -= k.cost; save.skins[k.id] = Date.now(); sfx('upgrade', 2);
      } else sfx('click');
      setSkin(ch, k.id); save.char = ch; persist(); renderShop(); updateCredits();
    });
    d.appendChild(b); box.appendChild(d);
  });
}
function renderCodex() {
  var box = D.getElementById('codexlist'); if (!box) return;
  var n = 0, h = '';
  [0, 1, 2, 3].forEach(function (tier) {
    h += '<h3 class="ctier ' + RAR[tier].cls + '">' + esc(RAR[tier].n) + '</h3><div class="cgrid">';
    CODEX_ORDER.forEach(function (id) {
      var W0 = WEAPONS[id]; if (W0.rar !== tier) return;
      var known = !!save.codex[id]; if (known) n++;
      h += '<div class="centry ' + RAR[tier].cls + (known ? '' : ' unk') + '" data-id="' + id + '"><div class="cic"></div><div class="ctx"><div class="cn">' +
        (known ? esc(W0.name) : '???') + '</div><div class="cd">' + (known ? esc(W0.desc[0]) : (tier >= 2 ? TX('Noch nicht entfesselt.') : TX('Noch nicht gefunden.'))) + '</div>' +
        (W0.from ? '<div class="cr2">' + (known || save.codex[W0.from] ? esc(reqText(id)) : TX('Entsteht aus einer anderen Waffe …')) + '</div>' : '') +
        (known ? evoL(W0).map(function (ev) { return '<div class="cr2' + (PASSIVES[ev.pas].char ? ' cp' : '') + '">Evolution → ' + esc(evoName(ev.to)) + ' <span class="cpas">(+ ' + esc(PASSIVES[ev.pas].name) + ')</span></div>'; }).join('') : '') +
        (W0.char ? TX('<div class="cchar">Exklusiv: ') + esc(CHARS[W0.char].name) + '</div>' : '') +
        (known && W0.trans ? TX('<div class="cr2 t3">Transzendenz → ') + (save.codex[W0.trans.to] ? esc(WEAPONS[W0.trans.to].name) : '???') + '</div>' : '') +
        '</div></div>';
    });
    h += '</div>';
  });
  box.innerHTML = TX('<div class="ccount">Entdeckt: ') + n + ' / ' + CODEX_ORDER.length + '</div>' + h;
  var ents = box.querySelectorAll('.centry');
  for (var i = 0; i < ents.length; i++) {
    var id = ents[i].getAttribute('data-id'), slot = ents[i].querySelector('.cic');
    if (!slot) continue;
    var c2 = iconCanvas(WEAPONS[id].icon, 32);
    if (!save.codex[id]) { var x = c2.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#1a1430'; x.fillRect(0, 0, 32, 32); }
    slot.appendChild(c2);
  }
}
function renderOpts() {
  var m = D.getElementById('o-mus'), s = D.getElementById('o-sfx'), n = D.getElementById('o-name');
  if (m) m.value = save.vol[0]; if (s) s.value = save.vol[1]; if (n) n.value = save.name === 'Spieler' ? TX('Spieler') : save.name;
  renderCtrlBtns(); renderLangBtns();
}
function renderPause() {
  var pg = D.getElementById('pause-gear'); if (pg) pg.innerHTML = gearHTML(false) + arcHTML(); // Runde 15: aktive Arcana
  renderPauseAuto();
}
function pause() {
  if (mode !== 'play' || ended || levelOpen || evoOpen || paused || !G || G.dead) return;
  paused = true; mouse.down = false; keys = {}; tcReset();
  renderPause();
  showScreen('scr-pause');
}
function renderPauseAuto() {
  var pa = D.getElementById('pause-auto'); if (!pa) return;
  pa.innerHTML = G && G.autoFb ? TX('<span class="pa-l">Auto-Wahl aktiv: <b>') + esc(fbName(G.autoFb)) + TX('</b></span><button type="button" class="mg reroll" data-act="autoreset">Auto-Wahl zurücksetzen</button>') : '';
}
function backToPause() { // Optionen → zurück ins Pausenmenü (Lauf bleibt pausiert)
  renderDpsBtns(); renderCtrlBtns(); renderPauseAuto();
  showScreen('scr-pause');
  setTimeout(function () { var b = D.querySelector('#scr-pause [data-act="popts"]'); if (b && curScreen === 'scr-pause') try { b.focus({ preventScroll: true }); } catch (e) {} }, 40);
}
/* Sprache umschalten: gilt sofort, auch mitten im pausierten Lauf */
function setLang(l) { save.lang = l === 'en' ? 'en' : 'de'; persist(); I18.set(save.lang); }
function renderLangBtns() {
  var en1 = I18.lang() === 'en', bs = D.querySelectorAll('[data-act="lang"]'), i, on;
  for (i = 0; i < bs.length; i++) bs[i].textContent = TX('Sprache: ') + (en1 ? 'English' : 'Deutsch');
  bs = D.querySelectorAll('[data-act="lang-de"],[data-act="lang-en"]');
  for (i = 0; i < bs.length; i++) { on = (bs[i].getAttribute('data-act') === 'lang-en') === en1; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-pressed', on ? 'true' : 'false'); }
}
I18.on(function () { // feste Texte und Tabellen sind schon übersetzt; hier nur, was game.js selbst schreibt
  updateCredits(); renderDpsBtns(); renderOpts();
  if (mode === 'play' && paused && G) renderPause();
});
function resume() {
  if (!paused) return;
  paused = false; mouse.down = false; showScreen(null);
}
function act(a) {
  switch (a) {
    case 'chars': renderChars(); showScreen('scr-chars'); break;
    case 'maps': renderMaps(); showScreen('scr-maps'); break;
    case 'mode-classic': case 'mode-endless': case 'mode-rush': save.mode = a.slice(5); persist(); renderMaps(); break;
    case 'dps': save.dpsOn = !save.dpsOn; persist(); renderDpsBtns(); break;
    case 'nums': save.nums = ((save.nums | 0) + 1) % 3; persist(); renderDpsBtns(); break; // Runde 10: An → Nur Krits → Aus
    case 'ctrl': save.ctrl = save.ctrl === 'auto' ? 'mouse' : save.ctrl === 'mouse' ? 'touch' : 'auto'; mobForce = null; persist(); applyCtrl(); break;
    case 'autoaim': save.autoAim = !save.autoAim; persist(); renderCtrlBtns(); break;
    case 'lang': setLang(I18.lang() === 'en' ? 'de' : 'en'); break;
    case 'lang-de': case 'lang-en': setLang(a.slice(5)); break;
    case 'shop': renderShop(); updateCredits(); showScreen('scr-shop'); break;
    case 'board': renderBoard(); showScreen('scr-board'); break;
    case 'opts': renderOpts(); showScreen('scr-opts'); break;
    case 'popts': if (paused && mode === 'play') { renderOpts(); renderDpsBtns(); showScreen('scr-opts'); } break; // Optionen aus dem Pausenmenü
    case 'optback': if (mode === 'play' && paused && G && !ended) backToPause(); else toMain(); break;
    case 'codex': renderCodex(); showScreen('scr-codex'); break;
    case 'pax': renderPax(); showScreen('scr-pax'); break;
    case 'ach': renderAch(); showScreen('scr-ach'); break;
    case 'main': toMain(); break;
    case 'start': case 'again': if (!mapUnlocked(save.map)) save.map = 'airport'; newRun(); break;
    case 'resume': resume(); break;
    case 'reroll': reroll(); break;
    case 'autoreset': setAutoFb(null); renderPauseAuto(); var rb2 = D.querySelector('#scr-pause button.primary'); if (rb2) try { rb2.focus({ preventScroll: true }); } catch (e) {} break;
    case 'giveup': if (G && !ended) { paused = false; music('off'); endRun(false, TX('Mission abgebrochen.')); } break;
  }
}

/* ======================= Eingabe ======================= */
function setMouse(e) {
  var r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * DPR / S; mouse.y = (e.clientY - r.top) * DPR / S; mouse.has = true;
}
function bindInput() {
  var ui = D.getElementById('ui');
  if (ui) ui.addEventListener('click', function (e) {
    audInit();
    var b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    if (!b.classList.contains('card')) sfx('click');
    var a = b.getAttribute('data-act'); if (a) act(a);
  });
  D.addEventListener('pointerdown', function () { audInit(); }, true);
  bindTouch();
  cv.addEventListener('pointerdown', function (e) {
    audInit();
    if (e.pointerType === 'touch' && !touchSeen && save.ctrl === 'auto') { touchSeen = true; applyCtrl(); }
    if (e.pointerType === 'touch' && TOUCH) { tcDown(e); if (e.cancelable) e.preventDefault(); return; }
    setMouse(e);
    if (mode !== 'play' || paused || levelOpen || evoOpen || ended) return;
    if (e.button === 2) { tryUlt(); e.preventDefault(); return; }
    if (e.button === 0) {
      mouse.down = true; P.tx = mouse.x + P.x - VW / 2; P.ty = mouse.y + P.y - VH / 2; P.mv = true; P.mk = .4;
      ring(P.tx, P.ty, 8, 'cy', .3);
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    }
  });
  W.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' && TOUCH) { tcMove(e); return; } setMouse(e); });
  W.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch' && TOUCH) { tcUp(e); return; } if (e.button === 0) mouse.down = false; });
  W.addEventListener('pointercancel', function (e) { if (e.pointerType === 'touch') tcUp(e); mouse.down = false; });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  W.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var inInput = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (inInput) { if (k === 'escape' || k === 'enter') e.target.blur(); return; }
    audInit();
    if (mode === 'play') {
      if (levelOpen) { if (k === '1' || k === '2' || k === '3') { chooseCard(+k - 1); e.preventDefault(); } else if (k === 'r' && !e.repeat) { reroll(); e.preventDefault(); } return; }
      if (evoOpen && arcMode) { if (arcKeyDown(k)) e.preventDefault(); return; } // Runde 15
      if (evoOpen) { if (k === '1' || k === '2' || k === '3') { claimEvo(+k - 1); e.preventDefault(); } else if (k === 'enter' || k === ' ') { claimEvo(0); e.preventDefault(); } return; }
      if (k === 'escape' || k === 'p') { if (paused && curScreen === 'scr-opts') backToPause(); else if (paused) resume(); else pause(); e.preventDefault(); return; }
      if (k === 'r') { if (!e.repeat) tryUlt(); e.preventDefault(); return; } // Runde 14: Ulti auf R (Rechtsklick bleibt)
      if (k === 'spacebar') k = ' ';
      var ski = SKILL_KEYS.indexOf(k); if (ski >= 0) { if (!e.repeat && !paused && skSlot(ski)) skCast(ski); e.preventDefault(); return; } // Runde 14: Q, E = Fähigkeiten · Leertaste = Dash
      if (k === 't' && !e.repeat) { save.dpsOn = !save.dpsOn; persist(); renderDpsBtns(); e.preventDefault(); return; } // Runde 8: DPS-Anzeige
      if (!paused) { keys[k] = true; if (k.indexOf('arrow') === 0) e.preventDefault(); }
    } else if (k === 'escape' && curScreen && curScreen !== 'scr-main') { toMain(); }
  });
  W.addEventListener('keyup', function (e) { keys[(e.key || '').toLowerCase()] = false; });
  W.addEventListener('blur', function () { keys = {}; mouse.down = false; pause(); });
  D.addEventListener('visibilitychange', function () { if (D.hidden) { keys = {}; mouse.down = false; pause(); } });
  W.addEventListener('resize', resize);
  var m = D.getElementById('o-mus'), s = D.getElementById('o-sfx'), n = D.getElementById('o-name');
  function volChg() { save.vol = [+(m && m.value) || 0, +(s && s.value) || 0]; applyVol(); persist(); }
  if (m) m.addEventListener('input', volChg);
  if (s) { s.addEventListener('input', volChg); s.addEventListener('change', function () { audInit(); sfx('hit', 3, true); }); }
  if (n) n.addEventListener('input', function () { var v = n.value.replace(/[<>]/g, '').trim(); save.name = v ? v.slice(0, 16) : 'Spieler'; persist(); });
}

/* ======================= Runde 8: Kern-Systeme (DPS, Boss-Schutz, Urek, Auren, Map-Gimmicks, Menüs) ======================= */
var fpunch = [], abolts = [], aboltT = 0, selMap = save.map;
function initMapState() {
  fpunch.length = 0; abolts.length = 0; sshock.length = 0; ffire.length = 0; burnL.length = 0;
  G.fistN = 0; G.fpT = .3; G.fqT = 2.2; G.ftT = 3; G.fgT = 4.5; G.grav = null;
  G.spot = null; G.inSpot = false; G.spotIn = false; G.orwT = 75; G.orw = 0; G.orwK = 0;
  kyInit();
  G.cp = G.map === 'disco' ? { n: 0, cur: null, nextT: 30 } : null;
  G.rou = G.map === 'casino' ? { nextT: 70, spin: 0, res: null, modT: 0, goldT: 0, a: 0 } : null;
  G.rouMod = null; G.blind = 0;
  for (var k in MOBCNT) MOBCNT[k] = 0;
  mgInit();
}
/* ---- DPS-Messung: Sekunden-Eimer (Anzeige: 5 s rollend, Boss-HP: 10 s rollend) ---- */
function dpsTick() {
  if (!G) return;
  if (G.t - G.dpsT >= 1) {
    G.dpsHist.push(G.dpsCur); G.stHist.push(G.stCur);
    if (G.dpsHist.length > 10) { G.dpsHist.shift(); G.stHist.shift(); }
    G.dpsCur = {}; G.stCur = 0; G.dpsBi++;
    G.dpsT = G.t - G.dpsT > 3 ? G.t : G.dpsT + 1;
  }
}
function stTrack(e, dmg) { // höchster Einzelziel-Schaden pro Sekunde (≈ was ein Boss abbekommen würde)
  if (e.stB !== G.dpsBi) { e.stB = G.dpsBi; e.stA = 0; }
  e.stA += dmg; if (e.stA > G.stCur) G.stCur = e.stA;
}
function dpsWin(n) { // → {by: {src: dps}, tot}
  var H = G.dpsHist, k = min(n - 1, H.length), fr = clamp(G.t - G.dpsT, 0, 1), by = {}, tot = 0, i, s;
  for (i = H.length - k; i < H.length; i++) for (s in H[i]) by[s] = (by[s] || 0) + H[i][s];
  for (s in G.dpsCur) by[s] = (by[s] || 0) + G.dpsCur[s];
  var div = max(1, k + fr);
  for (s in by) { by[s] /= div; tot += by[s]; }
  return { by: by, tot: tot };
}
function dpsEst() { // Spieler-DPS der letzten 10 s (alle Waffen): Einzelziel-Spitze vs. Gesamtschaden
  if (!G || !G.dpsHist) return 0;
  var H = G.dpsHist, n = H.length, T = 0, S = 0, i, s;
  if (!n) return 0;
  for (i = 0; i < n; i++) { for (s in H[i]) if (s !== 'ulti' && s !== 'finale' && s !== 'debug') T += H[i][s]; S += G.stHist[i]; }
  T /= n; S /= n;
  return max(S, T * .32);
}
var BOSS_EST_S = 21, RBOSS_EST_S = 18; // Runde 9 (Auto-Balancing): Boss-HP = max(Basis, Spieler-DPS × s) – vorher 25/21 s (Bosse standen fast dauerhaft zu zweit im Bild); Mindestdauer ~22 s sichert bossDmgCap
function setBossHP(e, base, secs) {
  if (G.rush) { e.hp = e.mhp = e.hpBase = round(RUSH_HP[e.bi | 0] * arcK('bhp')); e.hpEst = 0; e.bornT = G.t; return; } // Boss-Rush: feste HP, sonst wären Zeiten nicht vergleichbar
  var est = dpsEst(), hp = round(max(base, est * secs) * arcK('bhp')); // Runde 15: Arcana-Fluch Boss-HP
  e.hp = e.mhp = hp; e.hpBase = round(base); e.hpEst = round(est); e.bornT = G.t;
}
var ULT_HV_RAW = 1.8; // Runde 12: Kyras Karatekick + Ureks Leuchtturm-Sturz/Inferno-Faust treffen Bosse roh ×1,8 (Deckel + Budget mitskaliert)
function bossDmgCap(e, dmg) {
  var ul = SRC === 'ulti', cap = e.boss ? (ul ? .12 : .06) : (ul ? .4 : .25);
  var mul = ul && e.boss && ult && (ult.kyra || ult.urek) ? ULT_HV_RAW : 1;
  dmg = min(dmg * mul, max(1, ceil(e.mhp * cap * mul)));      // kein Treffer über 6 % (Ulti 12 %, Kyra/Urek-Ulti 21,6 %) der Max-HP
  var bud = e.mhp / (e.boss ? (G.rush ? 13 : 22) : 4.7), now = G.t;            // Schadens-Budget pro Sekunde → Boss lebt ≥ ~20 s, Elite ≥ ~4 s
  e.bA = max(0, (e.bA || 0) - bud * (now - (e.bT == null ? now : e.bT))); e.bT = now;
  if (e.bA * mul + dmg > bud * mul) { var over = e.bA * mul + dmg - bud * mul; dmg = max(1, round(dmg - over * .92)); }
  else dmg = round(dmg);
  e.bA += dmg / mul;                                           // Kyra/Urek: Ulti-Treffer belasten das Budget nur mit 1/1,8
  return dmg;
}
/* ---- Ulti-Bonus gegen Bosse: jede Ulti (Neon-Iaido alle Stufen/Rache, Leuchtturm-Sturz, Karatekick) zieht jedem getroffenen Boss einmal pro Einsatz
   18 % seiner Max-HP ab (Runde 12: Urek + Kyra 25 %; Eliten 25 %) – zusätzlich zum normalen Ulti-Schaden, ohne Treffer-Deckel und ohne Sekunden-Budget.
   Phasen-Sperren (BjörN Prime bei 50 %) werden respektiert: der Bonus endet genau an der Sperre. ---- */
var ULT_BONUS_BOSS = .18, ULT_BONUS_BOSS_HV = .25, ULT_BONUS_ELITE = .25;
function ultBossBonus(e, frac, key) { // frac/key = Anteil je Phase (Runde 12: Urek 10 % + 15 %, Kyra 8 % + 17 % = max. 25 % pro Einsatz)
  if (!ult || !e || e.dead || !(e.boss || e.elite) || fin) return 0;
  var bon = ult.bon || (ult.bon = {}), bk = e.id + (key || '');
  if (bon[bk]) return 0;
  bon[bk] = 1; frac = frac > 0 ? min(1, frac) : 1;
  if (e.shield > 0 || e.gs === 1) return 0;                            // unverwundbar (z. B. Prime-Schild) → kein Bonus
  var dmg = round(e.mhp * (e.boss ? (ult.urek || ult.kyra ? ULT_BONUS_BOSS_HV : ULT_BONUS_BOSS) : ULT_BONUS_ELITE) * frac), lock = false;
  if (e.prime && !e.enr) { var fl = e.mhp * .5; if (e.hp - dmg <= fl) { dmg = max(0, round(e.hp - fl)); lock = true; } } // Prime-Phasensperre
  if (dmg <= 0) { if (lock && !e.enr) { e.hp = e.mhp * .5; primeEnrage(e); } return 0; }
  var dealt = min(dmg, max(0, e.hp)), os = SRC; SRC = 'ulti';
  G.dmgBy.ulti = (G.dmgBy.ulti || 0) + dealt; G.dpsCur.ulti = (G.dpsCur.ulti || 0) + dealt;
  G.totalDmg += dealt; if (dmg > G.maxHit) G.maxHit = dmg;
  e.hp -= dmg; e.fl = .25;
  if (lock) { e.hp = e.mhp * .5; primeEnrage(e); }
  ultBonusNum(e, dmg);
  var ul = G.ubLog || (G.ubLog = []); if (ul.length < 50) ul.push({ name: e.bname || e.elite || e.type, dmg: dmg, mhp: round(e.mhp), hp: round(max(0, e.hp)), lock: lock }); // für __dbg.ultBonus()
  ring(e.x, e.y, e.r * 2.2 + 10, 'wh', .35); burst(e.x, e.y, 18, 'ye', 220, .5, 2);
  if (e.hp <= 0) killEnemy(e, atan2(e.y - P.y, e.x - P.x));
  SRC = os;
  return dmg;
}
function ultBonusNum(e, v) { // große, eigene Zahl über dem Boss (eigener Stil 'B'), plus kleiner Schriftzug
  if ((save.nums | 0) === 2) return;
  var n = nums[nIdx]; nIdx = (nIdx + 1) % NCAP;
  n.k = 0; n.x = e.x; n.y = e.y - e.r - 16; n.vx = 0; n.vy = -26; n.v = v; n.s = fmtN(v) + '!'; n.st = 'B'; n.c = true; n.e = null; n.l = n.m = 1.7; n.cs = null;
  var m = nums[nIdx]; nIdx = (nIdx + 1) % NCAP;
  m.k = 0; m.x = e.x; m.y = e.y - e.r - 30; m.vx = 0; m.vy = -26; m.v = 0; m.s = e.boss ? TX('ULTI-BONUS') : TX('ELITE-BONUS'); m.st = 'Bl'; m.c = true; m.e = null; m.l = m.m = 1.7; m.cs = null;
}
function worldPop(x, y, str) { var n = nums[nIdx]; nIdx = (nIdx + 1) % NCAP; n.k = 0; n.x = x; n.y = y - 10; n.vx = 0; n.vy = -36; n.v = str; n.s = String(str); n.st = 'hl'; n.e = null; n.c = 'heal'; n.l = n.m = 1.1; }
function skyBolts(x, y, n, col, small, thin) { // Blitz aus dem Himmel (vom oberen Bildrand) auf einen Punkt · thin: schmaler Legendär-Blitz (Runde 13)
  for (var b = 0; b < n; b++) {
    if (bolts.length >= 40) return;
    var sx = x + rr(-22, 22), sy = small ? y - rr(40, 70) : camY - 12, pts = [sx, sy], seg = small ? 4 : 9;
    for (var k = 1; k <= seg; k++) { var tt = k / seg; pts.push(lerp(sx, x, tt) + (k < seg ? rr(-8, 8) : 0), lerp(sy, y, tt)); }
    bolts.push({ p: pts, h: [sx, sy, x, y], sky: !small, l: small ? .16 : thin ? .28 : .38, m: small ? .16 : thin ? .28 : .38, c: col || 'ic', w: small ? 2 : thin ? 3.4 : 7 });
  }
  if (!small && !thin) { ring(x, y, 22, col || 'ic', .3); part(x, y, 0, 0, .22, col || 'ic', 40, 3); }
}
/* ---- Alles ausgebaut: jedes Level gibt automatisch Schaden/Krit-Schaden/etwas Tempo ---- */
function overflowLevel() {
  var n = max(1, G.pend); G.pend = 0; G.puK.length = 0; G.ovN += n; G.crBonus += 5 * n;
  recalc();
  floatLabel(TX('ÜBERLAUF +') + 8 * n + '% DMG · +' + 15 * n + TX('% KRIT-DMG') + (G.ovN <= 25 ? ' · +' + n + TX('% TEMPO') : ''), '#ffd84a');
  ring(P.x, P.y, 30, 'ye', .4); burst(P.x, P.y, 14, 'ye', 110, .45);
  sfx('upgrade', 1);
}

/* ======================= Urek: Fäuste ======================= */
/* Runde 11: +70 % Reichweite, breiterer Kegel (~80°, Finisher ~95°), sichtbarer Ausfallschritt mit gestrecktem Arm,
   Nachbilder der Faust, weiche Schockwellen-Kegel (vorgerenderte Textur, weiche Ränder, bogenförmige Front, Schlieren),
   Staubring an der Front, Krit-Hitstop, Bildschirm-Schockring bei Finisher/Krit. Links/rechts im Wechsel, jeder 3. = schwerer Finisher. */
var FDMG = [1, 1.5, 1.7, 2.1, 2.4, 3.0, 3.3, 3.8];
var FLUT_DK = 1.5, FLUT_RK = 1.1, FLUT_CK = .92; // Runde 13: Sturmflut-Fäuste (Schaden/Reichweite/Abklingzeit gegenüber Fäuste Stufe 8)
function isFlut() { return !!(G && G.wep.flut); }
function fistLv() { return wl('fist') || (isFlut() ? 8 : 0); }
function fistSrc() { return isFlut() ? 'flut' : 'fist'; }
function fistBase() {
  var lv = max(1, fistLv()), fk = isFlut();
  return { lv: lv, dmg: 30 * FDMG[lv - 1] * (1 + .012 * G.level) * (fk ? FLUT_DK : 1), rng: 62 * ST.area * (lv >= 2 ? 1.15 : 1) * (fk ? FLUT_RK : 1), cd: .4 * ST.cd * (lv >= 6 ? .85 : 1) * (fk ? FLUT_CK : 1),
    cb: (lv >= 8 ? .15 : 0) + (fk ? .05 : 0), cmb: (lv >= 8 ? 1 : 0) + (fk ? .5 : 0), flut: fk };
}
var sshock = []; // Bildschirm-Schockringe {x, y, t, d, R, c}
var ffire = [], burnL = []; // Ulti Phase 2: brennender Boden, brennende Gegner
function updateFists(dt) {
  for (var i = fpunch.length - 1; i >= 0; i--) { fpunch[i].t += dt; if (fpunch[i].t >= fpunch[i].d) fpunch.splice(i, 1); }
  for (i = sshock.length - 1; i >= 0; i--) { sshock[i].t += dt; if (sshock[i].t >= sshock[i].d) { sshock[i] = sshock[sshock.length - 1]; sshock.pop(); } }
  updateUrekFire(dt);
  updateGrav(dt);
  updateFlut(dt);
  if (!fistLv()) return;
  var hg = skSlot(1); if (hg && hg.def.id === 'gepaeck' && (hg.st.ph === 1 || hg.st.ph === 4)) return; // Hände voll
  var K = fistBase();
  if (K.flut) { G.fbT = (G.fbT == null ? 2 : G.fbT) - dt; if (G.fbT <= 0 && !G.beam) { G.fbT = 5.2 * ST.cd * 1.2; flutBeam(K); } }
  G.fpT -= dt;
  if (G.fpT <= 0) { G.fpT = K.cd; fistPunch(K); }
  if (K.lv >= 4) { G.fqT -= dt; if (G.fqT <= 0) { G.fqT = 3.2 * ST.cd; fistQuake(K); } }
  if (K.lv >= 7) { G.ftT -= dt; if (G.ftT <= 0) { G.ftT = 4 * ST.cd; fistThunder(K); } }
  if (K.lv >= 8) { G.fgT -= dt; if (G.fgT <= 0 && !G.grav) { G.fgT = 6.5 * ST.cd; fistGravity(K); } }
}
function fistPunch(K) {
  SRC = fistSrc();
  var n = G.fistN++, big = n % 3 === 2, side = n % 2 ? 1 : -1, a = P.aim, rng = K.rng * (big ? 1.25 : 1), arc = big ? 1.66 : 1.4, dmg = K.dmg * (big ? 1.6 : 1);
  var fp = { a: a, side: side, t: 0, d: big ? .36 : .27, pd: big ? .22 : .15, r: rng, big: big, arc: arc, crit: false, hit: 0 };
  fpunch.push(fp); if (fpunch.length > (MOB ? 4 : 6)) fpunch.shift();
  var hit = 0, anyCrit = false, far = null, fd = 0, hitIds = {};
  query(P.x, P.y, rng, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (abs(wrapA(ea - a)) > arc / 2 + Math.asin(min(1, e.r / d)) && d > 12) return;
    roll(dmg * (e.elite ? 1.5 : 1), K.cb, K.cmb); hitEnemy(e, rD, rC, ea, big ? 320 : 210, true); hit++; hitIds[e.id] = 1;
    if (rC) anyCrit = true;
    if (d > fd) { fd = d; far = e; }
  });
  fp.hit = hit; fp.crit = anyCrit;
  var fx = P.x + cos(a) * rng * .82, fy = P.y + sin(a) * rng * .82, i, aa;
  if (hit) {
    doHitstop(anyCrit ? (big ? .085 : .06) : big ? .05 : .03, anyCrit ? .3 : .22);
    addTrauma(big ? .24 : anyCrit ? .16 : .1);
    if (big || anyCrit) punch(big ? .18 : .1, big ? .32 : .2, anyCrit ? .22 : .12, 0);
    if (big && anyCrit) { flashC = max(flashC, .12); flashCK = 'au'; }
  }
  // Staub/Geröll an der Front (weich, additiv) – Dichte folgt dem Qualitäts-Regler über part()
  var nd = big ? 9 : 5;
  for (i = 0; i < nd; i++) {
    aa = a + (i / (nd - 1) - .5) * arc * .9; var rr0 = rng * rr(.78, .98), v = rr(30, 80) * (big ? 1.4 : 1);
    part(P.x + cos(aa) * rr0, P.y + sin(aa) * rr0, cos(aa) * v, sin(aa) * v - 10, rr(.25, .45), rnd() < .5 ? 'am' : 'ax', big ? 2 : 1, 0, 3.5);
  }
  if (big && hit) {
    for (i = 0; i < 6; i++) { aa = a + rr(-.6, .6); var vd = rr(80, 170); part(fx, fy, cos(aa) * vd, sin(aa) * vd - 60, rr(.35, .6), rnd() < .5 ? 'or' : 'ax', 2, 0, 1.2, 260); } // Brocken
    groundCrack(fx, fy, 20 + rng * .12, 4, '#ffb040');
  }
  if (anyCrit) burst(fx, fy, 8, 'wh', 170, .3);
  if (big || anyCrit) sshock.push({ x: fx, y: fy, t: 0, d: big ? .16 : .12, R: big ? 96 : 60, c: anyCrit ? 'wh' : 'au', a: .35 }); // Runde 15: Treffer-Kreis ~35 % Deckkraft, 2,5× schneller
  if (K.lv >= 3 && big) { // Goldfaust
    var nf = K.lv >= 6 ? 3 : 1;
    if (K.flut) flutWave(a, K);
    for (i = 0; i < nf; i++) shoot('gfist', a + (nf > 1 ? (i - 1) * .24 : 0), 400, K.dmg * 1.6, 99, { src: fistSrc(), c: 'au', l: .75, r: 8 * ST.area, kb: 260, heavy: true, gold: true, cb: K.cb, cmb: K.cmb });
    sfx(hasSfx('goldFist') ? 'goldFist' : 'slashBig');
  } else if (!hit) sfx1(hasSfx('jab') ? 'jab' : 'slash');
  if (K.lv >= 5 && far) fistChain(far, K, hitIds);
}
function fistChain(e0, K, hit) { // Blitz-Kombo: springt vom getroffenen Gegner weiter
  var pts = [e0.x, e0.y], cur = e0, x = e0.x, y = e0.y;
  hit = hit || {}; hit[e0.id] = 1;
  for (var j = 0; j < 4; j++) {
    cur = nearest(x, y, 85, hit); if (!cur) break;
    hit[cur.id] = 1; pts.push(cur.x, cur.y);
    roll(K.dmg * .55, K.cb, K.cmb); hitEnemy(cur, rD, rC, atan2(cur.y - y, cur.x - x), 90, false);
    x = cur.x; y = cur.y;
  }
  if (pts.length < 4) return;
  var zz = [];
  for (var i = 0; i + 3 < pts.length; i += 2) for (var s = 0; s <= 3; s++) { var t = s / 3, jt = s && s < 3; zz.push(lerp(pts[i], pts[i + 2], t) + (jt ? rr(-5, 5) : 0), lerp(pts[i + 1], pts[i + 3], t) + (jt ? rr(-5, 5) : 0)); }
  if (bolts.length < 40) bolts.push({ p: zz, h: pts, l: .24, m: .24, c: 'ic', w: 3 });
  if (realT - (G.lzT || 0) > .2) { G.lzT = realT; sfx(hasSfx('lightning') ? 'lightning' : 'zap'); }
}
function fistQuake(K) { // Bodenbeben-Stampf
  shocks.push({ x: P.x, y: P.y + 3, r: 72 * ST.area, dmg: K.dmg * 2, t: 0, c: 'ax', stun: .8, src: fistSrc(), big: true });
  shocks.push({ x: P.x, y: P.y + 3, r: 100 * ST.area, dmg: K.dmg * .8, t: -.14, c: 'au', stun: .4, src: fistSrc() });
  groundCrack(P.x, P.y + 3, 60 * ST.area, 10, '#ffc21a'); addTrauma(.3); punch(.15, .2, .1, .2);
  sfx(hasSfx('quake') ? 'quake' : 'boom', true);
}
function fistThunder(K) { // Donnerschlag: Blitze schlagen in Gruppen ein
  for (var i = 0; i < 6; i++) {
    var tg = randomEnemyNear(min(PVW, PVH) * .55), x = tg ? tg.x : P.x + rr(-90, 90), y = tg ? tg.y : P.y + rr(-60, 60);
    strikes.push({ x: x, y: y, t: -i * .07, tele: .22, r: 28 * ST.area, dmg: K.dmg * 2.6, fired: false, c: 'ic', src: fistSrc(), bolt: true, thin: K.flut });
  }
  sfx(hasSfx('thunder') ? 'thunder' : 'zap');
}
function fistGravity(K) { // Gravitationsfeld: dichteste Gruppe suchen
  var best = null, bn = -1;
  for (var i = 0; i < 7; i++) { var c = randomEnemyNear(170); if (!c) continue; var n = query(c.x, c.y, 55, function () {}); if (n > bn) { bn = n; best = c; } }
  var x = best ? best.x : P.x + cos(P.aim) * 70, y = best ? best.y : P.y + sin(P.aim) * 70;
  G.grav = { x: x, y: y, t: 0, d: 1.4, R: 95 * ST.area * (K.flut ? 1.25 : 1), tk: 0, dmg: K.dmg, K: K, src: fistSrc() };
  sfx(hasSfx('gravity') ? 'gravity' : 'zap');
}
function updateGrav(dt) {
  var g = G.grav; if (!g) return;
  g.t += dt; g.tk -= dt; SRC = g.src || 'fist';
  var tick = g.tk <= 0; if (tick) g.tk = .25;
  query(g.x, g.y, g.R, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, pull = (e.boss ? 18 : 160 * (1 - e.kbr * .6)) * dt;
    if (d > 4) { e.x -= dx / d * min(d - 2, pull); e.y -= dy / d * min(d - 2, pull); }
    e.grav = .3;
    if (tick) { roll(g.dmg * .3); hitEnemy(e, rD, rC, 0, 0, false); }
  });
  for (var i = 0; i < en.length; i++) if (en[i].grav > 0) en[i].grav -= dt;
  if (rnd() < .8) { var a = rnd() * TAU, r = g.R * rr(.6, 1); part(g.x + cos(a) * r, g.y + sin(a) * r * .6, -cos(a) * r * 2.2, -sin(a) * r * 1.3, .4, rnd() < .6 ? 'vi' : 'vx', 1, 1, 0); }
  if (g.t >= g.d) { // Zerquetschen
    query(g.x, g.y, g.R * .75, function (e, dx, dy) { roll(g.dmg * 7, g.K.cb, g.K.cmb + .5); hitEnemy(e, rD, rC, atan2(dy, dx), 60, true); });
    ring(g.x, g.y, g.R * .8, 'vi', .4); ring(g.x, g.y, g.R * .4, 'wh', .25); part(g.x, g.y, 0, 0, .3, 'vx', g.R * 2, 3);
    burst(g.x, g.y, 40, 'vi', 260, .6, 2); burst(g.x, g.y, 16, 'wh', 200, .4, 1); groundCrack(g.x, g.y, g.R * .6, 12, '#b45aff');
    addTrauma(.45); punch(.3, .5, .4, .3); doHitstop(.05, .3);
    sfx(hasSfx('gravityCrush') ? 'gravityCrush' : 'boom', true);
    if (g.K.flut) for (var q = 0; q < 4; q++) { var ta = rnd() * TAU, td = g.R * rr(.2, .9); strikes.push({ x: g.x + cos(ta) * td, y: g.y + sin(ta) * td * .7, t: -q * .06, tele: .1, r: 24 * ST.area, dmg: g.dmg * 2.2, fired: false, c: 'ic', src: 'flut', bolt: true, thin: true }); }
    G.grav = null;
  }
}
/* ======================= Runde 13: Sturmflut-Fäuste (Ureks Legendär) =======================
   Fäuste Stufe 8 + Leuchtturm-Herz. Zusätzlich: jeder Finisher rollt eine Sturmflut-Welle (Wand, schiebt Gegner, Donner am Ende),
   alle ~5 s kreist der Leuchtfeuer-Strahl (Doppelstrahl wie ein Leuchtturm), das Gravitationsfeld ist größer und endet mit Blitzschlag. */
var tides = [];
function flutWave(a, K) {
  if (tides.length >= 6) tides.shift();
  tides.push({ x: P.x + cos(a) * 10, y: P.y + sin(a) * 10, a: a, sp: 270, t: 0, d: .62, w: 30 * ST.area, dmg: K.dmg * 1.35, K: K, hit: {} });
  sfx(hasSfx('quake') ? 'quake' : 'boom', false);
}
function flutBeam(K) {
  G.beam = { t: 0, d: .55, a0: P.aim, len: 150 * ST.area, tk: 0, dmg: K.dmg * .55, K: K };
  sfx(hasSfx('lightning') ? 'lightning' : 'zap');
}
function beamAng(b) { return b.a0 + easeOut(min(1, b.t / b.d)) * TAU * .75; }
function updateFlut(dt) {
  var i;
  for (i = tides.length - 1; i >= 0; i--) {
    var w = tides[i]; w.t += dt; SRC = 'flut';
    var sp = w.sp * (1 - .45 * w.t / w.d); w.x += cos(w.a) * sp * dt; w.y += sin(w.a) * sp * dt;
    var nx = -sin(w.a), ny = cos(w.a), hw = w.w * (1 + .5 * w.t / w.d);
    query(w.x, w.y, hw + 10, function (e, dx, dy) {
      var side = dx * nx + dy * ny, fwd = dx * cos(w.a) + dy * sin(w.a);
      if (abs(side) > hw || abs(fwd) > 12) return;
      if (!w.hit[e.id]) { w.hit[e.id] = 1; roll(w.dmg, w.K.cb, w.K.cmb); hitEnemy(e, rD, rC, w.a, 120, true); }
      if (!e.boss) { e.x += cos(w.a) * sp * dt * .8 * (1 - e.kbr); e.y += sin(w.a) * sp * dt * .8 * (1 - e.kbr); } // Brandung schiebt mit
    });
    if (rnd() < .5 * QP) { var o = rr(-1, 1) * hw; part(w.x + nx * o, w.y + ny * o, cos(w.a) * 40 + rr(-20, 20), sin(w.a) * 40 - rr(10, 40), .3, rnd() < .5 ? 'ic' : 'wh', 1, 0, 3); }
    if (w.t >= w.d) { // Donner am Ende der Welle
      strikes.push({ x: w.x, y: w.y, t: 0, tele: .05, r: 26 * ST.area, dmg: w.dmg * 1.3, fired: false, c: 'ic', src: 'flut', bolt: true, thin: true });
      var e0 = nearest(w.x, w.y, 60, null); if (e0) fistChain(e0, w.K, {});
      tides[i] = tides[tides.length - 1]; tides.pop();
    }
  }
  var b = G.beam; if (!b) return;
  b.t += dt; b.tk -= dt; SRC = 'flut';
  var br = b.len * easeOut(min(1, b.t / b.d)); // Runde 15b: Phönix-Nova statt rotierendem Strahl – Flammenring läuft nach außen
  if (rnd() < .6 * QP) { var eba = rnd() * TAU; part(P.x + cos(eba) * br, P.y - 6 + sin(eba) * br * .75, cos(eba) * 30, rr(-60, -25), rr(.25, .45), rnd() < .5 ? 'or' : 'au', 1, 0, 1, -30); }
  if (b.tk <= 0) {
    b.tk = .05; b.hit = b.hit || {};
    query(P.x, P.y - 6, br + 14, function (e, dx, dy) {
      if (b.hit[e.id]) return; var d = sqrt(dx * dx + (dy / .75) * (dy / .75));
      if (d > br - 18 - e.r && d < br + 8 + e.r) { b.hit[e.id] = 1; roll(b.dmg * 2, b.K.cb, b.K.cmb); hitEnemy(e, rD, rC, atan2(dy, dx), 140, false); }
    });
  }
  if (b.t >= b.d) G.beam = null;
}
function drawFlutLight() { if (R3) { flut3(); return; } // Lichtpass: Wellenfront (dünn, weiß-gold mit eisblauer Gischt), Leuchtfeuer-Strahl
  var i;
  for (i = 0; i < tides.length; i++) {
    var w = tides[i], f = 1 - w.t / w.d, hw = w.w * (1 + .5 * w.t / w.d), nx = -sin(w.a), ny = cos(w.a), bx = cos(w.a) * 6, by = sin(w.a) * 6;
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.a);
    ctx.globalAlpha = .35 * f; ctx.drawImage(ringTex('ic'), -14, -hw * 1.1, 22, hw * 2.2);
    ctx.globalAlpha = .55 * f; ctx.strokeStyle = cstr('au', 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-hw * .9, 0, hw * 1.05, -.9, .9); ctx.stroke();
    ctx.globalAlpha = .85 * f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-hw * .9 + 2, 0, hw * 1.05, -.75, .75); ctx.stroke();
    ctx.restore();
  }
  var b = G.beam; if (!b) return;
  // Runde 15b: Phönix-Nova – ein flackernder Flammenring mit hellem Lichtkern, keine rotierenden Striche
  var f = min(1, b.t / b.d), env = min(1, b.t / .06) * (1 - f * f), ox = P.x, oy = P.y - 6, br = b.len * easeOut(f), t = realT, n = MOB || QG < .7 ? 18 : 28;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(1, .75);
  ctx.globalAlpha = .22 * env; ctx.strokeStyle = '#ff3a10'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, 0, br, 0, TAU); ctx.stroke();
  ctx.globalAlpha = .5 * env; ctx.strokeStyle = '#ffa424'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, br, 0, TAU); ctx.stroke();
  ctx.globalAlpha = .9 * env; ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, br, 0, TAU); ctx.stroke();
  for (var s = 0; s < n; s++) { // Flammenzungen am Ring
    var a = s / n * TAU + sin(t * 3 + s) * .05, h = (6 + 5 * abs(sin(t * 17 + s * 2.3))) * env;
    ctx.globalAlpha = .55 * env; ctx.fillStyle = s % 3 ? '#ffa424' : '#ff3a10';
    ctx.beginPath(); ctx.moveTo(cos(a - .06) * br, sin(a - .06) * br); ctx.lineTo(cos(a) * (br + h), sin(a) * (br + h)); ctx.lineTo(cos(a + .06) * br, sin(a + .06) * br); ctx.fill();
  }
  ctx.restore();
  if (f < .25) { glowAt('wh', ox, oy, 18 * (1 - f * 4), .8); glowAt('or', ox, oy, 26, .5 * (1 - f * 4)); }
  ctx.globalAlpha = 1;
}
var FJ_COL = ['#ff3a10', '#ffa424', '#fff0c0'], FJ_W = [.75, .42, .16], FJ_A = [.16, .26, .6];
function flameJet(L, W0, env, sd) { // lokale Koordinaten: Ursprung = Faust, +x = Richtung · Runde 15: Flammenstrom aus wandernden Glut-Ballen über schmalem Kern
  var t = realT, n = MOB || QG < .7 ? 6 : 9, i, u, x, hw, l;
  for (l = 0; l < 3; l++) { // schmale, züngelnde Basis (verjüngt)
    var Ll = L * (l === 2 ? .45 : l === 1 ? .75 : .95), w = W0 * FJ_W[l];
    ctx.globalAlpha = FJ_A[l] * env; ctx.fillStyle = FJ_COL[l];
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (i = 1; i <= n; i++) { u = i / n; hw = w * sin(PI * min(1, u * 1.25 + .08)) * (1 - u * .55); ctx.lineTo(u * Ll, -hw - (l < 2 ? sin(t * 23 + i * 1.9 + sd) * 1.4 * u : 0)); }
    for (i = n; i >= 1; i--) { u = i / n; hw = w * sin(PI * min(1, u * 1.25 + .08)) * (1 - u * .55); ctx.lineTo(u * Ll, hw + (l < 2 ? sin(t * 19 + i * 2.3 + sd + 1) * 1.4 * u : 0)); }
    ctx.closePath(); ctx.fill();
  }
  var m = MOB || QG < .7 ? 9 : 14; // Glut-Ballen wandern nach außen, wachsen, kühlen ab (weiß → gold → orange → rot)
  for (i = 0; i < m; i++) {
    u = (i / m + t * 2.2 + sd * .13) % 1; x = u * L * 1.05;
    var y = sin(t * 7 + i * 2.7 + sd) * W0 * .55 * u, r = W0 * (.45 + 1.25 * u) * (1 - .35 * u * u), a = env * (u < .12 ? u / .12 : 1) * Math.pow(1 - u, 1.1);
    var k = u < .18 ? 'ye' : u < .5 ? 'or' : 'rd';
    glowAt(k, x, y, r * 1.6, .75 * a);
    if (u < .35) glowAt('wh', x, y, r * .55, .55 * a);
  }
}
function urekLunge() { // Ausfallschritt: Körper rückt beim Schlag kurz nach vorn
  if (!isUrek() || !fpunch.length || ult) return null;
  var p = fpunch[fpunch.length - 1], f = p.t / p.pd; if (f >= 1) return null;
  var m = (f < .3 ? easeOut(f / .3) : 1 - (f - .3) / .7) * (p.big ? 5 : 3);
  return [cos(p.a) * m, sin(p.a) * m * .7];
}
function fistExt(p, f) { // Armstreckung 0..1 (schnell raus, weich zurück)
  if (f <= 0 || f >= 1) return 0;
  return f < .32 ? easeOut(f / .32) : 1 - easeOut((f - .32) / .68) * .999;
}
function fistBlock(x, y, gs, side, col, a) { // einzelne Pixel-Faust
  var fx0 = round(x - gs / 2), fy0 = round(y - gs / 2);
  if (col) { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(fx0 - 1, fy0 - 1, gs + 2, gs + 2); ctx.globalAlpha = 1; return; }
  ctx.fillStyle = '#2a1408'; ctx.fillRect(fx0 - 1, fy0 - 1, gs + 2, gs + 2);       // Kontur
  ctx.fillStyle = '#c4885a'; ctx.fillRect(fx0, fy0, gs, gs);                         // Haut
  ctx.fillStyle = '#e8b088'; ctx.fillRect(fx0, fy0, gs, 1);                          // Knöchel-Licht
  ctx.fillStyle = '#8e5a36'; ctx.fillRect(fx0, fy0 + gs - 1, gs, 1);                 // eingerollte Finger
  ctx.fillStyle = '#ece6d6'; ctx.fillRect(fx0 + (side < 0 ? gs : -1), fy0 + 1, 1, gs - 1); // Handgelenk-Bandage
}
function drawUrekGloves() { // normaler Pass: nackte Fäuste; die schlagende Faust schießt mit gestrecktem Arm nach vorn (+ Nachbilder)
  var ly = apuDrawY() + 2 * pScale(), k = pScale(), cur = null, i, j;
  for (j = fpunch.length - 1; j >= 0; j--) if (fpunch[j].t < fpunch[j].pd) { cur = fpunch[j]; break; }
  var FF = ult && ult.urek && ult.ff ? ult.ff : null;
  for (i = -1; i <= 1; i += 2) {
    var gx = P.x + i * 5 * k, gy = ly + 1, gs = round(3 * k), ext = 0, ca = 0, reach = 0;
    if (cur && cur.side === i) { var f = cur.t / cur.pd; ext = fistExt(cur, f); ca = cur.a; reach = min(cur.r * .42, cur.big ? 38 : 30); gs = round((cur.big ? 6 : 4) * k); }
    else if (FF && i === 1) { // Ulti Phase 2: Faust zurückziehen, dann voll strecken
      var q = ult.t - FF.t0; ca = FF.a; gs = round(7 * k);
      if (q < FF_WIND) { ext = -.5 * easeOut(min(1, q / .3)); reach = 18; } else { ext = q < FF_WIND + .1 ? easeOut((q - FF_WIND) / .1) : max(.3, 1 - (q - FF_WIND - .1) * .9); reach = 22; }
    }
    else if (ult && ult.urek && !ult.boom) gy -= 8;
    if (ext !== 0) {
      var sx = P.x + i * 4 * k, sy = ly - 3 * k;
      gx = sx + cos(ca) * ext * reach; gy = sy + sin(ca) * ext * reach;
      if (ext > .15) { // gestreckter Arm
        ctx.lineCap = 'round'; ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.strokeStyle = '#b87a4e'; ctx.lineWidth = 2.2 * k; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx, gy); ctx.stroke(); ctx.lineCap = 'butt';
      }
      if (cur && cur.side === i && f < .45) for (j = 3; j >= 1; j--) { // Nachbilder entlang der Schlagbahn
        var e2 = fistExt(cur, f - j * .055); if (e2 <= 0) continue;
        fistBlock(sx + cos(ca) * e2 * reach, sy + sin(ca) * e2 * reach, gs, i, cur.big ? '#ffc23c' : '#ffd890', .5 - j * .13);
      }
    }
    fistBlock(gx, gy, gs, i, null, 1);
    UGL[i > 0 ? 2 : 0] = gx; UGL[i > 0 ? 3 : 1] = gy; UGL[4] = gs;
  }
}
var UGL = [0, 0, 0, 0, 3]; // letzte Faust-Positionen (für glühende Knöchel im Lichtpass)
function drawFlutKnuckles() { // Runde 15: Sturmflut-Fäuste – glühende Knöchel mit kleinen Flammenzungen + Licht-Streak beim Schlag
  if (!isUrek() || !isFlut() || ult || G.dead) return;
  var t = realT, gs = UGL[4], i, j;
  for (i = 0; i < 2; i++) {
    var x = UGL[i * 2], y = UGL[i * 2 + 1] - gs * .5, fl = .75 + .25 * sin(t * 21 + i * 2.1) * sin(t * 7.3 + i);
    glowAt('or', x, y + gs * .4, 6 + gs * .6, .45 * fl); glowAt('ye', x, y + gs * .4, 2.5 + gs * .2, .55 * fl);
    for (j = 0; j < 3; j++) { // Flammenzungen über den Knöcheln
      var bx = x + (j - 1) * gs * .35, h = (3 + 2.5 * fl + sin(t * 17 + j * 2.4 + i) * 1.2) * (j === 1 ? 1.3 : 1), w = 1.1 + gs * .12, sw = sin(t * 11 + j + i * 3) * 1.2;
      ctx.globalAlpha = .5 * fl; ctx.fillStyle = j === 1 ? '#ffd060' : '#ff7a1a';
      ctx.beginPath(); ctx.moveTo(bx - w, y + 1); ctx.quadraticCurveTo(bx - w * .6, y - h * .5, bx + sw, y - h); ctx.quadraticCurveTo(bx + w * .6, y - h * .5, bx + w, y + 1); ctx.closePath(); ctx.fill();
    }
  }
  for (i = 0; i < fpunch.length; i++) { // Licht-Streak entlang der Schlagbahn
    var p = fpunch[i], f = p.t / p.pd; if (f >= 1) continue;
    var e = f < .3 ? easeOut(f / .3) : 1 - (f - .3) / .7, a = p.a, L0 = min(p.r * .42, p.big ? 38 : 30) * 1.4, ox = P.x + cos(a) * 4, oy = P.y - 3 + sin(a) * 4;
    ctx.lineCap = 'round';
    ctx.globalAlpha = .35 * e; ctx.strokeStyle = '#ff9a2a'; ctx.lineWidth = p.big ? 5 : 3.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + cos(a) * L0 * e, oy + sin(a) * L0 * e); ctx.stroke();
    ctx.globalAlpha = .85 * e; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ox + cos(a) * L0 * .2, oy + sin(a) * L0 * .2); ctx.lineTo(ox + cos(a) * L0 * e * 1.1, oy + sin(a) * L0 * e * 1.1); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  ctx.globalAlpha = 1;
}
/* weicher Schockwellen-Kegel: vorgerendert (einmal), additiv gezeichnet; Ursprung links-mittig, zeigt nach +x */
var FCONE = {}, RTEX = {};
function fistConeTex(big) {
  var key = big ? 'b' : 'n'; if (FCONE[key]) return FCONE[key];
  var R = 96, half = (big ? 1.66 : 1.4) / 2 + .16, H = Math.ceil(2 * R * Math.sin(half)) + 4, c = mk(R, H), g = c.getContext('2d'), im = g.createImageData(R, H), d = im.data, cy0 = H / 2, x, y;
  function ss(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  for (y = 0; y < H; y++) for (x = 0; x < R; x++) {
    var dx = x + .5, dy = y + .5 - cy0, r = sqrt(dx * dx + dy * dy) / R; if (r >= 1) continue;
    var th = atan2(dy, dx), u = abs(th) / half; if (u >= 1) continue;
    var ang = ss(1, .45, u), fr = Math.exp(-Math.pow((r - .84) / .085, 2)), body = ss(.1, .78, r) * .38;
    var stk = .7 + .3 * Math.sin(th * 41 + Math.sin(th * 13) * 2.2), A = (fr * .95 + body * stk) * ang * (1 - ss(.94, 1, r));
    if (A <= .003) continue;
    var i4 = (y * R + x) * 4, w = fr * ang;
    d[i4] = 255; d[i4 + 1] = round(150 + 100 * w); d[i4 + 2] = round(45 + 190 * w * w); d[i4 + 3] = round(min(1, A) * 255);
  }
  g.putImageData(im, 0, 0);
  return (FCONE[key] = { c: c, R: R, H: H });
}
function ringTex(k) { // weicher Ring (radialer Verlauf, keine harten Kanten)
  if (RTEX[k]) return RTEX[k];
  var c = mk(128, 128), g = c.getContext('2d'), C = COL[k] || COL.wh, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  var cs = function (a) { return 'rgba(' + C[0] + ',' + C[1] + ',' + C[2] + ',' + a + ')'; };
  gr.addColorStop(0, cs(0)); gr.addColorStop(.5, cs(0)); gr.addColorStop(.72, cs(.3)); gr.addColorStop(.85, cs(.75)); gr.addColorStop(.9, 'rgba(255,255,255,.35)'); gr.addColorStop(.95, cs(.3)); gr.addColorStop(1, cs(0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (RTEX[k] = c);
}
function drawFistFx() { if (R3) { fist3Fx(); return; } // Lichtpass (additiv): Schockwellen-Kegel, Staubring, Gravitationsfeld
  var lg = urekLunge(), lx = lg ? lg[0] : 0, ly0 = lg ? lg[1] : 0;
  for (var i = 0; i < fpunch.length; i++) {
    var p = fpunch[i], f = p.t / p.d, a = p.a, T = fistConeTex(p.big);
    var gr = easeOut(min(1, f * 1.7)), R = p.r * (.42 + .66 * gr), env = f < .1 ? f / .1 : Math.pow(max(0, 1 - (f - .1) / .9), 1.6);
    var ox = P.x + lx + cos(a) * 3, oy = P.y + ly0 + sin(a) * 3, s = R / T.R;
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
    ctx.globalAlpha = .3 * env; ctx.drawImage(T.c, 0, -T.H * s * .4, T.R * s * .78, T.H * s * .8);   // Nachzieh-Echo (Bewegungsunschärfe)
    ctx.globalAlpha = (p.big ? 1 : .82) * env; ctx.drawImage(T.c, 0, -T.H * s / 2, T.R * s, T.H * s);
    if (p.crit || p.big) { ctx.globalAlpha = .3 * env; ctx.drawImage(T.c, 0, -T.H * s * .56, T.R * s * 1.1, T.H * s * 1.12); }
    ctx.restore();
    var fx = P.x + cos(a) * p.r * .8, fy = P.y + sin(a) * p.r * .8;
    var tip = min(1, f * 4) * 1, tx = P.x + cos(a) * p.r * .3 * tip, ty = P.y + sin(a) * p.r * .3 * tip;
    glowAt('au', tx, ty, (p.big ? 14 : 10), .5 * env); glowAt('wh', tx, ty, p.big ? 7 : 4, .9 * env);
    if (f > .06 && f < .41) { // Staubring an der Front (flache Ellipse) · Runde 15: ~35 % Deckkraft, läuft 2,5× schneller durch
      var q = (f - .06) / .35, rr0 = (8 + 24 * easeOut(q)) * (p.big ? 1.4 : 1), ra = .22 * (1 - q) * (p.hit ? 1 : .6);
      ctx.globalAlpha = ra; ctx.drawImage(ringTex('am'), fx - rr0, fy - rr0 * .55, rr0 * 2, rr0 * 1.1);
    }
    if (p.hit && f < .12) glowAt(p.crit ? 'wh' : 'au', fx, fy, (p.big ? 24 : 15) * (1 + f), .2 * (1 - f / .12));
  }
  var g = G.grav;
  if (g) {
    var k = g.t / g.d, t = realT;
    ctx.save(); ctx.translate(g.x, g.y); ctx.scale(1, .6);
    for (var j = 0; j < 4; j++) {
      var ph = ((t * 1.4 + j / 4) % 1), rr2 = g.R * (1 - ph);
      ctx.globalAlpha = .55 * ph; ctx.strokeStyle = cstr(j % 2 ? 'vi' : 'vx', 1); ctx.lineWidth = 2 + 2 * ph;
      ctx.beginPath(); ctx.arc(0, 0, rr2, t * 3 + j, t * 3 + j + TAU * .75); ctx.stroke();
    }
    ctx.restore();
    glowAt('vi', g.x, g.y, g.R * (.6 + .4 * k), .45); glowAt('wh', g.x, g.y, 6 + 10 * k, .7);
  }
  drawUrekFireLight();
  drawFlutKnuckles();
  ctx.globalAlpha = 1;
}
function drawFistScreenFx() { if (R3) return; // Bildschirmraum: weiche Schockringe (Finisher/Krit, Ulti-Einschläge)
  if (!sshock.length) return;
  var z = 1 + zoomP * .1;
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  for (var i = 0; i < sshock.length; i++) {
    var s = sshock[i], f = s.t / s.d, R = s.R * (.15 + .85 * easeOut(f)), sx = VW / 2 + (s.x - camX - VW / 2) * z, sy = VH / 2 + (s.y - camY - VH / 2) * z;
    ctx.globalAlpha = .55 * (s.a || 1) * Math.pow(1 - f, 1.4); ctx.drawImage(ringTex(s.c), sx - R, sy - R, R * 2, R * 2);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}
function drawGravDark() {
  var g = G.grav; if (!g) return;
  var k = min(1, g.t / .25);
  ctx.globalAlpha = .55 * k; ctx.fillStyle = '#0a0018'; ctx.beginPath(); ctx.ellipse(g.x, g.y, g.R * .55, g.R * .33, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .8 * k; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 9 + 6 * (g.t / g.d), 5 + 4 * (g.t / g.d), 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}

/* ======================= Urek: Ulti „Leuchtturm-Sturz" → Phase 2 „Inferno-Faust" ======================= */
/* Runde 11: Zwei-Phasen-Ulti. Phase 1 = Leuchtturm-Sturz (Energiekugel-Einschlag), Phase 2 = Inferno-Faust: Urek holt aus, die Faust
   entzündet sich, dann rast eine riesige Feuerfaust-Walze Richtung Cursor (Touch: Auto-Ziel) – Schaden entlang der Bahn, Brand,
   brennender Boden, kolossale Explosion am Ende. Boss-Bonus: insgesamt höchstens 25 % (Phase 1: 10 %, Phase 2: 15 %) je Boss und Einsatz (Runde 12, vorher 8 % + 10 %). */
var URK_TIERS = [
  { n: 'LEUCHTTURM-STURZ', sub: 'UREK · DAS LEUCHTFEUER FÄLLT', hud: 'LEUCHTTURM', dmg: 1, R: 1, orbs: 0, grav: false, cA: 'au', cB: 'vi', hx: '#ffc21a',
    n2: 'INFERNO-FAUST', s2: 'PHASE 2 · DIE FAUST BRENNT', fL: 300, fW: 30, fE: 95, fD: 1 },
  { n: 'LEUCHTTURM-STURZ II', sub: 'DOPPELFEUER · SECHS SPLITTER', hud: 'LEUCHTTURM II', dmg: 1.6, R: 1.25, orbs: 6, grav: false, cA: 'au', cB: 'cy', hx: '#ffd84a',
    n2: 'INFERNO-FAUST II', s2: 'PHASE 2 · DOPPELTE GLUT', fL: 360, fW: 38, fE: 120, fD: 1.6 },
  { n: 'LEUCHTTURM: SUPERNOVA', sub: 'DER SCHACHT DES LICHTS', hud: 'SUPERNOVA', dmg: 2.4, R: 1.5, orbs: 12, grav: true, cA: 'vi', cB: 'au', hx: '#b45aff',
    n2: 'INFERNO-FAUST: WELTENBRAND', s2: 'PHASE 2 · ALLES BRENNT', fL: 430, fW: 48, fE: 150, fD: 2.4 }
];
var UK_IN = .45, UK_UP = 1.1, UK_DN = 1.2, UK_P2 = 2.0, FF_WIND = .78, FF_TRAV = .55, URK_BON_A = .10 / .25, URK_BON_B = .15 / .25; // Runde 12: 10 % + 15 % = 25 %
function startUrekUlt(tr) {
  var U = URK_TIERS[tr];
  ult = { urek: true, t: 0, tier: tr, tg: [], idx: 0, boom: false, sx: P.x, sy: P.y, lx: P.x, ly: P.y, orbs: [], snd: false, ff: null,
    o: { tier: tr, rc: false, pal: { cA: U.cA, cB: U.cB, c1: 'au', c2: 'vi', d: 'pu', hx: U.hx }, tin: UK_IN, aoe: 1 },
    T: { tEnd: UK_UP, tBoom: UK_DN, tDone: UK_P2 + FF_WIND + FF_TRAV + 1.05 + tr * .2 } };
  cuts.length = 0;
  sfx(hasSfx('lighthouse') ? 'lighthouse' : 'ultCharge', hasSfx('lighthouse') ? 0 : tr); addTrauma(.35); punch(.35 + tr * .1, .5 + tr * .2, tr * .3, .3);
  if (tr === 2) { flashC = max(flashC, .3); flashCK = 'vi'; }
}
function urekLift() {
  var t = ult.t;
  if (t < UK_IN) return 0;
  if (t < UK_UP) return easeOut((t - UK_IN) / (UK_UP - UK_IN)) * 44;
  if (t < UK_DN) return 44 * (1 - (t - UK_UP) / (UK_DN - UK_UP));
  return 0;
}
function urekDark() { // Abdunkeln: Phase 1 wie gehabt, Phase 2 wieder dunkel beim Ausholen, hell nach der Explosion
  var t = ult.t, F = ult.ff;
  if (!ult.boom) return min(.6, t * 2.5);
  if (!F) return max(0, .6 - (t - UK_DN) * 1.6);
  var q = t - F.t0;
  if (!F.boom) return min(.62, q * 1.4);
  return max(0, .62 - (t - F.tb) * 1.3);
}
function urekOrbR() { var U = URK_TIERS[ult.tier]; return lerp(3, 17 * U.R, easeOut(clamp((ult.t - UK_IN) / (UK_UP - UK_IN), 0, 1))); }
function urekAim() { // Desktop: Cursor; Touch/ohne Maus: Boss im Bild → dichteste Gruppe → aktuelle Blickrichtung
  if (mouse.has && !TOUCH) return atan2(mouse.y - VH / 2, mouse.x - VW / 2);
  var best = null, bs = -1, R = max(PVW, PVH) * .6;
  query(P.x, P.y, R, function (e) { if (e.boss && (!best || !best.boss)) { best = e; bs = 1e9; } });
  if (!best) for (var i = 0; i < 9; i++) { var c = randomEnemyNear(R); if (!c) continue; var n = query(c.x, c.y, 60, function () {}); if (n > bs) { bs = n; best = c; } }
  return best ? atan2(best.y - P.y, best.x - P.x) : P.aim;
}
function updateUrekUlt(dt) {
  ult.t += dt;
  var U = URK_TIERS[ult.tier], t = ult.t, R0 = 140 * ST.area * U.R;
  if (t > UK_IN && t < UK_DN) {
    if (rnd() < .9) { var a = rnd() * TAU, r = rr(30, 70); part(P.x + cos(a) * r, P.y - urekLift() - 24 + sin(a) * r * .6, -cos(a) * r * 2.4, -sin(a) * r * 1.5, .35, rnd() < .5 ? 'au' : U.cB, 1, 1, 0); }
    if (U.grav) query(P.x, P.y, R0 * 1.3, function (e, dx, dy) { if (e.boss) return; var d = sqrt(dx * dx + dy * dy) || 1; e.x -= dx / d * min(d - 8, 140 * dt); e.y -= dy / d * min(d - 8, 140 * dt); });
  }
  if (!ult.snd && t >= UK_DN - .05) { ult.snd = true; if (hasSfx('lighthouse')) sfx('lighthouse', 1); }
  if (!ult.boom && t >= UK_DN) {
    ult.boom = true; ult.tb = t; SRC = 'ulti';
    var base = (380 + 30 * G.level) * U.dmg;
    query(P.x, P.y, R0, function (e, dx, dy) { var d = sqrt(dx * dx + dy * dy), fall = 1 - .35 * clamp(d / R0, 0, 1); roll(base * fall, .25, 1); hitEnemy(e, rD, rC, atan2(dy, dx), 460, true); if (e.boss || e.elite) ultBossBonus(e, URK_BON_A, 'a'); });
    for (var i = 0; i < U.orbs; i++) { var oa = rnd() * TAU, od = rr(.45, 1.5) * R0; ult.orbs.push({ x: P.x + cos(oa) * od, y: P.y + sin(oa) * od * .7, t: .12 + i * .045, done: false }); }
    ebul.length = 0;
    if (!hasSfx('lighthouse')) sfx('ultBoom', ult.tier);
    flashC = .4; flashCK = U.cA; addTrauma(1); trauma = 1; punch(1.2 + ult.tier * .2, 1.4 + ult.tier * .3, 1.2 + ult.tier * .3, 2);
    flashD = .6; flashDK = 1; slowMo = .6 + ult.tier * .2;
    ultImpact(P.x, P.y, R0 * 2.4, 'au', ult.tier); // Runde 14: Hitstop + Blitz + EIN Ring + Bass statt Partikel-Feuerwerk
    part(P.x, P.y, 0, 0, .4, 'au', R0 * 1.1, 3); burst(P.x, P.y, MOB ? 14 : 24, 'au', 300, .7, 2);
    groundCrack(P.x, P.y, R0 * .9, 10 + ult.tier * 3, U.hx);
    skyBolts(P.x, P.y, 1 + ult.tier, 'au');
  }
  if (ult.boom) {
    for (var j = 0; j < ult.orbs.length; j++) {
      var O = ult.orbs[j]; if (O.done || t - ult.tb < O.t) continue;
      O.done = true; var orr = 42 * ST.area * U.R, ob = (380 + 30 * G.level) * U.dmg * .5; SRC = 'ulti';
      query(O.x, O.y, orr, function (e, dx, dy) { roll(ob, .2, .5); hitEnemy(e, rD, rC, atan2(dy, dx), 300, true); if (e.boss || e.elite) ultBossBonus(e, URK_BON_A, 'a'); });
      ring(O.x, O.y, orr, 'au', .35); part(O.x, O.y, 0, 0, .25, U.cB, orr * 2, 3); burst(O.x, O.y, 5, 'au', 160, .35, 2); if (j % 2 === 0) skyBolts(O.x, O.y, 1, U.cB === 'cy' ? 'ic' : 'vi');
      addTrauma(.2); sfx1('boom', true);
    }
  }
  if (t >= UK_P2) updateFireFist(dt, U);
  updateUrekFire(dt);
  if (t >= ult.T.tDone) { ult = null; P.inv = max(P.inv, 1); P.mv = false; say('ult'); }
}
/* ---- Phase 2: Inferno-Faust ---- */
function updateFireFist(dt, U) {
  var t = ult.t, F = ult.ff, tr = ult.tier, i;
  if (!F) {
    F = ult.ff = { t0: t, a: urekAim(), fired: false, boom: false, hit: {}, hx: P.x, hy: P.y, lastP: 0, L: U.fL * ST.area, W: U.fW * ST.area, E: U.fE * ST.area,
      dmg: (300 + 26 * G.level) * U.fD, tb: 0 };
    P.fl = cos(F.a) < 0;
    sfx(hasSfx('fireFistCharge') ? 'fireFistCharge' : 'ultCharge', 0); addTrauma(.3); punch(.3 + tr * .1, .4 + tr * .15, .2, .3);
    ultPop([TX('Urek entfacht die Inferno-Faust!'), TX('Urek entfacht die doppelte Glut!'), TX('Urek entfesselt den Weltenbrand!')][tr] || TX('Urek entfacht die Inferno-Faust!'), 'or');
  }
  var q = t - F.t0;
  if (!F.fired) {
    if (mouse.has && !TOUCH) F.a = urekAim(); // Desktop: während des Ausholens dem Cursor folgen
    P.fl = cos(F.a) < 0;
    var fpx = P.x - cos(F.a) * 6 + 4, fpy = apuDrawY() - 2;
    var nE = MOB ? 2 : 4; // Glut wird in die Faust gesogen
    for (i = 0; i < nE; i++) { var ea = rnd() * TAU, er = rr(26, 70); part(fpx + cos(ea) * er, fpy + sin(ea) * er * .7, -cos(ea) * er * 3, -sin(ea) * er * 2.1, .3, rnd() < .5 ? 'or' : 'ye', 1, 1, 0); }
    if (rnd() < .5) part(fpx + rr(-3, 3), fpy, rr(-15, 15), rr(-70, -30), rr(.3, .5), rnd() < .6 ? 'or' : 'rd', 2, 0, 1, -40);
    if (q > FF_WIND * .55) addTrauma(dt * .9);
    if (q >= FF_WIND) {
      F.fired = true; F.tf = t; F.sx = P.x + cos(F.a) * 10; F.sy = P.y + sin(F.a) * 10; F.hx = F.sx; F.hy = F.sy;
      var vx = abs(cos(F.a)) > .01 ? PVW * .36 / abs(cos(F.a)) : 1e9, vy = abs(sin(F.a)) > .01 ? PVH * .3 / abs(sin(F.a)) : 1e9;
      F.L = clamp(min(F.L, vx, vy) - 10, 120, F.L); // Explosion bleibt im Bild (Mobil-Hochformat: kürzere Bahn)
      sfx(hasSfx('fireFist') ? 'fireFist' : 'ultBoom', 0);
      flashC = max(flashC, .35); flashCK = 'or'; addTrauma(.7); punch(.7 + tr * .15, 1 + tr * .2, .6, .8);
      sshock.push({ x: F.sx, y: F.sy, t: 0, d: .4, R: 110, c: 'or' });
      for (i = 0; i < 14; i++) { var ba = F.a + PI + rr(-.9, .9), bv = rr(80, 200); part(F.sx, F.sy, cos(ba) * bv, sin(ba) * bv, rr(.3, .55), rnd() < .5 ? 'or' : 'ye', 2, 1, 3); }
    }
    return;
  }
  if (!F.boom) {
    var k = clamp((t - F.tf) / FF_TRAV, 0, 1), pk = 1 - Math.pow(1 - k, 1.5), px = F.hx, py = F.hy;
    F.hx = F.sx + cos(F.a) * F.L * pk; F.hy = F.sy + sin(F.a) * F.L * pk;
    SRC = 'ulti';
    var mx = (px + F.hx) / 2, my = (py + F.hy) / 2, seg = sqrt((F.hx - px) * (F.hx - px) + (F.hy - py) * (F.hy - py));
    query(mx, my, F.W + seg / 2 + 6, function (e, dx, dy) { // Bahn: jeder Gegner einmal
      if (F.hit[e.id]) return;
      var ux = e.x - px, uy = e.y - py, ca = cos(F.a), sa = sin(F.a), along = ux * ca + uy * sa, perp = abs(-ux * sa + uy * ca);
      if (along < -F.W * .6 || along > seg + F.W * .6 || perp > F.W + e.r) return;
      F.hit[e.id] = 1;
      roll(F.dmg * .6, .25, .8); hitEnemy(e, rD, rC, F.a + (-ux * sa + uy * ca > 0 ? .5 : -.5), 380, true);
      urekBurn(e, F.dmg * .035, 3 + tr);
      if (e.boss || e.elite) ultBossBonus(e, URK_BON_B, 'b');
    });
    // brennender Boden + Flammen/Glut entlang der Bahn
    var trav = F.L * pk, step = MOB ? 34 : 24;
    while (F.lastP + step <= trav) { F.lastP += step; addFireGround(F.sx + cos(F.a) * F.lastP + rr(-6, 6), F.sy + sin(F.a) * F.lastP + rr(-6, 6), F.W * rr(.6, .85), 3.2 + tr * .6); }
    var nf = MOB ? 4 : 8;
    for (i = 0; i < nf; i++) {
      var pa = F.a + PI + rr(-.7, .7), pv = rr(60, 220), off = rr(-1, 1) * F.W * .8;
      part(F.hx - sin(F.a) * off, F.hy + cos(F.a) * off, cos(pa) * pv, sin(pa) * pv - 30, rr(.25, .55), rnd() < .45 ? 'or' : rnd() < .5 ? 'rd' : 'ye', rnd() < .4 ? 2 : 1, rnd() < .5 ? 1 : 0, 2.5, -60);
    }
    if (rnd() < .5) part(F.hx, F.hy, 0, 0, .18, 'or', F.W * 2.2, 3);
    addTrauma(dt * 1.6);
    if (k >= 1) fireFistBoom(F, U, tr);
  }
}
function fireFistBoom(F, U, tr) {
  F.boom = true; F.tb = ult.t; SRC = 'ulti';
  var x = F.hx, y = F.hy, E = F.E, i;
  query(x, y, E, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy), fall = 1 - .4 * clamp(d / E, 0, 1);
    roll(F.dmg * 1.5 * fall, .3, 1); hitEnemy(e, rD, rC, atan2(dy, dx), 520, true);
    urekBurn(e, F.dmg * .045, 4 + tr);
    if (e.boss || e.elite) ultBossBonus(e, URK_BON_B, 'b');
  });
  sfx(hasSfx('fireFist') ? 'fireFist' : 'ultBoom', 1);
  flashC = .45; flashCK = 'or'; addTrauma(1); trauma = 1; punch(1.3 + tr * .2, 1.6 + tr * .3, 1.3 + tr * .3, 2.2);
  slowMo = .45 + tr * .15;
  ultImpact(x, y, E * 3, 'or', tr); // Runde 14: Hitstop + Blitz + EIN Ring + Bass
  part(x, y, 0, 0, .45, 'or', E * 1.2, 3);
  burst(x, y, MOB ? 14 : 26, 'or', 320, .8, 2);
  for (i = 0; i < (MOB ? 4 : 8); i++) { var da = rnd() * TAU, dv = rr(120, 300); part(x, y, cos(da) * dv, sin(da) * dv - 120, rr(.5, .9), rnd() < .5 ? 'or' : 'ax', 2, 0, 1, 380); } // Trümmer
  groundCrack(x, y, E * .9, 10 + tr * 3, '#ff6a10');
  for (i = 0; i < 5 + tr * 2; i++) { var ga = rnd() * TAU, gd = rr(.2, .9) * E; addFireGround(x + cos(ga) * gd, y + sin(ga) * gd * .7, E * rr(.22, .34), 3.6 + tr * .6); }
}
/* ---- Brand (DoT) + brennender Boden ---- */
function urekBurn(e, dps, dur) {
  if (e.dead) return;
  if (!(e.brn > 0) || burnL.indexOf(e) < 0) { if (burnL.length >= 160) return; if (burnL.indexOf(e) < 0) burnL.push(e); e.brnK = .3; }
  e.brn = max(e.brn || 0, dur); e.brnD = max(e.brnD || 0, dps);
}
function addFireGround(x, y, r, d) {
  if (ffire.length >= (MOB ? 16 : 28)) ffire.shift();
  ffire.push({ x: x, y: y, r: r, t: 0, d: d, tk: rr(0, .3), ph: rnd() * TAU });
}
function updateUrekFire(dt) {
  var i, os = SRC;
  for (i = ffire.length - 1; i >= 0; i--) {
    var f = ffire[i]; f.t += dt; f.tk -= dt;
    if (f.t >= f.d) { ffire.splice(i, 1); continue; }
    if (f.tk <= 0) { f.tk = .35; var dmb = (60 + 6 * G.level); query(f.x, f.y, f.r, function (e) { urekBurn(e, dmb * .25, 2); }); }
    if (rnd() < (MOB ? .12 : .25) * QG) part(f.x + rr(-f.r, f.r) * .6, f.y + rr(-f.r, f.r) * .35, rr(-8, 8), rr(-50, -25), rr(.3, .6), rnd() < .6 ? 'or' : 'rd', rnd() < .3 ? 2 : 1, 0, 1, -30);
  }
  if (!burnL.length) return;
  SRC = 'ulti'; var snd = false;
  for (i = burnL.length - 1; i >= 0; i--) {
    var e = burnL[i];
    if (e.dead || !(e.brn > 0)) { e.brn = 0; burnL[i] = burnL[burnL.length - 1]; burnL.pop(); continue; }
    e.brn -= dt; e.brnK -= dt;
    if (e.brnK <= 0) {
      e.brnK = .3; var bd = max(1, round(e.brnD * .3 * rr(.9, 1.1))); hitEnemy(e, bd, false, 0, 0, false); snd = true;
      part(e.x + rr(-3, 3), e.y - e.r * .5, rr(-10, 10), rr(-60, -30), rr(.25, .45), rnd() < .6 ? 'or' : 'ye', 1, 0, 1, -30);
    }
  }
  if (snd && hasSfx('burnTick') && rnd() < .35) sfx('burnTick');
  SRC = os;
}
function drawUrekFireDark() { // normaler Pass: verkohlter Boden unter den Flammen
  if (!ffire.length) return;
  ctx.fillStyle = '#140600';
  for (var i = 0; i < ffire.length; i++) { var f = ffire[i], k = min(1, f.t / .15) * min(1, (f.d - f.t) / .8); ctx.globalAlpha = .45 * k; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 1.05, f.r * .6, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawUrekFireLight() { // Lichtpass: Glut am Boden, brennende Gegner
  var t = realT, i;
  for (i = 0; i < ffire.length; i++) {
    var f = ffire[i], k = min(1, f.t / .15) * min(1, (f.d - f.t) / .8), fl = .8 + .2 * sin(t * 13 + f.ph) + .1 * sin(t * 29 + f.ph * 2);
    glowW('rd', f.x, f.y, f.r * 1.35 * fl, .45 * k); glowW('or', f.x, f.y - 2, f.r * .85 * fl, .55 * k);
    if (QG > .7) glowW('ye', f.x + sin(t * 7 + f.ph) * 3, f.y - 4, f.r * .35 * fl, .5 * k);
  }
  var nb = 0, cap = MOB ? 30 : 60;
  for (i = 0; i < burnL.length && nb < cap; i++) { var e = burnL[i]; if (e.dead || !(e.brn > 0)) continue; nb++; glowW('or', e.x, e.y - e.r * .4, e.r * 2.2 + 4, .4 + .15 * sin(t * 17 + i)); }
}
function drawUrekUltCin() {
  var U = URK_TIERS[ult.tier];
  drawCutIn(ult.t / (UK_IN + .05), charImg('back'), U.n, U.sub, U.cA, U.cB, ult.tier === 2 ? '#ffffff' : '#ffe680', U.hx, U.hx);
  // Runde 14: kein zweites Cut-in mehr für Phase 2 – stattdessen kleines Pop-up (ultPop in updateFireFist)
}
function drawUrekUltLight() { if (R3) { urekUlt3(); return; } // Energiekugel über Urek, Leuchtturm-Strahlen, Sturz; Phase 2: Feuerfaust
  if (!ult || !ult.urek) return;
  var U = URK_TIERS[ult.tier], t = ult.t, rt = realT;
  if (!ult.boom && t > UK_IN) {
    var r = urekOrbR(), oy = apuDrawY() - 14 * pScale() - r - 4;
    if (t > UK_UP) oy = lerp(oy, P.y, (t - UK_UP) / (UK_DN - UK_UP));
    for (var b = 0; b < 2 + ult.tier; b++) { // rotierende Leuchtturm-Strahlen
      var ba = rt * 2.2 + b * TAU / (2 + ult.tier), L = 220;
      ctx.globalAlpha = .18; ctx.fillStyle = cstr(b % 2 ? U.cB : 'au', 1);
      ctx.beginPath(); ctx.moveTo(P.x, oy); ctx.lineTo(P.x + cos(ba - .09) * L, oy + sin(ba - .09) * L * .6); ctx.lineTo(P.x + cos(ba + .09) * L, oy + sin(ba + .09) * L * .6); ctx.closePath(); ctx.fill();
    }
    glowAt('au', P.x, oy, r * 3.2, .8); glowAt(U.cB, P.x, oy, r * 2, .6); glowAt('wh', P.x, oy, r * 1.1, 1);
    ctx.globalAlpha = .9; ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.x, oy, r, rt * 6, rt * 6 + TAU * .7); ctx.stroke();
    if (U.grav) { ctx.globalAlpha = .5; ctx.strokeStyle = cstr('vi', 1); ctx.lineWidth = 2; for (var q = 0; q < 3; q++) { var ph = (rt * 1.6 + q / 3) % 1; ctx.beginPath(); ctx.ellipse(P.x, P.y, 140 * (1 - ph), 84 * (1 - ph), 0, 0, TAU); ctx.stroke(); } }
  }
  if (ult.boom) {
    var p = (t - ult.tb) / .6, R0 = 140 * ST.area * U.R;
    if (p < 1) {
      var rr2 = R0 * easeOut(p);
      ctx.globalAlpha = .6 * (1 - p); ctx.strokeStyle = cstr('au', 1); ctx.lineWidth = 22 * (1 - p) + 2; ctx.beginPath(); ctx.arc(P.x, P.y, rr2, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, rr2, 0, TAU); ctx.stroke();
      var hp = max(0, 1 - p * 2.2); if (hp > 0) { ctx.globalAlpha = .7 * hp; ctx.fillStyle = cstr('au', 1); ctx.fillRect(P.x - 24 * hp, camY - 10, 48 * hp, P.y - camY + 10); }
    }
    for (var j = 0; j < ult.orbs.length; j++) { var O = ult.orbs[j]; if (O.done) continue; var k = clamp(1 - (O.t - (t - ult.tb)) / .2, 0, 1); if (k <= 0) continue; glowAt('au', O.x, O.y - (1 - k) * 120, 10, .9); glowAt('wh', O.x, O.y - (1 - k) * 120, 4, 1); }
  }
  if (ult.ff) drawFireFistLight(ult.ff, rt);
  ctx.globalAlpha = 1;
}
function drawFireFistLight(F, rt) {
  var t = ult.t, q = t - F.t0, i, ca = cos(F.a), sa = sin(F.a);
  if (!F.fired) { // Ausholen: Faust entzündet sich, Hitzeflimmern
    var ig = easeOut(min(1, q / FF_WIND)), fx = P.x - ca * 6 + 4, fy = apuDrawY() - 2, fl = .85 + .15 * sin(rt * 31);
    glowAt('rd', fx, fy, (14 + 46 * ig) * fl, .55 * ig); glowAt('or', fx, fy, (8 + 26 * ig) * fl, .8 * ig); glowAt('ye', fx, fy, (4 + 10 * ig) * fl, .9 * ig); glowAt('wh', fx, fy, 3 + 4 * ig, ig);
    drawFlameTongues(fx, fy, -PI / 2, 6 + 16 * ig, ig, rt, 7);
    drawHeatShimmer(fx, fy - 18, 26 + 30 * ig, .1 * ig, rt);
    return;
  }
  var k = F.boom ? 1 : clamp((t - F.tf) / FF_TRAV, 0, 1), hx = F.hx, hy = F.hy, W = F.W;
  var fade = F.boom ? max(0, 1 - (t - F.tb) / .7) : 1, dist = sqrt((hx - F.sx) * (hx - F.sx) + (hy - F.sy) * (hy - F.sy));
  if (fade > 0) { // tosende Flammenspur (Glows entlang der Bahn, zum Kopf hin dichter/heller)
    var st = MOB ? 22 : 15, n = floor(dist / st);
    for (i = 0; i <= n; i++) { // unruhige Flammenballen: Größe, Versatz und Helligkeit flackern je Segment
      var d0 = i * st, rel = dist > 0 ? d0 / dist : 1, hh = (Math.sin(i * 12.9898) * 43758.5453) % 1, wob = sin(rt * 17 + i * 2.3 + hh * 6);
      var w = W * (.4 + .6 * rel) * (.65 + .5 * abs(hh) + .2 * wob), po = wob * W * .28, x = F.sx + ca * d0 - sa * po, y = F.sy + sa * d0 + ca * po - (1 - rel) * W * .25;
      var al = (.08 + .5 * Math.pow(rel, 1.4)) * fade;
      glowW('rd', x, y, w * 1.4, al * .8); glowW(abs(hh) > .5 ? 'or' : 'ax', x, y, w * .85, al * (.8 + .4 * abs(wob)));
      if (rel > .5 && QG > .7 && (i & 1)) glowW('ye', x, y, w * .4, .5 * rel * fade);
    }
    if (!F.boom) for (i = 0; i < (MOB ? 3 : 6); i++) { var dd = dist * (.25 + i * .12); drawFlameTongues(F.sx + ca * dd, F.sy + sa * dd, F.a + PI - .5 + (i & 1), W * (.5 + i * .12), .6 * fade, rt + i, 3, W * .3); }
    drawHeatShimmer(hx - ca * W, hy - sa * W - W * .4, W * 1.6, .12 * fade, rt);
  }
  if (!F.boom) { // riesige Faust an der Spitze
    var u = W / 18;
    glowW('rd', hx, hy, W * 2.6, .55); glowW('or', hx, hy, W * 1.7, .75); glowW('ye', hx, hy, W * .9, .7);
    drawFlameTongues(hx, hy, F.a + PI, W * 1.5, 1, rt, MOB ? 9 : 14, W * .75);
    ctx.globalCompositeOperation = 'source-over'; drawFlameFist(hx, hy, F.a, u, rt); ctx.globalCompositeOperation = 'lighter';
    glowW('wh', hx + ca * 8 * u, hy + sa * 8 * u, W * .55, .55);
  } else { // kolossale Explosion
    var e = (t - F.tb), E = F.E;
    if (e < 1.1) {
      var g1 = easeOut(min(1, e / .35)), f1 = max(0, 1 - e / 1.1);
      glowW('wh', F.hx, F.hy, E * .6 * (1 - g1 * .5), max(0, 1 - e / .25));
      glowW('ye', F.hx, F.hy, E * (.5 + .5 * g1), .9 * f1); glowW('or', F.hx, F.hy, E * (.8 + .7 * g1), .85 * f1); glowW('rd', F.hx, F.hy, E * (1.2 + .9 * g1), .6 * f1);
      for (i = 0; i < 5; i++) { var ra = i * TAU / 5 + F.tb, rd0 = E * .45 * g1; glowW('or', F.hx + cos(ra) * rd0, F.hy + sin(ra) * rd0 * .6 - e * 40, E * .45 * f1, .5 * f1); } // Feuerball-Wulste
      ctx.globalAlpha = .7 * f1; ctx.drawImage(ringTex('or'), F.hx - E * 1.25 * g1, F.hy - E * .75 * g1, E * 2.5 * g1, E * 1.5 * g1);
      var cH = 180 * g1; ctx.globalAlpha = .35 * f1; ctx.fillStyle = cstr('or', 1); ctx.fillRect(F.hx - E * .18 * f1, F.hy - cH, E * .36 * f1, cH); // Feuersäule
    }
  }
}
function drawFlameTongues(x, y, dir, len, a, rt, n, spread) { // flackernde Flammenzungen (additiv)
  spread = spread || len * .35;
  for (var i = 0; i < n; i++) {
    var h = (i * 0.618) % 1, off = (h - .5) * 2 * spread, ph = rt * (9 + h * 7) + i * 2.1, L = len * (.55 + .45 * abs(sin(ph))) * (1 - abs(h - .5) * .8);
    var nx = -sin(dir), ny = cos(dir), bx = x + nx * off, by = y + ny * off, tx = bx + cos(dir) * L + nx * sin(ph * 1.3) * L * .25, ty = by + sin(dir) * L + ny * sin(ph * 1.3) * L * .25 - L * .15;
    var w = max(2, spread * .35 * (1 - abs(h - .5)));
    ctx.globalAlpha = .55 * a; ctx.fillStyle = i % 3 === 0 ? '#ff3a10' : i % 3 === 1 ? '#ff8a20' : '#ffd040';
    ctx.beginPath(); ctx.moveTo(bx + nx * w, by + ny * w); ctx.quadraticCurveTo(bx + cos(dir) * L * .5 + nx * w * 1.2, by + sin(dir) * L * .5 + ny * w * 1.2, tx, ty);
    ctx.quadraticCurveTo(bx + cos(dir) * L * .5 - nx * w * 1.2, by + sin(dir) * L * .5 - ny * w * 1.2, bx - nx * w, by - ny * w); ctx.closePath(); ctx.fill();
  }
}
function drawHeatShimmer(x, y, w, a, rt) { // angedeutetes Hitzeflimmern: dünne, wellige Schlieren
  if (a <= .01 || QG < .6) return;
  ctx.strokeStyle = '#ffd8b0'; ctx.lineWidth = 1;
  for (var i = 0; i < 4; i++) {
    var yy = y - i * 6 - (rt * 30 % 6); ctx.globalAlpha = a * (1 - i / 4); ctx.beginPath();
    for (var s = 0; s <= 8; s++) { var xx = x - w / 2 + s * w / 8, oy = sin(rt * 14 + s * 1.3 + i * 2) * 2; if (s) ctx.lineTo(xx, yy + oy); else ctx.moveTo(xx, yy + oy); }
    ctx.stroke();
  }
}
function drawFlameFist(x, y, a, u, rt) { // eigene Silhouette: geballte Riesenfaust (Draufsicht, Knöchel voraus) aus glühender Lava
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(u, u);
  var jit = sin(rt * 40) * .4;
  ctx.globalAlpha = 1;
  // Unterarm (verjüngt sich nach hinten, löst sich in Feuer auf)
  ctx.fillStyle = '#5a0e00'; ctx.beginPath(); ctx.moveTo(-34, -7); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.lineTo(-34, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c23a08'; ctx.beginPath(); ctx.moveTo(-32, -5); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8); ctx.lineTo(-32, 5); ctx.closePath(); ctx.fill();
  // Faustkörper (Kontur, Glut, Kern)
  rrect(-12, -15, 26, 30, 7, '#3a0800');
  rrect(-10, -13, 23, 26, 6, '#d8480c');
  rrect(-6, -10, 17, 20, 5, '#ff8a20');
  // Knöchel
  for (var i = 0; i < 4; i++) { var ky = -10.5 + i * 7; ctx.fillStyle = '#3a0800'; ctx.beginPath(); ctx.arc(14, ky, 4.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.arc(14, ky, 3.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff2c0'; ctx.beginPath(); ctx.arc(15.2 + jit, ky - .6, 1.7, 0, TAU); ctx.fill(); }
  // Fingerfugen
  ctx.strokeStyle = '#6a1400'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (i = 0; i < 3; i++) { var fy = -7 + i * 7; ctx.moveTo(3, fy); ctx.lineTo(14, fy); }
  ctx.stroke();
  // Daumen quer über die Finger
  rrect(-4, 9, 15, 7, 3.5, '#3a0800'); rrect(-3, 10, 13, 5, 2.5, '#ff7a18'); ctx.fillStyle = '#ffe08a'; ctx.fillRect(6, 10.5, 3, 1.5);
  // Lava-Risse
  ctx.strokeStyle = '#fff0a0'; ctx.lineWidth = 1; ctx.globalAlpha = .7 + .3 * sin(rt * 20);
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-3, -1); ctx.lineTo(-5, 4); ctx.moveTo(-2, -9); ctx.lineTo(1, -5); ctx.stroke();
  ctx.restore(); ctx.globalAlpha = 1;
}
function rrect(x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); }

/* ======================= Kyra: Kampfhammer ======================= */
var hsw = [], hbm = [], hfis = [], hsl = [];
var HDMG = [1, 1.45, 1.6, 1.8, 2.0, 2.4, 2.7, 3.0];
function isKyra() { return !!G && G.char === 'kyra'; }
function kyraUnlocked() { return !!(save.cleared && save.cleared.karaoke); }
function charUnlocked(id) { return id === 'urek' ? urekUnlocked() : id === 'kyra' ? kyraUnlocked() : true; }
var HIM_DK = 1.65, HIM_RK = 1.1, HIM_CK = .92, HAM_RK = 1.3; // Runde 15: Himmelsbrecher-Schaden ×1,45 → ×1,65, Hammer-Reichweite +30 % // Runde 13: Himmelsbrecher gegenüber Kampfhammer Stufe 8
function isHimmel() { return !!(G && G.wep.himmel); }
function hamLv() { return wl('hammer') || (isHimmel() ? 8 : 0); }
function hamSrc() { return isHimmel() ? 'himmel' : 'hammer'; }
function hamBase() {
  var lv = max(1, hamLv()), hk = isHimmel();
  return { lv: lv, dmg: 39 * HDMG[lv - 1] * (1 + .012 * G.level) * (hk ? HIM_DK : 1), rng: 30 * HAM_RK * ST.area * (lv >= 2 ? 1.15 : 1) * (hk ? HIM_RK : 1), cd: .62 * ST.cd * (lv >= 6 ? .85 : 1) * (hk ? HIM_CK : 1),
    cb: (lv >= 8 ? .15 : 0) + (hk ? .05 : 0), cmb: (lv >= 8 ? 1 : 0) + (hk ? .5 : 0), him: hk };
}
/* ======================= Runde 13: Himmelsbrecher (Kyras Legendär) =======================
   Kampfhammer Stufe 8 + Kampfgeist. Jeder Einschlag (Überkopf/Erdbeben) ruft einen schmalen Himmelsblitz mit Kettendonner (5 Sprünge),
   alle ~6 s drei elektrische Donnerkreise (wachsende Ringe, lähmen kurz), drei Bumerang-Hämmer. */
var hrings = [];
function himStrike(x, y, K) {
  strikes.push({ x: x, y: y, t: 0, tele: .07, r: 22 * ST.area, dmg: K.dmg * 1.1, fired: false, c: 'ic', src: 'himmel', bolt: true, thin: true });
}
function himRings(K) {
  for (var i = 0; i < 3; i++) hrings.push({ x: P.x, y: P.y + 4, t: -i * .2, d: .55, R: (85 + i * 30) * ST.area, dmg: K.dmg * 1.5, K: K, hit: {}, seed: rnd() * 10 });
  if (hrings.length > 9) hrings.splice(0, hrings.length - 9);
  sfx(hasSfx('thunder') ? 'thunder' : 'zap'); addTrauma(.15);
}
function updateHimmel(dt) {
  for (var i = hrings.length - 1; i >= 0; i--) {
    var h = hrings[i]; h.t += dt; if (h.t < 0) continue; SRC = 'himmel';
    var f = min(1, h.t / h.d), r = h.R * easeOut(f), band = 12;
    query(h.x, h.y, r + band, function (e, dx, dy) {
      if (h.hit[e.id]) return; var d = sqrt(dx * dx + (dy / .7) * (dy / .7)); if (d < r - band) return;
      h.hit[e.id] = 1; roll(h.dmg, h.K.cb, h.K.cmb); hitEnemy(e, rD, rC, atan2(dy, dx), 200, true);
      if (!e.boss) { e.stn = G.t + .45; e.slow = max(e.slow || 0, .5); }
    });
    if (h.t >= h.d) { hrings[i] = hrings[hrings.length - 1]; hrings.pop(); }
  }
  if (!isHimmel() || !hamLv()) return;
  G.hrT = (G.hrT == null ? 2 : G.hrT) - dt;
  if (G.hrT <= 0) { G.hrT = 6 * ST.cd * 1.2; himRings(hamBase()); }
}
function drawHimmelLight() { if (R3) { himmel3(); return; } // dünne eisblaue Ringe mit gezackter Blitzkante, weißer Kern
  for (var i = 0; i < hrings.length; i++) {
    var h = hrings[i]; if (h.t < 0) continue;
    var f = min(1, h.t / h.d), r = h.R * easeOut(f), fa = 1 - f, n = QG < .6 ? 14 : 22, k, a;
    ctx.globalAlpha = .5 * fa; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 1.4; ctx.beginPath();
    for (k = 0; k <= n; k++) { a = k / n * TAU; var j = k % n ? 1 + .07 * sin(k * 7.3 + h.seed + realT * 40) : 1; ctx[k ? 'lineTo' : 'moveTo'](h.x + cos(a) * r * j, h.y + sin(a) * r * .7 * j); }
    ctx.stroke();
    ctx.globalAlpha = .8 * fa; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .7; ctx.beginPath(); ctx.ellipse(h.x, h.y, r, r * .7, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (isHimmel() && !G.dead && !(ult && ult.kyra && ult.away)) { // statische Ladung am Hammerkopf
    hamPose(hpv); var hx = hpv[0] + cos(hpv[2]) * 9 * hpv[3], hy = hpv[1] + sin(hpv[2]) * 9 * hpv[3];
    glowAt('ic', hx, hy, 9, .3 + .15 * sin(realT * 9));
    if (floor(realT * 7) % 3 === 0) { ctx.globalAlpha = .7; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(hx + rr(-4, 4), hy + rr(-4, 4)); ctx.lineTo(hx + rr(-3, 3), hy + rr(-3, 3)); ctx.lineTo(hx + rr(-5, 5), hy + rr(-5, 5)); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}
function kyInit() { hsw.length = 0; hbm.length = 0; hfis.length = 0; hsl.length = 0; G.hmN = 0; G.hmT = .35; G.hbT = 2; }
function hamDust(x, y, n, spd) { // Staub + Gesteinsbrocken (Budget über den Qualitäts-Regler in part())
  for (var i = 0; i < n; i++) { var a = rnd() * TAU, v = rr(.3, 1) * spd; part(x + rr(-4, 4), y + rr(-2, 2), cos(a) * v, sin(a) * v * .6 - rr(10, 50), rr(.25, .55), i % 3 ? 'sv' : 'am', i % 4 ? 1 : 2, 0, 3, 160); }
}
function hamHitArc(x, y, R, a, arc, dmg, K, kb, stun) { // trifft alles im Kreis(-bogen) um (x, y); → {n, far, ids}
  var o = { n: 0, far: null, fd: 0, ids: {}, crit: false };
  query(x, y, R, function (e, dx, dy) {
    var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
    if (arc < TAU && d > 10 && abs(wrapA(ea - a)) > arc / 2 + Math.asin(min(1, e.r / d))) return;
    roll(dmg * (e.elite ? 1.4 : 1), K.cb, K.cmb); hitEnemy(e, rD, rC, ea, kb, true);
    if (stun && !e.boss) { e.stn = G.t + stun; e.slow = max(e.slow || 0, stun); }
    o.n++; o.ids[e.id] = 1; if (rC) o.crit = true; if (d > o.fd) { o.fd = d; o.far = e; }
  });
  return o;
}
function updateHammer(dt) {
  var i;
  for (i = hsw.length - 1; i >= 0; i--) { hsw[i].t += dt; if (hsw[i].t >= hsw[i].d) { hsw[i] = hsw[hsw.length - 1]; hsw.pop(); } }
  for (i = hsl.length - 1; i >= 0; i--) { // verzögerte Nachbeben (Ketten-Schläge)
    var s = hsl[i]; s.t += dt;
    if (s.t >= 0) {
      SRC = hamSrc();
      hamHitArc(s.x, s.y, s.r, 0, TAU, s.dmg, s.K, 300, s.stun || 0);
      ring(s.x, s.y, s.r, 'ic', .3); ring(s.x, s.y, s.r * .6, 'wh', .2); hamDust(s.x, s.y, 7, 120);
      hsw.push({ k: 'imp', x: s.x, y: s.y, r: s.r, t: 0, d: .25, a: 0 }); addTrauma(.08);
      hsl[i] = hsl[hsl.length - 1]; hsl.pop();
    }
  }
  for (i = hfis.length - 1; i >= 0; i--) { // Erdspalte: bricht Segment für Segment auf
    var F = hfis[i]; F.t += dt; SRC = hamSrc();
    var want = min(F.n, floor(F.t / .022) + 1);
    while (F.k < want) {
      var sx = F.x0 + cos(F.a) * F.step * (F.k + 1), sy = F.y0 + sin(F.a) * F.step * (F.k + 1); F.k++;
      query(sx, sy, F.w, function (e, dx, dy) { if (F.hit[e.id]) return; F.hit[e.id] = 1; roll(F.dmg, F.K.cb, F.K.cmb); hitEnemy(e, rD, rC, F.a + (wrapA(atan2(dy, dx) - F.a) > 0 ? .9 : -.9), 260, true); if (!e.boss) { e.stn = G.t + .5; e.slow = max(e.slow || 0, .6); } });
      if (F.k % 2) hamDust(sx, sy, 3, 90);
      if (rnd() < .5) part(sx, sy, rr(-20, 20), rr(-90, -40), .35, 'ic', 1, 1, 3, 200);
    }
    if (F.t > F.n * .022 + .5) { hfis[i] = hfis[hfis.length - 1]; hfis.pop(); }
  }
  for (i = hbm.length - 1; i >= 0; i--) { // Bumerang-Hammer
    var b = hbm[i], age = b.t; b.t += dt; b.spin += dt * 22; SRC = hamSrc();
    if (age < .42) { var k = 1 - age / .42; b.x += cos(b.a) * b.sp * (.25 + k) * dt; b.y += sin(b.a) * b.sp * (.25 + k) * dt; }
    else {
      var hx = P.x - b.x, hy = P.y - b.y, hd = sqrt(hx * hx + hy * hy) || 1, rv = b.sp * min(1.6, .6 + (age - .42) * 2.5);
      b.x += hx / hd * rv * dt; b.y += hy / hd * rv * dt;
      if (hd < 10 || age > 2.4) { hbm[i] = hbm[hbm.length - 1]; hbm.pop(); continue; }
    }
    query(b.x, b.y, b.r, function (e, dx, dy) {
      if ((b.hit[e.id] || 0) > G.t) return; b.hit[e.id] = G.t + .3;
      roll(b.dmg, b.K.cb, b.K.cmb); hitEnemy(e, rD, rC, atan2(dy, dx), 240, true);
      if (b.volt && rnd() < .35) burst(e.x, e.y, 3, 'ic', 120, .2);
    });
    if (rnd() < .4) part(b.x, b.y, 0, 0, .2, b.volt ? 'ic' : 'sx', 1, 0);
  }
  updateHimmel(dt);
  if (!hamLv()) return;
  var K = hamBase();
  G.hmT -= dt;
  if (G.hmT <= 0) { G.hmT = K.cd; hammerAttack(K); }
  if (K.lv >= 5) { G.hbT -= dt; if (G.hbT <= 0) { G.hbT = 2.6 * ST.cd; hammerThrow(K); } }
}
function hammerAttack(K, force) {
  SRC = hamSrc();
  var n = G.hmN++, lv = K.lv, a = P.aim, kind = force || (lv >= 8 && n % 6 === 5 ? 'quake' : lv >= 3 && n % 4 === 3 ? 'spin' : lv >= 2 && n % 2 === 1 ? 'sweep' : 'smash');
  if (K.him && !force && (kind === 'smash' || kind === 'sweep')) kind = 'gsmash'; // Runde 15: Himmelsbrecher – Überkopf-Schmetterschlag mit Eis-Schockwelle
  var o, ix = P.x, iy = P.y, R;
  if (kind === 'gsmash') { // Runde 15: Himmelsbrecher – Hammer hoch über den Kopf, schmettert vor Kyra ein, Eis-Schockwelle läuft nach außen
    R = 34 * HAM_RK * ST.area; ix = P.x + cos(a) * K.rng * .9; iy = P.y + sin(a) * K.rng * .9 + 2;
    o = hamHitArc(ix, iy, R, 0, TAU, K.dmg * 1.2, K, 360, .35);
    hsl.push({ x: ix, y: iy, r: R * 1.9, dmg: K.dmg * .55, K: K, t: -.12, stun: .5 });
    ring(ix, iy, R, 'ic', .35); ring(ix, iy, R * 1.9, 'wh', .45); hamDust(ix, iy, 10, 150);
    if (QG > .6) groundCrack(ix, iy, R, 7, '#9ae6ff');
    for (var gi = 0; gi < 8; gi++) { var ga = gi / 8 * TAU; part(ix + cos(ga) * R * .5, iy + sin(ga) * R * .3, cos(ga) * 140, sin(ga) * 90 - 40, .4, gi % 2 ? 'ic' : 'wh', 1, 1, 3, 120); }
    hsw.push({ k: 'gsmash', a: a, x: ix, y: iy, r: R, t: 0, d: .34 });
  } else if (kind === 'smash') { // Überkopf-Schlag mit Schockwellen-Ring
    R = 26 * HAM_RK * ST.area * (lv >= 2 ? 1.15 : 1); ix = P.x + cos(a) * K.rng * .8; iy = P.y + sin(a) * K.rng * .8 + 2;
    o = hamHitArc(ix, iy, R, 0, TAU, K.dmg, K, 330, 0);
    ring(ix, iy, R, 'ic', .32); ring(ix, iy, R * .55, 'wh', .2); hamDust(ix, iy, 9, 130);
    if (QG > .6) groundCrack(ix, iy, R * .9, 5, '#5ad0ff');
    hsw.push({ k: 'smash', a: a, x: ix, y: iy, r: R, t: 0, d: .26 });
  } else if (kind === 'sweep') { // breiter Horizontal-Schwung
    R = K.rng * 1.45;
    o = hamHitArc(P.x, P.y, R, a, 3.5, K.dmg * .85, K, 380, 0);
    hsw.push({ k: 'sweep', a: a, x: P.x, y: P.y, r: R, t: 0, d: .24, dir: (n >> 1) % 2 ? 1 : -1 });
    for (var j = 0; j < 6; j++) { var sa = a + rr(-1.6, 1.6); part(P.x + cos(sa) * R * .8, P.y + sin(sa) * R * .8, cos(sa) * 80, sin(sa) * 80, .25, 'ic', 1, 1, 4); }
  } else if (kind === 'spin') { // Hammer-Wirbel 360°
    R = K.rng * 1.7;
    o = hamHitArc(P.x, P.y, R, a, TAU, K.dmg * 1.1, K, 400, 0);
    ring(P.x, P.y, R, 'ic', .3); hamDust(P.x, P.y + 4, 8, 150);
    hsw.push({ k: 'spin', a: a, x: P.x, y: P.y, r: R, t: 0, d: .34 });
  } else { // Erdbeben-Finale
    R = 110 * ST.area;
    o = hamHitArc(P.x, P.y + 3, R, 0, TAU, K.dmg * 4.2, K, 460, 1.2);
    hsl.push({ x: P.x, y: P.y + 3, r: 150 * ST.area, dmg: K.dmg * 1.4, K: K, t: -.16, stun: .6 });
    ring(P.x, P.y, R, 'ic', .5); ring(P.x, P.y, R * .7, 'wh', .3); part(P.x, P.y, 0, 0, .35, 'eb', R * 1.6, 3);
    hamDust(P.x, P.y + 3, 26, 260); groundCrack(P.x, P.y + 3, R * .85, 14, '#5ad0ff');
    hsw.push({ k: 'quake', a: a, x: P.x, y: P.y + 3, r: R, t: 0, d: .6 });
    addTrauma(.45); punch(.3, .45, .25, .3); doHitstop(.06, .3);
    sfx(hasSfx('quake') ? 'quake' : 'boom', true);
    if (!G.hqL) { G.hqL = 1; floatLabel(TX('ERDBEBEN-FINALE!'), '#9ae6ff'); }
  }
  if (o.n) { doHitstop(kind === 'quake' ? .06 : .035, .24); addTrauma(kind === 'spin' ? .16 : .12); if (o.crit) punch(.12, .2, .12, 0); }
  if (o.crit) burst(ix, iy, 8, 'ic', 170, .3);
  if (kind !== 'quake') sfx1(hasSfx('hammerSwing') ? 'hammerSwing' : 'slash');
  if (lv >= 4 && n % 3 === 2 && kind !== 'quake') { // Erdspalte Richtung Cursor
    var L = 150 * ST.area, st = 12;
    hfis.push({ x0: P.x, y0: P.y + 3, a: a, n: round(L / st), step: st, k: 0, t: 0, w: 15 * ST.area, dmg: K.dmg * 1.2, K: K, hit: {} });
    var pts = [P.x, P.y + 3], cx = P.x, cy = P.y + 3;
    for (var q = 1; q <= 8; q++) { cx += cos(a + rr(-.25, .25)) * L / 8; cy += sin(a + rr(-.25, .25)) * L / 8; pts.push(cx, cy); }
    if (cracks.length > 40) cracks.splice(0, cracks.length - 40);
    cracks.push({ p: pts, t: 0, d: 1.9, w: 3, c: '#5ad0ff' });
    sfx1('boom', false);
  }
  if (lv >= 6 && (kind === 'smash' || kind === 'sweep' || kind === 'gsmash')) { // Ketten-Schläge: zwei Nachbeben in Zielrichtung
    for (var c2 = 1; c2 <= 2; c2++) hsl.push({ x: P.x + cos(a) * K.rng * (1.1 + c2 * .75), y: P.y + sin(a) * K.rng * (1.1 + c2 * .75) + 2, r: (22 + c2 * 4) * ST.area, dmg: K.dmg * .7, K: K, t: -.1 * c2, stun: 0 });
  }
  if (lv >= 7 && o.n) hamVolt(o, ix, iy, R, K); // elektrisierter Hammer
  if (K.him && (kind === 'smash' || kind === 'gsmash' || kind === 'quake')) himStrike(ix, iy, K); // Himmelsblitz am Einschlag
}
function hamVolt(o, x, y, R, K) {
  query(x, y, R * 1.5, function (e, dx, dy) { if (o.ids[e.id]) return; roll(K.dmg * .35, K.cb, K.cmb); hitEnemy(e, rD, rC, atan2(dy, dx), 90, false); });
  part(x, y, 0, 0, .2, 'ic', R * 1.8, 3);
  var src = o.far, pts = [src.x, src.y], hit = o.ids, cx = src.x, cy = src.y, cur;
  for (var j = 0, jn = K.him ? 5 : 3; j < jn; j++) {
    cur = nearest(cx, cy, 80, hit); if (!cur) break;
    hit[cur.id] = 1; pts.push(cur.x, cur.y); roll(K.dmg * .5, K.cb, K.cmb); hitEnemy(cur, rD, rC, atan2(cur.y - cy, cur.x - cx), 90, false); cx = cur.x; cy = cur.y;
  }
  if (pts.length >= 4 && bolts.length < 40) {
    var zz = [];
    for (var i = 0; i + 3 < pts.length; i += 2) for (var s = 0; s <= 3; s++) { var t = s / 3, jt = s && s < 3; zz.push(lerp(pts[i], pts[i + 2], t) + (jt ? rr(-5, 5) : 0), lerp(pts[i + 1], pts[i + 3], t) + (jt ? rr(-5, 5) : 0)); }
    bolts.push({ p: zz, h: pts, l: .24, m: .24, c: 'ic', w: 3 });
  }
  if (realT - (G.hzT || 0) > .25) { G.hzT = realT; sfx(hasSfx('lightning') ? 'lightning' : 'zap'); }
}
function hammerThrow(K) { // Bumerang-Hammer Richtung Cursor (ab Lv 7 zwei, elektrisiert)
  var nn = K.him ? 3 : K.lv >= 7 ? 2 : 1;
  for (var i = 0; i < nn; i++) hbm.push({ x: P.x, y: P.y - 4, a: P.aim + (nn === 3 ? (i - 1) * .32 : nn > 1 ? (i ? .28 : -.28) : 0), sp: 360, t: 0, spin: 0, r: 11 * ST.area, dmg: K.dmg * 1.1, K: K, hit: {}, volt: K.lv >= 7 });
  sfx(hasSfx('hammerThrow') ? 'hammerThrow' : 'slash');
}
var HAM_IDLE = -PI / 2;
function hamPose(out) { // → [Griff-x, Griff-y, Winkel (Griff→Kopf), Skala]
  var k = pScale(), side = P.fl ? -1 : 1, hx = P.x + side * 4 * k, hy = apuDrawY() + 1 * k, ang = HAM_IDLE - side * .55, sc = .85;
  var cur = null, i;
  for (i = hsw.length - 1; i >= 0; i--) if (hsw[i].k !== 'imp') { cur = hsw[i]; break; }
  if (cur) {
    var f = cur.t / cur.d, a = cur.a, up = HAM_IDLE - side * 1.1, hit = a;
    if (cur.k === 'smash' || cur.k === 'quake') {
      var t0 = cur.k === 'quake' ? .2 : .12, t1 = cur.k === 'quake' ? .32 : .22;
      if (f < t0) ang = lerpA(HAM_IDLE - side * .55, up, f / t0);
      else if (f < t1) ang = lerpA(up, hit, easeIn((f - t0) / (t1 - t0)));
      else if (f < .75) ang = hit;
      else ang = lerpA(hit, HAM_IDLE - side * .55, (f - .75) / .25);
      var ext = f >= t0 && f < .75 ? 4 : 0; hx += cos(a) * ext; hy += sin(a) * ext; sc = cur.k === 'quake' ? 1.35 : 1.15;
    } else if (cur.k === 'gsmash') { // hoch über den Kopf (leicht nach hinten), dann mit voller Wucht herunter
      var back = HAM_IDLE - side * .35;
      if (f < .3) ang = lerpA(HAM_IDLE - side * .55, back, easeOut(f / .3));
      else if (f < .42) ang = lerpA(back, hit, easeIn((f - .3) / .12));
      else if (f < .78) ang = hit;
      else ang = lerpA(hit, HAM_IDLE - side * .55, (f - .78) / .22);
      hy -= f < .42 ? 5 * sin(min(1, f / .3) * PI * .5) : 0; var ext2 = f >= .3 && f < .78 ? 6 : 0; hx += cos(a) * ext2; hy += sin(a) * ext2; sc = 1.4;
    } else if (cur.k === 'sweep') {
      var d = cur.dir; ang = f < .6 ? a - d * 1.75 + d * 3.5 * easeOut(f / .6) : lerpA(a + d * 1.75, HAM_IDLE - side * .55, (f - .6) / .4);
      hx += cos(a) * 3; hy += sin(a) * 3; sc = 1.15;
    } else if (cur.k === 'spin') { ang = a + easeOut(min(1, f / .85)) * TAU * 2; sc = 1.2; }
  }
  out[0] = hx; out[1] = hy; out[2] = ang; out[3] = sc * k; return out;
}
function lerpA(a, b, t) { return a + wrapA(b - a) * clamp(t, 0, 1); }
function easeIn(t) { return t * t; }
var hpv = [0, 0, 0, 1];
function drawHammerAt(x, y, ang, sc, img) {
  img = img || sget('kyra_hammer', 0, false, false);
  ctx.save(); ctx.translate(round(x), round(y)); ctx.rotate(ang + PI / 2); if (sc !== 1) ctx.scale(sc, sc);
  ctx.drawImage(img, -img.width / 2, -img.height + 2);
  ctx.restore();
}
function kyHamBehind() { if (ult && ult.kyra) return !ult.away && ult.t < KY_IN; for (var i = 0; i < hsw.length; i++) if (hsw[i].k !== 'imp') return false; return true; }
function drawKyraHammer() { // normaler Pass: Hammer in der Hand (oder fliegend während der Ulti)
  if (ult && ult.kyra && ult.away) { drawHammerAt(ult.hx, ult.hy + 9, ult.spin, 2 * pScale()); return; }
  hamPose(hpv); drawHammerAt(hpv[0], hpv[1], hpv[2], hpv[3]);
}
function drawKyraFx() { if (R3) { kyra3Fx(); return; } // Lichtpass: Aufprall, Schwung-Bögen, Wirbel, Spalten, Bumerang
  var i, s, f, fade;
  for (i = 0; i < hsw.length; i++) {
    s = hsw[i]; f = s.t / s.d; fade = 1 - f;
    if (s.k === 'smash' || s.k === 'imp') {
      if (s.k === 'smash' && f < .12) continue;
      var g = s.k === 'smash' ? (f - .12) / .88 : f, rr2 = s.r * (.35 + .75 * easeOut(g));
      ctx.globalAlpha = .7 * (1 - g); ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 3 * (1 - g) + 1; ctx.beginPath(); ctx.ellipse(s.x, s.y, rr2, rr2 * .6, 0, 0, TAU); ctx.stroke();
      glowAt('ic', s.x, s.y, s.r * (1.1 - .4 * g), .55 * (1 - g)); glowAt('wh', s.x, s.y, 7, .8 * (1 - g));
    } else if (s.k === 'gsmash') { // Ausholen: Eis sammelt sich am Hammerkopf · Einschlag: Lichtsäule, Eis-Schockwelle mit Kristallzacken
      if (f < .4) { hamPose(hpv); var hx2 = hpv[0] + cos(hpv[2]) * 10 * hpv[3], hy2 = hpv[1] + sin(hpv[2]) * 10 * hpv[3]; glowAt('ic', hx2, hy2, 8 + 10 * f / .4, .5 * f / .4); continue; }
      var gq = (f - .4) / .6, rg = s.r * (.4 + 1.5 * easeOut(gq)), fq = 1 - gq;
      if (gq < .25) { var cw = 10 * (1 - gq / .25); ctx.globalAlpha = .45 * (1 - gq / .25); ctx.fillStyle = cstr('ic', 1); ctx.fillRect(s.x - cw, s.y - 70, cw * 2, 70); ctx.fillStyle = '#ffffff'; ctx.fillRect(s.x - cw * .25, s.y - 70, cw * .5, 70); }
      ctx.globalAlpha = .75 * fq; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 4 * fq + 1; ctx.beginPath(); ctx.ellipse(s.x, s.y, rg, rg * .6, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .9 * fq; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath();
      for (var zi = 0; zi < 12; zi++) { var za = zi / 12 * TAU + s.a, zr = rg * (zi % 2 ? .82 : 1.08); ctx[zi ? 'lineTo' : 'moveTo'](s.x + cos(za) * zr, s.y + sin(za) * zr * .6); }
      ctx.closePath(); ctx.stroke();
      glowAt('ic', s.x, s.y, s.r * 1.4 * (1 - .3 * gq), .6 * fq); glowAt('wh', s.x, s.y, 9, .9 * fq);
    } else if (s.k === 'sweep') {
      var d = s.dir, a0 = s.a - d * 1.75, a1 = a0 + d * 3.5 * easeOut(min(1, f / .6));
      ctx.globalAlpha = .45 * fade; ctx.fillStyle = cstr('ic', 1);
      ctx.beginPath(); ctx.arc(P.x, P.y, s.r, min(a0, a1), max(a0, a1)); ctx.arc(P.x, P.y, s.r * .55, max(a0, a1), min(a0, a1), true); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.x, P.y, s.r * .97, min(a0, a1), max(a0, a1)); ctx.stroke();
    } else if (s.k === 'spin') {
      ctx.globalAlpha = .4 * fade; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 8 * fade + 2; ctx.beginPath(); ctx.ellipse(P.x, P.y, s.r * .85, s.r * .85 * .7, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(P.x, P.y, s.r * .95, s.r * .95 * .7, 0, s.a + f * 12, s.a + f * 12 + 3.5); ctx.stroke();
    } else if (s.k === 'quake') {
      var rq = s.r * easeOut(min(1, f * 1.6));
      ctx.globalAlpha = .7 * fade; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 10 * fade + 2; ctx.beginPath(); ctx.ellipse(s.x, s.y, rq, rq * .62, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(s.x, s.y, rq, rq * .62, 0, 0, TAU); ctx.stroke();
      glowAt('eb', s.x, s.y, s.r * .8, .5 * fade);
      if (f < .3) { var bw = 18 * (1 - f / .3); ctx.globalAlpha = .5 * (1 - f / .3); ctx.fillStyle = cstr('ic', 1); ctx.fillRect(s.x - bw, camY - 10, bw * 2, s.y - camY + 10); }
    }
  }
  for (i = 0; i < hfis.length; i++) {
    var F = hfis[i], fa = clamp(1 - (F.t - F.n * .022) / .5, 0, 1);
    for (var k = max(0, F.k - 4); k < F.k; k++) { var sx = F.x0 + cos(F.a) * F.step * (k + 1), sy = F.y0 + sin(F.a) * F.step * (k + 1); glowAt('ic', sx, sy, F.w * 1.2, .4 * fa); }
  }
  for (i = 0; i < hbm.length; i++) {
    var b = hbm[i];
    glowAt(b.volt ? 'ic' : 'sx', b.x, b.y, 14, .6); ctx.globalAlpha = .85; drawHammerAt(b.x, b.y + 8, b.spin, 1, null);
  }
  ctx.globalAlpha = 1;
}

/* ======================= Kyra: Ulti „Kyra's Karatekick" ======================= */
var KYR_TIERS = [
  { n: "KYRA'S KARATEKICK", sub: 'HAMMER RAUS · FUSS REIN', hud: 'KARATEKICK', dmg: 1, R: 1, cone: .52, L: 1, fan: 0, volt: false, cA: 'ic', cB: 'mg', hx: '#5ad0ff' },
  { n: 'KARATEKICK II', sub: 'GELADENER HAMMER · LÄNGERER TRITT', hud: 'KARATEKICK II', dmg: 1.6, R: 1.2, cone: .62, L: 1.25, fan: 0, volt: true, cA: 'ic', cB: 'cy', hx: '#9ae6ff' },
  { n: 'KYRA: STURMTRITT', sub: 'DREIFACHER KEGEL · DONNERHAMMER', hud: 'STURMTRITT', dmg: 2.4, R: 1.4, cone: .68, L: 1.5, fan: 1, volt: true, cA: 'eb', cB: 'cy', hx: '#2a9cff' }
];
/* Runde 12: Teil 2 ist jetzt klar abgesetzt: Hammer schlägt ein → kurzer Beat (Freeze + Zoom, zweites Cut-in „KARATEKICK!" mit Tritt-Porträt,
   Kyra geht in die Kammer) → Sprung → fliegender Seittritt (eigene Posen 'kyra_kick', größer gezeichnet) → Einschlag-Frame (weiß) → riesiger
   weicher Schockwellen-Kegel, Risse, Trümmer → Landung → Hammer kehrt zurück. Boss-Bonus: Hammer 8 % + Tritt 17 % = 25 %. */
var KY_IN = .45, KY_FLY = .45, KY_BEAT = .55, KY_LEAP = .34, KY_HOLD = .42, KY_LAND = .36, KY_KSC = 2, KY_BON_A = .08 / .25, KY_BON_B = .17 / .25;
var KY_KR = 1.7, KY_KL = 1.5, KY_KD = 2; // Tritt: Radius ×1,7, Kegel-Länge ×1,5 (Breite s. KYR_TIERS.cone), Schaden ×2
function kyMouseWorld(out) { if (!mouse.has) return false; out[0] = mouse.x + P.x - VW / 2; out[1] = mouse.y + P.y - VH / 2; return true; }
var kmw = [0, 0];
function startKyraUlt(tr) {
  var U = KYR_TIERS[tr], a = P.aim, D = 170 * U.L, dist = D * .85;
  if (kyMouseWorld(kmw)) { var mx = kmw[0] - P.x, my = kmw[1] - P.y; a = atan2(my, mx); dist = clamp(sqrt(mx * mx + my * my), 90, D); }
  else if (TOUCH && TC.tgt && !TC.tgt.dead) { var tx0 = TC.tgt.x - P.x, ty0 = TC.tgt.y - P.y; a = atan2(ty0, tx0); dist = clamp(sqrt(tx0 * tx0 + ty0 * ty0) + 20, 90, D); }
  var tL = KY_IN + KY_FLY, tJ = tL + KY_BEAT, tK = tJ + KY_LEAP;
  ult = { kyra: true, t: 0, tier: tr, tg: [], idx: 0, boom: false, sx: P.x, sy: P.y, lx: P.x, ly: P.y, a: a, ka: a, tx: P.x + cos(a) * dist, ty: P.y + sin(a) * dist,
    hx: P.x, hy: P.y - 6, spin: 0, away: false, land: false, hit: {}, hitN: 0, retS: false, beat: false, jump: false, ft: [],
    o: { tier: tr, rc: false, pal: { cA: U.cA, cB: U.cB, c1: 'ic', c2: 'eb', d: 'bl', hx: U.hx }, tin: KY_IN, aoe: 1 },
    T: { tEnd: tL, tJ: tJ, tBoom: tK, tDone: tK + 1.25 + tr * .2 } };
  cuts.length = 0;
  sfx(hasSfx('kyraUlt') ? 'kyraUlt' : 'ultCharge', 0); addTrauma(.3); punch(.35 + tr * .1, .5 + tr * .2, tr * .3, .3);
  if (tr === 2) { flashC = max(flashC, .3); flashCK = 'eb'; }
}
function kyraLift() {
  var t = ult.t, T = ult.T;
  if (t < KY_IN) return easeOut(t / KY_IN) * 3;
  if (t >= T.tJ && t < T.tBoom) { var q = (t - T.tJ) / KY_LEAP; return sin(q * PI * .5 + .15) * 34 * (q < .85 ? 1 : 1 - (q - .85) / .15 * .6); } // hoch hinaus, Tritt kommt von oben
  if (t >= T.tBoom && t < T.tBoom + KY_HOLD) return 13 * (1 - easeIn((t - T.tBoom) / KY_HOLD));                   // hängt kurz in der Luft
  return 0;
}
function kyPose() { // −1 = normales Sprite, sonst Frame von 'kyra_kick' (0 Kammer, 1 Tritt, 2 Landung)
  if (!ult || !ult.kyra) return -1;
  var t = ult.t, T = ult.T;
  if (t < T.tEnd + .05) return -1;
  if (t < T.tJ + KY_LEAP * .55) return 0;
  if (t < T.tBoom + KY_HOLD) return 1;
  if (t < T.tBoom + KY_HOLD + KY_LAND) return 2;
  return -1;
}
function kyKickRot() { var d = P.fl ? wrapA(ult.ka - PI) : wrapA(ult.ka); return clamp(d, -.8, .8); }
var kfp = [0, 0];
function kyFoot(out) { // Weltposition der Ferse im Tritt-Frame
  var sc = KY_KSC * pScale(), s = P.fl ? -1 : 1, r = kyKickRot(), hx = 13 * s * sc, hy = -1 * sc, cr = cos(r), sr = sin(r);
  var hipY = apuDrawY() + 10 - 8 * sc;
  out[0] = P.x + hx * cr - hy * sr; out[1] = hipY + hx * sr + hy * cr; return out;
}
function drawKyraKick(kf) { // Tritt-Posen (größer), im Tritt um die Hüfte Richtung Ziel gedreht, Einschlag-Frame weiß
  var wh = kf === 1 && ult.boom && ult.t - ult.tb < .08, img = sget('kyra_kick', kf, P.fl, wh), sc = KY_KSC * pScale();
  var hipY = apuDrawY() + 10 - 8 * sc, r = kf === 1 ? kyKickRot() : 0;
  ctx.save(); ctx.translate(round(P.x), round(hipY)); if (r) ctx.rotate(r);
  ctx.drawImage(img, round(-15 * sc), round(-14 * sc), round(img.width * sc), round(img.height * sc));
  ctx.restore();
}
function kyHit(e, dmg, ang, kb, stun, key) {
  roll(dmg, .25, 1); hitEnemy(e, rD, rC, ang, kb, true);
  if (stun && !e.boss) { e.stn = G.t + stun; e.slow = max(e.slow || 0, stun); }
  if (!ult.hit[e.id]) { ult.hit[e.id] = 1; ult.hitN++; }
  if (e.boss || e.elite) ultBossBonus(e, key === 'b' ? KY_BON_B : KY_BON_A, key || 'a');
}
function kyTrail() { var tr = ult.trail || (ult.trail = []); tr.unshift(ult.hx, ult.hy); if (tr.length > 16) tr.length = 16; }
function kyAim() { // Trittrichtung: Cursor (Desktop) / nächstes Ziel (Touch) / Wurfrichtung
  var ka = ult.a;
  if (kyMouseWorld(kmw)) ka = atan2(kmw[1] - P.y, kmw[0] - P.x);
  else if (TOUCH) { var nt = nearest(P.x, P.y, 300, ult.hit) || nearest(P.x, P.y, 300, null); if (nt) ka = atan2(nt.y - P.y, nt.x - P.x); }
  return ka;
}
function updateKyraUlt(dt) {
  ult.t += dt;
  var U = KYR_TIERS[ult.tier], t = ult.t, T = ult.T, base = (380 + 30 * G.level) * U.dmg;
  SRC = 'ulti';
  if (t >= KY_IN && t < T.tEnd + .001) { // Teil 1: Hammer fliegt, schmettert und betäubt alles auf seinem Weg
    if (!ult.away) { ult.away = true; if (hasSfx('hammerThrow')) sfx('hammerThrow'); }
    var f = clamp((t - KY_IN) / KY_FLY, 0, 1), ox = ult.hx, oy = ult.hy;
    ult.hx = lerp(ult.sx, ult.tx, f); ult.hy = lerp(ult.sy, ult.ty, f) - sin(f * PI) * 14 - 6 * (1 - f); ult.spin += dt * 26; kyTrail();
    var mx = (ox + ult.hx) / 2, my = (oy + ult.hy) / 2, seg = sqrt((ult.hx - ox) * (ult.hx - ox) + (ult.hy - oy) * (ult.hy - oy)), w = 20 * U.R;
    query(mx, my + 6, seg / 2 + w, function (e) { if (ult.hit[e.id]) return; if (segDist2(e.x, e.y, ox, oy + 6, ult.hx, ult.hy + 6) > (w + e.r) * (w + e.r)) return; kyHit(e, base * .45, ult.a, 120, 2.5, 'a'); burst(e.x, e.y, 5, 'ic', 140, .3); });
    for (var q = 0; q < 2; q++) part(ult.hx + rr(-3, 3), ult.hy + rr(-3, 3), -cos(ult.a) * 60 + rr(-20, 20), -sin(ult.a) * 60 + rr(-20, 20), .35, q ? 'ic' : 'wh', 1, 1, 3);
  }
  if (!ult.land && t >= T.tEnd) { // Einschlag des Hammers (Ende Teil 1)
    ult.land = true; ult.trail = null; ult.hx = ult.tx; ult.hy = ult.ty;
    var r1 = 44 * U.R;
    query(ult.tx, ult.ty, r1, function (e, dx, dy) { kyHit(e, base * .6, atan2(dy, dx), 260, 2.5, 'a'); });
    ring(ult.tx, ult.ty, r1, 'ic', .4); ring(ult.tx, ult.ty, r1 * .6, 'wh', .25); burst(ult.tx, ult.ty, 26, 'ic', 240, .6, 2); hamDust(ult.tx, ult.ty, 18, 220);
    groundCrack(ult.tx, ult.ty, r1, 10, U.hx); if (U.volt) skyBolts(ult.tx, ult.ty, 1 + ult.tier, 'ic');
    addTrauma(.45); punch(.4, .6, .3, .4); flashC = max(flashC, .2); flashCK = 'ic'; hitstop = max(hitstop, .07);
    sfx(hasSfx('kyraUlt') ? 'kyraUlt' : 'boom', hasSfx('kyraUlt') ? 1 : true);
  }
  if (t >= T.tEnd && t < T.tJ) { // Beat: kurzer Freeze + Zoom, zweites Cut-in, Kyra geht in die Kammer
    if (!ult.beat) { ult.beat = true; ult.ka = kyAim(); P.fl = cos(ult.ka) < 0; if (hasSfx('kyraUlt')) sfx('kyraUlt', 2); ultPop([TX('Kyra setzt zum Karatekick an!'), TX('Kyra lädt den Karatekick auf!'), TX('Kyra entfesselt den Sturmtritt!')][ult.tier] || TX('Kyra setzt zum Karatekick an!'), U.cA); }
    zoomP = max(zoomP, .55 + .45 * easeOut(min(1, (t - T.tEnd) / .18))); chroma = max(chroma, .25);
    if (rnd() < .5) part(P.x + rr(-10, 10), P.y + rr(-2, 6), rr(-20, 20), rr(-60, -25), .4, rnd() < .5 ? U.cA : 'wh', 1, 0, 2, -20); // Energie sammelt sich
  }
  if (t >= T.tJ && t < T.tBoom) { // Sprung zum Hammer, Bein schnellt in den Seittritt
    if (!ult.jump) { ult.jump = true; ult.ka = kyAim(); P.fl = cos(ult.ka) < 0; if (hasSfx('hammerSwing')) sfx('hammerSwing'); }
    var g = easeOut(clamp((t - T.tJ) / KY_LEAP, 0, 1)), ex = ult.tx - cos(ult.a) * 14, ey = ult.ty - sin(ult.a) * 10;
    P.x = lerp(ult.sx, ex, g); P.y = lerp(ult.sy, ey, g);
    for (var s2 = 0; s2 < 3; s2++) part(P.x + rr(-5, 5), P.y - kyraLift() + rr(-8, 8), -cos(ult.a) * 160, -sin(ult.a) * 160, .22, s2 ? 'ic' : 'wh', 1, 1, 2);
  }
  if (kyPose() === 1 && t < T.tBoom + .2) { kyFoot(kfp); ult.ft.unshift(kfp[0], kfp[1]); if (ult.ft.length > 20) ult.ft.length = 20; } // Bein-Spur
  if (!ult.boom && t >= T.tBoom) { // der Karatekick
    ult.boom = true; ult.tb = t;
    var ka = kyAim();
    ult.ka = ka; P.fl = cos(ka) < 0;
    var R0 = 110 * KY_KR * ST.area * U.R, L = 270 * KY_KL * U.L, cone = U.cone, dirs = U.fan ? [ka, ka - .78, ka + .78] : [ka], kb = base * KY_KD;
    ult.dirs = dirs; ult.L = L; ult.R0 = R0;
    var hitK = {};
    query(P.x, P.y, R0, function (e, dx, dy) { var d = sqrt(dx * dx + dy * dy); hitK[e.id] = 1; kyHit(e, kb * (1 - .35 * clamp(d / R0, 0, 1)), atan2(dy, dx), 520, 0, 'b'); });
    query(P.x, P.y, L, function (e, dx, dy) {
      var d = sqrt(dx * dx + dy * dy) || 1, ea = atan2(dy, dx);
      for (var j = 0; j < dirs.length; j++) {
        var Lj = j ? L * .75 : L; if (d > Lj) continue;
        if (abs(wrapA(ea - dirs[j])) > cone + Math.asin(min(1, e.r / d))) continue;
        kyHit(e, kb * (hitK[e.id] ? .55 : 1.1) * (1 - .3 * d / Lj), dirs[j], 680, 0, 'b'); return;
      }
    });
    if (U.volt) for (var b2 = 0, nb = 4 + 2 * ult.tier; b2 < nb; b2++) { // Donnerhammer: Blitze entlang des Kegels
      var bd = L * (b2 + 1) / (nb + 1), ba = dirs[b2 % dirs.length] + rr(-cone, cone) * .6, bx = P.x + cos(ba) * bd, by = P.y + sin(ba) * bd;
      query(bx, by, 34 * U.R, function (e, dx, dy) { kyHit(e, kb * .3, atan2(dy, dx), 220, 0, 'b'); });
      skyBolts(bx, by, 1, 'ic', true);
    }
    ebul.length = 0;
    sfx(hasSfx('karateKick') ? 'karateKick' : 'ultBoom', ult.tier);
    flashC = .4; flashCK = U.cA; addTrauma(1); trauma = 1; punch(1.25 + ult.tier * .2, 1.5 + ult.tier * .3, 1.2 + ult.tier * .3, 2.2);
    flashD = .55; flashDK = 1; slowMo = .55 + ult.tier * .15;
    kyFoot(kfp); var fx = kfp[0], fy = kfp[1];
    ultImpact(fx, fy, R0 * 2.4, U.cA, ult.tier); // Runde 14: Hitstop + Blitz + EIN Ring + Bass an der Ferse
    burst(fx, fy, MOB ? 8 : 14, 'wh', 360, .3, 2);
    part(P.x, P.y, 0, 0, .35, U.cA, R0 * 1.0, 3); hamDust(P.x, P.y, MOB ? 12 : 20, 340);
    for (var j2 = 0; j2 < dirs.length; j2++) { // Trümmer + Risse im Kegel
      for (var k2 = 0; k2 < (j2 ? 6 : 12); k2++) {
        var ca = dirs[j2] + rr(-cone, cone) * rr(.3, 1), cv = rr(240, 720), cd0 = rr(10, L * .5);
        part(P.x + cos(ca) * cd0 * .3, P.y + sin(ca) * cd0 * .3, cos(ca) * cv, sin(ca) * cv - rr(0, 60), rr(.35, .85), k2 % 3 ? 'sv' : (k2 % 2 ? 'ic' : 'am'), k2 % 4 ? 1 : 2, k2 % 2, 2, k2 % 3 ? 0 : 180);
      }
      var nc = QG < .75 ? 1 : 3;
      for (var c2 = 1; c2 <= nc; c2++) { var cd = (j2 ? L * .75 : L) * c2 / (nc + 1.4); groundCrack(P.x + cos(dirs[j2]) * cd, P.y + sin(dirs[j2]) * cd, 36 + 20 * c2, 4 + c2, U.hx); }
    }
    groundCrack(P.x, P.y, R0 * .9, 10 + ult.tier * 2, U.hx);
  }
  if (ult.boom && !ult.landed && t >= ult.tb + KY_HOLD) { // Landung: Bodenstoß
    ult.landed = true; hamDust(P.x, P.y + 6, 16, 180); ring(P.x, P.y + 4, 26, 'sv', .3); addTrauma(.25); if (hasSfx('hammerHit')) sfx('hammerHit', 4, true);
  }
  if (ult.boom && t >= ult.tb + .45) { // Hammer kehrt zurück
    if (!ult.retS) { ult.retS = true; if (hasSfx('hammerThrow')) sfx('hammerThrow'); }
    var rf = clamp((t - ult.tb - .45) / (T.tDone - ult.tb - .6), 0, 1);
    ult.hx = lerp(ult.tx, P.x, easeIn(rf)); ult.hy = lerp(ult.ty, P.y - 6, easeIn(rf)) - sin(rf * PI) * 18; ult.spin -= dt * 24; kyTrail();
    if (rf >= 1) ult.away = false;
    if (rnd() < .6) part(ult.hx, ult.hy, rr(-15, 15), rr(-15, 15), .25, 'ic', 1, 0);
  }
  if (t >= T.tDone) {
    var hn = ult.hitN; ult = null; P.inv = max(P.inv, 1); P.mv = false; P.tx = P.x; P.ty = P.y; say('ult');
    if (!G.cheat && hn >= 50) achUnlock('kyraK');
  }
}
function drawKyraUltCin() {
  var U = KYR_TIERS[ult.tier], t = ult.t, T = ult.T;
  drawCutIn(t / (KY_IN + .05), charImg('por'), U.n, U.sub, U.cA, U.cB, ult.tier === 2 ? '#ffffff' : '#e8f8ff', U.hx, U.hx);
  var s0 = T.tJ - .05, s1 = T.tBoom + .45; // Speed-Lines (Bildschirm) während Sprung und Tritt
  if (t > s0 && t < s1) {
    var k = t < T.tBoom ? (t - s0) / (T.tBoom - s0) : 1 - (t - T.tBoom) / (s1 - T.tBoom), cx = P.x - camX, cy = P.y - camY - kyraLift(), R = max(VW, VH) * .75;
    ctx.globalAlpha = .55 * k; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 0; i < 34; i++) { var a = i * 2.39996 + floor(realT * 30) * .7, r0 = R * (.35 + .25 * ((i * 7) % 5) / 5); ctx.moveTo(cx + cos(a) * r0, cy + sin(a) * r0); ctx.lineTo(cx + cos(a) * R, cy + sin(a) * R); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (t > T.tEnd && t < T.tJ + .12) { // Beat: Kino-Balken + zweites Cut-in (spiegelverkehrt, Tritt-Porträt)
    var bp = (t - T.tEnd) / (T.tJ + .12 - T.tEnd), bh = VH * .09 * min(1, bp * 5) * (bp > .85 ? (1 - bp) / .15 : 1);
    ctx.globalAlpha = .92; ctx.fillStyle = '#05000c'; ctx.fillRect(0, 0, VW, bh); ctx.fillRect(0, VH - bh, VW, bh); ctx.globalAlpha = 1;
    // Runde 14: kein zweites Cut-in mehr – kleines Pop-up (ultPop beim Beat in updateKyraUlt)
  }
}
function kyCone(x, y, a, Lj, c, col, fa) { // weicher Schockwellen-Kegel: radialer Verlauf + gestaffelte Kanten
  var cc = COL[col] || COL.wh, rgb = cc[0] + ',' + cc[1] + ',' + cc[2];
  var gr = ctx.createRadialGradient(x, y, 0, x, y, Lj);
  gr.addColorStop(0, 'rgba(255,255,255,' + (.75 * fa) + ')'); gr.addColorStop(.12, 'rgba(' + rgb + ',' + (.7 * fa) + ')');
  gr.addColorStop(.7, 'rgba(' + rgb + ',' + (.32 * fa) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = gr;
  var st = QG < .75 ? [1.2, .7] : [1.3, 1.1, .9, .65, .4];
  for (var i = 0; i < st.length; i++) { ctx.globalAlpha = (QG < .75 ? .5 : .3); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, Lj, a - c * st[i], a + c * st[i]); ctx.closePath(); ctx.fill(); }
}
function drawKyraUltLight() { if (R3) { kyraUlt3(); return; }
  if (!ult || !ult.kyra) return;
  var U = KYR_TIERS[ult.tier], t = ult.t, T = ult.T;
  if (ult.away) {
    var tr2 = ult.trail; if (tr2 && tr2.length >= 4) { // Leuchtspur des fliegenden Hammers
      ctx.lineCap = 'round';
      for (var q = 2; q < tr2.length; q += 2) { var qa = 1 - q / tr2.length; ctx.globalAlpha = .6 * qa; ctx.strokeStyle = cstr(q < 6 ? 'wh' : 'ic', 1); ctx.lineWidth = 10 * qa + 2; ctx.beginPath(); ctx.moveTo(tr2[q - 2], tr2[q - 1]); ctx.lineTo(tr2[q], tr2[q + 1]); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    var hq = ult.land && !ult.retS ? .4 : 1; // steckt der Hammer im Boden, leuchtet er schwächer (Kyras Tritt-Pose bleibt lesbar)
    glowAt('ic', ult.hx, ult.hy, 30 * hq, .75 * hq); glowAt('wh', ult.hx, ult.hy, 9 * hq, .9 * hq);
  }
  if (ult.land && !ult.boom) { var lk = min(1, (t - T.tEnd) / .15) * max(.35, 1 - (t - T.tEnd) / .4); glowAt(U.cA, ult.tx, ult.ty, 50 * U.R, .5 * lk); }
  if (t < KY_IN) glowAt('ic', P.x, apuDrawY() - 12, 18 + 14 * t / KY_IN, .6);
  var sc = KY_KSC * pScale(), hipY = apuDrawY() + 10 - 8 * sc, side = P.fl ? -1 : 1;
  if (t >= T.tEnd && t < T.tJ) { // Beat: Kammer lädt auf (Knie glüht)
    var bk = (t - T.tEnd) / KY_BEAT; glowAt(U.cA, P.x + side * 5 * sc, hipY - 3 * sc, (14 + 16 * bk) * sc * .6, .5 + .4 * bk); glowAt('wh', P.x + side * 5 * sc, hipY - 3 * sc, 5 * sc * .6, .8);
  }
  var sw0 = T.tJ + KY_LEAP * .45, sw1 = T.tBoom + .3; // Bein-Schwung: Sichel-Bögen um die Hüfte + Fersen-Spur
  if (t > sw0 && t < sw1) {
    var sp = clamp((t - sw0) / (T.tBoom - sw0), 0, 1), sf = t < T.tBoom ? 1 : 1 - (t - T.tBoom) / (sw1 - T.tBoom), kr = kyKickRot();
    var aEnd = (P.fl ? PI : 0) + kr, aSt = aEnd + side * 2.4, aCur = lerp(aSt, aEnd, easeOut(sp)), Rk = 17 * sc;
    for (var m = 0; m < 3; m++) {
      var rm = Rk * (1 - m * .12); ctx.globalAlpha = (.4 - m * .1) * sf; ctx.strokeStyle = m ? cstr(m === 1 ? U.cA : U.cB, 1) : '#ffffff'; ctx.lineWidth = (4 - m) * sf + 1;
      ctx.beginPath(); ctx.arc(P.x, hipY, rm, min(aSt, aCur), max(aSt, aCur)); ctx.stroke();
    }
    var ft = ult.ft;
    if (ft.length >= 4) { ctx.lineCap = 'round'; for (var q2 = 2; q2 < ft.length; q2 += 2) { var fq = 1 - q2 / ft.length; ctx.globalAlpha = .5 * fq * sf; ctx.strokeStyle = q2 < 6 ? '#ffffff' : cstr(U.cA, 1); ctx.lineWidth = 6 * fq + 1; ctx.beginPath(); ctx.moveTo(ft[q2 - 2], ft[q2 - 1]); ctx.lineTo(ft[q2], ft[q2 + 1]); ctx.stroke(); } ctx.lineCap = 'butt'; }
    if (kyPose() === 1) { kyFoot(kfp); glowAt('wh', kfp[0], kfp[1], 4 * sf + 2, .7 * sf); glowAt(U.cA, kfp[0], kfp[1], 13 * sf, .5 * sf); }
  }
  if (!ult.boom || t - ult.tb > 1.1) { ctx.globalAlpha = 1; return; }
  var p = (t - ult.tb) / .85, fa = max(0, 1 - p), L = ult.L, dirs = ult.dirs, c = U.cone;
  if (fa > 0) {
    for (var j = 0; j < dirs.length; j++) { // Tritt-Kegel (weiche Kanten) + Druckwellen-Bögen
      var a = dirs[j], Lj = (j ? L * .75 : L) * easeOut(min(1, p * 2.6));
      kyCone(P.x, P.y, a, Lj, c, j ? U.cB : U.cA, fa);
      ctx.globalAlpha = .9 * fa; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      for (var s = 0; s < 4; s++) { var ra = Lj * (.3 + .23 * s + .23 * ((p * 3) % 1)); if (ra < Lj) { ctx.globalAlpha = .9 * fa * (1 - ra / Lj * .6); ctx.beginPath(); ctx.arc(P.x, P.y, ra, a - c * .9, a + c * .9); ctx.stroke(); } }
      ctx.globalAlpha = .7 * fa; ctx.strokeStyle = cstr(U.cA, 1); ctx.lineWidth = 6 * fa + 1; ctx.beginPath(); ctx.arc(P.x, P.y, Lj, a - c, a + c); ctx.stroke(); // Wellenfront
      glowAt(U.cA, P.x + cos(a) * Lj * .55, P.y + sin(a) * Lj * .55, Lj * .5, .45 * fa);
    }
    var rr2 = ult.R0 * easeOut(min(1, p * 1.6)); // Rund-Explosion
    ctx.globalAlpha = .6 * fa; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 24 * fa + 2; ctx.beginPath(); ctx.arc(P.x, P.y, rr2, 0, TAU); ctx.stroke();
    ctx.globalAlpha = fa; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(P.x, P.y, rr2, 0, TAU); ctx.stroke();
    if (p < .5) { var r3 = ult.R0 * .55 * easeOut(p * 2); ctx.globalAlpha = (1 - p * 2) * .8; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, r3, 0, TAU); ctx.stroke(); }
    kyFoot(kfp); // Fersen-Einschlag
    glowAt('wh', kfp[0], kfp[1], 9 * fa + 3, fa); glowAt(U.cA, kfp[0], kfp[1], 30 * fa, .7 * fa);
    if (p < .7) { var kp = p / .7; ctx.globalAlpha = 1 - kp; ctx.font = fp(10); ctx.textAlign = 'center'; ctx.fillStyle = '#05001a'; ctx.fillText('KIAI!', P.x + 1, hipY - 23 - kp * 14); ctx.fillStyle = '#e8f8ff'; ctx.fillText('KIAI!', P.x, hipY - 24 - kp * 14); ctx.textAlign = 'left'; }
  }
  ctx.globalAlpha = 1;
}
var LINES_KYRA = {
  idle: ['Hammerzeit.', 'Nägel? Ich seh nur Köpfe.', 'Noch einer? Gern.', 'Komm näher.', 'Kurz und laut.', 'Wer zuerst kommt, wird zuerst geplättet.', 'Geduld hab ich nicht. Einen Hammer schon.'],
  level: ['Schwerer Hammer.', 'Gut. Mehr.', 'Spürbar.', 'Passt.'],
  boss: ['Endlich ein Nagel in meiner Größe.', 'Du bist groß. Mein Hammer auch.', 'Stillhalten.'],
  bossKill: ['Plattgemacht.', 'Sitzt.', 'Nächster Nagel.'],
  rboss: ['Überraschung. Hab auch eine.', 'Bitte geradestehen.', 'Noch einer.'],
  rbossKill: ['Eingeschlagen.', 'Danke für die Truhe.', 'Zu weich gebaut.'],
  lowHp: ['Nur ein Kratzer.', 'Okay. Jetzt bin ich sauer.', 'Steh noch.', 'Das zahlt ihr.'],
  ult: ['Karatekick.', 'Fuß statt Hammer.', 'Fang.', 'Sitzt.'],
  evo: ['Neues Werkzeug.', 'Das macht Krach.', 'Mehr Hammer.'],
  streak: ['Kettenreaktion.', 'Weiter.', 'Wie Nägel in Butter.', 'Läuft.']
};
/* ======================= Level-Auren (ab Lv 40 alle 10 Level) + Wachstum ======================= */
function auraStage() { return G && G.level >= 40 ? floor((G.level - 30) / 10) : 0; }
function pScale() { if (!G) return 1; var b = min(1.4, 1 + .05 * floor(G.level / 10)); return G.level >= 80 ? b * (G.bigK || 1) : b; } // Runde 15: ab Lv 80 +50 % (G.bigK wächst weich 1 → 1,5)
function lvViolet() { return !!G && G.level >= 100; } // Runde 15: Lv 100 – violette Aura + Oni-Feueraugen
function checkLvMilestones() { // Runde 15: kleiner Hinweis beim Erreichen von Lv 80 / 100 (Pop-up unten)
  if (!G || !P) return;
  if (G.level >= 80 && !G.ms80) { G.ms80 = true; if (G.level < 100) { ultPop(TX('LV 80 · Riesenwuchs: +50 % Größe, feinere Details'), kitOf().aura[0]); burst(P.x, P.y, 20, kitOf().aura[0], 160, .5, 1); } }
  if (G.level >= 100 && !G.ms100) { G.ms100 = true; ultPop(TX('LV 100 · Oni-Feuer: violette Aura, brennende Augen'), 'vi'); ring(P.x, P.y, 60, 'vi', .5); burst(P.x, P.y, 30, 'vi', 200, .6, 2); }
}
function checkAuraStage() {
  if (!G || !P) return;
  checkLvMilestones();
  var st = auraStage();
  if (st > (G.auraSeen | 0)) {
    G.auraSeen = st;
    if (hasSfx('auraUp')) sfx('auraUp', G.level); else sfx('upgrade', 2);
    var u = isUrek(), ky = isKyra(), nm = st === 1 ? TX('BLITZ-AURA') : u ? (st === 2 ? TX('GRAVITATIONS-AURA') : TX('SINGULARITÄT ') + (st - 1)) : ky ? (st === 2 ? TX('SCHOCKWELLEN-AURA') : TX('STURMFRONT ') + (st - 1)) : (st === 2 ? TX('FLAMMEN-AURA') : TX('SONNEN-AURA ') + (st - 1));
    floatLabel(nm + '!', u ? '#c89aff' : ky ? '#9ae6ff' : '#ffd84a');
    var ac = u ? 'vi' : ky ? 'eb' : 'au';
    ring(P.x, P.y, 50, ac, .5); ring(P.x, P.y, 30, 'ic', .4); burst(P.x, P.y, 30, ac, 200, .6, 2);
    skyBolts(P.x, P.y, 1 + min(3, st), 'ic');
  }
}
/* ======================= Runde 13: Aura-Präsenz statt Dauer-Blitzgewitter =======================
   Die Level-Aura (ab Lv 40) blitzt jetzt in PHASEN: kurze, dünne Entladungen alle paar Sekunden, die mit dem Level häufiger,
   zahlreicher und heller werden (Stufe = auraStage(): Lv 40 → 1, Lv 60 → 3, Lv 80 → 5). Dazwischen bleibt nur die ruhige
   Charakter-Präsenz: Randlicht in Charakterfarbe (Silhouette), weicher Bodenschein, dezente Idle-Energie
   (Apu: Cyan/Magenta-Neonkante + vereinzelte Neon-Federn · Urek: Gold-Weiß + Gravitations-Ring · Kyra: Eisblau + feine Statik). */
var auraFx = []; // kurzlebige Idle-Effekte (Kyra-Statik, Urek-Ringe)
function auraPres() { // 0..1: Präsenz wächst sanft mit Level und Ulti-Stufe
  if (!G) return 0; return clamp(.25 + .55 * clamp((G.level - 1) / 80, 0, 1) + .1 * ultTier(), 0, 1);
}
function auraBurst() { // Phasen-Hüllkurve der Blitz-Aura (0 = Pause, bis 1 = Spitze der Entladung)
  var st = auraStage(); if (st < 1 || !G) return 0;
  var per = max(1.45, 4.4 - .6 * (st - 1)), dur = min(.55, .26 + .055 * st), ph = (G.t + 1.7) % per;
  if (ph < dur) return sin(PI * ph / dur);
  if (st >= 4) { var ph2 = ph - per * .5; if (ph2 > 0 && ph2 < dur * .6) return .55 * sin(PI * ph2 / (dur * .6)); } // ab Lv 70: kleiner Nachschlag
  return 0;
}
function auraSpark(st) {
  var u = isUrek(), cy = apuDrawY();
  part(P.x + rr(-8, 8) * pScale(), cy + rr(-8, 10), rr(-10, 10), rr(-60, -25) - st * 4, rr(.25, .5), u ? (rnd() < .5 ? 'au' : 'ic') : isKyra() ? (rnd() < .5 ? 'eb' : 'mo') : (rnd() < .5 ? 'mg' : 'cy'), 1, rnd() < .4 ? 1 : 0, 1, -20);
}
function auraIdle(dt) { // Idle-Energie (selten, wenige Elemente, folgt dem Qualitäts-Regler)
  if (!G || G.dead || fin || ult) return;
  var k = auraPres(), i, q = QP;
  for (i = auraFx.length - 1; i >= 0; i--) { auraFx[i].t += dt; if (auraFx[i].t >= auraFx[i].d) { auraFx[i] = auraFx[auraFx.length - 1]; auraFx.pop(); } }
  if (G.char === 'apu') { if (rnd() < dt * (.5 + 1.2 * k) * q) kuroFeathers(P.x + rr(-6, 6), apuDrawY() - rr(0, 8), 1); }
  else if (isUrek()) { G.ugT = (G.ugT || 0) - dt; if (G.ugT <= 0) { G.ugT = 1.9 - .6 * k; auraFx.push({ k: 'g', t: 0, d: 1.1, a: rnd() * TAU }); } }
  else if (isKyra() && rnd() < dt * (2 + 4 * k) * q && auraFx.length < 4) {
    var a = rnd() * TAU, r = rr(5, 10) * pScale(), pts = [], x = P.x + cos(a) * r, y = apuDrawY() + sin(a) * r * 1.2;
    for (var j = 0; j < 3; j++) { pts.push(x, y); x += rr(-4, 4); y += rr(-4, 4); }
    auraFx.push({ k: 's', t: 0, d: .09, p: pts });
  }
}
var RIMC = {};
function rimSpr(psn, f, fl, col) { // eingefärbte Silhouette (gecacht) für das Randlicht
  var key = psn + '|' + f + (fl ? 'f' : '') + col; if (RIMC[key]) return RIMC[key];
  var src = sget(psn, f, fl, true), c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = cstr(col, 1); x.fillRect(0, 0, c.width, c.height);
  return (RIMC[key] = c);
}
function drawPresenceBack(spr, psn, f, psc) { // normaler Pass, direkt vor dem Spieler-Sprite: Bodenschein + Randlicht
  if (!G || G.dead || fin) return;
  var K = kitOf(), k = auraPres(), vio = lvViolet(), c1 = vio ? 'vi' : K.aura[0], c2 = vio ? 'vx' : K.aura[1], fy = apuDrawY(), t = realT; // Runde 15: Lv 100 violett
  // weicher Bodenschein (Halo) unter den Füßen
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  var hr = (13 + 7 * k) * psc, pu = .85 + .15 * sin(t * 2.2);
  ctx.globalAlpha = (.1 + .16 * k) * pu; ctx.drawImage(glowSpr(c1), P.x - hr, P.y + 7 - hr * .38, hr * 2, hr * .76);
  if (isUrek()) { ctx.globalAlpha = (.05 + .07 * k) * pu; ctx.drawImage(glowSpr('wh'), P.x - hr * .5, P.y + 7 - hr * .18, hr, hr * .36); }
  ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'source-over';
  // Randlicht: farbige Silhouette, 1 px versetzt hinter dem Sprite → saubere Neonkante (Apu: Cyan links/oben, Magenta rechts/unten)
  var w = spr.width * psc, h = spr.height * psc, x0 = round(P.x - w / 2), y0 = psc === 1 ? round(fy - spr.height / 2) : round(fy + spr.height / 2 - h);
  var a = (.35 + .4 * k) * (.85 + .15 * sin(t * 3.1)), A = rimSpr(psn, f, P.fl, c1), B = c2 === 'wh' ? rimSpr(psn, f, P.fl, 'ax') : rimSpr(psn, f, P.fl, c2);
  ctx.globalAlpha = a; ctx.drawImage(A, x0 - 1, y0, w, h); ctx.drawImage(A, x0, y0 - 1, w, h);
  ctx.globalAlpha = a * .85; ctx.drawImage(B, x0 + 1, y0, w, h); if (QG >= .6) ctx.drawImage(B, x0, y0 + 1, w, h);
  ctx.globalAlpha = 1;
}
function drawAuraBack(st) {
  var lv = G.level, sc = pScale() / min(1.4, 1 + .05 * floor(lv / 10)); // Runde 15: Feuer-Aura ab Lv 50 für alle (wächst mit Lv-80-Größe mit), Lv 100 violett
  if (lv >= 50) { var fk = min(1, (lv - 50) / 50); drawFlameAuraBack(pScale() * (.84 + .1 * fk + (lv >= 100 ? .08 : 0)), .5 + .1 * fk, lv >= 100); return; }
  if (isKyra() || isUrek()) return; // Runde 13: Druck-/Verzerrungsringe → ruhige Präsenz im Lichtpass
  if (st >= 2 || ultTier() === 2) drawFlameAuraBack((1 + .22 * max(0, st - 2)) * .8);
}
function drawAuraLight() {
  if (!G || G.dead || fin) return;
  var u = isUrek(), ky = isKyra(), cy = apuDrawY() - 2, sc = pScale(), i, j, K = kitOf(), k = auraPres(), t = realT;
  // ---- Präsenz: weiche Körper-Aura in Charakterfarbe + Idle-Energie ----
  var vio = lvViolet(); glowAt(vio ? 'vi' : K.aura[0], P.x, cy, (16 + 6 * k) * sc * (vio ? 1.15 : 1), .08 + .1 * k); // Runde 15: Lv 100 – deutlich mehr (violette) Aura
  if (vio) { var vp = .5 + .5 * sin(t * 2.4); glowAt('pu', P.x, cy + 6, 30 * sc * (1 + .08 * vp), .09 + .05 * vp); }
  for (i = 0; i < auraFx.length; i++) {
    var A = auraFx[i], q = A.t / A.d;
    if (A.k === 'g') { // Urek: Gravitations-Verzerrungsring zieht sich zu den Füßen zusammen
      var r = (24 + 6 * k) * sc * (1 - easeOut(q)) + 4;
      ctx.globalAlpha = (.12 + .16 * k) * sin(PI * q); ctx.strokeStyle = cstr(q < .5 ? 'au' : 'wh', 1); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(P.x, P.y + 7, r, r * .38, 0, A.a + q * 2, A.a + q * 2 + TAU * .8); ctx.stroke();
    } else if (A.k === 's') { // Kyra: feine Statik
      if (R3) { if (!A.z) A.z = zapMake([A.p[0], A.p[1], A.p[A.p.length - 2], A.p[A.p.length - 1]], 1.6, 1); zapDraw(A.z, 'ic', 1.6, .8 * (1 - q)); continue; }
      ctx.globalAlpha = .55 * (1 - q); ctx.strokeStyle = q < .5 ? '#e8f8ff' : cstr('ic', 1); ctx.lineWidth = .7;
      ctx.beginPath(); ctx.moveTo(A.p[0], A.p[1]); for (j = 2; j < A.p.length; j += 2) ctx.lineTo(A.p[j], A.p[j + 1]); ctx.stroke();
    }
  }
  // ---- Blitz-Aura in Phasen (ab Lv 40) ----
  var st = auraStage(), env = auraBurst();
  if (st < 1 || env <= 0) { ctx.globalAlpha = 1; return; }
  if (realT - aboltT > .055) { // Zacken während der Entladung neu würfeln
    aboltT = realT; abolts.length = 0;
    var n = min(6, 1 + st);
    for (i = 0; i < n; i++) {
      var a = rnd() * TAU, r0 = rr(4, 7) * sc, r1 = (9 + 2 * st + rr(0, 4)) * sc, seg = 3 + (st >= 3 ? 1 : 0), pts = [];
      for (j = 0; j <= seg; j++) { var rr2 = lerp(r0, r1, j / seg), aj = a + (j ? rr(-.4, .4) : 0); pts.push(cos(aj) * rr2, sin(aj) * rr2 * .9); }
      abolts.push({ p: pts, c: lvViolet() ? (i % 2 ? 'vi' : 'vx') : u ? (i % 2 ? 'au' : 'ic') : ky ? (i % 3 ? 'ic' : 'eb') : (i % 2 ? 'cy' : 'mg') });
    }
  }
  if (R3) { for (i = 0; i < abolts.length; i++) { B = abolts[i]; if (!B.z) B.z = zapMake([B.p[0], B.p[1], B.p[B.p.length - 2] * 1.35, B.p[B.p.length - 1] * 1.35], 1.7, 1); ctx.save(); ctx.translate(P.x, cy); zapDraw(B.z, B.c, 1.7, min(1, .5 + .1 * st) * env); ctx.restore(); } glowAt(u ? 'au' : ky ? 'eb' : 'ic', P.x, cy, (14 + 2.5 * st) * sc, (.06 + .025 * st) * env); ctx.globalAlpha = 1; return; }
  var br = min(.85, .38 + .09 * st) * env;
  ctx.lineCap = 'round';
  for (i = 0; i < abolts.length; i++) {
    var B = abolts[i];
    ctx.globalAlpha = br * .6; ctx.strokeStyle = cstr(B.c, 1); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(P.x + B.p[0], cy + B.p[1]); for (j = 2; j < B.p.length; j += 2) ctx.lineTo(P.x + B.p[j], cy + B.p[j + 1]); ctx.stroke();
    ctx.globalAlpha = br; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .55;
    ctx.beginPath(); ctx.moveTo(P.x + B.p[0], cy + B.p[1]); for (j = 2; j < B.p.length; j += 2) ctx.lineTo(P.x + B.p[j], cy + B.p[j + 1]); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  glowAt(u ? 'au' : ky ? 'eb' : 'ic', P.x, cy, (14 + 2.5 * st) * sc, (.06 + .025 * st) * env);
  ctx.globalAlpha = 1;
}

/* ======================= Runde 14: Aktive Fähigkeiten · Q + E (Charakter) · Leertaste (Dash, alle) =======================
   Datengetrieben: CHAR_KITS[id].skills = [Q, E, Leertaste] (Slot-Reihenfolge, null = leerer Slot). Eine Fähigkeit ist ein Eintrag in SKILLS:
     { id, name, icon, cd (s), desc, cdScale (true: Abklingzeit folgt Turbotakt/Kampfgeist), up (true: Q-Upgrades wirken),
       cast(S) → false = nicht ausgelöst, update(S, dt), draw(S) (Lichtpass, Welt), dark(S) (normaler Pass, Welt) }
   S = Laufzeit-Zustand: { id, def, i (Slot 0 = Q, 1 = E, 2 = Leertaste), cd, t (Zeit seit Auslösen, −1 = nie), st: {} }
   Upgrades von Q und E: Level-up-Karten (SK_UP, Stufe 2–5) + Shop „Skill-Training" (shopLv('skl')). Ulti liegt auf R / Rechtsklick.
   Doku: docs/CHARACTER_KITS.md */
var SKILL_KEYS = ['q', 'e', ' '], SKILL_LBL = ['Q', 'E', 'SPC'], SKILL_TLBL = ['Q', 'E', 'DASH'];
var SK_UP = [ // Q-Fähigkeit: Level-up-Stufen 2–5 (kumulativ)
  { d: .3, cd: 0, a: 0, t: '+30 % Schaden' },
  { d: 0, cd: .15, a: 0, t: '−15 % Abklingzeit' },
  { d: .15, cd: 0, a: .25, t: '+25 % Reichweite/Fläche, +15 % Schaden' },
  { d: .4, cd: .1, a: .1, t: 'Meisterschaft: +40 % Schaden, −10 % Abklingzeit, +10 % Fläche' }
];
function skMod(k) { var v = 0, n = G ? min(SK_UP.length, G.skLv | 0) : 0; for (var i = 0; i < n; i++) v += SK_UP[i][k]; return v; }
function skDmgK() { return (1 + skMod('d')) * (1 + .1 * shopLv('skl')); }
function skAreaK() { return (1 + skMod('a')) * min(1.45, ST.area || 1); }
var SK_RED = 4; // mit roter Waffe: Q und E gehen sonst neben ihr völlig unter (gemessen < 1 % des Schadens)
function skBase(b, k) { return (b + k * (G ? G.level : 1)) * skDmgK() * (redWep() ? SK_RED : 1); }
function skQ() { return G && G.sk ? skSlot(0) : null; }
function skSlot(i) { if (!G || !G.sk) return null; for (var j = 0; j < G.sk.length; j++) if (G.sk[j].i === i) return G.sk[j]; return null; }
function skSeg(ax, ay, bx, by, w, fn) { // alle Gegner entlang einer Linie (Breite w)
  var mx = (ax + bx) / 2, my = (ay + by) / 2, hl = sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / 2;
  query(mx, my, hl + w + 4, function (e) { if (segDist2(e.x, e.y, ax, ay, bx, by) < (w + e.r) * (w + e.r)) fn(e); });
}
function skAimPt(D, out) { // Zielpunkt: Desktop-Cursor (auf D begrenzt), Touch: Auto-Ziel, sonst Blickrichtung
  var a = P.aim, d = D;
  if (mouse.has && !TOUCH) { var mx = mouse.x + P.x - VW / 2 - P.x, my = mouse.y + P.y - VH / 2 - P.y; a = atan2(my, mx); d = clamp(sqrt(mx * mx + my * my), D * .35, D); }
  else if (TOUCH && TC.tgt && !TC.tgt.dead) { var tx = TC.tgt.x - P.x, ty = TC.tgt.y - P.y; a = atan2(ty, tx); d = clamp(sqrt(tx * tx + ty * ty) + 12, D * .35, D); }
  out[0] = a; out[1] = d; return out;
}
var SKA = [0, 0];
function skStroke(ax, ay, bx, by, w, col, al) { if (R3) { var cn = r3ColN(col); if (cn) { r3Line(ax, ay, bx, by, max(2.4, w * 1.1), cn, al * (cn === 'wh' ? 1 : 1.5)); return; } } ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
var SKILLS = {
  /* ---- Leertaste: Neon-Dash (alle Charaktere) ---- */
  dash: { id: 'dash', name: 'Neon-Dash', icon: 'servo', cd: 3, cdScale: false, desc: 'Blitzschneller Sprint in Lauf- bzw. Zielrichtung, 0,25 s unverwundbar.',
    cast: function (S) {
      var sp = P.vx * P.vx + P.vy * P.vy, a = sp > 120 ? atan2(P.vy, P.vx) : P.aim;
      S.st = { a: a, x0: P.x, y0: P.y, x1: P.x, y1: P.y, k: 0, on: true, gh: [] };
      P.inv = max(P.inv, .25); P.skI = max(P.skI || 0, .25); P.mv = false;
      ring(P.x, P.y + 3, 12, kitOf().aura[0], .22); sfx('dash');
      return true;
    },
    update: function (S, dt) {
      var s = S.st; if (!s.on) return;
      var L = 76, k1 = min(1, s.k + dt / .14), m = easeOut(k1) - easeOut(s.k); s.k = k1;
      P.x += cos(s.a) * L * m; P.y += sin(s.a) * L * m; P.mv = false;
      if (s.gh.length < 6 && k1 >= s.gh.length / 2 * .33) s.gh.push(P.x, P.y);
      s.x1 = P.x; s.y1 = P.y;
      if (k1 >= 1) s.on = false;
    },
    dark: function (S) { // Nachbilder (weiße Silhouetten, verblassen)
      if (S.t < 0 || S.t > .3 || !S.st.gh) return; var gh = S.st.gh, f = 1 - S.t / .3, spr = sget(pSprName(), 0, cos(S.st.a) < 0, true);
      for (var i = 0; i < gh.length; i += 2) { ctx.globalAlpha = .22 * f * (i + 2) / gh.length; if (R3) r3Ghost(gh[i], gh[i + 1], 1.5 * f * (i + 2) / gh.length); else dImg(spr, gh[i], gh[i + 1] - 1); }
      ctx.globalAlpha = 1;
    },
    draw: function (S) { // Leuchtspur: breiter Farbschweif + dünner weißer Kern, läuft dem Spieler nach
      if (S.t < 0 || S.t > .32) return; var s = S.st, f = 1 - S.t / .32, tx = lerp(s.x0, s.x1, min(1, S.t / .32)), ty = lerp(s.y0, s.y1, min(1, S.t / .32));
      ctx.lineCap = 'round';
      skStroke(tx, ty, s.x1, s.y1, 7 * f + 1, cstr(kitOf().aura[0], 1), .3 * f);
      skStroke(tx, ty, s.x1, s.y1, 1.5, '#ffffff', .7 * f);
      ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
    } },

  /* ---- Urek Q: Bruchpunkt (Runde 15) – Urek springt kurz an und rammt die Faust in den Boden: Telegraph-Risse (0,24 s),
     violette Kreis-Detonation (Kern-Schaden, Betäubung, Rückstoß), Bodenrisse, dann ein nachhallender Energiering (zweiter Treffer).
     Schadensreduktion bleibt: 2,5 s −40 % erlittener Schaden (G.skDR, in hurt()). id bleibt 'brecher' (Kits/Spielstände). ---- */
  brecher: { id: 'brecher', name: 'Bruchpunkt', icon: 'fist', cd: 9, up: true, desc: 'Urek rammt die Faust in den Boden: violette Detonation im Kreis, Bodenrisse und ein nachhallender Energiering. 2,5 s −40 % erlittener Schaden.',
    cast: function (S) {
      var A = skAreaK();
      S.st = { ph: 1, k: 0, x: P.x, y: P.y + 4, R: 74 * A, hit: {}, cr: [], ch: skChainUse('urek') }; // ch = Kette E → Q: zweite Detonation am Einschlagort
      for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + rr(-.25, .25); S.st.cr.push(a, rr(.55, 1)); } // Telegraph-Risse (Richtung, Länge)
      G.skDR = G.t + 2.5; P.mv = false; sfx('urekSkill', 0); return true;
    },
    update: function (S, dt) {
      var s = S.st; if (!s.ph) return; s.k += dt;
      if (s.ph === 1) { // Ausholen: kleiner Sprung, Faust über dem Kopf
        var T0 = .24, q = min(1, s.k / T0); P.mv = false; P.skLift = sin(q * PI * .9) * 7;
        s.x = P.x; s.y = P.y + 4;
        if (rnd() < .5 * QP) { var pa = rnd() * TAU, pr = s.R * rr(.5, 1); part(s.x + cos(pa) * pr, s.y + sin(pa) * pr * .55, -cos(pa) * pr * 2.4, -sin(pa) * pr * 1.3, .3, rnd() < .5 ? 'vi' : 'vx', 1, 1, 0); } // Energie wird angesaugt
        if (s.k < T0) return;
        P.skLift = 0; SRC = 'skill';
        var R = s.R, b = skBase(95, 10), n = 0;
        query(s.x, s.y, R, function (e, dx, dy) {
          var d = sqrt(dx * dx + dy * dy), u = clamp(d / R, 0, 1); n++; s.hit[e.id] = 1;
          roll(b * (1.9 - .9 * u), .12, .6); hitEnemy(e, rD, rC, atan2(dy, dx), 380 * (1 - .4 * u), true);
          if (!e.boss) { e.stn = G.t + .6; e.slow = max(e.slow || 0, .8); }
        });
        if (n) doHitstop(.07, .3);
        sfx('urekSkill', 1); addTrauma(.55); punch(.4, .6, .35, .45); flashC = max(flashC, .16); flashCK = 'vi';
        sshock.push({ x: s.x, y: s.y, t: 0, d: .38, R: R * 1.6, c: 'vi', a: .8 });
        groundCrack(s.x, s.y, R * .85, 10, '#b45aff');
        burst(s.x, s.y, MOB ? 14 : 22, 'vi', 230, .5, 2); burst(s.x, s.y, 8, 'wh', 160, .3, 1);
        for (var i = 0; i < (MOB ? 6 : 10); i++) { var ba = rnd() * TAU, bv = rr(60, 150); part(s.x + cos(ba) * 6, s.y + sin(ba) * 4, cos(ba) * bv, sin(ba) * bv * .6 - rr(40, 90), rr(.4, .7), rnd() < .5 ? 'pu' : 'vx', 2, 0, 1.2, 240); } // Gesteinsbrocken
        s.ph = 2; s.k = 0;
      } else if (s.ph === 2) { // nachhallender Energiering: läuft von 0,5 R bis 1,6 R nach außen, trifft jeden Gegner einmal
        var q2 = min(1, s.k / .55), rr0 = s.R * (.5 + 1.1 * easeOut(q2)), b2 = skBase(95, 10) * .45; SRC = 'skill';
        if (s.k > .08 && !s.e2) { s.e2 = true; sfx('urekSkill', 2); }
        query(s.x, s.y, rr0 + 6, function (e, dx, dy) {
          if (s.hit[e.id] === 2) return; var d = sqrt(dx * dx + dy * dy); if (d < rr0 - 14) return;
          s.hit[e.id] = 2; roll(b2, .1, .4); hitEnemy(e, rD, rC, atan2(dy, dx), 160, false);
        });
        if (s.ch && s.k > .14) { // Kette: Echo-Bruchpunkt
          var cx = s.ch.x, cy = s.ch.y, cR = s.R * 1.1, cb = skBase(95, 10) * 1.6; s.ch = null; var cn = 0;
          query(cx, cy, cR, function (e, dx, dy) { cn++; roll(cb, .12, .6); hitEnemy(e, rD, rC, atan2(dy, dx), 340, true); if (!e.boss) { e.stn = G.t + .6; e.slow = max(e.slow || 0, .8); } });
          if (cn) doHitstop(.06, .1); sfx('urekSkill', 3); addTrauma(.45); flashC = max(flashC, .14); flashCK = 'vi'; sshock.push({ x: cx, y: cy, t: 0, d: .38, R: cR * 1.5, c: 'vi', a: .8 }); groundCrack(cx, cy, cR * .85, 10, '#b45aff');
          if (R3) { r3Pillar(cx, cy, cR * .36, 'vi', .4); r3Shock(cx, cy, cR * 1.8, 'vi', .5); r3Shock(cx, cy, cR * 1.1, 'wh', .28); fx3('ringfire', cx, cy, 0, cR * .4, cR * 1.6, .5, 'vi', 1, { must: 1, vr: 6 }); fx3('spike', cx, cy - 8, .3, 30, cR, .22, 'wh', .5, { must: 1 }); debris3Add(cx, cy, 22, 280, '#b45aff'); } else burst(cx, cy, 18, 'vi', 220, .5, 2);
        }
        if (q2 >= 1) { s.ph = 3; s.k = 0; }
      } else if (s.ph === 3 && s.k > .9) s.ph = 0;
    },
    dark: function (S) { if (R3) { brecher3(S, false); return; } // normaler Pass: Krater (dunkle Senke mit violettem Rand), blendet aus
      var s = S.st; if (!s.ph || s.ph === 1) return;
      var f = s.ph === 2 ? 1 : 1 - s.k / .9, R = s.R * .42;
      ctx.globalAlpha = .5 * f; ctx.fillStyle = '#0c0416'; ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * .5, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .7 * f; ctx.fillStyle = '#05000a'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 1, R * .55, R * .26, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    },
    draw: function (S) { if (R3) { brecher3(S, true); return; } // Lichtpass
      var s = S.st, t = realT, i;
      if (G.skDR > G.t) { // Schutz: feine violette Kontur um Urek, pulsiert leicht
        var rm = G.skDR - G.t, al = min(1, rm / .4) * (.16 + .06 * sin(t * 9));
        ctx.globalAlpha = al; ctx.strokeStyle = cstr('vx', 1); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(P.x, P.y - 4, 13, 16, 0, 0, TAU); ctx.stroke();
      }
      if (!s.ph) { ctx.globalAlpha = 1; return; }
      if (s.ph === 1) { // Telegraph: Risse wachsen aus der Mitte, Zielkreis zieht sich zusammen, Faust glüht
        var g = min(1, s.k / .24), R0 = s.R;
        ctx.lineCap = 'round';
        for (i = 0; i < s.cr.length; i += 2) {
          var a = s.cr[i], L = R0 * s.cr[i + 1] * easeOut(g) * .8, mx = s.x + cos(a + .15) * L * .5, my = s.y + sin(a + .15) * L * .28;
          ctx.globalAlpha = .55 * g; ctx.strokeStyle = cstr('vi', 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(mx, my); ctx.lineTo(s.x + cos(a) * L, s.y + sin(a) * L * .55); ctx.stroke();
          ctx.globalAlpha = .8 * g; ctx.strokeStyle = '#f0dcff'; ctx.lineWidth = .7; ctx.stroke();
        }
        ctx.lineCap = 'butt';
        var rr1 = R0 * (1.25 - .25 * g);
        ctx.globalAlpha = .18 + .3 * g; ctx.strokeStyle = cstr('vi', 1); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s.x, s.y, rr1, rr1 * .55, 0, 0, TAU); ctx.stroke();
        glowW('vi', P.x, P.y - 12 - P.skLift, 6 + 10 * g, .6 * g); glowW('wh', P.x, P.y - 12 - P.skLift, 2 + 3 * g, .8 * g);
        glowW('vi', s.x, s.y, R0 * .5 * g, .25 * g);
      } else {
        var k2 = s.ph === 2 ? s.k : .55 + s.k, fI = max(0, 1 - k2 / .3);
        if (fI > 0) { // Detonation: heller Kern + violette Kuppel (flach)
          glowW('wh', s.x, s.y - 4, s.R * .42 * (1.2 - fI * .2), .9 * fI);
          ctx.globalAlpha = .7 * fI; ctx.drawImage(glowSpr('vi'), s.x - s.R * 1.1, s.y - s.R * .62, s.R * 2.2, s.R * 1.24);
          ctx.globalAlpha = .35 * fI; ctx.fillStyle = cstr('vx', 1); ctx.fillRect(s.x - 3 * fI - 1, camY - 10, 6 * fI + 2, s.y - camY + 10); // Lichtsäule
        }
        var q3 = min(1, k2 / .55), rr2 = s.R * (.5 + 1.1 * easeOut(q3)), fr = s.ph === 2 ? 1 - q3 * .5 : max(0, .5 - s.k * 1.2);
        if (fr > 0) { // nachhallender Energiering (Doppelkontur)
          ctx.globalAlpha = .55 * fr; ctx.strokeStyle = cstr('vi', 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(s.x, s.y, rr2, rr2 * .55, 0, 0, TAU); ctx.stroke();
          ctx.globalAlpha = .9 * fr; ctx.strokeStyle = '#efd8ff'; ctx.lineWidth = 1; ctx.stroke();
          ctx.globalAlpha = .3 * fr; ctx.strokeStyle = cstr('vx', 1); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s.x, s.y, rr2 * .82, rr2 * .45, 0, 0, TAU); ctx.stroke();
        }
        var fG = s.ph === 2 ? 1 : max(0, 1 - s.k / .9); // Restglühen im Krater
        glowW('vi', s.x, s.y, s.R * .45, .3 * fG * (.8 + .2 * sin(t * 13)));
      }
      ctx.globalAlpha = 1;
    } }
};
function registerSkill(def) { if (def && def.id && typeof def.cast === 'function') { SKILLS[def.id] = def; return true; } return false; }
/* ======================= Runde 15: Apu Q „Sturmklinge" (3 Stufen) · Kyra Q „Eiszeit" (+ Glut & Frost) =======================
   Sturmklinge: drei Nutzungen ohne Abklingzeit (Fenster SK_STURM_WIN s zwischen den Stufen), erst nach Stufe 3 (oder wenn das Fenster verfällt)
   startet die Abklingzeit. 1 = Dash-Schnitt Richtung Cursor (Schaden auf der Linie), 2 = 360°-Kreisschnitt, 3 = Neon-Wirbelsturm (wandert
   Richtung Cursor, saugt Gegner an, hebt kleine Gegner hoch und lässt sie kreisen, trifft mehrfach, Schlussexplosion).
   Eiszeit: Frostwelle in einem breiten, geraden Korridor (verlangsamt, friert kurz ein). Kills + Q-Nutzung laden die Glut-&-Frost-Leiste
   (G.ezC 0..1, etwa halbe Ulti-Ladezeit); voll → nächste Q = Eis-Welle + direkt danach Lava-Welle im selben Korridor, Schaden auf
   Ulti-Niveau (Karatekick-Basis) inkl. Boss-/Elite-Bonus (10 % + 15 % Max-HP, wie Kyras Ulti). */
var SK_STURM_WIN = 4, SK_STURM_CATCH = 14;
function stState(S) { var s = S.st; if (!s || !s.v) s = S.st = { v: 1, stg: 0, win: 0, act: null, tor: [] }; return s; }
function stRelease(T, e, out) { // Gegner aus dem Wirbel fallen lassen
  e.hz = 0; if (e.dead) return;
  if (!e.boss) { e.stn = max(e.stn || 0, G.t + .45); e.slow = max(e.slow || 0, .6); }
  if (out) { var a = atan2(e.y - T.y, e.x - T.x); e.kx += cos(a) * 160; e.ky += sin(a) * 160; }
}
function stCanCatch(e) { return !e.boss && !e.big && !e.gob && e.js == null && e.gs == null && !e.dead; }
function stTornado(S, T, dt) {
  var s = S.st, A = skAreaK(), b = skBase(72, 8), R = T.R, i;
  if (T.k) b *= T.k; T.t += dt;
  var live = T.t < T.d, sp = T.st ? 0 : live ? (T.t < .12 ? 40 + 1100 * T.t : 165 * (1 - .4 * T.t / T.d)) : 0;
  T.x += cos(T.a) * sp * dt; T.y += sin(T.a) * sp * dt;
  if (live) {
    // Sog + Einfangen
    query(T.x, T.y, R * 2.2, function (e, dx, dy) {
      var d = sqrt(dx * dx + dy * dy) || 1;
      if (!e.boss) { var pk = (e.big ? 45 : 120) * dt * (d > R * .4 ? 1 : .3); e.x -= dx / d * pk; e.y -= dy / d * pk; e.x += cos(T.a) * sp * dt * .35; e.y += sin(T.a) * sp * dt * .35; }
      if (d < R * .9 + e.r && !T.ids[e.id] && T.cau.length < SK_STURM_CATCH && stCanCatch(e)) {
        T.ids[e.id] = 1; T.cau.push({ e: e, a: atan2(dy, dx), r: min(R * .75, d), h: 0 });
      }
    });
    // Mehrfachtreffer
    T.tick -= dt;
    if (T.tick <= 0) {
      T.tick = .15; SRC = 'skill'; var bt = b * .27, n = 0;
      query(T.x, T.y, R + 4, function (e, dx, dy) { n++; roll(bt, .1, .3); hitEnemy(e, rD, rC, atan2(dy, dx) + 1.4, 20, false); if (!e.boss) { e.stn = max(e.stn || 0, G.t + .3); e.slow = max(e.slow || 0, .6); } });
      if (n && rnd() < .5) part(T.x + rr(-R, R) * .5, T.y - rr(4, 18), 0, 0, .14, 'wh', 6, 3);
    }
    // Wind-Partikel (Budget über part()/QP)
    if (!R3) for (i = 0; i < 2; i++) { var pa = rnd() * TAU, pr = R * rr(.5, 1.1); part(T.x + cos(pa) * pr, T.y + sin(pa) * pr * .4, -sin(pa) * 150 + cos(T.a) * sp, cos(pa) * 50 - rr(40, 90), rr(.25, .45), rnd() < .3 ? 'mg' : rnd() < .5 ? 'cy' : 'wh', 1, 1, 2); }
  }
  // eingefangene Gegner kreisen hoch im Trichter
  for (i = T.cau.length - 1; i >= 0; i--) {
    var c = T.cau[i], e = c.e;
    if (e.dead) { e.hz = 0; T.cau.splice(i, 1); continue; }
    if (!live) continue;
    c.a += (7 + 3 * (1 - c.r / R)) * dt; c.r = max(R * .25, c.r - R * .5 * dt); c.h = min(1, c.h + dt * 4);
    e.x = T.x + cos(c.a) * c.r; e.y = T.y + sin(c.a) * c.r * .45; e.kx = 0; e.ky = 0;
    e.hz = c.h * (10 + 8 * (1 - c.r / R)) + sin(realT * 9 + c.a) * 2; e.stn = max(e.stn || 0, G.t + .2);
  }
  if (!live && !T.end) { // Schlussexplosion: alles im Wirbel wird herausgeschleudert
    T.end = true; SRC = 'skill'; var R2 = R * 1.6, n2 = 0;
    query(T.x, T.y, R2, function (e, dx, dy) { n2++; roll(b * 1.15, .15, .5); hitEnemy(e, rD, rC, atan2(dy, dx), 280, true); });
    for (i = 0; i < T.cau.length; i++) stRelease(T, T.cau[i].e, true);
    T.cau.length = 0;
    if (n2) doHitstop(.05, .3);
    sfx('sturm', 4); addTrauma(.35); if (!T.st) punch(.25, .4, .25, .25); flashC = max(flashC, .12); flashCK = 'cy';
    sshock.push({ x: T.x, y: T.y, t: 0, d: .4, R: R2 * 1.5, c: 'cy' }); ring(T.x, T.y, R2, 'mg', .35); ring(T.x, T.y, R2 * .6, 'wh', .25);
    if (R3) st3End(T, R2); else burst(T.x, T.y - 8, MOB ? 10 : 18, 'cy', 260, .45, 1);
  }
}
function stDrawTornado(T) { if (R3) { tor3Light(T); return; } // Lichtpass: rotierender Trichter aus Wind-Bändern + kreisende Neonklingen
  var g = T.t < .15 ? T.t / .15 : 1, fo = T.t > T.d ? max(0, 1 - (T.t - T.d) / .35) : 1, f = g * fo; if (f <= 0) return;
  var R = T.R * (T.end ? 1 + (T.t - T.d) * 2.5 : 1), H = T.R * 2.5 * g, n = QG < .6 ? 6 : 9, t = realT, k, q;
  glowW('cy', T.x, T.y - H * .2, R * 1.5, .22 * f); glowW('mg', T.x, T.y, R * .9, .15 * f);
  var sw0 = sin(t * 6 + T.seed) * R * .15; // Trichter-Körper (durchscheinend)
  ctx.globalAlpha = .13 * f; ctx.fillStyle = cstr('cy', 1);
  ctx.beginPath(); ctx.moveTo(T.x - R * .3, T.y); ctx.quadraticCurveTo(T.x - R * .5, T.y - H * .5, T.x - R * 1.05 + sw0, T.y - H); ctx.lineTo(T.x + R * 1.05 + sw0, T.y - H); ctx.quadraticCurveTo(T.x + R * .5, T.y - H * .5, T.x + R * .3, T.y); ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round';
  for (k = 0; k < n; k++) {
    q = k / (n - 1); var y = T.y - q * H, rx = R * (.28 + .8 * q), ry = rx * .3, off = sin(t * 8 + k * 1.3 + T.seed) * R * .2 * q, rot = (t * (15 - k * .7) + k * 1.1) % TAU;
    ctx.globalAlpha = (.2 + .3 * (1 - q)) * f; ctx.strokeStyle = cstr(k % 3 === 1 ? 'mg' : 'cy', 1); ctx.lineWidth = 2.4 - q * 1.2;
    ctx.beginPath(); ctx.ellipse(T.x + off, y, rx, ry, 0, rot, rot + 4.1); ctx.stroke();
    ctx.globalAlpha = .55 * f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.ellipse(T.x + off, y, rx, ry, 0, rot + 1.2, rot + 2.5); ctx.stroke();
  }
  for (k = 0; k < 7; k++) { // Neonklingen im Wirbel
    q = (k * .143 + t * .55) % 1; var an = t * 10 + k * TAU / 7, rx2 = R * (.3 + .8 * q), bx = T.x + cos(an) * rx2, by = T.y - q * H + sin(an) * rx2 * .3;
    var tx = -sin(an), ty = cos(an) * .3, tl = sqrt(tx * tx + ty * ty) || 1; tx = tx / tl * 6; ty = ty / tl * 6;
    ctx.globalAlpha = .9 * f; ctx.strokeStyle = cstr(k % 2 ? 'cy' : 'mg', 1); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(bx - tx, by - ty); ctx.lineTo(bx + tx, by + ty); ctx.stroke();
    ctx.globalAlpha = f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(bx - tx * .7, by - ty * .7); ctx.lineTo(bx + tx * .7, by + ty * .7); ctx.stroke();
  }
  glowW('wh', T.x, T.y - H * .45, R * .45, .2 * f);
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}
registerSkill({ id: 'sturm', name: 'Sturmklinge', icon: 'katana', cd: 9, up: true,
  desc: 'Drei Nutzungen ohne Abklingzeit: Dash-Schnitt zum Cursor, 360°-Kreisschnitt, dann ein Neon-Wirbelsturm, der Gegner ansaugt, hochreißt und mehrfach trifft.',
  cast: function (S) {
    var s = stState(S); if (s.act) return false; // vorige Stufe läuft noch
    var A = skAreaK(), stg = s.stg | 0, kt = katTier() < 3;
    if (stg === 0) { // 1: Dash-Schnitt
      skAimPt(150 * A, SKA); if (R3) st3Cast(0);
      s.act = { k: 1, t: 0, pk: 0, a: SKA[0], L: SKA[1], x0: P.x, y0: P.y, x1: P.x, y1: P.y, w: 24 * A, hit: false, gh: [] };
      P.inv = max(P.inv, .3); P.skI = max(P.skI || 0, .3); P.aim = SKA[0]; P.fl = cos(SKA[0]) < 0; P.mv = false;
      if (kt) katAnimStart(SKA[0] - 1.3, SKA[0] + 1.3, 1, false, 'cy');
      sfx('sturm', 0);
    } else if (stg === 1) { // 2: Kreisschnitt
      s.act = { k: 2, t: 0, a: P.aim, R: 76 * A, hit: false }; if (R3) st3Cast(1);
      P.inv = max(P.inv, .2); P.skI = max(P.skI || 0, .2);
      if (kt) katAnimStart(P.aim, P.aim + TAU, 1, true, 'cy');
      sfx('sturm', 1);
    } else { // 3: Wirbelsturm
      skAimPt(200 * A, SKA); var ta = SKA[0];
      if (s.tor.length >= 4) { var o = s.tor.shift(); for (var j = 0; j < o.cau.length; j++) stRelease(o, o.cau[j].e, false); }
      s.tor.push({ x: P.x + cos(ta) * 16, y: P.y + sin(ta) * 16 + 2, a: ta, t: 0, d: 1.9, R: 44 * A, tick: .05, cau: [], ids: {}, seed: rnd() * 9, end: false });
      s.act = { k: 3, t: 0, a: ta }; if (R3) st3Cast(2); P.aim = ta; P.fl = cos(ta) < 0;
      if (kt) katAnimStart(ta + 1.6, ta - 1.6, -1, false, 'mg');
      sfx('sturm', 2); addTrauma(.25); punch(.2, .35, .2, .2); ring(P.x, P.y, 26, 'cy', .3);
    }
    var ch = skChainUse('apu'); if (ch) for (var ci = 0; ci < 2; ci++) s.tor.push({ x: ci ? ch.x2 : ch.x, y: ci ? ch.y2 : ch.y, a: 0, t: 0, d: 1.2, R: 32 * A, tick: .05 + ci * .06, cau: [], ids: {}, seed: rnd() * 9, end: false, st: true, k: .7 }); // Kette E → Q: Wirbel an beiden Tauschpunkten
    s.stg = stg + 1;
    if (s.stg < 3) { S.hold = true; s.win = SK_STURM_WIN; } else { s.stg = 0; s.win = 0; }
    return true;
  },
  update: function (S, dt) {
    var s = stState(S), c = s.act, i;
    if (s.stg > 0 && !c) { s.win -= dt; if (s.win <= 0) { s.stg = 0; s.win = 0; S.cd = skCdMax(S); } } // Fenster verfallen → Abklingzeit
    if (c) {
      c.t += dt; var b = skBase(72, 8);
      if (c.k === 1) {
        var k1 = min(1, c.t / .12), m = easeOut(k1) - easeOut(c.pk); c.pk = k1;
        if (!c.hit) { P.x += cos(c.a) * c.L * m; P.y += sin(c.a) * c.L * m; P.mv = false; c.x1 = P.x; c.y1 = P.y; if (R3) { if (!c.gx || (P.x - c.gx) * (P.x - c.gx) + (P.y - c.gy) * (P.y - c.gy) > 200) { c.gx = P.x; c.gy = P.y; r3After(P.x, P.y, .42, .9, c.gn = c.gn === 'cy' ? 'bl' : 'cy'); } } else if (c.gh.length < 8 && k1 >= c.gh.length / 8) c.gh.push(P.x, P.y); }
        if (k1 >= 1 && !c.hit) {
          c.hit = true; SRC = 'skill'; var n = 0, ax = c.a;
          skSeg(c.x0, c.y0, c.x1, c.y1, c.w, function (e) { n++; roll(b * .95, .1, .4); var side = (e.x - c.x0) * -sin(ax) + (e.y - c.y0) * cos(ax) > 0 ? 1 : -1; hitEnemy(e, rD, rC, ax + side * 1.3, 170, true); if (!e.boss) e.slow = max(e.slow || 0, .5); });
          if (n) doHitstop(.05, .2);
          if (R3) st3Cut(c); sfx('sturm', 3); addTrauma(.2); flashC = max(flashC, .08); flashCK = 'cy';
        }
        if (c.t > .36) s.act = null;
      } else if (c.k === 2) {
        P.mv = false; if (c.t < .24) P.fl = floor(c.t / .06) % 2 === 0;
        if (!c.hit && c.t >= .05) {
          c.hit = true; SRC = 'skill'; var n2 = 0;
          query(P.x, P.y, c.R, function (e, dx, dy) { n2++; roll(b * 1.05, .1, .4); hitEnemy(e, rD, rC, atan2(dy, dx), 230, true); if (!e.boss) { e.stn = max(e.stn || 0, G.t + .3); e.slow = max(e.slow || 0, .5); } });
          if (n2) doHitstop(.055, .2);
          if (R3) st3Ring(c);
          addTrauma(.25); sshock.push({ x: P.x, y: P.y, t: 0, d: .3, R: c.R * 1.4, c: 'mg' });
          slashes.push({ a: c.a, arc: TAU, r: c.R, dir: 1, t: 0, d: .24, w: true, c: R3 ? 'mg' : 'cy', dk: R3, hs: true });
          slashes.push({ a: c.a + PI, arc: TAU, r: c.R * .72, dir: R3 ? 1 : -1, t: -.03, d: .24, w: true, c: R3 ? 'wh' : 'mg', hs: true });
        }
        if (c.t > .3) s.act = null;
      } else if (c.t > .22) s.act = null;
    }
    for (i = s.tor.length - 1; i >= 0; i--) { stTornado(S, s.tor[i], dt); if (s.tor[i].t >= s.tor[i].d + .4) s.tor.splice(i, 1); }
  },
  dark: function (S) { // Nachbilder des Dash-Schnitts + Schatten des Wirbels
    var s = S.st, c = s && s.act, i;
    if (c && c.k === 1 && c.gh.length) {
      var spr = sget(pSprName(), 0, cos(c.a) < 0, true), fa = 1 - c.t / .36;
      for (i = 0; i < c.gh.length; i += 2) { ctx.globalAlpha = .25 * fa * (i + 2) / c.gh.length; if (R3) r3Ghost(c.gh[i], c.gh[i + 1], 1.5 * fa * (i + 2) / c.gh.length); else dImg(spr, c.gh[i], c.gh[i + 1] - 1); }
    }
    if (s && s.tor) for (i = 0; i < s.tor.length; i++) {
      var T = s.tor[i], f = T.t > T.d ? max(0, 1 - (T.t - T.d) / .35) : min(1, T.t / .15);
      if (R3) { tor3Dark(T); continue; }
      ctx.globalAlpha = .28 * f; ctx.fillStyle = '#05010c'; ctx.beginPath(); ctx.ellipse(T.x, T.y + 3, T.R * .8, T.R * .26, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  draw: function (S) {
    var s = S.st, c = s && s.act, i; if (!s || !s.v) return;
    ctx.lineCap = 'round';
    if (R3) { if (c && c.k === 1 && !c.hit) { r3Line(c.x0, c.y0 - 6, P.x, P.y - 6, 20, 'cy', .8); r3Line(c.x0, c.y0 - 6, P.x, P.y - 6, 7, 'wh', 1); } }
    else if (c && c.k === 1 && c.hit && c.t < .36) { // Schnittlinie reißt auf
      var f = 1 - (c.t - .12) / .24, ex = cos(c.a) * 12, ey = sin(c.a) * 12;
      skStroke(c.x0 - ex, c.y0 - ey, c.x1 + ex, c.y1 + ey, 14 * f + 2, cstr('mg', 1), .32 * f);
      skStroke(c.x0 - ex, c.y0 - ey, c.x1 + ex, c.y1 + ey, 5 * f + 1, cstr('cy', 1), .7 * f);
      skStroke(c.x0 - ex, c.y0 - ey, c.x1 + ex, c.y1 + ey, 1.5, '#ffffff', f);
    } else if (c && c.k === 1) { skStroke(c.x0, c.y0, P.x, P.y, 6, cstr('cy', 1), .35); skStroke(c.x0, c.y0, P.x, P.y, 1.2, '#ffffff', .8); }
    if (c && c.k === 3 && c.t < .2) glowW('mg', P.x + cos(c.a) * 10, P.y + sin(c.a) * 10, 22, .5 * (1 - c.t / .2));
    ctx.lineCap = 'butt';
    for (i = 0; i < s.tor.length; i++) stDrawTornado(s.tor[i]);
    if (R3) { if (s.stg > 0 && !c && !G.dead) st3Ready(s.stg, s.win / SK_STURM_WIN); }
    else if (s.stg > 0 && !G.dead) { var pu = .5 + .5 * sin(realT * 10); glowW(s.stg === 2 ? 'mg' : 'cy', P.x, P.y - 2, 12 + 3 * pu, .12 + .08 * pu); } // bereit für die nächste Stufe
    ctx.globalAlpha = 1;
  },
  hud: function (S, x, y, touch, B) { // Stufen-Pips (1/2/3) + Restzeit des Fensters
    var s = stState(S), i, cur = s.stg | 0, col = cur === 2 ? '#ffd21f' : cur === 1 ? '#ff2bd6' : '#00f0ff';
    if (S.cd > 0 && !cur) return;
    if (!touch) {
      for (i = 0; i < 3; i++) { ctx.fillStyle = i < cur ? 'rgba(120,100,160,.7)' : i === cur ? col : '#2a2440'; ctx.fillRect(x + 1 + i * 5, y + 19, 4, 3); }
      if (cur) { ctx.fillStyle = col; ctx.fillRect(x, y + 23, round(16 * clamp(s.win / SK_STURM_WIN, 0, 1)), 1); }
      return;
    }
    for (i = 0; i < 3; i++) {
      var a = -PI / 2 + (i - 1) * .42, px = B.x + cos(a) * (B.r + 7), py = B.y + sin(a) * (B.r + 7);
      ctx.fillStyle = i < cur ? 'rgba(120,100,160,.8)' : i === cur ? col : 'rgba(30,24,60,.9)';
      ctx.beginPath(); ctx.arc(px, py, i === cur ? 4 : 3, 0, TAU); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke();
    }
    if (cur) {
      ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.globalAlpha = .9;
      ctx.beginPath(); ctx.arc(B.x, B.y, B.r + 2.5, -PI / 2, -PI / 2 + TAU * clamp(s.win / SK_STURM_WIN, 0, 1)); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.font = fp(7); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText((cur + 1) + '/3', B.x, B.y - B.r + 7);
    }
  } });

/* ---- Kyra Q: Eiszeit ---- */
var EZ_KILL = 2.2, EZ_SEC = .02, EZ_Q = .1, EZ_BON_A = .1, EZ_BON_B = .15; // Ladung: Kills ≈ doppelte Ulti-Rate, +2 %/s, +10 % pro normaler Eiszeit
function ezState(S) { var s = S.st; if (!s || !s.v) s = S.st = { v: 1, w: [], lk: G.kills, cast: null, rdy: G.ezC >= 1, sp: 0 }; if (G.ezC == null) G.ezC = 0; return s; }
function ezUltBase() { return (380 + 30 * G.level) * KYR_TIERS[clamp(ultTier() | 0, 0, 2)].dmg; } // wie Kyras Karatekick
function ezBossBonus(w, e, frac) { // wie ultBossBonus (25 % der Max-HP pro Einsatz bei Bossen, aufgeteilt Eis/Lava), aber ohne laufende Ulti
  if (!e || e.dead || !(e.boss || e.elite) || fin) return;
  var bon = w.bon, bk = e.id; if (bon[bk]) return; bon[bk] = 1;
  if (e.shield > 0 || e.gs === 1) return;
  var dmg = round(e.mhp * (e.boss ? ULT_BONUS_BOSS_HV : ULT_BONUS_ELITE) * frac), lock = false;
  if (e.prime && !e.enr) { var fl = e.mhp * .5; if (e.hp - dmg <= fl) { dmg = max(0, round(e.hp - fl)); lock = true; } }
  if (dmg <= 0) { if (lock && !e.enr) { e.hp = e.mhp * .5; primeEnrage(e); } return; }
  var dealt = min(dmg, max(0, e.hp));
  G.dmgBy.ulti = (G.dmgBy.ulti || 0) + dealt; G.dpsCur.ulti = (G.dpsCur.ulti || 0) + dealt; G.totalDmg += dealt; if (dmg > G.maxHit) G.maxHit = dmg;
  e.hp -= dmg; e.fl = .25;
  if (lock) { e.hp = e.mhp * .5; primeEnrage(e); }
  ultBonusNum(e, dmg);
  ring(e.x, e.y, e.r * 2.2 + 10, w.k === 'ice' ? 'ic' : 'or', .35);
  if (e.hp <= 0) killEnemy(e, w.a);
}
function ezWave(s, k, a, L, hw, enh, delay) {
  if (s.w.length >= 4) s.w.shift();
  s.w.push({ k: k, x0: P.x + cos(a) * 6, y0: P.y + sin(a) * 6 + 2, a: a, L: L, hw: hw, t: -(delay || 0), d: enh ? .5 : .42, life: enh ? 1.5 : 1.15, front: 0, hit: {}, bon: {}, enh: enh, sh: [], sn: 0, snd: false,
    base: enh ? ezUltBase() : skBase(70, 8) });
}
function ezWaveHit(w, e, along) {
  var ice = w.k === 'ice';
  if (w.enh) {
    SRC = 'ulti'; roll(w.base * (ice ? 1.3 : 1.9) * (1 - .2 * along / w.L), .25, 1); hitEnemy(e, rD, rC, w.a, ice ? 120 : 420, true);
    if (e.boss || e.elite) ezBossBonus(w, e, ice ? EZ_BON_A / .25 : EZ_BON_B / .25);
  } else { SRC = 'skill'; roll(w.base * 1.7, .1, .4); hitEnemy(e, rD, rC, w.a, 90, true); }
  if (!e.boss && !e.dead) {
    if (ice) { e.stn = max(e.stn || 0, G.t + (w.enh ? 1.4 : .9)); e.slow = max(e.slow || 0, w.enh ? 2.5 : 1.8); e.ice = G.t + (w.enh ? 1.6 : 1.1); }
    else { e.ice = 0; e.stn = max(e.stn || 0, G.t + .3); }
  }
}
function ezUpdateWave(w, dt) {
  var ice = w.k === 'ice'; w.t += dt;
  if (w.t < 0) return;
  if (!w.snd) { // Welle startet
    w.snd = true;
    if (!ice) { sfx('eiszeit', 1); addTrauma(.55); punch(.4, .6, .3, .5); flashC = max(flashC, .25); flashCK = 'or'; }
  }
  var f0 = w.front, f1 = w.L * easeOut(min(1, w.t / w.d)); w.front = f1;
  if (f1 > f0) {
    var ca = cos(w.a), sa = sin(w.a), ax = w.x0 + ca * f0, ay = w.y0 + sa * f0, bx = w.x0 + ca * f1, by = w.y0 + sa * f1;
    skSeg(ax, ay, bx, by, w.hw, function (e) { if (w.hit[e.id]) return; w.hit[e.id] = 1; var al = (e.x - w.x0) * ca + (e.y - w.y0) * sa; ezWaveHit(w, e, clamp(al, 0, w.L)); });
    // Eiskristalle / Lava-Fontänen entlang der Front (gedeckelt, Qualitäts-Regler)
    var cap = round((w.enh ? 34 : 24) * (QG < .6 ? .5 : QG < .85 ? .75 : 1));
    while (w.sn * 13 < f1 && w.sh.length < cap) {
      w.sn++; var d = w.sn * 13, off = rr(-1, 1) * w.hw * .9;
      w.sh.push({ x: w.x0 + ca * d - sa * off, y: w.y0 + sa * d + ca * off, h: rr(9, 20) * (w.enh ? 1.25 : 1) * (1 - .4 * abs(off) / w.hw), wd: rr(2.5, 4.5), t: w.t, lean: rr(-.35, .35) });
    }
    var fx = w.x0 + ca * f1, fy = w.y0 + sa * f1;
    for (var i = 0; i < 3; i++) { var o2 = rr(-1, 1) * w.hw; part(fx - sa * o2, fy + ca * o2, ca * rr(60, 170) + rr(-30, 30), sa * rr(60, 170) - rr(10, 50), rr(.4, .8), ice ? (rnd() < .6 ? 'wh' : 'ic') : (rnd() < .5 ? 'or' : 'ye'), 1, ice ? 0 : 1, 2, ice ? 15 : -30); }
  }
}
function ezCorr(w, len, grow) { // Korridor-Viereck ab Kyra bis zur Front
  var ca = cos(w.a), sa = sin(w.a), h = w.hw * grow;
  ctx.beginPath(); ctx.moveTo(w.x0 - sa * h * .6, w.y0 + ca * h * .6); ctx.lineTo(w.x0 + ca * len - sa * h, w.y0 + sa * len + ca * h);
  ctx.lineTo(w.x0 + ca * len + sa * h, w.y0 + sa * len - ca * h); ctx.lineTo(w.x0 + sa * h * .6, w.y0 - ca * h * .6); ctx.closePath();
}
function ezFade(w) { return w.t < w.d ? 1 : max(0, 1 - (w.t - w.d) / (w.life - w.d)); }
var CROWN = null;
function crownSpr() { // schwebende Eiskrone (13x10 inkl. Rand)
  if (CROWN) return CROWN;
  var c = mk(13, 10), x = c.getContext('2d');
  var px = [ // [x, y, w, h, Farbe] – Spitzen wie Eiszapfen, Band mit drei Saphiren
    [6, 1, 1, 5, '#e8f8ff'], [5, 3, 3, 3, '#a8e2ff'], [3, 2, 1, 4, '#cdeeff'], [9, 2, 1, 4, '#cdeeff'], [1, 4, 1, 2, '#a8e2ff'], [11, 4, 1, 2, '#a8e2ff'],
    [2, 4, 9, 2, '#8fd0f4'], [1, 6, 11, 2, '#6ab8e8'], [1, 6, 11, 1, '#bfe8ff'], [3, 7, 1, 1, '#2a6cff'], [6, 7, 1, 1, '#2a9cff'], [9, 7, 1, 1, '#2a6cff'],
    [6, 1, 1, 1, '#ffffff'], [3, 2, 1, 1, '#ffffff'], [9, 2, 1, 1, '#ffffff'], [5, 4, 1, 1, '#ffffff']];
  var i, d = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  x.fillStyle = '#0d2240';
  for (var k = 0; k < 4; k++) for (i = 0; i < 12; i++) { var p = px[i]; x.fillRect(p[0] + d[k][0], p[1] + d[k][1], p[2], p[3]); }
  for (i = 0; i < px.length; i++) { x.fillStyle = px[i][4]; x.fillRect(px[i][0], px[i][1], px[i][2], px[i][3]); }
  return (CROWN = c);
}
var crw = [0, 0, 1];
function crownPos(out) { var k = pScale(), fy = apuDrawY() + 10; out[0] = P.x + (P.fl ? -.5 : .5) * k; out[1] = fy - 20 * k - 1 * k - 1.3 * sin(realT * 2.6); out[2] = k; return out; }
function crownOn() { return G && G.char === 'kyra' && !G.dead && !fin && !(isKyra() && kyPose() >= 0); }
registerSkill({ id: 'eiszeit', name: 'Eiszeit', icon: 'hammer', cd: 8, up: true,
  desc: 'Frostwelle in einem breiten Korridor Richtung Cursor: Eiskristalle, Schneesturm, verlangsamt und friert ein. Kills laden Glut & Frost: dann folgt der Eis-Welle eine Lava-Welle mit Ulti-Schaden.',
  cast: function (S) {
    var s = ezState(S), A = skAreaK(), enh = G.ezC >= 1, W1 = skSlot(1), ch = skChainUse('kyra');
    if (W1 && W1.def.id === 'eiswall' && W1.st.ph === 1) { ewShatter(W1, 1); skEnd(W1); } // Kette E → Q: die Eiszeit sprengt den Wall
    skAimPt(10, SKA); var a = SKA[0], L = (enh ? 300 : 240) * A, hw = (enh ? 36 : 30) * A;
    P.aim = a; P.fl = cos(a) < 0; P.mv = false; s.cast = { t: 0, a: a, enh: enh };
    ezWave(s, 'ice', a, L, hw, enh, 0);
    if (enh) {
      G.ezC = 0; s.rdy = false; G.ezN = (G.ezN | 0) + 1; ezWave(s, 'lava', a, L, hw, true, .55);
      if (!R3) ultPop(TX('Glut & Frost!'), 'ic'); flashC = max(flashC, .3); flashCK = 'ic'; addTrauma(.5); punch(.45, .7, .35, .5);
    } else { G.ezC = min(1, G.ezC + EZ_Q); addTrauma(.3); punch(.25, .4, .2, .3); flashC = max(flashC, .1); flashCK = 'ic'; }
    if (ch) for (var ci = 0; ci < s.w.length; ci++) if (s.w[ci].t <= 0) { s.w[ci].base *= enh ? 1.2 : 1.45; s.w[ci].hw *= 1.25; }
    sfx('eiszeit', 0); ring(P.x, P.y, 30, 'ic', .35); hamDust(P.x, P.y + 4, 6, 120);
    return true;
  },
  update: function (S, dt) {
    var s = ezState(S), i;
    var dk = G.kills - s.lk; s.lk = G.kills;
    if (G.ezC < 1) { G.ezC = min(1, G.ezC + max(0, dk) * EZ_KILL * ultFill() + EZ_SEC * dt); }
    if (G.ezC >= 1 && !s.rdy) { s.rdy = true; sfx('eiszeit', 2); ring(P.x, P.y, 34, 'ic', .45); ring(P.x, P.y, 22, 'or', .35); }
    if (s.cast) { s.cast.t += dt; if (s.cast.t > .5) s.cast = null; }
    for (i = s.w.length - 1; i >= 0; i--) { ezUpdateWave(s.w[i], dt); if (s.w[i].t >= s.w[i].life) s.w.splice(i, 1); }
    if (crownOn()) { s.sp += dt * 3 * QP; if (s.sp >= 1) { s.sp -= 1; part(P.x + rr(-9, 9), apuDrawY() + rr(-12, 6), rr(-6, 6), rr(-12, -4), rr(.7, 1.2), rnd() < .5 ? 'ic' : 'wh', 1, 0, 1, 10); } } // leichter Frost
  },
  dark: function (S) { if (R3) { ez3(S, false); return; } // Boden: Reif bzw. Lava-Glut im Korridor, eingefrorene Gegner, Eiskrone
    var s = S.st, i;
    if (s && s.v) for (i = 0; i < s.w.length; i++) {
      var w = s.w[i]; if (w.t < 0) continue; var f = ezFade(w);
      ctx.globalAlpha = (w.k === 'ice' ? .16 : .32) * f; ctx.fillStyle = w.k === 'ice' ? '#d8f4ff' : '#2a0600'; ezCorr(w, w.front, 1); ctx.fill();
    }
    var nf = 0;
    for (i = 0; i < en.length && nf < 60; i++) { var e = en[i]; if (e.dead || !(e.ice > G.t)) continue; nf++; // Eisblock
      var fa = min(1, (e.ice - G.t) / .3); ctx.globalAlpha = .32 * fa; ctx.fillStyle = '#bfe8ff'; ctx.fillRect(round(e.x - e.r - 2), round(e.y - e.r * 1.4 - 2), round(e.r * 2 + 4), round(e.r * 2.4 + 4));
      ctx.globalAlpha = .7 * fa; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 1; ctx.strokeRect(round(e.x - e.r - 2) + .5, round(e.y - e.r * 1.4 - 2) + .5, round(e.r * 2 + 3), round(e.r * 2.4 + 3)); }
    if (crownOn()) { crownPos(crw); var cs = crownSpr(), cw = cs.width * crw[2], ch = cs.height * crw[2]; ctx.globalAlpha = 1; ctx.drawImage(cs, round(crw[0] - cw / 2), round(crw[1] - ch), round(cw), round(ch)); }
    ctx.globalAlpha = 1;
  },
  draw: function (S) { if (R3) { ez3(S, true); return; }
    var s = S.st, i, j; if (!s || !s.v) return;
    if (s.cast) { var cf = 1 - s.cast.t / .5; glowW('ic', P.x + cos(s.cast.a) * 14, P.y + sin(s.cast.a) * 14, (s.cast.enh ? 70 : 46) * (1.2 - cf * .4), .55 * cf); glowW('wh', P.x, P.y - 4, 18, .5 * cf); }
    for (i = 0; i < s.w.length; i++) {
      var w = s.w[i]; if (w.t < 0) { if (w.t > -.25) glowW('or', P.x, P.y, 30, .4 * (1 + w.t / .25)); continue; }
      var ice = w.k === 'ice', f = ezFade(w), ca = cos(w.a), sa = sin(w.a), fr = w.front, cA = ice ? 'ic' : 'or', cB = ice ? 'wh' : 'ye';
      // kalte (bzw. glühende) Aura entlang des Korridors
      var ng = max(2, min(9, round(fr / 38)));
      for (j = 0; j < ng; j++) { var dd = fr * (j + .5) / ng; glowW(cA, w.x0 + ca * dd, w.y0 + sa * dd, w.hw * (ice ? 1.5 : 1.3), (ice ? .2 : .26) * f); }
      ctx.globalAlpha = .22 * f; ctx.fillStyle = cstr(cA, 1); ezCorr(w, fr, 1); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = cstr(cB, 1); ctx.globalAlpha = .45 * f;
      ctx.beginPath(); ctx.moveTo(w.x0 - sa * w.hw * .6, w.y0 + ca * w.hw * .6); ctx.lineTo(w.x0 + ca * fr - sa * w.hw, w.y0 + sa * fr + ca * w.hw);
      ctx.moveTo(w.x0 + sa * w.hw * .6, w.y0 - ca * w.hw * .6); ctx.lineTo(w.x0 + ca * fr + sa * w.hw, w.y0 + sa * fr - ca * w.hw); ctx.stroke();
      if (w.t < w.d + .1) { // Front: helle Wand
        var ff = w.t < w.d ? 1 : 1 - (w.t - w.d) / .1, fx = w.x0 + ca * fr, fy = w.y0 + sa * fr;
        ctx.lineCap = 'round';
        skStroke(fx - sa * w.hw, fy + ca * w.hw, fx + sa * w.hw, fy - ca * w.hw, 10 * ff + 2, cstr(cA, 1), .5 * ff);
        skStroke(fx - sa * w.hw, fy + ca * w.hw, fx + sa * w.hw, fy - ca * w.hw, 2, '#ffffff', .9 * ff);
        ctx.lineCap = 'butt';
        glowW(cB, fx, fy, w.hw * 1.6, .45 * ff); glowW(cA, fx, fy - 8, w.hw * 2.2, .3 * ff);
      }
      var nst = round((ice ? 22 : 14) * (QG < .6 ? .5 : 1)); ctx.lineCap = 'round'; ctx.lineWidth = 1; ctx.strokeStyle = ice ? '#ffffff' : '#ffd080'; // Schneesturm- bzw. Funkenschlieren
      for (j = 0; j < nst && fr > 10; j++) { var sd = (j * 37 + w.t * (ice ? 380 : 260)) % fr, so = ((j * 53) % 100 / 50 - 1) * w.hw * 1.15, sl = ice ? 9 : 5;
        var sx0 = w.x0 + ca * sd - sa * so, sy0 = w.y0 + sa * sd + ca * so; ctx.globalAlpha = .5 * f; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + ca * sl, sy0 + sa * sl - (ice ? 0 : 3)); ctx.stroke(); }
      ctx.lineCap = 'butt';
      // Kristalle (Eis) bzw. Lava-Fontänen
      for (j = 0; j < w.sh.length; j++) {
        var h = w.sh[j], g = min(1, (w.t - h.t) / .08), hh = h.h * g * (f < 1 ? .5 + .5 * f : 1), lx = h.lean * hh;
        if (ice) {
          ctx.globalAlpha = .55 * f; ctx.fillStyle = cstr('ic', 1);
          ctx.beginPath(); ctx.moveTo(h.x - h.wd, h.y); ctx.lineTo(h.x + lx, h.y - hh); ctx.lineTo(h.x + h.wd, h.y); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = .9 * f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .8;
          ctx.beginPath(); ctx.moveTo(h.x - h.wd * .3, h.y); ctx.lineTo(h.x + lx, h.y - hh); ctx.stroke();
        } else {
          var fl = .7 + .3 * sin(realT * 18 + j * 2.1), hl = hh * fl * 1.3, sw = sin(realT * 11 + j) * 2;
          ctx.globalAlpha = .5 * f; ctx.fillStyle = '#ff5a14';
          ctx.beginPath(); ctx.moveTo(h.x - h.wd, h.y); ctx.quadraticCurveTo(h.x - h.wd * .6, h.y - hl * .5, h.x + sw + lx, h.y - hl); ctx.quadraticCurveTo(h.x + h.wd * .6, h.y - hl * .5, h.x + h.wd, h.y); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = .7 * f; ctx.fillStyle = '#ffe080';
          ctx.beginPath(); ctx.moveTo(h.x - h.wd * .4, h.y); ctx.quadraticCurveTo(h.x, h.y - hl * .4, h.x + sw * .6 + lx * .6, h.y - hl * .65); ctx.quadraticCurveTo(h.x + h.wd * .3, h.y - hl * .3, h.x + h.wd * .4, h.y); ctx.closePath(); ctx.fill();
        }
      }
    }
    var nf = 0; // Frost-Schimmer auf eingefrorenen Gegnern
    for (i = 0; i < en.length && nf < 40; i++) { var e = en[i]; if (e.dead || !(e.ice > G.t)) continue; nf++; glowW('ic', e.x, e.y - e.r * .2, e.r + 6, .35 * min(1, (e.ice - G.t) / .3)); }
    if (crownOn()) { // Glitzer an der Krone
      crownPos(crw); var k = crw[2], gx = crw[0], gy = crw[1] - 5 * k, ph = (realT * 1.7) % 1, sx = gx + (((realT * 1.7) | 0) * 7 % 11 - 5) * k, sy = gy - (((realT * 1.7) | 0) * 3 % 4) * k;
      glowW('ic', gx, gy, 9 * k, .22 + .06 * sin(realT * 3));
      if (ph < .4) { var sp = sin(ph / .4 * PI); ctx.globalAlpha = .9 * sp; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(sx - 3 * sp, sy); ctx.lineTo(sx + 3 * sp, sy); ctx.moveTo(sx, sy - 3 * sp); ctx.lineTo(sx, sy + 3 * sp); ctx.stroke(); glowW('wh', sx, sy, 3, .6 * sp); }
    }
    ctx.globalAlpha = 1;
  },
  hud: function (S, x, y, touch, B) { // Glut-&-Frost-Leiste (eisblau, voll: pulsierend Eis/Glut)
    var c = clamp(G.ezC || 0, 0, 1), full = c >= 1, pu = .5 + .5 * sin(realT * 8), col = full ? (pu > .5 ? '#9ae6ff' : '#ff9a3a') : '#5ad0ff';
    if (!touch) {
      var bw = 36, bx = x, by = y - 8;
      ctx.fillStyle = 'rgba(6,2,16,.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5); ctx.fillStyle = '#0c2234'; ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = col; ctx.fillRect(bx, by, round(bw * c), 3); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(bx, by, round(bw * c), 1);
      if (full) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, 6); }
      txt(full ? TX('GLUT & FROST!') : TX('EISZEIT+ ') + floor(c * 100) + '%', bx, by - 2, 4, full ? col : '#9ae6ff', 'left');
      return;
    }
    var r = B.r + 5;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,34,52,.9)'; ctx.beginPath(); ctx.arc(B.x, B.y, r, 0, TAU); ctx.stroke();
    if (c > 0) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(B.x, B.y, r, -PI / 2, -PI / 2 + TAU * c); ctx.stroke(); }
    if (full) {
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .35 + .3 * pu;
      ctx.drawImage(glowSpr(pu > .5 ? 'ic' : 'or'), B.x - r * 1.8, B.y - r * 1.8, r * 3.6, r * 3.6);
      ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.font = fp(6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(TX('GLUT+FROST'), B.x, B.y - r - 7);
    }
  } });
/* ======================= E-Fähigkeiten (25.12.): Urek „Handgepäck" · Apu „Rabentausch" · Kyra „Eiswall" + Ketten E → Q =======================
   Alle drei sind zweistufig: E löst aus, ein zweites E beendet (werfen / tauschen / sprengen). Stufe 1 setzt S.hold (keine Abklingzeit),
   Stufe 2 oder das Zeitende starten die Abklingzeit. Schaden läuft unter SRC 'skille'. Q-Upgrades (SK_UP, Skill-Training) gelten auch hier.
   Ketten: Wer direkt danach Q drückt (Fenster SK_CHW s, das Q-Feld leuchtet), bekommt eine stärkere Q und +6 % Ulti:
     Urek: zweiter Bruchpunkt am Einschlagort · Apu: kleine Wirbel an beiden Tauschpunkten · Kyra: Eiszeit sprengt den Wall und wird stärker. */
var SK_CHW = 1.6, SK_CHU = .06, GP_MAX = 2.6, RT_MAX = 4, EW_MAX = 3.6;
function skChain(k) { var c = G && G.skCh; return c && c.k === k && c.until > G.t ? c : null; }
function skChainSet(k, o, d) { o.k = k; o.until = G.t + (d || SK_CHW); G.skCh = o; }
function skChainUse(k) { var c = skChain(k); if (!c) return null; G.skCh = null; G.chainN = (G.chainN | 0) + 1; G.ult = min(1, G.ult + SK_CHU); r3Focus(.5, .7); ring(P.x, P.y, 40, 'ye', .3); return c; }
function skEnd(S) { S.cd = skCdMax(S); } // Zeitende ohne zweites E: Abklingzeit startet jetzt
function eHit(e, b, a, kb, heavy, stn) { SRC = 'skille'; roll(b, .1, .5); hitEnemy(e, rD, rC, a, kb, heavy); if (stn && !e.boss && !e.dead) { e.stn = max(e.stn || 0, G.t + stn); e.slow = max(e.slow || 0, stn + .3); } }
function eHud(f, x, y, touch, B, col) { // Restzeit bis zur zweiten Stufe
  f = clamp(f, 0, 1);
  if (!touch) { ctx.fillStyle = 'rgba(6,2,16,.85)'; ctx.fillRect(x - 1, y + 20, 18, 4); ctx.fillStyle = col; ctx.fillRect(x, y + 21, 16 * f, 2); return; }
  ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(B.x, B.y, B.r + 3, -PI / 2, -PI / 2 + TAU * f); ctx.stroke();
}

/* ---- Urek E: Handgepäck ---- */
function gpFind(R) { // der dickste greifbare Gegner in Reichweite (Bosse, Kobold, Geister, Schlangen und Springer in der Luft ausgenommen)
  var best = null, bs = 0;
  query(P.x, P.y, R, function (e, dx, dy) { if (e.boss || e.gob || e.held || e.gs != null || e.lead || e.type === 'snake' || e.type === 'snakeS' || e.hz > 6) return; var s = e.mhp * (e.big ? 1.6 : 1) * (1.3 - .5 * sqrt(dx * dx + dy * dy) / R); if (s > bs) { bs = s; best = e; } });
  return best;
}
function gpBoss(R) { for (var i = 0; i < en.length; i++) { var e = en[i]; if (e.dead || !e.boss || e.shield > 0) continue; var dx = e.x - P.x, dy = e.y - P.y; if (dx * dx + dy * dy < (R + e.r) * (R + e.r)) return e; } return null; }
function gpSet(s) { // Griff: Gegner oder Koffer an die aktuelle Position hängen
  var e = s.e; if (e && (e.dead || en.indexOf(e) < 0)) { e.held = 0; e = s.e = null; }
  if (e) { e.x = s.x; e.y = s.y; e.kx = e.ky = 0; e.hz = 9; e.stn = G.t + .3; if (e.fire != null) e.fire = max(e.fire, .6); }
}
function gpDrop(s) { var e = s.e; s.e = null; if (!e) return null; e.held = 0; e.hz = 0; if (e.js != null) e.js = 0; e.stn = G.t + .9; return e.dead ? null : e; }
function gpThrow(S) {
  var s = S.st, A = skAreaK(); skAimPt(330 * A, SKA); var a = SKA[0];
  s.ph = 2; s.t = 0; s.a = a; s.x = P.x + cos(a) * 14; s.y = P.y + sin(a) * 14; s.x0 = s.x; s.y0 = s.y; s.L = 330 * A; s.d = 0; s.fd = 0; s.hit = {}; s.w = 16 * A + (s.e ? s.e.r : 8);
  P.aim = a; P.fl = cos(a) < 0; gpSet(s); sfx('gepaeck', 2); addTrauma(.2); punch(.15, .3, .15, .1);
  if (R3) { r3Shock(P.x, P.y, 62, 'au', .3); fx3('spray', P.x + cos(a) * 12, P.y + sin(a) * 12, a, 18, 74, .26, 'au', 1, { must: 1 }); } else burst(P.x, P.y, 10, 'au', 180, .3, 1);
}
function gpBoom(S, bo) { // Einschlag: Druckwelle, Krater, der Geworfene nimmt den meisten Schaden
  var s = S.st, A = skAreaK(), R = 66 * A, b = skBase(90, 10), x = s.x, y = s.y, v = gpDrop(s), n = 0;
  query(x, y, R, function (e, dx, dy) { if (e === v || e === bo) return; var d = sqrt(dx * dx + dy * dy); n++; eHit(e, b * (2.3 - .9 * min(1, d / R)), atan2(dy, dx), 340, true, .55); });
  if (v) eHit(v, b * 3.2, s.a, 120, true, .9); if (bo && !bo.dead) eHit(bo, b * 3, s.a, 60, true);
  if (n || v || bo) doHitstop(.07, .25);
  s.ph = 3; s.t = 0; s.R = R; skChainSet('urek', { x: x, y: y });
  sfx('gepaeck', 3); addTrauma(.5); punch(.35, .5, .3, .35); flashC = max(flashC, .12); flashCK = 'au';
  sshock.push({ x: x, y: y, t: 0, d: .36, R: R * 1.5, c: 'au', a: .7 }); groundCrack(x, y, R * .9, 10, '#ffb020');
  if (R3) { r3Boom(x, y, R * .8, 'or', true); r3Pillar(x, y, R * .3, 'au', .32); r3Shock(x, y, R * 1.7, 'au', .5); r3Shock(x, y, R * 1.1, 'wh', .28); fx3('ringfire', x, y, 0, R * .4, R * 1.4, .4, 'or', .9, { must: 1, vr: 6 }); fx3('scorch', x, y, 0, R * .8, R * .85, 2.6, 'wh', .9, { g: 1, n: 1, flat: .7, must: 1 }); for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + .3; r3CrackLine(x + cos(a) * 8, y + sin(a) * 5, x + cos(a + .1) * R * 1.05, y + sin(a + .1) * R * .75, 3, '#ffb020', 1.8); fx3('smoke', x + cos(a) * R * .4, y + sin(a) * R * .3, a, 14, 42, .8, 'wh', .6, { n: 1, v: i % 3, vx: cos(a) * 70, vy: sin(a) * 45 }); } debris3Add(x, y, 28, 290, '#ffb020'); }
  else { burst(x, y, 20, 'or', 220, .5, 2); burst(x, y, 8, 'wh', 160, .3, 1); }
}
registerSkill({ id: 'gepaeck', name: 'Handgepäck', icon: 'koffer', cd: 11, up: true,
  desc: 'E: Urek packt den dicksten Gegner und schleudert ihn im Kreis. Nochmal E: Wurf zum Cursor mit Einschlag. Bosse bekommen eine Kopfnuss.',
  cast: function (S) {
    var s = S.st, A = skAreaK(), bo, e;
    if (s.ph === 1) { gpThrow(S); return true; }
    if (s.ph === 2 || s.ph === 4) return false;
    if ((bo = gpBoss(58 * A))) { S.st = { ph: 4, t: 0, b: bo, x: P.x, y: P.y, a: atan2(bo.y - P.y, bo.x - P.x) }; P.inv = max(P.inv, .5); P.skI = max(P.skI || 0, .3); P.mv = false; if (R3) r3Call('', TX('KOPFNUSS'), 'au', 1); sfx('gepaeck', 0); return true; }
    e = gpFind(78 * A);
    var a0 = e ? atan2(e.y - P.y, e.x - P.x) : P.aim;
    S.st = s = { ph: 1, t: 0, e: e, a: a0, x: e ? e.x : P.x, y: e ? e.y : P.y, R: (24 + (e ? e.r : 7)) * min(1.25, A), hit: {}, sw: 0, col: pick(['#ff3a5a', '#2ac8ff', '#ffb020']) };
    if (e) e.held = 1; S.hold = true; P.inv = max(P.inv, .2); gpSet(s);
    if (R3) { r3Call('', TX('HANDGEPÄCK'), 'au', 1); r3Focus(.35, .6); fx3('spike', s.x, s.y - 6, rnd() * TAU, 14, 40, .16, 'au', .9, { must: 1 }); } else ring(s.x, s.y, 20, 'au', .25);
    sfx('gepaeck', 0); return true;
  },
  update: function (S, dt) {
    var s = S.st, A = skAreaK(), b = skBase(90, 10); if (!s.ph) return; s.t += dt;
    if (s.ph === 1) {
      var w = 7 + 6.5 * min(1, s.t / .35), a0 = s.a, st = w * dt, g = min(1, s.t / .12), Rw = s.R + (s.e ? s.e.r : 8) + 16 * A;
      s.a += st; s.sw += st; s.x = lerp(s.x, P.x + cos(s.a) * s.R, g); s.y = lerp(s.y, P.y + sin(s.a) * s.R * .8, g); gpSet(s); P.fl = cos(s.a) < 0;
      query(P.x, P.y, Rw, function (e, dx, dy) {
        if (e === s.e || s.hit[e.id] > s.t) return; var q = wrapA(atan2(dy, dx) - a0); if (q < -.25 || q > st + .25) return;
        s.hit[e.id] = s.t + .3; eHit(e, b * .8, atan2(dy, dx) + .7, 300, true, .3);
      });
      if (s.sw > PI) { s.sw -= PI; sfx('gepaeck', 1); }
      if (s.t >= GP_MAX) { gpThrow(S); skEnd(S); }
    } else if (s.ph === 2) {
      var ox = s.x, oy = s.y, stp = min(s.L - s.d, 640 * dt), bo = null; s.d += stp; s.x += cos(s.a) * stp; s.y += sin(s.a) * stp; gpSet(s);
      skSeg(ox, oy, s.x, s.y, s.w, function (e) {
        if (e === s.e || s.hit[e.id]) return; s.hit[e.id] = 1; if (e.boss) { bo = bo || e; return; }
        var side = (e.x - ox) * -sin(s.a) + (e.y - oy) * cos(s.a) > 0 ? 1 : -1; eHit(e, b * 1.6, s.a + side * .7, 420, true, .5);
      });
      if (R3) while (s.fd < s.d) { s.fd += 22; var fx = s.x0 + cos(s.a) * s.fd, fy = s.y0 + sin(s.a) * s.fd; r3CrackLine(fx - cos(s.a) * 12, fy - sin(s.a) * 12 + 5, fx + cos(s.a) * 12, fy + sin(s.a) * 12 + 5, 3, '#ffb020', 1.6); fx3('smoke', fx, fy, rnd() * TAU, 9, 26, .5, 'wh', .5, { n: 1, v: floor(rnd() * 3) }); if (rnd() < .5) debris3Add(fx, fy, 2, 130, '#ffb020'); }
      else part(s.x, s.y, rr(-30, 30), rr(-40, 0), .35, 'or', 2, 3);
      if (bo || s.d >= s.L - .5) gpBoom(S, bo);
    } else if (s.ph === 4) { // Kopfnuss: kurzer Satz an den Boss, dann der Treffer
      var B = s.b, q2 = min(1, s.t / .13); if (B.dead) { s.ph = 0; return; }
      s.a = atan2(B.y - P.y, B.x - P.x); var dd = sqrt((B.x - P.x) * (B.x - P.x) + (B.y - P.y) * (B.y - P.y)), go = max(0, dd - B.r - 6); P.mv = false; P.x += cos(s.a) * go * min(1, dt * 18); P.y += sin(s.a) * go * min(1, dt * 18); P.fl = cos(s.a) < 0;
      if (q2 >= 1 && !s.done) {
        s.done = 1; var hx = lerp(P.x, B.x, .55), hy = lerp(P.y, B.y, .55) - 8, R2 = 56 * A; eHit(B, b * 5, s.a, 120, true);
        query(hx, hy, R2, function (e, dx, dy) { if (e !== B) eHit(e, b * 1.3, atan2(dy, dx), 320, true, .5); });
        doHitstop(.11, .3); sfx('gepaeck', 4); addTrauma(.45); punch(.35, .5, .3, .3); flashC = max(flashC, .14); flashCK = 'au'; skChainSet('urek', { x: B.x, y: B.y });
        if (R3) { fx3('spike', hx, hy, .2, 26, 92, .2, 'wh', 1, { must: 1 }); fx3('spike', hx, hy, .7, 20, 70, .26, 'au', 1, { must: 1 }); r3Shock(hx, hy + 8, R2 * 1.5, 'au', .4); r3Shock(hx, hy + 8, R2, 'wh', .24); fx3('spray', hx, hy, s.a, 24, 90, .28, 'or', 1, { must: 1 }); debris3Add(hx, hy, 14, 240, '#ffb020'); } else { ring(hx, hy, R2, 'au', .3); burst(hx, hy, 16, 'ye', 220, .4, 2); }
      }
      if (s.t > .4) s.ph = 0;
    } else if (s.ph === 3 && s.t > .5) s.ph = 0;
  },
  draw: function (S) {
    var s = S.st; if (!s.ph || s.ph > 2) return; ctx.imageSmoothingEnabled = true;
    var R2 = (s.R + 22) * 1.15;
    if (s.ph === 1 && R3) { var al = min(1, s.t / .2); ctx.save(); ctx.translate(P.x, P.y - 4); ctx.scale(1, .8); ctx.rotate(s.a); ctx.globalAlpha = .85 * al; ctx.drawImage(txSlash('au', 3), -R2, -R2, R2 * 2, R2 * 2); ctx.rotate(-.2); ctx.scale(.82, .82); ctx.globalAlpha = .6 * al; ctx.drawImage(txSlash('or', 2), -R2, -R2, R2 * 2, R2 * 2); ctx.restore(); }
    else if (s.ph === 1) { ctx.globalAlpha = .4; ctx.strokeStyle = cstr('au', 1); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(P.x, P.y, s.R, s.R * .8, 0, s.a - 1.6, s.a); ctx.stroke(); }
    if (s.ph === 2) { if (R3) { r3Dir(txMoon('or'), s.x, s.y - 9, s.a, -34, -26, 52, 52, .9); r3Line(s.x - cos(s.a) * 60, s.y - 9 - sin(s.a) * 60, s.x, s.y - 9, 13, 'au', .9); } else glowW('or', s.x, s.y, 26, .7); }
    if (!s.e) { ctx.globalCompositeOperation = 'source-over'; var im = caseTex(s.col), z = 17; ctx.globalAlpha = .4; ctx.drawImage(shadowSpr, s.x - 10, s.y + 4, 20, 6); ctx.save(); ctx.translate(s.x, s.y - 9); ctx.rotate(s.ph === 1 ? s.a + PI / 2 : s.t * 22); ctx.globalAlpha = 1; ctx.drawImage(im, -z, -z * .92, z * 2, z * 1.84); ctx.restore(); ctx.globalCompositeOperation = 'lighter'; }
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
  },
  hud: function (S, x, y, touch, B) { if (S.st.ph === 1) eHud(1 - S.st.t / GP_MAX, x, y, touch, B, '#ffc43c'); } });

/* ---- Apu E: Rabentausch ---- */
function rabeDraw(x, y, a, fl, k, al) { // Rabe von oben: schwarzes Gefieder, Neonkante, glühendes Auge · fl = Flügelschlag −1..1
  var w = .72 + .28 * fl, s;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); ctx.lineJoin = 'round';
  function wing(s) { ctx.beginPath(); ctx.moveTo(5, 1.5 * s); ctx.lineTo(7.5, 9 * s * w); ctx.lineTo(2, 20 * s * w); ctx.lineTo(-1.5, 22 * s * w); ctx.lineTo(-2.5, 18 * s * w); ctx.lineTo(-6, 18.5 * s * w); ctx.lineTo(-5, 14 * s * w); ctx.lineTo(-9, 13.5 * s * w); ctx.lineTo(-6.5, 9 * s * w); ctx.lineTo(-10, 7.5 * s * w); ctx.lineTo(-6, 1.5 * s); ctx.closePath(); }
  function body() { ctx.beginPath(); ctx.moveTo(-6, -2.6); ctx.lineTo(-17, -4.6); ctx.lineTo(-15, -1.4); ctx.lineTo(-18, 0); ctx.lineTo(-15, 1.4); ctx.lineTo(-17, 4.6); ctx.lineTo(-6, 2.6); ctx.quadraticCurveTo(3, 5.6, 9, 3); ctx.arc(10.5, 0, 3.4, 1.2, -1.2, true); ctx.quadraticCurveTo(3, -5.6, -6, -2.6); ctx.closePath(); }
  ctx.globalAlpha = al; ctx.strokeStyle = '#19e6ff'; ctx.lineWidth = 2.2;
  for (s = -1; s < 2; s += 2) { wing(s); ctx.stroke(); ctx.fillStyle = '#0b0914'; ctx.fill(); ctx.globalAlpha = al * .55; ctx.strokeStyle = '#4a3a86'; ctx.lineWidth = .8; for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(4 - i * 2.4, 4 * s * w); ctx.lineTo(1 - i * 2.8, (17 - i * 3) * s * w); ctx.stroke(); } ctx.globalAlpha = al; ctx.strokeStyle = '#19e6ff'; ctx.lineWidth = 2.2; }
  body(); ctx.stroke(); ctx.fillStyle = '#120f20'; ctx.fill();
  ctx.fillStyle = '#ffb02a'; ctx.beginPath(); ctx.moveTo(13, -1.5); ctx.lineTo(19, 0); ctx.lineTo(13, 1.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a1a'; ctx.beginPath(); ctx.arc(11.4, -1.5, .95, 0, TAU); ctx.arc(11.4, 1.5, .95, 0, TAU); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
}
function rtBlast(x, y, R, b, c, v) { // Tauschpunkt: Schnitt-Explosion mit Federn
  var n = 0; query(x, y, R, function (e, dx, dy) { if (e === v) return; n++; eHit(e, b, atan2(dy, dx), 260, true, .5); });
  feathers(x, y, MOB ? 7 : 13, 170);
  if (R3) { r3Pillar(x, y, R * .34, c, .34); r3Shock(x, y, R * 1.5, c, .4); r3Shock(x, y, R, 'wh', .24); fx3('ringfire', x, y, 0, R * .3, R * 1.25, .36, c, 1, { must: 1, vr: 9 }); fx3('spike', x, y - 6, rnd() * TAU, 22, R * 1.1, .2, 'wh', .7, { must: 1 }); zapBurst(x, y, R * .95, 6, c, 2.6, .22); fx3('gash', x, y + 3, rnd() * TAU, R * .8, R * .82, 1.2, c, .8, { g: 1, v: 3, n: 1 }); }
  else { ring(x, y, R, c, .35); burst(x, y, 14, c, 220, .4, 1); }
  return n;
}
registerSkill({ id: 'tausch', name: 'Rabentausch', icon: 'rabe', cd: 12, up: true,
  desc: 'E: Der Rabe fliegt zum Cursor und krallt sich fest. Nochmal E (4 s): Apu und der Rabe tauschen die Plätze, an beiden Enden kracht es.',
  cast: function (S) {
    var s = S.st, A = skAreaK(), b = skBase(80, 9);
    if (s.ph === 1) { // Tausch
      var ox = P.x, oy = P.y, nx = s.x, ny = s.y, v = s.e && !s.e.dead && s.on ? s.e : null, R = 60 * A, n;
      if (v && v.boss) { var ba = atan2(oy - v.y, ox - v.x); nx = v.x + cos(ba) * (v.r + P.r + 10); ny = v.y + sin(ba) * (v.r + P.r + 10); }
      P.x = nx; P.y = ny; P.mv = false; P.inv = max(P.inv, .6); P.skI = max(P.skI || 0, .5); r3P.x = null;
      G.camO = { x: ox - nx, y: oy - ny };
      if (v && !v.boss && v.type !== 'snake' && v.type !== 'snakeS' && !v.lead) { v.x = ox; v.y = oy; v.kx = v.ky = 0; }
      n = rtBlast(ox, oy, R, b * 1.7, 'mg', v) + rtBlast(nx, ny, R, b * 1.7, 'cy', v); if (v) { eHit(v, b * 2.4, 0, 0, true, .8); n++; }
      if (R3) { r3Call('II', TX('RABENTAUSCH'), 'mg', 1); r3Focus(.45, .7); for (var i = 0; i < 6; i++) r3After(lerp(ox, nx, i / 6), lerp(oy, ny, i / 6), .3 + i * .03, .8, i % 2 ? 'mg' : 'cy', i * .012); for (i = 0; i < 3; i++) zapArc(ox + rr(-6, 6), oy - 8 + rr(-6, 6), nx + rr(-6, 6), ny - 8 + rr(-6, 6), i % 2 ? 'mg' : 'cy', 3.4 - i * .6, .26); }
      if (n) doHitstop(.06, .25); sfx('tausch', 2); addTrauma(.35); punch(.3, .5, .35, .25); flashC = max(flashC, .12); flashCK = 'cy';
      sshock.push({ x: nx, y: ny, t: 0, d: .32, R: R * 1.4, c: 'cy' });
      skChainSet('apu', { x: ox, y: oy, x2: nx, y2: ny });
      s.ph = 3; s.t = 0; s.x = ox; s.y = oy; s.e = null; return true;
    }
    if (s.ph) return false;
    skAimPt(185 * A, SKA); var tx = P.x + cos(SKA[0]) * SKA[1], ty = P.y + sin(SKA[0]) * SKA[1], best = null, bs = 1e9;
    query(tx, ty, 62, function (e, dx, dy) { if (e.gs === 1 || e.gob) return; var q = sqrt(dx * dx + dy * dy) - (e.boss ? 90 : e.elite ? 50 : e.big ? 30 : 0); if (q < bs) { bs = q; best = e; } });
    S.st = { ph: 1, t: 0, on: false, pk: 0, x: P.x, y: P.y - 6, a: SKA[0], tx: tx, ty: ty, e: best, f: 0 }; S.hold = true;
    P.aim = SKA[0]; P.fl = cos(SKA[0]) < 0; feathers(P.x, P.y - 8, 5, 110); sfx('tausch', 0);
    if (R3) { r3Call('I', TX('RABENTAUSCH'), 'cy', 1); fx3('spray', P.x + cos(SKA[0]) * 8, P.y - 6 + sin(SKA[0]) * 8, SKA[0], 12, 50, .22, 'cy', .9, { must: 1 }); } else ring(P.x, P.y, 16, 'cy', .25);
    return true;
  },
  update: function (S, dt) {
    var s = S.st, C = G.camO; if (C) { var kd = Math.exp(-13 * dt); C.x *= kd; C.y *= kd; if (abs(C.x) + abs(C.y) < .4) G.camO = null; }
    if (!s.ph) return; s.t += dt; s.f += dt; var A = skAreaK(), b = skBase(80, 9), dx, dy, d, stp;
    if (s.ph === 1) {
      if (s.e && s.e.dead) { s.tx = s.e.x; s.ty = s.e.y; s.e = null; }
      if (s.e) { s.tx = s.e.x; s.ty = s.e.y; }
      dx = s.tx - s.x; dy = s.ty - s.y; d = sqrt(dx * dx + dy * dy);
      if (!s.on) {
        stp = 620 * dt; if (d > 2) s.a = atan2(dy, dx);
        if (d <= stp + 4 || s.t > .8) { s.on = true; s.x = s.tx; s.y = s.ty; s.pk = .7; query(s.x, s.y, 28 * A, function (e, ex, ey) { eHit(e, b * 1.2, atan2(ey, ex), 90, true, .35); }); if (R3) { fx3('spike', s.x, s.y - 8, rnd() * TAU, 14, 46, .16, 'cy', 1, { must: 1 }); r3Shock(s.x, s.y, 44 * A, 'cy', .3); } ring(s.x, s.y, 22, 'cy', .25); feathers(s.x, s.y, 5, 90); sfx('tausch', 1); }
        else { s.x += dx / d * stp; s.y += dy / d * stp; }
      } else { // sitzt auf dem Ziel und hackt zu
        s.x = s.tx; s.y = s.ty; s.a += dt * 2.4; s.pk -= dt;
        if (s.pk <= 0 && s.e) { s.pk = .7; eHit(s.e, b * .4, s.a, 0, false); }
      }
      if (s.t > RT_MAX || (P.x - s.x) * (P.x - s.x) + (P.y - s.y) * (P.y - s.y) > 520 * 520) { s.ph = 3; s.t = 0; s.e = null; skEnd(S); }
    } else { // Rückflug auf Apus Schulter
      dx = P.x - s.x; dy = P.y - 8 - s.y; d = sqrt(dx * dx + dy * dy); stp = 560 * dt; s.a = atan2(dy, dx);
      if (d <= stp + 6 || s.t > 1.2) s.ph = 0; else { s.x += dx / d * stp; s.y += dy / d * stp; }
    }
  },
  draw: function (S) {
    var s = S.st, t = realT; if (!s.ph) return; ctx.imageSmoothingEnabled = true;
    var hv = s.on && s.ph === 1, y = s.y - (hv ? 22 + 2 * sin(t * 5) : 14), fl = sin(s.f * (hv ? 13 : 26));
    if (hv) { var u = 1 - s.t / RT_MAX, R = 21 + 2 * sin(t * 6); if (R3) { r3Flat(txRunes('cy'), s.x, s.y + 3, R * 1.25, -t * 1.6, .85); r3Flat(txShock('mg'), s.x, s.y + 3, R * 1.1, 0, .35 * u); } else { ctx.globalAlpha = .7; ctx.strokeStyle = cstr('cy', 1); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(s.x, s.y + 3, R, R * .6, 0, 0, TAU * u); ctx.stroke(); } }
    else { var L = min(46, 160 * s.t); if (R3) r3Line(s.x - cos(s.a) * L, y - sin(s.a) * L, s.x, y, 9, 'cy', .8); }
    glowW('cy', s.x, y, 24, .45);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .35; ctx.drawImage(shadowSpr, s.x - 11, s.y + 2, 22, 6); rabeDraw(s.x, y, s.a, fl, hv ? .95 : 1.05, 1); ctx.globalCompositeOperation = 'lighter';
    glowW('or', s.x + cos(s.a) * 11, y + sin(s.a) * 11, 6, .8); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  },
  hud: function (S, x, y, touch, B) { if (S.st.ph === 1) eHud(1 - S.st.t / RT_MAX, x, y, touch, B, '#19e6ff'); } });

/* ---- Kyra E: Eiswall ---- */
function ewIn(s, dx, dy, pad) { return abs(wrapA(atan2(dy, dx) - s.a)) < s.arc / 2 + pad; }
function ewShatter(S, k) { // Wall zerspringt, Splitter fegen nach vorn · k = Schadensfaktor
  var s = S.st, i; if (s.ph !== 1) return; s.ph = 2; s.t = 0; s.k = k; s.hit = {}; s.L = s.R + 150 * skAreaK(); s.fr = s.R - 14; s.fi = 0;
  sfx('eiswall', 2); addTrauma(.35); punch(.28, .45, .25, .25); flashC = max(flashC, .12); flashCK = 'ic';
  for (i = 0; i < s.segs.length; i++) { var g = s.segs[i], a = atan2(g.y - s.y, g.x - s.x); if (R3) { debris3Add(g.x, g.y - g.h * .4, 3, 240, '#bfeeff'); if (i % 2) fx3('spray', g.x, g.y - 8, a, 14, 58, .3, 'ic', .95, { must: 1 }); } else burst(g.x, g.y, 4, 'ic', 200, .4, 2); }
  var mx = s.x + cos(s.a) * s.R, my = s.y + sin(s.a) * s.R; if (R3) { r3Shock(mx, my, 96, 'ic', .4); fx3('spike', mx, my - 6, s.a, 26, 90, .2, 'wh', .8, { must: 1 }); } sshock.push({ x: mx, y: my, t: 0, d: .3, R: 110, c: 'ic' });
}
registerSkill({ id: 'eiswall', name: 'Eiswall', icon: 'eiswand', cd: 12, up: true,
  desc: 'E: Eiswand Richtung Cursor, 3,6 s lang. Hält Gegner auf und schluckt Schüsse. Nochmal E: Der Wall zerspringt und die Splitter frieren alles davor ein.',
  cast: function (S) {
    var s = S.st, A = skAreaK(), i, n = 13;
    if (s.ph === 1) { ewShatter(S, 1); skChainSet('kyra', {}); doHitstop(.05, .2); return true; }
    skAimPt(10, SKA); var a = SKA[0], b = skBase(80, 9);
    S.st = s = { ph: 1, t: 0, x: P.x, y: P.y + 2, a: a, R: 56 * min(1.35, A), arc: 2.1, segs: [], eat: 0 };
    P.aim = a; P.fl = cos(a) < 0; P.mv = false; S.hold = true;
    for (i = 0; i < n; i++) { var q = i / (n - 1) - .5, ga = a + q * s.arc, r = s.R + (i % 2 ? 4 : -2); s.segs.push({ x: s.x + cos(ga) * r, y: s.y + sin(ga) * r, h: (42 - 20 * abs(q)) * (i % 2 ? .82 : 1) * rr(.92, 1.08), t: -abs(q) * .16, d: 99, v: i % 3, l: 0, fl: i % 2 ? 1 : -1, rz: q * .3 }); }
    query(s.x, s.y, s.R + 28, function (e, dx, dy) { var d = sqrt(dx * dx + dy * dy); if (d < s.R - 30 || !ewIn(s, dx, dy, .1)) return; eHit(e, b * 1.1, atan2(dy, dx), 260, true, .7); if (!e.boss) e.ice = max(e.ice || 0, G.t + .7); });
    if (R3) { r3Call('', TX('EISWALL'), 'ic', 1); r3Focus(.35, .6); r3Shock(s.x + cos(a) * s.R, s.y + sin(a) * s.R, 80, 'ic', .4); for (i = 0; i < n; i += 2) fx3('smoke', s.segs[i].x, s.segs[i].y, rnd() * TAU, 10, 30, .7, 'wh', .6, { n: 1, v: i % 3 }); }
    else ring(s.x, s.y, s.R, 'ic', .35);
    skChainSet('kyra', {}, EW_MAX); sfx('eiswall', 0); addTrauma(.2); punch(.18, .3, .15, .15); return true;
  },
  update: function (S, dt) {
    var s = S.st, i, b = skBase(80, 9); if (!s.ph) return; s.t += dt;
    if (s.ph === 1) {
      for (i = 0; i < s.segs.length; i++) s.segs[i].t += dt;
      var bo = null, R = s.R;
      query(s.x, s.y, R + 34, function (e, dx, dy) {
        var d = sqrt(dx * dx + dy * dy) || 1; if (e.hz > 6 || d < R - 18 || d > R + e.r + 5 || !ewIn(s, dx, dy, .08)) return;
        if (e.boss) { if (s.t > .5) bo = e; return; }
        var nd = R + e.r + 5; e.x = s.x + dx / d * nd; e.y = s.y + dy / d * nd; e.kx *= .3; e.ky *= .3; e.slow = max(e.slow || 0, .6);
      });
      for (i = ebul.length - 1; i >= 0; i--) { var B = ebul[i], bx = B.x - s.x, by = B.y - s.y, bd = sqrt(bx * bx + by * by); if (bd < R - 12 || bd > R + 14 || B.l <= 0 || !ewIn(s, bx, by, .08)) continue; B.l = 0; s.eat++; part(B.x, B.y, 0, 0, .16, 'ic', 9, 3); burst(B.x, B.y, 4, 'wh', 90, .25, 1); sfx1('eiswall', 1); }
      if (bo) { ewShatter(S, .8); eHit(bo, b * 1.2, s.a, 160, true); skEnd(S); skChainSet('kyra', {}); return; }
      if (s.t >= EW_MAX) { ewShatter(S, .5); skEnd(S); }
      return;
    }
    var q = min(1, s.t / .3), f0 = s.fr, f1 = s.fr = s.R - 14 + (s.L - s.R + 14) * easeOut(q), n = 0;
    query(s.x, s.y, f1 + 4, function (e, dx, dy) {
      if (s.hit[e.id] || !ewIn(s, dx, dy, .14)) return; var d = sqrt(dx * dx + dy * dy); if (d < s.R - 26) return; s.hit[e.id] = 1; n++;
      eHit(e, b * 2.4 * s.k * (1 - .3 * d / s.L), atan2(dy, dx), 220, true, .9 * s.k); if (!e.boss && !e.dead) e.ice = max(e.ice || 0, G.t + 1 * s.k);
    });
    if (n && !s.hs) { s.hs = 1; doHitstop(.04, .2); }
    if (R3) while (s.fi < f1 - s.R) { s.fi += 17; for (i = 0; i < 3; i++) { var a = s.a + rr(-.5, .5) * s.arc, r = s.R + s.fi + rr(-6, 6); ice3(s.x + cos(a) * r, s.y + sin(a) * r, rr(14, 27) * (1.1 - .35 * s.fi / (s.L - s.R)), .55 + rnd() * .3, 0); } }
    if (s.t > .55) s.ph = 0;
  },
  dark: function (S) {
    var s = S.st, i; if (!s.ph) return; var f = s.ph === 1 ? min(1, s.t / .15) : max(0, 1 - s.t / .55);
    ctx.globalAlpha = .3 * f; ctx.strokeStyle = '#a8e4ff'; ctx.lineWidth = 24; ctx.beginPath(); ctx.arc(s.x, s.y + 2, s.R, s.a - s.arc / 2 - .06, s.a + s.arc / 2 + .06); ctx.stroke(); // Reif am Boden
    if (!R3 && s.ph === 1) for (i = 0; i < s.segs.length; i++) { var g = s.segs[i], h = g.h * .7 * clamp(g.t / .08, 0, 1); ctx.globalAlpha = .9; ctx.fillStyle = i % 2 ? '#8fd8ff' : '#d8f4ff'; ctx.beginPath(); ctx.moveTo(g.x - 5, g.y + 3); ctx.lineTo(g.x, g.y - h); ctx.lineTo(g.x + 5, g.y + 3); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  draw: function (S) {
    var s = S.st, i; if (!s.ph) return;
    if (s.ph === 1) {
      var u = 1 - s.t / EW_MAX, pu = u < .25 ? .5 + .5 * sin(realT * 24) : 0; for (i = 1; i < s.segs.length; i += 3) glowW('ic', s.segs[i].x, s.segs[i].y - 12, 24, .22 + .2 * pu);
      ctx.globalAlpha = .55; ctx.strokeStyle = cstr('ic', 1); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(s.x, s.y + 2, s.R + 9, s.a - s.arc / 2, s.a - s.arc / 2 + s.arc * u); ctx.stroke();
    } else { // Splitterfront
      var ff = max(0, 1 - s.t / .4); if (R3) { for (i = -1; i < 2; i++) { var a = s.a + i * s.arc * .33, z = 34; r3Dir(txMoon(i ? 'eb' : 'ic'), s.x + cos(a) * s.fr, s.y + sin(a) * s.fr, a, -z * 1.6, -z, z * 2, z * 2, ff); } } else { ctx.globalAlpha = ff; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.fr, s.a - s.arc / 2, s.a + s.arc / 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  },
  hud: function (S, x, y, touch, B) { if (S.st.ph === 1) eHud(1 - S.st.t / EW_MAX, x, y, touch, B, '#9ae6ff'); } });
function skInit(list) { // Slots für den aktuellen Lauf (Kit: [Q, E, Leertaste], null = leer)
  if (!G) return;
  var src = list || kitOf().skills || [], out = [];
  for (var i = 0; i < src.length && i < SKILL_KEYS.length; i++) { var id = src[i]; if (id && SKILLS[id]) out.push({ id: id, def: SKILLS[id], i: i, cd: 0, t: -1, st: {} }); }
  G.sk = out; G.skLv = G.skLv | 0; G.skDR = 0; if (P) { P.skI = 0; P.skLift = 0; } G.skCh = null; G.camO = null;
}
function skCdMax(S) { var D0 = S.def; return D0.cd * (D0.cdScale ? ST.cd * 1.2 : 1) * (D0.up ? (1 - skMod('cd')) * (1 - .06 * shopLv('skl')) : 1); }
function skReady(i) { var S = skSlot(i); return !!S && S.cd <= 0; }
function skCast(i) { // i = Slot (0 = Q, 1 = E, 2 = Leertaste)
  var S = skSlot(i);
  if (!S || S.cd > 0 || ult || fin || G.dead || paused || levelOpen || evoOpen || ended || hitstop > 0) { if (S) S.deny = .3; return false; }
  var ok = false; try { ok = S.def.cast(S) !== false; } catch (e) { ok = false; if (!W.__skErr) W.__skErr = String(e && e.stack || e); }
  if (ok) { if (S.hold) S.hold = false; else S.cd = skCdMax(S); S.t = 0; S.flash = .25; } // S.hold: mehrstufige Fähigkeit (Sturmklinge) – Abklingzeit erst nach der letzten Stufe
  return ok;
}
function skUpdate(dt) {
  if (!G || !G.sk) return;
  if (P.skI > 0) P.skI -= dt;
  var os = SRC;
  for (var i = 0; i < G.sk.length; i++) {
    var S = G.sk[i]; S.cd = max(0, S.cd - dt); if (S.t >= 0) S.t += dt; if (S.flash > 0) S.flash -= dt; if (S.deny > 0) S.deny -= dt;
    if (S.def.update) try { S.def.update(S, dt); } catch (e) { if (!W.__skErr) W.__skErr = String(e && e.stack || e); }
  }
  SRC = os;
}
function skDraw(dark) { // Welt-Effekte der Fähigkeiten (dark = normaler Pass, sonst Lichtpass)
  if (!G || !G.sk) return;
  for (var i = 0; i < G.sk.length; i++) { var S = G.sk[i], fn = dark ? S.def.dark : S.def.draw; if (fn) try { fn(S); } catch (e) { if (!W.__skErr) W.__skErr = String(e && e.stack || e); } }
  ctx.globalAlpha = 1;
}
function skHUD(ux, uy) { // Desktop: Fähigkeiten-Felder (Symbol, Taste, Abklingzeit als kreisende Abdeckung + Sekunden)
  if (!G || !G.sk || !G.sk.length) return 0;
  var w = 22, gap = 25;
  for (var i = 0; i < G.sk.length; i++) {
    var S = G.sk[i], x = ux + i * gap, y = uy, f = S.cd > 0 ? S.cd / max(.01, skCdMax(S)) : 0, col = cstr(kitOf().aura[0], 1);
    hSlot(x, y, w, hicon(S.def.icon), f, S.cd, S.deny > 0 ? '#ff5070' : f > 0 ? '#5a4a86' : S.flash > 0 ? '#ffffff' : col, SKILL_LBL[S.i], f <= 0);
    if (S.def.up && G.skLv) txt('+' + G.skLv, x + 2.5, y + 6.5, 4, '#9ff8ff', 'left');
    if (!S.i && f <= 0 && skChain(G.char)) { var cp = .5 + .5 * sin(realT * 16); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 + .4 * cp; ctx.drawImage(glowSpr('ye'), x - w * .55, y - w * .55, w * 2.1, w * 2.1); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; cutBox(x - 1, y - 1, w + 2, w + 2, w * .2); ctx.strokeStyle = cp > .5 ? '#ffffff' : '#ffd21f'; ctx.lineWidth = 1.6; ctx.stroke(); } // Kette offen: jetzt Q
    if (R3 && r3Cl && S.i === r3Cl.sl) r3CallDraw(x, y - 10, 6, 'left');
    if (S.def.hud) S.def.hud(S, x + 3, S.def.id === 'eiszeit' ? y : y - 25, false, null); // Stufen-Pips / Eiszeit-Leiste
  }
  return G.sk.length * gap;
}
function hSlot(x, y, w, ic, f, sec, col, key, rdy) {
  var c = w * .2;
  if (rdy) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3; ctx.drawImage(glowSpr('cy'), x - w * .35, y - w * .35, w * 1.7, w * 1.7); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  cutBox(x, y, w, w, c); ctx.fillStyle = hGrad(y, w, '#1c2550', '#070512'); ctx.fill();
  if (f > 0) ctx.globalAlpha = .55; ctx.drawImage(ic, x + 2, y + 2, w - 4, w - 4); ctx.globalAlpha = 1;
  if (f > 0) {
    ctx.save(); cutBox(x, y, w, w, c); ctx.clip(); ctx.fillStyle = 'rgba(4,2,14,.7)'; ctx.beginPath(); ctx.moveTo(x + w / 2, y + w / 2); ctx.arc(x + w / 2, y + w / 2, w, -PI / 2 + TAU * (1 - f), -PI / 2 + TAU); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.textAlign = 'center'; txt(sec >= 1 ? ceil(sec) + '' : sec.toFixed(1), x + w / 2, y + w / 2 + 4, 8, '#ffffff', 'center');
  }
  cutBox(x, y, w, w, c); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
  if (key) { ctx.font = fp(4); var kw = max(7, ctx.measureText(key).width + 4); ctx.fillStyle = 'rgba(6,3,18,.95)'; ctx.fillRect(x + w / 2 - kw / 2, y + w - 3.5, kw, 7); ctx.strokeStyle = col; ctx.lineWidth = .5; ctx.strokeRect(x + w / 2 - kw / 2, y + w - 3.5, kw, 7); txt(key, x + w / 2, y + w + 1.8, 4, '#ffe680', 'center', false); }
}
var SK_ANG = [PI + .74, PI + 1.5, PI]; // Mobil: Q oben links, (E oberhalb), Dash direkt links neben ULTI – alles im Daumenbogen
function skTouchPos(L, i) { var a = SK_ANG[i] || PI, d = L.uR + 42; return { x: L.ux + cos(a) * d, y: L.uy + sin(a) * d, r: 25 }; }
function skTouchHit(x, y) {
  if (!G || !G.sk || !G.sk.length) return -1;
  var L = tcLayout();
  for (var i = 0; i < G.sk.length; i++) { var B = skTouchPos(L, G.sk[i].i), dx = x - B.x, dy = y - B.y; if (dx * dx + dy * dy < (B.r + 7) * (B.r + 7)) return G.sk[i].i; }
  return -1;
}
function skTouchDraw(L) {
  if (!G || !G.sk || !G.sk.length) return;
  for (var i = 0; i < G.sk.length; i++) {
    var S = G.sk[i], B = skTouchPos(L, S.i), f = S.cd > 0 ? S.cd / max(.01, skCdMax(S)) : 0, col = cstr(kitOf().aura[0], 1);
    ctx.fillStyle = 'rgba(10,4,24,.72)'; ctx.beginPath(); ctx.arc(B.x, B.y, B.r, 0, TAU); ctx.fill();
    ctx.imageSmoothingEnabled = true; ctx.drawImage(hicon(S.def.icon), B.x - 13, B.y - 15, 26, 26);
    ctx.font = fp(6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = f > 0 ? '#8a7aa8' : '#ffe600'; ctx.fillText(SKILL_TLBL[S.i], B.x, B.y + B.r - 6);
    if (f > 0) { ctx.fillStyle = 'rgba(6,2,16,.66)'; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.arc(B.x, B.y, B.r, -PI / 2, -PI / 2 + TAU * f); ctx.closePath(); ctx.fill();
      ctx.font = fp(9); ctx.fillStyle = '#e8f6ff'; ctx.fillText(ceil(S.cd) + '', B.x, B.y - 1); }
    ctx.lineWidth = 2; ctx.strokeStyle = S.deny > 0 ? '#ff5070' : f > 0 ? 'rgba(120,100,160,.6)' : S.flash > 0 ? '#ffffff' : col; ctx.beginPath(); ctx.arc(B.x, B.y, B.r, 0, TAU); ctx.stroke();
    if (!S.i && f <= 0 && skChain(G.char)) { var cp = .5 + .5 * sin(realT * 16); ctx.lineWidth = 3.5; ctx.strokeStyle = cp > .5 ? '#ffffff' : '#ffd21f'; ctx.beginPath(); ctx.arc(B.x, B.y, B.r + 1, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3 + .35 * cp; ctx.drawImage(glowSpr('ye'), B.x - B.r * 1.7, B.y - B.r * 1.7, B.r * 3.4, B.r * 3.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } // Kette offen: jetzt Q
    if (R3 && r3Cl && S.i === r3Cl.sl) r3CallDraw(B.x, B.y - B.r - 12, 8, 'center');
    ctx.font = fp(6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (S.def.hud) S.def.hud(S, B.x, B.y, true, B); // Stufen-Pips / Eiszeit-Ring
  }
}
/* ---- Runde 14: kleines Ulti-Pop-up (unten, dunkle Box mit dünnem Neon-Rand, ein Satz, ≈ 1,5 s) statt großem Cut-in für Teil 2 ---- */
var upop = null;
function ultPop(s, col) { upop = { s: s, c: col || 'au', t0: realT, d: 1.5 }; }
function drawUltPop() {
  if (!upop) return; var a = realT - upop.t0; if (a >= upop.d || a < 0) { upop = null; return; }
  var fi = min(1, a / .12), al = min(fi, min(1, (upop.d - a) / .25)), fs = VW < 300 ? 5 : 6;
  ctx.font = fp(fs);
  var tw = ctx.measureText(upop.s).width, bw = round(min(VW - 12, tw + 22)), bh = fs + 12;
  var x = round(VW / 2 - bw / 2), y = round((TOUCH ? VH * .73 : VH - hudB - 54) + (1 - fi) * 5);
  ctx.globalAlpha = al; hPanel(x, y, bw, bh, cstr(upop.c, 1), 1);
  ctx.globalAlpha = al; txtFit(upop.s, VW / 2, y + bh / 2 + fs / 2, fs, '#eef4ff', 'center', bw - 14);
  if (floor(realT * 3) % 2) { ctx.fillStyle = cstr(upop.c, 1); ctx.fillRect(x + bw - 7, y + bh - 6, 3, 1); ctx.fillRect(x + bw - 6, y + bh - 5, 1, 1); }
  ctx.globalAlpha = 1;
}
/* ---- Runde 14: Ulti-Haupttreffer – kurzer Hitstop, kräftiger kurzer Blitz, EIN klarer Schockwellen-Ring, tiefer Bass ---- */
function ultImpact(x, y, R, col, tr) {
  tr = tr | 0;
  hitstop = max(hitstop, .065 + .01 * tr); hitstopCd = max(hitstopCd, .2);
  flashW = max(flashW, .38 + .04 * tr); flashC = max(flashC, .3); flashCK = col;
  if (R3) r3Ult(x, y, R, col, tr); else r3Shake(3, .4);
  sshock.push({ x: x, y: y, t: 0, d: .55 + .05 * tr, R: R, c: col });
  part(x, y, 0, 0, R3 ? .12 : .2, 'wh', R * (R3 ? .1 : .22), 3);
  sfx('ultImpact', 1 + tr * .25);
}

/* ======================= Map-Gimmicks ======================= */
var ROU_MODS = [
  { id: 'xp', n: 'DOPPELTE XP', d: 'Alle Kristalle zählen doppelt', c: 'cy' },
  { id: 'fast', n: 'TURBO-TISCH', d: 'Gegner +60 % Tempo', c: 'rd' },
  { id: 'gold', n: 'GOLD-REGEN', d: 'Kristalle und Credits regnen', c: 'ye' },
  { id: 'crit', n: 'KRIT-FIEBER', d: '+30 % Krit-Chance, +100 % Krit-Schaden', c: 'mg' },
  { id: 'hp', n: 'HAUSVORTEIL', d: 'Neue Gegner +50 % HP', c: 'rd' },
  { id: 'heal', n: 'FREIGETRÄNKE', d: '+3 HP/s Regeneration', c: 'gr' }
];
function rouDef(id) { for (var i = 0; i < ROU_MODS.length; i++) if (ROU_MODS[i].id === id) return ROU_MODS[i]; return null; }
function fogSlow() { // Nebel der Nebelmaschine: −30 % Tempo
  if (!G || G.map !== 'disco') return 1;
  for (var i = 0; i < hzs.length; i++) { var h = hzs[i]; if (h.k !== 'fog') continue; var dx = P.x - h.x, dy = P.y - h.y; if (dx * dx + dy * dy < h.r * h.r) return .7; }
  return 1;
}
function updateMapGimmick(dt) {
  if (G.blind > 0) G.blind = max(0, G.blind - dt);
  var mp = G.map;
  if (mp === 'karaoke') {
    var S0 = G.spot;
    if (!S0) S0 = G.spot = { x: P.x + 40, y: P.y + 20, tx: P.x, ty: P.y, nt: 0, r: 56 };
    S0.nt -= dt;
    if (S0.nt <= 0) { S0.nt = rr(4, 6.5); var a = rnd() * TAU, d = rr(40, 130); S0.tx = P.x + cos(a) * d; S0.ty = P.y + sin(a) * d * .7; }
    var dx = S0.tx - S0.x, dy = S0.ty - S0.y, dd = sqrt(dx * dx + dy * dy) || 1, v = min(dd, 34 * dt);
    S0.x += dx / dd * v; S0.y += dy / dd * v;
    var px = P.x - S0.x, py = (P.y - S0.y) / .62, inn = px * px + py * py < S0.r * S0.r;
    G.inSpot = inn;
    if (inn && !G.spotIn) { if (realT - (G.spotSnd || -9) > 3) { G.spotSnd = realT; if (hasSfx('spotlight')) sfx('spotlight'); else sfx('pickup'); floatLabel(TX('SPOTLIGHT: +50 % SCHADEN'), '#ffe680'); } }
    G.spotIn = inn;
    // Ohrwurm-Refrain
    G.orwT -= dt;
    if (G.orwT <= 0 && !G.orw) { G.orw = 8; G.orwK = 0; G.orwT = rr(55, 65); showAlert(TX('OHRWURM-REFRAIN!'), TX('Alle singen mit – weich den Schallwellen aus!'), 'mg', 2.4); if (hasSfx('spotlight')) sfx('spotlight'); sfx('siren'); }
    if (G.orw > 0) {
      G.orw = max(0, G.orw - dt); G.orwK -= dt;
      if (G.orwK <= 0) {
        G.orwK = 1.15; var em = 0;
        for (var i = 0; i < en.length && em < 5; i++) { var e = en[(i * 7 + floor(G.t * 13)) % en.length]; if (!e || e.dead || e.boss) continue; var ex = e.x - P.x, ey = e.y - P.y; if (ex * ex + ey * ey > 200 * 200) continue; addWave(e.x, e.y, 70, 1.3, 7 * dmgMul(G.t), 0, i % 2 ? 'mg' : 'ye'); em++; }
      }
    }
  } else if (mp === 'disco') {
    var C = G.cp;
    if (!C.cur && G.t >= C.nextT && (C.n < 5 || G.endless) && !(G.mg && G.mg.cur)) {
      var ca = rnd() * TAU, cd = rr(260, 380);
      C.cur = { x: P.x + cos(ca) * cd, y: P.y + sin(ca) * cd * .75, hold: 0, t: 0 };
      showAlert(TX('PLATTENTELLER ') + (C.n + 1) + (G.endless ? '' : '/5'), TX('Folge dem Pfeil und halte 3 s auf dem Teller!'), 'cy', 2.4);
      if (hasSfx('disco')) sfx('disco'); else sfx('chime');
    }
    if (C.cur) {
      var U0 = C.cur; U0.t += dt;
      var qx = P.x - U0.x, qy = (P.y - U0.y) / .7;
      if (qx * qx + qy * qy < 34 * 34) { U0.hold += dt; if (rnd() < .5) part(U0.x + rr(-30, 30), U0.y + rr(-18, 18), 0, rr(-50, -20), .4, rnd() < .5 ? 'cy' : 'mg', 1, 0, 1); }
      else U0.hold = max(0, U0.hold - dt * .6);
      if (U0.hold >= 3) {
        C.n++; C.cur = null; C.nextT = G.t + 16;
        if (hasSfx('checkpoint')) sfx('checkpoint'); else sfx('levelup');
        P.hp = min(ST.maxHp, P.hp + ST.maxHp * .15); G.crBonus += 25;
        for (var g = 0; g < 8; g++) dropGem(U0.x + rr(-20, 20), U0.y + rr(-14, 14), 4);
        ring(U0.x, U0.y, 60, 'cy', .5); ring(U0.x, U0.y, 40, 'mg', .4); burst(U0.x, U0.y, 40, 'cy', 220, .7, 2); flashC = max(flashC, .25); flashCK = 'cy';
        showAlert(!G.endless && C.n >= 5 ? TX('ALLE PLATTEN AUFGELEGT!') : TX('PLATTENTELLER ') + C.n + (G.endless ? '' : '/5'), !G.endless && C.n >= 5 ? TX('Halte bis ') + fmtT(G.len) + TX(' durch – der Sieg-Finisher wartet!') : TX('Gut aufgelegt! +15 % HP'), 'ye', 2.4);
      }
    }
  } else if (mp === 'casino') {
    var R = G.rou;
    if (R.spin > 0) {
      R.spin -= dt; R.a += dt * (2 + R.spin * 9);
      if (R.spin <= 0) { R.spin = 0; G.rouMod = R.res; R.modT = 30; var MD = rouDef(R.res); showAlert(MD.n, MD.d + ' · 30 s', MD.c, 2.6); sfx('chest'); }
    } else if (G.rouMod) {
      R.modT -= dt;
      if (G.rouMod === 'gold') { R.goldT -= dt; if (R.goldT <= 0) { R.goldT = .3; var ga = rnd() * TAU, gd = rr(20, 110); dropGem(P.x + cos(ga) * gd, P.y + sin(ga) * gd * .7, 3); G.crBonus += 1; part(P.x + cos(ga) * gd, P.y + sin(ga) * gd * .7 - 30, 0, 90, .3, 'ye', 2, 1, 0); } }
      if (R.modT <= 0) { G.rouMod = null; R.nextT = G.t + 58; floatLabel(TX('Roulette-Effekt vorbei'), '#ffd84a'); }
    } else if (G.t >= R.nextT) {
      R.spin = 2.2; R.res = pick(ROU_MODS).id; R.a = rnd() * TAU;
      if (hasSfx('roulette')) sfx('roulette'); else sfx('chime');
      showAlert('ROULETTE!', 'Rien ne va plus …', 'ye', 2);
      if (rnd() < .6) crowdSay(pick(ROU_LINES));
    }
  }
}
var DCOL = ['#ff2bd6', '#00f0ff', '#ffe600', '#4d8dff', '#3affd0'];
function drawMapFloor(cx, cy) { // normaler Pass direkt über dem Boden
  var mp = G.map, t = realT, i;
  if (mp === 'disco') { // Runde 10: Tanzfläche statisch – nur konstante, leichte Abdunkelung (Lesbarkeit), keine Farbwechsel
    ctx.fillStyle = 'rgba(4,2,12,.34)'; ctx.fillRect(cx - 2, cy - 2, VW + 4, VH + 4);
    var U0 = G.cp && G.cp.cur;
    if (U0) { // Plattenteller
      ctx.save(); ctx.translate(U0.x, U0.y); ctx.scale(1, .7);
      ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#26203a'; ctx.lineWidth = 1; for (i = 8; i < 34; i += 4) { ctx.beginPath(); ctx.arc(0, 0, i, 0, TAU); ctx.stroke(); }
      ctx.rotate(t * 3.4); ctx.fillStyle = '#ff2bd6'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(3, -1, 4, 2);
      ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 38, -PI / 2, -PI / 2 + TAU * clamp(U0.hold / 3, 0, 1)); ctx.stroke();
      ctx.restore();
    }
  } else if (mp === 'karaoke' && G.spot) { // Spotlight-Rand am Boden
    var S0 = G.spot;
    ctx.globalAlpha = .5 + .2 * sin(t * 4); ctx.strokeStyle = G.inSpot ? '#fff6c8' : '#ffe680'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.lineDashOffset = -t * 18;
    ctx.beginPath(); ctx.ellipse(S0.x, S0.y, S0.r, S0.r * .62, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
}
function drawR8Dark() {
  drawUrekFireDark();
  drawGravDark();
}
function drawR8Light(cy) {
  var mp = G.map, t = realT; if (R3) { r3MapLight(cy, t); mp = ''; }
  if (mp === 'karaoke' && G.spot) { // Lichtkegel von oben + heller Kreis
    var S0 = G.spot, k = G.inSpot ? 1 : .75;
    ctx.globalAlpha = .1 * k; ctx.fillStyle = '#fff2c0';
    ctx.beginPath(); ctx.moveTo(S0.x - 10, cy - 10); ctx.lineTo(S0.x + 10, cy - 10); ctx.lineTo(S0.x + S0.r, S0.y); ctx.lineTo(S0.x - S0.r, S0.y); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(S0.x, S0.y); ctx.scale(1, .62); ctx.globalAlpha = .2 * k; ctx.fillStyle = '#fff2c0'; ctx.beginPath(); ctx.arc(0, 0, S0.r, 0, TAU); ctx.fill(); ctx.restore();
    glowAt('ye', S0.x, S0.y, S0.r * 1.1, .25 * k);
  }
  if (mp === 'disco' && G.cp && G.cp.cur) {
    var U0 = G.cp.cur, pu = .5 + .5 * abs(sin(t * 5));
    ctx.globalAlpha = .16 * pu; ctx.fillStyle = cstr('cy', 1); ctx.fillRect(U0.x - 12, cy - 10, 24, U0.y - cy + 10);
    glowAt('mg', U0.x, U0.y, 50, .35 + .2 * pu); glowAt('cy', U0.x, U0.y, 24, .5);
  }
  mgLight(t, cy); drawPropsLight(t);
  drawFistFx();
  drawKyraFx();
  drawKuroLight(); drawFlutLight(); drawHimmelLight(); skDraw(false); // Runde 13: Legendär-Effekte der Charaktere + Fähigkeiten
  drawAuraLight();
  drawUrekUltLight();
  drawKyraUltLight();
  ctx.globalAlpha = 1;
}
function hudArrow(wx, wy, col, label) { // Randpfeil zu einem Weltpunkt (wie Truhen-Pfeile)
  var sx = hsx(wx), sy = hsy(wy), cxs = VW / 2, cys = VH / 2, t = realT;
  if (sx > 10 && sx < VW - 10 && sy > max(40, hudBB + 12) + (mgPanH ? mgPanH + 20 : 0) && sy < VH - 10) { chestArrow(sx, sy - 20 - abs(sin(t * 5)) * 4, PI / 2, col, 1.2); return; }
  var dx = sx - cxs, dy = sy - cys, tx = dx ? (cxs - 14) / abs(dx) : 1e9, ty = dy ? (cys - 16) / abs(dy) : 1e9, tt = min(tx, ty);
  var ax = cxs + dx * tt, ay = clamp(cys + dy * tt, max(60, hudBB + 12) + (mgPanH ? mgPanH + 6 : 0), VH - (TOUCH ? 26 : 46)), a = atan2(dy, dx);
  chestArrow(ax, ay, a, col, 1.5 + .15 * sin(t * 8));
  txt(label + ' ' + round(sqrt((wx - P.x) * (wx - P.x) + (wy - P.y) * (wy - P.y)) / 10) + 'm', ax - cos(a) * 46, ay - sin(a) * 26 + 3, 6, col, 'center');
}
function wname(src) {
  if (WEAPONS[src]) return WEAPONS[src].name;
  return { ulti: TX('Ulti'), finale: 'Finale', umgebung: TX('Umgebung'), skill: (skQ() ? skQ().def.name : TX('Fähigkeit')) + ' (Q)', skille: (skSlot(1) ? skSlot(1).def.name : TX('Fähigkeit')) + ' (E)' }[src] || src;
}
function drawDpsMeter() {
  var D5 = dpsWin(5), rows = [], s;
  for (s in D5.by) if (D5.by[s] >= .5) rows.push([s, D5.by[s]]);
  rows.sort(function (a, b) { return b[1] - a[1]; });
  rows = rows.slice(0, 8);
  if (PORT) rows = rows.slice(0, 5);
  var w = PORT ? 100 : 116, x = PORT ? VW - w - 4 : hudRX() - w, y = PORT ? hudGy + 22 + mgPanH : TOUCH ? max(30, hudPauseBot() + 4, MOB ? hudBB + 2 : 0) : 30, lh = 8, h = 16 + max(1, rows.length) * lh + 10, mx = rows.length ? rows[0][1] : 1;
  hPanel(x, y, w, h, '#00f0ff', .55);
  txt('DPS · 5 s', x + 4, y + 8, 5, '#7ff6ff', 'left', false); txt('[T]', x + w - 4, y + 8, 4, '#678', 'right', false);
  ctx.fillStyle = 'rgba(0,240,255,.3)'; ctx.fillRect(x + 3, y + 11, w - 6, 1);
  for (var i = 0; i < rows.length; i++) {
    var ry = y + 14 + i * lh, W0 = WEAPONS[rows[i][0]], col = W0 ? RAR[W0.rar].c : '#ff6be0';
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x + 3, ry, w - 6, lh - 1);
    ctx.fillStyle = col; ctx.globalAlpha = .35; ctx.fillRect(x + 3, ry, round((w - 6) * rows[i][1] / mx), lh - 1); ctx.globalAlpha = 1;
    if (W0) ctx.drawImage(hicon(W0.icon), x + 4, ry, 7, 7);
    var nm = wname(rows[i][0]); if (nm.length > 17) nm = nm.slice(0, 16) + '…';
    txt(nm, x + 13, ry + 6, 4, '#e8f6ff', 'left', false); txt(fmtN(rows[i][1]), x + w - 5, ry + 6, 4, '#ffe680', 'right', false);
  }
  if (!rows.length) txt(TX('kein Schaden'), x + 6, y + 20, 4, '#89a', 'left', false);
  var fy = y + h - 4;
  txt(TX('GESAMT'), x + 4, fy, 5, '#ff6be0', 'left', false); txt(fmtN(D5.tot), x + w - 4, fy, 5, '#ffe600', 'right', false);
}
function drawRoulette(R) {
  var cx = VW / 2, cy = PORT ? hudGy + 20 : 74, r = 16, n = 12, i;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(6,2,16,.9)'; ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.fill();
  for (i = 0; i < n; i++) { ctx.fillStyle = i === 0 ? '#1aa040' : i % 2 ? '#c8102e' : '#141018'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, R.a + i / n * TAU, R.a + (i + 1) / n * TAU); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#ffc21a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ffc21a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  var ba = -R.a * 1.7; ctx.fillStyle = '#fff'; ctx.fillRect(round(cos(ba) * (r - 3)) - 1, round(sin(ba) * (r - 3)) - 1, 3, 3);
  ctx.restore();
  txt('ROULETTE', cx, cy + r + 12, 6, '#ffd84a', 'center');
}
function drawR8HUD() {
  if (G.blind > 0) { ctx.globalAlpha = min(R3 ? .5 : .88, G.blind * (R3 ? .8 : 1.2)); ctx.fillStyle = R3 ? '#e8c8ff' : '#ffffff'; ctx.fillRect(-60, -60, VW + 120, VH + 120); ctx.globalAlpha = 1; } // Selfie-/Glitzer-Blitz
  mgHUD();
  var cdt = paused || levelOpen || evoOpen ? 0 : clamp(realT - chLast, 0, .05); chLast = realT; drawCheers(cdt);
  if (save.dpsOn) drawDpsMeter();
  var mp = G.rush ? '' : G.map, lx = 4, ly = PORT ? hudGy : 60;
  if (mp === 'disco' && G.cp) {
    txt(TX('PLATTEN ') + G.cp.n + (G.endless ? '' : '/5'), lx, ly, 6, G.cp.n >= 5 ? '#6dff9a' : '#7ff6ff', 'left');
    for (var i = 0; i < 5 && !G.endless; i++) { ctx.fillStyle = i < G.cp.n ? '#00f0ff' : '#2a2440'; ctx.fillRect(lx + i * 8, ly + 3, 6, 3); }
    if (G.cp.cur && !fin && !G.dead) hudArrow(G.cp.cur.x, G.cp.cur.y, floor(realT * 5) % 2 ? '#00f0ff' : '#ff2bd6', TX('TELLER'));
    else if (!G.cp.cur && (G.cp.n < 5 || G.endless)) txt(TX('Nächster Teller in ') + max(0, ceil(G.cp.nextT - G.t)) + ' s', lx, ly + 13, 5, '#89a', 'left');
  } else if (mp === 'casino' && G.rou) {
    var R = G.rou;
    if (R.spin > 0) drawRoulette(R);
    else if (G.rouMod) { var MD = rouDef(G.rouMod); txt(MD.n, lx, ly, 6, '#ffd84a', 'left'); txt(ceil(R.modT) + ' s · ' + MD.d, lx, ly + 9, 5, '#e8f6ff', 'left'); }
    else txt('Roulette in ' + max(0, ceil(R.nextT - G.t)) + ' s', lx, ly, 5, '#c9a86a', 'left');
  } else if (mp === 'karaoke') {
    if (G.inSpot) txt(TX('SPOTLIGHT +50 %'), lx, ly, 6, floor(realT * 6) % 2 ? '#ffe680' : '#ffffff', 'left');
    else txt(TX('Spotlight suchen: +50 % Schaden'), lx, ly, 5, '#c9a0d8', 'left');
    if (G.orw > 0) txt(TX('OHRWURM ') + ceil(G.orw) + ' s', lx, ly + 9, 6, '#ff6be0', 'left');
    if (G.spot && !fin && !G.dead && !G.inSpot) { var sx = hsx(G.spot.x), sy = hsy(G.spot.y); if (sx < 0 || sx > VW || sy < 0 || sy > VH) hudArrow(G.spot.x, G.spot.y, '#ffe680', 'SPOT'); }
  }
}

/* ======================= Runde 9: Mini-Spiele je Map · Buffs · Umgebung · Publikum ======================= */
var BUFS = {
  goose: { n: 'GÄNSEHAUT', d: '+25 % Schaden', c: '#ff6be0' },
  boo: { n: 'BUHRUFE', d: 'mehr Gegner', c: '#ff5070' },
  prio: { n: 'PRIORITY-PASS', d: '+25 % Tempo · +50 % Sammelradius', c: '#7ff6ff' },
  fever: { n: 'TANZFIEBER', d: '+20 % Angriffstempo', c: '#5aa0ff' },
  luck: { n: 'GLÜCKSSTRÄHNE', d: '+15 % Krit-Chance', c: '#ffd84a' }
};
function bufOn(id) { return !!(G && G.buf && G.buf[id] > G.t); }
function giveBuf(id, dur) {
  if (!G || !BUFS[id]) return;
  G.buf[id] = max(G.buf[id] || 0, G.t) + dur; recalc();
  floatLabel(BUFS[id].n + ' · ' + BUFS[id].d + ' · ' + round(dur) + ' s', BUFS[id].c);
}
function runCr() { return max(0, floor(G.kills * KILL_W / 8) + floor(tS() / 60) * 15 + G.bossKills * 120 + G.rbKills * 60 + G.crBonus); }
function giveCr(n, x, y) { G.crBonus += n; wText('+' + n + ' CR', x == null ? P.x : x, (y == null ? P.y : y) - 18, '#ffd84a', 1.4); }
function prizeChest(x, y) { items.push({ k: 'chest', x: x, y: y, ph: 0 }); burst(x, y, 24, 'ye', 120, .6, 2); ring(x, y, 40, 'ye', .5); sfx('chest'); }
/* ---- Welt-Texte (Mini-Spiel-Wertungen) ---- */
var wtx = [];
function wText(s, x, y, c, d) {
  if (wtx.length > 14) wtx.shift();
  for (var i = 0; i < wtx.length; i++) { var o = wtx[i]; if (o.t < .5 && abs(o.x - x) < 40 && abs(o.y - y) < 8) y = o.y - 9; } // nicht übereinander
  wtx.push({ s: s, x: x, y: y, c: c || '#fff', t: 0, d: d || .9 });
}
function drawWText(dt) {
  for (var i = wtx.length - 1; i >= 0; i--) {
    var w = wtx[i]; w.t += dt; if (w.t >= w.d) { wtx.splice(i, 1); continue; }
    var k = w.t / w.d, sc = w.t < .12 ? 1 + (1 - w.t / .12) * .6 : 1;
    ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
    ctx.save(); ctx.translate(round(w.x), round(w.y - k * 14)); ctx.scale(sc, sc);
    ctx.font = fp(7); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 3; ctx.strokeStyle = '#0a0414'; ctx.strokeText(w.s, 0, 0); ctx.fillStyle = w.c; ctx.fillText(w.s, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
}
/* ---- Publikum: Jubelrufe am Bildschirmrand + Durchsagen bei Ereignissen ---- */
var cheers = [];
var CROWD = {
  airport: { boss: ['Gate 7: BjörN wurde erfolgreich ausgecheckt. Applaus aus der Business-Lounge.', 'Flug AOD-1024 ist wieder pünktlich. Danke, liebe Fluggäste.', 'Der Tower meldet: Luftraum wieder frei. Fast.'],
    w: ['APPLAUS!', 'BRAVO!', 'BOARDING!'], mgWin: ['Die Flughafenleitung bedankt sich für Ihre Kooperation.', 'Fundbüro meldet: alle Koffer wieder da. Ein Wunder.'], mgLose: ['Ihr Gepäck wurde fehlgeleitet. Nach Rabenstadt.', 'Sicherheitskontrolle nicht bestanden. Bitte stellen Sie sich hinten an.'] },
  karaoke: { boss: ['Das Publikum tobt! Standing Ovations an der Bar!', 'Zugabe! Zugabe! Tisch 4 wirft Unterwäsche. Bitte nicht.', 'Die Bar rastet aus – Freibier für alle! (Außer BjörN.)'],
    w: ['ZUGABE!', 'BRAVO!', 'WOOO!', 'JAAA!'], mgWin: ['Gänsehaut im ganzen Laden. Das war kein falscher Ton!', 'Der MC verneigt sich. Die Stimme des Abends!'], mgLose: ['Buuuh! Jemand hat die Musikbox ausgesteckt.', 'Das Publikum wirft Bierdeckel. Viele Bierdeckel.'] },
  disco: { boss: ['Der DJ dreht durch – die Menge auch! Hände in die Luft!', 'Die Tanzfläche bebt. Das war der Drop des Abends!', 'Konfetti-Kanonen: Feuer frei!'],
    w: ['WOOO!', 'DROP!', 'JAAA!', 'TANZ!'], mgWin: ['Tanzkönig gekrönt! Die Discokugel ist neidisch.', 'Perfekter Schritt. Der DJ spielt deinen Song.'], mgLose: ['Zwei linke Füße. Die Tanzfläche schweigt betreten.', 'Fehltritt! Der Rollschuh-Gang lacht.'] },
  casino: { boss: ['Die Bank ist erschüttert. Ein Croupier weint leise.', 'Rien ne va plus – für BjörN!', 'Die Spieler jubeln. Die Aufsicht notiert Ihr Gesicht.'],
    w: ['JACKPOT!', 'OHHH!', 'ALL IN!', 'BRAVO!'], mgWin: ['Jackpot! Die Spielaufsicht prüft das Ergebnis … schweigend.', 'Glückssträhne an Tisch 7! Der Pitboss schwitzt.'], mgLose: ['Die Bank gewinnt immer. Heute auch.', 'Verzockt! Der Automat lacht elektronisch.'] }
};
var ROU_LINES = ['Faites vos jeux! … Rien ne va plus.', 'Die Kugel rollt. Bitte keine Einsätze mehr.', 'Rouge, noir, Turbo-Gegner – das Haus entscheidet.', 'Croupier: „Les jeux sont faits."'];
function crowdSay(s) { if (!G || fin || !s) return; if (tick && tick.t < 4) return; announce(s); }
function cheer(kind, n) {
  var CR = CROWD[G.map] || CROWD.airport, words = kind === 'boo' ? [TX('BUUUH!'), TX('BUH!'), TX('AUSZIEHEN!'), TX('BUUH!')] : CR.w;
  n = n || 5;
  for (var i = 0; i < n && cheers.length < 10; i++) cheers.push({ s: pick(words), x: rnd() < .5 ? rr(.04, .3) : rr(.7, .96), y: rr(.55, .88), t: -i * .12, d: 1.3, c: kind === 'boo' ? '#ff5070' : pick(['#ffe680', '#ff6be0', '#7ff6ff', '#ffffff']) });
  if (kind !== 'boo') for (i = 0; i < 18; i++) { var a = rnd() * TAU; part(P.x + cos(a) * rr(40, 120), P.y - rr(60, 110), rr(-30, 30), rr(10, 60), rr(.8, 1.4), pick(['mg', 'cy', 'ye', 'gr', 'wh']), 2, 1, .5, 30); }
}
function crowdEvent(kind) {
  if (!G) return;
  var CR = CROWD[G.map] || CROWD.airport;
  if (kind === 'boss') { cheer('cheer', G.map === 'airport' ? 3 : 6); crowdSay(pick(CR.boss)); }
  else if (kind === 'mgWin') { cheer('cheer', 5); crowdSay(pick(CR.mgWin)); }
  else if (kind === 'mgLose') { cheer('boo', 4); crowdSay(pick(CR.mgLose)); }
}
function drawCheers(dt) {
  for (var i = cheers.length - 1; i >= 0; i--) {
    var c = cheers[i]; c.t += dt; if (c.t < 0) continue; if (c.t >= c.d) { cheers.splice(i, 1); continue; }
    var k = c.t / c.d; ctx.globalAlpha = k < .15 ? k / .15 : k > .7 ? (1 - k) / .3 : 1;
    ctx.font = fp(7); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#0a0414';
    var x = round(c.x * VW + sin(c.t * 9 + i) * 2), y = round(c.y * VH - k * 22);
    ctx.strokeText(c.s, x, y); ctx.fillStyle = c.c; ctx.fillText(c.s, x, y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}

/* ---- Mini-Spiel-Steuerung ---- */
var MG_INFO = {
  bags: { n: 'GEPÄCKBAND-RALLYE', c: '#ffb020', ck: 'or' },
  scan: { n: 'SICHERHEITSKONTROLLE', c: '#7ff6ff', ck: 'cy' },
  duel: { n: 'KARAOKE-DUELL', c: '#ff6be0', ck: 'mg' },
  dance: { n: 'DANCE-OFF', c: '#5aa0ff', ck: 'cy' },
  slot: { n: 'HIGH ROLLER', c: '#ffd84a', ck: 'ye' },
  gob: { n: 'JACKPOT-JAGD', c: '#ffd84a', ck: 'ye' }
};
function mgInit() {
  G.mg = { nextT: G.map === 'airport' ? 68 : 80, cur: null, n: 0, last: null };
  G.buf = {}; G.props = []; G.propT = 12; G.propN = 0; G.blog = [];
  wtx.length = 0; cheers.length = 0;
}
function mgBlocked() { // nicht mitten in Boss-Kämpfe/Finale – wartet aber höchstens ~40 s, damit alle 2–3 min etwas passiert
  if (fin || ult || G.dead) return true;
  if (!G.endless && G.len - G.t < 45) return true;
  if (G.rou && G.rou.spin > 0) return true;
  if (G.ev && !G.ev.done) return true; // Runde 11: kein Mini-Spiel während eines In-Run-Events
  var bn = G.bossNext, due = bn < BOSS_TIMES.length ? BOSS_TIMES[bn] - G.t : 1e9, late = G.t - G.mg.nextT > 40;
  if (due < 12) return true;
  if (late) return false;
  for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead && en[i].rb == null) return true; // BjörN im Kampf (Zufallsbosse blockieren nicht)
  if (due < 25) return true;
  if (G.cp && G.cp.cur && G.cp.cur.t < 30) return true;
  return false;
}
function mgPick() {
  var m = G.map, k;
  if (m === 'karaoke') k = 'duel';
  else if (m === 'disco') k = 'dance';
  else if (m === 'casino') k = G.t < 150 ? 'gob' : G.mg.last === 'slot' ? 'gob' : 'slot'; // Automat erst, wenn genug Lauf-Credits da sind
  else k = G.mg.last === 'bags' ? 'scan' : G.mg.last === 'scan' ? 'bags' : (rnd() < .5 ? 'bags' : 'scan');
  return k;
}
function mgSpot(d0, d1) { // Platz vor dem Spieler (Bewegungsrichtung), sonst zufällig
  var a = (abs(P.vx) + abs(P.vy) > 5) ? atan2(P.vy, P.vx) + rr(-.8, .8) : rnd() * TAU, d = rr(d0, d1);
  return [P.x + cos(a) * d, P.y + sin(a) * d * .75];
}
function mgStart(k) {
  var M = G.mg, I = MG_INFO[k], c = { k: k, t: 0, dur: 25, done: false, res: 0 }, i, p;
  if (!I) return null;
  M.cur = c; M.n++; M.last = k;
  if (k === 'bags') {
    c.dur = 30; c.got = 0; c.bags = [];
    var a0 = rnd() * TAU;
    for (i = 0; i < 5; i++) { var a = a0 + i / 5 * TAU + rr(-.35, .35), d = rr(115, 235); c.bags.push({ x: P.x + cos(a) * d, y: P.y + sin(a) * d * .78, got: false, ph: rnd() * 6, col: pick(['#ff5a3a', '#3aa0ff', '#ffd84a', '#b45aff', '#3affa0']) }); }
    showAlert(TX('GEPÄCKBAND-RALLYE!'), TX('Sammle 5 verlorene Koffer in 30 s!'), 'or', 2.6);
    crowdSay(pick([TX('Achtung: Herrenlose Koffer im Terminal! Bitte einsammeln – zack, zack!'), TX('Gepäckband 3 ist durchgedreht. Wer findet die 5 Koffer?'), TX('Fundbüro an alle: 5 Koffer haben sich selbstständig gemacht.')]));
  } else if (k === 'scan') {
    c.dur = 26; c.need = 7; c.prog = 0; c.inG = false; c.spT = 1.5; c.beep = 0;
    p = mgSpot(80, 110); c.x = p[0]; c.y = p[1];
    showAlert(TX('SICHERHEITSKONTROLLE!'), TX('Bleib 7 s im Scanner – die Gegner schubsen!'), 'cy', 2.6);
    crowdSay(pick([TX('Bitte treten Sie in den Körperscanner. Flüssigkeiten über 100 ml sind verboten. Katanas auch.'), TX('Zufällige Sicherheitskontrolle! Bitte stillhalten. Ja, auch während der Apokalypse.')]));
  } else if (k === 'duel') {
    var b0 = ceil(G.t * BEAT_HZ) + 5, ln = 1;
    c.cx = P.x; c.cy = P.y + 6; c.notes = []; c.score = 0; c.max = 0; c.hit = 0; c.perf = 0; c.cmb = 0;
    for (i = 0; i < 16; i++) { ln = i === 0 ? 1 : (rnd() < .3 ? ln : clamp(ln + (rnd() < .5 ? -1 : 1) * (rnd() < .8 ? 1 : 2), 0, 2)); c.notes.push({ b: b0 + i * 2, ln: ln, j: 0 }); }
    c.max = c.notes.length * 2; c.endB = b0 + 32 + 1; c.dur = (c.endB - G.t * BEAT_HZ) / BEAT_HZ + .5;
    showAlert(TX('KARAOKE-DUELL!'), TX('Stell dich im Takt in den Ring, auf den die Note fällt!'), 'mg', 2.8);
    crowdSay(pick([TX('Duell auf der Bühne! BjörN hat das Mikro – du hast die Füße. Im Takt bleiben!'), TX('Karaoke-Duell! Wer den Takt hält, kriegt Gänsehaut. Wer nicht: Buhrufe.')]));
  } else if (k === 'dance') {
    var b1 = ceil(G.t * BEAT_HZ) + 5, cur = ri(0, 8);
    c.cx = P.x; c.cy = P.y + 4; c.ts = 30; c.steps = []; c.hits = 0; c.cmb = 0; c.best = 0; c.si = 0; c.flash = {};
    for (i = 0; i < 14; i++) {
      var nb = [];
      for (var q = 0; q < 9; q++) if (q !== cur && abs((q % 3) - (cur % 3)) <= 1 && abs(floor(q / 3) - floor(cur / 3)) <= 1) nb.push(q);
      if (i) cur = pick(nb);
      c.steps.push({ b: b1 + i * 2, tile: cur, j: 0 });
    }
    c.endB = b1 + 28 + 1; c.dur = (c.endB - G.t * BEAT_HZ) / BEAT_HZ + .5;
    showAlert('DANCE-OFF!', TX('Steh im Takt auf der leuchtenden Kachel!'), 'cy', 2.8);
    crowdSay(pick([TX('Dance-Off! Der DJ will sehen, was du draufhast. Folge den Kacheln!'), TX('Achtung, Tanzfläche frei für ein Dance-Off! Takt halten, Kombo holen!')]));
  } else if (k === 'slot') {
    c.dur = 24; p = mgSpot(70, 95); c.x = p[0]; c.y = p[1]; c.st = 0; c.spins = 0; c.inS = false; c.reels = [0, 1, 2]; c.res = null; c.sT = 0; c.bet = 0; c.net = 0;
    showAlert('HIGH ROLLER!', TX('Lauf in den Automaten: Einsatz = 25 % deiner Lauf-Credits'), 'ye', 2.8);
    crowdSay(pick([TX('Ein goldener Spielautomat ist aufgetaucht. Nur für High Roller. Und Samurai.'), TX('Croupier: „Wer wagt, gewinnt. Meistens das Haus."')]));
  } else if (k === 'gob') {
    c.dur = 22; p = mgSpot(90, 130);
    var e = spawnEnemy('c_chip', p[0], p[1], 1);
    if (!e) { M.cur = null; M.nextT = G.t + 20; return null; }
    e.gob = true; e.r = 7; e.dmg = 0; e.kbr = .6; e.xp = 0; e.spd = 0; e.col = 'ye'; e.gT = 0; e.gA = rnd() * TAU; e.coinT = 0; e.coins = 0;
    e.hp = e.mhp = round(max(420 * hpMul(G.t), dpsEst() * 8));
    c.e = e; c.coins = 0;
    ring(e.x, e.y, 30, 'ye', .5); burst(e.x, e.y, 20, 'ye', 120, .5, 2);
    showAlert(TX('JACKPOT-JAGD!'), TX('Ein goldener Jeton-Kobold! Jeder Treffer wirft Münzen ab!'), 'ye', 2.8);
    crowdSay(pick([TX('Achtung: Ein goldener Jetonstapel ist dem Tresor entkommen! Finderlohn garantiert.'), TX('Der Jackpot ist weggelaufen. Wörtlich. Bitte einfangen!')]));
  }
  sfx(k === 'slot' || k === 'gob' ? (hasSfx('roulette') ? 'roulette' : 'chime') : k === 'duel' ? (hasSfx('spotlight') ? 'spotlight' : 'chime') : k === 'dance' ? (hasSfx('disco') ? 'disco' : 'chime') : 'siren');
  return c;
}
function mgEnd(c, tier, title, sub) { // tier: 2 Sieg, 1 teilweise, 0 verloren
  c.done = true; c.res = tier;
  var M = G.mg; M.cur = null; M.nextT = G.t + rr(105, 145);
  var I = MG_INFO[c.k];
  showAlert(title, sub, tier === 2 ? 'ye' : tier === 1 ? I.ck : 'rd', 2.8);
  if (tier === 2) { sfx(hasSfx('checkpoint') ? 'checkpoint' : 'levelup'); flashC = max(flashC, .25); flashCK = 'ye'; ring(P.x, P.y, 60, 'ye', .5); burst(P.x, P.y, 30, 'ye', 160, .6, 2); crowdEvent('mgWin'); }
  else if (tier === 1) sfx('upgrade', 1);
  else { sfx('hurt'); crowdEvent('mgLose'); }
}
function mgSpawnRing(type, n, R) {
  for (var i = 0; i < n; i++) { var a = i / n * TAU, e = spawnEnemy(type, P.x + cos(a) * R, P.y + sin(a) * R * .8, hpMul(G.t)); if (e) initMob(e); }
}
function inEll(x, y, cx, cy, r, ky) { var dx = x - cx, dy = (y - cy) / (ky || .7); return dx * dx + dy * dy < r * r; }
function updateMinigames(dt) {
  var M = G.mg, k;
  for (k in G.buf) if (G.buf[k] <= G.t) { delete G.buf[k]; recalc(); floatLabel(BUFS[k].n + TX(' vorbei'), '#8fa8c8'); }
  updateProps(dt);
  if (!M) return;
  var c = M.cur;
  if (!c) { if (G.t >= M.nextT) { if (mgBlocked()) M.nextT = G.t + 6; else mgStart(mgPick()); } return; }
  c.t += dt;
  var left = c.dur - c.t, i, bt = G.t * BEAT_HZ;
  if (c.k === 'bags') {
    for (i = 0; i < c.bags.length; i++) {
      var b = c.bags[i]; if (b.got) continue;
      var bx = P.x - b.x, by = P.y - b.y;
      if (bx * bx + by * by < 15 * 15) {
        b.got = true; c.got++; sfx('pickup'); burst(b.x, b.y, 14, 'or', 110, .4, 2); ring(b.x, b.y, 18, 'ye', .3);
        wText(TX('KOFFER ') + c.got + '/5', b.x, b.y - 12, '#ffd84a', 1.1);
      }
    }
    if (c.got >= 5) { prizeChest(P.x + 30, P.y - 10); giveCr(60); P.hp = min(ST.maxHp, P.hp + ST.maxHp * .1); mgEnd(c, 2, TX('ALLE KOFFER GEFUNDEN!'), TX('Finderlohn: Diamant-Truhe + 60 Credits')); }
    else if (left <= 0) {
      if (c.got >= 3) { giveCr(12 * c.got); for (i = 0; i < 6; i++) dropGem(P.x + rr(-24, 24), P.y + rr(-18, 18), 4); mgEnd(c, 1, c.got + TX(' VON 5 KOFFERN'), TX('Teil-Finderlohn: ') + 12 * c.got + TX(' Credits')); }
      else { mgSpawnRing(G.map === 'airport' ? 'bag' : pickType(), 10, 120); mgEnd(c, 0, TX('GEPÄCK VERLOREN!'), TX('Die Koffer-Bots sind sauer und kommen zurück …')); }
    }
  } else if (c.k === 'scan') {
    var inn = abs(P.x - c.x) < 19 && abs(P.y - c.y) < 14;
    if (inn) {
      c.prog += dt; c.beep -= dt;
      if (c.beep <= 0) { c.beep = 1; sfx('zap'); }
      // Gegner schubsen Apu aus dem Scanner
      var px = 0, py = 0;
      query(P.x, P.y, 9, function (e, dx, dy) { if (e.gob || e.dummy) return; var dd = sqrt(dx * dx + dy * dy) || 1, w = e.boss ? 3 : e.big ? 1.8 : 1; px -= dx / dd * w; py -= dy / dd * w; });
      var pl0 = sqrt(px * px + py * py);
      if (pl0 > 0) { var pv = min(95, 26 * pl0); P.x += px / pl0 * pv * dt; P.y += py / pl0 * pv * dt; if (rnd() < .1) part(P.x, P.y, rr(-30, 30), rr(-30, 30), .25, 'cy', 1, 1, 6); }
    } else c.prog = max(0, c.prog - dt * .3);
    if (inn !== c.inG) { c.inG = inn; if (!inn && c.prog > .5 && left > 0) wText(TX('RAUSGESCHUBST!'), P.x, P.y - 16, '#ff6b6b', .9); }
    c.spT -= dt;
    if (c.spT <= 0) { c.spT = 2.6; var ty = G.map === 'airport' ? (tS() > 240 ? 'cyborg' : 'junkie') : pickType(); for (i = 0; i < 4; i++) { var sa = rnd() * TAU, se = spawnEnemy(ty, c.x + cos(sa) * 150, c.y + sin(sa) * 110, hpMul(G.t)); if (se) initMob(se); } }
    if (c.prog >= c.need) { giveBuf('prio', 55); giveCr(45); P.hp = min(ST.maxHp, P.hp + ST.maxHp * .25); mgEnd(c, 2, TX('KONTROLLE BESTANDEN!'), TX('Priority-Pass: +25 % Tempo, +50 % Sammelradius · +25 % HP')); }
    else if (left <= 0) { if (c.prog >= c.need * .6) { giveCr(20); mgEnd(c, 1, TX('FAST DURCH …'), TX('Nachkontrolle erspart: +20 Credits')); } else { mgSpawnRing(G.map === 'airport' ? 'cyborg' : pickType(), 8, 120); mgEnd(c, 0, TX('KONTROLLE NICHT BESTANDEN!'), TX('Der Zoll schickt Verstärkung')); } }
  } else if (c.k === 'duel') {
    for (i = 0; i < c.notes.length; i++) {
      var n = c.notes[i]; if (n.j || bt < n.b) continue;
      var rx = c.cx + (n.ln - 1) * 40, dxr = P.x - rx, dyr = (P.y - c.cy) / .7, dr = sqrt(dxr * dxr + dyr * dyr);
      if (dr < 9) { n.j = 3; c.score += 2; c.perf++; c.hit++; c.cmb++; wText(TX('PERFEKT!'), rx, c.cy - 16, '#ffe680'); sfx('perfect'); ring(rx, c.cy, 18, 'ye', .3); }
      else if (dr < 20) { n.j = 2; c.score += 1; c.hit++; c.cmb++; wText(TX('GUT'), rx, c.cy - 16, '#7ff6ff'); sfx('perfect'); ring(rx, c.cy, 16, 'cy', .25); }
      else { n.j = 1; c.cmb = 0; wText(TX('DANEBEN'), rx, c.cy - 16, '#ff6b6b'); sfx('click'); }
      if (c.cmb && c.cmb % 5 === 0) wText(c.cmb + TX('ER KOMBO!'), c.cx, c.cy - 30, '#ff6be0', 1.1);
    }
    if (bt >= c.endB || left <= -1) {
      var pc = c.score / c.max;
      if (pc >= .7) { giveBuf('goose', 60); giveCr(50); mgEnd(c, 2, TX('GÄNSEHAUT!'), round(pc * 100) + TX(' % · +25 % Schaden für 60 s · +50 Credits')); }
      else if (pc >= .4) { giveBuf('goose', 25); giveCr(20); mgEnd(c, 1, TX('SOLIDE STIMME'), round(pc * 100) + TX(' % · Gänsehaut 25 s · +20 Credits')); }
      else { G.buf.boo = G.t + 30; recalc(); floatLabel(TX('BUHRUFE · mehr Gegner · 30 s'), '#ff5070'); mgSpawnRing(G.map === 'karaoke' ? 'k_groupie' : pickType(), 14, 125); mgEnd(c, 0, TX('BUHRUFE!'), round(pc * 100) + TX(' % · Das Publikum stürmt die Bühne!')); }
    }
  } else if (c.k === 'dance') {
    for (i = 0; i < c.steps.length; i++) {
      var s = c.steps[i]; if (s.j || bt < s.b) continue;
      var tx = c.cx + (s.tile % 3 - 1) * c.ts, ty2 = c.cy + (floor(s.tile / 3) - 1) * c.ts * .75;
      if (abs(P.x - tx) <= c.ts / 2 + 1 && abs(P.y - ty2) <= c.ts * .375 + 2) {
        s.j = 2; c.hits++; c.cmb++; c.best = max(c.best, c.cmb); c.flash[s.tile] = .35; sfx('perfect');
        wText(c.cmb >= 3 ? TX('KOMBO ×') + c.cmb : TX('TREFFER!'), tx, ty2 - 14, c.cmb >= 5 ? '#ff6be0' : '#7ff6ff');
        for (var q = 0; q < 6; q++) part(tx + rr(-10, 10), ty2 + rr(-6, 6), 0, rr(-60, -20), .45, pick(['mg', 'cy', 'ye']), 1, 0, 1);
      } else { s.j = 1; c.cmb = 0; wText(TX('FEHLTRITT'), tx, ty2 - 14, '#ff6b6b'); sfx('click'); }
    }
    for (k in c.flash) { c.flash[k] -= dt; if (c.flash[k] <= 0) delete c.flash[k]; }
    if (bt >= c.endB || left <= -1) {
      if (c.hits >= 11) { giveBuf('fever', 50); giveCr(60); for (i = 0; i < 10; i++) dropGem(P.x + rr(-30, 30), P.y + rr(-22, 22), 6); mgEnd(c, 2, TX('TANZKÖNIG!'), c.hits + TX('/14 · Beste Kombo ') + c.best + TX(' · Tanzfieber 50 s · +60 Credits')); }
      else if (c.hits >= 7) { giveBuf('fever', 20); giveCr(25); mgEnd(c, 1, TX('NICHT SCHLECHT!'), c.hits + TX('/14 · Tanzfieber 20 s · +25 Credits')); }
      else { giveCr(5); mgEnd(c, 0, TX('ZWEI LINKE FÜSSE'), c.hits + TX('/14 · Trostpreis: 5 Credits')); }
    }
  } else if (c.k === 'slot') {
    var inS = abs(P.x - c.x) < 19 && P.y > c.y - 20 && P.y < c.y + 14;
    if (c.st === 0 && inS && !c.inS && c.spins < 3 && left > 0) {
      var have = runCr(); c.bet = max(20, round(have * .25));
      if (have < 20) { if (G.t - (c.msgT || -9) > 3) { c.msgT = G.t; wText(TX('ZU WENIG CREDITS'), c.x, c.y - 30, '#ff6b6b', 1.2); } }
      else {
        G.crBonus -= c.bet; c.net -= c.bet; c.st = 1; c.sT = 0; c.spins++;
        var r = rnd(); c.res = r < .14 ? 2 : r < .5 ? 1 : 0;
        wText('-' + c.bet + ' CR', c.x, c.y - 30, '#ff9a6a', 1.2); sfx(hasSfx('roulette') ? 'roulette' : 'chime');
        c.dur = max(c.dur, c.t + 3.5);
      }
    }
    c.inS = inS;
    if (c.st === 1) {
      c.sT += dt;
      for (i = 0; i < 3; i++) if (c.sT < .9 + i * .45) c.reels[i] = floor(c.sT * 14 + i * 3) % 3;
      if (c.sT >= 1.0 + 2 * .45) {
        c.reels = c.res === 2 ? [0, 0, 0] : c.res === 1 ? [1, 1, 2] : [2, 0, 1];
        if (c.res === 2) { var win = c.bet * 3; G.crBonus += win; c.net += win; prizeChest(c.x + 26, c.y + 8); giveBuf('luck', 40); wText('JACKPOT! +' + win + ' CR', c.x, c.y - 34, '#ffe680', 1.6); burst(c.x, c.y - 10, 40, 'ye', 200, .8, 2); flashC = max(flashC, .3); flashCK = 'ye'; cheer('cheer', 6); sfx('chest'); }
        else if (c.res === 1) { var w2 = round(c.bet * 1.6); G.crBonus += w2; c.net += w2; wText(TX('ZWEI GLEICHE! +') + w2 + ' CR', c.x, c.y - 34, '#7ff6ff', 1.4); burst(c.x, c.y - 10, 16, 'ye', 120, .5, 1); sfx('upgrade', 1); }
        else { wText(TX('NIETE!'), c.x, c.y - 34, '#ff6b6b', 1.2); sfx('hurt'); for (i = 0; i < 4; i++) part(c.x + rr(-6, 6), c.y - 12, rr(-40, 40), rr(-60, -20), .6, 'sv', 1, 1, 2, 120); }
        c.st = 2; c.sT = 0;
      }
    } else if (c.st === 2) { c.sT += dt; if (c.sT > 1.2) c.st = 0; }
    if (left <= 0 && c.st === 0) {
      if (!c.spins) mgEnd(c, 1, TX('KEIN EINSATZ'), TX('Der Automat rollt beleidigt davon.'));
      else if (c.net > 0) mgEnd(c, 2, 'HIGH ROLLER!', TX('Bilanz: +') + c.net + TX(' Credits'));
      else mgEnd(c, 0, TX('DAS HAUS GEWINNT'), TX('Bilanz: ') + c.net + TX(' Credits'));
      burst(c.x, c.y, 24, 'ye', 120, .5, 2);
    }
  } else if (c.k === 'gob') {
    var e = c.e;
    if (!e || e.dead) { if (!c.done) mgEnd(c, 2, TX('JACKPOT GEKNACKT!'), TX('Diamant-Truhe · ') + c.coins + TX(' Münzen erbeutet · +80 Credits')); }
    else if (left <= 0) {
      e.dead = true; burst(e.x, e.y, 30, 'ye', 160, .6, 2); ring(e.x, e.y, 26, 'ye', .4); wText(TX('ENTWISCHT!'), e.x, e.y - 14, '#ffd84a', 1.2);
      mgEnd(c, c.coins >= 12 ? 1 : 0, c.coins >= 12 ? TX('KOBOLD ENTWISCHT') : TX('JACKPOT ENTWISCHT!'), c.coins + TX(' Münzen erbeutet (') + c.coins + TX(' Credits)'));
    }
  }
  if (G.map === 'karaoke' && M.cur) G.orwT = max(G.orwT, 6); // kein Ohrwurm während des Duells
}
/* Jeton-Kobold: flieht, schlägt Haken, bleibt aber in Reichweite */
function gobAI(e, dt, dx, dy, d) {
  e.gT -= dt;
  if (e.gT <= 0) { e.gT = rr(.5, .95); var away = atan2(-dy, -dx); e.gA = d > 190 ? atan2(dy, dx) + rr(-1.3, 1.3) : away + rr(-1.1, 1.1); }
  var sp = ST.spd * (d < 70 ? .92 : .7) * (e.slow > 0 ? .6 : 1);
  AIX = cos(e.gA) * sp; AIY = sin(e.gA) * sp * .85;
  if (rnd() < .25) part(e.x + rr(-3, 3), e.y + 4, 0, rr(-20, -5), .4, 'ye', 1, 0, 1);
}
function gobHit(e, dmg) {
  var cap = max(1, ceil(e.mhp * .035)); dmg = min(dmg, cap);
  var bud = e.mhp / 9, now = G.t;
  e.bA = max(0, (e.bA || 0) - bud * (now - (e.bT == null ? now : e.bT))); e.bT = now;
  if (e.bA + dmg > bud) dmg = max(1, round(dmg - (e.bA + dmg - bud) * .92));
  e.bA += dmg;
  if (G.t - (e.cT || 0) > .14) { // Münzen fallen lassen
    e.cT = G.t; var c = G.mg && G.mg.cur; if (c && c.k === 'gob') c.coins++;
    G.crBonus += 1; dropGem(e.x + rr(-8, 8), e.y + rr(-6, 6), 2);
    part(e.x, e.y - 6, rr(-50, 50), rr(-90, -40), .5, 'ye', 2, 1, 1, 200); sfx1('coin');
  }
  return dmg;
}
function gobDown(e) {
  burst(e.x, e.y, 50, 'ye', 220, .8, 2); ring(e.x, e.y, 50, 'ye', .5); flashC = max(flashC, .3); flashCK = 'ye'; addTrauma(.35);
  prizeChest(e.x, e.y); G.crBonus += 80; wText('JACKPOT! +80 CR', e.x, e.y - 16, '#ffe680', 1.6);
  for (var i = 0; i < 12; i++) dropGem(e.x + rr(-24, 24), e.y + rr(-18, 18), 5);
  cheer('cheer', 6);
}

/* ---- Umgebung: Gepäckwagen, explodierende Boxen, Nebelmaschinen, Chip-Fontänen ---- */
var PROP_K = { airport: 'cart', karaoke: 'spk', disco: 'fogm', casino: 'fount' };
var PROP_N = { cart: 'Gepäckwagen', spk: 'Monitorbox', fogm: 'Nebelmaschine', fount: 'Chip-Fontäne' };
function spawnProp() {
  var k = PROP_K[G.map] || 'cart', a = (abs(P.vx) + abs(P.vy) > 5) ? atan2(P.vy, P.vx) + rr(-1.1, 1.1) : rnd() * TAU, d = rr(150, 250);
  G.props.push({ k: k, x: P.x + cos(a) * d, y: P.y + sin(a) * d * .75, vx: 0, vy: 0, cd: 0, st: 0, ft: 0, fog: 0, spew: 0, kid: 0, ph: rnd() * 6, dead: false });
  G.propN++;
}
function propSrc(fn) { var o = SRC; SRC = 'umgebung'; try { fn(); } finally { SRC = o; } }
function updateProps(dt) {
  var L = G.props, i;
  if (!L) return;
  G.propT -= dt;
  if (G.propT <= 0) {
    G.propT = 4;
    for (i = L.length - 1; i >= 0; i--) { var q = L[i], qx = q.x - P.x, qy = q.y - P.y; if (q.dead || (qx * qx + qy * qy > 760 * 760 && q.fog <= 0 && q.spew <= 0)) L.splice(i, 1); }
    if (L.length < 2 && G.t > 15 && !fin) spawnProp();
  }
  for (i = 0; i < L.length; i++) {
    var p = L[i]; if (p.dead) continue;
    var dx = P.x - p.x, dy = P.y - p.y, d = sqrt(dx * dx + dy * dy), touch = d < 17 && !G.dead;
    if (p.cd > 0) p.cd -= dt;
    if (p.k === 'cart') {
      var v = sqrt(p.vx * p.vx + p.vy * p.vy);
      if (touch && v < 40 && p.cd <= 0) { // anrempeln → rollt los
        var ka = d > .5 ? atan2(-dy, -dx) : P.aim; p.vx = cos(ka) * 290; p.vy = sin(ka) * 290 * .85; p.kid++; p.cd = .5; p.hits = 0;
        sfx('slash'); burst(p.x, p.y, 8, 'or', 80, .3); wText(TX('RUMMS!'), p.x, p.y - 12, '#ffb020', .7);
      }
      if (v > 45) {
        var pp = p;
        propSrc(function () {
          query(pp.x, pp.y, 14, function (e, ex, ey) {
            if (e.cartK === pp.kid || e.dummy) return; e.cartK = pp.kid; pp.hits++;
            roll(48 * hpMul(G.t), .1, 0); hitEnemy(e, rD, rC, atan2(pp.vy, pp.vx), e.boss ? 60 : 320, true);
          });
        });
        if (p.hits >= 6 && !p.cmbShown) { p.cmbShown = true; wText('STRIKE!', p.x, p.y - 14, '#ffe680', 1); }
        if (rnd() < .4) part(p.x + rr(-5, 5), p.y + 5, -p.vx * .1, -p.vy * .1, .3, 'or', 1, 1, 4);
      } else p.cmbShown = false;
      var fr = Math.exp(-1.5 * dt); p.vx *= fr; p.vy *= fr; p.x += p.vx * dt; p.y += p.vy * dt;
    } else if (p.k === 'spk') {
      if (p.st === 0 && touch) { p.st = 1; p.ft = 1.3; sfx('zap'); wText(TX('RÜCKKOPPLUNG!'), p.x, p.y - 16, '#ff6be0', 1.1); }
      if (p.st === 1) {
        p.ft -= dt;
        if (p.ft <= 0) {
          p.st = 2; p.dead = true;
          propSrc(function () { explode(p.x, p.y, 72, 120 * hpMul(G.t), 'mg', true); });
          ring(p.x, p.y, 90, 'pk', .5); flashC = max(flashC, .12); flashCK = 'mg'; sfx('boom', true);
          for (var w = 0; w < 6; w++) part(p.x, p.y - 6, rr(-120, 120), rr(-160, -40), .7, pick(['mg', 'cy', 'ye']), 2, 1, 1.5, 260);
          wText(TX('FIEEEP!'), p.x, p.y - 20, '#ffffff', 1);
        }
      }
    } else if (p.k === 'fogm') {
      if (touch && p.cd <= 0 && p.fog <= 0) { p.fog = 7; p.cd = 28; p.fT = 0; sfx('light'); wText(TX('NEBEL!'), p.x, p.y - 14, '#d8b8ff', 1); }
      if (p.fog > 0) {
        p.fog -= dt; p.fT -= dt;
        if (p.fT <= 0) { p.fT = .2; query(p.x, p.y - 4, 64, function (e) { if (!e.boss) { e.slow = max(e.slow, .5); if (!e.fogC) { e.fogC = 1; e.kx += rr(-60, 60); e.ky += rr(-60, 60); } } else e.slow = max(e.slow, .25); }); }
      }
    } else if (p.k === 'fount') {
      if (touch && p.cd <= 0 && p.spew <= 0) { p.spew = 3.2; p.cd = 42; p.sT = 0; p.cT = 0; sfx('chest'); wText(TX('CHIP-FONTÄNE!'), p.x, p.y - 16, '#ffd84a', 1.2); }
      if (p.spew > 0) {
        p.spew -= dt; p.sT -= dt; p.cT -= dt;
        if (p.sT <= 0) { p.sT = .09; var ga = rnd() * TAU, gd = rr(12, 46); dropGem(p.x + cos(ga) * gd, p.y + sin(ga) * gd * .75, 2); part(p.x, p.y - 8, cos(ga) * gd * 2.4, -rr(70, 130), .5, 'ye', 2, 1, 1, 260); }
        if (p.cT <= 0) { p.cT = .4; G.crBonus += 1; }
      }
    }
  }
}
function drawProps(t) {
  var L = G.props; if (!L) return;
  for (var i = 0; i < L.length; i++) {
    var p = L[i]; if (p.dead) continue;
    if (p.x < camX - 40 || p.x > camX + VW + 40 || p.y < camY - 40 || p.y > camY + VH + 40) continue;
    var x = round(p.x + (p.k === 'spk' && p.st === 1 ? rr(-1, 1) * (1.3 - p.ft) * 2 : 0)), y = round(p.y), rdy = p.cd <= 0 && p.st === 0 && p.fog <= 0 && p.spew <= 0, X0 = x, Y0 = y;
    if (p.k === 'fogm' && p.fog > 0) {
      var ff = min(1, p.fog / 1.5);
      for (var f = 0; f < 7; f++) { var fa = f * .9 + t * .4, fr = 26 + 20 * sin(t * .7 + f); ctx.globalAlpha = .22 * ff; ctx.drawImage(fogSpr, round(p.x + cos(fa) * fr * .9 - 30), round(p.y - 4 + sin(fa) * fr * .55 - 22), 60, 44); }
      ctx.globalAlpha = 1;
    }
    if (rdy) { ctx.globalAlpha = .45 + .25 * sin(t * 4 + p.ph); ctx.strokeStyle = p.k === 'cart' ? '#ffb020' : p.k === 'spk' ? '#ff2bd6' : p.k === 'fogm' ? '#3affd0' : '#ffd84a'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -t * 8; ctx.beginPath(); ctx.ellipse(x, y + 5, 17, 7, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6); x = 0; y = 0;
    ctx.drawImage(shadowSpr, x - 9, y + 4, 18, 5);
    if (p.k === 'cart') {
      ctx.fillStyle = '#2a2e3a'; ctx.fillRect(x - 9, y - 2, 18, 5); ctx.fillStyle = '#5a6478'; ctx.fillRect(x - 9, y - 2, 18, 1); ctx.fillRect(x + 8, y - 9, 1, 8);
      ctx.fillStyle = '#c84a2a'; ctx.fillRect(x - 7, y - 8, 7, 6); ctx.fillStyle = '#3a6ad0'; ctx.fillRect(x - 1, y - 6, 7, 4); ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 5, y - 9, 3, 1);
      ctx.fillStyle = '#111'; ctx.fillRect(x - 8, y + 3, 3, 2); ctx.fillRect(x + 5, y + 3, 3, 2);
    } else if (p.k === 'spk') {
      var fl = p.st === 1 && floor(t * 14) % 2;
      ctx.fillStyle = '#16121e'; ctx.fillRect(x - 7, y - 12, 14, 16); ctx.fillStyle = fl ? '#ff2bd6' : '#2c2638'; ctx.fillRect(x - 6, y - 11, 12, 14);
      ctx.fillStyle = '#0a0812'; ctx.beginPath(); ctx.arc(x, y - 1, 4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 8, 2, 0, TAU); ctx.fill();
      ctx.fillStyle = fl ? '#ffffff' : '#ff2bd6'; ctx.fillRect(x - 1, y - 2, 2, 2);
    } else if (p.k === 'fogm') {
      ctx.fillStyle = '#0a0812'; ctx.fillRect(x - 9, y - 7, 18, 11); ctx.fillStyle = '#4a4670'; ctx.fillRect(x - 8, y - 6, 16, 9); ctx.fillStyle = '#8a86b8'; ctx.fillRect(x - 8, y - 6, 16, 2); ctx.fillStyle = '#3affd0'; ctx.fillRect(x - 8, y + 2, 16, 1);
      ctx.fillStyle = '#0a0812'; ctx.fillRect(x + 6, y - 4, 4, 4); ctx.fillStyle = p.fog > 0 ? '#ff6be0' : rdy ? '#3affd0' : '#555'; ctx.fillRect(x - 6, y - 2, 2, 2);
    } else if (p.k === 'fount') {
      ctx.fillStyle = '#3a2a08'; ctx.fillRect(x - 9, y - 2, 18, 6); ctx.fillStyle = '#c89a2a'; ctx.fillRect(x - 9, y - 2, 18, 1);
      ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 2, y - 10, 4, 8); ctx.fillStyle = '#ff2650'; ctx.fillRect(x - 6, y - 4, 3, 2); ctx.fillStyle = '#3a8aff'; ctx.fillRect(x + 3, y - 4, 3, 2);
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(x - 1, y - 10, 1, 1);
    }
    ctx.restore();
    if (rdy && abs(p.x - P.x) < 150 && abs(p.y - P.y) < 110) { var bob = abs(sin(t * 4 + p.ph)) * 2; worldLabel('!', X0, Y0 - 24 - bob, '#ffe680'); }
  }
}
function drawPropsLight(t) {
  var L = G.props; if (!L) return;
  for (var i = 0; i < L.length; i++) {
    var p = L[i]; if (p.dead) continue;
    if (p.x < camX - 60 || p.x > camX + VW + 60 || p.y < camY - 60 || p.y > camY + VH + 60) continue;
    var rdy = p.cd <= 0 && p.st === 0 && p.fog <= 0 && p.spew <= 0;
    if (p.k === 'spk') glowAt(p.st === 1 ? 'wh' : 'mg', p.x, p.y - 4, p.st === 1 ? 26 + 10 * sin(t * 30) : 14, p.st === 1 ? .6 : .3);
    else if (p.k === 'fount') glowAt('ye', p.x, p.y - 6, p.spew > 0 ? 34 : 16, p.spew > 0 ? .6 : .3 + .1 * sin(t * 4));
    else if (p.k === 'fogm') glowAt(p.fog > 0 ? 'mg' : 'te', p.x, p.y - 2, p.fog > 0 ? 50 : 20, p.fog > 0 ? .25 : rdy ? .45 + .1 * sin(t * 4) : .1);
    else if (p.k === 'cart') { var v = sqrt(p.vx * p.vx + p.vy * p.vy); glowAt('or', p.x, p.y, v > 45 ? 22 : 10, v > 45 ? .5 : .18); }
  }
}

/* ---- Mini-Spiele zeichnen ---- */
function mgGround(t) {
  var c = G.mg && G.mg.cur; if (!c) return;
  if (R3) return mg3Ground(c, t);
  var i, bt = G.t * BEAT_HZ, bp = beatPh(), pul = max(0, 1 - bp * 2.4);
  if (c.k === 'bags') {
    for (i = 0; i < c.bags.length; i++) {
      var b = c.bags[i]; if (b.got) continue;
      var x = round(b.x), y = round(b.y + sin(t * 4 + b.ph) * 1.5);
      ctx.drawImage(shadowSpr, x - 7, y + 4, 14, 4);
      ctx.fillStyle = '#0a0414'; ctx.fillRect(x - 7, y - 6, 14, 11);
      ctx.fillStyle = b.col; ctx.fillRect(x - 6, y - 5, 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 6, y - 5, 12, 1); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 6, y - 1, 12, 1);
      ctx.fillStyle = '#0a0414'; ctx.fillRect(x - 3, y - 8, 6, 2); ctx.fillStyle = '#fff6c8'; ctx.fillRect(x + 3, y + 1, 2, 3);
    }
  } else if (c.k === 'scan') {
    var x0 = 0, y0 = 0, inn = c.inG, k = clamp(c.prog / c.need, 0, 1);
    ctx.save(); ctx.translate(round(c.x), round(c.y)); ctx.scale(1.3, 1.3);
    ctx.globalAlpha = .35 + .15 * sin(t * 6); ctx.fillStyle = inn ? '#00f0ff' : '#3a6a8a'; ctx.fillRect(x0 - 14, y0 - 10, 28, 20); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#7ff6ff'; ctx.setLineDash([3, 2]); ctx.lineDashOffset = -t * 12; ctx.lineWidth = 1; ctx.strokeRect(x0 - 14.5, y0 - 10.5, 29, 21); ctx.setLineDash([]);
    ctx.fillStyle = '#1a2030'; ctx.fillRect(x0 - 17, y0 - 30, 4, 32); ctx.fillRect(x0 + 13, y0 - 30, 4, 32); ctx.fillRect(x0 - 17, y0 - 33, 34, 5);
    ctx.fillStyle = '#3a4a64'; ctx.fillRect(x0 - 17, y0 - 33, 34, 1);
    ctx.fillStyle = '#0a0414'; ctx.fillRect(x0 - 12, y0 - 32, 24, 3); ctx.fillStyle = k >= 1 ? '#6dff9a' : '#00f0ff'; ctx.fillRect(x0 - 12, y0 - 32, round(24 * k), 3);
    ctx.fillStyle = inn ? (floor(t * 6) % 2 ? '#6dff9a' : '#00f0ff') : '#ff2650'; ctx.fillRect(x0 - 16, y0 - 26, 2, 2); ctx.fillRect(x0 + 14, y0 - 26, 2, 2);
    ctx.restore();
  } else if (c.k === 'duel') {
    ctx.globalAlpha = .72; ctx.fillStyle = '#0a0414'; ctx.fillRect(round(c.cx - 66), round(c.cy - 82), 132, 100);
    ctx.globalAlpha = 1; ctx.strokeStyle = floor(bt) % 2 ? '#ff2bd6' : '#b45aff'; ctx.lineWidth = 1; ctx.strokeRect(round(c.cx - 66) + .5, round(c.cy - 82) + .5, 131, 99);
    ctx.fillStyle = '#ff2bd6'; ctx.fillRect(round(c.cx - 66), round(c.cy + 17), 132, 1);
    for (i = 0; i < 3; i++) {
      var rx = round(c.cx + (i - 1) * 40), ry = round(c.cy), tgt = false;
      for (var q = 0; q < c.notes.length; q++) { var n = c.notes[q]; if (!n.j && n.ln === i && n.b - bt < 2.2 && n.b - bt > -0.2) { tgt = true; break; } }
      ctx.globalAlpha = .3; ctx.fillStyle = i === 0 ? '#ff2bd6' : i === 1 ? '#ffe600' : '#00f0ff'; ctx.fillRect(rx - 4, ry - 76, 8, 76); ctx.globalAlpha = .6; ctx.fillRect(rx - 4, ry - 76, 1, 76); ctx.fillRect(rx + 3, ry - 76, 1, 76); // Notenbahn
      ctx.save(); ctx.translate(rx, ry); ctx.scale(1, .7);
      ctx.globalAlpha = tgt ? .45 + .35 * pul : .2; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.lineWidth = tgt ? 3 : 1.5; ctx.strokeStyle = tgt ? '#ffffff' : 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(0, 0, 19 + pul * 3, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (c.k === 'dance') {
    var ts = c.ts, th = ts * .75, nx = null, cur = null;
    for (i = 0; i < c.steps.length; i++) if (!c.steps[i].j) { cur = c.steps[i]; nx = c.steps[i + 1] || null; break; }
    ctx.globalAlpha = .85; ctx.fillStyle = '#05030a'; ctx.fillRect(round(c.cx - ts * 1.5 - 4), round(c.cy - th * 1.5 - 4), ts * 3 + 8, round(th * 3 + 8));
    ctx.globalAlpha = 1; ctx.strokeStyle = floor(bt) % 2 ? '#00f0ff' : '#ff2bd6'; ctx.lineWidth = 2; ctx.strokeRect(round(c.cx - ts * 1.5 - 4), round(c.cy - th * 1.5 - 4), ts * 3 + 8, round(th * 3 + 8));
    for (i = 0; i < 9; i++) {
      var tx = round(c.cx + (i % 3 - 1) * ts), ty = round(c.cy + (floor(i / 3) - 1) * th), isT = cur && cur.tile === i, isN = nx && nx.tile === i, fl = c.flash[i] > 0;
      ctx.fillStyle = '#16102a'; ctx.globalAlpha = 1; ctx.fillRect(tx - ts / 2 + 1, ty - th / 2 + 1, ts - 2, th - 2);
      if (isT) { var lead = clamp(1 - (cur.b - bt) / 2, 0, 1); ctx.globalAlpha = .35 + .55 * lead; ctx.fillStyle = DCOL[(cur.b >> 1) % 5]; ctx.fillRect(tx - ts / 2 + 1, ty - th / 2 + 1, ts - 2, th - 2);
        ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; var sh2 = (1 - lead) * 8; ctx.strokeRect(tx - ts / 2 + 1.5 - sh2, ty - th / 2 + 1.5 - sh2 * .75, ts - 3 + sh2 * 2, th - 3 + sh2 * 1.5); }
      else if (fl) { ctx.globalAlpha = .7; ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - ts / 2 + 1, ty - th / 2 + 1, ts - 2, th - 2); }
      else { ctx.globalAlpha = .1 + .12 * pul; ctx.fillStyle = DCOL[i % 5]; ctx.fillRect(tx - ts / 2 + 1, ty - th / 2 + 1, ts - 2, th - 2); }
      if (isN) { ctx.globalAlpha = .6; ctx.strokeStyle = '#7ff6ff'; ctx.setLineDash([2, 2]); ctx.strokeRect(tx - ts / 2 + 2.5, ty - th / 2 + 2.5, ts - 5, th - 5); ctx.setLineDash([]); }
    }
    ctx.globalAlpha = 1;
  } else if (c.k === 'slot') {
    ctx.save(); ctx.translate(round(c.x), round(c.y)); ctx.scale(1.4, 1.4);
    var sx = 0, sy = 0;
    ctx.globalAlpha = .5 + .3 * sin(t * 5); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.lineDashOffset = -t * 10; ctx.beginPath(); ctx.ellipse(0, 6, 18, 7, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.drawImage(shadowSpr, sx - 14, sy + 6, 28, 6);
    ctx.fillStyle = '#2a1a04'; ctx.fillRect(sx - 13, sy - 30, 26, 38); ctx.fillStyle = '#c89a2a'; ctx.fillRect(sx - 12, sy - 29, 24, 36);
    ctx.fillStyle = '#ffe680'; ctx.fillRect(sx - 12, sy - 29, 24, 2); ctx.fillStyle = '#8a5a10'; ctx.fillRect(sx - 12, sy + 5, 24, 2);
    ctx.fillStyle = '#ff2650'; ctx.fillRect(sx - 10, sy - 27, 20, 5); ctx.fillStyle = floor(t * 6) % 2 ? '#ffffff' : '#ffe600'; for (i = 0; i < 5; i++) ctx.fillRect(sx - 9 + i * 4, sy - 26, 2, 1);
    ctx.fillStyle = '#0a0414'; ctx.fillRect(sx - 10, sy - 19, 20, 10);
    for (i = 0; i < 3; i++) slotSym(sx - 7 + i * 7, sy - 14, c.reels[i], c.st === 1 && c.sT < .9 + i * .45);
    ctx.fillStyle = '#3a2a08'; ctx.fillRect(sx - 9, sy - 5, 18, 8); ctx.fillStyle = '#ffd84a'; ctx.fillRect(sx - 3, sy - 2, 6, 2);
    ctx.fillStyle = '#5a5a6a'; ctx.fillRect(sx + 13, sy - 22, 2, 14); ctx.fillStyle = '#ff2650'; ctx.fillRect(sx + 12, sy - 25 + (c.st === 1 && c.sT < .3 ? 8 : 0), 4, 4);
    ctx.restore();
    if (c.st === 0 && c.spins < 3) worldLabel(TX('EINSATZ ') + max(20, round(runCr() * .25)) + ' CR', c.x, c.y - 52, '#ffd84a');
  }
}
function slotSym(x, y, s, blur) {
  if (blur) { ctx.fillStyle = '#e8e8f0'; ctx.fillRect(x - 2, y - 4, 5, 8); ctx.fillStyle = '#9a9ab0'; ctx.fillRect(x - 2, y - 2 + (floor(realT * 30) % 3), 5, 1); return; }
  if (s === 0) { ctx.fillStyle = '#ff2650'; ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x + 1, y - 2, 2, 1); ctx.fillRect(x, y - 1, 2, 1); ctx.fillRect(x - 1, y, 2, 3); } // 7
  else if (s === 1) { ctx.fillStyle = '#00f0ff'; ctx.fillRect(x, y - 3, 1, 1); ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x - 2, y - 1, 5, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y + 1, 1, 1); } // Diamant
  else { ctx.fillStyle = '#3aff6a'; ctx.fillRect(x, y - 3, 1, 3); ctx.fillStyle = '#ff2b4a'; ctx.fillRect(x - 2, y, 2, 2); ctx.fillRect(x + 1, y, 2, 2); } // Kirschen
}
function mgLight(t, cy) {
  var c = G.mg && G.mg.cur; if (!c) return;
  if (R3 && mg3Light(c, t)) return;
  var i, bt = G.t * BEAT_HZ, pul = max(0, 1 - beatPh() * 2.4);
  if (c.k === 'bags') { for (i = 0; i < c.bags.length; i++) if (!c.bags[i].got) glowAt('or', c.bags[i].x, c.bags[i].y, 16, .45 + .15 * sin(t * 6 + i)); }
  else if (c.k === 'scan') { glowAt('cy', c.x, c.y - 10, 34, c.inG ? .5 : .25); var sy0 = c.y - 28 + ((t * 40) % 36); ctx.globalAlpha = .35; ctx.fillStyle = '#7ff6ff'; ctx.fillRect(c.x - 13, sy0, 26, 1); }
  else if (c.k === 'duel') {
    for (i = 0; i < c.notes.length; i++) { // fallende Noten
      var n = c.notes[i]; if (n.j) continue; var dtB = n.b - bt; if (dtB > 4 || dtB < -.2) continue;
      var nx = c.cx + (n.ln - 1) * 40, ny = c.cy - clamp(dtB / 4, 0, 1) * 74, col = n.ln === 0 ? 'mg' : n.ln === 1 ? 'ye' : 'cy';
      glowAt(col, nx, ny, 14, .95); ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.fillRect(round(nx) - 3, round(ny) - 1, 5, 4); ctx.fillRect(round(nx) + 1, round(ny) - 9, 2, 9); ctx.fillRect(round(nx) + 1, round(ny) - 9, 5, 2); ctx.fillRect(round(nx) + 5, round(ny) - 8, 1, 3);
    }
    glowAt('ye', c.cx, c.cy, 70, .12 + .12 * pul);
  } else if (c.k === 'dance') {
    glowAt('cy', c.cx, c.cy, 60, .1 + .15 * pul);
    for (i = 0; i < c.steps.length; i++) if (!c.steps[i].j) {
      var s1 = c.steps[i], lk = clamp(1 - (s1.b - bt) / 2, 0, 1), tx1 = c.cx + (s1.tile % 3 - 1) * c.ts, ty1 = c.cy + (floor(s1.tile / 3) - 1) * c.ts * .75;
      glowAt(['mg', 'cy', 'ye', 'bl', 'te'][(s1.b >> 1) % 5], tx1, ty1, 30, .4 + .5 * lk);
      ctx.globalAlpha = .25 + .45 * lk; ctx.fillStyle = DCOL[(s1.b >> 1) % 5]; ctx.fillRect(round(tx1 - c.ts / 2 + 2), round(ty1 - c.ts * .375 + 2), c.ts - 4, round(c.ts * .75 - 4));
      ctx.globalAlpha = .9; ctx.fillStyle = '#ffffff'; ctx.fillRect(round(tx1) - 4, round(ty1) - 2, 3, 5); ctx.fillRect(round(tx1) + 1, round(ty1) - 4, 3, 5); // Fußabdrücke
      break;
    }
  }
  else if (c.k === 'slot') { glowAt('ye', c.x, c.y - 12, 30, .35 + .15 * sin(t * 5)); ctx.globalAlpha = .12; ctx.fillStyle = '#ffe680'; ctx.fillRect(c.x - 10, cy - 10, 20, c.y - cy - 20); }
  else if (c.k === 'gob' && c.e && !c.e.dead) glowAt('ye', c.e.x, c.e.y, 22, .55 + .2 * sin(t * 10));
  ctx.globalAlpha = 1;
}
function mgBotTarget() { // nur Tests: wohin müsste man laufen?
  var c = G && G.mg && G.mg.cur, i, bt = G ? G.t * BEAT_HZ : 0; if (!c) return null;
  if (c.k === 'bags') { var bb = null, bd = 1e12; for (i = 0; i < c.bags.length; i++) { var b = c.bags[i]; if (b.got) continue; var d2 = (b.x - P.x) * (b.x - P.x) + (b.y - P.y) * (b.y - P.y); if (d2 < bd) { bd = d2; bb = b; } } return bb ? [bb.x, bb.y] : null; }
  if (c.k === 'scan') return [c.x, c.y];
  if (c.k === 'duel') { for (i = 0; i < c.notes.length; i++) if (!c.notes[i].j) return [c.cx + (c.notes[i].ln - 1) * 40, c.cy]; return null; }
  if (c.k === 'dance') { for (i = 0; i < c.steps.length; i++) if (!c.steps[i].j) { var s0 = c.steps[i]; return [c.cx + (s0.tile % 3 - 1) * c.ts, c.cy + (floor(s0.tile / 3) - 1) * c.ts * .75]; } return null; }
  if (c.k === 'slot') return c.spins >= 3 || c.st ? null : c.inS ? [c.x + 40, c.y] : [c.x, c.y];
  if (c.k === 'gob') return c.e && !c.e.dead ? [c.e.x, c.e.y] : null;
  return null;
}
var mgPanH = 0;
function mgHUD() {
  var c = G.mg && G.mg.cur, w = min(160, VW - 12), x = round(VW / 2 - w / 2), y = PORT ? hudGy + 16 : max(44, hudBB + 2), h = 0, i, bk = [];
  for (var k in G.buf) if (G.buf[k] > G.t) bk.push(k);
  if (c && !fin && !G.dead) {
    var I = MG_INFO[c.k], left = max(0, c.dur - c.t), st = '';
    h = 24;
    hPanel(x, y, w, h, I.c, 1);
    txtFit(I.n, x + 4, y + 8, 6, I.c, 'left', w - 34); txt(ceil(left) + 's', x + w - 4, y + 8, 6, left < 6 && floor(realT * 6) % 2 ? '#ff5070' : '#ffffff', 'right', false);
    ctx.fillStyle = '#1a1430'; ctx.fillRect(x + 4, y + 11, w - 8, 3); ctx.fillStyle = I.c; ctx.fillRect(x + 4, y + 11, round((w - 8) * clamp(left / c.dur, 0, 1)), 3);
    if (c.k === 'bags') st = TX('Koffer ') + c.got + '/5';
    else if (c.k === 'scan') st = 'Scan ' + round(clamp(c.prog / c.need, 0, 1) * 100) + ' %' + (c.inG ? TX(' · DRIN BLEIBEN!') : TX(' · ab in den Scanner'));
    else if (c.k === 'duel') { var nj = 0; for (i = 0; i < c.notes.length; i++) if (c.notes[i].j) nj++; st = TX('Treffer ') + c.hit + '/' + nj + TX(' · Kombo ') + c.cmb + ' · ' + round(c.score / c.max * 100) + ' %'; }
    else if (c.k === 'dance') st = TX('Schritte ') + c.hits + TX('/14 · Kombo ') + c.cmb;
    else if (c.k === 'slot') st = c.st === 1 ? TX('Die Walzen drehen sich …') : c.spins >= 3 ? TX('Limit erreicht · Bilanz ') + (c.net >= 0 ? '+' : '') + c.net : TX('Rein laufen = Einsatz · Bilanz ') + (c.net >= 0 ? '+' : '') + c.net;
    else if (c.k === 'gob') st = TX('Münzen ') + c.coins + (c.e && !c.e.dead ? TX(' · Kobold ') + round(c.e.hp / c.e.mhp * 100) + ' %' : '');
    txtFit(st, x + 4, y + 21, 5, '#e8f6ff', 'left', w - 8);
    // Zielpfeile
    if (c.k === 'bags') { var bb = null, bd = 1e12; for (i = 0; i < c.bags.length; i++) { var b = c.bags[i]; if (b.got) continue; var d2 = (b.x - P.x) * (b.x - P.x) + (b.y - P.y) * (b.y - P.y); if (d2 < bd) { bd = d2; bb = b; } } if (bb) hudArrow(bb.x, bb.y, '#ffb020', TX('KOFFER')); }
    else if (c.k === 'scan' && !c.inG) hudArrow(c.x, c.y, '#7ff6ff', 'SCANNER');
    else if (c.k === 'slot' && c.spins < 3) hudArrow(c.x, c.y - 10, '#ffd84a', TX('AUTOMAT'));
    else if (c.k === 'gob' && c.e && !c.e.dead) hudArrow(c.e.x, c.e.y, '#ffd84a', TX('KOBOLD'));
    else if ((c.k === 'duel' || c.k === 'dance') && (abs(P.x - c.cx) > 70 || abs(P.y - c.cy) > 50)) hudArrow(c.cx, c.cy, I.c, c.k === 'duel' ? TX('BÜHNE') : TX('TANZFLÄCHE'));
  }
  if (bk.length && !fin) {
    var by = y + h + (h ? 3 : 0);
    for (i = 0; i < bk.length; i++) { var B = BUFS[bk[i]], s = B.n + ' ' + ceil(G.buf[bk[i]] - G.t) + 's'; txtFit(s, VW / 2, by + 6 + i * 8, 5, B.c, 'center', w); }
    h += (h ? 3 : 0) + bk.length * 8 + 2;
  }
  mgPanH = h;
}

/* ======================= Menüs: Charakter- und Map-Auswahl ======================= */
var CIMG = {};
function charImg(kind, id, skin) {
  var C = CHARS[id || (G ? G.char : save.char)] || CHARS.apu, key = kind === 'back' ? C.back : C.por, c;
  if (C.id === 'apu') { // Runde 9: Skin-Porträt / -Rücken
    var sk = skin || curSkin(), fn = W.SPR && W.SPR[kind === 'back' ? 'backSkin' : 'portraitSkin'];
    if (sk !== 'default' && typeof fn === 'function') { try { c = fn(sk); if (c && c.width > 0) return c; } catch (e) {} }
  }
  c = sprCanvas(key);
  if (c) return c;
  if (C.id === 'apu') return kind === 'back' ? (sprCanvas('portrait') || sget('apu', 0, false, false)) : sget('apu', 0, false, false);
  var ck = C.id + kind; if (CIMG[ck]) return CIMG[ck];
  var cv2 = mk(48, 64), x = cv2.getContext('2d'), sp = sget(C.spr, 0, kind === 'back', false); x.imageSmoothingEnabled = false; // Platzhalter, bis die Grafik da ist
  x.drawImage(sp, round(24 - sp.width * 1.5), 64 - sp.height * 3, sp.width * 3, sp.height * 3);
  if (kind === 'back') { // Neon-Rückentattoo-Platzhalter: Leuchtturm mit Blitzen und Ringen
    x.strokeStyle = '#00f0ff'; x.lineWidth = 1; x.beginPath(); x.moveTo(22, 46); x.lineTo(24, 30); x.lineTo(26, 46); x.closePath(); x.stroke();
    x.fillStyle = '#ffe600'; x.fillRect(23, 28, 3, 3); x.strokeStyle = '#b45aff'; x.beginPath(); x.ellipse(24.5, 40, 9, 3, 0, 0, TAU); x.stroke();
    x.strokeStyle = '#ffe600'; x.beginPath(); x.moveTo(30, 26); x.lineTo(33, 30); x.lineTo(31, 31); x.lineTo(35, 36); x.stroke();
  }
  return (CIMG[ck] = cv2);
}
function canvasFrom(img, w, h) { var c = mk(w, h), x = c.getContext('2d'); x.imageSmoothingEnabled = false; var k = min(w / img.width, h / img.height); x.drawImage(img, round((w - img.width * k) / 2), round((h - img.height * k) / 2), round(img.width * k), round(img.height * k)); return c; }
function charCv(kind, id, skin) { // Porträt fürs Menü: Apu in 3D, andere (bis zu ihrem Umbau) aus der geglätteten Zeichnung
  var c = r3Por(skMdl(id, skin), 288, 384, kind), o = mk(288, 384), g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (c) { g.drawImage(c, 0, 0); return o; }
  var im = charImg(kind, id, skin), m = mk(im.width, im.height), k; m.getContext('2d').drawImage(im, 0, 0); try { m = scale3x(m); } catch (e) {} k = min(288 / m.width, 384 / m.height); g.drawImage(m, (288 - m.width * k) / 2, (384 - m.height * k) / 2, m.width * k, m.height * k); return o;
}
function renderCharsR8() {
  var box = D.getElementById('charlist'); if (!box) return;
  box.innerHTML = '';
  if (!CHARS[save.char] || !charUnlocked(save.char)) save.char = 'apu';
  ['apu', 'urek', 'kyra'].forEach(function (id) {
    var C = CHARS[id], lock = !charUnlocked(id);
    var c = D.createElement('button'); c.type = 'button'; c.className = 'char' + (save.char === id ? ' sel' : '') + (lock ? ' locked' : '');
    var pics = D.createElement('div'); pics.className = 'cpics';
    var sk = selSkin(id);
    var p1 = charCv('por', id, sk), p2 = charCv('back', id, sk);
    if (lock) [p1, p2].forEach(function (cv3) { var x = cv3.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(10,8,24,.88)'; x.fillRect(0, 0, cv3.width, cv3.height); });
    p1.title = TX('Porträt'); p2.title = TX('Rückenansicht'); pics.appendChild(p1); pics.appendChild(p2); c.appendChild(pics);
    if (!lock) { // Skin-Auswahl (nur gekaufte Skins)
      var sl = skinList(id), si = max(0, sl.indexOf(sk)), row = D.createElement('div'); row.className = 'skinrow';
      if (sl.length > 1) {
        row.innerHTML = TX('<span class="skarr" role="button" tabindex="0" aria-label="Vorheriger Skin" data-d="-1">◀</span><span class="sknm">') + esc(skinName(sk)) + ' <em>' + (si + 1) + '/' + sl.length + TX('</em></span><span class="skarr" role="button" tabindex="0" aria-label="Nächster Skin" data-d="1">▶</span>');
        var arrs = row.querySelectorAll('.skarr');
        for (var ai = 0; ai < arrs.length; ai++) (function (el) {
          var go = function (ev) { ev.stopPropagation(); ev.preventDefault(); var d0 = +el.getAttribute('data-d'); setSkin(id, sl[(si + d0 + sl.length) % sl.length]); save.char = id; persist(); sfx('click'); renderCharsR8(); };
          el.addEventListener('click', go); el.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
          el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') go(ev); });
        })(arrs[ai]);
      } else row.innerHTML = TX('<span class="sknm dim">Skin: Standard · weitere im Shop</span>');
      c.appendChild(row);
    }
    var hp = C.hp + 10 * shopLv('arm'), spd = round(C.spd * (1 + .04 * shopLv('agi'))), cr = round((C.crit + .02 * shopLv('pre')) * 100);
    c.insertAdjacentHTML('beforeend', '<div class="nm ' + (lock ? '' : 'glow-y') + '">' + (lock ? '???' : C.name) + '</div>' +
      (lock ? TX('<div class="st">GESPERRT<br><span class="lockhint">Schalte frei: ') + (C.hint || TX('Flughafen · Classic schaffen')) + '</span></div>' :
      '<div class="st">HP ' + hp + TX(' · Tempo ') + spd + TX(' · Krit ') + cr + TX('%<br>Schaden ×') + C.dmg.toFixed(C.dmg * 10 % 1 ? 2 : 1).replace('.', I18.lang() === 'en' ? '.' : ',') + (C.armor ? TX(' · Rüstung +') + C.armor : '') + TX('<br>Waffe: ') + C.wname + '<br>Perk: ' + esc(PASSIVES[kitOf(id).perk].name) + ' → ' + esc(evoName(kitOf(id).legendary)) + TX('<br>Ulti: ') + C.ult + '</div><div class="cdesc">' + esc(C.desc) + '</div>'));
    c.addEventListener('click', function () { if (lock) { sfx('hurt'); return; } save.char = id; persist(); renderCharsR8(); });
    c.addEventListener('dblclick', function () { if (!lock) act('maps'); });
    box.appendChild(c);
  });
  for (var i = 0; i < 1; i++) {
    var l = D.createElement('div'); l.className = 'char locked';
    l.innerHTML = TX('<div class="lockq">???</div><div class="nm" style="color:#678">???</div><div class="st">Bald verfügbar</div>');
    box.appendChild(l);
  }
}
function mapPreview(id) {
  if (r3Can()) { var c3 = r3MapThumb(id); if (c3) return c3; }
  var S0 = W.SPR;
  if (S0 && typeof S0.mapPreview === 'function') { try { var c = S0.mapPreview(id); if (c && c.width > 0) return c; } catch (e) {} }
  var c2 = mk(96, 54), x = c2.getContext('2d'), tl = getTile(id); x.imageSmoothingEnabled = false;
  x.drawImage(tl, 0, 0, 96 * 2, 54 * 2, 0, 0, 96, 54);
  var M = MAPS[id]; x.fillStyle = M.hx; x.globalAlpha = .25; x.fillRect(0, 44, 96, 10); x.globalAlpha = 1;
  return c2;
}
function renderMaps() {
  var box = D.getElementById('maplist'); if (!box) return;
  if (!mapUnlocked(save.map)) save.map = 'airport';
  selMap = save.map;
  var mb = D.querySelectorAll('[data-act="mode-classic"],[data-act="mode-endless"],[data-act="mode-rush"]');
  for (var i = 0; i < mb.length; i++) { var on = mb[i].getAttribute('data-act') === 'mode-' + save.mode; mb[i].classList.toggle('on', on); mb[i].setAttribute('aria-pressed', on ? 'true' : 'false'); }
  var md = D.getElementById('modedesc');
  if (md) md.textContent = save.mode === 'rush' ? TX('Boss-Rush „BjörN-Konferenz“: erst 5 Power-Ups wählen, dann alle fünf BjörN der Map nacheinander. Keine Wellen, keine Map-Gimmicks. Wertung: reine Kampfzeit.') : save.mode === 'endless' ? TX('Endlos: kein Zeitlimit, Bosse rotieren mit steigender HP, die Schwierigkeit steigt immer weiter. Wertung: Kills + Zeit.') : TX('Classic: Zeitlimit, Bosse, Finisher und YOU SURVIVED. Classic geschafft schaltet die nächste Map frei.');
  box.innerHTML = '';
  MAP_ORDER.forEach(function (id) {
    var M = MAPS[id], lock = !mapUnlocked(id), b = D.createElement('button');
    b.type = 'button'; b.className = 'mapcard' + (save.map === id ? ' sel' : '') + (lock ? ' locked' : ''); b.style.setProperty('--mc', M.hx);
    var pv = mapPreview(id), pc = mk(pv.width, pv.height); pc.getContext('2d').drawImage(pv, 0, 0);
    if (lock) { var x = pc.getContext('2d'); x.fillStyle = 'rgba(6,4,16,.75)'; x.fillRect(0, 0, pc.width, pc.height); }
    b.appendChild(pc);
    b.insertAdjacentHTML('beforeend', '<span class="mn">' + esc(M.name) + (save.cleared && save.cleared[id] ? TX(' <span class="mok" title="Classic geschafft">★</span>') : '') + '</span>' +
      '<span class="mdur">' + (save.mode === 'rush' ? (rushBest(id) ? TX('Bestzeit ') + fmtR(rushBest(id).t) : TX('5 Bosse')) : save.mode === 'endless' ? TX('∞ Endlos') : TX('Dauer ') + fmtT(M.len)) + '</span>' +
      '<span class="mg2">' + esc(M.gim) + '</span>' + (lock ? TX('<span class="mlock">GESPERRT · ') + esc(M.hint) + '</span>' : ''));
    b.addEventListener('click', function () { if (lock) { sfx('hurt'); return; } save.map = id; selMap = id; persist(); setMapAud(id); renderMaps(); });
    b.addEventListener('dblclick', function () { if (!lock) act('start'); });
    box.appendChild(b);
  });
}
var NUMS_LBL = ['An', 'Nur Krits', 'Aus'];
function renderDpsBtns() {
  var bs = D.querySelectorAll('[data-act="dps"]');
  for (var i = 0; i < bs.length; i++) { bs[i].textContent = TX('DPS-Anzeige: ') + (save.dpsOn ? TX('AN') : TX('AUS')) + ' (T)'; bs[i].setAttribute('aria-pressed', save.dpsOn ? 'true' : 'false'); }
  bs = D.querySelectorAll('[data-act="nums"]'); // Runde 10: Schadenszahlen An / Nur Krits / Aus
  for (i = 0; i < bs.length; i++) bs[i].textContent = TX('Schadenszahlen: ') + NUMS_LBL[save.nums | 0];
}

/* ======================= Mobil: Touch-Steuerung · Hochformat · Safe-Area · Leistung =======================
   Desktop bleibt unverändert: alles hier greift nur bei Touch-Steuerung (TOUCH) bzw. kleinem Touch-Bildschirm (MOB). */
var MOB = false, TOUCH = false, PORT = false, lowQ = false, mobForce = null, MOB_SHORT = 240, CSSW = 1280, CSSH = 720, LOWFX = false;
var SAFE = { t: 0, r: 0, b: 0, l: 0 };
function mq(q) { try { return !!(W.matchMedia && W.matchMedia(q).matches); } catch (e) { return false; } }
var touchDev = mq('(pointer: coarse)') || (('ontouchstart' in W) && !mq('(any-pointer: fine)'));
var touchSeen = false; // erster echter Touch (Auto-Erkennung)
function ctrlTouch() {
  if (mobForce != null) return mobForce;
  if (save.ctrl === 'touch') return true;
  if (save.ctrl === 'mouse') return false;
  return touchDev || touchSeen;
}
function mobDetect(iw, ih) {
  TOUCH = ctrlTouch();
  MOB = mobForce != null ? mobForce : (touchDev || touchSeen) && min(iw, ih) <= 600;
  LOWFX = MOB;
  var b = D.body;
  if (b && b.classList) { b.classList.toggle('touch', TOUCH); b.classList.toggle('mob', MOB); b.classList.toggle('port', MOB && ih > iw); }
}
var safeForce = null;
function readSafe() {
  if (safeForce) { SAFE.t = safeForce[0]; SAFE.r = safeForce[1]; SAFE.b = safeForce[2]; SAFE.l = safeForce[3]; return; }
  var b = D.body; if (!b) return;
  var p = D.getElementById('safeprobe');
  if (!p) {
    p = D.createElement('div'); p.id = 'safeprobe'; p.setAttribute('aria-hidden', 'true');
    p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left)';
    b.appendChild(p);
  }
  try {
    var cs = W.getComputedStyle(p);
    SAFE.t = parseFloat(cs.paddingTop) || 0; SAFE.r = parseFloat(cs.paddingRight) || 0; SAFE.b = parseFloat(cs.paddingBottom) || 0; SAFE.l = parseFloat(cs.paddingLeft) || 0;
  } catch (e) {}
}
function applyCtrl() { resize(); renderCtrlBtns(); }
function renderCtrlBtns() {
  var bs = D.querySelectorAll('[data-act="ctrl"]'), i;
  var lbl = save.ctrl === 'mouse' ? TX('Maus') : save.ctrl === 'touch' ? 'Touch' : 'Auto (' + (ctrlTouch() ? 'Touch' : TX('Maus')) + ')';
  for (i = 0; i < bs.length; i++) bs[i].textContent = TX('Steuerung: ') + lbl;
  bs = D.querySelectorAll('[data-act="autoaim"]');
  for (i = 0; i < bs.length; i++) { bs[i].textContent = TX('Auto-Zielen: ') + (save.autoAim ? TX('AN') : TX('AUS')); bs[i].setAttribute('aria-pressed', save.autoAim ? 'true' : 'false'); }
}
function setMapAud(id) { try { W.AUD.setMap && W.AUD.setMap(id); } catch (e) {} }
function audUnlock() { try { W.AUD.init(); } catch (e) {} if (!audOn) audInit(); } // iOS: AudioContext nur in touchend/click entsperrbar

/* ---- Bedienelemente (CSS-Pixel) ---- */
var TC = { joy: null, aim: null, tgt: null, aimT: 0, ultF: 0, pauseF: 0, used: false, noUltF: 0 };
function tcLayout() {
  var w = CSSW, h = CSSH, sh = min(w, h), R = clamp(sh * .105, 34, 46);
  var px = w - SAFE.r - 50, py = SAFE.t + 9 * (MOB ? min(CW, CH) / 240 : max(1, CH / 360)) / DPR + 6;
  return { uR: R, ux: w - SAFE.r - R - 18, uy: h - SAFE.b - R - (h > w ? 36 : 20), px: px, py: py, ps: 42, jR: clamp(sh * .14, 46, 64), jx: SAFE.l + 86, jy: h - SAFE.b - 120 };
}
function tcReset() { TC.joy = null; TC.aim = null; }
function tcActive() { return TOUCH && mode === 'play' && G && !paused && !levelOpen && !evoOpen && !ended && !G.dead; }
function tcDown(e) {
  touchSeen = true; mouse.has = false; mouse.down = false;
  if (!tcActive()) return;
  var x = e.clientX, y = e.clientY, L = tcLayout();
  if (abs(x - (L.px + L.ps / 2)) < L.ps / 2 + 10 && abs(y - (L.py + L.ps / 2)) < L.ps / 2 + 10) { TC.pauseF = .2; tcReset(); pause(); return; }
  var ski = skTouchHit(x, y); if (ski >= 0) { skCast(ski); return; } // Runde 13/14: Fähigkeiten-Knöpfe (Slot-Index)
  var ux = x - L.ux, uy = y - L.uy;
  if (ux * ux + uy * uy < (L.uR + 14) * (L.uR + 14)) {
    if (G.ult >= 1 && !ult && !fin) { TC.ultF = .25; tryUlt(); } else { TC.noUltF = .35; sfx('click'); }
    return;
  }
  var p = { id: e.pointerId, x0: x, y0: y, x: x, y: y };
  if (!save.autoAim && x > CSSW * .5 && !TC.aim) TC.aim = p;
  else if (!TC.joy) { TC.joy = p; TC.used = true; }
  else if (!TC.aim) TC.aim = p;
  else return;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
}
function tcMove(e) {
  var p = TC.joy && TC.joy.id === e.pointerId ? TC.joy : TC.aim && TC.aim.id === e.pointerId ? TC.aim : null;
  if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (p === TC.joy) { // schwebender Stick: Basis folgt dem Daumen, wenn er über den Rand hinauszieht
    var R = tcLayout().jR, dx = p.x - p.x0, dy = p.y - p.y0, d = sqrt(dx * dx + dy * dy);
    if (d > R) { p.x0 = p.x - dx / d * R; p.y0 = p.y - dy / d * R; }
  }
}
function tcUp(e) {
  if (TC.joy && TC.joy.id === e.pointerId) TC.joy = null;
  if (TC.aim && TC.aim.id === e.pointerId) TC.aim = null;
}
function joyVec(out) { // → [x, y, Stärke 0..1]
  out[0] = 0; out[1] = 0; out[2] = 0;
  var j = TC.joy; if (!j) return out;
  var dx = j.x - j.x0, dy = j.y - j.y0, d = sqrt(dx * dx + dy * dy), dead = 7, R = tcLayout().jR;
  if (d <= dead) return out;
  out[0] = dx / d; out[1] = dy / d; out[2] = min(1, (d - dead) / (R * .55));
  return out;
}
var JV = [0, 0, 0];
function cntNear() {}
function autoTarget() { // nächster Gegner in Nahdistanz, sonst die dichteste Gruppe in Reichweite, Bosse bevorzugt
  var near = nearest(P.x, P.y, 62, null); if (near) return near;
  var best = null, bs = -1;
  for (var i = 0; i < 9; i++) {
    var c = randomEnemyNear(185); if (!c) break;
    var dx = c.x - P.x, dy = c.y - P.y, n = query(c.x, c.y, 38, cntNear);
    var sc = n / (1 + sqrt(dx * dx + dy * dy) / 80) + (c.boss ? 3 : 0) + (c.elite ? 1 : 0);
    if (sc > bs) { bs = sc; best = c; }
  }
  return best || nearest(P.x, P.y, 240, null);
}
function touchAim(dt, jv) {
  var want = null;
  if (save.autoAim) {
    TC.aimT -= dt;
    if (TC.aimT <= 0 || !TC.tgt || TC.tgt.dead) { TC.aimT = .12; TC.tgt = autoTarget(); }
    if (TC.tgt && !TC.tgt.dead) want = atan2(TC.tgt.y - P.y, TC.tgt.x - P.x);
  } else {
    TC.tgt = null;
    if (TC.aim) { var dx = TC.aim.x - TC.aim.x0, dy = TC.aim.y - TC.aim.y0; if (dx * dx + dy * dy > 64) want = atan2(dy, dx); }
  }
  if (want == null && jv[2] > 0) want = atan2(jv[1], jv[0]);
  if (want != null) P.aim = wrapA(P.aim + wrapA(want - P.aim) * min(1, dt * 24));
}

/* ---- Zeichnen: Stick, ULTI-Knopf mit Ladering, Pause, Ziel-Markierung ---- */
function drawTouchUI(dt) {
  TC.ultF = max(0, TC.ultF - dt); TC.pauseF = max(0, TC.pauseF - dt); TC.noUltF = max(0, TC.noUltF - dt);
  if (!TOUCH || mode !== 'play' || !G || ended || paused || levelOpen || evoOpen) return;
  var L = tcLayout(), t = realT, k = DPR, i;
  ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  var live = !G.dead && !fin;
  // Ziel-Markierung (Auto-Zielen)
  if (live && save.autoAim && TC.tgt && !TC.tgt.dead && !ult) {
    var tx = (TC.tgt.x - camX) * S / k, ty = (TC.tgt.y - camY) * S / k, tr = (TC.tgt.r + 4) * S / k + 2 * sin(t * 8);
    if (tx > 0 && tx < CSSW && ty > 0 && ty < CSSH) {
      ctx.strokeStyle = 'rgba(255,60,90,.85)'; ctx.lineWidth = 2;
      for (i = 0; i < 4; i++) { var sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(tx + sx * tr, ty + sy * (tr - 5)); ctx.lineTo(tx + sx * tr, ty + sy * tr); ctx.lineTo(tx + sx * (tr - 5), ty + sy * tr); ctx.stroke(); }
    }
  }
  // Stick
  if (live) {
    var R = L.jR;
    if (TC.joy) {
      var j = TC.joy, dx = j.x - j.x0, dy = j.y - j.y0, d = sqrt(dx * dx + dy * dy), kx = d > R ? j.x0 + dx / d * R : j.x, ky = d > R ? j.y0 + dy / d * R : j.y;
      ctx.fillStyle = 'rgba(6,2,16,.35)'; ctx.beginPath(); ctx.arc(j.x0, j.y0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,240,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(j.x0, j.y0, R, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .5; ctx.drawImage(glowSpr('cy'), kx - R * .8, ky - R * .8, R * 1.6, R * 1.6); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,240,255,.3)'; ctx.beginPath(); ctx.arc(kx, ky, R * .42, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#7ff6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(kx, ky, R * .42, 0, TAU); ctx.stroke();
    } else if (!TC.used || G.t < 6) { // Hinweis: hier hinlegen
      var a0 = .35 + .2 * sin(t * 3);
      ctx.globalAlpha = a0; ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(L.jx, L.jy, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,240,255,.25)'; ctx.beginPath(); ctx.arc(L.jx, L.jy, R * .42, 0, TAU); ctx.fill();
      ctx.globalAlpha = min(1, a0 + .4); ctx.font = fp(8); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#bff8ff'; ctx.fillText(TX('BEWEGEN'), L.jx, L.jy + R + 14); ctx.globalAlpha = 1;
    }
    if (TC.aim) { // manuelles Zielen
      var a2 = TC.aim, adx = a2.x - a2.x0, ady = a2.y - a2.y0, ad = sqrt(adx * adx + ady * ady);
      ctx.strokeStyle = 'rgba(255,43,214,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a2.x0, a2.y0, 30, 0, TAU); ctx.stroke();
      if (ad > 8) { ctx.beginPath(); ctx.moveTo(a2.x0, a2.y0); ctx.lineTo(a2.x0 + adx / ad * 30, a2.y0 + ady / ad * 30); ctx.stroke(); }
    }
  }
  // ULTI-Knopf
  var u = clamp(G.ult, 0, 1), rdy = u >= 1 && !ult && !fin && !G.dead, ux = L.ux, uy = L.uy, uR = L.uR * (TC.ultF > 0 ? .92 : 1), utr = ultTier();
  var uc = rdy ? (floor(t * 8) % 2 ? '#ffe600' : '#ff2bd6') : utr === 2 ? '#ffd84a' : utr ? '#b45aff' : '#ff2bd6';
  if (rdy) {
    var pa = .55 + .45 * sin(t * 7);
    ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .55 * pa;
    ctx.drawImage(glowSpr('ye'), ux - uR * 2.2, uy - uR * 2.2, uR * 4.4, uR * 4.4);
    ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  ctx.fillStyle = rdy ? 'rgba(60,40,0,.78)' : 'rgba(10,4,24,.72)'; ctx.beginPath(); ctx.arc(ux, uy, uR, 0, TAU); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#2a0a33'; ctx.beginPath(); ctx.arc(ux, uy, uR - 3, 0, TAU); ctx.stroke();
  if (u > 0) { ctx.strokeStyle = uc; ctx.beginPath(); ctx.arc(ux, uy, uR - 3, -PI / 2, -PI / 2 + TAU * u); ctx.stroke(); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = rdy ? '#fff6c8' : 'rgba(255,43,214,.5)'; ctx.beginPath(); ctx.arc(ux, uy, uR, 0, TAU); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = fp((rdy ? 11 : 9));
  ctx.fillStyle = '#000'; ctx.fillText(TX('ULTI'), ux + 1, uy - (rdy ? 0 : 6) + 1);
  ctx.fillStyle = rdy ? '#ffe600' : TC.noUltF > 0 ? '#ff5070' : '#e6c8f0'; ctx.fillText(TX('ULTI'), ux, uy - (rdy ? 0 : 6));
  if (!rdy) { ctx.font = fp(8); ctx.fillStyle = '#c9a0d8'; ctx.fillText(floor(u * 100) + '%', ux, uy + 9); }
  else { ctx.globalAlpha = pa; ctx.font = fp(7); ctx.fillStyle = '#ffe600'; ctx.fillText(TX('BEREIT!'), ux, uy - uR - 10); ctx.globalAlpha = 1; }
  if (utr && !rdy) { ctx.font = fp(5); ctx.fillStyle = utr === 2 ? '#ffe9a0' : '#d6a8ff'; ctx.fillText(ultTiers()[utr].hud, ux + 4, uy - uR - 8); } // Runde 14: kleiner, damit der Q-Knopf frei bleibt
  skTouchDraw(L); // Runde 13
  // Pause
  var px = L.px, py = L.py, ps = L.ps;
  ctx.fillStyle = TC.pauseF > 0 ? 'rgba(0,240,255,.5)' : 'rgba(6,2,16,.66)'; ctx.fillRect(px, py, ps, ps);
  ctx.strokeStyle = 'rgba(0,240,255,.75)'; ctx.lineWidth = 2; ctx.strokeRect(px + 1, py + 1, ps - 2, ps - 2);
  ctx.fillStyle = '#7ff6ff'; ctx.fillRect(px + ps * .32, py + ps * .27, ps * .12, ps * .46); ctx.fillRect(px + ps * .56, py + ps * .27, ps * .12, ps * .46);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
/* ---- HUD-Rahmen innerhalb der Safe-Area (Notch, Home-Indikator) ---- */
var hudSv = null;
/* Runde 16: Das HUD hat einen eigenen Maßstab (HS), unabhängig vom Zoom der Welt. hudPush tauscht S/VW/VH/camX/camY aus,
   hsx/hsy rechnen Weltpunkte in HUD-Koordinaten um. */
var hudK = 1, hudCX = 0, hudCY = 0;
function hudPush() {
  if (hudSv) hudPop();
  hudSv = [VW, VH, camX, camY, S]; var HS = MOB ? min(CW, CH) / 240 : max(1, CH / 360);
  var l = SAFE.l * DPR / HS, t = SAFE.t * DPR / HS, r = SAFE.r * DPR / HS, b = SAFE.b * DPR / HS;
  hudK = S / HS; hudCX = camX + l / hudK; hudCY = camY + t / hudK; S = HS;
  ctx.setTransform(S, 0, 0, S, round(l * S), round(t * S)); ctx.imageSmoothingEnabled = true;
  VW = CW / S - l - r; VH = CH / S - t - b;
}
function hudPop() { if (!hudSv) return; VW = hudSv[0]; VH = hudSv[1]; camX = hudSv[2]; camY = hudSv[3]; S = hudSv[4]; hudSv = null; ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; }
function hsx(x) { return (x - hudCX) * hudK; }
function hsy(y) { return (y - hudCY) * hudK; }
function hudRX() { // rechter HUD-Rand (bei Touch links vom Pause-Knopf)
  if (!TOUCH) return VW - 4;
  var L = tcLayout(); return min(VW - 4, (L.px - SAFE.l) * DPR / S - 4);
}
function hudPauseBot() { if (!TOUCH) return 0; var L = tcLayout(); return (L.py + L.ps - SAFE.t) * DPR / S; }
function txtFit(s, x, y, size, col, align, maxW) {
  ctx.font = fp(size);
  var w = ctx.measureText(s).width;
  if (w > maxW && w > 0) size = max(4, floor(size * maxW / w * 10) / 10);
  txt(s, x, y, size, col, align);
}
/* ---- Leistung: adaptiv (Mobil) ---- */
var lowFpsT = 0, mobRendered = false;
var dbgNoAutoQ = false;
function perfWatch(dt) {
  if (dbgNoAutoQ) return;
  if (!MOB || lowQ || mode !== 'play' || !G || paused || levelOpen || evoOpen || ended || dbgSpeed > 1) { lowFpsT = max(0, lowFpsT - dt); return; }
  if (fps < 38 && QG <= .45) lowFpsT += dt; else lowFpsT = max(0, lowFpsT - dt * .5); // Runde 10: erst VFX-Regler, dann Auflösung
  if (lowFpsT > 5) { lowQ = true; lowFpsT = 0; resize(); }
}
var PDUMMY = { l: 0, m: 1, x: 0, y: 0, vx: 0, vy: 0, c: 'wh', s: 1, t: 0, d: 0, g: 0 }, pSkip = 0, nSkip = 0;
function bindTouch() {
  D.addEventListener('touchend', audUnlock, true);
  D.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') audUnlock(); }, true);
  D.addEventListener('gesturestart', function (e) { e.preventDefault(); }); // iOS: kein Pinch-Zoom
  D.addEventListener('contextmenu', function (e) { if (TOUCH && !(e.target && e.target.tagName === 'INPUT')) e.preventDefault(); });
  cv.addEventListener('touchmove', function (e) { if (TOUCH) e.preventDefault(); }, { passive: false });
  D.addEventListener('touchmove', function (e) { // Pull-to-refresh/Scrollen außerhalb der Menü-Listen verhindern
    var t = e.target; if (t && t.closest && t.closest('.screen.on')) return; if (e.cancelable) e.preventDefault();
  }, { passive: false });
  var rz = function () { resize(); setTimeout(resize, 250); };
  W.addEventListener('orientationchange', rz);
  if (W.visualViewport) W.visualViewport.addEventListener('resize', function () { if (abs((W.innerWidth | 0) - CSSW) > 1 || abs((W.innerHeight | 0) - CSSH) > 1) resize(); });
  if (W.matchMedia) { try { var m1 = W.matchMedia('(pointer: coarse)'); var f1 = function () { touchDev = mq('(pointer: coarse)') || (('ontouchstart' in W) && !mq('(any-pointer: fine)')); applyCtrl(); }; if (m1.addEventListener) m1.addEventListener('change', f1); else if (m1.addListener) m1.addListener(f1); } catch (e) {} }
  D.addEventListener('visibilitychange', function () {
    if (!TOUCH && !MOB) return;
    if (D.hidden) { tcReset(); try { if (audOn) W.AUD.music('off'); } catch (e) {} }
    else { try { if (audOn && curMusic) { W.AUD.init(); W.AUD.music(curMusic); } } catch (e) {} }
  });
  W.addEventListener('pagehide', function () { tcReset(); pause(); });
}
var tapAt = 0;
function tapGuard() { return TOUCH && (W.performance ? performance.now() : Date.now()) - tapAt < 380; } // versehentliche Wahl direkt nach dem Öffnen verhindern
function tapMark() { tapAt = W.performance ? performance.now() : Date.now(); }

/* ======================= Runde 15: ARCANA-Karten (Boss-Belohnung bei vollem Build) =======================
   Nach einem Bosskill mit ausgebautem Build (selten auch vorher) wird eine von 5 verdeckten Karten gezogen.
   Jede Karte: Segen + Fluch, stapelt über den Lauf. Flüche nie gegen die Fluidität (kein Tempo-/Angriffstempo-Malus, keine Sichtbehinderung). */
var ARCANA = [
  { id: 'blut', r: '0', g: '☾', n: 'Die Blutmond-Wette', bon: '+100 % Schaden', cur: '+20 % Gegner', fx: { dmg: 2, cnt: 1.2 } },
  { id: 'turm', r: 'XVI', g: '♜', n: 'Der Turm', bon: '+80 % Krit-Schaden', cur: 'Gegner-HP +30 %', fx: { cm: .8, ehp: 1.3 } },
  { id: 'rad', r: 'X', g: '☸', n: 'Das Rad des Schicksals', bon: 'Doppelte Credits', cur: 'Elite-Spawns ×2', fx: { cr: 2, elite: 2 } },
  { id: 'eremit', r: 'IX', g: '✶', n: 'Der Eremit', bon: '+60 % Fläche', cur: 'Kein Lebensraub', fx: { area: 1.6, ls0: 1 } },
  { id: 'gericht', r: 'XX', g: '⚖', n: 'Das Jüngste Gericht', bon: 'Ulti lädt 50 % schneller', cur: 'Bosse +25 % HP', fx: { ult: 1.5, bhp: 1.25 } },
  { id: 'teufel', r: 'XV', g: '✠', n: 'Der Teufel', bon: '+50 % Schaden', cur: 'Gegner-Schaden +35 %', fx: { dmg: 1.5, edmg: 1.35 } },
  { id: 'mond', r: 'XVIII', g: '☽', n: 'Der Neonmond', bon: '+12 % Krit-Chance · +30 % Krit-Schaden', cur: 'Max-HP −20 %', fx: { cc: .12, cm: .3, mhp: .8 } },
  { id: 'sonne', r: 'XIX', g: '☀', n: 'Die Sonne', bon: '+60 % XP · +25 % Credits', cur: '+30 % Gegner', fx: { xp: 1.6, cr: 1.25, cnt: 1.3 } },
  { id: 'tod', r: 'XIII', g: '☠', n: 'Der Tod', bon: '+35 % Schaden · +50 % Krit-Schaden', cur: 'Keine HP-Regeneration', fx: { dmg: 1.35, cm: .5, reg0: 1 } },
  { id: 'magier', r: 'I', g: '✦', n: 'Der Magier', bon: '+40 % Fläche · +50 % Sammelradius', cur: 'Gegner-HP +20 %', fx: { area: 1.4, mag: 1.5, ehp: 1.2 } },
  { id: 'liebe', r: 'VI', g: '♥', n: 'Die Liebenden', bon: 'Lebensraub ×2', cur: 'Gegner-Schaden +25 %', fx: { lsK: 2, edmg: 1.25 } },
  { id: 'wagen', r: 'VII', g: '⚔', n: 'Der Wagen', bon: '+25 % Schaden · Ulti +25 % schneller', cur: 'Elite-Spawns ×2', fx: { dmg: 1.25, ult: 1.25, elite: 2 } },
  { id: 'kaiserin', r: 'III', g: '♛', n: 'Die Neon-Kaiserin', bon: '+150 % Credits', cur: '+15 % Gegner · Gegner-HP +15 %', fx: { cr: 2.5, cnt: 1.15, ehp: 1.15 } },
  { id: 'gehaengt', r: 'XII', g: '☥', n: 'Der Gehängte', bon: '+120 % Schaden', cur: 'Kein Lebensraub · keine Regeneration', fx: { dmg: 2.2, ls0: 1, reg0: 1 } },
  { id: 'stern', r: 'XVII', g: '★', n: 'Der Stern', bon: '+30 % Schaden · +20 % Chance auf rote Waffe', cur: 'Bosse +40 % HP', fx: { dmg: 1.3, red: .2, bhp: 1.4 } }
];
var ARC_BY = {}; ARCANA.forEach(function (A) { ARC_BY[A.id] = A; });
var ARC_ADD = { cm: 1, cc: 1, red: 1, ls0: 1, reg0: 1 }; // additiv bzw. Schalter, sonst multiplikativ
var RED_CH = .15, ARC_EARLY = .1; // Boss-Box: 15 % rote Waffe (ab Transzendenz-Zeit), 10 % Arcana auch vor dem vollen Build
var arcMode = null, arcDraw = null, redOffer = null;
function arcFx() {
  if (!G) return null; if (G.arcC) return G.arcC;
  var o = { dmg: 1, cnt: 1, ehp: 1, edmg: 1, bhp: 1, elite: 1, ult: 1, cr: 1, area: 1, mag: 1, xp: 1, mhp: 1, lsK: 1, cm: 0, cc: 0, red: 0, ls0: 0, reg0: 0 };
  (G.arc || []).forEach(function (id) { var A = ARC_BY[id]; if (!A) return; for (var k in A.fx) { if (ARC_ADD[k]) o[k] += A.fx[k]; else o[k] *= A.fx[k]; } });
  return (G.arcC = o);
}
function arcK(k) { var o = G && G.arc && G.arc.length ? arcFx() : null; return o ? o[k] : ARC_ADD[k] ? 0 : 1; }
function arcST() {
  if (!G || !G.arc || !G.arc.length) return; var o = arcFx();
  ST.dmg *= o.dmg; ST.critMul += o.cm; ST.crit += o.cc; ST.area *= o.area; ST.magnet *= o.mag; ST.xp *= o.xp;
  ST.maxHp = max(20, round(ST.maxHp * o.mhp));
  if (o.ls0) { ST.ls = 0; ST.lsKat = 0; } else { ST.ls *= o.lsK; ST.lsKat *= o.lsK; ST.lsCap *= o.lsK; }
  if (o.reg0) ST.regen = 0;
}
function arcHTML() { // aktive Arcana (Pause / Rundenende)
  if (!G || !G.arc || !G.arc.length) return '';
  var cnt = {}, ord = []; G.arc.forEach(function (id) { if (!cnt[id]) ord.push(id); cnt[id] = (cnt[id] | 0) + 1; });
  return '<div class="arclist"><span class="arcl-h">ARCANA · ' + G.arc.length + '</span>' + ord.map(function (id) {
    var A = ARC_BY[id]; return '<span class="arcchip"><b>' + esc(A.r) + ' · ' + esc(A.n) + (cnt[id] > 1 ? ' ×' + cnt[id] : '') + '</b><em class="p">▲ ' + esc(A.bon) + '</em><em class="m">▼ ' + esc(A.cur) + '</em></span>';
  }).join('') + '</div>';
}
function allMaxed(nCands) { return !nCands && allFallback(buildChoices()); }
function redPool() { return ['rache', 'darm', 'hass'].filter(function (id) { return !G.wep[id] && (id !== 'rache' || G.char === 'apu'); }); } // Rache: Apus Katana-Linie
function bossBoxRoll(nCands) {
  var adds = [], rp = redPool();
  if (G.t >= transT() && rp.length && rnd() < RED_CH + arcK('red')) adds.push({ kind: 'red', id: pick(rp) });
  if (allMaxed(nCands) || rnd() < ARC_EARLY) adds.push({ kind: 'arcana' });
  for (var i = adds.length - 1; i >= 0; i--) G.evoQ.unshift(adds[i]);
  return adds;
}
function arcOverlay(m) { evoOpen = true; arcMode = m; evoChoices = []; evoT0 = realT; mouse.down = false; keys = {}; alertT = 0; tapMark(); }
function arcCardsFor() { // 5 verschiedene Karten, noch nicht gezogene bevorzugt
  var pool = ARCANA.slice(), out = [], own = {}; (G.arc || []).forEach(function (id) { own[id] = 1; });
  while (out.length < 5 && pool.length) {
    var tot = 0, i; for (i = 0; i < pool.length; i++) tot += own[pool[i].id] ? 1 : 3;
    var r = rnd() * tot; for (i = 0; i < pool.length; i++) { r -= own[pool[i].id] ? 1 : 3; if (r <= 0) break; }
    out.push(pool.splice(min(i, pool.length - 1), 1)[0]);
  }
  return out;
}
function openArcana(list) {
  var sc = D.getElementById('scr-arc'), deck = D.getElementById('arc-deck'); if (!sc || !deck || !G) return false;
  var cards = list ? list.map(function (id) { return ARC_BY[id]; }).filter(Boolean) : arcCardsFor();
  arcDraw = { cards: cards, pick: -1 }; arcOverlay('arc');
  deck.innerHTML = '';
  cards.forEach(function (A, i) {
    var b = D.createElement('button'); b.type = 'button'; b.className = 'arcc'; b.setAttribute('aria-label', TX('Verdeckte Karte ') + (i + 1));
    b.innerHTML = '<span class="arcc-in"><span class="arcc-b"></span><span class="arcc-f"><span class="ar">' + esc(A.r) + '</span><span class="ag">' + esc(A.g) + '</span><span class="an">' + esc(A.n) + '</span><span class="ab">▲ ' + esc(A.bon) + '</span><span class="ac">▼ ' + esc(A.cur) + '</span></span></span>';
    b.addEventListener('click', function () { arcFlip(i); });
    deck.appendChild(b);
  });
  var dt = D.getElementById('arc-detail'), ac = D.getElementById('arc-act'), sb = D.getElementById('arc-sub'), hn = D.getElementById('arc-hint');
  if (dt) { dt.hidden = true; dt.innerHTML = ''; } if (ac) ac.hidden = true;
  if (sb) sb.textContent = TX('Ziehe eine Karte · jeder Segen hat seinen Preis');
  if (hn) hn.textContent = TX('Wähle mit Klick oder Taste 1–5');
  var tk = D.getElementById('arc-take'), dr = D.getElementById('arc-drop');
  if (tk && !tk._arc) { tk._arc = 1; tk.addEventListener('click', function () { arcAccept(true); }); }
  if (dr && !dr._arc) { dr._arc = 1; dr.addEventListener('click', function () { arcAccept(false); }); }
  showScreen('scr-arc'); sfx('evolve', 2);
  flashC = max(flashC, .5); flashCK = 'vi';
  return true;
}
function arcFlip(i, force) {
  if (arcMode !== 'arc' || !arcDraw || arcDraw.pick >= 0 || !arcDraw.cards[i]) return;
  if (!force && (realT - evoT0 < .55 || tapGuard())) return; // Karten erst nach dem Hereinfliegen wählbar
  arcDraw.pick = i; arcDraw.at = realT;
  var A = arcDraw.cards[i], deck = D.getElementById('arc-deck'), els = deck ? deck.querySelectorAll('.arcc') : [];
  if (els[i]) els[i].classList.add('flip', 'sel');
  for (var j = 0; j < els.length; j++) if (j !== i) (function (el, d) { setTimeout(function () { if (arcMode === 'arc') el.classList.add('flip', 'dim'); }, d); })(els[j], 520 + 90 * ((j - i + 5) % 5));
  sfx('chest'); flashC = max(flashC, .6); flashCK = 'mg';
  var n = 1; (G.arc || []).forEach(function (id) { if (id === A.id) n++; });
  var dt = D.getElementById('arc-detail'), ac = D.getElementById('arc-act'), sb = D.getElementById('arc-sub'), hn = D.getElementById('arc-hint');
  if (dt) { dt.innerHTML = '<div class="dn">' + esc(A.r) + ' · ' + esc(A.n) + TX('</div><div class="dl db"><b>SEGEN</b>') + esc(A.bon) + TX('</div><div class="dl dc"><b>FLUCH</b>') + esc(A.cur) + '</div>' +
    '<div class="dq">' + (n > 1 ? TX('Stapelt sich (') + n + '×)' : TX('Wirkt bis zum Ende des Laufs')) + TX(' · aktive Arcana: ') + ((G.arc || []).length) + '</div>'; dt.hidden = false; }
  if (ac) ac.hidden = false;
  if (sb) sb.textContent = TX('Das Schicksal hat entschieden');
  if (hn) hn.textContent = TX('Enter / 1: annehmen · 2: verwerfen');
  setTimeout(function () { var tk = D.getElementById('arc-take'); if (tk && arcMode === 'arc') try { tk.focus({ preventScroll: true }); } catch (e) {} }, 80);
}
function arcAccept(take, force) {
  if (arcMode !== 'arc' || !arcDraw || arcDraw.pick < 0) return;
  if (!force && realT - arcDraw.at < .45) return;
  var A = arcDraw.cards[arcDraw.pick];
  evoOpen = false; arcMode = null; arcDraw = null; showScreen(null); P.inv = max(P.inv, 1.2);
  if (take) {
    G.arc = (G.arc || []).concat(A.id); G.arcC = null; recalc();
    showAlert('ARCANA · ' + A.n.toUpperCase(), A.bon + TX('  ·  Fluch: ') + A.cur, 'mg', 3);
    ring(P.x, P.y, 120, 'vi', .6); ring(P.x, P.y, 70, 'mg', .4); burst(P.x, P.y, 46, 'vi', 240, .8, 2); part(P.x, P.y, 0, 0, .45, 'vi', 90, 3);
    addTrauma(.4); flashC = 1; flashCK = 'vi'; sfx('upgrade', 2);
  } else {
    G.crBonus += 100; floatLabel(TX('Arcana verworfen · +100 CR'), '#ffe680'); sfx('pickup');
  }
}
/* ---- rote Waffe aus der Boss-Truhe: tauschen oder ablehnen ---- */
function openRedOffer(id) {
  var sc = D.getElementById('scr-evo'), box = D.getElementById('evocards'); if (!sc || !box || !G || !RED[id] || G.wep[id]) return false;
  redOffer = id; arcOverlay('red');
  var W0 = WEAPONS[id], cur = redWep();
  sc.className = 'screen dim evo t3';
  var tt = D.getElementById('evo-title'); if (tt) tt.textContent = TX('ROTE WAFFE!');
  var st = D.getElementById('evo-sub'); if (st) st.textContent = TX('Boss-Truhe · ') + (cur ? TX('gegen ') + WEAPONS[cur].name + TX(' tauschen?') : TX('tauschen oder ablehnen?'));
  var bx = D.getElementById('evo-box');
  if (bx) { bx.innerHTML = ''; var bc = mk(96, 96), bxx = bc.getContext('2d'); bxx.imageSmoothingEnabled = false; try { var spr = sicon('chest'), k6 = floor(96 / max(spr.width, spr.height)); bxx.drawImage(spr, round((96 - spr.width * k6) / 2), round((96 - spr.height * k6) / 2), spr.width * k6, spr.height * k6); } catch (e) {} bx.appendChild(bc); }
  var lost = Object.keys(G.wep).map(function (k) { return WEAPONS[k].name; }).join(' · ') || '–';
  box.innerHTML = '';
  var b = D.createElement('button'); b.className = 'card r3'; b.type = 'button';
  b.innerHTML = TX('<span class="fire" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="k">[1] TAUSCHEN</span>');
  b.appendChild(iconCanvas(W0.icon, 48));
  b.insertAdjacentHTML('beforeend', '<span class="nm">' + esc(W0.name) + '</span><span class="rar r3">' + esc(RAR[3].n) + '</span><span class="ds">' + esc(W0.desc[0]) + '</span>' +
    TX('<span class="evwarn">⚠ ERSETZT ALLE WAFFEN<em>') + esc(lost) + '</em></span>');
  b.addEventListener('click', function () { claimRed(true); });
  var d = D.createElement('button'); d.className = 'mg evdecl'; d.type = 'button'; d.textContent = TX('[2] Ablehnen · +80 CR');
  d.addEventListener('click', function () { claimRed(false); });
  box.appendChild(b); box.appendChild(d);
  showScreen('scr-evo'); sfx('evolve', 3);
  setTimeout(function () { if (arcMode === 'red') { flashC = 1; flashCK = 'rd'; try { b.focus({ preventScroll: true }); } catch (e) {} } }, 1000);
  return true;
}
function claimRed(take, force) {
  if (arcMode !== 'red' || !redOffer) return;
  if (!force && (realT - evoT0 < 1.1 || tapGuard())) return; // erst nach der Enthüllung wählbar
  var id = redOffer; redOffer = null; evoOpen = false; arcMode = null; showScreen(null); P.inv = max(P.inv, 1.6);
  if (!take) { G.crBonus += 80; floatLabel(TX('Rote Waffe abgelehnt · +80 CR'), '#ffe680'); sfx('pickup'); return; }
  var old = redWep(); if (old) delete G.wep[old];
  G.wep[id] = 1; if (G.wepOrder.indexOf(id) < 0) G.wepOrder.push(id);
  if (id === 'rache') { G.katN = 0; G.katT = .2; }
  takeover(id);
  if (discover(id)) G.found.push(id);
  persist();
  G.banner = { t: 0, name: WEAPONS[id].name, tier: 3, rache: true };
  recalc();
  flashC = 1; flashCK = 'rd'; addTrauma(.7); flashW = max(flashW, .35); punch(.6, .9, .6, .5);
  ring(P.x, P.y, 140, 'rd', .6); ring(P.x, P.y, 90, 'wh', .4); burst(P.x, P.y, 60, 'rd', 280, .9, 2); part(P.x, P.y, 0, 0, .5, 'rd', 120, 3);
  feathers(P.x, P.y, 40, 220); sfx('raven'); sfx('ultBoom');
  say('evo', true); achCheck();
  query(P.x, P.y, 150, function (e, dx, dy) { if (!e.boss) { var a = atan2(dy, dx); e.kx += cos(a) * 380; e.ky += sin(a) * 380; } });
}
function arcKey(i, force) { // claimEvo-Weiterleitung (Taste/Debug-Autowahl)
  if (arcMode === 'arc') { if (!arcDraw) return; if (arcDraw.pick < 0) arcFlip(i, force); else arcAccept(i !== 1, force); }
  else if (arcMode === 'red') claimRed(i === 0, force);
}
function arcKeyDown(k) {
  var n = k >= '1' && k <= '5' && k.length === 1 ? +k - 1 : -1;
  if (arcMode === 'arc' && arcDraw) {
    if (arcDraw.pick < 0) { if (n >= 0) { arcFlip(n); return true; } if (k === 'enter' || k === ' ') { arcFlip(0); return true; } return false; }
    if (k === 'enter' || k === ' ' || n === 0) { arcAccept(true); return true; }
    if (n === 1 || k === 'backspace' || k === 'x') { arcAccept(false); return true; }
    return false;
  }
  if (arcMode === 'red') { if (n === 0 || k === 'enter' || k === ' ') { claimRed(true); return true; } if (n === 1 || k === 'backspace' || k === 'x') { claimRed(false); return true; } }
  return false;
}

/* ======================= Runde 15: Online-Bestenliste (js/leaderboard.js) ======================= */
var lbTab = { map: null, mode: null }, lbTok = 0;
function lbOn() { try { return !!(W.LB && W.LB.enabled()); } catch (e) { return false; } }
function lbDate(ms) { if (!ms) return '–'; var d = new Date(ms), p = function (x) { return (x < 10 ? '0' : '') + x; }; if (I18.lang() === 'en') return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(2); }
function lbCharN(c) { return c === 'urek' ? 'Urek' : c === 'kyra' ? 'Kyra' : 'Apu'; }
function lbTable(rows, meId, rush) {
  if (!rows.length) return TX('<p class="hint" style="padding:20px">Noch keine Einträge für diese Map. Spiel eine Runde!</p>');
  var h = TX('<table><tr><th>#</th><th>Name</th><th>Kills</th><th>Zeit</th><th>Char</th><th class="lbd">Datum</th></tr>');
  rows.forEach(function (e, i) {
    h += '<tr' + (meId && e.id === meId ? ' class="me"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(e.name === 'Spieler' ? TX('Spieler') : e.name) + (e.won ? ' ★' : '') + '</td><td>' + fmtN(e.kills) + '</td><td>' + (rush ? fmtR(e.time) : fmtT(e.time)) +
      '</td><td class="lbc">' + lbCharN(e.char) + '</td><td class="lbd">' + lbDate(e.date) + '</td></tr>';
  });
  return '<div class="tblwrap">' + h + '</table></div>';
}
function lbLocal(map, md) {
  return save.board.filter(function (e) { return (e.map || 'airport') === map && (e.mode === 'endless' || e.mode === 'rush' ? e.mode : 'classic') === md; })
    .sort(function (a, b) { return md === 'rush' ? a.time - b.time : (b.kills | 0) - (a.kills | 0) || (b.score | 0) - (a.score | 0); }).slice(0, 20)
    .map(function (e) { return { id: e.id, name: e.name, kills: e.kills | 0, time: +e.time || 0, char: e.char, won: e.won, date: e.id }; });
}
function renderBoard() {
  var box = D.getElementById('boardlist'); if (!box) return;
  if (!lbTab.map || !MAPS[lbTab.map]) lbTab.map = MAPS[save.map] ? save.map : 'airport';
  if (!lbTab.mode) lbTab.mode = save.mode === 'endless' || save.mode === 'rush' ? save.mode : 'classic';
  var map = lbTab.map, md = lbTab.mode, tok = ++lbTok;
  var tabs = '<div class="lbtabs" role="tablist">' + MAP_ORDER.map(function (id) { var M = MAPS[id]; return '<button type="button" role="tab" data-lbmap="' + id + '" class="' + (id === map ? 'on' : '') + '" aria-selected="' + (id === map) + '" style="color:' + M.hx + '">' + esc(M.short) + '</button>'; }).join('') + '</div>' +
    '<div class="lbmodes"><button type="button" data-lbmode="classic" class="' + (md === 'classic' ? 'on' : '') + '">Classic</button><button type="button" data-lbmode="endless" class="' + (md === 'endless' ? 'on' : '') + TX('">Endlos</button>') + '<button type="button" data-lbmode="rush" class="' + (md === 'rush' ? 'on' : '') + '">Boss-Rush</button></div>';
  var note = D.getElementById('boardnote'), on = lbOn();
  function paint(rows, txt) { if (tok !== lbTok) return; var t = box.querySelector('.lbbody'); if (t) t.innerHTML = lbTable(rows, lastEntryId, md === 'rush'); if (note) note.textContent = txt; }
  box.innerHTML = tabs + '<div class="lbbody"></div>';
  var btns = box.querySelectorAll('[data-lbmap],[data-lbmode]');
  for (var i = 0; i < btns.length; i++) btns[i].addEventListener('click', function () { var m = this.getAttribute('data-lbmap'), o = this.getAttribute('data-lbmode'); if (m) lbTab.map = m; if (o) lbTab.mode = o; renderBoard(); });
  paint(lbLocal(map, md), on ? TX('Lade Online-Bestenliste …') : TX('Lokal gespeichert (nur dieses Gerät).'));
  if (!on) return;
  W.LB.list(map, md).then(function (rows) {
    paint(rows.map(function (r) { return { name: r.name, kills: r.kills, time: r.time_s, char: r.char, date: r.date }; }), 'Online · Top 20 · ' + MAPS[map].short + ' · ' + (md === 'rush' ? 'Boss-Rush' : md === 'endless' ? TX('Endlos') : 'Classic'));
  }, function () { paint(lbLocal(map, md), TX('Online-Bestenliste nicht erreichbar – lokale Einträge.')); });
}
function lbEndRow(entry, ok) { // Rundenende: Eintragen mit Namen (nur wenn konfiguriert und kein Debug-Lauf)
  var el = D.getElementById('lbsubmit'); if (!el) return;
  el.innerHTML = ''; el.hidden = !lbOn();
  if (el.hidden) return;
  var row = { name: entry.name, map: entry.map, mode: entry.mode, char: entry.char, kills: entry.kills, time_s: entry.time, level: entry.lvl };
  if (!ok || !W.LB.clean(row)) { el.innerHTML = '<span class="lbst">' + (!ok ? TX('Debug-Lauf – keine Online-Wertung.') : TX('Lauf zu kurz für die Online-Bestenliste.')) + '</span>'; return; }
  el.innerHTML = TX('<input type="text" maxlength="16" autocomplete="off" spellcheck="false" aria-label="Spielername"><button type="button" class="primary">Online eintragen</button><span class="lbst">Online-Bestenliste · ') + esc(MAPS[entry.map].short) + ' · ' + (entry.mode === 'rush' ? 'Boss-Rush' : entry.mode === 'endless' ? TX('Endlos') : 'Classic') + '</span>';
  var inp = el.querySelector('input'), b = el.querySelector('button'), st = el.querySelector('.lbst');
  inp.value = save.name && save.name !== 'Spieler' ? save.name : '';
  inp.placeholder = TX('Dein Name');
  b.addEventListener('click', function () {
    var nm = inp.value.replace(/[<>]/g, '').trim().slice(0, 16);
    if (!nm) { st.textContent = TX('Bitte einen Namen eingeben.'); try { inp.focus(); } catch (e) {} return; }
    save.name = nm; entry.name = nm; persist(); row.name = nm; inp.value = nm;
    b.disabled = true; inp.disabled = true; st.textContent = TX('Sende …');
    W.LB.submit(row, entry.id).then(function () { st.textContent = TX('Eingetragen! ✓'); b.textContent = TX('Eingetragen'); },
      function (e) { var dup = e && e.message === 'lb-dup'; st.textContent = dup ? TX('Schon eingetragen.') : TX('Online nicht erreichbar – lokal gespeichert.'); if (!dup) { b.disabled = false; inp.disabled = false; } });
  });
}

/* ======================= Debug-Hook ======================= */
var dbgAuto = false;
W.__dbg = {
  start: function () { newRun(); return true; },
  skip: function (sec) {
    if (!G) return false; G.cheat = true;
    G.t = clamp(G.t + (+sec || 0), 0, runLen() - .01);
    var bi = 0; while (bi < BOSS_TIMES.length && BOSS_TIMES[bi] <= G.t) bi++;
    if (bi > G.bossNext) { G.bossNext = bi - 1; G.bossWarned = bi - 1; }
    var si = 0; while (si < SWARMS.length && SWARMS[si] < G.t) si++;
    G.swarmIdx = max(G.swarmIdx, si);
    var ci = 0; while (ci < CHEST_TIMES.length && CHEST_TIMES[ci] < G.t) ci++;
    G.chestIdx = max(G.chestIdx, ci);
    return G.t;
  },
  state: function () {
    var nP = 0; for (var i = 0; i < PCAP; i++) if (parts[i].l > 0) nP++;
    return G ? { mode: mode, paused: paused, levelOpen: levelOpen, ended: ended, t: +G.t.toFixed(2), hp: round(P.hp), maxHp: ST.maxHp, level: G.level,
      kills: G.kills, enemies: en.length, bosses: en.filter(function (e) { return e.boss && !e.dead; }).length, gems: gems.length, particles: nP,
      ult: +G.ult.toFixed(2), ultActive: !!ult, finisher: !!fin, won: G.won, elites: en.filter(function (e) { return e.elite && !e.dead; }).length, lanes: lanes.length, ticker: tick ? tick.s : null, dead: G.dead, weapons: G.wep, passives: G.pas, fps: round(fps), cpuMs: +cpuMs.toFixed(2), scale: S }
      : { mode: mode, fps: round(fps) };
  },
  god: function (on) { if (G) { G.god = on !== false; if (G.god) G.cheat = true; } return G && G.god; },
  level: function (n) { if (G) { G.pend += max(1, n | 0); G.cheat = true; } },
  cheat: function (on) { if (G) G.cheat = on !== false; return G && G.cheat; }, // Erfolge in Debug-Läufen wieder zulassen: cheat(false)
  ult: function (go) { if (G) G.ult = 1; if (go) tryUlt(); },
  pick: function (i) { chooseCard((i | 0)); return levelOpen; },
  autoPick: function (on) { dbgAuto = on !== false; },
  give: function (id, lv) { if (!G) return; G.cheat = true; var tbl = WEAPONS[id] ? G.wep : PASSIVES[id] ? G.pas : null; if (!tbl) return false; var ord = WEAPONS[id] ? G.wepOrder : G.pasOrder; if (!tbl[id]) ord.push(id); tbl[id] = clamp(lv || 1, 1, WEAPONS[id] ? WEAPONS[id].max : 5); recalc(); return true; },
  killAll: function () { if (G) G.cheat = true; SRC = 'debug'; for (var i = 0; i < en.length; i++) if (!en[i].dead) hitEnemy(en[i], 1e7, true, 0, 0, true); },
  win: function () { if (G) { G.t = runLen() - .05; G.cheat = true; if (G.cp) G.cp.n = 5; } },
  credits: function (n) { save.credits += n | 0; persist(); updateCredits(); if (curScreen === 'scr-shop') renderShop(); return save.credits; },
  // ---- Rarity / Evolution ----
  weapons: function () { return CODEX_ORDER.map(function (k) { var w = WEAPONS[k]; return { id: k, name: w.name, rar: RAR[w.rar].n, from: w.from || null, char: w.char || null, evo: w.evo ? evoL(w).map(function (ev) { return ev.to + ' + ' + ev.pas; }).join(' | ') : w.trans ? w.trans.to + ' + ' + w.trans.pas + ' Lv' + TRANS_LV : null }; }); },
  evo: function (id) { // Waffe (auch Evolution) direkt geben; ersetzt die Linie
    if (!G || !WEAPONS[id]) return false; G.cheat = true;
    var cur = lineOwned(WEAPONS[id].line), idx = cur ? G.wepOrder.indexOf(cur) : -1;
    if (cur) delete G.wep[cur];
    if (idx >= 0) G.wepOrder[idx] = id; else G.wepOrder.push(id);
    G.wep[id] = WEAPONS[id].max; discover(id); if (RED[id]) takeover(id); persist(); recalc(); return true;
  },
  ready: function (id) { // Voraussetzungen für die nächste Stufe der Linie von id herstellen
    if (!G || !WEAPONS[id]) return false;
    var cur = lineOwned(WEAPONS[id].line) || id; if (!G.wep[cur]) W.__dbg.evo(cur);
    var W0 = WEAPONS[cur];
    if (W0.evo) { G.wep[cur] = W0.max; var evp = evoL(W0).filter(function (ev) { return pasOk(ev.pas); }).filter(function (ev) { return ev.to === id; })[0] || evoL(W0)[0]; W.__dbg.give(evp.pas, max(1, pl(evp.pas))); }
    if (W0.trans) W.__dbg.give(W0.trans.pas, max(TRANS_LV, pl(W0.trans.pas)));
    return evoCands().map(function (c) { return c.to; });
  },
  chest: function () { if (G) { spawnChest(P.x + 18, P.y); return true; } },
  // ---- Runde 15: Arcana / Boss-Truhe / Bestenliste ----
  maxAll: function () { if (!G) return false; G.cheat = true; for (var g = 0; g < 400; g++) { var cs = buildChoices(); if (allFallback(cs)) break; cs.forEach(function (c) { if (c.t !== 'f') applyChoice(c); }); } recalc(); return allFallback(buildChoices()); },
  arcana: function (list) { if (!G) return false; if (evoOpen) return false; return openArcana(list || null); },
  arcGive: function (id) { if (!G || !ARC_BY[id]) return false; G.arc = (G.arc || []).concat(id); G.arcC = null; recalc(); return G.arc.slice(); },
  arcState: function () { return { mode: arcMode, open: evoOpen, draw: arcDraw ? arcDraw.cards.map(function (A) { return A.id; }) : null, pick: arcDraw ? arcDraw.pick : null, arc: G && G.arc ? G.arc.slice() : [], fx: G && G.arc && G.arc.length ? JSON.parse(JSON.stringify(arcFx())) : null, st: { dmg: +ST.dmg.toFixed(3), critMul: +ST.critMul.toFixed(2), area: +ST.area.toFixed(2), ls: ST.ls, lsKat: ST.lsKat, maxHp: ST.maxHp, regen: ST.regen } }; },
  arcKey: function (k) { return arcKeyDown(String(k).toLowerCase()); },
  bossBox: function (kind) { if (!G) return false; items.push({ k: kind === 'chest' ? 'chest' : 'core', x: P.x + 4, y: P.y, ph: 0, boss: 1 }); return true; },
  bossRoll: function (n) { if (!G) return null; var r = { red: 0, arc: 0 }, q = G.evoQ.length; for (var i = 0; i < (n || 1000); i++) { bossBoxRoll(0).forEach(function (a) { r[a.kind === 'red' ? 'red' : 'arc']++; }); G.evoQ.length = q; } return r; },
  redOffer: function (id) { if (!G || evoOpen) return false; return openRedOffer(id || pick(redPool())); },
  redState: function () { return { mode: arcMode, offer: redOffer, red: redWep(), wep: G ? G.wepOrder.slice() : null }; },
  lb: function () { return { on: lbOn(), tab: lbTab, cfg: W.LB_CONFIG }; },
  core: function () { if (G) { items.push({ k: 'core', x: P.x + 18, y: P.y, ph: 0 }); return true; } },
  open: function (kind) { if (G) { G.evoQ.push(kind || 'chest'); return evoCands().map(function (c) { return c.to; }); } },
  late: function () { if (G && G.t < transT()) W.__dbg.skip(transT() - G.t + .1); return G && G.t; },
  claim: function (i) { claimEvo(i | 0, true); return !evoOpen; },
  evoState: function () { return { open: evoOpen, choices: evoChoices.map(function (c) { return c.to; }), cands: G ? evoCands().map(function (c) { return c.to; }) : [] }; },
  // ---- Runde 13: Kits, Perks, Fähigkeiten, Aura ----
  kits: function () { return JSON.parse(JSON.stringify(CHAR_KITS)); },
  skills: function (list) { if (!G) return null; skInit(list || null); return G.sk.map(function (q) { return q.id + '@' + SKILL_LBL[q.i]; }); }, // Runde 14: [Q, E, Leertaste]
  cast: function (i) { return skCast(i | 0); }, // Slot 0 = Q, 2 = Dash
  skSt: function () { // Runde 15: Zustand der Q-Fähigkeit (Sturmklinge-Stufe/Fenster/Wirbel, Eiszeit-Ladung/Wellen)
    var S = skQ(); if (!S) return null; var s = S.st || {};
    return { id: S.id, cd: +S.cd.toFixed(2), cdMax: +skCdMax(S).toFixed(2), stg: s.stg | 0, win: +(s.win || 0).toFixed(2), act: s.act ? s.act.k : 0, tor: s.tor ? s.tor.length : 0,
      caught: s.tor && s.tor[0] ? s.tor[0].cau.length : 0, ezC: +(G.ezC || 0).toFixed(3), waves: s.w ? s.w.map(function (w) { return w.k + (w.enh ? '+' : '') + ':' + Object.keys(w.hit).length; }) : null,
      frozen: en.filter(function (e) { return !e.dead && e.ice > G.t; }).length, lifted: en.filter(function (e) { return !e.dead && e.hz > 6; }).length, dmg: G.dmgBy };
  },
  ezC: function (v) { if (!G) return null; G.ezC = clamp(+v || 0, 0, 1); return G.ezC; },
  skLv: function (n) { if (!G) return null; G.skLv = clamp(n | 0, 0, SK_UP.length); return { lv: G.skLv + 1, cd: G.sk.map(function (q) { return +skCdMax(q).toFixed(2); }), dmg: +skDmgK().toFixed(2), area: +skAreaK().toFixed(2) }; },
  skState: function () { return G && G.sk ? G.sk.map(function (q) { return { id: q.id, slot: SKILL_LBL[q.i], cd: +q.cd.toFixed(2), t: +q.t.toFixed(2), ph: q.st.ph | 0 }; }) : null; },
  pop: function () { return upop ? upop.s : null; },
  lvAura: function () { return G ? { stage: auraStage(), burst: +auraBurst().toFixed(3), pres: +auraPres().toFixed(2), level: G.level } : null; },
  auraAt: function (ph) { if (!G) return 0; var st = auraStage(), per = max(1.45, 4.4 - .6 * (st - 1)); G.t = per * 50 - 1.7 + (ph || 0); return +auraBurst().toFixed(3); }, // Phase der Blitz-Aura erzwingen (ph in s ab Beginn der Entladung)
  legFx: function (kind, t) { // Legendär-Angriff erzwingen und t Sekunden vorspulen (Screenshots): shadow|storm|circle|iai|wave|beam|rings|sky
    if (!G) return null; compact(); gridBuild();
    var mv = { shadow: 1, storm: 2, circle: 3, iai: 4 }[kind];
    if (mv) { G.katN = mv; katanaAttack(false); G.katT = 9; }
    else if (kind === 'wave') flutWave(P.aim, fistBase()); else if (kind === 'beam') { G.beam = null; flutBeam(fistBase()); }
    else if (kind === 'rings') himRings(hamBase()); else if (kind === 'sky') hammerAttack(hamBase(), 'smash');
    var n = round((+t || 0) * 60); for (var i = 0; i < n; i++) { realT += 1 / 60; hitstop = 0; update(1 / 60); if (mv) G.katT = 9; }
    return { kcuts: kcuts.length, ghosts: kghost.length, tides: tides.length, beam: !!G.beam, rings: hrings.length, strikes: strikes.length };
  },
  offer: function (list) { // Level-up mit festen Karten öffnen (Screenshots): offer(['p:rabe','w:katana','p:ueber'])
    if (!G) return false; var key = evoKeyPassives();
    curChoices = list.map(function (q) { var c = { t: q.charAt(0), id: q.slice(2) }, ep = evoProgress(c, key); c.ev = ep.ev; c.prog = ep.prog; return c; });
    levelOpen = true; var box = D.getElementById('cards'); renderCards(box); showScreen('scr-level'); return true;
  },
  legend: function () { if (!G) return null; var K = kitOf(); W.__dbg.ready(K.legendary); return evoCands().map(function (c) { return c.to; }); },
  icon: function (i, z) { return iconCanvas(i, z || 48); }, // Tests
  dmg: function () { return G ? G.dmgBy : null; },
  resetDmg: function () { if (G) G.dmgBy = {}; },
  speed: function (k) { dbgSpeed = clamp(k | 0, 1, 16); return dbgSpeed; },
  pickFn: function (fn) { dbgPickFn = typeof fn === 'function' ? fn : null; },
  codex: function (all) { if (all === true) { CODEX_ORDER.forEach(function (k) { save.codex[k] = 1; }); persist(); } else if (all === false) { save.codex = {}; persist(); } return save.codex; },
  only: function (id) { if (!G || !WEAPONS[id]) return false; G.cheat = true; G.wep = {}; G.wepOrder = [id]; G.wep[id] = WEAPONS[id].max; discover(id); recalc(); return true; },
  sim: function (sec, autoAim) { // deterministischer Schnelldurchlauf (ohne Rendern), optional mit Auto-Zielen
    if (!G) return null; var n = round((+sec || 1) * 60);
    for (var i = 0; i < n && !ended; i++) {
      if (autoAim && P) {
        if (!paused && !levelOpen && !evoOpen) { compact(); gridBuild(); }
        var tg = nearest(P.x, P.y, 160, null); if (tg) P.aim = atan2(tg.y - P.y, tg.x - P.x);
        var goal = null;
        for (var j = 0; j < items.length; j++) if (items[j].k === 'core' || items[j].k === 'chest') { goal = items[j]; break; }
        if (!goal && gems.length && i % 30 === 0) { var bd = 1e9; for (j = 0; j < gems.length; j++) { var gx2 = gems[j].x - P.x, gy2 = gems[j].y - P.y, gd = gx2 * gx2 + gy2 * gy2; if (gd < bd) { bd = gd; goal = gems[j]; } } }
        if (goal) { P.tx = goal.x; P.ty = goal.y; P.mv = true; }
        if (autoAim === 2 && !paused && !levelOpen && !evoOpen) { // "vorsichtiger" Bot: Ulti zünden + Gedränge ausweichen
          if (G.ult >= 1 && !ult && !fin) tryUlt();
          var ax = 0, ay = 0, nn = 0;
          query(P.x, P.y, 30, function (e, dx, dy) { var dd = dx * dx + dy * dy + 1; ax -= dx / dd; ay -= dy / dd; nn++; });
          for (j = 0; j < ebul.length; j++) { var bx2 = ebul[j].x - P.x, by2 = ebul[j].y - P.y, bd2 = bx2 * bx2 + by2 * by2; if (bd2 < 900) { ax -= bx2 / (bd2 + 1); ay -= by2 / (bd2 + 1); nn++; } }
          // Playtest 3: sichtbare Vorwarnungen meiden (Bomben/Stempel, Feuer, Spinnen-Ziel, Turret-Zielstrahl)
          for (j = 0; j < hzs.length; j++) { var hz = hzs[j]; if (hz.done && hz.k !== 'fire') continue; var hx2 = hz.x - P.x, hy2 = hz.y - P.y, hd = sqrt(hx2 * hx2 + hy2 * hy2) + .1; if (hd < hz.r + 10) { ax -= hx2 / hd * .3; ay -= hy2 / hd * .3; nn++; } }
          for (j = 0; j < en.length; j++) { var me2 = en[j]; if (me2.dead) continue;
            if (me2.js && me2.tx != null) { var sx3 = me2.tx - P.x, sy3 = me2.ty - P.y, sd3 = sqrt(sx3 * sx3 + sy3 * sy3) + .1; if (sd3 < 26) { ax -= sx3 / sd3 * .3; ay -= sy3 / sd3 * .3; nn++; } }
            if (me2.type === 'turret' && me2.ls && (me2.ls === 2 || me2.st < .6)) { var ca3 = cos(me2.la), sa3 = sin(me2.la), rx3 = P.x - me2.x, ry3 = P.y - me2.y, al3 = rx3 * ca3 + ry3 * sa3, pp3 = -rx3 * sa3 + ry3 * ca3; if (al3 > 0 && al3 < TUR_LEN && abs(pp3) < 14) { var sg = pp3 >= 0 ? 1 : -1; ax += -sa3 * sg * .3; ay += ca3 * sg * .3; nn++; } } }
          if (nn) { var al = sqrt(ax * ax + ay * ay) || 1; P.tx = P.x + ax / al * 40; P.ty = P.y + ay / al * 40; P.mv = true; }
        }
        if (dbgMgBot) { var mt = mgBotTarget(); if (mt) { P.tx = mt[0]; P.ty = mt[1]; P.mv = true; } }
      }
      realT += 1 / 60; update(1 / 60);
    }
    return W.__dbg.state();
  },
  pos: function (x, y) { if (P) { P.x = x; P.y = y; } },
  bloom: function (m) { dbgBloom = m | 0; return { mode: dbgBloom, off: blOff, cost: +blCost.toFixed(2) }; }, // 0 aus, 1 auto, 2 erzwingen
  freeze: function (on) { dbgFreeze = on !== false; return dbgFreeze; },
  katAt: function (t, second) { // Katana-Hieb auslösen und Animation auf Zeitpunkt t stellen (für Screenshots)
    if (!G) return null; compact(); gridBuild(); if (!second) G.katN++; katanaAttack(!!second);
    var k = G.kan; if (k) k.t = +t || 0;
    for (var i = 0; i < slashes.length; i++) slashes[i].t += +t || 0;
    var o = katPose(G.kan); return { ph: o.ph, a: +o.a.toFixed(2), e: +o.e.toFixed(2), total: k ? +kanTotal(k).toFixed(3) : 0 };
  },
  fistAt: function (t, big) { // Runde 11: Urek-Faustschlag auslösen und auf Zeitpunkt t stellen (für Screenshots); big = Finisher
    if (!G || !isUrek()) return null; compact(); gridBuild(); if (big) G.fistN = 2; else if (G.fistN % 3 === 2) G.fistN++;
    fistPunch(fistBase()); var p = fpunch[fpunch.length - 1]; if (p) p.t = +t || 0;
    return p ? { r: round(p.r), arc: +p.arc.toFixed(2), big: p.big, hit: p.hit, crit: p.crit } : null;
  },
  urekFF: function () { return ult && ult.ff ? { fired: ult.ff.fired, boom: ult.ff.boom, hits: Object.keys(ult.ff.hit).length, a: +ult.ff.a.toFixed(2), fire: ffire.length, burn: burnL.length } : { fire: ffire.length, burn: burnL.length }; },
  fx: function () { return { zoom: zoomP, bloom: bloomK, chroma: chroma, shake: shakeBoost, trauma: trauma }; },
  aim: function (a) { if (P) { P.aim = +a || 0; mouse.has = false; } },
  reroll: function () { return reroll() ? G.rerolls : false; },
  choices: function () { return curChoices.map(function (c) { return c.t + ':' + c.id + (c.ev ? ' ev' + c.ev : '') + (c.prog ? ' prog' : ''); }); },
  setChoices: function (arr) { if (!levelOpen) return false; curChoices = arr.map(function (q) { var c = { t: q[0], id: q[1] }, ep = evoProgress(c); c.ev = ep.ev; c.prog = ep.prog; return c; }); renderCards(D.getElementById('cards')); return true; },
  say: function (kind) { sayCd = 0; bubble = null; return say(kind || 'idle', true) && bubble.s; },
  mouse: function (x, y) { mouse.x = x; mouse.y = y; mouse.has = true; },
  hp: function (v) { if (P) P.hp = v; return P && P.hp; },
  ls: function () { return { ls: ST.ls, kat: ST.lsKat, cap: ST.lsCap, acc: G && G.lsAcc }; },
  // ---- BjörN Prime / Gast-Elite / Durchsagen / Erfolge ----
  prime: function (phase) { // Prime sofort beschwören (phase 2 = direkt Notfallprotokoll)
    if (!G) return null;
    var e = null; for (var i = 0; i < en.length; i++) if (en[i].prime && !en[i].dead) e = en[i];
    if (!e) { if (G.t < BOSS_TIMES[4]) W.__dbg.skip(BOSS_TIMES[4] - G.t - .05); G.bossNext = BOSS_TIMES.length; G.bossWarned = BOSS_TIMES.length - 1; spawnBoss(4); e = G.bossObj; }
    if (e && phase === 2 && !e.enr) { e.hp = e.mhp * .5; primeEnrage(e); }
    return W.__dbg.primeInfo();
  },
  primeInfo: function () {
    var e = null; for (var i = 0; i < en.length; i++) if (en[i].prime && !en[i].dead) e = en[i];
    return e ? { hp: round(e.hp), mhp: e.mhp, enr: !!e.enr, shield: +(e.shield || 0).toFixed(2), step: e.step ? e.step[0] : null, queue: e.bq.map(function (q) { return q[0]; }),
      radar: !!e.radar, squad: !!e.sq, lanes: lanes.length, x: round(e.x), y: round(e.y), dist: round(sqrt((e.x - P.x) * (e.x - P.x) + (e.y - P.y) * (e.y - P.y))) } : null;
  },
  primeAtk: function (kind) { // einzelnen Angriff erzwingen: radar | lanes | squad | spiral | dash
    var e = null; for (var i = 0; i < en.length; i++) if (en[i].prime && !en[i].dead) e = en[i];
    if (!e) return false;
    var n2 = e.enr ? 2 : 1, Q = { radar: [['radar', 3.4, n2]], lanes: [['lanes', .5, n2]], squad: [['squad', .95, e.enr ? 12 : 8]], spiral: [['charge', .6], ['spiral', 2.3, e.enr ? 3 : 2]], dash: [['tele', .6], ['dash', .42, 380]] }[kind];
    if (!Q) return false;
    e.step = null; e.radar = null; e.sq = null; e.bq = Q.slice(); e.chase = 0; return true;
  },
  elite: function (name) { var e = spawnElite(name); return e ? e.elite : false; },
  elites: function () { return en.filter(function (e) { return e.elite && !e.dead; }).map(function (e) { return { name: e.elite, type: e.type, hp: round(e.hp), x: round(e.x), y: round(e.y) }; }); },
  announce: function (x) { return announce(x); },
  talk: function () { for (var i = 0; i < en.length; i++) if (en[i].boss && !en[i].dead) { en[i].talkT = 0; bossTalkTick(en[i], 0); return talks.length ? talks[talks.length - 1].s : null; } return null; },
  ach: function (cmd, id) {
    if (cmd === 'unlock') return achUnlock(id);
    if (cmd === 'reset') { save.ach = {}; persist(); return true; }
    if (cmd === 'all') { ACH.forEach(function (a) { achUnlock(a.id); }); return true; }
    if (cmd === 'check') { achCheck(); return G ? G.achRun.slice() : []; }
    return ACH.map(function (a) { return { id: a.id, name: a.n, done: achHas(a.id), cr: a.cr }; });
  },
  // ---- Playtest 2 ----
  tune: function (o) { o = o || {}; if (o.hp != null) DIFF_HP = +o.hp; if (o.n != null) DIFF_N = +o.n; if (o.dmgIn != null) DMG_IN = +o.dmgIn; if (o.shake != null) SHAKE_K = +o.shake; return { hp: DIFF_HP, n: DIFF_N, dmgIn: DMG_IN, shake: SHAKE_K }; },
  setLevel: function (n) { if (!G) return null; G.cheat = true; G.level = max(1, n | 0); G.need = xpNeed(G.level); checkUltTier(); return { level: G.level, ultTier: ultTier() }; },
  fireUlt: function () { if (!G) return false; G.ult = 1; tryUlt(); return ult ? { tier: ult.tier, targets: ult.tg.length, rache: ult.o.rc, dur: +ultTimes().tDone.toFixed(2) } : false; },
  ultInfo: function () { return ult ? { t: +ult.t.toFixed(2), tier: ult.tier, idx: ult.idx, boom: ult.boom, times: ultTimes() } : null; },
  spawn: function (type, n, r) { if (!G || !ETYPES[type]) return 0; G.cheat = true; var k = 0; n = n || 1; r = r || 80; for (var i = 0; i < n; i++) { var a = i / n * TAU + rr(-.2, .2), d = r * rr(.5, 1); if (spawnMob(type, P.x + cos(a) * d, P.y + sin(a) * d * .7)) k++; } return k; },
  // ---- Playtest 3 ----
  rboss: function (k) { var e = spawnRBoss(k == null ? undefined : k | 0); if (G && e) G.cheat = true; return e ? { name: e.bname, hp: e.mhp, type: e.type } : null; },
  rbossInfo: function () { return en.filter(function (e) { return e.boss && !e.dead; }).map(function (e) { return { name: e.bname, rb: e.rb, hp: round(e.hp), mhp: e.mhp, step: e.step ? e.step[0] : null }; }).concat(G ? [{ nextRandomIn: +G.rbT.toFixed(1), spawned: G.rbN, killed: G.rbKills }] : []); },
  mobs: function () { var o = {}; for (var i = 0; i < en.length; i++) if (!en[i].dead) o[en[i].type] = (o[en[i].type] || 0) + 1; return o; },
  fxCount: function () { return { proj: proj.length, strikes: strikes.filter(function (s) { return s.fired; }).length, bolts: bolts.length, slashes: slashes.length, shocks: shocks.length, thrusts: thrusts.length, clouds: clouds.length, hass: hass.length, rcuts: rcuts.length, kan: !!(G && G.kan), gs: !!(G && G.gs) }; },
  quiet: function () { bubble = null; talks.length = 0; sayCd = 999; idleT = 999; for (var i = 0; i < NCAP; i++) nums[i].l = 0; return true; },
  hazards: function () { return hzs.map(function (h) { return h.k; }); },
  ultTune: function (k0, ku, boss, rboss) { if (k0 != null) ULT_K0 = +k0; if (ku != null) ULT_KU = +ku; if (boss != null) ULT_BOSS = +boss; if (rboss != null) ULT_RBOSS = +rboss; return { k0: ULT_K0, ku: ULT_KU, boss: ULT_BOSS, rboss: ULT_RBOSS }; },
  place: function (type, dx, dy) { if (!G || !ETYPES[type]) return false; G.cheat = true; var e = spawnMob(type, P.x + (dx || 0), P.y + (dy || 0)); return !!e; },
  alert: function (a, b, c, d) { showAlert(a || 'TEST', b || '', c || 'rd', d || 2.4); return true; },
  aura: function () { if (!G || !G.wep.rache) return false; G.aura = null; G.auraT = 0; G.gs = null; G.gsT = 9; return true; },
  auraInfo: function () { return G && G.aura ? { t: +G.aura.t.toFixed(2), slam: G.aura.slam } : null; },
  greatAt: function (t) { if (!G || !G.wep.rache) return null; compact(); gridBuild(); G.aura = null; greatSwing(); G.gs.t = +t || 0; if (G.gs.t >= GS_WIND + G.gs.sw * .35) { G.gs.hit = true; greatHitNow(G.gs); } for (var i = 0; i < slashes.length; i++) slashes[i].t += +t || 0; var o = greatPose(); return { ph: o.ph, a: +o.a.toFixed(2) }; },
  autoFb: function (id) { if (!G) return null; if (id !== undefined) setAutoFb(id); return G.autoFb; },
  xpTable: function () { var o = {}; for (var l = 1; l <= 70; l += 5) o[l] = xpNeed(l); return o; },
  nova: function () { if (!G || !G.wep.darm) return false; G.nova = null; G.novaT = 0; return true; },
  storm: function (end) { if (!G || !G.wep.hass) return false; if (!G.shades) hassReset(); G.storm = null; G.hate = 1; if (end) { G.rage = .001; } return true; }, // Hass-Rausch starten, end: direkt der Dolchwald
  shadow: function () { if (!G || !G.wep.hass) return false; if (!G.shades) hassReset(); G.shT = 0; return true; },
  hass: function () { return G && G.shades ? { hate: +G.hate.toFixed(2), rage: +G.rage.toFixed(2), shades: G.shades.length, blades: G.blades.length } : null; },
  redInfo: function () { return G ? { aura: G.aura ? +G.aura.t.toFixed(2) : null, nova: G.nova ? +G.nova.t.toFixed(2) : null, storm: G.storm ? +G.storm.t.toFixed(2) : null, lift: +pLift().toFixed(2), tier: ultTier() } : null; },
  chestAt: function (dx, dy) { if (!G) return false; items.push({ k: 'chest', x: P.x + (dx || 0), y: P.y + (dy || 0), ph: 0 }); return items.length; },
  hits: function () { return { frameHits: frameHits, hitCd: +hitCd.toFixed(3) }; },
  noSpawn: function (on) { dbgNoSpawn = on !== false; return dbgNoSpawn; },
  dummies: function (n, R, hp) { // unbewegliche Trainingspuppen (sehr viel HP, kein Schaden) für Schadens-Vergleiche
    if (!G) return 0; G.cheat = true; n = n || 60; R = R || 180; var k = 0;
    for (var i = 0; i < n; i++) {
      var a = i * 2.39996, d = R * sqrt((i + .5) / n), e = spawnEnemy('mech', P.x + cos(a) * d, P.y + sin(a) * d * .75, 1);
      if (!e) break; e.hp = e.mhp = hp || 1e12; e.spd = 0; e.dmg = 0; e.kbr = 1; e.dummy = true; k++;
    }
    return k;
  },
  dps: function (id, sec, n, R, t) { // Schaden pro Sekunde einer Waffe allein gegen eine feste Puppen-Gruppe (Zeitpunkt t für Skalierung)
    newRun(); G.cheat = true; G.god = true; dbgNoSpawn = true; mouse.has = false;
    W.__dbg.skip(t == null ? 400 : t); G.rbT = 1e9; G.eliteT = 1e9;
    W.__dbg.evo(id); if (WEAPONS[id].rar < 3) W.__dbg.only(id);
    en.length = 0; W.__dbg.dummies(n || 80, R || 200);
    G.pend = 0; G.evoQ.length = 0; G.dmgBy = {}; P.aim = 0;
    var steps = round((sec || 20) * 60);
    for (var i = 0; i < steps; i++) { realT += 1 / 60; G.pend = 0; update(1 / 60); }
    var tot = 0; for (var k in G.dmgBy) tot += G.dmgBy[k];
    dbgNoSpawn = false;
    return { id: id, dps: round(tot / (sec || 20)), by: G.dmgBy };
  },
  // ---- Runde 8 ----
  unlockAll: function () { MAP_ORDER.forEach(function (m) { save.cleared[m] = 1; }); persist(); if (curScreen === 'scr-chars') renderCharsR8(); if (curScreen === 'scr-maps') renderMaps(); return save.cleared; },
  lockAll: function () { save.cleared = {}; save.char = 'apu'; save.map = 'airport'; persist(); return true; },
  go: function (map, md, ch) { // Lauf direkt starten: go('disco', 'endless', 'urek')
    if (map && MAPS[map]) save.map = map; if (md === 'classic' || md === 'endless' || md === 'rush') save.mode = md; if (ch && CHARS[ch]) save.char = ch;
    if (!mapUnlocked(save.map) || !charUnlocked(save.char)) W.__dbg.unlockAll();
    newRun(); return W.__dbg.r8();
  },
  hammer: function (kind) { // Kyra: einen Hammer-Angriff erzwingen (smash | sweep | spin | quake), für Screenshots
    if (!G || !isKyra()) return false; compact(); gridBuild(); hammerAttack(hamBase(), kind || 'smash'); return { kind: kind || 'smash', hsw: hsw.length, hbm: hbm.length, hfis: hfis.length };
  },
  hamThrow: function () { if (!G || !isKyra()) return false; hammerThrow(hamBase()); return hbm.length; },
  ultAt: function (t) { // Ulti zünden und bis Zeitpunkt t vorspulen (danach freeze(true) für Screenshots)
    if (!G) return null; if (!ult) { G.ult = 1; tryUlt(); } var g = 0;
    while (ult && ult.t < (+t || 0) && g++ < 2000) { realT += 1 / 60; hitstop = 0; update(1 / 60); }
    return ult ? { t: +ult.t.toFixed(2), boom: ult.boom, away: !!ult.away, hitN: ult.hitN } : null;
  },
  r8: function () { return G ? { char: G.char, map: G.map, endless: G.endless, len: G.len, t: +G.t.toFixed(1), cp: G.cp ? { n: G.cp.n, cur: !!G.cp.cur } : null, rouMod: G.rouMod, rouSpin: G.rou ? +G.rou.spin.toFixed(2) : null,
    inSpot: G.inSpot, orw: G.orw, ovN: G.ovN, aura: auraStage(), scale: +pScale().toFixed(2), blind: +(G.blind || 0).toFixed(2), dpsOn: !!save.dpsOn, bossNext: G.bossNext, mobs: W.__dbg.mobs() } : null; },
  cp: function (n) { if (G && G.cp) { G.cp.n = clamp(n | 0, 0, 5); G.cheat = true; return G.cp.n; } return null; },
  cpHere: function () { if (!G || !G.cp) return false; G.cp.nextT = 0; G.cp.cur = null; updateMapGimmick(0); if (G.cp.cur) { G.cp.cur.x = P.x + 60; G.cp.cur.y = P.y; } return !!G.cp.cur; },
  roulette: function (id) { if (!G || !G.rou) return false; G.rou.res = id && rouDef(id).id === id ? id : pick(ROU_MODS).id; G.rou.spin = .05; G.rouMod = null; return G.rou.res; },
  spot: function () { if (!G || !G.spot) return null; G.spot.x = P.x; G.spot.y = P.y; return true; },
  orw: function () { if (G) { G.orwT = 0; G.orw = 0; } return true; },
  nearBoss: function (dx, dy) { var b = G && G.bossObj; if (!b || b.dead) return false; P.x = b.x + (dx == null ? -70 : dx); P.y = b.y + (dy == null ? 30 : dy); return true; },
  mapBoss: function (i) { if (!G) return null; G.cheat = true; spawnBoss(i | 0); var e = G.bossObj; return e ? { name: e.bname, hp: round(e.hp), mhp: round(e.mhp), type: e.type } : null; },
  bossHP: function () { return en.filter(function (e) { return e.boss && !e.dead; }).map(function (e) { return { name: e.bname, hp: round(e.hp), mhp: round(e.mhp), bornT: e.bornT, base: e.hpBase, est: e.hpEst }; }); },
  nanScan: function () { var o = []; var k; for (k in ST) if (typeof ST[k] === 'number' && !isFinite(ST[k])) o.push('ST.' + k); for (k in G) if (typeof G[k] === 'number' && !isFinite(G[k])) o.push('G.' + k); for (k in P) if (typeof P[k] === 'number' && !isFinite(P[k])) o.push('P.' + k); var ne = 0; for (var i = 0; i < en.length; i++) if (!isFinite(en[i].hp)) ne++; if (ne) o.push('enNaN:' + ne); return o; },
  noBoss: function () { if (!G) return false; G.bossNext = BOSS_TIMES.length + 99; G.bossWarned = G.bossNext; G.rbT = 1e9; G.eliteT = 1e9; return true; },
  ultBonus: function (clear) { var l = G && G.ubLog || []; if (clear && G) G.ubLog = []; return l; }, // Ulti-Boss-Bonus-Protokoll
  bossPct: function () { var b = G && G.bossObj; return b && !b.dead ? round(b.hp / b.mhp * 100) : -1; },
  g: function (k) { return G ? G[k] : null; },
  dpsMeter: function (on) { save.dpsOn = on !== false; persist(); renderDpsBtns(); return save.dpsOn; },
  dpsNow: function () { return G ? { est: round(dpsEst()), win: dpsWin() } : null; },
  auraLv: function (lv) { if (!G) return null; G.cheat = true; G.level = max(1, lv | 0); G.need = xpNeed(G.level); checkAuraStage(); checkUltTier(); return { level: G.level, aura: auraStage(), scale: +pScale().toFixed(2) }; },
  mobile: function (on) { mobForce = on === undefined ? true : on === null ? null : !!on; resize(); renderCtrlBtns(); return { mob: MOB, touch: TOUCH, port: PORT, S: S, DPR: +DPR.toFixed(3), VW: round(VW), VH: round(VH), lowQ: lowQ }; },
  safe: function (t, r, b, l) { safeForce = t == null ? null : [+t || 0, +r || 0, +b || 0, +l || 0]; resize(); return SAFE; }, // Safe-Area testen (Notch)
  lowQ: function (on) { lowQ = on !== false; resize(); return { S: S, DPR: +DPR.toFixed(3), VW: round(VW), VH: round(VH), qg: +QG.toFixed(2) }; },
  touch: function () { return { touch: TOUCH, mob: MOB, port: PORT, joy: TC.joy ? { dx: round(TC.joy.x - TC.joy.x0), dy: round(TC.joy.y - TC.joy.y0) } : null, aim: P ? +P.aim.toFixed(2) : null, tgt: TC.tgt && !TC.tgt.dead ? TC.tgt.type : null, layout: tcLayout(), safe: SAFE, css: [CSSW, CSSH], S: S, DPR: +DPR.toFixed(3), VW: round(VW), VH: round(VH), lowQ: lowQ, autoAim: save.autoAim, ctrl: save.ctrl }; },
  // ---- Runde 9 ----
  mg: function (k) { // Mini-Spiel sofort starten: bags | scan | duel | dance | slot | gob (ohne k: passend zur Map)
    if (!G) return null; if (G.mg.cur) { G.mg.cur = null; }
    var c = mgStart(k && MG_INFO[k] ? k : mgPick()); return c ? c.k : null;
  },
  mgState: function () { var c = G && G.mg && G.mg.cur; return G ? { next: G.mg ? +(G.mg.nextT - G.t).toFixed(1) : null, n: G.mg ? G.mg.n : 0, cur: c ? { k: c.k, t: +c.t.toFixed(1), dur: +c.dur.toFixed(1), got: c.got, prog: c.prog != null ? +c.prog.toFixed(1) : undefined, score: c.score, hits: c.hits, spins: c.spins, net: c.net, coins: c.coins, x: c.x != null ? round(c.x - P.x) : (c.cx != null ? round(c.cx - P.x) : null), y: c.y != null ? round(c.y - P.y) : (c.cy != null ? round(c.cy - P.y) : null) } : null, buf: G.buf, crBonus: G.crBonus, props: (G.props || []).map(function (p) { return p.k + '@' + round(p.x - P.x) + ',' + round(p.y - P.y); }) } : null; },
  mgPlay: function (on) { dbgMgBot = on !== false; return dbgMgBot; }, // Test-Bot läuft zu Mini-Spiel-Zielen
  prop: function (k, dx, dy) { if (!G) return false; G.props.push({ k: k || PROP_K[G.map] || 'cart', x: P.x + (dx == null ? 40 : dx), y: P.y + (dy || 0), vx: 0, vy: 0, cd: 0, st: 0, ft: 0, fog: 0, spew: 0, kid: 0, ph: 0, dead: false }); return G.props.length; },
  buf: function (id, dur) { if (!G || !BUFS[id]) return false; giveBuf(id, dur || 30); return G.buf; },
  skin: function (id) { if (id) { if (id !== 'default') save.skins[id] = save.skins[id] || Date.now(); setSkin(skinCh(id) || (G ? G.char : save.char), id); persist(); if (G && (id === 'default' || skinCh(id) === G.char)) G.skin = id; } return { skin: curSkin(), by: save.skinBy, owned: save.skins, spr: pSprName() }; },
  skinsReset: function () { save.skins = {}; save.skin = 'default'; save.skinBy = {}; persist(); return true; },
  cheer: function (k) { if (!G) return false; crowdEvent(k || 'boss'); return true; },
  qg: function (v) { dbgQG = v == null ? null : clamp(+v, .3, 1); if (dbgQG != null) qgSet(dbgQG); else qgReset(); return { qg: +QG.toFixed(2), qp: +QP.toFixed(2), max: qgMax(), lowQ: lowQ, mob: MOB }; }, // Runde 10: Qualitäts-Regler (null = automatisch)
  nums: function (m) { if (m === 0 || m === 1 || m === 2) { save.nums = m; persist(); renderDpsBtns(); } return { mode: save.nums, label: NUMS_LBL[save.nums | 0], live: nLive, cap: numCap() }; },
  autoQ: function (on) { dbgNoAutoQ = on === false; return !dbgNoAutoQ; }, // Runde 10: automatische Qualitätsanpassung für Messungen abschalten
  bench: function (frames, flush) { // Runde 10: synchroner Mess-Lauf (update + render je 1/60 s), optional mit Rasterisierungs-Flush → ms-Listen
    var u = [], r = [], f = [];
    for (var i = 0; i < (frames | 0); i++) {
      var t0 = performance.now(); realT += 1 / 60; update(1 / 60); var t1 = performance.now(); render(1 / 60); var t2 = performance.now();
      if (flush) { try { ctx.getImageData(0, 0, 1, 1); } catch (e) {} }
      u.push(t1 - t0); r.push(t2 - t1); f.push(performance.now() - t2);
    }
    return { u: u, r: r, f: f };
  },
  pcensus: function () { // Runde 10: Partikel nach Art (Anzahl, Glow-Fläche in Weltpixeln)
    var o = { px: 0, line: 0, ring: 0, ringR: 0, glow: 0, glowA: 0, bigGlow: 0 };
    for (var i = 0; i < PCAP; i++) { var p = parts[i]; if (p.l <= 0) continue; var f = p.l / p.m;
      if (p.t === 0) o.px++; else if (p.t === 1) o.line++; else if (p.t === 2) { o.ring++; o.ringR += round(p.vx); (o.rl || (o.rl = [])).push(p.c + ':' + round(p.vx) + ':' + p.m.toFixed(2) + '@' + round(p.x - P.x) + ',' + round(p.y - P.y)); } else { o.glow++; var r = p.s * (1.2 - f * .4); o.glowA += round(4 * r * r); if (r > 60) o.bigGlow++; } }
    return o;
  },
  perf: function (cmd, flush) { // Runde 10: 'start' (optional mit Rasterisierungs-Flush) / 'stop' → ms je Frame (Mittel, p95)
    function st(a) { if (!a.length) return { avg: 0, p95: 0, max: 0 }; var b = a.slice().sort(function (x, y) { return x - y; }), s0 = 0; for (var i = 0; i < a.length; i++) s0 += a[i]; return { avg: +(s0 / a.length).toFixed(2), p95: +b[floor(b.length * .95)].toFixed(2), max: +b[b.length - 1].toFixed(2) }; }
    if (cmd === 'start') { PF.on = true; PF.flush = !!flush; PF.sec = flush === 'sect'; PF.st = {}; PF.sn = 0; PF.u = []; PF.r = []; PF.f = []; PF.dt = []; return true; }
    var o = { n: PF.u.length, upd: st(PF.u), rnd: st(PF.r), flush: st(PF.f), frame: st(PF.dt), parts: 0, nums: 0, en: en.length, q: typeof QG !== 'undefined' ? QG : null };
    for (var i = 0; i < PCAP; i++) if (parts[i].l > 0) o.parts++;
    for (i = 0; i < NCAP; i++) if (nums[i].l > 0) o.nums++;
    if (PF.sn) { o.sect = {}; for (var k in PF.st) o.sect[k] = +(PF.st[k] / PF.sn).toFixed(2); }
    if (cmd === 'stop') { PF.on = false; PF.sec = false; }
    return o;
  },
  run: function () { return G ? { hurtBy: G.hurtBy, gemsN: G.gemsN, chests: G.chests, hurtN: G.hurtN, eliteKills: G.eliteKills, annN: G.annN, bossKills: G.bossKills, rbN: G.rbN, rbKills: G.rbKills, primeKill: G.primeKill, primeFin: G.primeFin, achRun: G.achRun.slice(), ultUses: G.ultUses } : null; }
};
var dbgSpeed = 1, dbgPickFn = null, dbgFreeze = false, dbgBloom = 1, dbgNoSpawn = false, dbgMgBot = false;

/* ======================= Loop ======================= */
var last = 0;
function frame(now) {
  W.requestAnimationFrame(frame);
  if (!last) last = now;
  var raw = (now - last) / 1000; last = now;
  if (raw > 0) fps = lerp(fps, 1 / max(raw, .001), .05);
  qgWatch(raw);
  var dt = min(.05, max(0, raw));
  realT += dt;
  var t0 = (W.performance && performance.now) ? performance.now() : 0;
  try { for (var ss = 0; ss < dbgSpeed; ss++) update(dt); } catch (e) { if (!frame.err) { frame.err = 1; try { console.error(e); } catch (e2) {} } W.__dbgErr = (W.__dbgErr || 0) + 1; W.__dbgLastErr = String(e && e.stack || e); }
  var t1 = t0 ? performance.now() : 0;
  perfWatch(dt);
  var still = MOB && mode === 'play' && (paused || levelOpen) && mobRendered; // Mobil: unter Pause/Level-up nicht weiterzeichnen (Akku)
  mobRendered = MOB && mode === 'play' && (paused || levelOpen);
  if (!still) try { render(dt); } catch (e) { if (!frame.rerr) { frame.rerr = 1; try { console.error(e); } catch (e2) {} } W.__dbgErr = (W.__dbgErr || 0) + 1; W.__dbgLastErr = String(e && e.stack || e); }
  if (t0) {
    var t2 = performance.now();
    cpuMs = lerp(cpuMs, t2 - t0, .05);
    if (PF.on) { if (PF.flush) { try { ctx.getImageData(0, 0, 1, 1); } catch (e) {} } PF.u.push(t1 - t0); PF.r.push(t2 - t1); PF.f.push(performance.now() - t2); PF.dt.push(raw * 1000); }
  }
}
var cpuMs = 0;
var PF = { on: false, flush: false, u: [], r: [], f: [], dt: [], sec: false, st: {}, sn: 0, lt: 0 }; // Runde 10: Frame-Profiler (nur __dbg.perf)

/*__R3A__*/
/* ======================= Runde 16: 3D-Look (Lost-Ark-Richtung) =======================
   Figuren kommen aus js/look3d.js + js/models3d.js (window.L3): Gegner als vorgebackene Bilder (8 Richtungen), Held + Bosse live.
   Etappe 1: aktiv auf dem Flughafen mit Apu (und im Menü). Andere Maps/Charaktere und Geräte ohne WebGL behalten die Pixel-Grafik.
   Mit ?pixel in der Adresse lässt sich der alte Look erzwingen. */
var R3T = 0, r3Dt = 0, r3Prev = 0, r3Up = 0, r3Baked = false;
var R3AIR = ['drone', 'junkie', 'gem1', 'p_lamp', 'p_cart', 'p_cone', 'p_box', 'p_box2', 'p_barrier', 'p_tug', 'p_seat', 'p_engine', 'dog', 'bag', 'gem2', 'gem3', 'heal', 'magnet', 'core', 'chest', 'bomb', 'snake', 'snakeS', 'tdrone', 'spider', 'cyborg', 'brute', 'ghost', 'koloss', 'android', 'r_gun', 'r_snip', 'turret', 'mech', 'hmech', 'book'];
function r3Can() { return !R3OFF && !!W.L3 && W.L3.ok && W.L3.alive(); }
var r3BkM = '', R3BKX = { karaoke: ['k_drunk', 'k_shot', 'k_mic', 'k_groupie', 'k_stool', 'k_bouncer', 'b_note', 'b_bottle', 'p_drop'], disco: ['d_zombie', 'd_roller', 'd_ball', 'd_influ', 'd_fog', 'd_bouncer', 'p_dfog', 'p_drop'], casino: ['c_chip', 'c_dice', 'c_dealer', 'c_shark', 'c_slot', 'c_vault', 'b_card', 'b_coin', 'p_cfount', 'p_cslot', 'p_drop'] };
function r3MapSet(mp) { var q = {}; (R3BKX[mp] || []).forEach(function (n) { q[n] = 1; }); (R3PKX[mp] || []).forEach(function (p) { q[p[0]] = 1; }); return q; }
function r3BakeMap(mp) { var L = R3BKX[mp], q = r3MapSet(mp), m, n; for (m in R3BKX) if (m !== mp) for (n in r3MapSet(m)) if (!q[n] && W.L3.atlas[n]) delete W.L3.atlas[n]; // Speicher: nur die Figuren der aktuellen Map behalten
  q = {}; if (!L) return; L.forEach(W.L3.want); R3PKX[mp].forEach(function (p) { if (!q[p[0]]) { q[p[0]] = 1; W.L3.want(p[0]); } }); } // Figuren der gewählten Map backen
function r3Sync(dt) {
  var on = r3Can() && true;
  if (on !== R3) { R3 = on; resize(); if (on && !r3Baked) { r3Baked = true; R3AIR.forEach(W.L3.want); ['w_drone', 'w_axe', 'w_nade', 'w_ham', 'w_himham'].forEach(W.L3.want); } }
  r3Dt = paused || levelOpen || evoOpen ? 0 : dt;
  R3T += r3Dt;
  if (on && mode === 'play' && G && G.map !== r3BkM) { r3BkM = G.map; r3BakeMap(G.map); }
  if (on && mode !== 'play' && save.map !== r3BkM && !W.L3.busy()) { r3BkM = save.map; r3BakeMap(save.map); } // schon im Menü vorbereiten
  if (on && W.L3.busy()) W.L3.tick(mode === 'play' && !paused && !levelOpen ? (G.t < 3 ? 14 : 5) : 24);
  if (on) { fx3Step(hitstop > 0 ? r3Dt * .15 : r3Dt); }
}
function r3Hash(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - floor(h); }

/* ---- Texturen (einmal gezeichnet, je Farbe gecacht) ---- */
var TX3 = {};
function tx3(key, w, h, fn) { var c = TX3[key]; if (c) return c; c = mk(w, h); fn(c.getContext('2d'), w, h); return (TX3[key] = c); }
function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
function mixC(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
var SEEDR = 1; function sr() { SEEDR = (SEEDR * 16807) % 2147483647; return SEEDR / 2147483647; }

/* ---- Boden: nasser Asphalt mit Betonplatten, Markierungen und Neon-Spiegelungen ---- */
var R3TW = 384, r3TileC = null, r3TileK = 0;
function r3Noise(n, lo, hi, seed) { // nahtloses Graurauschen
  var c = mk(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data; SEEDR = seed;
  for (var i = 0; i < d.length; i += 4) { var v = lo + (hi - lo) * sr(); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
function r3Tile() {
  var k = MOB || lowQ ? 2 : 3; if (r3TileC && r3TileK === k) return r3TileC;
  var n = R3TW * k, c = mk(n, n), g = c.getContext('2d'), i, j, x, y; r3TileK = k;
  g.fillStyle = '#262a40'; g.fillRect(0, 0, n, n); g.scale(k, k); g.imageSmoothingEnabled = true;
  var U = R3TW, sl = U / 4; SEEDR = 4711;
  for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { var v = sr(); g.globalAlpha = .5; g.fillStyle = v < .5 ? 'rgb(18,19,31)' : 'rgb(34,36,54)'; g.globalAlpha = .1 + .35 * abs(v - .5); g.fillRect(i * sl, j * sl, sl, sl); }
  // Flecken: große, weiche Helligkeitsunterschiede (nahtlos: je 9 Kopien)
  for (i = 0; i < 26; i++) {
    x = sr() * U; y = sr() * U; var r = 26 + sr() * 70, dark = sr() < .55;
    for (var ox = -1; ox < 2; ox++) for (var oy = -1; oy < 2; oy++) { var px = x + ox * U, py = y + oy * U; if (px + r < 0 || px - r > U || py + r < 0 || py - r > U) continue; var gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, dark ? 'rgba(8,7,20,.32)' : i % 3 ? 'rgba(92,100,170,.2)' : i % 2 ? 'rgba(255,60,200,.10)' : 'rgba(0,220,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); }
  }
  // Körnung in zwei Größen
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = .34; g.fillStyle = g.createPattern(r3Noise(128, 60, 200, 99), 'repeat'); g.fillRect(0, 0, n, n);
  g.globalAlpha = .2; var nb = r3Noise(48, 40, 215, 7); g.drawImage(nb, 0, 0, n, n); g.globalCompositeOperation = 'source-over';
  g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1;
  // Kies-Glitzer (nasser Asphalt)
  for (i = 0; i < 900; i++) { var b = sr(); g.fillStyle = b < .6 ? 'rgba(150,170,220,.16)' : b < .8 ? 'rgba(0,240,255,.13)' : 'rgba(255,43,214,.12)'; g.fillRect(sr() * U, sr() * U, .5 + sr() * .5, .4 + sr() * .4); }
  // Fugen: dunkler Spalt + Lichtkante
  for (i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(4,4,10,.85)'; g.fillRect(i * sl - .7, 0, 1.4, U); g.fillRect(0, i * sl - .7, U, 1.4);
    g.fillStyle = 'rgba(140,165,235,.28)'; g.fillRect(i * sl + .8, 0, .5, U); g.fillRect(0, i * sl + .8, U, .5);
  }
  // feine Risse
  g.lineWidth = .5; g.lineCap = 'round';
  for (i = 0; i < 9; i++) { x = 30 + sr() * (U - 60); y = 30 + sr() * (U - 60); var a = sr() * TAU; g.strokeStyle = 'rgba(3,3,8,.75)'; g.beginPath(); g.moveTo(x, y); for (j = 0; j < 7; j++) { a += (sr() - .5) * 1.2; x += cos(a) * 5; y += sin(a) * 5; g.lineTo(x, y); } g.stroke(); }
  return (r3TileC = c);
}
function r3Marks() { // Markierungs-Bilder (Welt-Einheiten × 3)
  return {
    line: tx3('mline', 30, 576, function (g, w, h) { for (var y = 0; y < h; y += 96) { g.fillStyle = 'rgba(255,196,40,.62)'; g.fillRect(8, y + 6, 5, 84); g.fillRect(17, y + 6, 5, 84); } wear(g, w, h, 260); }),
    hold: tx3('mhold', 576, 54, function (g, w, h) { g.fillStyle = 'rgba(255,196,40,.55)'; g.fillRect(0, 2, w, 5); g.fillRect(0, 13, w, 5); for (var x = 0; x < w; x += 48) { g.fillRect(x + 4, 27, 28, 5); g.fillRect(x + 4, 40, 28, 5); } wear(g, w, h, 300); }),
    hatch: tx3('mhatch', 240, 150, function (g, w, h) { g.strokeStyle = 'rgba(235,240,255,.42)'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); g.save(); g.beginPath(); g.rect(5, 5, w - 10, h - 10); g.clip(); for (var x = -h; x < w; x += 26) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.restore(); wear(g, w, h, 260); }),
    arrow: tx3('marrow', 90, 210, function (g, w, h) { g.fillStyle = 'rgba(235,240,255,.45)'; g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 8, 70); g.lineTo(w / 2 + 11, 70); g.lineTo(w / 2 + 11, h - 6); g.lineTo(w / 2 - 11, h - 6); g.lineTo(w / 2 - 11, 70); g.lineTo(8, 70); g.closePath(); g.fill(); wear(g, w, h, 160); }),
    logo: tx3('mlogo', 288, 288, function (g, w, h) { g.translate(w / 2, h / 2); g.strokeStyle = 'rgba(255,43,214,.5)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 128, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(0,240,255,.42)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 113, 0, TAU); g.stroke(); g.save(); g.rotate(PI / 4); g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 6; g.strokeRect(-52, -52, 104, 104); g.restore(); g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '700 46px ' + F3; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('10/24', 0, 2); g.setTransform(1, 0, 0, 1, 0, 0); wear(g, w, h, 420); }),
    oil: tx3('moil', 128, 96, function (g, w, h) { for (var i = 0; i < 9; i++) { var x = 40 + r3Hash(i, 1, 1) * 48, y = 32 + r3Hash(i, 2, 1) * 32, r = 12 + r3Hash(i, 3, 1) * 22, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(3,3,8,.55)'); q.addColorStop(1, 'rgba(3,3,8,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } })
  };
  function wear(g, w, h, n) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; SEEDR = 77; for (var i = 0; i < n; i++) { g.globalAlpha = .25 + sr() * .6; var s = 1 + sr() * 5; g.fillRect(sr() * w, sr() * h, s, s * .6); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
}
function r3Puddle(v) { // Pfütze mit Neon-Spiegelung (3 Formen × 3 Farbpaare)
  return tx3('pud' + v, 300, 168, function (g, w, h) {
    var i, sh = mk(w, h), s = sh.getContext('2d'); s.fillStyle = '#fff';
    for (i = 0; i < 13; i++) { var x = w / 2 + (r3Hash(i, v, 3) - .5) * w * .62, y = h / 2 + (r3Hash(i, v, 4) - .5) * h * .42, r = 16 + r3Hash(i, v, 5) * 26; s.beginPath(); s.ellipse(x, y, r * 1.5, r * .8, 0, 0, TAU); s.fill(); }
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#101a38'); gr.addColorStop(1, '#090c1c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    var P2 = [[[0, 240, 255], [255, 43, 214]], [[255, 43, 214], [255, 150, 40]], [[60, 120, 255], [0, 240, 255]]][v % 3];
    // Spiegelung des Neonhimmels: weicher Farbverlauf, von feinen Wellen durchbrochen
    g.globalCompositeOperation = 'lighter'; var l = g.createLinearGradient(w * .1, 0, w * .9, h); l.addColorStop(0, rgba(P2[0], .05)); l.addColorStop(.45, rgba(P2[0], .2)); l.addColorStop(.62, rgba(P2[1], .2)); l.addColorStop(1, rgba(P2[1], .04)); g.fillStyle = l; g.fillRect(0, 0, w, h);
    for (i = 0; i < 46; i++) { var c = P2[i % 2], ry = r3Hash(i, v, 8) * h, rx = w * (i % 2 ? .62 : .32) + (r3Hash(i, v, 6) - .5) * w * .34, rl = 12 + r3Hash(i, v, 7) * 46, al = .1 + .22 * r3Hash(i, v, 13), q = g.createLinearGradient(rx - rl, 0, rx + rl, 0); q.addColorStop(0, rgba(c, 0)); q.addColorStop(.5, rgba(mixC(c, [255, 255, 255], .25), al)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(rx - rl, ry, rl * 2, 1 + r3Hash(i, v, 14) * 1.6); }
    for (i = 0; i < 22; i++) { g.fillStyle = 'rgba(190,225,255,' + (.03 + .08 * r3Hash(i, v, 9)) + ')'; g.fillRect(r3Hash(i, v, 10) * w, r3Hash(i, v, 11) * h, 10 + r3Hash(i, v, 12) * 46, .9); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(sh, 0, 0); g.globalCompositeOperation = 'source-over';
    // heller Rand: Form versetzt darunter
    g.globalCompositeOperation = 'destination-over'; var ed = sh.getContext('2d'); ed.globalCompositeOperation = 'source-in'; ed.fillStyle = 'rgba(150,185,255,.34)'; ed.fillRect(0, 0, w, h); g.drawImage(sh, 0, 1.6); g.globalCompositeOperation = 'source-over';
  });
}
var R3CELL = 150, r3Props = []; // sichtbare Deko-Figuren dieses Frames {n, x, y, sc}
var R3PK = [['p_cart', .62], ['p_cone', .9], ['p_box', .72], ['p_lamp', 1], ['p_tug', .66], ['p_barrier', .72], ['p_lamp', 1], ['p_box2', .72], ['p_cone', .9], ['p_seat', .72], ['p_engine', .7], ['p_lamp', 1]];
function r3Floor(cx, cy) {
  var T = r3Tile(), M = r3Marks(), i, j, x, y, px = 1 / S;
  ctx.imageSmoothingEnabled = true;
  var x0 = floor(cx / R3TW) * R3TW, y0 = floor(cy / R3TW) * R3TW;
  for (y = y0; y < cy + VH; y += R3TW) for (x = x0; x < cx + VW; x += R3TW) { var a = round((x - cx) * S) / S + cx, b = round((y - cy) * S) / S + cy; ctx.drawImage(T, a, b, R3TW + px, R3TW + px); }
  // Rollweg-Linien im großen Raster
  var LX = 768, LY = 960; ctx.globalAlpha = .9;
  for (x = floor((cx - 10) / LX) * LX + 192; x < cx + VW + 10; x += LX) for (y = floor(cy / 192) * 192; y < cy + VH; y += 192) ctx.drawImage(M.line, x - 5, y, 10, 192);
  for (y = floor((cy - 20) / LY) * LY + 288; y < cy + VH + 20; y += LY) for (x = floor(cx / 192) * 192; x < cx + VW; x += 192) ctx.drawImage(M.hold, x, y - 9, 192, 18);
  // Pistenbefeuerung: grüne Mittellinie, blaue Randlichter – laufende Lichtwelle
  var ph3 = R3T * 1.6, n3 = QG >= .55 ? 1 : 0;
  ctx.globalCompositeOperation = 'lighter';
  for (x = floor((cx - 40) / LX) * LX + 192; x < cx + VW + 40; x += LX) for (y = floor((cy - 20) / 64) * 64 + 32; y < cy + VH + 20; y += 64) for (i = -1; i <= 1; i++) {
    var lx = x + i * 38; if (i && (floor(y / 64) & 1)) continue; if (lx < cx - 14 || lx > cx + VW + 14) continue;
    var w3 = Math.pow(.5 + .5 * sin(y / 64 * .8 - ph3 * 2), 6), ck0 = i ? 'bl' : 'gr'; glowW(COL[ck0] ? ck0 : 'cy', lx, y, i ? 9 : 7, .35 + .5 * w3); if (n3) glowW('wh', lx, y, 2.2, .7);
  }
  for (y = floor((cy - 20) / LY) * LY + 288; y < cy + VH + 20; y += LY) for (x = floor((cx - 20) / 96) * 96 + 48; x < cx + VW + 20; x += 96) { glowW('rd', x, y - 12, 8, .35 + .35 * sin(x * .02 + ph3 * 2)); glowW('wh', x, y - 12, 2, .6); }
  // große, weiche Neonflächen: Widerschein der Werbetafeln
  if (n3) for (i = floor((cx - 150) / 300); i <= floor((cx + VW + 150) / 300); i++) for (j = floor((cy - 120) / 240); j <= floor((cy + VH + 120) / 240); j++) {
    var hq = r3Hash(i, j, 21); ctx.globalAlpha = .1 + .07 * r3Hash(i, j, 22); ctx.drawImage(glowSpr(hq < .4 ? 'mg' : hq < .75 ? 'cy' : 'vi'), (i + r3Hash(i, j, 23)) * 300 - 170, (j + r3Hash(i, j, 24)) * 240 - 115, 340, 230);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  r3Props.length = 0;
  var gx0 = floor((cx - 60) / R3CELL), gx1 = floor((cx + VW + 60) / R3CELL), gy0 = floor((cy - 50) / R3CELL), gy1 = floor((cy + VH + 70) / R3CELL), lights = [];
  for (i = gx0; i <= gx1; i++) for (j = gy0; j <= gy1; j++) {
    var h = r3Hash(i, j, 1), wx = (i + .2 + .6 * r3Hash(i, j, 2)) * R3CELL, wy = (j + .2 + .6 * r3Hash(i, j, 3)) * R3CELL, h4 = r3Hash(i, j, 4);
    ctx.globalAlpha = 1;
    if (h < .26) { ctx.globalAlpha = .7; var pw = 62 + 52 * h4; ctx.drawImage(r3Puddle(floor(h4 * 2.99)), wx - pw / 2, wy - pw * .28, pw, pw * .56); }
    else if (h < .38) ctx.drawImage(M.oil, wx - 26, wy - 20, 52, 40);
    else if (h < .44) ctx.drawImage(M.hatch, wx - 40, wy - 25, 80, 50);
    else if (h < .5) { ctx.save(); ctx.translate(wx, wy); ctx.rotate(floor(h4 * 4) * PI / 2); ctx.drawImage(M.arrow, -13, -30, 26, 60); ctx.restore(); }
    else if (h < .53) ctx.drawImage(M.logo, wx - 46, wy - 46, 92, 92);
    else if (h < .585) { ctx.globalAlpha = .5; ctx.fillStyle = '#ffc830'; ctx.font = '700 22px ' + F3; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(['A7', 'B12', 'C3', 'D24', 'E10', 'GATE 9'][floor(h4 * 5.99)], wx, wy); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; }
    else if (h > .76) { var pk = R3PK[floor(h4 * R3PK.length)]; r3Props.push({ n: pk[0], x: wx, y: wy, sc: pk[1], prop: 1, h: h4 }); if (pk[0] === 'p_lamp') lights.push(wx + 8, wy, h4); }
  }
  ctx.globalAlpha = 1;
  // Lichtpfützen der Laternen (abwechselnd Cyan/Magenta) – geben der Szene Tiefe
  if (QG >= .55) {
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < lights.length; i += 3) { var ck = lights[i + 2] * 7 % 1 < .5 ? 'cy' : 'mg'; ctx.globalAlpha = .3; ctx.drawImage(glowSpr(ck), lights[i] - 86, lights[i + 1] - 56, 172, 112); ctx.globalAlpha = .2; ctx.drawImage(glowSpr('wh'), lights[i] - 30, lights[i + 1] - 18, 60, 36); }
    ctx.globalCompositeOperation = 'source-over';
  }
  fx3Ground();
  ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
}

/* ---- Figuren zeichnen ---- */
var r3L = [], r3Q = [], r3H = null; // r3H: Live-Eintrag des Helden
function r3YSort(a, b) { return a.y - b.y; }
function r3Seen(m, cx, cy, o) { return o.x > cx - m && o.x < cx + VW + m && o.y > cy - m && o.y < cy + VH + m + 14; }
function r3Actors(cx, cy, t) {
  var i, e, x1 = cx + VW, y1 = cy + VH, L = W.L3;
  r3FocusDraw(); ctx.imageSmoothingEnabled = true;
  for (i = 0; i < gems.length; i++) { // Kristalle: ruhig drehend, flach am Boden
    var g = gems[i]; if (g.x < cx - 8 || g.x > x1 + 8 || g.y < cy - 8 || g.y > y1 + 14) continue;
    if (!L.draw(ctx, g.k, g.x, g.y + 4, 0, t * .7 + g.ph * .16, 0, g.k === 'gem1' ? .82 : .9)) dImg(sget(g.k, 0, false, false), g.x, g.y);
  }
  for (i = 0; i < items.length; i++) {
    var it = items[i]; if (!r3Seen(30, cx, cy, it)) continue;
    if (!L.draw(ctx, it.k, it.x, it.y + 6, 0, t * .6, 0, 1.05)) dImg(sget(it.k, 0, false, false), it.x, it.y);
    if (it.fr) worldLabel(it.fr, it.x, it.y - 20, '#ffc21a');
  }
  r3GameProps(t);
  drawList.length = 0;
  for (i = 0; i < en.length; i++) {
    e = en[i]; if (e.dead) continue; var m = e.boss ? 80 : e.big ? 46 : 26;
    if (e.x < cx - m || e.x > x1 + m || e.y < cy - m || e.y > y1 + m + 14) continue;
    drawList.push(e);
  }
  drawList.push(P);
  // Live-Figuren in einem Durchgang rendern (Held + Bosse)
  r3L.length = 0; r3H = null;
  if (!G.dead) r3HeroPrep(t); var hsOn = G.wep.hass && !G.dead && !ult; if (hsOn) shades3Prep(t);
  for (i = 0; i < drawList.length; i++) if (drawList[i].boss) r3BossPrep(drawList[i], t);
  if (fin && fin.prime && !fin.prime.dead && drawList.indexOf(fin.prime) < 0) r3BossPrep(fin.prime, t);
  L.live(r3L);
  r3Q.length = 0;
  for (i = 0; i < r3Props.length; i++) r3Q.push(r3Props[i]);
  for (i = 0; i < drawList.length; i++) r3Q.push(drawList[i]);
  if (hsOn && G.shades) { for (i = 0; i < G.shades.length; i++) r3Q.push(G.shades[i]); for (i = 0; i < G.blades.length; i++) r3Q.push(G.blades[i]); }
  ice3Step();
  r3Q.sort(r3YSort);
  corpses3Draw(true);
  for (i = 0; i < r3Q.length; i++) {
    e = r3Q[i];
    if (e === P) { after3Draw(); drawPlayer(); ctx.imageSmoothingEnabled = true; continue; }
    if (e.prop) { r3Prop(e); continue; }
    if (e.hs3) { shade3(e); continue; } if (e.hb) { blade3(e); continue; }
    if (e.fl && e.v != null && e.l != null && e.h) { ice3One(e); ctx.imageSmoothingEnabled = true; continue; }
    if (e.boss) { r3Boss(e, t); continue; }
    r3Enemy(e, t);
  }
  corpses3Draw(false);
  debris3Draw();
  ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
}
function r3Prop(e) {
  var near = abs(e.x - P.x) < 24 && P.y < e.y && e.y - P.y < 40; // Deko vor dem Spieler wird durchsichtig
  if (near) ctx.globalAlpha = .45;
  W.L3.draw(ctx, e.n, e.x, e.y + 6, 0, 0, 0, e.sc); ctx.globalAlpha = 1;
}
var R3GP = { spk: ['p_kspk', .95, '#ff2bd6'], fogm: ['p_dfog', 1.05, '#3affd0'], fount: ['p_cfount', 1, '#ffd84a'] };
function r3GameProp(p, t) { // Lautsprecher, Nebelmaschine, Münzbrunnen
  var K = R3GP[p.k], rdy = p.cd <= 0 && p.st === 0 && p.fog <= 0 && p.spew <= 0, i, x = p.x + (p.st === 1 ? rr(-1, 1) * 1.6 : 0); if (!K) return;
  if (p.k === 'fogm' && p.fog > 0) for (i = 0; i < 9; i++) { var a = i * .9 + t * .4, r = 34 + 22 * sin(t * .7 + i), z = 34; ctx.globalAlpha = .5 * min(1, p.fog / 1.5); ctx.drawImage(txSmoke(i % 3), p.x + cos(a) * r - z, p.y - 4 + sin(a) * r * .6 - z, z * 2, z * 2); }
  ctx.globalAlpha = 1; if (rdy) { ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock(p.k === 'spk' ? 'mg' : p.k === 'fogm' ? 'te' : 'ye'), p.x, p.y + 3, 25 + 1.5 * sin(t * 4 + p.ph), 0, .7, .6); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1; if (!W.L3.draw(ctx, K[0], x, p.y + 6, 0, 0, 0, K[1])) W.L3.want(K[0]);
  if (rdy && abs(p.x - P.x) < 150 && abs(p.y - P.y) < 110) worldLabel('!', p.x, p.y - 44 - abs(sin(t * 4 + p.ph)) * 2, '#ffe680');
}
function r3GameProps(t) { // rollende Gepäckwagen (Spielobjekte)
  var L = G.props; if (!L) return;
  for (var i = 0; i < L.length; i++) {
    var p = L[i]; if (p.dead || !r3Seen(50, camX, camY, p)) continue;
    if (p.k !== 'cart') { r3GameProp(p, t); continue; }
    var rdy = p.cd <= 0 && p.st === 0;
    if (rdy) { ctx.globalAlpha = .45 + .25 * sin(t * 4 + p.ph); ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 24, 13, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    W.L3.draw(ctx, 'p_cart', p.x, p.y + 6, 0, 0, 0, .66);
    if (rdy && abs(p.x - P.x) < 150 && abs(p.y - P.y) < 110) worldLabel('!', p.x, p.y - 26 - abs(sin(t * 4 + p.ph)) * 2, '#ffe680');
  }
}
var R3DIR = TAU / 8;
var R3HOV = { drone: 1, tdrone: 1, r_gun: 1, ghost: 1, turret: 1, k_mic: 1, d_ball: 1, c_shark: 1 }, R3ST = { k_bouncer: 20, d_bouncer: 20, c_vault: 20, k_shot: 20, k_stool: 16, d_roller: 30, c_dice: 22, c_chip: 18, d_fog: 24, dog: 26, spider: 14, bag: 26, snake: 24, snakeS: 24, bomb: 14, hmech: 26, koloss: 20, brute: 20, mech: 18 };
function r3Enemy(e, t) {
  var L = W.L3, ty = e.type;
  if (!L.has(ty)) { // noch nicht gebacken (oder fremder Typ): Pixel-Figur
    L.want(ty); var sp = sget(ty, floor(t * 7 + e.ph), P.x < e.x, e.fl > 0), k0 = 1.25; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(shadowSpr, e.x - e.r - 1, e.y + e.r - 1, e.r * 2 + 2, 4); ctx.drawImage(sp, e.x - sp.width * k0 / 2, e.y + e.r - sp.height * k0, sp.width * k0, sp.height * k0); ctx.imageSmoothingEnabled = true; return;
  }
  // Laufphase aus der zurückgelegten Strecke, Blickrichtung träge (kein Flackern zwischen zwei Richtungen)
  var mx = e.x - (e.px3 == null ? e.x : e.px3), my = e.y - (e.py3 == null ? e.y : e.py3), md = sqrt(mx * mx + my * my); e.px3 = e.x; e.py3 = e.y;
  if (e.q3 == null) { e.q3 = e.ph * .16; e.yw = round(atan2(P.y - e.y, P.x - e.x) / R3DIR) * R3DIR; }
  if (md > 12) md = 0;
  e.q3 += (R3HOV[ty] ? r3Dt * (ty === 'turret' ? .5 : 1.6) : min(md, 3) / (R3ST[ty] || 17)) + (md < .05 ? r3Dt * .25 : 0);
  var want = ty === 'turret' && e.ls ? e.la : ty === 'r_snip' && e.ls ? e.la : e.js && e.tx != null ? atan2(e.ty - e.y, e.tx - e.x) : atan2(P.y - e.y, P.x - e.x), df = wrapA(want - e.yw);
  if (abs(df) > R3DIR * .68) e.yw = round(want / R3DIR) * R3DIR;
  var h3 = e.h3 ? t - e.h3 : 9, st = h3 < .045 ? 2 : h3 < .17 ? 1 : 0, sc = 1.12, fy = e.y + e.r * .75 + 2 - (e.hz || 0), x = e.x;
  if (h3 < .17) { var kq = 1 - h3 / .17; sc *= 1 + .13 * kq; x += cos(e.ha3 || 0) * 2.4 * kq; fy += sin(e.ha3 || 0) * 1.6 * kq; }
  if (e.small) sc *= .7;
  if (e.hz) { ctx.globalAlpha = .35; ctx.fillStyle = '#04030c'; ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r, e.r, e.r * .45, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (e.elite || e.gob) { // Elite: Goldring am Boden
    var gk = e.gob ? 1.5 : 1.25; sc *= gk; var pr = e.r * 2.1 + sin(t * 6 + e.ph);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .75; ctx.drawImage(glowSpr('ye'), e.x - pr * 1.5, fy - pr * .85, pr * 3, pr * 1.7); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .95; ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(e.x, fy - 1, pr, pr * .6, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (ty === 'ghost') ctx.globalAlpha = max(.1, e.gs === 1 ? 1 - .85 * (1 - e.st / .42) : e.gs === 2 ? .15 + .85 * (1 - e.st / .3) : .82 + .1 * sin(t * 6 + e.ph));
  L.draw(ctx, ty, x, fy, e.yw, e.q3, st, sc);
  ctx.globalAlpha = 1;
}
function r3BossPrep(e, t) {
  var L = W.L3, m = L.model(e.type) || L.model('bjorn' + clamp(e.bi | 0, 0, 4)); if (!m || !m.bones) { e.e3 = null; return; }
  if (e.prime && e.enr && L.defs.bjorn4r) m = L.model('bjorn4r');
  var mx = e.x - (e.px3 == null ? e.x : e.px3), my = e.y - (e.py3 == null ? e.y : e.py3), md = min(4, sqrt(mx * mx + my * my)); e.px3 = e.x; e.py3 = e.y;
  if (e.q3 == null) { e.q3 = 0; e.yw = atan2(P.y - e.y, P.x - e.x); e.mv3 = 0; e.wd3 = 0; e.sl3 = 0; }
  e.q3 += md / 34; e.mv3 = lerp(e.mv3, md > .1 ? 1 : 0, min(1, r3Dt * 9));
  var wy = e.tele > 0 || (e.step && e.step[0] === 'dash') ? e.dir : atan2(P.y - e.y, P.x - e.x); e.yw += wrapA(wy - e.yw) * min(1, r3Dt * 7);
  // Ausholen/Schlag aus dem Boss-Schritt: Vorwarnung = ausholen, danach zuschlagen
  var k = e.step && e.step[0], wind = e.tele > 0 || k === 'charge' || (e.radar && e.radar.t < RADAR_TELE) ? 1 : 0, act = k && k !== 'wait' && k !== 'tele' && k !== 'charge' ? 1 : 0;
  if (e.w3 && !wind) e.sl3 = 1; if (act && !e.a3) e.sl3 = 1; e.w3 = wind; e.a3 = act;
  e.wd3 = lerp(e.wd3, wind, min(1, r3Dt * 8)); e.sl3 = max(0, e.sl3 - r3Dt * 2.2);
  var h3 = e.h3 ? t - e.h3 : 9, E = e.e3 || (e.e3 = {}), k3 = (e.sc || 2) / 2;
  E.m = m; E.b = m.bones({ q: e.q3, t: t, move: e.mv3, wind: e.wd3, slam: e.sl3 > 0 ? sin(PI * min(1, (1 - e.sl3) * 1.6 + .25)) * min(1, e.sl3 * 2) : 0 });
  E.yaw = e.yw; E.px = S * max(1, k3); E.fc = [1, 1, 1]; E.flash = h3 < .05 ? .55 : h3 < .12 ? .2 : 0; E.k3 = k3; r3L.push(E);
}
function r3Boss(e, t) {
  var E = e.e3, fy = e.y + e.r * .85; if (!E || !E.rect) { var s0 = sget(e.type, 0, P.x < e.x, false), w0 = s0.width * (e.sc || 2), h0 = s0.height * (e.sc || 2); ctx.drawImage(s0, e.x - w0 / 2, e.y - h0 / 2, w0, h0); return; }
  ctx.imageSmoothingEnabled = true;
  if (e.split != null) { // Finale: zerteilt
    var s = e.split, a = fin ? fin.pa : 0, sep = easeOut(min(1, s / .8)) * 20 + s * 8, ca = cos(a), sa = sin(a), nx = -sa, ny = ca;
    for (var side = -1; side <= 1; side += 2) {
      ctx.save(); ctx.translate(nx * side * sep + ca * side * sep * .35, ny * side * sep + sa * side * sep * .35); ctx.translate(e.x, e.y); ctx.rotate(side * s * .16); ctx.translate(-e.x, -e.y);
      ctx.beginPath(); ctx.moveTo(e.x - ca * 200, e.y - 8 - sa * 200); ctx.lineTo(e.x + ca * 200, e.y - 8 + sa * 200); ctx.lineTo(e.x + ca * 200 + nx * side * 200, e.y - 8 + sa * 200 + ny * side * 200); ctx.lineTo(e.x - ca * 200 + nx * side * 200, e.y - 8 - sa * 200 + ny * side * 200); ctx.closePath(); ctx.clip();
      W.L3.put(ctx, E, e.x, fy, E.k3); ctx.restore();
    }
    return;
  }
  // Bodenring in Bossfarbe (lesbar im Gedränge)
  var R = e.r * 1.9 + sin(t * 3), en2 = e.enr;
  ctx.globalAlpha = .55; ctx.strokeStyle = en2 ? '#ff2650' : cstr(e.col, 1); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(e.x, fy - 2, R, R * .62, 0, 0, TAU); ctx.stroke();
  var rk = en2 ? 'rd' : e.col, rt = tx3('dash' + rk, 256, 256, function (g) { g.strokeStyle = cstr(rk, 1); g.lineWidth = 7; for (var i = 0; i < 24; i++) { g.beginPath(); g.arc(128, 128, 122, i / 24 * TAU, (i + .45) / 24 * TAU); g.stroke(); } });
  ctx.save(); ctx.translate(e.x, fy - 2); ctx.scale(1, .62); ctx.rotate(t * .45); ctx.globalAlpha = .45; ctx.drawImage(rt, -R * 1.22, -R * 1.22, R * 2.44, R * 2.44); ctx.restore(); ctx.globalAlpha = 1;
  var hq = e.h3 ? t - e.h3 : 9, ox = hq < .1 ? cos(e.ha3 || 0) * 1.6 * (1 - hq / .1) : 0;
  W.L3.put(ctx, E, e.x + ox, fy, E.k3);
}
/* ---- Held ---- */
var r3P = { yaw: 0, run: 0, q: 0, x: null, y: 0, dash: 0, sw: 0, k: '', px: 0, py: 0, gh: [] };
function r3HeroPrep(t) { if (G.char !== 'apu') { r3PrepX(t); return; }
  var L = W.L3, sk = curSkin(), m = L.model(skMdl('apu', sk)), H = r3P, dt = r3Dt; if (!m) return;
  if (H.g !== G) { H.g = G; H.x = null; H.yaw = P.aim || 0; H.run = 0; H.gh.length = 0; }
  var dx = H.x == null ? 0 : P.x - H.x, dy = H.x == null ? 0 : P.y - H.y, md = sqrt(dx * dx + dy * dy); H.x = P.x; H.y = P.y;
  var fast = md > 5 || P.skI > 0 && md > 2.5, spd = dt > 0 ? md / dt : 0;
  H.run = lerp(H.run, (P.mv || spd > 20) && !ult ? 1 : 0, min(1, dt * 14)); H.dash = lerp(H.dash, fast || (ult && ult.idx > 0 && !ult.boom && !ult.back) ? 1 : 0, min(1, dt * (fast ? 40 : 9)));
  H.q += min(md, 4) / 31; H.sw = lerp(H.sw, clamp(wrapA(H.yaw - (H.y0 || H.yaw)) * -6, -1, 1), min(1, dt * 6)); H.y0 = H.yaw;
  var great = katTier() === 3, book = !!G.wep.darm, dag = !!G.wep.hass && !book, bare = !katLv() || book || dag, s = { q: H.q, t: t, run: H.run, dash: H.dash, sw: H.sw, dir: 1 }, o, want = md > .2 && (P.mv || spd > 20) ? atan2(dy, dx) : P.aim, kind = 'kat', fastY = 13, f0;
  if (great) {
    kind = 'great'; s.great = true; o = greatPose();
    if (ult && ult.idx > 0 && !ult.boom && !ult.back) { s.e = 1; s.ba = 0; want = P.aim; }
    else if (o.ph === 5) { s.e = 1; s.up = 1; s.ba = 0; want = P.aim; }
    else if (o.ph) { var ga = G.gs ? (G.gs.a0 + G.gs.a1) / 2 : o.a; want = G.gs && abs(G.gs.a1 - G.gs.a0) > 4.5 ? o.a : ga; s.e = o.ph === 4 ? 1 - o.f : 1; s.dir = o.dir; fastY = 24; }
    if (G.gs && G.gs.spin && o.ph && o.ph < 5) { want = G.gs.a; s.ba = 0; s.e = o.ph === 4 ? 1 - o.f : 1; s.up = o.ph === 1 ? 1.15 * o.f : o.ph === 2 ? lerp(1.15, -.62, min(1, o.f * 2)) : o.ph === 3 ? -.62 : -.62 * (1 - o.f); s.slam = 1; }
  } else if (dag) {
    kind = 'dag'; s.dual = true; s.bare = true; var F = G.hd, fq = F && realT - F.st < .12 ? (realT - F.st) / .12 : 1; s.e = 1; want = P.aim;
    s.ba = F && fq < 1 ? F.dir * (1.5 - 3 * easeOut(fq)) : .55 + .1 * sin(t * 3); if (F && F.k === 2) want = F.a + min(1, F.t / .17) * TAU; if (G.storm && !G.storm.slam) s.up = min(1, G.storm.t / .15);
    fastY = 26;
  } else if (!bare) {
    kind = isKuro() ? 'kuro' : katTier() === 2 ? 'mond' : 'kat';
    if (ult && ult.idx > 0 && !ult.boom && !ult.back) { s.e = 1; s.ba = -.2; want = P.aim; }
    else if (G.kan) { o = katPose(G.kan); s.e = o.e; s.dir = o.dir; if (o.ph && o.ph < 4) { want = G.kan.w ? o.a - o.dir * .5 : (G.kan.a0 + G.kan.a1) / 2; fastY = G.kan.w ? 60 : 30; } }
  } else s.bare = true;
  if (book && G.nova && !G.nova.slam) s.cast = 1; else if (book) s.cast = .55; var RT = skOf('tausch'); if (RT && RT.st.ph === 1 && RT.st.t < .3 && !ult) { want = RT.st.a; fastY = 40; s.cast = max(s.cast || 0, 1 - RT.st.t / .3); }
  if (fin && !fin.killed) { s.pray = great ? 0 : clamp(fin.t * 1.4, 0, 1); s.e = 1; want = P.fl ? 2.2 : .9; }
  else if (ult && !ult.idx) { s.e = max(s.e || 0, .6); s.ba = -.9; want = P.aim; }
  H.yaw += wrapA(want - H.yaw) * min(1, dt * fastY);
  if (s.ba == null && o) s.ba = wrapA(o.a - H.yaw);
  f0 = (P.mv || spd > 20) && md > .15 ? wrapA(atan2(dy, dx) - H.yaw) : null; H.vx = lerp(H.vx == null ? 1 : H.vx, f0 == null ? H.vx || 0 : cos(f0), min(1, dt * 11)); H.vz = lerp(H.vz || 0, f0 == null ? 0 : sin(f0), min(1, dt * 11)); s.vx = H.vx; s.vz = H.vz; // Flugrichtung relativ zum Körper
  var bk = 'blade_' + kind; if (H.bm !== m || H.k !== kind) { H.bm = m; H.k = kind; m.geo.blade = L.model(bk).geo.blade; if (dag) m.geo.blade2 = m.geo.blade; m.buf = null; }
  var E = r3H || {}, b = L.apuBones(m, s), sc = pScale() * (ult && ult.ln && ult.idx && !ult.back ? 1.9 : 1.16); E.m = m; E.b = b; E.yaw = H.yaw; E.px = S * min(1.5, sc); E.sc3 = sc; E.lift = 0; E.fc = [1, 1, 1]; E.flash = P.inv > 0 && P.inv < 1.5 && !ult && !(P.skI > 0) && floor(realT * 14) % 2 ? .35 : 0;
  if (lvViolet()) { E.ra = [.75, .35, 1]; E.rb = [.5, .1, 1]; }
  r3H = E; r3L.push(E);
  // Kopf- und Klingenspitzen-Position in der Welt (für Augen, Licht, Schweif)
  var ms = (m.sc || 1) * sc; H.head = r3Pt(b.head, [2.1, 2.2, .9], H.yaw, ms); H.face = sin(H.yaw) > -.55; H.fy = P.y + 7 - pLift();
  if (b.blade) { var ln = kind === 'great' ? 36 : kind === 'dag' ? 13 : kind === 'mond' ? 26 : 23; H.hand = r3Pt(b.blade, [0, 0, 0], H.yaw, ms); H.tip = r3Pt(b.blade, [ln, 0, 0], H.yaw, ms); } else H.tip = null;
  H.fl = [r3Pt(b.ftR, [-.6, -1.2, 0], H.yaw, ms), r3Pt(b.ftL, [-.6, -1.2, 0], H.yaw, ms)]; H.mdx = lerp(H.mdx || 0, dt > 0 && md < 20 ? dx / dt : 0, min(1, dt * 9)); H.mdy = lerp(H.mdy || 0, dt > 0 && md < 20 ? dy / dt : 0, min(1, dt * 9));
  if (H.dash > .5 && dt > 0 && md > 1.5) { H.gh.unshift({ x: P.x, y: H.fy, t: 0 }); if (H.gh.length > 5) H.gh.length = 5; }
  for (var i = H.gh.length - 1; i >= 0; i--) { H.gh[i].t += dt; if (H.gh[i].t > .22) H.gh.splice(i, 1); }
}
function r3Pt(M4, p, yaw, sc) { // Modellpunkt → Versatz zum Fußpunkt auf dem Bildschirm (Welteinheiten)
  var v = W.L3.kit.mp(M4, p), c = cos(yaw), s = sin(yaw), z = v[0] * s + v[2] * c; return [(v[0] * c - v[2] * s) * sc, (z * W.L3.SE - v[1] * W.L3.CE) * sc];
}
function r3Eye(out) { var H = r3P, h = H.head; if (!h) { out[0] = P.x; out[1] = P.y - 14; return out; } out[0] = P.x + h[0]; out[1] = H.fy + h[1]; return out; }
function r3Player() {
  var E = r3H, H = r3P, L = W.L3; if (!E || !E.rect) return;
  if (!fin) drawAuraBack(auraStage());
  ctx.imageSmoothingEnabled = true;
  // Bodenring: feiner Kreis in Charakterfarbe zeigt immer, wo Apu steht
  var gy = P.y + 5, rr0 = 10.5 * E.sc3, K = kitOf(), vio = lvViolet(), c1 = vio ? 'vi' : K.aura[0];
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .34; ctx.drawImage(glowSpr(c1), P.x - rr0 * 2.1, gy - rr0 * 1.3, rr0 * 4.2, rr0 * 2.6);
  ctx.globalAlpha = .6; ctx.strokeStyle = cstr(c1, 1); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(P.x, gy, rr0, rr0 * .64, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = .9; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(P.x, gy, rr0, rr0 * .64, 0, P.aim - .45, P.aim + .45); ctx.stroke(); // Blickrichtung
  if (G.char === 'apu' && !ult) { // Schweben: sanfte Druckringe am Boden, Lichtfäden ziehen von den Füßen nach
    for (var u = 0; u < 2; u++) { var pq = (realT * .8 + u * .5) % 1; ctx.globalAlpha = .4 * (1 - pq) * min(1, pq * 5); ctx.lineWidth = 1.4 * (1 - pq) + .3; ctx.beginPath(); ctx.ellipse(P.x, gy, rr0 * (.25 + .85 * pq), rr0 * (.16 + .54 * pq), 0, 0, TAU); ctx.stroke();
      var F = H.fl && H.fl[u], sp = sqrt((H.mdx || 0) * (H.mdx || 0) + (H.mdy || 0) * (H.mdy || 0)); if (F) { glowW(c1, P.x + F[0], H.fy + F[1], 5, .5); if (sp > 25) { var tl = min(.24, 26 / sp); for (var n3 = 1; n3 < 6; n3++) glowW(c1, P.x + F[0] - H.mdx * tl * n3 / 6, H.fy + F[1] - H.mdy * tl * n3 / 6 + sin(realT * 14 - n3 + u * 2) * 1.2, 5.4 - n3 * .7, (.42 - n3 * .065) * min(1, sp / 90)); } } } }
  for (var i = H.gh.length - 1; i >= 0; i--) { var g = H.gh[i]; ctx.globalAlpha = .34 * (1 - g.t / .22); L.put(ctx, E, g.x, g.y, E.sc3); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (pLift() > 1) { ctx.globalAlpha = .4; ctx.fillStyle = '#04030c'; ctx.beginPath(); ctx.ellipse(P.x, P.y + 6, 9, 4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (ult && ult.ln && ult.idx && !ult.back) after3Draw();
  L.put(ctx, E, P.x, H.fy, E.sc3); if (G.char !== 'apu') r3PlayerX();
  if (H.face) { eyePos(epv); drawOniEyes(true); drawEyeSmoke(); }
  if (G.wep.darm) { bookPos(bkp); var N = G.nova; W.L3.draw(ctx, 'book', bkp[0], bkp[1] + 6, 0, realT * (G.bk ? 2.6 : .7), 0, N ? 1.7 : 1.05); }
}
function r3Bul(b) { // Gegnergeschoss: dunkler Kern-Rand, weißer Kern, Schweif gegen die Flugrichtung
  var a = atan2(b.vy, b.vx), c = cos(a), s = sin(a), r = b.r + .6; ctx.lineCap = 'round';
  ctx.globalAlpha = .55; ctx.strokeStyle = cstr(b.c, 1); ctx.lineWidth = r * 1.3; ctx.beginPath(); ctx.moveTo(b.x - c * 10, b.y - s * 10); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.globalAlpha = 1; ctx.fillStyle = '#12000e'; ctx.beginPath(); ctx.arc(b.x, b.y, r + 1, 0, TAU); ctx.fill(); ctx.fillStyle = cstr(b.c, 1); ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, r * .55, 0, TAU); ctx.fill();
}
function caseTex(col) { return tx3('case' + col, 132, 120, function (g) {
    function rr2(X, Y, W1, H1, R) { g.beginPath(); g.moveTo(X + R, Y); g.arcTo(X + W1, Y, X + W1, Y + H1, R); g.arcTo(X + W1, Y + H1, X, Y + H1, R); g.arcTo(X, Y + H1, X, Y, R); g.arcTo(X, Y, X + W1, Y, R); g.closePath(); }
    g.lineWidth = 8; g.strokeStyle = '#0a0616'; rr2(46, 10, 40, 30, 8); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c9d2ee'; g.stroke();
    rr2(8, 28, 116, 82, 13); g.fillStyle = '#0a0616'; g.fill(); rr2(12, 32, 108, 74, 10); g.fillStyle = col; g.fill(); var l = g.createLinearGradient(0, 32, 0, 106); l.addColorStop(0, 'rgba(255,255,255,.5)'); l.addColorStop(.3, 'rgba(255,255,255,.06)'); l.addColorStop(1, 'rgba(20,0,50,.55)'); g.fillStyle = l; g.fill();
    g.fillStyle = 'rgba(10,4,26,.4)'; for (var i = 0; i < 5; i++) g.fillRect(26 + i * 18, 36, 4, 66); g.fillStyle = '#e6ecff'; g.fillRect(14, 62, 104, 4); g.fillStyle = '#ffe9a0'; g.fillRect(58, 56, 16, 15); g.fillStyle = '#0a0616'; g.fillRect(64, 61, 4, 6);
  }); }
function r3Case(b, t) { // verlorener Koffer (Mini-Spiel): schwebt im Lichtkegel
  var x = b.x, y = b.y - 6 + sin(t * 4 + b.ph) * 1.5, im = caseTex(b.col);
  ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'lighter'; glowW('ye', b.x, b.y + 4, 17, .4 + .15 * sin(t * 5 + b.ph)); ctx.globalAlpha = .28; ctx.drawImage(txBeam('ye'), x - 12, b.y - 62, 24, 66); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .5; ctx.drawImage(shadowSpr, b.x - 9, b.y + 3, 18, 5); ctx.globalAlpha = 1; ctx.drawImage(im, x - 11, y - 11, 22, 20); ctx.imageSmoothingEnabled = false;
}
function r3Ghost(x, y, al) { // Nachbild des Helden (Dash, Sturmklinge)
  if (!r3H || !r3H.rect) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = clamp(al * .4, 0, .6); W.L3.put(ctx, r3H, x, y + 7, r3H.sc3); ctx.restore();
}
var R3CN = null;
function r3ColN(s) { // CSS-Farbe → Farbkürzel (für die Leuchtstrich-Texturen)
  if (!R3CN) { R3CN = { '#ffffff': 'wh', '#fff': 'wh' }; for (var k in COL) if (!R3CN[cstr(k, 1)]) R3CN[cstr(k, 1)] = k; } return R3CN[s];
}
/* ---- Rojhat's Rache, normaler Angriff: zwei Blutsicheln und ein Richtschlag. Die Sichel jagt der Klinge nach, reißt den Boden auf, Blutklingen brechen heraus ---- */
function sickle3(x, y, R, th, h0, h1, sq, lay) { // Sichel von Winkel h0 (Schweif, spitz) nach h1 (Klinge, dick), Dicke th
  var n = max(6, ceil(abs(h1 - h0) / .12)), i, u, a, P2 = new Path2D(), k; for (i = 0; i <= n; i++) { u = i / n; a = lerp(h0, h1, u); P2[i ? 'lineTo' : 'moveTo'](cos(a) * R, sin(a) * R); }
  for (i = n; i >= 0; i--) { u = i / n; a = lerp(h0, h1, u); k = R - th * lay * Math.pow(u, 1.25) * (1 - Math.pow(u, 14) * .75); P2.lineTo(cos(a) * k, sin(a) * k); } P2.closePath(); return P2;
}
function sickFill(x, y, R, th, tl, hd, f, sq) { // dunkler Leib, blutrote Glut in weichen Lagen, weiße Schneide, Windfasern im Schweif
  if (abs(hd - tl) < .02 || f <= .02) return; var i, k, C = ['rgb(104,0,10)', 'rgb(160,0,12)', 'rgb(225,18,16)', 'rgb(255,86,34)'], L = [1.25, .92, .6, .3], sp = hd - tl; ctx.save(); ctx.translate(x, y); ctx.scale(1, sq);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0c0006'; for (i = 0; i < 3; i++) { ctx.globalAlpha = .3 * min(1, f * 1.4); ctx.fill(sickle3(0, 0, R, th, tl + sp * i * .05, hd, 1, 1.5 - i * .35)); }
  ctx.globalCompositeOperation = 'lighter'; for (i = 0; i < 4; i++) { ctx.globalAlpha = [.5, .5, .55, .6][i] * f; ctx.fillStyle = C[i]; ctx.fill(sickle3(0, 0, R, th, tl + sp * i * .07, hd, 1, L[i])); }
  for (i = 0; i < 11; i++) { k = r3Hash(i, 5, 9); ctx.globalAlpha = (.3 + .5 * r3Hash(i, 2, 4)) * f; ctx.fillStyle = i % 3 ? 'rgb(255,54,40)' : '#ffd0b0'; ctx.fill(sickle3(0, 0, R - th * 1.35 * k, th, tl - sp * .1 * (1 - k) + sp * .4 * r3Hash(i, 7, 1), hd - sp * (.02 + .2 * r3Hash(i, 8, 3)), 1, .02 + .03 * r3Hash(i, 1, 6))); }
  ctx.globalAlpha = f; ctx.fillStyle = '#fff2dc'; ctx.fill(sickle3(0, 0, R * 1.005, th, lerp(tl, hd, .3), hd, 1, .075)); ctx.restore(); ctx.globalAlpha = 1;
}
function rage3(g, o, hx, hy, tx, ty) {
  var tt = g.t - GS_WIND, x = P.x, y = P.y - 3, R = g.rng, i, a, k, sq = .84, D = g.sw + .24; if (tt < 0) { // Ausholen: Glut sammelt sich an der Klinge
    k = 1 + tt / GS_WIND; r3Line(hx, hy, tx, ty, 9 * k, 'rd', .8 * k); glowW('or', tx, ty, 13 * k, .8 * k); return; }
  if (tt > D) return; var q = clamp(tt / g.sw, 0, 1), f = tt < g.sw ? 1 : 1 - (tt - g.sw) / .24;
  if (!g.spin) {
    var e = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), span = g.a1 - g.a0, hd = g.a0 + span * (e + .03 * (1 - f)), tl = g.a0 + span * clamp(Math.pow(max(0, tt - .035) / (D - .035), .8), 0, .97) * .96, th = R * .5 * (.35 + .65 * f);
    if (!g.f3 && q > .35) { g.f3 = 1; var ca = cos(g.a), sa = sin(g.a); for (i = -3; i <= 3; i++) { a = g.a + i * .36; k = R * (.72 + .14 * r3Hash(i, G.gsN, 3)); blood3(x + cos(a) * k, y + 4 + sin(a) * k * sq, 24 + 12 * r3Hash(i, 3, G.gsN) - abs(i) * 2, .42, .02 + (i * g.dir + 3) * .014, a); }
      for (i = -1; i < 2; i++) r3CrackLine(x + ca * R * .42, y + 5 + sa * R * .36, x + cos(g.a + i * .5) * R * (i ? .85 : 1.04), y + 5 + sin(g.a + i * .5) * R * sq * (i ? .85 : 1.04), i ? 2.4 : 3.6, '#ff2650', 1.3); fx3('shock', x + ca * R * .6, y + 4 + sa * R * .5, 0, 14, R * .7, .24, 'rd', .7, { flat: .7 }); debris3Add(x + ca * R * .7, y + sa * R * .6, 10, 210, '#ff3a2a'); for (i = 0; i < 3; i++) fx3('smoke', x + ca * R * .6 + rr(-20, 20), y + sa * R * .5 + rr(-12, 12), rnd() * TAU, 14, 38, .5, 'wh', .5, { n: 1, v: i, vx: -sa * g.dir * 90, vy: ca * g.dir * 60 }); }
    sickFill(x, y, R, th, tl, hd, f, sq);
    if (q < 1) { var bx = x + cos(hd) * R * 1.05, by = y + sin(hd) * R * 1.05 * sq; a = atan2(by - hy, bx - hx); k = sqrt((bx - hx) * (bx - hx) + (by - hy) * (by - hy)); r3Dir(txCut('rd'), hx, hy, a, -k * .06, -15, k * 1.08, 30, 1); r3Dir(txCut('or'), hx, hy, a, 0, -6, k, 12, 1); r3Dir(txSpike('or'), bx, by, a, -20, -20, 40, 40, .9); } // Klinge aus Licht verlängert den Zweihänder
  } else {
    var gx = x + cos(g.a) * 26, gy = y + 5 + sin(g.a) * 20;
    if (q < .45) { k = q / .45; var up = -PI / 2 - (cos(g.a) >= 0 ? .7 : -.7), dw = wrapA(g.a - up); if (abs(dw) < 1) dw = (dw < 0 ? -1 : 1) * 1; var h1 = up + dw * k; sickFill(x, y - 8, R * .72, R * .34, up + dw * max(0, k - .75), h1, 1, 1); r3Dir(txCut('rd'), hx, hy, h1, 0, -13, R * .78, 26, 1); r3Dir(txCut('or'), hx, hy, h1, 0, -5, R * .72, 10, 1); return; } // Überkopf herunter
    if (!g.f3) { g.f3 = 1; // Richtschlag: Kreuz aus Rissen, Klingenkranz, rote Entladung
      r3Shock(gx, gy, R * 1.1, 'rd', .42); r3Shock(gx, gy, R * .7, 'or', .3); r3Pillar(gx, gy, 18, 'rd', .24); fx3('spike', gx, gy - 4, g.a, 24, R * .7, .18, 'or', .8, { must: 1 }); fx3('scorch', gx, gy, 0, R * .5, R * .52, 2, 'wh', .9, { g: 1, n: 1, flat: .7 });
      for (i = 0; i < 4; i++) { a = g.a + i * PI / 2; k = R * (i ? i === 2 ? .8 : .86 : 1.25); r3CrackLine(gx, gy, gx + cos(a) * k, gy + sin(a) * k * sq, 6, '#ff2650', 1.7); r3Rift(gx + cos(a) * 12, gy + sin(a) * 10, gx + cos(a) * k, gy + sin(a) * k * sq, 13, 'rd', 'or', .4); }
      for (i = 0; i < 16; i++) { a = g.a + (i + .5) / 16 * TAU; k = R * (i % 2 ? .9 : .56); blood3(gx + cos(a) * k, gy + sin(a) * k * sq, i % 2 ? 38 : 28, .55, k / R * .13, a); }
      zapBurst(gx, gy - 2, R * .95, 6, 'rd', 3.4, .3, sq); debris3Add(gx, gy, 24, 280, '#ff3a2a'); for (i = 0; i < 6; i++) { a = i / 6 * TAU; fx3('smoke', gx + cos(a) * 30, gy + sin(a) * 22, a, 18, 54, .7, 'wh', .55, { n: 1, v: i % 3, vx: cos(a) * 130, vy: sin(a) * 90 }); } }
    r3Flat(txShock('rd'), gx, gy, R * (.5 + .7 * easeOut(clamp((tt - g.sw * .45) / .28, 0, 1))), g.a, .8 * f, sq); glowW('or', gx, gy, 46, .8 * f);
  }
}
function blood3(x, y, h, d, dl, a) { ice3(x, y, h, d, dl); var c = ICE3[ICE3.length - 1]; c.c = 'rd'; c.rz = cos(a) * .42; } // Blutklinge bricht aus dem Boden, nach außen geneigt
function drawGreat3() { // Zweihänder: riesige Sichel, Glutklinge, Aura-Farm-Licht
  var o = greatPose(), H = r3P, g = G.gs, A = G.aura, t = realT, i, L = greatInfo().len, hx, hy, tx, ty; if (!H.tip) return;
  hx = P.x + H.hand[0]; hy = H.fy + H.hand[1]; tx = P.x + H.tip[0]; ty = H.fy + H.tip[1];
  r3Line(hx, hy, tx + (tx - hx) * .08, ty + (ty - hy) * .08, 5 + sin(t * 7), 'rd', .3 + .1 * sin(t * 6));
  if (g) rage3(g, o, hx, hy, tx, ty);
  if (A && !A.slam) {
    var k = min(1, A.t / AURA_UP), w = lerp(8, 46, easeOut(k)) * (.92 + .08 * sin(t * 40)), top = camY - 10, h = P.y - 24 - pLift() - top;
    ctx.globalAlpha = .75 * k; ctx.drawImage(txBeam('rd'), P.x - w * 1.5, top, w * 3, h); ctx.globalAlpha = k; ctx.drawImage(txBeam('au'), P.x - w * .55, top, w * 1.1, h); glowAt('ye', P.x, P.y - 44, 60 * k, .6 * k); r3Line(hx, hy, tx, ty, 11, 'au', k);
  } else if (A) {
    var p = (A.t - A.ts) / .6; if (!A.fx3) { A.fx3 = 1; r3Shock(A.x, A.y, A.R * 1.08, 'au', .5); r3Shock(A.x, A.y, A.R * .85, 'rd', .6, .07); r3Shock(A.x, A.y, A.R * .5, 'wh', .3); fx3('spike', A.x, A.y - 4, .2, 40, A.R * .8, .22, 'au', 1, { must: 1 }); for (i = 0; i < 8; i++) { var a = i / 8 * TAU; fx3('fire', A.x + cos(a) * A.R * .35, A.y + sin(a) * A.R * .3, a, 14, 40, .5, i % 2 ? 'rd' : 'or', .9, { dl: .03 + i * .01, v: i % 3, vy: -20 }); } fx3('scorch', A.x, A.y, 0, A.R * .7, A.R * .74, 4, 'wh', .95, { g: 1, n: 1, flat: .75, must: 1 }); debris3Add(A.x, A.y, 34, 260, '#ff5a3a'); groundCrack(A.x, A.y, A.R * .8, 12, cstr('rd', 1)); }
    var hp = max(0, 1 - p * 2.2); if (hp > 0) { ctx.globalAlpha = hp; ctx.drawImage(txBeam('au'), A.x - 58 * hp, camY - 10, 116 * hp, A.y - camY + 10); }
  }
  ctx.globalAlpha = 1;
}
var R3POR = {};
function r3Por(id, w, h, pose) { // 3D-Porträt (Menü, Cut-in); null, solange nicht möglich
  var L = W.L3, k = id + w + 'x' + h + pose, m, s, c; if (R3POR[k]) return R3POR[k]; if (!r3Can() || !L.defs[id] || !(m = L.model(id))) return null;
  if (!/^apu/.test(id)) { c = r3PorX(id, m, w, h, pose); if (c) R3POR[k] = c; return c; }
  if (!m.geo.blade) { m.geo.blade = L.model('blade_kat').geo.blade; m.buf = null; }
  s = pose === 'back' ? { q: .1, t: 1.2, run: 0, dash: 0, sw: .3, dir: 1, e: 1, ba: -.7 } : pose === 'cut' ? { q: .2, t: .7, run: .5, dash: .6, sw: .4, dir: 1, e: 1, ba: -1.1 } : { q: .1, t: .4, run: 0, dash: 0, sw: .2, dir: 1, e: 1, ba: .9 };
  try { c = L.shot(id, w, h, pose === 'cut' ? { b: L.apuBones(m, s), yaw: .75, el: .2, bw: 26, bh: 26 * h / w, fy: 1.18, out: .13, noShadow: true, ra: [.1, 1, 1], rb: [.8, .14, .7] } : { b: L.apuBones(m, s), yaw: pose === 'back' ? -2.2 : 1.15, el: .38, bw: 22, bh: 22 * h / w, fy: .93, out: .17, noShadow: true, ra: [.1, 1, 1], rb: [.8, .14, .7] }); } catch (e) { return null; }
  if (c) R3POR[k] = c; return c;
}
var R3MH = {}; // großer Apu rechts im Startbildschirm
function r3MenuHero(cx, cy) {
  if (save.char !== 'apu' && r3MenuX(cx, cy)) return;
  var L = W.L3, m = L.model(skMdl('apu', selSkin('apu'))); if (!m) return;
  if (R3MH.m !== m) { R3MH.m = m; m.geo.blade = L.model('blade_kat').geo.blade; m.buf = null; }
  var t = realT, k = VH / 46, cyc = t % 9, e = cyc > 6.2 ? 1 : 0, sw = cyc > 6.2 && cyc < 6.55 ? easeOut((cyc - 6.2) / .35) : 1, x = cx + VW * .73, y = cy + VH * .82, i;
  R3MH.b = L.apuBones(m, { q: 0, t: t * .7, run: 0, dash: 0, sw: .35 + .15 * sin(t * .8), dir: 1, e: 1, ba: e ? 1.5 - 2.6 * sw : -.9 + .06 * sin(t * 1.4) }); R3MH.yaw = 1.05 + .06 * sin(t * .5); R3MH.px = S * k; R3MH.bw = m.bw; R3MH.bh = m.bh; R3MH.ra = [.1, 1, 1]; R3MH.rb = [.8, .14, .7]; R3MH.noShadow = false; R3MH.out = .17;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.drawImage(glowSpr('mg'), x - VH * .62, y - VH * .85, VH * 1.24, VH * 1.1); ctx.globalAlpha = .4; ctx.drawImage(glowSpr('cy'), x - VH * .45, y - VH * .2, VH * .9, VH * .42);
  ctx.globalAlpha = .55; ctx.lineWidth = 1.2; for (i = 0; i < 3; i++) { ctx.strokeStyle = cstr(i & 1 ? 'mg' : 'cy', 1); ctx.beginPath(); ctx.ellipse(x, y, VH * (.2 + i * .07), VH * (.13 + i * .046), 0, t * (.3 + i * .15) * (i & 1 ? -1 : 1), t * (.3 + i * .15) * (i & 1 ? -1 : 1) + 4.6); ctx.stroke(); }
  if (e && cyc < 6.75) { var q = min(1, (cyc - 6.2) / .28), f = 1 - max(0, (cyc - 6.45) / .3), R = VH * .5; ctx.save(); ctx.translate(x, y - VH * .3); ctx.scale(1, .72); ctx.rotate(2.2 - 3.4 * easeOut(q)); ctx.scale(1, -1); ctx.globalAlpha = f; ctx.drawImage(txSlash('cy', 2), -R, -R, R * 2, R * 2); ctx.restore(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; L.live([R3MH]); L.put(ctx, R3MH, x, y, k);
}
function r3Menu(cx, cy) { // Menü-Hintergrund: Flughafen bei Nacht mit patrouillierenden Drohnen
  ctx.imageSmoothingEnabled = true; var i, L = W.L3;
  r3Props.sort(r3YSort); for (i = 0; i < r3Props.length; i++) L.draw(ctx, r3Props[i].n, r3Props[i].x, r3Props[i].y + 6, 0, 0, 0, r3Props[i].sc);
  var D3 = [];
  for (i = 0; i < 9; i++) { var sp = 15 + i * 3, x = cx + ((i * 97 + realT * sp) % (VW + 60)) - 30, y = cy + 34 + ((i * 53) % max(60, VH - 60)) + sin(realT * .6 + i * 1.7) * 7; D3.push({ n: i % 3 ? 'drone' : 'tdrone', x: x, y: y, i: i }); }
  D3.sort(r3YSort);
  for (i = 0; i < D3.length; i++) L.draw(ctx, D3[i].n, D3[i].x, D3[i].y + 6, .25, realT * 1.6 + D3[i].i, 0, 1.15);
  if (curScreen === 'scr-main' && CSSW >= 900 && CSSH > 500) r3MenuHero(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  for (i = 0; i < D3.length; i++) glowAt(D3[i].n === 'drone' ? 'cy' : 'mg', D3[i].x + 3, D3[i].y - 4, 16, .3);
  drawParticlesLight();
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}

/* ---- Effekt-Texturen ---- */
var SL3 = [1.15, 1.9, 2.9, 5.2];
function txSlash(c, si, dk) { // Klingensichel: Vorderkante bei Winkel 0, Schweif läuft gegen den Uhrzeiger spitz aus; weiche Lagen und lange Windfasern
  return tx3('sl' + c + si + (dk ? 'd' : ''), 384, 384, function (g) {
    var C = COL[c] || COL.wh, W1 = [255, 255, 255], sp = SL3[si], i, k, R = 177, th = R * .6; g.translate(192, 192); SEEDR = 31 + si * 7; function S(r, t0, a0, a1, l) { g.fill(sickle3(0, 0, r, t0, a0, a1, 1, l)); }
    if (dk) { g.fillStyle = '#08000a'; for (i = 0; i < 8; i++) { g.globalAlpha = .26; S(R, th, -sp * (1 - i * .07), 0, 1.1 - i * .11); } return; }
    g.globalCompositeOperation = 'lighter'; for (i = 0; i < 9; i++) { g.globalAlpha = .05 + i * .008; g.fillStyle = rgba(mixC(C, W1, i > 6 ? .2 : 0), 1); S(R, th, -sp * (1 - i * .075), 0, 1 - i * .108); }
    for (i = 0; i < 40; i++) { var q = sr(), r = R - th * .98 * (1 - Math.pow(q, .6)), s0 = -sp * (.4 + .6 * sr()) * (.55 + .45 * q), s1 = -.01 - sr() * .16 * sp, wh = sr() < .35, w = .012 + sr() * .034; g.fillStyle = wh ? '#ffffff' : rgba(mixC(C, W1, .25), 1); for (k = 0; k < 2; k++) { g.globalAlpha = (wh ? .1 : .2) * (.45 + .55 * q); S(r, th, s0 * (1 - k * .35), s1, w * (1 - k * .3)); } }
    for (i = 0; i < 4; i++) { g.globalAlpha = [.3, .35, .5, .9][i]; g.fillStyle = i < 2 ? rgba(C, 1) : '#ffffff'; S(R, th, -sp * [.95, .85, .7, .5][i], 0, [.12, .075, .036, .018][i]); }
  });
}
function txMoon(c, dk) { // fliegende Klingenwelle (nach rechts): scharfe Schneide, glühender Körper, zerfasernder Schweif
  return tx3('mo' + c + (dk ? 'd' : ''), 256, 256, function (g) {
    var C = COL[c] || COL.wh, W1 = [255, 255, 255], i, sp = 1.42, cx = 118, r = 122; if (!dk) g.globalCompositeOperation = 'lighter'; SEEDR = 77;
    function cres(off, th, col, a, rr0) { var R0 = rr0 || r, ax = cx + R0 * cos(sp) - off * .2, ay = R0 * sin(sp); g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.moveTo(ax, 128 - ay); g.quadraticCurveTo(cx + R0 * .86 - off, 128 - ay * .72, cx + R0 - off, 128); g.quadraticCurveTo(cx + R0 * .86 - off, 128 + ay * .72, ax, 128 + ay); g.quadraticCurveTo(cx + R0 * .74 - off - th, 128 + ay * .5, cx + R0 - off - th, 128); g.quadraticCurveTo(cx + R0 * .74 - off - th, 128 - ay * .5, ax, 128 - ay); g.closePath(); g.fill(); }
    if (dk) { for (i = 0; i < 5; i++) cres(4 + i * 5, 34 + i * 14, '#08000e', .45); return; }
    for (i = 0; i < 26; i++) { // Schweif: lange, spitze Fasern hinter der Schneide
      var y = (sr() * 2 - 1), yy = 128 + y * 112, xe = cx + sqrt(max(0, 1 - y * y * .92)) * r - 12, L = (26 + sr() * 82) * (1 - y * y * .6), h = 1 + sr() * 4.5, l = g.createLinearGradient(xe - L, 0, xe, 0); l.addColorStop(0, rgba(C, 0)); l.addColorStop(1, rgba(mixC(C, W1, sr() * .45), .5));
      g.globalAlpha = .75; g.fillStyle = l; g.beginPath(); g.moveTo(xe, yy - h); g.quadraticCurveTo(xe - L * .5, yy - h * .3 + y * 5, xe - L, yy + y * 8); g.quadraticCurveTo(xe - L * .5, yy + h * .6 + y * 5, xe, yy + h); g.closePath(); g.fill();
    }
    for (i = 0; i < 6; i++) cres(0, 13 + i * 7, rgba(C, 1), .17 - i * .015);
    cres(1, 11, rgba(mixC(C, W1, .45), 1), .7); cres(0, 5.5, '#ffffff', 1);
  });
}
function txCut(c) { // gerader Schnitt / Leuchtspur: beidseitig spitz
  return tx3('cut' + c, 256, 32, function (g) {
    var C = COL[c] || COL.wh, i; g.globalCompositeOperation = 'lighter';
    for (i = 0; i < 7; i++) { var h = 15 * (1 - i / 7) + .7; g.globalAlpha = i === 6 ? 1 : .2; g.fillStyle = i > 4 ? '#ffffff' : rgba(mixC(C, [255, 255, 255], i * .12), 1); g.beginPath(); g.moveTo(2 + i * 3, 16); g.quadraticCurveTo(150, 16 - h, 254 - i * 3, 16); g.quadraticCurveTo(150, 16 + h, 2 + i * 3, 16); g.fill(); }
  });
}
function txSpike(c) { // Aufprallstern
  return tx3('spk' + c, 160, 160, function (g) {
    var C = COL[c] || COL.wh, i; g.translate(80, 80); g.globalCompositeOperation = 'lighter'; SEEDR = 19;
    var q = g.createRadialGradient(0, 0, 0, 0, 0, 46); q.addColorStop(0, '#ffffff'); q.addColorStop(.3, rgba(mixC(C, [255, 255, 255], .5), .7)); q.addColorStop(1, rgba(C, 0)); g.fillStyle = q; g.fillRect(-80, -80, 160, 160);
    for (i = 0; i < 14; i++) { var a = i / 14 * TAU + sr() * .3, L = (i % 7 === 0 ? 78 : i % 2 ? 26 : 48) * (.75 + .3 * sr()), w = i % 7 === 0 ? 5 : 3; g.save(); g.rotate(a); g.globalAlpha = .9; g.fillStyle = i % 7 === 0 ? '#ffffff' : rgba(mixC(C, [255, 255, 255], .45), 1); g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); g.restore(); }
  });
}
function txSpray(c) { // Funkenfächer in Schlagrichtung (nach rechts)
  return tx3('spr' + c, 192, 192, function (g) {
    var C = COL[c] || COL.wh, i; g.translate(8, 96); g.globalCompositeOperation = 'lighter'; SEEDR = 55;
    for (i = 0; i < 34; i++) { var a = (sr() + sr() - 1) * .85, r0 = 6 + sr() * 40, L = 30 + sr() * 105 * (1 - abs(a) * .5), w = .8 + sr() * 2.4; g.save(); g.rotate(a); var l = g.createLinearGradient(r0, 0, r0 + L, 0); l.addColorStop(0, rgba(C, 0)); l.addColorStop(.65, rgba(mixC(C, [255, 255, 255], .2), .8)); l.addColorStop(1, '#ffffff'); g.fillStyle = l; g.beginPath(); g.moveTo(r0, 0); g.lineTo(r0 + L * .8, -w); g.lineTo(r0 + L, 0); g.lineTo(r0 + L * .8, w); g.closePath(); g.fill(); g.restore(); }
  });
}
function txShock(c) { // Druckwelle
  return tx3('sho' + c, 256, 256, function (g) {
    var C = COL[c] || COL.wh, i; g.translate(128, 128); g.globalCompositeOperation = 'lighter'; SEEDR = 88;
    var q = g.createRadialGradient(0, 0, 60, 0, 0, 126); q.addColorStop(0, rgba(C, 0)); q.addColorStop(.72, rgba(C, .16)); q.addColorStop(.9, rgba(mixC(C, [255, 255, 255], .3), .75)); q.addColorStop(.94, 'rgba(255,255,255,.95)'); q.addColorStop(.97, rgba(C, .5)); q.addColorStop(1, rgba(C, 0)); g.fillStyle = q; g.fillRect(-128, -128, 256, 256);
    for (i = 0; i < 60; i++) { var a = sr() * TAU, r1 = 116 - sr() * 6, L = 10 + sr() * 46; g.globalAlpha = .1 + .3 * sr(); g.strokeStyle = rgba(mixC(C, [255, 255, 255], .4), 1); g.lineWidth = .6 + sr() * 1.6; g.beginPath(); g.moveTo(cos(a) * r1, sin(a) * r1); g.lineTo(cos(a) * (r1 - L), sin(a) * (r1 - L)); g.stroke(); }
  });
}
function txFire(c, v) { // Explosionsball
  return tx3('fir' + c + v, 128, 128, function (g) {
    var C = COL[c] || COL.wh, i; g.translate(64, 64); g.globalCompositeOperation = 'lighter'; SEEDR = 300 + v * 17;
    for (i = 0; i < 22; i++) { var a = sr() * TAU, d = sr() * 34, r = 10 + sr() * 20, x = cos(a) * d, y = sin(a) * d, k = 1 - d / 40, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(mixC(C, [255, 250, 220], k * .9), .5)); q.addColorStop(.6, rgba(C, .22)); q.addColorStop(1, rgba(C, 0)); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); }
  });
}
function txSmoke(v) { return tx3('smo' + v, 96, 96, function (g) { g.translate(48, 48); SEEDR = 900 + v * 13; for (var i = 0; i < 16; i++) { var a = sr() * TAU, d = sr() * 22, r = 10 + sr() * 14, x = cos(a) * d, y = sin(a) * d, l = 40 + 40 * sr(), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(' + (l | 0) + ',' + (l * .9 | 0) + ',' + (l * 1.35 | 0) + ',.34)'); q.addColorStop(1, 'rgba(30,26,46,0)'); g.fillStyle = q; g.fillRect(-48, -48, 96, 96); } }); }
function txScorch() { return tx3('sco', 160, 160, function (g) { g.translate(80, 80); SEEDR = 61; var q = g.createRadialGradient(0, 0, 0, 0, 0, 62); q.addColorStop(0, 'rgba(2,1,6,.85)'); q.addColorStop(.6, 'rgba(4,2,10,.5)'); q.addColorStop(1, 'rgba(4,2,10,0)'); g.fillStyle = q; g.fillRect(-80, -80, 160, 160); g.fillStyle = 'rgba(2,1,6,.5)'; for (var i = 0; i < 26; i++) { var a = sr() * TAU, L = 40 + sr() * 38; g.save(); g.rotate(a); g.beginPath(); g.moveTo(12, -4); g.lineTo(L, 0); g.lineTo(12, 4); g.fill(); g.restore(); } }); }
function txBeam(c) { return tx3('bea' + c, 64, 4, function (g) { var C = COL[c] || COL.wh, l = g.createLinearGradient(0, 0, 64, 0); l.addColorStop(0, rgba(C, 0)); l.addColorStop(.3, rgba(C, .35)); l.addColorStop(.42, rgba(mixC(C, [255, 255, 255], .4), .9)); l.addColorStop(.5, '#ffffff'); l.addColorStop(.58, rgba(mixC(C, [255, 255, 255], .4), .9)); l.addColorStop(.7, rgba(C, .35)); l.addColorStop(1, rgba(C, 0)); g.fillStyle = l; g.fillRect(0, 0, 64, 4); }); }

/* ---- Effekt-Pool: kurze, kräftige Bilder statt vieler Partikel ---- */
var FX3 = [], FX3CAP = 150, r3HitN = 0, r3HitF = 0, corpses3 = [], debris3 = [], r3Sh = { t: 0, d: 0, m: 0 };
function fx3(k, x, y, a, s0, s1, d, c, al, opt) {
  if (FX3.length >= FX3CAP * max(.4, QG)) { if (!opt || !opt.must) return null; FX3.shift(); }
  var f = { k: k, x: x, y: y, a: a || 0, s0: s0, s1: s1, t: opt && opt.dl ? -opt.dl : 0, d: d, c: c, al: al == null ? 1 : al, fl: opt && opt.flat || 1, g: opt && opt.g ? 1 : 0, n: opt && opt.n ? 1 : 0, vx: opt && opt.vx || 0, vy: opt && opt.vy || 0, vr: opt && opt.vr || 0, v: opt && opt.v || 0 };
  FX3.push(f); return f;
}
function fx3Img(f) {
  switch (f.k) { case 'cut': return txCut(f.c); case 'spike': return txSpike(f.c); case 'spray': return txSpray(f.c); case 'shock': return txShock(f.c); case 'fire': return txFire(f.c, f.v); case 'smoke': return txSmoke(f.v); case 'scorch': return txScorch(); case 'moon': return txMoon(f.c); case 'ringfire': return txRingFire(f.c); case 'runes': return txRunes(f.c); case 'gash': return txGash(f.c, f.v); case 'pillar': return txBeam(f.c); }
  return glowSpr(f.c);
}
function fx3One(f) {
  if (W.__noFx && W.__noFx.indexOf(f.k) >= 0) return;
  if (f.t < 0) return; var p = f.t / f.d, s = lerp(f.s0, f.s1, 1 - (1 - p) * (1 - p)), im = fx3Img(f), al = f.al * (f.k === 'smoke' || f.k === 'scorch' ? (p < .15 ? p / .15 : 1 - (p - .15) / .85) : f.k === 'shock' ? (1 - p) * (1 - p * .4) : 1 - p * p);
  if (al <= .01 || f.x + s < camX || f.x - s > camX + VW || f.k !== 'pillar' && (f.y + s < camY || f.y - s > camY + VH)) return;
  ctx.globalAlpha = min(1, al);
  if (f.k === 'pillar') { ctx.drawImage(im, f.x - s, camY - 10, s * 2, f.y - camY + 12); return; }
  if (f.k === 'cut') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); var h = s * .16 * (1 - p * .8) + .6; ctx.drawImage(im, -s, -h, s * 2, h * 2); ctx.restore(); return; }
  if (f.k === 'spray') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.drawImage(im, -s * .08, -s, s * 2, s * 2); ctx.restore(); return; }
  if (f.a) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.drawImage(im, -s, -s * f.fl, s * 2, s * 2 * f.fl); ctx.restore(); }
  else ctx.drawImage(im, f.x - s, f.y - s * f.fl, s * 2, s * 2 * f.fl);
}
function fx3Step(dt) {
  fx17Step(dt); r3HitN = 0; var i, f, c, b; if (ult) for (i = bolts.length - 1; i >= 0; i--) { bolts[i].l -= dt; if (bolts[i].l <= 0) bolts.splice(i, 1); }
  for (i = FX3.length - 1; i >= 0; i--) { f = FX3[i]; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.vr * dt; if (f.t >= f.d) { FX3[i] = FX3[FX3.length - 1]; FX3.pop(); } }
  for (i = corpses3.length - 1; i >= 0; i--) {
    c = corpses3[i]; c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 520 * dt; c.rot += c.vr * dt;
    if (c.z <= 0 && c.vz < 0) { c.z = 0; if (!c.b) { c.b = 1; c.vz *= -.32; c.vx *= .45; c.vy *= .45; c.vr *= .3; if (c.big) { fx3('smoke', c.x, c.y, 0, 8, 26, .5, 'wh', .6, { n: 1, v: 1 }); debris3Add(c.x, c.y, 5, 90, null); } } else { c.vz = 0; c.vx *= 1 - min(1, dt * 9); c.vy *= 1 - min(1, dt * 9); c.vr *= 1 - min(1, dt * 12); } }
    if (c.t >= c.d) { corpses3[i] = corpses3[corpses3.length - 1]; corpses3.pop(); }
  }
  for (i = debris3.length - 1; i >= 0; i--) {
    b = debris3[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 560 * dt; b.r += b.vr * dt;
    if (b.z < 0) { b.z = 0; b.vz *= -.4; b.vx *= .5; b.vy *= .5; b.vr *= .5; if (abs(b.vz) < 22) { b.vz = 0; b.vx = b.vy = b.vr = 0; } }
    if (b.t >= b.d) { debris3[i] = debris3[debris3.length - 1]; debris3.pop(); }
  }
  if (r3Sh.t > 0) r3Sh.t = max(0, r3Sh.t - r3Dt);
}
function fx3Ground() { for (var i = 0; i < FX3.length; i++) if (FX3[i].g) { if (!FX3[i].n) ctx.globalCompositeOperation = 'lighter'; fx3One(FX3[i]); ctx.globalCompositeOperation = 'source-over'; } ctx.globalAlpha = 1; }
function fx3Dark() { ctx.imageSmoothingEnabled = true; rift3Dark(); for (var i = 0; i < FX3.length; i++) if (!FX3[i].g && FX3[i].n) fx3One(FX3[i]); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; }
function fx3Light() { rift3Light(); for (var i = 0; i < FX3.length; i++) if (!FX3[i].g && !FX3[i].n) fx3One(FX3[i]); ctx.globalAlpha = 1; }
function r3Shake(m, d) { if (m >= r3Sh.m * (r3Sh.d ? r3Sh.t / r3Sh.d : 0)) { r3Sh.m = m; r3Sh.d = r3Sh.t = d; } }
/* Trümmer: kleine Boden-/Metallsplitter */
var DEBC = ['#2b2e44', '#3c4060', '#1c1e2e'];
function debris3Add(x, y, n, v, c) {
  n = round(n * max(.35, QG)); var cap = MOB ? 60 : 150;
  for (var i = 0; i < n && debris3.length < cap; i++) { var a = rnd() * TAU, s = v * rr(.3, 1); debris3.push({ x: x, y: y, z: rr(1, 6), vx: cos(a) * s, vy: sin(a) * s * .75, vz: rr(70, 210) * (v > 150 ? 1.2 : 1), r: rnd() * TAU, vr: rr(-16, 16), s: rr(.9, v > 150 ? 3.6 : 2.4), t: 0, d: rr(.7, 1.3), c: c && rnd() < .45 ? c : pick(DEBC) }); }
}
function debris3Draw() {
  if (!debris3.length) return;
  for (var i = 0; i < debris3.length; i++) {
    var b = debris3[i], a = min(1, (b.d - b.t) * 4), c = cos(b.r) * b.s, s = sin(b.r) * b.s, y = b.y - b.z * .8; if (b.x < camX - 5 || b.x > camX + VW + 5 || y < camY - 5 || y > camY + VH + 5) continue;
    if (b.z > 1.5) { ctx.globalAlpha = .3 * a; ctx.fillStyle = '#03020a'; ctx.fillRect(b.x - b.s * .7, b.y - .4, b.s * 1.4, .9); }
    ctx.globalAlpha = a; ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(b.x + c, y + s); ctx.lineTo(b.x - s * .7, y + c * .7); ctx.lineTo(b.x - c, y - s * .6); ctx.lineTo(b.x + s * .8, y - c * .8); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = a * .55; ctx.strokeStyle = '#b9c6ff'; ctx.lineWidth = .4; ctx.beginPath(); ctx.moveTo(b.x - c, y - s * .6); ctx.lineTo(b.x + s * .8, y - c * .8); ctx.lineTo(b.x + c, y + s); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
/* Besiegte Gegner fliegen weg, überschlagen sich und zerfallen */
function corpses3Draw(ground) {
  var L = W.L3;
  for (var i = 0; i < corpses3.length; i++) {
    var c = corpses3[i]; if ((c.z <= .5) !== ground) continue;
    var p = c.t / c.d, a = p < .55 ? 1 : 1 - (p - .55) / .45, y = c.y - c.z * .8;
    if (c.x < camX - 40 || c.x > camX + VW + 40 || y < camY - 40 || y > camY + VH + 40) continue;
    if (!ground) { ctx.globalAlpha = .3 * a; ctx.fillStyle = '#03020a'; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * .45, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = a; ctx.save(); ctx.translate(c.x, y - c.r * 1.2); ctx.rotate(c.rot); L.draw(ctx, c.n, 0, c.r * 1.2 + 2, c.yaw, 0, c.t < .05 ? 2 : 3, c.sc);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
/* ---- Treffer und Tode ---- */
function r3Hit(e, dmg, crit, a, heavy) {
  var gap = e.boss ? .16 : .3; if (!e.h3 || realT - e.h3 > gap) { e.h3 = realT; e.ha3 = a || 0; }
  var small = !e.boss && !e.big && !e.elite && e.type !== 'mech';
  var se = sec3(); if (se && (small ? rnd() < .6 : rnd() < .35)) return;
  if (++r3HitN > (small ? (crit ? 7 : 4) : crit ? 16 : 10) * max(.4, QG)) return;
  if (small) { // Runde 17 (Playtest): kleine Gegner nur noch mit feinem Schnitt statt vollem Funkenregen
    if (!heavy) { if (rnd() < .35) fx3('spike', e.x, e.y - 4, rnd() * TAU, 3, 6, .08, e.col, .55); return; }
    var a1 = (a == null ? rnd() * TAU : a); fx3('cut', e.x, e.y - 4, a1 + PI / 2 + rr(-.4, .4), crit ? 13 : 8, crit ? 18 : 11, .1, crit ? 'ye' : 'wh', crit ? .85 : .5); if (crit) fx3('spray', e.x, e.y - 4, a1, 7, 14, .13, 'or', .6); return;
  }
  var c = e.boss ? 'wh' : heavy ? (crit ? 'ye' : 'cy') : e.col, y = e.y - (e.boss ? 14 : e.big ? 9 : 4), A = a == null ? rnd() * TAU : a;
  if (se) { fx3('cut', e.x + rr(-2, 2), y + rr(-2, 2), A + PI / 2 + rr(-.5, .5), crit ? 13 : 9, crit ? 18 : 12, .1, crit ? 'ye' : c, .6); return; }
  if (heavy) {
    fx3('cut', e.x + rr(-2, 2), y + rr(-2, 2), A + PI / 2 + rr(-.5, .5), crit ? 24 : 15, crit ? 32 : 20, crit ? .16 : .12, c, .95);
    fx3('spray', e.x, y, A + rr(-.2, .2), crit ? 15 : 9, crit ? 28 : 17, crit ? .2 : .15, crit ? 'or' : 'cy', .85);
    if (crit) { fx3('spike', e.x, y, rnd() * TAU, 9, e.boss ? 26 : 19, .13, 'ye', 1); if (e.big || e.boss) debris3Add(e.x, y + 8, 2, 90, cstr(e.col, 1)); }
  } else fx3('spike', e.x + rr(-3, 3), y + rr(-3, 3), rnd() * TAU, 4, 9, .1, c, .8);
}
var CORPK = { drone: 1, tdrone: 1, r_gun: 1, turret: 1 };
function r3Kill(e, a) {
  var L = W.L3, big = e.big || e.type === 'mech', c = cstr(e.col, 1);
  if (e.boss) { r3BossDown(e); return; }
  var heavy = realT - (e.h3 || 0) < .2, A = a == null ? rnd() * TAU : a + rr(-.35, .35);
  if (L.has(e.type) && corpses3.length < (MOB ? 16 : 54) * max(.35, QG)) {
    var v = (big ? 70 : 190) * rr(.65, 1.15), z = big ? rr(60, 95) : rr(95, 190);
    corpses3.push({ n: e.type, x: e.x, y: e.y + e.r * .75 + 2, z: 1 + (e.hz || 0), vx: cos(A) * v, vy: sin(A) * v * .8, vz: z, rot: 0, vr: (cos(A) < 0 ? -1 : 1) * (big ? rr(1, 2) : rr(5, 13)), t: 0, d: big ? .95 : rr(.5, .72), yaw: e.yw || 0, sc: (e.small ? .7 : e.elite ? 1.25 : 1) * 1.12, r: e.r, big: big, b: 0 });
  }
  if (r3HitN > 18) return;
  if (big) { r3Boom(e.x, e.y, e.r * 2.6, e.col, false); r3Shock(e.x, e.y, e.r * 4, e.col, .34); debris3Add(e.x, e.y, 14, 170, c); }
  else if (r3HitN < 9) { fx3('spike', e.x, e.y - 4, rnd() * TAU, 5, 11, .11, e.col, .6); if (CORPK[e.type] || rnd() < .2) debris3Add(e.x, e.y, 2, 100, c); }
}
function r3BossDown(e) {
  var i, c = e.col; r3Shake(4.2, .5);
  for (i = 0; i < 6; i++) { var a = rnd() * TAU, d = i ? rr(6, 26) : 0; fx3('fire', e.x + cos(a) * d, e.y - 10 + sin(a) * d, a, 14, rr(34, 58), rr(.45, .7), i % 2 ? c : 'or', .95, { must: 1, dl: i * .06, v: i % 3, vy: -12 }); }
  for (i = 0; i < 5; i++) fx3('smoke', e.x + rr(-20, 20), e.y + rr(-14, 10), rnd() * TAU, 18, 60, rr(.9, 1.5), 'wh', .8, { n: 1, v: i % 3, vy: -16, vr: .6 });
  r3Shock(e.x, e.y, 150, 'wh', .5); r3Shock(e.x, e.y, 105, c, .6, .08); fx3('spike', e.x, e.y - 10, .3, 40, 105, .26, 'wh', 1, { must: 1 });
  fx3('scorch', e.x, e.y + 6, 0, 62, 66, 6, 'wh', .95, { g: 1, n: 1, flat: .7, must: 1 }); debris3Add(e.x, e.y, 46, 270, cstr(c, 1)); groundCrack(e.x, e.y + 5, 95, 12, cstr(c, 1));
}
function r3Shock(x, y, R, c, d, dl) { fx3('shock', x, y, 0, R * .18, R, d || .35, c, c === 'ic' || c === 'wh' || c === 'ebx' ? .5 : .85, { must: 1, dl: dl || 0 }); }
function r3Boom(x, y, r, c, big) { if (SRC === 'nade') { r3Shock(x, y, r * .95, 'or', .24); fx3('fire', x, y - 3, rnd() * TAU, r * .25, r * .72, .26, 'or', .7, { v: floor(rnd() * 3), vy: -14 }); fx3('spike', x, y, rnd() * TAU, r * .3, r * .7, .1, 'or', .6); fx3('scorch', x, y + 2, 0, r * .5, r * .54, 1.4, 'wh', .55, { g: 1, n: 1, flat: .72 }); debris3Add(x, y, 3, 110, null); return; } // Explosion: Blitz, Feuerball, Rauch, Splitter, Brandfleck
  var pale = c === 'mo' || c === 'wh' || c === 'ic' || c === 'li', n = big ? 5 : 3, i; if (pale) { c = c === 'li' ? 'gr' : 'bl'; r3Shock(x, y, r * 1.5, 'cy', .34); } fx3('spike', x, y, rnd() * TAU, r * .4, r * 1.25, .12, 'wh', pale ? .7 : 1);
  for (i = 0; i < n; i++) { var a = rnd() * TAU, d = i ? r * rr(.15, .5) : 0; fx3('fire', x + cos(a) * d, y + sin(a) * d - 3, a, r * .3, r * rr(.7, 1.05), rr(.24, .42), i || pale ? c : 'or', pale ? .5 : .95, { v: i % 3, vy: -14 }); }
  if (QG > .6) for (i = 0; i < (big ? 3 : 1); i++) fx3('smoke', x + rr(-r, r) * .4, y + rr(-r, r) * .3, rnd() * TAU, r * .4, r * 1.05, rr(.5, .85), 'wh', .7, { n: 1, v: i % 3, vy: -14, vr: .5 });
  fx3('scorch', x, y + 2, 0, r * .8, r * .85, 2.4, 'wh', .8, { g: 1, n: 1, flat: .72 }); debris3Add(x, y, big ? 14 : 5, big ? 190 : 120, null);
}

/* ---- Zeichner der Angriffe (Lichtpass) ---- */
function drawSlash3(s) {
  if (s.t < 0) return;
  var p = min(1, s.t / s.d), out = s.t > s.d ? min(1, (s.t - s.d) / .1) : 0, e = 1 - (1 - p) * (1 - p) * (1 - p), a0 = s.a - s.dir * s.arc / 2, sw = s.arc * e, lead = a0 + s.dir * (sw + out * .22);
  var si = s.arc < 1.6 ? 0 : s.arc < 2.5 ? 1 : s.arc < 4 ? 2 : 3, x = P.x + (s.ox || 0), y = P.y + 1 + (s.oy || 0), R = s.r * (1.06 + .07 * out) * 128 / 118, al = (1 - out) * min(1, .35 + sw / (SL3[si] * .8));
  if (!s.f17 && p > .35) { s.f17 = 1; slash3Fx(s, x, y); }
  if (al <= .02) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(lead); if (s.dir < 0) ctx.scale(1, -1);
  if (s.dk || s.kb) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al * .8; ctx.drawImage(txSlash(s.c, si, true), -R * .96, -R * .96, R * 1.92, R * 1.92); ctx.globalCompositeOperation = 'lighter'; }
  ctx.globalAlpha = al * (s.w ? .85 : 1); ctx.drawImage(txSlash(s.c, si), -R, -R, R * 2, R * 2);
  if (!s.w && !out) { ctx.globalAlpha = al * .5; ctx.scale(.8, .8); ctx.rotate(-.22); ctx.drawImage(txSlash('wh', si), -R, -R, R * 2, R * 2); }
  ctx.restore();
  if (!out) { var lx = x + cos(lead) * s.r * .98, ly = y + sin(lead) * s.r * .98, sz = 9 + s.r * .1; ctx.globalAlpha = .9; ctx.drawImage(txSpike(s.c), lx - sz, ly - sz, sz * 2, sz * 2); }
  if (s.ln) { // Schnittsehne der 1-2-3-Kombo
    var ex = x + cos(a0) * s.r * .95, ey = y + sin(a0) * s.r * .95, fx = x + cos(lead) * s.r * .95, fy = y + sin(lead) * s.r * .95; r3Line(ex, ey, fx, fy, s.big ? 6 : 3.6, s.c, 1 - out);
  }
  ctx.globalAlpha = 1;
}
function r3Line(ax, ay, bx, by, w, c, al) { // leuchtender Schnitt von A nach B
  var dx = bx - ax, dy = by - ay, l = sqrt(dx * dx + dy * dy); if (l < 1 || al <= 0) return;
  ctx.save(); ctx.translate((ax + bx) / 2, (ay + by) / 2); ctx.rotate(atan2(dy, dx)); ctx.globalAlpha = min(1, al); ctx.drawImage(txCut(c), -l * .53, -w, l * 1.06, w * 2); ctx.restore();
}
function drawWave3(p) {
  var c = p.c || 'cy', f = min(1, p.l / .2), h = p.r * 1.42, sq = 1 + .05 * sin(realT * 40 + p.a * 9);
  if (p.fe) { drawFeather3(p, c, f); return; }
  if (p.x + h * 2 < camX || p.x - h * 2 > camX + VW || p.y + h * 2 < camY || p.y - h * 2 > camY + VH) return;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
  if (p.big) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .85 * f; ctx.drawImage(txMoon(c, true), -h * 1.62, -h, h * 2, h * 2); ctx.globalCompositeOperation = 'lighter'; }
  ctx.globalAlpha = .3 * f; ctx.drawImage(txMoon(c), -h * 2.05, -h * .84, h * 2, h * 1.68);
  ctx.globalAlpha = f; ctx.drawImage(txMoon(c), -h * 1.6, -h * sq, h * 2, h * 2 * sq);
  ctx.restore(); if (QG > .5 && (p.big || rnd() < .12)) fx3('cut', p.x - cos(p.a) * h * .5 + rr(-h, h) * .6, p.y - sin(p.a) * h * .5 + rr(-h, h) * .6, p.a, 5, 10, .16, c, .6);
}
function drawFeather3(p, c, f) { // Rabenfeder: Kiel, Fahne, glühende Spitze
  var L = max(9, p.r * 1.6); r3Line(p.x - cos(p.a) * L * 2.2, p.y - sin(p.a) * L * 2.2, p.x, p.y, 2.6, c, f * .7);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + .12 * sin(realT * 26 + p.a * 5)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = f;
  ctx.fillStyle = '#0b0714'; ctx.beginPath(); ctx.moveTo(L, 0); ctx.quadraticCurveTo(L * .3, -L * .42, -L * .8, -L * .2); ctx.lineTo(-L * .62, 0); ctx.lineTo(-L * .8, L * .2); ctx.quadraticCurveTo(L * .3, L * .42, L, 0); ctx.fill();
  ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = .7; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(-L * 1.05, 0); ctx.stroke();
  ctx.restore(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
}
function drawShot3(p) {
  var f = min(1, p.l / .15), ca = cos(p.a), sa = sin(p.a), L = p.k === 'arrow' ? 15 : p.k === 'knife' ? p.r * 1.5 : p.k === 'stone' ? 8 : 11, w = p.k === 'knife' ? 4 : p.gold ? 3.6 : 2.6;
  r3Line(p.x - ca * L * .75, p.y - sa * L * .75, p.x + ca * 4, p.y + sa * 4, w * .8, p.c, .6 * f);
  ctx.globalAlpha = f; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.k === 'knife' || p.k === 'stone' ? realT * 16 : p.a); ctx.globalCompositeOperation = 'source-over';
  if (p.k === 'stone') { ctx.fillStyle = '#e8d870'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill(); }
  else if (p.k === 'arrow') { ctx.strokeStyle = '#d8ffe0'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(2, -2); ctx.lineTo(3, 0); ctx.lineTo(2, 2); ctx.fill(); }
  else { var b = p.k === 'knife' ? max(6, p.r) : 6; ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.moveTo(b, 0); ctx.quadraticCurveTo(b * .3, -b * .42, -b * .35, -b * .16); ctx.lineTo(-b * .35, b * .12); ctx.quadraticCurveTo(b * .4, b * .1, b, 0); ctx.fill(); ctx.fillStyle = cstr(p.c, 1); ctx.fillRect(-b * .8, -.8, b * .45, 1.6); }
  ctx.restore(); ctx.globalCompositeOperation = 'lighter'; glowW(p.c, p.x, p.y, p.k === 'knife' ? p.r : 6, .28 * f); ctx.globalAlpha = 1;
}
/* ---- Blitze: gezackter Hauptkanal mit wechselnder Dicke, Gabelungen und Nachzündung. Alles in Path2D gebacken, neu gewürfelt nur beim Nachzünden ---- */
function zapWalk(o, ax, ay, bx, by, k, lv) { // Mittelpunkt-Verschiebung zwischen A und B (ohne A)
  if (lv <= 0) { o.push(bx, by); return; }
  var dx = bx - ax, dy = by - ay, m = rr(.36, .64), q = rr(-1, 1); q = (q < 0 ? -1 : 1) * (.35 + .65 * abs(q)) * k; var mx = ax + dx * m - dy * q, my = ay + dy * m + dx * q;
  zapWalk(o, ax, ay, mx, my, k * .92, lv - 1); zapWalk(o, mx, my, bx, by, k * .92, lv - 1);
}
function zapRib(P2, q, w0, w1, k) { // Band mit unruhiger Breite: links hin, rechts zurück
  var n = q.length / 2, L = [], R = [], i; for (i = 0; i < n; i++) { var a = max(0, i - 1) * 2, b = min(n - 1, i + 1) * 2, dx = q[b] - q[a], dy = q[b + 1] - q[a + 1], d = sqrt(dx * dx + dy * dy) || 1, w = lerp(w0, w1, i / (n - 1)) * (.6 + .8 * r3Hash(i, n, 7)) * k * .5; L.push(q[i * 2] - dy / d * w, q[i * 2 + 1] + dx / d * w); R.push(q[i * 2] + dy / d * w, q[i * 2 + 1] - dx / d * w); }
  P2.moveTo(L[0], L[1]); for (i = 1; i < n; i++) P2.lineTo(L[i * 2], L[i * 2 + 1]); for (i = n - 1; i >= 0; i--) P2.lineTo(R[i * 2], R[i * 2 + 1]); P2.closePath();
}
function zapMake(h, w, br) { // h: Stützpunkte [x,y,…], w: Dicke, br: Gabelungen je Abschnitt
  var Z = { l: new Path2D(), b: new Path2D(), c: new Path2D() }, i, j, all = [h[0], h[1]]; w = max(1.6, w);
  function add(q, w0, w1, core) { Z.l.moveTo(q[0], q[1]); for (var z = 2; z < q.length; z += 2) Z.l.lineTo(q[z], q[z + 1]); zapRib(Z.b, q, w0, w1, 1); if (core) zapRib(Z.c, q, w0, w1, core); }
  for (i = 2; i < h.length; i += 2) {
    var ax = h[i - 2], ay = h[i - 1], bx = h[i], by = h[i + 1], d = sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)), st = all.length; zapWalk(all, ax, ay, bx, by, .25, clamp(round(Math.log(max(8, d) / 5.5) / Math.LN2), 2, 5));
    var nb = d < 26 ? 0 : br == null ? 1 + (d > 90 ? 2 : 0) : br, ma = atan2(by - ay, bx - ax); for (j = 0; j < nb; j++) {
      var u = st + 2 * floor((all.length - st) / 2 * rr(.08, .72)), x = all[u], y = all[u + 1]; if (y == null) continue; var a = ma + (rnd() < .5 ? -1 : 1) * rr(.4, 1), l = min(d * rr(.22, .48), 90), q = [x, y], ex = x + cos(a) * l, ey = y + sin(a) * l; zapWalk(q, x, y, ex, ey, .26, l > 26 ? 3 : 2); add(q, w * .55, .2, .35);
      if (l > 24) { u = 2 * floor(q.length / 4); var a2 = a + (rnd() < .5 ? -1 : 1) * rr(.5, 1), q2 = [q[u], q[u + 1]]; zapWalk(q2, q[u], q[u + 1], q[u] + cos(a2) * l * .45, q[u + 1] + sin(a2) * l * .45, .26, 2); add(q2, w * .35, .15, 0); } }
  }
  add(all, w, w * .6, .42); return Z;
}
function zapDraw(Z, col, w, al) { // Lichtpass: weicher Schein, farbiger Kanal, weißglühender Kern
  if (al <= .02) return; w = max(1.4, w); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle = cstr(col, 1); for (var k = 0; k < 4; k++) { ctx.globalAlpha = [.022, .035, .07, .2][k] * al; ctx.lineWidth = w * [5, 3.2, 1.8, .8][k] + [11, 6, 2.6, 1][k]; ctx.stroke(Z.l); }
  ctx.globalAlpha = al; ctx.fill(Z.b); ctx.fillStyle = '#ffffff'; ctx.fill(Z.c); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
function zapEnv(q) { return q < .22 ? 1 : q < .4 ? 1 - (q - .22) / .18 * .75 : q < .5 ? .95 : .95 * Math.pow(1 - (q - .5) / .5, .8); } // zündet, fällt ab, zündet nach, verglüht
function zapArc(x0, y0, x1, y1, col, w, d) { if (bolts.length < 40) bolts.push({ p: [x0, y0, x1, y1], h: [x0, y0, x1, y1], l: d || .14, m: d || .14, c: col, w: w || 2.4 }); }
function zapBurst(x, y, r, n, col, w, d, sq) { var a0 = rnd() * TAU; for (var i = 0; i < n; i++) { var a = a0 + i / n * TAU + rr(-.3, .3), l = r * rr(.65, 1.1); zapArc(x + cos(a) * r * .08, y + sin(a) * r * .08, x + cos(a) * l, y + sin(a) * l * (sq || .65), col, w, d); } } // Entladung in alle Richtungen
function drawBolts3() {
  for (var i = 0; i < bolts.length; i++) {
    var b = bolts[i], h = b.h || b.p, q = 1 - b.l / b.m, w = b.w || 4; if (h.length < 4) continue; if (q < 0) q = 0;
    var ph = q < .4 ? 1 : 2; if (b.zf !== ph) { b.zf = ph; b.z = zapMake(h, w * .55, b.sky ? (w > 4 ? 5 : 3) : null); }
    var e = zapEnv(q), n = h.length; e *= b.k || 1; zapDraw(b.z, b.c || 'vi', w * .55, e);
    var s = 4 + w * 2; for (var k = 2; k < n; k += 2) { glowW(b.c || 'vi', h[k], h[k + 1], s * 1.7, .6 * e); glowW('wh', h[k], h[k + 1], s * .5, .9 * e); }
    if (b.sky && !b.gd) { b.gd = 1; zapBurst(h[n - 2], h[n - 1], 12 + w * 4.5, w > 4 ? 6 : 4, b.c || 'vi', w * .4, b.m * .9); }
  }
  ctx.globalAlpha = 1;
}
function drawStrikes3(cy) {
  for (var i = 0; i < strikes.length; i++) {
    var s = strikes[i], sc = s.c || 'te', lz = s.src === 'laser' || s.src === 'lanze';
    if (!s.fired) { if (s.t > 0) { var k = s.t / s.tele; glowW(sc, s.x, s.y, s.r * (lz ? .7 : 1.1), .25 * k); if (lz) { ctx.globalAlpha = .25 * k; ctx.fillStyle = cstr(sc, 1); ctx.fillRect(s.x - .4, cy - 10, .8, s.y - cy + 10); } } continue; }
    if (!s.fx3) { s.fx3 = 1; r3Shock(s.x, s.y, s.r * (lz ? 1 : s.thin ? 1.2 : 1.6), sc, lz ? .2 : .28); if (!lz) fx3('spike', s.x, s.y, rnd() * TAU, s.r * .5, s.r * 1.5, .16, sc, 1); fx3('scorch', s.x, s.y, 0, s.r * .7, s.r * .7, lz ? 1.1 : 1.8, 'wh', lz ? .45 : .7, { g: 1, n: 1, flat: .7 }); debris3Add(s.x, s.y, lz ? 1 : s.thin ? 2 : 5, 130, null); }
    var f = 1 - (s.t - s.tele) / (lz ? .2 : .32); if (f <= 0) continue;
    var w = lz ? (s.src === 'lanze' ? 8 : 5.5) * f + 1 : s.r * 1.5 * f * (s.thin ? .45 : 1);
    ctx.globalAlpha = min(1, f * 1.5) * (lz ? .65 : 1); if (!s.bolt) ctx.drawImage(txBeam(sc), s.x - w, cy - 10, w * 2, s.y - cy + 10); glowW(sc, s.x, s.y, s.r * (lz ? .8 : 1.3), (lz ? .45 : .55) * f);
  }
  ctx.globalAlpha = 1;
}
function drawCuts3() { // Schneisen über den ganzen Bildschirm: breite Lichtbahn, dunkler Kern, Begleitlinien
  if (!cuts.length) return; if (!ult) { cuts.length = 0; return; }
  if (ult.boom) return; // beim Einschlag übernehmen die aufreißenden Risse (ultBoomFx)
  var tr = ult.tier | 0, U = ult.o.pal, i, st = ult.o.step;
  for (i = 0; i < cuts.length; i++) {
    var c = cuts[i], cur = i === cuts.length - 1 && !ult.back, k = cur ? clamp((ult.t - ult.o.tin) / st - i, 0, 1) : 1, ex = lerp(c.ax, c.bx, k), ey = lerp(c.ay, c.by, k), ag = realT - c.t, w = (30 + tr * 8) * max(.32, 1 - ag * 2.2), cc = i % 2 ? U.c2 : U.c1 === 'wh' ? U.cA : U.c1, dx = c.bx - c.ax, dy = c.by - c.ay, dl = sqrt(dx * dx + dy * dy) || 1, nx = -dy / dl, ny = dx / dl, m;
    r3Line(c.ax, c.ay, ex, ey, w, cc, .9); r3Line(c.ax, c.ay, ex, ey, w * .36, 'wh', 1);
    for (m = -1; m <= 1; m += 2) r3Line(c.ax + nx * m * (9 + tr * 3), c.ay + ny * m * (9 + tr * 3), ex + nx * m * (9 + tr * 3), ey + ny * m * (9 + tr * 3), 3.4, i % 2 ? U.cA : U.c2, .75 * max(.35, 1 - ag * 1.6));
    if (cur) { var z = 40 + tr * 8; ctx.globalAlpha = 1; ctx.drawImage(txSpike(cc), ex - z, ey - z, z * 2, z * 2); glowW(cc, ex, ey, 80, .7); }
  }
  ctx.globalAlpha = 1;
}
function drawCracks3() { // aufgerissener Boden mit Glut
  if (!cracks.length) return; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (var pass = 0; pass < 3; pass++) {
    if (pass) ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < cracks.length; i++) {
      var c = cracks[i], f = 1 - c.t / c.d, n = max(2, round(c.p.length / 2 * min(1, c.t / .1))) * 2, j, a = pass ? f * f : min(1, f * 1.6);
      if (pass === 2 && c.t > .7) continue; if (a < .03) continue;
      if (c.zn !== n) { c.zn = n; var cq = c.p.slice(0, n); c.z = [1.9, 1.05, .3].map(function (k) { var P2 = new Path2D(); zapRib(P2, cq, c.w * k * 1.25, .15, 1); return P2; }); }
      if (pass === 0) { ctx.globalAlpha = .9 * a; ctx.fillStyle = '#030208'; } else if (pass === 1) { ctx.globalAlpha = .6 * a; ctx.fillStyle = c.c; } else { ctx.globalAlpha = (1 - c.t / .7) * .9; ctx.fillStyle = '#fff4e0'; }
      ctx.fill(c.z[pass]);
    }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
function r3Ult(x, y, R, col, tr) { // Ulti-Einschlag: Druckwellen, Strahlen, Trümmerregen, kurzer Kamerastoß
  r3Shake(3.4 + tr * .8, .42); r3Shock(x, y, R * 1.05, 'wh', .5); if (G.char === 'apu') r3Shock(x, y, R * .8, col, .62, .07); if (tr) r3Shock(x, y, R * 1.3, col === 'ic' ? 'eb' : col, .8, .16);
  var apu = G.char === 'apu'; fx3('spike', x, y - 6, .35, R * .3, R * (apu ? .85 : .6), apu ? .3 : .16, 'wh', apu ? 1 : .5, { must: 1 }); if (apu) fx3('fire', x, y, 0, 30, R * .45, .4, col, .9, { must: 1 });
  var i, n = MOB ? 6 : apu ? 12 : 8, cb = apu ? 'wh' : col === 'ic' ? 'eb' : 'or'; for (i = 0; i < n; i++) { var a = i / n * TAU + rr(-.1, .1); fx3('spray', x + cos(a) * 26, y + sin(a) * 26, a, 30, R * (apu ? .38 : .3), .3, i % 2 ? col : cb, apu ? .9 : .45, { must: 1 }); }
  for (i = 0; i < 6; i++) { a = rnd() * TAU; fx3('smoke', x + cos(a) * R * .2, y + sin(a) * R * .16, a, 20, 70, rr(.8, 1.3), 'wh', .75, { n: 1, v: i % 3, vx: cos(a) * 60, vy: sin(a) * 40, vr: .4 }); }
  fx3('scorch', x, y + 4, 0, R * .36, R * .38, 5, 'wh', .95, { g: 1, n: 1, flat: .75, must: 1 }); debris3Add(x, y, 60, 330, cstr(col, 1));
}
/* ======================= Runde 17: Attacken in Kinobreite (Risse, Nachbilder, Fokus, Fähigkeits-Ansagen) ======================= */
/* ---- weitere Texturen ---- */
function txVortex(c, dk) { // Wirbel von oben: viele Windbahnen, außen am dichtesten
  return tx3('vor' + c + (dk ? 'd' : ''), 256, 256, function (g) {
    var C = COL[c] || COL.wh, i, j; g.translate(128, 128); if (!dk) g.globalCompositeOperation = 'lighter'; SEEDR = 412; g.lineCap = 'round';
    if (dk) { var q = g.createRadialGradient(0, 0, 20, 0, 0, 126); q.addColorStop(0, 'rgba(6,2,16,.75)'); q.addColorStop(.7, 'rgba(10,4,24,.6)'); q.addColorStop(1, 'rgba(10,4,24,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); }
    for (i = 0; i < (dk ? 40 : 84); i++) {
      var r = 122 - Math.pow(sr(), 1.6) * 92, a = sr() * TAU, L = .7 + sr() * 2.4, w = .8 + sr() * (dk ? 7 : 3.4), wh = sr() < .3, m = 9;
      g.strokeStyle = dk ? 'rgba(20,10,44,1)' : wh ? '#ffffff' : rgba(mixC(C, [255, 255, 255], .12), 1); g.lineWidth = w;
      for (j = 0; j < m; j++) { g.globalAlpha = (j + 1) / m * (dk ? .5 : wh ? .42 : .4); g.beginPath(); g.arc(0, 0, r - j * .5, a + L * j / m, a + L * (j + 1) / m + .01); g.stroke(); }
    }
  });
}
function txRunes(c) { // Bannkreis: Doppelringe, Teilstriche, Glyphen, verschränkte Dreiecke
  return tx3('run' + c, 320, 320, function (g) {
    var C = COL[c] || COL.wh, i, k = rgba(mixC(C, [255, 255, 255], .2), 1); g.translate(160, 160); g.globalCompositeOperation = 'lighter'; SEEDR = 73;
    g.strokeStyle = k; g.shadowColor = rgba(C, 1); g.shadowBlur = 8;
    [[154, 3], [146, 1], [118, 1.5], [112, 3], [66, 1.5]].forEach(function (q) { g.lineWidth = q[1]; g.beginPath(); g.arc(0, 0, q[0], 0, TAU); g.stroke(); });
    for (i = 0; i < 72; i++) { g.save(); g.rotate(i / 72 * TAU); g.lineWidth = i % 6 ? 1 : 2.5; g.beginPath(); g.moveTo(146, 0); g.lineTo(i % 6 ? 141 : 136, 0); g.stroke(); g.restore(); }
    for (i = 0; i < 18; i++) { // Glyphen aus Strichen
      g.save(); g.rotate(i / 18 * TAU); g.translate(127, 0); g.lineWidth = 2; g.beginPath(); for (var j = 0; j < 4; j++) { var x = -6 + sr() * 12, y = -7 + sr() * 14; if (j) g.lineTo(x, j % 2 ? y : 0); else g.moveTo(x, y); } g.stroke(); if (i % 3 === 0) { g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.stroke(); } g.restore();
    }
    g.lineWidth = 2; for (i = 0; i < 2; i++) { g.beginPath(); for (j = 0; j < 4; j++) { var a = i * PI / 4 + j * PI / 2; g[j ? 'lineTo' : 'moveTo'](cos(a) * 110, sin(a) * 110); } g.closePath(); g.stroke(); }
  });
}
function txRingFire(c) { // Feuerring: Flammenzungen schlagen entgegen der Drehung nach außen
  return tx3('rfi' + c, 320, 320, function (g) {
    var C = COL[c] || COL.wh, i; g.translate(160, 160); g.globalCompositeOperation = 'lighter'; SEEDR = 151;
    var q = g.createRadialGradient(0, 0, 78, 0, 0, 158); q.addColorStop(0, rgba(C, 0)); q.addColorStop(.42, rgba(C, .4)); q.addColorStop(.56, rgba(mixC(C, [255, 255, 255], .6), .8)); q.addColorStop(.66, rgba(C, .42)); q.addColorStop(1, rgba(C, 0)); g.fillStyle = q; g.fillRect(-160, -160, 320, 320);
    for (i = 0; i < 96; i++) { var a = i / 96 * TAU + sr() * .1, r = 112 + sr() * 12, L = 12 + sr() * 38, s = .22 + sr() * .3, w = 3 + sr() * 8; g.save(); g.rotate(a); g.globalAlpha = .16 + sr() * .4; g.fillStyle = sr() < .25 ? '#ffffff' : rgba(mixC(C, [255, 255, 255], sr() * .4), 1); g.beginPath(); g.moveTo((r - 10) * cos(s * .9), (r - 10) * sin(s * .9)); g.quadraticCurveTo(r + L * .35, -w * .7, (r + L) * cos(-s), (r + L) * sin(-s)); g.quadraticCurveTo(r + L * .1, w * .5, (r - 10) * cos(s * .9), (r - 10) * sin(s * .9)); g.closePath(); g.fill(); g.restore(); }
    g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 118, 0, TAU); g.stroke();
  });
}
function txGash(c, si) { // Schnittspur im Boden: dunkle, gezackte Furche mit Glutkante (Bogenmitte bei Winkel 0)
  return tx3('gas' + c + si, 256, 256, function (g) {
    var C = COL[c] || COL.wh, sp = [1.5, 2.3, 3.2, TAU][si], n = [16, 24, 32, 54][si], i, k, R = 114, q = []; g.translate(128, 128); SEEDR = 207 + si;
    for (i = 0; i <= n; i++) { var a = -sp / 2 + sp * (i + (i && i < n ? (sr() - .5) * 1.5 : 0)) / n, r = R + (sr() < .5 ? 1 : -1) * Math.pow(sr(), 1.6) * 6.5; q.push(cos(a) * r, sin(a) * r); } var m = 2 * floor(n / 2), h1 = q.slice(0, m + 2).reverse(), A = [], B = q.slice(m); for (i = 0; i < h1.length; i += 2) A.push(h1[i + 1], h1[i]); // beide Hälften laufen von der Mitte aus spitz zu
    function rib(w, col, al) { var P2 = new Path2D(); if (si === 3) zapRib(P2, q, w, w, 1); else { zapRib(P2, A, w, .2, 1); zapRib(P2, B, w, .2, 1); } g.globalAlpha = al; g.fillStyle = col; g.fill(P2); }
    for (i = 0; i < (si === 3 ? 22 : 9); i++) { k = 2 * floor(sr() * (n - 2) + 1); var d = sr() < .5 ? .8 : 1.16, z = [q[k], q[k + 1]]; zapWalk(z, q[k], q[k + 1], q[k] * d + (sr() - .5) * 22, q[k + 1] * d + (sr() - .5) * 22, .25, 2); var P3 = new Path2D(); zapRib(P3, z, 5, .2, 1); g.globalAlpha = .75; g.fillStyle = '#05030c'; g.fill(P3); }
    rib(13, '#04020a', .85); rib(5.5, rgba(C, 1), .8); rib(1.6, '#ffffff', .8);
  });
}
/* ---- Risse im Raum: schwarzer Spalt mit gleißenden Kanten, reißt auf und schließt sich ---- */
var RIFT = [];
function r3Rift(ax, ay, bx, by, w, c, c2, d, dl) { if (RIFT.length > 40) RIFT.shift(); RIFT.push({ ax: ax, ay: ay, bx: bx, by: by, w: w, c: c, c2: c2 || c, d: d, t: -(dl || 0) }); }
function riftShape(R, o) { // → Öffnung 0..1 und Wachstum
  var p = R.t / R.d; o[0] = min(1, R.t / .05); o[1] = p < .16 ? .25 : p < .42 ? .25 + .75 * easeOut((p - .16) / .26) : Math.pow(1 - (p - .42) / .58, 1.7); return o;
}
var RFO = [0, 0];
function rift3Dark() {
  for (var i = 0; i < RIFT.length; i++) { var R = RIFT[i]; if (R.t < 0) continue; riftShape(R, RFO); var ex = lerp(R.ax, R.bx, RFO[0]), ey = lerp(R.ay, R.by, RFO[0]), dx = ex - R.ax, dy = ey - R.ay, l = sqrt(dx * dx + dy * dy) || 1, h = R.w * RFO[1], nx = -dy / l * h, ny = dx / l * h, mx = (R.ax + ex) / 2, my = (R.ay + ey) / 2;
    ctx.globalAlpha = .92; ctx.fillStyle = '#05020e'; ctx.beginPath(); ctx.moveTo(R.ax, R.ay); ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey); ctx.quadraticCurveTo(mx - nx, my - ny, R.ax, R.ay); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function rift3Light() {
  for (var i = 0; i < RIFT.length; i++) {
    var R = RIFT[i]; if (R.t < 0) continue; riftShape(R, RFO); var ex = lerp(R.ax, R.bx, RFO[0]), ey = lerp(R.ay, R.by, RFO[0]), dx = ex - R.ax, dy = ey - R.ay, l = sqrt(dx * dx + dy * dy) || 1, h = R.w * RFO[1], nx = -dy / l * h, ny = dx / l * h, mx = (R.ax + ex) / 2, my = (R.ay + ey) / 2, al = min(1, RFO[1] * 2.2);
    r3Line(R.ax, R.ay, ex, ey, h * 2.1 + 3, R.c, al * .55);
    ctx.lineCap = 'round';
    for (var s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(R.ax, R.ay); ctx.quadraticCurveTo(mx + nx * s, my + ny * s, ex, ey); ctx.globalAlpha = al * .9; ctx.strokeStyle = cstr(s < 0 ? R.c : R.c2, 1); ctx.lineWidth = 2.4; ctx.stroke(); ctx.globalAlpha = al; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .9; ctx.stroke(); }
    if (R.t < .1) { var z = 18 + R.w; ctx.globalAlpha = 1 - R.t / .1; ctx.drawImage(txSpike(R.c), ex - z, ey - z, z * 2, z * 2); }
  }
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}
/* ---- Nachbilder: Standbilder des Helden in Farbe ---- */
var AFT3 = [], SNAPS = [], SNi = 0;
function r3After(x, y, d, al, c, dl, k) {
  if (!R3 || !r3H || !r3H.rect || W.L3.err) return; var cap = MOB ? 14 : 26; if (AFT3.length >= cap) AFT3.shift();
  var o = SNAPS[SNi] || (SNAPS[SNi] = { c: mk(4, 4) }); SNi = (SNi + 1) % cap; if (!W.L3.snap(r3H, o)) return;
  if (c) { var g = o.c.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .62; g.fillStyle = cstr(c, 1); g.fillRect(0, 0, o.c.width, o.c.height); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  AFT3.push({ o: o, x: x, y: y, sc: r3H.sc3 * (k || 1), d: d, al: al, t: -(dl || 0) });
}
function after3Draw() {
  if (!AFT3.length) return; ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  for (var i = 0; i < AFT3.length; i++) { var A = AFT3[i]; if (A.t < 0) continue; var f = 1 - A.t / A.d; ctx.globalAlpha = A.al * f; W.L3.putSnap(ctx, A.o, A.x, A.y + 7, A.sc); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
/* ---- Fokus: Umgebung wird kurz dunkler, damit Fähigkeiten herausstechen · Ansage mit Stufe und Name ---- */
var r3Fc = { t: 9, d: 1, k: 0 }, r3Cl = null;
function r3Focus(k, d) { r3Fc.t = 0; r3Fc.d = d; r3Fc.k = k; }
function r3FocusA() { var p = r3Fc.t / r3Fc.d; return p >= 1 ? 0 : r3Fc.k * (p < .12 ? p / .12 : 1 - Math.pow((p - .12) / .88, 2)); }
function r3FocusDraw() { var a = r3FocusA(); if (a < .01) return; ctx.globalAlpha = a; ctx.fillStyle = '#04010f'; ctx.fillRect(camX - 4, camY - 4, VW + 8, VH + 8); ctx.globalAlpha = 1; }
function r3Call(num, name, c, sl) { r3Cl = { t: 0, d: .95, n: num, s: name, c: c, sl: sl | 0 }; } // sl = Slot (0 = Q, 1 = E)
function r3CallDraw(x, y, fs, al0) { // kleines Namensschild direkt am Fähigkeiten-Feld statt großer Ansage über der Figur
  var C = r3Cl; if (!C || G.dead || fin) return; if (C.t >= C.d) { r3Cl = null; return; }
  var p = C.t / C.d, q = easeOut(min(1, C.t / .1)), al = p > .7 ? 1 - (p - .7) / .3 : q, col = cstr(C.c, 1), s = (C.n ? C.n + ' · ' : '') + C.s; ctx.font = fp(fs); var w = ctx.measureText(s).width + fs * 1.6, h = fs * 1.9, x0 = al0 === 'center' ? x - w / 2 : x; y -= 3 * q;
  ctx.globalAlpha = .88 * al; ctx.fillStyle = '#080416'; cutBox(x0, y - h, w, h, fs * .4); ctx.fill(); ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = .7; ctx.stroke(); ctx.fillStyle = col; ctx.fillRect(x0 + fs * .4, y - 1, (w - fs * .8) * q, 1); txt(s, x0 + w / 2, y - h * .5 + fs * .36, fs, '#ffffff', 'center'); ctx.globalAlpha = 1;
}
function fx17Step(dt) {
  var i; r3Fc.t += dt; if (r3Cl) r3Cl.t += r3Dt;
  for (i = RIFT.length - 1; i >= 0; i--) { RIFT[i].t += dt; if (RIFT[i].t >= RIFT[i].d) RIFT.splice(i, 1); }
  for (i = AFT3.length - 1; i >= 0; i--) { AFT3[i].t += dt; if (AFT3[i].t >= AFT3[i].d) AFT3.splice(i, 1); }
}
function r3Pillar(x, y, w, c, d, dl) { fx3('pillar', x, y, 0, w, w * .1, d, c, 1, { must: 1, dl: dl || 0 }); }
function r3CrackLine(ax, ay, bx, by, w, c, d) { // Bodenriss entlang einer Linie
  var p = [ax, ay], n = max(4, round(sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / 14)), i, a = atan2(by - ay, bx - ax); for (i = 1; i < n; i++) { var o = rr(-4, 4); p.push(lerp(ax, bx, i / n) - sin(a) * o, lerp(ay, by, i / n) + cos(a) * o); } p.push(bx, by); cracks.push({ p: p, w: w, c: c, t: 0, d: d }); if (cracks.length > 80) cracks.shift();
}

/* ---- Apu Q · Sturmklinge: I Blitzschnitt (Cyan) · II Vollmond (Magenta) · III Neonsturm (Gold) ---- */
var ST3N = ['BLITZSCHNITT', 'VOLLMOND', 'NEONSTURM'], ST3C = ['cy', 'mg', 'ye'], ST3R = ['I', 'II', 'III'];
function st3Cast(i) { r3Focus([.5, .55, .62][i], [.5, .6, 1.5][i]); r3Call(ST3R[i], ST3N[i], ST3C[i]); var c = ST3C[i]; fx3('ringfire', P.x, P.y + 3, 0, 34, 8, .16, c, .9, { must: 1 }); fx3('spike', P.x, P.y - 8, .4, 14, 34, .16, c, 1, { must: 1 }); }
function st3Cut(c) { // I: Riss quer durchs Bild, Blitz schlägt der Klinge nach, Bodenspalt
  for (var zi = 0; zi < 3; zi++) bolts.push({ p: [0, 0, 1, 1], h: zi ? [lerp(c.x0, c.x1, zi * .3), lerp(c.y0, c.y1, zi * .3) - 6, lerp(c.x0, c.x1, zi * .3 + .35) + rr(-46, 46), lerp(c.y0, c.y1, zi * .3 + .35) + rr(-46, 46)] : [c.x0, c.y0 - 6, c.x1, c.y1 - 6], l: zi ? .3 : .46, m: zi ? .3 : .46, c: zi === 1 ? 'mg' : 'cy', w: zi ? 3.2 : 8 });
  var ca = cos(c.a), sa = sin(c.a), i, L = c.L; r3Rift(c.x0 - ca * 34, c.y0 - sa * 34 - 6, c.x1 + ca * 46, c.y1 + sa * 46 - 6, 9, 'cy', 'bl', .4); r3CrackLine(c.x0, c.y0 + 5, c.x1 + ca * 20, c.y1 + sa * 20 + 5, 3, '#00f0ff', 1.7);
  for (i = 0; i < 9; i++) { var q = (i + .5) / 9, x = lerp(c.x0, c.x1, q), y = lerp(c.y0, c.y1, q) - 6, s = i % 2 ? 1 : -1; fx3('cut', x, y, c.a + s * rr(.7, 1.25), 14, rr(26, 44), .2, i % 3 ? 'cy' : 'wh', 1, { must: 1, dl: .03 + q * .13 }); fx3('spray', x, y, c.a + s * PI / 2, 10, 26, .24, 'cy', .8, { dl: .05 + q * .12 }); }
  r3Shock(c.x1, c.y1, 58, 'cy', .34); fx3('spike', c.x1, c.y1 - 6, c.a, 18, 56, .2, 'wh', 1, { must: 1 }); fx3('moon', c.x1 + ca * 14, c.y1 + sa * 14 - 6, c.a, 16, 34, .26, 'cy', .95, { must: 1, vx: ca * 260, vy: sa * 260 }); debris3Add(c.x1, c.y1, 10, 170, '#00f0ff');
}
function st3Ring(c) { // II: Apu schlägt aus acht Richtungen zugleich, Mondring dehnt sich aus
  var i, R = c.R, n = 8; for (i = 0; i < n; i++) { var a = i / n * TAU + c.a, dl = i * .016; r3After(P.x + cos(a) * R * .62, P.y + sin(a) * R * .62, .34, .85, i % 2 ? 'mg' : 'vi', dl); fx3('spray', P.x + cos(a) * R * .8, P.y + sin(a) * R * .8 - 4, a, 20, 46, .4, i % 2 ? 'mg' : 'wh', .95, { must: 1, dl: .06 + dl }); r3CrackLine(P.x + cos(a) * R * .3, P.y + sin(a) * R * .3 + 4, P.x + cos(a + .1) * R, P.y + sin(a + .1) * R + 4, 2.2, '#ff2bd6', 1.5); }
  fx3('ringfire', P.x, P.y, 0, R * .5, R * 1.55, .42, 'mg', 1, { must: 1, vr: 9 }); fx3('ringfire', P.x, P.y, 1, R * .3, R * 1.15, .5, 'vi', .8, { must: 1, vr: -7, dl: .05 }); r3Shock(P.x, P.y, R * 1.7, 'mg', .46); r3Shock(P.x, P.y, R * 1.1, 'wh', .3);
  fx3('gash', P.x, P.y + 4, rnd() * TAU, R * 1.06, R * 1.08, 1.5, 'mg', .9, { g: 1, v: 3, must: 1, n: 1 }); fx3('runes', P.x, P.y + 4, 0, R * .7, R * 1.12, .7, 'mg', .7, { g: 1, must: 1, vr: 2.4 }); debris3Add(P.x, P.y, 14, 190, '#ff2bd6');
}
var TO3 = [0, 0, 0];
function tor3At(T, q, g) { // Mittelpunkt und Radius des Rüssels auf Höhe q → TO3
  var end = T.end ? 1 + (T.t - T.d) * 3 : 1, t = realT, R = T.R; TO3[2] = R * (.24 + 1.02 * Math.pow(q, 1.25) + .22 * Math.pow(1 - q, 6)) * end; TO3[0] = T.x + sin(t * 5.2 + q * 3.6 + T.seed) * R * .34 * q - cos(T.a) * q * 12; TO3[1] = T.y + 3 - q * R * 3.1 * g; return TO3;
}
function tor3G(T) { return T.t < .18 ? T.t / .18 : 1; }
function tor3F(T) { return tor3G(T) * (T.t > T.d ? max(0, 1 - (T.t - T.d) / .35) : 1); }
function tor3Dark(T) { // III: fester, dunkler Rüssel im normalen Pass
  var g = tor3G(T), f = tor3F(T), i, n = 12, L = [], R = T.R; if (f <= .02) return; ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = .6 * f; ctx.fillStyle = '#04010c'; ctx.beginPath(); ctx.ellipse(T.x, T.y + 5, R * 1.3, R * .6, 0, 0, TAU); ctx.fill();
  for (i = 0; i <= n; i++) { var o = tor3At(T, i / n, g); L.push(o[0], o[1], o[2]); }
  var gr = ctx.createLinearGradient(T.x - R * 1.2, 0, T.x + R * 1.2, 0); gr.addColorStop(0, '#12051f'); gr.addColorStop(.28, '#5a3210'); gr.addColorStop(.42, '#9a5a14'); gr.addColorStop(.62, '#3c1a2c'); gr.addColorStop(1, '#0a0316');
  ctx.globalAlpha = .82 * f; ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(L[0] - L[2], L[1]); for (i = 1; i <= n; i++) ctx.lineTo(L[i * 3] - L[i * 3 + 2], L[i * 3 + 1]); ctx.ellipse(L[n * 3], L[n * 3 + 1], L[n * 3 + 2], L[n * 3 + 2] * .36, 0, PI, TAU); for (i = n; i >= 0; i--) ctx.lineTo(L[i * 3] + L[i * 3 + 2], L[i * 3 + 1]); ctx.ellipse(L[0], L[1], L[2], L[2] * .4, 0, 0, PI); ctx.fill();
  ctx.globalAlpha = .9 * f; ctx.fillStyle = '#0a0414'; ctx.beginPath(); ctx.ellipse(L[n * 3], L[n * 3 + 1], L[n * 3 + 2] * .94, L[n * 3 + 2] * .32, 0, 0, TAU); ctx.fill();
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}
function tor3Band(T, q, g, th, a0, a1, c, al, back) { // Windband als spitz auslaufende Sichel um den Rüssel
  var o = tor3At(T, q, g), x = o[0], y = o[1], rx = o[2] * 1.05, ry = rx * .36, m = 10, i, a, tl = .1 * sin(realT * 4 + q * 7); ctx.save(); ctx.translate(x, y); ctx.rotate(tl); ctx.beginPath();
  for (i = 0; i <= m; i++) { a = lerp(a0, a1, i / m); ctx[i ? 'lineTo' : 'moveTo'](cos(a) * rx, (back ? -1 : 1) * sin(a) * ry); }
  for (i = m; i >= 0; i--) { a = lerp(a0, a1, i / m); var w = th * sin(PI * i / m) * (.35 + .65 * i / m); ctx.lineTo(cos(a) * rx * (1 - .02 * w), (back ? -1 : 1) * sin(a) * ry - w); }
  ctx.closePath(); ctx.globalAlpha = al; ctx.fillStyle = cstr(c, 1); ctx.fill(); ctx.restore();
}
function tor3Light(T) {
  var g = tor3G(T), f = tor3F(T); if (f <= .02) return;
  var n = QG < .6 ? 12 : 20, k, q, t = realT, R = T.R, H = R * 3.1 * g, o;
  ctx.save(); ctx.translate(T.x, T.y + 5); ctx.scale(1, .5); ctx.rotate(-t * 2.2); ctx.globalAlpha = .55 * f; ctx.drawImage(txRunes('ye'), -R * 1.75, -R * 1.75, R * 3.5, R * 3.5); ctx.rotate(t * 11); ctx.globalAlpha = .6 * f; ctx.drawImage(txVortex('or'), -R * 1.15, -R * 1.15, R * 2.3, R * 2.3); ctx.restore();
  glowW('or', T.x, T.y - H * .4, R * 2.3, .3 * f); glowW('ye', T.x, T.y, R * 1.3, .4 * f);
  for (k = 0; k < n; k++) { // Bänder steigen auf und laufen um: vorne hell, hinten schwach
    q = (k / n + t * .55) % 1; var ph = t * (11 - 4 * q) + k * 2.4, s0 = ((ph % PI) + PI) % PI, ed = min(1, q * 6, (1 - q) * 5), c = k % 4 === 0 ? 'wh' : k % 4 === 2 ? 'ye' : k % 8 === 3 ? 'mg' : 'or', L = 1.5 + r3Hash(k, 3, 1) * 1.3, a1 = min(PI, s0 + L * .5), a0 = max(0, s0 - L * .5);
    tor3Band(T, q, g, R * (.13 + .2 * r3Hash(k, 1, 2)) * (.6 + q * .7), a0, a1, c, f * ed * (c === 'wh' ? .8 : .72), false);
    if (k % 2) tor3Band(T, q, g, R * .1, PI - a1, PI - a0, 'or', f * ed * .22, true);
  }
  for (k = 0; k <= 3; k++) { q = 1 - k * .06; o = tor3At(T, q, g); ctx.globalAlpha = f * (.8 - k * .2); ctx.strokeStyle = k ? '#ffb02e' : '#fff6c8'; ctx.lineWidth = 1.6 - k * .3; ctx.beginPath(); ctx.ellipse(o[0], o[1], o[2] * 1.03, o[2] * .37, 0, t * 9 % TAU, t * 9 % TAU + 4.4 - k * .5); ctx.stroke(); }
  for (k = 0; k < 8; k++) { // Klingen kreisen im Sturm
    q = (k * .125 + t * .42) % 1; o = tor3At(T, q, g); var an = t * 9 + k * TAU / 8, r2 = o[2] * 1.32, bx = o[0] + cos(an) * r2, by = o[1] + sin(an) * r2 * .36, fr = sin(an) > 0, tx = -sin(an) * (fr ? 20 : 12), ty = cos(an) * 7; r3Line(bx - tx, by - ty, bx + tx, by + ty, fr ? 5 : 2.6, k % 2 ? 'ye' : 'wh', f * (fr ? 1 : .4));
  }
  if (!T.end) { if (!(T.lt3 > t - .11)) { T.lt3 = t; var a = rnd() * TAU, rx = R * rr(1.1, 1.9), p = [T.x + rr(-6, 6), T.y - H * rr(.6, .95)], m; for (m = 1; m < 5; m++) p.push(lerp(p[0], T.x + cos(a) * rx, m / 5) + rr(-7, 7), lerp(p[1], T.y + sin(a) * rx * .6, m / 5) + rr(-5, 5)); zapArc(p[0], p[1], T.x + cos(a) * rx, T.y + sin(a) * rx * .6, 'ye', 3.4, .18); fx3('smoke', T.x + rr(-R, R) * .7, T.y + 4, rnd() * TAU, 8, 26, .5, 'wh', .55, { n: 1, v: floor(rnd() * 3), vx: rr(-60, 60), vy: -20 }); if (rnd() < .7) debris3Add(T.x + rr(-R, R) * .6, T.y, 1, 120, null); } }
  ctx.globalAlpha = 1;
}
function st3End(T, R2) { r3Pillar(T.x, T.y, R2 * .9, 'ye', .5); r3Pillar(T.x, T.y, R2 * .45, 'wh', .32); r3Boom(T.x, T.y - 6, R2 * .7, 'ye', true); r3Shock(T.x, T.y, R2 * 1.8, 'ye', .5); r3Shock(T.x, T.y, R2 * 1.2, 'or', .6, .07); fx3('ringfire', T.x, T.y, 0, R2 * .4, R2 * 1.5, .45, 'or', 1, { must: 1, vr: 8 }); groundCrack(T.x, T.y, R2 * 1.05, 11, '#ffd21f'); if (!T.st) r3Shake(2, .25); debris3Add(T.x, T.y, 26, 280, '#ffd21f'); }
function st3Ready(stg, win) { // Bereitschaft der nächsten Stufe: farbiger Bannkreis mit Restzeit + römische Ziffer
  var c = ST3C[stg], x = P.x, y = P.y + 5, R = 19 + sin(realT * 9), t = realT; ctx.save(); ctx.translate(x, y); ctx.scale(1, .64); ctx.rotate(t * 1.6 * (stg === 2 ? -1 : 1)); ctx.globalAlpha = .6; ctx.drawImage(txRunes(c), -R * 1.35, -R * 1.35, R * 2.7, R * 2.7); ctx.restore();
  ctx.globalAlpha = 1; ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, R * 1.45, R * .93, 0, -PI / 2, -PI / 2 + TAU * clamp(win, 0, 1)); ctx.stroke();
}
/* ---- Ulti-Dash: Apu schießt von Bildrand zu Bildrand ---- */
var UDA = [-.1, .46, -.52, .2, -.98, .84, -.3, 1.3, .03, -.72, .62, -1.35, .33, -.14, 1.02];
function ultLines(n, tg) { // n Bahnen durch die Gegner, jeweils von Rand zu Rand, abwechselnd hin und zurück
  var L = [], hw = VW / 2 + 34, hh = VH / 2 + 34, cx = P.x, cy = P.y, pt = VH > VW, i;
  for (i = 0; i < n; i++) {
    var e = tg.length ? tg[(i * 7) % tg.length] : null, px = e && abs(e.x - cx) < hw * .7 && abs(e.y - cy) < hh * .7 ? e.x - cx : rr(-.35, .35) * hw, py = e && abs(e.x - cx) < hw * .7 && abs(e.y - cy) < hh * .7 ? e.y - cy : rr(-.45, .45) * hh;
    var a = UDA[i % UDA.length] + (pt ? PI / 2 : 0) + (i % 2 ? PI : 0), c = cos(a), s = sin(a), tx1 = (hw - px) / c, tx2 = (-hw - px) / c, ty1 = (hh - py) / s, ty2 = (-hh - py) / s, f = min(max(tx1, tx2), max(ty1, ty2)), b = max(min(tx1, tx2), min(ty1, ty2));
    L.push({ ax: cx + px + c * b, ay: cy + py + s * b, bx: cx + px + c * f, by: cy + py + s * f, a: a });
  }
  return L;
}
function ultDashFx(c, i, tr, U) { // je Bahn: gleißende Schneise, Tempolinien, Druckwelle am Eintritt
  var ca = cos(c.a), sa = sin(c.a), k; fx3('spike', c.ax + ca * 30, c.ay + sa * 30, c.a, 40, 90, .16, 'wh', 1, { must: 1 });
  if (R3) { r3Shake(1.1 + tr * .3, .09); for (k = 0; k < (MOB ? 5 : 9); k++) { var q = rnd(), o = rr(-46, 46); fx3('cut', lerp(c.ax, c.bx, q) - sa * o, lerp(c.ay, c.by, q) + ca * o, c.a, rr(40, 90), rr(90, 170), rr(.14, .26), k % 3 ? (i % 2 ? U.c2 : U.cA) : 'wh', .5, { must: 1, vx: ca * 500, vy: sa * 500 }); } r3CrackLine(c.ax, c.ay + 8, c.bx, c.by + 8, 2.6, cstr(i % 2 ? U.c2 : U.cA, 1), 2.4); }
}
function ultBoomFx(tr, U) { // alle Bahnen reißen gleichzeitig auf
  for (var i = 0; i < cuts.length; i++) { var c = cuts[i], ca = cos(c.a || 0), sa = sin(c.a || 0); r3Rift(c.ax, c.ay, c.bx, c.by, 24 + tr * 7, i % 2 ? U.c2 : U.cA, i % 2 ? U.cA : 'wh', .62, i * .012); for (var k = 0; k < (MOB ? 3 : 6); k++) { var q = .15 + .7 * rnd(), s = rnd() < .5 ? 1 : -1; fx3('spray', lerp(c.ax, c.bx, q), lerp(c.ay, c.by, q), (c.a || 0) + s * PI / 2, 16, rr(44, 84), .36, i % 2 ? U.c2 : U.cA, .9, { must: k < 2, dl: .02 + rnd() * .1 }); } }
}
function r3SplitScreen() { // Bild zerspringt für einen Augenblick entlang des letzten Schnitts
  if (!R3 || !ult || !ult.ln || !ult.boom || lowQ || QG < .55) return; var q = (ult.t - ultTimes().tBoom) / .2; if (q < 0 || q >= 1) return;
  var a = -.42, d = 13 * DPR * (1 - q) * (1 - q), c = cos(a), s = sin(a), M = CW + CH, i; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (i = -1; i <= 1; i += 2) { ctx.save(); ctx.beginPath(); ctx.moveTo(CW / 2 - c * M, CH / 2 - s * M); ctx.lineTo(CW / 2 + c * M, CH / 2 + s * M); ctx.lineTo(CW / 2 + c * M - s * M * i, CH / 2 + s * M + c * M * i); ctx.lineTo(CW / 2 - c * M - s * M * i, CH / 2 - s * M + c * M * i); ctx.closePath(); ctx.clip(); ctx.drawImage(cv, c * d * i, s * d * i); ctx.restore(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (7 * (1 - q) + 1) * DPR; ctx.beginPath(); ctx.moveTo(CW / 2 - c * M, CH / 2 - s * M); ctx.lineTo(CW / 2 + c * M, CH / 2 + s * M); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
/* ---- Hauptwaffe Katana: Klingenglut, Bodenspur, Finisher ---- */
function drawKat3() {
  var k = G.kan, H = r3P; if (!H.tip || !katLv() || ult || katTier() === 3) return; var hx = P.x + H.hand[0], hy = H.fy + H.hand[1], tx = P.x + H.tip[0], ty = H.fy + H.tip[1], c = isKuro() ? 'mg' : katTier() === 2 ? 'mo' : 'cy'; if (!k) return; var o = katPose(k);
  if (o.ph === 1) { var q = o.f, gx = lerp(hx, tx, q), gy = lerp(hy, ty, q), z = 15 * sin(PI * min(1, q * .8 + .2)); ctx.globalAlpha = .95; ctx.drawImage(txSpike('wh'), gx - z, gy - z, z * 2, z * 2); r3Line(hx, hy, tx, ty, 3, c, .7); }
  else if (o.ph === 2 || o.ph === 3) { var f = o.ph === 3 ? 1 - o.f : 1; r3Line(hx, hy, tx + (tx - hx) * .16, ty + (ty - hy) * .16, 4, k.c || c, f * .8); r3Line(hx, hy, tx + (tx - hx) * .1, ty + (ty - hy) * .1, 1.3, 'wh', f); }
  ctx.globalAlpha = 1;
}
function slash3Fx(s, x, y) { // einmal je Hieb: Furche im Boden, Staub, beim Finisher Mondsplitter und Druckwelle
  if (QG < .45 || s.hs) return; var si = s.arc < 1.9 ? 0 : s.arc < 2.8 ? 1 : s.arc < 4.5 ? 2 : 3, big = s.big || s.w || s.dk, i, c = s.c === 'wh' ? 'cy' : s.c, R = s.r * 128 / 118;
  fx3('gash', x, y + 5, s.a, R * .96, R * .97, big ? 1 : .55, c, big ? .85 : .5, { g: 1, v: si, n: 1 });
  if (!big) return;
  fx3('ringfire', x, y, s.a, s.r * .7, s.r * 1.22, .24, c, s.w ? .75 : .4, { vr: 8 * s.dir });
  for (i = 0; i < 3; i++) { var a = s.a + (s.w ? i / 3 * TAU : (i - 1) * s.arc * .3); fx3('smoke', x + cos(a) * s.r * .8, y + sin(a) * s.r * .8 + 5, rnd() * TAU, 7, 20, .5, 'wh', .4, { n: 1, v: i, vx: cos(a) * 50, vy: sin(a) * 50 }); fx3('spray', x + cos(a) * s.r * .72, y + sin(a) * s.r * .72, a, 10, 24, .22, c, .7); }
}
/* ======================= Runde 17: übrige Waffen, Urek und Kyra im 3D-Look ======================= */
var STILL3 = {};
function r3Still(key, name, w, h, o) { if (STILL3[key]) return STILL3[key]; if (!r3Can()) return null; var c = W.L3.shot(name, w, h, o); if (c) STILL3[key] = c; return c; } // einmaliges Standbild eines Modells (Draufsicht)
function r3Flat(tex, x, y, R, rot, al, sq) { if (al <= .01) return; ctx.save(); ctx.translate(x, y); ctx.scale(1, sq || .62); if (rot) ctx.rotate(rot); ctx.globalAlpha = min(1, al); ctx.drawImage(tex, -R, -R, R * 2, R * 2); ctx.restore(); }
function r3Dir(tex, x, y, a, x0, y0, w, h, al) { if (al <= .01) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = min(1, al); ctx.drawImage(tex, x0, y0, w, h); ctx.restore(); }
function txCone(c) { // Druckwellen-Kegel (nach rechts): helle Front, faserige Schlieren
  return tx3('con' + c, 256, 256, function (g) {
    var C = COL[c] || COL.wh, W1 = [255, 255, 255], i; g.translate(0, 128); g.globalCompositeOperation = 'lighter'; SEEDR = 639;
    for (i = 0; i < 90; i++) { var a = (sr() + sr() - 1) * .52, r1 = 150 + sr() * 98 * (1 - abs(a) * .35), L = 40 + sr() * 150, w = 1 + sr() * 5, wh = sr() < .28, l = g.createLinearGradient(max(4, r1 - L), 0, r1, 0); l.addColorStop(0, rgba(C, 0)); l.addColorStop(.8, rgba(wh ? W1 : mixC(C, W1, sr() * .3), .5)); l.addColorStop(1, rgba(W1, .85)); g.save(); g.rotate(a); g.globalAlpha = .55; g.fillStyle = l; g.beginPath(); g.moveTo(max(4, r1 - L), 0); g.lineTo(r1 - 8, -w); g.lineTo(r1, 0); g.lineTo(r1 - 8, w); g.closePath(); g.fill(); g.restore(); }
    for (i = 0; i < 24; i++) { var b0 = -.5 + i * .0417, k = Math.pow(cos(b0 * 3), .8) || 0; g.globalAlpha = .75 * k; g.strokeStyle = rgba(C, 1); g.lineWidth = 16 * k; g.beginPath(); g.arc(0, 0, 226, b0, b0 + .045); g.stroke(); g.globalAlpha = k; g.strokeStyle = '#ffffff'; g.lineWidth = 5 * k; g.beginPath(); g.arc(0, 0, 232, b0, b0 + .045); g.stroke(); }
    var q = g.createRadialGradient(34, 0, 0, 34, 0, 34); q.addColorStop(0, rgba(mixC(C, W1, .6), .8)); q.addColorStop(1, rgba(C, 0)); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, -128, 80, 256);
  });
}
function txCrystal(v, c) { // Eiszacke (aufrecht, Fuß unten Mitte): Facetten, Glanzkante
  return tx3('cry' + v + c, 64, 160, function (g) {
    var ic = c === 'ic', bl = c === 'rd', A = ic ? '#0f4a86' : bl ? '#12000a' : '#5a1000', B = ic ? '#4ec4ff' : bl ? '#c40c2c' : '#ff6a14', D = ic ? '#d8f6ff' : bl ? '#ff8a7a' : '#ffe08a', E = ic ? '#1c7cc8' : bl ? '#3c0412' : '#b02800', x = 32 + [-6, 7, 0][v], w = [17, 14, 20][v], n = [3, 2, 4][v], i;
    function one(cx, base, top, hw, sh) { var mx = cx + sh; g.fillStyle = A; g.beginPath(); g.moveTo(cx - hw, base); g.lineTo(cx - hw * .8 + sh * .5, base - (base - top) * .62); g.lineTo(mx, top); g.lineTo(cx + hw * .8 + sh * .5, base - (base - top) * .55); g.lineTo(cx + hw, base); g.closePath(); g.fill();
      g.fillStyle = B; g.beginPath(); g.moveTo(cx - hw * .8, base); g.lineTo(cx - hw * .6 + sh * .5, base - (base - top) * .6); g.lineTo(mx, top + 4); g.lineTo(cx - hw * .05 + sh * .3, base); g.closePath(); g.fill();
      g.fillStyle = E; g.beginPath(); g.moveTo(cx - hw * .05 + sh * .3, base); g.lineTo(mx, top + 4); g.lineTo(cx + hw * .62 + sh * .5, base - (base - top) * .53); g.lineTo(cx + hw * .8, base); g.closePath(); g.fill();
      g.strokeStyle = D; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx - hw * .05 + sh * .3, base - 4); g.lineTo(mx, top + 3); g.stroke(); g.globalAlpha = .6; g.fillStyle = D; g.beginPath(); g.moveTo(cx - hw * .6, base - 12); g.lineTo(cx - hw * .46 + sh * .4, base - (base - top) * .56); g.lineTo(cx - hw * .3 + sh * .4, base - (base - top) * .5); g.closePath(); g.fill(); g.globalAlpha = 1; }
    for (i = 1; i < n; i++) one(x + (i % 2 ? -1 : 1) * (9 + i * 4), 154, 92 - i * 5 + v * 7, w * .46, (i % 2 ? -1 : 1) * 9); one(x, 157, 6, w, [5, -6, 2][v]);
  });
}
function txGeyser(v) { // Lava-Fontäne
  return tx3('gey' + v, 80, 160, function (g) { g.globalCompositeOperation = 'lighter'; SEEDR = 71 + v * 19; for (var i = 0; i < 34; i++) { var h = 40 + sr() * 112, x = 40 + (sr() - .5) * 30, x2 = 40 + (x - 40) * (1.2 + sr() * 1.4) + (sr() - .5) * 14, w = 3 + sr() * 8, l = g.createLinearGradient(0, 156, 0, 156 - h); l.addColorStop(0, 'rgba(255,245,200,.7)'); l.addColorStop(.35, 'rgba(255,150,30,.6)'); l.addColorStop(.8, 'rgba(230,50,8,.4)'); l.addColorStop(1, 'rgba(160,10,0,0)'); g.globalAlpha = .5; g.fillStyle = l; g.beginPath(); g.moveTo(x - w, 157); g.quadraticCurveTo(x - w * .6, 156 - h * .5, x2, 156 - h); g.quadraticCurveTo(x + w * .8, 156 - h * .5, x + w, 157); g.closePath(); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; var m = g.createLinearGradient(0, 112, 0, 158); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000'); g.fillStyle = m; g.fillRect(0, 112, 80, 48); });
}
/* ---- Umlaufende Klingen, Granaten, Würfe ---- */
function orb3Draw(D, light) {
  var L = W.L3, i, t = realT, nm = D.axe ? 'w_axe' : 'w_drone'; ctx.imageSmoothingEnabled = true;
  for (i = 0; i < D.cnt; i++) {
    var a = G.droneA + i / D.cnt * TAU, x = P.x + cos(a) * D.orb, y = P.y + sin(a) * D.orb, k = D.hr / (D.axe ? 14 : 6);
    if (!light) { ctx.globalAlpha = .4; ctx.fillStyle = '#03020a'; ctx.beginPath(); ctx.ellipse(x, y + 7, D.hr * 1.1, D.hr * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; if (!L.draw(ctx, nm, x, y, 0, t * (D.axe ? 2.6 : 5) + i * .3, 0, D.axe ? 1.15 * k : .85 * k)) L.want(nm); continue; }
    var R = D.orb * 1.12, c = D.axe ? 'lx' : 'li'; // Klingenschweif auf der Kreisbahn
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(a + .1); ctx.globalAlpha = D.axe ? .26 : .14; ctx.drawImage(txSlash(c, 0), -R, -R, R * 2, R * 2); ctx.restore(); if (D.axe) { ctx.globalAlpha = .1; var z = 12 * k; ctx.drawImage(txVortex(c), x - z * 1.4, y - z * 1.4, z * 2.8, z * 2.8); }
  }
  ctx.globalAlpha = 1; if (!light) ctx.imageSmoothingEnabled = false;
}
function proj3Dark(p) { // → true, wenn gezeichnet
  if (p.k === 'nade') { ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .45; ctx.fillStyle = '#03020a'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 4.5, 2.2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; if (!W.L3.draw(ctx, 'w_nade', p.x, p.y - p.h, 0, realT * 2.4 + p.x * .01, 0, 1)) W.L3.want('w_nade'); ctx.imageSmoothingEnabled = false; return true; }
  return false;
}
function dag3(x, y, a, sc, al) { var im = r3Still('dag', 'blade_dag', 200, 200, { bw: 40, bh: 40, fy: .5, el: .08, noShadow: true, out: .3 }); if (!im) return; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = al; ctx.drawImage(im, -26 * sc, -20 * sc, 40 * sc, 40 * sc); ctx.restore(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; }
var B3SH = { card: 'b_card', coin: 'b_coin', note: 'b_note', bottle: 'b_bottle' };
function bul3(b) { var n = B3SH[b.sh]; if (!n) { r3Bul(b); return; } ctx.imageSmoothingEnabled = true; if (!W.L3.draw(ctx, n, b.x, b.y, 0, realT * 1.6 + b.x * .004, 0, 1)) { W.L3.want(n); r3Bul(b); } ctx.imageSmoothingEnabled = false; }
function emp3(x, y, r, et) { // Energiefeld: Bannkreis am Boden, wandernde Entladungen, Kuppelrand
  var c = et === 2 ? 'eb' : 'bl', t = realT, i; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .3; ctx.fillStyle = et === 2 ? '#0a1a4a' : '#081038'; ctx.beginPath(); ctx.ellipse(x, y, r, r, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter';
  r3Flat(txRunes(c), x, y, r * 1.02, t * .5, .16, 1); r3Flat(txVortex(c), x, y, r * 1.0, -t * 1.4, .1, 1); r3Flat(txShock(c), x, y, r * (1.04 + .02 * sin(t * 6)), 0, .28, 1); var p = (t * .8) % 1; r3Flat(txShock(et === 2 ? 'ebx' : 'eb'), x, y, r * p, 0, .24 * (1 - p), 1);
  if (!emp3.t || realT - emp3.t > .3) { emp3.t = realT; var ea = rnd() * TAU, eb = ea + rr(.5, 1) * (rnd() < .5 ? -1 : 1); if (bolts.length < 30) bolts.push({ p: [0, 0, 1, 1], h: [x + cos(ea) * r * .98, y + sin(ea) * r * .98, x + cos((ea + eb) / 2) * r * .9, y + sin((ea + eb) / 2) * r * .9, x + cos(eb) * r * .98, y + sin(eb) * r * .98], l: .2, m: .2, c: 'eb', w: 1.8, k: .6 }); } // Entladung läuft als echter Blitz am Rand entlang
  if (QG > 9) for (i = 0; i < (et === 2 ? 5 : 3); i++) { var a = i * 2.1 + floor(t * 11 + i * 3) * 1.7, q = r * .97, s = 6 + 5 * r3Hash(i, floor(t * 11 + i * 3), 2); ctx.globalAlpha = .8; ctx.drawImage(txSpike('ebx'), x + cos(a) * q - s, y + sin(a) * q - s, s * 2, s * 2); r3Line(x + cos(a) * q, y + sin(a) * q, x + cos(a + .35) * q * .82, y + sin(a + .35) * q * .82, 1.6, 'ebx', .8); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
}
function rarity3(cy) {
  var i, t = realT, cmax = QG >= .9 ? 99 : round(4 + 16 * QG), cn = 0;
  for (i = 0; i < clouds.length && cn < cmax; i++) { // Seuchenwolken: brodelnde Schwaden
    var cl = clouds[i], cf = min(1, cl.t * 3) * min(1, (cl.d - cl.t) * 2), r = cl.r; if (cl.x + r * 1.5 < camX || cl.x - r * 1.5 > camX + VW || cl.y + r * 1.5 < cy || cl.y - r * 1.5 > cy + VH) continue; cn++;
    r3Flat(txVortex('tg'), cl.x, cl.y + 2, r * 1.15, t * 1.2 + cl.ph, .45 * cf); r3Dir(txFire('gr', 0), cl.x, cl.y, cl.ph + t * .5, -r, -r, r * 2, r * 2, .55 * cf); r3Dir(txFire('dr', 1), cl.x + sin(t * 1.7 + cl.ph) * r * .3, cl.y - r * .15, -t * .6 + cl.ph, -r * .75, -r * .75, r * 1.5, r * 1.5, .5 * cf);
  }
  for (i = 0; i < hass.length; i++) { // Hass-Säulen
    var h = hass[i], hf = min(1, h.t * 5) * min(1, (h.d - h.t) * 4), w = h.r * (1.5 + .25 * sin(t * 40 + i)); if (!h.f3) { h.f3 = 1; r3Shock(h.x, h.y, h.r * 2.6, 'hr', .35); fx3('spike', h.x, h.y, .4, h.r, h.r * 2.6, .2, 'wh', .5, { must: 1 }); fx3('gash', h.x, h.y + 2, 0, h.r * 1.3, h.r * 1.35, 1.4, 'hr', .9, { g: 1, v: 3, n: 1 }); debris3Add(h.x, h.y, 6, 170, '#ff3050'); }
    ctx.globalAlpha = hf; ctx.drawImage(txBeam('hr'), h.x - w, cy - 10, w * 2, h.y - cy + 10); ctx.globalAlpha = hf; ctx.drawImage(txBeam('wh'), h.x - w * .35, cy - 10, w * .7, h.y - cy + 10); r3Flat(txVortex('hr'), h.x, h.y, h.r * 2, t * 7 + i, .8 * hf); glowW('rd', h.x, h.y, h.r * 2.4, .6 * hf);
  }
  for (i = 0; i < rcuts.length; i++) { var c = rcuts[i]; if (!c.f3) { c.f3 = 1; r3Rift(c.ax, c.ay, c.bx, c.by, c.w * .8, 'rd', 'or', .55); r3CrackLine(c.ax, c.ay + 4, c.bx, c.by + 4, 2.6, '#ff2650', 1.8); for (var k = 0; k < 4; k++) { var q = .2 + .6 * rnd(), sa = atan2(c.by - c.ay, c.bx - c.ax) + (rnd() < .5 ? 1 : -1) * PI / 2; fx3('spray', lerp(c.ax, c.bx, q), lerp(c.ay, c.by, q), sa, 14, 48, .3, k % 2 ? 'or' : 'rd', .9); } } }
  for (i = 0; i < thrusts.length; i++) { // Stiche: Lanze aus Licht mit Durchschlag
    var th = thrusts[i], tf = 1 - th.t / th.d, e = min(1, th.t / (th.d * .3)), ex = lerp(th.x1, th.x2, e), ey = lerp(th.y1, th.y2, e), a = atan2(th.y2 - th.y1, th.x2 - th.x1), z = th.w * 2.4 + 6;
    r3Dir(txCut(th.c), th.x1, th.y1, a, 0, -th.w * 1.1, sqrt((ex - th.x1) * (ex - th.x1) + (ey - th.y1) * (ey - th.y1)), th.w * 2.2, .7 * tf); r3Dir(txMoon(th.c), ex, ey, a, -z * 1.3, -z * .8, z * 1.6, z * 1.6, .55 * tf); if (!th.f3) { th.f3 = 1; fx3('spike', th.x2, th.y2, a, 4, 11, .12, th.c, .6, { dl: th.d * .25 }); }
  }
  ctx.globalAlpha = 1;
}
function kuro3() { // Rabenschnitte: schwarzer Riss mit Neonkanten
  for (var i = 0; i < kcuts.length; i++) { var c = kcuts[i]; if (c.t < 0) { r3Line(c.ax, c.ay, c.bx, c.by, 1.4, 'mg', .5 * (1 + c.t / .3)); continue; } if (!c.f3) { c.f3 = 1; r3Rift(c.ax, c.ay, c.bx, c.by, max(3, c.w * .45), 'mg', 'cy', c.d * 1.3); } }
  for (i = 0; i < nfeath.length; i++) { var fe = nfeath[i], fa = min(1, fe.l / fe.m * 2), cr = cos(fe.r) * 4.5, s = sin(fe.r) * 4.5; r3Line(fe.x - cr, fe.y - s, fe.x + cr, fe.y + s, 1.5, fe.c, fa); }
  ctx.globalAlpha = 1;
}
function book3() { // Dean's Darmbakterien: Seuchen-Magie
  bookPos(bkp); var t = realT, N = G.nova, i, x = bkp[0], y = bkp[1]; glowW('tg', x, y, 17, .45 + .1 * sin(t * 8)); r3Flat(txRunes('tg'), x, y + 9, 15, t * 1.4, .7, .5); for (i = 0; i < 3; i++) { var ra = t * 3 + i / 3 * TAU; r3Line(x + cos(ra) * 12, y + sin(ra) * 6, x + cos(ra - .5) * 12, y + sin(ra - .5) * 6, 1.6, i % 2 ? 'rd' : 'tg', 1); }
  if (G.bk) { var bf = 1 - G.bk.t / .35, z = 14 + 16 * (1 - bf); r3Dir(txSpike(G.bk.m === 2 ? 'rd' : 'tg'), x, y, .3, -z, -z, z * 2, z * 2, bf); }
  if (!N) { ctx.globalAlpha = 1; return; }
  if (!N.slam) { var k = min(1, N.t / NOVA_UP), w = lerp(4, 34, easeOut(k)) * (.92 + .08 * sin(t * 40)); if (!N.f3) { N.f3 = 1; r3Focus(.5, 1.5); } r3Flat(txVortex('tg'), P.x, P.y + 4, 40 + 60 * k, -t * 5, .7 * k); ctx.globalAlpha = k; ctx.drawImage(txBeam('tg'), x - w, camY - 10, w * 2, y - camY + 10); ctx.drawImage(txBeam('wh'), x - w * .3, camY - 10, w * .6, y - camY + 10); glowW('tg', x, y, 46 * k, .8 * k); z = 12 + 22 * k; r3Dir(txSpike('rd'), x, y, t * 2, -z, -z, z * 2, z * 2, .8 * k); return void (ctx.globalAlpha = 1); }
  if (!N.f4) { N.f4 = 1; r3Shock(N.x, N.y, N.R * 1.1, 'tg', .55); r3Shock(N.x, N.y, N.R * .8, 'rd', .65, .07); r3Shock(N.x, N.y, N.R * .5, 'wh', .3); fx3('ringfire', N.x, N.y, 0, N.R * .2, N.R * 1.05, .6, 'gr', 1, { must: 1, vr: 5 }); fx3('spike', N.x, N.y - 6, .3, 40, N.R * .7, .24, 'wh', .5, { must: 1 }); for (i = 0; i < 9; i++) { ra = i / 9 * TAU; fx3('fire', N.x + cos(ra) * N.R * .4, N.y + sin(ra) * N.R * .36, ra, 18, 52, .6, i % 3 ? 'gr' : 'rd', .9, { dl: .03 + i * .012, v: i % 3, vy: -22, must: 1 }); fx3('spray', N.x + cos(ra) * 30, N.y + sin(ra) * 24, ra, 30, N.R * .55, .36, i % 2 ? 'tg' : 'wh', .85, { must: 1 }); } fx3('scorch', N.x, N.y, 0, N.R * .6, N.R * .64, 4, 'wh', .9, { g: 1, n: 1, flat: .75, must: 1 }); debris3Add(N.x, N.y, 34, 300, '#7dff3a'); r3Shake(2.2, .3); r3Pillar(N.x, N.y, 60, 'tg', .5); }
  ctx.globalAlpha = 1;
}
/* Henk's Hass: Schatten als eigene 3D-Figuren (gleiche Haltung wie der Held, blutrot), Riesendolche aus dem Boden */
var SHE3 = [];
function shades3Prep(t) {
  var L = W.L3, A = G.shades, i, H = r3P, max3 = MOB || QG < .6 ? 2 : 4; if (!A || !r3H) return;
  for (i = 0; i < A.length; i++) {
    var s = A[i]; s.hs3 = 1; s.E = null; if (s.k < 0) continue; if (i >= max3) { s.E = SHE3[i % max3]; continue; }
    var m = r3H.m, cut = s.ph === 2 ? easeOut(min(1, s.k * 1.6)) : 0, p = { q: .2, t: t + s.i, run: s.ph === 1 ? 1 : .3, vx: 1, vz: 0, dash: s.ph === 1 ? 1 : 0, sw: 0, dir: s.sd, act: 1 }, E = SHE3[i] || (SHE3[i] = {}), b;
    if (G.char === 'apu') { p.dual = p.bare = true; p.e = 1; p.ba = s.sd * (s.ph === 2 ? lerp(1.5, -1.5, cut) : 1.5); b = L.apuBones(m, p); }
    else if (G.char === 'kyra') { p.away = true; b = L.kyraBones(m, p); } else { p.pn = s.ph === 2 ? 1 : 0; p.side = s.sd; b = L.urekBones(m, p); }
    var sc = pScale() * 1.16; E.m = m; E.b = b; E.yaw = s.a; E.px = S * min(1.3, sc); E.sc3 = sc; E.lift = 0; E.fc = [.35, 0, .04]; E.flash = .16; E.tint = [.5, .06, .12]; E.ra = [1.6, .1, .24]; E.rb = [1.6, .04, .16]; E.rect = null;
    var ms = (m.sc || 1) * sc; E.hR = r3Pt(b.blade || b.haR, [1, 0, 0], s.a, ms); E.hL = r3Pt(b.blade2 || b.haL, [1, 0, 0], s.a, ms); E.sw = s.ph === 2 ? s.sd * lerp(1.5, -1.5, cut) : 0;
    r3L.push(E); s.E = E;
  }
}
function shade3(s) {
  var E = s.E, al = s.ph === 3 ? 1 - min(1, s.k) : s.ph === 0 ? min(1, s.k * 2) : 1, y = s.y + 7 - s.z; if (!E || !E.rect) return;
  ctx.globalAlpha = .4 * al; ctx.fillStyle = '#14000a'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 10, 4.4, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glowW('hr', s.x, y - 13, 32, .85 * al); ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = .95 * al; W.L3.put(ctx, E, s.x, y - (s.ph === 3 ? 10 * s.k : 0), E.sc3);
  if (E.hR && s.ph < 3) { dag3(s.x + E.hR[0], y + E.hR[1], s.a + .35 + E.sw, 1.6, al); dag3(s.x + E.hL[0], y + E.hL[1], s.a - .35 + E.sw, 1.6, al); ctx.imageSmoothingEnabled = true; }
  ctx.globalAlpha = 1;
}
function blade3(q) { // Riesendolch: schießt hoch, steht, versinkt
  if (q.t < 0) return; var im = r3Still('dagB', 'blade_dag', 420, 420, { bw: 40, bh: 40, fy: .5, el: .08, noShadow: true, out: .22 }); if (!im) return;
  var u = q.t < .07 ? q.t / .07 : q.t > q.d - .2 ? max(0, (q.d - q.t) / .2) : 1, h = 14 * q.sc; u = u * u * (3 - 2 * u);
  if (!q.f3) { q.f3 = 1; fx3('scorch', q.x, q.y + 1, 0, 12, 14, 1.2, 'wh', .8, { g: 1, n: 1, flat: .6 }); }
  ctx.save(); ctx.beginPath(); ctx.rect(q.x - 90, q.y - 170, 180, 171); ctx.clip(); ctx.translate(q.x, q.y + 2 + h * (1 - u)); ctx.rotate(-PI / 2 + q.ln); ctx.globalAlpha = 1; ctx.drawImage(im, -20 * q.sc - 1.5 * q.sc, -20 * q.sc, 40 * q.sc, 40 * q.sc); ctx.restore();
}
function txMark() { // Blutmal: gekreuzte Schnitte
  return tx3('hmk', 64, 64, function (g) { g.translate(32, 32); for (var i = 0; i < 2; i++) { g.save(); g.rotate(i ? -.8 : .8); [[7.5, '#1a0008', 1], [5, '#ff1e3c', 1], [1.8, '#ffd8dc', .95]].forEach(function (w) { g.globalAlpha = w[2]; g.fillStyle = w[1]; g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(0, -w[0], 28, 0); g.quadraticCurveTo(0, w[0], -28, 0); g.fill(); }); g.restore(); } });
}
function dagger3() { // Lichtpass: Klingen auf den Sicheln, Sprungspuren, Male, Hass-Ring, Dolchwald-Glut
  var t = realT, i, s, S2 = G.storm, k, A = G.shades || [], n = 0, cap = round(36 * QG), ly = apuDrawY();
  for (i = 0; i < slashes.length; i++) { s = slashes[i]; if (!s.hs || s.t < 0 || s.t > s.d + .04) continue; k = min(1, s.t / s.d); var e0 = 1 - (1 - k) * (1 - k) * (1 - k), ld = s.a - s.dir * s.arc / 2 + s.dir * s.arc * e0; dag3(P.x + cos(ld) * s.r * .72, P.y + 1 + sin(ld) * s.r * .72, ld + s.dir * .5, 1.9, .95); ctx.globalCompositeOperation = 'lighter'; }
  ctx.imageSmoothingEnabled = true;
  if (!ult) for (i = 0; i < A.length; i++) { s = A[i]; if (s.k < 0) continue; if (s.ph === 1) r3Line(s.x0, s.y0 - 5, s.x, s.y - 5 - s.z, 7, 'hr', .95); else if (s.ph === 2) r3Line(s.x0, s.y0 - 5, s.x1, s.y1 - 5, 4 * (1 - s.k), 'rd', 1 - s.k); }
  ctx.globalCompositeOperation = 'source-over';
  for (i = 0; i < en.length && n < cap; i++) { var e = en[i]; if (e.dead || !(e.hmT > G.t) || !e.hm || e.x < camX || e.x > camX + VW || e.y < camY || e.y > camY + VH) continue; n++; k = (3.2 + 1.5 * e.hm) * (e.boss ? 2 : e.big ? 1.4 : 1) * (1 + .1 * sin(t * 9 + e.id)); ctx.globalAlpha = min(1, (e.hmT - G.t) * 2) * (.5 + .16 * e.hm); ctx.drawImage(txMark(), e.x - k, e.y - 5 - (e.boss ? 14 : 0) - k, k * 2, k * 2); }
  ctx.globalCompositeOperation = 'lighter';
  var rg = G.rage > 0, h = rg ? min(1, G.rage / RAGE_T) : G.hate || 0, gy = P.y + 5, r0 = 14 * r3H_sc(); // Hass-Anzeige: Bogen um die Füße, füllt sich mit Kills
  ctx.lineCap = 'round'; ctx.strokeStyle = cstr('hr', 1); ctx.globalAlpha = .22; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(P.x, gy, r0, r0 * .64, 0, 0, TAU); ctx.stroke();
  if (h > .01) { ctx.globalAlpha = rg ? .8 + .2 * sin(t * 18) : .85; ctx.lineWidth = rg ? 3.4 : 2.6; ctx.beginPath(); ctx.ellipse(P.x, gy, r0, r0 * .64, 0, -PI / 2, -PI / 2 + TAU * h); ctx.stroke(); ctx.globalAlpha = .8; ctx.strokeStyle = '#ffc8d0'; ctx.lineWidth = .8; ctx.stroke(); } ctx.lineCap = 'butt';
  if (rg) { glowW('hr', P.x, ly - 6, 34 + 4 * sin(t * 14), .55); r3Flat(txVortex('hr'), P.x, gy, 30, t * 7, .5); }
  if (S2 && !S2.slam) { k = min(1, S2.t / WALD_UP); r3Flat(txVortex('hr'), P.x, gy, 90 - 50 * k, -t * 12, .8 * k); glowW('hr', P.x, ly - 8, 20 + 34 * k, .8 * k); }
  if (G.blades) for (i = 0; i < G.blades.length; i++) { s = G.blades[i]; if (s.t < 0) continue; k = min(1, (s.d - s.t) / .25); glowW('hr', s.x, s.y - 2, 9 * s.sc, .7 * k); }
  ctx.globalAlpha = 1;
}
function r3H_sc() { return r3H ? r3H.sc3 : 1; }

/* ---- Urek ---- */
function r3Hands() { return r3P.hR && r3P.hL ? [r3P.hR, r3P.hL] : null; }
function fistStill(fire) { return fire ? r3Still('ffist', 'w_firefist', 384, 256, { bw: 44, bh: 29.3, fy: .5, el: 1.42, noShadow: true, out: .35, ra: [1, .5, .1], rb: [1, .2, .05] }) : r3Still('gfist', 'w_fist', 384, 256, { bw: 44, bh: 29.3, fy: .5, el: 1.42, noShadow: true, out: 0, ra: [1, .8, .3], rb: [1, .5, .1] }); }
function txDrill(c, ph) { // Stoßlanze (nach rechts): gewundene Energiestränge laufen spitz zu, vordere hell, hintere dunkel · 4 Phasen
  return tx3('drl' + c + ph, 320, 128, function (g) {
    var C = COL[c] || COL.au, W1 = [255, 255, 255], n = 3, i, j, u; g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    function R(u) { return 50 * Math.pow(sin(PI * min(1, .1 + u * .9)), .7) * (1 - u * .55); } function X(u) { return 8 + u * 300; }
    var l = g.createLinearGradient(0, 0, 320, 0); l.addColorStop(0, rgba(C, 0)); l.addColorStop(.3, rgba(C, .34)); l.addColorStop(.7, rgba(C, .62)); l.addColorStop(1, rgba(mixC(C, W1, .4), .9)); g.fillStyle = l; g.beginPath(); g.moveTo(X(0), 64); for (j = 0; j <= 20; j++) g.lineTo(X(j / 20), 64 - R(j / 20) * .8); for (j = 20; j >= 0; j--) g.lineTo(X(j / 20), 64 + R(j / 20) * .8); g.fill();
    for (i = 0; i < n; i++) for (j = 0; j < 46; j++) { u = j / 46; var a0 = i / n * TAU + ph / 4 * TAU / n + u * u * 2 + u * 3.4, a1 = a0 + (4 * u + 3.4) / 46, z = cos(a0), f = z > 0, w = (f ? 17 : 5) * (.2 + .8 * sin(PI * u)) * (.35 + .65 * abs(z)); g.globalAlpha = min(1, u * 2.6) * (f ? .34 : .2); g.strokeStyle = rgba(mixC(C, W1, f ? .1 : 0), 1); g.lineWidth = w; g.beginPath(); g.moveTo(X(u), 64 + R(u) * sin(a0)); g.lineTo(X(u + 1 / 46), 64 + R(u + 1 / 46) * sin(a1)); g.stroke(); if (z > .35) { g.globalAlpha = min(1, u * 2) * (z - .35); g.strokeStyle = '#ffffff'; g.lineWidth = w * .24; g.stroke(); } }
    g.globalAlpha = 1; l = g.createLinearGradient(120, 0, 316, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, '#ffffff'); g.fillStyle = l; g.beginPath(); g.moveTo(120, 64); g.quadraticCurveTo(250, 54, 318, 64); g.quadraticCurveTo(250, 74, 120, 64); g.fill();
  });
}
function txClaw(c) { // vier Klingenrisse (nach rechts), leicht gefächert
  return tx3('claw' + c, 288, 192, function (g) {
    var C = COL[c] || COL.au, W1 = [255, 255, 255], i, k; g.globalCompositeOperation = 'lighter';
    for (i = 0; i < 4; i++) { var y0 = 60 + i * 24, y1 = 18 + i * 52, x1 = 250 + (i === 1 || i === 2 ? 34 : 0), x0 = 14 + abs(i - 1.5) * 14, cx = 150, cy = (y0 + y1) / 2 + (i - 1.5) * 10; for (k = 0; k < 6; k++) { var h = 10 * (1 - k / 6) + .5; g.globalAlpha = k > 4 ? 1 : .24; g.fillStyle = k > 4 ? '#ffffff' : rgba(mixC(C, W1, k * .14), 1); g.beginPath(); g.moveTo(x0 + k * 5, y0); g.quadraticCurveTo(cx, cy - h * 1.3, x1, y1); g.quadraticCurveTo(cx, cy + h * 1.3, x0 + k * 5, y0); g.fill(); } }
  });
}
function mach3(x, y, a, r, c, al, k) { if (al <= .02) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k || .3, 1); ctx.globalAlpha = min(1, al); ctx.drawImage(txShock(c), -r, -r, r * 2, r * 2); ctx.restore(); } // Überschallring quer zur Schlagrichtung
function drill3(x0, y0, a, L, h, c, al) { r3Dir(txDrill(c, floor(realT * 30) % 4), x0, y0, a, 0, -h / 2, L, h, al); }
function fist3Fx() { // Lichtpass: Stoßlanze aus dem Panzerhandschuh, Überschallringe, Entladung; jeder dritte Schlag reißt mit der Drachenklaue
  var i, k, p, t = realT, fl = isFlut();
  if (!ult) for (i = 0; i < fpunch.length; i++) {
    p = fpunch[i]; var f = p.t / p.d, a = p.a, ca = cos(a), sa = sin(a), Hs = r3Hands(), Hd = Hs && Hs[p.side > 0 ? 0 : 1], c = fl ? 'or' : 'au', c2 = fl ? 'rd' : 'vi', rg = p.r * (p.big ? 1.02 : .95), tx = P.x + ca * rg, ty = P.y - 3 + sa * rg;
    if (Hd && !(f > .3 && p.hx != null)) { p.hx = Hd[0]; p.hy = r3P.fy + Hd[1] - P.y; } var hx = P.x + (p.hx == null ? ca * 8 : p.hx), hy = P.y + (p.hx == null ? sa * 8 - 6 : p.hy), da = atan2(ty - hy, tx - hx), dl = sqrt((tx - hx) * (tx - hx) + (ty - hy) * (ty - hy));
    if (!p.f3) { p.f3 = 1; var mx = P.x + ca * rg * .8, my = P.y - 3 + sa * rg * .8;
      fx3('spray', mx, my, a, 10, p.r * (p.big ? .7 : .42), .2, c, p.big ? .55 : .8, { must: p.big, dl: .04 }); fx3('shock', mx, my + 3, 0, 6, p.r * (p.big ? .7 : .34), .24, p.big ? c2 : c, p.big ? .9 : .45, { flat: .7, dl: .04 });
      for (k = 0; k < (p.big ? 4 : p.crit ? 2 : 1); k++) { var za = a + rr(-.62, .62) * (p.big ? 1 : .7), zr = p.r * rr(.95, 1.25); zapArc(P.x + ca * p.r * .35, P.y - 3 + sa * p.r * .35, P.x + cos(za) * zr, P.y - 3 + sin(za) * zr, k % 2 ? c2 : c, p.big ? 3.4 : 2.2, p.big ? .26 : .18); }
      if (p.big) { fx3('spike', mx, my, a, 12, p.r * .5, .14, c, .5, { must: 1, dl: .04 }); for (k = -1; k < 2; k++) r3CrackLine(P.x + ca * 18, P.y + sa * 18 + 4, P.x + cos(a + k * .34) * p.r * (k ? .95 : 1.12), P.y + sin(a + k * .34) * p.r * (k ? .95 : 1.12) + 4, k ? 2.2 : 3.2, k ? '#a84aff' : '#ffa020', 1.4); debris3Add(mx, my, 10, 200, '#ffb030'); for (k = 0; k < 3; k++) fx3('smoke', mx + rr(-10, 10), my + rr(-6, 6), rnd() * TAU, 9, 26, .5, 'wh', .5, { n: 1, v: k, vx: ca * 90 + rr(-30, 30), vy: sa * 90 }); if (fl) fx3('fire', mx, my, a, 14, 40, .34, 'or', 1, { must: 1, v: 1 }); }
      else if (rnd() < .5) debris3Add(mx, my, 2, 120, '#ffb030'); }
    // Lanze schießt vor (0–25 %), steht kurz, löst sich dann von hinten nach vorn auf
    var g = easeOut(min(1, f / .26)), q = max(0, (f - .34) / .66), al = f < .34 ? 1 : Math.pow(1 - q, 1.4), x0 = hx + (tx - hx) * q * .62, y0 = hy + (ty - hy) * q * .62, L = dl * (g - q * .62) * 1.06, h = p.r * (p.big ? .62 : .36) * (1 - q * .45);
    if (L > 4) { drill3(x0, y0, da, L, h, c, p.big ? .5 * al : al); if (p.big) drill3(x0, y0, da, L * .92, h * 1.4, c2, .2 * al); else if (p.crit) drill3(x0, y0, da, L * .9, h * 1.5, 'wh', .35 * al); }
    for (k = 0; k < (p.big ? 3 : 2); k++) { var u = p.big ? [.38, .66, .94][k] : [.5, .88][k], s = clamp((f - u * .24) / .6, 0, 1); if (s > 0 && s < 1) mach3(hx + (tx - hx) * (u + s * .1), hy + (ty - hy) * (u + s * .1), da, p.r * (p.big ? .2 + .1 * k : .13 + .05 * k) * (.5 + 1.1 * easeOut(s)), k % 2 ? c2 : c, .95 * (1 - s) * (1 - s * .3)); }
    if (p.big) { // Drachenklaue: vier Risse über den ganzen Kegel, Klaue als Lichtgestalt voran
      var cg = easeOut(min(1, max(0, f - .04) / .3)), ce = f < .4 ? min(1, f / .06) : max(0, 1 - (f - .4) / .6), W0 = p.r * 1.24, H0 = p.r * 1.2; if (cg > .02) { ctx.save(); ctx.translate(P.x, P.y - 3); ctx.rotate(a); ctx.scale(cg, p.side < 0 ? -1 : 1); ctx.globalAlpha = ce * .7; ctx.drawImage(txClaw(c), p.r * .08, -H0 * .5, W0 * .92, H0); ctx.globalAlpha = ce * .22; ctx.drawImage(txClaw(c2), p.r * .02, -H0 * .56, W0 * .96, H0 * 1.12); ctx.restore(); }
      var im = fistStill(fl), Lc = p.r * .78, dc = p.r * (.42 + .42 * g); if (im && f < .62) { ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'source-over'; r3Dir(im, P.x + ca * dc, P.y - 4 + sa * dc, a, -Lc * .62, -Lc * .333, Lc, Lc * .667, .9 * (f < .3 ? 1 : 1 - (f - .3) / .32)); ctx.globalCompositeOperation = 'lighter'; } }
    glowW(c, hx, hy, 11, al); glowW('wh', hx, hy, 4.5, al);
  }
  var g0 = G.grav; if (g0) { // Gravitationsfeld: Strudel mit Ereignishorizont
    var q = min(1, g0.t / .25) * min(1, (g0.d - g0.t) / .2), R0 = g0.R; r3Flat(txVortex('vi'), g0.x, g0.y, R0 * 1.02, -t * 6, .62 * q); r3Flat(txVortex('vx'), g0.x, g0.y, R0 * .62, -t * 10, .5 * q); r3Flat(txRunes('vi'), g0.x, g0.y, R0 * 1.06, t, .35 * q); for (i = 0; i < 3; i++) { var ph = (t * 1.5 + i / 3) % 1; r3Flat(txShock('vi'), g0.x, g0.y, R0 * (1.2 - 1.1 * ph), 0, .6 * ph * q); } glowW('wh', g0.x, g0.y - 6, 9 + 5 * sin(t * 20), .8 * q); glowW('vi', g0.x, g0.y - 6, 34, .7 * q);
    if (!(g0.lt > t - .12)) { g0.lt = t; var ba = rnd() * TAU; bolts.push({ p: [g0.x + cos(ba) * R0, g0.y + sin(ba) * R0 * .62, g0.x + cos(ba + .3) * R0 * .5, g0.y + sin(ba + .3) * R0 * .3, g0.x, g0.y - 6], l: .18, m: .18, c: 'vi', w: 2.6 }); if (rnd() < .8) debris3Add(g0.x + cos(ba) * R0 * .7, g0.y + sin(ba) * R0 * .4, 2, 60, '#b45aff'); }
  }
  fire3Ground(); var H = r3Hands(); if (H && !ult && !G.dead) for (i = 0; i < 2; i++) { var hx = P.x + H[i][0], hy = r3P.fy + H[i][1]; glowW(fl ? 'or' : 'au', hx, hy, fl ? 9 : 6, fl ? .7 : .4); if (fl) drawFlameTongues(hx, hy, -PI / 2, 8, .8, t + i, 4, 3); }
  ctx.globalAlpha = 1;
}
function fire3Ground() { // brennender Boden + brennende Gegner
  var i, t = realT; for (i = 0; i < ffire.length; i++) { var f = ffire[i], k = min(1, f.t / .15) * min(1, (f.d - f.t) / .8), r = f.r; r3Flat(txFire('or', i % 3), f.x, f.y, r * 1.25, t * .8 + f.ph, .55 * k); var n = QG > .6 ? 4 : 2; for (var j = 0; j < n; j++) { var a = f.ph + j * 2.4, h = r * (.7 + .35 * abs(sin(t * 9 + j * 1.7 + f.ph))); ctx.globalAlpha = .75 * k; ctx.drawImage(txGeyser((i + j) % 3), f.x + cos(a) * r * .5 - h * .3, f.y + sin(a) * r * .3 - h, h * .6, h * 1.05); } }
  var nb = 0, cap = MOB ? 30 : 60; for (i = 0; i < burnL.length && nb < cap; i++) { var e = burnL[i]; if (e.dead || !(e.brn > 0)) continue; nb++; var z = e.r * 1.5 + 4; ctx.globalAlpha = .7; ctx.drawImage(txGeyser(i % 3), e.x - z * .5, e.y + e.r * .6 - z * 1.5 * (.85 + .15 * sin(t * 17 + i)), z, z * 1.6); }
}
function flut3() { // Sturmflut-Welle und Phönix-Nova
  var i, t = realT; for (i = 0; i < tides.length; i++) { var w = tides[i], f = 1 - w.t / w.d, hw = w.w * (1 + .5 * w.t / w.d) * 1.15; r3Dir(txMoon('eb'), w.x, w.y, w.a, -hw * 1.7, -hw, hw * 2, hw * 2, min(1, f * 1.6)); r3Dir(txMoon('au'), w.x, w.y - 3, w.a, -hw * 1.95, -hw * .85, hw * 1.9, hw * 1.7, .8 * f); r3Dir(txSpray('ic'), w.x, w.y, w.a, -hw * .6, -hw, hw * 1.5, hw * 2, .7 * f); if (rnd() < .5) fx3('smoke', w.x + rr(-1, 1) * -sin(w.a) * hw, w.y + rr(-1, 1) * cos(w.a) * hw, rnd() * TAU, 7, 20, .4, 'wh', .5, { n: 1, v: i % 3 }); if (!w.f3) { w.f3 = 1; r3CrackLine(w.x, w.y + 4, w.x + cos(w.a) * 120, w.y + sin(w.a) * 120 + 4, 3, '#5ad0ff', 1.6); } }
  var b = G.beam; if (!b) { ctx.globalAlpha = 1; return; } if (!b.f3) { b.f3 = 1; r3Shock(P.x, P.y, b.len * 1.1, 'or', .5); fx3('spike', P.x, P.y - 8, .3, 20, b.len * .6, .2, 'wh', .5, { must: 1 }); }
  var q = min(1, b.t / b.d), env = min(1, b.t / .05) * (1 - q * q), br = b.len * easeOut(q) * 160 / 118; r3Flat(txRingFire('or'), P.x, P.y - 4, br, t * 5, env, .75); r3Flat(txRingFire('ye'), P.x, P.y - 4, br * .9, -t * 6, .7 * env, .75); for (i = 0; i < 10; i++) { var a = i / 10 * TAU + t * .6, h = 22 + 8 * sin(t * 13 + i); ctx.globalAlpha = env; ctx.drawImage(txGeyser(i % 3), P.x + cos(a) * br * .74 - h * .4, P.y - 4 + sin(a) * br * .55 - h * 1.25, h * .8, h * 1.4); } ctx.globalAlpha = 1;
}
function brecher3(S, light) { // Bruchpunkt: Ansage, violetter Einschlag, aufgerissener Boden, Kristallsplitter
  var s = S.st, t = realT, i, a; if (!light) { if (s.ph > 1) { var f = s.ph === 2 ? 1 : max(0, 1 - s.k / .9), R = s.R * .5; ctx.globalAlpha = .7 * f; ctx.fillStyle = '#07010f'; ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * .6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } return; }
  if (G.skDR > G.t) { var al = min(1, (G.skDR - G.t) / .4); r3Flat(txRunes('vi'), P.x, P.y + 5, 25, t * 1.5, .6 * al); ctx.globalAlpha = .28 * al; ctx.drawImage(txShock('vx'), P.x - 19, P.y - 32, 38, 46); }
  if (s.ph === 1) { if (!s.f3) { s.f3 = 1; r3Focus(.6, .8); r3Call('', TX('BRUCHPUNKT'), 'vi'); } var g = min(1, s.k / .24); r3Flat(txVortex('vi'), s.x, s.y, s.R * (1.5 - .6 * g), -t * 9, .9 * g); r3Flat(txRunes('vi'), s.x, s.y, s.R * 1.2, t * 2, .8 * g); for (i = 0; i < 2; i++) { var H = r3Hands(); if (H) { glowW('vi', P.x + H[i][0], r3P.fy + H[i][1], 12 + 14 * g, .9 * g); glowW('wh', P.x + H[i][0], r3P.fy + H[i][1], 5 * g, g); } } }
  else if (s.ph === 2) { if (!s.f4) { s.f4 = 1; var x = s.x, y = s.y, R1 = s.R; r3Pillar(x, y, R1 * .36, 'vi', .4); r3Pillar(x, y, (R1 * .25) * .55, 'wh', .3); r3Shock(x, y, R1 * 1.9, 'vi', .55); r3Shock(x, y, R1 * 1.2, 'wh', .3); r3Shock(x, y, R1 * 1.5, 'mg', .7, .08); fx3('ringfire', x, y, 0, R1 * .4, R1 * 1.7, .55, 'vi', 1, { must: 1, vr: 6 }); fx3('spike', x, y - 8, .3, 30, R1 * 1.1, .22, 'wh', .5, { must: 1 }); fx3('runes', x, y, 0, R1 * .8, R1 * 1.3, 1.1, 'vi', .9, { g: 1, must: 1, vr: 1.4, flat: 1 }); fx3('scorch', x, y, 0, R1 * .9, R1 * .95, 3, 'wh', .95, { g: 1, n: 1, flat: .7, must: 1 });
      for (i = 0; i < 9; i++) { a = i / 9 * TAU + .2; r3CrackLine(x + cos(a) * 8, y + sin(a) * 5, x + cos(a + .12) * R1 * 1.15, y + sin(a + .12) * R1 * .8, 3.2, '#b45aff', 2); fx3('spray', x + cos(a) * R1 * .3, y + sin(a) * R1 * .22, a, 16, R1 * .7, .34, i % 2 ? 'vi' : 'mg', .95, { must: 1 }); fx3('smoke', x + cos(a) * R1 * .4, y + sin(a) * R1 * .3, a, 14, 40, .8, 'wh', .6, { n: 1, v: i % 3, vx: cos(a) * 70, vy: sin(a) * 45 }); } debris3Add(x, y, 34, 290, '#b45aff'); r3Shake(2, .25); }
    glowW('vi', s.x, s.y, s.R * .7, .5); }
  else if (s.ph === 3) glowW('vi', s.x, s.y, s.R * .5, .35 * max(0, 1 - s.k / .9)); if (!s.ph) s.f3 = s.f4 = 0; ctx.globalAlpha = 1;
}
function urekUlt3() { // Leuchtturm-Sturz: Sonne über den Fäusten, Lichtfinger über den ganzen Schirm, Einschlag · danach Inferno-Faust
  if (!ult || !ult.urek) return; var U = URK_TIERS[ult.tier], t = ult.t, rt = realT, i, a, F = ult.ff, s;
  if (!ult.boom && t > UK_IN * .5) {
    var r = max(4, urekOrbR()) * 1.5, H = r3Hands(), hy = H ? r3P.fy + min(H[0][1], H[1][1]) : P.y - 40, oy = hy - r * .9 - 4, k = clamp((t - UK_IN * .5) / .4, 0, 1); if (t > UK_UP) oy = lerp(oy, P.y, (t - UK_UP) / (UK_DN - UK_UP)); ult.oy3 = oy;
    r3Flat(txRunes('au'), P.x, P.y + pLift() * 0 + 6, 70 * U.R * k, rt, .9 * k); r3Flat(txVortex(U.cB), P.x, P.y + 6, 130 * U.R * k, -rt * 3, .55 * k);
    for (i = 0; i < 2 + ult.tier; i++) { a = rt * 1.6 + i * TAU / (2 + ult.tier); r3Dir(txCone('au'), P.x, oy, a, 0, -VW * .16, VW * .8, VW * .32, .5 * k); } // Leuchtfeuer-Strahlen bis zum Bildrand
    ctx.globalAlpha = k; ctx.drawImage(txBeam('au'), P.x - r * .9, camY - 10, r * 1.8, oy - camY + 10); glowW('au', P.x, oy, r * 3.4, .7 * k); r3Dir(txFire('or', 0), P.x, oy, rt * 2, -r * 1.7, -r * 1.7, r * 3.4, r * 3.4, k); r3Dir(txFire('ye', 1), P.x, oy, -rt * 3, -r * 1.4, -r * 1.4, r * 2.8, r * 2.8, k); r3Dir(txRingFire('au'), P.x, oy, rt * 5, -r * 1.35, -r * 1.35, r * 2.7, r * 2.7, k); glowW('wh', P.x, oy, r * 1.1, k); s = r * 2.6 * (1 + .1 * sin(rt * 30)); r3Dir(txSpike('wh'), P.x, oy, rt * .7, -s, -s, s * 2, s * 2, .6 * k);
  }
  if (ult.boom) {
    var R0 = 140 * ST.area * U.R; if (!ult.f3) { ult.f3 = 1; r3Pillar(P.x, P.y, R0 * .75, 'au', .7); r3Pillar(P.x, P.y, (R0 * .3) * .55, 'wh', .45); r3Shock(P.x, P.y, R0 * 1.1, 'or', .8, .08); fx3('ringfire', P.x, P.y, 0, R0 * .45, R0 * 1.4, .7, 'or', .75, { must: 1, vr: 5 }); fx3('runes', P.x, P.y, 0, R0 * .6, R0 * .95, 1.6, 'au', 1, { must: 1, g: 1, vr: 1 }); for (i = 0; i < 14; i++) { a = i / 14 * TAU; r3CrackLine(P.x + cos(a) * 14, P.y + sin(a) * 9, P.x + cos(a + .1) * R0 * 1.2, P.y + sin(a + .1) * R0 * .85, 3.6, '#ffb020', 3); fx3('fire', P.x + cos(a) * R0 * .5, P.y + sin(a) * R0 * .36, a, 20, 54, .6, i % 3 ? 'or' : 'rd', .6, { must: 1, v: i % 3, dl: .02 * i, vy: -24 }); } }
    for (i = 0; i < ult.orbs.length; i++) { var O = ult.orbs[i]; if (O.done) { if (!O.f3) { O.f3 = 1; r3Boom(O.x, O.y, 30 * U.R, 'au', false); r3Shock(O.x, O.y, 52 * U.R, 'au', .34); } continue; } var kk = clamp(1 - (O.t - (t - ult.tb)) / .2, 0, 1); if (kk > 0) { r3Line(O.x + (1 - kk) * 70, O.y - (1 - kk) * 190 - 40, O.x + (1 - kk) * 40, O.y - (1 - kk) * 120, 8, 'au', 1); r3Dir(txSpike('ye'), O.x + (1 - kk) * 40, O.y - (1 - kk) * 120, rt * 5, -13, -13, 26, 26, 1); } }
  }
  if (F) fireFist3(F, rt); ctx.globalAlpha = 1;
}
function fireFist3(F, rt) {
  var t = ult.t, q = t - F.t0, ca = cos(F.a), sa = sin(F.a), i, a, H = r3Hands(), W0 = F.W;
  if (!F.fired) { var ig = easeOut(min(1, q / FF_WIND)), fx = H ? P.x + H[0][0] : P.x, fy = H ? r3P.fy + H[0][1] : P.y - 6, z = (18 + 34 * ig) * (.92 + .08 * sin(rt * 31)); r3Flat(txVortex('or'), P.x, P.y + 5, 60 + 40 * ig, rt * 7, .8 * ig); r3Flat(txRunes('or'), P.x, P.y + 5, 52, -rt * 1.4, .8 * ig); r3Dir(txFire('or', 0), fx, fy, rt * 3, -z, -z, z * 2, z * 2, ig); r3Dir(txFire('ye', 2), fx, fy, -rt * 4, -z * .6, -z * .6, z * 1.2, z * 1.2, ig); r3Dir(txSpike('wh'), fx, fy, rt * 2, -z, -z, z * 2, z * 2, .8 * ig * ig); drawFlameTongues(fx, fy, -PI / 2, 14 + 24 * ig, ig, rt, 9, 8); r3Line(P.x + ca * 16, P.y + sa * 16, P.x + ca * F.L, P.y + sa * F.L, 7 * ig, 'or', .35 * ig); return; } // Zielbahn
  var hx = F.hx, hy = F.hy, dist = sqrt((hx - F.sx) * (hx - F.sx) + (hy - F.sy) * (hy - F.sy)), fade = F.boom ? max(0, 1 - (t - F.tb) / .7) : 1; if (!F.f3) { F.f3 = 1; F.fd = 0; r3Shock(F.sx, F.sy, 120, 'or', .4); fx3('spray', F.sx, F.sy, F.a + PI, 30, 90, .35, 'or', 1, { must: 1 }); fx3('spike', F.sx, F.sy, F.a, 30, 90, .2, 'wh', .5, { must: 1 }); }
  while (F.fd < dist) { F.fd += W0 * .55; var bx = F.sx + ca * F.fd, by = F.sy + sa * F.fd; fx3('fire', bx + rr(-1, 1) * W0 * .3, by + rr(-1, 1) * W0 * .3, rnd() * TAU, W0 * .6, W0 * 1.25, rr(.4, .65), rnd() < .6 ? 'or' : 'rd', 1, { must: 1, v: floor(rnd() * 3), vy: -26 }); fx3('smoke', bx, by - 6, rnd() * TAU, W0 * .5, W0 * 1.2, .9, 'wh', .5, { n: 1, v: floor(rnd() * 3), vy: -30, dl: .16 }); r3CrackLine(bx - ca * W0 * .5, by - sa * W0 * .5 + 5, bx + ca * W0 * .5, by + sa * W0 * .5 + 5, 4, '#ff6a10', 2.6); if (rnd() < .7) debris3Add(bx, by, 3, 200, '#ff7a20'); }
  if (fade > 0 && dist > 20) r3Dir(txCone('or'), F.sx, F.sy, F.a, 0, -W0 * 1.1, dist, W0 * 2.2, .55 * fade);
  if (!F.boom) { var L = W0 * 4.6, im = fistStill(true); glowW('or', hx, hy, W0 * 2.2, .3); r3Dir(txMoon('or'), hx, hy, F.a, -W0 * 1.7, -W0 * 1.5, W0 * 3, W0 * 3, .7); ctx.save(); ctx.translate(hx - ca * W0 * .4, hy - sa * W0 * .4); ctx.rotate(F.a - PI / 2); for (i = 0; i < 7; i++) { var fl = W0 * (3.4 + 1.1 * sin(rt * 23 + i * 2.2)) * (1 - abs(i - 3) * .14); ctx.globalAlpha = .55; ctx.drawImage(txGeyser(i % 3), (i - 3) * W0 * .3 - W0 * .75, -fl, W0 * 1.5, fl); } ctx.restore(); if (im) { ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; r3Dir(im, hx, hy - 4, F.a, -L * .7, -L * .333, L, L * .667, 1); ctx.globalCompositeOperation = 'lighter'; r3Dir(im, hx, hy - 4, F.a, -L * .7, -L * .333, L, L * .667, .2 + .12 * sin(rt * 40)); } r3Dir(txSpike('ye'), hx + ca * W0 * .7, hy + sa * W0 * .7, F.a, -W0, -W0, W0 * 2, W0 * 2, .8); }
  else if (!F.f4) { F.f4 = 1; var E = F.E; r3Pillar(hx, hy, E * .8, 'or', .8); r3Pillar(hx, hy, (E * .35) * .55, 'wh', .45); r3Shock(hx, hy, E * 1.2, 'rd', .85, .08); fx3('ringfire', hx, hy, 0, E * .45, E * 1.4, .7, 'or', .75, { must: 1, vr: 6 }); for (i = 0; i < 16; i++) { a = i * 2.4; var d = E * .6 * sqrt(i / 16); fx3('fire', hx + cos(a) * d, hy + sin(a) * d * .7, a, E * .16, E * rr(.38, .55), rr(.5, .9), i % 3 ? 'or' : 'rd', .7, { must: 1, v: i % 3, dl: i * .014, vy: -34 }); if (i < 9) fx3('smoke', hx + cos(a) * d, hy + sin(a) * d * .7 - 10, a, E * .2, E * .5, 1.5, 'wh', .7, { n: 1, v: i % 3, vy: -34, dl: .15 }); } fx3('scorch', hx, hy, 0, E * .8, E * .85, 6, 'wh', 1, { g: 1, n: 1, flat: .75, must: 1 }); debris3Add(hx, hy, 46, 360, '#ff7a20'); }
}

/* ---- Kyra ---- */
function hamKind() { return (isHimmel() ? 'himham' : 'ham') + (G.skin === 'glut' ? '_glut' : ''); }
function kyra3Fx() { // Lichtpass: Hammerbahnen, Einschläge mit Eiskristallen, Bumerang
  var i, s, f, L = W.L3, hk = hamKind(), him = isHimmel(), cA = him ? 'ye' : 'ic', H = r3P;
  for (i = 0; i < hsw.length; i++) {
    s = hsw[i]; f = s.t / s.d; var t1 = s.k === 'gsmash' ? .4 : s.k === 'quake' ? .3 : s.k === 'smash' ? .2 : 0;
    if (!s.f3 && f >= t1) { s.f3 = 1;
      if (s.k === 'smash' || s.k === 'imp' || s.k === 'gsmash') { var big = s.k === 'gsmash', R = s.r * (big ? 1.5 : 1.15), n = big ? 7 : s.k === 'imp' ? 3 : 5; r3Shock(s.x, s.y, R * 1.35, big ? 'ic' : 'eb', .3); if (big) { r3Shock(s.x, s.y, R * 1.9, him ? 'ye' : 'eb', .45, .06); r3Pillar(s.x, s.y, 20, cA, .28); } fx3('spike', s.x, s.y - 3, rnd() * TAU, R * .4, R * .9, .14, 'ic', big ? .9 : .6, { must: big }); fx3('gash', s.x, s.y + 2, rnd() * TAU, R * .8, R * .82, 1.2, 'ic', .8, { g: 1, v: 3, n: 1 }); for (var k = 0; k < n; k++) { var a = k / n * TAU + rnd() * .6, d = R * rr(.45, .8); ice3(s.x + cos(a) * d, s.y + sin(a) * d * .7, rr(14, big ? 34 : 24), .55 + rnd() * .3, k * .012); } debris3Add(s.x, s.y, big ? 12 : 5, big ? 210 : 150, '#8fe0ff'); fx3('smoke', s.x, s.y, rnd() * TAU, R * .4, R * 1.1, .55, 'wh', .6, { n: 1, v: i % 3 }); }
      else if (s.k === 'spin') { fx3('ringfire', P.x, P.y, 0, s.r * .7, s.r * 1.4, .3, 'ic', .9, { must: 1, vr: 10 }); r3Shock(P.x, P.y, s.r * 1.3, 'eb', .28); fx3('gash', P.x, P.y + 5, rnd() * TAU, s.r * .95, s.r * .96, 1, 'ic', .8, { g: 1, v: 3, n: 1 }); }
      else if (s.k === 'sweep') { fx3('gash', P.x, P.y + 5, s.a, s.r * .95, s.r * .96, .8, 'ic', .8, { g: 1, v: 2, n: 1 }); for (k = -1; k < 2; k++) fx3('spray', P.x + cos(s.a + k * .8) * s.r * .7, P.y + sin(s.a + k * .8) * s.r * .7, s.a + k * .8 + s.dir * .8, 10, 30, .24, k ? 'ic' : 'wh', .85, { dl: .05 }); }
      else if (s.k === 'quake') { r3Shock(s.x, s.y, s.r * 1.3, 'eb', .6); r3Shock(s.x, s.y, s.r * .9, 'ic', .4); r3Pillar(s.x, s.y, 34, 'eb', .4); fx3('ringfire', s.x, s.y, 0, s.r * .3, s.r * 1.25, .55, 'eb', .85, { must: 1, vr: 4 }); fx3('spike', s.x, s.y - 6, .2, 24, s.r * .6, .2, 'ic', .7, { must: 1 }); for (k = 0; k < 20; k++) { a = k / 20 * TAU * 2; d = s.r * (k < 10 ? .42 : .85); ice3(s.x + cos(a + (k > 9 ? .3 : 0)) * d, s.y + sin(a + (k > 9 ? .3 : 0)) * d * .7, rr(24, 46), .9, d / s.r * .16); } debris3Add(s.x, s.y, 34, 300, '#8fe0ff'); r3Shake(2, .25); }
    }
    if (s.k === 'sweep' || s.k === 'spin') { var g = easeOut(min(1, f / (s.k === 'spin' ? .85 : .6))), dir = s.dir || 1, sp = s.k === 'spin' ? TAU * 2 : 3.5, lead = s.k === 'spin' ? s.a + g * sp : s.a - dir * 1.75 + dir * 3.5 * g, al = f < .6 ? min(1, g * 2.5) : 1 - (f - .6) / .4, R2 = s.r * 1.12 * 128 / 118, si = s.k === 'spin' ? 3 : 2; ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(lead); if (dir < 0) ctx.scale(1, -1); ctx.globalAlpha = al; ctx.drawImage(txSlash('ic', si), -R2, -R2, R2 * 2, R2 * 2); ctx.globalAlpha = al * .7; ctx.scale(.84, .84); ctx.rotate(-.15); ctx.drawImage(txSlash(him ? 'ye' : 'eb', si), -R2, -R2, R2 * 2, R2 * 2); ctx.restore(); var z = 16 + s.r * .12; r3Dir(txSpike('wh'), P.x + cos(lead) * s.r, P.y + sin(lead) * s.r, lead, -z, -z, z * 2, z * 2, al); }
    else if (H.tip && f < t1 + .1 && s.k !== 'imp') { var tx = P.x + H.tip[0], ty = H.fy + H.tip[1], q = min(1, f / t1); z = 10 + 14 * q; r3Dir(txSpike(cA), tx, ty, realT * 6, -z, -z, z * 2, z * 2, .9 * q); if (H.ltx != null) r3Line(H.ltx, H.lty, tx, ty, 13, 'ic', .8); H.ltx = tx; H.lty = ty; } else H.ltx = null;
  }
  if (!hsw.length) H.ltx = null;
  for (i = 0; i < hfis.length; i++) { var F = hfis[i]; F.f3 = F.f3 || 0; while (F.f3 < F.k) { F.f3++; if (F.f3 % 2) ice3(F.x0 + cos(F.a) * F.step * F.f3 + rr(-5, 5), F.y0 + sin(F.a) * F.step * F.f3 + rr(-4, 4), rr(20, 34), .7, 0); } }
  for (i = 0; i < hbm.length; i++) { var b = hbm[i]; r3Flat(txVortex(b.volt ? 'ic' : 'eb'), b.x, b.y, 22, b.spin * .8, .7, 1); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin); ctx.globalAlpha = .6; ctx.drawImage(txSlash(cA, 2), -20, -20, 40, 40); ctx.restore(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!L.draw(ctx, 'w_' + hk, b.x, b.y, 0, b.spin / TAU, 0, .82)) L.want('w_' + hk); ctx.globalCompositeOperation = 'lighter'; if (b.volt && rnd() < .3) { var za = rnd() * TAU; zapArc(b.x, b.y, b.x + cos(za) * 34, b.y + sin(za) * 30, 'ic', 2.2, .15); } }
  ctx.globalAlpha = 1;
}
var ICE3 = []; // Eiskristalle / Lavafontänen am Boden (tiefensortiert vor den Figuren reicht: kurzlebig)
function ice3(x, y, h, d, dl, lava) { if (ICE3.length > (MOB ? 40 : 90)) ICE3.shift(); ICE3.push({ x: x, y: y, h: h, t: -(dl || 0), d: d, v: floor(rnd() * 3), l: lava ? 1 : 0, fl: rnd() < .5 ? -1 : 1 }); }
function ice3Step() { var ew = G && G.char === 'kyra' && skSlot(1); if (ew && ew.st.ph === 1 && ew.st.segs) for (var j = 0; j < ew.st.segs.length; j++) if (ew.st.segs[j].t >= 0) r3Q.push(ew.st.segs[j]); for (var i = ICE3.length - 1; i >= 0; i--) { var c = ICE3[i]; c.t += r3Dt; if (c.t >= c.d) { ICE3.splice(i, 1); if (!c.l && rnd() < .5) debris3Add(c.x, c.y - c.h * .3, c.c ? 1 : 2, 90, c.c ? '#ff3a4a' : '#bfeeff'); } else if (c.t >= 0) r3Q.push(c); } }
function ice3One(c) {
  var g = min(1, c.t / .07), f = c.t > c.d - .25 ? (c.d - c.t) / .25 : 1, h = c.h * (g + .15 * sin(PI * min(1, c.t / .16))) * (.5 + .5 * f), w = c.h * .42; ctx.globalAlpha = f; ctx.imageSmoothingEnabled = true;
  if (c.l) { ctx.globalCompositeOperation = 'lighter'; h *= .85 + .2 * sin(realT * 19 + c.x); ctx.drawImage(txGeyser(c.v), c.x - w, c.y - h * 1.2, w * 2, h * 1.24); ctx.globalCompositeOperation = 'source-over'; }
  else { ctx.save(); ctx.translate(c.x, c.y); if (c.rz) ctx.rotate(c.rz); ctx.scale(c.fl, 1); ctx.drawImage(txCrystal(c.v, c.c || 'ic'), -w / 1.6, -h, w * 1.25, h * 1.03); ctx.restore(); } ctx.globalAlpha = 1;
}
function himmel3() { // Himmelsbrecher: Eisringe mit Blitzkante, Ladung am Hammerkopf
  for (var i = 0; i < hrings.length; i++) {
    var h = hrings[i]; if (h.t < 0) continue; var f = min(1, h.t / h.d), r = h.R * easeOut(f), fa = 1 - f * f, j, a;
    r3Flat(txShock('ic'), h.x, h.y, r * 1.12, h.seed, fa, .7); r3Flat(txRingFire('eb'), h.x, h.y, r * 1.3, realT * 3, .8 * fa, .7); if (!h.f3) { h.f3 = 1; r3Shock(h.x, h.y, 40, 'wh', .2); }
    if (rnd() < .8 && QG > .4) { a = rnd() * TAU; ice3(h.x + cos(a) * r, h.y + sin(a) * r * .7, rr(14, 26), .35, 0); }
    if (!(h.zt > realT - .07)) { h.zt = realT; var zp = [], z0 = rnd() * TAU, zn = 9; for (j = 0; j <= zn; j++) { a = z0 + j / zn * TAU; zp.push(cos(a) * r * rr(.94, 1.06), sin(a) * r * .7 * rr(.94, 1.06)); } h.z = zapMake(zp, 3, 1); }
    ctx.save(); ctx.translate(h.x, h.y); zapDraw(h.z, 'ic', 3, fa); ctx.restore(); // Blitzkante läuft den Ring entlang
  }
  var H = r3P; if (isHimmel() && !G.dead && H.tip && !(ult && ult.kyra && ult.away)) { var x = P.x + H.tip[0], y = H.fy + H.tip[1]; glowW('ic', x, y, 11, .5 + .2 * sin(realT * 9)); if (rnd() < r3Dt * 7) { a = rnd() * TAU; zapArc(x, y, x + cos(a) * rr(14, 24), y + sin(a) * rr(12, 20), 'ic', 1.8, .16); } }
  ctx.globalAlpha = 1;
}
function kyraUlt3() { // Hammerflug, Sprung und Karatekick quer über den Bildschirm
  if (!ult || !ult.kyra) return; var U = KYR_TIERS[ult.tier], t = ult.t, T = ult.T, i, a, H = r3P, L = W.L3, hk = hamKind(), rt = realT, z;
  if (t < KY_IN) { var k0 = t / KY_IN; r3Flat(txRunes(U.cA), P.x, P.y + 5, 60, rt * 2, .9 * k0); r3Flat(txVortex('ic'), P.x, P.y + 5, 90, -rt * 6, .7 * k0); if (H.tip) { z = 20 + 30 * k0; r3Dir(txSpike('ic'), P.x + H.tip[0], H.fy + H.tip[1], rt * 3, -z, -z, z * 2, z * 2, k0); } }
  if (ult.away) {
    var tr = ult.trail; if (tr) for (i = 2; i < tr.length; i += 2) { var q = 1 - i / tr.length; r3Line(tr[i - 2], tr[i - 1], tr[i], tr[i + 1], 24 * q + 3, i % 4 ? 'ic' : U.cB, q); r3Line(tr[i - 2], tr[i - 1], tr[i], tr[i + 1], 7 * q, 'wh', q); }
    var st = ult.land && !ult.retS; if (!st) r3Flat(txVortex('ic'), ult.hx, ult.hy, 46, ult.spin * .7, .9, 1); glowW('ic', ult.hx, ult.hy, st ? 26 : 44, .6); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!L.draw(ctx, 'w_' + hk, ult.hx, ult.hy - (st ? 9 : 0), 0, st ? .22 : ult.spin / TAU, 0, 1.55)) L.want('w_' + hk); ctx.globalCompositeOperation = 'lighter';
  }
  if (ult.land && !ult.f3) { ult.f3 = 1; var R1 = 44 * U.R; r3Pillar(ult.tx, ult.ty, 50, 'ic', .4); r3Shock(ult.tx, ult.ty, R1 * 2.4, 'ic', .5); r3Shock(ult.tx, ult.ty, R1 * 1.5, 'wh', .3); fx3('spike', ult.tx, ult.ty - 6, .3, 24, R1 * 1.7, .2, 'wh', .5, { must: 1 }); for (i = 0; i < 14; i++) { a = i * 2.4; var d = R1 * (.5 + .9 * i / 14); ice3(ult.tx + cos(a) * d, ult.ty + sin(a) * d * .7, rr(30, 54), 1.5, i * .012); } debris3Add(ult.tx, ult.ty, 24, 300, '#8fe0ff'); }
  if (t >= T.tEnd && t < T.tJ) { var bk = (t - T.tEnd) / KY_BEAT; r3Flat(txVortex(U.cA), P.x, P.y + 5, 110 - 40 * bk, -rt * 11, .9); r3Flat(txRunes('eb'), P.x, P.y + 5, 74, rt * 2, .9 * min(1, bk * 4)); if (H.foot) { z = 12 + 34 * bk; r3Dir(txSpike('wh'), P.x + H.foot[0], H.fy + H.foot[1], rt * 4, -z, -z, z * 2, z * 2, .5 + .5 * bk); glowW(U.cA, P.x + H.foot[0], H.fy + H.foot[1], 24 + 26 * bk, .8); } if (!(ult.lt3 > rt - .07)) { ult.lt3 = rt; a = rnd() * TAU; zapArc(P.x, P.y - 12, P.x + cos(a) * 66, P.y + sin(a) * 44, 'ic', 3.2, .18); } }
  if (t >= T.tJ && t < T.tBoom + .12) { if (!ult.f4 && ++ult.afN % 2) r3After(P.x, P.y - pLift(), .34, .9, i % 2 ? 'ic' : 'eb', 0, 1); if (!ult.afN) ult.afN = 1; if (H.foot) { var fx = P.x + H.foot[0], fy = H.fy + H.foot[1]; if (ult.lfx != null) { r3Line(ult.lfx, ult.lfy, fx, fy, 22, U.cA, 1); fx3('cut', (ult.lfx + fx) / 2, (ult.lfy + fy) / 2, atan2(fy - ult.lfy, fx - ult.lfx), 40, 52, .2, U.cA, .9, { must: 1 }); } ult.lfx = fx; ult.lfy = fy; z = 34; r3Dir(txSpike('wh'), fx, fy, rt * 5, -z, -z, z * 2, z * 2, 1); } }
  if (ult.boom && !ult.f5) { ult.f5 = 1; ult.f4 = 1; 
    for (var j = 0; j < ult.dirs.length; j++) { a = ult.dirs[j]; var Lj = j ? ult.L * .75 : ult.L, ca = cos(a), sa = sin(a); r3Rift(P.x + ca * 16, P.y + sa * 16 - 6, P.x + ca * Lj, P.y + sa * Lj - 6, 20 + ult.tier * 6, 'ic', 'eb', .7); r3CrackLine(P.x + ca * 10, P.y + sa * 10 + 5, P.x + ca * Lj, P.y + sa * Lj + 5, 5, '#5ad0ff', 3.2); for (i = 0; i < 6; i++) { var qd = Lj * (.15 + i * .14); fx3('moon', P.x + ca * qd, P.y + sa * qd - 4, a, 26 + i * 12, 44 + i * 20, .34, i % 2 ? U.cB : 'eb', .6, { must: 1, dl: i * .025, vx: ca * 260, vy: sa * 260 }); fx3('smoke', P.x + ca * qd, P.y + sa * qd, rnd() * TAU, 20, 60, .9, 'wh', .35, { n: 1, v: i % 3, vx: ca * 80, vy: sa * 80 }); } for (i = 0; i < 16; i++) { qd = Lj * (.12 + .84 * i / 16); var o = (i % 2 ? 1 : -1) * qd * U.cone * rr(.25, .8); ice3(P.x + ca * qd - sa * o, P.y + sa * qd + ca * o, rr(26, 50), 1.2, .02 + i * .016); } } debris3Add(P.x, P.y, 40, 360, '#8fe0ff'); }
  if (ult.boom && t - ult.tb < .6) { var p = (t - ult.tb) / .6, fa = 1 - p; for (j = 0; j < ult.dirs.length; j++) { Lj = (j ? ult.L * .75 : ult.L) * (.55 + .55 * easeOut(min(1, p * 2.4))); var hh = Lj * Math.tan(min(1.1, U.cone)) * 1.15; r3Dir(txCone(j ? U.cB : 'eb'), P.x, P.y - 4, ult.dirs[j], 0, -hh, Lj, hh * 2, fa * .8); r3Dir(txCone('eb'), P.x, P.y - 4, ult.dirs[j], 0, -hh * .6, Lj * .9, hh * 1.2, fa * .6); } }
  ctx.globalAlpha = 1;
}
function ez3(S, light) { // Eiszeit / Glut & Frost
  var s = S.st, i, j, t = realT; if (!s || !s.v) return;
  if (!light) { ctx.imageSmoothingEnabled = true;
    for (i = 0; i < s.w.length; i++) { var w = s.w[i]; if (w.t < 0) continue; var f = ezFade(w), ice = w.k === 'ice'; var lg = ctx.createLinearGradient(w.x0, w.y0, w.x0 + cos(w.a) * max(20, w.front), w.y0 + sin(w.a) * max(20, w.front)), cg = ice ? '120,200,245,' : '40,8,0,'; lg.addColorStop(0, 'rgba(' + cg + '0)'); lg.addColorStop(.3, 'rgba(' + cg + (ice ? '.3)' : '.7)')); lg.addColorStop(1, 'rgba(' + cg + (ice ? '.45)' : '.8)')); ctx.globalAlpha = f; ctx.fillStyle = lg; ezCorr(w, w.front, 1); ctx.fill(); }
    var nf = 0; for (i = 0; i < en.length && nf < 60; i++) { var e = en[i]; if (e.dead || !(e.ice > G.t)) continue; nf++; var fa = min(1, (e.ice - G.t) / .3), hh = e.r * 3.6 + 8, ww = hh * .5; ctx.globalAlpha = .62 * fa; ctx.drawImage(txCrystal((e.id | 0) % 3, 'ic'), e.x - ww / 2, e.y + e.r * .8 - hh, ww, hh); }
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; return; }
  if (s.cast && !s.cast.f3) { s.cast.f3 = 1; r3Focus(s.cast.enh ? .65 : .5, s.cast.enh ? 1.6 : .8); r3Call('', s.cast.enh ? TX('GLUT & FROST') : TX('EISZEIT'), 'ic'); r3Shock(P.x, P.y, 70, 'ic', .4); fx3('spike', P.x, P.y - 6, s.cast.a, 20, 60, .2, 'wh', .5, { must: 1 }); }
  for (i = 0; i < s.w.length; i++) {
    w = s.w[i]; if (w.t < 0) { if (w.t > -.25) { var z0 = 30 + 40 * (1 + w.t / .25); r3Flat(txVortex('or'), P.x, P.y + 4, z0, t * 9, 1 + w.t / .25); } continue; } ice = w.k === 'ice'; f = ezFade(w); var ca = cos(w.a), sa = sin(w.a), fr = w.front, cA = ice ? 'ic' : 'or';
    r3Dir(txCone(cA), w.x0, w.y0, w.a, 0, -w.hw * 1.5, max(10, fr), w.hw * 3, .5 * f);
    if (w.t < w.d + .12) { var ff = w.t < w.d ? 1 : 1 - (w.t - w.d) / .12, fx = w.x0 + ca * fr, fy = w.y0 + sa * fr, h2 = w.hw * 1.5; r3Dir(txMoon(ice ? 'ic' : 'or'), fx, fy, w.a, -h2 * 1.6, -h2, h2 * 2, h2 * 2, ff); r3Dir(txMoon(ice ? 'eb' : 'rd'), fx, fy, w.a, -h2 * 2, -h2 * .85, h2 * 1.9, h2 * 1.7, .7 * ff); r3Dir(txSpray(ice ? 'wh' : 'ye'), fx, fy, w.a, -h2 * .5, -h2, h2 * 1.6, h2 * 2, .6 * ff); if (rnd() < .6) fx3('smoke', fx - sa * rr(-1, 1) * w.hw, fy + ca * rr(-1, 1) * w.hw, rnd() * TAU, 12, 34, .6, 'wh', .6, { n: 1, v: floor(rnd() * 3), vx: ca * 60, vy: sa * 60 }); }
    w.f3 = w.f3 || 0; while (w.f3 < w.sh.length) { var hs = w.sh[w.f3++]; ice3(hs.x, hs.y, hs.h * (w.enh ? 1.75 : 1.5), w.life - w.t + .1, 0, !ice); if (!ice && w.f3 % 3 === 0) fx3('fire', hs.x, hs.y - 6, rnd() * TAU, 12, 30, .4, 'or', .9, { v: w.f3 % 3, vy: -20 }); }
    var n = round((ice ? 16 : 10) * (QG < .6 ? .5 : 1)); for (j = 0; j < n && fr > 10; j++) { var sd = (j * 37 + w.t * (ice ? 380 : 260)) % fr, so = ((j * 53) % 100 / 50 - 1) * w.hw * 1.1, x = w.x0 + ca * sd - sa * so, y = w.y0 + sa * sd + ca * so; r3Line(x, y, x + ca * 16, y + sa * 16, 1.3, ice ? 'wh' : 'ye', .7 * f); }
  }
  ctx.globalAlpha = 1;
}
/* ---- Urek + Kyra: Posen aus dem Spielzustand ---- */
function kySweep(s) { var f = s.t / s.d, d = s.dir || 1; return f < .6 ? -d * 1.75 + d * 3.5 * easeOut(f / .6) : d * 1.75; }
function r3PrepX(t) {
  var L = W.L3, ky = G.char === 'kyra', m = L.model(skMdl(G.char, curSkin())), H = r3P, dt = r3Dt, i, f; if (!m) return;
  if (H.g !== G) { H.g = G; H.x = null; H.yaw = P.aim || 0; H.run = 0; H.gh.length = 0; H.us = 1.16; H.ac = 0; H.el = .9; }
  var dx = H.x == null ? 0 : P.x - H.x, dy = H.x == null ? 0 : P.y - H.y, md = sqrt(dx * dx + dy * dy); H.x = P.x; H.y = P.y;
  var fast = md > 5 || P.skI > 0 && md > 2.5, spd = dt > 0 ? md / dt : 0, alt = !!(G.wep.darm || G.wep.hass);
  H.run = lerp(H.run, (P.mv || spd > 20) && !ult ? 1 : 0, min(1, dt * 14)); H.dash = lerp(H.dash, fast && !ult ? 1 : 0, min(1, dt * (fast ? 40 : 9)));
  H.q += min(md, 4) / 31; H.sw = lerp(H.sw, clamp(wrapA(H.yaw - (H.y0 || H.yaw)) * -6, -1, 1), min(1, dt * 6)); H.y0 = H.yaw;
  var s = { q: H.q, t: t, run: H.run, dash: H.dash, sw: H.sw }, want = md > .2 && (P.mv || spd > 20) ? atan2(dy, dx) : P.aim, fy = 13, usc = ult ? 1.62 : 1.16, snap = null;
  if (fin && !fin.killed) want = P.fl ? 2.2 : .9;
  if (!ky) {
    var pu = fpunch.length ? fpunch[fpunch.length - 1] : null, S = skOf('brecher'), sb = S && S.st, F = ult && ult.urek && ult.ff, ph; 
    if (pu && !ult) { f = pu.t / pu.d; ph = f < .1 ? f / .1 : f < .5 ? 1 : max(0, 1 - (f - .5) / .5); want = pu.a; fy = 45; s.pn = ph; s.side = pu.side; s.big = pu.big; s.act = 1; } else if (!ult && H.la != null && realT - H.lt < .3) { want = H.la; fy = 20; }
    if (pu && !ult) { H.la = pu.a; H.lt = realT; }
    if (sb && sb.ph) { s.pn = 0; s.act = 1; if (sb.ph === 1) { s.up = min(1, sb.k / .1); } else { s.sl = sb.ph === 2 ? 1 : max(0, 1 - sb.k / .5); } if (sb.ph < 3) { want = atan2(sb.y - P.y, sb.x - P.x || .01); fy = 40; } }
    var GP = skOf('gepaeck'), gs = GP && GP.st; // Handgepäck: gestreckter Arm zeigt auf den Gepackten, Wurf, Kopfnuss
    if (gs && gs.ph && !ult) { if (gs.ph === 1) { s.pn = 1; s.big = true; s.side = 1; s.act = 1; snap = want = atan2(gs.y - P.y, gs.x - P.x); } else if (gs.ph === 2 && gs.t < .3) { s.pn = 1 - gs.t / .3; s.big = true; s.side = 1; s.act = 1; want = gs.a; fy = 60; } else if (gs.ph === 4) { want = gs.a; fy = 60; s.act = 1; s.pn = 0; f = gs.t / .13; s.up = f < 1 ? .5 * f : 0; s.sl = f < 1 ? 0 : max(0, 1 - (gs.t - .13) / .27); } }
    if (G.nova && !G.nova.slam) { s.up = 1; s.pn = 0; }
    if (ult && ult.urek) { s.pn = 0; s.act = 1; s.up = 0; s.sl = 0; f = ult.t; want = 1.1; usc = 1.5;
      if (!ult.boom) { if (f < UK_UP) s.up = min(1, f / (UK_IN * .7)); else { var q = (f - UK_UP) / (UK_DN - UK_UP); s.up = 1 - q; s.sl = q; } } else s.sl = max(0, 1 - max(0, f - UK_DN - .3) / .3);
      if (F) { want = F.a; fy = 30; s.big = true; s.side = 1; s.sl = 0; if (!F.fired) { q = min(1, (f - F.t0) / .3); s.pn = -.5 * q; usc = 1.5 + .25 * q; } else { s.pn = F.boom ? max(0, 1 - max(0, f - F.tb - .5) / .4) : 1; usc = 1.75; } } }
    if (fin && !fin.killed) s.up = clamp(fin.t * 1.4, 0, 1);
  } else {
    var cur = null, S2 = skOf('eiszeit'), sc = S2 && S2.st, tac = 0, tel = .9, ba = 0, tw = 0, kp = kyPose(); for (i = hsw.length - 1; i >= 0; i--) if (hsw[i].k !== 'imp') { cur = hsw[i]; break; }
    if (cur && !ult) { f = cur.t / cur.d; want = cur.a; fy = 45;
      if (cur.k === 'smash' || cur.k === 'quake' || cur.k === 'gsmash') { var g3 = cur.k === 'gsmash', t0 = cur.k === 'quake' ? .2 : g3 ? .3 : .12, t1 = cur.k === 'quake' ? .32 : g3 ? .42 : .22, hi = g3 || cur.k === 'quake' ? 2.3 : 2; if (f < t0) { tac = min(1, f / t0 * 2.5); tel = lerp(1, hi, easeOut(f / t0)); } else if (f < t1) { tac = 1; tel = lerp(hi, -.42, easeIn((f - t0) / (t1 - t0))); } else if (f < .78) { tac = 1; tel = -.42; } else { tac = 1 - (f - .78) / .22; tel = lerp(-.42, .9, (f - .78) / .22); } }
      else if (cur.k === 'sweep') { var an = kySweep(cur); snap = cur.a + an * .5; ba = an * .5; tel = .02; tw = cur.dir || 1; tac = f < .7 ? 1 : 1 - (f - .7) / .3; }
      else if (cur.k === 'spin') { snap = cur.a + easeOut(min(1, f / .85)) * TAU * 2 - .5; ba = .5; tel = 0; tw = 1; tac = f < .85 ? 1 : 1 - (f - .85) / .15; } }
    if (sc && sc.cast && !ult) { f = sc.cast.t / .5; want = sc.cast.a; fy = 60; tac = f < .7 ? 1 : 1 - (f - .7) / .3; tel = f < .12 ? lerp(2, -.42, f / .12) : -.42; ba = 0; }
    var EWS = skOf('eiswall'), ws = EWS && EWS.st; if (ws && ws.ph === 1 && ws.t < .45 && !ult) { f = ws.t / .45; want = ws.a; fy = 60; tac = f < .7 ? 1 : 1 - (f - .7) / .3; tel = f < .15 ? lerp(2, -.42, f / .15) : -.42; ba = 0; }
    if (P.skI > 0 && P.skLift > 0) { tac = 1; tel = 2.1; }
    s.act = tac; s.el = tel; s.ba = ba; s.tw = tw; s.away = alt || !!(ult && ult.kyra && ult.away);
    if (G.nova && !G.nova.slam) s.up = 1;
    if (ult && ult.kyra) { usc = 1.5; f = ult.t; want = kp >= 0 && ult.ka != null ? ult.ka : P.aim; fy = 30; s.act = 0; s.up = f < KY_IN * .75 ? min(1, f / .15) : 0; if (f >= KY_IN * .75 && f < KY_IN + .3) { s.act = f < KY_IN ? 1 : 0; s.el = lerp(1.8, .1, clamp((f - KY_IN * .75) / (KY_IN * .25), 0, 1)); }
      H.kk = H.kk || [0, 0, 0]; for (i = 0; i < 3; i++) { H.kk[i] = lerp(H.kk[i], kp === i ? 1 : 0, min(1, dt * (i === 1 ? 34 : 20))); s['k' + i] = H.kk[i]; } if (kp === 1) usc = 2; else if (kp === 0) usc = 1.7; }
    else if (H.kk) H.kk[0] = H.kk[1] = H.kk[2] = 0;
    if (fin && !fin.killed) s.up = clamp(fin.t * 1.4, 0, 1);
    var hk = 'blade_' + hamKind(); if (H.bm !== m || H.k !== hk) { H.bm = m; H.k = hk; m.hs = 1; m.geo.ham = L.model(hk).geo.ham; m.buf = null; }
  }
  if (G.hd && G.hd.k === 2 && G.hd.t < .17) snap = G.hd.a + G.hd.t / .17 * TAU;
  if (snap != null) H.yaw = snap; else H.yaw += wrapA(want - H.yaw) * min(1, dt * fy);
  if (!ky && s.pn) s.pa = wrapA(want - H.yaw);
  // Beine laufen immer in Bewegungsrichtung, der Oberkörper bleibt beim Ziel; über 105° laufen sie rückwärts
  var mv0 = H.run > .05 && (P.mv || spd > 20), lw = mv0 && md > .15 ? wrapA(atan2(dy, dx) - H.yaw) : 0, bw = H.bk ? abs(lw) > 1.45 : abs(lw) > 1.85;
  if (snap != null) { lw = 0; bw = false; } H.bk = bw; if (bw) { lw = wrapA(lw + PI); H.q -= min(md, 4) / 31 * 2; }
  H.ly = lerp(H.ly || 0, clamp(lw, -1.45, 1.45), min(1, dt * 16)); s.ly = H.ly; s.q = H.q;
  H.us = lerp(H.us || 1.16, usc, min(1, dt * 12));
  var E = r3H || {}, b = ky ? L.kyraBones(m, s) : L.urekBones(m, s), k = pScale() * H.us; E.m = m; E.b = b; E.yaw = H.yaw; E.px = S1px(k); E.sc3 = k; E.lift = 0; E.fc = [1, 1, 1]; E.flash = P.inv > 0 && P.inv < 1.5 && !ult && !(P.skI > 0) && floor(realT * 14) % 2 ? .35 : 0;
  var c = COL[lvViolet() ? 'vi' : kitOf().aura[0]], c2 = COL[lvViolet() ? 'vi' : ky ? 'mg' : 'or']; E.ra = [c[0] / 255, c[1] / 255, c[2] / 255]; E.rb = [c2[0] / 255, c2[1] / 255, c2[2] / 255];
  r3H = E; r3L.push(E);
  var ms = (m.sc || 1) * k; H.head = r3Pt(b.head, [2.1, 2.2, .9], H.yaw, ms); H.crown = r3Pt(b.head, [0, 7.4, 0], H.yaw, ms); H.face = sin(H.yaw) > -.55; H.fy = P.y + 7 - pLift(); H.hR = r3Pt(b.haR, [1, 0, 0], H.yaw, ms); H.hL = r3Pt(b.haL, [1, 0, 0], H.yaw, ms); H.foot = r3Pt(b.ftR, [0, 0, 0], H.yaw, ms); H.hand = H.hR; H.tip = b.ham ? r3Pt(b.ham, [19, 0, 0], H.yaw, ms) : null;
  if (H.dash > .5 && dt > 0 && md > 1.5) { H.gh.unshift({ x: P.x, y: H.fy, t: 0 }); if (H.gh.length > 5) H.gh.length = 5; }
  for (i = H.gh.length - 1; i >= 0; i--) { H.gh[i].t += dt; if (H.gh[i].t > .22) H.gh.splice(i, 1); }
}
function S1px(k) { return S * min(1.7, k); }
function skOf(id) { var L = G.sk; if (!L) return null; for (var i = 0; i < L.length; i++) if (L[i] && L[i].def === SKILLS[id]) return L[i]; return null; }
function r3PlayerX() { // Dolche in den Händen, Eiskrone
  var H = r3P, i, a; if (G.wep.hass && !G.wep.darm) { var F = G.hd, fq = F && realT - F.st < .12 ? (realT - F.st) / .12 : 1; for (i = 0; i < 2; i++) { var h = i ? H.hL : H.hR; dag3(P.x + h[0], H.fy + h[1], H.yaw + (i ? -1 : 1) * (F && fq < 1 ? 1.5 - 3 * fq : .55), 1, 1); } ctx.imageSmoothingEnabled = true; }
  if (crownOn() && H.crown) { var x = P.x + H.crown[0], y = H.fy + H.crown[1] - 1.5 - sin(realT * 2.6), k = r3H.sc3; ctx.imageSmoothingEnabled = true; for (i = 0; i < 7; i++) { a = realT * .8 + i / 7 * TAU; var q = (i % 2 ? 4.6 : 7) * k; if (sin(a) < 0) { ctx.globalAlpha = .85; ctx.drawImage(txCrystal(i % 3, 'ic'), x + cos(a) * 4.6 * k - q * .2, y + sin(a) * 2 * k - q, q * .4, q); } } for (i = 0; i < 7; i++) { a = realT * .8 + i / 7 * TAU; q = (i % 2 ? 4.6 : 7) * k; if (sin(a) >= 0) { ctx.globalAlpha = 1; ctx.drawImage(txCrystal(i % 3, 'ic'), x + cos(a) * 4.6 * k - q * .2, y + sin(a) * 2 * k - q, q * .4, q); } } ctx.globalAlpha = 1; }
}
var SKRIM = { legende: [[1, .85, .35], [1, .12, .2]], block: [[1, .2, .3], [.1, .9, 1]], himmel: [[.9, .62, .22], [.5, .35, 1]], gurt: [[1, .2, .3], [.4, .5, 1]], walk: [[.25, .65, 1], [.8, .5, .15]], glut: [[1, .45, .1], [1, .1, .25]] }; // Randlicht je Skin
function r3HeroRim(id) { return SKRIM[id.split('_')[1]] || (/^urek/.test(id) ? [[1, .7, .2], [.7, .2, 1]] : /^kyra/.test(id) ? [[.4, .9, 1], [.9, .2, .7]] : [[.1, 1, 1], [.8, .14, .7]]); }
function r3HamIn(id, m) { if (!m.hs) { m.hs = 1; m.geo.ham = W.L3.model(id === 'kyra_glut' ? 'blade_ham_glut' : 'blade_ham').geo.ham; m.buf = null; } } // Hammer fürs Menü/Porträt einsetzen
function r3PoseX(id, m, pose, t) {
  var L = W.L3, s; if (/^kyra/.test(id)) { s = pose === 'cut' ? { q: .2, t: .7, run: 0, dash: 0, act: 1, ba: .9, el: 1.2, tw: 0, sw: .5 } : { q: .1, t: t || .4, run: 0, dash: 0, act: 0, sw: .2 }; return L.kyraBones(m, s); }
  s = pose === 'cut' ? { q: .2, t: .7, run: 0, dash: 0, pn: .75, side: -1, pa: .1, big: true, act: 1 } : { q: .1, t: t || .4, run: 0, dash: 0 }; return L.urekBones(m, s);
}
function r3PorX(id, m, w, h, pose) { var R = r3HeroRim(id); try { if (/^kyra/.test(id)) r3HamIn(id, m); var b = r3PoseX(id, m, pose); return W.L3.shot(id, w, h, pose === 'cut' ? { b: b, yaw: .75, el: .2, bw: 27, bh: 27 * h / w, fy: 1.2, out: .13, noShadow: true, ra: R[0], rb: R[1] } : { b: b, yaw: pose === 'back' ? -2.2 : 1.15, el: .38, bw: 25, bh: 25 * h / w, fy: .93, out: .17, noShadow: true, ra: R[0], rb: R[1] }); } catch (e) { return null; } }
function r3MenuX(cx, cy) { // Menü: gewählter Charakter mit eigener Vorführung
  var L = W.L3, id = skMdl(save.char, selSkin(save.char)), m = L.defs[id] && L.model(id); if (!m) return false; var ky = save.char === 'kyra', M = R3MH; if (M.m !== m) { M.m = m; if (ky) { m.hs = 0; r3HamIn(id, m); } m.buf = null; }
  var t = realT, k = VH / 46, cyc = t % 9, x = cx + VW * .73, y = cy + VH * .82, i, s, q, f, R = r3HeroRim(id), c1 = ky ? 'ic' : 'au', c2 = ky ? 'mg' : 'vi';
  if (ky) { q = cyc - 6.2; s = { q: 0, t: t * .7, run: 0, dash: 0, sw: .3 + .2 * sin(t * .8), act: q > 0 && q < 1.4 ? min(1, q * 6, (1.4 - q) * 4) : 0, el: q > 0 ? (q < .3 ? lerp(.9, 2, q / .3) : q < .42 ? lerp(2, -.4, (q - .3) / .12) : -.4) : .9 }; M.b = L.kyraBones(m, s); }
  else { q = (cyc - 6.2) / .26; var n = floor(q), u = q - n, on = q > 0 && n < 6; s = { q: 0, t: t * .7, run: 0, dash: 0, act: on ? 1 : 0, pn: on ? (u < .3 ? u / .3 : 1 - (u - .3) / .7) : 0, side: n % 2 ? 1 : -1, pa: 0, big: n === 5 }; M.b = L.urekBones(m, s); }
  M.yaw = 1.05 + .06 * sin(t * .5); M.px = S * k; M.bw = m.bw; M.bh = m.bh; M.ra = R[0]; M.rb = R[1]; M.noShadow = false; M.out = .17;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.drawImage(glowSpr(c2), x - VH * .62, y - VH * .85, VH * 1.24, VH * 1.1); ctx.globalAlpha = .4; ctx.drawImage(glowSpr(c1), x - VH * .45, y - VH * .2, VH * .9, VH * .42);
  ctx.globalAlpha = .55; ctx.lineWidth = 1.2; for (i = 0; i < 3; i++) { ctx.strokeStyle = cstr(i & 1 ? c2 : c1, 1); ctx.beginPath(); ctx.ellipse(x, y, VH * (.2 + i * .07), VH * (.13 + i * .046), 0, t * (.3 + i * .15) * (i & 1 ? -1 : 1), t * (.3 + i * .15) * (i & 1 ? -1 : 1) + 4.6); ctx.stroke(); }
  if (ky && cyc > 6.62 && cyc < 7.2) { f = (cyc - 6.62) / .58; r3Flat(txShock('ic'), x + VH * .2, y + VH * .02, VH * .5 * easeOut(f), 0, 1 - f); r3Dir(txSpike('wh'), x + VH * .2, y - VH * .03, .3, -VH * .3, -VH * .3, VH * .6, VH * .6, max(0, 1 - f * 3)); }
  if (!ky && on) { f = u; r3Dir(txCone('au'), x + VH * .05, y - VH * .33, 1.0, 0, -VH * .22 * (.6 + f), VH * .55 * (.5 + f), VH * .44 * (.6 + f), .8 * (1 - f)); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; L.live([M]); L.put(ctx, M, x, y, k); return true;
}
/* ---- Böden der drei Bars (Runde 17): Tanzdielen, Neon-Tanzfläche, Casinoteppich ---- */
var R3TX = {}, R3TXK = 0;
function r3TileX(mp) {
  var k = MOB || lowQ ? 2 : 3; if (R3TXK !== k) { R3TX = {}; R3TXK = k; } if (R3TX[mp]) return R3TX[mp];
  var U = R3TW, n = U * k, c = mk(n, n), g = c.getContext('2d'), i, j, x, y, a, q; g.scale(k, k); g.imageSmoothingEnabled = true; SEEDR = mp === 'karaoke' ? 1931 : mp === 'disco' ? 777 : 2424;
  function wrap(px, py, r, fn) { for (var ox = -1; ox < 2; ox++) for (var oy = -1; oy < 2; oy++) { var X = px + ox * U, Y = py + oy * U; if (X + r < 0 || X - r > U || Y + r < 0 || Y - r > U) continue; g.save(); g.translate(X, Y); fn(); g.restore(); } }
  function blot(r, col) { var gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); }
  if (mp === 'karaoke') { // geölte Dielen, warm-violett, mit Glanzkanten
    g.fillStyle = '#2a1a26'; g.fillRect(0, 0, U, U); var PH = 16;
    for (j = 0; j < U / PH; j++) { var xs = sr() * 80, xe = xs + U, sd; x = xs; while (x < xe - 1) { var w = 74 + sr() * 90; if (xe - x - w < 60) w = xe - x; var v = sr(), C = v < .33 ? [52, 30, 34] : v < .66 ? [43, 25, 34] : [60, 36, 36]; y = j * PH;
      for (var o = 0; o < 2; o++) { var X = x - (o ? U : 0); if (o && x + w <= U) break; g.fillStyle = rgba(C, 1); g.fillRect(X, y, w, PH); var l = g.createLinearGradient(0, y, 0, y + PH); l.addColorStop(0, 'rgba(255,190,150,.13)'); l.addColorStop(.14, 'rgba(255,190,150,.03)'); l.addColorStop(.8, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = l; g.fillRect(X, y, w, PH); g.fillStyle = 'rgba(8,3,10,.85)'; g.fillRect(X, y, .9, PH); g.fillStyle = 'rgba(255,200,170,.1)'; g.fillRect(X + .9, y, .5, PH);
        g.fillStyle = 'rgba(10,4,10,.7)'; g.fillRect(X + 4, y + 4, 1.1, 1.1); g.fillRect(X + 4, y + 11, 1.1, 1.1); g.fillRect(X + w - 5, y + 4, 1.1, 1.1); g.fillRect(X + w - 5, y + 11, 1.1, 1.1); }
      sd = SEEDR; for (o = 0; o < 2; o++) { if (o && x + w <= U) break; SEEDR = sd; g.save(); g.translate(o ? -U : 0, 0); g.beginPath(); g.rect(x, y, w, PH); g.clip(); for (i = 0; i < 7; i++) { var gy = y + 2 + sr() * 12, am = 1 + sr() * 2.4, p0 = sr() * 6; g.strokeStyle = sr() < .7 ? 'rgba(12,5,12,.34)' : 'rgba(255,180,140,.07)'; g.lineWidth = .4 + sr() * .7; g.beginPath(); for (a = 0; a <= w; a += 8) g[a ? 'lineTo' : 'moveTo'](x + a, gy + sin(a * .045 + p0) * am); g.stroke(); } if (sr() < .3) { var kx = x + 14 + sr() * (w - 28), ky = y + PH / 2; for (i = 0; i < 4; i++) { g.strokeStyle = 'rgba(10,4,8,.42)'; g.lineWidth = .7; g.beginPath(); g.ellipse(kx, ky, 2 + i * 2, .9 + i * .9, 0, 0, TAU); g.stroke(); } } g.restore(); } x += w; } g.fillStyle = 'rgba(6,2,8,.9)'; g.fillRect(0, j * PH, U, .8); }
    for (i = 0; i < 16; i++) wrap(sr() * U, sr() * U, 70, function () { blot(70, i % 2 ? 'rgba(8,2,14,.3)' : i % 4 ? 'rgba(150,40,110,.12)' : 'rgba(40,110,150,.1)'); });
  } else if (mp === 'disco') { // Glasfliesen 48×48 mit Leuchtkern und Metallfuge
    var T = 48, PAL = [[255, 43, 214], [24, 210, 255], [122, 60, 255], [40, 90, 255], [255, 120, 40], [40, 230, 170]]; g.fillStyle = '#07060f'; g.fillRect(0, 0, U, U);
    for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { var h = r3Hash(i, j, 71), lit = h > .56, C2 = PAL[floor(r3Hash(i, j, 72) * 5.99)], s = lit ? .2 + .28 * r3Hash(i, j, 73) : .06; x = i * T; y = j * T; g.fillStyle = '#131226'; g.fillRect(x + 1.6, y + 1.6, T - 3.2, T - 3.2); q = g.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * .72); q.addColorStop(0, rgba(C2, s)); q.addColorStop(1, rgba(C2, s * .25)); g.fillStyle = q; g.fillRect(x + 1.6, y + 1.6, T - 3.2, T - 3.2);
      g.strokeStyle = lit ? rgba(mixC(C2, [255, 255, 255], .3), .42) : 'rgba(120,120,190,.18)'; g.lineWidth = .9; g.strokeRect(x + 3.4, y + 3.4, T - 6.8, T - 6.8); g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + T * .62, y + 2); g.lineTo(x + 2, y + T * .62); g.fill(); g.fillStyle = 'rgba(200,215,255,.3)'; g.fillRect(x + 1.6, y + 1.6, T - 3.2, .6);
      for (a = 0; a < 25; a++) { g.fillStyle = lit ? rgba(C2, .3) : 'rgba(120,120,190,.09)'; g.beginPath(); g.arc(x + 9 + (a % 5) * 7.5, y + 9 + floor(a / 5) * 7.5, .9, 0, TAU); g.fill(); } }
    for (i = 0; i < 9; i++) for (j = 0; j < 9; j++) { g.fillStyle = '#3a3a58'; g.beginPath(); g.arc(i * T, j * T, 2.4, 0, TAU); g.fill(); g.fillStyle = '#7c7ca4'; g.beginPath(); g.arc(i * T - .5, j * T - .5, 1, 0, TAU); g.fill(); }
    for (i = 0; i < 26; i++) { g.strokeStyle = 'rgba(210,220,255,.07)'; g.lineWidth = .5; x = sr() * U; y = sr() * U; a = sr() * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * 22, y + sin(a) * 22); g.stroke(); }
  } else { // Casino: bordeauxroter Teppich, Rauten aus Goldgarn, Kartenfarben
    var R = 48; g.fillStyle = '#3a0c1c'; g.fillRect(0, 0, U, U);
    for (i = 0; i < 9; i++) for (j = 0; j < 9; j++) { if ((i + j) % 2) continue; x = i * R; y = j * R; g.save(); g.translate(x, y); var gn = (i + j * 3) % 4 === 0; g.fillStyle = gn ? '#0f3426' : '#2a0a1c'; g.beginPath(); g.moveTo(0, -R + 4); g.lineTo(R - 4, 0); g.lineTo(0, R - 4); g.lineTo(-R + 4, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(214,160,60,.62)'; g.lineWidth = 1.3; g.stroke(); g.scale(.82, .82); g.strokeStyle = 'rgba(214,160,60,.24)'; g.lineWidth = .8; g.stroke(); g.scale(1.22, 1.22); g.globalAlpha = .62; r3Suit(g, ((i * 5 + j * 7) >> 1) % 4, 0, 0, 13, gn ? '#c89a3a' : (((i * 5 + j * 7) >> 1) % 4) < 2 ? '#c4283e' : '#c89a3a'); g.globalAlpha = 1; g.restore(); }
    for (i = 0; i < 9; i++) for (j = 0; j < 9; j++) { if (!((i + j) % 2)) continue; x = i * R; y = j * R; g.save(); g.translate(x, y); for (a = 0; a < 8; a++) { g.save(); g.rotate(a / 8 * TAU); g.fillStyle = a % 2 ? 'rgba(214,160,60,.42)' : 'rgba(240,190,90,.62)'; g.beginPath(); g.ellipse(a % 2 ? 9 : 12, 0, a % 2 ? 4 : 6, 1.6, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#e8b850'; g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(214,160,60,.3)'; g.lineWidth = .8; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.stroke(); g.restore(); }
    for (i = 0; i < 12; i++) wrap(sr() * U, sr() * U, 80, function () { blot(80, i % 3 ? 'rgba(4,0,8,.34)' : 'rgba(255,150,60,.07)'); });
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'overlay'; g.globalAlpha = mp === 'casino' ? .5 : .22; g.fillStyle = g.createPattern(r3Noise(128, 60, 200, 99), 'repeat'); g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = mp === 'casino' ? .3 : mp === 'disco' ? .12 : .16; g.fillStyle = '#04020c'; g.fillRect(0, 0, n, n); g.globalAlpha = 1;
  return (R3TX[mp] = c);
}
function r3Suit(g, k, x, y, s, col) { // 0 Herz, 1 Karo, 2 Pik, 3 Kreuz
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath();
  if (k === 1) { g.moveTo(0, -1); g.lineTo(.72, 0); g.lineTo(0, 1); g.lineTo(-.72, 0); }
  else if (k === 0) { g.moveTo(0, .95); g.bezierCurveTo(-1.5, -.1, -.85, -1.15, 0, -.4); g.bezierCurveTo(.85, -1.15, 1.5, -.1, 0, .95); }
  else if (k === 2) { g.moveTo(0, -1); g.bezierCurveTo(1.6, .15, .8, .95, .14, .42); g.lineTo(.36, 1); g.lineTo(-.36, 1); g.lineTo(-.14, .42); g.bezierCurveTo(-.8, .95, -1.6, .15, 0, -1); }
  else { g.arc(0, -.5, .42, 0, TAU); g.moveTo(-.05, .2); g.arc(-.47, .2, .42, 0, TAU); g.moveTo(.89, .2); g.arc(.47, .2, .42, 0, TAU); g.moveTo(0, -.2); g.lineTo(.34, 1); g.lineTo(-.34, 1); }
  g.closePath(); g.fill(); g.restore();
}
var R3PKX = {
  karaoke: [['p_kspk', .82], ['p_kstool', .95], ['p_ktable', .95], ['p_kstage', .95], ['p_kbar', .82], ['p_kstool', .95], ['p_kjuke', .85], ['p_kstage', .95], ['p_ktable', .95], ['p_kspk', .82]],
  disco: [['p_dspk', .82], ['p_dtube', .95], ['p_dcouch', .82], ['p_dball', .9], ['p_dtube2', .95], ['p_dtube', .95], ['p_dspk', .82], ['p_dtube2', .95], ['p_dcouch', .82], ['p_dball', .9]],
  casino: [['p_cslot', .9], ['p_cchips', .8], ['p_croul', .85], ['p_crope', .9], ['p_cdice', .85], ['p_cslot', .9], ['p_cdia', .95], ['p_crope', .9], ['p_cchips', .8], ['p_croul', .85]]
};
var R3LTX = { karaoke: { p_kspk: 'mg', p_kstage: 'mg', p_kjuke: 'ye', p_kbar: 'mg', p_ktable: 'mg' }, disco: { p_dspk: 'cy', p_dtube: 'mg', p_dtube2: 'bl', p_dball: 'cy', p_dcouch: 'mg' }, casino: { p_cslot: 'ye', p_cdia: 'cy', p_croul: 'ye' } };
var R3GLX = { karaoke: ['mg', 'or', 'vi'], disco: ['mg', 'cy', 'vi'], casino: ['ye', 'rd', 'or'] };
function r3Spill(v, mp) { // Lache auf dem Boden: Bier, Glitzer oder Cocktail
  return tx3('spl' + mp + v, 200, 120, function (g, w, h) {
    var i, sh = mk(w, h), s = sh.getContext('2d'), C = mp === 'karaoke' ? [[210, 130, 20], [190, 40, 110]][v % 2] : mp === 'disco' ? [[40, 180, 230], [220, 40, 190]][v % 2] : [[190, 30, 60], [210, 150, 30]][v % 2]; s.fillStyle = '#fff'; for (i = 0; i < 10; i++) { s.beginPath(); s.ellipse(w / 2 + (r3Hash(i, v, 3) - .5) * w * .6, h / 2 + (r3Hash(i, v, 4) - .5) * h * .4, 12 + r3Hash(i, v, 5) * 26, 7 + r3Hash(i, v, 6) * 14, 0, 0, TAU); s.fill(); }
    var l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, rgba(mixC(C, [0, 0, 0], .55), .75)); l.addColorStop(1, rgba(mixC(C, [0, 0, 0], .75), .8)); g.fillStyle = l; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    for (i = 0; i < 20; i++) { g.fillStyle = rgba(mixC(C, [255, 255, 255], .5), .08 + .16 * r3Hash(i, v, 9)); g.fillRect(r3Hash(i, v, 10) * w, r3Hash(i, v, 11) * h, 8 + r3Hash(i, v, 12) * 40, 1.2); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(sh, 0, 0); g.globalCompositeOperation = 'destination-over'; s.globalCompositeOperation = 'source-in'; s.fillStyle = rgba(mixC(C, [255, 255, 255], .3), .22); s.fillRect(0, 0, w, h); g.drawImage(sh, 0, 1.2); g.globalCompositeOperation = 'source-over';
  });
}
function r3Deco(mp, v) { // kleine Bodenbilder: Noten, Konfetti, Jetons, Karten, Sterne
  return tx3('dec' + mp + v, 120, 120, function (g) {
    var i, a, P2 = [[255, 43, 214], [24, 232, 255], [255, 210, 31], [122, 80, 255], [61, 255, 122]]; g.translate(60, 60); SEEDR = 31 + v * 7;
    if (v === 0) { for (i = 0; i < 34; i++) { g.save(); g.rotate(sr() * TAU); g.translate(sr() * 52, 0); g.rotate(sr() * TAU); g.fillStyle = rgba(P2[floor(sr() * 4.99)], .35 + sr() * .45); g.fillRect(-2.6, -1.2, 3 + sr() * 4, 2.2); g.restore(); } return; }
    if (mp === 'karaoke') { if (v === 1) { g.strokeStyle = 'rgba(255,43,214,.5)'; g.shadowColor = '#ff2bd6'; g.shadowBlur = 8; g.fillStyle = g.strokeStyle; g.lineWidth = 5; g.beginPath(); g.moveTo(-14, 26); g.lineTo(-14, -26); g.lineTo(22, -34); g.lineTo(22, 18); g.stroke(); g.beginPath(); g.ellipse(-21, 27, 10, 7, -.3, 0, TAU); g.ellipse(15, 19, 10, 7, -.3, 0, TAU); g.fill(); } else { g.strokeStyle = 'rgba(6,3,12,.9)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-54, 20); g.bezierCurveTo(-20, -50, 10, 60, 54, -14); g.stroke(); g.strokeStyle = 'rgba(120,120,170,.5)'; g.lineWidth = 1.6; g.stroke(); } }
    else if (mp === 'disco') { g.strokeStyle = v === 1 ? 'rgba(24,232,255,.6)' : 'rgba(255,43,214,.6)'; g.shadowColor = g.strokeStyle; g.shadowBlur = 10; g.lineWidth = 4; g.beginPath(); for (i = 0; i <= 10; i++) { a = -PI / 2 + i / 10 * TAU; g[i ? 'lineTo' : 'moveTo'](cos(a) * (i % 2 ? 20 : 46), sin(a) * (i % 2 ? 20 : 46)); } g.closePath(); g.stroke(); }
    else if (v === 1) { for (i = 0; i < 3; i++) { g.save(); g.translate([-22, 18, 2][i], [-10, -18, 22][i]); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(2, 3, 17, 0, TAU); g.fill(); g.fillStyle = ['#a81830', '#1c4aa0', '#187a48'][i]; g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fill(); g.strokeStyle = '#d8d8ee'; g.lineWidth = 5; g.setLineDash([6.6, 6.75]); g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 9.4, 0, TAU); g.stroke(); r3Suit(g, i, 0, 0, 5, '#fff'); g.restore(); } }
    else { for (i = -1; i < 2; i++) { g.save(); g.rotate(i * .5); g.translate(i * 16, i * i * 6 - 4); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-13, -18, 30, 42); g.fillStyle = '#c8c8de'; g.fillRect(-15, -21, 30, 42); r3Suit(g, i + 1, 0, 0, 8.5, i ? '#b01c34' : '#15162a'); g.restore(); } }
  });
}
var R3CX = 100;
function r3FloorX(cx, cy, mp) {
  var T = r3TileX(mp), i, j, x, y, px = 1 / S, t = R3T, n3 = QG >= .55, G3 = R3GLX[mp], LT = R3LTX[mp], PK = R3PKX[mp]; ctx.imageSmoothingEnabled = true;
  var x0 = floor(cx / R3TW) * R3TW, y0 = floor(cy / R3TW) * R3TW;
  for (y = y0; y < cy + VH; y += R3TW) for (x = x0; x < cx + VW; x += R3TW) ctx.drawImage(T, round((x - cx) * S) / S + cx, round((y - cy) * S) / S + cy, R3TW + px, R3TW + px);
  ctx.globalCompositeOperation = 'lighter';
  if (n3) for (i = floor((cx - 150) / 300); i <= floor((cx + VW + 150) / 300); i++) for (j = floor((cy - 120) / 240); j <= floor((cy + VH + 120) / 240); j++) { var hq = r3Hash(i, j, 21); ctx.globalAlpha = (mp === 'casino' ? .08 : .12) + .08 * r3Hash(i, j, 22); ctx.drawImage(glowSpr(G3[floor(hq * 2.99)]), (i + r3Hash(i, j, 23)) * 300 - 170, (j + r3Hash(i, j, 24)) * 240 - 115, 340, 230); }
  if (mp === 'disco' && n3) for (i = 0; i < 26; i++) { // Lichtpunkte der Spiegelkugel wandern langsam über den Boden
    var a = i * 2.4 + t * .07, d = 40 + (i % 9) * 34, lx = P && G ? P.x : cx + VW / 2, ly = P && G ? P.y : cy + VH / 2; ctx.globalAlpha = .3; ctx.save(); ctx.translate(lx + cos(a) * d, ly + sin(a) * d * .7); ctx.rotate(a); ctx.drawImage(glowSpr(i % 3 ? 'wh' : 'cy'), -7, -3.4, 14, 6.8); ctx.restore(); }
  if (mp === 'karaoke' && n3) for (i = floor(cx / 260); i <= floor((cx + VW) / 260); i++) for (j = floor(cy / 230); j <= floor((cy + VH) / 230); j++) { // Bühnenscheinwerfer: weiche Farbkegel
    x = (i + .5) * 260 + 40 * sin(t * .3 + i * 2 + j); y = (j + .5) * 230 + 24 * cos(t * .26 + j * 3); ctx.globalAlpha = .16; ctx.drawImage(glowSpr((i + j) & 1 ? 'mg' : 'cy'), x - 62, y - 40, 124, 80); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  r3Props.length = 0; var gx0 = floor((cx - 60) / R3CX), gx1 = floor((cx + VW + 60) / R3CX), gy0 = floor((cy - 50) / R3CX), gy1 = floor((cy + VH + 70) / R3CX), lights = [];
  for (i = gx0; i <= gx1; i++) for (j = gy0; j <= gy1; j++) {
    var h = r3Hash(i, j, 1), wx = (i + .2 + .6 * r3Hash(i, j, 2)) * R3CX, wy = (j + .2 + .6 * r3Hash(i, j, 3)) * R3CX, h4 = r3Hash(i, j, 4), sl = ((i + j * 2) % 3 + 3) % 3; ctx.globalAlpha = 1; // gleichmäßig verteilt: jede dritte Zelle Möbel
    if (sl === 1 && h < .4) { ctx.globalAlpha = mp === 'casino' ? .4 : .55; ctx.drawImage(r3Spill(floor(h4 * 1.99), mp), wx - 28, wy - 17, 56, 34); }
    else if (sl && h < .75) { var dv = floor(h4 * 2.99); ctx.globalAlpha = .85; ctx.save(); ctx.translate(wx, wy); if (dv) ctx.rotate((r3Hash(i, j, 6) - .5) * 1.4); ctx.drawImage(r3Deco(mp, dv), -26, -26, 52, 52); ctx.restore(); }
    else if (!sl && h > .12 && abs(wx) + abs(wy) > 50) { var pk = PK[floor(h4 * PK.length)]; r3Props.push({ n: pk[0], x: wx, y: wy, sc: pk[1] * 1.3, prop: 1, h: h4 }); if (LT[pk[0]]) lights.push(wx, wy, LT[pk[0]]); }
  }
  ctx.globalAlpha = 1; if (n3) { ctx.globalCompositeOperation = 'lighter'; for (i = 0; i < lights.length; i += 3) { ctx.globalAlpha = .3; ctx.drawImage(glowSpr(lights[i + 2]), lights[i] - 70, lights[i + 1] - 42, 140, 92); } ctx.globalCompositeOperation = 'source-over'; }
  if (mode === 'play' && G) r3Gimmick(t); fx3Ground(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
}
function r3Gimmick(t) { // Spotlight (Karaoke) und Plattenteller (Disco) als Bodenbild
  ctx.imageSmoothingEnabled = true;
  if (G.map === 'karaoke' && G.spot) { var s = G.spot, c = G.inSpot ? 'wh' : 'ye'; ctx.globalCompositeOperation = 'lighter'; r3Flat(glowSpr('ye'), s.x, s.y, s.r * 1.5, 0, G.inSpot ? .6 : .4, .62); r3Flat(txRunes('ye'), s.x, s.y, s.r * 1.04, t * .3, G.inSpot ? .5 : .3, .62); r3Flat(txShock(c), s.x, s.y, s.r * (1.04 + .02 * sin(t * 4)), 0, .8, .62); ctx.globalCompositeOperation = 'source-over'; }
  if (G.map === 'disco' && G.cp && G.cp.cur) { var u = G.cp.cur, k = clamp(u.hold / 3, 0, 1), im = tx3('vinyl', 288, 288, function (g) { g.translate(144, 144); var q = g.createRadialGradient(0, 0, 20, 0, 0, 140); q.addColorStop(0, '#20203a'); q.addColorStop(1, '#0a0a16'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 138, 0, TAU); g.fill(); for (var i = 0; i < 34; i++) { g.strokeStyle = 'rgba(150,160,230,' + (.08 + .16 * r3Hash(i, 1, 1)) + ')'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 50 + i * 2.5, 0, TAU); g.stroke(); } g.globalCompositeOperation = 'lighter'; for (i = 0; i < 2; i++) { g.save(); g.rotate(i * PI + .5); for (var j = 0; j < 14; j++) { g.rotate(.028); g.fillStyle = 'rgba(160,200,255,.026)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 136, 0, .5); g.fill(); } g.restore(); } g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d0208c'; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill(); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(0, 0, 38, 0, 2.2); g.lineTo(0, 0); g.fill(); g.fillStyle = '#fff'; g.font = '700 18px ' + F3; g.textAlign = 'center'; g.fillText('10/24', 0, -14); g.fillStyle = '#08060f'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.strokeStyle = '#8a94c8'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 140, 0, TAU); g.stroke(); });
    ctx.globalAlpha = .5; ctx.fillStyle = '#03020a'; ctx.beginPath(); ctx.ellipse(u.x + 3, u.y + 5, 44, 31, 0, 0, TAU); ctx.fill(); r3Flat(im, u.x, u.y, 41, t * 3.2, 1, .7); ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock('cy'), u.x, u.y, 50 + 2 * sin(t * 5), 0, .7, .7); r3Flat(txRunes('mg'), u.x, u.y, 58, -t * .6, .45, .7); ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.translate(u.x, u.y); ctx.scale(1, .7); ctx.lineCap = 'round'; ctx.globalAlpha = .5; ctx.strokeStyle = '#0a1030'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 47, 0, TAU); ctx.stroke(); if (k > 0) { ctx.globalAlpha = 1; ctx.strokeStyle = '#18e8ff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 47, -PI / 2, -PI / 2 + TAU * k); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); } ctx.lineCap = 'butt'; ctx.restore(); }
  ctx.globalAlpha = 1;
}
function r3MapLight(cy, t) { // Lichtpass: Kegel über Spotlight und Plattenteller
  var s, u; if (G.map === 'karaoke' && (s = G.spot)) { var k = G.inSpot ? 1 : .7, h = s.y - cy + 12; ctx.save(); ctx.beginPath(); ctx.moveTo(s.x - 12, cy - 12); ctx.lineTo(s.x + 12, cy - 12); ctx.lineTo(s.x + s.r, s.y); ctx.ellipse(s.x, s.y, s.r, s.r * .62, 0, 0, PI); ctx.closePath(); var l = ctx.createLinearGradient(0, cy, 0, s.y + s.r * .6); l.addColorStop(0, 'rgba(255,240,190,.34)'); l.addColorStop(1, 'rgba(255,225,140,.1)'); ctx.globalAlpha = k * .8; ctx.fillStyle = l; ctx.fill(); ctx.restore(); if (QG > .5) for (var i = 0; i < 8; i++) { var q = (t * .16 + i * .125) % 1, a = i * 2.4 + t * .3; glowW('ye', s.x + cos(a) * s.r * .8 * (1 - q * .4), s.y + sin(a) * s.r * .4 - q * 70, 2.6, .7 * sin(q * PI)); } }
  if (G.map === 'disco' && G.cp && (u = G.cp.cur)) { var w = 26 + 3 * sin(t * 6); ctx.globalAlpha = .45; ctx.drawImage(txBeam('cy'), u.x - w, cy - 10, w * 2, u.y - cy + 14); glowW('mg', u.x, u.y, 60, .35); }
  ctx.globalAlpha = 1;
}
/* ---- Gefahren, Mini-Spiele und Events im 3D-Look (Runde 17) ---- */
function r3Plate(x, y, w, h, c, al) { // abgesenkte Bühnenplatte mit Neonkante, x/y = Mitte
  var X = x - w / 2, Y = y - h / 2; ctx.globalAlpha = .55 * al; ctx.fillStyle = '#000'; r3RR(X + 2, Y + 4, w, h, 7); ctx.fill(); var l = ctx.createLinearGradient(0, Y, 0, Y + h); l.addColorStop(0, '#1c1636'); l.addColorStop(1, '#0a0716'); ctx.globalAlpha = al; ctx.fillStyle = l; r3RR(X, Y, w, h, 7); ctx.fill();
  ctx.strokeStyle = cstr(c, .28); ctx.lineWidth = 5; r3RR(X, Y, w, h, 7); ctx.stroke(); ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .5; ctx.stroke(); ctx.globalAlpha = 1;
}
function r3RR(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function r3Prog(x, y, rx, ry, k, c) { // Fortschrittsring am Boden
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.lineCap = 'round'; ctx.globalAlpha = .5; ctx.strokeStyle = '#080614'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.stroke(); if (k > 0) { ctx.globalAlpha = 1; ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, rx, -PI / 2, -PI / 2 + TAU * min(1, k)); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); } ctx.lineCap = 'butt'; ctx.restore();
}
function r3Still2(n, x, y, sc) { ctx.globalAlpha = 1; if (!W.L3.draw(ctx, n, x, y, 0, 0, 0, sc)) W.L3.want(n); }
function haz3(h, t) { // eine Gefahrenfläche
  var i, a; ctx.imageSmoothingEnabled = true;
  if (h.k === 'fire') { var ff = min(1, (h.d - h.t) * 2); ctx.globalAlpha = .7 * ff; ctx.drawImage(glowDark(), h.x - h.r * 1.2, h.y - h.r * .75, h.r * 2.4, h.r * 1.5); ctx.globalCompositeOperation = 'lighter'; r3Flat(txRunes('or'), h.x, h.y, h.r * .9, t + h.x, .35 * ff, .6); for (i = 0; i < 3; i++) { a = (t * 1.6 + i / 3 + h.x * .01) % 1; ctx.globalAlpha = .7 * ff * sin(a * PI); ctx.drawImage(glowSpr(i ? 'or' : 'ye'), h.x + (i - 1) * h.r * .5 - 7, h.y - a * 16 - 9, 14, 18); } ctx.globalCompositeOperation = 'source-over'; return; }
  if (h.k === 'wave') { var c = h.c || 'mg'; if (h.t < 0) { ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock(c), h.x, h.y, 9, 0, .5, 1); ctx.globalCompositeOperation = 'source-over'; return; } var k = min(1, h.t / h.d), r = h.r * k, w = 1 - k * .6; ctx.globalAlpha = .55 * w; ctx.strokeStyle = '#05030c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 * w; ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = 9; ctx.stroke(); ctx.globalAlpha = w; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = .9; ctx.stroke(); ctx.globalAlpha = .3 * w; ctx.strokeStyle = cstr(c, 1); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(h.x, h.y, r * .84, 0, TAU); ctx.stroke();
    for (i = 0; i < 6; i++) { a = i / 6 * TAU + h.x * .01 + k * 1.2; ctx.globalAlpha = w; ctx.drawImage(r3NoteT(c), h.x + cos(a) * r - 6, h.y + sin(a) * r - 9, 12, 14); } ctx.globalCompositeOperation = 'source-over'; return; }
  if (h.k === 'fog') { var f = min(1, h.t * 2) * min(1, (h.d - h.t) * 1.5); for (i = 0; i < 4; i++) { a = h.x * .03 + i * 1.6 + t * .5; var z = h.r * (1 + .12 * i); ctx.globalAlpha = .5 * f; ctx.drawImage(txSmoke(i % 3), h.x + cos(a) * h.r * .34 - z, h.y + sin(a) * h.r * .22 - z * .8, z * 2, z * 1.6); } ctx.globalAlpha = 1; return; }
  if (h.done) return; var p = clamp(h.t / h.tele, 0, 1), st = h.k === 'stamp', C = st ? 'rd' : 'or';
  if (st) { var X = h.x - h.r, Y = h.y - h.r * .7, W2 = h.r * 2, H2 = h.r * 1.4; ctx.globalAlpha = .3; ctx.fillStyle = '#7a0a22'; r3RR(X, Y, W2, H2, 5); ctx.fill(); ctx.globalAlpha = .5; ctx.fillStyle = '#ff2a4a'; ctx.fillRect(h.x - h.r * p, h.y - h.r * .7 * p, W2 * p, H2 * p); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.strokeStyle = '#ff2a4a'; ctx.lineWidth = 5; r3RR(X, Y, W2, H2, 5); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; worldLabel(h.lb || TX('ZOLL'), h.x, h.y, '#ffd0d8'); }
  else { r3Flat(glowSpr(C), h.x, h.y, h.r * 1.3, 0, .25, 1); ctx.globalAlpha = .4; ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * p, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock(C), h.x, h.y, h.r * 1.12, 0, .95, 1); r3Flat(txRunes(C), h.x, h.y, h.r * .95, t * .8, .5, 1); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1;
}
function glowDark() { return tx3('gdk', 64, 64, function (g) { var q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(20,6,2,.95)'); q.addColorStop(.6, 'rgba(20,6,2,.6)'); q.addColorStop(1, 'rgba(20,6,2,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }); }
function r3NoteT(c) { return tx3('not' + c, 48, 56, function (g) { var C = COL[c] || COL.mg; g.shadowColor = rgba(C, 1); g.shadowBlur = 8; g.fillStyle = g.strokeStyle = rgba(mixC(C, [255, 255, 255], .6), 1); g.lineWidth = 4; g.beginPath(); g.moveTo(18, 42); g.lineTo(18, 12); g.lineTo(38, 8); g.lineTo(38, 36); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(17, 13); g.lineTo(39, 9); g.stroke(); g.beginPath(); g.ellipse(12, 43, 8, 5.6, -.3, 0, TAU); g.ellipse(32, 37, 8, 5.6, -.3, 0, TAU); g.fill(); }); }
function r3Feet() { return tx3('feet', 64, 64, function (g) { g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6; [[20, 36, -.12], [44, 26, .12]].forEach(function (p) { g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); g.beginPath(); g.ellipse(0, -6, 7.6, 12, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, 14, 5.6, 6.4, 0, 0, TAU); g.fill(); g.restore(); }); }); }
function mg3Ground(c, t) {
  var i, bt = G.t * BEAT_HZ, pul = max(0, 1 - beatPh() * 2.4), LC = ['mg', 'ye', 'cy']; ctx.imageSmoothingEnabled = true;
  if (c.k === 'bags') { for (i = 0; i < c.bags.length; i++) if (!c.bags[i].got) r3Case(c.bags[i], t); }
  else if (c.k === 'scan') { ctx.globalCompositeOperation = 'lighter'; r3Flat(txRunes(c.inG ? 'gr' : 'cy'), c.x, c.y + 4, 38, t * .5, .55, .6); ctx.globalCompositeOperation = 'source-over'; r3Prog(c.x, c.y + 4, 33, 20, c.prog / c.need, c.inG ? 'gr' : 'cy'); r3Still2('p_gate3', c.x, c.y + 6, 1.15); }
  else if (c.k === 'duel') {
    r3Plate(c.cx, c.cy - 32, 136, 104, 'mg', .88); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .1 + .12 * pul; ctx.drawImage(glowSpr('mg'), c.cx - 90, c.cy - 90, 180, 120);
    for (i = 0; i < 3; i++) { var x = c.cx + (i - 1) * 40, y = c.cy, tg = false; for (var q = 0; q < c.notes.length; q++) { var n = c.notes[q]; if (!n.j && n.ln === i && n.b - bt < 2.2 && n.b - bt > -.2) { tg = true; break; } }
      var l = ctx.createLinearGradient(0, y - 78, 0, y); l.addColorStop(0, cstr(LC[i], 0)); l.addColorStop(1, cstr(LC[i], .42)); ctx.globalAlpha = 1; ctx.fillStyle = l; ctx.fillRect(x - 7, y - 78, 14, 78); ctx.fillStyle = cstr(LC[i], .7); ctx.fillRect(x - 7, y - 78, .8, 78); ctx.fillRect(x + 6.2, y - 78, .8, 78);
      r3Flat(glowSpr(LC[i]), x, y, 26, 0, tg ? .7 + .3 * pul : .28, .7); r3Flat(txShock(tg ? 'wh' : LC[i]), x, y, 20 + pul * 2.5, 0, tg ? 1 : .6, .7); r3Flat(txRunes(LC[i]), x, y, 15, t * (tg ? 2 : .5), tg ? .9 : .4, .7); }
    ctx.globalCompositeOperation = 'source-over';
  } else if (c.k === 'dance') {
    var ts = c.ts, th = ts * .75, nx = null, cur = null; for (i = 0; i < c.steps.length; i++) if (!c.steps[i].j) { cur = c.steps[i]; nx = c.steps[i + 1] || null; break; }
    r3Plate(c.cx, c.cy, ts * 3 + 12, th * 3 + 12, 'cy', .94);
    for (i = 0; i < 9; i++) { var X = c.cx + (i % 3 - 1) * ts, Y = c.cy + (floor(i / 3) - 1) * th, isT = cur && cur.tile === i, isN = nx && nx.tile === i, col = DCOL[isT ? (cur.b >> 1) % 5 : i % 5], w = ts - 4, h = th - 4, ld = isT ? clamp(1 - (cur.b - bt) / 2, 0, 1) : 0;
      ctx.globalAlpha = 1; ctx.fillStyle = '#120e26'; r3RR(X - w / 2, Y - h / 2, w, h, 4); ctx.fill(); ctx.globalAlpha = isT ? .3 + .5 * ld : c.flash[i] > 0 ? .55 : .13; ctx.fillStyle = c.flash[i] > 0 && !isT ? '#fff' : col; ctx.fill(); ctx.globalAlpha = isT ? 1 : .4; ctx.strokeStyle = isT ? '#fff' : col; ctx.lineWidth = isT ? 1.8 : .9; ctx.stroke(); ctx.globalAlpha = .08; ctx.fillStyle = '#fff'; ctx.fillRect(X - w / 2 + 3, Y - h / 2 + 2, w - 6, h * .32);
      if (isT) { var s = (1 - ld) * 9; ctx.globalAlpha = .9; ctx.strokeStyle = col; ctx.lineWidth = 2; r3RR(X - w / 2 - s, Y - h / 2 - s * .75, w + s * 2, h + s * 1.5, 5); ctx.stroke(); ctx.globalAlpha = 1; ctx.drawImage(r3Feet(), X - 11, Y - 11, 22, 22); }
      if (isN) { ctx.globalAlpha = .4; ctx.drawImage(r3Feet(), X - 8, Y - 8, 16, 16); } }
  } else if (c.k === 'slot') {
    ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock('ye'), c.x, c.y + 6, 31 + 2 * sin(t * 4), 0, .75, .58); r3Flat(txRunes('ye'), c.x, c.y + 6, 27, t * .5, .5, .58); ctx.globalCompositeOperation = 'source-over'; r3Still2('p_cslot', c.x, c.y + 10, 1.7);
    var bx = c.x, by = c.y - 57; r3Plate(bx, by, 62, 24, 'ye', .95); for (i = 0; i < 3; i++) slot3(bx - 19 + i * 19, by, c.reels[i], c.st === 1 && c.sT < .9 + i * .45, i, t);
    if (c.st === 0 && c.spins < 3) worldLabel(TX('EINSATZ ') + max(20, round(runCr() * .25)) + ' CR', c.x, c.y - 75, '#ffd84a');
  }
  ctx.globalAlpha = 1;
}
function slot3(x, y, s, blur, i, t) { // Walzenfeld: Sieben, Diamant, Kirschen
  ctx.fillStyle = '#e8eaff'; ctx.globalAlpha = 1; r3RR(x - 8, y - 9, 16, 18, 2.5); ctx.fill(); if (blur) { ctx.globalAlpha = .7; for (var j = 0; j < 4; j++) { ctx.fillStyle = ['#ff2a4a', '#18c8ff', '#2ad060', '#ffc020'][(j + i) % 4]; ctx.fillRect(x - 6, y - 8 + ((t * 90 + j * 4.5 + i * 3) % 16), 12, 2); } ctx.globalAlpha = 1; return; }
  if (s === 0) { ctx.fillStyle = '#e0142c'; ctx.beginPath(); ctx.moveTo(x - 5, y - 6); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y - 3.4); ctx.lineTo(x + .6, y + 6.4); ctx.lineTo(x - 2.8, y + 6.4); ctx.lineTo(x + 1.4, y - 3); ctx.lineTo(x - 5, y - 3); ctx.fill(); }
  else if (s === 1) { ctx.fillStyle = '#18b8f0'; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x - 6, y - 2); ctx.lineTo(x - 3.4, y - 5.4); ctx.lineTo(x + 3.4, y - 5.4); ctx.lineTo(x + 6, y - 2); ctx.fill(); ctx.fillStyle = '#b8f4ff'; ctx.beginPath(); ctx.moveTo(x - 2.4, y - 2); ctx.lineTo(x, y + 4); ctx.lineTo(x + 2.4, y - 2); ctx.fill(); }
  else { ctx.strokeStyle = '#1c8a3c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 3, y + 2); ctx.quadraticCurveTo(x - 1, y - 5, x + 3, y - 6); ctx.quadraticCurveTo(x + 2, y - 2, x + 3, y + 3); ctx.stroke(); ctx.fillStyle = '#e01c38'; ctx.beginPath(); ctx.arc(x - 3.2, y + 3.4, 3, 0, TAU); ctx.arc(x + 3.2, y + 4, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb0bc'; ctx.fillRect(x - 4.4, y + 1.8, 1.4, 1.4); ctx.fillRect(x + 2, y + 2.4, 1.4, 1.4); }
}
function mg3Light(c, t) {
  var i, bt = G.t * BEAT_HZ; if (c.k === 'scan') { var q = (t * .9) % 1; ctx.globalAlpha = .8 * sin(q * PI); ctx.save(); ctx.translate(c.x, c.y - 50 + q * 52); ctx.rotate(PI / 2); ctx.drawImage(txBeam(c.inG ? 'gr' : 'cy'), -3.5, -26, 7, 52); ctx.restore(); glowW(c.inG ? 'gr' : 'cy', c.x, c.y - 14, 34, .3); }
  else if (c.k === 'duel') for (i = 0; i < c.notes.length; i++) { var n = c.notes[i], d = n.b - bt; if (n.j || d > 4 || d < -.2) continue; var x = c.cx + (n.ln - 1) * 40, k = 1 - clamp(d / 4, 0, 1), y = c.cy - (1 - k) * 76, cc = ['mg', 'ye', 'cy'][n.ln], z = 13 + 8 * k; glowW(cc, x, y, 15, .8); ctx.globalAlpha = 1; ctx.drawImage(r3NoteT(cc), x - z / 2, y - z * .62, z, z * 1.16); }
  else if (c.k === 'dance') { for (i = 0; i < c.steps.length; i++) if (!c.steps[i].j) { var s = c.steps[i]; glowW(['mg', 'cy', 'ye', 'bl', 'te'][(s.b >> 1) % 5], c.cx + (s.tile % 3 - 1) * c.ts, c.cy + (floor(s.tile / 3) - 1) * c.ts * .75, 32, .25 + .4 * clamp(1 - (s.b - bt) / 2, 0, 1)); break; } }
  else if (c.k === 'slot') glowW('ye', c.x, c.y - 30, 44, .3 + .1 * sin(t * 4)); else return false;
  ctx.globalAlpha = 1; return true;
}
function ev3World(E, t, cx, cy) { // Startbahn, Kopfgeld, Abwurfkiste; false = alte Zeichnung
  var i, a; ctx.imageSmoothingEnabled = true;
  if (E.k === 'stamp') { var L = E.D + 60, w = E.w + 8, warn = !E.go; ctx.save(); ctx.translate(E.x, E.y); ctx.rotate(atan2(E.uy, E.ux)); var g = ctx.createLinearGradient(0, -w, 0, w); g.addColorStop(0, 'rgba(255,90,20,.75)'); g.addColorStop(.12, 'rgba(255,90,20,.2)'); g.addColorStop(.88, 'rgba(255,90,20,.2)'); g.addColorStop(1, 'rgba(255,90,20,.75)'); ctx.globalAlpha = warn ? .75 : .4; ctx.fillStyle = g; ctx.fillRect(-L, -w, L * 2, w * 2); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .9; ctx.fillStyle = '#ffb070'; ctx.fillRect(-L, -w, L * 2, 1.2); ctx.fillRect(-L, w - 1.2, L * 2, 1.2);
    if (warn) for (i = -6; i <= 6; i++) { var s = ((t * 90) % 44) + i * 44; ctx.globalAlpha = .85; ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.moveTo(s - 12, -w * .5); ctx.lineTo(s, -w * .5); ctx.lineTo(s + 13, 0); ctx.lineTo(s, w * .5); ctx.lineTo(s - 12, w * .5); ctx.lineTo(s + 1, 0); ctx.fill(); } ctx.restore(); return true; }
  if (E.k === 'bounty') { var e = E.e; if (!e || e.dead) return true; ctx.globalCompositeOperation = 'lighter'; r3Flat(txRunes('rd'), e.x, e.y + 6, 26, t * 1.4, .9, .6); r3Flat(txShock('rd'), e.x, e.y + 6, 22 + 2 * sin(t * 6), 0, .9, .6); ctx.globalCompositeOperation = 'source-over'; var hy = e.y - 46 - 2 * sin(t * 4); ctx.globalAlpha = 1; ctx.fillStyle = '#ff2a4a'; ctx.strokeStyle = '#2a0410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x - 6, hy - 7); ctx.lineTo(e.x + 6, hy - 7); ctx.lineTo(e.x, hy + 4); ctx.closePath(); ctx.stroke(); ctx.fill(); return e.x > cx + 10 && e.x < cx + VW - 10 && e.y > cy + 16 && e.y < cy + VH - 10; }
  if (E.k === 'drop') { var fall = !E.land, k = fall ? E.t / 1.8 : 1; ctx.globalAlpha = .4 + .3 * k; ctx.drawImage(shadowSpr, E.x - 18 * k, E.y - 4 * k, 36 * k, 14 * k); ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock('gr'), E.x, E.y, 48, 0, .8, .75); r3Flat(txRunes('gr'), E.x, E.y, 42, t * .5, .5, .75); ctx.globalCompositeOperation = 'source-over'; if (E.land) r3Prog(E.x, E.y, 46, 34, E.hold / 8, 'gr'); var y = fall ? E.y - (1 - k) * 190 : E.y; r3Still2('p_drop', E.x, y + 5, 1.1); if (fall) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .8; ctx.drawImage(txBeam('gr'), E.x - 9, y - 150, 18, 130); ctx.globalCompositeOperation = 'source-over'; } ctx.globalAlpha = 1; return true; }
  return false;
}
function tell3(e, t) { // Vorwarnungen einzelner Gegner; true = gezeichnet
  if ((e.type === 'spider' || e.type === 'k_stool') && e.js) { ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock('gr'), e.tx, e.ty, 13, 0, .6 + .4 * abs(sin(t * 14)), .7); r3Flat(txRunes('gr'), e.tx, e.ty, 10, t * 3, .7, .7); }
  else if (e.type === 'ghost' && e.gs === 1) { ctx.globalCompositeOperation = 'lighter'; r3Flat(txRunes('ic'), e.tx, e.ty, 13 + 4 * (1 - e.st / .42), t * 4, .8, .7); }
  else if (e.type === 'turret' && e.ls === 1) { ctx.globalCompositeOperation = 'lighter'; r3Aim(e.x, e.y - 8, e.la, TUR_LEN, e.st <= .4 ? 'wh' : 'mg', 1 - e.st / 1.05, e.st <= .4); }
  else if (e.type === 'android') { ctx.globalCompositeOperation = 'lighter'; r3Flat(txShock('pk'), e.x, e.y + 4, 74, 0, .26, 1); }
  else return; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
function r3Aim(x, y, a, len, c, k, lk) { ctx.save(); ctx.translate(x, y); ctx.rotate(a - PI / 2); var w = lk ? 5 : 9 - 5 * k; ctx.globalAlpha = lk ? .95 : .25 + .4 * k; ctx.drawImage(txBeam(c), -w, 0, w * 2, len); ctx.restore(); }
/* ---- Map-Auswahl: gerenderte Szene statt Pixelbild ---- */
var R3MT = {}, R3MS = {
  airport: ['cy', 'bjorn0', [['p_engine', 60, 96, 2.6], ['p_lamp', 420, 108, 2.6], ['p_cart', 118, 236, 2.8], ['p_box2', 440, 238, 2.6]], [['cyborg', 150, 150], ['drone', 330, 100], ['junkie', 370, 196], ['dog', 300, 246], ['r_gun', 208, 92]]],
  karaoke: ['mg', 'kb4', [['p_kstage', 70, 108, 2.8], ['p_kspk', 420, 112, 2.8], ['p_kjuke', 440, 244, 2.8], ['p_ktable', 90, 236, 2.8]], [['k_mic', 158, 146], ['k_drunk', 340, 160], ['k_groupie', 168, 242], ['k_shot', 320, 248], ['k_bouncer', 384, 216]]],
  disco: ['cy', 'db4', [['p_dball', 420, 122, 3], ['p_dtube', 40, 122, 2.8], ['p_dspk', 92, 110, 2.8], ['p_dcouch', 410, 250, 2.6]], [['d_zombie', 150, 156], ['d_roller', 340, 170], ['d_ball', 96, 226], ['d_influ', 172, 248], ['d_bouncer', 334, 250]]],
  casino: ['ye', 'cb4', [['p_cslot', 50, 122, 3], ['p_cslot', 104, 112, 3], ['p_croul', 400, 116, 2.6], ['p_cchips', 440, 246, 2.8]], [['c_chip', 158, 166], ['c_dice', 340, 166], ['c_shark', 90, 210], ['c_dealer', 160, 250], ['c_slot', 346, 248]]]
};
function r3MapThumb(id) {
  if (R3MT[id]) return R3MT[id]; var D3 = R3MS[id], L = W.L3; if (!D3) return null;
  try {
    var c = mk(480, 270), g = c.getContext('2d'), T = id === 'airport' ? r3Tile() : r3TileX(id), L2 = [], k; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(T, -40, -60, 620, 620); g.globalCompositeOperation = 'lighter';
    [[90, 80, D3[0]], [400, 220, 'mg'], [250, 150, D3[0]]].forEach(function (q) { g.globalAlpha = .4; g.drawImage(glowSpr(q[2]), q[0] - 190, q[1] - 130, 380, 260); }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    D3[2].forEach(function (p) { L2.push([p[0], p[1], p[2], p[3], 0, 0]); }); D3[3].forEach(function (p, i) { L2.push([p[0], p[1], p[2], 2.7, atan2(150 - p[2], 245 - p[1]) * .5 + (p[1] > 245 ? PI * .72 : PI * .28), i * .23 % 1]); }); L2.push([D3[1], 245, 214, 3.3, 1.35, .1]); L2.sort(function (a, b) { return a[2] - b[2]; });
    L2.forEach(function (q) { var m = L.model(q[0]); if (!m) return; k = q[3]; var w = round(m.bw * k), h = round(m.bh * k), im = L.shot(q[0], w * 2, h * 2, { yaw: q[4], q: q[5], out: .2, ra: [.1, .9, 1], rb: [1, .2, .8] }); if (im) g.drawImage(im, q[1] - w / 2, q[2] - h * m.fy, w, h); });
    var v = g.createRadialGradient(240, 140, 110, 240, 140, 300); v.addColorStop(0, 'rgba(5,2,16,0)'); v.addColorStop(1, 'rgba(5,2,16,.8)'); g.fillStyle = v; g.fillRect(0, 0, 480, 270); return (R3MT[id] = c);
  } catch (e) { return null; }
}
/*__R3Z__*/
// Texttabellen für die Sprachumschaltung anmelden (Übersetzungen in js/i18n.js)
I18.bind(W.SPR.skins, BOSS_NAMES, BIG_NAMES, RAR, WEAPONS, PASSIVES, SHOP, CHARS, CHAR_KITS, SKIN_SHOP, MAPS, MAP_BOSS, MAP_RBOSS, MAP_ANNOUNCE, LINES_MAP, LINES_UREK, LINES_KYRA, LINES, MOB_NAMES,
  EV_INFO, RBOSS, ULT_TIERS, URK_TIERS, KYR_TIERS, BOSS_LINES, PRIME_ENR_LINES, FRIENDS, ANNOUNCE, STORY, ACH, SK_UP, SKILLS, ROU_MODS, BUFS, CROWD, ROU_LINES, MG_INFO, PROP_N, NUMS_LBL, ARCANA, ST3N);
function boot() {
  try { if (!R3OFF && W.L3 && W.L3.init) W.L3.init(!!(touchDev || touchSeen)); } catch (e) {}
  resize();
  bindInput();
  updateCredits();
  try { renderDpsBtns(); renderCtrlBtns(); renderLangBtns(); } catch (e) {}
  showScreen('scr-main');
  music('menu');
  try { if (D.fonts && D.fonts.load) { D.fonts.load(fp(16)); D.fonts.load(fh(16)); D.fonts.load('italic 700 16px ' + F3); } } catch (e) {}
  W.requestAnimationFrame(frame);
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
