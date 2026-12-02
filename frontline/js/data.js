'use strict';
// ===== Данные: бойцы, техника, пришельцы, турели, способности, улучшения, 20 уровней =====
const WORLD = 2600, X0 = 205, X1 = WORLD - 215;

// fire: способ стрельбы; w/h — габариты; mz — точка вылета относительно ног
// lvl — с какого уровня можно купить в штабе, price — цена в медалях (0 — есть с начала)
const UNITS = {
  rifle:  {n:'Автоматчик', d:'Основа армии. Стреляет и по воздушным целям', cost:50, cd:1.6, hp:100, dmg:11, rate:.5, range:200, sp:52, air:1, w:14, h:32, mz:[18,-21], fire:'bullet', snd:'rifle', lvl:1, price:0},
  rpg:    {n:'Гранатомётчик', d:'Ракета по площади, двойной урон по бронированным', cost:120, cd:3.5, hp:110, dmg:48, rate:2.4, range:270, sp:46, splash:55, anti:2, w:14, h:32, mz:[19,-27], fire:'rocket', snd:'rocket', lvl:1, price:0},
  mg:     {n:'Пулемётчик', d:'Шквальный огонь по рою и летающим целям', cost:150, cd:4, hp:180, dmg:7, rate:.11, range:230, sp:40, air:1, w:16, h:32, mz:[23,-19], fire:'bullet', snd:'mg', lvl:2, price:8},
  medic:  {n:'Медик', d:'Лечит раненых бойцов поблизости', cost:110, cd:5, hp:110, dmg:7, rate:.7, range:160, sp:50, heal:16, healR:130, w:14, h:32, mz:[14,-21], fire:'bullet', snd:'pistol', lvl:3, price:10},
  sniper: {n:'Снайпер', d:'Огромная дальность и урон. Держится за спинами', cost:180, cd:6, hp:80, dmg:130, rate:2.6, range:520, sp:44, air:1, back:1, w:14, h:32, mz:[26,-21], fire:'bullet', snd:'sniper', lvl:4, price:12},
  shield: {n:'Штурмовик', d:'Щит и дробовик. Принимает удар на себя', cost:140, cd:4.5, hp:340, armor:.3, dmg:26, rate:1.1, range:80, sp:44, w:18, h:34, mz:[22,-24], fire:'bullet', snd:'shotgun', lvl:5, price:14},
  drone:  {n:'Ударный дрон', d:'Летает. Недосягаем для ближнего боя', cost:200, cd:6, hp:120, dmg:20, rate:.45, range:190, sp:80, fly:1, air:1, mech:1, w:30, h:14, mz:[16,5], fire:'bullet', snd:'mg', lvl:6, price:16},
  apc:    {n:'БТР', d:'Быстрая броня. Автопушка бьёт и по воздуху', cost:260, cd:8, hp:760, armor:.25, armored:1, mech:1, dmg:16, rate:.2, range:240, sp:62, air:1, w:72, h:34, mz:[46,-31], fire:'bullet', snd:'autocannon', lvl:7, price:18},
  exo:    {n:'Экзоскелет', d:'Огнемёт и тяжёлая броня. Выжигает рой', cost:320, cd:9, hp:700, armor:.3, armored:1, mech:1, dmg:10, rate:.1, range:115, sp:36, w:30, h:46, mz:[30,-27], fire:'flame', snd:'flame', lvl:10, price:24},
  tank:   {n:'Танк', d:'Мощный снаряд по площади и толстая броня', cost:450, cd:14, hp:1300, armor:.35, armored:1, mech:1, dmg:135, rate:2.8, range:340, sp:28, splash:75, w:84, h:36, mz:[66,-30], fire:'shell', snd:'cannon', lvl:11, price:28},
  mlrs:   {n:'РСЗО «Гроза»', d:'Залп из шести ракет по площади издалека', cost:420, cd:14, hp:520, armor:.2, armored:1, mech:1, dmg:52, rate:7, range:560, splash:52, salvo:6, sp:32, back:1, w:80, h:40, mz:[2,-32], fire:'salvo', snd:'rocket', lvl:13, price:32},
  heli:   {n:'Боевой вертолёт', d:'Летает высоко. Ракеты по земле и воздуху', cost:480, cd:16, hp:700, armor:.15, mech:1, fly:1, air:1, dmg:42, rate:1.5, range:290, splash:42, sp:68, alt:[165,195], w:76, h:26, mz:[26,10], fire:'rocket', snd:'rocket', lvl:15, price:36},
  mech:   {n:'Шагоход «Молот»', d:'Рельсотрон пробивает всех врагов на линии огня', cost:700, cd:22, hp:2300, armor:.4, armored:1, mech:1, dmg:300, rate:3.2, range:430, sp:22, w:60, h:80, mz:[52,-61], fire:'rail', snd:'rail', lvl:17, price:42},
};
const UNIT_ORDER = ['rifle', 'rpg', 'mg', 'medic', 'sniper', 'shield', 'drone', 'apc', 'exo', 'tank', 'mlrs', 'heli', 'mech'];

// lvl — с какого уровня появляется в улье, wt — частота
const ALIENS = {
  crawler: {n:'Ползун', d:'Быстрый и слабый. Нападает роем', hp:45, dmg:8, rate:.55, range:20, sp:110, cost:10, reward:10, w:26, h:14, mz:[14,-8], lvl:1, wt:5},
  warrior: {n:'Воин', d:'Когти-клинки, ближний бой', hp:140, dmg:17, rate:.95, range:24, sp:55, cost:22, reward:20, w:20, h:36, mz:[14,-24], lvl:1, wt:4},
  spitter: {n:'Плевун', d:'Плюётся кислотой издалека', hp:95, dmg:22, rate:1.9, range:230, sp:44, cost:30, reward:26, fire:'acid', splash:34, w:24, h:28, mz:[12,-20], snd:'acid', lvl:2, wt:3},
  flyer:   {n:'Скат', d:'Летает, недосягаем для ближнего боя', hp:110, dmg:14, rate:1, range:160, sp:72, fly:1, air:1, cost:34, reward:30, fire:'plasma', w:44, h:12, mz:[16,2], snd:'plasma', lvl:3, wt:3},
  brute:   {n:'Громила', d:'Бронированное чудовище', hp:750, armor:.25, armored:1, dmg:48, rate:1.5, range:32, sp:30, cost:90, reward:80, w:46, h:66, mz:[24,-30], lvl:5, wt:1.6},
  weaver:  {n:'Ткач', d:'Лечит пришельцев рядом. Убивайте первым', hp:170, dmg:10, rate:1.2, range:180, sp:40, heal:18, healR:140, cost:55, reward:45, fire:'plasma', w:26, h:44, mz:[10,-34], snd:'plasma', lvl:6, wt:1.2},
  stalker: {n:'Невидимка', d:'Невидим, пока не подберётся вплотную', hp:130, dmg:22, rate:.8, range:24, sp:85, cloak:1, cost:40, reward:36, w:20, h:34, mz:[14,-22], lvl:7, wt:1.2},
  bomber:  {n:'Бомбардир', d:'Летает и сбрасывает кислоту на наземные цели', hp:170, dmg:28, rate:2.2, range:120, sp:52, fly:1, noAir:1, cost:46, reward:42, fire:'acid', splash:50, w:52, h:16, mz:[0,10], snd:'acid', lvl:8, wt:1.5},
  shielder:{n:'Хранитель', d:'Поле: пришельцы рядом (кроме боссов) получают на 30% меньше урона', hp:280, dmg:12, rate:1.3, range:170, sp:36, aura:130, cost:62, reward:56, fire:'plasma', w:28, h:46, mz:[10,-36], snd:'plasma', lvl:11, wt:1.2},
  carrier: {n:'Носитель', d:'Медленный. На ходу выпускает ползунов', hp:950, armor:.2, armored:1, dmg:22, rate:1.4, range:30, sp:22, spawn:'crawler', spawnT:4.5, cost:120, reward:110, w:64, h:54, mz:[30,-20], lvl:13, wt:1},
  titan:   {n:'Титан', d:'Исполинский шагоход с лучевой пушкой', hp:4500, armor:.35, armored:1, dmg:120, rate:3, range:290, splash:95, sp:15, cost:0, reward:600, fire:'beam', boss:1, w:110, h:150, mz:[62,-118], snd:'beam'},
  queen:   {n:'Королева улья', d:'Повелительница вторжения. Плюётся кислотой и зовёт воинов', hp:15000, armor:.35, armored:1, dmg:80, rate:2.4, range:330, splash:65, salvo:3, sp:11, spawn:'warrior', spawnT:8, cost:0, reward:1500, fire:'acid', boss:1, w:150, h:130, mz:[74,-92], snd:'acid'},
};
const ALIEN_ORDER = ['crawler', 'warrior', 'spitter', 'flyer', 'brute', 'weaver', 'stalker', 'bomber', 'shielder', 'carrier'];

const TURRETS = {
  mg:     {n:'Пулемётная турель', d:'Скорострельная, по земле и воздуху', cost:200, dmg:9, rate:.13, range:380, air:1, ground:1, fire:'bullet', snd:'mg', len:22, lvl:1, price:0},
  rocket: {n:'Ракетная установка', d:'Ракеты по площади, только наземные цели', cost:350, dmg:70, rate:2, range:440, splash:60, ground:1, anti:1.5, fire:'rocket', snd:'rocket', len:20, lvl:2, price:10},
  aa:     {n:'Зенитка', d:'Сбивает летающих пришельцев', cost:260, dmg:42, rate:.5, range:520, air:1, fire:'flak', snd:'flak', len:26, lvl:3, price:10},
  mortar: {n:'Миномёт', d:'Огромная дальность, урон по площади', cost:450, dmg:110, rate:3.2, range:820, minr:240, splash:85, ground:1, fire:'mortar', snd:'mortar', len:18, lvl:7, price:18},
  laser:  {n:'Лазерная пушка', d:'Непрерывный луч по любым целям, видит невидимок', cost:600, dmg:7.5, rate:.1, range:470, air:1, ground:1, seeCloak:1, fire:'laser', snd:'laser', len:24, lvl:14, price:30},
};
const TURRET_ORDER = ['mg', 'rocket', 'aa', 'mortar', 'laser'];
const SLOTS = [{x:152, y:-150}, {x:93, y:-222}, {x:186, y:-62}, {x:26, y:-176}, {x:152, y:-100}];
const SLOT_SHOP = [null, null, null, {lvl:6, price:15}, {lvl:12, price:25}];

const ABILS = {
  air:     {n:'Авиаудар', s:'Авиаудар', i:'✈️', d:'Ковровая бомбардировка выбранного участка', cd:40, target:1, r:170, lvl:1, price:0},
  emp:     {n:'ЭМИ-удар', s:'ЭМИ', i:'⚡', d:'Оглушает пришельцев в радиусе на 5 секунд', cd:50, target:1, r:210, lvl:5, price:14},
  reinf:   {n:'Подкрепление', s:'Десант', i:'🪂', d:'Пять автоматчиков с парашютами', cd:70, lvl:9, price:18},
  missile: {n:'Ракетный удар', s:'Ракета', i:'🚀', d:'Тяжёлая ракета: огромный урон в точке', cd:90, target:1, r:150, lvl:16, price:30},
};
const ABIL_ORDER = ['air', 'emp', 'reinf', 'missile'];

// цена уровня l (0..max-1) = c0 * (l + 1)
const UPGRADES = {
  armor:  {n:'Бронежилеты', i:'🦺', d:'+10% здоровья бойцов и техники', max:6, c0:4},
  ammo:   {n:'Боеприпасы', i:'🔶', d:'+10% урона бойцов и техники', max:6, c0:4},
  supply: {n:'Снабжение', i:'📦', d:'+1 кредит в секунду', max:6, c0:4},
  budget: {n:'Резерв', i:'💰', d:'+100 кредитов в начале боя', max:3, c0:3},
  train:  {n:'Казармы', i:'⏱️', d:'−10% времени подготовки бойцов', max:3, c0:5},
  sky:    {n:'Авиаподдержка', i:'🛩️', d:'−15% перезарядки способностей', max:3, c0:5},
  walls:  {n:'Укрепления', i:'🧱', d:'+15% прочности базы', max:6, c0:3},
  eng:    {n:'Инженеры', i:'🔧', d:'+15% урона турелей, −8% их цены', max:6, c0:3},
};
const UPG_TROOPS = ['armor', 'ammo', 'supply', 'budget', 'train', 'sky'], UPG_BASE = ['walls', 'eng'];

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
const BOSSES = {10: [['titan', 5]], 15: [['titan', 6]], 18: [['titan', 3], ['titan', 6]], 19: [['titan', 3], ['titan', 6]], 20: [['titan', 2], ['queen', 4], ['titan', 6]]};
const LEVELS = LEVELS_RAW.map(([n, theme, night, d], i) => {
  const L = i + 1;
  const pool = ALIEN_ORDER.filter(id => ALIENS[id].lvl <= L).map(id => {
    const a = ALIENS[id], w = id === 'crawler' ? Math.max(2, a.wt - L * .15) : a.wt;
    return [id, w, a.lvl === L && L > 1 ? 1 : 0];
  });
  return {L, n, theme, night, d, chapter: Math.floor(i / 5),
    ebase: L === 20 ? 15000 : Math.round((3000 + 360 * (L - 1) + 40 * Math.max(0, L - 12) ** 2) / 100) * 100,
    rate: 4 + .1 * (L - 1) + .0095 * (L - 1) ** 2, waveGap: Math.max(28, 45 - L),
    hpm: 1 + .03 * (L - 1) + .002 * (L - 1) ** 2, dmm: 1 + .025 * (L - 1) + .0012 * (L - 1) ** 2, elite: L >= 9 ? (L - 8) * .03 : 0,
    pool, boss: BOSSES[L] || [], reward: 8 + 2 * L, final: L === 20};
});
const ENDLESS = {n:'Бесконечная оборона', d:'Волна за волной, и каждая сильнее прежней. Сколько продержится ваш рубеж?', theme:'mega', night:1, L:10, ebase:0, rate:4.5, waveGap:30, hpm:1, dmm:1, elite:0, endless:1, boss:[],
  pool: ALIEN_ORDER.map((id, i) => [id, ALIENS[id].wt, Math.max(0, i * 2 - 2)])};
const DEMO = {n:'', theme:'suburb', L:5, ebase:1, rate:7, waveGap:20, hpm:1, dmm:1, elite:0, demo:1, boss:[],
  pool:[['crawler', 4, 0], ['warrior', 4, 0], ['spitter', 3, 0], ['flyer', 2, 0], ['brute', 1, 0], ['bomber', 1, 0], ['shielder', 1, 0]]};
