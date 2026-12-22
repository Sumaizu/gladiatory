import { eq, no, ok, test } from './harness.js';
import { PlayTracker, chatEvent, chatNote, playNote, reportChat, reportPlay } from '../../site/js/stats.js';
import { clean, fromQuery, toQuery } from '../../site/js/config.js';
import { AGI_CAP, WEAPON_TYPES, CRIT_KILL, BLEED, dodgeOf, HP_PER_VIT, RUN_PER_AGI, runOf, TEAMS, DUEL, HIT_REWARD, KILL_REWARD, SKULL, FLAME, DEATHMATCH, EVENTS, paragonBoost, paragonFlag, WEAPON_MULT, forceOf, weaponMult, PIT, POINTS_PER_LEVEL, PARAGON, NET, SHIELD, ARMOR_CAP, DIVINE_ARMOR, GEAR_STAT, statOf, itemStat, HP_BASE, DODGE_PER_AGI, CRIT_HIT, CRIT_HIT_PER_AGI, critHitOf, SPEAR, armorOf, ratingOf, attackEvery, critOf, damageOf, reachOf, REWARD, START_COINS, START_POINTS, deathChance, maxHp,
  xpNeed } from '../../site/js/balance.js';
import { starOf } from '../../site/js/stars.js';
import { AFK_ROUNDS, END_DELAY, Game, MIN_FIGHTERS, RESULTS_TIME, ANTHEMS, Roster, SKIN_WEAPONS, newGladiator, plural, readableColor } from '../../site/js/engine.js';
import { ARENA, PLACES, POST_SPOTS, WARM_SPOTS, inArena } from '../../site/js/places.js';
import { DIVINE, OUTCOMES, PRICE, RARITIES, REFORGE, SHARPEN, TYPES, cleanItem, forgeSpin, rarityOf, sharpChance, SHOW_TIME, SPIN_TIME,
  spin, itemText, makeItem, RUSH, rushOf } from '../../site/js/gacha.js';

const SETTINGS = clean({ ludus: 60, battle: 90, death: 0 });

class Memory {
  constructor() {
    this.items = new Map();
  }

  getItem(key) {
    return this.items.has(key) ? this.items.get(key) : null;
  }

  setItem(key, value) {
    this.items.set(key, String(value));
  }
}

function rng(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function game(options = {}) {
  const g = new Game(Object.assign({}, SETTINGS, options.settings || {}), options.roster || new Roster(),
    { random: options.random || rng(7), now: () => 1000 });
  g.forceMode = 'mode' in options ? options.mode : 'ffa';
  g.open();
  return g;
}

// новички садятся на скамью и боя не видят — в тестах сразу отправляем их на песок
function join(g, ...names) {
  for (const name of names) g.feed(name, 'трен', { login: name.toLowerCase() });
  return names.map((name) => g.members.get(name.toLowerCase()));
}

function newcomers(g, ...names) {
  for (const name of names) g.feed(name, 'привет', { login: name.toLowerCase() });
  return names.map((name) => g.members.get(name.toLowerCase()));
}

function fight(g, limit = 600) {
  for (let i = 0; i < limit * 20 && g.state === 'battle'; i++) g.step(0.05);
}

test('настройки: границы и ссылка', () => {
  const s = clean({ ludus: 5, battle: 9999, death: -3, channel: 'https://twitch.tv/SumaiZu' });
  eq([s.ludus, s.battle, s.death, s.channel], [20, 600, 0, 'sumaizu']);
  eq(fromQuery(toQuery(s)), s);
  eq(toQuery(clean({})), '');
});

test('любое сообщение делает гладиатором', () => {
  const g = game();
  const [a] = join(g, 'Brutus');
  ok(a);
  eq([a.level, a.coins, a.points, a.hp], [1, START_COINS, START_POINTS, maxHp(a)]);
  eq(g.roster.size, 1);
  g.feed('Brutus', 'ещё раз', { login: 'brutus' });
  eq(g.members.size, 1);
});

test('боты и пустые ники не вступают', () => {
  const g = game();
  g.feed('Nightbot', 'привет', { login: 'nightbot' });
  g.feed('', '', {});
  eq(g.members.size, 0);
});

test('до старта сообщения не считаются', () => {
  const g = new Game(SETTINGS, new Roster());
  g.feed('Brutus', 'привет', { login: 'brutus' });
  eq(g.members.size, 0);
});

test('тёмный цвет чата заменяется на читаемый', () => {
  ok(readableColor('#000010', 'abc') !== '#000010');
  eq(readableColor('#FF8800', 'abc'), '#ff8800');
});

test('очки характеристик: сила, все, выносливость сразу даёт здоровье', () => {
  const g = game();
  const [a] = join(g, 'Brutus');
  g.feed('Brutus', 'сила', { login: 'brutus' });
  eq([a.str, a.points], [1, 2]);
  const before = a.hp;
  g.feed('Brutus', 'выносливость все', { login: 'brutus' });
  eq([a.vit, a.points], [2, 0]);
  eq(a.hp, before + 2 * HP_PER_VIT);
  g.feed('Brutus', 'лов 5', { login: 'brutus' });
  eq(a.agi, 0, 'без очков ничего не меняется');
});

test('новичок сразу идёт тренироваться', () => {
  const g = game();
  const [a] = newcomers(g, 'Brutus');
  eq(a.place, 'train');
});

test('на скамье в зоне отдыха гладиатор сидит, пока его не отправят', () => {
  const g = game();
  const [a, b] = newcomers(g, 'Brutus', 'Crixus');
  g.feed('Brutus', 'отдых', { login: 'brutus' });
  g.feed('Crixus', 'отдых', { login: 'crixus' });
  for (let i = 0; i < 20 * 20; i++) g.step(0.05);
  eq([a.place, a.pose, a.walking], ['rest', 'sit', false]);
  ok(a.seat !== b.seat, 'у каждого своё место');
  const spot = [a.x, a.y];
  for (let i = 0; i < 20 * 30; i++) g.step(0.05);
  eq([a.x, a.y], spot, 'не встаёт сам');
});

test('лазарета нет: в лудусе раны не лечатся, а после боя у всех полное здоровье', () => {
  const g = game();
  const [a] = join(g, 'Brutus', 'Crixus');
  a.hp = 30;
  for (let i = 0; i < 20 * 30; i++) g.step(0.05);
  eq(a.hp, 30, 'в лудусе само не заживает');
  g.next();
  fight(g);
  for (const m of g.members.values()) eq(m.hp, maxHp(m), m.name);
});

test('команды «лазарет» нет — раненых уносят туда сами после боя', () => {
  const g = game();
  const [a] = newcomers(g, 'Brutus');
  a.hp = 30;
  g.feed('Brutus', 'лазарет', { login: 'brutus' });
  eq(a.place, 'train');
});


test('афк: молчал ' + AFK_ROUNDS + ' раунда — после боя на скамью, а кто писал — на тренировку', () => {
  const g = game({ settings: { ludus: 20, battle: 20, death: 0 } });
  const [afk, b, c] = join(g, 'Afk', 'B', 'C');
  const round = () => {
    for (const m of [b, c]) if (g.members.has(m.login)) g.feed(m.name, 'трен', { login: m.login });
    g.next();
    fight(g);
  };
  // в первом раунде Afk ещё писал (вступил) — после боя он в деле
  round();
  ok(g.isActive(afk));
  no(afk.place === 'rest');
  // ещё два раунда молчит — но первый раунд пока среди последних трёх
  g.next();
  round();
  g.next();
  round();
  ok(g.isActive(afk));
  g.next();
  round();
  no(g.isActive(afk), 'Afk молчал ' + AFK_ROUNDS + ' раунда');
  ok(g.isActive(b), 'B писал');
  eq(afk.place, 'rest');
  ok(afk.afk);
  eq(b.place, 'train');
  // афк написал хоть что-то — встаёт со скамьи
  g.feed('Afk', 'привет', { login: 'afk' });
  eq(afk.place, 'train');
  no(afk.afk);
});

test('на трибуне мест не хватило — отдыхающие стоят в ряд у левой стены', () => {
  const g = game();
  const seats = PLACES.rest.seats.length, names = Array.from({ length: seats + 3 }, (_, i) => 'R' + i);
  for (const name of names) g.feed(name, 'отдых', { login: name.toLowerCase() });
  for (let i = 0; i < 20 * 30; i++) g.step(0.05);
  const all = [...g.members.values()];
  eq(all.filter((m) => m.pose === 'sit').length, seats);
  const line = all.filter((m) => m.seat >= seats);
  eq(line.length, 3);
  for (const m of line) {
    ok(PLACES.rest.line.some((s) => s.x === m.x && s.y === m.y), 'стоит на месте у стены');
    eq(m.pose, null);
  }
});

test('трибуна и стена заняты — дольше всех молчащий неактивный уходит в ворота, пока снова не напишет', () => {
  const g = game();
  const places = PLACES.rest.seats.length + PLACES.rest.line.length;
  const names = Array.from({ length: places }, (_, i) => 'R' + i);
  for (const name of names) g.feed(name, 'отдых', { login: name.toLowerCase() });
  for (let i = 0; i < 20 * 30; i++) g.step(0.05);
  // все давно молчат, а R5 — дольше всех
  for (const m of g.members.values()) m.saidAt = -100;
  g.members.get('r5').saidAt = -500;
  g.feed('Новичок', 'отдых', { login: 'new' });
  const old = g.members.get('r5');
  ok(old.leaving, 'R5 уходит');
  ok(g.members.get('new').seat !== null, 'новичку досталось его место');
  for (let i = 0; i < 20 * 20 && g.members.has('r5'); i++) g.step(0.05);
  no(g.members.has('r5'), 'дошёл до ворот и ушёл');
  ok(g.roster.get('r5'), 'прогресс сохранён');
  eq(g.members.size, places);
  g.feed('R5', 'привет', { login: 'r5' });
  ok(g.members.has('r5'), 'написал — вернулся');
});

test('сам сел на скамью — болтовня в чате его не поднимает', () => {
  const g = game();
  const [a] = join(g, 'Brutus');
  g.feed('Brutus', 'отдых', { login: 'brutus' });
  g.feed('Brutus', 'привет', { login: 'brutus' });
  eq(a.place, 'rest');
});

test('оружие и доспех пока не продаются: команды ничего не делают', () => {
  const g = game();
  const [a] = join(g, 'Brutus');
  a.coins = 10000;
  g.feed('Brutus', 'оружие', { login: 'brutus' });
  g.feed('Brutus', 'доспех', { login: 'brutus' });
  eq([a.weapon, a.gear, a.coins], [null, { head: null, body: null, legs: null, feet: null }, 10000]);
});

test('бой не начнётся, пока гладиаторов меньше двух', () => {
  const g = game();
  join(g, 'Brutus');
  g.next();
  eq(g.state, 'ludus');
  ok(g.notice.includes(String(MIN_FIGHTERS)));
  join(g, 'Crixus');
  g.next();
  eq(g.state, 'battle');
  eq(g.notice, '');
});

test('лудус кончается сам и начинается бой; свободные очки сами не тратятся', () => {
  const g = game();
  const [a] = join(g, 'Brutus', 'Crixus');
  for (let i = 0; i < 20 * 61; i++) g.step(0.05);
  eq(g.state, 'battle');
  // за лудус на тренировке он подрос — очки копятся, но в характеристики сами не идут
  eq(a.points, START_POINTS + POINTS_PER_LEVEL * (a.level - 1));
  eq(a.str + a.agi + a.vit, 0);
});

test('бой: все на арене, внутри стен, дерутся до одного', () => {
  const g = game();
  const fighters = join(g, 'A', 'B', 'C', 'D', 'E', 'F');
  g.next();
  eq(g.fighters.length, 6);
  for (let i = 0; i < 100; i++) g.step(0.05);
  for (const f of fighters) ok(inArena(f.x, f.y), f.name + ' на арене');
  fight(g);
  eq(g.state, 'results');
  const r = g.results;
  eq(r.rows.length, 6);
  eq(r.rows.filter((row) => row.fate === 'fight').length, 1);
  ok(r.champion);
});

test('награды: чемпион больше всех, павшие — меньше, но тоже получают', () => {
  const g = game();
  join(g, 'A', 'B', 'C');
  g.next();
  fight(g);
  const rows = g.results.rows;
  const champ = rows.find((row) => row.login === g.results.champion);
  const beaten = rows.filter((row) => row.fate === 'down');
  ok(beaten.length === 2);
  for (const row of beaten) {
    ok(row.xp >= REWARD.beaten.xp && row.coins >= REWARD.beaten.coins);
    ok(champ.xp > row.xp);
  }
  eq(g.members.get(champ.login).wins, 1);
  for (const row of rows) eq(g.members.get(row.login).fights, 1);
});

test('при шансе гибели 100% проигравшие погибают и пропадают', () => {
  const memory = new Memory();
  const g = game({ settings: { death: 100 }, roster: new Roster(memory, 'k') });
  join(g, 'A', 'B', 'C', 'D');
  g.next();
  fight(g);
  const dead = g.results.rows.filter((row) => row.fate === 'dead');
  eq(dead.length, 3);
  for (const row of dead) {
    no(g.members.has(row.login), 'не в лудусе');
    eq(g.roster.get(row.login), null, 'стёрт из сохранения');
    ok(row.by, 'известно, кто убил');
  }
  eq(g.roster.fallen.length, 3);
  const saved = new Roster(memory, 'k');
  eq(saved.size, 1);
  eq(saved.fallen.length, 3);
});

test('погибший пишет снова — новый гладиатор 1 уровня', () => {
  const g = game({ settings: { death: 100 } });
  join(g, 'A', 'B');
  g.next();
  fight(g);
  const dead = g.results.rows.find((row) => row.fate === 'dead');
  g.feed(dead.name, 'я вернулся', { login: dead.login });
  const fresh = g.members.get(dead.login);
  eq([fresh.level, fresh.fights, fresh.coins], [1, 0, START_COINS]);
  ok(g.lines.some((line) => line.text.includes('заново')));
});

test('при шансе гибели 0% никто не гибнет', () => {
  const g = game();
  join(g, 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H');
  g.next();
  fight(g);
  eq(g.results.rows.filter((row) => row.fate === 'dead').length, 0);
});


test('кто пришёл во время боя, ждёт в лудусе и бьётся в следующем', () => {
  const g = game();
  join(g, 'A', 'B');
  g.next();
  const [late] = join(g, 'Late');
  eq(late.fate, null);
  eq(g.waiting, 1);
  g.feed('Late', 'трен', { login: 'late' });
  eq(late.place, 'train');
  no(g.fighters.includes(late));
  fight(g);
  eq(g.results.rows.length, 2);
  g.next();
  g.next();
  ok(g.fighters.includes(late));
});

test('итоги сменяются лудусом, раны не остаются', () => {
  const g = game();
  join(g, 'A', 'B', 'C');
  g.next();
  fight(g);
  for (let i = 0; i < 20 * (RESULTS_TIME + 1); i++) g.step(0.05);
  eq(g.state, 'ludus');
  for (const m of g.members.values()) {
    eq(m.hp, maxHp(m), 'после боя — полное здоровье');
    ok(m.place === 'train' || m.place === 'rest', m.place);
  }
});

test('время боя вышло — выстоявших несколько, чемпиона нет', () => {
  const g = game({ settings: { battle: 20 } });
  const all = join(g, 'A', 'B', 'C', 'D');
  for (const m of all) m.vit = 300;
  g.next();
  for (const m of all) m.hp = maxHp(m);
  fight(g, 25);
  eq(g.state, 'results');
  eq(g.results.champion, null);
  ok(g.results.rows.filter((row) => row.fate === 'fight').length >= 2);
});

test('сохранение: прогресс переживает перезапуск', () => {
  const memory = new Memory();
  const g = game({ roster: new Roster(memory, 'k') });
  const [a] = join(g, 'Brutus');
  a.coins = 500;
  a.weapon = { kind: 'weapon', rarity: 'epic', type: 'spear', sharp: 3 };
  a.shield = true;
  a.nets = 1;
  a.shield = false;
  g.feed('Brutus', 'сила 2', { login: 'brutus' });
  a.hp = maxHp(a) / 2;
  g.stop();
  const again = game({ roster: new Roster(memory, 'k') });
  const [b] = join(again, 'Brutus');
  eq([b.weapon, b.str, b.coins, b.shield, b.nets], [{ kind: 'weapon', rarity: 'epic', type: 'spear', sharp: 3 }, 2, 500,
    false, 1]);
  eq(b.hp, maxHp(b), 'вернулся в игру — здоровье полное');
});

test('сброс стирает всех', () => {
  const memory = new Memory();
  const g = game({ roster: new Roster(memory, 'k') });
  join(g, 'A', 'B');
  g.feed('Mod', '!сброс', { login: 'mod', mod: true });
  eq(g.members.size, 0);
  eq(new Roster(memory, 'k').size, 0);
});

test('команды модераторов: только модерам и при включённой настройке', () => {
  const g = game();
  join(g, 'A', 'B');
  g.feed('Viewer', '!пауза', { login: 'viewer' });
  no(g.paused);
  no(g.members.has('viewer'), 'команда не делает гладиатором');
  g.feed('Mod', '!пауза', { login: 'mod', mod: true });
  ok(g.paused);
  g.feed('Mod', '!пауза', { login: 'mod', mod: true });
  no(g.paused);
  g.feed('Mod', '!дальше', { login: 'mod', mod: true });
  eq(g.state, 'battle');
  g.feed('Mod', '!гладиаторы-пауза', { login: 'mod', mod: true });
  ok(g.paused, 'старая длинная форма тоже работает');
  g.feed('Mod', '!пауза', { login: 'mod', mod: true });
  g.configure(Object.assign({}, g.settings, { chat_commands: false }));
  g.feed('Mod', '!пауза', { login: 'mod', mod: true });
  no(g.paused);
});

test('команды модераторов: Sumaizu управляет игрой на любом канале, даже без галочки; сброс — только у себя', () => {
  const g = game();
  join(g, 'A', 'B');
  let resets = 0;
  g.resetAll = () => { resets++; };
  g.configure(Object.assign({}, g.settings, { chat_commands: false, channel: 'streamer' }));
  g.feed('Самозванец', '!пауза', { login: 'samozvanec', mod: true });
  no(g.paused);
  g.feed('Sumaizu', '!пауза', { login: 'sumaizu' });
  ok(g.paused);
  g.feed('Sumaizu', '!сброс', { login: 'sumaizu', mod: true });
  eq(resets, 0);
  g.configure(Object.assign({}, g.settings, { chat_commands: false, channel: 'sumaizu' }));
  g.feed('Sumaizu', '!сброс', { login: 'sumaizu' });
  eq(resets, 1);
});

test('пауза останавливает время', () => {
  const g = game();
  g.setPaused(true);
  const t = g.timer;
  g.step(1);
  eq(g.timer, t);
});

test('шанс гибели растёт от сильного удара, но не выше 90%', () => {
  eq(deathChance(0, 100, 100), 0);
  eq(deathChance(0.2, 0, 100), 0.2);
  ok(deathChance(0.2, 50, 100) > 0.2);
  eq(deathChance(0.8, 500, 100), 0.9);
});

test('формулы: опыт до уровня растёт', () => {
  ok(xpNeed(2) > xpNeed(1));
  eq(plural(1, 'а', 'б', 'в') + plural(3, 'а', 'б', 'в') + plural(11, 'а', 'б', 'в'), 'абв');
});

test('карточка профиля появляется и пропадает', () => {
  const g = game();
  join(g, 'A');
  g.feed('A', 'проф', { login: 'a' });
  eq(g.cards.length, 1);
  for (let i = 0; i < 20 * 9; i++) g.step(0.05);
  eq(g.cards.length, 0);
});

test('испорченное сохранение не ломает игру', () => {
  const memory = new Memory();
  memory.setItem('k', '{битый json');
  eq(new Roster(memory, 'k').size, 0);
  memory.setItem('k', JSON.stringify({ alive: { x: { name: 'X', level: 'abc', hp: 7, weapon: 99 } }, fallen: [1, null] }));
  const r = new Roster(memory, 'k');
  eq([r.get('x').level, r.get('x').hp, r.get('x').weapon], [1, 1, null]);
  eq(r.fallen.length, 0);
});

const spinAll = (g) => {
  for (let i = 0; i < 20 * 200 && (g.spinNow || g.spins.length); i++) g.step(0.05);
};

test('гача: монеты снимаются в момент прокрутки, гладиатор идёт к храму и возвращается', () => {
  const g = game({ settings: { ludus: 900 } });
  const [a] = join(g, 'Brutus');
  a.coins = 100;
  a.weapon = weapon('sword');
  g.feed('Brutus', 'трен', { login: 'brutus' });
  g.feed('Brutus', 'гача', { login: 'brutus' });
  eq([a.coins, g.spins.length, a.place], [100, 1, 'temple'], 'в очереди деньги не сняты, сразу идёт к храму');
  g.step(0.1);
  eq(g.spinNow, null, 'пока идёт — не крутится');
  for (let i = 0; i < 20 * 20 && !g.spinNow; i++) g.step(0.05);
  ok(g.spinNow && !g.spinNow.done, 'крутится');
  no(a.walking, 'начал крутить, когда дошёл');
  eq([a.coins, a.place], [100 - PRICE, 'temple']);
  for (let i = 0; i < 20 * SPIN_TIME + 4; i++) g.step(0.05);
  ok(g.spinNow.done, 'приз выдан');
  spinAll(g);
  for (let i = 0; i < 20 * 2; i++) g.step(0.05);
  eq(a.place, 'train', 'вернулся на тренировку');
  ok(SHOW_TIME > 0);
});
test('гача: очередь длиннее ' + RUSH.queue + ' круток — быстрее, ' + RUSH.people + ' человек и больше — ещё быстрее', () => {
  const q = (people, each) => Array.from({ length: people * each }, (_, i) => ({ login: 'p' + (i % people), kind: 'gacha' }));
  eq(rushOf(q(2, 2)), null, 'короткая очередь — обычно');
  eq(rushOf(q(2, 5)), RUSH, 'длинная очередь от немногих — быстрее');
  eq(rushOf(q(RUSH.people, 1)), RUSH.crowd, 'много людей — ещё быстрее');
  ok(RUSH.crowd.spin < RUSH.spin && RUSH.crowd.show < RUSH.show && RUSH.spin < SPIN_TIME && RUSH.show < SHOW_TIME);
  // в игре: десять гладиаторов встали в очередь — крутка идёт по быстрому
  const g = game({ settings: { ludus: 900 } });
  const all = join(g, ...Array.from({ length: RUSH.people + 1 }, (_, i) => 'G' + i));
  for (const a of all) {
    a.coins = 100;
    a.weapon = weapon('sword');
    g.feed(a.name, 'гача', { login: a.login });
  }
  for (let i = 0; i < 20 * 20 && !g.spinNow; i++) g.step(0.05);
  ok(g.spinNow, 'крутится');
  eq([g.spinNow.spin, g.spinNow.show], [RUSH.crowd.spin, RUSH.crowd.show]);
});

test('гача: без денег нельзя, «гача все» — на сколько хватает, но не больше 10', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  a.weapon = weapon('sword');
  b.weapon = weapon('sword');
  a.coins = 29;
  g.feed('A', 'гача', { login: 'a' });
  eq(g.spins.length, 0);
  b.coins = PRICE * 3 + 5;
  g.feed('B', 'гача все', { login: 'b' });
  eq(g.spins.length, 3);
  g.feed('B', 'гача', { login: 'b' });
  eq(g.spins.length, 3, 'в очередь не больше, чем хватает денег');
  b.coins = 10000;
  g.feed('B', 'гача все', { login: 'b' });
  eq(g.spins.length, 10);
});
test('гача: редкость оружия растёт, только если выше своей; урон — сила × вид × редкость; доспех режет урон', () => {
  const g = game();
  const [a] = join(g, 'A');
  const fists = damageOf(a);
  a.weapon = { kind: 'weapon', type: 'sword', rarity: 'plain', sharp: 0 };
  const base = damageOf(a);
  ok(base > fists, 'сильнее кулаков');
  ok(Math.abs(base - forceOf(a) * WEAPON_TYPES.sword.dmg) < 1e-9, 'простое — урон от скрытой силы и вида');
  g._prize(a, { kind: 'item', item: { kind: 'weapon', rarity: 'epic', type: 'sword' } });
  eq(a.weapon.rarity, 'epic');
  ok(Math.abs(damageOf(a) - base * WEAPON_MULT.epic) < 1e-9, 'редкость умножает урон');
  g._prize(a, { kind: 'item', item: { kind: 'weapon', rarity: 'common', type: 'sword' } });
  eq(a.weapon.rarity, 'epic', 'ниже — выброшено');
  g._prize(a, { kind: 'item', item: { kind: 'armor', slot: 'body', rarity: 'rare', power: 8 } });
  eq(armorOf(a), 0.08);
});

test('скрытая сила: с самого начала есть, очки силы её растят; сила-характеристика у новичка 0', () => {
  const g = game();
  const [a] = join(g, 'A');
  eq(a.str, 0);
  ok(forceOf(a) > 0);
  const before = forceOf(a);
  g.feed('A', 'сил', { login: 'a' });
  ok(forceOf(a) > before);
  a.weapon = weapon('hammer');
  const hammer = damageOf(a);
  a.weapon = weapon('sword');
  ok(hammer > damageOf(a), 'у каждого вида свой множитель');
});
test('хроника: из гачи — только легендарное, амулет и взятые щит или сеть', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  a.weapon = { kind: 'weapon', type: 'spear', rarity: 'plain', sharp: 0 };
  g.lines = [];
  g._prize(a, { kind: 'item', item: { kind: 'weapon', rarity: 'epic', type: 'spear' } });
  eq(g.lines.length, 0, 'эпическое — молча');
  g._prize(a, { kind: 'item', item: { kind: 'weapon', rarity: 'legendary', type: 'spear' } });
  eq(g.lines.map((l) => l.text), ['A получает «легендарное копьё»']);
  a.weapon = { kind: 'weapon', rarity: DIVINE.id, type: 'sword', sharp: 0 };
  g._prize(a, { kind: 'item', item: { kind: 'weapon', rarity: 'legendary', type: 'sword' } });
  eq(g.lines.length, 1, 'не надето — молча');
  g._prize(b, { kind: 'shield' });
  g._prize(b, { kind: 'net' });
  g._prize(a, { kind: 'amulet' });
  eq(g.lines.slice(1).map((l) => l.text), ['B берёт щит', 'A надевает божественный амулет']);
});

test('за 5 секунд до боя гача и кузня отменяются: монеты не снимаются, в бою и на итогах команды не запоминаются', () => {
  const g = game({ settings: { ludus: 20, battle: 20 } });
  const [a, b] = join(g, 'A', 'B');
  a.coins = 300;
  b.coins = 300;
  a.weapon = weapon('sword');
  b.weapon = weapon('sword');
  for (let i = 0; i < 20 * 13.5; i++) g.step(0.05);
  g.feed('A', 'гача 5', { login: 'a' });
  g.feed('B', 'улучшить 2', { login: 'b' });
  for (let i = 0; i < 20 * 2 && g.state === 'ludus'; i++) g.step(0.05);
  ok(g.timer <= 5);
  eq([g.spins.length, g.forging.length], [0, 0], 'очереди отменены');
  for (let i = 0; i < 20 * 8 && g.state === 'ludus'; i++) g.step(0.05);
  eq(g.state, 'battle');
  const coins = [a.coins, b.coins];
  ok(coins[0] <= 300 && coins[1] <= 300 && (300 - coins[0]) % PRICE === 0, 'снято только за то, что успели: ' + coins);
  g.feed('A', 'гача', { login: 'a' });
  fight(g);
  eq(g.state, 'results');
  g.feed('B', 'гача', { login: 'b' });
  eq([g.spins.length, g.forging.length], [0, 0], 'в бою и на итогах — не запоминаются');
  const rewarded = [a.coins, b.coins];
  for (let i = 0; i < 20 * 5; i++) g.step(0.05);
  eq([g.spinNow, g.forgeNow, a.coins, b.coins], [null, null, ...rewarded], 'после боя ничего не докручивается');
});
test('гача: остановка игры возвращает монеты за недокрученное', () => {
  const memory = new Memory();
  const g = game({ roster: new Roster(memory, 'k') });
  const [a] = join(g, 'A');
  a.coins = PRICE * 4;
  a.weapon = weapon('sword');
  g.feed('A', 'гача 4', { login: 'a' });
  for (let i = 0; i < 20 * 20 && !g.spinNow; i++) g.step(0.05);
  g.step(0.1);
  ok(g.spinNow && !g.spinNow.done);
  g.stop();
  eq(new Roster(memory, 'k').get('a').coins, PRICE * 4);
});

test('гача: редкости в пропорциях Чатобороны, монет и пустоты нет', () => {
  const random = rng(42), counts = {};
  const n = 40000;
  for (let i = 0; i < n; i++) {
    const r = spin(random), key = r.item ? r.item.rarity : r.kind;
    counts[key] = (counts[key] || 0) + 1;
  }
  // щит, сеть и амулет — прямо доля круток, остальное делят редкости в пропорциях Чатобороны
  const items = 1 - OUTCOMES.reduce((sum, x) => sum + x.chance, 0), rare = RARITIES.reduce((sum, x) => sum + x.chance, 0);
  for (const id of ['handful', 'bag', 'chest', 'void']) eq(counts[id], undefined, 'монет и пустоты из гачи нет');
  for (const [id, want] of [['shield', 0.15], ['net', 0.15], ['amulet', 0.03], ['common', items * 0.27 / rare],
    ['legendary', items * 0.06 / rare]]) {
    const share = counts[id] / n;
    ok(Math.abs(share - want) < want * 0.12, id + ': ' + share.toFixed(3) + ' против ' + want.toFixed(3));
  }
});

const always = (value) => () => value;

test('арена: от крита и от тяжёлых ран убегают, но не на дуэли', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  // по порядку: не увернулся, крит, разброс урона, испугался, длительность бегства
  const rolls = [0.9, 0.01, 0.5, 0.01, 0.5];
  g.random = () => (rolls.length ? rolls.shift() : 0.5);
  a.x = 400; a.y = 350; b.x = 430; b.y = 350;
  b.agi = 0;
  g._attack(a, b);
  ok(b.fleeT > 0, 'от крита — убегает');
  g.random = rng(3);
  const c = g.members.get('c');
  c.hp = maxHp(c) * 0.1;
  c.fleeCool = 0;
  g._stepBattle(0.05);
  ok(c.fleeT > 0, 'тяжело ранен — убегает');
  const d = game({ mode: 'duel' });
  const [x, y] = join(d, 'X', 'Y');
  d.next();
  d.next();
  d.random = queue(0.9, 0.01, 0.5, 0.01, 0.5);
  y.agi = 0;
  d._attack(x, y);
  x.hp = maxHp(x) * 0.1;
  for (let i = 0; i < 10; i++) d._stepBattle(0.05);
  no(x.fleeT > 0 || y.fleeT > 0, 'на дуэли не убегают ни от крита, ни от ран');
});

test('арена: раненый меньше чем на четверть убегает, потом возвращается в бой', () => {
  const g = game();
  const [a] = join(g, 'A', 'B', 'C', 'D');
  g.next();
  a.hp = maxHp(a) * 0.2;
  g.step(0.05);
  ok(a.fleeT > 0, 'убегает');
  for (let i = 0; i < 20 * 6; i++) g.step(0.05);
  if (a.fate === 'fight') {
    eq(a.fleeT, 0, 'бегство кончилось');
    ok(a.fleeCool >= 0);
  }
});

test('арена: цель убегает — нападающий переключается на другого', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  g.next();
  a.target = b;
  a.retarget = 10;
  b.fleeT = 3;
  b.fleeCool = 8;
  for (let i = 0; i < 20; i++) g.step(0.05);
  ok(a.target === c || a.target !== b, 'бьёт не беглеца');
});

test('арена: цель упала — гладиатор сразу выбирает новую', () => {
  const g = game();
  const all = join(g, 'A', 'B', 'C', 'D');
  g.next();
  const a = all[0], old = a.target;
  ok(old, 'с начала боя у каждого есть цель');
  old.fate = 'down';
  g._stepBattle(0.05);
  ok(a.target && a.target !== old && a.target.fate === 'fight', 'новая цель');
});

test('арена: ударили сбоку — может развернуться на обидчика', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  g.next();
  b.target = c;
  b.agi = 0;
  c.vit = 0;
  g.random = always(0.3);
  g._attack(a, b);
  ok(b.target === a, 'развернулся на A');
});

const weapon = (type, power = 4) => ({ kind: 'weapon', rarity: 'rare', power, type });
const queue = (...rolls) => () => (rolls.length ? rolls.shift() : 0.5);

test('оружие: двуручник бьёт реже и сильнее, крит выше; копьё дальше', () => {
  const g = game();
  const [s, gs, sp] = join(g, 'S', 'G', 'P');
  s.weapon = weapon('sword');
  gs.weapon = weapon('greatsword');
  sp.weapon = weapon('spear');
  ok(attackEvery(gs) > attackEvery(s) * 1.4);
  ok(damageOf(gs) >= damageOf(s) * 1.5 - 1e-9);
  ok(critOf(gs) > critOf(s));
  ok(reachOf(sp) >= reachOf(s) * 1.4);
  eq([attackEvery(s), damageOf(s)], [attackEvery({ agi: 0, weapon: weapon('sword', 0) }), damageOf({ str: 0, weapon: weapon('sword') })]);
});

test('двуручник задевает всех перед собой, но не тех, кто сзади', () => {
  const g = game();
  const [a, front1, front2, back] = join(g, 'A', 'F1', 'F2', 'B');
  g.next();
  a.weapon = weapon('greatsword');
  a.x = 400; a.y = 350; a.face = 1;
  front1.x = 430; front1.y = 350;
  front2.x = 425; front2.y = 370;
  back.x = 370; back.y = 350;
  for (const v of [front1, front2, back]) v.agi = 0;
  g.random = always(0.5);
  const hp = [front1.hp, front2.hp, back.hp];
  g._swing(a, front1, [a, front1, front2, back]);
  ok(front1.hp < hp[0] && front2.hp < hp[1], 'передние задеты');
  eq(back.hp, hp[2], 'задний цел');
});

test('копьё пробивает часть брони, брошенное — бо́льшую часть', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  b.gear.body = { kind: 'armor', slot: 'body', rarity: 'legendary', power: 26 };
  a.weapon = weapon('spear');
  g.random = always(0.5);
  let hb = b.hp, hc = c.hp;
  g._attack(a, b);
  g._attack(a, c);
  ok(hb - b.hp < hc - c.hp, 'в ближнем бою броня помогает');
  const sword = join(g, 'S')[0];
  sword.weapon = weapon('sword');
  const { pierce, throwPierce } = WEAPON_TYPES.spear;
  ok(throwPierce > pierce && pierce > 0);
  ok(Math.abs((hb - b.hp) / (hc - c.hp) - (1 - armorOf(b) * (1 - pierce))) < 0.05, 'броня режет меньше');
  hb = b.hp;
  hc = c.hp;
  g._attack(a, b, { ranged: true });
  g._attack(a, c, { ranged: true });
  ok(Math.abs((hb - b.hp) / (hc - c.hp) - (1 - armorOf(b) * (1 - throwPierce))) < 0.05, 'брошенное — ещё меньше');
});

test('копьё: в израненного беглеца метают, потом бегут подбирать', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  a.weapon = weapon('spear');
  a.x = 300; a.y = 350; b.x = 450; b.y = 350;
  b.hp = maxHp(b) * 0.3;
  b.fleeT = 3;
  b.fleeCool = 8;
  b.agi = 0;
  a.target = b;
  a.cool = 0;
  a.retarget = 10;
  const spear = a.weapon;
  no(g._canThrowSpear(a, b), 'ещё ни разу не ударил — не метает');
  a.struck = true;
  g.step(0.05);
  ok(a.windup && a.anim === 'throw', 'замах перед броском');
  eq(a.weapon, spear, 'пока замахивается — копьё в руке');
  for (let i = 0; i < 20 && a.weapon; i++) g.step(0.05);
  eq(a.weapon, null, 'копьё брошено');
  ok(g.projectiles.some((p) => p.kind === 'spear' && p.from === a));
  for (let i = 0; i < 20 * 10 && !a.weapon && a.fate === 'fight'; i++) g.step(0.05);
  if (a.fate === 'fight') eq(a.weapon, spear, 'подобрал');
  ok(g.events.some((e) => e.type === 'hit' && e.from === 'a' && e.ranged) || g.events.some((e) => e.type === 'miss'));
});

test('щит: отбивает удар, иногда ломается; с двуручником не работает', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  b.shield = true;
  b.agi = 0;
  // по порядку: уклонение, крит, блок щитом, поломка
  g.random = queue(0.9, 0.9, 0.01, 0.5);
  const hp = b.hp;
  g._attack(a, b);
  eq(b.hp, hp, 'отбил');
  ok(b.shield, 'цел');
  g.random = queue(0.9, 0.9, 0.01, 0.01);
  g._attack(a, b);
  no(b.shield, 'раскололся');
  b.shield = true;
  b.weapon = weapon('greatsword');
  g.random = queue(0.9, 0.9, 0.5);
  g._attack(a, b);
  ok(b.hp < hp, 'с двуручником щит не спасает');
  ok(SHIELD.block > 0 && SHIELD.breaks > 0);
});

test('сеть: оглушает, цель добивают, сеть остаётся для нового броска', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  a.nets = 1;
  a.x = 300; a.y = 350; b.x = 400; b.y = 350;
  b.agi = 0;
  a.target = b;
  a.retarget = 10;
  g.random = always(0.001);
  g.step(0.05);
  eq(a.nets, 1, 'сеть не тратится');
  ok(a.netCool > 0, 'пока не подобрал — второй раз не бросить');
  g.random = always(0.5);
  for (let i = 0; i < 20 && !(b.stunT > 0); i++) g.step(0.05);
  ok(b.stunT > 0, 'оглушён');
  ok(a.target === b, 'фокусит');
  const x = b.x, y = b.y;
  g.step(0.5);
  if (b.fate === 'fight' && b.stunT > 0) eq([b.x, b.y], [x, y], 'стоит на месте');
  ok(NET.stun >= 2);
});

test('гача: щит и сеть без редкости, занимают вторую руку; пока она занята или двуручник — не выпадают', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  g._prize(a, { kind: 'shield' });
  ok(a.shield);
  g._prize(a, { kind: 'net' });
  eq(a.nets, 0, 'с щитом сеть не берётся');
  g._prize(b, { kind: 'net' });
  g._prize(b, { kind: 'net' });
  eq(b.nets, NET.max);
  c.weapon = weapon('greatsword');
  const random = rng(9), kinds = new Set(), types = new Set();
  for (let i = 0; i < 4000; i++) {
    const r = spin(random);
    kinds.add(r.kind);
    if (r.item && r.item.kind === 'weapon') types.add(r.item.type);
  }
  ok(kinds.has('shield') && kinds.has('net'), 'свободной руке выпадают');
  eq(types, new Set(['sword', 'greatsword', 'spear', 'axe', 'hammer', 'trident', 'rapier']));
  for (const owner of [a, b, c]) {
    for (let i = 0; i < 3000; i++) {
      const r = spin(random, owner);
      ok(r.kind !== 'shield' && r.kind !== 'net', owner.name + ': ' + r.kind);
    }
  }
});

test('арена: врага выше уровнем выбирают чаще, чем равного или слабее', () => {
  const g = game();
  const [a, strong, equal, weak] = join(g, 'A', 'Strong', 'Equal', 'Weak');
  a.level = 5;
  strong.level = 8;
  equal.level = 5;
  weak.level = 2;
  a.x = 400; a.y = 350;
  strong.x = 520; strong.y = 350;
  equal.x = 460; equal.y = 350;
  weak.x = 400; weak.y = 410;
  const picks = { strong: 0, equal: 0, weak: 0 };
  g.random = rng(11);
  for (let i = 0; i < 300; i++) picks[g._pickTarget(a, [a, strong, equal, weak]).login]++;
  ok(picks.strong > picks.equal && picks.strong > picks.weak, JSON.stringify(picks));
});

test('сеть: после броска с небольшим шансом рвётся', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  a.nets = 1;
  a.x = 300; a.y = 350; b.x = 400; b.y = 350;
  b.agi = 0;
  a.target = b;
  a.retarget = 10;
  g.random = always(0.001);
  g.step(0.05);
  for (let i = 0; i < 20 && g.projectiles.length; i++) g.step(0.05);
  eq(a.nets, 0, 'порвалась');
  ok(g.events.some((e) => e.type === 'nettear' && e.login === 'a'));
  ok(NET.tear > 0 && NET.tear < 0.5 && NET.reload > NET.stun);
});

test('новичок дерётся кулаками: слабее меча, но бьёт чаще', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  eq(a.weapon, null);
  b.weapon = weapon('sword', 0);
  ok(damageOf(a) < damageOf(b));
  ok(attackEvery(a) < attackEvery(b));
  ok(reachOf(a) < reachOf(b));
});

test('первая гача без оружия — в кузне: простое серое оружие случайного вида; остальные крутки ждут его', () => {
  const random = rng(21);
  for (let i = 0; i < 500; i++) {
    const r = spin(random, { weapon: null, gear: {}, shield: false, nets: 0, sand: 0 });
    ok(!r.item || r.item.kind === 'armor', 'без оружия гача оружия не даёт: ' + JSON.stringify(r));
  }
  const g = game({ settings: { ludus: 900 } });
  const [a] = join(g, 'A');
  a.coins = PRICE * 2;
  g.feed('A', 'гача 2', { login: 'a' });
  eq([g.forging.length, g.spins.length, a.place], [1, 1, 'forge'], 'сперва в кузню');
  for (let i = 0; i < 20 * 60 && (g.forgeNow || g.forging.length || g.spinNow || g.spins.length); i++) g.step(0.05);
  ok(a.weapon && TYPES.includes(a.weapon.type), JSON.stringify(a.weapon));
  eq(a.coins, 0, 'обе крутки сделаны');
  eq(a.place, 'train', 'вернулся на тренировку');
  // остальные виды — поровну
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(forgeSpin(random));
  eq(seen.size, TYPES.length);
});

test('инвентарь: броня падает в свой слот, слоты складываются, но не выше потолка', () => {
  const g = game();
  const [a] = join(g, 'A');
  const piece = (slot, power, rarity = 'rare') => ({ kind: 'item', item: { kind: 'armor', slot, rarity, power } });
  g._prize(a, piece('head', 4));
  g._prize(a, piece('feet', 3));
  eq([a.gear.head.power, a.gear.feet.power, a.gear.body], [4, 3, null]);
  eq(armorOf(a), 0.07);
  g._prize(a, piece('head', 2, 'common'));
  eq(a.gear.head.power, 4, 'хуже — выброшено');
  g._prize(a, piece('body', 60, 'legendary'));
  eq(armorOf(a), ARMOR_CAP, 'не больше потолка');
  eq(ARMOR_CAP, 0.5);
  const random = rng(4), slots = new Set();
  for (let i = 0; i < 3000; i++) {
    const r = spin(random, { weapon: { type: 'sword' }, shield: true });
    if (r.item && r.item.kind === 'armor') slots.add(r.item.slot);
  }
  eq(slots, new Set(['head', 'body', 'legs', 'feet']));
});

test('инвентарь: старое сохранение с одним доспехом переезжает в слот «тело»', () => {
  const memory = new Memory();
  memory.setItem('k', JSON.stringify({ alive: { x: { name: 'X', armor: { rarity: 'epic', power: 15 } } } }));
  const r = new Roster(memory, 'k');
  eq(r.get('x').gear.body, { kind: 'armor', slot: 'body', rarity: 'epic', power: 15 });
  const g = game({ roster: r });
  const [x] = join(g, 'X');
  eq(armorOf(x), 0.15);
  x.gear.feet = { kind: 'armor', slot: 'feet', rarity: 'rare', power: 2 };
  g.stop();
  eq(new Roster(memory, 'k').get('x').gear.feet.power, 2);
});

test('стартовый капитал — 100 монет', () => {
  eq(START_COINS, 100);
});

test('Яма со львами: лев на каждых ' + PIT.per + ' гладиаторов, хотя бы один и не больше ' + PIT.max, () => {
  const lionsFor = (n) => {
    const g = game({ mode: 'pit' });
    join(g, ...Array.from({ length: n }, (_, i) => 'P' + i));
    g.next();
    return g.fighters.filter((f) => f.lion).length;
  };
  eq([lionsFor(2), lionsFor(7), lionsFor(30)], [1, 3, PIT.max]);
});

test('Яма со львами: чем сильнее команда, тем сильнее львы', () => {
  const mightFor = (level, gear) => {
    const g = game({ mode: 'pit' });
    for (const m of join(g, 'A', 'B', 'C')) {
      m.level = level;
      m.str = m.vit = level;
      if (gear) m.weapon = { kind: 'weapon', type: 'sword', rarity: 'epic', power: 11 };
    }
    g.next();
    const lion = g.fighters.find((f) => f.lion);
    eq(lion.hp, maxHp(lion));
    return lion.might;
  };
  const weak = mightFor(1, false), strong = mightFor(10, true);
  ok(strong > weak * 2, weak + ' → ' + strong);
});

test('Яма со львами: все бьют львов, а львы — гладиаторов', () => {
  const g = game({ mode: 'pit' });
  const people = join(g, 'A', 'B', 'C', 'D', 'E', 'F', 'G');
  g.next();
  const lions = g.fighters.filter((f) => f.lion);
  eq(lions.length, 3);
  for (const l of lions) eq([l.level, l.name], [5, 'Лев']);
  for (let i = 0; i < 20 * 6; i++) g.step(0.05);
  for (const e of g.events.filter((x) => x.type === 'hit')) {
    const from = g.fighters.find((f) => f.login === e.from), to = g.fighters.find((f) => f.login === e.login);
    ok(Boolean(from.lion) !== Boolean(to.lion), e.from + ' бьёт ' + e.login);
  }
  fight(g);
  eq(g.results.mode, 'pit');
  eq(g.results.rows.length, people.length, 'львов в итогах нет');
  no(g.results.rows.some((r) => r.login.startsWith('lion')));
  no(Array.from(g.members.keys()).some((k) => k.startsWith('lion')), 'львы не попали в лудус');
});

test('Яма со львами: от льва гибнут чаще (×' + PIT.deathMult + '), выжившие получают много опыта и золота', () => {
  const g = game({ mode: 'pit', settings: { death: 20 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  const lion = g.fighters.find((f) => f.lion);
  let dead = 0;
  g.random = rng(77);
  for (let i = 0; i < 2000; i++) {
    a.fate = 'fight';
    a.hp = -1;
    g._knockOut(a, lion);
    if (a.fate === 'dead') dead++;
  }
  const share = dead / 2000;
  ok(share > 0.32 && share < 0.5, 'шанс гибели от льва ' + share.toFixed(2));
  a.fate = 'fight';
  a.hp = maxHp(a);
  g.random = rng(3);
  for (const l of g.fighters.filter((f) => f.lion)) {
    l.fate = 'dead';
  }
  g._checkEnd();
  for (let i = 0; i < 20 * 4 && g.state === 'battle'; i++) g.step(0.05);
  const row = g.results.rows.find((r) => r.login === 'a');
  ok(row.xp >= 100 && row.coins >= 80, JSON.stringify(row));
  ok(row.xp > REWARD.standing.xp * 2);
  ok(b);
});

test('вступил в игру — здоровье полное; после боя — тоже', () => {
  const memory = new Memory();
  const g = game({ roster: new Roster(memory, 'k') });
  const [a] = join(g, 'A', 'B');
  a.hp = 10;
  g.stop();
  const again = game({ roster: new Roster(memory, 'k') });
  const [a2] = join(again, 'A', 'B');
  eq(a2.hp, maxHp(a2), 'раны зажили');
  again.next();
  fight(again);
  for (const m of again.members.values()) eq(m.hp, maxHp(m), m.name);
});

test('Дуэль: первый случайный, противник — ближайший по мощи', () => {
  const g = game({ mode: 'duel' });
  const [a, b, c, d, e] = join(g, 'A', 'B', 'C', 'D', 'E');
  for (const m of [a, b]) Object.assign(m, { str: 9, vit: 8, weapon: weapon('sword') });
  a.weapon.sharp = 4;
  b.weapon.sharp = 3;
  ok(ratingOf(a) > ratingOf(b) && ratingOf(b) > ratingOf(c), 'мощь растёт со статами и оружием');
  eq(ratingOf(c), ratingOf(d));
  const seen = new Map();
  for (let i = 0; i < 300; i++) {
    const [first, second] = g._duelPair([a, b, c, d, e]);
    if (!seen.has(first.name)) seen.set(first.name, new Set());
    seen.get(first.name).add(second.name);
  }
  eq(seen.size, 5, 'первым бывает любой');
  eq([...seen.get('A')], ['B']);
  eq([...seen.get('B')], ['A']);
  eq(seen.get('D'), new Set(['C', 'E']), 'из равных — случайный');
});

test('Дуэль: двое — слева и справа, 30 секунд ставок, остальные ждут в лудусе', () => {
  const g = game({ mode: 'duel' });
  const all = join(g, 'A', 'B', 'C', 'D', 'E');
  g.duelSize = 1;
  g.next();
  eq(g.fighters.length, 2);
  const [left] = g.duel.left, [right] = g.duel.right;
  ok(left.x < right.x, 'первый слева');
  eq(g.timer, DUEL.bet);
  const others = all.filter((m) => m !== left && m !== right);
  for (const m of others) eq(m.fate, null);
  const x = left.x;
  for (let i = 0; i < 20 * 10; i++) g.step(0.05);
  eq(left.x, x, 'пока ставки — стоят');
  no(g.events.some((e) => e.type === 'hit'), 'пока ставки — не дерутся');
  g.feed(others[0].name, '1', { login: others[0].login });
  g.feed(others[1].name, '2', { login: others[1].login });
  g.feed(others[2].name, '2', { login: others[2].login });
  g.feed(others[2].name, '1', { login: others[2].login });
  g.feed(left.name, '2', { login: left.login });
  eq([g.betsOn(1), g.betsOn(2)], [2, 1], 'последняя ставка считается, бойцы не ставят');
  for (let i = 0; i < 20 * 21; i++) g.step(0.05);
  no(g.duel.betting, 'ставки закрыты');
  ok(g.timer > DUEL.bet, 'идёт бой');
});

test('Дуэль: 1×1, 2×2 и 3×3 поровну, если хватает людей; стороны ровные по мощи, первая слева', () => {
  const sizes = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 300; i++) {
    const g = game({ mode: 'duel' });
    g.random = rng(100 + i);
    join(g, 'A', 'B', 'C', 'D', 'E', 'F', 'G');
    g.next();
    const { left, right } = g.duel;
    eq(left.length, right.length);
    sizes[left.length]++;
    for (const m of left) ok(m.x < ARENA.cx, 'левые слева');
    for (const m of right) ok(m.x > ARENA.cx, 'правые справа');
  }
  for (const k of [1, 2, 3]) ok(sizes[k] > 70, JSON.stringify(sizes));
  // людей на 2×2 нет — только 1×1
  for (let i = 0; i < 30; i++) {
    const g = game({ mode: 'duel' });
    g.random = rng(7 + i);
    join(g, 'A', 'B', 'C');
    g.next();
    eq([g.duel.left.length, g.duel.right.length], [1, 1]);
  }
  // стороны собраны ровно: сильный и слабый против двух средних
  const g = game({ mode: 'duel' });
  const [a, b, c, d] = join(g, 'A', 'B', 'C', 'D');
  Object.assign(a, { str: 20, vit: 20, level: 10, weapon: weapon('sword') });
  Object.assign(b, { str: 10, vit: 10, level: 6, weapon: weapon('sword') });
  Object.assign(c, { str: 10, vit: 10, level: 6, weapon: weapon('sword') });
  const [l, r] = g._duelTeams([a, b, c, d], 2);
  const together = (x, y) => l.includes(x) === l.includes(y);
  ok(together(a, d) && together(b, c), l.map((m) => m.name) + ' против ' + r.map((m) => m.name));
});

test('Дуэль 2×2: дерутся только с чужой стороной, побеждает сторона, где больше устоявших; угадавшим по 100', () => {
  const g = game({ mode: 'duel', settings: { death: 100 } });
  const all = join(g, 'A', 'B', 'C', 'D', 'E', 'F');
  g.duelSize = 2;
  g.next();
  const { left, right } = g.duel;
  eq([left.length, right.length], [2, 2]);
  no(g._enemy(left[0], left[1]), 'свои — не враги');
  ok(g._enemy(left[0], right[1]));
  const others = all.filter((m) => !left.includes(m) && !right.includes(m));
  g.feed(others[0].name, '1', { login: others[0].login });
  g.feed(others[1].name, '2', { login: others[1].login });
  const coins = new Map(all.map((m) => [m.login, m.coins]));
  g.next();
  // правые пали оба — бой кончен, выиграли левые
  for (const m of right) {
    m.hp = -1;
    g._knockOut(m, left[0]);
  }
  ok(g.endIn !== null, 'одна сторона пала — бой кончен');
  fight(g);
  const r = g.results;
  eq(r.winners.sort(), left.map((m) => m.login).sort());
  no(r.rows.some((row) => row.fate === 'dead'), 'на дуэли не гибнут');
  eq(r.bettors.map((b) => b.login), [others[0].login]);
  eq(g.members.get(others[0].login).coins, coins.get(others[0].login) + DUEL.prize);
});

test('Стенка: красные появляются слева, синие справа, лицом к чужим', () => {
  for (let i = 0; i < 20; i++) {
    const g = game({ mode: 'teams' });
    g.random = rng(50 + i);
    join(g, 'A', 'B', 'C', 'D', 'E', 'F', 'G');
    g.next();
    for (const m of g.fighters) {
      if (m.team === 'red') ok(m.x < ARENA.cx - ARENA.rx * 0.35 && m.face === 1, 'красный слева ' + m.x);
      else ok(m.x > ARENA.cx + ARENA.rx * 0.35 && m.face === -1, 'синий справа ' + m.x);
    }
  }
});

test('гача: доспех редкостью выше надевается, даже если по силе вышел вровень со своим', () => {
  const g = game();
  const [a] = join(g, 'A');
  a.gear.legs = { kind: 'armor', slot: 'legs', rarity: 'epic', power: 9 };
  const same = { kind: 'item', item: { kind: 'armor', slot: 'legs', rarity: 'legendary', power: 9 } };
  g._prize(a, same);
  ok(same.equipped, 'легендарные 9 вместо эпических 9');
  eq(a.gear.legs.rarity, 'legendary');
  const weaker = { kind: 'item', item: { kind: 'armor', slot: 'legs', rarity: 'legendary', power: 9 } };
  a.gear.legs = { kind: 'armor', slot: 'legs', rarity: 'legendary', power: 10 };
  g._prize(a, weaker);
  no(weaker.equipped, 'той же редкости — только если крепче');
  const lower = { kind: 'item', item: { kind: 'armor', slot: 'legs', rarity: 'epic', power: 11 } };
  g._prize(a, lower);
  no(lower.equipped, 'редкостью ниже — не надевает');
});

test('сила прибавляет крит: +1,5% за очко', () => {
  const at = (str) => critOf({ agi: 0, str, weapon: weapon('sword') });
  ok(Math.abs(at(5) - at(0) - 0.075) < 1e-9);
});

test('Дуэль: никто не гибнет, обоим опыт, победителю монеты за ставки против, угадавшим по 100', () => {
  const g = game({ mode: 'duel', settings: { death: 100 } });
  const all = join(g, 'A', 'B', 'C', 'D', 'E', 'F');
  g.duelSize = 1;
  g.next();
  const [left] = g.duel.left, [right] = g.duel.right;
  const others = all.filter((m) => m !== left && m !== right);
  others.forEach((m, i) => g.feed(m.name, i < 3 ? '1' : '2', { login: m.login }));
  const coins = new Map(all.map((m) => [m.login, m.coins]));
  g.next();
  fight(g);
  const r = g.results;
  eq(r.mode, 'duel');
  eq(r.rows.length, 2);
  no(r.rows.some((row) => row.fate === 'dead'), 'при шансе гибели 100% — никто не погиб');
  for (const row of r.rows) ok(row.xp >= DUEL.xp, row.name + ' опыт ' + row.xp);
  const win = r.rows[0], winner = g.members.get(win.login);
  const side = winner === left ? 1 : 2, against = side === 1 ? 1 : 3;
  eq(win.coins, DUEL.perBet * against + HIT_REWARD.coins * win.hits, 'победителю за ставки против него и за удары');
  eq(r.rows[1].coins, HIT_REWARD.coins * r.rows[1].hits);
  const lucky = others.filter((m, i) => (i < 3 ? 1 : 2) === side);
  eq(r.bettors.length, lucky.length);
  for (const m of lucky) eq(m.coins, coins.get(m.login) + DUEL.prize);
  for (const m of others.filter((x) => !lucky.includes(x))) eq(m.coins, coins.get(m.login));
});

test('режимы боя: примерно 11% яма, 23% дуэль, остальное — поровну все против всех и стенка', () => {
  const counts = { pit: 0, duel: 0, ffa: 0, teams: 0 };
  const random = rng(31);
  for (let i = 0; i < 1000; i++) {
    const g = new Game(clean({ ludus: 60, battle: 90 }), new Roster(), { random, now: () => 1 });
    g.open();
    join(g, 'A', 'B', 'C');
    g.next();
    counts[g.mode]++;
  }
  ok(counts.pit > 70 && counts.pit < 150, JSON.stringify(counts));
  ok(counts.duel > 180 && counts.duel < 280, JSON.stringify(counts));
  ok(counts.ffa > 280 && counts.teams > 280, JSON.stringify(counts));
});

test('гача: очередь идёт к храму заранее, каждый крутит, когда дошёл', () => {
  const g = game({ settings: { ludus: 900 } });
  const [a, b] = join(g, 'A', 'B');
  a.coins = b.coins = 100;
  a.weapon = weapon('sword');
  b.weapon = weapon('axe');
  g.feed('A', 'трен', { login: 'a' });
  g.feed('B', 'трен', { login: 'b' });
  for (let i = 0; i < 20 * 10; i++) g.step(0.05);
  g.feed('A', 'гача', { login: 'a' });
  g.feed('B', 'гача', { login: 'b' });
  eq([a.place, b.place], ['temple', 'temple'], 'оба пошли сразу');
  const starts = [];
  for (let i = 0; i < 20 * 40 && (g.spins.length || g.spinNow); i++) {
    const was = g.spinNow;
    g.step(0.05);
    if (g.spinNow && g.spinNow !== was) {
      const who = g.members.get(g.spinNow.login);
      starts.push(who.login + ':' + (who.walking ? 'идёт' : 'на месте'));
    }
  }
  eq(starts, ['a:на месте', 'b:на месте']);
});

test('режим следующего боя выбран заранее, в начале лудуса, и бой идёт именно в нём', () => {
  const g = new Game(clean({ ludus: 60, battle: 20 }), new Roster(), { random: rng(5), now: () => 1 });
  g.open();
  join(g, 'A', 'B', 'C');
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    while (g.state !== 'ludus') g.next();
    const planned = g.nextMode;
    // за 60 боёв кто-нибудь может дорасти и до испытания парагона
    ok(['ffa', 'pit', 'duel', 'teams', 'paragon'].includes(planned), planned);
    for (const m of g.members.values()) g.feed(m.name, 'трен', { login: m.login });
    g.next();
    eq(g.mode, planned);
    seen.add(planned);
    for (const m of g.members.values()) m.hp = 1e9;
  }
  seen.delete('paragon');
  eq(seen, new Set(['ffa', 'pit', 'duel', 'teams']));
});

test('ники стримеров узнаются по логину без учёта регистра', () => {
  eq(starOf('sumaizu'), 'rainbow');
  eq(starOf('SukoshiSSRB'), 'white');
  eq(starOf('higashi_vo'), 'snow');
  eq(starOf('Renozis'), 'glare');
  eq(starOf('Sulffur_'), 'gem');
  eq(starOf('Seruka'), 'sakura');
  eq(starOf('NOIKA__'), 'lime');
  eq(starOf('brutus'), null);
  eq(starOf(undefined), null);
});

test('ник того же цвета, что в твиче: тёмный осветляется, но оттенок сохраняется', () => {
  eq(readableColor('#1E90FF', 'abc'), '#1e90ff');
  const dark = readableColor('#0000FF', 'abc'), n = parseInt(dark.slice(1), 16);
  ok((n & 255) === 255 && (n >> 16) > 0 && (n >> 16) < 200);
  const g = game();
  g.feed('Vasya', 'привет', { login: 'vasya', color: '#FF8800' });
  g.feed('Vasya', 'трен', { login: 'vasya', color: '#00FF7F' });
  eq(g.members.get('vasya').color, '#00ff7f');
});

test('кто сидит в зоне отдыха, в бой не выходит, а смотрит', () => {
  const g = game();
  const [a, b, c] = join(g, 'Brutus', 'Crixus', 'Spartak');
  g.feed('Spartak', 'отдых', { login: 'spartak' });
  g.next();
  eq(g.state, 'battle');
  ok(g.fighters.includes(a) && g.fighters.includes(b));
  no(g.fighters.includes(c), 'Spartak на скамье');
  eq(c.fate, null);
});

test('на арену некому — все сидят на отдыхе, бой откладывается', () => {
  const g = game();
  join(g, 'Brutus', 'Crixus', 'Spartak');
  g.feed('Crixus', 'отдых', { login: 'crixus' });
  g.feed('Spartak', 'отдых', { login: 'spartak' });
  g.next();
  eq(g.state, 'ludus');
});


test('в сети не убежать: крит не заставляет бежать, пока сеть не спала', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  b.stunT = NET.stun;
  g._flee(b, 3, 'crit');
  eq(b.fleeT, 0);
  b.stunT = 0;
  g._flee(b, 3, 'crit');
  ok(b.fleeT > 0);
  ok(a);
});

test('копьё после подбора метают снова не раньше чем через ' + SPEAR.cool + ' секунд', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  a.weapon = { kind: 'weapon', type: 'spear', rarity: 'common', power: 2 };
  b.x = a.x + 150;
  b.y = a.y;
  b.hp = 1;
  b.fleeT = 2;
  a.struck = true;
  ok(g._canThrowSpear(a, b));
  // копьё лежит у ног — подбирает
  const spear = a.weapon;
  a.lost = { item: spear, rating: g._ratingWith(a, spear) };
  a.weapon = null;
  g._lay({ kind: 'weapon', item: spear, owner: 'a' }, a.x, a.y, 0);
  for (let i = 0; i < 3; i++) g.step(0.05);
  eq(a.weapon, spear);
  ok(a.spearCool > SPEAR.cool - 0.5);
  b.fleeT = 2;
  no(g._canThrowSpear(a, b));
  a.spearCool = 0;
  ok(g._canThrowSpear(a, b));
});

test('щит блокирует 40% ударов, ломается в 20% блоков, отбитый крит — 40%', () => {
  eq([SHIELD.block, SHIELD.breaks, SHIELD.breaks * SHIELD.critBreaks], [0.4, 0.2, 0.4]);
});

test('божественный амулет: 3% в гаче, второй не выпадает, пока есть первый', () => {
  const owner = { weapon: { type: 'sword' }, shield: false, nets: 0, amulet: false };
  let r = 0;
  const count = (o) => {
    let n = 0;
    for (let i = 0; i < 20000; i++) if (spin(() => ((r = (r * 9301 + 49297) % 233280) / 233280), o).kind === 'amulet') n++;
    return n / 20000;
  };
  const share = count(owner);
  ok(share > 0.02 && share < 0.04, String(share));
  eq(count(Object.assign({}, owner, { amulet: true })), 0);
});

test('божественный амулет спасает от смерти один раз и рассыпается', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b] = join(g, 'A', 'B');
  a.amulet = true;
  g.next();
  a.hp = -1000;
  g._knockOut(a, b);
  eq(a.fate, 'down');
  no(a.amulet);
  b.hp = -1000;
  g._knockOut(b, a);
  eq(b.fate, 'dead');
  fight(g);
  const row = g.results.rows.find((x) => x.login === 'a');
  ok(row.saved);
  ok(g.members.has('a'));
});

test('амулет сохраняется между сессиями', () => {
  const store = new Map(), storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const roster = new Roster(storage, 'k');
  const g = new Game(SETTINGS, roster);
  g.open();
  g.feed('A', 'привет', { login: 'a' });
  g.members.get('a').amulet = true;
  roster.put(g.members.get('a'));
  roster.save();
  ok(new Roster(storage, 'k').get('a').amulet);
});

test('парагон: дорос до ' + PARAGON.level + ' уровня в лудусе — следующий бой он один против всех', () => {
  const g = game({ mode: null });
  const [a] = join(g, 'A', 'B', 'C', 'D');
  g.open();
  a.fights = PARAGON.fights;
  a.level = PARAGON.level - 1;
  a.xp = 0;
  g._gainXp(a, xpNeed(a.level));
  eq([g.nextMode, g.nextBoss], ['paragon', a]);
  g.next();
  eq([g.mode, g.boss], ['paragon', a]);
  const [, b, c] = g.fighters;
  ok(g._enemy(a, b) && g._enemy(c, a));
  no(g._enemy(b, c), 'остальные заодно');
});

test('досрочное испытание парагона: всё божественное, огонёк и ' + PARAGON.early.fights + ' боёв — уровень не важен', () => {
  const g = game({ settings: { death: 0 }, mode: null });
  const [a] = join(g, 'A', 'B', 'C', 'D');
  g.open();
  const ready = () => {
    a.level = 3;
    a.fights = PARAGON.early.fights;
    a.streak = FLAME.streak;
    a.weapon = Object.assign(weapon('sword'), { rarity: DIVINE.id });
    for (const id of ['head', 'body', 'legs', 'feet']) a.gear[id] = { rarity: DIVINE.id, slot: id };
  };
  ready();
  g._planNext();
  eq([g.nextMode, g.nextBoss, g.nextEarly], ['paragon', a, true]);
  ok(g.lines.some((l) => l.text.includes('досрочное испытание парагона')), 'в хронике');
  for (const spoil of [() => { a.fights = PARAGON.early.fights - 1; }, () => { a.streak = FLAME.streak - 1; },
    () => { a.gear.feet = { rarity: 'legendary', slot: 'feet' }; }, () => { a.weapon.rarity = 'legendary'; }]) {
    ready();
    spoil();
    g._planNext();
    eq(g.nextBoss, null);
  }
  ready();
  g._planNext();
  g.next();
  eq([g.mode, g.boss, g.early], ['paragon', a, true]);
  ok(g.lines.some((l) => l.text.startsWith('Досрочное испытание парагона: A')), 'бой назван досрочным');
  // доросший по-обычному — обычное испытание
  const h = game({ mode: null });
  const [x] = join(h, 'X', 'Y', 'Z');
  h.open();
  Object.assign(x, { level: PARAGON.level, fights: PARAGON.fights });
  h._planNext();
  eq([h.nextBoss, h.nextEarly], [x, false]);
});

test('меч качка: двуручник (и одноручный) в руках promiskuitet86 особый и остаётся особым у того, кто его подберёт', () => {
  const g = game({ settings: { death: 0 } });
  const [j, b] = join(g, 'promiskuitet86', 'B');
  j.weapon = weapon('greatsword');
  g._skinWeapon(j);
  eq(j.weapon.skin, 'jock');
  // у других двуручник обычный, другое оружие качка — тоже
  b.weapon = weapon('greatsword');
  g._skinWeapon(b);
  eq(b.weapon.skin, undefined);
  const axe = weapon('axe');
  g._skinWeapon(Object.assign({}, j, { weapon: axe }));
  eq(axe.skin, undefined);
  const sword = weapon('sword');
  g._skinWeapon(Object.assign({}, j, { weapon: sword }));
  eq(sword.skin, 'jock', 'одноручный у качка тоже его');
  // подобрал с песка — меч так и остался особым, и сохраняется
  const special = j.weapon;
  g.ground = [{ kind: 'weapon', item: special, owner: j.login, x: b.x, y: b.y }];
  g._pick(b, g.ground[0]);
  eq([b.weapon, b.weapon.skin], [special, 'jock']);
  eq(cleanItem(JSON.parse(JSON.stringify(special)), 'weapon').skin, 'jock');
  // удар им — в событии видно, что меч особый (по нему стонет крит)
  g.random = () => 0.5;
  g._attack(b, j);
  const hit = g.events.filter((e) => e.type === 'hit').pop();
  eq([hit.from, hit.skin], ['b', 'jock']);
});

test('катана и яри самурая: двуручный меч и копьё Sumaizu особые, падают и подбираются особыми', () => {
  const g = game({ settings: { death: 0 } });
  const [sam, b, c] = join(g, 'Sumaizu', 'B', 'C');
  for (const type of ['spear', 'greatsword']) {
    sam.weapon = weapon(type);
    g._skinWeapon(sam);
    eq(sam.weapon.skin, 'samurai');
  }
  // одноручного меча у самурая больше нет: старая пометка снимается
  const old = Object.assign(weapon('sword'), { skin: 'samurai' });
  g._skinWeapon(Object.assign({}, sam, { weapon: old }));
  eq(old.skin, undefined);
  sam.weapon = weapon('greatsword');
  g._skinWeapon(sam);
  const axe = weapon('axe');
  g._skinWeapon(Object.assign({}, sam, { weapon: axe }));
  eq(axe.skin, undefined);
  // упал — одачи на песке, другой подобрал: так и осталось одачи, и крит им звенит
  const odachi = sam.weapon;
  g.ground = [];
  g._dropAll(sam);
  const it = g.ground.find((x) => x.kind === 'weapon');
  eq(it.item, odachi);
  g._pick(b, it);
  eq([b.weapon, b.weapon.skin], [odachi, 'samurai']);
  g.random = () => 0.5;
  g._attack(b, c);
  eq(g.events.filter((e) => e.type === 'hit').pop().skin, 'samurai');
});

test('световые мечи sulffur_: одноручный, двуручный и рапира особые и остаются особыми у подобравшего', () => {
  const g = game({ settings: { death: 0 } });
  const [d, b] = join(g, 'sulffur_', 'B');
  for (const type of ['sword', 'greatsword', 'rapier']) {
    d.weapon = weapon(type);
    g._skinWeapon(d);
    eq(d.weapon.skin, 'darklord');
  }
  const saber = d.weapon;
  g.ground = [];
  g._dropAll(d);
  g._pick(b, g.ground.find((x) => x.kind === 'weapon'));
  eq([b.weapon, b.weapon.skin], [saber, 'darklord']);
});

test('одноручная катана Seruka: её двуручный меч особый, кузня даёт только его, у подобравшего остаётся особым', async () => {
  const { forgeTypes } = await import('../../site/js/engine.js');
  eq(forgeTypes('seruka'), ['greatsword']);
  const g = game({ settings: { death: 0 } });
  const [s, b] = join(g, 'Seruka', 'B');
  s.weapon = weapon('greatsword');
  g._skinWeapon(s);
  eq(s.weapon.skin, 'onna');
  // другое оружие у неё обычное
  const sword = weapon('sword');
  g._skinWeapon(Object.assign({}, s, { weapon: sword }));
  eq(sword.skin, undefined);
  const katana = s.weapon;
  g.ground = [];
  g._dropAll(s);
  g._pick(b, g.ground.find((x) => x.kind === 'weapon'));
  eq([b.weapon, b.weapon.skin, b.weapon.type], [katana, 'onna', 'greatsword']);
});

test('стример смотрит чужую карточку через «@ник проф», сам в игру не входит; зрителю так нельзя', () => {
  const g = game({ settings: { death: 0 } });
  join(g, 'B');
  g.feed('Host', '@B проф', { login: 'host', streamer: true });
  eq(g.cards.map((c) => c.login), ['b']);
  eq(g.members.has('host'), false);
  // нет такого в игре — ничего
  g.feed('Host', '@nobody профиль', { login: 'host', streamer: true });
  eq(g.cards.map((c) => c.login), ['b']);
  // зритель так не может
  g.cards = [];
  g.feed('C', '@b проф', { login: 'c' });
  eq(g.cards.map((c) => c.login), []);
});

test('Sumaizu на чужом канале может смотреть чужие карточки, как стример', () => {
  const g = game({ settings: { death: 0 } });
  join(g, 'B');
  g.feed('Sumaizu', '@B проф', { login: 'sumaizu' });
  eq(g.cards.map((c) => c.login), ['b']);
});

test('крит помечает замах (critSwing — для удара на крит у онна-муся), новый замах метку снимает', () => {
  const g = game({ settings: { death: 0 } });
  const [a, b] = join(g, 'A', 'B');
  a.weapon = weapon('greatsword');
  a.fate = b.fate = 'fight';
  b.hp = 1e6;
  // первый бросок — уворот (мимо), второй — крит
  const rolls = [0.99, 0];
  g.random = () => (rolls.length ? rolls.shift() : 0.5);
  g._attack(a, b);
  eq(a.critSwing, true);
  // тот же замах по второму под двуручником — метка остаётся
  g._startSwing(a, 'hit');
  eq(a.critSwing, true);
  a.swing = 0;
  g.random = () => 0.99;
  g._attack(a, b);
  eq(a.critSwing, false);
});

test('парагон: после боя получает парагон и начинает с нуля, выжившие — много опыта', () => {
  const g = game({ settings: { death: 0 }, mode: null });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  a.level = PARAGON.level;
  a.fights = PARAGON.fights;
  a.amulet = true;
  a.coins = 999;
  g.open();
  g.next();
  eq(g.mode, 'paragon');
  for (const m of [b, c]) {
    m.hp = -1;
    g._knockOut(m, a);
  }
  fight(g);
  const fresh = g.members.get('a');
  ok(fresh !== a);
  eq([fresh.level, fresh.paragon, fresh.points, fresh.coins, fresh.amulet, fresh.weapon],
    [1, 1, START_POINTS, START_COINS + PARAGON.coins, true, null], 'выстоял — с божественным амулетом; очков парагон не даёт');
  eq(fresh.fights, 0, 'бои для следующего парагона считаются заново');
  eq(g.results.mode, 'paragon');
  eq(g.results.ascended.paragon, 1);
  for (const m of [b, c]) {
    const row = g.results.rows.find((r) => r.login === m.login);
    ok(row.xp >= PARAGON.reward.beaten.xp, m.login + ' ' + row.xp);
  }
});

test('парагон остаётся за игроком и после смерти', () => {
  const store = new Map(), storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const roster = new Roster(storage, 'k');
  const g = new Game(SETTINGS, roster);
  g.open();
  g.feed('A', 'привет', { login: 'a' });
  const a = g.members.get('a');
  a.paragon = 2;
  roster.put(a);
  roster.bury(a, 'B', 0);
  roster.save();
  const again = new Game(SETTINGS, new Roster(storage, 'k'));
  again.open();
  again.feed('A', 'привет', { login: 'a' });
  const b = again.members.get('a');
  eq([b.paragon, b.points, b.coins], [2, START_POINTS, START_COINS + 2 * PARAGON.coins]);
});

test('парагон только тем, кто провёл хотя бы ' + PARAGON.fights + ' боёв — афк-тренировкой не накопить', () => {
  const g = game({ mode: null });
  const [a] = join(g, 'A', 'B', 'C');
  a.level = PARAGON.level + 3;
  a.fights = PARAGON.fights - 1;
  g.open();
  no(g.nextMode === 'paragon');
  g.next();
  no(g.mode === 'paragon');
  fight(g);
  g.next();
  eq(g.members.get('a').fights, PARAGON.fights);
  eq(g.nextMode, 'paragon');
});

test('Яма со львами: раненым выходят львы слабее', () => {
  const mightFor = (part) => {
    const g = game({ mode: 'pit' });
    for (const m of join(g, 'A', 'B', 'C', 'D')) m.hp = maxHp(m) * part;
    g.next();
    return g.fighters.find((f) => f.lion).might;
  };
  ok(mightFor(0.4) < mightFor(1) * 0.8);
});

test('смертность: перебор урона почти не влияет, новичка крит не добивает чаще чем в 1.25 раза', () => {
  eq(deathChance(0.1, 0, 150), 0.1);
  ok(Math.abs(deathChance(0.1, 1000, 150) - 0.125) < 1e-9);
  eq(deathChance(1, 0, 150), 1);
});

test('за каждый удар по врагу — +' + HIT_REWARD.xp + ' опыта и +' + HIT_REWARD.coins + ' монеты к итогам', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  g.random = () => 0.5;
  for (let i = 0; i < 3; i++) g._attack(a, b);
  eq(a.hitsNow, 3);
  b.fate = 'down';
  g._checkEnd();
  fight(g);
  const ra = g.results.rows.find((r) => r.login === 'a');
  eq(ra.hits, 3);
  ok(ra.coins >= HIT_REWARD.coins * 3 && ra.xp >= Math.round(HIT_REWARD.xp * 3));
});

test('за гладиатора, убитого насмерть, — ещё ' + KILL_REWARD.xp + ' опыта и ' + KILL_REWARD.coins + ' монет', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  g.next();
  b.hp = -5;
  g._knockOut(b, a);
  eq([b.fate, a.slainNow], ['dead', 1]);
  c.fate = 'down';
  g._checkEnd();
  fight(g);
  const ra = g.results.rows.find((r) => r.login === 'a');
  eq(ra.slain, 1);
  ok(ra.xp >= KILL_REWARD.xp && ra.coins >= KILL_REWARD.coins, JSON.stringify(ra));
  const plain = (REWARD.standing.xp + REWARD.standing.xpPerKo * ra.kos) * REWARD.champion;
  ok(ra.xp >= KILL_REWARD.xp + Math.round(plain * 0.99), 'бонус сверху обычной награды');
});

test('кровотечение: после крита течёт кровь, на бегу отнимает здоровье, павший с ним гибнет чаще', () => {
  const g = game({ settings: { death: 10 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  b.bleedT = BLEED.time;
  b.bledBy = a;
  b.fleeT = BLEED.time + 1;
  b.fleeCool = 0;
  const hp = b.hp;
  for (let i = 0; i < 20 * BLEED.time + 5; i++) g.step(0.05);
  const lost = (hp - b.hp) / maxHp(b);
  ok(lost > BLEED.share * 0.8 && lost <= BLEED.share + 0.01, 'за всё кровотечение на бегу теряет ' + lost.toFixed(3));
  ok(g.events.some((e) => e.type === 'bleedtick'), 'урон от крови виден цифрой');
  let dead = 0;
  g.random = rng(5);
  for (let i = 0; i < 4000; i++) {
    b.fate = 'fight';
    b.hp = -1;
    b.bleedT = 1;
    g._knockOut(b, a);
    if (b.fate === 'dead') dead++;
  }
  const share = dead / 4000;
  ok(share > 0.12 && share < 0.18, 'с кровотечением гибнет ' + share.toFixed(3));
});

test('щит, отбивший удар, который был бы критом, ломается вдвое чаще', () => {
  const breaks = (crit) => {
    const g = game();
    const [a] = join(g, 'A', 'B');
    g.next();
    g.random = rng(11);
    let n = 0;
    for (let i = 0; i < 6000; i++) {
      a.shield = true;
      a.stunT = 0;
      if (g._blocked(a, crit) && !a.shield) n++;
    }
    return n;
  };
  const plain = breaks(false), hard = breaks(true);
  ok(hard > plain * 1.6 && hard < plain * 2.5, plain + ' → ' + hard);
});



test('кровотечение отнимает здоровье и стоя на месте: за всё время — ' + BLEED.share * 100 + '%', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  b.bleedT = BLEED.time;
  b.bledBy = a;
  b.stunT = BLEED.time + 1;
  a.stunT = BLEED.time + 1;
  const hp = b.hp;
  for (let i = 0; i < 20 * BLEED.time + 5; i++) g.step(0.05);
  ok(Math.abs(hp - b.hp - BLEED.share * maxHp(b)) < 2, hp - b.hp);
});

test('кровотечение замедляет на ' + BLEED.slow * 100 + '%', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  const run = (bleeding) => {
    a.x = 300;
    a.y = 352;
    a.bleedT = bleeding ? 10 : 0;
    const x = a.x;
    g._walkTo(a, 600, 352, 0.5);
    return a.x - x;
  };
  const free = run(false), slow = run(true);
  ok(Math.abs(slow / free - (1 - BLEED.slow)) < 1e-9, free + ' → ' + slow);
  ok(b);
});

test('стенка на стенку: команды случайные, но поровну', () => {
  const sizes = new Set(), firsts = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const g = game({ mode: 'teams', random: rng(seed) });
    const people = join(g, 'A', 'B', 'C', 'D', 'E', 'F', 'G');
    g.next();
    const reds = people.filter((m) => m.team === 'red'), blues = people.filter((m) => m.team === 'blue');
    eq(reds.length + blues.length, 7);
    ok(Math.abs(reds.length - blues.length) === 1, 'разница не больше одного');
    sizes.add(reds.length);
    firsts.add(people[0].team);
    ok(g._enemy(reds[0], blues[0]));
    no(g._enemy(reds[0], reds[1]), 'свои');
    ok(Math.max(...reds.map((m) => m.x)) < Math.max(...blues.map((m) => m.x)), 'красные слева');
  }
  eq(sizes, new Set([3, 4]), 'лишний попадает то к красным, то к синим');
  eq(firsts.size, 2, 'один и тот же игрок попадает в разные команды');
});

test('стенка на стенку: бой до последней команды, победителям больше, устоявшим ещё больше, смерть возможна', () => {
  const g = game({ mode: 'teams', settings: { death: 100 } });
  const people = join(g, 'A', 'B', 'C', 'D');
  g.next();
  const [a, b, c, d] = people;
  // команды случайные — для проверки расставляем сами
  a.team = d.team = 'red';
  b.team = c.team = 'blue';
  b.hp = -5;
  g._knockOut(b, a);
  eq(b.fate, 'dead');
  c.fate = 'down';
  g._checkEnd();
  ok(g.endIn !== null, 'синих не осталось — конец');
  fight(g);
  const r = g.results;
  eq([r.mode, r.winTeam], ['teams', 'red']);
  const row = (m) => r.rows.find((x) => x.login === m.login);
  const base = (x) => x.xp - 3 * x.hits;
  ok(base(row(d)) >= TEAMS.reward.win.standing.xp, 'победитель устоял');
  ok(base(row(d)) > base(row(c)), 'павший проигравший — меньше');
  no(g.members.has('b'), 'погибший пропал');
  eq(a.team, null, 'после боя команд нет');
});

test('режимы: стенка на стенку выпадает так же часто, как все против всех', () => {
  const counts = { pit: 0, duel: 0, ffa: 0, teams: 0 };
  const random = rng(41);
  const g = new Game(clean({}), new Roster(), { random });
  for (let i = 0; i < 4000; i++) counts[g._rollMode()]++;
  ok(Math.abs(counts.teams - counts.ffa) < 250, JSON.stringify(counts));
  ok(counts.teams > 1200, JSON.stringify(counts));
});

test('множитель парагона: растёт с силой и числом соперников, раненые считаются слабее, не меньше ×1 и не больше предела', () => {
  const crowd = (n, level, str) => Array.from({ length: n }, () => {
    const g = Object.assign(newGladiator('x', 'X', '#fff', 0), { level, str, vit: str, weapon: weapon('sword') });
    g.hp = maxHp(g);
    return g;
  });
  const [boss] = crowd(1, 10, 10);
  const [low, high] = PARAGON.boost.range;
  eq(paragonBoost(boss, crowd(1, 1, 0)), low, 'против новичка — как есть');
  const few = paragonBoost(boss, crowd(6, 9, 8)), many = paragonBoost(boss, crowd(12, 9, 8));
  ok(few > low && many > few && many < few * 2, few + ' ' + many);
  ok(paragonBoost(boss, crowd(6, 12, 12)) > few, 'сильнее толпа — больше множитель');
  const [star] = crowd(1, 15, 30), boost = paragonBoost(star, crowd(12, 9, 8));
  ok(boost < many, 'сильному парагону прибавка меньше');
  ok(boost * ratingOf(star) > many * ratingOf(boss), 'но вместе с прибавкой он всё равно сильнее слабого');
  const hurt = crowd(6, 9, 8);
  for (const g of hurt) g.hp /= 2;
  ok(paragonBoost(boss, hurt) < few, 'раненые слабее');
  eq(paragonBoost(boss, crowd(40, 60, 90)), high);
});

test('испытание парагона: сети его не берут, здоровье и урон — под силу толпы', () => {
  const g = game({ mode: null });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  for (const v of [b, c]) {
    Object.assign(v, { level: 15, str: 25, vit: 25, weapon: weapon('sword') });
    v.hp = maxHp(v);
  }
  a.level = PARAGON.level;
  a.fights = PARAGON.fights;
  a.str = 5;
  a.agi = 4;
  a.vit = 6;
  a.hp = maxHp(a);
  const dmg = damageOf(a), hp = maxHp(a), crit = critOf(a), every = attackEvery(a);
  g.open();
  g.next();
  eq(g.boss, a);
  const boost = a.might;
  ok(boost > 1, 'множитель ' + boost);
  ok(Math.abs(damageOf(a) - dmg * boost) < 1e-9 && Math.abs(maxHp(a) - hp * boost) < 1e-9);
  eq([critOf(a), attackEvery(a)], [crit, every], 'ловкость не меняется');
  ok(Math.abs(a.hp - maxHp(a)) < 1e-9);
  g.random = () => 0.99;
  g._net(b, a);
  ok(!(a.stunT > 0), 'сеть не держит');
  fight(g);
  // выстоял — начинает заново; пал — погиб (в испытании насмерть)
  const fresh = g.members.get('a');
  ok(!fresh || !fresh.might && fresh.str === 0);
});




test('двуручник: сектор 160° в сторону цели и в полтора маха длиной', () => {
  const g = game();
  const [a, t, far, side, tooFar] = join(g, 'A', 'T', 'Far', 'Side', 'TooFar');
  g.next();
  a.weapon = weapon('greatsword');
  const reach = reachOf(a);
  a.x = 400; a.y = 350;
  t.x = 400 + reach * 0.9; t.y = 350;
  const at = (v, deg, dist) => { v.x = 400 + Math.cos(deg * Math.PI / 180) * dist; v.y = 350 + Math.sin(deg * Math.PI / 180) * dist; };
  at(far, 45, reach * 1.45);
  at(side, 85, reach * 0.8);
  at(tooFar, 0, reach * 1.6);
  for (const v of [t, far, side, tooFar]) v.agi = 0;
  g.random = always(0.5);
  const hp = new Map([t, far, side, tooFar].map((v) => [v, v.hp]));
  g._swing(a, t, [a, t, far, side, tooFar]);
  ok(t.hp < hp.get(t) && far.hp < hp.get(far), 'цель и тот, что в секторе на полтора маха, задеты');
  eq([side.hp, tooFar.hp], [hp.get(side), hp.get(tooFar)], 'сбоку за 80° и дальше полутора махов — целы');
});

test('короткие команды характеристик: сил, лов, вын', () => {
  const g = game();
  const [a] = join(g, 'A', 'B');
  g.feed('A', 'сил', { login: 'a' });
  g.feed('A', 'лов', { login: 'a' });
  g.feed('A', 'вын', { login: 'a' });
  eq([a.str, a.agi, a.vit, a.points], [1, 1, 1, 0]);
});

test('ловкость ускоряет бег: +' + RUN_PER_AGI * 100 + '% за очко', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  const run = (agi) => {
    a.agi = agi;
    a.x = 300;
    a.y = 352;
    g._walkTo(a, 700, 352, 0.5);
    return a.x - 300;
  };
  const slow = run(0), fast = run(10);
  ok(Math.abs(fast / slow - runOf({ agi: 10 })) < 1e-9 && runOf({ agi: 10 }) > 1.15, slow + ' → ' + fast);
  ok(b);
});

const legendary = (kind, extra) => Object.assign({ kind, rarity: 'legendary', power: 16 }, extra);

test('убил гладиатора насмерть — легендарное оружие становится божественным, гача его не меняет', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  a.weapon = legendary('weapon', { type: 'sword' });
  a.gear.body = legendary('armor', { slot: 'body', power: 26 });
  g.next();
  b.hp = -5;
  g._knockOut(b, a);
  eq(a.weapon.rarity, 'divine');
  ok(Math.abs(weaponMult(a.weapon) - WEAPON_MULT.divine) < 1e-9, 'урон оружия — множитель божественного');
  eq(a.gear.body.rarity, 'legendary', 'сперва оружие, доспех ждёт следующего убийства');
  c.hp = -5;
  g._knockOut(c, a);
  eq([a.gear.body.rarity, a.gear.body.power], ['divine', 26], 'сила та же, что у легендарного');
  ok(['str', 'agi', 'vit'].includes(a.gear.body.stat), 'у божественного доспеха — характеристика');
  eq(rarityOf('divine').color, DIVINE.color);
  const r = { kind: 'item', item: { kind: 'weapon', type: 'greatsword', rarity: 'legendary', power: 99 } };
  g._prize(a, r);
  ok(a.weapon.rarity === 'divine' && r.locked, 'гача не меняет оружие');
  g._prize(a, { kind: 'item', item: { kind: 'armor', slot: 'body', rarity: 'legendary', power: 99 } });
  eq(a.gear.body.rarity, 'divine', 'и доспех');
});

test('божественным становится случайный легендарный доспех, если оружие не легендарное', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  a.weapon = { kind: 'weapon', type: 'sword', rarity: 'epic', power: 11 };
  a.gear.head = legendary('armor', { slot: 'head', power: 13 });
  a.gear.feet = legendary('armor', { slot: 'feet', power: 8 });
  a.gear.legs = { kind: 'armor', slot: 'legs', rarity: 'epic', power: 8 };
  g.next();
  b.hp = -5;
  g._knockOut(b, a);
  eq(a.weapon.rarity, 'epic');
  eq(a.gear.legs.rarity, 'epic');
  eq([a.gear.head.rarity, a.gear.feet.rarity].filter((x) => x === 'divine').length, 1, 'ровно одна вещь');
});

test('без смерти, льва или легендарных вещей божественного не бывает', () => {
  const g = game({ settings: { death: 0 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  a.weapon = legendary('weapon', { type: 'sword' });
  g.next();
  b.hp = -5;
  g._knockOut(b, a);
  eq(b.fate, 'down');
  eq(a.weapon.rarity, 'legendary', 'просто повалил — не считается');
});

test('гача поднимает редкость своего оружия: вид и заточка те же; та же или ниже — выбрасывается', () => {
  const g = game();
  const [a] = join(g, 'A', 'B');
  a.weapon = { kind: 'weapon', type: 'sword', rarity: 'rare', sharp: 2 };
  g._prize(a, { kind: 'item', item: { kind: 'weapon', type: 'sword', rarity: 'epic' } });
  eq([a.weapon.type, a.weapon.rarity, a.weapon.sharp], ['sword', 'epic', 0], 'новая редкость — заточка с нуля');
  const same = { kind: 'item', item: { kind: 'weapon', type: 'sword', rarity: 'epic' } };
  g._prize(a, same);
  no(same.equipped, 'та же — не меняет');
  g._prize(a, { kind: 'item', item: { kind: 'weapon', type: 'sword', rarity: 'rare' } });
  eq(a.weapon.rarity, 'epic', 'ниже — не меняет');
  a.gear.body = { kind: 'armor', slot: 'body', rarity: 'epic', power: 19 };
  g._prize(a, { kind: 'item', item: { kind: 'armor', slot: 'body', rarity: 'epic', power: 17 } });
  eq(a.gear.body.power, 19, 'доспех — по-прежнему только если крепче');
});

test('гача: оружие выпадает только своего вида; с легендарного оружия и доспеха они больше не выпадают', () => {
  const random = rng(5);
  const owner = { weapon: { type: 'trident', rarity: 'rare' }, gear: { head: { rarity: 'legendary' } }, shield: true, nets: 0,
    amulet: false };
  const kinds = new Set(), slots = new Set();
  for (let i = 0; i < 4000; i++) {
    const r = spin(random, owner);
    if (r.item && r.item.kind === 'weapon') kinds.add(r.item.type);
    if (r.item && r.item.kind === 'armor') slots.add(r.item.slot);
  }
  eq([...kinds], ['trident']);
  no(slots.has('head'), 'легендарный шлем — шлемов больше нет');
  owner.weapon.rarity = 'divine';
  for (let i = 0; i < 2000; i++) {
    const r = spin(random, owner);
    no(r.item && r.item.kind === 'weapon', 'божественное оружие не выпадает');
  }
  // всё легендарное, вторая рука занята, амулет есть — выпадать нечему: крутка не идёт и монеты целы
  const full = { weapon: { type: 'sword', rarity: 'legendary' }, shield: true, nets: 0, amulet: true, ring: true,
    gear: { head: { rarity: 'legendary' }, body: { rarity: 'divine' }, legs: { rarity: 'legendary' }, feet: { rarity: 'legendary' } } };
  eq(spin(random, full), null);
  const g = game({ settings: { ludus: 900 } });
  const [a] = join(g, 'A');
  Object.assign(a, full, { coins: 100 });
  g.feed('A', 'гача', { login: 'a' });
  for (let i = 0; i < 20 * 20; i++) g.step(0.05);
  eq([g.spinNow, g.spins.length, a.coins], [null, 0, 100]);
});

test('гача: с одноручным оружием и пустой второй рукой щит и сеть выпадают по 20%, мешка с песком нет', () => {
  const share = (owner) => {
    const random = rng(9), counts = {};
    for (let i = 0; i < 30000; i++) {
      const r = spin(random, owner);
      counts[r.kind] = (counts[r.kind] || 0) + 1;
    }
    return ['shield', 'net', 'sand', 'amulet', 'ring'].map((kind) => (counts[kind] || 0) / 30000);
  };
  const free = { shield: false, nets: 0, amulet: false, ring: false };
  for (const type of ['sword', 'spear', 'trident']) {
    const [sh, net, sand, am, ring] = share(Object.assign({ weapon: { type } }, free));
    ok([sh, net].every((x) => Math.abs(x - 0.2) < 0.02) && sand === 0 && Math.abs(am - 0.03) < 0.01 && Math.abs(ring - 0.03) < 0.01,
      type + ': ' + [sh, net, sand, am, ring]);
  }
  for (const type of ['greatsword', 'axe', 'hammer']) {
    eq(share(Object.assign({ weapon: { type } }, free)).slice(0, 3), [0, 0, 0], type + ' — никогда');
  }
  eq(share(Object.assign({ weapon: { type: 'sword' } }, free, { shield: true })).slice(0, 3), [0, 0, 0], 'рука занята — никогда');
  eq(OUTCOMES.some((o) => o.id === 'sand'), false, 'мешка с песком в гаче нет');
});

test('кузня: выковал или перековал двуручное — вещь из второй руки пропадает', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  for (const [m, hand] of [[a, { shield: true }], [b, { nets: 1 }]]) {
    Object.assign(m, { weapon: weapon('sword') }, hand);
    const result = { kind: 'reroll', type: 'axe', rarity: 'rare' };
    g._prize(m, result);
    eq([m.weapon.type, m.weapon.rarity, m.shield, m.nets, result.offhandLost], ['axe', 'rare', false, 0, true], m.name);
  }
  // одноручное — щит остаётся
  Object.assign(a, { weapon: weapon('sword'), shield: true });
  g._prize(a, { kind: 'reroll', type: 'trident', rarity: 'rare' });
  eq([a.weapon.type, a.shield], ['trident', true]);
});

test('секира раскалывает щит куда чаще меча', () => {
  for (const [type, broken] of [['axe', true], ['sword', false]]) {
    const g = game();
    const [a, b] = join(g, 'A', 'B');
    g.next();
    a.weapon = weapon(type);
    b.shield = true;
    b.agi = 0;
    // уклонение, крит, блок, поломка (0.4: меч — нет, секира — да)
    g.random = queue(0.99, 0.99, 0.01, 0.4);
    g._attack(a, b);
    eq(b.shield, !broken, type);
  }
});

test('молот бьёт реже и мажет чаще, зато оглушает: звёздочки, не бьёт и не уворачивается', () => {
  ok(attackEvery({ str: 0, agi: 0, weapon: weapon('hammer') }) > attackEvery({ str: 0, agi: 0, weapon: weapon('sword') }));
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  a.weapon = weapon('hammer');
  b.agi = 0;
  // промах: уворот 5% + молот 8% — 0.11 мимо
  g.random = queue(0.11);
  const hp = b.hp;
  g._attack(a, b);
  eq(b.hp, hp, 'молот промахнулся');
  // уклонение, крит, разброс, оглушение
  g.random = queue(0.99, 0.99, 0.5, 0.01);
  g._attack(a, b);
  ok(b.stunT > 1 && b.dazed, 'оглушён');
  ok(g.events.some((e) => e.type === 'daze' && e.login === 'b'));
});

test('трезубец выбивает оружие: оно летит на песок, а безоружный бежит за ним', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  a.weapon = weapon('trident');
  const sword = b.weapon = weapon('sword', 6);
  b.agi = 0;
  // уклонение, крит, разброс, выбить
  g.random = queue(0.99, 0.99, 0.5, 0.01);
  g._attack(a, b);
  eq(b.weapon, null, 'выбили');
  ok(b.stunT >= 1 && b.dazed, 'на секунду дезориентирован — стоит на месте');
  ok(g.projectiles.some((p) => p.kind === 'fling' && p.item === sword));
  g.random = rng(3);
  for (let i = 0; i < 20 * 3 && !g.ground.length; i++) g._stepProjectiles(0.05);
  const lying = g.ground.find((it) => it.item === sword);
  ok(lying && Math.hypot(lying.x - b.x, lying.y - b.y) > 60, 'улетело далеко');
  a.x = 50; a.y = 50;
  for (let i = 0; i < 20 * 8 && b.weapon !== sword && b.fate === 'fight'; i++) g._stepBattle(0.05);
  eq(b.weapon, sword, 'подобрал своё');
});

test('оружие на песке: берут лучшее, если до него вдвое ближе, чем до врага', () => {
  const setup = (rarity, far) => {
    const g = game();
    const [a, b] = join(g, 'A', 'B');
    g.next();
    a.weapon = weapon('sword');
    b.weapon = weapon('sword');
    a.x = 300; a.y = 300; b.x = 300 + 300; b.y = 300;
    const item = Object.assign(weapon('sword'), { rarity });
    g._lay({ kind: 'weapon', item, owner: 'x' }, a.x - far, a.y, 0);
    // dt побольше — шанс решиться сработает наверняка, и за этот шаг он дойдёт и поднимет
    g._seekGround(a, g._standing(), 10);
    return a.weapon === item;
  };
  ok(setup('legendary', 60), 'лучше и рядом — берёт');
  no(setup('rare', 60), 'не лучше — не берёт');
  no(setup('legendary', 200), 'дальше половины пути до врага — не берёт');
});

test('без оружия: бежит к ближайшему, что не хуже прежнего вдвое, иначе — за своим', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  const mine = Object.assign(weapon('sword'), { rarity: 'legendary', sharp: 5 });
  a.weapon = mine;
  const rating = g._ratingWith(a, mine);
  a.weapon = null;
  a.lost = { item: mine, rating };
  a.x = 300; a.y = 300;
  b.stunT = 100;
  b.x = 700;
  g._lay({ kind: 'weapon', item: mine, owner: 'a' }, 450, 300, 0);
  const weak = { kind: 'weapon', type: 'sword', rarity: 'plain', sharp: 0 };
  g._lay({ kind: 'weapon', item: weak, owner: 'x' }, 330, 300, 0);
  ok(g._ratingWith(a, weak) < rating * 0.5);
  g._seekGround(a, g._standing(), 0.05);
  eq(a.goFor.item, mine, 'слабое рядом — бежит за своим');
  a.goFor = null;
  // своё ценится втрое ближе: чужое не хуже вдвое в 60 шагах против своего в 150 — всё равно за своим
  const fair = Object.assign(weapon('spear'), { rarity: 'epic', sharp: 3 });
  g._lay({ kind: 'weapon', item: fair, owner: 'x' }, 360, 300, 0);
  g._seekGround(a, g._standing(), 0.05);
  eq(a.goFor.item, mine, 'своё дальше, но не втрое — за своим');
  a.goFor = null;
  const near = Object.assign(weapon('spear'), { rarity: 'epic', sharp: 3 });
  g._lay({ kind: 'weapon', item: near, owner: 'x' }, 335, 300, 0);
  g._seekGround(a, g._standing(), 0.05);
  eq(a.goFor.item, near, 'чужое намного ближе — его');
  // своё копьё ещё летит — чужое не хватает, ждёт
  a.goFor = null;
  g.ground = g.ground.filter((it) => it.item !== mine);
  g.projectiles.push({ kind: 'spear', item: mine, owner: 'a', x: 400, y: 300, tx: 450, ty: 300 });
  g._seekGround(a, g._standing(), 0.05);
  eq(a.goFor, null, 'ждёт своё');
});

test('упавший роняет оружие и вещи; после боя всё возвращается владельцам, кроме сломанного и брошенного', () => {
  const g = game();
  const [a, b, c] = join(g, 'A', 'B', 'C');
  const swordA = a.weapon = weapon('sword', 5);
  const axeB = b.weapon = weapon('axe', 9);
  c.weapon = weapon('sword', 3);
  a.shield = true;
  g.next();
  g._knockOut(b, c);
  ok(g.ground.some((it) => it.item === axeB), 'секира на песке');
  // A подбирает чужую секиру, теряет щит (раскололся)
  const it = g.ground.find((x) => x.item === axeB);
  g._pick(a, it);
  eq([a.weapon, a.weaponOf], [axeB, 'b']);
  ok(g.ground.some((x) => x.item === swordA), 'свой меч — на песке');
  g.random = queue(0.99, 0.99, 0.01, 0.01);
  a.weapon = swordA;
  g._attack(c, a);
  a.weapon = axeB;
  eq(a.shield, false, 'щит раскололся');
  // в бою в хранилище — своё
  g.roster.put(a);
  eq(g.roster.data.get('a').weapon.type, 'sword');
  g.random = rng(4);
  g._endBattle();
  eq([a.weapon, a.shield, b.weapon], [swordA, false, axeB]);
  eq(g.ground.length, 0);
});

test('сеть после боя снова в руке, даже если её не успели подобрать', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  a.nets = 1;
  g.next();
  a.netCool = 4;
  g._endBattle();
  eq([a.nets, a.netCool], [1, 0]);
});

test('убил чужим легендарным — качается не оружие, а доспех', () => {
  const g = game();
  const [a] = join(g, 'A', 'B');
  g.next();
  const blade = { kind: 'weapon', type: 'sword', rarity: 'legendary', power: 16 };
  a.weapon = blade;
  a.weaponOf = 'b';
  a.gear.body = { kind: 'armor', slot: 'body', rarity: 'legendary', power: 26 };
  g._bless(a);
  eq([a.weapon, a.gear.body.rarity], [blade, 'divine']);
  // своё легендарное — качается оружие, и после боя оно тоже божественное
  const own = { kind: 'weapon', type: 'axe', rarity: 'legendary', power: 16 };
  a.weapon = own;
  a.home.weapon = own;
  a.weaponOf = 'a';
  g._bless(a);
  eq([a.weapon.rarity, a.home.weapon.rarity], ['divine', 'divine']);
});

test('добил своим брошенным легендарным копьём — божественным становится копьё', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  const spear = { kind: 'weapon', type: 'spear', rarity: 'legendary', power: 16 };
  a.weapon = spear;
  a.home.weapon = spear;
  a.gear.body = { kind: 'armor', slot: 'body', rarity: 'legendary', power: 26 };
  b.x = a.x + 150;
  b.y = a.y;
  b.hp = 1;
  b.fleeT = 2;
  b.agi = 0;
  g._throw(a, b, 'spear');
  eq(a.weapon, null);
  g.random = () => 0.5;
  for (let i = 0; i < 20 && g.projectiles.length; i++) g._stepProjectiles(0.05);
  eq(b.fate, 'dead');
  eq([spear.rarity, a.gear.body.rarity], ['divine', 'legendary'], 'качается копьё, а не доспех');
  ok(g.ground.some((it) => it.item === spear), 'божественное копьё лежит на песке');
  g._endBattle();
  eq(a.weapon.rarity, 'divine', 'и после боя оно у владельца божественное');
});

test('тренировка: у каждого столба два места, на занятое никто не встаёт; кому не хватило — разминается', () => {
  const g = game();
  const all = join(g, ...Array.from({ length: 40 }, (_, i) => 'T' + i));
  for (let i = 0; i < 20 * 20; i++) g.step(0.05);
  const spots = all.map((m) => m.spot).filter(Boolean);
  eq(new Set(spots).size, spots.length, 'у каждого своё место');
  ok(spots.every((id) => POST_SPOTS.some((s) => s.id === id) || WARM_SPOTS.some((s) => s.id === id)));
  // все места у столбов заняты — новичок идёт разминаться на песок
  all.forEach((m, i) => {
    m.spot = POST_SPOTS[i] ? POST_SPOTS[i].id : WARM_SPOTS[i].id;
  });
  const [late] = join(g, 'Late');
  ok(late.drill && WARM_SPOTS.some((s) => s.id === late.spot), 'разминается');
  eq(late.dummy, null);
  // у столба стоит лицом к нему
  const free = POST_SPOTS[0];
  all[0].spot = null;
  g.random = () => 0.9;
  const at = g._spot(late, 'train');
  eq([at.x, at.y, late.spot, late.spotFace], [free.x, free.y, free.id, free.face]);
});

const until = (g, done, seconds = 60) => {
  for (let i = 0; i < 20 * seconds && !done(); i++) g.step(0.05);
};
const idle = (g) => !g.forgeNow && !g.forging.length && !g.spinNow && !g.spins.length;

test('заточка: «улучшить» за 100 монет у точила, +1 за удачную; шанс падает, +10 — урон втрое', () => {
  eq(sharpChance(0), 1, '+1 — наверняка');
  ok(Math.abs(sharpChance(1) - 0.8) < 1e-9, '+2 — 0,8 от прошлой ступени');
  ok(Math.abs(sharpChance(4) - SHARPEN.chance * SHARPEN.fall ** 4) < 1e-9);
  ok(Math.abs(sharpChance(5) / sharpChance(4) - SHARPEN.fall) < 1e-9, 'шанс падает в геометрической прогрессии');
  ok(sharpChance(9) < 0.2);
  ok(Math.abs(sharpChance(6, 2) - sharpChance(6) - 0.2) < 1e-9, 'две неудачи на ступени — +20% чистыми');
  const blade = { kind: 'weapon', type: 'sword', rarity: 'rare', sharp: 10 };
  ok(Math.abs(weaponMult(blade) - 2 * WEAPON_MULT.rare) < 1e-9, '+10 — вдвое');
  const g = game({ settings: { ludus: 900 } });
  const [a] = join(g, 'A');
  g.feed('A', 'улучшить', { login: 'a' });
  eq(g.forging.length, 0, 'без оружия точить нечего');
  a.weapon = weapon('sword');
  a.coins = SHARPEN.price * 2 + 50;
  g.feed('A', 'улучшить все', { login: 'a' });
  eq([g.forging.length, a.place], [2, 'sharpen'], 'на сколько хватает денег; идёт к точилу');
  g.random = () => 0.01;
  until(g, () => idle(g));
  eq([a.weapon.sharp, a.coins, a.place], [2, 50, 'train']);
});

test('заточка: неудача — оружие цело, следующая на 10% вернее, но с шансом 25% ломается; дальше +10 не точится', () => {
  eq(SHARPEN.breaks, 0.25);
  const g = game();
  const [a] = join(g, 'A');
  a.weapon = Object.assign(weapon('axe'), { sharp: 6 });
  const seq = (...xs) => () => xs.shift();
  g.random = seq(0.99, 0.9);
  const miss = g._roll(a, { kind: 'sharpen' });
  eq([miss.ok, miss.broke, miss.to], [false, false, 6]);
  g._prize(a, miss);
  eq([a.weapon.sharp, a.weapon.fails], [6, 1], 'не вышло — заточка та же, неудача копится');
  g.random = seq(0.99, 0.9);
  const again = g._roll(a, { kind: 'sharpen' });
  ok(Math.abs(again.chance - sharpChance(6) - SHARPEN.pity) < 1e-9, 'шанс +10%');
  g._prize(a, again);
  eq(a.weapon.fails, 2);
  g.random = seq(0.01);
  const up = g._roll(a, { kind: 'sharpen' });
  g._prize(a, up);
  eq([a.weapon.sharp, a.weapon.fails], [7, undefined], 'вышло — неудачи сброшены');
  a.weapon = Object.assign(weapon('axe'), { sharp: 6 });
  g.random = seq(0.99, SHARPEN.breaks - 0.01);
  const broke = g._roll(a, { kind: 'sharpen' });
  ok(broke.broke);
  g.lines = [];
  g._prize(a, broke);
  eq(a.weapon, null, 'сломалось');
  eq(g.lines.map((l) => l.kind), ['broke']);
  a.weapon = Object.assign(weapon('sword'), { sharp: SHARPEN.max });
  a.coins = 1000;
  g.feed('A', 'улучшить', { login: 'a' });
  for (let i = 0; i < 20 * 10; i++) g.step(0.05);
  eq([a.weapon.sharp, a.coins], [SHARPEN.max, 1000], '+10 — предел, монеты целы');
});

test('перековка: «реролл» за 300 — другой вид, та же редкость, заточка сначала', () => {
  const g = game({ settings: { ludus: 900 } });
  const [a] = join(g, 'A');
  a.weapon = { kind: 'weapon', type: 'sword', rarity: 'epic', sharp: 3 };
  a.coins = REFORGE.price + 10;
  g.feed('A', 'реролл', { login: 'a' });
  g.feed('A', 'реролл', { login: 'a' });
  eq([g.forging.length, a.place], [1, 'forge'], 'одна перековка за раз; идёт к наковальне');
  until(g, () => idle(g));
  ok(a.weapon.type !== 'sword' && TYPES.includes(a.weapon.type), a.weapon.type);
  eq([a.weapon.rarity, a.weapon.sharp, a.coins, a.place], ['epic', 0, 10, 'train']);
  for (let i = 0; i < 300; i++) ok(forgeSpin(Math.random, 'axe') !== 'axe');
});

test('победная музыка скина: один на арене с огоньком — раз на огонёк, бой ждёт её конца; триумф парагона — всегда', () => {
  const g = game({ settings: { death: 0 } });
  const [h, b] = join(g, 'higashi_vo', 'B');
  // эта победа зажигает огонёк — музыка, победитель ликует, итоги — после неё
  h.streak = FLAME.streak - 1;
  g.next();
  b.fate = 'down';
  g._checkEnd();
  eq(g.events.filter((e) => e.type === 'anthem').map((e) => e.kind), ['gachi']);
  ok(g.endIn >= ANTHEMS.gachi && h.triumph && h.anthem);
  fight(g);
  eq([h.streak, h.anthem], [FLAME.streak, true]);
  // с тем же огоньком — уже не играет; парагон, выстоявший против всех, — играет всегда
  const before = g.events.filter((e) => e.type === 'anthem').length;
  g._anthem([h], null);
  eq(g.events.filter((e) => e.type === 'anthem').length, before);
  g._anthem([h], h);
  eq(g.events.filter((e) => e.type === 'anthem').length, before + 1);
  // огонёк погас — флаг снят, с новым огоньком снова сыграет
  const k = game({ settings: { death: 0 } });
  const [x, y] = join(k, 'higashi_vo', 'Y');
  Object.assign(x, { streak: FLAME.streak + 2, anthem: true });
  k.next();
  x.fate = 'down';
  k._checkEnd();
  eq(k.events.filter((e) => e.type === 'anthem').length, 0);
  fight(k);
  eq([x.streak, x.anthem], [0, false]);
  // у самурая своя музыка, длиннее — бой ждёт её конца
  const q = game({ settings: { death: 0 } });
  const [sa, sb] = join(q, 'Sumaizu', 'Q');
  sa.streak = FLAME.streak - 1;
  q.next();
  sb.fate = 'down';
  q._checkEnd();
  eq(q.events.filter((e) => e.type === 'anthem').map((e) => e.kind), ['samurai']);
  ok(q.endIn >= ANTHEMS.samurai && sa.triumph);
  // у черепахи, качка и тёмного лорда — тоже свои
  for (const [login, kind] of [['nord2673', 'turtle'], ['promiskuitet86', 'jock'], ['sulffur_', 'darklord']]) {
    const r = game({ settings: { death: 0 } });
    const [wa, wb] = join(r, login, 'W');
    wa.streak = FLAME.streak - 1;
    r.next();
    wb.fate = 'down';
    r._checkEnd();
    eq(r.events.filter((e) => e.type === 'anthem').map((e) => e.kind), [kind]);
    ok(r.endIn >= ANTHEMS[kind] && wa.triumph);
  }
  // у скинов без победной музыки — ничего
  const m = game();
  const [s1, s2] = join(m, 'seruka', 'Z');
  s1.streak = FLAME.streak;
  m.next();
  s2.fate = 'down';
  m._checkEnd();
  eq(m.events.filter((e) => e.type === 'anthem').length, 0);
});

test('личные скины: подобранное в бою чужое оружие не становится особым и возвращается хозяину прежним', () => {
  const g = game({ settings: { death: 0 } });
  const [d, b] = join(g, 'sulffur_', 'B');
  d.weapon = weapon('sword');
  g._skinWeapon(d);
  b.weapon = weapon('greatsword');
  const own = b.weapon;
  g.next();
  // тёмный лорд подобрал чужой двуручник — в руках обычный меч, не световой
  g.ground = [];
  g._dropAll(b);
  g._pick(d, g.ground.find((x) => x.kind === 'weapon'));
  eq(d.weapon, own);
  g._skinWeapon(d);
  eq(own.skin, undefined);
  g._endBattle();
  eq([b.weapon, b.weapon.skin], [own, undefined]);
  // уже испорченные сохранения: чужая пометка снимается при загрузке и при входе
  const store = new Map(), storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  store.set('k', JSON.stringify({ alive: { c: { name: 'C', color: '#ff0000', weapon: { kind: 'weapon', type: 'greatsword',
    rarity: 'rare', sharp: 0, skin: 'darklord' } } } }));
  eq(new Roster(storage, 'k').get('c').weapon.skin, undefined);
  const x = Object.assign({}, b, { login: 'x', weaponOf: 'x', home: null, weapon: { kind: 'weapon', type: 'sword', rarity: 'rare', skin: 'samurai' } });
  g._skinWeapon(x);
  eq(x.weapon.skin, undefined);
});

test('личные скины: кузня и перековка дают только своё оружие, перековывать единственный вид нельзя', () => {
  const g = game({ settings: { ludus: 900 } });
  const [d, j, sam] = join(g, 'sulffur_', 'promiskuitet86', 'Sumaizu');
  // первое оружие из кузни — только свои виды
  for (let i = 0; i < 200; i++) {
    ok(['sword', 'greatsword', 'rapier'].includes(g._roll(d, { kind: 'weapon' }).type));
    ok(['sword', 'greatsword'].includes(g._roll(j, { kind: 'weapon' }).type));
    ok(['greatsword', 'spear'].includes(g._roll(sam, { kind: 'weapon' }).type));
  }
  // перековка тёмного лорда — другой свой вид, особый
  d.weapon = { kind: 'weapon', type: 'sword', rarity: 'epic', sharp: 0 };
  d.coins = REFORGE.price;
  g.feed('sulffur_', 'реролл', { login: 'sulffur_' });
  until(g, () => idle(g));
  ok(['greatsword', 'rapier'].includes(d.weapon.type), d.weapon.type);
  eq([d.weapon.skin, d.weapon.rarity], ['darklord', 'epic']);
  // у качка два вида: двуручник перековывается в его одноручный, тоже особый
  j.weapon = { kind: 'weapon', type: 'greatsword', rarity: 'rare', sharp: 0 };
  j.coins = REFORGE.price * 2;
  g.feed('promiskuitet86', 'реролл', { login: 'promiskuitet86' });
  until(g, () => idle(g));
  eq([j.weapon.type, j.weapon.skin], ['sword', 'jock']);
  // подобрал в бою секиру — перековка даст один из его мечей
  j.weapon = { kind: 'weapon', type: 'axe', rarity: 'rare', sharp: 0 };
  g.feed('promiskuitet86', 'реролл', { login: 'promiskuitet86' });
  until(g, () => idle(g));
  ok(['sword', 'greatsword'].includes(j.weapon.type));
  eq([j.weapon.skin, j.coins], ['jock', 0]);
  // скин с одним видом оружия — перековать его нельзя, монеты целы (проверяем на временном наборе)
  SKIN_WEAPONS.jock = ['greatsword'];
  j.weapon = { kind: 'weapon', type: 'greatsword', rarity: 'rare', sharp: 0 };
  j.coins = REFORGE.price;
  g.feed('promiskuitet86', 'реролл', { login: 'promiskuitet86' });
  SKIN_WEAPONS.jock = ['sword', 'greatsword'];
  eq([g.forging.length, j.coins], [0, REFORGE.price]);
});

test('копейщик может метнуть копьё и в далёкую цель, а в ближнюю — нет', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  a.weapon = weapon('spear');
  g.random = () => 0;
  no(g._canThrowFar(a, b, SPEAR.far + 20, 0.05), 'в начале боя, ещё не ударив, — не метает');
  a.struck = true;
  ok(g._canThrowFar(a, b, SPEAR.far + 20, 0.05), 'далеко — может');
  no(g._canThrowFar(a, b, SPEAR.far - 20, 0.05), 'близко — бьёт в руках');
  a.spearCool = 1;
  no(g._canThrowFar(a, b, SPEAR.far + 20, 0.05), 'после подбора — ждёт');
  a.spearCool = 0;
  a.weapon = weapon('sword');
  no(g._canThrowFar(a, b, SPEAR.far + 20, 0.05), 'только копьё');
});

test('ловкость сверх потолка уворота даёт больше крита', () => {
  const at = (agi) => critOf({ agi, weapon: weapon('sword') });
  const before = at(AGI_CAP) - at(AGI_CAP - 1), after = at(AGI_CAP + 1) - at(AGI_CAP);
  ok(after > before * 1.9, before + ' → ' + after);
  eq(dodgeOf({ agi: AGI_CAP + 10 }), dodgeOf({ agi: AGI_CAP }), 'уворот упёрся в потолок');
});

test('выносливость: +' + HP_PER_VIT + ' здоровья за очко', () => {
  eq(maxHp({ level: 1, vit: 1 }) - maxHp({ level: 1, vit: 0 }), 40);
});

test('испытание парагона: от критов не убегает, кровотечения нет, а его жертвы гибнут как обычно', () => {
  const g = game({ mode: null, settings: { death: 100 } });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  a.level = PARAGON.level;
  a.fights = PARAGON.fights;
  g.open();
  g.next();
  eq(g.boss, a);
  a.hp = 1e6;
  g.random = () => 0;
  for (let i = 0; i < 5; i++) g._attack(b, a);
  ok(!(a.fleeT > 0), 'не убегает от крита');
  ok(!(a.bleedT > 0), 'кровь не течёт');
  // и от тяжёлых ран не бежит
  a.hp = maxHp(a) * 0.1;
  a.fleeCool = 0;
  for (let i = 0; i < 20; i++) g._stepBattle(0.05);
  ok(!(a.fleeT > 0), 'израненный не убегает');
  c.hp = -5;
  g._knockOut(c, a);
  eq(c.fate, 'dead', 'убитый парагоном погибает как обычно');
});

test('сеть бросают и вплотную, не только издали — иначе на дуэли сеть часто так и не летит', () => {
  const g = game({ mode: 'duel' });
  join(g, 'A', 'B', 'C');
  g.next();
  g.next();
  const [left] = g.duel.left, [right] = g.duel.right;
  left.nets = 1;
  left.shield = false;
  left.weapon = weapon('sword');
  right.x = left.x + 30;
  right.y = left.y;
  left.target = right;
  left.retarget = 10;
  let thrown = false;
  for (let i = 0; i < 20 * 15 && !thrown; i++) {
    g.step(0.05);
    thrown = g.events.some((e) => e.type === 'throw' && e.kind === 'net' && e.login === left.login);
  }
  ok(thrown, 'вплотную сеть тоже летит');
});

test('добили критом — гибнет в ' + CRIT_KILL + ' раза чаще', () => {
  const g = game({ settings: { death: 10 } });
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  const rate = (crit) => {
    g.random = rng(21);
    let dead = 0;
    for (let i = 0; i < 6000; i++) {
      b.fate = 'fight';
      b.hp = -1;
      b.bleedT = 0;
      g._knockOut(b, a, crit);
      if (b.fate === 'dead') dead++;
    }
    return dead / 6000;
  };
  const plain = rate(false), hard = rate(true);
  ok(hard / plain > CRIT_KILL - 0.2 && hard / plain < CRIT_KILL + 0.2, plain + ' → ' + hard);
});

test('брошенное копьё: крит вдвое чаще, но промах на 20% чаще', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  a.weapon = weapon('spear');
  b.agi = 0;
  b.shield = false;
  const stats = (ranged) => {
    g.random = rng(13);
    let miss = 0, crit = 0;
    const N = 8000;
    for (let i = 0; i < N; i++) {
      b.hp = 1e9;
      b.fate = 'fight';
      const was = g.events.length;
      g._attack(a, b, { ranged });
      const e = g.events[g.events.length - 1];
      if (e.type === 'miss') miss++;
      else if (e.type === 'hit' && e.crit) crit++;
    }
    return [miss / N, crit / N];
  };
  const [m0, c0] = stats(false), [m1, c1] = stats(true);
  ok(Math.abs(m1 - m0 - SPEAR.miss) < 0.03, 'промах ' + m0 + ' → ' + m1);
  ok(c1 / (1 - m1) > c0 / (1 - m0) * 1.7, 'крит ' + c0 + ' → ' + c1);
});

test('сдаться командой нельзя: «сдаюсь» — просто сообщение в чат', () => {
  const g = game();
  const [a] = join(g, 'A', 'B', 'C');
  g.next();
  g.feed('A', 'сдаюсь', { login: 'a' });
  eq(a.fate, 'fight');
});

// движковые тесты не трогают отрисовку — а синтаксическая ошибка в ней ломает весь оверлей; проверяем, что модули грузятся
test('все модули оверлея и страницы загружаются без синтаксических ошибок', async () => {
  for (const name of ['draw', 'view', 'art', 'handbook', 'stars', 'sound', 'demo', 'chat', 'config', 'overlay', 'page']) {
    try {
      await import('../../site/js/' + name + '.js');
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error(name + '.js: ' + error.message);
    }
  }
});

test('парагон: «Дальше» меняется, когда претендент заходит посреди лудуса, и возвращается, когда он садится на скамью', () => {
  const store = new Map(), storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const roster = new Roster(storage, 'k');
  const first = new Game(SETTINGS, roster, { random: rng(3) });
  first.open();
  first.feed('Hero', 'привет', { login: 'hero' });
  Object.assign(first.members.get('hero'), { level: PARAGON.level, fights: PARAGON.fights });
  roster.put(first.members.get('hero'));
  roster.save();
  const g = new Game(SETTINGS, new Roster(storage, 'k'), { random: rng(5) });
  g.open();
  join(g, 'A', 'B');
  const rolled = g.nextMode;
  no(rolled === 'paragon');
  g.feed('Hero', 'привет', { login: 'hero' });
  eq([g.nextMode, g.nextBoss && g.nextBoss.login], ['paragon', 'hero'], 'зашёл — сверху сразу испытание');
  g.feed('Hero', 'отдых', { login: 'hero' });
  eq([g.nextMode, g.nextBoss], [rolled, null], 'сел на скамью — прежний режим');
  g.feed('Hero', 'трен', { login: 'hero' });
  eq(g.nextMode, 'paragon');
  g.next();
  eq([g.mode, g.boss && g.boss.login], ['paragon', 'hero'], 'и бой — тот, что написан сверху');
});

test('настройки: окошко под вебку — без вебки, с вебкой, витубер; старые ссылки читаются', () => {
  eq(['none', 'cam', 'vtuber', '0', '1', 'false', ''].map((webcam) => clean({ webcam }).webcam),
    ['none', 'cam', 'vtuber', 'none', 'cam', 'none', 'none']);
  eq([clean({ webcam: true }).webcam, clean({ webcam: false }).webcam, clean({}).webcam], ['cam', 'none', 'cam']);
  eq([toQuery({ webcam: 'vtuber' }), toQuery({ webcam: 'cam' }), toQuery({ bg: false })], ['webcam=vtuber', '', '']);
  eq(fromQuery('?webcam=0&bg=0').webcam, 'none');
  no('bg' in clean({ bg: false }));
});

test('статистика: отметка о запуске — только с каналом, его номером в Twitch и только с сайта gamesonstream.ru', () => {
  eq(playNote('gladiatory', { channel: '', webcam: 'cam' }, false, '123'), null);
  eq(playNote('gladiatory', { channel: 'some_one', webcam: 'cam' }, false, ''), null, 'нет номера — такого канала нет');
  eq(playNote('gladiatory', { channel: 'some_one', webcam: 'vtuber' }, true, '123'),
    { game: 'gladiatory', channel: 'some_one', mode: 'vtuber', place: 'browser', room: '123', bot: true });
  eq(playNote('gladiatory', { channel: 'some_one', webcam: 'cam', chat_bot: false }, false, '123').bot, false, 'чат-бот Серука выключен галочкой');
  eq(playNote('gladiatory', { channel: 'some_one', webcam: 'none' }, false, '123').place, 'obs');
  eq([reportPlay({ game: 'x' }, '127.0.0.1'), reportPlay({ game: 'x' }, 'sumaizu.github.io'), reportPlay(null, 'gamesonstream.ru')],
    [false, false, false]);
});

test('статистика: отметка — только когда в игре кто-то играл, и не чаще раза в 10 минут', () => {
  let now = 1000;
  const plays = new PlayTracker(600, () => now);
  eq(plays.take(), false, 'никто не играл — отметки нет');
  eq(plays.played(), true, 'первый игрок — отметка сразу');
  eq([plays.take(), plays.take()], [true, false]);
  now += 60;
  eq(plays.played(), false, 'через минуту — не сразу');
  now += 540;
  eq(plays.take(), true, 'а по таймеру — да');
  now += 600;
  eq(plays.take(), false, 'десять минут никто не играл — отметки нет');
});

test('красный череп: за убийство — до конца этого и следующего раунда, новое убийство обновляет срок; враги бьют его охотнее', () => {
  const g = game({ settings: { death: 100 } });
  const [a, b, c, d] = join(g, 'A', 'B', 'C', 'D');
  g.next();
  b.hp = -5;
  g._knockOut(b, a);
  eq(a.skull, SKULL.rounds);
  c.fate = 'down';
  d.fate = 'down';
  g._checkEnd();
  fight(g);
  g.next();
  eq([g.state, a.skull], ['ludus', 1], 'следующий раунд — ещё с черепом');
  g.settings = Object.assign({}, g.settings, { death: 0 });
  g.next();
  fight(g);
  g.next();
  eq(a.skull, 0, 'через раунд — снят');
  // цель: из двух одинаковых врагов на одном расстоянии череп выбирают заметно чаще
  const h = game();
  const [x, y, z] = join(h, 'X', 'Y', 'Z');
  h.next();
  Object.assign(x, { x: 400, y: 360 });
  Object.assign(y, { x: 300, y: 360, skull: 2 });
  Object.assign(z, { x: 500, y: 360, skull: 0 });
  let skulled = 0;
  for (let i = 0; i < 400; i++) if (h._pickTarget(x, [x, y, z]) === y) skulled++;
  ok(skulled > 300, 'череп — в ' + skulled + ' из 400');
});

test('огонёк: ' + FLAME.streak + ' боя подряд без падений; кто его свалит — большая награда', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  a.streak = FLAME.streak;
  g.next();
  a.hp = -1;
  g._knockOut(a, b);
  eq(b.flameNow, 1);
  fight(g);
  const rb = g.results.rows.find((r) => r.login === 'b');
  ok(rb.xp >= FLAME.reward.xp && rb.coins >= FLAME.reward.coins && rb.flames === 1, JSON.stringify(rb));
  eq(a.streak, 0, 'упал — серия с нуля');
  ok(b.streak >= 1, 'устоял — серия растёт');
});

test('парагон: пал в испытании — погибает (амулет не спасает), но парагон за ним; выстоял — триумф и божественный амулет', () => {
  const g = game({ mode: null });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  Object.assign(a, { level: PARAGON.level, fights: PARAGON.fights, amulet: true });
  g.next();
  eq(g.mode, 'paragon');
  a.hp = -1000;
  g._knockOut(a, b);
  eq(a.fate, 'dead', 'амулет парагона в испытании не спасает');
  fight(g);
  no(g.members.has('a'), 'погиб');
  eq(g.roster.paragons.get('a'), 1);
  g.feed('A', 'привет', { login: 'a' });
  eq(g.members.get('a').paragon, 1, 'напишет снова — начнёт с парагоном');
  // выстоял: все остальные пали
  const h = game({ mode: null });
  const [x, y, z] = join(h, 'X', 'Y', 'Z');
  Object.assign(x, { level: PARAGON.level, fights: PARAGON.fights });
  h.next();
  for (const m of [y, z]) {
    m.hp = -1;
    h._knockOut(m, x);
  }
  ok(x.triumph, 'триумф');
  fight(h);
  const fresh = h.members.get('x');
  eq([fresh.paragon, fresh.level, fresh.amulet], [1, 1, true]);
});

test('бой насмерть по вызову: «вызов @ник», «да» — следующий бой; павший гибнет, победителю — награда за уровень', () => {
  const g = game({ mode: null });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  g.feed('A', 'вызов @b', { login: 'a' });
  eq(g.challenge, null, 'до ' + DEATHMATCH.level + ' уровня вызвать нельзя');
  a.level = DEATHMATCH.level;
  b.level = 5;
  g.feed('A', 'вызов @b', { login: 'a' });
  eq([g.challenge.from, g.challenge.to], ['a', 'b']);
  g.feed('C', 'да', { login: 'c' });
  ok(g.challenge, 'отвечает только вызванный');
  g.feed('B', 'да', { login: 'b' });
  eq([g.challenge, g.nextMode], [null, 'deathmatch']);
  g.next();
  eq([g.mode, g.duel.death, g.duel.left, g.duel.right], ['deathmatch', true, [a], [b]]);
  g.next();
  b.hp = -1;
  g._knockOut(b, a);
  eq(b.fate, 'dead', 'павший гибнет всегда');
  fight(g);
  const ra = g.results.rows.find((r) => r.login === 'a');
  ok(ra.xp >= DEATHMATCH.base.xp + DEATHMATCH.perLevel.xp * 5 && ra.coins >= DEATHMATCH.base.coins + DEATHMATCH.perLevel.coins * 5,
    JSON.stringify(ra));
  const rb = g.results.rows.find((r) => r.login === 'b');
  eq([rb.xp, rb.coins], [0, 0], 'проигравшему ни опыта, ни монет — он всё равно гибнет');
  eq(g.results.mode, 'deathmatch');
  // отказ и молчание
  const h = game();
  for (const m of join(h, 'X', 'Y')) m.level = DEATHMATCH.level;
  h.feed('X', 'вызов y', { login: 'x' });
  h.feed('Y', 'нет', { login: 'y' });
  eq([h.challenge, h.deathmatch], [null, null]);
  h.feed('X', 'вызов @y', { login: 'x' });
  for (let i = 0; i < 20 * (DEATHMATCH.answer + 1); i++) h.step(0.05);
  eq([h.challenge, h.deathmatch], [null, null], 'не ответил — отказ');
});

test('события: лев выходит из ворот и бьёт всех, его бьют первым; пока он жив, бой не кончается; камень оглушает', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  g.happen.lionAt = 0;
  g.happen.rock = false;
  g._stepBattle(0.05);
  const lion = g.fighters.find((f) => f.lion);
  ok(lion, 'лев вышел');
  ok(g._enemy(lion, a) && g._enemy(a, lion), 'враг всем');
  Object.assign(a, { x: 400, y: 360 });
  Object.assign(b, { x: 300, y: 360 });
  Object.assign(lion, { x: 600, y: 360 });
  let lions = 0;
  for (let i = 0; i < 200; i++) if (g._pickTarget(a, [a, b, lion]) === lion) lions++;
  ok(lions > 150, 'льва бьют первым: ' + lions);
  for (const m of g.fighters) if (!m.lion && m !== a) m.fate = 'down';
  g._checkEnd();
  eq(g.endIn, null, 'один на один со львом — дерутся дальше');
  lion.fate = 'dead';
  g._checkEnd();
  ok(g.endIn !== null, 'лев пал — бой кончается');
  const h = game();
  const [x, y] = join(h, 'X', 'Y');
  h.next();
  h.happen = { t: 0, lionAt: null, rock: true, rockIn: 0.01 };
  for (let i = 0; i < 20 * 4 && !(x.stunT > 0 || y.stunT > 0); i++) h._stepBattle(0.05);
  ok(x.stunT > 0 || y.stunT > 0, 'камень оглушил');
});

test('гача: амулет всегда 3%; если кроме амулета выпасть нечему — «ничего»', () => {
  const random = rng(31);
  const full = { weapon: { type: 'sword', rarity: 'legendary' }, shield: true, nets: 0, amulet: false, ring: true,
    gear: { head: { rarity: 'legendary' }, body: { rarity: 'legendary' }, legs: { rarity: 'legendary' }, feet: { rarity: 'legendary' } } };
  const count = (owner) => {
    const n = {};
    for (let i = 0; i < 20000; i++) {
      const r = spin(random, owner);
      n[r.kind] = (n[r.kind] || 0) + 1;
    }
    return n;
  };
  const only = count(full);
  ok(Math.abs(only.amulet / 20000 - 0.03) < 0.006, 'амулет ' + only.amulet);
  ok(only.nothing > 19000, 'остальное — ничего');
  const some = count(Object.assign({}, full, { gear: { head: null } }));
  ok(Math.abs(some.amulet / 20000 - 0.03) < 0.006, 'и когда есть что-то ещё — тоже 3%: ' + some.amulet);
  eq(spin(random, Object.assign({}, full, { amulet: true })), null, 'амулет уже есть и выпасть нечему — крутки нет');
});

test('парагон: красных нет — флажок всегда золотой; на старте только +10 монет за каждый, очков не прибавляет', () => {
  const at = (p) => newGladiator('x', 'X', '#ffffff', 0, p);
  eq([at(1).points, at(1).coins], [START_POINTS, START_COINS + 10]);
  eq([at(10).points, at(10).coins], [START_POINTS, START_COINS + 100]);
  eq([at(13).points, at(13).coins], [START_POINTS, START_COINS + 130]);
  eq([paragonFlag(10), paragonFlag(11), paragonFlag(13)], [{ red: false, n: 10 }, { red: false, n: 11 }, { red: false, n: 13 }]);
});

test('рапира: часто, слабо и с кровью; секира пускает кровь и обычным ударом', () => {
  const r = WEAPON_TYPES.rapier, s = WEAPON_TYPES.sword;
  ok(r.rate < s.rate && r.dmg < s.dmg && r.bleed > 0 && r.hands === 1);
  ok(WEAPON_TYPES.axe.bleed > 0);
  const g = game();
  const [a, b] = join(g, 'A', 'B');
  g.next();
  a.weapon = weapon('rapier');
  b.agi = 0;
  // не увернулся, не крит, разброс, кровь
  g.random = queue(0.99, 0.99, 0.5, 0.01);
  g._attack(a, b);
  ok(b.bleedT > 0, 'обычный удар рапиры пустил кровь');
});

test('сеть держит ' + NET.stun + ' с; бросивший добивает пойманного и не убегает', () => {
  const g = game();
  const [a, b] = join(g, 'A', 'B', 'C');
  g.next();
  g.random = () => 0.9;
  g._net(a, b);
  eq([b.stunT, a.hunt], [NET.stun, b]);
  a.hp = maxHp(a) * 0.05;
  a.fleeCool = 0;
  g._stepBattle(0.05);
  no(a.fleeT > 0, 'не убегает');
  eq(a.target, b);
});

test('бой насмерть отменяется, если кто-то из двоих погиб раньше (и вернулся новым бойцом)', () => {
  const g = game({ settings: { death: 100 }, mode: null });
  const [a, b, c] = join(g, 'A', 'B', 'C');
  for (const m of [a, b]) m.level = DEATHMATCH.level;
  g.feed('A', 'вызов @b', { login: 'a' });
  g.next();
  g.feed('B', 'да', { login: 'b' });
  ok(g.deathmatch, 'принят во время боя');
  b.hp = -5;
  g._knockOut(b, c);
  eq([b.fate, g.deathmatch], ['dead', null], 'погиб — бой отменён');
  fight(g);
  g.feed('B', 'привет', { login: 'b' });
  g.next();
  g.next();
  ok(g.mode !== 'deathmatch', 'новый боец в бой насмерть не идёт');
});

test('кольцо: 3% в гаче, пока его нет; спасает оружие от поломки на заточке один раз и рассыпается', () => {
  const random = rng(17), n = {};
  for (let i = 0; i < 30000; i++) {
    const r = spin(random, { weapon: { type: 'greatsword', rarity: 'rare' }, gear: {}, amulet: true, ring: false });
    n[r.kind] = (n[r.kind] || 0) + 1;
  }
  ok(Math.abs(n.ring / 30000 - 0.03) < 0.006, 'кольцо ' + n.ring);
  for (let i = 0; i < 3000; i++) no(spin(random, { weapon: { type: 'sword' }, gear: {}, ring: true }).kind === 'ring', 'второе не выпадает');
  const g = game();
  const [a] = join(g, 'A');
  const prize = { kind: 'ring' };
  g._prize(a, prize);
  eq([a.ring, prize.equipped], [true, true]);
  a.weapon = weapon('sword', 0);
  a.weapon.sharp = 5;
  const saved = { kind: 'sharpen', ok: false, broke: true };
  g._prize(a, saved);
  ok(a.weapon && a.weapon.sharp === 5 && saved.ringSaved && !a.ring, 'оружие цело, кольца нет');
  eq(a.weapon.fails, 1, 'неудача копится');
  g._prize(a, { kind: 'sharpen', ok: false, broke: true });
  eq(a.weapon, null, 'без кольца — сломалось');
  const memory = new Memory();
  memory.setItem('k', JSON.stringify({ alive: { x: { name: 'X', ring: true } } }));
  eq(new Roster(memory, 'k').get('x').ring, true, 'кольцо сохраняется');
});

test('легендарный доспех поднимает характеристику: шлем, поножи и сапоги +1, броня +2, божественный ещё +1', () => {
  eq(GEAR_STAT, { head: 1, feet: 1, legs: 1, body: 2, divine: 1 });
  const piece = (slot, rarity, stat) => ({ kind: 'armor', slot, rarity, power: 5, stat });
  const g = { str: 2, agi: 0, vit: 1, gear: { head: piece('head', 'legendary', 'str'), body: piece('body', 'divine', 'str'),
    legs: piece('legs', 'epic', 'vit'), feet: piece('feet', 'legendary', 'vit') } };
  eq([statOf(g, 'str'), statOf(g, 'agi'), statOf(g, 'vit')], [2 + 1 + 3, 0, 1 + 1], 'эпический — без прибавки');
  eq(maxHp(Object.assign({ level: 1 }, g)) - maxHp({ level: 1, vit: 1 }), 40, 'прибавка считается как своё очко');
  eq(itemText(piece('body', 'legendary', 'agi')), 'Легендарная броня +5% брони, +2 к ловкости');
  const random = rng(5), seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(makeItem(random, 'armor', RARITIES[RARITIES.length - 1]).stat);
  eq(seen, new Set(['str', 'agi', 'vit']), 'из гачи — случайная');
  no(makeItem(random, 'armor', RARITIES[0]).stat, 'у обычного — нет');
  ok(['str', 'agi', 'vit'].includes(cleanItem({ rarity: 'legendary', power: 5, slot: 'head' }, 'armor').stat), 'старому легендарному — даём');
});

test('броня: не больше 50%, каждый божественный доспех ещё +5%; пара вещей до потолка не дотягивает', () => {
  const top = (rarity, slot) => makeItem(() => 0.9999, 'armor', rarity, slot).power;
  const leg = RARITIES[RARITIES.length - 1];
  ok(armorOf({ gear: { body: { power: top(leg, 'body') }, legs: { power: top(leg, 'legs') } } }) < ARMOR_CAP, 'две лучшие — ниже потолка');
  const full = { gear: {} };
  for (const slot of ['head', 'body', 'legs', 'feet']) full.gear[slot] = { rarity: 'divine', power: 30 };
  eq(armorOf(full), ARMOR_CAP + 4 * DIVINE_ARMOR);
  eq(cleanItem({ rarity: 'divine', power: 39, slot: 'body' }, 'armor').power, top(leg, 'body'), 'старый божественный — не крепче легендарного');
});

test('ловкость: +3,1% уворота и +3% к силе крита за очко; божественное оружие — урон легендарного ×1,5', () => {
  eq(DODGE_PER_AGI, 0.031);
  ok(Math.abs(critHitOf({ agi: 10 }) - critHitOf({ agi: 0 }) - 0.3) < 1e-9);
  ok(Math.abs(WEAPON_MULT.divine / WEAPON_MULT.legendary - 1.5) < 1e-9);
  eq(WEAPON_TYPES.greatsword.cleave.arc, 160);
  eq(WEAPON_TYPES.trident.daze, 1);
});

test('испытание парагона: любым оружием задевает всех перед собой, как двуручником', () => {
  const might = (crowd, level) => {
    const g = game({ mode: null });
    const names = ['A', ...Array.from({ length: crowd }, (_, i) => 'X' + i)];
    const all = join(g, ...names);
    Object.assign(all[0], { level: PARAGON.level, fights: PARAGON.fights, weapon: weapon('sword') });
    for (const m of all.slice(1)) Object.assign(m, { level, str: level, vit: level });
    g.open();
    g.next();
    eq(g.boss, all[0]);
    return [g, all];
  };
  const [g, all] = might(4, 3);
  const [b, a2, side] = all;
  b.x = 400; b.y = 300;
  a2.x = 430; a2.y = 300;
  side.x = 400 + Math.cos(1.2) * 40; side.y = 300 + Math.sin(1.2) * 40;
  for (const v of all.slice(1)) v.agi = 0;
  g.random = always(0.5);
  const hp = [a2.hp, side.hp];
  g._swing(b, a2, all);
  ok(a2.hp < hp[0] && side.hp < hp[1], 'меч парагона задел и соседа');
});

test('чат-бот Серука: на чужом канале не вступает, на канале Sumaizu — как все', () => {
  const g = game({ settings: { channel: 'streamer' } });
  g.feed('Seruka', 'привет', { login: 'seruka' });
  eq(g.members.size, 0);
  const own = game({ settings: { channel: 'sumaizu' } });
  own.feed('Seruka', 'привет', { login: 'seruka' });
  eq(own.members.size, 1);
});

test('чат-бот: оповещения — парагон и гибель на арене (с ником, а не логином); игра зовёт слушателей', () => {
  const g = game();
  const heard = [];
  g.listeners.push((event) => heard.push(event.type));
  join(g, 'Вася', 'Петя');
  ok(heard.includes('join'));
  const login = Array.from(g.members.keys())[0], name = g.members.get(login).name, other = Array.from(g.members.keys())[1];
  const said = chatEvent({ type: 'paragon', login, paragon: 1 }, g);
  eq(said, { kind: 'парагон', data: { nick: name, level: 1 } });
  eq(chatEvent({ type: 'down', login, fate: 'dead', by: other }, g).data, { nick: name, by: g.members.get(other).name });
  eq(chatEvent({ type: 'down', login, fate: 'dead', lion: true }, g).data.by, 'лев');
  eq(chatEvent({ type: 'down', login, fate: 'down', by: other }, g), null);
  eq(chatNote('gladiatory', { channel: 'some_one', chat_bot: false }, '123', said), null, 'галочка «Чат-бот Серука» снята');
  eq(chatNote('gladiatory', { channel: 'some_one' }, '', said), null, 'нет номера канала');
  eq(chatNote('gladiatory', { channel: 'some_one' }, '123', null), null);
  eq(chatNote('gladiatory', { channel: 'some_one', chat_bot: true }, '123', said), Object.assign({ game: 'gladiatory', channel: 'some_one', room: '123' }, said));
  eq(reportChat({ game: 'x' }, '127.0.0.1'), false);
});
