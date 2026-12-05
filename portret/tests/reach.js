/* Проверка проходимости: от старта до двери можно дойти одними прыжками (сундуки и враги не учитываются, шипы — нельзя наступать). */
require('../src/levels.js'); require('../src/engine.js');
const GM = globalThis.GAME, T = 16;
/* VIEW=498,112,120 — та же проверка для широкого экрана телефона (ширина поля и отступы камеры под кнопки) */
if (process.env.VIEW) GM.setView(...process.env.VIEW.split(',').map(Number));
function prep(idx) { const G = GM.newGame('harry'); GM.startLevel(G, idx); G.doorX = G.L.door.x; G.noteR = G.L.note; G.noteHit = false; G.L.door = null; for (const e of G.ents) e.dead = true; G.ents = []; G.L.crateAt.fill(null); G.noHurt = true; return G; }
function place(G, x, y) { G.P = GM.mkPlayer(x, y); G.mode = 'play'; G.in = {}; GM.tick(G, {}); GM.tick(G, {}); return G.P.onGround && Math.abs(G.P.y - y) < 0.5; }
function nodeOf(G) { const P = G.P; return [Math.floor((P.x + P.w / 2) / T), Math.round((P.y + P.h) / T)]; }
function hazard(G, tx, ty) { const L = G.L; return ty - 1 >= 0 && ty - 1 < L.h && tx >= 0 && tx < L.w && L.tiles[ty - 1][tx] === '^'; }
function run(G, script) { /* script(frame) → input; идём, пока не приземлимся после отрыва или не упадём */
  let left = false; for (let f = 0; f < 260; f++) { GM.tick(G, script(f)); if (G.mode !== 'play') return null; { const P = G.P, n = G.noteR; if (n && P.x < n.x + n.w && P.x + P.w > n.x && P.y < n.y + n.h && P.y + P.h > n.y) G.touch = true; } if (!G.P.onGround) left = true; else if (left || f > 70) return nodeOf(G); } return nodeOf(G); }
function check(idx) {
  const G = prep(idx), L = G.L, sp = L.spawn; place(G, sp.x, sp.y);
  const start = nodeOf(G), seen = new Set([start.join()]), q = [start]; let far = start[0];
  const doorTx = Math.floor(G.doorX / T); let door = false;
  while (q.length) {
    const [tx, ty] = q.shift(); far = Math.max(far, tx);
    if (tx === doorTx && ty === 12) door = true;
    for (const ox of [3, -3, 9]) for (const dir of [-1, 1, 0]) {
      const scripts = [];
      if (dir) for (const n of [10, 22, 60]) scripts.push(f => ({ [dir < 0 ? 'left' : 'right']: f < n }));
      for (const hold of [4, 9, 15, 40]) for (const delay of [0, 7, 14, 22]) { if (!dir && delay) continue; scripts.push(f => ({ a: f < hold, left: dir < 0 && f >= delay, right: dir > 0 && f >= delay })); }
      if (!dir) scripts.push(f => ({ down: f < 3, a: f === 1 }));
      for (const sc of scripts) {
        if (!place(G, tx * T + ox, ty * T - 20)) continue;
        G.touch = false; const n = run(G, sc); if (!n || hazard(G, n[0], n[1])) continue; if (G.touch) G.noteHit = true;
        const k = n.join(); if (!seen.has(k)) { seen.add(k); q.push(n); }
      }
    }
  }
  return { ok: door, far, nodes: seen.size, w: L.w, note: G.noteHit, hasNote: !!G.noteR };
}
let bad = 0;
GM.LEVELS.forEach((def, i) => { const r = check(i); console.log((r.ok ? 'OK  ' : 'FAIL') + ' уровень ' + (i + 1) + ' ' + def.name + ': ширина ' + r.w + ' клеток, точек ' + r.nodes + (r.ok ? '' : ', дальше клетки ' + r.far + ' пройти нельзя') + (r.note ? ', записка достаётся прыжком с безопасным приземлением' : r.hasNote ? ', ЗАПИСКУ НЕ ДОСТАТЬ' : ', ЗАПИСКИ НЕТ')); if (!r.ok || !r.note) bad++; });
process.exit(bad ? 1 : 0);
