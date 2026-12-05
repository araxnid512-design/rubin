/* Проверка механик без экрана: сундук поднимается и убивает врага, щит работает, каждого босса можно победить, случайные нажатия не роняют игру. */
require('../src/levels.js'); require('../src/engine.js');
const GM = globalThis.GAME; let fail = 0;
/* VIEW=498,112,120 — та же проверка для широкого экрана телефона (ширина поля и отступы камеры под кнопки) */
if (process.env.VIEW) GM.setView(...process.env.VIEW.split(',').map(Number)); const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const run = (G, n, inp) => { for (let i = 0; i < n; i++) GM.tick(G, typeof inp === 'function' ? inp(i) : (inp || {})); };
{ /* поднять и бросить */
  const G = GM.newGame('harry'); GM.startLevel(G, 0); G.noHurt = true; const crate = G.ents.filter(e => e.kind === 'crate').sort((a, b) => a.x - b.x)[0]; G.P.x = crate.x - 12; run(G, 3, { right: 1 }); run(G, 1, { b: 1 }); run(G, 10);
  ok(G.P.carry === crate, 'сундук поднят над головой');
  const foe = G.ents.find(e => e.kind === 'enemy' && e.type === 'armor'); G.P.x = foe.x - 34; G.P.y = foe.y - 4; G.cam = Math.max(0, G.P.x - 100); run(G, 2, { right: 1 }); run(G, 1, { right: 1, b: 1 }); run(G, 30, {});
  ok(foe.dead, 'брошенный сундук убил доспехи'); ok(crate.dead, 'сундук разбился'); ok(G.score >= 100, 'очки начислены: ' + G.score);
}
{ /* сундук со звездой и щит */
  const G = GM.newGame('harry'); GM.startLevel(G, 0); const cr = G.ents.filter(e => e.kind === 'crate' && e.bonus === 'star').sort((a, b) => a.x - b.x)[0]; G.P.x = cr.x - 12; run(G, 3, { right: 1 }); run(G, 1, { b: 1 }); run(G, 60, {});
  ok(G.ents.some(e => e.kind === 'item' && e.type === 'star' && !e.float) || G.stars > 0, 'из сундука выпала звезда');
  const foe = G.ents.find(e => e.kind === 'enemy' && e.type === 'armor'); foe.x = G.P.x + 30; foe.y = G.P.y + 4; foe.dir = -1; const hp = G.P.hp; run(G, 120, { down: 1 });
  ok(foe.dead && G.P.hp === hp, 'щит из сундука: враг погиб, герой цел'); ok(!G.P.carry, 'щит-сундук разбился');
}
{ /* урон и гибель */
  const G = GM.newGame('harry'); GM.startLevel(G, 0); const foe = G.ents.find(e => e.kind === 'enemy'); G.P.x = foe.x; G.P.y = foe.y - 4; run(G, 2); ok(G.P.hp === 2, 'касание врага отнимает сердце'); run(G, 130); G.P.x = foe.x; G.P.y = foe.y - 4; run(G, 2); G.P.inv = 0; G.P.x = foe.x; run(G, 2); G.P.inv = 0; G.P.x = foe.x; run(G, 3);
  ok(G.mode === 'dead' || G.lives < 3, 'после трёх ударов герой теряет жизнь'); run(G, 140); ok(G.mode === 'play' && G.lives === 2 && G.P.hp === 3, 'возрождение с тремя сердцами, жизней ' + G.lives);
}
{ /* зелья: щит, прыжок, сила */
  let G = GM.newGame('harry'); GM.startLevel(G, 0); let foe = G.ents.find(e => e.kind === 'enemy'); G.P.shield = 1500; G.P.x = foe.x; G.P.y = foe.y - 4; run(G, 2);
  ok(G.P.hp === 3 && G.P.shield === 0, 'зелье щита: пузырь лопнул, сердца целы'); G.P.inv = 0; G.P.x = foe.x; G.P.y = foe.y - 4; run(G, 2); ok(G.P.hp === 2, 'без щита удар снова отнимает сердце');
  const apex = boost => { const g = GM.newGame('harry'); GM.startLevel(g, 0); g.noHurt = true; run(g, 30); g.P.boost = boost; const y0 = g.P.y; let top = y0; run(g, 1, { a: 1 }); for (let i = 0; i < 70; i++) { GM.tick(g, { a: 1 }); top = Math.min(top, g.P.y); } return y0 - top; };
  const h0 = apex(0), h1 = apex(840); ok(h1 > h0 + 12, 'зелье прыжка: высота ' + Math.round(h0) + ' → ' + Math.round(h1) + ' точек');
  G = GM.newGame('harry'); GM.startLevel(G, 0); G.noHurt = true; const crate = G.ents.filter(e => e.kind === 'crate').sort((a, b) => a.x - b.x)[0]; G.P.x = crate.x - 12; run(G, 3, { right: 1 }); run(G, 1, { b: 1 }); run(G, 10);
  const foes = G.ents.filter(e => e.kind === 'enemy' && e.type === 'armor').slice(0, 2); foe = foes[0]; foe.x = foe.x0; /* на широком экране враг просыпается раньше и успевает отойти — ставим его на место */ G.P.x = foe.x - 40; G.P.y = foe.y - 4; foes[1].x = foe.x + 30; foes[1].y = foe.y; foes[1].x0 = foes[1].x; G.cam = Math.max(0, G.P.x - 100); G.P.power = 840; run(G, 2, { right: 1 }); run(G, 1, { right: 1, b: 1 }); run(G, 40, {});
  ok(foes[0].dead && foes[1].dead, 'зелье силы: один сундук пробил двух врагов подряд');
  G = GM.newGame('harry'); GM.startLevel(G, 3); const kinds = new Set(G.ents.filter(e => e.kind === 'crate').map(e => e.bonus)); ok(['potS', 'potJ', 'potF'].every(k => kinds.has(k)), 'в оранжерее в сундуках спрятаны все три зелья');
  const pc = G.ents.find(e => e.kind === 'crate' && e.bonus === 'potS'); G.noHurt = true; G.P.x = pc.x - 12; G.P.y = pc.y - 4; run(G, 12); G.P.dir = 1; run(G, 3, { right: 1 }); run(G, 1, { b: 1 }); run(G, 10); run(G, 1, { b: 1 }); run(G, 50, {});
  ok(G.ents.some(e => e.kind === 'item' && e.type === 'potS') || G.P.shield > 0, 'из разбитого сундука выпало зелье щита');
}
{ /* Железный Страж: пока идёт со щитом, сундуки отскакивают */
  const G = GM.newGame('harry'); GM.startLevel(G, 5); G.noHurt = true; GM.enterBoss(G); run(G, 200); let t = 0; while (G.mode !== 'boss' && t++ < 600) run(G, 1); const B = G.boss, hp = B.hp; B.st = 'walk'; B.st_t = 0;
  const c = G.ents.find(e => e.kind === 'crate' && !e.dead && e.state === 'rest'); G.P.x = c.x - 12; G.P.y = c.y - 4; run(G, 8); run(G, 3, { right: 1 }); run(G, 1, { b: 1 }); run(G, 10); const face = B.x > G.P.x ? 'right' : 'left'; B.st_t = 0; run(G, 2, { [face]: 1 }); run(G, 1, { [face]: 1, b: 1 }); run(G, 40, {});
  ok(B.hp === hp && c.dead, 'страж со щитом: сундук отскочил, здоровье босса ' + B.hp + ' из ' + hp);
}
for (let lv = 0; lv < GM.LEVELS.length; lv++) { /* боссы */
  const G = GM.newGame('harry'); GM.startLevel(G, lv); G.noHurt = true; G.P.x = G.L.door.x; G.P.y = 172; run(G, 60); ok(G.inBoss, GM.LEVELS[lv].bossName + ': дверь ведёт на арену');
  let t = 0, bt = 0; for (; t < 60 * 240 && G.mode !== 'clear'; t++) {
    const P = G.P, B = G.boss, inp = {}; bt++;
    if (G.mode === 'boss') {
      if (!P.carry) { let best = null; for (const e of G.ents) if (e.kind === 'crate' && !e.dead && e.state === 'rest' && (!best || Math.abs(e.x - P.x) < Math.abs(best.x - P.x))) best = e;
        if (best) { const dx = best.x + 8 - (P.x + 5); if (Math.abs(dx) > 13) inp[dx > 0 ? 'right' : 'left'] = 1; else { if ((dx > 0) !== (P.dir > 0)) inp[dx > 0 ? 'right' : 'left'] = 1; else if (bt % 6 === 0) inp.b = 1; } } }
      else if (B.vis && B.vuln && B.flash === 0) { const dx = B.x + B.w / 2 - (P.x + 5), low = B.y + B.h > P.y - 2;
        if (low) { if ((dx > 0) !== (P.dir > 0)) inp[dx > 0 ? 'right' : 'left'] = 1; else if (Math.abs(dx) < 110 && bt % 5 === 0) inp.b = 1; }
        else if (Math.abs(dx) > 5) inp[dx > 0 ? 'right' : 'left'] = 1; else if (bt % 5 === 0) { inp.up = 1; inp.b = 1; } }
    }
    GM.tick(G, inp);
  }
  ok(G.mode === 'clear', GM.LEVELS[lv].bossName + ': побеждён за ' + Math.round(t / 60) + ' с (бот без уклонений, урон выключен)');
}
{ /* случайные нажатия */
  let seed = 1; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; let err = null, ticks = 0;
  try { for (let lv = 0; lv < GM.LEVELS.length; lv++) { const G = GM.newGame('ron'); GM.startLevel(G, lv); let inp = {}; for (let i = 0; i < 20000; i++) { if (i % 12 === 0) inp = { left: r() < .2, right: r() < .65, up: r() < .2, down: r() < .15, a: r() < .45, b: r() < .4 }; GM.tick(G, inp); ticks++; if (G.mode === 'gameover') { G.lives = 3; GM.startLevel(G, lv); } if (G.mode === 'clear') break; if (G.ents.length > 400) throw new Error('слишком много объектов: ' + G.ents.length); } } } catch (e) { err = e; }
  ok(!err, 'случайные нажатия, ' + ticks + ' шагов без ошибок' + (err ? ': ' + err.stack : ''));
}
/* Листки дневника: на каждом уровне ровно один, подбирается, даёт звук 'note' и 300 очков; на арене босса листков нет. */
{
  let all = true, msg = [];
  for (let lv = 0; lv < GM.LEVELS.length; lv++) { const G = GM.newGame('harry'); GM.startLevel(G, lv); const notes = G.ents.filter(e => e.kind === 'item' && e.type === 'note');
    if (notes.length !== 1 || G.L.note !== notes[0]) { all = false; msg.push('уровень ' + (lv + 1) + ': листков ' + notes.length); continue; }
    const n = notes[0], stars = G.ents.filter(e => e.kind === 'item' && e.type === 'star').length; G.noHurt = true; G.P.x = n.x; G.P.y = n.y - 4; G.P.vy = 0; const sc = G.score; GM.tick(G, {});
    if (!(G.note === true && G.sfx.indexOf('note') >= 0 && G.score - sc === 300 && n.dead)) { all = false; msg.push('уровень ' + (lv + 1) + ': листок не подобрался'); }
    if (stars < 5) { all = false; msg.push('уровень ' + (lv + 1) + ': осталось мало звёзд (' + stars + ')'); }
    GM.enterBoss(G); if (G.ents.some(e => e.type === 'note')) { all = false; msg.push('уровень ' + (lv + 1) + ': листок на арене'); } }
  ok(all, 'листки дневника: по одному на каждом из ' + GM.LEVELS.length + ' уровней, подбираются (звук, +300 очков, флаг уровня)' + (msg.length ? ' — ' + msg.join('; ') : ''));
  const G = GM.newGame('ron'); GM.startLevel(G, 0); ok(G.note === false, 'листок: в начале уровня флаг сброшен');
}
process.exit(fail ? 1 : 0);
