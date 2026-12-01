/* 3D-концерт «Маэстро»: зал, рояль, пианист, публика, свет и камера-режиссёр. Нужен THREE (lib/three.js). */
(() => {
'use strict';
const T3 = window.THREE, V3 = T3.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const S = { ready: false };
let composer = null, bloom = null;
let renderer, scene, camera, overlayGlow, keys = [], keyMat = [], pianist, piano, venue, aud, rims = [], key, beam, dust, parts, curtain = null, flowers = [], quality = 'high';
const BLK = [1, 3, 6, 8, 10], isBlack = m => BLK.includes(m % 12), WW = .0235;
const KX = {}; { let wi = 0; for (let m = 21; m <= 108; m++) { if (isBlack(m)) KX[m] = (wi - 26) * WW; else { KX[m] = (wi - 26) * WW + WW / 2; wi++; } } }
S.keyX = m => KX[clamp(Math.round(m), 21, 108)];
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; };
const std = (color, o = {}) => new T3.MeshStandardMaterial(Object.assign({ color, roughness: .6, metalness: 0 }, o));
function mesh(geo, mat, parent, pos, shadow = true) { const m = new T3.Mesh(geo, mat); if (pos) m.position.set(...pos); if (shadow) { m.castShadow = true; m.receiveShadow = true; } if (parent) parent.add(m); return m; }
const UP = new V3(0, 1, 0), tmpA = new V3(), tmpB = new V3(), tmpC = new V3();
function placeLimb(m, a, b) { tmpA.subVectors(b, a); const L = tmpA.length(); m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, tmpA.normalize()); m.scale.set(1, L / m.userData.len, 1); }
function limb(r, len, mat, parent) { const m = mesh(new T3.CapsuleGeometry(r, len, 6, 12), mat, parent); m.userData.len = len + 2 * r; return m; }

/* ---------- Рояль ---------- */
const PIANO_MATS = [
  { body: 0x3c2414, rough: .38, coat: .5 },
  { body: 0x1a1210, rough: .22, coat: .9 },
  { body: 0x060608, rough: .1, coat: 1 },
];
function pianoShape() {
  const s = new T3.Shape(); s.moveTo(-.72, .16); s.lineTo(.72, .16); s.lineTo(.72, .62); s.bezierCurveTo(.72, 1.0, .15, 1.05, .12, 1.55); s.bezierCurveTo(.1, 2.0, -.1, 2.25, -.42, 2.25); s.bezierCurveTo(-.62, 2.25, -.72, 2.12, -.72, 1.95); s.lineTo(-.72, .16); return s;
}
function buildPiano(tier) {
  const g = new T3.Group(), M = PIANO_MATS[tier];
  const lac = new T3.MeshPhysicalMaterial({ color: M.body, roughness: M.rough, metalness: .05, clearcoat: M.coat, clearcoatRoughness: .06, envMapIntensity: 1.1 });
  const body = new T3.ExtrudeGeometry(pianoShape(), { depth: .3, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 40 });
  body.rotateX(-Math.PI / 2); mesh(body, lac, g, [0, .5, 0]);
  const board = new T3.ShapeGeometry(pianoShape(), 40); board.rotateX(-Math.PI / 2); board.scale(.95, 1, .97);
  const sb = tex(512, 768, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9a85a'); gr.addColorStop(1, '#b07a34'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(205,160,70,.9)'; x.beginPath(); x.ellipse(w * .45, h * .55, w * .42, h * .42, 0, 0, 7); x.fill(); for (let i = 0; i < 120; i++) { x.strokeStyle = i % 3 ? 'rgba(230,230,235,.65)' : 'rgba(180,120,60,.7)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(20 + i * 4, 30); x.lineTo(60 + i * 3.2, h - 40); x.stroke(); } });
  mesh(board, std(0xffffff, { map: sb, roughness: .45, metalness: .2 }), g, [0, .78, 0], false).receiveShadow = true;
  const lidG = new T3.Group(); lidG.position.set(-.73, .815, 0); g.add(lidG);
  const lid = new T3.ExtrudeGeometry(pianoShape(), { depth: .018, bevelEnabled: false, curveSegments: 40 }); lid.rotateX(-Math.PI / 2); lid.translate(.73, 0, 0);
  mesh(lid, lac, lidG); lidG.rotation.z = .6; g.userData.lid = lidG;
  const stick = mesh(new T3.CylinderGeometry(.008, .008, .75, 8), std(0x111111), g); stick.position.set(.45, 1.1, -.95); stick.rotation.z = -.45;
  mesh(new T3.BoxGeometry(1.34, .06, .2), lac, g, [0, .66, -.07]);
  for (const sx of [-.66, .66]) mesh(new T3.BoxGeometry(.05, .1, .2), lac, g, [sx, .72, -.06]);
  const fb = mesh(new T3.BoxGeometry(1.26, .07, .02), lac, g, [0, .79, -.165]);
  const nameT = tex(512, 48, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9b05a'; x.font = 'italic 600 34px "Cormorant Garamond",Georgia,serif'; x.textAlign = 'center'; x.fillText('М А Э С Т Р О', w / 2, 36); });
  const np = mesh(new T3.PlaneGeometry(.3, .028), new T3.MeshBasicMaterial({ map: nameT, transparent: true }), g, [0, .795, -.154], false); void fb; void np;
  const stand = mesh(new T3.BoxGeometry(.6, .26, .015), lac, g, [0, .96, -.33]); stand.rotation.x = -.25;
  const sheet = mesh(new T3.PlaneGeometry(.4, .22), std(0xfbf6e8, { map: tex(256, 140, (x, w, h) => { x.fillStyle = '#fbf6e8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#555'; x.lineWidth = 1; for (let s = 0; s < 4; s++) for (let l = 0; l < 5; l++) { const y = 14 + s * 32 + l * 4; x.beginPath(); x.moveTo(8, y); x.lineTo(w - 8, y); x.stroke(); } x.fillStyle = '#333'; for (let i = 0; i < 40; i++) { x.beginPath(); x.ellipse(20 + Math.random() * (w - 40), 14 + Math.floor(Math.random() * 4) * 32 + Math.random() * 16, 2.6, 2, -.3, 0, 7); x.fill(); } }) }), g, [0, .965, -.322], false); sheet.rotation.x = -.25;
  const legMat = lac;
  for (const [x, z] of [[-.62, -.3], [.62, -.3], [-.35, -1.95]]) { mesh(new T3.CylinderGeometry(.05, .035, .5, 16), legMat, g, [x, .25, z]); mesh(new T3.SphereGeometry(.03, 10, 8), std(0xc9a24a, { metalness: .8, roughness: .3 }), g, [x, .02, z]); }
  const brass = std(0xd4ad54, { metalness: .9, roughness: .25 });
  mesh(new T3.BoxGeometry(.2, .03, .1), lac, g, [0, .1, -.2]); for (const x of [-.05, 0, .05]) { const p = mesh(new T3.BoxGeometry(.025, .012, .08), brass, g, [x, .08, -.12]); if (x > 0) g.userData.pedal = p; }
  mesh(new T3.CylinderGeometry(.012, .012, .42, 8), lac, g, [-.04, .3, -.24]); mesh(new T3.CylinderGeometry(.012, .012, .42, 8), lac, g, [.04, .3, -.24]);
  // клавиши
  keys = []; keyMat = [];
  const wGeo = new T3.BoxGeometry(WW * .93, .022, .15), bGeo = new T3.BoxGeometry(.0135, .024, .095);
  for (let m = 21; m <= 108; m++) {
    const pv = new T3.Group(); pv.position.set(KX[m], isBlack(m) ? .742 : .72, -.15); g.add(pv);
    const mat = isBlack(m) ? new T3.MeshPhysicalMaterial({ color: 0x050507, roughness: .35, clearcoat: .5, envMapIntensity: .3, emissive: 0x000000 }) : new T3.MeshStandardMaterial({ color: 0xfbf7ec, roughness: .32, emissive: 0x000000 });
    const k = new T3.Mesh(isBlack(m) ? bGeo : wGeo, mat); k.position.z = isBlack(m) ? .0475 : .075; k.castShadow = false; k.receiveShadow = true; pv.add(k);
    keys[m] = pv; keyMat[m] = mat;
  }
  return g;
}
function buildBench() { const g = new T3.Group(), m = new T3.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: .2, clearcoat: .8 }); mesh(new T3.BoxGeometry(.62, .06, .34), std(0x1a1414, { roughness: .9 }), g, [0, .5, .56]); mesh(new T3.BoxGeometry(.6, .05, .32), m, g, [0, .45, .56]); for (const x of [-.27, .27]) for (const z of [.43, .69]) mesh(new T3.BoxGeometry(.04, .44, .04), m, g, [x, .22, z]); return g; }

/* ---------- Пианист ---------- */
const CHARS = {
  maestro: { name: 'Маэстро', skin: 0xf0c9a0, coat: 0x14151c, hair: 0xe6e2da, tie: 0xb01e34, kind: 'maestro' },
  diva: { name: 'Пианистка', skin: 0xf2cfae, coat: 0x6a1630, hair: 0x2a1a14, tie: 0xffffff, kind: 'diva' },
  jazz: { name: 'Джазмен', skin: 0x8e5a39, coat: 0x5a1e28, hair: 0x111111, tie: 0xe8c26a, kind: 'jazz' },
};
function buildPianist(id) {
  const C = CHARS[id] || CHARS.maestro, P = { root: new T3.Group(), C };
  const skin = std(C.skin, { roughness: .55 }), coat = std(C.coat, { roughness: .55 }), shirt = std(0xfbfaf5, { roughness: .5 }), dark = std(0x0c0c10, { roughness: .4 }), hairM = std(C.hair, { roughness: .8 });
  P.root.position.set(0, 0, 0);
  P.hips = new T3.Group(); P.root.add(P.hips);
  P.torso = new T3.Group(); P.hips.add(P.torso);
  const tor = mesh(new T3.CapsuleGeometry(.16, .3, 6, 16), C.kind === 'diva' ? std(C.coat, { roughness: .35, metalness: .1 }) : coat, P.torso, [0, .3, 0]); tor.scale.set(1.08, 1, .78);
  if (C.kind !== 'diva') {
    const sf = mesh(new T3.PlaneGeometry(.13, .26), shirt, P.torso, [0, .36, -.128], false); sf.rotation.x = .1;
    if (C.kind === 'maestro') for (const s of [-1, 1]) { const l = mesh(new T3.BoxGeometry(.06, .24, .01), std(0x23242e, { roughness: .25, metalness: .3 }), P.torso, [s * .07, .36, -.13], false); l.rotation.z = s * .25; }
    if (C.kind === 'jazz') { const v = mesh(new T3.CapsuleGeometry(.165, .2, 6, 16), std(0x6a2230, { roughness: .6 }), P.torso, [0, .25, .005]); v.scale.set(1.09, 1, .8); }
    const tie = mesh(new T3.BoxGeometry(.08, .03, .02), std(C.tie, { roughness: .4 }), P.torso, [0, .53, -.12]); tie.userData = {};
    if (C.kind === 'maestro') for (const s of [-1, 1]) { const tl = mesh(new T3.BoxGeometry(.11, .42, .03), coat, P.torso, [s * .08, -.05, .13]); tl.rotation.x = .35; }
  } else {
    const skirt = mesh(new T3.CylinderGeometry(.17, .3, .5, 24, 1, true), std(C.coat, { roughness: .35, metalness: .1, side: T3.DoubleSide }), P.hips, [0, -.2, -.14]); skirt.rotation.x = -.45; P.skirt = skirt; const lap = mesh(new T3.CapsuleGeometry(.16, .26, 6, 12), std(C.coat, { roughness: .35, metalness: .1 }), P.hips, [0, -.02, -.2]); lap.rotation.x = Math.PI / 2; lap.scale.set(1.25, 1, .55);
    const neck = new T3.TorusGeometry(.07, .008, 6, 24); const nl = mesh(neck, std(0xffffff, { roughness: .2, metalness: .3 }), P.torso, [0, .55, -.02], false); nl.rotation.x = 1.4;
  }
  mesh(new T3.CylinderGeometry(.045, .05, .1, 12), skin, P.torso, [0, .56, 0]);
  P.head = new T3.Group(); P.head.position.set(0, .7, -.01); P.torso.add(P.head);
  const hd = mesh(new T3.SphereGeometry(.105, 24, 18), skin, P.head); hd.scale.set(.95, 1.05, 1);
  for (const s of [-1, 1]) mesh(new T3.SphereGeometry(.022, 10, 8), skin, P.head, [s * .1, 0, .005]);
  mesh(new T3.SphereGeometry(.02, 10, 8), skin, P.head, [0, -.01, -.105]).scale.set(.8, 1, 1.2);
  P.eyes = []; P.brows = [];
  for (const s of [-1, 1]) {
    const e = mesh(new T3.SphereGeometry(.013, 10, 8), std(0x1a120c, { roughness: .2 }), P.head, [s * .036, .022, -.094], false); P.eyes.push(e);
    const b = mesh(new T3.BoxGeometry(.04, .008, .01), hairM, P.head, [s * .036, .052, -.096], false); P.brows.push(b);
  }
  P.mouth = mesh(new T3.TorusGeometry(.025, .005, 6, 16, Math.PI), std(0x7a2a20), P.head, [0, -.045, -.096], false); P.mouth.rotation.z = Math.PI;
  P.hair = new T3.Group(); P.head.add(P.hair);
  if (C.kind === 'maestro') { for (const [x, y, z, r] of [[-.09, .04, .02, .06], [.09, .04, .02, .06], [-.06, .09, .0, .065], [.06, .09, .0, .065], [0, .11, .02, .07], [-.1, -.01, .05, .05], [.1, -.01, .05, .05], [0, .07, .07, .07], [-.05, .02, .09, .055], [.05, .02, .09, .055]]) mesh(new T3.SphereGeometry(r, 12, 10), hairM, P.hair, [x, y, z]); for (const s of [-1, 1]) { const m = mesh(new T3.BoxGeometry(.03, .007, .008), hairM, P.head, [s * .016, -.03, -.1], false); m.rotation.z = s * .3; } }
  else if (C.kind === 'diva') { const cap = mesh(new T3.SphereGeometry(.114, 20, 14, 0, Math.PI * 2, 0, Math.PI * .5), hairM, P.hair, [0, .012, .012]); cap.rotation.x = .55; mesh(new T3.SphereGeometry(.06, 14, 10), hairM, P.hair, [0, .07, .1]); const tail = mesh(new T3.CapsuleGeometry(.035, .18, 6, 10), hairM, P.hair, [0, -.06, .11]); tail.rotation.x = .35; P.tail = tail; for (const s of [-1, 1]) mesh(new T3.SphereGeometry(.012, 8, 6), std(0xffffff, { metalness: .5, roughness: .2 }), P.head, [s * .105, -.03, 0], false); }
  else { mesh(new T3.CylinderGeometry(.085, .1, .09, 20), std(0x222226, { roughness: .7 }), P.hair, [0, .1, .01]); mesh(new T3.CylinderGeometry(.16, .16, .01, 24), std(0x222226, { roughness: .7 }), P.hair, [0, .06, .01]); mesh(new T3.CylinderGeometry(.087, .087, .02, 20), std(0xe8c26a), P.hair, [0, .075, .01]); for (const s of [-1, 1]) { const gl = mesh(new T3.CylinderGeometry(.026, .026, .008, 16), std(0x101014, { roughness: .1, metalness: .5 }), P.head, [s * .036, .02, -.098], false); gl.rotation.x = Math.PI / 2; } }
  const sleeve = C.kind === 'diva' ? skin : coat, fore = C.kind === 'jazz' ? skin : sleeve;
  P.arm = {}; P.leg = {};
  for (const s of ['L', 'R']) {
    P.arm[s] = { up: limb(.045, .22, sleeve, P.root), lo: limb(.038, .2, fore, P.root), hand: new T3.Group(), fingers: [] };
    if (C.kind !== 'diva') { const cuff = mesh(new T3.CylinderGeometry(.038, .038, .03, 12), shirt, P.arm[s].hand, [0, .02, .03], false); cuff.rotation.x = Math.PI / 2; P.arm[s].cuff = cuff; }
    P.root.add(P.arm[s].hand); const palm = mesh(new T3.SphereGeometry(.058, 14, 10), skin, P.arm[s].hand); palm.scale.set(.95, .34, 1); palm.position.set(0, 0, -.02);
    const sign = s === 'R' ? -1 : 1;
    for (let f = 0; f < 5; f++) { const pv = new T3.Group(), thumb = f === 0, x = thumb ? sign * .042 : sign * (.026 - (f - 1) * .017); pv.position.set(x, -.004, thumb ? -.01 : -.06); P.arm[s].hand.add(pv); const fl = thumb ? .03 : (f === 2 ? .05 : f === 4 ? .035 : .045), fm = mesh(new T3.CapsuleGeometry(.0085, fl, 4, 8), skin, pv); fm.rotation.x = Math.PI / 2; fm.position.z = -fl / 2 - .006; if (thumb) pv.rotation.y = sign * -.6; P.arm[s].fingers.push({ pv, x, thumb, bend: .3 }); }
    P.leg[s] = { th: limb(.065, .3, C.kind === 'diva' ? std(C.coat) : dark, P.root), sh: limb(.05, .35, C.kind === 'diva' ? skin : dark, P.root), foot: mesh(new T3.BoxGeometry(.08, .05, .2), std(0x050507, { roughness: .2, metalness: .3 }), P.root) };
    if (C.kind === 'diva') P.leg[s].th.visible = false;
  }
  P.state = { sit: 1, walk: 0, face: 0, bow: 0, hx: { L: -.18, R: .18 }, hy: { L: 0, R: 0 }, nod: 0 };
  return P;
}
/* Расставляет суставы: сидит/стоит, кланяется, тянется руками к клавишам. hands: {L:{x, keys:[x...], press}, R:...} */
function posePianist(P, t, dt, ctl) {
  const st = P.state, sit = st.sit, walk = st.walk;
  P.hips.position.set(ctl.lean * .25, lerp(.95, .58, sit), lerp(.62, .52, sit));
  P.torso.rotation.set(-lerp(.02, .14 + .12 * ctl.climax, sit) - st.bow * 1.1, 0, -ctl.lean * .35 + Math.sin(t * 1.6) * .02 * (1 + 2 * ctl.int) * sit);
  P.head.rotation.set(-st.nod * .18 + Math.sin(t * 1.1) * .03 + ctl.look * .1, Math.sin(t * .7) * .06 * sit + ctl.lean * .4, Math.sin(t * 1.3) * .04 * ctl.int);
  for (let i = 0; i < 2; i++) { P.eyes[i].scale.y = ctl.eyesClosed ? .18 : 1; P.brows[i].rotation.z = (i ? -1 : 1) * (ctl.joy * .15 - ctl.sad * .25); P.brows[i].position.y = .052 + ctl.int * .006; }
  P.mouth.scale.set(1 + ctl.joy * .4, ctl.sad > .3 ? -.6 : 1 + ctl.joy * .5, 1);
  if (P.C.kind === 'maestro') P.hair.children.forEach((h, i) => { h.position.y += Math.sin(t * 9 + i) * .0007 * ctl.int; });
  if (P.tail) P.tail.rotation.z = Math.sin(t * 2.3) * .12 * (.4 + ctl.int);
  P.root.updateMatrixWorld(true);
  // ноги
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? -.1 : .1, hip = new V3(sx + ctl.lean * .25, P.hips.position.y - .02, P.hips.position.z);
    const sw = Math.sin(walk * 6.28 + (s === 'L' ? 0 : Math.PI)) * .3 * (1 - sit);
    const kneeStand = new V3(hip.x, hip.y - .45, hip.z - sw * .45), kneeSit = new V3(sx * 1.2, .53, .12);
    const knee = kneeStand.lerp(kneeSit, sit);
    const ped = s === 'R' ? ctl.pedal : 0;
    const footStand = new V3(knee.x, .04 + Math.max(0, sw) * .08, knee.z + sw * .1), footSit = new V3(sx * 1.3, .05 + ped * .015, .1 - ped * .16);
    const foot = footStand.lerp(footSit, sit);
    placeLimb(P.leg[s].th, hip, knee); placeLimb(P.leg[s].sh, knee, foot); P.leg[s].foot.position.set(foot.x, .03 + (ped ? .015 : 0), foot.z - .06); P.leg[s].foot.rotation.x = -ped * .15;
  }
  // руки
  const tw = new V3(), sh = new V3(), el = new V3();
  for (const s of ['L', 'R']) {
    const A = P.arm[s], H = ctl.hands[s], sign = s === 'L' ? -1 : 1;
    sh.set(sign * .2, .52, -.01); P.torso.localToWorld(sh); P.root.worldToLocal(sh);
    if (sit > .5 && H) { st.hx[s] = lerp(st.hx[s], H.x, 1 - Math.exp(-dt * 15)); st.hy[s] = lerp(st.hy[s], H.press ? -.012 : (H.idle ? .03 : 0), 1 - Math.exp(-dt * 20)); tw.set(st.hx[s], .79 + st.hy[s], .07); }
    else { tw.set(sign * .26, P.hips.position.y + .05 - st.bow * .1, P.hips.position.z - .05 - st.bow * .2); }
    const d = tw.distanceTo(sh); let L1 = .26, L2 = .25; if (d > (L1 + L2) * .98) { const k = d / (L1 + L2) / .98; L1 *= k; L2 *= k; }
    const dir = tmpB.subVectors(tw, sh).normalize(), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pole = tmpC.set(sign * .8, -.6, .4); pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    el.copy(sh).addScaledVector(dir, a).addScaledVector(pole, h);
    placeLimb(A.up, sh, el); placeLimb(A.lo, el, tw);
    A.hand.position.copy(tw); A.hand.rotation.set(sit > .5 ? -.25 : -1.2, 0, 0);
    for (const f of A.fingers) {
      let bend = sit > .5 ? .35 : .9, yaw = 0;
      if (H && sit > .5 && H.keys.length) { const hx = st.hx[s]; let best = null, bd = 1; for (const kx of H.keys) { const dd = Math.abs(hx + f.x - kx); if (dd < bd) { bd = dd; best = kx; } } if (best !== null && bd < .02) { bend = .85; yaw = clamp((best - (hx + f.x)) * 8, -.25, .25); } }
      f.bend = lerp(f.bend, bend, 1 - Math.exp(-dt * 25)); f.pv.rotation.x = -f.bend; if (!f.thumb) f.pv.rotation.y = yaw;
    }
  }
}

/* ---------- Залы ---------- */
const VENUES = [
  { name: 'Гостиная', stage: false, aud: 7, wall: '#5a3f45', kind: 'room' },
  { name: 'Кафе «Ноктюрн»', stage: false, aud: 16, wall: '#4a2a1e', kind: 'cafe' },
  { name: 'Филармония', stage: true, aud: 90, curtain: 0x8e1f2c, wall: 0x1a1730, kind: 'hall' },
  { name: 'Концертный зал «Аврора»', stage: true, aud: 150, curtain: 0x2a2f7a, wall: 0x15162a, kind: 'hall', balcony: true },
  { name: 'Оперный театр', stage: true, aud: 200, curtain: 0x8e1f2c, wall: 0x2a1218, kind: 'opera' },
  { name: 'Мировое турне', stage: true, aud: 240, curtain: 0x4a0f5a, wall: 0x120c1c, kind: 'opera' },
];
S.VENUES = VENUES; S.CHARS = CHARS;
function planks() { return tex(512, 512, (x, w, h) => { for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(0, 0, w, 0); const c = 80 + (i * 37) % 30; g.addColorStop(0, `rgb(${c + 40},${c},${c - 30})`); g.addColorStop(1, `rgb(${c + 25},${c - 10},${c - 40})`); x.fillStyle = g; x.fillRect(0, i * 32, w, 31); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, i * 32 + 31, w, 1); } }); }
function folds(w, h, color) { const g = new T3.PlaneGeometry(w, h, 80, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * .08 + Math.sin(p.getX(i) * 23) * .02); g.computeVertexNormals(); return new T3.Mesh(g, std(color, { roughness: .85, side: T3.DoubleSide })); }
function buildVenue(i) {
  const V = VENUES[i], g = new T3.Group(), lights = [];
  const fl = planks(); fl.wrapS = fl.wrapT = T3.RepeatWrapping; fl.repeat.set(6, 6);
  const floor = mesh(new T3.PlaneGeometry(30, 30), std(0xffffff, { map: fl, roughness: .35, metalness: .05 }), g, [0, 0, 0], false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  if (!V.stage) {
    const wt = tex(256, 256, (x, w, h) => { x.fillStyle = V.wall; x.fillRect(0, 0, w, h); if (V.kind === 'room') { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? 'rgba(243,217,176,.13)' : 'rgba(217,166,166,.08)'; x.fillRect(k * 32, 0, 16, h); } } else { for (let y = 0; y < h; y += 16) for (let xx = (y / 16) % 2 ? 0 : 16; xx < w; xx += 32) { x.fillStyle = `rgba(${150 + Math.random() * 40},${60 + Math.random() * 20},40,.55)`; x.fillRect(xx + 1, y + 1, 30, 14); } } });
    wt.wrapS = wt.wrapT = T3.RepeatWrapping; wt.repeat.set(4, 1.4);
    const wm = std(0xffffff, { map: wt, roughness: .9 });
    const back = mesh(new T3.PlaneGeometry(16, 4.5), wm, g, [-4, 2.25, 0], false); back.rotation.y = Math.PI / 2;
    const side = mesh(new T3.PlaneGeometry(16, 4.5), wm, g, [0, 2.25, -4.5], false); void side;
    if (V.kind === 'room') {
      const win = mesh(new T3.PlaneGeometry(1.4, 1.6), new T3.MeshBasicMaterial({ map: tex(256, 300, (x, w, h) => { x.fillStyle = '#0d1633'; x.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } const gg = x.createRadialGradient(180, 70, 3, 180, 70, 40); gg.addColorStop(0, '#fffbe0'); gg.addColorStop(1, 'rgba(255,250,220,0)'); x.fillStyle = gg; x.beginPath(); x.arc(180, 70, 40, 0, 7); x.fill(); x.strokeStyle = '#6b4a3a'; x.lineWidth = 14; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); }) }), g, [-1.5, 2.1, -4.48], false); void win;
      const lamp = new T3.PointLight(0xffc880, 6, 6, 2); lamp.position.set(2.5, 1.9, -3); g.add(lamp); lights.push(lamp); mesh(new T3.CylinderGeometry(.12, .2, .22, 16, 1, true), std(0xe8b86a, { emissive: 0xffaa55, emissiveIntensity: 1.2, side: T3.DoubleSide }), g, [2.5, 1.9, -3], false); mesh(new T3.CylinderGeometry(.015, .015, 1.8, 6), std(0x2a1a12), g, [2.5, .9, -3]);
      const rug = mesh(new T3.CircleGeometry(1.8, 40), std(0x6a2a36, { roughness: .95 }), g, [.2, .005, -.3], false); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
    } else {
      for (let k = 0; k < 2; k++) for (let j = 0; j < 14; j++) { const z = -4 + j * .62, y = 3.6 - k * .5 + Math.sin(j * .9) * .1; mesh(new T3.SphereGeometry(.035, 8, 6), new T3.MeshBasicMaterial({ color: 0xffd890 }), g, [-3.9 + k * 3, y, z], false); }
      for (const [x, z] of [[2.6, -2.4], [3.2, .4], [4.2, -1.2]]) { mesh(new T3.CylinderGeometry(.35, .35, .03, 20), std(0x2a1a12), g, [x, .72, z]); mesh(new T3.CylinderGeometry(.04, .04, .72, 8), std(0x2a1a12), g, [x, .36, z]); mesh(new T3.SphereGeometry(.03, 8, 6), new T3.MeshBasicMaterial({ color: 0xffc070 }), g, [x, .78, z], false); }
      const pl = new T3.PointLight(0xffc070, 5, 7, 2); pl.position.set(3, 2.6, -1); g.add(pl); lights.push(pl);
    }
  } else {
    const hallM = std(V.wall, { roughness: .9 });
    mesh(new T3.BoxGeometry(8, .6, 9), std(0xffffff, { map: (() => { const t = planks(); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(3, 3); return t; })(), roughness: .35 }), g, [-1, -.3, 0]).receiveShadow = true;
    floor.position.y = -.6;
    const bc = folds(10, 7, V.curtain); bc.position.set(-4.5, 3, 0); bc.rotation.y = Math.PI / 2; g.add(bc);
    for (const s of [-1, 1]) { const sc = folds(2.4, 7, V.curtain); sc.position.set(2.6, 3, s * 4.2); sc.rotation.y = Math.PI / 2; g.add(sc); }
    const gold = std(0xc9a04a, { metalness: .8, roughness: .3 });
    mesh(new T3.BoxGeometry(.3, 7, .5), gold, g, [3.05, 3, -4.6]); mesh(new T3.BoxGeometry(.3, 7, .5), gold, g, [3.05, 3, 4.6]); mesh(new T3.BoxGeometry(.4, .6, 9.6), gold, g, [3.05, 6.4, 0]);
    const valance = folds(9.4, 1.1, V.curtain); valance.position.set(2.95, 5.75, 0); valance.rotation.y = Math.PI / 2; g.add(valance);
    curtain = { L: folds(5, 6.2, V.curtain), R: folds(5, 6.2, V.curtain), open: 1 };
    for (const s of ['L', 'R']) { curtain[s].rotation.y = Math.PI / 2; curtain[s].position.set(2.85, 3.1, 0); g.add(curtain[s]); }
    const hall = mesh(new T3.BoxGeometry(20, 12, 22), new T3.MeshStandardMaterial({ color: V.wall, roughness: .95, side: T3.BackSide }), g, [8, 5.4, 0], false); void hall;
    if (V.kind === 'opera' || V.balcony) { for (let t = 0; t < (V.kind === 'opera' ? 3 : 1); t++) { const y = 3.2 + t * 1.6; for (let z = -9; z <= 9; z += 1.5) { mesh(new T3.BoxGeometry(.6, 1.1, 1.3), std(0x6a1424, { roughness: .8 }), g, [15.5, y, z]); mesh(new T3.BoxGeometry(.7, .15, 1.4), gold, g, [15.2, y - .5, z]); } } }
    if (V.kind === 'opera') { const ch = new T3.Group(); ch.position.set(9, 8.5, 0); g.add(ch); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28; mesh(new T3.SphereGeometry(.09, 8, 6), new T3.MeshBasicMaterial({ color: 0xfff0c0 }), ch, [Math.cos(a) * .9, -Math.abs(Math.sin(a * 2)) * .3, Math.sin(a) * .9], false); } const cl = new T3.PointLight(0xffe2a8, 18, 14, 2); cl.position.set(9, 8, 0); g.add(cl); lights.push(cl); }
  }
  buildAudience(g, V);
  return { g, lights, V };
}
function buildAudience(g, V) {
  const n = V.aud, rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), pos = [];
  if (!V.stage) { const spots = V.kind === 'room' ? [[2.2, -1.6], [2.6, -.6], [2.4, .5], [3.2, -1.1], [3.3, .1], [3.0, 1.1], [2.0, 1.4]] : null; for (let i = 0; i < n; i++) { const s = spots ? spots[i % spots.length] : [2.3 + (i % 4) * .8 + rnd() * .3, -2.6 + Math.floor(i / 4) * 1.3 + rnd() * .3]; pos.push([s[0], 0, s[1], .45]); } }
  else { const rows = Math.ceil(n / 14); for (let r = 0; r < rows; r++) for (let c = 0; c < 14 && pos.length < n; c++) pos.push([4.2 + r * .95, -.6 + r * .18, -4.3 + c * .66 + (r % 2) * .2, .45]); }
  const bodyG = new T3.CapsuleGeometry(.17, .28, 4, 10), headG = new T3.SphereGeometry(.1, 12, 10), seatG = new T3.BoxGeometry(.5, .5, .5);
  const bodies = new T3.InstancedMesh(bodyG, std(0xffffff, { roughness: .8 }), pos.length), heads = new T3.InstancedMesh(headG, std(0xffffff, { roughness: .7 }), pos.length), seats = new T3.InstancedMesh(seatG, std(0x7a1a2a, { roughness: .9 }), pos.length);
  const cols = [0x3a2a3a, 0x24303a, 0x4a3226, 0x2a3a2a, 0x5a2a2a, 0x1a1a2a, 0x6a5a4a, 0x2a2a2a], skins = [0xf0c9a0, 0xe0b088, 0xc89060, 0x8e5a39, 0x6b412a], c = new T3.Color(), m4 = new T3.Matrix4();
  pos.forEach((p, i) => { bodies.setColorAt(i, c.set(cols[Math.floor(rnd() * cols.length)])); heads.setColorAt(i, c.set(skins[Math.floor(rnd() * skins.length)])); m4.makeTranslation(p[0] + .25, p[1] + .25, p[2]); seats.setMatrixAt(i, m4); p.push(rnd() * 6.28, rnd()); });
  g.add(bodies, heads, seats); bodies.castShadow = false;
  const phones = new T3.Points(new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(new Float32Array(pos.length * 3), 3)), new T3.PointsMaterial({ color: 0xbfe0ff, size: .07, map: glowTex(), transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
  g.add(phones);
  aud = { bodies, heads, pos, phones, stand: 0, clap: 0, phoneOn: 0 };
}
let _glow = null; function glowTex() { if (_glow) return _glow; _glow = tex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }); return _glow; }
function updateAudience(t, dt, ctl) {
  if (!aud) return; const m4 = new T3.Matrix4(), q = new T3.Quaternion(), sc = new V3(1, 1, 1), p3 = new V3(), A = aud;
  A.stand = lerp(A.stand, ctl.stand ? 1 : 0, 1 - Math.exp(-dt * 3)); A.clap = Math.max(0, ctl.clap); A.phoneOn = lerp(A.phoneOn, ctl.phones ? 1 : 0, 1 - Math.exp(-dt * 1.5));
  const ph = A.phones.geometry.attributes.position;
  A.pos.forEach((p, i) => {
    const bob = A.clap > 0 ? Math.abs(Math.sin(t * 9 + p[4])) * .04 : Math.sin(t * .8 + p[4]) * .005, up = A.stand * .35 * (p[5] > .2 ? 1 : .3);
    p3.set(p[0] + .25, p[1] + .6 + up + bob, p[2]); m4.compose(p3, q, sc); A.bodies.setMatrixAt(i, m4);
    p3.y += .42; m4.compose(p3, q, sc); A.heads.setMatrixAt(i, m4);
    const on = A.phoneOn > .05 && p[5] > .55; ph.setXYZ(i, p[0] + .05 + Math.sin(t * .9 + p[4]) * .1 * on, on ? p3.y + .25 + Math.sin(t * .7 + p[4]) * .03 : -50, p[2]);
  });
  A.bodies.instanceMatrix.needsUpdate = true; A.heads.instanceMatrix.needsUpdate = true; ph.needsUpdate = true; A.phones.material.opacity = A.phoneOn;
}

/* ---------- Частицы нот и пыль в луче ---------- */
function particles(n, size) { const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3).fill(-50), 3)); geo.setAttribute('color', new T3.BufferAttribute(new Float32Array(n * 3), 3)); const pts = new T3.Points(geo, new T3.PointsMaterial({ size, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending })); pts.frustumCulled = false; pts.userData = { n, i: 0, life: new Float32Array(n), vel: new Float32Array(n * 3), col: new Float32Array(n * 3) }; return pts; }
S.spark = (m, hand, vel) => { if (!parts) return; const U = parts.userData, pos = parts.geometry.attributes.position, x = KX[m] || 0; for (let k = 0; k < 3; k++) { const i = U.i = (U.i + 1) % U.n; pos.setXYZ(i, x + (Math.random() - .5) * .01, .76, -.12 + Math.random() * .05); U.vel[i * 3] = (Math.random() - .5) * .06; U.vel[i * 3 + 1] = .35 + Math.random() * .35 + vel * .3; U.vel[i * 3 + 2] = -.05 - Math.random() * .1; U.life[i] = 2.2 + Math.random(); const c = hand ? [1, .75, .35] : [.45, .65, 1]; U.col.set(c, i * 3); } };
function updateParticles(p, dt, fade) { const U = p.userData, pos = p.geometry.attributes.position, col = p.geometry.attributes.color; for (let i = 0; i < U.n; i++) { if (U.life[i] <= 0) continue; U.life[i] -= dt; pos.setXYZ(i, pos.getX(i) + U.vel[i * 3] * dt, pos.getY(i) + U.vel[i * 3 + 1] * dt, pos.getZ(i) + U.vel[i * 3 + 2] * dt); const a = clamp(U.life[i] / fade, 0, 1); col.setXYZ(i, U.col[i * 3] * a, U.col[i * 3 + 1] * a, U.col[i * 3 + 2] * a); if (U.life[i] <= 0) pos.setY(i, -50); } pos.needsUpdate = true; col.needsUpdate = true; }

/* ---------- Группа: барабанщик, басист, клавишник, флейтист ----------
   Стоят в глубине сцены лицом к залу. Каждый играет, только когда в музыке звучит его партия (ctl.band). */
let band = null;
/* за роялем в 2 м стена зала, поэтому группа стоит полукругом вокруг рояля: слева (+z) клавиши и флейта, справа (−z) барабаны на подиуме и бас */
const BAND_SPOTS = { drums: [-1.0, -3.5, -Math.PI / 2 - .45], keys: [-1.3, 1.85, -Math.PI / 2 + .3], bass: [1.5, -2.45, -Math.PI / 2 - .5], lead: [.55, 2.6, -Math.PI / 2 + .45] };
const BAND_LOOK = { drums: { skin: 0xd8a882, cloth: 0x1c1c22, hair: 0x2a1a10 }, bass: { skin: 0x8a5a3c, cloth: 0x6a1e2a, hair: 0x0e0b0a }, keys: { skin: 0xf0c9a8, cloth: 0x1e3a6a, hair: 0xc89850 }, lead: { skin: 0xe8bc98, cloth: 0xf2efe6, hair: 0x5a2e18 } };
function musician(look, sit) {
  const F = { root: new T3.Group(), body: new T3.Group(), sit };
  F.root.add(F.body); if (sit) F.body.position.y = -.34;
  const skin = std(look.skin, { roughness: .55 }), cloth = std(look.cloth, { roughness: .65 }), pants = std(0x16161c, { roughness: .7 }), hairM = std(look.hair, { roughness: .85 }), shoe = std(0x0b0b0d, { roughness: .4 });
  const tor = mesh(new T3.CapsuleGeometry(.16, .3, 6, 14), cloth, F.body, [0, 1.25, 0]); tor.scale.set(1.08, 1, .78);
  mesh(new T3.CylinderGeometry(.045, .05, .1, 10), skin, F.body, [0, 1.55, 0]);
  F.head = new T3.Group(); F.head.position.set(0, 1.68, 0); F.body.add(F.head);
  mesh(new T3.SphereGeometry(.115, 20, 16), skin, F.head); const hc = mesh(new T3.SphereGeometry(.123, 20, 12, 0, 6.29, 0, 1.75), hairM, F.head, [0, .02, .015]); hc.rotation.x = -.3;
  /* лицо: глаза, брови, нос, улыбка */
  const eyeM = std(0x1a120e, { roughness: .3 }), browM = std(look.hair, { roughness: .8 }), lipM = std(0x8a3a3a, { roughness: .6 });
  for (const x of [-.04, .04]) { mesh(new T3.SphereGeometry(.014, 10, 8), eyeM, F.head, [x, .02, -.106], false); const br = mesh(new T3.BoxGeometry(.034, .008, .01), browM, F.head, [x, .052, -.104], false); br.rotation.z = x > 0 ? -.12 : .12; }
  mesh(new T3.SphereGeometry(.016, 10, 8), skin, F.head, [0, -.006, -.118], false);
  const mouth = mesh(new T3.TorusGeometry(.024, .0055, 6, 14, Math.PI), lipM, F.head, [0, -.042, -.104], false); mouth.rotation.z = Math.PI;
  F.arm = {}; for (const sd of ['L', 'R']) F.arm[sd] = { up: limb(.045, .22, cloth, F.body), lo: limb(.04, .2, skin, F.body), hand: mesh(new T3.SphereGeometry(.046, 10, 8), skin, F.body) };
  F.leg = {}; for (const sd of ['L', 'R']) F.leg[sd] = { up: limb(.065, .32, pants, F.body), lo: limb(.055, .32, pants, F.body), foot: mesh(new T3.BoxGeometry(.1, .07, .22), shoe, F.body) };
  return F;
}
/* рука: плечо S → кисть H, локоть отводится по направлению bend */
function armTo(F, sd, S, H, bend) {
  const d = new V3().subVectors(H, S), L = Math.min(d.length(), .56), dir = d.normalize(), Hc = S.clone().addScaledVector(dir, L);
  const mid = S.clone().add(Hc).multiplyScalar(.5), h = Math.sqrt(Math.max(0, .29 * .29 - (L / 2) ** 2)), b = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize(), E = mid.addScaledVector(b, h);
  const A = F.arm[sd]; placeLimb(A.up, S, E); placeLimb(A.lo, E, Hc); A.hand.position.copy(Hc); return Hc;
}
function legsOf(F) {
  for (const [sd, x] of [['L', -.1], ['R', .1]]) {
    const L = F.leg[sd], hip = new V3(x, .92, 0), knee = F.sit ? new V3(x * 1.4, .92, -.42) : new V3(x * 1.05, .5, -.03), ank = F.sit ? new V3(x * 1.5, .44, -.46) : new V3(x * 1.1, .07, -.02);
    placeLimb(L.up, hip, knee); placeLimb(L.lo, knee, ank); L.foot.position.set(ank.x, ank.y - .02, ank.z - .07);
  }
}
const metal = () => std(0xd9c27a, { metalness: .85, roughness: .28 }), chrome = () => std(0xcfd3da, { metalness: .9, roughness: .2 });
function buildBand() {
  const g = new T3.Group(), M = {};
  /* барабаны */
  { const F = musician(BAND_LOOK.drums, true), r = F.root, shell = std(0x7a1020, { roughness: .35, metalness: .2 }), head = std(0xf2efe8, { roughness: .8 });
    const bd = mesh(new T3.CylinderGeometry(.28, .28, .32, 28), shell, r, [0, .3, -.66]); bd.rotation.x = Math.PI / 2; mesh(new T3.CircleGeometry(.27, 28), head, r, [0, .3, -.825], false).rotation.y = Math.PI;
    const sn = mesh(new T3.CylinderGeometry(.17, .17, .11, 24), chrome(), r, [-.17, .63, -.36]); mesh(new T3.CircleGeometry(.165, 24), head, r, [-.17, .686, -.36], false).rotation.x = -Math.PI / 2;
    for (const x of [-.14, .14]) { const tm = mesh(new T3.CylinderGeometry(.12, .12, .14, 20), shell, r, [x, .86, -.6]); tm.rotation.x = .35; }
    const ride = mesh(new T3.CylinderGeometry(.23, .23, .01, 28), metal(), r, [.48, 1.0, -.38]); ride.rotation.z = -.2;
    const crash = mesh(new T3.CylinderGeometry(.2, .2, .01, 28), metal(), r, [-.5, 1.22, -.52]); crash.rotation.z = .3;
    for (const [x, z, h] of [[.48, -.38, 1], [-.5, -.52, 1.22], [-.17, -.36, .58]]) mesh(new T3.CylinderGeometry(.012, .012, h, 6), chrome(), r, [x, h / 2, z]);
    mesh(new T3.CylinderGeometry(.18, .16, .06, 20), std(0x111114), r, [0, .55, .04]); mesh(new T3.CylinderGeometry(.03, .03, .52, 8), chrome(), r, [0, .26, .04]);
    const sticks = ['L', 'R'].map(() => limb(.008, .36, std(0xe8d2a0, { roughness: .5 }), F.body));
    M.drums = Object.assign(F, { bd, ride, crash, sticks });
  }
  /* бас-гитара */
  { const F = musician(BAND_LOOK.bass, false), gtr = new T3.Group(); F.body.add(gtr); gtr.position.set(.02, 1.02, -.17); gtr.rotation.z = .95;
    const wood = std(0x2a0e0a, { roughness: .3, metalness: .1 }); const bb = mesh(new T3.CapsuleGeometry(.13, .12, 6, 16), wood, gtr, [0, -.02, 0]); bb.scale.set(1.15, 1, .32);
    mesh(new T3.BoxGeometry(.05, .78, .025), std(0x5a3a20), gtr, [0, .5, 0]); mesh(new T3.BoxGeometry(.08, .14, .03), std(0x111111), gtr, [0, .95, 0]);
    M.bass = Object.assign(F, { gtr });
  }
  /* клавиши */
  { const F = musician(BAND_LOOK.keys, false), r = F.root, kb = mesh(new T3.BoxGeometry(1.0, .07, .3), std(0x15151a, { roughness: .4 }), r, [0, .95, -.42]);
    mesh(new T3.BoxGeometry(.9, .012, .14), std(0xf4f1ea, { roughness: .5 }), r, [0, .99, -.36], false);
    for (const sd of [-1, 1]) { const l = mesh(new T3.BoxGeometry(.03, 1.05, .03), chrome(), r, [sd * .32, .47, -.42]); l.rotation.z = sd * .5; }
    M.keys = Object.assign(F, { kb });
  }
  /* флейта (или другой ведущий инструмент) */
  { const F = musician(BAND_LOOK.lead, false), fl = limb(.012, .62, chrome(), F.body); M.lead = Object.assign(F, { fl }); }
  for (const k in M) { const [x, z, ry] = BAND_SPOTS[k]; M[k].root.position.set(x, k === 'drums' ? .25 : 0, z); M[k].root.rotation.y = ry; g.add(M[k].root); legsOf(M[k]); }
  const riser = mesh(new T3.BoxGeometry(1.4, .25, 1.4), std(0x1a1418, { roughness: .8 }), g, [BAND_SPOTS.drums[0], .125, BAND_SPOTS.drums[1]]); void riser;
  const light = new T3.SpotLight(0xffd8b0, 0, 18, .78, .6, 1); light.position.set(3.2, 6.5, 0); light.target.position.set(-.4, .9, 0); g.add(light, light.target);
  const fill = new T3.PointLight(0x9fb4ff, 0, 7, 1.4); fill.position.set(.4, 2.6, 0); g.add(fill);
  g.visible = false; return { g, M, light, fill, hits: { drumsL: 0, drumsR: 0 } };
}
/* ---------- Светодиодный экран и лучи (только на больших сценах) ---------- */
let led = null, beams = null;
function buildLED() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace;
  const m = new T3.Mesh(new T3.PlaneGeometry(6.6, 2.5), new T3.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(-1.96, 3.05, 0); m.rotation.y = Math.PI / 2;
  const frame = mesh(new T3.BoxGeometry(.06, 2.64, 6.74), std(0x0c0c10, { roughness: .4, metalness: .5 }), null, [-1.99, 3.05, 0], false);
  const g = new T3.Group(); g.add(m, frame); return { g, c, x: c.getContext('2d'), t, peaks: new Float32Array(32), n: 0 };
}
function drawLED(ctl) {
  const L = led, x = L.x, W = L.c.width, H = L.c.height, warm = ctl.mood !== 'minor', sp = ctl.spectrum; L.n++;
  x.fillStyle = '#05040a'; x.fillRect(0, 0, W, H);
  const hue0 = warm ? 18 : 230, hue1 = warm ? 330 : 290;
  if (sp && ctl.phase === 'play') {
    const N = 32, bw = W / N;
    for (let i = 0; i < N; i++) { const k = Math.floor(Math.pow(i / N, 1.6) * (sp.length * .7)) + 1, v = sp[k] / 255, h = v * (H - 18); L.peaks[i] = Math.max(L.peaks[i] - 1.6, h);
      const hue = hue0 + (hue1 - hue0 + (hue1 < hue0 ? 360 : 0)) * i / N, gr = x.createLinearGradient(0, H, 0, H - h); gr.addColorStop(0, `hsl(${hue},90%,45%)`); gr.addColorStop(1, `hsl(${hue + 20},100%,70%)`);
      x.fillStyle = gr; for (let y = H - 6; y > H - 6 - h; y -= 7) x.fillRect(i * bw + 2, y - 5, bw - 4, 5);
      x.fillStyle = `hsl(${hue},100%,85%)`; x.fillRect(i * bw + 2, H - 8 - L.peaks[i], bw - 4, 3); }
  } else {
    const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, `hsl(${hue0},80%,40%)`); g.addColorStop(1, `hsl(${hue1},80%,45%)`); x.fillStyle = g; x.globalAlpha = .25 + .1 * Math.sin(L.n * .03); x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    x.fillStyle = '#ffe7a8'; x.font = '600 56px "Cormorant Garamond", Georgia, serif'; x.textAlign = 'center'; x.fillText('Маэстро', W / 2, H / 2 - 4);
    x.fillStyle = '#ffffff'; x.font = '22px "Alegreya Sans", sans-serif'; x.fillText((ctl.title || '').slice(0, 44), W / 2, H / 2 + 38);
  }
  /* «пиксели» экрана */
  x.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 1);
  L.t.needsUpdate = true;
}
function buildBeams() {
  const g = new T3.Group(), list = [], cone = new T3.ConeGeometry(.5, 6, 24, 1, true); cone.translate(0, -3, 0);
  for (const z of [-3.2, -1.1, 1.1, 3.2]) {
    const pivot = new T3.Group(); pivot.position.set(1.2, 5.9, z); g.add(pivot);
    const mat = new T3.MeshBasicMaterial({ color: 0xff8040, transparent: true, opacity: .0, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, toneMapped: false });
    const c = new T3.Mesh(cone, mat); pivot.add(c);
    mesh(new T3.CylinderGeometry(.14, .18, .3, 14), std(0x111114, { metalness: .6, roughness: .4 }), pivot, [0, .05, 0], false);
    const spot = new T3.Mesh(new T3.CircleGeometry(.55, 28), new T3.MeshBasicMaterial({ color: 0xff8040, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false, toneMapped: false })); spot.rotation.x = -Math.PI / 2; g.add(spot);
    list.push({ pivot, mat, spot, z, ph: list.length * 1.7 });
  }
  return { g, list };
}
function updateStageFX(t, dt, ctl) {
  if (led) { if (led.n % 2 === 0 || ctl.phase === 'play') drawLED(ctl); else led.n++; }
  if (!beams) return; const on = ctl.phase === 'play', e = on ? clamp(.25 + ctl.int * .6 + (ctl.climax ? .3 : 0), 0, 1) * (ctl.band ? 1 : .6) : 0, warm = ctl.mood !== 'minor';
  beams.list.forEach((b, i) => {
    const sw = Math.sin(t * .7 + b.ph) * .45 * e + (ctl.beat || 0) * .08 * Math.sin(i * 2.1), tilt = .35 + .15 * Math.sin(t * .5 + b.ph * 1.3);
    b.pivot.rotation.set(sw, 0, tilt); const hue = ((warm ? .05 : .66) + i * .07 + t * .01) % 1; b.mat.color.setHSL(hue, 1, .55); b.spot.material.color.copy(b.mat.color);
    const target = (.018 + .04 * e + .03 * (ctl.beat || 0)) * (on ? 1 : .3); b.mat.opacity = lerp(b.mat.opacity, target, 1 - Math.exp(-dt * 8)); b.spot.material.opacity = b.mat.opacity * 3;
    const dir = new V3(0, -1, 0).applyEuler(b.pivot.rotation), k = -b.pivot.position.y / dir.y; b.spot.position.set(b.pivot.position.x + dir.x * k, .012, b.pivot.position.z + dir.z * k);
  });
}
S.setBand = has => { if (!band) { band = buildBand(); scene.add(band.g); } band.has = has || null; for (const k in band.M) band.M[k].root.visible = !!(has && has[k]); };
const hitLift = (t, prev, next, up = .15) => up * Math.min(clamp((t - prev) / .16, 0, 1), clamp((next - t) / .09, 0, 1));
function updateBand(t, dt, B) {
  const show = !!(B && B.on && band.has); band.g.visible = show; const lv = +(globalThis.__BL ?? 90); band.light.intensity = lerp(band.light.intensity, show ? lv : 0, 1 - Math.exp(-dt * 3)); band.fill.intensity = band.light.intensity * .06; if (!show) return;
  const M = band.M, k = 1 - Math.exp(-dt * 6), nod = B.playing ? Math.sin(B.ph * Math.PI * 2) : 0;
  for (const n in M) { const F = M[n], a = B[n] || 0; F.w = lerp(F.w || 0, a > .25 ? 1 : 0, 1 - Math.exp(-dt * 3)); F.head.rotation.x = .08 + .07 * nod * F.w; F.body.rotation.z = .02 * Math.sin(t * 1.3 + n.length) + (n === 'lead' ? .05 * Math.sin(B.ph * Math.PI) * F.w : 0); }
  const sh = (F, sd) => new V3(sd === 'L' ? -.2 : .2, 1.47, 0);
  /* барабанщик: левая — малый барабан по найденным ударам, правая — тарелка восьмыми, бочка вздрагивает от ударов бочки */
  { const F = M.drums, w = F.w, per = B.period || .5;
    const lUp = hitLift(t, B.snare.prev, B.snare.next, .17), half = per / 2, rPrev = t - (t % half), rUp = hitLift(t, rPrev, rPrev + half, .12);
    const restL = new V3(-.14, .95, -.3), restR = new V3(.14, .95, -.3);
    const HL = restL.clone().lerp(new V3(-.17, .76 + lUp, -.34), w), HR = restR.clone().lerp(new V3(.42, 1.06 + rUp, -.36), w);
    const hl = armTo(F, 'L', sh(F, 'L'), HL, new V3(-1, -.4, .4)), hr = armTo(F, 'R', sh(F, 'R'), HR, new V3(1, -.4, .4));
    const tipL = hl.clone().add(new V3(.05, -.06 - lUp * .4, -.33)), tipR = hr.clone().add(new V3(-.04, -.08 - rUp * .4, -.3)); placeLimb(F.sticks[0], hl, tipL); placeLimb(F.sticks[1], hr, tipR);
    const kp = clamp((t - B.kick.prev) / .12, 0, 1); F.bd.scale.set(1, 1 + .05 * (1 - kp) * w, 1); F.ride.rotation.x = .06 * rUp; F.crash.rotation.x = lerp(F.crash.rotation.x, 0, k);
  }
  /* басист: правая щиплет струны восьмыми, левая ходит по грифу за басом аккорда */
  { const F = M.bass, w = F.w, pl = Math.abs(Math.sin(B.ph * Math.PI * 2)) * .05 * w, u = .25 + .5 * ((B.root || 0) / 11);
    F.nx = lerp(F.nx === undefined ? u : F.nx, u, k);
    const neck = new V3(0, .1 + .8 * F.nx, 0).applyAxisAngle(new V3(0, 0, 1), .95).add(new V3(.02, 1.02, -.2));
    armTo(F, 'R', sh(F, 'R'), new V3(.1, 1.0 + pl, -.24), new V3(1, -.3, .3)); armTo(F, 'L', sh(F, 'L'), neck.lerp(new V3(-.2, .98, -.12), 1 - w * .9), new V3(-1, -.5, .2));
  }
  /* клавишник: руки на клавиатуре, нажимают на долях, сдвигаются за аккордом */
  { const F = M.keys, w = F.w, press = (1 - Math.min(1, B.ph * 3)) * .03 * w, x = -.08 + .16 * ((B.root || 0) / 11);
    F.kx = lerp(F.kx === undefined ? x : F.kx, x, k);
    armTo(F, 'L', sh(F, 'L'), new V3(F.kx - .22, 1.0 + .06 * (1 - w) - press, -.36).lerp(new V3(-.2, .95, -.08), 1 - w), new V3(-1, -.6, .3));
    armTo(F, 'R', sh(F, 'R'), new V3(F.kx + .2, 1.0 + .06 * (1 - w) - press * .7, -.36).lerp(new V3(.2, .95, -.08), 1 - w), new V3(1, -.6, .3));
  }
  /* флейтист: флейта у губ вправо, пальцы шевелятся; без партии — флейта опущена */
  { const F = M.lead, w = F.w, fz = Math.sin(t * 17) * .006 * w;
    const L = new V3(.13, 1.6, -.17).lerp(new V3(.08, 1.05, -.16), 1 - w), R = new V3(.36, 1.6 + fz, -.17).lerp(new V3(.3, .88, -.12), 1 - w);
    armTo(F, 'L', sh(F, 'L'), L, new V3(-.6, -.6, .4)); armTo(F, 'R', sh(F, 'R'), R, new V3(1, -.5, .2));
    const d = new V3().subVectors(R, L).normalize(); placeLimb(F.fl, L.clone().addScaledVector(d, -.12), R.clone().addScaledVector(d, .26));
    F.head.rotation.y = -.25 * w;
  }
}

/* ---------- Камера-режиссёр ---------- */
const SHOTS = {
  wide: { p: [[8.6, 2.7, 2.6], [8.0, 2.6, 1.2]], l: [0, 1.0, -.5], fov: 30 },
  over: { p: [[6.2, 1.35, -2.2], [5.6, 1.4, -1.0]], l: [0, 1.0, -.2], fov: 28 },
  mid: { p: [[2.7, 1.6, 2.0], [2.3, 1.5, 1.4]], l: [0, 1.0, 0], fov: 36 },
  hands: { p: [[1.25, 1.5, .3], [1.15, 1.48, .22]], l: 'hands', fov: 36 },
  top: { p: [[0, 1.95, -.5], [0, 1.9, -.35]], l: 'handsTop', fov: 42 },
  study: { p: [[.68, 1.75, 1.0], [.62, 1.72, .92]], l: 'handsStudy', fov: 40 },
  profile: { p: [[2.1, 1.2, .55], [1.8, 1.25, .35]], l: [0, 1.15, .4], fov: 28 },
  face: { p: [[.25, 1.32, -1.0], [-.15, 1.3, -.95]], l: [0, 1.22, .45], fov: 30 },
  lid: { p: [[1.7, 2.3, -2.0], [1.3, 2.4, -1.6]], l: [0, .95, 0], fov: 38 },
  band: { p: [[5.6, 2.2, 1.4], [5.0, 2.1, .6]], l: [-.6, 1.05, -.3], fov: 46 },
};
const dir = { shot: 'wide', t: 0, len: 8, blend: 1, from: null };
S.cut = (name, len = 7 + Math.random() * 5, smooth = false) => { dir.from = smooth ? { p: camera.position.clone(), l: dir.lastLook ? dir.lastLook.clone() : new V3(), fov: camera.fov } : null; dir.blend = smooth ? 0 : 1; dir.shot = name; dir.t = 0; dir.len = len; };
function directCamera(dt, ctl) {
  dir.t += dt;
  if (ctl.auto && dir.t > dir.len) {
    const opts = ctl.climax ? ['hands', 'face', 'top', 'mid', 'lid'] : ctl.int < .25 ? ['wide', 'profile', 'over', 'mid', 'face'] : ['mid', 'hands', 'profile', 'top', 'over', 'wide', 'face', 'lid'];
    if (ctl.band && ctl.band.on && band && band.has) opts.push('band', 'band'); /* с группой режиссёр иногда показывает её */
    let n = opts[Math.floor(Math.random() * opts.length)]; if (n === dir.shot) n = opts[(opts.indexOf(n) + 1) % opts.length];
    S.cut(n, 6 + Math.random() * 6, Math.random() < .35);
  }
  if (ctl.climaxStart && ctl.auto && dir.t > 2.5) S.cut(Math.random() < .5 ? 'hands' : 'face', 5 + Math.random() * 3);
  const sh = SHOTS[dir.shot], k = ease(clamp(dir.t / dir.len, 0, 1));
  const p = new V3(...sh.p[0]).lerp(new V3(...sh.p[1]), k);
  let l; const hm = (ctl.hands.L.x + ctl.hands.R.x) / 2;
  if (sh.l === 'hands') { l = new V3(hm, .76, -.02); p.x += hm * .5; }
  else if (sh.l === 'handsTop') { l = new V3(hm, .74, 0); p.x += hm; }
  else if (sh.l === 'handsStudy') { l = new V3(hm * .8, .9, -.3); p.x += hm * .8; }
  else l = new V3(...sh.l);
  if (!VENUES[ctl.venue].stage && (dir.shot === 'wide' || dir.shot === 'over')) { p.x = Math.min(p.x, 3.6); p.y = Math.min(p.y, 2.2); }
  let fov = sh.fov * (ctl.zoom || 1);
  if (dir.from && dir.blend < 1) { dir.blend = Math.min(1, dir.blend + dt / 1.4); const b = ease(dir.blend); p.lerpVectors(dir.from.p, p, b); l.lerpVectors(dir.from.l, l, b); fov = lerp(dir.from.fov, fov, b); }
  camera.position.copy(p); camera.lookAt(l); dir.lastLook = l; if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

/* ---------- Сборка сцены ---------- */
S.init = (canvas, opts = {}) => {
  quality = opts.quality || 'high';
  renderer = new T3.WebGLRenderer({ canvas, antialias: quality === 'high', powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25));
  renderer.toneMapping = T3.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = T3.SRGBColorSpace;
  renderer.shadowMap.enabled = quality === 'high'; renderer.shadowMap.type = T3.PCFSoftShadowMap;
  scene = new T3.Scene(); scene.background = new T3.Color(0x07070c); scene.fog = new T3.Fog(0x07070c, 14, 40);
  const pm = new T3.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T3.RoomEnvironment(), .04).texture; scene.environmentIntensity = .35;
  camera = new T3.PerspectiveCamera(32, 1, .05, 80);
  scene.add(new T3.HemisphereLight(0x8899cc, 0x201010, .5));
  key = new T3.SpotLight(0xfff0d8, 260, 22, .34, .55, 1.6); key.position.set(4.5, 7.5, 2.5); key.target.position.set(0, .9, -.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.camera.near = 2; key.shadow.camera.far = 16; scene.add(key, key.target);
  for (const [x, z] of [[-3.5, -2.5], [-3.5, 2.5]]) { const r = new T3.SpotLight(0xffaa60, 90, 14, .5, .7, 1.5); r.position.set(x, 5, z); r.target.position.set(0, 1, 0); scene.add(r, r.target); rims.push(r); }
  const fill = new T3.PointLight(0xffe0c0, 3, 5, 2); fill.position.set(.3, 1.6, -.9); scene.add(fill);
  S.wash = new T3.SpotLight(0x8a5cff, 120, 16, .75, .9, 1.2); S.wash.position.set(1.5, 5.5, 0); S.wash.target.position.set(-4.4, 2.4, 0); scene.add(S.wash, S.wash.target);
  const bh = 8.6, br = Math.tan(.34) * bh * 1.05, bt = tex(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,210,.0)'); g.addColorStop(.15, 'rgba(255,240,210,.5)'); g.addColorStop(1, 'rgba(255,240,210,.05)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  beam = new T3.Mesh(new T3.ConeGeometry(br, bh, 40, 1, true), new T3.MeshBasicMaterial({ map: bt, transparent: true, opacity: .1, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide }));
  beam.position.copy(key.position).add(key.target.position).multiplyScalar(.5); beam.lookAt(key.target.position); beam.rotateX(Math.PI / 2); scene.add(beam);
  dust = particles(260, .025); scene.add(dust); { const U = dust.userData, pos = dust.geometry.attributes.position; for (let i = 0; i < U.n; i++) { const k = Math.random(), r = Math.random() * .8 * k; pos.setXYZ(i, lerp(key.position.x, 0, k) + (Math.random() - .5) * r * 2, lerp(key.position.y, .9, k), lerp(key.position.z, -.2, k) + (Math.random() - .5) * r * 2); U.col.set([.5, .46, .38], i * 3); U.life[i] = 1e9; U.vel.set([(Math.random() - .5) * .02, (Math.random() - .5) * .01, (Math.random() - .5) * .02], i * 3); } }
  parts = particles(500, .05); scene.add(parts);
  S.setVenue(opts.venue || 0); S.setInstrument(opts.instrument !== undefined ? opts.instrument : 2); S.setCharacter(opts.character || 'maestro');
  scene.add(buildBench());
  /* свечение ярких мест (прожекторы, экран, искры) — только на высоком качестве */
  try { composer = new T3.EffectComposer(renderer); composer.addPass(new T3.RenderPass(scene, camera)); bloom = new T3.UnrealBloomPass(new T3.Vector2(256, 256), +(globalThis.__BS ?? .22), .3, +(globalThis.__BT ?? .95)); composer.addPass(bloom); composer.addPass(new T3.OutputPass()); } catch (e) { composer = null; }
  S.ready = true; S.resize();
};
S.setVenue = i => { if (venue) { scene.remove(venue.g); venue.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } curtain = null; aud = null; venue = buildVenue(i); scene.add(venue.g); S.venue = i;
  if (led) { scene.remove(led.g); led = null; } if (beams) { scene.remove(beams.g); beams = null; }
  if (VENUES[i].stage) { led = buildLED(); scene.add(led.g); beams = buildBeams(); scene.add(beams.g); } };
S.setInstrument = tier => { if (piano) scene.remove(piano); piano = buildPiano(tier); scene.add(piano); S.instrument = tier; };
S.setCharacter = id => { if (pianist) scene.remove(pianist.root); pianist = buildPianist(id); scene.add(pianist.root); S.character = id; };
S.resize = () => { if (!renderer) return; const c = renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); composer.setSize(w, h); } };
S.setQuality = q => { quality = q; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : 1.1)); renderer.shadowMap.enabled = q === 'high'; S.resize(); };
S.pressKeys = lit => { for (let m = 21; m <= 108; m++) { const L = lit.get(m), pv = keys[m]; const target = L ? .065 : 0; pv.rotation.x = lerp(pv.rotation.x, target, .5); const mat = keyMat[m]; if (L) { mat.emissive.setHex(L.h ? 0xff9a20 : 0x3a6aff); mat.emissiveIntensity = .55 + L.v * .6; } else mat.emissiveIntensity = Math.max(0, mat.emissiveIntensity - .12); } };
S.throwFlowers = n => { for (let i = 0; i < n; i++) { const f = new T3.Group(); const cols = [0xe0486a, 0xf0b33a, 0xffffff, 0xc8283a]; for (let k = 0; k < 5; k++) { const pt = mesh(new T3.SphereGeometry(.03, 6, 5), std(cols[i % 4]), f, [Math.cos(k * 1.26) * .03, 0, Math.sin(k * 1.26) * .03], false); pt.scale.set(1, .5, 1); } mesh(new T3.CylinderGeometry(.005, .005, .25, 4), std(0x3a7a2a), f, [0, -.13, 0], false); f.position.set(4 + Math.random() * 2, 1.6, (Math.random() - .5) * 4); f.userData = { v: new V3(-2.2 - Math.random() * 1.5, 2.5 + Math.random(), (Math.random() - .5) * 1.2), r: new V3(Math.random() * 6, Math.random() * 6, 0), land: VENUES[S.venue].stage ? .03 : .03 }; scene.add(f); flowers.push(f); } };

/* ctl: { t, dt, lit(Map m→{h,v}), hands:{L:{x,keys,press,idle},R:{...}}, pedal, int, climax, climaxStart, mood, beat, phase, sit, walk, bow, face, look, eyesClosed, joy, sad, stand, clap, phones, curtain, auto, venue, lean } */
S.frame = ctl => {
  if (!S.ready) return; const t = ctl.t, dt = ctl.dt;
  S.pressKeys(ctl.lit);
  const st = pianist.state; st.sit = ctl.sit; st.walk = ctl.walk; st.bow = ctl.bow; st.nod = Math.max(0, st.nod - dt * 4); if (ctl.nod) st.nod = 1;
  pianist.root.position.set(ctl.pos ? ctl.pos[0] : 0, 0, ctl.pos ? ctl.pos[2] : 0); pianist.root.rotation.y = ctl.face || 0;
  posePianist(pianist, t, dt, ctl);
  if (band) updateBand(t, dt, ctl.band);
  updateStageFX(t, dt, ctl);
  if (piano.userData.pedal) piano.userData.pedal.rotation.x = ctl.pedal ? .12 : 0;
  updateAudience(t, dt, ctl);
  updateParticles(parts, dt, 1.2); updateParticles(dust, dt * .3, 1);
  const warm = ctl.mood !== 'minor', base = warm ? [0xffa860, 0xff6f8a] : [0x5a7cff, 0x9a6aff];
  rims.forEach((r, i) => { r.color.setHex(base[i]); r.intensity = lerp(r.intensity, 50 + 90 * ctl.int + (ctl.climax ? 120 : 0) + ctl.beat * 40, 1 - Math.exp(-dt * 6)); });
  S.wash.color.setHex(warm ? 0xff7a50 : 0x6a5cff); S.wash.intensity = lerp(S.wash.intensity, 70 + 80 * ctl.int + ctl.beat * 30, 1 - Math.exp(-dt * 4));
  key.intensity = lerp(key.intensity, (ctl.phase === 'idle' ? 200 : 260) + ctl.beat * 30 + (ctl.climax ? 60 : 0), 1 - Math.exp(-dt * 5));
  beam.material.opacity = .07 + ctl.int * .05 + (ctl.climax ? .04 : 0);
  if (curtain) { curtain.open = lerp(curtain.open, ctl.curtain, 1 - Math.exp(-dt * 1.6)); const w = 4.6 * curtain.open; curtain.L.position.z = -2.5 - w; curtain.R.position.z = 2.5 + w; }
  for (let i = flowers.length - 1; i >= 0; i--) { const f = flowers[i], U = f.userData; if (f.position.y > U.land) { U.v.y -= 9.8 * dt; f.position.addScaledVector(U.v, dt); f.rotation.x += U.r.x * dt; f.rotation.z += U.r.y * dt; } else { f.position.y = U.land; } if (flowers.length > 40) { scene.remove(flowers[0]); flowers.shift(); } }
  directCamera(dt, ctl);
  if (composer && quality === 'high') composer.render(); else renderer.render(scene, camera);
};
S.clearFlowers = () => { for (const f of flowers) scene.remove(f); flowers.length = 0; };
S.shotName = () => dir.shot;
S.debugBand = () => band && { g: band.g.visible, li: +band.light.intensity.toFixed(1), M: Object.fromEntries(Object.entries(band.M).map(([k, F]) => { const w = new V3(); F.head.getWorldPosition(w); const sp = w.clone().project(camera); return [k, { vis: F.root.visible, head: w.toArray().map(x => +x.toFixed(2)), scr: [+sp.x.toFixed(2), +sp.y.toFixed(2), +sp.z.toFixed(3)] }]; })) };
S.debug = () => { const h = new V3(), f = new V3(0, 0, -1); pianist.head.getWorldPosition(h); const q = new T3.Quaternion(); pianist.head.getWorldQuaternion(q); f.applyQuaternion(q); const d = new V3(); camera.getWorldDirection(d); return { cam: camera.position.toArray().map(v => +v.toFixed(2)), camDir: d.toArray().map(v => +v.toFixed(2)), head: h.toArray().map(v => +v.toFixed(2)), headFwd: f.toArray().map(v => +v.toFixed(2)) }; };
window.SC3 = S;
})();
