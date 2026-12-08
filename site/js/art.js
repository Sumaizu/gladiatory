// пиксельная графика как в Чатобороне: один пиксель рисунка — два пикселя поля, текстуры и спрайты с обводкой
import { tierOf } from './gacha.js';
import { netUp, sandUp, shieldUp } from './balance.js';

export const P = 2;
const OUT = '#3a2416';

// --- шум и цвет ---

export function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise(x, y, scale, s) {
  const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const fbm = (x, y, s) => noise(x, y, 18, s) * 0.5 + noise(x, y, 7, s + 1) * 0.3 + noise(x, y, 2.5, s + 2) * 0.2;

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function tone(c, k) {
  return [Math.max(0, Math.min(255, c[0] * k)), Math.max(0, Math.min(255, c[1] * k)), Math.max(0, Math.min(255, c[2] * k))];
}

export function hex(c) {
  return '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

export const darker = (color, k = 0.7) => hex(tone(rgb(color), k));

// --- сетка пикселей для спрайтов ---

export class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Array(w * h).fill(null);
  }

  px(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }

  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : null;
  }

  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }

  // заливка эллипса со светом сверху слева и тенью снизу справа
  ellipse(cx, cy, rx, ry, c, dark = null, light = null) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        let color = c;
        if (dark && dx + dy > 0.5) color = dark;
        else if (light && dx + dy < -0.6) color = light;
        this.px(x, y, color);
      }
    }
  }

  line(x0, y0, x1, y1, c, width = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, y = y0 + (y1 - y0) * i / steps;
      if (width > 1) this.rect(Math.round(x - (width - 1) / 2), Math.round(y), width, 1, c);
      else this.px(x, y, c);
    }
  }

  outline(color = OUT) {
    const add = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
      }
    }
    for (const [x, y] of add) this.data[y * this.w + x] = color;
    return this;
  }

  canvas(map = null) {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(this.w, this.h);
    this.data.forEach((color, i) => {
      if (!color) return;
      const [r, g, b] = rgb(map ? map(color) : color);
      img.data.set([r, g, b, 255], i * 4);
    });
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

const cache = new Map();
export function remember(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

// песок как в Domina: тёплый персиково-золотой, в лёгкой дымке, с крупными мягкими разводами и редкими крупинками
// (крупинки — по 2×2, как пиксели спрайтов). haze — насколько светлее «дымка» в этом месте (0…1)
export function sandTexel(x, y, haze = 0.5) {
  const base = rgb('#eccb94'), light = rgb('#f6e2b8');
  const t = Math.max(0, Math.min(1, haze * 0.75 + (noise(x, y, 230, 41) - 0.5) * 0.5));
  const c = base.map((v, i) => v + (light[i] - v) * t);
  let k = 0.965 + 0.05 * noise(x, y, 120, 42) + 0.025 * noise(x, y, 46, 43);
  const speck = hash(x >> 1, y >> 1, 44);
  if (speck < 0.014) k *= 0.9 + 0.04 * hash(x >> 1, y >> 1, 45);
  else if (speck > 0.993) k *= 1.04;
  return tone(c, k);
}


// --- гладиаторы: высокие стройные фигуры в профиль, как в Domina — без обводки, только тени ---

const SKINS = ['#e6cdad', '#d7b391', '#bf9472', '#9c7052', '#76523b'];
const HAIR = ['#2b1d14', '#4a2f1c', '#6e4424', '#a8823e', '#1c1410'];
const METALS = ['#4b4540', '#5c4d3f', '#7a6243', '#6c7176', '#868c92', '#a2a7ac', '#b8954a', '#c0282e'];
const BLADES = ['#8d9092', '#b08250', '#9aa1a8', '#d6dde3', '#bcd8ec', '#c4ecd6', '#e8c35a', '#ff3b3b'];
const CLOTH = '#e9e0cf';
const CLOTH_D = '#bdb09a';
const BELT = '#4a3426';
const GUARD = '#3f3833';
export const HELMETS = ['murmillo', 'thraex', 'secutor', 'hoplo', 'bare'];
export const SPRITE = { w: 24, h: 40, x: 12, foot: 39, hand: [6, 19] };

// личные скины зрителей — навсегда за логином: форма фигурки и движения те же, другой только рисунок
export const OWN_SKINS = { nord2673: 'turtle', promiskuitet86: 'jock', sumaizu: 'samurai', sulffur_: 'darklord', higashi_vo: 'gachi' };
// черепаха: зелёная кожа, красная повязка на глазах с хвостами, панцирь за спиной, на груди пластрон, обмотки на руках
const TURTLE = { skin: '#6f9a3c', mask: '#e0262a', maskL: '#ff5a4a', maskD: '#97161a', eye: '#f6f2e8',
  shell: '#7a6434', shellD: '#4b3b1c', shellL: '#a88c4e', rim: '#c9a964', plastron: '#d4ab5e', plastronD: '#a07c3a',
  wraps: '#d9cfb4', leather: '#6e4c30', leatherD: '#4e3420' };
// качок: загорелый, лысый с бликом на макушке, щетина, рельеф груди и пресса, бицепсы, трусы-боксеры. Доспех не
// прячет тело: вместо кирасы — перевязь, наплечник и наручи; шлем — только обруч, лысину видно всегда
// кожаный качок: длинные белые волосы, голый рельефный торс в портупее (чёрные ремни крест-накрест с кольцом на
// груди, ошейник с заклёпками), длинный чёрный распахнутый плащ с высоким воротом, чёрные перьевые наплечники,
// красные штаны в чёрную полосу, чёрные перчатки и сапоги. Доспех по слотам — кожаный, детали цвета редкости:
// шлем — кожаная фуражка, доспех — кольца и пряжки портупеи, с 2 — наплечные ремни, с 3 — шипастые наплечник и
// браслеты; поножи — лампасы и наколенники; обувь — высокие сапоги. Оружие: молот — штанга
const GACHI = { skin: '#e2ae88', hair: '#e8b53a', hairD: '#b07f22', hairL: '#ffdf7a', leather: '#1c1a1f',
  leatherD: '#0f0e11', leatherL: '#3a3640', silver: '#c9ccd2', silverD: '#8a8e96', eye: '#3a4a5a', glove: '#1c1a1f',
  pants: '#b3202a', pantsD: '#7a141c', coat: '#17161b', coatL: '#2e2c35', feather: '#0e0d11', featherL: '#3b3845' };
const gachiTone = (tier) => mix(METALS[Math.max(1, tier)], '#ffffff', tier >= 6 ? 0.1 : 0.2);
// тёмный лорд: без доспехов — джедай в тёмном (каштановые волосы до плеч, тёмно-коричневая туника с кожаным запахом,
// бордовые штаны, чёрная перчатка на правой руке). Каждая часть доспеха переодевает свою часть фигуры в чёрное облачение
// тёмного лорда: шлем-купол с маской, стёганый костюм с пультом на груди, наплечники и плащ, чёрные штаны, глянцевые
// сапоги. Блики на чёрном — цвета редкости. Мечи у него — световые: одноручный и длинный двуручный
const DARK = { skin: '#e2b998', hair: '#5a3b22', hairL: '#7b5434', robe: '#3b2b22', robeD: '#2a1e18', robeL: '#55402f',
  leather: '#5c4130', belt: '#2b1f18', pants: '#5a2a26', boot: '#1e1c1e', bootL: '#3c393e', suit: '#1e1e24',
  suitD: '#121216', suitL: '#34343e', gloss: '#7a7a88', silver: '#b8bcc4', silverD: '#7c8088', lens: '#08080a',
  cape: '#16161b', capeL: '#2a2a33', red: '#e0303a', blue: '#4a8ae0', green: '#3ec060', glove: '#16161a' };
// цвета редкости, как в гаче (по уровню рисунка tierOf): светлый, зелёный, синий, фиолетовый, жёлтый, оранжевый, красный
const SABER = ['#e8e8f0', '#4ade80', '#60a5fa', '#c084fc', '#facc15', '#facc15', '#f97316', '#ff3b3b'];
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const darkGloss = (tier) => mix(DARK.gloss, METALS[Math.max(1, tier)], 0.55);
// самурай: без доспехов — как воин на тренировке: открытое лицо, длинные тёмные волосы собраны назад и падают хвостом,
// чёрный верх с широкими рукавами, широкие тёмно-оливковые хакама до земли, соломенные сандалии. Доспех — крупный,
// величественный: лаковые пластины цвета редкости с золотой каймой и тёмно-синей шнуровкой (у золотого — чёрная кайма):
// каса с золотыми рогами и маской с горящими красными глазами, широкая кираса, большие наплечники, длинная юбка из
// пластин, поножи со щитками. Оружие: двуручный меч — катана, копьё — яри
const SAMURAI = { skin: '#d6a47c', hair: '#241b15', hairL: '#43342a', gi: '#24222a', giD: '#17161b', giL: '#3a3842',
  hakama: '#4a4630', hakamaD: '#33301f', hakamaL: '#625d40', sash: '#3a2e25', sole: '#9a7c46', soleD: '#6e5630',
  tabi: '#1d1b22', gold: '#e3b84a', goldD: '#a77d24', lace: '#25306a', laceL: '#3d4c94', glow: '#ff3b2b', eye: '#2a1f18' };
const samuraiPlate = (tier) => [METALS[Math.max(1, tier)], darker(METALS[Math.max(1, tier)], 0.7), darker(METALS[Math.max(1, tier)], 1.3)];
const samuraiTrim = (tier) => (tier === 6 ? '#2a2016' : SAMURAI.gold);
// шнуровка — красная, на красном (божественном) доспехе — золотая
const samuraiLace = (tier) => (tier >= 7 ? SAMURAI.gold : '#a8202a');
// основа доспеха — чёрная лакированная кираса и ткань: поверх неё лежат металлические пластины цвета редкости
const ARMOR_BASE = { b: '#1b191f', bD: '#0f0e12', bL: '#35323c', o: '#0a090c', cord: '#a8202a' };
const JOCK = { skin: '#d49a72', shine: '#fbe0c8', stubble: '#93705c', stubbleL: '#b48466', eye: '#2b3a4c', boxers: '#26262e', boxersD: '#17171c',
  boxersL: '#3a3a46', band: '#e8e8ec', bandD: '#b4b4be' };

// цвет игрока приглушаем, чтобы щит и гребень не кричали на фоне мягкого лудуса
function muted(color) {
  const [r, g, b] = rgb(color), l = (r + g + b) / 3;
  return hex([r * 0.72 + l * 0.18, g * 0.72 + l * 0.18, b * 0.72 + l * 0.18]);
}

// снаряжение по слотам видно на фигуре: шлем, броня, поножи, сапоги — каждое своей редкостью
export function lookOf(g, seed) {
  const style = HELMETS[seed % (HELMETS.length - 1)];
  const gear = g.gear || {};
  const head = tierOf(gear.head);
  const kind = OWN_SKINS[g.login] || null, turtle = kind === 'turtle', jock = kind === 'jock', samurai = kind === 'samurai';
  const darklord = kind === 'darklord', suit = darklord && tierOf(gear.body) > 0, gachi = kind === 'gachi';
  return {
    kind,
    color: muted(g.color), head, body: tierOf(gear.body), legs: tierOf(gear.legs), feet: tierOf(gear.feet),
    helmet: head ? style : 'bare',
    skin: turtle ? TURTLE.skin : jock ? JOCK.skin : samurai ? SAMURAI.skin : darklord ? DARK.skin : gachi ? GACHI.skin : SKINS[(seed >>> 3) % SKINS.length],
    hair: darklord ? DARK.hair : gachi ? GACHI.hair : samurai ? SAMURAI.hair : HAIR[(seed >>> 6) % HAIR.length],
    // у черепахи щит — панцирь: взяла в руку — со спины он снимается
    shield: !shieldUp(g) ? 'none' : turtle ? 'shell' : SHIELD_SHAPES[(seed >>> 11) % SHIELD_SHAPES.length],
    wraps: turtle ? TURTLE.wraps : null,
    // руки другого цвета, чем лицо: рукава туники или костюма, перчатки (правая у тёмного лорда — всегда чёрная)
    arm: darklord ? (suit ? DARK.suit : DARK.robe) : samurai ? SAMURAI.gi : null,
    handFar: darklord ? DARK.glove : gachi ? GACHI.glove : samurai ? (tierOf(gear.body) ? SAMURAI.tabi : SAMURAI.skin) : null,
    handNear: darklord ? (suit ? DARK.glove : DARK.skin) : gachi ? GACHI.glove : samurai ? (tierOf(gear.body) ? SAMURAI.tabi : SAMURAI.skin) : null,
    // у черепахи доспех от 3 редкости — ещё и наручи на плечах цвета брони
    armGuard: (turtle || jock || gachi) && tierOf(gear.body) >= 3 || samurai && tierOf(gear.body) >= 1 ? METALS[tierOf(gear.body)] : null,
    // самурай: с 2 редкости доспеха — пластины и на плече (до локтя), и большой наплечник-соде поверх руки
    armUpper: samurai && tierOf(gear.body) >= 2 ? darker(METALS[tierOf(gear.body)], 0.68) : null,
    sode: samurai && tierOf(gear.body) >= 2 ? tierOf(gear.body) : 0,
    design: (seed >>> 9) % 3,
    net: netUp(g) && !(g.netCool > 0),
    sand: sandUp(g),
    amulet: Boolean(g.amulet),
  };
}

// щит, лежащий на песке, — того же вида, что у владельца
export function shieldLookOf(g, seed) {
  const shape = OWN_SKINS[g.login] === 'turtle' ? 'shell' : SHIELD_SHAPES[(seed >>> 11) % SHIELD_SHAPES.length];
  return { shape, design: (seed >>> 9) % 3, color: muted(g.color) };
}

const gearKey = (look) => [look.head, look.body, look.legs, look.feet].join('');
const BOOTS = ['#5a3a22', '#6b4329', '#4a3426', '#5c4d3f', '#6c7176', '#868c92', '#b8954a'];

// поза: stand, walk1, walk2, sit, kneel, idle (стоит смирно, ноги прямо). Ступни на y = 39, центр x = 12, смотрит вправо
function gladiatorArt(look, pose, dead) {
  const p = new Pix(SPRITE.w, SPRITE.h);
  const skin = look.skin, skinD = darker(skin, 0.8), skinL = darker(skin, 1.07);
  const shade3 = (tier) => [METALS[tier], darker(METALS[tier], 0.68), darker(METALS[tier], 1.3)];
  const [metal, metalD, metalL] = shade3(look.head);
  const [bodyM, bodyD, bodyL] = shade3(look.body);
  const [legM, legD, legL] = shade3(look.legs);
  const color = look.color, colorD = darker(color, 0.68), colorL = darker(color, 1.15);
  const dy = pose === 'sit' ? 11 : pose === 'kneel' ? 7 : 0;
  const turtle = look.kind === 'turtle', T = TURTLE;
  const cloth = turtle ? T.leather : CLOTH, clothD = turtle ? T.leatherD : CLOTH_D;
  const jock = look.kind === 'jock', J = JOCK, samurai = look.kind === 'samurai', SM = SAMURAI;
  const dl = look.kind === 'darklord', D = DARK, gachi = look.kind === 'gachi', G = GACHI;
  // ноги тёмного лорда — в штанах: бордовых у джедая, чёрных с поножами; у кожаного качка — чёрная кожа
  const hk = samurai && look.legs ? [ARMOR_BASE.b, ARMOR_BASE.bD, ARMOR_BASE.bL] : [SM.hakama, SM.hakamaD, SM.hakamaL];
  const lg = dl ? (look.legs ? D.suit : D.pants) : gachi ? G.pants : samurai ? hk[0] : skin;
  const lgD = dl ? darker(lg, 0.72) : gachi ? G.pantsD : samurai ? hk[1] : skinD;
  // широкие хакама — ноги толще
  const lw = samurai ? 4 : 3;
  if (gachi) {
    // длинный чёрный плащ за спиной — до колен, книзу расходится; рисуется первым, ноги и тело поверх
    const bottom = Math.min(39, 33 + (dy ? 3 : 0)), sway = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
    for (let y = 10 + dy; y <= bottom; y++) {
      const k = (y - 10 - dy) / Math.max(1, bottom - 10 - dy);
      const x0 = Math.round(9 - k * 4 + (k > 0.5 ? sway : 0));
      const trim = look.body ? gachiTone(look.body) : G.coatL;
      for (let x = x0; x <= 11; x++) {
        p.px(x, y, x === x0 || look.body >= 6 && x === x0 + 1 ? trim : x === x0 + 2 && y % 4 === 0 ? G.coatL : G.coat);
      }
    }
    // перья дальнего наплечника торчат за спиной
  }
  if (dl && look.body >= 3) {
    // плащ за спиной до пят, расширяется книзу; рисуется первым — ноги и тело поверх. С 4 редкости — шире и длиннее
    const long = look.body >= 4, bottom = Math.min(39, (long ? 37 : 34) + (dy ? 2 : 0));
    const sway = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
    for (let y = 11 + dy; y <= bottom; y++) {
      const k = (y - 11 - dy) / Math.max(1, bottom - 11 - dy);
      const x0 = Math.round(10 - k * (long ? 5 : 4) + (k > 0.5 ? sway : 0));
      for (let x = x0; x <= 11; x++) p.px(x, y, x === x0 || x === x0 + 2 && y % 3 === 0 ? D.capeL : D.cape);
    }
  }
  // обувь по редкости: сандалии с ремнями до голени, кожаные ботинки, высокие сапоги с пластиной, золото
  const boot = look.feet, bootM = METALS[Math.max(1, boot)];
  const foot = (x, y) => {
    if (gachi) {
      // чёрные кожаные ботинки; с обувью — высокие сапоги до колена с пряжками цвета редкости
      if (boot >= 1) {
        // высокие сапоги с пряжками; с 3 редкости — железные носки, с 4 — шипастые отвороты
        const tone = gachiTone(boot);
        p.rect(x - 1, y - 6, 3, 6, G.leather);
        p.px(x - 1, y - 6, G.leatherL);
        p.px(x, y - 5, G.leatherL);
        for (const yy of [y - 5, y - 2]) p.px(x + 1, yy, tone);
        if (boot >= 3) p.rect(x + 1, y - 1, 2, 1, tone);
        if (boot >= 4) {
          p.rect(x - 1, y - 7, 3, 1, tone);
          p.px(x - 1, y - 8, tone);
          p.px(x + 1, y - 8, tone);
        }
      } else {
        p.rect(x - 1, y - 2, 3, 2, G.leather);
        p.px(x - 1, y - 2, G.leatherL);
      }
      p.rect(x + 2, y - 1, 1, 1, G.leather);
      p.rect(x - 1, y, 4, 1, '#0a090b');
      return;
    }
    if (samurai) {
      // соломенные сандалии; с обувью — чёрные таби, со 2 редкости — металлические сандалии цвета редкости, с 3 —
      // кольцо на щиколотке, с 4 — щиток
      const [m, , mL] = samuraiPlate(boot);
      p.rect(x - 1, y, 4, 1, boot >= 2 ? m : SM.sole);
      p.px(x + 2, y, boot >= 2 ? mL : SM.soleD);
      p.rect(x - 1, y - 1, 3, 1, boot ? ARMOR_BASE.b : skin);
      if (boot >= 3) p.rect(x - 1, y - 2, 3, 1, m);
      if (boot >= 4) {
        p.rect(x - 1, y - 4, 3, 2, ARMOR_BASE.b);
        p.rect(x - 1, y - 4, 3, 1, mL);
      }
      return;
    }
    if (dl) {
      if (boot >= 1) {
        // высокие глянцевые сапоги тёмного лорда, блик — цвета редкости
        p.rect(x - 1, y - 6, 3, 6, DARK.boot);
        p.rect(x, y - 6, 1, 5, darkGloss(boot));
        p.rect(x - 1, y - 6, 3, 1, DARK.bootL);
        p.rect(x + 2, y - 1, 1, 1, DARK.boot);
        p.rect(x - 1, y, 4, 1, '#0c0b0c');
      } else {
        p.rect(x - 1, y - 3, 3, 3, DARK.boot);
        p.px(x - 1, y - 3, DARK.bootL);
        p.rect(x + 2, y - 1, 1, 1, DARK.boot);
        p.rect(x - 1, y, 4, 1, '#0c0b0c');
      }
      return;
    }
    if (boot === 1) {
      p.rect(x - 1, y, 4, 1, BELT);
      for (const [dx, dy2] of [[0, -1], [1, -2], [0, -3], [1, -4]]) p.px(x + dx, y + dy2, '#5c3b24');
      return;
    }
    if (boot === 2) {
      p.rect(x - 1, y - 3, 3, 3, '#6b4329');
      p.px(x - 1, y - 3, '#8a5a38');
      p.rect(x + 2, y - 1, 1, 1, '#6b4329');
      p.rect(x - 1, y, 4, 1, '#3a2418');
      return;
    }
    if (boot >= 3) {
      p.rect(x - 1, y - 6, 3, 6, '#55382a');
      p.rect(x - 1, y - 6, 1, 6, '#6e4a36');
      p.rect(x, y - 6, 2, 3, bootM);
      p.px(x, y - 6, darker(bootM, 1.3));
      p.rect(x + 2, y - 1, 1, 1, '#55382a');
      p.rect(x - 1, y, 4, 1, boot >= 6 ? '#b8954a' : '#2e1c12');
      if (boot >= 6) p.rect(x - 1, y - 6, 3, 1, '#e8c35a');
      return;
    }
    if (turtle) {
      p.rect(x - 1, y, 4, 1, skinD);
      p.rect(x - 1, y - 1, 3, 1, TURTLE.wraps);
      return;
    }
    if (jock) {
      p.rect(x - 1, y, 4, 1, skinD);
      return;
    }
    p.rect(x - 1, y, 4, 1, BELT);
    p.px(x - 1, y - 1, BELT);
  };
  // ноги: дальняя — темнее, на ближней поножи
  if (pose === 'sit') {
    p.rect(11, 34, 7, 2, lg);
    p.rect(11, 36, 7, 1, lgD);
    p.rect(16, 36, 2, 3, lg);
    foot(17, 39);
    p.rect(13, 36, 2, 3, lgD);
    foot(14, 39);
    if (look.legs && !dl && !samurai && !gachi) p.rect(16, 36, 2, 2, legM);
  } else if (pose === 'kneel') {
    p.line(11, 31, 8, 38, lgD, lw);
    foot(8, 39);
    p.line(14, 31, 18, 33, lg, lw);
    p.line(18, 33, 18, 38, lg, lw);
    foot(19, 39);
  } else {
    const idle = pose === 'idle';
    const back = idle ? 11 : pose === 'walk1' ? 6 : pose === 'walk2' ? 10 : 7;
    const front = idle ? 14 : pose === 'walk1' ? 18 : pose === 'walk2' ? 14 : 17;
    p.line(11, 24, back, 38, lgD, lw);
    foot(back, 39);
    const knee = idle ? [14, 31] : [Math.round((14 + front) / 2) + 1, 31];
    p.line(14, 24, knee[0], knee[1], lg, lw);
    p.line(knee[0], knee[1], front, 38, lg, lw);
    foot(front + 1, 39);
    if (!jock && !samurai && !dl && !gachi) for (const y of [26, 28]) p.rect(13 + (knee[0] - 14) * (y - 24) / 7, y, 3, 1, '#d6cab5');
    // поножи по редкости: обмотки, бронзовая поножа спереди, поножи на обеих ногах с наколенником
    const shinX = (k, f, y) => Math.round(k + (f - k) * (y - 31) / 7);
    const backKnee = Math.round((11 + back) / 2);
    const plate = (k, f, light, top = 31, bottom = 36) => {
      for (let y = top; y <= bottom; y++) {
        const x = shinX(k, f, y);
        p.px(x - 1, y, light ? legL : legM);
        p.px(x, y, legM);
        p.px(x + 1, y, light ? legD : darker(legD, 0.85));
      }
      p.px(shinX(k, f, top), top, legL);
    };
    const wraps = (k, f, c) => {
      for (const y of [32, 34, 36]) {
        const x = shinX(k, f, y);
        p.rect(x - 1, y, 3, 1, c);
      }
    };
    if (gachi) {
      // красные штаны в чёрную полосу; поножи — лампас цвета редкости по ноге, с 3 редкости — наколенник
      for (let y = 24; y <= 38; y++) for (let x = 3; x <= 21; x++) {
        const c = p.get(x, y);
        if ((c === G.pants || c === G.pantsD) && x % 2 === 0) p.px(x, y, c === G.pants ? G.leather : G.leatherD);
      }
      if (look.legs >= 1) for (let y = 25; y <= 37; y += 2) p.px(shinX(knee[0], front, y), y, gachiTone(look.legs));
      // со 2 — цепь на бедре, с 3 — наколенник, с 4 — щиток на голени
      const tone = gachiTone(look.legs);
      if (look.legs >= 3) {
        p.rect(knee[0] - 1, 30, 3, 2, tone);
        p.px(knee[0] - 1, 30, darker(tone, 1.2));
      }
      if (look.legs >= 4) for (let y = 33; y <= 36; y++) p.px(shinX(knee[0], front, y) + 1, y, y % 2 ? tone : darker(tone, 0.8));
    } else if (samurai) {
      // набедренники и поножи самурая — ниже, перекраской хакамы
    } else if (dl) {
      // с 3 редкости — глянцевый наколенник
      if (look.legs >= 3) {
        p.px(knee[0], 30, darkGloss(look.legs));
        p.px(knee[0] + 1, 31, D.suitL);
      }
    } else if (look.legs === 1) {
      wraps(knee[0], front, '#d8ccb2');
      wraps(backKnee, back, '#a89c86');
    } else if (look.legs === 2) {
      plate(knee[0], front, true);
      wraps(backKnee, back, '#a89c86');
    } else if (look.legs >= 3) {
      plate(knee[0], front, true, 30);
      plate(backKnee, back, false, 31);
      p.rect(knee[0] - 1, 29, 3, 2, legM);
      p.px(knee[0] - 1, 29, legL);
      if (look.legs >= 4) for (const y of [25, 27]) p.rect(13 + (knee[0] - 14) * (y - 24) / 7, y, 3, 1, legD);
    }
  }
  if (samurai) {
    // хакама — две отдельные широкие штанины со складками (не юбка: полотно между ногами не сливается)
    for (let y = 24; y <= 37; y++) for (let x = 0; x < 24; x++) {
      const c = p.get(x, y);
      if (c === lg && (x + Math.floor(y / 3)) % 4 === 0) p.px(x, y, hk[1]);
    }
    // поножи: бёдра остаются в хакама — сунэатэ, щитки на голенях из металлических полос
    // со швами, сверху светлая кромка; со 2 редкости — наколенник, с 3 — кайма по верху щитков
    if (look.legs >= 1) {
      const [m, mD, mL] = samuraiPlate(look.legs), trim = samuraiTrim(look.legs);
      const [s0, s1] = pose === 'sit' ? [36, 38] : pose === 'kneel' ? [34, 38] : [32, 37];
      for (let y = s0; y <= s1; y++) for (let x = 3; x <= 21; x++) {
        const c = p.get(x, y);
        if (c !== lg && c !== lgD && c !== hk[1] && c !== hk[2]) continue;
        const col = y === s0 ? (look.legs >= 3 ? trim : mL) : x % 2 ? m : mD;
        p.px(x, y, c === lgD ? darker(col, 0.72) : col);
      }
      if (look.legs >= 2 && pose !== 'sit' && pose !== 'kneel') {
        const front = pose === 'idle' ? 14 : pose === 'walk1' ? 18 : pose === 'walk2' ? 14 : 17;
        const knee = pose === 'idle' ? 14 : Math.round((14 + front) / 2) + 1;
        p.rect(knee - 1, 30, 3, 2, m);
        p.rect(knee - 1, 30, 3, 1, mL);
        p.px(knee - 1, 31, mD);
      }
    }
  }
  // руки в стойке и на ходу рисуются отдельно (draw.js) и двигаются вместе с оружием
  const live = pose === 'stand' || pose === 'walk1' || pose === 'walk2' || pose === 'idle';
  if (pose === 'kneel') {
    p.line(14, 13 + dy, 18, 5 + dy, look.arm || skin, 2);
    p.rect(17, 0 + dy, 5, 4, '#f2eee4');
  } else if (!live) {
    p.line(11, 13 + dy, 7, 19 + dy, GUARD, 2);
    p.line(11, 13 + dy, 9, 16 + dy, darker(GUARD, 1.3));
    p.rect(5, 18 + dy, 2, 2, look.handFar || skinD);
  }
  // набедренная повязка и пояс
  if (jock) {
    // трусы-боксеры: светлая резинка, тёмные трусы, штанины до середины бедра — красим ими кожу ног под трусами
    const [y0, y1] = pose === 'sit' ? [34, 35] : pose === 'kneel' ? [31, 33] : [24, 27];
    for (let y = y0; y <= y1; y++) for (let x = 4; x <= 17; x++) {
      const c = p.get(x, y);
      if (c === skin || c === skinL) p.px(x, y, y === y1 ? J.boxersL : J.boxers);
      else if (c === skinD) p.px(x, y, J.boxersD);
    }
    p.rect(10, 21 + dy, 6, 4, J.boxers);
    p.rect(10, 21 + dy, 1, 4, J.boxersD);
    p.rect(15, 21 + dy, 1, 3, J.boxersL);
    p.px(14, 22 + dy, J.boxersD);
    p.px(14, 23 + dy, J.boxersD);
    p.rect(10, 20 + dy, 6, 1, J.band);
    p.px(10, 20 + dy, J.bandD);
    p.px(12, 20 + dy, color);
    p.px(13, 20 + dy, color);
  } else if (gachi) {
    // верх красных штанов в чёрную полосу, ремень с пряжкой (у доспеха — цвета редкости), полы плаща спереди
    for (let x = 10; x < 16; x++) p.rect(x, 21 + dy, 1, 4, x === 10 ? G.pantsD : x % 2 ? G.pants : G.leather);
    p.rect(10, 20 + dy, 6, 1, G.leatherD);
    p.rect(13, 20 + dy, 2, 1, look.body ? gachiTone(look.body) : G.silver);
    if (look.legs >= 2) for (const [x, y] of [[11, 22], [12, 23], [13, 23], [14, 22]]) p.px(x, y + dy, gachiTone(look.legs));
    const trim = look.body ? gachiTone(look.body) : G.coatL;
    for (let y = 21; y <= Math.min(39 - dy, 31); y++) {
      const x = 15 + (y > 26 ? 1 : 0);
      p.px(x, y + dy, look.body >= 4 && y % 3 === 0 ? trim : G.coat);
      p.px(x + 1, y + dy, look.body ? trim : y % 3 ? G.coat : G.coatL);
    }
  } else if (dl) {
    // подол туники ниже пояса с разрезом спереди; пояс у джедая — кожаный с подсумками, у лорда — чёрный с коробочками
    const suit = look.body >= 1;
    for (let y = 21; y <= 25; y++) for (let x = 10; x < 16; x++) {
      if (y === 25 && (x === 10 || x === 15)) continue;
      p.px(x, y + dy, x === 10 || x === 14 ? (suit ? D.suitD : D.robeD) : suit ? D.suit : D.robe);
    }
    p.rect(10, 20 + dy, 6, 1, suit ? D.suitD : D.belt);
    if (suit) {
      p.px(11, 20 + dy, D.silver);
      p.rect(13, 20 + dy, 2, 1, D.silver);
      p.px(13, 20 + dy, D.silverD);
      p.px(15, 20 + dy, D.silver);
    } else {
      p.px(12, 20 + dy, D.leather);
      p.px(13, 20 + dy, '#8a7a5a');
      p.px(15, 20 + dy, D.leather);
      p.px(15, 21 + dy, D.leather);
    }
  } else if (samurai) {
    // верх хакамы со складками
    p.rect(10, 21 + dy, 6, 4, SM.hakama);
    for (const x of [11, 13]) p.rect(x, 21 + dy, 1, 4, SM.hakamaD);
    p.rect(15, 21 + dy, 1, 4, SM.hakamaL);
    // кусадзури — не юбка: отдельные пластины, подвешенные на шнурах к нижнему краю кирасы — над задним и над
    // передним бедром, между ними просвет, где видны хакама. Каждая пластина — ламели (светлый верх, тело со
    // шнуром), снизу тёмный край. Со 2 редкости — до середины бедра, с 3 — до колен
    if (look.body >= 1) {
      const [m, mD, mL] = samuraiPlate(look.body), lace = samuraiLace(look.body), trim = samuraiTrim(look.body);
      const bottom = Math.min(look.body >= 3 ? 28 : look.body >= 2 ? 26 : 24, 39 - dy);
      for (const [a, b] of [[9, 11], [14, 16]]) {
        // подвесные шнуры от кирасы
        p.px(a, 21 + dy, lace);
        p.px(b, 21 + dy, lace);
        for (let y = 22; y <= bottom; y++) {
          const k = (y - 22) % 2, last = y === bottom;
          for (let x = a; x <= b; x++) {
            p.px(x, y + dy, last ? (x === b ? mD : darker(m, 0.6)) : x === a ? mD : k === 0 ? (x === b ? m : mL) : x === a + 1 ? lace : m);
          }
        }
        p.px(b, 22 + dy, trim);
      }
    }
    // пояс-оби с узлом спереди; с доспехом — красный шнур поверх брони
    p.rect(10, 20 + dy, 7, 1, look.body ? ARMOR_BASE.cord : SM.sash);
    p.px(16, 21 + dy, look.body ? darker(ARMOR_BASE.cord, 0.7) : SM.sash);
  } else for (let y = 21; y < 25; y++) for (let x = 10; x < 16; x++) {
    if (y === 24 && (x === 10 || x === 15)) continue;
    p.px(x, y + dy, x === 10 || (x * 2 + y) % 5 === 0 ? clothD : cloth);
  }
  if (jock || samurai || dl || gachi) {
    // без пояса и птеруг: резинка трусов и есть пояс
  } else if (look.body >= 3) {
    // птеруги — кожаные полосы поверх повязки
    for (let x = 10; x < 16; x++) {
      const strip = x % 2 === 0;
      p.rect(x, 21 + dy, 1, 3, strip ? '#6b4a33' : look.body >= 6 ? '#b8954a' : color);
      if (strip) p.px(x, 24 + dy, look.body >= 4 ? '#d8b46a' : '#8a6246');
    }
  } else {
    p.rect(14, 21 + dy, 1, 3, color);
  }
  if (!jock && !samurai && !dl && !gachi) p.rect(10, 20 + dy, 6, 1, look.body >= 4 ? '#b8954a' : BELT);
  if (!jock && !samurai && !dl && !gachi && look.body >= 1) p.px(13, 20 + dy, '#d8b46a');
  // у черепахи на поясе красная пряжка
  if (turtle) p.px(13, 20 + dy, look.body >= 1 ? T.mask : T.maskD);
  // торс, чуть подан вперёд
  for (let y = 11; y < 20; y++) {
    const lean = y < 14 ? 1 : 0;
    for (let x = 10 + lean; x < 16 + lean; x++) {
      p.px(x, y + dy, x === 10 + lean ? skinD : x === 15 + lean ? skinL : skin);
    }
  }
  if (jock || gachi) {
    // рельеф: широкие плечи и трапеции, грудь со светом сверху и тенью снизу, кубики пресса, косые у пояса
    const shine = darker(skin, 1.16);
    p.rect(11, 10 + dy, 5, 1, skinD);
    p.rect(16, 11 + dy, 2, 2, skin);
    p.px(16, 11 + dy, skinL);
    p.rect(10, 11 + dy, 1, 2, skinD);
    p.rect(14, 12 + dy, 2, 1, shine);
    p.px(13, 12 + dy, skinL);
    p.rect(13, 14 + dy, 4, 1, skinD);
    p.px(16, 13 + dy, skinL);
    for (let y = 15; y < 20; y++) {
      p.px(13, y + dy, y % 2 ? skinL : skin);
      p.px(14, y + dy, skinD);
      p.px(15, y + dy, y % 2 ? shine : skinL);
    }
    p.px(13, 17 + dy, skinD);
    p.px(15, 17 + dy, skinD);
    p.px(12, 19 + dy, skinD);
    p.px(11, 16 + dy, skinD);
  }
  if (gachi) {
    // портупея: ремни крест-накрест через грудь, поперечный ремень под грудью, кольцо в середине, ошейник с заклёпками.
    // С доспехом кольцо и пряжки — цвета редкости, со 2 — ремни через плечи
    const ring = look.body ? gachiTone(look.body) : G.silver;
    p.line(11, 11 + dy, 15, 19 + dy, G.leather);
    p.line(16, 11 + dy, 11, 19 + dy, G.leather);
    p.rect(11, 15 + dy, 6, 1, G.leather);
    p.rect(13, 14 + dy, 2, 2, ring);
    p.px(13, 14 + dy, darker(ring, 1.25));
    p.rect(11, 10 + dy, 5, 1, G.leather);
    for (const x of [12, 14]) p.px(x, 10 + dy, G.silver);
    if (look.body >= 2) {
      p.rect(15, 9 + dy, 2, 2, G.leather);
      p.px(16, 10 + dy, ring);
      p.rect(10, 11 + dy, 2, 1, G.leather);
    }
    if (look.body >= 3) {
      // заклёпки цвета редкости по ремням портупеи
      for (const [x, y] of [[12, 13], [14, 17], [15, 12], [12, 17], [11, 15], [16, 15]]) p.px(x, y + dy, ring);
    }
    if (look.body >= 6) {
      // у легендарной и божественной — сияющий камень в кольце
      p.px(13, 14 + dy, '#fff2c0');
      p.px(14, 15 + dy, look.body >= 7 ? '#ff6b6b' : '#ffe08a');
    }
  }
  if (jock || gachi) {
    // (рельеф нарисован выше)
  } else if (dl) {
    const suit = look.body >= 1, gl = darkGloss(look.body);
    for (let y = 11; y < 20; y++) {
      const lean = y < 14 ? 1 : 0;
      for (let x = 10 + lean; x < 16 + lean; x++) {
        const edge = x === 10 + lean, lit = x === 15 + lean;
        p.px(x, y + dy, suit ? (edge ? D.suitD : lit ? D.suitL : (x + y) % 2 ? D.suit : D.suitD)
          : edge ? D.robeD : lit ? D.robeL : D.robe);
      }
    }
    if (!suit) {
      // джедай: кожаный нагрудник запахом поверх туники, у ворота — светлая нижняя рубаха
      p.line(15, 11 + dy, 12, 19 + dy, D.leather);
      p.line(16, 12 + dy, 13, 19 + dy, D.leather);
      p.px(14, 11 + dy, '#8a6a52');
    } else {
      // костюм: стёганая ткань; с 2 редкости — пульт на груди с огоньками, с 3 — наплечники и воротник,
      // с 4 — серебряные полосы на груди
      if (look.body >= 2) {
        p.rect(13, 14 + dy, 3, 2, D.suitD);
        p.px(13, 14 + dy, D.red);
        p.px(14, 14 + dy, SABER[look.body]);
        p.px(15, 14 + dy, D.blue);
        p.px(13, 15 + dy, SABER[look.body]);
        p.px(14, 15 + dy, D.green);
        p.px(15, 15 + dy, D.silverD);
      }
      if (look.body >= 4) for (const x of [12, 14]) p.rect(x, 11 + dy, 1, 2, D.silverD);
      if (look.body >= 3) {
        p.rect(11, 10 + dy, 4, 1, D.suitL);
        p.rect(14, 10 + dy, 4, 1, gl);
        p.rect(14, 11 + dy, 4, 2, D.suitL);
        p.rect(17, 11 + dy, 1, 2, D.suitD);
        p.px(15, 11 + dy, gl);
      }
    }
  } else if (samurai) {
    // чёрный верх: запах ворота с полоской кожи у шеи, кромка ворота наискось
    for (let y = 11; y < 20; y++) {
      const lean = y < 14 ? 1 : 0;
      for (let x = 10 + lean; x < 16 + lean; x++) p.px(x, y + dy, x === 10 + lean ? SM.giD : x === 15 + lean ? SM.giL : SM.gi);
    }
    p.px(14, 11 + dy, skin);
    p.px(15, 11 + dy, skin);
    p.px(14, 12 + dy, skinD);
    p.line(16, 11 + dy, 13, 17 + dy, SM.giL);
  } else {
    p.rect(13, 14 + dy, 2, 1, skinD);
    p.px(13, 17 + dy, skinD);
  }
  if (samurai && look.body >= 1) {
    // до — стальная кираса цвета редкости: сверху цельная грудная пластина с каймой и бликом (со 2 редкости —
    // выпуклая), ниже — ламели по два ряда (светлый верх, тело) с двумя красными шнурами; дальний край темнее, ближний —
    // светлее. С 3 — наплечник дальнего плеча за спиной, с 4 — нодова на горле и заклёпки на груди
    const [m, mD, mL] = samuraiPlate(look.body), lace = samuraiLace(look.body), trim = samuraiTrim(look.body);
    for (let y = 11; y < 20; y++) {
      const x0 = y < 14 ? 10 : 9, x1 = (y < 14 ? 17 : 16) + (look.body >= 2 && y >= 12 && y <= 13 ? 1 : 0);
      for (let x = x0; x <= x1; x++) {
        let c;
        if (y === 11) c = x === x0 ? mD : trim;
        else if (y <= 13) c = x === x0 ? mD : x >= x1 - 1 ? mL : y === 13 ? darker(m, 0.85) : m;
        else if ((y - 14) % 2 === 0) c = x === x0 ? mD : x === x1 ? m : mL;
        else c = x === x0 || x === x1 ? mD : m;
        p.px(x, y + dy, c);
      }
      if (y >= 14 && (y - 14) % 2 === 1) for (const x of [x0 + 2, x1 - 2]) p.px(x, y + dy, lace);
    }
    p.px(16, 12 + dy, darker(mL, 1.2));
    p.rect(11, 10 + dy, 5, 1, mD);
    if (look.body >= 3) for (let y = 10; y <= 17; y++) {
      p.rect(7, y + dy, 2, 1, y === 17 ? trim : (y - 10) % 2 ? m : mL);
      p.px(6, y + dy, y === 17 ? trim : mD);
      if ((y - 10) % 2 && y < 17) p.px(8, y + dy, lace);
    }
    if (look.body >= 4) {
      p.rect(12, 10 + dy, 4, 1, m);
      p.px(15, 10 + dy, mL);
      p.px(12, 12 + dy, trim);
      p.px(15, 12 + dy, trim);
    }
  }
  // у черепахи спереди — пластрон: светлые щитки с тёмными швами. С доспехом от 3 редкости — нагрудник на весь
  // торс: выпуклая грудь, воротник у шеи, щитки как у пластрона, кант сверху и снизу (у красного — золотой)
  if (turtle && look.body < 3) {
    const [c, cD, cL] = [T.plastron, T.plastronD, darker(T.plastron, 1.12)];
    for (let y = 11; y < 20; y++) {
      const lean = y < 14 ? 1 : 0, seam = y === 13 || y === 16 || y === 18;
      for (let x = 13 + lean; x < 16 + lean; x++) p.px(x, y + dy, seam || x === 13 + lean ? cD : x === 15 + lean ? cL : c);
    }
  } else if (turtle) {
    const trim = look.body >= 6 ? '#e8c35a' : look.body >= 5 ? '#d8b46a' : bodyL;
    for (let y = 11; y < 20; y++) {
      const x0 = y < 14 ? 11 : 10, x1 = x0 + 5 + (y >= 12 && y <= 15 ? 1 : 0);
      for (let x = x0; x <= x1; x++) {
        const front = x >= x0 + 3, band = look.body === 4 && y % 2 === 0;
        const seam = front && (y === 14 || y === 17) || x === x0 + 3 && y > 11 && y < 19;
        p.px(x, y + dy, y === 11 || y === 19 ? trim : seam ? bodyD : x === x0 ? bodyD : x === x1 || band ? bodyL : bodyM);
      }
    }
    // воротник и блик на груди
    p.rect(12, 10 + dy, 4, 1, bodyD);
    p.px(15, 12 + dy, darker(bodyL, 1.2));
    p.px(16, 13 + dy, bodyL);
    if (look.body >= 6) p.px(15, 16 + dy, '#fff2c0');
  }
  // броня по редкости: кожаная перевязь, + наплечник, бронзовая кираса, сегментата, золотая кираса с плащом
  const tier = look.body, leather = '#6b4a33', leatherL = '#8a6246', rivet = '#d8b46a';
  const torsoX = (y) => (y < 14 ? 11 : 10);
  if (!samurai && !dl && !gachi && (tier === 1 || tier === 2)) {
    p.line(11, 11 + dy, 15, 19 + dy, leather);
    p.line(15, 11 + dy, 11, 19 + dy, leather);
    p.px(12, 12 + dy, leatherL);
    p.px(13, 15 + dy, rivet);
  }
  if (dl || gachi) {
    // доспех тёмного лорда и кожаного качка нарисован вместе с торсом
  } else if (samurai) {
    // соде рисуется поверх руки (sodeSprite, draw.js)
  } else if (tier === 2 || tier === 4 || (turtle || jock) && tier >= 3) {
    // наплечник на ближнем плече — сегменты
    p.rect(14, 9 + dy, 3, 1, bodyL);
    p.rect(14, 10 + dy, 4, 1, bodyM);
    p.rect(15, 11 + dy, 3, 1, bodyD);
  }
  if (jock && tier >= 3) {
    // качку вместо кирасы — металлическая перевязь через грудь с бляхой: тело видно, редкость — по цвету
    for (let i = 0; i <= 8; i++) {
      const x = Math.round(16 - i * 5 / 8), y = 11 + i;
      p.px(x, y + dy, i % 2 ? bodyM : bodyL);
      p.px(x - 1, y + dy, bodyD);
    }
    p.rect(13, 14 + dy, 2, 2, look.body >= 6 ? '#e8c35a' : bodyL);
    p.px(14, 15 + dy, bodyD);
    if (look.body >= 6) p.px(13, 14 + dy, '#fff2c0');
  }
  if (!turtle && !jock && !samurai && !dl && !gachi && (tier === 3 || tier >= 6)) {
    // мускульная кираса
    for (let y = 11; y < 20; y++) {
      const x0 = torsoX(y) + 1;
      for (let x = x0; x < x0 + 5; x++) p.px(x, y + dy, x === x0 ? bodyD : x === x0 + 4 ? bodyL : bodyM);
    }
    p.rect(12, 11 + dy, 4, 1, bodyD);
    p.rect(13, 14 + dy, 3, 1, bodyD);
    p.px(14, 13 + dy, bodyL);
    p.px(14, 16 + dy, bodyD);
    p.px(14, 18 + dy, bodyD);
    p.px(12, 17 + dy, bodyL);
  }
  if (!turtle && !jock && !samurai && !dl && !gachi && tier === 4) {
    // лорика сегментата — полосы
    for (let y = 11; y < 20; y++) {
      const x0 = torsoX(y) + 1;
      const band = (y - 11) % 2 === 0;
      for (let x = x0; x < x0 + 5; x++) p.px(x, y + dy, band ? (x === x0 ? bodyM : bodyL) : (x === x0 ? bodyD : bodyM));
    }
    for (let y = 12; y < 20; y += 2) p.px(15, y + dy, rivet);
  }
  if (!turtle && !samurai && !dl && !gachi && tier >= 6) {
    p.rect(8, 11 + dy, 2, 12, '#8e2c28');
    p.rect(8, 11 + dy, 1, 12, '#6e1f1c');
    if (!jock) p.px(13, 15 + dy, '#fff2c0');
  }
  // панцирь за спиной — поверх доспеха; взяла щит (он и есть панцирь) — на спине его нет
  if (turtle && look.shield === 'none') {
    const shellAt = (x, y) => ((x + 0.5 - 8.4) / 2.7) ** 2 + ((y + 0.5 - 16) / 6.3) ** 2 <= 1;
    for (let y = 9; y < 23; y++) for (let x = 5; x < 13; x++) {
      if (!shellAt(x, y)) continue;
      const rim = !shellAt(x + 1, y), edge = !shellAt(x - 1, y) || !shellAt(x, y - 1) || !shellAt(x, y + 1);
      p.px(x, y + dy, rim ? T.rim : edge ? T.shellD : y === 13 || y === 17 || x === 8 && y > 13 && y < 17 ? T.shellD
        : x + y < 20 ? T.shellL : T.shell);
    }
    // ремень через грудь держит панцирь (поверх нагрудника не нужен)
    if (look.body < 3) p.line(15, 11 + dy, 12, 19 + dy, T.leather);
  }
  // шлем с гребнем, отброшенным назад
  const H = 4 + dy;
  p.rect(12, 10 + dy, 3, 1, skinD);
  if (turtle) {
    // голова черепахи: круглая, без волос, с коротким носом и чертой рта
    p.rect(12, H, 3, 1, skinL);
    p.rect(11, H + 1, 5, 5, skin);
    p.rect(11, H + 1, 1, 5, skinD);
    p.rect(16, H + 3, 1, 2, skin);
    p.rect(14, H + 4, 3, 1, skinD);
    p.rect(12, H + 5, 3, 1, skinD);
    if (look.helmet !== 'bare') {
      // шлем — только шапка над повязкой и защита затылка: маску видно всегда
      for (let y = 0; y < 2; y++) for (let x = 11; x < 16; x++) {
        if (y === 0 && (x === 11 || x === 15)) continue;
        p.px(x, H + y, x === 11 ? metalD : y === 0 || x === 12 ? metalL : metal);
      }
      // обод шлема отделяет его от повязки (у красного шлема — золотой, иначе красное сливается)
      p.rect(10, H + 1, 7, 1, look.head >= 6 ? '#e8c35a' : metalD);
      p.rect(11, H + 2, 1, 3, metalD);
      if (look.helmet === 'secutor') {
        p.rect(12, H - 1, 3, 1, metal);
        p.px(13, H - 2, color);
      } else if (look.helmet === 'murmillo' || look.helmet === 'thraex') {
        const tall = look.helmet === 'murmillo' ? 3 : 2;
        for (let i = 0; i < 6; i++) p.rect(14 - i, H - tall + Math.floor(i / 2), 1, tall, i < 2 ? colorL : i < 4 ? color : colorD);
        p.px(8, H + 1, colorD);
        if (look.helmet === 'thraex') p.line(14, H - 1, 16, H - 2, metal);
      } else if (look.helmet === 'hoplo') {
        p.line(12, H, 10, H - 4, color);
        p.line(14, H, 15, H - 4, colorL);
      }
    }
    // красная повязка на глазах — поверх всего, с узлом на затылке и двумя хвостами, что вьются на ходу
    if (look.helmet === 'bare') p.rect(13, H + 1, 3, 1, T.maskL);
    p.rect(11, H + 2, 5, 1, T.mask);
    p.rect(11, H + 3, 5, 1, T.maskD);
    p.px(16, H + 2, T.mask);
    p.rect(14, H + 2, 2, 1, T.eye);
    p.px(10, H + 2, T.mask);
    p.px(10, H + 3, T.maskD);
    const TAILS = {
      walk1: [[[9, 2], [8, 2], [7, 2], [6, 3], [5, 3]], [[9, 3], [8, 3], [7, 4], [6, 4]]],
      walk2: [[[9, 2], [8, 3], [7, 3], [6, 2], [5, 2]], [[9, 3], [8, 4], [7, 4], [6, 5]]],
      sit: [[[10, 4], [9, 5], [9, 6], [9, 7]], [[10, 5], [10, 6]]],
      kneel: [[[9, 3], [9, 4], [8, 5], [8, 6]], [[10, 4], [10, 5], [9, 6]]],
    };
    const [one, two] = TAILS[pose] || [[[9, 2], [8, 3], [7, 3], [6, 4]], [[9, 3], [8, 4], [7, 5]]];
    for (const [x, y] of one) p.px(x, H + y, T.mask);
    for (const [x, y] of two) p.px(x, H + y, T.maskD);
  } else if (gachi) {
    p.rect(10, 9 + dy, 2, 3, G.coat);
    p.px(10, 9 + dy, look.body ? gachiTone(look.body) : G.coatL);
    // длинные белые волосы до плеч: пробор сверху, пряди за спиной и у лица; лицо, бровь, глаз
    p.rect(11, H + 1, 5, 5, skin);
    p.rect(11, H + 1, 1, 5, skinD);
    p.px(15, H + 2, darker(skin, 0.7));
    p.px(15, H + 3, G.eye);
    p.px(16, H + 3, skin);
    p.px(14, H + 5, skinD);
    p.rect(11, H - 1, 4, 1, G.hairL);
    p.rect(10, H, 6, 1, G.hair);
    p.px(15, H, G.hairD);
    p.rect(9, H + 1, 4, 1, G.hair);
    p.px(14, H + 1, G.hair);
    p.rect(9, H + 2, 3, 4, G.hair);
    p.rect(8, H + 4, 3, 5, G.hair);
    p.px(8, H + 4, G.hairD);
    for (const y of [H + 6, H + 8]) p.px(10, y, G.hairD);
    p.px(9, H + 9, G.hair);
    p.px(12, H + 2, G.hairD);
    p.px(12, H + 3, G.hair);
    if (look.helmet !== 'bare') {
      // кожаная фуражка цвета редкости с чёрным козырьком и кокардой; волосы из-под неё — по-прежнему
      const cap = mix(METALS[look.head], G.leather, 0.35), capL = darker(cap, 1.3), capD = darker(cap, 0.7);
      p.rect(10, H - 2, 6, 1, capL);
      p.rect(10, H - 1, 7, 2, cap);
      p.px(10, H, capD);
      p.rect(10, H + 1, 7, 1, capD);
      p.rect(15, H + 2, 3, 1, G.leather);
      p.px(17, H + 2, G.leatherL);
      p.px(14, H - 1, look.head >= 6 ? '#e8c35a' : G.silver);
      // с 3 — заклёпки по околышу, с 4 — шипы на тулье, у легендарной и божественной — цепочка под козырьком
      const tone = gachiTone(look.head);
      if (look.head >= 3) for (const x of [11, 13, 15]) p.px(x, H + 1, tone);
      if (look.head >= 4) for (const x of [11, 13, 15]) p.px(x, H - 3, tone);
      if (look.head >= 6) for (const x of [14, 16]) p.px(x, H + 3, tone);
    }
    // дальний перьевой наплечник — того же размера, что ближний; рисуется после волос — они уходят за него
    for (const [y, a, b] of [[8, 7, 7], [8, 9, 9], [9, 6, 11], [10, 6, 11], [11, 7, 10]]) p.rect(a, y + dy, b - a + 1, 1, G.feather);
    for (const [x, y] of [[7, 8], [9, 8], [6, 9], [8, 10]]) p.px(x, y + dy, look.body >= 2 && y < 9 ? gachiTone(look.body) : G.featherL);
    if (look.body >= 4) p.rect(7, 12 + dy, 4, 1, gachiTone(look.body));
  } else if (dl) {
    if (look.helmet === 'bare') {
      // джедай: каштановые волосы до плеч волной, светлое лицо
      p.rect(11, H + 1, 5, 5, skin);
      p.rect(11, H + 1, 1, 5, skinD);
      p.px(15, H + 3, '#3a2a20');
      p.px(16, H + 3, skin);
      p.px(14, H + 5, skinD);
      p.rect(11, H, 5, 1, look.hair);
      p.rect(10, H + 1, 5, 1, look.hair);
      p.px(15, H + 1, D.hairL);
      p.rect(10, H + 2, 3, 3, look.hair);
      p.px(10, H + 5, look.hair);
      p.px(11, H + 5, D.hairL);
      p.px(12, H, D.hairL);
      p.px(13, H + 1, D.hairL);
    } else {
      // шлем: чёрный купол с бликом цвета редкости, расширяется к плечам; маска с линзами и решёткой у рта
      const gl = darkGloss(look.head);
      p.rect(12, H - 1, 3, 1, D.suit);
      p.rect(11, H, 5, 6, D.suit);
      p.rect(10, H + 1, 1, 5, D.suitD);
      p.rect(9, H + 4, 2, 3, D.suitD);
      p.px(12, H - 1, gl);
      p.px(12, H, gl);
      p.px(13, H, D.suitL);
      p.px(11, H + 1, D.suitL);
      p.rect(16, H + 2, 1, 4, D.suit);
      p.rect(14, H + 2, 3, 1, D.lens);
      p.px(16, H + 2, '#4a4a58');
      p.px(14, H + 3, D.suitL);
      p.rect(15, H + 4, 2, 1, D.silverD);
      p.px(15, H + 5, D.silverD);
      p.px(16, H + 5, D.silver);
    }
  } else if (samurai) {
    // лицо открыто: глаз, нос; причёска — высокий хвост на затылке (торчит назад и падает вниз), чёлка на лбу,
    // длинная прядь у лица ниже подбородка, сзади волосы до плеч
    p.rect(11, H + 1, 5, 5, skin);
    p.rect(11, H + 1, 1, 5, skinD);
    p.px(15, H + 3, SM.eye);
    p.px(16, H + 3, skin);
    p.px(14, H + 5, skinD);
    p.rect(12, H - 1, 3, 1, SM.hair);
    p.rect(11, H, 5, 1, SM.hair);
    p.px(13, H - 1, SM.hairL);
    p.rect(13, H + 1, 3, 1, SM.hair);
    p.px(15, H + 2, SM.hair);
    p.px(16, H + 1, SM.hair);
    p.rect(10, H + 1, 2, 6, SM.hair);
    p.px(12, H + 2, SM.hair);
    p.rect(12, H + 3, 1, 4, SM.hair);
    p.px(10, H + 7, SM.hair);
    p.px(11, H + 2, SM.hairL);
    // хвост — только без шлема: небольшой узел на затылке и короткий хвост вплотную к спине
    if (look.helmet === 'bare') {
      p.px(10, H, SM.hairL);
      for (const [x, y] of [[9, -1], [9, 0], [8, 0], [8, 1], [8, 2], [9, 3]]) p.px(x, H + y, SM.hair);
    }
    if (look.helmet !== 'bare') {
      // каса — широкая конусная шляпа цвета редкости, поля с золотой каймой (у золотой — тёмной), полосы плетения,
      // тень на лице
      const [m, mD, mL] = samuraiPlate(look.head), trim = samuraiTrim(look.head);
      p.px(13, H - 2, mL);
      p.rect(12, H - 1, 3, 1, mL);
      p.px(14, H - 1, m);
      p.rect(10, H, 7, 1, m);
      p.rect(10, H, 2, 1, mL);
      p.px(16, H, mD);
      p.rect(8, H + 1, 11, 1, m);
      p.rect(8, H + 1, 3, 1, mL);
      for (const x of [11, 14, 17]) p.px(x, H + 1, mD);
      p.rect(7, H + 2, 13, 1, trim);
      p.rect(11, H + 3, 5, 1, darker(m, 0.45));
      p.px(15, H + 3, SM.eye);
      if (look.head >= 2) {
        // мэмпо — маска на лицо тёмного тона редкости, глаза горят красным
        p.rect(12, H + 3, 5, 3, mD);
        p.px(16, H + 4, m);
        p.px(13, H + 5, darker(mD, 0.7));
        p.px(15, H + 5, darker(mD, 0.7));
        p.px(15, H + 3, SM.glow);
        p.px(14, H + 3, darker(SM.glow, 0.7));
      }
      if (look.head >= 3) {
        // золотые рога-кувагата над шляпой, загнуты наружу (у золотой шляпы — тёмное золото)
        const horn = look.head === 6 ? SM.goldD : SM.gold;
        for (const [x, y] of [[12, -2], [11, -3], [11, -4], [15, -2], [16, -3], [16, -4]]) p.px(x, H + y, horn);
      }
      if (look.head >= 4) {
        // сикоро — пластины на затылке и шее под шляпой
        for (let y = 3; y <= 7; y++) p.rect(8, H + y, 3, 1, (y - 3) % 3 === 0 ? mL : (y - 3) % 3 === 1 ? m : mD);
        p.rect(8, H + 8, 3, 1, trim);
      }
      if (look.head >= 6) p.rect(10, H + 1, 7, 1, trim);
    }
  } else if (jock) {
    // лысая голова: гладкая макушка с бликом, ухо, бровь, голубой глаз, нос и щетина по челюсти
    p.rect(12, H, 3, 1, skin);
    p.rect(11, H + 1, 5, 5, skin);
    p.rect(11, H + 2, 1, 3, skinD);
    p.px(11, H + 1, skinD);
    p.rect(13, H, 2, 1, skinL);
    p.px(13, H, J.shine);
    p.px(14, H + 1, J.shine);
    p.px(12, H + 1, skinL);
    p.px(12, H + 3, skinD);
    p.px(15, H + 2, skinD);
    p.px(15, H + 3, J.eye);
    p.px(16, H + 3, skin);
    p.px(16, H + 4, skinD);
    // щетина — редкая, через пиксель по челюсти и над губой
    p.px(12, H + 5, J.stubble);
    p.px(13, H + 5, J.stubbleL);
    p.px(14, H + 5, J.stubble);
    p.px(15, H + 5, J.stubbleL);
    p.px(13, H + 4, J.stubbleL);
    p.px(15, H + 4, J.stubble);
    if (look.helmet !== 'bare') {
      // шлем — металлический обруч по лбу и щиток на затылке; макушку с бликом видно всегда
      const band = look.head >= 6 ? '#e8c35a' : metal;
      p.rect(11, H + 2, 5, 1, band);
      p.px(16, H + 2, look.head >= 6 ? '#b8954a' : metalD);
      p.px(12, H + 2, metalL);
      p.rect(10, H + 2, 1, 3, metalD);
      p.px(11, H + 3, metal);
      if (look.head >= 6) p.px(14, H + 2, '#d8202e');
      if (look.helmet === 'murmillo' || look.helmet === 'thraex') {
        p.rect(9, H + 1, 1, 3, colorL);
        p.rect(8, H + 2, 1, 3, color);
        p.px(7, H + 3, colorD);
      } else if (look.helmet === 'hoplo') {
        p.line(10, H + 2, 9, H - 1, color);
      }
    }
  } else if (look.helmet === 'bare') {
    p.rect(11, H + 1, 5, 5, skin);
    p.rect(11, H + 1, 1, 5, skinD);
    p.rect(11, H, 5, 2, look.hair);
    p.rect(11, H + 2, 2, 3, look.hair);
    p.px(15, H + 3, '#3a2a20');
    p.rect(11, H + 2, 5, 1, color);
    p.px(10, H + 3, color);
  } else {
    for (let y = 0; y < 6; y++) for (let x = 11; x < 16; x++) {
      if (y === 0 && (x === 11 || x === 15)) continue;
      p.px(x, H + y, x === 11 ? metalD : y === 0 || (x === 12 && y < 3) ? metalL : metal);
    }
    if (look.helmet === 'secutor') {
      p.px(15, H + 2, '#1e1915');
      p.rect(12, H - 1, 3, 1, metal);
      p.px(13, H - 2, color);
    } else {
      p.rect(14, H + 2, 2, 2, '#1e1915');
      p.px(15, H + 2, darker(metal, 0.5));
      p.rect(10, H + 5, 7, 1, metalD);
    }
    if (look.helmet === 'murmillo' || look.helmet === 'thraex') {
      const tall = look.helmet === 'murmillo' ? 3 : 2;
      for (let i = 0; i < 6; i++) p.rect(14 - i, H - tall + Math.floor(i / 2), 1, tall, i < 2 ? colorL : i < 4 ? color : colorD);
      p.px(8, H + 1, colorD);
      if (look.helmet === 'thraex') p.line(14, H - 1, 16, H - 2, metal);
    } else if (look.helmet === 'hoplo') {
      p.line(12, H, 10, H - 4, color);
      p.line(14, H, 15, H - 4, colorL);
    }
  }
  if (look.amulet) {
    // божественный амулет: золотой шнурок и красный камень на груди
    p.px(12, 11 + dy, '#d4af37');
    p.px(14, 11 + dy, '#d4af37');
    p.rect(13, 12 + dy, 1, 2, '#d8202e');
    p.px(13, 12 + dy, '#ff8a8a');
  }
  if (pose === 'sit') {
    // сидя ближняя рука лежит на колене
    p.line(14, 12 + dy, 16, 17 + dy, look.arm || skin, 2);
    p.rect(16, 17 + dy, 2, 2, look.handNear || skinL);
  }
  if (!dead) return p.canvas();
  return p.canvas((c) => {
    const [r, g, b] = rgb(c), l = (r + g + b) / 3;
    return hex([l * 0.55 + r * 0.15, l * 0.5 + g * 0.1, l * 0.5 + b * 0.1]);
  });
}

// павший на арене: лежит на спине, голова слева, лицо вверх; свет сверху. Те же цвета кожи, волос, ткани и
// снаряжения по редкости, что у стоящей фигурки. 24×9 пикселей
function lyingArt(look, dead) {
  const p = new Pix(24, 9);
  const turtle = look.kind === 'turtle', T = TURTLE, jock = look.kind === 'jock', J = JOCK;
  const samurai = look.kind === 'samurai', SM = SAMURAI, dl = look.kind === 'darklord', D = DARK;
  const gachi = look.kind === 'gachi', G = GACHI;
  const skin = look.skin, skinD = darker(skin, 0.8), skinL = darker(skin, 1.08);
  const shade3 = (tier) => [METALS[tier], darker(METALS[tier], 0.68), darker(METALS[tier], 1.3)];
  // ноги: ближняя сверху светлее, дальняя ниже в тени; колени чуть согнуты
  p.rect(16, 4, 5, 2, skin);
  p.rect(16, 4, 5, 1, skinL);
  p.px(18, 3, skinL);
  p.rect(16, 6, 6, 2, skinD);
  if (look.legs) {
    const [m, mD, mL] = shade3(look.legs);
    p.rect(18, 3, 3, 3, m);
    p.rect(18, 3, 3, 1, mL);
    p.rect(18, 6, 3, 1, mD);
  }
  // ступни вверх: сандалии, ботинки или сапоги по редкости
  const boot = look.feet ? BOOTS[Math.min(BOOTS.length - 1, look.feet)] : null;
  p.rect(21, 2, 2, 4, boot || skin);
  p.px(21, 2, boot ? darker(boot, 1.3) : skinL);
  p.rect(22, 6, 2, 2, boot || skinD);
  // набедренная повязка с поясом цвета игрока
  if (jock) {
    // трусы-боксеры с белой резинкой, штанины на бёдрах
    p.rect(13, 3, 4, 5, J.boxers);
    p.rect(13, 7, 4, 1, J.boxersD);
    p.rect(13, 3, 4, 1, J.boxersL);
    p.rect(12, 3, 1, 5, J.band);
    p.px(12, 5, look.color);
  } else if (gachi) {
    p.rect(13, 3, 3, 5, G.leather);
    p.rect(12, 3, 1, 5, G.leatherD);
  } else if (dl) {
    p.rect(13, 3, 3, 5, look.body ? D.suit : D.robe);
    p.rect(12, 3, 1, 5, look.body ? D.silverD : D.belt);
  } else if (samurai) {
    // хакама и пояс
    p.rect(13, 3, 3, 5, SM.hakama);
    p.rect(13, 7, 3, 1, SM.hakamaD);
    p.rect(12, 3, 1, 5, look.body ? SM.lace : SM.sash);
  } else {
    p.rect(13, 3, 3, 5, CLOTH);
    p.rect(13, 7, 3, 1, CLOTH_D);
    p.rect(12, 3, 1, 5, BELT);
    p.rect(13, 4, 3, 1, look.color);
  }
  // торс: грудь вверх; доспех по редкости
  for (let x = 6; x < 12; x++) for (let y = 3; y < 8; y++) p.px(x, y, y === 3 ? skinL : y === 7 ? skinD : skin);
  if (turtle) {
    // лежит на панцире: его край снизу, на груди пластрон
    p.rect(5, 8, 9, 1, T.shellD);
    p.rect(6, 7, 7, 1, T.shell);
    p.rect(6, 3, 6, 2, T.plastron);
    p.px(8, 3, T.plastronD);
    p.px(10, 4, T.plastronD);
  }
  if (jock) {
    // кубики пресса и грудь; доспех — перевязь через грудь
    for (const x of [8, 10]) p.px(x, 4, skinD);
    p.rect(8, 3, 4, 1, darker(skin, 1.16));
    p.px(6, 4, skinD);
    p.px(7, 4, skinD);
    if (look.body >= 3) {
      const [m, mD, mL] = shade3(look.body);
      for (let x = 6; x < 12; x++) p.px(x, 3 + Math.floor((x - 6) / 2), x % 2 ? m : mL);
      p.px(9, 5, mD);
    } else if (look.body) p.line(6, 3, 11, 6, '#6b4a33');
  } else if (dl || gachi) {
    // костюм — ниже, перекраской
  } else if (samurai && look.body) {
    // до — пластины цвета редкости с золотой каймой и тёмно-синей шнуровкой
    const [m, , mL] = samuraiPlate(look.body);
    p.rect(6, 3, 6, 3, ARMOR_BASE.b);
    p.rect(6, 3, 6, 1, mL);
    for (const x of [8, 10]) p.rect(x, 4, 1, 2, m);
  } else if (look.body) {
    const [m, mD, mL] = shade3(look.body);
    p.rect(6, 3, 6, 3, m);
    p.rect(6, 3, 6, 1, mL);
    p.rect(6, 5, 6, 1, mD);
  }
  // рука вдоль тела, наруч на ней
  p.rect(7, 6, 6, 1, skinD);
  p.rect(7, 6, 3, 1, GUARD);
  p.px(13, 6, skin);
  // шея и голова: затылок на подушке, лицо вверх
  p.rect(5, 4, 1, 3, skinD);
  if (look.helmet === 'bare') {
    p.ellipse(2.5, 5, 2.4, 2.6, skin, skinD, skinL);
    if (!turtle && !jock && !gachi) p.rect(0, 5, 2, 3, look.hair);
    p.px(3, 2, skin);
    p.px(2, 4, jock ? J.eye : '#3a2a20');
    if (jock) {
      // лысина блестит, по челюсти — щетина
      p.px(0, 4, J.shine);
      p.px(1, 3, skinL);
      p.px(4, 3, J.stubble);
      p.px(4, 4, J.stubble);
      p.px(3, 3, J.stubble);
    }
  } else {
    const [m, mD, mL] = shade3(look.head);
    p.ellipse(2.5, 5, 2.6, 2.8, m, mD, mL);
    p.px(3, 3, '#2a2420');
    p.px(4, 4, '#2a2420');
    p.rect(0, 3, 1, 3, look.color);
  }
  if (dl) {
    // перекраска: ноги — в штанах и сапогах, торс и рука — в тунике или костюме; плащ под телом, пульт на груди
    for (let y = 0; y < 9; y++) for (let x = 6; x < 24; x++) {
      const c = p.get(x, y);
      if (c !== skin && c !== skinL && c !== skinD) continue;
      const base = x >= 21 ? D.boot : x >= 16 ? (look.legs ? D.suit : D.pants) : look.body ? D.suit : D.robe;
      p.px(x, y, c === skinD ? darker(base, 0.7) : c === skinL ? darker(base, 1.25) : base);
    }
    if (look.body >= 3) p.rect(4, 8, 14, 1, D.cape);
    if (look.body >= 2) {
      p.px(8, 4, SABER[look.body]);
      p.px(9, 4, D.red);
      p.px(10, 4, D.green);
    }
    if (look.helmet !== 'bare') {
      p.ellipse(2.5, 5, 2.6, 2.8, D.suit, D.suitD, darkGloss(look.head));
      p.px(3, 3, D.lens);
      p.px(4, 4, D.silver);
      p.px(3, 4, D.silverD);
    }
  }
  if (gachi) {
    // ноги в красных штанах в чёрную полосу, сапоги чёрные, под телом плащ, на груди портупея, волосы на песке
    for (let y = 0; y < 9; y++) for (let x = 13; x < 24; x++) {
      const c = p.get(x, y);
      if (c === skin || c === skinL || c === skinD) p.px(x, y, x >= 21 ? G.leather : y % 2 ? G.pants : G.leather);
    }
    p.rect(3, 8, 16, 1, G.coat);
    p.px(5, 8, G.coatL);
    p.line(6, 3, 11, 7, G.leather);
    p.line(11, 3, 6, 7, G.leather);
    p.px(8, 5, look.body ? gachiTone(look.body) : G.silver);
    p.rect(0, 1, 3, 2, G.hair);
    p.rect(0, 6, 2, 3, G.hair);
    p.px(0, 4, G.hair);
    p.px(1, 8, G.hairD);
  }
  if (samurai) {
    // ноги в хакама, без доспеха — чёрный верх; шляпа слетела и лежит у головы
    for (let y = 0; y < 9; y++) for (let x = 6; x < 24; x++) {
      const c = p.get(x, y);
      if (c !== skin && c !== skinL && c !== skinD) continue;
      p.px(x, y, x >= 21 ? SM.sole : x >= 16 ? (c === skinD ? SM.hakamaD : SM.hakama) : look.body ? c : SM.gi);
    }
    if (look.helmet !== 'bare') {
      const [m, mD, mL] = samuraiPlate(look.head);
      p.ellipse(2.5, 5, 2.4, 2.6, look.skin, skinD, skinL);
      p.rect(0, 5, 2, 3, look.hair);
      p.rect(0, 0, 6, 1, samuraiTrim(look.head));
      p.rect(1, 0, 4, 1, m);
      p.px(2, 0, mL);
      p.px(5, 0, mD);
    }
  }
  if (turtle) {
    // повязка через глаза — и на шлеме видна; хвосты лежат на песке
    for (let y = 2; y < 9; y++) for (const x of [2, 3]) if (p.get(x, y)) p.px(x, y, x === 2 ? T.mask : T.maskD);
    p.px(3, 3, T.eye);
    p.px(1, 8, T.mask);
    p.px(0, 8, T.maskD);
  }
  if (!dead) return p.canvas();
  return p.canvas((c) => {
    const [r, g, b] = rgb(c), l = (r + g + b) / 3;
    return hex([l * 0.55 + r * 0.15, l * 0.5 + g * 0.1, l * 0.5 + b * 0.1]);
  });
}

// соде самурая — большой наплечник поверх руки: ламели по два ряда (светлый верх, тело) с красным шнуром, тёмный
// задний край, внизу кайма; у легендарного и божественного верхняя ламель — кайма; с 4 редкости — ещё ламель
export function sodeSprite(tier) {
  return remember('sode10:' + tier, () => {
    const [m, mD, mL] = samuraiPlate(tier), trim = samuraiTrim(tier), rows = tier >= 4 ? 4 : 3;
    const p = new Pix(6, rows * 2 + 1);
    for (let i = 0; i < rows; i++) {
      p.rect(1, i * 2, 5, 1, i === 0 && tier >= 6 ? trim : mL);
      p.rect(1, i * 2 + 1, 5, 1, m);
      p.px(5, i * 2 + 1, mD);
      p.px(3, i * 2 + 1, samuraiLace(tier));
      p.rect(0, i * 2, 1, 2, mD);
    }
    p.rect(0, rows * 2, 6, 1, trim);
    return p.canvas();
  });
}

// поверх руки на ближнем плече (как наплечник самурая): чёрный перьевой наплечник — перья торчат вверх и назад — и ремень
// портупеи наискось к кольцу на груди; кольцо — цвета редкости доспеха
export function strapSprite(tier) {
  return remember('strap6:' + tier, () => {
    const p = new Pix(11, 11);
    const ring = tier ? gachiTone(tier) : GACHI.silver;
    // ремень от плеча наискось к кольцу на груди; с 3 редкости — с заклёпками
    p.line(4, 4, 0, 8, GACHI.leather);
    p.line(5, 4, 1, 8, GACHI.leatherL);
    if (tier >= 3) for (const [x, y] of [[3, 5], [1, 7]]) p.px(x, y, ring);
    p.rect(0, 8, 2, 2, ring);
    p.px(0, 8, darker(ring, 1.25));
    p.px(1, 10, GACHI.leather);
    // наплечник — сплошной веер перьев над плечом (ниже лица): зубчатый верх, светлые грани перьев
    const rows = [[[5, 5], [7, 7]], [[3, 8]], [[3, 8]], [[4, 7]]];
    rows.forEach((spans, y) => spans.forEach(([a, b]) => p.rect(a, y + 1, b - a + 1, 1, GACHI.feather)));
    // со 2 редкости кончики перьев — цвета редкости, с 4 — металлическая пластина под перьями
    for (const [x, y] of [[5, 1], [7, 1], [4, 2], [6, 3]]) p.px(x, y, tier >= 2 && y < 2 ? ring : GACHI.featherL);
    if (tier >= 4) {
      p.rect(3, 5, 6, 1, ring);
      p.px(3, 5, darker(ring, 1.25));
    }
    return p.canvas();
  });
}

export function lyingSprite(look, dead) {
  return remember(['lie6', look.kind, look.color, gearKey(look), look.helmet, look.skin, look.hair, dead].join(':'),
    () => lyingArt(look, dead));
}

// оружие — в пикселях фигурки и в том же стиле: три тона (свет слева, основной, тень справа), без обводки.
// Смотрит клинком вверх; px, py — где его держит правая рука. Металл клинка — цвета редкости, древки и обмотки — свои
const WOODS = ['#5a3e26', '#7a5636', '#94693f'];
const WRAPS = ['#2e241f', '#4a3a30', '#665246'];
const IRONS = ['#4a4e54', '#6c7176', '#9aa0a6'];
const GOLDS = ['#8a6a2a', '#b8954a', '#e2c070'];

// вертикальная полоса в один-два пикселя: древко, рукоять, обмотка (через пиксель светлее)
function pole(p, x, y0, y1, pal, { wide = false, wrap = false } = {}) {
  for (let y = y0; y <= y1; y++) {
    const lit = wrap && y % 2 === 0;
    p.px(x, y, lit ? pal[2] : pal[1]);
    if (wide) p.px(x + 1, y, lit ? pal[1] : pal[0]);
  }
}

// двуручный меч качка: клинок со скруглённой головкой и рельефом, утолщение-гарда у рукояти, ребристая рукоять и
// круглый набалдашник. Цвет клинка — от редкости, как у остального оружия
// одноручный меч качка — та же форма, но короче и тоньше, размером с гладиус
function jockShort(tier) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], l = darker(m, 1.25), d = darker(m, 0.72), dd = darker(m, 0.56);
  const p = new Pix(5, 23);
  // головка — на пиксель шире ствола и выступает вперёд, как у двуручного
  p.px(1, 0, l);
  p.px(2, 0, m);
  p.rect(1, 1, 3, 2, m);
  p.px(1, 1, l);
  p.px(1, 2, l);
  p.px(3, 2, d);
  p.rect(1, 3, 3, 1, dd);
  for (let y = 4; y <= 13; y++) {
    p.px(1, y, l);
    p.px(2, y, d);
  }
  for (const [x, y] of [[1, 7], [2, 10]]) p.px(x, y, dd);
  // у рукояти — шар шире ствола: свет слева сверху, тень справа снизу
  p.rect(1, 14, 3, 1, m);
  p.px(1, 14, l);
  p.rect(0, 15, 5, 2, m);
  p.px(0, 15, l);
  p.px(1, 15, l);
  p.px(4, 15, d);
  p.px(4, 16, dd);
  p.px(3, 16, d);
  p.rect(1, 17, 3, 1, d);
  p.px(3, 17, dd);
  for (let y = 18; y <= 20; y++) {
    p.px(1, y, y % 2 ? WRAPS[1] : WRAPS[2]);
    p.px(2, y, y % 2 ? WRAPS[0] : WRAPS[1]);
  }
  p.rect(1, 21, 2, 1, IRONS[1]);
  p.px(1, 22, IRONS[0]);
  p.px(2, 22, IRONS[0]);
  // хват ниже шара — кулак его не закрывает
  return { canvas: p.canvas(), px: 1.5, py: 19.5, k: 1 };
}

function jockSword(tier) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], l = darker(m, 1.25), d = darker(m, 0.72), dd = darker(m, 0.56);
  const p = new Pix(6, 31);
  p.rect(2, 0, 2, 1, m);
  p.px(2, 0, l);
  p.rect(1, 1, 4, 3, m);
  p.rect(1, 1, 1, 3, l);
  p.px(2, 1, l);
  p.rect(4, 1, 1, 3, d);
  p.px(3, 1, d);
  p.rect(1, 4, 4, 1, dd);
  for (let y = 5; y <= 19; y++) {
    p.px(1, y, l);
    p.px(2, y, m);
    p.px(3, y, d);
  }
  for (const [x, y] of [[2, 8], [2, 9], [2, 14], [3, 15]]) p.px(x, y, x === 3 ? dd : d);
  p.rect(1, 20, 4, 1, m);
  p.rect(0, 21, 6, 2, m);
  p.rect(0, 21, 1, 2, l);
  p.rect(5, 21, 1, 2, dd);
  p.px(1, 20, l);
  p.rect(1, 23, 4, 1, dd);
  for (let y = 24; y <= 28; y++) {
    p.px(2, y, y % 2 ? WRAPS[1] : WRAPS[2]);
    p.px(3, y, y % 2 ? WRAPS[0] : WRAPS[1]);
  }
  p.rect(1, 29, 4, 1, IRONS[1]);
  p.rect(2, 30, 2, 1, IRONS[0]);
  p.px(1, 29, IRONS[2]);
  return { canvas: p.canvas(), px: 2.5, py: 24.5, k: 1 };
}

// световой меч тёмного лорда: белая сердцевина, кромка цвета редкости, сияние того же цвета (glow — при рисовании),
// серебряная рукоять с чёрными рёбрами. Двуручный — длиннее, рукоять на две руки. На песке лежит выключенным — hilt
function saber(tier, long) {
  const c = SABER[Math.min(SABER.length - 1, tier)];
  const blade = long ? 27 : 19, grip = long ? 9 : 6;
  const hilt = (q, top) => {
    q.rect(0, top, 3, 1, DARK.silver);
    q.px(2, top, DARK.silverD);
    for (let i = 1; i < grip; i++) {
      q.px(0, top + i, i % 2 ? DARK.suitD : DARK.silver);
      q.px(1, top + i, i % 2 ? DARK.suit : DARK.silver);
      q.px(2, top + i, i % 2 ? DARK.suitD : DARK.silverD);
    }
    q.rect(0, top + grip, 3, 1, DARK.silverD);
  };
  // клинок — отдельным слоем: сияет только он, рукоять без ореола
  const p = new Pix(3, blade + grip + 1), b = new Pix(3, blade + grip + 1);
  b.px(1, 0, c);
  for (let y = 1; y < blade; y++) {
    b.px(0, y, c);
    b.px(1, y, mix(c, '#ffffff', 0.85));
    b.px(2, y, c);
  }
  hilt(p, blade);
  const h = new Pix(3, grip + 1);
  hilt(h, 0);
  return { canvas: p.canvas(), blade: b.canvas(), px: 1.5, py: blade + 2.5, k: 1, glow: c, hilt: h.canvas() };
}

// тонкий световой клинок вместо рапиры — чтобы колоть: сердцевина в пиксель, короткая серебряная гарда, ребристая
// рукоять. Хват там же, где у рапиры, — выпад тот же
function thinSaber(tier) {
  const c = SABER[Math.min(SABER.length - 1, tier)];
  // рукоять цельная, в два пикселя: серебро с чёрными рёбрами, короткая — набалдашник сразу под кистью
  const hilt = (q, top) => {
    q.rect(1, top, 3, 1, DARK.silver);
    q.px(3, top, DARK.silverD);
    for (let i = 1; i <= 4; i++) {
      q.px(2, top + i, i % 2 ? DARK.silver : DARK.suitD);
      q.px(3, top + i, i % 2 ? DARK.silverD : DARK.suit);
    }
    q.rect(2, top + 5, 2, 1, DARK.silverD);
  };
  const p = new Pix(5, 27), b = new Pix(5, 27);
  b.px(2, 0, c);
  for (let y = 1; y <= 20; y++) b.px(2, y, mix(c, '#ffffff', 0.45));
  hilt(p, 21);
  const h = new Pix(5, 6);
  hilt(h, 0);
  return { canvas: p.canvas(), blade: b.canvas(), px: 2.5, py: 24, k: 1, glow: c, hilt: h.canvas() };
}

// катана и одачи самурая: узкий изогнутый клинок цвета редкости (остриём чуть назад), латунная хабаки, круглая
// цуба, длинная рукоять в чёрной оплётке с ромбами. Одачи — та же катана, но длиннее, с рукоятью на две руки
function katana(tier, long) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], mL = darker(m, 1.25), mD = darker(m, 0.72);
  const blade = long ? 23 : 17, grip = long ? 7 : 5, h = blade + 3 + grip + 1;
  // плавный изгиб по всей длине: от рукояти клинок прямой, к острию всё сильнее уходит назад
  const bx = long ? 4 : 3, curve = long ? 4 : 3, w = bx + 3;
  const p = new Pix(w, h);
  const xAt = (y) => bx - Math.round(curve * ((blade - y) / blade) ** 2);
  p.px(xAt(0), 0, mL);
  for (let y = 1; y < blade; y++) {
    const x = xAt(y);
    p.px(x, y, mL);
    p.px(x + 1, y, mD);
  }
  p.px(bx, blade, GOLDS[2]);
  p.px(bx + 1, blade, GOLDS[1]);
  p.rect(bx - 2, blade + 1, 5, 1, tier >= 6 ? GOLDS[1] : IRONS[0]);
  p.px(bx - 2, blade + 1, tier >= 6 ? GOLDS[2] : IRONS[1]);
  p.rect(bx - 1, blade + 2, 3, 1, IRONS[0]);
  for (let y = blade + 3; y < blade + 3 + grip; y++) {
    p.px(bx, y, y % 2 ? '#1c1a20' : '#d8d2c2');
    p.px(bx + 1, y, y % 2 ? '#d8d2c2' : '#1c1a20');
  }
  p.rect(bx, h - 1, 2, 1, IRONS[1]);
  return { canvas: p.canvas(), px: bx + 0.5, py: blade + 3.5, k: 1 };
}

// яри самурая: длинный прямой клинок с ребром посередине цвета редкости, латунная муфта и чёрная гарда-кольцо,
// чёрное лакированное древко с золотым кольцом посередине, железный подток
function yari(tier) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], mL = darker(m, 1.25), mD = darker(m, 0.72);
  // клинок длинный и узкий — в два пикселя: светлое ребро и тёмная кромка, остриё в пиксель
  const blade = 15, p = new Pix(3, blade + 27);
  p.px(1, 0, mL);
  for (let y = 1; y < blade; y++) {
    p.px(1, y, y < blade - 3 ? mix(mL, '#ffffff', 0.25) : mL);
    p.px(2, y, y === 1 ? m : mD);
  }
  p.rect(0, blade, 3, 1, GOLDS[1]);
  p.px(0, blade, GOLDS[2]);
  p.rect(0, blade + 1, 3, 1, '#1c1a20');
  for (let y = blade + 2; y <= blade + 25; y++) {
    const ring = y - blade - 13;
    p.px(1, y, ring === 0 ? GOLDS[2] : ring === 1 ? GOLDS[1] : y % 3 ? '#1c1a20' : '#34303a');
  }
  p.px(1, blade + 26, IRONS[1]);
  return { canvas: p.canvas(), px: 1.5, py: blade + 10, k: 1 };
}

// штанга кожаного качка вместо молота: стальной гриф торчком, на верхнем конце — стопка блинов поперёк цвета
// редкости, замок. Гриф длинный, держат его низко — в стойке блины над головой, лицо не закрывают
function barbell(tier) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], mL = darker(m, 1.25), mD = darker(m, 0.72), mDD = darker(m, 0.56);
  const p = new Pix(11, 40);
  const plate = (y, w) => {
    const x = Math.round((11 - w) / 2);
    p.rect(x, y, w, 2, m);
    p.rect(x, y, w, 1, mL);
    p.px(x, y + 1, mD);
    p.px(x + w - 1, y, mD);
    p.px(x + w - 1, y + 1, mDD);
  };
  pole(p, 5, 0, 1, IRONS);
  plate(2, 9);
  plate(4, 11);
  plate(6, 11);
  plate(8, 7);
  p.rect(4, 10, 3, 1, IRONS[1]);
  p.px(4, 10, IRONS[2]);
  pole(p, 5, 11, 38, IRONS);
  for (let y = 28; y <= 36; y++) if (y % 2) p.px(5, y, IRONS[0]);
  p.px(5, 39, IRONS[2]);
  return { canvas: p.canvas(), px: 5, py: 31.5, k: 1 };
}

function weaponArt(type, tier, kind = null) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], mL = darker(m, 1.25), mD = darker(m, 0.72), mDD = darker(m, 0.56);
  if (type === 'greatsword' && kind === 'jock') return jockSword(tier);
  if (type === 'sword' && kind === 'jock') return jockShort(tier);
  if ((type === 'sword' || type === 'greatsword') && kind === 'darklord') return saber(tier, type === 'greatsword');
  if (type === 'rapier' && kind === 'darklord') return thinSaber(tier);
  if (type === 'greatsword' && kind === 'samurai') return katana(tier, true);
  if (type === 'spear' && kind === 'samurai') return yari(tier);
  if (type === 'hammer' && kind === 'gachi') return barbell(tier);
  if (type === 'greatsword') {
    // огромный тяжёлый меч, как у Гатса: широкий длинный клинок-плита, грубая гарда, длинная рукоять на две руки
    const p = new Pix(6, 31);
    p.rect(2, 0, 2, 1, m);
    p.px(1, 1, mL);
    p.rect(2, 1, 2, 1, m);
    p.px(4, 1, mD);
    for (let y = 2; y <= 21; y++) {
      p.px(1, y, mL);
      p.px(2, y, m);
      p.px(3, y, y > 3 && y < 19 ? mD : m);
      p.px(4, y, mDD);
    }
    p.rect(0, 22, 6, 1, IRONS[2]);
    p.rect(0, 23, 6, 1, IRONS[0]);
    pole(p, 2, 24, 28, WRAPS, { wide: true, wrap: true });
    p.rect(1, 29, 4, 1, IRONS[1]);
    p.rect(2, 30, 2, 1, IRONS[0]);
    return { canvas: p.canvas(), px: 2.5, py: 24.5, k: 1 };
  }
  if (type === 'rapier') {
    // рапира: тонкий длинный прямой клинок, чашка гарды, прямая крестовина, рукоять с обмоткой и шарик на конце
    const p = new Pix(5, 30);
    p.px(2, 0, mL);
    for (let y = 1; y <= 20; y++) p.px(2, y, y < 14 ? mL : m);
    p.px(3, 20, mD);
    p.rect(0, 21, 5, 1, GOLDS[2]);
    p.rect(1, 22, 3, 1, GOLDS[1]);
    p.px(0, 22, GOLDS[0]);
    p.px(4, 22, GOLDS[0]);
    pole(p, 2, 23, 27, WRAPS, { wrap: true });
    p.rect(1, 28, 3, 1, GOLDS[2]);
    p.px(2, 29, GOLDS[0]);
    return { canvas: p.canvas(), px: 2, py: 25, k: 1 };
  }
  if (type === 'sword') {
    // гладиус средней длины: узкий клинок с острием, латунная гарда, рукоять с перехватом, шарик на конце
    const p = new Pix(4, 23);
    p.px(1, 0, mL);
    for (let y = 1; y <= 16; y++) {
      p.px(1, y, y < 12 ? mL : m);
      p.px(2, y, mD);
    }
    p.rect(0, 17, 4, 1, GOLDS[1]);
    p.px(0, 17, GOLDS[2]);
    pole(p, 1, 18, 20, WOODS, { wide: true, wrap: true });
    p.rect(1, 21, 2, 1, GOLDS[2]);
    p.rect(1, 22, 2, 1, GOLDS[0]);
    return { canvas: p.canvas(), px: 1.5, py: 18.5, k: 1 };
  }
  if (type === 'spear') {
    // копьё: листовидный наконечник, железная втулка, древко с обмоткой посередине
    const p = new Pix(3, 33);
    p.px(1, 0, mL);
    for (let y = 1; y <= 4; y++) {
      p.px(0, y, mL);
      p.px(1, y, m);
      p.px(2, y, mD);
    }
    p.px(1, 5, mD);
    p.px(1, 6, IRONS[2]);
    p.px(1, 7, IRONS[0]);
    pole(p, 1, 8, 31, WOODS);
    pole(p, 1, 16, 20, WRAPS, { wrap: true });
    p.px(1, 32, IRONS[1]);
    return { canvas: p.canvas(), px: 1, py: 18, k: 1 };
  }
  if (type === 'trident') {
    // трезубец: средний зуб длиннее боковых, у всех жала, перекладина, длинное древко
    const p = new Pix(7, 33);
    p.px(3, 0, mL);
    p.rect(2, 1, 3, 1, m);
    p.px(4, 1, mD);
    for (let y = 2; y <= 6; y++) p.px(3, y, y < 4 ? mL : m);
    for (const x of [0, 6]) {
      p.px(x, 2, mL);
      for (let y = 3; y <= 6; y++) p.px(x, y, x ? mD : m);
    }
    p.px(1, 3, mD);
    p.px(5, 3, mD);
    p.rect(1, 7, 5, 1, mD);
    p.px(0, 7, mDD);
    p.px(6, 7, mDD);
    p.px(3, 8, IRONS[2]);
    pole(p, 3, 9, 31, WOODS);
    pole(p, 3, 17, 21, WRAPS, { wrap: true });
    p.px(3, 32, IRONS[1]);
    return { canvas: p.canvas(), px: 3, py: 19, k: 1 };
  }
  if (type === 'hammer') {
    // боевой молот: брусок с широкими бойками на концах, железные полосы на древке, обмотка снизу
    const p = new Pix(9, 29);
    for (const x of [0, 7]) {
      p.rect(x, 0, 2, 5, m);
      p.rect(x, 0, 2, 1, mL);
      p.rect(x, 4, 2, 1, mDD);
      p.px(x + 1, 2, mD);
    }
    p.rect(2, 1, 5, 3, m);
    p.rect(2, 1, 5, 1, mL);
    p.rect(2, 3, 5, 1, mD);
    p.px(4, 2, mDD);
    pole(p, 4, 5, 8, IRONS);
    pole(p, 4, 9, 19, WOODS);
    p.rect(3, 20, 3, 1, IRONS[1]);
    pole(p, 4, 21, 26, WRAPS, { wrap: true });
    p.rect(3, 27, 3, 1, IRONS[1]);
    p.px(4, 28, IRONS[0]);
    return { canvas: p.canvas(), px: 4, py: 21.5, k: 1 };
  }
  if (type === 'axe') {
    // двусторонняя секира: две лопасти веером (у втулки узкие, к краю — высокая дуга), шип сверху, древко с перевязью
    const p = new Pix(13, 30);
    p.px(6, 0, mL);
    for (const side of [-1, 1]) {
      for (let u = 2; u <= 6; u++) {
        const h = Math.round(0.6 + (u - 1) * 0.95), x = 6 + side * u;
        for (let y = 6 - h; y <= 6 + h; y++) {
          const edge = u === 6, top = y < 6 - h + 1;
          p.px(x, y, edge ? mL : top ? m : y > 6 + h - 1 ? mDD : y > 6 ? mD : m);
        }
      }
      // гравировка — тёмная черта посередине лопасти
      p.px(6 + side * 4, 6, mDD);
    }
    p.rect(5, 1, 3, 10, IRONS[1]);
    p.rect(5, 1, 1, 10, IRONS[2]);
    p.rect(7, 1, 1, 10, IRONS[0]);
    pole(p, 6, 11, 27, WOODS);
    for (const y of [15, 18, 21, 24]) p.px(6, y, WRAPS[2]);
    p.rect(5, 12, 3, 1, IRONS[1]);
    p.rect(5, 19, 3, 1, IRONS[1]);
    p.rect(5, 28, 3, 1, IRONS[1]);
    p.px(6, 29, IRONS[0]);
    return { canvas: p.canvas(), px: 6, py: 22, k: 1 };
  }
  if (type === 'claws') return { canvas: new Pix(1, 1).canvas(), px: 0, py: 0, k: 1 };
  return weaponArt('sword', tier);
}

// сеть: витая верёвка в два тона, узлы темнее, край — толстый шнур, по краю свинцовые грузила с бликом
function meshArt(w, h, shape, cell = 4) {
  const p = new Pix(w, h);
  const ropeL = '#eadcb4', rope = '#cdb98a', knot = '#8a7550', edge = '#9c8659', lead = '#4e5257', leadL = '#8a9096';
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && shape(x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const a = (x + y) % cell === 0, b = (x - y + 400) % cell === 0;
    const border = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (border) p.px(x, y, edge);
    else if (a && b) p.px(x, y, knot);
    else if (a || b) p.px(x, y, ((x + y) >> 1) % 2 ? ropeL : rope);
  }
  // грузила по нижнему краю
  for (let x = 1; x < w - 1; x += 4) for (let y = h - 1; y >= 0; y--) {
    if (!inside(x, y)) continue;
    p.rect(x, y - 1, 2, 2, lead);
    p.px(x, y - 1, leadL);
    break;
  }
  return p;
}

function netArt() {
  const p = meshArt(20, 20, (x, y) => Math.hypot(x - 9.5, y - 9.5) < 9.4 + Math.sin(x * 1.7 + y) * 0.5, 3);
  // грузила по всему кругу у летящей сети
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    p.rect(Math.round(9 + Math.cos(a) * 8.6), Math.round(9 + Math.sin(a) * 8.6), 2, 2, '#4e5257');
  }
  return p.canvas();
}

// накинутая на гладиатора сеть: свисает с головы и расходится книзу
function netOverArt() {
  const p = meshArt(26, 40, (x, y) => y > 1 && Math.abs(x - 12.5) < 4.5 + y * 0.23 + Math.sin(y * 0.9) * 0.6, 3);
  p.rect(10, 1, 6, 2, '#9c8659');
  p.px(12, 0, '#9c8659');
  return p.canvas();
}

// сеть в руке: перекинутая через кисть, свисает мотком, внизу грузила
function netHandArt() {
  const p = meshArt(10, 15, (x, y) => y >= 2 && Math.abs(x - 4.5) <= 1.5 + Math.min(3, (y - 2) * 0.45), 2);
  p.rect(3, 0, 4, 1, '#9c8659');
  p.px(3, 1, '#9c8659');
  p.px(6, 1, '#9c8659');
  return p.canvas();
}

// щиты: пять форм, по три рисунка; лицо — цвет игрока с объёмом, обод металлический с заклёпками
const SHIELD_MASKS = {
  round: { w: 12, h: 12, inside: (x, y) => Math.hypot(x + 0.5 - 6, y + 0.5 - 6) <= 5.9 },
  oval: { w: 10, h: 16, inside: (x, y) => ((x + 0.5 - 5) / 4.9) ** 2 + ((y + 0.5 - 8) / 7.9) ** 2 <= 1 },
  scutum: { w: 10, h: 17, inside: (x, y) => !((x === 0 || x === 9) && (y === 0 || y === 16)) },
  square: { w: 11, h: 11, inside: (x, y) => !((x === 0 || x === 10) && (y === 0 || y === 10)) },
  hex: { w: 12, h: 13, inside: (x, y) => Math.abs(x + 0.5 - 6) + Math.abs(y + 0.5 - 6.5) * 0.75 <= 7.2
    && Math.abs(x + 0.5 - 6) <= 5.6 },
};
export const SHIELD_SHAPES = Object.keys(SHIELD_MASKS);

function shieldArt(shape, design, color) {
  const m = SHIELD_MASKS[shape] || SHIELD_MASKS.round, w = m.w, h = m.h, p = new Pix(w, h);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m.inside(x, y);
  const rimL = '#d8a85a', rim = '#a8743c', rimD = '#6e4a22', boss = '#d8b46a', bossL = '#fff0c0', gold = '#f2c94c';
  const cx = (w - 1) / 2, cy = (h - 1) / 2, base = rgb(color);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) {
      const lit = x + y < cx + cy;
      p.px(x, y, lit ? rimL : x + y > cx + cy + 3 ? rimD : rim);
      continue;
    }
    // выпуклое лицо: светлее слева сверху, темнее справа снизу
    const k = 1.18 - 0.42 * ((x - 1) / Math.max(1, w - 3)) - 0.12 * ((y - 1) / Math.max(1, h - 3));
    p.px(x, y, hex(tone(base, k)));
  }
  // заклёпки по ободу
  let i = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y) || inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)) continue;
    if (i++ % 4 === 0) p.px(x, y, bossL);
  }
  const X = Math.round(cx), Y = Math.round(cy), tall = h > w + 3;
  if (design === 0) {
    // умбон с лучами
    for (let a = 0; a < 8; a++) {
      const t = a * Math.PI / 4;
      for (let r = 2; r < Math.min(w, h) / 2 - 1; r++) {
        const x = Math.round(cx + Math.cos(t) * r * (w / h > 0.8 ? 1 : 0.8)), y = Math.round(cy + Math.sin(t) * r * (tall ? 1.4 : 1));
        if (inside(x, y)) p.px(x, y, hex(tone(base, 1.35)));
      }
    }
  } else if (design === 1) {
    // золотой крест-перекладины
    for (let y = 1; y < h - 1; y++) if (inside(X, y)) p.px(X, y, gold);
    for (let x = 1; x < w - 1; x++) if (inside(x, Y)) p.px(x, Y, gold);
    if (tall) for (let x = 1; x < w - 1; x++) for (const yy of [3, h - 4]) if (inside(x, yy)) p.px(x, yy, boss);
  } else if (tall) {
    // крылья
    for (let k = 0; k < 4; k++) {
      p.px(X - 1 - k, Y - 1 - k, gold);
      p.px(X + 1 + k, Y - 1 - k, gold);
      p.px(X - 1 - k, Y + 1 + k, boss);
      p.px(X + 1 + k, Y + 1 + k, boss);
    }
  } else {
    // венок
    for (let a = 0; a < 24; a++) {
      const t = a / 24 * Math.PI * 2, x = Math.round(cx + Math.cos(t) * (w / 2 - 2.6)), y = Math.round(cy + Math.sin(t) * (h / 2 - 2.6));
      if (inside(x, y) && a % 6 !== 5) p.px(x, y, a % 2 ? '#7fb069' : '#5d8a4a');
    }
  }
  // умбон в центре
  p.rect(X - 1, Y - 1, 2, 2, boss);
  p.px(X - 1, Y - 1, bossL);
  p.px(X, Y, rimD);
  return p.canvas();
}

// щит черепахи — её панцирь: выпуклый, щитки с тёмными швами, светлый обод из краевых пластин
function shellArt() {
  const T = TURTLE, w = 11, h = 14, p = new Pix(w, h), base = rgb(T.shell);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ((x + 0.5 - 5.5) / 5.5) ** 2 + ((y + 0.5 - 7) / 7) ** 2 <= 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) {
      p.px(x, y, x + y < 9 ? '#e2c788' : x + y > 15 ? '#8a6c38' : T.rim);
      continue;
    }
    // щитки: средний ряд крупнее, боковые со сдвигом; швы тёмные
    const seam = y === 4 || y === 7 || y === 10 || (x === 3 || x === 7) && y > 1 && y < 12;
    const k = 1.22 - 0.4 * ((x - 1) / (w - 3)) - 0.14 * ((y - 1) / (h - 3));
    p.px(x, y, seam ? T.shellD : hex(tone(base, k)));
  }
  p.px(4, 2, '#d8c088');
  p.px(5, 5, '#c4a868');
  return p.canvas();
}

export const shieldSprite = (shape, design, color) => remember(['shield2', shape, design, color].join(':'),
  () => (shape === 'shell' ? shellArt() : shieldArt(shape, design, color)));
export const netOverSprite = () => remember('net-over2', netOverArt);
export const netHandSprite = () => remember('net-hand2', netHandArt);
export const netSprite = () => remember('net2', netArt);

// мешок с песком: холщовый, перевязан у горла
function sandArt() {
  const p = new Pix(7, 8);
  p.rect(2, 0, 3, 1, '#c9a46a');
  p.rect(2, 1, 3, 1, '#6b4a2a');
  for (let y = 2; y < 8; y++) {
    const half = y < 4 ? 2 + (y - 2) : y > 6 ? 2 : 3;
    for (let x = 3 - half; x <= 3 + half; x++) {
      if (x < 0 || x > 6) continue;
      p.px(x, y, x < 3 && y < 5 ? '#e2c690' : x > 4 || y > 6 ? '#a07c45' : '#c9a46a');
    }
  }
  p.px(3, 4, '#a07c45');
  return p.outline().canvas();
}
export const sandSprite = () => remember('sand1', sandArt);

// лев в профиль, смотрит вправо: лапы на y = 23, центр x = 18. frame: stand, walk1, walk2, pounce, dead
// лев в высоком разрешении: один пиксель рисунка — один пиксель поля (у людей — два).
// Рыжевато-песочное поджарое тело, тёмная лохматая грива, тонкие лапы, длинный хвост с кисточкой; свет сверху слева
const LION_W = 112, LION_H = 64, LION_GROUND = 61;
const FUR = ['#7a5430', '#9c7243', '#bd925b', '#d4ac73', '#e6c792'];
const MANE = ['#1f140c', '#382214', '#57351d', '#86552c'];

function lionArt(frame) {
  const p = new Pix(LION_W, LION_H);
  const dead = frame === 'dead', pounce = frame === 'pounce';
  const lift = pounce ? 1 : 0, down = dead ? 9 : 0;
  // мех: по высоте внутри детали (-1 верх … 1 низ) — от светлого к тёмному, с мелким зерном по пикселям
  const furAt = (x, y, ny, bias = 0) => {
    const v = 2.6 - ny * 1.6 + bias + (hash(x, y, 71) - 0.5) * 0.7;
    return FUR[Math.max(0, Math.min(FUR.length - 1, Math.round(v)))];
  };
  const blob = (cx, cy, rx, ry, color) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) p.px(x, y, color(x, y, dy));
      }
    }
  };
  // конечность: от толстого начала к тонкому концу по ломаной
  const limb = (pts, w0, w1, far) => {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], len = Math.hypot(x1 - x0, y1 - y0);
      for (let s = 0; s <= len; s += 0.5) {
        const t = (run + s) / total, r = (w0 + (w1 - w0) * t) / 2, x = x0 + (x1 - x0) * s / len, y = y0 + (y1 - y0) * s / len;
        blob(x, y, r, r, (px, py, dy) => furAt(px, py, dy * 0.6 + t * 0.6, far ? -1.1 : -0.2));
      }
      run += len;
    }
  };
  const legs = {
    stand: [[30, 22, 26], [38, 30, 34], [74, 74, 74], [82, 82, 82]],
    walk1: [[30, 16, 20], [38, 36, 40], [74, 66, 64], [82, 88, 92]],
    walk2: [[30, 26, 34], [38, 22, 24], [74, 80, 86], [82, 70, 70]],
    pounce: [[30, 18, 8], [38, 26, 16], [76, 92, 104], [84, 98, 108]],
  }[dead ? 'stand' : frame] || [[30, 22, 26], [38, 30, 34], [74, 74, 74], [82, 82, 82]];
  const ground = LION_GROUND;
  // дальние лапы — первыми и темнее
  const drawLeg = ([hip, knee, foot], i) => {
    const far = i % 2 === 0, front = i >= 2, hy = (front ? 38 : 36) - (front ? lift * 6 : 0) + down;
    let pts;
    if (dead) pts = [[hip, hy], [hip + 10, hy + 10], [hip + 22, hy + 13]];
    else if (front) pts = [[hip, hy], [knee, hy + 12 + (pounce ? -8 : 0)], [foot, pounce ? ground - 10 + (i - 2) * 4 : ground - 1]];
    else pts = [[hip, hy], [hip + 4, hy + 9], [knee, hy + 16], [foot, ground - 1]];
    limb(pts, front ? 6.5 : 7.5, 3.4, far);
    const [fx, fy] = pts[pts.length - 1];
    blob(fx + 1.5, fy, 3, 1.6, (x, y) => (far ? FUR[0] : FUR[1]));
  };
  [0, 2].forEach((i) => drawLeg(legs[i], i));
  // хвост: длинный, тонкий, чуть провисает; кисточка тёмная
  const tail = (t) => [22 - 19 * t, 27 + down + 10 * t * t - 4 * t * (1 - t)];
  for (let t = 0; t <= 1; t += 0.02) {
    const [x, y] = tail(t);
    blob(x, y, 1.3, 1.3, (px, py, dy) => furAt(px, py, dy, -0.4));
  }
  const [tx, ty] = tail(1);
  blob(tx - 1, ty + 2, 2.6, 3.6, (x, y) => MANE[hash(x, y, 72) < 0.5 ? 1 : 2]);
  // туловище: длинное, брюхо подобрано, грудь глубже
  const tilt = pounce ? -0.12 : 0;
  const curve = (pts, x) => {
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], t = (x - x0) / (x1 - x0), k = (1 - Math.cos(t * Math.PI)) / 2;
        return y0 + (y1 - y0) * k;
      }
    }
    return pts[pts.length - 1][1];
  };
  const TOP = [[18, 31], [24, 23], [34, 20], [50, 22], [66, 21], [80, 20], [90, 24]];
  const BOT = [[18, 33], [24, 40], [34, 43], [48, 39], [58, 39], [70, 44], [80, 46], [90, 40]];
  for (let x = 18; x <= 90; x++) {
    const shift = (x - 54) * tilt + down;
    const top = curve(TOP, x) + shift, bot = curve(BOT, x) + shift;
    for (let y = Math.floor(top); y <= bot; y++) {
      const ny = ((y + 0.5) - (top + bot) / 2) / ((bot - top) / 2 || 1);
      p.px(x, y, furAt(x, y, ny, x > 60 && ny > 0.3 ? -0.3 : 0));
    }
  }
  [1, 3].forEach((i) => drawLeg(legs[i], i));
  // грива: крупная тёмная масса вокруг головы и шеи, спускается на грудь; пряди расходятся от головы,
  // по краю — острые лохмы (кроме переда, где морда)
  const mx = 87, my = 24 + down + (pounce ? -5 : 0);
  const maneR = (a) => {
    const base = Math.hypot(Math.cos(a) * 14, Math.sin(a) * (Math.sin(a) > 0 ? 20 : 15)) / Math.hypot(Math.cos(a), Math.sin(a));
    return base * (1 + 0.06 * Math.sin(a * 5 + 0.7));
  };
  const front = (a) => Math.cos(a) > 0.55 && Math.sin(a) < 0.5;
  for (let y = my - 24; y <= my + 26; y++) {
    for (let x = mx - 22; x <= mx + 18; x++) {
      const dx = x + 0.5 - mx, dy = y + 0.5 - my, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), R = maneR(a);
      // лохмы: острые зубцы по краю
      const tuft = front(a) ? 0 : 3.2 * Math.max(0, Math.sin(a * 11 + 0.4)) ** 3 + 1.6 * Math.max(0, Math.sin(a * 23 + 2)) ** 4;
      if (d > R + tuft) continue;
      const strand = Math.sin(a * 22 + d * 0.55 + hash(Math.round(a * 22), 0, 75) * 3);
      const lightSide = (-dx * 0.6 - dy * 0.8) / (R || 1);
      let v = 1.2 + strand * 0.7 + lightSide * 1.1 + (hash(x, y, 76) - 0.5) * 0.5;
      if (d > R - 2) v -= 0.6;
      p.px(x, y, MANE[Math.max(0, Math.min(MANE.length - 1, Math.round(v)))]);
    }
  }
  // голова в профиль: округлый лоб, вытянутая морда, нижняя челюсть; морда теплее тела
  const FACE = ['#97703f', '#bd925b', '#d6b07a', '#ecd3a5'];
  const faceAt = (x, y, ny, bias = 0) => {
    const v = 2 - ny * 1.3 + bias + (hash(x, y, 77) - 0.5) * 0.5;
    return FACE[Math.max(0, Math.min(FACE.length - 1, Math.round(v)))];
  };
  const hx = 96, hy = 21 + down + (pounce ? -6 : 0);
  blob(hx - 0.5, hy - 0.5, 6.5, 6.8, (x, y, dy) => faceAt(x, y, dy));
  // морда: от лба вперёд и чуть вниз, с переносицей
  for (let x = hx; x <= hx + 12; x++) {
    const t = (x - hx) / 12, top = hy - 3 + t * 2.2, bot = hy + 6 - t * 1.2 - (t > 0.85 ? (t - 0.85) * 12 : 0);
    for (let y = Math.floor(top); y <= bot; y++) {
      const ny = ((y + 0.5) - (top + bot) / 2) / ((bot - top) / 2 || 1);
      p.px(x, y, y < top + 1.2 ? FACE[3] : faceAt(x, y, ny, 0.2));
    }
  }
  // нижняя челюсть и подбородок — в тени
  for (let x = hx - 1; x <= hx + 8; x++) {
    const t = (x - hx + 1) / 9, top = hy + 5, bot = hy + 8.5 - t * 2.5;
    for (let y = Math.floor(top); y <= bot; y++) p.px(x, y, faceAt(x, y, 0.8, -0.3));
  }
  // нос, пасть, глаз под тёмным надбровьем, ухо
  p.rect(hx + 11, hy - 1, 2, 2, '#2a1a12');
  p.px(hx + 12, hy + 1, '#2a1a12');
  p.px(hx + 11, hy - 1, '#5a4030');
  p.line(hx + 4, hy + 5, hx + 11, hy + 3, '#5a2a1e');
  p.px(hx + 4, hy + 5, '#3a1c14');
  for (const [x, y] of [[hx + 7, hy + 2], [hx + 9, hy + 2], [hx + 8, hy + 3]]) p.px(x, y, FACE[1]);
  // надбровье тёмное, глаз миндалевидный с бликом, под глазом и на щеке — тень
  p.line(hx + 1, hy - 4, hx + 6, hy - 3, FACE[0]);
  p.rect(hx + 3, hy - 2, 3, 2, '#1a120c');
  p.px(hx + 2, hy - 1, '#1a120c');
  p.px(hx + 4, hy - 2, '#e8d9c0');
  p.line(hx + 2, hy, hx + 5, hy + 1, FACE[1]);
  p.line(hx - 2, hy + 1, hx, hy + 4, FACE[1]);
  // кончик носа скруглён
  p.px(hx + 13, hy - 1, FACE[2]);
  blob(hx - 3, hy - 6, 2, 2.2, (x, y, dy) => (dy > 0.2 ? FACE[0] : FACE[2]));
  p.px(hx - 3, hy - 5, '#7a5a44');
  p.outline('#3a2c22');
  if (!dead) return p.canvas();
  // мёртвый лев: лежит, всё темнее и серее
  return p.canvas((c) => {
    const [r, g, b] = rgb(c), l = (r + g + b) / 3;
    return hex([l * 0.6 + r * 0.2, l * 0.55 + g * 0.15, l * 0.5 + b * 0.1]);
  });
}

export const lionSprite = (frame) => remember('lion5:' + frame, () => lionArt(frame));
// точка опоры спрайта льва: середина туловища на уровне лап; scale — во сколько пикселей поля один пиксель рисунка
export const LION = { x: 56, foot: LION_GROUND, scale: 1 };

function silhouette(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export function gladiatorSprite(look, pose, dead = false, flash = false) {
  const key = ['g7', look.kind, look.armGuard, look.color, gearKey(look), look.helmet, look.shield, look.net, look.amulet, look.skin, look.hair, pose, dead,
    flash].join(':');
  return remember(key, () => {
    const art = remember(key.replace(/:(true|false)$/, ':false'), () => gladiatorArt(look, pose, dead));
    return flash ? silhouette(art) : art;
  });
}

// kind — особый вид вещи от личного скина (item.skin): меч качка
export const weaponSprite = (type, tier, kind = null) => remember('weapon4:' + type + ':' + tier + ':' + (kind || ''),
  () => weaponArt(type, tier, kind));
