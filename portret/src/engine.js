/* Движок «Сбежавшего портрета»: уровни, физика, герой, сундуки, враги, боссы.
   От экрана не зависит — работает и в браузере, и в node (проверка проходимости уровней). */
(function (root) {
'use strict';
const T = 16, VW = 256, VH = 224, ROWS = 14, GRAV = 0.22, MAXFALL = 5, FLOOR = 192;
/* VW — ширина арены босса (16 клеток); VIEW — сколько видно на экране: на широком телефоне больше;
   PADL и PADR — на сколько камера может уйти за край уровня, чтобы сенсорные кнопки в углах не закрывали героя у старта и у двери */
let VIEW = 256, PADL = 0, PADR = 0; function setView(w, padL, padR) { VIEW = Math.max(256, Math.min(512, Math.round(w))); PADL = Math.max(0, Math.round(padL || 0)); PADR = Math.max(0, Math.round(padR || 0)); }
const camFor = (L, x) => { const lo = -PADL, hi = L.w * T - VIEW + PADR; return hi <= lo ? Math.round((L.w * T - VIEW) / 2) : clamp(x, lo, hi); };
const D = root.LEVELDATA;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const ENEMY = {
  armor: { w: 12, h: 16, hp: 1, score: 100 }, pumpkin: { w: 14, h: 13, hp: 1, score: 100 }, toad: { w: 12, h: 10, hp: 1, score: 100 },
  bat: { w: 14, h: 10, hp: 1, score: 150 }, book: { w: 14, h: 10, hp: 1, score: 150 }, ghost: { w: 14, h: 14, hp: 1, score: 200 },
  gargoyle: { w: 14, h: 16, hp: 2, score: 300 }, plant: { w: 14, h: 16, hp: 2, score: 300 }, spider: { w: 12, h: 11, hp: 1, score: 150 },
  mini: { w: 10, h: 8, hp: 1, score: 50 }, sprout: { w: 12, h: 13, hp: 1, score: 100 }, crow: { w: 14, h: 10, hp: 1, score: 150 },
};

/* ---------- Карта ---------- */
function buildRows(def) {
  const rows = []; for (let y = 0; y < ROWS; y++) rows.push('');
  for (let name of def.chunks) {
    const flip = name.endsWith('!'); if (flip) name = name.slice(0, -1);
    const ch = D.CHUNKS[name]; if (!ch) throw new Error('нет куска ' + name);
    const w = Math.max.apply(null, ch.map(r => r.length));
    for (let y = 0; y < ROWS; y++) { let r = (ch[y] || '').padEnd(w, '.'); if (flip) r = r.split('').reverse().join(''); rows[y] += r; }
  }
  return rows;
}
function parseMap(rows, def) {
  const w = rows[0].length, L = { w, h: ROWS, tiles: [], crateAt: new Array(w * ROWS).fill(null), def, spawn: { x: 35, y: FLOOR - 20 }, door: null, checkpoints: [], ents0: [] };
  for (let y = 0; y < ROWS; y++) {
    const line = [];
    for (let x = 0; x < w; x++) {
      const c = rows[y][x] || '.', px = x * T, py = y * T; let t = ' ';
      if (c === '#' || c === 'B' || c === '=' || c === '^') t = c;
      else if ('cshlqjf'.indexOf(c) >= 0) L.ents0.push(mkCrate(px, py, { s: 'star', h: 'heart', l: 'life', q: 'potS', j: 'potJ', f: 'potF' }[c] || null));
      else if (c === 'k') L.ents0.push({ kind: 'crate', heavy: true, x: px, y: py + 2, w: 16, h: 14, vx: 0, vy: 0, state: 'rest', bonus: null });
      else if (c === '*') L.ents0.push({ kind: 'item', type: 'star', x: px + 4, y: py + 4, w: 8, h: 8, vx: 0, vy: 0, float: true, t: (x * 7) % 40 });
      else if (c === 'P') L.spawn = { x: px + 3, y: py + T - 20 };
      else if (c === 'D') L.door = { x: px, y: py - 16, w: 16, h: 32 };
      else if (c === '@') L.checkpoints.push({ x: px, y: py - 16, on: false });
      else if (c >= '1' && c <= '5') { const type = def.enemies[c]; if (type) L.ents0.push(mkEnemy(type, px, py)); }
      line.push(t);
    }
    L.tiles.push(line);
  }
  return L;
}
function mkCrate(px, py, bonus) { return { kind: 'crate', heavy: false, x: px, y: py, w: 16, h: 16, vx: 0, vy: 0, state: 'rest', bonus }; }
function mkEnemy(type, px, py) {
  const s = ENEMY[type], top = type === 'bat' || type === 'spider';
  const e = { kind: 'enemy', type, w: s.w, h: s.h, x: px + (T - s.w) / 2, y: top ? py : py + T - s.h, vx: 0, vy: 0, hp: s.hp, dir: -1, t: Math.floor(rnd() * 60), flash: 0, onGround: false, on: false, wait: 0, st: 'hang' };
  e.x0 = e.x; e.y0 = e.y; return e;
}
function solid(L, tx, ty) {
  if (tx < 0 || tx >= L.w) return true; if (ty < 0 || ty >= L.h) return false;
  const c = L.tiles[ty][tx]; return c === '#' || c === 'B' || L.crateAt[ty * L.w + tx] !== null;
}
const oneWay = (L, tx, ty) => tx >= 0 && tx < L.w && ty >= 0 && ty < L.h && L.tiles[ty][tx] === '=';
const crateAt = (L, tx, ty) => (tx < 0 || tx >= L.w || ty < 0 || ty >= L.h) ? null : L.crateAt[ty * L.w + tx];
const overlap = (a, b, m) => { m = m || 0; return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y; };

function moveX(L, e) {
  e.x += e.vx; const y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 0.01) / T);
  if (e.vx > 0) { const tx = Math.floor((e.x + e.w - 0.01) / T); for (let ty = y0; ty <= y1; ty++) if (solid(L, tx, ty)) { e.x = tx * T - e.w; return true; } }
  else if (e.vx < 0) { const tx = Math.floor(e.x / T); for (let ty = y0; ty <= y1; ty++) if (solid(L, tx, ty)) { e.x = (tx + 1) * T; return true; } }
  return false;
}
function moveY(L, e, drop) {
  const prevB = e.y + e.h; e.y += e.vy; e.onGround = false; e.onOneWay = false;
  const x0 = Math.floor(e.x / T), x1 = Math.floor((e.x + e.w - 0.01) / T);
  if (e.vy >= 0) {
    const ty = Math.floor((e.y + e.h - 0.01) / T); let hit = false, hard = false;
    for (let tx = x0; tx <= x1; tx++) { if (solid(L, tx, ty)) { hit = true; hard = true; } else if (!drop && oneWay(L, tx, ty) && prevB <= ty * T + 0.01) hit = true; }
    if (hit) { e.y = ty * T - e.h; e.vy = 0; e.onGround = true; e.onOneWay = !hard; return true; }
  } else {
    const ty = Math.floor(e.y / T);
    for (let tx = x0; tx <= x1; tx++) if (solid(L, tx, ty)) { e.y = (ty + 1) * T; e.vy = 0; return true; }
  }
  return false;
}

/* ---------- Игра ---------- */
function newGame(char) {
  return { char: char || 'harry', lives: 3, stars: 0, score: 0, level: 0, mode: 'play', modeT: 0, time: 0, in: {}, sfx: [], ents: [], L: null, P: null, boss: null, cam: 0, shake: 0, flash: 0, bump: 0, cp: null, inBoss: false, arenaT: 0, noHurt: false };
}
function mkPlayer(x, y) { return { x, y, w: 10, h: 20, vx: 0, vy: 0, dir: 1, onGround: false, onOneWay: false, carry: null, hide: false, duck: false, inv: 0, hurtT: 0, hp: 3, liftT: 0, throwT: 0, drop: 0, dead: 0, walk: 0, shield: 0, boost: 0, power: 0 }; }
function register(L, c) { const tx = Math.round(c.x / T), ty = Math.round(c.y / T); c.x = tx * T; c.y = ty * T; if (ty >= 0 && ty < L.h && tx >= 0 && tx < L.w) L.crateAt[ty * L.w + tx] = c; }
function unregister(L, c) { const i = L.crateAt.indexOf(c); if (i >= 0) L.crateAt[i] = null; }
function loadMap(G, L, keepHp) {
  G.L = L; G.ents = L.ents0.slice(); for (const e of G.ents) if (e.kind === 'crate' && !e.heavy) register(L, e);
  const old = G.P && keepHp ? G.P : null; G.P = mkPlayer(L.spawn.x, L.spawn.y); if (old) { G.P.hp = old.hp; G.P.shield = old.shield; G.P.boost = old.boost; G.P.power = old.power; } G.cam = camFor(L, L.spawn.x - VIEW / 2); G.cp = { x: L.spawn.x, y: L.spawn.y };
}
function startLevel(G, idx) {
  G.level = idx; const def = D.LEVELS[idx]; seed = 7 + idx * 131;
  const L = parseMap(buildRows(def), def); placeNote(L, NOTE_AT[idx % NOTE_AT.length]);
  loadMap(G, L, false); G.mode = 'play'; G.modeT = 0; G.boss = null; G.inBoss = false; G.def = def; G.note = false;
}
/* Листок из дневника Морока: один на уровень, вместо звезды ближе всего к заданной доле пути (звёзды стоят там, куда можно допрыгнуть). */
const NOTE_AT = [0.6, 0.42, 0.72, 0.33, 0.8, 0.5, 0.66];
function placeNote(L, at) {
  let best = null, bd = 1e9; const want = L.w * T * at;
  for (const e of L.ents0) if (e.kind === 'item' && e.type === 'star' && e.float) { const d = Math.abs(e.x - want); if (d < bd) { bd = d; best = e; } }
  if (best) { best.type = 'note'; best.x -= 1; best.y -= 2; best.w = 10; best.h = 12; L.note = best; }
}
function enterBoss(G) {
  const def = G.def; loadMap(G, parseMap(D.ARENAS[def.arena], def), true);
  G.inBoss = true; G.boss = mkBoss(def.boss); G.mode = 'bossintro'; G.modeT = 0; G.arenaT = 0;
}
const sfx = (G, n) => G.sfx.push(n);
function fx(G, type, x, y, vx, vy, life) { const e = { kind: 'fx', type, x, y, vx: vx || 0, vy: vy || 0, t: 0, life: life || 18, w: 0, h: 0, grav: 0 }; G.ents.push(e); return e; }
function stepFx(G) { for (const e of G.ents) if (e.kind === 'fx' && !e.dead) { e.t++; e.x += e.vx; e.y += e.vy; e.vy += e.grav; if (e.t >= e.life) e.dead = true; } }
function dust(G, x, y, n) { for (let i = 0; i < (n || 2); i++) fx(G, 'dust', x - 4 + (i ? 6 : -6), y - 6, i ? 0.5 : -0.5, -0.15, 15); }
function popup(G, x, y, text) { const p = fx(G, 'pop', x, y, 0, -0.55, 44); p.text = String(text); }
function burst(G, x, y) { for (let i = 0; i < 8; i++) fx(G, ['chip', 'chip2', 'chip', 'chip3'][i % 4], x + 3 + rnd() * 10, y + 3 + rnd() * 10, (rnd() * 2 - 1) * 2, -1 - rnd() * 2.8, 32).grav = 0.2; fx(G, 'pow', x, y, 0, 0, 8); }
function addScore(G, n) { G.score += n; }
function addStar(G) { G.stars++; addScore(G, 50); if (G.stars >= 50) { G.stars -= 50; G.lives++; sfx(G, 'life'); } }

/* ---------- Герой ---------- */
function hurtPlayer(G, fromX) {
  const P = G.P; if (P.inv > 0 || P.dead || G.noHurt) return;
  /* зелье щита: пузырь лопается вместо сердца */
  if (P.shield > 0) { P.shield = 0; P.inv = 70; sfx(G, 'burst'); for (let i = 0; i < 8; i++) fx(G, 'spark', P.x + 1, P.y + 6, Math.cos(i * 0.785) * 1.6, Math.sin(i * 0.785) * 1.6, 14); return; }
  if (P.carry) { burst(G, P.carry.x, P.carry.y); P.carry.dead = true; P.carry = null; }
  P.hp--; P.inv = 110; P.hurtT = 20; fx(G, 'pow', P.x + P.w / 2 - 8, P.y + 2, 0, 0, 8); P.vx = (fromX > P.x + P.w / 2 ? -1 : 1) * 1.5; P.vy = -2.8; P.onGround = false;
  if (P.hp <= 0) killPlayer(G); else sfx(G, 'hurt');
}
function killPlayer(G) {
  const P = G.P; if (P.dead) return; if (P.carry) { P.carry.dead = true; P.carry = null; }
  P.dead = 1; P.hp = 0; P.vy = -4.6; P.vx = 0; G.mode = 'dead'; G.modeT = 0; sfx(G, 'die'); if (G.boss && G.boss.type === 'morok') sfx(G, 'laugh');
}
function respawn(G) {
  G.lives--; if (G.lives < 0) { G.mode = 'gameover'; return; }
  const P = G.P, cp = G.inBoss ? G.L.spawn : G.cp; G.P = mkPlayer(cp.x, cp.y); G.P.inv = 120; G.P.dir = P.dir; G.mode = G.inBoss ? 'boss' : 'play'; G.modeT = 0;
  if (G.inBoss) G.ents = G.ents.filter(e => e.kind !== 'shot');
}
function tryLift(G) {
  const P = G.P, L = G.L; let best = null;
  for (const e of G.ents) if (e.kind === 'crate' && e.heavy && e.state === 'rest' && overlap(P, e, 2)) { best = e; break; }
  if (!best) { const fxp = P.dir > 0 ? P.x + P.w + 2 : P.x - 3, tx = Math.floor(fxp / T); for (const py of [P.y + P.h - 4, P.y + 4]) { const c = crateAt(L, tx, Math.floor(py / T)); if (c) { best = c; break; } } }
  if (!best && P.onGround) { const ty = Math.floor((P.y + P.h + 2) / T); for (const px of [P.x + P.w / 2, P.x + 1, P.x + P.w - 1]) { const c = crateAt(L, Math.floor(px / T), ty); if (c) { best = c; break; } } }
  if (!best) return false;
  if (!best.heavy) unregister(L, best);
  if (best.bonus) { G.ents.push({ kind: 'item', type: best.bonus, x: best.x + 4, y: best.y + 4, w: 8, h: 8, vx: 0, vy: -3.2, float: false, t: 0 }); best.bonus = null; }
  best.state = 'carried'; best.vx = best.vy = 0; P.carry = best; P.liftT = 8; sfx(G, 'lift'); return true;
}
function throwObj(G) {
  const P = G.P, I = G.in, c = P.carry; P.carry = null; P.throwT = 10; c.state = 'thrown'; c.t = 0; c.power = P.power > 0 && !c.heavy;
  c.x = P.x + P.w / 2 - 8; c.y = P.y - 12;
  if (I.up) { c.vx = 0; c.vy = -7; c.grav = true; }
  else if (c.heavy) { c.vx = P.dir * 2.5; c.vy = -3.2; c.grav = true; }
  else { c.vx = P.dir * 4.2; c.vy = 0; c.grav = false; c.x += P.dir * 4; c.y = P.y - 4; }
  sfx(G, 'throw');
}
function updatePlayer(G) {
  const P = G.P, I = G.in, L = G.L;
  if (P.inv > 0) P.inv--; if (P.liftT > 0) P.liftT--; if (P.throwT > 0) P.throwT--; if (P.drop > 0) P.drop--; if (P.shield > 0) P.shield--; if (P.boost > 0) P.boost--; if (P.power > 0) P.power--;
  const heavy = !!(P.carry && P.carry.heavy), stunned = P.hurtT > 0, wasGround = P.onGround, vy0 = P.vy;
  if (stunned) P.hurtT--;
  P.hide = !!(P.carry && !heavy && I.down && P.onGround && !stunned);
  P.duck = !P.carry && !!I.down && P.onGround && !stunned;
  if (!stunned) {
    if (P.hide || P.duck) P.vx = 0;
    else { const d = (I.right ? 1 : 0) - (I.left ? 1 : 0); P.vx = d * (heavy ? 0.85 : P.boost > 0 ? 1.7 : 1.4); if (d) { P.dir = d; P.walk++; } else P.walk = 0; }
    if (I.aP && P.onGround) {
      if (I.down && P.onOneWay) { P.drop = 10; P.onGround = false; }
      else if (!P.hide) { P.vy = heavy ? -3.9 : P.boost > 0 ? -6.1 : -5.1; P.onGround = false; sfx(G, 'jump'); dust(G, P.x + P.w / 2, P.y + P.h, 2); }
    }
    if (!I.a && P.vy < -1.6 && !P.onGround) P.vy = -1.6;
  }
  P.vy = Math.min(P.vy + GRAV, MAXFALL);
  moveX(L, P); moveY(L, P, P.drop > 0);
  if (!wasGround && P.onGround && vy0 > 2.4) { dust(G, P.x + P.w / 2, P.y + P.h, 2); sfx(G, 'land'); }
  if (P.x < 0) P.x = 0; if (P.x > L.w * T - P.w) P.x = L.w * T - P.w;
  if (I.bP && !stunned) { if (P.carry) throwObj(G); else tryLift(G); }
  if (P.carry) { const c = P.carry; c.x = P.x + P.w / 2 - 8; c.y = P.hide ? P.y + P.h - 16 : P.y - c.h + 1 + P.liftT; }
  /* шипы */
  const fy = Math.floor((P.y + P.h - 3) / T);
  for (const px of [P.x + 2, P.x + P.w - 2]) { const tx = Math.floor(px / T); if (tx >= 0 && tx < L.w && fy >= 0 && fy < L.h && L.tiles[fy][tx] === '^') hurtPlayer(G, P.x + P.dir * 8); }
  if (P.y > VH + 24) killPlayer(G);
  /* фонари-сохранения, дверь */
  for (const c of L.checkpoints) if (!c.on && P.x + P.w > c.x + 4) { c.on = true; G.cp = { x: c.x + 3, y: c.y + 32 - 20 }; sfx(G, 'check'); for (let i = 0; i < 6; i++) fx(G, 'spark', c.x + 4, c.y + 4, Math.cos(i) * 1.2, Math.sin(i) * 1.2 - 0.4, 18); popup(G, c.x + 8, c.y - 8, 'СОХРАНЕНО'); }
  if (L.door && !G.inBoss && P.onGround && overlap(P, L.door) && G.mode === 'play') { G.mode = 'door'; G.modeT = 0; sfx(G, 'door'); }
}

/* ---------- Сундуки, предметы, выстрелы ---------- */
function breakCrate(G, c) { c.dead = true; burst(G, c.x, c.y); sfx(G, 'break'); }
function hitEnemy(G, e, dmg, vx) {
  if (e.flash > 0 && e.hp > 0 && e.kind === 'boss') return false;
  e.hp -= dmg; e.flash = 10;
  if (e.hp <= 0) { e.dead = true; const cx = e.x + e.w / 2, cy = e.y + e.h / 2; fx(G, 'pow', cx - 8, cy - 8, 0, 0, 10); for (let i = 0; i < 5; i++) fx(G, 'spark', cx - 4, cy - 4, Math.cos(i * 1.257 + 0.3) * 1.7, Math.sin(i * 1.257 + 0.3) * 1.7, 11);
    if (e.type === 'ghost') fx(G, 'poof', cx - 8, cy - 8, 0, 0, 18); else { const c = fx(G, 'corpse', e.x, e.y, (vx ? sign(vx) : (rnd() < 0.5 ? -1 : 1)) * 1.3, -3.4, 90); c.grav = 0.22; c.etype = e.type; c.dir = e.dir; c.w = e.w; c.h = e.h; }
    popup(G, cx, e.y - 6, ENEMY[e.type].score); addScore(G, ENEMY[e.type].score); sfx(G, 'hit');
    if (rnd() < 0.3) G.ents.push({ kind: 'item', type: 'star', x: e.x + e.w / 2 - 4, y: e.y, w: 8, h: 8, vx: 0, vy: -2.6, float: false, t: 0 }); }
  else { e.white = 6; sfx(G, 'clang'); }
  return true;
}
function hitBoss(G, dmg) {
  const B = G.boss; if (!B || !B.vuln || B.flash > 0 || B.hp <= 0) return false;
  B.hp -= dmg > 1 ? 2 : 1; B.flash = 34; B.white = 7; G.shake = 5; sfx(G, 'bosshit'); addScore(G, 200); popup(G, B.x + B.w / 2, B.y - 4, 200); fx(G, 'pow', B.x + B.w / 2 - 8, B.y + B.h / 2 - 8, 0, 0, 10);
  if (B.type === 'morok' && B.hp > 0) { B.st = 'vanish'; B.st_t = 0; B.vuln = false; }
  if (B.hp <= 0) { G.mode = 'bossdead'; G.modeT = 0; B.vuln = false; G.ents = G.ents.filter(e => e.kind !== 'shot' && e.kind !== 'enemy'); addScore(G, 5000); sfx(G, 'bossdie'); }
  return true;
}
function updateCrate(G, c) {
  const L = G.L, P = G.P;
  if (c.heavy) {
    if (c.state === 'rest') { c.vx = 0; c.vy = Math.min(c.vy + GRAV, MAXFALL); moveY(L, c, false); if (c.y > VH + 40) c.dead = true; }
    else if (c.state === 'thrown') {
      c.vy = Math.min(c.vy + GRAV, 6); if (moveX(L, c)) c.vx = -c.vx * 0.3;
      if (moveY(L, c, false) && c.onGround) { c.state = 'rest'; c.vx = 0; sfx(G, 'thud'); G.shake = 3; }
      damageFrom(G, c, 2, false); if (c.y > VH + 40) c.dead = true;
    }
    return;
  }
  if (c.state === 'rest') { const tx = Math.round(c.x / T), ty = Math.round(c.y / T); if (!solid(L, tx, ty + 1)) { unregister(L, c); c.state = 'fall'; c.vy = 0; } }
  else if (c.state === 'fall') {
    c.vy = Math.min(c.vy + GRAV, MAXFALL); c.y += c.vy;
    const tx = Math.round(c.x / T), ty = Math.floor((c.y + 16) / T);
    if (overlap(c, P) && c.y < P.y) { breakCrate(G, c); return; }
    if (c.y >= 0 && solid(L, tx, ty)) { c.y = (ty - 1) * T; c.vy = 0; c.state = 'rest'; register(L, c); sfx(G, 'thud'); dust(G, c.x + 8, c.y + 16, 2); }
    if (c.y > VH + 40) c.dead = true;
  } else if (c.state === 'thrown') {
    if (c.grav) c.vy = Math.min(c.vy + GRAV, 6);
    c.x += c.vx; c.y += c.vy; c.t++;
    const cx = c.x + 8, cy = c.y + 8;
    if (solid(L, Math.floor(cx / T), Math.floor(cy / T)) && cy > 0) { breakCrate(G, c); return; }
    if (cx < G.cam - 40 || cx > G.cam + VIEW + 40 || c.y > VH + 32 || c.y < -260) { c.dead = true; return; }
    if (c.power && c.t % 3 === 0) fx(G, 'spark', cx - 4 - c.vx, cy - 4 + (c.t % 2 ? 3 : -3), 0, 0, 9);
    if (damageFrom(G, c, c.power ? 2 : 1, !c.power) && (!c.power || c.hitBoss)) breakCrate(G, c);
  }
}
function damageFrom(G, c, dmg, once) {
  let hit = false;
  for (const e of G.ents) if (e.kind === 'enemy' && !e.dead && overlap(c, e)) { if (hitEnemy(G, e, dmg, c.vx)) { hit = true; if (once) return true; } }
  if (G.boss && G.boss.vis && overlap(c, G.boss)) { const B = G.boss; if (hitBoss(G, c.power ? 2 : 1)) { hit = true; c.hitBoss = true; } else if (B.block && B.flash <= 0) { hit = !c.heavy; c.hitBoss = true; if (hit) { sfx(G, 'clang'); fx(G, 'spark', c.x + 4, c.y + 4, 0, 0, 10); } } else if (B.vuln || B.flash > 0) { hit = !c.heavy; c.hitBoss = true; } }
  return hit;
}
function updateItem(G, it) {
  const L = G.L, P = G.P; it.t++;
  if (!it.float) { it.vy = Math.min(it.vy + GRAV, 4); moveY(L, it, false); if (it.y > VH + 20) it.dead = true; }
  if (overlap(P, it) && !P.dead && (it.float || it.t > 12)) {
    it.dead = true; if (it.type === 'star' || it.type === 'heart' || it.type === 'life') fx(G, 'fly', it.x, it.y, 0, 0, 24).icon = it.type;
    if (it.type === 'star') { addStar(G); sfx(G, 'star'); } else if (it.type === 'heart') { P.hp = Math.min(3, P.hp + 1); sfx(G, 'heart'); addScore(G, 100); }
    else if (it.type === 'potS') { P.shield = 1500; sfx(G, 'potion'); addScore(G, 100); popup(G, it.x + 4, it.y - 8, 'ЩИТ'); } else if (it.type === 'potJ') { P.boost = 840; sfx(G, 'potion'); addScore(G, 100); popup(G, it.x + 4, it.y - 8, 'ПРЫЖОК'); }
    else if (it.type === 'note') { G.note = true; sfx(G, 'note'); addScore(G, 300); }
    else if (it.type === 'potF') { P.power = 840; sfx(G, 'potion'); addScore(G, 100); popup(G, it.x + 4, it.y - 8, 'СИЛА'); } else { G.lives++; sfx(G, 'life'); }
    for (const [vx, vy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fx(G, 'spark', it.x, it.y, vx * 0.9, vy * 0.9, 12); G.bump = 12;
  }
}
function shot(G, x, y, vx, vy, o) { const s = Object.assign({ kind: 'shot', x, y, w: 6, h: 6, vx, vy, grav: false, sprite: 'fire', life: 320, t: 0 }, o || {}); G.ents.push(s); return s; }
function updateShot(G, s) {
  const L = G.L; s.t++; if (s.grav) s.vy = Math.min(s.vy + 0.2, 5); s.x += s.vx; s.y += s.vy;
  if (--s.life <= 0 || s.x < G.cam - 24 || s.x > G.cam + VIEW + 24 || s.y > VH + 16 || s.y < -80) { s.dead = true; return; }
  const tx = Math.floor((s.x + s.w / 2) / T), ty = Math.floor((s.y + s.h / 2) / T);
  if (ty >= 0 && ty < L.h && tx >= 0 && tx < L.w && (L.tiles[ty][tx] === '#' || L.tiles[ty][tx] === 'B')) { s.dead = true; fx(G, 'spark', s.x, s.y, 0, 0, 10); }
}

/* ---------- Враги ---------- */
function updateEnemy(G, e) {
  const L = G.L, P = G.P; e.t++; if (e.flash > 0) e.flash--; if (e.white > 0) e.white--;
  const dx = (P.x + P.w / 2) - (e.x + e.w / 2), adx = Math.abs(dx);
  switch (e.type) {
    case 'armor': case 'mini': case 'sprout': {
      e.vx = e.dir * (e.type === 'mini' ? 0.9 : e.type === 'sprout' ? 0.75 : 0.5); e.vy = Math.min(e.vy + GRAV, MAXFALL);
      if (moveX(L, e)) e.dir = -e.dir; moveY(L, e, false);
      if (e.onGround && e.type !== 'mini') { const ax = e.dir > 0 ? e.x + e.w + 1 : e.x - 1, tx = Math.floor(ax / T), ty = Math.floor((e.y + e.h + 1) / T); if (!solid(L, tx, ty) && !oneWay(L, tx, ty)) e.dir = -e.dir; }
      if (e.type === 'mini' && e.t % 50 === 0) e.dir = sign(dx) || 1;
      break; }
    case 'pumpkin': {
      if (!e.on) { e.vx = 0; if (adx < 104 && Math.abs(P.y - e.y) < 64) { e.on = true; e.dir = sign(dx) || -1; } } else e.vx = e.dir * 1.5;
      e.vy = Math.min(e.vy + GRAV, MAXFALL); if (moveX(L, e)) e.dir = -e.dir; moveY(L, e, false); break; }
    case 'toad': {
      e.vy = Math.min(e.vy + GRAV, MAXFALL);
      if (e.onGround) { e.vx = 0; e.dir = sign(dx) || -1; if (++e.wait > 64 && adx < 130) { e.wait = 0; e.vx = e.dir * 1.15; e.vy = -3.9; } }
      if (moveX(L, e)) e.vx = 0; moveY(L, e, false); break; }
    case 'bat': {
      if (!e.on) { if (e.wait > 0) e.wait--; else if (adx < 76 && P.y > e.y) { e.on = true; e.dir = sign(dx) || -1; e.vy = 2.5; } }
      else { e.vy -= 0.06; e.x += e.dir * 1.45; e.y += e.vy; if (e.y <= e.y0) { e.y = e.y0; e.on = false; e.wait = 70; e.vy = 0; } }
      break; }
    case 'book': { e.x += e.dir * 0.8; e.y = e.y0 + Math.sin(e.t / 18) * 16; if (e.x < e.x0 - 72) e.dir = 1; if (e.x > e.x0 + 72) e.dir = -1; break; }
    case 'crow': { e.x += e.dir * 1.1; e.y = e.y0 - 6 + Math.sin(e.t / 12) * 9; if (e.x < e.x0 - 88) e.dir = 1; if (e.x > e.x0 + 88) e.dir = -1; break; }
    case 'ghost': { if (adx < 150) { e.dir = sign(dx) || -1; e.x += sign(dx) * 0.45; e.y += clamp((P.y + 2) - e.y, -0.35, 0.35); } e.y += Math.sin(e.t / 14) * 0.3; break; }
    case 'gargoyle': case 'plant': {
      e.dir = sign(dx) || -1; e.vy = Math.min(e.vy + GRAV, MAXFALL); moveY(L, e, false);
      if (adx < 140 && e.t % 130 === 70) { const ox = e.x + e.w / 2 - 3, oy = e.y + 4, ddx = P.x + P.w / 2 - ox - 3, ddy = P.y + 8 - oy, d = Math.hypot(ddx, ddy) || 1; shot(G, ox, oy, ddx / d * 1.5, ddy / d * 1.5, { sprite: e.type === 'plant' ? 'seed' : 'fire' }); sfx(G, 'shoot'); }
      break; }
    case 'spider': {
      if (e.st === 'hang') { if (e.wait > 0) e.wait--; else if (adx < 22 && P.y > e.y) e.st = 'drop'; }
      else if (e.st === 'drop') { e.y += 3; const ty = Math.floor((e.y + e.h + 1) / T), tx = Math.floor((e.x + e.w / 2) / T); if (solid(L, tx, ty) || oneWay(L, tx, ty) || e.y - e.y0 > 128) { e.st = 'pause'; e.wait = 34; } }
      else if (e.st === 'pause') { if (--e.wait <= 0) e.st = 'climb'; }
      else { e.y -= 1; if (e.y <= e.y0) { e.y = e.y0; e.st = 'hang'; e.wait = 50; } }
      break; }
  }
  if (e.y > VH + 40) e.dead = true;
}

/* ---------- Боссы ---------- */
function mkBoss(type) {
  const B = { kind: 'boss', type, t: 0, st: 'wait', st_t: 0, flash: 0, dir: -1, vx: 0, vy: 0, n: 0, vis: true, vuln: true, x: 0, y: 0, w: 28, h: 26, hp: 6 };
  if (type === 'pumpkin') Object.assign(B, { w: 28, h: 26, x: 204, y: FLOOR - 26, hp: 6 });
  if (type === 'grimoire') Object.assign(B, { w: 30, h: 20, x: 196, y: 60, hp: 6, vx: -1 });
  if (type === 'cauldron') Object.assign(B, { w: 30, h: 26, x: 113, y: FLOOR - 26, hp: 8, vx: 0 });
  if (type === 'spiderq') Object.assign(B, { w: 30, h: 20, x: 190, y: 24, hp: 7 });
  if (type === 'morok') Object.assign(B, { w: 18, h: 28, x: 119, y: 58, hp: 10, vis: false, vuln: false, st: 'hidden', slot: -1 });
  if (type === 'flytrap') Object.assign(B, { w: 28, h: 24, x: 114, y: 76, hp: 8, st: 'sway', vuln: false, open: 0 });
  if (type === 'knight') Object.assign(B, { w: 26, h: 34, x: 206, y: FLOOR - 34, hp: 8, st: 'walk', vuln: false, block: true });
  B.maxhp = B.hp; return B;
}
const MOROK_SLOTS = [[38, 72], [119, 58], [200, 72], [22, FLOOR - 28], [216, FLOOR - 28]];
function updateBoss(G) {
  const B = G.boss, P = G.P; B.t++; if (B.flash > 0) B.flash--; if (B.white > 0) B.white--;
  const pcx = P.x + P.w / 2;
  switch (B.type) {
    case 'pumpkin': {
      const fast = B.hp <= 3;
      if (B.st === 'wait') { if (++B.st_t > (fast ? 24 : 46)) { B.st = 'hop'; B.dir = pcx < B.x + B.w / 2 ? -1 : 1; B.vx = B.dir * (fast ? 1.8 : 1.3); B.vy = -5.3; sfx(G, 'bossjump'); } }
      else { B.vy += GRAV; B.x += B.vx; B.y += B.vy; if (B.x < 4) { B.x = 4; B.vx = -B.vx; } if (B.x > VW - B.w - 4) { B.x = VW - B.w - 4; B.vx = -B.vx; }
        if (B.y >= FLOOR - B.h && B.vy > 0) { B.y = FLOOR - B.h; B.st = 'wait'; B.st_t = 0; B.n++; G.shake = 6; sfx(G, 'thud');
          if (B.n % 3 === 0) for (const vx of [-1.3, 0, 1.3]) shot(G, B.x + B.w / 2 - 3, B.y, vx, -4.2, { grav: true, sprite: 'seed' }); } }
      break; }
    case 'grimoire': {
      const sp = B.hp <= 3 ? 1.5 : 1;
      if (B.st === 'wait') { B.x += sign(B.vx || -1) * sp; if (B.x < 8) B.vx = 1; if (B.x > VW - B.w - 8) B.vx = -1; B.y = 60 + Math.sin(B.t / 20) * 6;
        if (B.t % 55 === 0) { shot(G, B.x + B.w / 2 - 3, B.y + B.h, 0, 1.6, { sprite: 'letter' }); sfx(G, 'shoot'); }
        if (++B.st_t > (B.hp <= 3 ? 120 : 170)) { B.st = 'swoop'; B.st_t = 0; B.sx = B.x; B.tx = clamp(pcx - B.w / 2, 8, VW - B.w - 8); sfx(G, 'bossjump'); } }
      else { const k = ++B.st_t / 90; B.x = B.sx + (B.tx - B.sx) * Math.min(1, k * 1.4); B.y = 60 + Math.sin(Math.PI * Math.min(1, k)) * 104; if (k >= 1) { B.st = 'wait'; B.st_t = 0; B.vx = B.x < VW / 2 ? 1 : -1; } }
      break; }
    case 'cauldron': {
      const mad = B.hp <= 4;
      if (B.t % (mad ? 32 : 46) === 0) { shot(G, B.x + B.w / 2 - 3, B.y - 2, (rnd() * 2 - 1) * 2.2, -4.4 - rnd() * 1.4, { grav: true, sprite: 'bubble' }); sfx(G, 'shoot'); }
      if (B.t % 250 === 120) { for (const d of [-1, 1]) shot(G, B.x + B.w / 2 - 5 + d * 16, FLOOR - 8, d * 1.3, 0, { sprite: 'slime', w: 10, h: 8 }); sfx(G, 'flame'); }
      if (mad) { if (!B.vx) B.vx = 0.4; B.x += B.vx; if (B.x < 40 || B.x > VW - B.w - 40) B.vx = -B.vx; }
      break; }
    case 'spiderq': {
      if (B.st === 'wait') { const tx = clamp(pcx - B.w / 2, 8, VW - B.w - 8); B.x += clamp(tx - B.x, -1.1, 1.1); if (++B.st_t > (B.hp <= 3 ? 90 : 130)) { B.st = 'shake'; B.st_t = 0; } }
      else if (B.st === 'shake') { if (++B.st_t > 24) { B.st = 'drop'; sfx(G, 'bossjump'); } }
      else if (B.st === 'drop') { B.y += 5; if (B.y >= FLOOR - B.h) { B.y = FLOOR - B.h; B.st = 'floor'; B.st_t = 0; G.shake = 5; sfx(G, 'thud'); B.n++;
        if (B.n % 2 === 0 && G.ents.filter(e => e.kind === 'enemy' && !e.dead).length < 3) for (const d of [-1, 1]) { const m = mkEnemy('mini', B.x + B.w / 2 - 5 + d * 18, FLOOR - 16); m.dir = d; G.ents.push(m); } } }
      else if (B.st === 'floor') { if (++B.st_t > 55) B.st = 'climb'; }
      else { B.y -= 1.6; if (B.y <= 24) { B.y = 24; B.st = 'wait'; B.st_t = 0; } }
      break; }
    case 'flytrap': { /* голова на стебле: качается, плюётся семенами, бросается на героя и застревает пастью в земле */
      const p2 = B.hp <= 4; B.st_t++;
      if (B.st === 'sway') { B.vuln = false; B.open = Math.max(0, B.open - 0.12); const tx = clamp(pcx - B.w / 2, 30, VW - B.w - 30), ty = 74 + Math.sin(B.t / 17) * 8; B.x += clamp(tx - B.x, -0.9, 0.9); B.y += clamp(ty - B.y, -1.5, 1.5);
        if (B.st_t > (p2 ? 60 : 90)) { B.st = (B.n++ % 2 === 0) ? 'spit' : 'aim'; B.st_t = 0; if (B.st === 'aim') sfx(G, 'warp'); } }
      else if (B.st === 'spit') { B.vuln = true; B.open = Math.min(1, B.open + 0.2);
        if (B.st_t === 14) { const ox = B.x + B.w / 2 - 3, oy = B.y + B.h - 6; for (const k of (p2 ? [-1, 0, 1] : [-0.5, 0.5])) shot(G, ox, oy, clamp((pcx - ox) / 46, -2.6, 2.6) + k * 0.9, -2.6, { grav: true, sprite: 'seed' }); sfx(G, 'shoot'); }
        if (B.st_t > 46) { B.st = 'sway'; B.st_t = 0; } }
      else if (B.st === 'aim') { B.vuln = false; B.open = Math.min(1, B.open + 0.1); B.tx = clamp(pcx - B.w / 2, 6, VW - B.w - 6); B.ty = clamp(P.y + P.h - B.h, 80, FLOOR - B.h);
        if (B.st_t > (p2 ? 22 : 30)) { B.st = 'lunge'; B.st_t = 0; B.sx = B.x; B.sy = B.y; sfx(G, 'bossjump'); } }
      else if (B.st === 'lunge') { const k = Math.min(1, B.st_t / 12); B.x = B.sx + (B.tx - B.sx) * k; B.y = B.sy + (B.ty - B.sy) * k * k; if (k >= 1) { B.st = 'stuck'; B.st_t = 0; B.open = 0; G.shake = 5; sfx(G, 'thud'); dust(G, B.x + B.w / 2, B.y + B.h, 2); } }
      else if (B.st === 'stuck') { B.vuln = true; B.open = B.st_t < 12 ? 0 : 0.6; if (B.st_t > (p2 ? 66 : 86)) { B.st = 'rise'; B.st_t = 0; B.vuln = false; } }
      else { B.open = Math.max(0, B.open - 0.1); B.y -= 2.2; if (B.y <= 76) { B.st = 'sway'; B.st_t = 0; } }
      break; }
    case 'knight': { /* идёт со щитом (сундуки отскакивают), разбегается, врезается в стену и на время оглушён */
      const p2 = B.hp <= 4; B.st_t++;
      if (B.st === 'walk') { B.block = true; B.vuln = false; B.safe = false; B.dir = pcx < B.x + B.w / 2 ? -1 : 1; B.x = clamp(B.x + B.dir * 0.45, 4, VW - B.w - 4); if (B.st_t > (p2 ? 60 : 90)) { B.st = 'windup'; B.st_t = 0; sfx(G, 'warp'); } }
      else if (B.st === 'windup') { if (B.st_t > (p2 ? 26 : 36)) { B.st = 'charge'; B.st_t = 0; B.vx = B.dir * (p2 ? 3.4 : 2.8); sfx(G, 'bossjump'); } }
      else if (B.st === 'charge') { B.x += B.vx; if (B.st_t % 5 === 0) dust(G, B.x + B.w / 2, FLOOR, 2);
        for (const c of G.ents) if (c.kind === 'crate' && !c.dead && c.state === 'rest' && overlap(B, c)) { unregister(G.L, c); breakCrate(G, c); }
        if (B.x <= 4 || B.x >= VW - B.w - 4) { B.x = clamp(B.x, 4, VW - B.w - 4); B.st = 'stun'; B.st_t = 0; G.shake = 8; sfx(G, 'thud'); sfx(G, 'clang'); B.block = false; B.vuln = true; B.safe = true;
          if (p2) for (let i = 0; i < 2; i++) shot(G, clamp(pcx - 6 + i * 40 + rnd() * 10, 8, VW - 16), -10 - i * 34, 0, 1.5, { grav: true, sprite: 'rock', w: 8, h: 8 }); } }
      else if (B.st === 'stun') { if (B.st_t > (p2 ? 80 : 100)) { B.st = 'walk'; B.st_t = 0; B.vuln = false; B.block = true; B.safe = false; } }
      break; }
    case 'morok': {
      const p2 = B.hp <= 5; B.st_t++;
      if (B.st === 'hidden') { B.vis = false; B.vuln = false; B.wait = p2 ? 34 : 50;
        if (B.next === undefined || B.next === B.slot) { let s; do { s = Math.floor(rnd() * (p2 ? 5 : 3)); } while (s === B.slot); B.next = s; }
        if (B.st_t > B.wait) { const s = B.next; B.slot = s; B.x = MOROK_SLOTS[s][0]; B.y = MOROK_SLOTS[s][1]; B.st = 'appear'; B.st_t = 0; B.dir = B.x < pcx ? 1 : -1; sfx(G, 'warp'); if (B.n % 2 === 1) sfx(G, 'laugh'); } }
      else if (B.st === 'appear') { B.vis = true; if (B.st_t > 24) { B.st = 'cast'; B.st_t = 0; B.vuln = true; B.cast = (B.n++ % 3 === 2) ? 'wave' : 'sparks'; } }
      else if (B.st === 'cast') {
        let done = false;
        if (B.cast === 'sparks') { const n = p2 ? 5 : 3; if (B.st_t % 16 === 1 && B.st_t < n * 16) { const ox = B.x + B.w / 2 - 3, oy = B.y + 6, ddx = pcx - ox - 3, ddy = P.y + 8 - oy, d = Math.hypot(ddx, ddy) || 1; shot(G, ox, oy, ddx / d * 2, ddy / d * 2, { sprite: 'spark' }); sfx(G, 'zap'); } done = B.st_t > n * 16 + 10; }
        else { if (B.st_t === 10) { for (const d of (p2 ? [-1, 1] : [B.x < 128 ? 1 : -1])) shot(G, d > 0 ? 2 : VW - 12, FLOOR - 12, d * 2.1, 0, { sprite: 'flame', w: 10, h: 12 }); sfx(G, 'flame'); } done = B.st_t > 40; }
        if (done) { B.st = 'idle'; B.st_t = 0; }
      }
      else if (B.st === 'idle') { if (B.st_t > (p2 ? 34 : 50)) { B.st = 'vanish'; B.st_t = 0; B.vuln = false; } }
      else if (B.st === 'vanish') { if (B.st_t > 18) { B.st = 'hidden'; B.st_t = 0; } }
      break; }
  }
}

/* ---------- Мир ---------- */
function stepWorld(G) {
  const P = G.P, L = G.L;
  updatePlayer(G);
  const camC = G.cam + VIEW / 2, act = VIEW / 2 + 82;
  for (const e of G.ents) {
    if (e.dead) continue;
    if (e.kind === 'crate') { if (e.state !== 'carried') updateCrate(G, e); }
    else if (e.kind === 'enemy') { if (Math.abs(e.x - camC) < act) updateEnemy(G, e); }
    else if (e.kind === 'item') updateItem(G, e);
    else if (e.kind === 'shot') updateShot(G, e);
    else if (e.kind === 'fx') { e.t++; e.x += e.vx; e.y += e.vy; e.vy += e.grav; if (e.t >= e.life) e.dead = true; }
  }
  if (G.boss && G.mode === 'boss') updateBoss(G);
  /* столкновения героя */
  if (!P.dead) {
    const hb = P.duck ? { x: P.x, y: P.y + 8, w: P.w, h: P.h - 8 } : P;
    const shield = P.hide && P.carry ? { x: P.carry.x, y: P.carry.y - 2, w: 16, h: 18 } : null;
    for (const e of G.ents) {
      if (e.dead) continue;
      if (e.kind === 'enemy') {
        if (shield && overlap(shield, e)) { hitEnemy(G, e, 1, 0); if (P.carry) { breakCrate(G, P.carry); P.carry = null; } P.inv = Math.max(P.inv, 30); }
        else if (overlap(hb, e, -1)) hurtPlayer(G, e.x + e.w / 2);
      } else if (e.kind === 'shot') {
        if (shield && overlap(shield, e)) { e.dead = true; fx(G, 'spark', e.x, e.y, 0, 0, 10); sfx(G, 'clang'); }
        else if (overlap(hb, e, -1)) { hurtPlayer(G, e.x); if (!e.keep) e.dead = true; }
      }
    }
    const B = G.boss;
    if (B && B.vis && B.hp > 0 && G.mode === 'boss' && (B.type !== 'morok' || B.st === 'cast' || B.st === 'idle') && !B.safe && overlap(hb, B, -2)) hurtPlayer(G, B.x + B.w / 2);
  }
  /* сундуки на арене босса */
  if (G.mode === 'boss') {
    G.arenaT++; const n = G.ents.filter(e => e.kind === 'crate' && !e.dead).length;
    if (n < 2 && G.arenaT > 80) { G.arenaT = 0; for (let k = 0; k < 12; k++) { const col = 1 + Math.floor(rnd() * 14), x = col * T; if (Math.abs(x + 8 - (P.x + 5)) < 30 || solid(L, col, 11) || (G.boss && Math.abs(x + 8 - (G.boss.x + G.boss.w / 2)) < 26 && G.boss.y > 120)) continue; const r = rnd(), c = mkCrate(x, -16, r < 0.12 ? 'heart' : r < 0.21 ? ['potS', 'potJ', 'potF'][Math.floor(rnd() * 3)] : null); c.state = 'fall'; G.ents.push(c); break; } }
  }
  if (G.ents.length > 40 || G.time % 30 === 0) G.ents = G.ents.filter(e => !e.dead);
  /* камера */
  const target = camFor(L, P.x + P.w / 2 - VIEW / 2 + P.dir * 16); if (!P.dead) G.cam += (target - G.cam) * 0.14; if (Math.abs(target - G.cam) < 0.3) G.cam = target;
}
const KEYS = ['left', 'right', 'up', 'down', 'a', 'b'];
function tick(G, inp) {
  const I = G.in; for (const k of KEYS) { I[k + 'P'] = !!inp[k] && !I[k]; I[k] = !!inp[k]; }
  G.time++; if (G.shake > 0) G.shake--; if (G.flash > 0) G.flash--; if (G.bump > 0) G.bump--;
  switch (G.mode) {
    case 'play': case 'boss': stepWorld(G); break;
    case 'bossintro': if (++G.modeT > 110) { G.mode = 'boss'; G.modeT = 0; } break;
    case 'dead': { const P = G.P; P.vy = Math.min(P.vy + GRAV, 6); P.y += P.vy; P.dead++; stepFx(G); if (++G.modeT > 100) respawn(G); break; }
    case 'bossdead': { const B = G.boss, P = G.P; if (P.carry) { P.carry.dead = true; P.carry = null; } P.vx = 0; P.vy = Math.min(P.vy + GRAV, MAXFALL); moveY(G.L, P, false);
      if (G.modeT % 8 === 0 && G.modeT < 110) { fx(G, G.modeT % 16 ? 'poof' : 'pow', B.x + rnd() * B.w - 8, B.y + rnd() * B.h - 8, 0, 0, 18); sfx(G, 'boom'); G.shake = 4; if (G.modeT % 24 === 0) G.flash = 3; }
      if (G.modeT === 110) { G.flash = 8; for (let i = 0; i < 10; i++) fx(G, 'spark', B.x + B.w / 2, B.y + B.h / 2, Math.cos(i * 0.63) * 2.2, Math.sin(i * 0.63) * 2.2, 26); popup(G, B.x + B.w / 2, B.y, 5000); }
      stepFx(G);
      if (G.modeT === 110) B.vis = false; if (++G.modeT > 170) { G.mode = 'clear'; G.modeT = 0; } break; }
    case 'door': if (++G.modeT > 40) enterBoss(G); break;
    default: G.modeT++;
  }
}

root.GAME = { setView, get VIEW() { return VIEW; }, T, VW, VH, ROWS, FLOOR, ENEMY, LEVELS: D.LEVELS, newGame, startLevel, enterBoss, tick, solid, oneWay, buildRows, parseMap, mkPlayer, MOROK_SLOTS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
