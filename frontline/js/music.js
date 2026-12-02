'use strict';
// ===== Музыка: военный саундтрек, синтезируется на лету (без звуковых файлов) =====
// Ре минор, гармония i–VI–iv–V. Слои включаются по накалу боя:
// 0 — меню (пэды и мягкий пульс), 1 — затишье (бас и барабаны), 2 — волна (струнные, плотнее ритм),
// 3 — босс, ярость улья или база в опасности (медная тема и барабанные сбивки), −1 — тишина после боя.
const MUS = {bus: null, step: 0, next: 0, level: 0, want: 0};
const MBPM = 96, MSTEP = 60 / MBPM / 4;
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const MCH = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], MROOT = [38, 34, 31, 33];
const MMEL = [[69, 0, 0, 67, 69, 0, 72, 0, 69, 0, 0, 0, 65, 0, 67, 0], [70, 0, 0, 69, 65, 0, 0, 0, 62, 0, 65, 0, 69, 0, 0, 0],
  [67, 0, 0, 65, 62, 0, 67, 0, 70, 0, 0, 0, 69, 0, 67, 0], [69, 0, 0, 0, 73, 0, 0, 0, 76, 0, 0, 73, 69, 0, 0, 0]];
const MBASS = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1];
function musInit() {
  if (MUS.bus || !AC) return;
  MUS.bus = AC.createGain(); MUS.bus.gain.value = 0;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  MUS.bus.connect(comp); comp.connect(AC.destination);
}
function mvo(t, dur, f, type, vol, cut, att = .01, det = 0) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
  let n = o;
  if (cut) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = .7; o.connect(fl); n = fl; }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  n.connect(g); g.connect(MUS.bus); o.start(t); o.stop(t + dur + .05);
}
function mdrum(t, f0, f1, dur, v) {
  const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(MUS.bus); o.start(t); o.stop(t + dur + .03);
}
function mnz(t, dur, f, type, v, q = 1) {
  const s = AC.createBufferSource(); s.buffer = NB; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(MUS.bus); s.start(t, R() * .5); s.stop(t + dur + .02);
}
function musStep(t, st) {
  const s = st % 16, bar = st >> 4;
  if (s === 0) MUS.level = MUS.want; // накал меняется только с начала такта
  const L = MUS.level, ch = MCH[bar], root = MROOT[bar];
  if (L < 0) return;
  if (s === 0) for (const m of ch) for (const det of [-7, 7]) mvo(t, MSTEP * 16 + .4, mf(m + 12), 'sawtooth', .018, L >= 2 ? 1500 : 850, .4, det);
  if (L === 0) { if (s % 4 === 0) mvo(t, MSTEP * 3, mf(root + 12), 'triangle', .045, 700, .02); return; }
  if (L >= 2 ? MBASS[s] : s % 2 === 0) mvo(t, MSTEP * .9, mf(root + (L >= 2 && s % 4 === 2 ? 12 : 0)), 'sawtooth', .08, 360 + L * 90, .005);
  if (s === 0 || s === 8 || (L >= 2 && (s === 10 || (s === 14 && bar === 3)))) mdrum(t, 130, 42, .32, .34);
  if (s === 4 || s === 12) { mnz(t, .18, 1800, 'bandpass', L >= 2 ? .13 : .08, .8); mvo(t, .1, 190, 'triangle', .05, 0, .002); }
  if (L >= 2 || s % 2 === 0) mnz(t, .04, 8000, 'highpass', s % 4 === 2 ? .045 : .022);
  if (L >= 2 && s % 2 === 0) mvo(t, MSTEP * 1.7, mf(ch[(s / 2) % 3] + 24), 'triangle', .028, 2400, .005);
  if (L >= 2 && bar === 3 && s >= 12) mdrum(t, 150 - (s - 12) * 20, 70, .4, .2);
  if (L >= 3) {
    const m = MMEL[bar][s];
    if (m) { mvo(t, MSTEP * 3.4, mf(m), 'sawtooth', .045, 1700, .03); mvo(t, MSTEP * 3.4, mf(m - 12), 'square', .02, 900, .03); }
    if (s === 0) mdrum(t, 90, 50, .6, .3);
  }
}
// накал по обстановке на поле
function musLevel() {
  if (!B || B.mode === 'demo') return 0;
  if (B.over) return -1;
  if (B.units.some(u => u.def.boss && !u.dead) || B.dir.rage || B.base[0].hp < B.base[0].max * .35) return 3;
  let n = 0; for (const u of B.units) if (u.side === 1 && !u.dead && !u.guard && !u.def.nest) n++;
  return n > 10 ? 2 : 1;
}
function musTick() {
  if (!AC || AC.state !== 'running') return;
  musInit();
  const on = S.music !== 0 && !document.hidden;
  const battle = B && B.mode !== 'demo';
  MUS.bus.gain.setTargetAtTime(on ? (battle ? (B.paused ? .14 : .3) : .5) : 0, AC.currentTime, .4); // в бою музыка тише, под выстрелами
  if (!on) { MUS.next = 0; return; }
  MUS.want = musLevel();
  const now = AC.currentTime;
  if (MUS.next < now - .2) MUS.next = now + .05;
  while (MUS.next < now + .3) { try { musStep(MUS.next, MUS.step); } catch (e) {} MUS.next += MSTEP; MUS.step = (MUS.step + 1) % 64; }
}
