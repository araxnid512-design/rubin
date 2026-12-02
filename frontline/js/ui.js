'use strict';
// ===== Интерфейс: HUD, экраны, ввод, главный цикл =====
const $ = s => document.querySelector(s);
const ui = {pop: null, screen: null, sel: 0};
const ptr = {x: 0, y: 0, over: false, id: null, sx: 0, cam0: 0, moved: false};
const keys = {};
const mqCoarse = matchMedia('(pointer:coarse)'), mqPortrait = matchMedia('(orientation:portrait)');

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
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
const ABIL_KEYS = ['Z', 'X', 'C'];
function buildHud() {
  const cards = $('#cards'); cards.innerHTML = '';
  UNIT_ORDER.filter(id => B.ul.units.includes(id)).forEach((id, i) => {
    const d = UNITS[id], b = document.createElement('button');
    b.className = 'card'; b.dataset.u = id; b.title = `${d.n} — ${d.d}`;
    b.innerHTML = `<canvas width="120" height="84"></canvas><span class="nm">${d.n}</span><span class="cost">${d.cost}</span><kbd>${i + 1}</kbd><i class="cdv"></i>`;
    cards.appendChild(b); portrait(b.querySelector('canvas'), id, 0);
  });
  const ab = $('#abils'); ab.innerHTML = '';
  ABIL_ORDER.filter(id => B.ul.abils.includes(id)).forEach((id, i) => {
    const A = ABILS[id], b = document.createElement('button');
    b.className = 'abil'; b.dataset.a = id; b.title = `${A.n} — ${A.d}`;
    b.innerHTML = `<span>${A.i}</span><small>${A.s}</small><kbd>${ABIL_KEYS[i]}</kbd><i class="cdv"></i><b></b>`;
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
  const D = B.dir;
  $('#wave').textContent = D.start > 0 ? `Пришельцы приближаются… ${Math.ceil(D.start)}` : (D.wave ? `ВОЛНА ${D.wave} · следующая через ${Math.max(0, Math.ceil(D.waveT))} с` : `Первая волна через ${Math.max(0, Math.ceil(D.waveT))} с`) + ` · ${fmtT(B.t)}`;
  for (const c of document.querySelectorAll('.card')) {
    const id = c.dataset.u, d = UNITS[id], cd = B.cards[id] || 0, max = d.cd * (1 - .1 * lv('train'));
    c.classList.toggle('poor', B.money < d.cost);
    c.classList.toggle('ready', B.money >= d.cost && cd <= 0);
    c.querySelector('.cdv').style.height = (cd > 0 ? cd / max * 100 : 0) + '%';
  }
  for (const a of document.querySelectorAll('.abil')) {
    const id = a.dataset.a, cd = B.abil[id] || 0, max = ABILS[id].cd * (1 - .15 * lv('sky'));
    a.querySelector('.cdv').style.height = (cd > 0 ? cd / max * 100 : 0) + '%';
    a.querySelector('b').textContent = cd > 0 ? Math.ceil(cd) : '';
    a.classList.toggle('ready', cd <= 0); a.classList.toggle('on', B.targeting === id);
  }
  const st = $('#bStance'), hold = B.stance === 'hold';
  st.classList.toggle('hold', hold); st.innerHTML = hold ? '🛡️<small>Оборона</small>' : '⚔️<small>В атаку</small>';
  $('#bSpeed').textContent = '×' + B.speed;
  if (ui.pop != null) refreshPop();
}
function drawMini() {
  const c = $('#mini'), g = c.getContext('2d'), w = c.width, h = c.height, k = w / WORLD;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#4e9a2c'; g.fillRect(0, 0, X0 * k, h);
  g.fillStyle = '#6a2ab0'; g.fillRect(X1 * k, 0, w - X1 * k, h);
  for (const u of B.units) {
    if (u.dead) continue;
    g.fillStyle = u.side ? (u.def.boss ? '#ff40ff' : '#c890ff') : '#a8f070';
    const s = u.def.boss ? 4 : u.def.w > 40 ? 2.5 : 1.6;
    g.fillRect(u.x * k - s * dpr / 2, (u.def.fly ? h * .25 : h * .62) - s * dpr / 2, s * dpr, s * dpr);
  }
  g.strokeStyle = 'rgba(255,240,200,.85)'; g.lineWidth = 1.2 * dpr;
  g.strokeRect(Math.max(0, camX * k), .5 * dpr, viewW * k, h - dpr);
  if (B.targeting) { g.fillStyle = 'rgba(255,150,60,.25)'; g.fillRect(camX * k, 0, viewW * k, h); }
}

// ---------- окно турели ----------
function openPop(i) {
  ui.pop = i; const p = $('#pop'), t = B.turrets[i];
  let h = `<div class="ph"><span>${t ? TURRETS[t.id].n : 'Позиция турели'}</span><button data-p="x">✕</button></div>`;
  if (!t) {
    for (const id in TURRETS) {
      const T = TURRETS[id], ok = B.ul.turrets.includes(id), c = turCost(id);
      h += `<button class="topt" data-p="buy" data-id="${id}" data-c="${ok ? c : 1e9}"><canvas width="84" height="64" data-t="${id}"></canvas><span><b>${T.n}</b><small>${ok ? T.d : 'Откроется в кампании'}</small></span><em>${ok ? '₵' + c : '🔒'}</em></button>`;
    }
  } else {
    const st = turStats(t);
    h += `<div class="tinfo"><canvas width="108" height="80" data-t="${t.id}"></canvas><div>Уровень <span class="pips">${[1, 2, 3].map(l => `<i class="${l <= t.lvl ? 'on' : ''}"></i>`).join('')}</span><br>Урон ${Math.round(st.dmg)} · дальность ${Math.round(st.range)}<br><span style="color:var(--mut)">${TURRETS[t.id].d}</span></div></div>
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

// ---------- экраны ----------
const stars = n => [1, 2, 3].map(i => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('');
function unlockNames(ul) {
  const out = [];
  for (const id of ul.units || []) out.push('боец «' + UNITS[id].n + '»');
  for (const id of ul.turrets || []) out.push('турель «' + TURRETS[id].n + '»');
  for (const id of ul.abils || []) out.push('способность «' + ABILS[id].n + '»');
  return out;
}
const SCREENS = {
  title: () => `<div class="title"><div class="logo"><small>ВТОРЖЕНИЕ · 2041</small><h1>ПОСЛЕДНИЙ<br><span>РУБЕЖ</span></h1><p>Удержите базу и уничтожьте улей пришельцев</p></div>
    <div class="menu"><button class="btn big gold" data-a="campaign">▶ Кампания ${S.done ? `<span class="pill">${S.done}/${MISSIONS.length}</span>` : ''}</button>
    <button class="btn" data-a="hq">🎖 Штаб: улучшения ${S.medals ? `<span class="pill">${S.medals}</span>` : ''}</button>
    <button class="btn ${S.done >= 3 ? '' : 'lock'}" data-a="endless">♾ Бесконечная оборона ${S.done >= 3 ? (S.best ? `<span class="pill">рекорд ${S.best}</span>` : '') : '🔒'}</button>
    <button class="btn" data-a="help">❓ Как играть</button></div></div>
    <button class="snd" data-a="sound">${S.sound ? '🔊' : '🔇'}</button>`,
  campaign: () => {
    const sel = ui.sel, M = MISSIONS[sel], open = sel <= S.done;
    let path = 'M', nodes = '';
    MISSIONS.forEach((m, i) => {
      path += `${i ? ' L' : ''}${m.mx} ${m.my}`;
      const cls = i < S.done ? 'done' : i === S.done ? 'next' : 'lock';
      nodes += `<button class="node ${cls} ${i === sel ? 'sel' : ''}" style="left:${m.mx}%;top:${m.my}%" data-a="msel" data-i="${i}"><i><span>${i < S.done ? '✓' : i <= S.done ? i + 1 : '🔒'}</span></i><em>${i < S.done ? '★'.repeat(S.stars[i] || 0) : '&nbsp;'}</em><b>${m.n}</b></button>`;
    });
    const foes = [...new Set(M.pool.map(p => p[0]).concat(M.boss ? ['titan'] : []))];
    const ul = unlockNames(M.unlock);
    return `<div class="win"><div class="wh"><button class="back" data-a="title">← Меню</button><span>Кампания</span><span class="sp"></span><span class="medals">🎖 ${S.medals}</span></div>
      <div class="wb" style="display:flex"><div class="camp">
        <div class="cmap"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#f0c04055" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>${nodes}</div>
        <div class="minfo"><div class="k">Миссия ${sel + 1} из ${MISSIONS.length}</div><h3>${M.n}</h3><div class="stars">${stars(S.stars[sel] || 0)}</div><div class="ds">${M.d}</div>
          <div class="k">Противник · прочность улья ${M.ebase}</div><div class="foes">${foes.map(f => `<div title="${ALIENS[f].n} — ${ALIENS[f].d}"><canvas width="92" height="68" data-f="${f}"></canvas><small>${ALIENS[f].n}</small></div>`).join('')}</div>
          ${ul.length ? `<div class="k">Награда</div><div class="unl">🔓 ${ul.join('<br>🔓 ')}</div>` : M.final ? '<div class="unl">♦ Финал кампании</div>' : ''}
          <button class="btn big gold" data-a="play" ${open ? '' : 'disabled'}>${open ? '▶ В бой' : '🔒 Пройдите предыдущую'}</button></div>
      </div></div></div>`;
  },
  hq: () => {
    let h = `<div class="win"><div class="wh"><button class="back" data-a="title">← Меню</button><span>Штаб</span><span class="sp"></span><span class="medals">🎖 ${S.medals}</span></div><div class="wb">
      <p>Медали 🎖 выдаются за победы (за звёзды и первое прохождение) и рекорды бесконечной обороны. Улучшения действуют во всех боях.</p><div class="upg">`;
    for (const id in UPGRADES) {
      const u = UPGRADES[id], l = lv(id), cost = l + 1, max = l >= u.max;
      h += `<div class="uc"><div class="ic">${u.i}</div><div class="in"><b>${u.n}</b><span class="pips">${Array.from({length: u.max}, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><small>${u.d}</small></div>
        ${max ? '<span style="color:var(--grn);font-weight:900">MAX</span>' : `<button class="btn gold" data-a="buy" data-id="${id}" ${S.medals >= cost ? '' : 'disabled'}>🎖 ${cost}</button>`}</div>`;
    }
    return h + `</div><p style="margin-top:14px"><button class="btn red" data-a="reset" style="font-size:11px;padding:5px 10px">Сбросить весь прогресс</button></p></div></div>`;
  },
  help: () => `<div class="win narrow"><div class="wh"><button class="back" data-a="${B && B.mode !== 'demo' ? 'pause' : 'title'}">← Назад</button><span>Как играть</span></div><div class="wb"><ul class="help">
    <li>Слева — ваша база, справа — <b>улей пришельцев</b>. Разрушьте улей раньше, чем пришельцы разрушат базу.</li>
    <li><b>Кредиты ₵</b> поступают постоянно и за каждого убитого пришельца. Тратьте их на бойцов — карточки внизу экрана.</li>
    <li>После вызова боец готовится какое-то время — следите за затемнением карточки.</li>
    <li><b>Турели</b> ставятся на базе: нажмите на позицию «+». Их можно улучшать до 3 уровня и продавать.</li>
    <li><b>Тактика</b>: «В атаку» — бойцы идут к улью; «Оборона» — держат позицию у базы, пока вы копите силы.</li>
    <li><b>Способности</b>: авиаудар и ЭМИ — нажмите кнопку и укажите участок поля; подкрепление срабатывает сразу.</li>
    <li>Летающих пришельцев бьют только стрелки, дроны и зенитки. Гранатомёты и ракеты сильны против брони.</li>
    <li>За победы дают <b>медали 🎖</b> — тратьте их в штабе на постоянные улучшения.</li>
    <li>ПК: <kbd>A</kbd>/<kbd>D</kbd>, стрелки, колесо или перетаскивание — обзор; <kbd>1</kbd>–<kbd>8</kbd> бойцы; <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> способности; <kbd>T</kbd> тактика; <kbd>F</kbd> скорость; <kbd>Esc</kbd> пауза.</li>
    <li>Телефон: проведите пальцем по полю боя или по полосе карты сверху, чтобы осмотреться.</li></ul></div></div>`,
  pause: () => `<div class="win narrow"><div class="wh"><span>Пауза</span><span class="sp"></span><small>${B.M.n} · ${fmtT(B.t)}</small></div><div class="wb" style="display:flex;flex-direction:column;gap:8px;align-items:stretch">
    <button class="btn big gold" data-a="resume">▶ Продолжить</button><button class="btn" data-a="restart">↻ Начать заново</button><button class="btn" data-a="help">❓ Как играть</button>
    <button class="btn" data-a="sound">${S.sound ? '🔊 Звук включён' : '🔇 Звук выключен'}</button><button class="btn red" data-a="quit">⏏ Выйти из боя</button></div></div>`,
  result: (r) => {
    if (r.endless) return `<div class="win narrow"><div class="res win"><h1>РУБЕЖ ПАЛ</h1><p>Вы продержались до волны</p><div class="stars" style="font-size:54px">${r.wave}</div>
      <div class="stats"><div>Рекорд<b>${S.best}</b></div><div>Время<b>${fmtT(B.t)}</b></div><div>Убито<b>${B.kills}</b></div><div>Медали<b>+${r.medals}</b></div></div>
      <div class="btns"><button class="btn gold" data-a="restart">↻ Ещё раз</button><button class="btn" data-a="hq">🎖 Штаб</button><button class="btn" data-a="title">Меню</button></div></div></div>`;
    const next = r.win && B.mi + 1 < MISSIONS.length;
    return `<div class="win narrow"><div class="res ${r.win ? 'win' : 'lose'}"><h1>${r.win ? (MISSIONS[B.mi].final ? 'ВТОРЖЕНИЕ ОСТАНОВЛЕНО' : 'ПОБЕДА') : 'ПОРАЖЕНИЕ'}</h1>
      ${r.win ? `<div class="stars">${[1, 2, 3].map(i => `<span class="${i <= r.stars ? '' : 'off'}" style="animation-delay:${.2 + i * .25}s">★</span>`).join('')}</div>` : '<p>Пришельцы прорвали оборону. Попробуйте другую тактику: турели, оборона и способности.</p>'}
      <div class="stats"><div>Время<b>${fmtT(B.t)}</b></div><div>Убито<b>${B.kills}</b></div><div>Потери<b>${B.lost}</b></div>${r.win ? `<div>База<b>${Math.round(B.base[0].hp / B.base[0].max * 100)}%</b></div><div>Медали<b>+${r.medals}</b></div>` : ''}</div>
      ${r.unl.length ? `<div class="unl">🔓 Открыто: ${r.unl.join(', ')}</div>` : ''}
      <div class="btns">${next ? '<button class="btn gold" data-a="next">▶ Следующая миссия</button>' : ''}<button class="btn ${r.win ? '' : 'gold'}" data-a="restart">↻ ${r.win ? 'Переиграть' : 'Ещё раз'}</button><button class="btn" data-a="hq">🎖 Штаб</button><button class="btn" data-a="map">Карта</button></div></div></div>`;
  },
};
function openScreen(name, data) {
  ui.screen = name; closePop();
  if (B && B.mode !== 'demo') { B.paused = true; B.targeting = null; }
  const s = $('#screen'); s.className = 'on s-' + name; s.innerHTML = SCREENS[name](data);
  for (const c of s.querySelectorAll('canvas[data-f]')) portrait(c, c.dataset.f, 1);
}
function closeScreen() { ui.screen = null; $('#screen').className = ''; $('#screen').innerHTML = ''; if (B) B.paused = false; }
function startBattle(mode, mi) {
  closeScreen(); closePop();
  $('#hud').classList.remove('hidden'); resize();
  newBattle(mode, mi); buildHud(); hud(); resize(); clampCam();
  toast(mode === 'endless' ? 'Держитесь как можно дольше!' : 'Вызывайте бойцов карточками внизу. Турели — позиции «+» на базе');
}
function toMenu() {
  closePop(); $('#hud').classList.add('hidden'); resize();
  newBattle('demo'); openScreen('title');
}
function finishBattle() {
  if (B.M.endless) {
    const w = B.dir.wave, prev = S.best; let medals = 0;
    if (w > prev) { medals = Math.floor(w / 5) - Math.floor(prev / 5); S.best = w; }
    S.medals += medals; save();
    return openScreen('result', {endless: 1, wave: w, medals});
  }
  const win = B.over === 'win'; let st = 0, medals = 0, unl = [];
  if (win) {
    const r = B.base[0].hp / B.base[0].max; st = r >= .75 ? 3 : r >= .4 ? 2 : 1;
    const prev = S.stars[B.mi] || 0, first = S.done <= B.mi;
    medals = Math.max(0, st - prev) + (first ? 2 : 0);
    S.stars[B.mi] = Math.max(prev, st);
    if (first) { S.done = B.mi + 1; unl = unlockNames(MISSIONS[B.mi].unlock); if (S.done === 3) unl.push('режим «Бесконечная оборона»'); }
    S.medals += medals; save();
  }
  openScreen('result', {win, stars: st, medals, unl});
}
$('#screen').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.classList.contains('lock')) return;
  audioInit(); sfx('click');
  const a = b.dataset.a;
  switch (a) {
    case 'title': if (B && B.mode !== 'demo') return toMenu(); return openScreen('title');
    case 'campaign': ui.sel = Math.min(S.done, MISSIONS.length - 1); return openScreen('campaign');
    case 'map': ui.sel = Math.min(S.done, MISSIONS.length - 1); closePop(); $('#hud').classList.add('hidden'); resize(); newBattle('demo'); return openScreen('campaign');
    case 'msel': ui.sel = +b.dataset.i; return openScreen('campaign');
    case 'play': return startBattle('mission', ui.sel);
    case 'next': return startBattle('mission', B.mi + 1);
    case 'endless': return startBattle('endless');
    case 'hq': if (B && B.mode !== 'demo') { $('#hud').classList.add('hidden'); resize(); newBattle('demo'); } return openScreen('hq');
    case 'help': return openScreen('help');
    case 'buy': { const id = b.dataset.id, c = lv(id) + 1; if (S.medals >= c && lv(id) < UPGRADES[id].max) { S.medals -= c; S.upg[id] = lv(id) + 1; save(); sfx('build'); } return openScreen('hq'); }
    case 'reset': if (confirm('Сбросить весь прогресс кампании, медали и улучшения?')) { S = {v: 1, done: 0, stars: [], medals: 0, upg: {}, best: 0, sound: S.sound}; save(); } return openScreen('hq');
    case 'sound': S.sound = S.sound ? 0 : 1; save(); return openScreen(ui.screen);
    case 'pause': return openScreen('pause');
    case 'resume': return closeScreen();
    case 'restart': return startBattle(B.mode, B.mi);
    case 'quit': return toMenu();
  }
});

// ---------- ввод ----------
function tap(sx, sy) {
  const wx = camX + sx / zoom, wy = (sy - groundY) / zoom;
  if (B.targeting) { cast(B.targeting, wx); B.targeting = null; hud(); return; }
  for (let i = 0; i < SLOTS.length; i++) {
    const s = SLOTS[i];
    if (Math.hypot(wx - s.x, wy - (s.y - 10)) < 32) { sfx('click'); if (ui.pop === i) closePop(); else openPop(i); return; }
  }
  closePop();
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
  if (ABILS[id].target) { B.targeting = B.targeting === id ? null : id; sfx('click'); if (B.targeting) toast('Укажите участок поля боя для удара'); }
  else cast(id, 0);
  hud();
}
$('#abils').addEventListener('click', e => { const a = e.target.closest('.abil'); if (a) { audioInit(); useAbil(a.dataset.a); } });
$('#bStance').addEventListener('click', () => { if (!B) return; B.stance = B.stance === 'hold' ? 'attack' : 'hold'; sfx('click'); toast(B.stance === 'hold' ? 'Оборона: бойцы держат позицию у базы' : 'В атаку: бойцы наступают на улей'); hud(); });
$('#bSpeed').addEventListener('click', () => { if (!B) return; B.speed = B.speed === 1 ? 2 : 1; sfx('click'); hud(); });
$('#bPause').addEventListener('click', () => { if (B && !B.over) { audioInit(); openScreen('pause'); } });

addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys[e.code] = 1;
  if (!B || B.mode === 'demo' || e.repeat) return;
  audioInit();
  if (ui.screen) { if (e.code === 'Escape' && ui.screen === 'pause') closeScreen(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (B.targeting) { B.targeting = null; hud(); } else if (ui.pop != null) closePop(); else if (!B.over) openScreen('pause'); return; }
  const n = /^Digit([1-8])$/.exec(e.code);
  if (n) { const c = document.querySelectorAll('.card')[+n[1] - 1]; if (c) { deploy(c.dataset.u); hud(); } return; }
  const ai = ['KeyZ', 'KeyX', 'KeyC'].indexOf(e.code);
  if (ai >= 0) { const a = document.querySelectorAll('.abil')[ai]; if (a) useAbil(a.dataset.a); return; }
  if (e.code === 'KeyT') $('#bStance').click();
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
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- камера и цикл ----------
function camera(dt) {
  if (B.mode === 'demo') { camX = (WORLD - viewW) / 2 + Math.sin(time * .07) * Math.max(0, (WORLD - viewW) / 2 - 60); return; }
  if (B.over) { const tx = B.over === 'win' ? X1 + 110 - viewW / 2 : 110 - viewW / 2; camX += (tx - camX) * Math.min(1, dt * 2.5); clampCam(); return; }
  const k = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (k) { camX += k * 950 * dt; clampCam(); if (ui.pop != null) placePop(); }
}
let last = 0, hudT = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; time += dt;
  if (B) {
    if (!B.paused && !(mqCoarse.matches && mqPortrait.matches)) for (let i = 0; i < B.speed; i++) update(dt);
    camera(dt); render();
    if (B.mode !== 'demo') { if ((hudT -= dt) <= 0) { hud(); hudT = .1; } drawMini(); }
  }
  requestAnimationFrame(frame);
}
resize();
toMenu();
requestAnimationFrame(frame);

// отладочный доступ для автотестов
window._dbg = {get B() { return B; }, get S() { return S; }, update, deploy, cast, buildTurret, startBattle, spawn, finishBattle};
