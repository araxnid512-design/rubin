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
function ol(g, w = .8) { if (HIT || CHAR || !QUAL) return; g.lineWidth = w; g.strokeStyle = OLC; g.lineJoin = 'round'; g.stroke(); }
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
  if (!HIT && !CHAR && QUAL) ln(g, pts, w + 1.5, OLC);
  ln(g, pts, w, C(c));
  if (QUAL && !HIT && !CHAR) { const s = []; for (let i = 0; i < pts.length; i += 2) s.push(pts[i] - w * .18, pts[i + 1] - w * .22); ln(g, s, w * .32, 'rgba(255,255,255,.2)'); }
}
function shine(g, x, y, w, h, a = .25) { if (HIT || CHAR || !QUAL) return; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, w, h, -.4, 0, 6.28); g.fill(); }

// ---------- пехота ----------
const lerp = (a, b, k) => a + (b - a) * k;
// двухзвенная конечность: где окажется колено или локоть (bend: +1 — сгиб по часовой стрелке)
function ik(sx, sy, hx, hy, a, b, bend) {
  const dx = hx - sx, dy = hy - sy, d = clamp(Math.hypot(dx, dy), .01, a + b - .01);
  const base = Math.atan2(dy, dx), A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)) * bend;
  return [sx + Math.cos(base + A) * a, sy + Math.sin(base + A) * a];
}
// форма: основной цвет, пятна камуфляжа, разгрузка, шлем, рюкзак
const SPAL = {
  rifle:  {uni: '#5e6844', camo: '#454f32', vest: '#3e462e', helm: '#4c5634', pack: '#3d4432'},
  mg:     {uni: '#5a623f', camo: '#424a2e', vest: '#353a27', helm: '#4c5634', pack: '#3a4030'},
  rpg:    {uni: '#5e6844', camo: '#454f32', vest: '#41492f', helm: '#4c5634', pack: '#4a4430'},
  medic:  {uni: '#6a7454', camo: '#525c40', vest: '#4a5236', helm: '#56603e', pack: '#dcd8c8'},
  sniper: {uni: '#4e5a3a', camo: '#38422a', vest: '#3a4228', helm: '#4e5a3a', pack: '#3a4228'},
  shield: {uni: '#40464a', camo: '#30363a', vest: '#2a2e32', helm: '#353b40', pack: '#2c3034'},
  eng:    {uni: '#5c6440', camo: '#454c30', vest: '#4c4630', helm: '#4c5634', pack: '#3c3a30'},
};
// куда ложатся руки: g — рукоять (ближняя рука), s — цевьё (дальняя)
const WPN = {rifle: {g: [3, 4.4], s: [10.6, 3.4]}, mg: {g: [2.6, 4.8], s: [8.4, 4.6]}, rpg: {g: [1.8, 2.4], s: [6.6, 2]},
  sniper: {g: [2.6, 4.6], s: [11.8, 3.3]}, medic: {g: [3, 4.4], s: [8.6, 3.3]}, eng: {g: [3, 4.4], s: [8.6, 3.3]}, shield: {g: [3, 4.4], s: null}};
const SKIN = '#d6a682', SKINS = ['#d6a682', '#c8946c', '#e0b590', '#b27f5a'];
// камуфляж «цифра»: пиксельные пятна поверх светотени, свой узор для каждой формы
function camoPat(g, P) {
  if (!QUAL || HIT || CHAR) return null;
  const m = gcache(g), key = 'camo' + P.uni;
  if (m.has(key)) return m.get(key);
  let p = null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 12; const q = c.getContext('2d');
    const cols = [hexMul(P.uni, .7), hexMul(P.uni, 1.25), P.camo, hexMul(P.camo, .68)];
    let s = 11; const rn = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let y = 0; y < 12; y += 2) for (let x = 0; x < 12; x += 2) if (rn() < .55) { q.fillStyle = cols[Math.floor(rn() * 4)]; q.fillRect(x, y, 2, 2); }
    p = g.createPattern(c, 'repeat');
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().scale(.55));
  } catch (e) { p = null; }
  m.set(key, p); return p;
}
function camoFill(g, cp, a = .55) { if (!cp) return; g.save(); g.globalAlpha *= a; g.fillStyle = cp; g.fill(); g.restore(); }
function glove(g, x, y, far) { circV(g, x, y, 1.75, far ? '#25261f' : '#33342b', true); }
function woodLG(g, x, y, h) { return LG(g, '#6e4a28', x, y, x, y + h, 1.35, .6); }
// автомат (укороченный — у медика)
function gunAK(g, short) {
  const s = short ? -4.6 : 0;
  polyV(g, [-6.4, .5, -1, .7, -1, 3.4, -6.8, 5.4, -7.3, 4.6], short ? '#2a2c2e' : '#4e3420');
  metal(g, -1.2, .1, 9.6, 3, '#2a2c30'); metal(g, -1, -.5, 8.8, .9, '#3a3c40');
  polyV(g, [2.2, 3, 3.8, 3, 3.3, 7.2, 1.8, 7.2], '#2a2420', true);
  g.beginPath(); g.moveTo(5.3, 3); g.lineTo(7.7, 3); g.quadraticCurveTo(8.2, 6.2, 9.8, 8.6); g.lineTo(7.6, 9.6); g.quadraticCurveTo(6.1, 6.6, 5.3, 3); g.closePath();
  g.fillStyle = LG(g, '#7a4a26', 5.3, 3, 9, 9.6); g.fill(); ol(g, .6);
  rr(g, 8.3, .3, 5.3 + s, 2.8, .9, woodLG(g, 8.3, .3, 2.8)); ol(g, .6);
  metal(g, 8.4, -.6, 5.2 + s, .8, '#2e3034');
  metal(g, 13.4 + s, .9, 4.4, 1.3, '#1e2024'); metal(g, 15.6 + s, -1, .8, 2, '#1e2024'); metal(g, 17.5 + s, .5, 1.8, 2, '#141518');
  shine(g, 3, .3, 3, .4, .3);
}
function gunPKM(g, u) {
  polyV(g, [-7.4, .6, -1, .5, -1, 3.8, -3.2, 4, -7.4, 5.6], '#4e3420');
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(-5.8, 2.2, 3, 1.3); }
  metal(g, -1.2, -.3, 11.2, 3.8, '#2a2c30'); metal(g, -1, -1.1, 9.8, 1, '#3a3c40');
  polyV(g, [2, 3.5, 3.6, 3.5, 3, 7.6, 1.6, 7.6], '#2a2420', true);
  boxV(g, 4.4, 3.2, 6.2, 5.8, .8, '#4c5434');
  g.fillStyle = C('#2c301e'); g.fillRect(4.4, 5.6, 6.2, .6);
  for (let i = 0; i < 4; i++) { const sw = Math.sin(u.anim * 9 + i) * (u.rec > 0 ? .6 : .15); ln(g, [10.6 + i * .2, 4.2 + i * 1.3, 11.6 + i * .5 + sw, 4.8 + i * 1.3], 1.1, C('#c09040')); }
  metal(g, 9.8, .5, 15.2, 1.6, '#1e2024'); metal(g, 9.8, 0, 4, 2.6, '#26282c');
  ln(g, [12.6, -.6, 13.4, -2.8, 16.2, -2.8, 17, -.6], .9, C('#2a2c30'));
  metal(g, 24.6, .2, 2.2, 2.2, '#141518');
  if ((u.kneel || 0) > .5) { ln(g, [21.6, 2, 23.6, 8.2], .9, C('#26282c')); ln(g, [21.6, 2, 20.2, 8.2], .9, C('#1e2022')); }
  else ln(g, [21.6, 2.4, 15.6, 2.8], .9, C('#26282c'));
}
function gunRPG(g, u, d) {
  polyV(g, [-9.2, -3.6, -14, -5.2, -14, 1, -9.2, -.4], '#3c4030');
  metal(g, -9.4, -3.7, 22.4, 3.3, '#3e4438');
  rr(g, -1.6, -4.4, 7.4, 4.6, 1.2, woodLG(g, -1.6, -4.4, 4.6)); ol(g, .6);
  metal(g, 1.4, -7.8, 3.6, 2.6, '#26282c'); ln(g, [2, -5.3, 2, -4.4], .8, C('#26282c'));
  if (!HIT && !CHAR) circ(g, 5, -6.5, .8, '#90d0e0');
  polyV(g, [1.2, -.4, 2.8, -.4, 2.3, 3.8, 1, 3.8], '#2a2420', true);
  polyV(g, [6, -.4, 7.4, -.4, 7, 3.2, 5.8, 3.2], '#4e3420', true);
  if (u.cd < d.rate * .55) { // выстрел в трубе
    metal(g, 12.8, -2.8, 2.2, 1.8, '#4a4a3a');
    polyV(g, [14.8, -2, 16, -4.6, 19.6, -4.6, 22.4, -1.9, 19.6, .8, 16, .8], '#5e6440');
    ln(g, [22.4, -1.9, 23.8, -1.9], .8, C('#2a2c2e'));
    shine(g, 17.5, -3.6, 1.6, .5, .35);
  }
}
function gunSVD(g) {
  polyV(g, [-8.4, .3, -1, .6, -1, 3.4, -3.4, 3.4, -5.4, 5.8, -8.8, 5.8], '#5e3c22');
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(-4.8, 3.1, 1.9, 1.1, 0, 0, 6.28); g.fill(); }
  metal(g, -1.2, .2, 10.2, 2.8, '#2a2c30');
  polyV(g, [2, 3, 3.4, 3, 2.8, 6.8, 1.6, 6.8], '#5e3c22', true);
  boxV(g, 5.2, 3, 2.4, 3.8, .4, '#26282c', true);
  rr(g, 8.8, .3, 6.2, 2.9, 1, woodLG(g, 8.8, .3, 2.9)); ol(g, .6);
  metal(g, 14.8, 1, 13, 1.1, '#1e2024'); metal(g, 27.4, .7, 1.8, 1.7, '#141518');
  metal(g, 1.2, -2.8, 8.6, 2, '#24262a'); polyV(g, [9.6, -2.8, 11.4, -3.6, 11.4, -.2, 9.6, -.8], '#24262a', true);
  ln(g, [3, -.8, 3, .2], .9, C('#1e2022')); ln(g, [7.6, -.8, 7.6, .2], .9, C('#1e2022'));
  if (!HIT && !CHAR) { circ(g, 11.2, -1.9, .9, '#8ed0e8'); if (QUAL) glow(g, 11.4, -1.9, 3, '#c0f0ff', .5); }
}
function gunSaiga(g) {
  polyV(g, [-6.4, .5, -1, .7, -1, 3.4, -6.8, 5.2, -7.3, 4.4], '#26282a');
  metal(g, -1.2, .1, 10, 3.1, '#2a2c30'); polyV(g, [2.2, 3, 3.8, 3, 3.3, 7.2, 1.8, 7.2], '#222426', true);
  boxV(g, 5, 3, 3.2, 4.4, .5, '#222426', true);
  rr(g, 8.6, .2, 4.6, 3, .9, LG(g, '#34363a', 8.6, .2, 8.6, 3.2)); ol(g, .6);
  metal(g, 13, .6, 5.4, 1.8, '#1e2024'); metal(g, 17.6, .4, 1, 2.2, '#141518');
}
// ноги: стопы → колени по длине бедра и голени
function legsIK(g, hipY, feet, P, kn, de, fs = 1) {
  const cp = camoPat(g, P);
  for (const [fx, fy, back] of feet) {
    const [kx, ky] = ik(0, hipY, fx, fy - 1.4, 8.6, 8.6, -fs);
    const col = back ? hexMul(P.uni, .7) : hexMul(P.uni, .9);
    limb(g, [0, hipY, kx, ky, fx, fy - 1.4], back ? 4 : 4.4, col);
    if (cp && !back) { g.save(); g.globalAlpha *= .45; ln(g, [0, hipY, kx, ky, fx, fy - 1.4], 3.6, cp); g.restore(); }
    if (!back) ellV(g, kx + .5, ky, 1.9, 2.3, '#2a2e24', 0, true);
    const ba = back ? kn * .9 : 0, lift = fy < -.5 && !kn && !de ? (fy + .5) * .12 : 0;
    g.save(); g.translate(fx, fy); g.rotate(ba - de * 1.2 * fs + lift);
    boxV(g, -2.2, -3.3, 6.8, 3.5, 1.4, back ? '#1d1e19' : '#2a2b24');
    if (!HIT && !CHAR) { g.fillStyle = '#111210'; g.fillRect(-2.2, -.6, 6.8, .8); }
    g.restore();
  }
}
function drawSoldier(g, u) {
  const id = u.id, d = u.def, P = SPAL[id] || SPAL.rifle, dead = u.dead ? Math.min(1, u.dead * 2.2) : 0, de = dead * dead * (3 - 2 * dead);
  const walking = u.walking && !dead, firing = !!u.tgt && !walking && !dead, kn = dead ? 0 : (u.kneel || 0);
  const ph = u.anim * 10.5 * (d.sp / 50), bob = walking ? -Math.abs(Math.cos(ph)) * 1.3 : 0;
  const sd = u.sd == null ? .37 : u.sd, skin = SKINS[Math.floor(sd * 4) % 4], beard = (sd * 7) % 1 > .6, specs = (sd * 13) % 1 > .55;
  const helm = hexMul(P.helm, .88 + ((sd * 17) % 1) * .26);
  const fs = dead && (u.blown ? u.blowDir < 0 : (sd * 5) % 1 < .3) ? -1 : 1; // −1 — падает лицом вниз
  // поза: стоя / шаг → на колене → навзничь
  const hipY = lerp(lerp(-17 + bob, -9.6, kn), -3.2, de), feet = [];
  for (const back of [1, 0]) {
    let fx, fy;
    if (walking) { const p = ph + (back ? Math.PI : 0); fx = Math.sin(p) * 5.6; fy = -Math.max(0, Math.cos(p)) * 3.4; }
    else if (firing) { fx = back ? -4.2 : 4.6; fy = 0; }
    else { fx = back ? -1.6 : 2.6; fy = 0; }
    fx = lerp(lerp(fx, back ? -7.4 : 8.6, kn), (back ? 14.6 : 16.4) * fs, de); fy = lerp(lerp(fy, back ? -1.6 : 0, kn), back ? -1 : 0, de);
    feet.push([fx, fy, back]);
  }
  legsIK(g, hipY, feet, P, kn, de, fs);
  g.save();
  const lean = (walking ? .08 + Math.sin(ph * 2) * .015 : firing ? -.02 : 0) - (id === 'rpg' ? 0 : u.rec * .05) + kn * .05 - de * 1.5 * fs;
  g.translate(0, hipY); g.rotate(lean);
  if (!dead && !walking) g.scale(1, 1 + Math.sin(u.anim * 2.3) * .014); // дыхание
  g.translate(0, 17);
  // рюкзак и снаряжение за спиной
  boxV(g, -10, -30.6, 6, 12.8, 2, P.pack);
  if (id === 'medic') { g.fillStyle = C('#c83030'); g.fillRect(-8, -26.4, 2, 5.4); g.fillRect(-9.7, -24.7, 5.4, 2); }
  else { g.fillStyle = C('rgba(0,0,0,.25)'); g.fillRect(-10, -22.4, 6, 1.3); boxV(g, -9.6, -33.4, 4.6, 3, 1.2, hexMul(P.pack, 1.1), true); }
  if (id === 'eng') { boxV(g, -12, -23.6, 5, 6.2, 1, '#8a4026'); ln(g, [-11, -33, -9, -25], 1.2, C('#9aa0a4')); circ(g, -11.2, -33.4, 1.3, C('#9aa0a4')); } // ящик с инструментом и ключ
  if (id === 'rifle') ln(g, [-8.6, -33, -10 - Math.sin(u.anim * 3) * .8 - (walking ? 1.5 : 0), -44], .6, C('#1e1f1a')); // антенна рации
  // корпус
  polyV(g, [-4.6, -17.6, -5.4, -28.8, -3.6, -31.4, 3.4, -31.4, 5.2, -29, 4.4, -17.6], P.uni);
  camoFill(g, camoPat(g, P));
  boxV(g, -5, -29.8, 10.4, 10.6, 2, P.vest);
  for (let i = 0; i < 3; i++) boxV(g, -4 + i * 3.1, -22.6, 2.7, 3.7, .6, hexMul(P.vest, .8), true);
  ln(g, [-3.2, -29.8, -2.4, -31.4], 1.2, C(hexMul(P.vest, .8)));
  g.fillStyle = C('#22241c'); g.fillRect(-4.8, -18.8, 9.4, 1.7);
  boxV(g, -6.2, -19.6, 3, 3.8, .6, hexMul(P.vest, .9), true);
  rr(g, -4.6, -30.2, 2.6, 2.8, .5, C('#34402a')); if (!HIT && !CHAR) { g.fillStyle = '#c8a830'; g.fillRect(-4.3, -28.9, 2, .55); g.fillStyle = '#7a1e1e'; g.fillRect(-4.3, -28.2, 2, .45); } // шеврон
  if (id === 'medic') { boxV(g, 2.4, -19.4, 4, 3.6, .8, '#e4e0d2', true); g.fillStyle = C('#c83030'); g.fillRect(3.9, -18.8, 1, 2.4); g.fillRect(3.2, -18.1, 2.4, 1); }
  shine(g, -2, -27.6, 1.6, 3, .14);
  // голова: следит за целью, в покое осматривается
  const look = dead ? 0 : clamp(u.aim, -1, .5) * .35 + (!firing && !walking ? Math.sin(u.anim * .7) * .12 : 0);
  g.save(); g.translate(1, -31); g.rotate(look); g.translate(-1, 31);
  boxV(g, -.2, -33.2, 2.8, 2.8, .8, hexMul(skin, .82), true);
  circV(g, 1, -35.3, 3.5, skin);
  poly(g, [4.1, -36, 5.4, -34.6, 4.2, -34.1], C(hexMul(skin, .9)));
  ell(g, 3.2, -32.7, 1.5, .95, C(hexMul(skin, .88)));
  ell(g, -.1, -35, .75, 1.1, C(hexMul(skin, .78)));
  if (beard && !HIT && !CHAR) { g.fillStyle = 'rgba(52,36,24,.55)'; g.beginPath(); g.moveTo(1, -33.8); g.lineTo(4.7, -33.6); g.lineTo(4.2, -31.8); g.lineTo(1.4, -31.5); g.fill(); }
  if (!dead) { circ(g, 3.4, -35.8, .48, C('#16140f')); ln(g, [2.6, -36.8, 4.2, -36.9], .45, C('#3a2a1c')); }
  else ln(g, [2.7, -35.8, 4, -35.8], .45, C('#3a2a1c'));
  if (specs && id !== 'shield') { rr(g, 2.2, -36.5, 3.2, 1.4, .6, C('rgba(18,22,26,.9)')); shine(g, 3.6, -36.1, .8, .3, .5); }
  if (id === 'shield') { // штурмовой шлем с забралом
    g.beginPath(); g.moveTo(-3.2, -33.6); g.quadraticCurveTo(-3.8, -41, 1.6, -41); g.quadraticCurveTo(6.4, -40.8, 5.8, -35.6); g.lineTo(-2.4, -33); g.closePath(); g.fillStyle = RG(g, P.helm, 0, -38, 6.5); g.fill(); ol(g);
    rr(g, 3.2, -38, 3.4, 6.2, 1.4, HIT ? '#fff' : CHAR ? '#222' : 'rgba(40,56,66,.86)'); shine(g, 4.4, -36.6, .7, 1.6, .4);
  } else {
    g.beginPath(); g.moveTo(-3, -34.2); g.quadraticCurveTo(-3.4, -40.4, 1.6, -40.5); g.quadraticCurveTo(5.7, -40.3, 5.3, -36.3); g.lineTo(4.6, -36); g.lineTo(-2.4, -33.6); g.closePath();
    g.fillStyle = RG(g, helm, 0, -38, 6.5); g.fill(); ol(g);
    ln(g, [-2.8, -36.6, 4.9, -37.4], .8, C(hexMul(helm, .7)));
    if (id !== 'sniper') { circV(g, -.3, -35.2, 1.7, '#2a2c2e', true); if (id === 'rifle' || id === 'eng') ln(g, [-.3, -34, 1.6, -32.4, 3.8, -32.6], .45, C('#1e2022')); } // гарнитура
    ln(g, [-.4, -34.4, 2.8, -31.8], .5, C('#1e1f1a'));
    shine(g, .4, -39.2, 1.8, .9, .3);
    if (id === 'medic') { circ(g, .6, -38.3, 1.5, C('#e8e4d8')); g.fillStyle = C('#c83030'); g.fillRect(.25, -39.4, .7, 2.2); g.fillRect(-.5, -38.65, 2.2, .7); }
    else if (id === 'sniper') for (let i = 0; i < 6; i++) ln(g, [-3 + i * 1.6, -39.6 + Math.abs(i - 2.5) * .3, -4 + i * 1.9 + Math.sin(u.anim * 2.5 + i) * .7, -35.4 + (i % 2) * 1.4], 1, C(i % 2 ? '#5c6c36' : '#4a5a2c'));
    else if (id === 'eng') { boxV(g, 3.4, -39.4, 2.2, 1.8, .6, '#2a2c2e', true); if (!HIT && !CHAR) { circ(g, 5.4, -38.5, .7, '#fff4c0'); if (QUAL) glow(g, 6, -38.5, 5, '#fff0b0', .5); } }
    else { rr(g, -1.6, -38.2, 4.8, 1.7, .8, C('#26282a')); if (!HIT && !CHAR) { circ(g, .2, -37.4, .55, '#7ab8c8'); circ(g, 2.2, -37.4, .55, '#7ab8c8'); } }
  }
  g.restore();
  if (id === 'sniper') for (let i = 0; i < 5; i++) ln(g, [-4 + i * 2, -31, -5 + i * 2.2 + Math.sin(u.anim * 2.6 + i) * .8, -25 + (i % 2) * 2], 1.1, C(i % 2 ? '#5c6c36' : '#4a5a2c'));
  if (dead) { // руки безвольно раскинуты
    limb(g, [0, -28.4, -3.6, -23.6, -2, -18.6], 3, hexMul(P.uni, .7));
    limb(g, [.6, -28, 4.6, -24.4, 8, -26], 3.3, hexMul(P.uni, .9)); glove(g, 8, -26);
    g.restore(); return;
  }
  const W = WPN[id], reload = id === 'rpg' ? clamp((u.cd - d.rate * .45) / (d.rate * .3), 0, 1) : 0;
  const rl = u.rl > 0 && W.s ? 1 - u.rl / 1.4 : -1; // смена магазина: отстегнуть, достать новый из подсумка, вставить
  const a = u.aim - u.rec * .1 + reload * .55 + (rl >= 0 ? Math.sin(rl * Math.PI) * .45 : 0) + (walking ? Math.sin(ph) * .045 : Math.sin(u.anim * 1.3) * .012);
  let sh = W.s, magIn = false;
  if (rl >= 0) {
    const mw = [6.4, 4.2], po = [1.4, 10.4];
    if (rl < .2) sh = [lerp(W.s[0], mw[0], rl / .2), lerp(W.s[1], mw[1], rl / .2)];
    else if (rl < .45) sh = [lerp(mw[0], po[0], (rl - .2) / .25), lerp(mw[1], po[1], (rl - .2) / .25)];
    else if (rl < .72) { sh = [lerp(po[0], mw[0], (rl - .45) / .27), lerp(po[1], mw[1] + 1.5, (rl - .45) / .27)]; magIn = true; }
    else if (rl < .85) sh = [mw[0], mw[1] + (rl < .78 ? 1.4 : 0)];
    else sh = [lerp(mw[0], W.s[0], (rl - .85) / .15), lerp(mw[1], W.s[1], (rl - .85) / .15)];
  }
  // дальняя рука держит щит (штурмовик) — рисуется до оружия
  if (id === 'shield') { const [ex, ey] = ik(1.2, -28.6, 10.6, -22, 6.2, 6.4, 1); limb(g, [1.2, -28.6, ex, ey, 10.6, -22], 3, hexMul(P.uni, .68)); }
  g.save(); g.translate(0, -28); g.rotate(a); g.translate(-u.rec * 2.2, 0);
  if (sh) { const [ex, ey] = ik(1.2, -.6, sh[0], sh[1], 6.2, 6.4, 1); limb(g, [1.2, -.6, ex, ey, sh[0], sh[1]], 3, hexMul(P.uni, .68)); if (magIn) { g.save(); g.translate(sh[0], sh[1]); g.rotate(.3); boxV(g, -1, -2.6, 2.4, 5, .5, id === 'mg' ? '#4c5434' : '#6a4224', true); g.restore(); } glove(g, sh[0], sh[1], 1); }
  if (id === 'rifle') gunAK(g); else if (id === 'medic' || id === 'eng') gunAK(g, 1); else if (id === 'mg') gunPKM(g, u);
  else if (id === 'rpg') gunRPG(g, u, d); else if (id === 'sniper') gunSVD(g); else gunSaiga(g);
  const [ex2, ey2] = ik(-.6, .2, W.g[0], W.g[1], 5.6, 5.5, 1);
  limb(g, [-.6, .2, ex2, ey2, W.g[0], W.g[1]], 3.4, hexMul(P.uni, .92)); glove(g, W.g[0], W.g[1]);
  if (u.flash > 0) mflash(g, d.mz[0] / (d.sc || 1) - d.piv[0] / (d.sc || 1) + u.rec * 2.2, d.mz[1] / (d.sc || 1) - d.piv[1] / (d.sc || 1), id === 'mg' || id === 'sniper' ? 1.1 : id === 'shield' ? 1.4 : id === 'rpg' ? 1.3 : .9);
  g.restore();
  if (id === 'shield') {
    g.save(); g.translate(13.4, -20); g.rotate(clamp(u.aim, -.6, .4) * .3 - (u.lunge > 0 ? .35 : 0)); g.translate(u.lunge > 0 ? 4 : 0, 0);
    boxV(g, -3.4, -18, 6.8, 35, 2.6, '#2c3136');
    g.fillStyle = C('rgba(255,255,255,.07)'); g.fillRect(-2.6, -16.5, 1.4, 31);
    rr(g, -2.2, -14.6, 4.4, 6, 1, HIT ? '#fff' : CHAR ? '#222' : 'rgba(120,180,210,.7)'); shine(g, -1, -13, .8, 1.8, .4);
    g.fillStyle = C('#d8b832'); g.fillRect(-3.4, 3.4, 6.8, 2.2); g.fillStyle = C('#1e2022'); g.fillRect(-3.4, 5.6, 6.8, .8);
    for (const y of [-16, 14]) circ(g, 2.2, y, .5, C('#8a8e90'));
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
// колесо: шина, диск, ступица с болтами — вращается при движении
function wheel(g, x, y, r, roll, rim = '#4e5638') {
  circV(g, x, y, r, '#202120');
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .8; g.beginPath(); g.arc(x, y, r * .82, 0, 6.28); g.stroke(); }
  circ(g, x, y, r * .56, LG(g, rim, x - r * .5, y - r * .5, x + r * .3, y + r * .5));
  circ(g, x, y, r * .2, C('#24261e'));
  if (!HIT && !CHAR) { g.fillStyle = '#7a7e6a'; for (let i = 0; i < 5; i++) { const a = roll + i * 1.2566; g.fillRect(x + Math.cos(a) * r * .38 - .45, y + Math.sin(a) * r * .38 - .45, .9, .9); } }
}
// опорный каток танка со спицами
function roadWheel(g, x, y, r, roll) {
  circV(g, x, y, r, '#2a2b25');
  circ(g, x, y, r * .78, LG(g, '#4a5234', x - r, y - r, x + r * .4, y + r));
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(20,22,16,.65)'; g.lineWidth = .9; g.beginPath(); for (let i = 0; i < 3; i++) { const a = roll + i * 1.047; g.moveTo(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7); g.lineTo(x - Math.cos(a) * r * .7, y - Math.sin(a) * r * .7); } g.stroke(); }
  circ(g, x, y, r * .25, C('#2e3226'));
}
// гусеничный ход: обвод гусеницы, траки, катки, ведущее колесо и ленивец
function tracks(g, X, L, n, r) {
  g.beginPath(); g.moveTo(-L + 8, 0); g.lineTo(L - 7, 0); g.quadraticCurveTo(L + .5, -.5, L + 1, -8); g.quadraticCurveTo(L + .5, -15, L - 6, -15.4); g.lineTo(-L + 6, -15.4); g.quadraticCurveTo(-L - 1, -14.5, -L - 1, -8); g.quadraticCurveTo(-L - .5, -.5, -L + 8, 0); g.closePath();
  g.fillStyle = LG(g, '#2c2d27', 0, -15, 0, 0, 1.3, .55); g.fill(); ol(g);
  if (!HIT && !CHAR) { const o = ((X % 4.4) + 4.4) % 4.4; g.fillStyle = '#44453c'; for (let x = -L + 8 + 4.4 - o; x < L - 7; x += 4.4) g.fillRect(x, -1.7, 2.3, 1.7); for (let x = -L + 6 + o; x < L - 6; x += 4.4) g.fillRect(x, -15.4, 2.3, 1.4); }
  const roll = X / r, step = (2 * L - 26) / (n - 1);
  for (let i = 0; i < n; i++) roadWheel(g, -L + 13 + i * step, -6.6, r, roll);
  circV(g, -L + 4.4, -8.2, 4.8, '#34362e'); circV(g, L - 3.8, -8.4, 4.2, '#3a3c32');
  if (!HIT && !CHAR) { g.fillStyle = '#22231e'; for (let i = 0; i < 8; i++) { const a = roll * 1.15 + i * .785; g.fillRect(-L + 4.4 + Math.cos(a) * 4.6 - .8, -8.2 + Math.sin(a) * 4.6 - .8, 1.6, 1.6); } }
  for (const x of [-L * .45, 0, L * .45]) circ(g, x, -13.2, 1.4, C('#3c3e34'));
}
function drawTank(g, u) {
  const t9 = u.id === 't90', camo = t9 ? '#585e3a' : '#4f5838', mv = u.walking && !u.dead, X = u.x, bob = mv ? Math.sin(u.anim * 14) * .45 : 0;
  g.translate(-u.rec * 2, 0);
  tracks(g, X, 44, 6, 5.5);
  g.save(); g.translate(0, bob); g.translate(-44, -12); g.rotate(-u.rec * .028); g.translate(44, 12);
  // бортовые экраны с резиновыми фартуками
  polyV(g, [-45, -20.5, 44, -20.5, 42.6, -12.2, -43.6, -12.2], hexMul(camo, .82));
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; g.beginPath(); for (let i = 1; i < 7; i++) { g.moveTo(-45 + i * 12.6, -20.5); g.lineTo(-45 + i * 12.6, -12.2); } g.stroke();
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(-44, -20.3, 87, 1); }
  for (let i = 0; i < (t9 ? 6 : 3); i++) boxV(g, (t9 ? 1 : 22) + i * 7, -19.6, 6, 6.6, .8, hexMul(camo, .95), true); // динамическая защита
  // верхний корпус: наклонный лоб, моторное отделение, бочки
  polyV(g, [-44, -20, -42.6, -26, 24, -26.8, 46, -20.4], camo); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 5; i++) g.fillRect(-38 + i * 3.2, -25.6, 1.6, 3.6); }
  for (const x of [-44.5, -38.5]) { ellV(g, x + 3, -28.6, 3, 3.4, '#4a4e38', 0, true); }
  if (!HIT && !CHAR) { ell(g, -18, -23.2, 9, 2.4, '#3c4429'); ell(g, 10, -23, 7, 2, '#646b40'); circ(g, 42.2, -22.2, 1.2, '#e8e0b0'); glow(g, 42.4, -22.2, 4, '#fff0c0', .25); }
  // башня: литая, с блоками динамической защиты
  g.beginPath(); g.moveTo(-22, -26.4); g.bezierCurveTo(-23, -34, -16, -38.6, -2, -39.2); g.bezierCurveTo(12, -39.4, 22, -35, 23.4, -26.6); g.closePath();
  g.fillStyle = RG(g, hexMul(camo, 1.12), -4, -32, 26, 1.55, .55); g.fill(); ol(g); texOver(g, metalPat(g), .5);
  for (let i = 0; i < (t9 ? 4 : 3); i++) polyV(g, [9 + i * 4.4, -37.4 + i * 1.6, 13 + i * 4.4, -36.6 + i * 1.8, 14.4 + i * 4.6, -29 + i * .6, 10.2 + i * 4.4, -29.4 + i * .6], hexMul(camo, .92), true);
  boxV(g, -27, -34, 8, 7.4, 1.2, '#3e4430'); // ящик ЗИП на корме башни
  if (t9) { // решётка от гранат на корме, «Штора» с красными прожекторами
    if (!HIT && !CHAR) { g.strokeStyle = 'rgba(30,32,24,.85)'; g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(-31 + i * 1.6, -36); g.lineTo(-31 + i * 1.6, -26.6); } g.moveTo(-31.4, -35.6); g.lineTo(-22, -35.6); g.stroke(); }
    boxV(g, 15, -36.4, 4.4, 3.2, .8, '#2a2e22', true); if (!HIT && !CHAR) { circ(g, 18.6, -34.8, 1.1, '#ff3a30'); if (QUAL) glow(g, 19, -34.8, 5, '#ff3020', .6); }
    if (!HIT && !CHAR) { ell(g, -8, -33, 5, 1.6, '#3a4028'); ell(g, 30, -22.6, 5, 1.6, '#3a4028'); ell(g, -30, -23, 6, 1.8, '#6c7044'); }
  }
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-27, -30.4); g.lineTo(-19, -30.4); g.stroke(); }
  for (let i = 0; i < 4; i++) metal(g, -3 + i * 2.6, -38.4 - i * .3, 1.8, 3.4, '#2a2e22'); // гранатомёты дымовых гранат
  shine(g, -6, -36, 9, 1.4, .18);
  // командирская башенка и прицел
  boxV(g, -12, -42.6, 9, 3.8, 1.4, '#2e3423'); boxV(g, 1, -41.4, 5.4, 3, 1, '#2a2e22', true);
  if (!HIT && !CHAR) circ(g, 6, -40, .9, '#80c0d8');
  if (u.def.w2) { boxV(g, -10, -47, 7.4, 4.4, 1, '#2c3024'); metal(g, -3, -46.4, 10, 1.6, '#1a1a1a'); }
  ln(g, [-16, -38, -23 + Math.sin(u.anim * 3) * 1.6 - (mv ? 2.4 : 0) + u.rec * 3, -64], .9, C('#1e1f1a')); // антенна
  // пушка с термокожухом и эжектором
  g.save(); g.translate(4, -31); g.rotate(u.aim);
  const R = -u.rec * 7;
  g.fillStyle = LG(g, '#3e452b', 0, -1.6, 0, 2.8, 1.7, .55); g.fillRect(16 + R, -1.6, 44, 4.3);
  boxV(g, 30 + R, -2.6, 8, 6.3, 2.4, '#3a4128', true);
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.3)'; for (const x of [24, 44, 52]) g.fillRect(x + R, -1.6, 1, 4.3); }
  boxV(g, 58 + R, -2.4, 6, 5.9, 1, '#2a2f20');
  boxV(g, 9, -3.6, 9.6, 8, 2.2, hexMul(camo, .88));
  if (u.flash > 0 && !u.dead) mflash(g, 64 + R, .7, 2.2);
  g.restore(); g.restore();
}
function drawAPC(g, u) {
  const c = '#57623f', mv = u.walking && !u.dead, bob = mv ? Math.sin(u.anim * 16) * .55 : 0, roll = u.x / 7;
  [-25, -9.5, 9.5, 25].forEach((wx, i) => wheel(g, wx, -7 + (mv ? Math.sin(u.anim * 17 + i * 1.7) * .7 : 0), 7.2, roll, '#4a5236'));
  g.save(); g.translate(0, bob); g.rotate(mv ? -.012 : 0);
  // корпус-«лодка»
  polyV(g, [-37, -9.5, -38, -22, -31, -30.6, 19, -30.6, 37.5, -20.6, 37.5, -9.5], c); texOver(g, metalPat(g), .5);
  for (const wx of [-25, -9.5, 9.5, 25]) { g.beginPath(); g.arc(wx, -8, 9, Math.PI, 0); g.fillStyle = C(hexMul(c, .62)); g.fill(); }
  poly(g, [19, -30.6, 37.5, -20.6, 31, -20.6, 15.6, -28.6], LG(g, hexMul(c, 1.18), 16, -31, 30, -20));
  boxV(g, -37, -14, 74.5, 4.6, 1, hexMul(c, .7));
  if (!HIT && !CHAR) { ell(g, -15, -22, 8, 2.4, '#3e4629'); ell(g, 8, -24, 6, 2, '#6c7648'); }
  // боковая дверь, смотровые приборы, фары
  boxV(g, -4.4, -26, 8.8, 11.6, 1.2, hexMul(c, .92), true);
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .7; g.strokeRect(-4.4, -26, 8.8, 11.6); g.fillStyle = '#22261a'; g.fillRect(-1.4, -21.6, 2.8, 1); for (let i = 0; i < 4; i++) g.fillRect(-28 + i * 10, -29.8, 3, 1.2); }
  poly(g, [21.4, -29.4, 27.4, -26.2, 25.2, -24.4, 20, -27.6], C('#24302c')); if (!HIT && !CHAR) shine(g, 22.8, -27.6, 1.6, .5, .4);
  if (!HIT && !CHAR) { circ(g, 35.4, -21.8, 1.1, '#e8e0b0'); glow(g, 35.6, -21.8, 3.5, '#fff0c0', .25); }
  if (u.def.troops) boxV(g, -38.4, -21, 3.6, 9, 1, '#3a4228');
  shine(g, -8, -29.6, 14, 1.1, .16);
  // башня с 30-мм пушкой и спаренным пулемётом
  g.beginPath(); g.moveTo(-7, -30.6); g.lineTo(-5.4, -37.6); g.quadraticCurveTo(5, -40, 14.6, -37.4); g.lineTo(17, -30.6); g.closePath(); g.fillStyle = RG(g, hexMul(c, 1.12), 4, -35, 13); g.fill(); ol(g);
  for (let i = 0; i < 3; i++) metal(g, -4 + i * 2.4, -39.8, 1.6, 2.8, '#2a2e22');
  boxV(g, 7, -41.6, 5, 2.6, .8, '#2a2e22', true); if (!HIT && !CHAR) circ(g, 11.2, -40.4, .8, '#80c0d8');
  ln(g, [-4.6, -37.4, -11 - (mv ? 3 : 0) + Math.sin(u.anim * 3) * 1.2, -58], .9, C('#1e1f1a'));
  g.save(); g.translate(8, -34); g.rotate(u.aim);
  const R = -u.rec * 3;
  metal(g, 6 + R, -.2, 31, 2.6, '#2a2e22'); boxV(g, 34 + R, -1, 5.4, 4.4, .8, '#1e221a', true);
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.35)'; for (const x of [14, 20, 26]) g.fillRect(x + R, -.2, .8, 2.6); }
  metal(g, 6, 2.8, 12, 1.2, '#1a1c18'); boxV(g, 2, -2.8, 8, 7, 1.6, hexMul(c, .9), true);
  if (u.flash > 0 && !u.dead) mflash(g, 40 + R, 1.2, 1);
  g.restore(); g.restore();
}
function drawMLRS(g, u) {
  const c = '#5c6442', mv = u.walking && !u.dead, bob = mv ? Math.sin(u.anim * 15) * .5 : 0, roll = (u.x + (u.turn || 0) * 40) / 7.2, n = u.def.salvo || 6;
  [[-28, 0], [-14.4, 1], [27.6, 2]].forEach(([wx, i]) => wheel(g, wx, -7.2 + (mv ? Math.sin(u.anim * 15 + i * 2) * .6 : 0), 7.2, roll, '#505838'));
  g.save(); g.translate(0, bob + u.rec * 1.2);
  boxV(g, -41, -18.6, 82, 6.4, 1.6, '#2a2c26');
  for (const wx of [-28, -14.4, 27.6]) { g.beginPath(); g.arc(wx, -10, 9.2, Math.PI, 0); g.fillStyle = C('#22241e'); g.fill(); }
  // кабина «Урала» с длинным капотом
  polyV(g, [30, -14, 30, -25.6, 43.6, -24.4, 45.6, -16, 45.6, -13], hexMul(c, .96));
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 5; i++) g.fillRect(43.4, -23 + i * 1.8, 2, .9); circ(g, 44.4, -15.4, 1.1, '#e8e0b0'); }
  polyV(g, [15, -14, 15, -37, 25.6, -37.6, 31, -26.4, 31, -14], c); texOver(g, metalPat(g), .5);
  poly(g, [18, -35.4, 24.6, -35.8, 29, -27.2, 18, -27.2], HIT ? '#fff' : CHAR ? '#222' : LG(g, '#7aa0b0', 18, -35, 26, -27, 1.4, .65)); shine(g, 21.4, -33, 2, 1, .35);
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .7; g.strokeRect(16, -26, 13, 10.4); g.fillStyle = '#1e201a'; g.fillRect(26.4, -21.4, 2, .9); }
  ln(g, [30.4, -33, 33.4, -33.6, 33.4, -29], .8, C('#1e1f1a'));
  boxV(g, -41, -23.4, 55, 5, 1, hexMul(c, .78));
  // пакет из 40 направляющих: ось подъёма у кабины, дульные срезы на корме — при стрельбе корма поднимается
  const e = u.aim + u.rec * .04, ce = Math.cos(e), se = Math.sin(e);
  limb(g, [-12, -19, 6 - 22 * ce - 7.6 * se, -24 - 22 * se + 7.6 * ce], 2.6, '#3c4032');
  metal(g, 3.6, -26, 4.8, 5, '#2e3226');
  g.save(); g.translate(6, -24); g.rotate(e);
  boxV(g, -46, -8, 50, 15.6, 2, hexMul(c, .92)); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; g.beginPath(); for (let i = 1; i < 4; i++) { g.moveTo(-46, -8 + i * 3.9); g.lineTo(4, -8 + i * 3.9); } for (const x of [-30, -12]) { g.moveTo(x, -8); g.lineTo(x, 7.6); } g.stroke(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(-45, -7.6, 48, 1); }
  boxV(g, -49.4, -8.8, 3.6, 17.2, .8, hexMul(c, .7), true);
  const loaded = u.cd < u.def.rate * .55;
  for (let i = 0; i < 4; i++) { const y = -5.9 + i * 3.9; circ(g, -49.4, y, 1.5, C('#141512')); if (loaded) polyV(g, [-49.4, y - 1.2, -53.6, y, -49.4, y + 1.2], '#8a7a50', true); }
  if (n > 6 && !HIT && !CHAR) { g.fillStyle = '#d8b832'; g.fillRect(-2, -7, 4, 1.6); }
  g.restore(); g.restore();
}
function drawHeli(g, u) {
  g.rotate((u.walking ? .12 : 0) + (u.tgt ? .08 : 0) + u.rec * .05 + Math.sin(u.anim * 1.4) * .02);
  const c = '#4e583a';
  // хвостовая балка, киль, хвостовой винт
  poly(g, [-12, -5.6, -56, -2.6, -56, 1.6, -12, 4.8], LG(g, hexMul(c, .9), -56, -5, -56, 5)); ol(g);
  polyV(g, [-50, -1.4, -59, -17, -54, -17, -45, -1.4], c);
  polyV(g, [-36, 1, -40, 7, -36, 7, -32, 1], hexMul(c, .8), true);
  ell(g, -55.6, -7.6, 1.8, 10, HIT ? '#fff' : 'rgba(40,40,40,.25)');
  for (let i = 0; i < 3; i++) { const a = time * 55 + i * 2.09; ln(g, [-55.6, -7.6, -55.6 + Math.cos(a) * 1.2, -7.6 + Math.sin(a) * 9.5], 1.2, C('rgba(30,30,30,.7)')); }
  // фюзеляж
  g.beginPath(); g.moveTo(-14, -6); g.quadraticCurveTo(-10, -12, 4, -11.6); g.lineTo(16, -9); g.quadraticCurveTo(29, -4, 29, 3); g.quadraticCurveTo(26, 9, 14, 9.4); g.lineTo(-10, 8.6); g.quadraticCurveTo(-16, 6, -14, -6); g.closePath();
  g.fillStyle = RG(g, c, 4, -2, 24, 1.5, .55); g.fill(); ol(g); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { ell(g, -2, 5, 16, 3.6, hexMul(c, .74)); ell(g, -4, -3, 5, 2, '#3a4229'); ell(g, 8, 2, 4, 1.6, '#606a44'); }
  // ступенчатые кабины: оператор впереди-ниже, лётчик выше
  for (const [x, y, rx, ry] of [[19.6, -2.4, 7, 5.4], [8, -8.6, 7.2, 4.6]]) {
    g.beginPath(); g.ellipse(x, y, rx, ry, -.2, -Math.PI * .95, .3); g.fillStyle = HIT ? '#fff' : CHAR ? '#222' : LG(g, '#7ab0c8', x - rx, y - ry, x + rx * .4, y + ry, 1.5, .6); g.fill(); ol(g);
    shine(g, x - 1, y - ry * .55, 2.4, 1, .45);
  }
  // воздухозаборники и выхлоп
  boxV(g, -10, -15, 16, 4.4, 2, hexMul(c, .86)); circ(g, 6, -12.8, 1.5, C('#1e1f1a'));
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-12.4, -12.4, 3, 2.4); }
  // крылья с блоками НУР и ПТУР
  polyV(g, [-6, 3, 12, 3, 9, 5.4, -4, 5.4], hexMul(c, .84));
  boxV(g, -4, 5.4, 12, 4.8, 2.2, '#30342a'); if (!HIT && !CHAR) { g.fillStyle = '#1a1b16'; g.fillRect(7.4, 6.2, 1.2, 3.2); }
  if (u.def.salvo > 1) boxV(g, -3, 10.4, 10, 3.6, 1.6, '#30342a');
  metal(g, -6, 2.4, 3, 6, '#2a2c26');
  // пушечная установка под носом
  g.save(); g.translate(22, 7.6); g.rotate(u.tgt ? .25 : 0); circV(g, 0, 0, 2.4, '#2a2c26', true); metal(g, 0, -.7, 7, 1.6, '#1e1f1c'); g.restore();
  // несущий винт: размытый диск + лопасти
  boxV(g, -3, -17.6, 6, 3.4, 1, '#2c2e28'); metal(g, -1, -20, 2, 3, '#26282a');
  ell(g, 0, -19.6, 50, 1.6, HIT ? '#fff' : 'rgba(200,200,200,.13)');
  for (let i = 0; i < 5; i++) { const a = time * 22 + i * 1.2566, k = Math.cos(a); if (Math.sin(a) < -.2) continue; ln(g, [0, -19.6, k * 50, -19.6 + Math.sin(a) * 1.6], 1.4, C('rgba(30,30,30,.55)')); }
  if (u.flash > 0 && !u.dead) glow(g, 18, 8, 12, '#ffb050', .9);
  const bl = Math.sin(time * 6) > 0; circ(g, -55, 1, 1.3, bl ? '#ff3030' : '#401010');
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
  boxV(g, -12, -48.5, 24, 26.5, 5, '#5f654e'); texOver(g, metalPat(g), .5);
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
  boxV(g, -22, -78, 40, 32, 6, c); texOver(g, metalPat(g), .5); boxV(g, -18, -74, 30, 10, 3, hexMul(c, 1.15));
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
  ellV(g, -8, -9, 10, 6.5, body); texOver(g, alienPat(g), .45);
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
  if (u.walking) { g.translate(0, -18); g.rotate(.1); g.translate(0, 18); } // бежит, подавшись вперёд
  const tw = Math.sin(u.anim * (u.walking ? 9 : 2.6)) * (u.walking ? 3 : 1.6); // хвост
  if (!HIT && !CHAR) ln(g, [-4, -22, -10, -21 + tw * .4, -16, -18 + tw, -20, -14 + tw * 1.4], 4.4 * slim, OLC);
  ln(g, [-4, -22, -10, -21 + tw * .4, -16, -18 + tw, -20, -14 + tw * 1.4], 3 * slim, C(P[1]));
  ln(g, [-16, -18 + tw, -20, -14 + tw * 1.4, -22, -11 + tw * 1.6], 1.6 * slim, C(P[4]));
  g.save(); g.translate(1, -25); g.rotate(.42 + (slim < 1 ? .2 : 0) + (u.walking ? Math.sin(a * 2) * .04 : 0));
  ellV(g, 0, 0, 7 * slim, 12, P[2]); texOver(g, alienPat(g), .45); ell(g, -2, -2, 4 * slim, 8, RG(g, P[3], -2, -2, 8));
  for (let i = 0; i < 3; i++) polyV(g, [-6, -6 + i * 5, -12, -9 + i * 5, -6, -2 + i * 5], P[4], true);
  g.restore();
  g.save(); g.translate(8, -34); g.rotate(-.12 + (u.walking ? Math.sin(a) * .05 : 0));
  const jaw = u.rec > 0 ? u.rec * .5 : Math.max(0, Math.sin(u.anim * 1.7)) * .12; // пасть
  g.save(); g.translate(1, 2); g.rotate(jaw); polyV(g, [0, -1, 10, .2, 9, 2.6, 0, 2.2], P[6], true); if (jaw > .1 && !HIT && !CHAR) for (let i = 0; i < 3; i++) poly(g, [3 + i * 2.4, -.6, 4 + i * 2.4, -2.2, 5 + i * 2.4, -.6], '#e8e0cc'); g.restore();
  ellV(g, 2, 0, 8.5, 4.4 * slim, P[5]); polyV(g, [-4, -2, -14, -7, -3, 1.5], P[6], true);
  shine(g, 1, -2, 3, 1, .25);
  eye(g, 6.5, -1, 1.4, P[7]); if (jaw > .1 && !HIT && !CHAR) glow(g, 9, 2.6, 5, '#80ff40', jaw);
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
  ellV(g, 2, -13, 11.5, 9, '#40304c'); texOver(g, alienPat(g), .45);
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
  ellV(g, 0, -38, 21, 24, body); texOver(g, alienPat(g), .45);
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
    const kx = hx + 12 + s * 8, ky = -150 - lift * .5, col = dk ? '#1a0c22' : '#2c1436';
    limb(g, [hx, -110 + bob, kx, ky], dk ? 9 : 11, col);
    limb(g, [kx, ky, (kx + fx) / 2 + 4, ky * .45 - lift * .5, fx, -lift], dk ? 7 : 9, col);
    for (let k = 1; k < 4; k++) { const t = k / 4, px = kx + (fx - kx) * t + 3, py = ky + (-lift - ky) * t; polyV(g, [px - 5, py - 4, px + 6, py - 6, px + 5, py + 4, px - 4, py + 5], dk ? '#24102c' : '#3a1a48', true); }
    circV(g, kx, ky, 6.5, '#3c1e4a'); if (!HIT && !CHAR && !dk) glow(g, kx, ky, 12, '#ff40ff', .35 + .25 * P);
    polyV(g, [fx - 9, -lift, fx + 11, -lift, fx + 1, -14 - lift], '#160818', true);
  }
  g.translate(0, bob);
  ellV(g, 0, -112, 60, 30, '#30183a'); texOver(g, alienPat(g), .45);
  ell(g, -6, -122, 48, 16, RG(g, '#44225a', -6, -122, 48));
  if (!u.phase) for (let i = 0; i < 6; i++) polyV(g, [-40 + i * 14, -132, -34 + i * 14, -152 - (i % 2) * 8, -28 + i * 14, -132], '#180a1c', true);
  else if (!HIT && !CHAR) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,90,230,${.45 + .35 * P})`; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(-36 + i * 16, -134); g.lineTo(-30 + i * 16, -124); g.lineTo(-34 + i * 16, -116); } g.stroke(); g.restore(); }
  if (u.over && !HIT && !CHAR) glow(g, 0, -112, 90, '#ff3060', .22 + .22 * P);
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
  ellV(g, 0, -24, 33, 18, '#3e2642'); texOver(g, alienPat(g), .45);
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
  if (!HIT && !CHAR) glow(g, -52, -70, 60, '#a0ff50', .25 + .2 * P + (u.phase ? .2 : 0));
  if (u.over && !HIT && !CHAR) glow(g, 10, -80, 90, '#ff3048', .2 + .2 * P);
  ellV(g, 8, -74, 30, 24, '#4c225a'); texOver(g, alienPat(g), .45); ell(g, 4, -82, 22, 10, RG(g, '#622c72', 4, -82, 22));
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
  g.fillStyle = RG(g, '#4c2456', -4, -24, 40, 1.6, .45); g.fill(); ol(g, 1); texOver(g, alienPat(g), .45);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0, -16, 12 + i * 7, 22 + i * 4, 0, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = C('#2a1230'); g.lineWidth = 2; g.stroke(); }
  for (const [x, y, r] of [[-14, -18, 7], [10, -26, 8], [18, -8, 6], [-4, -36, 6]]) { ell(g, x, y, r * (1 + sp * .25), r * 1.1 * (1 + sp * .25), HIT ? '#fff' : CHAR ? '#222' : RG(g, '#86e848', x, y, r, 1.6, .6)); ol(g, .6); if (!HIT && !CHAR) glow(g, x, y, r * 2.2, '#a0ff50', .25 + .25 * P); }
  ell(g, -20, -8, 7, 10, C('#140818')); if (!HIT && !CHAR) glow(g, -20, -8, 10, '#90ff50', .3 + .3 * sp);
  for (let i = 0; i < 5; i++) polyV(g, [-24 + i * 12, -40 + Math.abs(i - 2) * 6, -20 + i * 12, -56 + Math.abs(i - 2) * 8, -16 + i * 12, -40 + Math.abs(i - 2) * 6], '#1c0a20', true);
}

// FPV-дрон с гранатой от РПГ: пикирует носом вниз на цель
function drawFPV(g, u) {
  const dive = clamp(((u.alt0 || u.alt) - u.alt) / 60, 0, .75);
  g.translate(0, Math.sin(u.anim * 9) * .8); g.rotate(.1 + dive);
  metal(g, -9, -1.2, 18, 2, '#2a2c30');
  for (const x of [-8, 8]) { metal(g, x - 1.2, -3.4, 2.4, 2.4, '#3a3c40'); ell(g, x, -3.8, 6.5 * Math.abs(Math.sin(time * 70 + x)) + 1.5, .9, HIT ? '#fff' : 'rgba(210,215,220,.6)'); }
  boxV(g, -4.4, -4.6, 8, 3.4, 1, '#c8a030');
  boxV(g, 3, -1.6, 3, 2.8, .8, '#1e2024', true); if (!HIT && !CHAR) circ(g, 6, -.3, .6, '#80d0ff');
  metal(g, -6.4, .9, 6.6, 1.6, '#4a4a3a');
  polyV(g, [0, .3, 1.4, -.9, 5, -.9, 7.8, 1.7, 5, 4.4, 1.4, 4.4, 0, 3.2], '#5e6440');
  ln(g, [-6, 1.4, -9, 3], .6, C('#c02020'));
  const bl = Math.sin(time * 9 + u.x) > 0; circ(g, -9, -.3, .8, bl ? '#ff3030' : '#401010');
}
// ЗПРК «Тунгуска»: спаренные пушки, ракеты, вращающийся радар
function drawZSU(g, u) {
  const c = '#5a6440', mv = u.walking && !u.dead, bob = mv ? Math.sin(u.anim * 14) * .4 : 0;
  g.translate(-u.rec * .8, 0);
  tracks(g, u.x, 40, 6, 5.2);
  g.save(); g.translate(0, bob);
  polyV(g, [-41, -19.5, 40, -19.5, 38.6, -12, -40, -12], hexMul(c, .8));
  polyV(g, [-40, -19.4, -39, -26, 26, -26.6, 41, -19.4], c); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 4; i++) g.fillRect(-36 + i * 3.2, -25.4, 1.6, 3.4); ell(g, 10, -22.6, 7, 1.8, '#6c7648'); }
  g.beginPath(); g.moveTo(-25, -26.2); g.lineTo(-23, -39); g.quadraticCurveTo(-4, -42, 12, -39.4); g.lineTo(18, -31.6); g.lineTo(17, -26.2); g.closePath();
  g.fillStyle = RG(g, hexMul(c, 1.1), -4, -34, 24, 1.5, .55); g.fill(); ol(g); texOver(g, metalPat(g), .5);
  shine(g, -8, -38.2, 9, 1.3, .16);
  // РЛС обнаружения на корме башни вращается
  metal(g, -17.2, -47, 2, 8.4, '#2a2e22');
  const rw = Math.abs(Math.cos(time * 2.2)) * 9 + 1.2;
  ell(g, -16.2, -49.6, rw, 3.8, LG(g, '#6e7654', -16 - rw, -53, -16 + rw, -46, 1.4, .6)); ol(g, .6);
  if (!HIT && !CHAR && rw > 4) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .6; g.beginPath(); g.moveTo(-16.2 - rw * .7, -49.6); g.lineTo(-16.2 + rw * .7, -49.6); g.stroke(); }
  // РЛС сопровождения смотрит на цель
  g.save(); g.translate(13, -35); g.rotate(u.aim * .6); circV(g, 3.6, 0, 4.4, '#4e5638'); circ(g, 4.6, 0, 2.6, C('#3a4029')); g.restore();
  // пушки и ракетные контейнеры на цапфе
  g.save(); g.translate(4, -36); g.rotate(u.aim);
  boxV(g, -12, -8.6, 24, 4, 1, '#4c5438'); boxV(g, -12, -4.4, 24, 3.6, 1, '#454c32');
  if (!HIT && !CHAR) { const ready = (u.cd2 || 0) > .5 || !u.tgt; for (const y of [-6.6, -2.6]) circ(g, 12, y, 1.3, ready ? '#b8a870' : '#141512'); }
  const R = -u.rec * 3;
  metal(g, 6 + R, .4, 30, 1.5, '#1e2024'); metal(g, 6 + R, 2.6, 28, 1.5, '#1a1c1e');
  metal(g, 34 + R, .1, 3, 2.1, '#141518'); metal(g, 32 + R, 2.3, 3, 2.1, '#141518');
  boxV(g, -2, -.6, 10, 6, 1, hexMul(c, .9), true);
  if (u.flash > 0 && !u.dead) mflash(g, 37 + R, 1.5, 1.1);
  g.restore(); g.restore();
}
// САУ «Мста-С»: большая башня, длинный ствол 152 мм с дульным тормозом
function drawMsta(g, u) {
  const c = '#55603c', mv = u.walking && !u.dead, bob = mv ? Math.sin(u.anim * 13) * .45 : 0;
  g.translate(-u.rec * 2.4, 0);
  tracks(g, u.x, 46, 6, 5.5);
  g.save(); g.translate(0, bob); g.translate(-46, -12); g.rotate(-u.rec * .035); g.translate(46, 12);
  polyV(g, [-47, -20.5, 46, -20.5, 44.6, -12.2, -45.6, -12.2], hexMul(c, .82));
  if (!HIT && !CHAR) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; g.beginPath(); for (let i = 1; i < 7; i++) { g.moveTo(-47 + i * 13.2, -20.5); g.lineTo(-47 + i * 13.2, -12.2); } g.stroke(); }
  polyV(g, [-46, -20, -45, -26, 30, -26.8, 47, -20.4], c); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { circ(g, 43, -22.2, 1.1, '#e8e0b0'); ell(g, 18, -23.4, 7, 1.8, '#3c4429'); }
  // башня
  g.beginPath(); g.moveTo(-39, -26.4); g.lineTo(-38, -46); g.lineTo(4, -47.6); g.lineTo(18, -41); g.lineTo(18.6, -26.4); g.closePath();
  g.fillStyle = LG(g, hexMul(c, 1.08), -39, -48, -20, -26, 1.35, .6); g.fill(); ol(g); texOver(g, metalPat(g), .5);
  if (!HIT && !CHAR) { ell(g, -22, -38, 8, 2.4, '#3c4429'); ell(g, 2, -32, 6, 2, '#6a7446'); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .7; g.strokeRect(-30, -42, 9, 12); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(-37, -46.4, 40, 1.1); }
  boxV(g, -42, -40, 4, 12, 1, hexMul(c, .8), true); // транспортёр боеприпасов
  for (let i = 0; i < 4; i++) metal(g, 6 + i * 2.6, -49.6 + i * .5, 1.8, 3.4, '#2a2e22');
  boxV(g, -20, -51, 8, 3.8, 1.4, '#2e3423'); metal(g, -13, -50.4, 8, 1.4, '#1a1a1a');
  ln(g, [-34, -46, -40 + Math.sin(u.anim * 3) * 1.4 - (mv ? 2 : 0) + u.rec * 3, -68], .9, C('#1e1f1a'));
  g.save(); g.translate(8, -35); g.rotate(u.aim);
  const R = -u.rec * 9;
  g.fillStyle = LG(g, '#3e452b', 0, -2, 0, 2.4, 1.7, .55); g.fillRect(10 + R, -2, 58, 4.2);
  boxV(g, 32 + R, -3.1, 10, 6.4, 2.8, '#3a4128', true);
  boxV(g, 66 + R, -3.4, 8.6, 6.8, 1.2, '#2a2f20');
  if (!HIT && !CHAR) { g.fillStyle = '#141510'; for (const x of [68, 71]) g.fillRect(x + R, -3.4, 1.2, 6.8); }
  boxV(g, 4, -4.8, 11, 9.4, 2.2, hexMul(c, .88));
  if (u.flash > 0 && !u.dead) mflash(g, 75 + R, 0, 2.6);
  g.restore(); g.restore();
}
// копатель: под землёй — бегущий холм, на поверхности — бронированный крот с когтями-бурами
function drawBurrower(g, u) {
  if (u.dig) {
    const s = Math.sin(u.anim * 20);
    g.beginPath(); g.ellipse(0, 0, 18, 7 + s, 0, Math.PI, 0); g.fillStyle = LG(g, '#6a5640', -18, -8, -18, 0, 1.25, .6); g.fill(); ol(g);
    for (let i = 0; i < 4; i++) circ(g, -12 + i * 7 + s, -3 - (i % 2) * 2, 2, C('#54432f'));
    if (s > .2) polyV(g, [12, -5, 19, -10, 15, -3], '#d8d0c0', true);
    return;
  }
  const a = u.walking ? u.anim * 11 : 0, bob = u.walking ? Math.sin(a * 2) * .7 : 0;
  for (const far of [1, 0]) for (let i = 0; i < 2; i++) { const ph = a + i * 2.4 + far * Math.PI, lift = Math.max(0, Math.sin(ph)) * 2.6; limb(g, [-8 + i * 12, -8 + bob, -6 + i * 12 + Math.cos(ph) * 3, -3 - lift * .5, -5 + i * 12 + Math.cos(ph) * 4, -lift * .4], 3.4, far ? '#2e1c24' : '#4a2c34'); }
  g.translate(0, bob);
  ellV(g, -2, -12, 16, 10.5, '#5a3a3e'); texOver(g, alienPat(g), .45);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-12 + i * 6.5, -16, 6.5, 6, 0, Math.PI * 1.05, Math.PI * 1.95); g.fillStyle = C(i % 2 ? '#3a2228' : '#42282e'); g.fill(); ol(g, .6); }
  shine(g, -6, -19, 5, 1.4, .2);
  ellV(g, 13, -9, 7, 6, '#6a4448');
  eye(g, 16, -12, 1, '#ffb040'); eye(g, 14, -13, .8, '#ffb040');
  const sw = u.rec > 0 ? -u.rec * 1.1 : Math.sin(u.anim * 3) * .15, spin = u.walking || u.rec > 0 ? Math.sin(u.anim * 30) * .3 : 0;
  g.save(); g.translate(16, -6); g.rotate(sw);
  limb(g, [0, 0, 6, 2], 3.2, '#4a2c34');
  g.save(); g.translate(6, 2); g.rotate(spin); polyV(g, [0, -3, 9, 0, 0, 3], '#ddd4c2'); polyV(g, [0, 1, 7, 5, -1, 4], '#c4baa6'); g.restore();
  g.restore();
}
// десантный корабль: живой транспорт с воинами в светящемся трюме
function drawDropship(g, u) {
  const P = .5 + .5 * Math.sin(u.anim * 3), f = Math.sin(u.anim * 16);
  g.translate(0, Math.sin(u.anim * 2) * 2); g.rotate(u.flip ? -.05 : .04);
  if (!HIT && !CHAR) glow(g, -36, 1, 14, '#90ff60', .45 + .3 * P);
  polyV(g, [-30, -2, -45, -11, -39, 1], '#2c1e3a', true); polyV(g, [-30, 3, -42, 12, -34, 6], '#24182e', true);
  poly(g, [-12, -4, 8, -4, 3, -6 - f * 11, -18, -5 - f * 9], HIT ? '#fff' : CHAR ? '#222' : 'rgba(120,80,170,.65)'); ol(g, .6);
  ellV(g, 0, 0, 34, 10, '#3c2a52');
  ell(g, -2, 6.6, 22, 6.4, HIT ? '#fff' : CHAR ? '#222' : RG(g, '#6aa040', -2, 6.6, 22, 1.5, .55)); ol(g, .6);
  if (!u.dropped && !HIT && !CHAR) { for (let i = 0; i < 4; i++) { const x = -13 + i * 7.5; ell(g, x, 7.6, 2.4, 3.4, 'rgba(30,14,40,.75)'); circ(g, x + 1.4, 3.8, 1.6, 'rgba(30,14,40,.75)'); } if (QUAL) glow(g, -2, 7, 24, '#a0ff50', .2 + .2 * P); }
  for (let i = 0; i < 4; i++) polyV(g, [-22 + i * 11, -8, -16 + i * 11, -13.5, -10 + i * 11, -8], '#28183a', true);
  shine(g, -6, -6, 10, 1.6, .2);
  poly(g, [-4, -5, 12, -5, 8, -7 - f * 9, -10, -6 - f * 7], HIT ? '#fff' : CHAR ? '#222' : 'rgba(150,110,200,.75)'); ol(g, .6);
  ellV(g, 30, -1, 8, 6, '#4a3462'); eye(g, 35, -2.4, 1.6, '#80ff60'); eye(g, 32.6, -3.6, 1, '#80ff60');
}
// глушитель: на трёх ногах, над головой — излучатель, от которого расходятся волны помех
function drawJammer(g, u) {
  const a = u.walking ? u.anim * 6 : 0, P = .5 + .5 * Math.sin(u.anim * 5);
  for (let i = 0; i < 3; i++) { const s = Math.sin(a + i * 2.1), lift = u.walking ? Math.max(0, Math.cos(a + i * 2.1)) * 2.4 : 0; limb(g, [-3 + i * 3, -14, -8 + i * 7 + s * 2, -7, -9 + i * 8 + s * 3, -lift], 2, i === 1 ? '#2a1e36' : '#3a2a4a'); }
  g.translate(0, u.walking ? Math.sin(a * 2) * .6 : 0);
  ellV(g, 0, -21, 8.4, 11, '#3a2a48'); texOver(g, alienPat(g), .45); ell(g, -1.4, -23, 4, 7, RG(g, '#4c3a60', -1.4, -23, 7));
  shine(g, -2.4, -27, 2, 3, .2);
  eye(g, 5, -24, 1.2, '#ff80f0');
  limb(g, [1, -31, 3, -38], 2, '#2a1e36');
  ellV(g, 3.6, -40.6, 7.4, 3, '#5a3a78', -.3);
  if (!HIT && !CHAR && !u.dead) {
    glow(g, 3.6, -40.6, 8, '#ff60e0', .4 + .4 * P);
    g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { const r = (u.anim * 34 + k * 15) % 45; g.strokeStyle = `rgba(255,110,230,${.55 * (1 - r / 45)})`; g.beginPath(); g.arc(3.6, -40.6, r + 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  }
}

const DRAW = {rifle: drawSoldier, rpg: drawSoldier, mg: drawSoldier, medic: drawSoldier, sniper: drawSoldier, shield: drawSoldier, drone: drawDrone, exo: drawExo, tank: drawTank,
  apc: drawAPC, mlrs: drawMLRS, heli: drawHeli, mech: drawMech,
  crawler: drawCrawler, warrior: drawWarrior, spitter: drawSpitter, flyer: drawFlyer, weaver: drawWeaver, brute: drawBrute, titan: drawTitan,
  stalker: drawWarrior, bomber: drawBomber, shielder: drawShielder, carrier: drawCarrier, queen: drawQueen, nest: drawNest,
  eng: drawSoldier, fpv: drawFPV, zsu: drawZSU, msta: drawMsta, t90: drawTank, burrower: drawBurrower, dropship: drawDropship, jammer: drawJammer};
