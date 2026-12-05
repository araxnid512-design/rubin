/* «Круг призыва» — оформление в полном разрешении экрана: небо и даль каждой локации (несколько слоёв, сдвигаются вслед за камерой),
   рамки окон, кнопки, полоски жизни и маны, заголовки настоящим шрифтом. Рисует на любой холст: x, y — в игровых точках, K — точек экрана на игровую. */
(function (root) {
'use strict';
const A = root.ART, SCN = {};
const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; };
/* гребень гор: середина отрезка сдвигается вверх-вниз, всё меньше и меньше */
function ridge(r, n, rough) { const h = new Array(n + 1).fill(0); h[0] = r(); h[n] = r(); for (let step = n; step > 1; step >>= 1) { const amp = rough * step / n; for (let i = 0; i < n; i += step) { const m = i + (step >> 1); h[m] = (h[i] + h[i + step]) / 2 + (r() - 0.5) * amp * 2; } } return h; }
function hills(g, r, w, base, amp, col, rough, n) { const h = ridge(r, n || 64, rough || 0.9); g.fillStyle = col; g.beginPath(); g.moveTo(0, 999); for (let i = 0; i <= (n || 64); i++) g.lineTo(i / (n || 64) * w, base - h[i] * amp); g.lineTo(w, 999); g.fill(); return h; }
const glowDot = (g, x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a === undefined ? 1 : a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const lin = (g, y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; };
/* облачко из нескольких кругов */
function cloud(g, x, y, s, top, bot) { const gr = g.createLinearGradient(0, y - s * 0.6, 0, y + s * 0.3); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.beginPath(); for (const [dx, dy, rr] of [[-0.9, 0.1, 0.45], [-0.4, -0.2, 0.6], [0.2, -0.3, 0.7], [0.8, 0, 0.5], [0, 0.15, 0.55]]) { g.moveTo(x + dx * s + rr * s, y + dy * s); g.arc(x + dx * s, y + dy * s, rr * s, 0, 6.3); } g.fill(); }
/* небо каждой локации: цвета сверху вниз, ночь или день */
const SKY = {
  forest: ['#070a22', '#18204c', '#34406c', '#4c5880'], swamp: ['#061012', '#122a28', '#24423a', '#3c5c44'], desert: ['#24163c', '#6c2c58', '#d0606c', '#f8b468'],
  snow: ['#08102c', '#1c3464', '#4c76a8', '#a4c4e4'], sky: ['#3c7cd8', '#6ca4ec', '#a8d0f8', '#e4f2ff'], volcano: ['#120404', '#3c0c0c', '#8c2410', '#e05818'], shroom: ['#040a16', '#0c1e30', '#163a48', '#24585a'], astral: ['#04020e', '#120830', '#2c1258', '#4c1c74'] };
/* дальний (far) и средний (mid) слои: шире экрана на запас для сдвига */
const M = 70;
function layers(b, W, H, K) { const r = rng(b.length * 977 + 13), w = W + M * 2, [fc, f] = mk(w * K, H * K), [mc, m] = mk(w * K, H * K); f.scale(K, K); m.scale(K, K);
  if (b === 'forest') { hills(f, r, w, H * 0.62, 70, '#1c2450', 0.9); hills(f, r, w, H * 0.7, 40, '#161c40', 0.7);
    for (let i = 0; i < 4; i++) { const x = 30 + r() * (w - 60), y = H * (0.3 + r() * 0.25), s = 18 + r() * 16; m.fillStyle = '#101634'; m.beginPath(); m.moveTo(x - s, y); m.lineTo(x + s, y); m.lineTo(x + s * 0.3, y + s * 0.8); m.lineTo(x - s * 0.4, y + s * 0.7); m.fill();
      for (let j = 0; j < 5; j++) { const tx = x - s * 0.8 + j * s * 0.4, th = 5 + r() * 6; m.beginPath(); m.moveTo(tx - 3, y); m.lineTo(tx, y - th); m.lineTo(tx + 3, y); m.fill(); } } }
  else if (b === 'swamp') { hills(f, r, w, H * 0.66, 30, '#12261f', 0.5); for (let i = 0; i < 14; i++) { const x = r() * w, y = H * 0.6 + r() * 12, h = 14 + r() * 22; f.strokeStyle = '#0c1c18'; f.lineWidth = 1.6; f.beginPath(); f.moveTo(x, y); f.lineTo(x + (r() - 0.5) * 3, y - h); f.stroke();
      for (let j = 0; j < 3; j++) { const yy = y - h * (0.5 + j * 0.2), d = (r() < 0.5 ? -1 : 1) * (4 + r() * 6); f.beginPath(); f.moveTo(x, yy); f.quadraticCurveTo(x + d * 0.6, yy - 4, x + d, yy - 1 + r() * 4); f.stroke(); } }
    hills(m, r, w, H * 0.74, 18, '#0c1a16', 0.4); }
  else if (b === 'desert') { const h = ridge(r, 32, 0.5); f.fillStyle = '#8c3c50'; f.beginPath(); f.moveTo(0, 999); for (let i = 0; i <= 32; i++) { const x = i / 32 * w, top = h[i] > 0.55 ? H * 0.5 - 18 : H * 0.62 - h[i] * 14; f.lineTo(x, top); f.lineTo(x + w / 32 * 0.8, top); } f.lineTo(w, 999); f.fill();
    hills(m, r, w, H * 0.72, 26, '#a4504c', 0.35, 16); }
  else if (b === 'snow') { const h = hills(f, r, w, H * 0.64, 80, '#3c5484', 1.1); f.fillStyle = '#e8f0ff'; for (let i = 1; i < 64; i++) if (h[i] > h[i - 1] && h[i] > h[i + 1] && h[i] > 0.45) { const x = i / 64 * w, y = H * 0.64 - h[i] * 80; f.beginPath(); f.moveTo(x, y); f.lineTo(x - 9, y + 10); f.lineTo(x - 3, y + 7); f.lineTo(x + 1, y + 11); f.lineTo(x + 8, y + 9); f.fill(); }
    hills(m, r, w, H * 0.74, 30, '#24365c', 0.6); m.fillStyle = '#18284a'; for (let i = 0; i < 40; i++) { const x = r() * w, y = H * 0.72 + r() * 10; m.beginPath(); m.moveTo(x - 3, y); m.lineTo(x, y - 9); m.lineTo(x + 3, y); m.fill(); } }
  else if (b === 'sky') { for (let i = 0; i < 5; i++) { const x = 20 + r() * (w - 40), y = H * (0.25 + r() * 0.35), s = 10 + r() * 14; f.fillStyle = 'rgba(120,150,200,.55)'; f.beginPath(); f.moveTo(x - s, y); f.lineTo(x + s, y); f.lineTo(x + s * 0.2, y + s); f.fill(); f.fillStyle = 'rgba(150,200,140,.6)'; f.fillRect(x - s, y - 2, s * 2, 2.5); }
    for (let i = 0; i < 7; i++) cloud(m, r() * w, H * (0.45 + r() * 0.45), 14 + r() * 18, 'rgba(255,255,255,.95)', 'rgba(190,210,240,.85)'); }
  else if (b === 'volcano') { const cx0 = w * 0.62, base = H * 0.66; f.fillStyle = '#2a0c0c'; f.beginPath(); f.moveTo(cx0 - 120, base + 30); f.lineTo(cx0 - 22, base - 60); f.lineTo(cx0 + 18, base - 60); f.lineTo(cx0 + 130, base + 30); f.fill();
    f.strokeStyle = '#ff6a18'; f.lineWidth = 1.4; for (const d of [-1, 1]) { f.beginPath(); f.moveTo(cx0 + d * 6, base - 58); f.quadraticCurveTo(cx0 + d * 18, base - 30, cx0 + d * 40 + r() * 10, base + 10); f.stroke(); }
    glowDot(f, cx0, base - 60, 30, 'rgba(255,120,30,.8)'); hills(f, r, w, H * 0.72, 30, '#200808', 0.9); hills(m, r, w, H * 0.78, 22, '#160404', 1.2); }
  else if (b === 'shroom') { hills(f, r, w, H * 0.7, 26, '#0a1c26', 0.6);
    const mush = (g, x, y, h, cw, col, spot) => { g.fillStyle = col; g.fillRect(x - h * 0.06, y - h, h * 0.12, h); g.beginPath(); g.ellipse(x, y - h, cw, cw * 0.45, 0, Math.PI, 0); g.fill(); g.fillRect(x - cw, y - h - 0.5, cw * 2, 1.5); if (spot) { for (let i = 0; i < 4; i++) glowDot(g, x - cw * 0.6 + i * cw * 0.4, y - h - cw * 0.15, 2.4, spot, 0.7); glowDot(g, x, y - h + 3, cw * 0.9, spot, 0.18); } };
    for (let i = 0; i < 7; i++) mush(f, r() * w, H * 0.72, 40 + r() * 46, 14 + r() * 16, '#0c2632', r() < 0.5 ? 'rgba(120,255,230,.8)' : 'rgba(255,140,230,.7)');
    hills(m, r, w, H * 0.8, 14, '#081420', 0.5); for (let i = 0; i < 9; i++) mush(m, r() * w, H * 0.8, 16 + r() * 22, 7 + r() * 8, '#06101a', r() < 0.5 ? 'rgba(120,255,230,.9)' : 'rgba(255,140,230,.8)'); }
  else if (b === 'astral') { for (let i = 0; i < 9; i++) { const x = r() * w, y = H * (0.2 + r() * 0.6), s = 4 + r() * 9; f.fillStyle = 'rgba(150,110,230,.5)'; f.beginPath(); f.moveTo(x, y - s * 1.6); f.lineTo(x + s * 0.6, y); f.lineTo(x, y + s * 1.6); f.lineTo(x - s * 0.6, y); f.fill(); f.fillStyle = 'rgba(220,200,255,.5)'; f.fillRect(x - 0.5, y - s * 1.4, 1, s * 1.2); }
    for (let i = 0; i < 5; i++) { const x = r() * w, y = H * (0.5 + r() * 0.4), s = 5 + r() * 8; m.fillStyle = '#1c0c3c'; m.beginPath(); m.moveTo(x - s * 2, y); m.lineTo(x + s * 2, y); m.lineTo(x, y + s * 1.8); m.fill(); } }
  return { fc, mc }; }
/* небо со светилами и звёздами — один неподвижный слой */
function skyLayer(b, W, H, K) { const [c, g] = mk(W * K, H * K), r = rng(b.length * 131 + 7); g.scale(K, K); g.fillStyle = lin(g, 0, H, SKY[b]); g.fillRect(0, 0, W, H);
  const night = b === 'forest' || b === 'swamp' || b === 'volcano' || b === 'astral' || b === 'snow' || b === 'shroom';
  if (b === 'astral') { for (const [x, y, rr, col] of [[0.25, 0.3, 60, 'rgba(180,60,200,.35)'], [0.7, 0.2, 70, 'rgba(60,120,220,.3)'], [0.55, 0.6, 80, 'rgba(220,60,140,.22)'], [0.15, 0.7, 50, 'rgba(80,200,220,.2)']]) glowDot(g, x * W, y * H, rr, col); }
  if (night) for (let i = 0; i < (b === 'astral' ? 220 : 120); i++) { const x = r() * W, y = r() * H * (b === 'astral' ? 1 : 0.62), s = r(); g.fillStyle = b === 'volcano' ? 'rgba(255,160,90,' + (0.3 + s * 0.5) + ')' : 'rgba(255,255,255,' + (0.25 + s * 0.7) + ')'; g.fillRect(x, y, s > 0.9 ? 1.2 : 0.6, s > 0.9 ? 1.2 : 0.6); if (s > 0.97) glowDot(g, x + 0.5, y + 0.5, 3, 'rgba(220,220,255,.5)'); }
  if (b === 'forest') { glowDot(g, W * 0.8, H * 0.17, 34, 'rgba(200,210,255,.35)'); g.fillStyle = '#eef0ff'; g.beginPath(); g.arc(W * 0.8, H * 0.17, 9, 0, 6.3); g.fill(); g.fillStyle = 'rgba(160,170,210,.5)'; for (const [dx, dy, rr] of [[-3, -2, 2], [2, 3, 1.5], [3, -3, 1]]) { g.beginPath(); g.arc(W * 0.8 + dx, H * 0.17 + dy, rr, 0, 6.3); g.fill(); } }
  if (b === 'swamp') { glowDot(g, W * 0.24, H * 0.2, 46, 'rgba(210,240,180,.3)'); g.fillStyle = '#e4f4cc'; g.beginPath(); g.arc(W * 0.24, H * 0.2, 13, 0, 6.3); g.fill(); g.fillStyle = '#122a28'; g.beginPath(); g.arc(W * 0.24 + 5, H * 0.2 - 3, 12, 0, 6.3); g.fill(); }
  if (b === 'desert') { glowDot(g, W * 0.3, H * 0.6, 90, 'rgba(255,200,120,.55)'); g.fillStyle = '#ffe8b0'; g.beginPath(); g.arc(W * 0.3, H * 0.6, 18, 0, 6.3); g.fill(); g.fillStyle = 'rgba(200,80,90,.5)'; for (let i = 0; i < 3; i++) g.fillRect(W * 0.3 - 22, H * 0.6 - 4 + i * 6, 44, 1.5); }
  if (b === 'sky') { glowDot(g, W * 0.15, H * 0.1, 80, 'rgba(255,250,220,.8)'); g.fillStyle = 'rgba(255,255,240,.12)'; for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.2; g.beginPath(); g.moveTo(W * 0.15, H * 0.1); g.lineTo(W * 0.15 + Math.cos(a) * 400, H * 0.1 + Math.sin(a) * 400); g.lineTo(W * 0.15 + Math.cos(a + 0.07) * 400, H * 0.1 + Math.sin(a + 0.07) * 400); g.fill(); } }
  if (b === 'astral') { const px = W * 0.82, py = H * 0.22; glowDot(g, px, py, 30, 'rgba(255,170,120,.3)'); const gr = g.createRadialGradient(px - 4, py - 4, 1, px, py, 13); gr.addColorStop(0, '#ffd8b0'); gr.addColorStop(1, '#8c3c5c'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, 13, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(255,220,190,.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(px, py, 24, 5, -0.3, 0, 6.3); g.stroke(); g.fillStyle = '#b8c8ff'; g.beginPath(); g.arc(W * 0.12, H * 0.14, 4, 0, 6.3); g.fill(); }
  if (b === 'shroom') { glowDot(g, W * 0.7, H * 0.16, 60, 'rgba(160,120,255,.3)'); g.fillStyle = '#d8d0ff'; g.beginPath(); g.arc(W * 0.7, H * 0.16, 11, 0, 6.3); g.fill(); g.fillStyle = 'rgba(150,140,220,.6)'; g.beginPath(); g.arc(W * 0.7 + 3, H * 0.16 - 2, 9, 0, 6.3); g.fill(); glowDot(g, W * 0.25, H * 0.3, 90, 'rgba(60,200,180,.12)'); g.fillStyle = '#ffd8f0'; g.beginPath(); g.arc(W * 0.2, H * 0.12, 3.4, 0, 6.3); g.fill(); }
  if (b === 'volcano') { g.fillStyle = 'rgba(40,10,10,.5)'; for (let i = 0; i < 6; i++) cloud(g, r() * W, H * (0.1 + r() * 0.3), 20 + r() * 20, 'rgba(70,24,20,.7)', 'rgba(40,12,12,.6)'); }
  return c; }
const CACHE = {};
/* фон: небо, затем дальний и средний слои со сдвигом от камеры; живое — сияние, дым, облака */
SCN.bg = function (cx, b, W, H, K, t, camx, camy) { b = SKY[b] ? b : 'forest'; const key = b + '|' + W + '|' + K; let C = CACHE[key]; if (!C) { for (const k in CACHE) if (k.startsWith(b + '|')) delete CACHE[k]; C = CACHE[key] = Object.assign({ sky: skyLayer(b, W, H, K) }, layers(b, W, H, K)); }
  cx.drawImage(C.sky, 0, 0, W, H);
  if (b === 'snow') { cx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const gr = cx.createLinearGradient(0, H * 0.05, 0, H * 0.45); gr.addColorStop(0, 'rgba(60,255,170,0)'); gr.addColorStop(0.5, i === 1 ? 'rgba(120,200,255,.12)' : 'rgba(60,255,170,.13)'); gr.addColorStop(1, 'rgba(60,255,170,0)'); cx.fillStyle = gr; cx.beginPath();
      const y0 = H * (0.12 + i * 0.07); cx.moveTo(0, y0); for (let x = 0; x <= W; x += 12) cx.lineTo(x, y0 + Math.sin(x / 60 + t / 90 + i * 2) * 10 + Math.sin(x / 23 + t / 50) * 3); for (let x = W; x >= 0; x -= 12) cx.lineTo(x, y0 + 26 + Math.sin(x / 60 + t / 90 + i * 2 + 0.6) * 12); cx.fill(); } cx.globalCompositeOperation = 'source-over'; }
  const sh = (k, lim) => Math.max(-lim, Math.min(lim, -camx * k)), ox1 = sh(0.05, M - 2) - M, ox2 = sh(0.14, M - 2) - M, oy1 = Math.max(-14, Math.min(14, -camy * 0.04)), oy2 = Math.max(-20, Math.min(20, -camy * 0.1));
  cx.drawImage(C.fc, ox1, oy1, W + M * 2, H);
  if (b === 'volcano') { const x = (W + M * 2) * 0.62 + ox1, y = H * 0.66 - 62 + oy1; for (let i = 0; i < 7; i++) { const k = ((t / 240 + i / 7) % 1), s = 8 + k * 30; cx.globalAlpha = (1 - k) * 0.4; cloud(cx, x + Math.sin(k * 3 + i) * 10 + k * 40, y - k * 80, s, 'rgba(90,60,60,.9)', 'rgba(50,30,30,.9)'); } cx.globalAlpha = 1; }
  if (b === 'sky') { cx.globalAlpha = 0.9; for (let i = 0; i < 4; i++) { const x = ((i * 157 + t * 0.06) % (W + 120)) - 60; cloud(cx, x, H * (0.2 + i * 0.12) + oy1, 16 + i * 4, 'rgba(255,255,255,.8)', 'rgba(200,220,245,.6)'); } cx.globalAlpha = 1; }
  cx.drawImage(C.mc, ox2, oy2, W + M * 2, H);
  if (b === 'swamp') { for (let i = 0; i < 3; i++) { cx.globalAlpha = 0.12; cloud(cx, ((i * 190 + t * 0.1) % (W + 200)) - 100, H * (0.62 + i * 0.06), 40, '#c8e0c0', '#90b090'); } cx.globalAlpha = 1; } };

/* ---------- интерфейс ---------- */
const FR = { gold: ['#fff0b0', '#e0a838', '#8c5c18', '#4c2c08'], blue: ['#d0e0ff', '#7c8cd8', '#3c4488', '#1c1c48'], red: ['#ffd0b0', '#e06040', '#8c2818', '#3c0c08'], green: ['#d0ffd0', '#58c060', '#2c6c2c', '#0c2c10'], grey: ['#d8d8e8', '#8c88a8', '#4c4868', '#24203c'] };
/* окно: тень, бронзовая рамка с отливом, тёмная заливка с градиентом, заклёпки по углам */
SCN.panel = function (cx, x, y, w, h, o) { o = o || {}; const fr = FR[o.frame || 'gold'], fill = o.fill || ['#2a2258', '#141034'], r = Math.min(4, w / 4, h / 4);
  const rr = (x0, y0, w0, h0, r0) => { cx.beginPath(); cx.moveTo(x0 + r0, y0); cx.arcTo(x0 + w0, y0, x0 + w0, y0 + h0, r0); cx.arcTo(x0 + w0, y0 + h0, x0, y0 + h0, r0); cx.arcTo(x0, y0 + h0, x0, y0, r0); cx.arcTo(x0, y0, x0 + w0, y0, r0); cx.closePath(); };
  if (!o.flat) { cx.fillStyle = 'rgba(0,0,0,.45)'; rr(x + 1, y + 1.5, w, h, r); cx.fill(); }
  const gf = cx.createLinearGradient(x, y, x + w * 0.3, y + h); gf.addColorStop(0, fr[0]); gf.addColorStop(0.35, fr[1]); gf.addColorStop(0.7, fr[2]); gf.addColorStop(1, fr[1]); cx.fillStyle = gf; rr(x, y, w, h, r); cx.fill();
  cx.fillStyle = fr[3]; rr(x + 1.2, y + 1.2, w - 2.4, h - 2.4, Math.max(0, r - 1)); cx.fill();
  const gi = cx.createLinearGradient(0, y, 0, y + h); gi.addColorStop(0, typeof fill === 'string' ? fill : fill[0]); gi.addColorStop(1, typeof fill === 'string' ? fill : fill[1]); cx.fillStyle = gi; rr(x + 1.8, y + 1.8, w - 3.6, h - 3.6, Math.max(0, r - 1.5)); cx.fill();
  if (o.alpha === undefined) { cx.fillStyle = 'rgba(255,255,255,.07)'; cx.fillRect(x + 2.5, y + 2.2, w - 5, Math.min(h * 0.4, 6)); }
  if (!o.noRivets && w > 24 && h > 14) for (const [px, py] of [[x + 2.4, y + 2.4], [x + w - 2.4, y + 2.4], [x + 2.4, y + h - 2.4], [x + w - 2.4, y + h - 2.4]]) { cx.fillStyle = fr[2]; cx.beginPath(); cx.arc(px, py, 1.5, 0, 6.3); cx.fill(); cx.fillStyle = fr[0]; cx.beginPath(); cx.arc(px - 0.3, py - 0.3, 0.7, 0, 6.3); cx.fill(); } };
/* кнопка: цвет по смыслу, лёгкий блик, подсветка, если ждёт нажатия */
const BT = { red: ['#c0402c', '#5c1410'], green: ['#3c9c48', '#103c18'], blue: ['#4c5cc8', '#181c5c'], purple: ['#6c3cb0', '#24104c'], dim: ['#3c3858', '#1c1830'], gold: ['#b88020', '#4c2c08'] };
SCN.button = function (cx, x, y, w, h, kind, glow) { if (glow) { cx.globalAlpha = 0.35 + 0.25 * glow; SCN.glowRect(cx, x, y, w, h, '#ffd060'); cx.globalAlpha = 1; } SCN.panel(cx, x, y, w, h, { fill: BT[kind] || BT.dim, frame: kind === 'dim' ? 'grey' : 'gold' }); cx.fillStyle = 'rgba(255,255,255,.14)'; cx.fillRect(x + 3, y + 3, w - 6, (h - 6) * 0.45); };
SCN.glowRect = function (cx, x, y, w, h, c) { cx.save(); cx.shadowColor = c; cx.shadowBlur = 8 * (cx.getTransform ? cx.getTransform().a : 2); cx.fillStyle = c; cx.fillRect(x + 2, y + 2, w - 4, h - 4); cx.restore(); };
/* полоска: жизнь, мана; с бликом и делениями */
SCN.bar = function (cx, x, y, w, h, k, c0, c1) { k = Math.max(0, Math.min(1, k)); cx.fillStyle = '#08061a'; cx.fillRect(x - 0.6, y - 0.6, w + 1.2, h + 1.2); cx.fillStyle = '#241c40'; cx.fillRect(x, y, w, h);
  if (k > 0) { const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c0); g.addColorStop(1, c1); cx.fillStyle = g; cx.fillRect(x, y, w * k, h); cx.fillStyle = 'rgba(255,255,255,.3)'; cx.fillRect(x, y, w * k, h * 0.35); }
  cx.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 10; i++) cx.fillRect(x + w * i / 10, y, 0.4, h); };
/* заголовок: книжный шрифт, золотой градиент, тёмная обводка и мягкое свечение */
const FONT = '"Noto Serif", "Georgia", "Times New Roman", "DejaVu Serif", serif';
SCN.font = FONT;
SCN.title = function (cx, s, x, y, size, o) { o = o || {}; cx.save(); cx.font = (o.weight || '700') + ' ' + size + 'px ' + FONT; cx.textAlign = o.align || 'center'; cx.textBaseline = 'top'; const K = cx.getTransform ? cx.getTransform().a : 2;
  let w = cx.measureText(s).width; if (o.max && w > o.max) { const k = o.max / w; cx.font = (o.weight || '700') + ' ' + (size * k) + 'px ' + FONT; size *= k; w = o.max; }
  const cols = o.colors || ['#fff8d0', '#ffd860', '#c07818'], g = cx.createLinearGradient(0, y, 0, y + size); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  if (o.glow !== false) { cx.shadowColor = o.glowColor || 'rgba(255,170,40,.55)'; cx.shadowBlur = size * 0.5 * K; }
  cx.lineJoin = 'round'; cx.lineWidth = Math.max(1, size * 0.14); cx.strokeStyle = o.stroke || '#2a1404'; cx.strokeText(s, x, y); cx.shadowBlur = 0; cx.fillStyle = g; cx.fillText(s, x, y); cx.restore(); return w; };
/* тень под фигурой: мягкое пятно */
SCN.shadow = function (cx, x, y, rx, ry, a) { cx.save(); cx.globalAlpha = a; cx.translate(x, y); cx.scale(1, ry / rx); const g = cx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(8,4,20,.9)'); g.addColorStop(0.6, 'rgba(8,4,20,.5)'); g.addColorStop(1, 'rgba(8,4,20,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, rx, 0, 6.3); cx.fill(); cx.restore(); };
/* затемнение по краям экрана */
SCN.vignette = function (cx, W, H, a) { const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,2,14,' + (a || 0.55) + ')'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); };
/* вращающийся магический круг (заставка, выбор стихии) */
SCN.circle = function (cx, x, y, r, t, c) { cx.save(); cx.translate(x, y); cx.scale(1, 0.5); cx.strokeStyle = c; cx.lineWidth = 1.2; cx.globalAlpha = 0.7; cx.beginPath(); cx.arc(0, 0, r, 0, 6.3); cx.stroke(); cx.beginPath(); cx.arc(0, 0, r * 0.82, 0, 6.3); cx.stroke();
  cx.rotate(t / 160); cx.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 2.513; if (i) cx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); else cx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); } cx.stroke();
  cx.rotate(-t / 80); cx.fillStyle = c; for (let i = 0; i < 12; i++) { const a = i * 0.5236; cx.fillRect(Math.cos(a) * r * 0.91 - 1, Math.sin(a) * r * 0.91 - 1, 2, 2); } cx.restore(); };

/* прибой: пена у берега воды, светящийся край лавы, мерцание пустоты. e — стороны клетки, за которыми суша:
   1 — слева вверху, 2 — справа вверху, 4 — справа внизу, 8 — слева внизу. ph — своя фаза у каждой клетки */
const SHORE = {
  water: { lines: [[0.03, 0, 0.9, '240,250,255', 0.8], [0.13, 0.14, 0.6, '220,244,255', 0.5]] },
  swamp: { lines: [[0.03, 0, 0.9, '196,224,160', 0.55], [0.14, 0.12, 0.5, '170,210,150', 0.35]] },
  snow: { lines: [[0.02, 0, 1.5, '244,251,255', 0.9], [0.15, 0.1, 0.6, '210,236,255', 0.5]] },
  shroom: { hot: 1, lines: [[0.03, 0, 1, '140,255,230', 0.6], [0.13, 0.14, 0.7, '255,150,230', 0.35]] },
  sky: { lines: [[0.04, 0, 2.6, '255,255,255', 0.35], [0.06, 0.12, 1, '255,255,255', 0.6]] },
  volcano: { crust: 'rgba(36,8,6,.7)', hot: 1, lines: [[0.05, 0, 1.4, '255,224,96', 0.85], [0.14, 0.12, 1, '255,120,32', 0.5]] },
  astral: { hot: 1, lines: [[0.03, 0, 1.2, '140,220,255', 0.55], [0.12, 0.16, 0.8, '200,120,255', 0.4]] } };
SCN.shore = function (cx, bio, X, Y, e, t, ph) { const st = SHORE[bio] || SHORE.water, cX = X, cY = Y + 8, P = [[X - 16, Y + 8], [X, Y], [X + 16, Y + 8], [X, Y + 16]];
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  const path = (i, k, wob) => { const [ax, ay] = P[i], [bx, by] = P[(i + 1) & 3]; cx.beginPath(); for (let j = 0; j <= 6; j++) { const u = j / 6, kk = k + (wob ? Math.sin(j * 2.1 + t / 9 + ph) * 0.025 * (j && j < 6 ? 1 : 0) : 0), x = ax + (bx - ax) * u, y = ay + (by - ay) * u, px = x + (cX - x) * kk, py = y + (cY - y) * kk; if (j) cx.lineTo(px, py); else cx.moveTo(px, py); } cx.stroke(); };
  if (st.crust) { cx.strokeStyle = st.crust; cx.lineWidth = 1.4; for (let i = 0; i < 4; i++) if (e & (1 << i)) path(i, 0.01, 0); }
  if (st.hot) cx.globalCompositeOperation = 'lighter';
  for (const [k0, amp, w, rgb, a] of st.lines) { const wave = 0.5 + 0.5 * Math.sin(t / 24 + ph), k = k0 + amp * wave; cx.lineWidth = w; cx.strokeStyle = 'rgba(' + rgb + ',' + (a * (amp ? 1.1 - wave * 0.6 : (st.hot ? 0.8 + 0.2 * Math.sin(t / 7 + ph) : 1))).toFixed(3) + ')'; for (let i = 0; i < 4; i++) if (e & (1 << i)) path(i, k, 1); }
  cx.globalCompositeOperation = 'source-over'; };
/* мелочи на земле: трава, цветы, грибы, камешки, кости, льдинки, угли, кристаллы. Каждая рисуется один раз в полном разрешении и берётся из запаса */
const E2 = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.3); g.fill(); };
const BL = (g, x, y, dx, h, w, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x + dx * 0.3, y - h * 0.6, x + dx, y - h); g.quadraticCurveTo(x + dx * 0.3 + w * 0.4, y - h * 0.5, x + w, y); g.fill(); };
const PG = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
const grass = (A2, B2, C2) => g => { BL(g, -3, 0, -3, 5, 0.7, A2); BL(g, 2, 0, 3, 5.5, 0.7, A2); BL(g, -1, 0, -1, 7, 0.8, B2); BL(g, 1, 0, 1.5, 6, 0.7, C2); BL(g, 4, 0, 4.5, 3.5, 0.6, B2); };
const shroom = (cap, dots, stem) => g => { for (const [x, s] of [[-2.5, 1], [2, 0.7]]) { g.fillStyle = stem; g.fillRect(x - 0.6 * s, -3.4 * s, 1.2 * s, 3.4 * s); E2(g, x, -3.6 * s, 2.6 * s, 1.7 * s, cap); E2(g, x - 0.6 * s, -4.2 * s, 1.1 * s, 0.6 * s, dots); } };
const flowers = (cols) => g => { [[-3, 4.5], [0.5, 6], [3.5, 3.8]].forEach(([x, h], i) => { g.strokeStyle = '#3c8c3c'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 0.6, -h / 2, x, -h); g.stroke(); const c = cols[i % cols.length]; for (let a = 0; a < 5; a++) E2(g, x + Math.cos(a * 1.26) * 1.1, -h + Math.sin(a * 1.26) * 0.8, 0.9, 0.7, c); E2(g, x, -h, 0.6, 0.5, '#fff4a0'); }); BL(g, -1, 0, -2, 2.5, 0.6, '#4ca844'); BL(g, 2, 0, 3, 2.2, 0.6, '#58b84c'); };
const pebbles = (c0, c1, c2) => g => { for (const [x, y, r] of [[-3, -0.5, 1.9], [1.5, -0.2, 1.4], [3.6, -1.2, 0.9], [-0.6, -2.2, 1]]) { E2(g, x, y, r, r * 0.65, c0); E2(g, x - r * 0.15, y - r * 0.15, r * 0.8, r * 0.5, c1); E2(g, x - r * 0.35, y - r * 0.3, r * 0.35, r * 0.2, c2); } };
const shards = (c0, c1, c2) => g => { for (const [x, h, w, d] of [[-2.5, 6, 1.4, -0.8], [0.5, 8, 1.6, 0.6], [3, 4.5, 1.2, 1]]) { PG(g, [[x - w, 0], [x + d, -h], [x + w, 0]], c0); PG(g, [[x - w * 0.2, 0], [x + d, -h], [x + w, 0]], c1); g.strokeStyle = c2; g.lineWidth = 0.4; g.beginPath(); g.moveTo(x - w * 0.6, -0.4); g.lineTo(x + d, -h); g.stroke(); } };
const DECO = {
  forest: [grass('#2c7c34', '#58b84c', '#8cdc68'), flowers(['#ffd040', '#ff7cb8', '#f8f8ff']), shroom('#d83c2c', '#fff4e8', '#f0e4d0'), grass('#347c2c', '#4ca844', '#b8f080'), flowers(['#8cb8ff', '#ffffff', '#ffd040'])],
  swamp: [g => { for (const [x, h, d] of [[-2.5, 8, -1], [0, 10, 0.5], [2.5, 7, 1.4]]) { g.strokeStyle = '#6c8c3c'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + d, -h); g.stroke(); E2(g, x + d * 0.8, -h + 1.6, 0.8, 1.8, '#6c4428'); } BL(g, -1, 0, -3, 4, 0.7, '#5c7c3c'); BL(g, 1, 0, 3, 4, 0.7, '#7c9c4c'); },
    shroom('#58d8c8', '#e0fff8', '#c8d8c0'), g => { E2(g, 0, -1, 5, 1.8, '#1c3830'); E2(g, -0.5, -1.2, 4, 1.3, '#2c5048'); E2(g, -1.5, -1.6, 1.5, 0.4, 'rgba(200,255,230,.6)'); }, grass('#4c6c34', '#7c9c4c', '#b8d078')],
  desert: [pebbles('#7c5434', '#c89464', '#fff0c8'), g => { g.strokeStyle = '#8c6440'; g.lineWidth = 0.5; for (const [dx, h] of [[-4, 5], [-1.5, 6.5], [1.5, 6], [4, 4.5], [0, 7.5]]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(dx * 0.4, -h * 0.5, dx, -h); g.stroke(); } },
    g => { g.strokeStyle = '#f4ecd8'; g.lineCap = 'round'; g.lineWidth = 1; g.beginPath(); g.moveTo(-4, -0.5); g.lineTo(3, -2.5); g.moveTo(-3, -2.5); g.lineTo(4, -0.5); g.stroke(); for (const [x, y] of [[-4, -0.5], [3, -2.5], [-3, -2.5], [4, -0.5]]) E2(g, x, y, 0.9, 0.8, '#fff8e8'); }, pebbles('#a0643c', '#e0a868', '#fff4d0')],
  snow: [shards('#3c6cb8', '#a8dcfc', '#ffffff'), g => { E2(g, 0, -1.2, 5, 2.4, '#8ca4d8'); E2(g, -0.6, -1.8, 4.4, 2, '#e8f0fc'); E2(g, -1.6, -2.6, 2, 0.8, '#ffffff'); }, grass('#7c94b8', '#c0d4ec', '#ffffff'), shards('#5c4ca8', '#c0b8f8', '#ffffff')],
  sky: [flowers(['#ffffff', '#fff0a0', '#c8e0ff']), g => { E2(g, 0, -2, 5, 1.8, 'rgba(255,255,255,.55)'); E2(g, 1.5, -3, 3, 1.4, 'rgba(255,255,255,.7)'); }, g => { PG(g, [[-3, 0], [-2, -3], [2, -3.5], [3.5, 0]], '#c0c4e4'); PG(g, [[-2, -3], [2, -3.5], [3.5, 0], [0.5, 0]], '#e8ecfc'); g.fillStyle = '#e8b830'; g.fillRect(-0.4, -2.6, 0.8, 0.8); }, grass('#5c9c5c', '#8cd88c', '#d8ffd0')],
  volcano: [shards('#1c1424', '#4c3c5c', '#ff8030'), g => { E2(g, 0, -1, 4.5, 1.8, '#4c3c40'); E2(g, -0.5, -1.6, 3.4, 1.3, '#6c5c60'); E2(g, -1, -2.1, 1.6, 0.6, '#988488'); }, g => { g.strokeStyle = '#ff6010'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-5, -1); g.lineTo(-1.5, -2.2); g.lineTo(0.5, -1); g.lineTo(4.5, -2.4); g.stroke(); g.strokeStyle = '#ffe080'; g.lineWidth = 0.35; g.stroke(); }, pebbles('#1c1018', '#3c2c38', '#a08890')],
  shroom: [shroom('#58e8d0', '#e0fff8', '#d8d0c0'), shroom('#d070f0', '#fff0ff', '#e0d4c8'), grass('#2c5c4c', '#4c8c6c', '#98d8b0'), g => { for (const [x, y] of [[-3, -3], [1, -5], [3, -2], [-1, -1.5]]) { g.globalAlpha = 0.85; E2(g, x, y, 1, 1, '#a0fff0'); } g.globalAlpha = 1; }],
  astral: [shards('#5c1070', '#f060c8', '#ffe0f8'), shards('#103c70', '#58c8f0', '#e0ffff'), g => { g.fillStyle = '#ffffff'; PG(g, [[0, -7], [0.6, -4.6], [3, -4], [0.6, -3.4], [0, -1], [-0.6, -3.4], [-3, -4], [-0.6, -4.6]], '#fff8d0'); E2(g, 0, -4, 0.8, 0.8, '#ffffff'); }, pebbles('#2c2058', '#6c58b0', '#d8c8ff')] };
const DC = {};
SCN.deco = function (cx, bio, X, Y, i, flip, K) { const L = DECO[bio] || DECO.forest, n = ((i % L.length) + L.length) % L.length, key = bio + n + (flip ? 'f' : '') + K; let c = DC[key];
  if (!c) { const [cc, g] = mk(20 * K, 14 * K); g.scale(K, K); g.translate(10, 12); if (flip) g.scale(-1, 1); E2(g, 0, 0.2, 4.5, 1.4, 'rgba(0,0,0,.22)'); L[n](g); c = DC[key] = cc; }
  cx.drawImage(c, X - 10, Y - 12, 20, 14); };
root.ART.SCN = SCN;
})(typeof globalThis !== 'undefined' ? globalThis : window);
