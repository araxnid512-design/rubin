// Финал, кнопка «Назад», улучшения мага, мини-карта, поражение, новая игра.
const { chromium } = require('playwright'); const SH = (process.env.SHOTS || require('os').tmpdir()) + '/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../app_index.html')); await p.waitForTimeout(300);
  let n = 0, bad = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('  НЕ ПРОШЛО: ' + s); } }; const D = (f, a) => p.evaluate(f, a);
  const tapL = async (x, y) => { const r = await D(() => { const r = document.getElementById('scr').getBoundingClientRect(); return [r.left, r.top, r.width, r.height, __dbg.W]; }); await p.touchscreen.tap(r[0] + x / r[4] * r[2], r[1] + y / 216 * r[3]); await p.waitForTimeout(40); };
  const W = await D(() => __dbg.W);
  ok(await D(() => window.__back()) === 'no', '«Назад» на заставке — выход');
  // улучшения на общей вкладке
  await D(() => { Object.assign(__dbg.SAVE, { el: 'dark', xp: 9, duel: 7, beaten: ['earth', 'fire'], spells: RULES.ELEMENTS.dark.items.concat(['imp', 'bolt', 'wolf', 'thorns', 'spider', 'golem', 'fire', 'dragon', 'blast', 'shield', 'blink']) }); __dbg.openBook(); });
  const g = await D(() => __dbg.bookGeo()); await tapL(g.tx + g.tw * 5.5, g.ty + 8); await tapL(g.x + g.cs * 1.5, g.y + g.cs / 2); for (let i = 0; i < 4; i++) await tapL(W - 150, 198);
  ok(await D(() => __dbg.SAVE.manaUp === 3 && __dbg.SAVE.xp === 3), 'запас маны куплен 3 раза, четвёртый не продаётся'); await tapL(g.x + g.cs * 2.5, g.y + g.cs / 2); await tapL(W - 150, 198); ok(await D(() => __dbg.SAVE.hpUp === 1 && __dbg.SAVE.xp === 1), 'здоровье куплено');
  await D(() => { __dbg.SAVE.xp = 3; }); await tapL(g.tx + g.tw * 1.5, g.ty + 8); await tapL(g.x + g.cs * 0.5, g.y + g.cs / 2); await tapL(W - 150, 198); ok(await D(() => !__dbg.SAVE.spells.includes('crab')), 'закрытая стихия (вода) не продаётся');
  await tapL(g.tx + g.tw * 3.5, g.ty + 8); await p.screenshot({ path: SH + 'e_book.png' });
  ok(await D(() => window.__back()) === 'ok' && await D(() => __dbg.scr) === 'title', '«Назад» из книги — на заставку');
  await D(() => __dbg.openBook()); await tapL(W - 50, 198); await p.waitForTimeout(600); ok(await D(() => __dbg.scr) === 'map', 'на карте похода'); await tapL(W / 2, 100); await p.waitForTimeout(600); await p.screenshot({ path: SH + 'e_intro.png' }); await tapL(W / 2, 100); await p.waitForTimeout(300);
  ok(await D(() => { const w = __dbg.B.units.find(u => u.wiz && !u.side); return w.maxHp === 22 && w.maxMana === 18 && w.spells.length === 16 && w.spells[0] === 'skel'; }), 'в бою маг с улучшениями: 22 жизни, 18 маны, 16 заклинаний, свои — первыми');
  await p.waitForTimeout(1200); await p.screenshot({ path: SH + 'e_battle16.png' });
  const gr = await D(() => __dbg.GRID()); await tapL(gr.x + gr.cs * 1.5, gr.y + gr.cs * 7.5); ok(await D(() => __dbg.spell) === await D(() => __dbg.B.units[0].spells[15]), 'шестнадцатое заклинание нажимается в сетке');
  await tapL(gr.x + gr.cs * 1.5, gr.y + gr.cs * 7.5);
  // мини-карта и границы камеры на поле 32×32
  const mr = await D(() => __dbg.MINI()); ok(mr && mr.w === 68, 'на большом поле есть мини-карта'); const c0 = await D(() => [__dbg.cam.x, __dbg.cam.y]); await tapL(mr.x + 10, mr.y + mr.h / 2); await D(() => __dbg.step(60)); const c1 = await D(() => [__dbg.cam.x, __dbg.cam.y]); ok(c1[0] < c0[0] - 100, 'касание мини-карты переносит камеру (' + c0.map(Math.round) + ' → ' + c1.map(Math.round) + ')');
  await p.screenshot({ path: SH + 'e_mini.png' }); await D(() => { const w = __dbg.B.units[0]; __dbg.centre(w.x, w.y, true); });
  await D(() => window.__back()); await p.waitForTimeout(100); await p.screenshot({ path: SH + 'e_pause.png' }); ok(await D(() => window.__back()) === 'ok', '«Назад» в бою — пауза и обратно');
  // победа в последней дуэли: нужно одолеть всех трёх магов
  await D(() => { const B = __dbg.B, w = B.units.find(u => u.wiz && !u.side), fs = B.units.filter(u => u.wiz && u.side); fs.slice(0, 2).forEach(f => { f.hp = 1; f.x = w.x; f.y = w.y + 1; w.acted = false; RULES.attack(B, w, f); }); }); await D(() => __dbg.step(200));
  ok(await D(() => __dbg.scr === 'battle' && !__dbg.B.over), 'двое магов побеждены — бой продолжается');
  await D(() => { const B = __dbg.B, w = B.units.find(u => u.wiz && !u.side), f = B.units.find(u => u.wiz && u.side); f.hp = 1; f.x = w.x; f.y = w.y + 1; w.acted = false; RULES.attack(B, w, f); });
  for (let i = 0; i < 100 && await D(() => __dbg.scr) !== 'result'; i++) await p.waitForTimeout(50); ok(await D(() => __dbg.scr === 'result' && __dbg.SAVE.won === true && __dbg.SAVE.duel === 7 && __dbg.SAVE.beaten.includes('water') && __dbg.SAVE.beaten.includes('air')), 'победа над архимагом записана, стихии открыты');
  await p.waitForTimeout(900); await p.screenshot({ path: SH + 'e_win.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'final', 'после последней дуэли — финал'); await p.waitForTimeout(1300); await p.screenshot({ path: SH + 'e_final.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'title', 'финал → заставка');
  // поражение
  await D(() => { __dbg.SAVE.duel = 2; __dbg.startDuel(); }); await p.waitForTimeout(300); const xp = await D(() => __dbg.SAVE.xp);
  await D(() => { const B = __dbg.B, w = B.units.find(u => u.wiz && !u.side), f = B.units.find(u => u.wiz && u.side); w.hp = 1; B.side = 1; f.acted = false; f.x = w.x; f.y = w.y + 1; RULES.attack(B, f, w); });
  for (let i = 0; i < 100 && await D(() => __dbg.scr) !== 'result'; i++) await p.waitForTimeout(50); await p.waitForTimeout(900); await tapL(W / 2, 100); ok(await D(xp => __dbg.scr === 'book' && __dbg.SAVE.duel === 2 && __dbg.SAVE.xp === xp, xp), 'после поражения — та же дуэль, опыт не меняется');
  // сдаться из меню
  await D(() => __dbg.startDuel()); await p.waitForTimeout(200); await tapL(20, 32); await tapL(W / 2, 132); ok(await D(() => __dbg.scr) === 'title', '«сдаться и выйти» ведёт на заставку');
  // новая игра: выбор стихии и сброс
  await tapL(W / 2, 84); ok(await D(() => __dbg.scr) === 'pick' && await D(() => __dbg.SAVE.duel) === 2, '«новая игра» открывает выбор стихии, прогресс пока цел'); const cw = Math.floor((W - 8) / 5); await tapL(4 + cw * 3.5, 80); await tapL(W - 52, 198);
  ok(await D(() => __dbg.SAVE.duel === 0 && __dbg.SAVE.el === 'air' && __dbg.SAVE.spells.join() === 'eagle,spark' && __dbg.SAVE.xp === 1 && __dbg.SAVE.beaten.length === 0 && __dbg.scr === 'help'), 'после выбора стихии прогресс сброшен');
  ok(!errs.length, 'ошибки: ' + errs.join(' | ')); console.log(bad ? 'ЕСТЬ ПРОБЛЕМЫ: ' + bad + ' из ' + n : 'ВСЁ В ПОРЯДКЕ: ' + n + ' проверок'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('СБОЙ', e); process.exit(2); });
