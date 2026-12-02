'use strict';
// ===== Отрисовка: небо, параллакс, земля, базы, бойцы, пришельцы, эффекты =====
let bg = null;
const THEMES = {
  suburb:     {sky: ['#1c2742', '#6b5a70', '#e08a58'], sun: '#ffd49a', sunX: .78, sunY: .62, far: '#2c3142', mid: '#3a3c46', g1: '#5c5238', g2: '#2a2519', lane: '#6e6145', haze: '224,140,96', ship: .8},
  highway:    {sky: ['#16202f', '#46586a', '#aaa596'], sun: '#f0ecd8', sunX: .3, sunY: .35, far: '#2a3240', mid: '#3b424b', g1: '#4a4a46', g2: '#222226', lane: '#38383b', road: 1, haze: '170,175,170', ship: .9},
  industrial: {sky: ['#221c18', '#5c4636', '#c07a3a'], sun: '#ffb060', sunX: .2, sunY: .55, far: '#2c2620', mid: '#3a3028', g1: '#4c4234', g2: '#221d17', lane: '#57493a', haze: '210,130,60', ship: 1},
  port:       {sky: ['#101c2c', '#284658', '#7ea6ac'], sun: '#e0f0f0', sunX: .82, sunY: .3, far: '#1c2834', mid: '#283442', g1: '#42484c', g2: '#1e2428', lane: '#4c5256', haze: '130,170,180', ship: 1.1},
  desert:     {sky: ['#2a2242', '#a65e4a', '#f4b472'], sun: '#fff0c0', sunX: .7, sunY: .66, far: '#6a4a3e', mid: '#7e5e3e', g1: '#b48c5c', g2: '#6a4e30', lane: '#c49c6a', haze: '240,170,110', ship: 1.2},
  mega:       {sky: ['#0c0a1a', '#2a1a3c', '#6c3858'], sun: '#ff70b0', sunX: .22, sunY: .28, far: '#1a1828', mid: '#232030', g1: '#38343e', g2: '#16141c', lane: '#2c2a32', road: 1, haze: '180,80,160', ship: 1.35, night: 1, tall: 1.6},
  winter:     {sky: ['#1c2638', '#5a6a80', '#c4ccd6'], sun: '#f4f6ff', sunX: .35, sunY: .4, far: '#4a5464', mid: '#5c6676', g1: '#d4dae2', g2: '#8a96a4', lane: '#bcc6d0', haze: '215,225,240', ship: 1.15, snow: 1},
  forest:     {sky: ['#121c18', '#34503e', '#90a878'], sun: '#f0f0c0', sunX: .7, sunY: .45, far: '#1e2c24', mid: '#24362a', g1: '#3c4a2c', g2: '#1a2214', lane: '#4a5234', haze: '120,150,110', ship: 1.2},
  alien:      {sky: ['#08120a', '#1a361a', '#5c8c2a'], sun: '#c0ff60', sunX: .5, sunY: .3, far: '#132210', mid: '#1c3218', g1: '#2c3a1e', g2: '#10180c', lane: '#384824', haze: '140,220,80', ship: 2.1, night: 1, alien: 1},
};
const BACK = {
  suburb: ['car', 'hedge', 'barrier', 'crates', 'stump', 'sandbag', 'fence'],
  highway: ['car', 'car', 'barrier', 'hedge', 'sign', 'cones'],
  industrial: ['barrels', 'crates', 'hedge', 'pipe', 'car', 'sandbag'],
  port: ['crates', 'barrels', 'bollard', 'hedge', 'container'],
  desert: ['hedge', 'sandbag', 'barrels', 'car', 'rock'],
  mega: ['car', 'barrier', 'hedge', 'sign', 'crates'],
  alien: ['growth', 'growth', 'rock', 'hedge', 'car'],
  winter: ['car', 'hedge', 'barrier', 'sandbag', 'crates', 'rock'],
  forest: ['stump', 'log', 'rock', 'hedge', 'sandbag', 'log'],
};
function hexMul(hex, f) { const n = parseInt(hex.slice(1, 7), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0')).join(''); }

// ---------- помощники ----------
let HIT = false, CHAR = false;
const C = c => HIT ? '#ffffff' : CHAR ? '#26231f' : c;
function shade(hex, f) {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255) | 0, g = clamp(((n >> 8) & 255) * f, 0, 255) | 0, b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}
function rgba(hex, a) { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
const hsh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
function poly(g, p, c) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = c; g.fill(); }
function rr(g, x, y, w, h, r, c) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); }
function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = c; g.fill(); }
function ell(g, x, y, rx, ry, c, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot, 0, 6.2832); g.fillStyle = c; g.fill(); }
function ln(g, pts, w, c) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
const glowCache = {};
function glow(g, x, y, r, col, a = 1) {
  let s = glowCache[col];
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = 64;
    const q = s.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(.3, rgba(col, .55)); gr.addColorStop(1, rgba(col, 0));
    q.fillStyle = gr; q.fillRect(0, 0, 64, 64); glowCache[col] = s;
  }
  const o = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = ga * clamp(a, 0, 1);
  g.drawImage(s, x - r, y - r, r * 2, r * 2);
  g.globalCompositeOperation = o; g.globalAlpha = ga;
}
let QUAL = 1; // 1 — полная графика, 0 — быстрая (для слабых телефонов)
function eye(g, x, y, r, col) { if (HIT || CHAR) return circ(g, x, y, r, C(col)); circ(g, x, y, r, col); if (QUAL) glow(g, x, y, r * 3.2, col, .8); }
function mflash(g, x, y, s) {
  const o = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
  poly(g, [x - 2 * s, y - 2 * s, x + 9 * s, y, x - 2 * s, y + 2 * s, x + 1 * s, y], '#ffe7a0');
  poly(g, [x, y - 5 * s, x + 3 * s, y, x, y + 5 * s, x - 1 * s, y], '#fff3c8');
  g.globalCompositeOperation = o;
  glow(g, x + 2 * s, y, 14 * s, '#ffc060', .9);
}

// ---------- процедурные текстуры: создаются один раз, дальше только заливка узором ----------
// плавный бесшовный шум (сумма октав), значения 0..1
function noiseField(w, h, cells, oct, seed) {
  const out = new Float32Array(w * h); let amp = 1, tot = 0, s = seed | 0 || 1;
  for (let o = 0; o < oct; o++) {
    const cx = cells << o, cy = Math.max(1, Math.round(cells * h / w)) << o, lat = new Float32Array(cx * cy);
    for (let i = 0; i < lat.length; i++) { s = (s * 16807) % 2147483647; lat[i] = s / 2147483647; }
    for (let y = 0; y < h; y++) {
      const fy = y / h * cy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % cy;
      for (let x = 0; x < w; x++) {
        const fx = x / w * cx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cx;
        const a = lat[y0 * cx + x0], b = lat[y0 * cx + x1], c = lat[y1 * cx + x0], d = lat[y1 * cx + x1], t = a + (b - a) * sx;
        out[y * w + x] += amp * (t + (c + (d - c) * sx - t) * sy);
      }
    }
    tot += amp; amp *= .5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
// раскраска шума: f(n, x, y, px) пишет в px = [r, g, b, a]
function noiseCanvas(w, h, cells, oct, seed, f) {
  const c = mkCanvas(w, h), q = c.getContext('2d'), id = q.createImageData(w, h), n = noiseField(w, h, cells, oct, seed), px = [0, 0, 0, 0], d = id.data;
  for (let i = 0; i < w * h; i++) { f(n[i], i % w, (i / w) | 0, px); d[i * 4] = px[0]; d[i * 4 + 1] = px[1]; d[i * 4 + 2] = px[2]; d[i * 4 + 3] = px[3]; }
  q.putImageData(id, 0, 0); return c;
}
const TEX = {};
function patScaled(g, c, k) { const p = g.createPattern(c, 'repeat'); try { if (k !== 1 && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().scale(k)); } catch (e) {} return p; }
// металл: зерно, царапины, грязь и ржавчина — поверх брони техники
function metalPat(g) {
  if (!QUAL || HIT || CHAR) return null;
  const m = gcache(g); if (m.has('metal')) return m.get('metal');
  if (!TEX.metal) {
    const c = noiseCanvas(128, 128, 4, 4, 77, (n, x, y, p) => { const k = n - .5; if (k < 0) { p[0] = 30; p[1] = 26; p[2] = 18; p[3] = Math.min(255, -k * 300); } else { p[0] = 230; p[1] = 230; p[2] = 210; p[3] = k * 90; } });
    const q = c.getContext('2d'); let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    q.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const x = r() * 128, y = r() * 128, l = 2 + r() * 9, a = r() * 6.28; q.strokeStyle = r() < .6 ? 'rgba(235,235,215,.35)' : 'rgba(10,10,8,.35)'; q.lineWidth = .7; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .4); q.stroke(); }
    for (let i = 0; i < 7; i++) { const x = r() * 128, y = r() * 128; q.fillStyle = 'rgba(110,60,24,.22)'; q.beginPath(); q.ellipse(x, y, 3 + r() * 6, 2 + r() * 3, r() * 3, 0, 6.28); q.fill(); }
    TEX.metal = c;
  }
  const p = patScaled(g, TEX.metal, .45); m.set('metal', p); return p;
}
// кожа пришельцев: пятна-клетки и прожилки
function alienPat(g) {
  if (!QUAL || HIT || CHAR) return null;
  const m = gcache(g); if (m.has('alien')) return m.get('alien');
  if (!TEX.alien) {
    const c = noiseCanvas(128, 128, 6, 3, 131, (n, x, y, p) => { const v = Math.abs(Math.sin(n * 18)); p[0] = 10; p[1] = 0; p[2] = 16; p[3] = v < .25 ? (1 - v * 4) * 170 : 0; });
    const q = c.getContext('2d'); let s = 9; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { const x = r() * 128, y = r() * 128; q.fillStyle = r() < .5 ? 'rgba(255,220,255,.18)' : 'rgba(0,0,0,.25)'; q.beginPath(); q.arc(x, y, .8 + r() * 2.2, 0, 6.28); q.fill(); }
    TEX.alien = c;
  }
  const p = patScaled(g, TEX.alien, .4); m.set('alien', p); return p;
}
function texOver(g, p, a) { if (!p) return; g.save(); g.globalAlpha *= a; g.fillStyle = p; g.fill(); g.restore(); }
// земля: комья, камни, трещины, колеи, трава — свой набор для каждой темы
function groundTex(T, theme, r) {
  const W2 = 1024, H2 = 320, k = 2; // 2 текселя на единицу мира; высота с запасом, чтобы узор не повторялся на экране
  const sand = theme === 'desert', snow = !!T.snow, alien = !!T.alien, road = !!T.road;
  const c = noiseCanvas(W2, H2, road ? 40 : 18, road ? 3 : 4, 1 + Math.floor(r() * 9999), (n, x, y, p) => {
    let v = n - .5;
    if (sand) v += Math.sin(y * .22 + n * 5) * .05; // песчаная рябь вдоль поля
    if (v < 0) { if (snow) { p[0] = 110; p[1] = 132; p[2] = 165; p[3] = -v * 140; } else { p[0] = 12; p[1] = 10; p[2] = 6; p[3] = Math.min(255, -v * (road ? 170 : sand ? 140 : 210)); } }
    else { p[0] = snow ? 255 : 240; p[1] = snow ? 255 : 232; p[2] = snow ? 255 : 210; p[3] = v * (snow ? 120 : 80); }
  });
  const q = c.getContext('2d'); q.scale(k, k); q.lineCap = 'round';
  const U = W2 / k, V = H2 / k;
  // колеи вдоль дороги / разметка асфальта
  if (!road) for (const y0 of [10.5, 29.5]) { q.fillStyle = sand ? 'rgba(80,50,20,.12)' : 'rgba(0,0,0,.16)'; q.fillRect(0, y0, U, 3.2); q.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < U; x += 3) q.fillRect(x, y0 + .4, 1.2, 2.4); }
  else { for (let i = 0; i < 6; i++) { const x = r() * U, y = 4 + r() * 34; q.fillStyle = 'rgba(0,0,0,.25)'; q.beginPath(); q.ellipse(x, y, 6 + r() * 14, 2 + r() * 4, 0, 0, 6.28); q.fill(); } } // пятна масла
  // трещины
  for (let i = 0; i < (road ? 26 : 14); i++) {
    let x = r() * U, y = r() * V; q.strokeStyle = road ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.3)'; q.lineWidth = .5; q.beginPath(); q.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += r() * 9 - 2; y += r() * 5 - 2.5; q.lineTo(x, y); }
    q.stroke();
  }
  // камни с тенью и бликом
  if (!snow) for (let i = 0; i < 90; i++) {
    const x = r() * U, y = r() * V, s = .5 + r() * (road ? 1 : 1.8);
    q.fillStyle = 'rgba(0,0,0,.35)'; q.beginPath(); q.ellipse(x + .4, y + .35, s, s * .65, 0, 0, 6.28); q.fill();
    q.fillStyle = alien ? 'rgba(120,70,130,.5)' : sand ? 'rgba(200,170,120,.55)' : 'rgba(150,140,120,.5)'; q.beginPath(); q.ellipse(x, y, s, s * .62, 0, 0, 6.28); q.fill();
    q.fillStyle = 'rgba(255,255,240,.25)'; q.beginPath(); q.ellipse(x - s * .3, y - s * .25, s * .4, s * .25, 0, 0, 6.28); q.fill();
  }
  // трава, снежные искры, жилы улья
  if (!road && !sand && !snow && !alien) for (let i = 0; i < 160; i++) {
    const x = r() * U, y = r() < .3 ? r() * 8 : 40 + r() * (V - 40); q.strokeStyle = r() < .5 ? 'rgba(110,140,50,.55)' : 'rgba(70,96,34,.55)'; q.lineWidth = .45;
    q.beginPath(); for (let j = 0; j < 3; j++) { q.moveTo(x + j * .6, y); q.lineTo(x + j * .6 + r() * 1.6 - .8, y - 1.5 - r() * 2.4); } q.stroke();
  }
  if (snow) for (let i = 0; i < 260; i++) { q.fillStyle = 'rgba(255,255,255,.55)'; q.fillRect(r() * U, r() * V, .5, .5); }
  if (alien) for (let i = 0; i < 18; i++) { let x = r() * U, y = r() * V; q.strokeStyle = 'rgba(150,40,170,.35)'; q.lineWidth = .8; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 6; j++) { x += r() * 10 - 3; y += r() * 6 - 3; q.lineTo(x, y); } q.stroke(); }
  return c;
}
// облако: мягкий пушистый ком из шума с плавным краем
function cloudSprite(col) {
  const key = 'cloud' + col; if (TEX[key]) return TEX[key];
  const n = parseInt(col.slice(1, 7), 16), R = n >> 16 & 255, G = n >> 8 & 255, Bc = n & 255;
  const c = noiseCanvas(256, 112, 4, 4, 303, (v, x, y, p) => {
    const dx = (x - 128) / 128, dy = (y - 62) / 52, fall = Math.max(0, 1 - dx * dx - dy * dy * 1.3);
    const a = Math.max(0, (v - .38) * 2.4) * fall; p[0] = Math.min(255, R + 18 * v); p[1] = Math.min(255, G + 18 * v); p[2] = Math.min(255, Bc + 18 * v); p[3] = Math.min(255, a * 200);
  });
  TEX[key] = c; return c;
}
// бетон для зданий: зерно и потёки от дождя
function concreteTex() {
  if (TEX.concrete) return TEX.concrete;
  const c = noiseCanvas(128, 128, 5, 4, 911, (n, x, y, p) => { const v = n - .5; if (v < 0) { p[0] = 0; p[1] = 0; p[2] = 0; p[3] = -v * 260; } else { p[0] = 255; p[1] = 250; p[2] = 235; p[3] = v * 120; } });
  const q = c.getContext('2d'); let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 22; i++) { const x = r() * 128, y = r() * 128, l = 10 + r() * 40; const gr = q.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = gr; q.fillRect(x, y, .8 + r() * 1.5, l); }
  TEX.concrete = c; return c;
}
// спрайты вместо градиентов, которые раньше создавались каждый кадр
function beamSprite() {
  if (TEX.beam) return TEX.beam;
  const c = mkCanvas(64, 256), q = c.getContext('2d'), gr = q.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, 'rgba(220,230,255,.16)'); gr.addColorStop(1, 'rgba(220,230,255,0)');
  q.fillStyle = gr; q.beginPath(); q.moveTo(32, 256); q.lineTo(0, 0); q.lineTo(64, 0); q.fill();
  TEX.beam = c; return c;
}
function scorchSprite() {
  if (TEX.scorch) return TEX.scorch;
  const c = mkCanvas(64, 64), q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(10,8,6,.75)'); gr.addColorStop(1, 'rgba(10,8,6,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
  TEX.scorch = c; return c;
}

// ---------- генерация фона ----------
function genBg(theme, night) {
  let T = THEMES[theme];
  if (night && !T.night) T = Object.assign({}, T, {sky: ['#05070e', '#121828', hexMul(T.sky[2], .42)], sun: '#e4ecff', sunY: .26, far: hexMul(T.far, .62), mid: hexMul(T.mid, .62),
    g1: hexMul(T.g1, .62), g2: hexMul(T.g2, .62), lane: hexMul(T.lane, .62), haze: '60,70,110', night: 1, ship: T.ship * 1.1});
  const r = seeded([...theme].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const pk = a => a[Math.floor(r() * a.length)];
  const o = {T, theme, far: [], mid: [], back: [], fore: [], stars: [], clouds: [], cols: [], cracks: [], veins: []};
  for (let i = 0; i < 120; i++) o.stars.push({x: r(), y: r() * .7, s: r() * 1.3 + .3, p: r() * 6});
  for (let i = 0; i < 9; i++) o.clouds.push({x: r() * 5000, y: .06 + r() * .32, s: .6 + r() * 1.3});
  for (let x = -100; x < WORLD * .12 + 7000;) { const w = 26 + r() * 80; o.far.push({x, w, h: (40 + r() * 120) * (T.tall || 1), b: r() < .3, v: r()}); x += w + r() * 24 - 6; }
  for (let i = 0; i < 5; i++) o.cols.push({x: r() * (WORLD * .12 + 2500), h: 40 + r() * 80, v: r()});
  for (let x = -100; x < WORLD * .35 + 6500;) { const it = midItem(theme, x, r, pk); o.mid.push(it); x += it.w + it.gap; }
  for (let x = X0 + 150; x < X1 - 120; x += 110 + r() * 170) o.back.push({x, t: pk(BACK[theme]), v: r()});
  for (let x = X1 - 380; x < X1 - 10; x += 40 + r() * 60) o.back.push({x, t: 'growth', v: r()});
  o.back.sort((a, b) => a.x - b.x);
  for (let x = X0 + 90; x < X1 + 60; x += 140 + r() * 240) o.fore.push({x, t: pk(['rubble', 'wire', 'tire', 'rubble', 'plank']), v: r()});
  for (let i = 0; i < 9; i++) { const p = [r() * 170, -r() * 170]; const c = [p[0], p[1]]; for (let j = 0; j < 4; j++) { p[0] += r() * 24 - 12; p[1] += r() * 22 - 5; c.push(p[0], p[1]); } o.cracks.push(c); }
  for (let i = 0; i < 9; i++) o.veins.push([r() * 60 + 10, 30 - r() * 20, r() * 200 - 40, -r() * 160, 40 + r() * 170, -60 - r() * 150, 30 + r() * 180, -r() * 200]);
  o.gtex = groundTex(T, theme, r); o.pat = null; o.midAnim = o.mid.filter(it => MID_ANIM.has(it.t));
  o.rain = !T.snow && (theme === 'forest' || theme === 'port' || (night && theme === 'highway')) ? Array.from({length: 130}, () => ({x: r(), y: r(), s: .7 + r() * .6})) : null;
  o.flakes = T.snow ? Array.from({length: 90}, () => ({x: r(), y: r(), s: .6 + r() * 1.6, p: r() * 6})) : null;
  o.ash = T.snow || o.rain ? null : Array.from({length: 40}, () => ({x: r(), y: r(), s: .5 + r() * 1.3, p: r() * 6, e: r() < .35}));
  return o;
}
function midItem(th, x, r, pk) {
  const it = (t, w, h, gap) => ({x, t, w, h, gap, v: r()});
  switch (th) {
    case 'suburb': { const t = pk(['house', 'house', 'house', 'tree', 'tree', 'pole']); return t === 'house' ? it(t, 58 + r() * 50, 36 + r() * 30, 8 + r() * 40) : t === 'tree' ? it(t, 26, 40 + r() * 40, r() * 30) : it(t, 6, 72, 30 + r() * 60); }
    case 'highway': { const t = pk(['over', 'board', 'lamp', 'lamp', 'car', 'house']); return t === 'over' ? it(t, 240 + r() * 120, 64, 30 + r() * 60) : t === 'board' ? it(t, 64, 80, 30 + r() * 60) : t === 'house' ? it(t, 80, 48, 20) : it(t, t === 'car' ? 36 : 8, 70, 30 + r() * 50); }
    case 'industrial': { const t = pk(['factory', 'factory', 'chimney', 'tanks']); return t === 'factory' ? it(t, 110 + r() * 100, 50 + r() * 40, 10 + r() * 40) : t === 'chimney' ? it(t, 18, 130 + r() * 60, 10 + r() * 40) : it(t, 70, 40, 20 + r() * 30); }
    case 'port': { const t = pk(['crane', 'containers', 'containers', 'ship', 'warehouse']); return t === 'crane' ? it(t, 90, 150 + r() * 40, 10 + r() * 40) : t === 'ship' ? it(t, 260, 60, 30 + r() * 50) : t === 'warehouse' ? it(t, 120, 50, 20) : it(t, 90 + r() * 60, 0, 10 + r() * 30); }
    case 'desert': { const t = pk(['hangar', 'dune', 'dune', 'tower', 'wreck']); return t === 'hangar' ? it(t, 150, 60, 30 + r() * 60) : t === 'dune' ? it(t, 180 + r() * 120, 20 + r() * 25, -40) : t === 'tower' ? it(t, 36, 90, 40 + r() * 60) : it(t, 110, 30, 40 + r() * 60); }
    case 'mega': { const t = pk(['sky', 'sky', 'sky', 'sky2']); return it(t, 44 + r() * 50, 120 + r() * 170, 4 + r() * 20); }
    case 'winter': { const t = pk(['house', 'pine', 'pine', 'pine', 'pole']); return t === 'house' ? it(t, 58 + r() * 50, 36 + r() * 30, 8 + r() * 40) : t === 'pine' ? it(t, 30, 50 + r() * 50, r() * 20) : it(t, 6, 72, 30 + r() * 60); }
    case 'forest': { const t = pk(['pine', 'pine', 'pine', 'pine', 'tree']); return t === 'pine' ? it(t, 30, 60 + r() * 70, -8 + r() * 16) : it(t, 26, 50 + r() * 40, r() * 10); }
    case 'alien': { const t = pk(['spire', 'spire', 'pod', 'arch']); return t === 'arch' ? it(t, 140, 110, 20 + r() * 40) : t === 'pod' ? it(t, 50, 40, 20 + r() * 40) : it(t, 30 + r() * 30, 100 + r() * 160, 10 + r() * 40); }
  }
}

// ---------- небо и дальние планы ----------
function drawSky() {
  const T = bg.T, g = ctx;
  if (bg.bakeKey !== bakeKeyNow()) bakeLayers();
  g.fillStyle = bg.skyG; g.fillRect(0, 0, W, H);
  if (T.night) for (const s of bg.stars) { g.globalAlpha = (T.night ? .8 : .35) * (.5 + .5 * Math.sin(time * 2 + s.p)); g.fillStyle = '#fff'; g.fillRect(((s.x * W * 1.4 - camX * zoom * .01) % W + W) % W, s.y * groundY, s.s, s.s); }
  g.globalAlpha = 1;
  if (T.night) for (let i = 0; i < 3; i++) { // прожекторы
    const bx = ((i * 900 + 300 - camX * .12) * zoom * .7 % (W + 400) + W + 400) % (W + 400) - 200, by = groundY - 10 * zoom, a = -1.57 + Math.sin(time * .25 + i * 2.1) * .55, L = groundY * 1.3;
    g.save(); g.translate(bx, by); g.rotate(a + Math.PI / 2); g.drawImage(beamSprite(), -L * .06, -L, L * .12, L); g.restore();
  }
  // солнце / планета
  const sx = W * T.sunX - camX * zoom * .02, sy = groundY * T.sunY, sr = 46 * zoom;
  glow(g, sx, sy, sr * 4, T.sun, .55);
  circ(g, sx, sy, sr, rgba(T.sun, .92));
  if (T.alien) { g.save(); g.beginPath(); g.arc(sx, sy, sr, 0, 6.28); g.clip(); ell(g, sx - sr * .3, sy + sr * .2, sr * .9, sr * .25, 'rgba(60,120,20,.35)', -.3); ell(g, sx + sr * .2, sy - sr * .4, sr * .7, sr * .15, 'rgba(60,120,20,.3)', -.3); g.restore(); }
  // облака дыма
  for (const c of bg.clouds) {
    const x = ((c.x - camX * .05 + time * 6 * c.s) % (W / zoom + 600)) * zoom - 300 * zoom, y = c.y * groundY, s = 120 * c.s * zoom;
    g.globalAlpha = .62; g.drawImage(cloudSprite(T.sky[1]), x - s, y - s * .5, s * 2, s * .9); g.globalAlpha = 1;
  }
  drawShip(g);
}
function drawShip(g) {
  const T = bg.T, s = zoom * T.ship * .75, sx = W * .56 - camX * zoom * .035, sy = groundY * (T.alien ? .2 : .14) + Math.sin(time * .35) * 4 * zoom;
  g.save(); g.translate(sx, sy); g.scale(s, s);
  glow(g, 0, 18, 90, '#80ff60', .25 + .1 * Math.sin(time * 1.5));
  poly(g, [-230, 0, -170, -18, -60, -30, -20, -44, 30, -44, 70, -30, 190, -14, 250, 0, 190, 14, 60, 22, -60, 22, -180, 14], '#120e18');
  poly(g, [-170, -18, -60, -30, -20, -44, 30, -44, 70, -30, -20, -24], '#1e1828');
  for (let i = -9; i <= 9; i++) { const a = .5 + .5 * Math.sin(time * 3 - i * .5); circ(g, i * 21, 12, 2.4, `rgba(140,255,90,${.3 + a * .7})`); }
  ln(g, [-20, -44, -26, -66], 2, '#120e18'); ln(g, [30, -44, 40, -72], 2, '#120e18');
  circ(g, 40, -72, 2, Math.sin(time * 4) > 0 ? '#ff4060' : '#401018');
  g.globalAlpha = .38; poly(g, [-230, 0, -170, -18, -60, -30, -20, -44, 30, -44, 70, -30, 190, -14, 250, 0, 190, 14, 60, 22, -60, 22, -180, 14], T.sky[1]); g.globalAlpha = 1;
  if (T.alien) { const bgr = g.createLinearGradient(0, 22, 0, 400); bgr.addColorStop(0, 'rgba(150,255,80,.28)'); bgr.addColorStop(1, 'rgba(150,255,80,0)'); g.fillStyle = bgr; poly(g, [-30, 22, 30, 22, 90, 420, -90, 420], bgr); }
  g.restore();
}
function drawFar() {
  const T = bg.T, g = ctx, s = zoom * .7, hz = groundY - 14 * zoom, par = .12;
  g.fillStyle = T.far;
  for (const c of bg.cols) { // столбы дыма над городом
    const x = (c.x - camX * par) * s;
    if (x < -200 || x > W + 200) continue;
    for (let i = 0; i < 12; i++) {
      const k = ((time * .12 + i / 12 + c.v) % 1), y = hz - (c.h + k * 260) * s, r = (12 + k * 46) * s;
      g.globalAlpha = .22 * (1 - k); circ(g, x + Math.sin(k * 4 + c.v * 9) * 14 * s + k * 40 * s, y, r, '#2a2624');
    }
    g.globalAlpha = 1;
  }
  blitStrip(bg.farS);
}
function drawAmb() {
  const g = ctx, hz = groundY - 14 * zoom;
  for (const j of B.bgJets) {
    const x = (j.dir > 0 ? j.x : 1 - j.x) * W, y = j.y * groundY, s = zoom * .6 * j.s, d = j.dir;
    const cg = g.createLinearGradient(x - d * 260 * s, 0, x, 0); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(230,230,230,.22)');
    g.fillStyle = cg; g.fillRect(Math.min(x, x - d * 260 * s), y - 1, 260 * s, 2);
    g.save(); g.translate(x, y); g.scale(d * s, s); poly(g, [-20, 0, -14, -3, 14, -3, 22, 0, 14, 2, -14, 2], 'rgba(30,32,36,.75)'); poly(g, [-2, -2, -12, -12, -6, -12, 6, -2], 'rgba(30,32,36,.75)'); poly(g, [-16, -2, -22, -9, -18, -9, -11, -2], 'rgba(30,32,36,.75)'); g.restore();
  }
  for (const a of B.amb) {
    const k = a.t / a.life, x = a.sx * W, f = (1 - k) * (k < .15 ? k / .15 : 1);
    glow(g, x, hz - 8 * zoom, 70 * a.s * zoom, '#ffb060', f * .8);
    g.fillStyle = `rgba(255,220,150,${f * .6})`; g.fillRect(x - 1, hz - 30 * zoom * a.s, 2, 22 * zoom * a.s);
  }
}
function drawMid() {
  const T = bg.T, g = ctx, s = zoom * .85, hz = groundY - 14 * zoom, par = .35;
  blitStrip(bg.midS);
  for (const it of bg.midAnim) {
    const x = (it.x - camX * par) * s;
    if (x + it.w * s < -60 || x > W + 60) continue;
    g.save(); g.translate(x, hz); g.scale(s, s); midAnim(g, it, T); g.restore();
  }
}
function win(g, x, y, w, h, lit, T) { g.fillStyle = lit ? (T.night ? 'rgba(255,190,110,.75)' : 'rgba(255,200,130,.35)') : 'rgba(0,0,0,.35)'; g.fillRect(x, y, w, h); }
function midDraw(g, it, T) {
  const c = T.mid, lt = shade(c, 1.18), dk = shade(c, .78), w = it.w, h = it.h, v = it.v;
  switch (it.t) {
    case 'house': {
      g.fillStyle = c; g.fillRect(0, -h, w, h);
      if (v < .3) poly(g, [-4, -h, w * .3, -h - w * .3, w * .5, -h - w * .12, w * .62, -h - w * .26, w + 4, -h], dk);
      else poly(g, [-4, -h, w / 2, -h - w * .34, w + 4, -h], dk);
      if (T.snow) poly(g, [-4, -h, w / 2, -h - w * .34, w + 4, -h, w + 2, -h + 3, w / 2, -h - w * .3, -2, -h + 3], '#e8eef4');
      g.fillStyle = dk; g.fillRect(w * .7, -h - w * .3, 7, 14);
      for (let i = 0; i < 3; i++) win(g, 8 + i * (w - 16) / 3, -h + 10, 9, 9, hsh(it.x, i) > .65, T);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(w * .42, -16, 10, 16);
      break;
    }
    case 'tree':
      ln(g, [13, 0, 13, -h * .55], 4, dk);
      if (v < .45) { ln(g, [13, -h * .4, 3, -h * .8], 2.5, dk); ln(g, [13, -h * .5, 24, -h * .9], 2.5, dk); ln(g, [13, -h * .55, 14, -h], 2, dk); }
      else { circ(g, 13, -h * .7, 13, c); circ(g, 6, -h * .55, 9, c); circ(g, 21, -h * .58, 10, c); circ(g, 13, -h * .82, 8, lt); }
      break;
    case 'pine': {
      ln(g, [15, 0, 15, -h * .3], 4, dk);
      for (let i = 0; i < 4; i++) { const y = -h * (.2 + i * .2), ww = 16 - i * 3; poly(g, [15 - ww, y, 15, y - h * .32, 15 + ww, y], i % 2 ? c : lt); if (T.snow) poly(g, [15 - ww * .5, y - h * .16, 15, y - h * .32, 15 + ww * .5, y - h * .16], 'rgba(235,242,248,.85)'); }
      break;
    }
    case 'pole': ln(g, [3, 0, 3, -h], 2.5, dk); ln(g, [-8, -h + 8, 14, -h + 8], 2, dk); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, -h + 8); g.quadraticCurveTo(40, -h + 26, 90, -h + 8); g.stroke(); break;
    case 'over':
      g.fillStyle = dk; g.fillRect(30, -h + 10, 14, h - 10); g.fillRect(w - 44, -h + 10, 14, h - 10);
      if (v < .4) { g.fillStyle = c; g.fillRect(0, -h, w * .42, 12); g.fillRect(w * .58, -h, w * .42, 12); ln(g, [w * .42, -h + 6, w * .47, -h + 22], 1.5, dk); ln(g, [w * .58, -h + 6, w * .54, -h + 20], 1.5, dk); }
      else { g.fillStyle = c; g.fillRect(0, -h, w, 12); }
      g.fillStyle = lt; g.fillRect(0, -h - 4, w, 3);
      break;
    case 'board': ln(g, [12, 0, 12, -h + 30], 3, dk); ln(g, [52, 0, 52, -h + 30], 3, dk); g.fillStyle = c; g.fillRect(0, -h, w, 32); g.fillStyle = 'rgba(200,90,60,.25)'; g.fillRect(4, -h + 4, w * .5, 24); g.fillStyle = 'rgba(230,220,200,.2)'; g.fillRect(w * .58, -h + 8, w * .34, 6); break;
    case 'lamp': ln(g, [4, 0, 4, -h], 2.5, dk); ln(g, [4, -h, 18, -h + 4], 2, dk); if (T.night && v > .4) glow(g, 18, -h + 8, 22, '#ffc070', .7); break;
    case 'car': rr(g, 0, -12, w, 9, 3, dk); rr(g, 7, -18, w - 16, 7, 3, dk); break;
    case 'factory': {
      g.fillStyle = c; g.fillRect(0, -h, w, h);
      g.beginPath(); g.moveTo(0, -h); for (let i = 0; i < w; i += 22) { g.lineTo(i + 16, -h - 14); g.lineTo(i + 22, -h); } g.fillStyle = dk; g.fill();
      for (let i = 0; i < Math.floor(w / 18); i++) win(g, 6 + i * 18, -h * .6, 10, 6, hsh(it.x, i) > .75, T);
      ln(g, [w * .2, -h * .3, w * .8, -h * .3], 3, dk);
      break;
    }
    case 'chimney': {
      poly(g, [0, 0, 3, -h, 15, -h, 18, 0], c);
      g.fillStyle = 'rgba(180,60,40,.45)'; g.fillRect(3, -h + 8, 12, 6); g.fillRect(3, -h + 22, 12, 6);
      break;
    }
    case 'tanks': for (let i = 0; i < 2; i++) { g.fillStyle = i ? dk : c; g.fillRect(i * 34, -h, 30, h); ell(g, i * 34 + 15, -h, 15, 5, lt); } ln(g, [30, -h * .5, 34, -h * .5], 3, dk); break;
    case 'crane':
      g.strokeStyle = dk; g.lineWidth = 2;
      g.beginPath(); g.moveTo(20, 0); g.lineTo(26, -h); g.moveTo(34, 0); g.lineTo(30, -h);
      for (let y = 0; y > -h; y -= 14) { g.moveTo(20 - y * .03, y); g.lineTo(34 + y * .02, y - 14); } g.stroke();
      g.fillStyle = c; g.fillRect(-20, -h - 6, w + 30, 6); g.fillRect(14, -h - 18, 22, 12);
      break;
    case 'containers': {
      const cols = ['#5a3a30', '#2e4a5a', '#5a5030', '#3a5236', '#5a2e3a'];
      for (let i = 0; i < Math.floor(w / 30); i++) for (let j = 0; j < 1 + Math.floor(hsh(it.x, i) * 3); j++) {
        g.fillStyle = cols[Math.floor(hsh(i, j + it.x) * 5)]; g.fillRect(i * 30, -14 - j * 14, 29, 13);
        g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 3; k < 29; k += 4) g.fillRect(i * 30 + k, -13 - j * 14, 1, 11);
      }
      break;
    }
    case 'ship': poly(g, [0, -18, w, -24, w - 20, 0, 18, 0], dk); g.fillStyle = c; g.fillRect(w * .62, -h, 44, h - 22); g.fillRect(w * .66, -h - 18, 10, 20); for (let i = 0; i < 4; i++) win(g, w * .64 + i * 10, -h + 10, 6, 5, hsh(it.x, i) > .5, T); break;
    case 'warehouse': g.fillStyle = c; g.fillRect(0, -h * .6, w, h * .6); g.beginPath(); g.ellipse(w / 2, -h * .6, w / 2, h * .4, 0, Math.PI, 0); g.fillStyle = dk; g.fill(); break;
    case 'hangar': {
      g.beginPath(); g.ellipse(w / 2, 0, w / 2, h, 0, Math.PI, 0); g.fillStyle = c; g.fill();
      g.strokeStyle = dk; g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(w / 2, 0, w / 2 * i / 6, h, 0, Math.PI * 1.5, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.ellipse(w / 2, 0, w * .25, h * .55, 0, Math.PI, 0); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill();
      break;
    }
    case 'dune': g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(w * .4, -h * 2, w, 2); g.fillStyle = lt; g.fill(); break;
    case 'tower': g.fillStyle = c; g.fillRect(12, -h + 20, 12, h - 20); poly(g, [0, -h + 20, 36, -h + 20, 30, -h, 6, -h], dk); g.fillStyle = T.night ? 'rgba(140,220,255,.5)' : 'rgba(180,220,230,.35)'; g.fillRect(6, -h + 6, 24, 8); break;
    case 'wreck': ell(g, 50, -10, 44, 9, c, -.06); poly(g, [86, -14, 108, -36, 112, -34, 98, -8], dk); poly(g, [30, -10, 52, -12, 70, 4, 40, 4], dk); break;
    case 'sky2': case 'sky': {
      g.fillStyle = c; g.fillRect(0, -h, w, h);
      if (it.t === 'sky2') poly(g, [0, -h, w / 2, -h - 30, w, -h], c);
      if (v < .25) poly(g, [w * .2, -h - 1, w * .5, -h + 24, w * .8, -h - 1], T.sky[1]);
      if (!it.wins) { it.wins = [[], []]; for (let yy = 8; yy < h - 6; yy += 9) for (let xx = 5; xx < w - 5; xx += 8) if (hsh(it.x + xx, yy) > .62) it.wins[hsh(yy, it.x + xx) > .3 ? 0 : 1].push(xx, yy); }
      for (let k = 0; k < 2; k++) { const a = it.wins[k]; g.beginPath(); for (let i = 0; i < a.length; i += 2) g.rect(a[i], -h + a[i + 1], 4, 4); g.fillStyle = k ? 'rgba(140,210,255,.5)' : 'rgba(255,190,120,.6)'; g.fill(); }
      ln(g, [w / 2, -h, w / 2, -h - 18], 1.5, dk);
      break;
    }
    case 'spire': {
      const bend = (v - .5) * 30;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w * .2 + bend, -h * .6, w / 2 + bend, -h); g.quadraticCurveTo(w * .8 + bend, -h * .6, w, 0); g.fillStyle = c; g.fill();
      for (let i = 0; i < 3; i++) circ(g, w / 2 + bend * (i / 3), -h * (.3 + i * .2), 2, 'rgba(160,255,80,.6)');
      break;
    }
    case 'pod': ell(g, w / 2, -h / 2, w / 2, h / 2, c); break;
    case 'arch': g.lineWidth = 14; g.strokeStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(0, -h * 1.3, w, -h * 1.3, w, 0); g.stroke(); break;
  }
}

// анимированные детали зданий поверх запечённой полосы
const MID_ANIM = new Set(['chimney', 'crane', 'sky', 'sky2', 'spire', 'pod']);
function midAnim(g, it, T) {
  const dk = shade(T.mid, .78), w = it.w, h = it.h, v = it.v;
  switch (it.t) {
    case 'chimney': for (let i = 0; i < 8; i++) { const k = (time * .15 + i / 8 + v) % 1; g.globalAlpha = .3 * (1 - k); circ(g, 9 + k * 70, -h - 10 - k * 110, 8 + k * 30, '#3a3430'); } g.globalAlpha = 1; break;
    case 'crane': { const y = -h + 60 + Math.sin(time * .5 + v * 9) * 4; ln(g, [w - 10, -h, w - 10, y], 1, dk); g.fillStyle = dk; g.fillRect(w - 18, y, 16, 10); break; }
    case 'sky': case 'sky2': circ(g, w / 2, -h - 18, 1.8, Math.sin(time * 3 + v * 9) > 0 ? '#ff3040' : '#401018'); break;
    case 'spire': glow(g, w / 2 + (v - .5) * 30, -h, 14, '#a0ff50', .5 + .3 * Math.sin(time * 2 + v * 9)); break;
    case 'pod': glow(g, w / 2, -h / 2, 26, '#90ff40', .35 + .2 * Math.sin(time * 2 + v * 7)); break;
  }
}
// ---------- запекание фона: небо и широкие полосы дальнего города и ближних зданий ----------
const bakeKeyNow = () => [W, H, dpr, zoom, groundY, bg.theme, bg.T.night ? 1 : 0].join('|');
function bakeStrip(items, par, s, q, hz, drawItem, texA, hazeH, hazeA, hazeTop, extra) {
  const u0 = -60 * par - 90 / s, u1 = (WORLD - viewW + 60) * par + (W + 90) / s, cw = (u1 - u0) * s;
  const vis = items.filter(it => { const x = (it.x - u0) * s; return x + (it.w || 80) * s > -90 && x < cw + 90; });
  let top = hz - hazeH; for (const it of vis) top = Math.min(top, hz - ((it.h || 0) + extra) * s);
  top = Math.max(0, Math.floor(top - 4)); // полоса только по высоте зданий — меньше пустых пикселей при выводе
  const cv = mkCanvas(cw * q, (hz + 6 - top) * q), g = cv.getContext('2d');
  g.setTransform(q, 0, 0, q, 0, -top * q);
  for (const it of vis) drawItem(g, it, (it.x - u0) * s, s);
  if (QUAL && texA) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = texA; g.fillStyle = patScaled(g, concreteTex(), Math.max(.35, s * .9)); g.fillRect(0, 0, cw, hz + 6); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  const hg = g.createLinearGradient(0, hz - hazeH, 0, hz + hazeTop); hg.addColorStop(0, `rgba(${bg.T.haze},0)`); hg.addColorStop(1, `rgba(${bg.T.haze},${hazeA})`);
  g.fillStyle = hg; g.fillRect(0, hz - hazeH, cw, hazeH + hazeTop);
  return {cv, u0, s, q, par, top};
}
function blitStrip(st) {
  const cv = st.cv, sx = (camX * st.par - st.u0) * st.s * st.q, sx0 = Math.max(0, sx), sw = Math.min(cv.width - sx0, W * st.q - (sx0 - sx));
  if (sw <= 1) return;
  ctx.drawImage(cv, sx0, 0, sw, cv.height, (sx0 - sx) / st.q, st.top, sw / st.q, cv.height / st.q);
}
function bakeLayers() {
  const T = bg.T, hz = groundY - 14 * zoom;
  bg.bakeKey = bakeKeyNow();
  const sg = ctx.createLinearGradient(0, 0, 0, groundY); sg.addColorStop(0, T.sky[0]); sg.addColorStop(.62, T.sky[1]); sg.addColorStop(1, T.sky[2]);
  bg.skyG = sg;
  const sf = zoom * .7;
  bg.farS = bakeStrip(bg.far, .12, sf, Math.max(.6, dpr * .75), hz, (q, it, x, s) => {
    const w = it.w * s, h = it.h * s;
    q.fillStyle = T.far;
    if (it.b) { q.beginPath(); q.moveTo(x, hz); q.lineTo(x, hz - h); q.lineTo(x + w * .35, hz - h * .82); q.lineTo(x + w * .55, hz - h * .93); q.lineTo(x + w, hz - h * .7); q.lineTo(x + w, hz); q.fill(); }
    else { q.fillRect(x, hz - h, w, h); if (it.v > .7) q.fillRect(x + w * .45, hz - h - 14 * s, 2 * s, 14 * s); }
    if (T.night) for (let j = 0; j < 8; j++) if (hsh(it.x, j) > .72) { q.fillStyle = hsh(j, it.x) > .5 ? 'rgba(255,200,120,.55)' : 'rgba(140,200,255,.4)'; q.fillRect(x + hsh(it.x + 1, j) * (w - 3 * s), hz - h + hsh(j + 3, it.x) * (h - 6 * s), 2.2 * s, 2.2 * s); }
  }, .22, 120 * zoom, .32, 0, 20);
  bg.midS = bakeStrip(bg.mid, .35, zoom * .85, Math.max(.7, dpr * .85), hz, (q, it, x, s) => { q.save(); q.translate(x, hz); q.scale(s, s); midDraw(q, it, T); q.restore(); }, .38, 70 * zoom, .22, 4, 70);
}

// ---------- земля ----------
function drawGround(g) {
  const T = bg.T, x0 = camX - 100, w = viewW + 200, yb = (H - groundY) / zoom + 30;
  if (bg.ggYb !== yb) {
    const gr = g.createLinearGradient(0, -16, 0, yb); gr.addColorStop(0, shade(T.g1, .75)); gr.addColorStop(.12, T.g1); gr.addColorStop(1, T.g2);
    const lg = g.createLinearGradient(0, -3, 0, 44); lg.addColorStop(0, shade(T.lane, .8)); lg.addColorStop(.45, T.lane); lg.addColorStop(1, shade(T.lane, .82));
    bg.gg = gr; bg.gl = lg; bg.ggYb = yb;
  }
  g.fillStyle = bg.gg; g.fillRect(x0, -16, w, yb + 16);
  g.fillStyle = bg.gl; g.fillRect(x0, -3, w, 46);
  if (!bg.pat) bg.pat = patScaled(g, bg.gtex, .5);
  g.fillStyle = bg.pat; g.fillRect(x0, -16, w, yb + 16);
  if (T.road) {
    g.fillStyle = 'rgba(220,210,170,.45)'; const s = Math.floor(x0 / 90) * 90;
    for (let x = s; x < x0 + w; x += 90) g.fillRect(x, 19, 44, 2.4);
    g.fillStyle = 'rgba(220,210,170,.25)'; g.fillRect(x0, -2, w, 1.6); g.fillRect(x0, 41, w, 1.6);
  }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, 43, w, 3);
  for (const d of B.decals) {
    if (d.x < x0 - 80 || d.x > x0 + w + 80) continue;
    const a = clamp(1 - (d.t - 25) / 10, 0, 1); if (a <= 0) continue;
    g.globalAlpha = a;
    if (d.k === 'scorch') { g.save(); g.translate(d.x, d.y); g.scale(1, .32); g.drawImage(scorchSprite(), -d.r, -d.r, d.r * 2, d.r * 2); g.restore(); }
    else { ell(g, d.x, d.y, d.r * .55, d.r * .16, 'rgba(70,140,30,.6)', d.a * .05); ell(g, d.x - d.r * .1, d.y - 1, d.r * .25, d.r * .06, 'rgba(180,255,100,.4)'); }
  }
  g.globalAlpha = 1;
  for (const p of bg.back) { if (p.x < x0 - 60 || p.x > x0 + w + 60) continue; g.save(); g.translate(p.x, -3); prop(g, p, T); g.restore(); }
}
function drawFore(g) {
  const x0 = camX - 100, x1 = camX + viewW + 100;
  for (const p of bg.fore) { if (p.x < x0 || p.x > x1) continue; g.save(); g.translate(p.x, 50); prop(g, p, bg.T); g.restore(); }
}
function prop(g, p, T) {
  const v = p.v;
  switch (p.t) {
    case 'car': ell(g, 0, 2, 34, 4, 'rgba(0,0,0,.3)'); rr(g, -30, -15, 60, 13, 4, '#3a3632'); poly(g, [-18, -15, -12, -26, 12, -26, 20, -15], '#2e2a28'); g.fillStyle = '#16140f'; g.fillRect(-10, -24, 9, 7); g.fillRect(2, -24, 9, 7); circ(g, -19, -2, 5.5, '#141210'); circ(g, 19, -2, 5.5, '#141210'); g.fillStyle = 'rgba(120,60,30,.4)'; g.fillRect(-28, -12, 20, 5); if (v > .7) glow(g, -6, -18, 14 + Math.sin(time * 9 + v) * 2, '#ff9030', .5); break;
    case 'hedge': for (const k of [-1, 1]) { ln(g, [-10 * k, 0, 10 * k, -20], 3, '#3a3a38'); } ln(g, [0, 0, 0, -22], 3, '#2e2e2c'); break;
    case 'barrier': poly(g, [-18, 0, -14, -16, 14, -16, 18, 0], '#7a7870'); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-18, -5, 36, 5); g.fillStyle = 'rgba(220,160,40,.5)'; g.fillRect(-12, -13, 6, 3); g.fillRect(4, -13, 6, 3); break;
    case 'crates': rr(g, -16, -16, 16, 16, 1, '#6a5638'); rr(g, 1, -12, 13, 12, 1, '#5e4c30'); rr(g, -10, -27, 12, 11, 1, '#725e3e'); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.strokeRect(-16, -16, 16, 16); break;
    case 'log': ell(g, 0, -6, 26, 6, '#4a3826'); ell(g, 24, -6, 3.5, 6, '#7a6044'); ell(g, 24, -6, 1.5, 3, '#5a4630'); break;
    case 'stump': rr(g, -5, -10, 10, 10, 2, '#3a2e22'); ln(g, [0, -8, 8, -18], 2, '#3a2e22'); break;
    case 'sandbag': for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) ell(g, -14 + i * 13 + r * 6, -4 - r * 8, 7.5, 5, r ? '#8c7c58' : '#7e6e4c'); break;
    case 'fence': for (let i = 0; i < 5; i++) ln(g, [-20 + i * 10, 0, -20 + i * 10 + (hsh(v, i) - .5) * 4, -16], 2, '#4a3e30'); ln(g, [-22, -10, 22, -12], 1.5, '#4a3e30'); break;
    case 'sign': ln(g, [0, 0, 0, -30], 2, '#5a5a58'); g.save(); g.translate(0, -34); g.rotate(v - .5); rr(g, -9, -6, 18, 10, 1, '#c8b030'); g.restore(); break;
    case 'cones': for (let i = 0; i < 3; i++) poly(g, [-14 + i * 12, 0, -10 + i * 12, -10, -6 + i * 12, 0], '#d06a20'); break;
    case 'barrels': for (let i = 0; i < 2; i++) { rr(g, -12 + i * 12, -18, 10, 18, 2, i ? '#3e5a3a' : '#7a4a2a'); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-12 + i * 12, -12, 10, 2); } if (v > .6) { glow(g, -7, -22, 16 + Math.sin(time * 11 + v * 5) * 3, '#ff8030', .7); } break;
    case 'pipe': rr(g, -40, -10, 80, 10, 5, '#5a5048'); ell(g, 40, -5, 3, 5, '#2a2622'); break;
    case 'bollard': rr(g, -5, -12, 10, 12, 3, '#3a3a3a'); ell(g, 0, -12, 6, 2.5, '#4a4a4a'); break;
    case 'container': rr(g, -30, -26, 60, 26, 1, '#5a3a30'); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = -26; i < 30; i += 6) g.fillRect(i, -24, 1.5, 22); break;
    case 'rock': poly(g, [-16, 0, -12, -10, -2, -14, 10, -9, 16, 0], '#5a5048'); poly(g, [-12, -10, -2, -14, 10, -9, -2, -6], '#6e6458'); break;
    case 'growth': {
      const P = .5 + .5 * Math.sin(time * 2 + v * 9);
      for (let i = 0; i < 3; i++) { g.strokeStyle = '#3a1a44'; g.lineWidth = 4 - i; g.beginPath(); g.moveTo(-6 + i * 6, 0); g.quadraticCurveTo(-14 + i * 10 + Math.sin(time + i + v * 5) * 4, -18, -4 + i * 7, -30 - i * 6 - v * 10); g.stroke(); }
      ell(g, 4, -6, 9, 6, '#4a2050'); glow(g, 4, -8, 14, '#90ff40', .3 + P * .3); circ(g, 2, -8, 2, '#c0ff70');
      break;
    }
    case 'rubble': poly(g, [-22, 0, -16, -6, -6, -8, 2, -5, 12, -9, 20, -3, 24, 0], '#3e3a34'); poly(g, [-6, -8, 2, -5, -2, -2], '#57514a'); break;
    case 'wire': g.strokeStyle = 'rgba(60,60,58,.9)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 9; i++) g.ellipse(-30 + i * 7, -5, 5, 5, 0, 0, 6.28); g.stroke(); ln(g, [-34, 0, -34, -12], 2, '#3a3022'); ln(g, [32, 0, 32, -12], 2, '#3a3022'); break;
    case 'tire': ell(g, 0, -4, 9, 5, '#161514'); ell(g, 0, -4, 4, 2, '#3a3630'); break;
    case 'plank': poly(g, [-20, 0, 18, -5, 20, -2, -18, 3], '#5a4630'); break;
  }
}

// ---------- базы ----------
function drawHQ(g) {
  const b = B.base[0], hp = b.hp / b.max;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 30, 222, 12);
  // флаг
  g.fillStyle = '#8a8c88'; g.fillRect(4, -316, 3, 148);
  const fp = [], fb = [];
  for (let i = 0; i <= 8; i++) { const x = 7 + i * 5.5, y = Math.sin(time * 5 - i * .7) * 2.2 * (i / 8); fp.push(x, -312 + y); fb.unshift(x, -286 + y); }
  poly(g, fp.concat(fb), '#4d5c34');
  g.strokeStyle = '#e8e4d0'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(19, -294 + Math.sin(time * 5 - 2) * .6); g.lineTo(27, -303 + Math.sin(time * 5 - 3.5) * .8); g.lineTo(35, -294 + Math.sin(time * 5 - 5) * 1.2); g.stroke();
  // основной блок
  const cg = g.createLinearGradient(0, -175, 0, 40); cg.addColorStop(0, '#7c8078'); cg.addColorStop(1, '#4a4d47');
  poly(g, [0, 42, 0, -170, 160, -170, 174, -152, 174, 42], cg);
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.2; g.beginPath();
  for (let y = -140; y < 40; y += 32) { g.moveTo(0, y); g.lineTo(174, y); }
  for (let x = 44; x < 170; x += 44) { g.moveTo(x, -170); g.lineTo(x, 40); } g.stroke();
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, -170, 160, 3);
  g.save(); g.beginPath(); g.rect(0, 14, 174, 12); g.clip(); g.fillStyle = '#d8b030'; g.fillRect(0, 14, 174, 12);
  g.fillStyle = '#1e1e1a'; for (let x = -20; x < 190; x += 16) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 8, 26); g.lineTo(x + 20, 14); g.lineTo(x + 12, 14); g.fill(); } g.restore();
  for (const y of [-138, -98, -58]) for (const x of [16, 58, 100]) { g.fillStyle = '#16181a'; g.fillRect(x, y, 28, 6); g.fillStyle = `rgba(255,190,90,${.35 + .2 * Math.sin(time * 3 + x + y)})`; g.fillRect(x + 2, y + 1.5, 24, 3); }
  rr(g, 132, -48, 36, 90, 2, '#2c2f2a'); g.fillStyle = 'rgba(255,255,255,.06)'; for (let y = -44; y < 40; y += 8) g.fillRect(134, y, 32, 1.5);
  circ(g, 150, -54, 3, Math.sin(time * 4) > 0 ? '#ffb030' : '#5a4010'); glow(g, 150, -54, 10, '#ffb030', Math.sin(time * 4) > 0 ? .6 : 0);
  // башня
  const tg = g.createLinearGradient(0, -218, 0, -168); tg.addColorStop(0, '#6c7068'); tg.addColorStop(1, '#565a53');
  g.fillStyle = tg; g.fillRect(56, -214, 76, 46);
  g.fillStyle = '#5a5e56'; g.fillRect(48, -218, 92, 6);
  g.fillStyle = '#16191c'; g.fillRect(62, -202, 64, 11); g.fillStyle = `rgba(110,210,255,${.4 + .15 * Math.sin(time * 2)})`; g.fillRect(64, -200, 60, 7);
  // радар
  ln(g, [64, -218, 64, -236], 3, '#5a5e58');
  const ra = Math.cos(time * 1.3); ell(g, 64, -241, 12 * Math.abs(ra) + 1, 5.5, ra > 0 ? '#a8aea8' : '#7a807a'); ln(g, [64, -241, 64 + ra * 8, -246], 1.5, '#555');
  ln(g, [140, -218, 140, -268], 1.5, '#3a3c3a'); circ(g, 140, -268, 2.2, Math.sin(time * 3) > .2 ? '#ff3030' : '#501010'); if (Math.sin(time * 3) > .2) glow(g, 140, -268, 10, '#ff3030', .6);
  // уступ для турели и мешки
  g.fillStyle = '#5c6058'; g.fillRect(126, -144, 52, 6); poly(g, [150, -138, 174, -138, 174, -120], '#4c504a');
  if (B.slotN > 4) { g.fillStyle = '#5c6058'; g.fillRect(126, -94, 52, 6); poly(g, [150, -88, 174, -88, 174, -72], '#4c504a'); }
  for (let r = 0; r < 5; r++) for (let x = 168 + (r % 2) * 7; x < 216; x += 14) { ell(g, x, 34 - r * 15, 8.5, 6.5, r % 2 ? '#8e7e58' : '#7e6e4c'); ell(g, x - 2, 31 - r * 15, 5, 2, 'rgba(255,255,255,.1)'); }
  g.fillStyle = '#5c6058'; g.fillRect(168, -56, 40, 5);
  if (hp < .75) { g.strokeStyle = `rgba(20,18,16,${clamp((.75 - hp) * 2, 0, .9)})`; g.lineWidth = 2; for (const c of bg.cracks) { g.beginPath(); g.moveTo(c[0], c[1]); for (let i = 2; i < c.length; i += 2) g.lineTo(c[i], c[i + 1]); g.stroke(); } }
  if (b.hit > 0) { g.globalAlpha = b.hit * 3; g.fillStyle = 'rgba(255,120,80,.35)'; g.fillRect(0, -220, 216, 260); g.globalAlpha = 1; }
}
function drawHive(g) {
  const b = B.base[1], hp = b.hp / b.max, P = .5 + .5 * Math.sin(time * 2.2), sp = B.spire;
  g.save(); g.translate(X1, 0);
  for (let i = 0; i < 6; i++) { const y = 6 + i * 6, x2 = -40 - i * 18 - Math.sin(time * .8 + i) * 6; g.strokeStyle = '#2a1430'; g.lineWidth = 7 - i * .8; g.beginPath(); g.moveTo(40, y); g.quadraticCurveTo(0, y - 10, x2, y + 4); g.stroke(); glow(g, x2, y + 4, 6, '#90ff40', .3 + P * .2); }
  const mg = g.createRadialGradient(110, -110, 10, 110, -90, 220);
  mg.addColorStop(0, '#5e2c6c'); mg.addColorStop(.55, '#2e1438'); mg.addColorStop(1, '#14081a');
  const mound = () => { g.beginPath(); g.moveTo(-6, 44); g.bezierCurveTo(-14, -110, 30, -206, 112, -212); g.bezierCurveTo(190, -218, 236, -120, 240, 44); g.closePath(); };
  mound(); g.fillStyle = mg; g.fill();
  g.beginPath(); g.moveTo(130, 44); g.bezierCurveTo(130, -60, 200, -140, 260, -120); g.lineTo(260, 44); g.fillStyle = '#1e0e26'; g.fill();
  g.strokeStyle = 'rgba(120,70,140,.5)'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(112, -60, 70 + i * 20, 110 + i * 14, 0, Math.PI * 1.15, Math.PI * 1.75); g.stroke(); }
  g.save(); mound(); g.clip(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(140,255,90,${.22 + .3 * P})`; g.lineWidth = 2.2;
  for (const v of bg.veins) { g.beginPath(); g.moveTo(v[0], v[1]); g.bezierCurveTo(v[2] * .5 + 40, v[3], v[4], v[5], v[6], v[7]); g.stroke(); }
  g.restore();
  for (let i = 0; i < 8; i++) { const a = -2.7 + i * .2, x = 112 + Math.cos(a) * 125, y = -60 + Math.sin(a) * 160; poly(g, [x - 6, y + 4, x + Math.cos(a) * 28, y + Math.sin(a) * 28, x + 6, y + 6], '#1a0a20'); }
  // шпиль-пушка
  g.beginPath(); g.moveTo(50, -170); g.quadraticCurveTo(62, -230, 72, -258); g.quadraticCurveTo(84, -230, 96, -176); g.fillStyle = '#1e0c26'; g.fill();
  glow(g, 72, -266, 30 + sp.flash * 40, '#c060ff', .6 + sp.flash * 1.5); circ(g, 72, -266, 7, '#f0c0ff'); glow(g, 72, -266, 14, '#90ff60', .5 * P);
  // пасть-портал
  ell(g, 28, -16, 30, 48, '#0a0410');
  const pg = g.createRadialGradient(28, -16, 2, 28, -16, 40); pg.addColorStop(0, `rgba(170,255,100,${.55 + .3 * P})`); pg.addColorStop(1, 'rgba(60,140,30,0)');
  g.fillStyle = pg; g.beginPath(); g.ellipse(28, -16, 26, 42, 0, 0, 6.28); g.fill();
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, x = 28 + Math.cos(a) * 28, y = -16 + Math.sin(a) * 46; poly(g, [x, y, x - Math.cos(a) * 9 + 2, y - Math.sin(a) * 9, x - 3, y + 3], '#d8d0b8'); }
  for (const [x, y, r] of [[150, 22, 12], [184, 28, 10], [122, 32, 8], [210, 18, 9]]) { ell(g, x, y, r, r * 1.2, '#2e1a2e'); glow(g, x, y, r * 2.2, '#a0ff50', .35 + .25 * Math.sin(time * 3 + x)); }
  if (hp < .75 && !B.M.endless) { g.save(); mound(); g.clip(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,140,40,${clamp((.75 - hp) * 1.8, 0, .9)})`; g.lineWidth = 2.5; for (const c of bg.cracks) { g.beginPath(); g.moveTo(c[0] + 30, c[1] - 10); for (let i = 2; i < c.length; i += 2) g.lineTo(c[i] + 30, c[i + 1] - 10); g.stroke(); } g.restore(); }
  if (B.nestsAlive > 0 && !B.M.endless) { const a = .16 + .08 * P + (B.shieldHit || 0); g.globalAlpha = a; g.fillStyle = 'rgba(140,255,120,.25)'; g.beginPath(); g.ellipse(112, -80, 160, 200, 0, 0, 6.28); g.fill(); g.globalAlpha = Math.min(1, a * 2.5); g.strokeStyle = '#a0ff80'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
  if (B.M.endless) { g.globalAlpha = .12 + .06 * P; g.strokeStyle = '#80d0ff'; g.lineWidth = 3; g.beginPath(); g.ellipse(112, -80, 150, 190, 0, 0, 6.28); g.stroke(); g.globalAlpha = 1; }
  if (b.hit > 0) { g.globalAlpha = b.hit * 3; g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(112, -80, 130, 150, 0, 0, 6.28); g.fill(); g.globalAlpha = 1; }
  g.restore();
}
function drawTurret(g, id, ang, rec, lvl) {
  rr(g, -12, -9, 24, 11, 3, '#454b3e'); circ(g, 0, -7, 7, '#5a6150');
  if (id === 'mortar') { rr(g, -14, -4, 28, 5, 2, '#3a3e34'); }
  g.save(); g.translate(0, -7); g.rotate(ang); g.translate(-rec * 4, 0);
  if (id === 'mg') { rr(g, -7, -5, 15, 10, 3, '#59614c'); g.fillStyle = '#1e1f1c'; g.fillRect(7, -3.6, 17, 2.2); g.fillRect(7, 1.4, 17, 2.2); rr(g, -4, 4, 7, 5, 1, '#3e4434'); }
  else if (id === 'rocket') { rr(g, -9, -9, 26, 18, 3, '#5c6449'); g.fillStyle = '#1a1b18'; for (const [x, y] of [[14, -5], [14, 0], [14, 5]]) { g.beginPath(); g.arc(x, y, 2.3, 0, 6.28); g.fill(); } g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(-9, -9, 26, 3); }
  else if (id === 'aa') { rr(g, -8, -6, 15, 12, 3, '#566050'); g.fillStyle = '#1e1f1c'; g.fillRect(5, -4.5, 24, 2.4); g.fillRect(5, 1.5, 24, 2.4); ell(g, -6, -10, 2, 6, '#9aa29a', .4); }
  else if (id === 'mortar') { rr(g, -4, -4.5, 22, 9, 2, '#3a3f33'); rr(g, 16, -5.5, 4, 11, 1, '#2a2d26'); }
  else if (id === 'laser') { rr(g, -8, -7, 18, 14, 4, '#4e5a64'); rr(g, 8, -3.5, 14, 7, 2, '#2a2e34'); g.fillStyle = '#7a8a96'; g.fillRect(-6, -7, 14, 2.5); circ(g, 22, 0, 2.6, '#ff5040'); glow(g, 22, 0, 9, '#ff5040', .7); }
  g.restore();
  for (let l = 0; l < lvl; l++) { g.fillStyle = '#f0c040'; g.fillRect(-8 + l * 6, 4, 4, 3); }
}
function drawSlots(g) {
  const cheap = Math.min(...B.ul.turrets.map(turCost));
  SLOTS.forEach((s, i) => {
    if (i >= B.slotN) return;
    const t = B.turrets[i];
    if (t && t.id === 'laser' && t.lz > 0) {
      const m = turMuzzle(t, i);
      g.save(); g.globalCompositeOperation = 'lighter';
      ln(g, [m.x, m.y, t.lx, t.ly], 6, 'rgba(255,60,40,.35)'); ln(g, [m.x, m.y, t.lx, t.ly], 2.2, 'rgba(255,140,120,.9)'); ln(g, [m.x, m.y, t.lx, t.ly], .8, '#fff');
      g.restore(); glow(g, t.lx, t.ly, 16, '#ff5030', .9);
    }
    g.save(); g.translate(s.x, s.y);
    if (t) drawTurret(g, t.id, t.ang, t.rec, t.lvl);
    else if (B.mode !== 'demo') {
      const ok = B.money >= cheap, a = .45 + .35 * Math.sin(time * 4);
      rr(g, -12, -4, 24, 6, 2, '#454b3e');
      g.setLineDash([4, 3]); g.strokeStyle = ok ? `rgba(255,210,90,${a})` : 'rgba(200,200,190,.35)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, -14, 13, 0, 6.28); g.stroke(); g.setLineDash([]);
      ln(g, [-5, -14, 5, -14], 2.5, ok ? '#ffd060' : 'rgba(220,220,210,.5)'); ln(g, [0, -19, 0, -9], 2.5, ok ? '#ffd060' : 'rgba(220,220,210,.5)');
    }
    if (ui.pop === i) { g.strokeStyle = '#ffd060'; g.lineWidth = 2; g.beginPath(); g.arc(0, -10, 22, 0, 6.28); g.stroke(); }
    g.restore();
  });
}

// ---------- бойцы ----------

function drawUnit(g, u) {
  const d = u.def, dir = u.side ? -1 : 1, life = d.mech || d.boss ? 4 : 2.6;
  const hid = hidden(u);
  if (d.aura && !u.dead) { g.save(); g.setLineDash([6, 6]); g.strokeStyle = `rgba(120,220,255,${.18 + .08 * Math.sin(time * 3)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(u.x, u.y + 2, d.aura, 14, 0, 0, 6.28); g.stroke(); g.setLineDash([]); g.restore(); }
  g.save(); g.translate(u.x, u.y);
  const sh = u.alt > 0 ? Math.max(.25, 1 - u.alt / 260) : 1;
  if (!hid) ell(g, 0, 0, d.w * .55 * sh + 4, 3.5 * sh + (d.boss ? 4 : 0), `rgba(0,0,0,${.32 * sh})`);
  g.translate(0, -u.alt);
  if (u.elite && !u.dead && !hid) glow(g, 0, -d.h * .5 - (HOVER[u.id] || 0) * (d.sc || 1), d.h * .9 + 10, '#ffc040', .3 + .1 * Math.sin(time * 5));
  if (hid && !u.dig) g.globalAlpha = .13 + .07 * Math.sin(time * 9 + u.x);
  if (u.dead) {
    const k = Math.min(1, u.dead * 3.5);
    g.globalAlpha = clamp((life - u.dead) / .8, 0, 1);
    if (u.blown && !d.mech && !d.boss && !d.fly && !d.nest) { const q = Math.min(1, u.dead * 2.2); g.translate(u.blowDir * (1 - (1 - q) * (1 - q)) * 18, -Math.sin(q * Math.PI) * 13); } // отброшен взрывом
    if (d.fly) g.rotate(dir * k * .9);
    else if (u.side === 0 && !d.mech && DRAW[u.id] !== drawSoldier) g.rotate(-dir * k * 1.45);
    else if (u.side === 1) { if (!d.boss && !d.nest) g.rotate(dir * k * .5); g.scale(1, 1 - k * .45); }
  }
  if (!u.dead) {
    if (u.side === 1 && u.born < .4 && B.mode !== 'demo') { const k = .25 + u.born / .4 * .75; g.scale(k, k); }
    if (u.side === 0 && u.born < .3) g.globalAlpha *= u.born / .3;
    if (u.kick > 0) { g.translate(-dir * u.kick * (d.w > 40 ? 1.5 : 3), 0); g.rotate(-dir * u.kick * (d.w > 40 ? .02 : .08)); }
    if (u.side === 1 && !d.fire && u.rec > 0) g.translate(dir * u.rec * Math.min(10, d.w * .25), 0);
    if (u.id === 'spitter' && u.rec > 0) g.scale(1 + u.rec * .08, 1 - u.rec * .1);
    if (u.side === 1 && !d.fly && !d.nest) { const br = Math.sin(u.anim * (d.boss ? 1.6 : 3) + u.x * .1) * (d.boss ? .012 : .025); g.scale(1 - br * .5, 1 + br); } // дышит
  }
  const sc = d.sc || 1;
  let fx = 1; if (d.turn && u.turn) { const c = Math.cos(Math.PI * u.turn); fx = (c < 0 ? -1 : 1) * Math.max(.16, Math.abs(c)); } // разворот на месте
  g.scale(dir * sc * fx * (u.flip ? -1 : 1), sc);
  HIT = u.hit > 0 && !u.dead; CHAR = !!u.dead && !!d.mech;
  DRAW[u.id](g, u);
  HIT = CHAR = false;
  g.restore();
  if (u.shielded > 0 && !u.dead) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(120,220,255,${u.shielded * 2.4})`; g.lineWidth = 2; g.beginPath(); g.ellipse(u.x, u.y - u.alt - d.h * .5 - (HOVER[u.id] || 0) * (d.sc || 1), d.w * .7 + 6, d.h * .6 + 4, 0, 0, 6.28); g.stroke(); g.restore(); }
  if (u.drop > 0) {
    if (!u.side) drawChute(g, u.x, u.y - u.alt - 34);
    else { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35; g.fillStyle = '#80ff50'; g.beginPath(); g.moveTo(u.x - 5, u.y - u.alt - 70); g.lineTo(u.x + 5, u.y - u.alt - 70); g.lineTo(u.x + 14, u.y - u.alt); g.lineTo(u.x - 14, u.y - u.alt); g.fill(); g.restore(); glow(g, u.x, u.y - u.alt - d.h * .5, 18, '#90ff60', .5); } // луч сброса
  }
  if (u.healing && !u.dead && !u.healing.dead && Math.sin(time * 20) > -.5) {
    const h = u.healing, c = u.side ? '#ff70e0' : '#60ff80';
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45; ln(g, [u.x, u.y - u.alt - d.h * .6 - (HOVER[u.id] || 0) * (d.sc || 1), h.x, h.y - h.alt - h.def.h * .5], 1.6, c); g.restore();
  }
  if (!u.dead && u.hp < u.max && B.mode !== 'demo' && !hid) {
    const w = d.boss ? 120 : clamp(d.w + 6, 20, 60), y = u.y - u.alt - d.h - (HOVER[u.id] || 0) * (d.sc || 1) - 10 - (d.boss ? 6 : 0);
    rr(g, u.x - w / 2 - 1, y - 1, w + 2, d.boss ? 7 : 5, 2, 'rgba(0,0,0,.7)');
    rr(g, u.x - w / 2, y, w * u.hp / u.max, d.boss ? 5 : 3, 1.5, u.side ? (d.boss ? '#ff40c0' : u.elite ? '#ffc040' : '#e8504a') : '#86d84e');
    if (d.phases) for (const ph of d.phases) rr(g, u.x - w / 2 + w * ph.at - .6, y - 2, 1.2, 9, 0, 'rgba(255,255,255,.85)'); // отметки фаз
  }
  if (u.stun > 0 && !u.dead) for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.09; circ(g, u.x + Math.cos(a) * 9, u.y - u.alt - d.h - 4 + Math.sin(a) * 3, 1.6, '#90d8ff'); }
}

// ---------- снаряды и эффекты ----------
const DROP_PATHS = {repair: 'M20.8 6.6l-3.3 3.3-2.6-.5-.5-2.6 3.3-3.3a5.6 5.6 0 0 0-7.2 7.2l-7.2 7.2a2 2 0 0 0 2.9 2.9l7.2-7.2a5.6 5.6 0 0 0 7.4-7z',
  cool: 'M14 1.8L5.4 13.4h5.4l-1.9 8.8 8.7-11.8h-5.4z', squad: 'M2.4 10.2a9.6 7.2 0 0 1 19.2 0c-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0zM10.5 19.6h3l.6 3h-4.2zM12 16.4a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zM4 11l7 6 .6-.7-7-6zM20 11l-7 6-.6-.7 7-6z'};
const dropIco = {};
function dropIcon(k) { return dropIco[k] || (dropIco[k] = new Path2D(DROP_PATHS[k])); }
function drawProj(g) {
  for (const p of B.proj) {
    switch (p.k) {
      case 'rocket': g.save(); g.translate(p.x, p.y); g.rotate(p.ang); rr(g, -7, -1.6, 12, 3.2, 1, '#5a5e50'); poly(g, [5, -2, 10, 0, 5, 2], '#8a7a50'); g.restore(); glow(g, p.x - Math.cos(p.ang) * 9, p.y - Math.sin(p.ang) * 9, 9, '#ffa040', .9); break;
      case 'shell': ln(g, [p.x - Math.cos(p.ang) * 20, p.y - Math.sin(p.ang) * 20, p.x, p.y], 2.5, 'rgba(255,230,160,.9)'); glow(g, p.x, p.y, 8, '#ffd080', .8); break;
      case 'flak': circ(g, p.x, p.y, 2, '#fff0c0'); glow(g, p.x, p.y, 6, '#ffd080', .6); break;
      case 'plasma': glow(g, p.x, p.y, 13, p.side ? '#90ff60' : '#80d0ff', 1); circ(g, p.x, p.y, 3, '#f0fff0'); break;
      case 'acid': glow(g, p.x, p.y, 10, '#a0ff40', .9); circ(g, p.x, p.y, 3.6, '#b8ff50'); break;
      case 'mortar': circ(g, p.x, p.y, 3.4, '#2a2a26'); break;
      case 'grenade': circ(g, p.x, p.y, 2.6, '#33362c'); circ(g, p.x - .8, p.y - .8, .9, '#6a6e5a'); break;
      case 'mrocket': if (p.delay > 0) break; g.save(); g.translate(p.x, p.y); g.rotate(p.ang); rr(g, -7, -1.6, 12, 3.2, 1, '#5a5e50'); poly(g, [5, -2, 10, 0, 5, 2], '#8a7a50'); g.restore(); glow(g, p.x - Math.cos(p.ang) * 9, p.y - Math.sin(p.ang) * 9, 9, '#ffa040', .9); break;
      case 'missile': g.save(); g.translate(p.x, p.y); g.rotate(p.ang); rr(g, -22, -4, 34, 8, 3, '#d8d8d0'); poly(g, [12, -4, 24, 0, 12, 4], '#b83a2a'); poly(g, [-22, -4, -28, -10, -16, -4], '#6a6a64'); poly(g, [-22, 4, -28, 10, -16, 4], '#6a6a64'); g.restore(); glow(g, p.x - Math.cos(p.ang) * 26, p.y - Math.sin(p.ang) * 26, 22, '#ffb040', 1); break;
      case 'acid': if (p.delay > 0) break; glow(g, p.x, p.y, 10, '#a0ff40', .9); circ(g, p.x, p.y, 3.6, '#b8ff50'); break;
      case 'bomb': g.save(); g.translate(p.x, p.y); g.rotate(p.ang); ell(g, 0, 0, 7, 3, '#34362f'); poly(g, [-7, 0, -11, -3, -11, 3], '#2a2c26'); g.restore(); break;
    }
  }
  for (const p of B.planes) {
    g.save(); g.translate(p.x, p.y); g.scale(1.3, 1.3);
    poly(g, [-40, 2, -32, -6, 30, -6, 42, 0, 30, 6, -32, 6], '#4a5048'); poly(g, [-4, -4, -20, -24, -10, -24, 10, -4], '#3a4038'); poly(g, [-4, 4, -16, 18, -8, 18, 8, 4], '#545a52');
    poly(g, [-34, -4, -44, -18, -36, -18, -26, -4], '#3a4038'); g.fillStyle = 'rgba(140,190,210,.6)'; g.fillRect(28, -4, 6, 3);
    for (const e of [-8, 6]) { ell(g, e, -2, 4, 2.2, '#2a2e28'); }
    g.restore();
  }
  for (const c of B.drops) {
    const blink = c.landed && c.life - c.t < 5 && Math.sin(time * 14) < 0;
    if (!c.landed) drawChute(g, c.x, c.y - 4);
    if (blink) continue;
    const P = .5 + .5 * Math.sin(time * 5);
    if (c.landed) { g.strokeStyle = `rgba(255,220,110,${.35 + .35 * P})`; g.lineWidth = 2; g.beginPath(); g.ellipse(c.x, c.y + 2, 20 + P * 4, 6 + P, 0, 0, 6.28); g.stroke(); }
    g.save(); g.translate(c.x, c.y); boxV(g, -9, -16, 18, 16, 2, '#6c7444'); g.fillStyle = '#d8d0a0'; g.fillRect(-9, -9.5, 18, 2.5); g.fillRect(-1.2, -16, 2.4, 16); g.restore();
    const iy = c.y - 27 - P * 3; // значок груза в круглом жетоне
    circ(g, c.x, iy, 9.5, 'rgba(18,22,12,.88)'); g.strokeStyle = '#e8c050'; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, iy, 9.5, 0, 6.28); g.stroke();
    g.fillStyle = '#ffd860';
    if (c.kind === 'money') { g.font = '900 13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₵', c.x, iy + .5); g.textBaseline = 'alphabetic'; }
    else { g.save(); g.translate(c.x - 7.2, iy - 7.2); g.scale(.6, .6); g.fill(dropIcon(c.kind)); g.restore(); }
  }
  for (const p of B.pods) {
    g.save(); g.translate(p.x, p.y); glow(g, 0, -20, 22, '#90ff50', .9);
    ell(g, 0, 0, 7, 16, RG(g, '#4c2a56', 0, 0, 16)); ol(g); ell(g, 0, 6, 4, 6, 'rgba(150,255,80,.8)');
    for (const k of [-1, 1]) poly(g, [k * 6, -8, k * 12, -16, k * 6, -2], '#2a1430');
    g.restore();
  }
  for (const n of B.nukes) {
    if (n.mx == null) continue;
    const ang = n.t < 1.3 ? -1.45 : Math.atan2(2600 * (1 - (n.t - 1.3) / 1.7) + 16, 500);
    g.save(); g.translate(n.mx, n.my); g.rotate(ang);
    glow(g, -34, 0, 26 + Math.sin(time * 40) * 4, '#ffb040', 1);
    rr(g, -30, -6, 52, 12, 4, '#e4e4dc'); poly(g, [22, -6, 36, 0, 22, 6], '#c03020');
    g.fillStyle = '#d8c030'; g.fillRect(-6, -6, 4, 12);
    poly(g, [-30, -6, -38, -14, -24, -6], '#6a6a64'); poly(g, [-30, 6, -38, 14, -24, 6], '#6a6a64');
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(6, 0, 3.5, 0, 6.28); g.fill(); g.fillStyle = '#e8d030';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(6, 0); g.arc(6, 0, 3.2, i * 2.09 - .5, i * 2.09 + .5); g.fill(); }
    g.restore();
  }
  for (const j of B.jets) {
    g.save(); g.translate(j.x, j.y);
    const cg = g.createLinearGradient(-500, 0, 0, 0); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(255,255,255,.35)');
    g.fillStyle = cg; g.fillRect(-500, -2, 470, 3);
    poly(g, [-34, 0, -26, -4, 22, -4, 38, 0, 22, 3, -26, 3], '#3a4046');
    poly(g, [-4, -2, -22, -20, -14, -20, 10, -2], '#2c3236'); poly(g, [-4, 2, -18, 12, -10, 12, 8, 2], '#4a5056');
    poly(g, [-28, -3, -36, -14, -30, -14, -20, -3], '#2c3236');
    poly(g, [12, -4, 20, -7, 26, -4], '#6ab0d0');
    glow(g, -36, 0, 12, '#ff9040', .9);
    g.restore();
  }
}
function drawFx(g) {
  for (const f of B.fx) {
    const k = f.t / f.life;
    switch (f.k) {
      case 'tracer': g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k; ln(g, [f.x + (f.x2 - f.x) * k * .4, f.y + (f.y2 - f.y) * k * .4, f.x2, f.y2], 1.6, f.c); g.restore(); break;
      case 'mflash': mflash(g, f.x, f.y, f.s); break;
      case 'ring': g.strokeStyle = `rgba(255,240,210,${.6 * (1 - k)})`; g.lineWidth = 3 * (1 - k) + .5; g.beginPath(); g.ellipse(f.x, f.y, f.r * k, f.r * k * .7, 0, 0, 6.28); g.stroke(); break;
      case 'flash': glow(g, f.x, f.y, f.r * (.6 + .4 * k), f.c, 1 - k); break;
      case 'fball': { // огненный шар: клубы от бело-жёлтого к тёмно-красному, поднимаются и гаснут
        const e = 1 - (1 - k) * (1 - k), R0 = f.r * (.3 + .7 * e);
        for (let i = 0; i < 7; i++) {
          const a = f.seed * 6.28 + i * .9, d = i ? R0 * .5 : 0, px = f.x + Math.cos(a) * d, py = f.y - R0 * .25 - Math.abs(Math.sin(a)) * d * .7 - k * f.r * .5;
          const r = R0 * (i ? .5 : .68) * (1 - k * .25), hot = clamp(1 - k * 1.6 - i * .05, 0, 1);
          circ(g, px, py, r, `rgba(${Math.round(120 + 135 * Math.min(1, hot + .4))},${Math.round(40 + 190 * hot)},${Math.round(20 + 150 * hot * hot)},${(1 - k) * .85})`);
        }
        if (k < .5) glow(g, f.x, f.y - R0 * .3, R0 * 2.2, '#ffc060', (1 - k * 2) * .9);
        break;
      }
      case 'beam': {
        g.save(); g.globalCompositeOperation = 'lighter'; const w = 12 * (1 - k) + 1;
        ln(g, [f.x, f.y, f.x2, f.y2], w * 2.2, `rgba(255,60,220,${.35 * (1 - k)})`); ln(g, [f.x, f.y, f.x2, f.y2], w, `rgba(255,120,240,${.8 * (1 - k)})`); ln(g, [f.x, f.y, f.x2, f.y2], w * .35, `rgba(255,255,255,${1 - k})`);
        g.restore(); break;
      }
      case 'emp': g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(120,200,255,${1 - k})`; g.lineWidth = 6 * (1 - k) + 1; g.beginPath(); g.ellipse(f.x, f.y - 40, f.r * k * 1.1, f.r * k * .6, 0, 0, 6.28); g.stroke(); g.fillStyle = `rgba(90,160,255,${.15 * (1 - k)})`; g.fill(); g.restore(); break;
      case 'bolt': {
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(170,220,255,${1 - k})`; g.lineWidth = 2; g.beginPath(); g.moveTo(f.x, f.y);
        for (let i = 1; i <= 7; i++) { const t = i / 7; g.lineTo(f.x + (f.x2 - f.x) * t + (i < 7 ? (hsh(f.seed * 99 + i, Math.floor(time * 20)) - .5) * 28 : 0), f.y + (f.y2 - f.y) * t); }
        g.stroke(); g.restore(); break;
      }
      case 'rail': {
        g.save(); g.globalCompositeOperation = 'lighter'; const w = 10 * (1 - k) + 1;
        ln(g, [f.x, f.y, f.x2, f.y2], w * 2, `rgba(80,170,255,${.35 * (1 - k)})`); ln(g, [f.x, f.y, f.x2, f.y2], w * .6, `rgba(200,240,255,${1 - k})`);
        for (let i = 0; i < 8; i++) { const t = (i + k * 2) / 8; circ(g, f.x + (f.x2 - f.x) * t, f.y + (f.y2 - f.y) * t + Math.sin(i * 2 + time * 30) * 4 * (1 - k), 2, `rgba(150,220,255,${1 - k})`); }
        g.restore(); break;
      }
      case 'nuke': {
        const t = f.t, x = f.x, Rr = f.r, fade = clamp((f.life - t) / 3, 0, 1), heat = clamp(1 - t / 5, 0, 1);
        const room = Math.min(240, (groundY - 70) / zoom - 120), grow = Math.min(1, t / 2.4);
        const H = room * (.35 + .65 * grow), sw = 14 + Math.min(1, t / 3) * 12, cr = 36 + Math.min(1, t / 3) * 74;
        if (t < 1.3) { const q = t / 1.3; g.strokeStyle = `rgba(255,240,220,${.85 * (1 - q)})`; g.lineWidth = 10 * (1 - q) + 1; g.beginPath(); g.ellipse(x, 18, Rr * 2.4 * q, Rr * .3 * q, 0, 0, 6.28); g.stroke(); }
        g.globalAlpha = fade;
        ell(g, x, 14, Rr * (.5 + Math.min(1, t / 2) * .9), 24 + Math.min(1, t / 2) * 20, 'rgba(110,92,74,.6)');
        for (let i = 0; i < 5; i++) { const q = (i + .5) / 5; ell(g, x + Math.sin(t * 2 + i) * 6, 10 - q * 30, Rr * (.35 - q * .05), 14, `rgba(${100 + heat * 90},${84 + heat * 50},70,.5)`); }
        const sg = g.createLinearGradient(0, 0, 0, -H); sg.addColorStop(0, `rgba(255,${150 + heat * 80},70,${.55 + heat * .4})`); sg.addColorStop(.6, `rgba(${120 + heat * 120},${80 + heat * 60},50,.9)`); sg.addColorStop(1, 'rgba(92,80,72,.95)');
        g.fillStyle = sg; g.beginPath(); g.moveTo(x - sw * 2.2, 12); g.quadraticCurveTo(x - sw * .55, -H * .35, x - sw * .9, -H); g.lineTo(x + sw * .9, -H); g.quadraticCurveTo(x + sw * .55, -H * .35, x + sw * 2.2, 12); g.closePath(); g.fill();
        for (let i = 0; i < 6; i++) { const q = i / 6, yy = -H * q - 10, ww = sw * (1.1 - q * .4); ell(g, x + Math.sin(t * 1.5 + i * 1.7) * 3, yy, ww, ww * .55, `rgba(${110 + heat * 120},${85 + heat * 70},64,${.55})`); }
        ell(g, x, -H * .55, sw * 2.4, sw * .5, `rgba(${120 + heat * 100},${100 + heat * 60},80,.55)`);
        const cy = -H - cr * .3, roll = t * .8;
        ell(g, x, cy + cr * .2, cr * 1.05, cr * .4, 'rgba(88,76,70,.92)');
        for (let i = 0; i < 10; i++) { const aa = i / 10 * 6.28 + roll, rx = Math.cos(aa) * cr * .64, ry = Math.sin(aa) * cr * .2; ell(g, x + rx, cy + ry, cr * .36, cr * .27, `rgba(${108 + heat * 120},${88 + heat * 66},${66 + heat * 14},.95)`); }
        ell(g, x, cy - cr * .22, cr * .72, cr * .36, `rgba(${128 + heat * 122},${98 + heat * 80},78,.96)`);
        ell(g, x - cr * .25, cy - cr * .35, cr * .3, cr * .15, `rgba(${170 + heat * 80},${140 + heat * 80},110,.5)`);
        g.globalAlpha = 1;
        glow(g, x, cy, cr * 1.7, '#ff7a30', heat * .9 * fade); glow(g, x, -H * .3, sw * 5, '#ff9040', heat * .7 * fade); glow(g, x, 0, Rr, '#ffb050', heat * fade);
        if (t < 1.6) { const fr = Math.min(Rr * .5, room * .5) * Math.min(1, t / .35); glow(g, x, -fr * .4, fr * 2.4, '#ffffff', 1 - t / 1.6); circ(g, x, -fr * .4, fr, `rgba(255,236,190,${1 - t / 1.6})`); }
        break;
      }
      case 'slash': g.save(); g.globalAlpha = 1 - k; g.strokeStyle = '#f0f0e0'; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 10 * f.s + k * 6, f.dir > 0 ? -1.4 : 1.8, f.dir > 0 ? .4 : 3.6); g.stroke(); g.restore(); break;
      case 'target': {
        const a = Math.min(1, (1 - k) * 2);
        g.save(); g.globalAlpha = a; g.setLineDash([8, 6]); g.strokeStyle = f.c; g.lineWidth = 2.5; g.beginPath(); g.ellipse(f.x, 20, f.r, 16, 0, 0, 6.28); g.stroke(); g.setLineDash([]); g.restore();
        break;
      }
    }
  }
  const ga = g.globalCompositeOperation;
  for (const add of [0, 1]) {
    g.globalCompositeOperation = add ? 'lighter' : 'source-over';
    for (const p of B.parts) {
      if (!!p.add !== !!add) continue;
      const a = 1 - p.t / p.life, c = p.col;
      if (p.mag) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, a * 2); g.fillStyle = '#2c2a22'; g.fillRect(-1.2, -2.6, 2.4, 5.2); g.restore(); g.globalAlpha = 1; continue; }
      if (p.gun) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, a * 2); g.fillStyle = '#25272a'; g.fillRect(-8, -1.3, p.gun === 'rpg' ? 20 : p.gun === 'sniper' ? 22 : 15, p.gun === 'rpg' ? 4 : 2.6); g.fillRect(-2, 0, 2.5, 4); g.restore(); g.globalAlpha = 1; continue; }
      if (p.plus) { g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`; g.fillRect(p.x - 3, p.y - 1, 6, 2); g.fillRect(p.x - 1, p.y - 3, 2, 6); continue; }
      g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${p.smoke ? a * .5 : a})`;
      if (p.size < 2.2) g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      else { g.beginPath(); g.arc(p.x, p.y, p.size, 0, 6.28); g.fill(); }
    }
  }
  g.globalCompositeOperation = ga;
  g.textAlign = 'center';
  for (const f of B.fx) if (f.k === 'text') { const k = f.t / f.life; g.globalAlpha = 1 - k * k; g.font = `800 ${f.big ? 16 : 13}px system-ui,sans-serif`; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(f.s, f.x, f.y - k * 26); g.fillStyle = f.c; g.fillText(f.s, f.x, f.y - k * 26); }
  g.globalAlpha = 1;
}

// ---------- ночное освещение ----------
// Слой темноты в половинном разрешении; вспышки, взрывы, пожары, фары и свечение пришельцев «вырезают» в нём свет
let LC = null, LQ = null, lightSpr = null;
function lightSprite() {
  if (!lightSpr) {
    lightSpr = document.createElement('canvas'); lightSpr.width = lightSpr.height = 64;
    const q = lightSpr.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
  }
  return lightSpr;
}
function drawLighting(shx, shy) {
  if (!bg.T.night || !QUAL) return;
  const k = .5, w = Math.ceil(W * k), h = Math.ceil(H * k);
  if (!LC) { LC = document.createElement('canvas'); LQ = LC.getContext('2d'); }
  if (LC.width !== w || LC.height !== h) { LC.width = w; LC.height = h; }
  const q = LQ, spr = lightSprite();
  q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h);
  q.fillStyle = `rgba(4,6,18,${.46 * (1 - Math.min(1, B.flash * 2))})`; q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = 'destination-out';
  const L = (x, y, r, a) => {
    if (a <= .02) return;
    const R = r * zoom * k, X = ((x - camX) * zoom + shx) * k, Y = (groundY + y * zoom + shy) * k;
    if (X < -R || X > w + R || Y < -R || Y > h + R) return;
    q.globalAlpha = Math.min(1, a); q.drawImage(spr, X - R, Y - R, R * 2, R * 2);
  };
  q.globalAlpha = .55; const mr = 60 * zoom * k * 3; q.drawImage(spr, (W * bg.T.sunX - camX * zoom * .02) * k - mr, groundY * bg.T.sunY * k - mr, mr * 2, mr * 2); // луна
  L(X0 - 40, -90, 260, .75); L(X1 + 100, -90, 280, .6); // прожекторы базы, свечение улья
  for (const u of B.units) {
    const d = u.def, yy = u.y - u.alt - d.h * .5;
    if (u.dead) { if (d.mech && u.dead < 3) L(u.x, yy, 80, .5 * (1 - u.dead / 3)); continue; } // горящий остов
    if (u.flash > 0) L(u.x + dirOf(u) * d.w * .5, yy, d.w > 40 ? 160 : 95, 1);
    if (u.side && (d.boss || d.nest || d.jam || u.id === 'spitter' || u.id === 'bomber' || u.id === 'carrier' || u.id === 'weaver' || u.id === 'dropship')) L(u.x, yy, d.boss ? 170 : 60, .45);
    else if (!u.side && d.mech && !d.fly) L(u.x + dirOf(u) * d.w * .6, u.y - 14, 75, .38); // фары
    if (u.burn > 0) L(u.x, yy, 55, .6);
  }
  for (const p of B.proj) L(p.x, p.y, p.k === 'plasma' ? 55 : p.k === 'shell' || p.k === 'flak' ? 32 : 65, .55);
  for (const f of B.fx) {
    const t = f.t / f.life;
    if (f.k === 'flash') L(f.x, f.y, f.r * 3.2, (1 - t) * 1.2);
    else if (f.k === 'fball') L(f.x, f.y - f.r * .3, f.r * 3, (1 - t) * .8);
    else if (f.k === 'mflash') L(f.x, f.y, 95, 1);
    else if (f.k === 'beam' || f.k === 'rail') { L(f.x, f.y, 90, 1 - t); L(f.x2, f.y2, 130, 1 - t); L((f.x + f.x2) / 2, (f.y + f.y2) / 2, 110, (1 - t) * .8); }
    else if (f.k === 'emp') L(f.x, f.y - 40, f.r * 1.2, (1 - t) * .8);
    else if (f.k === 'nuke') L(f.x, -100, 900, clamp(1 - f.t / 7, 0, 1) * 1.2);
  }
  let n = 0; for (const p of B.parts) if (p.add && p.size > 3 && (n++ & 1) === 0) L(p.x, p.y, p.size * 7, .4 * (1 - p.t / p.life));
  for (const c of B.drops) L(c.x, c.y - 20, 70, .5);
  q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  ctx.drawImage(LC, 0, 0, W, H);
}

let VIG = null, VIGK = '';
// ---------- кадр ----------
function render() {
  const g = ctx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSky(); drawFar(); drawAmb(); drawMid();
  const shx = B.shake ? rnd(-B.shake, B.shake) * .5 : 0, shy = B.shake ? rnd(-B.shake, B.shake) * .5 : 0;
  g.setTransform(zoom * dpr, 0, 0, zoom * dpr, (-camX * zoom + shx) * dpr, (groundY + shy) * dpr);
  drawGround(g);
  if (camX < 260) { g.save(); drawHQ(g); g.restore(); }
  if (camX + viewW > X1 - 200) drawHive(g);
  drawSlots(g);
  for (const m of B.mines) { // мины инженеров
    ell(g, m.x, m.y, 5.5, 2.2, '#2a2c24'); ell(g, m.x, m.y - .6, 4, 1.4, '#4a4e3a');
    if (m.arm <= 0 && Math.sin(m.t * 6) > .3) { circ(g, m.x, m.y - 1, 1, '#ff3020'); glow(g, m.x, m.y - 1, 5, '#ff3020', .6); }
  }
  const x0 = camX - 140, x1 = camX + viewW + 140;
  const list = B.units.filter(u => u.x > x0 && u.x < x1).sort((a, b) => (a.def.fly ? 1000 : 0) + a.y - (b.def.fly ? 1000 : 0) - b.y);
  for (const u of list) drawUnit(g, u);
  drawProj(g); drawFx(g);
  drawFore(g);
  if (B.targeting && ptr.over) {
    const A = B.adefs[B.targeting], wx = camX + ptr.x / zoom, ok = B.targeting === 'air' ? '#ff9050' : B.targeting === 'nuke' ? '#ff3030' : B.targeting === 'missile' ? '#ff6060' : '#80c8ff';
    g.save(); g.globalAlpha = .7 + .2 * Math.sin(time * 8); g.setLineDash([8, 6]); g.strokeStyle = ok; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(wx, 20, A.r, 18, 0, 0, 6.28); g.stroke(); g.setLineDash([]);
    ln(g, [wx, -300, wx, 20], 1, ok); g.restore();
  }
  // экранные слои
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawLighting(shx, shy);
  if (VIGK !== W + 'x' + H) { VIGK = W + 'x' + H; VIG = g.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .4, W / 2, H * .45, Math.max(W, H) * .75); VIG.addColorStop(0, 'rgba(0,0,0,0)'); VIG.addColorStop(1, 'rgba(0,0,0,.5)'); }
  g.fillStyle = VIG; g.fillRect(0, 0, W, H);
  if (bg.T.night) { g.fillStyle = 'rgba(10,10,40,.12)'; g.fillRect(0, 0, W, H); }
  if (bg.ash && B.mode !== 'demo') for (const f of bg.ash) { const x = ((f.x * W + time * 22 * f.s + Math.sin(time * .7 + f.p) * 20 - camX * zoom * .25) % W + W) % W, y = ((f.y * H - time * (f.e ? 30 : 10) * f.s) % H + H) % H; g.fillStyle = f.e ? `rgba(255,${150 + f.p * 10 | 0},70,${.5 + .3 * Math.sin(time * 6 + f.p)})` : 'rgba(170,165,160,.35)'; g.fillRect(x, y, f.s * 1.4, f.s * 1.4); }
  if (bg.rain) { // косой дождь
    g.strokeStyle = bg.T.night ? 'rgba(170,190,225,.28)' : 'rgba(200,210,225,.32)'; g.lineWidth = 1; g.beginPath();
    for (const f of bg.rain) { const x = ((f.x * W - time * 70 * f.s - camX * zoom * .4) % W + W) % W, y = (f.y * (H + 60) + time * 560 * f.s) % (H + 60) - 30; g.moveTo(x, y); g.lineTo(x - 5 * f.s, y + 17 * f.s); }
    g.stroke();
    if (bg.T.night && hsh(Math.floor(time * 7), 5) > .993) { g.fillStyle = 'rgba(220,230,255,.22)'; g.fillRect(0, 0, W, H); } // молния
  }
  if (bg.flakes) { g.fillStyle = 'rgba(245,250,255,.75)'; for (const f of bg.flakes) { const x = ((f.x * W + time * 18 * f.s + Math.sin(time + f.p) * 14 - camX * zoom * .3) % W + W) % W, y = ((f.y * H + time * 36 * f.s) % H); g.fillRect(x, y, f.s * 1.6, f.s * 1.6); } }
  if (B.mode !== 'demo' && B.base[0].hp < B.base[0].max * .3 && !B.over) {
    const rg = g.createLinearGradient(0, 0, W * .35, 0); rg.addColorStop(0, `rgba(200,20,20,${.25 + .15 * Math.sin(time * 6)})`); rg.addColorStop(1, 'rgba(200,20,20,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W * .35, H);
  }
  if (B.targeting) { g.fillStyle = B.targeting === 'nuke' ? 'rgba(255,40,40,.1)' : 'rgba(255,140,60,.06)'; g.fillRect(0, 0, W, H); }
  const nk = B.fx.find(f => f.k === 'nuke'); if (nk) { g.fillStyle = `rgba(255,120,40,${.18 * clamp(1 - nk.t / 8, 0, 1)})`; g.fillRect(0, 0, W, H); }
  if (B.flash > 0) { g.fillStyle = `rgba(255,252,240,${Math.min(1, B.flash * 1.3)})`; g.fillRect(0, 0, W, H); }
}

// ---------- портреты для карточек ----------
function portrait(canvas, id, side) {
  const g = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
  const d = side ? ALIENS[id] : UNITS[id], hh = d.fly ? (id === 'heli' ? 44 : 34) : d.h + 8 + (HOVER[id] || 0) + (id === 'tank' || id === 't90' || id === 'zsu' || id === 'msta' ? 22 : 0) + (id === 'queen' ? 30 : 0), ww = d.w + 22 + (id === 'tank' || id === 't90' || id === 'msta' ? 30 : 0) + (id === 'heli' ? 30 : 0) + (id === 'queen' ? 40 : 0) + (id === 'mech' ? 30 : 0);
  const s = Math.min((ch - 4) / hh, (cw - 4) / ww);
  const fake = {id, def: d, side, x: 0, y: 0, alt: 0, anim: 1.3, walking: false, rec: 0, flash: 0, hit: 0, dead: 0, cd: 9, drop: 0};
  const sc = d.sc || 1;
  g.translate(cw / 2 - (id === 'tank' || id === 't90' || id === 'msta' ? 10 * s : id === 'mech' ? 8 * s : 0) + (id === 'queen' ? 14 * s : 0), ch - 3 - (d.fly ? (id === 'heli' ? 18 : 14) * s : 0)); g.scale((side ? -s : s) * sc, s * sc);
  DRAW[id](g, fake);
}
function turretIcon(canvas, id) {
  const g = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
  const s = Math.min(cw, ch) / 34; g.translate(cw / 2 - 3 * s, ch * .72); g.scale(s, s);
  drawTurret(g, id, id === 'mortar' ? -1 : -.25, 0, 0);
}
