#!/usr/bin/env python3
"""Musik für U-Bahnhof und Rabenstadt, komplett selbst synthetisiert (nur numpy).
Aufruf: python3 tools/music/maps56.py <bahn|raben> <ausgabe.mp3>
Alles wird im Kreis gerechnet (Noten, Hall, Echo laufen über das Ende in den Anfang), die Schleife ist nahtlos."""
import sys, subprocess, functools
import numpy as np
SR = 44100
PAD = 2048
rng = np.random.default_rng(1024)


def env(n, a, d, s, r):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-t / d))
    k = min(n, int(r * SR))
    if k: e[-k:] *= np.linspace(1, 0, k) ** 1.5
    return e.astype(np.float32)


@functools.lru_cache(None)
def tone(kind, midi, dur):
    """Ein Ton (mono), additiv und damit frei von Aliasing."""
    f = 440 * 2 ** ((midi - 69) / 12)
    tail = {'harp': .5, 'bell': 1.2, 'organ': .15, 'choir': .5, 'pad': .6}.get(kind, .06)
    n = int((dur + tail) * SR); t = np.arange(n) / SR; o = np.zeros(n, np.float32)
    def add(fr, amp, dec=None, ph=0.):
        if fr < 17000: o[:] += amp * np.sin(2 * np.pi * fr * t + ph) * (np.exp(-t / dec) if dec else 1)
    if kind == 'bass':
        for d in (-.004, .004):
            for k in range(1, 26): add(f * k * (1 + d), .5 / k, .5 / k ** .75 + .02, k * d * 90)
        return np.tanh(1.8 * o) * env(n, .002, .3, .6, .05)
    if kind == 'stab':
        for d in (-.006, 0, .006):
            for k in range(1, 30): add(f * k * (1 + d), .33 / k, .35 / k ** .5, k * d * 200)
        return o * env(n, .002, .14, .15, .06)
    if kind == 'lead':
        vib = .0035 * np.clip((t - .15) * 5, 0, 1) * np.sin(2 * np.pi * 5.4 * t)
        ph = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR
        for d in (.997, 1.003):
            for k in range(1, 22):
                if f * k < 15000: o += (.5 / k * np.exp(-k / 9) * np.sin(ph * k * d)).astype(np.float32)
        return o * env(n, .01, .4, .7, .06)
    if kind == 'harp':                                   # Cembalo: gezupft, hell, zwei Register
        for m, g in ((1, 1), (2, .45)):
            for k in range(1, 34): add(f * m * k * (1 + .00008 * k * k), g * .55 / k ** .8 * abs(np.sin(np.pi * k * .13)) * 1.6, 1.1 / k ** .55, k)
        return o * env(n, .001, 1, 1, .12)
    if kind == 'organ':
        for m, g in ((.5, .5), (1, 1), (2, .7), (3, .35), (4, .4), (6, .18), (8, .2)):
            for d in (.9985, 1.0015): add(f * m * d, .3 * g, None, m * d * 40)
        return o * env(n, .03, 1, 1, .15)
    if kind in ('choir', 'pad'):
        fm = ((620, 130, 1), (1050, 170, .5), (2700, 300, .18)) if kind == 'choir' else ((300, 700, 1), (1200, 900, .3))
        for d in (-.007, -.002, .003, .008):
            ph = 2 * np.pi * np.cumsum(f * (1 + d + .003 * np.sin(2 * np.pi * (4.7 + d * 60) * t + d * 900))) / SR
            for k in range(1, 28):
                a = sum(g * np.exp(-((f * k - c) / (2 * w)) ** 2) for c, w, g in fm) + .04 / k
                if f * k < 9000 and a > .01: o += (.4 * a * np.sin(k * ph + k * d * 700)).astype(np.float32)
        return o * env(n, .25, 1, 1, tail)
    if kind == 'bell':
        for m, g, d in ((.5, .5, 1.6), (1, 1, 1.2), (1.19, .5, .9), (1.5, .35, .8), (2, .6, .7), (2.74, .3, .4), (4.1, .2, .2)): add(f * m, .4 * g, d)
        return o * env(n, .001, 1, 1, .3)
    raise ValueError(kind)


def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4)
    return np.fft.irfft(X, len(x)).astype(np.float32)


def drums():
    D = {}
    t = np.arange(int(.32 * SR)) / SR
    D['kick'] = np.tanh(2.2 * np.sin(2 * np.pi * (46 * t + 5.2 * (1 - np.exp(-t / .028)))) * np.exp(-t / .13)) * np.minimum(1, (t[-1] - t) / .03) + .3 * np.exp(-t / .003) * rng.normal(size=t.size) * .4
    t = np.arange(int(.35 * SR)) / SR; w = rng.normal(size=t.size)
    D['snare'] = .55 * band(w, 900, 9000) * np.exp(-t / .085) + .7 * np.sin(2 * np.pi * (185 * t + 1.2 * (1 - np.exp(-t / .02)))) * np.exp(-t / .07)
    c = sum(np.where(t >= o, np.exp(-(t - o) / (.008 if o < .025 else .1)), 0) for o in (0, .012, .026))
    D['clap'] = .6 * band(w, 700, 5000) * c
    t = np.arange(int(.3 * SR)) / SR; w = band(rng.normal(size=t.size), 7500, 16000)
    D['hat'] = .55 * w * np.exp(-t / .022); D['open'] = .5 * w * np.exp(-t / .1) * np.minimum(1, (t[-1] - t) / .05)
    t = np.arange(int(.55 * SR)) / SR
    D['tom'] = np.sin(2 * np.pi * (70 * t + 2.5 * (1 - np.exp(-t / .05)))) * np.exp(-t / .2)
    t = np.arange(int(2.6 * SR)) / SR
    D['crash'] = .4 * band(rng.normal(size=t.size), 3500, 14000) * np.exp(-t / .7) * np.minimum(1, (t[-1] - t) / .3)
    # Schienenstoß: zwei metallische Schläge
    t = np.arange(int(.22 * SR)) / SR
    D['rail'] = sum(np.sin(2 * np.pi * f * t + f) * np.exp(-t / d) for f, d in ((412, .05), (987, .04), (1730, .03), (3120, .02))) * .3 + .3 * band(rng.normal(size=t.size), 1500, 6000) * np.exp(-t / .012)
    return {k: v.astype(np.float32) for k, v in D.items()}


class Song:
    def __init__(s, bpm, bars):
        s.spb = 60 / bpm * SR; s.n = int(round(bars * 4 * s.spb)); s.b = {}; s.kicks = []; s.D = drums()

    def put(s, bus, beat, x, g=1., pan=0.):
        o = s.b.setdefault(bus, np.zeros((2, s.n), np.float32)); i = int(round(beat * s.spb)) % s.n
        for c, a in ((0, np.cos((pan + 1) * np.pi / 4)), (1, np.sin((pan + 1) * np.pi / 4))):
            y = x * (g * a * 1.414); k = min(len(y), s.n - i); o[c, i:i + k] += y[:k]
            if k < len(y): o[c, :len(y) - k] += y[k:]

    def note(s, bus, kind, beat, midi, beats, g=1., pan=0.): s.put(bus, beat, tone(kind, midi, round(beats * s.spb / SR, 4)), g, pan)

    def hit(s, name, beat, g=1., pan=0.):
        s.put('kick' if name == 'kick' else 'drum', beat, s.D[name], g, pan)
        if name == 'kick': s.kicks.append(beat)

    def duck(s, depth, rel):
        d = np.ones(s.n, np.float32); m = int(rel * SR); c = 1 - depth * (1 - np.linspace(0, 1, m)) ** 1.6
        for b in s.kicks:
            i = int(round(b * s.spb)) % s.n; k = min(m, s.n - i); d[i:i + k] = np.minimum(d[i:i + k], c[:k])
        return d

    def level(s, **ziel):
        """Jede Spur auf ihre Ziel-Lautheit (Effektivwert der lauten Stellen) bringen."""
        for k, z in ziel.items():
            e = np.sqrt((s.b[k][:, :s.n // 4410 * 4410].reshape(2, -1, 4410) ** 2).mean((0, 2))); s.b[k] *= z / np.percentile(e, 90)

    def reverb(s, x, sec, lo=250, hi=6000):
        n = int(sec * 3 * SR); t = np.arange(n) / SR; o = np.empty_like(x)
        for c in (0, 1):
            ir = np.zeros(s.n, np.float32); ir[:n] = band(rng.normal(size=n).astype(np.float32), lo, hi) * np.exp(-t / (sec / 2.2)) * np.minimum(1, t / .012)
            ir /= np.sqrt((ir ** 2).sum()); o[c] = np.fft.irfft(np.fft.rfft(x[c]) * np.fft.rfft(ir), s.n)
        return o

    def echo(s, x, beats, fb=.4, reps=4):
        o = np.zeros_like(x); k = int(round(beats * s.spb)); y = x
        for i in range(1, reps + 1): y = np.roll(y[::-1], k, 1) * (1 if i == 1 else fb); o += y
        return o


def bahn():
    """132 BPM, a-Moll, 56 Takte: treibender Techno-Darksynth mit Schienenrhythmus."""
    S = Song(132, 56); prog = [45, 45, 41, 43, 45, 45, 38, 40]                     # Am Am F G | Am Am Dm E
    ch = {45: (57, 60, 64, 67), 41: (57, 60, 65, 69), 43: (59, 62, 67, 71), 38: (57, 62, 65, 69), 40: (56, 59, 64, 68)}
    hook = [(0, 76, .75), (.75, 74, .75), (1.5, 72, .5), (2, 69, 1.5), (4, 72, .75), (4.75, 74, .75), (5.5, 76, .5), (6, 79, 1.5),
            (8, 77, .75), (8.75, 76, .75), (9.5, 72, .5), (10, 69, 1.5), (12, 71, .75), (12.75, 74, .75), (13.5, 79, .5), (14, 78, .5), (14.5, 74, 1)]
    hook2 = [(0, 81, 1), (1, 79, .5), (1.5, 76, 1.5), (3.5, 76, .5), (4, 81, 1), (5, 84, .5), (5.5, 83, 1.5), (8, 81, .75), (8.75, 77, .75), (9.5, 74, 1.5), (12, 80, .75), (12.75, 76, .75), (13.5, 71, .5), (14, 76, 1.5)]
    for b in range(56):
        q = b * 4; r = prog[b % 8]; sec = b // 8                                    # 7 Teile zu 8 Takten
        brk = sec == 4; full = sec in (1, 2, 5, 6) or (sec == 3)
        fill = b % 8 == 7
        if not brk or b % 8 >= 6:
            for i in range(4):
                if not (fill and i == 3): S.hit('kick', q + i, .95)
        if sec and not brk:
            for i in (1, 3): S.hit('clap', q + i, .55); S.hit('snare', q + i, .28)
        for i in range(16):
            if not brk and (i % 4 == 2): S.hit('open', q + i / 4, .42)
            elif full: S.hit('hat', q + i / 4, .34 if i % 2 else .22, .25 * (-1) ** i)
        for o in (0, .25, 2.5, 2.75): S.hit('rail', q + o, .5 if brk or not sec else .3, -.5 if o < 1 else .5)
        if fill:
            for i in range(8): S.hit('snare' if i % 2 else 'tom', q + 2 + i / 4, .3 + i * .05, (i - 4) / 8)
        if b % 8 == 0: S.hit('crash', q, .55)
        if not brk:
            for i in range(16):
                if i % 4: S.note('bass', 'bass', q + i / 4, r - 12 + (12 if i in (3, 10, 14) else 0), .22, .8 if i % 4 == 2 else .62)
        else: S.note('bass', 'bass', q, r - 12, 3.8, .5)
        for m in ch[r]:
            S.note('pad', 'pad', q, m, 3.9, .22 if not brk else .4, (m - 63) / 14)
            if sec in (2, 3, 5, 6):
                for o in (0, .75, 1.5, 2.5, 3.25): S.note('stab', 'stab', q + o, m, .2, .3, (m - 63) / 12)
        if sec in (0, 1, 3, 4, 6):
            for i in range(16): S.note('arp', 'stab', q + i / 4, ch[r][(0, 2, 1, 3, 2, 1, 3, 2)[i % 8]] + 12, .12, .2 + .08 * (i % 4 == 0), .5 * (-1) ** i)
        if b % 4 == 0 and sec in (2, 4, 5, 6):
            for o, m, d in (hook if b % 8 == 0 else hook2):
                S.note('lead', 'lead', q + o, m - (12 if brk else 0), d * .95, .5)
                if sec == 6: S.note('lead', 'lead', q + o, m - 12, d * .95, .3)
    S.level(kick=.42, drum=.16, bass=.27, pad=.1, stab=.13, arp=.1, lead=.19); d = S.duck(.72, .3); B = S.b
    wet = S.reverb(B['lead'] * .5 + B['pad'] * .6 + B['stab'] * .3 + B['arp'] * .3 + B['drum'] * .12, 1.9)
    return S, B['kick'] + B['drum'] + d * (B['bass'] + B['pad'] + B['stab'] + B['arp'] + S.echo(B['arp'], .75) * .4 + wet * .8) + (.4 + .6 * d) * (B['lead'] + S.echo(B['lead'], .75) * .3)


def raben():
    """108 BPM, d-Moll harmonisch, 48 Takte: gotischer Darksynth mit Cembalo, Orgel, Chor und Glocken."""
    S = Song(108, 48); prog = [38, 46, 43, 45, 38, 41, 40, 45]                      # Dm Bb Gm A | Dm F Edim A
    ch = {38: (62, 65, 69), 46: (62, 65, 70), 43: (62, 67, 70), 45: (61, 64, 69), 41: (60, 65, 69), 40: (58, 64, 67)}
    mel = [(0, 74, 1.5), (1.5, 73, .5), (2, 74, 1), (3, 77, 1), (4, 77, 1.5), (5.5, 76, .5), (6, 74, 2), (8, 79, 1.5), (9.5, 77, .5), (10, 74, 1), (11, 70, 1), (12, 73, 2), (14, 76, 1), (15, 73, 1),
           (16, 81, 1.5), (17.5, 79, .5), (18, 77, 1), (19, 74, 1), (20, 81, 1.5), (21.5, 77, .5), (22, 72, 2), (24, 82, 1.5), (25.5, 79, .5), (26, 76, 1), (27, 74, 1), (28, 73, 2.5), (31, 69, 1)]
    for b in range(48):
        q = b * 4; r = prog[b % 8]; sec = b // 8; c = ch[r]; brk = sec == 3        # 6 Teile zu 8 Takten
        lo = r - 12 if r >= 43 else r
        if not brk:
            for o in ((0, 1.75, 2.5) if sec else (0, 2.5)): S.hit('kick', q + o, .95)
            for o in (1, 3): S.hit('snare', q + o, .75 if sec else .4); S.hit('clap', q + o, .3)
            for i in range(8 if sec in (0, 1) else 16):
                st = .5 if sec in (0, 1) else .25; S.hit('hat', q + i * st, .3 if i % 2 else .2, .3 * (-1) ** i)
            for i in range(8): S.note('bass', 'bass', q + i / 2, lo + (12 if i in (3, 6) else 0), .42, .85 if i % 2 == 0 else .65)
        else:
            S.hit('tom', q, .8); S.hit('tom', q + 2.5, .5); S.note('bass', 'bass', q, lo, 3.8, .5)
        if b % 8 == 7:
            for i in range(6): S.hit('tom', q + 2.5 + i / 4, .45 + i * .07, (i - 3) / 5)
        if b % 8 == 0: S.hit('crash', q, .55)
        if b % 4 == 0: S.note('bell', 'bell', q, 62 if b % 8 == 0 else 69, 3, .55 if sec in (0, 3) else .35)
        if sec != 2:                                                                # Cembalo-Läufe
            pat = (0, 1, 2, 3, 2, 1, 2, 4) if b % 2 == 0 else (4, 3, 2, 1, 2, 3, 1, 0); A = list(c) + [c[0] + 12, c[1] + 12]
            for i in range(16): S.note('harp', 'harp', q + i / 4, A[pat[i % 8]] + (12 if sec in (3, 5) and i >= 8 else 0), .24, .42 + .12 * (i % 4 == 0), .35 * (-1) ** (i // 2))
        for m in c:
            if sec in (2, 3, 4, 5): S.note('choir', 'choir', q, m, 3.9, .5 if brk else .36, (m - 65) / 12)
            S.note('organ', 'organ', q, m - 12, 3.85, .2 if sec in (0, 1) else .28, (65 - m) / 14)
            if sec in (2, 5):
                for o in (0, .75, 1.5, 2, 2.75, 3.5): S.note('stab', 'stab', q + o, m, .2, .26, (m - 65) / 10)
        if b % 8 == 0 and sec in (1, 2, 4, 5):
            for o, m, d in mel:
                if sec in (1, 4): S.note('lead', 'organ', q + o, m, d * .93, .5 if sec == 1 else .35)
                if sec in (2, 4, 5): S.note('lead', 'lead', q + o, m, d * .95, .5)
                if sec == 5: S.note('lead', 'harp', q + o, m + 12, d * .9, .4)
    S.level(kick=.4, drum=.17, bass=.24, choir=.13, organ=.1, harp=.14, stab=.1, lead=.17, bell=.09); d = S.duck(.45, .22); B = S.b
    wet = S.reverb(B['lead'] * .5 + B['choir'] * .8 + B['organ'] * .5 + B['harp'] * .4 + B['bell'] * .9 + B['stab'] * .3 + B['drum'] * .16, 2.8)
    return S, B['kick'] + B['drum'] + d * (B['bass'] + B['choir'] + B['organ'] + B['stab'] + wet * .8) + (.5 + .5 * d) * (B['harp'] + S.echo(B['harp'], .75) * .25 + B['lead'] + S.echo(B['lead'], 1) * .25 + B['bell'])


def limit(x, ceil):
    """Begrenzer mit Vorschau, im Kreis gerechnet."""
    k = 220; p = np.abs(x).max(0); m = p.copy(); s = 1
    while s < k: m = np.maximum(m, np.roll(m, s)); s *= 2
    m = np.roll(m, -k); g = np.minimum(1, ceil / np.maximum(m, 1e-6)); c = np.cumsum(np.concatenate([g[-k:], g])); g = (c[k:] - c[:-k]) / k
    return np.clip(x * g[-x.shape[1]:], -ceil, ceil)


if __name__ == '__main__':
    name, out = sys.argv[1:3]; S, x = {'bahn': bahn, 'raben': raben}[name]()
    x -= x.mean(1, keepdims=True); X = np.fft.rfft(x); f = np.fft.rfftfreq(S.n, 1 / SR); X *= 1 / (1 + (28 / np.maximum(f, .1)) ** 4); x = np.fft.irfft(X, S.n)
    x /= np.sqrt((x ** 2).mean()); x = np.tanh(x * .27) * float(sys.argv[3] if len(sys.argv) > 3 else 1); x = limit(x, .84)
    y = np.concatenate([x[:, -PAD:], x, x[:, :PAD]], 1); pcm = (np.clip(y, -1, 1).T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', out], input=pcm, check=True)
    print(name, 'len', S.n, 'Sekunden', round(S.n / SR, 2), {k: round(float(np.sqrt((v ** 2).mean())), 3) for k, v in S.b.items()})
