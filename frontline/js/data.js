'use strict';
// ===== Данные: бойцы, пришельцы, турели, способности, миссии =====
const WORLD = 2600, X0 = 205, X1 = WORLD - 215;

// fire: способ стрельбы; w/h — габариты; mz — точка вылета пули относительно ног
const UNITS = {
  rifle:  {n:'Автоматчик', d:'Основа армии. Стреляет и по воздушным целям', cost:50, cd:1.6, hp:100, dmg:11, rate:.5, range:200, sp:52, air:1, w:14, h:32, mz:[18,-21], fire:'bullet', snd:'rifle'},
  rpg:    {n:'Гранатомётчик', d:'Ракета по площади, двойной урон по бронированным', cost:120, cd:3.5, hp:110, dmg:48, rate:2.4, range:270, sp:46, splash:55, anti:2, w:14, h:32, mz:[19,-27], fire:'rocket', snd:'rocket'},
  mg:     {n:'Пулемётчик', d:'Шквальный огонь по рою и летающим целям', cost:150, cd:4, hp:180, dmg:7, rate:.11, range:230, sp:40, air:1, w:16, h:32, mz:[23,-19], fire:'bullet', snd:'mg'},
  medic:  {n:'Медик', d:'Лечит раненых бойцов поблизости', cost:110, cd:5, hp:110, dmg:7, rate:.7, range:160, sp:50, heal:16, healR:130, w:14, h:32, mz:[14,-21], fire:'bullet', snd:'pistol'},
  sniper: {n:'Снайпер', d:'Огромная дальность и урон. Держится за спинами', cost:180, cd:6, hp:80, dmg:130, rate:2.6, range:520, sp:44, air:1, back:1, w:14, h:32, mz:[26,-21], fire:'bullet', snd:'sniper'},
  drone:  {n:'Ударный дрон', d:'Летает. Недосягаем для ближнего боя', cost:200, cd:6, hp:120, dmg:20, rate:.45, range:190, sp:80, fly:1, air:1, mech:1, w:30, h:14, mz:[16,5], fire:'bullet', snd:'mg'},
  exo:    {n:'Экзоскелет', d:'Огнемёт и тяжёлая броня. Выжигает рой', cost:320, cd:9, hp:700, armor:.3, armored:1, mech:1, dmg:10, rate:.1, range:115, sp:36, w:30, h:46, mz:[30,-27], fire:'flame', snd:'flame'},
  tank:   {n:'Танк', d:'Мощный снаряд по площади и толстая броня', cost:450, cd:14, hp:1400, armor:.35, armored:1, mech:1, dmg:150, rate:2.8, range:340, sp:28, splash:75, w:84, h:36, mz:[66,-30], fire:'shell', snd:'cannon'},
};
const UNIT_ORDER = ['rifle', 'rpg', 'mg', 'medic', 'sniper', 'drone', 'exo', 'tank'];

const ALIENS = {
  crawler: {n:'Ползун', d:'Быстрый и слабый. Нападает роем', hp:45, dmg:8, rate:.55, range:20, sp:110, cost:10, reward:10, w:26, h:14, mz:[14,-8]},
  warrior: {n:'Воин', d:'Когти-клинки, ближний бой', hp:140, dmg:17, rate:.95, range:24, sp:55, cost:22, reward:20, w:20, h:36, mz:[14,-24]},
  spitter: {n:'Плевун', d:'Плюётся кислотой издалека', hp:95, dmg:22, rate:1.9, range:230, sp:44, cost:30, reward:26, fire:'acid', splash:34, w:24, h:28, mz:[12,-20], snd:'acid'},
  flyer:   {n:'Скат', d:'Летает, недосягаем для ближнего боя', hp:110, dmg:14, rate:1, range:160, sp:72, fly:1, air:1, cost:34, reward:30, fire:'plasma', w:44, h:12, mz:[16,2], snd:'plasma'},
  weaver:  {n:'Ткач', d:'Лечит пришельцев рядом. Убивайте первым', hp:170, dmg:10, rate:1.2, range:180, sp:40, heal:18, healR:140, cost:55, reward:45, fire:'plasma', w:26, h:44, mz:[10,-34], snd:'plasma'},
  brute:   {n:'Громила', d:'Бронированное чудовище', hp:750, armor:.25, armored:1, dmg:48, rate:1.5, range:32, sp:30, cost:90, reward:80, w:46, h:66, mz:[24,-30]},
  titan:   {n:'Титан', d:'Исполинский шагоход с лучевой пушкой', hp:4500, armor:.35, armored:1, dmg:120, rate:3, range:290, splash:95, sp:15, cost:0, reward:600, fire:'beam', boss:1, w:110, h:150, mz:[62,-118], snd:'beam'},
};

const TURRETS = {
  mg:     {n:'Пулемётная турель', d:'Скорострельная, по земле и воздуху', cost:200, dmg:9, rate:.13, range:380, air:1, ground:1, fire:'bullet', snd:'mg', len:22},
  rocket: {n:'Ракетная установка', d:'Ракеты по площади, только наземные цели', cost:350, dmg:70, rate:2, range:440, splash:60, ground:1, anti:1.5, fire:'rocket', snd:'rocket', len:20},
  aa:     {n:'Зенитка', d:'Сбивает летающих пришельцев', cost:260, dmg:42, rate:.5, range:520, air:1, fire:'flak', snd:'flak', len:26},
  mortar: {n:'Миномёт', d:'Огромная дальность, урон по площади', cost:450, dmg:110, rate:3.2, range:820, minr:240, splash:85, ground:1, fire:'mortar', snd:'mortar', len:18},
};
const SLOTS = [{x:152, y:-150}, {x:93, y:-222}, {x:186, y:-62}];

const ABILS = {
  air:   {n:'Авиаудар', s:'Авиаудар', i:'✈️', d:'Ковровая бомбардировка выбранного участка', cd:40, target:1, r:170},
  emp:   {n:'ЭМИ-удар', s:'ЭМИ', i:'⚡', d:'Оглушает пришельцев в радиусе на 5 секунд', cd:50, target:1, r:210},
  reinf: {n:'Подкрепление', s:'Десант', i:'🪂', d:'Пять автоматчиков с парашютами', cd:70},
};
const ABIL_ORDER = ['air', 'emp', 'reinf'];

const UPGRADES = {
  armor:  {n:'Бронежилеты', i:'🦺', d:'+10% здоровья бойцов и техники', max:5},
  ammo:   {n:'Боеприпасы', i:'🔶', d:'+10% урона бойцов и техники', max:5},
  supply: {n:'Снабжение', i:'📦', d:'+1 кредит в секунду', max:5},
  budget: {n:'Резерв', i:'💰', d:'+100 кредитов в начале боя', max:3},
  walls:  {n:'Укрепления', i:'🧱', d:'+15% прочности базы', max:5},
  train:  {n:'Подготовка', i:'⏱️', d:'−10% времени подготовки бойцов', max:3},
  eng:    {n:'Инженеры', i:'🔧', d:'+15% урона турелей, −8% их цены', max:5},
  sky:    {n:'Авиаподдержка', i:'🛩️', d:'−15% перезарядки способностей', max:3},
};

// pool: [пришелец, вес, с какой волны]
const MISSIONS = [
  {n:'Пригород', d:'Первая высадка. Рой мелких тварей рвётся к жилым кварталам — проверьте оборону.', theme:'suburb', ebase:3000, rate:4.2, waveGap:45, hpm:1, mx:10, my:72,
    pool:[['crawler',5,0],['warrior',3,0],['spitter',2,3]], unlock:{units:['mg'], turrets:['rocket']}},
  {n:'Шоссе', d:'Пришельцы перекрыли трассу. В небе появились скаты — им нужен заградительный огонь.', theme:'highway', ebase:3500, rate:4.8, waveGap:42, hpm:1.06, mx:24, my:42,
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',2,1]], unlock:{units:['medic'], turrets:['aa']}},
  {n:'Промзона', d:'Среди цехов засели громилы — бронированные чудовища. Нужна тяжёлая огневая мощь.', theme:'industrial', ebase:4200, rate:5.3, waveGap:40, hpm:1.12, mx:40, my:68,
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',2,0],['brute',1,2]], unlock:{units:['sniper'], abils:['emp']}},
  {n:'Порт', d:'Улей разросся у причалов. Ткачи лечат пришельцев — убивайте их в первую очередь.', theme:'port', ebase:5000, rate:5.8, waveGap:38, hpm:1.2, mx:54, my:36,
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',3,0],['weaver',1,1],['brute',1,1]], unlock:{units:['drone'], turrets:['mortar']}},
  {n:'Аэродром', d:'Под песками пробуждается Титан — исполинский шагоход пришельцев.', theme:'desert', ebase:6000, rate:6, waveGap:36, hpm:1.26, mx:68, my:66, boss:{wave:6},
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',3,0],['weaver',2,0],['brute',2,0]], unlock:{units:['tank'], abils:['reinf']}},
  {n:'Мегаполис', d:'Ночной город в огне. Пришельцы бросают в бой всё, что у них есть.', theme:'mega', ebase:7200, rate:6.9, waveGap:34, hpm:1.38, mx:80, my:38, boss:{wave:4},
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',3,0],['weaver',2,0],['brute',2,0]], unlock:{units:['exo']}},
  {n:'Корабль-матка', d:'Последний рубеж. Уничтожьте сердце вторжения прямо под кораблём-маткой.', theme:'alien', ebase:9000, rate:7.5, waveGap:32, hpm:1.5, mx:91, my:14, boss:{wave:3, again:6}, final:1,
    pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',3,0],['weaver',2,0],['brute',3,0]], unlock:{}},
];
const ENDLESS = {n:'Бесконечная оборона', d:'Волна за волной, и каждая сильнее прежней. Сколько продержится ваш рубеж?', theme:'mega', ebase:0, rate:4, waveGap:30, hpm:1, endless:1,
  pool:[['crawler',5,0],['warrior',4,0],['spitter',3,2],['flyer',3,3],['weaver',1,5],['brute',2,6]]};
const DEMO = {n:'', theme:'suburb', ebase:1, rate:7, waveGap:20, hpm:1, demo:1,
  pool:[['crawler',4,0],['warrior',4,0],['spitter',3,0],['flyer',2,0],['brute',1,0]]};
