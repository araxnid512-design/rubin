/* Экран, управление и ход игры «Сбежавший портрет». */
(function () {
'use strict';
const GM = GAME, A = ART, T = 16, VW = 256, VH = 224;
const cv = document.getElementById('scr'), cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false;
A.build();
const S = A.S, F = A.F, text = A.text;
const spr = (n, x, y, fl) => { const c = (fl ? F : S)[n]; if (c) cx.drawImage(c, Math.round(x), Math.round(y)); };
const ctext = (s, y, col, sh) => text(cx, s, Math.round((VW - s.length * 8) / 2), y, col, sh);

/* ---------- Сохранение ---------- */
const KEY = 'portret-v1'; const SAVE = { level: 0, char: 'harry', sound: true, best: 0 };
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
function bindBtn(id, name) { const el = document.getElementById(id); if (!el) return; const on = e => { e.preventDefault(); press('t_' + name); el.classList.add('on'); SND.init(); touchMode(); }, off = e => { e.preventDefault(); release('t_' + name); el.classList.remove('on'); };
  el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (x) {} on(e); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('contextmenu', e => e.preventDefault()); }
bindBtn('bA', 'a'); bindBtn('bB', 'b'); bindBtn('bStart', 'start');
{ const d = document.getElementById('dpad'), DIRS = ['left', 'right', 'up', 'down'];
  const upd = e => { const r = d.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5, want = { left: dx < -0.14, right: dx > 0.14, up: dy < -0.18, down: dy > 0.18 };
    for (const k of DIRS) { if (want[k] && !held['t_' + k]) press('t_' + k); else if (!want[k] && held['t_' + k] && !rel['t_' + k]) release('t_' + k); } d.dataset.dir = (want.up ? 'u' : want.down ? 'd' : '') + (want.left ? 'l' : want.right ? 'r' : ''); };
  const clr = e => { e.preventDefault(); for (const k of DIRS) if (held['t_' + k]) release('t_' + k); d.dataset.dir = ''; };
  d.addEventListener('pointerdown', e => { e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (x) {} SND.init(); touchMode(); upd(e); }); d.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') upd(e); }); d.addEventListener('pointerup', clr); d.addEventListener('pointercancel', clr); d.addEventListener('contextmenu', e => e.preventDefault()); }
cv.addEventListener('pointerdown', e => { e.preventDefault(); tap = true; SND.init(); if (e.pointerType === 'touch') touchMode(); });
function touchMode() { if (!usedTouch) { usedTouch = true; document.body.classList.add('touch'); layout(); } }
function layout() { document.body.classList.toggle('overlay', innerWidth / innerHeight < 1.72); }
addEventListener('resize', layout); if (matchMedia('(pointer: coarse)').matches) touchMode(); layout();
function readInput() {
  for (const k of ['left', 'right', 'up', 'down', 'a', 'b', 'start']) { prev[k] = now[k]; let v = false; for (const src of ['k_', 't_']) { const id = src + k; if (held[id]) { v = true; seen[id] = true; if (rel[id]) { held[id] = false; rel[id] = false; } } } now[k] = v; }
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  if (gp) { const b = i => gp.buttons[i] && gp.buttons[i].pressed; now.left = now.left || b(14) || gp.axes[0] < -0.4; now.right = now.right || b(15) || gp.axes[0] > 0.4; now.up = now.up || b(12) || gp.axes[1] < -0.5; now.down = now.down || b(13) || gp.axes[1] > 0.5; now.a = now.a || b(0); now.b = now.b || b(2) || b(1); now.start = now.start || b(9); if (now.a || now.b || now.start) SND.init(); }
}
const hit = k => now[k] && !prev[k];
const okPressed = () => hit('a') || hit('start') || tap;

/* ---------- Картинка уровня ---------- */
let levelCanvas = null;
function renderLevel(L, themeName) {
  const th = A.TH[themeName], [c, x] = A.mk(L.w * T, VH); let sd = 17 + L.w; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const at = (tx, ty) => (ty < 0 || ty >= L.h || tx < 0 || tx >= L.w) ? ' ' : L.tiles[ty][tx];
  const busy = new Set(); if (L.door) busy.add(Math.floor(L.door.x / T)); for (const cp of L.checkpoints) busy.add(Math.floor(cp.x / T));
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { const t = L.tiles[ty][tx];
    if (t === '#' && at(tx, ty - 1) !== '#' && at(tx, ty - 1) !== 'B' && ty > 1 && at(tx, ty - 1) === ' ' && !busy.has(tx) && rnd() < 0.15) { const d = S[th.deco[Math.floor(rnd() * th.deco.length)]]; if (tx * T + d.width < L.w * T) x.drawImage(d, tx * T + Math.floor((16 - Math.min(16, d.width)) / 2), ty * T - d.height); } }
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { const t = L.tiles[ty][tx], px = tx * T, py = ty * T;
    if (t === '#') { const up = at(tx, ty - 1); x.drawImage(up === '#' || up === 'B' ? th.fill : th.top, px, py); }
    else if (t === 'B') x.drawImage(th.block, px, py);
    else if (t === '=') { const l = at(tx - 1, ty) === '=', r = at(tx + 1, ty) === '='; x.drawImage(th.plat[l && r ? 'M' : !l ? 'L' : 'R'], px, py); }
    else if (t === '^') x.drawImage(th.hazard, px, py); }
  return c;
}

/* ---------- Отрисовка игры ---------- */
const EOFF = { armor: [-1, 0], pumpkin: [-1, -3], toad: [-1, -6], bat: [-1, 0], book: [-1, -3], ghost: [-1, -1], gargoyle: [-1, 0], plant: [-1, 0], spider: [-1, 0], mini: [-1, -8] };
function enemyFrame(e, time) {
  switch (e.type) { case 'toad': return e.onGround ? 0 : 1; case 'bat': return e.on ? (time >> 2) & 1 : 1; case 'pumpkin': return e.on ? (time >> 3) & 1 : 0; case 'spider': return e.st === 'hang' || e.st === 'pause' ? 0 : (time >> 2) & 1;
    case 'gargoyle': case 'plant': { const k = e.t % 130; return k > 50 && k < 76 ? 1 : 0; } default: return (time >> 3) & 1; }
}
let G = null;
function drawHero(char, sx, sy, o) {
  o = o || {}; const fl = !!o.flip, body = o.body || 'idle', bob = o.bob || 0;
  if (body === 'duck') { spr('body_duck', sx, sy + 18, fl); spr('head_' + char, sx, sy + 7, fl); return; }
  spr('body_' + body + (o.carry ? '_c' : ''), sx, sy + 12, fl); spr('head_' + char, sx, sy + bob, fl); if (o.carry) spr('body_arms', sx, sy + 3 + bob, fl);
}
function drawGame() {
  const L = G.L, P = G.P, cam = Math.round(G.cam), th = A.TH[G.def.theme], time = G.time, sh = G.shake ? (G.shake % 2 ? 1 : -1) : 0;
  const bx = -(Math.floor(cam * 0.5) % 256); cx.drawImage(th.bg, bx, 0); cx.drawImage(th.bg, bx + 256, 0);
  cx.save(); cx.translate(0, sh);
  if (G.inBoss && G.def.boss === 'morok') for (let i = 0; i < 3; i++) { const [fx, fy] = GM.MOROK_SLOTS[i]; A.R(cx, '#7c5c10', fx - 7, fy - 8, 32, 40); A.R(cx, '#c8a040', fx - 6, fy - 7, 30, 38); A.R(cx, '#181828', fx - 3, fy - 4, 24, 32); }
  cx.drawImage(levelCanvas, cam, 0, VW, VH, 0, 0, VW, VH);
  if (L.door && !G.inBoss) spr('door', L.door.x - cam, L.door.y);
  for (const cp of L.checkpoints) spr('lamp' + (cp.on ? 1 : 0), cp.x - cam, cp.y);
  for (const e of G.ents) {
    if (e.dead) continue; const x = e.x - cam; if (x < -40 || x > VW + 40) continue;
    if (e.kind === 'crate') { if (e.state !== 'carried') spr(e.heavy ? 'heavy' : 'crate', x, e.y); }
    else if (e.kind === 'item') { const by = e.float ? Math.round(Math.sin((time + e.t * 3) / 12) * 2) : 0; spr(e.type === 'star' ? 'star' + ((time >> 3) & 1) : e.type, x, e.y + by); }
    else if (e.kind === 'enemy') { if (e.flash > 0 && (time & 1)) continue; const o = EOFF[e.type];
      if (e.type === 'spider') { A.R(cx, '#c4c4cc', Math.round(x + e.w / 2), 0, 1, 0); cx.fillStyle = '#c4c4cc'; cx.fillRect(Math.round(x + e.w / 2 - 0.5), Math.round(e.y0 - 16), 1, Math.round(e.y - e.y0 + 17)); }
      spr(e.type + enemyFrame(e, time), x + o[0], e.y + o[1], e.dir > 0); }
  }
  const B = G.boss;
  if (B && B.vis && !(B.flash > 0 && (time & 2)) && !((B.st === 'appear' || B.st === 'vanish') && (time & 1))) {
    const x = Math.round(B.x) - cam, y = Math.round(B.y);
    if (B.type === 'pumpkin') spr('b_pumpkin' + (B.st === 'wait' && B.st_t < 8 ? 1 : 0), x - 2, y - 6, B.dir > 0);
    else if (B.type === 'grimoire') spr('b_grimoire' + ((time >> 3) & 1), x - 1, y - 2);
    else if (B.type === 'cauldron') spr('b_cauldron' + ((time >> 4) & 1), x - 1, y - 6);
    else if (B.type === 'spiderq') { cx.fillStyle = '#c4c4cc'; cx.fillRect(x + 15, 0, 1, y); spr('b_spiderq' + (B.st === 'shake' ? (time >> 1) & 1 : (time >> 3) & 1), x - 1 + (B.st === 'shake' ? (time & 2) - 1 : 0), y - 2); }
    else if (B.type === 'morok') spr('b_morok' + (B.st === 'cast' ? 1 : 0), x - 3, y - 4, B.dir > 0);
  }
  /* герой */
  if (!(P.inv > 0 && !P.dead && (time & 2))) {
    const sx = Math.round(P.x) - 3 - cam, sy = Math.round(P.y) - 4; let body = 'idle', bob = 0;
    if (P.dead) body = 'jump'; else if (P.hide || P.duck) body = 'duck'; else if (!P.onGround) body = 'jump'; else if (Math.abs(P.vx) > 0.1) { const f = (P.walk >> 3) % 4; body = ['run1', 'idle', 'run2', 'idle'][f]; bob = f % 2 ? 0 : 1; }
    drawHero(G.char, sx, sy, { flip: P.dir < 0, body, bob, carry: !!P.carry });
  }
  if (P.carry) spr(P.carry.heavy ? 'heavy' : 'crate', Math.round(P.carry.x) - cam, Math.round(P.carry.y));
  for (const e of G.ents) {
    if (e.dead) continue; const x = e.x - cam;
    if (e.kind === 'shot') spr(e.sprite, x - 1, e.y - 1 + (e.sprite === 'flame' ? 0 : 0), e.vx < 0);
    else if (e.kind === 'fx') { if (e.type === 'poof') spr('poof' + Math.min(2, Math.floor(e.t / 6)), x, e.y); else if (e.type === 'chip') spr('chip', x, e.y); else spr('fxspark', x, e.y); }
  }
  cx.restore();
  /* верхняя строка */
  for (let i = 0; i < 3; i++) spr(i < P.hp ? 'heart' : 'heart0', 8 + i * 10, 6);
  spr('life', 44, 6); text(cx, '×' + Math.max(0, G.lives), 53, 6, '#fcfcfc', '#101018');
  spr('star0', 88, 6); text(cx, '×' + String(G.stars).padStart(2, '0'), 97, 6, '#fcfcfc', '#101018');
  text(cx, String(G.score).padStart(6, '0'), 200, 6, '#fcfcfc', '#101018');
  if (B && G.inBoss && B.hp > 0) { A.R(cx, '#101018', 87, 17, 82, 6); for (let i = 0; i < B.maxhp; i++) A.R(cx, i < B.hp ? '#d82800' : '#3c3c50', 88 + Math.floor(i * 80 / B.maxhp), 18, Math.floor(80 / B.maxhp) - 1, 4); }
  if (G.mode === 'bossintro') { if ((G.modeT >> 3) & 1) ctext('ОСТОРОЖНО!', 80, '#f8b800', '#101018'); ctext(G.def.bossName, 96, '#fcfcfc', '#101018'); const k = 1 - Math.min(1, G.modeT / 20); if (k > 0) { cx.fillStyle = 'rgba(0,0,0,' + k.toFixed(2) + ')'; cx.fillRect(0, 0, VW, VH); } }
  if (G.mode === 'door') { cx.fillStyle = 'rgba(0,0,0,' + Math.min(1, G.modeT / 30).toFixed(2) + ')'; cx.fillRect(0, 0, VW, VH); }
  if (G.level === 0 && !G.inBoss && G.time < 480 && G.cam < 60) { const kbd = !usedTouch; A.R(cx, 'rgba(16,16,24,.8)', 4, 195, 248, 24); ctext(kbd ? 'Z - ПРЫЖОК  X - ВЗЯТЬ/БРОСИТЬ' : 'A - ПРЫЖОК  B - ВЗЯТЬ/БРОСИТЬ', 198, '#fcfcfc'); ctext('ВНИЗ С СУНДУКОМ - СПРЯТАТЬСЯ', 208, '#f8b800'); }
}

/* ---------- Экраны: заставка, выбор героя, рассказ ---------- */
let scr = 'title', scrT = 0, menuI = 0, paused = false, pauseI = 0, story = null, lastMusic = null;
function go(s) { scr = s; scrT = 0; menuI = 0; }
function wrap(str, n) { const out = []; let line = ''; for (const w of str.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; }
function big(str, y, col, sh) { const [c, x] = A.mk(str.length * 8 + 1, 9); text(x, str, 0, 0, col); const w = c.width * 2, px = Math.round((VW - w) / 2); if (sh) { const [c2, x2] = A.mk(c.width, 9); text(x2, str, 0, 0, sh); cx.drawImage(c2, px + 2, y + 2, w, 18); } cx.drawImage(c, px, y, w, 18); }
function bgOf(theme, off) { const b = A.TH[theme].bg, x = -(Math.floor(off || 0) % 256); cx.drawImage(b, x, 0); cx.drawImage(b, x + 256, 0); }
function sprS(n, x, y, s, fl) { const c = (fl ? F : S)[n]; cx.drawImage(c, x, y, c.width * s, c.height * s); }
function heroS(char, x, y, s, fl) { sprS('body_idle', x, y + 12 * s, s, fl); sprS('head_' + char, x, y, s, fl); }
function frame(x, y, w, h) { A.R(cx, '#7c5c10', x - 5, y - 5, w + 10, h + 10); A.R(cx, '#c8a040', x - 4, y - 4, w + 8, h + 8); A.R(cx, '#f8e088', x - 4, y - 4, w + 8, 1); A.R(cx, '#181828', x, y, w, h); }
const PICS = {
  portrait() { bgOf('dungeon'); frame(100, 20, 56, 76); sprS('b_morok0', 104, 28, 2); },
  escape() { bgOf('dungeon'); frame(40, 20, 56, 76); A.line(cx, '#c8a040', 44, 22, 70, 60); A.line(cx, '#c8a040', 70, 60, 58, 94); sprS('b_morok1', 150, 22, 2, true); sprS('cup', 196, 34, 1); },
  chaos() { bgOf('yard'); sprS('armor0', 40, 60, 2); sprS('book1', 110, 30, 2); sprS('pumpkin0', 170, 66, 2); sprS('ghost0', 210, 20, 1); },
  heroes() { bgOf('yard'); heroS('ron', 60, 48, 2, false); heroS('harry', 108, 48, 2, false); heroS('hermione', 156, 48, 2, true); sprS('crate', 112, 20, 2); },
  library() { bgOf('library'); heroS(G ? G.char : 'harry', 60, 48, 2); sprS('book0', 150, 40, 2); },
  dungeon() { bgOf('dungeon'); heroS(G ? G.char : 'harry', 60, 48, 2); sprS('heavy', 150, 66, 2); },
  forest() { bgOf('forest'); heroS(G ? G.char : 'harry', 60, 48, 2); sprS('fire', 170, 40, 2); sprS('spark', 190, 30, 2); },
  gallery() { bgOf('gallery'); heroS(G ? G.char : 'harry', 60, 48, 2); frame(150, 24, 48, 64); },
  ending() { bgOf('gallery'); frame(104, 14, 48, 64); sprS('b_morok0', 104, 14, 2); for (let i = 0; i < 3; i++) A.R(cx, '#7c7c8c', 100, 24 + i * 22, 56, 3); heroS(G ? G.char : 'harry', 40, 48, 2); sprS('cup', 190, 62, 2); },
};
const INTRO = [['portrait', 'ГЛУБОКО В ПОДЗЕМЕЛЬЯХ ХОГВАРТСА, ЗА СТАРЫМ ГОБЕЛЕНОМ, ВИСЕЛ ЗАБЫТЫЙ ПОРТРЕТ.'], ['portrait', 'НА НЁМ - МАГИСТР МОРОК. СТО ЛЕТ НАЗАД ЕГО ЗАПЕРЛИ В РАМЕ ЗА ТЁМНЫЕ ШУТКИ.'], ['escape', 'ЭТОЙ НОЧЬЮ РАМА ТРЕСНУЛА. МОРОК СБЕЖАЛ И УНЁС КУБОК ШКОЛЫ!'], ['chaos', 'ОН ОЖИВИЛ ДОСПЕХИ, КНИГИ И ТЫКВЫ. А ЧАРЫ ТИШИНЫ ЗАГЛУШИЛИ ВСЕ ПАЛОЧКИ В ЗАМКЕ.'], ['heroes', 'НО СУНДУК ЛЕТИТ НЕ ХУЖЕ ЗАКЛИНАНИЯ! ПОРА ВЕРНУТЬ КУБОК.']];
const AFTER = [['library', 'ТЫКВА-ВЕЛИКАН ЛОПНУЛА. СЛЕДЫ МОРОКА ВЕДУТ В БИБЛИОТЕКУ...'], ['dungeon', 'ГРИМУАР ЗАХЛОПНУЛСЯ. НА ЗАКЛАДКЕ НАЦАРАПАНО: «ИЩИ МЕНЯ ТАМ, ГДЕ ВАРЯТ ЗЕЛЬЯ».'], ['forest', 'КОТЁЛ ОСТЫЛ. В ОКНЕ ВИДНО: ЛИЛОВЫЙ ОГОНЁК УПЛЫВАЕТ В ЗАПРЕТНЫЙ ЛЕС.'], ['gallery', 'ПАУЧИХА УПОЛЗЛА В ЧАЩУ. МОРОК ВЕРНУЛСЯ В ЗАМОК - В КАРТИННУЮ ГАЛЕРЕЮ, К ПУСТЫМ РАМАМ.']];
const ENDING = [['ending', 'ПОСЛЕДНИЙ СУНДУК - И МОРОКА ЗАТЯНУЛО ОБРАТНО В РАМУ!'], ['ending', 'КУБОК ШКОЛЫ ВЕРНУЛСЯ НА МЕСТО. ДОСПЕХИ ЗАМЕРЛИ, КНИГИ ВСТАЛИ НА ПОЛКИ.'], ['ending', 'А ПОРТРЕТ ТЕПЕРЬ ВИСИТ В КАБИНЕТЕ ЗАВХОЗА. ПОД ТРЕМЯ ЗАМКАМИ.'], ['ending', 'КОНЕЦ. СПАСИБО ЗА ИГРУ!']];
function tell(pages, music, done) { story = { pages, i: 0, n: 0, done }; go('story'); music && SND.play(music); }
function beginLevel(idx) { if (!G) G = GM.newGame(SAVE.char); G.char = SAVE.char; GM.startLevel(G, idx); levelCanvas = renderLevel(G.L, G.def.theme); G.wasBoss = false; paused = false; go('card'); SND.stop(); }
function newRun(idx) { G = GM.newGame(SAVE.char); beginLevel(idx); }
const CHARS = [['harry', 'ГАРРИ'], ['ron', 'РОН'], ['hermione', 'ГЕРМИОНА']];

function stepUI() {
  scrT++;
  if (scr === 'title') {
    SND.play('title'); const items = menuItems();
    if (hit('down')) { menuI = (menuI + 1) % items.length; SND.sfx('blip'); } if (hit('up')) { menuI = (menuI + items.length - 1) % items.length; SND.sfx('blip'); }
    if (okPressed() && scrT > 20) { const it = items[tap ? 0 : menuI]; SND.sfx('select');
      if (it.id === 'new') { go('select'); menuI = Math.max(0, CHARS.findIndex(c => c[0] === SAVE.char)); }
      else if (it.id === 'cont') { tell([[GM.LEVELS[SAVE.level].theme === 'yard' ? 'heroes' : GM.LEVELS[SAVE.level].theme, 'ПОГОНЯ ПРОДОЛЖАЕТСЯ: ' + GM.LEVELS[SAVE.level].name + '.']], 'story', () => newRun(SAVE.level)); }
      else if (it.id === 'snd') { SAVE.sound = !SAVE.sound; SND.setMuted(!SAVE.sound); save(); } }
  } else if (scr === 'select') {
    if (hit('right')) { menuI = (menuI + 1) % 3; SND.sfx('blip'); } if (hit('left')) { menuI = (menuI + 2) % 3; SND.sfx('blip'); }
    if (tap && lastTap) { const i = Math.floor(lastTap.x / (VW / 3)); if (i !== menuI) { menuI = i; SND.sfx('blip'); tap = false; } }
    if (okPressed() && scrT > 12) { SAVE.char = CHARS[menuI][0]; save(); SND.sfx('select'); G = null; tell(INTRO, 'story', () => newRun(0)); }
    if (hit('b')) go('title');
  } else if (scr === 'story') {
    const pg = story.pages[story.i]; if (story.n < pg[1].length) { story.n += 0.6; if (Math.floor(story.n) % 3 === 0 && scrT % 3 === 0) SND.sfx('blip'); }
    if (okPressed() && scrT > 8) { if (story.n < pg[1].length) story.n = pg[1].length; else if (++story.i >= story.pages.length) { const d = story.done; story = null; d(); return; } else { story.n = 0; scrT = 0; } }
  } else if (scr === 'card') { if (scrT > 130 || (okPressed() && scrT > 20)) { go('game'); SND.play(G.def.music); } }
  else if (scr === 'game') {
    if (hit('start')) { paused = !paused; pauseI = 0; SND.sfx('pause'); }
    if (paused) { if (hit('down') || hit('up')) { pauseI = 1 - pauseI; SND.sfx('blip'); } if (hit('a') || tap) { if (pauseI === 0 && !tap) paused = false; else if (tap) paused = false; else { paused = false; G = null; go('title'); return; } } return; }
    GM.tick(G, now); for (const s of G.sfx) SND.sfx(s); G.sfx.length = 0;
    if (G.inBoss && !G.wasBoss) { G.wasBoss = true; levelCanvas = renderLevel(G.L, G.def.theme); SND.play('boss'); }
    if (G.mode === 'bossdead' && G.modeT === 1) SND.stop();
    if (G.mode === 'clear') { SND.play('victory'); if (G.level + 1 < GM.LEVELS.length) { SAVE.level = Math.max(SAVE.level, G.level + 1); } SAVE.best = Math.max(SAVE.best, G.score); save(); go('clear'); }
    if (G.mode === 'gameover') { SND.play('gameover'); go('over'); }
  } else if (scr === 'clear') {
    if (scrT > 260 || (okPressed() && scrT > 60)) { const n = G.level + 1; if (n >= GM.LEVELS.length) tell(ENDING, 'ending', () => { SAVE.level = 0; save(); go('credits'); }); else tell([AFTER[G.level]], 'story', () => beginLevel(n)); }
  } else if (scr === 'over') {
    if (hit('down') || hit('up')) { menuI = 1 - menuI; SND.sfx('blip'); }
    if (okPressed() && scrT > 30) { SND.sfx('select'); if (menuI === 0 || tap) { const lv = G.level; newRun(lv); } else { G = null; go('title'); } }
  } else if (scr === 'credits') { if (scrT > 900 || (okPressed() && scrT > 60)) { G = null; go('title'); } }
}
let lastTap = null; cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); lastTap = { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; });
function menuItems() { const it = [{ id: 'new', t: 'НОВАЯ ИГРА' }]; if (SAVE.level > 0) it.push({ id: 'cont', t: 'ПРОДОЛЖИТЬ: УРОВЕНЬ ' + (SAVE.level + 1) }); it.push({ id: 'snd', t: 'ЗВУК: ' + (SAVE.sound ? 'ВКЛ' : 'ВЫКЛ') }); return it; }
function box(y, h) { A.R(cx, '#101018', 8, y, 240, h); A.R(cx, '#c8a040', 10, y + 2, 236, h - 4); A.R(cx, '#181838', 11, y + 3, 234, h - 6); }
function drawUI() {
  if (scr === 'title') {
    bgOf('yard', scrT * 0.25); A.R(cx, 'rgba(8,8,24,.35)', 0, 0, VW, VH);
    big('ГАРРИ ПОТТЕР', 18, '#f8b800', '#881400'); ctext('И СБЕЖАВШИЙ ПОРТРЕТ', 42, '#fcfcfc', '#101018');
    heroS(SAVE.char, 112, 88, 2); sprS('crate', 112, 58 + Math.round(Math.sin(scrT / 14) * 2), 2);
    const items = menuItems(); items.forEach((it, i) => { const y = 148 + i * 14; if (i === menuI) spr('star' + ((scrT >> 3) & 1), Math.round((VW - it.t.length * 8) / 2) - 14, y); ctext(it.t, y, i === menuI ? '#f8b800' : '#fcfcfc', '#101018'); });
    ctext('НЕОФИЦИАЛЬНАЯ ФАН-ИГРА', 200, '#c4c4cc', '#101018'); ctext('СВОЙ СЮЖЕТ, ГРАФИКА И МУЗЫКА', 211, '#7c7c8c', '#101018');
  } else if (scr === 'select') {
    bgOf('gallery'); A.R(cx, 'rgba(8,8,24,.68)', 0, 0, VW, VH); ctext('КТО ПОЙДЁТ ЗА МОРОКОМ?', 24, '#f8b800', '#101018');
    CHARS.forEach(([id, name], i) => { const x = 44 + i * 84 - 16, sel = i === menuI, y = 70 + (sel ? Math.round(Math.sin(scrT / 8) * 2) : 0); if (sel) frame(x - 6, 62, 44, 64); heroS(id, x, y, 2); text(cx, name, x + 16 - name.length * 4, 140, sel ? '#f8b800' : '#c4c4cc', '#101018'); });
    ctext(usedTouch ? 'ВЛЕВО, ВПРАВО И A' : 'СТРЕЛКИ И Z ИЛИ ENTER', 180, '#fcfcfc', '#101018');
  } else if (scr === 'story') {
    const pg = story.pages[story.i]; A.R(cx, '#101018', 0, 0, VW, VH); cx.save(); cx.beginPath(); cx.rect(16, 12, 224, 112); cx.clip(); cx.translate(0, 8); PICS[pg[0]](); cx.restore();
    A.R(cx, '#c8a040', 14, 10, 228, 2); A.R(cx, '#c8a040', 14, 124, 228, 2); A.R(cx, '#c8a040', 14, 10, 2, 116); A.R(cx, '#c8a040', 240, 10, 2, 116);
    box(134, 82); wrap(pg[1].slice(0, Math.floor(story.n)), 27).forEach((l, i) => text(cx, l, 20, 144 + i * 11, '#fcfcfc'));
    if (story.n >= pg[1].length && (scrT >> 4) & 1) text(cx, '»', 228, 202, '#f8b800');
  } else if (scr === 'card') {
    A.R(cx, '#101018', 0, 0, VW, VH); ctext('УРОВЕНЬ ' + (G.level + 1), 84, '#f8b800'); ctext(G.def.name, 102, '#fcfcfc'); heroS(G.char, 112, 124, 1); text(cx, '×' + G.lives, 132, 136, '#fcfcfc');
  } else if (scr === 'game') {
    drawGame(); if (paused) { A.R(cx, 'rgba(8,8,24,.6)', 0, 0, VW, VH); box(76, 72); ctext('ПАУЗА', 88, '#f8b800'); ['ПРОДОЛЖИТЬ', 'В МЕНЮ'].forEach((t, i) => ctext((i === pauseI ? '» ' : '  ') + t, 108 + i * 14, i === pauseI ? '#fcfcfc' : '#7c7c8c')); }
  } else if (scr === 'clear') {
    drawGame(); box(60, 100); ctext('УРОВЕНЬ ПРОЙДЕН!', 72, '#f8b800'); ctext(G.def.bossName, 92, '#fcfcfc'); ctext('ПОБЕЖДЁН', 104, '#fcfcfc'); ctext('ОЧКИ ' + String(G.score).padStart(6, '0'), 124, '#fcfcfc'); ctext('ЗВЁЗДЫ ' + G.stars, 138, '#fcfcfc');
  } else if (scr === 'over') {
    A.R(cx, '#101018', 0, 0, VW, VH); big('ИГРА ОКОНЧЕНА', 60, '#d82800', '#3c3c50'); ctext('ПОПРОБОВАТЬ ЕЩЁ РАЗ?', 110, '#fcfcfc'); ['ДА, С НАЧАЛА УРОВНЯ', 'НЕТ, В МЕНЮ'].forEach((t, i) => ctext((i === menuI ? '» ' : '  ') + t, 134 + i * 14, i === menuI ? '#f8b800' : '#7c7c8c'));
  } else if (scr === 'credits') {
    A.R(cx, '#101018', 0, 0, VW, VH); const L = ['СБЕЖАВШИЙ ПОРТРЕТ', '', 'НЕОФИЦИАЛЬНАЯ ФАН-ИГРА', 'ПО МОТИВАМ КНИГ О ГАРРИ ПОТТЕРЕ', '', 'СЮЖЕТ, ГРАФИКА, МУЗЫКА', 'И КОД СДЕЛАНЫ ЗАНОВО', '', 'ИМЕНА ГЕРОЕВ ПРИНАДЛЕЖАТ', 'ИХ ПРАВООБЛАДАТЕЛЯМ', '', 'ШРИФТ: PRESS START 2P', '', 'ЛУЧШИЙ СЧЁТ ' + String(SAVE.best).padStart(6, '0'), '', 'СПАСИБО ЗА ИГРУ!'];
    L.forEach((l, i) => ctext(l, 236 - scrT * 0.35 + i * 14, i === 0 ? '#f8b800' : '#fcfcfc'));
  }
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
window.__dbg = { get G() { return G; }, get scr() { return scr; }, go, newRun, beginLevel, SAVE, step(n, inp) { for (let i = 0; i < n; i++) { Object.assign(now, { left: 0, right: 0, up: 0, down: 0, a: 0, b: 0, start: 0 }, inp || {}); for (const k in now) prev[k] = false; stepUI(); } drawUI(); }, sheet };
function sheet() { const names = Object.keys(S), [c, x] = A.mk(1024, 900); x.fillStyle = '#586088'; x.fillRect(0, 0, 1024, 900); x.imageSmoothingEnabled = false; let px = 4, py = 4, rowH = 0; for (const n of names) { const s = S[n], w = s.width * 4, h = s.height * 4; if (px + w > 1020) { px = 4; py += rowH + 14; rowH = 0; } x.drawImage(s, px, py, w, h); x.fillStyle = '#fff'; x.font = '9px sans-serif'; x.fillText(n, px, py + h + 9); px += Math.max(w, n.length * 5) + 8; rowH = Math.max(rowH, h); } c.id = 'sheet'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99'; document.body.appendChild(c); return c; }
})();
