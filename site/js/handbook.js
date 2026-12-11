// гайд для стримера и зрителей (12.12, просьба автора, как в Чатобороне Реборн): страница собирается из данных игры —
// правил (RULES), оружия (WEAPON_TYPES), редкостей и гачи, — поэтому числа в нём всегда те же, что в игре
import { AGI_CAP, ARMOR_CAP, ATTACK_EVERY, CRIT_BASE, CRIT_HIT, CRIT_HIT_PER_AGI, CRIT_PER_AGI, CRIT_PER_STR,
  DAMAGE_BASE, DAMAGE_PER_STR, DIVINE_ARMOR, DODGE_BASE, DODGE_MAX, DODGE_PER_AGI, GEAR_STAT, HP_BASE, HP_PER_LEVEL,
  HP_PER_VIT, LEVEL_MAX, PARAGON, POINTS_PER_LEVEL, REACH, RUN_PER_AGI, SHIELD, START_COINS, START_POINTS,
  WEAPON_MULT, WEAPON_TYPES } from './balance.js';
import { DIVINE, OUTCOMES, PLAIN, PRICE, QUEUE_CAP, RARITIES, SHARPEN, TYPES, sharpChance } from './gacha.js';
import { RULES } from './rules.js';
import { gladiatorSprite, lookOf, weaponSprite } from './art.js';

const pct = (value) => String(Math.round(value * 1000) / 10).replace('.', ',') + '%';
const num = (value, digits = 2) => String(Math.round(value * 10 ** digits) / 10 ** digits).replace('.', ',');
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function h(tag, className, ...parts) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const part of parts.flat(Infinity)) {
    if (part === null || part === undefined || part === false) continue;
    node.append(typeof part === 'string' ? document.createTextNode(part) : part);
  }
  return node;
}

const b = (text) => h('b', '', text);
const c = (text) => h('code', '', text);
const p = (...parts) => h('p', '', ...parts);
const list = (items, tag = 'ul') => h(tag, '', items.map((item) => h('li', '', item)));

function section(id, title, ...parts) {
  const node = h('section', 'part', h('h2', '', title), ...parts);
  node.id = id;
  return node;
}

function tag(name, color) {
  const node = h('span', 'tag', name);
  node.style.color = color;
  return node;
}

function table(head, rows) {
  return h('div', 'scroll', h('table', '', h('thead', '', h('tr', '', head.map((cell) => h('th', '', cell)))),
    h('tbody', '', rows.map((row) => h('tr', '', row.map((cell) => h('td', '', cell)))))));
}

// пиксельная картинка из холста игры — крупно и без размытия
function picture(sprite, scale, className = '') {
  const canvas = sprite.canvas || sprite, img = h('img', className);
  img.src = canvas.toDataURL();
  img.alt = '';
  img.width = canvas.width * scale;
  img.height = canvas.height * scale;
  return img;
}

// части правил — строки, {b} и {code}
const rich = (parts) => parts.map((part) => (typeof part === 'string' ? part : part.b ? b(part.b) : c(part.code)));
const rulesOf = (title) => RULES.find((item) => item.title === title);
// пункт правил по его жирному началу: «Меч», «Щит», «Лудус»…
function rule(title, name) {
  const found = (rulesOf(title).list || rulesOf(title).steps).find((parts) => parts[0].b && parts[0].b.replace(/\.$/, '') === name);
  return found ? rich(found) : [];
}

const TIERS = [PLAIN].concat(RARITIES, [DIVINE]);
const tierIndex = (id) => TIERS.findIndex((tier) => tier.id === id) + (id === 'legendary' || id === DIVINE.id ? 1 : 0);
const armorItem = (rarity) => (rarity ? { kind: 'armor', rarity } : null);

function gladiator(color, rarity, seed) {
  const gear = { head: armorItem(rarity), body: armorItem(rarity), legs: armorItem(rarity), feet: armorItem(rarity) };
  return picture(gladiatorSprite(lookOf({ color, gear }, seed), 'stand'), 3, 'figure');
}

function lead() {
  return h('div', 'hero-line',
    h('div', '', h('h1', '', 'Гайд по Гладиаторам'),
      p('Гладиаторы — бои на арене всем чатом. Зритель пишет в чат что угодно и становится гладиатором: готовится к '
        + 'бою в лудусе, а потом выходит на арену. Прогресс копится от боя к бою — но погибший гладиатор пропадает '
        + 'навсегда.'),
      p('Здесь всё по порядку: сначала коротко, как играть, и команды, потом бои, характеристики, оружие, гача и '
        + 'кузня.')),
    h('div', 'faces', gladiator('#e0524a', null, 3), gladiator('#4f8fe8', 'rare', 7), gladiator('#3fb877', 'epic', 12),
      gladiator('#e8a23a', 'legendary', 21)));
}

function quick() {
  return section('start', 'Как играть — коротко',
    h('ol', 'steps',
      h('li', '', b('Вступи.'), ' Напиши в чат что угодно — в лудусе появится твой гладиатор: ' + START_COINS
        + ' монет и ' + START_POINTS + ' очка характеристик.'),
      h('li', '', b('Раздай очки.'), ' ', c('сил'), ', ', c('лов'), ' или ', c('вын'), ' — вложить очко в силу, '
        + 'ловкость или выносливость; ', c('сил все'), ' — все сразу. За каждый уровень — ещё ' + POINTS_PER_LEVEL
        + ' очка.'),
      h('li', '', b('Возьми оружие.'), ' ', c('гача'), ' за ' + PRICE + ' монет: первая крутка выковывает в кузне '
        + 'простое оружие, дальше выпадают редкость оружия, доспехи, щит и сеть.'),
      h('li', '', b('Дерись.'), ' Когда кончается отсчёт, все выходят на арену и дерутся сами — тебе ничего делать не '
        + 'нужно. За удары, победы и выживание идут опыт и монеты.'),
      h('li', '', b('Береги жизнь.'), ' Упавший обычно выживает, но может погибнуть — тогда всё пропадает. Напиши '
        + 'в чат снова — и начнёшь новым гладиатором.'),
      h('li', '', b('Расти до парагона.'), ' На ' + PARAGON.level + ' уровне после ' + PARAGON.fights + ' боёв — '
        + 'испытание один против всех. Как бы оно ни кончилось — золотой флажок у ника и +' + PARAGON.coins
        + ' монет к стартовому золоту навсегда.')));
}

function commands() {
  const viewers = rulesOf('Команды для зрителей'), owner = rulesOf('Твои команды');
  const dl = (items) => h('dl', 'commands', items.map(([command, parts]) => [h('dt', '', c(command)),
    h('dd', '', rich(parts))]));
  return section('commands', 'Команды',
    p('Команды пишутся в чат как есть, без восклицательного знака (кроме команд стримера). Внизу экрана игра сама '
      + 'подсказывает, что можно написать сейчас.'),
    h('h3', '', 'Для зрителей'), dl(viewers.commands), p(rich(viewers.note)),
    h('h3', '', 'Для стримера и модераторов'), dl(owner.commands),
    p('Работают, если в настройках включены «Команды для стримера и модераторов». ', rich(owner.note)));
}

const MODES = ['Бой', 'Стенка на стенку', 'Яма со львами', 'Дуэль', 'Испытание парагона', 'Бой насмерть'];
const LIFE = ['Красный череп и огонёк', 'Случайные события', 'Поражение', 'Кровотечение', 'Награды', 'Заново'];

function battles() {
  return section('battles', 'Лудус и бои',
    p(rule('Как идёт игра', 'Лудус')),
    list(['Зона отдыха', 'Тренировка'].map((name) => rule('Лудус', name))),
    h('h3', '', 'Какие бывают бои'),
    p('Какой будет следующий бой, написано вверху экрана: «Дальше: …».'),
    h('div', 'cards', MODES.map((name) => h('div', 'card', p(rule('Как идёт игра', name))))),
    h('h3', '', 'Что ещё бывает в бою'),
    list(LIFE.map((name) => rule('Как идёт игра', name))));
}

function stats() {
  return section('stats', 'Уровни и характеристики',
    p('Опыт идёт за тренировку и за бои. Уровень — до ' + LEVEL_MAX + '-го, за каждый — ' + POINTS_PER_LEVEL
      + ' очка характеристик и +' + HP_PER_LEVEL + ' здоровья. На старте у всех ' + HP_BASE + ' здоровья и скрытая '
      + 'сила ' + DAMAGE_BASE + ' — она есть и без очков силы.'),
    table(['', 'Команда', 'Что даёт одно очко'], [
      [b('Сила'), c('сил'), '+' + DAMAGE_PER_STR + ' к скрытой силе (урон от неё) и +' + pct(CRIT_PER_STR)
        + ' к шансу крита'],
      [b('Ловкость'), c('лов'), 'удары чаще (первые очки дают больше), бег +' + pct(RUN_PER_AGI) + ', уворот +'
        + pct(DODGE_PER_AGI) + ' (с ' + pct(DODGE_BASE) + ' до ' + pct(DODGE_MAX) + ' — это ' + AGI_CAP
        + ' очков), крит +' + pct(CRIT_PER_AGI) + ' и сила крита +' + pct(CRIT_HIT_PER_AGI)
        + '; сверх ' + AGI_CAP + ' очков уворот не растёт — растёт крит'],
      [b('Выносливость'), c('вын'), '+' + HP_PER_VIT + ' здоровья'],
    ]),
    p('Крит — удар в ' + num(CRIT_HIT) + ' раза сильнее обычного, у всех с самого начала ' + pct(CRIT_BASE)
      + ' шанса. Легендарные доспехи поднимают случайную характеристику — см. «Снаряжение».'));
}

function weaponTraits(type) {
  const w = WEAPON_TYPES[type], traits = [w.hands === 2 ? 'двуручное' : 'одноручное'];
  if (w.crit) traits.push('крит +' + pct(w.crit));
  if (w.pierce) traits.push('пробивает ' + pct(w.pierce) + ' брони');
  if (w.cleave) traits.push('задевает всех в секторе ' + w.cleave.arc + '°');
  if (w.bleed) traits.push('кровь ' + pct(w.bleed) + ' обычным ударом');
  if (w.stun) traits.push('оглушает ' + pct(w.stun.chance) + ' на ' + num(w.stun.time, 1) + ' с');
  if (w.disarm) traits.push('выбивает оружие ' + pct(w.disarm));
  if (w.throw) traits.push('метается');
  if (w.miss) traits.push('промах +' + pct(w.miss));
  if (w.shieldBreak) traits.push('колет щиты ' + pct(w.shieldBreak));
  return traits;
}

function weapons() {
  const shown = ['fists'].concat(TYPES);
  return section('weapons', 'Оружие',
    p('Урон — скрытая сила × множитель вида оружия × множитель редкости и заточки. Скорость ниже — для гладиатора '
      + 'без ловкости: ловкость бьёт чаще с любым оружием.'),
    table(['Оружие', 'Урон', 'Удар раз в', 'Дальность', 'Особое'], shown.map((type) => {
      const w = WEAPON_TYPES[type];
      return [h('span', 'weapon-name', type === 'fists' ? null : picture(weaponSprite(type, 6), 2, 'weapon'),
        b(capital(w.name))), '×' + num(w.dmg), num(ATTACK_EVERY * w.rate) + ' с',
      Math.round(REACH * w.reach) + ' px', weaponTraits(type).join(', ')];
    })),
    h('div', 'cards', shown.map((type) => h('div', 'card', type === 'fists' ? null
      : picture(weaponSprite(type, 6), 3, 'weapon'), h('div', '', p(rule('Оружие и снаряжение',
      capital(WEAPON_TYPES[type].name))))))));
}

function rarities() {
  const weaponOnly = TIERS.map((tier) => [
    tag(tier.name, tier.color),
    tier.chance ? pct(tier.chance / RARITIES.reduce((sum, item) => sum + item.chance, 0)) : tier === PLAIN ? 'кузня' : 'за убийство',
    '×' + num(WEAPON_MULT[tier.id], 2),
    tier.armor ? tier.armor + '%' : tier === DIVINE ? 'как легендарный +' + pct(DIVINE_ARMOR) + ' сверх потолка' : '—',
    picture(weaponSprite('sword', tierIndex(tier.id)), 2, 'weapon')]);
  return section('rarity', 'Редкости',
    table(['Редкость', 'Доля в гаче', 'Урон оружия', 'Броня одного доспеха', ''], weaponOnly),
    p('Доля в гаче — среди выпавших редкостей оружия и доспехов. Божественные вещи в гаче не выпадают: кто убил гладиатора насмерть, у того одна '
      + 'легендарная вещь становится божественной.'));
}

function gacha() {
  const rest = 1 - OUTCOMES.reduce((sum, item) => sum + item.chance, 0);
  return section('gacha', 'Гача и кузня',
    p(rule('Лудус', 'Лудильня')),
    table(['Выпадение', 'Шанс'], OUTCOMES.filter((item) => item.chance).map((item) => [tag(item.name, item.color),
      pct(item.chance)]).concat([[b('Редкость оружия или доспех'), pct(rest) + ' (какой редкости — см. «Редкости»)']])),
    p(c('гача 3'), ' — три крутки, ', c('гача все'), ' — на все монеты, не больше ' + QUEUE_CAP + ' за раз. Щит и '
      + 'сеть выпадают, только пока вторая рука свободна, а с одноручным оружием — чаще.'),
    h('h3', '', 'Кузня'),
    p(rule('Лудус', 'Кузня')),
    p(rule('Лудус', 'Заточка')),
    table(['Заточка', 'Шанс успеха', 'Урон оружия'], Array.from({ length: SHARPEN.max }, (_, level) => [
      '+' + (level + 1), pct(sharpChance(level)), '×' + num(1 + SHARPEN.step * (level + 1), 1)])),
    p(rule('Лудус', 'Перековка')));
}

const GEAR = ['Броня', 'Карточка', 'Щит', 'Сеть', 'Оружие на песке', 'Божественные вещи', 'Божественный амулет',
  'Божественное кольцо', 'Вторая рука'];

function gear() {
  return section('gear', 'Снаряжение',
    list(GEAR.map((name) => rule('Оружие и снаряжение', name))),
    table(['Легендарный доспех', 'Прибавка к характеристике'], [['Шлем', 'head'], ['Броня', 'body'], ['Поножи', 'legs'],
      ['Сапоги', 'feet']].map(([name, slot]) => [name, '+' + GEAR_STAT[slot] + ' (божественный — +'
      + (GEAR_STAT[slot] + GEAR_STAT.divine) + ')'])),
    p('Вся броня вместе режет урон не больше чем на ' + pct(ARMOR_CAP) + '. Щит отбивает ' + pct(SHIELD.block)
      + ' ударов.'));
}

const PARTS = [['start', 'Коротко'], ['commands', 'Команды'], ['battles', 'Бои'], ['stats', 'Характеристики'],
  ['weapons', 'Оружие'], ['rarity', 'Редкости'], ['gacha', 'Гача и кузня'], ['gear', 'Снаряжение']];

function render() {
  const toc = document.getElementById('toc');
  for (const [id, title] of PARTS) {
    const link = h('a', '', title);
    link.href = '#' + id;
    toc.append(link);
  }
  document.getElementById('guide').append(lead(), quick(), commands(), battles(), stats(), weapons(), rarities(),
    gacha(), gear());
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

render();
