"""Свои звуки, вторая часть (синтез, без чужих записей): шаги по траве, гравию и по мокрому, ветер (кольцо),
тревожный фон боя (кольцо: низкий гул и редкие удары, как сердце). Запуск из stand/: python3 tools/make_sfx2.py
(нужен ffmpeg). Первая часть — tools/make_sfx.py."""
import numpy as np, wave, subprocess, os, tempfile
SR = 44100
rng = np.random.default_rng(11)
OUT = "assets/audio"


def env(n, a=0.002, d=0.08):
    t = np.arange(n) / SR
    return np.minimum(t / a, 1.0) * np.exp(-t / d)


def noise(n, lo, hi, r=rng):
    x = r.standard_normal(n)
    f = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1 / SR)
    f[(fr < lo) | (fr > hi)] = 0
    y = np.fft.irfft(f, n)
    return y / (np.abs(y).max() + 1e-9)


def tone(n, f, d):
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t / d)


def save(name, x, gain=0.8, q=3):
    x = x / (np.abs(x).max() + 1e-9) * gain
    fd, tmp = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-c:a", "libvorbis", "-q:a", str(q), f"{OUT}/{name}.ogg"], check=True)
    os.remove(tmp)


for i in range(1, 5):   # трава: мягкий шорох стеблей, глухой мягкий удар
    n = int(SR * 0.28)
    k = rng.uniform(0.9, 1.1)
    sw = noise(n, 1800, 7500) * env(n, 0.03 * k, 0.07 * k)
    x = 0.8 * sw + 0.35 * tone(n, 95 * k, 0.025) + 0.3 * noise(n, 200, 900) * env(n, 0.002, 0.02)
    save(f"step_grass_{i}", x, 0.55)
for i in range(1, 5):   # гравий: хруст — частые мелкие щелчки камешков
    n = int(SR * 0.22)
    k = rng.uniform(0.9, 1.1)
    x = 0.4 * tone(n, 120 * k, 0.02) + 0.3 * noise(n, 300, 1500) * env(n, 0.001, 0.02)
    for c in range(int(rng.integers(14, 24))):
        at = int(rng.uniform(0.0, 0.11) * SR)
        m = int(SR * 0.012)
        clk = noise(m, 2500, 9000) * env(m, 0.0003, 0.003) * rng.uniform(0.3, 1.0)
        x[at:at + m] += clk[: max(0, min(m, n - at))]
    save(f"step_gravel_{i}", x, 0.6)
for i in range(1, 5):   # мокро: хлюп — удар и всплеск с бульканьем
    n = int(SR * 0.3)
    k = rng.uniform(0.9, 1.1)
    t = np.arange(n) / SR
    spl = noise(n, 600, 6000) * env(n, 0.004, 0.05 * k)
    blub = np.sin(2 * np.pi * (380 * k + 900 * np.exp(-t / 0.03)) * t) * env(n, 0.01, 0.04) * 0.5
    x = spl + blub + 0.4 * tone(n, 110 * k, 0.025)
    save(f"step_wet_{i}", x, 0.6)

# ветер: 12 с кольцом, порывы — медленная огибающая; низ и шипение отдельно
n = int(SR * 12.0)
t = np.arange(n) / SR
gust = 0.55 + 0.45 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 12.0 * 2 + 0.7)) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 12.0 * 5 + 2.1))
low = noise(n, 60, 400)
hiss = noise(n, 900, 4000)
whistle = noise(n, 1500, 1700) * 0.25
x = (low * 0.8 + hiss * 0.35 * gust + whistle * gust ** 2) * gust
fade = int(SR * 0.5)       # кольцо без щелчка: конец плавно переходит в начало
x[:fade] = x[:fade] * np.linspace(0, 1, fade) + x[-fade:] * np.linspace(1, 0, fade)
x = x[:-fade]
save("wind_loop", x, 0.6, 2)

# тревожный фон боя: 8 с кольцом — низкий гул с медленным колебанием и два глухих удара в секунду, как сердце
n = int(SR * 8.0)
t = np.arange(n) / SR
drone = np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 82.5 * t + 0.4) * 0.25 + np.sin(2 * np.pi * 110.3 * t) * 0.12
drone *= 0.7 + 0.3 * np.sin(2 * np.pi * t / 8.0 * 2)
drone += noise(n, 40, 300) * 0.25
beat = np.zeros(n)
for b in np.arange(0.0, 8.0, 0.75):
    for off, a in [(0.0, 1.0), (0.22, 0.6)]:
        at = int((b + off) * SR)
        m = int(SR * 0.35)
        hit = tone(m, 52, 0.09) + 0.4 * tone(m, 78, 0.05) + 0.3 * noise(m, 30, 200) * env(m, 0.002, 0.04)
        e = min(m, n - at)
        if e > 0:
            beat[at:at + e] += hit[:e] * a
x = drone * 0.55 + beat * 0.9
fade = int(SR * 0.3)
x[:fade] = x[:fade] * np.linspace(0, 1, fade) + x[-fade:] * np.linspace(1, 0, fade)
x = x[:-fade]
save("tension_loop", x, 0.7, 3)
print("готово")
