'use strict';
// ===== Ядро: сохранение, звук, симуляция боя, ИИ и эволюция пришельцев =====
const R = Math.random, rnd = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.floor(R() * a.length)];
function seeded(s) {
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, zoom = 1, camX = 0, viewW = 800, groundY = 400, time = 0;
let B = null;

// ---------- сохранение ----------
const SKEY = 'frontline_save_v2';
function defSave() { return {v: 2, done: 0, stars: [], medals: 0, upg: {}, rank: {}, own: {units: ['rifle', 'rpg'], turrets: ['mg'], abils: ['air']}, slots: 3, best: 0, sound: 1}; }
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SKEY)); if (s && s.v === 2) return Object.assign(defSave(), s); } catch (e) {}
  try { // перенос прогресса из первой версии (7 миссий)
    const o = JSON.parse(localStorage.getItem('frontline_save_v1'));
    if (o && o.v === 1 && o.done) {
      const s = defSave(), n = Math.min(20, Math.round(o.done * 20 / 7));
      s.done = n; s.medals = (o.medals || 0) + n * 8; s.sound = o.sound;
      for (const id in o.upg || {}) if (UPGRADES[id]) s.upg[id] = Math.min(UPGRADES[id].max, o.upg[id]);
      const own = (tbl, ord) => ord.filter(id => tbl[id].lvl <= n);
      s.own = {units: own(UNITS, UNIT_ORDER), turrets: own(TURRETS, TURRET_ORDER), abils: own(ABILS, ABIL_ORDER)};
      return s;
    }
  } catch (e) {}
  return defSave();
}
let S = loadSave();
function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} }
const lv = id => S.upg[id] || 0;
const upgCost = id => UPGRADES[id].c0 * (lv(id) + 1);
const reached = () => Math.min(20, S.done + 1);
const turCost = id => Math.round(TURRETS[id].cost * (1 - .08 * lv('eng')));
const tierCost = n => Math.round(TIERS[n].cost * (1 - .1 * lv('sci')));
const tierTime = n => TIERS[n].t * (1 - .2 * lv('sci'));
const rk = key => (S.rank && S.rank[key]) || 0;
const KIND_KEY = {unit: 'u:', turret: 't:', abil: 'a:'};
function rankBase(key) { const id = key.slice(2), tbl = key[0] === 'u' ? UNITS : key[0] === 't' ? TURRETS : ABILS; return Math.max(4, Math.round(tbl[id].price * .35)); }
const rankCost = key => rankBase(key) * (rk(key) + 1);

// ---------- звук (синтез, без файлов) ----------
let AC = null, master = null, NB = null;
const sndT = {};
function audioInit() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
      NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    } catch (e) { AC = null; return; }
  }
  if (AC.state === 'suspended') AC.resume();
}
function outNode(pan) {
  if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; p.connect(master); return p; }
  return master;
}
function nz(t, dur, f, q, vol, pan, type = 'bandpass', f2) {
  const s = AC.createBufferSource(); s.buffer = NB; s.loop = true;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(outNode(pan)); s.start(t, R() * .5); s.stop(t + dur + .02);
}
function tn(t, dur, f, type, vol, pan, f2) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(outNode(pan)); o.start(t); o.stop(t + dur + .02);
}
const SFX = {
  rifle:  {gap: .05, f: (t, v, p) => { nz(t, .09, 2200, .7, .2 * v, p); nz(t, .06, 500, 1, .18 * v, p, 'lowpass'); }},
  mg:     {gap: .06, f: (t, v, p) => nz(t, .06, 1500, .8, .16 * v, p)},
  pistol: {gap: .07, f: (t, v, p) => nz(t, .07, 2600, 1, .13 * v, p)},
  shotgun:{gap: .1, f: (t, v, p) => { nz(t, .22, 900, .5, .32 * v, p, 'lowpass', 200); nz(t, .05, 3000, 1, .1 * v, p, 'highpass'); }},
  autocannon: {gap: .08, f: (t, v, p) => { nz(t, .12, 700, .7, .26 * v, p, 'lowpass'); tn(t, .08, 140, 'sine', .12 * v, p, 70); }},
  sniper: {gap: .12, f: (t, v, p) => { nz(t, .4, 1400, .5, .32 * v, p, 'bandpass', 250); nz(t, .06, 5000, 1, .12 * v, p, 'highpass'); }},
  rocket: {gap: .1, f: (t, v, p) => nz(t, .55, 700, .6, .2 * v, p, 'bandpass', 2200)},
  cannon: {gap: .12, f: (t, v, p) => { nz(t, .7, 320, .7, .5 * v, p, 'lowpass', 60); tn(t, .25, 95, 'sine', .3 * v, p, 40); }},
  rail:   {gap: .3, f: (t, v, p) => { tn(t, .5, 2400, 'sawtooth', .08 * v, p, 120); nz(t, .5, 4000, .5, .2 * v, p, 'bandpass', 300); tn(t, .3, 70, 'sine', .3 * v, p, 35); }},
  laser:  {gap: .25, f: (t, v, p) => { tn(t, .26, 1900, 'square', .025 * v, p, 1700); tn(t, .26, 950, 'sine', .04 * v, p); }},
  flak:   {gap: .08, f: (t, v, p) => nz(t, .16, 900, .9, .22 * v, p, 'lowpass', 200)},
  mortar: {gap: .15, f: (t, v, p) => { tn(t, .18, 160, 'sine', .3 * v, p, 60); nz(t, .25, 600, .5, .15 * v, p, 'lowpass'); }},
  flame:  {gap: .14, f: (t, v, p) => nz(t, .2, 600, .4, .12 * v, p)},
  boom:   {gap: .06, f: (t, v, p) => { nz(t, .9, 500, .6, .42 * v, p, 'lowpass', 50); tn(t, .35, 80, 'sine', .3 * v, p, 30); }},
  bigboom:{gap: .1, f: (t, v, p) => { nz(t, 1.6, 400, .5, .6 * v, p, 'lowpass', 35); tn(t, .7, 60, 'sine', .45 * v, p, 25); }},
  plasma: {gap: .07, f: (t, v, p) => { tn(t, .2, 1100, 'sawtooth', .05 * v, p, 220); tn(t, .2, 1400, 'sine', .05 * v, p, 300); }},
  acid:   {gap: .08, f: (t, v, p) => { tn(t, .22, 380, 'sine', .14 * v, p, 120); nz(t, .12, 1200, 2, .06 * v, p); }},
  bite:   {gap: .07, f: (t, v, p) => nz(t, .09, 900, 2.5, .14 * v, p, 'bandpass', 300)},
  beam:   {gap: .3, f: (t, v, p) => { tn(t, .7, 180, 'sawtooth', .16 * v, p, 50); nz(t, .6, 2000, .6, .14 * v, p, 'bandpass', 300); }},
  stomp:  {gap: .3, f: (t, v, p) => tn(t, .3, 70, 'sine', .35 * v, p, 30)},
  roar:   {gap: 1, f: (t, v, p) => { tn(t, 1.4, 120, 'sawtooth', .18, p, 50); tn(t, 1.4, 128, 'sawtooth', .14, p, 55); nz(t, 1.2, 400, .5, .2, p, 'lowpass'); }},
  screech:{gap: .3, f: (t, v, p) => tn(t, .35, 900, 'sawtooth', .04 * v, p, 300)},
  deploy: {gap: .05, f: (t) => { tn(t, .07, 520, 'square', .05, 0, 780); tn(t + .06, .07, 780, 'square', .04, 0); }},
  cash:   {gap: .1, f: (t) => { tn(t, .08, 1300, 'sine', .05, 0, 1700); }},
  build:  {gap: .1, f: (t) => { for (let i = 0; i < 3; i++) nz(t + i * .09, .07, 2500, 2, .1, 0); tn(t + .3, .2, 600, 'triangle', .08, 0, 900); }},
  buy:    {gap: .1, f: (t) => [660, 880, 1320].forEach((f, i) => tn(t + i * .07, .14, f, 'triangle', .08, 0))},
  click:  {gap: .03, f: (t) => tn(t, .035, 900, 'square', .035, 0)},
  deny:   {gap: .1, f: (t) => tn(t, .14, 180, 'square', .06, 0, 120)},
  siren:  {gap: 2, f: (t) => { for (let i = 0; i < 2; i++) { tn(t + i * .8, .4, 520, 'sawtooth', .06, 0, 880); tn(t + i * .8 + .4, .4, 880, 'sawtooth', .06, 0, 520); } }},
  jet:    {gap: .5, f: (t, v, p) => { nz(t, 2, 500, .3, .3, p, 'bandpass', 2600); nz(t, 2, 150, .5, .15, p, 'lowpass'); }},
  emp:    {gap: .5, f: (t) => { tn(t, .9, 1800, 'sine', .14, 0, 60); nz(t, .5, 3000, 1, .1, 0, 'highpass'); }},
  heal:   {gap: .5, f: (t, v, p) => tn(t, .2, 900, 'sine', .03 * v, p, 1400)},
  nuke:   {gap: 3, f: (t) => { nz(t, 4.5, 300, .4, .9, 0, 'lowpass', 30); tn(t, 3.5, 55, 'sine', .7, 0, 22); nz(t + .05, 2.5, 1500, .3, .35, 0, 'bandpass', 200); }},
  win:    {gap: 2, f: (t) => [523, 659, 784, 1046].forEach((f, i) => tn(t + i * .14, .4, f, 'triangle', .1, 0))},
  lose:   {gap: 2, f: (t) => [392, 330, 262, 196].forEach((f, i) => tn(t + i * .22, .5, f, 'sawtooth', .07, 0))},
};
function sfx(name, x) {
  if (!AC || !S.sound || AC.state !== 'running' || (B && B.mode === 'demo' && name !== 'click' && name !== 'buy')) return;
  const now = AC.currentTime, def = SFX[name];
  if (!def || (sndT[name] || 0) > now) return;
  sndT[name] = now + def.gap;
  let vol = 1, pan = 0;
  if (x != null) { const dx = (x - (camX + viewW / 2)) / (viewW * .6); pan = clamp(dx * .8, -1, 1); vol = clamp(1.35 - Math.abs(dx) * .55, .12, 1); }
  try { def.f(now, vol, pan); } catch (e) {}
}

// ---------- бой ----------
const BT = [{isBase: 1, side: 0, x: X0 - 30, y: 0, alt: 0, def: {w: 0, h: 0}}, {isBase: 1, side: 1, x: X1 + 40, y: 0, alt: 0, def: {w: 0, h: 0}}];

function newBattle(mode, li) {
  const M = mode === 'endless' ? ENDLESS : mode === 'demo' ? Object.assign({}, DEMO, {theme: pick(['suburb', 'highway', 'mega', 'desert', 'industrial', 'winter', 'forest'])}) : LEVELS[li];
  const ul = mode === 'demo' ? {units: UNIT_ORDER, turrets: TURRET_ORDER, abils: []} : S.own;
  const bh = Math.round(3000 * (1 + .15 * lv('walls')));
  const demo = mode === 'demo', defs = {}, tdefs = {}, adefs = {};
  for (const id of UNIT_ORDER) defs[id] = demo ? UNITS[id] : applyRanks(UNITS[id], 'u:' + id, rk('u:' + id));
  for (const id of TURRET_ORDER) tdefs[id] = demo ? TURRETS[id] : applyRanks(TURRETS[id], 't:' + id, rk('t:' + id));
  for (const id of ABIL_ORDER) { adefs[id] = applyRanks(ABILS[id], 'a:' + id, demo ? 0 : rk('a:' + id)); adefs[id].cd *= 1 - .15 * lv('sky'); }
  B = {mode, li, M, ul, defs, tdefs, adefs, nukes: [], flash: 0, drops: [], mines: [], jam: false, planes: [], pods: [], amb: [], bgJets: [], dropT: 40, ambT: 2, jetT: 12, emitT: 0, nestKills: 0, supplies: 0, t: 0, tier: mode === 'demo' ? 4 : 1, res: null, tierAt: [], field: {wpn: 0, arm: 0, log: 0}, money: 300 + 100 * lv('budget'), income: 6 + lv('supply'),
    units: [], proj: [], fx: [], parts: [], decals: [], jets: [],
    base: [{hp: bh, max: bh, hit: 0}, {hp: M.ebase || 1, max: M.ebase || 1, hit: 0}],
    slotN: mode === 'demo' ? 5 : S.slots, turrets: [null, null, null, null, null], spire: {cd: 3, ang: Math.PI, flash: 0},
    cards: {}, abil: {}, stance: 'attack', targeting: null, shielders: [],
    dir: {budget: 0, waveT: mode === 'endless' ? 22 : 32, wave: 0, queue: [], qt: 0, next: null, rage: false, start: mode === 'demo' ? 0 : 5},
    kills: 0, lost: 0, spent: 0, shake: 0, over: null, endT: 0, speed: 1, paused: false, smokeT: 0, demoT: 0};
  for (const id of ul.abils) B.abil[id] = adefs[id].cd * (ABILS[id].full ? 1 : .3);
  if (mode === 'demo') { B.turrets = [{id: 'mg', lvl: 2, cd: 0, ang: 0, rec: 0}, {id: 'rocket', lvl: 1, cd: 0, ang: 0, rec: 0}, {id: 'aa', lvl: 1, cd: 0, ang: 0, rec: 0}, {id: 'laser', lvl: 1, cd: 0, ang: 0, rec: 0}, null]; B.dir.wave = 3; }
  bg = genBg(M.theme, M.night);
  camX = mode === 'demo' ? WORLD / 2 - viewW / 2 : -20;
  if (mode !== 'demo' && M.nests) { // гнёзда посреди поля
    const xs = M.nests === 1 ? [.6] : M.nests === 2 ? [.5, .7] : [.42, .58, .74];
    for (const f of xs) { const n = spawn(1, 'nest', Math.round(X0 + (X1 - X0) * f), true); n.y = 16; n.born = 9; n.spT = rnd(2, n.def.spawnT); }
  }
  if (mode !== 'demo' && !M.endless) { // гарнизон у улья
    const pool = M.pool.filter(q => !ALIENS[q[0]].fly && !ALIENS[q[0]].dig && q[0] !== 'carrier' && q[0] !== 'crawler').map(q => q[0]);
    const n = Math.min(14, 3 + Math.floor((M.L || 1) * .6));
    for (let i = 0; i < n; i++) { const g = spawn(1, pick(pool), X1 - 70 - i * 22 - rnd(0, 20), true); g.guard = true; g.born = 9; }
  }
  B.nestsAlive = B.units.filter(u => u.def.nest).length;
}

function spawn(side, id, x, noElite) {
  const def = side ? ALIENS[id] : (B.defs && B.defs[id]) || UNITS[id];
  let hm, dm, elite = false;
  if (side) {
    const w = B.dir.wave, M = B.M;
    elite = !noElite && !def.boss && R() < (M.endless ? Math.max(0, (w - 6) * .025) : M.elite);
    const bh = def.boss ? 1 + (M.hpm - 1) * .6 : M.hpm, bd = def.boss ? 1 + (M.dmm - 1) * .6 : M.dmm; // боссы растут медленнее
    hm = bh * (M.endless ? 1 + .08 * w + .0025 * w * w : 1 + .025 * w) * (elite ? 1.8 : 1);
    dm = bd * (1 + (M.endless ? .04 : .01) * w) * (elite ? 1.3 : 1);
  } else { hm = (1 + .1 * lv('armor')) * (1 + .15 * B.field.arm); dm = (1 + .1 * lv('ammo')) * (1 + .12 * B.field.wpn); }
  const alt = def.alt ? rnd(def.alt[0], def.alt[1]) : def.fly ? rnd(105, 165) : 0;
  const u = {side, id, def, x: x != null ? x : side ? X1 + 25 : X0 - 15, y: rnd(5, 30), alt, alt0: alt,
    hp: def.hp * hm, max: def.hp * hm, dmg: def.dmg * dm, cd: rnd(.1, .6), anim: R() * 10, walking: false, elite,
    rec: 0, flash: 0, hit: 0, stun: 0, dead: 0, hcd: 0, drop: 0, tgt: null, step: 0, vis: 0, spT: def.spawnT || 0,
    aim: def.piv ? .25 : 0, sd: R(), born: 0, kick: 0, shots: 0, cd2: 1, bashCd: 0, burn: 0};
  B.units.push(u);
  if (side && def.dig && !noElite) { u.dig = 1; u.emergeX = X0 + rnd(150, 330); } // копатель уходит под землю
  if (side && def.jam && B.mode !== 'demo' && !B.jamSeen) { B.jamSeen = 1; banner('ПОМЕХИ', 'Глушитель замедляет способности и исследования — уничтожьте его', 'bad'); }
  if (side && x == null && B.mode !== 'demo') for (let i = 0; i < 6; i++) part(u.x - 10, u.y - rnd(5, 40), rnd(-120, -20), rnd(-80, 20), rnd(.3, .6), rnd(2, 4), [130, 255, 70], {add: 1, g: 200});
  if (!side && def.troops) for (let i = 0; i < def.troops; i++) { const t = spawn(0, 'rifle', u.x - 20 - i * 16); t.y = clamp(u.y + rnd(-8, 8), 4, 32); }
  if (side && B.mode !== 'demo' && (id === 'brute' || def.boss)) sfx(def.boss ? 'roar' : 'screech', u.x);
  return u;
}

const dirOf = u => u.side ? -1 : 1;
const kneelDY = u => u.def.kneel ? (u.kneel || 0) * u.def.kneel * (u.def.sc || 1) : 0; // стрельба с колена опускает оружие
function muzzle(u) {
  const d = u.def, dir = dirOf(u) * (u.face || 1);
  if (!d.piv) return {x: u.x + dir * d.mz[0], y: u.y - u.alt + d.mz[1]};
  const rx = d.mz[0] - d.piv[0], ry = d.mz[1] - d.piv[1], c = Math.cos(u.aim), s = Math.sin(u.aim);
  return {x: u.x + dir * (d.piv[0] + rx * c - ry * s), y: u.y - u.alt + d.piv[1] + kneelDY(u) + rx * s + ry * c};
}
function aimPt(t) {
  if (t.isBase) return {x: t.x + rnd(-25, 25), y: -rnd(30, 130)};
  return {x: t.x, y: t.y - t.alt - t.def.h * .55};
}
const hidden = e => (e.def.cloak && e.vis <= 0 && !e.dead) || e.dig > 0;
function canHit(u, e) {
  if (e.dead || e.drop > 0 || hidden(e)) return false;
  if (e.def.fly) return !!(u.def.air || u.def.fly) && !u.def.noAir;
  return true;
}
function findTarget(u) {
  const d = u.def, dir = dirOf(u), r = d.range;
  let best = null, bd = 1e9;
  if (d.airFirst) { // зенитчики сначала ищут летающих
    for (const e of B.units) { if (e.side === u.side || !e.def.fly || !canHit(u, e)) continue; const ad = Math.abs(e.x - u.x); if (ad <= r * 1.15 && ad < bd) { bd = ad; best = e; } }
    if (best) return best;
  }
  for (const e of B.units) {
    if (e.side === u.side || !canHit(u, e)) continue;
    if ((e.x - u.x) * dir < -30) continue;
    const ad = Math.abs(e.x - u.x) - e.def.w / 2;
    if (ad <= r && ad < bd) { bd = ad; best = e; }
  }
  if (best) return best;
  const bx = u.side ? X0 : X1;
  if (Math.abs(bx - u.x) <= r + 6) return BT[1 - u.side];
  return null;
}

// ---------- урон ----------
function damage(t, a, src) {
  if (t.isBase) {
    if (B.mode === 'demo' || B.over || (t.side === 1 && B.M.endless)) return;
    if (t.side === 1 && B.nestsAlive > 0) { a *= .25; B.shieldHit = .3; }
    const b = B.base[t.side]; b.hp = Math.max(0, b.hp - a); b.hit = .12; b.last = B.t; return;
  }
  if (t.dead || t.dig > 0) return;
  const sd = src && src.def;
  if (sd && sd.anti && t.def.armored) a *= sd.anti;
  if (sd && sd.antiAir && t.def.fly) a *= sd.antiAir;
  if (t.def.kaz && sd && sd.fire && R() < t.def.kaz) { a *= .25; part(t.x + dirOf(t) * t.def.w * .3, t.y - t.def.h * .7, rnd(-60, 60), rnd(-90, -20), .3, 3, [255, 220, 140], {add: 1}); } // активная защита
  if (t.def.armor) a *= 1 - t.def.armor * (1 - ((sd && sd.ap) || 0));
  if (t.side === 1 && B.shielders.length && !t.def.boss) for (const s of B.shielders) if (s !== t && Math.abs(s.x - t.x) < s.def.aura) { a *= .7; t.shielded = .25; break; }
  t.hp -= a; if ((t.hcool || 0) <= 0) { t.hit = .07; t.hcool = t.def.w > 40 ? .45 : .15; t.kick = Math.min(1, a / t.max * 6 + .3); }
  if (t.def.cloak) t.vis = Math.max(t.vis, 1);
  if (t.hp <= 0) kill(t);
}
function splash(x, y, r, a, side, src, groundOnly) {
  for (const e of B.units) {
    if (e.side === side || e.dead || e.drop > 0 || (groundOnly && e.def.fly)) continue;
    const ey = e.y - e.alt - e.def.h * .4, dd = Math.hypot(e.x - x, (ey - y) * 1.25) - e.def.w * .3;
    if (dd < r) { e.blast = B.t; e.blastX = x; damage(e, a * (1 - .5 * Math.max(0, dd) / r), src); }
  }
  const b = side ? 0 : 1, bx = b ? X1 + 30 : X0 - 20;
  if (Math.abs(x - bx) < r + 40 && y > -260) damage(BT[b], a * .8, src);
}
function kill(u) {
  u.dead = .001; u.hp = 0;
  if (u.blast === B.t) { u.blown = 1; u.blowDir = u.x >= u.blastX ? 1 : -1; } // убит взрывом — отбросит
  const cy = u.y - u.alt - u.def.h * .5;
  if (u.side === 1) {
    B.kills++;
    const rw = Math.round(u.def.reward * (u.elite ? 1.6 : 1));
    if (B.mode !== 'demo') { B.money += rw; B.fx.push({k: 'text', x: u.x, y: u.y - u.alt - u.def.h - 12, s: '+' + rw, c: '#ffd860', t: 0, life: 1}); }
    const n = u.def.boss ? 60 : u.def.w > 40 ? 22 : 12;
    for (let i = 0; i < n; i++) part(u.x + rnd(-u.def.w / 2, u.def.w / 2), cy + rnd(-u.def.h / 3, u.def.h / 3), rnd(-140, 140), rnd(-240, -40), rnd(.4, .9), rnd(2, 4.5), [110 + ri(0, 60), 255, 60], {g: 700, floor: u.y});
    if (!u.def.fly) decal(u.x, u.y, u.def.w * .7, 'goo');
    if (u.def.spawn && !u.def.boss && B.mode !== 'demo' && !B.over) for (let i = 0; i < 3; i++) spawn(1, u.def.spawn, u.x + rnd(-20, 20), true);
    if (u.def.nest && B.mode !== 'demo') { B.nestKills++; B.nestsAlive = Math.max(0, B.nestsAlive - 1); explode(u.x, u.y - 20, 70, '#a0ff50'); banner('ГНЕЗДО УНИЧТОЖЕНО', B.nestsAlive ? `+${rw} ₵ · осталось гнёзд: ${B.nestsAlive}` : `+${rw} ₵ · щит улья пал!`, 'gold'); }
    if (u.def.boss) {
      const bb = B; for (let i = 0; i < 6; i++) setTimeout(() => B === bb && explode(u.x + rnd(-50, 50), u.y - rnd(20, 130), rnd(50, 90)), i * 180);
      banner(u.id === 'queen' ? 'КОРОЛЕВА ПОВЕРЖЕНА' : 'ТИТАН ПОВЕРЖЕН', 'Отличная работа, командир!', 'gold');
    }
  } else {
    if (!u.boom) B.lost++;
    if (u.def.mech) explode(u.x, cy, u.def.w > 60 ? 60 : 42);
    else { for (let i = 0; i < 6; i++) part(u.x, cy, rnd(-80, 80), rnd(-150, -30), rnd(.3, .6), rnd(1.5, 3), [150, 20, 20], {g: 600, floor: u.y}); if (u.def.piv) part(u.x + 6, cy, rnd(10, 60), rnd(-160, -90), 2.4, 1, [30, 32, 34], {g: 700, floor: u.y + 2, gun: u.id, rot: 0, vr: rnd(-9, 9), drag: .5}); }
  }
}
function decal(x, y, r, k) {
  B.decals.push({x, y: clamp(y, 2, 36), r, k, t: 0, a: rnd(0, 6.28)});
  if (B.decals.length > 70) B.decals.shift();
}
function part(x, y, vx, vy, life, size, col, o) {
  if (B.parts.length > 750) return;
  const p = {x, y, vx, vy, t: 0, life, size, col, g: 0, grow: 0, drag: 0, add: 0};
  if (o) Object.assign(p, o);
  B.parts.push(p);
}
function smoke(x, y, s, life, col = [70, 66, 60]) { part(x, y, rnd(-15, 15), rnd(-40, -15), life, s, col, {grow: s * 1.6, drag: 1.2, smoke: 1}); }
function explode(x, y, r, col) {
  const big = r > 70;
  B.fx.push({k: 'ring', x, y, r: r * 1.3, t: 0, life: .35});
  B.fx.push({k: 'flash', x, y, r: r * 1.8, t: 0, life: .18, c: col || '#ffb050'});
  if (!col && QUAL) B.fx.push({k: 'fball', x, y, r: r * .55, t: 0, life: .5 + Math.min(.4, r / 300), seed: R()});
  if (big || r > 45) for (let i = 0; i < (big ? 5 : 3); i++) part(x, y - 4, rnd(-1, 1) * r * 3, rnd(-r * 6, -r * 3), rnd(.9, 1.5), rnd(2, 3), [36, 32, 28], {g: 700, floor: rnd(10, 30), trail: 1}); // обломки с дымным следом
  for (let i = 0; i < Math.min(60, r / 2.5); i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * r * 4; part(x, y, Math.cos(a) * s, Math.sin(a) * s * .7 - r, rnd(.2, .45), rnd(3, 7) * r / 50, col ? [200, 80, 255] : [255, ri(120, 200), 40], {add: 1, drag: 4, grow: -8}); }
  for (let i = 0; i < Math.min(26, r / 7); i++) smoke(x + rnd(-r / 3, r / 3), y - rnd(0, r / 3), rnd(7, 12) * r / 60, rnd(1, 2.2));
  for (let i = 0; i < Math.min(20, r / 8); i++) part(x, y, rnd(-1, 1) * r * 4, rnd(-r * 7, -r * 2), rnd(.6, 1.2), rnd(1.5, 3), [40, 36, 30], {g: 900, floor: 30});
  if (y > -14) decal(x, y + 6, r * .7, 'scorch');
  B.shake = Math.min(14, B.shake + r / 16);
  sfx(big ? 'bigboom' : 'boom', x);
}

// ---------- стрельба ----------
function arc(kind, m, tx, ty, dmg, side, src, r, delay) {
  const g = kind === 'acid' ? 650 : 520, dist = Math.abs(tx - m.x);
  const T = clamp(dist / (kind === 'acid' ? 330 : 360), .45, 2.3);
  B.proj.push({k: kind, x: m.x, y: m.y, vx: (tx - m.x) / T, vy: (ty - m.y) / T - .5 * g * T, g, T, t: 0, arc: 1, dmg, side, src, r, ground: 1, delay: delay || 0});
}
function shoot(kind, m, t, dmg, side, src, o) {
  o = o || {};
  const p = aimPt(t);
  switch (kind) {
    case 'bullet':
      damage(t, dmg, src);
      B.fx.push({k: 'tracer', x: m.x, y: m.y, x2: p.x + rnd(-4, 4), y2: p.y + rnd(-4, 4), t: 0, life: .07, c: side ? '#b8ff70' : '#ffe9a0'});
      part(p.x, p.y, rnd(-60, 60), rnd(-80, 0), .18, 1.8, [255, 220, 120], {add: 1});
      if (!side && !src.def.fly && !src.isTurret && !src.def.mech) part(m.x - 10, m.y + 2, rnd(-40, -10) * dirOf(src), rnd(-120, -60), .5, 1.6, [210, 170, 60], {g: 800, floor: src.y});
      break;
    case 'rocket': for (let i = 0; i < (o.salvo || 1); i++) B.proj.push({k: 'rocket', x: m.x, y: m.y + i * 3, tgt: t, tx: p.x, ty: p.y, sp: 300, dmg, side, src, r: o.splash || 55, ground: 1, air: !t.isBase && t.def.fly, delay: i * .16}); break;
    case 'shell': B.proj.push({k: 'shell', x: m.x, y: m.y, tgt: t, tx: p.x, ty: p.y, sp: 1400, dmg, side, src, r: o.splash || 75, ground: 1}); break;
    case 'flak': B.proj.push({k: 'flak', x: m.x, y: m.y, tgt: t, tx: p.x, ty: p.y, sp: 950, dmg, side, src, r: o.flakR || 44}); break;
    case 'grenade': arc('mortar', m, p.x, t.isBase ? 10 : t.y - 2, dmg, side, src, o.splash || 38); B.proj[B.proj.length - 1].k = 'grenade'; break;
    case 'plasma': B.proj.push({k: 'plasma', x: m.x, y: m.y, tgt: t, tx: p.x, ty: p.y, sp: 430, dmg, side, src, r: o.splash || 0}); break;
    case 'acid': case 'mortar': {
      const ty = t.isBase ? 10 : t.y - (t.def.fly ? 0 : 4), n = o.salvo || 1;
      for (let i = 0; i < n; i++) arc(kind, m, p.x + (n > 1 ? rnd(-55, 55) : 0), ty, dmg, side, src, o.splash || 34, i * .15);
      break;
    }
    case 'salvo': {
      const ty = t.isBase ? 10 : t.y;
      for (let i = 0; i < (o.salvo || 6); i++) {
        const tx = p.x + rnd(-60, 60), dist = Math.abs(tx - m.x), T = clamp(dist / 420, .9, 1.8);
        B.proj.push({k: 'mrocket', x: m.x, y: m.y, vx: (tx - m.x) / T, vy: (ty - m.y) / T - .5 * 480 * T, g: 480, T, t: 0, arc: 1, dmg, side, src, r: o.splash || 50, ground: 1, delay: i * .14});
      }
      break;
    }
    case 'beam':
      B.fx.push({k: 'beam', x: m.x, y: m.y, x2: p.x, y2: p.y, t: 0, life: .45});
      splash(p.x, p.y, o.splash || 90, dmg, side, src, false);
      explode(p.x, p.y, 45, '#ff40ff');
      break;
  }
}
function rail(u) {
  const m = muzzle(u), dir = dirOf(u), r = u.def.range;
  let k = 1;
  const hits = B.units.filter(e => e.side !== u.side && !e.dead && !e.def.fly && e.drop <= 0 && (e.x - u.x) * dir > -10 && (e.x - u.x) * dir < r).sort((a, b) => (a.x - b.x) * dir);
  for (const e of hits) { damage(e, u.dmg * k, u); k *= .85; part(e.x, e.y - e.def.h * .5, rnd(-60, 60), rnd(-90, -20), .3, 2.5, [150, 220, 255], {add: 1}); }
  const bx = u.side ? X0 : X1;
  if (Math.abs(bx - u.x) < r) damage(BT[1 - u.side], u.dmg * k, u);
  B.fx.push({k: 'rail', x: m.x, y: m.y, x2: m.x + dir * r, y2: m.y + 6, t: 0, life: .35});
  B.shake = Math.min(14, B.shake + 3);
}
function fire(u, t) {
  const d = u.def, m = muzzle(u);
  u.rec = 1; u.flash = .07; u.fired = (u.fired || 0) + 1;
  if (d.cloak) u.vis = 2;
  if (d.fire === 'rail') { rail(u); sfx('rail', u.x); return; }
  if (d.fire === 'kamikaze') { // FPV-дрон врезается и взрывается
    const p = aimPt(t); splash(p.x, p.y, d.splash, u.dmg, u.side, u, false);
    explode(p.x, p.y, d.splash, '#ffb050'); sfx('boom', u.x); u.boom = 1; kill(u); return;
  }
  if (d.fire === 'flame') {
    const dir = dirOf(u);
    for (const e of B.units) {
      if (e.side === u.side || e.dead || e.def.fly || e.drop > 0) continue;
      const dx = (e.x - u.x) * dir;
      if (dx > -10 && dx < d.range + e.def.w / 2) { damage(e, u.dmg, u); if (d.burn) { e.burn = 3; e.burnD = d.burn * u.dmg / d.dmg; } }
    }
    if (t.isBase) damage(t, u.dmg, u);
    for (let i = 0; i < 3; i++) part(m.x, m.y, dir * rnd(260, 360), rnd(-40, 30), rnd(.25, .4), rnd(3, 5), [255, ri(110, 190), 40], {add: 1, grow: 20, drag: 2.5});
    if (R() < .3) smoke(m.x + dir * 70, m.y - 10, 6, 1, [50, 46, 42]);
    sfx('flame', u.x);
    return;
  }
  if (!d.fire) { // ближний бой
    damage(t, u.dmg, u);
    const p = aimPt(t);
    B.fx.push({k: 'slash', x: p.x, y: p.y, dir: dirOf(u), t: 0, life: .18, s: d.w / 20});
    sfx('bite', u.x);
    return;
  }
  if (u.id === 'shield') { // дробовик: основной выстрел и картечь по соседям
    for (const e of B.units) if (e !== t && e.side !== u.side && !e.dead && !e.def.fly && Math.abs(e.x - (t.x || u.x)) < 28) damage(e, u.dmg * .5, u);
  }
  let dmg = u.dmg;
  if (d.crit && R() < d.crit) { dmg *= 2; if (!t.isBase) B.fx.push({k: 'text', x: t.x, y: t.y - t.alt - t.def.h - 6, s: 'КРИТ', c: '#ff9050', t: 0, life: .8}); }
  if (d.bash && u.bashCd <= 0 && !t.isBase && Math.abs(t.x - u.x) < 55 && !t.def.boss) { t.stun = Math.max(t.stun, 1); u.bashCd = 4; u.lunge = .25; B.fx.push({k: 'ring', x: t.x, y: t.y - t.def.h * .5, r: 22, t: 0, life: .25}); }
  shoot(d.fire, m, t, dmg, u.side, u, {splash: d.splash, salvo: d.salvo});
  if (B.mode !== 'demo' || R() < .5) fireFx(u, m);
  if (d.pierce && d.fire === 'bullet' && !t.isBase) {
    const dir = dirOf(u), nx = B.units.find(e => e !== t && e.side !== u.side && !e.dead && canHit(u, e) && (e.x - t.x) * dir > 0 && (e.x - t.x) * dir < 260);
    if (nx) { damage(nx, dmg * .7, u); B.fx.push({k: 'tracer', x: t.x, y: t.y - t.alt - t.def.h * .55, x2: nx.x, y2: nx.y - nx.alt - nx.def.h * .55, t: 0, life: .08, c: '#ffe9a0'}); }
  }
  if (d.grenade && ++u.shots % d.grenade === 0) { shoot('grenade', {x: m.x, y: m.y + 2}, t, u.dmg * 2.6, u.side, u, {splash: 40}); sfx('mortar', u.x); }
  sfx(d.snd || d.fire, u.x);
}

// дым, гильзы, реактивная струя — чтобы выстрел ощущался
function fireFx(u, m) {
  const d = u.def, dir = dirOf(u);
  if (u.id === 'rpg') { // струя назад из раструба
    const bx = m.x - dir * 30 * (d.sc || 1), by = m.y + 1;
    for (let i = 0; i < 5; i++) part(bx, by, -dir * rnd(80, 200), rnd(-30, 20), rnd(.4, .8), rnd(4, 7), [190, 182, 168], {grow: 14, drag: 2.4, smoke: 1});
    part(bx, by, -dir * 120, 0, .12, 9, [255, 200, 120], {add: 1, grow: -20});
  } else if (d.fire === 'shell' || d.arty) { // облако у дульного тормоза и пыль под танком
    for (let i = 0; i < 6; i++) part(m.x + dir * rnd(-4, 10), m.y + rnd(-4, 4), dir * rnd(20, 90) + rnd(-30, 30), rnd(-50, 20), rnd(.6, 1.2), rnd(5, 8), [170, 164, 150], {grow: 16, drag: 1.8, smoke: 1});
    for (let i = 0; i < 4; i++) part(u.x + rnd(-30, 30), u.y - 2, rnd(-40, 40), rnd(-30, -8), rnd(.5, .9), rnd(4, 6), [130, 116, 92], {grow: 10, drag: 2, smoke: 1});
  } else if (d.fire === 'salvo' || (d.fire === 'rocket' && d.mech)) {
    for (let i = 0; i < 4; i++) part(m.x - dir * rnd(10, 40), m.y + rnd(-3, 6), -dir * rnd(30, 100), rnd(-30, 10), rnd(.6, 1.1), rnd(5, 8), [184, 176, 160], {grow: 14, drag: 2, smoke: 1});
  } else if (d.fire === 'bullet' && !d.mech && !d.fly && (u.id === 'sniper' || u.id === 'shield') && QUAL) {
    for (let i = 0; i < 2; i++) part(m.x + dir * 4, m.y, dir * rnd(10, 40), rnd(-20, 5), .5, 2.5, [190, 186, 176], {grow: 8, drag: 2, smoke: 1});
  }
}

// босс переходит в новую фазу
function bossPhase(u, ph) {
  u.phase = (u.phase || 0) + 1; u.def = Object.assign({}, u.def, ph.set); if (ph.over) u.over = 1;
  banner(ph.n, ph.s, 'bad'); sfx('roar', u.x); B.shake = Math.min(24, B.shake + 12);
  explode(u.x, u.y - u.def.h * .6, 70, u.id === 'queen' ? '#a0ff50' : '#ff40ff');
  if (ph.plates) for (let i = 0; i < 14; i++) part(u.x + rnd(-50, 50), u.y - rnd(90, 150), rnd(-160, 160), rnd(-260, -60), rnd(1.2, 2), rnd(5, 9), [40, 22, 52], {g: 700, floor: u.y + rnd(0, 20)});
  if (ph.summon) for (const [id, n] of ph.summon) for (let i = 0; i < n; i++) { const c = spawn(1, id, u.x + rnd(-60, 80), true); c.y = clamp(u.y + rnd(-10, 10), 4, 32); if (c.def.fly) c.alt = rnd(110, 160); }
  if (ph.stun) {
    B.fx.push({k: 'emp', x: u.x, y: 10, r: ph.stun[0], t: 0, life: 1});
    for (const e of B.units) if (e.side !== u.side && !e.dead && Math.abs(e.x - u.x) < ph.stun[0]) e.stun = Math.max(e.stun, ph.stun[1]);
  }
}
// мины инженеров
function updMines(dt) {
  for (let i = B.mines.length - 1; i >= 0; i--) {
    const m = B.mines[i]; m.t += dt; if (m.arm > 0) { m.arm -= dt; continue; }
    const e = B.units.find(e => e.side === 1 && !e.dead && !e.def.fly && !e.dig && !e.def.nest && e.drop <= 0 && Math.abs(e.x - m.x) < 16 + e.def.w * .3);
    if (e) { splash(m.x, m.y - 4, 55, m.dmg, 0, {def: {anti: 1.5}}, true); explode(m.x, m.y - 4, 40); sfx('boom', m.x); B.mines.splice(i, 1); }
  }
}

// ---------- обновление ----------
function updUnit(u, dt) {
  const d = u.def;
  if (u.dead) {
    u.dead += dt;
    if (u.alt > 0) u.alt = Math.max(0, u.alt - 260 * dt * Math.min(3, u.dead * 3));
    return;
  }
  u.anim += dt; u.hit = Math.max(0, u.hit - dt); u.hcool = (u.hcool || 0) - dt; u.born += dt; u.kick = Math.max(0, u.kick - dt * 5); u.bashCd -= dt; if (u.lunge) u.lunge = Math.max(0, u.lunge - dt);
  if (u.burn > 0) { u.burn -= dt; u.hp -= u.burnD * dt; if (R() < dt * 14) part(u.x + rnd(-8, 8), u.y - u.alt - rnd(4, d.h), rnd(-10, 10), rnd(-60, -30), .4, rnd(2, 4), [255, ri(110, 180), 40], {add: 1, grow: -5}); if (u.hp <= 0) { kill(u); return; } } u.rec = Math.max(0, u.rec - dt * 5); u.flash = Math.max(0, u.flash - dt);
  if (u.shielded) u.shielded = Math.max(0, u.shielded - dt);
  if (u.drop > 0) { u.drop -= 120 * dt; u.alt = Math.max(0, u.drop); return; }
  if (d.phases && u.phase !== d.phases.length) { const ph = d.phases[u.phase || 0]; if (ph && u.hp < u.max * ph.at) bossPhase(u, ph); }
  if (u.dig) { // копатель идёт под землёй к нашей базе
    u.x -= d.digSp * dt; u.walking = true; u.tgt = null;
    if (R() < dt * 14) part(u.x + rnd(-8, 8), u.y - 2, rnd(-30, 30), rnd(-80, -30), .5, rnd(2, 3.5), [110, 92, 70], {g: 400, floor: u.y});
    if (u.x <= u.emergeX) {
      u.dig = 0; u.born = 0; B.shake = Math.min(14, B.shake + 4); sfx('stomp', u.x);
      for (let i = 0; i < 16; i++) part(u.x + rnd(-14, 14), u.y - 4, rnd(-120, 120), rnd(-260, -80), rnd(.5, 1), rnd(2.5, 5), [120, 100, 76], {g: 700, floor: u.y + 2});
      decal(u.x, u.y, 26, 'scorch');
      if (!B.digSeen) { B.digSeen = 1; banner('КОПАТЕЛЬ В ТЫЛУ', 'Пришелец вылез из-под земли у самой базы', 'bad'); }
    }
    return;
  }
  if (d.cargo) { // десантный корабль: сброс на передовую и уход обратно
    if (!u.dropped) {
      let front = X0 + 200; for (const v of B.units) if (v.side === 0 && !v.dead && !v.def.fly) front = Math.max(front, v.x);
      if (u.x <= Math.max(X0 + 420, front - 30)) {
        u.dropped = 1; u.flip = 1;
        for (let i = 0; i < d.cargo; i++) { const c = spawn(1, d.carry, u.x + rnd(-26, 26), true); c.drop = u.alt + rnd(0, 30); c.alt = c.drop; c.y = clamp(u.y + rnd(-8, 8), 4, 32); }
        sfx('plasma', u.x); if (!B.shipSeen) { B.shipSeen = 1; toast('Десант пришельцев на передовой!'); }
      }
    } else { u.x += d.sp * 1.2 * dt; u.walking = true; if (u.x > X1 - 20) u.dead = 99; return; }
  }
  if (d.fire === 'kamikaze') { // FPV снижается к ближайшей цели
    let best = null, bd = 240;
    for (const e of B.units) if (e.side !== u.side && canHit(u, e) && (e.x - u.x) * dirOf(u) > -10) { const ad = Math.abs(e.x - u.x); if (ad < bd) { bd = ad; best = e; } }
    const ta = best ? best.alt + best.def.h * .45 : u.alt0;
    u.alt += (ta - u.alt) * Math.min(1, dt * (best ? 3.5 : 1));
  }
  if (d.cloak) {
    u.vis = Math.max(0, u.vis - dt);
    for (const e of B.units) if (e.side !== u.side && !e.dead && Math.abs(e.x - u.x) < 120 && !e.def.fly) { u.vis = Math.max(u.vis, .4); break; }
  }
  if (u.stun > 0) { u.stun -= dt; u.walking = false; if (d.cloak) u.vis = Math.max(u.vis, .3); if (R() < dt * 8) part(u.x + rnd(-8, 8), u.y - u.alt - rnd(0, d.h), 0, -20, .2, 2, [120, 200, 255], {add: 1}); return; }
  const dir = dirOf(u);
  if (d.heal && (u.hcd -= dt) <= 0) {
    u.hcd = .5; let best = null, br = 1;
    for (const v of B.units) {
      if (v.side !== u.side || v.dead || v === u || v.hp >= v.max || Math.abs(v.x - u.x) > d.healR || (d.fixMech && !v.def.mech)) continue;
      const r = v.hp / v.max; if (r < br) { br = r; best = v; }
    }
    u.healing = best;
    if (best) {
      best.hp = Math.min(best.max, best.hp + d.heal * .5);
      if (d.fixMech) for (let i = 0; i < 2; i++) part(best.x + rnd(-best.def.w * .3, best.def.w * .3), best.y - best.alt - rnd(4, best.def.h * .7), rnd(-60, 60), rnd(-90, -20), .3, 1.6, [255, 220, 120], {add: 1, g: 300}); // искры сварки
      else part(best.x + rnd(-6, 6), best.y - best.alt - best.def.h * .7, 0, -30, .6, 3, u.side ? [255, 90, 230] : [90, 255, 120], {add: 1, plus: 1});
      sfx('heal', u.x);
    }
  }
  if (d.spawn && B.mode !== 'demo' && (u.spT -= dt) <= 0) { // носитель и королева выпускают свиту
    u.spT = d.spawnT;
    let alive = 0; for (const v of B.units) if (v.side === 1 && !v.dead) alive++;
    if (alive < (d.boss ? 55 : 42)) { const n = d.boss ? 2 : 1; for (let i = 0; i < n; i++) { const c = spawn(1, d.spawn, u.x - dir * rnd(10, 30), true); c.y = clamp(u.y + rnd(-6, 6), 4, 32); } part(u.x, u.y - d.h * .4, 0, -40, .5, 8, [150, 255, 90], {add: 1, grow: 20}); }
  }
  if (d.nest) { u.walking = false; u.tgt = null; return; }
  if (d.mine && B.mode !== 'demo' && (u.mineT = (u.mineT == null ? 3 : u.mineT) - dt) <= 0) { // инженер ставит мину перед собой
    u.mineT = d.mine;
    if (B.mines.length < 12) B.mines.push({x: clamp(u.x + dirOf(u) * rnd(30, 70), X0 + 80, X1 - 300), y: clamp(u.y + rnd(-6, 6), 4, 32), arm: 1.2, dmg: d.mineDmg * u.dmg / d.dmg, t: R() * 5});
  }
  u.cd -= dt;
  const tgt = findTarget(u);
  u.tgt = tgt;
  if (d.piv) { // плавное прицеливание оружия
    let want = d.fire === 'salvo' ? .04 : d.arty ? -.2 : u.walking ? .3 : .15;
    if (tgt) {
      const p = tgt.isBase ? {x: tgt.x, y: -60} : {x: tgt.x, y: tgt.y - tgt.alt - tgt.def.h * .55}, px = u.x + dir * d.piv[0], py = u.y - u.alt + d.piv[1] + kneelDY(u);
      want = d.fire === 'salvo' ? (d.turn && u.turn < 1 ? .04 : .35 + clamp(Math.abs(p.x - px) / 1600, 0, .5)) : clamp(Math.atan2(p.y - py, Math.abs(p.x - px) + 1), d.aimMin != null ? d.aimMin : -1.3, d.aimMax != null ? d.aimMax : .5);
    }
    u.aim += (want - u.aim) * Math.min(1, dt * 9);
  }
  if (d.turn) { // «Град» разворачивается кормой к цели и обратно
    const tw = tgt ? 1 : 0, t0 = u.turn || 0;
    u.turn = clamp(t0 + Math.sign(tw - t0) * dt / 1.1, 0, 1); u.face = u.turn > .5 ? -1 : 1;
    if (u.turn !== t0 && R() < dt * 10) part(u.x + rnd(-30, 30), u.y - 1, rnd(-30, 30), rnd(-24, -6), rnd(.5, .9), rnd(3, 5), [124, 110, 88], {grow: 10, drag: 2, smoke: 1});
  }
  if (d.piv && !d.mech && !u.side && u.id !== 'rpg') { // после стрельбы боец меняет магазин
    if (u.rl > 0) { u.rl -= dt; if (tgt) u.rl = 0; }
    else if (!tgt && (u.fired || 0) >= 6) { u.rl = 1.4; u.fired = 0; const sc = d.sc || 1; part(u.x + 7 * sc, u.y - u.alt - 22 * sc + kneelDY(u), rnd(5, 25), -30, 2.4, 1, [40, 38, 30], {g: 700, floor: u.y, mag: 1, rot: .3, vr: rnd(-6, 6), drag: .5}); }
  }
  if (d.kneel) { const kw = !u.walking && (tgt || u.healing) ? 1 : 0; u.kneel = (u.kneel || 0) + (kw - (u.kneel || 0)) * Math.min(1, dt * 6); }
  if (d.w2 && (u.cd2 -= dt) <= 0) { // второе оружие: пулемёт на башне, пушка, ракеты дрона
    const w = d.w2; let best = null, bd = w.range;
    for (const e of B.units) {
      if (e.side === u.side || e.dead || e.drop > 0 || hidden(e) || (e.def.fly && !w.air) || (w.airOnly && !e.def.fly)) continue;
      const ad = Math.abs(e.x - u.x); if (ad < bd) { bd = ad; best = e; }
    }
    if (best) { u.cd2 = w.rate; const m = {x: u.x + dir * d.w * .2, y: u.y - u.alt - d.h * .75}; shoot(w.fire, m, best, w.dmg * u.dmg / d.dmg, u.side, u, {splash: w.splash}); sfx(w.snd, u.x); }
    else u.cd2 = .3;
  }
  let mv = !tgt && !(d.turn && u.turn > 0);
  if (mv && !d.fly) {
    for (const e of B.units) {
      if (e.side === u.side || e.dead || e.def.fly || e.drop > 0 || hidden(e)) continue;
      const ahead = (e.x - u.x) * dir;
      if (ahead > 0 && ahead < (d.w + e.def.w) / 2 + 2) { mv = false; break; }
    }
  }
  if (u.guard) { // охрана улья стоит, пока враг не подошёл или не началась 3-я волна
    if (B.dir.wave >= 3 || B.units.some(e => e.side === 0 && !e.dead && Math.abs(e.x - u.x) < 600)) u.guard = false; else mv = false;
  }
  if (mv) {
    let nx = u.x + d.sp * dir * dt;
    if (u.side === 0) {
      let lim = B.stance === 'hold' ? X0 + 520 : X1 - 15;
      if (d.back) {
        let front = -1;
        for (const v of B.units) if (v.side === 0 && !v.dead && !v.def.back && !v.def.fly && v.x > front) front = v.x;
        if (front > 0) lim = Math.min(lim, front - 90);
      }
      if (nx > lim) nx = u.x > lim ? u.x : lim;
    } else {
      if (nx < X0 + 15) nx = X0 + 15;
      if (d.back) { // глушитель держится за спинами своих
        let front = 1e9;
        for (const v of B.units) if (v.side === 1 && !v.dead && !v.def.back && !v.def.fly && !v.def.nest && !v.guard && !v.dig && v.x < front) front = v.x;
        if (front < 1e9) nx = u.x < front + 90 ? u.x : Math.max(nx, front + 90);
      }
    }
    u.walking = Math.abs(nx - u.x) > 1e-4;
    u.x = nx;
  } else u.walking = false;
  if (u.walking) {
    if (d.mech && !d.fly && R() < dt * 6) smoke(u.x - dir * d.w * .45, u.y - 12, 4, .8, [60, 58, 55]);
    if (d.mech && !d.fly && d.w > 60 && QUAL && R() < dt * 9) part(u.x - dir * d.w * rnd(.2, .45), u.y - 1, -dir * rnd(10, 40), rnd(-26, -6), rnd(.5, .9), rnd(3, 5), [124, 110, 88], {grow: 10, drag: 2, smoke: 1}); // пыль из-под колёс
    if (u.id === 'titan' || u.id === 'brute' || u.id === 'mech' || u.id === 'queen') { u.step += dt; if (u.step > (d.boss ? .9 : .6)) { u.step = 0; B.shake = Math.min(10, B.shake + (d.boss ? 4 : 1.2)); sfx('stomp', u.x); } }
  }
  if (tgt && u.cd <= 0 && (!d.turn || (u.turn >= 1 && u.aim > .3))) { fire(u, tgt); u.cd = d.rate * rnd(.92, 1.08); }
}

function turStats(t) {
  const T = B.tdefs[t.id] || TURRETS[t.id], k = t.lvl - 1;
  return {dmg: T.dmg * (1 + .45 * k) * (1 + .15 * lv('eng')), range: T.range * (1 + .08 * k), rate: T.rate * (1 - .08 * k)};
}
function turMuzzle(t, i) { const s = SLOTS[i], L = TURRETS[t.id].len; return {x: s.x + Math.cos(t.ang) * L, y: s.y - 6 + Math.sin(t.ang) * L}; }
function updTurrets(dt) {
  B.turrets.forEach((t, i) => {
    if (!t) return;
    const T = B.tdefs[t.id] || TURRETS[t.id], st = turStats(t), s = SLOTS[i];
    t.cd -= dt; t.rec = Math.max(0, t.rec - dt * 5); t.lz = Math.max(0, (t.lz || 0) - dt);
    let best = null, bx = 1e9;
    for (const e of B.units) {
      if (e.side !== 1 || e.dead || (e.def.fly ? !T.air : !T.ground) || (hidden(e) && !T.seeCloak)) continue;
      const dx = e.x - s.x;
      if (dx > st.range || (T.minr && dx < T.minr)) continue;
      if (e.x < bx) { bx = e.x; best = e; }
    }
    if (best) {
      const p = {x: best.x, y: best.y - best.alt - best.def.h * .5};
      const ang = T.fire === 'mortar' ? -1.05 : Math.atan2(p.y - s.y, p.x - s.x);
      t.ang += (ang - t.ang) * Math.min(1, dt * (T.fire === 'laser' ? 20 : 10));
      if (t.cd <= 0) {
        t.cd = st.rate;
        const m = turMuzzle(t, i);
        if (T.fire === 'laser') {
          if (best.def.cloak) best.vis = Math.max(best.vis, .5);
          damage(best, st.dmg, {def: T, isTurret: 1});
          t.lz = .15; t.lx = p.x; t.ly = p.y;
          if (R() < .5) part(p.x, p.y, rnd(-70, 70), rnd(-90, 10), .25, 2, [255, 120, 100], {add: 1});
        } else {
          t.rec = 1;
          shoot(T.fire, m, best, st.dmg, 0, {def: T, isTurret: 1, x: s.x, y: s.y}, {splash: T.splash, salvo: T.salvo, flakR: T.flakR});
          B.fx.push({k: 'mflash', x: m.x, y: m.y, t: 0, life: .06, s: T.fire === 'bullet' ? 1 : 1.6});
        }
        sfx(T.snd, s.x);
      }
    } else t.ang += (-.12 - t.ang) * Math.min(1, dt * 2);
  });
}
function updSpire(dt) {
  const sp = B.spire, sx = X1 + 72, sy = -262;
  sp.cd -= dt; sp.flash = Math.max(0, sp.flash - dt);
  if (sp.cd > 0 || B.over) return;
  let best = null, bd = 430;
  for (const e of B.units) if (e.side === 0 && !e.dead && e.drop <= 0) { const d = X1 - e.x; if (d < bd) { bd = d; best = e; } }
  if (!best) return;
  sp.cd = Math.max(1.1, 2.1 - (B.M.L || 1) * .045); sp.flash = .3;
  shoot('plasma', {x: sx, y: sy}, best, 32 * (B.M.dmm || 1), 1, {def: {}}, {splash: 40});
  sfx('plasma', sx);
}
function updProj(dt) {
  for (let i = B.proj.length - 1; i >= 0; i--) {
    const p = B.proj[i];
    if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0 && p.k === 'mrocket') sfx('rocket', p.x); continue; }
    p.t = (p.t || 0) + dt;
    let hit = false;
    if (p.arc) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ang = Math.atan2(p.vy, p.vx);
      if (p.t >= p.T) hit = true;
      if (p.k === 'acid' && R() < .5) part(p.x, p.y, 0, 0, .3, 2.5, [150, 255, 60], {add: 1, grow: -6});
      if (p.k === 'mrocket' && R() < .7) smoke(p.x, p.y, 3, .6, [150, 145, 135]);
      if (p.k === 'bomb' && p.y > 14) hit = true;
    } else {
      if (p.tgt && !p.tgt.isBase && !p.tgt.dead) { p.tx = p.tgt.x; p.ty = p.tgt.y - p.tgt.alt - p.tgt.def.h * .55; }
      if (p.k === 'rocket') { p.sp = Math.min(720, p.sp + 1100 * dt); if (R() < .8) smoke(p.x, p.y, 3, .7, [150, 145, 135]); }
      if (p.k === 'missile') { if (R() < .9) smoke(p.x, p.y, 6, 1.2, [170, 165, 155]); }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), st = p.sp * dt;
      p.ang = Math.atan2(dy, dx);
      if (d <= st + 6) { p.x = p.tx; p.y = p.ty; hit = true; } else { p.x += dx / d * st; p.y += dy / d * st; }
      if (p.k === 'plasma' && R() < .6) part(p.x, p.y, 0, 0, .25, 3, p.side ? [140, 255, 90] : [120, 220, 255], {add: 1, grow: -8});
    }
    if (p.t > 6) hit = true;
    if (hit) { impact(p); B.proj.splice(i, 1); }
  }
}
function impact(p) {
  switch (p.k) {
    case 'rocket': case 'shell': case 'mortar': case 'bomb': case 'mrocket': case 'grenade':
      explode(p.x, p.y, p.k === 'rocket' || p.k === 'mrocket' || p.k === 'grenade' ? p.r * .8 : p.r);
      splash(p.x, p.y, p.r, p.dmg, p.side, p.src, !p.air);
      break;
    case 'missile':
      explode(p.x, p.y, 150); explode(p.x - 60, p.y - 20, 70); explode(p.x + 60, p.y - 20, 70);
      splash(p.x, p.y - 60, p.r, p.dmg, p.side, p.src, false);
      B.shake = 16;
      break;
    case 'acid':
      for (let i = 0; i < 10; i++) part(p.x, p.y, rnd(-90, 90), rnd(-140, -20), rnd(.3, .6), rnd(2, 3.5), [150, 255, 60], {g: 600, add: 1, floor: 34});
      decal(p.x, p.y, 14, 'goo');
      splash(p.x, p.y, p.r, p.dmg, p.side, p.src, true);
      break;
    case 'plasma':
      if (p.tgt && (p.tgt.isBase || (!p.tgt.dead && Math.abs(p.tgt.x - p.x) < 40))) damage(p.tgt, p.dmg, p.src);
      if (p.r) { for (const e of B.units) if (e.side !== p.side && e !== p.tgt && !e.dead && !e.def.fly && Math.abs(e.x - p.x) < p.r) damage(e, p.dmg * .5, p.src); B.fx.push({k: 'ring', x: p.x, y: p.y, r: p.r, t: 0, life: .3}); }
      B.fx.push({k: 'flash', x: p.x, y: p.y, r: 26, t: 0, life: .15, c: p.side ? '#90ff60' : '#80d0ff'});
      for (let i = 0; i < 6; i++) part(p.x, p.y, rnd(-80, 80), rnd(-80, 80), .3, 2, p.side ? [150, 255, 90] : [120, 220, 255], {add: 1});
      break;
    case 'flak':
      if (p.tgt && !p.tgt.dead && !p.tgt.isBase) damage(p.tgt, p.dmg, p.src);
      for (const e of B.units) if (e.side === 1 && !e.dead && e.def.fly && e !== p.tgt && Math.hypot(e.x - p.x, e.y - e.alt - p.y) < p.r) damage(e, p.dmg * .5, p.src);
      B.fx.push({k: 'flash', x: p.x, y: p.y, r: 30, t: 0, life: .12, c: '#ffd080'});
      smoke(p.x, p.y, 7, .9, [40, 38, 36]);
      break;
  }
}
function updJets(dt) {
  for (let i = B.jets.length - 1; i >= 0; i--) {
    const j = B.jets[i]; j.x += 980 * dt;
    while (j.bombs > 0 && j.x >= j.next) {
      B.proj.push({k: 'bomb', x: j.x, y: j.y + 12, vx: 420, vy: 60, g: 900, T: 9, t: 0, arc: 1, dmg: (j.dmg || 150) * (1 + .1 * lv('ammo')), side: 0, src: {def: {}}, r: 72});
      j.next += j.step; j.bombs--;
    }
    if (j.x > j.tx + 2400) B.jets.splice(i, 1);
  }
}
function updFx(dt) {
  for (let i = B.fx.length - 1; i >= 0; i--) { const f = B.fx[i]; f.t += dt; if (f.t >= f.life) B.fx.splice(i, 1); }
  for (let i = B.parts.length - 1; i >= 0; i--) {
    const p = B.parts[i]; p.t += dt;
    if (p.t >= p.life) { B.parts.splice(i, 1); continue; }
    if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.size = Math.max(.2, p.size + p.grow * dt);
    if (p.trail && p.y < (p.floor || 0) - 2 && R() < dt * 30) part(p.x, p.y, rnd(-8, 8), rnd(-20, -5), rnd(.5, .9), rnd(2, 3.5), [72, 66, 60], {grow: 7, drag: 1.5, smoke: 1});
    if (p.floor != null && p.y > p.floor) { p.y = p.floor; p.vy *= -.25; p.vx *= .5; }
    if (p.vr) { p.rot += p.vr * dt; if (p.floor != null && p.y >= p.floor - .5) { p.vr *= .8; p.vx *= .9; } }
  }
  for (const d of B.decals) d.t += dt;
  B.shake = Math.max(0, B.shake - dt * 22);
  for (const b of B.base) b.hit = Math.max(0, b.hit - dt);
}
function baseSmoke(dt) {
  if ((B.smokeT -= dt) > 0) return;
  B.smokeT = .12;
  B.base.forEach((b, i) => {
    const r = b.hp / b.max;
    if (B.mode === 'demo' || r > .6 || (i === 1 && B.M.endless)) return;
    const x = i ? X1 + rnd(20, 200) : rnd(10, 190), y = -rnd(40, 200);
    if (R() < .6) smoke(x, y, rnd(8, 14), rnd(1.5, 2.6), [50, 48, 46]);
    if (r < .35 && R() < .7) part(x, y, rnd(-10, 10), rnd(-60, -30), rnd(.3, .6), rnd(4, 7), [255, ri(120, 180), 40], {add: 1, grow: -6});
  });
}

// ---------- ИИ пришельцев ----------
function pickAlien() {
  const D = B.dir, cnt = id => B.units.filter(u => u.id === id && !u.dead).length + D.queue.filter(q => q === id).length + (D.next === id ? 1 : 0);
  const pool = B.M.pool.filter(p => D.wave >= p[2] && (!ALIENS[p[0]].cap || cnt(p[0]) < ALIENS[p[0]].cap));
  let tot = 0; for (const p of pool) tot += p[1];
  let r = R() * tot; for (const p of pool) { r -= p[1]; if (r <= 0) return p[0]; }
  return pool[0][0];
}
function director(dt) {
  const D = B.dir, M = B.M;
  if ((D.start -= dt) > 0) return;
  let alive = 0; for (const u of B.units) if (u.side === 1 && !u.dead) alive++;
  let near = false; for (const u of B.units) if (u.side === 0 && !u.dead && u.x > X1 - 450) { near = true; break; }
  D.budget += dt * M.rate * Math.min(2, 1 + B.t / 320) * (near ? 1.3 : 1);
  D.waveT -= dt;
  if (D.waveT <= 0) {
    D.wave++; D.waveT = M.waveGap;
    const n = M.endless ? Math.round(3 + D.wave * 1.7) : Math.round((3 + Math.min(D.wave, 12) * 1.3) * (1 + ((M.L || 1) - 1) * .03));
    for (let i = 0; i < n; i++) D.queue.push(pickAlien());
    if (M.endless) { if (D.wave % 8 === 0) D.queue.push('titan'); if (D.wave % 20 === 0) D.queue.push('queen'); }
    else for (const [id, w] of M.boss) if (D.wave === w) D.queue.push(id);
    if (B.mode !== 'demo') {
      const evo = M.pool.filter(p => p[2] === D.wave && D.wave > 0).map(p => ALIENS[p[0]].n);
      if (M.pods && D.wave % (M.endless ? 4 : 3) === 0) { launchPods(2 + ((M.L || 1) >= 14 ? 1 : 0)); banner(`ВОЛНА ${D.wave}`, 'Капсулы пришельцев падают за линией фронта!', 'bad'); }
      else if (evo.length) banner(`ВОЛНА ${D.wave}`, `Улей эволюционирует: ${evo.join(', ')}`, 'bad');
      else banner(`ВОЛНА ${D.wave}`, 'Пришельцы идут в атаку!');
      if (evo.length && M.pods && D.wave % (M.endless ? 4 : 3) === 0) toast(`Улей эволюционирует: ${evo.join(', ')}`);
      sfx('siren');
    }
  }
  if (!M.endless && !M.demo && !D.rage && B.base[1].hp < B.base[1].max * .3) {
    D.rage = true; for (let i = 0; i < 6; i++) D.queue.push(pickAlien());
    banner('УЛЕЙ В ЯРОСТИ', 'Пришельцы бросают все силы на защиту', 'bad');
  }
  if (D.queue.length && (D.qt -= dt) <= 0 && (alive < 50 || ALIENS[D.queue[0]].boss)) {
    const id = D.queue.shift(); spawn(1, id); D.qt = .5;
    if (id === 'titan') banner('ТИТАН ПРОБУДИЛСЯ', 'Сосредоточьте огонь гранатомётов и техники', 'bad');
    if (id === 'queen') banner('КОРОЛЕВА УЛЬЯ', 'Она ведёт рой лично. Всем огонь!', 'bad');
  }
  if (alive > 48) return;
  if (!D.next) D.next = pickAlien();
  if (D.budget >= ALIENS[D.next].cost) { D.budget -= ALIENS[D.next].cost; spawn(1, D.next); D.next = null; }
}
function demoAI(dt) {
  if ((B.demoT -= dt) > 0) return;
  B.demoT = 1.3;
  let n = 0; for (const u of B.units) if (u.side === 0 && !u.dead) n++;
  if (n < 16) spawn(0, pick(['rifle', 'rifle', 'rifle', 'rpg', 'mg', 'sniper', 'shield', 'drone', 'apc', 'tank', 'exo', 'medic', 'heli', 'mech', 'mlrs']));
}

// ---------- снабжение с воздуха ----------
const DROP_KINDS = [['money', 4], ['repair', 2], ['cool', 2], ['squad', 2]];
function frontX() { let f = X0 + 350; for (const u of B.units) if (u.side === 0 && !u.dead && !u.def.fly) f = Math.max(f, u.x); return f; }
function spawnDrop() {
  const x = clamp(rnd(X0 + 260, Math.max(X0 + 420, frontX() + 120)), X0 + 260, X1 - 650);
  let tot = 0; for (const k of DROP_KINDS) tot += k[1];
  let r = R() * tot, kind = 'money'; for (const k of DROP_KINDS) { r -= k[1]; if (r <= 0) { kind = k[0]; break; } }
  B.planes.push({x: Math.min(x - 1100, camX - 250), y: -380, tx: x, kind, dropped: false});
}
function collectDrop(c, byTap) {
  if (c.gone) return; c.gone = true; B.supplies++;
  const L = B.M.L || 10, y = c.y - 30;
  if (c.kind === 'money') { const v = 80 + 12 * L; B.money += v; B.fx.push({k: 'text', x: c.x, y, s: `+${v} ₵`, c: '#ffd860', t: 0, life: 1.4, big: 1}); }
  else if (c.kind === 'repair') { const b = B.base[0], v = Math.round(b.max * .12); b.hp = Math.min(b.max, b.hp + v); B.fx.push({k: 'text', x: c.x, y, s: `База +${v}`, c: '#90ff80', t: 0, life: 1.4, big: 1}); }
  else if (c.kind === 'cool') { for (const k in B.abil) B.abil[k] = Math.max(0, B.abil[k] - 20); B.fx.push({k: 'text', x: c.x, y, s: 'Перезарядка −20 с', c: '#80d0ff', t: 0, life: 1.4, big: 1}); }
  else { for (let i = 0; i < 3; i++) { const u = spawn(0, i ? 'rifle' : 'rpg', c.x - i * 14); u.born = 0; } B.fx.push({k: 'text', x: c.x, y, s: 'Отряд прибыл', c: '#d8f0a0', t: 0, life: 1.4, big: 1}); }
  B.fx.push({k: 'flash', x: c.x, y: c.y - 8, r: 40, t: 0, life: .3, c: '#ffe080'});
  sfx('buy');
}
function updDrops(dt) {
  if (B.mode === 'demo') return;
  if (!B.over && (B.dropT -= dt) <= 0) { B.dropT = rnd(58, 80); spawnDrop(); }
  for (let i = B.planes.length - 1; i >= 0; i--) {
    const p = B.planes[i]; p.x += 620 * dt;
    if (!p.dropped && p.x >= p.tx) { p.dropped = true; B.drops.push({x: p.tx, y: p.y + 20, kind: p.kind, t: 0, life: 30, landed: false}); }
    if (p.x > p.tx + 2200) B.planes.splice(i, 1);
  }
  for (let i = B.drops.length - 1; i >= 0; i--) {
    const c = B.drops[i]; c.t += dt;
    if (!c.landed) { c.y += 62 * dt; if (c.y >= 18) { c.y = 18; c.landed = true; smoke(c.x, 16, 6, .8, [140, 130, 110]); } }
    else for (const u of B.units) {
      if (u.dead || u.def.fly || u.drop > 0 || Math.abs(u.x - c.x) > 22) continue;
      if (u.side === 0) { collectDrop(c); break; }
      if (!u.def.nest) { c.gone = true; explode(c.x, 14, 24); toast('Пришельцы уничтожили груз снабжения'); break; }
    }
    if (c.gone || c.t > c.life) B.drops.splice(i, 1);
  }
}
// ---------- капсулы пришельцев ----------
function launchPods(n) {
  const fx = Math.min(frontX(), X1 - 900);
  for (let i = 0; i < n; i++) B.pods.push({x: clamp(rnd(X0 + 380, fx + 60), X0 + 380, X1 - 900), y: -900 - i * 180, vy: 760});
}
function updPods(dt) {
  for (let i = B.pods.length - 1; i >= 0; i--) {
    const p = B.pods[i]; p.y += p.vy * dt;
    if (R() < .8) part(p.x + rnd(-3, 3), p.y - 18, rnd(-10, 10), rnd(-80, -40), .4, rnd(3, 6), [150, 255, 80], {add: 1, grow: -6});
    if (p.y >= 12) {
      explode(p.x, 10, 48, '#80ff40'); decal(p.x, 20, 40, 'goo');
      for (const u of B.units) if (u.side === 0 && !u.dead && !u.def.fly && Math.abs(u.x - p.x) < 70) damage(u, 45 * (B.M.dmm || 1), {def: {}});
      const pool = B.M.pool.filter(q => !ALIENS[q[0]].fly && q[0] !== 'carrier').map(q => q[0]);
      for (let k = 0; k < 3; k++) { const a = spawn(1, pick(pool), p.x + (k - 1) * 18); a.y = clamp(16 + (k - 1) * 8, 4, 32); a.born = 0; }
      B.pods.splice(i, 1);
    }
  }
}
// ---------- фон: вспышки артиллерии, самолёты, горящие обломки ----------
function updAmbience(dt) {
  if ((B.ambT -= dt) <= 0) { B.ambT = rnd(1.2, 3.8); B.amb.push({sx: R(), t: 0, life: rnd(.35, .7), s: rnd(.6, 1.4)}); if (R() < .35 && B.mode !== 'demo') setTimeout(() => sfx('stomp'), 600); }
  for (let i = B.amb.length - 1; i >= 0; i--) { const a = B.amb[i]; a.t += dt; if (a.t > a.life) B.amb.splice(i, 1); }
  if ((B.jetT -= dt) <= 0) { B.jetT = rnd(14, 30); B.bgJets.push({x: -0.1, y: rnd(.12, .32), v: rnd(.1, .16), dir: R() < .5 ? 1 : -1, s: rnd(.7, 1.1)}); }
  for (let i = B.bgJets.length - 1; i >= 0; i--) { const j = B.bgJets[i]; j.x += j.v * dt; if (j.x > 1.2) B.bgJets.splice(i, 1); }
  if ((B.emitT -= dt) <= 0) {
    B.emitT = .12;
    for (const p of bg.back) {
      if (p.x < camX - 60 || p.x > camX + viewW + 60) continue;
      if ((p.t === 'car' && p.v > .65) || (p.t === 'barrels' && p.v > .6)) {
        part(p.x + rnd(-8, 8), -16, rnd(-8, 8), rnd(-50, -25), rnd(.3, .5), rnd(3, 5), [255, ri(110, 170), 40], {add: 1, grow: -6});
        if (R() < .5) smoke(p.x + rnd(-6, 6), -24, rnd(5, 8), rnd(1.6, 2.6), [46, 42, 38]);
      }
    }
  }
}

// ---------- приказы и способности ----------
function deploy(id) {
  if (!B || B.over || B.paused || !B.ul.units.includes(id)) return false;
  const d = UNITS[id];
  if (d.tier > B.tier) { sfx('deny'); toast(`${d.n}: нужен уровень базы ${ROMAN_N[d.tier]} — кнопка «База» слева внизу`); return false; }
  if ((B.cards[id] || 0) > 0) { sfx('deny'); return false; }
  if (B.money < d.cost) { sfx('deny'); flashMoney(); return false; }
  let n = 0; for (const u of B.units) if (u.side === 0 && !u.dead) n++;
  if (n >= 32) { toast('Достигнут лимит войск'); sfx('deny'); return false; }
  B.money -= d.cost; B.spent += d.cost;
  B.cards[id] = d.cd * (1 - .1 * lv('train'));
  spawn(0, id); sfx('deploy');
  return true;
}
function cast(id, x) {
  if (!B || B.over || (B.abil[id] || 0) > 0) return false;
  const A = B.adefs[id];
  if (A.cost && B.money < A.cost) { sfx('deny'); flashMoney(); toast(`Нужно ₵${Math.round(A.cost)} на пуск`); return false; }
  if (A.cost) { B.money -= A.cost; B.spent += A.cost; }
  B.abil[id] = A.cd;
  if (id === 'air') {
    x = clamp(x, X0 + 120, X1);
    const start = Math.min(x - A.r - 900, camX - 300);
    B.jets.push({x: start, y: -340, tx: x, next: x - A.r - 160, step: (A.r * 2) / (A.bombs - 1), bombs: A.bombs, dmg: A.dmg});
    B.fx.push({k: 'target', x, r: A.r, t: 0, life: 1.6, c: '#ff8040'});
    sfx('jet', x);
  } else if (id === 'emp') {
    B.fx.push({k: 'emp', x, y: 10, r: A.r, t: 0, life: .8});
    for (const e of B.units) if (e.side === 1 && !e.dead && Math.abs(e.x - x) < A.r) {
      e.stun = e.def.boss ? 2 : A.stun; damage(e, A.dmg, null);
      B.fx.push({k: 'bolt', x: x, y: -180, x2: e.x, y2: e.y - e.alt - e.def.h * .5, t: 0, life: .3, seed: R()});
    }
    B.shake = Math.min(14, B.shake + 6); sfx('emp');
  } else if (id === 'reinf') {
    let front = X0 + 160;
    for (const u of B.units) if (u.side === 0 && !u.dead && !u.def.fly) front = Math.max(front, u.x);
    front = Math.min(front - 40, X1 - 300);
    for (let i = 0; i < A.cnt + A.rpg; i++) { const u = spawn(0, i < A.rpg ? 'rpg' : 'rifle', front - i * 28 + rnd(-8, 8)); u.drop = 300 + i * 34; u.alt = u.drop; }
    sfx('jet', front);
  } else if (id === 'missile') {
    x = clamp(x, X0 + 120, X1 + 60);
    for (let i = 0; i < A.cnt; i++) { const tx = x + (A.cnt > 1 ? (i - 1) * A.r * .9 : 0); B.proj.push({k: 'missile', x: tx - 700, y: -1100 - i * 260, tx, ty: 18, sp: 1500, dmg: A.dmg * (1 + .1 * lv('ammo')), side: 0, src: {def: {}}, r: A.r}); }
    B.fx.push({k: 'target', x, r: A.r, t: 0, life: 1.1, c: '#ff4040'});
    sfx('jet', x);
  } else if (id === 'nuke') {
    x = clamp(x, X0 + 300, X1 + 120);
    B.nukes.push({x, t: 0, r: A.r, dmg: A.dmg});
    banner('ЯДЕРНЫЙ ПУСК', 'Всем в укрытие!', 'bad'); sfx('siren');
    B.fx.push({k: 'target', x, r: A.r, t: 0, life: 3.2, c: '#ff3030'});
  }
  return true;
}
// ядерная ракета: старт из шахты за базой, полёт по дуге, взрыв
function updNukes(dt) {
  for (let i = B.nukes.length - 1; i >= 0; i--) {
    const n = B.nukes[i]; n.t += dt;
    if (n.t < 1.3) { n.mx = 40 + n.t * 60; n.my = -n.t * n.t * 700; if (R() < .9) smoke(n.mx, n.my + 20, 8, 1.6, [200, 196, 186]); }
    else if (n.t < 3) { const k = (n.t - 1.3) / 1.7; n.mx = n.x - 500 * (1 - k); n.my = -1300 * (1 - k) * (1 - k) + 16 * k; }
    if (n.t >= 3) { nukeBlast(n); B.nukes.splice(i, 1); }
  }
}
function nukeBlast(n) {
  const {x, r} = n;
  B.flash = 1; B.shake = 30; sfx('nuke'); sfx('bigboom', x);
  B.fx.push({k: 'nuke', x, r, t: 0, life: 9});
  for (let i = 0; i < 70; i++) { const a = rnd(Math.PI, Math.PI * 2), s = rnd(100, 600); part(x, 0, Math.cos(a) * s, Math.sin(a) * s * .6, rnd(.6, 1.6), rnd(4, 10), [255, ri(140, 230), ri(40, 120)], {add: 1, drag: 2, grow: -4}); }
  for (let i = 0; i < 40; i++) part(x + rnd(-r, r), 10, rnd(-80, 80), rnd(-60, -10), rnd(2, 4), rnd(10, 22), [80, 70, 60], {grow: 14, drag: 1, smoke: 1});
  for (let i = 0; i < 6; i++) decal(x + rnd(-r * .8, r * .8), rnd(8, 30), rnd(60, 110), 'scorch');
  for (const e of B.units) {
    if (e.dead) continue;
    const d = Math.abs(e.x - x); e.blast = B.t; e.blastX = x;
    if (e.side === 1 && d < r) damage(e, n.dmg * (1 - .5 * d / r) + (e.def.boss ? e.max * .25 : 0), {def: {}});
    else if (e.side === 0 && d < r * .35) damage(e, e.max * .6, {def: {}});
  }
  const hd = Math.abs(x - (X1 + 90));
  if (!B.M.endless && hd < r + 160) damage(BT[1], B.base[1].max * .3 * clamp(1 - Math.max(0, hd - 120) / r, 0, 1), {def: {}});
  if (Math.abs(x - X0) < r * .6) damage(BT[0], B.base[0].max * .15, {def: {}});
}
function buildTurret(i, id) {
  const c = turCost(id);
  if (TURRETS[id].tier > B.tier) { sfx('deny'); toast(`${TURRETS[id].n}: нужен уровень базы ${ROMAN_N[TURRETS[id].tier]}`); return false; }
  if (i >= B.slotN || B.turrets[i] || B.money < c) { sfx('deny'); flashMoney(); return false; }
  B.money -= c; B.spent += c;
  B.turrets[i] = {id, lvl: 1, cd: .5, ang: 0, rec: 0, paid: c};
  B.fx.push({k: 'flash', x: SLOTS[i].x, y: SLOTS[i].y, r: 40, t: 0, life: .25, c: '#ffe080'});
  sfx('build'); return true;
}
const upCost = t => Math.round(turCost(t.id) * .8 * t.lvl);
function upgradeTurret(i) {
  const t = B.turrets[i]; if (!t || t.lvl >= 3) return false;
  const c = upCost(t); if (B.money < c) { sfx('deny'); flashMoney(); return false; }
  B.money -= c; B.spent += c; t.paid += c; t.lvl++;
  B.fx.push({k: 'flash', x: SLOTS[i].x, y: SLOTS[i].y, r: 50, t: 0, life: .3, c: '#ffe080'});
  sfx('build'); return true;
}
function sellTurret(i) {
  const t = B.turrets[i]; if (!t) return;
  B.money += Math.round(t.paid * .5); B.turrets[i] = null; sfx('cash');
}

// ---------- развитие базы в бою ----------
const ROMAN_N = ['', 'I', 'II', 'III', 'IV'];
const tierUnlocks = n => UNIT_ORDER.filter(id => UNITS[id].tier === n && B.ul.units.includes(id)).map(id => UNITS[id].n)
  .concat(TURRET_ORDER.filter(id => TURRETS[id].tier === n && B.ul.turrets.includes(id)).map(id => TURRETS[id].n));
function research() {
  if (!B || B.over || B.res || B.tier >= 4) return false;
  const n = B.tier + 1, c = tierCost(n);
  if (B.money < c) { sfx('deny'); flashMoney(); return false; }
  B.money -= c; B.spent += c;
  B.res = {to: n, t: tierTime(n), max: tierTime(n)};
  sfx('build'); toast(`Исследование: уровень базы ${ROMAN_N[n]} · ${Math.round(B.res.max)} с`);
  return true;
}
function updResearch(dt) {
  if (!B.res || (B.res.t -= dt) > 0) return;
  const n = B.res.to, b = B.base[0], add = Math.round(b.max * .08);
  B.tier = n; B.res = null; b.max += add; b.hp += add; B.tierAt.push(Math.round(B.t)); // каждый уровень укрепляет базу
  const un = tierUnlocks(n);
  banner(`УРОВЕНЬ БАЗЫ ${ROMAN_N[n]}`, un.length ? `Доступно: ${un.join(', ')}` : `Полевые улучшения ур. ${n} · база +${add}`, 'gold');
  B.fx.push({k: 'flash', x: X0 - 40, y: -60, r: 90, t: 0, life: .5, c: '#ffe080'});
  sfx('buy');
}
const fieldCost = k => FIELD[k].c[B.field[k]];
function buyField(k) {
  if (!B || B.over || B.field[k] >= 3) return false;
  const l = B.field[k];
  if (B.tier < l + 1) { sfx('deny'); toast(`Нужен уровень базы ${ROMAN_N[l + 1]}`); return false; }
  const c = fieldCost(k);
  if (B.money < c) { sfx('deny'); flashMoney(); return false; }
  B.money -= c; B.spent += c; B.field[k] = l + 1;
  if (k === 'log') B.income += 2;
  if (k === 'wpn' || k === 'arm') { // действует и на тех, кто уже в бою
    const r = k === 'wpn' ? (1 + .12 * (l + 1)) / (1 + .12 * l) : (1 + .15 * (l + 1)) / (1 + .15 * l);
    for (const u of B.units) if (u.side === 0 && !u.dead) { if (k === 'wpn') u.dmg *= r; else { u.max *= r; u.hp *= r; } }
  }
  sfx('buy'); toast(`${FIELD[k].n} ${ROMAN_N[l + 1]}: ${FIELD[k].d}`);
  return true;
}

// ---------- штаб: покупки между боями ----------
// kind: unit | turret | abil | slot | upg
function shopItem(kind, id) {
  if (kind === 'rank') { const r = rk(id), base = id[0] === 'u' ? 'units' : id[0] === 't' ? 'turrets' : 'abils'; return {lvl: 1, price: r < 3 ? rankCost(id) : 0, owned: r >= 3, need: !S.own[base].includes(id.slice(2))}; }
  if (kind === 'upg') { const u = UPGRADES[id], l = lv(id); return {lvl: 1, price: l < u.max ? upCostS(id) : 0, owned: l >= u.max}; }
  if (kind === 'slot') { const s = SLOT_SHOP[id]; return {lvl: s.lvl, price: s.price, owned: S.slots > id}; }
  const tbl = kind === 'unit' ? UNITS : kind === 'turret' ? TURRETS : ABILS, key = kind === 'unit' ? 'units' : kind === 'turret' ? 'turrets' : 'abils';
  return {lvl: tbl[id].lvl, price: tbl[id].price, owned: S.own[key].includes(id)};
}
function upCostS(id) { return upgCost(id); }
function canBuy(kind, id) {
  const it = shopItem(kind, id);
  if (it.owned || it.need || reached() < it.lvl) return false;
  if (kind === 'slot' && S.slots !== id) return false;
  return S.medals >= it.price;
}
function buy(kind, id) {
  if (!canBuy(kind, id)) return false;
  const it = shopItem(kind, id);
  S.medals -= it.price;
  if (kind === 'upg') S.upg[id] = lv(id) + 1;
  else if (kind === 'rank') { S.rank = S.rank || {}; S.rank[id] = rk(id) + 1; }
  else if (kind === 'slot') S.slots = id + 1;
  else S.own[kind === 'unit' ? 'units' : kind === 'turret' ? 'turrets' : 'abils'].push(id);
  save(); return true;
}
function affordable() {
  let n = 0;
  for (const id of UNIT_ORDER) if (canBuy('unit', id)) n++;
  for (const id of TURRET_ORDER) if (canBuy('turret', id)) n++;
  for (const id of ABIL_ORDER) if (canBuy('abil', id)) n++;
  for (let i = 3; i < 5; i++) if (canBuy('slot', i)) n++;
  for (const id in UPGRADES) if (canBuy('upg', id)) n++;
  for (const key in RANKS) if (canBuy('rank', key)) n++;
  return n;
}

// ---------- главный шаг ----------
function update(dt) {
  B.t += dt;
  B.shielders = B.units.filter(u => u.def.aura && !u.dead);
  if (!B.over) {
    if (B.mode !== 'demo') {
      const bonus = Math.min(6, Math.floor(B.t / 120)), inc = 6 + lv('supply') + bonus + 2 * B.field.log;
      if (inc > B.income) { B.income = inc; toast(`Тыл усилил снабжение: +${B.income} ₵/с`); }
      updResearch(dt * (B.jam ? .65 : 1));
      B.money += B.income * dt;
    }
    for (const k in B.cards) if (B.cards[k] > 0) B.cards[k] -= dt;
    B.jam = B.units.some(u => u.def.jam && !u.dead);
    for (const k in B.abil) if (B.abil[k] > 0) B.abil[k] -= dt * (B.jam ? .65 : 1);
    director(dt);
    if (B.mode === 'demo') demoAI(dt);
  }
  for (const u of B.units) updUnit(u, dt);
  updTurrets(dt); updSpire(dt); updProj(dt); updJets(dt); updNukes(dt); updDrops(dt); updPods(dt); updMines(dt); updAmbience(dt); updFx(dt); baseSmoke(dt);
  B.flash = Math.max(0, B.flash - dt * .7); if (B.shieldHit) B.shieldHit = Math.max(0, B.shieldHit - dt);
  if (B.units.some(u => u.dead > (u.def.mech || u.def.boss ? 4 : 2.6))) B.units = B.units.filter(u => !u.dead || u.dead <= (u.def.mech || u.def.boss ? 4 : 2.6));
  checkEnd(dt);
}
function checkEnd(dt) {
  if (B.mode === 'demo') return;
  if (!B.over) {
    if (B.base[0].hp <= 0) { B.over = 'lose'; B.endT = 0; sfx('lose'); banner('БАЗА ПАЛА', 'Пришельцы прорвали оборону', 'bad'); }
    else if (!B.M.endless && B.base[1].hp <= 0) { B.over = 'win'; B.endT = 0; sfx('win'); banner('УЛЕЙ УНИЧТОЖЕН', 'Победа!', 'gold'); }
    return;
  }
  B.endT += dt;
  const win = B.over === 'win';
  if (B.endT < 3 && R() < dt * 8) explode(win ? X1 + rnd(0, 200) : rnd(0, 200), -rnd(0, 220), rnd(40, 90));
  if (win) for (const e of B.units) if (e.side === 1 && !e.dead && R() < dt * 1.2) kill(e);
  if (B.endT > 3.6 && !B.shown) { B.shown = true; finishBattle(); }
}
