/* Проверка правил без экрана: за игрока играет тот же «бот», что и за противника. Для каждой дуэли — много боёв с разными
   случайными числами: бой должен заканчиваться, не падать, а доля побед показывает, насколько дуэль трудна. */
require('../src/rules.js'); const R = globalThis.RULES; let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
/* что игрок успевает выучить к каждой дуэли, если тратит опыт разумно */
const KIT = [['wolf', 'bolt', 'skel', 'heal'], ['wolf', 'bolt', 'skel', 'heal', 'imp'], ['wolf', 'bolt', 'skel', 'heal', 'imp', 'spider'], ['wolf', 'bolt', 'skel', 'heal', 'imp', 'spider', 'golem'],
  ['wolf', 'bolt', 'skel', 'heal', 'imp', 'spider', 'golem', 'ghost'], ['wolf', 'bolt', 'skel', 'heal', 'imp', 'spider', 'golem', 'ghost', 'storm'], ['wolf', 'bolt', 'skel', 'heal', 'imp', 'spider', 'golem', 'ghost', 'storm', 'fire']];
const N = +process.env.N || 200, want = [[0.9, 1], [0.85, 1], [0.7, 0.97], [0.5, 0.85], [0.4, 0.8], [0.4, 0.8], [0.3, 0.7]];
for (let d = 0; d < R.DUELS.length; d++) { let win = 0, lose = 0, draw = 0, turns = 0, evs = 0;
  for (let s = 1; s <= N; s++) { const B = R.newBattle(d, { hp: 18, mana: d >= 4 ? 12 : 10, regen: 3, spells: KIT[d] }, s * 7919 + d);
    while (!B.over && B.turn <= 80) { R.aiTurn(B, B.side); R.endTurn(B); } if (B.over === 'win') win++; else if (B.over === 'lose') lose++; else draw++; turns += B.turn; evs += B.ev.length;
    for (const u of B.units) if (u.hp <= 0 || !R.ground(B, R.TYPES[u.type], u.x, u.y) || B.units.some(v => v !== u && v.x === u.x && v.y === u.y)) { ok(false, 'дуэль ' + (d + 1) + ', зерно ' + s + ': существо в недопустимом месте или с нулём здоровья'); s = N + 1; break; } }
  const wr = win / N; ok(draw <= N * 0.03 && wr >= want[d][0] && wr <= want[d][1], 'дуэль ' + (d + 1) + ' «' + R.DUELS[d].name + '»: побед бота ' + Math.round(wr * 100) + ' %, поражений ' + lose + ', ничьих по времени ' + draw + ', в среднем ходов ' + (turns / N).toFixed(1)); }
/* точечные правила */
{ const B = R.newBattle(0, { hp: 18, mana: 10, regen: 3, spells: ['wolf', 'bolt'] }, 5), w = B.units[0], e = B.units[1]; ok(w.side === 0 && e.side === 1 && w.mana === 5, 'в начале: ваш маг и маг противника, маны половина');
  const T = R.castTargets(B, w, 'wolf'); ok(T.length > 8 && R.cast(B, w, 'wolf', T[0][0], T[0][1]) && w.mana === 2 && B.units.length === 3, 'призыв волка: мана списана, существо на поле'); const wolf = B.units[2];
  ok(!R.move(B, wolf, wolf.x + 1, wolf.y) && R.targets(B, wolf).length === 0, 'только что призванное существо в этот ход не действует'); ok(!R.cast(B, w, 'wolf', T[1][0], T[1][1]), 'второе заклинание за ход нельзя');
  R.endTurn(B); ok(B.side === 1 && e.mana === 5, 'ход перешёл, противнику капнула мана'); R.endTurn(B); ok(B.side === 0 && B.turn === 2 && w.mana === 5 && wolf.mvLeft === 4, 'новый ход: мана +3, волк готов идти');
  ok(R.move(B, wolf, wolf.x + 1, wolf.y) || R.move(B, wolf, wolf.x, wolf.y + 1), 'волк идёт'); e.x = w.x + 3; e.y = w.y; w.mana = 10; const hp = e.hp; ok(R.cast(B, w, 'bolt', e.x, e.y) && e.hp < hp, 'огненный шар ранит мага противника');
  e.hp = 1; w.acted = false; w.mana = 10; R.cast(B, w, 'bolt', e.x, e.y); ok(B.over === 'win' && B.units.every(u => u.side === 0), 'маг противника пал — победа, его существа исчезли'); }
{ const B = R.newBattle(1, { hp: 18, mana: 10, regen: 3, spells: ['bat', 'golem'] }, 9), w = B.units[0]; w.mana = 10; const tb = R.castTargets(B, w, 'bat'), tg = R.castTargets(B, w, 'golem'); ok(tb.length >= tg.length && tg.every(p => B.tiles[p[1]][p[0]] !== '~'), 'голема нельзя призвать на воду');
  const B2 = R.newBattle(2, { hp: 18, mana: 10, regen: 3, spells: ['wolf'] }, 9); ok(!R.los(B2, 3, 2, 5, 2) && R.los(B2, 1, 1, 3, 1), 'скала закрывает прямую видимость'); }
console.log(fail ? 'ЕСТЬ ОШИБКИ: ' + fail : 'ВСЁ В ПОРЯДКЕ'); process.exit(fail ? 1 : 0);
