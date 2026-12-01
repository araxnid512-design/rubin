/* «Точный разбор» песни прямо на устройстве, без интернета:
   1) нейросеть MDX-Net (KUIELab) отделяет голос от музыки;
   2) по голосу — мелодия (YIN по шестнадцатым долям), по всей записи — доли с «плывущим» темпом,
      по музыке без голоса — тональность, аккорды по полутактам и громкость частей;
   3) из этого — фортепианная партия на две руки, как у пианиста-аранжировщика. */
(() => {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sleep = () => new Promise(r => setTimeout(r, 0));
const median = a => { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const pct = (a, p) => { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

/* ---------- БПФ ---------- */
function makeFFT(n) {
  const lev = Math.round(Math.log2(n)), rev = new Uint32Array(n), cs = new Float64Array(n / 2), sn = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0, x = i; for (let k = 0; k < lev; k++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / n); sn[i] = Math.sin(2 * Math.PI * i / n); }
  return (re, im, inv) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    const sg = inv ? 1 : -1;
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half, wr = cs[k], wi = sg * sn[k], tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  };
}
/* БПФ длины 3·2^k (для 6144 = 3·2048) */
function makeFFT3(n2) {
  const n = 3 * n2, f = makeFFT(n2), c = new Float64Array(n), s = new Float64Array(n);
  for (let k = 0; k < n; k++) { c[k] = Math.cos(2 * Math.PI * k / n); s[k] = Math.sin(2 * Math.PI * k / n); }
  const R = [new Float64Array(n2), new Float64Array(n2), new Float64Array(n2)], I = [new Float64Array(n2), new Float64Array(n2), new Float64Array(n2)];
  return (re, im, inv) => {
    const sg = inv ? 1 : -1;
    for (let j = 0; j < 3; j++) { const r = R[j], ii = I[j]; for (let m = 0; m < n2; m++) { r[m] = re[3 * m + j]; ii[m] = im[3 * m + j]; } f(r, ii, inv); }
    for (let k = 0; k < n; k++) {
      const m = k % n2, k1 = k % n, k2 = (2 * k) % n;
      const ar = R[1][m], ai = I[1][m], br = R[2][m], bi = I[2][m], w1r = c[k1], w1i = sg * s[k1], w2r = c[k2], w2i = sg * s[k2];
      re[k] = R[0][m] + ar * w1r - ai * w1i + br * w2r - bi * w2i;
      im[k] = I[0][m] + ar * w1i + ai * w1r + br * w2i + bi * w2r;
    }
  };
}

/* ---------- Нейросеть: отделение голоса ---------- */
const SEP = { NFFT: 6144, HOP: 1024, DT: 512, DF: 2048 };
let ortSession = null;
async function loadScript(src) { await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('нет файла ' + src)); document.head.appendChild(s); }); }
async function modelBytes() {
  try { const r = await fetch('lib/sep.onnx'); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch (e) {}
  /* в веб-версии модель лежит частями в base64 (там нельзя положить двоичный файл) */
  window.SEP_PARTS = []; for (let i = 1; i <= 3; i++) await loadScript('lib/sep-' + i + '.js');
  const parts = window.SEP_PARTS.map(b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; });
  window.SEP_PARTS = null; const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
async function loadSeparator(status) {
  if (ortSession) return ortSession;
  status('Загружаю нейросеть для голоса…');
  if (!window.ort) await loadScript('lib/ort/ort.wasm.min.js');
  /* несколько потоков (втрое быстрее) возможны, только если страница «изолирована» заголовками COOP/COEP — их ставит приложение */
  ort.env.wasm.wasmPaths = new URL('lib/ort/', location.href).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
  ortSession = await ort.InferenceSession.create(await modelBytes(), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  return ortSession;
}
/* L, R — 44,1 кГц. Возвращает голос (моно, 44,1 кГц). progress(доля, секунд осталось). */
async function separate(L, R, progress, cancelled, sess = ortSession) {
  const { NFFT, HOP, DT, DF } = SEP, CH = HOP * (DT - 1), TRIM = NFFT / 2, GEN = CH - 2 * TRIM, NB = NFFT / 2 + 1, N = L.length;
  const fft = makeFFT3(NFFT / 3), W = new Float64Array(NFFT); for (let i = 0; i < NFFT; i++) W[i] = .5 - .5 * Math.cos(2 * Math.PI * i / NFFT);
  const env = new Float64Array(CH + NFFT); for (let t = 0; t < DT; t++) for (let i = 0; i < NFFT; i++) env[t * HOP + i] += W[i] * W[i];
  const pad = GEN - N % GEN, total = TRIM + N + pad + TRIM, steps = Math.ceil((N + pad) / GEN);
  const at = (arr, i) => { i -= TRIM; return i >= 0 && i < N ? arr[i] : 0; };  /* смикшированный сигнал с нулями по краям */
  const voc = new Float32Array(N), musL = new Float32Array(N), musR = new Float32Array(N), re = new Float64Array(NFFT), im = new Float64Array(NFFT), inp = new Float32Array(4 * DF * DT);
  const oL = new Float64Array(CH + NFFT), oR = new Float64Array(CH + NFFT), t0 = performance.now();
  for (let k = 0; k < steps; k++) {
    if (cancelled()) throw new Error('cancel');
    const i0 = k * GEN;
    for (let t = 0; t < DT; t++) {
      for (let j = 0; j < NFFT; j++) { let q = t * HOP + j - NFFT / 2; if (q < 0) q = -q; else if (q >= CH) q = 2 * (CH - 1) - q; re[j] = at(L, i0 + q) * W[j]; im[j] = at(R, i0 + q) * W[j]; }
      fft(re, im, false);
      for (let f = 0; f < DF; f++) {
        const nf = (NFFT - f) % NFFT, zr = re[f], zi = im[f], nr = re[nf], ni = im[nf];
        inp[(0 * DF + f) * DT + t] = (zr + nr) / 2; inp[(1 * DF + f) * DT + t] = (zi - ni) / 2;
        inp[(2 * DF + f) * DT + t] = (zi + ni) / 2; inp[(3 * DF + f) * DT + t] = -(zr - nr) / 2;
      }
      if ((t & 63) === 63) await sleep();
    }
    const tr0 = performance.now();
    const out = (await sess.run({ input: new ort.Tensor('float32', inp, [1, 4, DF, DT]) })).output.data;
    if (globalThis.__DBG) console.log('chunk', k, 'model', Math.round(performance.now() - tr0), 'ms, total so far', Math.round(performance.now() - t0), 'ms');
    oL.fill(0); oR.fill(0);
    for (let t = 0; t < DT; t++) {
      re.fill(0); im.fill(0);
      for (let f = 0; f < DF; f++) {
        const lr = out[(0 * DF + f) * DT + t], li = f ? out[(1 * DF + f) * DT + t] : 0, rr = out[(2 * DF + f) * DT + t], ri = f ? out[(3 * DF + f) * DT + t] : 0;
        re[f] = lr - ri; im[f] = li + rr;
        if (f) { re[NFFT - f] = lr + ri; im[NFFT - f] = -li + rr; }
      }
      fft(re, im, true);
      const o = t * HOP; for (let j = 0; j < NFFT; j++) { oL[o + j] += re[j] / NFFT * W[j]; oR[o + j] += im[j] / NFFT * W[j]; }
      if ((t & 63) === 63) await sleep();
    }
    for (let j = TRIM; j < CH - TRIM; j++) { const n = i0 + j - TRIM; if (n >= N) break; const e = env[j + NFFT / 2], k = e > 1e-8 ? 1 / e : 1e8, vl = oL[j + NFFT / 2] * k, vr = oR[j + NFFT / 2] * k; voc[n] = (vl + vr) / 2; musL[n] = L[n] - vl; musR[n] = R[n] - vr; }
    const el = (performance.now() - t0) / 1000; progress((k + 1) / steps, el / (k + 1) * (steps - k - 1));
    await sleep();
  }
  return { voc, musL, musR }; /* голос (моно) и музыка без голоса (стерео) */
}

/* ---------- Признаки звука ---------- */
function half(x) { const n = x.length >> 1, y = new Float32Array(n); for (let i = 0; i < n; i++) { const a = x[2 * i - 1] || x[2 * i], b = x[2 * i], c = x[2 * i + 1] || b; y[i] = .25 * a + .5 * b + .25 * c; } return y; }
/* поток начал звуков. Бочка = одновременно удар по низу (до 100 Гц) и щелчок (2–6 кГц): так её не путает
   ни бас между долями, ни хай-хэт. Для музыки без бочки остаётся вклад всего спектра. */
function onsetEnv(x, sr, hop) {
  const n = 1024, fft = makeFFT(n), re = new Float64Array(n), im = new Float64Array(n), W = new Float64Array(n); for (let i = 0; i < n; i++) W[i] = .5 - .5 * Math.cos(2 * Math.PI * i / n);
  const frames = Math.floor((x.length - n) / hop) + 1, low = new Float32Array(frames), clk = new Float32Array(frames), full = new Float32Array(frames), prev = new Float64Array(n / 2);
  const lb = Math.round(+(globalThis.__LB ?? 100) / (sr / n)), c0 = Math.round(2000 / (sr / n)), c1 = Math.round(6000 / (sr / n));
  for (let f = 0; f < frames; f++) {
    const o = f * hop; for (let i = 0; i < n; i++) { re[i] = x[o + i] * W[i]; im[i] = 0; } fft(re, im, false);
    let a = 0, c = 0, b = 0; for (let k = 1; k < n / 2; k++) { const m = Math.log(1 + 100 * Math.hypot(re[k], im[k])), d = m - prev[k]; prev[k] = m; if (d > 0) { if (k <= lb) a += d; else if (k >= c0 && k <= c1) c += d; b += d; } }
    low[f] = a; clk[f] = c; full[f] = b;
  }
  const mean = v => v.reduce((s, x) => s + x, 0) / v.length + 1e-9, ml = mean(low), mc = mean(clk), mf = mean(full), e = new Float32Array(frames), kick = new Float32Array(frames);
  for (let f = 0; f < frames; f++) { kick[f] = Math.sqrt((low[f] / ml) * Math.max(clk[f], clk[f - 1] || 0, clk[f + 1] || 0) / mc); e[f] = low[f] / ml + .6 * full[f] / mf; }
  const smooth = v => { const o = new Float32Array(frames), K = [1, 2, 3, 2, 1]; for (let f = 0; f < frames; f++) { let s = 0; for (let k = -2; k <= 2; k++) { const x = v[f + k]; if (x !== undefined) s += x * K[k + 2]; } o[f] = s / 9; } return o; };
  return { kick: smooth(kick), kickRaw: kick, full: smooth(e), fullRaw: e, fps: sr / hop };
}
/* доли: общий темп по автокорреляции, уточнение на сильном отрезке, затем «ФАПЧ» вперёд и назад */
function beatTrack(oe, fps, dur) {
  const N = oe.length; let best = -1, lagB = 0;
  for (let bpm = 70; bpm <= 180; bpm += .5) {
    const lag = 60 / bpm * fps; let ac = 0, ac2 = 0;
    for (let i = 0; i + 2 * lag < N; i += 2) { const a = oe[i], b = oe[Math.round(i + lag)], c = oe[Math.round(i + 2 * lag)]; ac += a * b; ac2 += a * c; }
    const w = Math.exp(-.5 * (Math.log2(bpm / 118) / .6) ** 2), sc = (ac + .5 * ac2) * w; if (sc > best) { best = sc; lagB = bpm; }
  }
  const win = Math.min(Math.round(20 * fps), N - 1); let wStart = 0, wE = -1;
  for (let s = 0; s + win <= N - 1; s += Math.round(5 * fps)) { let e = 0; for (let i = s; i < s + win; i++) e += oe[i]; if (e > wE) { wE = e; wStart = s; } }
  let bb = { sc: -1, bpm: lagB || 120, ph: 0 };
  for (let bpm = lagB * .97; bpm <= lagB * 1.03; bpm += .05) {
    const P = 60 / bpm * fps;
    for (let ph = 0; ph < P; ph += .5) { let s = 0, c = 0; for (let t = wStart + ph; t < wStart + win; t += P) { s += oe[Math.round(t)]; c++; } s /= c; if (s > bb.sc) bb = { sc: s, bpm, ph: (wStart + ph) / fps }; }
  }
  const loc = median(oe);
  /* «гребёнка» на 4 доли вперёд: ищем сдвиг в пределах ±¼ доли, при котором следующие удары сильнее всего */
  const at = t => { const i = Math.round(t * fps); return i >= 0 && i < N ? Math.max(oe[i], oe[i - 1] || 0, oe[i + 1] || 0) : 0; };
  const track = (start, P, dir) => { const out = [], P0 = P, cap = dur / P0 * 1.6 + 16; let last = start;
    for (;;) { const pred = last + dir * P; if (pred < 0 || pred > dur || out.length > cap) break;
      let bd = 0, bs = -1; for (let d = -.25 * P; d <= .25 * P; d += 1 / fps) { let sc = 0; for (let j = 0; j < 4; j++) sc += at(pred + dir * j * P + d); if (sc > bs) { bs = sc; bd = d; } }
      const strong = at(pred + bd) > 2.2 * loc && bs > 4 * 1.6 * loc, t = strong ? pred + .7 * bd : pred;
      if (strong) P = clamp(.92 * P + .08 * Math.abs(t - last), .7 * P0, 1.4 * P0); out.push(t); last = t; }
    return out; };
  const P0 = 60 / bb.bpm, grid = [...track(bb.ph, P0, -1).reverse(), bb.ph, ...track(bb.ph, P0, 1)];
  grid.q = bb.sc / (oe.reduce((a, v) => a + v, 0) / N + 1e-9); /* насколько сильно удары совпадают с сеткой */
  return grid;
}
/* уточнение долей: каждую тянем к ближайшему удару низа, затем сглаживаем местной прямой по ±16 долям */
function refineGrid(grid, env, fps, shift) {
  const n = grid.length, P = median(grid.slice(1).map((t, i) => t - grid[i])), loc = median(env), obs = [];
  for (let i = 0; i < n; i++) { const c = Math.round((grid[i] - shift) * fps), w = Math.round(.12 * P * fps); let bi = -1, bv = 0; for (let k = Math.max(0, c - w); k <= Math.min(env.length - 1, c + w); k++) if (env[k] > bv) { bv = env[k]; bi = k; } if (bi >= 0 && bv > 1.5 * loc) obs.push([i, bi / fps + shift, bv]); }
  let fit = grid.slice();
  for (let it = 0; it < 3; it++) {
    const keep = it ? obs.filter(o => Math.abs(o[1] - fit[o[0]]) < .05) : obs, nf = [];
    let j0 = 0;
    for (let i = 0; i < n; i++) {
      while (j0 < keep.length && keep[j0][0] < i - 16) j0++;
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, cnt = 0;
      for (let j = j0; j < keep.length && keep[j][0] <= i + 16; j++) { const d = keep[j][0] - i, w = (1 - (Math.abs(d) / 17) ** 3) ** 3 * Math.sqrt(keep[j][2]); sw += w; sx += w * d; sy += w * keep[j][1]; sxx += w * d * d; sxy += w * d * keep[j][1]; cnt++; }
      if (cnt < 6) { nf.push(fit[i]); continue; }
      const den = sw * sxx - sx * sx; nf.push(Math.abs(den) > 1e-9 ? (sy * sxx - sx * sxy) / den : sy / sw);
    }
    fit = nf;
  }
  for (let i = 1; i < n; i++) if (fit[i] <= fit[i - 1] + .5 * P) fit[i] = fit[i - 1] + .5 * P;
  return fit;
}
/* спектр по долям: полутоновый спектр (E1–C7), из него вычитаются обертоны более низких нот (октава, дуодецима, две октавы),
   затем хрома (от A1) и бас (E1–D3) */
function beatChroma(x, sr, grid) {
  const n = 8192, hop = 2048, fft = makeFFT(n), re = new Float64Array(n), im = new Float64Array(n), W = new Float64Array(n); for (let i = 0; i < n; i++) W[i] = .5 - .5 * Math.cos(2 * Math.PI * i / n);
  const M0 = 28, M1 = 96, NM = M1 - M0 + 1, bins = [];
  for (let k = 1; k < n / 2; k++) { const f = k * sr / n, m = 69 + 12 * Math.log2(f / 440); if (m < M0 - .5 || m > M1 + .5) continue; const r = Math.round(m), w = Math.max(0, 1 - 2 * Math.abs(m - r)); if (w > 0 && r >= M0 && r <= M1) bins.push([k, r - M0, w]); }
  const frames = Math.max(1, Math.floor((x.length - n) / hop) + 1), SP = [];
  for (let f = 0; f < frames; f++) {
    const o = f * hop; for (let i = 0; i < n; i++) { re[i] = (x[o + i] || 0) * W[i]; im[i] = 0; } fft(re, im, false);
    const S = new Float32Array(NM); for (const [k, j, w] of bins) S[j] += Math.hypot(re[k], im[k]) * w;
    for (let j = 0; j < NM; j++) S[j] = Math.sqrt(S[j]);
    SP.push(S);
  }
  const fr = t => clamp(Math.round((t * sr - n / 2) / hop), 0, frames - 1), nb = grid.length - 1, bc = [], bs = [], reg = [];
  for (let i = 0; i < nb; i++) {
    const a = fr(grid[i]), z = Math.max(a + 1, fr(grid[i + 1])), S = new Float32Array(NM);
    for (let f = a; f < z; f++) { const F = SP[Math.min(f, frames - 1)]; for (let j = 0; j < NM; j++) S[j] += F[j]; }
    const C = new Float32Array(NM); for (let j = 0; j < NM; j++) C[j] = Math.max(0, S[j] - .5 * (S[j - 12] || 0) - .35 * (S[j - 19] || 0) - .25 * (S[j - 24] || 0));
    const c = new Float32Array(12), b = new Float32Array(12);
    for (let j = 0; j < NM; j++) { const m = j + M0, pc = m % 12; if (m >= 33) c[pc] += C[j]; if (m <= 50) b[pc] += C[j] * (m <= 45 ? 1.5 : .8); }
    let lo = 0, mi = 0, hi = 0; for (let j = 0; j < NM; j++) { const m = j + M0; if (m <= 47) lo += C[j]; else if (m <= 71) mi += C[j]; else hi += C[j]; }
    bc.push(c); bs.push(b); reg.push([lo, mi, hi]);
  }
  return { bc, bs, reg };
}
function rmsPerBeat(x, sr, grid) { const out = []; for (let i = 0; i < grid.length - 1; i++) { const a = Math.floor(grid[i] * sr), b = Math.max(a + 1, Math.floor(grid[i + 1] * sr)); let s = 0, c = 0; for (let j = a; j < b && j < x.length; j += 4) { s += x[j] * x[j]; c++; } out.push(Math.sqrt(s / Math.max(1, c))); } return out; }
/* высота голоса: YIN через БПФ */
function yin(x, sr, hop) {
  const W = 1024, n = 2048, tmin = Math.floor(sr / 1000), tmax = Math.ceil(sr / 80), fft = makeFFT(n);
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n), d = new Float64Array(tmax + 2);
  const frames = Math.max(0, Math.floor((x.length - W - tmax) / hop)), f0 = new Float32Array(frames), ap = new Float32Array(frames), rms = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const o = f * hop; let e = 0;
    for (let i = 0; i < n; i++) { ar[i] = i < W + tmax ? x[o + i] : 0; ai[i] = 0; br[i] = i < W ? x[o + i] : 0; bi[i] = 0; if (i < W) e += x[o + i] * x[o + i]; }
    rms[f] = Math.sqrt(e / W); if (e < 1e-7) { ap[f] = 1; continue; }
    fft(ar, ai, false); fft(br, bi, false);
    for (let k = 0; k < n; k++) { const r = ar[k] * br[k] + ai[k] * bi[k], m = ai[k] * br[k] - ar[k] * bi[k]; ar[k] = r; ai[k] = m; }
    fft(ar, ai, true);
    let e0 = 0; for (let i = 0; i < W; i++) e0 += x[o + i] * x[o + i]; let et = e0;
    d[0] = 0; let run = 0, bestT = -1, bestV = 1;
    for (let t = 1; t <= tmax; t++) { et += x[o + W + t - 1] * x[o + W + t - 1] - x[o + t - 1] * x[o + t - 1]; d[t] = e0 + et - 2 * ar[t] / n; run += d[t]; const c = d[t] * t / (run || 1e-12); d[t] = c; }
    for (let t = tmin; t < tmax; t++) { if (d[t] < .15) { while (t + 1 < tmax && d[t + 1] < d[t]) t++; bestT = t; bestV = d[t]; break; } }
    if (bestT < 0) for (let t = tmin; t < tmax; t++) if (d[t] < bestV) { bestV = d[t]; bestT = t; }
    let tt = bestT; if (bestT > tmin && bestT < tmax - 1) { const a = d[bestT - 1], b = d[bestT], c = d[bestT + 1], den = a - 2 * b + c; if (Math.abs(den) > 1e-9) tt = bestT + .5 * (a - c) / den; }
    f0[f] = sr / tt; ap[f] = bestV;
  }
  return { f0, ap, rms, fps: sr / hop, W, hop };
}

/* ---------- Музыкальный анализ ---------- */
const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function corr(a, b) { const ma = a.reduce((s, v) => s + v, 0) / 12, mb = b.reduce((s, v) => s + v, 0) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db + 1e-12); }
function keyOf(bc) { const tot = new Array(12).fill(0); for (const c of bc) for (let p = 0; p < 12; p++) tot[p] += c[p]; let best = { c: -2 };
  for (let r = 0; r < 12; r++) { const rot = P => P.map((_, i) => P[(i - r + 12) % 12]), a = corr(tot, rot(KMAJ)), b = corr(tot, rot(KMIN)); if (a > best.c) best = { c: a, tonic: r, minor: false }; if (b > best.c) best = { c: b, tonic: r, minor: true }; }
  best.scale = new Set((best.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(i => (best.tonic + i) % 12)); return best; }
function chordsOf(bc, bs, ph, key) {
  const T = []; for (let r = 0; r < 12; r++) for (const [q, iv] of [['', [0, 4, 7]], ['m', [0, 3, 7]]]) { const v = new Array(12).fill(0); v[iv[0] + r > 11 ? iv[0] + r - 12 : iv[0] + r] = 1; v[(r + iv[1]) % 12] = .8; v[(r + iv[2]) % 12] = .8; const nr = Math.hypot(...v); T.push({ r, q, iv, v: v.map(x => x / nr) }); }
  const segs = []; for (let b = ph % 2; b < bc.length; b += 2) { const c = new Array(12).fill(0), s = new Array(12).fill(0); for (let k = b; k < Math.min(b + 2, bc.length); k++) for (let p = 0; p < 12; p++) { c[p] += bc[k][p]; s[p] += bs[k][p]; } const nc = Math.hypot(...c) || 1, ms = Math.max(...s) || 1; segs.push({ beat: b, c: c.map(x => x / nc), s: s.map(x => x / ms) }); }
  const V = key.tonic + 7, lead = (key.tonic + 11) % 12;
  const emit = (sg, t) => { const { r, q, iv, v } = T[t]; let s = 0; for (let p = 0; p < 12; p++) s += sg.c[p] * v[p]; s += .25 * sg.s[r];
    if (!key.scale.has(r)) s -= .08; for (const i of iv.slice(1)) { const pc = (r + i) % 12; if (!key.scale.has(pc) && !(key.minor && r === V % 12 && pc === lead)) s -= .07; }
    if (r === key.tonic && q === (key.minor ? 'm' : '')) s += .03; return s; };
  const nT = T.length; let dp = T.map((_, t) => emit(segs[0], t)); const bk = [];
  for (let i = 1; i < segs.length; i++) { let bi = 0; for (let t = 1; t < nT; t++) if (dp[t] > dp[bi]) bi = t; const ch = new Int16Array(nT), nd = new Array(nT);
    for (let t = 0; t < nT; t++) { const jump = dp[bi] - .12; if (dp[t] >= jump) { ch[t] = t; nd[t] = dp[t]; } else { ch[t] = bi; nd[t] = jump; } nd[t] += emit(segs[i], t); } bk.push(ch); dp = nd; }
  let cur = 0; for (let t = 1; t < nT; t++) if (dp[t] > dp[cur]) cur = t; const path = [cur]; for (let i = bk.length - 1; i >= 0; i--) { cur = bk[i][cur]; path.push(cur); } path.reverse();
  return segs.map((s, i) => ({ beat: s.beat, root: T[path[i]].r, q: T[path[i]].q }));
}

/* ---------- Аранжировка на две руки ---------- */
function arrange(an) {
  const { grid, ph, chords, energyBar, melody, nbars } = an, lead = an.lead || [], bass8 = an.bass8 || [], notes = [];
  const bt = x => { const i = clamp(Math.floor(x), 0, grid.length - 2), f = x - i; return grid[i] + f * (grid[i + 1] - grid[i]); };
  const add = (b, l, p, v, h) => { if (p < 21 || p > 108 || l <= 0) return; const t = bt(b); notes.push([+t.toFixed(3), +Math.max(.06, bt(b + l) - t).toFixed(3), p, +clamp(v / 127, .12, 1).toFixed(2), 0, h]); };
  const pcIn = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;
  const chordAt = beat => { let c = chords[0]; for (const x of chords) { if (x.beat <= beat) c = x; else break; } return c; };
  const barOf = b => Math.floor((b - ph) / 4), en = bar => energyBar[bar] || 0;
  const med = melody.length ? median(melody.map(m => m.p)) : 72, shift = Math.round((71 - med) / 12) * 12, melBars = new Set();
  for (const m of melody) {
    const b = m.step / 4, e = en(barOf(Math.floor(b))); let p = m.p + shift; while (p < 60) p += 12; while (p > 88) p -= 12;
    const v = 72 + 34 * e; add(b, m.len / 4 * .95, p, v, 1); melBars.add(barOf(Math.floor(b)));
    if (e > .62 && m.len >= 2) { const c = chordAt(Math.floor(b)), pcs = [0, c.q === 'm' ? 3 : 4, 7].map(i => (c.root + i) % 12); let h = p - 3; while (h > p - 9 && !pcs.includes(h % 12)) h--; if (h > p - 9 && h >= 55) add(b, m.len / 4 * .9, h, v * .62, 1); }
  }
  /* там, где голос молчит, правая рука играет партию ведущего инструмента (флейта, синтезатор, переборы) */
  const leadBars = new Set();
  for (const m of lead) { const b = m.step / 4, bar = barOf(Math.floor(b)); if (melBars.has(bar)) continue; const e = en(bar); let p = m.p; while (p < 57) p += 12; while (p > 91) p -= 12; add(b, m.len / 4 * .92, p, 60 + 32 * e * (.7 + .3 * (m.a || .5)), 1); leadBars.add(bar); }
  /* бас — из настоящей басовой линии песни, если её нота входит в аккорд; иначе основной звук аккорда */
  const bassPc = (beat8, c, tones) => { const p = bass8[beat8]; return p != null && tones.includes(((p % 12) + 12) % 12) ? ((p % 12) + 12) % 12 : c.root; };
  for (let bar = 0; bar < nbars; bar++) {
    const bs = ph + 4 * bar, e = en(bar); if (bs >= grid.length - 1) break;
    for (const hf of [0, 2]) {
      const beat = bs + hf; if (beat >= grid.length - 1) break; const c = chordAt(beat), r = c.root, third = (r + (c.q === 'm' ? 3 : 4)) % 12, fifth = (r + 7) % 12, v = 52 + 40 * e, tones = [r, third, fifth], bp = k => bassPc(beat * 2 + k, c, tones);
      if (e > .62) { for (let k = 0; k < 4; k++) add(beat + k * .5, .45, pcIn(bp(k), 31) + (k % 2 ? 12 : 0), v * (k % 2 ? .8 : 1), 0); for (const pc of [r, third, fifth]) add(beat + 1, .9, pcIn(pc, 50), v * .7, 0); }
      else if (e > .25) { const seq = [pcIn(bp(0), 36), pcIn(fifth, 43), pcIn(r, 48), pcIn(third, 52)]; for (let k = 0; k < 4; k++) add(beat + k * .5, 1.9 - k * .45, seq[k], v * (k ? .78 : 1), 0); }
      else { add(beat, 1.95, pcIn(bp(0), 36), v * .9, 0); add(beat + .5, 1.45, pcIn(fifth, 43), v * .7, 0); }
      if (!melBars.has(bar) && !leadBars.has(bar) && e > .2) { const top = [r, third, fifth].map(x => pcIn(x, 62)); if (e > .62) { for (const o of [0, .75, 1.5]) for (const p of top) add(beat + o, .6, p, v * .75, 1); } else for (const p of top) add(beat, 1.9, p, v * .6, 1); }
    }
  }
  notes.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  return notes;
}

/* ---------- Голосование по повторам ----------
   Песня режется на фразы по 4 такта. Фразы с теми же аккордами и похожей мелодией — повторы (куплеты, припевы).
   В каждой шестнадцатой берём ноту большинства повторов: ошибки одного исправляются другими, пропуски заполняются. */
function voteRepeats(mel, chords, ph, nb, dbg) {
  const L = 64, nSteps = nb * 4, st = new Array(nSteps).fill(null), on = new Uint8Array(nSteps);
  for (const m of mel) for (let k = 0; k < m.len && m.step + k < nSteps; k++) { st[m.step + k] = m.p; if (!k) on[m.step] = 1; }
  const chordAt = beat => { let c = chords[0]; for (const x of chords) { if (x.beat <= beat) c = x; else break; } return c.root * 2 + (c.q === 'm' ? 1 : 0); };
  const phrases = []; for (let s0 = ph * 4; s0 + L <= nSteps; s0 += L) phrases.push(s0);
  const chSeq = phrases.map(s0 => Array.from({ length: 8 }, (_, h) => chordAt(s0 / 4 + h * 2)));
  const sim = (a, b) => { let c = 0; for (let h = 0; h < 8; h++) c += chSeq[a][h] === chSeq[b][h]; const chm = c / 8; let both = 0, eq = 0, any = 0;
    for (let j = 0; j < L; j++) { const x = st[phrases[a] + j], y = st[phrases[b] + j]; if (x !== null || y !== null) any++; if (x !== null && y !== null) { both++; if ((x - y) % 12 === 0) eq++; } }
    return { chm, mm: any ? eq / any : 0, both }; };
  const par = phrases.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let a = 0; a < phrases.length; a++) for (let b = a + 1; b < phrases.length; b++) { const r = sim(a, b); if (r.chm >= +(globalThis.__VCH ?? .85) && r.mm >= +(globalThis.__VMM ?? .55) && r.both >= 12) par[find(b)] = find(a); }
  const groups = {}; phrases.forEach((_, i) => (groups[find(i)] = groups[find(i)] || []).push(i));
  const out = st.slice(), outOn = on.slice(); let changed = 0, filled = 0;
  for (const g of Object.values(groups)) { if (g.length < 2) continue;
    for (let j = 0; j < L; j++) { const votes = {}; let n = 0, onsets = 0; for (const i of g) { const x = st[phrases[i] + j]; if (x !== null) { votes[x] = (votes[x] || 0) + 1; n++; } onsets += on[phrases[i] + j]; }
      if (n < 1) continue; const fillOnly = n < Math.max(2, Math.ceil(g.length / 2)); /* мало голосов — только заполняем дыры */ let best = null, bv = 0; for (const k in votes) if (votes[k] > bv) { bv = votes[k]; best = +k; } if (bv < n / 2) continue;
      const strong = !fillOnly && bv >= 3 && bv * 3 >= n * 2, fixAll = !fillOnly && +(globalThis.__VFIX ?? 0);
      for (const i of g) { const q = phrases[i] + j; if (out[q] === null) { filled++; out[q] = best; outOn[q] = onsets * 2 >= g.length ? 1 : 0; } else if (out[q] !== best && (fixAll || strong)) { changed++; out[q] = best; } } } }
  if (dbg) console.log('vote: groups', Object.values(groups).filter(g => g.length > 1).map(g => g.length).join(','), 'filled', filled, 'changed', changed);
  const res = []; let cur = null;
  for (let i = 0; i < nSteps; i++) { const x = out[i]; if (x === null) { if (cur) { res.push(cur); cur = null; } continue; } if (cur && x === cur.p && !outOn[i]) cur.len++; else { if (cur) res.push(cur); cur = { step: i, len: 1, p: x }; } }
  if (cur) res.push(cur); return res;
}

/* ---------- Басовая линия: низ музыки (фильтр до 250 Гц, 5,5 кГц) → YIN → ноты по восьмым ---------- */
function lowpass(x, sr, fc) { const w = 2 * Math.PI * fc / sr, c = Math.cos(w), al = Math.sin(w) / (2 * .7071), b0 = (1 - c) / 2 / (1 + al), b1 = (1 - c) / (1 + al), a1 = -2 * c / (1 + al), a2 = (1 - al) / (1 + al), y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
function bassLine(mus, sr, grid, key) {
  let lp = lowpass(lowpass(mus, sr, 250), sr, 250); const D = 4, sr2 = sr / D, x = new Float32Array(Math.floor(lp.length / D)); for (let i = 0; i < x.length; i++) x[i] = lp[i * D]; lp = null;
  const W = 512, hop = 128, tmin = Math.floor(sr2 / 260), tmax = Math.ceil(sr2 / 30), n = 1024, fft = makeFFT(n), ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n), d = new Float64Array(tmax + 2);
  const frames = Math.max(0, Math.floor((x.length - W - tmax) / hop)), f0 = new Float32Array(frames), ap = new Float32Array(frames), rms = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const o = f * hop; let e0 = 0; for (let i = 0; i < n; i++) { ar[i] = i < W + tmax ? x[o + i] : 0; ai[i] = 0; br[i] = i < W ? x[o + i] : 0; bi[i] = 0; } for (let i = 0; i < W; i++) e0 += x[o + i] * x[o + i];
    rms[f] = Math.sqrt(e0 / W); if (e0 < 1e-8) { ap[f] = 1; continue; }
    fft(ar, ai, false); fft(br, bi, false); for (let k = 0; k < n; k++) { const r = ar[k] * br[k] + ai[k] * bi[k], m = ai[k] * br[k] - ar[k] * bi[k]; ar[k] = r; ai[k] = m; } fft(ar, ai, true);
    let et = e0, run = 0, bT = -1, bV = 1; for (let t = 1; t <= tmax; t++) { et += x[o + W + t - 1] ** 2 - x[o + t - 1] ** 2; const dt = e0 + et - 2 * ar[t] / n; run += dt; d[t] = dt * t / (run || 1e-12); }
    for (let t = tmin; t < tmax; t++) if (d[t] < .2) { while (t + 1 < tmax && d[t + 1] < d[t]) t++; bT = t; bV = d[t]; break; }
    if (bT < 0) for (let t = tmin; t < tmax; t++) if (d[t] < bV) { bV = d[t]; bT = t; }
    f0[f] = sr2 / bT; ap[f] = bV;
  }
  const gate = pct(rms, .35) * .6, at = t => (t * sr2 - W / 2) / hop, out = [];
  for (let i = 0; i < grid.length - 1; i++) for (let k = 0; k < 2; k++) {
    const a = grid[i] + (grid[i + 1] - grid[i]) * k / 2, b = a + (grid[i + 1] - grid[i]) / 2, fa = Math.max(0, Math.ceil(at(a))), fb = Math.min(frames, Math.ceil(at(b))), v = [];
    for (let f = fa; f < fb; f++) if (ap[f] < .3 && rms[f] > gate) v.push(69 + 12 * Math.log2(f0[f] / 440));
    out.push(v.length >= .5 * (fb - fa) && v.length ? Math.round(median(v)) : null);
  }
  return out; /* высота баса на каждую восьмую (или null) */
}

/* ---------- Группа: кто и когда играет в музыке без голоса ----------
   барабаны — удары бочки и «щелчки» 2–8 кГц, бас — низ (до B2), клавиши — середина (C3–B4), ведущий (флейта, синтезатор) — верх.
   Узнать сам инструмент так нельзя, зато видно, когда он звучит. */
function bandOf(x, sr, grid, reg) {
  const n = 1024, hop = 256, fft = makeFFT(n), re = new Float64Array(n), im = new Float64Array(n), W = new Float64Array(n); for (let i = 0; i < n; i++) W[i] = .5 - .5 * Math.cos(2 * Math.PI * i / n);
  const frames = Math.max(1, Math.floor((x.length - n) / hop) + 1), kick = new Float32Array(frames), snr = new Float32Array(frames), prev = new Float64Array(n / 2);
  const kb = Math.round(110 / (sr / n)), s0 = Math.round(2000 / (sr / n)), s1 = Math.round(8000 / (sr / n));
  for (let f = 0; f < frames; f++) { const o = f * hop; for (let i = 0; i < n; i++) { re[i] = x[o + i] * W[i]; im[i] = 0; } fft(re, im, false);
    let a = 0, b = 0; for (let k = 1; k < n / 2; k++) { const m = Math.log(1 + 100 * Math.hypot(re[k], im[k])), d = m - prev[k]; prev[k] = m; if (d > 0) { if (k <= kb) a += d; else if (k >= s0 && k <= s1) b += d; } } kick[f] = a; snr[f] = b; }
  const fps = sr / hop, off = n * .5 / sr, peaks = (v, minGap) => { const mean = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length), thr = mean + 1.5 * sd, out = []; let last = -1e9;
    for (let f = 1; f < v.length - 1; f++) if (v[f] > thr && v[f] >= v[f - 1] && v[f] >= v[f + 1] && f - last > minGap * fps) { out.push(+(f / fps + off).toFixed(3)); last = f; } return out; };
  const kicks = peaks(kick, .12), snares = peaks(snr, .1).filter(t => !kicks.some(k => Math.abs(k - t) < .04));
  const nb = grid.length - 1, drum = new Array(nb).fill(0); let ki = 0, si = 0;
  for (let i = 0; i < nb; i++) { while (ki < kicks.length && kicks[ki] < grid[i + 1]) { if (kicks[ki] >= grid[i]) drum[i] += 1; ki++; } while (si < snares.length && snares[si] < grid[i + 1]) { if (snares[si] >= grid[i]) drum[i] += .7; si++; } }
  const norm = v => { const lo = pct(v, .25), hi = pct(v, .92); return v.map(x => +clamp((x - lo) / (hi - lo + 1e-9), 0, 1).toFixed(2)); };
  const sm = v => v.map((_, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) if (v[i + k] !== undefined) { s += v[i + k]; c++; } return s / c; });
  const act = { drums: norm(sm(drum)), bass: norm(sm(reg.map(r => r[0]))), keys: norm(sm(reg.map(r => r[1]))), lead: norm(sm(reg.map(r => r[2]))) };
  const has = {}; for (const k in act) has[k] = act[k].filter(v => v > .35).length > nb * .15;
  return { act, has, hits: { kick: kicks, snare: snares } };
}

/* ---------- Весь разбор ---------- */
async function run(dec, ui) {
  const { status, progress, cancelled } = ui, dur = dec.duration, step = ui.step || (() => {});
  step(0); status('Готовлю звук…');
  const off = new OfflineAudioContext(2, Math.ceil(dur * 44100), 44100), src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
  const st = await off.startRendering(), L = st.getChannelData(0), R = st.numberOfChannels > 1 ? st.getChannelData(1) : L;
  step(1); await loadSeparator(status);
  step(2); status('Отделяю голос от музыки…');
  const { voc: voc44, musL, musR } = await separate(L, R, (p, left) => progress(.05 + p * .8, 'Отделяю голос от музыки: ' + Math.round(p * 100) + '%' + (left > 3 ? ' · осталось около ' + Math.round(left) + ' с' : '')), cancelled);
  step(3); status('Слушаю мелодию, доли и аккорды…'); progress(.87); await sleep();
  const mix44 = new Float32Array(L.length); for (let i = 0; i < mix44.length; i++) mix44[i] = (L[i] + R[i]) / 2;
  const res = await analyzeStems(mix44, voc44, dur, progress, { transcribe: ui.transcribe, step });
  res.backing = { L: musL, R: musR, sr: 44100 };
  return res;
}
/* всё, что после нейросети: mix44 и voc44 — моно, 44,1 кГц */
async function analyzeStems(mix44, voc44, dur, progress = () => {}, opts = {}) {
  const sr = 22050, voc = half(voc44), mix = half(mix44), mus = new Float32Array(mix.length); for (let i = 0; i < mix.length; i++) mus[i] = mix[i] - voc[i];
  const O = onsetEnv(mix, sr, 128); await sleep();
  const shift = +(globalThis.__SH ?? 150) / sr; /* поток начал опаздывает относительно начала кадра БПФ 1024 примерно на 3/4 окна */
  /* доли считаем по «бочке» и по всему спектру, берём ту сетку, где удары регулярнее (у песен без ударных — второй вариант) */
  const gk = beatTrack(O.kick, O.fps, dur), gf = beatTrack(O.full, O.fps, dur), useKick = gk.q >= gf.q * .9 || globalThis.__FORCEKICK;
  const grid = refineGrid((useKick ? gk : gf).map(t => t + shift), useKick ? O.kickRaw : O.fullRaw, O.fps, shift).filter(t => t >= 0 && t < dur + .5); const nb = grid.length - 1;
  if (globalThis.__DBG) console.log('beat env', useKick ? 'kick' : 'full', 'q', gk.q.toFixed(2), gf.q.toFixed(2));
  const { bc, bs, reg } = beatChroma(mus, sr, grid); await sleep(); progress(.9);
  /* сильная доля: смена гармонии + удар баса */
  const nrm = bc.map(c => { const s = c.reduce((a, v) => a + v, 0) || 1; return c.map(v => v / s); }), nov = nrm.map((c, i) => i ? Math.hypot(...c.map((v, p) => v - nrm[i - 1][p])) : 0);
  const lowb = grid.slice(0, nb).map(t => O.kickRaw[clamp(Math.round((t - shift) * O.fps), 0, O.kickRaw.length - 1)]), mn = nov.reduce((a, v) => a + v, 0) / nb, ml = lowb.reduce((a, v) => a + v, 0) / nb + 1e-9;
  let ph = 0, bsc = -1; for (let p = 0; p < 4; p++) { let a = 0, c = 0; for (let i = p; i < nb; i += 4) { a += nov[i] + .3 * lowb[i] / ml * mn; c++; } if (a / c > bsc) { bsc = a / c; ph = p; } }
  const key = keyOf(bc); let chords = chordsOf(bc, bs, ph, key);
  /* аккорды чаще меняются на сильной доле: если смены в основном на третьей доле — сдвигаем начало такта */
  { let c0 = 0, c2 = 0; for (let i = 1; i < chords.length; i++) { const a = chords[i - 1], b = chords[i]; if (a.root !== b.root || a.q !== b.q) { if (((b.beat - ph) % 4 + 4) % 4 === 0) c0++; else c2++; } } if (c2 > c0 * 1.2) ph = (ph + 2) % 4; }
  const loud = rmsPerBeat(mix, sr, grid), vloud = rmsPerBeat(voc, sr, grid), nbars = Math.ceil((nb - ph) / 4);
  const bl = []; for (let k = 0; k < nbars; k++) { let s = 0, c = 0; for (let i = ph + 4 * k; i < Math.min(nb, ph + 4 * k + 4); i++) { s += loud[i]; c++; } bl.push(c ? s / c : 0); }
  const lo = pct(bl.filter(v => v > 0), .15), hi = pct(bl.filter(v => v > 0), .9), energyBar = bl.map(v => clamp((v - lo) / (hi - lo + 1e-9), 0, 1));
  progress(.93); await sleep();
  /* мелодия голоса */
  const Y = yin(voc, sr, +(globalThis.__HOP ?? 512)), gate = pct(Y.rms, .4) * +(globalThis.__GATE ?? .5), midi = Array.from(Y.f0, f => f > 0 ? 69 + 12 * Math.log2(f / 440) : 0);
  const voiced = i => Y.ap[i] < +(globalThis.__AP ?? .3) && Y.rms[i] > gate && midi[i] > 30;
  const frameAt = t => (t * sr - Y.W / 2) / Y.hop;
  const steps = [], stime = [];
  for (let i = 0; i < nb; i++) for (let k = 0; k < 4; k++) {
    const a = grid[i] + (grid[i + 1] - grid[i]) * k / 4, b = grid[i] + (grid[i + 1] - grid[i]) * (k + 1) / 4; stime.push(a);
    const fa = Math.max(0, Math.ceil(frameAt(a))), fb = Math.min(Y.f0.length, Math.ceil(frameAt(b))), vals = []; for (let f = fa; f < fb; f++) if (voiced(f)) vals.push(midi[f]);
    steps.push(vals.length && vals.length >= +(globalThis.__VF ?? .45) * (fb - fa) ? median(vals) : null);
  }
  /* начала слогов — по росту громкости голоса */
  const lr = Array.from(Y.rms, v => Math.log(v + 1e-5)), nv = lr.map((v, i) => i ? Math.max(0, v - lr[i - 1]) : 0), thr = nv.reduce((a, v) => a + v, 0) / nv.length * +(globalThis.__ONS ?? 3), ons = new Set();
  for (let i = 1; i < nv.length - 1; i++) if (nv[i] > thr && nv[i] >= nv[i - 1] && nv[i] >= nv[i + 1]) { const t = i * Y.hop / sr + Y.W / 2 / sr; let bi = 0, bd = 1e9; const g = Math.floor(stime.length * t / dur); for (let s = Math.max(0, g - 40); s < Math.min(stime.length, g + 40); s++) { const dd = Math.abs(stime[s] - t); if (dd < bd) { bd = dd; bi = s; } } ons.add(bi); }
  /* чистка высот: октавные ошибки (относительно соседей) и одиночные дыры внутри протяжной ноты */
  for (let i = 0; i < steps.length; i++) { const x = steps[i]; if (x === null) continue; const nb = []; for (let k = -6; k <= 6; k++) if (k && steps[i + k] != null) nb.push(steps[i + k]); if (nb.length >= 3) { const md = median(nb); if (Math.abs(x - 12 - md) < Math.abs(x - md) - 6) steps[i] = x - 12; else if (Math.abs(x + 12 - md) < Math.abs(x - md) - 6) steps[i] = x + 12; } }
  if (+(globalThis.__FILL ?? 1)) for (let i = 1; i < steps.length - 1; i++) if (steps[i] === null && steps[i - 1] !== null && steps[i + 1] !== null && Math.abs(steps[i - 1] - steps[i + 1]) < 1.5) steps[i] = steps[i - 1];
  const snap = x => { const r = Math.round(x); if (!key.scale.has(((r % 12) + 12) % 12) && Math.abs(x - r) > .3) { const alt = r + (x > r ? 1 : -1); if (key.scale.has(((alt % 12) + 12) % 12)) return alt; } return r; };
  let mel = [], cur = null;
  steps.forEach((x, i) => { if (x === null) { if (cur) { mel.push(cur); cur = null; } return; } const p = snap(x); if (cur && p === cur.p && !ons.has(i)) cur.len++; else { if (cur) mel.push(cur); cur = { step: i, len: 1, p }; } });
  if (cur) mel.push(cur);
  /* короткие (в 1/16) оставляем, если это слог (начало звука) или проходящая нота рядом с соседними, не дальше терции */
  mel = mel.filter((m, i) => { if (m.len >= +(globalThis.__MINLEN ?? 2) || ons.has(m.step)) return true; if (!+(globalThis.__PASS ?? 1)) return false; const a = mel[i - 1], b = mel[i + 1];
    return !!((a && a.step + a.len === m.step && Math.abs(a.p - m.p) <= 3) && (b && b.step === m.step + 1 && Math.abs(b.p - m.p) <= 3)); });
  if (+(globalThis.__VOTE ?? 1)) mel = voteRepeats(mel, chords, ph, nb, globalThis.__VOTEDBG);
  const melody = []; for (const m of mel) { const l = melody[melody.length - 1]; if (l && m.len === 1 && l.step + l.len === m.step && Math.abs(m.p - l.p) <= 2) { l.len++; continue; } melody.push(m); }
  progress(.97); await sleep();
  /* такты без голоса (не меньше двух подряд) — там слушаем музыку нейросетью нот и берём верхнюю партию */
  const bass8 = bassLine(mus, sr, grid, key); let lead = [];
  if (opts.transcribe) {
    const vb = new Set(melody.map(m => Math.floor((m.step / 4 - ph) / 4))), regions = []; let a = null;
    for (let bar = 0; bar <= nbars; bar++) { const free = bar < nbars && !vb.has(bar) && (energyBar[bar] || 0) > .08; if (free && a === null) a = bar; if (!free && a !== null) { if (bar - a >= 2) regions.push([a, bar]); a = null; } }
    const tot = regions.reduce((s, [x, y]) => s + y - x, 0); let done = 0; if (regions.length && opts.step) opts.step(4);
    for (const [b0, b1] of regions) {
      const s0 = Math.max(0, ph + 4 * b0), s1 = Math.min(grid.length - 1, ph + 4 * b1), t0 = Math.max(0, grid[s0] - .3), t1 = Math.min(dur, grid[s1] + .3);
      let ns = []; try { ns = await opts.transcribe(mus.subarray(Math.floor(t0 * sr), Math.floor(t1 * sr)), sr, t0, p => progress(.9 + .06 * (done + p * (b1 - b0)) / tot, 'Слушаю мелодию инструментов без голоса: ' + Math.round(100 * (done + p * (b1 - b0)) / tot) + '%')); }
      catch (e) { if (e && e.message === 'cancel') throw e; console.warn('lead', e); } /* без ведущей партии — тоже можно */
      done += b1 - b0;
      /* на каждую шестнадцатую — самое заметное новое звучание в верхнем регистре */
      const st = [], sTime = i => { const b = Math.floor(i / 4), f = (i % 4) / 4; return grid[b] + f * (grid[b + 1] - grid[b]); };
      for (const n of ns) { if (n.p < 55 || n.a < .3) continue; const t = n.t; if (t < grid[s0] - .06 || t >= grid[s1]) continue; let b = s0; while (b + 1 < s1 && grid[b + 1] <= t + .03) b++; const i = b * 4 + clamp(Math.round((t - grid[b]) / ((grid[b + 1] - grid[b]) / 4)), 0, 3); const sc = n.a * (1 + .02 * (n.p - 60)); if (!st[i] || sc > st[i].sc) st[i] = { step: i, p: n.p, a: n.a, sc, end: t + n.d }; }
      const idx = Object.keys(st).map(Number).sort((x, y) => x - y);
      idx.forEach((i, k) => { const m = st[i], nx = idx[k + 1]; let len = 1; while (len < 8 && i + len < (nx ?? Infinity) && sTime(i + len) < m.end - .02) len++; lead.push({ step: i, len, p: m.p, a: m.a }); });
    }
  }
  const an = { grid, ph, chords, energyBar, melody, nbars, lead, bass8 };
  const notes = arrange(an);
  const per = median(grid.slice(1).map((t, i) => t - grid[i]));
  const NAMES = ['до', 'до♯', 'ре', 'ми♭', 'ми', 'фа', 'фа♯', 'соль', 'ля♭', 'ля', 'си♭', 'си'];
  /* доля голоса: громкость голоса в местах, где он звучит, относительно всей записи */
  let vs = 0, ms = 0; for (let i = 0; i < nb; i++) if (vloud[i] > pct(vloud, .6)) { vs += vloud[i]; ms += loud[i]; }
  const vocRatio = ms > 0 ? vs / ms : 0;
  const band = bandOf(mus, sr, grid, reg);
  band.bass8 = bass8.map(p => p == null ? -1 : p); /* басовая линия для синтезатора группы */
  return { notes, band, meta: { bpm: +(60 / per).toFixed(3), meter: 4, t0: grid[0], off: ph, beats: grid.map(t => +t.toFixed(4)) },
    info: { lead: lead.length, vocRatio: +vocRatio.toFixed(3), melody: melody.length, key: NAMES[key.tonic] + (key.minor ? ' минор' : ' мажор'), bpm: Math.round(60 / per), chords: chords.length },
    debug: { bass8, lead, melody, grid, chords, key: { tonic: key.tonic, minor: key.minor, c: key.c }, ph } };
}
window.DEEP = { run, analyzeStems, separate, loadSeparator, makeFFT, makeFFT3, yin, beatTrack, beatChroma, keyOf, chordsOf, onsetEnv, half };
})();
