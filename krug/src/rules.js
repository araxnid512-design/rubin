/* «Круг призыва» — правила боя, без экрана: поле из клеток, маги, призванные существа, заклинания, ход противника.
   Файл работает и в браузере, и в node (tests/sim.js гоняет дуэли без картинки). */
(function (root) {
'use strict';
/* существа: hp — здоровье, atk — удар, def — броня, mv — шагов за ход, rng — дальность удара (1 — вплотную), cost — мана на призыв */
const TYPES = {
  wiz:    { n: 'МАГ', hp: 18, atk: 2, def: 0, mv: 3, rng: 1 },
  wolf:   { n: 'ВОЛК', hp: 6, atk: 3, def: 0, mv: 4, rng: 1, cost: 3, d: 'БЫСТРЫЙ И ДЕШЁВЫЙ' },
  skel:   { n: 'СКЕЛЕТ', hp: 8, atk: 3, def: 1, mv: 3, rng: 1, cost: 4, d: 'КРЕПКИЙ БОЕЦ В БРОНЕ' },
  bat:    { n: 'НЕТОПЫРЬ', hp: 5, atk: 2, def: 0, mv: 5, rng: 1, fly: 1, drain: 1, cost: 4, d: 'ЛЕТАЕТ, ПЬЁТ ЗДОРОВЬЕ' },
  imp:    { n: 'БЕСЁНОК', hp: 4, atk: 3, def: 0, mv: 3, rng: 3, cost: 5, d: 'ПЛЮЁТСЯ ОГНЁМ ИЗДАЛИ' },
  spider: { n: 'ПАУК', hp: 7, atk: 2, def: 0, mv: 3, rng: 1, poison: 3, cost: 5, d: 'УКУС ОТРАВЛЯЕТ НА 3 ХОДА' },
  ghost:  { n: 'ПРИЗРАК', hp: 6, atk: 3, def: 2, mv: 4, rng: 1, fly: 1, phase: 1, cost: 7, d: 'ХОДИТ СКВОЗЬ СТЕНЫ' },
  golem:  { n: 'ГОЛЕМ', hp: 16, atk: 4, def: 2, mv: 2, rng: 1, cost: 8, d: 'МЕДЛЕННАЯ КАМЕННАЯ СТЕНА' },
  fire:   { n: 'ЭЛЕМЕНТАЛЬ', hp: 9, atk: 5, def: 0, mv: 3, rng: 1, pierce: 1, cost: 9, d: 'ОГОНЬ ПРОЖИГАЕТ БРОНЮ' },
  dragon: { n: 'ДРАКОН', hp: 18, atk: 6, def: 1, mv: 4, rng: 2, fly: 1, cost: 14, d: 'ЛЕТАЕТ И ЖЖЁТ ЧЕРЕЗ КЛЕТКУ' },
};
/* заклинания-не-призывы: rng — дальность от мага */
const SPELLS = {
  bolt:   { n: 'ОГНЕННЫЙ ШАР', cost: 4, rng: 4, dmg: 4, kind: 'hit', d: 'УДАР ОГНЁМ НА 4' },
  heal:   { n: 'ЛЕЧЕНИЕ', cost: 3, rng: 3, heal: 6, kind: 'heal', d: 'ВЕРНУТЬ 6 ЗДОРОВЬЯ' },
  shield: { n: 'ЩИТ', cost: 3, rng: 3, kind: 'shield', d: 'БРОНЯ +2 НА 3 ХОДА' },
  blink:  { n: 'ПРЫЖОК', cost: 4, rng: 6, kind: 'blink', d: 'МАГ ПЕРЕНОСИТСЯ' },
  storm:  { n: 'МОЛНИЯ', cost: 7, rng: 5, dmg: 7, kind: 'hit', d: 'УДАР МОЛНИЕЙ НА 7' },
};
const SUMMONS = ['wolf', 'skel', 'bat', 'imp', 'spider', 'ghost', 'golem', 'fire', 'dragon'];
/* книга заклинаний: цена изучения в очках опыта */
const LEARN = { wolf: 0, bolt: 0, skel: 1, bat: 1, heal: 1, shield: 1, imp: 2, spider: 2, blink: 2, ghost: 3, golem: 3, storm: 3, fire: 4, dragon: 5 };
const ORDER = ['wolf', 'skel', 'bat', 'imp', 'spider', 'ghost', 'golem', 'fire', 'dragon', 'bolt', 'heal', 'shield', 'blink', 'storm'];
const CAP = 5, CRYSTAL = 4, SUMMON_RNG = 2;
const info = id => TYPES[id] || SPELLS[id];

/* дуэли: карта — строки; . трава, T дерево, R скала, ~ вода, * кристалл маны, P — вы, E — маг-противник (по порядку из foes) */
const DUELS = [
  { name: 'УЧЕНИК БРАММ', say: 'Я ТОЖЕ ТОЛЬКО УЧУСЬ. НЕ БЕЙ СИЛЬНО!', xp: 2, foes: [{ robe: 'green', hp: 12, mana: 6, regen: 2, spells: ['wolf'] }],
    map: ['...T.....', '.P.....T.', '....R....', '..*...*..', '....T....', '.T.....E.', '.....R...', '..T......', '.........'] },
  { name: 'ВЕДЬМА ОЛЬХА', say: 'МОИ ПАУЧКИ ДАВНО НЕ ЕЛИ МАГОВ.', xp: 2, foes: [{ robe: 'purple', hp: 15, mana: 8, regen: 3, spells: ['spider', 'bat', 'heal'] }],
    map: ['..T....~~..', '.P.....~~T.', '....T......', '.*.....R...', '...R..*..T.', '~~.......~~', '.T..*..R...', '...R.....*.', '......T....', '.T~~.....E.', '..~~....T..'] },
  { name: 'НЕКРОМАНТ МОРР', say: 'КОСТИ НЕ УСТАЮТ. А ТЫ УСТАНЕШЬ.', xp: 3, foes: [{ robe: 'grey', hp: 18, mana: 10, regen: 3, spells: ['skel', 'ghost', 'bolt'] }],
    map: ['.....R.....', '.P..R...T..', '....R.*....', '.T.........', '...*.RRR...', '.....R.....', '...RRR.*...', '.........T.', '....*.R....', '..T...R..E.', '.....R.....'] },
  { name: 'ШАМАН УГР', say: 'ДУХИ ОГНЯ ГОЛОДНЫ. УГР ТОЖЕ.', xp: 3, foes: [{ robe: 'orange', hp: 18, mana: 10, regen: 3, spells: ['imp', 'wolf', 'bolt'] }],
    map: ['...T....~~..', '.P......~~..', '.....T..*...', '..*.......T.', '~~~..RR.....', '~~~..RR..~~~', '.....RR..~~~', '.T.......*..', '...*..T.....', '..~~......E.', '..~~....T...'] },
  { name: 'БЛИЗНЕЦЫ ТИК И ТАК', say: 'НАС ДВОЕ. ЭТО ВДВОЕ БОЛЬШЕ, ЧЕМ ТЫ.', xp: 3, foes: [{ robe: 'cyan', hp: 9, mana: 6, regen: 1, spells: ['bat', 'wolf'] }, { robe: 'pink', hp: 9, mana: 6, regen: 2, spells: ['imp', 'skel'] }],
    map: ['....T...T....', '..........E..', '.T..*........', '......RR...T.', '..~~..RR.*...', '.P~~.........', '..~~..RR.*...', '......RR...T.', '.T..*........', '..........E..', '....T...T....'] },
  { name: 'МАГИСТР ГРАНД', say: 'КАМЕНЬ ТЕРПЕЛИВ. Я ПОДОЖДУ, ПОКА ТЫ ОШИБЁШЬСЯ.', xp: 4, foes: [{ robe: 'stone', hp: 20, mana: 12, regen: 3, spells: ['golem', 'skel', 'shield', 'bolt'] }],
    map: ['..R.....R....', '.P....*...T..', '....R........', '.T.....~~..*.', '...*..R~~....', '......R......', '....~~R..*...', '.*..~~.....T.', '........R....', '..T...*....E.', '....R.....R..'] },
  { name: 'АРХИМАГ ЗЕРОТ', say: 'КРУГ ПРИЗЫВА — МОЙ. ПОКАЖИ, ЧЕМУ НАУЧИЛСЯ.', xp: 0, foes: [{ robe: 'red', hp: 32, mana: 16, regen: 4, spells: ['fire', 'dragon', 'ghost', 'imp', 'storm', 'heal'] }],
    map: ['...T.....T...', '.P.....*.....', '....R......T.', '.*....~~~....', '...T..~~~..*.', '......~~~....', '.*..T.....R..', '......*......', '.T......T....', '....R......E.', '.......T.....'] },
];
const START_XP = 2;

const cheb = (a, b, c, d) => Math.max(Math.abs(a - c), Math.abs(b - d));
const key = (x, y) => x + ',' + y;
function mkRnd(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* новая дуэль: you = { hp, mana, regen, spells } — ваш маг с изученными заклинаниями */
function newBattle(idx, you, seed) { const def = DUELS[idx], B = { idx, w: def.map[0].length, h: def.map.length, tiles: [], units: [], ev: [], turn: 1, side: 0, over: null, rnd: mkRnd(seed || 12345), nid: 1 }; let e = 0;
  for (let y = 0; y < B.h; y++) { B.tiles.push([]); for (let x = 0; x < B.w; x++) { let c = def.map[y][x]; if (c === 'P') { addWiz(B, 0, x, y, you, 'blue', 'ВЫ'); c = '.'; } else if (c === 'E') { const f = def.foes[e++]; addWiz(B, 1, x, y, f, f.robe, def.foes.length > 1 ? def.name.split(' ')[e === 1 ? 1 : 3] : def.name.split(' ').pop()); c = '.'; } B.tiles[y].push(c); } }
  return B; }
function addWiz(B, side, x, y, s, robe, name) { const u = { id: B.nid++, type: 'wiz', side, wiz: true, owner: 0, x, y, hp: s.hp, maxHp: s.hp, mana: Math.ceil(s.mana / 2), maxMana: s.mana, regen: s.regen, spells: s.spells.slice(), mvLeft: TYPES.wiz.mv, acted: false, poison: 0, shield: 0, robe, name }; B.units.push(u); return u; }
const unitAt = (B, x, y) => B.units.find(u => u.x === x && u.y === y) || null;
const byId = (B, id) => B.units.find(u => u.id === id) || null;
const inside = (B, x, y) => x >= 0 && y >= 0 && x < B.w && y < B.h;
/* может ли существо такого вида стоять на клетке (без учёта других существ) */
function ground(B, t, x, y) { if (!inside(B, x, y)) return false; const c = B.tiles[y][x]; if (c === 'T' || c === 'R') return false; if (c === '~') return !!t.fly; return true; }
function passes(B, t, x, y) { if (!inside(B, x, y)) return false; const c = B.tiles[y][x]; if (c === 'T' || c === 'R') return !!t.phase; if (c === '~') return !!t.fly; return true; }
/* куда существо дойдёт за остаток хода: { 'x,y': { d, px, py } }; сквозь своих проходить можно, останавливаться на занятой клетке нельзя */
function reach(B, u, limit) { const t = TYPES[u.type], out = {}, q = [[u.x, u.y, 0]]; out[key(u.x, u.y)] = { d: 0, x: u.x, y: u.y, px: -1, py: -1 }; const max = limit === undefined ? u.mvLeft : limit;
  while (q.length) { const [x, y, d] = q.shift(); if (d >= max) continue; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j, k = key(X, Y); if (out[k] || !passes(B, t, X, Y)) continue; const o = unitAt(B, X, Y); if (o && o.side !== u.side && !t.fly) continue; out[k] = { d: d + 1, x: X, y: Y, px: x, py: y }; q.push([X, Y, d + 1]); } }
  for (const k in out) { const p = out[k]; if (p.d > 0 && (unitAt(B, p.x, p.y) || !ground(B, t, p.x, p.y))) p.stop = false; else p.stop = true; } return out; }
function pathTo(R, x, y) { const p = []; let c = R[key(x, y)]; while (c && c.px >= 0) { p.unshift([c.x, c.y]); c = R[key(c.px, c.py)]; } return p; }
/* прямая видимость: деревья и скалы закрывают */
function los(B, x0, y0, x1, y1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 1; i < n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n), c = B.tiles[y][x]; if (c === 'T' || c === 'R') return false; } return true; }
const canHit = (B, u, fx, fy, v) => { const r = TYPES[u.type].rng, d = cheb(fx, fy, v.x, v.y); return d <= r && (r === 1 || los(B, fx, fy, v.x, v.y)); };
const targets = (B, u) => u.acted || u.fresh ? [] : B.units.filter(v => v.side !== u.side && canHit(B, u, u.x, u.y, v));
function move(B, u, x, y) { if (B.over || u.side !== B.side || u.acted || u.fresh) return false; const R = reach(B, u), p = R[key(x, y)]; if (!p || !p.stop || p.d === 0) return false;
  const path = pathTo(R, x, y); B.ev.push({ t: 'move', id: u.id, path, fx: u.x, fy: u.y }); u.x = x; u.y = y; u.mvLeft -= p.d;
  if (u.wiz && B.tiles[y][x] === '*') { B.tiles[y][x] = '.'; u.mana = Math.min(u.maxMana, u.mana + CRYSTAL); B.ev.push({ t: 'crystal', id: u.id, x, y, mana: u.mana }); } return true; }
function hurt(B, v, dmg, how) { v.hp -= dmg; B.ev.push({ t: 'hit', id: v.id, dmg, hp: Math.max(0, v.hp), how }); if (v.hp <= 0) kill(B, v); }
function kill(B, v) { B.units = B.units.filter(u => u !== v); B.ev.push({ t: 'die', id: v.id });
  if (v.wiz) { for (const s of B.units.filter(u => u.owner === v.id)) { B.units = B.units.filter(u => u !== s); B.ev.push({ t: 'die', id: s.id, fade: true }); }
    const left = side => B.units.some(u => u.wiz && u.side === side); if (!left(0)) { B.over = 'lose'; B.ev.push({ t: 'over', win: false }); } else if (!left(1)) { B.over = 'win'; B.ev.push({ t: 'over', win: true }); } } }
const armor = v => TYPES[v.type].def + (v.shield > 0 ? 2 : 0);
function attack(B, u, v) { if (B.over || u.side !== B.side || u.acted || u.fresh || v.side === u.side || !canHit(B, u, u.x, u.y, v)) return false; const t = TYPES[u.type];
  const dmg = Math.max(1, t.atk - (t.pierce ? 0 : armor(v)) + Math.floor(B.rnd() * 3) - 1); u.acted = true; u.mvLeft = 0; B.ev.push({ t: 'atk', id: u.id, tid: v.id, x: v.x, y: v.y, far: t.rng > 1, kind: u.type });
  hurt(B, v, dmg); if (t.drain && u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + t.drain); B.ev.push({ t: 'heal', id: u.id, amt: t.drain, hp: u.hp }); } if (t.poison && v.hp > 0) { v.poison = t.poison; B.ev.push({ t: 'buff', id: v.id, kind: 'poison' }); } return true; }
/* куда можно направить заклинание: список клеток */
function castTargets(B, w, id) { const out = []; if (B.over || !w.wiz || w.side !== B.side || w.acted || !w.spells.includes(id)) return out; const s = info(id); if (w.mana < s.cost) return out;
  if (TYPES[id]) { if (B.units.filter(u => u.owner === w.id).length >= CAP) return out; for (let y = w.y - SUMMON_RNG; y <= w.y + SUMMON_RNG; y++) for (let x = w.x - SUMMON_RNG; x <= w.x + SUMMON_RNG; x++) if (ground(B, TYPES[id], x, y) && !unitAt(B, x, y)) out.push([x, y]); return out; }
  for (let y = w.y - s.rng; y <= w.y + s.rng; y++) for (let x = w.x - s.rng; x <= w.x + s.rng; x++) { if (!inside(B, x, y)) continue; const v = unitAt(B, x, y);
    if (s.kind === 'hit') { if (v && v.side !== w.side && los(B, w.x, w.y, x, y)) out.push([x, y]); } else if (s.kind === 'heal') { if (v && v.side === w.side && v.hp < v.maxHp) out.push([x, y]); } else if (s.kind === 'shield') { if (v && v.side === w.side && v.shield <= 0) out.push([x, y]); } else if (s.kind === 'blink') { if (!v && ground(B, TYPES.wiz, x, y)) out.push([x, y]); } } return out; }
function cast(B, w, id, x, y) { if (!castTargets(B, w, id).some(p => p[0] === x && p[1] === y)) return false; const s = info(id); w.mana -= s.cost; w.acted = true; w.mvLeft = 0; B.ev.push({ t: 'cast', id: w.id, spell: id, x, y, mana: w.mana });
  if (TYPES[id]) { const t = TYPES[id], u = { id: B.nid++, type: id, side: w.side, wiz: false, owner: w.id, x, y, hp: t.hp, maxHp: t.hp, mvLeft: 0, acted: false, fresh: true, poison: 0, shield: 0, name: t.n }; B.units.push(u); B.ev.push({ t: 'summon', id: u.id, type: id, side: u.side, x, y, hp: u.hp }); return true; }
  const v = unitAt(B, x, y); if (s.kind === 'hit') hurt(B, v, s.dmg + Math.floor(B.rnd() * 3) - 1, id); else if (s.kind === 'heal') { v.hp = Math.min(v.maxHp, v.hp + s.heal); v.poison = 0; B.ev.push({ t: 'heal', id: v.id, amt: s.heal, hp: v.hp }); } else if (s.kind === 'shield') { v.shield = 3; B.ev.push({ t: 'buff', id: v.id, kind: 'shield' }); }
  else if (s.kind === 'blink') { B.ev.push({ t: 'blink', id: w.id, fx: w.x, fy: w.y, x, y }); w.x = x; w.y = y; if (B.tiles[y][x] === '*') { B.tiles[y][x] = '.'; w.mana = Math.min(w.maxMana, w.mana + CRYSTAL); B.ev.push({ t: 'crystal', id: w.id, x, y, mana: w.mana }); } } return true; }
/* конец хода стороны: ход переходит, у новой стороны капает мана, действует яд, слабеют щиты */
function endTurn(B) { if (B.over) return; B.side = 1 - B.side; if (B.side === 0) B.turn++; B.ev.push({ t: 'turn', side: B.side, turn: B.turn });
  for (const u of B.units.filter(u => u.side === B.side)) { u.mvLeft = TYPES[u.type].mv; u.acted = false; u.fresh = false; if (u.shield > 0) u.shield--; if (u.wiz) { u.mana = Math.min(u.maxMana, u.mana + u.regen); B.ev.push({ t: 'mana', id: u.id, mana: u.mana }); } }
  for (const u of B.units.filter(u => u.side === B.side && u.poison > 0)) { if (B.over) break; u.poison--; hurt(B, u, 1, 'poison'); } }

/* ---------- ход противника (он же — «бот» за игрока в проверках) ---------- */
function field(B, t, tx, ty) { const D = {}, q = [[tx, ty, 0]]; D[key(tx, ty)] = 0; while (q.length) { const [x, y, d] = q.shift(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j, k = key(X, Y); if (D[k] !== undefined || !passes(B, t, X, Y)) continue; D[k] = d + 1; q.push([X, Y, d + 1]); } } return D; }
function aiCreature(B, u) { const t = TYPES[u.type], foes = B.units.filter(v => v.side !== u.side); if (!foes.length || u.fresh) return; const R = reach(B, u); let best = null;
  for (const k in R) { const p = R[k]; if (!p.stop) continue; for (const f of foes) { if (!canHit(B, u, p.x, p.y, f)) continue; const est = Math.max(1, t.atk - (t.pierce ? 0 : armor(f)));
      let sc = (f.wiz ? 60 : 0) + (est >= f.hp ? 40 : 0) + est * 3 - f.hp * 0.5 - p.d * 0.2; if (t.rng > 1) sc += Math.min(4, Math.min(...foes.map(v => cheb(p.x, p.y, v.x, v.y)))) * 2; if (!best || sc > best.sc) best = { sc, p, f }; } }
  if (best) { if (best.p.d > 0) move(B, u, best.p.x, best.p.y); attack(B, u, best.f); return; }
  const goal = foes.filter(f => f.wiz).sort((a, b) => cheb(u.x, u.y, a.x, a.y) - cheb(u.x, u.y, b.x, b.y))[0] || foes[0], D = field(B, t, goal.x, goal.y); let to = null;
  for (const k in R) { const p = R[k]; if (!p.stop || D[k] === undefined) continue; if (!to || D[k] < to.v || (D[k] === to.v && p.d < to.p.d)) to = { v: D[k], p }; }
  if (to && to.p.d > 0) move(B, u, to.p.x, to.p.y); }
function aiWizard(B, w) { const foes = () => B.units.filter(v => v.side !== w.side); if (!foes().length) return; const R = reach(B, w), hits = w.spells.filter(s => SPELLS[s] && SPELLS[s].kind === 'hit' && SPELLS[s].cost <= w.mana).sort((a, b) => SPELLS[b].dmg - SPELLS[a].dmg);
  const crystals = []; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.tiles[y][x] === '*') crystals.push([x, y]); const fw = foes().filter(f => f.wiz);
  /* куда встать: подальше от врагов, поближе к кристаллу, и чтобы достать огнём до чужого мага */
  let best = null; for (const k in R) { const p = R[k]; if (!p.stop) continue; const near = Math.min(...foes().map(f => cheb(p.x, p.y, f.x, f.y) - (TYPES[f.type].rng > 1 ? 0 : 0))); let sc = Math.min(near, 5) * 3 - p.d * 0.1 + B.rnd() * 0.5;
    if (B.tiles[p.y][p.x] === '*' && w.mana < w.maxMana) sc += 7; else if (crystals.length && w.mana < w.maxMana) sc -= Math.min(...crystals.map(c => cheb(p.x, p.y, c[0], c[1]))) * 0.5;
    if (hits.length && fw.some(f => cheb(p.x, p.y, f.x, f.y) <= SPELLS[hits[0]].rng && los(B, p.x, p.y, f.x, f.y))) sc += 6; if (near <= 1) sc -= 6; if (!best || sc > best.sc) best = { sc, p }; }
  if (best && best.p.d > 0) move(B, w, best.p.x, best.p.y); if (B.over) return;
  const tryHit = wizOnly => { for (const s of hits) { const T = castTargets(B, w, s).map(p => unitAt(B, p[0], p[1])).filter(v => v && (!wizOnly || v.wiz || v.hp <= SPELLS[s].dmg - 1)); if (!T.length) continue; T.sort((a, b) => (b.wiz ? 100 : 0) - (a.wiz ? 100 : 0) + a.hp - b.hp); return cast(B, w, s, T[0].x, T[0].y); } return false; };
  if (w.spells.includes('heal') && w.hp <= w.maxHp * 0.45 && castTargets(B, w, 'heal').some(p => p[0] === w.x && p[1] === w.y)) { cast(B, w, 'heal', w.x, w.y); return; }
  if (tryHit(true)) return;
  const own = B.units.filter(u => u.owner === w.id).length, sum = w.spells.filter(s => TYPES[s] && TYPES[s].cost <= w.mana).sort((a, b) => TYPES[b].cost - TYPES[a].cost);
  if (sum.length && own < CAP) { const pick = sum[B.rnd() < 0.3 && sum.length > 1 ? 1 : 0], best2 = w.spells.filter(s => TYPES[s]).sort((a, b) => TYPES[b].cost - TYPES[a].cost)[0];
    /* копит ману на существо посильнее, если под рукой уже есть защитники */
    if (!(own >= 2 && TYPES[best2].cost > w.mana && TYPES[best2].cost <= w.maxMana && TYPES[pick].cost < TYPES[best2].cost * 0.6 && B.rnd() < 0.6)) { const T = castTargets(B, w, pick), g = fw[0] || foes()[0]; if (T.length) { T.sort((a, b) => cheb(a[0], a[1], g.x, g.y) - cheb(b[0], b[1], g.x, g.y)); if (cast(B, w, pick, T[0][0], T[0][1])) return; } } }
  if (tryHit(false)) return;
  if (w.spells.includes('shield') && w.mana >= SPELLS.shield.cost + 2) { const T = castTargets(B, w, 'shield').map(p => unitAt(B, p[0], p[1])).filter(v => Math.min(...foes().map(f => cheb(v.x, v.y, f.x, f.y))) <= 3); if (T.length) { T.sort((a, b) => (b.wiz ? 1 : 0) - (a.wiz ? 1 : 0)); cast(B, w, 'shield', T[0].x, T[0].y); return; } }
  if (w.spells.includes('heal') && w.mana >= SPELLS.heal.cost + 3) { const T = castTargets(B, w, 'heal').map(p => unitAt(B, p[0], p[1])).filter(v => v.maxHp - v.hp >= 5); if (T.length) { cast(B, w, 'heal', T[0].x, T[0].y); return; } }
  const adj = targets(B, w); if (adj.length) attack(B, w, adj.sort((a, b) => a.hp - b.hp)[0]); }
function aiTurn(B, side) { for (const w of B.units.filter(u => u.side === side && u.wiz)) { if (B.over) return; if (byId(B, w.id)) aiWizard(B, w); }
  const mine = B.units.filter(u => u.side === side && !u.wiz).sort((a, b) => TYPES[a.type].rng - TYPES[b.type].rng); for (const u of mine) { if (B.over) return; if (byId(B, u.id)) aiCreature(B, u); } }

root.RULES = { TYPES, SPELLS, SUMMONS, LEARN, ORDER, DUELS, START_XP, CAP, CRYSTAL, info, newBattle, unitAt, byId, reach, pathTo, los, targets, canHit, move, attack, castTargets, cast, endTurn, aiTurn, cheb, key, ground };
})(typeof globalThis !== 'undefined' ? globalThis : window);
