/* «Маэстро»: управление концертом, режимы игры, учёба, гастроли, запись видео. Нужны MU, AU, SC3. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => { t = Math.max(0, t); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };
function toast(t, ms = 3800) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, ms); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- Пьесы общественного достояния ---------- */
function build(tempo, parts) { const b = 60 / tempo, out = []; for (const [seq, vel] of parts) { let t = 0; for (const [p, d] of seq) { if (p !== null) for (const q of [].concat(p)) out.push([+(t * b + .3).toFixed(3), +(d * b * .95).toFixed(3), q, vel, 0]); t += d; } } return out.sort((a, b) => a[0] - b[0] || a[2] - b[2]); }
const ODE = build(100, [
  [[[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2], [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, .5], [60, 2], [62, 1], [62, 1], [64, 1], [60, 1], [62, 1], [64, .5], [65, .5], [64, 1], [60, 1], [62, 1], [64, .5], [65, .5], [64, 1], [62, 1], [60, 1], [62, 1], [55, 2], [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, .5], [60, 2]], .8],
  [[[[48, 52, 55], 4], [[43, 50, 53], 4], [[48, 52, 55], 4], [[43, 50, 55], 2], [[43, 50, 53], 2], [[48, 52, 55], 4], [[43, 50, 53], 4], [[48, 52, 55], 4], [[43, 50, 53], 2], [[48, 52, 55], 2], [[43, 50, 53], 4], [[48, 52, 55], 4], [[43, 50, 53], 4], [[43, 47, 50], 4], [[48, 52, 55], 4], [[43, 50, 53], 4], [[48, 52, 55], 4], [[43, 50, 53], 2], [[48, 52, 55], 2]], .45]]);
const ELISE = build(150, [
  [[[76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1], [null, .5], [60, .5], [64, .5], [69, .5], [71, 1], [null, .5], [64, .5], [68, .5], [71, .5], [72, 1], [null, .5], [64, .5], [76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1], [null, .5], [60, .5], [64, .5], [69, .5], [71, 1], [null, .5], [64, .5], [72, .5], [71, .5], [69, 2], [null, .5], [71, .5], [72, .5], [74, .5], [76, 1.5], [67, .5], [77, .5], [76, .5], [74, 1.5], [65, .5], [76, .5], [74, .5], [72, 1.5], [64, .5], [74, .5], [72, .5], [71, 1], [null, .5], [64, .5], [76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1], [null, .5], [60, .5], [64, .5], [69, .5], [71, 1], [null, .5], [64, .5], [72, .5], [71, .5], [69, 2]], .75],
  [[[null, 4], [45, .5], [52, .5], [57, .5], [null, 1.5], [40, .5], [52, .5], [56, .5], [null, 1.5], [45, .5], [52, .5], [57, .5], [null, 4.5], [45, .5], [52, .5], [57, .5], [null, 1.5], [40, .5], [52, .5], [56, .5], [null, 1.5], [45, .5], [52, .5], [57, .5], [null, 1.5], [48, .5], [55, .5], [60, .5], [null, 1.5], [43, .5], [55, .5], [59, .5], [null, 1.5], [45, .5], [52, .5], [57, .5], [null, 1.5], [40, .5], [52, .5], [64, .5], [null, 4.5], [45, .5], [52, .5], [57, .5], [null, 1.5], [40, .5], [52, .5], [56, .5], [null, 1.5], [45, .5], [52, .5], [57, .5]], .5]]);
const MINUET = build(126, [
  [[[74, 1], [67, .5], [69, .5], [71, .5], [72, .5], [74, 1], [67, 1], [67, 1], [76, 1], [72, .5], [74, .5], [76, .5], [78, .5], [79, 1], [67, 1], [67, 1], [72, 1], [74, .5], [72, .5], [71, .5], [69, .5], [71, 1], [72, .5], [71, .5], [69, .5], [67, .5], [66, 1], [67, .5], [69, .5], [71, .5], [67, .5], [69, 3], [74, 1], [67, .5], [69, .5], [71, .5], [72, .5], [74, 1], [67, 1], [67, 1], [76, 1], [72, .5], [74, .5], [76, .5], [78, .5], [79, 1], [67, 1], [67, 1], [72, 1], [74, .5], [72, .5], [71, .5], [69, .5], [71, 1], [72, .5], [71, .5], [69, .5], [67, .5], [69, 1], [71, .5], [69, .5], [67, .5], [66, .5], [67, 3]], .75],
  [[[[55, 59, 62], 2], [57, 1], [59, 3], [60, 3], [59, 3], [57, 3], [55, 3], [62, 1], [59, 1], [55, 1], [62, 1], [50, 1], [54, 1], [[55, 59, 62], 2], [57, 1], [59, 3], [60, 3], [59, 3], [57, 3], [55, 3], [60, 1], [62, 1], [50, 1], [55, 2], [43, 1]], .5]]);
const DEMOS = [
  { id: 'd-ode', name: 'Ода к радости — Л. ван Бетховен', notes: ODE, meta: { bpm: 100, meter: 4, t0: .3 } },
  { id: 'd-elise', name: 'К Элизе, начало — Л. ван Бетховен', notes: ELISE, meta: { bpm: 150, meter: 3, t0: .7 } },
  { id: 'd-minuet', name: 'Менуэт соль мажор — из нотной тетради А. М. Бах', notes: MINUET, meta: { bpm: 126, meter: 3, t0: .3 } },
];
for (const d of DEMOS) d.dur = MU.songEnd(d.notes) + 1.5;

/* ---------- Состояние и прогресс ---------- */
const KEY = 'maestro-v2';
let ST = { v: 2, songs: [], bandVol: 70, origVol: 0, fame: 0, money: 60, venue: 0, instr: 1, char: 'maestro', owned: { instr: [0, 1], chars: ['maestro'] }, best: {}, concerts: 0, history: [], reviews: [], cur: 'd-ode', style: 'romantic', voice: false, quality: 'high', intro: true };
try { const t = localStorage.getItem(KEY); if (t) { const o = JSON.parse(t); if (o && o.v === 2) ST = Object.assign(ST, o); } else { const o = JSON.parse(localStorage.getItem('maestro-v1') || 'null'); if (o && Array.isArray(o.songs)) { ST.songs = o.songs.map(s => Object.assign(s, { notes: s.notes.map(n => [n[0], n[1], n[2], n[3], 0]) })); ST.fame = o.fame || 0; } } } catch (e) {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { toast('Память браузера заполнена: удалите старые пьесы в списке'); } }
const allSongs = () => [...DEMOS, ...ST.songs], songById = id => allSongs().find(s => s.id === id) || DEMOS[0];
const ORIG = {};
const VEN = [
  { fame: 0, seats: 7, price: 2 }, { fame: 10, seats: 16, price: 6 }, { fame: 60, seats: 90, price: 12 }, { fame: 150, seats: 150, price: 20 }, { fame: 300, seats: 200, price: 35 }, { fame: 600, seats: 240, price: 60 },
];
const SHOP = { instr: [{ price: 0 }, { price: 0 }, { price: 1500 }], chars: { maestro: 0, diva: 600, jazz: 900 } };

/* ---------- Распознавание MP3 ---------- */
let bp = null, cancelProc = false;
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('не загрузился ' + src)); document.head.appendChild(s); }); }
function cleanNotes(raw) {
  const ns = raw.filter(n => n.a >= .35 && n.d >= .08 && n.p >= 21 && n.p <= 108).sort((a, b) => a.t - b.t), keep = [];
  for (let i = 0; i < ns.length; i++) { const n = ns[i]; let bad = false; for (let j = Math.max(0, i - 40); j < Math.min(ns.length, i + 40); j++) { const m = ns[j]; if (m === n) continue; const iv = n.p - m.p; if ((iv === 12 || iv === 19 || iv === 24 || iv === 28 || iv === 31 || iv === 36) && m.t - .08 <= n.t && n.t <= m.t + m.d && n.a < m.a) { bad = true; break; } } if (!bad) keep.push(Object.assign({}, n)); }
  const out = [], last = {};
  for (const n of keep) { const p = last[n.p]; if (p && n.t < p.t + p.d + .03 && n.t - p.t > .12 && n.a < p.a * .95) { p.d = Math.max(p.d, n.t + n.d - p.t); continue; } out.push(n); last[n.p] = n; }
  const res = [];
  for (const n of out) { const live = res.filter(q => q[0] <= n.t && q[0] + q[1] > n.t); if (live.length >= 8) { const w = live.reduce((a, b) => a[3] < b[3] ? a : b); if (w[3] < n.a) w[1] = Math.max(.05, n.t - w[0]); else continue; } res.push([+n.t.toFixed(3), +n.d.toFixed(3), n.p, +clamp((n.a - .3) / .6, .25, 1).toFixed(2), +n.b.toFixed(2)]); }
  return res;
}
/* ---------- Музыка песни без голоса («группа») — хранится на устройстве (IndexedDB), 32 кГц, 16 бит ---------- */
const IDB = (() => { let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('maestro', 1); r.onupgradeneeded = () => r.result.createObjectStore('backing'); r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); }; }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction('backing', mode), q = fn(t.objectStore('backing')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  return { put: (k, v) => tx('readwrite', st => st.put(v, k)), get: k => tx('readonly', st => st.get(k)), del: k => tx('readwrite', st => st.delete(k)), clear: () => tx('readwrite', st => st.clear()) };
})();
const BAND = {};
async function saveBacking(id, bk) {
  const sr = 32000, src = new AudioBuffer({ numberOfChannels: 2, length: bk.L.length, sampleRate: bk.sr }); src.copyToChannel(bk.L, 0); src.copyToChannel(bk.R, 1);
  const off = new OfflineAudioContext(2, Math.ceil(bk.L.length * sr / bk.sr), sr), s = off.createBufferSource(); s.buffer = src; s.connect(off.destination); s.start();
  const out = await off.startRendering(), q = ch => { const f = out.getChannelData(ch), a = new Int16Array(f.length); for (let i = 0; i < f.length; i++) a[i] = clamp(Math.round(f[i] * 32767), -32768, 32767); return a; };
  BAND[id] = out; await IDB.put(id, { sr, L: q(0), R: q(1) });
}
async function loadBacking(id) {
  if (BAND[id]) return BAND[id]; let v = null; try { v = await IDB.get(id); } catch (e) {} if (!v) return null;
  const b = new AudioBuffer({ numberOfChannels: 2, length: v.L.length, sampleRate: v.sr }); for (const [ch, a] of [[0, v.L], [1, v.R]]) { const f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 32768; b.copyToChannel(f, ch); }
  BAND[id] = b; return b;
}
/* с группой пианист не дублирует бас: левая рука без нот ниже до малой октавы и тише, мелодия чуть громче */
const MIDIB = {};
/* что играет с пианистом: 'rec' — музыка песни без голоса, 'orig' — исходная запись, 'synth' — синтезатор, null — никто */
function bandMode() {
  if (!PL.song || (ST.bandVol ?? 70) <= 3) return null; const pref = ST.bandSrc || 'auto', id = PL.song.id;
  if (pref === 'off') return null;
  if (mode === 'game' || mode === 'keys') return PL.band ? 'synth' : null; /* в игре и «Клавишах» — синтезатор: он может ждать и замедляться */
  if (pref === 'orig' && ORIG[id] && rate() === 1) return 'orig';
  if ((pref === 'auto' || pref === 'rec') && PL.song.band && BAND[id] && rate() === 1) return 'rec';
  return PL.band ? 'synth' : null;
}
const bandOn = () => !!bandMode();
const audible = (n, band) => !(band && !n[4] && n[2] < 48);
const bandVel = (n, band) => band ? (n[4] ? Math.min(1, n[3] * 1.15) : n[3] * .7) : n[3];

/* нейросеть нот Basic Pitch: загрузка (общая для быстрого и точного разбора) */
async function ensureBP(status) {
  if (!window.BP) { status('Загружаю нейросеть нот…'); await loadScript('lib/bp.js'); }
  if (!window.BP_MODEL) await loadScript('lib/model.js');
  if (!bp) { try { await BP.tf.setBackend('webgl'); } catch (e) { await BP.tf.setBackend('cpu'); } await BP.tf.ready();
    const bin = atob(BP_WEIGHTS), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); bp = new BP.BasicPitch(BP.tf.loadGraphModel(BP.tf.io.fromMemory(Object.assign({}, BP_MODEL, { weightData: buf.buffer })))); }
}
/* ноты куска музыки (Float32Array, 22 050 Гц): [{t, d, p, a}], t — от начала песни */
async function bpSegment(f32, sr, t0, progress) {
  await ensureBP(() => {});
  const ab = new AudioBuffer({ numberOfChannels: 1, length: f32.length, sampleRate: sr }); ab.copyToChannel(f32, 0);
  const frames = [], onsets = [], contours = [];
  await bp.evaluateModel(ab, (f, o, c) => { frames.push(...f); onsets.push(...o); contours.push(...c); }, p => { if (cancelProc) throw new Error('cancel'); progress && progress(p); });
  return BP.noteFramesToTime(BP.outputToNotesPoly(frames, onsets, .5, .3, 11)).map(n => ({ t: t0 + n.startTimeSeconds, d: n.durationSeconds, p: n.pitchMidi, a: n.amplitude }));
}

/* Точный разбор: голос отдельно (js/deep.js). Долго, зато мелодия чистая даже в танцевальной музыке. */
/* список шагов разбора: готово ✓, сейчас ●, впереди ○ */
function procSteps(names) { const ol = $('#procSteps'); if (!names) { ol.hidden = true; return () => {}; } ol.hidden = false; ol.innerHTML = names.map(n => `<li>${esc(n)}</li>`).join('');
  return i => [...ol.children].forEach((li, k) => { li.className = k < i ? 'done' : k === i ? 'cur' : ''; }); }
async function deepParse(file, dec) {
  const P = $('#proc'), bar = $('#procBar'), txt = $('#procText'); P.hidden = false;
  $('#procNote').textContent = 'Нейросети работают прямо на устройстве, в интернет ничего не уходит. Экран не гаснет; разбор можно отменить.';
  const step = procSteps(['Готовлю звук', 'Загружаю нейросеть для голоса', 'Отделяю голос от музыки', 'Доли, аккорды, мелодия и бас', 'Партии инструментов там, где голос молчит', 'Сохраняю музыку песни']);
  let res;
  try { res = window.__lastDeep = await DEEP.run(dec, { status: t => { txt.textContent = t; }, progress: (p, t) => { bar.style.width = (p * 100).toFixed(1) + '%'; if (t) txt.textContent = t; }, cancelled: () => cancelProc, transcribe: bpSegment, step }); }
  catch (e) { if (e && e.message === 'cancel') throw e; console.error(e); toast('Точный разбор на этом устройстве не запустился — делаю быстрый'); return false; } /* старый WebView, нет WebAssembly и т. п. */
  if (res.info.vocRatio < .08 || res.info.melody < 12) return false; /* голоса нет (фортепиано, инструментал) — дальше быстрый разбор */
  const id = 'u' + Date.now().toString(36), name = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').slice(0, 80);
  step(5); txt.textContent = 'Сохраняю музыку песни для игры с группой…'; bar.style.width = '99%';
  let band = res.band; try { await saveBacking(id, res.backing); } catch (e) { console.error(e); band = null; toast('Не хватило места, чтобы сохранить музыку песни: пианист будет играть один'); }
  ST.songs.unshift({ id, name, notes: res.notes, meta: res.meta, deep: 1, band, dur: +dec.duration.toFixed(2) }); ORIG[id] = dec; save();
  ST.style = 'orig'; $('#style').value = 'orig'; /* у точного разбора своя партия для двух рук — «как в записи» */
  P.hidden = true; selectSong(id);
  toast(`Готово: мелодия ${res.info.melody} нот, темп ${res.info.bpm}, ${res.info.key}. Нажмите ▶`);
  return true;
}
function askParse(dur) {
  const m1 = Math.max(1, Math.round(dur / 60)), m2 = Math.max(2, Math.round(dur * 2 / 60));
  return new Promise(res => {
    showModal(`<h2>Как разобрать песню?</h2><div class="list">
      <div class="item wrap"><div class="grow"><b>Точно: голос отдельно</b><small>Нейросеть отделяет голос от музыки: пианист играет мелодию голоса, а с ним звучит сама музыка песни — барабаны, бас, флейта, всё кроме голоса. Лучше для песен с барабанами и синтезаторами. На телефоне около ${m1}–${m2} мин.</small></div><button class="btn" data-parse="deep">Точно</button></div>
      <div class="item wrap"><div class="grow"><b>Быстро: всё сразу</b><small>Одна нейросеть слушает всю запись. Хорошо для фортепиано, гитары и спокойных песен, быстрее в 2–3 раза.</small></div><button class="btn ghost" data-parse="fast">Быстро</button></div></div>
      <label class="chk"><input type="checkbox" id="parseRemember"> запомнить выбор (поменять можно в настройках ⚙)</label>
      <div class="row"><button class="btn ghost" data-close="1">Отмена</button></div>`);
    const m = $('#modal'), h = e => { const b = e.target.closest('[data-parse],[data-close]'); if (!b) return; e.stopPropagation(); m.removeEventListener('click', h, true); const v = b.dataset.parse || null; if (v && $('#parseRemember') && $('#parseRemember').checked) { ST.parse = v; save(); } m.hidden = true; res(v); };
    m.addEventListener('click', h, true);
  });
}
async function transcribe(file) {
  stopAll(); cancelProc = false; const P = $('#proc'), bar = $('#procBar'), txt = $('#procText'); P.hidden = false; bar.style.width = '2%';
  try {
    const ctx = AU.ensure(); txt.textContent = 'Читаю файл «' + file.name + '»…';
    const dec = await ctx.decodeAudioData(await file.arrayBuffer());
    if (dec.duration > 420) throw new Error('Запись длиннее 7 минут. Возьмите фрагмент покороче.');
    let how = ST.parse || 'ask';
    if (how === 'ask') { P.hidden = true; how = await askParse(dec.duration); if (!how) return; P.hidden = false; }
    if (how === 'deep') { if (await deepParse(file, dec)) return; txt.textContent = 'Голоса в записи почти нет — разбираю всё сразу…'; await new Promise(r => setTimeout(r, 900)); }
    txt.textContent = 'Готовлю звук (' + fmt(dec.duration) + ')…'; bar.style.width = '5%';
    const off = new OfflineAudioContext(1, Math.ceil(dec.duration * 22050), 22050), src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
    const mono = await off.startRendering();
    const fstep = procSteps(['Готовлю звук', 'Загружаю нейросеть нот', 'Слушаю и записываю ноты', 'Темп, аккорды и мелодия']); fstep(1); $('#procNote').textContent = 'Нейросеть слушает запись прямо на устройстве, в интернет ничего не уходит.';
    await ensureBP(t => { txt.textContent = t; }); fstep(2);
    const frames = [], onsets = [], contours = [], t0 = performance.now();
    await bp.evaluateModel(mono, (f, o, c) => { frames.push(...f); onsets.push(...o); contours.push(...c); }, p => { if (cancelProc) throw new Error('cancel'); bar.style.width = (8 + p * 86).toFixed(1) + '%'; const el = (performance.now() - t0) / 1000, left = p > .03 ? el / p - el : 0; txt.textContent = 'Слушаю и записываю ноты: ' + Math.round(p * 100) + '%' + (left > 2 ? ' · осталось около ' + Math.ceil(left) + ' с' : ''); });
    fstep(3); txt.textContent = 'Ищу темп, аккорды и мелодию…'; bar.style.width = '96%'; await new Promise(r => setTimeout(r, 30));
    const raw = BP.noteFramesToTime(BP.addPitchBendsToNoteEvents(contours, BP.outputToNotesPoly(frames, onsets, .5, .3, 11)));
    const notes = cleanNotes(raw.map(n => { const pb = n.pitchBends || []; let b = 0; if (pb.length > 2) { const m = pb.reduce((a, c) => a + c, 0) / pb.length; b = clamp(Math.sqrt(pb.reduce((a, c) => a + (c - m) ** 2, 0) / pb.length) / 3 / .5, 0, 1); } return { p: n.pitchMidi, t: n.startTimeSeconds, d: n.durationSeconds, a: n.amplitude, b }; }));
    if (notes.length < 4) throw new Error('В записи не нашлось нот. Попробуйте запись, где громче слышна мелодия.');
    const id = 'u' + Date.now().toString(36), name = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').slice(0, 80);
    ST.songs.unshift({ id, name, notes, dur: +dec.duration.toFixed(2) }); ORIG[id] = dec; save();
    P.hidden = true; selectSong(id); const A = MU.analyze(PL.song);
    toast(`Готово: ${notes.length} нот, темп около ${A.bpm}, ${A.key.name}. Нажмите ▶`);
  } catch (e) { P.hidden = true; if (e && e.message === 'cancel') toast('Разбор отменён'); else { console.error(e); toast('Не получилось: ' + (e && e.message ? e.message : 'неизвестная ошибка')); } }
}

/* ---------- MIDI: готовые ноты, распознавание не нужно ---------- */
function parseMidi(buf) {
  const d = new DataView(buf); let p = 0;
  const str = n => { let r = ''; for (let i = 0; i < n; i++) r += String.fromCharCode(d.getUint8(p + i)); p += n; return r; };
  const u32 = () => { const v = d.getUint32(p); p += 4; return v; }, u16 = () => { const v = d.getUint16(p); p += 2; return v; };
  const vlq = () => { let v = 0, b; do { b = d.getUint8(p++); v = v * 128 + (b & 127); } while (b & 128); return v; };
  if (d.byteLength < 14 || str(4) !== 'MThd') throw new Error('это не MIDI-файл');
  const hl = u32(); u16(); const ntr = u16(), div = u16(); p += hl - 6;
  if (div & 0x8000) throw new Error('MIDI со временем SMPTE не поддерживается');
  const tempos = [[0, 500000]], sigs = [], evs = [], prog = new Array(16).fill(0); let title = '';
  for (let tr = 0; tr < ntr && p + 8 <= d.byteLength; tr++) {
    const id = str(4), len = u32(), end = Math.min(p + len, d.byteLength); if (id !== 'MTrk') { p = end; continue; }
    let tick = 0, run = 0; const on = new Map();
    while (p < end) {
      tick += vlq(); let st = d.getUint8(p);
      if (st & 128) p++; else st = run;
      if (st === 0xff) { const ty = d.getUint8(p++), l = vlq(); if (ty === 0x51 && l === 3) tempos.push([tick, d.getUint8(p) * 65536 + d.getUint8(p + 1) * 256 + d.getUint8(p + 2)]); else if (ty === 0x58 && l >= 2) sigs.push([tick, d.getUint8(p)]); else if (ty === 3 && !title && tr < 2) { let t = ''; for (let i = 0; i < l; i++) t += String.fromCharCode(d.getUint8(p + i)); title = t.trim(); } p += l; continue; }
      if (st === 0xf0 || st === 0xf7) { p += vlq(); continue; }
      if (!(st & 128)) throw new Error('файл MIDI повреждён');
      run = st; const ty = st & 0xf0, ch = st & 15, a = d.getUint8(p++), b = ty === 0xc0 || ty === 0xd0 ? 0 : d.getUint8(p++);
      if (ty === 0xc0) { prog[ch] = a; continue; }
      if (ty !== 0x80 && ty !== 0x90) continue;
      const k = ch * 128 + a;
      if (ty === 0x90 && b > 0) { if (!on.has(k)) on.set(k, []); on.get(k).push([tick, b]); }
      else { const q = on.get(k); if (q && q.length) { const [t0, v] = q.shift(); evs.push([t0, tick, a, v, tr, ch, prog[ch] || 0]); } }
    }
    p = end;
  }
  if (!evs.some(e => e[5] !== 9)) throw new Error('в файле нет нот (или только ударные)');
  /* кому что: пианисту — фортепианные партии; если их мало — партия мелодии; остальное (и ударные) — группе на синтезаторе */
  const mel = evs.filter(e => e[5] !== 9), pianoEv = mel.filter(e => e[6] < 8), chans = [...new Set(mel.map(e => e[5]))];
  let toPiano;
  if (pianoEv.length >= mel.length * .2) toPiano = e => e[5] !== 9 && e[6] < 8;
  else { const score = ch => { const q = mel.filter(e => e[5] === ch).sort((x, y) => x[0] - y[0]); if (q.length < 8) return -1; const mp = q.reduce((a, e) => a + e[2], 0) / q.length; let mono = 0; for (let i = 1; i < q.length; i++) if (q[i][0] >= q[i - 1][1] - 10) mono++; return mp >= 55 ? mp * (mono / q.length) : -1; };
    const best = chans.reduce((a, c) => score(c) > score(a) ? c : a, chans[0]); toPiano = e => e[5] === best; }
  const bandEv = evs.filter(e => !toPiano(e)); evs.splice(0, evs.length, ...evs.filter(toPiano));
  tempos.sort((a, b) => a[0] - b[0]);
  const sec = t => { let s = 0, lt = 0, us = 500000; for (const [tk, u] of tempos) { if (tk > t) break; s += (tk - lt) * us / div / 1e6; lt = tk; us = u; } return s + (t - lt) * us / div / 1e6; };
  evs.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const usAt = t => { let us = 500000; for (const [tk, u] of tempos) { if (tk > t) break; us = u; } return us; };
  const bpm = 60e6 / usAt(evs[0][0]), num = sigs.length ? sigs[0][1] : 4, meter = num % 3 === 0 ? 3 : 4;
  /* руки: если нотных дорожек ровно две — верхняя правая; иначе делим по до первой октавы */
  const trs = [...new Set(evs.map(e => e[4]))], mean = tr => { const q = evs.filter(e => e[4] === tr); return q.reduce((a, e) => a + e[2], 0) / q.length; };
  const rightTr = trs.length === 2 ? (mean(trs[0]) > mean(trs[1]) ? trs[0] : trs[1]) : -1;
  const bar = 60 / bpm * meter, first = sec(evs[0][0]), shift = .5 - (first > bar * 2 ? Math.floor(first / bar) * bar : 0);
  const notes = evs.map(([a, b, pt, v, tr]) => { const t = sec(a); return [+(t + shift).toFixed(3), +Math.max(.05, sec(b) - t).toFixed(3), pt, +clamp(v / 127, .15, 1).toFixed(2), 0, rightTr >= 0 ? (tr === rightTr ? 1 : 0) : (pt >= 60 ? 1 : 0)]; });
  const band = bandEv.map(([a, b, pt, v, tr, ch, pg]) => { const t = sec(a); return [+(t + shift).toFixed(3), +Math.max(.05, sec(b) - t).toFixed(3), pt, +clamp(v / 127, .15, 1).toFixed(2), ch, pg]; }).sort((x, y) => x[0] - y[0]);
  return { notes, band, title, meta: { bpm: +clamp(bpm, 30, 260).toFixed(4), meter, t0: .5 } };
}
async function loadMidi(file) {
  stopAll();
  try {
    const m = parseMidi(await file.arrayBuffer());
    const id = 'm' + Date.now().toString(36), name = (file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ') || m.title || 'MIDI').slice(0, 80);
    if (m.band.length) { MIDIB[id] = m.band; try { await IDB.put('mb-' + id, m.band); } catch (e) {} }
    ST.songs.unshift({ id, name, notes: m.notes, meta: m.meta, midi: 1, midiBand: m.band.length, dur: +(Math.max(MU.songEnd(m.notes), MU.songEnd(m.band)) + 1.5).toFixed(2) }); save();
    selectSong(id); const A = MU.analyze(PL.song);
    toast(`MIDI загружен: у пианиста ${m.notes.length} нот${m.band.length ? `, у группы ${m.band.length}` : ''}, темп ${Math.round(m.meta.bpm)}, ${A.key.name}. Нажмите ▶`);
  } catch (e) { console.error(e); toast('Не получилось открыть MIDI: ' + (e && e.message ? e.message : 'неизвестная ошибка')); }
}
const isMidi = f => /\.(mid|midi|kar)$/i.test(f.name) || /midi/i.test(f.type);
const openFile = f => isMidi(f) ? loadMidi(f) : transcribe(f);

/* Запись партии в MIDI: доли выпрямляются в ровный темп, правая и левая рука — отдельные дорожки. */
function midiBytes() {
  const A = PL.A, N = PL.arr.notes, B = A.beats, TPB = 480;
  const toBeat = t => { const i = MU.beatIdx(A, t), a = B[i], b = B[i + 1] || a + A.period; return i + (t - a) / (b - a); };
  const minB = Math.min(...N.map(n => toBeat(n[0])), ...(PL.band ? PL.band.ev.slice(0, 50).map(e => toBeat(e[1])) : [])), origin = A.barOff + Math.floor((minB - A.barOff) / A.meter) * A.meter, tick = t => Math.max(0, Math.round((toBeat(t) - origin) * TPB));
  const vlq = v => { const o = [v & 127]; while ((v >>= 7)) o.unshift((v & 127) | 128); return o; }, txt = s => Array.from(unescape(encodeURIComponent(s))).map(c => c.charCodeAt(0));
  const track = evs => { evs.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const d = []; let last = 0; for (const [t, , bytes] of evs) { d.push(...vlq(t - last), ...bytes); last = t; } d.push(0, 0xff, 0x2f, 0); return [0x4d, 0x54, 0x72, 0x6b, (d.length >>> 24) & 255, (d.length >>> 16) & 255, (d.length >>> 8) & 255, d.length & 255, ...d]; };
  const us = Math.round(60e6 / (60 / A.period)), name = txt(PL.song.name.slice(0, 60));
  const t0 = track([[0, 0, [0xff, 0x03, ...vlq(name.length), ...name]], [0, 1, [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]], [0, 2, [0xff, 0x58, 4, A.meter, 2, 24, 8]]]);
  const hand = h => { const ev = []; for (const n of N) { if ((n[4] ? 1 : 0) !== h) continue; const a = tick(n[0]), b = Math.max(a + 10, tick(n[0] + n[1])), v = clamp(Math.round(n[3] * 127), 1, 127); ev.push([a, 1, [0x90 | h, n[2], v]], [b, 0, [0x80 | h, n[2], 0]]); } return track(ev); };
  /* группа: ударные на 10-м канале, остальные голоса — своими инструментами General MIDI */
  const extra = []; if (PL.band && (ST.bandSrc || 'auto') !== 'off') {
    const DR = { kick: 36, snare: 38, clap: 39, hat: 42, ohat: 46, crash: 49, ride: 51, tom: 45 }, PROG = { bass: 33, pad: 89, strings: 48, flute: 73, lead: 81, brass: 61, pluck: 25, piano: 0 }, E = PL.band.ev;
    const dr = []; for (const e of E) if (e[0] === 'd' && DR[e[2]]) { const a = tick(e[1]), v = clamp(Math.round(e[3] * 127), 1, 127); dr.push([a, 1, [0x99, DR[e[2]], v]], [a + 60, 0, [0x89, DR[e[2]], 0]]); }
    if (dr.length) extra.push(track(dr));
    let ch = 2; for (const voice of Object.keys(PROG)) { const ns = E.filter(e => e[0] === 'n' && e[5] === voice); if (!ns.length || ch > 15) continue; if (ch === 9) ch++; const ev = [[0, -1, [0xc0 | ch, PROG[voice]]]];
      for (const e of ns) { const a = tick(e[1]), b = Math.max(a + 10, tick(e[1] + e[2])), v = clamp(Math.round(e[4] * 127), 1, 127); ev.push([a, 1, [0x90 | ch, e[3], v]], [b, 0, [0x80 | ch, e[3], 0]]); } extra.push(track(ev)); ch++; }
  }
  const nTr = 3 + extra.length, body = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, nTr, TPB >> 8, TPB & 255, ...t0, ...hand(1), ...hand(0), ...extra.flat()];
  return new Uint8Array(body);
}
function saveMidi() {
  if (!PL.arr || !PL.arr.notes.length) return; const bytes = midiBytes(), name = (PL.song.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'maestro') + ' (' + (MU.STYLES[ST.style] || '').toLowerCase() + ').mid';
  const A = window.MaestroApp;
  if (A && A.saveFile) { let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); toast(A.saveFile(name, 'audio/midi', btoa(bin)) ? 'MIDI сохранён в «Загрузки/Маэстро»: ' + name : 'Не удалось сохранить MIDI'); return; }
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' }));
  showModal(`<h2>MIDI готов</h2><p class="muted">${esc(name)} — партия обеих рук в стиле «${esc(MU.STYLES[ST.style])}». Его можно открыть в нотном редакторе, в программе для обучения игре или снова здесь, кнопкой «MP3».</p><p><a class="btn" href="${url}" download="${esc(name)}">Сохранить MIDI</a></p><div class="row"><button class="btn ghost" data-close="1">Закрыть</button></div>`);
}

/* ---------- Воспроизведение ---------- */
let mode = 'concert';
const PL = { fx: [], playing: false, t0ctx: 0, t0: 0, tempo: 1, next: 0, song: null, arr: null, origSrc: null, listened: 0, loopA: null, loopB: null, hands: 'both' };
const songTime = () => {
  if (!PL.playing) return PL.t0; const t = (AU.ctx.currentTime - PL.t0ctx) * PL.tempo * (PL.arr ? PL.arr.tempoK : 1) + PL.t0;
  if (keysG && keysG.wait) { const nx = keysG.notes.find(n => !n.hit); if (nx && t > nx.t) return nx.t; } /* «ждать нажатия»: дальше ноты время не идёт */
  return t;
};
const songDur = () => PL.song ? (PL.song.dur || MU.songEnd(PL.song.notes) + 1) : 0;
function firstIdx(notes, t) { let lo = 0, hi = notes.length; while (lo < hi) { const m = (lo + hi) >> 1; if (notes[m][0] < t) lo = m + 1; else hi = m; } return lo; }
function rearrange() { if (!PL.song) return; PL.arr = MU.arrange(PL.song, ST.style, ST.voice); PL.A = PL.arr.A; try { PL.band = MU.bandParts(PL.song, PL.A, MIDIB[PL.song.id]); if (AU.ctx) for (const v of new Set(PL.band.ev.filter(e => e[0] === 'n').map(e => e[5]))) AU.loadBandVoice(v); } catch (e) { console.error(e); PL.band = null; } }
function selectSong(id) { stopAll(); PL.song = songById(id); ST.cur = PL.song.id; save(); rearrange(); PL.t0 = 0; PL.listened = 0; PL.loopA = PL.loopB = null; ui(); if (PL.song.band && !BAND[id]) loadBacking(id).then(b => { if (b && PL.song && PL.song.id === id) ui(); }); if (PL.song.midiBand && !MIDIB[id]) IDB.get('mb-' + id).then(v => { if (v) { MIDIB[id] = v; if (PL.song && PL.song.id === id) { rearrange(); ui(); } } }).catch(() => {}); }
let schedTimer = null;
/* группа на синтезаторе: события до горизонта hz (время песни) */
function bandTick(hz, r) {
  if (!PL.band || bandMode() !== 'synth' || !AU.ctx) return; const E = PL.band.ev, ctx = AU.ctx;
  while (PL.bNext < E.length && E[PL.bNext][1] < hz) { const e = E[PL.bNext], when = PL.t0ctx + (e[1] - PL.t0) / r; if (when >= ctx.currentTime - LATE) { if (e[0] === 'd') AU.drum(e[2], Math.max(when, ctx.currentTime), e[3]); else AU.syn(e[5], e[3], Math.max(when, ctx.currentTime), e[2] / r, e[4]); } PL.bNext++; }
}
const bandStart = t => { PL.bNext = 0; if (!PL.band) return; const E = PL.band.ev; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m][1] < t - .02) lo = m + 1; else hi = m; } PL.bNext = lo; setOrigVol(); };
/* Метроном: щелчок на каждую долю, на сильную — выше. */
function metroTick(hz) {
  if (!ST.metro || !PL.A || !AU.ctx) return; const B = PL.A.beats, ctx = AU.ctx, A = PL.A;
  while (PL.mNext < B.length && B[PL.mNext] < hz) { const b = B[PL.mNext], when = PL.t0ctx + (b - PL.t0) / rate(); if (b >= PL.t0 - .01 && when >= ctx.currentTime - .05) AU.click(Math.max(when, ctx.currentTime), ((PL.mNext - A.barOff) % A.meter + A.meter) % A.meter === 0); PL.mNext++; }
}
/* Ноты ставятся в звуковую очередь на 0,6 с вперёд: если телефон долго рисует кадр, звук всё равно идёт ровно.
   Опоздавшие ноты (до 0,25 с) играются сразу, а не выбрасываются. */
const LOOK = .6, LATE = .25;
const rate = () => PL.tempo * (PL.arr ? PL.arr.tempoK : 1);
async function startPlayback() {
  const ctx = AU.ensure(); try { await AU.load(); } catch (e) { toast('Не загрузились звуки рояля: ' + e.message); return false; }
  if (PL.t0 >= songDur() - .05) PL.t0 = 0;
  PL.playing = true; PL.t0ctx = ctx.currentTime + .06; PL.next = firstIdx(PL.arr.notes, PL.t0); PL.mNext = MU.beatIdx(PL.A, Math.max(0, PL.t0 - .01)) + (PL.t0 > PL.A.beats[0] + .02 ? 1 : 0); bandStart(PL.t0);
  startOrig(); clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule(); ui(); return true;
}
function startOrig() { stopOrig(); const bm = bandMode(), buf = bm === 'rec' ? BAND[PL.song.id] : bm === 'orig' ? ORIG[PL.song.id] : null; if (!buf || rate() !== 1) return; const s = AU.ctx.createBufferSource(); s.buffer = buf; s.connect(AU.origGain()); s.start(PL.t0ctx, Math.min(Math.max(0, PL.t0), buf.duration - .01)); PL.origSrc = s; setOrigVol(); }
function stopOrig() { if (PL.origSrc) { try { PL.origSrc.stop(); } catch (e) {} PL.origSrc = null; } }
function setOrigVol() { if (!AU.ctx) return; const v = (+$('#orig').value / 100) ** 2; AU.origGain().gain.value = v * (PL.song && PL.song.band ? .9 : 1); AU.synthVol(v * .9); }
const hasBand = () => !!(PL.song && PL.song.band && BAND[PL.song.id]);
function schedule() {
  if (!PL.playing) return; const now = songTime(), r = rate(), hz = now + LOOK * r, N = PL.arr.notes, ctx = AU.ctx, band = bandOn();
  while (PL.next < N.length && N[PL.next][0] < hz) {
    const n = N[PL.next], when = PL.t0ctx + (n[0] - PL.t0) / r;
    if (when >= ctx.currentTime - LATE && (PL.hands === 'both' || (PL.hands === 'R') === !!n[4]) && audible(n, band)) { const rel = MU.pedalUp(PL.arr.pedal, n[0] + n[1]); AU.note(n[2], Math.max(when, ctx.currentTime), n[1] / r, bandVel(n, band), PL.t0ctx + (rel - PL.t0) / r); }
    if (mode === 'concert') PL.fx.push([n[0], n[2], n[4], n[3]]);
    PL.next++;
  }
  metroTick(hz);
  bandTick(hz, r);
  PL.listened = Math.max(PL.listened, now);
  if (PL.loopB !== null && now >= PL.loopB) { seek(PL.loopA || 0); return; }
  if (now > songDur()) { if (mode === 'concert') beginFinale(); else { pausePlayback(); PL.t0 = 0; ui(); } }
}
function pausePlayback() { if (!PL.playing) return; PL.t0 = songTime(); PL.playing = false; clearInterval(schedTimer); AU.hush(); stopOrig(); PL.fx.length = 0; ui(); }
function stopAll() { pausePlayback(); if (game) endGame(true); if (keysG) endKeys(true); phase = 'idle'; show.curtain = 1; show.sit = 1; show.bow = 0; show.walk = 0; show.pos = [0, 0]; show.face = 0; $('#skipIntro').hidden = true; if (rec) stopRec(); }
function seek(t) { const was = PL.playing; pausePlayback(); PL.t0 = clamp(t, 0, songDur()); if (was) startPlayback(); else ui(); }

/* ---------- Выход артиста и финал ---------- */
let phase = 'idle', phT = 0;
const show = { curtain: 1, sit: 1, walk: 0, bow: 0, pos: [0, 0], face: 0, stand: 0, clap: 0 };
async function play() {
  if (mode === 'game') return startGame();
  if (mode === 'keys') return startKeys();
  AU.ensure(); try { await AU.load(); } catch (e) { toast('Не загрузились звуки рояля: ' + e.message); return; }
  if (mode === 'concert' && ST.intro && PL.t0 < .5 && phase === 'idle') { phase = 'intro'; phT = 0; show.curtain = SC3.VENUES[ST.venue].stage ? 0 : 1; $('#skipIntro').hidden = false; SC3.cut('wide', 30); SC3.clearFlowers(); ui(); return; }
  phase = 'play'; await startPlayback();
}
function introStep(dt) {
  phT += dt; const t = phT, st = SC3.VENUES[ST.venue].stage;
  show.curtain = st ? clamp((t - .3) / 2, 0, 1) : 1;
  const e = k => k * k * (3 - 2 * k);
  if (t < 1.2) { show.sit = 0; show.pos = [.55, 2.7]; show.face = 0; show.walk = 0; }
  else if (t < 4.2) { const k = e((t - 1.2) / 3); show.sit = 0; show.pos = [.55, lerp(2.7, .32, k)]; show.walk = (t - 1.2) * 1.1; show.face = 0; }
  else if (t < 4.7) { show.walk = 0; show.face = lerp(0, -Math.PI / 2, e((t - 4.2) / .5)); }
  else if (t < 6.1) { show.face = -Math.PI / 2; show.bow = Math.sin(clamp((t - 4.7) / 1.4, 0, 1) * Math.PI) * .55; if (t > 4.9 && show.clap < .1) show.clap = 2.5; }
  else if (t < 6.6) { show.bow = 0; show.face = lerp(-Math.PI / 2, 0, e((t - 6.1) / .5)); }
  else if (t < 7.4) { const k = e((t - 6.6) / .8); show.face = 0; show.pos = [lerp(.55, 0, k), lerp(.32, 0, k)]; show.sit = k; }
  else { show.sit = 1; show.pos = [0, 0]; show.face = 0; phase = 'play'; $('#skipIntro').hidden = true; SC3.cut('mid', 6); startPlayback(); }
}
function skipIntro() { phase = 'play'; show.curtain = 1; show.sit = 1; show.pos = [0, 0]; show.face = 0; show.bow = 0; show.walk = 0; $('#skipIntro').hidden = true; SC3.cut('mid', 6); startPlayback(); }
function beginFinale() { const full = PL.listened > songDur() * .85; pausePlayback(); PL.t0 = 0; phase = 'finale'; phT = 0; PL.full = full; SC3.cut('wide', 30, true); }
function finaleStep(dt) {
  phT += dt; const t = phT, e = k => k * k * (3 - 2 * k), stage = SC3.VENUES[ST.venue].stage;
  if (t < .8) { const k = e(t / .8); show.sit = 1 - k; show.pos = [lerp(0, .55, k), lerp(0, .32, k)]; }
  else if (t < 1.3) show.face = lerp(0, -Math.PI / 2, e((t - .8) / .5));
  else if (t < 4.6) { show.face = -Math.PI / 2; show.bow = Math.max(0, Math.sin(((t - 1.3) / 1.6) * Math.PI)) * .6; show.stand = 1; show.clap = 3; if (!finaleStep.fl) { finaleStep.fl = 1; SC3.throwFlowers(PL.full ? 10 : 3); } }
  else if (t < 6.2) { show.bow = 0; show.curtain = stage ? 1 - e(clamp((t - 4.6) / 1.6, 0, 1)) : 1; }
  else { finaleStep.fl = 0; phase = 'idle'; show.stand = 0; show.sit = 1; show.pos = [0, 0]; show.face = 0; show.curtain = 1; concertDone(); }
}

/* ---------- Гастроли, рецензии ---------- */
const CN = { maestro: ['Маэстро', 'покорил', 'сыграл'], diva: ['Пианистка', 'покорила', 'сыграла'], jazz: ['Джазмен', 'покорил', 'сыграл'] };
function concertDone() {
  if (!PL.full) { ui(); return; }
  const V = VEN[ST.venue], A = PL.A, minor = A.key.minor, slow = A.bpm < 90, st = ST.style;
  const fit = st === 'orig' ? .5 : (minor || slow) ? ({ romantic: 1, lullaby: .9, classic: .6, jazz: .4 }[st]) : ({ classic: 1, jazz: .9, romantic: .7, lullaby: .4 }[st]);
  const novelty = ST.history.slice(-3).includes(PL.song.id) ? 0 : 1, len = clamp(songDur() / 60, 0, 1);
  const q = clamp(.35 + .2 * fit + .1 * novelty + .08 * ST.instr / 2 + .1 * len + Math.random() * .12, 0, 1), stars = clamp(Math.round(1 + q * 4), 1, 5);
  const fill = clamp(.35 + ST.fame / (V.fame * 2 + 20), .3, 1), listeners = Math.round(V.seats * fill), money = listeners * V.price, fame = stars * (ST.venue + 1);
  ST.money += money; ST.fame += fame; ST.concerts++; ST.history.push(PL.song.id); ST.history = ST.history.slice(-10);
  const C = CN[ST.char], vn = SC3.VENUES[ST.venue].name, sn = PL.song.name.split(' — ')[0];
  const head = [`Критик ушёл в антракте`, `Публика ждала большего`, `Ровно и честно: «${sn}»`, `Тёплый вечер: «${sn}» в стиле «${MU.STYLES[st]}»`, `Брависсимо! ${C[0]} ${C[1]} зал`][stars - 1];
  const quote = { orig: 'Звучало точь-в-точь как запись — смело и прямо.', classic: 'Ясная форма, чистая альбертиева фигурация — Моцарт бы одобрил.', romantic: 'Широкие арпеджио и педаль — зал дышал вместе с роялем.', jazz: 'Свинг заставил даже первый ряд постукивать ногой.', lullaby: 'Так тихо, что было слышно, как падают лепестки.' }[st];
  const R = { d: Date.now(), venue: vn, song: sn, style: MU.STYLES[st], stars, head, quote, money, fame, listeners };
  ST.reviews.unshift(R); ST.reviews = ST.reviews.slice(0, 20); save();
  showModal(`<p class="paper">«Вечерний вестник» · ${esc(vn)}</p><h2>${esc(head)}</h2><p class="stars">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</p><p><i>«${esc(quote)}»</i></p><p class="muted">${C[0]} ${C[2]} «${esc(sn)}» · слушателей: ${listeners} · гонорар <b>${money}</b> · слава +${fame}</p><div class="row"><button class="btn" data-close="1">Спасибо!</button><button class="btn ghost" data-act="tour">Гастроли</button></div>`);
  ui();
}
function tourModal() {
  const fameNow = ST.fame;
  const venues = SC3.VENUES.map((v, i) => { const V = VEN[i], open = fameNow >= V.fame; return `<div class="item" aria-current="${ST.venue === i}"><div class="grow"><b>${esc(v.name)}</b><small>${open ? `мест ${V.seats} · билет ${V.price}` : `нужно ${V.fame} славы`}</small></div><button class="btn" data-venue="${i}"${open ? '' : ' disabled'}>${ST.venue === i ? 'Здесь' : 'Выбрать'}</button></div>`; }).join('');
  const instr = AU.INSTR.map((I, i) => { const own = ST.owned.instr.includes(i); return `<div class="item" aria-current="${ST.instr === i}"><div class="grow"><b>${esc(I.name)}</b><small>${['ореховый, мягкий звук', 'тёмное дерево, ровный звук', 'чёрный лак, яркий звук и большой зал'][i]}</small></div><button class="btn" data-instr="${i}"${own || ST.money >= SHOP.instr[i].price ? '' : ' disabled'}>${own ? (ST.instr === i ? 'Играю' : 'Выбрать') : 'Купить за ' + SHOP.instr[i].price}</button></div>`; }).join('');
  const chars = Object.keys(SC3.CHARS).map(k => { const own = ST.owned.chars.includes(k); return `<div class="item" aria-current="${ST.char === k}"><div class="grow"><b>${esc(SC3.CHARS[k].name)}</b><small>${{ maestro: 'седой маэстро во фраке', diva: 'пианистка в вечернем платье', jazz: 'джазмен в шляпе и очках' }[k]}</small></div><button class="btn" data-char="${k}"${own || ST.money >= SHOP.chars[k] ? '' : ' disabled'}>${own ? (ST.char === k ? 'Выбран' : 'Выбрать') : 'Купить за ' + SHOP.chars[k]}</button></div>`; }).join('');
  const revs = ST.reviews.slice(0, 5).map(r => `<div class="item"><div class="grow"><b>${'★'.repeat(r.stars)} ${esc(r.head)}</b><small>${esc(r.venue)} · «${esc(r.song)}» · ${esc(r.style)} · +${r.money}</small></div></div>`).join('') || '<p class="muted">Рецензий пока нет: сыграйте концерт до конца.</p>';
  showModal(`<h2>Гастроли</h2><p class="muted">Слава ${ST.fame} · гонорар ${ST.money} · концертов ${ST.concerts}. Каждый концерт, сыгранный до конца, приносит гонорар, славу и рецензию. Слава открывает залы.</p><h3>Залы</h3><div class="list">${venues}</div><h3>Инструмент</h3><div class="list">${instr}</div><h3>Пианист</h3><div class="list">${chars}</div><h3>Рецензии</h3><div class="list">${revs}</div><div class="row"><button class="btn ghost" data-close="1">Закрыть</button></div>`);
}

/* ---------- «Сыграй сам»: дорожки, долгие ноты, аккорды ---------- */
let game = null;
const DIFF = { easy: { gap: .42, lanes: 4, fall: 1.9, keys: 'dfjk', chords: 0 }, normal: { gap: .24, lanes: 5, fall: 1.55, keys: 'dfgjk', chords: .25 }, hard: { gap: .14, lanes: 6, fall: 1.25, keys: 'sdfjkl', chords: .5 } };
function chart(diff) {
  const D = DIFF[diff], A = PL.A, mel = ST.voice ? A.voice : A.melody, out = []; let last = -9;
  for (const n of mel) { if (n[0] - last < D.gap) continue; out.push({ t: n[0], d: n[1], p: n[2], v: n[3] }); last = n[0]; }
  const ps = [...new Set(out.map(n => n.p))].sort((a, b) => a - b), L = D.lanes, laneOf = p => ps.length <= 1 ? Math.floor(L / 2) : Math.min(L - 1, Math.floor(ps.indexOf(p) / ps.length * L));
  const notes = []; for (const n of out) { const lane = laneOf(n.p), hold = n.d > .65; notes.push({ ...n, lane, hold, hit: 0, held: 0 }); const bi = MU.beatIdx(A, n.t); if (D.chords && (bi - A.barOff) % A.meter === 0 && Math.random() < D.chords * 2 && Math.abs(A.beats[bi] - n.t) < .08) { const c = MU.chordAt(A, n.t), lane2 = (lane + 2) % L; notes.push({ t: n.t, d: Math.min(n.d, .3), p: 48 + c.root, v: .6, lane: lane2, hold: false, hit: 0, held: 0, chord: 1 }); } }
  const melSet = new Set(mel); const backing = PL.arr.notes.filter(n => !n[4] || !mel.some(m => Math.abs(m[0] - n[0]) < .03 && m[2] === n[2]));
  return { notes: notes.sort((a, b) => a.t - b.t), backing, L, fall: D.fall, keys: D.keys, melSet };
}
async function startGame() {
  try { await AU.load(); } catch (e) { toast('Не загрузились звуки рояля: ' + e.message); return; }
  const ch = chart($('#diff').value); if (ch.notes.length < 3) { toast('В этой пьесе слишком мало нот для игры'); return; }
  game = Object.assign(ch, { score: 0, combo: 0, maxc: 0, judged: 0, good: 0, perfect: 0, bnext: 0, down: new Array(ch.L).fill(0), flash: new Array(ch.L).fill(0), fx: [] });
  PL.t0 = -2.2; PL.tempo = 1; PL.playing = true; PL.t0ctx = AU.ctx.currentTime + .05; bandStart(PL.t0); stopOrig(); phase = 'play';
  clearInterval(schedTimer); schedTimer = setInterval(gameTick, 25); $('#ghud').hidden = false; ui();
}
function gameTick() {
  if (!game || !PL.playing) return; const now = songTime(), hz = now + LOOK, ctx = AU.ctx;
  const bnd = bandOn(); while (game.bnext < game.backing.length && game.backing[game.bnext][0] < hz) { const n = game.backing[game.bnext], when = PL.t0ctx + (n[0] - PL.t0) / rate(); if (when >= ctx.currentTime - LATE && audible(n, bnd)) AU.note(n[2], Math.max(when, ctx.currentTime), n[1], n[3], 0, .55); game.bnext++; }
  bandTick(hz, rate());
  for (const n of game.notes) {
    if (!n.hit && now - n.t > .16) { n.hit = -1; game.combo = 0; game.judged++; game.fx.push({ lane: n.lane, txt: 'мимо', col: '#ff8a7a', t: 0 }); face.sad = 1; }
    if (n.hit > 0 && n.hold && n.holding) { if (!game.down[n.lane]) { n.holding = false; } else if (now >= n.t + n.d) { n.holding = false; n.held = 1; game.score += 200; game.fx.push({ lane: n.lane, txt: 'удержано', col: '#c8ffcf', t: 0 }); } }
  }
  if (now > songDur() + .5 && game.notes.every(n => n.hit)) endGame(false);
  hudGame();
}
function laneDown(l) {
  if (!game || !PL.playing) return; const now = songTime(); game.flash[l] = 1; game.down[l] = 1;
  let best = null, bd = 1; for (const n of game.notes) { if (n.hit || n.lane !== l) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } if (n.t - now > .3) break; }
  if (best && bd <= .16) { const perf = bd <= .07; best.hit = perf ? 2 : 1; best.holding = best.hold; game.judged++; game.combo++; game.maxc = Math.max(game.maxc, game.combo); game.score += (perf ? 300 : 100) * (1 + Math.min(game.combo, 50) / 50); if (perf) game.perfect++; else game.good++;
    AU.note(best.p, AU.ctx.currentTime, Math.max(best.d, .2), Math.max(.6, best.v), 0); pressed.set(best.p, { until: performance.now() / 1000 + Math.max(best.d, .25), h: best.chord ? 0 : 1, v: .9 }); SC3.spark(best.p, 1, .9);
    game.fx = game.fx.filter(f => f.lane !== l || f.t > .25); game.fx.push({ lane: l, txt: perf ? 'отлично' : 'хорошо', col: perf ? '#ffe08a' : '#bfe3ff', t: 0 }); face.joy = 1; }
  hudGame();
}
function laneUp(l) { if (game) game.down[l] = 0; }
function hudGame() { const g = game || keysG; if (!g) return; $('#gScore').textContent = Math.round(g.score); $('#gCombo').textContent = 'комбо ' + g.combo; const acc = g.judged ? (g.perfect + g.good * .6) / g.judged : 0; $('#gAcc').textContent = g.judged ? Math.round(acc * 100) + '%' : '—'; }
function results(g, keyName) {
  const total = g.notes.length, acc = (g.perfect + g.good * .6) / total, stars = acc >= .9 ? 3 : acc >= .75 ? 2 : acc >= .5 ? 1 : 0, key = PL.song.id + '|' + keyName, prev = ST.best[key] || 0;
  let gain = 0; if (stars > prev) { gain = (stars - prev) * 10; ST.best[key] = stars; ST.fame += gain; ST.money += stars * 15; save(); }
  if (stars >= 2) { show.clap = 3; SC3.throwFlowers(stars * 3); }
  showModal(`<h2>${stars ? 'Браво!' : 'Ещё разок?'}</h2><p class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p><p>Очки: <b>${Math.round(g.score)}</b> · точность <b>${Math.round(acc * 100)}%</b> · лучшее комбо <b>${g.maxc}</b></p><p class="muted">Отлично: ${g.perfect} · хорошо: ${g.good} · мимо: ${total - g.perfect - g.good}${gain ? ` · слава +${gain}, гонорар +${stars * 15}` : ''}</p><div class="row"><button class="btn" data-act="again">Сыграть ещё</button><button class="btn ghost" data-close="1">Закрыть</button></div>`);
}
function endGame(quiet) { if (!game) return; const g = game; game = null; PL.playing = false; clearInterval(schedTimer); AU.hush(); $('#ghud').hidden = true; PL.t0 = 0; phase = 'idle'; if (!quiet) results(g, $('#diff').value); ui(); }

/* ---------- «Клавиши»: падающие ноты на клавиатуру, клавиатура компьютера и MIDI ---------- */
let keysG = null, midiOK = false;
const PCMAP = 'awsedftgyhujkolp;\'';
function startKeys() {
  return AU.load().then(() => {
    const D = DIFF[$('#diff').value], mel = ST.voice ? PL.A.voice : PL.A.melody, out = []; let last = -9;
    for (const n of mel) { if (n[0] - last < D.gap * .8) continue; out.push(n); last = n[0]; }
    if (out.length < 3) { toast('В этой пьесе слишком мало нот'); return; }
    const ps = out.map(n => n[2]).sort((a, b) => a - b), med = ps[Math.floor(ps.length / 2)], base = Math.floor((med - 6) / 12) * 12;
    const notes = out.map(n => { let p = n[2]; while (p < base) p += 12; while (p > base + 17) p -= 12; return { t: n[0], d: n[1], p, orig: n[2], v: n[3], hit: 0 }; });
    const backing = PL.arr.notes.filter(n => !mel.some(m => Math.abs(m[0] - n[0]) < .03 && m[2] === n[2]));
    keysG = { notes, backing, base, fall: D.fall + .3, score: 0, combo: 0, maxc: 0, judged: 0, good: 0, perfect: 0, bnext: 0, flash: {}, fx: [], wait: !!ST.wait, waiting: null };
    PL.t0 = -2.2; PL.tempo = +$('#tempo').value || 1; PL.playing = true; PL.t0ctx = AU.ctx.currentTime + .05; PL.mNext = 0; bandStart(PL.t0); stopOrig(); phase = 'play';
    clearInterval(schedTimer); schedTimer = setInterval(keysTick, 25); $('#ghud').hidden = false; initMIDI(); ui();
  }).catch(e => toast('Не загрузились звуки рояля: ' + e.message));
}
function keysTick() {
  const g = keysG; if (!g || !PL.playing) return; const ctx = AU.ctx, r = rate(); let now = songTime(), hz = now + LOOK * r;
  if (g.wait) { /* «ждать нажатия»: время стоит на следующей ноте, пока её не сыграют */
    const nx = g.notes.find(n => !n.hit); g.waiting = null;
    if (nx) { if (now >= nx.t) { PL.t0ctx = ctx.currentTime - (nx.t - PL.t0) / r; now = nx.t; g.waiting = nx; } hz = Math.min(hz, nx.t); }
  }
  const bnd = bandOn(); while (g.bnext < g.backing.length && g.backing[g.bnext][0] < hz) { const n = g.backing[g.bnext], when = PL.t0ctx + (n[0] - PL.t0) / r; if (when >= ctx.currentTime - LATE && audible(n, bnd)) AU.note(n[2], Math.max(when, ctx.currentTime), n[1] / r, n[3], 0, .5); g.bnext++; }
  metroTick(hz); bandTick(hz, r);
  if (!g.wait) for (const n of g.notes) if (!n.hit && now - n.t > .2) { n.hit = -1; g.combo = 0; g.judged++; face.sad = 1; }
  if (now > songDur() + .5 && g.notes.every(n => n.hit)) endKeys(false);
  hudGame();
}
function keyPress(p, exact) {
  const g = keysG; if (!g || !PL.playing) return; const now = songTime();
  AU.note(exact ? p : p, AU.ctx.currentTime, .35, .75, 0); g.flash[p] = 1;
  if (g.wait && g.waiting) { const n = g.waiting, ok = n.p === p || (exact && (n.orig === p || (n.p - p) % 12 === 0));
    if (ok) { n.hit = 2; g.judged++; g.combo++; g.maxc = Math.max(g.maxc, g.combo); g.perfect++; g.score += 200; pressed.set(n.orig, { until: performance.now() / 1000 + .3, h: 1, v: .9 }); SC3.spark(n.orig, 1, .9); face.joy = 1; g.fx.push({ p, txt: 'верно', col: '#c8ffcf', t: 0 }); g.waiting = null; }
    else { g.combo = 0; g.fx.push({ p, txt: 'не та', col: '#ff8a7a', t: 0 }); }
    hudGame(); return; }
  let best = null, bd = 1; for (const n of g.notes) { if (n.hit) continue; const okP = n.p === p || (exact && (n.orig === p || (n.p - p) % 12 === 0)); if (!okP) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } if (n.t - now > .4) break; }
  if (best && bd <= .2) { const perf = bd <= .08; best.hit = perf ? 2 : 1; g.judged++; g.combo++; g.maxc = Math.max(g.maxc, g.combo); g.score += (perf ? 300 : 100) * (1 + Math.min(g.combo, 50) / 50); if (perf) g.perfect++; else g.good++; pressed.set(best.orig, { until: performance.now() / 1000 + .3, h: 1, v: .9 }); SC3.spark(best.orig, 1, .9); face.joy = 1; g.fx.push({ p, txt: perf ? 'отлично' : 'хорошо', col: perf ? '#ffe08a' : '#bfe3ff', t: 0 }); }
  hudGame();
}
function endKeys(quiet) { if (!keysG) return; const g = keysG; keysG = null; PL.playing = false; clearInterval(schedTimer); AU.hush(); $('#ghud').hidden = true; PL.t0 = 0; phase = 'idle'; if (!quiet) results(g, 'keys'); ui(); }
function initMIDI() { if (midiOK || !navigator.requestMIDIAccess) { $('#midiChip').textContent = navigator.requestMIDIAccess ? 'MIDI: подключено' : 'MIDI недоступно'; return; } navigator.requestMIDIAccess().then(acc => { midiOK = true; const bind = () => { let n = 0; for (const inp of acc.inputs.values()) { inp.onmidimessage = e => { const [st, p, v] = e.data; if ((st & 0xf0) === 0x90 && v > 0) keyPress(p, true); }; n++; } $('#midiChip').textContent = n ? 'MIDI: ' + n + ' устр.' : 'MIDI: нет клавиатуры'; }; bind(); acc.onstatechange = bind; }).catch(() => { $('#midiChip').textContent = 'MIDI недоступно'; }); }

/* ---------- Сцена: что сейчас звучит, руки, лицо ---------- */
const pressed = new Map(), face = { joy: 0, sad: 0 }, HAND = { L: { x: SC3.keyX ? SC3.keyX(52) : -.2, keys: [], press: 0, idle: 1, lastOn: 0 }, R: { x: SC3.keyX ? SC3.keyX(72) : .2, keys: [], press: 0, idle: 1, lastOn: 0 } };
let intS = 0, wasClimax = false, lastNod = 0;
function activeNotes(now) { if (!PL.arr || mode === 'game' || mode === 'keys') return []; const N = PL.arr.notes, act = []; let i = firstIdx(N, now + .001) - 1; for (let k = 0; i >= 0 && k < 400; i--, k++) { const n = N[i]; if (n[0] < now - 8) break; if (n[0] + Math.max(n[1], .12) > now && (PL.hands === 'both' || (PL.hands === 'R') === !!n[4])) act.push(n); } return act; }
/* что делает группа сейчас: громкость партий в этой доле, ближайшие удары бочки и малого барабана, бас аккорда */
const nearHit = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) lo = m + 1; else hi = m; } return { prev: lo > 0 ? arr[lo - 1] : -9, next: lo < arr.length ? arr[lo] : 1e9 }; };
function bandCtl(now) {
  const s = PL.song, bm = bandMode(); if (!s || !bm || !PL.A) return null; const src = bm === 'rec' ? s.band : PL.band && PL.band.vis; if (!src) return null;
  const A = PL.A, B = A.beats, bi = MU.beatIdx(A, now), nb = B[bi + 1] || B[bi] + A.period, playing = PL.playing && phase === 'play', a = src.act, g = k => playing ? (a[k][bi] || 0) : 0;
  return { on: true, playing, drums: g('drums'), bass: g('bass'), keys: g('keys'), lead: g('lead'), ph: clamp((now - B[bi]) / (nb - B[bi]), 0, 1), period: A.period, root: (MU.chordAt(A, now) || {}).root || 0,
    has: src.has, kick: playing ? nearHit(src.hits.kick, now) : { prev: -9, next: 1e9 }, snare: playing ? nearHit(src.hits.snare, now) : { prev: -9, next: 1e9 } };
}
let bandShown = null;
function sceneCtl(dt) {
  const now = songTime(), T = performance.now() / 1000, playingMusic = PL.playing && phase === 'play';
  const act = playingMusic ? activeNotes(now) : [], lit = new Map();
  const bnd = bandOn(); for (const n of act) if (audible(n, bnd)) lit.set(n[2], { h: n[4], v: n[3] });
  for (const [p, o] of pressed) { if (o.until < T) pressed.delete(p); else lit.set(p, { h: o.h, v: o.v }); }
  for (const s of ['L', 'R']) { const H = HAND[s], mine = [...lit].filter(([p, o]) => (o.h ? 'R' : 'L') === s).map(([p]) => SC3.keyX(p)); if (mine.length) { H.x = mine.reduce((a, b) => a + b, 0) / mine.length; H.keys = mine; H.lastOn = T; } else H.keys = []; H.idle = T - H.lastOn > .5 ? 1 : 0; H.press = act.some(n => (n[4] ? 'R' : 'L') === s && now - n[0] < .08) ? 1 : 0; }
  if (HAND.R.x - HAND.L.x < .12) { const m = (HAND.L.x + HAND.R.x) / 2; HAND.L.x = m - .06; HAND.R.x = m + .06; }
  const A = PL.A; let beat = 0, climax = false;
  if (A && playingMusic) { const bi = MU.beatIdx(A, now), b = A.beats[bi]; beat = now >= b ? Math.exp(-(now - b) * 6) : 0; climax = !!A.climax[bi]; }
  intS = lerp(intS, Math.min(1, act.length / 6), 1 - Math.exp(-dt * 2));
  const climaxStart = climax && !wasClimax; wasClimax = climax;
  let nod = false; if (act.some(n => now - n[0] < .05 && n[3] > .65 && !n[4]) && T - lastNod > .3) { nod = true; lastNod = T; }
  face.joy = Math.max(0, face.joy - dt * 1.5); face.sad = Math.max(0, face.sad - dt * 1.5); show.clap = Math.max(0, show.clap - dt);
  const pedal = playingMusic && PL.arr && PL.arr.pedal.some(([a, b]) => now >= a && now < b) ? 1 : 0;
  const slow = A && (A.bpm < 88 || ST.style === 'lullaby');
  const bc = bandCtl(now), key = bc ? PL.song.id + bandMode() + JSON.stringify(bc.has) : null; if (key !== bandShown) { bandShown = key; SC3.setBand(bc ? bc.has : null); }
  if (AU.analyser && playingMusic) AU.analyser.getByteFrequencyData(AU.spec);
  return { spectrum: AU.analyser && playingMusic ? AU.spec : null, title: PL.song ? PL.song.name : '', band: bc, t: T, dt, lit, hands: HAND, pedal, int: intS, climax, climaxStart, mood: A && A.key.minor ? 'minor' : 'major', beat, phase, sit: show.sit, walk: show.walk, bow: show.bow, pos: show.pos, face: show.face, look: 0, eyesClosed: intS > .45 || climax || face.joy > .3, joy: face.joy, sad: face.sad, nod, stand: show.stand, clap: show.clap, phones: playingMusic && mode === 'concert' && slow && !climax, curtain: show.curtain, auto: camMode === 'auto' && mode !== 'study', venue: ST.venue, lean: clamp(((HAND.L.x + HAND.R.x) / 2) * .9, -.25, .25) };
}
let camMode = 'auto';

/* ---------- Наложения: дорожки, клавиши, нотный стан, подписи ---------- */
const ov = $('#ov'), oc = ov.getContext('2d'); let OW = 0, OH = 0, DPR = 1;
function sizeOverlay() { DPR = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(ov.clientWidth * DPR), h = Math.round(ov.clientHeight * DPR); if (ov.width !== w || ov.height !== h) { ov.width = w; ov.height = h; } OW = ov.clientWidth; OH = ov.clientHeight; }
const LCOL = ['#7fb4ff', '#9cf0b0', '#ffd36e', '#ff9db0', '#c8a2ff', '#7fe0e0'];
function dockTop() { const d = $('#dock'); return d.offsetTop - 6; }
function drawLanes(c, now) {
  const g = game, L = g.L, w = Math.min(OW * .6, 560), x0 = (OW - w) / 2, lw = w / L, bottom = dockTop(), HL = bottom - 74, sp = (HL - 20) / g.fall;
  c.fillStyle = 'rgba(6,8,18,.55)'; c.fillRect(x0 - 8, 0, w + 16, bottom);
  for (let l = 0; l < L; l++) { c.fillStyle = l % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.07)'; c.fillRect(x0 + l * lw, 0, lw, HL); }
  c.strokeStyle = 'rgba(255,236,190,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, HL); c.lineTo(x0 + w, HL); c.stroke();
  for (const n of g.notes) { const dtn = n.t - now; if (dtn > g.fall + .1) break; if (n.hit > 0 && !(n.hold && n.holding)) continue; const y = HL - dtn * sp, len = n.hold ? n.d * sp : 0, col = LCOL[n.lane % 6]; if (y - len > HL + 20 || y < -40) continue;
    c.globalAlpha = n.hit === -1 ? .3 : 1; if (n.hold) { c.fillStyle = col + (n.holding ? 'cc' : '66'); rr(c, x0 + n.lane * lw + lw * .3, Math.max(-10, y - len), lw * .4, Math.min(len, y + 10), 8); c.fill(); }
    if (!(n.hit > 0)) { const gg = c.createLinearGradient(0, y - 13, 0, y + 13); gg.addColorStop(0, '#fff'); gg.addColorStop(1, col); c.fillStyle = gg; rr(c, x0 + n.lane * lw + 6, y - 12, lw - 12, 24, 12); c.fill(); c.strokeStyle = n.chord ? '#fff' : 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.stroke(); } c.globalAlpha = 1; }
  for (let l = 0; l < L; l++) { g.flash[l] = Math.max(0, g.flash[l] - .07); const x = x0 + l * lw, col = LCOL[l % 6], gg = c.createLinearGradient(0, HL, 0, bottom); gg.addColorStop(0, col); gg.addColorStop(1, '#1a1a2a'); c.globalAlpha = .55 + Math.max(g.flash[l], g.down[l] * .4) * .45; c.fillStyle = gg; rr(c, x + 3, HL + 6, lw - 6, bottom - HL - 10, 10); c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '700 15px "Alegreya Sans",sans-serif'; c.textAlign = 'center'; c.fillText(g.keys[l].toUpperCase(), x + lw / 2, HL + 34); }
  for (let i = g.fx.length - 1; i >= 0; i--) { const f = g.fx[i]; f.t += 1 / 60; if (f.t > .8) { g.fx.splice(i, 1); continue; } c.globalAlpha = 1 - f.t / .8; c.fillStyle = f.col; c.font = '800 20px "Alegreya Sans",sans-serif'; c.textAlign = 'center'; c.fillText(f.txt, x0 + f.lane * lw + lw / 2, HL - 24 - f.t * 36); c.globalAlpha = 1; }
  if (now < 0) { c.fillStyle = '#ffe9b0'; c.font = 'italic 600 60px "Cormorant Garamond",Georgia,serif'; c.textAlign = 'center'; c.fillText(String(Math.ceil(-now)), OW / 2, OH * .4); }
  c.textAlign = 'left'; laneGeom = { x0, lw, L, top: 0, bottom };
}
let laneGeom = null, keyGeom = null;
const isBlk = m => [1, 3, 6, 8, 10].includes(m % 12);
function drawKeysMode(c, now) {
  const g = keysG, bottom = dockTop(), kh = Math.min(120, OH * .26), top = bottom - kh, whites = []; for (let p = g.base; p <= g.base + 17; p++) if (!isBlk(p)) whites.push(p);
  const w = Math.min(OW - 20, 760), x0 = (OW - w) / 2, ww = w / whites.length, kx = {}; let wi = 0; for (let p = g.base; p <= g.base + 17; p++) { if (isBlk(p)) kx[p] = x0 + wi * ww; else { kx[p] = x0 + wi * ww + ww / 2; wi++; } }
  c.fillStyle = 'rgba(6,8,18,.6)'; c.fillRect(x0 - 8, 0, w + 16, bottom);
  const sp = (top - 10) / g.fall;
  for (const n of g.notes) { const dtn = n.t - now; if (dtn > g.fall + .1) break; if (n.hit > 0) continue; const y = top - dtn * sp, h = Math.max(14, Math.min(n.d, 1.2) * sp), x = kx[n.p], bw = isBlk(n.p) ? ww * .55 : ww * .8; if (y < -h) continue; c.globalAlpha = n.hit === -1 ? .3 : 1; const gg = c.createLinearGradient(0, y - h, 0, y); gg.addColorStop(0, 'rgba(255,211,110,.35)'); gg.addColorStop(1, '#ffd36e'); c.fillStyle = gg; rr(c, x - bw / 2, y - h, bw, h, 6); c.fill(); c.globalAlpha = 1; }
  for (let i = 0; i < whites.length; i++) { const p = whites[i], f = g.flash[p] || 0; c.fillStyle = f > .05 ? `rgb(${255 - f * 20},${240 - f * 30},${200 - f * 120})` : '#fbf6ea'; rr(c, x0 + i * ww + 1, top, ww - 2, kh, 4); c.fill(); g.flash[p] = Math.max(0, f - .06); c.fillStyle = '#8a7e6a'; c.font = '600 12px "Alegreya Sans",sans-serif'; c.textAlign = 'center'; const ki = p - g.base; if (PCMAP[ki]) c.fillText(PCMAP[ki].toUpperCase(), x0 + i * ww + ww / 2, top + kh - 8); }
  for (let p = g.base; p <= g.base + 17; p++) { if (!isBlk(p)) continue; const f = g.flash[p] || 0; c.fillStyle = f > .05 ? '#e0a040' : '#15151c'; rr(c, kx[p] - ww * .3, top, ww * .6, kh * .6, 3); c.fill(); g.flash[p] = Math.max(0, f - .06); }
  c.strokeStyle = 'rgba(255,236,190,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, top); c.lineTo(x0 + w, top); c.stroke();
  if (now < 0) { c.fillStyle = '#ffe9b0'; c.font = 'italic 600 60px "Cormorant Garamond",Georgia,serif'; c.textAlign = 'center'; c.fillText(String(Math.ceil(-now)), OW / 2, OH * .35); }
  c.textAlign = 'left'; keyGeom = { x0, ww, top, kh, kx, base: g.base, whites };
}
const DIA = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
function drawStaff(c, now) {
  const A = PL.A, N = PL.arr.notes, x0 = 14, w = OW - 28, top = 8, h = 5, staffH = 214, pxs = Math.min(150, w / 6);
  rr(c, x0 - 6, top, w + 12, staffH, 12); c.fillStyle = 'rgba(251,246,234,.93)'; c.fill();
  const yOf = st => top + 30 + (40 - st) * h;
  c.strokeStyle = '#6d6254'; c.lineWidth = 1;
  for (const st of [30, 32, 34, 36, 38, 18, 20, 22, 24, 26]) { const y = yOf(st); c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); }
  const px = x0 + w * .22, xt = t => px + (t - now) * pxs;
  c.fillStyle = '#3a2410'; c.font = 'italic 600 20px "Cormorant Garamond",Georgia,serif'; c.fillText('правая', x0 + 4, yOf(40) - 2); c.fillText('левая', x0 + 4, yOf(16) + 16);
  for (const b of A.bars) { const x = xt(b); if (x < x0 || x > x0 + w) continue; c.strokeStyle = '#a89a80'; c.beginPath(); c.moveTo(x, yOf(38)); c.lineTo(x, yOf(18)); c.stroke(); }
  for (const ch of A.chords) { const x = xt(ch.t0); if (x < x0 - 40 || x > x0 + w) continue; c.fillStyle = '#8a5a1a'; c.font = '700 13px "Alegreya Sans",sans-serif'; c.fillText(ch.name, x + 2, yOf(41)); }
  let i = firstIdx(N, now - (px - x0) / pxs);
  for (; i < N.length; i++) { const n = N[i], x = xt(n[0]); if (x > x0 + w) break; if (PL.hands !== 'both' && (PL.hands === 'R') !== !!n[4]) continue; const oc8 = Math.floor(n[2] / 12) - 1, st = oc8 * 7 + DIA[n[2] % 12], y = yOf(st), sharp = isBlk(n[2]);
    c.strokeStyle = '#6d6254'; for (let s = st % 2 ? st - 1 : st; s >= 40; s -= 2) { c.beginPath(); c.moveTo(x - 7, yOf(s)); c.lineTo(x + 7, yOf(s)); c.stroke(); } for (let s = st % 2 ? st + 1 : st; s <= 16; s += 2) { c.beginPath(); c.moveTo(x - 7, yOf(s)); c.lineTo(x + 7, yOf(s)); c.stroke(); } if (st === 28) { c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.stroke(); }
    const on = n[0] <= now && now < n[0] + n[1], col = n[4] ? (on ? '#e08a10' : '#7a4a10') : (on ? '#3d6fd0' : '#24346a'); const len = n[1] * pxs;
    c.fillStyle = col + '40'; c.fillRect(x, y - 2, Math.max(4, len), 4);
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 5.6, 4, -.35, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 1.3; c.beginPath(); if (st < 34 && st > 28 || st < 22) { c.moveTo(x + 5, y); c.lineTo(x + 5, y - 26); } else { c.moveTo(x - 5, y); c.lineTo(x - 5, y + 26); } c.stroke(); c.lineWidth = 1;
    if (sharp) { c.fillStyle = col; c.font = '700 13px sans-serif'; c.fillText('♯', x - 15, y + 5); } }
  c.strokeStyle = '#c0392b'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, top + 6); c.lineTo(px, top + staffH - 6); c.stroke(); c.lineWidth = 1;
  if (PL.loopA !== null || PL.loopB !== null) { c.fillStyle = 'rgba(232,194,106,.25)'; const a = xt(PL.loopA || 0), b = PL.loopB !== null ? xt(PL.loopB) : x0 + w; c.fillRect(Math.max(x0, a), top + 4, Math.min(x0 + w, b) - Math.max(x0, a), staffH - 8); }
}
function drawOverlay(now) {
  sizeOverlay(); const c = oc; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, OW, OH);
  if (mode === 'game' && game) drawLanes(c, now);
  if (mode === 'keys' && keysG) drawKeysMode(c, now);
  if (mode === 'study' && PL.arr) drawStaff(c, now);
  if (phase === 'intro') { const a = clamp(Math.min(phT / .8, (6.6 - phT) / .8), 0, 1); c.globalAlpha = a; c.textAlign = 'center'; c.fillStyle = '#ffe9b0'; c.font = 'italic 600 22px "Cormorant Garamond",Georgia,serif'; c.fillText('Вечер фортепианной музыки', OW / 2, OH * .16); c.font = 'italic 600 38px "Cormorant Garamond",Georgia,serif'; c.fillText('«' + PL.song.name.split(' — ')[0] + '»', OW / 2, OH * .16 + 42); c.font = '600 15px "Alegreya Sans",sans-serif'; c.fillStyle = '#d9cbb0'; c.fillText(SC3.CHARS[ST.char].name + ' · ' + MU.STYLES[ST.style] + ' · ' + SC3.VENUES[ST.venue].name, OW / 2, OH * .16 + 70); c.globalAlpha = 1; c.textAlign = 'left'; }
  if (mode === 'concert' && PL.playing && PL.A) { const ch = MU.chordAt(PL.A, now); $('#caption').textContent = MU.STYLES[ST.style] + ' · ' + PL.A.key.name + ' · ' + (ch ? ch.name : '') + (rec ? ' · ● запись' : ''); } else $('#caption').textContent = rec ? '● идёт запись' : '';
}

/* ---------- Запись видео ---------- */
let rec = null, recChunks = [];
function startRec() {
  try { const vs = $('#gl').captureStream(30), as = AU.recordStream(); const st = new MediaStream([...vs.getVideoTracks(), ...as.getAudioTracks()]); const types = ['video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']; const type = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('браузер не умеет записывать видео'); recChunks = []; rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: window.MaestroApp ? 3e6 : 5e6 }); rec.ondataavailable = e => { if (e.data.size) recChunks.push(e.data); }; rec.onstop = () => saveRec(type); rec.start(1000); toast('Запись началась. Нажмите «■ Стоп», когда закончите'); ui(); } catch (e) { rec = null; toast('Запись недоступна: ' + e.message); }
}
function stopRec() { if (rec) { const r = rec; rec = null; r.stop(); ui(); } }
function saveRec(type) {
  const blob = new Blob(recChunks, { type }), ext = type.includes('mp4') ? 'mp4' : 'webm', name = 'maestro-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.' + ext;
  const A = window.MaestroApp;
  if (A && A.beginVideo) { /* в приложении: передаём видео кусками по 1 МБ, чтобы не забить память */
    if (!A.beginVideo(name)) { toast('Не удалось сохранить видео'); return; }
    toast('Сохраняю видео…'); let off = 0; const CH = 1 << 20;
    const step = () => { if (off >= blob.size) { toast(A.endVideo() ? 'Видео сохранено в «Фильмы/Маэстро»: ' + name : 'Не удалось сохранить видео'); return; }
      const fr = new FileReader(); fr.onload = () => { if (!A.appendVideo(fr.result.split(',')[1] || '')) { A.endVideo(); toast('Не удалось сохранить видео'); return; } step(); }; fr.readAsDataURL(blob.slice(off, off += CH)); };
    step(); return; }
  const url = URL.createObjectURL(blob); showModal(`<h2>Видео готово</h2><p class="muted">${(blob.size / 1048576).toFixed(1)} МБ, формат ${ext.toUpperCase()}.</p><p><a class="btn" href="${url}" download="${name}">Сохранить видео</a></p><p class="muted">Если кнопка не сработала (так бывает во встроенных окнах просмотра), откройте игру в обычном браузере или в приложении для Android.</p><div class="row"><button class="btn ghost" data-close="1">Закрыть</button></div>`);
}

/* ---------- Интерфейс ---------- */
function showModal(h) { const m = $('#modal'); m.innerHTML = h; m.hidden = false; }
function ui() {
  const s = PL.song; $('#songName').textContent = s ? s.name : '—';
  $('#playBtn').textContent = (PL.playing || phase === 'intro') ? '❚❚' : '▶'; $('#playBtn').setAttribute('aria-label', PL.playing ? 'Пауза' : 'Играть');
  $('#tDur').textContent = fmt(songDur());
  for (const el of $$('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(mode);
  const bandOk = mode === 'concert' || mode === 'study'; $('#origWrap').hidden = !bandOk; $('#bandWrap').hidden = !bandOk;
  $('#origWrap .lbl').textContent = 'Группа'; $('#origWrap').title = 'Громкость группы';
  const bs = $('#bandSrc'), hb = hasBand(), ho = !!(s && ORIG[s.id]); bs.querySelector('[value="rec"]').hidden = !hb; bs.querySelector('[value="orig"]').hidden = !ho;
  bs.value = ST.bandSrc || 'auto'; if ((bs.value === 'rec' && !hb) || (bs.value === 'orig' && !ho)) bs.value = 'auto';
  const ov = ST.bandVol ?? 70; if (+$('#orig').value !== ov) { $('#orig').value = ov; setOrigVol(); }
  $('#seek').disabled = mode === 'game' || mode === 'keys';
  for (const b of $$('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  $('#fame').textContent = ST.fame; $('#money').textContent = ST.money; $('#style').value = ST.style;
  $('#recBtn').innerHTML = rec ? '■<span class="bt"> Стоп</span>' : '●<span class="bt"> Запись</span>'; $('#recBtn').title = rec ? 'Остановить запись' : 'Записать видео'; $('#loopInfo').textContent = PL.loopA !== null || PL.loopB !== null ? fmt(PL.loopA || 0) + '–' + (PL.loopB !== null ? fmt(PL.loopB) : '…') : '';
}
function tickUI() { if (!PL.song) return; const t = songTime(), d = songDur(); $('#tCur').textContent = fmt(t); if (!seeking) $('#seek').value = Math.round(clamp(t / d, 0, 1) * 1000); }
let seeking = false;
function libModal() {
  const items = allSongs().map(s => `<div class="item" aria-current="${PL.song && PL.song.id === s.id}"><div class="grow"><b>${esc(s.name)}</b><small>${s.id[0] === 'd' ? 'встроенная пьеса · общественное достояние' : 'из вашего файла'} · ${s.notes.length} нот · ${fmt(s.dur || 0)}${s.id[0] !== 'd' && !ORIG[s.id] ? ' · оригинал не сохранён' : ''}</small></div><button class="btn" data-pick="${s.id}">Выбрать</button>${s.id[0] === 'd' ? '' : `<button class="btn ghost" data-del="${s.id}" aria-label="Удалить">✕</button>`}</div>`).join('');
  showModal(`<h2>Пьесы</h2><p class="muted">Загрузите любой MP3 — нейросеть запишет ноты, найдёт темп и аккорды, а пианист сыграет их на рояле в выбранном стиле. Или откройте готовый MIDI-файл (.mid): его ноты играются точно, без распознавания. Ноты сохраняются на этом устройстве, сам файл — нет.</p><div class="list">${items}</div><div class="row"><button class="btn" data-act="load">Загрузить MP3 или MIDI</button><button class="btn ghost" data-close="1">Закрыть</button></div><p class="muted small">Звук рояля — Salamander Grand Piano (Alexander Holm, CC BY 3.0). Инструменты группы — FluidR3 GM (Frank Wen, CC BY 3.0). Отделение голоса — MDX-Net (KUIELab, MIT). Распознавание нот — Basic Pitch (Spotify, Apache 2.0). 3D — three.js (MIT). Шрифты — SIL OFL 1.1.</p>`);
}
function setModal() {
  showModal(`<h2>Настройки</h2><div class="list"><label class="item"><span class="grow"><b>Графика</b><small>экономная — без теней и с меньшим разрешением, если телефон греется</small></span><select id="qSel"><option value="high"${ST.quality === 'high' ? ' selected' : ''}>высокая</option><option value="low"${ST.quality === 'low' ? ' selected' : ''}>экономная</option></select></label><label class="item"><span class="grow"><b>Мелодия по голосу</b><small>для быстрого разбора: искать мелодию по поющему голосу</small></span><input type="checkbox" id="voice"${ST.voice ? ' checked' : ''}></label><label class="item"><span class="grow"><b>Разбор MP3</b><small>точный — голос отдельно, дольше; быстрый — всё сразу</small></span><select id="parseSel"><option value="ask"${(ST.parse || 'ask') === 'ask' ? ' selected' : ''}>спрашивать</option><option value="deep"${ST.parse === 'deep' ? ' selected' : ''}>точный</option><option value="fast"${ST.parse === 'fast' ? ' selected' : ''}>быстрый</option></select></label><label class="item"><span class="grow"><b>Выход артиста</b><small>занавес, выход, поклон перед концертом</small></span><input type="checkbox" id="introChk"${ST.intro ? ' checked' : ''}></label></div><div class="row"><button class="btn ghost" data-act="reset">Сбросить прогресс</button><button class="btn" data-close="1">Готово</button></div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'playBtn') { if (phase === 'intro') { stopAll(); ui(); return; } if (PL.playing) { if (mode === 'game') endGame(true); else if (mode === 'keys') endKeys(true); else { pausePlayback(); phase = 'idle'; } } else play(); return; }
  if (b.id === 'loadBtn' || d.act === 'load') { $('#modal').hidden = true; $('#file').click(); return; }
  if (b.id === 'libBtn') { libModal(); return; }
  if (b.id === 'tourBtn' || d.act === 'tour') { tourModal(); return; }
  if (b.id === 'setBtn') { setModal(); return; }
  if (b.id === 'procCancel') { cancelProc = true; return; }
  if (b.id === 'skipIntro') { skipIntro(); return; }
  if (b.id === 'recBtn') { if (rec) stopRec(); else startRec(); return; }
  if (b.id === 'midiBtn') { saveMidi(); return; }
  if (b.id === 'anyori') { document.documentElement.classList.add('anyori'); return; }
  if (b.id === 'loopA') { PL.loopA = songTime(); if (PL.loopB !== null && PL.loopB <= PL.loopA) PL.loopB = null; ui(); return; }
  if (b.id === 'loopB') { const t = songTime(); if (t > (PL.loopA || 0) + .5) { PL.loopB = t; seek(PL.loopA || 0); } ui(); return; }
  if (b.id === 'loopX') { PL.loopA = PL.loopB = null; ui(); return; }
  if (d.close) { $('#modal').hidden = true; return; }
  if (d.act === 'again') { $('#modal').hidden = true; play(); return; }
  if (d.act === 'reset') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Точно сбросить?'; return; } localStorage.removeItem(KEY); IDB.clear().catch(() => {}).finally(() => location.reload()); return; }
  if (d.mode) { stopAll(); mode = d.mode; PL.t0 = 0; if (mode === 'study') SC3.cut('study', 999); else SC3.cut('mid', 6); ui(); return; }
  if (d.pick) { $('#modal').hidden = true; selectSong(d.pick); return; }
  if (d.del) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Удалить?'; return; } ST.songs = ST.songs.filter(s => s.id !== d.del); delete ORIG[d.del]; delete BAND[d.del]; delete MIDIB[d.del]; IDB.del(d.del).catch(() => {}); IDB.del('mb-' + d.del).catch(() => {}); if (ST.cur === d.del) selectSong(DEMOS[0].id); save(); libModal(); return; }
  if (d.venue) { ST.venue = +d.venue; save(); SC3.setVenue(ST.venue); tourModal(); return; }
  if (d.instr) { const i = +d.instr; if (!ST.owned.instr.includes(i)) { if (ST.money < SHOP.instr[i].price) return; ST.money -= SHOP.instr[i].price; ST.owned.instr.push(i); } ST.instr = i; AU.setInstrument(i); SC3.setInstrument(i); save(); tourModal(); ui(); return; }
  if (d.char) { const k = d.char; if (!ST.owned.chars.includes(k)) { if (ST.money < SHOP.chars[k]) return; ST.money -= SHOP.chars[k]; ST.owned.chars.push(k); } ST.char = k; SC3.setCharacter(k); save(); tourModal(); ui(); return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'qSel') { ST.quality = t.value; SC3.setQuality(t.value); save(); }
  if (t.id === 'introChk') { ST.intro = t.checked; save(); }
  if (t.id === 'parseSel') { ST.parse = t.value; save(); }
  if (t.id === 'metro') { ST.metro = t.checked; save(); if (PL.A) PL.mNext = MU.beatIdx(PL.A, songTime()); }
  if (t.id === 'waitChk') { ST.wait = t.checked; save(); if (keysG) keysG.wait = t.checked; }
  if (t.id === 'bandSrc') { ST.bandSrc = t.value; save(); if (PL.playing) seek(songTime()); ui(); }
  if (t.id === 'style' || t.id === 'voice') { const now = songTime(), was = PL.playing && phase === 'play'; pausePlayback(); if (t.id === 'style') ST.style = t.value; else ST.voice = t.checked; save(); rearrange(); PL.t0 = now; if (was) startPlayback(); ui(); }
  if (t.id === 'tempo') { const now = songTime(), was = PL.playing; pausePlayback(); PL.tempo = +t.value; PL.t0 = now; if (was) startPlayback(); }
  if (t.id === 'hands') { PL.hands = t.value; }
  if (t.id === 'cam') { camMode = t.value; if (camMode !== 'auto') SC3.cut(camMode, 999, true); else SC3.cut('mid', 5, true); }
});
$('#file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); });
$('#seek').addEventListener('input', e => { seeking = true; $('#tCur').textContent = fmt(+e.target.value / 1000 * songDur()); });
$('#seek').addEventListener('change', e => { seeking = false; seek(+e.target.value / 1000 * songDur()); });
$('#orig').addEventListener('input', () => { const v = +$('#orig').value, was = bandMode(); ST.bandVol = v; save(); setOrigVol(); if (PL.playing && was !== bandMode()) seek(songTime()); });
const stage = $('#stage');
['dragenter', 'dragover'].forEach(ev => stage.addEventListener(ev, e => { e.preventDefault(); $('#drop').hidden = false; }));
['dragleave', 'drop'].forEach(ev => stage.addEventListener(ev, e => { e.preventDefault(); $('#drop').hidden = true; }));
stage.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) openFile(f); });
const ptrLane = new Map();
ov.addEventListener('pointerdown', e => {
  const r = ov.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (mode === 'game' && game && laneGeom) { const l = Math.floor((x - laneGeom.x0) / laneGeom.lw); if (l >= 0 && l < laneGeom.L) { ptrLane.set(e.pointerId, l); laneDown(l); e.preventDefault(); } }
  if (mode === 'keys' && keysG && keyGeom && y >= keyGeom.top) { const G = keyGeom; let hit = null; if (y < G.top + G.kh * .6) for (let p = G.base; p <= G.base + 17; p++) if (isBlk(p) && Math.abs(x - G.kx[p]) < G.ww * .3) hit = p; if (hit === null) { const i = Math.floor((x - G.x0) / G.ww); if (i >= 0 && i < G.whites.length) hit = G.whites[i]; } if (hit !== null) { keyPress(hit, false); e.preventDefault(); } }
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => ov.addEventListener(ev, e => { if (ptrLane.has(e.pointerId)) { laneUp(ptrLane.get(e.pointerId)); ptrLane.delete(e.pointerId); } }));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#modal').hidden = true; return; }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); $('#playBtn').click(); return; }
  const k = e.key.toLowerCase();
  if (mode === 'game' && game) { const l = game.keys.indexOf(k); if (l >= 0) { e.preventDefault(); laneDown(l); } }
  if (mode === 'keys' && keysG) { const i = PCMAP.indexOf(k); if (i >= 0) { e.preventDefault(); keyPress(keysG.base + i, false); } }
});
document.addEventListener('keyup', e => { if (mode === 'game' && game) { const l = game.keys.indexOf(e.key.toLowerCase()); if (l >= 0) laneUp(l); } });
window.__back = () => { if (!$('#modal').hidden) { $('#modal').hidden = true; return 'ok'; } if (!$('#proc').hidden) { cancelProc = true; return 'ok'; } if (PL.playing || phase === 'intro') { $('#playBtn').click(); return 'ok'; } return 'no'; };

/* ---------- Запуск ---------- */
let last = performance.now(), uiT = 0, glOK = true, busyT = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - last) / 1000); last = ts;
  try {
    if (phase === 'intro') introStep(dt); else if (phase === 'finale') finaleStep(dt);
    if (PL.fx.length) { const now = songTime(); while (PL.fx.length && PL.fx[0][0] <= now) { const f = PL.fx.shift(); if (now - f[0] < .3) SC3.spark(f[1], f[2], f[3]); } }
    /* пока идёт разбор, 3D-сцена почти не рисуется: процессор нужен нейросети */
    const busy = !$('#proc').hidden; busyT += dt;
    if (glOK && (!busy || busyT > 1)) { busyT = 0; SC3.frame(sceneCtl(dt)); }
    drawOverlay(songTime()); uiT += dt; if (uiT > .2) { uiT = 0; tickUI(); }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
/* заставка: сцена + звуки рояля; звуки грузятся сразу, чтобы первое ▶ играло без ожидания */
function splash() {
  const sp = $('#splash'), bar = $('#spBar'), txt = $('#spText'), t0 = performance.now(); let done = false;
  const tick = () => { if (done) return; const k = AU.total ? AU.loaded / AU.total : 0; bar.style.width = (20 + 80 * k).toFixed(0) + '%'; txt.textContent = k < 1 ? 'Настраиваю рояль: ' + AU.loaded + ' из ' + AU.total + ' нот' : 'Готово';
    if (k >= 1 || performance.now() - t0 > 8000) { done = true; sp.classList.add('out'); setTimeout(() => sp.remove(), 700); } else setTimeout(tick, 120); };
  bar.style.width = '12%'; txt.textContent = 'Готовлю сцену…';
  requestAnimationFrame(() => requestAnimationFrame(() => { AU.load().then(() => { for (const v of new Set((PL.band ? PL.band.ev : []).filter(e => e[0] === 'n').map(e => e[5]))) AU.loadBandVoice(v); }).catch(() => {}); tick(); }));
}
function start() {
  try { SC3.init($('#gl'), { venue: ST.venue, character: ST.char, instrument: ST.instr, quality: ST.quality }); } catch (e) { glOK = false; console.error(e); toast('3D-графика недоступна на этом устройстве: ' + e.message, 8000); }
  $('#metro').checked = !!ST.metro; $('#waitChk').checked = !!ST.wait;
  AU.instr = ST.instr; selectSong(ST.cur); ui(); requestAnimationFrame(frame); splash();
  window.addEventListener('resize', () => SC3.resize()); new ResizeObserver(() => SC3.resize()).observe($('#gl'));
  window.__setBand = (id, b) => { BAND[id] = b; ui(); }; /* для проверок */
  window.__maestro = { get PL() { return PL; }, get ST() { return ST; }, get game() { return game; }, get keysG() { return keysG; }, transcribe, play, songTime, laneDown, laneUp, keyPress, skipIntro, get phase() { return phase; }, selectSong, concertDone, startRec, stopRec };
}
start();
})();
