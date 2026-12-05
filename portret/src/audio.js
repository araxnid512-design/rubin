/* Звук «Сбежавшего портрета»: своя 8-битная музыка на четырёх «каналах» старой приставки (два квадрата, треугольник, шум) и звуки игры.
   У каждой пьесы есть части: мелодия записана нотами (o — октава, цифра — длительность, > и < — октава вверх/вниз),
   аккомпанемент, бас, барабаны и сбивки строятся по аккордам. «A+» в форме — та же часть, но вместо переборов играет подголосок. */
(function (root) {
'use strict';
const SONGS = {
  title: { bpm: 132, echo: 0.75, form: ['A', 'B', 'A+'],
    A: { arp: 'arp16', bass: 'oct', drums: 'rock', chords: 'Am F C G Am F E E Am F C G Dm E Am Am',
      mel: 'o5 e4 a4 >c4 <b8 a8 | >c4 <a4 f4 a4 | g4 >c4 e4 d8 c8 | d2 <b4 g4 | a4 >c4 e4 d8 c8 | <a4 f4 a4 >c4 | <b4 g+4 b4 >e4 | e2. r4 |' +
           '<e4 a4 >c4 <b8 a8 | >c4 <a4 f4 a4 | g4 >c4 e4 g4 | f8 e8 d4 <b4 >d4 | f4 e8 d8 <a4 >d4 | e4 d8 <b8 g+4 b4 | a2 >c8 <b8 a8 e8 | a2. r4' },
    B: { arp: 'arp8', bass: 'root', drums: 'half', duty: 0.25, chords: 'F G C Am F G E E',
      mel: 'o5 a4 >c4 f4 e8 d8 | d4 <b4 g4 >d4 | e4 g4 e4 d8 c8 | <a2 >c4 e4 | f4 e8 d8 c4 <a4 | b4 >d4 g4 f8 d8 | e4 <b4 g+4 b4 | >e2 <b4 g+4' } },
  yard: { bpm: 152, echo: 0.5, form: ['A', 'B', 'A+'],
    A: { arp: 'stab', bass: 'walk', drums: 'rock', chords: 'C C F G C Am F G C C F G Am F G C',
      mel: 'o5 c8 e8 g8 e8 >c4 <g4 | a8 g8 e8 g8 a8 g8 e4 | f8 a8 >c8 <a8 >d4 c4 | <b8 >d8 <b8 g8 a4 b4 | >c8 <g8 e8 g8 >c8 e8 d8 c8 | <a4 >c8 <a8 e4 a4 | f8 g8 a8 >c8 <a4 f4 | g4 b4 >d2 |' +
           'o5 c8 e8 g8 e8 >c4 <g4 | a8 g8 e8 g8 a8 >c8 <a4 | f8 a8 >c8 <a8 >d4 f4 | e8 d8 <b8 g8 >d4 <b4 | >c4 <a8 >c8 e4 c4 | d8 c8 <a8 f8 a4 >c4 | <b8 >d8 g8 d8 <b8 >d8 f4 | e4 c4 c4 r4' },
    B: { arp: 'arp16', bass: 'oct', drums: 'rock2', duty: 0.25, chords: 'F G Em Am F G C G',
      mel: 'o5 a8 >c8 f8 c8 <a8 >c8 f4 | g8 d8 <b8 >d8 g4 d4 | e8 <b8 g8 b8 >e4 <b4 | >c8 <a8 e8 a8 >c4 e4 | f4 e8 d8 c8 <a8 f4 | g8 b8 >d8 <b8 g8 b8 >d4 | e8 c8 <g8 >c8 e8 g8 e4 | d4 <b4 g4 r4' } },
  greenhouse: { bpm: 138, echo: 0.5, form: ['A', 'B', 'A+'],
    A: { arp: 'arp8', bass: 'walk', drums: 'rock2', chords: 'G G C D G Em C D G G C D Em C D G',
      mel: 'o5 g8 b8 >d8 <b8 g4 d4 | g8 a8 b8 >d8 <b4 g4 | >c8 <g8 e8 g8 >c4 e4 | d8 <a8 f+8 a8 >d2 | <b8 >d8 g8 d8 <b4 g4 | e8 g8 b8 g8 e4 b4 | >c8 <b8 a8 g8 e4 c4 | d4 f+4 a2 |' +
           'o5 g8 b8 >d8 <b8 g4 >d4 | g8 f+8 d8 <b8 >d4 <b4 | >c8 e8 g8 e8 c4 <g4 | a8 f+8 d8 f+8 a4 >d4 | e8 <b8 g8 b8 >e4 <b4 | >c4 <g8 e8 g4 >c4 | <a8 >d8 f+8 d8 <a4 f+4 | g4 b4 g4 r4' },
    B: { arp: 'stab', bass: 'oct', drums: 'half', duty: 0.25, chords: 'C D Bm Em C D G D',
      mel: 'o5 e8 g8 >c8 <g8 e4 g4 | f+8 a8 >d8 <a8 f+4 a4 | b8 f+8 d8 f+8 b4 >d4 | e8 <b8 g8 b8 >e2 | <g8 >c8 e8 c8 <g4 e4 | f+8 a8 >d8 <a8 >d4 f+4 | g8 d8 <b8 >d8 g4 d4 | <a4 f+4 d4 r4' } },
  roof: { bpm: 158, echo: 0.5, form: ['A', 'B', 'A+'],
    A: { arp: 'arp16', bass: 'oct', drums: 'gallop', chords: 'Dm Dm Bb C Dm Dm Gm A Dm F Bb C Gm A Dm Dm',
      mel: 'o5 d8 f8 a8 f8 >d4 <a4 | f8 e8 d8 f8 a2 | b-8 >d8 f8 d8 <b-4 >d4 | c8 e8 g8 e8 c4 <g4 | a8 >d8 f8 d8 <a4 f4 | d8 f8 a8 >d8 <a4 f4 | g8 b-8 >d8 <b-8 g4 b-4 | a4 >c+4 e2 |' +
           'o5 d8 f8 a8 f8 >d4 f4 | <a8 >c8 f8 c8 <a4 f4 | b-8 >d8 f8 d8 <b-4 f4 | g8 >c8 e8 c8 <g4 e4 | d8 g8 b-8 g8 >d4 <b-4 | a8 >c+8 e8 c+8 <a4 e4 | f8 a8 >d8 <a8 f4 d4 | d2. r4' },
    B: { arp: 'stab', bass: 'walk', drums: 'tom', duty: 0.25, chords: 'Bb Bb F F Gm Gm A A',
      mel: 'o5 f8 b-8 >d8 <b-8 f4 >d4 | f8 d8 <b-8 >d8 f2 | c8 <a8 f8 a8 >c4 <a4 | f8 a8 >c8 <a8 f2 | g8 b-8 >d8 <b-8 g4 >d4 | g8 d8 <b-8 >d8 <g2 | a8 >c+8 e8 c+8 <a4 >e4 | c+4 <a4 e4 r4' } },
  library: { bpm: 118, echo: 0.75, swing: 0.14, form: ['A', 'B', 'A+'],
    A: { arp: 'arp8', bass: 'root', drums: 'half', duty: 0.25, chords: 'Dm Dm Gm A Dm Bb A A Dm Dm Gm A Bb A Dm Dm',
      mel: 'o5 d8 r8 f8 r8 a8 g8 f8 e8 | d8 r8 a8 r8 >d4 r4 | <b-8 r8 >d8 r8 g8 f8 d8 <b-8 | a8 r8 >c+8 r8 e4 r4 | f8 e8 d8 <a8 >d8 <a8 f8 a8 | b-4 >d8 f8 d4 <b-4 | a8 >c+8 e8 c+8 <a8 >c+8 e8 g8 | f8 e8 c+8 <a8 a4 r4 |' +
           'o5 d8 r8 f8 r8 a8 g8 f8 e8 | d8 r8 a8 r8 >d8 e8 f4 | g8 r8 d8 r8 <b-8 >d8 g4 | e8 r8 c+8 r8 <a8 >c+8 e4 | d8 <b-8 f8 b-8 >d8 f8 d8 <b-8 | a8 >c+8 e8 c+8 <a4 >e4 | d8 <a8 f8 a8 >d8 <a8 f8 a8 | >d4 r4 <d4 r4' },
    B: { arp: 'stab', bass: 'walk', drums: 'half', chords: 'Gm Gm Dm Dm Bb A Dm A',
      mel: 'o5 g4 b-8 >d8 g4 f8 d8 | <b-4 >d4 <g2 | a4 >d8 f8 a4 g8 f8 | e4 d4 <a2 | b-8 >d8 f8 d8 <b-8 >d8 f4 | e8 c+8 <a8 >c+8 e4 g4 | f8 e8 d8 <a8 >d4 <a4 | >c+4 <a4 e4 r4' } },
  dungeon: { bpm: 108, echo: 0.75, form: ['A', 'B', 'A+'],
    A: { arp: 'arp8', bass: 'oct', drums: 'half', chords: 'Em Em C B Em Em Am B Em G Am B C B Em Em',
      mel: 'o4 e4 g4 b4 a8 g8 | e4 b4 >e2 | <g4 >c4 e4 d8 c8 | <b4 >d+4 f+2 | g4 f+8 e8 <b4 >e4 | g4 b4 a8 g8 f+8 e8 | a4 >c4 <a4 e4 | f+4 d+4 <b2 |' +
           '>e8 g8 b8 g8 e8 g8 b8 >e8 | d8 <b8 g8 b8 >d4 <b4 | >c8 <a8 e8 a8 >c4 e4 | d+4 <b4 f+4 b4 | >c4 e8 d8 c4 <g4 | f+4 a8 g8 f+4 d+4 | e2 g8 f+8 e8 <b8 | >e2. r4' },
    B: { arp: 'arp16', bass: 'root', drums: 'tom', duty: 0.25, chords: 'Am Am Em Em C D B B',
      mel: 'o5 a4 e4 >c4 <b8 a8 | e4 a4 >e2 | <b4 g4 >e4 d8 <b8 | g4 e4 <b2 | >c8 e8 g8 e8 >c4 <g4 | f+8 a8 >d8 <a8 f+4 a4 | b4 >d+4 f+4 d+4 | <b2 f+4 b4' } },
  forest: { bpm: 140, echo: 0.75, form: ['A', 'B', 'A+'],
    A: { arp: 'arp16', bass: 'root', drums: 'four', chords: 'Am Am G G F F E E Am Am C G F E Am Am',
      mel: 'o5 a8 e8 >c8 <e8 a8 e8 >c8 <b8 | a4 e4 >e4 c4 | <b8 g8 >d8 <g8 b8 g8 >d8 c8 | <b4 g4 >d2 | c8 <a8 f8 a8 >c8 <a8 >f8 e8 | d4 c4 <a2 | g+8 e8 b8 e8 g+8 b8 >e8 d8 | <b2 g+4 e4 |' +
           'a8 e8 >c8 <e8 a8 >c8 e8 c8 | <a4 >e4 a4 e4 | g8 e8 c8 e8 g4 e4 | d8 <b8 g8 b8 >d8 g8 f8 d8 | c8 <a8 >c8 f8 e8 c8 <a4 | b8 g+8 e8 g+8 b4 >d4 | c8 <b8 a8 e8 a4 >c4 | <a2. r4' },
    B: { arp: 'arp8', bass: 'pedal', drums: 'tom', duty: 0.125, chords: 'Dm Dm Am Am Bb Bb E E',
      mel: 'o5 d8 f8 a8 f8 >d8 <a8 f8 a8 | >d4 c8 <a8 f4 d4 | e8 a8 >c8 <a8 >e8 c8 <a8 >c8 | e4 c4 <a2 | b-8 >d8 f8 d8 <b-8 >d8 f8 a8 | g4 f8 d8 <b-4 >d4 | e8 <b8 g+8 b8 >e8 <b8 >g+4 | e2 <b4 g+4' } },
  gallery: { bpm: 160, echo: 0.5, form: ['A', 'B', 'A+'],
    A: { arp: 'arp16', bass: 'oct', drums: 'gallop', chords: 'Gm Gm Eb F Gm Gm Cm D Gm Bb Eb F Cm D Gm Gm',
      mel: 'o5 g8 g8 b-8 >d8 <g8 g8 b-8 >d8 | g4 f8 d8 <b-4 g4 | e-8 e-8 g8 b-8 e-8 e-8 g8 b-8 | >c4 <a8 f8 a4 >c4 | d8 d8 <b-8 >d8 g4 d4 | <b-8 >d8 g8 b-8 a8 g8 d4 | e-8 c8 <g8 >c8 e-8 g8 e-8 c8 | d4 f+4 a2 |' +
           'g8 d8 <b-8 >d8 g8 d8 b-8 a8 | f8 d8 <b-8 >d8 f4 d4 | e-8 g8 b-8 g8 e-8 g8 b-4 | a8 f8 c8 f8 a4 f4 | g8 e-8 c8 e-8 g8 e-8 c8 <g8 | a8 >d8 f+8 d8 <a8 >d8 f+4 | g4 d8 <b-8 g4 b-4 | >g2. r4' },
    B: { arp: 'stab', bass: 'walk', drums: 'rock2', duty: 0.25, chords: 'Eb F Gm Gm Eb F D D',
      mel: 'o5 g4 b-4 >e-4 d8 <b-8 | a4 >c4 f4 e-8 c8 | d8 <b-8 g8 b-8 >d8 g8 f8 d8 | <b-4 g4 >d2 | e-8 g8 b-8 g8 e-4 g4 | <f8 a8 >c8 <a8 f4 a4 | >d8 <a8 f+8 a8 >d4 f+4 | a2 f+4 d4' } },
  boss: { bpm: 178, echo: 0.5, form: ['A', 'B'],
    A: { arp: 'stab', bass: 'oct', drums: 'four', chords: 'Em Em F F Em Em G F#',
      mel: 'o5 e8 e8 >e8 <e8 e8 >d8 <e8 b8 | e8 e8 >e8 <e8 g8 f+8 e8 d8 | f8 f8 >f8 <f8 f8 >e8 <f8 >c8 | <f8 f8 >f8 <f8 a8 g8 f8 e8 | e8 e8 >e8 <e8 e8 >d8 <e8 b8 | >e8 d8 <b8 g8 >e8 d8 <b8 g8 | >g4 d8 <b8 >g4 d8 <b8 | >f+4 c+8 <a+8 >f+8 e8 d8 <b8' },
    B: { arp: 'arp16', bass: 'oct', drums: 'gallop', duty: 0.25, chords: 'Am Am Em Em C D B B',
      mel: 'o5 a8 a8 >a8 <a8 >c8 <a8 >e8 <a8 | a8 a8 >a8 <a8 >g8 e8 c8 <a8 | e8 e8 >e8 <e8 g8 e8 b8 e8 | e8 e8 >e8 <e8 >d8 <b8 g8 e8 | g4 >c8 e8 g4 e8 c8 | <a4 >d8 f+8 a4 f+8 d8 | <b8 >d+8 f+8 b8 f+8 d+8 <b8 >d+8 | f+4 d+4 <b4 >b4' } },
  story: { bpm: 92, echo: 0.75, form: ['A', 'A+'],
    A: { arp: 'arp8', bass: 'pedal', drums: 'none', duty: 0.25, chords: 'Am Em F C Dm Am E Am', mel: 'o5 e2 a2 | g2 e2 | f2 a4 >c4 | <g2 e2 | f4 a4 >d2 | c4 <a4 e2 | g+4 b4 >e2 | <a1' } },
  ending: { bpm: 120, echo: 0.75, form: ['A', 'A+'],
    A: { arp: 'arp8', bass: 'walk', drums: 'half', chords: 'C G Am F C G F G C G Am F F G C C',
      mel: 'o5 e4 g4 >c4 <b8 a8 | b4 g4 d4 g4 | a4 >c4 e4 d8 c8 | c2 <a4 f4 | g4 >c4 e4 d8 c8 | <b4 >d4 g4 d4 | c4 <a4 >c4 f4 | d2. r4 |' +
           '<e4 g4 >c4 <b8 a8 | b4 g4 >d4 <b4 | >c4 e4 a4 e4 | f4 e8 d8 c4 <a4 | >c4 <a8 >c8 f4 a4 | g4 f8 d8 <b4 >d4 | e4 c4 <g4 >c4 | c2. r4' } },
  victory: { bpm: 160, loop: false, echo: 0.5, form: ['A'], A: { arp: 'arp16', bass: 'oct', drums: 'rock', chords: 'C F G C', mel: 'o5 c8 e8 g8 >c8 <g8 >c8 e4 | f8 e8 d8 c8 <a8 >c8 f4 | g8 f8 e8 d8 <b8 >d8 g4 | <g8 >c8 e8 g8 c2' } },
  start: { bpm: 170, loop: false, echo: 0.5, form: ['A'], A: { arp: 'stab', bass: 'oct', drums: 'rock', chords: 'C G', mel: 'o5 c8 e8 g8 >c8 <g8 >c8 e4 | d8 <b8 g8 b8 >d2' } },
  gameover: { bpm: 100, loop: false, echo: 0.75, form: ['A'], A: { arp: 'none', bass: 'pedal', drums: 'none', duty: 0.25, chords: 'Am E/Am', mel: 'o5 a4 e4 c4 <a4 | b4 g+4 a2' } },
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
/* одна часть → события; harm — вместо переборов играет подголосок (ближайший звук аккорда под мелодией) */
function compilePart(part, t0, harm, ev, first) {
  const mel = parseMel(part.mel), bars = part.chords.split(/\s+/), slots = [];
  bars.forEach((bar, bi) => { const ps = bar.split('/'), span = 4 / ps.length; ps.forEach((cn, pi) => slots.push({ c: chordOf(cn), t: bi * 4 + pi * span, span, bar: bi, last: bi === bars.length - 1 })); });
  const chordAt = t => { let s = slots[0]; for (const x of slots) if (x.t <= t + 1e-6) s = x; return s.c; };
  for (const n of mel.notes) {
    ev.push({ t: t0 + n.t, d: n.d * 0.92, m: n.m, ch: 'p1', v: 0.5, duty: part.duty || 0.5 });
    if (harm && n.d >= 0.5) { const c = chordAt(n.t), pcs = c.iv.slice(0, 3).map(i => (c.root + i) % 12); let h = n.m - 3; while (h > n.m - 10 && !pcs.includes(((h % 12) + 12) % 12)) h--; if (h > n.m - 10) ev.push({ t: t0 + n.t, d: n.d * 0.9, m: h, ch: 'p2', v: 0.26, duty: 0.25 }); }
  }
  slots.forEach((s, si) => {
    const c = s.c, T = t0 + s.t, span = s.span, base = 60 + c.root - (c.root > 6 ? 12 : 0), tones = c.iv.slice(0, 3).map(i => base + i).concat([base + 12]), low = 36 + c.root - (c.root > 8 ? 12 : 0);
    const next = slots[si + 1] || slots[0], nlow = 36 + next.c.root - (next.c.root > 8 ? 12 : 0), fill = s.last && part.drums !== 'none' && span === 4;
    if (!harm) {
      if (part.arp === 'arp16') { const pat = [0, 1, 2, 3, 2, 1, 0, 1]; for (let k = 0; k < span * 4; k++) ev.push({ t: T + k / 4, d: 0.2, m: tones[pat[k % 8]], ch: 'p2', v: 0.2, duty: 0.125 }); }
      else if (part.arp === 'arp8') { const pat = [0, 2, 1, 3]; for (let k = 0; k < span * 2; k++) ev.push({ t: T + k / 2, d: 0.42, m: tones[pat[k % 4]], ch: 'p2', v: 0.2, duty: 0.125 }); }
      else if (part.arp === 'stab') for (let k = 0; k < span; k++) for (const m of tones.slice(0, 3)) ev.push({ t: T + k + 0.5, d: 0.22, m, ch: 'p2', v: 0.13, duty: 0.25 });
    }
    /* бас: рисунок по стилю, последняя восьмая — подход к следующему аккорду */
    const bass = (t, d, m) => ev.push({ t: T + t, d, m, ch: 'tri', v: 0.6 }), appr = nlow !== low ? nlow + (nlow > low ? -1 : 1) : low + 7;
    if (part.bass === 'oct') for (let k = 0; k < span * 2; k++) bass(k / 2, 0.42, k === span * 2 - 1 ? appr : low + (k % 2 ? 12 : 0));
    else if (part.bass === 'root') for (let k = 0; k < span; k++) { bass(k, 0.7, low + (k % 4 === 2 ? 7 : 0)); if (k === span - 1) bass(k + 0.5, 0.4, appr); }
    else if (part.bass === 'walk') { const w = [0, c.iv[1], c.iv[2], c.iv[1]]; for (let k = 0; k < span; k++) bass(k, 0.8, k === span - 1 && span === 4 ? appr : low + w[k % 4]); }
    else if (part.bass === 'pedal') bass(0, span * 0.95, low + 12);
    /* барабаны; в последнем такте части — сбивка */
    const dr = (t, ch, v) => ev.push({ t: T + t, ch, v: v || 1 });
    if (si === 0 && !first && part.drums !== 'none') dr(0, 'crash');
    for (let k = 0; k < span * 2; k++) { const b = (Math.round((s.t % 4) * 2) + k) % 8, t = k / 2; if (fill && b >= 4) continue;
      if (part.drums === 'rock') { if (b === 0 || b === 4 || b === 5) dr(t, 'kick'); if (b === 2 || b === 6) dr(t, 'snare'); dr(t, b === 7 ? 'ohat' : 'hat'); }
      else if (part.drums === 'rock2') { if (b === 0 || b === 3 || b === 4) dr(t, 'kick'); if (b === 2 || b === 6) dr(t, 'snare'); dr(t, 'hat'); dr(t + 0.25, 'hat', 0.5); }
      else if (part.drums === 'four') { if (b % 2 === 0) dr(t, 'kick'); else dr(t, 'ohat', 0.8); if (b === 2 || b === 6) dr(t, 'snare'); }
      else if (part.drums === 'gallop') { if (b % 2 === 0) { dr(t, 'kick'); dr(t + 0.5, 'hat'); dr(t + 0.75, 'hat', 0.6); } if (b === 2 || b === 6) dr(t, 'snare'); }
      else if (part.drums === 'half') { if (b === 0) dr(t, 'kick'); if (b === 4) dr(t, 'snare'); if (b % 2 === 0) dr(t, 'hat'); else dr(t, 'hat', 0.4); }
      else if (part.drums === 'tom') { if (b === 0 || b === 3) dr(t, 'kick'); if (b === 4) dr(t, 'snare'); if (b === 6) dr(t, 'tom'); if (b === 7) dr(t, 'tom', 0.7); dr(t, 'hat', 0.5); }
    }
    if (fill) { for (let k = 0; k < 8; k++) dr(2 + k / 4, k < 6 ? 'snare' : 'tom', 0.45 + k * 0.07); }
  });
  return { len: bars.length * 4, mel };
}
function compile(song) {
  const ev = []; let t = 0; const melBars = [];
  song.form.forEach((f, i) => { const harm = f.endsWith('+'), part = song[harm ? f.slice(0, -1) : f]; const r = compilePart(part, t, harm, ev, i === 0 && song.loop === false ? true : i === 0); r.mel.bars.forEach(b => melBars.push(b)); if (Math.abs(r.mel.len - r.len) > 1e-6) melBars.push(-1); t += r.len; });
  if (song.swing) for (const e of ev) { const fr = e.t - Math.floor(e.t); if (Math.abs(fr - 0.5) < 0.01) e.t += song.swing; }
  ev.sort((a, b) => a.t - b.t); return { ev, len: t, melBars };
}
function check() { const bad = []; for (const k in SONGS) { const c = compile(SONGS[k]); c.melBars.forEach((b, i) => { if (Math.abs(b - 4) > 1e-6) bad.push(k + ': такт ' + (i + 1) + ' = ' + b + ' долей'); }); } return bad; }

/* ---------- Синтез: общая схема для живого звука и записи в файл ---------- */
function makeBus(ac, vol) {
  const B = { ac, waves: {} };
  B.master = ac.createGain(); B.master.gain.value = vol; B.master.connect(ac.destination);
  B.mus = ac.createGain(); B.mus.gain.value = 0.55; B.mus.connect(B.master); B.fx = ac.createGain(); B.fx.gain.value = 0.85; B.fx.connect(B.master);
  /* эхо для мелодии: тихий повтор через 3/8 или 1/4 доли */
  B.lead = ac.createGain(); B.lead.connect(B.mus); B.delay = ac.createDelay(1.5); B.echo = ac.createGain(); B.echo.gain.value = 0.26; B.fb = ac.createGain(); B.fb.gain.value = 0.22;
  B.lead.connect(B.delay); B.delay.connect(B.echo); B.echo.connect(B.mus); B.delay.connect(B.fb); B.fb.connect(B.delay);
  for (const d of [0.125, 0.25, 0.5]) { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * d); B.waves[d] = ac.createPeriodicWave(re, im); }
  B.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const nd = B.noise.getChannelData(0); let s = 22222; for (let i = 0; i < nd.length; i++) { s = (s * 16807) % 2147483647; nd[i] = s / 1073741823.5 - 1; }
  return B;
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(B, type, f0, f1, when, dur, vol, out, duty) {
  const ac = B.ac, o = ac.createOscillator(), g = ac.createGain();
  if (type === 'sq') o.setPeriodicWave(B.waves[duty || 0.5]); else o.type = type === 'tri' ? 'triangle' : 'sawtooth';
  o.frequency.setValueAtTime(f0, when); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.004); g.gain.setValueAtTime(vol, when + Math.max(0.005, dur - 0.015)); g.gain.linearRampToValueAtTime(0, when + dur);
  o.connect(g); g.connect(out); o.start(when); o.stop(when + dur + 0.02); return { o, g };
}
function hiss(B, when, dur, vol, out, type, f0, f1) {
  const ac = B.ac, s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = B.noise; s.loop = true; f.type = type || 'highpass'; f.frequency.setValueAtTime(f0 || 1000, when); if (f1) f.frequency.exponentialRampToValueAtTime(f1, when + dur); if (type === 'bandpass') f.Q.value = 1.2;
  g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur); s.connect(f); f.connect(g); g.connect(out); s.start(when, (when * 7.13) % 0.9); s.stop(when + dur + 0.02);
}
const seq = (B, when, freqs, step, vol, duty, out) => freqs.forEach((f, i) => { if (f) tone(B, 'sq', f, f, when + i * step, step * 0.95, vol, out || B.fx, duty || 0.25); });
function trigger(B, e, when, spb) {
  const ac = B.ac;
  if (e.ch === 'p1') { const d = e.d * spb, n = tone(B, 'sq', hz(e.m), hz(e.m), when, d, e.v * 0.5, B.lead, e.duty); n.g.gain.setTargetAtTime(e.v * 0.32, when + 0.03, 0.09);
    if (d > 0.3) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6.2; lg.gain.setValueAtTime(0, when); lg.gain.setValueAtTime(0, when + 0.13); lg.gain.linearRampToValueAtTime(hz(e.m) * 0.009, when + 0.24); l.connect(lg); lg.connect(n.o.frequency); l.start(when); l.stop(when + d + 0.03); } }
  else if (e.ch === 'p2') { const n = tone(B, 'sq', hz(e.m), hz(e.m), when, e.d * spb, e.v * 0.5, B.mus, e.duty); n.g.gain.setTargetAtTime(e.v * 0.3, when + 0.02, 0.08); }
  else if (e.ch === 'tri') tone(B, 'tri', hz(e.m), hz(e.m), when, e.d * spb, e.v * 0.7, B.mus);
  else if (e.ch === 'kick') { tone(B, 'tri', 160, 42, when, 0.11, 0.85 * e.v, B.mus); hiss(B, when, 0.02, 0.12 * e.v, B.mus, 'lowpass', 1800); }
  else if (e.ch === 'snare') { hiss(B, when, 0.12, 0.3 * e.v, B.mus, 'highpass', 1400); tone(B, 'tri', 230, 150, when, 0.06, 0.3 * e.v, B.mus); }
  else if (e.ch === 'tom') tone(B, 'tri', 190, 85, when, 0.14, 0.6 * e.v, B.mus);
  else if (e.ch === 'ohat') hiss(B, when, 0.13, 0.1 * e.v, B.mus, 'highpass', 6500);
  else if (e.ch === 'crash') hiss(B, when, 0.7, 0.17, B.mus, 'highpass', 4200);
  else hiss(B, when, 0.03, 0.11 * e.v, B.mus, 'highpass', 7500);
}
/* ---------- Звуки игры: по нескольку слоёв ---------- */
const SFX = {
  jump: (B, t) => tone(B, 'sq', 290, 600, t, 0.1, 0.18, B.fx, 0.25),
  land: (B, t) => { tone(B, 'tri', 130, 50, t, 0.06, 0.4, B.fx); hiss(B, t, 0.04, 0.1, B.fx, 'lowpass', 900); },
  lift: (B, t) => { tone(B, 'sq', 300, 460, t, 0.035, 0.16, B.fx, 0.25); tone(B, 'sq', 460, 640, t + 0.04, 0.045, 0.16, B.fx, 0.25); },
  throw: (B, t) => { hiss(B, t, 0.13, 0.16, B.fx, 'bandpass', 2600, 500); tone(B, 'sq', 640, 220, t, 0.1, 0.1, B.fx, 0.125); },
  break: (B, t) => { hiss(B, t, 0.17, 0.3, B.fx, 'highpass', 500); seq(B, t, [520, 390, 260], 0.035, 0.11); },
  hit: (B, t) => { tone(B, 'sq', 780, 200, t, 0.07, 0.2, B.fx, 0.25); tone(B, 'sq', 390, 90, t + 0.045, 0.12, 0.2, B.fx, 0.5); hiss(B, t, 0.05, 0.12, B.fx, 'highpass', 2000); },
  clang: (B, t) => { tone(B, 'sq', 1480, 1440, t, 0.07, 0.12, B.fx, 0.125); tone(B, 'sq', 2110, 2060, t, 0.09, 0.09, B.fx, 0.125); hiss(B, t, 0.03, 0.1, B.fx, 'highpass', 5000); },
  hurt: (B, t) => { seq(B, t, [440, 330, 247, 185], 0.05, 0.2, 0.5); hiss(B, t, 0.06, 0.1, B.fx, 'lowpass', 1200); },
  die: (B, t) => { seq(B, t, [659, 554, 466, 392, 330, 277, 233], 0.07, 0.2, 0.25); tone(B, 'sq', 196, 70, t + 0.5, 0.4, 0.2, B.fx, 0.5); },
  star: (B, t) => seq(B, t, [1319, 1760, 2093], 0.04, 0.13, 0.125),
  potion: (B, t) => { seq(B, t, [392, 523, 659, 784, 1047, 1319], 0.05, 0.15, 0.25); tone(B, 'tri', 196, 392, t, 0.3, 0.2, B.fx); },
  burst: (B, t) => { tone(B, 'sq', 1200, 300, t, 0.09, 0.18, B.fx, 0.25); hiss(B, t, 0.08, 0.16, B.fx, 'bandpass', 2400, 800); },
  thunder: (B, t) => { hiss(B, t, 0.9, 0.2, B.fx, 'lowpass', 900, 70); hiss(B, t + 0.25, 1.1, 0.14, B.fx, 'lowpass', 400, 50); tone(B, 'tri', 70, 28, t, 0.7, 0.3, B.fx); },
  heart: (B, t) => seq(B, t, [523, 784, 1047, 1568], 0.06, 0.16, 0.25),
  life: (B, t) => seq(B, t, [659, 784, 988, 1319, 1175, 1568], 0.08, 0.17, 0.25),
  check: (B, t) => { seq(B, t, [784, 988, 1175, 1568], 0.07, 0.14, 0.125); seq(B, t + 0.14, [784, 988, 1175, 1568], 0.07, 0.05, 0.125); },
  door: (B, t) => { tone(B, 'saw', 90, 150, t, 0.25, 0.14, B.fx); tone(B, 'saw', 150, 80, t + 0.25, 0.25, 0.14, B.fx); hiss(B, t, 0.5, 0.05, B.fx, 'bandpass', 700, 300); },
  thud: (B, t) => { tone(B, 'tri', 120, 34, t, 0.2, 0.7, B.fx); hiss(B, t, 0.1, 0.2, B.fx, 'lowpass', 700); },
  bossjump: (B, t) => tone(B, 'sq', 110, 420, t, 0.16, 0.16, B.fx, 0.5),
  bosshit: (B, t) => { hiss(B, t, 0.12, 0.25, B.fx, 'highpass', 900); tone(B, 'sq', 260, 60, t, 0.25, 0.24, B.fx, 0.5); seq(B, t + 0.02, [1568, 1319, 1047], 0.04, 0.1, 0.125); },
  bossdie: (B, t) => { tone(B, 'saw', 420, 40, t, 0.8, 0.26, B.fx); for (let i = 0; i < 5; i++) hiss(B, t + i * 0.14, 0.2, 0.22, B.fx, 'lowpass', 1400, 200); },
  boom: (B, t) => { hiss(B, t, 0.3, 0.3, B.fx, 'lowpass', 1500, 120); tone(B, 'tri', 100, 30, t, 0.28, 0.5, B.fx); },
  shoot: (B, t) => tone(B, 'sq', 1150, 700, t, 0.07, 0.11, B.fx, 0.125),
  zap: (B, t) => seq(B, t, [1397, 932, 1397, 932, 1568, 1047, 1760, 1175], 0.02, 0.12, 0.125),
  flame: (B, t) => { hiss(B, t, 0.35, 0.2, B.fx, 'bandpass', 400, 1500); tone(B, 'saw', 80, 140, t, 0.3, 0.1, B.fx); },
  warp: (B, t) => { seq(B, t, [220, 277, 330, 440, 554, 660, 880], 0.028, 0.12, 0.25); hiss(B, t, 0.2, 0.06, B.fx, 'bandpass', 800, 4000); },
  laugh: (B, t) => { for (let i = 0; i < 4; i++) tone(B, 'sq', 520 - i * 45, 400 - i * 45, t + i * 0.11, 0.075, 0.15, B.fx, 0.25); },
  pop: (B, t) => tone(B, 'tri', 420, 980, t, 0.05, 0.3, B.fx),
  blip: (B, t) => tone(B, 'sq', 990, 990, t, 0.018, 0.07, B.fx, 0.125),
  blipm: (B, t) => tone(B, 'sq', 330, 300, t, 0.022, 0.08, B.fx, 0.5),
  note: (B, t) => { hiss(B, t, 0.12, 0.12, B.fx, 'highpass', 3200, 5200); seq(B, t + 0.08, [784, 988, 1175, 1568, 1976], 0.07, 0.14, 0.125); tone(B, 'tri', 392, 392, t + 0.08, 0.4, 0.16, B.fx); },
  shard: (B, t) => { seq(B, t, [1047, 1319, 1568, 2093, 2637, 3136], 0.045, 0.14, 0.125); seq(B, t + 0.09, [1047, 1319, 1568, 2093, 2637, 3136], 0.045, 0.05, 0.125); tone(B, 'tri', 262, 523, t, 0.35, 0.2, B.fx); },
  move: (B, t) => tone(B, 'sq', 660, 660, t, 0.03, 0.12, B.fx, 0.25),
  select: (B, t) => seq(B, t, [659, 880, 1319], 0.05, 0.16, 0.25),
  pause: (B, t) => seq(B, t, [880, 659, 880, 659], 0.055, 0.14, 0.25),
  tally: (B, t) => tone(B, 'sq', 1568, 1568, t, 0.025, 0.09, B.fx, 0.125),
};
SFX.move2 = SFX.move;

/* ---------- Живое воспроизведение ---------- */
let B = null, cur = null, timer = null, muted = false, curName = null;
function init() {
  if (B) { if (B.ac.state === 'suspended') B.ac.resume(); return; }
  const C = root.AudioContext || root.webkitAudioContext; if (!C) return; B = makeBus(new C(), muted ? 0 : 0.5);
  if (curName) { const n = curName; curName = null; play(n); }
}
function pump() {
  if (!cur || !B) return; const now = B.ac.currentTime;
  for (let guard = 0; guard < 500; guard++) {
    if (cur.i >= cur.c.ev.length) { if (cur.song.loop === false) { clearInterval(timer); timer = null; cur = null; return; } cur.i = 0; cur.loop++; }
    const e = cur.c.ev[cur.i], when = cur.t0 + (cur.loop * cur.c.len + e.t) * cur.spb;
    if (when > now + 0.25) break; if (when > now - 0.03) trigger(B, e, Math.max(when, now), cur.spb); cur.i++;
  }
}
function play(name) {
  if (curName === name && cur) return; curName = name; if (!B) return; stop(true); const song = SONGS[name]; if (!song) return;
  const spb = 60 / song.bpm; B.delay.delayTime.setValueAtTime(spb * (song.echo || 0.75), B.ac.currentTime);
  cur = { song, c: song._c || (song._c = compile(song)), spb, t0: B.ac.currentTime + 0.08, i: 0, loop: 0 }; timer = setInterval(pump, 60); pump();
}
function stop(keepName) { if (timer) clearInterval(timer); timer = null; cur = null; if (!keepName) curName = null; if (B) { const t = B.ac.currentTime; B.mus.gain.cancelScheduledValues(t); B.mus.gain.setValueAtTime(0, t); B.mus.gain.linearRampToValueAtTime(0.55, t + 0.15); } }
function sfx(name) { if (!B || muted) return; const f = SFX[name]; if (f) f(B, B.ac.currentTime + 0.005); }
function setMuted(m) { muted = m; if (B) B.master.gain.value = m ? 0 : 0.5; }
/* запись пьесы или набора звуков в буфер (для проверки и прослушивания вне игры) */
function render(name, seconds, list) {
  const sr = 44100, ac = new OfflineAudioContext(1, Math.ceil(seconds * sr), sr), R = makeBus(ac, 0.5);
  if (list) list.forEach((n, i) => SFX[n](R, 0.1 + i * 0.75));
  else { const song = SONGS[name], c = compile(song), spb = 60 / song.bpm; R.delay.delayTime.value = spb * (song.echo || 0.75); for (let loop = 0; loop < 9; loop++) { for (const e of c.ev) { const when = 0.1 + (loop * c.len + e.t) * spb; if (when < seconds - 0.3) trigger(R, e, when, spb); } if (song.loop === false || (loop + 1) * c.len * spb > seconds) break; } }
  return ac.startRendering();
}
root.SND = { init, play, stop, sfx, setMuted, check, SONGS, SFX, render, compile, isMuted: () => muted, current: () => curName, ready: () => !!B };
})(typeof globalThis !== 'undefined' ? globalThis : window);
