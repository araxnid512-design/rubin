/* Звук «Сбежавшего портрета»: своя 8-битная музыка (два «квадрата», треугольник и шум, как у старых приставок) и звуки игры.
   Мелодии записаны нотами (o — октава, цифра — длительность, > и < — октава вверх/вниз), аккомпанемент строится по аккордам. */
(function (root) {
'use strict';
const SONGS = {
  title: { bpm: 132, loop: true, arp: 'arp16', bass: 'oct', drums: 'rock', chords: 'Am F C G Am F E E Am F C G Dm E Am Am',
    mel: 'o5 e4 a4 >c4 <b8 a8 | >c4 <a4 f4 a4 | g4 >c4 e4 d8 c8 | d2 <b4 g4 | a4 >c4 e4 d8 c8 | <a4 f4 a4 >c4 | <b4 g+4 b4 >e4 | e2. r4 |' +
         '<e4 a4 >c4 <b8 a8 | >c4 <a4 f4 a4 | g4 >c4 e4 g4 | f8 e8 d4 <b4 >d4 | f4 e8 d8 <a4 >d4 | e4 d8 <b8 g+4 b4 | a2 >c8 <b8 a8 e8 | a2. r4' },
  yard: { bpm: 152, loop: true, arp: 'stab', bass: 'walk', drums: 'rock', chords: 'C C F G C Am F G C C F G Am F G C',
    mel: 'o5 c8 e8 g8 e8 >c4 <g4 | a8 g8 e8 g8 a8 g8 e4 | f8 a8 >c8 <a8 >d4 c4 | <b8 >d8 <b8 g8 a4 b4 | >c8 <g8 e8 g8 >c8 e8 d8 c8 | <a4 >c8 <a8 e4 a4 | f8 g8 a8 >c8 <a4 f4 | g4 b4 >d2 |' +
         'o5 c8 e8 g8 e8 >c4 <g4 | a8 g8 e8 g8 a8 >c8 <a4 | f8 a8 >c8 <a8 >d4 f4 | e8 d8 <b8 g8 >d4 <b4 | >c4 <a8 >c8 e4 c4 | d8 c8 <a8 f8 a4 >c4 | <b8 >d8 g8 d8 <b8 >d8 f4 | e4 c4 c4 r4' },
  library: { bpm: 118, loop: true, arp: 'arp8', bass: 'root', drums: 'half', chords: 'Dm Dm Gm A Dm Bb A A Dm Dm Gm A Bb A Dm Dm',
    mel: 'o5 d8 r8 f8 r8 a8 g8 f8 e8 | d8 r8 a8 r8 >d4 r4 | <b-8 r8 >d8 r8 g8 f8 d8 <b-8 | a8 r8 >c+8 r8 e4 r4 | f8 e8 d8 <a8 >d8 <a8 f8 a8 | b-4 >d8 f8 d4 <b-4 | a8 >c+8 e8 c+8 <a8 >c+8 e8 g8 | f8 e8 c+8 <a8 a4 r4 |' +
         'o5 d8 r8 f8 r8 a8 g8 f8 e8 | d8 r8 a8 r8 >d8 e8 f4 | g8 r8 d8 r8 <b-8 >d8 g4 | e8 r8 c+8 r8 <a8 >c+8 e4 | d8 <b-8 f8 b-8 >d8 f8 d8 <b-8 | a8 >c+8 e8 c+8 <a4 >e4 | d8 <a8 f8 a8 >d8 <a8 f8 a8 | >d4 r4 <d4 r4' },
  dungeon: { bpm: 108, loop: true, arp: 'arp8', bass: 'oct', drums: 'half', chords: 'Em Em C B Em Em Am B Em G Am B C B Em Em',
    mel: 'o4 e4 g4 b4 a8 g8 | e4 b4 >e2 | <g4 >c4 e4 d8 c8 | <b4 >d+4 f+2 | g4 f+8 e8 <b4 >e4 | g4 b4 a8 g8 f+8 e8 | a4 >c4 <a4 e4 | f+4 d+4 <b2 |' +
         '>e8 g8 b8 g8 e8 g8 b8 >e8 | d8 <b8 g8 b8 >d4 <b4 | >c8 <a8 e8 a8 >c4 e4 | d+4 <b4 f+4 b4 | >c4 e8 d8 c4 <g4 | f+4 a8 g8 f+4 d+4 | e2 g8 f+8 e8 <b8 | >e2. r4' },
  forest: { bpm: 140, loop: true, arp: 'arp16', bass: 'root', drums: 'four', chords: 'Am Am G G F F E E Am Am C G F E Am Am',
    mel: 'o5 a8 e8 >c8 <e8 a8 e8 >c8 <b8 | a4 e4 >e4 c4 | <b8 g8 >d8 <g8 b8 g8 >d8 c8 | <b4 g4 >d2 | c8 <a8 f8 a8 >c8 <a8 >f8 e8 | d4 c4 <a2 | g+8 e8 b8 e8 g+8 b8 >e8 d8 | <b2 g+4 e4 |' +
         'a8 e8 >c8 <e8 a8 >c8 e8 c8 | <a4 >e4 a4 e4 | g8 e8 c8 e8 g4 e4 | d8 <b8 g8 b8 >d8 g8 f8 d8 | c8 <a8 >c8 f8 e8 c8 <a4 | b8 g+8 e8 g+8 b4 >d4 | c8 <b8 a8 e8 a4 >c4 | <a2. r4' },
  gallery: { bpm: 160, loop: true, arp: 'arp16', bass: 'oct', drums: 'rock', chords: 'Gm Gm Eb F Gm Gm Cm D Gm Bb Eb F Cm D Gm Gm',
    mel: 'o5 g8 g8 b-8 >d8 <g8 g8 b-8 >d8 | g4 f8 d8 <b-4 g4 | e-8 e-8 g8 b-8 e-8 e-8 g8 b-8 | >c4 <a8 f8 a4 >c4 | d8 d8 <b-8 >d8 g4 d4 | <b-8 >d8 g8 b-8 a8 g8 d4 | e-8 c8 <g8 >c8 e-8 g8 e-8 c8 | d4 f+4 a2 |' +
         'g8 d8 <b-8 >d8 g8 d8 b-8 a8 | f8 d8 <b-8 >d8 f4 d4 | e-8 g8 b-8 g8 e-8 g8 b-4 | a8 f8 c8 f8 a4 f4 | g8 e-8 c8 e-8 g8 e-8 c8 <g8 | a8 >d8 f+8 d8 <a8 >d8 f+4 | g4 d8 <b-8 g4 b-4 | >g2. r4' },
  boss: { bpm: 178, loop: true, arp: 'stab', bass: 'oct', drums: 'four', chords: 'Em Em F F Em Em G F#',
    mel: 'o5 e8 e8 >e8 <e8 e8 >d8 <e8 b8 | e8 e8 >e8 <e8 g8 f+8 e8 d8 | f8 f8 >f8 <f8 f8 >e8 <f8 >c8 | <f8 f8 >f8 <f8 a8 g8 f8 e8 | e8 e8 >e8 <e8 e8 >d8 <e8 b8 | >e8 d8 <b8 g8 >e8 d8 <b8 g8 | >g4 d8 <b8 >g4 d8 <b8 | >f+4 c+8 <a+8 >f+8 e8 d8 <b8' },
  story: { bpm: 92, loop: true, arp: 'arp8', bass: 'pedal', drums: 'none', chords: 'Am Em F C Dm Am E Am',
    mel: 'o5 e2 a2 | g2 e2 | f2 a4 >c4 | <g2 e2 | f4 a4 >d2 | c4 <a4 e2 | g+4 b4 >e2 | <a1' },
  victory: { bpm: 160, loop: false, arp: 'arp16', bass: 'oct', drums: 'rock', chords: 'C F G C',
    mel: 'o5 c8 e8 g8 >c8 <g8 >c8 e4 | f8 e8 d8 c8 <a8 >c8 f4 | g8 f8 e8 d8 <b8 >d8 g4 | <g8 >c8 e8 g8 c2' },
  gameover: { bpm: 100, loop: false, arp: 'none', bass: 'pedal', drums: 'none', chords: 'Am E/Am',
    mel: 'o5 a4 e4 c4 <a4 | b4 g+4 a2' },
  ending: { bpm: 120, loop: true, arp: 'arp8', bass: 'walk', drums: 'half', chords: 'C G Am F C G F G C G Am F F G C C',
    mel: 'o5 e4 g4 >c4 <b8 a8 | b4 g4 d4 g4 | a4 >c4 e4 d8 c8 | c2 <a4 f4 | g4 >c4 e4 d8 c8 | <b4 >d4 g4 d4 | c4 <a4 >c4 f4 | d2. r4 |' +
         '<e4 g4 >c4 <b8 a8 | b4 g4 >d4 <b4 | >c4 e4 a4 e4 | f4 e8 d8 c4 <a4 | >c4 <a8 >c8 f4 a4 | g4 f8 d8 <b4 >d4 | e4 c4 <g4 >c4 | c2. r4' },
};
const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function parseMel(mml) {
  const out = [], bars = []; let oct = 4, t = 0, barStart = 0;
  const re = /([a-gr])([+#-]?)(\d*)(\.?)|o(\d)|([<>])|(\|)/g; let m;
  while ((m = re.exec(mml))) {
    if (m[5]) oct = +m[5]; else if (m[6]) oct += m[6] === '>' ? 1 : -1; else if (m[7]) { bars.push(t - barStart); barStart = t; }
    else { let d = 4 / (+m[3] || 8); if (m[4]) d *= 1.5; if (m[1] !== 'r') out.push({ t, d, m: 12 * (oct + 1) + SEMI[m[1]] + (m[2] === '-' ? -1 : m[2] ? 1 : 0) }); t += d; }
  }
  bars.push(t - barStart); return { notes: out, len: t, bars };
}
function chordOf(name) {
  const m = /^([A-G])([#b]?)(m7|m|7|dim)?$/.exec(name); if (!m) throw new Error('аккорд ' + name);
  const r = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), q = m[3] || '';
  return { root: (r + 12) % 12, iv: q === 'm' ? [0, 3, 7] : q === 'm7' ? [0, 3, 7, 10] : q === '7' ? [0, 4, 7, 10] : q === 'dim' ? [0, 3, 6] : [0, 4, 7] };
}
function compile(song) {
  const ev = [], mel = parseMel(song.mel); let t = 0;
  for (const n of mel.notes) ev.push({ t: n.t, d: n.d * 0.92, m: n.m, ch: 'p1', v: 0.5 });
  const bars = song.chords.split(/\s+/);
  for (const bar of bars) {
    const parts = bar.split('/'), span = 4 / parts.length;
    parts.forEach((cn, pi) => {
      const c = chordOf(cn), t0 = t + pi * span, base = 60 + c.root - (c.root > 6 ? 12 : 0), tones = c.iv.slice(0, 3).map(i => base + i).concat([base + 12]), low = 36 + c.root - (c.root > 8 ? 12 : 0);
      if (song.arp === 'arp16') { const pat = [0, 1, 2, 3, 2, 1, 0, 1]; for (let k = 0; k < span * 4; k++) ev.push({ t: t0 + k / 4, d: 0.2, m: tones[pat[k % 8]], ch: 'p2', v: 0.2 }); }
      else if (song.arp === 'arp8') { const pat = [0, 2, 1, 3]; for (let k = 0; k < span * 2; k++) ev.push({ t: t0 + k / 2, d: 0.42, m: tones[pat[k % 4]], ch: 'p2', v: 0.2 }); }
      else if (song.arp === 'stab') { for (let k = 0; k < span; k++) for (const m of tones.slice(0, 3)) ev.push({ t: t0 + k + 0.5, d: 0.22, m, ch: 'p2', v: 0.13 }); }
      if (song.bass === 'oct') for (let k = 0; k < span * 2; k++) ev.push({ t: t0 + k / 2, d: 0.42, m: low + (k % 2 ? 12 : 0), ch: 'tri', v: 0.6 });
      else if (song.bass === 'root') for (let k = 0; k < span; k++) ev.push({ t: t0 + k, d: 0.8, m: low + (k % 4 === 3 ? 7 : 0), ch: 'tri', v: 0.6 });
      else if (song.bass === 'walk') { const w = [0, c.iv[2], 12, c.iv[2]]; for (let k = 0; k < span; k++) ev.push({ t: t0 + k, d: 0.8, m: low + w[k % 4], ch: 'tri', v: 0.6 }); }
      else if (song.bass === 'pedal') ev.push({ t: t0, d: span * 0.95, m: low + 12, ch: 'tri', v: 0.5 });
      for (let k = 0; k < span * 2; k++) { const b = (pi * span * 2 + k) % 8;
        if (song.drums === 'rock') { if (b === 0 || b === 4 || b === 5) ev.push({ t: t0 + k / 2, ch: 'kick' }); if (b === 2 || b === 6) ev.push({ t: t0 + k / 2, ch: 'snare' }); ev.push({ t: t0 + k / 2, ch: 'hat' }); }
        else if (song.drums === 'four') { if (b % 2 === 0) ev.push({ t: t0 + k / 2, ch: 'kick' }); else ev.push({ t: t0 + k / 2, ch: 'hat' }); if (b === 2 || b === 6) ev.push({ t: t0 + k / 2, ch: 'snare' }); }
        else if (song.drums === 'half') { if (b === 0) ev.push({ t: t0 + k / 2, ch: 'kick' }); if (b === 4) ev.push({ t: t0 + k / 2, ch: 'snare' }); if (b % 2 === 0) ev.push({ t: t0 + k / 2, ch: 'hat' }); }
      }
    });
    t += 4;
  }
  ev.sort((a, b) => a.t - b.t);
  return { ev, len: t, melLen: mel.len, melBars: mel.bars };
}
function check() { const bad = []; for (const k in SONGS) { const c = compile(SONGS[k]); c.melBars.forEach((b, i) => { if (Math.abs(b - 4) > 1e-6) bad.push(k + ': такт ' + (i + 1) + ' = ' + b + ' долей'); }); if (Math.abs(c.melLen - c.len) > 1e-6) bad.push(k + ': мелодия ' + c.melLen + ' долей, аккорды ' + c.len); } return bad; }

/* ---------- Воспроизведение ---------- */
let ctx = null, master, mus, fxg, waves = {}, noise = null, cur = null, timer = null, muted = false, curName = null;
function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = root.AudioContext || root.webkitAudioContext; if (!C) return; ctx = new C();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  mus = ctx.createGain(); mus.gain.value = 0.55; mus.connect(master); fxg = ctx.createGain(); fxg.gain.value = 0.8; fxg.connect(master);
  for (const d of [0.125, 0.25, 0.5]) { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * d); waves[d] = ctx.createPeriodicWave(re, im); }
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  if (curName) { const n = curName; curName = null; play(n); }
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(type, f0, f1, when, dur, vol, out, duty) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (type === 'sq') o.setPeriodicWave(waves[duty || 0.5]); else o.type = type === 'tri' ? 'triangle' : 'sawtooth';
  o.frequency.setValueAtTime(f0, when); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.004); g.gain.setValueAtTime(vol, when + Math.max(0.005, dur - 0.015)); g.gain.linearRampToValueAtTime(0, when + dur);
  o.connect(g); g.connect(out); o.start(when); o.stop(when + dur + 0.02); return g;
}
function hiss(when, dur, vol, out, hp) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'highpass'; f.frequency.value = hp || 1000;
  g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur); s.connect(f); f.connect(g); g.connect(out); s.start(when, Math.random() * 0.5); s.stop(when + dur + 0.02);
}
function trigger(e, when, spb) {
  if (e.ch === 'p1') { const g = tone('sq', hz(e.m), hz(e.m), when, e.d * spb, e.v * 0.5, mus, 0.5); g.gain.setTargetAtTime(e.v * 0.3, when + 0.04, 0.12); }
  else if (e.ch === 'p2') tone('sq', hz(e.m), hz(e.m), when, e.d * spb, e.v * 0.5, mus, 0.125);
  else if (e.ch === 'tri') tone('tri', hz(e.m), hz(e.m), when, e.d * spb, e.v * 0.7, mus);
  else if (e.ch === 'kick') tone('tri', 150, 45, when, 0.1, 0.8, mus);
  else if (e.ch === 'snare') hiss(when, 0.11, 0.3, mus, 1500);
  else hiss(when, 0.03, 0.12, mus, 7000);
}
function pump() {
  if (!cur || !ctx) return; const now = ctx.currentTime;
  for (let guard = 0; guard < 400; guard++) {
    if (cur.i >= cur.c.ev.length) { if (!cur.song.loop) { clearInterval(timer); timer = null; cur = null; return; } cur.i = 0; cur.loop++; }
    const e = cur.c.ev[cur.i], when = cur.t0 + (cur.loop * cur.c.len + e.t) * cur.spb;
    if (when > now + 0.25) break; if (when > now - 0.03) trigger(e, Math.max(when, now), cur.spb); cur.i++;
  }
}
function play(name) {
  if (curName === name && cur) return; curName = name; if (!ctx) return; stop(true); if (!SONGS[name]) return;
  const song = SONGS[name]; cur = { song, c: song._c || (song._c = compile(song)), spb: 60 / song.bpm, t0: ctx.currentTime + 0.08, i: 0, loop: 0 }; timer = setInterval(pump, 60); pump();
}
function stop(keepName) { if (timer) clearInterval(timer); timer = null; cur = null; if (!keepName) curName = null; if (mus && ctx) { mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setValueAtTime(0, ctx.currentTime); mus.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.12); } }
const SFX = {
  jump: [['sq', 330, 660, .09, .22]], lift: [['sq', 220, 330, .05, .2]], throw: [['sq', 760, 300, .09, .2]], break: [['no', 0, 0, .13, .3]], hit: [['sq', 520, 140, .1, .26]], clang: [['sq', 900, 870, .05, .18]],
  hurt: [['saw', 240, 70, .28, .28]], star: [['sq', 988, 988, .05, .18], ['sq', 1319, 1319, .08, .18, .05]], heart: [['sq', 660, 660, .06, .2], ['sq', 880, 880, .06, .2, .06], ['sq', 1320, 1320, .1, .2, .12]],
  life: [['sq', 523, 523, .07, .2], ['sq', 659, 659, .07, .2, .07], ['sq', 784, 784, .07, .2, .14], ['sq', 1047, 1047, .07, .2, .21], ['sq', 1319, 1319, .14, .2, .28]],
  thud: [['tri', 110, 40, .13, .6]], bosshit: [['sq', 170, 60, .2, .28], ['no', 0, 0, .1, .22]], bossdie: [['saw', 400, 40, .7, .3]], boom: [['no', 0, 0, .25, .32], ['tri', 90, 30, .25, .5]], shoot: [['sq', 880, 520, .06, .13]],
  zap: [['sq', 1200, 400, .1, .16]], flame: [['no', 0, 0, .25, .2]], warp: [['tri', 300, 1200, .2, .3]], blip: [['sq', 1100, 1100, .02, .1]], select: [['sq', 660, 660, .05, .2], ['sq', 880, 880, .07, .2, .05]],
  pause: [['sq', 440, 440, .06, .2], ['sq', 330, 330, .08, .2, .06]], die: [['sq', 620, 90, .5, .28]], check: [['sq', 523, 523, .06, .2], ['sq', 659, 659, .06, .2, .06], ['sq', 784, 784, .1, .2, .12]], door: [['tri', 200, 100, .3, .4]], bossjump: [['sq', 150, 320, .12, .18]],
};
function sfx(name) { if (!ctx || muted) return; const def = SFX[name]; if (!def) return; const now = ctx.currentTime; for (const [type, f0, f1, dur, vol, delay] of def) { if (type === 'no') hiss(now + (delay || 0), dur, vol, fxg, 800); else tone(type, f0, f1, now + (delay || 0), dur, vol, fxg, 0.25); } }
function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
root.SND = { init, play, stop, sfx, setMuted, check, SONGS, isMuted: () => muted, current: () => curName, ready: () => !!ctx };
})(typeof globalThis !== 'undefined' ? globalThis : window);
