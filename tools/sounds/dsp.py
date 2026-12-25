"""Klang-Werkzeugkasten fuer All on Diamond: alles selbst erzeugt, keine fremden Samples."""
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100
rng = np.random.default_rng(1024)
def seed(n):
    global rng; rng = np.random.default_rng(n)
def T(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def rnd(a, b): return rng.uniform(a, b)
def mf(m): return 440 * 2 ** ((m - 69) / 12)
def adsr(d, a=.002, h=0, c=5.0):
    """Anstieg a, Halten h, danach exponentiell bis Ende d."""
    t = T(d); e = np.where(t < a, t / max(a, 1e-5), 1.0); r = np.clip((t - a - h) / max(d - a - h, 1e-4), 0, 1)
    e = e * np.exp(-c * r); f = int(.004 * SR)
    if len(e) > f: e[-f:] *= np.linspace(1, 0, f)
    return e
def sweep(f0, f1, d, g=None):
    """Tonhoehe faellt exponentiell von f0 auf f1 innerhalb g Sekunden."""
    t = T(d); g = g or d; return f1 + (f0 - f1) * np.exp(-5 * t / g)
def glide(pts, d):
    t = T(d); x, y = zip(*pts); return np.exp(np.interp(t, x, np.log(y)))
def osc(f, d=None, kind='sine', ph=None):
    f = np.asarray(f, float)
    if f.ndim == 0: f = np.full(int(d * SR), float(f))
    p = np.cumsum(f) / SR + (rnd(0, 1) if ph is None else ph)
    if kind == 'sine': return np.sin(2 * np.pi * p)
    q = p % 1
    if kind == 'tri': return 4 * np.abs(q - .5) - 1
    dt = np.clip(f / SR, 1e-6, .5); s = 2 * q - 1   # polyBLEP-Saegezahn
    a = q < dt; b = q > 1 - dt; x = q[a] / dt[a]; s[a] -= 2 * x - x * x - 1; x = (q[b] - 1) / dt[b]; s[b] -= x * x + 2 * x + 1
    return s
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, min(hi, SR * .49)], 'band', fs=SR, output='sos'), x, axis=0)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR * .49), 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def move(x, fc, width=.5, low=False, res=0):
    """Bewegtes Filter per STFT: fc(t) in Hz (Array), width in Oktaven. low=True -> Tiefpass."""
    n, h = 1024, 256; x = np.concatenate([np.zeros(n), x, np.zeros(n)]); w = np.hanning(n + 1)[:-1]
    idx = np.arange(0, len(x) - n, h)[:, None] + np.arange(n); S = np.fft.rfft(x[idx] * w, axis=1)
    fr = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20); c = np.interp(idx[:, 0], np.arange(len(fc)) + n / 2, fc)[:, None]
    o = np.log2(fr / c); m = np.exp(-.5 * (o / width) ** 2)
    if low: m = np.where(o < 0, 1 + res * m, m)
    y = np.zeros(len(x)); np.add.at(y, idx, np.fft.irfft(S * m, n, axis=1) * w); return y[n:-n] / 1.5
def sat(x, k=2.): return np.tanh(x * k) / np.tanh(k)
def pan(x, p=0.):
    if x.ndim == 2: return x
    a = (np.asarray(p) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.414
def norm(x, pk=1.): return x * pk / (np.max(np.abs(x)) + 1e-9)
class Mix:
    def __init__(s, d): s.b = np.zeros((int(d * SR), 2))
    def add(s, x, t=0, v=1., p=0.):
        x = pan(x, p); i = int(t * SR); n = min(len(x), len(s.b) - i)
        if n > 0: s.b[i:i + n] += x[:n] * v
        return s
_ir = {}
def hall(x, dec=1.8, bright=.5, pre=.012, wet=.3, dry=1., size=1.):
    """Stereo-Hall: Rauschen mit frequenzabhaengigem Ausklang (Hoehen kuerzer)."""
    k = (dec, bright, pre)
    if k not in _ir:
        r = np.random.default_rng(7); t = T(dec * 1.3); ir = 0
        for lo, hi, m in ((60, 300, 1.), (300, 1500, .9), (1500, 5000, .45 + .4 * bright), (5000, 14000, .15 + .45 * bright)):
            z = r.standard_normal((len(t), 2)); ir = ir + bp(z, lo, hi) * np.exp(-6.9 * t / (dec * m))[:, None]
        ir *= np.minimum(1, t / .02)[:, None]; ir = np.concatenate([np.zeros((int(pre * SR), 2)), ir]); _ir[k] = ir / np.sqrt((ir ** 2).sum())
    x = pan(x); ir = _ir[k]; y = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)
    y *= wet; y[:len(x)] += x * dry; return y
def limit(x, drive=1., ceil=.93):
    """Weicher Limiter mit Vorausschau."""
    x = x * drive; e = np.max(np.abs(x), 1); n = int(.004 * SR); m = np.lib.stride_tricks.sliding_window_view(np.pad(e, (n, n)), 2 * n + 1).max(1)
    a = np.exp(-1 / (.06 * SR)); g = np.maximum(m, 1); y = np.empty_like(g); c = 1.
    for i, v in enumerate(g): c = v if v > c else 1 + (c - 1) * a if (1 + (c - 1) * a) > v else v; y[i] = c
    k = np.hanning(n); y = np.convolve(y, k / k.sum(), 'same'); return np.clip(x / y[:, None], -1, 1) * ceil
def trim(x, th=.0006):
    e = np.max(np.abs(x), 1); i = np.nonzero(e > th * e.max())[0]; x = x[:i[-1] + 1].copy(); f = min(len(x), int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f)[:, None]; return x
# ---------- Klangbausteine ----------
def thump(f0=170, f1=48, d=.3, g=.06, k=2.2): return sat(osc(sweep(f0, f1, d, g), ph=0) * adsr(d, .001, 0, 5.5), k)
def sub(f0=70, f1=30, d=1.2, g=.7): return osc(sweep(f0, f1, d, g), ph=0) * adsr(d, .004, d * .08, 4.5)
def crack(d=.03, lo=1500, hi=9000, c=7): return bp(noise(d), lo, hi) * adsr(d, .0004, 0, c)
def crunch(d=.12, f0=3200, f1=350, k=5): return sat(move(noise(d) * adsr(d, .001, 0, 5), glide([(0, f0), (d, f1)], d), .9), k) * adsr(d, .0005, 0, 3)
def modes(base, d, n=26, spread=1.0, bright=.5, lo=1.):
    """Dichtes inharmonisches Metall: viele Schwingungsformen mit eigener Ausklingzeit + Schwebung."""
    t = T(d); y = np.zeros_like(t); r = lo
    for i in range(n):
        f = base * r
        if f > 16500: break
        dd = d * rnd(.35, 1.) / (1 + i * .09); a = (1 / (1 + i * (1 - bright) * .55)) * rnd(.5, 1)
        e = np.exp(-6 * t / dd); y += a * e * (np.sin(2 * np.pi * f * t + rnd(0, 6)) + .7 * np.sin(2 * np.pi * f * (1 + rnd(.0008, .004)) * t + rnd(0, 6)))
        r += rnd(.22, .62) * spread
    return norm(y)
def blade(base=2600, d=.9): return norm(modes(base, d, 18, .55, .75) + .5 * hp(noise(d), 6000) * adsr(d, .0005, 0, 60))
def whoosh(d=.3, lo=300, pk=3500, end=700, at=.4, w=.55, bright=.25):
    f = glide([(0, lo), (d * at, pk), (d, end)], d); t = T(d) / d
    e = np.where(t < at, (t / at) ** 2, np.exp(-4.5 * (t - at) / (1 - at))); n = noise(d)
    return norm(move(n, f, w) * e + bright * move(noise(d), f * 2.2, .35) * e ** 2)
def suck(d=.6, lo=180, hi=5000):
    t = T(d) / d; return norm(move(noise(d), glide([(0, lo), (d, hi)], d), .8) * t ** 3.2 + .5 * osc(glide([(0, 60), (d, 420)], d), kind='saw') * t ** 4 * .4)
def glass(f, d=1.2, v=1.):
    """Glasglocke (FM) = heller MMO-Belohnungston."""
    t = T(d); m = np.sin(2 * np.pi * f * 3.51 * t) * 1.3 * np.exp(-14 * t / d); m2 = np.sin(2 * np.pi * f * 2.0 * t) * .5 * np.exp(-8 * t / d)
    return v * np.sin(2 * np.pi * f * t + m + m2) * adsr(d, .002, 0, 6)
def sparkle(d=1., n=24, lo=2600, hi=8500, fall=1.6, scale=None):
    """Mana-Glitzern: viele winzige Glasperlen, werden duenner, im Stereofeld."""
    m = Mix(d + .4)
    for _ in range(n):
        f = mf(rng.choice(scale) + 12 * rng.integers(0, 2)) if scale else np.exp(rnd(np.log(lo), np.log(hi)))
        x = rng.uniform() ** fall; m.add(glass(f, rnd(.12, .4)), x * d, rnd(.2, 1) * (1 - .7 * x), rnd(-.9, .9))
    return norm(m.b)
def debris(d=.7, n=22, lo=300, hi=3500):
    m = Mix(d + .1)
    for _ in range(n):
        x = rng.uniform() ** 1.7; f = np.exp(rnd(np.log(lo), np.log(hi))); L = rnd(.012, .05); m.add(bp(noise(L), f * .7, f * 1.4) * adsr(L, .0006, 0, 6), .03 + x * d, rnd(.2, 1) * (1 - x), rnd(-.8, .8))
    return norm(m.b)
VOW = {'a': [(720, 90, 1), (1150, 110, .6), (2750, 170, .3), (3500, 250, .16)], 'o': [(430, 80, 1), (800, 90, .45), (2600, 170, .12), (3300, 250, .06)], 'e': [(520, 80, 1), (1850, 130, .5), (2650, 170, .4), (3600, 250, .2)]}
def choir(notes, d, a=.25, vow='a', n=6, rel=.35, v2=None, breath=.05):
    """Chor additiv: je Note n Saenger mit eigenem Vibrato, Zittern, Einsatz. v2 = Vokal am Ende."""
    m = Mix(d + .15); t = T(d)
    def env(f, vw): return sum(g / (1 + ((f - c) / (b * 1.15)) ** 2) for c, b, g in VOW[vw])
    for nt in notes:
        for k in range(n):
            f0 = mf(nt) * 2 ** (rnd(-11, 11) / 1200); vr = rnd(4.8, 6.1); vd = rnd(.004, .010); jit = np.interp(t, np.linspace(0, d, int(d * 9) + 2), rng.normal(0, .0025, int(d * 9) + 2))
            f = f0 * (1 + vd * np.sin(2 * np.pi * vr * t + rnd(0, 6)) * np.minimum(1, t / .35) + jit); ph = 2 * np.pi * np.cumsum(f) / SR
            y = np.zeros_like(t); x = np.clip(t / d, 0, 1)
            for h in range(1, int(min(26, 5200 / f0)) + 1):
                g = env(h * f0, vow); g = g * (1 - x) + env(h * f0, v2) * x if v2 else g; y += g / h ** .55 * np.sin(h * ph + h * k)
            y += breath * bp(noise(d)[:len(t)], 900, 6000)
            aa = a * rnd(.75, 1.25); e = np.clip(t / aa, 0, 1) ** 1.3 * np.clip((d - t) / (d * rel), 0, 1) ** 1.4; m.add(y * e, rnd(0, .035), rnd(.7, 1), rnd(-.75, .75))
    return norm(m.b)
def brass(notes, d, a=.05, k=2.5, top=2600, rel=.5):
    """Orchester-Blech/Braam: Saegezahn-Stapel, Helligkeit folgt der Lautstaerke."""
    m = Mix(d); t = T(d); e = np.clip(t / a, 0, 1) * np.clip((d - t) / (d * rel), 0, 1) ** 1.6
    for nt in notes:
        for c in (-9, -3, 4, 10): m.add(osc(mf(nt) * 2 ** (c / 1200) * (1 + .006 * np.exp(-t / .05)), kind='saw'), 0, 1, c / 14)
    L = [move(norm(m.b[:, c]), 180 + top * e ** 1.5, .7, True, .4) for c in (0, 1)]; return norm(sat(np.stack(L, 1) * 1.2, k) * e[:, None])
def strings(notes, d, a=.3, rel=.4, trem=0):
    m = Mix(d); t = T(d); e = np.clip(t / a, 0, 1) * np.clip((d - t) / (d * rel), 0, 1) ** 1.3
    for nt in notes:
        for c in (-8, -2, 3, 9): m.add(osc(mf(nt) * 2 ** (c / 1200) * (1 + .003 * np.sin(2 * np.pi * rnd(5, 6) * t + rnd(0, 6))), kind='saw'), 0, 1, c / 10)
    y = hp(lp(m.b, 5200), 160) * e[:, None]; return norm(y * (1 - trem * (.5 + .5 * np.sin(2 * np.pi * 13 * t)))[:, None])
def taiko(f=62, d=1.1, slap=.5):
    """Grosse Trommel: Membran-Moden + Tonhoehenfall + Fell-Klatsch + Holz."""
    t = T(d); y = np.zeros_like(t)
    for r, a, q in ((1, 1, 1), (1.59, .5, .55), (2.14, .32, .4), (2.65, .2, .3), (3.5, .12, .22)): y += a * np.sin(2 * np.pi * np.cumsum(f * r * (1 + .55 * np.exp(-t / .028))) / SR) * np.exp(-6 * t / (d * q))
    return norm(sat(y * .9, 1.8) + slap * lp(noise(d), 2600) * np.exp(-t / .012) + slap * .4 * bp(noise(d), 500, 1200) * np.exp(-t / .035))
def bell(base, d=3.):
    t = T(d); y = 0
    for r, a, q in ((.5, .8, 1), (1, .8, .75), (1.183, .5, .6), (1.506, .4, .5), (2, .5, .45), (2.514, .3, .3), (3.011, .2, .22), (4.166, .13, .16), (5.43, .1, .1)): y = y + a * np.sin(2 * np.pi * base * r * t) * np.exp(-6 * t / (d * q)) + a * .5 * np.sin(2 * np.pi * base * r * 1.0027 * t) * np.exp(-6 * t / (d * q))
    return norm(y)
def roar(d=2., f=70, k=4):
    """Energiestrahl: verzerrtes tiefes Rauschen + Saegezahn, flackert."""
    t = T(d); fl = 1 + .35 * np.interp(t, np.linspace(0, d, int(d * 28) + 2), rng.normal(0, 1, int(d * 28) + 2)); m = Mix(d)
    for p in (-.7, .7): m.add(sat(move(noise(d), glide([(0, 2600), (d * .5, 1500), (d, 350)], d), 1.1) * fl + .5 * osc(f * rnd(.99, 1.01), d, 'saw'), k), 0, 1, p)
    return norm(m.b)
def save(name, x, lufs=None):
    import soundfile as sf; sf.write(name, x.astype(np.float32), SR, subtype='PCM_16')
def master(x, lo=.5, ex=.55, air=.6):
    """Bass zaehmen, Obertoene fuer kleine Lautsprecher (Handy) erzeugen, Praesenz anheben."""
    l = lp(x, 130); p = np.max(np.abs(l)) + 1e-9
    return x - lo * l + ex * p * bp(np.tanh(l / p * 4), 160, 900) + air * hp(x, 1600)
def loud(x, phone=False):
    """Lautester 100-ms-Moment, gehoerrichtig (K-bewertet); phone=True: nur was ein Handylautsprecher wiedergibt."""
    y = hp(x, 350 if phone else 45, 4 if phone else 2); y = y + .6 * hp(y, 1500); e = (y ** 2).sum(1) / 2; n = int(.1 * SR); e = np.pad(e, (0, n)); return 10 * np.log10(np.convolve(e, np.ones(n) / n, 'valid').max() + 1e-12)
