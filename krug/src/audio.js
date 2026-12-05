/* «Круг призыва» — музыка и звуки. Записей нет: всё синтезируется на ходу.
   Инструменты: струнные, хор, арфа, щипковые, колокольчики, флейта, медь, бас, литавры и барабаны.
   У заставки, карты похода и каждой локации свой напев: лад, темп, последовательность аккордов и мелодия.
   Мелодия собирается по правилам (опорные звуки аккорда на сильных долях, плавное движение) и повторяется — её можно запомнить.
   Тот же код умеет записать музыку без звука (OfflineAudioContext) — так её проверяют тесты. */
(function (root) {
'use strict';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
/* лады: ступени в полутонах */
const SC = { aeol: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], ion: [0, 2, 4, 5, 7, 9, 11], phr: [0, 1, 3, 5, 7, 8, 10],
  hij: [0, 1, 4, 5, 7, 8, 10], lyd: [0, 2, 4, 6, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };
const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const hash = str => { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 2147483647; return h || 1; };

/* ---------- звуковой тракт: громкость музыки и звуков, эхо зала, задержка, мягкий ограничитель ---------- */
function Engine(ac) {
  const c = ac; this.ac = c;
  this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -16; this.comp.knee.value = 10; this.comp.ratio.value = 4; this.comp.attack.value = 0.004; this.comp.release.value = 0.25;
  this.master = c.createGain(); this.master.gain.value = 0.85; this.master.connect(this.comp); this.comp.connect(c.destination);
  /* эхо зала: шум, затухающий за 2,8 секунды, — свой в каждом ухе */
  const sr = c.sampleRate, n = Math.floor(sr * 1.7), ir = c.createBuffer(2, n, sr), r = rng(99);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) { const k = i / n; d[i] = (r() * 2 - 1) * Math.pow(1 - k, 3) * (i < sr * 0.01 ? i / (sr * 0.01) : 1); } }
  this.rev = c.createConvolver(); this.rev.buffer = ir; this.revOut = c.createGain(); this.revOut.gain.value = 0.5; this.rev.connect(this.revOut); this.revOut.connect(this.master);
  this.dly = c.createDelay(1.5); this.dly.delayTime.value = 0.36; const fb = c.createGain(); fb.gain.value = 0.32; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600;
  this.dly.connect(dl); dl.connect(fb); fb.connect(this.dly); this.dlyOut = c.createGain(); this.dlyOut.gain.value = 0.35; dl.connect(this.dlyOut); this.dlyOut.connect(this.master); this.dlyOut.connect(this.rev);
  this.mus = c.createGain(); this.mus.gain.value = 0.55; this.mus.connect(this.master); this.musRev = c.createGain(); this.musRev.gain.value = 0.42; this.mus.connect(this.musRev); this.musRev.connect(this.rev);
  this.fx = c.createGain(); this.fx.gain.value = 0.8; this.fx.connect(this.master); this.fxRev = c.createGain(); this.fxRev.gain.value = 0.22; this.fx.connect(this.fxRev); this.fxRev.connect(this.rev);
  const nb = c.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0), r2 = rng(5); for (let i = 0; i < nd.length; i++) nd[i] = r2() * 2 - 1; this.nb = nb;
}
const P = Engine.prototype;
P.osc = function (type, f, t, end, out) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(end); return o; };
P.noise = function (t, end, out) { const s = this.ac.createBufferSource(); s.buffer = this.nb; s.loop = true; s.connect(out); s.start(t, Math.random() * 1.5); s.stop(end); return s; };
P.gain = function (out, v) { const g = this.ac.createGain(); g.gain.value = v === undefined ? 1 : v; g.connect(out); return g; };
P.filt = function (type, f, q, out) { const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(out); return b; };
P.pan = function (p, out) { if (!this.ac.createStereoPanner) return out; const s = this.ac.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p || 0)); s.connect(out); return s; };
/* огибающая громкости: нарастание a, спад к уровню s за d, затухание r после конца ноты */
const env = (g, t, peak, a, len, rel, sus) => { const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); if (sus !== undefined) { p.setTargetAtTime(peak * sus, t + a, Math.max(0.02, len / 3)); p.setValueAtTime(peak * sus * 0.98, t + len); } else p.setValueAtTime(peak, t + len); p.exponentialRampToValueAtTime(0.0001, t + len + rel); return t + len + rel + 0.05; };
const dec = (g, t, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return t + a + d + 0.05; };

/* ---------- инструменты: (тракт, выход, время, нота, длительность в секундах, сила 0…1) ---------- */
const INST = {
  /* струнные: три пилы с расстройкой, мягкий фильтр, медленное нарастание */
  pad(E, o, t, m, d, v) { const g = E.gain(o, 0), f = E.filt('lowpass', 900, 0.6, g), end = env(g, t, 0.05 * v, Math.min(0.9, d * 0.4), d, 1.4);
    f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1500, t + d * 0.5); f.frequency.linearRampToValueAtTime(800, t + d + 1);
    for (const dt of [-8, 8]) { const s = E.osc('sawtooth', mtof(m), t, end, f); s.detune.value = dt; } },
  /* хор: пилы через две полосы-форманты «а», с лёгким дрожанием */
  choir(E, o, t, m, d, v) { const g = E.gain(o, 0), end = env(g, t, 0.09 * v, Math.min(1.1, d * 0.5), d, 1.6), a = E.filt('bandpass', 760, 5, g), b = E.filt('bandpass', 1150, 6, g), l = E.ac.createOscillator(), lg = E.ac.createGain();
    lg.gain.value = 7; l.frequency.value = 5; l.connect(lg); l.start(t); l.stop(end); for (const dt of [-12, 0, 11]) { const s = E.osc('sawtooth', mtof(m), t, end, a); s.connect(b); s.detune.value = dt; lg.connect(s.detune); } },
  /* арфа: треугольник с призвуком октавой выше, долго звенит */
  harp(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.17 * v, 0.004, 1.3); E.osc('triangle', mtof(m), t, end, g); },
  /* щипковые (уд, лютня): пила с быстро закрывающимся фильтром */
  pluck(E, o, t, m, d, v) { const g = E.gain(o, 0), f = E.filt('lowpass', 3000, 2, g), end = dec(g, t, 0.13 * v, 0.003, 0.9); f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.35); E.osc('sawtooth', mtof(m), t, end, f); },
  /* колокольчик: частотная модуляция с нецелым отношением */
  bell(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.13 * v, 0.003, 2.6), f0 = mtof(m), c = E.osc('sine', f0, t, end, g), mg = E.gain(c.frequency, 0); mg.gain.setValueAtTime(f0 * 2.2, t); mg.gain.exponentialRampToValueAtTime(f0 * 0.05, t + 1.5); E.osc('sine', f0 * 3.5, t, end, mg); },
  /* челеста: чистый тон и тихий звон сверху */
  celesta(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.12 * v, 0.003, 1.1); E.osc('sine', mtof(m), t, end, g); E.osc('sine', mtof(m) * 4, t, end, E.gain(g, 0.12)); },
  /* флейта: синус с вибрато и дыханием */
  flute(E, o, t, m, d, v) { const g = E.gain(o, 0), end = env(g, t, 0.13 * v, 0.07, Math.max(0.05, d - 0.05), 0.18, 0.85), s = E.osc('sine', mtof(m), t, end, g); E.osc('triangle', mtof(m), t, end, E.gain(g, 0.25));
    const l = E.ac.createOscillator(), lg = E.ac.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + Math.min(0.4, d)); l.connect(lg); lg.connect(s.detune); l.start(t); l.stop(end);
    const b = E.filt('bandpass', mtof(m) * 2, 1.2, E.gain(g, 0.08)); E.noise(t, end, b); },
  /* медь: две пилы, фильтр раскрывается в начале ноты */
  brass(E, o, t, m, d, v) { const g = E.gain(o, 0), f = E.filt('lowpass', 500, 1.5, g), end = env(g, t, 0.075 * v, 0.05, Math.max(0.05, d - 0.05), 0.2, 0.8);
    f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2400, t + 0.08); f.frequency.setTargetAtTime(1300, t + 0.08, 0.2); for (const dt of [-6, 6]) { const s = E.osc('sawtooth', mtof(m), t, end, f); s.detune.value = dt; } },
  /* струнное остинато: короткие смычковые удары */
  saw(E, o, t, m, d, v) { const g = E.gain(o, 0), f = E.filt('lowpass', 2200, 0.8, g), end = env(g, t, 0.07 * v, 0.015, Math.max(0.05, d * 0.8), 0.12, 0.6); E.osc('sawtooth', mtof(m), t, end, f); },
  bass(E, o, t, m, d, v) { const g = E.gain(o, 0), f = E.filt('lowpass', 1100, 0.9, g), end = env(g, t, 0.2 * v, 0.012, Math.max(0.05, d - 0.03), 0.12, 0.7); E.osc('sine', mtof(m), t, end, f); E.osc('sawtooth', mtof(m), t, end, E.gain(f, 0.35)); },
  /* ---- ударные ---- */
  kick(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.7 * v, 0.002, 0.35), s = E.osc('sine', 140, t, end, g); s.frequency.exponentialRampToValueAtTime(42, t + 0.13); },
  snare(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.32 * v, 0.002, 0.18); E.noise(t, end, E.filt('bandpass', 2000, 0.8, g)); const g2 = E.gain(o, 0); E.osc('triangle', 190, t, dec(g2, t, 0.25 * v, 0.002, 0.08), g2); },
  hat(E, o, t, m, d, v) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.1 * v, 0.001, 0.045), E.filt('highpass', 7500, 0.7, g)); },
  shaker(E, o, t, m, d, v) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.07 * v, 0.012, 0.07), E.filt('bandpass', 6000, 2, g)); },
  timp(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.55 * v, 0.004, 1.4), s = E.osc('sine', mtof(m || 38) * 1.04, t, end, E.filt('lowpass', 400, 0.7, g)); s.frequency.exponentialRampToValueAtTime(mtof(m || 38), t + 0.2); const g2 = E.gain(o, 0); E.noise(t, dec(g2, t, 0.2 * v, 0.002, 0.15), E.filt('lowpass', 500, 0.7, g2)); },
  taiko(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.75 * v, 0.003, 0.7), s = E.osc('sine', 115, t, end, g); s.frequency.exponentialRampToValueAtTime(48, t + 0.3); const g2 = E.gain(o, 0); E.noise(t, dec(g2, t, 0.35 * v, 0.002, 0.12), E.filt('lowpass', 900, 0.7, g2)); },
  dum(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.45 * v, 0.002, 0.3), s = E.osc('sine', 190, t, end, g); s.frequency.exponentialRampToValueAtTime(105, t + 0.12); },
  tek(E, o, t, m, d, v) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.18 * v, 0.001, 0.04), E.filt('highpass', 3000, 0.8, g)); const g2 = E.gain(o, 0); E.osc('sine', 640, t, dec(g2, t, 0.1 * v, 0.001, 0.03), g2); },
  drip(E, o, t, m, d, v) { const g = E.gain(o, 0), end = dec(g, t, 0.09 * v, 0.002, 0.18), s = E.osc('sine', 1500 + (m || 0) * 30, t, end, g); s.frequency.exponentialRampToValueAtTime(2600 + (m || 0) * 30, t + 0.1); },
};

/* ---------- напевы ----------
   prog — аккорды по тактам (ступени лада), L — партии: i — инструмент, k — что играет (chord — аккорд на такт, arp — перебор восьмыми,
   bass — бас по рисунку [начало, длина, звук аккорда] в восьмых, mel — мелодия, drum — ударные по рисунку из 16 долей),
   o — сдвиг в полутонах, s — в каких частях пьесы звучит (пьеса идёт кругом из четырёх частей: вступление, тема, развитие, затишье). */
const TR = {
  title: { vol: 0.85, bpm: 72, root: 50, sc: 'aeol', prog: [0, 5, 2, 6, 0, 5, 3, 4], L: [
    { i: 'pad', k: 'chord', o: 0, v: 0.9, s: [0, 1, 2, 3] }, { i: 'harp', k: 'arp', o: 12, pat: [0, 1, 2, 3, 2, 1, 2, 1], v: 0.8, s: [0, 1, 2, 3], p: 0.3 },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 4, 0], [4, 4, 0]], v: 0.8, s: [1, 2, 3] }, { i: 'flute', k: 'mel', o: 12, v: 0.9, s: [1, 2], dl: 1, p: -0.2 },
    { i: 'choir', k: 'chord', o: 12, v: 0.6, s: [2] }, { i: 'timp', k: 'drum', pat: { timp: 'x.......x.......' }, v: 0.7, s: [2] } ] },
  map: { vol: 0.85, bpm: 96, root: 55, sc: 'ion', prog: [0, 4, 5, 3, 0, 4, 3, 4], L: [
    { i: 'pluck', k: 'arp', o: 0, pat: [0, 2, 1, 2, 3, 2, 1, 2], v: 0.8, s: [0, 1, 2, 3], p: 0.35 }, { i: 'pad', k: 'chord', o: -12, v: 0.6, s: [0, 1, 2, 3] },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 3, 0], [3, 1, 0], [4, 4, 2]], v: 0.8, s: [1, 2] }, { i: 'flute', k: 'mel', o: 12, v: 0.85, s: [1, 2], dl: 1, p: -0.25 },
    { i: 'drum', k: 'drum', pat: { shaker: '..x...x...x...x.', dum: 'x.......x.x.....', tek: '....x.......x...' }, v: 0.7, s: [1, 2] } ] },
  forest: { vol: 1, bpm: 84, root: 50, sc: 'dor', prog: [0, 6, 0, 3, 2, 6, 4, 3], L: [
    { i: 'harp', k: 'arp', o: 12, pat: [0, 1, 2, 1, 3, 1, 2, 1], v: 0.8, s: [0, 1, 2, 3], p: 0.3 }, { i: 'pad', k: 'chord', o: 0, v: 0.7, s: [0, 1, 2, 3] },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 6, 0], [6, 2, 2]], v: 0.8, s: [1, 2, 3] }, { i: 'flute', k: 'mel', o: 12, v: 0.9, s: [1, 2], dl: 1, p: -0.2 },
    { i: 'drum', k: 'drum', pat: { dum: 'x.....x...x.....', shaker: '....x.......x...' }, v: 0.55, s: [2] } ] },
  swamp: { vol: 1.75, bpm: 64, root: 52, sc: 'phr', prog: [0, 1, 0, 6, 0, 1, 5, 6], L: [
    { i: 'pad', k: 'chord', o: -12, v: 1, s: [0, 1, 2, 3] }, { i: 'bell', k: 'arp', o: 12, pat: [0, -1, -1, 2, -1, 1, -1, -1], v: 0.6, s: [0, 1, 2, 3], p: 0.4 },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 8, 0]], v: 0.8, s: [0, 1, 2, 3] }, { i: 'choir', k: 'mel', o: 0, v: 0.8, s: [1, 2], slow: 1 },
    { i: 'drip', k: 'drum', pat: { drip: '......x.......x.' }, v: 0.6, s: [0, 2, 3] } ] },
  desert: { vol: 1.15, bpm: 100, root: 50, sc: 'hij', prog: [0, 1, 0, 3, 6, 3, 1, 0], L: [
    { i: 'pluck', k: 'arp', o: 0, pat: [0, 0, 1, 2, 1, 0, 2, 1], v: 0.85, s: [0, 1, 2, 3], p: -0.3 }, { i: 'pad', k: 'chord', o: -12, v: 0.55, s: [1, 2, 3] },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 2, 0], [3, 1, 0], [4, 2, 0], [6, 2, 1]], v: 0.8, s: [1, 2] }, { i: 'flute', k: 'mel', o: 12, v: 0.9, s: [1, 2], dl: 1, p: 0.25 },
    { i: 'drum', k: 'drum', pat: { dum: 'x.....x...x.....', tek: '..x.x...x...x.xx', shaker: 'x.x.x.x.x.x.x.x.' }, v: 0.7, s: [0, 1, 2] } ] },
  snow: { vol: 1.4, bpm: 76, root: 45, sc: 'aeol', prog: [0, 5, 2, 6, 0, 5, 6, 4], L: [
    { i: 'celesta', k: 'arp', o: 24, pat: [0, 2, 1, 3, 2, 1, 3, 2], v: 0.75, s: [0, 1, 2, 3], p: 0.35 }, { i: 'pad', k: 'chord', o: 12, v: 0.8, s: [0, 1, 2, 3] },
    { i: 'bass', k: 'bass', o: 0, pat: [[0, 8, 0]], v: 0.7, s: [1, 2, 3] }, { i: 'bell', k: 'mel', o: 24, v: 0.8, s: [1, 2], dl: 1, p: -0.3 },
    { i: 'harp', k: 'arp', o: 12, pat: [0, -1, 1, -1, 2, -1, 1, -1], v: 0.6, s: [2], p: -0.4 } ] },
  sky: { vol: 0.95, bpm: 88, root: 53, sc: 'lyd', prog: [0, 1, 0, 1, 5, 2, 1, 4], L: [
    { i: 'harp', k: 'arp', o: 12, pat: [0, 1, 2, 3, 2, 3, 2, 1], v: 0.8, s: [0, 1, 2, 3], p: 0.3 }, { i: 'pad', k: 'chord', o: 0, v: 0.75, s: [0, 1, 2, 3] },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 4, 0], [4, 2, 2], [6, 2, 1]], v: 0.75, s: [1, 2, 3] }, { i: 'flute', k: 'mel', o: 12, v: 0.9, s: [1, 2], dl: 1, p: -0.2 },
    { i: 'drum', k: 'drum', pat: { shaker: '..x...x...x...x.', hat: 'x...x...x...x...' }, v: 0.5, s: [2] } ] },
  volcano: { vol: 1.7, bpm: 108, root: 48, sc: 'harm', prog: [0, 5, 3, 4, 0, 5, 6, 4], L: [
    { i: 'saw', k: 'arp', o: 12, pat: [0, 0, 1, 0, 2, 0, 1, 0], v: 1, s: [0, 1, 2, 3], p: -0.25 }, { i: 'pad', k: 'chord', o: -12, v: 0.8, s: [1, 2, 3] },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 2]], v: 0.7, s: [0, 1, 2] }, { i: 'brass', k: 'mel', o: 12, v: 0.95, s: [1, 2], p: 0.2 },
    { i: 'drum', k: 'drum', pat: { taiko: 'x.....x...x.....', snare: '....x.......x..x', timp: 'x...............' }, v: 0.8, s: [0, 1, 2] } ] },
  shroom: { vol: 1.0, bpm: 80, root: 49, sc: 'dor', prog: [0, 3, 0, 6, 5, 3, 1, 4], L: [
    { i: 'celesta', k: 'arp', o: 12, pat: [0, 2, 1, 2, 3, 2, 1, 2], v: 0.7, s: [0, 1, 2, 3], p: -0.35 }, { i: 'pad', k: 'chord', o: -12, v: 0.75, s: [0, 1, 2, 3] },
    { i: 'pluck', k: 'arp', o: 0, pat: [0, -1, -1, 1, -1, -1, 2, -1], v: 0.6, s: [1, 2], p: 0.4, dl: 1 }, { i: 'bass', k: 'bass', o: -12, pat: [[0, 3, 0], [4, 3, 0], [6, 2, 1]], v: 0.8, s: [1, 2, 3] },
    { i: 'flute', k: 'mel', o: 12, v: 0.85, s: [1, 2], dl: 1, p: 0.2 }, { i: 'drip', k: 'drum', pat: { drip: '..x.......x..x..' }, v: 0.55, s: [0, 1, 2, 3] },
    { i: 'drum', k: 'drum', pat: { shaker: '....x.......x...', dum: 'x.......x.......' }, v: 0.55, s: [2] } ] },
  astral: { vol: 1, bpm: 70, root: 47, sc: 'aeol', prog: [0, 5, 6, 2, 0, 3, 6, 4], L: [
    { i: 'choir', k: 'chord', o: 12, v: 0.9, s: [0, 1, 2, 3] }, { i: 'bell', k: 'arp', o: 24, pat: [0, -1, 2, -1, 1, -1, 3, -1], v: 0.7, s: [0, 1, 2, 3], p: 0.35 },
    { i: 'bass', k: 'bass', o: -12, pat: [[0, 8, 0]], v: 0.9, s: [1, 2, 3] }, { i: 'brass', k: 'mel', o: 12, v: 0.8, s: [2], p: -0.2 }, { i: 'flute', k: 'mel', o: 12, v: 0.8, s: [1], dl: 1, p: -0.2 },
    { i: 'pad', k: 'chord', o: 0, v: 0.6, s: [1, 2] }, { i: 'drum', k: 'drum', pat: { timp: 'x.......x...x...' }, v: 0.75, s: [1, 2] } ] },
};
/* мелодия на восемь тактов: такты 5–6 повторяют 1–2, последний такт приходит на опорный звук */
function melody(T, seed) { const r = rng(seed), out = [], RH = [[2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 4], [4, 2, 2], [1, 1, 2, 2, 2], [6, 2], [2, 2, 4], [3, 1, 4], [2, 2, 1, 1, 2]], SLOW = [[8], [4, 4], [6, 2]];
  let cur = 9; const lo = 6, hi = 15, bars = [];
  for (let b = 0; b < T.prog.length; b++) { if (b === 4 || b === 5) { bars.push(bars[b - 4].map(n => n.slice())); cur = bars[b][bars[b].length - 1][2]; continue; }
    const d = T.prog[b], ct = [d, d + 2, d + 4, d + 7, d + 9, d + 11, d - 3, d - 5].filter(x => x >= lo && x <= hi), last = b === T.prog.length - 1 || b === 3,
      rh = last ? (T.slow ? [8] : [4, 4]) : (T.slow ? SLOW : RH)[Math.floor(r() * (T.slow ? SLOW : RH).length)], notes = []; let pos = 0;
    rh.forEach((len, j) => { let deg; if (pos % 4 === 0) { let best = 99; for (const c of ct) { const dd = Math.abs(c - cur) + r() * 1.5; if (dd < best) { best = dd; deg = c; } } }
      else { const st = [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]; deg = Math.max(lo, Math.min(hi, cur + st)); }
      if (last && j === rh.length - 1) deg = ct.reduce((a, c) => (c % 7 === d % 7 && Math.abs(c - cur) < Math.abs(a - cur) ? c : a), ct[0]);
      if (!(pos % 4) || r() > 0.12) notes.push([pos, len, deg]); cur = deg; pos += len; });
    bars.push(notes); }
  bars.forEach((ns, b) => ns.forEach(n => out.push([b].concat(n)))); return out; }
const deg2m = (T, deg) => { const s = SC[T.sc], o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7; return T.root + o * 12 + s[i]; };
for (const k in TR) { const T = TR[k]; T.mels = {}; T.L.forEach((L, j) => { if (L.k === 'mel') T.mels[j] = melody({ prog: T.prog, slow: L.slow }, hash(k + j)); }); }

/* один такт пьесы: n — номер такта от начала, t — его время */
P.bar = function (T, outs, n, t, live) { const beat = 60 / T.bpm, e8 = beat / 2, s16 = beat / 4, nb = T.prog.length, b = n % nb, sec = Math.floor(n / nb) % 4, d = T.prog[b], r = Math.random;
  T.L.forEach((L, j) => { if (!L.s.includes(sec)) return; const I = INST[L.i], o = outs[j], hum = () => (live ? (r() - 0.5) * 0.012 : 0), vel = () => L.v * (0.85 + r() * 0.15);
    if (L.k === 'chord') for (const k of [0, 2, 4]) I(this, o, t, deg2m(T, d + k) + L.o, beat * 4, L.v);
    else if (L.k === 'arp') L.pat.forEach((ti, q) => { if (ti < 0) return; const tone = [d, d + 2, d + 4, d + 7][ti]; I(this, o, t + q * e8 + hum(), deg2m(T, tone) + L.o, e8, vel() * (q % 2 ? 0.8 : 1)); });
    else if (L.k === 'bass') L.pat.forEach(([st, len, ti]) => I(this, o, t + st * e8, deg2m(T, [d, d + 2, d + 4][ti]) + L.o, len * e8, L.v));
    else if (L.k === 'mel') T.mels[j].forEach(([mb, st, len, deg]) => { if (mb === b) I(this, o, t + st * e8 + hum(), deg2m(T, deg) + L.o, len * e8, vel()); });
    else if (L.k === 'drum') for (const name in L.pat) [...L.pat[name]].forEach((ch, q) => { if (ch === 'x') INST[name](this, o, t + q * s16 + hum(), name === 'timp' ? T.root - 12 : 0, s16, vel()); }); }); };
/* выходы партий одной пьесы: своя громкость (для смены пьес), стерео и задержка для мелодий */
P.outs = function (T, into) { const g = this.gain(into, 0.0001); return { g, o: T.L.map(L => { const p = this.pan(L.p || 0, g); if (L.dl) { const s = this.gain(this.dly, 0.5); const m = this.gain(p, 1); m.connect(s); return m; } return p; }) }; };
/* записать пьесу целиком без звука (для проверок): длина в секундах */
P.render = function (name, sec) { const T = TR[name], O = this.outs(T, this.mus); O.g.gain.value = T.vol || 1; const barLen = 240 / T.bpm; for (let n = 0, t = 0.05; t < sec; n++, t += barLen) this.bar(T, O.o, n, t, false); };

/* ---------- звуки событий ---------- */
const FX = {
  tap(E, t, o) { const g = E.gain(o, 0); E.osc('sine', 1400, t, dec(g, t, 0.12, 0.002, 0.06), g); const g2 = E.gain(o, 0); E.noise(t, dec(g2, t, 0.06, 0.001, 0.02), E.filt('highpass', 4000, 0.7, g2)); },
  step(E, t, o) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.22, 0.004, 0.07), E.filt('lowpass', 520, 0.8, g)); },
  wing(E, t, o) { for (const dt of [0, 0.15]) { const g = E.gain(o, 0), f = E.filt('bandpass', 500, 1.2, g); f.frequency.setValueAtTime(400, t + dt); f.frequency.exponentialRampToValueAtTime(1500, t + dt + 0.14); E.noise(t + dt, dec(g, t + dt, 0.35, 0.03, 0.13), f); } },
  hit(E, t, o) { const g = E.gain(o, 0), s = E.osc('sine', 170, t, dec(g, t, 0.55, 0.002, 0.16), g); s.frequency.exponentialRampToValueAtTime(50, t + 0.14); const g2 = E.gain(o, 0); E.noise(t, dec(g2, t, 0.35, 0.002, 0.1), E.filt('lowpass', 1800, 0.7, g2)); },
  hurt(E, t, o) { const g = E.gain(o, 0), f = E.filt('lowpass', 900, 1, g), s = E.osc('sawtooth', 260, t, dec(g, t, 0.16, 0.005, 0.14), f); s.frequency.exponentialRampToValueAtTime(140, t + 0.14); FX.hit(E, t, E.gain(o, 0.5)); },
  shot(E, t, o, el) { const g = E.gain(o, 0), f = E.filt('bandpass', 1200, 1.5, g); f.frequency.setValueAtTime(el === 'air' ? 3000 : 1500, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.25); E.noise(t, dec(g, t, 0.35, 0.02, 0.25), f);
    const g2 = E.gain(o, 0), s = E.osc(el === 'water' ? 'sine' : 'triangle', el === 'water' ? 500 : 900, t, dec(g2, t, 0.12, 0.003, 0.14), g2); s.frequency.exponentialRampToValueAtTime(el === 'water' ? 1300 : 260, t + 0.14); },
  /* заклинания по стихиям */
  fire(E, t, o) { const g = E.gain(o, 0), f = E.filt('bandpass', 400, 1, g); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.35); f.frequency.exponentialRampToValueAtTime(700, t + 0.7); E.noise(t, dec(g, t, 0.6, 0.12, 0.6), f);
    for (let i = 0; i < 10; i++) { const tt = t + 0.1 + Math.random() * 0.6, g2 = E.gain(o, 0); E.noise(tt, dec(g2, tt, 0.25 * Math.random(), 0.001, 0.012), E.filt('highpass', 2500, 0.7, g2)); } },
  water(E, t, o) { for (let i = 0; i < 4; i++) { const tt = t + i * 0.07, g = E.gain(o, 0), s = E.osc('sine', 380 + i * 90, tt, dec(g, tt, 0.16, 0.005, 0.14), g); s.frequency.exponentialRampToValueAtTime(1100 + i * 160, tt + 0.12); }
    const g = E.gain(o, 0); E.noise(t + 0.2, dec(g, t + 0.2, 0.25, 0.01, 0.45), E.filt('highpass', 1800, 0.6, g)); },
  earth(E, t, o) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.9, 0.06, 1.0), E.filt('lowpass', 160, 1, g)); const g2 = E.gain(o, 0), s = E.osc('sine', 62, t, dec(g2, t, 0.5, 0.03, 0.8), g2); s.frequency.exponentialRampToValueAtTime(40, t + 0.8);
    for (let i = 0; i < 6; i++) { const tt = t + 0.05 + Math.random() * 0.5, g3 = E.gain(o, 0); E.noise(tt, dec(g3, tt, 0.18, 0.002, 0.05), E.filt('bandpass', 900, 2, g3)); } },
  air(E, t, o) { const g = E.gain(o, 0), f = E.filt('lowpass', 3000, 1, g), s = E.osc('sawtooth', 2200, t, dec(g, t, 0.22, 0.002, 0.2), f); s.frequency.exponentialRampToValueAtTime(140, t + 0.2); const g2 = E.gain(o, 0); E.noise(t, dec(g2, t, 0.3, 0.002, 0.18), E.filt('highpass', 3000, 0.7, g2)); },
  storm(E, t, o) { const g = E.gain(o, 0); E.noise(t, dec(g, t, 0.9, 0.001, 0.08), E.filt('highpass', 1500, 0.7, g)); FX.air(E, t, o);
    const g2 = E.gain(o, 0), f = E.filt('lowpass', 260, 0.8, g2); f.frequency.setValueAtTime(260, t + 0.08); f.frequency.exponentialRampToValueAtTime(70, t + 2); E.noise(t + 0.06, dec(g2, t + 0.06, 1.1, 0.05, 1.9), f); },
  dark(E, t, o) { const g = E.gain(o, 0), f = E.filt('bandpass', 700, 2, g); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.5); g.gain.linearRampToValueAtTime(0.0001, t + 0.56); E.noise(t, t + 0.6, f);
    const g2 = E.gain(o, 0), end = env(g2, t + 0.3, 0.12, 0.05, 0.4, 0.6); for (const fq of [69, 73.4]) E.osc('sawtooth', fq, t + 0.3, end, E.filt('lowpass', 400, 1, g2)); },
  ice(E, t, o) { [2093, 2637, 3136, 2349].forEach((f, i) => { const tt = t + i * 0.05, g = E.gain(o, 0), end = dec(g, tt, 0.1, 0.002, 0.7), c = E.osc('sine', f, tt, end, g), mg = E.gain(c.frequency, f * 1.5); E.osc('sine', f * 2.7, tt, end, mg); });
    const g = E.gain(o, 0); E.noise(t + 0.1, dec(g, t + 0.1, 0.45, 0.001, 0.09), E.filt('highpass', 2200, 0.7, g)); },
  heal(E, t, o) { [1047, 1319, 1568, 2093].forEach((f, i) => INST.bell(E, o, t + i * 0.09, 12 * Math.log2(f / 440) + 69, 0.3, 0.7)); },
  shield(E, t, o) { const g = E.gain(o, 0), end = dec(g, t, 0.3, 0.003, 1.6), c = E.osc('sine', 330, t, end, g), mg = E.gain(c.frequency, 400); mg.gain.exponentialRampToValueAtTime(20, t + 1); E.osc('sine', 330 * 1.41, t, end, mg); FX.earth(E, t, E.gain(o, 0.4)); },
  blink(E, t, o) { const g = E.gain(o, 0), s = E.osc('sine', 300, t, dec(g, t, 0.25, 0.02, 0.4), g); s.frequency.exponentialRampToValueAtTime(2400, t + 0.35); for (let i = 0; i < 5; i++) INST.celesta(E, o, t + 0.1 + i * 0.05, 84 + i * 3, 0.1, 0.6); },
  boom(E, t, o) { const g = E.gain(o, 0), f = E.filt('lowpass', 900, 0.7, g); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.1); E.noise(t, dec(g, t, 1.1, 0.004, 1.2), f);
    const g2 = E.gain(o, 0), s = E.osc('sine', 85, t, dec(g2, t, 0.9, 0.003, 0.8), g2); s.frequency.exponentialRampToValueAtTime(30, t + 0.8); },
  /* призыв: аккорд нарастает, звенят искры, в конце — глухой удар */
  summon(E, t, o, el) { const root = { fire: 57, water: 60, earth: 55, air: 62, dark: 56 }[el] || 57; for (const k of [0, 7, 14, 16]) INST.pad(E, o, t, root + k, 0.5, 1.6);
    for (let i = 0; i < 7; i++) INST.celesta(E, o, t + 0.1 + i * 0.07, root + 24 + [0, 4, 7, 12, 16, 19, 24][i], 0.1, 0.7); const g = E.gain(o, 0), s = E.osc('sine', 110, t + 0.5, dec(g, t + 0.5, 0.6, 0.003, 0.5), g); s.frequency.exponentialRampToValueAtTime(40, t + 0.9);
    const g2 = E.gain(o, 0), f = E.filt('bandpass', 600, 1, g2); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.5); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.25, t + 0.48); g2.gain.linearRampToValueAtTime(0.0001, t + 0.55); E.noise(t, t + 0.6, f); },
  die(E, t, o) { const g = E.gain(o, 0), f = E.filt('lowpass', 1200, 1, g), s = E.osc('sawtooth', 420, t, dec(g, t, 0.18, 0.005, 0.5), f); s.frequency.exponentialRampToValueAtTime(60, t + 0.5); const g2 = E.gain(o, 0); E.noise(t + 0.1, dec(g2, t + 0.1, 0.3, 0.05, 0.35), E.filt('bandpass', 900, 0.6, g2)); },
  wizdie(E, t, o) { FX.boom(E, t, o); for (const m of [57, 60, 64]) INST.choir(E, o, t + 0.1, m, 1.2, 1); [64, 62, 60, 57].forEach((m, i) => INST.bell(E, o, t + 0.3 + i * 0.25, m + 12, 0.3, 0.8)); },
  gem(E, t, o) { [1568, 2093, 2637, 3136].forEach((f, i) => INST.bell(E, o, t + i * 0.05, 12 * Math.log2(f / 440) + 69, 0.2, 0.6)); },
  no(E, t, o) { const g = E.gain(o, 0); E.osc('square', 130, t, dec(g, t, 0.08, 0.004, 0.16), E.filt('lowpass', 700, 1, g)); },
  learn(E, t, o) { [72, 76, 79, 84, 88].forEach((m, i) => INST.bell(E, o, t + i * 0.07, m, 0.3, 0.7)); INST.pad(E, o, t, 60, 0.4, 1); },
  turn(E, t, o) { const g = E.gain(o, 0), end = dec(g, t, 0.28, 0.004, 2.4), c = E.osc('sine', 196, t, end, g), mg = E.gain(c.frequency, 200); mg.gain.exponentialRampToValueAtTime(5, t + 1.5); E.osc('sine', 196 * 1.4, t, end, mg); },
  foeturn(E, t, o) { const g = E.gain(o, 0), end = dec(g, t, 0.3, 0.004, 2.4), c = E.osc('sine', 131, t, end, g), mg = E.gain(c.frequency, 160); mg.gain.exponentialRampToValueAtTime(5, t + 1.5); E.osc('sine', 131 * 1.41, t, end, mg); },
  /* короткие пьески на победу и поражение */
  win(E, t, o) { [60, 64, 67, 72].forEach((m, i) => INST.brass(E, o, t + i * 0.16, m, 0.15, 1)); for (const m of [72, 76, 79]) INST.brass(E, o, t + 0.64, m, 1.4, 1); for (const m of [48, 55, 64]) INST.pad(E, o, t + 0.64, m, 1.6, 1.4);
    INST.timp(E, o, t + 0.64, 36, 1, 1); [84, 88, 91, 96].forEach((m, i) => INST.bell(E, o, t + 0.8 + i * 0.1, m, 0.3, 0.6)); },
  lose(E, t, o) { [69, 67, 65, 64].forEach((m, i) => INST.flute(E, o, t + i * 0.42, m, 0.4, 1)); for (const m of [45, 52, 57, 60]) INST.pad(E, o, t + 1.68, m, 2, 1.3); INST.timp(E, o, t + 1.68, 33, 1, 0.8); },
};

/* ---------- живой звук в игре ---------- */
const AU = { E: null, music: true, sounds: true, want: null, cur: null,
  init() { if (this.E) { if (this.E.ac.state === 'suspended') this.E.ac.resume(); return; } try { const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; this.E = new Engine(new AC()); } catch (e) { this.E = null; } },
  set(music, sounds) { this.music = !!music; this.sounds = !!sounds; if (!this.music) this.stopTrack(); },
  track(name) { this.want = name || null; },
  stopTrack(fade) { const c = this.cur; if (!c || !this.E) { this.cur = null; return; } const t = this.E.ac.currentTime; c.O.g.gain.cancelScheduledValues(t); c.O.g.gain.setValueAtTime(c.O.g.gain.value, t); c.O.g.gain.linearRampToValueAtTime(0.0001, t + (fade || 1.5)); const g = c.O.g; setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (fade || 1.5) * 1000 + 4000); this.cur = null; },
  /* каждый кадр: сменить пьесу, если нужно, и заранее расписать ближайшие такты */
  tick() { const E = this.E; if (!E || E.ac.state !== 'running') return; const want = this.music && !(this.hold > Date.now()) ? this.want : null, t = E.ac.currentTime;
    if ((this.cur && this.cur.name) !== want) { this.stopTrack(); if (want && TR[want]) { const O = E.outs(TR[want], E.mus); O.g.gain.setValueAtTime(0.0001, t); O.g.gain.linearRampToValueAtTime(TR[want].vol || 1, t + 2); this.cur = { name: want, T: TR[want], O, n: 0, next: t + 0.1 }; } }
    const c = this.cur; if (!c) return; if (c.next < t - 1) c.next = t + 0.05; while (c.next < t + 0.6) { E.bar(c.T, c.O.o, c.n, c.next, true); c.next += 240 / c.T.bpm; c.n++; } },
  /* звук события; pan — где на экране (−1 слева … 1 справа), el — стихия */
  sfx(name, pan, el) { const E = this.E; if (!E || !this.sounds || !FX[name] || E.ac.state !== 'running') return; try { FX[name](E, E.ac.currentTime + 0.01, E.pan(pan || 0, E.fx), el); } catch (e) {} },
  /* пьеска победы или поражения: музыка на это время затихает */
  jingle(win) { const E = this.E; if (!E) return; this.stopTrack(0.4); this.hold = Date.now() + 6000; if (this.sounds || this.music) try { FX[win ? 'win' : 'lose'](E, E.ac.currentTime + 0.3, E.gain(E.fx, 1.1)); } catch (e) {} },
  suspend(on) { const ac = this.E && this.E.ac; if (!ac) return; try { if (on) ac.suspend(); else ac.resume(); } catch (e) {} },
  TRACKS: Object.keys(TR), FXN: Object.keys(FX), Engine, TR, INST, FX };
root.AUDIO = AU;
})(typeof globalThis !== 'undefined' ? globalThis : window);
