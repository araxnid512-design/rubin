/* Экран, управление и ход игры «Сбежавший портрет». */
(function () {
'use strict';
const GM = GAME, A = ART, T = 16, VW = 256, VH = 224, Z = A.Z;
const cv = document.getElementById('scr'); cv.width = VW * Z; cv.height = VH * Z; const cx = cv.getContext('2d', { alpha: false }); cx.imageSmoothingEnabled = false;
/* W — сколько игровых точек видно по ширине (256…512, по форме экрана); меню и рассказ рисуются в средней колонке шириной VW = 256, сдвиг OX.
   VL и VR — левый и правый край экрана в текущих координатах: в игре 0…W, в меню −OX…256+OX. */
let W = VW, OX = 0, VL = 0, VR = VW;
function fit() { const iw = innerWidth || 512, ih = innerHeight || 448, q = /[?&]w=(\d+)/.exec(location.search), w = Math.max(VW, Math.min(512, q ? +q[1] : 2 * Math.round(VH * iw / ih / 2)));
  if (w !== W) { W = w; OX = (W - VW) / 2; VL = 0; VR = W; cv.width = W * Z; cv.height = VH * Z; cx.imageSmoothingEnabled = false; }
  const k = Math.min(iw / W, ih / VH), tall = iw / ih < 1.1, u = tall ? Math.min(0.2 * iw, 0.14 * ih, 104) : Math.min(0.21 * ih, 0.125 * iw, 104), covered = usedTouch && (tall ? VH * k : (ih + VH * k) / 2) > ih - 2.1 * u;
  const sa = usedTouch ? safeArea() : { l: 0, r: 0, t: 0, b: 0 };
  let pl = covered ? Math.ceil((1.9 * u + sa.l) / k) : 0, pr = covered ? Math.ceil((2.5 * u + sa.r) / k) : 0; if (pl + pr > W - 200) { const f = Math.max(0, W - 200) / (pl + pr); pl = Math.floor(pl * f); pr = Math.floor(pr * f); } GM.setView(W, pl, pr); cv.style.width = Math.floor(W * k) + 'px'; cv.style.height = Math.floor(VH * k) + 'px'; document.body.classList.toggle('tall', tall);
  if (usedTouch) placeTouch(iw, ih, u, tall, VH * k, sa); }
/* поля вокруг выреза камеры и скруглённых углов (0, если телефон их не сообщает) */
function safeArea() { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.appendChild(d); const c = getComputedStyle(d), n = v => parseFloat(v) || 0, o = { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) }; document.body.removeChild(d); return o; }
/* Сенсорное управление расставляется в точках экрана: стик слева внизу, «прыжок», «сундук» и «вверх» справа внизу, пауза сверху справа.
   u — размер кнопки: около пятой части высоты экрана, но не больше 104 точек. */
const SK = { x: 90, y: 300, D: 150, R: 46 };
function placeTouch(iw, ih, u, tall, ch, sa) { const $ = id => document.getElementById(id), m = 0.16 * u, g = 0.12 * u, A1 = 1.2 * u, B1 = u, U1 = 0.78 * u, bot = ih - sa.b - m, rgt = iw - sa.r - m;
  const box = (el, x, y, w, h) => { const st = el.style; st.left = Math.round(x) + 'px'; st.top = Math.round(y) + 'px'; st.right = 'auto'; st.bottom = 'auto'; st.width = Math.round(w) + 'px'; st.height = Math.round(h) + 'px'; st.fontSize = Math.max(8, Math.round(u * 0.13)) + 'px'; };
  SK.D = 1.7 * u; SK.R = 0.5 * u; SK.x = sa.l + m + SK.D / 2; SK.y = bot - SK.D / 2; const kn = $('knob'), ks = Math.round(0.8 * u); kn.style.width = kn.style.height = ks + 'px'; kn.style.margin = -ks / 2 + 'px 0 0 ' + -ks / 2 + 'px'; $('stick').style.width = $('stick').style.height = Math.round(SK.D) + 'px'; stickRest();
  box($('bA'), rgt - A1, bot - A1, A1, A1); box($('bB'), rgt - A1 - g - B1, bot - B1, B1, B1); box($('bUp'), rgt - A1 - g - B1 + (B1 - U1) / 2, bot - B1 - g - U1, U1, U1);
  const zt = tall ? Math.min(ch, ih - 2.2 * u) : 0, z = $('zoneL').style; z.top = Math.round(zt) + 'px'; z.height = Math.round(ih - zt) + 'px'; z.width = Math.round(iw * 0.46) + 'px';
  const bs = $('bStart').style, bh = Math.round(Math.min(0.09 * ih, 40)); bs.height = bh + 'px'; bs.minWidth = Math.round(bh * 1.9) + 'px'; bs.fontSize = Math.round(Math.min(0.036 * ih, 14)) + 'px'; bs.right = Math.round(Math.max(8, sa.r)) + 'px'; bs.top = Math.round(tall && ih - ch > 3.4 * u ? ch + 8 : Math.max(0.09 * ih, sa.t)) + 'px'; }
let stickRest = () => {};
A.build();
/* затемнение по краям экрана: один раз растягивается под ширину экрана и дальше рисуется без растяжения */
let vigC = null; function vig() { if (!vigC || vigC.width !== W * Z) { vigC = document.createElement('canvas'); vigC.width = W * Z; vigC.height = VH * Z; const x = vigC.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(A.VIG, 0, 0, W * Z, VH * Z); } cx.drawImage(vigC, 0, 0, W, VH); }
const S = A.S, F = A.F, text = A.text;
/* экран вдвое подробнее игровых координат: всё рисуется в игровых точках, картинки — с половинным размером */
const snap = v => Math.round(v * Z) / Z;
const put = (c, x, y, pad) => cx.drawImage(c, snap(x) - pad / Z, snap(y) - pad / Z, c.width / Z, c.height / Z);
const spr = (n, x, y, fl) => { const c = (fl ? F : S)[n]; if (c) put(c, x, y, A.PAD[n]); };
const sprW = (n, x, y, fl) => put(A.white(n, fl), x, y, A.PAD[n]);
const heroAt = (img, x, y) => cx.drawImage(img, snap(x) - 8, snap(y) - 6, 32, 32);
/* картинка, растянутая от нижней середины: приседание и вытягивание */
function sprQ(n, x, y, fl, qx, qy, wh) { const c = wh ? A.white(n, fl) : (fl ? F : S)[n]; if (!c) return; if (qx === 1 && qy === 1) return put(c, x, y, A.PAD[n]); const pad = A.PAD[n] / Z, w = c.width / Z, h = c.height / Z, lw = w - pad * 2, lh = h - pad * 2; cx.drawImage(c, snap(x) + lw / 2 - (lw / 2 + pad) * qx, snap(y) + lh - (lh + pad) * qy, w * qx, h * qy); }
/* картинка, колышущаяся волной — чем ниже, тем сильнее (призрак) */
function sprWave(n, x, y, fl, t) { const c = (fl ? F : S)[n], pad = A.PAD[n] / Z, X = snap(x) - pad, Y = snap(y) - pad; for (let r = 0; r < c.height; r += 2) cx.drawImage(c, 0, r, c.width, 2, X + Math.round(Math.sin(t / 7 + r / 6) * (r / c.height) * 1.6 * Z) / Z, Y + r / Z, c.width / Z, 1); }
const ctext = (s, y, col, sh) => text(cx, s, Math.round((VW - s.length * 8) / 2), y, col, sh);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- Сохранение ---------- */
const KEY = 'portret-v1'; const SAVE = { level: 0, char: 'harry', sound: true, best: 0, notes: 0, won: false };
try { Object.assign(SAVE, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) {} };
SND.setMuted(!SAVE.sound);

/* ---------- Управление: клавиатура, сенсорные кнопки, геймпад ---------- */
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyZ: 'a', Space: 'a', KeyK: 'a', KeyX: 'b', KeyJ: 'b', ShiftLeft: 'b', Enter: 'start', Escape: 'start', KeyP: 'start' };
const held = {}, seen = {}, rel = {}, now = {}, prev = {}; let tap = false, usedTouch = false;
/* нажатие «защёлкивается», пока игра его не увидит: быстрый тычок пальцем не теряется между кадрами */
const press = k => { held[k] = true; seen[k] = false; rel[k] = false; }, release = k => { if (seen[k]) held[k] = false; else rel[k] = true; };
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (k) { if (!e.repeat) press('k_' + k); e.preventDefault(); SND.init(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) { release('k_' + k); e.preventDefault(); } });
function bindBtn(id, names) { const el = document.getElementById(id); if (!el) return; const on = e => { e.preventDefault(); for (const n of names) press('t_' + n); el.classList.add('on'); SND.init(); touchMode(); }, off = e => { e.preventDefault(); for (const n of names) release('t_' + n); el.classList.remove('on'); };
  el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (x) {} on(e); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('contextmenu', e => e.preventDefault()); }
/* сенсорные кнопки справа: «прыжок», «сундук», «вверх» (бросок сундука вверх), пауза */
bindBtn('bA', ['a']); bindBtn('bB', ['b']); bindBtn('bUp', ['up', 'b']); bindBtn('bStart', ['start']);
/* Стик слева: палец ставится в любое место левой части экрана — стик появляется под ним. Ведёшь влево или вправо — герой идёт,
   вниз — приседает (с сундуком прячется), вверх — «вверх». Если палец ушёл дальше края стика, стик едет за пальцем: развернуться можно коротким движением. */
{ const zone = document.getElementById('zoneL'), base = document.getElementById('stick'), knob = document.getElementById('knob'), DIRS = ['left', 'right', 'up', 'down']; let pid = null, bx = 0, by = 0;
  const setDirs = want => { for (const k of DIRS) { const w = !!want[k]; if (w && (!held['t_' + k] || rel['t_' + k])) press('t_' + k); else if (!w && held['t_' + k] && !rel['t_' + k]) release('t_' + k); } };
  const moveBase = (x, y) => { bx = x; by = y; base.style.left = Math.round(x - SK.D / 2) + 'px'; base.style.top = Math.round(y - SK.D / 2) + 'px'; base.style.right = 'auto'; base.style.bottom = 'auto'; };
  stickRest = () => { if (pid !== null) { try { zone.releasePointerCapture(pid); } catch (x) {} } pid = null; base.classList.remove('on'); knob.style.transform = ''; moveBase(SK.x, SK.y); };
  const upd = e => { let dx = e.clientX - bx, dy = e.clientY - by; const d = Math.hypot(dx, dy), R = SK.R; if (d > R) { const f = (d - R) / d; moveBase(bx + dx * f, by + dy * f); dx -= dx * f; dy -= dy * f; }
    knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)'; const ax = Math.abs(dx), ay = Math.abs(dy), dead = R * 0.3, hor = ax >= ay * 0.7;
    setDirs({ left: hor && dx < -dead, right: hor && dx > dead, up: !hor && dy < -dead * 1.4, down: !hor && dy > dead * 1.4 }); };
  if (zone) { zone.addEventListener('pointerdown', e => { e.preventDefault(); SND.init(); touchMode(); if (pid !== null) return; pid = e.pointerId; try { zone.setPointerCapture(pid); } catch (x) {}
      /* палец попал в сам стик — стик стоит на месте, и нажатие на его край сразу ведёт героя; мимо — стик переезжает под палец */
      if (Math.hypot(e.clientX - SK.x, e.clientY - SK.y) <= SK.D / 2) moveBase(SK.x, SK.y); else moveBase(e.clientX, e.clientY); base.classList.add('on'); upd(e); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === pid) upd(e); }); const end = e => { if (e.pointerId !== pid) return; e.preventDefault(); setDirs({}); stickRest(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('contextmenu', e => e.preventDefault()); } }
cv.addEventListener('pointerdown', e => { e.preventDefault(); tap = true; SND.init(); if (e.pointerType === 'touch') touchMode(); });
function touchMode() { if (!usedTouch) { usedTouch = true; document.body.classList.add('touch'); layout(); } }
function layout() { fit(); }
addEventListener('resize', layout); if (matchMedia('(pointer: coarse)').matches) touchMode(); layout();
function readInput() {
  for (const k of ['left', 'right', 'up', 'down', 'a', 'b', 'start']) { prev[k] = now[k]; let v = false; for (const src of ['k_', 't_']) { const id = src + k; if (held[id]) { v = true; seen[id] = true; if (rel[id]) { held[id] = false; rel[id] = false; } } } now[k] = v; }
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  if (gp) { const b = i => gp.buttons[i] && gp.buttons[i].pressed; now.left = now.left || b(14) || gp.axes[0] < -0.4; now.right = now.right || b(15) || gp.axes[0] > 0.4; now.up = now.up || b(12) || gp.axes[1] < -0.5; now.down = now.down || b(13) || gp.axes[1] > 0.5; now.a = now.a || b(0); now.b = now.b || b(2) || b(1); now.start = now.start || b(9); if (now.a || now.b || now.start) SND.init(); }
}
const hit = k => now[k] && !prev[k];
const okPressed = () => hit('a') || hit('start') || tap;
/* ---------- Картинка уровня: плитки, края, тени, украшения ---------- */
let levelCanvas = null, amb = [], sway = []; const CH = 256, SWAY = { d_tuft: 1, d_flower: 1, d_fern: 1, d_bush: 1 };
function renderLevel(L, themeName, ents) {
  sway = []; const th = A.TH[themeName], n = Math.ceil(L.w * T / CH), ch = []; let sd = 17 + L.w; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < n; i++) { const [c, x] = A.mk(CH * Z, VH * Z); x.imageSmoothingEnabled = false; x.setTransform(Z, 0, 0, Z, -i * CH * Z, 0); ch.push([c, x]); }
  const on = (lx, lw, fn) => { for (let i = Math.max(0, Math.floor((lx - 2) / CH)); i <= Math.min(n - 1, Math.floor((lx + lw + 2) / CH)); i++) fn(ch[i][1]); };
  const img = (c, lx, ly, pad) => on(lx, c.width / Z, x => x.drawImage(c, lx - (pad || 0) / Z, ly - (pad || 0) / Z, c.width / Z, c.height / Z)), box = (col, lx, ly, w, h) => on(lx, w, x => { x.fillStyle = col; x.fillRect(lx, ly, w, h); });
  const at = (tx, ty) => (ty < 0 || ty >= L.h || tx < 0 || tx >= L.w) ? ' ' : L.tiles[ty][tx], hard = t => t === '#' || t === 'B';
  const busy = new Set(); if (L.door) busy.add(Math.floor(L.door.x / T)); for (const cp of L.checkpoints) busy.add(Math.floor(cp.x / T)); for (const e of ents || []) if (e.kind === 'crate') busy.add(Math.floor((e.x + 8) / T));
  /* тени от блоков и площадок на стену позади */
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { const t = L.tiles[ty][tx]; if (t === 'B' && at(tx, ty + 1) === ' ') { box('rgba(0,0,10,.3)', tx * T + 2, ty * T + 16, 16, 2.5); box('rgba(0,0,10,.16)', tx * T + 2, ty * T + 18.5, 16, 1.5); } else if (t === '=') { box('rgba(0,0,10,.28)', tx * T + 2, ty * T + 6, 16, 2); box('rgba(0,0,10,.14)', tx * T + 2, ty * T + 8, 16, 1.5); } }
  /* украшения на земле */
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { if (L.tiles[ty][tx] === '#' && ty > 1 && at(tx, ty - 1) === ' ' && !busy.has(tx) && rnd() < 0.27) { const name = th.deco[Math.floor(rnd() * th.deco.length)], d = S[name], pad = A.PAD[name], w = (d.width - pad * 2) / Z, h = (d.height - pad * 2) / Z; if (tx * T + 8 + w / 2 < L.w * T && tx * T + 8 - w / 2 > 0 && (w <= 16 || (hard(at(tx - 1, ty)) && hard(at(tx + 1, ty))))) { if (SWAY[name]) sway.push({ n: name, x: tx * T + 8 - w / 2, y: ty * T - h, w, b: ty * T }); else img(d, tx * T + 8 - w / 2, ty * T - h, pad); } } }
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { const t = L.tiles[ty][tx], px = tx * T, py = ty * T;
    if (t === '#') { const isTop = !hard(at(tx, ty - 1)); img(isTop ? th.top[tx & 1] : th.fill[(tx + ty) & 1], px, py); let depth = 0; while (depth < 6 && hard(at(tx, ty - depth - 1))) depth++; if (depth > 0) box('rgba(4,2,16,' + Math.min(0.42, depth * 0.085).toFixed(3) + ')', px, py, 16, 16);
      if (!hard(at(tx - 1, ty)) && tx > 0) { box(th.edge, px, py + (isTop ? 1 : 0), 1, 16 - (isTop ? 1 : 0)); box('rgba(255,255,255,.1)', px + 1, py + (isTop ? 4 : 0), 0.5, 16 - (isTop ? 4 : 0)); }
      if (!hard(at(tx + 1, ty)) && tx < L.w - 1) { box(th.edge, px + 15, py + (isTop ? 1 : 0), 1, 16 - (isTop ? 1 : 0)); box('rgba(0,0,10,.22)', px + 13, py + (isTop ? 4 : 0), 2, 16 - (isTop ? 4 : 0)); } }
    else if (t === 'B') img(th.block, px, py);
    else if (t === '=') { const l = at(tx - 1, ty) === '=', r = at(tx + 1, ty) === '='; img(th.plat[l && r ? (tx & 1 ? 'M' : 'P') : !l ? 'L' : 'R'], px, py); } }
  return ch.map(c => c[0]);
}
/* живые мелочи в воздухе: листья, пылинки, капли, светлячки, блики */
function initAmb(kind) { amb = []; let sd = 31; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const n = Math.round((kind === 'drip' ? 6 : kind === 'glint' ? 7 : kind === 'rain' ? 46 : 14) * W / 256); for (let i = 0; i < n; i++) amb.push({ x: r() * 512, y: 20 + r() * 170, p: r() * 100, s: 0.5 + r() }); amb.kind = kind; }
function drawAmb(cam, t) {
  const k = amb.kind, off = cam * 0.85;
  amb.forEach((a, i) => {
    let x, y;
    if (k === 'leaf') { a.y += 0.22 * a.s; a.x -= 0.35 * a.s; if (a.y > 196) { a.y = 16; a.x += 90; } x = a.x - off + Math.sin((t + a.p * 9) / 18) * 5; y = a.y; x = ((x % W) + W) % W; cx.fillStyle = i % 3 ? '#e45c10' : '#f8b800'; cx.fillRect(x | 0, y | 0, 2, 1); cx.fillRect((x | 0) + (((t >> 3) + i) & 1), (y | 0) + 1, 1, 1); }
    else if (k === 'mote') { a.y -= 0.07 * a.s; if (a.y < 20) a.y = 190; x = a.x - off * 0.6 + Math.sin((t + a.p * 9) / 40) * 6; x = ((x % W) + W) % W; if (((t >> 4) + i) % 4) { cx.fillStyle = i % 2 ? 'rgba(252,224,168,.7)' : 'rgba(252,224,168,.4)'; cx.fillRect(x | 0, a.y | 0, 1, 1); } }
    else if (k === 'drip') { a.y += 2.6; if (a.y > 200) { a.y = -40 - a.p * 3; a.x = (a.x + 97) % W; } x = ((a.x - off) % W + W) % W; if (a.y > 16) { cx.fillStyle = '#5c9cfc'; cx.fillRect(x | 0, a.y | 0, 1, 3); if (a.y > 190) { cx.fillRect((x | 0) - 2, 198, 1, 1); cx.fillRect((x | 0) + 2, 198, 1, 1); } } }
    else if (k === 'fly') { x = a.x - off * 0.7 + Math.sin((t + a.p * 20) / 37) * 14; y = a.y * 0.7 + 40 + Math.cos((t + a.p * 31) / 29) * 9; x = ((x % W) + W) % W; const ph = ((t >> 3) + i * 3) % 9; if (ph < 6) { cx.fillStyle = ph < 2 ? '#b8f818' : '#f8f858'; cx.fillRect(x | 0, y | 0, 1, 1); if (ph === 3) { cx.fillStyle = 'rgba(248,248,88,.35)'; cx.fillRect((x | 0) - 1, y | 0, 3, 1); cx.fillRect(x | 0, (y | 0) - 1, 1, 3); } } }
    else if (k === 'rain') { a.y += 5 + a.s * 2; a.x -= 1.4; if (a.y > 214) { a.y = -8 - a.p * 0.6; a.x = (a.x + 61) % W; } x = ((a.x - off) % W + W) % W; cx.fillStyle = i % 3 ? 'rgba(170,190,255,.5)' : 'rgba(215,228,255,.72)'; cx.fillRect(x, a.y, 0.5, 3); cx.fillRect(x - 0.5, a.y + 3, 0.5, 3); if (a.y > 204 && i % 4 === 0) { cx.fillRect(x - 2, 206, 1, 0.5); cx.fillRect(x + 1.5, 206, 1, 0.5); } }
    else if (k === 'glint') { const ph = (t + Math.floor(a.p * 7)) % 90; if (ph < 16) { x = ((a.x * 3 - off * 0.65) % W + W) % W; spr(ph < 5 || ph > 11 ? 'fxspark1' : 'fxspark', x - 4, a.y * 0.6 + 10); } }
  });
}
function drawBack(themeName, cam, t) {
  const th = A.TH[themeName], off = th.sp.map(s => -(((Math.floor(cam * s * Z) / Z) % 256 + 256) % 256)), eyes = !!th.eyes, ALLO = [-256, 0, 256, 512, 768];
  const span = base => ALLO.filter(o => base + o + 256 > VL && base + o < VR); /* какие повторы слоя попадают на экран */
  th.layers.forEach((l, i) => {
    const sp = span(off[i]), n0 = Math.floor(Math.floor(cam * th.sp[i] * Z) / Z / 256); for (const o of sp) cx.drawImage(i === 0 && th.sky2 && ((n0 + o / 256) & 1) ? th.sky2 : l, off[i] + o, 0, 256, 224);
    if (i === 0 && th.storm) { const ph = t % 430; if (ph < 4 || (ph > 9 && ph < 13)) { A.R(cx, 'rgba(200,210,255,' + (ph < 4 ? 0.5 : 0.28) + ')', VL, 0, VR - VL, VH); const n = Math.floor(t / 430); let bx = VL + 40 + (n * 97) % (VR - VL - 76), by = 0; for (let q = 0; q < 9; q++) { const nx = bx + ((q * 7 + n * 13) % 5 - 2) * 4, ny = by + 12; A.line(cx, '#ffffff', bx, by, nx, ny); A.line(cx, '#c8d0ff', bx + 1, by, nx + 1, ny); bx = nx; by = ny; } } }
    if (i === 0) for (const s of th.twinkle) { const ph = ((t >> 4) + s.x * 3 + s.y) % 7; if (ph < 3) continue; const y = s.y / Z; cx.fillStyle = s.c; for (const o of sp) { const x = s.x / Z + off[0] + o; cx.fillRect(x, y, 0.5, 0.5); if (ph > 4) { cx.fillRect(x - 0.5, y, 1.5, 0.5); cx.fillRect(x, y - 0.5, 0.5, 1.5); } if (ph === 6 && !(s.x & 1)) { cx.fillRect(x - 1, y, 2.5, 0.5); cx.fillRect(x, y - 1, 0.5, 2.5); } } }
    if (i === th.lightLayer) th.lights.forEach((l2, k) => { const on = eyes ? ((t >> 3) + (k >> 1) * 11) % 41 > 3 && ((t >> 6) + (k >> 1)) % 3 !== 0 : ((t >> 5) + k * 5) % 13 !== 0; if (eyes ? !on : on) return; cx.fillStyle = eyes ? '#ffd838' : (th.off || '#181444'); for (const o of sp) { cx.fillRect(l2[0] / Z + off[i] + o, l2[1] / Z, l2[2] / Z, l2[3] / Z); if (eyes) { cx.fillStyle = '#fff8c0'; cx.fillRect(l2[0] / Z + off[i] + o, l2[1] / Z, 0.5, 0.5); cx.fillStyle = '#ffd838'; } } });
    if (i === 1 && th.fog) { const f1 = -((t * 0.12 + cam * 0.3) % 256), f2 = -((cam * 0.42 - t * 0.07) % 256 + 256) % 256; for (const o of ALLO) { cx.drawImage(th.fog, f1 + o, 146, 256, 48); cx.globalAlpha = 0.7; cx.drawImage(th.fog, f2 + o, 112, 256, 48); cx.globalAlpha = 1; } }
    if (i === 0 && th.life === 'bats') for (let k = 0; k < 5; k++) { const x = VR + 16 - ((t * (0.45 + k * 0.06) + k * 83) % (VR - VL + 200)), y = 34 + k * 11 + Math.sin(t / 13 + k * 2) * 5, up = ((t >> 3) + k) & 1; cx.fillStyle = '#1c1238'; cx.fillRect(snap(x), snap(y), 2, 1.5); cx.fillRect(snap(x - 2.5), snap(y + (up ? -1.5 : 0.5)), 2.5, 1); cx.fillRect(snap(x + 2), snap(y + (up ? -1.5 : 0.5)), 2.5, 1); cx.fillRect(snap(x - 3.5), snap(y + (up ? -2 : 1.5)), 1.5, 1); cx.fillRect(snap(x + 4), snap(y + (up ? -2 : 1.5)), 1.5, 1); }
    if (i === 1 && th.life === 'candles') for (let k = 0; k < 6; k++) for (const o of sp) { const x = (k * 43 + 17) % 256 + off[1] + o, y = 30 + (k * 37) % 46 + Math.sin(t / 23 + k * 1.7) * 3; if (x < VL - 20 || x > VR + 20) continue; cx.globalAlpha = 0.7 + 0.2 * Math.sin(t / 5 + k); cx.drawImage(S.glow, x - 15, y - 20, 32, 32); cx.globalAlpha = 1; A.R(cx, '#6c4838', snap(x) - 0.5, snap(y) - 0.5, 3, 8); A.R(cx, '#f4e8c8', snap(x), snap(y), 2, 7); A.R(cx, '#ffffff', snap(x), snap(y), 0.5, 7); A.R(cx, '#c8b090', snap(x) + 1.5, snap(y), 0.5, 7); spr('fl_o' + (((t >> 3) + k) & 1), x - 2, y - 8); }
    if (i === 2 && th.life === 'moths') for (let k = 0; k < 6; k++) { const mw = VR - VL + 24, x = (((k * 61 * mw / 280 + t * 0.22 * (k % 2 ? 1 : -1)) % mw) + mw) % mw + VL - 12 + Math.sin(t / 19 + k) * 8, y = 56 + (k * 29) % 96 + Math.sin(t / 11 + k * 2) * 7, open = ((t >> 2) + k) & 1; cx.fillStyle = ['#ff9cd8', '#ffe060', '#9ce8ff'][k % 3]; if (open) { cx.fillRect(snap(x - 2), snap(y - 1), 1.5, 2.5); cx.fillRect(snap(x + 0.5), snap(y - 1), 1.5, 2.5); } else cx.fillRect(snap(x - 0.5), snap(y - 1.5), 1, 3); cx.fillStyle = '#201430'; cx.fillRect(snap(x - 0.5), snap(y - 0.5), 0.5, 2); }
    for (const f of th.flames) if (f.l === i) for (const o of sp) { const x = f.x + off[i] + o; if (x > VL - 20 && x < VR + 20) { const g = S[f.k === 'g' ? 'glowg' : 'glow']; cx.globalAlpha = 0.75 + 0.25 * Math.sin(t / 5 + f.x); cx.drawImage(g, x - 13, f.y - 12, 32, 32); cx.globalAlpha = 1; spr('fl_' + f.k + (((t >> 3) + (f.x | 0)) & 1), x, f.y); } }
  });
}

/* ---------- Отрисовка игры ---------- */
const EOFF = { armor: [-2, 0], pumpkin: [-1, -3], toad: [-2, -6], bat: [-1, 0], book: [-1, -3], ghost: [-1, -1], gargoyle: [-1, 0], plant: [-1, 0], spider: [-2, 0], mini: [-3, -8], sprout: [-2, -3], crow: [-1, -3] };
function enemySprite(e, time) {
  switch (e.type) {
    case 'toad': return 'toad' + (!e.onGround ? 1 : e.wait > 48 ? 2 : 0);
    case 'bat': return 'bat' + (e.on ? (time >> 2) & 1 : 2);
    case 'pumpkin': return 'pumpkin0';
    case 'spider': return 'spider' + (e.st === 'hang' || e.st === 'pause' ? 0 : (time >> 2) & 1);
    case 'gargoyle': case 'plant': { const k = e.t % 130; return e.type + (k > 50 && k < 76 ? 1 : 0); }
    case 'armor': return 'armor' + ((time >> 3) & 3);
    case 'crow': return 'crow' + ((time >> 2) & 1);
    default: return e.type + ((time >> 3) & 1);
  }
}
let G = null;
/* «живость»: герой приседает при приземлении и вытягивается в прыжке; экран открывается и закрывается кругом */
let hsq = 0, hPrevG = true, hPrevVy = 0, prevMode = '', iris = null, hTurn = 0, hPrevDir = 1, hitstop = 0;
function openIris() { const P = G.P; iris = { t: 0, n: 28, x: clamp(P.x + 5 - G.cam, 24, W - 24), y: clamp(P.y + 10, 30, VH - 30) }; }
function juice() { const P = G.P; if (P.dir !== hPrevDir) { if (P.onGround && !P.dead) hTurn = 6; hPrevDir = P.dir; } else if (hTurn > 0) hTurn--; if (P.onGround && !hPrevG && hPrevVy > 2) hsq = -1; else if (!P.onGround && hPrevG && P.vy < -2) hsq = 1; hsq *= 0.82; if (Math.abs(hsq) < 0.04) hsq = 0; hPrevG = P.onGround; hPrevVy = P.vy;
  if (prevMode === 'dead' && (G.mode === 'play' || G.mode === 'boss')) { openIris(); hsq = 0; } prevMode = G.mode; if (iris && ++iris.t >= iris.n) iris = null; }
function hole(x, y, r) { cx.fillStyle = '#04020c'; cx.beginPath(); cx.rect(VL, 0, VR - VL, VH); if (r > 0.5) { cx.moveTo(snap(x) + Math.round(r), snap(y)); cx.arc(snap(x), snap(y), Math.round(r), 0, 6.2832, true); cx.closePath(); } cx.fill('evenodd'); if (r > 0.5) { cx.strokeStyle = 'rgba(244,188,40,.55)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(snap(x), snap(y), Math.round(r) + 0.5, 0, 6.2832); cx.stroke(); } }
function groundY(xc, yb) { const L = G.L, tx = Math.floor(xc / T); if (tx < 0 || tx >= L.w) return -1; for (let ty = Math.max(0, Math.ceil((yb - 3) / T)); ty < L.h && ty * T < yb + 76; ty++) if (GM.solid(L, tx, ty) || GM.oneWay(L, tx, ty)) return ty * T; return -1; }
function shadow(xc, yb, w, cam, a) { const gy = groundY(xc, yb); if (gy < 0) return; const k = Math.max(0, 1 - (gy - yb) / 76), ww = w * (0.5 + 0.5 * k); cx.globalAlpha = a * (0.3 + 0.7 * k); cx.drawImage(S.shadow, snap(xc - cam - ww / 2), gy - 2, ww, 5.5); cx.globalAlpha = 1; }
function heroPose(P, mode, time) {
  if (P.dead) return 'hurt'; if (mode === 'bossdead' || mode === 'clear') return P.onGround ? ((time >> 3) & 1 ? 'win1' : 'win') : 'fall';
  if (P.hurtT > 0) return 'hurt'; if (P.hide || P.duck) return 'duck'; if (P.throwT > 0) return P.throwT > 5 ? 'throw' : 'throw1';
  if (!P.onGround) return P.vy < -1.3 ? 'jump' : P.vy < 1.3 ? 'apex' : 'fall';
  if (P.liftT > 2) return 'lift'; if (hsq < -0.4) return 'land';
  if (Math.abs(P.vx) > 0.1) return 'run' + (Math.floor(P.walk / 3) % A.RUNN);
  return time % 170 < 6 ? 'blink' : 'idle' + ((time >> 4) & 3);
}
/* картинка, качающаяся от корня: трава и цветы на ветру */
function sprSway(n, x, y, amt) { const c = S[n], pad = A.PAD[n] / Z, X = snap(x) - pad, Y = snap(y) - pad, H = c.height; for (let r = 0; r < H; r += 2) { const k = 1 - r / H; cx.drawImage(c, 0, r, c.width, 2, X + Math.round(amt * k * k * Z) / Z, Y + r / Z, c.width / Z, 1); } }
const back = u => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
let hpPrev = 3, lostH = [];
function drawGame() {
  const L = G.L, P = G.P, cam = snap(G.cam), th = A.TH[G.def.theme], time = G.time, sh = G.shake ? (G.shake % 2 ? 1 : -1) : 0;
  drawBack(G.def.theme, cam, time); if (th.dim) veil(th.dim);
  cx.save(); cx.translate(0, sh);
  const B = G.boss;
  if (G.inBoss && G.def.boss === 'morok') for (let i = 0; i < 3; i++) { const [fx, fy] = GM.MOROK_SLOTS[i]; A.R(cx, 'rgba(0,0,10,.3)', fx - 5 - cam, fy - 5, 32, 40); spr('pframe', fx - 7 - cam, fy - 8); }
  if (B && B.type === 'morok' && B.st === 'hidden' && B.next !== undefined && B.st_t > B.wait - 28 && (time & 2)) { const [fx, fy] = GM.MOROK_SLOTS[B.next]; A.R(cx, '#f8b800', fx + 6 - cam, fy + 10, 2, 2); A.R(cx, '#f8b800', fx + 11 - cam, fy + 10, 2, 2); }
  for (let i = Math.max(0, Math.floor(cam / CH)); i < levelCanvas.length && i * CH < cam + W; i++) cx.drawImage(levelCanvas[i], i * CH - cam, 0, CH, VH);
  { const aw = L.w * T, zones = []; if (cam < 0) zones.push([0, -cam, -cam - 16, 1]); if (cam + W > aw) zones.push([aw - cam, W, aw - cam, 0]);
    for (const [x0, x1, px, left] of zones) { for (let x = x0 - ((x0 % 16) + 16) % 16; x < x1; x += 16) { const k = ((x + cam) >> 4) & 1; cx.drawImage(th.top[k], x, 192, 16, 16); cx.drawImage(th.fill[k], x, 208, 16, 16); } A.R(cx, 'rgba(4,2,16,.3)', x0, 0, x1 - x0, VH);
      for (let y = 0; y < 192; y += 16) cx.drawImage(th.block, px, y, 16, 16); A.R(cx, 'rgba(4,2,16,.34)', px, 0, 16, 192); A.R(cx, 'rgba(255,255,255,.14)', left ? px + 15 : px, 0, 1, 192); A.R(cx, 'rgba(0,0,10,.3)', left ? px + 16 : px - 3, 0, 3, 192); } }
  { const hz = th.hazard[(time >> 4) & 1], x0 = Math.max(0, Math.floor(cam / T)), x1 = Math.min(L.w - 1, x0 + Math.ceil(W / T)); for (let ty = 0; ty < L.h; ty++) for (let tx = x0; tx <= x1; tx++) if (L.tiles[ty][tx] === '^') cx.drawImage(hz, tx * T - cam, ty * T, 16, 16); }
  for (const d of sway) { const x = d.x - cam; if (x < -24 || x > W + 8) continue; const dp = P.x + P.w / 2 - (d.x + d.w / 2), near = !P.dead && Math.abs(dp) < 12 && Math.abs(P.y + P.h - d.b) < 6 ? (dp > 0 ? -1 : 1) * (1 - Math.abs(dp) / 12) * 2.6 : 0; sprSway(d.n, x, d.y, Math.sin(time / 21 + d.x * 0.09) * (0.8 + 0.5 * Math.sin(time / 83 + d.x * 0.013)) + near); }
  if (L.door && !G.inBoss) spr('door' + (G.mode === 'door' ? 1 : 0), L.door.x - cam, L.door.y);
  for (const cp of L.checkpoints) { if (cp.on) { cx.globalAlpha = 0.8 + 0.2 * Math.sin(time / 6); cx.drawImage(S.glow, cp.x - cam - 8, cp.y - 8, 32, 32); cx.globalAlpha = 1; } spr('lamp' + (cp.on ? 1 : 0), cp.x - cam, cp.y); }
  for (const e of G.ents) { if (e.dead) continue; const x = e.x - cam; if (x < -40 || x > W + 40) continue;
    if (e.kind === 'enemy') shadow(e.x + e.w / 2, e.y + e.h, e.w + 5, cam, e.type === 'ghost' ? 0.5 : 1); else if (e.kind === 'crate' && e.state !== 'rest') shadow(e.x + 8, e.y + 16, 17, cam, 1); else if (e.kind === 'item') shadow(e.x + 4, e.y + 10, 8, cam, 0.7); }
  if (B && B.vis) shadow(B.x + B.w / 2, B.y + B.h, B.w + 6, cam, 1); if (!P.dead) shadow(P.x + P.w / 2, P.y + P.h, 14, cam, 1);
  for (const e of G.ents) {
    if (e.dead) continue; const x = e.x - cam; if (x < -40 || x > W + 40) continue;
    if (e.kind === 'crate') { if (e._ps === 'fall' && e.state === 'rest') e._sq = 7; e._ps = e.state; if (e._sq > 0) e._sq--; if (e.state === 'rest' || e.state === 'fall') { const q = (e._sq || 0) / 7; sprQ(e.heavy ? 'heavy' : 'crate', x, e.y, false, 1 + 0.16 * q, 1 - 0.2 * q); } }
    else if (e.kind === 'item') { const by = e.float ? Math.round(Math.sin((time + e.t * 3) / 12) * 2) : 0; spr(e.type === 'star' ? 'star' + [0, 1, 0, 2][(time >> 3) & 3] : e.type, x, e.y + by); if (e.type === 'note') twink(x + 1, e.y + by + 2, 2); if (e.type === 'star' || e.type[0] === 'p') { const ph = (time + (e.x | 0) * 5) % 84; if (ph < 12) spr(ph < 4 || ph > 8 ? 'fxspark1' : 'fxspark', x + 3, e.y + by - 4); } }
    else if (e.kind === 'enemy') { if (e.flash > 0 && (time & 1) && !(e.white > 0)) continue; const o = EOFF[e.type], pop = e.white > 0 ? 1.14 : 1, air = e.type === 'toad' && !e.onGround ? clamp(Math.abs(e.vy || 0) * 0.04, 0, 0.16) : 0, walker = e.type === 'armor' || e.type === 'sprout' || e.type === 'mini' || e.type === 'plant' || e.type === 'gargoyle' || (e.type === 'toad' && e.onGround) || (e.type === 'pumpkin' && !e.on), br = walker ? 0.04 * Math.sin(time / 5 + (e.x0 || 0)) : 0; if (e._d === undefined) e._d = e.dir; if (e.dir !== e._d) { e._d = e.dir; e._tt = 6; } else if (e._tt > 0) e._tt--; const tq = 1 - 0.55 * (e._tt || 0) / 6, draw = (n, a, b, fl) => sprQ(n, a, b, fl, pop * (1 - air * 0.7) * tq * (1 - br), pop * (1 + air) * (1 + br), e.white > 0);
      if (e.type === 'spider') { cx.fillStyle = '#c8d0f0'; cx.fillRect(snap(x + e.w / 2) - 0.25, Math.round(e.y0 - 16), 0.5, Math.round(e.y - e.y0 + 18)); }
      if (e.type === 'pumpkin' && e.on) draw('pumpkinR' + ((Math.floor(e.x / 5) % 8 + 8) % 8), x - 1, e.y - 1.5);
      else if (e.type === 'ghost') { cx.globalAlpha = 0.74 + 0.14 * Math.sin(time / 9); if (e.white > 0) draw(enemySprite(e, time), x + o[0], e.y + o[1], e.dir > 0); else sprWave(enemySprite(e, time), x + o[0], e.y + o[1], e.dir > 0, time + (e.x0 | 0)); cx.globalAlpha = 1; }
      else draw(enemySprite(e, time), x + o[0] + (e.type === 'pumpkin' && !e.on && e.t % 90 < 8 ? (time & 2) - 1 : 0), e.y + o[1], e.dir > 0); }
  }
  if (B && B.vis && B.type === 'flytrap') { const hx = B.x + 14 - cam, hy = B.y + 18, rx = 128 - cam, ry = 190, mx = rx + (hx - rx) * 0.15, my = (ry + hy) / 2 - 34; spr('b_bulb', rx - 16, 179);
    for (let i = 0; i <= 13; i++) { const u = i / 13, v = 1 - u, sx = v * v * rx + 2 * v * u * mx + u * u * hx + Math.sin(time / 9 + i * 0.8) * 1.6 * Math.sin(u * 3.1416), sy = v * v * ry + 2 * v * u * my + u * u * hy; spr('b_stalk', sx - 3, sy - 3); if (i % 4 === 2) { cx.fillStyle = '#2c9450'; cx.fillRect(snap(sx + (i % 8 === 2 ? 2.5 : -5.5)), snap(sy - 1), 3, 1.5); cx.fillStyle = '#b8f890'; cx.fillRect(snap(sx + (i % 8 === 2 ? 2.5 : -5.5)), snap(sy - 1), 3, 0.5); } } }
  if (B && B.vis && !(B.flash > 0 && (time & 2) && !(B.white > 0)) && !((B.st === 'appear' || B.st === 'vanish') && (time & 1))) {
    const x = Math.round(B.x) - cam, y = Math.round(B.y), bp = B.white > 0 ? 1.07 : 1, bs = B.type === 'pumpkin' ? clamp(Math.abs(B.vy || 0) * 0.022, 0, 0.12) : 0, ip = G.mode === 'bossintro' ? back(Math.min(1, G.modeT / 26)) : 1, br = B.st === 'stun' || B.st === 'stuck' ? 0 : 0.022 * Math.sin(time / 9), draw = (n, a, b, fl) => sprQ(n, a, b, fl, bp * ip * (1 - bs * 0.7) * (1 - br), bp * ip * (1 + bs) * (1 + br), B.white > 0);
    if (B.type === 'pumpkin') draw('b_pumpkin' + (B.st === 'wait' ? (B.st_t < 8 || B.st_t > (B.hp <= 3 ? 16 : 36) ? 1 : 0) : (B.vy < -1.5 ? 2 : 0)), x - 2, y - 6, B.dir > 0);
    else if (B.type === 'grimoire') draw('b_grimoire' + [0, 1, 0, 2][(time >> 3) & 3], x - 1, y - 2);
    else if (B.type === 'cauldron') { draw('b_cauldron' + ((time >> 4) & 1), x - 1, y - 6); const bt = time % 40; if (bt < 24) { cx.fillStyle = '#b8f818'; cx.fillRect(x + 6 + (time >> 5) % 3 * 7, y - 8 - (bt >> 2), 2, 2); } }
    else if (B.type === 'spiderq') { cx.fillStyle = '#c8d0f0'; cx.fillRect(x + 14.75, 0, 0.5, y + 4); draw('b_spiderq' + (B.st === 'shake' ? (time >> 1) & 1 : (time >> 3) & 1), x - 1 + (B.st === 'shake' ? (time & 2) - 1 : 0), y - 2); }
    else if (B.type === 'flytrap') { draw('b_flytrap' + (B.open < 0.25 ? 0 : B.open < 0.7 ? 1 : 2), x - 2 + (B.st === 'aim' ? (time & 2) - 1 : 0), y - 2); if (B.st === 'stuck') for (let i = 0; i < 3; i++) { const a = time / 6 + i * 2.09; spr((time >> 2) & 1 ? 'fxspark1' : 'fxspark', x + 10 + Math.cos(a) * 13, y - 9 + Math.sin(a) * 3); } }
    else if (B.type === 'knight') { const fr = B.st === 'windup' ? 2 : B.st === 'charge' ? 3 : B.st === 'stun' ? 4 : (time >> 3) & 1, fl = B.dir > 0; if (B.st === 'charge') { cx.globalAlpha = 0.16; spr('b_knight3', x - 1 - B.vx * 5, y - 2, fl); cx.globalAlpha = 0.34; spr('b_knight3', x - 1 - B.vx * 2.5, y - 2, fl); cx.globalAlpha = 1; } draw('b_knight' + fr, x - 1 + (B.st === 'windup' ? (time & 2) - 1 : 0), y - 2, fl); if (B.st === 'stun') for (let i = 0; i < 3; i++) { const a = time / 6 + i * 2.09; spr((time >> 2) & 1 ? 'fxspark1' : 'fxspark', x + 9 + Math.cos(a) * 12, y + 2 + Math.sin(a) * 3); } }
    else if (B.type === 'morok') { draw('b_morok' + (B.st === 'cast' ? 1 : (time >> 4) & 1 ? 2 : 0), x - 3, y - 4, B.dir > 0); if (B.st === 'cast' || B.st === 'appear') for (let i = 0; i < 4; i++) { const a = time / 7 + i * 1.57; cx.fillStyle = i % 2 ? '#f878f8' : '#fcfcfc'; cx.fillRect(Math.round(x + 9 + Math.cos(a) * 16), Math.round(y + 12 + Math.sin(a) * 18), 1, 1); } }
  }
  /* герой */
  if (!(P.inv > 0 && !P.dead && P.hurtT <= 0 && (time & 2))) {
    const pose = heroPose(P, G.mode, time), carry = !!P.carry && pose !== 'duck' && pose !== 'hurt' && pose !== 'throw' && pose !== 'throw1', img = A.hero(G.char, pose, carry, P.dir < 0);
    const sx = Math.round(P.x) - 3 - cam, sy = Math.round(P.y) - 4 - (pose === 'win' || pose === 'win1' ? Math.round(Math.abs(Math.sin(time / 7)) * 5) : 0);
    if (P.dead && (P.dead >> 3) & 1) { cx.save(); cx.translate(snap(sx) + 8, sy + 12); cx.scale(1, -1); cx.drawImage(img, -16, -18, 32, 32); cx.restore(); } else if (hsq || hTurn) { const qy = 1 + hsq * 0.15, qx = (1 - hsq * 0.11) * (1 - 0.5 * hTurn / 6); cx.drawImage(img, snap(sx) + 8 - 16 * qx, sy + 24 - 30 * qy, 32 * qx, 32 * qy); } else heroAt(img, sx, sy);
  }
  if (!P.dead) { const px = Math.round(P.x) - cam, py = Math.round(P.y);
    if (P.boost > 0 && (P.boost > 180 || (time & 4))) for (let i = 0; i < 4; i++) { const q = (time * 1.3 + i * 5) % 18; cx.fillStyle = i % 2 ? '#b8f818' : '#f0ffa0'; cx.fillRect(snap(px + 5 + Math.sin(time / 4 + i * 1.9) * 7), snap(py + 20 - q), 1, 1); }
    if (P.power > 0 && (P.power > 180 || (time & 4))) { for (let i = 0; i < 3; i++) { const a = time / 5 + i * 2.09; cx.fillStyle = i % 2 ? '#ffd050' : '#ff6838'; cx.fillRect(snap(px + 5 + Math.cos(a) * 9), snap(py + 9 + Math.sin(a) * 11), 1, 1); } if (P.carry && !P.carry.heavy) { cx.globalAlpha = 0.6 + 0.25 * Math.sin(time / 4); cx.drawImage(S.glow, Math.round(P.carry.x) - cam - 8, Math.round(P.carry.y) - 8, 32, 32); cx.globalAlpha = 1; } }
    if (P.shield > 0 && (P.shield > 180 || (time & 4))) { cx.globalAlpha = 0.72 + 0.16 * Math.sin(time / 7); spr('shieldB' + ((time >> 4) & 1), px - 5, py - 4); cx.globalAlpha = 1; } }
  if (P.carry) spr(P.carry.heavy ? 'heavy' : 'crate', Math.round(P.carry.x) - cam, Math.round(P.carry.y) - (P.hide ? 0 : Math.round(24 * hsq * 0.15 * Z) / Z));
  for (const e of G.ents) {
    if (e.dead) continue; const x = e.x - cam;
    if (e.kind === 'crate' && e.state === 'thrown') { const n = e.heavy ? 'heavy' : e.grav ? 'crate_r' + ((e.t >> 2) & 3) : 'crate'; if (e.power) { cx.globalAlpha = 0.8; cx.drawImage(S.glow, x - 8, e.y - 8, 32, 32); cx.globalAlpha = 1; } if (!e.grav) { cx.globalAlpha = 0.18; spr(n, x - e.vx * 4, e.y); cx.globalAlpha = 0.38; spr(n, x - e.vx * 2, e.y); cx.globalAlpha = 1; } spr(n, x, e.y); }
    else if (e.kind === 'shot') { const n = e.sprite, alt = (time >> 2) & 1; spr(n === 'fire' ? 'fire' + (alt ? '1' : '') : n === 'spark' ? 'spark' + (alt ? '1' : '') : n === 'flame' ? 'flame' + (alt ? '1' : '') : n, x - 1, e.y - 1, e.vx < 0); }
    else if (e.kind === 'fx') {
      if (e.type === 'poof') spr('poof' + Math.min(2, Math.floor(e.t / 6)), x, e.y); else if (e.type === 'dust') spr('dust' + Math.min(2, Math.floor(e.t / 5)), x, e.y); else if (e.type === 'pow') spr('pow' + (e.t > 3 ? 1 : 0), x, e.y);
      else if (e.type === 'pop') { if (e.t < 34 || (e.t & 1)) text(cx, e.text, Math.round(x - e.text.length * 4), Math.round(e.y), '#f8b800', '#101018'); }
      else if (e.type === 'corpse') { const o = EOFF[e.etype], n = e.etype + '0', c = (e.dir > 0 ? F : S)[n], pd = A.PAD[n] / Z; cx.save(); cx.translate(snap(x + o[0]) + 8, snap(e.y + o[1]) + 8); cx.rotate((e.dir > 0 ? 1 : -1) * e.t * 0.16); cx.scale(1, -1); cx.drawImage(c, -8 - pd, -8 - pd, c.width / Z, c.height / Z); cx.restore(); }
      else if (e.type === 'fly') { const u = e.t / e.life, k = u * u * (3 - 2 * u), tx = e.icon === 'star' ? 88 : e.icon === 'life' ? 44 : 8 + Math.max(0, P.hp - 1) * 10, px = x + (tx - x) * k, py = e.y + (5 - e.y) * k - Math.sin(u * 3.1416) * 14; if (e.t > 3) spr('fxspark1', x + (tx - x) * (k - 0.08) - 2, e.y + (5 - e.y) * (k - 0.08) - Math.sin(u * 3.1416) * 14); spr(e.icon === 'star' ? 'star' + [0, 1, 0, 2][(time >> 2) & 3] : e.icon, px, py); }
      else if (e.type === 'spark') spr((e.t >> 2) & 1 ? 'fxspark1' : 'fxspark', x, e.y); else spr(e.type, x, e.y);
    }
  }
  if (th.fg) { const o = -(((Math.floor(cam * 1.4 * Z) / Z) % 256 + 256) % 256); for (let x = o; x < W; x += 256) cx.drawImage(th.fg, x, VH - 20, 256, 22); }
  cx.restore();
  drawAmb(cam, time); vig();
  if (G.flash > 0) { cx.fillStyle = 'rgba(252,252,252,' + Math.min(0.7, G.flash * 0.12).toFixed(2) + ')'; cx.fillRect(VL, 0, VR - VL, VH); }
  /* верхняя строка */
  for (let i = 0; i < 6; i++) A.R(cx, 'rgba(8,6,28,' + (0.5 - i * 0.07).toFixed(2) + ')', VL, i * 3, VR - VL, 3);
  for (let i = 0; i < 3; i++) if (!(P.hp === 1 && i === 0 && (time & 16))) spr(i < P.hp ? 'heart' : 'heart0', 8 + i * 10, 5);
  if (P.hp < hpPrev) for (let i = Math.max(0, P.hp); i < hpPrev; i++) lostH.push({ x: 8 + i * 10, y: 5, vx: 0.5 + i * 0.3, vy: -1.9, t: 0 }); hpPrev = P.hp; lostH = lostH.filter(h => h.t < 44); for (const h of lostH) { h.t++; h.x += h.vx; h.y += h.vy; h.vy += 0.15; cx.globalAlpha = Math.max(0, 1 - h.t / 44); sprQ('heart', h.x, h.y, false, Math.max(0.15, Math.abs(Math.cos(h.t / 5))), 1); cx.globalAlpha = 1; }
  spr('life', 44, 5); text(cx, '×' + Math.max(0, G.lives), 53, 5, '#fcfcfc', '#101018');
  const bump = G.bump > 6 ? 1 : 0; spr('star' + (G.bump > 0 ? 1 : 0), 88, 5 - bump); text(cx, '×' + String(G.stars).padStart(2, '0'), 97, 5 - bump, G.bump > 0 ? '#f8b800' : '#fcfcfc', '#101018');
  text(cx, String(G.score).padStart(6, '0'), W - 56, 5, '#fcfcfc', '#101018');
  { let hx = 8; for (const [k, n, mx, col] of [['shield', 'potS', 1500, '#58c8ff'], ['boost', 'potJ', 840, '#8cf040'], ['power', 'potF', 840, '#ff6838']]) { const v = P[k]; if (!(v > 0)) continue; if (v > 180 || (time & 8)) { spr(n, hx, 15); A.R(cx, '#101018', hx + 9, 17.5, 12, 4); A.R(cx, col, hx + 9.5, 18, Math.max(0.5, 11 * v / mx), 3); A.R(cx, 'rgba(255,255,255,.45)', hx + 9.5, 18, Math.max(0.5, 11 * v / mx), 1); } hx += 24; } }
  cx.save(); cx.translate(OX, 0); VL = -OX; VR = VW + OX;
  if (B && G.inBoss && B.hp > 0) { A.R(cx, '#3c1c08', 86, 17.5, 84, 7); A.R(cx, '#f4bc28', 86.5, 18, 83, 6); A.R(cx, '#fff0a0', 86.5, 18, 83, 0.5); A.R(cx, '#18101c', 87.5, 19, 81, 4); for (let i = 0; i < B.maxhp; i++) { const x = 88 + Math.floor(i * 80 / B.maxhp), w = Math.floor(80 / B.maxhp) - 1, on = i < B.hp; A.R(cx, on ? (B.white > 0 ? '#ffffff' : '#e83828') : '#3c3450', x, 19.5, w, 3); if (on && !(B.white > 0)) { A.R(cx, '#ff9c78', x, 19.5, w, 1); A.R(cx, '#981828', x, 22, w, 0.5); } } }
  if (G.mode === 'bossintro') { const k = Math.min(1, G.modeT / 16), bx = Math.round(-120 + 120 * k); A.R(cx, 'rgba(8,6,28,.82)', VL, 74, VR - VL, 44); A.R(cx, '#f4bc28', VL, 74, VR - VL, 1); A.R(cx, '#fff0a0', VL, 74, VR - VL, 0.5); A.R(cx, '#f4bc28', VL, 117, VR - VL, 1); A.R(cx, '#b06c10', VL, 117.5, VR - VL, 0.5);
    if ((G.modeT >> 3) & 1) text(cx, 'ОСТОРОЖНО!', bx + 88, 82, '#d82800', '#101018'); text(cx, G.def.bossName, VW - bx - 128 - G.def.bossName.length * 4, 100, '#fcfcfc', '#101018'); }
  if (G.level === 0 && !G.inBoss && G.time < 480 && G.cam < 60 && !dlg) { const kbd = !usedTouch, ty = kbd ? 195 : 46; A.R(cx, 'rgba(8,6,28,.82)', 4, ty, 248, 24); A.R(cx, '#f4bc28', 4, ty, 248, 0.5); A.R(cx, '#b06c10', 4, ty + 23.5, 248, 0.5); ctext(kbd ? 'Z - ПРЫЖОК  X - ВЗЯТЬ/БРОСИТЬ' : 'СЛЕВА СТИК, СПРАВА КНОПКИ', ty + 3, '#fcfcfc'); ctext('ВНИЗ С СУНДУКОМ - СПРЯТАТЬСЯ', ty + 13, '#f8b800'); }
  cx.restore(); VL = 0; VR = W;
  const ez = u => u * u * (3 - 2 * u);
  if (G.mode === 'door') hole(L.door.x + 8 - cam, L.door.y + 18, (1 - ez(Math.min(1, G.modeT / 34))) * 330);
  else if (G.mode === 'dead' && G.modeT > 68) hole(clamp(P.x + 5 - cam, 24, W - 24), 150, (1 - ez(Math.min(1, (G.modeT - 68) / 28))) * 330);
  else if (iris) hole(iris.x, iris.y, ez(iris.t / iris.n) * 330);
}

/* ---------- Экраны: заставка, выбор героя, рассказ ---------- */
let skyTop = '';
let scr = 'title', scrT = 0, menuI = 0, paused = false, pauseI = 0, story = null, fade = 0;
function go(s) { scr = s; scrT = 0; menuI = 0; fade = 14; }
function wrap(str, n) { const out = []; let line = ''; for (const w of str.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; }
/* крупная надпись: сглаженные буквы с переливом и обводкой; wave — буквы покачиваются волной, по ним пробегает блик */
function big(str, y, col, sh, wave) { const px = Math.round((VW - str.length * 16) / 2); for (let i = 0; i < str.length; i++) { if (str[i] === ' ') continue; const dy = wave ? Math.sin(scrT / 9 + i * 0.7) * 1.6 : 0, hl = wave && ((scrT >> 2) % 40) === i, g = A.glyph(str[i], 2, hl ? '#fff8d0' : col, sh || '#101018'); if (g) cx.drawImage(g.c, px + i * 16 - g.pad / Z, snap(y + dy) - g.pad / Z, g.c.width / Z, g.c.height / Z); } }
function sprS(n, x, y, s, fl) { const c = (fl ? F : S)[n], p = A.PAD[n] * s / Z; cx.drawImage(s === 2 ? A.x2(c) : c, x - p, y - p, c.width * s / Z, c.height * s / Z); }
function heroS(char, x, y, s, fl, pose, carry) { const c = A.hero(char, pose || (scrT % 150 < 6 ? 'blink' : 'idle' + ((scrT >> 4) & 3)), carry, fl); cx.drawImage(s === 2 ? A.x2(c) : c, x - 8 * s, y - 6 * s, 32 * s, 32 * s); }
function frame(x, y, w, h) { A.R(cx, 'rgba(0,0,10,.35)', x - 3, y - 3, w + 10, h + 10); A.R(cx, '#6c3c08', x - 5, y - 5, w + 10, h + 10); A.R(cx, '#f4bc28', x - 4.5, y - 4.5, w + 9, h + 9); A.R(cx, '#fff0a0', x - 4.5, y - 4.5, w + 9, 1); A.R(cx, '#fad860', x - 4.5, y - 4.5, 1, h + 9); A.R(cx, '#b06c10', x + w + 3, y - 3.5, 1.5, h + 8); A.R(cx, '#b06c10', x - 3.5, y + h + 3, w + 8, 1.5); A.R(cx, '#6c3c08', x - 1, y - 1, w + 2, h + 2); A.R(cx, '#181428', x, y, w, h); }
const morokF = () => 'b_morok' + ((scrT >> 4) & 1 ? 2 : 0), me = () => G ? G.char : SAVE.char;
function fireworks() { for (let k = 0; k < 5; k++) { const q = scrT + k * 23, age = q % 115, n = Math.floor(q / 115), bx = 30 + ((n * 67 + k * 53) % 196), by = 22 + ((n * 41 + k * 29) % 40); if (age > 40) continue;
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + k, r = age * 0.9 + 2; if (age < 32 || (scrT & 1)) spr(age < 12 ? 'fxspark' : 'fxspark1', bx + Math.cos(a) * r - 4, by + Math.sin(a) * r + age * age * 0.008 - 4); } } }
function twink(x, y, n) { for (let i = 0; i < n; i++) { const a = scrT / 11 + i * 2.1; spr(((scrT >> 3) + i) & 1 ? 'fxspark' : 'fxspark1', x + Math.cos(a) * (14 + i * 3), y + Math.sin(a * 1.3) * (12 + i * 2)); } }
const PICS = {
  portrait() { drawBack('dungeon', 0, scrT); frame(100, 20, 56, 76); sprS(morokF(), 104, 28, 2); if (scrT % 120 > 100) { A.R(cx, '#f8b800', 122, 56, 4, 4); A.R(cx, '#f8b800', 132, 56, 4, 4); } },
  escape() { drawBack('dungeon', 0, scrT); frame(40, 20, 56, 76); A.line(cx, '#c8a040', 44, 22, 70, 60); A.line(cx, '#c8a040', 70, 60, 58, 94); const by = Math.round(Math.sin(scrT / 12) * 4); sprS('b_morok1', 150, 22 + by, 2, true); sprS('cup', 196, 34 + by, 1); twink(206, 40 + by, 3); },
  chaos() { drawBack('yard', scrT * 0.3, scrT); sprS('armor' + ((scrT >> 4) & 1), 40, 60, 2); sprS('book' + ((scrT >> 3) & 1), 110, 30 + Math.round(Math.sin(scrT / 10) * 5), 2); sprS('pumpkinR' + ((scrT >> 3) & 3), 172, 68, 2); cx.globalAlpha = 0.8; sprS('ghost' + ((scrT >> 4) & 1), 210, 20 + Math.round(Math.sin(scrT / 14) * 4), 1); cx.globalAlpha = 1; },
  heroes() { drawBack('yard', 0, scrT); heroS('ron', 60, 48, 2, false); heroS('harry', 108, 48, 2, false, 'idle0', true); heroS('hermione', 156, 48, 2, true); sprS('crate', 108, 22, 2); },
  library() { drawBack('library', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); sprS('book' + ((scrT >> 3) & 1), 150, 36 + Math.round(Math.sin(scrT / 10) * 5), 2); },
  dungeon() { drawBack('dungeon', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); sprS('b_cauldron' + ((scrT >> 4) & 1), 150, 44, 2); },
  greenhouse() { drawBack('greenhouse', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); const by = Math.round(Math.sin(scrT / 11) * 4); for (let i = 0; i < 5; i++) sprS('b_stalk', 176 + Math.round(Math.sin(scrT / 13 + i) * 3), 76 + by + i * 9, 2); sprS('b_flytrap' + [0, 1, 2, 1][(scrT >> 4) & 3], 150, 26 + by, 2); },
  roof() { drawBack('roof', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); sprS('b_knight' + ((scrT >> 4) & 1), 150, 24, 2); },
  forest() { drawBack('forest', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); twink(190, 46, 4); },
  gallery() { drawBack('gallery', scrT * 0.2, scrT); heroS(me(), 60, 48, 2, false, 'run' + ((scrT >> 3) % A.RUNN)); frame(160, 24, 48, 64); if ((scrT >> 4) & 1) { A.R(cx, '#f8b800', 176, 52, 4, 4); A.R(cx, '#f8b800', 188, 52, 4, 4); } },
  shards() { drawBack('dungeon', 0, scrT); const u = Math.min(1, scrT / 70), r = (1 - Math.pow(1 - u, 3)) * 13; sprS('fpbase', 92, 10, 2); for (let k = 0; k < 7; k++) { const [px, py] = A.FPC[k], a = Math.atan2(py - 23, px - 18) + Math.sin(scrT / 30 + k) * 0.1, dx = Math.cos(a) * r * 1.3, dy = Math.sin(a) * r * 0.6 + Math.sin(scrT / 14 + k * 1.7) * 1.5; sprS('fp' + k, 92 + Math.round(dx), 10 + Math.round(dy), 2); if (u >= 1) twink(92 + px * 2 + dx - 4, 10 + py * 2 + dy - 4, 1); } },
  coin() { drawBack('gallery', 0, scrT); const f = friends(), by = Math.round(Math.sin(scrT / 10) * 2); heroS(f[0], 52, 48, 2, false); heroS(f[1], 156, 48, 2, true); cx.globalAlpha = 0.55 + Math.sin(scrT / 8) * 0.2; sprS('glow', 112, 34 + by, 2); cx.globalAlpha = 1; sprS('coin', 120, 42 + by, 2); twink(124, 46 + by, 4); },
  diary() { drawBack('library', 0, scrT); veil(0.3); cx.drawImage(A.PARCH, 82, 14, 108, 71); for (let i = 0; i < 5; i++) A.R(cx, '#7c5428', 96, 30 + i * 9, i === 4 ? 46 : 78, 1.5); heroS(me(), 20, 48, 2, false, 'idle0'); for (let i = 0; i < 3; i++) sprS('note', 196 + i * 10, 78 - i * 14 + Math.round(Math.sin(scrT / 12 + i * 2) * 3), 1); twink(132, 44, 3); },
  cupname() { drawBack('gallery', 0, scrT); veil(0.35); cx.globalAlpha = 0.5 + Math.sin(scrT / 9) * 0.15; sprS('glow', 104, 18, 2); sprS('glow', 120, 18, 2); cx.globalAlpha = 1; sprS('cup', 112, 26, 2); twink(124, 38, 5); A.R(cx, '#3c1c08', 62, 76, 132, 22); A.R(cx, '#f4bc28', 63, 77, 130, 20); A.R(cx, '#fff0a0', 63, 77, 130, 1); A.R(cx, '#b06c10', 63, 95, 130, 2); const n = Math.min(14, Math.floor(scrT / 6)); text(cx, 'МАГИСТР МОРОК'.slice(0, n), 76, 83, '#3c1c08'); },
  hall() { drawBack('gallery', 0, scrT); fireworks(); frame(104, 8, 48, 62); sprS('b_morok0', 104, 8 + Math.round(Math.sin(scrT / 16) * 1.5), 2); A.R(cx, '#3c1c08', 108, 96, 40, 14); A.R(cx, '#8c90ac', 109, 97, 38, 13); A.R(cx, '#f0f4ff', 109, 97, 38, 1); sprS('cup', 112, 66, 2); twink(124, 78, 4); const j = i => Math.round(Math.abs(Math.sin(scrT / 8 + i * 1.1)) * 6); const f = friends(); heroS(me(), 56, 48 - j(0), 2, false, 'win'); heroS(f[0], 22, 50 - j(1), 2, false, 'win1'); heroS(f[1], 180, 50 - j(2), 2, true, 'win'); },
  ending() { drawBack('gallery', 0, scrT); frame(104, 14, 48, 64); sprS('b_morok0', 104, 14, 2); for (let i = 0; i < 3; i++) A.R(cx, '#7c7c8c', 100, 24 + i * 22, 56, 3); heroS(me(), 40, 48 - Math.round(Math.abs(Math.sin(scrT / 8)) * 6), 2, false, 'win'); sprS('cup', 190, 62, 2); twink(206, 76, 4); },
};
const INTRO = [['portrait', 'ГЛУБОКО В ПОДЗЕМЕЛЬЯХ ХОГВАРТСА, ЗА СТАРЫМ ГОБЕЛЕНОМ, ВИСЕЛ ЗАБЫТЫЙ ПОРТРЕТ.'], ['portrait', 'НА НЁМ - МАГИСТР МОРОК. СТО ЛЕТ НАЗАД ЕГО ЗАПЕРЛИ В РАМЕ ЗА ТЁМНЫЕ ШУТКИ.'], ['escape', 'ЭТОЙ НОЧЬЮ РАМА ТРЕСНУЛА. МОРОК СБЕЖАЛ И УНЁС КУБОК ШКОЛЫ!'], ['shards', 'РАМА РАЗЛЕТЕЛАСЬ НА СЕМЬ ОСКОЛКОВ. МОРОК РАЗДАЛ ИХ СВОИМ СТРАЖАМ: БЕЗ ЦЕЛОЙ РАМЫ ЕГО НЕ ЗАПЕРЕТЬ.'], ['chaos', 'ОН ОЖИВИЛ ДОСПЕХИ, КНИГИ И ТЫКВЫ. А ЧАРЫ ТИШИНЫ ЗАГЛУШИЛИ ВСЕ ПАЛОЧКИ В ЗАМКЕ.'], ['heroes', 'НО СУНДУК ЛЕТИТ НЕ ХУЖЕ ЗАКЛИНАНИЯ! ПОРА СОБРАТЬ ОСКОЛКИ И ВЕРНУТЬ КУБОК.'], ['coin', 'ДРУЗЬЯ ОСТАЮТСЯ В БАШНЕ И ПОМОГАЮТ СОВЕТОМ ЧЕРЕЗ ЗАЧАРОВАННУЮ МОНЕТУ. В ПУТЬ!']];
const AFTER = [['library', 'ТЫКВА-ВЕЛИКАН ЛОПНУЛА. ПЕРВЫЙ ОСКОЛОК У НАС! СЛЕДЫ МОРОКА ВЕДУТ В БИБЛИОТЕКУ...'], ['dungeon', 'ГРИМУАР ЗАХЛОПНУЛСЯ. НА ЗАКЛАДКЕ НАЦАРАПАНО: «ИЩИ МЕНЯ ТАМ, ГДЕ ВАРЯТ ЗЕЛЬЯ».'], ['greenhouse', 'КОТЁЛ ОСТЫЛ. ЛИЛОВЫЙ ДЫМОК ТЯНЕТСЯ В ОКНО - ПРЯМО К ОРАНЖЕРЕЕ. ТАМ ПРЯЧУТ ЗЕЛЬЯ!'], ['forest', 'МУХОЛОВКА ЗАВЯЛА. ЗА РАЗБИТЫМ СТЕКЛОМ ЛИЛОВЫЙ ОГОНЁК УПЛЫВАЕТ В ЗАПРЕТНЫЙ ЛЕС.'], ['roof', 'ПАУЧИХА УПОЛЗЛА В ЧАЩУ. МОРОК ВЗЛЕТЕЛ НА КРЫШИ ЗАМКА - ТАМ ГРОЗА И ЖЕЛЕЗНЫЙ СТРАЖ.'], ['gallery', 'СТРАЖ РАССЫПАЛСЯ НА ЛАТЫ. ШЕСТЬ ОСКОЛКОВ ИЗ СЕМИ! ЗА ДВЕРЬЮ - КАРТИННАЯ ГАЛЕРЕЯ И ПУСТЫЕ РАМЫ.']];
/* две концовки: обычная и настоящая — когда найдены все семь листков дневника */
const ending = () => bits(SAVE.notes) >= 7
  ? [['ending', 'СЕДЬМОЙ ОСКОЛОК ВСТАЛ НА МЕСТО - И МОРОКА ЗАТЯНУЛО ОБРАТНО В РАМУ!'], ['diary', 'НО ДРУЗЬЯ ПРОЧЛИ ВЕСЬ ЕГО ДНЕВНИК. МОРОК НЕ ЗЛОДЕЙ. ЕГО ПРОСТО ЗАБЫЛИ В ПОДВАЛЕ НА СТО ЛЕТ.'], ['cupname', 'НА КУБКЕ, ПОД СЛОЕМ ПЫЛИ, НАШЛОСЬ СТЁРТОЕ ИМЯ. ЕГО ВЕРНУЛИ НА МЕСТО: «МАГИСТР МОРОК, ПЕРВЫЙ УЧИТЕЛЬ».'], ['hall', 'ПОРТРЕТ ПОВЕСИЛИ В БОЛЬШОМ ЗАЛЕ, РЯДОМ С КУБКОМ. ТЕПЕРЬ МОРОК СТОРОЖИТ ЕГО САМ.'], ['hall', 'А ПО ВЕЧЕРАМ ОН УЧИТ ПЕРВОКУРСНИКОВ ВЕСЁЛЫМ ЧАРАМ. ЛЕТАЮЩИЙ СУП - ПО ПЯТНИЦАМ.'], ['hall', 'НАСТОЯЩИЙ КОНЕЦ. СПАСИБО ЗА ИГРУ!']]
  : [['ending', 'СЕДЬМОЙ ОСКОЛОК ВСТАЛ НА МЕСТО - И МОРОКА ЗАТЯНУЛО ОБРАТНО В РАМУ!'], ['ending', 'КУБОК ШКОЛЫ ВЕРНУЛСЯ НА МЕСТО. ДОСПЕХИ ЗАМЕРЛИ, КНИГИ ВСТАЛИ НА ПОЛКИ.'], ['ending', 'А ПОРТРЕТ ТЕПЕРЬ ВИСИТ В КАБИНЕТЕ ЗАВХОЗА. ПОД ТРЕМЯ ЗАМКАМИ.'], ['diary', 'НО ЗАЧЕМ МОРОКУ БЫЛ НУЖЕН КУБОК? ЛИСТКОВ ЕГО ДНЕВНИКА НАЙДЕНО: ' + bits(SAVE.notes) + ' ИЗ 7. СОБЕРИ ВСЕ - И УВИДИШЬ НАСТОЯЩИЙ ФИНАЛ.'], ['ending', 'КОНЕЦ. СПАСИБО ЗА ИГРУ!']];
/* ---------- Сюжет в игре: разговоры, листки дневника Морока, осколки рамы ---------- */
const NAME = { harry: 'ГАРРИ', ron: 'РОН', hermione: 'ГЕРМИОНА', morok: 'МОРОК' };
const NOTES = [
  'СТО ЛЕТ ЗА ГОБЕЛЕНОМ. НИ ОДНОГО ГОСТЯ. Я СЧИТАЛ ПАУКОВ И ВСПОМИНАЛ УРОКИ. КОГДА-ТО МЕНЯ ЗВАЛИ УЧИТЕЛЕМ.',
  'В ЭТОЙ БИБЛИОТЕКЕ Я НАПИСАЛ УЧЕБНИК ВЕСЁЛЫХ ЧАР. ОН ДО СИХ ПОР НА ПОЛКЕ. ТОЛЬКО ИМЯ АВТОРА КТО-ТО СТЁР.',
  'МОЯ ШУТКА С ЛЕТАЮЩИМ СУПОМ НЕ ПОНРАВИЛАСЬ ДИРЕКТОРУ. МЕНЯ ЗАПЕРЛИ В РАМЕ. РАМУ УНЕСЛИ В ПОДВАЛ - И ЗАБЫЛИ.',
  'МУХОЛОВКУ Я ВЫРАСТИЛ ИЗ СЕМЕЧКА. ОНА МЕНЯ ПОМНИТ. ХОТЬ КТО-ТО В ЭТОМ ЗАМКЕ МЕНЯ ПОМНИТ.',
  'ПАУЧИХА СЛУШАЕТ МОИ ИСТОРИИ ВСЮ НОЧЬ. ЗА ЭТО ОНА СТОРОЖИТ ОСКОЛОК. ХОРОШИЙ СЛУШАТЕЛЬ - РЕДКОСТЬ.',
  'КУБОК ШКОЛЫ. В ПЕРВЫЙ ГОД ЕГО ВЫИГРАЛ МОЙ КЛАСС. МОЁ ИМЯ СТОЯЛО НА НЁМ ПЕРВЫМ. ЕГО СТЁРЛИ. Я ХОЧУ ЛИШЬ ВЕРНУТЬ ИМЯ.',
  'Я УСТАЛ УБЕГАТЬ. ВИСЕТЬ БЫ В БОЛЬШОМ ЗАЛЕ И СЛУШАТЬ ГОЛОСА УЧЕНИКОВ... НО СДАТЬСЯ БЕЗ БОЯ? НИ ЗА ЧТО!'];
/* hint — совет друга через монету в начале уровня, re — ответ героя; boss — Морок перед боем, bre — ответ героя */
const TALK = [
  { hint: ['МОНЕТА РАБОТАЕТ! МОРОК ПРЫГАЕТ ИЗ КАРТИНЫ В КАРТИНУ. ПЕРВЫЙ ОСКОЛОК РАМЫ - У ТЫКВЫ НА ГРЯДКАХ.', 'И СМОТРИ ПО СТОРОНАМ: ОН ТЕРЯЕТ ЛИСТКИ ИЗ СВОЕГО ДНЕВНИКА.'],
    re: { harry: 'ПОНЯЛ. ИДУ ЧЕРЕЗ ДВОР.', ron: 'ТЫКВА? НУ ХОТЬ НЕ ПАУКИ.', hermione: 'ЛИСТКИ ИЗ ДНЕВНИКА? ОБЯЗАТЕЛЬНО НАЙДУ!' },
    boss: ['ХА! ДЕТИ С СУНДУКАМИ? МОЯ ТЫКВА РАСКАТАЕТ ВАС В БЛИН!'], bre: { harry: 'ПОСМОТРИМ, КТО КОГО.', ron: 'ОНА ЖЕ... ОГРОМНАЯ!', hermione: 'ТЫКВЫ НЕ ЛЮБЯТ МЕТКИХ БРОСКОВ.' }, pose: { ron: 'hurt' } },
  { hint: ['ТИШЕ! КНИГИ ТУТ КУСАЮТСЯ. ВТОРОЙ ОСКОЛОК СТОРОЖИТ ГРИМУАР В ЧИТАЛЬНОМ ЗАЛЕ.'],
    re: { harry: 'КУСАЧИЕ КНИГИ. ОТЛИЧНО.', ron: 'ВОТ ПОЧЕМУ Я НЕ ХОЖУ В БИБЛИОТЕКУ.', hermione: 'БЕДНЫЕ КНИГИ! Я ИХ РАСКОЛДУЮ.' },
    boss: ['МОЙ ГРИМУАР ЗНАЕТ ТЫСЯЧУ ЗАКЛИНАНИЙ. А ВЫ - НИ ОДНОГО, ХА-ХА!'], bre: { harry: 'ЗАТО У МЕНЯ ЕСТЬ СУНДУК.', ron: 'ОДНО ЗНАЮ: ЛЕТИ, СУНДУК!', hermione: 'Я ЗНАЮ БОЛЬШЕ! ПРОСТО ПАЛОЧКА МОЛЧИТ.' } },
  { hint: ['В ПОДЗЕМЕЛЬЯХ КАПАЕТ С ПОТОЛКА. ТРЕТИЙ ОСКОЛОК - У КОТЛА-ОБЖОРЫ. НЕ ДАЙ СЕБЯ СВАРИТЬ!'],
    re: { harry: 'ПОСТАРАЮСЬ НЕ СТАТЬ СУПОМ.', ron: 'ОН ЕСТ ЛЮДЕЙ?! ВЕСЕЛО...', hermione: 'КОТЁЛ - ЭТО ПРОСТО ПОСУДА. СПРАВЛЮСЬ.' },
    boss: ['МОЙ КОТЁЛ ГОЛОДЕН СО ВРЕМЁН ЛЕТАЮЩЕГО СУПА. КУШАТЬ ПОДАНО!'], bre: { harry: 'СЕГОДНЯ ОН ОСТАНЕТСЯ БЕЗ ОБЕДА.', ron: 'Я НЕВКУСНЫЙ! ЧЕСТНО!', hermione: 'ПЕРЕВЕРНЁМ ЕГО ВВЕРХ ДНОМ.' }, pose: { ron: 'hurt' } },
  { hint: ['В ОРАНЖЕРЕЕ ПРЯЧУТ ЗЕЛЬЯ: СИНЕЕ - ЩИТ, ЗЕЛЁНОЕ - ПРЫЖОК, КРАСНОЕ - СИЛА.', 'А МУХОЛОВКУ БЕЙ, КОГДА ОНА ЗАСТРЯНЕТ В ЗЕМЛЕ.'],
    re: { harry: 'ЗЕЛЬЯ ПРИГОДЯТСЯ.', ron: 'ЦВЕТОК, КОТОРЫЙ ЕСТ ЛЮДЕЙ. ПРЕЛЕСТНО.', hermione: 'ТРАВОЛОГИЯ - МОЙ ЛЮБИМЫЙ ПРЕДМЕТ!' },
    boss: ['Я ВЫРАСТИЛ ЕЁ ИЗ СЕМЕЧКА. ОНА НЕ ЛЮБИТ, КОГДА ТОПЧУТ ГРЯДКИ!'], bre: { harry: 'МЫ АККУРАТНО.', ron: 'ХОРОШИЙ ЦВЕТОЧЕК... НЕ КУСАЙСЯ!', hermione: 'ЖДЁМ, КОГДА ЗАСТРЯНЕТ, - И БРОСАЕМ.' } },
  { hint: ['В ЛЕСУ ТЕМНО, А С ВЕТОК ПАДАЮТ ПАУКИ. ПЯТЫЙ ОСКОЛОК - У ПАУЧИХИ В ЛОГОВЕ.'],
    re: { harry: 'ИДУ ЗА ЛИЛОВЫМ ОГОНЬКОМ.', ron: 'ПАУКИ. ПОЧЕМУ ВСЕГДА ПАУКИ?!', hermione: 'ОНИ БОЯТСЯ НАС БОЛЬШЕ. НАВЕРНОЕ.' }, rpose: { ron: 'hurt' },
    boss: ['ТС-С! НЕ ШУМИТЕ. МОЯ СЛУШАТЕЛЬНИЦА НЕ ЛЮБИТ, КОГДА ПЕРЕБИВАЮТ.'], bre: { harry: 'ТОГДА БУДЕМ КРАТКИ.', ron: 'МАМОЧКИ...', hermione: 'ИЗВИНИТЕ. НАМ ТОЛЬКО ОСКОЛОК!' }, pose: { ron: 'hurt' } },
  { hint: ['НА КРЫШАХ ГРОЗА И СКОЛЬЗКАЯ ЧЕРЕПИЦА. СТРАЖА В ЛОБ НЕ ПРОБИТЬ: ПУСТЬ САМ ВРЕЖЕТСЯ В СТЕНУ!'],
    re: { harry: 'КАК ЛОВИТЬ СНИТЧ В ГРОЗУ. ЗНАКОМО.', ron: 'ВЫСОКО... НЕ СМОТРЮ ВНИЗ.', hermione: 'ЩИТ СПЕРЕДИ - ЗНАЧИТ, БЬЁМ СЗАДИ.' },
    boss: ['МОЙ СТРАЖ СТО ЛЕТ НЕ ПРОПУСКАЛ НИКОГО. ДАЖЕ МЕНЯ - ИЗ ПОДВАЛА!'], bre: { harry: 'ТАК ЭТО ОН ТЕБЯ СТОРОЖИЛ?', ron: 'А НАС ПРОПУСТИТ. ПО ЧАСТЯМ...', hermione: 'ЗНАЧИТ, ОН И ТЕБЕ НЕ ДРУГ, МОРОК.' } },
  { hint: ['ШЕСТЬ ОСКОЛКОВ У НАС! ПОСЛЕДНИЙ МОРОК ДЕРЖИТ ПРИ СЕБЕ. ОН ПРЯЧЕТСЯ В РАМАХ - БЕЙ, КОГДА ВЫГЛЯНЕТ.'],
    re: { harry: 'ПОРА ЗАКОНЧИТЬ ЭТУ ПОГОНЮ.', ron: 'ПОСЛЕДНИЙ РЫВОК. Я ГОТОВ. ПОЧТИ.', hermione: 'ИНТЕРЕСНО, ЧЕГО ОН ХОЧЕТ НА САМОМ ДЕЛЕ?' },
    boss: ['ВОТ МЫ И ВСТРЕТИЛИСЬ. КУБОК МОЙ! НА НЁМ СТОЯЛО МОЁ ИМЯ - ЗАДОЛГО ДО ВАС.'], bre: { harry: 'КУБОК ПРИНАДЛЕЖИТ ШКОЛЕ, МОРОК.', ron: 'ОТДАЙ КУБОК - И РАЗОЙДЁМСЯ!', hermione: 'ИМЯ МОЖНО ВЕРНУТЬ И БЕЗ КРАЖИ.' } }];
let dlg = null, paper = null, heard = {}, pickL = 0;
const bits = n => { let c = 0; for (let i = 0; i < 7; i++) if (n >> i & 1) c++; return c; };
const friends = () => CHARS.map(c => c[0]).filter(c => c !== me());
/* разговор поверх игры: строки [кто, текст, поза]; кто — 'me' (герой), 'f' (друг через монету) или 'morok' */
function talk(lines, done) { const pages = []; for (const [who, str, pose] of lines) { const w = wrap(str, 23), id = who === 'me' ? me() : who === 'f' ? friends()[G.level % 2] : who; const per = Math.ceil(w.length / Math.ceil(w.length / 4)); for (let i = 0; i < w.length; i += per) pages.push({ who: id, coin: who === 'f', lines: w.slice(i, i + per), pose }); } dlg = { pages, i: 0, n: 0, t: 0, done }; }
function startTalk() { const t = TALK[G.level], L = t.hint.map(x => ['f', x]); L.push(['me', t.re[me()], t.rpose && t.rpose[me()]]); talk(L); }
function bossTalk() { const t = TALK[G.level], L = t.boss.map(x => ['morok', x]); L.push(['me', t.bre[me()], t.pose && t.pose[me()]]);
  if (G.level === 6) { if (bits(SAVE.notes) >= 4) { L.push(['me', 'МЫ ЧИТАЛИ ТВОЙ ДНЕВНИК. ТЕБЯ ПРОСТО ЗАБЫЛИ, ДА?']); L.push(['morok', 'ВЫ... ЧИТАЛИ? ХМ. ВСЁ РАВНО - ЗАЩИЩАЙТЕСЬ!']); } else L.push(['morok', 'СДАТЬСЯ БЕЗ БОЯ? НИ ЗА ЧТО! ЗАЩИЩАЙТЕСЬ!']); } talk(L); }
const holdKeys = () => { if (G) for (const k in now) G.in[k] = !!now[k]; };
function stepTalk() { const d = dlg, pg = d.pages[d.i], len = pg.lines.join(' ').length; d.t++;
  if (d.t > 10 && d.n < len) { const b = Math.floor(d.n); d.n += 0.9; const a = Math.floor(d.n); if (a !== b && a % 2 === 0) SND.sfx(pg.who === 'morok' ? 'blipm' : 'blip'); }
  if (okPressed() && d.t > 14) { if (d.n < len) d.n = len; else if (++d.i >= d.pages.length) { const f = d.done; dlg = null; holdKeys(); f && f(); } else { d.n = 0; d.t = 11; SND.sfx('move'); } } }
function face(who, x, y, talking, pose) { frame(x, y, 32, 36); cx.save(); cx.beginPath(); cx.rect(x, y, 32, 36); cx.clip();
  for (let i = 0; i < 6; i++) A.R(cx, A.css(A.mix(who === 'morok' ? '#6c2068' : '#3458b0', '#14102c', i / 5)), x, y + i * 6, 32, 6);
  const bob = talking && (scrT >> 3) & 1 ? 1 : 0;
  if (who === 'morok') sprS('b_morok' + (talking && (scrT >> 3) & 1 ? 2 : 0), x - 8, y - 5 + bob, 2); else heroS(who, x, y + 6 + bob, 2, false, pose || (scrT % 150 < 6 ? 'blink' : 'idle0'));
  cx.restore(); }
function drawTalk() { const d = dlg, pg = d.pages[d.i], k = Math.min(1, d.t / 10), e = 1 - Math.pow(1 - k, 3), y = 28 - Math.round((1 - e) * 90), right = pg.who === 'morok', tx = right ? 16 : 58;
  A.R(cx, 'rgba(4,2,12,' + (0.22 * e).toFixed(2) + ')', VL, 0, VR - VL, VH); box(y, 68); face(pg.who, right ? 208 : 16, y + 16, d.n < pg.lines.join(' ').length && d.t > 10, pg.pose);
  text(cx, NAME[pg.who], tx, y + 8, right ? '#f090e8' : '#f8b800', '#101018'); if (pg.coin) { spr('coin', tx + NAME[pg.who].length * 8 + 4, y + 8); if ((scrT >> 3) & 1) spr('fxspark1', tx + NAME[pg.who].length * 8 + 10, y + 5); }
  let left = Math.floor(d.n); pg.lines.forEach((l, i) => { if (left > 0) text(cx, l.slice(0, left), tx, y + 21 + i * 11, '#fcfcfc', '#101018'); left -= l.length + 1; });
  if (d.n >= pg.lines.join(' ').length && (scrT >> 4) & 1) text(cx, '»', right ? 192 : 236, y + 55, '#f8b800'); }
/* лист дневника: i — номер, k — насколько выехал (0…1), found — найден ли */
function drawPaper(i, k, found) { const e = 1 - Math.pow(1 - k, 3), y = 44 + Math.round((1 - e) * 190), tc = (str, yy, col) => text(cx, str, Math.round((VW - str.length * 8) / 2), yy, col);
  cx.drawImage(A.PARCH, 22, y - 2, A.PARCH.width / Z, A.PARCH.height / Z); tc('ДНЕВНИК МОРОКА', y + 12, '#8c1c10'); A.R(cx, '#b48c50', 72, y + 23.5, 112, 1); tc('ЛИСТ ' + (i + 1) + ' ИЗ 7', y + 29, '#8c6434');
  wrap(found ? NOTES[i] : 'ЭТОТ ЛИСТОК ЕЩЁ НЕ НАЙДЕН. ИЩИ ЕГО ЗДЕСЬ: ' + GM.LEVELS[i].name + '.', 22).forEach((l, j) => text(cx, l, 40, y + 46 + j * 11, found ? '#4a2410' : '#9c7440')); }
/* рама из осколков: n уже собрано, fly — осколок n летит на место (0…1) */
function drawFrame(x, y, n, fly) { spr('fpbase', x, y); for (let k = 0; k < n; k++) spr('fp' + k, x, y);
  if (fly !== undefined && n < 7) { const e = 1 - Math.pow(1 - fly, 3), [px, py] = A.FPC[n], dx = (1 - e) * (128 - x - px), dy = (1 - e) * (150 - y - py) - Math.sin(fly * 3.14) * 30; if (fly >= 1) { spr('fp' + n, x, y); } else { spr('fp' + n, x + dx, y + dy); spr((scrT >> 2) & 1 ? 'fxspark' : 'fxspark1', x + px + dx - 4, y + py + dy - 4); } } }
function tell(pages, music, done) { story = { pages, i: 0, n: 0, done }; go('story'); music && SND.play(music); }
function beginLevel(idx) { if (!G) G = GM.newGame(SAVE.char); G.char = SAVE.char; GM.startLevel(G, idx); levelCanvas = renderLevel(G.L, G.def.theme, G.ents); initAmb(A.TH[G.def.theme].amb); G.wasBoss = false; G.bossTalked = false; dlg = null; paper = null; paused = false; go('card'); SND.stop(); SND.play('start'); }
function newRun(idx) { G = GM.newGame(SAVE.char); beginLevel(idx); }
const CHARS = [['harry', 'ГАРРИ'], ['ron', 'РОН'], ['hermione', 'ГЕРМИОНА']];

function stepUI() {
  scrT++; if (fade > 0) fade--;
  if (scr === 'title') {
    SND.play('title'); const items = menuItems();
    if (hit('down')) { menuI = (menuI + 1) % items.length; SND.sfx('move'); } if (hit('up')) { menuI = (menuI + items.length - 1) % items.length; SND.sfx('move'); }
    if (menuI >= items.length) menuI = 0;
    const MS = usedTouch ? 18 : 14, ti = tap && lastTap ? Math.floor((lastTap.y - 76 + (MS - 8) / 2) / MS) : -1, tapped = ti >= 0 && ti < items.length, cur = items[tap ? (tapped ? ti : 0) : menuI];
    let side = 0; if (cur.id === 'pick') { if (tap && tapped) side = lastTap.x < 88 ? -1 : lastTap.x > 168 ? 1 : 0; else if (!tap) side = hit('right') ? 1 : hit('left') ? -1 : 0; if (side) { pickL = (pickL + side + GM.LEVELS.length) % GM.LEVELS.length; SND.sfx('move'); if (tap) menuI = ti; } }
    if (okPressed() && scrT > 20 && !side) { const it = cur; SND.sfx('select'); const from = lv => { heard = {}; tell([[GM.LEVELS[lv].theme === 'yard' ? 'heroes' : GM.LEVELS[lv].theme, 'ПОГОНЯ ПРОДОЛЖАЕТСЯ: ' + GM.LEVELS[lv].name + '.']], 'story', () => newRun(lv)); };
      if (it.id === 'new') { go('select'); menuI = Math.max(0, CHARS.findIndex(c => c[0] === SAVE.char)); }
      else if (it.id === 'cont') from(SAVE.level);
      else if (it.id === 'pick') from(pickL);
      else if (it.id === 'diary') { go('diary'); menuI = 0; for (let i = 6; i >= 0; i--) if (SAVE.notes >> i & 1) menuI = i; }
      else if (it.id === 'snd') { SAVE.sound = !SAVE.sound; SND.setMuted(!SAVE.sound); save(); } }
  } else if (scr === 'select') {
    if (hit('right')) { menuI = (menuI + 1) % 3; SND.sfx('move'); } if (hit('left')) { menuI = (menuI + 2) % 3; SND.sfx('move'); }
    if (tap && lastTap) { const i = clamp(Math.floor(lastTap.x / (VW / 3)), 0, 2); if (i !== menuI) { menuI = i; SND.sfx('move'); tap = false; } }
    if (okPressed() && scrT > 12) { SAVE.char = CHARS[menuI][0]; save(); SND.sfx('select'); G = null; heard = {}; tell(INTRO, 'story', () => newRun(0)); }
    if (hit('b')) go('title');
  } else if (scr === 'story') {
    const pg = story.pages[story.i]; if (story.n < pg[1].length) { const b = Math.floor(story.n); story.n += 0.6; if (Math.floor(story.n) !== b && Math.floor(story.n) % 2 === 0 && pg[1][Math.floor(story.n)] !== ' ') SND.sfx('blip'); }
    if (okPressed() && scrT > 8) { if (story.n < pg[1].length) story.n = pg[1].length; else if (++story.i >= story.pages.length) { const d = story.done; story = null; d(); return; } else { story.n = 0; scrT = 0; fade = 8; SND.sfx('move'); } }
  } else if (scr === 'card') { if (scrT === 27 && G.level > 0) SND.sfx('move'); if (scrT > 190 || (okPressed() && scrT > 30)) { go('game'); fade = 0; hsq = 0; prevMode = G.mode; openIris(); SND.play(G.def.music); if (!heard['s' + G.level]) { heard['s' + G.level] = 1; startTalk(); } } }
  else if (scr === 'game') {
    if (hit('start') && (paused || (!dlg && !paper))) { paused = !paused; pauseI = 0; SND.sfx('pause'); }
    if (paused) { if (hit('down') || hit('up')) { pauseI = 1 - pauseI; SND.sfx('move'); } const tp = tap && lastTap ? (lastTap.y >= 96 && lastTap.y < 118 ? 0 : lastTap.y >= 118 && lastTap.y < 140 ? 1 : -1) : -1; if (hit('a') || tp >= 0) { if (tp >= 0) pauseI = tp; SND.sfx('select'); if (pauseI === 0) paused = false; else { paused = false; G = null; go('title'); return; } } return; }
    if (paper) { paper.t++; if (iris && ++iris.t >= iris.n) iris = null; if (paper.t === 40) SND.sfx('blip'); if (okPressed() && paper.t > 40) { paper = null; SND.sfx('move'); holdKeys(); } return; }
    if (dlg) { stepTalk(); if (iris && ++iris.t >= iris.n) iris = null; return; }
    if (hitstop > 0) hitstop--; else { GM.tick(G, now); for (const s of G.sfx) { SND.sfx(s); if (s === 'note') { paper = { i: G.level, t: 0 }; SAVE.notes |= 1 << G.level; save(); } if (s === 'hit') hitstop = Math.max(hitstop, 3); else if (s === 'bosshit') hitstop = Math.max(hitstop, 5); } G.sfx.length = 0; if (A.TH[G.def.theme].storm && G.time % 430 === 16) SND.sfx('thunder'); }
    if (G.inBoss && !G.wasBoss) { G.wasBoss = true; levelCanvas = renderLevel(G.L, G.def.theme, G.ents); SND.play('boss'); openIris(); }
    if (G.inBoss && G.mode === 'boss' && !G.bossTalked) { G.bossTalked = true; if (!heard['b' + G.level]) { heard['b' + G.level] = 1; bossTalk(); } }
    juice();
    if (G.mode === 'bossdead' && G.modeT === 1) SND.stop();
    if (G.mode === 'clear') { SND.play('victory'); if (G.level + 1 < GM.LEVELS.length) SAVE.level = Math.max(SAVE.level, G.level + 1); SAVE.best = Math.max(SAVE.best, G.score); save(); scr = 'clear'; scrT = 0; }
    if (G.mode === 'gameover') { SND.play('gameover'); go('over'); }
  } else if (scr === 'clear') {
    G.time++; if (scrT > 50 && scrT < 50 + G.stars * 3 && scrT % 3 === 0 && scrT < 96) SND.sfx('tally'); if (scrT === 132) SND.sfx('shard');
    if (scrT > 420 || (okPressed() && scrT > 150)) { const n = G.level + 1; if (n >= GM.LEVELS.length) tell(ending(), 'ending', () => { SAVE.level = 0; SAVE.won = true; save(); go('credits'); }); else tell([AFTER[G.level]], 'story', () => beginLevel(n)); }
  } else if (scr === 'over') {
    if (hit('down') || hit('up')) { menuI = 1 - menuI; SND.sfx('move'); }
    const tp = tap && lastTap ? (lastTap.y >= 138 && lastTap.y < 160 ? 0 : lastTap.y >= 160 && lastTap.y < 182 ? 1 : -1) : -1; if (tap && tp >= 0) menuI = tp; if ((tap ? tp >= 0 : okPressed()) && scrT > 30) { SND.sfx('select'); if (menuI === 0) { const lv = G.level; newRun(lv); } else { G = null; go('title'); } }
  } else if (scr === 'diary') {
    let d = hit('right') ? 1 : hit('left') ? -1 : 0, out = hit('a') || hit('b') || hit('start');
    if (tap && lastTap) { if (lastTap.x < 80) d = -1; else if (lastTap.x > 176) d = 1; else out = true; }
    if (d) { menuI = (menuI + d + 7) % 7; scrT = 0; SND.sfx('move'); } else if (out && scrT > 10) { SND.sfx('select'); go('title'); }
  } else if (scr === 'credits') { if (scrT > 900 || (okPressed() && scrT > 60)) { G = null; go('title'); } }
}
let lastTap = null; cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); lastTap = { x: (e.clientX - r.left) / r.width * W - OX, y: (e.clientY - r.top) / r.height * VH }; });
function menuItems() { const it = [{ id: 'new', t: 'НОВАЯ ИГРА' }]; if (SAVE.won) it.push({ id: 'pick', t: '« ' + (pickL + 1) + '. ' + GM.LEVELS[pickL].name + ' »' }); else if (SAVE.level > 0) it.push({ id: 'cont', t: 'ПРОДОЛЖИТЬ: УРОВЕНЬ ' + (SAVE.level + 1) }); if (SAVE.notes) it.push({ id: 'diary', t: 'ДНЕВНИК МОРОКА ' + bits(SAVE.notes) + '/7' }); it.push({ id: 'snd', t: 'ЗВУК: ' + (SAVE.sound ? 'ВКЛ' : 'ВЫКЛ') }); return it; }
/* рамка с золотым кантом и синим переливом внутри */
function box(y, h) { A.R(cx, 'rgba(0,0,10,.4)', 10, y + 2.5, 240, h); A.R(cx, '#3c1c08', 8, y, 240, h); A.R(cx, '#f4bc28', 8.5, y + 0.5, 239, h - 1); A.R(cx, '#fff0a0', 8.5, y + 0.5, 239, 0.5); A.R(cx, '#fad860', 8.5, y + 0.5, 0.5, h - 1); A.R(cx, '#b06c10', 8.5, y + h - 1.5, 239, 1); A.R(cx, '#b06c10', 246.5, y + 1, 1, h - 2); A.R(cx, '#3c1c08', 10, y + 2, 236, h - 4);
  const n = 8, hh = h - 5; for (let i = 0; i < n; i++) A.R(cx, A.css(A.mix('#303c84', '#12122e', i / (n - 1))), 10.5, y + 2.5 + hh * i / n, 235, hh / n + 0.5); A.R(cx, 'rgba(255,255,255,.08)', 10.5, y + 2.5, 235, 1); }
const veil = a => A.R(cx, 'rgba(10,6,28,' + a + ')', VL, 0, VR - VL, VH);
let wasPlay = false;
/* сенсорные кнопки показываются только во время игры; когда они прячутся, «зажатые» пальцем кнопки отпускаются */
function playMode() { const pl = scr === 'game' && !paused && !dlg && !paper; if (pl === wasPlay) return; wasPlay = pl; document.body.classList.toggle('play', pl); if (!pl) { for (const k in held) if (k[0] === 't') { held[k] = false; rel[k] = false; } for (const el of document.querySelectorAll('.tb.on, #bStart.on')) el.classList.remove('on'); stickRest(); } }
function drawUI() {
  playMode(); cx.setTransform(Z, 0, 0, Z, 0, 0); VL = 0; VR = W;
  if (scr === 'game' || scr === 'clear') drawGame();
  VL = -OX; VR = VW + OX; cx.translate(OX, 0); /* дальше всё рисуется в средней колонке 256 точек; фон и затемнения — от VL до VR */
  if (scr === 'title') {
    if (!skyTop) { const d = A.TH.yard.layers[0].getContext('2d').getImageData(0, 0, 1, 1).data; skyTop = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; }
    const cam = scrT * 0.7, ty = A.TH.yard, o = -(snap(cam) % 32);
    cx.save(); cx.translate(0, 26); drawBack('yard', cam, scrT); cx.restore(); A.R(cx, skyTop, VL, 0, VR - VL, 26); A.R(cx, 'rgba(8,8,24,.22)', VL, 0, VR - VL, VH);
    /* живая картинка: герои бегут по двору за Мороком */
    [['d_bush', 30], ['d_lamp', 120], ['d_flower', 200], ['d_tuft', 262], ['d_bush', 330], ['d_flower', 410], ['d_lamp', 470], ['d_tuft', 540]].forEach(([n, dx]) => { const c = S[n], h = (c.height - A.PAD[n] * 2) / Z, x = ((dx - cam * 1) % 600 + 600) % 600 - 60 + VL; if (x < VR + 10) spr(n, x, 192 - h); });
    for (let i = -9; i < 18; i++) for (let k = 0; k < 2; k++) { cx.drawImage(ty.top[k], o + i * 32 + k * 16, 192, 16, 16); cx.drawImage(ty.fill[k], o + i * 32 + k * 16, 208, 16, 16); } A.R(cx, 'rgba(4,2,16,.28)', VL, 208, VR - VL, 16);
    const look = scrT % 260 > 214, mx = 192 + Math.round(Math.sin(scrT / 47) * 14), my = 126 + Math.round(Math.sin(scrT / 16) * 6); cx.globalAlpha = 0.5; cx.drawImage(S.shadow, mx + 2, 190.5, 20, 3.5); cx.globalAlpha = 1;
    sprS('b_morok' + (look ? 1 : (scrT >> 4) & 1 ? 2 : 0), mx, my, 1, !look); sprS('cup', mx + (look ? -14 : 24), my + 4, 1); twink(mx + (look ? -6 : 32), my + 10, 3);
    const order = [SAVE.char].concat(CHARS.map(c => c[0]).filter(c => c !== SAVE.char)); order.forEach((id, i) => { const x = 108 - i * 30, f = ((scrT >> 2) + i * 2) % A.RUNN, by = f % (A.RUNN / 2) ? -1 : 0; cx.drawImage(S.shadow, x + 1, 190.5, 14, 3.5); heroS(id, x, 168, 1, false, 'run' + f, i === 0); if (i === 0) spr('crate', x, 157 + by); if (f === 1 && i < 3) spr('dust' + ((scrT >> 2) & 1), x - 8, 184); });
    big('ГАРРИ ПОТТЕР', 16, '#f8b800', '#881400', true); ctext('И СБЕЖАВШИЙ ПОРТРЕТ', 42, '#fcfcfc', '#101018');
    A.R(cx, '#f4bc28', 72, 56.5, 46, 0.5); A.R(cx, '#f4bc28', 138, 56.5, 46, 0.5); A.R(cx, '#b06c10', 72, 57, 46, 0.5); A.R(cx, '#b06c10', 138, 57, 46, 0.5); spr('star' + [0, 1, 0, 2][(scrT >> 3) & 3], 124, 53);
    const items = menuItems(); const MS = usedTouch ? 18 : 14; items.forEach((it, i) => { const y = 76 + i * MS; if (i === menuI) spr('star' + [0, 1, 0, 2][(scrT >> 3) & 3], Math.round((VW - it.t.length * 8) / 2) - 14 + Math.round(Math.sin(scrT / 6)), y); ctext(it.t, y, i === menuI ? '#f8b800' : '#fcfcfc', '#101018'); });
    A.R(cx, 'rgba(8,6,28,.5)', VL, 198, VR - VL, 26); ctext('НЕОФИЦИАЛЬНАЯ ФАН-ИГРА', 201, '#e4e4f0', '#101018'); ctext('СВОЙ СЮЖЕТ, ГРАФИКА И МУЗЫКА', 212, '#a4a4bc', '#101018');
  } else if (scr === 'select') {
    drawBack('gallery', scrT * 0.2, scrT); A.R(cx, 'rgba(8,8,24,.68)', VL, 0, VR - VL, VH); ctext('КТО ПОЙДЁТ ЗА МОРОКОМ?', 24, '#f8b800', '#101018');
    CHARS.forEach(([id, name], i) => { const x = 44 + i * 84 - 16, sel = i === menuI; if (sel) frame(x - 6, 62, 44, 64); heroS(id, x, 70, 2, false, sel ? 'run' + ((scrT >> 3) % A.RUNN) : undefined); text(cx, name, x + 16 - name.length * 4, 140, sel ? '#f8b800' : '#c4c4cc', '#101018'); if (sel) spr('star' + [0, 1, 0, 2][(scrT >> 3) & 3], x + 12, 152); });
    ctext(usedTouch ? 'НАЖМИ НА ГЕРОЯ ДВА РАЗА' : 'СТРЕЛКИ И Z ИЛИ ENTER', 180, '#fcfcfc', '#101018');
  } else if (scr === 'story') {
    const pg = story.pages[story.i]; for (let i = 0; i < 14; i++) A.R(cx, A.css(A.mix('#1c1640', '#08060f', i / 13)), VL, i * 16, VR - VL, 16); cx.save(); cx.beginPath(); cx.rect(16, 12, 224, 112); cx.clip(); cx.translate(0, 8); PICS[pg[0]](); cx.restore();
    A.R(cx, '#3c1c08', 13, 9, 230, 3.5); A.R(cx, '#3c1c08', 13, 123.5, 230, 3.5); A.R(cx, '#3c1c08', 13, 9, 3.5, 118); A.R(cx, '#3c1c08', 239.5, 9, 3.5, 118); A.R(cx, '#f4bc28', 13.5, 9.5, 229, 2.5); A.R(cx, '#f4bc28', 13.5, 124, 229, 2.5); A.R(cx, '#f4bc28', 13.5, 9.5, 2.5, 117); A.R(cx, '#f4bc28', 240, 9.5, 2.5, 117); A.R(cx, '#fff0a0', 13.5, 9.5, 229, 0.5); A.R(cx, '#fad860', 13.5, 9.5, 0.5, 117); A.R(cx, '#b06c10', 13.5, 126, 229, 0.5); A.R(cx, '#b06c10', 242, 9.5, 0.5, 117);
    box(134, 82); wrap(pg[1].slice(0, Math.floor(story.n)), 27).forEach((l, i) => text(cx, l, 20, 144 + i * 11, '#fcfcfc', '#101018'));
    if (story.n >= pg[1].length && (scrT >> 4) & 1) text(cx, '»', 228, 202, '#f8b800');
  } else if (scr === 'card') {
    /* карта мира: пройденный путь золотой, герой идёт к следующему месту */
    cx.drawImage(A.MAP, 0, 0, 256, 224); if (OX > 0) { for (const tx of [0, 512]) { cx.save(); cx.translate(tx, 0); cx.scale(-1, 1); cx.drawImage(A.MAPM, 0, 0, 256, 224); cx.restore(); } A.R(cx, 'rgba(6,4,22,.4)', VL, 0, OX, VH); A.R(cx, 'rgba(6,4,22,.4)', VW, 0, OX, VH); } const N = A.MAPN, lv = G.level, k = lv === 0 ? 1 : clamp((scrT - 26) / 70, 0, 1), ez = k * k * (3 - 2 * k);
    for (let i = 0; i < N.length - 1; i++) { const [x0, y0] = N[i], [x1, y1] = N[i + 1], n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 6); for (let j = 2; j < n - 1; j++) { const u = j / n, done = i < lv - 1 || (i === lv - 1 && u <= ez), x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u) + 4; A.R(cx, 'rgba(4,8,24,.5)', x + 0.5, y + 0.5, 2.5, 2); A.R(cx, done ? '#f4bc28' : '#b8c8d8', x, y, 2.5, 1.5); A.R(cx, done ? '#fff0a0' : '#e8f0f8', x, y, 2.5, 0.5); } }
    N.forEach(([nx, ny], i) => { const done = i < lv, cur = i === lv; cx.globalAlpha = 0.55; cx.drawImage(S.shadow, nx - 15, ny - 1.5, 30, 6); cx.globalAlpha = 1; spr('mp' + i, nx - 14, ny - 27); if (i > lv) { cx.globalAlpha = 0.42; sprW('mp' + i, nx - 14, ny - 27); cx.globalAlpha = 1; cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = 0.55; spr('mp' + i, nx - 14, ny - 27); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; }
      if (done) { spr('medal2', nx - 8, ny - 46); spr('star0', nx - 4, ny - 42); } else if (cur && k >= 1) { const by = Math.round(Math.abs(Math.sin(scrT / 8)) * 3); A.R(cx, '#3c1c08', nx - 3.5, ny - 40 - by, 7, 4.5); A.R(cx, '#f4bc28', nx - 3, ny - 39.5 - by, 6, 3.5); for (let j = 0; j < 4; j++) { A.R(cx, '#3c1c08', nx - 3.5 + j, ny - 35.5 - by + j, 7 - j * 2, 1); A.R(cx, '#f4bc28', nx - 3 + j, ny - 36 - by + j, 6 - j * 2, 1); } twink(nx - 4, ny - 16, 3); } });
    { const f = N[Math.max(0, lv - 1)], to = N[lv], hx = f[0] + (to[0] - f[0]) * ez - 14, hy = f[1] + (to[1] - f[1]) * ez + 3, walk = k < 1; cx.globalAlpha = 0.6; cx.drawImage(S.shadow, hx - 7, hy + 2, 14, 3.5); cx.globalAlpha = 1; heroS(G.char, Math.round(hx) - 8, Math.round(hy) - 20, 1, to[0] < f[0], walk ? 'run' + ((scrT >> 2) % A.RUNN) : undefined); }
    for (let i = 0; i < 5; i++) A.R(cx, 'rgba(8,6,28,' + (0.9 - i * 0.16).toFixed(2) + ')', VL, i * 5, VR - VL, 5); A.R(cx, '#f4bc28', VL, 22, VR - VL, 1); A.R(cx, '#fff0a0', VL, 22, VR - VL, 0.5); text(cx, 'КАРТА ПОГОНИ', 10, 7, '#f8b800', '#101018'); spr('shard', 113, 5); text(cx, lv + '/7', 127, 7, '#fcfcfc', '#101018'); spr('note', 159, 5); text(cx, bits(SAVE.notes) + '/7', 171, 7, '#fcfcfc', '#101018'); spr('life', 214, 7); text(cx, '×' + G.lives, 223, 7, '#fcfcfc', '#101018');
    box(184, 38); if (scrT > 6) ctext('УРОВЕНЬ ' + (lv + 1) + ': ' + G.def.name, 192, '#f8b800', '#101018'); if (scrT > 30) ctext('БОСС: ' + G.def.bossName, 206, '#fcfcfc', '#101018');
  } else if (scr === 'game') {
    if (dlg) drawTalk(); if (paper) { veil(Math.min(0.5, paper.t / 30)); drawPaper(paper.i, Math.min(1, paper.t / 18), true); if (paper.t > 40 && (scrT >> 4) & 1) text(cx, '»', 124, 164, '#8c1c10'); } if (paused) { A.R(cx, 'rgba(8,8,24,.6)', VL, 0, VR - VL, VH); box(66, 84); ctext('ПАУЗА', 78, '#f8b800', '#101018'); ['ПРОДОЛЖИТЬ', 'В МЕНЮ'].forEach((t, i) => ctext((i === pauseI ? '» ' : '  ') + t + (i === pauseI ? ' «' : '  '), 103 + i * 22, i === pauseI ? '#fcfcfc' : '#9c9cb4', '#101018')); }
  } else if (scr === 'clear') {
    if (scrT > 14) fireworks(); const k = Math.min(1, scrT / 14), h = Math.round(124 * k); if (h > 8) box(112 - h / 2, h);
    if (scrT > 14) { big('ПОБЕДА!', 58, '#f8b800', '#881400', true); if (scrT > 30) ctext(G.def.bossName + (G.def.fem ? ' ПОВЕРЖЕНА' : ' ПОВЕРЖЕН'), 84, '#fcfcfc', '#101018'); if (scrT > 50) { const n = Math.min(G.stars, Math.floor((scrT - 50) / 3)); spr('star' + ((scrT >> 3) & 1), 100, 103); text(cx, '× ' + n, 112, 104, '#fcfcfc', '#101018'); } if (scrT > 70) ctext('ОЧКИ ' + String(G.score).padStart(6, '0'), 120, (scrT >> 3) & 1 && scrT < 132 ? '#f8b800' : '#fcfcfc', '#101018');
      /* рама собирается из осколков; справа — найден ли листок дневника */
      if (scrT > 84) { const lv = G.level, fly = clamp((scrT - 96) / 36, 0, 1); drawFrame(24, 98, lv, fly); if (scrT >= 132 && scrT < 150) { cx.globalAlpha = 1 - (scrT - 132) / 18; sprW('fp' + lv, 24, 98); cx.globalAlpha = 1; } if (scrT >= 132) { twink(24 + A.FPC[lv][0] - 4, 98 + A.FPC[lv][1] - 4, 2); ctext('ОСКОЛОК РАМЫ: ' + (lv + 1) + ' ИЗ 7', 154, (scrT >> 3) & 1 ? '#f8b800' : '#fcfcfc', '#101018'); }
        const got = G.note || (SAVE.notes >> lv & 1); cx.globalAlpha = got ? 1 : 0.35; sprS('note', 204, 100, 2); cx.globalAlpha = 1; if (got) twink(210, 108, 2); text(cx, got ? 'ЕСТЬ' : 'НЕТ', got ? 198 : 202, 130, got ? '#f8b800' : '#9c9cb4', '#101018'); } }
  } else if (scr === 'over') {
    drawBack('dungeon', scrT * 0.15, scrT); veil(0.72); big('ИГРА ОКОНЧЕНА', 56, '#e83828', '#200818'); cx.save(); cx.translate(128, 104); cx.scale(1, -1); cx.drawImage(A.hero(SAVE.char, 'hurt', false, false), -16, -18, 32, 32); cx.restore();
    ctext('ПОПРОБОВАТЬ ЕЩЁ РАЗ?', 128, '#fcfcfc', '#101018'); ['ДА, С НАЧАЛА УРОВНЯ', 'НЕТ, В МЕНЮ'].forEach((t, i) => ctext((i === menuI ? '» ' : '  ') + t, 145 + i * 22, i === menuI ? '#f8b800' : '#9c9cb4', '#101018'));
  } else if (scr === 'diary') {
    drawBack('library', scrT * 0.1, scrT); veil(0.62); const found = !!(SAVE.notes >> menuI & 1); ctext('НАЙДЕНО ЛИСТКОВ: ' + bits(SAVE.notes) + ' ИЗ 7', 10, '#f8b800', '#101018');
    for (let i = 0; i < 7; i++) { const x = 79 + i * 14, on = SAVE.notes >> i & 1; cx.globalAlpha = on ? 1 : 0.3; spr('note', x, 24 - (i === menuI ? 2 : 0)); cx.globalAlpha = 1; if (i === menuI) A.R(cx, '#f8b800', x, 37, 10, 1.5); }
    drawPaper(menuI, Math.min(1, 0.6 + scrT / 20), found); if (!found) { cx.globalAlpha = 0.5; sprS('note', 118, 142, 2); cx.globalAlpha = 1; }
    const a = Math.round(Math.sin(scrT / 6) * 2); text(cx, '«', 8 - a, 108, '#f8b800', '#101018'); text(cx, '»', 240 + a, 108, '#f8b800', '#101018');
    if (usedTouch) { ctext('ЛИСТАТЬ - НАЖМИ НА « ИЛИ »', 196, '#fcfcfc', '#101018'); ctext('НАЗАД - НАЖМИ НА ЛИСТОК', 208, '#f8b800', '#101018'); } else ctext('СТРЕЛКИ - ЛИСТАТЬ, Z - НАЗАД', 204, '#fcfcfc', '#101018');
  } else if (scr === 'credits') {
    drawBack('yard', scrT * 0.3, scrT); veil(0.7); const L = ['СБЕЖАВШИЙ ПОРТРЕТ', '', 'НЕОФИЦИАЛЬНАЯ ФАН-ИГРА', 'ПО МОТИВАМ КНИГ О ГАРРИ ПОТТЕРЕ', '', 'СЮЖЕТ, ГРАФИКА, МУЗЫКА', 'И КОД СДЕЛАНЫ ЗАНОВО', '', 'ИМЕНА ГЕРОЕВ ПРИНАДЛЕЖАТ', 'ИХ ПРАВООБЛАДАТЕЛЯМ', '', 'ШРИФТ: PRESS START 2P', '', 'ЛУЧШИЙ СЧЁТ ' + String(SAVE.best).padStart(6, '0'), 'ЛИСТКОВ ДНЕВНИКА: ' + bits(SAVE.notes) + ' ИЗ 7', '', 'СПАСИБО ЗА ИГРУ!'];
    L.forEach((l, i) => { const y = 200 - scrT * 0.35 + i * 14; if (y > -10 && y < 184) ctext(l, y, i === 0 ? '#f8b800' : '#fcfcfc', '#101018'); });
    A.R(cx, '#120c26', VL, 184, VR - VL, 40); A.R(cx, '#f4bc28', VL, 184, VR - VL, 1); A.R(cx, '#fff0a0', VL, 184, VR - VL, 0.5); A.R(cx, '#b06c10', VL, 220, VR - VL, 1); CHARS.forEach(([id], i) => { const x = Math.round(((scrT * 0.8 + i * 90) % (VR - VL + 44)) + VL - 20); heroS(id, x, 194, 1, false, 'run' + ((scrT >> 2) % A.RUNN), i === 0); if (i === 0) { spr('cup', x, 180); twink(x + 8, 186, 2); } });
  }
  if (fade > 0) { cx.fillStyle = 'rgba(0,0,0,' + Math.min(1, fade / 14).toFixed(2) + ')'; cx.fillRect(VL, 0, VR - VL, VH); }
  VL = 0; VR = W;
}

/* ---------- Главный цикл: 60 шагов в секунду ---------- */
let acc = 0, lastT = performance.now();
function loop(t) {
  acc += Math.min(100, t - lastT); lastT = t; let steps = 0;
  while (acc >= 1000 / 60 && steps < 4) { readInput(); try { stepUI(); } catch (e) { console.error(e); } tap = false; acc -= 1000 / 60; steps++; }
  if (steps) { try { drawUI(); } catch (e) { console.error(e); } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
document.addEventListener('visibilitychange', () => { if (document.hidden && scr === 'game' && !paused) { paused = true; pauseI = 0; } });
window.__back = () => { if (scr === 'game') { if (!paused) { paused = true; pauseI = 0; } else { paused = false; G = null; go('title'); } return 'ok'; } if (scr !== 'title') { G = null; story = null; go('title'); return 'ok'; } return 'no'; };
window.__dbg = { get W() { return W; }, fit, get paused() { return paused; }, get G() { return G; }, get scr() { return scr; }, get dlg() { return dlg; }, get paper() { return paper; }, get heard() { return heard; }, PICS, go, newRun, beginLevel, SAVE, tell, step(n, inp) { for (let i = 0; i < n; i++) { Object.assign(now, { left: 0, right: 0, up: 0, down: 0, a: 0, b: 0, start: 0 }, inp || {}); for (const k in now) prev[k] = false; stepUI(); } drawUI(); }, sheet };
function sheet() { return Object.keys(S).length; }
})();
