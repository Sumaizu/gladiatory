// симулятор баланса: те же бои, что в игре, только без экрана и быстро. Запуск — python tools/sim.py [опыт]
import { POINTS_PER_LEVEL, START_POINTS, maxHp } from '../site/js/balance.js';
import { clean } from '../site/js/config.js';
import { Game, Roster } from '../site/js/engine.js';
import { RARITIES, makeItem } from '../site/js/gacha.js';

const TYPES = ['sword', 'greatsword', 'spear', 'axe', 'hammer', 'trident', 'rapier'];
const SLOTS = ['head', 'body', 'legs', 'feet'];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rarity = (id) => RARITIES.find((r) => r.id === id);

// очки уровня раскладываются по сборке: { str, agi, vit } — доли
function stats(level, build = { str: 1, agi: 1, vit: 1 }) {
  const total = START_POINTS + (level - 1) * POINTS_PER_LEVEL, sum = build.str + build.agi + build.vit;
  const str = Math.round(total * build.str / sum), agi = Math.round(total * build.agi / sum);
  return { str, agi, vit: total - str - agi };
}

// главная характеристика сборки (для легендарных доспехов); поровну — случайно по кругу не берём, а сила
const mainStat = (build) => {
  if (!build) return 'str';
  const top = Math.max(build.str, build.agi, build.vit);
  return build.str === top ? 'str' : build.agi === top ? 'agi' : 'vit';
};

// боец: уровень, сборка, оружие (тип и редкость), доспехи (редкость на все слоты или null), вторая рука
function kit(spec, random) {
  const s = stats(spec.level || 5, spec.build);
  // rarity 'divine' — легендарное, ставшее божественным; sharp — заточка
  const weapon = spec.weapon === null ? null
    : Object.assign(makeItem(() => 0.5, 'weapon', rarity(spec.rarity === 'divine' ? 'legendary' : spec.rarity || 'rare'), spec.weapon || 'sword'),
      spec.rarity === 'divine' ? { rarity: 'divine' } : {}, spec.sharp ? { sharp: spec.sharp } : {});
  const gear = { head: null, body: null, legs: null, feet: null };
  // armor 'divine' — легендарные доспехи, ставшие божественными; характеристика доспеха — armorStat (по умолчанию как сборка)
  if (spec.armor) {
    for (const slot of SLOTS) {
      const item = makeItem(() => 0.5, 'armor', rarity(spec.armor === 'divine' ? 'legendary' : spec.armor), slot);
      if (spec.armor === 'divine') item.rarity = 'divine';
      if (item.stat) item.stat = spec.armorStat || mainStat(spec.build);
      gear[slot] = item;
    }
  }
  return Object.assign({ level: spec.level || 5, weapon, gear, shield: false, nets: 0 }, s,
    spec.hand === 'shield' ? { shield: true } : spec.hand === 'net' ? { nets: 1 } : {},
    spec.extra || {});
}

// один бой: specs — бойцы, mode — режим. Возвращает исход по каждому бойцу: fight / down / dead и долю здоровья
function battle(specs, { mode = 'ffa', seed = 1, death = 0, boss = -1 } = {}) {
  const random = rng(seed);
  const game = new Game(clean({ ludus: 60, battle: 90, death }), new Roster(), { random, now: () => 1000 });
  game.forceMode = mode;
  game.open();
  specs.forEach((spec, i) => {
    game.feed('P' + i, 'трен', { login: 'p' + i });
    const g = game.members.get('p' + i);
    Object.assign(g, kit(spec, random));
    if (i === boss) Object.assign(g, spec.early ? { fights: 15, streak: 9 } : { level: 10, fights: 30 });
    g.hp = maxHp(g);
  });
  const hp = new Map();
  game.next();
  if (game.duel) game.next();
  for (let i = 0; i < 200 && game.state === 'battle'; i++) {
    for (const g of game.fighters) hp.set(g.login, Math.max(0, g.hp) / maxHp(g));
    game.step(1);
  }
  const rows = game.results ? game.results.rows : [];
  return { rows: specs.map((spec, i) => {
    const row = rows.find((r) => r.login === 'p' + i);
    return { fate: row ? row.fate : 'none', hp: hp.get('p' + i) || 0 };
  }), results: game.results };
}

// 1 на 1: доля побед первого (кто устоял; оба устояли — у кого больше здоровья), стороны меняются
function duel(a, b, n = 200, seed = 1) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const swap = i % 2 === 1, r = battle(swap ? [b, a] : [a, b], { seed: seed + i * 7919 }).rows;
    const [ra, rb] = swap ? [r[1], r[0]] : r;
    const score = (x) => (x.fate === 'fight' ? 1 + x.hp : 0);
    if (score(ra) > score(rb)) wins++;
    else if (score(ra) === score(rb)) wins += 0.5;
  }
  return wins / n;
}

const ONE = ['sword', 'spear', 'trident', 'rapier'];
const BUILDS = { сила: { str: 1, agi: 0, vit: 0 }, ловкость: { str: 0, agi: 1, vit: 0 }, выносл: { str: 0, agi: 0, vit: 1 },
  поровну: { str: 1, agi: 1, vit: 1 }, 'сил 2:1:1': { str: 2, agi: 1, vit: 1 }, 'лов 2:1:1': { str: 1, agi: 2, vit: 1 },
  'вын 2:1:1': { str: 1, agi: 1, vit: 2 }, 'сил+лов': { str: 1, agi: 1, vit: 0 }, 'сил+вын': { str: 1, agi: 0, vit: 1 },
  'лов+вын': { str: 0, agi: 1, vit: 1 } };
const TIERS = [[5, 'rare', null], [10, 'epic', 'rare'], [20, 'legendary', 'epic']];
// как в игре: одноручному — щит или сеть
const real = (spec, i = 0) => Object.assign({ hand: ONE.includes(spec.weapon) ? (i % 2 ? 'net' : 'shield') : 'none' }, spec);
// доля побед a против каждого из соперников (по n боёв), среднее
const versus = (a, rivals, n, seed) => rivals.reduce((sum, b, k) => sum + duel(real(a, k), real(b, k + 1), n, seed + k * 101), 0) / rivals.length;

const pct = (x) => (x * 100).toFixed(0).padStart(4) + '%';
const pad = (text, n) => String(text).padEnd(n);

const EXPERIMENTS = {
  // проверка самого симулятора: сколько в бою ударов и сколько устояло
  check() {
    const out = ['', 'Проверка: 1 на 1 и 12 бойцов'];
    for (const people of [2, 12]) {
      let hits = 0, standing = 0;
      for (let i = 0; i < 20; i++) {
        const specs = Array.from({ length: people }, (_, k) => ({ level: 5, weapon: TYPES[k % TYPES.length], rarity: 'rare' }));
        const { rows, results } = battle(specs, { seed: 7 + i });
        hits += results ? results.rows.reduce((sum, r) => sum + r.hits, 0) : 0;
        standing += rows.filter((r) => r.fate === 'fight').length;
      }
      out.push(people + ' бойцов: ударов за бой ' + (hits / 20).toFixed(0) + ', устояло ' + (standing / 20).toFixed(1));
    }
    return out;
  },
  // оружие 1 на 1: одинаковые бойцы, одна редкость, разное оружие
  weapons() {
    const out = [];
    for (const [level, rare, armor] of [[3, 'common', null], [6, 'mythic', 'rare'], [12, 'legendary', 'epic']]) {
      out.push('', `Оружие 1 на 1 — ${level} ур., оружие ${rare}, доспехи ${armor || 'нет'} (строка против столбца):`);
      out.push(pad('', 12) + TYPES.map((t) => pad(t, 11)).join('') + 'среднее');
      for (const a of TYPES) {
        const row = TYPES.map((b) => (a === b ? 0.5 : duel({ level, weapon: a, rarity: rare, armor }, { level, weapon: b, rarity: rare, armor }, 120)));
        out.push(pad(a, 12) + row.map((x) => pad(pct(x), 11)).join('') + pct(row.reduce((s, x) => s + x, 0) / row.length));
      }
    }
    return out;
  },
  // как в игре: у одноручного во второй руке щит или сеть (по очереди), у двуручного — ничего
  real() {
    const out = [], HANDS = ['shield', 'net'];
    const spec = (type, level, rare, armor, i) => ({ level, weapon: type, rarity: rare, armor,
      hand: ONE.includes(type) ? HANDS[i % 2] : 'none' });
    for (const [level, rare, armor] of [[3, 'common', null], [6, 'mythic', 'rare'], [12, 'legendary', 'epic']]) {
      out.push('', `Как в игре, 1 на 1 — ${level} ур., ${rare}, доспехи ${armor || 'нет'}; одноручным — вещь во вторую руку:`);
      out.push(pad('', 12) + TYPES.map((t) => pad(t, 11)).join('') + 'среднее');
      for (const a of TYPES) {
        const row = TYPES.map((b) => {
          if (a === b) return 0.5;
          let sum = 0;
          for (let i = 0; i < 3; i++) sum += duel(spec(a, level, rare, armor, i), spec(b, level, rare, armor, i + 1), 40, 11 + i * 1000);
          return sum / 3;
        });
        out.push(pad(a, 12) + row.map((x) => pad(pct(x), 11)).join('') + pct(row.reduce((s, x) => s + x, 0) / row.length));
      }
    }
    const champ = {}, n = 200;
    for (const t of TYPES) champ[t] = 0;
    for (let i = 0; i < n; i++) {
      const specs = Array.from({ length: 12 }, (_, k) => spec(TYPES[(k + i) % TYPES.length], 6, 'mythic', 'rare', k + i));
      const { results } = battle(specs, { seed: 7000 + i * 29 });
      specs.forEach((sp, k) => {
        if (results && results.champion === 'p' + k) champ[sp.weapon]++;
      });
    }
    out.push('', 'Как в игре, все против всех, 12 бойцов 6 ур. — кто стал чемпионом (честно — 17%):');
    for (const t of TYPES) out.push(pad(t, 12) + pct(champ[t] / n));
    return out;
  },
  // оружие в общей свалке: 12 бойцов, оружие по кругу; кто чаще устоял и стал чемпионом
  ffa() {
    const stand = {}, champ = {}, kos = {};
    for (const t of TYPES) stand[t] = champ[t] = kos[t] = 0;
    const n = 150;
    for (let i = 0; i < n; i++) {
      const specs = Array.from({ length: 12 }, (_, k) => ({ level: 6, weapon: TYPES[(k + i) % TYPES.length], rarity: 'mythic', armor: 'rare' }));
      const { rows, results } = battle(specs, { seed: 100 + i * 31 });
      rows.forEach((r, k) => {
        const t = specs[k].weapon;
        if (r.fate === 'fight') stand[t]++;
        if (results && results.champion === 'p' + k) champ[t]++;
        const row = results && results.rows.find((x) => x.login === 'p' + k);
        kos[t] += row ? row.kos : 0;
      });
    }
    return ['', 'Все против всех, 12 бойцов 6 ур. (по двое с каждым оружием), ' + n + ' боёв:',
      pad('', 12) + 'чемпион    устоял     нокаутов за бой',
      ...TYPES.map((t) => pad(t, 12) + pad(pct(champ[t] / n), 11) + pad(pct(stand[t] / (n * 2)), 11) + (kos[t] / (n * 2)).toFixed(2))];
  },
  // вторая рука: меч с щитом / сетью против меча с пустой рукой и против двуручных
  hands() {
    const out = ['', 'Вторая рука, 1 на 1, 6 ур., оружие mythic, доспехи rare (доля побед):'];
    const base = { level: 6, rarity: 'mythic', armor: 'rare' };
    out.push(pad('', 18) + ['sword', 'greatsword', 'axe', 'hammer', 'trident'].map((t) => pad('vs ' + t, 15)).join(''));
    for (const hand of ['none', 'shield', 'net']) {
      const me = Object.assign({ weapon: 'sword', hand }, base);
      out.push(pad('меч + ' + hand, 18) + ['sword', 'greatsword', 'axe', 'hammer', 'trident']
        .map((t) => pad(pct(duel(me, Object.assign({ weapon: t }, base), 160)), 15)).join(''));
    }
    // в свалке: 12 мечников, у четверых — щит, у четверых — сеть
    const share = { none: [0, 0], shield: [0, 0], net: [0, 0] }, n = 150;
    for (let i = 0; i < n; i++) {
      const hands = ['none', 'shield', 'net'];
      const specs = Array.from({ length: 12 }, (_, k) => Object.assign({ weapon: 'sword', hand: hands[(k + i) % 3] }, base));
      const { rows } = battle(specs, { seed: 500 + i * 13 });
      rows.forEach((r, k) => {
        share[specs[k].hand][0] += r.fate === 'fight' ? 1 : 0;
        share[specs[k].hand][1]++;
      });
    }
    out.push('', 'В свалке из 12 мечников (по четверо с каждой второй рукой) — доля устоявших:');
    for (const [hand, [ok, all]] of Object.entries(share)) out.push(pad(hand, 12) + pct(ok / all));
    return out;
  },
  // характеристики: все очки в одну — сила, ловкость, выносливость — 1 на 1
  stats() {
    const out = [];
    const builds = { сила: { str: 1, agi: 0, vit: 0 }, ловкость: { str: 0, agi: 1, vit: 0 }, выносл: { str: 0, agi: 0, vit: 1 },
      поровну: { str: 1, agi: 1, vit: 1 }, 'сил 2:1:1': { str: 2, agi: 1, vit: 1 }, 'лов 2:1:1': { str: 1, agi: 2, vit: 1 },
      'вын 2:1:1': { str: 1, agi: 1, vit: 2 } };
    for (const [level, rare, armor] of [[5, 'rare', null], [10, 'epic', 'rare'], [20, 'legendary', 'epic']]) {
      out.push('', `Характеристики 1 на 1 — ${level} ур., меч ${rare}, доспехи ${armor || 'нет'}:`);
      const names = Object.keys(builds);
      out.push(pad('', 11) + names.map((t) => pad(t, 11)).join('') + 'среднее');
      for (const a of names) {
        const row = names.map((b) => (a === b ? 0.5
          : duel({ level, build: builds[a], weapon: 'sword', rarity: rare, armor }, { level, build: builds[b], weapon: 'sword', rarity: rare, armor }, 120)));
        out.push(pad(a, 11) + row.map((x) => pad(pct(x), 11)).join('') + pct(row.reduce((s, x) => s + x, 0) / row.length));
      }
    }
    return out;
  },
  // какая сборка лучше с каждым оружием: строка — оружие, столбец — сборка; доля побед против всех видов оружия
  // со сборкой «поровну» (одноручным — щит или сеть). В конце — лучшие пары из всех
  builds() {
    const out = [], names = Object.keys(BUILDS), all = [];
    for (const [level, rare, armor] of TIERS) {
      out.push('', `Сборка × оружие — ${level} ур., оружие ${rare}, доспехи ${armor || 'нет'}; против всех видов оружия «поровну»:`);
      out.push(pad('', 12) + names.map((t) => pad(t, 10)).join(''));
      const rivals = TYPES.map((t) => ({ level, weapon: t, rarity: rare, armor, build: BUILDS.поровну }));
      for (const type of TYPES) {
        const row = names.map((b) => versus({ level, weapon: type, rarity: rare, armor, build: BUILDS[b] }, rivals, 30, 77 + level));
        row.forEach((x, i) => all.push([level, type, names[i], x]));
        out.push(pad(type, 12) + row.map((x) => pad(pct(x), 10)).join(''));
      }
    }
    for (const level of TIERS.map((t) => t[0])) {
      const top = all.filter((x) => x[0] === level).sort((a, b) => b[3] - a[3]).slice(0, 6);
      out.push('', `Сильнейшие пары на ${level} ур.: ` + top.map(([, t, b, x]) => `${t} ${b} ${pct(x).trim()}`).join(', '));
    }
    return out;
  },
  // что даёт каждое улучшение: 10 ур., меч + щит, сборка 2:1:1 в силу, редкое оружие и доспехи — против такого же
  gear() {
    const base = { level: 10, weapon: 'sword', rarity: 'rare', armor: 'rare', build: BUILDS['сил 2:1:1'] };
    const tries = [
      ['оружие мифическое', { rarity: 'mythic' }], ['оружие эпическое', { rarity: 'epic' }],
      ['оружие легендарное', { rarity: 'legendary' }], ['оружие божественное', { rarity: 'divine' }],
      ['заточка +3', { sharp: 3 }], ['заточка +5', { sharp: 5 }], ['заточка +10', { sharp: 10 }],
      ['доспехи мифические', { armor: 'mythic' }], ['доспехи эпические', { armor: 'epic' }],
      ['доспехи легендарные', { armor: 'legendary' }], ['доспехи божественные', { armor: 'divine' }],
      ['без доспехов', { armor: null }],
      ['+1 уровень', { level: 11 }], ['+3 уровня', { level: 13 }], ['+5 уровней', { level: 15 }], ['−3 уровня', { level: 7 }],
      ['всё легендарное', { rarity: 'legendary', armor: 'legendary' }],
      ['всё божественное', { rarity: 'divine', armor: 'divine' }],
      ['всё божеств. + заточка +5', { rarity: 'divine', armor: 'divine', sharp: 5 }],
    ];
    const out = ['', 'Что даёт улучшение — 10 ур., меч + щит, сил 2:1:1, оружие и доспехи rare; доля побед против такого же:'];
    for (const [name, change] of tries) out.push(pad(name, 28) + pct(duel(real(Object.assign({}, base, change)), real(base), 200, 31)));
    out.push('', 'Уровень против снаряжения — меч + щит, сил 2:1:1 (доля побед левого):');
    const pairs = [
      [{ level: 10, rarity: 'legendary', armor: 'legendary' }, { level: 15, rarity: 'rare', armor: 'rare' }, '10 ур. всё легенд. vs 15 ур. редкое'],
      [{ level: 10, rarity: 'legendary', armor: 'legendary' }, { level: 20, rarity: 'rare', armor: 'rare' }, '10 ур. всё легенд. vs 20 ур. редкое'],
      [{ level: 10, rarity: 'divine', armor: 'divine', sharp: 5 }, { level: 20, rarity: 'epic', armor: 'epic' }, '10 ур. божеств.+5 vs 20 ур. эпик'],
      [{ level: 5, rarity: 'epic', armor: 'epic' }, { level: 10, rarity: 'common', armor: null }, '5 ур. эпик vs 10 ур. обычное без брони'],
      [{ level: 20, rarity: 'legendary', armor: 'legendary', sharp: 5 }, { level: 20, rarity: 'divine', armor: 'divine' }, '20 ур. легенд.+5 vs 20 ур. божеств.'],
    ];
    for (const [a, b, name] of pairs) {
      out.push(pad(name, 44) + pct(duel(real(Object.assign({ weapon: 'sword', build: BUILDS['сил 2:1:1'] }, a)),
        real(Object.assign({ weapon: 'sword', build: BUILDS['сил 2:1:1'] }, b)), 200, 41)));
    }
    return out;
  },
  // оружие при топовом снаряжении: 20 ур., божественное оружие +5, божественные доспехи, сборка 2:1:1 в силу
  top() {
    const out = ['', 'Оружие на вершине — 20 ур., божественное +5, доспехи божественные, сил 2:1:1 (строка против столбца):'];
    out.push(pad('', 12) + TYPES.map((t) => pad(t, 11)).join('') + 'среднее');
    const spec = (t) => ({ level: 20, weapon: t, rarity: 'divine', sharp: 5, armor: 'divine', build: BUILDS['сил 2:1:1'] });
    for (const a of TYPES) {
      const row = TYPES.map((b, k) => (a === b ? 0.5 : duel(real(spec(a), k), real(spec(b), k + 1), 80, 5)));
      out.push(pad(a, 12) + row.map((x) => pad(pct(x), 11)).join('') + pct(row.reduce((s, x) => s + x, 0) / row.length));
    }
    return out;
  },
  // испытание парагона по оружию: 10 ур., оружие эпическое, доспехи редкие, 2:1:1 в силу (одноручному — щит);
  // толпа — вперемешку 3, 6 и 9 уровень, оружие по кругу; доля выстоявших
  trial() {
    const crowds = [[3, 'слабые'], [6, 'слабые'], [10, 'слабые'], [4, 'смесь'], [8, 'смесь'], [12, 'смесь']];
    const out = ['', 'Испытание парагона по оружию (10 ур., эпик, доспехи rare, сил 2:1:1): выстоял ли он',
      pad('', 12) + crowds.map(([n, kind]) => pad(n + ' ' + kind, 11)).join('') + 'среднее'];
    const member = (k, i, kind) => {
      const weapon = TYPES[(k + i) % TYPES.length];
      const tier = kind === 'слабые' ? { level: 3, rarity: 'common' }
        : [{ level: 3, rarity: 'common' }, { level: 6, rarity: 'mythic', armor: 'common' }, { level: 9, rarity: 'epic', armor: 'rare' }][(k + i) % 3];
      return real(Object.assign({ weapon, build: BUILDS.поровну }, tier), k);
    };
    for (const type of TYPES) {
      const row = crowds.map(([crowd, kind]) => {
        let stood = 0;
        const n = 100;
        for (let i = 0; i < n; i++) {
          const specs = [real({ level: 10, weapon: type, rarity: 'epic', armor: 'rare', build: BUILDS['сил 2:1:1'] }, i),
            ...Array.from({ length: crowd }, (_, k) => member(k, i, kind))];
          const { rows } = battle(specs, { mode: null, seed: 3000 + i * 11 + crowd, boss: 0 });
          if (rows[0].fate === 'fight') stood++;
        }
        return stood / n;
      });
      out.push(pad(type, 12) + row.map((x) => pad(pct(x), 11)).join('') + pct(row.reduce((a, b) => a + b, 0) / row.length));
    }
    return out;
  },
  // испытание парагона по его силе: сильный должен выстоять, слабый — нет, какая бы ни была толпа
  bosses() {
    const W = { level: 3, rarity: 'common' }, M = { level: 6, rarity: 'mythic', armor: 'common', sharp: 2 }, S = { level: 9, rarity: 'epic', armor: 'rare', sharp: 4 },
      T = { level: 10, rarity: 'legendary', armor: 'divine', sharp: 6 };
    const crowds = [];
    for (const [name, set] of [['слаб', [W]], ['смесь', [W, M, S]], ['сил', [M, S, S]], ['топ', [S, T, T]]]) for (const n of [3, 6, 10, 15]) crowds.push([name, set, n]);
    const bosses = { слабый: { level: 10, rarity: 'rare', armor: 'common' }, обычный: { level: 10, rarity: 'epic', armor: 'rare', sharp: 3 },
      хороший: { level: 10, rarity: 'legendary', armor: 'epic', sharp: 4 }, крепкий: { level: 11, rarity: 'legendary', armor: 'legendary', sharp: 6 },
      досрочный: { level: 8, rarity: 'divine', armor: 'divine', sharp: 6, early: true } };
    const out = ['', 'Испытание парагона по его силе: выстоял ли он (среднее — без трёх слабых)', pad('', 12) + crowds.map(([a, , n]) => pad(a + n, 8)).join('') + 'среднее'];
    for (const [name, boss] of Object.entries(bosses)) {
      const row = crowds.map(([, set, n]) => {
        let stood = 0;
        const fights = 84;
        for (let i = 0; i < fights; i++) {
          const specs = [real(Object.assign({ weapon: TYPES[i % 7], build: BUILDS['сил 2:1:1'] }, boss), i >> 3),
            ...Array.from({ length: n }, (_, k) => real(Object.assign({ weapon: TYPES[(k + i * 3) % 7], build: BUILDS.поровну }, set[(k + i) % set.length]), k))];
          if (battle(specs, { mode: null, seed: 3000 + i * 11 + n, boss: 0 }).rows[0].fate === 'fight') stood++;
        }
        return stood / fights;
      });
      out.push(pad(name, 12) + row.map((x) => pad(pct(x), 8)).join('') + pct(row.slice(1).reduce((a, b) => a + b, 0) / (row.length - 1)));
    }
    return out;
  },
  // яма со львами: доля побед и гибель гладиаторов при разной численности и снаряжении
  pit() {
    const out = ['', 'Яма со львами (смерть 10%): победы гладиаторов, сколько пало и погибло в среднем'];
    const tiers = { новички: { level: 1, weapon: null }, середняки: { level: 5, rarity: 'rare', armor: 'common' },
      ветераны: { level: 10, rarity: 'epic', armor: 'rare' }, вперемешку: null };
    for (const [name, tier] of Object.entries(tiers)) {
      for (const people of [3, 6, 10]) {
        let won = 0, down = 0, dead = 0;
        const n = 120;
        for (let i = 0; i < n; i++) {
          const specs = Array.from({ length: people }, (_, k) => {
            if (tier) return Object.assign({ weapon: TYPES[(k + i) % TYPES.length] }, tier, tier.weapon === null ? { weapon: null } : {});
            const pick = [{ level: 1, weapon: null }, { level: 4, weapon: TYPES[k % TYPES.length], rarity: 'common' },
              { level: 8, weapon: TYPES[(k + 2) % TYPES.length], rarity: 'epic', armor: 'rare' }][(k + i) % 3];
            return pick;
          });
          const { rows, results } = battle(specs, { mode: 'pit', seed: 900 + i * 17 + people, death: 10 });
          if (results && results.lionsDown === results.lions) won++;
          down += rows.filter((r) => r.fate !== 'fight').length;
          dead += rows.filter((r) => r.fate === 'dead').length;
        }
        out.push(pad(name, 12) + pad(people + ' бойц.', 9) + 'победы ' + pct(won / n) + '   пало ' + (down / n).toFixed(1)
          + '   погибло ' + (dead / n).toFixed(2));
      }
    }
    return out;
  },
  // испытание парагона: 10 ур. со снаряжением против толпы
  paragon() {
    const out = ['', 'Испытание парагона (10 ур., epic + доспехи rare): выстоял ли он'];
    for (const [crowd, tier] of [[4, { level: 3, rarity: 'common' }], [8, { level: 3, rarity: 'common' }],
      [6, { level: 6, rarity: 'mythic', armor: 'common' }], [10, { level: 6, rarity: 'mythic', armor: 'common' }]]) {
      let stood = 0;
      const n = 100;
      for (let i = 0; i < n; i++) {
        const specs = [{ level: 10, weapon: TYPES[i % TYPES.length], rarity: 'epic', armor: 'rare' },
          ...Array.from({ length: crowd }, (_, k) => Object.assign({ weapon: TYPES[(k + i) % TYPES.length] }, tier))];
        const { rows } = battle(specs, { mode: null, seed: 3000 + i * 11, boss: 0 });
        if (rows[0].fate === 'fight') stood++;
      }
      out.push(pad(crowd + ' против него, ' + tier.level + ' ур.', 26) + 'выстоял ' + pct(stood / n));
    }
    return out;
  },
};

export async function run(only = '') {
  const lines = [];
  for (const [name, experiment] of Object.entries(EXPERIMENTS)) {
    if (only && !only.split(',').includes(name)) continue;
    const t0 = performance.now();
    lines.push(...experiment());
    lines.push('  (' + ((performance.now() - t0) / 1000).toFixed(1) + ' с)');
  }
  return lines.join('\n');
}
