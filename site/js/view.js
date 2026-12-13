import { ARMOR_SLOTS, DEATHMATCH, SAND, SLOT_IDS, paragonFlag, STATS, TEAMS, armorOf, critOf, damageOf, itemStat, maxHp, statOf, twoHanded, xpNeed } from './balance.js';
import { PLAIN, PRICE, RARITIES, REFORGE, SHARPEN, itemName, itemText, outcomeOf, rarityOf, spin } from './gacha.js';
import { COLUMNS, FIELD_H, FIELD_W, DUMMIES, LUDUS_TOP, PLACES } from './places.js';
import { FONT, drawCrowd, drawDummy, drawGladiator, drawGround, drawThrown, drawLabel, drawLudusLife, drawSigns, paintArena, paintLudus } from './draw.js';
import { forgeTypes, plural, sideName } from './engine.js';
import { ambience, play, setSound } from './sound.js';
import { OWN_SKINS, P, Pix } from './art.js';
import { GEM_CYCLE, GLARE_CYCLE, HEART_CYCLE, RAINBOW_CYCLE, SAKURA_CYCLE, SNOW_CYCLE, starOf } from './stars.js';

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;
const DOM_EVERY = 0.2;
const FADE = 0.7;
const FLOAT_TIME = 1.1;
// мир рисуется в низком разрешении и растягивается крупными пикселями — как в Domina
const PIXEL = 1;
const BLOOD = ['#8f1414', '#a8191b', '#6e0d0f', '#c22a22'];
const SAND_COLORS = ['#fff6d8', '#f3e2b3', '#d6b46e', '#a8804a', '#7a5a30'];
// у каждого оружия свой звук удара; тяжёлое при промахе гудит ниже
// звуки личных скинов (их не больше трёх): вход в игру, крит особым оружием, победная музыка
const JOIN_SOUND = { jock: 'welcome', samurai: 'kabuki', darklord: 'darkjoin', gachi: 'gachijoin', turtle: 'turtlejoin' };
const VICTORY_SOUND = { gachi: 'gachiwin', samurai: 'samuraiwin', turtle: 'turtlewin', jock: 'jockwin', darklord: 'darkwin' };
const CRIT_SOUND = { jock: 'ahhh', samurai: 'katana', darklord: 'saber', gachi: 'gachicrit', onna: 'onnacrit' };
const HIT_SOUND = { fists: 'punch', sword: 'hit', greatsword: 'cleave', axe: 'chop', hammer: 'smash', spear: 'stab',
  trident: 'pierce', claws: 'maul', rapier: 'stab' };
const HEAVY = new Set(['greatsword', 'axe', 'hammer']);
// на какой доле замаха оружие доходит до цели (как в ключевых кадрах ANIMS в draw.js)
const IMPACT = 0.3;
const MELEE = new Set(['hit', 'miss', 'block']);
// цвета бойцов дуэли: левый (1) — синий, правый (2) — красный
const DUEL_COLORS = { 1: '#3b7fd9', 2: '#d9483d' };
const shadeBlood = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16)
  * k))).toString(16).padStart(2, '0')).join('');
const WHERE = {
  train: 'трен', rest: 'отдых', temple: 'гача', forge: 'кузня', sharpen: 'кузня',
  fight: 'в бою', down: 'пал', dead: 'погиб',
};

// команды внизу экрана — по рядам; плашки в ряду растягиваются на всю ширину. Характеристики — отдельной длинной
// плашкой с объяснением и примерами (автор: «не ясно, что делает сил, и тем более сил 3»)
const STATS_HINT = ['сила, ловкость, выносливость · ', { code: 'сил 3' }, ' — три очка, ', { code: 'вын все' }, ' — все'];
const COMMANDS = {
  ludus: [[['трен', 'тренировка'], ['отдых', 'пропустить бой'], ['гача', 'вещи · ' + PRICE + ' монет'],
    ['улучшить', 'заточка · ' + SHARPEN.price], ['реролл', 'другое оружие · ' + REFORGE.price]],
  [['сил · лов · вын', STATS_HINT], ['вызов @ник', 'насмерть, с ' + DEATHMATCH.level + ' ур.'], ['проф', 'карточка']]],
  battle: [[['проф', 'твоя карточка'], ['трен', 'встать со скамьи: в бой пойдёшь следующим']]],
};
// значок у ярлыка «пиши в чат» — облачко сообщения
const CHAT_ICON = '<svg viewBox="0 0 16 16"><path d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v6A1.5 1.5 0 0 1 12.5 11H7l-3.5 3v-3h0A1.5 1.5 0 0 1 2 9.5z" fill="currentColor"/><path d="M5 5.5h6M5 8h4" stroke="#2a1a04" stroke-width="1.3" stroke-linecap="round"/></svg>';
// на итогах гача и кузня закрыты — их команд внизу нет
COMMANDS.results = COMMANDS.ludus.map((row) => row.filter(([word]) => !['гача', 'улучшить', 'реролл'].includes(word)));

// флажок парагона — как в Чатобороне: золотое полотнище на перекладине, цифра поверх; после 10 парагонов — красный
const FLAG_GOLD = { rod: '#8a5a12', rodLight: '#e6b54a', knob: '#ffe08a', edge: '#6b4106', top: '#ffe58a', mid: '#f5b82e',
  low: '#c98a12' };
const RED_FLAG = { rod: '#6a1410', rodLight: '#e6b54a', knob: '#ffe08a', edge: '#4a0a08', top: '#ff7a6a', mid: '#d6281e',
  low: '#8a1410' };
const flagUrls = new Map();
function flagImage(red = false, width = 14, height = 19, scale = 3) {
  const FLAG = red ? RED_FLAG : FLAG_GOLD;
  let flagUrl = flagUrls.get(red);
  if (!flagUrl) {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const g = canvas.getContext('2d');
    g.scale(scale, scale);
    const rod = Math.max(2, height * 0.1), left = width * 0.13, right = width * 0.87, notch = height * 0.2;
    const line = Math.max(0.8, width / 16);
    g.beginPath();
    g.moveTo(left, rod * 0.6);
    g.lineTo(right, rod * 0.6);
    g.lineTo(right, height - line / 2);
    g.lineTo(width / 2, height - notch);
    g.lineTo(left, height - line / 2);
    g.closePath();
    const cloth = g.createLinearGradient(0, rod, 0, height);
    cloth.addColorStop(0, FLAG.top);
    cloth.addColorStop(0.5, FLAG.mid);
    cloth.addColorStop(1, FLAG.low);
    g.fillStyle = cloth;
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = line;
    g.strokeStyle = FLAG.edge;
    g.stroke();
    const bar = g.createLinearGradient(0, 0, 0, rod);
    bar.addColorStop(0, FLAG.rodLight);
    bar.addColorStop(1, FLAG.rod);
    g.fillStyle = bar;
    g.beginPath();
    g.moveTo(line, line / 2);
    g.lineTo(width - line, line / 2);
    g.arcTo(width - line / 2, line / 2, width - line / 2, rod, rod / 2);
    g.arcTo(width - line / 2, rod, line, rod, rod / 2);
    g.lineTo(line, rod);
    g.arcTo(line / 2, rod, line / 2, line / 2, rod / 2);
    g.arcTo(line / 2, line / 2, width - line, line / 2, rod / 2);
    g.closePath();
    g.fill();
    g.stroke();
    for (const x of [line * 1.6, width - line * 1.6]) {
      g.beginPath();
      g.arc(x, rod / 2, rod * 0.32, 0, Math.PI * 2);
      g.fillStyle = FLAG.knob;
      g.fill();
    }
    flagUrl = canvas.toDataURL();
    flagUrls.set(red, flagUrl);
  }
  const img = document.createElement('img');
  img.className = 'flag';
  img.src = flagUrl;
  img.alt = '';
  return img;
}

// после 10 обычных парагонов — красный флажок, и счёт на нём снова с 1
const nameOf = (game, login) => (game.members.get(login) || { name: login }).name;

function paragonTag(paragon) {
  const flag = paragonFlag(paragon);
  const node = el('span', 'paragon-tag' + (flag.red ? ' red' : ''));
  node.title = (flag.red ? 'Красный парагон ' : 'Парагон ') + flag.n;
  node.append(flagImage(flag.red), el('b', String(flag.n).length > 1 ? 'wide' : '', String(flag.n)));
  return node;
}
const paragonName = (paragon) => {
  const flag = paragonFlag(paragon);
  return (flag.red ? 'красный парагон ' : 'парагон ') + flag.n;
};

// иконки характеристик — фигуры в стиле сердца из Чатобороны: светлый край сверху-слева, тень снизу-справа, тёмная обводка.
// # — заливка, k — складка, s — подошва
const STAT_ICONS = {
  // сила — красный кулак
  str: { base: '#dc2626', light: '#fca5a5', dark: '#7f1d1d', k: '#991b1b', rows: [
    '...##.##.##.',
    '..##########',
    '..##########',
    '.#k##k##k###',
    '############',
    '##kkkkkk####',
    '############',
    '.##########.',
    '..#########.',
    '..########..',
    '...######...',
    '...######...',
    '...######...'] },
  // ловкость — зелёный ботинок
  agi: { base: '#16a34a', light: '#86efac', dark: '#14532d', k: '#bbf7d0', s: '#3b2a1c', rows: [
    '.#######....',
    '.#######....',
    '..#####.....',
    '..##k##.....',
    '..#####.....',
    '..##k##.....',
    '..#####.....',
    '..##k####...',
    '..########..',
    '..#########.',
    '.##########.',
    '.ssssssssss.',
    '.sss........'] },
  // выносливость — жёлтый крест
  vit: { base: '#facc15', light: '#fef9c3', dark: '#a16207', rows: [
    '....####....',
    '....####....',
    '....####....',
    '....####....',
    '############',
    '############',
    '############',
    '############',
    '....####....',
    '....####....',
    '....####....',
    '....####....'] },
};
const statUrls = {};
function statIcon(id) {
  if (!statUrls[id]) {
    const spec = STAT_ICONS[id], p = new Pix(16, 16), rows = spec.rows;
    const ox = Math.floor((16 - rows[0].length) / 2), oy = Math.floor((16 - rows.length) / 2);
    const on = (x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && rows[y][x] !== '.';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        let color = spec.base;
        if (ch === 's' || ch === 'k') color = spec[ch];
        else if (!on(x, y - 1) || !on(x - 1, y)) color = spec.light;
        else if (!on(x, y + 1) || !on(x + 1, y)) color = spec.dark;
        p.px(ox + x, oy + y, color);
      }
    });
    p.outline('#15111d');
    const src = p.canvas(), big = document.createElement('canvas');
    big.width = big.height = 64;
    const ctx = big.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, 64, 64);
    statUrls[id] = big.toDataURL();
  }
  return statUrls[id];
}

function iconImg(src, className = 'ico') {
  const img = document.createElement('img');
  img.className = className;
  img.src = src;
  img.alt = '';
  return img;
}

// ник стримера получает свой класс: радуга, белый, тимьян, сердце, снег, блик или переливы
// список и карточки пересоздаются по нескольку раз в секунду: фазу переливания ставим сразу при создании, от общих
// часов (как у подписей на холсте), — иначе новый ник на кадр начинал анимацию сначала и дёргался
function nick(className, name, login, tag = 'span') {
  const star = starOf(login);
  const node = el(tag, [className, star && 'star ' + star].filter(Boolean).join(' '), name);
  const cycle = STAR_CYCLES[star];
  if (cycle) node.style.setProperty('--phase', -(Date.now() % cycle) + 'ms');
  return node;
}

// высота строки списка гладиаторов — как в CSS (.roster li)
const ROSTER_ROW = 21;

const STAR_CYCLES = { rainbow: RAINBOW_CYCLE, heart: HEART_CYCLE, snow: SNOW_CYCLE, glare: GLARE_CYCLE, gem: GEM_CYCLE,
  sakura: SAKURA_CYCLE };

const ICONS = {
  weapon: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8)" fill="currentColor"><path d="M8 -1.5 9.1 0.6V11.6H6.9V0.6Z"/><rect x="4.9" y="11.6" width="6.2" height="1.5" rx=".5"/><rect x="7.25" y="13.1" width="1.5" height="2.9"/><circle cx="8" cy="16.9" r="1.2"/></g></svg>',
  armor: '<svg viewBox="0 0 16 16"><path d="M5 1.5 8 3l3-1.5 3.5 2-1 4-1.5-.5V14H4V7l-1.5.5-1-4z" fill="currentColor"/></svg>',
  coins: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="currentColor"/><circle cx="8" cy="8" r="3.5" fill="none" stroke="#1e140e" stroke-width="1.5"/></svg>',
  greatsword: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8)" fill="currentColor"><path d="M8 -3.6 10.6 -1.2V10.8H5.4V-1.2Z"/><rect x="7.7" y="0.4" width="0.6" height="8.6" fill="#1e140e" opacity=".75"/><rect x="3.6" y="10.8" width="8.8" height="1.6" rx=".4"/><rect x="7.15" y="12.4" width="1.7" height="4.6"/><circle cx="8" cy="17.8" r="1.1"/></g></svg>',
  spear: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8)" fill="currentColor"><path d="M8 -2.5 10.2 2.6 8 7.2 5.8 2.6Z"/><rect x="7.2" y="7" width="1.6" height="1.2" fill="#1e140e"/><rect x="7.35" y="8.2" width="1.3" height="9.3"/></g></svg>',
  axe: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8) translate(8 8) scale(0.88) translate(-8 -7.5)" fill="currentColor"><path d="M8 -3.2 9 -0.8H7Z"/><path d="M9 2.4 13.8 -1.6Q15.9 3.6 13.8 8.8L9 4.8Z"/><path d="M7 2.4 2.2 -1.6Q0.1 3.6 2.2 8.8L7 4.8Z"/><rect x="6.6" y="-0.8" width="2.8" height="8.6" rx=".4"/><rect x="7.3" y="7.8" width="1.4" height="9.6"/></g></svg>',
  hammer: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8) translate(8 8) scale(0.74) translate(-8 -7.5)" fill="currentColor"><rect x="2.2" y="-2.4" width="3" height="7.6" rx=".5"/><rect x="10.8" y="-2.4" width="3" height="7.6" rx=".5"/><rect x="5" y="-1" width="6" height="4.8"/><rect x="7.2" y="5.2" width="1.6" height="11.6"/><rect x="6.6" y="16.4" width="2.8" height="1.3" rx=".5"/></g></svg>',
  rapier: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8)" fill="currentColor"><path d="M8 -3 8.6 -1.8V11.2H7.4V-1.8Z"/><path d="M5.4 11.2Q8 14.2 10.6 11.2Z"/><rect x="4.6" y="11" width="6.8" height="1" rx=".4"/><rect x="7.4" y="12.6" width="1.2" height="3.4"/><circle cx="8" cy="16.6" r="1"/></g></svg>',
  trident: '<svg viewBox="0 0 16 16"><g transform="rotate(45 8 8)" fill="currentColor"><path d="M8 -2.8 9.3 -0.6H8.7V7.5H7.3V-0.6H6.7Z"/><path d="M4.2 0.4 5.4 2.2H5V7.5H3.6V2.2H3Z"/><path d="M11.8 0.4 13 2.2H12.4V7.5H11V2.2H10.6Z"/><rect x="3.6" y="7.4" width="8.8" height="1.5" rx=".5"/><rect x="7.3" y="8.9" width="1.4" height="8.6"/></g></svg>',
  sand: '<svg viewBox="0 0 16 16"><path d="M6 1.5h4l-1 2.2h-2z" fill="currentColor"/><path d="M5.6 4.6h4.8c2.2 1.5 3.6 4 3.6 6.3 0 2.6-2.6 3.6-6 3.6s-6-1-6-3.6c0-2.3 1.4-4.8 3.6-6.3z" fill="currentColor"/><path d="M5.6 4.6h4.8" stroke="#1e140e" stroke-width="1.1"/></svg>',
  fists: '<svg viewBox="0 0 16 16"><path d="M4 6h8a2 2 0 0 1 2 2v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7zM4 3.5a1.5 1.5 0 0 1 3 0V6H4zM7.2 3a1.5 1.5 0 0 1 3 0V6h-3zM10.4 3.6a1.4 1.4 0 0 1 2.8 0V6h-2.8z" fill="currentColor"/></svg>',
  head: '<svg viewBox="0 0 16 16"><path d="M3 9a5 5 0 0 1 10 0v4h-3v-3H6v3H3z" fill="currentColor"/><path d="M7 1h2v3H7z" fill="currentColor"/></svg>',
  legs: '<svg viewBox="0 0 16 16"><path d="M4 1h8v4l-1 10H9L8 7l-1 8H5L4 5z" fill="currentColor"/></svg>',
  feet: '<svg viewBox="0 0 16 16"><path d="M3 2h5v8l6 2v3H3z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 16 16"><path d="M8 0.8 14.4 2.8V8C14.4 11.6 11.6 14.2 8 15.6 4.4 14.2 1.6 11.6 1.6 8V2.8Z" fill="currentColor"/><path d="M8 2.6 12.8 4.1V8C12.8 10.7 10.8 12.7 8 13.9 5.2 12.7 3.2 10.7 3.2 8V4.1Z" fill="none" stroke="#1e140e" stroke-width=".9" opacity=".6"/><path d="M8 2.8V13.6M3.4 7.6H12.6" stroke="#1e140e" stroke-width="1.3" opacity=".45"/><circle cx="8" cy="7.6" r="1.7" fill="currentColor"/><circle cx="8" cy="7.6" r="1.7" fill="none" stroke="#1e140e" stroke-width=".8"/></svg>',
  net: '<svg viewBox="0 0 16 16"><defs><clipPath id="netclip"><circle cx="8" cy="8" r="6.4"/></clipPath></defs><g clip-path="url(#netclip)" stroke="currentColor" stroke-width="1" fill="none"><path d="M0 3.5 16 3.5M0 6.5 16 6.5M0 9.5 16 9.5M0 12.5 16 12.5M3.5 0 3.5 16M6.5 0 6.5 16M9.5 0 9.5 16M12.5 0 12.5 16"/></g><circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.4"/><g fill="currentColor"><circle cx="8" cy="1" r="1.1"/><circle cx="8" cy="15" r="1.1"/><circle cx="1" cy="8" r="1.1"/><circle cx="15" cy="8" r="1.1"/><circle cx="3" cy="3" r="1.1"/><circle cx="13" cy="3" r="1.1"/><circle cx="3" cy="13" r="1.1"/><circle cx="13" cy="13" r="1.1"/></g></svg>',
  amulet: '<svg viewBox="0 0 16 16"><path d="M4 1.5Q8 7 12 1.5" stroke="#d4af37" stroke-width="1.3" fill="none"/><path d="M8 5.5l4 4.5-4 4.5-4-4.5z" fill="currentColor"/><path d="M8 7.5l1.6 2.5L8 12z" fill="#ffd0d4" opacity=".7"/></svg>',
  ring: '<svg viewBox="0 0 16 16"><circle cx="8" cy="10" r="4.6" fill="none" stroke="#d4af37" stroke-width="1.8"/><path d="M8 1.2l2.6 3-2.6 3-2.6-3z" fill="currentColor"/><path d="M8 2.4l1.2 1.8L8 5.4z" fill="#ffd0d4" opacity=".7"/></svg>',
  void: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/></svg>',
};
// ширина окна барабана = ширина .fortune (312) минус отступы (20)
const ROLL = { speed: 18, wait: 3, fade: 0.8 };
const MODE_NAMES = { ffa: 'Все против всех', pit: 'Яма со львами', duel: 'Дуэль', paragon: 'Испытание парагона',
  teams: 'Стенка на стенку', deathmatch: 'Бой насмерть' };
const MODE_HINTS = { ffa: '— каждый сам за себя', pit: '— все вместе против львов', duel: '— 1×1, 2×2 или 3×3, остальные ставят',
  paragon: '— один против всех', teams: '— красные против синих', deathmatch: '— по вызову, павший погибнет' };
// барабан: ячейка 24 и промежуток 3 (как в overlay.css); остановка — на ячейке stop
const REEL = { cells: 30, stop: 25, size: 27, cell: 24 };
// окна гачи, кузни и точила стоят между колоннами своего пролёта: 2 — лудильня, 3 — заточка, 4 — перековка
const BAY_GAP = 16;
const bayBox = (i) => ({ left: COLUMNS[i] + BAY_GAP, width: COLUMNS[i + 1] - COLUMNS[i] - 2 * BAY_GAP });
function placeBox(box, i) {
  const { left, width } = bayBox(i);
  box.style.left = left + 'px';
  box.style.width = width + 'px';
  return width - 12;
}

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function clock(seconds) {
  seconds = Math.max(0, Math.ceil(seconds));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export class View {
  constructor() {
    this.canvas = $('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.world = $('world');
    this.wctx = this.world.getContext('2d');
    this.world.width = Math.round(FIELD_W / PIXEL);
    this.world.height = Math.round(FIELD_H / PIXEL);
    this.drops = [];
    this.stains = null;
    this.scale = 1;
    this.backs = {};
    this.people = [];
    this.scene = null;
    this.fade = 0;
    this.game = null;
    this.seen = 0;
    this.floats = [];
    this.pending = [];
    this.bursts = [];
    this.dummyHits = DUMMIES.map(() => 0);
    this.domIn = 0;
    this.keys = {};
    this.roar = 0;
    this.time = 0;
    this.settings = null;
    this.quiet = false;
    window.addEventListener('resize', () => {
      this._fit();
      this.rosterFit = null;
    });
    this._fit();
    $('stage').hidden = false;
  }

  use(settings) {
    this.settings = settings;
    document.body.classList.toggle('nocam', settings.webcam === 'none');
    document.body.classList.toggle('vtuber', settings.webcam === 'vtuber');
    setSound(settings.sound, settings.volume);
    this.rosterFit = null;
  }

  _fit() {
    this.scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT) || 1;
    $('stage').style.setProperty('--k', this.scale);
    const ratio = Math.max(1, Math.min(3, this.scale * (window.devicePixelRatio || 1)));
    if (ratio === this.ratio) return;
    this.ratio = ratio;
    this.canvas.width = Math.round(FIELD_W * ratio);
    this.canvas.height = Math.round(FIELD_H * ratio);
    // мир — в разрешении экрана: пиксель-арт растягивается без сглаживания, а кровь рисуется гладко и чётко
    this.world.width = this.canvas.width;
    this.world.height = this.canvas.height;
    if (this.stains) {
      const old = this.stains;
      this.stains = this._stainLayer();
      this.stains.getContext('2d').drawImage(old, 0, 0, this.stains.width, this.stains.height);
    }
  }

  _back(name) {
    if (this.backs[name]) return this.backs[name];
    const back = document.createElement('canvas');
    // фон — в разрешении поля, на экран растягивается без сглаживания
    back.width = Math.round(FIELD_W / PIXEL);
    back.height = Math.round(FIELD_H / PIXEL);
    const ctx = back.getContext('2d');
    ctx.scale(1 / PIXEL, 1 / PIXEL);
    if (name === 'arena') this.people = paintArena(ctx);
    else this.signs = paintLudus(ctx);
    this.backs[name] = back;
    return back;
  }

  // demo — пример на странице: без звука
  frame(game, dt, demo) {
    this.time += dt;
    this.quiet = demo;
    if (game !== this.game) {
      this.game = game;
      this.seen = game ? game.eventId : 0;
      this.floats = [];
      this.pending = [];
      this.keys = {};
      this.scene = null;
      if (this.cardNodes) for (const box of this.cardNodes.values()) box.remove();
      this.cardNodes = new Map();
      this.feedNodes = new Map();
      $('feed').replaceChildren();
    }
    if (!game) return;
    // итоги боя показываются ещё на арене, а лудус открывается уже без них
    const scene = game.state === 'battle' || game.state === 'results' ? 'arena' : 'ludus';
    if (scene !== this.scene) {
      if (this.scene !== null) this.fade = FADE;
      this.scene = scene;
      this.stains = null;
      this.drops = [];
    }
    this._events(game);
    this._noise(game, scene, demo);
    this.fade = Math.max(0, this.fade - dt);
    this.roar = Math.max(0, this.roar - dt * 0.8);
    for (let i = 0; i < this.dummyHits.length; i++) this.dummyHits[i] = Math.max(0, this.dummyHits[i] - dt);
    this._draw(game, scene, dt);
    this._scrollRoster(dt);
    this.domIn -= dt;
    if (this.domIn <= 0) {
      this.domIn = DOM_EVERY;
      this._dom(game);
    }
  }

  // фон: гул трибун на арене, тихий лудус; последние секунды лудуса — отсчёт
  _noise(game, scene, demo) {
    const live = !demo && game.state !== 'stopped' && !game.paused;
    ambience(live ? scene : null, live ? this.roar : 0);
    const left = Math.ceil(game.timer);
    if (live && game.state === 'ludus' && left <= 5 && left > 0 && left !== this.tick) play(left === 1 ? 'tickLast' : 'tick');
    this.tick = left;
  }

  // удар в ближнем бою показываем (цифра, кровь, звук) в миг, когда оружие в замахе доходит до цели, —
  // примерно на трети замаха; тяжёлое оружие замахивается дольше
  _events(game) {
    for (const event of game.events) {
      if (event.id <= this.seen) continue;
      this.seen = event.id;
      const a = MELEE.has(event.type) && event.from && !event.ranged ? game.fighters.find((f) => f.login === event.from) : null;
      const wait = a && a.swing > 0 && a.anim === 'hit' ? a.swingMax * IMPACT - (a.swingMax - a.swing) : 0;
      if (wait > 0.02) this.pending.push({ at: this.time + wait, event });
      else this._event(game, event);
    }
    if (!this.pending.length) return;
    const due = this.pending.filter((p) => p.at <= this.time);
    this.pending = this.pending.filter((p) => p.at > this.time);
    for (const p of due) this._event(game, p.event);
  }

  _event(game, e) {
    const sound = (name) => {
      if (!this.quiet) play(name);
    };
    if (e.type === 'hit' && e.from && e.from.startsWith('lion') && Math.random() < 0.35) sound('growl');
    if (e.type === 'hit') {
      this._bleed(e.x, e.y - 22, e.crit ? 9 : 4);
      this.floats.push({ x: e.x + (Math.random() - 0.5) * 14, y: e.y - 46, text: String(e.amount), crit: e.crit,
        life: FLOAT_TIME, kind: 'hit' });
      this.roar = Math.min(1, this.roar + (e.crit ? 0.25 : 0.05));
      sound(HIT_SOUND[e.weapon] || 'hit');
      // крит особым оружием — свой звук у кого бы оно ни было: меч качка стонет, катана и одачи самурая звенят,
      // световой меч гудит
      if (e.crit) sound(!e.ranged && CRIT_SOUND[e.skin] || 'crit');
    } else if (e.type === 'miss') {
      this.floats.push({ x: e.x, y: e.y - 46, text: 'мимо', life: FLOAT_TIME * 0.8, kind: 'miss' });
      sound(HEAVY.has(e.weapon) ? 'swoosh' : 'miss');
    } else if (e.type === 'down') {
      this._bleed(e.x, e.y - 12, e.fate === 'dead' ? 22 : 8);
      if (e.fate === 'dead') this._stain(e.x + 4, e.y + 2, 13);
      const text = e.saved ? 'амулет спас!' : e.fate === 'dead' ? 'погиб' : 'пал';
      this.floats.push({ x: e.x, y: e.y - 60, text, life: e.saved ? 3 : 2.2, kind: e.saved ? 'saved' : e.fate });
      this.roar = 1;
      sound(e.saved ? 'jackpot' : e.fate === 'dead' ? 'death' : 'down');
    } else if (e.type === 'bleedtick') {
      const g = game.fighters.find((f) => f.login === e.login);
      this.floats.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 46, text: '-' + e.amount, life: FLOAT_TIME,
        kind: 'bleedtick' });
      if (g) this._bleed(g.x, g.y - 22, 3, 0.4);
    } else if (e.type === 'bleed') {
      const g = game.fighters.find((f) => f.login === e.login);
      this.floats.push({ x: e.x, y: e.y - 60, text: 'кровотечение', life: 1.6, kind: 'bleed', follow: g });
      this._bleed(e.x, e.y - 22, 10, 1.2);
    } else if (e.type === 'divine') {
      const g = game.fighters.find((f) => f.login === e.login);
      this.floats.push({ x: e.x, y: e.y - 70, text: e.slot === 'weapon' ? 'божественное оружие!' : 'божественный доспех!',
        life: 3, kind: 'saved', follow: g });
      sound('jackpot');
    } else if (e.type === 'paragon') {
      sound('champion');
    } else if (e.type === 'level') {
      const g = game.members.get(e.login);
      if (g) this.floats.push({ x: g.x, y: g.y - 70, text: 'уровень ' + e.level, life: 2, kind: 'level', follow: g });
      sound('level');
    } else if (e.type === 'bet') {
      sound('coin');
    } else if (e.type === 'buy') {
      sound('coin');
    } else if (e.type === 'join') {
      // личный скин приходит в игру (и после смерти) со своим звуком
      sound(JOIN_SOUND[OWN_SKINS[e.login]] || 'join');
    } else if (e.type === 'block') {
      this.floats.push({ x: e.x, y: e.y - 60, text: 'блок!', life: 1.1, kind: 'block' });
      sound('block');
    } else if (e.type === 'shieldbreak') {
      this.floats.push({ x: e.x, y: e.y - 78, text: e.axe ? 'щит расколот!' : 'щит сломан', life: 1.8, kind: 'flee' });
      sound(e.axe ? 'shatter' : 'crack');
    } else if (e.type === 'nettear') {
      this.floats.push({ x: e.x, y: e.y - 84, text: 'сеть порвалась', life: 1.8, kind: 'flee' });
      sound('crack');
    } else if (e.type === 'stun') {
      this.floats.push({ x: e.x, y: e.y - 70, text: 'в сети!', life: 1.8, kind: 'flee' });
      this.roar = Math.min(1, this.roar + 0.4);
      sound('net');
    } else if (e.type === 'throw') {
      sound('whoosh');
    } else if (e.type === 'rock') {
      this.floats.push({ x: e.x, y: e.y - 70, text: 'камень!', life: 1.6, kind: 'level' });
      sound('thwack');
      sound('daze');
    } else if (e.type === 'lion') {
      this.floats.push({ x: e.x, y: e.y - 40, text: 'лев!', life: 2, kind: 'flee' });
      this.roar = Math.min(1, this.roar + 0.6);
      sound('roar');
    } else if (e.type === 'triumph') {
      this.roar = 1;
      this._triumph(game, e);
    } else if (e.type === 'anthem') {
      this.roar = 1;
      if (VICTORY_SOUND[e.kind]) sound(VICTORY_SOUND[e.kind]);
    } else if (e.type === 'challenge') {
      sound(e.answer === 'yes' ? 'horn' : e.answer === 'no' ? 'boo' : 'crack');
    } else if (e.type === 'disarm') {
      this.floats.push({ x: e.x, y: e.y - 70, text: 'обезоружен!', life: 1.8, kind: 'flee' });
      sound('disarm');
    } else if (e.type === 'daze') {
      this.floats.push({ x: e.x, y: e.y - 70, text: 'оглушён!', life: 1.6, kind: 'level' });
      sound('daze');
    } else if (e.type === 'sand') {
      this._burst(e.x, e.y);
      sound('sandburst');
    } else if (e.type === 'blind') {
      this.floats.push({ x: e.x, y: e.y - 76, text: 'ослеп!', life: 1.5, kind: 'sand' });
      sound('blind');
    } else if (e.type === 'pickup') {
      sound('pickup');
    } else if (e.type === 'flee') {
      this.floats.push({ x: e.x, y: e.y - 70, text: 'бежит!', life: 1.6, kind: 'flee' });
      this.roar = Math.min(1, this.roar + 0.3);
      sound('boo');
    } else if (e.type === 'spin') {
      sound(e.kind === 'sharpen' ? 'grind' : e.kind === 'weapon' || e.kind === 'reroll' ? 'anvil' : 'reel');
    } else if (e.type === 'prize') {
      const r = e.result, rank = r.item ? RARITIES.findIndex((x) => x.id === r.item.rarity) : -1;
      if (r.kind === 'sharpen') sound(r.ok ? (r.to >= 7 ? 'jackpot' : 'level') : r.ringSaved ? 'jackpot' : r.broke ? 'shatter' : 'miss');
      else if (r.kind === 'weapon' || r.kind === 'reroll') sound('coin');
      else sound(rank >= 3 && r.equipped || r.kind === 'amulet' || r.kind === 'ring' ? 'jackpot'
        : r.equipped || r.coins || r.kind === 'shield' || r.kind === 'net' ? 'coin' : 'miss');
    } else if (e.type === 'go') {
      sound(e.place === 'train' ? 'train' : 'step');
    } else if (e.type === 'phase') {
      this._banner(game, e.state);
      if (e.state === 'battle') sound(e.mode === 'pit' ? 'roar' : 'horn');
      if (e.state === 'results') sound(game.results && game.results.champion ? 'champion' : 'cheer');
    }
  }

  _banner(game, state) {
    const box = $('banner');
    if (state === 'results') {
      box.hidden = true;
      return;
    }
    box.className = 'banner ' + state;
    const pit = state === 'battle' && game.mode === 'pit', duel = state === 'battle' && game.duel;
    const boss = state === 'battle' && game.boss;
    const people = game.fighters.filter((g) => !g.lion).length, lions = game.fighters.length - people;
    const teams = state === 'battle' && game.mode === 'teams';
    const reds = teams ? game.fighters.filter((g) => g.team === 'red').length : 0;
    $('banner-title').textContent = duel ? (duel.betting ? (duel.death ? 'БОЙ НАСМЕРТЬ' : 'ДУЭЛЬ') : 'В БОЙ!') : pit ? 'ЯМА СО ЛЬВАМИ' : boss ? (game.early ? 'ДОСРОЧНОЕ ИСПЫТАНИЕ ПАРАГОНА' : 'ИСПЫТАНИЕ ПАРАГОНА')
      : teams ? 'СТЕНКА НА СТЕНКУ'
      : state === 'battle' ? 'В БОЙ!' : 'ЛУДУС';
    $('banner-text').textContent = duel ? sideName(duel.left) + ' против ' + sideName(duel.right)
      + (duel.betting ? ' · ставки ' + Math.ceil(game.timer) + ' с' : '')
      : teams ? 'Красные (' + reds + ') против синих (' + (people - reds) + ')'
      : boss ? boss.name + ' против всех · ' + (people - 1) + ' ' + plural(people - 1, 'гладиатор', 'гладиатора', 'гладиаторов')
      : pit ? lions + ' ' + plural(lions, 'лев', 'льва', 'львов') + ' против ' + people + ' '
      + plural(people, 'гладиатора', 'гладиаторов', 'гладиаторов')
      : state === 'battle' ? 'Все против всех · ' + people + ' ' + plural(people, 'гладиатор', 'гладиатора', 'гладиаторов')
        : 'Готовьтесь к бою: ' + clock(game.timer);
    box.hidden = true;
    void box.offsetWidth;
    box.hidden = false;
    clearTimeout(this._bannerOff);
    this._bannerOff = setTimeout(() => {
      box.hidden = true;
    }, 2400);
  }

  // триумф парагона: плашка, фанфары и конфетти, которое бросают с трибун со всех сторон
  _triumph(game, e) {
    const box = $('banner');
    box.className = 'banner triumph';
    $('banner-title').textContent = 'ТРИУМФ!';
    const g = game.members.get(e.login);
    $('banner-text').textContent = (g ? g.name : e.login) + ' выстоял против всех';
    box.hidden = true;
    void box.offsetWidth;
    box.hidden = false;
    clearTimeout(this._bannerOff);
    this._bannerOff = setTimeout(() => {
      box.hidden = true;
    }, 3000);
    // у личного скина с победной музыкой вместо фанфар играет она (событие anthem)
    if (!this.quiet) {
      if (!VICTORY_SOUND[OWN_SKINS[e.login]]) play('fanfare');
      play('cheer');
    }
    const colors = ['#ff5a4f', '#ffd34d', '#5aa8ff', '#7ee08a', '#ff8fc8', '#ffffff', '#c58cff'];
    for (const [x, y] of [[40, 200], [40, 420], [880, 200], [880, 420], [300, 620], [620, 620]]) {
      this._confetti(x, y, 40, colors, e.x, e.y);
    }
  }

  // конфетти: летит из точки (к цели, если задана), кувыркается и медленно оседает
  _confetti(x, y, n, colors, tx = null, ty = null) {
    this.confetti = this.confetti || [];
    for (let i = 0; i < n; i++) {
      const aim = tx !== null ? Math.atan2(ty - y, tx - x) : -Math.PI / 2;
      const a = aim + (Math.random() - 0.5) * 1.4, v = 120 + Math.random() * 260;
      this.confetti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 2.2 + Math.random() * 1.2,
        spin: Math.random() * 6, color: colors[Math.floor(Math.random() * colors.length)] });
    }
  }

  _drawConfetti(ctx, dt) {
    if (!this.confetti || !this.confetti.length) return;
    for (const c of this.confetti) {
      c.life -= dt;
      c.vy += 240 * dt;
      c.vx *= 1 - 1.2 * dt;
      c.vy *= 1 - 1.2 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += dt * 9;
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      const w = 2 + Math.abs(Math.sin(c.spin)) * 4;
      ctx.fillRect(c.x - w / 2, c.y - 2, w, 4);
    }
    ctx.globalAlpha = 1;
    this.confetti = this.confetti.filter((c) => c.life > 0);
  }

  // брызги: z — высота над песком; спрей мелких капель и несколько крупных
  _bleed(x, y, n, spread = 1) {
    if (this.scene !== 'arena') return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (30 + Math.random() * 120) * spread, big = Math.random() < 0.3;
      this.drops.push({ x, y: y + 22, z: 22, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.45,
        vz: 40 + Math.random() * 110, r: big ? 1.6 + Math.random() * 1.4 : 0.6 + Math.random() * 0.9,
        color: BLOOD[Math.floor(Math.random() * BLOOD.length)] });
    }
  }

  _stainLayer() {
    const layer = document.createElement('canvas');
    layer.width = this.world.width;
    layer.height = this.world.height;
    return layer;
  }

  // пятно на песке: неровная лужица с тёмным краем, мелкие брызги вокруг и блик
  _stain(x, y, r, color = BLOOD[2]) {
    if (!this.stains) return;
    const ctx = this.stains.getContext('2d');
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    const lobes = 5 + Math.floor(Math.random() * 4), turn = Math.random() * Math.PI * 2;
    ctx.beginPath();
    for (let i = 0; i <= lobes * 2; i++) {
      const a = turn + i / (lobes * 2) * Math.PI * 2, k = i % 2 ? 0.7 + Math.random() * 0.2 : 0.95 + Math.random() * 0.35;
      const px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k * 0.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.quadraticCurveTo(x + Math.cos(a - 0.3) * r * k * 1.1, y + Math.sin(a - 0.3) * r * k * 0.55, px, py);
    }
    ctx.closePath();
    const fill = ctx.createRadialGradient(x - r * 0.2, y - r * 0.12, r * 0.1, x, y, r * 1.2);
    fill.addColorStop(0, shadeBlood(color, 1.15));
    fill.addColorStop(0.65, color);
    fill.addColorStop(1, shadeBlood(color, 0.6));
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = fill;
    ctx.fill();
    // влажный блик
    if (r > 3) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#ff9a8a';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.15, r * 0.25, r * 0.08, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // мелкие брызги вокруг
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = shadeBlood(color, 0.8);
    for (let i = 0, n = Math.round(r / 2); i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = r * (1.1 + Math.random() * 0.9);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 0.3 + Math.random() * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _blood(ctx, dt) {
    for (const d of this.drops) {
      d.vz -= 420 * dt;
      d.z += d.vz * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.z <= 0) {
        d.dead = true;
        this._stain(d.x, d.y, d.r * 1.8, d.color);
        continue;
      }
      // капля в полёте: круглая, вытянута по скорости, с бликом
      const sx = d.x, sy = d.y - d.z, speed = Math.hypot(d.vx, d.vy - d.vz) || 1;
      const stretch = Math.min(2.4, 1 + speed / 260), ang = Math.atan2(d.vy - d.vz, d.vx);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(sx, sy, d.r * stretch, d.r, ang, 0, Math.PI * 2);
      ctx.fill();
      if (d.r > 1.2) {
        ctx.fillStyle = 'rgba(255,170,160,.45)';
        ctx.beginPath();
        ctx.arc(sx - d.r * 0.3, sy - d.r * 0.3, d.r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    this.drops = this.drops.filter((d) => !d.dead);
  }

  _draw(game, scene, dt) {
    const w = this.wctx;
    w.setTransform(1, 0, 0, 1, 0, 0);
    w.imageSmoothingEnabled = false;
    w.drawImage(this._back(scene), 0, 0, this.world.width, this.world.height);
    if (scene === 'arena') {
      if (!this.stains) this.stains = this._stainLayer();
      w.drawImage(this.stains, 0, 0);
    }
    // лудус — без потолка: всё в его координатах сдвинуто вверх на LUDUS_TOP
    const shift = scene === 'ludus' ? LUDUS_TOP : 0;
    w.setTransform(this.ratio / PIXEL, 0, 0, this.ratio / PIXEL, 0, -shift * this.ratio / PIXEL);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, -shift * this.ratio);
    const t = this.time;
    let figures;
    if (scene === 'arena') {
      drawCrowd(w, this.people, t, Math.min(1, this.roar + 0.15));
      figures = game.fighters.slice();
    } else {
      figures = Array.from(game.members.values()).filter((g) => !g.fate);
      for (const g of figures) {
        if (g.place !== 'train' || g.walking || g.swing <= 0) continue;
        DUMMIES.forEach((d, i) => {
          if (Math.hypot(d.x - g.x, d.y - g.y) >= 46) return;
          if (this.dummyHits[i] < 0.2 && !this.quiet) play('thwack');
          this.dummyHits[i] = 0.4;
        });
      }
      drawLudusLife(w, t, game.forgeNow);
      drawSigns(ctx, this.signs || []);
    }
    const lying = (g) => scene === 'arena' && (g.fate === 'down' || g.fate === 'dead');
    figures.sort((a, b) => (lying(b) - lying(a)) || a.y - b.y);
    if (scene === 'ludus') {
      // чучела и гладиаторы — по глубине: стоящий за чучелом закрыт им, стоящий перед — закрывает его
      const layer = [...figures.map((g) => ({ y: g.y, g })), ...DUMMIES.map((d, i) => ({ y: d.y, i }))];
      layer.sort((a, b) => a.y - b.y);
      for (const it of layer) {
        if (it.g) drawGladiator(w, it.g, t, scene);
        else drawDummy(w, it.i, this.dummyHits[it.i]);
      }
    } else {
      drawGround(w, game);
      for (const g of figures) drawGladiator(w, g, t, scene);
    }
    if (scene === 'arena') {
      drawThrown(w, game);
      // кровотечение: с бегущего капает, за ним остаётся дорожка
      for (const g of figures) {
        if (!(g.bleedT > 0) || g.fate !== 'fight' || Math.random() > dt * (g.walking ? 14 : 5)) continue;
        this.drops.push({ x: g.x + (Math.random() - 0.5) * 8, y: g.y, z: 14 + Math.random() * 10, vx: 0, vy: 0, vz: 0,
          r: 0.7 + Math.random() * 0.8, color: BLOOD[Math.floor(Math.random() * BLOOD.length)] });
      }
      this._blood(w, dt);
    }
    const cards = new Set(game.cards.map((c) => c.login));
    const duel = scene === 'arena' && game.duel;
    for (const g of figures) {
      const side = duel ? (duel.left.includes(g) ? 1 : duel.right.includes(g) ? 2 : 0) : 0;
      drawLabel(ctx, g, scene, cards.has(g.login), side ? { n: side, color: DUEL_COLORS[side] } : null);
    }
    if (duel && duel.betting) this._duelBets(ctx, game);
    this._bursts(ctx, dt);
    this._drawConfetti(ctx, dt);
    this._floats(ctx, dt);
    if (this.fade > 0) {
      const k = this.fade / FADE;
      ctx.fillStyle = 'rgba(10,8,14,' + Math.min(1, k * 1.4).toFixed(3) + ')';
      ctx.fillRect(0, shift, FIELD_W, FIELD_H);
    }
  }

  // над дуэлянтами — номер для ставки и сколько уже поставили
  // пока идут ставки (бойцы стоят на местах), над ником — сколько уже поставили на каждого
  _duelBets(ctx, game) {
    const d = game.duel;
    [[d.left, 1], [d.right, 2]].forEach(([list, side]) => {
      const top = list.reduce((a, b) => (b.y < a.y ? b : a));
      const x = top.x, y = top.y - 108;
      const text = 'ставок: ' + game.betsOn(side);
      ctx.font = '800 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 14;
      ctx.fillStyle = 'rgba(20,16,30,.8)';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 9, w, 18, 9);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = DUEL_COLORS[side];
      ctx.stroke();
      ctx.fillStyle = '#ffd98f';
      ctx.fillText(text, x, y + 1);
    });
  }

  // мешок с песком лопается: вспышка, волна по кругу, клубы пыли неровным облаком, песчинки и клочья мешковины
  _burst(x, y) {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const grains = [], puffs = [], scraps = [];
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 200;
      grains.push({ x, y: y - 26, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55 - 30 - Math.random() * 70,
        life: 0.45 + Math.random() * 0.65, size: Math.random() < 0.3 ? 3 : 2, color: pick(SAND_COLORS) });
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * SAND.radius * 0.6;
      puffs.push({ x: x + Math.cos(a) * d, y: y - 20 + Math.sin(a) * d * 0.5, r: 8 + Math.random() * 12,
        grow: 22 + Math.random() * 30, life: 0.8 + Math.random() * 0.7, rise: 4 + Math.random() * 14,
        delay: Math.random() * 0.12, color: pick(['250,236,200', '240,220,168', '232,206,150']) });
    }
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 90 + Math.random() * 110;
      scraps.push({ x, y: y - 26, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: (Math.random() - 0.5) * 18,
        turn: Math.random() * 6, life: 0.7 + Math.random() * 0.4 });
    }
    this.bursts.push({ x, y, t: 0, grains, puffs, scraps });
  }

  _bursts(ctx, dt) {
    for (const b of this.bursts) {
      b.t += dt;
      const t = b.t;
      // вспышка в миг удара: яркое ядро и короткие лучи
      if (t < 0.22) {
        const k = t / 0.22, r = 20 + 46 * k, glow = ctx.createRadialGradient(b.x, b.y - 26, 0, b.x, b.y - 26, r);
        glow.addColorStop(0, 'rgba(255,255,245,' + (1 - k).toFixed(3) + ')');
        glow.addColorStop(0.45, 'rgba(255,226,150,' + (0.85 * (1 - k)).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y - 26, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,246,216,' + (0.9 * (1 - k)).toFixed(3) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * Math.PI * 2 + 0.3, from = 14 + 40 * k, to = from + 22 + 14 * (i % 2);
          ctx.moveTo(b.x + Math.cos(a) * from, b.y - 26 + Math.sin(a) * from * 0.7);
          ctx.lineTo(b.x + Math.cos(a) * to, b.y - 26 + Math.sin(a) * to * 0.7);
        }
        ctx.stroke();
      }
      // волна по песку — до края облака
      if (t < 0.4) {
        const k = t / 0.4;
        ctx.strokeStyle = 'rgba(240,220,168,' + (0.55 * (1 - k)).toFixed(3) + ')';
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, SAND.radius * (0.3 + 0.7 * k), SAND.radius * 0.45 * (0.3 + 0.7 * k), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // клубы пыли: каждый растёт, поднимается и тает сам по себе — облако выходит неровным
      for (const p of b.puffs) {
        const age = t - p.delay;
        if (age <= 0 || age >= p.life) continue;
        const k = age / p.life, r = p.r + p.grow * (1 - Math.pow(1 - k, 3)), cy = p.y - p.rise * k;
        const alpha = Math.min(1, age / 0.08) * 0.85 * Math.pow(1 - k, 1.2);
        // тень клуба снизу — чтобы облако читалось на светлом песке
        const shade = ctx.createRadialGradient(p.x, cy + r * 0.25, r * 0.1, p.x, cy + r * 0.25, r);
        shade.addColorStop(0, 'rgba(120,84,44,' + (alpha * 0.45).toFixed(3) + ')');
        shade.addColorStop(1, 'rgba(120,84,44,0)');
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(p.x, cy + r * 0.25, r, 0, Math.PI * 2);
        ctx.fill();
        const fill = ctx.createRadialGradient(p.x, cy, r * 0.1, p.x, cy, r);
        fill.addColorStop(0, 'rgba(' + p.color + ',' + alpha.toFixed(3) + ')');
        fill.addColorStop(0.6, 'rgba(' + p.color + ',' + (alpha * 0.6).toFixed(3) + ')');
        fill.addColorStop(1, 'rgba(' + p.color + ',0)');
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(p.x, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // песчинки разлетаются и падают — квадратиками, как пиксели
      for (const s of b.grains) {
        if (t >= s.life) continue;
        s.vy += 320 * dt;
        s.vx *= 1 - 1.5 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = Math.min(1, (s.life - t) * 4);
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x / 2) * 2, Math.round(s.y / 2) * 2, s.size, s.size);
      }
      // клочья мешковины
      for (const s of b.scraps) {
        if (t >= s.life) continue;
        s.vy += 360 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.turn += s.spin * dt;
        ctx.globalAlpha = Math.min(1, (s.life - t) * 4);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.turn);
        ctx.fillStyle = '#a07c45';
        ctx.fillRect(-3, -2, 6, 4);
        ctx.fillStyle = '#6b4a2a';
        ctx.fillRect(-3, 1, 6, 1);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    this.bursts = this.bursts.filter((b) => b.t < 1.7);
  }

  _floats(ctx, dt) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      f.life -= dt;
      const total = f.kind === 'hit' || f.kind === 'miss' || f.kind === 'bleedtick' ? FLOAT_TIME : 2;
      const k = 1 - Math.max(0, f.life) / total;
      const x = f.follow ? f.follow.x : f.x, y = (f.follow ? f.follow.y - 70 : f.y) - k * 26;
      const alpha = Math.min(1, f.life * 3);
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      let size = 15, color = '#fff';
      if (f.kind === 'hit') {
        size = f.crit ? 22 : 15;
        color = f.crit ? '#ffd34d' : '#ffffff';
      } else if (f.kind === 'miss') {
        size = 13;
        color = '#c9d3dc';
      } else if (f.kind === 'dead') {
        size = 22;
        color = '#ff6b5e';
      } else if (f.kind === 'down') {
        size = 18;
        color = '#f1e7d4';
      } else if (f.kind === 'block') {
        size = 14;
        color = '#cfe3ff';
      } else if (f.kind === 'flee') {
        size = 15;
        color = '#ffd98f';
      } else if (f.kind === 'level') {
        size = 17;
        color = '#ffd34d';
      } else if (f.kind === 'bleedtick') {
        size = 13;
        color = '#ff4b4b';
      } else if (f.kind === 'bleed') {
        size = 14;
        color = '#ff4b4b';
      } else if (f.kind === 'sand') {
        size = 14;
        color = '#f0dca8';
      } else if (f.kind === 'saved') {
        size = 20;
        color = '#ff5a64';
      }
      // всплывающие надписи — крупно и с толстым контуром, чтобы читались на трансляции
      ctx.font = Math.round(size * 1.15) + 'px "Press Start 2P", ' + FONT;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(20,12,10,.85)';
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(f.text, x, y);
      ctx.globalAlpha = 1;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  // --- DOM ---

  _set(id, key, build) {
    if (this.keys[id] === key) return;
    this.keys[id] = key;
    build($(id));
  }

  _dom(game) {
    const state = game.state;
    const fightName = game.duel ? (game.duel.death ? (game.duel.betting ? 'Арена · Бой насмерть: ставки' : 'Арена · Бой насмерть')
      : game.duel.betting ? 'Арена · Дуэль: ставки' : 'Арена · Дуэль')
      : game.mode === 'pit' ? 'Арена · Яма со львами' : game.boss ? (game.early ? 'Арена · Досрочное испытание парагона' : 'Арена · Испытание парагона')
        : game.mode === 'teams' ? 'Арена · Стенка на стенку' : 'Арена · все против всех';
    const phase = { ludus: 'Лудус · подготовка', battle: fightName, results: 'Итоги боя' }[state] || '';
    this._set('phase', state + phase, (node) => {
      node.textContent = phase;
      node.className = 'phase ' + state + (state === 'battle' && game.duel && game.duel.death ? ' death' : '');
    });
    const left = state === 'stopped' ? '' : clock(game.timer);
    this._set('clock', left + (state === 'battle' && game.timer < 15), (node) => {
      node.textContent = left;
      node.classList.toggle('hot', state === 'battle' && game.timer < 15);
    });
    this._status(game);
    this._roster(game);
    this._feed(game);
    this._cards(game);
    this._duelCards(game);
    this._results(game);
    this._fortune(game);
    this._challengeBox(game);
    this._set('pause', String(game.paused), (node) => {
      node.hidden = !game.paused;
      $('pause-text').textContent = 'Стример поставил игру на паузу';
    });
  }

  _status(game) {
    const duel = game.duel;
    const key = game.state + '|' + game.mode + '|' + game.nextMode + '|' + (game.deathmatch ? game.deathmatch.left + game.deathmatch.right : '') + '|' + (game.nextBoss ? game.nextBoss.login + game.nextEarly : '') + '|' + game.notice + '|' + (game.state === 'battle' ? game.waiting + ':' + game.watching : '')
      + '|' + (duel ? duel.betting : '');
    this._set('status', key, (node) => {
      node.replaceChildren();
      if (game.notice) {
        node.append(el('span', 'warn', game.notice));
      } else if (duel && duel.betting) {
        node.append(el('code', '', '1'), el('small', '', '— за ' + sideName(duel.left)), el('code', '', '2'),
          el('small', '', '— за ' + sideName(duel.right) + ' · угадавшим по 100 монет'));
      } else if (duel && duel.death) {
        node.append(el('b', 'death', 'Бой насмерть: ' + sideName(duel.left) + ' против ' + sideName(duel.right) + ' — павший погибнет'));
      } else if (duel) {
        node.append(el('small', '', 'Дуэль: ' + sideName(duel.left) + ' против ' + sideName(duel.right) + ' — никто не погибнет'));
      } else if (game.state === 'battle') {
        const what = game.mode === 'pit' ? 'Все вместе против львов — выжившим щедрая награда'
          : game.boss ? 'Все против ' + game.boss.name + ' — выжившим много опыта'
            : game.mode === 'teams' ? 'Красные против синих — победившей команде больше' : 'Бой до последнего на ногах';
        const off = [game.waiting && 'ждут следующего боя: ' + game.waiting,
          game.watching && 'смотрят со скамьи: ' + game.watching].filter(Boolean).join(' · ');
        node.append(el('small', '', off ? off[0].toUpperCase() + off.slice(1) : what));
      } else if (game.state === 'results') {
        node.append(el('small', '', 'Награды розданы — скоро снова в лудус'));
      } else if (game.state === 'ludus' && game.nextMode) {
        node.append(el('small', '', 'Дальше:'), el('b', 'next-mode ' + game.nextMode,
          game.nextMode === 'paragon' && game.nextEarly ? 'Досрочное испытание парагона' : MODE_NAMES[game.nextMode]),
          el('small', '', game.nextMode === 'paragon' && game.nextBoss ? '— ' + game.nextBoss.name + ' против всех'
            : game.nextMode === 'deathmatch' && game.deathmatch ? '— ' + nameOf(game, game.deathmatch.left) + ' против '
              + nameOf(game, game.deathmatch.right) + ', павший погибнет'
              : MODE_HINTS[game.nextMode]));
      } else {
        node.append(el('small', '', 'Напиши в чат что угодно — и ты гладиатор'));
      }
    });
    const betting = duel && duel.betting;
    const logins = (list) => list.map((g) => g.login).join(',');
    this._set('commands', game.state + (duel ? (betting ? 'bet' : 'duel') + logins(duel.left) + '|' + logins(duel.right) : ''), (node) => {
      const rows = betting ? [[['1', 'ставка на ' + sideName(duel.left)], ['2', 'ставка на ' + sideName(duel.right)]]]
        : COMMANDS[game.state] || COMMANDS.ludus;
      const title = el('span', 'commands-title');
      title.innerHTML = CHAT_ICON;
      title.append(el('span', '', 'пиши'), el('span', '', 'в чат'));
      const box = el('div', 'commands-list' + (rows.length === 1 ? ' one' : ''));
      box.append(...rows.map((list) => {
        const line = el('div', 'commands-row');
        line.append(...list.map(([word, text]) => {
          const item = el('span', 'command' + (betting ? ' bet' : ''));
          // подпись может быть с примерами команд: ['… ', { code: 'сил 3' }, …]
          const note = el('small', '');
          for (const part of [].concat(text)) note.append(typeof part === 'string' ? part : el('kbd', '', part.code));
          item.append(el('code', '', word), note);
          return item;
        }));
        return line;
      }));
      node.replaceChildren(title, box);
    });
  }

  // в списке — только активные: кто на скамье (отдых и афк), не показан, но в числе гладиаторов учтён.
  // На дуэли оба бойца закреплены сверху, под чертой; прокручивается только остальной список
  _roster(game) {
    const battle = game.state === 'battle';
    const all = Array.from(game.members.values());
    const pinned = battle && game.duel ? game.duel.left.concat(game.duel.right) : [];
    const list = all.filter((g) => !pinned.includes(g) && (g.fate || g.place !== 'rest'));
    const fateOrder = { fight: 0, down: 1, dead: 2 };
    list.sort((a, b) => (battle ? (fateOrder[a.fate] ?? 3) - (fateOrder[b.fate] ?? 3) : 0)
      || b.level - a.level || b.xp - a.xp || a.name.localeCompare(b.name));
    const bets = game.duel ? game.duel.bets : null;
    const sign = (g) => [g.login, g.color, g.team, g.paragon, g.level, g.points, g.coins,
      battle ? g.fate : g.place, g.walking && !battle].join(':');
    // не влезают в один столбец — два (как в Чатобороне); не влезут и в два — список прокручивается, как раньше
    const box = $('roster-box'), rows = Math.max(1, Math.floor((box.clientHeight || 300) / ROSTER_ROW));
    const two = list.length > rows;
    const key = all.length + '#' + two + '#' + (bets ? Array.from(bets).join(',') : '') + pinned.map(sign).join('|') + '#'
      + list.map(sign).join('|');
    const row = (g) => {
      const li = el('li', g.fate === 'dead' && battle ? 'gone' : '');
      const lvl = el('span', 'lvl', String(g.level));
      const where = battle && g.fate ? g.fate : g.place;
      const gold = el('span', 'gold');
      // свободные очки характеристик — перед монетой, только если есть
      if (g.points > 0) gold.append(el('em', 'points', '+' + g.points));
      gold.append(el('i', 'coin'), String(g.coins));
      // в стенке на стенку во время боя ник — цвета команды
      const team = battle && g.team ? TEAMS.colors[g.team] : null;
      const name = team ? el('span', 'name', g.name) : nick('name', g.name, g.login);
      if (team) name.style.color = team;
      else if (!starOf(g.login)) name.style.color = g.color;
      const who = el('span', 'who');
      who.append(name);
      if (g.paragon) who.append(paragonTag(g.paragon));
      li.append(lvl, who, gold,
        el('span', 'where ' + where, battle && !g.fate ? (bets && bets.has(g.login) ? 'ставка ' + bets.get(g.login) : 'ждёт')
          : WHERE[where] || ''));
      return li;
    };
    this._set('roster', key, (node) => {
      const top = $('roster-top');
      top.replaceChildren(...pinned.map(row));
      top.hidden = !pinned.length;
      node.replaceChildren(...list.map(row));
      node.classList.toggle('two', two);
      $('count').textContent = all.length ? String(all.length) : '';
      $('empty').hidden = all.length > 0;
      this.rosterFit = null;
    });
  }

  // не влезли — список стоит наверху, плавно едет вниз, стоит внизу, гаснет и снова появляется сверху; и так по кругу
  _scrollRoster(dt) {
    const box = $('roster-box'), list = $('roster');
    if (!this.rosterFit) this.rosterFit = { over: Math.max(0, list.scrollHeight - box.clientHeight) };
    const over = this.rosterFit.over, s = this.rollState || (this.rollState = { y: 0, step: 'top', wait: ROLL.wait });
    let alpha = 1;
    if (over <= 0) {
      Object.assign(s, { y: 0, step: 'top', wait: ROLL.wait });
    } else if (s.step === 'down') {
      s.y = Math.min(over, s.y + ROLL.speed * dt);
      if (s.y >= over) Object.assign(s, { step: 'bottom', wait: ROLL.wait });
    } else if (s.step === 'jump') {
      // половину времени гаснет внизу, половину проявляется наверху
      s.wait -= dt;
      if (s.wait <= ROLL.fade / 2) s.y = 0;
      alpha = Math.abs(s.wait / (ROLL.fade / 2) - 1);
      if (s.wait <= 0) Object.assign(s, { step: 'top', wait: ROLL.wait });
    } else if ((s.wait -= dt) <= 0) {
      Object.assign(s, s.step === 'top' ? { step: 'down' } : { step: 'jump', wait: ROLL.fade });
    }
    const y = Math.round(Math.min(s.y, over)), shown = y + ':' + alpha.toFixed(2);
    if (shown !== this.rollShown) {
      this.rollShown = shown;
      list.style.transform = 'translateY(' + -y + 'px)';
      list.style.opacity = alpha < 1 ? alpha.toFixed(2) : '';
    }
  }

  // новые сверху. Строки не пересоздаём: новая въезжает, а старые плавно съезжают вниз (запоминаем, где строка была,
  // ставим на новое место и сдвигаем обратно — оттуда она и едет). Длинное сообщение переносится, а старое, что
  // не влезло целиком, гаснет
  _feed(game) {
    const lines = game.lines;
    const key = lines.map((l) => l.id).join(',') + '|' + this.settings?.webcam;
    this._set('feed', key, (node) => {
      const nodes = this.feedNodes, was = new Map(), first = nodes.size === 0;
      for (const [id, li] of nodes) was.set(id, li.offsetTop);
      const ids = new Set(lines.map((l) => l.id));
      for (const [id, li] of nodes) {
        if (ids.has(id)) continue;
        li.remove();
        nodes.delete(id);
      }
      for (const line of lines) {
        if (nodes.has(line.id)) continue;
        const li = el('li', line.kind + (first ? '' : ' new'), line.text);
        li.addEventListener('animationend', () => li.classList.remove('new'), { once: true });
        nodes.set(line.id, li);
        node.prepend(li);
      }
      const room = node.clientHeight;
      let full = false;
      for (const li of node.children) {
        full = full || li.offsetTop - node.offsetTop + li.offsetHeight > room;
        li.classList.toggle('out', full);
      }
      for (const [id, li] of nodes) {
        const shift = was.has(id) ? was.get(id) - li.offsetTop : 0;
        if (!shift) continue;
        li.style.transition = 'none';
        li.style.transform = 'translateY(' + shift + 'px)';
        void li.offsetWidth;
        li.style.transition = '';
        li.style.transform = '';
      }
    });
  }

  // карточку не пересоздаём, а обновляем изнутри: иначе анимация появления мигает
  _cards(game) {
    const cards = game.cards.map((c) => game.members.get(c.login)).filter(Boolean);
    const node = $('cards');
    this.cardNodes = this.cardNodes || new Map();
    for (const [login, box] of this.cardNodes) {
      if (cards.some((g) => g.login === login)) continue;
      box.remove();
      this.cardNodes.delete(login);
    }
    for (const g of cards) {
      let box = this.cardNodes.get(g.login);
      const key = [g.paragon, g.level, Math.floor(g.xp), Math.round(g.hp), g.coins, g.str, g.agi, g.vit, g.points,
        JSON.stringify(g.weapon), JSON.stringify(g.gear), g.shield, g.nets, g.amulet, g.ring, g.fights].join(':');
      if (!box) {
        box = el('div', 'profile');
        box.dataset.key = '';
        this.cardNodes.set(g.login, box);
      }
      if (box.parentNode !== node) node.append(box);
      if (box.dataset.key === key) continue;
      box.dataset.key = key;
      box.style.setProperty('--c', g.color);
      box.replaceChildren(...this._profile(g));
    }
  }

  // карточка: сверху имя и уровень; ниже кукла со снаряжением, характеристики столбиком, здоровье, урон и мелкие цифры
  // дуэль началась (ставки кончились) — профили бойцов в верхних углах поля (левый — слева, правый — справа),
  // чтобы не закрывали бегающих бойцов; держатся до конца боя
  _duelCards(game) {
    const d = game.state === 'battle' && game.duel && !game.duel.betting && game.duel.left.length === 1 ? game.duel : null;
    const box = $('duel-cards');
    const sign = (g) => [g.login, g.color, g.level, g.paragon, g.coins, g.points, g.str, g.agi, g.vit, g.fights, g.shield, g.nets, g.amulet, g.ring,
      JSON.stringify(g.weapon), JSON.stringify(g.gear)].join(':');
    const key = d ? sign(d.left[0]) + '|' + sign(d.right[0]) : '';
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.replaceChildren();
    if (!d) return;
    for (const [g, side] of [[d.left[0], 'left'], [d.right[0], 'right']]) {
      const card = el('div', 'profile duel ' + side);
      card.style.setProperty('--c', g.color);
      card.append(...this._profile(g));
      box.append(card);
    }
  }

  _profile(g) {
    const top = el('div', 'top');
    const lv = el('span', 'lv');
    if (g.paragon) lv.append(paragonTag(g.paragon), ' ');
    lv.append(g.level + ' ур.');
    top.append(nick('who', g.name, g.login), lv);
    const hpMax = maxHp(g);
    const chip = (icon, value, title, extra = '') => {
      const node = el('span', 'chip' + extra);
      node.title = title;
      node.append(icon, el('b', '', value));
      return node;
    };
    // кукла: шлем, броня, поножи, сапоги сверху вниз; правая рука слева от брони, левая справа, амулет над правой,
    // кольцо над левой
    const doll = el('div', 'doll');
    const slot = (area, label, name, color, extra = '') => {
      const cell = el('span', 'icon' + (color ? '' : ' empty') + extra);
      cell.title = label;
      cell.style.gridArea = area;
      cell.style.setProperty('--c', color || '#5b5468');
      cell.innerHTML = ICONS[name];
      doll.append(cell);
    };
    const w = g.weapon, wName = w ? (w.type === 'sword' ? 'weapon' : w.type) : 'fists', wColor = w && rarityOf(w.rarity).color;
    slot('amulet', 'Божественный амулет: спасёт от смерти', 'amulet', g.amulet ? outcomeOf('amulet').color : '');
    slot('ring', 'Божественное кольцо: спасёт оружие от поломки', 'ring', g.ring ? outcomeOf('ring').color : '');
    slot('right', w ? itemName(w) : 'Правая рука', wName, wColor);
    // заточка — под значком оружия, в пустой клетке куклы
    if (w && w.sharp) {
      const sharp = el('b', 'sharp', '+' + w.sharp);
      sharp.style.gridArea = '3 / 1';
      doll.append(sharp);
    }
    if (twoHanded(g)) slot('left', 'Левая рука: двуручное оружие', wName, wColor, ' twin');
    else {
      const left = g.shield ? 'shield' : g.nets > 0 ? 'net' : null;
      slot('left', 'Левая рука', left || 'shield', left ? outcomeOf(left).color : '');
    }
    for (const id of SLOT_IDS) {
      const item = g.gear && g.gear[id];
      slot(id, item ? itemText(item) : ARMOR_SLOTS[id].label, id === 'body' ? 'armor' : id, item && rarityOf(item.rarity).color);
      // легендарный и божественный доспех поднимает характеристику — её значок в углу клетки
      const bonus = itemStat(item);
      if (bonus) doll.lastChild.append(iconImg(statIcon(bonus.id), 'badge'));
    }
    // характеристики столбиком, под ними свободные очки; справа здоровье, урон, монеты, а мелко — крит, броня и бои
    // (очки и монеты — те же значки, что в списке гладиаторов)
    const stats = el('div', 'col stats');
    // с прибавкой от доспехов — итог, подсвечен
    stats.append(...STATS.map((stat) => {
      const total = statOf(g, stat.id), extra = total - (g[stat.id] || 0);
      return chip(iconImg(statIcon(stat.id), 'ico small'), String(total),
        stat.name + (extra ? ': ' + (g[stat.id] || 0) + ' + ' + extra + ' от доспехов' : ''), ' small' + (extra ? ' boost' : ''));
    }));
    if (g.points > 0) stats.append(el('em', 'points', '+' + g.points));
    const info = el('div', 'col info');
    const notes = el('div', 'small-line');
    notes.append('крит ' + Math.round(critOf(g) * 100) + '%', el('br'), 'броня ' + Math.round(armorOf(g) * 100) + '%', el('br'),
      'боёв: ' + g.fights);
    info.append(chip(iconImg('images/heart.png'), String(Math.round(hpMax)), 'Максимум здоровья'),
      chip(iconImg('images/might.png'), String(Math.round(damageOf(g))), 'Урон'),
      chip(el('i', 'coin'), String(g.coins), 'Монеты', ' gold'), notes);
    const body = el('div', 'body');
    body.append(doll, stats, info);
    return [top, body];
  }

  // --- гача ---

  _cell(result) {
    const cell = el('span', 'cell');
    let color, icon;
    if (result.item) {
      color = rarityOf(result.item.rarity).color;
      icon = result.item.kind === 'weapon' ? (result.item.type === 'sword' ? 'weapon' : result.item.type)
        : result.item.slot === 'body' ? 'armor' : result.item.slot;
    } else if (result.kind === 'shield' || result.kind === 'net' || result.kind === 'amulet' || result.kind === 'ring') {
      color = outcomeOf(result.kind).color;
      icon = result.kind;
    } else {
      color = outcomeOf(result.kind).color;
      icon = result.coins ? 'coins' : 'void';
    }
    cell.style.setProperty('--c', color);
    cell.innerHTML = ICONS[icon];
    return cell;
  }

  // в кузне — серые значки видов оружия: какое выкуется
  _forgeCell(type) {
    const cell = el('span', 'cell');
    cell.style.setProperty('--c', PLAIN.color);
    cell.innerHTML = ICONS[type === 'sword' ? 'weapon' : type];
    return cell;
  }

  // барабан: на месте остановки — то, что выпало, вокруг — случайное из того же (гача — для этого же гладиатора)
  _reel(id, now, cell, filler, width) {
    // окно должно быть видно до запуска: у скрытого элемента CSS-анимация не идёт
    $(id).hidden = false;
    const strip = $(id + '-strip');
    const cells = [];
    for (let i = 0; i < REEL.cells; i++) cells.push(i === REEL.stop ? cell : filler());
    strip.replaceChildren(...cells);
    strip.style.transition = 'none';
    strip.style.transform = 'translateX(0)';
    void strip.offsetWidth;
    const target = width / 2 - (REEL.stop * REEL.size + REEL.cell / 2);
    strip.style.transition = 'transform ' + now.spin.toFixed(2) + 's cubic-bezier(.12,.75,.2,1)';
    strip.style.transform = 'translateX(' + target.toFixed(1) + 'px)';
  }

  _fortune(game) {
    this._forge(game);
    const now = game.spinNow, box = $('fortune');
    box.hidden = !now;
    if (!now) return;
    if (this.reelId !== now.id) {
      const g = game.members.get(now.login), width = placeBox(box, 2);
      this._reel('fortune', now, this._cell(now.result), () => this._cell(spin(Math.random, g) || now.result), width);
      this.reelId = now.id;
    }
    const g = game.members.get(now.login);
    const who = nick('', g ? g.name : now.login, now.login);
    if (g && !starOf(g.login)) who.style.color = g.color;
    $('fortune-who').replaceChildren(who);
    const prize = $('fortune-prize');
    const key = now.id + ':' + now.done;
    if (prize.dataset.key !== key) {
      prize.dataset.key = key;
      prize.replaceChildren();
      prize.style.color = '';
      const r = now.result;
      if (now.done && r.item && r.item.kind === 'weapon') {
        // выпала редкость для своего оружия
        prize.style.color = rarityOf(r.item.rarity).color;
        prize.append(rarityOf(r.item.rarity).name + ' оружию', el('small', '', r.equipped ? 'редкость выше'
          : r.locked ? 'божественное не меняется' : 'не выше своей'));
      } else if (now.done && r.item) {
        prize.style.color = rarityOf(r.item.rarity).color;
        prize.append(itemText(r.item), el('small', '', r.equipped ? 'надевает'
          : r.locked ? 'божественная не меняется' : 'не лучше своего'));
      } else if (now.done && r.kind === 'amulet') {
        prize.style.color = outcomeOf(r.kind).color;
        prize.append(outcomeOf(r.kind).name, el('small', '', 'один раз спасёт от смерти'));
      } else if (now.done && r.kind === 'ring') {
        prize.style.color = outcomeOf(r.kind).color;
        prize.append(outcomeOf(r.kind).name, el('small', '', 'один раз спасёт оружие от поломки'));
      } else if (now.done && (r.kind === 'shield' || r.kind === 'net')) {
        prize.style.color = outcomeOf(r.kind).color;
        prize.append(outcomeOf(r.kind).name, el('small', '', r.equipped ? 'берёт' : 'рука занята'));
      } else if (now.done && r.coins) {
        prize.style.color = outcomeOf(r.kind).color;
        prize.append('+' + r.coins + ' монет', el('small', '', outcomeOf(r.kind).name));
      } else if (now.done) {
        prize.append('Ничего');
      }
    }
    const waiting = game.spins.length;
    $('fortune-queue').textContent = waiting ? 'ещё ' + waiting : '';
  }

  // вызов на бой насмерть: кто кого вызвал, сколько секунд на ответ и как ответить
  _challengeBox(game) {
    const c = game.challenge, box = $('challenge');
    box.hidden = !c;
    if (!c) return;
    const from = game.members.get(c.from), to = game.members.get(c.to);
    const left = Math.max(0, Math.ceil(c.until - game.clock));
    const key = c.from + ':' + c.to + ':' + left;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    const who = (g, login) => {
      const n = nick('', g ? g.name : login, login, 'b');
      if (g && !starOf(g.login)) n.style.color = g.color;
      return n;
    };
    const title = el('div', 'title');
    title.append(who(from, c.from), ' вызывает ', who(to, c.to), ' на ', el('b', '', 'смертный бой'));
    const ask = el('div', 'ask');
    ask.append('Принять?', el('code', '', 'да'), el('code', 'no', 'нет'), el('span', '', left + ' с'));
    box.replaceChildren(title, ask);
  }

  // кузня: выковать первое оружие или перековать — барабан серых видов оружия; заточка — шанс и чем кончилось
  _forge(game) {
    const now = game.forgeNow, box = $('forge');
    box.hidden = !now;
    if (!now) return;
    const r = now.result, sharpen = now.kind === 'sharpen';
    if (this.forgeId !== now.id) {
      // заточка — над точилом, первое оружие и перековка — над горном
      const width = placeBox(box, sharpen ? 3 : 4);
      $('forge-reel').hidden = sharpen;
      if (!sharpen) this._reel('forge', now, this._forgeCell(r.type), () => { const types = forgeTypes(now.login); return this._forgeCell(types[Math.floor(Math.random() * types.length)]); }, width);
      this.forgeId = now.id;
    }
    const g = game.members.get(now.login);
    const who = nick('', g ? g.name : now.login, now.login);
    if (g && !starOf(g.login)) who.style.color = g.color;
    $('forge-who').replaceChildren(who);
    const odds = $('forge-odds');
    if (sharpen) {
      odds.replaceChildren('+' + r.from + ' → +' + (r.from + 1), el('small', '', 'шанс ' + Math.round(r.chance * 100) + '%'));
    } else {
      odds.replaceChildren();
    }
    const prize = $('forge-prize');
    const key = now.id + ':' + now.done;
    if (prize.dataset.key !== key) {
      prize.dataset.key = key;
      prize.replaceChildren();
      prize.style.color = '';
      if (now.done && sharpen) {
        prize.style.color = r.ok ? '#86efac' : r.ringSaved ? outcomeOf('ring').color : r.broke ? '#fb923c' : '';
        prize.append(r.ok ? 'Вышло: +' + r.to + '!' : r.ringSaved ? 'Кольцо спасло!' : r.broke ? 'Сломалось!' : 'Не вышло',
          el('small', '', r.ok ? 'урон ×' + (1 + SHARPEN.step * r.to).toFixed(1) : r.ringSaved ? 'оружие цело, кольцо рассыпалось'
            : r.broke ? 'гача — снова в кузне' : 'оружие цело'));
      } else if (now.done) {
        const item = { kind: 'weapon', type: r.type, rarity: r.rarity };
        prize.style.color = rarityOf(r.rarity).color;
        prize.append(itemName(item), el('small', '', r.offhandLost ? 'левая рука пустеет'
          : now.kind === 'reroll' ? 'заточка с нуля' : 'в руки'));
      }
    }
    const waiting = game.forging.length;
    $('forge-queue').textContent = waiting ? 'ещё ' + waiting : '';
  }

  _results(game) {
    const r = game.state === 'results' ? game.results : null;
    this._set('results', r ? 'on' + game.eventId : 'off', (node) => {
      node.hidden = !r;
      if (!r) return;
      const champ = r.rows.find((row) => row.login === r.champion);
      $('champion').replaceChildren();
      const duelView = r.mode === 'duel' || r.mode === 'deathmatch';
      const won = new Set(r.winners || [r.champion]), many = won.size > 1;
      $('res-alive-title').textContent = duelView ? (many ? 'Победители' : 'Победитель') : 'Выстояли';
      $('res-beaten-title').textContent = r.mode === 'deathmatch' ? 'Погиб' : duelView ? (many ? 'Проигравшие' : 'Проигравший')
        : 'Пали, но живы';
      $('res-dead-title').textContent = duelView ? 'Угадали ставку' : 'Погибли';
      if (duelView) {
        const names = [];
        r.rows.filter((row) => won.has(row.login)).forEach((row, i, list) => {
          if (i) names.push(i === list.length - 1 ? ' и ' : ', ');
          names.push(nick('', row.name, row.login, 'b'));
        });
        $('champion').append(r.mode === 'deathmatch' ? 'Бой насмерть выиграл ' : many ? 'Дуэль выиграли ' : 'Дуэль выиграл ', ...names,
          ' · ставки ' + r.bets[0] + ' : ' + r.bets[1]);
      } else if (r.mode === 'pit') {
        $('champion').textContent = r.lionsDown === r.lions ? 'Львы повержены! Выжившие получают щедрую награду'
          : r.rows.some((row) => row.fate === 'fight') ? 'Время вышло — львы уходят в клетки' : 'Львы победили';
      } else if (r.mode === 'teams') {
        if (r.winTeam) {
          const team = el('b', '', r.winTeam === 'red' ? 'красные' : 'синие');
          team.style.color = TEAMS.colors[r.winTeam];
          $('champion').append('Стенку взяли ', team, '!');
        } else {
          $('champion').textContent = 'Стенка на стенку — ничья';
        }
      } else if (r.mode === 'paragon' && r.ascended) {
        const up = r.ascended;
        $('champion').append(up.stood ? '' : up.died ? 'Гладиаторы убили ' : 'Гладиаторы одолели ',
          nick('', up.name, up.login, 'b'), up.stood ? ' выстоял против всех и получает ' : ' — он всё равно получает ',
          paragonTag(up.paragon), ' ' + paragonName(up.paragon) + (up.died ? '' : ' и начинает заново')
          + (up.amulet ? ' с божественным амулетом' : ''));
      } else if (champ) {
        $('champion').append('Чемпион арены — ', nick('', champ.name, champ.login, 'b'));
      } else {
        $('champion').textContent = 'Время вышло — чемпиона нет';
      }
      const fill = (id, rows, describe) => {
        const items = rows.slice(0, 11).map((row) => {
          const li = el('li');
          const team = r.mode === 'teams' && row.team ? TEAMS.colors[row.team] : null;
          const name = team ? el('b', '', row.name) : nick('', row.name, row.login, 'b');
          if (team) name.style.color = team;
          else if (!starOf(row.login)) name.style.color = row.color;
          li.append(name, describe(row));
          return li;
        });
        if (rows.length > 11) items.push(el('li', 'none', '…и ещё ' + (rows.length - 11)));
        if (!rows.length) items.push(el('li', 'none', 'никого'));
        $(id).replaceChildren(...items);
      };
      const reward = (row) => {
        if (row.paragon) {
          const span = el('span', '', 'получает ');
          span.append(paragonTag(row.paragon), ' ' + paragonName(row.paragon));
          return span;
        }
        const span = el('span', '', '+' + row.xp + ' опыта · +' + row.coins + ' монет'
          + (row.kos ? ' · нокаутов ' + row.kos : '') + (row.slain ? ' · убийств ' + row.slain : '')
          + (row.flames ? ' · погасил огонёк' : '') + (row.saved ? ' · спас амулет' : ''));
        if (row.ups) span.append(' · ', el('span', 'up', row.level + ' ур.!'));
        return span;
      };
      fill('res-alive', duelView ? r.rows.filter((row) => won.has(row.login)) : r.rows.filter((row) => row.fate === 'fight'), reward);
      fill('res-beaten', duelView ? r.rows.filter((row) => !won.has(row.login)) : r.rows.filter((row) => row.fate === 'down'),
        reward);
      if (duelView) fill('res-dead', r.bettors, (row) => el('span', '', '+' + row.coins + ' монет'));
      else fill('res-dead', r.rows.filter((row) => row.fate === 'dead'),
        (row) => el('span', '', (row.by ? 'от руки ' + row.by : 'на арене') + ' · ' + row.level + ' ур.'));
    });
    if (r) $('res-next').textContent = 'Возвращение в лудус через ' + Math.max(0, Math.ceil(game.timer)) + ' с';
  }
}

export { PLACES };
