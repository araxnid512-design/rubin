/* Музыкальный движок «Маэстро»: темп и доли, аккорды, лад, мелодия, аранжировки в разных стилях, педаль. */
(() => {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NAMES = ['до', 'до♯', 'ре', 'ми♭', 'ми', 'фа', 'фа♯', 'соль', 'ля♭', 'ля', 'си♭', 'си'];
const LAT = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const TEMPL = [
  { q: '', iv: [0, 4, 7], pen: 0 }, { q: 'm', iv: [0, 3, 7], pen: 0 }, { q: '7', iv: [0, 4, 7, 10], pen: .06 },
  { q: 'm7', iv: [0, 3, 7, 10], pen: .06 }, { q: 'maj7', iv: [0, 4, 7, 11], pen: .07 }, { q: 'dim', iv: [0, 3, 6], pen: .08 }, { q: 'sus4', iv: [0, 5, 7], pen: .1 },
];
const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function songEnd(notes) { let e = 0; for (const n of notes) e = Math.max(e, n[0] + n[1]); return e; }

/* Темп: огибающая начал нот → автокорреляция → период доли и её фаза. */
function tempo(notes, dur) {
  const fs = 100, N = Math.ceil(dur * fs) + 4, env = new Float32Array(N);
  for (const x of notes) { const i = Math.round(x[0] * fs); if (i >= 0 && i < N) env[i] += x[3] * (0.6 + Math.min(x[1], 1)); }
  const sm = new Float32Array(N), K = [.15, .35, .7, 1, .7, .35, .15];
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < N) s += env[j] * K[k + 3]; } sm[i] = s; }
  let best = 0, bestLag = 55;
  for (let lag = 30; lag <= 120; lag++) {
    let ac = 0; for (let i = 0; i + lag < N; i++) ac += sm[i] * sm[i + lag];
    let ac2 = 0; for (let i = 0; i + 2 * lag < N; i++) ac2 += sm[i] * sm[i + 2 * lag];
    const bpm = 6000 / lag, w = Math.exp(-0.5 * (Math.log2(bpm / 105) / 0.75) ** 2), sc = (ac + 0.5 * ac2) * w;
    if (sc > best) { best = sc; bestLag = lag; }
  }
  let ph = 0, phs = -1;
  for (let o = 0; o < bestLag; o++) { let s = 0; for (let i = o; i < N; i += bestLag) s += sm[i]; if (s > phs) { phs = s; ph = o; } }
  return { period: bestLag / fs, t0: ph / fs };
}
function meterOf(notes, beats) {
  const str = beats.map((b, i) => { const e = beats[i + 1] || b + 1, w = (e - b) * .2; let s = 0; for (const n of notes) if (Math.abs(n[0] - b) < w) s += n[3] * (n[2] < 55 ? 1.6 : 1) * (0.5 + Math.min(n[1], 1)); return s; });
  let best = { m: 4, o: 0, r: 0 };
  for (const m of [4, 3]) for (let o = 0; o < m; o++) {
    let a = 0, an = 0, b = 0, bn = 0; str.forEach((s, i) => { if ((i - o) % m === 0) { a += s; an++; } else { b += s; bn++; } });
    const r = (a / Math.max(1, an)) / (b / Math.max(1, bn) + 1e-6) * (m === 3 ? .9 : 1);
    if (r > best.r) best = { m, o, r };
  }
  return best;
}
/* Аккорды: хрома нот в каждом окне (полтакта или такт), сравнение с шаблонами, бас как подсказка. */
function chordsOf(notes, bars, meter, beats) {
  const step = meter === 3 ? 3 : 2, out = [];
  for (let i = 0; i < beats.length - 1; i += step) {
    const a = beats[i], b = beats[Math.min(beats.length - 1, i + step)];
    const ch = new Float32Array(12); let bass = null, bassP = 999;
    for (const n of notes) { const s = Math.max(a, n[0]), e = Math.min(b, n[0] + n[1]); if (e <= s) continue; const w = (e - s) * n[3] * (n[2] < 60 ? 1.3 : 1); ch[n[2] % 12] += w; if (n[2] < bassP && e - s > (b - a) * .2) { bassP = n[2]; bass = n[2] % 12; } }
    const norm = Math.hypot(...ch);
    if (norm < 1e-6) { out.push({ t0: a, t1: b, root: out.length ? out[out.length - 1].root : 0, q: out.length ? out[out.length - 1].q : '', weak: 1 }); continue; }
    let best = { s: -9 };
    for (let r = 0; r < 12; r++) for (const T of TEMPL) {
      let s = 0; for (const iv of T.iv) s += ch[(r + iv) % 12]; s = s / norm / Math.sqrt(T.iv.length) - T.pen + (bass === r ? .12 : 0);
      if (s > best.s) best = { s, root: r, q: T.q, iv: T.iv };
    }
    if (best.s < .45 && out.length) { const p = out[out.length - 1]; out.push({ t0: a, t1: b, root: p.root, q: p.q, iv: p.iv, weak: 1 }); }
    else out.push({ t0: a, t1: b, root: best.root, q: best.q, iv: best.iv });
  }
  const merged = [];
  for (const c of out) { const p = merged[merged.length - 1]; if (p && p.root === c.root && p.q === c.q) p.t1 = c.t1; else merged.push(Object.assign({}, c)); }
  for (const c of merged) { if (!c.iv) c.iv = TEMPL.find(t => t.q === c.q).iv; c.name = LAT[c.root] + c.q; }
  return merged;
}
function keyOf(notes) {
  const ch = new Array(12).fill(0); for (const n of notes) ch[n[2] % 12] += n[1] * n[3];
  const corr = (prof, r) => { const xs = prof.map((_, i) => prof[(i - r + 12) % 12]); const mx = xs.reduce((a, b) => a + b) / 12, my = ch.reduce((a, b) => a + b) / 12; let n = 0, dx = 0, dy = 0; for (let i = 0; i < 12; i++) { n += (xs[i] - mx) * (ch[i] - my); dx += (xs[i] - mx) ** 2; dy += (ch[i] - my) ** 2; } return n / Math.sqrt(dx * dy + 1e-9); };
  let best = { c: -2 }; for (let r = 0; r < 12; r++) { const a = corr(KMAJ, r), b = corr(KMIN, r); if (a > best.c) best = { c: a, root: r, minor: false }; if (b > best.c) best = { c: b, root: r, minor: true }; }
  best.name = NAMES[best.root] + (best.minor ? ' минор' : ' мажор'); return best;
}
/* Мелодия: группы одновременных начал, у каждой ноты «заметность»; выбираем ноту, ближе к предыдущей. */
function melodyOf(notes, voice) {
  let cand = notes.filter(n => n[2] >= 50 && n[2] <= 98).sort((a, b) => a[0] - b[0]);
  const rh = cand.filter(n => n[5] === 1); if (rh.length > cand.length * .2) cand = rh; /* в MIDI с руками мелодия — в партии правой */
  const groups = []; for (const n of cand) { const g = groups[groups.length - 1]; if (g && n[0] - g[0][0] < .06) g.push(n); else groups.push([n]); }
  const sal = n => n[3] * (0.6 + Math.min(n[1], 1.2)) * (1 + (voice ? 2.5 : .6) * (n[4] || 0)) * (n[2] >= 60 ? 1.15 : 1) * (1 + .015 * (n[2] - 60));
  const all = cand.map(sal).sort((a, b) => a - b), med = all[Math.floor(all.length / 2)] || 0;
  const mel = []; let prev = null;
  for (const g of groups) {
    let best = null, bs = -1e9;
    for (const n of g) { const s = sal(n) - (prev ? med * .55 * Math.abs(n[2] - prev[2]) / 12 : 0); if (s > bs) { bs = s; best = n; } }
    if (sal(best) < med * .35) continue;
    if (prev && best[0] < prev[0] + prev[1] && best[2] < prev[2] - 2 && sal(best) < sal(prev) * .6) continue;
    mel.push(best); prev = best;
  }
  return mel.map((n, i) => { const nx = mel[i + 1]; return [n[0], nx ? Math.min(n[1], Math.max(.08, nx[0] - n[0])) : n[1], n[2], n[3]]; });
}

const cache = new Map();
function analyze(song) {
  if (cache.has(song.id)) return cache.get(song.id);
  const raw = song.notes, dur = song.dur || songEnd(raw) + 1;
  let period, t0, meter, off;
  if (song.meta) { period = 60 / song.meta.bpm; t0 = song.meta.t0; meter = song.meta.meter; off = song.meta.off || 0; }
  else { const tp = tempo(raw, dur); period = tp.period; t0 = tp.t0; while (t0 - period > -1e-6) t0 -= period; }
  /* у «точного разбора» доли свои (темп в записи плывёт), у остальных — ровная сетка */
  const beats = song.meta && song.meta.beats ? song.meta.beats.slice() : [];
  if (!beats.length) for (let t = t0; t < dur + period; t += period) beats.push(+t.toFixed(4));
  else { while (beats[beats.length - 1] < dur + period) beats.push(+(beats[beats.length - 1] + period).toFixed(4)); }
  if (!song.meta) { const m = meterOf(raw, beats); meter = m.m; off = m.o; }
  const bars = beats.filter((_, i) => (i - off) % meter === 0 && i >= off);
  const grid = period / 4;
  const notes = raw.map(n => { const g = Math.round((n[0] - t0) / grid) * grid + t0, d = g - n[0], t = !song.midi && !song.deep && Math.abs(d) < grid * .4 ? n[0] + d * .6 : n[0], q = [+t.toFixed(3), n[1], n[2], n[3], n[4] || 0]; if (n[5] !== undefined) q.push(n[5]); return q; }).sort((a, b) => a[0] - b[0]);
  const loud = beats.map((b, i) => { const e = beats[i + 1] || b + period; let s = 0, c = 0; for (const n of notes) if (n[0] >= b - .02 && n[0] < e - .02) { s += n[3]; c++; } return s + c * .15; });
  const sorted = [...loud].sort((a, b) => a - b), q = p => sorted[Math.floor(p * (sorted.length - 1))] || 0, lo = q(.1), hi = q(.9) || 1;
  const loudN = loud.map(v => clamp((v - lo) / (hi - lo + 1e-6), 0, 1));
  const sm = loudN.map((_, i) => { let s = 0, c = 0; for (let k = -meter * 2; k <= meter * 2; k++) { const v = loudN[i + k]; if (v !== undefined) { s += v; c++; } } return s / c; });
  const climax = sm.map(v => v > .68);
  const chords = chordsOf(notes, bars, meter, beats);
  const key = keyOf(notes);
  const A = { period, bpm: Math.round(60 / period), t0, beats, bars, meter, barOff: off, notes, loud: sm, climax, chords, key, dur, grid };
  A.melody = melodyOf(notes, false); A.voice = melodyOf(notes, true);
  cache.set(song.id, A); return A;
}
const beatIdx = (A, t) => { const B = A.beats; let lo = 0, hi = B.length - 1; if (t <= B[0]) return 0; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m] <= t + 1e-6) lo = m; else hi = m - 1; } return lo; };
const beatPhase = (A, t) => { const i = beatIdx(A, t), a = A.beats[i], b = A.beats[i + 1] || a + A.period; return clamp((t - a) / (b - a), 0, .9999); };
const chordAt = (A, t) => { for (const c of A.chords) if (t >= c.t0 - .01 && t < c.t1) return c; return A.chords[A.chords.length - 1]; };
function inRange(p, lo, hi) { while (p < lo) p += 12; while (p > hi) p -= 12; return p; }
const pcIn = (pc, lo) => { let p = lo + ((pc - lo % 12) + 12) % 12; return p; };

/* Аранжировки. Возвращают ноты [t, d, p, v, рука(0 — левая, 1 — правая)] и педаль [[нажата, отпущена]]. */
const STYLES = {
  orig: 'Как в записи', classic: 'Классика', romantic: 'Романтика', jazz: 'Джаз', lullaby: 'Колыбельная',
};
function arrange(song, style, voice) {
  const A = analyze(song), P = A.period, out = [], mel = voice ? A.voice : A.melody, melSet = new Set(mel.map(n => n[0] + '|' + n[2]));
  const dyn = t => 0.72 + 0.5 * A.loud[beatIdx(A, t)];
  const add = (t, d, p, v, h) => { if (p >= 21 && p <= 108 && d > .02) out.push([+t.toFixed(3), +d.toFixed(3), p, clamp(+v.toFixed(2), .08, 1), h]); };
  let tempoK = 1;
  if (style === 'orig') {
    for (const n of A.notes) add(n[0], n[1], n[2], n[3], n[5] !== undefined ? n[5] : melSet.has(n[0] + '|' + n[2]) || n[2] >= 60 ? 1 : 0);
  } else {
    for (const n of mel) {
      let p = n[2], t = n[0], v = n[3] * .85 * dyn(n[0]);
      if (style === 'lullaby') { p = inRange(p, 67, 91); v *= .62; }
      if (style === 'jazz') { const ph = beatPhase(A, t); if (Math.abs(ph - .5) < .12) t += P * .16; }
      p = inRange(p, 55, 96);
      add(t, n[1], p, v, 1);
      const bi = beatIdx(A, n[0]), bp = beatPhase(A, n[0]), onBeat = bp < .1 || bp > .9;
      if (style === 'romantic' && A.climax[bi] && p - 12 >= 55) add(t, n[1], p - 12, v * .7, 1);
      if (style === 'classic' && onBeat && (bi - A.barOff) % A.meter === 0) { const c = chordAt(A, n[0]); const pcs = c.iv.map(iv => (c.root + iv) % 12); let h = p - 3; while (h > p - 10 && !pcs.includes(h % 12)) h--; if (h > p - 10 && h >= 55) add(t, n[1] * .9, h, v * .55, 1); }
      if (style === 'jazz' && n[1] > P * .9 && Math.random() < .35) add(t - .05, .05, p - 1, v * .45, 1);
    }
    for (const c of A.chords) {
      const r = c.root, pcs = c.iv.map(iv => (r + iv) % 12), third = pcs[1], fifth = pcs[2] !== undefined ? pcs[2] : (r + 7) % 12;
      const seventh = c.iv.length > 3 ? pcs[3] : (c.q === 'm' ? (r + 10) % 12 : (r + 11) % 12);
      const startBeat = A.beats.findIndex(b => b >= c.t0 - .01);
      for (let bi = Math.max(0, startBeat); bi < A.beats.length && A.beats[bi] < c.t1 - .01; bi++) {
        const b = A.beats[bi], v = .42 * dyn(b), pos = ((bi - A.barOff) % A.meter + A.meter) % A.meter;
        if (style === 'classic') {
          const seq = [pcIn(r, 48), pcIn(fifth, 48), pcIn(third, 55), pcIn(fifth, 48)];
          add(b, P * .48, seq[(pos * 2) % 4], v, 0); add(b + P / 2, P * .48, seq[(pos * 2 + 1) % 4], v * .85, 0);
        } else if (style === 'romantic') {
          const seq = [pcIn(r, 36), pcIn(fifth, 43), pcIn(r, 48), pcIn(third, 52), pcIn(fifth, 55), pcIn(third, 52), pcIn(r, 48), pcIn(fifth, 43)];
          for (let k = 0; k < 2; k++) add(b + k * P / 2, P * 1.2, seq[(pos * 2 + k) % 8], v * (k ? .8 : 1), 0);
        } else if (style === 'jazz') {
          if (pos % 2 === 0) add(b, P * .85, pcIn(pos === 0 ? r : fifth, 36), v * 1.15, 0);
          else { add(b, P * .55, pcIn(third, 52), v * .9, 0); add(b, P * .55, pcIn(seventh, 55), v * .9, 0); }
        } else if (style === 'lullaby') {
          if (pos === 0) { const len = P * A.meter * .98; add(b, len, pcIn(r, 36), v * .75, 0); add(b + P * .5, len - P * .5, pcIn(fifth, 43), v * .6, 0); add(b + P, len - P, pcIn(third, 52), v * .55, 0); }
        }
      }
    }
    if (style === 'lullaby') tempoK = .85;
  }
  out.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const pedal = [];
  for (const c of A.chords) { const a = c.t0 + .02, b = c.t1 - (style === 'jazz' ? P * .3 : .04); if (b - a > .1) pedal.push([a, b]); }
  return { notes: out, pedal, tempoK, A };
}
function pedalUp(pedal, t) { for (const [a, b] of pedal) { if (t >= a && t < b) return b; if (a > t) break; } return t; }

/* ---------- Группа на синтезаторе ----------
   Возвращает события по времени: ['d', t, вид, сила] — барабаны, ['n', t, длина, высота, сила, голос] — ноты,
   и для сцены: кто когда играет (act по долям) и удары бочки/малого барабана. */
const GM_DRUM = { 35: 'kick', 36: 'kick', 37: 'snare', 38: 'snare', 39: 'clap', 40: 'snare', 41: 'tom', 43: 'tom', 45: 'tom', 47: 'tom', 48: 'tom', 50: 'tom', 42: 'hat', 44: 'hat', 46: 'ohat', 49: 'crash', 52: 'crash', 55: 'crash', 57: 'crash', 51: 'ride', 53: 'ride', 59: 'ride' };
const gmVoice = prog => prog < 8 ? 'piano' : prog < 16 ? 'pluck' : prog < 24 ? 'pad' : prog < 32 ? 'pluck' : prog < 40 ? 'bass' : prog < 52 ? 'strings' : prog < 56 ? 'pad' : prog < 64 ? 'brass' : prog < 72 ? 'lead' : prog < 80 ? 'flute' : prog < 88 ? 'lead' : prog < 104 ? 'pad' : 'pluck';
const PART_OF = { bass: 'bass', pad: 'keys', strings: 'keys', pluck: 'keys', piano: 'keys', flute: 'lead', lead: 'lead', brass: 'lead' };
function bandParts(song, A, midiBand) {
  const ev = [], B = A.beats, nb = B.length - 1, P = A.period, meter = A.meter, off = A.barOff || 0, sb = song.band;
  const beatT = x => { const i = clamp(Math.floor(x), 0, nb - 1), f = x - i; return B[i] + f * (B[i + 1] - B[i]); };
  const posOf = i => ((i - off) % meter + meter) % meter, bpm = 60 / P, dance = bpm >= 110 && bpm <= 140;
  const drum = (t, k, v) => ev.push(['d', +t.toFixed(3), k, +v.toFixed(2)]), note = (t, d, p, v, voice) => { if (p >= 24 && p <= 100 && d > .03) ev.push(['n', +t.toFixed(3), +d.toFixed(3), p, +clamp(v, .1, 1).toFixed(2), voice]); };
  if (midiBand && midiBand.length) {   /* из MIDI-файла: все не фортепианные партии как есть */
    for (const n of midiBand) { if (n[4] === 9) { const k = GM_DRUM[n[2]]; if (k) drum(n[0], k, n[3]); } else note(n[0], n[1], n[2], n[3], gmVoice(n[5])); }
  } else {
    const loud = i => sb ? null : (A.loud[i] || 0), act = (k, i) => sb ? (sb.act[k][i] || 0) : null;
    const eDr = i => sb ? act('drums', i) : (meter === 3 ? 0 : loud(i)), eBs = i => sb ? act('bass', i) : loud(i), eKs = i => sb ? Math.max(act('keys', i), .25) : loud(i);
    /* барабаны */
    if (meter !== 3) {
      if (sb) { for (const t of sb.hits.kick) { const i = beatIdx(A, t); if (eDr(i) > .3) drum(t, 'kick', .9); } for (const t of sb.hits.snare) { const i = beatIdx(A, t); if (eDr(i) > .3) drum(t, 'clap', .75); } }
      for (let i = 0; i < nb; i++) { const e = eDr(i), pos = posOf(i), b = B[i], h = (B[i + 1] - b) / 2;
        if (e > .3) { drum(b + h, dance ? 'ohat' : 'hat', .45 + .3 * e); if (!dance) drum(b, 'hat', .35 + .2 * e); }
        if (pos === 0 && e > .5 && i >= meter && eDr(i - meter) < .3) drum(b, 'crash', .8);
        if (!sb) { if (e > .55) { if (dance || pos % 2 === 0) drum(b, 'kick', .9); if (pos % 2 === 1) drum(b, 'clap', .8); if (!dance && pos === 2) drum(b + h, 'kick', .6); }
          else if (e > .28) { if (pos % 2 === 0) drum(b, 'kick', .75); if (pos % 2 === 1) drum(b, 'snare', .55); } } } }
    /* бас и аккорды */
    for (let i = 0; i < nb; i++) {
      const b = B[i], len = B[i + 1] - b, c = chordAt(A, b + .01) || { root: 0, iv: [0, 4, 7] }, tones = c.iv.map(x => (c.root + x) % 12), pos = posOf(i), e = eBs(i);
      const bpc = k => { const q = sb && sb.bass8 ? sb.bass8[i * 2 + k] : -1; return q >= 0 && tones.includes(q % 12) ? q % 12 : c.root; }, low = pc => 28 + ((pc - 28) % 12 + 12) % 12;
      if (meter === 3) { if (pos === 0 && e > .1) note(b, len * .9, low(c.root) + 12, .6, 'bass'); }
      else if (e > .55) { for (let k = 0; k < 2; k++) note(b + k * len / 2, len * .45, low(bpc(k)), .8 - k * .1, 'bass'); }
      else if (e > .28) note(b, len * .9, low(bpc(0)), .65, 'bass');
      else if (e > .12 && pos % 2 === 0) note(b, len * 1.8, low(bpc(0)), .5, 'bass');
    }
    for (const c of A.chords) { const i = beatIdx(A, c.t0 + .01), e = eKs(i); if (e < .15) continue; const pcs = c.iv.slice(0, 3).map(x => (c.root + x) % 12), voice = meter === 3 || bpm < 90 ? 'strings' : 'pad';
      for (const pc of pcs) note(c.t0 + .01, Math.max(.2, c.t1 - c.t0 - .03), 55 + ((pc - 55) % 12 + 12) % 12, .45 + .35 * e, voice); }
  }
  ev.sort((a, b) => a[1] - b[1]);
  /* для сцены: кто когда играет */
  const actA = { drums: new Array(nb).fill(0), bass: new Array(nb).fill(0), keys: new Array(nb).fill(0), lead: new Array(nb).fill(0) }, hits = { kick: [], snare: [] };
  for (const e of ev) { const i = beatIdx(A, e[1]); if (e[0] === 'd') { actA.drums[i] = 1; if (e[2] === 'kick') hits.kick.push(e[1]); if (e[2] === 'snare' || e[2] === 'clap') hits.snare.push(e[1]); } else { const pt = PART_OF[e[5]] || 'keys'; for (let k = i; k <= beatIdx(A, e[1] + e[2] - .01); k++) actA[pt][k] = Math.max(actA[pt][k], e[4]); } }
  const has = {}; for (const k in actA) has[k] = actA[k].filter(v => v > .3).length > nb * .1;
  return { ev, vis: { act: actA, has, hits } };
}

window.MU = { analyze, arrange, STYLES, pedalUp, chordAt, beatIdx, NAMES, LAT, songEnd, bandParts, gmVoice, GM_DRUM };
})();
