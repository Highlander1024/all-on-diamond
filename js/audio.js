/* 10/24 SURVIVOR – audio.js
 * Sound (Web Audio). Setzt nur window.AUD.
 * Musik: MP3-Dateien (TRACKS, je Map ein Track) über den Musik-Bus; fällt eine Datei aus -> synthetisierter Dark-Synth-Fallback.
 * SFX: vorab erzeugte Klänge aus sfx/sounds.mp3 (Karte: js/sfxmap.js), Zuordnung in SMP; bis sie geladen sind oder wenn sie fehlen -> alte Synth-SFX.
 * Alle Funktionen sind No-ops bis AUD.init() lief und werfen nie.
 */
(function () {
  'use strict';

  /* ================= MUSIK-DATEIEN – EINZIGE STELLE ZUM TAUSCHEN =================
     Eigene Kompositionen (CC0, siehe music/LICENSE.txt).
     src  = Pfad relativ zu index.html. Gleiche src = gleicher Track (Position bleibt erhalten).
     gain = Pegel im Musik-Bus (danach Lautstärkeregler + Kompressor).
     len  = Schleifenlänge in Samples @ 44,1 kHz; die Datei hat davor/danach je LOOP_PAD Samples Umlauf-Pad
            (für lückenlose AudioBuffer-Schleifen). Ohne len wird die ganze Datei geschleift.
     drone = zusätzlich dunkle Synth-Drone-Schicht über der Datei.
     Modus 'menu' -> menu, 'boss' -> boss, 'game' -> Track der aktuellen Map (AUD.setMap, Standard airport).
     Fehlt ein Eintrag oder lädt die Datei nicht (Fehler / Watchdog) -> Synth-Musik für diesen Modus. */
  const TRACKS = {
    menu: { src: 'music/menu.mp3', gain: 0.5, len: 5080320 },       // 100 BPM, 115,2 s
    boss: { src: 'music/boss.mp3', gain: 0.55, len: 4671559 },      // 145 BPM, 105,9 s
    airport: { src: 'music/airport.mp3', gain: 0.5, len: 7471059 }, // 136 BPM, 169,4 s
    karaoke: { src: 'music/karaoke.mp3', gain: 0.5, len: 4704000 }, // 126 BPM, 106,7 s
    disco: { src: 'music/disco.mp3', gain: 0.5, len: 5462710 },     // 124 BPM, 123,9 s
    casino: { src: 'music/casino.mp3', gain: 0.5, len: 4939200 },   // 120 BPM, 112,0 s
    bahn: { src: 'music/bahn.mp3', gain: 0.48, len: 4490182 },      // 132 BPM, 101,8 s
    raben: { src: 'music/raben.mp3', gain: 0.45, len: 4704000 }     // 108 BPM, 106,7 s
  };
  var MAPS = { airport: 1, karaoke: 1, disco: 1, casino: 1, bahn: 1, raben: 1 }, mapId = 'airport';
  var LOOP_PAD = 2048, LOOP_SR = 44100, LOAD_TIMEOUT_BUF = 12000;
  var FADE = 1.0, LOAD_TIMEOUT = 6000;

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, noiseBuf = null;
  var comp, master, musIn, musVol, musRev, musRevVol, sfxIn, sfxVol, sfxRev, sfxRevVol;
  var crunch, soft, evil, hCrunch, hSoft, hitBus, hitRev, cathRev, gateRev, duck, dlyIn, dly, synOut, synRv, bDist, mDist;
  var musDuck = null, smpVol = null, smpBg = null, smpLo = null;
  var volM = 0.6, volS = 0.8, mode = 'off', timer = null;
  var SFX_TRIM = 0.86; // SFX-Bus gesamt etwas unter die Musik
  var last = {};
  /* SFX-Budget (Mobil): ev = laufende SFX-Ereignisse (ein AUD.sfx-Aufruf mit noch klingenden Stimmen),
     src = laufende SFX-Quellknoten. Ueber Budget werden neue niedrig priorisierte SFX (Treffer, Schwuenge ...) verworfen.
     VK = Pegelfaktor des gerade erzeugten Ereignisses, RED = Umleitung auf den Treffer-Bus (weichere Hoehen). */
  var lowPower = false, evN = 0, srcN = 0, curEv = null, VK = 1, RED = null;
  var bgBus = null, BGM = 0; // Hintergrund-Waffen (nicht charaktergebunden): leiser + Tiefpass (AUD.sfxBg)
  function srcEnd(ev) { if (!ev || ev.dead) return; srcN--; if (--ev.n <= 0 && ev.on) { ev.on = false; evN--; } }
  // Browser verschlucken unter Last vereinzelt 'ended' -> abgelaufene Ereignisse selbst austragen, sonst bleibt das Budget voll und Treffer verstummen
  var evL = [], evT = 0;
  function evSweep() {
    var t = ctx.currentTime; if (t - evT < 0.5) return; evT = t;
    evL = evL.filter(function (e) {
      if (!e.on) return false;
      if (e.end + 0.4 > t) return true;
      srcN -= e.n; evN--; e.on = false; e.dead = true; return false;
    });
  }
  function maxEv() { return sBuf ? (lowPower ? 26 : 40) : lowPower ? 14 : 24; } // fertige Klänge sind viel billiger als Synth
  function maxSrc() { return lowPower ? 110 : 220; }

  function clamp(v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function ms() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function thr(k, gap) { var t = ms(); if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ungerade Länge -> Eingang 0 ergibt exakt 0 (kein DC-Offset) – für alle Verzerrer
  function curveM(k) {
    var n = 1025, c = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i * 2 / (n - 1) - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }

  // AudioParam sanft von aktuellem Wert auf v rampen
  function ramp(p, v, dur) {
    var now = ctx.currentTime;
    try { p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.linearRampToValueAtTime(v, now + dur); }
    catch (e) { try { p.value = v; } catch (e2) {} }
  }

  /* Universal-Stimme: Oszillator oder Rauschen -> (Filter) -> Hüllkurve -> Ausgang (+Hall/Delay-Send).
     p: type,f,f2,g(glide) | noise | ft,ff,ff2,fg,q,ffm(filterFreqParam,t) | a,h,d,v | t | out, rv, rb, dl | det | fm(freqParam,t) */
  function voice(p) {
    if (!ctx) return null;
    var nodes = [];
    try {
      var t = p.t || ctx.currentTime, a = p.a || 0.002, h = p.h || 0, d = p.d || 0.1, end = t + a + h + d, src;
      if (p.noise) {
        src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        src.start(t, Math.random() * 1.5);
      } else {
        src = ctx.createOscillator(); src.type = p.type || 'sine';
        src.frequency.setValueAtTime(p.f, t);
        if (p.f2) src.frequency.exponentialRampToValueAtTime(p.f2, t + (p.g || a + d));
        if (p.fm) p.fm(src.frequency, t);
        if (p.det) src.detune.setValueAtTime(p.det, t);
        src.start(t);
      }
      nodes.push(src);
      var node = src;
      if (p.ft) {
        var f = ctx.createBiquadFilter(); f.type = p.ft;
        f.frequency.setValueAtTime(p.ff, t);
        if (p.ff2) f.frequency.exponentialRampToValueAtTime(p.ff2, t + (p.fg || a + d));
        if (p.ffm) p.ffm(f.frequency, t);
        f.Q.setValueAtTime(p.q || 0.7, t);
        node.connect(f); node = f; nodes.push(f);
      }
      var g = ctx.createGain(), vv = Math.max(0.0002, p.v * VK); nodes.push(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vv, t + a);
      if (h) g.gain.setValueAtTime(vv, t + a + h);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      node.connect(g);
      if (p.pan != null && ctx.createStereoPanner) { // optional: Stereo-Position (pan -1..1, panm(panParam,t) = Bewegung)
        var pn = ctx.createStereoPanner(); nodes.push(pn);
        pn.pan.setValueAtTime(Math.max(-1, Math.min(1, +p.pan || 0)), t);
        if (p.panm) p.panm(pn.pan, t);
        g.connect(pn); g = pn;
      }
      var o = p.out || sfxIn;
      if (BGM && bgBus && (o === sfxIn || o === hitBus)) o = bgBus;
      g.connect(RED ? RED(o) : o);
      if (p.rv && !(lowPower && curEv && p.rv < 0.3)) { var s = ctx.createGain(); s.gain.value = p.rv; g.connect(s); s.connect(p.rb || sfxRev); nodes.push(s); }
      if (p.dl) { var s2 = ctx.createGain(); s2.gain.value = p.dl; g.connect(s2); s2.connect(dlyIn); nodes.push(s2); }
      src.stop(end + 0.03);
      var ev = curEv;
      if (ev) { ev.n++; srcN++; if (end > ev.end) ev.end = end; }
      src.onended = function () {
        for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
        srcEnd(ev);
      };
      return src;
    } catch (e) {
      for (var j = 0; j < nodes.length; j++) { try { nodes[j].disconnect(); } catch (e2) {} }
      return null;
    }
  }

  function build() {
    var sr = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, sr * 2, sr);
    var nd = noiseBuf.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6;
    comp.attack.value = 0.002; comp.release.value = 0.18;
    master = ctx.createGain(); master.gain.value = 0.9;
    comp.connect(master); master.connect(ctx.destination);

    // Hall: generierte Impulsantwort (Stereo, ~2.2 s)
    var len = Math.floor(sr * 2.2), ir = ctx.createBuffer(2, len, sr);
    for (var c = 0; c < 2; c++) {
      var ch = ir.getChannelData(c);
      for (var k = 0; k < len; k++) ch[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3.2);
    }
    var conv = ctx.createConvolver(); conv.buffer = ir;
    var revOut = ctx.createGain(); revOut.gain.value = 0.55;
    conv.connect(revOut); revOut.connect(comp);

    musIn = ctx.createGain(); musVol = ctx.createGain(); musDuck = ctx.createGain(); musIn.connect(musVol); musVol.connect(musDuck); musDuck.connect(comp);
    sfxIn = ctx.createGain(); sfxVol = ctx.createGain(); sfxIn.connect(sfxVol); sfxVol.connect(comp);
    musRev = ctx.createGain(); musRevVol = ctx.createGain(); musRev.connect(musRevVol); musRevVol.connect(conv);
    sfxRev = ctx.createGain(); sfxRevVol = ctx.createGain(); sfxRev.connect(sfxRevVol); sfxRevVol.connect(conv);

    // Verzerrung: hart für Crunch, weich für Thumps
    crunch = ctx.createWaveShaper(); crunch.curve = curveM(14); crunch.oversample = '2x';
    var cg = ctx.createGain(); cg.gain.value = 0.55; crunch.connect(cg); cg.connect(sfxIn);
    soft = ctx.createWaveShaper(); soft.curve = curveM(2.5);
    var sg = ctx.createGain(); sg.gain.value = 0.8; soft.connect(sg); sg.connect(sfxIn);
    // Brutale Verzerrung fuer Ulti-Growl/Impact (danach dunkel gefiltert, leise eingepegelt)
    evil = ctx.createWaveShaper(); evil.curve = curveM(40); evil.oversample = '4x';
    var eLP = ctx.createBiquadFilter(); eLP.type = 'lowpass'; eLP.frequency.value = 2400; eLP.Q.value = 0.6;
    var eG = ctx.createGain(); eG.gain.value = 0.3; evil.connect(eLP); eLP.connect(eG); eG.connect(sfxIn);

    // Treffer-Bus: gleiche Shaper wie crunch/soft (Charakter identisch), danach -28 %, weicher Hoehen-Shelf + sanfter Tiefpass
    hitBus = ctx.createGain(); hitBus.gain.value = 0.72;
    var hSh = ctx.createBiquadFilter(); hSh.type = 'highshelf'; hSh.frequency.value = 4200; hSh.gain.value = -6.5;
    var hLP = ctx.createBiquadFilter(); hLP.type = 'lowpass'; hLP.frequency.value = 9000; hLP.Q.value = 0.5;
    hitBus.connect(hSh); hSh.connect(hLP); hLP.connect(sfxIn);
    hitRev = ctx.createGain(); hitRev.gain.value = 0.72; hitRev.connect(sfxRev);
    // Hintergrund-Bus fuer nicht charaktergebundene Waffen: dunkler (Tiefpass ~2,4 kHz), Hoehen weich – sitzt hinter Charakter-Waffen
    bgBus = ctx.createGain(); bgBus.gain.value = 1;
    var bgLP = ctx.createBiquadFilter(); bgLP.type = 'lowpass'; bgLP.frequency.value = 2400; bgLP.Q.value = 0.5;
    bgBus.connect(bgLP); bgLP.connect(sfxIn);
    hCrunch = ctx.createWaveShaper(); hCrunch.curve = crunch.curve; hCrunch.oversample = '2x';
    var hcg = ctx.createGain(); hcg.gain.value = 0.55; hCrunch.connect(hcg); hcg.connect(hitBus);
    hSoft = ctx.createWaveShaper(); hSoft.curve = soft.curve;
    var hsg = ctx.createGain(); hsg.gain.value = 0.8; hSoft.connect(hsg); hsg.connect(hitBus);

    // Kathedralen-Hall (~4.2 s, dunkler werdender Schweif, mit Predelay) fuer divine()
    var clen = Math.floor(sr * 4.2), pre = Math.floor(sr * 0.035), cir = ctx.createBuffer(2, clen, sr);
    for (var cc = 0; cc < 2; cc++) {
      var cd = cir.getChannelData(cc), lp = 0;
      for (var q = 0; q < clen; q++) {
        if (q < pre) { cd[q] = 0; continue; }
        var x = (q - pre) / (clen - pre), coef = 0.15 + 0.8 * x; // spaeter dunkler
        lp = lp * coef + (Math.random() * 2 - 1) * (1 - coef);
        cd[q] = lp * Math.pow(1 - x, 2.2) * Math.exp(-x * 1.2) * (1.6 + 2.5 * x);
      }
    }
    var cconv = ctx.createConvolver(); cconv.buffer = cir;
    var cOut = ctx.createGain(); cOut.gain.value = 0.5;
    cathRev = ctx.createGain(); cathRev.connect(cconv); cconv.connect(cOut); cOut.connect(sfxVol);

    // Gated Reverb (~0.26 s dichter, heller Raum, dann harter Schnitt) fuer cineastische Einschlaege
    var glen = Math.floor(sr * 0.3), gir = ctx.createBuffer(2, glen, sr), gcut = Math.floor(sr * 0.26);
    for (var gc = 0; gc < 2; gc++) {
      var gd = gir.getChannelData(gc);
      for (var gq = 0; gq < glen; gq++) {
        var env = gq < gcut ? (0.55 + 0.45 * (1 - gq / gcut)) : Math.max(0, 1 - (gq - gcut) / (glen - gcut)) * 0.55;
        gd[gq] = (Math.random() * 2 - 1) * env * 0.35;
      }
    }
    var gconv = ctx.createConvolver(); gconv.buffer = gir;
    var gHP = ctx.createBiquadFilter(); gHP.type = 'highpass'; gHP.frequency.value = 220;
    var gOut = ctx.createGain(); gOut.gain.value = 0.5;
    gateRev = ctx.createGain(); gateRev.connect(gconv); gconv.connect(gHP); gHP.connect(gOut); gOut.connect(sfxVol);

    // Synth-Musik-Bus: synOut/synRv = Ein-/Ausblenden des Fallbacks; duck = Sidechain-Pumpen;
    // bDist = verzerrter Bass; mDist = Grit für Lead/Kick-Click; Delay punktierte Achtel.
    synOut = ctx.createGain(); synOut.gain.value = 0.0001; synOut.connect(musIn);
    synRv = ctx.createGain(); synRv.gain.value = 0.0001; synRv.connect(musRev);
    duck = ctx.createGain(); duck.connect(synOut);
    bDist = ctx.createWaveShaper(); bDist.curve = curveM(9); bDist.oversample = '2x';
    var bLP = ctx.createBiquadFilter(); bLP.type = 'lowpass'; bLP.frequency.value = 3400; bLP.Q.value = 0.5;
    var bG = ctx.createGain(); bG.gain.value = 0.42; bDist.connect(bLP); bLP.connect(bG); bG.connect(duck);
    mDist = ctx.createWaveShaper(); mDist.curve = curveM(4); mDist.oversample = '2x';
    var mG = ctx.createGain(); mG.gain.value = 0.6; mDist.connect(mG); mG.connect(synOut);
    dlyIn = ctx.createGain();
    dly = ctx.createDelay(1.0); dly.delayTime.value = 60 / 134 * 0.75;
    var fb = ctx.createGain(); fb.gain.value = 0.4;
    var dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2200;
    dlyIn.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly);
    var dOut = ctx.createGain(); dOut.gain.value = 0.55; dlp.connect(dOut); dOut.connect(synOut);
    // Klang-Bus der vorab erzeugten SFX: am Musik-Kompressor vorbei (der würde den Einschlag wegdrücken), nur ein Spitzenbegrenzer
    smpVol = ctx.createGain();
    var lim = ctx.createDynamicsCompressor(), lg = ctx.createGain();
    lim.threshold.value = -2; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
    lg.gain.value = 0.81; // gleicht die automatische Aufholverstärkung des Begrenzers aus
    smpVol.connect(lim); lim.connect(lg); lg.connect(ctx.destination);
    smpBg = ctx.createBiquadFilter(); smpBg.type = 'lowpass'; smpBg.frequency.value = 3200; smpBg.Q.value = 0.5;
    smpLo = ctx.createGain(); smpLo.connect(smpVol); smpBg.connect(smpLo); // normale Treffer: weichen Q, E und Ulti kurz aus (slam)
    applyLP();
    applyVol();
  }

  // Low-Power: Oversampling der Verzerrer aus (spart CPU), weniger Schichten/Stimmen in den SFX (siehe lowPower-Abfragen)
  function applyLP() {
    if (!ctx || !crunch) return;
    try {
      crunch.oversample = hCrunch.oversample = lowPower ? 'none' : '2x';
      evil.oversample = lowPower ? 'none' : '4x';
    } catch (e) {}
  }
  // Treffer-SFX: Ausgaenge auf den Treffer-Bus umleiten (gleiche Shaper, weichere Hoehen)
  function toHit(o) { return o === sfxIn ? hitBus : o === crunch ? hCrunch : o === soft ? hSoft : o; }

  function applyVol() {
    if (!ctx) return;
    try {
      var t = ctx.currentTime;
      musVol.gain.setTargetAtTime(volM * 0.67, t, 0.015); musRevVol.gain.setTargetAtTime(volM * 0.67, t, 0.015);
      sfxVol.gain.setTargetAtTime(volS * SFX_TRIM, t, 0.015); sfxRevVol.gain.setTargetAtTime(volS * SFX_TRIM, t, 0.015);
      smpVol.gain.setTargetAtTime(volS * 1.66, t, 0.015);
    } catch (e) {}
    elVol();
  }

  /* ---------------- Musik-Dateien ----------------
     Bevorzugt: fetch + decodeAudioData -> AudioBufferSourceNode (loop, loopStart/loopEnd = lückenlose Schleife) -> Musik-Bus.
     Fallback 1 (fetch/Dekodieren scheitert): HTMLAudioElement -> MediaElementSource -> Musik-Bus.
     Fallback 2 (kein Routing möglich: file://, sandboxed iframe): Element direkt abspielen, el.volume per Timer.
     Fallback 3 (Datei fehlt / lädt nicht): Synth-Musik. Map-Tracks werden erst geladen, wenn sie gebraucht werden. */
  var tracks = {}, active = null, routed = false, elTimer = null;

  // Web-Audio-Routing nur bei echtem (nicht-opakem) http(s)-Origin; sonst (file://, sandboxed iframe)
  // würde MediaElementSource Stille liefern -> dann Element direkt abspielen und el.volume steuern.
  function canRoute() {
    try {
      var p = location.protocol, o = (typeof window.origin === 'string') ? window.origin : location.origin;
      return (p === 'http:' || p === 'https:') && !!o && o !== 'null';
    } catch (e) { return false; }
  }

  function specFor(m) {
    if (m === 'game') return TRACKS[mapId] || TRACKS.airport || null;
    return TRACKS[m] || null;
  }

  function getTrack(spec) {
    var src = spec.src;
    if (tracks[src]) return tracks[src];
    var t = { src: src, spec: spec, kind: null, el: null, g: null, buf: null, node: null, ls: 0, le: 0, pos: 0, t0: 0,
      state: 'load', lvl: 0, tgt: 0, to: null, ps: null, drop: false, map: !!MAPS[keyOf(spec)] };
    tracks[src] = t;
    var canBuf = false;
    try { canBuf = routed && typeof window.fetch === 'function' && typeof Promise === 'function' && !!ctx.decodeAudioData; } catch (e) {}
    if (canBuf) loadBuf(t); else loadEl(t);
    return t;
  }
  function keyOf(spec) { for (var k in TRACKS) if (TRACKS[k] === spec) return k; return ''; }

  function decode(ab) {
    return new Promise(function (res, rej) {
      try { var p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); }
    });
  }

  function loadBuf(t) {
    t.kind = 'buf';
    try {
      t.g = ctx.createGain(); t.g.gain.value = 0; t.g.connect(musIn);
      fetch(t.src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(decode)
        .then(function (b) { gotBuf(t, b); }, function () { toEl(t); });
    } catch (e) { toEl(t); }
  }

  function gotBuf(t, b) {
    if (tracks[t.src] !== t || !b) return; // inzwischen freigegeben
    t.buf = b;
    // Datei = [Pad | Schleife | Pad] bei 44,1 kHz (Pad = Fortsetzung der Schleife). Decoder ohne Gapless-Info
    // liefern ~1105 Samples Encoder-Delay zusätzlich -> verschieben; kleine Restfehler landen im Pad (kein Knacks).
    var len = t.spec.len > 0 ? t.spec.len / LOOP_SR : 0, pad = LOOP_PAD / LOOP_SR;
    if (len > 0 && b.duration >= len + pad) {
      var extra = b.duration - len - 2 * pad;
      t.ls = pad + (extra > 0.012 ? 1105 / LOOP_SR : 0);
      t.le = t.ls + len;
      if (t.le > b.duration) { t.ls = 0; t.le = b.duration; }
    } else { t.ls = 0; t.le = b.duration; }
    var late = t.state === 'fail';
    t.state = 'ok';
    if (t.to) { clearTimeout(t.to); t.to = null; }
    if (late) { try { apply(); } catch (e) {} } // Datei kam nach dem Watchdog doch noch -> vom Synth zurück zur Datei
    else if (t.tgt > 0) {
      try { // sanft einblenden statt hart einsetzen
        var gp = t.g.gain, now = ctx.currentTime;
        gp.cancelScheduledValues(now); gp.setValueAtTime(0, now); gp.linearRampToValueAtTime(t.tgt, now + Math.min(FADE, 0.4));
      } catch (e) {}
      startT(t);
    }
    prefetch();
  }

  // Fallback 1: dekodieren/laden scheiterte -> Element über MediaElementSource
  function toEl(t) {
    if (tracks[t.src] !== t || t.state === 'fail') return;
    if (t.to) { clearTimeout(t.to); t.to = null; }
    loadEl(t);
    if (t.state !== 'fail' && t.tgt > 0) { startT(t); arm(t); }
  }

  function loadEl(t) {
    t.kind = 'el';
    try {
      var el = new Audio();
      t.el = el;
      if (/\.mp3(\?|#|$)/i.test(t.src) && el.canPlayType && !el.canPlayType('audio/mpeg')) { fail(t); return; }
      el.loop = true; el.preload = 'auto';
      var ok = function () { if (t.state === 'load') { t.state = 'ok'; if (t.to) { clearTimeout(t.to); t.to = null; } } };
      el.addEventListener('error', function () { fail(t); });
      el.addEventListener('canplay', ok); el.addEventListener('canplaythrough', ok); el.addEventListener('playing', ok);
      if (routed) {
        if (!t.g) { t.g = ctx.createGain(); t.g.gain.value = 0; t.g.connect(musIn); }
        ctx.createMediaElementSource(el).connect(t.g);
      } else el.volume = 0;
      el.src = t.src;
      try { el.load(); } catch (e) {}
    } catch (e) { fail(t); }
  }

  function startT(t) {
    if (t.kind === 'el') { if (t.el && t.el.paused) playEl(t); return; }
    if (t.kind !== 'buf' || !t.buf || t.node) return;
    try {
      var n = ctx.createBufferSource(), L = t.le - t.ls;
      n.buffer = t.buf; n.loop = true; n.loopStart = t.ls; n.loopEnd = t.le;
      n.connect(t.g);
      var p = L > 0 ? t.pos % L : 0;
      n.start(0, t.ls + p);
      t.node = n; t.t0 = ctx.currentTime - p;
    } catch (e) { fail(t); }
  }

  // anhalten, Position merken (wie el.pause)
  function stopT(t) {
    if (t.kind === 'el') { try { if (t.el) t.el.pause(); } catch (e) {} return; }
    if (!t.node) return;
    var L = t.le - t.ls;
    if (L > 0) t.pos = ((ctx.currentTime - t.t0) % L + L) % L;
    try { t.node.stop(); } catch (e) {}
    try { t.node.disconnect(); } catch (e) {}
    t.node = null;
  }

  // Speicher freigeben (dekodierte Puffer sind groß): nur nicht hörbare Puffer-Tracks
  function dispose(t) {
    if (t === active || t.kind !== 'buf') return;
    stopT(t);
    if (t.to) { clearTimeout(t.to); t.to = null; }
    try { t.g.disconnect(); } catch (e) {}
    t.buf = null;
    if (tracks[t.src] === t) delete tracks[t.src];
  }

  // Boss-Track vorladen, sobald im Spiel die Map-Musik läuft (lazy, aber ohne Lücke beim Bosskampf)
  function prefetch() {
    if (!ctx || (mode !== 'game' && mode !== 'boss')) return;
    var cur = active;
    if (mode === 'game' && cur && cur.state === 'ok' && TRACKS.boss && TRACKS.boss.src) getTrack(TRACKS.boss);
    if (mode === 'boss' && cur && cur.state === 'ok') { var s = specFor('game'); if (s && s.src) getTrack(s); }
  }

  function fail(t) {
    if (t.state === 'fail') return;
    t.state = 'fail'; t.tgt = 0;
    if (t.to) { clearTimeout(t.to); t.to = null; }
    try { stopT(t); } catch (e) {}
    if (ctx) { try { apply(); } catch (e) {} }
  }

  // Watchdog: nach Aktivierung muss die Datei binnen LOAD_TIMEOUT abspielbar sein (Puffer: ganze Datei laden + dekodieren)
  function arm(t) {
    if (t.state !== 'load' || t.to) return;
    t.to = setTimeout(function () {
      t.to = null;
      if (t.state !== 'load') return;
      if (t.kind === 'el' && t.el && t.el.readyState >= 3 && !t.el.paused) t.state = 'ok'; else fail(t);
    }, t.kind === 'buf' ? LOAD_TIMEOUT_BUF : LOAD_TIMEOUT);
  }

  function playEl(t) {
    try {
      var p = t.el.play();
      if (p && p.catch) p.catch(function (e) { if (!(e && e.name === 'AbortError') && t === active) fail(t); });
    } catch (e) { fail(t); }
  }

  function fadeTo(t, v) {
    t.tgt = v;
    if (t.g) ramp(t.g.gain, v, FADE);
    if (t.ps) { clearTimeout(t.ps); t.ps = null; }
    if (v <= 0) t.ps = setTimeout(function () {
      t.ps = null;
      if (t.tgt <= 0) { stopT(t); if (t.drop) dispose(t); } // Position bleibt erhalten
    }, FADE * 1000 + 150);
  }

  // Nicht geroutete Elemente: Lautstärke per Timer faden (inkl. Musik-Regler)
  function elVol() {
    for (var k in tracks) {
      var t = tracks[k];
      if (t.g || !t.el) continue;
      var st = 0.05 / FADE;
      t.lvl = t.lvl < t.tgt ? Math.min(t.tgt, t.lvl + st) : Math.max(t.tgt, t.lvl - st);
      try { t.el.volume = Math.max(0, Math.min(1, t.lvl * volM * 0.67)); } catch (e) {}
    }
  }

  // Zentrale Umschaltung: aktuellen Modus (+ Map) auf Datei / Synth-Fallback / Drone-Schicht abbilden
  function apply() {
    if (!ctx) return;
    var spec = mode !== 'off' ? specFor(mode) : null, t = null;
    if (spec && spec.src) t = getTrack(spec);
    if (t && t.state === 'fail') t = null;
    for (var k in tracks) if (tracks[k] !== t && tracks[k].tgt > 0) fadeTo(tracks[k], 0);
    active = t;
    if (t) {
      t.drop = false;
      fadeTo(t, spec.gain > 0 ? spec.gain : 0.5);
      startT(t);
      arm(t);
    }
    setSyn(mode === 'off' ? 'off' : (t ? (spec.drone ? 'drone' : 'off') : mode));
    prefetch();
  }

  // Safari: Elemente einmal im User-Gesture starten (stumm), damit spätere Wechsel ohne Klick spielen.
  // Puffer-Tracks brauchen das nicht (AudioContext.resume genügt); ohne Routing nur Menü, aktuelle Map und Boss.
  function unlock() {
    if (!routed) {
      var need = [TRACKS.menu, TRACKS[mapId], TRACKS.boss];
      for (var i = 0; i < need.length; i++) if (need[i] && need[i].src) getTrack(need[i]);
    }
    for (var k in tracks) {
      (function (t) {
        if (t.kind !== 'el' || t === active || t.state === 'fail' || !t.el || !t.el.paused) return;
        try {
          var p = t.el.play();
          if (p && p.then) p.then(function () { if (t !== active && t.tgt <= 0) t.el.pause(); }, function () {});
          else if (t !== active) t.el.pause();
        } catch (e) {}
      })(tracks[k]);
    }
  }

  /* ---------------- Synth-Fallback: Dark Synth / Industrial (E phrygisch / harmonisch Moll) ---------------- */
  var BPMS = { menu: 74, game: 134, boss: 142, drone: 142 };
  var synMode = 'off', synPend = false, synEnd = 0, step = 0, nextT = 0;
  function sd() { return 60 / (BPMS[synMode] || 134) / 4; }

  function setSyn(m) {
    if (!ctx) return;
    var now = ctx.currentTime;
    if (m === 'off') {
      if (synMode === 'off' || synPend) return;
      synPend = true; synEnd = now + FADE;
      ramp(synOut.gain, 0.0001, FADE); ramp(synRv.gain, 0.0001, FADE);
      return;
    }
    if (m === synMode && !synPend) return;
    if (synMode === 'off') { step = 0; nextT = now + 0.06; }
    synMode = m; synPend = false;
    ramp(synOut.gain, 1, 0.5); ramp(synRv.gain, 1, 0.5);
    try { dly.delayTime.setTargetAtTime(60 / BPMS[m] * 0.75, now, 0.05); } catch (e) {}
  }

  // 8 Takte: Em Em F Em | C C B B  (F = phrygische b2, B-Dur mit D# = harmonisch Moll)
  var G_ROOT = [40, 40, 41, 40, 36, 36, 35, 35];
  var G_CH = [[52, 55, 59], [52, 55, 59], [53, 57, 60], [52, 55, 59], [48, 52, 55], [48, 52, 55], [47, 51, 54], [47, 51, 54]];
  var BPAT = [null, 0, 0, 0, null, 0, 0, 12, null, 0, 0, 0, null, 0, 12, 0]; // rollender Bass zwischen den Kicks
  var LEAD = [
    [64, 0, 0, 65, 0, 0, 64, 0, 67, 0, 65, 0, 64, 0, 63, 0],
    [64, 0, 0, 65, 0, 0, 64, 0, 72, 0, 71, 0, 67, 0, 65, 0],
    [65, 0, 0, 69, 0, 0, 65, 0, 72, 0, 71, 0, 69, 0, 65, 0],
    [64, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 64, 0, 63, 0],
    [67, 0, 0, 64, 0, 0, 67, 0, 72, 0, 71, 0, 67, 0, 64, 0],
    [67, 0, 0, 64, 0, 0, 67, 0, 76, 0, 75, 0, 72, 0, 71, 0],
    [71, 0, 0, 75, 0, 0, 71, 0, 78, 0, 75, 0, 72, 0, 71, 0],
    [75, 0, 0, 72, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  ];
  // Menü (langsam, brütend): Em Em F F Em Em C B; Glocken als (Schritt, Note)-Paare
  var M_ROOT = [40, 40, 41, 41, 40, 40, 36, 35];
  var M_CH = [[52, 55, 59], [52, 55, 59], [53, 57, 60], [53, 57, 60], [52, 55, 59], [52, 55, 59], [48, 52, 55], [47, 51, 54]];
  var M_BELL = [[0, 76, 6, 77, 10, 76], [8, 71], [0, 77, 6, 76, 10, 72], [8, 69], [0, 76, 4, 79, 8, 77, 12, 76], [10, 75], [0, 72, 8, 71], [0, 71, 6, 75, 12, 76]];

  function sKick(t, v) {
    voice({ type: 'sine', f: 175, f2: 43, g: 0.085, a: 0.001, d: 0.34, v: 0.62 * v, t: t, out: synOut });
    voice({ type: 'triangle', f: 950, f2: 120, g: 0.02, a: 0.0005, d: 0.03, v: 0.3 * v, t: t, out: mDist });
    voice({ noise: 1, ft: 'highpass', ff: 2500, a: 0.0005, d: 0.01, v: 0.12 * v, t: t, out: synOut });
    try { duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.06, t); duck.gain.setTargetAtTime(1, t + 0.03, 0.085); } catch (e) {}
  }
  function sSnare(t, v) { // verrauschte Snare, großer Hall
    voice({ noise: 1, ft: 'bandpass', ff: 1700, q: 0.6, a: 0.001, h: 0.03, d: 0.2, v: 0.3 * v, t: t, out: synOut, rv: 1.1, rb: synRv });
    voice({ noise: 1, ft: 'highpass', ff: 4500, a: 0.001, d: 0.08, v: 0.16 * v, t: t, out: mDist });
    voice({ type: 'triangle', f: 210, f2: 150, a: 0.001, d: 0.1, v: 0.2 * v, t: t, out: synOut });
  }
  function sHat(t, v, open) {
    voice({ noise: 1, ft: 'highpass', ff: 8000, a: 0.001, d: open ? 0.16 : 0.028, v: v, t: t, out: synOut });
  }
  function sMetal(t, base, v) { // Amboss/Industrie-Klang
    var R = [1, 2.76, 5.4, 8.93];
    for (var i = 0; i < R.length; i++)
      voice({ type: 'sine', f: base * R[i], a: 0.001, d: 0.6 / (1 + i * 0.4), v: v / Math.sqrt(i + 1), t: t, out: synOut, rv: 0.7, rb: synRv });
    voice({ noise: 1, ft: 'bandpass', ff: base * 4, q: 2, a: 0.001, d: 0.05, v: v, t: t, out: mDist });
  }
  function sBass(n, t, d, cut) { // verstimmte, verzerrte Sägezähne + sauberer Sub, alles gepumpt
    voice({ type: 'sawtooth', f: mf(n), det: -16, ft: 'lowpass', ff: cut, ff2: 180, fg: d, q: 7, a: 0.002, d: d, v: 0.11, t: t, out: bDist });
    voice({ type: 'sawtooth', f: mf(n), det: 16, ft: 'lowpass', ff: cut * 0.8, ff2: 160, fg: d, q: 4, a: 0.002, d: d, v: 0.11, t: t, out: bDist });
    voice({ type: 'sine', f: mf(n - 12), a: 0.003, d: d, v: 0.22, t: t, out: duck });
  }
  function sPad(ch, t, len, ff, v) { // bedrohliche Fläche + tiefer Grundton
    for (var i = 0; i < ch.length; i++) for (var j = -1; j <= 1; j += 2)
      voice({ type: 'sawtooth', f: mf(ch[i]), det: j * 12, ft: 'lowpass', ff: ff, q: 1, a: 0.4, h: Math.max(0, len - 0.5), d: 0.8, v: v, t: t, out: duck, rv: 0.4, rb: synRv });
    voice({ type: 'sawtooth', f: mf(ch[0] - 12), ft: 'lowpass', ff: 380, q: 2, a: 0.3, h: Math.max(0, len - 0.4), d: 0.6, v: v * 1.8, t: t, out: duck });
  }
  function sLead(n, t, D, boss) {
    voice({ type: 'sawtooth', f: mf(n), det: -9, ft: 'lowpass', ff: boss ? 3200 : 2400, ff2: 900, fg: D * 3, q: 3, a: 0.006, h: D * 1.4, d: 0.2, v: 0.045, t: t, out: mDist, dl: 0.45, rv: 0.35, rb: synRv });
    voice({ type: 'square', f: mf(n), det: 9, ft: 'lowpass', ff: 2000, a: 0.006, h: D * 1.4, d: 0.2, v: 0.025, t: t, out: synOut, dl: 0.3 });
    if (boss) voice({ type: 'sawtooth', f: mf(n - 12), det: 5, ft: 'lowpass', ff: 1600, a: 0.006, h: D * 1.4, d: 0.2, v: 0.035, t: t, out: mDist });
  }
  function sBell(n, t) {
    voice({ type: 'sine', f: mf(n), a: 0.002, d: 1.4, v: 0.045, t: t, out: synOut, dl: 0.5, rv: 0.6, rb: synRv });
    voice({ type: 'sine', f: mf(n) * 2.76, a: 0.001, d: 0.5, v: 0.012, t: t, out: synOut, rv: 0.6, rb: synRv });
    voice({ type: 'triangle', f: mf(n - 12), a: 0.004, d: 0.9, v: 0.02, t: t, out: synOut });
  }

  function schedule(s, t) {
    var m = synMode, i = s % 16, bar = Math.floor(s / 16) % 8, sec = Math.floor(s / 128) % 2, D = sd(), k;
    if (m === 'drone') { // Boss-Schicht über der Datei: nur tiefe, schwebende Drone (keine Rhythmik)
      if (s % 32 === 0) {
        var len = 32 * D, dn = [28, 40, 35];
        for (k = 0; k < dn.length; k++)
          voice({ type: 'sawtooth', f: mf(dn[k]), det: (k % 2 ? 8 : -8), ft: 'lowpass', ff: 160, ff2: 420, fg: len, q: 6,
            a: 1.2, h: Math.max(0, len - 1.2), d: 1.6, v: k === 2 ? 0.03 : 0.045, t: t, out: synOut, rv: 0.3, rb: synRv });
        if (s % 64 === 0) voice({ type: 'sine', f: mf(77), a: 2, h: Math.max(0, len - 2), d: 2, v: 0.008, t: t, out: synOut, rv: 0.8, rb: synRv });
      }
      return;
    }
    if (m === 'menu') {
      var mr = M_ROOT[bar];
      if (i === 0) {
        sPad(M_CH[bar], t, 16 * D, 650, 0.014);
        voice({ type: 'sawtooth', f: mf(mr - 12), det: -10, ft: 'lowpass', ff: 160, ff2: 520, fg: 16 * D * 0.6, q: 5, a: 0.6, h: 16 * D - 0.6, d: 1.2, v: 0.07, t: t, out: duck });
        voice({ type: 'sawtooth', f: mf(mr - 12), det: 10, ft: 'lowpass', ff: 220, q: 2, a: 0.6, h: 16 * D - 0.6, d: 1.2, v: 0.05, t: t, out: bDist });
      }
      if (i === 0 || i === 3) { // Herzschlag
        var hv = i ? 0.6 : 1;
        voice({ type: 'sine', f: 95, f2: 38, g: 0.12, a: 0.002, d: 0.4, v: 0.45 * hv, t: t, out: synOut });
        try { duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.5, t); duck.gain.setTargetAtTime(1, t + 0.05, 0.15); } catch (e) {}
      }
      if (bar % 2 === 1 && i === 8) sSnare(t, 0.35);
      if (i % 2 === 0) sHat(t, i % 4 === 2 ? 0.014 : 0.007, false);
      if (bar === 6 && i === 0) sMetal(t, 220, 0.05);
      var bl = M_BELL[bar];
      for (k = 0; k < bl.length; k += 2) if (bl[k] === i) sBell(bl[k + 1], t);
      return;
    }
    // game / boss
    var boss = m === 'boss', root = G_ROOT[bar], ch = G_CH[bar];
    if (i === 0) sPad(ch, t, 16 * D, boss ? 1400 : 950, 0.016);
    if (s % 128 === 0) { // Einschlag am Abschnittsanfang
      voice({ noise: 1, ft: 'lowpass', ff: 6000, ff2: 400, fg: 1.6, a: 0.002, d: 1.8, v: 0.12, t: t, out: synOut, rv: 0.8, rb: synRv });
      voice({ type: 'sine', f: 70, f2: 28, g: 0.8, a: 0.004, d: 1.0, v: 0.35, t: t, out: synOut });
    }
    var bo = BPAT[i], bn = null;
    if ((bar === 3 || bar === 7) && i >= 13) bn = [41, 40, 39][i - 13]; // F E D# Turnaround
    else if (bo !== null) bn = root + bo;
    if (bn !== null) sBass(bn, t, D * (boss ? 0.9 : 0.85), boss ? 2600 : 1700);
    if (i % 4 === 0) sKick(t, 1);
    if (boss && bar === 7 && i === 14) sKick(t, 0.8);
    if (i === 4 || i === 12) sSnare(t, 1);
    if (boss && bar % 2 === 1 && i === 15) sSnare(t, 0.45);
    sHat(t, i % 4 === 2 ? 0.055 : 0.02, i === 14 && bar % 2 === 1);
    if (boss) {
      if (i === 6) sMetal(t, bar % 2 ? 290 : 410, 0.06);
      if ((bar === 3 || bar === 7) && i === 14) sMetal(t, 520, 0.05);
      if (bar === 7 && i === 0) voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 7000, fg: 16 * D, q: 3, a: 16 * D * 0.95, d: 0.05, v: 0.12, t: t, out: synOut, rv: 0.3, rb: synRv });
    } else if ((bar === 3 || bar === 7) && i === 12) sMetal(t, 330, 0.07);
    if (boss || sec === 1) {
      var ln = LEAD[bar][i];
      if (ln) sLead(ln, t, D, boss);
    } else if (i % 2 === 0) { // dunkles Ostinato ins Delay
      voice({ type: 'sawtooth', f: mf(ch[(i / 2) % 3] + 12), ft: 'lowpass', ff: 1400, ff2: 500, fg: 0.1, q: 4, a: 0.003, d: 0.12, v: 0.03, t: t, out: synOut, dl: 0.5 });
    }
  }

  function tick() {
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      if (synPend && now >= synEnd) { synMode = 'off'; synPend = false; }
      if (synMode === 'off') return;
      if (nextT < now - 0.2) nextT = now + 0.05; // nach Tab-Pause nicht nachholen
      while (nextT < now + 0.12) { schedule(step, nextT); step = (step + 1) % 256; nextT += sd(); }
    } catch (e) {}
  }

  /* ---------------- SFX ---------------- */
  function metal(t, base, v, d, rv, out, rb) { // inharmonische Partialtöne = metallisches Klingen
    var R = [1, 2.32, 3.86, 5.41, 6.79];
    for (var i = 0; i < (lowPower ? 3 : R.length); i++)
      voice({ type: 'sine', f: base * R[i], a: 0.001, d: d / (1 + i * 0.35), v: v / Math.sqrt(i + 1), t: t, rv: rv, out: out, rb: rb });
  }

  // Treffer: Pegel kommt zusaetzlich ueber VK (siehe SFX_K), Schweife kurz, Hoehen ueber den Treffer-Bus gedaempft
  function hit(n, crit) {
    n = Math.max(1, +n || 1);
    var tm = ms();
    if (crit && last.crit && tm - last.crit < 170) crit = false; // gedrosselter Crit -> normaler Treffer
    if (crit) last.crit = tm;
    else if (last.hit && tm - last.hit < 105) return;
    last.hit = tm;
    var w = Math.min(1.2, 0.62 + 0.2 * Math.log(n)), t = ctx.currentTime + 0.002, r = rnd(0.93, 1.07);
    // 1) Transient-Click (etwas dunkler)
    voice({ noise: 1, ft: 'bandpass', ff: 3400 * r, q: 0.8, a: 0.0008, d: 0.011, v: 0.36 * w, t: t, out: hitBus });
    voice({ type: 'square', f: 2000 * r, f2: 260, g: 0.012, a: 0.0005, d: 0.015, v: 0.11 * w, t: t, out: hCrunch });
    // 2) Crunch-Koerper (gefiltertes Rauschen, verzerrt)
    voice({ noise: 1, ft: 'bandpass', ff: 2000 * r, ff2: 480, fg: crit ? 0.1 : 0.06, q: 1.2, a: 0.002,
      d: crit ? 0.12 : 0.07, v: 0.7 * w, t: t, out: hCrunch, rv: crit ? 0.16 : 0, rb: hitRev });
    // 3) Thump mit schnellem Pitch-Drop
    voice({ type: 'sine', f: (crit ? 230 : 185) * r, f2: crit ? 40 : 50, g: crit ? 0.1 : 0.06, a: 0.0015,
      d: crit ? 0.22 : 0.11, v: 0.95 * w, t: t, out: hSoft });
    if (!lowPower) voice({ type: 'triangle', f: 400 * r, f2: 90, g: 0.035, a: 0.001, d: 0.04, v: 0.2 * w, t: t, out: hCrunch });
    if (!crit) return;
    // Crit: Sub-Boom, kurzes metallisches Klingen, Snap, wenig Hall
    voice({ type: 'sine', f: 75, f2: 28, g: 0.3, a: 0.004, d: 0.36, v: 0.8 * w, t: t, out: hSoft });
    if (!lowPower) metal(t + 0.004, rnd(1150, 1350), 0.08 * w, 0.32, 0.25, hitBus, hitRev);
    voice({ noise: 1, ft: 'bandpass', ff: 4200, q: 1, a: 0.0015, d: 0.04, v: 0.2 * w, t: t, rv: 0.25, rb: hitRev, out: hitBus });
    voice({ noise: 1, ft: 'lowpass', ff: 800, ff2: 120, a: 0.003, d: 0.22, v: 0.3 * w, t: t + 0.01, out: hitBus });
  }

  function boomAt(big, t) {
    voice({ noise: 1, ft: 'lowpass', ff: big ? 2600 : 1800, ff2: 90, a: 0.003, d: big ? 0.9 : 0.4, v: big ? 0.8 : 0.55, t: t, out: crunch, rv: big ? 0.5 : 0.2 });
    voice({ type: 'sine', f: big ? 120 : 140, f2: 28, g: big ? 0.45 : 0.22, a: 0.002, d: big ? 0.8 : 0.35, v: 0.9, t: t, out: soft });
    voice({ noise: 1, ft: 'highpass', ff: 2500, a: 0.0005, d: 0.02, v: 0.4, t: t });
    if (big) voice({ type: 'sine', f: 55, f2: 22, g: 0.9, a: 0.01, d: 1.1, v: 0.7, t: t });
  }

  // Stahl-Klingen: inharmonische Partialtöne einer Klinge, leicht verstimmte Paare = Schwebung/Schimmer
  var STEEL = [1, 1.506, 2.167, 2.794, 3.631, 4.917];
  function steel(t, base, v, d, rv) {
    for (var i = 0; i < STEEL.length; i++) {
      var f = base * STEEL[i] * rnd(0.996, 1.004), dd = d / (1 + i * 0.45), vv = v / Math.sqrt(i + 1);
      if (f > 17000 || (lowPower && i > 3)) continue;
      voice({ type: 'sine', f: f, a: 0.0008, d: dd, v: vv, t: t, rv: rv });
      if (i < 2 && !lowPower) voice({ type: 'sine', f: f * 1.0035, a: 0.0008, d: dd * 0.8, v: vv * 0.6, t: t, rv: rv });
    }
  }

  // Klingen-Luftschnitt: resonantes Band rauscht hoch und wieder runter (Doppler), dazu Luftzischen
  function swish(t, o) { // o: r, lo, pk, end, dur, pkAt, q, v, rv
    var D = o.dur, A = D * o.pkAt, r = o.r;
    voice({ noise: 1, ft: 'bandpass', ff: o.lo * r, q: o.q, a: A, d: D - A, v: o.v, t: t, rv: o.rv,
      ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(o.pk * r, t0 + A); fp.exponentialRampToValueAtTime(o.end * r, t0 + D); } });
    voice({ noise: 1, ft: 'bandpass', ff: o.lo * r * 2.1, q: o.q * 1.6, a: A * 0.9, d: (D - A) * 0.7, v: o.v * 0.35, t: t,
      ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(o.pk * r * 1.7, t0 + A * 0.9); fp.exponentialRampToValueAtTime(o.end * r * 1.5, t0 + D * 0.85); } });
    voice({ noise: 1, ft: 'highpass', ff: 6500, a: A, d: (D - A) * 0.5, v: o.v * 0.22, t: t });
  }

  // Formant-"Chor": Sägezahn mit Vibrato durch drei Bandpässe = dunkles "aah"/"ooh"
  var VOW = { a: [[650, 7, 1], [1080, 9, 0.5], [2650, 12, 0.18]], o: [[420, 8, 1], [760, 9, 0.45], [2600, 12, 0.12]],
    e: [[480, 7, 1], [1750, 10, 0.42], [2700, 12, 0.2]] }; // e = heller "Engel"-Vokal
  function choir(p) { // p: f, f2, g, det, a, h, d, v, t, rv, vow, out
    if (!ctx) return;
    var nodes = [];
    try {
      var t = p.t || ctx.currentTime, a = p.a, h = p.h || 0, d = p.d, end = t + a + h + d;
      var o = ctx.createOscillator(); o.type = 'sawtooth'; nodes.push(o);
      o.frequency.setValueAtTime(p.f, t);
      if (p.f2) o.frequency.exponentialRampToValueAtTime(p.f2, t + (p.g || a + h + d));
      if (p.det) o.detune.setValueAtTime(p.det, t);
      var lfo = ctx.createOscillator(), lg = ctx.createGain(); nodes.push(lfo, lg);
      lfo.frequency.value = rnd(4.2, 5.6); lg.gain.value = 14; lfo.connect(lg); lg.connect(o.detune);
      var g = ctx.createGain(); nodes.push(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.v, t + a);
      if (h) g.gain.setValueAtTime(p.v, t + a + h);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      var F = VOW[p.vow] || VOW.a;
      for (var i = 0; i < F.length; i++) {
        var bp = ctx.createBiquadFilter(), bg = ctx.createGain(); nodes.push(bp, bg);
        bp.type = 'bandpass'; bp.frequency.value = F[i][0]; bp.Q.value = F[i][1]; bg.gain.value = F[i][2];
        o.connect(bp); bp.connect(bg); bg.connect(g);
      }
      g.connect(p.out || sfxIn);
      if (p.rv) { var s = ctx.createGain(); s.gain.value = p.rv; g.connect(s); s.connect(p.rb || sfxRev); nodes.push(s); }
      o.start(t); lfo.start(t); o.stop(end + 0.03); lfo.stop(end + 0.03);
      o.onended = function () { for (var k = 0; k < nodes.length; k++) { try { nodes[k].disconnect(); } catch (e) {} } };
    } catch (e) {
      for (var j = 0; j < nodes.length; j++) { try { nodes[j].disconnect(); } catch (e2) {} }
    }
  }
  function choirChord(notes, t, a, h, d, v, vow, f2r) {
    for (var i = 0; i < notes.length; i++) for (var j = -1; j <= 1; j += lowPower ? 4 : 2) {
      var f = mf(notes[i]);
      choir({ f: f, f2: f2r ? f * f2r : 0, det: j * rnd(8, 14), a: a, h: h, d: d, v: lowPower ? v * 1.5 : v, t: t, rv: 0.5, vow: vow });
    }
  }

  // Dämonischer Growl: verstimmte, brutal verzerrte Sägezähne mit Pitch-Drop + Sub
  function growl(t, f, f2, a, h, d, v, ff, ff2) {
    var L = a + h + d;
    voice({ type: 'sawtooth', f: f, f2: f2, g: L, det: -22, ft: 'lowpass', ff: ff, ff2: ff2, fg: a + h, q: 5, a: a, h: h, d: d, v: v, t: t, out: evil });
    voice({ type: 'sawtooth', f: f, f2: f2, g: L, det: 23, ft: 'lowpass', ff: ff, ff2: ff2, fg: a + h, q: 5, a: a, h: h, d: d, v: v, t: t, out: evil });
    voice({ type: 'sawtooth', f: f * 1.498, f2: f2 * 1.498, g: L, det: 9, ft: 'lowpass', ff: ff * 0.8, ff2: ff2 * 0.8, fg: a + h, q: 3, a: a, h: h, d: d, v: v * 0.5, t: t, out: evil });
    // langsam flatternder Rachen-Formant = Knurren
    voice({ type: 'square', f: f * 0.5, f2: f2 * 0.5, g: L, ft: 'bandpass', ff: 380, q: 5, a: a, h: h, d: d, v: v * 0.8, t: t, out: evil,
      ffm: function (fp, t0) { for (var k = 1; k * 0.06 < L; k++) fp.setTargetAtTime(k % 2 ? 620 : 300, t0 + k * 0.06, 0.02); } });
    voice({ type: 'sine', f: f * 0.5, f2: Math.max(20, f2 * 0.5), g: L, a: a, h: h, d: d, v: v * 2.2, t: t, out: soft });
  }

  // "Reverse-Reverb"-Ansaugen: Rauschen + Hall schwillt exponentiell an und bricht hart ab
  function suck(t, dur, v) {
    voice({ noise: 1, ft: 'bandpass', ff: 180, ff2: 3200, fg: dur, q: 1.8, a: dur, d: 0.04, v: v, t: t, rv: 1.2 });
    voice({ noise: 1, ft: 'lowpass', ff: 300, ff2: 1600, fg: dur, a: dur, d: 0.03, v: v * 0.8, t: t, out: evil });
    voice({ type: 'sawtooth', f: 55, f2: 220, g: dur, ft: 'lowpass', ff: 200, ff2: 2400, fg: dur, q: 8, a: dur, d: 0.03, v: v * 0.5, t: t, rv: 0.8 });
  }

  // Katana-Ziehen: Koiguchi-Klick, Stahl schabt an der Scheide, dann heller Ring
  function unsheathe(t, v) {
    voice({ noise: 1, ft: 'highpass', ff: 3500, a: 0.0005, d: 0.012, v: 0.4 * v, t: t });
    voice({ type: 'square', f: 1900, f2: 900, a: 0.0005, d: 0.012, v: 0.08 * v, t: t, out: crunch });
    voice({ noise: 1, ft: 'bandpass', ff: 1700, ff2: 7200, fg: 0.17, q: 9, a: 0.03, h: 0.1, d: 0.05, v: 0.5 * v, t: t + 0.02, rv: 0.3 });
    voice({ noise: 1, ft: 'bandpass', ff: 3400, ff2: 11000, fg: 0.17, q: 14, a: 0.03, h: 0.1, d: 0.05, v: 0.25 * v, t: t + 0.02 });
    steel(t + 0.19, rnd(2700, 3000), 0.11 * v, 1.3, 0.7);
    voice({ noise: 1, ft: 'highpass', ff: 7000, a: 0.001, d: 0.05, v: 0.25 * v, t: t + 0.19, rv: 0.5 });
  }

  function shingAt(t) { // brutaler Ulti-Schnitt
    var r = rnd(0.9, 1.12);
    swish(t, { r: r, lo: 500, pk: 5600, end: 1300, dur: 0.11, pkAt: 0.35, q: 4.5, v: 0.38, rv: 0.25 });
    steel(t + 0.004, rnd(2600, 3300), 0.05, 0.55, 0.5);
    voice({ noise: 1, ft: 'bandpass', ff: 4200 * r, ff2: 9000, fg: 0.05, q: 7, a: 0.002, d: 0.06, v: 0.2, t: t });
    voice({ type: 'sine', f: 170 * r, f2: 40, g: 0.1, a: 0.001, d: 0.16, v: 0.55, t: t + 0.03, out: soft });
    voice({ type: 'sawtooth', f: 90 * r, f2: 30, g: 0.12, ft: 'lowpass', ff: 900, ff2: 150, q: 3, a: 0.002, d: 0.15, v: 0.3, t: t + 0.03, out: evil });
    voice({ noise: 1, ft: 'bandpass', ff: 1400, ff2: 400, q: 1.2, a: 0.002, d: 0.08, v: 0.3, t: t + 0.035, out: crunch });
  }

  function ultBoomAt(t) {
    boomAt(true, t);
    // verzerrter Einschlag
    voice({ type: 'sawtooth', f: 110, f2: 24, g: 1.1, det: -18, ft: 'lowpass', ff: 2200, ff2: 90, fg: 1.0, q: 4, a: 0.003, d: 1.4, v: 0.55, t: t, out: evil });
    voice({ type: 'sawtooth', f: 82, f2: 21, g: 1.3, det: 21, ft: 'lowpass', ff: 1600, ff2: 70, fg: 1.2, q: 3, a: 0.003, d: 1.6, v: 0.45, t: t, out: evil });
    voice({ noise: 1, ft: 'lowpass', ff: 3500, ff2: 120, fg: 0.6, a: 0.002, d: 0.7, v: 0.5, t: t, out: evil });
    // langer, dunkler Schweif
    voice({ noise: 1, ft: 'lowpass', ff: 2600, ff2: 60, fg: 2.6, a: 0.005, d: 2.8, v: 0.55, t: t, rv: 1.0 });
    voice({ type: 'sine', f: 80, f2: 17, g: 2.0, a: 0.01, d: 2.4, v: 0.85, t: t, out: soft });
    metal(t, rnd(420, 470), 0.1, 2.2, 0.9);
    // dunkler Chor-Stoß, sackt nach unten weg
    choirChord([38, 45, 50, 53], t + 0.02, 0.03, 0.25, 2.2, 0.16, 'a', 0.89);
  }

  /* ---- Rojhat's Rache (Zweihaender) / Goettliches ---- */
  // Kirchenglocke: Hum, Prime, (Moll-)Terz, Quinte, Nominal + inharmonische Obertoene, leicht verstimmte Paare
  var BELL = [[0.5, 1, 1.0], [1, 0.8, 0.75], [1.183, 0.55, 0.6], [1.506, 0.4, 0.5], [2, 0.5, 0.45], [2.514, 0.3, 0.3], [2.662, 0.22, 0.28], [3.011, 0.18, 0.22], [4.166, 0.12, 0.16], [5.433, 0.08, 0.1]];
  function bellAt(t, base, v, d, rb, rv) {
    for (var i = 0; i < BELL.length; i++) {
      var f = base * BELL[i][0] * rnd(0.998, 1.002), dd = d * BELL[i][2];
      if (f > 15000 || (lowPower && i > 6)) continue;
      voice({ type: 'sine', f: f, a: 0.002, d: dd, v: v * BELL[i][1], t: t, rv: rv, rb: rb });
      if (i < 5 && !lowPower) voice({ type: 'sine', f: f * 1.0025, a: 0.002, d: dd * 0.9, v: v * BELL[i][1] * 0.45, t: t, rv: rv, rb: rb });
    }
    voice({ noise: 1, ft: 'bandpass', ff: base * 4, q: 2, a: 0.001, d: 0.05, v: v * 0.8, t: t, rv: rv, rb: rb }); // Kloeppel
  }
  // Orgel: Grundton + Oktaven + Quinte, Rohrwerk-artig gefiltert, langsamer Einschwinger
  function organ(t, notes, a, h, d, v, rb) {
    var REG = [[1, 'triangle', 1], [2, 'sine', 0.55], [3, 'sine', 0.3], [4, 'sine', 0.22], [0.5, 'sine', 0.6]];
    for (var n = 0; n < notes.length; n++) for (var i = 0; i < REG.length; i++)
      voice({ type: REG[i][1], f: mf(notes[n]) * REG[i][0], det: rnd(-3, 3), a: a, h: h, d: d, v: v * REG[i][2], t: t, rv: 0.8, rb: rb });
    for (var k = 0; k < notes.length; k++)
      voice({ type: 'sawtooth', f: mf(notes[k]), ft: 'lowpass', ff: 900, q: 0.8, a: a, h: h, d: d, v: v * 0.25, t: t, rv: 0.8, rb: rb });
  }
  // Donnergrollen: tiefes Rauschen mit unregelmaessigem Filter-Flackern
  function thunder(t, dur, v, rb) {
    voice({ noise: 1, ft: 'lowpass', ff: 220, q: 1.2, a: 0.25, h: dur * 0.3, d: dur * 0.7, v: v, t: t, out: soft, rv: 0.6, rb: rb,
      ffm: function (fp, t0) { for (var k = 1; k * 0.11 < dur; k++) fp.setTargetAtTime(rnd(90, 420), t0 + k * 0.11, 0.05); } });
    voice({ noise: 1, ft: 'lowpass', ff: 1200, ff2: 150, fg: dur * 0.5, a: 0.01, d: 0.5, v: v * 0.5, t: t, out: crunch, rv: 0.6, rb: rb });
    voice({ type: 'sine', f: 42, f2: 28, g: dur, a: 0.3, h: dur * 0.2, d: dur * 0.7, v: v * 0.9, t: t, out: soft });
  }
  // Engelschor: hell (Vokal e/a), schwillt an, Hall in der Kathedrale
  function angelChoir(notes, t, a, h, d, v, vow) {
    for (var i = 0; i < notes.length; i++) for (var j = -1; j <= 1; j += lowPower ? 4 : 2) {
      choir({ f: mf(notes[i]), det: j * rnd(6, 12), a: a * rnd(0.9, 1.1), h: h, d: d, v: lowPower ? v * 1.5 : v, t: t, rv: 1.1, rb: cathRev, vow: vow || 'e' });
    }
  }
  // Heller Stahl-"Clang": angeschlagener Stahlbalken (freie Balken-Moden) + Klingen-Partialtoene,
  // verstimmte Paare = Schwebung, lange Ausklingzeit; Senden in Gated-Reverb + normalen Hall
  var BAR = [[1, 1, 1], [2.756, 0.7, 0.75], [5.404, 0.45, 0.5], [8.933, 0.28, 0.34]];
  function clang(t, base, v, d, rv) {
    for (var i = 0; i < BAR.length; i++) {
      var f = base * BAR[i][0] * rnd(0.997, 1.003);
      if (f > 16000) continue;
      voice({ type: 'sine', f: f, a: 0.0006, d: d * BAR[i][2], v: v * BAR[i][1], t: t, rv: rv });
      if (!lowPower) voice({ type: 'sine', f: f * 1.0042, a: 0.0006, d: d * BAR[i][2] * 0.85, v: v * BAR[i][1] * 0.55, t: t, rv: rv });
      voice({ type: 'sine', f: f, a: 0.0006, d: 0.22, v: v * BAR[i][1] * 0.6, t: t, rv: 0.9, rb: gateRev });
    }
  }
  /* Rojhat's Rache – Treffer: schwerer Klingen-Einschlag, < 0.3 s, kein Strom/Clang.
     tiefes "Thoom" (mit Obertoenen fuer Handylautsprecher) + knapper Schnitt-Transient + dezente dunkle Metallresonanz */
  function greatHitAt(t, w) {
    var r = rnd(0.92, 1.08), p = rnd(-0.15, 0.15);
    // 1) Thoom: Sinus faellt schnell nach unten, ueber weiche Saettigung (Obertoene), dazu Mitten-Koerper
    voice({ type: 'sine', f: 128 * r, f2: 44, g: 0.11, a: 0.0015, d: 0.24, v: 0.85 * w, t: t, out: hSoft });
    voice({ type: 'triangle', f: 240 * r, f2: 85, g: 0.05, a: 0.001, d: 0.075, v: 0.26 * w, t: t, out: hSoft });
    voice({ noise: 1, ft: 'lowpass', ff: 1100 * r, ff2: 140, fg: 0.12, q: 0.9, a: 0.002, d: 0.13, v: 0.4 * w, t: t, out: hitBus, rv: lowPower ? 0 : 0.3, rb: gateRev });
    // 2) Schnitt: kurzer, heller Rausch-Sweep von oben nach unten + winziger Klick
    voice({ noise: 1, ft: 'bandpass', ff: rnd(6000, 7200) * r, ff2: 2300 * r, fg: 0.03, q: 2.2, a: 0.0006, d: 0.034, v: 0.3 * w, t: t, out: hitBus, pan: p });
    voice({ noise: 1, ft: 'highpass', ff: 2800, a: 0.0003, d: 0.006, v: 0.22 * w, t: t, out: hitBus, pan: p });
    // 3) dunkle Metallresonanz: wenige inharmonische, tief liegende Partialtoene, schnell weg
    var b = rnd(300, 360) * r, M = [[1, 1, 0.2], [2.31, 0.55, 0.15], [3.73, 0.3, 0.1]];
    for (var i = 0; i < (lowPower ? 1 : M.length); i++)
      voice({ type: 'sine', f: b * M[i][0], a: 0.001, d: M[i][2], v: 0.05 * w * M[i][1], t: t + 0.002, out: hitBus });
    if (!lowPower) voice({ noise: 1, ft: 'bandpass', ff: b * 3.2, q: 11, a: 0.001, d: 0.09, v: 0.1 * w, t: t + 0.002, out: hitBus });
  }

  /* ---- Elektrizitaet / Blitz / Donner (Rojhat's Rache, Urek, Aura) ---- */
  function pc(x) { return Math.max(-1, Math.min(1, x)); }
  // Lichtbogen-Knistern: Saegezahn springt zufaellig (Funkenstrecke) + dichte Rausch-Knackser
  function arc(t, dur, v, lo, hi, pan) {
    lo = lo || 300; hi = hi || 3200;
    voice({ type: 'sawtooth', f: rnd(lo, hi), ft: 'bandpass', ff: 2200, q: 0.9, a: 0.003, h: dur * 0.5, d: dur * 0.5, v: v, t: t, out: crunch, pan: pan,
      fm: function (fp, t0) { for (var tk = rnd(0.004, 0.01); tk < dur; tk += rnd(0.005, 0.013)) fp.setValueAtTime(rnd(lo, hi), t0 + tk); } });
    var n = Math.max(lowPower ? 2 : 3, Math.round(dur * (lowPower ? 22 : 55)));
    for (var k = 0; k < n; k++)
      voice({ noise: 1, ft: 'highpass', ff: rnd(2500, 7000), a: 0.0003, d: rnd(0.002, 0.008), v: v * rnd(1, 3), t: t + Math.random() * dur,
        out: Math.random() < 0.35 ? crunch : undefined, pan: pan == null ? undefined : pc(pan + rnd(-0.35, 0.35)) });
  }
  // Lichtbogen-Zap: Entladung faellt zerhackt nach unten, 120-Hz-Schnarren, Zischen
  function zapAt(t, v, pan) {
    var f0 = rnd(2600, 3600);
    voice({ type: 'sawtooth', f: f0, ft: 'bandpass', ff: 3000, ff2: 800, fg: 0.11, q: 1.3, a: 0.0006, d: 0.12, v: v, t: t, out: crunch, pan: pan,
      fm: function (fp, t0) { for (var k = 1; k < 14; k++) fp.setValueAtTime(f0 * Math.pow(0.8, k) * rnd(0.6, 1.4), t0 + k * 0.008); } });
    voice({ type: 'square', f: rnd(110, 130), ft: 'bandpass', ff: 1800, q: 2, a: 0.001, d: 0.14, v: v * 0.55, t: t, out: crunch, pan: pan });
    voice({ noise: 1, ft: 'highpass', ff: 4500, a: 0.0004, d: 0.06, v: v * 0.9, t: t, pan: pan, rv: 0.2 });
  }
  // Hochspannungs-Brummen: verstimmte Saegezaehne durch flatternden Bandpass
  function buzz(t, a, d, v, f, pan) {
    f = f || 100;
    for (var i = 0; i < 2; i++)
      voice({ type: 'sawtooth', f: f * (i ? 2.004 : 1), ft: 'bandpass', ff: 1400, q: 3, a: a, d: d, v: v * (i ? 0.6 : 1), t: t, out: crunch, pan: pan, rv: 0.2,
        ffm: function (fp, t0) { for (var tk = 0.02; tk < a + d; tk += rnd(0.015, 0.04)) fp.setTargetAtTime(rnd(700, 3800), t0 + tk, 0.008); } });
  }
  // Blitz-Peitschenknall: extrem scharfer Transient (ohne Zischen)
  function snapAt(t, v, pan) {
    voice({ noise: 1, a: 0.0002, d: 0.016, v: 0.55 * v, t: t, pan: pan, rv: 0.6, rb: gateRev });
    voice({ noise: 1, ft: 'highpass', ff: 2200, a: 0.0002, d: 0.04, v: 0.45 * v, t: t, out: crunch, pan: pan });
    voice({ type: 'square', f: 5200, f2: 260, g: 0.02, a: 0.0002, d: 0.025, v: 0.2 * v, t: t, out: crunch, pan: pan });
  }
  // Blitzeinschlag: Knall, veraestelte Nach-Knackser, brutzelndes Zischen, Koerper
  function crackAt(t, v, pan) {
    snapAt(t, v, pan);
    for (var k = 0, tk = t; k < (lowPower ? 2 : 4); k++) {
      tk += rnd(0.008, 0.022);
      voice({ noise: 1, ft: 'highpass', ff: rnd(1500, 4000), a: 0.0002, d: rnd(0.006, 0.014), v: 0.35 * v * (1 - k * 0.15), t: tk, out: crunch, pan: pc((pan || 0) + rnd(-0.4, 0.4)) });
    }
    voice({ noise: 1, ft: 'highpass', ff: 5500, a: 0.002, h: 0.05, d: 0.55, v: 0.14 * v, t: t + 0.01, pan: pan, rv: 0.4,
      ffm: function (fp, t0) { for (var s = 0.01; s < 0.6; s += rnd(0.008, 0.025)) fp.setTargetAtTime(rnd(2500, 9000), t0 + s, 0.004); } });
    for (var j = 0, nj = lowPower ? 8 : 22; j < nj; j++) { // Brutzeln, wird duenner
      var x = Math.pow(Math.random(), 1.8);
      voice({ noise: 1, ft: 'highpass', ff: rnd(3000, 8000), a: 0.0003, d: rnd(0.002, 0.006), v: 0.22 * v * (1 - x), t: t + 0.02 + x * 0.6, pan: pc((pan || 0) + rnd(-0.5, 0.5)) });
    }
    voice({ type: 'sine', f: 190, f2: 38, g: 0.12, a: 0.0006, d: 0.26, v: 0.6 * v, t: t, out: soft });
  }
  // rollender Donner: tiefe Rauschwellen mit flackerndem Filter, wandern im Stereofeld
  function rumbleLayer(t, d, v, side) {
    voice({ noise: 1, ft: 'lowpass', ff: 260, q: 1.1, a: rnd(0.08, 0.22), h: d * 0.15, d: d * 0.85, v: v, t: t, out: soft, rv: 0.5, pan: side,
      panm: function (pp, t0) { pp.linearRampToValueAtTime(pc(-side * 0.7), t0 + d); },
      ffm: function (fp, t0) { for (var s = 0.05; s < d; s += rnd(0.06, 0.17)) fp.setTargetAtTime(rnd(70, 480) * (1 - 0.5 * s / d), t0 + s, 0.05); } });
  }
  function rumble(t, dur, v) {
    for (var i = 0; i < (lowPower ? 2 : 4); i++)
      rumbleLayer(t + i * dur * 0.14 + rnd(0, 0.08), dur * (1 - i * 0.13), v * (1 - i * 0.14), (i % 2 ? 1 : -1) * rnd(0.35, 0.8));
    voice({ type: 'sine', f: 46, f2: 26, g: dur, a: 0.12, h: dur * 0.2, d: dur * 0.75, v: v * 0.8, t: t, out: soft });
    for (var k = 0; k < (lowPower ? 2 : 5); k++) // einzelne "Grummel"-Schuebe
      voice({ noise: 1, ft: 'lowpass', ff: rnd(500, 900), ff2: 90, a: rnd(0.03, 0.08), d: rnd(0.3, 0.6), v: v * rnd(0.25, 0.45), t: t + rnd(0.1, dur * 0.7), out: crunch, pan: rnd(-0.8, 0.8) });
  }

  /* ---- Urek (Faustkaempfer) ---- */
  // Echter Faustschlag, komplett ohne Ton-Partialtöne: Hautklatscher (Rauschen 1–3 kHz, ~10 ms), fleischiger Körper-Thud
  // (tiefpass-gefiltertes Rauschen + kurzer Druckimpuls 80–200 Hz, schnell abklingend), leises Knochen-Knacken. Kein Hall, keine Schweife.
  function punchAt(t, w, crit, r) {
    // 1) Haut-Klatscher: breitbandiger, kurzer Rausch-Burst im 1–3-kHz-Band
    voice({ noise: 1, ft: 'bandpass', ff: 1700 * r, q: 0.6, a: 0.0004, d: crit ? 0.013 : 0.009, v: 0.36 * w, t: t, out: hitBus });
    voice({ noise: 1, ft: 'bandpass', ff: 2900 * r, q: 0.9, a: 0.0003, d: 0.005, v: 0.16 * w, t: t, out: hitBus });
    // 2) fleischiger Körper-Thud: Rauschen tiefpass 420 → 110 Hz (Masse) + kurzer Druckimpuls mit schnellem Abfall
    voice({ noise: 1, ft: 'lowpass', ff: 420 * r, ff2: 110, fg: 0.05, q: 0.5, a: 0.0015, d: crit ? 0.1 : 0.07, v: 0.62 * w, t: t, out: hSoft });
    voice({ type: 'sine', f: 175 * r, f2: 62, g: 0.028, a: 0.0012, d: crit ? 0.085 : 0.06, v: 0.62 * w, t: t + 0.001, out: hSoft });
    // 3) Knochen-Knacken: zwei winzige, trockene Knackser (Rauschen durch den Crunch-Shaper)
    if (!lowPower) {
      voice({ noise: 1, ft: 'bandpass', ff: 900 * r, q: 0.8, a: 0.0003, d: 0.006, v: 0.2 * w, t: t + 0.004, out: hCrunch });
      voice({ noise: 1, ft: 'bandpass', ff: 1400 * r, q: 0.8, a: 0.0003, d: 0.004, v: 0.13 * w, t: t + 0.011, out: hCrunch });
    }
    if (!crit) return;
    // Krit: schwererer Schlag + kurzer Luftdruck-"Wumm" (tiefpass, fällt schnell), etwas mehr Knochen
    voice({ noise: 1, ft: 'lowpass', ff: 300, ff2: 45, fg: 0.11, q: 0.6, a: 0.005, d: 0.13, v: 0.55 * w, t: t + 0.002, out: hSoft });
    voice({ type: 'sine', f: 120 * r, f2: 42, g: 0.06, a: 0.002, d: 0.12, v: 0.55 * w, t: t + 0.002, out: hSoft });
    voice({ noise: 1, ft: 'bandpass', ff: 650 * r, q: 0.7, a: 0.0004, d: 0.018, v: 0.26 * w, t: t + 0.006, out: hCrunch });
  }
  function jabAt(t, r, v) { // kurzer Faust-Luftzug (Leerschlag) – nur Rauschen, kein Stahl
    voice({ noise: 1, ft: 'bandpass', ff: 380 * r, ff2: 1100 * r, fg: 0.05, q: 0.9, a: 0.035, d: 0.05, v: v, t: t });
    voice({ noise: 1, ft: 'lowpass', ff: 600 * r, a: 0.02, d: 0.04, v: v * 0.5, t: t, out: soft });
  }

  /* ---- Dean's Darmbakterien (verfluchtes Zauberbuch) ---- */
  // Fluestern: Rauschen durch Vokal-Formanten (kein Ton) = gehauchte Silbe
  function whisper(t, vow, a, d, v, rv) {
    var F = VOW[vow] || VOW.a;
    for (var i = 0; i < F.length; i++)
      voice({ noise: 1, ft: 'bandpass', ff: F[i][0] * rnd(0.95, 1.08), q: F[i][1] * 1.4, a: a, d: d, v: v * F[i][2], t: t, rv: rv });
  }
  function pageFlip(t, v) { // Seiten flattern: kurze, schnelle Papier-Rauschstoesse
    var n = 3 + Math.floor(Math.random() * 2);
    for (var k = 0; k < n; k++)
      voice({ noise: 1, ft: 'bandpass', ff: rnd(2200, 4200), q: rnd(1.2, 2.2), a: 0.003, d: rnd(0.02, 0.035), v: v * (1 - k * 0.15), t: t + k * rnd(0.022, 0.03) });
    voice({ noise: 1, ft: 'lowpass', ff: 1200, a: 0.002, d: 0.03, v: v * 0.6, t: t + n * 0.026 }); // Seite klappt
  }
  function bubbles(t, n, v, spread, out) {
    if (lowPower) n = Math.max(1, Math.ceil(n / 2));
    for (var k = 0; k < n; k++)
      voice({ type: 'sine', f: rnd(160, 380), f2: rnd(700, 1400), g: rnd(0.03, 0.06), a: 0.002, d: rnd(0.04, 0.07), v: v, t: t + Math.random() * spread, out: out });
  }

  /* ---- Henk's Hass (Zwillingsdolche) ---- */
  function bladeTick(t, v) {
    voice({ type: 'square', f: rnd(3800, 4600), f2: 2200, g: 0.008, a: 0.0004, d: 0.01, v: 0.07 * v, t: t });
    voice({ noise: 1, ft: 'highpass', ff: 7000, a: 0.0004, d: 0.008, v: 0.16 * v, t: t });
  }
  function daggerSwish(t, v, r) {
    swish(t, { r: r, lo: rnd(900, 1200), pk: rnd(6000, 7600), end: rnd(2200, 2800), dur: rnd(0.06, 0.08), pkAt: 0.4, q: rnd(4, 6), v: 0.3 * v, rv: 0.04 });
  }

  /* ---- Ulti-Verwandlung (powerUp) ---- */
  function crackle(t, dur, n, v) { // knisterndes Feuer: zufaellige kurze Knackser
    if (lowPower) n = Math.ceil(n * 0.4);
    for (var k = 0; k < n; k++) {
      var tk = t + Math.random() * dur;
      voice({ noise: 1, ft: 'highpass', ff: rnd(1800, 5500), a: 0.0004, d: rnd(0.003, 0.012), v: v * rnd(0.4, 1), t: tk, out: Math.random() < 0.3 ? crunch : undefined });
    }
  }
  // Ulti-Evolutionsstufen: 1 = Level 30 (Glocke + Chor), 2 = Level 60 (Kathedrale, Donner, Orgel)
  function tierCharge(t, tier) {
    if (tier < 1) return;
    angelChoir([50, 57, 62, 66], t, 0.5, 0.35, 1.0, 0.03, 'a');
    bellAt(t + 0.3, mf(50), 0.05, 2.2, cathRev, 0.6);
    voice({ type: 'sawtooth', f: 55, f2: 440, g: 0.75, ft: 'lowpass', ff: 200, ff2: 3500, fg: 0.75, q: 7, a: 0.7, d: 0.06, v: 0.12, t: t, rv: 0.6 });
    if (tier < 2) return;
    organ(t, [26, 38, 45], 0.6, 0.3, 1.2, 0.035, cathRev);
    thunder(t + 0.1, 1.4, 0.35, cathRev);
    angelChoir([69, 74, 76, 81], t + 0.15, 0.55, 0.3, 1.1, 0.02, 'e');
    suck(t + 0.2, 0.55, 0.14);
  }
  function tierBoom(t, tier) {
    if (tier < 1) return;
    bellAt(t, mf(38), 0.08, 3.2, cathRev, 0.8);
    angelChoir([50, 57, 62, 64, 69], t + 0.02, 0.05, 0.4, 2.2, 0.026, 'a');
    metal(t, rnd(300, 340), 0.08, 2.4, 0.9);
    if (tier < 2) return;
    bellAt(t + 0.45, mf(45), 0.06, 3.0, cathRev, 0.8);
    bellAt(t + 0.9, mf(33), 0.07, 3.6, cathRev, 0.9);
    thunder(t + 0.05, 2.6, 0.45, cathRev);
    organ(t + 0.02, [26, 33, 38], 0.15, 0.6, 2.2, 0.03, cathRev);
    angelChoir([74, 78, 81, 86], t + 0.1, 0.25, 0.5, 2.4, 0.016, 'e');
    voice({ type: 'sine', f: 60, f2: 18, g: 2.2, a: 0.01, d: 2.6, v: 0.5, t: t, out: soft });
  }

  function arp(notes, t, gap, type, v, d, rv) {
    for (var i = 0; i < notes.length; i++)
      voice({ type: type, f: mf(notes[i]), a: 0.004, d: d, v: v, t: t + i * gap, rv: rv });
  }

  var gemN = 0, gemT = 0;
  var GEMS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

  var sfx = {
    slash: function () {
      if (!thr('slash', 50)) return; var t = ctx.currentTime, r = rnd(0.86, 1.16), K = 0.65; // K: Katana ~35 % leiser
      // "Shing": kurzer Stahl-Ring + Schaben beim Ansatz
      steel(t, rnd(3300, 4400), 0.028 * K, rnd(0.14, 0.22), 0.12);
      voice({ noise: 1, ft: 'bandpass', ff: 5200 * r, ff2: 9500 * r, fg: 0.035, q: 10, a: 0.002, d: 0.04, v: 0.16 * K, t: t });
      // Klinge durch die Luft (Doppler-Sweep, jedes Mal etwas anders)
      swish(t + 0.006, { r: r, lo: rnd(550, 800), pk: rnd(4200, 5600), end: rnd(1200, 1800), dur: rnd(0.12, 0.17), pkAt: rnd(0.36, 0.5), q: rnd(3.2, 5), v: 0.42 * K, rv: 0.05 });
      voice({ noise: 1, ft: 'bandpass', ff: 260 * r, ff2: 900 * r, fg: 0.06, q: 1.4, a: 0.05, d: 0.08, v: 0.1 * K, t: t + 0.006 });
    },
    hit: hit,
    light: function () {
      if (!thr('light', 77)) return; var t = ctx.currentTime, r = rnd(0.9, 1.1);
      voice({ type: 'triangle', f: 1000 * r, f2: 520, a: 0.001, d: 0.035, v: 0.12, t: t });
      voice({ noise: 1, ft: 'bandpass', ff: 3600, q: 0.8, a: 0.0005, d: 0.015, v: 0.12, t: t, out: crunch });
    },
    zap: function () {
      if (!thr('zap', 133)) return; var t = ctx.currentTime;
      voice({ type: 'sawtooth', f: 800, ft: 'bandpass', ff: 2200, q: 1, a: 0.002, d: 0.1, v: 0.22, t: t, out: crunch,
        fm: function (fp, t0) { for (var k = 1; k < 6; k++) fp.setValueAtTime(rnd(250, 2200), t0 + k * 0.018); } });
      voice({ noise: 1, ft: 'highpass', ff: 4500, a: 0.001, d: 0.06, v: 0.15, t: t, rv: 0.1 });
    },
    boom: function (big) {
      if (!thr(big ? 'boomB' : 'boom', big ? 150 : 130)) return;
      boomAt(!!big, ctx.currentTime);
    },
    gem: function () {
      var tm = ms();
      if (tm - gemT > 350) gemN = 0;
      gemT = tm;
      if (!thr('gem', 35)) return;
      var m = 76 + GEMS[Math.min(gemN, GEMS.length - 1)], t = ctx.currentTime; gemN++;
      voice({ type: 'sine', f: mf(m), a: 0.002, d: 0.1, v: 0.12, t: t });
      voice({ type: 'triangle', f: mf(m + 12), a: 0.002, d: 0.06, v: 0.04, t: t });
    },
    pickup: function () {
      if (!thr('pickup', 80)) return;
      arp([76, 81, 88], ctx.currentTime, 0.05, 'square', 0.06, 0.12, 0.3);
    },
    hurt: function () {
      if (!thr('hurt', 150)) return; var t = ctx.currentTime;
      voice({ type: 'sawtooth', f: 320, f2: 70, g: 0.2, ft: 'lowpass', ff: 1600, a: 0.002, d: 0.22, v: 0.3, t: t, out: crunch });
      voice({ noise: 1, ft: 'bandpass', ff: 900, q: 1, a: 0.002, d: 0.12, v: 0.35, t: t });
      voice({ type: 'sine', f: 130, f2: 45, a: 0.002, d: 0.15, v: 0.6, t: t, out: soft });
    },
    levelup: function () {
      if (!thr('lvl', 200)) return; var t = ctx.currentTime;
      arp([69, 72, 76, 81, 84, 88], t, 0.06, 'square', 0.06, 0.22, 0.4);
      arp([81, 84, 88, 93], t + 0.12, 0.06, 'triangle', 0.05, 0.5, 0.6);
    },
    siren: function () {
      if (!thr('siren', 800)) return; var t = ctx.currentTime;
      voice({ type: 'sawtooth', f: 520, ft: 'lowpass', ff: 2200, a: 0.05, h: 1.5, d: 0.3, v: 0.16, t: t, rv: 0.3,
        fm: function (fp, t0) { for (var k = 0; k < 4; k++) { fp.linearRampToValueAtTime(880, t0 + k * 0.45 + 0.22); fp.linearRampToValueAtTime(520, t0 + k * 0.45 + 0.45); } } });
      voice({ type: 'square', f: 260, ft: 'lowpass', ff: 900, a: 0.05, h: 1.5, d: 0.3, v: 0.06, t: t,
        fm: function (fp, t0) { for (var k = 0; k < 4; k++) { fp.linearRampToValueAtTime(440, t0 + k * 0.45 + 0.22); fp.linearRampToValueAtTime(260, t0 + k * 0.45 + 0.45); } } });
    },
    ultCharge: function (tier) { // Ulti-Start: Dämonen-Growl, Chor, Ansaugen, Klinge wird gezogen (Schnitte ab +0.5 s); tier 0/1/2 = Zusatzschichten
      if (!thr('uc', 300)) return; var t = ctx.currentTime;
      try { tierCharge(t, Math.max(0, Math.min(2, (+tier) | 0))); } catch (e) {}
      voice({ type: 'sine', f: 70, f2: 24, g: 0.5, a: 0.002, d: 0.6, v: 0.6, t: t, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 900, ff2: 120, a: 0.002, d: 0.35, v: 0.3, t: t, out: evil });
      growl(t, 98, 41, 0.4, 0.55, 0.5, 0.09, 180, 1800);
      choirChord([38, 45, 50, 53], t, 0.4, 0.5, 0.9, 0.07, 'o', 0.94);
      suck(t + 0.05, 0.45, 0.2);
      unsheathe(t + 0.26, 1);
    },
    shing: function () { if (thr('shing', 40)) shingAt(ctx.currentTime); },
    ultBoom: function (tier) {
      if (!thr('ub', 300)) return; var t = ctx.currentTime;
      ultBoomAt(t);
      try { tierBoom(t, Math.max(0, Math.min(2, (+tier) | 0))); } catch (e) {}
    },
    ultTier: function (level) { // Ulti-Evolution freigeschaltet: 1 = Level 30, 2 = Level 60
      if (!thr('ultTier', 1200)) return; var t = ctx.currentTime, L = Math.max(1, Math.min(2, (+level) | 0 || 1)), hitT = t + 0.9;
      voice({ type: 'sawtooth', f: 55, f2: L > 1 ? 880 : 660, g: 0.85, ft: 'lowpass', ff: 200, ff2: 5000, fg: 0.85, q: 7, a: 0.85, d: 0.06, v: 0.16, t: t, rv: 0.5 });
      voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 7000, fg: 0.88, q: 2.5, a: 0.88, d: 0.05, v: 0.22, t: t, rv: 0.4 });
      angelChoir([50, 57, 62, 66], t + 0.1, 0.75, 0.2, 1.8, 0.025, 'a');
      boomAt(true, hitT);
      tierBoom(hitT, L);
      arp(L > 1 ? [74, 78, 81, 86, 90, 93] : [74, 78, 81, 86], hitT + 0.1, 0.08, 'triangle', 0.045, 0.8, 0.7);
    },
    greatSwing: function () { // Zweihaender: schweres, tiefes Wuschen + aechzender Stahl + Lichtbogen-Knistern, Hochspannungs-Brummen
      if (!thr('gSwing', 110)) return; var t = ctx.currentTime, r = rnd(0.9, 1.1);
      swish(t, { r: r, lo: 90, pk: rnd(680, 840), end: 150, dur: rnd(0.42, 0.5), pkAt: rnd(0.45, 0.55), q: 2.2, v: 0.52, rv: 0.2 });
      voice({ noise: 1, ft: 'lowpass', ff: 130, ff2: 360, fg: 0.22, q: 2, a: 0.2, d: 0.27, v: 0.45, t: t, out: soft }); // Luftdruck
      voice({ type: 'sine', f: 46 * r, f2: 31, g: 0.45, a: 0.18, d: 0.3, v: 0.42, t: t, out: soft });
      // Stahl aechzt: langsam gleitender, resonanter Saegezahn + tiefe inharmonische Partialtoene
      voice({ type: 'sawtooth', f: 78 * r, f2: 58 * r, g: 0.45, ft: 'bandpass', ff: 440, ff2: 290, q: 9, a: 0.12, h: 0.1, d: 0.25, v: 0.12, t: t + 0.03, rv: 0.25,
        fm: function (fp, t0) { for (var k = 1; k < 9; k++) fp.setTargetAtTime(78 * r * (1 - k * 0.03) * rnd(0.97, 1.03), t0 + k * 0.05, 0.03); } });
      steel(t + 0.02, rnd(360, 440), 0.02, 0.6, 0.3);
      // Strom: Hochspannung schwillt mit dem Schwung an, Lichtbogen knistert entlang der Klinge
      voice({ type: 'sawtooth', f: 96 * r, f2: 80 * r, g: 0.45, ft: 'bandpass', ff: 500, ff2: 2600, fg: 0.2, q: 4, a: 0.18, d: 0.27, v: 0.045, t: t, out: crunch, rv: 0.2 });
      arc(t + 0.05, 0.36, 0.028, 400, 3600, rnd(-0.3, 0.3));
      // cineastisch: Ansaug-Swell, tiefes Drohnen-"Whoom" am Scheitel, Zap + Klingen-Glanz, Hall-Fahne
      var pk = t + 0.2;
      voice({ noise: 1, ft: 'bandpass', ff: 220, ff2: 2000, fg: 0.2, q: 1.4, a: 0.2, d: 0.05, v: 0.12, t: t, rv: 0.6 });
      voice({ type: 'sawtooth', f: 40 * r, f2: 29, g: 0.5, det: -12, ft: 'lowpass', ff: 240, ff2: 650, fg: 0.2, q: 4, a: 0.16, h: 0.05, d: 0.3, v: 0.1, t: t + 0.04, out: evil });
      voice({ type: 'sine', f: 60 * r, f2: 27, g: 0.35, a: 0.01, d: 0.42, v: 0.36, t: pk, out: soft });
      zapAt(pk, 0.09, rnd(-0.3, 0.3));
      steel(pk, rnd(2000, 2400), 0.012, 0.45, 0.5);
      voice({ noise: 1, ft: 'bandpass', ff: 4200, ff2: 8000, fg: 0.06, q: 7, a: 0.004, d: 0.07, v: 0.07, t: pk, rv: 0.4 });
    },
    greatHit: function (n) { // kolossaler Einschlag, skaliert mit Anzahl getroffener Gegner
      if (!thr('gHit', 130)) return;
      n = Math.max(1, +n || 1);
      greatHitAt(ctx.currentTime + 0.002, Math.min(1.0, 0.62 + 0.12 * Math.log(n)));
    },
    holyBlast: function () { // Aura-Farm-Detonation: Chorschlag + Glockencluster (0 s), Engelsschimmer steigt in strahlende Explosion (+0.32 s)
      if (!thr('holy', 900)) return; var t = ctx.currentTime, bT = t + 0.32;
      // Chorschlag (hell, Dur, sofortiger Einsatz) + Glockencluster
      angelChoir([62, 66, 69, 74], t, 0.02, 0.25, 1.6, 0.024, 'a');
      angelChoir([78, 81, 86], t, 0.02, 0.2, 1.4, 0.014, 'e');
      var BC = [86, 90, 93, 98, 102];
      for (var i = 0; i < BC.length; i++) bellAt(t + i * rnd(0.025, 0.045), mf(BC[i]) * 0.5, 0.022, 1.4, cathRev, 0.7);
      voice({ noise: 1, ft: 'highpass', ff: 4000, a: 0.0005, d: 0.03, v: 0.3, t: t, rv: 0.8, rb: cathRev });
      voice({ type: 'sine', f: 140, f2: 50, g: 0.15, a: 0.002, d: 0.25, v: 0.5, t: t, out: soft });
      // aufsteigender Engelsschimmer
      for (var k = 0; k < 5; k++) {
        var f0 = mf(74 + [0, 4, 7, 12, 16][k]);
        voice({ type: 'sine', f: f0, f2: f0 * 2, g: 0.32, a: 0.28, d: 0.06, v: 0.018, t: t + 0.02, rv: 0.9, rb: cathRev });
      }
      voice({ noise: 1, ft: 'bandpass', ff: 1500, ff2: 11000, fg: 0.32, q: 3, a: 0.3, d: 0.04, v: 0.12, t: t, rv: 0.8, rb: cathRev });
      // massive strahlende Explosion
      voice({ type: 'sine', f: 95, f2: 22, g: 1.2, a: 0.003, d: 1.6, v: 0.8, t: bT, out: soft });
      voice({ type: 'sine', f: 50, f2: 20, g: 1.4, a: 0.02, d: 1.8, v: 0.45, t: bT });
      voice({ noise: 1, ft: 'lowpass', ff: 7000, ff2: 300, fg: 1.4, a: 0.003, d: 1.6, v: 0.38, t: bT, rv: 1.0, rb: cathRev });
      voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.0006, d: 0.04, v: 0.3, t: bT, rv: 0.8, rb: cathRev });
      voice({ noise: 1, ft: 'bandpass', ff: 1400, ff2: 300, q: 1, a: 0.002, d: 0.3, v: 0.35, t: bT, out: crunch });
      var DC = [38, 50, 57, 62, 66, 69, 74];
      for (var j = 0; j < DC.length; j++)
        voice({ type: 'sawtooth', f: mf(DC[j]), det: (j % 2 ? 9 : -9), ft: 'lowpass', ff: 5000, ff2: 1600, fg: 2.0, a: 0.01, h: 0.4, d: 2.2, v: 0.02, t: bT, rv: 1.0, rb: cathRev });
      bellAt(bT, mf(62), 0.05, 3.2, cathRev, 1.0);
      bellAt(bT + 0.02, mf(74), 0.03, 2.6, cathRev, 1.0);
      angelChoir([62, 69, 74, 78], bT + 0.05, 0.15, 0.6, 2.8, 0.02, 'e'); // Kathedralen-Schweif
      for (var m = 0; m < 6; m++)
        voice({ type: 'sine', f: rnd(4000, 9000), a: 0.01, d: rnd(1.2, 2.2), v: 0.012, t: bT + m * 0.05, rv: 1.0, rb: cathRev });
    },
    thunderStrike: function () { // grosse Rache-AoE: Blitzeinschlag (scharfer Knall, Brutzeln) + rollender Stereo-Donner (~2.5 s)
      if (!thr('tStrike', 800)) return; var t = ctx.currentTime, c = t + 0.04;
      voice({ noise: 1, ft: 'bandpass', ff: 1500, ff2: 9000, fg: 0.04, q: 3, a: 0.04, d: 0.004, v: 0.08, t: t }); // Vorladung
      crackAt(c, 1, 0);
      zapAt(c + 0.004, 0.13, -0.35);
      zapAt(c + 0.03, 0.1, 0.4);
      arc(c + 0.02, 0.5, 0.026, 600, 5000, 0);
      voice({ type: 'sine', f: 110, f2: 23, g: 0.6, a: 0.002, d: 1.1, v: 0.75, t: c, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 3000, ff2: 100, fg: 0.7, a: 0.002, d: 0.8, v: 0.36, t: c, out: crunch, rv: 0.5 });
      voice({ type: 'sawtooth', f: 85, f2: 24, g: 0.7, det: -16, ft: 'lowpass', ff: 1600, ff2: 90, fg: 0.6, q: 3, a: 0.003, d: 0.8, v: 0.3, t: c, out: evil });
      rumble(c + 0.12, 2.6, 0.5);
    },
    /* ---- Dean's Darmbakterien: verfluchtes Zauberbuch ---- */
    bookCast: function () { // Seite blaettert, arkanes Fluestern/Formant-Gesang, magisches Whoosh
      if (!thr('bookCast', 140)) return; var t = ctx.currentTime, r = rnd(0.9, 1.1);
      pageFlip(t, 0.2);
      var vw = ['a', 'o', 'e'][Math.floor(Math.random() * 3)];
      whisper(t + 0.03, vw, 0.04, 0.16, 0.34, 0.4);
      choir({ f: mf(45) * r, f2: mf(44) * r, det: -9, a: 0.04, h: 0.05, d: 0.2, v: 0.03, t: t + 0.02, rv: 0.5, vow: 'o' });
      choir({ f: mf(52) * r, f2: mf(51) * r, det: 9, a: 0.04, h: 0.05, d: 0.2, v: 0.022, t: t + 0.02, rv: 0.5, vow: 'o' });
      voice({ noise: 1, ft: 'bandpass', ff: 400 * r, ff2: 3600 * r, fg: 0.16, q: 4, a: 0.08, d: 0.12, v: 0.28, t: t + 0.02, rv: 0.3 });
      voice({ type: 'sine', f: 520 * r, a: 0.02, d: 0.18, v: 0.03, t: t + 0.04, rv: 0.5,
        fm: function (fp, t0) { for (var k = 1; k < 8; k++) fp.setTargetAtTime(520 * r * (1 + k * 0.18) * rnd(0.97, 1.03), t0 + k * 0.022, 0.01); } });
    },
    spellHit: function (n) { // blubbernder, giftig-arkaner Einschlag
      if (!thr('spellHit', 120)) return;
      n = Math.max(1, +n || 1); var w = Math.min(1.1, 0.6 + 0.16 * Math.log(n)), t = ctx.currentTime + 0.002, r = rnd(0.9, 1.1);
      voice({ noise: 1, ft: 'bandpass', ff: 1000 * r, ff2: 300, fg: 0.08, q: 1.6, a: 0.002, d: 0.085, v: 0.38 * w, t: t, out: crunch });
      voice({ type: 'sine', f: 210 * r, f2: 60, g: 0.08, a: 0.002, d: 0.11, v: 0.45 * w, t: t, out: soft });
      bubbles(t + 0.01, 2, 0.08 * w, 0.07);
      if (!lowPower) voice({ type: 'triangle', f: 880 * r, f2: 1500 * r, g: 0.05, a: 0.002, d: 0.09, v: 0.03 * w, t: t, rv: 0.25,
        fm: function (fp, t0) { fp.setTargetAtTime(560 * r, t0 + 0.05, 0.02); } });
      voice({ noise: 1, ft: 'bandpass', ff: 3800, q: 0.8, a: 0.0006, d: 0.01, v: 0.11 * w, t: t });
    },
    bookNova: function () { // grosse arkane AoE: tiefer Gesang schwillt an, unheimlicher Chor, giftige Explosion (+0.45 s)
      if (!thr('bookNova', 900)) return; var t = ctx.currentTime, bT = t + 0.45;
      pageFlip(t, 0.18);
      choirChord([33, 40, 45], t, 0.42, 0.3, 1.2, 0.045, 'o', 0.97);
      for (var k = 0; k < 4; k++) whisper(t + 0.05 + k * 0.09, ['o', 'a', 'e', 'o'][k], 0.05, 0.12, 0.22, 0.6);
      // unheimlicher Chor: Tritonus + kleine Sekunde, langsam nach unten
      for (var i = 0, EC = [69, 75, 76, 82]; i < EC.length; i++)
        choir({ f: mf(EC[i]), f2: mf(EC[i]) * 0.94, det: (i % 2 ? 10 : -10), a: 0.35, h: 0.4, d: 1.4, v: 0.014, t: t + 0.1, rv: 1.0, rb: cathRev, vow: 'e' });
      suck(t + 0.05, 0.4, 0.12);
      // giftige Explosion
      voice({ type: 'sine', f: 110, f2: 24, g: 0.7, a: 0.003, d: 1.0, v: 0.75, t: bT, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 2400, ff2: 120, fg: 0.9, a: 0.003, d: 1.0, v: 0.5, t: bT, out: crunch, rv: 0.5 });
      voice({ type: 'sawtooth', f: 73, f2: 30, g: 0.8, det: -16, ft: 'lowpass', ff: 1800, ff2: 100, fg: 0.8, q: 4, a: 0.003, d: 1.0, v: 0.4, t: bT, out: evil });
      voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.0006, d: 0.025, v: 0.3, t: bT });
      bubbles(bT + 0.02, 14, 0.07, 0.8);
      voice({ type: 'sawtooth', f: 330, f2: 110, g: 0.6, ft: 'bandpass', ff: 900, ff2: 400, q: 6, a: 0.01, d: 0.7, v: 0.08, t: bT, rv: 0.6,
        fm: function (fp, t0) { for (var k2 = 1; k2 < 14; k2++) fp.setTargetAtTime(330 * Math.pow(0.93, k2) * rnd(0.9, 1.1), t0 + k2 * 0.045, 0.015); } });
    },
    /* ---- Henk's Hass: Zwillingsdolche ---- */
    daggerSlash: function () { // sehr schnelles, scharfes Doppel-Wischen + Tick
      if (!thr('dSlash', 60)) return; var t = ctx.currentTime, r = rnd(0.92, 1.1);
      daggerSwish(t, 1, r);
      daggerSwish(t + rnd(0.045, 0.06), 0.85, r * 1.08);
      bladeTick(t, 1);
      bladeTick(t + 0.05, 0.7);
    },
    daggerHit: function (n) { // knackiger Stich-Einschlag
      if (!thr('dHit', 70)) return;
      n = Math.max(1, +n || 1); var w = Math.min(1.05, 0.55 + 0.15 * Math.log(n)), t = ctx.currentTime + 0.002, r = rnd(0.92, 1.08);
      voice({ noise: 1, ft: 'bandpass', ff: 4000, q: 0.9, a: 0.0004, d: 0.008, v: 0.32 * w, t: t, out: hitBus });
      voice({ noise: 1, ft: 'bandpass', ff: 2900 * r, ff2: 1100, fg: 0.035, q: 2.5, a: 0.0008, d: 0.04, v: 0.42 * w, t: t, out: hCrunch });
      voice({ type: 'sine', f: 260 * r, f2: 80, g: 0.045, a: 0.001, d: 0.065, v: 0.5 * w, t: t, out: hSoft });
      if (!lowPower) voice({ type: 'sine', f: rnd(3800, 4600), a: 0.0006, d: 0.05, v: 0.018 * w, t: t + 0.002, out: hitBus });
    },
    hateCross: function () { // Kreuzriss: zwei schwere Klingen reißen auf, trockener Tiefschlag
      if (!thr('hCross', 120)) return; var t = ctx.currentTime, r = rnd(0.94, 1.06);
      daggerSwish(t, 1.3, r * 0.8); daggerSwish(t + 0.035, 1.3, r * 0.92);
      voice({ noise: 1, ft: 'highpass', ff: 2600, a: 0.0004, d: 0.03, v: 0.22, t: t + 0.03 });
      voice({ type: 'sine', f: 150 * r, f2: 42, g: 0.12, a: 0.001, d: 0.24, v: 0.55, t: t + 0.03, out: soft });
      voice({ noise: 1, ft: 'bandpass', ff: 1700 * r, ff2: 320, fg: 0.16, q: 1.4, a: 0.001, d: 0.17, v: 0.34, t: t + 0.03, out: crunch });
      steel(t + 0.03, rnd(2500, 3000), 0.022, 0.4, 0.25);
    },
    shadowCast: function () { // Schatten lösen sich: rückwärts gesogene Luft, dunkles Flüstern
      if (!thr('shCast', 250)) return; var t = ctx.currentTime;
      suck(t, 0.14, 0.12);
      voice({ noise: 1, ft: 'bandpass', ff: 900, ff2: 2600, fg: 0.16, q: 5, a: 0.1, d: 0.1, v: 0.14, t: t, rv: 0.35 });
      voice({ type: 'sawtooth', f: 82, f2: 55, g: 0.25, ft: 'lowpass', ff: 700, ff2: 180, fg: 0.25, q: 4, a: 0.02, d: 0.26, v: 0.1, t: t + 0.05, out: evil });
    },
    shadowCut: function () { // Schatten-Schnitt: kurzer, harter Zisch mit Biss
      if (!thr('shCut', 55)) return; var t = ctx.currentTime, r = rnd(0.85, 1.15);
      daggerSwish(t, 0.75, r * 1.1); bladeTick(t + 0.02, 0.8);
      voice({ noise: 1, ft: 'bandpass', ff: 2300 * r, ff2: 700, fg: 0.05, q: 2, a: 0.0008, d: 0.055, v: 0.24, t: t + 0.02, out: hCrunch });
      if (!lowPower) voice({ type: 'sine', f: 190 * r, f2: 65, g: 0.05, a: 0.001, d: 0.08, v: 0.26, t: t + 0.02, out: hSoft });
    },
    hateRise: function (end) { // 0 = Hass-Rausch beginnt (Herzschlag + Grollen), 1 = Klingen gehen hoch vor dem Dolchwald
      if (!thr('hRise', 400)) return; var t = ctx.currentTime;
      if (end) { suck(t, 0.3, 0.2); voice({ type: 'sawtooth', f: 60, f2: 190, g: 0.3, ft: 'lowpass', ff: 300, ff2: 2000, fg: 0.3, q: 6, a: 0.28, d: 0.04, v: 0.1, t: t, out: evil }); steel(t + 0.02, rnd(3000, 3500), 0.03, 0.4, 0.4); return; }
      for (var k = 0; k < 2; k++) voice({ type: 'sine', f: 78, f2: 34, g: 0.1, a: 0.002, d: 0.22, v: 0.75, t: t + k * 0.16, out: soft });
      growl(t + 0.1, 70, 120, 0.05, 0.2, 0.5, 0.08, 400, 1600);
      steel(t + 0.16, rnd(2700, 3100), 0.035, 0.7, 0.4); steel(t + 0.2, rnd(3800, 4300), 0.025, 0.6, 0.4);
    },
    bladeForest: function () { // Dolchwald: Bodenbruch, dann vier Wellen Stahl nach außen
      if (!thr('bForest', 500)) return; var t = ctx.currentTime;
      voice({ type: 'sine', f: 125, f2: 26, g: 0.5, a: 0.002, d: 0.8, v: 0.8, t: t, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 2800, ff2: 130, fg: 0.5, a: 0.002, d: 0.55, v: 0.42, t: t, out: crunch, rv: 0.3 });
      growl(t, 105, 46, 0.01, 0.1, 0.4, 0.06, 1300, 300);
      for (var k = 0; k < 4; k++) { var tk = t + k * 0.075; steel(tk, rnd(2100, 2500) + k * 420, 0.036 - k * 0.005, 0.55, 0.45); daggerSwish(tk, 0.9, 0.9 + k * 0.09); bladeTick(tk, 1); }
    },
    /* ---- Ulti-Verwandlung: 1 = Augen gluehen, 2 = Flammen-Aura ---- */
    powerUp: function (tier) {
      if (!thr('powerUp', 1000)) return;
      var T = Math.max(1, Math.min(2, (+tier) | 0 || 1)), t = ctx.currentTime;
      // Augen gluehen: glaesern aufsteigender Schimmer, tiefes Summen, heller "Glint"
      voice({ type: 'sine', f: 55, f2: 82, g: 0.6, a: 0.3, h: 0.2, d: 0.6, v: 0.25, t: t, out: soft });
      voice({ type: 'sawtooth', f: 110, f2: 220, g: 0.5, det: 8, ft: 'lowpass', ff: 300, ff2: 1800, fg: 0.5, q: 5, a: 0.45, d: 0.4, v: 0.05, t: t, rv: 0.5 });
      for (var k = 0; k < 4; k++) {
        var f0 = mf(76 + [0, 7, 12, 19][k]);
        voice({ type: 'sine', f: f0 * 0.5, f2: f0, g: 0.45, a: 0.4, d: 0.5, v: 0.02, t: t + k * 0.03, rv: 0.8 });
      }
      voice({ type: 'sine', f: mf(100), a: 0.002, d: 0.8, v: 0.05, t: t + 0.45, rv: 0.8 });
      voice({ type: 'sine', f: mf(100) * 2.76, a: 0.001, d: 0.3, v: 0.015, t: t + 0.45, rv: 0.8 });
      voice({ noise: 1, ft: 'highpass', ff: 7000, a: 0.002, d: 0.1, v: 0.08, t: t + 0.45, rv: 0.6 });
      if (T < 2) return;
      // Flammen-Aura: feuriges Brausen, aufsteigender Energie-Schrei, knisterndes Feuer
      voice({ noise: 1, ft: 'lowpass', ff: 300, q: 1.5, a: 0.25, h: 0.6, d: 0.8, v: 0.4, t: t + 0.1, out: crunch, rv: 0.4,
        ffm: function (fp, t0) { for (var j = 1; j * 0.07 < 1.6; j++) fp.setTargetAtTime(rnd(250, 1300) + j * 40, t0 + j * 0.07, 0.03); } });
      voice({ noise: 1, ft: 'bandpass', ff: 600, ff2: 2400, fg: 1.0, q: 0.8, a: 0.3, h: 0.4, d: 0.7, v: 0.16, t: t + 0.1, rv: 0.4 });
      growl(t + 0.1, 73, 98, 0.3, 0.5, 0.6, 0.06, 300, 2000);
      voice({ type: 'sawtooth', f: 180, ft: 'bandpass', ff: 600, ff2: 4200, fg: 0.9, q: 7, a: 0.6, h: 0.2, d: 0.35, v: 0.09, t: t + 0.15, rv: 0.5,
        fm: function (fp, t0) { for (var j2 = 1; j2 < 20; j2++) fp.setValueAtTime(180 * Math.pow(1.12, j2) * (j2 % 2 ? 1.02 : 0.98), t0 + j2 * 0.045); } });
      voice({ type: 'square', f: 360, f2: 2900, g: 0.9, ft: 'lowpass', ff: 3500, a: 0.6, h: 0.2, d: 0.35, v: 0.025, t: t + 0.15, rv: 0.5 });
      crackle(t + 0.15, 1.5, 40, 0.18);
      voice({ type: 'sine', f: 90, f2: 30, g: 0.5, a: 0.003, d: 0.7, v: 0.6, t: t + 1.05, out: soft }); // Zuenden
      voice({ noise: 1, ft: 'lowpass', ff: 4000, ff2: 200, fg: 0.8, a: 0.003, d: 0.8, v: 0.3, t: t + 1.05, out: crunch, rv: 0.5 });
    },
    divine: function () { // goettliche Riesen-AoE: Engelschor, Kirchenglocken, Orgel, Donner, Kathedralen-Hall
      if (!thr('divine', 1500)) return; var t = ctx.currentTime;
      // Anschwellen (Engelschor + Orgel), D-sus/add9 -> D-Dur
      angelChoir([50, 57, 62, 64, 69], t, 0.9, 0.6, 2.4, 0.022, 'a');
      angelChoir([74, 76, 81], t + 0.15, 0.85, 0.6, 2.4, 0.014, 'e');
      angelChoir([66, 78], t + 1.05, 0.25, 0.4, 2.2, 0.016, 'e'); // Terz loest den Vorhalt auf
      organ(t, [26, 38, 45], 0.8, 1.0, 2.2, 0.03, cathRev);
      voice({ noise: 1, ft: 'bandpass', ff: 400, ff2: 6000, fg: 0.95, q: 1.8, a: 0.95, d: 0.05, v: 0.12, t: t, rv: 1.0, rb: cathRev });
      // Einschlag + Glocken
      var hT = t + 1.0;
      voice({ type: 'sine', f: 70, f2: 20, g: 1.2, a: 0.004, d: 1.6, v: 0.75, t: hT, out: soft });
      voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.001, d: 0.03, v: 0.18, t: hT, rb: cathRev, rv: 0.6 });
      bellAt(hT, mf(38), 0.085, 4.0, cathRev, 0.9);
      bellAt(hT + 0.55, mf(45), 0.06, 3.4, cathRev, 0.9);
      bellAt(hT + 1.1, mf(50), 0.05, 3.2, cathRev, 1.0);
      thunder(hT + 0.05, 2.8, 0.42, cathRev);
    },
    finisher: function () { // Schnitte ab +0.9 s, Einschlag (ultBoom) bei +1.85 s
      if (!thr('fin', 1000)) return; var t = ctx.currentTime;
      for (var k = 0; k < 2; k++) { // dumpfer Herzschlag
        voice({ type: 'sine', f: 85, f2: 28, g: 0.3, a: 0.002, d: 0.5, v: 0.7 - k * 0.15, t: t + k * 0.42, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 700, ff2: 100, a: 0.002, d: 0.25, v: 0.25, t: t + k * 0.42, out: evil });
      }
      growl(t, 82, 33, 1.2, 0.65, 0.6, 0.09, 140, 2200);
      choirChord([38, 45, 50, 53, 57], t + 0.1, 1.1, 0.65, 1.2, 0.055, 'a', 0.92);
      unsheathe(t + 0.6, 1.2);
      suck(t + 0.85, 1.0, 0.24);
    },
    /* ---- Rarity / Evolution ---- */
    // tier 2 = Legendaer (gold), tier 3 = ULTRA TURBO TRANSZENDIERT (rot). Hoehepunkt nach ~1 s (synchron zum Aufblitzen).
    evolve: function (tier) {
      if (!thr('evo', 900)) return; var t = ctx.currentTime, red = tier >= 3, hitT = t + 1.0;
      voice({ type: 'sawtooth', f: red ? 55 : 110, f2: red ? 880 : 1320, g: 0.95, ft: 'lowpass', ff: 200, ff2: red ? 6000 : 4500, fg: 0.95, q: red ? 9 : 6, a: 0.9, d: 0.08, v: red ? 0.24 : 0.18, t: t });
      voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 8000, fg: 0.95, q: 2.5, a: 0.95, d: 0.06, v: 0.28, t: t, rv: 0.3 });
      if (red) {
        voice({ type: 'square', f: 41, f2: 82, g: 0.95, ft: 'lowpass', ff: 400, a: 0.9, d: 0.1, v: 0.25, t: t, out: crunch });
        ultBoomAt(hitT);
        metal(hitT, 620, 0.14, 1.6, 0.9);
        var ch = [45, 52, 57, 60, 64, 69];
        for (var i = 0; i < ch.length; i++)
          voice({ type: 'sawtooth', f: mf(ch[i]), det: (i % 2 ? 11 : -11), ft: 'lowpass', ff: 1800, a: 0.05, h: 0.9, d: 1.4, v: 0.035, t: hitT, rv: 0.7 });
        arp([81, 84, 88, 93, 96], hitT + 0.15, 0.07, 'square', 0.05, 0.3, 0.6);
        voice({ type: 'sawtooth', f: 980, f2: 620, g: 0.16, ft: 'bandpass', ff: 1500, q: 4, a: 0.01, d: 0.18, v: 0.12, t: hitT + 0.5, rv: 0.5 });
      } else {
        boomAt(true, hitT);
        metal(hitT, 1500, 0.1, 1.1, 0.8);
        arp([76, 80, 83, 88, 92, 95], hitT + 0.05, 0.06, 'square', 0.055, 0.35, 0.6);
        arp([88, 92, 95, 100], hitT + 0.3, 0.08, 'triangle', 0.05, 0.7, 0.7);
      }
    },
    chest: function () {
      if (!thr('chest', 250)) return; var t = ctx.currentTime;
      metal(t, 1900, 0.06, 0.4, 0.4);
      arp([79, 83, 86, 91], t + 0.05, 0.05, 'triangle', 0.07, 0.25, 0.5);
    },
    raven: function () { // Rabenschrei fuer Rojhat's Rache
      if (!thr('raven', 650)) return; var t = ctx.currentTime;
      for (var k = 0; k < 2; k++) {
        var t0 = t + k * 0.16;
        voice({ type: 'sawtooth', f: rnd(780, 900), f2: rnd(480, 560), g: 0.12, ft: 'bandpass', ff: 1500, q: 5, a: 0.008, d: 0.13, v: 0.16, t: t0, out: crunch, rv: 0.35 });
        voice({ noise: 1, ft: 'bandpass', ff: 2200, q: 3, a: 0.004, d: 0.09, v: 0.1, t: t0 });
      }
    },
    slashBig: function () { // schwerer Blutmond-Schnitt
      if (!thr('slashBig', 70)) return; var t = ctx.currentTime, r = rnd(0.88, 1.12);
      steel(t, rnd(2500, 3100), 0.045, rnd(0.4, 0.55), 0.45);
      voice({ noise: 1, ft: 'bandpass', ff: 3800 * r, ff2: 8500 * r, fg: 0.05, q: 9, a: 0.002, d: 0.06, v: 0.2, t: t });
      swish(t + 0.008, { r: r, lo: rnd(300, 420), pk: rnd(3000, 3800), end: rnd(700, 1000), dur: rnd(0.2, 0.25), pkAt: rnd(0.38, 0.48), q: rnd(2.6, 3.6), v: 0.5, rv: 0.3 });
      voice({ type: 'sawtooth', f: 70 * r, f2: 32, g: 0.22, ft: 'lowpass', ff: 700, ff2: 120, q: 3, a: 0.06, d: 0.18, v: 0.18, t: t, out: evil });
      voice({ type: 'sine', f: 160, f2: 38, g: 0.18, a: 0.002, d: 0.25, v: 0.7, t: t + 0.05, out: soft });
    },
    rage: function () { // Henk's Hass – Strahl zuendet
      if (!thr('rage', 180)) return; var t = ctx.currentTime;
      voice({ type: 'sawtooth', f: 55, f2: 110, g: 0.3, ft: 'lowpass', ff: 900, ff2: 2400, q: 5, a: 0.01, h: 0.15, d: 0.35, v: 0.26, t: t, out: crunch });
      voice({ type: 'square', f: 220, f2: 70, g: 0.4, ft: 'lowpass', ff: 1400, a: 0.005, d: 0.4, v: 0.08, t: t, rv: 0.3 });
      voice({ noise: 1, ft: 'highpass', ff: 3000, ff2: 800, a: 0.005, d: 0.3, v: 0.18, t: t });
    },
    toxic: function () { // Dean's Darmbakterien – Blubbern
      if (!thr('toxic', 200)) return; var t = ctx.currentTime;
      for (var k = 0; k < 3; k++) voice({ type: 'sine', f: rnd(180, 320), f2: rnd(600, 1000), g: 0.05, a: 0.003, d: 0.06, v: 0.12, t: t + k * rnd(0.04, 0.07) });
      voice({ noise: 1, ft: 'lowpass', ff: 600, ff2: 200, a: 0.01, d: 0.25, v: 0.16, t: t, out: crunch });
    },
    click: function () {
      if (!thr('click', 25)) return;
      voice({ type: 'square', f: 1500, f2: 900, a: 0.001, d: 0.03, v: 0.06, t: ctx.currentTime });
    },
    /* ---- Waffen-Upgrade: 0 normal, 1 selten (blau), 2 legendaer (gold), 3 rot – zunehmend groesser ---- */
    upgrade: function (tier) {
      if (!thr('upg', 120)) return;
      var T = Math.max(0, Math.min(3, Math.floor(+tier || 0))), t = ctx.currentTime;
      voice({ noise: 1, ft: 'highpass', ff: 5000, ff2: 11000, a: 0.002, d: 0.08 + T * 0.06, v: 0.06 + T * 0.03, t: t, rv: 0.2 + T * 0.15 });
      if (T === 0) {
        arp([84, 88, 91], t, 0.045, 'square', 0.05, 0.12, 0.25);
        voice({ type: 'triangle', f: mf(96), a: 0.003, d: 0.25, v: 0.05, t: t + 0.135, rv: 0.3 });
        return;
      }
      if (T === 1) {
        arp([79, 83, 86, 90, 95], t, 0.045, 'square', 0.05, 0.15, 0.35);
        voice({ type: 'sine', f: mf(95), a: 0.002, d: 0.7, v: 0.07, t: t + 0.22, rv: 0.5 });
        voice({ type: 'sine', f: mf(95) * 2.76, a: 0.001, d: 0.3, v: 0.02, t: t + 0.22, rv: 0.5 });
        voice({ type: 'sine', f: 140, f2: 60, a: 0.002, d: 0.15, v: 0.35, t: t, out: soft });
        return;
      }
      if (T === 2) {
        voice({ type: 'sine', f: 120, f2: 40, g: 0.2, a: 0.002, d: 0.35, v: 0.6, t: t, out: soft });
        arp([76, 80, 83, 88, 92, 95, 100], t, 0.045, 'square', 0.05, 0.2, 0.45);
        metal(t + 0.3, 1800, 0.06, 0.9, 0.7);
        var cg = [76, 80, 83, 88];
        for (var i = 0; i < cg.length; i++)
          voice({ type: 'sawtooth', f: mf(cg[i]), det: (i % 2 ? 8 : -8), ft: 'lowpass', ff: 3000, a: 0.02, h: 0.25, d: 0.8, v: 0.028, t: t + 0.3, rv: 0.6 });
        arp([100, 104, 107], t + 0.45, 0.07, 'triangle', 0.035, 0.4, 0.7);
        return;
      }
      // rot: brutaler Punch + dunkler Machtakkord + hoher Glanz
      voice({ type: 'sine', f: 130, f2: 30, g: 0.3, a: 0.002, d: 0.5, v: 0.75, t: t, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 2400, ff2: 150, a: 0.002, d: 0.3, v: 0.35, t: t, out: crunch, rv: 0.3 });
      var pw = [33, 40, 45];
      for (var j = 0; j < pw.length; j++)
        voice({ type: 'sawtooth', f: mf(pw[j]), det: (j % 2 ? 15 : -15), ft: 'lowpass', ff: 1200, ff2: 300, fg: 0.6, q: 3, a: 0.005, h: 0.15, d: 0.6, v: 0.12, t: t, out: evil });
      steel(t + 0.02, 2200, 0.06, 1.0, 0.6);
      arp([81, 84, 88, 93, 96, 100, 105], t + 0.05, 0.045, 'square', 0.05, 0.22, 0.5);
      choirChord([45, 52, 57], t + 0.05, 0.05, 0.3, 0.9, 0.05, 'a');
    },
    reroll: function () { // Slot-Maschinen-Shuffle
      if (!thr('reroll', 120)) return; var t = ctx.currentTime, gap = 0.03;
      for (var k = 0; k < 7; k++) {
        var tk = t + k * gap; gap *= 1.08;
        voice({ type: 'square', f: rnd(1400, 2400), a: 0.0008, d: 0.018, v: 0.045, t: tk });
        voice({ noise: 1, ft: 'highpass', ff: 4500, a: 0.0005, d: 0.01, v: 0.07, t: tk });
      }
      voice({ type: 'triangle', f: mf(88), a: 0.002, d: 0.14, v: 0.06, t: t + 0.3, rv: 0.2 });
    },
    voice: function () { // Sprechblasen-Blips (Retro-Silben)
      if (!thr('voice', 70)) return; var t = ctx.currentTime, n = 2 + Math.floor(Math.random() * 3), b = rnd(240, 360);
      for (var k = 0; k < n; k++) {
        var f = b * rnd(0.85, 1.3);
        voice({ type: 'square', f: f, f2: f * rnd(0.8, 1.15), g: 0.05, ft: 'bandpass', ff: rnd(900, 1900), q: 2.5, a: 0.004, h: 0.02, d: 0.035, v: 0.065, t: t + k * rnd(0.06, 0.08) });
      }
    },
    death: function () {
      if (!thr('death', 1000)) return; var t = ctx.currentTime;
      voice({ type: 'sawtooth', f: 440, f2: 45, g: 1.4, ft: 'lowpass', ff: 2200, ff2: 150, fg: 1.4, a: 0.01, d: 1.5, v: 0.25, t: t, rv: 0.5 });
      voice({ type: 'square', f: 445, f2: 44, g: 1.4, ft: 'lowpass', ff: 1200, a: 0.01, d: 1.5, v: 0.08, t: t });
      boomAt(true, t);
    },
    win: function () {
      if (!thr('win', 1000)) return; var t = ctx.currentTime;
      arp([69, 73, 76, 81, 85, 88], t, 0.1, 'square', 0.07, 0.3, 0.4);
      var ch = [69, 73, 76, 81];
      for (var i = 0; i < ch.length; i++)
        voice({ type: 'sawtooth', f: mf(ch[i]), det: (i % 2 ? 8 : -8), ft: 'lowpass', ff: 2600, a: 0.05, h: 1.0, d: 1.2, v: 0.04, t: t + 0.6, rv: 0.6 });
    },
    /* ---- Ergaenzungen: Flughafen-Durchsage, Erfolge, BjoerN Prime, Gast-Elite ---- */
    chime: function () { // Flughafen-"Ding-Dong" (drei weiche Glockentoene)
      if (!thr('chime', 1500)) return; var t = ctx.currentTime, nn = [76, 72, 67];
      for (var i = 0; i < nn.length; i++) {
        var t0 = t + i * 0.42, f0 = mf(nn[i]);
        voice({ type: 'sine', f: f0, a: 0.006, d: 1.3, v: 0.13, t: t0, rv: 0.5 });
        voice({ type: 'sine', f: f0 * 2.01, a: 0.004, d: 0.5, v: 0.035, t: t0, rv: 0.5 });
        voice({ type: 'triangle', f: f0 * 3.0, a: 0.002, d: 0.18, v: 0.015, t: t0 });
      }
    },
    achieve: function () { // Erfolg freigeschaltet: Muenz-Klimpern + Fanfare
      if (!thr('ach', 400)) return; var t = ctx.currentTime;
      arp([83, 88], t, 0.07, 'square', 0.06, 0.12, 0.3);
      arp([79, 83, 86, 91, 95], t + 0.16, 0.055, 'square', 0.05, 0.2, 0.45);
      metal(t + 0.16, 2100, 0.05, 0.7, 0.6);
      voice({ type: 'triangle', f: mf(91), a: 0.004, d: 0.8, v: 0.06, t: t + 0.45, rv: 0.6 });
    },
    radar: function () { // Radar-Ping (Sweep startet)
      if (!thr('radar', 300)) return; var t = ctx.currentTime;
      voice({ type: 'sine', f: 1320, f2: 1250, a: 0.002, d: 0.5, v: 0.12, t: t, rv: 0.8 });
      voice({ type: 'sine', f: 660, f2: 640, a: 0.002, d: 0.35, v: 0.06, t: t + 0.02, rv: 0.6 });
      voice({ type: 'sawtooth', f: 90, f2: 140, g: 0.6, ft: 'lowpass', ff: 500, a: 0.1, d: 0.5, v: 0.08, t: t, out: crunch });
    },
    runway: function () { // Landebahn-Warnpiepen
      if (!thr('runway', 250)) return; var t = ctx.currentTime;
      for (var k = 0; k < 3; k++) voice({ type: 'square', f: 1180, ft: 'lowpass', ff: 3000, a: 0.002, d: 0.07, v: 0.06, t: t + k * 0.16 });
    },
    elite: function () { // Gast-Elite landet: kurze Goldfanfare
      if (!thr('elite', 500)) return; var t = ctx.currentTime;
      arp([72, 76, 79, 84], t, 0.07, 'square', 0.055, 0.2, 0.4);
      metal(t + 0.28, 1600, 0.06, 0.6, 0.5);
      voice({ type: 'sine', f: 110, f2: 50, a: 0.002, d: 0.25, v: 0.4, t: t, out: soft });
    },
    bossVoice: function () { // tiefe, verzerrte Boss-Silben
      if (!thr('bvoice', 160)) return; var t = ctx.currentTime, n = 3 + Math.floor(Math.random() * 3), b = rnd(80, 120);
      for (var k = 0; k < n; k++) {
        var f = b * rnd(0.85, 1.3);
        voice({ type: 'sawtooth', f: f, f2: f * rnd(0.7, 1.1), g: 0.07, ft: 'bandpass', ff: rnd(500, 900), q: 3, a: 0.005, h: 0.03, d: 0.06, v: 0.11, t: t + k * rnd(0.08, 0.11), out: crunch });
      }
    },
    /* ---- Urek (Faustkaempfer) ---- */
    punch: function (n, crit) { // trockener Faust-Treffer (Klatscher + Thud + Knacken); Krit = schwerer Schlag mit Luftdruck-Wumm
      n = Math.max(1, +n || 1);
      var tm = ms();
      if (crit && last.pCrit && tm - last.pCrit < 155) crit = false; // gedrosselter Krit -> normaler Treffer
      if (crit) last.pCrit = tm;
      else if (last.punch && tm - last.punch < 98) return;
      last.punch = tm;
      punchAt(ctx.currentTime + 0.002, Math.min(1.2, 0.65 + 0.18 * Math.log(n)), !!crit, rnd(0.92, 1.08));
    },
    goldFist: function () { // Durchschlag: kurzer Luftzug, dann ein schwerer, trockener Faust-Einschlag (kein Metall, kein Hall)
      if (!thr('goldFist', 180)) return; var t = ctx.currentTime, r = rnd(0.94, 1.06), h = t + 0.06;
      jabAt(t, r, 0.22);
      punchAt(h, 0.95, true, r);
      voice({ noise: 1, ft: 'lowpass', ff: 220, ff2: 40, fg: 0.14, a: 0.006, d: 0.16, v: 0.3, t: h + 0.004, out: soft }); // Druckwelle
    },
    jab: function () { // Faust-Leerschlag
      if (!thr('jab', 90)) return; jabAt(ctx.currentTime, rnd(0.9, 1.12), 0.16);
    },
    quake: function () { // Bodenbeben-Stampf: tiefer Schlag, Erdgrollen, Geroell
      if (!thr('quake', 350)) return; var t = ctx.currentTime;
      voice({ noise: 1, ft: 'highpass', ff: 2500, a: 0.0005, d: 0.02, v: 0.25, t: t, rv: 0.6, rb: gateRev });
      voice({ type: 'sine', f: 88, f2: 21, g: 0.5, a: 0.002, d: 1.0, v: 0.85, t: t, out: soft });
      voice({ type: 'sine', f: 44, f2: 19, g: 1.2, a: 0.01, d: 1.4, v: 0.45, t: t });
      voice({ noise: 1, ft: 'lowpass', ff: 1800, ff2: 80, fg: 0.4, a: 0.002, d: 0.5, v: 0.42, t: t, out: crunch, rv: 0.3 });
      voice({ type: 'sawtooth', f: 58, f2: 24, g: 0.7, det: -14, ft: 'lowpass', ff: 1200, ff2: 80, fg: 0.6, q: 3, a: 0.003, d: 0.8, v: 0.38, t: t, out: evil });
      voice({ noise: 1, ft: 'lowpass', ff: 160, q: 1.4, a: 0.05, h: 0.3, d: 0.9, v: 0.45, t: t + 0.02, out: soft, rv: 0.3,
        ffm: function (fp, t0) { for (var s = 0.04; s < 1.2; s += rnd(0.04, 0.1)) fp.setTargetAtTime(rnd(60, 320), t0 + s, 0.03); } });
      for (var k = 0; k < (lowPower ? 5 : 12); k++) // Geroell / Steinchen
        voice({ noise: 1, ft: 'bandpass', ff: rnd(500, 2400), q: rnd(2, 5), a: 0.0006, d: rnd(0.01, 0.03), v: rnd(0.06, 0.14), t: t + 0.08 + Math.pow(Math.random(), 1.5) * 0.8, pan: rnd(-0.8, 0.8) });
    },
    lightning: function () { // Blitz-Kombo-Treffer: Peitschenknall, Zap, kurzes Knistern, Thump
      if (!thr('lightning', 112)) return; var t = ctx.currentTime, p = rnd(-0.4, 0.4);
      snapAt(t, 0.55, p);
      zapAt(t + 0.002, 0.11, p);
      if (!lowPower) arc(t + 0.01, 0.1, 0.02, 500, 4000, p);
      voice({ type: 'sine', f: 150, f2: 44, g: 0.1, a: 0.001, d: 0.17, v: 0.55, t: t, out: hSoft });
    },
    thunder: function () { // Donnerschlag-AoE: Blitz, Explosion, kurzer rollender Donner
      if (!thr('thunderU', 600)) return; var t = ctx.currentTime;
      crackAt(t, 0.85, rnd(-0.2, 0.2));
      zapAt(t + 0.003, 0.11, rnd(-0.6, 0.6));
      voice({ type: 'sine', f: 120, f2: 24, g: 0.5, a: 0.002, d: 0.9, v: 0.8, t: t + 0.01, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 2600, ff2: 90, fg: 0.6, a: 0.003, d: 0.8, v: 0.45, t: t + 0.01, out: crunch, rv: 0.5 });
      voice({ type: 'sine', f: 52, f2: 21, g: 0.9, a: 0.01, d: 1.1, v: 0.5, t: t + 0.01 });
      rumble(t + 0.1, 1.6, 0.42);
    },
    gravity: function () { // Gravitations-Sog: tiefes Ziehen, Rauschen wird ins Zentrum gesaugt, Tonhoehe sackt ab (Warp)
      if (!thr('gravity', 450)) return; var t = ctx.currentTime, D = 0.9;
      voice({ noise: 1, ft: 'bandpass', ff: 2600, ff2: 140, fg: D, q: 2.2, a: D * 0.75, d: D * 0.25, v: 0.3, t: t, rv: 0.6 });
      voice({ noise: 1, ft: 'lowpass', ff: 900, ff2: 90, fg: D, a: D * 0.7, d: D * 0.3, v: 0.35, t: t, out: soft });
      for (var i = -1; i <= 1; i += 2)
        voice({ type: 'sawtooth', f: 220, det: i * 18, ft: 'lowpass', ff: 1800, ff2: 160, fg: D, q: 6, a: 0.15, h: D * 0.45, d: D * 0.45, v: 0.06, t: t, out: evil, rv: 0.3, pan: i * 0.4,
          fm: function (fp, t0) { for (var k = 1; k <= 18; k++) fp.setTargetAtTime(220 * Math.pow(36 / 220, k / 18) * (k % 2 ? 1.06 : 0.94), t0 + k * D / 18, D / 36); } });
      voice({ type: 'sine', f: 110, f2: 27, g: D, a: 0.2, h: D * 0.4, d: D * 0.5, v: 0.6, t: t, out: soft });
      voice({ type: 'triangle', f: 660, f2: 66, g: D, a: 0.05, h: D * 0.4, d: D * 0.5, v: 0.04, t: t, rv: 0.5 });
    },
    gravityCrush: function () { // Zerquetschen: Implosion, knirschendes Zermalmen, tiefer Schlag
      if (!thr('gCrush', 250)) return; var t = ctx.currentTime, h = t + 0.11;
      voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 2400, fg: 0.11, q: 1.5, a: 0.11, d: 0.01, v: 0.22, t: t });
      voice({ noise: 1, ft: 'highpass', ff: 2500, a: 0.0004, d: 0.016, v: 0.3, t: h, rv: 0.5, rb: gateRev });
      voice({ type: 'sine', f: 130, f2: 24, g: 0.35, a: 0.002, d: 0.6, v: 0.85, t: h, out: soft });
      voice({ type: 'sawtooth', f: 88, f2: 27, g: 0.4, det: 12, ft: 'lowpass', ff: 1600, ff2: 100, fg: 0.4, q: 3, a: 0.002, d: 0.5, v: 0.42, t: h, out: evil });
      voice({ noise: 1, ft: 'bandpass', ff: 1200, q: 3, a: 0.003, h: 0.1, d: 0.25, v: 0.22, t: h, out: crunch,
        ffm: function (fp, t0) { for (var s = 0.01; s < 0.35; s += rnd(0.01, 0.025)) fp.setValueAtTime(rnd(250, 3000), t0 + s); } });
      for (var k = 0; k < (lowPower ? 4 : 10); k++)
        voice({ noise: 1, ft: 'bandpass', ff: rnd(300, 1500), q: 3, a: 0.0005, d: rnd(0.01, 0.025), v: rnd(0.12, 0.22), t: h + Math.random() * 0.3, out: crunch });
      voice({ noise: 1, ft: 'lowpass', ff: 1400, ff2: 70, fg: 0.5, a: 0.003, d: 0.5, v: 0.32, t: h, rv: 0.4 });
    },
    fireFistCharge: function () { // Ulti Phase 2: Faust entzuendet sich – Feuer saugt sich an, Fauchen schwillt, tiefes Grollen (~0.7 s)
      if (!thr('ffCharge', 600)) return; var t = ctx.currentTime, D = 0.72;
      voice({ noise: 1, ft: 'bandpass', ff: 250, ff2: 2600, fg: D, q: 1.4, a: D * 0.9, d: 0.08, v: 0.2, t: t, rv: 0.35 });   // Ansaugen
      voice({ noise: 1, ft: 'lowpass', ff: 300, ff2: 1400, fg: D, a: D * 0.8, d: 0.1, v: 0.22, t: t, out: soft });            // Fauchen
      voice({ type: 'sawtooth', f: 41, f2: 82, g: D, ft: 'lowpass', ff: 160, ff2: 700, fg: D, q: 4, a: D * 0.7, d: 0.12, v: 0.14, t: t, out: evil });
      voice({ type: 'sine', f: 38, f2: 58, g: D, a: D * 0.6, h: D * 0.3, d: 0.15, v: 0.42, t: t, out: soft });              // Grollen
      crackle(t + 0.05, D, lowPower ? 10 : 22, 0.1);
      voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.002, d: 0.05, v: 0.12, t: t + 0.04 });                                  // Zuend-Funke
    },
    fireFist: function (stage) { // 0 = Feuerfaust donnert los (Feuerwalze, Brausen), 1 = kolossale Explosion am Ende (tiefer Boom)
      var S = ((+stage) | 0) >= 1 ? 1 : 0;
      if (!thr('ff' + S, 500)) return; var t = ctx.currentTime;
      if (S === 0) {
        var D = 0.75;
        voice({ noise: 1, ft: 'lowpass', ff: 3200, ff2: 260, fg: D, q: 0.9, a: 0.015, h: 0.12, d: D, v: 0.42, t: t, out: crunch, rv: 0.35 }); // brausende Flammenwand
        voice({ noise: 1, ft: 'bandpass', ff: 600, ff2: 180, fg: D, q: 1.2, a: 0.01, h: 0.2, d: D, v: 0.32, t: t, out: soft,
          ffm: function (fp, t0) { for (var s = 0.03; s < D; s += rnd(0.03, 0.07)) fp.setTargetAtTime(rnd(150, 700), t0 + s, 0.03); } }); // Flackern
        voice({ noise: 1, ft: 'bandpass', ff: 900, ff2: 3200, fg: 0.12, q: 1.6, a: 0.06, d: 0.25, v: 0.18, t: t });         // Luftzug
        voice({ type: 'sine', f: 95, f2: 34, g: 0.4, a: 0.003, d: 0.55, v: 0.7, t: t, out: soft });                           // Abstoss-Wumm
        voice({ type: 'sawtooth', f: 62, f2: 31, g: D, det: -10, ft: 'lowpass', ff: 900, ff2: 120, fg: D, q: 2, a: 0.01, d: D, v: 0.2, t: t, out: evil });
        crackle(t + 0.05, D, lowPower ? 12 : 30, 0.12);
        return;
      }
      voice({ noise: 1, ft: 'highpass', ff: 2200, a: 0.0006, d: 0.03, v: 0.3, t: t });                                          // Einschlag-Kante
      boomAt(true, t);
      voice({ type: 'sine', f: 70, f2: 20, g: 1.0, a: 0.004, d: 1.4, v: 0.7, t: t + 0.01, out: soft });                       // tiefer Boom
      voice({ noise: 1, ft: 'lowpass', ff: 1500, ff2: 120, fg: 1.0, a: 0.01, h: 0.15, d: 1.1, v: 0.4, t: t + 0.02, out: crunch, rv: 0.4 }); // Feuerball-Brausen
      crackle(t + 0.1, 1.3, lowPower ? 12 : 30, 0.1);
      rumble(t + 0.12, 1.4, 0.32);
    },
    burnTick: function () { // Verbrennen: leises Zischen/Knistern
      if (!thr('burnT', 260)) return; var t = ctx.currentTime;
      voice({ noise: 1, ft: 'highpass', ff: 2600, a: 0.004, d: 0.06, v: 0.05, t: t });
      crackle(t, 0.1, 3, 0.05);
    },
    lighthouse: function (stage) { // Ulti "Leuchtturm-Sturz": 0 = Riesen-Energiekugel laedt (~1.6 s), 1 = kolossaler Einschlag
      var S = ((+stage) | 0) >= 1 ? 1 : 0;
      if (!thr('lh' + S, 700)) return; var t = ctx.currentTime;
      if (S === 0) {
        var D = 1.6, tk = t + 0.25, gap = 0.3;
        voice({ type: 'sawtooth', f: 45, f2: 360, g: D, ft: 'lowpass', ff: 150, ff2: 4200, fg: D, q: 9, a: D, d: 0.08, v: 0.12, t: t, rv: 0.5 });
        voice({ type: 'sawtooth', f: 67, f2: 540, g: D, det: 12, ft: 'lowpass', ff: 200, ff2: 3000, fg: D, q: 5, a: D, d: 0.08, v: 0.06, t: t, out: evil });
        voice({ noise: 1, ft: 'bandpass', ff: 200, ff2: 9000, fg: D, q: 2.5, a: D, d: 0.05, v: 0.2, t: t, rv: 0.6 });
        voice({ type: 'sine', f: 40, f2: 80, g: D, a: D * 0.8, h: D * 0.2, d: 0.1, v: 0.5, t: t, out: soft });
        choirChord([45, 52, 57, 64], t + 0.1, D - 0.1, 0, 0.3, 0.03, 'a', 1.5);
        for (var k = 0; k < 6; k++) arc(t + k * 0.25, 0.18, 0.01 + k * 0.005, 400 + k * 200, 2500 + k * 600, rnd(-0.7, 0.7));
        buzz(t + 0.3, D - 0.3, 0.1, 0.028, 100);
        while (tk < t + D) { // Leuchtturm-Puls beschleunigt
          voice({ type: 'sine', f: mf(88), a: 0.002, d: 0.25, v: 0.03, t: tk, rv: 0.6 });
          voice({ type: 'sine', f: mf(88) * 2.76, a: 0.001, d: 0.1, v: 0.008, t: tk, rv: 0.6 });
          tk += gap; gap = Math.max(0.06, gap * 0.75);
        }
        return;
      }
      crackAt(t, 1, 0);
      boomAt(true, t);
      voice({ type: 'sawtooth', f: 100, f2: 22, g: 1.1, det: -18, ft: 'lowpass', ff: 2200, ff2: 80, fg: 1.0, q: 4, a: 0.003, d: 1.4, v: 0.45, t: t, out: evil });
      voice({ type: 'sawtooth', f: 75, f2: 20, g: 1.3, det: 21, ft: 'lowpass', ff: 1600, ff2: 70, fg: 1.2, q: 3, a: 0.003, d: 1.6, v: 0.38, t: t, out: evil });
      voice({ type: 'sine', f: 70, f2: 16, g: 2.2, a: 0.01, d: 2.6, v: 0.7, t: t, out: soft });
      voice({ noise: 1, ft: 'lowpass', ff: 6000, ff2: 200, fg: 1.5, a: 0.003, d: 1.8, v: 0.36, t: t, rv: 1.0, rb: cathRev });
      zapAt(t + 0.004, 0.12, -0.5); zapAt(t + 0.03, 0.11, 0.5); zapAt(t + 0.08, 0.09, 0);
      arc(t + 0.05, 0.8, 0.026, 300, 5000, 0);
      buzz(t + 0.1, 0.01, 1.2, 0.03, 95);
      // Nebelhorn des Leuchtturms + rollender Donner
      voice({ type: 'sawtooth', f: mf(33), det: -6, ft: 'lowpass', ff: 600, q: 2, a: 0.08, h: 0.6, d: 1.0, v: 0.05, t: t + 0.05, rv: 0.6 });
      voice({ type: 'sawtooth', f: mf(40), det: 6, ft: 'lowpass', ff: 700, q: 2, a: 0.08, h: 0.6, d: 1.0, v: 0.035, t: t + 0.05, rv: 0.6 });
      rumble(t + 0.15, 2.8, 0.42);
    },
    /* ---- Aura-Stufen: 40 Blitze, 50 Flammen + Blitze, 60/70/... immer gewaltiger ---- */
    auraUp: function (level) {
      if (!thr('auraUp', 900)) return;
      var L = +level || 40, s = L >= 50 ? Math.min(6, 1 + Math.floor((L - 50) / 10)) : 0, t = ctx.currentTime, hT = t + 0.7, gf = 92 - s * 6;
      // Kraft-Schrei schwillt an (tiefer mit jeder Stufe) + Riser
      growl(t, gf, gf * 1.3, 0.35, 0.35 + s * 0.05, 0.6, 0.045 + 0.005 * s, 260, 1600 + s * 300);
      voice({ type: 'sawtooth', f: 55, f2: 440 + s * 110, g: 0.7, ft: 'lowpass', ff: 200, ff2: 3000 + s * 500, fg: 0.7, q: 7, a: 0.7, d: 0.06, v: 0.09, t: t, rv: 0.5 });
      voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 7000, fg: 0.7, q: 2.5, a: 0.7, d: 0.05, v: 0.14, t: t, rv: 0.4 });
      // Ausbruch + Blitze (ab 40)
      voice({ type: 'sine', f: 100, f2: 26 - s, g: 0.5 + 0.1 * s, a: 0.003, d: 0.6 + 0.1 * s, v: 0.65, t: hT, out: soft });
      crackAt(hT, 0.5 + 0.05 * s, rnd(-0.3, 0.3));
      for (var k = 0; k < 3 + s; k++) zapAt(t + 0.1 + Math.random() * 1.0, 0.065 + 0.008 * s, rnd(-0.8, 0.8));
      arc(t + 0.15, 0.9, 0.014 + 0.002 * s, 400, 4500, -0.45);
      arc(t + 0.25, 0.9, 0.014 + 0.002 * s, 400, 4500, 0.45);
      if (s < 1) return;
      // ab 50: Flammen – brausendes, flackerndes Feuer + Knistern
      voice({ noise: 1, ft: 'lowpass', ff: 300, q: 1.5, a: 0.25, h: 0.5, d: 0.8, v: 0.26, t: t + 0.1, out: crunch, rv: 0.4,
        ffm: function (fp, t0) { for (var j = 1; j * 0.07 < 1.5; j++) fp.setTargetAtTime(rnd(250, 1300) + j * 40, t0 + j * 0.07, 0.03); } });
      voice({ noise: 1, ft: 'bandpass', ff: 600, ff2: 2400, fg: 1.0, q: 0.8, a: 0.3, h: 0.4, d: 0.7, v: 0.13, t: t + 0.1, rv: 0.4 });
      crackle(t + 0.2, 1.4, 30 + 6 * s, 0.12);
      if (s < 2) return;
      // ab 60: Donner, dunkler Machtakkord, Chor – mit jeder Stufe dichter und tiefer
      rumble(hT + 0.05, Math.min(3, 1.4 + 0.3 * s), Math.min(0.45, 0.24 + 0.04 * s));
      choirChord([38, 45, 50, 57], hT, 0.05, 0.3 + 0.05 * s, 1.4, 0.025 + 0.003 * s, 'a');
      var pw = [26, 33, 38];
      for (var j = 0; j < pw.length; j++)
        voice({ type: 'sawtooth', f: mf(pw[j]), det: (j % 2 ? 14 : -14), ft: 'lowpass', ff: 1400, ff2: 250, fg: 0.9, q: 3, a: 0.005, h: 0.2, d: 0.8, v: 0.06 + 0.008 * s, t: hT, out: evil });
      if (s >= 3) bellAt(hT + 0.02, mf(33), 0.04 + 0.005 * s, 2.8, cathRev, 0.8);
      if (s >= 4) { crackAt(hT + 0.35, 0.7, rnd(-0.6, 0.6)); voice({ type: 'sine', f: 60, f2: 16, g: 1.8, a: 0.01, d: 2.0, v: 0.45, t: hT, out: soft }); }
      if (s >= 5) { angelChoir([62, 69, 74, 78], hT + 0.05, 0.2, 0.5, 2.0, 0.016, 'e'); thunder(hT + 0.4, 2.0, 0.3, cathRev); }
    },
    /* ---- Kyra (Kampfhammer) – nur stumpfe Schlaege, kein Metall-Klingen ---- */
    hammerSwing: function () { // schweres, tiefes Wuschen des Hammers
      if (!thr('hSwing', 120)) return; var t = ctx.currentTime, r = rnd(0.9, 1.1);
      voice({ noise: 1, ft: 'bandpass', ff: 220 * r, q: 1.1, a: 0.09, d: 0.13, v: 0.17, t: t,
        ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(720 * r, t0 + 0.1); fp.exponentialRampToValueAtTime(190 * r, t0 + 0.22); } });
      voice({ noise: 1, ft: 'lowpass', ff: 420 * r, a: 0.07, d: 0.12, v: 0.12, t: t, out: soft });
      voice({ type: 'sine', f: 72 * r, f2: 48, g: 0.2, a: 0.06, d: 0.14, v: 0.1, t: t, out: soft });
    },
    hammerHit: function (n, crit) { // dumpfer Hammer-Einschlag: tiefer Thud + Knirschen + kurzes Geroell
      n = Math.max(1, +n || 1);
      var tm = ms();
      if (crit && last.hCrit && tm - last.hCrit < 170) crit = false;
      if (crit) last.hCrit = tm;
      else if (last.hHit && tm - last.hHit < 110) return;
      last.hHit = tm;
      var t = ctx.currentTime + 0.002, w = Math.min(1.15, 0.62 + 0.16 * Math.log(n)), r = rnd(0.92, 1.08);
      voice({ type: 'sine', f: 118 * r, f2: 38, g: 0.07, a: 0.0015, d: crit ? 0.2 : 0.14, v: 0.62 * w, t: t, out: hSoft });
      voice({ noise: 1, ft: 'lowpass', ff: 520 * r, ff2: 90, fg: 0.07, q: 0.6, a: 0.002, d: crit ? 0.16 : 0.11, v: 0.5 * w, t: t, out: hSoft });
      voice({ noise: 1, ft: 'bandpass', ff: 900 * r, q: 0.7, a: 0.0006, d: 0.02, v: 0.2 * w, t: t + 0.003, out: hCrunch });
      if (!lowPower) for (var k = 0; k < (crit ? 5 : 3); k++) // kleine Brocken
        voice({ noise: 1, ft: 'bandpass', ff: rnd(1300, 3200), q: rnd(2, 4), a: 0.0005, d: rnd(0.006, 0.016), v: rnd(0.04, 0.08) * w, t: t + 0.03 + Math.random() * 0.14, pan: rnd(-0.6, 0.6) });
      if (!crit) return;
      voice({ type: 'sine', f: 74 * r, f2: 28, g: 0.16, a: 0.003, d: 0.24, v: 0.5 * w, t: t + 0.004, out: hSoft });
      voice({ noise: 1, ft: 'lowpass', ff: 260, ff2: 45, fg: 0.15, a: 0.006, d: 0.18, v: 0.34 * w, t: t + 0.004, out: hSoft });
    },
    hammerThrow: function () { // rotierender Hammer: pulsierendes Wusch-Wusch
      if (!thr('hThrow', 260)) return; var t = ctx.currentTime, D = 0.5;
      voice({ noise: 1, ft: 'bandpass', ff: 300, q: 1.4, a: 0.04, h: D * 0.6, d: D * 0.4, v: 0.15, t: t,
        ffm: function (fp, t0) { for (var k = 0; k * 0.07 < D; k++) { fp.setTargetAtTime(900, t0 + k * 0.07, 0.012); fp.setTargetAtTime(260, t0 + k * 0.07 + 0.035, 0.012); } } });
      voice({ type: 'sine', f: 64, f2: 52, g: D, a: 0.05, h: D * 0.5, d: D * 0.4, v: 0.1, t: t, out: soft });
    },
    karateKick: function () { // Runde 12: haerter – langer scharfer Luftzug ins Ziel, Peitschen-Knall, tiefer Sub-Boom, Druckwelle + Geroell
      if (!thr('kKick', 400)) return; var t = ctx.currentTime, h = t + 0.1;
      voice({ noise: 1, ft: 'bandpass', ff: 700, ff2: 6400, fg: 0.1, q: 1.6, a: 0.09, d: 0.03, v: 0.32, t: t });            // Whoosh (steigt in den Treffer)
      voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.06, d: 0.02, v: 0.12, t: t + 0.03, pan: 0.3 });
      voice({ noise: 1, ft: 'highpass', ff: 1500, a: 0.0003, d: 0.016, v: 0.36, t: h });                                    // Peitschen-Knall
      voice({ type: 'square', f: 2200, f2: 300, g: 0.03, a: 0.0005, d: 0.04, v: 0.08, t: h, out: crunch });
      voice({ type: 'sine', f: 170, f2: 30, g: 0.3, a: 0.002, d: 0.6, v: 0.95, t: h, out: soft });                           // Wumm
      voice({ type: 'sine', f: 62, f2: 24, g: 1.0, a: 0.004, h: 0.1, d: 1.2, v: 0.6, t: h + 0.005 });                         // tiefer Sub-Boom
      voice({ type: 'triangle', f: 95, f2: 36, g: 0.25, a: 0.002, d: 0.35, v: 0.45, t: h, out: crunch });
      voice({ noise: 1, ft: 'lowpass', ff: 2200, ff2: 60, fg: 0.45, a: 0.002, d: 0.5, v: 0.5, t: h, out: crunch });
      voice({ noise: 1, ft: 'lowpass', ff: 340, ff2: 60, fg: 0.8, q: 0.8, a: 0.05, h: 0.14, d: 0.8, v: 0.38, t: h + 0.01, out: soft, rv: 0.35 }); // Druckwelle
      if (!lowPower) { crackAt(h + 0.02, 0.45, 0); rumble(h + 0.05, 1.3, 0.3); }
      for (var k = 0; k < (lowPower ? 4 : 12); k++)
        voice({ noise: 1, ft: 'bandpass', ff: rnd(500, 2600), q: rnd(2, 5), a: 0.0006, d: rnd(0.01, 0.03), v: rnd(0.05, 0.12), t: h + 0.08 + Math.pow(Math.random(), 1.4) * 0.7, pan: rnd(-0.8, 0.8) });
    },
    kyraUlt: function (stage) { // Ulti "Kyra's Karatekick": 0 = Ausholen + Wurf, 1 = Hammer schlaegt ein (Strom-Knall), 2 = Beat vor dem Tritt ("KIAI!"-Stinger)
      var S = Math.max(0, Math.min(2, (+stage) | 0));
      if (!thr('ky' + S, 600)) return; var t = ctx.currentTime;
      if (S === 0) {
        voice({ type: 'sawtooth', f: 55, f2: 220, g: 0.45, ft: 'lowpass', ff: 200, ff2: 2200, fg: 0.45, q: 6, a: 0.45, d: 0.06, v: 0.07, t: t, rv: 0.4 });
        voice({ noise: 1, ft: 'bandpass', ff: 300, ff2: 4000, fg: 0.45, q: 2, a: 0.45, d: 0.05, v: 0.12, t: t, rv: 0.3 });
        voice({ type: 'sine', f: 45, f2: 70, g: 0.45, a: 0.3, h: 0.1, d: 0.1, v: 0.3, t: t, out: soft });
        for (var k = 0; k < 3; k++) zapAt(t + 0.1 + k * 0.11, 0.05, rnd(-0.6, 0.6));
      } else if (S === 1) {
        crackAt(t, 0.5, rnd(-0.2, 0.2));
        voice({ type: 'sine', f: 120, f2: 30, g: 0.3, a: 0.002, d: 0.5, v: 0.7, t: t, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 1400, ff2: 70, fg: 0.35, a: 0.002, d: 0.4, v: 0.36, t: t, out: crunch });
      } else { // Taiko-Schlag + kurzer Kiai-Schrei (Formant-Saegezahn) + Spannungs-Riser in den Tritt
        voice({ type: 'sine', f: 110, f2: 52, g: 0.12, a: 0.002, d: 0.32, v: 0.6, t: t, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 700, ff2: 120, fg: 0.1, a: 0.001, d: 0.12, v: 0.3, t: t, out: soft });
        voice({ type: 'sawtooth', f: 330, f2: 470, g: 0.14, ft: 'bandpass', ff: 900, q: 4, a: 0.01, h: 0.08, d: 0.12, v: 0.12, t: t + 0.06 });
        voice({ type: 'sawtooth', f: 332, f2: 474, g: 0.14, ft: 'bandpass', ff: 2400, q: 6, a: 0.01, h: 0.08, d: 0.1, v: 0.06, t: t + 0.06 });
        voice({ noise: 1, ft: 'bandpass', ff: 400, ff2: 5000, fg: 0.5, q: 2.5, a: 0.45, d: 0.04, v: 0.14, t: t + 0.05, rv: 0.3 });
        voice({ type: 'sawtooth', f: 70, f2: 280, g: 0.5, ft: 'lowpass', ff: 300, ff2: 2600, fg: 0.5, q: 5, a: 0.48, d: 0.04, v: 0.06, t: t + 0.05 });
      }
    },
    /* ---- Map-Stinger ---- */
    spotlight: function () { // Buehnen-Spot: schwerer Schalter-Klonk, Lampe summt hoch, Glitzer
      if (!thr('spot', 500)) return; var t = ctx.currentTime;
      voice({ type: 'square', f: 900, f2: 200, g: 0.02, a: 0.0006, d: 0.03, v: 0.08, t: t, out: crunch });
      voice({ noise: 1, ft: 'bandpass', ff: 1800, q: 2, a: 0.0006, d: 0.04, v: 0.25, t: t });
      voice({ type: 'sine', f: 120, f2: 45, g: 0.15, a: 0.002, d: 0.3, v: 0.5, t: t, out: soft, rv: 0.3 });
      metal(t + 0.002, 520, 0.035, 0.5, 0.5);
      voice({ type: 'sawtooth', f: 100, ft: 'bandpass', ff: 400, ff2: 1600, fg: 0.6, q: 4, a: 0.08, h: 0.3, d: 0.5, v: 0.035, t: t + 0.03, rv: 0.3 });
      voice({ type: 'sine', f: mf(79), f2: mf(91), g: 0.5, a: 0.4, d: 0.6, v: 0.03, t: t + 0.05, rv: 0.7 });
      arp([84, 88, 91, 96], t + 0.25, 0.05, 'triangle', 0.035, 0.45, 0.7);
      voice({ noise: 1, ft: 'highpass', ff: 7000, a: 0.3, d: 0.5, v: 0.05, t: t + 0.05, rv: 0.6 });
    },
    roulette: function () { // Rouletterad: Kugel klackert immer langsamer, faellt ins Fach -> Ding
      if (!thr('roulette', 1500)) return; var t = ctx.currentTime, tk = t, gap = 0.035;
      voice({ noise: 1, ft: 'bandpass', ff: 1400, ff2: 400, fg: 2.0, q: 3, a: 0.05, h: 0.8, d: 1.2, v: 0.05, t: t });
      for (var k = 0; k < 30 && tk - t < 2.0; k++) {
        var f = rnd(2600, 3200);
        voice({ type: 'square', f: f, f2: f * 0.6, g: 0.012, a: 0.0005, d: 0.014, v: 0.06, t: tk });
        voice({ noise: 1, ft: 'bandpass', ff: rnd(3500, 5000), q: 4, a: 0.0004, d: 0.012, v: 0.18, t: tk });
        tk += gap; gap *= 1.11;
      }
      for (var b = 0; b < 2; b++) { // Kugel huepft ins Fach
        voice({ noise: 1, ft: 'bandpass', ff: 1800, q: 3, a: 0.0005, d: 0.02, v: 0.18 * (1 - b * 0.4), t: tk + b * 0.09 });
        voice({ type: 'sine', f: 700, f2: 420, a: 0.0008, d: 0.03, v: 0.08 * (1 - b * 0.4), t: tk + b * 0.09 });
      }
      var d = tk + 0.16, f0 = mf(88);
      voice({ type: 'sine', f: f0, a: 0.002, d: 1.2, v: 0.17, t: d, rv: 0.5 });
      voice({ type: 'sine', f: f0 * 2.76, a: 0.001, d: 0.5, v: 0.05, t: d, rv: 0.5 });
      voice({ type: 'sine', f: f0 * 5.4, a: 0.001, d: 0.2, v: 0.012, t: d });
      voice({ type: 'triangle', f: f0 * 0.5, a: 0.003, d: 0.6, v: 0.03, t: d });
      arp([79, 83, 86, 91], d + 0.08, 0.06, 'square', 0.035, 0.25, 0.4);
    },
    checkpoint: function () { // Belohnungs-Glocke (Plattenteller erreicht)
      if (!thr('checkpoint', 300)) return; var t = ctx.currentTime, f0 = mf(96);
      voice({ type: 'sine', f: 160, f2: 60, g: 0.12, a: 0.002, d: 0.18, v: 0.35, t: t, out: soft });
      arp([84, 88, 91, 96], t, 0.055, 'square', 0.045, 0.18, 0.4);
      voice({ type: 'sine', f: f0, a: 0.002, d: 1.0, v: 0.08, t: t + 0.22, rv: 0.6 });
      voice({ type: 'sine', f: f0 * 2.76, a: 0.001, d: 0.4, v: 0.02, t: t + 0.22, rv: 0.6 });
      voice({ type: 'sine', f: f0 * 0.5, a: 0.002, d: 0.8, v: 0.04, t: t + 0.22, rv: 0.6 });
      arp([100, 103, 108], t + 0.3, 0.06, 'triangle', 0.028, 0.4, 0.7);
      voice({ noise: 1, ft: 'highpass', ff: 7500, a: 0.05, d: 0.35, v: 0.05, t: t + 0.2, rv: 0.6 });
    },
    disco: function () { // kurzer Funk-Stinger: Kick/Clap/Hats, Oktav-Bass, Wah-Chops, Blech-Stoss + Crash
      if (!thr('disco', 1200)) return; var t = ctx.currentTime, B = 60 / 118 / 4;
      var BL = [40, 52, 50, 52, 43, 45, 47, 52], i, ts;
      for (i = 0; i < 8; i++) {
        ts = t + i * B;
        if (i % 4 === 0) { voice({ type: 'sine', f: 150, f2: 45, g: 0.08, a: 0.001, d: 0.25, v: 0.55, t: ts, out: soft }); voice({ noise: 1, ft: 'highpass', ff: 3000, a: 0.0005, d: 0.01, v: 0.08, t: ts }); }
        if (i === 4) for (var c = 0; c < 3; c++) voice({ noise: 1, ft: 'bandpass', ff: 1300, q: 1, a: 0.0008, d: c < 2 ? 0.012 : 0.14, v: 0.22, t: ts + c * 0.011, rv: 0.3 });
        voice({ noise: 1, ft: 'highpass', ff: 8000, a: 0.0008, d: i % 4 === 2 ? 0.12 : 0.025, v: i % 4 === 2 ? 0.06 : 0.025, t: ts });
        voice({ type: 'sawtooth', f: mf(BL[i]), ft: 'lowpass', ff: 1100, ff2: 220, fg: B * 0.8, q: 6, a: 0.002, d: B * 0.85, v: 0.09, t: ts });
        voice({ type: 'sine', f: mf(BL[i] - (BL[i] >= 50 ? 12 : 0)), a: 0.002, d: B * 0.85, v: 0.13, t: ts });
        if (i % 2 === 1) for (var n = 0, CH = [64, 67, 71]; n < CH.length; n++)
          voice({ type: 'sawtooth', f: mf(CH[n]), ft: 'bandpass', ff: 500, ff2: 2600, fg: 0.07, q: 6, a: 0.002, d: 0.08, v: 0.03, t: ts });
      }
      ts = t + 8 * B;
      voice({ type: 'sine', f: 150, f2: 40, g: 0.1, a: 0.001, d: 0.35, v: 0.6, t: ts, out: soft });
      voice({ type: 'sine', f: mf(28), a: 0.003, d: 0.5, v: 0.14, t: ts });
      for (var s2 = 0, ST = [64, 68, 71, 76]; s2 < ST.length; s2++)
        voice({ type: 'sawtooth', f: mf(ST[s2]), det: (s2 % 2 ? 10 : -10), ft: 'lowpass', ff: 3200, ff2: 1100, fg: 0.4, q: 1.5, a: 0.01, h: 0.15, d: 0.35, v: 0.032, t: ts, rv: 0.4 });
      voice({ noise: 1, ft: 'highpass', ff: 5000, a: 0.002, d: 0.7, v: 0.09, t: ts, rv: 0.4 });
      voice({ type: 'square', f: 1800, f2: 300, g: 0.2, ft: 'lowpass', ff: 3000, a: 0.002, d: 0.22, v: 0.025, t: ts + 0.05, rv: 0.3 });
    },
    /* ---- Runde 14: aktive Faehigkeiten (Q / Leertaste) + Ulti-Haupttreffer ---- */
    dash: function () { // Neon-Dash: kurzer, trockener Luftstoss + leiser Elektro-Zipp (nicht laut, wird oft benutzt)
      if (!thr('dash', 120)) return; var t = ctx.currentTime, r = rnd(0.94, 1.06);
      voice({ noise: 1, ft: 'bandpass', ff: 900 * r, ff2: 3200 * r, fg: 0.06, q: 1.4, a: 0.012, d: 0.1, v: 0.2, t: t });
      voice({ noise: 1, ft: 'lowpass', ff: 500, ff2: 160, fg: 0.08, a: 0.004, d: 0.09, v: 0.16, t: t, out: soft });
      voice({ type: 'sawtooth', f: 420 * r, f2: 1500 * r, g: 0.07, ft: 'lowpass', ff: 2600, q: 3, a: 0.004, d: 0.07, v: 0.035, t: t + 0.01 });
    },
    iaido: function (stage) { // Apu Q: 0 = Klinge wird eingesteckt (Klick + Spannung), 1 = blitzschneller Schnitt, 2 = verzoegerter Nachschnitt (tief, wuchtig)
      var S = Math.max(0, Math.min(2, (+stage) | 0)); if (!thr('iai' + S, 120)) return; var t = ctx.currentTime;
      if (S === 0) {
        voice({ type: 'square', f: 1700, f2: 900, g: 0.01, a: 0.0005, d: 0.02, v: 0.06, t: t, out: crunch }); // Tsuba-Klick
        steel(t + 0.01, rnd(2200, 2500), 0.025, 0.25, 0.3);
        voice({ noise: 1, ft: 'bandpass', ff: 600, ff2: 2400, fg: 0.13, q: 3, a: 0.12, d: 0.03, v: 0.07, t: t });
      } else if (S === 1) {
        swish(t, { r: rnd(0.95, 1.08), lo: 700, pk: 6800, end: 1600, dur: 0.09, pkAt: 0.3, q: 5, v: 0.32, rv: 0.2 });
        steel(t + 0.006, rnd(2900, 3400), 0.04, 0.45, 0.45);
      } else {
        shingAt(t);
        voice({ type: 'sine', f: 120, f2: 34, g: 0.22, a: 0.002, d: 0.42, v: 0.55, t: t + 0.01, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 1600, ff2: 90, fg: 0.25, a: 0.002, d: 0.3, v: 0.26, t: t + 0.01, out: crunch });
      }
    },
    urekSkill: function (stage) { // Urek Q „Bruchpunkt": 0 = Ausholen (tiefes Ansaugen), 1 = Faust in den Boden (verzerrter Bass-Einschlag), 2 = nachhallender Energiering
      var S = (+stage) | 0; if (!thr('uq' + S, 150)) return; var t = ctx.currentTime;
      if (S === 0) {
        voice({ type: 'sawtooth', f: 40, f2: 78, g: 0.22, det: 9, ft: 'lowpass', ff: 160, ff2: 700, fg: 0.22, q: 4, a: 0.18, d: 0.05, v: 0.2, t: t, out: evil }); // tiefes Ansaugen
        voice({ type: 'sine', f: 48, f2: 70, g: 0.22, a: 0.16, d: 0.08, v: 0.35, t: t, out: soft });
        voice({ noise: 1, ft: 'bandpass', ff: 180, ff2: 1200, fg: 0.22, q: 3, a: 0.2, d: 0.03, v: 0.08, t: t });
        return;
      }
      if (S === 2) { // Energiering: dunkles, wanderndes Wummern + leiser Phaser-Schimmer
        voice({ type: 'sine', f: 62, f2: 34, g: 0.5, a: 0.01, d: 0.6, v: 0.4, t: t, out: soft });
        voice({ type: 'sawtooth', f: 110, f2: 55, g: 0.5, det: 14, ft: 'bandpass', ff: 420, ff2: 160, fg: 0.5, q: 6, a: 0.02, d: 0.5, v: 0.08, t: t, rv: 0.25 });
        if (!lowPower) voice({ type: 'triangle', f: 880, f2: 330, g: 0.4, a: 0.01, d: 0.4, v: 0.025, t: t, rv: 0.4 });
        return;
      }
      voice({ noise: 1, ft: 'highpass', ff: 1400, a: 0.0004, d: 0.03, v: 0.32, t: t });                                     // Knochen-Transient
      voice({ type: 'sine', f: 120, f2: 22, g: 0.45, a: 0.002, h: 0.05, d: 1.1, v: 1.0, t: t, out: soft });                 // Sub-Drop
      voice({ type: 'sawtooth', f: 55, f2: 24, g: 0.7, det: -14, ft: 'lowpass', ff: 1400, ff2: 70, fg: 0.6, q: 3, a: 0.003, d: 0.8, v: 0.4, t: t, out: evil }); // verzerrter Bass
      voice({ type: 'square', f: 41, f2: 27, g: 0.5, det: 11, ft: 'lowpass', ff: 600, ff2: 60, fg: 0.5, a: 0.004, d: 0.6, v: 0.16, t: t, out: crunch });
      voice({ noise: 1, ft: 'lowpass', ff: 2000, ff2: 60, fg: 0.5, q: 0.8, a: 0.002, d: 0.7, v: 0.45, t: t + 0.005, out: crunch }); // Druckwelle/Geroell
      for (var k = 0; k < (lowPower ? 3 : 7); k++)
        voice({ noise: 1, ft: 'bandpass', ff: rnd(300, 1800), q: rnd(2, 5), a: 0.0006, d: rnd(0.012, 0.03), v: rnd(0.04, 0.08), t: t + 0.05 + Math.pow(Math.random(), 1.5) * 0.45, pan: rnd(-0.7, 0.7) });
    },
    kyraSkill: function (stage) { // Kyra Q: 0 = Absprung (Hammer-Wusch), 1 = Landung: Hammer-Smash mit Strom-Knall und Geroell
      var S = (+stage) | 0; if (!thr('kq' + S, 150)) return; var t = ctx.currentTime;
      if (!S) {
        voice({ noise: 1, ft: 'bandpass', ff: 240, q: 1.2, a: 0.08, d: 0.16, v: 0.16, t: t,
          ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(900, t0 + 0.12); fp.exponentialRampToValueAtTime(260, t0 + 0.26); } });
        voice({ type: 'sine', f: 60, f2: 90, g: 0.2, a: 0.05, d: 0.15, v: 0.18, t: t, out: soft });
        return;
      }
      voice({ type: 'sine', f: 130, f2: 30, g: 0.28, a: 0.002, d: 0.6, v: 0.85, t: t, out: soft });
      voice({ type: 'sine', f: 52, f2: 22, g: 0.8, a: 0.006, d: 0.9, v: 0.45, t: t });
      voice({ noise: 1, ft: 'lowpass', ff: 1700, ff2: 70, fg: 0.4, a: 0.002, d: 0.45, v: 0.42, t: t, out: crunch });
      zapAt(t + 0.005, 0.1, rnd(-0.3, 0.3));
      for (var k = 0; k < (lowPower ? 3 : 8); k++)
        voice({ noise: 1, ft: 'bandpass', ff: rnd(600, 2600), q: rnd(2, 5), a: 0.0006, d: rnd(0.01, 0.025), v: rnd(0.04, 0.09), t: t + 0.06 + Math.pow(Math.random(), 1.4) * 0.5, pan: rnd(-0.7, 0.7) });
    },
    /* ---- Runde 15: Apu Q „Sturmklinge" (0 Dash-Schnitt, 1 Kreisschnitt, 2 Wirbelsturm, 3 Dash-Treffer, 4 Wirbel-Explosion) ---- */
    sturm: function (stage) {
      var S = Math.max(0, Math.min(4, (+stage) | 0)); if (!thr('stu' + S, 90)) return; var t = ctx.currentTime, r = rnd(0.95, 1.06);
      if (S === 0) { // scharfer Vorwärts-Zisch + Stahl
        swish(t, { r: r, lo: 600, pk: 7200, end: 1500, dur: 0.12, pkAt: 0.28, q: 5, v: 0.36, rv: 0.15 });
        voice({ noise: 1, ft: 'lowpass', ff: 700, ff2: 150, fg: 0.1, a: 0.003, d: 0.12, v: 0.22, t: t, out: soft });
        steel(t + 0.01, rnd(3000, 3500), 0.035, 0.35, 0.35);
      } else if (S === 1) { // Rundum-Wusch (Panorama läuft einmal herum) + doppelter Stahlring
        voice({ noise: 1, ft: 'bandpass', ff: 500 * r, q: 3, a: 0.06, d: 0.2, v: 0.4, t: t, rv: 0.2, pan: -0.8,
          ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(5200 * r, t0 + 0.1); fp.exponentialRampToValueAtTime(900, t0 + 0.26); },
          panm: function (pp, t0) { pp.linearRampToValueAtTime(0.8, t0 + 0.12); pp.linearRampToValueAtTime(-0.4, t0 + 0.26); } });
        steel(t + 0.04, rnd(2600, 2900), 0.035, 0.4, 0.4); steel(t + 0.11, rnd(3300, 3700), 0.03, 0.35, 0.4);
        voice({ type: 'sine', f: 150, f2: 50, g: 0.15, a: 0.003, d: 0.25, v: 0.45, t: t + 0.05, out: soft });
      } else if (S === 2) { // Wirbelsturm: Windheulen (Filter fährt hoch), Grollen, schimmernde Klingen
        voice({ noise: 1, ft: 'bandpass', ff: 260, q: 2.5, a: 0.25, h: 0.9, d: 0.6, v: 0.34, t: t, rv: 0.35,
          ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(1800, t0 + 0.4); for (var k = 1; k < 12; k++) fp.setTargetAtTime(k % 2 ? 1300 : 2200, t0 + 0.4 + k * 0.1, 0.05); fp.setTargetAtTime(400, t0 + 1.6, 0.15); } });
        voice({ noise: 1, ft: 'lowpass', ff: 220, ff2: 120, fg: 1.6, a: 0.12, h: 1, d: 0.5, v: 0.3, t: t, out: soft });
        voice({ type: 'sawtooth', f: 55, f2: 75, g: 1.2, ft: 'lowpass', ff: 300, q: 2, a: 0.1, h: 0.9, d: 0.5, v: 0.08, t: t, out: soft });
        voice({ noise: 1, ft: 'highpass', ff: 6000, a: 0.2, h: 0.8, d: 0.5, v: 0.08, t: t, pan: -0.6, panm: function (pp, t0) { for (var k = 1; k < 10; k++) pp.linearRampToValueAtTime(k % 2 ? 0.6 : -0.6, t0 + k * 0.17); } });
        swish(t, { r: r, lo: 500, pk: 5600, end: 1300, dur: 0.14, pkAt: 0.35, q: 4.5, v: 0.36, rv: 0.25 });
        if (!lowPower) for (var i = 0; i < 4; i++) steel(t + 0.25 + i * 0.3, rnd(3400, 4200), 0.012, 0.18, 0.4);
      } else if (S === 3) { // Dash-Treffer: Riss + tiefer Schlag
        shingAt(t);
      } else { // Wirbel-Explosion
        voice({ type: 'sine', f: 110, f2: 32, g: 0.25, a: 0.002, d: 0.5, v: 0.7, t: t, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 2200, ff2: 120, fg: 0.3, a: 0.002, d: 0.4, v: 0.32, t: t, out: crunch });
        swish(t, { r: r, lo: 900, pk: 6200, end: 900, dur: 0.18, pkAt: 0.2, q: 3, v: 0.3, rv: 0.3 });
        steel(t + 0.005, rnd(2400, 2800), 0.04, 0.5, 0.5);
      }
    },
    /* ---- Runde 15: aufgewertete Katana – schnelle 1-2-3-Schnitte (hell, scharf, Tonhoehe steigt je Schnitt) ---- */
    katCut: function (n) {
      var N = Math.max(0, Math.min(2, (+n) | 0)); if (!thr('kc' + N, 40)) return; var t = ctx.currentTime, p = [1, 1.19, 1.5][N], K = 0.6;
      voice({ noise: 1, ft: 'bandpass', ff: 3200 * p, ff2: 9000 * p, fg: 0.03, q: 8, a: 0.001, d: 0.035, v: 0.2 * K, t: t });
      swish(t, { r: p, lo: 900, pk: 6400, end: 2200, dur: N === 2 ? 0.1 : 0.07, pkAt: 0.3, q: 5, v: (N === 2 ? 0.34 : 0.26) * K, rv: 0.06 });
      voice({ type: 'sine', f: 2400 * p, a: 0.0008, d: 0.09, v: 0.03 * K, t: t + 0.004, rv: 0.15 });
      voice({ type: 'sine', f: 3700 * p, a: 0.0008, d: 0.06, v: 0.018 * K, t: t + 0.004 });
      if (N === 2) voice({ type: 'sine', f: 170, f2: 60, g: 0.08, a: 0.002, d: 0.12, v: 0.25 * K, t: t + 0.01, out: soft });
    },
    /* ---- Runde 15: Kyra Q „Eiszeit" (0 Frostwelle, 1 Lava-Welle, 2 Glut & Frost bereit) ---- */
    eiszeit: function (stage) {
      var S = Math.max(0, Math.min(2, (+stage) | 0)); if (!thr('ez' + S, 150)) return; var t = ctx.currentTime, i;
      if (S === 0) { // kristallines Knacken + tiefer, kalter Wind
        voice({ noise: 1, ft: 'bandpass', ff: 180, q: 1.5, a: 0.08, h: 0.3, d: 0.9, v: 0.42, t: t, rv: 0.4,
          ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(650, t0 + 0.35); fp.exponentialRampToValueAtTime(220, t0 + 1.2); } });
        voice({ type: 'sine', f: 70, f2: 40, g: 0.6, a: 0.01, d: 0.6, v: 0.4, t: t, out: soft });
        voice({ noise: 1, ft: 'highpass', ff: 5000, a: 0.002, d: 0.25, v: 0.12, t: t });
        var n = lowPower ? 6 : 14;
        for (i = 0; i < n; i++) { var tt = t + 0.02 + Math.pow(Math.random(), 1.3) * 0.5;
          voice({ noise: 1, ft: 'bandpass', ff: rnd(2500, 7000), q: rnd(6, 14), a: 0.0005, d: rnd(0.008, 0.02), v: rnd(0.08, 0.16), t: tt, pan: rnd(-0.7, 0.7), out: crunch });
          if (i % 3 === 0) voice({ type: 'sine', f: rnd(2600, 4600), a: 0.0008, d: rnd(0.12, 0.3), v: 0.02, t: tt, rv: 0.5 }); }
      } else if (S === 1) { // Lava: Grollen + Zischen
        voice({ type: 'sine', f: 60, f2: 28, g: 0.9, a: 0.02, h: 0.2, d: 0.9, v: 0.75, t: t, out: soft });
        voice({ type: 'sawtooth', f: 48, f2: 34, g: 1, det: -10, ft: 'lowpass', ff: 260, ff2: 90, fg: 1, q: 3, a: 0.03, h: 0.25, d: 0.8, v: 0.22, t: t, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 500, ff2: 80, fg: 1, a: 0.02, h: 0.3, d: 0.8, v: 0.45, t: t, out: crunch });
        voice({ noise: 1, ft: 'highpass', ff: 3000, ff2: 7000, fg: 0.8, a: 0.15, h: 0.25, d: 0.7, v: 0.18, t: t + 0.05, rv: 0.2 }); // Zischen
        for (i = 0; i < (lowPower ? 3 : 7); i++) voice({ noise: 1, ft: 'bandpass', ff: rnd(300, 1200), q: rnd(3, 8), a: 0.002, d: rnd(0.04, 0.09), v: rnd(0.06, 0.12), t: t + 0.1 + Math.random() * 0.7, pan: rnd(-0.6, 0.6) }); // Blubbern
      } else { // bereit: kalter Glockenton + leises Glutknistern
        voice({ type: 'sine', f: 1568, a: 0.002, d: 0.6, v: 0.06, t: t, rv: 0.5 });
        voice({ type: 'sine', f: 2349, a: 0.002, d: 0.5, v: 0.04, t: t + 0.07, rv: 0.5 });
        voice({ type: 'triangle', f: 196, f2: 392, g: 0.2, a: 0.01, d: 0.3, v: 0.08, t: t, out: soft });
        voice({ noise: 1, ft: 'highpass', ff: 4000, a: 0.002, d: 0.2, v: 0.05, t: t + 0.1 });
      }
    },
    /* ---- E-Fähigkeiten: Urek „Handgepäck", Apu „Rabentausch", Kyra „Eiswall" ---- */
    gepaeck: function (stage) { // 0 = Packen, 1 = Schwung (je halbe Drehung), 2 = Wurf, 3 = Einschlag, 4 = Kopfnuss
      var S = Math.max(0, Math.min(4, (+stage) | 0)), k; if (!thr('gp' + S, S === 1 ? 90 : 140)) return; var t = ctx.currentTime, r = rnd(0.93, 1.07);
      if (S === 0) { // Griff: Leder-Klatsch + dumpfer Ruck
        voice({ noise: 1, ft: 'bandpass', ff: 1500 * r, q: 1.4, a: 0.0006, d: 0.05, v: 0.34, t: t, out: crunch });
        voice({ type: 'sine', f: 150 * r, f2: 52, g: 0.12, a: 0.002, d: 0.2, v: 0.6, t: t, out: soft });
        voice({ type: 'sawtooth', f: 62, f2: 96, g: 0.16, ft: 'lowpass', ff: 480, q: 4, a: 0.04, d: 0.12, v: 0.14, t: t + 0.02, out: evil });
      } else if (S === 1) { // schwerer Luftzug, wandert durchs Panorama
        var sd = Math.random() < 0.5 ? -0.6 : 0.6;
        voice({ noise: 1, ft: 'bandpass', ff: 170 * r, q: 1.3, a: 0.07, d: 0.15, v: 0.42, t: t, pan: -sd,
          ffm: function (fp, t0) { fp.exponentialRampToValueAtTime(820 * r, t0 + 0.1); fp.exponentialRampToValueAtTime(200, t0 + 0.24); }, panm: function (pp, t0) { pp.linearRampToValueAtTime(sd, t0 + 0.22); } });
        voice({ type: 'sine', f: 58 * r, f2: 78 * r, g: 0.12, a: 0.05, d: 0.12, v: 0.26, t: t, out: soft });
      } else if (S === 2) { // Wurf
        swish(t, { r: r, lo: 220, pk: 2300, end: 420, dur: 0.24, pkAt: 0.25, q: 1.8, v: 0.55, rv: 0.2 });
        voice({ type: 'sawtooth', f: 130, f2: 48, g: 0.2, det: -12, ft: 'lowpass', ff: 900, ff2: 180, fg: 0.2, q: 3, a: 0.004, d: 0.22, v: 0.26, t: t, out: evil });
        voice({ type: 'sine', f: 120, f2: 44, g: 0.14, a: 0.002, d: 0.22, v: 0.5, t: t, out: soft });
      } else if (S === 3) { // Einschlag: Knall, Sub-Drop, Geröll
        voice({ noise: 1, ft: 'highpass', ff: 1500, a: 0.0004, d: 0.03, v: 0.34, t: t });
        voice({ type: 'sine', f: 135, f2: 25, g: 0.36, a: 0.002, h: 0.04, d: 0.85, v: 0.95, t: t, out: soft });
        voice({ type: 'sawtooth', f: 70, f2: 28, g: 0.5, det: -14, ft: 'lowpass', ff: 1700, ff2: 80, fg: 0.42, q: 3, a: 0.002, d: 0.55, v: 0.36, t: t, out: evil });
        voice({ noise: 1, ft: 'lowpass', ff: 2600, ff2: 80, fg: 0.36, a: 0.002, d: 0.5, v: 0.46, t: t + 0.004, out: crunch });
        for (k = 0; k < (lowPower ? 3 : 7); k++) voice({ noise: 1, ft: 'bandpass', ff: rnd(400, 2200), q: rnd(2, 5), a: 0.0006, d: rnd(0.012, 0.03), v: rnd(0.05, 0.1), t: t + 0.05 + Math.pow(Math.random(), 1.4) * 0.4, pan: rnd(-0.7, 0.7) });
      } else { // Kopfnuss: trockener Knochenknacks, Glocke im Schädel, tiefer Schlag
        voice({ noise: 1, ft: 'bandpass', ff: 2400, q: 1.2, a: 0.0004, d: 0.035, v: 0.6, t: t, out: crunch });
        voice({ type: 'triangle', f: 330, f2: 90, g: 0.05, a: 0.0008, d: 0.12, v: 0.55, t: t, out: crunch });
        voice({ type: 'sine', f: 105, f2: 27, g: 0.3, a: 0.002, h: 0.03, d: 0.7, v: 0.95, t: t, out: soft });
        voice({ type: 'sawtooth', f: 58, f2: 26, g: 0.4, ft: 'lowpass', ff: 1200, ff2: 80, fg: 0.35, q: 3, a: 0.002, d: 0.42, v: 0.32, t: t, out: evil });
        steel(t + 0.01, rnd(620, 720), 0.05, 0.6, 0.4);
      }
    },
    tausch: function (stage) { // 0 = Rabe startet, 1 = krallt sich fest, 2 = Tausch
      var S = Math.max(0, Math.min(2, (+stage) | 0)), k; if (!thr('rt' + S, 120)) return; var t = ctx.currentTime, r = rnd(0.95, 1.06);
      function caw(t0, v) { voice({ type: 'sawtooth', f: rnd(760, 860), f2: rnd(440, 520), g: 0.13, ft: 'bandpass', ff: 1400, q: 5, a: 0.008, d: 0.13, v: v, t: t0, out: crunch, rv: 0.35 }); voice({ noise: 1, ft: 'bandpass', ff: 2100, q: 3, a: 0.004, d: 0.09, v: v * 0.6, t: t0 }); }
      if (S === 0) {
        caw(t, 0.13);
        for (k = 0; k < 4; k++) voice({ noise: 1, ft: 'bandpass', ff: 420 * r + k * 70, q: 1.2, a: 0.012, d: 0.05, v: 0.24 - k * 0.04, t: t + 0.03 + k * 0.075, pan: k * 0.18 }); // Flügelschläge
      } else if (S === 1) {
        voice({ noise: 1, ft: 'highpass', ff: 2600, a: 0.0005, d: 0.035, v: 0.26, t: t, out: crunch });
        steel(t, rnd(2600, 3100), 0.025, 0.2, 0.25); voice({ type: 'sine', f: 190, f2: 60, g: 0.08, a: 0.002, d: 0.14, v: 0.42, t: t, out: soft });
      } else { // rückwärts angesaugt, Riss, zwei Schläge (links und rechts)
        voice({ noise: 1, ft: 'bandpass', ff: 700, ff2: 7200, fg: 0.07, q: 3, a: 0.06, d: 0.02, v: 0.3, t: t });
        swish(t + 0.03, { r: r, lo: 900, pk: 7600, end: 700, dur: 0.17, pkAt: 0.2, q: 4, v: 0.36, rv: 0.35 });
        for (k = 0; k < 2; k++) { var t0 = t + 0.05 + k * 0.07;
          voice({ type: 'sine', f: 130, f2: 32, g: 0.2, a: 0.002, d: 0.42, v: 0.72, t: t0, out: soft });
          voice({ noise: 1, ft: 'lowpass', ff: 2400, ff2: 110, fg: 0.24, a: 0.002, d: 0.3, v: 0.34, t: t0, out: crunch, pan: k ? 0.6 : -0.6 }); zapAt(t0, 0.09, k ? 0.6 : -0.6); }
        steel(t + 0.06, rnd(2500, 2900), 0.04, 0.5, 0.45); caw(t + 0.16, 0.1);
      }
    },
    eiswall: function (stage) { // 0 = Wand wächst, 1 = Schuss abgefangen, 2 = Wand zerspringt
      var S = Math.max(0, Math.min(2, (+stage) | 0)), i, tt; if (!thr('ew' + S, S === 1 ? 70 : 140)) return; var t = ctx.currentTime;
      if (S === 1) { voice({ type: 'sine', f: rnd(2300, 3300), a: 0.0008, d: 0.12, v: 0.05, t: t, rv: 0.3 }); voice({ noise: 1, ft: 'bandpass', ff: 5200, q: 6, a: 0.0005, d: 0.02, v: 0.12, t: t, out: crunch }); return; }
      if (S === 0) {
        voice({ type: 'sine', f: 60, f2: 110, g: 0.22, a: 0.02, d: 0.25, v: 0.5, t: t, out: soft });
        voice({ noise: 1, ft: 'lowpass', ff: 300, ff2: 1500, fg: 0.2, q: 2, a: 0.05, d: 0.2, v: 0.3, t: t, out: crunch });
        for (i = 0; i < (lowPower ? 5 : 11); i++) { tt = t + i * 0.018 + Math.random() * 0.01; voice({ noise: 1, ft: 'bandpass', ff: rnd(2000, 5200) + i * 180, q: rnd(5, 11), a: 0.0005, d: rnd(0.012, 0.03), v: rnd(0.12, 0.2), t: tt, pan: (i % 2 ? 1 : -1) * i * 0.06, out: crunch }); }
        voice({ type: 'sine', f: 128, f2: 46, g: 0.12, a: 0.002, d: 0.24, v: 0.55, t: t + 0.17, out: soft });
        return;
      }
      voice({ noise: 1, ft: 'highpass', ff: 2400, a: 0.0004, d: 0.06, v: 0.42, t: t, out: crunch });
      voice({ type: 'sine', f: 125, f2: 34, g: 0.22, a: 0.002, d: 0.45, v: 0.75, t: t, out: soft });
      voice({ noise: 1, ft: 'bandpass', ff: 3600, ff2: 900, fg: 0.35, q: 0.9, a: 0.002, d: 0.4, v: 0.32, t: t, rv: 0.25 });
      for (i = 0; i < (lowPower ? 7 : 18); i++) { tt = t + 0.01 + Math.pow(Math.random(), 1.6) * 0.5; voice({ type: 'sine', f: rnd(2200, 6200), a: 0.0006, d: rnd(0.05, 0.22), v: rnd(0.02, 0.045), t: tt, pan: rnd(-0.8, 0.8), rv: 0.35 }); if (i % 2) voice({ noise: 1, ft: 'bandpass', ff: rnd(3000, 7500), q: rnd(5, 12), a: 0.0005, d: rnd(0.008, 0.02), v: rnd(0.08, 0.16), t: tt, pan: rnd(-0.8, 0.8), out: crunch }); }
    },
    ultImpact: function (k) { // Ulti-Haupttreffer: sehr tiefer Bass-Schlag (Sub-Drop) + trockener Transient, kein Hall-Brei
      if (!thr('uImp', 250)) return; var t = ctx.currentTime, w = Math.max(1, Math.min(1.6, +k || 1));
      voice({ noise: 1, ft: 'highpass', ff: 1800, a: 0.0004, d: 0.025, v: 0.3, t: t });                                       // Transient
      voice({ type: 'sine', f: 78, f2: 24, g: 0.7, a: 0.003, h: 0.06, d: 1.1 * w, v: 0.95, t: t, out: soft });                 // Sub-Drop
      voice({ type: 'sine', f: 41, f2: 19, g: 1.2, a: 0.01, h: 0.1, d: 1.4 * w, v: 0.6, t: t + 0.01 });                         // Tiefbass
      voice({ type: 'triangle', f: 160, f2: 45, g: 0.12, a: 0.002, d: 0.22, v: 0.4, t: t, out: crunch });                       // Koerper
      voice({ noise: 1, ft: 'lowpass', ff: 420, ff2: 50, fg: 0.6, q: 0.7, a: 0.01, h: 0.08, d: 0.8, v: 0.4, t: t + 0.01, out: soft }); // Druckwelle
    }
  };


  /* ================= VORAB ERZEUGTE SFX (Korean-MMO-Stil) =================
     Eine MP3 mit allen Klängen; window.SFXMAP nennt Start und Länge je Variante. Die Browser verschieben MP3s beim
     Dekodieren unterschiedlich weit -> der Knack bei `mark` s richtet alles aus. Pegel stecken schon in den Klängen. */
  var SM = window.SFXMAP || null, sBuf = null, sOff = 0, sLast = {}, sCh = {};
  function loadSmp() {
    if (!SM || typeof window.fetch !== 'function' || typeof Promise !== 'function') return;
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    fetch(SM.src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (ab) {
        return new Promise(function (res, rej) {
          var c = OC ? new OC(1, 1, 44100) : ctx, p = c.decodeAudioData(ab, res, rej);
          if (p && p.then) p.then(res, rej);
        });
      })
      .then(function (b) {
        var d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.4)), m = 0, at = 0;
        for (var i = 0; i < n; i++) { var x = Math.abs(d[i]); if (x > m) { m = x; at = i; } }
        if (m < 0.1) return; // Marker fehlt -> lieber Synth als versetzte Klänge
        sOff = at / b.sampleRate - SM.mark; sBuf = b;
      }).catch(function () {});
  }
  try { loadSmp(); } catch (e) {}

  /* Klang abspielen. o: v Pegel, r Tempo/Tonhöhe, j Streuung der Tonhöhe, i feste Variante, at Versatz s, p Panorama, ch Gruppe (für cut) */
  function smp(name, o) {
    var L = SM.c[name]; if (!L) return;
    o = o || {};
    var k = o.i != null ? o.i % L.length : Math.floor(Math.random() * L.length);
    if (o.i == null && L.length > 1 && k === sLast[name]) k = (k + 1) % L.length;
    sLast[name] = k;
    var j = o.j == null ? 0.03 : o.j, rate = (o.r || 1) * (1 + (Math.random() * 2 - 1) * j), t = ctx.currentTime + (o.at || 0);
    var s = ctx.createBufferSource(), g = ctx.createGain(), nodes = [s, g], out = g, ev = curEv;
    s.buffer = sBuf; s.playbackRate.value = rate; g.gain.value = (o.v == null ? 1 : o.v) * (BGM || 1);
    s.connect(g);
    if (o.p && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = pc(o.p); g.connect(out); nodes.push(out); }
    out.connect(BGM ? smpBg : o.big ? smpVol : smpLo);
    s.start(t, Math.max(0, L[k][0] + sOff), L[k][1] + 0.01);
    if (o.ch) sCh[o.ch] = { g: g, s: s };
    if (ev) { ev.n++; srcN++; ev.end = Math.max(ev.end, t + L[k][1] / rate); }
    s.onended = function () {
      for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
      srcEnd(ev);
    };
  }
  function cut(ch) { // laufendes Aufladen endet im Einschlag
    var c = sCh[ch]; if (!c) return; sCh[ch] = null;
    try { var t = ctx.currentTime; c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + 0.04); c.s.stop(t + 0.05); } catch (e) {}
  }
  // Musik weicht großen Einschlägen kurz aus: d = Restpegel, h = Haltezeit s
  var duckT = 0;
  function dip(d, h) {
    if (!musDuck) return; var t = ctx.currentTime, g = musDuck.gain;
    if (t < duckT && d > g.value) return;
    duckT = t + h;
    try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(d, t + 0.012); g.setValueAtTime(d, t + 0.012 + h); g.linearRampToValueAtTime(1, t + 0.05 + h * 2); } catch (e) {}
  }
  // Großer Einschlag: Musik und normale Treffer machen kurz Platz, damit der Bass allein steht
  var loT = 0;
  function slam(clip, o, d, h, lo) {
    var g = smpLo.gain, t = ctx.currentTime, w = Math.min(0.32, h); dip(d, h);
    if (!BGM && (t >= loT || lo < g.value)) { // Hintergrund-Waffen verdrängen nichts
      loT = t + w;
      try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(lo, t + 0.008); g.setValueAtTime(lo, t + 0.008 + w); g.linearRampToValueAtTime(1, t + 0.1 + w * 1.6); } catch (e) {}
    }
    o = o || {}; o.big = 1; smp(clip, o);
  }
  function many(n) { return Math.min(1.15, 0.94 + 0.08 * Math.log(Math.max(1, +n || 1))); }
  function stg(a, m) { return Math.max(0, Math.min(m, (+a) | 0)); }
  // Treffer-Familie: normal / kritisch mit eigener Drossel (ms). Ein neuer Treffer löst den alten ab, sonst stapelt sich der Bass zu Matsch
  function strike(id, cr, n, crit, gap) {
    if (crit && thr(id + '!', 165)) { last[id] = ms(); dip(0.72, 0.05); cut('hit'); cut('crit'); smp(cr, { v: many(n), p: rnd(-0.12, 0.12), ch: 'crit' }); }
    else if (thr(id, gap)) { cut('hit'); smp(id, { v: many(n), p: rnd(-0.2, 0.2), ch: 'hit' }); }
  }
  // einfacher Klang: Drossel, Clip, Optionen, Musik-Ausweichen
  function one(clip, gap, o, d, h) { return function () { if (!thr('s:' + clip, gap)) return; if (d) slam(clip, o, d, h, 0.55); else smp(clip, o); }; }
  // Klang mit Stufen: [Clip, Drossel, Optionen, Ausweichpegel, Haltezeit] je Stufe
  function staged(L) { return function (a) { var e = L[stg(a, L.length - 1)]; if (!thr('s:' + e[0], e[1])) return; if (e[5]) cut(e[5]); if (e[3]) slam(e[0], e[2], e[3], e[4], e[3] < 0.55 ? 0.35 : 0.5); else smp(e[0], e[2]); }; }
  var SMP = {
    hit: function (n, c) { strike('hit', 'crit', n, c, 75); },
    daggerHit: function (n, c) { strike('dhit', 'dcrit', n, c, 65); },
    punch: function (n, c) { strike('punch', 'pcrit', n, c, 85); },
    hammerHit: function (n, c) { strike('ham', 'hcrit', n, c, 100); },
    greatHit: function (n) { if (!thr('gHit', 130)) return; dip(0.62, 0.08); cut('crit'); smp('great', { v: many(n), ch: 'crit' }); },
    spellHit: function (n) { if (!thr('spellHit', 110)) return; cut('hit'); smp('spell', { v: many(n), p: rnd(-0.2, 0.2), ch: 'hit' }); },
    light: one('light', 77, { j: 0.08 }), zap: one('zap', 133, { j: 0.12 }), lightning: function () { if (thr('lightning', 112)) smp('light1', { p: rnd(-0.4, 0.4) }); },
    burnTick: one('burn', 260, { j: 0.1 }),
    slash: one('slash', 50, { j: 0.06 }), slashBig: one('sbig', 70), shing: one('shing', 40, { j: 0.08 }), jab: one('jab', 90, { j: 0.08 }),
    katCut: staged([['kat0', 40], ['kat1', 40], ['kat2', 40]]),
    daggerSlash: one('dslash', 60, { j: 0.06 }), hammerSwing: one('hswing', 120, { j: 0.08 }), hammerThrow: one('hthrow', 260), greatSwing: one('gswing', 110),
    dash: one('dash', 120), boom: function (big) { if (!thr(big ? 'boomB' : 'boom', big ? 150 : 130)) return; if (big) dip(0.6, 0.15); smp(big ? 'boomB' : 'boom'); },
    shadowCut: one('scut', 55, { j: 0.08 }), shadowCast: one('scast', 250), hateCross: one('hcross', 120, null, 0.7, 0.08),
    hateRise: staged([['hrise0', 400], ['hrise1', 400, { ch: 'chg' }]]), bladeForest: one('forest', 500, null, 0.55, 0.3),
    rage: one('rage', 180), toxic: one('toxic', 200, { j: 0.1 }), raven: one('raven', 650), bookCast: one('book', 140), bookNova: one('nova', 900, null, 0.6, 0.7),
    holyBlast: one('holy', 900, null, 0.55, 0.7), thunderStrike: one('tstrike', 800, null, 0.6, 0.3), divine: one('divine', 1500, null, 0.5, 1.8),
    goldFist: function () { if (!thr('goldFist', 180)) return; dip(0.7, 0.1); smp('jab', { v: 1.4 }); smp('pcrit', { at: 0.06 }); },
    quake: one('quake', 350, null, 0.65, 0.2), thunder: one('thunder', 600, null, 0.65, 0.25), gravity: one('grav', 450), gravityCrush: one('gcrush', 250, null, 0.7, 0.2),
    fireFistCharge: one('ffc', 600, { ch: 'chg', j: 0 }), fireFist: staged([['ff0', 500, null, 0.65, 0.3, 'chg'], ['ff1', 500, null, 0.45, 0.6]]),
    lighthouse: staged([['lh0', 700, { ch: 'chg', j: 0 }, 0.7, 0.8], ['lh1', 700, null, 0.4, 0.8, 'chg']]),
    kyraUlt: staged([['ky0', 600, { j: 0 }], ['ky1', 600, null, 0.6, 0.2], ['ky2', 600, { ch: 'chg', j: 0 }]]),
    ultLand: one('kyland', 300, { big: 1 }),
    karateKick: function () { if (!thr('kKick', 400)) return; cut('chg'); slam('kick', { j: 0 }, 0.42, 0.5, 0.35); },
    iaido: staged([['iai0', 120], ['iai1', 120], ['iai2', 120, null, 0.58, 0.2]]),
    urekSkill: function (a) { var S = +a | 0; if (S === 0) SMP.uq0(); else if (S === 2) SMP.uq2(); else SMP.uq1(); },
    kyraSkill: staged([['kq0', 150], ['kq1', 150, null, 0.55, 0.25]]),
    sturm: staged([['st0', 90], ['st1', 90], ['st2', 90, { ch: 'sturm' }], ['st3', 90], ['st4', 90, null, 0.55, 0.25, 'sturm']]),
    eiszeit: staged([['ez0', 150, null, 0.6, 0.22], ['ez1', 110, { j: 0.06 }], ['ez2', 150]]),
    urekE: staged([['ue0', 200, null, 0.55, 0.25], ['ue1', 200, { j: 0.04 }], ['ue2', 200, { j: 0 }, 0.42, 0.45, 'chg'], ['ue3', 200, { ch: 'chg', j: 0 }]]),
    urekQ2: staged([['tq0', 200, { j: 0 }], ['tq1', 200, { ch: 'chg', j: 0 }], ['tq2', 200, { j: 0 }, 0.42, 0.55, 'chg']]),
    kyraQ2: staged([['fq0', 200, { ch: 'chg', j: 0 }], ['fq1', 200, null, 0.55, 0.25, 'chg'], ['fq2', 200, { j: 0 }, 0.45, 0.4]]),
    gepaeck: staged([['gp0', 140], ['gp1', 90], ['gp2', 140], ['gp3', 140, null, 0.55, 0.25], ['gp4', 140, null, 0.6, 0.18]]),
    tausch: staged([['rt0', 120], ['rt1', 120], ['rt2', 120, null, 0.55, 0.25]]),
    eiswall: staged([['ew0', 140, null, 0.65, 0.3], ['ew1', 70, { j: 0.1 }], ['ew2', 140, null, 0.55, 0.22]]),
    ultCharge: function (a) { if (!thr('uc', 300)) return; var T = stg(a, 2); dip(0.6, 0.9); smp('uc', { ch: 'chg', j: 0 }); if (T) smp('uc' + T, { ch: 'chg2', j: 0 }); },
    ultBoom: function (a) { if (!thr('ub', 300)) return; var T = stg(a, 2); cut('chg'); cut('chg2'); slam('ub', { j: 0 }, 0.38, 0.8, 0.3); if (T) smp('ub' + T, { j: 0, big: 1 }); },
    ultImpact: function (k) { if (!thr('uImp', 250)) return; slam('uimp', { v: 0.85 + 0.15 * Math.max(0, Math.min(1.6, +k || 1) - 1) }, 0.48, 0.3, 0.4); },
    ultTier: one('utier', 1200, { j: 0 }, 0.45, 1.6), powerUp: function (a) { if (!thr('powerUp', 1000)) return; dip(0.5, +a > 1 ? 1.4 : 0.8); smp(+a > 1 ? 'pow2' : 'pow1', { j: 0 }); },
    auraUp: function (l) { if (!thr('auraUp', 900)) return; dip(0.6, 1); smp(+l >= 60 ? 'aura2' : +l >= 50 ? 'aura1' : 'aura0', { j: 0 }); },
    finisher: function () { if (!thr('fin', 1000)) return; dip(0.5, 1.7); smp('fin', { ch: 'chg', j: 0 }); },
    evolve: function (t) { if (!thr('evo', 900)) return; dip(0.45, t >= 3 ? 2 : 1.5); smp(t >= 3 ? 'evo3' : 'evo2', { j: 0 }); },
    // Belohnung und Menü. gem = XP: bewusst sehr leise und höchstens 3 pro Sekunde
    gem: one('xp', 330, { j: 0 }), perfect: one('perf', 60, { j: 0 }), coin: one('coin', 160, { j: 0.05 }), pickup: one('pickup', 80, { j: 0 }), heal: one('heal', 200, { j: 0 }),
    levelup: one('level', 200, { j: 0 }), click: one('click', 25, { j: 0.02 }), chest: one('chest', 250, { j: 0 }), reroll: one('reroll', 120, { j: 0 }),
    upgrade: function (a) { if (!thr('upg', 120)) return; var T = Math.max(0, Math.min(3, Math.floor(+a || 0))); if (T > 1) dip(0.6, 0.5); smp('up' + T, { j: 0 }); },
    achieve: one('achieve', 400, { j: 0 }), checkpoint: one('check', 300, { j: 0 }), win: one('win', 1000, { j: 0 }, 0.4, 2),
    // Warnung und Welt
    hurt: one('hurt', 150), siren: one('siren', 800, { j: 0 }, 0.55, 1.2), elite: one('elite', 500, { j: 0 }, 0.6, 0.6), voice: one('voice', 70, { j: 0.12 }), bossVoice: one('bvoice', 160, { j: 0.08 }),
    death: one('death', 1000, { j: 0 }, 0.35, 1.5), chime: one('chime', 1500, { j: 0 }), radar: one('radar', 300, { j: 0 }), runway: one('runway', 250, { j: 0 }),
    spotlight: one('spot', 500, { j: 0 }), roulette: one('roul', 1500, { j: 0 }), disco: one('disco', 1200, { j: 0 }, 0.6, 1)
  };
  SMP.uq0 = one('uq0', 150); SMP.uq1 = staged([['uq1', 150, null, 0.55, 0.25]]); SMP.uq2 = one('uq2', 150);

  /* ---------------- Öffentliche API ---------------- */
  /* Treffer-/Dauerfeuer-SFX: niedrige Prioritaet (werden ueber Budget verworfen), Pegel (VK) und Umleitung auf den Treffer-Bus.
     K = Pegelfaktor, H = 1 -> Ausgaenge auf den Treffer-Bus (Bus selbst -28 %, daher dort K hoeher). */
  var SFX_P = {
    hit: { K: 0.67 }, daggerHit: { K: 0.67 }, punch: { K: 0.67, H: 1 }, jab: { K: 0.8 }, greatHit: { K: 1.5, H: 1 },
    light: { K: 1.8, H: 1 }, zap: { K: 1.4, H: 1 }, spellHit: { K: 1.1, H: 1 }, lightning: { K: 1.1, H: 1 },
    greatSwing: { K: 0.8 }, burnTick: { K: 0.8 }, slash: {}, slashBig: {}, daggerSlash: {}, shadowCut: { K: 0.85 }, shadowCast: { K: 0.8 }, gem: {}, bookCast: {}, toxic: {}, rage: {}, voice: {}, bossVoice: {}
  };
  var SFX_HI = { thunderStrike: { K: 0.8 } }; // nicht verwerfbar, nur leiser
  SFX_P.katCut = {}; // Runde 15: 1-2-3-Schnitte (verwerfbar wie slash)
  SFX_P.hammerHit = { K: 0.67, H: 1 }; SFX_P.hammerSwing = { K: 0.8 }; // Kyra: Treffer/Schwung verwerfbar wie Faust-Treffer
  SFX_P.perfect = {}; SFX_P.coin = {};
  // Synth-Ersatz für Klänge, die es früher nicht als eigenen Eintrag gab
  sfx.perfect = sfx.gem; sfx.coin = sfx.gem; sfx.heal = sfx.pickup;
  sfx.urekE = function (a) { var S = stg(a, 3); if (S === 1) sfx.jab(); else if (S === 3) sfx.urekSkill(0); else if (S === 2) sfx.quake(); else sfx.urekSkill(1); };
  sfx.urekQ2 = function (a) { var S = stg(a, 2); if (S === 0) sfx.eiszeit(2); else if (S === 1) sfx.urekSkill(0); else { sfx.urekSkill(1); sfx.quake(); } };
  sfx.ultLand = function () { sfx.hammerHit(4, true); };
  sfx.kyraQ2 = function (a) { var S = stg(a, 2); if (S === 0) sfx.kyraSkill(0); else if (S === 1) sfx.eiszeit(0); else { sfx.eiszeit(1); sfx.boom(true); } };
  var AUD = { sfx: {} };
  Object.keys(sfx).forEach(function (k) {
    var lo = SFX_P[k], pp = lo || SFX_HI[k] || null;
    AUD.sfx[k] = function (a, b) {
      if (!ctx) return;
      evSweep();
      if (lo && (evN >= maxEv() || srcN >= maxSrc())) return; // ueber Budget: niedrig priorisierte SFX verwerfen
      var ev = { n: 0, on: false, end: 0, dead: false };
      curEv = ev; VK = (pp && pp.K ? pp.K : 1) * (BGM || 1); RED = pp && pp.H ? toHit : null;
      try { (sBuf && SMP[k] ? SMP : sfx)[k](a, b); } catch (e) {}
      curEv = null; VK = 1; RED = null;
      if (ev.n > 0) { ev.on = true; evN++; evL.push(ev); }
    };
  });

  // Hintergrund-Waffen-SFX: gleicher Klang, Pegel × k (0..1), Ausgang über den Tiefpass-Bus (Charakter-Waffen bleiben vorn)
  AUD.sfxBg = function (k, n, a, b) {
    var f = AUD.sfx[n]; if (typeof f !== 'function' || !ctx) return;
    var k0 = Math.max(0.05, Math.min(1, +k || 1));
    BGM = k0;
    try { f(a, b); } catch (e) {}
    BGM = 0;
  };

  AUD.init = function () {
    try {
      if (!ctx) {
        if (!AC) return;
        ctx = new AC();
        build();
        routed = canRoute();
        timer = setInterval(tick, 25);
        if (!routed) elTimer = setInterval(elVol, 50);
        apply();
        unlock();
      } else {
        if (active && active.kind === 'el' && active.el && active.el.paused && active.tgt > 0) playEl(active);
        if (!routed) unlock();
      }
      if (ctx.state === 'suspended' && ctx.resume) { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
    } catch (e) {}
  };

  // Mobil: weniger gleichzeitige SFX, weniger Schichten, kein Oversampling der Verzerrer
  AUD.setLowPower = function (on) {
    lowPower = !!on;
    try { applyLP(); } catch (e) {}
  };
  // Diagnose (nur lesend): SFX-Budget
  AUD.sfxState = function () { return { events: evN, sources: srcN, samples: !!sBuf, offset: sOff, maxEvents: maxEv(), maxSources: maxSrc(), lowPower: lowPower }; };

  AUD.setVol = function (m, s) {
    volM = clamp(m); volS = clamp(s);
    applyVol();
  };

  AUD.music = function (m) {
    if (m !== 'menu' && m !== 'game' && m !== 'boss') m = 'off';
    if (m === mode) return;
    mode = m;
    try { apply(); } catch (e) {}
  };

  // Map wählen (airport|karaoke|disco|casino; Unbekanntes -> airport). Im Modus 'game' wird übergeblendet;
  // sonst wird nur gemerkt (Track lädt erst, wenn er gebraucht wird). Puffer anderer Maps werden freigegeben.
  AUD.setMap = function (id) {
    try {
      id = String(id || '');
      if (!MAPS[id]) id = 'airport';
      if (id === mapId) return;
      mapId = id;
      if (!ctx) return;
      if (mode === 'game') apply();
      var cur = TRACKS[mapId] && TRACKS[mapId].src;
      for (var k in tracks) {
        var t = tracks[k];
        if (!t.map || t.src === cur || t === active) continue;
        t.drop = true;
        if (!t.ps && t.tgt <= 0) dispose(t);
      }
    } catch (e) {}
  };

  // Diagnose (nur lesend): aktueller Musikzustand
  AUD.musicState = function () {
    var o = { mode: mode, map: mapId, synth: synPend ? 'fading' : synMode, routed: routed, active: active ? active.src : null, tracks: {} };
    for (var k in tracks) {
      var t = tracks[k], tm = 0;
      if (t.kind === 'el') tm = t.el ? t.el.currentTime : 0;
      else if (t.node && t.le > t.ls) tm = ((ctx.currentTime - t.t0) % (t.le - t.ls) + (t.le - t.ls)) % (t.le - t.ls);
      else tm = t.pos;
      o.tracks[k] = { kind: t.kind, state: t.state, target: t.tgt, paused: t.kind === 'el' ? (t.el ? t.el.paused : true) : !t.node,
        time: tm, loaded: t.kind === 'buf' ? !!t.buf : (t.el ? t.el.readyState >= 3 : false) };
    }
    return o;
  };

  window.AUD = AUD;
})();
