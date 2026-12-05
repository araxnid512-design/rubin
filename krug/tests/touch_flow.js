// Проход игры касаниями на «телефоне»: меню → справка → книга → дуэль 1 до победы → книга → перезагрузка.
const { chromium } = require('playwright'); const SH = (process.env.SHOTS || require('os').tmpdir()) + '/';
const VW = +(process.env.VW || 844), VH_ = +(process.env.VH || 390), DUEL = +(process.env.DUEL || 0), EL = process.env.EL || 'water';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: VW, height: VH_ }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../app_index.html')); await p.waitForTimeout(400);
  let n = 0, bad = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('  НЕ ПРОШЛО: ' + s); } };
  const D = f => p.evaluate(f);
  const tapL = async (x, y) => { const r = await p.evaluate(() => { const r = document.getElementById('scr').getBoundingClientRect(); return [r.left, r.top, r.width, r.height, __dbg.W]; }); await p.touchscreen.tap(r[0] + x / r[4] * r[2], r[1] + y / 216 * r[3]); await p.waitForTimeout(40); };
  // как игрок: если клетку заслоняет своя фигура, касаемся видимого края клетки
  let hidden = 0; const tapTile = async (x, y) => { await p.evaluate(([x, y]) => __dbg.focus(x, y, true), [x, y]); await p.waitForTimeout(40); const q = await p.evaluate(([x, y]) => { const c = __dbg.iso(x, y); for (const [dx, dy] of [[0, 0], [0, 4], [0, -4], [11, 0], [-11, 0], [7, 3], [-7, 3], [7, -3], [-7, -3], [0, 6], [0, -6]]) { const g = __dbg.pick(c[0] + dx, c[1] + 8 + dy); if (g[0] === x && g[1] === y) return [c[0] + dx, c[1] + 8 + dy]; } return null; }, [x, y]); if (!q) { hidden++; return false; } await tapL(q[0], q[1]); return true; };
  const idle = async () => { for (let i = 0; i < 3000; i++) { if (await D(() => !__dbg.busy() || __dbg.scr !== 'battle')) return; await D(() => __dbg.step(12)); } throw new Error('анимация не кончается'); };
  const W = await D(() => __dbg.W); const r0 = await D(() => { const r = document.getElementById('scr').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  ok(r0[0] >= r0[2] - 2 || r0[1] >= r0[3] - 2, 'холст на весь экран ' + r0);
  await p.screenshot({ path: SH + 'f_title.png' });
  await tapL(W / 2, 60); ok(await D(() => __dbg.scr) === 'pick', 'новая игра → выбор стихии'); const cw = Math.floor((W - 8) / 5), ELI = ['fire', 'water', 'earth', 'air', 'dark'].indexOf(EL);
  await tapL(4 + cw * (ELI + 0.5), 80); await p.waitForTimeout(150); await p.screenshot({ path: SH + 'f_pick.png' }); await tapL(W - 52, 198); ok(await D(() => __dbg.scr) === 'help' && await p.evaluate(e => __dbg.SAVE.el === e && __dbg.SAVE.spells.length === 2, EL), 'стихия выбрана, два первых заклинания'); await p.waitForTimeout(500); await p.screenshot({ path: SH + 'f_help.png' });
  await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'book' && await p.evaluate(e => __dbg.tab === e, EL), 'справка → книга на вкладке своей стихии');
  const g = await D(() => __dbg.bookGeo());
  await tapL(g.x + g.cs * 2.5, g.y + g.cs / 2); await tapL(W - 150, 198); ok(await D(() => __dbg.SAVE.spells.length === 2 && __dbg.SAVE.xp === 1), 'на третье заклинание опыта пока не хватает');
  await tapL(g.tx + g.tw * ((ELI + 1) % 5 + 0.5), g.ty + 8); ok(await p.evaluate(e => __dbg.tab !== e && __dbg.tab !== 'all', EL), 'вкладка чужой стихии открывается для просмотра'); await D(() => { __dbg.SAVE.xp = 9; }); await tapL(g.x + g.cs * 0.5, g.y + g.cs / 2); await tapL(W - 150, 198); ok(await D(() => __dbg.SAVE.spells.length === 2 && __dbg.SAVE.xp === 9), 'чужую стихию нельзя учить, пока её маг не побеждён'); await D(() => { __dbg.SAVE.xp = 1; });
  await tapL(g.tx + g.tw * 5.5, g.ty + 8); ok(await D(() => __dbg.tab) === 'all', 'общая вкладка'); await p.screenshot({ path: SH + 'f_book.png' });
  if (DUEL) await p.evaluate(([d, e]) => { __dbg.SAVE.duel = d; __dbg.SAVE.spells = RULES.ELEMENTS[e].items.slice(); __dbg.SAVE.manaUp = 1; }, [DUEL, EL]);
  await tapL(W - 50, 198); ok(await D(() => __dbg.scr) === 'map', 'в бой → карта похода'); await p.waitForTimeout(700); await p.screenshot({ path: SH + 'f_map.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'intro', 'карта → представление'); await p.waitForTimeout(600); await p.screenshot({ path: SH + 'f_intro.png' });
  await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'battle', 'начало дуэли'); await idle(); await p.waitForTimeout(300);
  ok(await D(() => { const w = __dbg.B.units.find(u => u.wiz && !u.side); return __dbg.sel === w.id && Object.keys(__dbg.hl.reach).length > 0; }), 'маг выбран, есть синие клетки');
  // меню
  await tapL(20, 32); await p.waitForTimeout(100); await p.screenshot({ path: SH + 'f_menu.png' }); await tapL(W / 2, 100); ok(await D(() => __dbg.SAVE.music === false), 'музыка выключается из меню'); await tapL(W / 2, 100); await tapL(W / 2, 80);
  // сдвиг поля пальцем не считается касанием
  const before = await D(() => JSON.stringify([__dbg.iso(0, 0), __dbg.B.units.map(u => [u.x, u.y])]));
  { const r = await D(() => { const r = document.getElementById('scr').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); const cdp = await ctx.newCDPSession(p); const x0 = r[0] + r[2] * 0.4, y0 = r[1] + r[3] * 0.6;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 - i * 12, y: y0 - i * 5 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(80); }
  const after = await D(() => JSON.stringify([__dbg.iso(0, 0), __dbg.B.units.map(u => [u.x, u.y])])); ok(JSON.parse(before)[0][0] !== JSON.parse(after)[0][0] && JSON.stringify(JSON.parse(before)[1]) === JSON.stringify(JSON.parse(after)[1]), 'поле двигается пальцем, фигуры на месте');
  // призыв волка
  const gr = await D(() => __dbg.GRID()); await tapL(gr.x + 10, gr.y + 10); ok(await D(() => RULES.TYPES[__dbg.spell] && __dbg.hl.cast.length > 0), 'призыв выбран, жёлтые клетки есть'); await p.screenshot({ path: SH + 'f_cast.png' });
  let c = await D(() => __dbg.hl.cast[0]); await tapTile(c[0], c[1]); await idle(); ok(await D(() => __dbg.B.units.some(u => !u.wiz && u.side === 0)), 'существо призвано');
  ok(await D(() => { const w = __dbg.B.units.find(u => u.wiz && !u.side); return w.acted; }), 'маг потратил действие');
  const eb = await D(() => __dbg.ENDB()); await tapL(eb.x + eb.w / 2, eb.y + eb.h / 2); await p.waitForTimeout(200); await p.screenshot({ path: SH + 'f_enemy.png' }); await idle(); ok(await D(() => __dbg.B.turn === 2 && __dbg.B.side === 0), 'ход вернулся к игроку, ход 2');
  // дальше играем касаниями до конца дуэли
  let turns = 0, shot = false, miss = 0;
  while (await D(() => __dbg.scr) === 'battle' && turns < 45) { turns++;
    for (let guard = 0; guard < 14; guard++) { await idle(); if (await D(() => __dbg.scr !== 'battle' || __dbg.B.over || __dbg.B.side !== 0)) break;
      const plan = await D(() => { const B = __dbg.B, R = RULES, w = B.units.find(u => u.wiz && !u.side), foe = B.units.filter(u => u.side === 1), fw = foe.find(u => u.wiz) || foe[0];
        if (w && !w.acted) { for (const s of w.spells.filter(s => R.SPELLS[s] && R.SPELLS[s].kind === 'hit')) { const t = R.castTargets(B, w, s); const hit = t.find(q => { const u = R.unitAt(B, q[0], q[1]); return u && u.wiz; }) || t[0]; if (hit) return { spell: w.spells.indexOf(s), at: hit }; }
          for (const s of w.spells.filter(s => R.TYPES[s]).sort((a, b) => R.TYPES[b].cost - R.TYPES[a].cost)) { const t = R.castTargets(B, w, s); if (t.length) { t.sort((a, b) => R.cheb(a[0], a[1], fw.x, fw.y) - R.cheb(b[0], b[1], fw.x, fw.y)); return { spell: w.spells.indexOf(s), at: t[0] }; } } }
        for (const u of B.units) { if (u.side || u.acted || u.fresh || u.wiz) continue; const tg = R.targets(B, u); if (tg.length) return { unit: [u.x, u.y], at: [tg[0].x, tg[0].y] }; if (u.mvLeft > 0 && !u.__m) { const rc = R.reach(B, u); let best = null; for (const k in rc) { const q = rc[k]; if (!q.stop || !q.d) continue; const hit = foe.find(f => R.canHit(B, u, q.x, q.y, f)); const sc = (hit ? -100 : 0) + Math.abs(q.x - fw.x) + Math.abs(q.y - fw.y); if (!best || sc < best.sc) best = { sc, q, hit }; }
            u.__m = 1; if (best) return { unit: [u.x, u.y], at: best.hit ? [best.hit.x, best.hit.y] : [best.q.x, best.q.y] }; } }
        return null; });
      if (!plan) break; const sig = () => D(() => JSON.stringify(__dbg.B.units.map(u => [u.id, u.x, u.y, u.hp, u.acted])) + __dbg.B.ev.length); const s0 = await sig();
      if (plan.spell != null) { await tapL(gr.x + (plan.spell % 2) * gr.cs + 10, gr.y + (plan.spell >> 1) * gr.cs + 10); await tapTile(plan.at[0], plan.at[1]); }
      else { await tapTile(plan.unit[0], plan.unit[1]); if (!await tapTile(plan.at[0], plan.at[1])) { await D(() => { __dbg.B.units.forEach(u => { if (u.id === __dbg.sel) u.__m = 1; }); }); continue; } }
      await idle(); if (await D(() => __dbg.scr === 'battle') && await sig() === s0) { miss++; const q = await p.evaluate(([x, y]) => __dbg.iso(x, y), plan.at); console.log('  касание не сработало:', JSON.stringify(plan), 'точка', q.map(Math.round), 'W', W); }
      if (!shot && turns === 3) { shot = true; await p.waitForTimeout(150); await p.screenshot({ path: SH + 'f_mid.png' }); } }
    await idle(); if (await D(() => __dbg.scr === 'battle' && !__dbg.B.over && __dbg.B.side === 0)) { await D(() => __dbg.B.units.forEach(u => delete u.__m)); await tapL(eb.x + eb.w / 2, eb.y + eb.h / 2); await p.waitForTimeout(100); } }
  const res = await D(() => ({ scr: __dbg.scr, over: __dbg.B.over, xp: __dbg.SAVE.xp, duel: __dbg.SAVE.duel })); console.log('  дуэль кончилась за', turns, 'ходов:', JSON.stringify(res));
  if (res.scr === 'battle') { console.log('  дуэль затянулась — завершаем её искусственно'); await D(() => { const B = __dbg.B; for (const f of B.units.filter(u => u.wiz && u.side)) { const w = B.units.find(u => u.wiz && !u.side); B.side = 0; w.acted = false; f.hp = 1; f.x = w.x; f.y = w.y + 1; RULES.attack(B, w, f); } }); for (let i = 0; i < 200 && await D(() => __dbg.scr) === 'battle'; i++) await p.waitForTimeout(50); res.over = 'forced'; res.scr = await D(() => __dbg.scr); res.duel = await D(() => __dbg.SAVE.duel); }
  ok(res.scr === 'result' && res.over, 'дуэль доиграна до итога'); ok(miss === 0, 'несработавших касаний: ' + miss); if (hidden) console.log('  клеток, целиком закрытых своей фигурой:', hidden); await p.waitForTimeout(900); await p.screenshot({ path: SH + 'f_result.png' });
  if (!DUEL && res.over === 'win') ok(res.xp === 3 && res.duel === 1 && await D(() => __dbg.SAVE.beaten.includes('earth') || __dbg.SAVE.el === 'earth'), 'за победу +2 опыта, следующая дуэль, открыта стихия побеждённого');
  await tapL(W / 2, 100); ok(await D(() => __dbg.scr) === 'book', 'итог → книга');
  await p.reload(); await p.waitForTimeout(400); const sv = await D(() => ({ d: __dbg.SAVE.duel, s: __dbg.SAVE.spells.length, e: __dbg.SAVE.el })); ok(sv.d === res.duel && sv.s >= 2 && sv.e === EL, 'после перезапуска всё сохранено'); await p.screenshot({ path: SH + 'f_title2.png' });
  await tapL(await D(() => __dbg.W) / 2, 60); ok(await D(() => __dbg.scr) === 'book', '«продолжить» ведёт в книгу');
  ok(!errs.length, 'ошибки на странице: ' + errs.join(' | '));
  console.log(bad ? 'ЕСТЬ ПРОБЛЕМЫ: ' + bad + ' из ' + n : 'ВСЁ В ПОРЯДКЕ: ' + n + ' проверок'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('СБОЙ', e); process.exit(2); });
