/* Звук «Маэстро»: сэмплы рояля, педаль, стерео по высоте, тембр по силе удара, акустика зала, выход для записи видео. */
(() => {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const SNAME = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const SLIST = []; for (let m = 21; m <= 108; m += 3) SLIST.push(m);
const INSTR = [
  { name: 'Пианино «Ученик»', bright: 4200, wet: .14, decay: 1.6, gain: .9 },
  { name: 'Кабинетный рояль', bright: 7500, wet: .2, decay: 2.3, gain: 1 },
  { name: 'Концертный рояль', bright: 12000, wet: .26, decay: 3.1, gain: 1.05 },
];
const AU = { ctx: null, samples: {}, ready: null, voices: [], instr: 2, rec: null };
let master, bus, wet, conv, origGain, comp;

function impulse(ctx, sec) {
  const len = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / len, a = .5 - .45 * t; lp = lp * a + (Math.random() * 2 - 1) * (1 - a); d[i] = lp * Math.pow(1 - t, 2.6) * 1.8; }
    for (const [ms, g] of [[11, .5], [19, .35], [29, .3], [41, .22], [57, .18]]) { const i = Math.floor(ms / 1000 * ctx.sampleRate * (ch ? 1.07 : 1)); if (i < len) d[i] += g * (Math.random() < .5 ? -1 : 1); }
  }
  return ir;
}
AU.ensure = () => {
  if (!AU.ctx) {
    const C = window.AudioContext || window.webkitAudioContext; AU.ctx = new C(); const ctx = AU.ctx;
    master = ctx.createGain(); master.gain.value = .8;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .005; comp.release.value = .2;
    master.connect(comp); comp.connect(ctx.destination);
    conv = ctx.createConvolver(); wet = ctx.createGain(); conv.connect(wet); wet.connect(master);
    bus = ctx.createGain(); bus.connect(master); bus.connect(conv);
    origGain = ctx.createGain(); origGain.gain.value = 0; origGain.connect(comp);
    AU.setInstrument(AU.instr);
  }
  if (AU.ctx.state === 'suspended') AU.ctx.resume();
  return AU.ctx;
};
AU.setInstrument = i => { AU.instr = clamp(i, 0, 2); if (!AU.ctx) return; const I = INSTR[AU.instr]; conv.buffer = impulse(AU.ctx, I.decay); wet.gain.value = I.wet; };
AU.load = () => {
  if (AU.ready) return AU.ready; const ctx = AU.ensure();
  AU.ready = Promise.all(SLIST.map(async m => { const name = SNAME[m % 12] + (Math.floor(m / 12) - 1), r = await fetch('samples/' + name + '.mp3'); if (!r.ok) throw new Error('нет файла ' + name); AU.samples[m] = await ctx.decodeAudioData(await r.arrayBuffer()); })).catch(e => { AU.ready = null; throw e; });
  return AU.ready;
};
/* Нота: m — высота, when — время контекста, dur — длина нажатия, rel — когда отпускается (с педалью позже), vel — сила 0..1. */
AU.note = (m, when, dur, vel, rel, gainK = 1) => {
  const ctx = AU.ctx; if (!ctx) return; m = clamp(Math.round(m), 21, 108);
  const base = SLIST.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a), buf = AU.samples[base]; if (!buf) return;
  const I = INSTR[AU.instr], src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = Math.pow(2, (m - base) / 12);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + I.bright * (.25 + .75 * vel * vel) * (m > 84 ? 1.4 : 1); f.Q.value = .4;
  const g = ctx.createGain(), v = (.1 + .9 * vel) ** 1.5 * gainK * I.gain, off = Math.max(when + Math.max(dur, .08), rel || 0);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + .003); g.gain.setTargetAtTime(0, off, .1 + (m < 48 ? .1 : 0));
  let last = g;
  if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = clamp((m - 64) / 44, -1, 1) * .55; g.connect(pn); last = pn; }
  src.connect(f); f.connect(g); last.connect(bus); src.start(when); src.stop(off + 1.4);
  AU.voices.push({ src, g, end: off + 1.4 }); if (AU.voices.length > 160) AU.voices.splice(0, AU.voices.length - 160);
};
AU.hush = () => { const ctx = AU.ctx; if (!ctx) return; const t = ctx.currentTime; for (const v of AU.voices) { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .04); v.src.stop(t + .3); } catch (e) {} } AU.voices.length = 0; };
/* щелчок метронома */
AU.click = (when, accent) => { const ctx = AU.ctx; if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = accent ? 1760 : 1175; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(accent ? .5 : .32, when + .002); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(comp); o.start(when); o.stop(when + .09); AU.voices.push({ src: o, g, end: when + .1 }); };
AU.origGain = () => origGain;
AU.recordStream = () => { const ctx = AU.ensure(); if (!AU.rec) { AU.rec = ctx.createMediaStreamDestination(); comp.connect(AU.rec); } return AU.rec.stream; };
AU.INSTR = INSTR;
window.AU = AU;
})();
