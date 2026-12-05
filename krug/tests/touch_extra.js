// Финал, кнопка «Назад», улучшения мага, поражение.
const { chromium } = require('playwright'); const SH = (process.env.SHOTS || require('os').tmpdir()) + '/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../app_index.html')); await p.waitForTimeout(300);
  let n = 0, bad = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('  НЕ ПРОШЛО: ' + s); } }; const D = (f, a) => p.evaluate(f, a);
  const tapL = async (x, y) => { const r = await D(() => { const r = document.getElementById('scr').getBoundingClientRect(); return [r.left, r.top, r.width, r.height, __dbg.W]; }); await p.touchscreen.tap(r[0] + x / r[4] * r[2], r[1] + y / 216 * r[3]); await p.waitForTimeout(40); };
  const W = await D(() => __dbg.W);
  ok(await D(() => window.__back()) === 'no', '«Назад» на заставке — выход');
  // улучшения
  await D(() => { Object.assign(__dbg.SAVE, { xp: 9, duel: 6, spells: ['wolf', 'bolt', 'skel', 'bat', 'heal', 'shield', 'imp', 'spider', 'blink', 'ghost', 'golem', 'storm', 'fire', 'dragon'] }); __dbg.go('book'); });
  const g = await D(() => __dbg.bookGeo()); await tapL(g.x + g.cs * 6.5, g.y + g.cs * 1.5); for (let i = 0; i < 4; i++) await tapL(W - 150, 198);
  ok(await D(() => __dbg.SAVE.manaUp === 3 && __dbg.SAVE.xp === 3), 'запас маны куплен 3 раза, четвёртый не продаётся'); await tapL(g.x + g.cs * 7.5, g.y + g.cs * 1.5); await tapL(W - 150, 198); ok(await D(() => __dbg.SAVE.hpUp === 1 && __dbg.SAVE.xp === 1), 'здоровье куплено');
  await p.screenshot({ path: SH + 'e_book.png' });
  ok(await D(() => window.__back()) === 'ok' && await D(() => __dbg.scr) === 'title', '«Назад» из книги — на заставку');
  await D(() => __dbg.go('book')); await tapL(W - 50, 198); await p.waitForTimeout(600); await p.screenshot({ path: SH + 'e_intro.png' }); await tapL(W / 2, 100); await p.waitForTimeout(300);
  ok(await D(() => { const w = __dbg.B.units.find(u => u.wiz && !u.side); return w.maxHp === 22 && w.maxMana === 16 && w.spells.length === 14; }), 'в бою маг с улучшениями: 22 жизни, 16 маны, 14 заклинаний');
  await p.waitForTimeout(1200); await p.screenshot({ path: SH + 'e_battle14.png' });
  await D(() => window.__back()); await p.waitForTimeout(100); await p.screenshot({ path: SH + 'e_pause.png' }); ok(await D(() => window.__back()) === 'ok', '«Назад» в бою — пауза и обратно');
  // победа в последней дуэли
  await D(() => { const B = __dbg.B, w = B.units.find(u => u.wiz && !u.side), f = B.units.find(u => u.wiz && u.side); f.hp = 1; f.x = w.x; f.y = w.y + 1; RULES.attack(B, w, f); });
  for (let i = 0; i < 100 && await D(() => __dbg.scr) !== 'result'; i++) await p.waitForTimeout(50); ok(await D(() => __dbg.scr === 'result' && __dbg.SAVE.won === true && __dbg.SAVE.duel === 6), 'победа над архимагом записана');
  await p.waitForTimeout(900); await p.screenshot({ path: SH + 'e_win.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'final', 'после последней дуэли — финал'); await p.waitForTimeout(1300); await p.screenshot({ path: SH + 'e_final.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'title', 'финал → заставка');
  // поражение
  await D(() => { __dbg.SAVE.duel = 2; __dbg.startDuel(); }); await p.waitForTimeout(300); const xp = await D(() => __dbg.SAVE.xp);
  await D(() => { const B = __dbg.B, w = B.units.find(u => u.wiz && !u.side), f = B.units.find(u => u.wiz && u.side); w.hp = 1; B.side = 1; f.acted = false; f.x = w.x; f.y = w.y + 1; RULES.attack(B, f, w); });
  for (let i = 0; i < 100 && await D(() => __dbg.scr) !== 'result'; i++) await p.waitForTimeout(50); await p.waitForTimeout(900); await tapL(W / 2, 100); ok(await D(xp => __dbg.scr === 'book' && __dbg.SAVE.duel === 2 && __dbg.SAVE.xp === xp, xp), 'после поражения — та же дуэль, опыт не меняется');
  // сдаться из меню
  await D(() => __dbg.startDuel()); await p.waitForTimeout(200); await tapL(20, 32); await tapL(W / 2, 132); ok(await D(() => __dbg.scr) === 'title', '«сдаться и выйти» ведёт на заставку');
  // новая игра сбрасывает сохранение
  await tapL(W / 2, 92); ok(await D(() => __dbg.SAVE.duel === 0 && __dbg.SAVE.spells.length === 2 && __dbg.SAVE.xp === 2 && __dbg.scr === 'help'), 'новая игра сбрасывает прогресс');
  ok(!errs.length, 'ошибки: ' + errs.join(' | ')); console.log(bad ? 'ЕСТЬ ПРОБЛЕМЫ: ' + bad + ' из ' + n : 'ВСЁ В ПОРЯДКЕ: ' + n + ' проверок'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('СБОЙ', e); process.exit(2); });
