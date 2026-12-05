/* Пиксельная графика «Сбежавшего портрета». Всё нарисовано здесь же: мелкие спрайты — «буквенными» картинками,
   крупные (боссы, плитки, фоны) — кодом. Чужих картинок нет. */
(function (root) {
'use strict';
const PAL = { k: '#101018', w: '#fcfcfc', s: '#fcc8a0', S: '#d08858', r: '#d82800', R: '#881400', y: '#f8b800', Y: '#ac7c00', g: '#38b028', G: '#0c5c0c', l: '#b8f818',
  b: '#3cbcfc', B: '#0058f8', n: '#1c2050', N: '#4450a0', p: '#9878f8', P: '#4428bc', o: '#e45c10', O: '#7c3c00', e: '#c4c4cc', E: '#7c7c8c', d: '#3c3c50', t: '#fca044', T: '#ac5c1c', m: '#f878f8', c: '#58f8d8', v: '#5c1c34' };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function ascii(rows) { const w = Math.max.apply(null, rows.map(r => r.length)), [c, x] = mk(w, rows.length); rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = PAL[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); } } }); return c; }
function flip(c) { const [f, x] = mk(c.width, c.height); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return f; }
const R = (x, col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
function ell(x, col, cx, cy, rx, ry) { x.fillStyle = col; for (let j = -ry; j <= ry; j++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01)))); x.fillRect(cx - hw, cy + j, hw * 2 + 1, 1); } }
function line(x, col, x0, y0, x1, y1) { x.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); }
let sd = 99; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
const S = {}, F = {};
function add(name, c) { S[name] = c; F[name] = flip(c); return c; }
const E16 = '................';

/* ---------- Герои: голова (16×12) + тело (16×12) ---------- */
const HEADS = {
  harry: ['....kk.kkk.k....', '...kkkkkkkkkk...', '..kkkkkkkkkkkk..', '.kkkkkkkkkkkkk..', '.kkkkkskksyskk..', '.kkkssssssssss..', '.kkseeeeseeees..', '.kkSewkesewkes..', '..kSeeeeseeees..', '..kSsssssssss...', '...SssssrrsS....', '....SSsssSS.....'],
  ron: ['....oooooo......', '..oooooooooo....', '.oooooooooooo...', '.ooooooooooooo..', '.ooooosoossooo..', '.oossssssssss...', '.oosswksswkss...', '.oOsswksswkss...', '..OsSsssssSss...', '..Osssssssss....', '...SsssrrsS.....', '....SSsssSS.....'],
  hermione: ['...OOOOOOOO.....', '.OOOTOOOOTOOO...', 'OOOOOOOOOOOOOO..', 'OOTOOOOOOOOOTOO.', 'OOOOOOsOOssOOOO.', 'OOOOssssssssOOO.', 'OTOsswksswkssOO.', 'OOOsswksswkssOO.', 'OOOSsssssssssO..', 'OTOOssssssssOO..', '.OOOSssrrssOOO..', '.OO.OSSsssSO.O..'],
};
const BODY = {
  idle: ['....ryryryr.....', '...nnnnrynnn....', '..nnnnnrynnnn...', '..nNnnnnrnnNn...', '..nNnnnnnnnNn...', '..sNnnnnnnnNs...', '...NnnnnnnnN....', '...nnnnnnnnn....', '...nnnnnnnnn....', '..nnnnnnnnnnn...', '...OO....OO.....', '...OOO...OOO....'],
  run1: ['....ryryryr.....', '...nnnnrynnn....', '..nnnnnrynnnn...', '.snNnnnnrnnNn...', '..nNnnnnnnnNns..', '...NnnnnnnnN....', '...NnnnnnnnN....', '...nnnnnnnnnn...', '..nnnnnnnnnnn...', '..nnnn...nnnn...', '.OOn......nOO...', '.OO........OOO..'],
  run2: ['....ryryryr.....', '...nnnnrynnn....', '..nnnnnrynnnn...', '..nNnnnnrnnNn...', '..sNnnnnnnnNs...', '...NnnnnnnnN....', '...NnnnnnnnN....', '...nnnnnnnnn....', '...nnnnnnnnn....', '....nnnnnnn.....', '....nOOOOn......', '.....OOOOO......'],
  jump: ['....ryryryr.....', '.s.nnnnrynnn.s..', '.nnnnnnrynnnnn..', '..nNnnnnrnnNn...', '...NnnnnnnnN....', '...NnnnnnnnN....', '..nnnnnnnnnnn...', '.nnnnnnnnnnnnn..', '.nnnnnn..nnnnn..', '.OOn......nOO...', '.OO.......OO....', E16],
  duck: ['...nryryryrn....', '..nnnnnnnnnnn...', '.snnnnnnnnnnns..', '.nnnnnnnnnnnnn..', '..OOO....OOO....', '..OOO....OOO....'],
  arms: ['ss...........ss.', 'nN...........Nn.', 'nN...........Nn.', 'nN...........Nn.', 'nN...........Nn.', 'nN...........Nn.', 'nN...........Nn.', '.n...........n..', '.n...........n..'],
};
function buildHeroes() {
  for (const h in HEADS) add('head_' + h, ascii(HEADS[h]));
  for (const b in BODY) { add('body_' + b, ascii(BODY[b])); if (b !== 'duck' && b !== 'arms') add('body_' + b + '_c', ascii(BODY[b].map(r => r.replace(/s/g, 'n')))); }
}

/* ---------- Предметы ---------- */
const SMALL = {
  crate: ['OOOOOOOOOOOOOOOO', 'OtttttttttttttTO', 'OtTTTTTTTTTTTTTO', 'OYYYYYYYYYYYYYYO', 'OtttttttttttttTO', 'OttttttyytttttTO', 'OtttttyYYyttttTO', 'OtttttyYYyttttTO', 'OTTTTTTyyTTTTTTO', 'OtttttttttttttTO', 'OtttttttttttttTO', 'OYYYYYYYYYYYYYYO', 'OtttttttttttttTO', 'OtTTTTTTTTTTTTTO', 'OTTTTTTTTTTTTTTO', 'OOOOOOOOOOOOOOOO'],
  heavy: ['...EEEEEEEEEE...', '..EeeeeeeeeeeE..', '..EEgglgggglEE..', '.EEEEEEEEEEEEE..', 'EEEeEEEEEEEEEEE.', 'EEeeEEEEEEEEEEEd', 'EEeEEEEEEEEEEEEd', 'EEEEEEEEEEEEEEdd', 'EEEEEEEEEEEEEEdd', 'dEEEEEEEEEEEEddd', '.dEEEEEEEEEEddd.', '..dddddddddddd..', '..dd........dd..', '.ddd........ddd.'],
  star0: ['...yy...', '...yy...', 'yyyyyyyy', '.yyyyyy.', '..yyyy..', '.yyyyyy.', '.yy..yy.', 'yy....yy'],
  star1: ['...ww...', '...yy...', 'yywyywyy', '.yywwyy.', '..ywwy..', '.yyyyyy.', '.yy..yy.', 'wy....yw'],
  heart: ['.rr..rr.', 'rrrrrrrr', 'rwrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'],
  heart0: ['.dd..dd.', 'dddddddd', 'dddddddd', 'dddddddd', '.dddddd.', '..dddd..', '...dd...', '........'],
  life: ['...pp...', '..ppp...', '..pPp...', '.pppPp..', '.pypyp..', 'pppppppp', '.PPPPPP.', '........'],
  cup: [E16, '..yyyyyyyyyyyy..', '.yYyyyyyyyyyyYy.', 'y.yywyyyyyyyy.y.', 'y.yywyyyyyyyy.y.', 'y.yyyyyyyyyyy.y.', '.yyyyyyyyyyyyy..', '...yyyyyyyyy....', '....yyyyyyy.....', '.....yyyyy......', '......yyy.......', '......yYy.......', '......yYy.......', '....yyyyyyy.....', '...YYYYYYYYY....', '...YYYYYYYYY....'],
  fire: ['..oo....', '.oyyo...', 'oyywyo..', 'oywwyo..', '.oyyo...', '..oo....', '........', '........'],
  seed: ['.lll....', 'lglll...', 'lllll...', 'lllgl...', '.lll....', '........', '........', '........'],
  letter: ['.wwww...', 'wkkkkw..', 'wkwwkw..', 'wkkkkw..', 'wkwwkw..', '.wwww...', '........', '........'],
  bubble: ['.lll....', 'lwlgl...', 'lllgl...', 'lgggl...', '.lll....', '........', '........', '........'],
  spark: ['..mm....', '.mwwm...', 'mwwwwm..', 'mwwwwm..', '.mwwm...', '..mm....', '........', '........'],
  slime: ['....gg......', '..gglggg....', '.gglllgggg..', 'gggglggggggg', 'gGggggggGggg', 'gggggggggggg', 'GgggGgggggGg', '.GGGGGGGGGG.'],
  flame: ['.....oo.....', '....oyo.....', '...oyyo.o...', '..oyyyooyo..', '..oywyyyyo..', '.oyywwyyyo..', '.oywwwwyyo..', 'oyywwwwwyyo.', 'oyywwwwwyyo.', 'oyyywwwyyyo.', '.oyyyyyyyo..', '..ooooooo...'],
  chip: ['tT.', 'TO.', '...'],
};

/* ---------- Враги (16×16, два кадра) ---------- */
const E6 = [E16, E16, E16, E16, E16, E16];
const EN = {
  armor0: ['......rr........', '.....rrr........', '....eeeeee......', '...eeEEEEee.....', '...eEkkkkEe.....', '...eEEEEEEe.....', '....eeeeee......', '..EeeeeeeeeE....', '.EEeewwweeeEE...', '.Ee.eeeeee.eE...', '.ee.eeEEee.ee...', '....eeeeee......', '....ee..ee......', '....ee..ee......', '...EEe..EEe.....', '...EEE..EEE.....'],
  armor1: ['......rr........', '.....rrr........', '....eeeeee......', '...eeEEEEee.....', '...eEkkkkEe.....', '...eEEEEEEe.....', '....eeeeee......', '..EeeeeeeeeE....', '.EEeewwweeeEE...', '.Ee.eeeeee.eE...', '.ee.eeEEee.ee...', '....eeeeee......', '....ee..ee......', '...ee....ee.....', '..EEe....EEe....', '..EEE....EEE....'],
  pumpkin0: [E16, E16, E16, E16, E16, '.......GG.......', '......GG........', '...ooooOooooo...', '..oooooOoooooo..', '.ooyyooOooyyooo.', '.oyyyyoOoyyyyoo.', '.ooooooOooooooo.', '.oyoyoyOyoyoyoo.', '.ooyyyyyyyyyooo.', '..ooyoyoyoyooo..', '...oooooooooo...'],
  toad0: E6.concat(['..gg......gg....', '.gwkg....gwkg...', '.ggggggggggggg..', 'gggggggggggggg..', 'gGgggggggggGgg..', 'gGGgllllllgGGg..', '.ggglllllllggg..', '..ggg.....ggg...', '.ggg.......ggg..', '.gg.........gg..']),
  toad1: [E16, E16, E16, E16, E16, '..gg......gg....', '.gwkg....gwkg...', '.ggggggggggggg..', 'gggggggggggggg..', 'gGgggggggggGgg..', '.GGgllllllgGG...', '..gglllllllgg...', '..gg.......gg...', '.gg.........gg..', 'gg...........gg.', 'g.............g.'],
  bat0: ['pp............pp', 'ppp..........ppp', 'pppp..P..P..pppp', 'pppppPPPPPPppppp', '.ppppPwPPwPpppp.', '..pppPPPPPPppp..', '...pp.PPPP.pp...', '......PwwP......', '.......PP.......', E16, E16, E16, E16, E16, E16, E16],
  bat1: [E16, '......P..P......', '..ppppPPPPpppp..', '.ppppPwPPwPpppp.', 'pppppPPPPPPppppp', 'ppp.ppPPPPpp.ppp', 'pp...pPwwPp...pp', 'p.....PPPP.....p', E16, E16, E16, E16, E16, E16, E16, E16],
  book0: [E16, E16, E16, 'RRRRRRR..RRRRRRR', 'RwwwwwwRRwwwwwwR', 'RwkkwwwwwwwwkkwR', 'RwkkwwwwwwwwkkwR', 'RwwwwwwwwwwwwwwR', 'RwEEEEwwwwEEEEwR', 'RRwwwwwwwwwwwwRR', '.RRRRRRwwRRRRRR.', '.......RR.......', E16, E16, E16, E16],
  book1: [E16, 'R..............R', 'RR............RR', 'RwR..........RwR', 'RwwRR......RRwwR', 'RwkkwRR..RRwkkwR', 'RwkkwwwRRwwwkkwR', 'RwwwwwwwwwwwwwwR', '.RRwwwwwwwwwwRR.', '...RRRwwwwRRR...', '......RRRR......', E16, E16, E16, E16, E16],
  ghost0: [E16, '....wwwwwww.....', '...wwwwwwwww....', '..wwwwwwwwwww...', '..wwkkwwwkkww...', '..wwkkwwwkkww...', '.wwwwwwwwwwwww..', '.wwwwwwkkwwwww..', '.wwwwwwkkwwwww..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.wwcwwwwcwwwww..', '.wwcwwwcwwwcww..', '.wc.cwc.cwc.cw..', E16, E16],
  ghost1: [E16, '....wwwwwww.....', '...wwwwwwwww....', '..wwwwwwwwwww...', '..wwkkwwwkkww...', '..wwkkwwwkkww...', '.wwwwwwwwwwwww..', '.wwwwwwkkwwwww..', '.wwwwwwkkwwwww..', '.wwwwwwwwwwwww..', '.wwwwwwwwwwwww..', '.wwwwcwwwwcwww..', '.wcwwwcwwwcwwc..', '.c.cwc.cwc.cw...', E16, E16],
  gargoyle0: ['.E..........E...', '.EE..EEEE..EE...', '.EEE.EeeE.EEE...', '.EEEEeeeeEEEE...', '.EEEerEErEEEE...', '..EEeeeeeeEE....', '...EeekkeeE.....', '..EEEeeeeEEE....', '.EEeEEeeEEeEE...', '.EeeeEEEEeeeE...', '.EeeeeEEeeeeE...', '..EeeeeeeeeE....', '..EEeeEEeeEE....', '..Eee.EE.eeE....', '.EEee.EE.eeEE...', '.EEEE.EE.EEEE...'],
  gargoyle1: ['.E..........E...', '.EE..EEEE..EE...', '.EEE.EeeE.EEE...', '.EEEEeeeeEEEE...', '.EEEeyEEyEEEE...', '..EEeeeeeeEE....', '...EeoyyoeE.....', '..EEEoyyoEEE....', '.EEeEEeeEEeEE...', '.EeeeEEEEeeeE...', '.EeeeeEEeeeeE...', '..EeeeeeeeeE....', '..EEeeEEeeEE....', '..Eee.EE.eeE....', '.EEee.EE.eeEE...', '.EEEE.EE.EEEE...'],
  plant0: [E16, '....rrrrrr......', '...rrwrrwrr.....', '..rrrrrrrrrr....', '..rwkwkwkwkr....', '..rkkkkkkkkr....', '..rwkwkwkwkr....', '...rrrrrrrr.....', '....rrrrrr......', '......GG........', '......GG...g....', '..g...GG..gg....', '..gg..GG.gg.....', '...ggGGGgg......', '....gGGGg.......', '.....GGGG.......'],
  plant1: ['....rrrrrr......', '...rrwrrwrr.....', '..rrrrrrrrrr....', '..rwkwkwkwkr....', '..rkkkkkkkkr....', '..rkkkllkkkr....', '..rkkkkkkkkr....', '..rwkwkwkwkr....', '...rrrrrrrr.....', '......GG........', '......GG...g....', '..g...GG..gg....', '..gg..GG.gg.....', '...ggGGGgg......', '....gGGGg.......', '.....GGGG.......'],
  spider0: ['......ee........', '...p..ee..p.....', '..p.pppppp.p....', '.p.pppppppp.p...', '.p.pprpprpp.p...', 'p..pppppppp..p..', 'p.pppPppPppp.p..', '..p.pppppp.p....', '.p...pkkp...p...', '.p..........p...', E16, E16, E16, E16, E16, E16],
  spider1: ['......ee........', '......ee........', '.pp.pppppp.pp...', 'p..pppppppp..p..', 'p..pprpprpp..p..', '.p.pppppppp.p...', '..ppppPppPpp....', '.p..pppppp..p...', 'p....pkkp....p..', E16, E16, E16, E16, E16, E16, E16],
  mini0: [E16, E16, E16, E16, E16, E16, E16, E16, '..p......p......', '.p.pppppp.p.....', 'p.pprpprpp.p....', '..pppppppp......', '.pppppppppp.....', 'p.p.pppp.p.p....', 'p..p....p..p....', '...p....p.......'],
  mini1: [E16, E16, E16, E16, E16, E16, E16, E16, E16, '.pppppppppp.....', 'p.pprpprpp.p....', 'p.pppppppp.p....', '.pppppppppp.....', '..p.pppp.p......', '.p..p..p..p.....', '.p........p.....'],
};

/* ---------- Эффекты, дверь, фонарь ---------- */
function buildMisc() {
  for (const k in SMALL) add(k, ascii(SMALL[k]));
  for (const k in EN) add(k, ascii(EN[k]));
  add('pumpkin1', flip(S.pumpkin0));
  for (let i = 0; i < 3; i++) { const [c, x] = mk(16, 16), r = 3 + i * 2; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i; ell(x, i < 2 ? '#fcfcfc' : '#c4c4cc', Math.round(8 + Math.cos(a) * r), Math.round(8 + Math.sin(a) * r), 3 - i, 3 - i); } add('poof' + i, c); }
  { const [c, x] = mk(8, 8); R(x, '#fcfcfc', 3, 0, 2, 8); R(x, '#fcfcfc', 0, 3, 8, 2); R(x, '#f8b800', 3, 3, 2, 2); add('fxspark', c); }
  { const [c, x] = mk(16, 32); R(x, '#7c3c00', 0, 4, 16, 28); ell(x, '#7c3c00', 7, 7, 8, 7); R(x, '#ac5c1c', 2, 6, 12, 26); ell(x, '#ac5c1c', 7, 8, 6, 5); R(x, '#7c3c00', 7, 4, 2, 28); R(x, '#f8b800', 2, 12, 12, 1); R(x, '#f8b800', 2, 24, 12, 1); R(x, '#f8b800', 10, 18, 2, 2); R(x, '#101018', 0, 31, 16, 1); add('door', c); }
  for (const on of [0, 1]) { const [c, x] = mk(16, 32); R(x, '#3c3c50', 7, 12, 2, 20); R(x, '#3c3c50', 4, 30, 8, 2); R(x, '#7c7c8c', 4, 2, 8, 2); R(x, '#3c3c50', 3, 4, 10, 9); R(x, on ? '#f8b800' : '#1c2050', 5, 5, 6, 7); if (on) { R(x, '#fcfcfc', 7, 7, 2, 3); } R(x, '#7c7c8c', 6, 0, 4, 2); add('lamp' + on, c); }
}

/* ---------- Боссы ---------- */
function buildBosses() {
  for (const sq of [0, 1]) { const [c, x] = mk(32, 32), cy = sq ? 21 : 18, ry = sq ? 10 : 13, rx = sq ? 15 : 14;
    R(x, '#0c5c0c', 15, cy - ry - 4, 3, 5); R(x, '#38b028', 17, cy - ry - 5, 4, 2);
    ell(x, '#7c3c00', 16, cy, rx, ry); ell(x, '#e45c10', 16, cy, rx - 1, ry - 1); ell(x, '#fca044', 12, cy - 3, rx - 6, ry - 5);
    for (const dx of [-8, 0, 8]) for (let j = -ry + 2; j < ry - 1; j++) R(x, '#ac5c1c', 16 + dx + Math.round(Math.abs(j) / ry * (dx ? sign(dx) * 2 : 0)), cy + j, 1, 1);
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) R(x, '#f8b800', 16 + s * 6 - j + (s < 0 ? 0 : 0), cy - 5 + j, j * 2 + 1, 1);
    for (const s of [-1, 1]) R(x, '#101018', 16 + s * 6 - 1, cy - 2, 3, 2);
    R(x, '#f8b800', 6, cy + 4, 21, 4); for (let i = 0; i < 7; i++) { R(x, '#e45c10', 6 + i * 3 + 1, cy + 4, 1, 2); R(x, '#e45c10', 6 + i * 3 + 2, cy + 6, 1, 2); }
    add('b_pumpkin' + sq, c); }
  for (const f of [0, 1]) { const [c, x] = mk(32, 24), lift = f * 3;
    R(x, '#881400', 0, 3 - lift + 3, 15, 18); R(x, '#881400', 17, 3 - lift + 3, 15, 18); R(x, '#5c1c34', 14, 8, 4, 16);
    R(x, '#fcfcfc', 2, 5 - lift + 3, 12, 14); R(x, '#fcfcfc', 18, 5 - lift + 3, 12, 14); R(x, '#c4c4cc', 2, 17 - lift + 3, 12, 2); R(x, '#c4c4cc', 18, 17 - lift + 3, 12, 2);
    for (const ox of [4, 20]) { R(x, '#101018', ox, 8 - lift + 3, 8, 5); R(x, '#f8b800', ox + 1, 9 - lift + 3, 6, 3); R(x, '#d82800', ox + 3, 9 - lift + 3, 2, 3); line(x, '#101018', ox, 6 - lift + 3 + (ox < 16 ? 0 : 2), ox + 7, 6 - lift + 3 + (ox < 16 ? 2 : 0)); }
    for (let i = 0; i < 5; i++) R(x, '#fcfcfc', 9 + i * 3, 21, 2, 3); R(x, '#f8b800', 0, 6 - lift, 2, 2); R(x, '#f8b800', 30, 6 - lift, 2, 2);
    add('b_grimoire' + f, c); }
  for (const f of [0, 1]) { const [c, x] = mk(32, 32);
    ell(x, '#101018', 16, 20, 15, 11); ell(x, '#3c3c50', 16, 20, 14, 10); ell(x, '#7c7c8c', 10, 17, 4, 5); R(x, '#101018', 1, 9, 30, 4); R(x, '#7c7c8c', 2, 9, 28, 2);
    ell(x, '#38b028', 16, 8, 12, 4 + f); ell(x, '#b8f818', 12 + f * 4, 6, 3, 2); R(x, '#38b028', 4 + f * 2, 11, 3, 5 + f * 2); R(x, '#38b028', 24 - f * 3, 11, 3, 4 + (1 - f) * 3);
    for (const ox of [10, 19]) { R(x, '#fcfcfc', ox, 5, 4, 4); R(x, '#101018', ox + 1 + f, 6, 2, 2); }
    R(x, '#101018', 5, 29, 5, 3); R(x, '#101018', 22, 29, 5, 3);
    add('b_cauldron' + f, c); }
  for (const f of [0, 1]) { const [c, x] = mk(32, 24);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const bx = 16 + s * 6, by = 10 + k * 2, kx = 16 + s * (11 + k), ky = 4 + k * 4 - (f ? (k % 2 ? 2 : -1) : 0), fx = 16 + s * (15 - (k === 3 ? 3 : 0)), fy = 14 + k * 3 + (f ? (k % 2 ? -2 : 1) : 0); line(x, '#4428bc', bx, by, kx, ky); line(x, '#4428bc', kx, ky, fx, Math.min(23, fy)); }
    ell(x, '#101018', 16, 11, 10, 8); ell(x, '#4428bc', 16, 11, 9, 7); ell(x, '#9878f8', 13, 8, 4, 3); R(x, '#f8b800', 14, 12, 4, 1); R(x, '#f8b800', 15, 14, 2, 3);
    ell(x, '#4428bc', 16, 19, 5, 4); for (const ox of [12, 15, 17, 20]) R(x, '#d82800', ox, 18 + (ox % 2), 1, 2); R(x, '#fcfcfc', 14, 22, 1, 2); R(x, '#fcfcfc', 17, 22, 1, 2);
    add('b_spiderq' + f, c); }
  for (const f of [0, 1]) { const [c, x] = mk(24, 32);
    for (let j = 0; j < 11; j++) R(x, '#4428bc', 12 - Math.floor(j / 2) - 1 + (j < 4 ? 1 : 0), j, j + 1, 1); R(x, '#f8b800', 6, 9, 13, 1); R(x, '#4428bc', 3, 10, 18, 2);
    for (let j = 0; j < 14; j++) { const hw = 6 + Math.floor(j * 0.45); R(x, '#5c1c34', 12 - hw, 18 + j, hw * 2, 1); R(x, '#9878f8', 12 - hw, 18 + j, 1, 1); R(x, '#4428bc', 12 + hw - 2, 18 + j, 2, 1); }
    R(x, '#f8b800', 1, 30, 22, 1);
    R(x, '#b8d8a0', 8, 12, 9, 7); R(x, '#f8b800', 9, 14, 2, 2); R(x, '#f8b800', 14, 14, 2, 2); R(x, '#101018', 10, 14, 1, 1); R(x, '#101018', 15, 14, 1, 1); R(x, '#101018', 8, 13, 3, 1); R(x, '#101018', 14, 13, 3, 1);
    for (let j = 0; j < 10; j++) { const hw = 5 - Math.floor(j / 2); R(x, '#fcfcfc', 12 - hw, 18 + j, hw * 2 + 1, 1); } R(x, '#c4c4cc', 12, 19, 1, 8);
    if (f) { for (const s of [-1, 1]) { line(x, '#5c1c34', 12 + s * 6, 20, 12 + s * 11, 13); line(x, '#5c1c34', 12 + s * 6, 21, 12 + s * 11, 14); R(x, '#b8d8a0', 12 + s * 11 - (s > 0 ? 0 : 1), 11, 2, 2); } R(x, '#f878f8', 22, 8, 2, 2); R(x, '#fcfcfc', 0, 8, 2, 2); }
    else { for (const s of [-1, 1]) { R(x, '#5c1c34', 12 + s * 8 - 1, 20, 3, 7); R(x, '#b8d8a0', 12 + s * 8 - 1, 27, 2, 2); } }
    add('b_morok' + f, c); }
}
const sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;

/* ---------- Плитки и фоны пяти мест ---------- */
const TH = {};
function brick(x, base, mortar, hi, ox, oy) { R(x, base, ox, oy, 16, 16); R(x, mortar, ox, oy + 7, 16, 1); R(x, mortar, ox, oy + 15, 16, 1); R(x, mortar, ox + 7, oy, 1, 7); R(x, mortar, ox + 15, oy + 8, 1, 7); R(x, mortar, ox + 3, oy + 8, 1, 7); R(x, hi, ox, oy, 7, 1); R(x, hi, ox + 8, oy, 7, 1); R(x, hi, ox + 4, oy + 8, 11, 1); }
function spikes(col, dark) { const [c, x] = mk(16, 16); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const hw = Math.floor(j / 4); R(x, j < 2 ? '#fcfcfc' : col, i * 4 + 1 - hw + (hw ? 0 : 0), 8 + j, 1 + hw * 2 + (j > 5 ? 1 : 0), 1); } R(x, dark, 0, 15, 16, 1); return c; }
function plat(top, body, under) { const out = {}; for (const part of ['L', 'M', 'R']) { const [c, x] = mk(16, 16); R(x, body, 0, 0, 16, 6); R(x, top, 0, 0, 16, 2); R(x, under, 0, 5, 16, 1); if (part === 'L') { R(x, under, 0, 0, 1, 6); x.clearRect(0, 4, 2, 2); } if (part === 'R') { R(x, under, 15, 0, 1, 6); x.clearRect(14, 4, 2, 2); } if (part === 'M') R(x, under, 7, 6, 2, 3); out[part] = c; } return out; }
function speckle(x, cols, n, w, h) { for (let i = 0; i < n; i++) R(x, cols[Math.floor(rnd() * cols.length)], Math.floor(rnd() * w), Math.floor(rnd() * h), 1 + Math.floor(rnd() * 2), 1); }
function buildThemes() {
  /* двор */
  { sd = 11; const [top, a] = mk(16, 16), [fill, b] = mk(16, 16), [blk, c] = mk(16, 16);
    R(a, '#6c5040', 0, 0, 16, 16); speckle(a, ['#40302c', '#7c5c48'], 14, 16, 16); R(a, '#38b028', 0, 0, 16, 4); R(a, '#0c5c0c', 0, 4, 16, 1); for (let i = 0; i < 16; i += 3) { R(a, '#b8f818', i, 0, 1, 1); R(a, '#0c5c0c', i + 1, 5, 1, 1); }
    R(b, '#5c4438', 0, 0, 16, 16); speckle(b, ['#40302c', '#7c5c48'], 18, 16, 16);
    brick(c, '#8c8c9c', '#50506c', '#c4c4cc', 0, 0);
    const [bg, g] = mk(256, 224); const bands = [[0, '#181848'], [56, '#282868'], [96, '#483888'], [128, '#784890'], [150, '#b86080'], [164, '#e89868']]; bands.forEach(([y, col], i) => R(g, col, 0, y, 256, (bands[i + 1] ? bands[i + 1][0] : 180) - y));
    sd = 5; for (let i = 0; i < 46; i++) R(g, rnd() < 0.3 ? '#f8b800' : '#fcfcfc', Math.floor(rnd() * 256), Math.floor(rnd() * 110), 1, 1);
    ell(g, '#fcfcd8', 208, 38, 13, 13); ell(g, '#d8d8a8', 204, 34, 3, 3); ell(g, '#d8d8a8', 213, 43, 2, 2);
    const K = '#101030'; R(g, K, 44, 120, 96, 60); for (const [tx, tw, th] of [[36, 16, 86], [72, 22, 110], [112, 14, 78], [134, 18, 96]]) { R(g, K, tx, 180 - th, tw, th); for (let j = 0; j < tw / 2 + 4; j++) R(g, K, tx + tw / 2 - j / 2 - 1, 180 - th - tw / 2 - 4 + j, j + 2, 1); for (let wy = 180 - th + 8; wy < 170; wy += 18) R(g, '#f8b800', tx + Math.floor(tw / 2) - 1, wy, 2, 4); }
    for (let wx = 50; wx < 136; wx += 12) R(g, '#f8b800', wx, 140 + (wx % 24 ? 0 : 14), 2, 3);
    for (let i = 0; i < 256; i++) { const h = Math.round(10 + 7 * Math.sin(i / 256 * 6.283 * 2) + 4 * Math.sin(i / 256 * 6.283 * 5 + 1)); R(g, '#142030', i, 180 - h, 1, 44 + h); }
    R(g, '#0c1420', 0, 200, 256, 24);
    TH.yard = { top, fill, block: blk, plat: plat('#c4c4cc', '#8c8c9c', '#50506c'), hazard: spikes('#c4c4cc', '#50506c'), bg, deco: ['d_bush', 'd_lamp', 'd_tuft'] }; }
  /* библиотека */
  { sd = 21; const [top, a] = mk(16, 16), [fill, b] = mk(16, 16), [blk, c] = mk(16, 16);
    R(a, '#a05020', 0, 0, 16, 16); R(a, '#fca044', 0, 0, 16, 2); R(a, '#7c3c00', 0, 7, 16, 1); R(a, '#7c3c00', 0, 15, 16, 1); R(a, '#7c3c00', 5, 2, 1, 5); R(a, '#7c3c00', 12, 8, 1, 7);
    R(b, '#6c3410', 0, 0, 16, 16); R(b, '#4c2408', 0, 0, 1, 16); R(b, '#4c2408', 8, 0, 1, 16); R(b, '#8c4818', 1, 0, 1, 16); R(b, '#8c4818', 9, 0, 1, 16);
    const cols = ['#d82800', '#38b028', '#0058f8', '#f8b800']; for (let r = 0; r < 4; r++) { R(c, cols[r], 0, r * 4, 16, 4); R(c, '#101018', 0, r * 4 + 3, 16, 1); R(c, '#fcfcfc', 2 + r * 2, r * 4 + 1, 3, 1); R(c, '#101018', 0, r * 4, 1, 4); R(c, '#101018', 15, r * 4, 1, 4); }
    const [bg, g] = mk(256, 224); R(g, '#3c2414', 0, 0, 256, 224); const bc = ['#6c2828', '#285838', '#28386c', '#6c5c28', '#4c2c5c', '#6c3c1c', '#385058'];
    for (let sy = 18; sy < 200; sy += 34) { R(g, '#5c3410', 0, sy + 28, 256, 4); R(g, '#281808', 0, sy + 32, 256, 2); for (let bx = 2; bx < 254;) { const bw = 3 + Math.floor(rnd() * 4), bh = 14 + Math.floor(rnd() * 12); if (rnd() < 0.9) { R(g, bc[Math.floor(rnd() * bc.length)], bx, sy + 28 - bh, bw, bh); R(g, '#281808', bx + bw - 1, sy + 28 - bh, 1, bh); } bx += bw; } }
    for (const wx of [100]) { R(g, '#5c3410', wx - 4, 36, 64, 120); ell(g, '#5c3410', wx + 27, 40, 32, 22); R(g, '#283c7c', wx, 40, 56, 112); ell(g, '#283c7c', wx + 27, 42, 28, 18); ell(g, '#5068b0', wx + 34, 52, 8, 8); R(g, '#5c3410', wx + 26, 22, 3, 130); R(g, '#5c3410', wx, 90, 56, 3); }
    for (const px of [0, 80, 176]) R(g, '#281808', px, 0, 6, 224);
    R(g, '#201008', 0, 204, 256, 20); R(g, 'rgba(16,8,4,.38)', 0, 0, 256, 224);
    TH.library = { top, fill, block: blk, plat: plat('#fca044', '#a05020', '#5c2c08'), hazard: spikes('#3cbcfc', '#0058f8'), bg, deco: ['d_books', 'd_candle', 'd_globe'] }; }
  /* подземелья */
  { sd = 31; const [top, a] = mk(16, 16), [fill, b] = mk(16, 16), [blk, c] = mk(16, 16);
    brick(a, '#5c6c8c', '#2c3450', '#8c9cbc', 0, 0); R(a, '#8c9cbc', 0, 0, 16, 2); R(a, '#38b028', 2, 0, 3, 1); R(a, '#38b028', 10, 0, 4, 1); R(a, '#38b028', 11, 1, 1, 2);
    brick(b, '#3c4868', '#1c2238', '#4c5878', 0, 0); brick(c, '#4c5878', '#101018', '#7c7c8c', 0, 0); R(c, '#7c7c8c', 0, 3, 16, 1); R(c, '#7c7c8c', 0, 11, 16, 1);
    const [bg, g] = mk(256, 224); R(g, '#242c44', 0, 0, 256, 224); for (let y = 0; y < 224; y += 16) for (let bx = (y / 16 % 2) * 16 - 16; bx < 256; bx += 32) { R(g, '#1c2238', bx, y, 32, 1); R(g, '#1c2238', bx, y, 1, 16); R(g, '#2c3650', bx + 1, y + 1, 30, 1); }
    for (const ax of [64, 192]) { ell(g, '#141828', ax, 110, 30, 34); R(g, '#141828', ax - 30, 110, 61, 80); for (let i = -24; i <= 24; i += 8) R(g, '#3c4868', ax + i, 84, 2, 106); R(g, '#3c4868', ax - 30, 130, 61, 2); }
    for (const tx of [22, 128, 234]) { R(g, '#7c7c8c', tx - 1, 96, 3, 10); R(g, '#3c3c50', tx - 3, 92, 7, 4); ell(g, '#38b028', tx, 86, 3, 5); ell(g, '#b8f818', tx, 88, 1, 3); }
    for (const cx of [100, 160]) for (let y = 0; y < 60; y += 4) R(g, '#3c4868', cx + (y / 4 % 2), y, 2, 3);
    R(g, '#101420', 0, 200, 256, 24);
    const [hz, h] = mk(16, 16); R(h, '#38b028', 0, 10, 16, 6); R(h, '#0c5c0c', 0, 15, 16, 1); for (const [bx, by] of [[2, 8], [7, 6], [12, 9]]) { ell(h, '#38b028', bx, by + 2, 2, 2); R(h, '#b8f818', bx - 1, by + 1, 1, 1); } R(h, '#b8f818', 0, 10, 16, 1);
    TH.dungeon = { top, fill, block: blk, plat: plat('#c4c4cc', '#7c7c8c', '#3c3c50'), hazard: hz, bg, deco: ['d_bones', 'd_barrel', 'd_shroom'] }; }
  /* лес */
  { sd = 41; const [top, a] = mk(16, 16), [fill, b] = mk(16, 16), [blk, c] = mk(16, 16);
    R(a, '#5c3c28', 0, 0, 16, 16); speckle(a, ['#40281c', '#7c5438'], 14, 16, 16); R(a, '#1c8048', 0, 0, 16, 4); R(a, '#0c4c2c', 0, 4, 16, 1); for (let i = 1; i < 16; i += 4) { R(a, '#58d878', i, 0, 1, 1); R(a, '#0c4c2c', i + 2, 5, 1, 2); }
    R(b, '#40281c', 0, 0, 16, 16); speckle(b, ['#2c1c14', '#5c3c28'], 16, 16, 16); line(b, '#2c1c14', 2, 0, 8, 15); line(b, '#2c1c14', 12, 3, 9, 15);
    R(c, '#7c4c28', 0, 0, 16, 16); R(c, '#40281c', 0, 0, 16, 1); R(c, '#40281c', 0, 15, 16, 1); R(c, '#40281c', 0, 0, 1, 16); R(c, '#40281c', 15, 0, 1, 16); ell(c, '#ac7040', 8, 8, 5, 5); ell(c, '#7c4c28', 8, 8, 3, 3); ell(c, '#ac7040', 8, 8, 1, 1);
    const [bg, g] = mk(256, 224); const bands = [[0, '#0c2430'], [70, '#103038'], [120, '#143c40'], [160, '#1c4c48']]; bands.forEach(([y, col], i) => R(g, col, 0, y, 256, (bands[i + 1] ? bands[i + 1][0] : 224) - y));
    ell(g, '#1c4850', 190, 46, 26, 26); ell(g, '#2c6c64', 190, 46, 14, 14); ell(g, '#c8f0d8', 190, 46, 8, 8);
    for (const [tx, tw] of [[10, 14], [58, 22], [100, 10], [150, 18], [214, 24]]) { R(g, '#0c2c2c', tx, 20, tw, 190); ell(g, '#103830', tx + tw / 2, 24, tw + 12, 20); ell(g, '#0c2c2c', tx + tw / 2 - 8, 34, tw, 12); line(g, '#0c2c2c', tx + tw, 90, tx + tw + 14, 76); }
    for (const [tx, tw] of [[34, 16], [124, 20], [180, 12]]) { R(g, '#082020', tx, 0, tw, 224); line(g, '#082020', tx, 120, tx - 12, 104); R(g, '#0c2c2c', tx + 2, 0, 2, 224); }
    for (let i = 0; i < 256; i += 2) { R(g, '#2c5c58', i, 168 + Math.round(3 * Math.sin(i / 256 * 6.283 * 3)), 2, 1); R(g, '#2c5c58', i + 1, 176 + Math.round(2 * Math.sin(i / 256 * 6.283 * 4 + 2)), 1, 1); }
    for (const [ex, ey] of [[70, 130], [160, 100], [236, 144]]) { R(g, '#f8b800', ex, ey, 2, 1); R(g, '#f8b800', ex + 4, ey, 2, 1); }
    R(g, '#06181c', 0, 196, 256, 28);
    const [hz, h] = mk(16, 16); for (let i = 0; i < 5; i++) { line(h, '#0c4c2c', i * 3 + 1, 15, i * 3 + (i % 2 ? 3 : 0), 7 + (i % 3)); line(h, '#1c8048', i * 3 + 2, 15, i * 3 + 2, 9 + (i % 2) * 2); R(h, '#b8f818', i * 3 + (i % 2 ? 3 : 0), 7 + (i % 3), 1, 1); }
    TH.forest = { top, fill, block: blk, plat: plat('#58d878', '#7c4c28', '#40281c'), hazard: hz, bg, deco: ['d_shroom', 'd_fern', 'd_tuft'] }; }
  /* галерея */
  { sd = 51; const [top, a] = mk(16, 16), [fill, b] = mk(16, 16), [blk, c] = mk(16, 16);
    R(a, '#e0d8d0', 0, 0, 16, 16); R(a, '#a8a0b0', 0, 2, 8, 7); R(a, '#a8a0b0', 8, 9, 8, 7); R(a, '#f8b800', 0, 0, 16, 2); R(a, '#ac7c00', 0, 2, 16, 1);
    R(b, '#70687c', 0, 0, 16, 16); R(b, '#585068', 0, 0, 8, 8); R(b, '#585068', 8, 8, 8, 8);
    R(c, '#c8a040', 0, 0, 16, 16); R(c, '#7c5c10', 0, 0, 16, 1); R(c, '#7c5c10', 0, 15, 16, 1); R(c, '#7c5c10', 0, 0, 1, 16); R(c, '#7c5c10', 15, 0, 1, 16); R(c, '#f8e088', 2, 2, 12, 1); R(c, '#f8e088', 2, 2, 1, 12); R(c, '#5c1c34', 4, 4, 8, 8); R(c, '#881400', 5, 5, 6, 6);
    const [bg, g] = mk(256, 224); R(g, '#4c1830', 0, 0, 256, 224); for (let i = 0; i < 256; i += 16) { R(g, '#5c2038', i, 0, 6, 150); R(g, '#641c3c', i + 2, 0, 1, 150); } for (let y = 12; y < 150; y += 24) for (let i = 11; i < 256; i += 16) R(g, '#7c3048', i, y + (i % 32 ? 0 : 12), 2, 2);
    R(g, '#3c2414', 0, 150, 256, 74); R(g, '#c8a040', 0, 150, 256, 2); for (let i = 4; i < 256; i += 32) { R(g, '#281808', i, 160, 24, 34); R(g, '#4c2c18', i + 1, 161, 22, 1); }
    const pc = ['#283048', '#1c3c2c', '#3c2848', '#48301c'], fc = ['#fcc8a0', '#d08858', '#b8d8a0', '#fcc8a0'];
    [[14, 30, 44, 56], [86, 50, 36, 44], [150, 24, 54, 70], [222, 54, 26, 34]].forEach(([fx, fy, fw, fh], i) => { R(g, '#7c5c10', fx - 3, fy - 3, fw + 6, fh + 6); R(g, '#c8a040', fx - 2, fy - 2, fw + 4, fh + 4); R(g, '#f8e088', fx - 2, fy - 2, fw + 4, 1); R(g, pc[i], fx, fy, fw, fh); ell(g, ['#5c1c34', '#1c2050', '#0c5c0c', '#4428bc'][i], fx + fw / 2, fy + fh - 6, fw / 3, fh / 3); ell(g, fc[i], fx + fw / 2, fy + fh / 2 - 4, Math.max(3, fw / 7), Math.max(4, fh / 8)); });
    R(g, '#1c1008', 0, 204, 256, 20);
    TH.gallery = { top, fill, block: blk, plat: plat('#d82800', '#c8a040', '#7c5c10'), hazard: spikes('#c4c4cc', '#3c3c50'), bg, deco: ['d_vase', 'd_candle', 'd_rope'] }; }
}
const DECO = {
  d_bush: ['....gggg........', '..gggGgggg......', '.ggGgggGggg.....', 'gggggGgggGgg....', 'gGggggggggggg...', 'ggggGgggGgggg...'],
  d_lamp: ['..EEE...', '.EyyyE..', '.EywyE..', '.EyyyE..', '..EEE...', '...d....', '...d....', '...d....', '...d....', '...d....', '...d....', '..ddd...'],
  d_tuft: ['.g...g..', 'g.g.g.g.', '.ggggg..'],
  d_books: ['..RRRRRR....', '..RwwwwR....', '.BBBBBBBB...', '.BwwwwwwB...', 'GGGGGGGGGG..', 'GwwwwwwwwG..'],
  d_candle: ['...y....', '..yoy...', '...y....', '..www...', '..www...', '..www...', '..www...', '.YYYYY..', '...Y....', '...Y....', '..YYY...'],
  d_globe: ['...bbb..', '..bgbbb.', '.bggbbgb', '.bbgbbbb', '..bbgbb.', '...bbb..', '....O...', '..OOOOO.'],
  d_bones: ['w....w......', '.wwww..ww...', 'w....wwwww..', '......w.w...'],
  d_barrel: ['.TTTTTT.', 'TtttttTT', 'EEEEEEEE', 'TtttttTT', 'TtttttTT', 'TtttttTT', 'EEEEEEEE', 'TtttttTT', '.TTTTTT.'],
  d_shroom: ['..rrrr..', '.rwrrwr.', 'rrrrrrrr', '...ww...', '...ww...', '..www...'],
  d_fern: ['g...g...g...', '.g..g..g....', '..g.g.g.....', '.G.ggg.G....', '..GgggG.....', '...GgG......'],
  d_vase: ['..bbbb..', '...bb...', '..bwbb..', '.bwbbbb.', '.bbbbbb.', '.bbbbbb.', '..bbbb..', '.YYYYYY.', '.YYYYYY.', 'YYYYYYYY'],
  d_rope: ['YY....................YY', 'Yy.rr..............rr.yY', 'YY...rrr........rrr...YY', '.Y......rrrrrrrr......Y.', '.Y....................Y.', '.Y....................Y.', '.Y....................Y.', 'YYY..................YYY'],
};

/* ---------- Шрифт ---------- */
const fontCache = {};
function fontAtlas(col) {
  if (fontCache[col]) return fontCache[col];
  const chars = Object.keys(root.FONT8), [c, x] = mk(chars.length * 8, 8), idx = {}; x.fillStyle = col;
  chars.forEach((ch, i) => { idx[ch] = i; const hex = root.FONT8[ch]; for (let r = 0; r < 8; r++) { const v = parseInt(hex.substr(r * 2, 2), 16); for (let k = 0; k < 8; k++) if (v & (0x80 >> k)) x.fillRect(i * 8 + k, r, 1, 1); } });
  return (fontCache[col] = { c, idx });
}
function text(ctx, str, x, y, col, shadow) {
  str = String(str).toUpperCase(); if (shadow) text(ctx, str, x + 1, y + 1, shadow);
  const A = fontAtlas(col || '#fcfcfc'); let cx = x;
  for (const ch of str) { const i = A.idx[ch]; if (i !== undefined && ch !== ' ') ctx.drawImage(A.c, i * 8, 0, 8, 8, cx, y, 8, 8); cx += 8; }
}
const textW = s => String(s).length * 8;

function build() { buildHeroes(); buildMisc(); buildBosses(); buildThemes(); for (const k in DECO) add(k, ascii(DECO[k])); }
root.ART = { S, F, TH, PAL, build, text, textW, mk, R, ell, line, ascii, flip };
})(typeof globalThis !== 'undefined' ? globalThis : window);
