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
    AU.analyser = ctx.createAnalyser(); AU.analyser.fftSize = 256; AU.analyser.smoothingTimeConstant = .7; comp.connect(AU.analyser); AU.spec = new Uint8Array(AU.analyser.frequencyBinCount);
    conv = ctx.createConvolver(); wet = ctx.createGain(); conv.connect(wet); wet.connect(master);
    bus = ctx.createGain(); bus.connect(master); bus.connect(conv);
    origGain = ctx.createGain(); origGain.gain.value = 0; origGain.connect(comp);
    AU.setInstrument(AU.instr);
  }
  if (AU.ctx.state === 'suspended') AU.ctx.resume();
  return AU.ctx;
};
AU.setInstrument = i => { AU.instr = clamp(i, 0, 2); if (!AU.ctx) return; const I = INSTR[AU.instr]; conv.buffer = impulse(AU.ctx, I.decay); wet.gain.value = I.wet; };
AU.loaded = 0; AU.total = SLIST.length;
AU.load = () => {
  if (AU.ready) return AU.ready; const ctx = AU.ensure();
  AU.ready = Promise.all(SLIST.map(async m => { const name = SNAME[m % 12] + (Math.floor(m / 12) - 1), r = await fetch('samples/' + name + '.mp3'); if (!r.ok) throw new Error('нет файла ' + name); AU.samples[m] = await ctx.decodeAudioData(await r.arrayBuffer()); AU.loaded++; })).catch(e => { AU.ready = null; throw e; });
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
/* ---------- Синтезатор группы: барабаны, бас, подклад, соло (флейта/синт), струнные, гитара, медь ----------
   Всё на генераторах Web Audio, без файлов. Свой канал synBus с громкостью «Группы» и общим залом. */
let synBus = null, noiseBuf = null;
function synOut() { const ctx = AU.ctx; if (!synBus) { synBus = ctx.createGain(); synBus.gain.value = .7; synBus.connect(master); const s = ctx.createGain(); s.gain.value = .35; synBus.connect(s); s.connect(conv); } return synBus; }
function noise() { const ctx = AU.ctx; if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; return n; }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, when, a, peak, hold, rel) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(peak, when + a); g.gain.setValueAtTime(peak, when + a + hold); g.gain.setTargetAtTime(0, when + a + hold, rel / 3); }
function track(nodes, end) { for (const n of nodes) { if (n.stop) n.stop(end); } AU.voices.push({ src: nodes[0], g: nodes[nodes.length - 1], end }); if (AU.voices.length > 220) AU.voices.splice(0, AU.voices.length - 220); }
AU.synthVol = v => { if (AU.ctx) synOut().gain.value = v; };
/* барабаны: бочка с ударом колотушки, малый (шум + два тона), хай-хэты и тарелки из шести «металлических» генераторов, как у драм-машин */
let shaper = null; const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
function metal(when, len, hp, amp, out) { const ctx = AU.ctx, g = ctx.createGain(), bp = ctx.createBiquadFilter(), h = ctx.createBiquadFilter(), oscs = []; bp.type = 'bandpass'; bp.frequency.value = 10000; bp.Q.value = .8; h.type = 'highpass'; h.frequency.value = hp;
  for (const f of METAL) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f * 1.75; o.connect(bp); o.start(when); oscs.push(o); }
  bp.connect(h); h.connect(g); g.connect(out); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(amp, when + .002); g.gain.exponentialRampToValueAtTime(.0008, when + len); track([...oscs, g], when + len + .05); }
AU.drum = (kind, when, vel = .8) => {
  const ctx = AU.ctx; if (!ctx) return; const out = synOut(), v = .25 + .75 * vel;
  if (kind === 'kick') {
    if (!shaper) { shaper = ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(2.2 * x); } shaper.curve = c; shaper.connect(out); }
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, when); o.frequency.exponentialRampToValueAtTime(47, when + .09); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(.9 * v, when + .003); g.gain.setTargetAtTime(0, when + .06, .13); o.connect(g); g.connect(shaper); o.start(when);
    const c = noise(), cf = ctx.createBiquadFilter(), cg = ctx.createGain(); cf.type = 'bandpass'; cf.frequency.value = 4000; cf.Q.value = .9; cg.gain.setValueAtTime(.35 * v, when); cg.gain.exponentialRampToValueAtTime(.001, when + .02); c.connect(cf); cf.connect(cg); cg.connect(out); c.start(when);
    track([o, c, g], when + .7); return; }
  if (kind === 'snare') { const n = noise(), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 900; bp.type = 'peaking'; bp.frequency.value = 3500; bp.gain.value = 6; n.connect(hp); hp.connect(bp); bp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(.55 * v, when + .002); g.gain.exponentialRampToValueAtTime(.001, when + .22); n.start(when); const nodes = [n, g];
    for (const [f, a] of [[185, .5], [330, .3]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, when); o.frequency.exponentialRampToValueAtTime(f * .8, when + .05); og.gain.setValueAtTime(a * v, when); og.gain.exponentialRampToValueAtTime(.001, when + .11); o.connect(og); og.connect(out); o.start(when); nodes.unshift(o); }
    track(nodes, when + .3); return; }
  if (kind === 'clap') { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .8; n.connect(f); f.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, when); for (const d of [0, .011, .022]) { g.gain.setValueAtTime(.55 * v, when + d); g.gain.setTargetAtTime(0, when + d + .002, .004); } g.gain.setValueAtTime(.45 * v, when + .033); g.gain.setTargetAtTime(0, when + .035, .05); n.start(when); track([n, g], when + .45); return; }
  if (kind === 'hat') { metal(when, .055, 7000, .28 * v, out); return; }
  if (kind === 'ohat') { metal(when, .3, 7000, .22 * v, out); return; }
  if (kind === 'ride') { metal(when, .6, 5000, .14 * v, out); return; }
  if (kind === 'crash') { metal(when, 1.6, 4000, .2 * v, out); const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(.25 * v, when); g.gain.exponentialRampToValueAtTime(.001, when + 1.6); n.connect(f); f.connect(g); g.connect(out); n.start(when); track([n, g], when + 1.7); return; }
  if (kind === 'tom') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(230, when); o.frequency.exponentialRampToValueAtTime(110, when + .2); env(g, when, .002, .7 * v, 0, .28); o.connect(g); g.connect(out); o.start(when); track([o, g], when + .5); }
};
/* записанные инструменты группы (FluidR3 GM, каждая третья нота): грузятся по мере надобности, пока грузятся — играет синтезатор */
const BANDS = {}; let bandMan = null;
const VP = { bass: { gain: .95, att: .004, rel: .12, pan: 0 }, strings: { gain: .5, att: .09, rel: .45, pan: -.35, loop: 1 }, pad: { gain: .42, att: .2, rel: .6, pan: .3, loop: 1 }, flute: { gain: .62, att: .03, rel: .15, pan: .4, loop: 1 },
  brass: { gain: .5, att: .02, rel: .16, pan: -.3, loop: 1 }, lead: { gain: .32, att: .004, rel: .1, pan: .2, loop: 1 }, pluck: { gain: .55, att: .002, rel: .5, pan: -.45, ring: 1 } };
AU.loadBandVoice = v => {
  if (BANDS[v] !== undefined) return Promise.resolve(BANDS[v]); const ctx = AU.ensure();
  BANDS[v] = null; if (!bandMan) bandMan = fetch('samples/band/manifest.json').then(r => r.json());
  return bandMan.then(man => Promise.all((man[v] || []).map(m => fetch('samples/band/' + v + '/' + m + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(buf => [m, buf]))))
    .then(list => { BANDS[v] = list.length ? Object.fromEntries(list) : null; return BANDS[v]; }).catch(() => { BANDS[v] = null; return null; });
};
AU.bandsLoaded = () => Object.keys(BANDS).filter(k => BANDS[k]); /* для проверок */
function sampled(voice, S, m, when, dur, vel) {
  const ctx = AU.ctx, P = VP[voice], keys = Object.keys(S).map(Number), base = keys.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a), buf = S[base];
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = Math.pow(2, (m - base) / 12);
  if (P.loop && dur > 2.1) { src.loop = true; src.loopStart = 1.1; src.loopEnd = 2.3; }
  const g = ctx.createGain(), v = Math.pow(.15 + .85 * vel, 1.3) * P.gain, off = when + Math.max(dur, .06); let last = g;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + P.att);
  const end = P.ring ? off + .8 : off + P.rel * 1.5; if (P.ring) g.gain.setTargetAtTime(0, off + .3, .15); else g.gain.setTargetAtTime(0, off, P.rel / 3);
  if (ctx.createStereoPanner && P.pan) { const pn = ctx.createStereoPanner(); pn.pan.value = P.pan; g.connect(pn); last = pn; }
  src.connect(g); last.connect(synOut()); src.start(when); src.stop(end + .05); track([src, g], end + .05);
}
/* мелодические голоса: m — высота, dur — длина, vel — сила 0..1 */
AU.syn = (voice, m, when, dur, vel = .7) => {
  const ctx = AU.ctx; if (!ctx) return; const S = BANDS[voice]; if (S) { sampled(voice, S, m, when, dur, vel); return; } if (S === undefined && VP[voice]) AU.loadBandVoice(voice); const out = synOut(), f0 = hz(m), v = (.2 + .8 * vel), end = when + dur;
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.connect(g); g.connect(out); const oscs = [];
  const osc = (type, freq, det = 0, gain = 1) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = freq; o.detune.value = det; og.gain.value = gain; o.connect(og); og.connect(f); o.start(when); oscs.push(o); return o; };
  let rel = .1;
  if (voice === 'bass') { osc('sawtooth', f0, 0, .55); osc('sine', f0, 0, .9); f.Q.value = 4; f.frequency.setValueAtTime(260 + 900 * vel, when); f.frequency.setTargetAtTime(220, when + .01, .09); env(g, when, .005, .5 * v, Math.max(0, dur - .05), .12); rel = .12; }
  else if (voice === 'pad' || voice === 'strings') { for (const d of [-8, 0, 8]) osc('sawtooth', f0, d, .33); f.frequency.value = voice === 'pad' ? 1500 : 2600; f.Q.value = .7; env(g, when, voice === 'pad' ? .35 : .18, .16 * v, Math.max(0, dur - .2), .6); rel = .6; }
  else if (voice === 'flute') { const o = osc('sine', f0, 0, .9); osc('triangle', f0 * 2, 0, .12); const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.3; lg.gain.setValueAtTime(0, when); lg.gain.linearRampToValueAtTime(f0 * .006, when + .25); lfo.connect(lg); lg.connect(o.frequency); lfo.start(when); oscs.push(lfo);
    const n = noise(), nb = ctx.createBiquadFilter(), ng = ctx.createGain(); nb.type = 'bandpass'; nb.frequency.value = f0 * 2; nb.Q.value = 3; ng.gain.value = .06; n.connect(nb); nb.connect(ng); ng.connect(f); n.start(when); oscs.push(n);
    f.frequency.value = 5000; env(g, when, .05, .3 * v, Math.max(0, dur - .08), .14); rel = .14; }
  else if (voice === 'lead') { osc('square', f0, -6, .4); osc('sawtooth', f0, 6, .4); f.frequency.setValueAtTime(1200 + 2500 * vel, when); f.Q.value = 2; env(g, when, .01, .22 * v, Math.max(0, dur - .04), .1); }
  else if (voice === 'brass') { osc('sawtooth', f0, 0, .7); osc('sawtooth', f0, 7, .4); f.Q.value = 1.5; f.frequency.setValueAtTime(300, when); f.frequency.linearRampToValueAtTime(900 + 2200 * vel, when + .06); f.frequency.setTargetAtTime(1200, when + .1, .2); env(g, when, .04, .28 * v, Math.max(0, dur - .06), .12); }
  else { /* гитара / щипок */ osc('square', f0, 0, .5); osc('triangle', f0 * 2, 0, .3); f.frequency.setValueAtTime(3500 * (.4 + .6 * vel), when); f.frequency.setTargetAtTime(500, when, .12); env(g, when, .002, .35 * v, 0, Math.min(1.2, dur + .3)); rel = .4; }
  track([...oscs, g], end + rel * 2 + .1);
};

/* щелчок метронома */
AU.click = (when, accent) => { const ctx = AU.ctx; if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = accent ? 1760 : 1175; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(accent ? .5 : .32, when + .002); g.gain.exponentialRampToValueAtTime(.001, when + .07); o.connect(g); g.connect(comp); o.start(when); o.stop(when + .09); AU.voices.push({ src: o, g, end: when + .1 }); };
AU.origGain = () => origGain;
AU.recordStream = () => { const ctx = AU.ensure(); if (!AU.rec) { AU.rec = ctx.createMediaStreamDestination(); comp.connect(AU.rec); } return AU.rec.stream; };
AU.INSTR = INSTR;
window.AU = AU;
})();
