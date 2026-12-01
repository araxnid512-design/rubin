"""Озвучивает notes.json сэмплами рояля Salamander (те же, что в игре): педаль, стерео по высоте, зал. Пишет WAV."""
import sys, json, numpy as np, librosa, soundfile as sf
out, samples, wav = sys.argv[1], sys.argv[2], sys.argv[3]
SR = 44100
D = json.load(open(out + '/notes.json')); notes, pedal = D['notes'], D['pedal']
NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
smp = {}
for m in range(21, 109, 3):
    y, _ = librosa.load(f'{samples}/{NAMES[m % 12]}{m // 12 - 1}.mp3', sr=SR, mono=True); smp[m] = y
end = max(n[0] + n[1] for n in notes) + 4
L = np.zeros(int(end * SR) + SR); R = np.zeros_like(L)
def pedal_up(t):
    for a, b in pedal:
        if a <= t < b: return b
    return t
for t, d, p, v, h in notes:
    base = min(smp, key=lambda b: abs(b - p)); rate = 2 ** ((p - base) / 12)
    off = max(t + max(d, .08), pedal_up(t + d)) if h is not None else t + d
    ln = int((off - t + 1.2) * SR); src = smp[base]
    idx = np.arange(int(ln * rate)) if False else np.arange(ln) * rate
    idx = idx[idx < len(src) - 1]
    i0 = idx.astype(int); fr = idx - i0; y = src[i0] * (1 - fr) + src[i0 + 1] * fr
    env = np.ones(len(y)); k = int((off - t) * SR)
    if k < len(y): env[k:] = np.exp(-np.arange(len(y) - k) / (SR * (.12 if p >= 48 else .2)))
    vel = v / 127; g = (.1 + .9 * vel) ** 1.6 * .5
    # тембр: тихие ноты темнее (простой однополюсный фильтр)
    a = np.exp(-2 * np.pi * (900 + 9000 * vel * vel) / SR); yy = y * env * g
    try:
        from scipy.signal import lfilter; yy = lfilter([1 - a], [1, -a], yy)
    except Exception: pass
    pan = np.clip((p - 64) / 44, -1, 1) * .5; s = int(t * SR); e = min(s + len(yy), len(L))
    L[s:e] += yy[:e - s] * (1 - pan) ** .5; R[s:e] += yy[:e - s] * (1 + pan) ** .5
# зал: короткая искусственная реверберация
n = int(2.2 * SR); rng = np.random.default_rng(1)
ir = rng.standard_normal((2, n)) * np.exp(-np.arange(n) / (SR * .45))[None]; ir[:, :int(.012 * SR)] = 0
def conv(x, h):
    N = 1 << int(np.ceil(np.log2(len(x) + len(h)))); return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N)[:len(x)]
wl = conv(L, ir[0]); wr = conv(R, ir[1]); k = .045
Lo, Ro = L + wl * k, R + wr * k
pk = max(np.abs(Lo).max(), np.abs(Ro).max()); Lo, Ro = Lo / pk * .89, Ro / pk * .89
sf.write(wav, np.stack([Lo, Ro], 1), SR)
print('rendered', round(len(L) / SR, 1), 's')
