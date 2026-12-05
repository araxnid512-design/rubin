/* «Круг призыва» — правила боя, без экрана: поле из клеток, маги, призванные существа, заклинания, ход противника.
   Файл работает и в браузере, и в node (tests/sim.js гоняет дуэли без картинки). */
(function (root) {
'use strict';
/* стихии: у каждой четыре существа и три заклинания (по порядку изучения), и одна стихия, против которой она сильнее (+1 к урону) */
const ELEMENTS = {
  fire:  { n: 'ОГОНЬ', items: ['imp', 'bolt', 'fire', 'blast', 'salam', 'dragon', 'meteor'], beats: 'earth', robe: 'orange', col: '#ff8a30' },
  water: { n: 'ВОДА', items: ['crab', 'ice', 'nymph', 'heal', 'troll', 'serpent', 'hail'], beats: 'fire', robe: 'blue', col: '#58a8ff' },
  earth: { n: 'ЗЕМЛЯ', items: ['wolf', 'thorns', 'spider', 'shield', 'treant', 'golem', 'quake'], beats: 'air', robe: 'green', col: '#78d048' },
  air:   { n: 'ВОЗДУХ', items: ['eagle', 'spark', 'djinn', 'storm', 'griffin', 'roc', 'chain'], beats: 'water', robe: 'cyan', col: '#b8f0ff' },
  dark:  { n: 'ТЬМА', items: ['skel', 'drain', 'bat', 'plague', 'vamp', 'ghost', 'curse'], beats: null, robe: 'purple', col: '#b888ff' },
};
const ELS = ['fire', 'water', 'earth', 'air', 'dark'];
/* существа: hp — здоровье, atk — удар, def — броня, mv — шагов за ход, rng — дальность удара (1 — вплотную), cost — мана на призыв,
   fly — летает, swim — ходит по воде, phase — проходит сквозь деревья и скалы, wood — сквозь деревья, lava — ходит по лаве,
   burn — поджигает (урон ещё столько ходов), regen — заживляет раны каждый ход */
const TYPES = {
  wiz:     { n: 'МАГ', hp: 18, atk: 2, def: 0, mv: 3, rng: 1 },
  imp:     { el: 'fire', n: 'БЕСЁНОК', hp: 5, atk: 3, def: 0, mv: 3, rng: 3, cost: 4, d: 'ПЛЮЁТСЯ ОГНЁМ ИЗДАЛИ' },
  fire:    { el: 'fire', n: 'ЭЛЕМЕНТАЛЬ', hp: 9, atk: 5, def: 0, mv: 3, rng: 1, pierce: 1, cost: 8, d: 'ОГОНЬ ПРОЖИГАЕТ БРОНЮ' },
  salam:   { el: 'fire', n: 'САЛАМАНДРА', hp: 10, atk: 4, def: 1, mv: 3, rng: 1, burn: 2, lava: 1, cost: 7, d: 'ПОДЖИГАЕТ. ХОДИТ ПО ЛАВЕ' },
  dragon:  { el: 'fire', n: 'ДРАКОН', hp: 18, atk: 6, def: 1, mv: 4, rng: 2, fly: 1, cost: 12, d: 'ЛЕТАЕТ И ЖЖЁТ ЧЕРЕЗ КЛЕТКУ' },
  crab:    { el: 'water', n: 'КРАБ', hp: 8, atk: 3, def: 1, mv: 3, rng: 1, swim: 1, cost: 4, d: 'ПАНЦИРЬ. ХОДИТ ПО ВОДЕ' },
  nymph:   { el: 'water', n: 'ДУХ ВОДЫ', hp: 6, atk: 3, def: 0, mv: 3, rng: 3, swim: 1, cost: 6, d: 'БЬЁТ СТРУЁЙ ИЗДАЛИ' },
  troll:   { el: 'water', n: 'ЛЕДЯНОЙ ТРОЛЛЬ', hp: 13, atk: 3, def: 1, mv: 3, rng: 1, regen: 2, cost: 8, d: 'ЗАЖИВЛЯЕТ 2 РАНЫ ЗА ХОД' },
  serpent: { el: 'water', n: 'МОРСКОЙ ЗМЕЙ', hp: 15, atk: 5, def: 1, mv: 4, rng: 1, swim: 1, cost: 10, d: 'СИЛЁН. ПЛАВАЕТ' },
  wolf:    { el: 'earth', n: 'ВОЛК', hp: 6, atk: 3, def: 0, mv: 4, rng: 1, cost: 3, d: 'БЫСТРЫЙ И ДЕШЁВЫЙ' },
  spider:  { el: 'earth', n: 'ПАУК', hp: 7, atk: 3, def: 0, mv: 3, rng: 1, poison: 3, cost: 5, d: 'УКУС ОТРАВЛЯЕТ НА 3 ХОДА' },
  treant:  { el: 'earth', n: 'ДРЕВЕНЬ', hp: 18, atk: 4, def: 1, mv: 2, rng: 1, wood: 1, cost: 7, d: 'МЕДЛЕННЫЙ. ХОДИТ СКВОЗЬ ЛЕС' },
  golem:   { el: 'earth', n: 'ГОЛЕМ', hp: 16, atk: 5, def: 2, mv: 3, rng: 1, cost: 8, d: 'КАМЕННАЯ СТЕНА С КУЛАКАМИ' },
  eagle:   { el: 'air', n: 'ОРЁЛ', hp: 5, atk: 3, def: 0, mv: 6, rng: 1, fly: 1, cost: 4, d: 'САМЫЙ БЫСТРЫЙ ЛЕТУН' },
  djinn:   { el: 'air', n: 'ДЖИНН', hp: 8, atk: 4, def: 0, mv: 4, rng: 2, fly: 1, cost: 8, d: 'ЛЕТАЕТ, БЬЁТ ВИХРЕМ' },
  griffin: { el: 'air', n: 'ГРИФОН', hp: 12, atk: 5, def: 1, mv: 5, rng: 1, fly: 1, cost: 9, d: 'ЛЕТАЕТ. КРЕПКИЙ БОЕЦ' },
  roc:     { el: 'air', n: 'ГРОЗОВАЯ ПТИЦА', hp: 14, atk: 6, def: 0, mv: 5, rng: 1, fly: 1, cost: 11, d: 'ОГРОМНАЯ И СТРЕМИТЕЛЬНАЯ' },
  skel:    { el: 'dark', n: 'СКЕЛЕТ', hp: 8, atk: 3, def: 1, mv: 3, rng: 1, cost: 4, d: 'КРЕПКИЙ БОЕЦ В БРОНЕ' },
  bat:     { el: 'dark', n: 'НЕТОПЫРЬ', hp: 5, atk: 2, def: 0, mv: 5, rng: 1, fly: 1, drain: 1, cost: 4, d: 'ЛЕТАЕТ, ПЬЁТ ЗДОРОВЬЕ' },
  vamp:    { el: 'dark', n: 'ВАМПИР', hp: 11, atk: 4, def: 1, mv: 4, rng: 1, drain: 2, cost: 8, d: 'КАЖДЫЙ УДАР ЛЕЧИТ ЕГО НА 2' },
  ghost:   { el: 'dark', n: 'ПРИЗРАК', hp: 7, atk: 4, def: 2, mv: 4, rng: 1, fly: 1, phase: 1, cost: 8, d: 'ХОДИТ СКВОЗЬ СТЕНЫ' },
};
/* заклинания-не-призывы: rng — дальность от мага; у ударных: area — задевает врагов вокруг цели (на столько клеток), poison — яд, freeze — цель пропускает ход,
   leech — маг лечится, chain — молния перескакивает ещё на столько врагов, weak — удар цели слабее на 2 столько ходов */
const SPELLS = {
  bolt:   { el: 'fire', n: 'ОГНЕННЫЙ ШАР', cost: 4, rng: 4, dmg: 4, kind: 'hit', d: 'УДАР ОГНЁМ НА 4' },
  meteor: { el: 'fire', n: 'МЕТЕОР', cost: 10, rng: 6, dmg: 6, area: 1, kind: 'hit', d: 'КАМЕНЬ С НЕБА: 6, СОСЕДЯМ 5' },
  blast:  { el: 'fire', n: 'ВЗРЫВ', cost: 7, rng: 4, dmg: 4, area: 1, kind: 'hit', d: 'УДАР 4 ПО ЦЕЛИ И СОСЕДЯМ' },
  ice:    { el: 'water', n: 'ЛЁД', cost: 5, rng: 4, dmg: 2, freeze: 1, kind: 'hit', d: 'УДАР 2. ЦЕЛЬ ПРОПУСТИТ ХОД' },
  hail:   { el: 'water', n: 'ГРАД', cost: 8, rng: 4, dmg: 2, area: 1, freeze: 1, kind: 'hit', d: 'УДАР 2, ЗАМОРОЗКА ЦЕЛИ И СОСЕДЕЙ' },
  heal:   { el: 'water', n: 'ЛЕЧЕНИЕ', cost: 3, rng: 3, heal: 6, kind: 'heal', d: 'ВЕРНУТЬ 6 ЗДОРОВЬЯ' },
  thorns: { el: 'earth', n: 'ШИПЫ', cost: 4, rng: 4, dmg: 2, poison: 3, kind: 'hit', d: 'УДАР 2 И ЯД НА 3 ХОДА' },
  quake:  { el: 'earth', n: 'ЗЕМЛЕТРЯСЕНИЕ', cost: 8, rng: 4, dmg: 3, area: 2, kind: 'hit', d: 'УДАР 3 ВСЕМ ВРАГАМ НА 2 КЛЕТКИ ВОКРУГ' },
  shield: { el: 'earth', n: 'КАМЕННАЯ КОЖА', cost: 3, rng: 3, kind: 'shield', d: 'БРОНЯ +2 НА 3 ХОДА' },
  spark:  { el: 'air', n: 'ИСКРА', cost: 3, rng: 5, dmg: 3, kind: 'hit', d: 'ДАЛЬНИЙ УДАР НА 3' },
  storm:  { el: 'air', n: 'МОЛНИЯ', cost: 7, rng: 5, dmg: 7, kind: 'hit', d: 'УДАР МОЛНИЕЙ НА 7' },
  chain:  { el: 'air', n: 'ЦЕПНАЯ МОЛНИЯ', cost: 8, rng: 5, dmg: 4, chain: 2, kind: 'hit', d: 'УДАР 4 И ЕЩЁ ДВОИМ РЯДОМ' },
  curse:  { el: 'dark', n: 'ПОРЧА', cost: 4, rng: 5, dmg: 2, weak: 3, kind: 'hit', d: 'УДАР 2. ЦЕЛЬ БЬЁТ СЛАБЕЕ 3 ХОДА' },
  drain:  { el: 'dark', n: 'КРАЖА ЖИЗНИ', cost: 5, rng: 4, dmg: 3, leech: 3, kind: 'hit', d: 'УДАР 3, МАГУ +3 ЗДОРОВЬЯ' },
  plague: { el: 'dark', n: 'ЧУМА', cost: 6, rng: 4, dmg: 1, area: 1, poison: 3, kind: 'hit', d: 'ЯД ЦЕЛИ И ЕЁ СОСЕДЯМ' },
  blink:  { n: 'ПРЫЖОК', cost: 4, rng: 6, kind: 'blink', d: 'МАГ ПЕРЕНОСИТСЯ' },
};
const SUMMONS = Object.keys(TYPES).filter(k => k !== 'wiz');
const ORDER = ELS.flatMap(e => ELEMENTS[e].items).concat(['blink']);
const CAP = 5, CRYSTAL = 4, SUMMON_RNG = 2, EL_BONUS = 1;
const info = id => TYPES[id] || SPELLS[id];
const elOfSpell = id => (info(id) || {}).el || null;
/* цена изучения в очках опыта: своя стихия дешевле; чужую можно учить, победив её мага */
function learnCost(id, myEl) { if (id === 'blink') return 2; const el = elOfSpell(id), i = ELEMENTS[el].items.indexOf(id); return [0, 0, 2, 2, 3, 4, 4][i] + (el === myEl ? 0 : 1); }
const elOf = u => u.wiz ? u.el : TYPES[u.type].el;
/* стихия сильнее только против существ; сами маги выше этого */
const elBonus = (el, v) => (!v.wiz && el && ELEMENTS[el].beats && ELEMENTS[el].beats === elOf(v) ? EL_BONUS : 0);

/* дуэли: size — сторона поля, biome — локация, liq — чем залиты низины ('~' вода — по ней плавают, '^' лава или пропасть — только летать),
   cr — сколько кристаллов, p и at — где стоят маги (доли стороны поля). Саму карту строит genMap — всегда одну и ту же для дуэли. */
const DUELS = [
  { name: 'УЧЕНИК БРАММ', say: 'Я ТОЖЕ ТОЛЬКО УЧУСЬ. НЕ БЕЙ СИЛЬНО!', xp: 2, size: 10, biome: 'forest', seed: 11, cr: 4, p: [0.15, 0.15], foes: [{ n: 'БРАММ', el: 'earth', robe: 'green', hp: 12, mana: 5, regen: 1, spells: ['wolf'], at: [0.8, 0.6] }] },
  { name: 'ВЕДЬМА ОЛЬХА', say: 'НА МОЁМ БОЛОТЕ МАГИ НЕ ЗАДЕРЖИВАЮТСЯ.', xp: 2, size: 13, biome: 'swamp', seed: 23, cr: 6, p: [0.15, 0.15], foes: [{ n: 'ОЛЬХА', el: 'dark', robe: 'purple', hp: 14, mana: 7, regen: 2, spells: ['bat', 'skel', 'drain'], at: [0.82, 0.8] }] },
  { name: 'ШАМАН УГР', say: 'ДУХИ ОГНЯ ГОЛОДНЫ. УГР ТОЖЕ.', xp: 3, size: 16, biome: 'desert', seed: 31, cr: 8, p: [0.25, 0.25], foes: [{ n: 'УГР', el: 'fire', robe: 'red', hp: 18, mana: 10, regen: 3, spells: ['imp', 'bolt', 'fire'], at: [0.72, 0.72] }] },
  { name: 'ОТШЕЛЬНИК МОХ', say: 'ГРИБНИЦА ПОМНИТ ВСЕХ, КТО СЮДА ВХОДИЛ. НЕМНОГИЕ ВЫШЛИ.', xp: 3, size: 16, biome: 'shroom', seed: 37, cr: 8, p: [0.2, 0.25], foes: [{ n: 'МОХ', el: 'earth', robe: 'stone', hp: 20, mana: 10, regen: 3, spells: ['wolf', 'spider', 'thorns', 'treant'], at: [0.75, 0.72] }] },
  { name: 'ХОЗЯЙКА ЛЬДА ИНЕЯ', say: 'ЗАМРИ. ТАК ТЫ МНЕ НРАВИШЬСЯ БОЛЬШЕ.', xp: 3, size: 18, biome: 'snow', seed: 47, cr: 10, p: [0.25, 0.3], foes: [{ n: 'ИНЕЯ', el: 'water', robe: 'ice', hp: 16, mana: 8, regen: 3, spells: ['crab', 'ice', 'troll', 'heal'], at: [0.7, 0.7] }] },
  { name: 'ПОВЕЛИТЕЛЬ ВЕТРОВ ЗЕФИР', say: 'ТЫ ХОДИШЬ ПО ЗЕМЛЕ. КАК ЭТО СКУЧНО.', xp: 3, size: 20, biome: 'sky', liq: '^', seed: 53, cr: 12, p: [0.28, 0.3], foes: [{ n: 'ЗЕФИР', el: 'air', robe: 'pink', hp: 21, mana: 10, regen: 3, spells: ['eagle', 'spark', 'djinn', 'storm', 'griffin'], at: [0.72, 0.7] }] },
  { name: 'ГРАФИНЯ НОКТА', say: 'КАКАЯ ГОРЯЧАЯ КРОВЬ. ОСТАНЬСЯ НА УЖИН.', xp: 3, size: 20, biome: 'shroom', seed: 59, cr: 12, p: [0.25, 0.28], foes: [{ n: 'НОКТА', el: 'dark', robe: 'grey', hp: 19, mana: 12, regen: 3, spells: ['bat', 'skel', 'curse', 'vamp', 'plague'], at: [0.72, 0.72] }] },
  { name: 'ВЛАДЫКА ПЛАМЕНИ ИГНАР', say: 'ЛАВА НЕ СПРАШИВАЕТ, ЧЬЯ ЗДЕСЬ ЗЕМЛЯ.', xp: 4, size: 22, biome: 'volcano', liq: '^', seed: 61, cr: 14, p: [0.25, 0.3], foes: [{ n: 'ИГНАР', el: 'fire', robe: 'red', hp: 16, mana: 10, regen: 3, spells: ['imp', 'salam', 'bolt', 'blast'], at: [0.72, 0.7] }] },
  { name: 'БЛИЗНЕЦЫ ТИК И ТАК', say: 'НАС ДВОЕ. ЭТО ВДВОЕ БОЛЬШЕ, ЧЕМ ТЫ.', xp: 4, size: 24, biome: 'forest', seed: 67, cr: 16, p: [0.5, 0.74], foes: [{ n: 'ТИК', el: 'air', robe: 'cyan', hp: 9, mana: 6, regen: 1, spells: ['eagle', 'spark'], at: [0.27, 0.36] }, { n: 'ТАК', el: 'fire', robe: 'orange', hp: 9, mana: 6, regen: 2, spells: ['imp', 'bolt'], at: [0.73, 0.36] }] },
  { name: 'СЁСТРЫ ВЬЮГА И СТУЖА', say: 'МЫ ПРИНОСИМ ЗИМУ. ОНА НАДОЛГО.', xp: 4, size: 26, biome: 'snow', seed: 79, cr: 18, p: [0.5, 0.75], foes: [{ n: 'ВЬЮГА', el: 'air', robe: 'pink', hp: 12, mana: 9, regen: 3, spells: ['eagle', 'griffin', 'spark'], at: [0.28, 0.35] }, { n: 'СТУЖА', el: 'water', robe: 'ice', hp: 9, mana: 8, regen: 1, spells: ['crab', 'troll', 'ice'], at: [0.72, 0.35] }] },
  { name: 'МАГИСТРЫ ГРАНД И МОРР', say: 'КАМЕНЬ ТЕРПЕЛИВ. КОСТИ НЕ УСТАЮТ. А ТЫ?', xp: 4, size: 28, biome: 'volcano', liq: '^', seed: 71, cr: 22, p: [0.5, 0.74], foes: [{ n: 'ГРАНД', el: 'earth', robe: 'stone', hp: 12, mana: 10, regen: 2, spells: ['golem', 'spider', 'shield', 'thorns'], at: [0.3, 0.4] }, { n: 'МОРР', el: 'dark', robe: 'grey', hp: 10, mana: 8, regen: 2, spells: ['skel', 'ghost', 'drain'], at: [0.7, 0.4] }] },
  { name: 'АРХИМАГ ЗЕРОТ', say: 'КРУГ ПРИЗЫВА — МОЙ. ПОКАЖИ, ЧЕМУ НАУЧИЛСЯ.', xp: 0, size: 32, biome: 'astral', liq: '^', seed: 89, cr: 28, p: [0.5, 0.72], foes: [{ n: 'ЗЕРОТ', el: 'fire', robe: 'gold', hp: 18, mana: 13, regen: 2, spells: ['fire', 'ghost', 'storm', 'heal', 'dragon'], at: [0.5, 0.25] }, { n: 'ЛЬДИНКА', el: 'water', robe: 'ice', hp: 8, mana: 4, regen: 1, spells: ['crab'], at: [0.2, 0.5] }, { n: 'ВИХРЬ', el: 'air', robe: 'pink', hp: 8, mana: 4, regen: 1, spells: ['eagle'], at: [0.8, 0.5] }] },
];
const START_XP = 1;

const cheb = (a, b, c, d) => Math.max(Math.abs(a - c), Math.abs(b - d));
const key = (x, y) => x + ',' + y;
function mkRnd(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* карта дуэли: низины (вода, лава), кучки деревьев и скал, кристаллы; вокруг магов чисто; до каждого мага и кристалла можно дойти пешком */
function tryMap(def, seed, bare) { const n = def.size, r = mkRnd(seed), T = [], liq = def.liq || '~', at = f => [Math.round(f[0] * (n - 1)), Math.round(f[1] * (n - 1))]; for (let y = 0; y < n; y++) T.push(new Array(n).fill('.'));
  const P = at(def.p), E = def.foes.map(f => at(f.at)), Wz = [P].concat(E), clear = (x, y) => Wz.some(w => cheb(x, y, w[0], w[1]) <= 2), ok = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
  if (!bare) { for (let i = 0, k = Math.round(n * n / 75); i < k; i++) { const cx = Math.floor(r() * n), cy = Math.floor(r() * n), rad = 0.8 + r() * 1.9; for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) if (ok(x, y) && !clear(x, y) && Math.hypot(x - cx, y - cy) + r() * 0.7 <= rad) T[y][x] = liq; }
    for (let i = 0, k = Math.round(n * n / 10); i < k; i++) { let x = Math.floor(r() * n), y = Math.floor(r() * n); const c = r() < 0.4 ? 'R' : 'T'; for (let j = 0, m = 1 + Math.floor(r() * 3); j < m; j++) { if (ok(x, y) && T[y][x] === '.' && !clear(x, y)) T[y][x] = c; x += Math.floor(r() * 3) - 1; y += Math.floor(r() * 3) - 1; } } }
  const cr = []; for (let g = 0; cr.length < def.cr && g < 6000; g++) { const x = Math.floor(r() * n), y = Math.floor(r() * n); if (T[y][x] !== '.' || Wz.some(w => cheb(x, y, w[0], w[1]) < 2) || cr.some(c => cheb(x, y, c[0], c[1]) < 3)) continue; cr.push([x, y]); T[y][x] = '*'; }
  const seen = {}, q = [P]; seen[key(P[0], P[1])] = 1; while (q.length) { const [x, y] = q.shift(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (!ok(X, Y) || seen[key(X, Y)] || (T[Y][X] !== '.' && T[Y][X] !== '*')) continue; seen[key(X, Y)] = 1; q.push([X, Y]); } }
  if (!bare && E.concat(cr).some(c => !seen[key(c[0], c[1])])) return null; return { tiles: T, p: P, e: E }; }
function genMap(def) { if (def._map) return def._map; for (let a = 0; a < 60; a++) { const m = tryMap(def, def.seed + a * 101); if (m) return (def._map = m); } return (def._map = tryMap(def, def.seed, true)); }
/* новая дуэль: you = { hp, mana, regen, spells, el } — ваш маг с изученными заклинаниями и стихией */
/* сложность: 0 — легко, 1 — обычно, 2 — трудно. Меняет здоровье и прибыль маны у чужих магов */
const DIFF = [{ n: 'ЛЕГКО', hp: 0.75, regen: -1 }, { n: 'ОБЫЧНО', hp: 1, regen: 0 }, { n: 'ТРУДНО', hp: 1.1, regen: 1 }];
/* свободный бой: o = { you: стихия, foes: [стихии], biome, size, seed } — поле и противники собираются из выбранного */
const FREE_NAMES = ['АРН', 'ВЕЛА', 'ГОРД', 'ДИНА', 'ЭЛЬМ', 'ЖАРА', 'ЗОЯ', 'ИЛЬМ', 'КРОН', 'ЛИРА', 'МИР', 'НОРА', 'ОРС', 'РУТА', 'СОЛЬ', 'ТАЛЬ'];
const FOE_ROBES = { fire: ['red', 'gold', 'orange'], water: ['ice', 'blue'], earth: ['stone', 'green'], air: ['pink', 'cyan'], dark: ['grey', 'purple'] };
const SPOTS = [[[0.2, 0.22], [0.8, 0.78]], [[0.5, 0.78], [0.25, 0.3], [0.75, 0.3]], [[0.5, 0.8], [0.18, 0.42], [0.5, 0.2], [0.82, 0.42]]];
const BIOMES = ['forest', 'swamp', 'desert', 'shroom', 'snow', 'sky', 'volcano', 'astral'];
function freeDef(o) { const n = o.foes.length, sp = SPOTS[n - 1], r = mkRnd(o.seed || 1), used = [ELEMENTS[o.you].robe];
  const foes = o.foes.map((el, i) => { const robe = FOE_ROBES[el].find(c => !used.includes(c)) || FOE_ROBES[el][0]; used.push(robe); const hp = [18, 11, 8][n - 1];
    let nm; do nm = FREE_NAMES[Math.floor(r() * FREE_NAMES.length)]; while (used.includes(nm)); used.push(nm); return { n: nm, el, robe, hp, mana: [14, 10, 8][n - 1], regen: [3, 2, 1][n - 1], spells: ELEMENTS[el].items.slice(), at: sp[i + 1] }; });
  return { free: true, name: 'СВОБОДНЫЙ БОЙ', say: '', xp: 0, size: o.size, biome: o.biome, liq: ['sky', 'volcano', 'astral'].includes(o.biome) ? '^' : '~', seed: o.seed || 1, cr: Math.round(o.size * o.size / 36), p: sp[0], foes }; }
/* сменить сложность посреди боя: здоровье чужих магов пересчитывается в той же доле */
function applyDiff(B, d) { const dd = DIFF[d]; B.diff = d; B.def.foes.forEach(f => { const u = B.units.find(v => v.wiz && v.side === 1 && v.name === f.n); if (!u) return; const mx = Math.max(4, Math.round(f.hp * dd.hp)); u.hp = Math.max(1, Math.round(u.hp / u.maxHp * mx)); u.maxHp = mx; u.regen = Math.max(1, f.regen + dd.regen); }); }
/* ваш маг в свободном бою: все чары стихии и прыжок; против нескольких — крепче */
const freeYou = (el, n) => ({ el, hp: 22 + (n - 1) * 6, mana: 16 + (n - 1) * 2, regen: 3 + (n > 2 ? 1 : 0), spells: ELEMENTS[el].items.concat(['blink']) });
function newBattle(idx, you, seed, diff) { const def = typeof idx === 'object' ? idx : DUELS[idx], m = genMap(def), dd = DIFF[diff === undefined ? 1 : diff], B = { idx: typeof idx === 'object' ? -1 : idx, def, diff: diff === undefined ? 1 : diff, w: def.size, h: def.size, biome: def.biome, liq: def.liq || '~', tiles: m.tiles.map(r => r.slice()), units: [], ev: [], turn: 1, side: 0, over: null, rnd: mkRnd(seed || 12345), nid: 1 };
  addWiz(B, 0, m.p[0], m.p[1], you, ELEMENTS[you.el || 'earth'].robe, 'ВЫ', you.el || 'earth'); def.foes.forEach((f, i) => addWiz(B, 1, m.e[i][0], m.e[i][1], Object.assign({}, f, { hp: Math.max(4, Math.round(f.hp * dd.hp)), regen: Math.max(1, f.regen + dd.regen) }), f.robe, f.n, f.el)); return B; }
function addWiz(B, side, x, y, s, robe, name, el) { const u = { id: B.nid++, type: 'wiz', el, frozen: 0, side, wiz: true, owner: 0, x, y, hp: s.hp, maxHp: s.hp, mana: Math.ceil(s.mana / 2), maxMana: s.mana, regen: s.regen, spells: s.spells.slice(), mvLeft: TYPES.wiz.mv, acted: false, poison: 0, shield: 0, robe, name }; B.units.push(u); return u; }
const unitAt = (B, x, y) => B.units.find(u => u.x === x && u.y === y) || null;
const byId = (B, id) => B.units.find(u => u.id === id) || null;
const inside = (B, x, y) => x >= 0 && y >= 0 && x < B.w && y < B.h;
/* может ли существо такого вида стоять на клетке (без учёта других существ) */
function ground(B, t, x, y) { if (!inside(B, x, y)) return false; const c = B.tiles[y][x]; if (c === 'T' || c === 'R') return false; if (c === '~') return !!(t.fly || t.swim); if (c === '^') return !!(t.fly || (t.lava && B.biome === 'volcano')); return true; }
function passes(B, t, x, y) { if (!inside(B, x, y)) return false; const c = B.tiles[y][x]; if (c === 'T' || c === 'R') return !!(t.phase || (t.wood && c === 'T')); if (c === '~') return !!(t.fly || t.swim); if (c === '^') return !!(t.fly || (t.lava && B.biome === 'volcano')); return true; }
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
function hurt(B, v, dmg, how, strong) { v.hp -= dmg; B.ev.push({ t: 'hit', id: v.id, dmg, hp: Math.max(0, v.hp), how, strong: !!strong }); if (v.hp <= 0) kill(B, v); }
function kill(B, v) { B.units = B.units.filter(u => u !== v); B.ev.push({ t: 'die', id: v.id });
  if (v.wiz) { for (const s of B.units.filter(u => u.owner === v.id)) { B.units = B.units.filter(u => u !== s); B.ev.push({ t: 'die', id: s.id, fade: true }); }
    const left = side => B.units.some(u => u.wiz && u.side === side); if (!left(0)) { B.over = 'lose'; B.ev.push({ t: 'over', win: false }); } else if (!left(1)) { B.over = 'win'; B.ev.push({ t: 'over', win: true }); } } }
const armor = v => TYPES[v.type].def + (v.shield > 0 ? 2 : 0);
function attack(B, u, v) { if (B.over || u.side !== B.side || u.acted || u.fresh || v.side === u.side || !canHit(B, u, u.x, u.y, v)) return false; const t = TYPES[u.type];
  const eb = elBonus(elOf(u), v), dmg = Math.max(1, t.atk - (u.weak > 0 ? 2 : 0) - (t.pierce ? 0 : armor(v)) + Math.floor(B.rnd() * 3) - 1) + eb; u.acted = true; u.mvLeft = 0; B.ev.push({ t: 'atk', id: u.id, tid: v.id, x: v.x, y: v.y, far: t.rng > 1, kind: u.type, el: elOf(u) });
  hurt(B, v, dmg, null, eb > 0); if (t.drain && u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + t.drain); B.ev.push({ t: 'heal', id: u.id, amt: t.drain, hp: u.hp }); } if ((t.poison || t.burn) && v.hp > 0) { v.poison = t.poison || t.burn; v.pk = t.burn ? 'burn' : 'poison'; B.ev.push({ t: 'buff', id: v.id, kind: v.pk }); } return true; }
/* куда можно направить заклинание: список клеток */
function castTargets(B, w, id) { const out = []; if (B.over || !w.wiz || w.side !== B.side || w.acted || !w.spells.includes(id)) return out; const s = info(id); if (w.mana < s.cost) return out;
  if (TYPES[id]) { if (B.units.filter(u => u.owner === w.id).length >= CAP) return out; for (let y = w.y - SUMMON_RNG; y <= w.y + SUMMON_RNG; y++) for (let x = w.x - SUMMON_RNG; x <= w.x + SUMMON_RNG; x++) if (ground(B, TYPES[id], x, y) && !unitAt(B, x, y)) out.push([x, y]); return out; }
  for (let y = w.y - s.rng; y <= w.y + s.rng; y++) for (let x = w.x - s.rng; x <= w.x + s.rng; x++) { if (!inside(B, x, y)) continue; const v = unitAt(B, x, y);
    if (s.kind === 'hit') { if (v && v.side !== w.side && los(B, w.x, w.y, x, y)) out.push([x, y]); } else if (s.kind === 'heal') { if (v && v.side === w.side && v.hp < v.maxHp) out.push([x, y]); } else if (s.kind === 'shield') { if (v && v.side === w.side && v.shield <= 0) out.push([x, y]); } else if (s.kind === 'blink') { if (!v && ground(B, TYPES.wiz, x, y)) out.push([x, y]); } } return out; }
function cast(B, w, id, x, y) { if (!castTargets(B, w, id).some(p => p[0] === x && p[1] === y)) return false; const s = info(id); w.mana -= s.cost; w.acted = true; w.mvLeft = 0; B.ev.push({ t: 'cast', id: w.id, spell: id, x, y, mana: w.mana });
  if (TYPES[id]) { const t = TYPES[id], u = { id: B.nid++, type: id, side: w.side, wiz: false, owner: w.id, x, y, hp: t.hp, maxHp: t.hp, mvLeft: 0, acted: false, fresh: true, poison: 0, shield: 0, frozen: 0, name: t.n }; B.units.push(u); B.ev.push({ t: 'summon', id: u.id, type: id, side: u.side, x, y, hp: u.hp }); return true; }
  const v = unitAt(B, x, y); if (s.kind === 'hit') { const T = [v].concat(s.area ? B.units.filter(o => o !== v && o.side !== w.side && cheb(o.x, o.y, x, y) <= s.area) : []);
    /* цепная молния: от цели к ближайшему ещё не задетому врагу (не дальше 3 клеток), и так ещё chain раз */
    if (s.chain) { let last = v; for (let i = 0; i < s.chain; i++) { const nx = B.units.filter(o => o.side !== w.side && !T.includes(o) && cheb(o.x, o.y, last.x, last.y) <= 3).sort((a, b) => cheb(a.x, a.y, last.x, last.y) - cheb(b.x, b.y, last.x, last.y) || a.hp - b.hp)[0]; if (!nx) break; B.ev.push({ t: 'arc', fx: last.x, fy: last.y, x: nx.x, y: nx.y }); T.push(nx); last = nx; } }
    for (const o of T) { if (B.over) break; const eb = elBonus(s.el, o); hurt(B, o, Math.max(1, s.dmg + (o === v ? Math.floor(B.rnd() * 3) - 1 : -1)) + eb, id, eb > 0); if (o.hp <= 0) continue; if (s.poison) { o.poison = s.poison; o.pk = 'poison'; B.ev.push({ t: 'buff', id: o.id, kind: 'poison' }); } if (s.freeze && !o.frozen) { o.frozen = 1; B.ev.push({ t: 'buff', id: o.id, kind: 'freeze' }); } if (s.weak) { o.weak = s.weak; B.ev.push({ t: 'buff', id: o.id, kind: 'weak' }); } }
    if (s.leech && byId(B, w.id) && w.hp < w.maxHp) { const a = Math.min(s.leech, w.maxHp - w.hp); w.hp += a; B.ev.push({ t: 'heal', id: w.id, amt: a, hp: w.hp }); } } else if (s.kind === 'heal') { v.hp = Math.min(v.maxHp, v.hp + s.heal); v.poison = 0; B.ev.push({ t: 'heal', id: v.id, amt: s.heal, hp: v.hp }); } else if (s.kind === 'shield') { v.shield = 3; B.ev.push({ t: 'buff', id: v.id, kind: 'shield' }); }
  else if (s.kind === 'blink') { B.ev.push({ t: 'blink', id: w.id, fx: w.x, fy: w.y, x, y }); w.x = x; w.y = y; if (B.tiles[y][x] === '*') { B.tiles[y][x] = '.'; w.mana = Math.min(w.maxMana, w.mana + CRYSTAL); B.ev.push({ t: 'crystal', id: w.id, x, y, mana: w.mana }); } } return true; }
/* конец хода стороны: ход переходит, у новой стороны капает мана, действует яд, слабеют щиты */
function endTurn(B) { if (B.over) return; B.side = 1 - B.side; if (B.side === 0) B.turn++; B.ev.push({ t: 'turn', side: B.side, turn: B.turn });
  for (const u of B.units.filter(u => u.side === B.side)) { u.mvLeft = TYPES[u.type].mv; u.acted = false; u.fresh = false; if (u.frozen === 1) { u.frozen = 2; u.mvLeft = 0; u.acted = true; } else if (u.frozen === 2) u.frozen = 0; if (u.shield > 0) u.shield--; if (u.weak > 0) u.weak--; if (u.wiz) { u.mana = Math.min(u.maxMana, u.mana + u.regen); B.ev.push({ t: 'mana', id: u.id, mana: u.mana }); } }
  for (const u of B.units.filter(u => u.side === B.side && u.poison > 0)) { if (B.over) break; u.poison--; hurt(B, u, 1, u.pk || 'poison'); }
  for (const u of B.units.filter(u => u.side === B.side && !u.wiz && TYPES[u.type].regen && u.hp < u.maxHp)) { const a = Math.min(TYPES[u.type].regen, u.maxHp - u.hp); u.hp += a; B.ev.push({ t: 'heal', id: u.id, amt: a, hp: u.hp }); } }

/* ---------- ход противника (он же — «бот» за игрока в проверках) ---------- */
function field(B, t, tx, ty) { const D = {}, q = Array.isArray(tx) ? tx.map(p => [p[0], p[1], 0]) : [[tx, ty, 0]]; for (const p of q) D[key(p[0], p[1])] = 0; while (q.length) { const [x, y, d] = q.shift(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j, k = key(X, Y); if (D[k] !== undefined || !passes(B, t, X, Y)) continue; D[k] = d + 1; q.push([X, Y, d + 1]); } } return D; }
function aiCreature(B, u) { const t = TYPES[u.type], foes = B.units.filter(v => v.side !== u.side); if (!foes.length || u.fresh || u.acted) return; const R = reach(B, u); let best = null;
  for (const k in R) { const p = R[k]; if (!p.stop) continue; for (const f of foes) { if (!canHit(B, u, p.x, p.y, f)) continue; const est = Math.max(1, t.atk - (u.weak > 0 ? 2 : 0) - (t.pierce ? 0 : armor(f))) + elBonus(t.el, f);
      let sc = (f.wiz ? 60 : 0) + (est >= f.hp ? 40 : 0) + est * 3 - f.hp * 0.5 - p.d * 0.2; if (t.rng > 1) sc += Math.min(4, Math.min(...foes.map(v => cheb(p.x, p.y, v.x, v.y)))) * 2; if (!best || sc > best.sc) best = { sc, p, f }; } }
  if (best) { if (best.p.d > 0) move(B, u, best.p.x, best.p.y); attack(B, u, best.f); return; }
  const goal = foes.filter(f => f.wiz).sort((a, b) => cheb(u.x, u.y, a.x, a.y) - cheb(u.x, u.y, b.x, b.y))[0] || foes[0];
  /* ближний боец идёт к свободной клетке рядом с целью, а не к самой цели: так он обходит своих, если те загородили проход */
  let D = null; if (t.rng === 1) { const src = []; for (let y = goal.y - 1; y <= goal.y + 1; y++) for (let x = goal.x - 1; x <= goal.x + 1; x++) { if ((x === goal.x && y === goal.y) || !ground(B, t, x, y)) continue; const o = unitAt(B, x, y); if (!o || o === u) src.push([x, y]); } if (src.length) D = field(B, t, src); }
  if (!D) D = field(B, t, goal.x, goal.y); let to = null;
  for (const k in R) { const p = R[k]; if (!p.stop || D[k] === undefined) continue; if (!to || D[k] < to.v || (D[k] === to.v && p.d < to.p.d)) to = { v: D[k], p }; }
  if (to && to.p.d > 0) move(B, u, to.p.x, to.p.y); }
function aiWizard(B, w) { const foes = () => B.units.filter(v => v.side !== w.side); if (!foes().length || w.acted) return; const R = reach(B, w), hits = w.spells.filter(s => SPELLS[s] && SPELLS[s].kind === 'hit' && SPELLS[s].cost <= w.mana).sort((a, b) => SPELLS[b].dmg - SPELLS[a].dmg);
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

root.RULES = { DIFF, applyDiff, freeDef, freeYou, BIOMES, FOE_ROBES, TYPES, SPELLS, SUMMONS, ELEMENTS, ELS, learnCost, elOf, elOfSpell, elBonus, genMap, ORDER, DUELS, START_XP, CAP, CRYSTAL, info, newBattle, unitAt, byId, reach, pathTo, los, targets, canHit, move, attack, castTargets, cast, endTurn, aiTurn, cheb, key, ground };
})(typeof globalThis !== 'undefined' ? globalThis : window);
