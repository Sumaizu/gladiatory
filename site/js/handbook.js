// гайд для стримера и зрителей (12.12, просьба автора, как в Чатобороне Реборн). Второй заход (автор: «слишком
// подробен, много воды и цифр, полезная инфа тонет»): короткие пункты по делу, цифры — только цены и самое нужное.
// Это единственная страница правил: окна «Правила» на странице игры больше нет (12.12, автор: «объединить в одну страницу»)
import { DEATHMATCH, PARAGON, SHIELD, START_COINS } from './balance.js';
import { DIVINE, PLAIN, PRICE, RARITIES, REFORGE, SHARPEN } from './gacha.js';
import { gladiatorSprite, lookOf, weaponSprite } from './art.js';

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
const list = (items) => h('ul', '', items.map((item) => h('li', '', item)));

function section(id, title, ...parts) {
  const node = h('section', 'part', h('h2', '', title), ...parts);
  node.id = id;
  return node;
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

const armorItem = (rarity) => (rarity ? { kind: 'armor', rarity } : null);
function gladiator(color, rarity, seed) {
  const gear = { head: armorItem(rarity), body: armorItem(rarity), legs: armorItem(rarity), feet: armorItem(rarity) };
  return picture(gladiatorSprite(lookOf({ color, gear }, seed), 'stand'), 3, 'figure');
}

function lead() {
  return h('div', 'hero-line',
    h('div', '', h('h1', '', 'Гайд по Гладиаторам'),
      p('Пишешь в чат — становишься гладиатором. Между боями качаешься в лудусе, в бою дерёшься сам. Прогресс '
        + 'копится, но погибший гладиатор пропадает навсегда.')),
    h('div', 'faces', gladiator('#e0524a', null, 3), gladiator('#4f8fe8', 'rare', 7), gladiator('#3fb877', 'epic', 12),
      gladiator('#e8a23a', 'legendary', 21)));
}

function quick() {
  return section('start', 'Как играть',
    h('ol', 'steps',
      h('li', '', b('Напиши в чат что угодно'), ' — появится твой гладиатор и ' + START_COINS + ' монет.'),
      h('li', '', b('Возьми оружие:'), ' ', c('гача'), '. Первая крутка даёт простое оружие, дальше — вещи получше.'),
      h('li', '', b('Вкладывай очки:'), ' ', c('сил'), ', ', c('лов'), ' или ', c('вын'), '. Очки дают за уровни.'),
      h('li', '', b('Смотри бой.'), ' Гладиаторы дерутся сами — за удары, победы и выживание идут опыт и монеты.'),
      h('li', '', b('Погиб — пиши снова'), ' и начинай новым гладиатором.')));
}

const command = (word, ...text) => [h('dt', '', c(word)), h('dd', '', ...text)];

function commands() {
  return section('commands', 'Команды',
    p('Пишутся в чат как есть. Что можно написать сейчас, игра показывает внизу экрана.'),
    h('dl', 'commands',
      command('гача', 'крутка за ' + PRICE + ' монет: вещи и редкость оружия. ', c('гача 3'), ' — три, ', c('гача все'),
        ' — на все монеты'),
      command('сил · лов · вын', 'очко в силу, ловкость или выносливость. ', c('сил 3'), ' — три очка, ', c('вын все'),
        ' — все'),
      command('улучшить', 'заточить оружие (' + SHARPEN.price + ' монет)'),
      command('реролл', 'перековать оружие в другой вид (' + REFORGE.price + ' монет)'),
      command('трен', 'тренироваться: опыт между боями'),
      command('отдых', 'пропускать бои'),
      command('проф', 'показать свою карточку'),
      command('1 или 2', 'ставка на дуэли'),
      command('вызов @ник', 'бой насмерть, с ' + DEATHMATCH.level + ' уровня; вызванный отвечает ', c('да'), ' или ',
        c('нет'))),
    p('Команды стримера — в разделе «', h('a', '', 'Стримеру'), '».'));
}

// для стримера (12.12: окно правил на странице игры убрано — всё, что было в нём для стримера, теперь здесь)
function streamer() {
  const link = h('a', '', 'странице игры');
  link.href = '../';
  return section('streamer', 'Стримеру',
    list([
      [b('Запуск:'), ' на ', link, ' впиши канал Twitch и нажми «Начать». Ставить ничего не нужно — игра сама '
        + 'читает чат.'],
      [b('OBS:'), ' «Ссылка для OBS» → источник «Браузер», 1920×1080. Игра идёт, пока источник на экране; скрыл — '
        + 'пауза.'],
      [b('Камера:'), ' слева внизу прозрачное окошко под вебку (или вертикальное — «Витубер»), не нужно — «Без вебки».'],
      [b('Настройки:'), ' длина лудуса и боя, шанс гибели (по умолчанию 10%, 0 — никто не гибнет), звук. После правок '
        + 'вставь в OBS новую ссылку.'],
    ]),
    h('h3', '', 'Команды в чате — для тебя и модераторов'),
    h('dl', 'commands',
      command('!пауза', 'пауза, ещё раз — продолжить'),
      command('!дальше', 'не ждать отсчёта: сразу бой, итоги или лудус'),
      command('!сброс', 'стереть всех гладиаторов канала')),
    p('То же делают кнопки на странице игры. Команды можно выключить в настройках.'),
    h('h3', '', 'Только для тебя'),
    h('dl', 'commands', command('@ник проф', 'показать карточку гладиатора, который сейчас в игре; сам ты от этого в игру не входишь')));
}

const mode = (name, text) => h('div', 'card', p(b(name), ' — ' + text));

function battles() {
  return section('battles', 'Бои',
    p('Между боями — лудус (минута на гачу, заточку и очки). Какой бой следующий, написано вверху экрана.'),
    h('div', 'cards',
      mode('Все против всех', 'каждый сам за себя, побеждает последний на ногах.'),
      mode('Стенка на стенку', 'красные против синих.'),
      mode('Яма со львами', 'изредка: все вместе против львов. Опасно, но награда большая.'),
      mode('Дуэль', '1×1, 2×2 или 3×3 близких по силе, никто не гибнет. 30 секунд остальные ставят: угадал — монеты.'),
      mode('Бой насмерть', 'по вызову. Проигравший погибает без награды, победитель забирает много опыта и монет.'),
      mode('Испытание парагона', 'один против всех на ' + PARAGON.level + ' уровне после ' + PARAGON.fights
        + ' боёв, здоровье и урон ×' + PARAGON.boost + '. Как бы ни кончился — золотой флажок, +' + PARAGON.coins
        + ' монет к старту навсегда и новая жизнь с 1 уровня.')),
    list([
      [b('Упал'), ' — обычно выживаешь, но можешь погибнуть (по умолчанию 10%). Крит и кровотечение повышают шанс.'],
      [b('Огонёк'), ' — не падал 3 боя подряд. Кто тебя свалит, получит награду.'],
      [b('Красный череп'), ' — убил насмерть. Тебя охотнее бьют.'],
      [b('Афк'), ' — кто 3 раунда молчит, садится на трибуну и пропускает бои, пока не напишет.'],
    ]));
}

function stats() {
  return section('stats', 'Характеристики',
    h('dl', 'commands',
      command('сил', b('Сила'), ' — больше урона и критов. Лучший выбор для большинства.'),
      command('лов', b('Ловкость'), ' — бьёшь чаще, уворачиваешься, криты сильнее.'),
      command('вын', b('Выносливость'), ' — больше здоровья, дольше стоишь.')));
}

const WEAPONS = [
  ['sword', 'Меч', 'надёжный, бьёт чуть чаще остальных. Можно со щитом или сетью.'],
  ['greatsword', 'Двуручный меч', 'медленный, но рубит всех перед собой.'],
  ['spear', 'Копьё', 'достаёт дальше всех и метается в убегающих.'],
  ['axe', 'Секира', 'бьёт сильно и пускает кровь, раскалывает щиты.'],
  ['hammer', 'Молот', 'сильнейший удар, оглушает, но иногда мажет.'],
  ['trident', 'Трезубец', 'выбивает оружие из рук. Можно со щитом или сетью.'],
  ['rapier', 'Рапира', 'очень быстрая, пускает кровь и пробивает броню.'],
];

function weapons() {
  return section('weapons', 'Оружие',
    p('Вид оружия выпадает в кузне при первой гаче, потом его можно перековать (', c('реролл'), '). Двуручное '
      + 'не берёт щит и сеть.'),
    h('div', 'cards', WEAPONS.map(([type, name, text]) => h('div', 'card', picture(weaponSprite(type, 6), 3, 'weapon'),
      h('div', '', p(b(name), ' — ' + text))))));
}

function rarityChips() {
  return h('div', 'rarities', [PLAIN].concat(RARITIES, [DIVINE]).map((tier) => {
    const chip = h('span', 'rarity', tier.name);
    chip.style.setProperty('--tone', tier.color);
    return chip;
  }));
}

function gear() {
  return section('gear', 'Гача, кузня и вещи',
    p('Редкости от слабой к сильной:'), rarityChips(),
    list([
      [b('Гача'), ' — повышает редкость оружия и даёт доспехи (шлем, броня, поножи, сапоги), щит или сеть. '
        + 'Вещь лучше твоей надевается сама.'],
      [b('Заточка'), ' (', c('улучшить'), ') — до +' + SHARPEN.max + ', каждая ступень +10% урона. Чем выше, тем '
        + 'реже выходит, а оружие может сломаться.'],
      [b('Броня'), ' режет урон, но не больше чем вдвое (божественные вещи — чуть больше). Легендарные доспехи ещё и поднимают характеристику.'],
      [b('Щит'), ' отбивает ' + Math.round(SHIELD.block * 100) + '% ударов (может расколоться), ', b('сеть'), ' запутывает врага. Обоим нужна свободная вторая рука.'],
      [b('Божественный амулет'), ' — один раз спасает от смерти. ', b('Божественное кольцо'), ' — один раз '
        + 'спасает оружие при заточке.'],
      [b('Божественные вещи'), ' (красные) в гаче не выпадают — легендарная вещь становится божественной, когда '
        + 'убиваешь кого-то насмерть.'],
    ]));
}

const PARTS = [['start', 'Как играть'], ['commands', 'Команды'], ['battles', 'Бои'], ['stats', 'Характеристики'],
  ['weapons', 'Оружие'], ['gear', 'Гача и вещи'], ['streamer', 'Стримеру']];

function render() {
  const toc = document.getElementById('toc');
  for (const [id, title] of PARTS) {
    const link = h('a', '', title);
    link.href = '#' + id;
    toc.append(link);
  }
  document.getElementById('guide').append(lead(), quick(), commands(), battles(), stats(), weapons(), gear(),
    streamer());
  document.querySelector('#commands p:last-child a').href = '#streamer';
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

render();
