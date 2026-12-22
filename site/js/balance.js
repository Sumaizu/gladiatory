export const START_COINS = 100;
export const START_POINTS = 3;
export const POINTS_PER_LEVEL = 2;
export const LEVEL_MAX = 99;

// баланс характеристик подобран боями 1 на 1 сборок с упором в одну характеристику на 5, 10 и 20 уровнях:
// сила, ловкость и выносливость примерно равны по пользе на всех уровнях
export const HP_BASE = 200;
export const HP_PER_LEVEL = 3;
export const HP_PER_VIT = 40;
export const DAMAGE_BASE = 12;
export const DAMAGE_PER_STR = 2;
export const SPREAD = 0.15;
export const ATTACK_EVERY = 1.25;
// скорость ударов от ловкости с убывающей отдачей: первые очки дают больше, после HASTE_SOFT — заметно меньше
export const HASTE_PER_AGI = 0.06;
export const HASTE_SOFT = 15;
// ловкость ускоряет и бег: +RUN_PER_AGI к скорости за очко
export const RUN_PER_AGI = 0.02;
export const DODGE_BASE = 0.05;
export const DODGE_PER_AGI = 0.031;
export const DODGE_MAX = 0.35;
export const CRIT_BASE = 0.05;
export const CRIT_PER_AGI = 0.007;
export const CRIT_HIT = 1.75;
// ловкость, кроме шанса крита, прибавляет и силу крита: +CRIT_HIT_PER_AGI к множителю за очко
export const CRIT_HIT_PER_AGI = 0.03;
// сила, кроме урона, прибавляет крит: CRIT_PER_STR за очко
export const CRIT_PER_STR = 0.015;

export const STATS = [
// команды — коротко: сил, лов, вын (полные слова тоже понимаем)
  { id: 'str', name: 'Сила', command: 'сил', words: ['сил', 'сила'], text: '+' + DAMAGE_PER_STR + ' к урону и +1,5% к криту' },
  { id: 'agi', name: 'Ловкость', command: 'лов', words: ['лов', 'ловкость'],
    text: 'быстрее бьёт и бегает, чаще уворачивается и критует, крит сильнее (сверх потолка уворота — ещё больше крита)' },
  { id: 'vit', name: 'Выносливость', command: 'вын', words: ['вын', 'выносливость'], text: '+' + HP_PER_VIT + ' к здоровью' },
];


// цена следующей ступени оружия или доспеха
export const gearPrice = (tier) => Math.round(30 * Math.pow(tier + 1, 1.5) / 5) * 5;

// в лудусе, доля здоровья в секунду. Лудус идёт минуту, поэтому лечение вдвое быстрее, чем было при двух;
// опыт за тренировку — вчетверо: вдвое за короткий лудус и ещё вдвое сверху
export const HEAL_RATE = { rest: 0.006, heal: 0.03, train: 0 };
export const BEATEN_HP = 0.15;
export const TRAIN_XP = 1.6;

export const MOVE_SPEED = 70;
export const REACH = 36;
export const BODY = 28;

// выстоявшие получают чуть больше павших, но не в разы — чтобы чемпион не улетал по уровню
export const REWARD = {
  standing: { xp: 30, coins: 25, xpPerKo: 8, coinsPerKo: 8 },
  beaten: { xp: 25, coins: 18, xpPerKo: 8, coinsPerKo: 5 },
  champion: 1.25,
};

export const xpNeed = (level) => Math.round(40 * Math.pow(level, 1.4));

// легендарный доспех прибавляет случайную характеристику (она записана на вещи, item.stat): шлем и сапоги +1,
// поножи +2, броня +3; божественный — ещё +1
export const GEAR_STAT = { head: 1, feet: 1, legs: 1, body: 2, divine: 1 };
export const itemStat = (item) => (item && item.kind === 'armor' && item.stat && (item.rarity === 'legendary' || item.rarity === 'divine')
  ? { id: item.stat, n: (GEAR_STAT[item.slot] || 0) + (item.rarity === 'divine' ? GEAR_STAT.divine : 0) } : null);
// характеристика бойца вместе с прибавкой от вещей
export function statOf(g, id) {
  let n = g[id] || 0;
  if (g.gear) for (const slot of Object.keys(g.gear)) {
    const bonus = itemStat(g.gear[slot]);
    if (bonus && bonus.id === id) n += bonus.n;
  }
  return n;
}

// might — множитель здоровья и урона: у львов и у парагона в его испытании; у остальных гладиаторов его нет
export function maxHp(g) {
  return (HP_BASE + HP_PER_LEVEL * (g.level - 1) + HP_PER_VIT * statOf(g, 'vit')) * (g.might || 1);
}

// виды оружия из гачи. rate — во сколько раз реже удар, dmg — множитель урона, reach — дальность,
// hands: 2 — щит не работает, cleave — бьёт всех в секторе: arc градусов, на reach досягаемостей вперёд, pierce — какую долю брони копьё пробивает в ближнем бою, throwPierce — брошенное, throw — множитель урона броска,
// shieldBreak — с каким шансом отбитый щитом удар раскалывает щит, miss — прибавка к промаху, bleed — шанс пустить кровь
// любым попаданием (не только критом),
// stun — шанс оглушить при попадании на time секунд, disarm — шанс выбить у врага оружие из рук (и на daze секунд
// оглушить: стоит и тупит, прежде чем бежать за оружием),
// anim — сколько секунд длится замах на экране (тяжёлое — дольше; удар приходится примерно на треть замаха)
export const WEAPON_TYPES = {
  fists: { name: 'кулаки', gender: 'p', rate: 0.85, dmg: 0.6, reach: 0.85, crit: 0, hands: 1, anim: 0.3 },
  sword: { name: 'меч', gender: 'm', rate: 0.9, dmg: 1.2, reach: 1, crit: 0, hands: 1, anim: 0.42 },
  greatsword: { name: 'двуручный меч', gender: 'm', rate: 1.5, dmg: 2.6, reach: 1.1, crit: 0.1, hands: 2, pierce: 0.2,
    cleave: { reach: 1.5, arc: 160 }, anim: 0.7 },
  claws: { name: 'когти', gender: 'p', rate: 0.95, dmg: 1.15, reach: 1.2, crit: 0.1, hands: 2, anim: 0.3 },
  spear: { name: 'копьё', gender: 'n', rate: 1.1, dmg: 1.3, reach: 1.5, crit: 0, hands: 1, pierce: 0.2, throw: 1.7, throwPierce: 0.5, anim: 0.42 },
  axe: { name: 'секира', gender: 'f', rate: 1.5, dmg: 2.3, reach: 1.05, crit: 0.05, hands: 2, pierce: 0.2, shieldBreak: 0.5, bleed: 0.2,
    anim: 0.65 },
  hammer: { name: 'молот', gender: 'm', rate: 1.5, dmg: 2.9, reach: 1, crit: 0, hands: 2, pierce: 0.25, miss: 0.08,
    stun: { chance: 0.35, time: 1.5 }, anim: 0.75 },
  trident: { name: 'трезубец', gender: 'm', rate: 1.05, dmg: 1.2, reach: 1.4, crit: 0, hands: 1, disarm: 0.15, daze: 1, anim: 0.45 },
  // рапира: тонкий длинный прямой клинок — бьёт слабо, но очень часто, и легко пускает кровь
  rapier: { name: 'рапира', gender: 'f', rate: 0.65, dmg: 0.56, reach: 1.15, crit: 0.05, hands: 1, pierce: 0.25, bleed: 0.12, anim: 0.3 },
};
// без оружия — кулаки
export const typeOf = (g) => (g.weapon ? WEAPON_TYPES[g.weapon.type] || WEAPON_TYPES.sword : WEAPON_TYPES.fists);
export const reachOf = (g) => REACH * typeOf(g).reach;
export const twoHanded = (g) => typeOf(g).hands === 2;
export const shieldUp = (g) => Boolean(g.shield) && !twoHanded(g);
export const netUp = (g) => g.nets > 0 && !g.shield && !twoHanded(g);
export const sandUp = (g) => g.sand > 0 && !g.shield && !(g.nets > 0) && !twoHanded(g);
// вторая рука: щит, сеть или мешок с песком. Занята или в руках двуручник — ничего из этого гача не даёт
export const offhandFree = (g) => !g.shield && !(g.nets > 0) && !(g.sand > 0) && !twoHanded(g);
// принял на щит удар, который был бы критом, — щит ломается в critBreaks раз чаще
export const SHIELD = { block: 0.4, breaks: 0.2, critBreaks: 2 };
// сеть многоразовая: после броска reload секунд на то, чтобы её подобрать, и шанс tear, что она порвётся.
// Бросают с range (шанс chance в секунду) — пока сближаются, почти всегда успевают; а вплотную тоже, но реже (close).
// Попал — держит stun секунд, а бросивший добивает эту цель и не убегает, пока она на ногах
export const NET = { stun: 2.5, range: [50, 170], chance: 3.75, close: 0.75, speed: 320, focus: 6, max: 1, reload: 10, tear: 0.15 };
// cool — сколько секунд после подбора копьё нельзя метнуть снова; копьё метают в израненного беглеца (low), а ещё —
// в цель дальше far: каждую секунду с шансом farChance. Брошенное копьё критует в critMult раз чаще, но промахивается
// на miss чаще (прибавка к увороту цели)
// windup — сколько секунд замах перед броском (рука над головой), anim — весь бросок на экране вместе с доводкой
export const SPEAR = { low: 1, range: [40, 360], speed: 420, cool: 5, far: 100, farChance: 2,
  critMult: 2, miss: 0.2, windup: 0.35, anim: 0.65 };
// мешок с песком: одноразовый, во второй руке. Бросают сразу, как только у самого здоровья меньше low, — в цель с range;
// песок слепит всех врагов бросившего в radius на time секунд — их удары и броски промахиваются на miss чаще
export const SAND = { range: [40, 220], radius: 70, speed: 300, time: 10, miss: 0.5, low: 0.5 };
// оружие на песке: выпадает у упавших и убитых, выбитое трезубцем летит на fling пикселей, брошенное копьё лежит, где упало.
// Подобрать может любой: шанс chance в секунду, если вещь лучше своей хотя бы в better раз и до неё хотя бы в closer раз
// ближе, чем до ближайшего врага. Щит, сеть или мешок при пустой второй руке ищут чаще (offhand в секунду) и идут за ними
// смелее — если до вещи не дальше, чем до врага, или не дальше near. Оставшийся без оружия бежит к ближайшему, что не хуже своего хотя бы в half раза,
// а нет такого — за своим. reach — с какого расстояния вещь поднимают
export const GROUND = { chance: 0.6, better: 1.1, closer: 2, half: 0.5, reach: 14, fling: [120, 200], flingSpeed: 380,
  offhand: 2.5, near: 160, own: 3 };

// урон оружия от редкости: простое из кузни ×1, божественное ×2,4; сверху заточка
// божественное — легендарное ×1,5
export const WEAPON_MULT = { plain: 1, common: 1.12, rare: 1.25, mythic: 1.42, epic: 1.62, legendary: 1.85, divine: 2.775 };
// заточка в кузне: +1 … +max, каждая ступень +step к множителю урона (+10 — вдвое); шанс успеха chance·fall^ступень —
// на каждой ступени ×0,8 от прошлой (13.12, автор: полуторный шанс был слишком щедрым): +1 — 100%, +2 — 80%, +3 — 64% …
// +10 — 13%; каждая неудача на этой ступени прибавляет ещё pity (чистыми процентами) до успеха;
// при неудаче оружие ломается с шансом breaks
export const SHARPEN = { price: 100, max: 10, step: 0.1, chance: 1, fall: 0.8, pity: 0.1, breaks: 0.25 };
export const weaponMult = (item) => (item ? (WEAPON_MULT[item.rarity] || 1) * (1 + SHARPEN.step * (item.sharp || 0)) : 1);

// скрытая сила: у каждого с самого начала DAMAGE_BASE (характеристика «сила» при этом 0), каждое очко силы
// прибавляет DAMAGE_PER_STR. Урон — скрытая сила × множитель вида оружия × множитель редкости и заточки
export const forceOf = (g) => DAMAGE_BASE + DAMAGE_PER_STR * statOf(g, 'str');
export function damageOf(g) {
  return forceOf(g) * typeOf(g).dmg * weaponMult(g.weapon) * (g.might || 1);
}

// множитель скорости бега от ловкости
export const runOf = (g) => 1 + RUN_PER_AGI * statOf(g, 'agi');

export const attackEvery = (g) => {
  const agi = statOf(g, 'agi');
  return ATTACK_EVERY * typeOf(g).rate / (1 + HASTE_PER_AGI * agi / (1 + agi / HASTE_SOFT));
};
export const dodgeOf = (g) => Math.min(DODGE_MAX, DODGE_BASE + DODGE_PER_AGI * statOf(g, 'agi'));
// ловкость сверх потолка уворота уходит в крит: каждое такое очко даёт ещё CRIT_OVERCAP крита
export const AGI_CAP = Math.ceil((DODGE_MAX - DODGE_BASE) / DODGE_PER_AGI);
export const CRIT_OVERCAP = 0.007;
export const critOf = (g) => {
  const agi = statOf(g, 'agi');
  return CRIT_BASE + CRIT_PER_AGI * agi + CRIT_OVERCAP * Math.max(0, agi - AGI_CAP) + CRIT_PER_STR * statOf(g, 'str')
    + typeOf(g).crit;
};
// во сколько раз крит сильнее обычного удара
export const critHitOf = (g) => CRIT_HIT + CRIT_HIT_PER_AGI * statOf(g, 'agi');
// доспех из гачи режет входящий урон на свой процент
// снаряжение по слотам: share — какая доля «брони» редкости приходится на вещь; вместе режут урон, но не больше ARMOR_CAP
export const ARMOR_SLOTS = {
  head: { name: 'шлем', gender: 'm', share: 0.5, label: 'Голова' },
  body: { name: 'броня', gender: 'f', share: 1, label: 'Тело' },
  legs: { name: 'поножи', gender: 'p', share: 0.4, label: 'Штаны' },
  feet: { name: 'сапоги', gender: 'p', share: 0.3, label: 'Ноги' },
};
export const SLOT_IDS = Object.keys(ARMOR_SLOTS);
// вместе режут урон не больше ARMOR_CAP; каждая божественная вещь режет ещё DIVINE_ARMOR сверх потолка
// (в остальном божественный доспех — как легендарный)
export const ARMOR_CAP = 0.5;
export const DIVINE_ARMOR = 0.05;
export const emptyGear = () => ({ head: null, body: null, legs: null, feet: null });
export const armorOf = (g) => {
  let sum = 0, divine = 0;
  for (const slot of SLOT_IDS) {
    const item = g.gear && g.gear[slot];
    if (!item) continue;
    sum += item.power;
    if (item.rarity === 'divine') divine++;
  }
  return Math.min(ARMOR_CAP, sum / 100) + DIVINE_ARMOR * divine;
};

// чем больше бойцов на арене, тем щедрее награда
export const crowdBonus = (fighters) => Math.min(2, 1 + 0.03 * Math.max(0, fighters - 2));

// шанс смертельной травмы чуть растёт, если удар пришёлся сильно ниже нуля — но не больше чем в 1 + weight раз,
// иначе новички с маленьким здоровьем гибли почти от любого крита
export const OVERKILL = { weight: 0.25 };
export function deathChance(base, overkill, hpMax) {
  if (base <= 0) return 0;
  // «смерть 100%» в настройках — значит гибнут все
  if (base >= 1) return 1;
  return Math.min(0.9, base * (1 + OVERKILL.weight * Math.min(1, Math.max(0, overkill) / Math.max(1, hpMax))));
}

// добили критом — гибнет в CRIT_KILL раз чаще (как с кровотечением; 11.12 пробовали 2 — автор вернул 1,5)
export const CRIT_KILL = 1.5;

// крит с шансом chance (а секира и рапира — и обычным попаданием) пускает кровь на time секунд: раненый всё это время
// теряет здоровье — за всё кровотечение share от максимума, а двигается на slow медленнее; свалили с кровотечением —
// гибнет в deathMult раз чаще
export const BLEED = { chance: 0.5, time: 5, share: 0.2, slow: 0.25, deathMult: 1.5 };

// за каждый удар по врагу — к итогам боя
export const HIT_REWARD = { xp: 5, coins: 3 };
// за каждого гладиатора, убитого насмерть (не льва), — сверху к итогам, если сам не погиб
export const KILL_REWARD = { xp: 30, coins: 25 };
// красный череп: убил гладиатора насмерть — череп до конца этого раунда и весь следующий (rounds), новое убийство
// обновляет срок (не складывается). Враги охотнее выбирают его целью — для них он «ближе» на pull пикселей
export const SKULL = { rounds: 2, pull: 160 };
// огонёк: не падал streak боёв подряд, в которых дрался; кто его свалит — reward сверху к итогам
export const FLAME = { streak: 3, reward: { xp: 80, coins: 60 } };
// бой насмерть по вызову: answer секунд на ответ; павший гибнет всегда; победителю — base и perLevel за каждый уровень
// поверженного (сверху к наградам дуэли)
export const DEATHMATCH = { answer: 30, level: 5, base: { xp: 120, coins: 100 }, perLevel: { xp: 40, coins: 30 } };
// случайные события боя: лев из ворот (шанс на бой; выходит на at секунде боя, сила — might от среднего бойца);
// лев выходит, когда все уже ранены, — поэтому слабее (might от среднего бойца с его нынешним здоровьем), и бойцы бьют
// его первым (для них он «ближе» на focus пикселей). Камень с трибун ближе к концу (шанс на бой): когда на ногах few
// и меньше, а на дуэли — у кого-то половина здоровья и меньше; оглушает как молот на stun секунд
export const EVENTS = { lion: { chance: 0.15, at: [8, 20], might: 0.6, focus: 400 }, rock: { chance: 0.4, few: 3, stun: 1.5, speed: 420,
  delay: [1, 3] } };



// кто столько раундов (лудус + бой) подряд ничего не писал в чат — афк и садится на скамью
export const AFK_ROUNDS = 3;

// грубая боевая сила: урон в секунду и сколько урона боец выдержит (с бронёй, уклонением и щитом)
export function powerOf(g) {
  const dps = damageOf(g) * (1 + critOf(g) * (critHitOf(g) - 1)) / attackEvery(g);
  const ehp = maxHp(g) / (1 - armorOf(g)) / (1 - dodgeOf(g)) / (shieldUp(g) ? 1 - SHIELD.block : 1);
  return { dps, ehp };
}

// мощь бойца — одно число из характеристик, оружия и брони (среднее урона в секунду и живучести; при полном здоровье).
// Из двух бойцов один на один побеждает тот, у кого больше dps × ehp, поэтому мощь — корень из произведения.
// Игрокам не показывается: по ней подбирается противник на дуэли
export function ratingOf(g) {
  const p = powerOf(g);
  return Math.sqrt(p.dps * p.ehp);
}

// «Яма со львами»: вместо обычного боя все гладиаторы против львов с когтями. Львов один на per бойцов (не больше max),
// а их сила (might — множитель здоровья и урона) подстраивается под команду: сила львов — доля от силы гладиаторов.
// Сила стороны — (сумма урона в секунду) × (сумма живучести). Толпа бьёт слаженнее, поэтому доля растёт от strength[0]
// при grow[0] бойцах до strength[1] при grow[1] и больше. Подобрано симуляцией: игроки побеждают ~9 боёв из 10, но с потерями
export const PIT = {
  chance: 0.11, deathMult: 2, per: 2.5, max: 6, strength: [0.52, 0.64], grow: [3, 8], might: [0.25, 12], tilt: [2.5, 1.07],
  lion: { level: 5, str: 4, agi: 3, vit: 4 },
  reward: { standing: { xp: 100, coins: 80 }, beaten: { xp: 70, coins: 55 }, perKo: { xp: 20, coins: 15 } },
};

// «Стенка на стенку»: выпадает так же часто, как «все против всех» (остаток после ямы и дуэли делится пополам, по 33%).
// Команды — случайные, но поровну (при нечётном числе лишний — в случайную команду). Награды как в обычном бою:
// победившей команде больше, проигравшей меньше, а устоявшим на ногах — ещё больше
// spawn — где появляются команды: красные у левого края, синие у правого, от spawn[0] до spawn[1] полуширины арены от центра
export const TEAMS = {
  share: 0.5,
  spawn: [0.4, 0.76],
  colors: { red: '#ff5a4f', blue: '#5aa8ff' },
  names: { red: 'красные', blue: 'синие' },
  reward: {
    win: { standing: { xp: 36, coins: 30 }, beaten: { xp: 28, coins: 22 } },
    lose: { standing: { xp: 24, coins: 18 }, beaten: { xp: 20, coins: 14 } },
    perKo: { xp: 8, coins: 6 },
  },
};

// «Дуэль»: первый боец случайный, второй — ближайший к нему по мощи (среди почти равных — случайный: разница в мощи
// больше лучшей не дальше чем на near от мощи первого). bet секунд на ставки «1» (левый) и «2» (правый), потом бой без
// смертей. Обоим xp опыта, победителю perBet монет за каждую ставку против него, угадавшим — prize монет
// парагон: дорос до level и провёл не меньше fights боёв (чтобы не копили уровни афк-тренировкой) —
// следующий бой выходит один против всех: сети его не берут, а здоровье и урон в этом бою больше под силу толпы (paragonBoost); любым оружием он
// задевает всех перед собой, как двуручником (11.12, просьба автора).
// Выжившим против него — много опыта.
// Сам он после боя, как бы тот ни кончился, получает парагон и начинает заново: за каждый парагон +coins к стартовому
// золоту (очков характеристик парагон больше не даёт; красных парагонов больше нет — флажок всегда золотой)
// досрочное испытание (early): весь доспех и оружие божественные, горит огонёк и не меньше 15 боёв (было 20; 13.12, автор) — уровень не важен
export const PARAGON = { level: 10, fights: 30, coins: 10, boost: { norm: 55, own: 0.4, crowd: 0.2, range: [1, 15] }, early: { fights: 15 },
  reward: { standing: { xp: 160, coins: 40 }, beaten: { xp: 120, coins: 30 }, perKo: { xp: 20, coins: 10 } } };

// во сколько раз парагон в испытании здоровее и бьёт сильнее (22.12, автор: с постоянным ×2 он то всегда проигрывал, то
// всегда выигрывал — всё решала толпа). Множитель — сила толпы, делённая на norm и на свою мощь в степени own: сильному
// прибавка меньше, но не настолько, чтобы сравнять, — чем сильнее парагон, тем чаще он выстоит (tools/sim.py bosses). Чем больше толпа, тем больше народу парагон задевает одним махом, — поэтому делим ещё
// на n^crowd. Раненые считаются с тем здоровьем, что есть
export function paragonBoost(boss, rivals) {
  let dps = 0, ehp = 0;
  for (const g of rivals) {
    const p = powerOf(g);
    dps += p.dps;
    ehp += p.ehp * Math.max(0.1, Math.min(1, g.hp / maxHp(g)));
  }
  const { norm, own, crowd, range } = PARAGON.boost;
  const even = norm * Math.pow(ratingOf(boss), own) * Math.pow(Math.max(1, rivals.length), crowd);
  return Math.max(range[0], Math.min(range[1], Math.sqrt(dps * ehp) / even));
}

// стартовое золото за парагон: coins за каждый; очков характеристик — нет
export const paragonStart = (paragon) => ({ points: 0, coins: PARAGON.coins * paragon });
// как показать парагон: флажок всегда золотой, на нём — число парагонов
export const paragonFlag = (paragon) => ({ red: false, n: paragon });

export function pitStrength(n) {
  const [from, to] = PIT.grow, part = Math.max(0, Math.min(1, (n - from) / (to - from)));
  return PIT.strength[0] + (PIT.strength[1] - PIT.strength[0]) * part;
}

// most — до скольких на сторону (1×1, 2×2, 3×3 поровну, сколько хватает людей), row — шаг столбика стороны по высоте
export const DUEL = { chance: 0.23, near: 0.05, bet: 30, xp: 150, perBet: 30, prize: 100, gap: 170, most: 3, row: 82 };
