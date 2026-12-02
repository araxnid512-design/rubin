'use strict';
// старые встроенные браузеры Android (WebView до версии 99) не умеют скруглённые прямоугольники
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.max(0, Math.min(typeof r === 'number' ? r : (r && r[0]) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
  this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
// ===== Данные: бойцы, техника, пришельцы, турели, способности, улучшения, 20 уровней =====
const WORLD = 3200, X0 = 205, X1 = WORLD - 215;

// fire: способ стрельбы; w/h — габариты; mz — точка вылета относительно ног
// lvl — с какого уровня можно купить в штабе, price — цена в медалях (0 — есть с начала)
// tier — с какого уровня базы боец доступен в бою (базу развивают прямо во время боя)
const UNITS = {
  rifle:  {n:'Автоматчик', d:'Основа армии. Стреляет и по воздушным целям', cost:50, cd:1.6, hp:100, dmg:11, rate:.5, range:200, sp:52, air:1, w:14, h:32, mz:[19.3,-26.5], fire:'bullet', snd:'rifle', tier:1, lvl:1, price:0, piv:[0,-28], sc:1.3},
  rpg:    {n:'Гранатомётчик', d:'Ракета по площади, двойной урон по бронированным', cost:120, cd:3.5, hp:110, dmg:48, rate:2.4, range:270, sp:46, splash:55, anti:2, w:14, h:32, mz:[21,-30], fire:'rocket', snd:'rocket', tier:1, lvl:1, price:0, piv:[0,-28], kneel:7.4, sc:1.3},
  mg:     {n:'Пулемётчик', d:'Шквальный огонь по рою и летающим целям', cost:150, cd:4, hp:180, dmg:7, rate:.11, range:230, sp:40, air:1, w:16, h:32, mz:[26.8,-26.4], fire:'bullet', snd:'mg', tier:1, lvl:2, price:8, piv:[0,-28], kneel:7.4, sc:1.3},
  medic:  {n:'Медик', d:'Лечит раненых бойцов поблизости', cost:110, cd:5, hp:110, dmg:7, rate:.7, range:160, sp:50, heal:16, healR:130, w:14, h:32, mz:[14.7,-26.5], fire:'bullet', snd:'pistol', tier:1, lvl:3, price:10, piv:[0,-28], kneel:7.4, sc:1.3},
  sniper: {n:'Снайпер', d:'Огромная дальность и урон. Держится за спинами', cost:180, cd:6, hp:80, dmg:130, rate:2.6, range:520, sp:44, air:1, back:1, w:14, h:32, mz:[29.2,-26.4], fire:'bullet', snd:'sniper', tier:2, lvl:4, price:12, piv:[0,-28], kneel:7.4, sc:1.3},
  shield: {n:'Штурмовик', d:'Щит и дробовик. Принимает удар на себя', cost:140, cd:4.5, hp:340, armor:.3, dmg:26, rate:1.1, range:80, sp:44, w:18, h:34, mz:[18.6,-26.4], fire:'bullet', snd:'shotgun', tier:2, lvl:5, price:14, piv:[0,-28], sc:1.3},
  drone:  {n:'Ударный дрон', d:'Летает. Недосягаем для ближнего боя', cost:200, cd:6, hp:120, dmg:20, rate:.45, range:190, sp:80, fly:1, air:1, mech:1, w:30, h:14, mz:[16,5], fire:'bullet', snd:'mg', tier:2, lvl:6, price:16, piv:[4,3], aimMin:-.4, aimMax:.9},
  apc:    {n:'БТР', d:'Быстрая броня. Автопушка бьёт и по воздуху', cost:260, cd:8, hp:760, armor:.25, armored:1, mech:1, dmg:16, rate:.2, range:240, sp:62, air:1, w:72, h:34, mz:[46,-31], fire:'bullet', snd:'autocannon', tier:2, lvl:7, price:18, piv:[8,-34], aimMin:-1.1, aimMax:.1},
  exo:    {n:'Экзоскелет', d:'Огнемёт и тяжёлая броня. Выжигает рой', cost:320, cd:9, hp:700, armor:.3, armored:1, mech:1, dmg:10, rate:.1, range:115, sp:36, w:30, h:46, mz:[30,-27], fire:'flame', snd:'flame', tier:3, lvl:10, price:24, piv:[4,-30], aimMin:-.35, aimMax:.3},
  tank:   {n:'Танк', d:'Мощный снаряд по площади и толстая броня', cost:450, cd:14, hp:1300, armor:.35, armored:1, mech:1, dmg:135, rate:2.8, range:340, sp:28, splash:75, w:84, h:36, mz:[66,-30], fire:'shell', snd:'cannon', tier:3, lvl:11, price:28, piv:[4,-31], aimMin:-.3, aimMax:.08},
  mlrs:   {n:'РСЗО «Град»', d:'Реактивная система залпового огня: шесть ракет по площади издалека', cost:420, cd:14, hp:520, armor:.2, armored:1, mech:1, dmg:52, rate:7, range:560, splash:52, salvo:6, sp:32, back:1, w:80, h:40, mz:[-44,-24], fire:'salvo', snd:'rocket', tier:3, lvl:13, price:32, piv:[6,-24], turn:1},
  heli:   {n:'Боевой вертолёт', d:'Летает высоко. Ракеты по земле и воздуху', cost:480, cd:16, hp:700, armor:.15, mech:1, fly:1, air:1, dmg:42, rate:1.5, range:290, splash:42, sp:68, alt:[165,195], w:76, h:26, mz:[26,10], fire:'rocket', snd:'rocket', tier:4, lvl:15, price:36},
  mech:   {n:'Шагоход «Молот»', d:'Рельсотрон пробивает всех врагов на линии огня', cost:700, cd:22, hp:2300, armor:.4, armored:1, mech:1, dmg:300, rate:3.2, range:430, sp:22, w:60, h:80, mz:[52,-61], fire:'rail', snd:'rail', tier:4, lvl:17, price:42, piv:[-2,-61], aimMin:-.5, aimMax:.15},
  eng:    {n:'Инженер', d:'Чинит технику на ходу и ставит мины на пути пришельцев', cost:130, cd:6, hp:120, dmg:9, rate:.55, range:170, sp:48, heal:24, healR:150, fixMech:1, mine:9, mineDmg:150, w:14, h:32, mz:[14.7,-26.5], fire:'bullet', snd:'pistol', tier:2, lvl:8, price:16, piv:[0,-28], kneel:7.4, sc:1.3},
  fpv:    {n:'FPV-дрон', d:'Дрон-камикадзе с гранатой: врезается во врага и взрывается. Страшен для брони', cost:90, cd:2.5, hp:40, dmg:230, rate:1, range:14, sp:135, fly:1, air:1, mech:1, splash:42, anti:1.8, fire:'kamikaze', alt:[60,95], w:18, h:10, mz:[8,2], snd:'boom', tier:2, lvl:9, price:16},
  zsu:    {n:'«Тунгуска»', d:'Зенитный комплекс: спаренные пушки и ракеты. Первым делом сбивает всё, что летает', cost:380, cd:12, hp:850, armor:.25, armored:1, mech:1, dmg:15, rate:.12, range:380, sp:34, air:1, antiAir:2.4, airFirst:1, w:78, h:40, mz:[40,-34.5], fire:'bullet', snd:'autocannon', tier:3, lvl:12, price:26, piv:[4,-36], aimMin:-1.3, aimMax:.05},
  msta:   {n:'«Мста-С»', d:'Самоходная гаубица 152 мм: тяжёлые снаряды навесом через всё поле', cost:620, cd:18, hp:950, armor:.25, armored:1, mech:1, dmg:230, rate:6.5, range:900, splash:95, sp:26, back:1, arty:1, w:88, h:40, mz:[83,-35], fire:'mortar', snd:'cannon', tier:4, lvl:16, price:40, piv:[8,-35], aimMin:-1.05, aimMax:-.45},
  t90:    {n:'Т-90М «Прорыв»', d:'Новейший танк: мощная пушка, толстая броня, активная защита сбивает часть снарядов и кислоты', cost:700, cd:18, hp:2100, armor:.45, armored:1, mech:1, dmg:190, rate:2.6, range:360, sp:30, splash:80, kaz:.35, w:86, h:38, mz:[68,-31], fire:'shell', snd:'cannon', tier:4, lvl:19, price:50, piv:[4,-31], aimMin:-.3, aimMax:.08},
};
const UNIT_ORDER = ['rifle', 'rpg', 'mg', 'medic', 'sniper', 'shield', 'eng', 'drone', 'fpv', 'apc', 'exo', 'tank', 'zsu', 'mlrs', 'heli', 'msta', 'mech', 't90'];

// lvl — с какого уровня появляется в улье, wt — частота, wv — с какой волны боя улей «дорастает» до этого вида, cap — сколько таких одновременно на поле
const ALIENS = {
  crawler: {n:'Ползун', d:'Быстрый и слабый. Нападает роем', hp:45, dmg:8, rate:.55, range:20, sp:110, cost:10, reward:10, w:26, h:14, mz:[14,-8], wv:0, lvl:1, wt:5, sc:1.15},
  warrior: {n:'Воин', d:'Когти-клинки, ближний бой', hp:140, dmg:17, rate:.95, range:24, sp:55, cost:22, reward:20, w:20, h:36, mz:[14,-24], wv:0, lvl:1, wt:4, sc:1.15},
  spitter: {n:'Плевун', d:'Плюётся кислотой издалека', hp:95, dmg:22, rate:1.9, range:230, sp:44, cost:30, reward:26, fire:'acid', splash:34, w:24, h:28, mz:[12,-20], snd:'acid', wv:0, lvl:2, wt:3, sc:1.15},
  flyer:   {n:'Скат', d:'Летает, недосягаем для ближнего боя', hp:110, dmg:14, rate:1, range:160, sp:72, fly:1, air:1, cost:34, reward:30, fire:'plasma', w:44, h:12, mz:[16,2], snd:'plasma', wv:1, lvl:3, wt:3, sc:1.1},
  brute:   {n:'Громила', d:'Бронированное чудовище', hp:750, armor:.25, armored:1, dmg:48, rate:1.5, range:32, sp:30, cost:90, reward:80, w:46, h:66, mz:[24,-30], wv:2, lvl:5, wt:1.6},
  weaver:  {n:'Ткач', d:'Лечит пришельцев рядом. Убивайте первым', hp:170, dmg:10, rate:1.2, range:180, sp:40, heal:18, healR:140, cost:55, reward:45, fire:'plasma', w:26, h:44, mz:[10,-34], snd:'plasma', wv:1, lvl:6, wt:1.2, sc:1.1},
  stalker: {n:'Невидимка', d:'Невидим, пока не подберётся вплотную', hp:130, dmg:22, rate:.8, range:24, sp:85, cloak:1, cost:40, reward:36, w:20, h:34, mz:[14,-22], wv:2, lvl:7, wt:1.2, sc:1.15},
  bomber:  {n:'Бомбардир', d:'Летает и сбрасывает кислоту на наземные цели', hp:170, dmg:28, rate:2.2, range:120, sp:52, fly:1, noAir:1, cost:46, reward:42, fire:'acid', splash:50, w:52, h:16, mz:[0,10], snd:'acid', wv:2, lvl:8, wt:1.5, sc:1.1},
  shielder:{n:'Хранитель', d:'Поле: пришельцы рядом (кроме боссов) получают на 30% меньше урона', hp:280, dmg:12, rate:1.3, range:170, sp:36, aura:130, cost:62, reward:56, fire:'plasma', w:28, h:46, mz:[10,-36], snd:'plasma', wv:3, lvl:11, wt:1.2, sc:1.1},
  carrier: {n:'Носитель', d:'Медленный. На ходу выпускает ползунов', hp:950, armor:.2, armored:1, dmg:22, rate:1.4, range:30, sp:22, spawn:'crawler', spawnT:4.5, cost:120, reward:110, w:64, h:54, mz:[30,-20], wv:3, lvl:13, wt:1},
  titan:   {n:'Титан', d:'Исполинский шагоход с лучевой пушкой', hp:4500, armor:.35, armored:1, dmg:120, rate:3, range:290, splash:95, sp:15, cost:0, reward:600, fire:'beam', boss:1, w:110, h:150, mz:[62,-118], snd:'beam'},
  queen:   {n:'Королева улья', d:'Повелительница вторжения. Плюётся кислотой и зовёт воинов', hp:15000, armor:.35, armored:1, dmg:80, rate:2.4, range:330, splash:65, salvo:3, sp:11, spawn:'warrior', spawnT:8, cost:0, reward:1500, fire:'acid', boss:1, w:150, h:130, mz:[74,-92], snd:'acid'},
  burrower:{n:'Копатель', d:'Роет под землёй, проходит под войсками и вылезает у самой базы', hp:280, armor:.15, armored:1, dmg:19, rate:.9, range:26, sp:48, dig:1, digSp:92, cost:55, reward:50, w:34, h:24, mz:[16,-10], wv:2, lvl:9, wt:.9, cap:3, sc:1.1},
  dropship:{n:'Десантный корабль', d:'Летит к передовой и сбрасывает трёх воинов прямо на позиции. Сбивайте заранее', hp:480, armor:.2, armored:1, dmg:0, rate:99, range:0, sp:62, fly:1, cargo:3, carry:'warrior', cost:100, reward:90, w:72, h:26, mz:[0,0], wv:3, lvl:12, wt:.7, cap:2},
  jammer:  {n:'Глушитель', d:'Излучает помехи: пока жив, способности и исследования идут на треть медленнее. Прячется за спинами', hp:240, dmg:11, rate:1.3, range:210, sp:34, back:1, jam:1, fire:'plasma', snd:'plasma', cost:70, reward:75, w:30, h:44, mz:[10,-34], wv:2, lvl:15, wt:.55, cap:2, sc:1.1},
};
ALIENS.nest = {n:'Гнездо', d:'Растёт посреди поля и плодит ползунов. Пока цело — дорога к улью закрыта', hp:1300, armor:.2, armored:1, dmg:0, rate:99, range:0, sp:0, cost:0, reward:100, w:70, h:50, mz:[0,-20], spawn:'crawler', spawnT:8.5, nest:1};
// крупнее модели — масштабируем габариты и точки выстрела
for (const tbl of [UNITS, ALIENS]) for (const id in tbl) { const d = tbl[id]; if (!d.sc) continue; d.w *= d.sc; d.h *= d.sc; d.mz = d.mz.map(v => v * d.sc); if (d.piv) d.piv = d.piv.map(v => v * d.sc); }
const ALIEN_ORDER = ['crawler', 'warrior', 'spitter', 'flyer', 'brute', 'weaver', 'stalker', 'bomber', 'burrower', 'shielder', 'dropship', 'carrier', 'jammer'];
// фазы боссов: при падении здоровья ниже at босс меняется
ALIENS.titan.phases = [
  {at:.6, n:'ТИТАН СБРОСИЛ БРОНЮ', s:'Броня слабее, но он быстрее и злее', set:{armor:.18, rate:2.4, sp:20}, plates:1},
  {at:.25, n:'ТИТАН: ПЕРЕГРУЗКА', s:'Луч бьёт вдвое шире — рассредоточьте войска!', set:{splash:150, rate:1.6}, over:1}];
ALIENS.queen.phases = [
  {at:.55, n:'КОРОЛЕВА ЗОВЁТ РОЙ', s:'Рой слетается на её защиту', set:{salvo:5, spawnT:5}, summon:[['crawler', 8], ['warrior', 3], ['flyer', 2]]},
  {at:.25, n:'ПСИ-ВОЛНА', s:'Королева оглушила всех вокруг', set:{rate:1.7, sp:16}, stun:[430, 2.5], summon:[['stalker', 3], ['bomber', 2]], over:1}];

const TURRETS = {
  mg:     {n:'Пулемётная турель', d:'Скорострельная, по земле и воздуху', cost:200, dmg:9, rate:.13, range:380, air:1, ground:1, fire:'bullet', snd:'mg', len:22, tier:1, lvl:1, price:0},
  rocket: {n:'Ракетная установка', d:'Ракеты по площади, только наземные цели', cost:350, dmg:70, rate:2, range:440, splash:60, ground:1, anti:1.5, fire:'rocket', snd:'rocket', len:20, tier:1, lvl:2, price:10},
  aa:     {n:'Зенитка', d:'Сбивает летающих пришельцев', cost:260, dmg:42, rate:.5, range:520, air:1, flakR:44, fire:'flak', snd:'flak', len:26, tier:1, lvl:3, price:10},
  mortar: {n:'Миномёт', d:'Огромная дальность, урон по площади', cost:450, dmg:110, rate:3.2, range:820, minr:240, splash:85, ground:1, fire:'mortar', snd:'mortar', len:18, tier:2, lvl:7, price:18},
  laser:  {n:'Лазерная пушка', d:'Непрерывный луч по любым целям, видит невидимок', cost:600, dmg:7.5, rate:.1, range:470, air:1, ground:1, seeCloak:1, fire:'laser', snd:'laser', len:24, tier:3, lvl:14, price:30},
};
const TURRET_ORDER = ['mg', 'rocket', 'aa', 'mortar', 'laser'];
const SLOTS = [{x:152, y:-150}, {x:93, y:-222}, {x:186, y:-62}, {x:26, y:-176}, {x:152, y:-100}];
const SLOT_SHOP = [null, null, null, {lvl:6, price:15}, {lvl:12, price:25}];

const ABILS = {
  air:     {n:'Авиаудар', s:'Авиаудар', i:'air', d:'Ковровая бомбардировка выбранного участка', cd:40, target:1, r:170, bombs:8, dmg:150, lvl:1, price:0},
  emp:     {n:'ЭМИ-удар', s:'ЭМИ', i:'emp', d:'Оглушает пришельцев в радиусе на 5 секунд', cd:50, target:1, r:210, stun:5, dmg:35, lvl:5, price:14},
  reinf:   {n:'Подкрепление', s:'Десант', i:'reinf', d:'Пять автоматчиков с парашютами', cd:70, cnt:5, rpg:0, lvl:9, price:18},
  missile: {n:'Ракетный удар', s:'Ракета', i:'missile', d:'Тяжёлая ракета: огромный урон в точке', cd:90, target:1, r:150, dmg:900, cnt:1, lvl:16, price:30},
  nuke:    {n:'Ядерный удар', s:'Ядерка', i:'nuke', d:'Последний довод: испепеляет всё в огромном радиусе и сносит треть улья. Заряд копится 5 минут, пуск стоит ₵2500', cd:300, cost:2500, target:1, r:420, dmg:6000, full:1, lvl:18, price:60},
};
const ABIL_ORDER = ['air', 'emp', 'reinf', 'missile', 'nuke'];

// ---------- звания: три ранга для каждого бойца, турели и способности ----------
// каждый ранг бойца: +12% здоровья и урона; турели: +12% урона; способности: −10% перезарядки
// add — прибавить, mul — умножить, set — заменить
const W2 = {
  droneRk: {fire:'rocket', dmg:40, rate:3, range:210, splash:35, ground:1, snd:'rocket'},
  tankMg:  {fire:'bullet', dmg:8, rate:.15, range:260, air:1, snd:'mg'},
  heliGun: {fire:'bullet', dmg:14, rate:.18, range:240, air:1, snd:'autocannon'},
  zsuMsl:  {fire:'rocket', dmg:110, rate:3.2, range:520, air:1, airOnly:1, splash:30, snd:'rocket'},
  zsuMsl2: {fire:'rocket', dmg:170, rate:2.3, range:600, air:1, airOnly:1, splash:36, snd:'rocket'},
};
const RANKS = {
  'u:rifle':  [{d:'Опыт: +12% здоровья и урона'}, {d:'Подствольник: каждый 4-й выстрел — граната', set:{grenade:4}}, {d:'Бронебойные патроны: дальность +40, пробивают броню', add:{range:40}, set:{ap:.5}}],
  'u:rpg':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Тандемная боевая часть: ×3 урон по броне', set:{anti:3}}, {d:'Сдвоенный пуск: две ракеты за выстрел', set:{salvo:2}}],
  'u:mg':     [{d:'Опыт: +12% здоровья и урона'}, {d:'Бронебойная лента: пробивает броню', set:{ap:.6}}, {d:'Станковый пулемёт: темп +30%, дальность +30', mul:{rate:.77}, add:{range:30}}],
  'u:medic':  [{d:'Опыт: +12% здоровья и урона'}, {d:'Полевая хирургия: лечение +60%', mul:{heal:1.6}}, {d:'Групповая помощь: радиус лечения +70', add:{healR:70}}],
  'u:sniper': [{d:'Опыт: +12% здоровья и урона'}, {d:'Крупный калибр: пуля пробивает навылет', set:{pierce:1}}, {d:'Оптика: дальность +100, 30% шанс двойного урона', add:{range:100}, set:{crit:.3}}],
  'u:shield': [{d:'Опыт: +12% здоровья и урона'}, {d:'Удар щитом: оглушает врага на 1 с', set:{bash:1}}, {d:'Тяжёлый щит: броня +15%', add:{armor:.15}}],
  'u:drone':  [{d:'Опыт: +12% здоровья и урона'}, {d:'Ракеты: раз в 3 с бьёт ракетой по земле', set:{w2:'droneRk'}}, {d:'Форсаж: скорость +30%, здоровье +25%', mul:{sp:1.3, hp:1.25}}],
  'u:apc':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Десант: высаживает двух автоматчиков', set:{troops:2}}, {d:'Пушка 30 мм: урон +40%', mul:{dmg:1.4}}],
  'u:exo':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Напалм: враги горят ещё 3 с', set:{burn:14}}, {d:'Усиленный огнемёт: дальность +25, броня +10%', add:{range:25, armor:.1}}],
  'u:tank':   [{d:'Опыт: +12% здоровья и урона'}, {d:'Кумулятивный снаряд: ×1.8 урон по броне', set:{anti:1.8}}, {d:'Зенитный пулемёт на башне: бьёт и по воздуху', set:{w2:'tankMg'}}],
  'u:mlrs':   [{d:'Опыт: +12% здоровья и урона'}, {d:'Полный пакет: 9 ракет в залпе', set:{salvo:9}}, {d:'Термобарические ракеты: площадь +40%, перезарядка −25%', mul:{splash:1.4, rate:.75}}],
  'u:heli':   [{d:'Опыт: +12% здоровья и урона'}, {d:'ПТУР: две ракеты, ×2 урон по броне', set:{salvo:2, anti:2}}, {d:'Курсовая пушка: бьёт и по воздуху', set:{w2:'heliGun'}}],
  'u:mech':   [{d:'Опыт: +12% здоровья и урона'}, {d:'Перегрузка рельсотрона: урон +30%', mul:{dmg:1.3}}, {d:'Реактор: перезарядка −30%, броня +10%', mul:{rate:.7}, add:{armor:.1}}],
  'u:eng':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Ремкомплект: ремонт техники +60%', mul:{heal:1.6}}, {d:'Сапёр: мины чаще и мощнее на 50%', mul:{mine:.65, mineDmg:1.5}}],
  'u:fpv':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Тандемная граната: ×2,6 урон по броне', set:{anti:2.6}}, {d:'Термобарическая: радиус взрыва +60%', mul:{splash:1.6}}],
  'u:zsu':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Новые ракеты: мощнее, чаще и дальше', set:{w2:'zsuMsl2'}}, {d:'Осколочные снаряды: урон пушек +35%, дальность +60', mul:{dmg:1.35}, add:{range:60}}],
  'u:msta':   [{d:'Опыт: +12% здоровья и урона'}, {d:'Активно-реактивный снаряд: дальность +250', add:{range:250}}, {d:'Кассетный снаряд: три разрыва', set:{salvo:3}}],
  'u:t90':    [{d:'Опыт: +12% здоровья и урона'}, {d:'Ракета через ствол: ×2 урон по броне', set:{anti:2}}, {d:'Зенитный пулемёт на башне: бьёт и по воздуху', set:{w2:'tankMg'}}],
  't:mg':     [{d:'Точная наводка: +12% урона'}, {d:'Бронебойные: пробивают броню', set:{ap:.5}}, {d:'Спаренные стволы: темп +30%', mul:{rate:.77}}],
  't:rocket': [{d:'Точная наводка: +12% урона'}, {d:'Двойной пуск: две ракеты', set:{salvo:2}}, {d:'Зенитные ракеты: бьёт и летающих', set:{air:1}}],
  't:aa':     [{d:'Точная наводка: +12% урона'}, {d:'Автомат заряжания: темп +30%', mul:{rate:.77}}, {d:'Шрапнель: радиус разрыва +60%', mul:{flakR:1.6}}],
  't:mortar': [{d:'Точная наводка: +12% урона'}, {d:'Фугас: площадь +30%', mul:{splash:1.3}}, {d:'Батарея: два снаряда за выстрел', set:{salvo:2}}],
  't:laser':  [{d:'Точная наводка: +12% урона'}, {d:'Фокусировка: урон +30%', mul:{dmg:1.3}}, {d:'Дальнобойная линза: дальность +100', add:{range:100}}],
  'a:air':    [{d:'Опытные лётчики: перезарядка −10%'}, {d:'Тяжёлое крыло: 12 бомб', set:{bombs:12}}, {d:'Напалм: урон бомб +50%', mul:{dmg:1.5}}],
  'a:emp':    [{d:'Быстрый заряд: перезарядка −10%'}, {d:'Усилитель: радиус +80', add:{r:80}}, {d:'Перегрузка: оглушение 7 с, урон ×3', set:{stun:7}, mul:{dmg:3}}],
  'a:reinf':  [{d:'Быстрая выброска: перезарядка −10%'}, {d:'Рота: восемь бойцов', set:{cnt:8}}, {d:'Спецназ: с ними два гранатомётчика', set:{rpg:2}}],
  'a:missile':[{d:'Расчёт пуска: перезарядка −10%'}, {d:'Мощный заряд: радиус +60', add:{r:60}}, {d:'Кассетная часть: три ракеты', set:{cnt:3}}],
  'a:nuke':   [{d:'Ускоренная сборка: заряд −10%'}, {d:'Дешёвый пуск: стоимость −30%', mul:{cost:.7}}, {d:'Мегатонна: радиус +30%, урон +50%', mul:{r:1.3, dmg:1.5}}],
};
function applyRanks(base, key, r) {
  const d = Object.assign({}, base), kind = key[0];
  for (let i = 0; i < r; i++) {
    const R = RANKS[key][i];
    if (kind === 'u') { d.hp *= 1.12; d.dmg *= 1.12; }
    else if (kind === 't') d.dmg *= 1.12;
    else d.cd *= .9;
    for (const k in R.add || {}) d[k] = (d[k] || 0) + R.add[k];
    for (const k in R.mul || {}) d[k] = (d[k] || 0) * R.mul[k];
    for (const k in R.set || {}) d[k] = R.set[k];
  }
  if (typeof d.w2 === 'string') d.w2 = W2[d.w2];
  return d;
}

UNITS.zsu.w2 = W2.zsuMsl;

// цена уровня l (0..max-1) = c0 * (l + 1)
const UPGRADES = {
  armor:  {n:'Бронежилеты', i:'armor', d:'+10% здоровья бойцов и техники', max:6, c0:4},
  ammo:   {n:'Боеприпасы', i:'ammo', d:'+10% урона бойцов и техники', max:6, c0:4},
  supply: {n:'Снабжение', i:'crate', d:'+1 кредит в секунду', max:6, c0:4},
  budget: {n:'Резерв', i:'money', d:'+100 кредитов в начале боя', max:3, c0:3},
  train:  {n:'Казармы', i:'timer', d:'−10% времени подготовки бойцов', max:3, c0:5},
  sky:    {n:'Авиаподдержка', i:'plane', d:'−15% перезарядки способностей', max:3, c0:5},
  walls:  {n:'Укрепления', i:'wall', d:'+15% прочности базы', max:6, c0:3},
  eng:    {n:'Инженеры', i:'wrench', d:'+15% урона турелей, −8% их цены', max:6, c0:3},
  sci:    {n:'НИИ', i:'flask', d:'Исследования в бою: −20% времени и −10% цены', max:3, c0:4},
};
const UPG_TROOPS = ['armor', 'ammo', 'supply', 'budget', 'train', 'sky'], UPG_BASE = ['walls', 'eng', 'sci'];

// ---------- развитие базы в бою ----------
// бой начинается с уровня базы I (пехота); следующий уровень исследуется за кредиты и время
const TIERS = [null, {n:'Пехота'}, {n:'Спецназ и лёгкая броня', cost:350, t:18}, {n:'Тяжёлая техника', cost:800, t:26}, {n:'Авиация и шагоходы', cost:1200, t:32}];
// полевые улучшения: n-й уровень требует уровня базы n, действуют до конца боя
const FIELD = {
  wpn: {n:'Оружие', i:'rifle', d:'+12% урона войскам', c:[200, 450, 800]},
  arm: {n:'Броня', i:'shield', d:'+15% прочности войскам', c:[200, 450, 800]},
  log: {n:'Логистика', i:'truck', d:'+2 ₵/с к доходу', c:[250, 500, 850]},
};
const FIELD_ORDER = ['wpn', 'arm', 'log'];

// ---------- 20 уровней ----------
const CHAPTERS = ['Первый контакт', 'Огненный пояс', 'Холодный фронт', 'Сердце улья'];
const LEVELS_RAW = [
  ['Пригород', 'suburb', 0, 'Первая высадка. Рой мелких тварей рвётся к жилым кварталам.'],
  ['Ночная окраина', 'suburb', 1, 'Пришельцы атакуют под покровом ночи. Появились плевуны.'],
  ['Шоссе', 'highway', 0, 'Трасса перекрыта. В небе скаты — нужны стрелки и зенитки.'],
  ['Мост', 'highway', 1, 'Удержите мост — единственный путь отхода беженцев.'],
  ['Заправка', 'industrial', 0, 'Громилы — бронированные чудовища. Гранатомёты бьют их вдвое сильнее.'],
  ['Промзона', 'industrial', 1, 'Ткачи лечат сородичей. Убивайте их первыми.'],
  ['Завод', 'industrial', 0, 'Невидимки подкрадываются вплотную — турели их не замечают.'],
  ['Порт', 'port', 0, 'Бомбардиры сбрасывают кислоту с неба.'],
  ['Доки', 'port', 1, 'Улей разросся у причалов. Появились элитные пришельцы.'],
  ['Аэродром', 'desert', 0, 'Под песками пробуждается Титан — исполинский шагоход.'],
  ['Пустыня', 'desert', 1, 'Хранители накрывают пришельцев защитным полем.'],
  ['Снежная застава', 'winter', 0, 'Зима не остановила вторжение. Улей продолжает эволюцию.'],
  ['Северный город', 'winter', 1, 'Носители выпускают ползунов прямо на ходу.'],
  ['Тайга', 'forest', 0, 'Лес кишит пришельцами. Лазерные пушки уже на складе.'],
  ['Мегаполис', 'mega', 1, 'Ночной город в огне. Титан снова в строю.'],
  ['Небоскрёбы', 'mega', 1, 'Улей бросает в бой лучших бойцов.'],
  ['Заражённая зона', 'alien', 0, 'Земля превратилась в живую плоть улья.'],
  ['Сердце заражения', 'alien', 1, 'Два титана охраняют подступы.'],
  ['Под кораблём', 'alien', 0, 'Корабль-матка висит прямо над головой.'],
  ['Корабль-матка', 'alien', 1, 'Последний рубеж. Королева улья лично ведёт рой.'],
];
const BOSSES = {10: [['titan', 5]], 15: [['titan', 6]], 18: [['titan', 4], ['titan', 7]], 19: [['titan', 3], ['titan', 6]], 20: [['titan', 2], ['queen', 4], ['titan', 6]]};
const LEVELS = LEVELS_RAW.map(([n, theme, night, d], i) => {
  const L = i + 1;
  const pool = ALIEN_ORDER.filter(id => ALIENS[id].lvl <= L).map(id => {
    const a = ALIENS[id], w = id === 'crawler' ? Math.max(2, a.wt - L * .15) : a.wt;
    return [id, w, Math.max(a.lvl === L && L > 1 ? 1 : 0, a.wv)];
  });
  return {L, n, theme, night, d, chapter: Math.floor(i / 5),
    ebase: L === 20 ? 15000 : Math.round((3000 + 360 * (L - 1) + 40 * Math.max(0, L - 12) ** 2) / 100) * 100,
    rate: 4 + .1 * (L - 1) + .012 * (L - 1) ** 2, waveGap: Math.max(28, 45 - L),
    hpm: 1 + .04 * (L - 1) + .0032 * (L - 1) ** 2, dmm: 1 + .032 * (L - 1) + .0018 * (L - 1) ** 2, elite: L >= 9 ? (L - 8) * .03 : 0,
    pool, boss: BOSSES[L] || [], reward: Math.round(12 + 3 * L), final: L === 20,
    nests: L < 3 ? 0 : L < 8 ? 1 : L < 14 ? 2 : 3, pods: L >= 6};
});
const ENDLESS = {n:'Бесконечная оборона', d:'Волна за волной, и каждая сильнее прежней. Сколько продержится ваш рубеж?', theme:'mega', night:1, L:10, ebase:0, rate:4.5, waveGap:30, hpm:1, dmm:1, elite:0, endless:1, boss:[], nests:2, pods:1,
  pool: ALIEN_ORDER.map((id, i) => [id, ALIENS[id].wt, Math.max(0, i * 2 - 2)])};
const DEMO = {n:'', theme:'suburb', L:5, ebase:1, rate:7, waveGap:20, hpm:1, dmm:1, elite:0, demo:1, boss:[],
  pool:[['crawler', 4, 0], ['warrior', 4, 0], ['spitter', 3, 0], ['flyer', 2, 0], ['brute', 1, 0], ['bomber', 1, 0], ['shielder', 1, 0]]};
