/* Картинки для сюжета: листок дневника, осколки рамы, монета, пергамент. */
(function (root) {
'use strict';
const A = root.ART, { Pix, C, ramp, mix, reg, add, mk } = A;
const PAPER = ramp('#ecd8a0', '#7c4420', '#fffbe6'), INK = '#4a2410';

A.buildStory = function () {
  /* свёрнутый листок с лиловой печатью */
  reg('note', 10, 12, p => {
    p.poly([[2, 3], [18, 3], [18, 20], [2, 20]], (x, y) => PAPER[y < 6 ? 4 : x < 5 ? 3 : x > 15 ? 1 : 2]);
    p.cap(2, 2.6, 18, 2.6, 2.4, 2.4, PAPER, { k: 0.25 }); p.cap(2, 21, 18, 21, 2.4, 2.4, PAPER, { k: -0.1 });
    p.ball(1.6, 2.6, 1.3, 1.9, null, { flat: PAPER[0] }); p.ball(18.4, 21, 1.3, 1.9, null, { flat: PAPER[0] });
    for (let i = 0; i < 4; i++) p.rect(5, 7 + i * 3, i === 3 ? 6 : 10, 1, INK, 0.75);
    p.ball(14.4, 16.6, 3.2, 3.2, C.purple, { k: 0.1 }); p.dot(13, 15, C.purple[4]); p.dot(14, 17, C.purple[0]); p.dot(15, 17, C.purple[0]);
  });
  /* осколок золотой рамы */
  reg('shard', 12, 12, p => {
    const G = C.gold;
    p.poly([[3, 1], [20, 3], [22, 9], [11, 11], [10, 21], [4, 23], [1, 12]], (x, y) => G[x + y < 10 ? 4 : x + y < 18 ? 3 : x + y < 27 ? 2 : 1]);
    p.inside(q => { q.seg(5, 5, 18, 6.4, G[4], 1.4); q.seg(5, 5, 6, 19, G[4], 1.4); q.seg(8.4, 9, 19, 9.6, G[0], 1.2); q.seg(8.6, 9, 8.6, 21, G[0], 1.2); q.ball(6.4, 6.6, 1.6, 1.6, C.red, { k: 0.2 }); q.dot(6, 6, '#ffe0d0'); q.dot(13, 4, '#ffffff'); q.dot(4, 14, '#ffffff'); });
  });
  /* зачарованная монета */
  reg('coin', 8, 8, p => { const G = C.gold; p.ball(8, 8, 7.2, 7.2, G); p.ball(8, 8, 5.2, 5.2, null, { flat: G[1] }); p.ball(8, 8, 4.4, 4.4, G, { k: 0.15 }); p.inside(q => { q.poly([[8, 4], [9.4, 6.6], [12, 8], [9.4, 9.4], [8, 12], [6.6, 9.4], [4, 8], [6.6, 6.6]], G[0]); q.dot(5, 4, '#ffffff'); q.dot(4, 5, '#ffffff'); }); });

  /* рама из семи осколков: fp0…fp6 — золотые части, fpbase — пустые гнёзда. Размер 36×46 игровых точек. */
  const FW = 72, FH = 92, TH = 12, G = C.gold, D = ramp('#5c5a94', '#14122c', '#b0acd8');
  const piece = (x, y) => { const a = Math.atan2(y - FH / 2, (x - FW / 2) * 1.25), d = Math.hypot(x - FW / 2, y - FH / 2); return ((Math.floor(((a + 0.11 * Math.sin(d * 0.55)) / (Math.PI * 2) + 0.5 + 0.045) * 7) % 7) + 7) % 7; };
  const shade = (x, y, R) => { const dOut = Math.min(x, y, FW - 1 - x, FH - 1 - y), dIn = TH - 1 - dOut, tl = (x === dOut || y === dOut) && !(FW - 1 - x === dOut && y > x) && !(FH - 1 - y === dOut);
    if (dOut < 2) return R[tl ? 4 : 0]; if (dIn < 2) return R[tl ? 0 : 3]; if (dOut === 5 || dOut === 6) return R[((x + y) >> 2) & 1 ? 3 : 1]; return R[tl ? 3 : 2]; };
  const inFrame = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH && Math.min(x, y, FW - 1 - x, FH - 1 - y) < TH;
  for (let k = -1; k < 7; k++) {
    const p = new Pix(FW + 8, FH + 8, 4, 4);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { if (!inFrame(x, y)) continue; const id = piece(x, y);
      if (k < 0) { const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => inFrame(x + i, y + j) && piece(x + i, y + j) !== id); p.put(x, y, A.col(edge ? '#08061a' : shade(x, y, D)), 1); }
      else if (id === k) p.put(x, y, A.col(shade(x, y, G))); }
    if (k >= 0) p.outline('#3c1c08'); add(k < 0 ? 'fpbase' : 'fp' + k, p.canvas(), 4);
  }
  A.FPC = []; /* центр каждого осколка — туда летит найденный */
  for (let k = 0; k < 7; k++) { let sx = 0, sy = 0, n = 0; for (let y = 0; y < FH; y += 2) for (let x = 0; x < FW; x += 2) if (inFrame(x, y) && piece(x, y) === k) { sx += x; sy += y; n++; } A.FPC.push([sx / n / 2, sy / n / 2]); }

  /* лист пергамента для дневника: 208×136 игровых точек, рваный край, пятна */
  const PW = 416, PH = 272, [pc, px] = mk(PW, PH), im = px.createImageData(PW, PH), d = im.data;
  let sd = 77; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const edge = (n, amp) => { const o = []; let v = 0; for (let i = 0; i < n; i++) { v += (r() - 0.5) * 1.6; v *= 0.9; o.push(4 + Math.abs(v) * amp + (r() < 0.06 ? r() * 5 : 0)); } return o; };
  const eT = edge(PW, 2.2), eB = edge(PW, 2.6), eL = edge(PH, 2.2), eR = edge(PH, 2.4);
  const stains = []; for (let i = 0; i < 7; i++) stains.push([r() * PW, r() * PH, 14 + r() * 30]);
  const noise = new Float32Array(53 * 35); for (let i = 0; i < noise.length; i++) noise[i] = r();
  const nz = (x, y) => { const fx = x / 8, fy = y / 8, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, g = (i, j) => noise[(j % 35) * 53 + (i % 53)]; return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v; };
  const band = ['#fbf0c8', '#f4e4b4', '#ecd8a0', '#e0c688', '#cfae6e', '#b48c50', '#8c6434'].map(A.col);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const dl = x - eL[y], dr = PW - 1 - x - eR[y], dt = y - eT[x], db = PH - 1 - y - eB[x], m = Math.min(dl, dr, dt, db), k = (y * PW + x) * 4; if (m < 0) continue;
    let v = 1.6 + (1 - Math.min(1, m / 34)) * 2.6 + (nz(x, y) - 0.5) * 1.5; for (const [sx, sy, sr] of stains) { const q = Math.hypot(x - sx, y - sy) / sr; if (q < 1) v += q > 0.82 ? 0.9 : 0.45; }
    if (m < 2) v = 6; else if (m < 4) v = Math.max(v, 4.6);
    v += ((x ^ y) & 1) * 0.35; /* лёгкая штриховка на границах оттенков */
    const c = band[Math.max(0, Math.min(6, Math.floor(v)))]; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  px.putImageData(im, 0, 0);
  /* тень под листом и сургучная печать с буквой М */
  const [oc, ox] = mk(PW + 16, PH + 16); ox.globalAlpha = 0.45; ox.drawImage(pc, 12, 14); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = '#04020c'; ox.fillRect(0, 0, PW + 16, PH + 16); ox.globalCompositeOperation = 'source-over'; ox.globalAlpha = 1; ox.drawImage(pc, 4, 4);
  const sp = new Pix(52, 52, 2, 2), W = C.purple; sp.ball(24, 24, 22, 21, W); sp.ball(9, 34, 6, 5, W); sp.ball(40, 12, 5, 6, W); sp.ball(24, 24, 15, 15, null, { flat: W[1] }); sp.ball(24, 24, 13.6, 13.6, W, { k: -0.05 });
  sp.inside(q => { q.poly([[15, 32], [15, 16], [19, 16], [24, 24], [29, 16], [33, 16], [33, 32], [29.6, 32], [29.6, 22], [24, 30], [18.4, 22], [18.4, 32]], W[4]); q.ball(14, 12, 5, 2.4, null, { flat: '#ffffff', a: 0.3, rot: -0.6 }); });
  sp.outline('#1c0c40'); ox.drawImage(sp.canvas(), PW - 62, PH - 58);
  A.PARCH = oc;
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
