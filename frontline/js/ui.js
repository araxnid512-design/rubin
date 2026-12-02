'use strict';
// ===== Интерфейс: HUD, карта уровней, штаб, ввод, главный цикл =====
const $ = s => document.querySelector(s);
const ui = {pop: null, screen: null, sel: 0, tab: 'units', hqBack: 'title'};
const ptr = {x: 0, y: 0, over: false, id: null, sx: 0, cam0: 0, moved: false};
const keys = {};
const mqCoarse = matchMedia('(pointer:coarse)'), mqPortrait = matchMedia('(orientation:portrait)');
const ROMAN = ['I', 'II', 'III', 'IV'];
let RS = 1, rsMax = 1; // доля разрешения экрана: снижается, если кадры не успевают

function resize() {
  dpr = Math.max(.75, Math.min(devicePixelRatio || 1, 2) * RS); W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const m = $('#mini'); m.style.top = ($('#top').getBoundingClientRect().height + 2) + 'px';
  layout();
  m.width = Math.round(m.clientWidth * dpr); m.height = Math.round(m.clientHeight * dpr);
}
function layout() {
  const on = !$('#hud').classList.contains('hidden');
  const top = on ? $('#mini').getBoundingClientRect().bottom + 8 : 0, bot = on ? H - $('#bottom').getBoundingClientRect().top : 0;
  zoom = clamp((H - top - bot) / 330, .5, 1.45);
  groundY = H - bot - 40 * zoom;
  viewW = W / zoom;
}
addEventListener('resize', () => { resize(); clampCam(); if (ui.pop != null) placePop(); });
function clampCam() { camX = clamp(camX, -60, WORLD - viewW + 60); }

// ---------- сообщения ----------
let tipT = 0;
function toast(s) { const t = $('#tip'); t.textContent = s; t.classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => t.classList.remove('on'), 2600); }
function banner(title, sub = '', cls = '') {
  if (!B || B.mode === 'demo') return;
  const b = $('#banner'); b.className = cls; b.innerHTML = `<b>${title}</b><span>${sub}</span>`;
  void b.offsetWidth; b.classList.add('go');
}
function flashMoney() { const m = $('#money'); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); }
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- HUD ----------
const ABIL_KEYS = ['Z', 'X', 'C', 'V', 'B'];
function buildHud() {
  const cards = $('#cards'); cards.innerHTML = '';
  UNIT_ORDER.filter(id => B.ul.units.includes(id)).forEach((id, i) => {
    const d = UNITS[id], b = document.createElement('button');
    b.className = 'card'; b.dataset.u = id; b.title = `${d.n} — ${d.d}`;
    const r = rk('u:' + id); b.innerHTML = `<canvas width="120" height="84"></canvas><span class="nm">${d.n}</span><span class="cost">${d.cost}</span>${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}${r ? `<i class="rk">${'★'.repeat(r)}</i>` : ''}<i class="cdv"></i><i class="lk">${icon('lock')}<b>БАЗА ${ROMAN_N[d.tier]}</b></i>`;
    cards.appendChild(b); portrait(b.querySelector('canvas'), id, 0);
  });
  cards.classList.toggle('many', cards.children.length > 9);
  const ab = $('#abils'); ab.innerHTML = '';
  ABIL_ORDER.filter(id => B.ul.abils.includes(id)).forEach((id, i) => {
    const A = ABILS[id], b = document.createElement('button');
    b.className = 'abil' + (id === 'nuke' ? ' nuke' : ''); b.dataset.a = id; b.title = `${A.n} — ${A.d}`;
    b.innerHTML = `<span>${icon(A.i)}</span><small>${id === 'nuke' ? '₵' + Math.round(B.adefs.nuke.cost) : A.s}</small><kbd>${ABIL_KEYS[i]}</kbd><i class="cdv"></i><b></b>`;
    ab.appendChild(b);
  });
}
function hud() {
  const b0 = B.base[0], b1 = B.base[1];
  $('#hp0').style.width = clamp(b0.hp / b0.max * 100, 0, 100) + '%'; $('#hp0t').textContent = Math.ceil(b0.hp);
  $('#hp0').parentNode.classList.toggle('low', b0.hp / b0.max < .3);
  if (B.M.endless) { $('#hp1').style.width = '100%'; $('#hp1t').textContent = '∞'; }
  else { $('#hp1').style.width = clamp(b1.hp / b1.max * 100, 0, 100) + '%'; $('#hp1t').textContent = Math.ceil(b1.hp); }
  $('#mon').textContent = Math.floor(B.money); $('#inc').textContent = `+${B.income}/с`;
  const D = B.dir, lvTxt = B.M.endless ? '' : `УР. ${B.M.L} · `;
  $('#wave').textContent = lvTxt + (D.start > 0 ? `Пришельцы приближаются… ${Math.ceil(D.start)}` : (D.wave ? `ВОЛНА ${D.wave} · следующая через ${Math.max(0, Math.ceil(D.waveT))} с` : `Первая волна через ${Math.max(0, Math.ceil(D.waveT))} с`) + ` · ${fmtT(B.t)}`);
  for (const c of document.querySelectorAll('.card')) {
    const id = c.dataset.u, d = UNITS[id], cd = B.cards[id] || 0, max = d.cd * (1 - .1 * lv('train'));
    const lock = d.tier > B.tier;
    c.classList.toggle('lock', lock);
    c.classList.toggle('poor', B.money < d.cost);
    c.classList.toggle('ready', !lock && B.money >= d.cost && cd <= 0);
    c.querySelector('.cdv').style.height = (cd > 0 ? cd / max * 100 : 0) + '%';
  }
  for (const a of document.querySelectorAll('.abil')) {
    const id = a.dataset.a, cd = B.abil[id] || 0, A = B.adefs[id], max = A.cd;
    a.querySelector('.cdv').style.height = (cd > 0 ? cd / max * 100 : 0) + '%';
    a.querySelector('b').textContent = cd > 0 ? (id === 'nuke' ? Math.floor((1 - cd / max) * 100) + '%' : Math.ceil(cd)) : '';
    a.classList.toggle('poor', !!A.cost && cd <= 0 && B.money < A.cost);
    a.classList.toggle('ready', cd <= 0); a.classList.toggle('on', B.targeting === id);
  }
  $('#abils').classList.toggle('jam', !!B.jam); $('#bTech').classList.toggle('jam', !!B.jam);
  const st = $('#bStance'), hold = B.stance === 'hold';
  st.classList.toggle('hold', hold); st.innerHTML = hold ? icon('shield') + '<small>Оборона</small>' : icon('attack') + '<small>В атаку</small>';
  $('#bSpeed').textContent = '×' + B.speed;
  techBtn();
  if (ui.pop != null) refreshPop();
  if (ui.tech) refreshTech();
}
function drawMini() {
  const c = $('#mini'), g = c.getContext('2d'), w = c.width, h = c.height, k = w / WORLD;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#4e9a2c'; g.fillRect(0, 0, X0 * k, h);
  g.fillStyle = '#6a2ab0'; g.fillRect(X1 * k, 0, w - X1 * k, h);
  for (const u of B.units) {
    if (u.dead || hidden(u)) continue;
    g.fillStyle = u.side ? (u.def.boss ? '#ff40ff' : u.elite ? '#ffc040' : '#c890ff') : '#a8f070';
    const s = u.def.boss ? 4 : u.def.w > 40 ? 2.5 : 1.6;
    g.fillRect(u.x * k - s * dpr / 2, (u.def.fly ? h * .25 : h * .62) - s * dpr / 2, s * dpr, s * dpr);
  }
  for (const u of B.units) if (u.def.nest && !u.dead) { g.fillStyle = '#e070ff'; g.fillRect(u.x * k - 2.5 * dpr, h * .3, 5 * dpr, h * .6); }
  for (const c of B.drops) { g.fillStyle = '#ffd040'; g.fillRect(c.x * k - 2 * dpr, h * .5, 4 * dpr, 4 * dpr); }
  for (const p of B.pods) { g.fillStyle = '#90ff50'; g.fillRect(p.x * k - 1.5 * dpr, 0, 3 * dpr, h * .4); }
  g.strokeStyle = 'rgba(255,240,200,.85)'; g.lineWidth = 1.2 * dpr;
  g.strokeRect(Math.max(0, camX * k), .5 * dpr, viewW * k, h - dpr);
  if (B.targeting) { g.fillStyle = 'rgba(255,150,60,.25)'; g.fillRect(camX * k, 0, viewW * k, h); }
}

// ---------- окно турели ----------
function openPop(i) {
  closeTech(); ui.pop = i; const p = $('#pop'), t = B.turrets[i];
  let h = `<div class="ph"><span>${t ? TURRETS[t.id].n : 'Позиция турели'}</span><button data-p="x">✕</button></div>`;
  if (!t) {
    for (const id of TURRET_ORDER) {
      if (!B.ul.turrets.includes(id)) continue;
      const T = TURRETS[id], c = turCost(id), lk = T.tier > B.tier;
      h += `<button class="topt" data-p="buy" data-id="${id}" ${lk ? 'disabled' : `data-c="${c}"`}><canvas width="84" height="64" data-t="${id}"></canvas><span><b>${T.n}</b><small>${lk ? `Нужен уровень базы ${ROMAN_N[T.tier]} — кнопка «База»` : T.d}</small></span><em>${lk ? icon('lock') + ROMAN_N[T.tier] : '₵' + c}</em></button>`;
    }
    if (B.ul.turrets.length < TURRET_ORDER.length) h += '<div class="phint">Новые турели покупаются в штабе ' + icon('medal') + '</div>';
  } else {
    const st = turStats(t);
    h += `<div class="tinfo"><canvas width="108" height="80" data-t="${t.id}"></canvas><div>Уровень <span class="pips">${[1, 2, 3].map(l => `<i class="${l <= t.lvl ? 'on' : ''}"></i>`).join('')}</span><br>Урон ${Math.round(st.dmg / st.rate)}/с · дальность ${Math.round(st.range)}<br><span style="color:var(--mut)">${TURRETS[t.id].d}</span></div></div>
      <div class="prow">${t.lvl < 3 ? `<button class="btn gold" data-p="up" data-c="${upCost(t)}">Улучшить ₵${upCost(t)}</button>` : '<span style="flex:1;font-size:12px;color:var(--acc);align-self:center">Максимальный уровень</span>'}<button class="btn red" data-p="sell">Продать +${Math.round(t.paid * .5)}</button></div>`;
  }
  p.innerHTML = h; p.classList.remove('hidden');
  for (const c of p.querySelectorAll('canvas[data-t]')) turretIcon(c, c.dataset.t);
  refreshPop(); placePop();
}
function refreshPop() { for (const b of $('#pop').querySelectorAll('[data-c]')) b.disabled = B.money < +b.dataset.c; }
function placePop() {
  const p = $('#pop'), s = SLOTS[ui.pop], sx = (s.x - camX) * zoom, sy = groundY + s.y * zoom;
  const r = p.getBoundingClientRect(), top = $('#mini').getBoundingClientRect().bottom + 4, bot = $('#bottom').getBoundingClientRect().top - 4;
  p.style.left = clamp(sx + 34 * zoom, 6, W - r.width - 6) + 'px';
  p.style.top = clamp(sy - r.height / 2, top, Math.max(top, bot - r.height)) + 'px';
}
function closePop() { ui.pop = null; $('#pop').classList.add('hidden'); }
$('#pop').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
  const i = ui.pop, a = b.dataset.p;
  if (a === 'x') return closePop();
  if (a === 'buy') { if (buildTurret(i, b.dataset.id)) closePop(); return; }
  if (a === 'up') { if (upgradeTurret(i)) openPop(i); return; }
  if (a === 'sell') { sellTurret(i); closePop(); }
});

// ---------- развитие базы в бою ----------
let techHint = null;
function techBtn() {
  const b = $('#bTech'), r = B.res, nx = B.tier + 1;
  const txt = r ? `${Math.ceil(r.t)} с` : `База ${ROMAN_N[B.tier]}`;
  if (b.dataset.t !== txt) { b.dataset.t = txt; b.querySelector('small').textContent = txt; }
  b.querySelector('.rb').style.width = (r ? (1 - r.t / r.max) * 100 : 0) + '%';
  const can = (!r && nx <= 4 && B.money >= tierCost(nx)) || FIELD_ORDER.some(k => B.field[k] < Math.min(3, B.tier) && B.money >= fieldCost(k));
  b.classList.toggle('ready', can && !ui.tech); b.classList.toggle('on', !!ui.tech);
  if (techHint !== B && B.tier === 1 && !r && B.money >= tierCost(2) && tierUnlocks(2).length) { techHint = B; toast('Хватает на уровень базы II — нажмите «База» слева внизу'); }
}
function techKey() { return `${B.tier}|${B.res ? B.res.to : 0}|${FIELD_ORDER.map(k => B.field[k]).join('')}`; }
function openTech() {
  closePop(); ui.tech = 1;
  const t = $('#tech'), nx = B.tier + 1;
  let h = `<div class="ph"><span>${icon('flask')} Развитие базы</span><button data-x="1">✕</button></div>
    <div class="tiers">${[1, 2, 3, 4].map(n => `<i class="${n <= B.tier ? 'on' : B.res && B.res.to === n ? 'go' : ''}" title="${TIERS[n].n}">${ROMAN_N[n]}</i>`).join('')}</div>`;
  if (B.res) h += `<div class="tres">Исследуется уровень ${ROMAN_N[B.res.to]} · <b id="tresT"></b><div class="bar"><i id="tresB"></i></div></div>`;
  else if (nx <= 4) {
    const un = tierUnlocks(nx), c = tierCost(nx);
    h += `<button class="topt" data-r="1" data-c="${c}"><span class="em">${icon('flask')}</span><span><b>Уровень базы ${ROMAN_N[nx]}</b><small>${Math.round(tierTime(nx))} с · база +8% прочности</small></span><em>₵${c}</em></button>
      <div class="tres"><b>${TIERS[nx].n}.</b> ${un.length ? `Откроет: ${un.join(', ')}` : `Купленных в штабе войск этого уровня пока нет — откроет полевые улучшения ${ROMAN_N[nx]}`}</div>`;
  } else h += '<div class="tres">Уровень базы максимальный</div>';
  h += '<div class="tsub">Полевые улучшения · до конца боя</div>';
  for (const k of FIELD_ORDER) {
    const F = FIELD[k], l = B.field[k], lk = l < 3 && B.tier < l + 1;
    h += `<button class="topt" data-f="${k}" ${l >= 3 || lk ? 'disabled' : `data-c="${fieldCost(k)}"`}><span class="em">${icon(F.i)}</span><span><b>${F.n} ${pips(l, 3)}</b><small>${F.d}</small></span><em>${l >= 3 ? 'МАКС' : lk ? icon('lock') + ROMAN_N[l + 1] : '₵' + fieldCost(k)}</em></button>`;
  }
  t.innerHTML = h; t.dataset.k = techKey(); t.classList.remove('hidden');
  refreshTech();
}
function refreshTech() {
  const t = $('#tech');
  if (t.dataset.k !== techKey()) return openTech();
  for (const b of t.querySelectorAll('[data-c]')) b.disabled = B.money < +b.dataset.c;
  if (B.res) { $('#tresT').textContent = Math.ceil(B.res.t) + ' с'; $('#tresB').style.width = (1 - B.res.t / B.res.max) * 100 + '%'; }
}
function closeTech() { ui.tech = 0; $('#tech').classList.add('hidden'); }
$('#tech').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !B) return;
  audioInit();
  if (b.dataset.x) { sfx('click'); return closeTech(); }
  if (b.dataset.r) research(); else if (b.dataset.f) buyField(b.dataset.f);
  openTech(); hud();
});
$('#bTech').addEventListener('click', () => { if (!B || B.mode === 'demo') return; audioInit(); sfx('click'); if (ui.tech) closeTech(); else openTech(); hud(); });

// ---------- общие куски экранов ----------
const stars = n => [1, 2, 3].map(i => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('');
const pips = (n, max) => `<span class="pips">${Array.from({length: max}, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
function itemName(kind, id) {
  if (kind === 'rank') return `${itemName(id[0] === 'u' ? 'unit' : id[0] === 't' ? 'turret' : 'abil', id.slice(2))}: звание ${rk(id)}`;
  if (kind === 'unit') return UNITS[id].n;
  if (kind === 'turret') return TURRETS[id].n;
  if (kind === 'abil') return ABILS[id].n;
  if (kind === 'slot') return `Позиция турели №${id + 1}`;
  return UPGRADES[id].n;
}
function itemsAtLevel(L) {
  const out = [];
  for (const id of UNIT_ORDER) if (UNITS[id].lvl === L) out.push(['unit', id]);
  for (const id of TURRET_ORDER) if (TURRETS[id].lvl === L) out.push(['turret', id]);
  for (const id of ABIL_ORDER) if (ABILS[id].lvl === L) out.push(['abil', id]);
  SLOT_SHOP.forEach((s, i) => { if (s && s.lvl === L) out.push(['slot', i]); });
  return out;
}
const tabCount = tab => SHOP_TABS[tab].items().reduce((n, [k, id]) => n + (canBuy(k, id) ? 1 : 0) + (KIND_KEY[k] && canBuy('rank', KIND_KEY[k] + id) ? 1 : 0), 0);
const SHOP_TABS = {
  units:  {n: 'Войска и техника', i: 'helmet', items: () => UNIT_ORDER.map(id => ['unit', id])},
  def:    {n: 'Оборона базы', i: 'tower', items: () => TURRET_ORDER.map(id => ['turret', id]).concat([['slot', 3], ['slot', 4]], UPG_BASE.map(id => ['upg', id]))},
  upg:    {n: 'Улучшения', i: 'up', items: () => UPG_TROOPS.map(id => ['upg', id])},
  abils:  {n: 'Поддержка', i: 'plane', items: () => ABIL_ORDER.map(id => ['abil', id])},
};
function shopCard(kind, id) {
  const it = shopItem(kind, id), lockLv = reached() < it.lvl, slotWait = kind === 'slot' && !it.owned && S.slots < id;
  let ic, title = itemName(kind, id), desc, stat = '';
  const rkey = KIND_KEY[kind] ? KIND_KEY[kind] + id : null, r = rkey ? rk(rkey) : 0;
  if (kind === 'unit') { const d = applyRanks(UNITS[id], rkey, r); ic = `<canvas width="120" height="90" data-u="${id}"></canvas>`; desc = d.d; stat = `${icon('heart')} ${Math.round(d.hp)} · ${icon('blast')} ${d.salvo > 1 ? d.salvo + '×' : ''}${Math.round(d.dmg)} · ${icon('target')} ${Math.round(d.range)} · ₵${d.cost}${d.fly ? ' · ' + icon('plane') + ' летает' : ''}${d.armored ? ' · ' + icon('shield') + ' броня' : ''}`; }
  else if (kind === 'turret') { const T = applyRanks(TURRETS[id], rkey, r); ic = `<canvas width="120" height="90" data-t="${id}"></canvas>`; desc = T.d; stat = `${icon('blast')} ${Math.round(T.dmg / T.rate)}/с · ${icon('target')} ${T.range} · ₵${turCost(id)} в бою`; }
  else if (kind === 'abil') { const A = applyRanks(ABILS[id], rkey, r); ic = `<span class="em">${icon(A.i)}</span>`; desc = A.d; stat = `${id === 'nuke' ? 'заряд' : 'перезарядка'} ${Math.round(A.cd)} с${A.cost ? ` · пуск ₵${Math.round(A.cost)}` : ''}`; }
  else if (kind === 'slot') { ic = '<span class="em">' + icon('crane') + '</span>'; desc = 'Ещё одна площадка для турели на базе'; }
  else { const U = UPGRADES[id]; ic = `<span class="em">${icon(U.i)}</span>`; desc = U.d; title += pips(lv(id), U.max); }
  let act, rankHtml = '';
  if (rkey && it.owned) {
    const nx = RANKS[rkey][r], all = RANKS[rkey].map((x, i) => `${i + 1}: ${x.d}`).join('\n');
    rankHtml = `<div class="rank" title="${all}"><span class="rs">${'★'.repeat(r)}<i>${'★'.repeat(3 - r)}</i></span>${nx ? `<small>Звание ${r + 1}: ${nx.d}</small>` : '<small>Высшее звание: все умения открыты</small>'}</div>`;
    act = nx ? `<button class="btn gold" data-a="shop" data-k="rank" data-id="${rkey}" ${S.medals >= rankCost(rkey) ? '' : 'disabled'}>${icon('up')}${icon('medal')} ${rankCost(rkey)}</button>` : '<span class="ok">★★★</span>';
  }
  else if (it.owned) act = `<span class="ok">${kind === 'upg' ? 'МАКС' : '✓ Есть'}</span>`;
  else if (lockLv) act = `<span class="lk">${icon('lock')} Уровень ${it.lvl}</span>`;
  else if (slotWait) act = `<span class="lk">${icon('lock')} Сначала №${id}</span>`;
  else act = `<button class="btn gold" data-a="shop" data-k="${kind}" data-id="${id}" ${S.medals >= it.price ? '' : 'disabled'}>${icon('medal')} ${it.price}</button>`;
  const fresh = (!it.owned && !lockLv && !slotWait && kind !== 'upg') || (rkey && canBuy('rank', rkey));
  return `<div class="si ${it.owned && !rkey ? 'own' : lockLv || slotWait ? 'lock' : ''} ${fresh ? 'fresh' : ''}"><div class="ic">${ic}</div><div class="in"><b>${title}</b><small>${desc}</small>${stat ? `<div class="st">${stat}</div>` : ''}${rankHtml}</div>${act}</div>`;
}
function paintCanvases(root) {
  for (const c of root.querySelectorAll('canvas[data-f]')) portrait(c, c.dataset.f, 1);
  for (const c of root.querySelectorAll('canvas[data-u]')) portrait(c, c.dataset.u, 0);
  for (const c of root.querySelectorAll('canvas[data-t]')) turretIcon(c, c.dataset.t);
}

// ---------- экраны ----------
const SCREENS = {
  title: () => {
    const aff = affordable();
    return `<div class="title"><div class="logo"><img class="emb" src="icons/icon-192.png" alt=""><small>ВТОРЖЕНИЕ · 2041</small><h1>ПОСЛЕДНИЙ<br><span>РУБЕЖ</span></h1><p>Удержите базу и уничтожьте улей пришельцев</p></div>
    <div class="menu"><button class="btn big gold" data-a="campaign">▶ Кампания <span class="pill">${S.done}/${LEVELS.length}</span></button>
    <button class="btn" data-a="hq">${icon('medal')} Штаб и арсенал <span class="pill">${S.medals}</span>${aff ? `<span class="pill new">+${aff}</span>` : ''}</button>
    <button class="btn ${S.done >= 5 ? '' : 'lock'}" data-a="endless">${icon('infinity')} Бесконечная оборона ${S.done >= 5 ? (S.best ? `<span class="pill">рекорд ${S.best}</span>` : '') : icon('lock') + ' после 5 уровня'}</button>
    <button class="btn" data-a="help">${icon('help')} Как играть</button>${location.protocol.startsWith('http') && /Android/i.test(navigator.userAgent) ? '<a class="btn" href="../apk/">' + icon('phone') + ' Скачать для Android</a>' : ''}</div></div>
    <button class="snd" data-a="sound">${icon(S.sound ? 'sound' : 'mute')}</button><button class="snd mus" data-a="music" title="Музыка">${icon(S.music !== 0 ? 'music' : 'musicoff')}</button>`;
  },
  campaign: () => {
    const sel = ui.sel, M = LEVELS[sel], open = sel <= S.done, aff = affordable();
    const pos = i => { const r = Math.floor(i / 5), c = i % 5; return [r % 2 === 0 ? 10 + c * 20 : 90 - c * 20, 86 - r * 23]; };
    let path = '', nodes = '';
    LEVELS.forEach((m, i) => {
      const [x, y] = pos(i); path += `${i ? ' L' : 'M'}${x} ${y}`;
      const cls = i < S.done ? 'done' : i === S.done ? 'next' : 'lock';
      nodes += `<button class="node ${cls} ${i === sel ? 'sel' : ''}" style="left:${x}%;top:${y}%" data-a="msel" data-i="${i}"><i><span>${i <= S.done ? i + 1 : icon('lock')}</span></i><em>${i < S.done ? '★'.repeat(S.stars[i] || 0) : '&nbsp;'}</em></button>`;
    });
    const chaps = CHAPTERS.map((c, r) => `<div class="chap" style="top:${86 - r * 23 - 13}%;${r % 2 ? 'right:1.5%;text-align:right' : 'left:1.5%'}">Глава ${ROMAN[r]} · ${c}</div>`).join('');
    const foes = M.pool.map(p => p[0]).concat(M.boss.map(b => b[0]).filter((v, i, a) => a.indexOf(v) === i));
    const newF = id => ALIENS[id].lvl === M.L && M.L > 1;
    const shopNew = itemsAtLevel(M.L + 1);
    return `<div class="win"><div class="wh"><button class="back" data-a="title">← Меню</button><span>Кампания</span><span class="sp"></span><span class="medals">${icon('medal')} ${S.medals}</span></div>
      <div class="wb" style="display:flex"><div class="camp">
        <div class="cmap"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#f0c04055" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>${chaps}${nodes}</div>
        <div class="minfo"><div class="mscroll"><div class="k">Уровень ${M.L} · Глава ${ROMAN[M.chapter]}</div><h3>${M.n}</h3><div class="stars">${stars(S.stars[sel] || 0)}</div><div class="ds">${M.d}</div>
          <div class="evo">${icon('dna')} Эволюция улья: здоровье +${Math.round((M.hpm - 1) * 100)}% · урон +${Math.round((M.dmm - 1) * 100)}%${M.elite ? ` · элита ${Math.round(M.elite * 100)}%` : ''} · улей ${M.ebase}</div>
          <div class="foes">${foes.map(f => `<div class="${ALIENS[f].boss ? 'boss' : ''}" title="${ALIENS[f].n} — ${ALIENS[f].d}"><canvas width="92" height="68" data-f="${f}"></canvas><small>${ALIENS[f].n}</small>${newF(f) ? '<i>НОВЫЙ</i>' : ALIENS[f].boss ? '<i>БОСС</i>' : ''}</div>`).join('')}</div>
          <div class="unl">${icon('medal')} Награда: +${M.reward} за первую победу, +${Math.ceil(M.reward * .3)} за повтор, +3 за каждую новую звезду</div>
          ${shopNew.length ? `<div class="unl">${icon('unlock')} После победы в штабе: ${shopNew.map(([k, id]) => itemName(k, id)).join(', ')}</div>` : ''}
          </div><div class="row2"><button class="btn" data-a="hq">${icon('medal')} Штаб${aff ? ` <span class="pill new">+${aff}</span>` : ''}</button><button class="btn big gold" data-a="play" ${open ? '' : 'disabled'}>${open ? '▶ В бой' : icon('lock') + ' Пройдите предыдущий'}</button></div></div>
      </div></div></div>`;
  },
  hq: () => {
    const tabs = Object.keys(SHOP_TABS).map(k => { const n = tabCount(k); return `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-id="${k}">${icon(SHOP_TABS[k].i)} ${SHOP_TABS[k].n}${n ? `<i>${n}</i>` : ''}</button>`; }).join('');
    const items = SHOP_TABS[ui.tab].items();
    return `<div class="win"><div class="wh"><button class="back" data-a="${ui.hqBack}">← ${ui.hqBack === 'campaign' ? 'Карта' : 'Меню'}</button><span>Штаб</span><span class="sp"></span><span class="medals">${icon('medal')} ${S.medals}</span></div>
      <div class="tabs">${tabs}</div>
      <div class="wb"><div class="shop">${items.map(([k, id]) => shopCard(k, id)).join('')}</div>
      <p class="note">Медали ${icon('medal')} дают за победы и звёзды. Новое снаряжение открывается по мере прохождения уровней, а купленное можно повышать в звании — до трёх звёзд, с новыми умениями. Пришельцы тоже не стоят на месте.</p>
      ${ui.tab === 'upg' ? '<p style="margin-top:10px"><button class="btn red" data-a="reset" style="font-size:11px;padding:5px 10px">Сбросить весь прогресс</button></p>' : ''}</div></div>`;
  },
  help: () => `<div class="win narrow"><div class="wh"><button class="back" data-a="${B && B.mode !== 'demo' ? 'pause' : 'title'}">← Назад</button><span>Как играть</span></div><div class="wb"><ul class="help">
    <li>Слева — ваша база, справа — <b>улей пришельцев</b>. Разрушьте улей раньше, чем пришельцы разрушат базу.</li>
    <li><b>Кредиты ₵</b> поступают постоянно и за каждого убитого пришельца. Тратьте их на бойцов и технику — карточки внизу.</li>
    <li><b>Развитие базы ${icon('flask')}</b>: бой начинается с пехоты (уровень базы I). За кредиты исследуйте уровни II–IV — откроются спецназ и лёгкая броня, тяжёлая техника, авиация и шагоходы, а база станет крепче. Там же <b>полевые улучшения</b> оружия, брони и логистики до конца боя.</li>
    <li><b>Боссы меняются</b>: титан сбрасывает броню и уходит в перегрузку, Королева зовёт рой и бьёт пси-волной. Белые отметки на полосе здоровья показывают, когда это случится.</li>
    <li>Опасные пришельцы: <b>копатель</b> проходит под землёй и вылезает у самой базы, <b>десантный корабль</b> сбрасывает воинов на передовую (сбивайте зениткой и «Тунгуской»), <b>глушитель</b> замедляет способности и исследования, пока жив.</li>
    <li>Улей тоже растёт по ходу боя: на первых волнах идут простые пришельцы, затем он <b>эволюционирует</b> — появляются громилы, бомбардиры, хранители и носители.</li>
    <li><b>Турели</b> ставятся на базе: нажмите на позицию «+». Их можно улучшать до 3 уровня и продавать.</li>
    <li><b>Тактика</b>: «В атаку» — войска идут к улью; «Оборона» — держат позицию у базы, пока вы копите силы.</li>
    <li><b>Способности</b>: авиаудар, ЭМИ и ракетный удар — нажмите кнопку и укажите участок поля; десант срабатывает сразу.</li>
    <li>Летающих пришельцев бьют стрелки, дроны, БТР, вертолёты и зенитки. Гранатомёты и ракеты сильны против брони. Невидимок видят только лазерные пушки и бойцы вблизи.</li>
    <li>Посреди поля растут <b>гнёзда</b> — они плодят ползунов и перекрывают дорогу к улью. Пока живо хоть одно гнездо, улей прикрыт щитом и получает лишь четверть урона. У самого улья стоит гарнизон.</li>
    <li>Самолёты сбрасывают <b>ящики снабжения</b>: кредиты, ремонт базы, перезарядку или отряд. Коснитесь ящика или пройдите по нему бойцами, пока его не разбили пришельцы. На каждой третьей волне пришельцы сбрасывают <b>капсулы</b> прямо за линию фронта.</li>
    <li>В <b>кампании 20 уровней</b>. С каждым уровнем улей эволюционирует: пришельцы крепче и злее, появляются новые виды и элита.</li>
    <li>За победы дают <b>медали ${icon('medal')}</b>. В <b>штабе</b> на них покупают новых бойцов, технику, турели, позиции на базе, способности и улучшения.</li>
    <li><b>Звания</b>: каждого бойца, турель и способность можно повысить до ★★★. Звание даёт прибавку и новое умение: подствольник, двойной пуск ракет, полный пакет «Града», напалм, зенитный пулемёт на танке и другие.</li>
    <li><b>Ядерный удар</b> ${icon('nuke')} — последний довод с 18-го уровня. Заряд копится 5 минут, пуск стоит много кредитов. Испепеляет всё в огромном радиусе и сносит треть улья — свои бойцы рядом с эпицентром тоже пострадают.</li>
    <li>ПК: <kbd>A</kbd>/<kbd>D</kbd>, стрелки, колесо или перетаскивание — обзор; <kbd>1</kbd>–<kbd>0</kbd> войска; <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>V</kbd> <kbd>B</kbd> способности; <kbd>R</kbd> развитие базы; <kbd>T</kbd> тактика; <kbd>F</kbd> скорость; <kbd>Esc</kbd> пауза.</li>
    <li>Телефон: проведите пальцем по полю боя или по полосе карты сверху, чтобы осмотреться.</li></ul></div></div>`,
  pause: () => `<div class="win narrow"><div class="wh"><span>Пауза</span><span class="sp"></span><small>${B.M.endless ? B.M.n : `Уровень ${B.M.L} · ${B.M.n}`} · ${fmtT(B.t)}</small></div><div class="wb" style="display:flex;flex-direction:column;gap:8px;align-items:stretch">
    <button class="btn big gold" data-a="resume">▶ Продолжить</button><button class="btn" data-a="restart">${icon('restart')} Начать заново</button><button class="btn" data-a="help">${icon('help')} Как играть</button>
    <button class="btn" data-a="sound">${S.sound ? icon('sound') + ' Звук включён' : icon('mute') + ' Звук выключен'}</button><button class="btn" data-a="music">${S.music !== 0 ? icon('music') + ' Музыка включена' : icon('musicoff') + ' Музыка выключена'}</button><button class="btn" data-a="gfx">${QUAL ? icon('sparkle') + ' Графика: полная' : icon('bolt') + ' Графика: быстрая'}</button><button class="btn" data-a="fps">${icon('gauge')} Счётчик FPS: ${S.fps ? 'вкл' : 'выкл'}</button><button class="btn red" data-a="quit">${icon('exit')} Выйти из боя</button></div></div>`,
  result: (r) => {
    const aff = affordable(), hqBtn = `<button class="btn" data-a="hq">${icon('medal')} Штаб${aff ? ` <span class="pill new">+${aff}</span>` : ''}</button>`;
    if (r.endless) return `<div class="win narrow"><div class="res win"><h1>РУБЕЖ ПАЛ</h1><p>Вы продержались до волны</p><div class="stars" style="font-size:54px">${r.wave}</div>
      <div class="stats"><div>Рекорд<b>${S.best}</b></div><div>Время<b>${fmtT(B.t)}</b></div><div>Убито<b>${B.kills}</b></div><div>Медали<b>+${r.medals}</b></div></div>
      <div class="btns"><button class="btn gold" data-a="restart">${icon('restart')} Ещё раз</button>${hqBtn}<button class="btn" data-a="title">Меню</button></div></div></div>`;
    const next = r.win && B.li + 1 < LEVELS.length;
    return `<div class="win narrow"><div class="res ${r.win ? 'win' : 'lose'}"><h1>${r.win ? (B.M.final ? 'ВТОРЖЕНИЕ ОСТАНОВЛЕНО' : 'ПОБЕДА') : 'ПОРАЖЕНИЕ'}</h1>
      ${r.win ? `<div class="stars">${[1, 2, 3].map(i => `<span class="${i <= r.stars ? '' : 'off'}" style="animation-delay:${.2 + i * .25}s">★</span>`).join('')}</div>` : '<p>Пришельцы прорвали оборону. Усильте армию в штабе или смените тактику: турели, оборона, способности.</p>'}
      <div class="stats"><div>Уровень<b>${B.M.L}</b></div><div>Время<b>${fmtT(B.t)}</b></div><div>Убито<b>${B.kills}</b></div><div>Потери<b>${B.lost}</b></div><div>База<b>${ROMAN_N[B.tier]}</b></div>${B.M.nests ? `<div>Гнёзда<b>${B.nestKills}/${B.M.nests}</b></div>` : ''}<div>Снабжение<b>${B.supplies}</b></div><div>Медали<b>+${r.medals}</b></div></div>
      ${r.unl.length ? `<div class="unl">${icon('unlock')} В штабе доступно: ${r.unl.join(', ')}</div>` : ''}
      <div class="btns">${next ? '<button class="btn gold" data-a="next">▶ Следующий уровень</button>' : ''}${hqBtn}<button class="btn ${r.win ? '' : 'gold'}" data-a="restart">${icon('restart')} ${r.win ? 'Переиграть' : 'Ещё раз'}</button><button class="btn" data-a="map">Карта</button></div></div></div>`;
  },
};
function openScreen(name, data) {
  ui.screen = name; closePop(); closeTech();
  if (B && B.mode !== 'demo') { B.paused = true; B.targeting = null; }
  const s = $('#screen'), sc = s.querySelector('.wb'), keep = sc && s.dataset.n === name + ui.tab ? sc.scrollTop : 0;
  s.className = 'on s-' + name; s.innerHTML = SCREENS[name](data); s.dataset.n = name + ui.tab;
  const ns = s.querySelector('.wb'); if (ns) ns.scrollTop = keep;
  paintCanvases(s);
}
function closeScreen() { ui.screen = null; $('#screen').className = ''; $('#screen').innerHTML = ''; if (B) B.paused = false; }
function startBattle(mode, li) {
  closeScreen(); closePop(); closeTech(); rsMax = 1;
  $('#hud').classList.remove('hidden'); resize();
  newBattle(mode, li); buildHud(); hud(); resize(); clampCam();
  const M = B.M, fresh = M.pool && M.pool.filter(p => ALIENS[p[0]].lvl === M.L && M.L > 1).map(p => ALIENS[p[0]].n);
  toast(mode === 'endless' ? 'Держитесь как можно дольше!' : fresh && fresh.length ? `Новый враг: ${fresh.join(', ')}` : B.nestsAlive ? `Улей под щитом, пока живы гнёзда (${B.nestsAlive})` : 'Вызывайте войска карточками внизу. Турели — позиции «+» на базе');
}
function toDemo() { closePop(); closeTech(); $('#hud').classList.add('hidden'); resize(); newBattle('demo'); }
function toMenu() { toDemo(); openScreen('title'); }
function finishBattle() {
  if (B.M.endless) {
    const w = B.dir.wave, prev = S.best; let medals = 0;
    if (w > prev) { medals = Math.floor(w / 5) * 3 - Math.floor(prev / 5) * 3; S.best = w; }
    S.medals += medals; save();
    return openScreen('result', {endless: 1, wave: w, medals});
  }
  const win = B.over === 'win', M = B.M; let st = 0, medals = 0, unl = [];
  if (win) {
    const r = B.base[0].hp / B.base[0].max; st = r >= .75 ? 3 : r >= .4 ? 2 : 1;
    const prev = S.stars[B.li] || 0, first = S.done <= B.li;
    medals = (first ? M.reward : Math.ceil(M.reward * .3)) + 3 * Math.max(0, st - prev);
    S.stars[B.li] = Math.max(prev, st);
    if (first) {
      S.done = B.li + 1;
      unl = itemsAtLevel(M.L + 1).map(([k, id]) => itemName(k, id));
      if (S.done === 5) unl.push('режим «Бесконечная оборона»');
    }
  } else medals = 2 + Math.floor(M.L / 4);
  S.medals += medals; save();
  openScreen('result', {win, stars: st, medals, unl});
}
$('#screen').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.classList.contains('lock')) return;
  audioInit(); sfx('click');
  const a = b.dataset.a;
  switch (a) {
    case 'title': if (B && B.mode !== 'demo') return toMenu(); return openScreen('title');
    case 'campaign': ui.sel = Math.min(S.done, LEVELS.length - 1); if (B && B.mode !== 'demo') toDemo(); return openScreen('campaign');
    case 'map': ui.sel = Math.min(S.done, LEVELS.length - 1); toDemo(); return openScreen('campaign');
    case 'msel': ui.sel = +b.dataset.i; return openScreen('campaign');
    case 'play': return startBattle('mission', ui.sel);
    case 'next': return startBattle('mission', B.li + 1);
    case 'endless': return startBattle('endless');
    case 'hq': ui.hqBack = ui.screen === 'title' ? 'title' : 'campaign'; if (ui.screen === 'result') ui.sel = Math.min(S.done, LEVELS.length - 1); if (B && B.mode !== 'demo') toDemo(); if (!tabCount(ui.tab)) { const t = Object.keys(SHOP_TABS).find(tabCount); if (t) ui.tab = t; } return openScreen('hq');
    case 'tab': ui.tab = b.dataset.id; return openScreen('hq');
    case 'shop': { const k = b.dataset.k, id = k === 'slot' ? +b.dataset.id : b.dataset.id; if (buy(k, id)) { sfx('buy'); toast(`Куплено: ${itemName(k, id)}`); } return openScreen('hq'); }
    case 'help': return openScreen('help');
    case 'reset': if (confirm('Сбросить весь прогресс кампании, медали и покупки?')) { const snd = S.sound; S = defSave(); S.sound = snd; save(); } return openScreen('hq');
    case 'sound': S.sound = S.sound ? 0 : 1; save(); return openScreen(ui.screen);
    case 'music': S.music = S.music !== 0 ? 0 : 1; save(); return openScreen(ui.screen);
    case 'gfx': QUAL = QUAL ? 0 : 1; S.gfx = QUAL; if (!QUAL) RS = Math.min(RS, .8); else { RS = 1; rsMax = 1; } resize(); save(); return openScreen(ui.screen);
    case 'fps': S.fps = S.fps ? 0 : 1; save(); $('#fps').classList.toggle('hidden', !S.fps); return openScreen(ui.screen);
    case 'pause': return openScreen('pause');
    case 'resume': return closeScreen();
    case 'restart': return startBattle(B.mode, B.li);
    case 'quit': return toMenu();
  }
});

// ---------- ввод ----------
function tap(sx, sy) {
  const wx = camX + sx / zoom, wy = (sy - groundY) / zoom;
  if (B.targeting) { cast(B.targeting, wx); B.targeting = null; hud(); return; }
  for (const c of B.drops) if (Math.abs(wx - c.x) < 30 && wy > c.y - 50 && wy < c.y + 14) { collectDrop(c, true); return; }
  for (let i = 0; i < B.slotN; i++) {
    const s = SLOTS[i];
    if (Math.hypot(wx - s.x, wy - (s.y - 10)) < 26) { sfx('click'); if (ui.pop === i) closePop(); else openPop(i); return; }
  }
  closePop(); closeTech();
}
cv.addEventListener('pointerdown', e => {
  audioInit();
  if (!B || B.mode === 'demo' || ui.screen || ptr.id != null) return;
  ptr.id = e.pointerId; ptr.sx = e.clientX; ptr.cam0 = camX; ptr.moved = false;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
});
cv.addEventListener('pointermove', e => {
  ptr.x = e.clientX; ptr.y = e.clientY; ptr.over = true;
  if (e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.sx;
  if (Math.abs(dx) > 9) ptr.moved = true;
  if (ptr.moved) { camX = ptr.cam0 - dx / zoom; clampCam(); if (ui.pop != null) placePop(); }
});
cv.addEventListener('pointerup', e => { if (e.pointerId !== ptr.id) return; ptr.id = null; if (!ptr.moved && B && B.mode !== 'demo' && !ui.screen) tap(e.clientX, e.clientY); });
cv.addEventListener('pointercancel', () => { ptr.id = null; });
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.over = false; });
cv.addEventListener('wheel', e => { if (!B || B.mode === 'demo' || ui.screen) return; camX += (e.deltaY + e.deltaX) / zoom * .9; clampCam(); if (ui.pop != null) placePop(); e.preventDefault(); }, {passive: false});
let miniDrag = false;
const miniMove = e => { const r = $('#mini').getBoundingClientRect(); camX = (e.clientX - r.left) / r.width * WORLD - viewW / 2; clampCam(); if (ui.pop != null) placePop(); };
$('#mini').addEventListener('pointerdown', e => { miniDrag = true; miniMove(e); try { e.target.setPointerCapture(e.pointerId); } catch (er) {} });
$('#mini').addEventListener('pointermove', e => { if (miniDrag) miniMove(e); });
$('#mini').addEventListener('pointerup', () => { miniDrag = false; });

$('#cards').addEventListener('click', e => { const c = e.target.closest('.card'); if (c && B && !ui.screen) { audioInit(); deploy(c.dataset.u); hud(); } });
function useAbil(id) {
  if (!B || ui.screen || B.over) return;
  if ((B.abil[id] || 0) > 0) { sfx('deny'); return; }
  if (B.adefs[id].cost && B.money < B.adefs[id].cost) { sfx('deny'); flashMoney(); toast(`Для пуска нужно ₵${Math.round(B.adefs[id].cost)}`); return; }
  if (ABILS[id].target) { B.targeting = B.targeting === id ? null : id; sfx('click'); if (B.targeting) toast(id === 'nuke' ? 'Укажите цель ядерного удара. Лучше всего — сам улей' : 'Укажите участок поля боя для удара'); }
  else cast(id, 0);
  hud();
}
$('#abils').addEventListener('click', e => { const a = e.target.closest('.abil'); if (a) { audioInit(); useAbil(a.dataset.a); } });
$('#bStance').addEventListener('click', () => { if (!B) return; B.stance = B.stance === 'hold' ? 'attack' : 'hold'; sfx('click'); toast(B.stance === 'hold' ? 'Оборона: войска держат позицию у базы' : 'В атаку: войска наступают на улей'); hud(); });
$('#bSpeed').addEventListener('click', () => { if (!B) return; B.speed = B.speed === 1 ? 2 : 1; sfx('click'); hud(); });
$('#bPause').addEventListener('click', () => { if (B && !B.over) { audioInit(); openScreen('pause'); } });

addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys[e.code] = 1;
  if (!B || B.mode === 'demo' || e.repeat) return;
  audioInit();
  if (ui.screen) { if (e.code === 'Escape' && ui.screen === 'pause') closeScreen(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (B.targeting) { B.targeting = null; hud(); } else if (ui.pop != null) closePop(); else if (ui.tech) closeTech(); else if (!B.over) openScreen('pause'); return; }
  const n = /^Digit([0-9])$/.exec(e.code);
  if (n) { const c = document.querySelectorAll('.card')[(+n[1] + 9) % 10]; if (c) { deploy(c.dataset.u); hud(); } return; }
  const ai = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'].indexOf(e.code);
  if (ai >= 0) { const a = document.querySelectorAll('.abil')[ai]; if (a) useAbil(a.dataset.a); return; }
  if (e.code === 'KeyT') $('#bStance').click();
  if (e.code === 'KeyR') $('#bTech').click();
  if (e.code === 'KeyF') $('#bSpeed').click();
});
addEventListener('keyup', e => { keys[e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (B && B.mode !== 'demo' && !ui.screen && !B.over) openScreen('pause'); });

// Android: полный экран и альбомная ориентация
function goLandscape() {
  if (!mqCoarse.matches) return;
  try {
    const el = document.documentElement, fs = el.requestFullscreen || el.webkitRequestFullscreen;
    const p = document.fullscreenElement || !fs ? Promise.resolve() : fs.call(el, {navigationUI: 'hide'});
    Promise.resolve(p).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  } catch (e) {}
}
addEventListener('pointerup', goLandscape);
// кнопка «Назад» в Android-приложении: true — обработано игрой, false — выйти из приложения
window.onAndroidBack = () => {
  if (!B) return false;
  if (B.mode !== 'demo') {
    if (ui.screen === 'pause') { closeScreen(); return true; }
    if (!ui.screen && !B.over) { if (B.targeting) { B.targeting = null; hud(); } else if (ui.pop != null) closePop(); else if (ui.tech) closeTech(); else openScreen('pause'); return true; }
    toMenu(); return true;
  }
  if (ui.screen && ui.screen !== 'title') { openScreen('title'); return true; }
  return false;
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- камера и цикл ----------
function camera(dt) {
  if (B.mode === 'demo') { camX = (WORLD - viewW) / 2 + Math.sin(time * .07) * Math.max(0, (WORLD - viewW) / 2 - 60); return; }
  if (B.over) { const tx = B.over === 'win' ? X1 + 110 - viewW / 2 : 110 - viewW / 2; camX += (tx - camX) * Math.min(1, dt * 2.5); clampCam(); return; }
  const k = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (k) { camX += k * 950 * dt; clampCam(); if (ui.pop != null) placePop(); }
}
let last = 0, hudT = 0, ftAvg = 1 / 60, slowT = 0, fastT = 0, fpsN = 0, fpsT = 0;
QUAL = S.gfx === 0 ? 0 : 1; if (!QUAL) RS = .8;
$('#fps').classList.toggle('hidden', !S.fps);
function frame(ts) {
  const raw = (ts - last) / 1000 || 0, dt = Math.min(.05, raw); last = ts; time += dt;
  if (raw > 0 && raw < .5 && B && B.mode !== 'demo' && !B.paused && !ui.screen) { // подстройка под телефон
    ftAvg += (raw - ftAvg) * .05;
    if (ftAvg > 1 / 45) { slowT += raw; fastT = 0; } else { slowT = Math.max(0, slowT - raw * .5); fastT = ftAvg < 1 / 55 ? fastT + raw : 0; }
    if (slowT > 1.6) { // сначала снижаем разрешение, потом упрощаем эффекты
      slowT = 0; ftAvg = 1 / 50;
      if (RS > .56) { rsMax = RS - .05; RS = Math.max(.55, RS - .15); resize(); }
      else if (QUAL && S.gfx == null) { QUAL = 0; toast('Включена быстрая графика для плавности'); }
    } else if (fastT > 6 && RS < Math.min(1, rsMax)) { fastT = 0; RS = Math.min(1, rsMax, RS + .1); resize(); }
  }
  if (S.fps) { fpsN++; fpsT += raw; if (fpsT > .5) { $('#fps').textContent = `${Math.round(fpsN / fpsT)} FPS · ${Math.round(RS * 100)}%${QUAL ? '' : ' · быстрая'}`; fpsN = 0; fpsT = 0; } }
  if (B) {
    if (!B.paused && !(mqCoarse.matches && mqPortrait.matches)) for (let i = 0; i < B.speed; i++) update(dt);
    camera(dt); render();
    if (B.mode !== 'demo') { if ((hudT -= dt) <= 0) { hud(); hudT = .1; } drawMini(); }
  }
  musTick();
  requestAnimationFrame(frame);
}
resize();
toMenu();
requestAnimationFrame(frame);

// отладочный доступ для автотестов
window._dbg = {get B() { return B; }, get S() { return S; }, set S(v) { S = v; }, update, deploy, cast, buildTurret, startBattle, spawn, finishBattle, buy, canBuy, defSave, research, buyField};
