"""Темп, такты, аккорды, тональность (из music.wav) и мелодия голоса (из vocals.wav). Пишет analysis.json.
Запуск: python analyze.py <папка с vocals.wav и music.wav> <исходный файл песни>"""
import sys, json, numpy as np, librosa
out, mixpath = sys.argv[1], sys.argv[2]
SR, HOP = 22050, 256
mus, _ = librosa.load(out + '/music.wav', sr=SR, mono=True)
voc, _ = librosa.load(out + '/vocals.wav', sr=SR, mono=True)
dur = len(mus) / SR
# --- доли: своя «ФАПЧ» по огибающей ударов (темп у трека плывёт 126→128.6, а сетка нужна на всю песню)
H2 = 64; fps = SR / H2
mix_mono = librosa.load(mixpath, sr=SR, mono=True)[0]
oe = librosa.onset.onset_strength(y=mix_mono, sr=SR, hop_length=H2, fmax=300)
oe = np.convolve(oe, np.hanning(9) / np.hanning(9).sum(), mode='same')
def scan(a, b):
    seg = oe[int(a * fps):int(b * fps)]; best = (0, 0, 0)
    for bpm_ in np.arange(122, 132, .05):
        P_ = 60 / bpm_ * fps; n = int((len(seg) - 1) / P_)
        for ph_ in np.arange(0, P_, .5):
            sc = seg[np.round(ph_ + P_ * np.arange(n)).astype(int)].mean()
            if sc > best[0]: best = (sc, bpm_, a + ph_ / fps)
    return best
dur_s = len(mix_mono) / SR
sc0, bpm0, ph0 = max(scan(a, a + 20) for a in (20, 40, 60))
loc = np.median(oe)
def track(start, P, direction):
    out_, last = [], start
    while True:
        pred = last + direction * P
        if pred < 0 or pred > dur_s: break
        i0, w = int(pred * fps), int(.06 * P * fps)
        seg = oe[max(0, i0 - w):i0 + w + 1]
        if len(seg) and seg.max() > 2.2 * loc:
            j = max(0, i0 - w) + int(np.argmax(seg)); t = .6 * (j / fps) + .4 * pred
        else: t = pred
        P = .92 * P + .08 * abs(t - last); out_.append(t); last = t
    return out_
P0 = 60 / bpm0
grid = np.array(sorted(track(ph0, P0, -1)) + [ph0] + track(ph0, P0, 1))
nb = len(grid) - 1; ivals = np.diff(grid)
per = float(np.median(ivals)); bpm = 60 / per; t0 = float(grid[0])
print('beats', nb, 'median bpm', round(bpm, 2), 'bpm by 25s:', [round(60 / np.median(ivals[(grid[:-1] >= a) & (grid[:-1] < a + 25)]), 1) for a in range(0, 200, 25)])
# --- хрома по долям: гармоническая часть музыки
harm = librosa.effects.harmonic(mus, margin=3)
C = librosa.feature.chroma_cqt(y=harm, sr=SR, hop_length=HOP, bins_per_octave=36)
cq = np.abs(librosa.cqt(harm, sr=SR, hop_length=HOP, fmin=librosa.note_to_hz('C1'), n_bins=36))  # C1..B3 — бас
fr = lambda t: min(int(t * SR / HOP), C.shape[1] - 1)
beat_chroma = np.array([C[:, fr(grid[i]):max(fr(grid[i]) + 1, fr(grid[i + 1]))].mean(1) for i in range(nb)])
bass = np.array([cq[:, fr(grid[i]):max(fr(grid[i]) + 1, fr(grid[i + 1]))].mean(1) for i in range(nb)])
bass_pc = np.zeros((nb, 12))
for k in range(36): bass_pc[:, k % 12] += bass[:, k] * (1.5 if k < 24 else .6)
# --- начало такта: смена гармонии чаще всего на сильной доле
nov = np.r_[0, np.linalg.norm(np.diff(beat_chroma / (beat_chroma.sum(1, keepdims=True) + 1e-9), axis=0), axis=1)]
low = librosa.onset.onset_strength(y=mus, sr=SR, hop_length=HOP, fmax=150)
lowb = np.array([low[fr(grid[i])] for i in range(nb)])
score = [nov[ph::4].mean() + 0.3 * lowb[ph::4].mean() / (lowb.mean() + 1e-9) * nov.mean() for ph in range(4)]
ph = int(np.argmax(score))
# --- тональность (Крумхансл)
KMAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]); KMIN = np.array([6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
tot = beat_chroma.sum(0)
cands = [(np.corrcoef(tot, np.roll(KMAJ, k))[0, 1], k, 0) for k in range(12)] + [(np.corrcoef(tot, np.roll(KMIN, k))[0, 1], k, 1) for k in range(12)]
kc, ktonic, kminor = max(cands)
scale = set(((ktonic + i) % 12) for i in ([0, 2, 3, 5, 7, 8, 10] if kminor else [0, 2, 4, 5, 7, 9, 11]))
# --- аккорды по полутактам (2 доли), Витерби со штрафом за смену
TPL = []
for r in range(12):
    for q, iv in (('', [0, 4, 7]), ('m', [0, 3, 7])):
        v = np.zeros(12); v[[(r + i) % 12 for i in iv]] = [1, .8, .8]; TPL.append((r, q, v / np.linalg.norm(v)))
segs = []
for b in range(ph % 2, nb, 2):
    ch = beat_chroma[b:b + 2].mean(0); bs = bass_pc[b:b + 2].mean(0)
    segs.append((b, ch / (np.linalg.norm(ch) + 1e-9), bs / (bs.max() + 1e-9)))
def emit(seg, t):
    r, q, v = TPL[t]; s = float(seg[1] @ v) + 0.25 * seg[2][r]
    if r not in scale: s -= .08
    ivs = [0, 3, 7] if q == 'm' else [0, 4, 7]
    for iv in ivs[1:]:
        pc = (r + iv) % 12
        if pc not in scale and not (kminor and r == (ktonic + 7) % 12 and pc == (ktonic + 11) % 12): s -= .07
    if r in scale and q == ('m' if kminor else '') and r == ktonic: s += .03
    return s
nT = len(TPL); dp = np.array([emit(segs[0], t) for t in range(nT)]); bk = []
for sgi in segs[1:]:
    e = np.array([emit(sgi, t) for t in range(nT)]); best = dp.argmax()
    stay = dp; jump = dp[best] - .12
    choice = np.where(stay >= jump, np.arange(nT), best); dp = np.maximum(stay, jump) + e; bk.append(choice)
path = [int(dp.argmax())]
for c in reversed(bk): path.append(int(c[path[-1]]))
path.reverse()
NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
chords = [{'beat': int(sg[0]), 'root': TPL[t][0], 'q': TPL[t][1], 'name': NAMES[TPL[t][0]] + TPL[t][1]} for sg, t in zip(segs, path)]
# --- громкость по тактам (для динамики) и присутствие голоса
rms = librosa.feature.rms(y=librosa.load(mixpath, sr=SR, mono=True)[0], hop_length=HOP)[0]
vr = librosa.feature.rms(y=voc, hop_length=HOP)[0]
beat_loud = np.array([rms[fr(grid[i]):max(fr(grid[i]) + 1, fr(grid[i + 1]))].mean() for i in range(nb)])
beat_voc = np.array([vr[fr(grid[i]):max(fr(grid[i]) + 1, fr(grid[i + 1]))].mean() for i in range(nb)])
# --- мелодия голоса: pYIN по 16-м долям
f0, vflag, vprob = librosa.pyin(voc, fmin=librosa.note_to_hz('E2'), fmax=librosa.note_to_hz('C6'), sr=SR, hop_length=HOP, frame_length=2048)
times = librosa.times_like(f0, sr=SR, hop_length=HOP)
midi = librosa.hz_to_midi(np.where(np.isnan(f0), 1, f0))
vgate = vr[:len(f0)] > np.percentile(vr, 40) * 0.5
steps = []; stime = []
for i in range(nb):
    for k in range(4):
        a = grid[i] + ivals[i] * k / 4; b = grid[i] + ivals[i] * (k + 1) / 4; stime.append(a)
        m = (times >= a) & (times < b) & vflag & vgate[:len(times)]
        if m.sum() >= max(1, 0.5 * ((times >= a) & (times < b)).sum()): steps.append(float(np.median(midi[m])))
        else: steps.append(None)
stime = np.array(stime); step = per / 4
# слоги: начала по огибающей голоса
von = librosa.onset.onset_detect(y=voc, sr=SR, hop_length=HOP, units='time', backtrack=False, delta=0.08)
onset_steps = set(int(np.argmin(np.abs(stime - t))) for t in von)
def snap(x):
    r = int(round(x))
    if r % 12 not in scale and abs(x - r) > .3:
        alt = r + (1 if x > r else -1)
        if alt % 12 in scale: return alt
    return r
mel = []; cur = None
for i, x in enumerate(steps):
    if x is None:
        if cur: mel.append(cur); cur = None
        continue
    p = snap(x)
    if cur and abs(p - cur['p']) == 0 and i not in onset_steps: cur['n'] += 1
    else:
        if cur: mel.append(cur)
        cur = {'s': i, 'n': 1, 'p': p}
if cur: mel.append(cur)
mel = [m for m in mel if m['n'] >= 2 or (m['s'] in onset_steps)]
# короткие «прыжки» на одну 16-ю между одинаковыми нотами — это скольжение голоса, сливаем
clean = []
for m in mel:
    if clean and m['n'] == 1 and clean[-1]['s'] + clean[-1]['n'] == m['s'] and abs(m['p'] - clean[-1]['p']) <= 2: clean[-1]['n'] += 1; continue
    clean.append(m)
res = {'bpm': round(float(bpm), 3), 'period': float(per), 't0': float(t0), 'phase': ph, 'beats': nb, 'dur': dur,
       'key': {'tonic': ktonic, 'minor': kminor, 'name': NAMES[ktonic] + (' minor' if kminor else ' major'), 'corr': round(float(kc), 3)},
       'chords': chords, 'loud': beat_loud.round(5).tolist(), 'vocal': beat_voc.round(5).tolist(),
       'melody': [{'step': m['s'], 'len': m['n'], 'p': m['p']} for m in clean], 'step': step, 'grid': grid.round(4).tolist()}
json.dump(res, open(out + '/analysis.json', 'w'))
from collections import Counter
print('bpm', res['bpm'], 'beat phase', ph, 'key', res['key'], 'melody notes', len(clean), 'pitch range', min(m['p'] for m in clean), max(m['p'] for m in clean))
print('chords:', ' '.join(c['name'] for c in chords[:48]))
print('top chords', Counter(c['name'] for c in chords).most_common(8))
