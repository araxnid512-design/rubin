/* «Новичок»: маг стоит на месте; пока существ меньше двух — копит ману и призывает, потом бьёт заклинанием в кого попало; существ гонит на врага.
   Первые дуэли должны прощать такую игру за любую стихию. */
require('../src/rules.js'); const R = globalThis.RULES;
function turn(B) { const w = B.units.find(u => u.wiz && !u.side), foe = () => B.units.filter(u => u.side === 1);
  if (w && !w.acted) { let done = B.units.filter(u => u.owner === w.id).length < 2 && w.spells.some(s => R.TYPES[s] && R.TYPES[s].cost <= w.maxMana) && !w.spells.some(s => R.TYPES[s] && R.castTargets(B, w, s).length) ? true : false; const few = B.units.filter(u => u.owner === w.id).length < 2; for (const s of w.spells.filter(s => R.SPELLS[s] && R.SPELLS[s].kind === 'hit')) if (!done && !few) { const t = R.castTargets(B, w, s); if (t.length) { R.cast(B, w, s, t[0][0], t[0][1]); done = true; } }
    for (const s of w.spells.filter(s => R.TYPES[s]).sort((a, b) => R.TYPES[b].cost - R.TYPES[a].cost)) if (!done) { const t = R.castTargets(B, w, s); if (t.length) { R.cast(B, w, s, t[0][0], t[0][1]); done = true; } } }
  for (const u of B.units.slice()) { if (B.over) return; if (u.side || u.wiz || u.fresh || u.acted || !R.byId(B, u.id)) continue; let tg = R.targets(B, u); if (tg.length) { R.attack(B, u, tg[0]); continue; }
    const fw = foe().find(f => f.wiz) || foe()[0]; if (!fw) return; const rc = R.reach(B, u); let best = null; for (const k in rc) { const q = rc[k]; if (!q.stop || !q.d) continue; const hit = foe().find(f => R.canHit(B, u, q.x, q.y, f)), sc = (hit ? -100 : 0) + Math.abs(q.x - fw.x) + Math.abs(q.y - fw.y); if (!best || sc < best.sc) best = { sc, q, hit }; }
    if (best) { R.move(B, u, best.q.x, best.q.y); if (best.hit && R.byId(B, best.hit.id)) R.attack(B, u, best.hit); } } }
const N = +(process.env.N || 200); let bad = 0;
for (const [d, k, need] of [[0, 2, 0.75], [1, 3, 0.2]]) for (const el of R.ELS) { let win = 0, turns = 0; const kit = R.ELEMENTS[el].items.slice(0, k);
  for (let s = 1; s <= N; s++) { const B = R.newBattle(d, { el, hp: 18, mana: 12, regen: 3, spells: kit }, s * 7919); let t = 0; while (!B.over && t++ < 80) { turn(B); if (B.over) break; R.endTurn(B); if (B.over) break; R.aiTurn(B, 1); R.endTurn(B); } if (B.over === 'win') win++; turns += t; }
  const r = win / N; console.log('дуэль', d + 1, R.ELEMENTS[el].n.padEnd(7), '— новичок побеждает', Math.round(r * 100) + '%', 'ходов в среднем', (turns / N).toFixed(1)); if (r < need) { bad++; console.log('  МАЛО: нужно не меньше', need * 100 + '%'); } }
console.log(bad ? 'ЕСТЬ ПРОБЛЕМЫ' : 'ВСЁ В ПОРЯДКЕ'); process.exit(bad ? 1 : 0);
