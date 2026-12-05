/* Герои, враги и боссы: фигуры собраны из объёмных частей, позы задаются положением рук, ног и головы. */
(function (root) {
'use strict';
const A = root.ART, { Pix, C, ramp, mix, reg, add, flip } = A;
const EYE = { harry: '#1c6c44', ron: '#2444a0', hermione: '#5c2c10' };
const TAILS = { down2: [[-2, 5], [-2, 11]], down3: [[-4, 5], [-6, 10]], back3: [[-6, 0], [-12, -3]], back4: [[-6, 3], [-11, 6]], down: [[-3, 5], [-4, 11]], back: [[-6, 1], [-12, 3]], back2: [[-6, 2], [-12, 0]], up: [[-5, -5], [-7, -11]], flat: [[-7, -1], [-13, -2]] };

const dark = '#1c1430', HB = { harry: A.ramp('#24223a', '#04040c', '#7078b0'), ron: C.ginger, hermione: A.ramp('#7a4420', '#200c08', '#e0a868') }; const hairOf = ch => HB[ch];
function face(p, ch, cx, cy, ex) {
  const e1 = [cx + 0.5, cy + 2.6], e2 = [cx + 6.6, cy + 2.6], hc = hairOf(ch);
  p.inside(q => { q.ball(cx - 2.2, cy + 6.2, 1.9, 1.2, null, { flat: '#f29c8c', a: 0.75 }); q.ball(cx + 9, cy + 6.2, 1.7, 1.2, null, { flat: '#f29c8c', a: 0.75 }); });
  for (const [x, y] of [e1, e2]) {
    if (ex === 'blink') { p.seg(x - 2, y + 0.6, x + 2, y + 0.6, dark, 1.2); p.seg(x - 2, y - 0.6, x + 2, y - 0.6, C.skin[1], 1); }
    else if (ex === 'hurt') { const s = x < cx + 3 ? 1 : -1; p.seg(x - 2 * s, y - 2, x + 1.5 * s, y, dark, 1.3); p.seg(x + 1.5 * s, y, x - 2 * s, y + 2, dark, 1.3); }
    else if (ex === 'happy') { p.seg(x - 2.2, y + 0.8, x, y - 1.6, dark, 1.3); p.seg(x, y - 1.6, x + 2.2, y + 0.8, dark, 1.3); }
    else { p.ball(x, y, 2.4, 3, null, { flat: '#ffffff' }); p.ball(x + 0.7, y + 0.4, 1.5, 2.1, null, { flat: EYE[ch] }); p.ball(x + 0.8, y + 0.7, 0.9, 1.3, null, { flat: dark }); p.dot(x - 0.4, y - 1, '#ffffff'); if (ch !== 'harry') p.seg(x - 2.2, y - 2.9, x + 2.2, y - 2.9, dark, 1); }
  }
  if (ex !== 'happy') { const up = ex === 'hurt' ? 1.2 : 0; p.seg(e1[0] - 2, e1[1] - 5.2 - up, e1[0] + 1.6, e1[1] - 5.6 + up, hc[1], 1.1); p.seg(e2[0] - 1.6, e2[1] - 5.6 + up, e2[0] + 2, e2[1] - 5.2 - up, hc[1], 1.1); }
  p.dot(cx + 4.4, cy + 5.2, C.skin[1]);
  if (ex === 'hurt') { p.ball(cx + 3.8, cy + 8, 1.9, 1.6, null, { flat: '#5c1428' }); p.dot(cx + 3.6, cy + 8.6, '#e8605c'); }
  else if (ex === 'happy') { p.ball(cx + 3.8, cy + 7.6, 3, 2.2, null, { flat: '#6c1830', cut: (x, y) => y < cy + 7 }); p.rect(cx + 1.6, cy + 7, 5, 1, '#ffffff'); p.dot(cx + 3.6, cy + 8.6, '#f0706c'); }
  else { p.seg(cx + 2.2, cy + 7.6, cx + 5.4, cy + 7.6, '#a43c40', 1); p.dot(cx + 1.4, cy + 7, '#a43c40'); p.dot(cx + 6.2, cy + 7, '#a43c40'); }
  if (ch === 'harry') { const g = ex === 'hurt' || ex === 'happy' || ex === 'blink' ? '#4a4c7c' : '#2a2a4c'; p.ring(e1[0], e1[1], 3.9, g, 0.56); p.ring(e2[0], e2[1], 3.9, g, 0.56); p.seg(e1[0] + 3.4, e1[1] - 0.6, e2[0] - 3.4, e2[1] - 0.6, g, 1); p.seg(e1[0] - 3.6, e1[1] - 0.6, cx - 8, cy + 1.6, g, 1); p.dot(e1[0] - 1.6, e1[1] - 2.2, '#ffffff'); p.dot(e2[0] - 1.6, e2[1] - 2.2, '#ffffff'); }
  if (ch === 'ron') for (const [x, y] of [[-1.6, 5], [0, 6], [8, 5], [9.4, 6]]) p.dot(cx + x, cy + y, '#d88458');
}
function hairBack(p, ch, cx, cy) {
  if (ch !== 'hermione') { p.ball(cx - 9.8, cy + 2.6, 2.3, 2.9, C.skin); p.dot(cx - 10, cy + 2.6, C.skin[1]); return; }
  const h = hairOf(ch); p.ball(cx - 2.5, cy + 3.5, 13.2, 13.4, h, { k: -0.12 }); for (const [x, y, r] of [[-13, 2, 4], [-14, 9, 4.6], [-11, 15, 4.6], [-5, 17.5, 4], [9, 12, 4.2], [10.5, 5, 3.4], [-9, -8, 4.4], [1, -11, 4.4], [8, -7, 4]]) p.ball(cx + x, cy + y, r, r, h, { k: -0.3 });
}
function hairFront(p, ch, cx, cy) {
  if (ch === 'harry') { const h = hairOf(ch), bang = x => { const u = (x - cx + 9) / 3.4, f = u - Math.floor(u); return cy - 5.6 + (f < 0.5 ? f : 1 - f) * 5.2 - Math.max(0, x - cx - 1) * 0.7; };
    p.ball(cx - 0.6, cy - 1.4, 11.4, 10.7, h, { k: -0.2, cut: (x, y) => y > (x < cx - 6.5 ? cy + 4.5 : x > cx + 9 ? cy - 1 : bang(x)) });
    p.poly([[cx - 6, cy - 10.5], [cx - 8, cy - 15], [cx - 1, cy - 11.6]], h[2]); p.poly([[cx + 0, cy - 11.6], [cx + 3, cy - 15.6], [cx + 6, cy - 10.6]], h[3]); p.poly([[cx - 9.5, cy - 7], [cx - 14, cy - 9.5], [cx - 10.8, cy - 2.5]], h[1]); p.poly([[cx - 10.4, cy + 1], [cx - 13.6, cy + 2.4], [cx - 9.8, cy + 5.4]], h[1]);
    p.dot(cx + 6, cy - 5, '#d85c40'); p.dot(cx + 5, cy - 4, '#d85c40'); p.dot(cx + 6, cy - 3, '#d85c40'); }
  else if (ch === 'ron') { const h = hairOf(ch); p.ball(cx - 0.6, cy - 1.4, 11.3, 10.6, h, { cut: (x, y) => y > (x < cx - 6.5 ? cy + 3 : x > cx + 9.2 ? cy - 1.5 : cy - 5 + 1.6 * Math.sin((x - cx) * 0.95) + (x - cx) * 0.22) });
    p.poly([[cx - 5, cy - 11], [cx - 3.5, cy - 14.6], [cx + 1.5, cy - 11.6]], h[3]); p.poly([[cx - 9.6, cy - 6], [cx - 13.4, cy - 6.6], [cx - 10.8, cy - 1.4]], h[1]); p.seg(cx - 3, cy - 8, cx + 4, cy - 9.4, h[4], 1); }
  else { const h = hairOf(ch); p.ball(cx - 0.6, cy - 1.4, 11.7, 10.9, h, { k: -0.15, cut: (x, y) => y > (x < cx - 6.2 ? cy + 10 : x > cx + 9 ? cy + 1 : cy - 4.6 + 1.9 * Math.cos((x - cx - 1.5) * 0.62)) });
    for (const [x, y] of [[-8, -7], [-3, -10], [3, -9.6], [-11, 0], [-12, 7], [7.4, -6]]) { p.seg(cx + x - 1.5, cy + y + 1, cx + x + 0.5, cy + y - 0.6, h[3], 1); p.seg(cx + x + 0.5, cy + y - 0.6, cx + x + 2, cy + y + 0.4, h[3], 1); } p.seg(cx - 5, cy - 8, cx + 1, cy - 9.6, h[4], 1); }
}
/* поза → картинка 64×64 (фигура 32×48 начинается с (16, 12), подошвы на y = 48) */
function heroPix(ch, q, carry) {
  const p = new Pix(64, 64, 16, 12), by = q.by || 0, ln = q.lean || 0, cr = q.crouch || 0, hipY = 38 + by + cr * 0.5, shY = 29 + by + cr, cx = 16 + ln * 1.4 + (q.hd ? q.hd[0] : 0), cy = 15 + by + cr + (q.hd ? q.hd[1] : 0);
  const lF = q.lF || [13, 48], lB = q.lB || [20, 48]; let aF = q.aF || [7.5, 37.5 + by], aB = q.aB || [25, 37 + by]; if (carry) { aF = [4.5, 11 + by + cr]; aB = [27.5, 11 + by + cr]; }
  const n = [10.5 + ln, shY - 1.6], tl = TAILS[q.tail || 'down']; let a = n; tl.forEach((d, i) => { const b = [n[0] + d[0], n[1] + d[1]]; p.cap(a[0], a[1], b[0], b[1], 2.3, 2.1, C.red, { stripe: [C.gold, 3, i] }); a = b; });
  hairBack(p, ch, cx, cy);
  const arm = (sx, sy, h, k) => { p.cap(sx, sy, h[0], h[1], 3, 2.5, C.robe, { k }); p.ball(h[0], h[1], 2.5, 2.5, C.skin, { k }); };
  const leg = (hxp, f, k) => { p.cap(hxp, hipY, f[0], f[1] - 4, 2.8, 2.4, C.grey, { k }); p.ball(f[0] + 1.2, f[1] - 2.6, 4.3, 2.7, C.shoe, { k }); };
  if (!carry) arm(22 + ln, shY + 0.5, aB, -0.22);
  leg(18.8, lB, -0.2);
  p.cap(16 + ln * 0.7, shY + 1.5, 16, hipY - 3, 6.3, 7.3, C.robe); p.inside(g => { g.seg(17.5 + ln * 0.6, shY + 3, 17.5, hipY + 4, C.robe[0], 1); g.rect(13, hipY + 3.4, 9, 1, C.robe[0]); }); p.dot(20 + ln * 0.6, shY + 4, C.gold[3]); p.dot(20 + ln * 0.6, shY + 5, C.gold[1]);
  leg(13.4, lF, 0);
  p.ball(cx, cy, 10.5, 10, C.skin); face(p, ch, cx, cy, q.face); hairFront(p, ch, cx, cy);
  p.cap(10.6 + ln, shY - 1.6, 21.4 + ln, shY - 1.4, 2.4, 2.4, C.red, { stripe: [C.gold, 3, 1] });
  if (carry) arm(22 + ln, shY + 0.5, aB, -0.1);
  arm(10 + ln, shY + 0.8, aF, 0.06);
  return p.outline();
}
const POSES = { idle0: {}, idle1: { by: 1, tail: 'down2', aF: [7.5, 38.5], aB: [25, 38] }, idle2: { by: 1, aF: [7, 38.5], aB: [25.5, 38] }, idle3: { tail: 'down3' }, blink: { face: 'blink' },
  jump: { by: -1, lean: 1, lF: [11, 45], lB: [22, 43], aF: [4.5, 26], aB: [28, 25], tail: 'back' }, apex: { lF: [10, 44], lB: [23, 44], aF: [3.5, 27], aB: [29, 26], tail: 'flat', hd: [0, -1] }, fall: { lF: [9, 47], lB: [24, 46], aF: [3.5, 22], aB: [29, 22], tail: 'up', hd: [0, -1] },
  land: { crouch: 5, lF: [8.5, 48], lB: [24, 48], aF: [3.5, 37], aB: [29.5, 37], tail: 'up' }, lift: { crouch: 6, lF: [9.5, 48], lB: [23, 48], tail: 'down2' },
  throw: { lean: 2, lF: [11, 48], lB: [23, 48], aF: [6, 35], aB: [32, 27], tail: 'flat' }, throw1: { lean: 3, by: 1, lF: [10, 48], lB: [24.5, 48], aF: [9, 37], aB: [31, 34], tail: 'back4' },
  hurt: { face: 'hurt', by: -1, lF: [10, 46], lB: [23, 44], aF: [3, 23], aB: [29.5, 21], tail: 'up', hd: [-1, 0] },
  duck: { crouch: 10, lF: [9.5, 48], lB: [23, 48], aF: [8, 44.5], aB: [25, 44.5] }, win: { face: 'happy', aF: [3.5, 13], aB: [28.5, 13], tail: 'back' }, win1: { face: 'happy', by: -1, lF: [11.5, 48], lB: [21.5, 48], aF: [2, 17], aB: [30, 17], tail: 'back3' } };
/* бег: восемь кадров, шарф за спиной трепещет в четыре положения */
const RUNN = 8;
for (let k = 0; k < RUNN; k++) { const f = k / RUNN * 6.2832, s = Math.sin(f), c = Math.cos(f);
  POSES['run' + k] = { by: -Math.round(Math.abs(s) * 1.6), lean: 1.5, lF: [14 + 6.8 * s, 48 - Math.max(0, c) * 5], lB: [18 - 6.8 * s, 48 - Math.max(0, -c) * 5], aF: [10 - 7 * s, 36 - Math.abs(s) * 3], aB: [23 + 7 * s, 36 - Math.abs(s) * 3], tail: ['back', 'back3', 'back2', 'back4'][k % 4], hd: [0, Math.abs(c) > 0.9 ? 1 : 0] }; }
const HERO = {};
function buildHeroes() { for (const ch of ['harry', 'ron', 'hermione']) for (const ps in POSES) for (const carry of [0, 1]) { const c = heroPix(ch, POSES[ps], carry).canvas(); HERO[ch + '|' + ps + '|' + carry] = [c, flip(c)]; } }
A.hero = (ch, pose, carry, fl) => (HERO[ch + '|' + pose + '|' + (carry ? 1 : 0)] || HERO[ch + '|idle0|0'])[fl ? 1 : 0];
A.RUNN = RUNN; A.POSES = Object.keys(POSES);
/* ---------- Враги: клетка 32×32, середина по x = 16, смотрят влево ---------- */
const rp = (x, y, a, cx, cy) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
function eye(p, x, y, r, dx, dy, iris) { p.ball(x, y, r, r * 1.15, null, { flat: '#ffffff' }); p.ball(x + (dx || 0), y + (dy || 0), r * 0.55, r * 0.7, null, { flat: iris || dark }); p.dot(x + (dx || 0) - r * 0.35, y + (dy || 0) - r * 0.5, '#ffffff'); }
/* тыква: тело стоит, лицо и хвостик поворачиваются — так она катится */
function pumpkin(p, cx, cy, rx, ry, ang, big) {
  const s = rx / 13, T = (x, y) => rp(x * s, y * s * (ry / rx) * 1.15, ang, cx, cy), st = rp(0, -ry + 1, ang, cx, cy), st2 = rp(2.5 * s, -ry - 4 * s, ang, cx, cy);
  p.cap(st[0], st[1], st2[0], st2[1], 2 * s, 1.6 * s, C.leaf); if (big) { const lf = rp(-7 * s, -ry - 1 * s, ang, cx, cy); p.ball(lf[0], lf[1], 5 * s, 2.6 * s, C.green, { rot: ang - 0.4 }); }
  p.ball(cx, cy, rx, ry, C.orange);
  p.inside(q => { for (const u of [-0.62, -0.22, 0.22, 0.62]) for (let y = -ry; y <= ry; y++) { const x = cx + u * rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) * 1.02; q.dot(x, cy + y, C.orange[u > 0 ? 0 : 1]); if (u < 0.5) q.dot(x - 1, cy + y, C.orange[3], 0.7); } });
  const glow = '#ffe058', hot = '#fff8c0', dk = '#3c0c14';
  for (const m of [-1, 1]) { const e = big ? [T(m * 8.2, -6.6), T(m * 1.5, -2.6), T(m * 2.3, 0.5), T(m * 7.6, -0.2)] : [T(m * 6.4, -3.4), T(m * 2, -5.2), T(m * 2.4, -0.6), T(m * 6.6, -0.8)]; p.poly(e.map(([x, y]) => [x + (x < cx ? -0.8 : 0.8) * (big ? 2 : 1), y + (big ? 1.6 : 0.8)]), dk); p.poly(e, big ? (x, y) => (y > T(0, -1.4)[1] ? '#ff9c20' : glow) : glow);
    if (big) { const c = T(m * 4.9, -2.3); p.inside(q => { q.ball(c[0], c[1], 2 * s, 1.5 * s, null, { flat: hot }); q.ball(c[0] - m * 0.2 * s, c[1], 0.62 * s, 1.5 * s, null, { flat: '#a01010' }); q.ball(c[0] - m * 0.2 * s, c[1], 0.3 * s, 1.1 * s, null, { flat: dk }); }); }
    else { const c = T(m * 4.2, -2.2); p.ball(c[0], c[1], 1.1 * s, 1.3 * s, null, { flat: hot }); } }
  if (big) { const nz = [T(0, -1.5), T(1.5, 1.1), T(-1.5, 1.1)]; p.poly(nz.map(([x, y]) => [x, y + 1.4]), dk); p.poly(nz, '#ff9c20'); }
  const mo = [[-7, 2.2], [-4.6, 3.8], [-2.2, 2.4], [0, 4], [2.2, 2.4], [4.6, 3.8], [7, 2.2], [5.4, 6.2], [2.4, 7.4], [0, 6.4], [-2.4, 7.4], [-5.4, 6.2]].map(([x, y]) => T(x, y)); p.poly(mo.map(([x, y]) => [x, y + 1]), dk); p.poly(mo, glow);
}
function buildEnemies() {
  /* доспехи */
  for (let f = 0; f < 4; f++) reg('armor' + f, 16, 16, p => { const s = [1, 0, -1, 0][f], b = f & 1;
    p.ball(18.5, 2.6 + b, 4.2, 2.6, C.red); p.ball(21.5, 4.6 + b, 2.6, 2.2, C.red, { k: -0.2 });
    p.cap(23, 17.5 + b, 25 - s * 2, 23.5 + b, 2.3, 2.1, C.iron, { k: -0.2 }); p.ball(25 - s * 2, 24.5 + b, 2.5, 2.5, C.steel, { k: -0.3 });
    p.cap(19, 25.5, 20 + s * 3, 28.5, 2.5, 2.2, C.iron, { k: -0.2 }); p.ball(19 + s * 3, 30.2, 3.7, 2, C.steel, { k: -0.3 });
    p.ball(16, 21 + b, 6.9, 6.2, C.steel); p.inside(q => { q.rect(9, 23.4 + b, 14, 2, C.iron[1]); q.rect(14, 23.4 + b, 3, 2, C.gold[2]); q.seg(13, 16 + b, 13, 22 + b, C.steel[1], 1); });
    p.cap(13, 25.5, 12 - s * 3, 28.5, 2.5, 2.2, C.iron); p.ball(11 - s * 3, 30.2, 3.7, 2, C.steel);
    p.ball(15.5, 10 + b, 8.3, 7.8, C.steel); p.inside(q => { q.rect(7, 8.6 + b, 13, 3.4, '#161228'); q.rect(7, 12 + b, 13, 1, C.steel[1]); q.seg(15.5, 2 + b, 15.5, 8 + b, C.steel[4], 1); for (const x of [9, 12, 15, 18]) q.dot(x, 15 + b, C.steel[1]); });
    p.dot(10, 10 + b, '#ff5038'); p.dot(11, 10 + b, '#ffb060'); p.dot(15, 10 + b, '#ff5038'); p.dot(16, 10 + b, '#ffb060');
    p.ball(9.5, 17 + b, 3.2, 3, C.steel); p.cap(9, 18 + b, 7 + s * 2, 23.5 + b, 2.3, 2.1, C.iron); p.ball(7 + s * 2, 24.5 + b, 2.6, 2.6, C.steel); });
  /* тыквы: стоит и катится */
  reg('pumpkin0', 16, 16, p => pumpkin(p, 16, 21.4, 13.2, 10.4, 0));
  for (let k = 0; k < 8; k++) reg('pumpkinR' + k, 16, 16, p => pumpkin(p, 16, 16, 12.6, 12, k * Math.PI / 4));
  /* жаба: сидит, в прыжке, присела */
  [[24.5, 11, 7.6, 0], [20, 9, 9.4, 1], [26.5, 12.4, 5.8, 2]].forEach(([cy, rx, ry, f]) => reg('toad' + f, 16, 16, p => {
    if (f === 1) { p.cap(9, 24, 5, 31, 2.6, 2, C.green, { k: -0.2 }); p.cap(23, 24, 27, 31, 2.6, 2, C.green, { k: -0.2 }); p.ball(4.5, 31, 3, 1.6, C.green); p.ball(27.5, 31, 3, 1.6, C.green); } else { p.ball(5.5, 29.6, 4.4, 2.6, C.green, { k: -0.15 }); p.ball(26.5, 29.6, 4.4, 2.6, C.green, { k: -0.15 }); }
    p.ball(16, cy, rx, ry, C.green); p.inside(q => { q.ball(16, cy + ry * 0.55, rx * 0.66, ry * 0.5, C.lime, { k: -0.1 }); for (const [x, y] of [[9, -3], [22, -4], [16, -5.4], [12, 0], [24, 0]]) q.dot(16 + (x - 16), cy + y, C.green[0]); });
    const ey = cy - ry + 0.6; for (const x of [10, 22]) { p.ball(x, ey, 3.7, 3.7, C.green); eye(p, x - 0.4, ey - 0.2, 2.5, -0.6, 0.2); }
    p.seg(9, cy + 1.4, 23, cy + 1.4, C.green[0], 1); p.dot(8, cy + 0.6, C.green[0]); p.dot(24, cy + 0.6, C.green[0]); if (f === 1) p.ball(16, cy + 3, 3, 2, null, { flat: '#7c1830' }); }));
  /* летучая мышь: два взмаха и «спит» */
  for (const f of [0, 1]) reg('bat' + f, 16, 16, p => { const w = f ? [[11, 10], [1, 15], [3, 9], [6, 12], [8, 8], [11, 12]] : [[11, 9], [0, 0], [3, 7], [6, 3], [9, 8], [12, 6]];
    for (const m of [0, 1]) { const q = w.map(([x, y]) => [m ? 32 - x : x, y]); p.poly(q, C.purple[1]); p.seg(q[0][0], q[0][1], q[1][0], q[1][1], C.purple[3], 1); }
    p.poly([[11.5, 6], [12, 1], [15, 5]], C.purple[2]); p.poly([[20.5, 6], [20, 1], [17, 5]], C.purple[1]); p.ball(16, 10, 5.4, 5.8, C.purple); for (const x of [13.6, 18.4]) { p.ball(x, 9, 1.5, 1.7, null, { flat: '#ffe058' }); p.dot(x - 0.4, 9, dark); } p.dot(14, 13, '#ffffff'); p.dot(17, 13, '#ffffff'); p.dot(14, 14, '#ffffff'); p.dot(17, 14, '#ffffff'); });
  reg('bat2', 16, 16, p => { p.rect(13, -2, 1, 4, C.purple[0]); p.rect(18, -2, 1, 4, C.purple[0]);
    p.poly([[12.6, 19], [11.4, 25], [15.2, 21.4]], C.purple[2]); p.poly([[19.4, 19], [20.6, 25], [16.8, 21.4]], C.purple[1]); p.ball(16, 17.6, 4.8, 4.5, C.purple);
    p.ball(16, 8.6, 5.2, 7, C.purple, { k: -0.15 }); p.poly([[8.6, 1.4], [16, 3.4], [16, 15.4], [12, 17.4], [8.8, 11]], C.purple[2]); p.poly([[23.4, 1.4], [16, 3.4], [16, 15.4], [20, 17.4], [23.2, 11]], C.purple[1]);
    p.seg(16, 4, 16, 15, C.purple[0], 1); p.seg(9.6, 2.4, 9.6, 10.6, C.purple[3], 1); p.seg(11, 12.4, 13.4, 15.6, C.purple[3], 1); p.seg(22.4, 2.4, 22.4, 10.6, C.purple[0], 1);
    p.seg(13, 18.6, 14.8, 17.8, dark, 1); p.seg(17.2, 17.8, 19, 18.6, dark, 1); p.dot(15, 15.6, '#ffffff'); p.dot(17, 15.6, '#ffffff'); p.dot(16, 20.6, C.purple[0]); });
  /* злая книга: машет обложкой */
  for (const f of [0, 1]) reg('book' + f, 16, 16, p => { const L = f ? 6 : 0;
    for (const m of [0, 1]) { const X = x => m ? 32 - x : x, k = m ? 1 : 2; p.poly([[X(1), 8 - L], [X(16), 10 + L * 0.3], [X(16), 23], [X(1), 21 - L]], C.red[k]); p.poly([[X(3), 9.6 - L], [X(15.5), 11 + L * 0.3], [X(15.5), 21], [X(3), 19 - L]], (x, y) => C.cream[(m ? x > 22 : x < 7) ? 2 : y > 17 - L * 0.5 ? 1 : m ? 2 : 3]);
      p.dot(X(1.6), 8.6 - L, C.gold[3]); p.dot(X(1.6), 20 - L, C.gold[2]); const ex = X(9), ey = 14.4 - L * 0.55; p.ball(ex, ey, 2.4, 2.6, null, { flat: '#ffe058' }); p.ball(ex + (m ? -0.6 : 0.6), ey + 0.3, 1.1, 1.4, null, { flat: '#b01c1c' }); p.seg(X(6), ey - 4 , X(12), ey - 2.2, dark, 1.3); }
    p.rect(15, 10 + L * 0.3, 2, 13, C.red[0]); for (let i = 0; i < 4; i++) p.poly([[10 + i * 3.2, 21.6], [12.8 + i * 3.2, 21.6], [11.4 + i * 3.2, 25]], '#ffffff'); });
  /* привидение */
  const GH = ramp('#eef6ff', '#3c5cc0', '#ffffff');
  for (const f of [0, 1]) reg('ghost' + f, 16, 16, p => { const cut = (x, y) => y > 24.6 + 2.6 * Math.sin(x * 0.95 + f * 3.14);
    p.ball(5.4, 15 + f, 2.6, 2.2, GH, { k: -0.15 }); p.ball(26.6, 15 - f, 2.6, 2.2, GH, { k: -0.25 }); p.cap(16, 12, 16, 22, 10.6, 10.6, GH, { cut });
    for (const x of [11.4, 18.6]) { p.ball(x, 10.6, 2.3, 3.2, null, { flat: '#241c48' }); p.dot(x - 0.6, 9.2, '#ffffff'); } p.ball(15, 17, 2.2, 2.6, null, { flat: '#3c2c68' }); p.inside(q => { q.ball(7.6, 14.4, 1.8, 1.1, null, { flat: '#a8c8ff', a: 0.8 }); q.ball(22, 14.4, 1.8, 1.1, null, { flat: '#a8c8ff', a: 0.8 }); }); }, { dark: '#24306c' });
  /* горгулья: сидит; когда плюётся огнём — пасть открыта */
  for (const f of [0, 1]) reg('gargoyle' + f, 16, 16, p => { const st = C.stone;
    p.poly([[10, 12], [1, 3], [2, 15], [5, 13], [6, 22], [11, 20]], st[1]); p.poly([[22, 12], [31, 3], [30, 15], [27, 13], [26, 22], [21, 20]], st[0]);
    p.ball(9.4, 30, 4.2, 2, st, { k: -0.1 }); p.ball(22.6, 30, 4.2, 2, st, { k: -0.25 }); p.ball(16, 22, 9, 8.6, st); p.inside(q => { q.ball(16, 24.4, 5, 5.4, st, { k: 0.3 }); for (const y of [21, 24, 27]) q.seg(13, y, 19, y, st[1], 1); });
    p.poly([[9.6, 6], [6, -1], [12.6, 4]], st[3]); p.poly([[22.4, 6], [26, -1], [19.4, 4]], st[1]); p.ball(15.4, 10, 7.8, 7.2, st);
    const g = f ? '#ffe058' : '#e02c20'; for (const x of [11, 17]) { p.ball(x, 9, 1.9, 1.6, null, { flat: f ? '#ff8018' : '#5c0c14' }); p.dot(x, 9, g); p.dot(x + 1, 9, g); } p.seg(8.4, 6.4, 12.6, 7.6, st[0], 1.2); p.seg(19.6, 6.4, 15.4, 7.6, st[0], 1.2);
    if (f) { p.ball(13.6, 14.2, 3.8, 2.8, null, { flat: '#3c0c14' }); p.ball(13.6, 14.6, 2.4, 1.6, null, { flat: '#ff9020' }); p.dot(13, 14.6, '#ffe058'); } else p.seg(10, 14, 17, 14, st[0], 1); p.dot(10.6, 15.4, '#ffffff'); p.dot(16.4, 15.4, '#ffffff'); });
  /* хищный цветок */
  for (const f of [0, 1]) reg('plant' + f, 16, 16, p => { const hy = f ? 8 : 10;
    p.cap(16, 31, 15 + f, hy + 8, 2.2, 1.9, C.leaf); p.ball(8.4, 28.6, 6, 2.6, C.green, { rot: 0.35 }); p.ball(23.6, 28.6, 6, 2.6, C.green, { rot: -0.35, k: -0.2 }); p.ball(11, 22.4, 3.6, 1.7, C.leaf, { rot: 0.5 });
    p.ball(15.4, hy, 9.6, 8.6, C.red); p.inside(q => { for (const [x, y, r] of [[10, -4, 1.8], [18, -5.4, 2], [21.4, -0.6, 1.5], [14, -1.4, 1.2]]) q.ball(x, hy + y, r, r, null, { flat: '#ffe8d8' }); });
    if (f) { p.poly([[5.4, hy + 0.6], [19, hy - 0.6], [19, hy + 7], [8, hy + 7.4]], '#3c0c1c'); p.inside(q => q.ball(11, hy + 5.6, 4, 2.4, null, { flat: '#b4f030' })); for (let i = 0; i < 4; i++) { p.poly([[7 + i * 3.2, hy + 0.4], [9.6 + i * 3.2, hy + 0.2], [8.4 + i * 3.2, hy + 3]], '#ffffff'); p.poly([[8 + i * 2.8, hy + 7.4], [10.4 + i * 2.8, hy + 7.2], [9.2 + i * 2.8, hy + 5]], '#ffffff'); } }
    else { p.seg(6, hy + 3, 20, hy + 2, '#3c0c1c', 1.2); for (let i = 0; i < 4; i++) p.poly([[7 + i * 3.4, hy + 3], [9.6 + i * 3.4, hy + 2.8], [8.4 + i * 3.4, hy + 5.4]], '#ffffff'); } });
  /* паук на нитке и паучок */
  const legs = (p, cx, cy, s, f, rmp) => { for (const m of [-1, 1]) for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.5 + (f ? (k % 2 ? 0.22 : -0.22) : 0), kx = cx + m * (5 + k * 0.8) * s * 1.5, ky = cy + (-4 + k * 1.6 + a * 3) * s, fx = cx + m * (8.6 + (k === 0 || k === 3 ? -1 : 0.6)) * s * 1.5, fy = cy + (1.6 + k * 2.6 + a * 5) * s; p.seg(cx + m * 3 * s, cy + (k - 1.5) * s, kx, ky, rmp[0], 1.5 * s); p.seg(kx, ky, fx, fy, rmp[1], 1.3 * s); } };
  for (const f of [0, 1]) reg('spider' + f, 16, 16, p => { legs(p, 16, 10, 1, f, C.purple); p.ball(16, 9.4, 7.4, 7, C.purple); p.inside(q => { q.poly([[13.6, 4], [18.4, 4], [16, 7], [18, 10.4], [14, 10.4], [16, 7]], C.gold[2]); });
    for (const [x, y, r] of [[13, 12.4, 1.5], [19, 12.4, 1.5], [10.6, 10.8, 0.9], [21.4, 10.8, 0.9]]) { p.ball(x, y, r, r, null, { flat: '#ff4030' }); p.dot(x - 0.4, y - 0.5, '#ffd0b0'); } p.poly([[14, 15.4], [15.4, 15.4], [14.6, 18]], '#ffffff'); p.poly([[16.6, 15.4], [18, 15.4], [17.4, 18]], '#ffffff'); });
  for (const f of [0, 1]) reg('mini' + f, 16, 16, p => { legs(p, 16, 25, 0.62, f, C.purple); p.ball(16, 24.6, 5.2, 4.4, C.purple); for (const x of [14, 18]) { p.ball(x, 25.4, 1.2, 1.2, null, { flat: '#ff4030' }); p.dot(x - 0.3, 25, '#ffd0b0'); } });
}

/* ---------- Боссы ---------- */
/* новые жители: шагающая луковица из оранжереи и ворона с крыш */
function buildEnemies2() {
  for (const f of [0, 1]) reg('sprout' + f, 16, 16, p => { const b = f, cr = C.cream, st = f ? 2 : -2;
    p.cap(12, 26, 11 - st, 30, 2, 1.8, C.brown); p.cap(20, 26, 21 + st, 30, 2, 1.8, C.brown, { k: -0.2 });
    p.poly([[15, 9 + b], [8, 0 + b], [13, -3 + b], [17, 8 + b]], C.leaf[2]); p.poly([[16, 9 + b], [18, -4 + b], [22, -1 + b], [19, 9 + b]], C.green[2]); p.poly([[18, 9 + b], [26, 2 + b], [27, 6 + b], [20, 11 + b]], C.leaf[1]); p.seg(15, 8 + b, 11, 1 + b, C.green[4], 0.7);
    p.ball(16, 18 + b, 10.6, 9.4, cr); p.inside(q => { for (const u of [-0.5, 0.5]) for (let y = -9; y <= 9; y++) q.dot(16 + u * 10.6 * Math.sqrt(Math.max(0, 1 - y * y / 88)), 18 + b + y, cr[1]); q.ball(16, 27.5 + b, 8, 2.6, C.brown, { k: -0.1, a: 0.55 }); });
    eye(p, 10.5, 16 + b, 2.6, -0.7, 0.3); eye(p, 17.5, 16 + b, 2.6, -0.7, 0.3); p.seg(7.5, 11.6 + b, 12.5, 13.4 + b, dark, 1.2); p.seg(15.4, 13.4 + b, 20.4, 11.6 + b, dark, 1.2); p.ball(14, 22.6 + b, 3, 1.8, null, { flat: '#5c1428' }); p.dot(12.6, 22 + b, '#ffffff'); p.dot(15.4, 22 + b, '#ffffff'); });
  for (const f of [0, 1]) reg('crow' + f, 16, 16, p => { const K = A.ramp('#3a3c68', '#08060f', '#a8b4f0'), wy = f ? 8 : -9;
    p.poly([[22, 15], [31, 12], [30, 17], [24, 19]], K[1]); p.poly([[14, 13], [24, 13], [20 + (f ? 2 : 6), 14 + wy], [15, 14 + wy * 0.6]], K[f ? 0 : 1]);
    p.ball(17, 16, 8, 5.6, K); p.ball(9, 13, 5.2, 4.8, K, { k: 0.1 }); p.poly([[5, 12], [-1, 14.6], [5, 15.8]], C.gold[2]); p.seg(0, 14.6, 5, 14.2, C.gold[0], 0.6);
    p.ball(8, 12, 1.6, 1.6, null, { flat: '#ffffff' }); p.dot(7.4, 12, '#e83828'); p.seg(6, 9.6, 10, 10.6, dark, 1);
    p.poly([[12, 14], [23, 14], [18 + (f ? 1 : 5), 15 + wy * 1.15], [13, 15 + wy * 0.5]], K[3]); p.seg(13, 15, 18 + (f ? 1 : 5), 15 + wy * 1.1, K[4], 0.8); p.seg(15, 21, 14, 24, C.gold[1], 1); p.seg(19, 21, 19, 24, C.gold[1], 1); });
}
/* Железный Страж: огромные доспехи со щитом и булавой */
function knight(p, o) { const st = o.s || 0, ln = o.lean || 0, dn = o.down || 0, ST = C.steel, IR = C.iron, hip = 50 + dn, sh = 27 + dn, hx = 26 + ln * 1.4, hy = 15 + dn + (o.stun ? 3 : 0);
  const hand = o.stun ? [47, 54 + dn] : [46 + ln, 14 + dn - (o.raise || 0)]; p.cap(39 + ln, sh, hand[0], hand[1], 3.4, 3, IR, { k: -0.2 });
  if (!o.stun) { p.seg(hand[0], hand[1], hand[0] + 4, hand[1] - 11, C.wood[1], 2); const mx = hand[0] + 4.6, my = hand[1] - 14; for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [-4.4, -4.4], [4.4, -4.4], [4.4, 4.4], [-4.4, 4.4]]) p.poly([[mx + dx * 0.6 - dy * 0.3, my + dy * 0.6 + dx * 0.3], [mx + dx * 1.3, my + dy * 1.3], [mx + dx * 0.6 + dy * 0.3, my + dy * 0.6 - dx * 0.3]], ST[3]); p.ball(mx, my, 4.8, 4.8, IR); }
  p.ball(hand[0], hand[1], 3.4, 3.4, ST, { k: -0.2 });
  if (o.stun) { p.cap(32, hip, 44, 66, 4.4, 4, IR, { k: -0.2 }); p.ball(47, 67.4, 5.6, 3.6, ST, { k: -0.2 }); p.cap(24, hip, 12, 66, 4.4, 4, IR); p.ball(8, 67.4, 5.6, 3.6, ST); }
  else { p.cap(33, hip, 34 + st * 4, 65, 4.4, 4, IR, { k: -0.2 }); p.ball(32.5 + st * 4, 68.4, 6.2, 3.6, ST, { k: -0.25 }); p.cap(23, hip, 22 - st * 4, 65, 4.4, 4, IR); p.ball(20 - st * 4, 68.4, 6.2, 3.6, ST); }
  p.ball(28 + ln * 0.6, 39 + dn, 14.6, 14.4, ST); p.inside(q => { q.rect(10, 47 + dn, 38, 3, C.gold[2]); q.rect(10, 47 + dn, 38, 1, C.gold[4]); q.rect(10, 50 + dn, 38, 1, C.gold[0]); q.seg(27 + ln * 0.6, 27 + dn, 27 + ln * 0.6, 46 + dn, ST[1], 1); q.dot(21, 36 + dn, ST[1]); q.dot(35, 36 + dn, ST[1]); q.dot(21, 42 + dn, ST[1]); q.dot(35, 42 + dn, ST[1]); });
  p.ball(40 + ln, sh, 6.6, 5.6, ST, { k: -0.2 });
  p.ball(34 + ln * 1.4 + (o.stun ? 4 : 0), hy - 12 + (o.stun ? 3 : 0), 6.4, 3.8, C.red, { rot: o.stun ? 0.7 : 0.15 }); p.ball(40 + ln * 1.4 + (o.stun ? 3 : 0), hy - 8 + (o.stun ? 5 : 0), 4.6, 3.4, C.red, { k: -0.2 });
  p.ball(hx, hy, 11.6, 11, ST); p.inside(q => { q.rect(hx - 12, hy - 2.6, 19, 5, '#161228'); q.rect(hx - 12, hy + 2.4, 19, 1, ST[1]); q.seg(hx + 1.5, hy - 11, hx + 1.5, hy - 3, ST[4], 1); for (const x of [-8, -4, 0, 4]) q.dot(hx + x, hy + 6, ST[1]); });
  if (o.stun) for (const x of [-8, -2.4]) { p.seg(hx + x - 1.4, hy - 1.8, hx + x + 1.4, hy + 1.4, '#ffe058', 0.9); p.seg(hx + x - 1.4, hy + 1.4, hx + x + 1.4, hy - 1.8, '#ffe058', 0.9); }
  else for (const x of [-9, -3]) { p.rect(hx + x, hy - 1.6, o.big ? 3 : 2, o.big ? 3 : 2, o.eye || '#ff5038'); p.dot(hx + x + 1, hy - 1.6, '#fff0a0'); }
  const sx = o.stun ? 3 : 1 - ln * 1.2 + (o.push || 0), sy = o.stun ? 44 + dn : 24 + dn, SH = o.stun ? [[sx, sy + 16], [sx + 24, sy + 9], [sx + 30, sy + 15], [sx + 8, sy + 23]] : [[sx, sy], [sx + 17, sy - 2], [sx + 18, sy + 24], [sx + 9, sy + 35], [sx, sy + 24]];
  p.poly(SH, o.stun ? (x, y) => C.blue[x - sx < 10 ? 3 : 2] : (x, y) => C.blue[x - sx < 5 ? 3 : x - sx > 13 ? 1 : 2]); for (let i = 0; i < SH.length; i++) { const a = SH[i], b = SH[(i + 1) % SH.length]; p.seg(a[0], a[1], b[0], b[1], C.gold[i < 1 || i === SH.length - 1 ? 3 : 1], 1.6); }
  if (!o.stun) { p.poly([[sx + 9, sy + 7], [sx + 14, sy + 14], [sx + 9, sy + 22], [sx + 4, sy + 14]], C.gold[3]); p.dot(sx + 9, sy + 14, C.gold[4]); p.dot(sx + 3, sy + 3, C.gold[4]); p.dot(sx + 15, sy + 2, C.gold[4]); }
  p.ball(15 + ln, sh + 0.5, 7.4, 6.4, ST);
}
function buildBosses2() {
  /* Мухоловка: голова-пасть (закрыта, приоткрыта, раскрыта), стебель и корень */
  [0, 5, 11].forEach((gp, f) => reg('b_flytrap' + f, 32, 28, p => { const G = C.green, cy = 34, top = cy - gp, bot = cy + gp;
    if (gp) { p.ball(32, cy, 24, gp + 5, C.wine, { k: -0.1 }); p.ball(32, cy + gp * 0.45, 10, gp * 0.6 + 1, C.pink, { k: -0.15 }); }
    p.ball(32, bot, 27, 15, G, { k: -0.14, cut: (x, y) => y < bot });
    p.ball(32, top, 28, 24, G, { cut: (x, y) => y >= top });
    p.inside(q => { for (const [x, y, r] of [[17, -11, 4.4], [35, -17, 3.4], [47, -9, 3.8], [27, -5, 2.4], [42, -3, 2]]) q.ball(x, top + y, r, r * 0.8, C.lime, { k: -0.15, cut: (xx, yy) => yy >= top - 2 }); q.rect(3, top - 2, 58, 2, C.lime[2]); q.rect(3, bot, 58, 2, C.leaf[1]); });
    for (let i = 0; i < 8; i++) { const x = 9 + i * 6.4; p.poly([[x - 2.6, top], [x, top + 5.4], [x + 2.6, top]], '#fffff0'); if (gp) p.poly([[x + 0.6, bot], [x + 3.2, bot - 5], [x + 5.8, bot]], '#f0ecd0'); }
    for (const [x, d] of [[20, -1], [43, 1]]) { p.ball(x, top - 20, 5.8, 5.8, G); eye(p, x - 0.6, top - 20.4, 4.2, -1.2, 0.8, '#a01010'); p.seg(x - 5.4, top - 26.4 + (d < 0 ? 0 : 2.6), x + 5.4, top - 26.4 + (d < 0 ? 2.6 : 0), dark, 1.7); }
  }, { pad: 6 }));
  reg('b_stalk', 6, 6, p => { p.ball(6, 6, 6, 6, C.leaf); p.dot(4, 3, C.leaf[4]); });
  reg('b_bulb', 32, 14, p => { p.ball(11, 21, 13, 6, C.leaf, { rot: -0.35 }); p.ball(53, 21, 13, 6, C.green, { rot: 0.35, k: -0.1 }); p.ball(22, 23, 9, 5, C.green, { rot: -0.2 }); p.ball(43, 23, 9, 5, C.leaf, { rot: 0.2 });
    p.ball(32, 19, 13, 11, C.green); p.inside(q => { for (const u of [-0.5, 0, 0.5]) for (let y = -11; y <= 11; y++) q.dot(32 + u * 13 * Math.sqrt(Math.max(0, 1 - y * y / 121)), 19 + y, C.green[1]); }); });
  [{ s: 1 }, { s: -1 }, { lean: 3, raise: 5, eye: '#ffe058', big: 1 }, { lean: -3, s: 2, push: -1, eye: '#ffe058', big: 1 }, { stun: 1, down: 6 }].forEach((o, f) => reg('b_knight' + f, 28, 36, p => knight(p, o), { pad: 12 }));
}
function buildBosses() {
  [[39, 27, 24], [45.4, 30, 17.6], [35.6, 24, 27]].forEach(([cy, rx, ry], f) => reg('b_pumpkin' + f, 32, 32, p => pumpkin(p, 32, cy, rx, ry, 0, true)));
  [0, 6, -4].forEach((L, f) => reg('b_grimoire' + f, 32, 24, p => { const W = ramp('#8c2038', '#200818', '#f8a098');
    for (const m of [0, 1]) { const X = x => m ? 64 - x : x; p.poly([[X(1), 12 - L], [X(31), 15], [X(31), 45], [X(1), 41 - L]], W[m ? 1 : 2]); p.poly([[X(1), 12 - L], [X(31), 15], [X(31), 17], [X(1), 14 - L]], W[m ? 2 : 3]);
      p.poly([[X(4), 15 - L], [X(30), 17.6], [X(30), 42], [X(4), 38 - L]], (x, y) => C.cream[(m ? x > 54 : x < 9) ? 1 : y > 37 - L * 0.5 ? 1 : m ? 2 : 3]); for (let i = 0; i < 3; i++) p.seg(X(6), 33 - L * 0.8 + i * 2.4, X(13), 33.6 - L * 0.7 + i * 2.4, C.cream[0], 1);
      for (const [x, y] of [[2, 13 - L], [2, 39.6 - L]]) { p.ball(X(x + 1), y + 1, 2.2, 2.2, C.gold); }
      const ex = X(17), ey = 25 - L * 0.5; p.poly([[X(9), ey - 6.4], [X(26), ey - 2.4], [X(25), ey + 4.4], [X(10), ey + 4.4]], '#241020'); p.ball(ex, ey, 6.2, 4.4, null, { flat: '#ffe058' }); p.ball(ex + (m ? -1.6 : 1.6), ey + 0.4, 2.4, 3.4, null, { flat: '#d02818' }); p.ball(ex + (m ? -1.6 : 1.6), ey + 0.6, 1.1, 2.2, null, { flat: dark }); p.dot(ex + (m ? -3 : 0.4), ey - 1.6, '#ffffff'); p.seg(X(8), ey - 8.6, X(27), ey - 4, dark, 2.2); }
    p.rect(30, 15, 4, 31, W[0]); p.rect(31, 16, 1, 29, W[2]); for (let i = 0; i < 6; i++) p.poly([[17 + i * 5, 43.4], [22 + i * 5, 43.4], [19.5 + i * 5, 48 + (i % 2)]], '#ffffff'); p.poly([[29, 44], [35, 44], [34, 52 + f], [32, 49.4], [30, 52 + f]], C.red[2]); }, { pad: 6 }));
  for (const f of [0, 1]) reg('b_cauldron' + f, 32, 32, p => { const I = C.iron;
    p.ball(12, 61, 5.4, 3, I, { k: -0.3 }); p.ball(52, 61, 5.4, 3, I, { k: -0.4 }); p.ball(32, 42, 29.4, 20.4, I); p.inside(q => { q.ball(20, 36, 9, 7, I, { k: 0.5 }); for (let x = 8; x < 58; x += 7) q.ball(x + 2, 31, 1.4, 1.4, I, { k: 0.4 }); q.ball(32, 49, 10, 4.4, null, { flat: '#1c1430' }); for (let i = 0; i < 5; i++) q.poly([[24 + i * 3.6, 46], [27 + i * 3.6, 46], [25.5 + i * 3.6, 50]], '#b4f030'); });
    p.cap(5, 23, 59, 23, 4.4, 4.4, I, { k: 0.25 }); p.ball(32, 20, 25, 5.4 + f, C.green, { k: 0.2 }); p.inside(q => { q.ball(22 + f * 8, 18.4, 6, 1.8, null, { flat: '#d8ff78' }); });
    for (const [x, l] of [[10 + f * 3, 12 + f * 5], [50 - f * 4, 15 - f * 5], [38, 8 + f * 4]]) { p.cap(x, 24, x, 24 + l, 2.6, 2, C.green); p.ball(x, 25 + l, 2.6, 2.8, C.green); }
    for (const x of [23, 41]) { p.ball(x, 13 - f, 6.2, 6.4, C.green, { k: 0.1 }); eye(p, x, 12.6 - f, 4.4, f ? 1.4 : -1.4, 0.8, '#d02818'); p.seg(x - 5, 6.4 - f + (x < 32 ? 0 : 2.4), x + 5, 8.8 - f - (x < 32 ? 0 : 2.4), C.green[0], 1.8); }
    for (const [x, y, r] of f ? [[14, 9, 2.4], [50, 4, 1.6], [32, 6, 2]] : [[12, 12, 1.6], [52, 9, 2.6], [31, 3, 1.4]]) { p.ball(x, y, r, r, C.lime); } }, { pad: 6 });
  for (const f of [0, 1]) reg('b_spiderq' + f, 32, 24, p => { const U = C.purple;
    for (const m of [-1, 1]) for (let k = 0; k < 4; k++) { const w = f ? (k % 2 ? 3 : -3) : 0, hx0 = 32 + m * 10, hy0 = 16 + k * 3.4, kx = 32 + m * (22 + k * 2.4), ky = 4 + k * 7 - w, fx = 32 + m * (30 - (k === 3 ? 7 : 0) - (k === 0 ? 3 : 0)), fy = Math.min(47, 24 + k * 7.4 + w); p.cap(hx0, hy0, kx, ky, 2.4, 1.9, U, { k: -0.35 }); p.cap(kx, ky, fx, fy, 1.9, 1.1, U, { k: -0.15 }); p.ball(kx, ky, 2.4, 2.4, U); }
    p.ball(32, 19, 18, 14.4, U); p.inside(q => { q.poly([[27, 8], [37, 8], [32, 15], [36.4, 23], [27.6, 23], [32, 15]], C.gold[2]); q.poly([[27, 8], [37, 8], [32, 15]], C.gold[3]); for (const [x, y] of [[20, 14], [44, 15], [22, 25], [43, 25]]) q.ball(x, y, 2.2, 1.6, U, { k: 0.5 }); });
    p.ball(32, 36.4, 10, 7.6, U, { k: 0.08 }); for (const [x, y, r] of [[27, 36, 2.6], [37, 36, 2.6], [22.6, 33.6, 1.5], [41.4, 33.6, 1.5], [30, 31.4, 1.2], [34, 31.4, 1.2]]) { p.ball(x, y, r, r, null, { flat: '#ff3828' }); p.dot(x - r * 0.4, y - r * 0.5, '#ffe0c0'); }
    p.poly([[27.6, 41.4], [30.6, 42.4], [29, 47.6]], '#ffffff'); p.poly([[36.4, 41.4], [33.4, 42.4], [35, 47.6]], '#ffffff'); }, { pad: 6 });
  const PALE = ramp('#b4d8a0', '#24484c', '#f4ffe0');
  for (const f of [0, 1, 2]) reg('b_morok' + f, 24, 32, p => { const b = f === 2 ? 2 : 0, W = C.wine, H = C.purple;
    p.cap(24, 40, 24, 57, 9.4, 13.6, W); p.inside(q => { q.rect(8, 60, 32, 2, C.gold[2]); q.rect(8, 62, 32, 2, C.gold[1]); q.seg(24, 44, 24, 60, W[0], 1); for (const y of [46, 51, 56]) q.dot(25.4, y, C.gold[3]); q.ball(17, 50, 2.6, 8, W, { k: 0.45 }); });
    if (f === 1) { for (const m of [-1, 1]) { p.cap(24 + m * 8, 38, 24 + m * 18, 25, 3.6, 3, W, { k: m > 0 ? -0.2 : 0 }); p.ball(24 + m * 19, 22.6, 3, 3, PALE); } for (const [x, y, c] of [[3, 14, '#ff80e0'], [45, 14, '#ffffff'], [1, 24, '#ffffff'], [47, 22, '#ff80e0'], [6, 8, '#ffe058'], [42, 8, '#ffe058']]) { p.rect(x - 1, y, 3, 1, c); p.rect(x, y - 1, 1, 3, c); } }
    else for (const m of [-1, 1]) { p.cap(24 + m * 8.6, 38.6, 24 + m * 12, 50, 3.6, 3.2, W, { k: m > 0 ? -0.2 : 0 }); p.ball(24 + m * 12, 52, 2.8, 2.8, PALE); }
    p.ball(24, 27 + b, 8.6, 8.2, PALE); p.poly([[17, 31 + b], [31, 31 + b], [27, 43 + b], [24, 49 + b], [21, 43 + b]], (x, y) => C.white[x < 22 ? 3 : x > 27 ? 1 : 2]); p.ball(20.4, 33 + b, 3.4, 3.4, C.white); p.ball(27.6, 33 + b, 3.4, 3.4, C.white, { k: -0.25 });
    for (const m of [-1, 1]) { const x = 24 + m * 3.6; p.ball(x, 26.4 + b, 2.2, 1.9, null, { flat: '#ffe058' }); p.dot(x, 26.6 + b, dark); p.seg(x - m * 3, 22.6 + b, x + m * 2, 24.6 + b, dark, 1.6); } p.ball(24, 29.6 + b, 1.7, 2.3, PALE, { k: -0.3 });
    p.poly([[13, 21 + b], [35, 21 + b], [30, 9 + b], [31.6, 1 + b], [27, 3 + b], [20, 9 + b]], (x, y) => H[x < 20 + (21 + b - y) * 0.2 ? 3 : x > 29 ? 1 : 2]); p.ball(24, 21.4 + b, 14, 3.3, H); p.inside(q => { q.rect(15, 17.4 + b, 19, 2.4, C.gold[2]); q.rect(15, 17.4 + b, 19, 1, C.gold[3]); }); p.rect(24, 10 + b, 3, 1, C.gold[3]); p.rect(25, 9 + b, 1, 3, C.gold[3]); }, { pad: 6 });
}
A.buildChars = function () { buildHeroes(); buildEnemies(); buildEnemies2(); buildBosses(); buildBosses2(); };
})(typeof globalThis !== 'undefined' ? globalThis : window);
