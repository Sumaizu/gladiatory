import { AFK_ROUNDS, paragonBoost, paragonFlag, paragonStart, CRIT_KILL, DEATHMATCH, EVENTS, FLAME, SKULL, TEAMS, BLEED, HIT_REWARD, KILL_REWARD, PARAGON, pitStrength, powerOf, ratingOf, BEATEN_HP, LEVEL_MAX, MOVE_SPEED, POINTS_PER_LEVEL, REACH, BODY, REWARD, START_COINS,
  START_POINTS, STATS, TRAIN_XP, SLOT_IDS, PIT, DUEL, emptyGear, GROUND, NET, SHIELD, SPEAR, armorOf, netUp, offhandFree,
  reachOf, shieldUp, twoHanded, typeOf, attackEvery, critOf, critHitOf, crowdBonus, runOf, damageOf, deathChance, dodgeOf, maxHp, xpNeed,
  SHARPEN, SPREAD, WEAPON_TYPES } from './balance.js';
import { ARENA, ARENA_WALL, DUMMIES, ENTRANCE, PLACES, POST_SPOTS, WARM_SPOTS, arenaEdge, clampToArena, pointIn } from './places.js';
import { DIVINE, PLAIN, PRICE, QUEUE_CAP, REFORGE, rushOf, SHOW_TIME, SPIN_TIME, cleanItem, forgeSpin, itemName, rankOf, sharpChance,
  spin, TYPES } from './gacha.js';
import { OWN_SKINS } from './art.js';

// у какого личного скина какое оружие особое (одноручный и двуручный меч качка; двуручная катана и яри самурая; световые мечи тёмного лорда).
// Кузня и перековка дают им только эти виды — другое оружие можно лишь подобрать в бою
export const SKIN_WEAPONS = { jock: ['sword', 'greatsword'], samurai: ['greatsword', 'spear'], darklord: ['sword', 'greatsword', 'rapier'],
  gachi: ['hammer'], onna: ['greatsword'] };
// у онна-муся двуручный меч — одноручная катана: все свойства двуручного, другой только вид и анимации (draw.js)
// победная музыка личного скина и её длина (с): играет, когда он остался на арене один с огоньком (раз на огонёк) или
// выстоял против всех в бою за парагон; пока играет, бой не кончается — победитель ликует, итоги после
// имена стороны дуэли: «A», «A и B», «A, B и C»
export const sideName = (list) => (list.length > 1 ? list.slice(0, -1).map((g) => g.name).join(', ') + ' и '
  + list[list.length - 1].name : list.length ? list[0].name : '');

export const ANTHEMS = { gachi: 10.3, samurai: 13.7, turtle: 10.4, jock: 8.6, darklord: 9.3 };
export const forgeTypes = (login) => SKIN_WEAPONS[OWN_SKINS[login]] || TYPES;

// команды стримера и модераторов — одним словом (12.12, просьба автора); старые «!гладиаторы-…» тоже понимаем
export const DEVELOPER = 'sumaizu';
export const HELPER = 'seruka';
export const COMMANDS = new Map([
  ['!пауза', 'pause'],
  ['!дальше', 'next'],
  ['!сброс', 'reset'],
  ['!гладиаторы-пауза', 'pause'],
  ['!гладиаторы-дальше', 'next'],
  ['!гладиаторы-сброс', 'reset'],
]);
export const BOTS = [
  'nightbot', 'streamelements', 'streamlabs', 'moobot', 'fossabot', 'wizebot', 'jeetbot', 'soundalerts', 'sery_bot',
  'kofistreambot', 'tangiabot', 'botisimo', 'lumiastream', 'streamstickers', 'creatisbot', 'own3d', 'dixperbro',
  'pokemoncommunitygame', 'songlistbot', 'pretzelrocks', 'restreambot', 'commanderroot', 'frostytoolsdotcom',
];
export const CARD_WORDS = new Set(['профиль', 'проф']);
export const CHALLENGE_WORD = 'вызов';
export const YES_WORDS = new Set(['да', 'принять', 'принимаю']);
export const NO_WORDS = new Set(['нет', 'отказ']);
// парагон выстоял против всех — столько секунд триумфа на арене до итогов
const TRIUMPH_TIME = 5;
export const GACHA_WORDS = new Set(['гача', 'крутить']);
export const SHARPEN_WORDS = new Set(['улучшить', 'заточить', 'заточка', 'улучшение']);
export const REFORGE_WORDS = new Set(['реролл', 'перековать', 'перековка', 'перековку']);
export const MIN_FIGHTERS = 2;
export const RESULTS_TIME = 10;
export const END_DELAY = 2.5;
export const CARD_TIME = 8;
export const CARDS_MAX = 3;
export const FEED_MAX = 12;
export const FALLEN_MAX = 30;
export const TICK = 0.05;
export const NAME_MAX = 16;
export const PALETTE = ['#e0524a', '#4f8fe8', '#3fb877', '#e8a23a', '#a46be0', '#2fb5c4', '#e66aa7', '#9cb83a',
  '#d9783a', '#6a7be8'];

const SAVE_EVERY = 15;
const STEP_MAX = 1;
const EVENTS_MAX = 400;
const STROLL = 1.4;
const CROWDING = 160;
const DUEL_TIME = 6;
// бегство: от крита — с шансом, от ран — когда здоровья меньше четверти; потом передышка без бегства
const FLEE = { critChance: 0.75, critTime: [2, 1.5], low: 0.25, lowTime: [3, 2], rest: 5, speed: 1.2, sense: 170,
  ignored: 220 };
const RETARGET = [3.5, 3.5];
const REVENGE = 0.35;
const GACHA_CLOSE = 5;
// если до лудильни или кузни не дойти (застрял, увели), крутка всё равно начнётся через столько секунд
const TEMPLE_WAIT = 6;
// места, где крутят: гача у статуи Фортуны, кузня (первое оружие и перековка) и точильный камень
const STATIONS = new Set(['temple', 'forge', 'sharpen']);
const stationOf = (s) => (s.kind === 'weapon' || s.kind === 'reroll' ? 'forge' : s.kind === 'sharpen' ? 'sharpen' : 'temple');
const priceOf = (s) => (s.kind === 'reroll' ? REFORGE.price : s.kind === 'sharpen' ? SHARPEN.price : PRICE);
// заточка до этой ступени и выше попадает в хронику
const SHARP_LINE = 7;
// враг выше уровнем притягивает: за каждый уровень разницы цель «ближе» на per пикселей, не больше cap уровней
const LEVEL_PULL = { per: 70, cap: 4 };
const PICK_SOFT = 50;
// на тренировке: у каждого столба два места; столько гладиаторов вместо столба идут размяться на свободный песок
const WARMUP = 0.25;
export const DRILLS = ['run', 'jump', 'squat', 'jacks'];
// с кровотечением двигается медленнее
const pace = (g) => (g.bleedT > 0 ? 1 - BLEED.slow : 1);
const CIRCLE = 0.3;
export { AFK_ROUNDS };
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const INVISIBLE = /[​‌‍⁠﻿­͏⠀\u{E0000}]/gu;
const IGNORED = new Set(BOTS);
const SAVED = ['name', 'color', 'level', 'xp', 'coins', 'str', 'agi', 'vit', 'points', 'weapon', 'gear', 'shield',
  'nets', 'amulet', 'ring', 'hp',
  'fights', 'wins', 'kos', 'kills', 'paragon', 'born', 'streak', 'skull', 'anthem'];
const COUNTS = ['level', 'xp', 'coins', 'str', 'agi', 'vit', 'points', 'nets', 'fights', 'wins', 'kos',
  'kills', 'paragon', 'streak', 'skull'];

const PLACE_BY_WORD = new Map();
for (const [id, place] of Object.entries(PLACES)) for (const word of place.words) PLACE_BY_WORD.set(word, id);
const STAT_BY_WORD = new Map();
for (const stat of STATS) for (const word of stat.words) STAT_BY_WORD.set(word, stat.id);

function hashColor(login) {
  let h = 0;
  for (const ch of login) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

// ник того же цвета, что в твиче; слишком тёмный осветляем, не меняя оттенка (как в Чатобороне)
export function readableColor(color, login) {
  if (!COLOR_RE.test(color || '')) return hashColor(login);
  const n = parseInt(color.slice(1), 16);
  let rgb = [n >> 16, (n >> 8) & 255, n & 255];
  const light = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  if (light < 0.45) {
    const lift = (0.45 - light) / (1 - light);
    rgb = rgb.map((c) => Math.round(c + (255 - c) * lift));
  }
  return '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('');
}

export function newGladiator(login, name, color, now, paragon = 0) {
  const bonus = paragonStart(paragon);
  return { login, name, color, level: 1, xp: 0, coins: START_COINS + bonus.coins, str: 0, agi: 0, vit: 0,
    points: START_POINTS + bonus.points, weapon: null, gear: emptyGear(), shield: false, nets: 0, sand: 0, amulet: false, ring: false,
    paragon, hp: 1, fights: 0, wins: 0, kos: 0, kills: 0, born: now, streak: 0, skull: 0 };
}

export class Roster {
  constructor(storage = null, key = 'gladiatory.roster') {
    this.storage = storage;
    this.key = key;
    this.data = new Map();
    this.fallen = [];
    // парагон остаётся за логином и после смерти
    this.paragons = new Map();
    if (!storage) return;
    try {
      const saved = JSON.parse(storage.getItem(key) || '{}');
      for (const [login, entry] of Object.entries(saved.alive || {})) {
        if (!entry || typeof entry !== 'object') continue;
        const g = newGladiator(login, String(entry.name || login), readableColor(entry.color, login),
          Number(entry.born) || 0);
        for (const field of COUNTS) {
          if (Number.isFinite(Number(entry[field]))) g[field] = Math.max(0, Math.trunc(Number(entry[field])));
        }
        g.level = Math.max(1, Math.min(LEVEL_MAX, g.level));
        g.weapon = cleanItem(entry.weapon, 'weapon');
        // особый вид — только у оружия хозяина скина (раньше подобранный в бою меч мог остаться помеченным)
        if (g.weapon && g.weapon.skin && (OWN_SKINS[login] !== g.weapon.skin
          || !(SKIN_WEAPONS[g.weapon.skin] || []).includes(g.weapon.type))) delete g.weapon.skin;
        g.gear = emptyGear();
        for (const slot of SLOT_IDS) g.gear[slot] = cleanItem(entry.gear && entry.gear[slot], 'armor');
        // старые сохранения: один доспех — в слот «тело»
        if (!entry.gear && entry.armor) g.gear.body = cleanItem(Object.assign({}, entry.armor, { slot: 'body' }), 'armor');
        for (const slot of SLOT_IDS) if (g.gear[slot]) g.gear[slot].slot = slot;
        g.shield = entry.shield === true;
        g.anthem = entry.anthem === true;
        g.amulet = entry.amulet === true;
        g.ring = entry.ring === true;
        g.nets = Math.min(NET.max, g.nets || 0);
        // мешка с песком больше нет
        g.sand = 0;
        g.hp = Number.isFinite(Number(entry.hp)) ? Math.max(0.01, Math.min(1, Number(entry.hp))) : 1;
        this.data.set(login, g);
      }
      for (const [login, n] of Object.entries(saved.paragons || {})) {
        if (Number(n) > 0) this.paragons.set(login, Math.trunc(Number(n)));
      }
      this.fallen = (Array.isArray(saved.fallen) ? saved.fallen : []).filter((f) => f && f.name).slice(0, FALLEN_MAX)
        .map((f) => ({ name: String(f.name), level: Math.max(1, Math.trunc(Number(f.level)) || 1),
          fights: Math.max(0, Math.trunc(Number(f.fights)) || 0), kills: Math.max(0, Math.trunc(Number(f.kills)) || 0),
          by: String(f.by || ''), at: Number(f.at) || 0 }));
    } catch (error) {
      this.data = new Map();
      this.fallen = [];
      this.paragons = new Map();
    }
  }

  get size() {
    return this.data.size;
  }

  get(login) {
    return this.data.get(login) || null;
  }

  // в хранилище здоровье лежит долей от максимума, чтобы не зависеть от формул.
  // Во время боя в руках может быть чужое или подобранное — сохраняем своё (home)
  put(g) {
    const entry = {}, own = g.home ? Object.assign({}, g, g.home) : g;
    for (const field of SAVED) entry[field] = own[field] && typeof own[field] === 'object' ? JSON.parse(JSON.stringify(own[field])) : own[field];
    entry.hp = Math.max(0.01, Math.min(1, g.hp / maxHp(g)));
    entry.hp = Math.round(entry.hp * 1000) / 1000;
    this.data.set(g.login, entry);
    if (g.paragon > 0) this.paragons.set(g.login, g.paragon);
  }

  bury(g, by, at) {
    this.data.delete(g.login);
    this.fallen.unshift({ name: g.name, level: g.level, fights: g.fights, kills: g.kills, by: by || '', at });
    this.fallen.length = Math.min(this.fallen.length, FALLEN_MAX);
  }

  reset() {
    this.data = new Map();
    this.fallen = [];
    this.paragons = new Map();
    this.save();
  }

  save() {
    if (!this.storage) return;
    try {
      const alive = {};
      for (const [login, entry] of this.data) alive[login] = entry;
      this.storage.setItem(this.key, JSON.stringify({ alive, fallen: this.fallen,
        paragons: Object.fromEntries(this.paragons) }));
    } catch (error) {
      return;
    }
  }
}

export class Game {
  constructor(settings, roster = new Roster(), { random = Math.random, now = () => Date.now() / 1000 } = {}) {
    this.settings = settings;
    this.roster = roster;
    this.random = random;
    this.now = now;
    this.state = 'stopped';
    this.paused = false;
    this.timer = 0;
    this.clock = 0;
    this.members = new Map();
    this.fighters = [];
    this.results = null;
    this.notice = '';
    this.events = [];
    this.listeners = [];
    this.eventId = 0;
    this.lines = [];
    this.lineId = 0;
    this.cards = [];
    this.endIn = null;
    this._carry = 0;
    this.spins = [];
    this.spinNow = null;
    this.forging = [];
    this.forgeNow = null;
    // вызов на бой насмерть: ждёт ответа (challenge) или уже принят и будет следующим боем (deathmatch)
    this.challenge = null;
    this.deathmatch = null;
    this.happen = null;
    this.projectiles = [];
    this.ground = [];
    this.duel = null;
    this.roundStarts = [];
    this._saveIn = SAVE_EVERY;
  }

  configure(settings) {
    this.settings = settings;
    if (this.state === 'ludus') this.timer = Math.min(this.timer, settings.ludus);
    if (this.state === 'battle') this.timer = Math.min(this.timer, settings.battle);
  }

  // --- фазы ---

  // раунд — это лудус и бой после него; помним начало прошлого, чтобы отличать активных от афк
  open() {
    if (this.state === 'stopped') this.roundStarts = [];
    this.roundStarts.push(this.clock);
    if (this.roundStarts.length > AFK_ROUNDS) this.roundStarts.shift();
    this.state = 'ludus';
    this.paused = false;
    this.timer = this.settings.ludus;
    // режим следующего боя известен заранее — его пишут сверху лудуса; дорос до парагона — его испытание первым делом
    this.rolledMode = this.forceMode || this._rollMode();
    this.nextBoss = null;
    this.nextEarly = false;
    for (const g of this.members.values()) if (g.skull > 0) g.skull--;
    this._planNext();
    this.fighters = [];
    this.endIn = null;
    this.notice = '';
    this._emit('phase', { state: 'ludus' });
  }

  stop() {
    // недокрученную гачу и кузню возвращаем монетами (в очереди деньги ещё не сняты)
    for (const now of [this.spinNow, this.forgeNow]) {
      const g = now && !now.done && this.members.get(now.login);
      if (g) g.coins += now.paid;
    }
    this._saveAll();
    this.state = 'stopped';
    this.paused = false;
    this.members.clear();
    this.fighters = [];
    this.results = null;
    this.cards = [];
    this.lines = [];
    this.endIn = null;
    this.spins = [];
    this.spinNow = null;
    this.forging = [];
    this.forgeNow = null;
  }

  setPaused(paused) {
    if (this.state === 'stopped' || this.paused === paused) return false;
    this.paused = paused;
    return true;
  }

  pause() {
    this.setPaused(!this.paused);
    return this.paused;
  }

  next() {
    if (this.state === 'ludus') this._startBattle();
    else if (this.state === 'battle' && this.duel && this.duel.betting) this._duelFight();
    else if (this.state === 'battle') this._endBattle();
    else if (this.state === 'results') this.open();
  }

  resetAll() {
    this.roster.reset();
    this.members.clear();
    this.challenge = null;
    this.deathmatch = null;
    this.spins = [];
    this.spinNow = null;
    this.forging = [];
    this.forgeNow = null;
    this.fighters = [];
    this.cards = [];
    this.results = null;
    this.lines = [];
    this._line('Все гладиаторы стёрты', 'info');
    if (this.state !== 'stopped') this.open();
  }

  // не на арене: ждут следующего боя в лудусе, а со скамьи просто смотрят
  get waiting() {
    if (this.state !== 'battle') return 0;
    let n = 0;
    for (const g of this.members.values()) if (!g.fate && g.place !== 'rest') n++;
    return n;
  }

  get watching() {
    if (this.state !== 'battle') return 0;
    let n = 0;
    for (const g of this.members.values()) if (!g.fate && g.place === 'rest') n++;
    return n;
  }

  // --- чат ---

  feed(name, text, meta = {}) {
    if (this.state === 'stopped') return;
    name = String(name || '').replace(INVISIBLE, '').trim();
    const login = String(meta.login || name).toLowerCase();
    if (!login || this._ignored(login)) return;
    text = String(text || '').replace(INVISIBLE, '').trim().toLowerCase().replace(/ё/g, 'е');
    const words = text.split(/\s+/).filter(Boolean);
    const first = words[0] || '';
    if (COMMANDS.has(first)) {
      if (this._allowed(COMMANDS.get(first), meta.mod, login)) this._modCommand(COMMANDS.get(first));
      return;
    }
    // стример (и Sumaizu на любом канале) смотрит чужую карточку: «@ник проф» — карточка того, кто сейчас в игре; сам стример от этого в игру
    // не входит
    if ((meta.streamer || login === DEVELOPER) && first.startsWith('@') && CARD_WORDS.has(words[1] || '')) {
      const target = this.members.get(first.slice(1));
      if (target) this._showCard(target);
      return;
    }
    let g = this.members.get(login);
    if (!g) g = this._join(login, name || login, meta.color);
    // сменил цвет в твиче — ник в игре меняется вместе с ним
    else if (COLOR_RE.test(meta.color || '')) g.color = readableColor(meta.color, login);
    g.saidAt = this.clock;
    // афк со скамьи (или уже уходящий в ворота) написал хоть что-то — снова в деле, на тренировку
    if ((g.afk || g.leaving) && !g.fate && g.place === 'rest') {
      g.leaving = false;
      this._arrive(g, 'train', true);
    }
    this._command(g, first, words[1] || '');
  }

  // разработчик игры (Sumaizu) управляет игрой на любом канале, даже без галочки; сброс — только у себя
  _ignored(login) {
    return IGNORED.has(login) || (login === HELPER && Boolean(this.settings.channel) && this.settings.channel !== DEVELOPER);
  }

  _allowed(action, mod, login) {
    if (login === DEVELOPER) return action !== 'reset' || this.settings.channel === DEVELOPER;
    return Boolean(mod && this.settings.chat_commands);
  }

  _modCommand(action) {
    if (action === 'pause') this.pause();
    else if (action === 'next' && !this.paused) this.next();
    else if (action === 'reset') this.resetAll();
  }

  _join(login, name, color) {
    const saved = this.roster.get(login);
    let g;
    if (saved) {
      g = Object.assign(newGladiator(login, saved.name, saved.color, saved.born), JSON.parse(JSON.stringify(saved)), { login });
      if (COLOR_RE.test(color || '')) g.color = readableColor(color, login);
      // вернулся в игру — раны прошлых боёв успели зажить
      g.hp = maxHp(g);
    } else {
      g = newGladiator(login, name.slice(0, NAME_MAX), readableColor(color, login), this.now(),
        this.roster.paragons.get(login) || 0);
      g.hp = maxHp(g);
      const fell = this.roster.fallen.find((f) => f.name.toLowerCase() === login);
      this._line(fell ? g.name + ' начинает заново' : 'Новый гладиатор: ' + g.name, 'join');
      this.roster.put(g);
      this.roster.save();
    }
    g.name = name.slice(0, NAME_MAX) || g.name;
    g.fate = null;
    this.members.set(login, g);
    // только что написал — значит, в деле: сразу на тренировку
    this._arrive(g, 'train');
    this._skinWeapon(g);
    this._emit('join', { login });
    return g;
  }

  // личный скин: оружие своего вида в руках хозяина становится особым (меч качка) — и остаётся таким у любого,
  // кто его подберёт. Перековка даёт новое оружие — уже обычное, если его взял не хозяин
  // Особым становится только своё оружие (из кузни, перековки, с которым пришёл), а не подобранное в бою: вещь одна и та
  // же, после боя она вернулась бы хозяину особой. Пометку чужого скина на своём оружии снимаем (так уже случилось)
  _skinWeapon(g) {
    const kind = OWN_SKINS[g.login], w = g.weapon;
    if (!w || (g.weaponOf || g.login) !== g.login || g.home && g.home.weapon !== w) return;
    if (w.skin && (w.skin !== kind || !(SKIN_WEAPONS[kind] || []).includes(w.type))) delete w.skin;
    if (kind && SKIN_WEAPONS[kind] && SKIN_WEAPONS[kind].includes(w.type)) w.skin = kind;
  }

  _command(g, word, arg) {
    if (!word) return;
    if (CARD_WORDS.has(word)) {
      this._showCard(g);
      return;
    }
    if (word === CHALLENGE_WORD) {
      this._challenge(g, arg);
      return;
    }
    if ((YES_WORDS.has(word) || NO_WORDS.has(word)) && this.challenge && this.challenge.to === g.login) {
      this._answer(g, YES_WORDS.has(word));
      return;
    }
    if ((word === '1' || word === '2') && this.duel && this.duel.betting) {
      this._bet(g, Number(word));
      return;
    }
    if (GACHA_WORDS.has(word)) {
      this._gacha(g, arg);
      return;
    }
    if (SHARPEN_WORDS.has(word)) {
      this._sharpen(g, arg);
      return;
    }
    if (REFORGE_WORDS.has(word)) {
      this._reforge(g);
      return;
    }
    if (this.state === 'battle' && g.fate) return;
    if (PLACE_BY_WORD.has(word)) this._goTo(g, PLACE_BY_WORD.get(word));
    else if (STAT_BY_WORD.has(word)) this._spend(g, STAT_BY_WORD.get(word), arg);
  }

  // «вызов @ник» в лудусе: вызванный отвечает «да» или «нет» за DEATHMATCH.answer секунд; молчит — отказ.
  // Принятый вызов — следующим боем: бой насмерть со ставками, как дуэль
  _challenge(g, arg) {
    if (this.state !== 'ludus' || this.challenge || this.deathmatch || g.fate) return;
    const name = String(arg || '').replace(/^@/, '').toLowerCase();
    if (!name) return;
    const target = this.members.get(name) || [...this.members.values()].find((m) => m.name.toLowerCase() === name);
    if (!target || target === g || target.fate) return;
    // бой насмерть — только с DEATHMATCH.level уровня, у обоих
    if (g.level < DEATHMATCH.level || target.level < DEATHMATCH.level) return;
    this.challenge = { from: g.login, to: target.login, until: this.clock + DEATHMATCH.answer };
    this._line(g.name + ' вызывает ' + target.name + ' на смертный бой', 'death');
    this._emit('challenge', { from: g.login, to: target.login });
  }

  _answer(g, yes) {
    const c = this.challenge, from = this.members.get(c.from);
    this.challenge = null;
    if (!yes || !from) {
      this._line(g.name + ' отказывается от смертного боя', 'info');
      this._emit('challenge', { from: c.from, to: c.to, answer: 'no' });
      return;
    }
    // запоминаем самих гладиаторов: погибнет кто-то из них и начнёт заново — это уже другой боец, бой отменяется
    this.deathmatch = { left: c.from, right: c.to, who: [from, g] };
    this._line(g.name + ' принимает вызов ' + from.name + ' — следующий бой насмерть!', 'death');
    this._emit('challenge', { from: c.from, to: c.to, answer: 'yes' });
    this._planNext();
  }

  _cancelDeathmatch(g) {
    const dm = this.deathmatch, c = this.challenge;
    if (dm && dm.who.includes(g)) {
      this.deathmatch = null;
      this._line('Бой насмерть отменён — ' + g.name + ' погиб', 'info');
    }
    if (c && (c.from === g.login || c.to === g.login)) {
      this.challenge = null;
      this._emit('challenge', { from: c.from, to: c.to, answer: 'no' });
    }
  }

  _showCard(g) {
    this.cards = this.cards.filter((card) => card.login !== g.login);
    this.cards.push({ login: g.login, until: this.clock + CARD_TIME });
    if (this.cards.length > CARDS_MAX) this.cards.shift();
  }

  _goTo(g, place) {
    if (g.place === place) return;
    this._emit('go', { login: g.login, place });
    this._arrive(g, place, true);
  }

  // --- гача и кузня ---

  // две очереди: гача у статуи Фортуны и кузня (первое оружие, перековка, заточка). Монеты снимаются в момент
  // прокрутки; в очередь — не больше, чем хватает денег на всё, что уже в очередях
  _owed(g) {
    let sum = 0;
    for (const s of this.spins) if (s.login === g.login) sum += priceOf(s);
    for (const s of this.forging) if (s.login === g.login) sum += priceOf(s);
    return sum;
  }

  _queue(g, kind, arg, cap = QUEUE_CAP) {
    // за GACHA_CLOSE секунд до боя, в бою и на итогах гача и кузня закрыты — команду не запоминаем
    if (!this._gachaOpen(0)) return 0;
    const entry = { login: g.login, kind }, queue = kind === 'gacha' ? this.spins : this.forging;
    const queued = queue.filter((s) => s.login === g.login && s.kind === kind).length;
    const afford = Math.floor((g.coins - this._owed(g)) / priceOf(entry));
    const wanted = arg === 'все' || arg === 'всё' ? afford : Math.max(1, Math.trunc(Number(arg)) || 1);
    const n = Math.min(wanted, afford, cap - queued);
    for (let i = 0; i < n; i++) queue.push({ login: g.login, kind });
    if (n > 0 && this._gachaOpen(SPIN_TIME) && !STATIONS.has(g.place)) this._toStation(g, stationOf(entry));
    return n;
  }

  // первая гача без оружия — в кузне: выковать простое оружие; остальные крутки из той же команды ждут его
  _gacha(g, arg) {
    if (!this._gachaOpen(0)) return;
    if (!g.weapon && !this._forgingWeapon(g)) {
      if (g.coins - this._owed(g) < PRICE) return;
      this.forging.push({ login: g.login, kind: 'weapon' });
      if (this._gachaOpen(SPIN_TIME) && !STATIONS.has(g.place)) this._toStation(g, 'forge');
      const all = arg === 'все' || arg === 'всё', more = all ? arg : String((Math.trunc(Number(arg)) || 1) - 1);
      if (all || Number(more) > 0) this._queue(g, 'gacha', more);
      return;
    }
    this._queue(g, 'gacha', arg);
  }

  _sharpen(g, arg) {
    if (g.weapon || this._forgingWeapon(g)) this._queue(g, 'sharpen', arg, SHARPEN.max);
  }

  _reforge(g) {
    if (!g.weapon && !this._forgingWeapon(g)) return;
    // у личного скина с одним видом оружия перековывать не во что (если в руках не подобранное чужое)
    const types = forgeTypes(g.login);
    if (types.length === 1 && (!g.weapon || g.weapon.type === types[0])) return;
    this._queue(g, 'reroll', '1', 1);
  }

  _forgingWeapon(g) {
    return this.forging.some((s) => s.login === g.login && s.kind === 'weapon')
      || Boolean(this.forgeNow && this.forgeNow.login === g.login && this.forgeNow.kind === 'weapon');
  }

  // гача и кузня работают только в лудусе, пока до боя больше GACHA_CLOSE секунд (и приз успеет выпасть)
  _gachaOpen(spinTime) {
    return this.state === 'ludus' && this.timer > GACHA_CLOSE + spinTime;
  }

  // за GACHA_CLOSE секунд до боя всё, что не успели, отменяется: монеты за это не снимаются (в очереди они ещё не
  // сняты), а кто ждал у статуи или в кузне, возвращается к своему делу
  _cancelQueues() {
    const waiting = new Set([...this.spins, ...this.forging].map((s) => s.login));
    this.spins = [];
    this.forging = [];
    for (const login of waiting) {
      const g = this.members.get(login);
      const busy = (this.spinNow && this.spinNow.login === login) || (this.forgeNow && this.forgeNow.login === login);
      if (!g || busy || g.fate || !STATIONS.has(g.place)) continue;
      this._arrive(g, STATIONS.has(g.back) || !g.back ? 'rest' : g.back, true);
    }
  }

  _stepGacha(dt) {
    this._stepStation('spins', 'spinNow', dt);
    this._stepStation('forging', 'forgeNow', dt);
  }

  // можно ли сейчас исполнить запись: хватает ли монет и есть что делать. false — выбросить, null — пусть подождёт
  _ready(s) {
    const g = this.members.get(s.login);
    if (!g || g.coins < priceOf(s)) return false;
    // один гладиатор не крутит в двух местах сразу
    if ((this.spinNow && this.spinNow.login === s.login) || (this.forgeNow && this.forgeNow.login === s.login)) return null;
    if (s.kind === 'weapon') return !g.weapon;
    if (!g.weapon) return this._forgingWeapon(g) ? null : false;
    if (s.kind === 'sharpen') return (g.weapon.sharp || 0) < SHARPEN.max;
    if (s.kind === 'gacha') return spin(() => 0.5, g) !== null;
    return true;
  }

  _stepStation(key, nowKey, dt) {
    const queue = this[key];
    if (!this[nowKey]) {
      const rush = rushOf(queue), time = rush ? rush.spin : SPIN_TIME;
      if (!this._gachaOpen(time)) return;
      for (let i = 0; i < queue.length;) {
        if (this._ready(queue[i]) === false) queue.splice(i, 1);
        else i++;
      }
      const index = queue.findIndex((s) => this._ready(s));
      if (index < 0) return;
      const head = queue[index], g = this.members.get(head.login), place = stationOf(head);
      // крутка начинается, когда гладиатор дошёл до места
      if (!g.fate && (g.place !== place || g.walking)) {
        if (g.place !== place) this._toStation(g, place);
        head.wait = (head.wait || 0) + dt;
        if (head.wait < TEMPLE_WAIT) return;
      }
      queue.splice(index, 1);
      const price = priceOf(head);
      g.coins -= price;
      this[nowKey] = { id: ++this.eventId, login: g.login, kind: head.kind || 'gacha', result: this._roll(g, head), t: 0,
        done: false, paid: price, spin: time, show: rush ? rush.show : SHOW_TIME };
      this._emit('spin', { login: g.login, spinId: this[nowKey].id, kind: this[nowKey].kind });
      this._keep(g);
    }
    const s = this[nowKey], g = this.members.get(s.login);
    s.t += dt;
    if (!s.done && s.t >= s.spin) {
      s.done = true;
      if (g) {
        this._prize(g, s.result);
        this._skinWeapon(g);
      }
    }
    if (s.t < s.spin + s.show) return;
    this._closeStation(key, nowKey);
  }

  // что выпадет: гача — вещь или редкость своего оружия, кузня — вид оружия, заточка — удалась ли и не сломалось ли
  _roll(g, s) {
    if (s.kind === 'weapon' || s.kind === 'reroll') {
      return { kind: s.kind, type: forgeSpin(this.random, s.kind === 'reroll' ? g.weapon.type : null, forgeTypes(g.login)),
        rarity: s.kind === 'reroll' ? g.weapon.rarity : PLAIN.id };
    }
    if (s.kind === 'sharpen') {
      const from = g.weapon.sharp || 0, chance = sharpChance(from, g.weapon.fails || 0), ok = this.random() < chance;
      return { kind: 'sharpen', type: g.weapon.type, rarity: g.weapon.rarity, from, to: ok ? from + 1 : from, ok, chance,
        broke: !ok && this.random() < SHARPEN.breaks };
    }
    return spin(this.random, g);
  }

  _toStation(g, place) {
    if (g.fate || g.place === place) return;
    if (!STATIONS.has(g.place)) g.back = g.place;
    this._arrive(g, place, true);
  }

  _closeStation(key, nowKey) {
    const s = this[nowKey], g = s && this.members.get(s.login);
    this[nowKey] = null;
    if (!s) return;
    // не докрутили (начался бой) — монеты назад, а крутка отменяется
    if (!s.done && g) g.coins += s.paid;
    const more = this.spins.some((next) => next.login === s.login) || this.forging.some((next) => next.login === s.login);
    if (g && !more && !g.fate && STATIONS.has(g.place)) {
      const back = g.back || 'rest';
      this._arrive(g, STATIONS.has(back) ? 'rest' : back, true);
    }
  }

  _closeSpin() {
    if (this.spinNow) this._closeStation('spins', 'spinNow');
    if (this.forgeNow) this._closeStation('forging', 'forgeNow');
  }

  // двуручное занимает обе руки — щит, сеть или мешок пропадают
  _twoHands(g, result) {
    if (twoHanded(g) && (g.shield || g.nets > 0 || g.sand > 0)) {
      result.offhandLost = true;
      g.shield = false;
      g.nets = 0;
      g.sand = 0;
    }
  }

  // что выпало, видно в окне гачи или кузни; в хронику — только легендарное, амулет, взятые щит, сеть и мешок,
  // высокая заточка и сломанное оружие
  _prize(g, result) {
    if (result.kind === 'weapon' || result.kind === 'reroll') {
      // кузня: новое оружие; при перековке — той же редкости, но заточка не переходит
      g.weapon = { kind: 'weapon', type: result.type, rarity: result.rarity, sharp: 0 };
      result.equipped = true;
      this._twoHands(g, result);
    } else if (result.kind === 'sharpen') {
      if (result.ok && g.weapon) {
        g.weapon = Object.assign({}, g.weapon, { sharp: result.to });
        delete g.weapon.fails;
        if (result.to >= SHARP_LINE) this._line(g.name + ' затачивает «' + itemName(g.weapon).toLowerCase() + '»', 'sharp');
      } else if (result.broke && g.weapon && g.ring) {
        // божественное кольцо забирает поломку на себя и рассыпается; неудача всё равно копится
        g.ring = false;
        result.ringSaved = true;
        g.weapon = Object.assign({}, g.weapon, { fails: (g.weapon.fails || 0) + 1 });
        this._line('Божественное кольцо спасло «' + itemName(g.weapon).toLowerCase() + '» ' + g.name + ' и рассыпалось', 'divine');
      } else if (result.broke && g.weapon) {
        this._line(g.name + ' ломает «' + itemName(g.weapon).toLowerCase() + '» на заточке', 'broke');
        g.weapon = null;
      } else if (g.weapon) {
        // не вышло, но цело — следующая попытка на этой ступени вернее
        g.weapon = Object.assign({}, g.weapon, { fails: (g.weapon.fails || 0) + 1 });
      }
    } else if (result.kind === 'shield') {
      result.equipped = offhandFree(g);
      if (result.equipped) {
        g.shield = true;
        this._line(g.name + ' берёт щит', 'shield');
      }
    } else if (result.kind === 'amulet') {
      result.equipped = !g.amulet;
      g.amulet = true;
      this._line(g.name + ' надевает божественный амулет', 'divine');
    } else if (result.kind === 'net') {
      result.equipped = offhandFree(g);
      if (result.equipped) {
        g.nets = 1;
        this._line(g.name + ' берёт сеть', 'net');
      }
    } else if (result.kind === 'ring') {
      result.equipped = !g.ring;
      g.ring = true;
      this._line(g.name + ' надевает божественное кольцо', 'divine');
    } else if (result.item && result.item.kind === 'weapon') {
      // гача даёт своему оружию редкость: выше нынешней — оружие её получает (вид тот же, заточка — с нуля)
      const item = result.item, current = g.weapon;
      if (current && current.rarity === DIVINE.id) {
        result.locked = true;
      } else if (current && rankOf(item) > rankOf(current)) {
        g.weapon = Object.assign({}, current, { rarity: item.rarity, sharp: 0 });
        delete g.weapon.fails;
        result.equipped = true;
        if (item.rarity === 'legendary') this._line(g.name + ' получает «' + itemName(g.weapon).toLowerCase() + '»', 'legendary');
      }
    } else if (result.item) {
      const item = result.item;
      if (!g.gear) g.gear = emptyGear();
      const current = g.gear[item.slot];
      if (current && current.rarity === DIVINE.id) {
        result.locked = true;
      // доспех — если редкость выше; той же редкости — если крепче (сила внутри редкости гуляет на ±15%, и у соседних
      // редкостей бывает одинаковой — сравнивать только силу нельзя)
      } else if (!current || rankOf(item) > rankOf(current) || rankOf(item) === rankOf(current) && item.power > current.power) {
        g.gear[item.slot] = item;
        result.equipped = true;
        if (item.rarity === 'legendary') this._line(g.name + ' надевает «' + itemName(item).toLowerCase() + '»', 'legendary');
      }
    }
    this._emit('prize', { login: g.login, result });
    this._keep(g);
  }

  _spend(g, stat, arg) {
    if (g.points <= 0) return;
    const wanted = arg === 'все' || arg === 'всё' ? g.points : Math.max(1, Math.trunc(Number(arg)) || 1);
    const n = Math.min(g.points, wanted);
    const was = maxHp(g);
    g.points -= n;
    g[stat] += n;
    if (stat === 'vit') g.hp += maxHp(g) - was;
    this._keep(g);
  }


  // --- лудус ---

  // на трибуне у каждого своё место: сидит, пока его не отправят дальше
  _arrive(g, place, walk = false) {
    g.place = place;
    g.afk = false;
    g.leaving = false;
    // сел на скамью или встал с неё — мог появиться или пропасть претендент на парагон
    if (this.members.get(g.login) === g) this._planNext();
    g.seat = null;
    g.spot = null;
    g.dummy = null;
    g.drill = null;
    if (!walk || g.x === undefined) {
      g.x = ENTRANCE.x;
      g.y = ENTRANCE.y + (this.random() - 0.5) * 60;
    }
    const target = this._spot(g, place);
    g.tx = target.x;
    g.ty = target.y;
    g.wait = 0;
    g.face = g.tx >= g.x ? 1 : -1;
    g.walking = true;
    g.swing = 0;
    g.pose = null;
  }

  _spot(g, place) {
    const seats = PLACES[place].seats;
    if (seats) {
      const taken = new Set();
      for (const other of this.members.values()) {
        if (other !== g && other.place === place && other.seat !== null && other.seat !== undefined) taken.add(other.seat);
      }
      const free = seats.findIndex((_, i) => !taken.has(i));
      if (free >= 0) {
        g.seat = free;
        return seats[free];
      }
      // на трибуне мест нет — встаёт в ряд у левой стены (номер места — после трибуны)
      const line = PLACES[place].line || [];
      const stand = line.findIndex((_, i) => !taken.has(seats.length + i));
      if (stand >= 0) {
        g.seat = seats.length + stand;
        return line[stand];
      }
      // и трибуна, и стена заняты — дольше всех молчащий из неактивных уходит в ворота до нового сообщения, его место — новому
      const idle = this._oldestIdle(g, place);
      if (idle) {
        const seat = idle.seat;
        this._leave(idle);
        g.seat = seat;
        return seat < seats.length ? seats[seat] : line[seat - seats.length];
      }
      return pointIn(PLACES[place].walk, this.random);
    }
    if (place === 'train') {
      // место у столба (слева или справа) или на песке для разминки; занятое — не трогаем
      const taken = new Set();
      for (const other of this.members.values()) {
        if (other !== g && other.place === 'train' && !other.fate && other.spot) taken.add(other.spot);
      }
      const posts = POST_SPOTS.filter((s) => !taken.has(s.id) && s.id !== g.spot);
      const warm = WARM_SPOTS.filter((s) => !taken.has(s.id) && s.id !== g.spot);
      const pick = (list) => list[Math.floor(this.random() * list.length)];
      // у столбов мест нет — размяться; а иногда и сам идёт размяться
      const drill = !posts.length || warm.length > 0 && this.random() < WARMUP;
      const spot = drill ? (warm.length ? pick(warm) : null) : pick(posts);
      g.spot = spot ? spot.id : null;
      g.dummy = spot && !drill ? DUMMIES[spot.post] : null;
      g.drill = drill ? pick(DRILLS) : null;
      g.spotFace = spot && !drill ? spot.face : this.random() < 0.5 ? -1 : 1;
      return spot ? { x: spot.x, y: spot.y } : pointIn(PLACES.train.walk, this.random);
    }
    return pointIn(PLACES[place].walk, this.random);
  }

  _stepLudus(dt) {
    for (const g of this.members.values()) {
      if (g.fate) continue;
      this._stroll(g, dt);
      if (g.place === 'train' && !g.walking) this._gainXp(g, TRAIN_XP * dt);
    }
    this._saveIn -= dt;
    if (this._saveIn <= 0) {
      this._saveIn = SAVE_EVERY;
      this._saveAll();
    }
  }

  // писал в чат хоть раз с начала прошлого раунда — не афк
  // писал ли хоть что-то за последние AFK_ROUNDS раундов, считая текущий
  isActive(g) {
    return g.saidAt !== undefined && g.saidAt >= (this.roundStarts[0] ?? 0);
  }

  // кто дольше всех не писал в чат (из тех, кто уже не активен) и занимает место в этом месте отдыха
  _oldestIdle(g, place) {
    let oldest = null;
    for (const o of this.members.values()) {
      if (o === g || o.fate || o.leaving || o.place !== place || o.seat === null || o.seat === undefined || this.isActive(o)) continue;
      if (!oldest || (o.saidAt ?? -Infinity) < (oldest.saidAt ?? -Infinity)) oldest = o;
    }
    return oldest;
  }

  // уходит в ворота: в бою — сразу, в лудусе — дойдя до них. Прогресс сохраняется; напишет в чат — вернётся
  _leave(g) {
    if (this.state === 'battle') {
      this._dismiss(g);
      return;
    }
    Object.assign(g, { leaving: true, seat: null, pose: null, tx: ENTRANCE.x, ty: ENTRANCE.y, walking: true });
    g.face = g.tx >= g.x ? 1 : -1;
  }

  _dismiss(g) {
    g.leaving = false;
    this.roster.put(g);
    this.members.delete(g.login);
    this.cards = this.cards.filter((card) => card.login !== g.login);
    this._planNext();
  }

  _stroll(g, dt) {
    g.swing = Math.max(0, g.swing - dt);
    if (!g.walking) {
      // в кузне и у точила, пока идёт его работа, бьёт молотом по наковальне или водит клинком по камню
      const work = this.forgeNow;
      if (work && work.login === g.login && !work.done && (g.place === 'forge' || g.place === 'sharpen') && g.swing <= 0) {
        this._startSwing(g, 'hit');
      }
      if (g.place === 'rest' || STATIONS.has(g.place)) return;
      g.wait -= dt;
      if (g.place === 'train' && g.dummy && g.swing <= 0 && this.random() < dt * 1.6) {
        this._startSwing(g, 'hit');
        g.jab = (g.jab || 0) + 1;
      }
      if (g.wait > 0) return;
      const p = this._spot(g, g.place);
      g.tx = p.x;
      g.ty = p.y;
      g.walking = true;
      return;
    }
    const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy);
    const speed = MOVE_SPEED * STROLL * runOf(g);
    if (d <= speed * dt) {
      g.x = g.tx;
      g.y = g.ty;
      g.walking = false;
      if (g.leaving) {
        this._dismiss(g);
        return;
      }
      g.wait = 4 + this.random() * 5;
      // на трибуне сидит, у стены стоит лицом к песку
      if (g.place === 'rest' && g.seat !== null && g.seat < PLACES.rest.seats.length) g.pose = 'sit';
      else if (g.place === 'rest') g.face = 1;
      if (g.place === 'train') g.face = g.spotFace || g.face;
      // в кузне и у точила — лицом к наковальне или камню
      if (PLACES[g.place].look) g.face = PLACES[g.place].look > g.x ? 1 : -1;
      return;
    }
    g.x += dx / d * speed * dt;
    g.y += dy / d * speed * dt;
    if (Math.abs(dx) > 1) g.face = dx > 0 ? 1 : -1;
  }

  _gainXp(g, amount) {
    if (g.level >= LEVEL_MAX) return 0;
    g.xp += amount;
    let ups = 0;
    while (g.level < LEVEL_MAX && g.xp >= xpNeed(g.level)) {
      g.xp -= xpNeed(g.level);
      g.level++;
      g.points += POINTS_PER_LEVEL;
      g.hp += maxHp(g) - maxHp(Object.assign({}, g, { level: g.level - 1 }));
      ups++;
    }
    if (ups) {
      const points = ups * POINTS_PER_LEVEL;
      this._line(g.name + ' — ' + g.level + ' ур., +' + points + ' ' + plural(points, 'очко', 'очка', 'очков'), 'level');
      this._emit('level', { login: g.login, level: g.level });
      if (g.level >= PARAGON.level) this._planNext();
    }
    return ups;
  }

  // кто будет в следующем бою: пересчитываем при каждом изменении в лудусе — дорос, зашёл в игру, встал со скамьи
  // или ушёл на неё. Есть претендент на парагон — его испытание, нет — режим, выпавший в начале лудуса
  _planNext() {
    if (this.state !== 'ludus') return;
    // принятый вызов — следующим боем, раньше испытания парагона
    if (this.deathmatch) {
      this.nextBoss = null;
      this.nextEarly = false;
      this.nextMode = 'deathmatch';
      return;
    }
    const boss = this.forceMode ? null : this._paragonNext();
    const early = Boolean(boss) && !this._paragonDue(boss);
    if (boss && boss !== this.nextBoss) {
      this._line(boss.name + (early ? ' идёт на досрочное испытание парагона' : ' дорос до парагона')
        + ' — дальше один против всех', 'paragon');
    }
    this.nextBoss = boss;
    this.nextEarly = early;
    this.nextMode = boss ? 'paragon' : this.rolledMode;
  }

  // --- бой ---

  _startBattle() {
    // кто сидит на скамье в зоне отдыха, в бой не идёт — смотрит со стороны
    // кто ещё не дошёл до ворот, уходит сразу
    for (const g of [...this.members.values()]) if (g.leaving) this._dismiss(g);
    // принятый вызов: оба ещё в игре — бой насмерть между ними (даже если кто-то сел на скамью)
    const dm = this.deathmatch, pair = dm ? [this.members.get(dm.left), this.members.get(dm.right)] : null;
    this.deathmatch = null;
    const death = Boolean(pair && pair[0] && pair[1] && !pair[0].fate && !pair[1].fate
      && pair[0] === dm.who[0] && pair[1] === dm.who[1]);
    const ready = death ? pair.slice() : Array.from(this.members.values()).filter((g) => g.place !== 'rest');
    if (ready.length < MIN_FIGHTERS) {
      this.timer = this.settings.ludus;
      this.notice = 'Нужно хотя бы ' + MIN_FIGHTERS + ' гладиатора не на отдыхе — бой откладывается';
      return false;
    }
    this.notice = '';
    this._closeSpin();
    this.state = 'battle';
    this.timer = this.settings.battle;
    this.endIn = null;
    this.cards = [];
    const boss = this.forceMode || death ? null : this._paragonNext(ready);
    this.mode = death ? 'deathmatch' : this.forceMode || (boss ? 'paragon' : this.rolledMode || this._rollMode());
    this.nextMode = null;
    this.nextBoss = null;
    this.nextEarly = false;
    this.boss = this.mode === 'paragon' ? boss : null;
    this.early = Boolean(this.boss) && !this._paragonDue(this.boss);
    if (this.boss) {
      // испытание: здоровье и урон больше под силу толпы (текущее здоровье растёт в той же пропорции)
      const was = maxHp(this.boss);
      this.boss.might = paragonBoost(this.boss, ready.filter((g) => g !== this.boss));
      this.boss.hp *= maxHp(this.boss) / was;
    }
    this.duel = null;
    if (this.mode === 'duel' || death) {
      // дуэль 1×1, 2×2 или 3×3: стороны равны по скрытой мощи; первая (ставка «1») — слева, вторая («2») — справа;
      // в бою насмерть — вызвавший слева, вызванный справа
      const sides = death ? [[pair[0]], [pair[1]]] : this._duelTeams(ready);
      this.duel = { left: sides[0], right: sides[1], bets: new Map(), betting: true, winners: null, death };
      const all = sides[0].concat(sides[1]);
      // в бою насмерть амулет не спасает (и не виден)
      for (const g of all) g.doomed = death;
      ready.length = 0;
      ready.push(...all);
      this.timer = DUEL.bet;
    }
    for (const g of this.members.values()) g.team = null;
    if (this.mode === 'teams') {
      // случайно, но поровну: перемешиваем и раздаём через одного; лишний при нечётном — в случайную команду
      const order = ready.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const first = this.random() < 0.5 ? 'red' : 'blue', second = first === 'red' ? 'blue' : 'red';
      order.forEach((g, i) => {
        g.team = i % 2 === 0 ? first : second;
      });
    }
    const lions = this.mode === 'pit' ? this._lions(ready) : [];
    this.fighters = ready.concat(lions);
    // случайные события: лев из ворот (кроме дуэлей и ямы) и камень с трибун ближе к концу
    const lionMay = this.mode === 'ffa' || this.mode === 'teams' || this.mode === 'paragon';
    this.happen = { t: 0, lionAt: lionMay && this.random() < EVENTS.lion.chance
      ? EVENTS.lion.at[0] + this.random() * (EVENTS.lion.at[1] - EVENTS.lion.at[0]) : null,
    rock: this.random() < EVENTS.rock.chance, rockIn: null };
    const all = this.fighters, n = ready.length;
    // дуэль: стороны столбиком слева и справа; стенка: красные появляются у левого края арены, синие — у правого
    const column = (list, sign) => list.map((g, i) => ({ x: ARENA.cx + sign * DUEL.gap,
      y: ARENA.cy + 10 + (i - (list.length - 1) / 2) * DUEL.row }));
    const reds = this.mode === 'teams' ? all.filter((g) => g.team === 'red') : [];
    const blues = this.mode === 'teams' ? all.filter((g) => g.team !== 'red') : [];
    const spots = this.duel ? column(this.duel.left, -1).concat(column(this.duel.right, 1))
      : this.mode === 'teams' ? this._sideSpots(reds.length, -1).concat(this._sideSpots(blues.length, 1))
        : this._spots(all.length);
    const side = this.mode === 'teams' ? reds.concat(blues) : all;
    side.forEach((g, i) => {
      g.x = spots[i].x;
      g.y = spots[i].y;
    });
    all.forEach((g) => this._prepFighter(g));
    // соседи становятся парами — бой сразу распадается на поединки по всей арене (в яме цели ищут сами)
    const free = new Set(this.mode === 'ffa' ? ready : []);
    for (const g of ready) {
      if (!free.has(g)) continue;
      free.delete(g);
      let near = null;
      for (const other of free) {
        if (!near || Math.hypot(other.x - g.x, other.y - g.y) < Math.hypot(near.x - g.x, near.y - g.y)) near = other;
      }
      if (!near) continue;
      free.delete(near);
      g.target = near;
      near.target = g;
      g.retarget = near.retarget = DUEL_TIME;
    }
    for (const g of ready) if (g.target) g.face = g.target.x >= g.x ? 1 : -1;
    if (this.duel) {
      for (const g of this.duel.left) g.face = 1;
      for (const g of this.duel.right) g.face = -1;
    }
    // стенка: каждый смотрит на чужую сторону
    if (this.mode === 'teams') for (const g of ready) g.face = g.team === 'red' ? 1 : -1;
    if (this.boss) {
      // парагон в центре, остальные вокруг
      const b = this.boss, near = all.filter((g) => g !== b && Math.hypot(g.x - ARENA.cx, g.y - ARENA.cy) < 90);
      for (const g of near) {
        const a = Math.atan2(g.y - ARENA.cy, g.x - ARENA.cx) || this.random() * 6.28;
        g.x = ARENA.cx + Math.cos(a) * 120;
        g.y = ARENA.cy + Math.sin(a) * 90;
      }
      b.x = ARENA.cx;
      b.y = ARENA.cy;
    }
    this.projectiles = [];
    this.ground = [];
    if (this.duel && this.duel.death) {
      this._line('Бой насмерть: ' + sideName(this.duel.left) + ' против ' + sideName(this.duel.right), 'death');
    } else if (this.duel) {
      const k = this.duel.left.length;
      this._line('Дуэль' + (k > 1 ? ' ' + k + '×' + k : '') + ': ' + sideName(this.duel.left) + ' против '
        + sideName(this.duel.right), 'duel');
    } else if (this.mode === 'teams') {
      const red = ready.filter((g) => g.team === 'red').length;
      this._line('Стенка на стенку: ' + red + ' на ' + (n - red), 'teams');
    } else if (this.boss) {
      this._line((this.early ? 'Досрочное испытание парагона: ' : 'Испытание парагона: ') + this.boss.name + ' против ' + (n - 1), 'paragon');
    } else if (this.mode === 'pit') {
      this._line('Яма со львами: ' + lions.length + ' ' + plural(lions.length, 'лев', 'льва', 'львов') + ' против ' + n, 'pit');
    } else {
      this._line('Все против всех: ' + n + ' ' + plural(n, 'гладиатор', 'гладиатора', 'гладиаторов'), 'battle');
    }
    this._emit('phase', { state: 'battle', mode: this.mode });
    return true;
  }

  // перед боем: всё боевое состояние с нуля
  _prepFighter(g) {
    g.hp = Math.min(g.hp, maxHp(g));
    g.fate = 'fight';
    g.seat = null;
    g.pose = null;
    g.cool = 0.6 + this.random() * attackEvery(g);
    g.target = null;
    g.retarget = 0;
    g.swing = 0;
    g.flash = 0;
    g.walking = false;
    g.kosNow = 0;
    g.killsNow = 0;
    g.slainNow = 0;
    g.flameNow = 0;
    g.triumph = false;
    g.dealt = 0;
    g.fleeT = 0;
    g.fleeCool = 0;
    g.hunt = null;
    g.circle = 0;
    g.stunT = 0;
    g.netCool = 0;
    g.spearCool = 0;
    g.struck = false;
    // своё снаряжение — запоминаем: после боя всё вернётся владельцам (сломанное, порванное и брошенное — нет)
    g.home = g.lion ? null : { weapon: g.weapon, shield: Boolean(g.shield), nets: g.nets || 0, sand: g.sand || 0 };
    g.weaponOf = g.shieldOf = g.netOf = g.sandOf = g.login;
    g.lost = null;
    g.goFor = null;
    g.windup = null;
    g.dazed = false;
    g.blindT = 0;
    g.savedNow = false;
    g.bleedT = 0;
    g.bledBy = null;
    g.bleedLoss = 0;
    g.lastX = undefined;
    g.hitsNow = 0;
    g.by = '';
  }

  // места на арене: равномерно по всему песку, не ближе друг к другу, чем можно
  _spots(n) {
    const spots = [];
    const gap = Math.max(BODY * 1.6, Math.min(110, Math.sqrt(4 * ARENA.rx * ARENA.ry * 0.55 / Math.max(1, n))));
    for (let i = 0; i < n; i++) {
      let best = null, bestGap = -1;
      for (let attempt = 0; attempt < 30; attempt++) {
        const p = { x: ARENA.cx + (this.random() * 2 - 1) * (ARENA.rx - 40) * 0.85,
          y: ARENA.cy + (this.random() * 2 - 1) * (ARENA.ry - 34) * 0.85 };
        let near = Infinity;
        for (const s of spots) near = Math.min(near, Math.hypot(s.x - p.x, s.y - p.y));
        if (near > bestGap) {
          best = p;
          bestGap = near;
        }
        if (near >= gap) break;
      }
      spots.push(best);
    }
    return spots;
  }

  // стенка: места у своего края арены (sign −1 — слева, 1 — справа), не ближе друг к другу, чем можно
  _sideSpots(n, sign) {
    const spots = [];
    const near = ARENA.rx * TEAMS.spawn[0], far = ARENA.rx * TEAMS.spawn[1];
    const gap = Math.max(BODY * 1.6, Math.min(90, Math.sqrt((far - near) * 2 * (ARENA.ry - 34) * 0.85 / Math.max(1, n))));
    for (let i = 0; i < n; i++) {
      let best = null, bestGap = -1;
      for (let attempt = 0; attempt < 30; attempt++) {
        const p = { x: ARENA.cx + sign * (near + this.random() * (far - near)),
          y: ARENA.cy + (this.random() * 2 - 1) * (ARENA.ry - 34) * 0.85 };
        let d = Infinity;
        for (const q of spots) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y));
        if (d > bestGap) {
          best = p;
          bestGap = d;
        }
        if (d >= gap) break;
      }
      spots.push(best);
    }
    return spots;
  }

  _standing() {
    return this.fighters.filter((g) => g.fate === 'fight');
  }

  // ставка зрителя: последняя считается; бойцы не ставят
  _bet(g, side) {
    const d = this.duel;
    if (d.left.includes(g) || d.right.includes(g)) return;
    const was = d.bets.get(g.login);
    d.bets.set(g.login, side);
    if (was !== side) this._emit('bet', { login: g.login, side });
  }

  betsOn(side) {
    let n = 0;
    if (this.duel) for (const s of this.duel.bets.values()) if (s === side) n++;
    return n;
  }

  _duelFight() {
    const d = this.duel;
    d.betting = false;
    this.timer = this.settings.battle;
    const a = this.betsOn(1), b = this.betsOn(2);
    // напротив стоящие сходятся парами
    d.left.forEach((g, i) => {
      g.target = d.right[i % d.right.length];
      g.retarget = DUEL_TIME;
    });
    d.right.forEach((g, i) => {
      g.target = d.left[i % d.left.length];
      g.retarget = DUEL_TIME;
    });
    this._line('Ставки: ' + a + ' за ' + sideName(d.left) + ', ' + b + ' за ' + sideName(d.right), 'duel');
    this._emit('phase', { state: 'battle', mode: 'duel', fight: true });
  }

  // дорос до парагона и провёл нужное число боёв
  _paragonDue(g) {
    return g.level >= PARAGON.level && g.fights >= PARAGON.fights;
  }

  // досрочно: весь доспех и оружие божественные, горит огонёк и провёл не меньше 20 боёв — уровень не важен
  _paragonEarly(g) {
    return Boolean(g.weapon && g.weapon.rarity === DIVINE.id && g.gear
      && SLOT_IDS.every((id) => g.gear[id] && g.gear[id].rarity === DIVINE.id)
      && (g.streak || 0) >= FLAME.streak && g.fights >= PARAGON.early.fights);
  }

  // кто дорос до парагона (или готов досрочно) и не сидит на скамье — выходит один против всех
  // (по одному за бой, старший первым)
  _paragonNext(pool = null) {
    let best = null;
    for (const g of pool || this.members.values()) {
      if (g.lion || g.place === 'rest' || !this._paragonDue(g) && !this._paragonEarly(g)) continue;
      if (!best || g.level > best.level || g.level === best.level && g.xp > best.xp) best = g;
    }
    if (!best) return null;
    // одному не с кем драться
    const others = (pool || Array.from(this.members.values())).filter((g) => g !== best && g.place !== 'rest');
    return others.length ? best : null;
  }

  // первый — случайный; второй — ближайший к нему по мощи, а из почти равных — случайный
  _duelPair(ready) {
    const first = ready[Math.floor(this.random() * ready.length)], mine = ratingOf(first);
    const others = ready.filter((g) => g !== first).map((g) => ({ g, gap: Math.abs(ratingOf(g) - mine) }));
    const best = Math.min(...others.map((o) => o.gap));
    const near = others.filter((o) => o.gap <= best + DUEL.near * mine);
    return [first, near[Math.floor(this.random() * near.length)].g];
  }

  // стороны дуэли: сколько на сколько — поровну 1, 2 или 3 (сколько хватает людей); первый — случайный, остальные —
  // ближайшие к нему по мощи (из почти равных — случайные), затем делим их на две стороны как можно ровнее: сила
  // стороны — √(сумма урона в секунду × сумма живучести), как у львов. Первый — всегда слева
  _duelTeams(ready, size = this.duelSize || null) {
    const most = Math.max(1, Math.min(DUEL.most, Math.floor(ready.length / 2)));
    const k = Math.min(most, size || 1 + Math.floor(this.random() * most));
    if (k <= 1) {
      const [a, b] = this._duelPair(ready);
      return [[a], [b]];
    }
    const first = ready[Math.floor(this.random() * ready.length)], mine = ratingOf(first);
    const pool = [first];
    let rest = ready.filter((g) => g !== first);
    while (pool.length < 2 * k) {
      const gaps = rest.map((g) => ({ g, gap: Math.abs(ratingOf(g) - mine) }));
      const best = Math.min(...gaps.map((o) => o.gap));
      const near = gaps.filter((o) => o.gap <= best + DUEL.near * mine);
      const pick = near[Math.floor(this.random() * near.length)].g;
      pool.push(pick);
      rest = rest.filter((g) => g !== pick);
    }
    const p = pool.map(powerOf);
    const sideOf = (ids) => Math.sqrt(ids.reduce((s, i) => s + p[i].dps, 0) * ids.reduce((s, i) => s + p[i].ehp, 0));
    let best = [], bestGap = Infinity;
    const walk = (start, chosen) => {
      if (chosen.length === k) {
        const other = pool.map((_, i) => i).filter((i) => !chosen.includes(i));
        const a = sideOf(chosen), b = sideOf(other), gap = Math.abs(a - b) / Math.max(a, b);
        if (gap < bestGap - 1e-9) {
          bestGap = gap;
          best = [chosen.slice()];
        } else if (gap <= bestGap + 1e-9) best.push(chosen.slice());
        return;
      }
      for (let i = start; i < pool.length; i++) {
        chosen.push(i);
        walk(i + 1, chosen);
        chosen.pop();
      }
    };
    walk(1, [0]);
    const left = best[Math.floor(this.random() * best.length)];
    return [left.map((i) => pool[i]), pool.filter((_, i) => !left.includes(i))];
  }

  _rollMode() {
    const roll = this.random();
    const rest = 1 - PIT.chance - DUEL.chance;
    return roll < PIT.chance ? 'pit' : roll < PIT.chance + DUEL.chance ? 'duel'
      : roll < PIT.chance + DUEL.chance + rest * TEAMS.share ? 'teams' : 'ffa';
  }

  // львы для «Ямы со львами»: не гладиаторы, в лудус и сохранение не попадают
  _lions(people) {
    const count = Math.max(1, Math.min(PIT.max, Math.round(people.length / PIT.per)));
    // сила стороны — (сумма урона в секунду) × (сумма живучести); львы получают strength от силы гладиаторов
    let dps = 0, ehp = 0;
    for (const g of people) {
      // раненый выходит с тем здоровьем, что есть, — львы под него слабее
      const p = powerOf(g);
      dps += p.dps;
      ehp += p.ehp * Math.max(0.1, Math.min(1, g.hp / maxHp(g)));
    }
    const lions = [];
    for (let i = 0; i < count; i++) {
      lions.push(Object.assign(newGladiator('lion' + (i + 1), 'Лев', '#c98a3e', 0), PIT.lion, { lion: true,
        weapon: { kind: 'weapon', type: 'claws', rarity: 'common', power: 0 }, points: 0 }));
    }
    const one = powerOf(lions[0]);
    // сила львов растёт как might² (здоровье и урон сразу)
    const even = Math.sqrt(pitStrength(people.length) * dps * ehp / (count * count * one.dps * one.ehp));
    // новички без вещей против льва слабее, чем выходит по формуле, а одетые ветераны — сильнее: чуть выравниваем
    const [pivot, tilt] = PIT.tilt, might = pivot * Math.pow(even / pivot, tilt);
    for (const lion of lions) {
      lion.might = Math.max(PIT.might[0], Math.min(PIT.might[1], might));
      lion.hp = maxHp(lion);
    }
    return lions;
  }

  // в обычном бою враги все, в яме — только другая сторона
  _enemy(a, b) {
    if (a === b) return false;
    if (this.mode === 'pit') return Boolean(a.lion) !== Boolean(b.lion);
    // лев, вышедший из ворот, — враг всем, и все — ему
    if (a.lion || b.lion) return true;
    if (this.boss) return (a === this.boss) !== (b === this.boss);
    if (this.duel) return this.duel.left.includes(a) !== this.duel.left.includes(b);
    if (this.mode === 'teams') return a.team !== b.team;
    return true;
  }

  // ищем ближайшего, но кого ещё мало кто бьёт: толпа распадается на поединки
  // цель: ближе, раненая, не убегает, ещё не окружена другими — и охотнее та, что выше уровнем
  _pickTarget(g, standing) {
    const hunted = new Map();
    for (const other of standing) if (other !== g && other.target) hunted.set(other.target, (hunted.get(other.target) || 0) + 1);
    const best = [];
    for (const other of standing) {
      if (!this._enemy(g, other)) continue;
      const d = Math.hypot(other.x - g.x, other.y - g.y);
      const busy = (hunted.get(other) || 0) - (other.target === g ? 1 : 0);
      const weak = 1 - Math.max(0, other.hp) / maxHp(other);
      const stronger = Math.min(LEVEL_PULL.cap, Math.max(0, other.level - g.level));
      best.push({ other, score: d + CROWDING * Math.max(0, busy) + (other.fleeT > 0 ? FLEE.ignored : 0) - weak * 70
        - stronger * LEVEL_PULL.per - (other.skull > 0 ? SKULL.pull : 0)
        - (other.lion && this.mode !== 'pit' ? EVENTS.lion.focus : 0) });
    }
    if (!best.length) return null;
    // взвешенный выбор: чем лучше счёт, тем вероятнее, но шанс есть и у остальных
    const top = Math.min(...best.map((b) => b.score));
    let roll = this.random() * best.reduce((sum, b) => sum + (b.w = Math.exp((top - b.score) / PICK_SOFT)), 0);
    for (const b of best) {
      roll -= b.w;
      if (roll < 0) return b.other;
    }
    return best[0].other;
  }

  _flee(g, time, why) {
    // в сети не убежать, пока она не спадёт; парагон в своём испытании не бежит вовсе — ни от крита, ни от ран
    if (g.fleeT > 0 || g.stunT > 0 || g.fate !== 'fight' || g === this.boss) return;
    g.fleeT = time;
    g.fleeCool = time + FLEE.rest;
    g.target = null;
    this._emit('flee', { login: g.login, x: g.x, y: g.y, why });
  }

  // убегает от ближайших врагов; у стены скользит вдоль неё, а не упирается
  _runAway(g, standing, dt) {
    let ax = 0, ay = 0;
    for (const other of standing) {
      if (!this._enemy(g, other) || other.fleeT > 0) continue;
      const dx = g.x - other.x, dy = g.y - other.y, d = Math.hypot(dx, dy) || 1;
      if (d > FLEE.sense) continue;
      ax += dx / d * (FLEE.sense - d);
      ay += dy / d * (FLEE.sense - d);
    }
    if (!ax && !ay) {
      ax = g.x - ARENA.cx;
      ay = g.y - ARENA.cy;
    }
    const cx = (g.x - ARENA.cx) / ARENA.rx, cy = (g.y - ARENA.cy) / ARENA.ry, edge = arenaEdge(g.x, g.y);
    if (edge > 0.75) {
      const len = Math.hypot(ax, ay) || 1, tx = -cy, ty = cx, side = tx * ax + ty * ay >= 0 ? 1 : -1;
      const pull = (edge - 0.75) * 4;
      ax = ax / len - cx * pull + tx * side * pull;
      ay = ay / len - cy * pull + ty * side * pull;
    }
    const len = Math.hypot(ax, ay) || 1, speed = MOVE_SPEED * FLEE.speed * runOf(g) * pace(g);
    g.x += ax / len * speed * dt;
    g.y += ay / len * speed * dt;
    if (Math.abs(ax) > 0.01) g.face = ax > 0 ? 1 : -1;
    g.walking = true;
  }

  _stepBattle(dt) {
    const standing = this._standing();
    for (const g of this.fighters) {
      g.swing = Math.max(0, g.swing - dt);
      g.flash = Math.max(0, g.flash - dt);
    }
    if (this.duel && this.duel.betting) {
      for (const g of standing) g.walking = false;
      return;
    }
    this._stepProjectiles(dt);
    this._stepEvents(dt, standing);
    for (const g of standing) {
      if (g.fate !== 'fight') continue;
      g.retarget -= dt;
      g.cool = Math.max(0, g.cool - dt);
      g.fleeT = Math.max(0, (g.fleeT || 0) - dt);
      g.fleeCool = Math.max(0, (g.fleeCool || 0) - dt);
      g.netCool = Math.max(0, (g.netCool || 0) - dt);
      g.spearCool = Math.max(0, (g.spearCool || 0) - dt);
      g.blindT = Math.max(0, (g.blindT || 0) - dt);
      if (g.bleedT > 0) {
        // кровотечение: всё время, пока идёт, отнимает здоровье — стоит он или бежит
        g.bleedT = Math.max(0, g.bleedT - dt);
        const loss = BLEED.share / BLEED.time * maxHp(g) * dt;
        g.hp -= loss;
        g.bleedLoss = (g.bleedLoss || 0) + loss;
        // накапало заметно — показываем цифрой
        if (g.bleedLoss >= 3 || g.bleedT <= 0 && g.bleedLoss >= 1) {
          this._emit('bleedtick', { login: g.login, x: g.x, y: g.y, amount: Math.round(g.bleedLoss) });
          g.bleedLoss = 0;
        }
        if (g.hp <= 0) {
          this._knockOut(g, g.bledBy || g);
          continue;
        }
      }
      g.lastX = g.x;
      g.lastY = g.y;
      if (g.stunT > 0) {
        // в сети: стоит, не бьёт и не убегает
        g.stunT = Math.max(0, g.stunT - dt);
        g.walking = false;
        continue;
      }
      // убегают только от тяжёлых ран — и не на дуэлях; кто добивает пойманного в сеть, не убегает вовсе
      const hunting = g.hunt && g.hunt.fate === 'fight';
      if (!g.lion && !this.duel && !hunting && g.fleeT <= 0 && g.fleeCool <= 0 && g.hp < maxHp(g) * FLEE.low
        && this._standing().length > 2) {
        this._flee(g, FLEE.lowTime[0] + this.random() * FLEE.lowTime[1], 'low');
      }
      if (g.fleeT > 0) {
        this._runAway(g, standing, dt);
        continue;
      }
      if (g.windup) {
        g.walking = false;
        g.windup.t -= dt;
        if (g.windup.t <= 0) {
          const target = g.windup.target;
          g.windup = null;
          if (g.weapon && target.fate === 'fight') this._throw(g, target, 'spear');
        }
        continue;
      }
      // оружие на песке: решил подобрать — бежит за ним; остался без оружия — ищет, чем драться
      if (!g.lion && this._seekGround(g, standing, dt)) continue;
      const fighting = standing.filter((s) => s.fate === 'fight');
      const t0 = g.target;
      const prey = t0 && this._canThrowSpear(g, t0);
      // цель убегает, а рядом есть другие — переключиться почти сразу (копейщик сначала пробует метнуть)
      if (t0 && t0.fleeT > 0 && !prey && fighting.some((s) => this._enemy(g, s) && s !== t0 && !(s.fleeT > 0))) {
        g.retarget = Math.min(g.retarget, 0.2 + this.random() * 0.3);
      }
      // поймал в сеть — добивает именно его, пока тот на ногах
      if (g.hunt && g.hunt.fate === 'fight') {
        g.target = g.hunt;
        g.retarget = Math.max(g.retarget, 0.5);
      } else {
        g.hunt = null;
      }
      if (!g.target || g.target.fate !== 'fight' || g.retarget <= 0) {
        g.target = this._pickTarget(g, fighting);
        g.retarget = RETARGET[0] + this.random() * RETARGET[1];
      }
      const t = g.target;
      if (!t) {
        g.walking = false;
        continue;
      }
      const dx = t.x - g.x, dy = t.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) g.face = dx > 0 ? 1 : -1;
      if (g.cool <= 0 && (this._canThrowSpear(g, t) || this._canThrowFar(g, t, d, dt))) {
        // бросок — с замахом: рука уходит над голову, копьё вылетает в конце замаха
        g.windup = { t: SPEAR.windup, target: t };
        this._startSwing(g, 'throw', SPEAR.anim);
        g.cool = attackEvery(g);
        continue;
      }
      if (netUp(g) && !(g.netCool > 0) && !(t.stunT > 0) && t !== this.boss && d <= NET.range[1]
        && this.random() < dt * (d >= NET.range[0] ? NET.chance : NET.close)) {
        g.netCool = NET.reload;
        this._throw(g, t, 'net');
        continue;
      }
      const reach = reachOf(g);
      if (d > reach) {
        const speed = MOVE_SPEED * runOf(g) * pace(g);
        const stepLen = Math.min(d - reach * 0.8, speed * dt);
        g.x += dx / d * stepLen;
        g.y += dy / d * stepLen;
        g.walking = true;
      } else if (g.cool <= 0) {
        g.walking = false;
        this._swing(g, t, fighting);
        g.cool = attackEvery(g) * (0.9 + this.random() * 0.2);
      } else {
        // между ударами кружит вокруг противника
        if (!g.circle || this.random() < dt * 0.4) g.circle = this.random() < 0.5 ? -1 : 1;
        const step = MOVE_SPEED * CIRCLE * runOf(g) * pace(g) * dt;
        g.x += -dy / d * g.circle * step;
        g.y += dx / d * g.circle * step;
        g.walking = g.cool > 0.25;
      }
    }
    const alive = this._standing();
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j];
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= BODY) continue;
        if (d < 0.01) {
          dx = this.random() - 0.5;
          dy = this.random() - 0.5;
          d = Math.hypot(dx, dy) || 1;
        }
        const push = (BODY - d) / 2;
        a.x -= dx / d * push;
        a.y -= dy / d * push;
        b.x += dx / d * push;
        b.y += dy / d * push;
      }
    }
    for (const g of alive) clampToArena(g, 26);
  }

  _walkTo(g, x, y, dt) {
    const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy);
    if (d < 1) return d;
    const stepLen = Math.min(d, MOVE_SPEED * 1.1 * runOf(g) * pace(g) * dt);
    g.x += dx / d * stepLen;
    g.y += dy / d * stepLen;
    if (Math.abs(dx) > 1) g.face = dx > 0 ? 1 : -1;
    g.walking = true;
    return d - stepLen;
  }

  // копьё метают в убегающего и израненного, если он не слишком далеко
  // далёкую цель копейщик тоже может достать броском, не дожидаясь, пока подбежит
  _canThrowFar(g, t, d, dt) {
    if (!g.weapon || g.weapon.type !== 'spear' || !g.struck || g.spearCool > 0 || t.fate !== 'fight') return false;
    return d >= SPEAR.far && d <= SPEAR.range[1] && this.random() < dt * SPEAR.farChance;
  }

  _canThrowSpear(g, t) {
    if (!g.weapon || g.weapon.type !== 'spear' || !g.struck || g.spearCool > 0 || t.fate !== 'fight' || !(t.fleeT > 0)) {
      return false;
    }
    const d = Math.hypot(t.x - g.x, t.y - g.y);
    return t.hp < maxHp(t) * SPEAR.low && d >= SPEAR.range[0] && d <= SPEAR.range[1];
  }

  // копьё улетает из рук (потом лежит на песке), сеть остаётся у бросившего
  _throw(g, t, kind) {
    if (kind !== 'spear') this._startSwing(g, 'toss', 0.45);
    const p = { kind, from: g, to: t, x: g.x, y: g.y - 30, angle: 0, speed: kind === 'spear' ? SPEAR.speed : NET.speed };
    if (kind === 'spear') {
      Object.assign(p, { item: g.weapon, owner: g.weaponOf || g.login });
      g.lost = { item: g.weapon, rating: this._ratingWith(g, g.weapon) };
      g.weapon = null;
    }
    this.projectiles.push(p);
    this._emit('throw', { login: g.login, kind, x: g.x, y: g.y });
  }

  // снаряд летит за целью (выбитое оружие — в точку); долетел — удар копьём, сеть, песок или оружие падает на песок
  _stepProjectiles(dt) {
    for (const p of this.projectiles) {
      const tx = p.to ? p.to.x : p.tx, ty = (p.to ? p.to.y : p.ty) - 30, dx = tx - p.x, dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      p.angle = Math.atan2(dy, dx);
      const stepLen = p.speed * dt;
      if (d > Math.max(12, stepLen)) {
        p.x += dx / d * stepLen;
        p.y += dy / d * stepLen;
        continue;
      }
      p.done = true;
      if (p.kind === 'fling') {
        this._lay({ kind: 'weapon', item: p.item, owner: p.owner }, p.tx, p.ty, 0);
        continue;
      }
      const a = p.from, t = p.to, alive = t.fate === 'fight';
      if (p.kind === 'rock') {
        // камень с трибун оглушает, как молот
        if (alive) {
          t.stunT = Math.max(t.stunT || 0, EVENTS.rock.stun);
          t.dazed = true;
          t.fleeT = 0;
          t.target = null;
          this._emit('rock', { login: t.login, x: t.x, y: t.y });
        }
        continue;
      }
      if (p.kind === 'spear') {
        const mult = (WEAPON_TYPES[p.item.type] || WEAPON_TYPES.spear).throw || 1;
        if (alive && a.fate === 'fight') this._attack(a, t, { mult, ranged: true, weapon: p.item, weaponOf: p.owner });
        this._lay({ kind: 'weapon', item: p.item, owner: p.owner }, t.x, t.y + 8, 30);
      } else {
        if (alive) this._net(a, t);
        if (this.random() < NET.tear && a.nets > 0) {
          a.nets = 0;
          const home = this._homeOf(a.netOf);
          if (home) home.nets = 0;
          this._emit('nettear', { login: a.login, x: t.x, y: t.y });
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }

  // случайные события: лев выходит из ворот в назначенную секунду; ближе к концу с трибун летит камень
  _stepEvents(dt, standing) {
    const h = this.happen;
    if (!h || this.endIn !== null) return;
    h.t += dt;
    if (h.lionAt !== null && h.t >= h.lionAt) {
      h.lionAt = null;
      this._eventLion(standing);
    }
    if (!h.rock) return;
    const people = standing.filter((g) => !g.lion);
    const late = this.duel ? people.some((g) => g.hp <= maxHp(g) / 2) : people.length <= EVENTS.rock.few;
    if (h.rockIn === null && late && people.length >= 2) {
      h.rockIn = EVENTS.rock.delay[0] + this.random() * (EVENTS.rock.delay[1] - EVENTS.rock.delay[0]);
    }
    if (h.rockIn === null) return;
    h.rockIn -= dt;
    if (h.rockIn > 0) return;
    h.rock = false;
    // в парагона камнем не попасть — его не оглушить
    const aims = people.filter((g) => g !== this.boss && g.fate === 'fight');
    if (!aims.length) return;
    const t = aims[Math.floor(this.random() * aims.length)];
    const left = t.x < ARENA.cx, x = left ? 24 : 896;
    this.projectiles.push({ kind: 'rock', from: null, to: t, x, y: t.y - 70, angle: 0, speed: EVENTS.rock.speed });
    this._emit('throw', { login: null, kind: 'rock', x, y: t.y - 70 });
  }

  // лев из ворот: сильнее среднего бойца на арене, дерётся со всеми
  _eventLion(standing) {
    const people = standing.filter((g) => !g.lion);
    if (!people.length) return;
    let dps = 0, ehp = 0;
    for (const g of people) {
      const p = powerOf(g);
      dps += p.dps / people.length;
      ehp += p.ehp * Math.max(0.1, Math.min(1, g.hp / maxHp(g))) / people.length;
    }
    const lion = Object.assign(newGladiator('lion-gate', 'Лев', '#c98a3e', 0), PIT.lion, { lion: true,
      weapon: { kind: 'weapon', type: 'claws', rarity: 'common', sharp: 0 }, points: 0 });
    const one = powerOf(lion);
    lion.might = Math.max(PIT.might[0], Math.min(PIT.might[1], Math.sqrt(EVENTS.lion.might * dps * ehp / (one.dps * one.ehp))));
    lion.hp = maxHp(lion);
    this._prepFighter(lion);
    lion.x = ARENA.cx;
    lion.y = ARENA_WALL.base + 24;
    this.fighters.push(lion);
    this._line('Из ворот выходит лев!', 'pit');
    this._emit('lion', { x: lion.x, y: lion.y });
  }

  // вещь ложится на песок рядом с точкой (spread — разброс)
  _lay(it, x, y, spread) {
    it.x = x + (this.random() - 0.5) * spread;
    it.y = y + (this.random() - 0.5) * spread * 0.4;
    clampToArena(it, 30);
    this.ground.push(it);
  }

  // упал или погиб — всё из рук падает рядом
  _dropAll(g) {
    if (g.lion) return;
    if (g.weapon) this._lay({ kind: 'weapon', item: g.weapon, owner: g.weaponOf || g.login }, g.x, g.y + 8, 40);
    if (g.shield) this._lay({ kind: 'shield', owner: g.shieldOf || g.login }, g.x, g.y + 8, 40);
    if (g.nets > 0) this._lay({ kind: 'net', owner: g.netOf || g.login }, g.x, g.y + 8, 40);
    g.weapon = null;
    g.shield = false;
    g.nets = 0;
    g.sand = 0;
  }

  // трезубец выбивает оружие: оно летит прочь от ударившего и падает на песок
  _fling(d, a) {
    const away = Math.atan2(d.y - a.y, d.x - a.x) + (this.random() - 0.5) * 1.2;
    const far = GROUND.fling[0] + this.random() * (GROUND.fling[1] - GROUND.fling[0]);
    const spot = { x: d.x + Math.cos(away) * far, y: d.y + Math.sin(away) * far * 0.6 };
    clampToArena(spot, 30);
    d.lost = { item: d.weapon, rating: this._ratingWith(d, d.weapon) };
    this.projectiles.push({ kind: 'fling', item: d.weapon, owner: d.weaponOf || d.login, x: d.x, y: d.y - 30, tx: spot.x,
      ty: spot.y, speed: GROUND.flingSpeed, angle: 0 });
    d.weapon = null;
    d.goFor = null;
    this._emit('disarm', { login: d.login, x: d.x, y: d.y, by: a.login });
  }

  // своё снаряжение владельца (во время боя); owner — логин
  _homeOf(owner) {
    const o = owner && this.members.get(owner);
    return o ? o.home : null;
  }

  // замах на экране: hit — удар, throw — бросок копья, toss — бросок сети или мешка, disarm — рывок трезубцем
  // critSwing — замах кончился критом (только для рисунка: у онна-муся свой удар на крит); двуручник рубит нескольких
  // за один замах — замах перезапускается на каждого, крит любого из них не сбрасывается
  _startSwing(g, anim, length = 0) {
    if (!(g.anim === anim && g.swing > 0 && g.swing === g.swingMax)) g.critSwing = false;
    g.anim = anim;
    g.animType = g.weapon ? g.weapon.type : 'fists';
    g.swingMax = length || typeOf(g).anim || 0.3;
    g.swing = g.swingMax;
  }

  // сила бойца с этим оружием в руках: урон в секунду × живучесть (без корня, как в мощи, — чтобы «вдвое хуже»
  // значило вдвое меньше урона)
  _ratingWith(g, item) {
    const p = powerOf(Object.assign({}, g, { weapon: item }));
    return p.dps * p.ehp;
  }

  // за чем бежать: остался без оружия — к ближайшему, что не хуже прежнего хотя бы вдвое (своё — всегда);
  // иначе иногда — к вещи получше своей, если до неё вдвое ближе, чем до ближайшего врага
  _seekGround(g, standing, dt) {
    if (g.goFor && !this.ground.includes(g.goFor)) g.goFor = null;
    if (!g.goFor && !g.weapon && g.lost) {
      // своё брошенное копьё ещё в полёте — ждём, пока упадёт, а не хватаем что попало рядом. На песке своё
      // ценится в GROUND.own раз ближе: чужое берут, только если оно намного ближе
      const flying = this.projectiles.some((p) => p.item === g.lost.item);
      let best = null, bestD = Infinity;
      for (const it of flying ? [] : this.ground) {
        if (it.kind !== 'weapon') continue;
        if (it.item !== g.lost.item && this._ratingWith(g, it.item) < g.lost.rating * GROUND.half) continue;
        const d = Math.hypot(it.x - g.x, it.y - g.y) / (it.item === g.lost.item ? GROUND.own : 1);
        if (d < bestD) {
          best = it;
          bestD = d;
        }
      }
      g.goFor = best;
    }
    // вторая рука пуста — щит, сеть или мешок ищут чаще и идут за ними смелее
    if (!g.goFor && !g.lion && offhandFree(g) && this.random() < dt * GROUND.offhand) {
      let enemy = Infinity, best = null, bestD = Infinity;
      for (const o of standing) {
        if (o.fate === 'fight' && this._enemy(g, o)) enemy = Math.min(enemy, Math.hypot(o.x - g.x, o.y - g.y));
      }
      for (const it of this.ground) {
        if (it.kind === 'weapon') continue;
        const d = Math.hypot(it.x - g.x, it.y - g.y);
        if (d < bestD && (d <= enemy || d <= GROUND.near)) {
          best = it;
          bestD = d;
        }
      }
      g.goFor = best;
    }
    if (!g.goFor && this.ground.length && this.random() < dt * GROUND.chance) {
      let enemy = Infinity;
      for (const o of standing) {
        if (o.fate === 'fight' && this._enemy(g, o)) enemy = Math.min(enemy, Math.hypot(o.x - g.x, o.y - g.y));
      }
      const mine = this._ratingWith(g, g.weapon);
      let best = null, bestD = Infinity;
      for (const it of this.ground) {
        const d = Math.hypot(it.x - g.x, it.y - g.y);
        if (d * GROUND.closer > enemy || d >= bestD) continue;
        if (it.kind === 'weapon' ? this._ratingWith(g, it.item) < mine * GROUND.better : !offhandFree(g)) continue;
        best = it;
        bestD = d;
      }
      g.goFor = best;
    }
    const it = g.goFor;
    if (!it) return false;
    if (this._walkTo(g, it.x, it.y, dt) <= GROUND.reach) this._pick(g, it);
    return true;
  }

  _pick(g, it) {
    g.goFor = null;
    if (it.kind !== 'weapon' && !offhandFree(g)) return;
    this.ground.splice(this.ground.indexOf(it), 1);
    if (it.kind === 'weapon') {
      // то, что было в руках, — на песок, на его место
      if (g.weapon) this._lay({ kind: 'weapon', item: g.weapon, owner: g.weaponOf || g.login }, g.x, g.y + 8, 10);
      g.weapon = it.item;
      g.weaponOf = it.owner;
      g.lost = null;
      if (it.item.type === 'spear') g.spearCool = SPEAR.cool;
    } else if (it.kind === 'shield') {
      g.shield = true;
      g.shieldOf = it.owner;
    } else if (it.kind === 'net') {
      g.nets = 1;
      g.netOf = it.owner;
      g.netCool = 0;
    }
    this._emit('pickup', { login: g.login, x: g.x, y: g.y, kind: it.kind });
  }

  _net(a, t) {
    if (this.random() < dodgeOf(t)) {
      this._emit('miss', { x: t.x, y: t.y, login: t.login });
      return;
    }
    // парагона в его испытании сеть не держит
    if (t === this.boss) {
      this._emit('miss', { x: t.x, y: t.y, login: t.login });
      return;
    }
    if (this._blocked(t)) return;
    t.stunT = NET.stun;
    t.dazed = false;
    t.fleeT = 0;
    t.target = null;
    t.flash = 0.18;
    if (a.fate === 'fight') {
      a.target = t;
      a.retarget = NET.focus;
      a.hunt = t;
      a.fleeT = 0;
    }
    this._emit('stun', { login: t.login, x: t.x, y: t.y, from: a.login });
  }

  // щит: шанс отбить любой удар, при отбитии иногда ломается (секира раскалывает его куда чаще)
  _blocked(d, crit = false, a = null) {
    if (!shieldUp(d) || d.stunT > 0 || this.random() >= SHIELD.block) return false;
    this._emit('block', { login: d.login, x: d.x, y: d.y, crit, from: a ? a.login : null });
    const axe = a && typeOf(a).shieldBreak;
    if (this.random() < (axe || SHIELD.breaks * (crit ? SHIELD.critBreaks : 1))) {
      d.shield = false;
      const home = this._homeOf(d.shieldOf);
      if (home) home.shield = false;
      this._emit('shieldbreak', { login: d.login, x: d.x, y: d.y, axe: Boolean(axe) });
    }
    return true;
  }

  // двуручник бьёт всех перед собой в пределах досягаемости
  _swing(a, t, fighting) {
    // парагон в испытании любым оружием задевает всех перед собой, как двуручником
    const cleave = typeOf(a).cleave || (a === this.boss ? WEAPON_TYPES.greatsword.cleave : null);
    if (!cleave) {
      this._attack(a, t);
      return;
    }
    // сектор в arc градусов в сторону цели, длиной в полтора маха
    const reach = reachOf(a) * cleave.reach, aim = Math.atan2(t.y - a.y, t.x - a.x), half = cleave.arc / 2 * Math.PI / 180;
    const inArc = (v) => {
      const d = Math.hypot(v.x - a.x, v.y - a.y);
      if (d > reach) return false;
      if (d < 1) return true;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(v.y - a.y, v.x - a.x) - aim), Math.cos(Math.atan2(v.y - a.y, v.x - a.x) - aim)));
      return off <= half;
    };
    const victims = fighting.filter((v) => this._enemy(a, v) && v.fate === 'fight' && (v === t || inArc(v)));
    for (const v of victims) if (v.fate === 'fight') this._attack(a, v);
  }

  // weapon — чем бьют, если не тем, что в руках (брошенное копьё уже не в руках)
  _attack(a, d, { mult = 1, ranged = false, weapon = null, weaponOf = null } = {}) {
    const w = weapon ? Object.assign({}, a, { weapon }) : a, type = typeOf(w);
    const hand = w.weapon ? w.weapon.type : a.lion ? 'claws' : 'fists';
    if (!ranged) {
      this._startSwing(a, 'hit');
      a.jab = (a.jab || 0) + 1;
      // копьё метают только после того, как сам хоть раз ударил врага в этом бою
      a.struck = true;
    }
    const stunned = d.stunT > 0;
    // брошенное копьё промахивается чаще (и по запутанному в сети), зато чаще критует; молот и ослеплённый — мажут чаще
    const spear = ranged && type.throw;
    if (this.random() < (stunned ? 0 : dodgeOf(d)) + (spear ? SPEAR.miss : 0) + (type.miss || 0)
      ) {
      this._emit('miss', { x: d.x, y: d.y, login: d.login, from: a.login, weapon: hand, ranged });
      return;
    }
    // крит решается до щита: отбитый крит бьёт по щиту сильнее
    const crit = this.random() < critOf(w) * (spear ? SPEAR.critMult : 1);
    if (crit && !ranged) a.critSwing = true;
    if (this._blocked(d, crit, w)) return;
    // копьё пробивает часть брони, а брошенное — бо́льшую часть
    const pierce = (ranged ? type.throwPierce : type.pierce) || 0;
    const armor = armorOf(d) * (1 - pierce);
    let dmg = damageOf(w) * mult * (1 + SPREAD * (2 * this.random() - 1)) * (crit ? critHitOf(w) : 1) * (1 - armor);
    dmg = Math.max(1, Math.round(dmg));
    d.hp -= dmg;
    d.flash = 0.18;
    a.dealt += dmg;
    if (!a.lion) a.hitsNow = (a.hitsNow || 0) + 1;
    this._emit('hit', { x: d.x, y: d.y, amount: dmg, crit, login: d.login, from: a.login, ranged, weapon: hand,
      skin: w.weapon && w.weapon.skin || null });
    if (d.hp <= 0) {
      this._knockOut(d, a, crit, weapon ? { item: weapon, owner: weaponOf } : null);
      return;
    }
    // молот оглушает (парагона — нет), трезубец выбивает оружие из рук
    if (type.stun && d !== this.boss && this.random() < type.stun.chance) {
      d.stunT = Math.max(d.stunT || 0, type.stun.time);
      d.dazed = true;
      d.fleeT = 0;
      d.target = null;
      this._emit('daze', { login: d.login, x: d.x, y: d.y });
    }
    if (type.disarm && d.weapon && !d.lion && d !== this.boss && this.random() < type.disarm) {
      this._fling(d, a);
      this._startSwing(a, 'disarm');
      // выбитый из рук на daze секунд тупит и стоит на месте, а уже потом бежит за оружием
      if (type.daze) {
        d.stunT = Math.max(d.stunT || 0, type.daze);
        d.dazed = true;
        d.fleeT = 0;
        d.target = null;
        d.goFor = null;
        this._emit('daze', { login: d.login, x: d.x, y: d.y });
      }
    }
    // парагона в испытании кровь не берёт
    if (d !== this.boss && (crit && this.random() < BLEED.chance || type.bleed && this.random() < type.bleed)) {
      if (!(d.bleedT > 0)) this._emit('bleed', { login: d.login, x: d.x, y: d.y });
      d.bleedT = BLEED.time;
      d.bledBy = a;
    }
    // от крита на время убегает (не на дуэлях; парагон и тот, кто добивает пойманного в сеть, — не бегут)
    if (crit && !d.lion && !this.duel && d !== this.boss && !(d.hunt && d.hunt.fate === 'fight')
      && this.random() < FLEE.critChance) this._flee(d, FLEE.critTime[0] + this.random() * FLEE.critTime[1], 'crit');
    // ударили сбоку — может развернуться на обидчика
    else if (d.target !== a && !(d.fleeT > 0) && this.random() < REVENGE) {
      d.target = a;
      d.retarget = RETARGET[0] + this.random() * RETARGET[1];
    }
  }

  // thrown — чем добили, если не тем, что в руках (брошенное копьё): оно и качается
  _knockOut(d, a, crit = false, thrown = null) {
    const hpMax = maxHp(d);
    // лев погибает всегда; от лап льва гибнут вдвое чаще
    // в бою насмерть и павший в своём испытании парагон гибнут всегда, на дуэли — никогда
    const chance = d.lion ? 1 : this.duel ? (this.duel.death ? 1 : 0) : d === this.boss ? 1
      : deathChance(this.settings.death / 100, -d.hp, hpMax) * (a.lion ? PIT.deathMult : 1)
        * (d.bleedT > 0 ? BLEED.deathMult : 1) * (crit ? CRIT_KILL : 1);
    let dead = Boolean(d.lion) || chance > 0 && this.random() < (chance >= 1 ? 1 : Math.min(0.95, chance));
    // божественный амулет забирает смерть на себя и рассыпается — но не у павшего в своём испытании парагона
    const saved = dead && !d.lion && d.amulet && d !== this.boss && !(this.duel && this.duel.death);
    if (saved) {
      dead = false;
      d.amulet = false;
      d.savedNow = true;
    }
    d.fate = dead ? 'dead' : 'down';
    d.by = a.name;
    d.bleedT = 0;
    d.stunT = 0;
    d.windup = null;
    this._dropAll(d);
    d.hp = dead ? 0 : Math.max(1, Math.round(hpMax * BEATEN_HP));
    a.kosNow++;
    if (dead) a.killsNow++;
    // погиб тот, кого ждёт бой насмерть (или кому сделали вызов), — бой отменяется
    if (dead && !d.lion) this._cancelDeathmatch(d);
    if (dead && !d.lion && !a.lion) {
      a.slainNow = (a.slainNow || 0) + 1;
      // красный череп: до конца этого раунда и весь следующий; новое убийство обновляет срок
      a.skull = SKULL.rounds;
    }
    // свалил гладиатора с огоньком (серия боёв без падений) — большая награда
    if (!d.lion && !a.lion && (d.streak || 0) >= FLAME.streak) {
      a.flameNow = (a.flameNow || 0) + 1;
      this._line(a.name + ' гасит огонёк ' + d.name, 'flame');
    }
    if (dead && !d.lion && !a.lion) this._bless(a, thrown);
    a.target = null;
    if (d.lion) this._line(a.name + ' сражает льва', 'pit');
    else if (a.lion) this._line((dead ? 'Лев растерзал ' : 'Лев повалил ') + d.name, dead ? 'death' : 'down');
    else if (dead) this._line(a.name + ' убивает ' + d.name, 'death');
    else if (saved) this._line('Амулет спас ' + d.name + ' от смерти', 'divine');
    else this._line(a.name + ' валит ' + d.name, 'down');
    this._emit('down', { login: d.login, fate: d.fate, x: d.x, y: d.y, by: a.login, lion: Boolean(d.lion), saved });
    this._checkEnd();
  }

  // убил гладиатора насмерть — одна легендарная вещь становится божественной: сперва оружие, потом случайный доспех.
  // Убил чужим оружием — оружие (ни чужое, ни своё) не качается, только доспех
  // Добил своим брошенным копьём — качается оно, хоть уже и не в руках.
  // Вещь меняется на месте: где бы она ни была (в руках, в полёте, на песке, в своём снаряжении), она уже божественная
  _bless(g, thrown = null) {
    const held = thrown ? thrown.item : g.weapon, owner = thrown ? thrown.owner : g.weaponOf || g.login;
    let slot = null;
    if (held && held.rarity === 'legendary' && (owner || g.login) === g.login) slot = 'weapon';
    else {
      const armor = SLOT_IDS.filter((id) => g.gear && g.gear[id] && g.gear[id].rarity === 'legendary');
      if (armor.length) slot = armor[Math.floor(this.random() * armor.length)];
    }
    if (!slot) return;
    const item = slot === 'weapon' ? held : g.gear[slot];
    if (slot === 'weapon') item.rarity = DIVINE.id;
    else {
      item.rarity = DIVINE.id;
      if (!item.stat) item.stat = STATS[Math.floor(this.random() * STATS.length)].id;
    }
    this._line(g.name + (slot === 'weapon' ? ' — божественное оружие' : ' — божественный доспех'), 'divine');
    this._emit('divine', { login: g.login, x: g.x, y: g.y, slot });
  }

  _checkEnd() {
    if (this.state !== 'battle' || this.endIn !== null) return;
    // лев, вышедший из ворот, в счёт не идёт: бой кончается, как обычно
    const standing = this.mode === 'pit' ? this._standing() : this._standing().filter((g) => !g.lion);
    const boss = this.boss;
    // лев из ворот ещё на ногах — бой идёт, пока не падёт он или все гладиаторы (парагон — пока сам на ногах)
    if (this.mode !== 'pit' && standing.length && this._standing().some((g) => g.lion) && !(boss && !standing.includes(boss))) {
      return;
    }
    const over = this.mode === 'pit' ? !standing.some((g) => g.lion) || !standing.some((g) => !g.lion)
      : boss ? !standing.includes(boss) || standing.every((g) => g === boss)
        : this.mode === 'teams' ? new Set(standing.map((g) => g.team)).size <= 1
          : this.duel ? !standing.some((g) => this.duel.left.includes(g)) || !standing.some((g) => this.duel.right.includes(g))
            : standing.length <= 1;
    if (!over) return;
    this.endIn = END_DELAY;
    // парагон выстоял против всех — триумф прямо на арене: фанфары и конфетти с трибун
    if (boss && standing.length === 1 && standing[0] === boss) {
      this.endIn = TRIUMPH_TIME;
      boss.triumph = true;
      this._line(boss.name + ' выстоял против всех — триумф!', 'paragon');
      this._emit('triumph', { login: boss.login, x: boss.x, y: boss.y });
    }
    this._anthem(standing, boss);
  }

  // победная музыка личного скина: один на арене — с огоньком (после этого боя), если с этим огоньком ещё не играла,
  // или парагон выстоял против всех. Ждём её до конца, победитель вскидывает руки
  _anthem(standing, boss) {
    const g = standing.length === 1 ? standing[0] : null, kind = g && OWN_SKINS[g.login], time = kind && ANTHEMS[kind];
    if (!time || this.mode === 'pit' || this.mode === 'teams' && !boss) return;
    const flame = !boss && (g.streak || 0) + 1 >= FLAME.streak && !g.anthem;
    if (!(boss && g === boss) && !flame) return;
    if (flame) g.anthem = true;
    g.triumph = true;
    this.endIn = Math.max(this.endIn, time + 0.6);
    this._emit('anthem', { login: g.login, kind, x: g.x, y: g.y });
  }

  _endBattle() {
    // всё оружие и вещи возвращаются владельцам — кроме расколотых щитов, порванных сетей и брошенного песка
    for (const g of this.fighters) {
      if (!g.home) continue;
      Object.assign(g, { weapon: g.home.weapon, shield: g.home.shield, nets: g.home.nets, sand: g.home.sand });
      g.home = null;
    }
    this.ground = [];
    const pit = this.mode === 'pit', people = this.fighters.filter((g) => !g.lion);
    const lions = this.fighters.filter((g) => g.lion);
    const n = people.length, bonus = crowdBonus(n), standing = this._standing().filter((g) => !g.lion);
    const duel = this.duel;
    let winner = null, winners = [];
    if (duel) {
      // побеждает сторона, у которой больше стоящих на ногах; поровну — у кого больше здоровья
      const score = (list) => list.reduce((sum, g) => sum + (g.fate === 'fight' ? 1000 + g.hp / maxHp(g) : 0), 0);
      winners = score(duel.left) >= score(duel.right) ? duel.left : duel.right;
      winner = winners[0];
      duel.winners = winners;
    }
    const teams = this.mode === 'teams';
    const champion = duel ? winner : !pit && !this.boss && !teams && standing.length === 1 ? standing[0] : null;
    // стенка: побеждает команда, у которой больше стоящих на ногах (поровну — у кого больше здоровья); ничья — никто
    let winTeam = null;
    if (teams) {
      const score = (team) => standing.filter((g) => g.team === team)
        .reduce((sum, g) => sum + 1000 + g.hp / maxHp(g), 0);
      const red = score('red'), blue = score('blue');
      winTeam = red > blue ? 'red' : blue > red ? 'blue' : null;
    }
    const rows = [];
    for (const g of people) {
      const fate = g.fate;
      g.fights++;
      g.kos += g.kosNow;
      g.kills += g.killsNow;
      let xp = 0, coins = 0;
      if (duel) {
        // дуэль: обоим много опыта, победителю — монеты за ставки против него; в бою насмерть победителю ещё и
        // большая награда за уровень поверженного, а проигравшему ничего — он всё равно гибнет (14.12, автор)
        xp = duel.death && !winners.includes(g) ? 0 : DUEL.xp;
        if (winners.includes(g)) {
          coins = DUEL.perBet * this.betsOn(duel.left.includes(g) ? 2 : 1);
          g.wins++;
          if (duel.death) {
            const loser = (duel.left.includes(g) ? duel.right : duel.left)[0];
            xp += DEATHMATCH.base.xp + DEATHMATCH.perLevel.xp * loser.level;
            coins += DEATHMATCH.base.coins + DEATHMATCH.perLevel.coins * loser.level;
          }
        }
      } else if (g === this.boss) {
        // парагон после боя всё равно начинает заново — опыт и монеты ему ни к чему
        if (fate === 'fight') g.wins++;
      } else if (this.boss && fate !== 'dead') {
        // выстоял против парагона — много опыта
        const r = fate === 'fight' ? PARAGON.reward.standing : PARAGON.reward.beaten;
        xp = r.xp + PARAGON.reward.perKo.xp * g.kosNow;
        coins = r.coins + PARAGON.reward.perKo.coins * g.kosNow;
        if (fate === 'fight') g.wins++;
      } else if (pit && fate !== 'dead') {
        // выжил в яме — много опыта и золота
        const r = fate === 'fight' ? PIT.reward.standing : PIT.reward.beaten;
        xp = Math.round((r.xp + PIT.reward.perKo.xp * g.kosNow) * bonus);
        coins = Math.round((r.coins + PIT.reward.perKo.coins * g.kosNow) * bonus);
        if (fate === 'fight') g.wins++;
      } else if (teams && fate !== 'dead') {
        const side = g.team === winTeam ? TEAMS.reward.win : TEAMS.reward.lose;
        const r = fate === 'fight' ? side.standing : side.beaten;
        xp = Math.round((r.xp + TEAMS.reward.perKo.xp * g.kosNow) * bonus);
        coins = Math.round((r.coins + TEAMS.reward.perKo.coins * g.kosNow) * bonus);
        if (g.team === winTeam) g.wins++;
      } else if (fate === 'fight' || fate === 'down') {
        const r = fate === 'fight' ? REWARD.standing : REWARD.beaten;
        const mult = bonus * (g === champion ? REWARD.champion : 1);
        xp = Math.round((r.xp + r.xpPerKo * g.kosNow) * mult);
        coins = Math.round((r.coins + r.coinsPerKo * g.kosNow) * mult);
        if (fate === 'fight') g.wins++;
      }
      // за каждый удар по врагу и за каждого убитого насмерть гладиатора — сверху, если выжил (парагону ни к чему — он
      // начинает заново)
      if (fate !== 'dead' && g !== this.boss) {
        xp += Math.round(HIT_REWARD.xp * (g.hitsNow || 0)) + KILL_REWARD.xp * (g.slainNow || 0)
          + FLAME.reward.xp * (g.flameNow || 0);
        coins += Math.round(HIT_REWARD.coins * (g.hitsNow || 0)) + KILL_REWARD.coins * (g.slainNow || 0)
          + FLAME.reward.coins * (g.flameNow || 0);
      }
      // серия боёв без падений: устоял — +1, упал (или проиграл дуэль) — с нуля
      g.streak = fate === 'fight' && !(duel && !winners.includes(g)) ? (g.streak || 0) + 1 : 0;
      // огонёк погас — победная музыка с новым огоньком снова сыграет
      if (g.streak < FLAME.streak) g.anthem = false;
      if (g.streak === FLAME.streak) this._line(g.name + ' — ' + FLAME.streak + ' боя без падений, горит огонёк!', 'flame');
      const row = { login: g.login, name: g.name, color: g.color, fate, xp, coins, kos: g.kosNow, kills: g.killsNow, slain: g.slainNow || 0,
        flames: g.flameNow || 0,
        hits: g.hitsNow || 0, team: g.team || null,
        by: g.by, level: g.level, ups: 0, saved: Boolean(g.savedNow) };
      g.savedNow = false;
      if (fate === 'dead') {
        this.roster.bury(g, g.by, this.now());
        this.members.delete(g.login);
      } else {
        g.coins += coins;
        row.ups = this._gainXp(g, xp);
        row.level = g.level;
        g.fate = null;
        g.target = null;
        // раны после боя не остаются; писал в чат — на тренировку, молчал AFK_ROUNDS раундов — на скамью
        g.hp = maxHp(g);
        const active = this.isActive(g);
        this._arrive(g, !active ? 'rest' : 'train');
        g.afk = !active;
        this.roster.put(g);
      }
      rows.push(row);
    }
    // парагон: как бы ни кончился бой, получает парагон и начинает с нуля, как после смерти
    const boss = this.boss;
    let ascended = null;
    if (boss) {
      boss.might = 0;
      boss.hp = Math.min(boss.hp, maxHp(boss));
    }
    if (boss && boss.fate === 'dead') {
      // пал в испытании — погиб, но парагон за ним: напишет снова — начнёт с ним
      const paragon = (boss.paragon || 0) + 1;
      this.roster.paragons.set(boss.login, paragon);
      const row = rows.find((r) => r.login === boss.login);
      ascended = { login: boss.login, name: boss.name, paragon, stood: false, died: true };
      if (row) row.paragon = paragon;
      const flag = paragonFlag(paragon);
      this._line(boss.name + ' пал в испытании, но получает ' + (flag.red ? 'красный парагон ' : 'парагон ') + flag.n, 'paragon');
      this._emit('paragon', { login: boss.login, paragon });
    }
    if (boss && this.members.get(boss.login) === boss) {
      const fresh = newGladiator(boss.login, boss.name, boss.color, this.now(), (boss.paragon || 0) + 1);
      fresh.hp = maxHp(fresh);
      // выстоял против всех — начинает заново с божественным амулетом
      fresh.amulet = Boolean(boss.triumph);
      fresh.saidAt = boss.saidAt;
      this.members.set(boss.login, fresh);
      this._arrive(fresh, 'train');
      this.roster.put(fresh);
      this.cards = this.cards.filter((card) => card.login !== boss.login);
      const row = rows.find((r) => r.login === boss.login);
      ascended = { login: boss.login, name: boss.name, paragon: fresh.paragon, stood: Boolean(row && row.fate === 'fight'),
        amulet: fresh.amulet };
      if (row) {
        row.paragon = fresh.paragon;
        row.level = 1;
      }
      this._emit('paragon', { login: boss.login, paragon: fresh.paragon });
    }
    const order = { fight: 0, down: 1, dead: 2 };
    rows.sort((a, b) => order[a.fate] - order[b.fate] || b.kos - a.kos || b.xp - a.xp);
    let bettors = [];
    if (duel) {
      // угадавшим — монеты, без опыта
      const side = winners === duel.left ? 1 : 2;
      for (const [login, bet] of duel.bets) {
        const m = this.members.get(login);
        if (bet !== side || !m) continue;
        m.coins += DUEL.prize;
        this.roster.put(m);
        bettors.push({ login, name: m.name, color: m.color, coins: DUEL.prize });
      }
      const won = new Set(winners.map((g) => g.login));
      for (const row of rows) if (!won.has(row.login) && row.fate === 'fight') row.fate = 'down';
      rows.sort((a, b) => won.has(b.login) - won.has(a.login));
    }
    this.results = { champion: champion ? champion.login : null, winners: winners.map((g) => g.login), rows, fighters: n, ascended,
      mode: duel ? (duel.death ? 'deathmatch' : 'duel') : pit ? 'pit' : boss ? 'paragon' : teams ? 'teams' : 'ffa', winTeam, bettors, bets: duel ? [this.betsOn(1), this.betsOn(2)] : null,
      lions: lions.length, lionsDown: lions.filter((g) => g.fate !== 'fight').length };
    this.projectiles = [];
    this.ground = [];
    for (const g of this.members.values()) {
      // после боя сеть снова в руке, даже если её не успели подобрать
      g.netCool = 0;
      g.spearCool = 0;
      g.blindT = 0;
      g.dazed = false;
      g.lost = null;
      g.goFor = null;
      g.stunT = 0;
      g.team = null;
      g.bleedT = 0;
      g.bledBy = null;
      g.doomed = false;
    }
    this.roster.save();
    this.fighters = [];
    this.endIn = null;
    this.state = 'results';
    this.mode = null;
    this.duel = null;
    this.boss = null;
    this.early = false;
    this.timer = RESULTS_TIME;
    if (duel && duel.death) {
      this._line('Бой насмерть выиграл ' + winner.name + ', угадали ' + bettors.length, 'death');
    } else if (duel) {
      this._line('Дуэль ' + (winners.length > 1 ? 'выиграли ' : 'выиграл ') + sideName(winners) + ', угадали ' + bettors.length, 'duel');
    } else if (pit) {
      const won = this.results.lionsDown === lions.length;
      this._line(won ? 'Львы повержены!' : !standing.length ? 'Львы победили' : 'Время вышло — львы ушли',
        'pit');
    } else if (teams) {
      this._line(winTeam ? 'Стенку взяли ' + TEAMS.names[winTeam] + '!' : 'Стенка на стенку — ничья', 'teams');
    } else if (ascended) {
      this._line((ascended.stood ? ascended.name + ' выстоял' : 'Гладиаторы одолели ' + ascended.name) + ' — парагон '
        + ascended.paragon, 'paragon');
    } else if (champion) this._line(champion.name + ' — чемпион арены!', 'champion');
    else this._line('Время вышло — чемпиона нет', 'battle');
    this._emit('phase', { state: 'results' });
  }

  // --- такт ---

  step(dt) {
    if (this.state === 'stopped' || this.paused) return;
    dt = Math.max(0, Math.min(STEP_MAX, dt));
    this._carry += dt;
    while (this._carry >= TICK) {
      this._carry -= TICK;
      this._tick(TICK);
      if (this.state === 'stopped') return;
    }
  }

  _tick(dt) {
    this.clock += dt;
    if (this.challenge && this.clock >= this.challenge.until) {
      const c = this.challenge, to = this.members.get(c.to);
      this.challenge = null;
      this._line((to ? to.name : c.to) + ' не ответил на вызов — отказ', 'info');
      this._emit('challenge', { from: c.from, to: c.to, answer: 'no' });
    }
    this.cards = this.cards.filter((card) => card.until > this.clock && this.members.has(card.login));
    if (this.state === 'ludus' && !this._gachaOpen(0) && (this.spins.length || this.forging.length)) this._cancelQueues();
    this._stepGacha(dt);
    if (this.state === 'ludus' || this.state === 'results') this._stepLudus(dt);
    else if (this.state === 'battle') {
      this._stepBattle(dt);
      for (const g of this.members.values()) if (!g.fate) this._stroll(g, dt);
    }
    if (this.state === 'battle' && this.endIn !== null) {
      this.endIn -= dt;
      if (this.endIn <= 0) {
        this._endBattle();
        return;
      }
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.state === 'ludus') this._startBattle();
    else if (this.state === 'battle' && this.duel && this.duel.betting) this._duelFight();
    else if (this.state === 'battle') this._endBattle();
    else if (this.state === 'results') this.open();
  }

  // --- служебное ---

  _keep(g) {
    this.roster.put(g);
    this.roster.save();
  }

  _saveAll() {
    for (const g of this.members.values()) if (!g.fate) this.roster.put(g);
    this.roster.save();
  }

  _emit(type, data = {}) {
    const event = Object.assign({ id: ++this.eventId, type, at: this.clock }, data);
    this.events.push(event);
    if (this.events.length > EVENTS_MAX) this.events.splice(0, this.events.length - EVENTS_MAX);
    for (const listen of this.listeners) listen(event);
  }

  _line(text, kind) {
    this.lines.push({ id: ++this.lineId, text, kind, at: this.clock });
    if (this.lines.length > FEED_MAX) this.lines.shift();
  }
}

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
