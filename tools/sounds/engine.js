// rendert das echte Spiel-Audio offline: node engine.js <root> <out.wav> <dauer> <musik 0/1> <events.json> [smp 0/1]
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const [root, out, D, MUS, evf, SMPON] = process.argv.slice(2);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<html></html>'); } fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.end(b); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('http://localhost:' + srv.address().port + '/');
  const src = (SMPON === '0' ? '' : fs.readFileSync(root + '/js/sfxmap.js', 'utf8')) + fs.readFileSync(root + '/js/audio.js', 'utf8'), ev = JSON.parse(fs.readFileSync(evf));
  const r = await p.evaluate(async ([src, D, MUS, ev, on]) => {
    const O = OfflineAudioContext, c = new O(2, D * 44100, 44100); window.AudioContext = function () { return c; }; const rs = c.resume.bind(c); c.resume = () => Promise.resolve();
    const pn = performance.now.bind(performance); performance.now = () => c.currentTime * 1000 + 5000; (0, eval)(src);
    AUD.init(); AUD.setVol(MUS ? .7 : 0, .8); if (MUS) AUD.music('game'); const t0 = pn();
    while (pn() - t0 < 15000 && ((on !== '0' && !AUD.sfxState().samples) || (MUS && !Object.values(AUD.musicState().tracks).some(t => t.loaded)))) await new Promise(r => setTimeout(r, 50));
    const by = {}; ev.forEach(e => { const q = Math.round((.03 + e[0]) * 44100 / 128) * 128 / 44100; (by[q] = by[q] || []).push(e); });
    for (const q in by) if (+q < D) c.suspend(+q).then(() => { by[q].forEach(e => { if (!AUD.sfx[e[1]]) throw e[1]; AUD.sfx[e[1]](e[2], e[3]); }); rs(); });
    const B = await c.startRendering(), L = B.getChannelData(0), R = B.getChannelData(1), o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = R[i]; }
    let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return [btoa(s), AUD.sfxState(), AUD.musicState().active];
  }, [src, +D, +MUS, ev, SMPON]);
  fs.writeFileSync(out, Buffer.from(r[0], 'base64')); console.log(path.basename(out), JSON.stringify(r[1]), r[2]); await b.close(); srv.close();
})();
