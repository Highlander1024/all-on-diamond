"""Treffer Runde 2: harter Einsatz in den ersten 10 ms, Koerper 100-400 Hz, nach ~150 ms Schluss, kein Hall."""
from dsp import *
def snap(v=1.):            # Knall: volle Bandbreite, 3 ms, Einsatz ohne Anstieg
    x = noise(.014); x = hp(x, 900, 1) * np.exp(-T(.014) / .0022); x[:3] *= 2.2; return norm(x) * v
def knock(f0=2200, f1=190, g=.014, d=.05, k=3): return sat(osc(sweep(f0, f1, d, g), ph=.25) * np.exp(-T(d) / (d * .28)), k)   # harter Klopfer, startet auf vollem Ausschlag
def body(f0=330, f1=92, g=.03, d=.15, k=3.5): return sat(osc(sweep(f0, f1, d, g), ph=.2) * np.exp(-T(d) / (d * .2)), k)
def grit(d=.06, f0=5200, f1=700, k=9, w=1.): return sat(move(noise(d + .01), glide([(0, f0), (d, f1)], d + .01), w), k)[int(.004 * SR):int((d + .004) * SR)] * np.exp(-T(d) / (d * .3))[:int(d * SR)]
def grit2(*a, **k):        # links/rechts verschieden = breit ohne Hall
    l, r = grit(*a, **k), grit(*a, **k); n = min(len(l), len(r)); return np.stack([l[:n], r[:n]], 1)
def finish(m, end, tail=.34, fade=.05, t0=0., tau=.011):
    """Einschlag-Huellkurve: die ersten ~12 ms stehen weit ueber dem Rest; nur Spitzen klippen; dann Tor zu."""
    x = m.b[:int(end * SR)].copy(); t = T(end)[:len(x)] - t0; e = np.where(t < 0, tail, tail + (1 - tail) * np.exp(-np.maximum(t, 0) / tau)); x = hp(x, 38, 1) * e[:, None]
    x = np.tanh(x / np.abs(x).max() * 1.5); n = int(fade * SR); x[-n:] *= (np.linspace(1, 0, n) ** 2)[:, None]; return norm(x)
def hitA(i=0, c=False):    # knackig: Klopfer + Splittern
    seed(500 + i + 20 * c); p = (1, 1.07, .94, 1.03)[i % 4]; m = Mix(.6)
    m.add(snap(), 0, 1.1).add(knock(2400 * p, 210 * p), 0, 1.).add(body(420 * p, 105, .022, .13), 0, 1.).add(grit2(.055, 5600 * p, 800), .0005, .62)
    if c: m.add(body(240, 62, .05, .26), 0, .9).add(grit2(.11, 7000, 500, 10), .012, .6).add(snap(), .026, .7).add(blade(2900, .2), .002, .22)
    return finish(m, .30 if c else .15)
def hitB(i=0, c=False):    # schwer: Knochen + Druck
    seed(540 + i + 20 * c); p = (1, 1.06, .95, 1.03)[i % 4]; m = Mix(.6)
    m.add(snap(), 0, .8).add(knock(1300 * p, 150, .018, .07, 4), 0, 1.1).add(body(340 * p, 76, .03, .2, 4), 0, 1.2).add(grit2(.08, 2400 * p, 350, 9), .0005, .6)
    for k in range(3): m.add(bp(noise(.008), 900, 3200) * adsr(.008, .0003), .007 + .009 * k, .8 - .2 * k, rnd(-.4, .4))
    if c: m.add(body(180, 48, .07, .34, 4), .001, 1.1).add(grit2(.14, 3600, 260, 10), .010, .7).add(snap(), .03, .6)
    return finish(m, .32 if c else .19, .26 if c else .34, tau=.012)
def hitC(i=0, c=False):    # scharf: Klinge reisst durch
    seed(580 + i + 20 * c); p = (1, 1.08, .93, 1.04)[i % 4]; m = Mix(.6)
    m.add(snap(), 0, 1.2).add(grit2(.07, 9000 * p, 2200, 10, .8), 0, .85).add(knock(3200 * p, 260, .011, .04), 0, .8).add(body(400 * p, 120, .02, .1), 0, .75)
    m.add(blade(3300 * p, .10), .001, .30)
    if c: m.add(grit2(.12, 11000, 1500, 10, .8), .02, .7).add(blade(2400, .26), .002, .42).add(body(210, 60, .05, .25), 0, .8)
    return finish(m, .30 if c else .15)
def fist(i=0):
    seed(620 + i); p = (1, 1.06, .95)[i % 3]; m = Mix(.5)
    m.add(snap(), 0, .9).add(knock(1500 * p, 170, .016, .06, 4), 0, 1.2).add(body(360 * p, 80, .028, .19, 4.5), 0, 1.3).add(grit2(.07, 2900 * p, 420, 9), 0, .7).add(bp(noise(.01), 1200, 3000) * adsr(.01, .0003), .008, .7)
    return finish(m, .2, .34, tau=.013)
def hammer(i=0):
    seed(640 + i); m = Mix(.8)
    m.add(snap(), 0, 1.).add(knock(1100, 120, .022, .09, 4.5), 0, 1.2).add(body(300, 55, .045, .34, 4.5), 0, 1.35).add(grit2(.13, 3400, 240, 10), 0, .75).add(modes(520, .28, 16, .8, .5), .001, .5).add(debris(.24, 14, 300, 3000), .03, .4)
    return finish(m, .40, .24, .12, tau=.012)
def rache(i=0):
    seed(660 + i); m = Mix(1.2); t = .13
    m.add(whoosh(.115, 500, 7000, 3500, .85, .5, .5), 0, .30)           # Ausholen, dann 15 ms Luft
    m.add(snap(), t, 1.2).add(knock(1700, 130, .02, .09, 5), t, 1.2).add(body(320, 50, .05, .42, 5), t, 1.45).add(grit2(.17, 7500, 260, 11), t, .85).add(snap(), t + .032, .8).add(grit2(.1, 5000, 500, 9), t + .032, .5)
    m.add(blade(1800, .4), t + .001, .42).add(debris(.25, 12), t + .04, .35)
    return finish(m, .62, .24, .16, t, .012)
def katana(i=0):
    seed(680 + i); p = (1, 1.09, .93)[i % 3]; m = Mix(.4)
    m.add(whoosh(.17, 700, 6200 * p, 1600, .42, .5, .5), 0, .6, np.linspace(-.45, .45, int(.17 * SR))).add(blade(3300 * p, .2), .06, .13)
    return m.b[:int(.27 * SR)]
def xp(i=0):
    seed(700 + i); f = mf([69, 72, 74, 76][i % 4]); m = Mix(.13); m.add(lp(osc(f, .11), 1800) * adsr(.11, .009, 0, 5), 0, .8, rnd(-.2, .2)); return m.b
def stat(x):
    e = np.sqrt(np.convolve((x ** 2).sum(1), np.ones(88) / 88, 'same')); p = e.argmax(); q = np.nonzero(e > e[p] * .1)[0][-1]; s = (x ** 2).sum(1)
    return 'Anstieg %4.1f ms | bis -20 dB %4.0f ms | Anteil erste 15 ms ab Einsatz %2.0f%%' % ((p - np.nonzero(e > e[p] * .1)[0][0]) / 44.1, (q - p) / 44.1, 100 * s[max(0, p - 220):p + 440].sum() / s.sum())
