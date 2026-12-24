/* All on Diamond: Neon Survivors – look3d.js
 * Kleine eigene WebGL-Engine für den 3D-Look (Runde 16): Figuren werden aus Grundkörpern gebaut, per Inverse-Kinematik
 * animiert und schräg von oben gerendert. Gegner landen einmalig in Atlanten (8 Richtungen × Lauf-/Trefferbilder),
 * Held und Bosse werden jedes Bild live gerendert. Alles prozedural, keine Fremd-Bibliotheken.
 * API: window.L3 (siehe Ende der Datei). Ohne WebGL bleibt L3.ok = false → das Spiel nutzt die Pixel-Grafik.
 */
(function () {
  'use strict';
  var W = window, D = document, M = Math, PI = M.PI, TAU = PI * 2;
  var sin = M.sin, cos = M.cos, min = M.min, max = M.max, abs = M.abs, sqrt = M.sqrt;
  var L3 = W.L3 = { ok: false, models: {}, atlas: {} };
  function mk(w, h) { var c = D.createElement('canvas'); c.width = w; c.height = h; return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ================= Vektoren / Matrizen (spaltenweise, 4×4) ================= */
  function v3(x, y, z) { return [x, y, z]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return sqrt(dot(a, a)); }
  function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function basis(o, x, y, z) { return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]; }
  function mm(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function mp(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  function md(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; }
  // Rotation Y (Gieren) · Z (Nicken, + = nach hinten) · X (Rollen), dann Verschiebung
  function trs(x, y, z, yaw, pit, rol, s) {
    var a = cos(yaw || 0), b = sin(yaw || 0), c = cos(pit || 0), d = sin(pit || 0), e = cos(rol || 0), f = sin(rol || 0); s = s || 1;
    // Ry * Rz * Rx
    return [a * c * s, d * s, -b * c * s, 0,
      (-a * d * e + b * f) * s, c * e * s, (b * d * e + a * f) * s, 0,
      (a * d * f + b * e) * s, -c * f * s, (-b * d * f + a * e) * s, 0,
      x || 0, y || 0, z || 0, 1];
  }
  var ID = trs(0, 0, 0);

  /* ================= Geometrie-Baukasten ================= */
  function rgb(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function Geo() { this.v = []; }
  Geo.prototype = {
    tri: function (a, b, c, na, nb, nc, col, o) {
      var m = o.mt, P = [a, b, c], N = [na, nb, nc], e = o.e || 0, me = o.m || 0, ao = o.ao == null ? 1 : o.ao;
      for (var i = 0; i < 3; i++) { var p = m ? mp(m, P[i]) : P[i], n = nrm(m ? md(m, N[i]) : N[i]); this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], e, me, ao); }
    },
    quad: function (a, b, c, d, na, nb, nc, nd, col, o) { this.tri(a, b, c, na, nb, nc, col, o); this.tri(a, c, d, na, nc, nd, col, o); },
    _o: function (at, o) { o = o || {}; var r = o.r || [0, 0, 0], m = o.mt || trs(at[0], at[1], at[2], r[0], r[1], r[2]); if (o.s) { var s = o.s; m = mm(m, [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1]); } return { mt: m, e: o.e, m: o.m, ao: o.ao, si: o.s }; },
    // Drehkörper: Profil [[r, y], …] von unten nach oben
    lathe: function (at, prof, n, c, o) {
      var q = this._o(at, o), col = rgb(c), i, k, N = [], sm = !(o && o.flat); n = n || 12;
      for (i = 0; i < prof.length - 1; i++) { var dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = sqrt(dr * dr + dy * dy) || 1; N.push([dy / l, -dr / l]); }
      for (i = 0; i < prof.length - 1; i++) {
        var a = prof[i], b = prof[i + 1], n0 = N[i], n1 = N[i];
        if (sm && i > 0 && N[i - 1][0] * N[i][0] + N[i - 1][1] * N[i][1] > .3) n0 = [N[i][0] + N[i - 1][0], N[i][1] + N[i - 1][1]];
        if (sm && i < N.length - 1 && N[i + 1][0] * N[i][0] + N[i + 1][1] * N[i][1] > .3) n1 = [N[i][0] + N[i + 1][0], N[i][1] + N[i + 1][1]];
        for (k = 0; k < n; k++) {
          var A = k / n * TAU, B = (k + 1) / n * TAU, ca = cos(A), sa = sin(A), cb = cos(B), sb = sin(B);
          this.quad([a[0] * ca, a[1], a[0] * sa], [b[0] * ca, b[1], b[0] * sa], [b[0] * cb, b[1], b[0] * sb], [a[0] * cb, a[1], a[0] * sb],
            [n0[0] * ca, n0[1], n0[0] * sa], [n1[0] * ca, n1[1], n1[0] * sa], [n1[0] * cb, n1[1], n1[0] * sb], [n0[0] * cb, n0[1], n0[0] * sb], col, q);
        }
      }
      return this;
    },
    sph: function (at, r, c, o) { var p = [], n = lod(r, (o && o.n) || 12), k = M.ceil(n / 2) + 1; for (var i = 0; i <= k; i++) { var a = -PI / 2 + i / k * PI; p.push([max(0, r * cos(a)), r * sin(a)]); } return this.lathe(at, p, n, c, o); },
    cyl: function (at, r0, r1, h, c, o) { var b = min(r0 || 9, r1 || 9, h) * .18; return this.lathe(at, [[0, 0], [max(0, r0 - b), 0], [r0, b], [r1, h - b], [max(0, r1 - b), h], [0, h]], lod(max(r0, r1), (o && o.n) || 12), c, o); },
    cone: function (at, r, h, c, o) { return this.lathe(at, [[0, 0], [r, 0], [r * .5, h * .55], [0, h]], lod(r, (o && o.n) || 8), c, o); },
    // Gliedmaße: Kapsel zwischen zwei Punkten mit zwei Radien
    limb: function (a, b, ra, rb, c, o) {
      var d = sub(b, a), l = len(d) || .001, y = mul(d, 1 / l), x = nrm(abs(y[1]) < .9 ? cross([0, 1, 0], y) : cross([1, 0, 0], y)), z = cross(x, y), p = [], i;
      var m3 = max(ra, rb) < .5 ? 1 : max(ra, rb) < .9 ? 2 : 3; for (i = 0; i <= m3; i++) { var t = -PI / 2 + i / m3 * PI / 2; p.push([max(0, ra * cos(t)), ra * sin(t)]); }
      for (i = 0; i <= m3; i++) { t = i / m3 * PI / 2; p.push([max(0, rb * cos(t)), l + rb * sin(t)]); }
      var q = {}; for (var k in o || {}) q[k] = o[k]; q.mt = basis(a, x, y, z);
      return this.lathe(null, p, lod(max(ra, rb), (o && o.n) || 10), c, q);
    },
    // abgerundeter Quader (halbe Kantenlängen)
    box: function (at, hx, hy, hz, c, o) {
      var q = this._o(at, o), col = rgb(c), H = [hx, hy, hz], r = min(hx, hy, hz) * ((o && o.b) == null ? .3 : o.b), self = this;
      var G = [0, 1, 2].map(function (i) { return [-H[i], -H[i] + r, H[i] - r, H[i]]; });
      function P(ax, s, u, v) { var p = [0, 0, 0], a = (ax + 1) % 3, b = (ax + 2) % 3; p[ax] = s * H[ax]; p[a] = G[a][u]; p[b] = G[b][v]; var inn = p.map(function (x, i) { return clamp(x, -H[i] + r, H[i] - r); }), n = nrm(sub(p, inn)); return [add(inn, mul(n, r)), n]; }
      if (r < .13) { for (ax = 0; ax < 3; ax++) for (s = -1; s <= 1; s += 2) { var nf = [0, 0, 0], F = [[0, 0], [3, 0], [3, 3], [0, 3]].map(function (e) { var p = [0, 0, 0]; p[ax] = s * H[ax]; p[(ax + 1) % 3] = G[(ax + 1) % 3][e[0]]; p[(ax + 2) % 3] = G[(ax + 2) % 3][e[1]]; return p; }); nf[ax] = s; self.quad(F[0], F[1], F[2], F[3], nf, nf, nf, nf, col, q); } return this; } // Kleinteile: Rundung wäre unsichtbar
      for (var ax = 0; ax < 3; ax++) for (var s = -1; s <= 1; s += 2) for (var u = 0; u < 3; u++) for (var v = 0; v < 3; v++) {
        var a = P(ax, s, u, v), b = P(ax, s, u + 1, v), cc = P(ax, s, u + 1, v + 1), d = P(ax, s, u, v + 1);
        self.quad(a[0], b[0], cc[0], d[0], a[1], b[1], cc[1], d[1], col, q);
      }
      return this;
    },
    // extrudiertes Polygon in der XY-Ebene, Dicke in Z
    ext: function (at, pts, t, c, o) {
      var q = this._o(at, o), col = rgb(c), n = pts.length, i, cx = 0, cy = 0, h = t / 2;
      for (i = 0; i < n; i++) { cx += pts[i][0] / n; cy += pts[i][1] / n; }
      for (i = 0; i < n; i++) {
        var a = pts[i], b = pts[(i + 1) % n], nn = nrm([b[1] - a[1], a[0] - b[0], 0]); if (nn[0] * (a[0] - cx) + nn[1] * (a[1] - cy) < 0) nn = mul(nn, -1);
        this.tri([cx, cy, h], [a[0], a[1], h], [b[0], b[1], h], [0, 0, 1], [0, 0, 1], [0, 0, 1], col, q);
        this.tri([cx, cy, -h], [a[0], a[1], -h], [b[0], b[1], -h], [0, 0, -1], [0, 0, -1], [0, 0, -1], col, q);
        this.quad([a[0], a[1], h], [b[0], b[1], h], [b[0], b[1], -h], [a[0], a[1], -h], nn, nn, nn, nn, col, q);
      }
      return this;
    },
    tor: function (at, R, r, c, o) {
      var q = this._o(at, o), col = rgb(c), n = r < .3 ? min((o && o.n) || 16, max(10, M.ceil(R * 6))) : (o && o.n) || 16, k = r < .3 ? 4 : 6, arc = (o && o.arc) || TAU;
      for (var i = 0; i < n; i++) for (var j = 0; j < k; j++) {
        var f = function (a, b) { var A = a / n * arc, B = b / k * TAU; return [[(R + r * cos(B)) * cos(A), r * sin(B), (R + r * cos(B)) * sin(A)], [cos(B) * cos(A), sin(B), cos(B) * sin(A)]]; };
        var a = f(i, j), b = f(i + 1, j), cc = f(i + 1, j + 1), d = f(i, j + 1);
        this.quad(a[0], b[0], cc[0], d[0], a[1], b[1], cc[1], d[1], col, q);
      }
      return this;
    }
  };
  function lod(r, n) { return r < .22 ? min(n, 5) : r < .45 ? min(n, 6) : r < .8 ? min(n, 8) : n; } // Runde 17: Segmentzahl nach Größe, damit detailreiche Figuren schlank bleiben
  // Dreiecke einheitlich nach außen drehen (Außenkontur braucht korrekte Wicklung)
  function fixWinding(v) {
    for (var i = 0; i < v.length; i += 36) {
      var a = [v[i], v[i + 1], v[i + 2]], b = [v[i + 12], v[i + 13], v[i + 14]], c = [v[i + 24], v[i + 25], v[i + 26]], n = cross(sub(b, a), sub(c, a));
      if (n[0] * (v[i + 3] + v[i + 15] + v[i + 27]) + n[1] * (v[i + 4] + v[i + 16] + v[i + 28]) + n[2] * (v[i + 5] + v[i + 17] + v[i + 29]) < 0) for (var k = 0; k < 12; k++) { var t = v[i + 12 + k]; v[i + 12 + k] = v[i + 24 + k]; v[i + 24 + k] = t; }
    }
    return v;
  }

  /* ================= WebGL ================= */
  var gl = null, cv = null, prog = null, U = {}, EL = 42 * PI / 180, CE = cos(EL), SE = sin(EL);
  L3.CE = CE; L3.SE = SE;
  var VS = 'attribute vec3 p,n,c,m;uniform mat4 uM;uniform vec4 uC;uniform vec2 uE;uniform float uO,uS;varying vec3 vN,vC,vM,vP;varying float vY;' +
    'void main(){vP=p;vec4 w=uM*vec4(p,1.);vec3 nn=normalize((uM*vec4(n,0.)).xyz);w.xyz+=nn*uO;' +
    'if(uS>.5){float y=max(w.y,0.);w.xyz=vec3(w.x+y*.42,.02,w.z+y*.30);}' +
    'vN=nn;vC=c;vM=m;vY=w.y;gl_Position=vec4((w.x-uC.x)/uC.z,(w.y*uE.x-w.z*uE.y-uC.y)/uC.w,-(w.y*uE.y+w.z*uE.x)/400.,1.);}';
  var FS = 'precision highp float;varying vec3 vN,vC,vM,vP;varying float vY;uniform float uO,uS,uF,uH;uniform vec2 uE;uniform vec3 uFC,uT,uRA,uRB;' +
    // Runde 17: feine Oberflächen (Stoffkorn, Abnutzung, gebürstetes Metall) aus 3D-Rauschen im Bauteilraum
    'float hs(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}' +
    'float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
    'void main(){if(uS>.5){gl_FragColor=vec4(0.,0.,.02,.46)*step(0.,vY);return;}' +
    'if(uO>0.){gl_FragColor=vec4(mix(vec3(.018,.012,.05),uFC,uF*.9),1.);return;}' +
    'vec3 N=normalize(vN),V=vec3(0.,uE.y,uE.x);float nv=max(dot(N,V),0.);' +
    'vec3 L=normalize(vec3(-.55,.95,.45)),H=normalize(L+V);float d=dot(N,L);' +
    'float k=smoothstep(-.25,.35,d)*.62+smoothstep(.35,.8,d)*.42;' +
    'vec3 amb=mix(vec3(.36,.22,.52),vec3(.46,.56,.92),N.y*.5+.5);' +
    'float ao=vM.z*mix(.62,1.,clamp(vY/uH,0.,1.));' +
    'float g1=ns(vP*.9+7.),g2=ns(vP*3.7),g3=ns(vP*vec3(2.,13.,2.));' +
    'float tx=1.+(g1-.5)*.34+(g2-.5)*.2+(g3-.5)*.12*(1.-vM.y);' +
    'vec3 b=vC*uT*mix(tx,1.,vM.x);vec3 c=(b*1.06+.018)*(amb*1.12+vec3(1.3,1.22,1.16)*k)*ao;' +
    'float sp=pow(max(dot(N,H),0.),mix(14.,46.,vM.y));c+=sp*(.10+vM.y*.95)*mix(vec3(1.),b+.35,.5);' +
    // Metall spiegelt den Neonhimmel: Cyan oben, Magenta am Horizont, dunkler Boden
    'vec3 rf=reflect(-V,N);float ry=rf.y+(g3-.5)*.3;vec3 env=mix(vec3(.05,.03,.12),vec3(.95,.25,.85),smoothstep(-.35,.05,ry));env=mix(env,vec3(.25,.75,1.),smoothstep(.05,.45,ry));env=mix(env,vec3(1.),smoothstep(.72,.95,ry));' +
    'c=mix(c,c*.55+env*(b*.9+.12)*ao,vM.y*.55);' +
    'float f=pow(1.-nv,2.2);c+=uRA*f*smoothstep(-.1,.75,dot(N,normalize(vec3(.95,.25,-.35))))*1.1;c+=uRB*f*smoothstep(-.1,.75,dot(N,normalize(vec3(-.95,.15,-.35))))*1.05;' +
    'c=mix(c,vC*1.25+vec3(.12)+.35*nv*nv,vM.x);' +
    'c=mix(c,uFC,uF);gl_FragColor=vec4(c,1.);}';
  function shader(t, s) { var h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; }
  function glInit() {
    prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    ['p', 'n', 'c', 'm'].forEach(function (a, i) { gl.bindAttribLocation(prog, i, a); });
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    ['uM', 'uC', 'uE', 'uO', 'uS', 'uF', 'uH', 'uFC', 'uT', 'uRA', 'uRB'].forEach(function (u) { U[u] = gl.getUniformLocation(prog, u); });
    for (var k in L3.models) L3.models[k].buf = null;
  }
  function upload(m) {
    m.buf = {}; m.cnt = {};
    for (var b in m.geo) { var v = m.geo[b].v; if (!v.length) continue; if (!m.fixed) fixWinding(v); m.buf[b] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf[b]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); m.cnt[b] = v.length / 12; }
    m.fixed = true;
  }
  var F32 = new Float32Array(16);
  function pass(m, bones, root) {
    for (var b in m.buf) {
      var mt = bones[b]; if (!mt) continue; if (Array.isArray(mt[0])) mt = mt[0];
      F32.set(mm(root, mt)); gl.uniformMatrix4fv(U.uM, false, F32);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf[b]);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 48, 36);
      gl.drawArrays(gl.TRIANGLES, 0, m.cnt[b]);
    }
  }
  /* Zelle rendern: Pixelrechteck (x, y, w, h) im GL-Canvas (Ursprung oben links), Weltbreite bw × bh, Füße bei (bw/2, bh*fy) */
  function cell(m, bones, yaw, x, y, w, h, o) {
    if (!m.buf) upload(m);
    o = o || {};
    var bw = o.bw || m.bw, bh = o.bh || m.bh, fy = o.fy == null ? m.fy : o.fy, sc = (o.sc || 1) * (m.sc || 1), root = trs(0, o.lift || 0, 0, -yaw, 0, 0, sc);
    if (o.tilt) root = mm(trs(0, o.lift || 0, 0, 0, 0, 0, 1), mm(trs(0, 0, 0, -yaw, o.tilt, 0, sc), ID));
    gl.viewport(x, cv.height - y - h, w, h); gl.scissor(x, cv.height - y - h, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.uC, 0, bh * (fy - .5), bw / 2, bh / 2); gl.uniform2f(U.uE, CE, SE);
    gl.uniform1f(U.uH, m.hh || 14); gl.uniform1f(U.uF, o.flash || 0);
    var fc = o.fc || [1, 1, 1], ti = o.tint || [1, 1, 1], ra = o.ra || [.05, .85, 1], rb = o.rb || [1, .12, .75];
    gl.uniform3f(U.uFC, fc[0], fc[1], fc[2]); gl.uniform3f(U.uT, ti[0], ti[1], ti[2]); gl.uniform3f(U.uRA, ra[0], ra[1], ra[2]); gl.uniform3f(U.uRB, rb[0], rb[1], rb[2]);
    if (!o.noShadow) { gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.uniform1f(U.uS, 1); gl.uniform1f(U.uO, 0); pass(m, bones, root); }
    gl.uniform1f(U.uS, 0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    if (o.out !== 0) { gl.cullFace(gl.FRONT); gl.uniform1f(U.uO, o.out || max(.32, bw / w * 1.1)); pass(m, bones, root); }
    gl.cullFace(gl.BACK); gl.uniform1f(U.uO, 0); pass(m, bones, root);
  }
  function size(w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  function glBegin() { gl.useProgram(prog); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL); for (var i = 0; i < 4; i++) gl.enableVertexAttribArray(i); }

  /* ================= Rig: Humanoide mit IK ================= */
  // zwei Knochen: S → T, Längen l1/l2, Pol-Richtung → [Matrix1, Matrix2, Endpunkt]; Knochen zeigen entlang −Y
  function ik(S, T, l1, l2, pole) {
    var d = sub(T, S), l = len(d) || .001, mx = (l1 + l2) * .999, u = mul(d, 1 / l); if (l > mx) l = mx; if (l < abs(l1 - l2) + .01) l = abs(l1 - l2) + .01;
    var a = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = sqrt(max(0, l1 * l1 - a * a)), pp = nrm(sub(pole, mul(u, dot(pole, u))));
    var E = add(add(S, mul(u, a)), mul(pp, h)), En = add(S, mul(u, l)), z = nrm(cross(u, pp));
    function fr(p, q) { var y = nrm(sub(p, q)), x = nrm(cross(y, z)); return basis(p, x, y, cross(x, y)); }
    return [fr(S, E), fr(E, En), En];
  }
  function dirM(p, d, up) { // Waffen-Matrix: lokale +X entlang d
    var x = nrm(d), z = nrm(cross(x, up || [0, 1, 0])); if (!(len(z) > .1)) z = [0, 0, 1]; return basis(p, x, cross(z, x), z);
  }
  function DIM(o) { o = o || {}; return { hipY: o.hipY || 12, hipW: o.hipW || 1.5, th: o.th || 6.2, sh: o.sh || 6.2, chY: o.chY || 2.2, shY: o.shY || 6.2, shW: o.shW || 3.5, ua: o.ua || 4.8, fa: o.fa || 4.8, nk: o.nk || 7.6, ft: o.ft || .9 }; }
  function rig(R, p) {
    var b = {}, pl = p.pel || [0, 0, 0, 0, 0, 0], ch = p.ch || [0, 0, 0], hd = p.hd || [0, 0, 0];
    b.pel = trs(pl[0], R.hipY + pl[1], pl[2], pl[3], pl[4], pl[5]);
    b.chest = mm(b.pel, trs(0, R.chY, 0, ch[0], ch[1], ch[2]));
    b.head = mm(b.chest, trs(p.hx || 0, R.nk, 0, hd[0], hd[1], hd[2]));
    var sgn = [1, -1], nm = ['R', 'L'];
    for (var i = 0; i < 2; i++) {
      var s = sgn[i], k = nm[i], SH = mp(b.chest, [0, R.shY, s * R.shW]), HP = mp(b.pel, [0, 0, s * R.hipW]);
      var ha = p['h' + k] || [2, R.hipY + 1, s * (R.shW + 1.5)], A = ik(SH, ha, R.ua, R.fa, p['e' + k] || [-.7, -.6, s * .8]);
      b['ua' + k] = A[0]; b['fa' + k] = A[1]; b['ha' + k] = basis(A[2], [A[1][0], A[1][1], A[1][2]], [A[1][4], A[1][5], A[1][6]], [A[1][8], A[1][9], A[1][10]]); b['h' + k] = A[2];
      var ft = p['f' + k] || [0, 0, s * R.hipW, 0], L = ik(HP, [ft[0] - R.ft * .3, ft[1] + R.ft + 1, ft[2]], R.th, R.sh, p['k' + k] || [1, .15, s * .22]);
      b['th' + k] = L[0]; b['sh' + k] = L[1]; b['ft' + k] = trs(L[2][0], L[2][1], L[2][2], (ft[4] || 0) + (p.fy || 0), ft[3] || 0, 0);
    }
    return b;
  }
  // Fußbahn eines Schrittzyklus: q ∈ [0,1) – erste Hälfte Stand, zweite Hälfte Schwung
  function step(q, st, lift, z, y0) { q = ((q % 1) + 1) % 1; if (q < .5) return [st * (1 - 4 * q), y0 || 0, z, 0]; var s = (q - .5) * 2, e = s * s * (3 - 2 * s); return [-st + 2 * st * e, (y0 || 0) + sin(s * PI) * lift, z, -.75 * sin(s * PI * 1.1) * (1 - s) + .3 * s]; }

  /* Grund-Humanoid: alle Knochen mit Standardkörper; Farben/Maße über o */
  function hum(o) {
    var R = DIM(o.dim), g = {}, names = ['pel', 'chest', 'head', 'uaR', 'uaL', 'faR', 'faL', 'haR', 'haL', 'thR', 'thL', 'shR', 'shL', 'ftR', 'ftL'];
    names.forEach(function (n) { g[n] = new Geo(); });
    var f = o.fat || 1, sk = o.skin == null ? 0xe0a882 : o.skin, top = o.top, pan = o.pants, bo = o.boots == null ? 0x15151f : o.boots, gl2 = o.glove == null ? sk : o.glove, mt = o.metal || 0, al = o.arm || 1.05, lg = o.leg || 1.35;
    g.pel.sph([0, .3, 0], 2.5 * f, pan, { s: [.85, .7, 1.05], m: mt });
    if (!o.noTorso) {
      g.chest.lathe([0, -1.6, 0], [[0, 0], [2.0 * f, .1], [2.15 * f, 1.6], [2.75 * f, 5], [2.9 * f, 6.8], [2.2 * f, 8.4], [1.1 * f, 9.2], [0, 9.3]], 14, top, { s: [.82, 1, 1.18], m: mt });
      g.chest.sph([0, R.shY, R.shW], al * 1.45, o.sleeve == null ? top : o.sleeve, { m: mt }).sph([0, R.shY, -R.shW], al * 1.45, o.sleeve == null ? top : o.sleeve, { m: mt });
    }
    if (!o.noHead) g.head.sph([.2, 1.9, 0], 2.15, sk, { s: [1, 1.12, .94] }).box([.7, .7, 0], 1.25, .9, 1.25, sk, { b: .5 });
    ['R', 'L'].forEach(function (k) {
      var sl = o.sleeve == null ? top : o.sleeve;
      g['ua' + k].limb([0, 0, 0], [0, -R.ua, 0], al * 1.18, al * .92, sl, { m: mt });
      g['fa' + k].limb([0, 0, 0], [0, -R.fa + .4, 0], al * .98, al * .78, o.fore == null ? sl : o.fore, { m: mt });
      g['ha' + k].sph([0, -.1, 0], al * 1.02, gl2, { s: [1.1, 1, .85] });
      g['th' + k].limb([0, 0, 0], [0, -R.th, 0], lg * 1.22, lg * .88, pan, { m: mt });
      g['sh' + k].limb([0, 0, 0], [0, -R.sh + .6, 0], lg * .92, lg * .68, o.shin == null ? pan : o.shin, { m: mt });
      g['ft' + k].box([.9, -.75, 0], lg * 1.55, lg * .62, lg * .82, bo, { b: .55, m: mt * .5 }).cyl([-.2, -.4, 0], lg * .78, lg * .85, 2.2, bo);
    });
    return { R: R, geo: g };
  }

  /* ---- Posen für Gegner-Humanoide ---- */
  function walkPose(R, q, o) {
    o = o || {}; var st = o.st || 3.2, li = o.lift || 2, a = q * TAU, s = sin(a), bob = abs(cos(a)) * (o.bob || .6), hw = R.hipW * (o.wide || 1.1), p = {};
    p.pel = [0, bob - (o.crouch || .7), 0, s * -.12, 0, sin(a) * (o.sway || .05)];
    p.ch = [s * .22, -(o.lean == null ? .22 : o.lean), -sin(a) * (o.sway || .05)]; p.hd = [-s * .1, (o.lean == null ? .22 : o.lean) * .8 + (o.look || 0), (o.loll || 0) * sin(a + 1)];
    p.fR = step(q, st, li, hw); p.fL = step(q + .5, st, li, -hw);
    var y = R.hipY + R.chY + 1.2, w = R.shW + 1.4;
    if (o.arms === 'zombie') { p.hR = [7 + s * .8, y + 2.6 + s, 2.2]; p.hL = [6.2 - s * .8, y + 3.6 - s, -2.2]; }
    else if (o.arms === 'gun') { p.hR = [5.4, y + 1.8 + bob * .3, 1.6]; p.hL = [8, y + 2.2 + bob * .3, -.2]; }
    else if (o.arms === 'brute') { p.hR = [1.6 - s * 3, y - 2.6, w + 1.6]; p.hL = [1.6 + s * 3, y - 2.6, -w - 1.6]; }
    else if (o.arms === 'claw') { p.hR = [5.6 + s * 1.6, y + 1.2 + s * 1.4, w]; p.hL = [5.6 - s * 1.6, y + 1.2 - s * 1.4, -w]; }
    else { p.hR = [.6 - s * 4, y - 1.6 + abs(s) * 1.4, w]; p.hL = [.6 + s * 4, y - 1.6 + abs(s) * 1.4, -w]; }
    return p;
  }
  function hitPose(R) { // Trefferbild: Oberkörper schlägt nach hinten, Arme fliegen hoch
    var y = R.hipY + R.chY + R.shY, w = R.shW + 3.4;
    return { pel: [-1.6, -.6, 0, .25, .32, .1], ch: [.35, .55, .15], hd: [-.2, .6, .25], hR: [3.6, y + 3.4, w], hL: [2.2, y + 1.2, -w], fR: [3.4, 1.8, R.hipW * 1.5, .7], fL: [-3.2, 0, -R.hipW * 1.5, 0] };
  }
  function humEnemy(o, pose) { // Gegner auf Humanoid-Basis
    var h = hum(o), R = h.R, m = { geo: h.geo, R: R, bw: o.bw || 34, bh: o.bh || 34, fy: o.fy || .7, sc: o.sc || .8, hh: 12, n: 6 };
    if (o.fn) o.fn(h.geo, R);
    m.pose = function (q, hit) {
      var p = hit ? hitPose(R) : walkPose(R, q, pose); if (o.pp) o.pp(p, q, hit);
      var b = rig(R, p); if (o.post) o.post(b, q, p); return b;
    };
    return m;
  }

  L3.kit = { Geo: Geo, trs: trs, mm: mm, mp: mp, md: md, ik: ik, dirM: dirM, basis: basis, rig: rig, hum: hum, humEnemy: humEnemy, walkPose: walkPose, hitPose: hitPose, step: step, DIM: DIM, add: add, sub: sub, mul: mul, nrm: nrm, cross: cross, dot: dot, len: len, lerp: lerp, clamp: clamp, ID: ID };
  L3.def = function (name, fn) { L3.defs[name] = fn; };
  L3.defs = {};
  L3.model = function (name) { var m = L3.models[name]; if (!m && L3.defs[name]) { m = L3.models[name] = L3.defs[name](); m.name = name; } return m || null; };

  /* ================= Atlas backen ================= */
  var DIRS = 8, K = 4, SS = 2, GLW = 2048, GLH = 1024;
  L3.setRes = function (k) { k = clamp(k, 2.5, 6.5); if (abs(k - K) > .6) { K = k; for (var n in L3.atlas) { if (queue.indexOf(n) < 0) queue.push(n); } } };
  var queue = [];
  L3.want = function (n) { if (L3.ok && !L3.atlas[n] && queue.indexOf(n) < 0 && L3.defs[n]) queue.push(n); };
  L3.busy = function () { return queue.length; };
  function bake(name) {
    var m = L3.model(name); if (!m) return;
    var dirs = m.dirs || DIRS, n = m.n || 6, cols = n + (m.noHit ? 0 : 2), k = K * (m.res || 1), cw = M.ceil(m.bw * k), ch = M.ceil(m.bh * k), ss = SS;
    if (cw * ss * cols > GLW) ss = max(1, GLW / (cw * cols));
    var A = { c: mk(cw * cols, ch * dirs), cw: cw, ch: ch, n: n, cols: cols, dirs: dirs, bw: m.bw, bh: m.bh, ox: m.bw / 2, oy: m.bh * m.fy, k: k }, g = A.c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    size(GLW, GLH);
    var pw = M.floor(cw * ss), ph = M.floor(ch * ss), perCol = max(1, M.floor(GLH / ph)), d, f;
    glBegin();
    for (d = 0; d < dirs; d += perCol) {
      var rows = min(perCol, dirs - d);
      for (var r = 0; r < rows; r++) for (f = 0; f < cols; f++) { var hit = f >= n, fly = f > n; cell(m, m.pose(hit ? (fly ? .5 : 0) : f / n, hit), (d + r) / dirs * TAU, f * pw, r * ph, pw, ph, { flash: hit && !fly ? .18 : 0, noShadow: fly }); /* letzte Spalte: Wegflieg-Pose ohne Schatten */ }
      gl.flush(); g.drawImage(cv, 0, 0, pw * cols, ph * rows, 0, d * ch, cw * cols, ch * rows);
    }
    // heiße Variante (Treffer-Blitz) in halber Auflösung
    if (!m.noHit) {
      var w = mk(M.ceil(cw / 2), M.ceil(ch / 2) * dirs), x = w.getContext('2d'); x.imageSmoothingEnabled = true;
      x.drawImage(A.c, n * cw, 0, cw, ch * dirs, 0, 0, w.width, w.height); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .82; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w.width, w.height); A.w = w; A.ww = w.width; A.wh = w.height / dirs;
    }
    L3.atlas[name] = A;
  }
  L3.tick = function (ms) { // backt weitere Atlanten, bis das Zeitbudget (ms) verbraucht ist (mindestens einen)
    if (!L3.ok || lost) return; var t0 = performance.now(), one = true;
    while (queue.length && (one || performance.now() - t0 < ms)) { one = false; var n = queue.shift(); try { bake(n); } catch (e) { (L3.err = L3.err || []).push(n + ': ' + (e && e.stack || e)); delete L3.defs[n]; } }
  };
  L3.has = function (n) { return !!L3.atlas[n]; };
  function dirOf(A, a) { var d = M.round(a / TAU * A.dirs) % A.dirs; return d < 0 ? d + A.dirs : d; }
  /* Gegner zeichnen: Füße bei (x, y); a = Blickwinkel in der Welt; q = Laufphase 0..1; st: 0 normal, 1 getroffen (Pose), 2 weißer Blitz, 3 fliegt weg (ohne Schatten) */
  L3.draw = function (ctx, name, x, y, a, q, st, sc) {
    var A = L3.atlas[name]; if (!A) return false; sc = sc || 1;
    var d = dirOf(A, a), w = A.bw * sc, h = A.bh * sc;
    if (st === 2 && A.w) ctx.drawImage(A.w, 0, d * A.wh, A.ww, A.wh, x - A.ox * sc, y - A.oy * sc, w, h);
    else { var f = st && A.cols > A.n ? A.n + (st === 3 ? 1 : 0) : (M.floor(q * A.n) % A.n + A.n) % A.n; ctx.drawImage(A.c, f * A.cw, d * A.ch, A.cw, A.ch, x - A.ox * sc, y - A.oy * sc, w, h); }
    return true;
  };

  /* ================= Live-Figuren (Held, Bosse) ================= */
  var lost = false, lc = null, small = 0;
  L3.live = function (list) { // [{m: Modell, b: Knochen, yaw, px (Pixel je Welteinheit), …Optionen}] → setzt e.rect
    if (!L3.ok || lost || !list.length) return;
    // GL-Fläche so klein wie nötig (jede Kopie in die Spielfläche kostet Fläche); während noch gebacken wird, bleibt sie groß
    var sw = 0, sh = 0, j; for (j = 0; j < list.length; j++) { sw += M.ceil((list[j].bw || list[j].m.bw) * list[j].px); sh = max(sh, M.ceil((list[j].bh || list[j].m.bh) * list[j].px)); }
    var tw = GLW, th = GLH; if (!queue.length) { tw = 256; while (tw < sw && tw < GLW) tw *= 2; th = 256; while (th < sh && th < GLH) th *= 2; tw = min(tw, GLW); th = min(th, GLH); if (sw > tw) th = GLH; }
    if (tw > cv.width || th > cv.height || tw * th * 2 < cv.width * cv.height && ++small > 40) { size(max(tw, small > 40 ? 0 : cv.width), max(th, small > 40 ? 0 : cv.height)); small = 0; } else if (tw * th * 2 >= cv.width * cv.height) small = 0;
    glBegin();
    var LW = cv.width, LH = cv.height, x = 0, y = 0, rowH = 0, mx = 0;
    for (var i = 0; i < list.length; i++) {
      var e = list[i], bw = e.bw || e.m.bw, bh = e.bh || e.m.bh, px = e.px, w = M.ceil(bw * px), h = M.ceil(bh * px), mxw = LW, mxh = LH, q = min(1, mxw / w, mxh / h);
      w = M.floor(w * q); h = M.floor(h * q);
      if (x + w > LW) { x = 0; y += rowH; rowH = 0; }
      if (y + h > LH) { var q2 = max(.2, (LH - y) / h); if (q2 < .35) { e.rect = null; continue; } w = M.floor(w * q2); h = M.floor(h * q2); }
      cell(e.m, e.b, e.yaw, x, y, w, h, e); e.rect = [x, y, w, h, bw, bh, bw / 2, bh * (e.fy == null ? e.m.fy : e.fy)];
      x += w; rowH = max(rowH, h); mx = max(mx, x);
    }
    gl.flush(); // genau eine Kopie je Bild; alle weiteren Zeichner (Figur, Nachbilder) nutzen die 2D-Kopie
    if (!lc) lc = mk(8, 8); y += rowH; if (lc.width < mx || lc.height < y || lc.width * lc.height > mx * y * 6) { lc.width = M.ceil(mx * 1.1); lc.height = M.ceil(y * 1.1); } else lc.getContext('2d').clearRect(0, 0, lc.width, lc.height);
    if (mx && y) lc.getContext('2d').drawImage(cv, 0, 0, mx, y, 0, 0, mx, y);
  };
  L3.put = function (ctx, e, x, y, sc) { var r = e.rect; if (!r) return false; sc = sc || 1; ctx.drawImage(lc, r[0], r[1], r[2], r[3], x - r[6] * sc, y - r[7] * sc, r[4] * sc, r[5] * sc); return true; };
  // Einzelbild auf eine 2D-Leinwand (Menü, Porträts)
  L3.shot = function (name, w, h, o) {
    var m = L3.model(name); if (!L3.ok || lost || !m) return null; o = o || {}; size(GLW, GLH); glBegin();
    var ss = min(2, GLW / w, GLH / h), pw = M.floor(w * ss), ph = M.floor(h * ss), oe = [CE, SE];
    if (o.el != null) { CE = cos(o.el); SE = sin(o.el); }
    cell(m, o.b || m.pose(o.q || 0, false), o.yaw || 0, 0, 0, pw, ph, o); gl.flush(); CE = oe[0]; SE = oe[1];
    var c = o.to || mk(w, h), g = c.getContext('2d'); if (o.to) g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.drawImage(cv, 0, 0, pw, ph, 0, 0, w, h); return c;
  };
  L3.canvas = function () { return cv; };
  L3.snap = function (e, to) { // Standbild einer Live-Figur (für Nachbilder, die ihre Pose behalten sollen) → {c, r}
    var r = e.rect; if (!r || !lc) return null; var o = to || { c: mk(4, 4) }; o.c.width = M.ceil(r[2]); o.c.height = M.ceil(r[3]); o.c.getContext('2d').drawImage(lc, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); o.r = r.slice(); return o;
  };
  L3.putSnap = function (ctx, o, x, y, sc) { var r = o.r; ctx.drawImage(o.c, x - r[6] * sc, y - r[7] * sc, r[4] * sc, r[5] * sc); };

  L3.init = function (mob) {
    if (L3.ok) return true;
    try {
      if (mob) { GLW = 1536; GLH = 768; SS = 1.5; }
      cv = mk(GLW, GLH); var at = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
      gl = cv.getContext('webgl', at) || cv.getContext('experimental-webgl', at); if (!gl) return false;
      glInit(); L3.ok = true;
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });
      cv.addEventListener('webglcontextrestored', function () { try { glInit(); lost = false; } catch (er) { L3.ok = false; } });
    } catch (e) { (L3.err = L3.err || []).push('init: ' + (e && e.message || e)); L3.ok = false; }
    return L3.ok;
  };
  L3.alive = function () { return L3.ok && !lost; };
})();
