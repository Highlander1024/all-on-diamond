/* All on Diamond: Online-Bestenliste pro Map (Supabase / PostgREST über fetch, ohne SDK).
   window.LB = { enabled(), list(map, mode) → Promise<rows>, submit(row) → Promise, clean(row) }
   Leere Konfiguration (js/config.js) oder Fehler (offline, CSP, Server) → Promise wird abgelehnt,
   das Spiel fällt still auf die lokale Bestenliste zurück. */
(function () {
'use strict';
var W = window;
var MAPS = { airport: 1, karaoke: 1, disco: 1, casino: 1, bahn: 1, raben: 1 }, MODES = { classic: 1, endless: 1, rush: 1, nightmare: 1, daily: 1 }, CHARS = { apu: 1, urek: 1, kyra: 1 };
var TIMEOUT = 6000, downUntil = 0, cache = {}, sent = {};
function now() { return Date.now(); }
function cfg() {
  var c = W.LB_CONFIG; if (!c || typeof c !== 'object') return null;
  var url = String(c.url || '').trim().replace(/\/+$/, ''), key = String(c.anonKey || c.publishableKey || c.key || '').trim();
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url) || key.length < 20) return null;
  if (/^sb_secret_/i.test(key)) return null; // Sicherheitsnetz: geheimer Key gehört nie in den Browser
  return { url: url, key: key };
}
function headers(c, extra) {
  var h = { apikey: c.key, Accept: 'application/json' };
  if (/^eyJ/.test(c.key)) h.Authorization = 'Bearer ' + c.key; // alter anon-JWT; neue Publishable Keys nur im apikey-Header
  if (extra) for (var k in extra) h[k] = extra[k];
  return h;
}
function req(path, opt) {
  var c = cfg();
  if (!c) return Promise.reject(new Error('lb-off'));
  if (now() < downUntil) return Promise.reject(new Error('lb-down'));
  if (typeof W.fetch !== 'function') return Promise.reject(new Error('lb-nofetch'));
  var ac = typeof W.AbortController === 'function' ? new W.AbortController() : null, to = 0;
  var o = { method: opt.method || 'GET', headers: headers(c, opt.headers), mode: 'cors', credentials: 'omit', cache: 'no-store' };
  if (opt.body != null) o.body = opt.body;
  if (ac) { o.signal = ac.signal; to = setTimeout(function () { try { ac.abort(); } catch (e) {} }, TIMEOUT); }
  var p;
  try { p = W.fetch(c.url + path, o); } catch (e) { p = Promise.reject(e); }
  return p.then(function (r) {
    if (to) clearTimeout(to);
    if (!r.ok) throw new Error('lb-http-' + r.status);
    return r.status === 204 || r.status === 201 ? null : r.json();
  }, function (e) {
    if (to) clearTimeout(to);
    downUntil = now() + 60000; // offline / CSP blockiert: eine Minute lang nicht erneut versuchen
    throw e;
  });
}
function cleanName(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }
/* Plausibilitätsgrenzen (clientseitig; die echte Absicherung sind die CHECK-Constraints in der Datenbank) */
function clean(r) {
  if (!r || typeof r !== 'object') return null;
  var o = { name: cleanName(r.name), map: String(r.map || ''), mode: String(r.mode || ''), char: String(r.char || ''),
    kills: Math.floor(+r.kills), time_s: Math.floor(+r.time_s), level: Math.floor(+r.level) };
  if (!o.name || !MAPS[o.map] || !MODES[o.mode] || !CHARS[o.char]) return null;
  if (!(o.time_s >= 10 && o.time_s <= 36000)) return null; // 10 s … 10 h
  if (!(o.kills >= 0 && o.kills <= 200000 && o.kills <= o.time_s * 120 + 500)) return null;
  if (!(o.level >= 1 && o.level <= 999)) return null;
  if ((o.mode === 'classic' || o.mode === 'nightmare' || o.mode === 'daily') && o.time_s > 900) return null; // höchstens 10 min (+Reserve)
  if (o.mode === 'rush' && o.time_s < 25) return null; // fünf Bosse brauchen länger
  return o;
}
function list(map, mode) {
  if (!MAPS[map] || !MODES[mode]) return Promise.reject(new Error('lb-arg'));
  var k = map + '|' + mode, c = cache[k];
  if (c && now() - c.t < 45000) return Promise.resolve(c.rows);
  var day = mode === 'daily' ? '&created_at=gte.' + new Date().toISOString().slice(0, 10) + 'T00:00:00Z' : ''; // Tagesflug: nur Einträge von heute (UTC)
  return req('/rest/v1/scores?select=name,kills,time_s,char,level,created_at&map=eq.' + encodeURIComponent(map) + '&mode=eq.' + encodeURIComponent(mode) + day + '&order=' + (mode === 'rush' ? 'time_s.asc' : 'kills.desc,time_s.asc') + '&limit=20', {})
    .then(function (rows) {
      if (!Array.isArray(rows)) throw new Error('lb-format');
      var out = [];
      rows.forEach(function (r) {
        var o = clean({ name: r.name, map: map, mode: mode, char: r.char, kills: r.kills, time_s: r.time_s, level: r.level || 1 });
        if (o) { o.date = Date.parse(r.created_at) || 0; out.push(o); }
      });
      cache[k] = { t: now(), rows: out };
      return out;
    });
}
function submit(row, id) {
  var o = clean(row);
  if (!o) return Promise.reject(new Error('lb-implausible'));
  if (id != null && sent[id]) return Promise.reject(new Error('lb-dup'));
  return req('/rest/v1/scores', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(o) })
    .then(function () { if (id != null) sent[id] = 1; delete cache[o.map + '|' + o.mode]; return o; });
}
W.LB = { enabled: function () { return !!cfg(); }, list: list, submit: submit, clean: clean, _reset: function () { downUntil = 0; cache = {}; } };
})();
