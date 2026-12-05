/* Графика «Сбежавшего портрета» в духе мультяшных 16-битных игр. Экран рисуется вдвое подробнее прежнего (512×448),
   у каждой краски пять оттенков — от глубокой тени до блика, свет падает слева сверху. Всё нарисовано кодом:
   фигуры собираются из шаров, «колбасок» и многоугольников с тенями, поверх — цветной контур. Чужих картинок нет. */
(function (root) {
'use strict';
const Z = 2;
const hx = s => [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
const CC = {}, col = c => typeof c === 'string' ? (CC[c] || (CC[c] = hx(c))) : c;
const mix = (a, b, t) => { a = col(a); b = col(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const css = c => { c = col(c); return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; };
/* пять оттенков краски: тени уходят в холодный фиолетовый, свет — в тёплый кремовый */
const ramp = (base, sh, hl) => { const S = sh || '#1a1238', H = hl || '#fff4d4'; return [mix(base, S, 0.66), mix(base, S, 0.36), col(base), mix(base, H, 0.34), mix(base, H, 0.7)]; };
const LX = -0.49, LY = -0.64, LZ = 0.59;
const band = l => l > 0.86 ? 4 : l > 0.5 ? 3 : l > 0.02 ? 2 : l > -0.4 ? 1 : 0;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

/* холст из точек: фигуры с объёмом */
class Pix {
  constructor(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox || 0; this.oy = oy || 0; this.d = new Uint8ClampedArray(w * h * 4); this.clip = false; }
  put(x, y, c, a) { x += this.ox; y += this.oy; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const k = (y * this.w + x) * 4, d = this.d; if (this.clip && !d[k + 3]) return;
    if (a === undefined || a >= 1 || !d[k + 3]) { d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = a === undefined ? 255 : Math.max(d[k + 3], a * 255); } else { d[k] += (c[0] - d[k]) * a; d[k + 1] += (c[1] - d[k + 1]) * a; d[k + 2] += (c[2] - d[k + 2]) * a; } }
  has(x, y) { x += this.ox; y += this.oy; return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  lit(x, y, nx, ny, d2, rmp, o) { if (o.cut && o.cut(x, y)) return; if (o.flat) return this.put(x, y, col(o.flat), o.a); const z = Math.sqrt(Math.max(0, 1 - d2)), l = nx * LX + ny * LY + z * LZ + (o.k || 0); this.put(x, y, (o.pick ? o.pick(x, y) : rmp)[band(l)], o.a); }
  /* шар (эллипс) */
  ball(cx, cy, rx, ry, rmp, o) { o = o || {}; const R = Math.max(rx, ry) + 1, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0);
    for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, ux = (dx * cs + dy * sn) / rx, uy = (-dx * sn + dy * cs) / ry, d2 = ux * ux + uy * uy; if (d2 > 1) continue; this.lit(x, y, ux * cs - uy * sn, ux * sn + uy * cs, d2, rmp, o); } return this; }
  /* «колбаска» от точки к точке, толщина может меняться */
  cap(x1, y1, x2, y2, r1, r2, rmp, o) { o = o || {}; const R = Math.max(r1, r2) + 1, vx = x2 - x1, vy = y2 - y1, L2 = vx * vx + vy * vy || 1e-6;
    for (let y = Math.floor(Math.min(y1, y2) - R); y <= Math.ceil(Math.max(y1, y2) + R); y++) for (let x = Math.floor(Math.min(x1, x2) - R); x <= Math.ceil(Math.max(x1, x2) + R); x++) {
      const px = x + 0.5 - x1, py = y + 0.5 - y1, t = Math.max(0, Math.min(1, (px * vx + py * vy) / L2)), r = r1 + (r2 - r1) * t, dx = px - vx * t, dy = py - vy * t, d2 = (dx * dx + dy * dy) / (r * r); if (d2 > 1) continue;
      if (o.stripe) { const s = Math.floor(t * Math.sqrt(L2) / o.stripe[1] + (o.stripe[2] || 0)) & 1; this.lit(x, y, dx / r, dy / r, d2, s ? o.stripe[0] : rmp, o); } else this.lit(x, y, dx / r, dy / r, d2, rmp, o); } return this; }
  /* многоугольник; c — цвет или функция (x, y) → цвет */
  poly(pts, c, o) { o = o || {}; let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } const f = typeof c === 'function' ? c : null, cc = f ? null : col(c);
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const yc = y + 0.5, xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) { if (o.cut && o.cut(x, y)) continue; this.put(x, y, f ? col(f(x, y)) : cc, o.a); } } return this; }
  rect(x, y, w, h, c, a) { c = col(c); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(Math.round(x) + i, Math.round(y) + j, c, a); return this; }
  dot(x, y, c, a) { this.put(Math.round(x), Math.round(y), col(c), a); return this; }
  seg(x1, y1, x2, y2, c, w) { return this.cap(x1, y1, x2, y2, (w || 1) / 2 + 0.01, (w || 1) / 2 + 0.01, null, { flat: c }); }
  ring(cx, cy, r, c, w) { w = w || 0.62; c = col(c); for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if (Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r) < w) this.put(x, y, c); return this; }
  inside(fn) { this.clip = true; fn(this); this.clip = false; return this; }
  /* цветной контур: темнее той краски, к которой прилегает */
  outline(dark) { const w = this.w, h = this.h, d = this.d, src = new Uint8ClampedArray(d), D = col(dark || '#120c26');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (src[k + 3] > 127) continue; let n = 0, r = 0, g = 0, b = 0;
      for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = (Y * w + X) * 4; if (src[q + 3] > 127) { n++; r += src[q]; g += src[q + 1]; b += src[q + 2]; } }
      if (n) { d[k] = D[0] + (r / n - D[0]) * 0.22; d[k + 1] = D[1] + (g / n - D[1]) * 0.22; d[k + 2] = D[2] + (b / n - D[2]) * 0.22; d[k + 3] = 255; } } return this; }
  canvas() { const [c, x] = mk(this.w, this.h); x.putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
}
function flip(c) { const [f, x] = mk(c.width, c.height); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return f; }
function rotC(c, a) { const [f, x] = mk(c.width, c.height); x.imageSmoothingEnabled = false; x.translate(c.width / 2, c.height / 2); x.rotate(a); x.drawImage(c, -c.width / 2, -c.height / 2); return f; }
function whiten(c) { const [o, x] = mk(c.width, c.height); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fcfcfc'; x.fillRect(0, 0, c.width, c.height); return o; }
const S = {}, F = {}, PAD = {}, W = {};
function add(name, c, pad) { S[name] = c; F[name] = flip(c); PAD[name] = pad || 0; return c; }
/* спрайт: размер в игровых точках (вдвое мельче экранных), поля вокруг, рисунок в экранных точках от левого верхнего угла клетки */
function reg(name, lw, lh, fn, o) { o = o || {}; const pad = o.pad === undefined ? 4 : o.pad, p = new Pix(lw * Z + pad * 2, lh * Z + pad * 2, pad, pad); fn(p); if (!o.raw) p.outline(o.dark); return add(name, p.canvas(), pad); }
const white = (name, fl) => { const k = name + (fl ? '|f' : ''); return W[k] || (W[k] = whiten((fl ? F : S)[name])); };
/* простые помощники для рисования прямо на холсте */
const R = (x, c, a, b, w, h) => { x.fillStyle = typeof c === 'string' ? c : css(c); x.fillRect(a, b, w, h); };
function ell(x, c, cx, cy, rx, ry) { x.fillStyle = typeof c === 'string' ? c : css(c); for (let j = -ry; j <= ry; j++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01)))); x.fillRect(Math.round(cx - hw), Math.round(cy + j), hw * 2 + 1, 1); } }
function line(x, c, x0, y0, x1, y1) { x.fillStyle = typeof c === 'string' ? c : css(c); const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); }
/* сочность: усиливает насыщенность и чуть поднимает яркость готовой картинки */
const gradeRGB = (r, g, b, sat, gain) => { const l = r * 0.3 + g * 0.59 + b * 0.11; return [(l + (r - l) * sat) * gain, (l + (g - l) * sat) * gain, (l + (b - l) * sat) * gain].map(v => Math.max(0, Math.min(255, Math.round(v)))); };
const graded = new WeakSet();
function grade(c, sat, gain) { if (!c || graded.has(c)) return c; graded.add(c); const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const r = d[i], g = d[i + 1], b = d[i + 2], l = r * 0.3 + g * 0.59 + b * 0.11; d[i] = (l + (r - l) * sat) * gain; d[i + 1] = (l + (g - l) * sat) * gain; d[i + 2] = (l + (b - l) * sat) * gain; } x.putImageData(im, 0, 0); return c; }
let sd = 99; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, seed = v => { sd = v; };

/* краски */
const C = {
  skin: ramp('#f4bf96', '#7c2c40', '#fff2e0'), robe: ramp('#3b4078', '#100c28', '#b8c4ff'), black: ramp('#2e2c42', '#08060f', '#8f98d0'), ginger: ramp('#ec7a2a', '#6c1c14', '#ffe08c'), brown: ramp('#8e5028', '#2c120c', '#f0bc78'),
  gold: ramp('#f4bc28', '#8c3a0a', '#fffbd0'), red: ramp('#dc3a2a', '#580c2c', '#ffb48c'), steel: ramp('#a4acc8', '#2c2c4c', '#ffffff'), iron: ramp('#5c6484', '#14142c', '#c8d4f8'), wood: ramp('#c47a34', '#4a1c14', '#ffdc98'),
  green: ramp('#4cb83c', '#0c3840', '#e4ff88'), leaf: ramp('#2c9450', '#082c38', '#b8f890'), purple: ramp('#8a5ce4', '#24105c', '#e4d0ff'), orange: ramp('#f27c1c', '#7c1c14', '#ffe478'), white: ramp('#eef0fa', '#5460a4', '#ffffff'),
  shoe: ramp('#74401f', '#1c0c10', '#e0a070'), grey: ramp('#50506e', '#12101f', '#b4b8e0'), blue: ramp('#3c8cf0', '#101c6c', '#c8f0ff'), pink: ramp('#f078c8', '#5c1060', '#ffe0f8'), wine: ramp('#7c2444', '#1c0820', '#f098a8'),
  stone: ramp('#8c90ac', '#24243c', '#f0f4ff'), cyan: ramp('#58e8d8', '#0c4868', '#f0ffff'), cream: ramp('#f4e8c8', '#6c4838', '#ffffff'), lime: ramp('#b4f030', '#1c5c1c', '#ffffc8'),
};
const K = '#16102a';
root.ART = { grade, gradeRGB, Z, S, F, PAD, C, K, Pix, ramp, mix, col, css, mk, add, reg, flip, rotC, white, R, ell, line, rnd, seed, TH: {} };
})(typeof globalThis !== 'undefined' ? globalThis : window);
