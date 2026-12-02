'use strict';
// ===== Модели бойцов, техники и пришельцев: объёмная отрисовка =====
// Светотень — градиенты (свет сверху-слева), контурная обводка, объёмные конечности.
// Градиенты кэшируются в локальных координатах модели, поэтому переиспользуются между кадрами.
const OLC = 'rgba(14,16,10,.62)';
const HOVER = {weaver: 16, shielder: 18};
function gcache(g) { if (!g.__gc || g.__gc.size > 4000) g.__gc = new Map(); return g.__gc; }
const rd = v => Math.round(v * 2) / 2;
function LG(g, c, x0, y0, x1, y1, k1 = 1.38, k2 = .58) {
  if (HIT) return '#ffffff'; if (CHAR) return '#26231f';
  const key = 'L' + c + rd(x0) + ',' + rd(y0) + ',' + rd(x1) + ',' + rd(y1) + ',' + k1 + ',' + k2, m = gcache(g);
  let gr = m.get(key);
  if (!gr) { gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, shade(c, k1)); gr.addColorStop(.45, c); gr.addColorStop(1, shade(c, k2)); m.set(key, gr); }
  return gr;
}
function RG(g, c, x, y, r, k1 = 1.6, k2 = .52) {
  if (HIT) return '#ffffff'; if (CHAR) return '#26231f';
  const key = 'R' + c + rd(x) + ',' + rd(y) + ',' + rd(r) + ',' + k1, m = gcache(g);
  let gr = m.get(key);
  if (!gr) { gr = g.createRadialGradient(x - r * .38, y - r * .42, r * .05, x, y, r * 1.1); gr.addColorStop(0, shade(c, k1)); gr.addColorStop(.5, c); gr.addColorStop(1, shade(c, k2)); m.set(key, gr); }
  return gr;
}
function ol(g, w = .8) { if (HIT || CHAR) return; g.lineWidth = w; g.strokeStyle = OLC; g.lineJoin = 'round'; g.stroke(); }
function boxV(g, x, y, w, h, r, c, noOl) { rr(g, x, y, w, h, r, LG(g, c, x, y, x + w * .35, y + h)); if (!noOl) ol(g); }
function metal(g, x, y, w, h, c = '#2b2d31') { g.fillStyle = LG(g, c, x, y, x, y + h, 1.9, .7); g.fillRect(x, y, w, h); }
function ellV(g, x, y, rx, ry, c, rot = 0, noOl) { ell(g, x, y, rx, ry, RG(g, c, x, y, Math.max(rx, ry)), rot); if (!noOl) ol(g); }
function circV(g, x, y, r, c, noOl) { circ(g, x, y, r, RG(g, c, x, y, r)); if (!noOl) ol(g); }
function polyV(g, p, c, noOl) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  poly(g, p, LG(g, c, x0, y0, x0 + (x1 - x0) * .35, y1)); if (!noOl) ol(g);
}
function limb(g, pts, w, c) {
  if (!HIT && !CHAR) ln(g, pts, w + 1.5, OLC);
  ln(g, pts, w, C(c));
  if (QUAL && !HIT && !CHAR) { const s = []; for (let i = 0; i < pts.length; i += 2) s.push(pts[i] - w * .18, pts[i + 1] - w * .22); ln(g, s, w * .32, 'rgba(255,255,255,.2)'); }
}
function shine(g, x, y, w, h, a = .25) { if (HIT || CHAR || !QUAL) return; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, w, h, -.4, 0, 6.28); g.fill(); }

// ---------- пехота ----------
function legs(g, u, hipY, col, boot, wdt = 3.8) {
  const walking = u.walking, firing = !!u.tgt && !walking, p = u.anim * 10.5 * (u.def.sp / 50), L = -hipY / 2;
  for (const back of [1, 0]) {
    let t1, t2;
    if (walking) { const ph = p + (back ? Math.PI : 0); t1 = Math.sin(ph) * .55; t2 = .15 + Math.max(0, Math.cos(ph)) * 1.05; }
    else if (firing) { t1 = back ? -.3 : .34; t2 = back ? .3 : .42; }
    else { t1 = back ? -.08 : .12; t2 = .1; }
    const kx = Math.sin(t1) * L, ky = hipY + Math.cos(t1) * L, fx = kx + Math.sin(t1 - t2) * L, fy = Math.min(0, ky + Math.cos(t1 - t2) * L);
    limb(g, [0, hipY, kx, ky, fx, fy], wdt, back ? hexMul(col, .7) : col);
    if (!back) circ(g, kx, ky, wdt * .45, C(hexMul(col, .85)));
    g.save(); g.translate(fx, fy); g.rotate(walking ? (t1 - t2) * .3 : 0); boxV(g, -2.2, -3.4, 6.6, 3.6, 1.4, back ? hexMul(boot, .8) : boot); g.restore();
  }
}
function drawSoldier(g, u) {
  const id = u.id, d = u.def, walking = u.walking, firing = !!u.tgt && !walking;
  const uni = id === 'medic' ? '#6c7652' : id === 'sniper' ? '#4e5a3a' : id === 'mg' ? '#545c3c' : id === 'shield' ? '#4c5438' : '#5e6844';
  const vest = id === 'mg' ? '#383d2a' : '#41492f', skin = '#d8a880', helm = '#4a5632', pack = id === 'medic' ? '#dcd8c8' : '#3d4432';
  legs(g, u, -14, '#434b34', '#24251f');
  const p = u.anim * 10.5 * (d.sp / 50), bob = walking ? -Math.abs(Math.cos(p)) * 1.1 : Math.sin(u.anim * 2) * .35;
  g.save(); g.translate(0, bob - 14); g.rotate(walking ? .07 : firing ? -.03 : 0); g.translate(0, 14);
  // рюкзак и подсумки
  boxV(g, -10.5, -29, 6.5, 14, 2.2, pack);
  if (id === 'medic') { g.fillStyle = C('#2e9a48'); g.fillRect(-8.6, -24.5, 3, 6); g.fillRect(-10, -23, 6, 3); }
  else { g.fillStyle = C('rgba(0,0,0,.25)'); g.fillRect(-10.5, -21, 6.5, 1.4); }
  if (id === 'sniper') for (let i = 0; i < 6; i++) ln(g, [-9 + i * 2, -27, -10 + i * 2.2 + Math.sin(u.anim * 3 + i) * .6, -20 + (i % 2) * 2], 1.2, C('#5c6c36'));
  // корпус
  boxV(g, -5.8, -30, 11.6, 17, 3.2, uni);
  boxV(g, -5.2, -28, 10.4, 11, 2.2, vest);
  boxV(g, -4.4, -21, 3.2, 3.2, .8, '#30361f', true); boxV(g, 1.1, -21, 3.2, 3.2, .8, '#30361f', true);
  g.fillStyle = C('#262a1c'); g.fillRect(-5.8, -15, 11.6, 1.9);
  g.fillStyle = C('#8a7a40'); g.fillRect(-.6, -14.9, 1.6, 1.6);
  if (id === 'medic') { g.fillStyle = C('#eae6da'); g.fillRect(-5.8, -26.5, 3, 4); g.fillStyle = C('#2e9a48'); g.fillRect(-4.9, -25.9, 1.2, 2.8); g.fillRect(-5.6, -25.1, 2.6, 1.2); }
  shine(g, -2.5, -27, 2, 3.5, .14);
  // голова поворачивается за прицелом
  g.save(); g.translate(1, -30); g.rotate(clamp(u.aim, -1, .5) * .35); g.translate(-1, 30);
  boxV(g, -.5, -31.5, 3.6, 3.4, 1, hexMul(skin, .85), true);
  circV(g, 1.7, -33.2, 4.4, skin);
  g.beginPath(); g.arc(1, -34.4, 5.7, Math.PI * 1.02, Math.PI * 2.02); g.closePath(); g.fillStyle = RG(g, helm, 0, -37, 6.5); g.fill(); ol(g);
  boxV(g, -5.1, -35, 12.2, 2, .8, hexMul(helm, .75), true);
  shine(g, -1, -37.6, 2.4, 1.1, .3);
  if (id === 'sniper') for (let i = 0; i < 5; i++) ln(g, [-3 + i * 2, -38.5, -4 + i * 2.4, -35 + (i % 2)], 1.1, C('#5c6c36'));
  else if (id === 'shield') { rr(g, 2.5, -35.2, 5.2, 5.6, 1.5, HIT ? '#fff' : CHAR ? '#222' : 'rgba(40,52,64,.88)'); shine(g, 4, -34, 1.2, .8, .35); }
  else { boxV(g, .8, -39.6, 5.4, 2.4, 1, '#26282a', true); circ(g, 2.4, -38.4, .8, C('#7ab8c8')); circ(g, 4.8, -38.4, .8, C('#7ab8c8')); }
  circ(g, 4.7, -33.2, .9, C('#1a1a1a'));
  g.restore();
  // оружие и руки вокруг плеча; у гранатомёта — перезарядка
  const reload = id === 'rpg' ? clamp((u.cd - d.rate * .45) / (d.rate * .3), 0, 1) : 0;
  const a = u.aim - u.rec * .12 + reload * .55;
  g.save(); g.translate(0, -24); g.rotate(a); g.translate(-u.rec * 2.4, 0);
  limb(g, [-1.5, -1.5, 5, 2.8, 9.5, 2.8], 3, hexMul(uni, .7));
  if (id === 'rifle') { metal(g, -4, 1, 21, 3); metal(g, 5, 3, 3, 5, '#202224'); metal(g, -6.5, 1, 4.5, 5, '#3a3024'); metal(g, 12, -.2, 2, 1.4); metal(g, 14, 1.7, 4.5, 1.4, '#1a1b1d'); }
  else if (id === 'mg') { metal(g, -5, 1.5, 27, 4); metal(g, 1, 5, 8, 6, '#40472f'); g.fillStyle = C('#5a5e62'); for (let i = 0; i < 4; i++) g.fillRect(12 + i * 2.5, 2, 1, 3); ln(g, [17, 5, 20, 9], 1, C('#1e2022')); ln(g, [17, 5, 15, 9.5], 1, C('#1e2022')); }
  else if (id === 'rpg') { rr(g, -10, -6, 26, 5, 2.2, LG(g, '#525a36', -10, -6, -10, -1)); ol(g); metal(g, 2, -2, 3, 5); metal(g, -4, -8, 4, 2.4); if (u.cd < d.rate * .55) polyV(g, [16, -7.5, 23, -3.5, 16, .5], '#74683f'); }
  else if (id === 'sniper') { metal(g, -6, 1, 32, 2.6); metal(g, -8, 1, 7, 5, '#3a3024'); metal(g, 3, -2.6, 9, 3.2, '#3a3e40'); circ(g, 12, -1, 1.3, C('#90d0e0')); ln(g, [20, 3.6, 22, 8], .9, C('#1e2022')); }
  else if (id === 'medic') { metal(g, 6, 1, 9, 2.8); metal(g, 6, 3, 2.5, 4, '#202224'); }
  else if (id === 'shield') { metal(g, -3, -2, 24, 3.6); metal(g, -5.5, -2, 6.5, 4.6, '#4a3a28'); metal(g, 8, 1.4, 6, 1.8, '#3a3e40'); }
  limb(g, [-1, -2.5, 4, 2.5, 8.5, 2.5], 3.4, hexMul(uni, .92));
  circV(g, 8.8, 2.6, 1.9, skin, true); circV(g, 9.6, 3, 1.6, skin, true);
  if (u.flash > 0 && !u.dead) mflash(g, d.mz[0] / (d.sc || 1) - d.piv[0] / (d.sc || 1) + u.rec * 2.4, d.mz[1] / (d.sc || 1) - d.piv[1] / (d.sc || 1), id === 'mg' || id === 'sniper' ? 1.1 : id === 'shield' ? 1.4 : .9);
  g.restore();
  if (id === 'shield') {
    g.save(); g.translate(13, -19); g.rotate(clamp(u.aim, -.6, .4) * .3 - (u.lunge > 0 ? .35 : 0)); g.translate(u.lunge > 0 ? 4 : 0, 0);
    boxV(g, -3.2, -17.5, 6.4, 34, 2.4, '#30353a');
    rr(g, -2, -14, 4, 6, 1, HIT ? '#fff' : CHAR ? '#222' : 'rgba(120,180,210,.7)'); shine(g, -.8, -12.5, .8, 1.8, .4);
    g.fillStyle = C('#d8b832'); g.fillRect(-3.2, 3, 6.4, 2.2); g.fillStyle = C('#1e2022'); g.fillRect(-3.2, 5.2, 6.4, .8);
    g.restore();
  }
  g.restore();
}
function drawChute(g, x, y) {
  g.strokeStyle = 'rgba(30,30,30,.6)'; g.lineWidth = .8;
  g.beginPath(); g.moveTo(x - 20, y - 22); g.lineTo(x, y + 10); g.lineTo(x + 20, y - 22); g.stroke();
  g.beginPath(); g.ellipse(x, y - 22, 22, 14, 0, Math.PI, 0); g.fillStyle = RG(g, '#6c7452', x, y - 30, 22); g.fill(); ol(g);
  g.fillStyle = 'rgba(0,0,0,.15)'; for (let i = -2; i <= 2; i += 2) { g.beginPath(); g.moveTo(x + i * 5, y - 36); g.lineTo(x + i * 9, y - 22); g.lineTo(x + i * 9 + 5, y - 22); g.fill(); }
}

// ---------- техника ----------
function wheel(g, x, y, r, roll) {
  circV(g, x, y, r, '#222320');
  circ(g, x, y, r * .5, LG(g, '#5a5c54', x - r * .5, y - r * .5, x + r * .3, y + r * .5));
  ln(g, [x - Math.cos(roll) * r * .4, y - Math.sin(roll) * r * .4, x + Math.cos(roll) * r * .4, y + Math.sin(roll) * r * .4], 1.2, C('#2a2b26'));
}
function drawTank(g, u) {
  const camo = '#4f5838', roll = u.x * .22, bob = u.walking ? Math.sin(u.anim * 14) * .5 : 0;
  g.translate(-u.rec * 2, 0);
  boxV(g, -43, -14, 86, 14, 7, '#26271f');
  g.fillStyle = C('#34352e'); for (let i = 0; i < 14; i++) { const x = -40 + ((i * 6.4 + roll * 1.5) % 84); g.fillRect(x, -14, 2.5, 2); g.fillRect(80 - x - 42, -2, 2.5, 2); }
  for (let i = 0; i < 6; i++) wheel(g, -33 + i * 13.2, -7, 5.2, roll);
  g.save(); g.translate(0, bob); g.rotate(-u.rec * .025);
  polyV(g, [-42, -14, -39, -25, 30, -25, 45, -16, 43, -14], camo);
  boxV(g, -41, -20, 82, 6, 2, hexMul(camo, .78));
  ell(g, -18, -22, 9, 2.5, C('#3d4429')); ell(g, 14, -21, 7, 2.2, C('#62693f'));
  g.fillStyle = C('rgba(255,255,255,.12)'); g.fillRect(-38, -25, 66, 1.4);
  polyV(g, [-19, -25, -17, -36, 14, -37, 23, -30, 21, -25], hexMul(camo, 1.12));
  shine(g, -4, -34.5, 9, 1.4, .18);
  ell(g, -4, -31, 7, 2.2, C('#3d4429'));
  boxV(g, -11, -39.8, 10, 3.2, 1.5, '#2e3423');
  if (u.def.w2) { boxV(g, -8, -44.5, 8, 4.5, 1, '#2c3024'); metal(g, -2, -43.8, 10, 1.6, '#1a1a1a'); }
  ln(g, [-15, -36, -22 + Math.sin(u.anim * 3) * 1.5 - (u.walking ? 2 : 0), -60], 1, C('#222'));
  g.save(); g.translate(4, -31); g.rotate(u.aim);
  g.fillStyle = LG(g, '#3e452b', 0, -1.5, 0, 2.9, 1.7, .6); g.fillRect(15 - u.rec * 7, -1.5, 46, 4.4);
  boxV(g, 56 - u.rec * 7, -2.6, 7, 6.6, 1, '#2e3322');
  boxV(g, 10, -3.2, 8, 7.6, 2, hexMul(camo, .9));
  if (u.flash > 0 && !u.dead) mflash(g, 64 - u.rec * 7, .7, 2.2);
  g.restore(); g.restore();
}
function drawAPC(g, u) {
  const c = '#57623f', roll = u.x * .3, bob = u.walking ? Math.sin(u.anim * 16) * .6 : 0;
  for (const wx of [-25, -9, 9, 25]) wheel(g, wx, -6.5, 6.8, roll);
  g.save(); g.translate(0, bob); g.rotate(u.walking ? -.015 : 0);
  polyV(g, [-36, -9, -36, -24, -26, -31, 20, -31, 37, -20, 37, -9], c);
  poly(g, [20, -31, 37, -20, 30, -20, 16, -28], LG(g, hexMul(c, 1.18), 16, -31, 30, -20));
  boxV(g, -36, -13, 73, 5, 1, hexMul(c, .72));
  ell(g, -14, -22, 8, 2.5, C('#3e4629')); ell(g, 10, -24, 6, 2, C('#6c7648'));
  boxV(g, -18, -28.5, 8, 3, .8, '#2a3020', true); boxV(g, 0, -28.5, 8, 3, .8, '#2a3020', true);
  shine(g, -6, -29.5, 14, 1.2, .16);
  if (u.def.troops) boxV(g, -35, -22, 4, 10, 1, '#3a4228');
  boxV(g, -6, -38.5, 22, 8.5, 3, hexMul(c, 1.1));
  ln(g, [-4, -38, -10 - (u.walking ? 3 : 0), -56], 1, C('#222'));
  g.save(); g.translate(8, -34); g.rotate(u.aim);
  metal(g, 6 - u.rec * 3, 0, 32, 2.8, '#2c3024'); boxV(g, 34 - u.rec * 3, -.6, 5, 4, .8, '#22261c', true);
  if (u.flash > 0 && !u.dead) mflash(g, 40 - u.rec * 3, 1.4, 1);
  g.restore(); g.restore();
}
function drawMLRS(g, u) {
  const c = '#5c6442', roll = u.x * .3, bob = u.walking ? Math.sin(u.anim * 15) * .5 : 0, n = u.def.salvo || 6;
  for (const wx of [-28, -12, 24]) wheel(g, wx, -7, 7, roll);
  g.save(); g.translate(0, bob + u.rec * 1.2);
  boxV(g, -40, -19, 80, 8, 2, '#2c2e28');
  polyV(g, [18, -19, 18, -38, 31, -38, 40, -28, 40, -19], c);
  poly(g, [23, -36, 30, -36, 37, -28, 23, -28], HIT ? '#fff' : CHAR ? '#222' : LG(g, '#7aa0b0', 23, -36, 30, -28, 1.4, .7)); shine(g, 26, -33, 2, 1, .35);
  boxV(g, -38, -23, 52, 4, 1, hexMul(c, .8));
  limb(g, [-22, -19, -12 + u.aim * 6, -27 + u.aim * 4], 2.6, '#3c4032');
  g.save(); g.translate(-6, -25); g.rotate(u.aim + u.rec * .05);
  boxV(g, -30, -10, 40, 15, 2, hexMul(c, .92));
  const cols = 3;
  for (let i = 0; i < cols; i++) { g.fillStyle = C('#141512'); g.fillRect(8, -8 + i * 4.6, 2.5, 3); }
  if (u.cd < u.def.rate * .55) for (let i = 0; i < cols; i++) polyV(g, [10, -8 + i * 4.6, 15, -6.5 + i * 4.6, 10, -5 + i * 4.6], '#8a7a50', true);
  g.strokeStyle = C('rgba(0,0,0,.28)'); g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-30 + i * 10, -10); g.lineTo(-30 + i * 10, 5); g.stroke(); }
  if (n > 6) { g.fillStyle = C('#d8b832'); g.fillRect(-28, -9, 4, 1.6); }
  g.restore(); g.restore();
}
function drawHeli(g, u) {
  g.rotate((u.walking ? .12 : 0) + (u.tgt ? .08 : 0) + u.rec * .05);
  const c = '#4e583a';
  poly(g, [-10, -4, -54, -2, -54, 2, -10, 5], LG(g, hexMul(c, .9), -54, -4, -54, 5)); ol(g);
  polyV(g, [-50, -1, -58, -15, -53, -15, -45, -1], c);
  ell(g, -55, -6, 1.6, 9 * Math.abs(Math.sin(time * 50)) + 1, HIT ? '#fff' : 'rgba(40,40,40,.5)');
  ellV(g, 0, 0, 22, 10, c);
  ell(g, -2, 4, 17, 4.5, C(hexMul(c, .75)));
  g.beginPath(); g.ellipse(13, -2, 9, 6.5, 0, -Math.PI * .9, .4); g.fillStyle = HIT ? '#fff' : CHAR ? '#222' : LG(g, '#7ab0c8', 6, -8, 18, 2, 1.5, .6); g.fill(); ol(g);
  shine(g, 12, -5.5, 3, 1.2, .45);
  boxV(g, -6, 3, 20, 3, 1, hexMul(c, .75)); boxV(g, 0, 6, 15, 5, 2, '#30342a');
  if (u.def.salvo > 1) boxV(g, 0, 11, 15, 4, 2, '#30342a');
  g.save(); g.translate(16, 8.5); g.rotate(u.tgt && u.def.w2 ? .2 : 0); metal(g, 0, -1, 12, 2, '#1e1f1c'); g.restore();
  ln(g, [-14, 13, 14, 13], 1.6, C('#2a2c26')); ln(g, [-6, 9, -6, 13], 1.2, C('#2a2c26')); ln(g, [8, 9, 8, 13], 1.2, C('#2a2c26'));
  boxV(g, -3, -14, 6, 5, 1, '#2c2e28');
  ell(g, 0, -14, 46, 1.4, HIT ? '#fff' : 'rgba(200,200,200,.15)');
  ell(g, 0, -14, 44 * Math.abs(Math.cos(time * 40)) + 4, 1.5, HIT ? '#fff' : 'rgba(30,30,30,.6)');
  if (u.flash > 0 && !u.dead) glow(g, 18, 8, 12, '#ffb050', .9);
  const bl = Math.sin(time * 6) > 0; circ(g, -54, 1, 1.3, bl ? '#ff3030' : '#401010');
}
function drawDrone(g, u) {
  g.translate(0, Math.sin(u.anim * 3) * 3); g.rotate((u.walking ? .1 : 0) + clamp(u.aim, -.3, .5) * .25);
  metal(g, -18, -2, 36, 2.4, '#24282c');
  ln(g, [-15, -1, -15, -5], 2, C('#22262a')); ln(g, [15, -1, 15, -5], 2, C('#22262a'));
  for (const x of [-15, 15]) ell(g, x, -6, 11 * Math.abs(Math.sin(time * 60 + x)) + 2, 1.3, HIT ? '#fff' : 'rgba(200,210,215,.55)');
  boxV(g, -11, -4.5, 22, 9, 4, '#40464e'); boxV(g, -6, -8.5, 12, 4.8, 2, '#5c626a');
  shine(g, -3, -7, 3, 1, .3);
  if (u.def.w2) { boxV(g, -9, 4, 8, 3, 1, '#4a5040', true); poly(g, [-1, 4.5, 2, 5.5, -1, 6.5], C('#8a7a50')); }
  g.save(); g.translate(4, 3); g.rotate(u.aim);
  circV(g, 3, 1.5, 3, '#1e2024'); circ(g, 4, 1.5, 1, C('#60d0ff'));
  metal(g, 0, 2, 13, 2, '#1a1a1a');
  if (u.flash > 0 && !u.dead) mflash(g, 13, 3, .8);
  g.restore();
  const bl = Math.sin(time * 6) > 0; circ(g, -11, 0, 1.3, bl ? '#ff3030' : '#401010'); circ(g, 11, 0, 1.3, bl ? '#40160f' : '#30ff60');
}
function drawExo(g, u) {
  const a = u.walking ? u.anim * 7 : 0, bob = u.walking ? -Math.abs(Math.sin(a)) * 1.5 : 0;
  for (const ph of [Math.PI, 0]) {
    const s = Math.sin(a + ph), lift = u.walking ? Math.max(0, Math.cos(a + ph)) * 3 : 0, fx = s * 7;
    limb(g, [0, -24 + bob, fx * .4 + 4, -13 - lift * .4, fx, -3 - lift], 7, ph ? '#40443a' : '#545a4c');
    boxV(g, fx - 5, -4.5 - lift, 12, 4.5, 1.5, '#2c2e28');
    circV(g, fx * .4 + 4, -13 - lift * .4, 3, '#6e745e');
  }
  g.translate(0, bob);
  boxV(g, -18.5, -47, 7, 22, 3, '#8e3c2c'); boxV(g, -14.5, -45, 4, 18, 2, '#a84c36');
  boxV(g, -12, -48.5, 24, 26.5, 5, '#5f654e');
  boxV(g, -9, -45.5, 18, 10, 3, '#70785a');
  rr(g, 1, -60, 11, 12, 4, HIT ? '#fff' : LG(g, '#96d2e6', 1, -60, 8, -48, 1.3, .7)); g.globalAlpha *= 1; ol(g);
  circV(g, 6, -54, 3.4, '#d8a880', true); g.beginPath(); g.arc(5.6, -55, 3.8, Math.PI, 0); g.fillStyle = C('#4a5632'); g.fill();
  shine(g, 4, -58, 3, 1.2, .5);
  boxV(g, -10, -52.5, 14, 6.5, 2, '#4c5242');
  limb(g, [-14, -40, -6, -32, 4, -30], 2.2, '#2c2c28');
  g.save(); g.translate(4, -30); g.rotate(u.aim); g.translate(-u.rec * 1.5, 0);
  boxV(g, -2, -3, 27, 8, 3, '#474b3c'); boxV(g, 23, -1.5, 6, 5, 1, '#1e1e1c', true);
  if (!u.dead && !HIT) { const f = .6 + .4 * Math.sin(time * 30); glow(g, 30, 1, 6 * f, u.def.burn ? '#ff8030' : '#60a0ff', .9); }
  g.restore();
}
function drawMech(g, u) {
  const a = u.walking ? u.anim * 4 : 0, c = '#5c624a', dk = '#3e4434', bob = u.walking ? -Math.abs(Math.sin(a)) * 2.2 : Math.sin(u.anim * 1.5) * .4;
  for (const ph of [Math.PI, 0]) {
    const s = Math.sin(a + ph), lift = u.walking ? Math.max(0, Math.cos(a + ph)) * 5 : 0, fx = s * 12;
    limb(g, [0, -46 + bob, -8 + fx * .4, -28 - lift * .3, 6 + fx * .8, -12 - lift, fx, -lift], 9, ph ? dk : c);
    boxV(g, fx - 9, -5.5 - lift, 19, 5.5, 2, '#282a21');
    circV(g, -8 + fx * .4, -28 - lift * .3, 5, '#6e745e');
  }
  g.translate(-u.rec * 3, bob);
  boxV(g, -22, -78, 40, 32, 6, c); boxV(g, -18, -74, 30, 10, 3, hexMul(c, 1.15));
  rr(g, 8, -72, 10, 11, 3, HIT ? '#fff' : CHAR ? '#222' : LG(g, '#86c8e6', 8, -72, 14, -61, 1.4, .65)); ol(g); shine(g, 11, -69, 2, 1, .5);
  boxV(g, -32, -84, 14, 18, 2, dk); g.fillStyle = C('#1a1b18'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(-29 + j * 5, -81 + i * 5, 3, 3);
  g.fillStyle = C('#d8b832'); g.fillRect(-22, -50, 40, 2);
  g.save(); g.translate(-2, -61); g.rotate(u.aim); g.translate(-u.rec * 5, 0);
  boxV(g, -6, -4, 60, 7, 2, '#30343a');
  const charge = clamp(1 - u.cd / u.def.rate, 0, 1);
  for (let i = 0; i < 5; i++) { g.fillStyle = C(charge > i / 5 ? '#6ac0ff' : '#3a6890'); g.fillRect(6 + i * 8, -5.5, 3, 10); }
  if (!HIT && !CHAR && charge > .8) glow(g, 54, -.5, 6 + charge * 6, '#80d0ff', .8);
  g.restore();
  circ(g, -4, -52, 2, u.walking ? '#ffb030' : '#5a4010');
}

// ---------- пришельцы ----------
function drawCrawler(g, u) {
  const a = u.anim * (u.walking ? 22 : 4), body = '#4c2a4e', dk = '#2a1430', bob = u.walking ? Math.sin(a * 2) * .8 : 0;
  for (const side of [1, 0]) for (let i = 0; i < 3; i++) {
    const ph = a + i * 2.1 + side * Math.PI, bx = -7 + i * 7, lift = Math.max(0, Math.sin(ph)) * 3;
    limb(g, [bx, -8 + bob, bx + 2 + Math.cos(ph) * 2, -15 - lift, bx + 4 + Math.cos(ph) * 4, -lift * .3], 1.7, side ? dk : body);
  }
  g.translate(0, bob);
  ellV(g, -8, -9, 10, 6.5, body);
  for (const x of [-14, -8, -2]) polyV(g, [x - 2, -13, x, -19.5, x + 2, -13], '#24102a', true);
  ellV(g, 6, -9, 8, 6, '#5a3262');
  shine(g, -10, -12.5, 4, 1.4, .22);
  limb(g, [12, -7, 17, -4], 1.3, '#e0d8c4'); limb(g, [12, -10, 17, -13], 1.3, '#e0d8c4');
  eye(g, 10, -11, 1.3, '#a0ff5a'); eye(g, 12.5, -10, 1, '#a0ff5a');
}
const WPAL = {warrior: ['#2e2044', '#1e1430', '#3e2c5a', '#4e3c6e', '#1e1030', '#4c366a', '#2e1e44', '#a0ff5a', '#e4dccd', '#d0c8b6'],
  stalker: ['#1a2430', '#101820', '#26323f', '#364a5c', '#0e161e', '#2e3e4e', '#18222c', '#60f0ff', '#c0ecff', '#92cae2']};
function drawWarrior(g, u) {
  const P = WPAL[u.id] || WPAL.warrior, slim = u.id === 'stalker' ? .82 : 1;
  const a = u.walking ? u.anim * 9 : 0, limbC = P[0], bob = u.walking ? -Math.abs(Math.sin(a)) * 1.2 : 0;
  for (const ph of [Math.PI, 0]) {
    const s = Math.sin(a + ph), lift = u.walking ? Math.max(0, Math.cos(a + ph)) * 3 : 0;
    limb(g, [-1, -19 + bob, 4 + s * 2, -12, -2 + s * 3, -5 - lift, 3 + s * 5, -lift], 3.2 * slim, ph ? P[1] : limbC);
  }
  g.translate(0, bob);
  g.save(); g.translate(1, -25); g.rotate(.42 + (slim < 1 ? .2 : 0) + (u.walking ? Math.sin(a * 2) * .04 : 0));
  ellV(g, 0, 0, 7 * slim, 12, P[2]); ell(g, -2, -2, 4 * slim, 8, RG(g, P[3], -2, -2, 8));
  for (let i = 0; i < 3; i++) polyV(g, [-6, -6 + i * 5, -12, -9 + i * 5, -6, -2 + i * 5], P[4], true);
  g.restore();
  g.save(); g.translate(8, -34); g.rotate(-.12 + (u.walking ? Math.sin(a) * .05 : 0));
  ellV(g, 2, 0, 8.5, 4.4 * slim, P[5]); polyV(g, [-4, -2, -14, -7, -3, 1.5], P[6], true);
  shine(g, 1, -2, 3, 1, .25);
  eye(g, 6.5, -1, 1.4, P[7]); ln(g, [4, 2.5, 10, 2], 1, C('#1a0a20'));
  g.restore();
  const sw = u.rec > 0 ? -1.5 + (1 - u.rec) * 2.4 : .35 + Math.sin(u.anim * 3) * .1;
  g.save(); g.translate(4, -27); g.rotate(sw);
  limb(g, [0, 0, 9, 2], 3 * slim, limbC);
  const L = slim < 1 ? 1.35 : 1;
  polyV(g, [9, 0, 9 + 13 * L, 4, 9, 4], P[8]); polyV(g, [9, 3, 9 + 10 * L, 8, 8, 6], P[9]);
  g.restore();
}
function drawSpitter(g, u) {
  const a = u.walking ? u.anim * 8 : 0, P = .5 + .5 * Math.sin(u.anim * 4);
  for (let i = 0; i < 4; i++) { const s = Math.sin(a + i * 1.6); limb(g, [-8 + i * 5, -8, -9 + i * 5 + s * 3, -3, -8 + i * 5 + s * 4, 0], 2, i % 2 ? '#2a1e34' : '#3c2e4c'); }
  ellV(g, 2, -13, 11.5, 9, '#40304c');
  ell(g, -6, -21, 9 + P, 8 + P, HIT ? '#fff' : CHAR ? '#222' : RG(g, '#86e83c', -6, -21, 9, 1.7, .7)); ol(g);
  if (!HIT && !CHAR) { glow(g, -6, -21, 20, '#a0ff40', .4 + .3 * P); shine(g, -8.5, -24.5, 3, 2, .5); }
  ellV(g, 12, -14, 6.5, 5.5, '#4c3c5c');
  ell(g, 16.5, -12.5, 2.4, u.rec > 0 ? 3.2 : 1.2, C('#1a0a10'));
  eye(g, 13, -17, 1.2, '#ffd040');
  if (u.flash > 0 && !u.dead) glow(g, 18, -13, 12, '#a0ff40', 1);
}
function drawFlyer(g, u) {
  const f = Math.sin(u.anim * 7), body = '#2c3852';
  g.strokeStyle = C('#1e2838'); g.lineWidth = 2; g.beginPath(); g.moveTo(-13, 1); g.quadraticCurveTo(-24, 3 + f * 3, -36, 1 + Math.sin(u.anim * 4) * 4); g.stroke();
  poly(g, [-6, -1, 0, -2, 6 + f * 2, -4 - f * 15, -10, -3 - f * 10], HIT ? '#fff' : 'rgba(60,90,140,.65)');
  ellV(g, 0, 0, 16, 5.2, body); ell(g, 2, 2, 12, 2.4, C('#40527a'));
  shine(g, -3, -2.5, 6, 1.2, .25);
  poly(g, [-8, 0, 4, 0, 10 - f * 2, -2 - f * 18, -12, -2 - f * 13], HIT ? '#fff' : 'rgba(80,120,180,.75)'); ol(g, .6);
  ln(g, [-4, 0, 0, -f * 15], .8, HIT ? '#fff' : 'rgba(150,200,255,.5)');
  if (!HIT && !CHAR) glow(g, 2, 1, 10, '#60d0ff', .55);
  ellV(g, 14, -1, 4.5, 3.6, '#36446a'); eye(g, 16.5, -2, 1, '#80e8ff');
}
function drawWeaver(g, u) {
  const hov = -16 + Math.sin(u.anim * 2) * 3, P = .5 + .5 * Math.sin(u.anim * 3);
  g.translate(0, hov);
  for (let i = 0; i < 5; i++) {
    const x0 = -8 + i * 4, s1 = Math.sin(u.anim * 3 + i), s2 = Math.sin(u.anim * 3 + i + 1.3);
    if (!HIT && !CHAR) { g.strokeStyle = OLC; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, -22); g.quadraticCurveTo(x0 + s1 * 5, -10, x0 + s2 * 6, 4); g.stroke(); }
    g.strokeStyle = C('#7c3c8c'); g.lineWidth = 2 - i * .15; g.beginPath(); g.moveTo(x0, -22); g.quadraticCurveTo(x0 + s1 * 5, -10, x0 + s2 * 6, 4); g.stroke();
  }
  g.beginPath(); g.ellipse(0, -26, 13, 13, 0, Math.PI, 0); g.lineTo(13, -22); g.quadraticCurveTo(0, -18, -13, -22); g.closePath();
  g.fillStyle = RG(g, '#9a42aa', 0, -28, 14, 1.8, .5); g.fill(); ol(g);
  if (!HIT && !CHAR) { glow(g, 0, -31, 18, '#ff60e0', .35 + .35 * P); shine(g, -4, -33, 4, 2, .3); }
  for (let i = -1; i <= 1; i++) eye(g, 5 + i * 3, -25, .9, '#ffe0ff');
}
function drawBrute(g, u) {
  const a = u.walking ? u.anim * 5 : 0, body = '#4e2432', plate = '#2c161e', bob = u.walking ? -Math.abs(Math.sin(a)) * 2 : 0;
  for (const ph of [Math.PI, 0]) { const s = Math.sin(a + ph), lift = u.walking ? Math.max(0, Math.cos(a + ph)) * 4 : 0; limb(g, [-4, -26 + bob, -2 + s * 4, -12, s * 7, -2 - lift], 9, ph ? '#2e1420' : '#44222e'); ellV(g, s * 7 + 2, -2 - lift, 7, 3, plate, 0, true); }
  g.translate(0, bob);
  ellV(g, 0, -38, 21, 24, body);
  polyV(g, [-18, -50, -6, -64, 10, -62, 4, -46, -12, -40], plate); polyV(g, [-20, -34, -10, -38, -8, -22, -18, -20], plate);
  for (let i = 0; i < 4; i++) polyV(g, [-8 + i * 6, -60, -5 + i * 6, -70 - (i % 2) * 4, -2 + i * 6, -60], '#1c0a12', true);
  if (!HIT && !CHAR) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,120,40,${.5 + .3 * Math.sin(u.anim * 4)})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -44); g.lineTo(0, -36); g.lineTo(-4, -28); g.moveTo(6, -40); g.lineTo(12, -32); g.stroke(); g.restore(); shine(g, -6, -50, 7, 3, .16); }
  ellV(g, 15, -54, 7.5, 6.5, '#5c2c3c'); eye(g, 19, -56, 1.5, '#ffb030');
  const sw = u.rec > 0 ? -2 + (1 - u.rec) * 2.6 : .2 + Math.sin(a) * .15;
  g.save(); g.translate(8, -48); g.rotate(sw);
  limb(g, [0, 0, 8, 22, 14, 40], 9, '#44222e'); ellV(g, 15, 42, 8, 7, plate);
  g.restore();
}
function drawTitan(g, u) {
  const a = u.walking ? u.anim * 1.7 : 0, P = .5 + .5 * Math.sin(u.anim * 3), bob = u.walking ? -Math.abs(Math.sin(a * 1.5)) * 3 : 0;
  for (const [hx, ph, dk] of [[-30, 2.1, 1], [30, 0, 1], [-5, 4.2, 0]]) {
    const s = Math.sin(a + ph), lift = u.walking ? Math.max(0, Math.cos(a + ph)) * 10 : 0, fx = hx + s * 22;
    limb(g, [hx, -110 + bob, hx + 12 + s * 8, -150 - lift * .5, fx, -lift], dk ? 7 : 9, dk ? '#1a0c22' : '#2c1436');
    circV(g, hx + 12 + s * 8, -150 - lift * .5, 5, '#3c1e4a'); polyV(g, [fx - 7, -lift, fx + 9, -lift, fx + 1, -12 - lift], '#160818', true);
  }
  g.translate(0, bob);
  ellV(g, 0, -112, 60, 30, '#30183a');
  ell(g, -6, -122, 48, 16, RG(g, '#44225a', -6, -122, 48));
  for (let i = 0; i < 6; i++) polyV(g, [-40 + i * 14, -132, -34 + i * 14, -152 - (i % 2) * 8, -28 + i * 14, -132], '#180a1c', true);
  if (!HIT && !CHAR) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,60,220,${.3 + .3 * P})`; g.lineWidth = 2; g.beginPath(); g.moveTo(-44, -100); g.quadraticCurveTo(0, -86, 44, -100); g.moveTo(-30, -94); g.lineTo(-10, -104); g.stroke(); g.restore(); shine(g, -20, -128, 16, 4, .14); }
  ellV(g, 48, -112, 17, 14, '#3c1c4a');
  boxV(g, 52 - u.rec * 5, -124, 22, 7, 2, '#1e0e26');
  eye(g, 56, -110, 6 + u.rec * 2, '#ff40ff'); if (!HIT && !CHAR) glow(g, 56, -110, 30, '#ff40ff', .4 + .4 * P);
}
function drawBomber(g, u) {
  const f = Math.sin(u.anim * 34), P = .5 + .5 * Math.sin(u.anim * 4);
  ell(g, -4, -9, 20, 3 * Math.abs(f) + 2, HIT ? '#fff' : 'rgba(170,200,150,.35)', -.25);
  for (let i = 0; i < 3; i++) limb(g, [-10 + i * 8, 8, -12 + i * 8 + Math.sin(u.anim * 5 + i) * 2, 14], 1.2, '#2a2018');
  ellV(g, -6, 2, 19, 10, '#3c3226');
  ell(g, -6, 6, 13, 6, HIT ? '#fff' : CHAR ? '#222' : RG(g, '#8ee840', -6, 6, 13, 1.7, .7));
  if (!HIT && !CHAR) glow(g, -6, 7, 18, '#a0ff40', .35 + .25 * P);
  ellV(g, -4, -3, 16, 6, '#4c3c2c'); shine(g, -8, -5.5, 6, 1.6, .25);
  ellV(g, 12, 0, 6, 5, '#30261a'); eye(g, 15, -1, 1.2, '#ffb030');
  ellV(g, -20, 2, 5, 4, '#30261a', 0, true);
}
function drawShielder(g, u) {
  const hov = -18 + Math.sin(u.anim * 2.2) * 3, P = .5 + .5 * Math.sin(u.anim * 3);
  g.translate(0, hov);
  for (let i = 0; i < 3; i++) { g.strokeStyle = C('#2a3060'); g.lineWidth = 2; g.beginPath(); g.moveTo(-5 + i * 5, -14); g.quadraticCurveTo(-5 + i * 5 + Math.sin(u.anim * 3 + i) * 5, -4, -6 + i * 6 + Math.sin(u.anim * 3 + i + 1) * 6, 6); g.stroke(); }
  circ(g, 0, -24, 12, RG(g, '#5060b0', 0, -24, 12, 1.7, .4)); ol(g);
  for (let i = 0; i < 4; i++) { const a0 = -2.6 + i * .7; g.beginPath(); g.arc(0, -24, 12.5, a0, a0 + .45); g.strokeStyle = C('#3a4070'); g.lineWidth = 3; g.stroke(); }
  shine(g, -4, -29, 4, 2, .3);
  eye(g, 4, -24, 2.6, '#80f0ff');
  if (!HIT && !CHAR) { g.strokeStyle = `rgba(120,220,255,${.25 + .25 * P})`; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -24, 19 + P * 2, 0, 6.28); g.stroke(); }
}
function drawCarrier(g, u) {
  const a = u.walking ? u.anim * 6 : 0, P = .5 + .5 * Math.sin(u.anim * 3);
  for (let i = 0; i < 7; i++) limb(g, [-26 + i * 9, -12, -27 + i * 9 + Math.sin(a + i) * 3, -6, -28 + i * 9 + Math.sin(a + i) * 4, 0], 2, i % 2 ? '#2a1830' : '#3c2444');
  ellV(g, 0, -24, 33, 18, '#3e2642');
  for (let i = 0; i < 4; i++) { const x = -16 + i * 11; g.beginPath(); g.arc(x, -26, 12, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = C('#2a1830'); g.lineWidth = 2.5; g.stroke(); }
  for (const [x, y, r] of [[-18, -40, 7], [-5, -45, 8], [8, -42, 7], [19, -37, 6]]) { ell(g, x, y, r, r * 1.1, HIT ? '#fff' : CHAR ? '#222' : RG(g, '#86e848', x, y, r, 1.6, .6)); ol(g, .6); if (!HIT && !CHAR) glow(g, x, y, r * 2, '#a0ff50', .25 + .15 * P); }
  ellV(g, 30, -20, 11, 10, '#4c2e52');
  limb(g, [38, -16, 44, -12], 1.6, '#e0d8c4'); limb(g, [38, -22, 44, -25], 1.6, '#e0d8c4');
  eye(g, 35, -24, 1.6, '#a0ff5a'); eye(g, 38, -22, 1.2, '#a0ff5a');
}
function drawQueen(g, u) {
  const a = u.walking ? u.anim * 1.6 : 0, P = .5 + .5 * Math.sin(u.anim * 2.5);
  for (const far of [1, 0]) for (let i = 0; i < 3; i++) {
    const hx = -24 + i * 26, s = Math.sin(a + i * 2.1 + far * Math.PI), lift = u.walking ? Math.max(0, Math.cos(a + i * 2.1 + far * Math.PI)) * 8 : 0;
    limb(g, [hx, -62, hx + 16 + s * 6, -98 - lift * .4, hx + 6 + s * 14 - far * 8, -lift], far ? 5 : 6.5, far ? '#1a0a22' : '#2e1438');
  }
  const ag = HIT ? '#fff' : CHAR ? '#222' : g.createRadialGradient(-62, -84, 6, -52, -70, 52);
  if (typeof ag !== 'string') { ag.addColorStop(0, `rgba(190,255,110,${.8 + .2 * P})`); ag.addColorStop(.45, '#4a7a2a'); ag.addColorStop(1, '#2a1234'); }
  ell(g, -52, -70, 50, 34, ag, .15); ol(g, 1.2);
  g.strokeStyle = C('#2a1234'); g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-52, -70, 18 + i * 9, 30, .15, Math.PI * .4, Math.PI * 1.6); g.stroke(); }
  if (!HIT && !CHAR) glow(g, -52, -70, 60, '#a0ff50', .25 + .2 * P);
  ellV(g, 8, -74, 30, 24, '#4c225a'); ell(g, 4, -82, 22, 10, RG(g, '#622c72', 4, -82, 22));
  ellV(g, 50, -88, 19, 15, '#5c2c6c'); shine(g, 44, -95, 6, 2.5, .2);
  for (let i = 0; i < 5; i++) polyV(g, [36 + i * 6, -98, 38 + i * 6 + (i - 2) * 2, -124 - (i === 2 ? 10 : 0) + Math.abs(i - 2) * 4, 42 + i * 6, -98], '#2c1036', true);
  eye(g, 60, -90, 3, '#ff40ff'); eye(g, 55, -94, 2, '#ff40ff'); eye(g, 64, -85, 2, '#ff40ff');
  if (u.rec > 0 && !HIT && !CHAR) glow(g, 72, -90, 20, '#a0ff40', u.rec);
  const sw = u.rec > 0 ? -.6 + (1 - u.rec) * .8 : Math.sin(u.anim * 2) * .1;
  g.save(); g.translate(34, -78); g.rotate(sw);
  limb(g, [0, 0, 28, 14], 6, '#3c1848'); polyV(g, [26, 10, 50, 22, 44, 54, 40, 26], '#e4dccd');
  g.restore();
}
// гнездо пришельцев посреди поля: неподвижная цель, плодит ползунов
function drawNest(g, u) {
  const P = .5 + .5 * Math.sin(u.anim * 2.4), sp = u.spT != null ? clamp(1 - u.spT / u.def.spawnT, 0, 1) : 0;
  for (let i = 0; i < 6; i++) { const x = -30 + i * 12, s = Math.sin(u.anim + i); limb(g, [x, 0, x - 8 + s * 3, -8, x - 14 + s * 5, 2], 2.4, '#2a1430'); }
  g.beginPath(); g.moveTo(-34, 2); g.bezierCurveTo(-36, -30, -16, -48, 0, -48); g.bezierCurveTo(18, -48, 36, -30, 34, 2); g.closePath();
  g.fillStyle = RG(g, '#4c2456', -4, -24, 40, 1.6, .45); g.fill(); ol(g, 1);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0, -16, 12 + i * 7, 22 + i * 4, 0, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = C('#2a1230'); g.lineWidth = 2; g.stroke(); }
  for (const [x, y, r] of [[-14, -18, 7], [10, -26, 8], [18, -8, 6], [-4, -36, 6]]) { ell(g, x, y, r * (1 + sp * .25), r * 1.1 * (1 + sp * .25), HIT ? '#fff' : CHAR ? '#222' : RG(g, '#86e848', x, y, r, 1.6, .6)); ol(g, .6); if (!HIT && !CHAR) glow(g, x, y, r * 2.2, '#a0ff50', .25 + .25 * P); }
  ell(g, -20, -8, 7, 10, C('#140818')); if (!HIT && !CHAR) glow(g, -20, -8, 10, '#90ff50', .3 + .3 * sp);
  for (let i = 0; i < 5; i++) polyV(g, [-24 + i * 12, -40 + Math.abs(i - 2) * 6, -20 + i * 12, -56 + Math.abs(i - 2) * 8, -16 + i * 12, -40 + Math.abs(i - 2) * 6], '#1c0a20', true);
}

const DRAW = {rifle: drawSoldier, rpg: drawSoldier, mg: drawSoldier, medic: drawSoldier, sniper: drawSoldier, shield: drawSoldier, drone: drawDrone, exo: drawExo, tank: drawTank,
  apc: drawAPC, mlrs: drawMLRS, heli: drawHeli, mech: drawMech,
  crawler: drawCrawler, warrior: drawWarrior, spitter: drawSpitter, flyer: drawFlyer, weaver: drawWeaver, brute: drawBrute, titan: drawTitan,
  stalker: drawWarrior, bomber: drawBomber, shielder: drawShielder, carrier: drawCarrier, queen: drawQueen, nest: drawNest};
