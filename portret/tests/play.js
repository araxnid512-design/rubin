/* Проверка механик без экрана: сундук поднимается и убивает врага, щит работает, каждого босса можно победить, случайные нажатия не роняют игру. */
require('../src/levels.js'); require('../src/engine.js');
const GM = globalThis.GAME; let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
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
for (let lv = 0; lv < 5; lv++) { /* боссы */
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
  try { for (let lv = 0; lv < 5; lv++) { const G = GM.newGame('ron'); GM.startLevel(G, lv); let inp = {}; for (let i = 0; i < 20000; i++) { if (i % 12 === 0) inp = { left: r() < .2, right: r() < .65, up: r() < .2, down: r() < .15, a: r() < .45, b: r() < .4 }; GM.tick(G, inp); ticks++; if (G.mode === 'gameover') { G.lives = 3; GM.startLevel(G, lv); } if (G.mode === 'clear') break; if (G.ents.length > 400) throw new Error('слишком много объектов: ' + G.ents.length); } } } catch (e) { err = e; }
  ok(!err, 'случайные нажатия, ' + ticks + ' шагов без ошибок' + (err ? ': ' + err.stack : ''));
}
process.exit(fail ? 1 : 0);
