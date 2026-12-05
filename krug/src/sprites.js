/* «Круг призыва» — вся графика нарисована кодом: маги, существа, клетки парящего острова, значки заклинаний, буквы.
   Координаты в функциях-рисунках — экранные точки (вдвое мельче игровых). Чужих картинок нет. */
(function (root) {
'use strict';
const A = root.ART, { Pix, C, ramp, mix, reg, add, mk, col } = A, Z = A.Z;
const ROBES = { blue: ramp('#3c6cf0', '#101c6c', '#c8e4ff'), green: C.green, purple: C.purple, grey: C.grey, orange: C.orange, cyan: C.cyan, pink: C.pink, stone: C.stone, red: C.red };
const BONE = ramp('#e8e4d0', '#5c5470', '#ffffff'), FUR = ramp('#8c8ca8', '#24243c', '#f0f4ff'), DARK = ramp('#4c3c6c', '#0c0818', '#b8a4f0'), FLAME = ramp('#ff9c1c', '#b0200c', '#fff8a0'), DRG = ramp('#d8402c', '#480c24', '#ffc490'), SPI = ramp('#5c4480', '#140c28', '#c4a8f0');

A.buildSprites = function () {
  /* маги: балахон, колпак, посох с огоньком; цвет — свой у каждого */
  for (const k in ROBES) { const R = ROBES[k], beard = k === 'grey' || k === 'stone' || k === 'red' || k === 'blue';
    reg('wiz_' + k, 24, 30, p => { p.ball(24, 56, 9, 2.6, R, { k: -0.3 }); p.poly([[15, 56], [33, 56], [29, 30], [19, 30]], (x, y) => R[x < 20 ? 3 : x > 28 ? 1 : 2]);
      p.inside(q => { q.seg(24, 34, 24, 56, R[1], 1.4); q.rect(17, 50, 16, 2, C.gold[3]); }); p.cap(19, 33, 13, 42, 3, 2.6, R); p.ball(13, 44, 2.2, 2.2, C.skin); p.cap(29, 33, 35, 41, 3, 2.6, R, { k: -0.2 });
      p.seg(37, 16, 37, 56, C.wood[2], 2.2); p.seg(36.4, 16, 36.4, 56, C.wood[4], 0.8); p.ball(36, 42, 2.2, 2.2, C.skin); p.ball(37, 13, 4.2, 4.2, k === 'blue' ? C.cyan : C.gold, { k: 0.2 }); p.dot(35, 11, '#ffffff'); p.dot(36, 11, '#ffffff');
      p.ball(24, 24, 6, 6, C.skin); p.dot(21, 23, '#1c1030'); p.dot(22, 23, '#1c1030'); p.dot(26, 23, '#1c1030'); p.dot(27, 23, '#1c1030');
      if (beard) p.poly([[18.5, 26], [29.5, 26], [27, 33], [24, 37], [21, 33]], (x, y) => C.white[x < 22 ? 3 : x > 26 ? 1 : 2]); else p.seg(22, 28, 26, 28, '#a04848', 1);
      p.ball(24, 20, 10.5, 2.8, R, { k: 0.1 }); p.poly([[16.5, 20], [31.5, 20], [27, 5], [22, 9]], (x, y) => R[x < 21 ? 4 : x > 27 ? 1 : x > 24 ? 2 : 3]); p.rect(18, 17, 12, 2, C.gold[2]); p.rect(18, 17, 5, 1, C.gold[4]); p.dot(27, 5, R[4]); }); }
  reg('wolf', 24, 22, p => { p.cap(8, 20, 13, 26, 1.4, 2.6, FUR); p.cap(14, 28, 32, 27, 6, 5.4, FUR); p.ball(36, 22, 5.4, 5, FUR); p.cap(38, 24, 44, 26, 3, 2, FUR); p.dot(44, 25, '#1c1030'); p.dot(45, 25, '#1c1030');
    p.poly([[32, 19], [34, 12], [37, 18]], FUR[3]); p.poly([[37, 18], [40, 12], [41, 19]], FUR[2]); p.dot(38, 21, '#ffe040'); p.dot(39, 21, '#ffe040'); for (const x of [13, 18, 29, 34]) p.cap(x, 31, x + (x > 20 ? 1 : -1), 40, 2.2, 1.8, FUR, { k: x % 2 ? -0.3 : 0 }); p.inside(q => q.cap(16, 31, 30, 31, 3, 3, null, { flat: FUR[4], a: 0.5 })); });
  reg('skel', 24, 30, p => { p.ball(24, 13, 6.4, 6.4, BONE); p.ball(21.4, 13, 1.7, 2, null, { flat: '#1c1030' }); p.ball(26.6, 13, 1.7, 2, null, { flat: '#1c1030' }); p.rect(22, 18, 5, 2, BONE[1]); p.dot(23, 19, '#1c1030'); p.dot(25, 19, '#1c1030');
    p.seg(24, 21, 24, 38, BONE[2], 2); for (let i = 0; i < 4; i++) { p.seg(18.5, 24 + i * 3, 29.5, 24 + i * 3, BONE[i % 2 ? 2 : 3], 1.6); } p.rect(19, 38, 10, 3, BONE[2]);
    p.seg(18, 23, 13, 33, BONE[3], 2); p.seg(13, 33, 12, 40, BONE[2], 1.6); p.seg(30, 23, 35, 31, BONE[2], 2); p.seg(21, 41, 20, 55, BONE[3], 2.2); p.seg(27, 41, 28, 55, BONE[1], 2.2); p.rect(17, 55, 5, 2, BONE[2]); p.rect(27, 55, 5, 2, BONE[2]);
    p.seg(36, 34, 40, 10, C.steel[3], 2.4); p.seg(36.6, 33, 40.6, 10, C.steel[4], 0.8); p.seg(33, 30, 39, 32, C.gold[2], 2); p.ball(36, 34, 1.8, 1.8, C.wood); });
  reg('bat', 24, 20, p => { for (const s of [-1, 1]) { p.poly([[24 + s * 3, 18], [24 + s * 21, 8], [24 + s * 19, 17], [24 + s * 16, 15], [24 + s * 14, 22], [24 + s * 10, 19], [24 + s * 6, 26]], (x, y) => DARK[s < 0 ? (y < 14 ? 3 : 2) : (y < 14 ? 2 : 1)]); p.seg(24 + s * 3, 18, 24 + s * 20, 9, DARK[4], 1); }
    p.ball(24, 22, 5.6, 6.4, DARK); p.poly([[19, 17], [20, 9], [23, 16]], DARK[3]); p.poly([[25, 16], [28, 9], [29, 17]], DARK[2]); p.dot(21, 20, '#ff4038'); p.dot(22, 20, '#ff4038'); p.dot(26, 20, '#ff4038'); p.dot(27, 20, '#ff4038'); p.dot(22, 25, '#ffffff'); p.dot(26, 25, '#ffffff'); });
  reg('imp', 24, 26, p => { p.seg(18, 42, 9, 44, C.red[1], 1.8); p.poly([[9, 44], [5, 40], [6, 47]], C.red[1]); p.ball(24, 39, 6.4, 7, C.red); p.cap(21, 45, 20, 50, 2.2, 2, C.red); p.cap(27, 45, 28, 50, 2.2, 2, C.red, { k: -0.3 }); p.ball(24, 25, 7.4, 7, C.red);
    p.poly([[17, 21], [14, 11], [21, 18]], C.cream[2]); p.poly([[31, 21], [34, 11], [27, 18]], C.cream[1]); p.ball(21, 25, 1.8, 2.2, null, { flat: '#ffe040' }); p.ball(27, 25, 1.8, 2.2, null, { flat: '#ffe040' }); p.dot(21, 26, '#1c1030'); p.dot(27, 26, '#1c1030'); p.seg(21, 30, 27, 30, '#1c1030', 1); p.dot(22, 31, '#ffffff'); p.dot(26, 31, '#ffffff');
    p.cap(30, 37, 36, 33, 2.2, 1.8, C.red); p.ball(38, 29, 4.2, 4.6, FLAME, { k: 0.2 }); p.ball(38, 30, 2, 2.4, null, { flat: '#fff8a0' }); p.cap(18, 37, 13, 40, 2.2, 1.8, C.red); }, { dark: '#3c0c1c' });
  reg('spider', 24, 20, p => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const ax = 24 + s * (6 + i), ay = 22 + i * 2, kx = 24 + s * (15 + i * 1.5), ky = 13 + i * 5, fx = 24 + s * (20 + (i === 1 || i === 2 ? 2 : 0)), fy = 26 + i * 4; p.seg(ax, ay, kx, ky, SPI[s < 0 ? 3 : 1], 1.8); p.seg(kx, ky, fx, fy, SPI[s < 0 ? 2 : 1], 1.6); }
    p.ball(24, 26, 9, 7.4, SPI); p.inside(q => { q.poly([[24, 21], [27, 26], [24, 31], [21, 26]], '#ff4038'); }); p.ball(24, 17, 4.6, 4, SPI, { k: 0.1 }); for (const [x, y] of [[21, 15], [27, 15], [22, 18], [26, 18]]) p.dot(x, y, '#ff4038'); p.dot(22, 21, '#ffffff'); p.dot(26, 21, '#ffffff'); });
  reg('ghost', 24, 28, p => { const G = ramp('#c8f0ff', '#3c5ca8', '#ffffff'); p.cap(24, 16, 24, 40, 9.4, 9, G); p.poly([[15, 40], [33, 40], [33, 50], [30, 46], [27, 51], [24, 46], [21, 51], [18, 46], [15, 50]], (x, y) => G[x < 20 ? 3 : x > 28 ? 1 : 2]);
    p.cap(15, 26, 9, 22, 3, 2.2, G); p.cap(33, 26, 39, 22, 3, 2.2, G, { k: -0.3 }); p.ball(20.4, 18, 2.2, 3, null, { flat: '#1c2c60' }); p.ball(27.6, 18, 2.2, 3, null, { flat: '#1c2c60' }); p.ball(24, 26, 2.4, 3, null, { flat: '#1c2c60' }); p.dot(20, 17, '#ffffff'); p.dot(27, 17, '#ffffff'); }, { dark: '#24407c' });
  reg('golem', 32, 36, p => { const S = C.stone; p.cap(24, 50, 22, 66, 6, 6.4, S); p.cap(40, 50, 42, 66, 6, 6.4, S, { k: -0.25 }); p.cap(15, 28, 10, 50, 6, 7, S); p.cap(49, 28, 54, 50, 6, 7, S, { k: -0.3 }); p.ball(32, 36, 14.5, 14, S); p.ball(32, 17, 8, 7.4, S, { k: 0.1 });
    p.inside(q => { q.seg(26, 30, 31, 38, S[0], 1.2); q.seg(31, 38, 28, 46, S[0], 1.2); q.seg(40, 28, 37, 34, S[0], 1.2); q.ball(22, 26, 3, 2, null, { flat: C.leaf[2] }); q.ball(42, 44, 2.6, 1.8, null, { flat: C.leaf[1] }); q.ball(12, 46, 2.4, 1.6, null, { flat: C.leaf[2] }); });
    p.rect(27, 15, 4, 3, '#58e8d8'); p.rect(34, 15, 4, 3, '#58e8d8'); p.dot(28, 15, '#ffffff'); p.dot(35, 15, '#ffffff'); p.rect(28, 21, 8, 1, S[0]); });
  reg('fire', 24, 30, p => { const F2 = FLAME; p.ball(24, 46, 9.4, 8.4, ramp('#f0501c', '#7c0c1c', '#ffc460')); p.ball(24, 35, 8.4, 9.4, F2); p.ball(24, 24, 6.4, 8.4, F2, { k: 0.1 }); p.poly([[19, 20], [24, 4], [29, 20]], (x, y) => F2[y < 10 ? 4 : 3]); p.poly([[13, 38], [9, 26], [17, 32]], F2[2]); p.poly([[35, 38], [39, 25], [31, 32]], F2[1]);
    p.ball(24, 40, 5, 7, null, { flat: '#ffe058' }); p.ball(24, 30, 3.6, 6, null, { flat: '#fff8a0' }); p.ball(21, 30, 1.6, 2.2, null, { flat: '#5c1408' }); p.ball(27, 30, 1.6, 2.2, null, { flat: '#5c1408' }); p.seg(21, 37, 27, 37, '#5c1408', 1.2); }, { dark: '#7c1408' });
  reg('dragon', 34, 32, p => { const D = DRG, B2 = ramp('#f4c868', '#8c4420', '#fff4c0'); p.poly([[30, 34], [12, 4], [4, 24], [12, 20], [14, 30], [20, 26], [24, 36]], (x, y) => C.wine[y < 16 ? 3 : 2]); p.seg(30, 34, 12, 5, D[1], 1.6); p.seg(28, 32, 5, 23, D[1], 1.2);
    p.cap(22, 46, 6, 54, 5, 1.6, D); p.poly([[6, 54], [1, 50], [3, 58]], D[1]); p.cap(24, 42, 42, 42, 10, 9, D); p.inside(q => q.cap(26, 48, 42, 48, 5, 5, null, { flat: B2[2] })); p.cap(26, 50, 25, 60, 3.6, 3, D); p.cap(40, 50, 41, 60, 3.6, 3, D, { k: -0.3 }); p.rect(22, 60, 6, 2, C.cream[2]); p.rect(39, 60, 6, 2, C.cream[2]);
    p.cap(44, 38, 52, 20, 5.4, 4.2, D); p.ball(55, 16, 5.6, 5, D); p.cap(57, 18, 64, 20, 3.4, 2.6, D); p.poly([[51, 12], [48, 4], [54, 10]], C.cream[2]); p.poly([[55, 11], [56, 3], [59, 11]], C.cream[1]); p.dot(56, 15, '#ffe040'); p.dot(57, 15, '#ffe040'); p.dot(57, 16, '#1c1030'); p.dot(64, 19, '#1c1030'); for (let i = 0; i < 4; i++) p.poly([[30 + i * 4, 33], [32 + i * 4, 28], [34 + i * 4, 33]], C.cream[2]); }, { dark: '#3c0c1c' });

  /* клетки острова: ромб 64×32, у переднего края — обрыв */
  seedTiles();
  /* деревья, скалы, кристаллы */
  reg('tree', 24, 34, p => { p.cap(24, 46, 24, 62, 3.4, 4.2, C.wood); p.ball(24, 40, 12, 9, C.leaf, { k: -0.2 }); p.ball(17, 30, 9, 8, C.leaf); p.ball(31, 31, 9, 8, C.leaf, { k: -0.15 }); p.ball(24, 20, 10, 9.4, C.leaf, { k: 0.1 }); p.inside(q => { for (const [x, y] of [[19, 16], [27, 24], [15, 32], [31, 36], [23, 34]]) q.ball(x, y, 2.4, 1.6, null, { flat: C.lime[2], a: 0.7 }); }); });
  reg('rock', 24, 22, p => { p.ball(24, 32, 13, 9, C.stone, { k: -0.1 }); p.ball(18, 24, 8, 8, C.stone); p.ball(29, 22, 8.4, 9, C.stone, { k: 0.05 }); p.inside(q => { q.seg(20, 22, 24, 30, C.stone[0], 1.2); q.seg(30, 18, 28, 26, C.stone[0], 1.2); q.ball(14, 34, 3, 1.8, null, { flat: C.leaf[2] }); }); });
  for (let f = 0; f < 2; f++) reg('crystal' + f, 16, 20, p => { const K2 = C.cyan; p.poly([[16, 4], [23, 16], [19, 36], [13, 36], [9, 16]], (x, y) => K2[x < 14 ? 4 : x > 18 ? 1 : (y < 16 ? 3 : 2)]); p.poly([[8, 22], [12, 28], [10, 36], [5, 36], [4, 28]], (x, y) => K2[x < 7 ? 3 : 1]); p.poly([[24, 24], [28, 30], [26, 36], [21, 36], [20, 30]], (x, y) => K2[x < 24 ? 2 : 0]);
      p.seg(13, 12, 12, 30, '#ffffff', 1); if (f) { p.dot(22, 6, '#ffffff'); p.dot(22, 5, '#ffffff'); p.dot(21, 6, '#ffffff'); p.dot(23, 6, '#ffffff'); p.dot(22, 7, '#ffffff'); p.dot(6, 18, '#ffffff'); } else { p.dot(26, 20, '#ffffff'); p.dot(10, 8, '#ffffff'); } }, { dark: '#0c3c5c' });
  /* значки заклинаний 16×16 */
  reg('i_bolt', 16, 16, p => { p.poly([[4, 26], [12, 12], [18, 18]], FLAME[1]); p.poly([[2, 20], [12, 14], [10, 20]], FLAME[2]); p.ball(20, 12, 8, 8, FLAME, { k: 0.15 }); p.ball(21, 11, 4, 4, null, { flat: '#fff8a0' }); }, { dark: '#7c1408' });
  reg('i_heal', 16, 16, p => { p.ball(16, 16, 12, 12, C.green); p.rect(13, 7, 6, 18, '#ffffff'); p.rect(7, 13, 18, 6, '#ffffff'); });
  reg('i_shield', 16, 16, p => { p.poly([[5, 5], [27, 5], [27, 16], [16, 29], [5, 16]], (x, y) => C.blue[x < 12 ? 4 : x > 20 ? 1 : 2]); p.inside(q => { q.rect(15, 5, 2, 24, C.gold[3]); q.rect(5, 12, 22, 2, C.gold[3]); }); });
  reg('i_blink', 16, 16, p => { p.ring(16, 16, 11, C.purple[3], 1.6); p.ring(16, 16, 6.5, C.purple[4], 1.4); p.ball(16, 16, 3, 3, null, { flat: '#ffffff' }); for (const [x, y] of [[5, 6], [27, 8], [7, 27], [26, 26]]) { p.dot(x, y, '#ffffff'); p.dot(x + 1, y, C.purple[4]); p.dot(x, y + 1, C.purple[4]); } });
  reg('i_storm', 16, 16, p => { p.ball(11, 9, 7, 5, C.grey); p.ball(20, 8, 8, 6, C.grey, { k: 0.1 }); p.ball(16, 12, 9, 4, C.grey, { k: -0.2 }); p.poly([[17, 14], [10, 23], [15, 23], [11, 31], [23, 20], [17, 20], [21, 14]], '#ffe040'); });
  reg('i_mana', 16, 16, p => { p.poly([[16, 3], [25, 14], [16, 29], [7, 14]], (x, y) => C.cyan[x < 13 ? 4 : x > 19 ? 1 : 2]); p.seg(12, 12, 15, 22, '#ffffff', 1); p.rect(22, 20, 8, 2, '#ffffff'); p.rect(25, 17, 2, 8, '#ffffff'); }, { dark: '#0c3c5c' });
  reg('i_hp', 16, 16, p => { p.ball(11, 12, 6.4, 6, C.red); p.ball(21, 12, 6.4, 6, C.red, { k: -0.1 }); p.poly([[5, 14], [27, 14], [16, 28]], (x, y) => C.red[x < 12 ? 3 : x > 20 ? 1 : 2]); p.dot(9, 10, '#ffffff'); p.dot(10, 9, '#ffffff'); p.rect(22, 20, 8, 2, '#ffffff'); p.rect(25, 17, 2, 8, '#ffffff'); }, { dark: '#3c0c1c' });
};
function seedTiles() { A.seed(7);
  const top = (name, base, alt, deco) => reg(name, 32, 16, p => { p.poly([[32, 0], [64, 16], [32, 32], [0, 16]], (x, y) => ((x * 7 + y * 13) % 11 === 0 ? alt[3] : (x + y * 2) % 9 === 0 ? base[1] : base[2])); p.inside(q => { q.seg(1, 16, 32, 0.5, base[4], 1); q.seg(32, 0.5, 63, 16, base[3], 1); if (deco) deco(q); }); }, { raw: true, pad: 0 });
  const G = ramp('#4ca844', '#143c3c', '#d8ff90'), G2 = ramp('#58b84c', '#143c3c', '#e4ff9c');
  top('t_grass0', G, G2); top('t_grass1', G2, G, q => { q.dot(20, 14, '#ffe060'); q.dot(21, 14, '#ffe060'); q.dot(40, 20, '#ffffff'); q.dot(44, 12, '#ff9cc8'); });
  top('t_grass2', G, G2, q => { for (const [x, y] of [[14, 16], [30, 8], [46, 18], [28, 24]]) { q.seg(x, y, x - 1, y - 3, G[4], 1); q.seg(x + 2, y, x + 3, y - 3, G[3], 1); } });
  const WT = ramp('#3c8cf0', '#101c6c', '#c8f0ff'); for (let f = 0; f < 2; f++) top('t_water' + f, WT, WT, q => { for (const [x, y, w] of [[12, 14, 8], [30, 8, 10], [40, 20, 9], [22, 22, 7], [46, 13, 6]]) q.seg(x + f * 3, y + (f ? 1 : 0), x + w + f * 3, y + (f ? 1 : 0), WT[4], 1); });
  /* обрыв: земля и камень, уходящие вниз */
  const E = ramp('#8c5c3c', '#24101c', '#e4b088'); for (const s of ['L', 'R']) reg('cliff' + s, 16, 26, p => { const pts = s === 'L' ? [[0, 0], [32, 16], [32, 44], [22, 52], [14, 38], [6, 44], [0, 26]] : [[0, 16], [32, 0], [32, 26], [26, 44], [18, 38], [10, 52], [0, 44]];
    p.poly(pts, (x, y) => { const top2 = s === 'L' ? x / 2 : 16 - x / 2, d = y - top2; return d < 4 ? C.leaf[s === 'L' ? 1 : 0] : E[(s === 'L' ? 2 : 1) - (d > 22 ? 1 : 0) + ((x * 5 + y * 3) % 13 === 0 ? 1 : 0)]; }); }, { raw: true, pad: 0 });
}
/* буквы 8×8 из общего шрифта; scale — во сколько раз крупнее */
const GC = {};
A.glyph = function (ch, color, scale) { const k = ch + color + scale; if (GC[k]) return GC[k]; const hex = root.FONT8[ch]; if (!hex) return (GC[k] = null); const s = scale * Z, [c, x] = mk(8 * s + s, 8 * s + s);
  for (const [dx, dy, cl] of [[1, 1, '#0c0818'], [0, 0, color]]) { x.fillStyle = cl; for (let r = 0; r < 8; r++) { const b = parseInt(hex.substr(r * 2, 2), 16); for (let i = 0; i < 8; i++) if (b & (128 >> i)) x.fillRect(i * s + dx * Z, r * s + dy * Z, s, s); } } return (GC[k] = c); };
A.text = function (cx, str, x, y, color, scale) { scale = scale || 1; str = String(str).toUpperCase(); for (const ch of str) { if (ch !== ' ') { const g = A.glyph(ch, color || '#fcfcfc', scale); if (g) cx.drawImage(g, x, y, g.width / Z, g.height / Z); } x += 8 * scale; } };
A.ROBES = ROBES;
})(typeof globalThis !== 'undefined' ? globalThis : window);
