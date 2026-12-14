// гача в лудильне: редкости в тех же пропорциях, что в Чатобороне; монет и пустоты нет; щит и сеть — без редкости.
// Оружие гача не даёт: первое (простое, серое) выковывается в кузне, а гача только поднимает его редкость
import { ARMOR_SLOTS, SHARPEN, SLOT_IDS, STATS, WEAPON_TYPES, itemStat, offhandFree } from './balance.js';
export const PRICE = 30;
export { SHARPEN };
// кузня: перековка — новый вид оружия той же редкости
export const REFORGE = { price: 100 };
// fails — сколько раз подряд не вышло на этой ступени: каждая неудача +pity к шансу
export const sharpChance = (level, fails = 0) => Math.min(1, SHARPEN.chance * Math.pow(SHARPEN.fall, level)
  + SHARPEN.pity * fails);
// крутка вдвое быстрее прежней — лудус теперь минута
export const SPIN_TIME = 1.1;
export const SHOW_TIME = 1.5;
// очередь длиннее queue круток — крутит быстрее (spin, show); ждут people разных гладиаторов и больше — ещё быстрее
// (crowd; 15.12, автор: «ускорение гачи, когда в очереди 10+ человек»)
export const RUSH = { queue: 6, spin: 0.5, show: 0.7, people: 10, crowd: { spin: 0.3, show: 0.4 } };
// сколько крутить и показывать при такой очереди
export function rushOf(queue) {
  if (new Set(queue.map((s) => s.login)).size >= RUSH.people) return RUSH.crowd;
  return queue.length > RUSH.queue ? RUSH : null;
}
export const QUEUE_CAP = 10;
export const SPREAD = 0.15;

// chance — прямо доля круток: щит и сеть по 15%, амулет и кольцо по 3%; остальное — оружие и доспехи по редкостям.
// Вещи для второй руки — только при свободной второй руке; у кого одноручное оружие, а второй вещи нет, — чаще
// (offhand: вдвоём 40% круток; мешка с песком больше нет — 11.12)
export const OUTCOMES = [
  { id: 'shield', name: 'Щит', color: '#d9a441', chance: 0.15, offhand: 4 / 3 },
  { id: 'net', name: 'Сеть', color: '#a8c4b0', chance: 0.15, offhand: 4 / 3 },
  // спасает от смерти один раз и рассыпается; пока он есть, второй не выпадает. Шанс всегда ровно 3%
  { id: 'amulet', name: 'Божественный амулет', color: '#ff3b47', chance: 0.03 },
  // спасает оружие от поломки на заточке один раз и рассыпается; пока оно есть, второе не выпадает. Тоже ровно 3%
  { id: 'ring', name: 'Божественное кольцо', color: '#ff3b47', chance: 0.03 },
  // выпадает, только если кроме амулета и кольца выпасть больше нечему
  { id: 'nothing', name: 'Ничего', color: '#8a8478', chance: 0 },
];
// божественные вещи без силы: у каждой свой постоянный шанс, пока её нет
const JEWELS = OUTCOMES.filter((o) => o.id === 'amulet' || o.id === 'ring');

// armor — процент, на который режется входящий урон (урон оружия от редкости — WEAPON_MULT в balance.js).
// 11.12 снижены (было 4/8/13/19/26, легендарная 11.12 ещё 22 → 20): всей брони не больше ARMOR_CAP, и пара вещей до него не дотягивает
export const RARITIES = [
  { id: 'common', name: 'Обычный', n: 'Обычное', f: 'Обычная', p: 'Обычные', color: '#4ade80', chance: 0.27, armor: 3 },
  { id: 'rare', name: 'Редкий', n: 'Редкое', f: 'Редкая', p: 'Редкие', color: '#60a5fa', chance: 0.2, armor: 7 },
  { id: 'mythic', name: 'Мифический', n: 'Мифическое', f: 'Мифическая', p: 'Мифические', color: '#c084fc', chance: 0.1,
    armor: 11 },
  { id: 'epic', name: 'Эпический', n: 'Эпическое', f: 'Эпическая', p: 'Эпические', color: '#facc15', chance: 0.07,
    armor: 16 },
  { id: 'legendary', name: 'Легендарный', n: 'Легендарное', f: 'Легендарная', p: 'Легендарные', color: '#f97316',
    chance: 0.06, armor: 20 },
];
// простое оружие из кузни — серое, без редкости; в гаче не выпадает
export const PLAIN = { id: 'plain', name: 'Простой', n: 'Простое', f: 'Простая', p: 'Простые', color: '#9ca3af' };

// божественные вещи в гаче не выпадают: убил гладиатора насмерть — одна его легендарная вещь становится божественной
// (сперва оружие, если оно легендарное, иначе случайный легендарный доспех). Доспех — как легендарный, но +5% брони
// сверх потолка (DIVINE_ARMOR) и +1 к своей характеристике; оружие — урон легендарного ×1,5 (WEAPON_MULT); гача её
// больше не меняет — до смерти или парагона
export const DIVINE = { id: 'divine', name: 'Божественный', n: 'Божественное', f: 'Божественная', p: 'Божественные',
  color: '#ff3b3b' };

export const KINDS = { weapon: { name: 'меч', stat: 'урона' }, armor: { name: 'доспех', stat: 'брони' } };
export const TYPES = Object.keys(WEAPON_TYPES).filter((type) => type !== 'fists' && type !== 'claws');

function pick(list, random) {
  let roll = random() * list.reduce((sum, item) => sum + item.chance, 0);
  for (const item of list) {
    roll -= item.chance;
    if (roll < 0) return item;
  }
  return list[list.length - 1];
}

export const rarityOf = (id) => RARITIES.find((rarity) => rarity.id === id) || (id === DIVINE.id ? DIVINE
  : id === PLAIN.id ? PLAIN : null);
// простое — -1, как и пустой слот: для гачи оно ниже любой редкости
export const rankOf = (item) => (!item ? -1 : item.rarity === DIVINE.id ? RARITIES.length
  : RARITIES.findIndex((rarity) => rarity.id === item.rarity));
// с легендарной редкости вещь (оружие или доспех в своём слоте) из гачи больше не выпадает
export const maxedOut = (item) => rankOf(item) >= RARITIES.length - 1;


// легендарный доспех поднимает случайную характеристику (сколько — GEAR_STAT в balance.js)
export const randomStat = (random) => STATS[Math.floor(random() * STATS.length)].id;
const STAT_TO = { str: 'к силе', agi: 'к ловкости', vit: 'к выносливости' };

// сильнейший доспех редкости в слоте (божественный — как легендарный)
const armorTop = (rarity, slot) => Math.max(1, Math.round((rarity.armor || RARITIES[RARITIES.length - 1].armor)
  * (ARMOR_SLOTS[slot] || ARMOR_SLOTS.body).share * (1 + SPREAD)));

// броня выпадает в случайный слот: шлем, броня, поножи или сапоги. Оружие — только вид и редкость, без чисел
export function makeItem(random, kind, rarity, type = null) {
  if (kind === 'armor') {
    const roll = 1 - SPREAD + 2 * SPREAD * random();
    const slot = type || SLOT_IDS[Math.floor(random() * SLOT_IDS.length)];
    const item = { kind, slot, rarity: rarity.id, power: Math.max(1, Math.round(rarity.armor * ARMOR_SLOTS[slot].share * roll)) };
    if (rarity.id === 'legendary') item.stat = randomStat(random);
    return item;
  }
  return { kind, rarity: rarity.id, type: type || TYPES[Math.floor(random() * TYPES.length)], sharp: 0 };
}

// owner — кто крутит. Щит и сеть выпадают, только если его вторая рука свободна; оружие — только его же вид
// (выпадает редкость), доспех — в слоты, где ещё нет легендарного. Легендарное (или божественное) оружие и доспехи
// больше не выпадают; если выпадать нечему — null
export function spin(random, owner = null) {
  // амулет и кольцо — только если такого ещё нет
  const jewels = JEWELS.filter((o) => !owner || !owner[o.id]);
  const outcomes = OUTCOMES.filter((o) => o.chance > 0 && !JEWELS.includes(o) && (!owner || !o.offhand || offhandFree(owner)));
  // одноручное оружие и пустая вторая рука — вещи для неё чаще
  const oneHand = owner && owner.weapon && (WEAPON_TYPES[owner.weapon.type] || WEAPON_TYPES.sword).hands === 1;
  const weights = outcomes.map((o) => o.chance * (oneHand && o.offhand ? o.offhand : 1));
  const weapon = !owner || Boolean(owner.weapon) && !maxedOut(owner.weapon);
  const slots = SLOT_IDS.filter((slot) => !owner || !maxedOut(owner.gear && owner.gear[slot]));
  // остаток после щита, сети, амулета и кольца — оружие и доспех поровну (что из них ещё может выпасть)
  const jewel = JEWELS.reduce((sum, o) => sum + o.chance, 0);
  const items = weapon || slots.length ? Math.max(0, 1 - jewel - weights.reduce((sum, w) => sum + w, 0)) : 0;
  const others = weights.reduce((sum, w) => sum + w, 0) + items;
  if (others <= 0 && !jewels.length) return null;
  // амулет и кольцо — всегда ровно по 3%, сколько бы другого ни осталось; кроме них выпасть нечему — остальное «ничего»
  let roll = random(), taken = 0;
  for (const o of jewels) {
    if (roll < taken + o.chance) return { kind: o.id };
    taken += o.chance;
  }
  if (others <= 0) return { kind: 'nothing' };
  roll = (roll - taken) / (1 - taken) * others;
  for (let i = 0; i < outcomes.length; i++) {
    roll -= weights[i];
    if (roll < 0) return { kind: outcomes[i].id };
  }
  const rarity = pick(RARITIES, random);
  if (weapon && (!slots.length || random() < 0.5)) {
    return { kind: 'item', item: makeItem(random, 'weapon', rarity, owner ? owner.weapon.type : null) };
  }
  return { kind: 'item', item: makeItem(random, 'armor', rarity, slots[Math.floor(random() * slots.length)]) };
}

// кузня: какой вид оружия выкуется (первое оружие или перековка) — любой из allowed, кроме нынешнего
// (если другого нет — тот же)
export function forgeSpin(random, except = null, allowed = TYPES) {
  const other = allowed.filter((type) => type !== except), types = other.length ? other : allowed;
  return types[Math.floor(random() * types.length)];
}

const adjective = (rarity, gender) => (!rarity ? '' : gender === 'n' ? rarity.n : gender === 'f' ? rarity.f
  : gender === 'p' ? rarity.p : rarity.name);

// у заточенного оружия — ступень заточки: «Редкий меч +3»
export function itemName(item) {
  const rarity = rarityOf(item.rarity);
  const what = item.kind === 'armor' ? ARMOR_SLOTS[item.slot] || ARMOR_SLOTS.body
    : WEAPON_TYPES[item.type] || WEAPON_TYPES.sword;
  return adjective(rarity, what.gender) + ' ' + what.name + (item.sharp ? ' +' + item.sharp : '');
}

// прибавка к характеристике от легендарного и божественного доспеха: «+3 к силе»
export const statText = (item) => {
  const bonus = itemStat(item);
  return bonus ? '+' + bonus.n + ' ' + STAT_TO[bonus.id] : '';
};

// урон оружия не показываем (он зависит от силы — виден в карточке), броню — процентом
export const itemText = (item) => itemName(item) + (item.kind === 'armor' ? ' +' + item.power + '% ' + KINDS.armor.stat
  + (statText(item) ? ', ' + statText(item) : '') : '');

// для рисунка: 0 — ничего, 1–5 — редкость, легендарное — золото, божественное — красное
export const tierOf = (item) => (item ? rankOf(item) + 1 + (item.rarity === 'legendary' || item.rarity === DIVINE.id ? 1 : 0)
  : 0);

export const outcomeOf = (id) => OUTCOMES.find((outcome) => outcome.id === id) || null;

export function cleanItem(raw, kind) {
  if (!raw || typeof raw !== 'object' || !rarityOf(raw.rarity)) return null;
  if (kind === 'weapon') {
    // у старых сохранений у оружия было число урона — теперь только вид, редкость и заточка
    const sharp = Math.max(0, Math.min(SHARPEN.max, Math.trunc(Number(raw.sharp)) || 0));
    const item = { kind, rarity: raw.rarity, type: TYPES.includes(raw.type) ? raw.type : 'sword', sharp };
    // особый вид от личного скина (меч качка) остаётся с вещью навсегда
    if (typeof raw.skin === 'string' && /^[a-z]{1,16}$/.test(raw.skin)) item.skin = raw.skin;
    // неудачные заточки на нынешней ступени (каждая прибавляет шанс следующей)
    const fails = Math.max(0, Math.min(20, Math.trunc(Number(raw.fails)) || 0));
    if (fails) item.fails = fails;
    return item;
  }
  const power = Math.trunc(Number(raw.power));
  if (!(power > 0) || raw.rarity === PLAIN.id) return null;
  const slot = ARMOR_SLOTS[raw.slot] ? raw.slot : 'body';
  // броня снижена 11.12 (и божественная больше не ×1,5) — старые вещи не крепче сильнейшей своей редкости
  const item = { kind, rarity: raw.rarity, power: Math.min(power, armorTop(rarityOf(raw.rarity), slot)), slot };
  // у легендарного и божественного — своя характеристика; у вещей до 11.12 её не было — даём случайную
  if (raw.rarity === 'legendary' || raw.rarity === DIVINE.id) {
    item.stat = STATS.some((stat) => stat.id === raw.stat) ? raw.stat : randomStat(Math.random);
  }
  return item;
}
