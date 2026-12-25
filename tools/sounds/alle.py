"""Alle Spielsounds (scharfe Kante vorn, darunter schwerer Bass, wenig Hall). python3 tools/sounds/alle.py . -> sfx/sounds.mp3 + js/sfxmap.js (braucht numpy, scipy, soundfile, ffmpeg)."""
import json, os, sys, subprocess, tempfile, numpy as np
from dsp import *
from hits2 import snap, knock, body, grit, grit2, finish

DM = [74, 76, 77, 81, 84, 86]; DD = [74, 78, 81, 85, 86, 90]
WAV = os.path.join(tempfile.gettempdir(), 'sprite.wav')
R = {}                                     # Name -> (Funktion(i), Anzahl Varianten, Zielpegel)
def S(name, n, L):
    def deco(f): R[name] = (f, n, L); return f
    return deco
def var(i, s=.07): return (1, 1 + s, 1 - s, 1 + s * .5, 1 - s * .5)[i % 5]
def pw(a, b, d): return np.linspace(a, b, int(d * SR))
def strike(p=1., sharp=1., heavy=1., bl=.3, bf=3300, end=.15, tail=.34, tau=.011, second=0, deb=0, t0=0., m=None):
    """Der Grundtreffer: Knall + Reissen + Klopfer + Koerper + Klinge."""
    m = m or Mix(t0 + end + .3)
    m.add(snap(), t0, 1.2 * sharp).add(grit2(.07, 9000 * p, 2200 / heavy, 10, .8), t0, .85 * sharp).add(knock(3200 * p / heavy ** .7, 260 / heavy ** .5, .011 * heavy, .04 * heavy ** .5), t0, .8)
    m.add(body(400 * p / heavy ** .35, 120 / heavy ** .75, .02 * heavy, .1 * heavy ** 1.2), t0, .75 * heavy ** .5)
    if bl: m.add(blade(bf * p, min(end, .10 * heavy)), t0 + .001, bl)
    if second: m.add(snap(), t0 + .028, .7 * second).add(grit2(.12, 11000, 1500 / heavy, 10, .8), t0 + .022, .7 * second)
    if deb: m.add(debris(.12 + .2 * deb, int(6 + 14 * deb)), t0 + .03, .35 * deb)
    return finish(m, t0 + end, tail, min(.16, end * .35), t0, tau)
def big(d=1.6, sharp=1., low=1., fire=.0, metal=.0, wet=.14, deb=1., ro=.25):
    """Grosser Einschlag: gleiche harte Kante, darunter Druckwelle; wenig Hall."""
    m = Mix(d); m.add(snap(), 0, 1.5 * sharp).add(grit2(.16, 11000, 700, 11, .9), 0, 1.1 * sharp).add(knock(1900, 120, .02, .09, 5), 0, 1.3).add(body(330, 46, .05, .5, 5), 0, 1.35 * low).add(sub(74, 27, min(d, 1.3), .7), .004, .75 * low)
    m.add(snap(), .03, .8 * sharp).add(grit2(.22, 6000, 260, 10), .03, .6)
    if ro: m.add(roar(min(d, 1.1), 73) * np.exp(-T(min(d, 1.1)) * 4)[:, None], .01, ro)
    if deb: m.add(debris(min(d * .6, .9), int(26 * deb), 250, 4200), .05, .35 * deb)
    if metal: m.add(blade(1500, min(d, 1.4)), .001, metal)
    if fire: m.add(flames(min(d, 1.3)), .02, fire)
    e = .3 + .7 * np.exp(-T(d) / .03); m.b *= e[:len(m.b), None]; x = np.tanh(m.b / np.abs(m.b).max() * 1.5); return hall(x, 1.1, .5, .012, wet)[:int(d * SR)]
def flames(d=1.):
    t = T(d); fl = np.interp(t, np.linspace(0, d, int(d * 22) + 2), rng.uniform(.4, 1.3, int(d * 22) + 2)); m = Mix(d)
    for q in (-.6, .6): m.add(sat(move(noise(d), glide([(0, 700), (d * .3, 1500), (d, 300)], d) * fl, 1.0) * fl, 3) * np.minimum(1, t / .03) * np.clip((d - t) / (d * .5), 0, 1), 0, .8, q)
    for _ in range(int(d * 34)): m.add(crack(rnd(.003, .012), 2000, 9000), rnd(0, d * .9), rnd(.2, .9), rnd(-.8, .8))
    return norm(m.b)
def spark(d=.1, n=10, v=1.):               # Lichtbogen
    m = Mix(d + .05)
    for _ in range(n): m.add(crack(rnd(.002, .008), 2500, 14000), rnd(0, d), rnd(.3, 1), rnd(-.6, .6))
    f = np.repeat(np.exp(rng.uniform(np.log(400), np.log(5000), int(d / .006) + 2)), int(.006 * SR))[:int(d * SR)]; m.add(sat(osc(f, kind='saw') * np.exp(-T(d)[:len(f)] / (d * .4)), 3), 0, .45); return norm(m.b) * v
def bolt(d=.9, v=1.):                      # Blitzeinschlag
    m = Mix(d); m.add(snap(), 0, 1.6).add(grit2(.06, 14000, 3000, 12, .9), 0, 1.1)
    t = 0
    for k in range(5): t += rnd(.008, .022); m.add(snap(), t, .9 - .13 * k, rnd(-.6, .6))
    m.add(spark(.45, 34), .01, .5).add(body(300, 50, .04, .3, 4.5), 0, .9)
    r = lp(noise(d), 420) * np.interp(T(d), np.linspace(0, d, 14), rng.uniform(.2, 1, 14)) * np.exp(-T(d) * 3 / d); return norm(m.add(pan(norm(r)), .04, .55).b)
def shard(d=.5, n=16, lo=2200, hi=8000, v=1.):   # Eis / Glas
    m = Mix(d + .3)
    for _ in range(n): x = rng.uniform() ** 1.5; f = np.exp(rnd(np.log(lo), np.log(hi))); m.add(modes(f, rnd(.05, .22), 6, .9, .8), x * d, rnd(.2, 1) * (1 - .6 * x), rnd(-.8, .8)).add(crack(.006, 3000, 12000), x * d, .4, rnd(-.8, .8))
    return norm(m.b) * v
def draw(d=.35):                           # Klinge wird gezogen
    t = T(d); x = move(noise(d), glide([(0, 1800), (d, 8500)], d), .22) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .7; m = Mix(d + .6); m.add(crack(.008, 2500, 9000), 0, .6).add(norm(x), .01, .6).add(blade(2900, .6), d * .85, .4); return norm(m.b)
def gl(ns, gap=.05, d=.7, w=.25): 
    m = Mix(gap * len(ns) + d + .1)
    for k, n in enumerate(ns): m.add(glass(mf(n), d), k * gap, 1, (k / max(1, len(ns) - 1) * 2 - 1) * w)
    return norm(m.b)
def wind(d, lo, pk, end, at=.4, w=.5, br=.45): return whoosh(d, lo, pk, end, at, w, br)
def thud(f=170, g=50, d=.25): return thump(f, g, d, .05, 2.6)
def caw(p=1.):
    d = .2; t = T(d); f = (820 - 300 * (t / d) ** 1.5) * p * (1 + .05 * np.sin(2 * np.pi * 63 * t)); s = sat(osc(f, kind='saw') + .7 * noise(d) * (.6 + .4 * np.sin(2 * np.pi * 63 * t)), 3)
    return norm((bp(s, 1000, 1900) + .6 * bp(s, 2500, 3800)) * adsr(d, .012, .05, 3))

def wucht(d=.4, f0=190, f1=48, g=.05, k=2.4, rum=0., ex=.9):
    """Bassschlag: Tonhoehe stuerzt von f0 auf f1, dann steht der Druck. ex = Obertoene (Handy), rum = Grollen."""
    t = T(d); s = osc(sweep(f0, f1, d, g), ph=0); u = np.maximum(0, t - min(.07, d * .07)); e = .52 * np.exp(-u / (d * .14)) + .48 * np.exp(-u / (d * .34)); e *= np.clip((d - t) / (d * .25), 0, 1)
    y = sat(s, k) * e + ex * bp(np.tanh(4 * s + 1.2), 170, 800) * np.exp(-t / (d * .12))
    if rum: y += rum * norm(lp(noise(d), 85, 3)) * np.minimum(1, t / .02) * np.clip(1 - t / d, 0, 1) ** 1.6
    return norm(y)
# Bass je Klang: (Zeitpunkt, Staerke relativ zur Spitze, Start-Hz, Ziel-Hz, Dauer, Grollen). Vorbild: Bass 8-11 dB ueber den Mitten.
W = {}
def bass(names, *hits):
    for n in names.split(): W[n] = hits
bass('hit dhit', (0, 1.6, 190, 58, .24, 0)); bass('crit dcrit', (0, 2.1, 200, 50, .42, .15)); bass('light', (0, 1., 200, 72, .1, 0))
bass('punch', (0, 1.7, 175, 52, .28, 0)); bass('pcrit', (0, 2.2, 190, 44, .5, .2)); bass('ham', (0, 1.8, 165, 47, .34, .1)); bass('hcrit', (0, 2.3, 180, 41, .58, .25))
bass('light1', (0, .8, 200, 60, .2, 0)); bass('scut', (.02, .7, 190, 62, .16, 0)); bass('rt1', (0, 1.1, 190, 56, .26, 0)); bass('sbig', (.06, 1.1, 190, 52, .36, .1)); bass('shing iai1 st3', (.025, 1.0, 200, 54, .36, .1))
bass('hcross', (.03, .8, 200, 60, .2, 0), (.068, 1.5, 200, 44, .5, .2)); bass('iai2', (.03, 2., 220, 40, .75, .3)); bass('st1', (.07, .8, 190, 58, .2, 0), (.14, .9, 200, 54, .3, 0)); bass('st4', (0, 2.1, 210, 40, .9, .3))
bass('uq1', (0, 2.4, 200, 36, 1.05, .4)); bass('kq1', (0, 2.2, 200, 38, .95, .35)); bass('gp0', (0, .9, 180, 56, .24, 0)); bass('gp3', (0, 2.3, 190, 36, 1., .4)); bass('gp4', (0, 2., 190, 42, .6, .2))
bass('rt2', (.05, 1.5, 200, 50, .3, 0), (.12, 2., 210, 40, .8, .3)); bass('ew0', (.2, 1.7, 180, 44, .6, .25)); bass('ew2', (0, 1.9, 200, 41, .85, .3)); bass('ez0', (0, 2.6, 190, 42, .8, .3))
bass('uimp', (0, 2.2, 210, 36, .9, .35)); bass('ub', (0, 2.6, 220, 31, 2., .5)); bass('uc', (0, 1.4, 150, 40, .9, .2)); bass('ff0', (0, 2., 200, 38, .9, .3)); bass('ff1', (0, 2.6, 220, 31, 1.8, .5))
bass('lh1', (0, 2.6, 220, 30, 2.1, .5)); bass('ky1', (0, 2.2, 200, 37, 1., .4)); bass('ky2', (0, 1.3, 160, 44, .5, .1)); bass('kick', (.1, 2.6, 230, 32, 1.5, .45)); bass('utier', (.9, 2.1, 200, 34, 1.5, .4))
bass('boom', (0, 1.3, 170, 48, .42, .25)); bass('boomB', (0, 1.9, 190, 38, 1.1, .4)); bass('quake', (0, 2., 160, 35, 1.2, .5)); bass('thunder', (.003, 1.7, 180, 38, 1.1, .4)); bass('tstrike', (.042, 1.9, 190, 36, 1.3, .4)); bass('gcrush', (.11, 1.9, 190, 38, .9, .4))
bass('forest', (0, 2., 200, 36, 1.2, .4)); bass('nova', (.45, 2.1, 200, 35, 1.4, .4)); bass('holy', (.32, 2.1, 200, 35, 1.5, .4)); bass('divine', (1., 2.2, 210, 32, 1.9, .4)); bass('rage', (0, 1.1, 170, 46, .5, .2)); bass('hurt', (0, 1., 160, 54, .26, 0)); bass('fin', (0, .9, 140, 44, .5, 0))
bass('aura0 aura1 aura2', (.7, 1.6, 190, 38, 1., .3)); bass('pow2', (1.05, 1.7, 200, 36, 1.1, .3)); bass('evo2', (1., 1.3, 190, 40, 1., .2)); bass('evo3', (1., 2.1, 210, 33, 1.8, .4))
bass('great', (0, 2., 230, 41, .5, .25), (.055, .9, 120, 46, .3, 0)); bass('spell', (0, 1.5, 260, 50, .36, .1))
bass('ue0', (0, 2., 190, 40, .9, .4)); bass('ue1', (0, 1., 105, 44, .32, 0)); bass('ue2', (0, 2.6, 220, 31, 1.6, .5)); bass('tq0', (0, 1.2, 150, 48, .4, 0))
bass('tq2', (0, 2., 210, 40, .5, .2), (.12, 2.2, 200, 36, .6, .2), (.24, 2.7, 220, 30, 1.6, .5)); bass('ez1', (0, 1.4, 190, 47, .42, .15)); bass('fq1', (0, 2.1, 210, 40, .8, .3)); bass('fq2', (0, 2.6, 220, 31, 1.5, .5))
# ---------------- Treffer ----------------
@S('hit', 5, -16.3)
def _(i): return strike(var(i))
@S('crit', 3, -12.6)
def _(i): return strike(var(i), 1, 1.5, .4, 2700, .3, .26, .012, 1)
@S('light', 3, -29)
def _(i): return strike(var(i) * 1.25, 1, .7, .15, 3900, .08, .25)
@S('dhit', 4, -17)
def _(i): return strike(var(i) * 1.15, 1.2, .8, .4, 3900, .13)
@S('dcrit', 2, -13)
def _(i): return strike(var(i) * 1.1, 1.2, 1.25, .5, 3100, .26, .26, .011, 1)
@S('punch', 4, -15.8)
def _(i):
    seed(1000 + i); m = Mix(.6); m.add(bp(noise(.012), 1000, 4200) * adsr(.012, .0003), .007, .8); return strike(var(i) * .9, 1.05, 1.5, 0, end=.18, tail=.3, m=m)
@S('pcrit', 2, -12.4)
def _(i):
    m = Mix(.8); m.add(bp(noise(.014), 900, 4200) * adsr(.014, .0003), .008, .9); return strike(var(i) * .85, 1.1, 2.2, 0, end=.3, tail=.26, tau=.013, second=.9, deb=.5, m=m)
@S('ham', 3, -14.8)
def _(i):
    m = Mix(.6); m.add(modes(620 * var(i), .2, 14, .8, .6), .001, .35); return strike(var(i) * .8, 1, 2., 0, end=.24, tail=.26, deb=.4, m=m)
@S('hcrit', 2, -12.2)
def _(i):
    m = Mix(.9); m.add(modes(480 * var(i), .32, 16, .8, .6), .001, .45); return strike(var(i) * .75, 1.1, 2.7, 0, end=.4, tail=.24, tau=.013, second=1, deb=.8, m=m)
R['kyland'] = (R['hcrit'][0], 1, -12.2); W['kyland'] = W['hcrit']    # Kyras Ulti: Landung behaelt den vollen Bass
@S('great', 4, -11.8)                        # Rojhat's Rache: Zweihaender schlaegt durch, Stahl + Bodendruck, zweiter Ruck
def _(i):
    p = var(i); m = Mix(.8); m.add(modes(410 * p, .34, 16, .85, .55), .001, .4).add(grit2(.16, 4200, 180, 11), .004, .7).add(knock(900 * p, 85, .03, .12, 5), .055, .9).add(debris(.26, 12, 250, 2600), .06, .4)
    return strike(p * .72, 1.15, 3., .35, 1500, .42, .3, .015, .8, m=m)
@S('spell', 4, -15.5)                        # Dean's Darmbakterien: dunkler Zauber platzt auf, blubbert kurz nach
def _(i):
    p = var(i); m = Mix(.6); m.add(sat(osc(glide([(0, 900 * p), (.05, 170), (.16, 95)], .16), kind='saw') * adsr(.16, .001, 0, 4), 3), 0, .55).add(shard(.06, 4, 1200, 3600), .004, .25)
    for k in range(3): L = .045; m.add(osc(glide([(0, rnd(190, 280)), (L, rnd(520, 800))], L)) * adsr(L, .004, 0, 3), .05 + .04 * k, .6 - .13 * k, rnd(-.5, .5))
    return strike(p * .85, .9, 1.7, 0, end=.24, tail=.42, m=m)
@S('light1', 3, -19)
def _(i):
    m = Mix(.5); m.add(spark(.11, 14), .002, .7); return strike(var(i) * 1.1, 1.2, 1.1, 0, end=.2, tail=.34, m=m)
@S('zap', 3, -30)
def _(i): return spark(.09, 9)
@S('burn', 2, -42)
def _(i): return flames(.14)
# ---------------- Schwuenge ----------------
@S('slash', 4, -29)
def _(i): p = var(i); m = Mix(.3); m.add(wind(.17, 700, 6400 * p, 1600), 0, .6, pw(-.45, .45, .17)).add(blade(3300 * p, .2), .06, .15); return m.b
def kat(i, n):
    p = (1, 1.19, 1.45)[n] * var(i, .04); s = (-1) ** n; d = .12 + .03 * (n == 2); m = Mix(.32); m.add(wind(d, 1100, 7200 * p, 2400, .3), 0, .6, pw(-.4 * s, .4 * s, d)).add(blade(3000 * p, .16 + .08 * n), .03, .22)
    if n == 2: m.add(grit2(.05, 10000, 2500), .03, .25)
    return m.b
for n in range(3): R[f'kat{n}'] = ((lambda n: lambda i: kat(i, n))(n), 2, -28 + n)
@S('jab', 3, -31)
def _(i): return wind(.14, 350, 1700 * var(i), 500, .45, .8, .15)
@S('dslash', 3, -28.5)
def _(i): p = var(i); m = Mix(.25); [m.add(wind(.085, 1500, 8200 * p * (1 + .1 * k), 2800, .35), .05 * k, .6, (-.4, .4)[k]).add(blade(4100 * p, .1), .05 * k + .02, .16) for k in (0, 1)]; return m.b
@S('sbig', 2, -20)
def _(i): p = var(i); m = Mix(.6); m.add(wind(.2, 400, 5200 * p, 1100, .38), 0, .5, pw(-.5, .5, .2)).add(strike(p, 1, 1.4, .6, 2300, .34, .28), .06, .8); return m.b
@S('shing', 4, -19)
def _(i): p = var(i, .1); m = Mix(.5); m.add(wind(.09, 900, 9000 * p, 3000, .5), 0, .45, pw(-.6, .6, .09)).add(strike(p * 1.1, 1.2, 1.1, .8, 3000, .36, .3), .025, .9); return m.b
@S('hswing', 2, -28)
def _(i): return wind(.26, 170, 1300 * var(i), 260, .45, .8, .15)
@S('hthrow', 1, -25)
def _(i):
    m = Mix(.6); [m.add(wind(.11, 280, 1900, 500, .5, .7, .3), .085 * k, .9 - .09 * k, (-1) ** k * .5) for k in range(6)]; return m.b
@S('gswing', 2, -22)
def _(i): p = var(i); m = Mix(.6); m.add(wind(.42, 140, 1500 * p, 260, .5, .8, .2), 0, .8, pw(-.5, .5, .42)).add(wind(.26, 900, 6800 * p, 2200, .6, .4), .08, .28).add(blade(1700 * p, .4), .18, .16).add(spark(.2, 9), .12, .10); return m.b
@S('dash', 2, -30)
def _(i): m = Mix(.25); m.add(wind(.17, 600, 4600 * var(i), 1200, .25, .6, .3), 0, .8, pw(.3, -.3, .17)).add(gl([86], .01, .14), .01, .08); return m.b
@S('scut', 3, -23)
def _(i): p = var(i, .1); m = Mix(.25); m.add(wind(.08, 1400, 8600 * p, 2600, .4), 0, .5, (-.4, .4, 0)[i % 3]).add(strike(p * 1.2, 1.1, .8, .5, 3700, .13, .3), .02, .8); return m.b
# ---------------- Dunkles / rote Waffen ----------------
@S('scast', 1, -25)
def _(i): m = Mix(.45); m.add(suck(.16, 400, 6500), 0, .5).add(strings([50, 57], .32, .02, .8), .13, .25).add(choir([57], .3, .03, 'o', 4, .8), .13, .3).add(crack(.02, 2500, 11000), .16, .5); return m.b
@S('hcross', 2, -15)
def _(i): p = var(i); m = Mix(.6); [m.add(wind(.08, 1200, 8200 * p, 2600, .5), .035 * k, .4, (-.6, .6)[k]) for k in (0, 1)]; m.add(strike(p, 1.2, 1.4, .7, 2700, .3, .28), .03, .8).add(strike(p * .9, 1.2, 1.9, .7, 2300, .4, .26), .068, 1.); return m.b
@S('hrise0', 1, -16)
def _(i): m = Mix(1.3); [m.add(taiko(52, .5, .5), .16 * k, .9 - .1 * k) for k in (0, 1)]; m.add(brass([33, 38, 45], .9, .05, 3, 2600), .16, .35).add(choir([50, 57, 62], .95, .08, 'a', 5, .7), .16, .4).add(blade(2900, .8), .17, .35).add(blade(4000, .7), .21, .25); return hall(m.b, 1., .6, .01, .12)
@S('hrise1', 1, -19)
def _(i): m = Mix(.6); m.add(suck(.3, 250, 8000), 0, .5).add(draw(.24), .03, .5); return m.b
@S('forest', 1, -12.5)
def _(i): m = Mix(1.5); m.add(big(1.2, 1.1, 1., deb=1.2), 0, 1.); [m.add(strike(1 + .1 * k, 1.1, .9, .9, 2300 + 420 * k, .4, .3), .075 * k + .02, .55 - .07 * k, (-1) ** k * .6) for k in range(4)]; m.add(choir([50, 57, 62, 65], .9, .02, 'a', 4, .85), .02, .22); return m.b
@S('rage', 1, -20)
def _(i): m = Mix(.8); m.add(roar(.6, 82) * np.exp(-T(.6) * 4)[:, None], 0, .7).add(snap(), 0, 1.).add(choir([50, 57], .6, .02, 'a', 4, .85), 0, .3).add(blade(2400, .4), 0, .25); return m.b
@S('toxic', 1, -29)
def _(i):
    m = Mix(.35)
    for k in range(5): L = rnd(.04, .07); m.add(osc(glide([(0, rnd(220, 380)), (L, rnd(800, 1300))], L)) * adsr(L, .004, 0, 3), .045 * k, .6, rnd(-.5, .5))
    return m.add(wind(.28, 300, 900, 250, .3, .8, 0), 0, .4).b
@S('raven', 2, -24)
def _(i): m = Mix(.7); m.add(caw(var(i)), 0, .8, -.2).add(caw(var(i) * .93), .17, .65, .25); [m.add(wind(.07, 300, 1300, 400, .4, .8, .1), .02 + .08 * k, .3, (-1) ** k * .5) for k in range(4)]; return hall(m.b, .8, .6, .015, .16)
@S('book', 2, -24)
def _(i):
    m = Mix(.6)
    for k in range(4): m.add(crack(.03, 1800, 7000), .026 * k, .5 - .08 * k, -.3 + .2 * k)
    m.add(choir([57 + 3 * i, 62 + 3 * i], .42, .06, 'oa'[i], 5, .6, breath=.5), .03, .45).add(wind(.25, 500, 5200, 1500, .6, .4), .03, .3).add(sparkle(.3, 9, scale=DM), .08, .3); return m.b
@S('nova', 1, -12.5)
def _(i): m = Mix(2.1); m.add(suck(.45, 180, 6000), 0, .35).add(choir([57, 63, 69, 75], .47, .3, 'o', 5, .05, 'a'), 0, .3).add(big(1.5, 1.1, 1., wet=.18), .45, 1.).add(choir([50, 57, 63, 69], 1.3, .02, 'a', 5, .8), .45, .3).add(shard(.7, 22, 1500, 6000), .47, .25); return m.b
@S('holy', 1, -12)
def _(i): m = Mix(2.6); m.add(choir([62, 66, 69, 74], .5, .02, 'a', 5, .5), 0, .35).add(gl([86, 90, 93, 98], .04, .6), 0, .2).add(suck(.32, 500, 9000), 0, .35).add(big(1.5, 1.2, .9, wet=.18, metal=.3), .32, 1.).add(choir([62, 69, 74, 78, 81], 2., .04, 'a', 6, .8), .33, .42).add(bell(mf(62), 2.2), .32, .22).add(sparkle(1.4, 30, scale=DD), .4, .16); return m.b
@S('tstrike', 1, -12.5)
def _(i): m = Mix(2.); m.add(spark(.04, 6), 0, .3).add(bolt(1.5), .04, 1.).add(big(1.4, 1.1, 1.1, wet=.12), .042, .8); return m.b
@S('divine', 1, -12)
def _(i): m = Mix(4.4); m.add(choir([50, 57, 62, 64, 69], 1.02, .7, 'o', 6, .03, 'a'), 0, .4).add(strings([62, 69, 74], 1.02, .8, .03), 0, .12).add(suck(1., 200, 8000), 0, .22).add(big(1.8, 1.1, 1.1, metal=.4, wet=.2), 1., 1.).add(choir([50, 57, 62, 66, 69, 74, 78], 3.2, .04, 'a', 6, .8), 1.01, .5); [m.add(bell(mf(n), 2.4), 1. + .5 * k, .32 - .05 * k) for k, n in enumerate((38, 45, 50))]; m.add(sparkle(2., 36, scale=DD), 1.1, .14); return hall(m.b, 1.8, .6, .02, .16)
# ---------------- Explosionen, Blitz, Erde, Feuer ----------------
@S('boom', 2, -21)
def _(i): return big(.45, 1.05, .7, .25, wet=.05, deb=.5)
@S('boomB', 1, -13.5)
def _(i): return big(1.4, 1.1, 1., .3, wet=.13)
@S('quake', 1, -14)
def _(i): m = Mix(1.4); m.add(big(1.2, .9, 1.25, wet=.08, deb=1.3, ro=.15), 0, 1.).add(debris(1., 34, 200, 2200), .08, .45); return m.b
@S('thunder', 1, -13.5)
def _(i): m = Mix(1.5); m.add(bolt(1.3), 0, 1.).add(big(1., 1., 1., wet=.08), .003, .7); return m.b
@S('grav', 1, -21)
def _(i): d = .9; t = T(d); m = Mix(1.); m.add(move(noise(d), glide([(0, 5200), (d, 160)], d), .6) * (t / d) ** 1.2, 0, .5).add(osc(glide([(0, 240), (d, 34)], d), kind='saw') * (t / d) * .4, 0, .4).add(choir([57, 58], .9, .5, 'o', 4, .1), 0, .3); return m.b
@S('gcrush', 1, -13.5)
def _(i): m = Mix(1.1); m.add(suck(.11, 400, 5000), 0, .4).add(big(.9, 1.1, 1.1, wet=.08, deb=1.4, ro=.15), .11, 1.); return m.b
@S('ffc', 1, -19)
def _(i): m = Mix(.85); m.add(suck(.72, 200, 6000), 0, .4).add(flames(.75) * np.linspace(.1, 1, int(.75 * SR))[:, None] ** 1.5, 0, .7).add(choir([50, 57, 62], .72, .5, 'o', 4, .04, 'a'), 0, .25); return m.b
@S('ff0', 1, -10.5)
def _(i): m = Mix(1.2); m.add(strike(.8, 1.1, 2.4, 0, end=.4, tail=.3), 0, .8).add(flames(1.1), .01, .75).add(wind(.5, 400, 4200, 700, .2), 0, .35); return m.b
@S('ff1', 1, -8.5)
def _(i): m = Mix(2.); m.add(big(1.8, 1.2, 1.2, .5, metal=.2, wet=.18), 0, 1.).add(brass([26, 38, 45], 1.2, .02, 2.5, 2400), 0, .22); return m.b
@S('lh0', 1, -16)
def _(i):
    d = 1.6; m = Mix(1.7); m.add(suck(d, 150, 8500), 0, .35).add(choir([57, 62, 69, 74], d, 1.2, 'o', 5, .02, 'a'), 0, .42).add(sparkle(d, 34, fall=.5, scale=DM), 0, .18); t, g = .25, .3
    while t < d: m.add(glass(mf(88), .3), t, .22, rnd(-.5, .5)).add(taiko(70, .3, .4), t, .15 + .2 * t / d); t += g; g = max(.06, g * .75)
    return m.add(spark(1.4, 40) * np.linspace(.1, 1, int(1.45 * SR))[:, None], .15, .22).b
@S('lh1', 1, -8.5)
def _(i): m = Mix(3.2); m.add(bolt(1.4), 0, .8).add(big(2.2, 1.2, 1.3, metal=.4, wet=.2), 0, 1.).add(brass([33, 40, 45], 1.7, .05, 2.6, 1800), .02, .3).add(choir([57, 62, 65, 69, 74], 2.4, .04, 'a', 6, .8), .02, .4).add(sparkle(1.6, 26, scale=DM), .1, .12); return m.b
@S('ky0', 1, -20)
def _(i): m = Mix(.6); m.add(suck(.45, 250, 6500), 0, .5).add(spark(.4, 16) * np.linspace(.2, 1, int(.45 * SR))[:, None], .03, .35).add(wind(.2, 300, 3800, 800, .5), .38, .5); return m.b
@S('ky1', 1, -9.5)
def _(i): m = Mix(1.1); m.add(bolt(.8), 0, .8).add(big(.9, 1.1, 1., metal=.3, wet=.08), 0, .9); return m.b
@S('ky2', 1, -14)
def _(i): m = Mix(.7); m.add(taiko(64, .6, .7), 0, .9).add(snap(), 0, .6).add(choir([69, 76], .26, .015, 'e', 5, .5, 'a'), 0, .5).add(suck(.5, 400, 8000), .03, .4); return m.b
@S('kick', 1, -8.5)
def _(i): m = Mix(1.7); m.add(wind(.11, 900, 9000, 6000, .85), 0, .5, pw(-.6, 0, .11)).add(big(1.4, 1.3, 1.2, metal=.25, wet=.12, deb=1.3), .1, 1.).add(bolt(.6), .12, .3); return m.b
# ---------------- Faehigkeiten Q / E ----------------
@S('iai0', 1, -29)
def _(i): m = Mix(.3); m.add(crack(.01, 1800, 8000), 0, .8).add(blade(2400, .2), .008, .3).add(suck(.15, 600, 4000), .02, .15); return m.b
@S('iai1', 1, -19)
def _(i): return R['shing'][0](1)
@S('iai2', 1, -10.5)
def _(i): m = Mix(.8); m.add(wind(.07, 1200, 9000, 4000, .7), 0, .4).add(strike(.9, 1.2, 2.2, .8, 2100, .55, .26, .013, 1), .03, 1.); return m.b
@S('uq0', 1, -23)
def _(i): m = Mix(.3); m.add(suck(.2, 140, 2600), 0, .7); return m.b
@S('uq1', 1, -9)
def _(i): m = Mix(1.1); m.add(big(1., 1.15, 1.2, wet=.06, deb=1.2, ro=.12), 0, 1.); return m.b
@S('uq2', 1, -22)
def _(i): m = Mix(.8); m.add(wind(.55, 1600, 700, 160, .05, .8, .2), 0, .6).add(choir([50, 57], .6, .02, 'o', 4, .85), 0, .4).add(gl([74, 81], .04, .4), 0, .12); return m.b
@S('kq0', 1, -25)
def _(i): return wind(.3, 220, 2200, 500, .5, .8, .25)
@S('kq1', 1, -9)
def _(i): m = Mix(1.); m.add(big(.9, 1.1, 1.1, metal=.3, wet=.08), 0, 1.).add(spark(.25, 20), .01, .4); return m.b
@S('st0', 1, -20)
def _(i): m = Mix(.45); m.add(wind(.14, 900, 9000, 2400, .3), 0, .7, pw(-.7, .7, .14)).add(blade(3200, .35), .03, .4).add(grit2(.05, 10000, 2500), .02, .3); return m.b
@S('st1', 1, -18)
def _(i): m = Mix(.6); m.add(wind(.28, 700, 7600, 1500, .38), 0, .7, np.sin(pw(-1.5, 4.7, .28)) * .8).add(strike(1.1, 1., 1., .8, 2800, .3), .07, .5, -.5).add(strike(1.2, 1., 1., .8, 3500, .3), .14, .45, .5); return m.b
@S('st2', 1, -18)
def _(i):
    d = 1.6; m = Mix(1.8); e = np.minimum(1, T(d) / .2) * np.clip((d - T(d)) / .5, 0, 1); f = 1700 * 2 ** (.45 * np.sin(2 * np.pi * 4.5 * T(d))); m.add(norm(move(noise(d), f, .4)) * e, 0, .45, np.sin(2 * np.pi * 2.2 * T(d)) * .7).add(norm(move(noise(d), f * .25, .6)) * e, 0, .35)
    for k in range(9): m.add(blade(3000 + 150 * (k % 4), .18), .1 + .15 * k, .17, (-1) ** k * .7).add(wind(.1, 1400, 8000, 2800, .4), .1 + .15 * k, .22, (-1) ** k * .6)
    return m.b
@S('st3', 2, -18)
def _(i): return R['shing'][0](2 + i)
@S('st4', 1, -10)
def _(i): m = Mix(1.); m.add(big(.8, 1.2, .9, metal=.5, wet=.1, deb=.7), 0, 1.).add(wind(.3, 6000, 5000, 900, .08), 0, .4); return m.b
@S('ez0', 1, -12)
def _(i): m = Mix(1.3); m.add(snap(), 0, .7).add(shard(.55, 26), 0, .7).add(wind(1.1, 250, 1500, 300, .3, .7, .2), 0, .5).add(gl([81, 86, 93], .05, .9), .02, .16); return hall(m.b, 1., .9, .01, .12)
@S('ez1', 1, -15)                          # kleiner Glut-Knall sprengt die Kristalle
def _(i): m = Mix(.8); m.add(strike(.95, 1., 1.6, 0, end=.24, tail=.34), 0, .9).add(flames(.4), .01, .45).add(shard(.3, 14), .005, .35); return m.b
@S('ez2', 1, -26)
def _(i): m = Mix(.9); m.add(gl([86, 93], .07, .7), 0, .6).add(flames(.25), .05, .2); return m.b
@S('gp0', 1, -20)
def _(i): m = Mix(.3); m.add(crack(.03, 900, 6000), 0, 1.4).add(grit2(.06, 5000, 900), 0, .6).add(thud(180, 60, .2), 0, .6); return m.b
@S('gp1', 2, -25)
def _(i): return pan(wind(.24, 200, 1700 * var(i), 350, .45, .8, .2), pw(-.6, .6, .24) * (-1) ** i)
@S('gp2', 1, -20)
def _(i): m = Mix(.4); m.add(wind(.24, 300, 4200, 700, .25), 0, .7).add(thud(180, 55, .2), 0, .6).add(crack(.015, 1500, 6000), 0, .5); return m.b
@S('gp3', 1, -11.5)
def _(i): return big(1., 1.1, 1.15, wet=.07, deb=1.5, ro=.1)
@S('gp4', 1, -15)
def _(i): m = Mix(.8); m.add(modes(640, .5, 12, .8, .5), .002, .4); return strike(.8, 1.2, 2.4, 0, end=.5, tail=.26, second=.8, m=m)
@S('rt0', 1, -24)
def _(i): m = Mix(.5); m.add(caw(), 0, .7); [m.add(wind(.07, 350, 1700, 500, .4, .8, .15), .03 + .075 * k, .5, (-1) ** k * .5) for k in range(4)]; return m.b
@S('rt1', 1, -21)
def _(i): return strike(1.15, 1, .9, .5, 3300, .16)
@S('rt2', 1, -10.5)
def _(i): m = Mix(.9); m.add(suck(.06, 900, 9000), 0, .4); [m.add(strike(1. + .1 * k, 1.1, 1.7, .7, 2600, .4, .28), .05 + .07 * k, .9, (-.6, .6)[k]) for k in (0, 1)]; m.add(spark(.2, 16), .05, .35).add(caw(.95), .2, .25); return m.b
@S('ew0', 1, -13)
def _(i): m = Mix(.8); m.add(wind(.24, 300, 3000, 1500, .8), 0, .35); [m.add(shard(.05, 4, 1800 + 250 * k, 4500 + 400 * k), .03 * k, .35 + .05 * k, -.7 + .2 * k) for k in range(8)]; m.add(strike(.9, .9, 1.6, .4, 2600, .3), .2, .7); return m.b
@S('ew1', 3, -28)
def _(i): m = Mix(.25); m.add(modes(2700 * var(i, .15), .18, 8, .9, .8), 0, .6).add(snap(), 0, .4); return m.b
@S('ew2', 1, -10.5)
def _(i): m = Mix(1.1); m.add(big(.7, 1.2, .8, wet=.06, deb=.3, ro=.08), 0, .8).add(shard(.6, 36), .003, .75); return hall(m.b, .8, .9, .01, .1)
# Urek E "Koenigsaura": 0 Ausbruch, 1 Druckpuls (alle 0,45 s), 2 Entladung, 3 Zusammenziehen (0,2 s)
@S('ue0', 1, -11.5)
def _(i): m = Mix(1.3); m.add(big(1., 1.1, 1.1, .2, wet=.08, deb=.8), 0, 1.).add(roar(1., 62) * np.exp(-T(1.) * 3.2)[:, None], .01, .45).add(wind(.6, 260, 2600, 500, .2, .8, .2), 0, .45).add(choir([38, 45, 50], .9, .03, 'o', 4, .85), .01, .22); return m.b
@S('ue1', 3, -23)
def _(i): m = Mix(.36); m.add(thump(120 * var(i), 46, .3, .06, 1.8), 0, .8).add(wind(.26, 160, 620, 200, .25, .8, 0), 0, .3); return lp(m.b, 1500)
@S('ue2', 1, -8.5)
def _(i): m = Mix(2.); m.add(big(1.7, 1.3, 1.25, .25, metal=.2, wet=.12, deb=1.4), 0, 1.).add(bolt(.8), .005, .35).add(roar(1.2, 58) * np.exp(-T(1.2) * 2.6)[:, None], .01, .35).add(brass([26, 33, 38], 1.1, .02, 2.8, 1900), 0, .28); return m.b
@S('ue3', 1, -21)
def _(i): m = Mix(.21); m.add(suck(.185, 120, 5200), 0, .8).add(osc(glide([(0, 38), (.185, 120)], .185), kind='saw') * (T(.185) / .185) ** 2, 0, .35); return m.b   # 15 ms Luft vor dem Schlag
# Urek geladene Q "Titanenbruch": 0 Ladung voll, 1 Ausholen (0,34 s), 2 drei Druckwellen bei 0 / 0,12 / 0,24 s
@S('tq0', 1, -18)
def _(i): m = Mix(.9); m.add(taiko(62, .5, .5), 0, .8).add(spark(.25, 16), .01, .35).add(gl([74, 81], .05, .5), .02, .22).add(choir([50, 57], .6, .03, 'o', 4, .85), 0, .3); return m.b
@S('tq1', 1, -18)
def _(i): d = .32; m = Mix(.34); m.add(suck(d, 110, 4600), 0, .8).add(osc(glide([(0, 34), (d, 130)], d), kind='saw') * (T(d) / d) ** 1.6, 0, .4).add(spark(.28, 14) * np.linspace(.1, 1, int(.33 * SR))[:, None], .01, .3); return m.b
@S('tq2', 1, -8)
def _(i):
    m = Mix(2.2); [m.add(strike(.8 - .06 * k, 1.2, 2.6 + .2 * k, 0, end=.3, tail=.28, deb=.6), .12 * k, .75 + .1 * k, (-.3, .3)[k]) for k in (0, 1)]
    return m.add(big(1.7, 1.35, 1.3, .1, metal=.25, wet=.1, deb=1.5), .24, 1.1).add(bolt(.7), .245, .3).b
# Kyra geladene Q "Glut & Frost": 0 Ausholen (0,2 s), 1 Eis-Einschlag, 2 Feuer sprengt das Eis
@S('fq0', 1, -21)
def _(i): m = Mix(.2); m.add(wind(.185, 240, 3200, 2200, .85, .7, .25), 0, .7).add(suck(.185, 200, 6000), 0, .35); return m.b
@S('fq1', 1, -10.5)
def _(i): m = Mix(1.1); m.add(strike(.8, 1.2, 2.6, .3, 2300, .4, .28), 0, 1.).add(shard(.55, 34, 1500, 7000), .003, .6).add(modes(740, .5, 16, .8, .6), .002, .25); return m.b
@S('fq2', 1, -8.5)
def _(i): m = Mix(1.9); m.add(big(1.6, 1.3, 1.25, .75, wet=.1, deb=1.2), 0, 1.).add(shard(.5, 30, 1600, 7500), .004, .4).add(roar(1., 64) * np.exp(-T(1.) * 3)[:, None], .01, .3); return m.b
# ---------------- Ulti ----------------
@S('uc', 1, -15)
def _(i):
    m = Mix(1.7); m.add(taiko(54, .9, .6), 0, .9).add(snap(), 0, .6).add(suck(.5, 180, 7000), .02, .35).add(choir([50, 57, 62, 65], 1.3, .3, 'o', 6, .5, 'a'), 0, .45).add(draw(.26), .24, .5).add(sparkle(.9, 24, fall=.8, scale=DM), .05, .18); [m.add(taiko(70, .4, .5), x, .35) for x in (.5, .72, .88, 1.)]; return hall(m.b, 1.2, .6, .015, .12)
@S('uc1', 1, -20)
def _(i): m = Mix(1.9); m.add(bell(mf(50), 1.8), .3, .5).add(choir([62, 69, 74, 77], 1.4, .4, 'a', 6, .5), 0, .5).add(strings([50, 57, 62], 1.3, .6, .4), 0, .15); return hall(m.b, 1.4, .7, .02, .15)
@S('uc2', 1, -18)
def _(i): m = Mix(2.); m.add(brass([26, 38, 45], 1.5, .5, 2.4, 2200), 0, .4).add(choir([69, 74, 77, 81], 1.6, .4, 'e', 6, .5, 'a'), 0, .45); [m.add(taiko(48, .9, .6), x, .6) for x in (0, .25, .5)]; return hall(m.b, 1.4, .7, .02, .15)
@S('ub', 1, -7.5)
def _(i): m = Mix(3.2); m.add(big(2.2, 1.35, 1.1, metal=.55, wet=.18), 0, 1.).add(choir([50, 57, 62, 65, 69, 74], 2.5, .03, 'a', 6, .8), .01, .38).add(brass([26, 38, 45, 50], 1.5, .02, 2.2, 2600), 0, .28).add(roar(1.3, 73) * np.interp(T(1.3), (0, .03, .6, 1.3), (0, 1, .5, 0))[:, None], .02, .16).add(sparkle(1.8, 36, scale=DM), .12, .13); return m.b
@S('ub1', 1, -16)
def _(i): m = Mix(2.8); m.add(bell(mf(50), 2.6), 0, .5).add(choir([62, 69, 74, 77, 81], 2.4, .04, 'a', 6, .8), 0, .5).add(sparkle(1.6, 24, scale=DM), .1, .15); return hall(m.b, 1.6, .7, .02, .15)
@S('ub2', 1, -14)
def _(i): m = Mix(3.4); [m.add(bell(mf(n), 2.4), x, .4) for n, x in ((45, .0), (50, .45), (38, .9))]; m.add(brass([26, 33, 38, 45], 2., .04, 2.8, 2600), 0, .4).add(choir([74, 77, 81, 86], 2.8, .15, 'e', 6, .75, 'a'), .02, .4).add(bolt(1.4), .05, .25); [m.add(taiko(48, 1., .6), x, .55) for x in (.45, .68, .9)]; return hall(m.b, 1.8, .7, .02, .16)
@S('uimp', 1, -9.2)
def _(i): return strike(.8, 1.4, 3., .5, 1700, .7, .24, .014, 1, .8)
@S('utier', 1, -13)
def _(i): m = Mix(3.2); m.add(suck(.9, 160, 8000), 0, .3).add(choir([50, 57, 62, 66], .92, .7, 'o', 6, .03, 'a'), 0, .4).add(big(1.6, 1.1, 1., metal=.5, wet=.18), .9, 1.).add(choir([62, 66, 69, 74, 78], 2.1, .04, 'a', 6, .8), .91, .45).add(gl([74, 78, 81, 86, 90, 93], .08, 1.), 1., .22).add(bell(mf(50), 2.1), .9, .3); return m.b
@S('pow1', 1, -19)
def _(i): m = Mix(1.7); m.add(suck(.45, 300, 7000), 0, .25).add(choir([57, 62, 69], 1.2, .4, 'o', 5, .5, 'a'), 0, .45).add(gl([88, 93, 100], .05, 1.), .43, .3).add(snap(), .45, .5).add(blade(3600, .8), .45, .3); return hall(m.b, 1.2, .8, .015, .15)
@S('pow2', 1, -13.5)
def _(i): m = Mix(2.4); m.add(suck(1., 200, 8000), 0, .35).add(choir([50, 57, 62, 65], 1.05, .7, 'o', 6, .05, 'a'), 0, .45).add(flames(1.), .1, .3).add(big(1.2, 1.1, 1., .5, metal=.4, wet=.15), 1.05, 1.).add(choir([57, 62, 65, 69, 74], 1.3, .03, 'a', 6, .8), 1.05, .4); return m.b
def aura(k):
    m = Mix(2.2); m.add(suck(.7, 200, 7000), 0, .3).add(choir([50, 57, 62], .72, .5, 'o', 5, .04, 'a'), 0, .4).add(spark(1.1, 26 + 8 * k), .1, .2).add(bolt(1.), .7, .55 + .1 * k).add(big(1. + .2 * k, 1.1, .9 + .1 * k, .0 + .25 * (k > 0), metal=.3, wet=.12), .7, .9)
    if k: m.add(flames(1.2), .2, .25).add(choir([57, 62, 65, 69], 1.4, .03, 'a', 6, .8), .7, .25 + .12 * k)
    if k > 1: m.add(brass([26, 33, 38], 1.3, .03, 2.8, 2300), .7, .3).add(bell(mf(45), 1.4), .7, .25)
    return m.b
for k in range(3): R[f'aura{k}'] = ((lambda k: lambda i: aura(k))(k), 1, -15 + 1.5 * k)
@S('fin', 1, -14)
def _(i): m = Mix(2.); [m.add(taiko(50, .9, .5), x, v) for x, v in ((0, .9), (.42, .75), (.85, .5), (1.15, .55), (1.4, .6), (1.58, .7), (1.7, .8))]; m.add(choir([50, 57, 62, 65, 69], 1.86, 1.3, 'o', 7, .02, 'a'), 0, .5).add(draw(.3), .6, .5).add(suck(1., 180, 9000), .85, .4).add(brass([26, 38], 1.86, 1.4, 2.4, 2200, .03), 0, .3); return m.b
# ---------------- Belohnung / Menue ----------------
@S('xp', 5, -43.5)
def _(i): f = mf([69, 72, 74, 76, 77][i]); m = Mix(.13); m.add(lp(osc(f, .11), 1800) * adsr(.11, .009, 0, 5), 0, .8, rnd(-.2, .2)); return m.b
@S('perf', 3, -28)
def _(i): m = Mix(.5); m.add(gl([81 + (0, 2, 5)[i], 93 + (0, 2, 5)[i]], .02, .35), 0, .7).add(snap(), 0, .25); return m.b
@S('coin', 2, -33)
def _(i): m = Mix(.35); m.add(modes(3100 * var(i), .22, 8, .7, .8), 0, .5).add(modes(4100 * var(i), .25, 7, .7, .8), .045, .4); return m.b
@S('pickup', 1, -30)
def _(i): return hall(gl([81, 86, 93], .045, .4), .8, .8, .008, .15)
@S('heal', 1, -24)
def _(i): m = Mix(1.2); m.add(choir([62, 69, 74, 78], .9, .12, 'a', 5, .7), 0, .4).add(gl([74, 78, 81, 86], .06, .7), 0, .4).add(sparkle(.7, 16, scale=DD), .1, .3); return hall(m.b, 1.2, .8, .01, .2)
@S('level', 1, -20)
def _(i): m = Mix(1.9); [m.add(glass(mf(n + 12), 1.1), .04 * k, .3, (k - 2) * .25) for k, n in enumerate((62, 69, 74, 78, 81))]; m.add(taiko(70, .6, .4), 0, .5).add(snap(), 0, .3).add(choir([62, 69, 74, 78], 1.3, .05, 'a', 5, .75), 0, .3).add(sparkle(.9, 20, scale=DD), .06, .18); return hall(m.b, 1.4, .8, .012, .2)
@S('click', 2, -35)
def _(i): m = Mix(.2); m.add(glass(mf(81 + 2 * i), .13), 0, .35).add(crack(.01, 1500, 6000), 0, .3).add(thump(340, 190, .04, .02, 1.2), 0, .3); return m.b
@S('up0', 1, -27)
def _(i): m = Mix(.8); m.add(gl([81, 86, 88], .045, .4), 0, .6).add(blade(3600, .25), 0, .15); return hall(m.b, .9, .8, .01, .15)
@S('up1', 1, -23)
def _(i): m = Mix(1.2); m.add(snap(), 0, .4).add(gl([74, 81, 86, 90], .045, .8), 0, .6).add(blade(3000, .5), 0, .3).add(thud(150, 60, .2), 0, .4).add(sparkle(.6, 12, scale=DD), .1, .2); return hall(m.b, 1.2, .8, .01, .18)
@S('up2', 1, -18)
def _(i): m = Mix(1.8); m.add(strike(1, 1, 1.5, .6, 2600, .4), 0, .7).add(gl([74, 78, 81, 86, 90, 93], .045, 1.), .03, .45).add(choir([62, 66, 69, 74], 1.3, .04, 'a', 5, .75), 0, .4).add(sparkle(.9, 22, scale=DD), .1, .2); return hall(m.b, 1.5, .8, .012, .2)
@S('up3', 1, -14)
def _(i): m = Mix(2.); m.add(big(1.2, 1.2, 1., metal=.6, wet=.14), 0, 1.).add(brass([26, 38, 45], 1.1, .02, 2.8, 2400), 0, .3).add(choir([57, 62, 65, 69, 74], 1.5, .03, 'a', 6, .8), 0, .4).add(gl([74, 81, 86, 89, 93], .05, .9), .08, .25); return m.b
@S('evo2', 1, -14)
def _(i): m = Mix(2.9); m.add(suck(1., 200, 8000), 0, .28).add(choir([62, 66, 69], 1.01, .8, 'o', 5, .03, 'a'), 0, .35).add(sparkle(1., 24, fall=.5, scale=DD), 0, .2).add(big(1.1, 1.1, .8, metal=.6, wet=.15, deb=.5), 1., .85).add(choir([62, 66, 69, 74, 78], 1.8, .04, 'a', 6, .8), 1., .45).add(gl([74, 78, 81, 86, 90, 93], .06, 1.1), 1.04, .35); return m.b
@S('evo3', 1, -11.5)
def _(i): m = Mix(3.6); m.add(suck(1., 120, 8000), 0, .32).add(choir([50, 57, 62, 65], 1.01, .8, 'o', 6, .03, 'a'), 0, .4); [m.add(taiko(50, .5, .4), x, .6) for x in (0, .33, .62, .8, .92)]; m.add(big(1.9, 1.3, 1.2, metal=.7, wet=.18), 1., 1.).add(brass([26, 38, 45, 53], 1.8, .02, 2.6, 2500), 1., .36).add(choir([57, 62, 65, 69, 74], 2.4, .03, 'a', 7, .8), 1., .45).add(gl([74, 81, 86, 89, 93], .07, 1.2), 1.14, .2).add(bell(mf(38), 2.3), 1., .25); return m.b
@S('chest', 1, -26)
def _(i): m = Mix(1.2); m.add(crack(.03, 700, 3500), 0, .5).add(modes(900, .2, 10, .8, .6), 0, .25).add(gl([79, 83, 86, 91], .05, .7), .04, .6).add(sparkle(.6, 14, scale=[79, 83, 86, 91]), .08, .3); return hall(m.b, 1.2, .8, .01, .2)
@S('reroll', 1, -29)
def _(i):
    m = Mix(.6); t, g = 0, .03
    for k in range(7): m.add(modes(2600 + 160 * k, .05, 5, .9, .8), t, .5, -.6 + .2 * k).add(crack(.01, 2500, 9000), t, .5); t += g; g *= 1.08
    return m.add(gl([88], .01, .25), t, .5).b
@S('achieve', 1, -21)
def _(i): m = Mix(2.); m.add(gl([74, 78, 81, 86, 90], .055, 1.1), 0, .5).add(choir([62, 66, 69, 74], 1.4, .06, 'a', 5, .7), .1, .4).add(taiko(66, .6, .4), .1, .4).add(blade(2800, .7), .1, .2); return hall(m.b, 1.5, .8, .012, .22)
@S('check', 1, -21)
def _(i): m = Mix(1.4); m.add(snap(), 0, .4).add(gl([84, 88, 91, 96], .05, .8), 0, .6).add(thud(170, 62, .2), 0, .5).add(sparkle(.7, 16, scale=[84, 88, 91, 96]), .1, .3); return hall(m.b, 1.2, .8, .012, .2)
@S('win', 1, -15)
def _(i): m = Mix(4.); [m.add(taiko(56, .9, .5), x, .7) for x in (0, .3, .6)]; [m.add(brass(c, d, .03, 2., 3000), x, .4) for c, d, x in (([50, 57, 62], .3, 0), ([52, 59, 64], .3, .3), ([50, 57, 62, 66, 69], 2.6, .6))]; m.add(choir([62, 66, 69, 74, 78, 81], 2.8, .06, 'a', 7, .7), .6, .5).add(gl([86, 90, 93, 98], .09, 1.3), .65, .25).add(bell(mf(50), 2.6), .6, .25).add(sparkle(2., 34, scale=DD), .7, .18); return hall(m.b, 1.8, .7, .02, .2)
# ---------------- Warnung / Welt ----------------
@S('hurt', 2, -20)
def _(i): p = var(i); m = Mix(.4); m.add(strike(p * .75, .8, 1.8, 0, end=.24, tail=.34), 0, .9).add(norm(bp(noise(.12), 500, 1500)) * adsr(.12, .002), 0, .35); return m.b
@S('siren', 1, -17)
def _(i):
    m = Mix(2.1); t = T(1.6)
    for k in (0, 1): m.add(brass([38, 45, 46] if k else [38, 45, 50], .75, .06, 3, 2400, .4), .8 * k, .5).add(taiko(50, .9, .6), .8 * k, .8)
    return hall(m.add(osc(460 + 170 * np.abs(np.sin(np.pi * t / .8)), kind='saw') * np.sin(np.pi * t / 1.6) ** .5 * .5, 0, .16).b, 1.2, .5, .015, .16)
@S('elite', 1, -18)
def _(i): m = Mix(1.7); [m.add(taiko(58, .7, .6), x, v) for x, v in ((0, .8), (.16, .5), (.32, 1.))]; m.add(brass([50, 57, 62], 1., .02, 2.6, 2800), .32, .5).add(choir([62, 69, 74], 1.1, .04, 'a', 5, .75), .32, .35).add(blade(2200, .9), .32, .3); return hall(m.b, 1.3, .6, .015, .16)
@S('voice', 3, -33)
def _(i): m = Mix(.45); f = rnd(165, 215); [m.add(choir([57 + rng.integers(-2, 4)], .09, .015, 'aoe'[rng.integers(3)], 2, .5, breath=.2), .085 * k, .7) for k in range(3 + i % 2)]; return m.b
@S('bvoice', 3, -23)
def _(i):
    m = Mix(.7)
    for k in range(4): x = choir([36 + rng.integers(-2, 3)], .16, .015, 'oa'[rng.integers(2)], 3, .5, breath=.3); m.add(sat(x, 4), .12 * k, .6).add(roar(.14, 60) * np.hanning(int(.14 * SR))[:, None], .12 * k, .25)
    return hall(m.b, .7, .3, .01, .12)
@S('death', 1, -14)
def _(i): m = Mix(2.8); m.add(big(1.3, 1., 1.2, metal=.5, wet=.15), 0, 1.).add(choir([50, 53, 57, 62], 2.4, .04, 'a', 6, .85, 'o'), 0, .45).add(brass([26, 33, 38], 2., .03, 2.4, 1500), 0, .3).add(bell(mf(38), 2.4), .1, .3); return m.b
@S('chime', 1, -25)
def _(i): m = Mix(2.); [m.add(glass(mf(n), 1.2) + .3 * bell(mf(n), 1.2), .42 * k, .6, (k - 1) * .25) for k, n in enumerate((76, 72, 67))]; return hall(m.b, 1.4, .8, .02, .25)
@S('radar', 1, -26)
def _(i): m = Mix(.8); m.add(glass(mf(88), .6), 0, .6).add(wind(.5, 400, 2600, 700, .3, .6, .2), 0, .25); return hall(m.b, 1., .7, .015, .2)
@S('runway', 1, -27)
def _(i): m = Mix(.6); [m.add(glass(mf(86), .13), .16 * k, .6).add(crack(.01, 1500, 6000), .16 * k, .3) for k in range(3)]; return m.b
@S('spot', 1, -21)
def _(i): m = Mix(1.4); m.add(strike(.8, .9, 1.4, 0, end=.2), 0, .6).add(modes(560, .5, 14, .8, .5), 0, .3).add(gl([84, 88, 91, 96], .05, .9), .25, .35).add(choir([72, 76, 79], .9, .25, 'a', 5, .5), .1, .3); return hall(m.b, 1.2, .7, .012, .18)
@S('roul', 1, -25)
def _(i):
    m = Mix(3.2); t, g = 0., .035
    while t < 2.: m.add(modes(2900 * rnd(.95, 1.05), .05, 6, .9, .7), t, .4, .5 * np.sin(t * 9)).add(crack(.008, 2500, 9000), t, .5, .5 * np.sin(t * 9)); t += g; g *= 1.11
    [m.add(modes(1500, .06, 6, .9, .6), t + .09 * k, .5 - .2 * k) for k in (0, 1)]; return m.add(gl([79, 83, 86, 91], .05, .8), t + .16, .6).b
@S('disco', 1, -17)
def _(i):
    B = 60 / 118 / 4; m = Mix(1.9)
    for k in range(9):
        x = k * B
        if k % 4 == 0: m.add(thump(180, 48, .22, .05, 2.4), x, .9).add(snap(), x, .4)
        if k == 4: [m.add(bp(noise(.13), 900, 3500) * adsr(.13, .001, 0, 6), x + .011 * c, .5) for c in range(3)]
        m.add(hp(noise(.08), 8000) * adsr(.08, .0005, 0, 5 if k % 4 == 2 else 12), x, .3)
        if k < 8: b = [40, 52, 50, 52, 43, 45, 47, 52][k]; m.add(lp(osc(mf(b), B * .9, 'saw'), 1300) * adsr(B * .9, .002, 0, 3), x, .5)
    return hall(m.add(brass([64, 68, 71, 76], .55, .01, 1.8, 4500), 8 * B, .5).add(gl([88, 92, 95], .03, .5), 8 * B, .2).b, .9, .7, .01, .15)

def to(x, L):
    x = pan(x); x = x * 10 ** ((L - loud(x)) / 20); p = np.abs(x).max(); return x if p < .96 else x * .96 / p
# Runde 23/24 (Playtest): weniger Bass bei allen Treffern ausser Q, E und Ulti. Name -> (Faktor auf die Bassstaerke, Pegelausgleich dB, damit die Kante gleich laut bleibt)
LEICHT = {n: (.6, -1.) for n in 'boomB nova holy tstrike forest divine'.split()}                 # seltene, grosse Einschlaege
LEICHT.update({n: (.3, -2.) for n in 'light light1 great spell scut sbig hcross boom'.split()})   # normale Treffer: noch leichter
LEICHT.update({n: (.3, -3.2) for n in 'hit dhit crit dcrit punch pcrit ham hcrit'.split()})
def render(name):
    f, n, L = R[name]; out = []; wk, dl = LEICHT.get(name, (1, 0)); L += dl
    for i in range(n):
        seed(abs(hash_(name)) % 99991 + 131 * i); x = pan(f(i)); x = hp(x, 32); x = x / np.abs(x).max()
        for t0, v, f0, f1, d, r in W.get(name, ()):         # Bass ausserhalb der Einschlag-Huellkurve (bleibt stehen), 5 ms spaeter (die Kante bleibt scharf)
            q = int((t0 + .005) * SR); y = pan(wucht(d, f0 * var(i, .03), f1 * var(i, .03), rum=r)) / 1.41 * v * wk * .62; x = np.concatenate([x, np.zeros((max(0, q + len(y) - len(x)), 2))]); x[q:q + len(y)] += y
        if name in W: x = norm(sat(x / np.abs(x).max(), 1.5) + .25 * hp(x / np.abs(x).max(), 1500))   # weich zusammendruecken: dichter, ohne harte Verzerrung
        if L > -20.5 and len(x) > .6 * SR: x = norm(limit(x, 1.5, 1.))
        x = to(x, L); e = np.max(np.abs(x), 1); k = np.nonzero(e > .004 * e.max())[0]; x = x[:k[-1] + 1]; z = min(len(x), int(.02 * SR)); x[-z:] *= np.linspace(1, 0, z)[:, None]; out.append(x)
    return name, out
def hash_(s): h = 7; [h := (h * 31 + ord(c)) % 1000003 for c in s]; return h
def sprite(res, out):
    """Alle Clips in eine MP3; Marker (Knack) bei 0,1 s gleicht die Encoder-Verzoegerung der Browser aus."""
    gap = .06; t = .5; M = {}; parts = []
    for k, v in res.items():
        M[k] = []
        for x in v: M[k].append([round(t, 4), round(len(x) / SR, 4)]); parts.append((int(round(round(t, 4) * SR)), x)); t += len(x) / SR + gap
    b = np.zeros((int((t + .2) * SR), 2)); b[int(.1 * SR):int(.1 * SR) + 3] = .95
    for i, x in parts: b[i:i + len(x)] += x
    save(WAV, b)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', WAV, '-codec:a', 'libmp3lame', '-b:a', '224k', '-map_metadata', '-1', out + '/sfx/sounds.mp3'], check=True)
    open(out + '/js/sfxmap.js', 'w').write('/* automatisch erzeugt: Name -> [[Start s, Laenge s], ...] in sfx/sounds.mp3; mark = Knack zum Ausrichten */\nwindow.SFXMAP = ' + json.dumps({'src': 'sfx/sounds.mp3', 'mark': .1, 'c': M}, separators=(',', ':')) + ';\n')
    return t
if __name__ == '__main__':
    import os
    from multiprocessing import Pool
    out = sys.argv[1]; os.makedirs(out + '/sfx', exist_ok=True)
    with Pool(3) as p: res = dict(p.map(render, R, chunksize=2))
    print(len(res), 'Namen', sum(map(len, res.values())), 'Clips', round(sprite(res, out), 1), 's', os.path.getsize(out + '/sfx/sounds.mp3') // 1024, 'KB')
    for k, v in res.items():
        d = loud(v[0]) - R[k][2] - LEICHT.get(k, (1, 0))[1]
        if abs(d) > .8: print('Pegel weicht ab', k, round(d, 1))
