"""Отделяет голос от музыки моделью UVR-MDX-NET-Voc_FT (ONNX). Вход: аудиофайл. Выход: vocals.wav, music.wav."""
import sys, time, numpy as np, librosa, soundfile as sf, onnxruntime as ort
src, model, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
SR, NFFT, HOP, DT, DF = 44100, 7680, 1024, 256, 3072
CH = HOP * (DT - 1); TRIM = NFFT // 2; GEN = CH - 2 * TRIM; NB = NFFT // 2 + 1
W = (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(NFFT) / NFFT)).astype(np.float32)
mix, _ = librosa.load(src, sr=SR, mono=False)
if mix.ndim == 1: mix = np.stack([mix, mix])
N = mix.shape[1]
def stft(x):  # x [2, CH] -> [2, NB, DT]
    xp = np.pad(x, ((0, 0), (NFFT // 2, NFFT // 2)), mode='reflect')
    fr = np.stack([xp[:, t * HOP:t * HOP + NFFT] * W for t in range(DT)], axis=-1)  # [2, NFFT, DT]
    return np.fft.rfft(fr, axis=1)
ENV = np.zeros(CH + NFFT, np.float32)
for t in range(DT): ENV[t * HOP:t * HOP + NFFT] += W * W
def istft(S):  # [2, NB, DT] -> [2, CH]
    fr = np.fft.irfft(S, n=NFFT, axis=1) * W[None, :, None]
    out = np.zeros((2, CH + NFFT), np.float32)
    for t in range(DT): out[:, t * HOP:t * HOP + NFFT] += fr[:, :, t]
    out /= np.maximum(ENV, 1e-8)
    return out[:, NFFT // 2:NFFT // 2 + CH]
sess = ort.InferenceSession(model, providers=['CPUExecutionProvider'])
def run(spec):  # spec [2, NB, DT] complex -> vocals spec
    x = np.stack([spec[0, :DF].real, spec[0, :DF].imag, spec[1, :DF].real, spec[1, :DF].imag])[None].astype(np.float32)
    y = sess.run(None, {'input': x})[0][0]
    o = np.zeros((2, NB, DT), np.complex64)
    o[0, :DF] = y[0] + 1j * y[1]; o[1, :DF] = y[2] + 1j * y[3]
    return o
pad = GEN - N % GEN
mp = np.concatenate([np.zeros((2, TRIM), np.float32), mix, np.zeros((2, pad + TRIM), np.float32)], 1)
res = []; t0 = time.time(); steps = list(range(0, N + pad, GEN))
for k, i in enumerate(steps):
    w = mp[:, i:i + CH]; sp = stft(w)
    v = (istft(run(sp)) - istft(run(-sp))) * 0.5  # «шумоподавление»: среднее по прямому и инвертированному входу
    res.append(v[:, TRIM:-TRIM])
    if k == 0 or k % 8 == 7: print(f'{k + 1}/{len(steps)} {time.time() - t0:.0f}s', flush=True)
voc = np.concatenate(res, 1)[:, :N] * 1.021
sf.write(outdir + '/vocals.wav', voc.T, SR); sf.write(outdir + '/music.wav', (mix - voc).T, SR)
print('done', N / SR, 's audio in', round(time.time() - t0), 's')
