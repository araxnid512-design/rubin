/* сохранение из 0.3 (без поля v) → 0.4: номер дуэли пересчитывается один раз */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 800, height: 400 } });
  const url = 'file://' + require('path').resolve(__dirname, '../app_index.html');
  await p.goto(url); await p.waitForTimeout(300);
  const old = { duel: 3, xp: 4, el: 'water', spells: ['crab', 'ice', 'nymph'], hpUp: 0, manaUp: 0, sound: false, won: false, beaten: ['fire', 'earth', 'air'] };
  let bad = 0; const ok = (c, s) => { console.log((c ? 'OK   ' : 'НЕТ  ') + s); if (!c) bad++; };
  await p.evaluate(o => localStorage.setItem('krug-v2', JSON.stringify(o)), old);
  for (let k = 1; k <= 3; k++) {
    await p.reload(); await p.waitForTimeout(300);
    const s = await p.evaluate(() => ({ duel: __dbg.SAVE.duel, v: __dbg.SAVE.v, music: __dbg.SAVE.music, sfx: __dbg.SAVE.sfx, stored: JSON.parse(localStorage.getItem('krug-v2')) }));
    ok(s.duel === 4 && s.v === 4, `запуск ${k}: дуэль ${s.duel} (ждали 4 — Инея), v=${s.v}`);
    ok(s.stored.duel === 4 && s.stored.v === 4, `запуск ${k}: в памяти дуэль ${s.stored.duel}, v=${s.stored.v}`);
    ok(s.music === false && s.sfx === false, `запуск ${k}: звук выключен, как был`);
  }
  /* новый игрок: ничего не пересчитывается */
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const n = await p.evaluate(() => __dbg.SAVE.duel); ok(n === 0, 'новый игрок: дуэль 0');
  /* сохранение 0.4 на дуэли 7 не трогается */
  await p.evaluate(() => localStorage.setItem('krug-v2', JSON.stringify({ v: 4, duel: 7, el: 'fire', spells: ['imp', 'bolt'] }))); await p.reload(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __dbg.SAVE.duel) === 7, 'сохранение 0.4: дуэль 7 осталась 7');
  await b.close(); console.log(bad ? 'ОШИБОК ' + bad : 'ВСЁ В ПОРЯДКЕ'); process.exit(bad ? 1 : 0);
})();
