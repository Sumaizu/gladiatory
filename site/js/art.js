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
export const OWN_SKINS = { nord2673: 'turtle', promiskuitet86: 'jock', sumaizu: 'samurai', sulffur_: 'darklord', higashi_vo: 'gachi',
  seruka: 'onna' };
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
// онна-муся (12.12, первый женский скин, по картинке автора): длинные розовые волосы до пояса с красным бантом, розовые
// глаза, белая повязка-сараси на груди, голый живот, красный пояс-оби с бантом и шнуром с белой кистью, короткая красная
// юбка в складку с белой полосой по подолу, чёрное хаори с красной подкладкой и розовой сакурой — на дальнем плече и
// за спиной, ближнее плечо открыто, на нём бинт; чёрная перчатка на руке с катаной. Снаряжение по слотам — металл
// цвета редкости поверх наряда, наряд виден всегда: шлем — налобник-хатиганэ (с 3 — шпилька-кандзаси с сакурой, с 4 —
// полумесяц), доспех — пряжка на оби (со 2 — нагрудная пластина, с 3 — наплечник за спиной и наруч, с 4 — пластины по
// бокам юбки, с 6 — золотой герб-сакура на хаори), поножи — щитки на голенях, обувь — таби и дзори с пластинами
const ONNA = { skin: '#f6dccb', skinD: '#e3bea8', skinL: '#fde9dc', hair: '#f28ab8', hairD: '#c95c8f', hairL: '#ffc4de',
  eye: '#e2306e', lash: '#6a2244', blush: '#f5a3ad', lip: '#dd6f82', ribbon: '#c8142f', ribbonD: '#8c0c20', ribbonL: '#ef3a52',
  wrap: '#f4f0f2', wrapD: '#d3cbd4', haori: '#1b171e', haoriL: '#322b37', lining: '#b5163a', sakura: '#f7a6c8',
  sakuraL: '#ffe0ec', skirt: '#a8162f', skirtD: '#7c0f22', skirtL: '#c62f47', stripe: '#efe9ee', obi: '#b3142e',
  obiD: '#82101f', bow: '#d9304a', cord: '#ef7a98', tassel: '#f4f0f2', glove: '#1a181d', silver: '#e3e6ee',
  tabi: '#f2eef0', zori: '#3a2a26', thong: '#c8142f' };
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
  if (kind === 'onna') {
    // свой набор: ближняя рука голая с бинтом на плече, дальняя — в рукаве хаори и чёрной перчатке; наруч на ближней —
    // с 3 редкости доспеха
    const body = tierOf(gear.body);
    return {
      kind, color: muted(g.color), head, body, legs: tierOf(gear.legs), feet: tierOf(gear.feet),
      helmet: head ? 'hachigane' : 'bare', skin: ONNA.skin, hair: ONNA.hair,
      shield: shieldUp(g) ? SHIELD_SHAPES[(seed >>> 11) % SHIELD_SHAPES.length] : 'none',
      wraps: null, arm: null, armFar: ONNA.haori, handFar: ONNA.glove, handNear: null, band: ONNA.wrap,
      armGuard: body >= 3 ? METALS[body] : null, armUpper: null, sode: 0, sleeve: body,
      design: (seed >>> 9) % 3, net: netUp(g) && !(g.netCool > 0), sand: sandUp(g), amulet: Boolean(g.amulet),
    };
  }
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

// онна-муся — в двойном разрешении: 48×80, один пиксель рисунка — пиксель экрана (у всех остальных — 2×2). Рисуется
// в те же 24×40 на поле (draw.js растягивает по SPRITE), координаты здесь — удвоенные: ступни на y = 79, центр x = 24.
// Руки в стойке и на ходу — в draw.js (тоже мелким пикселем). Порядок слоёв: хаори за спиной, ноги, юбка, торс,
// волосы за спиной, голова
export const HD = 2;

// заливка многоугольника; color — цвет или (x, y) => цвет
function fillPoly(p, pts, color) {
  const ys = pts.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const cy = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= cy) !== (y1 <= cy)) xs.push(x0 + (cy - y0) * (x1 - x0) / (y1 - y0));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) p.px(x, y, typeof color === 'function' ? color(x, y) : color);
    }
  }
}

// толстый отрезок, сужается от w0 к w1; color(t, side) — side от -1 (сзади) до 1 (спереди, со стороны взгляда)
function seg(p, a, b, w0, w1, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const nx = dy / len, ny = -dx / len, s = nx >= 0 ? 1 : -1;
  const r = Math.max(w0, w1) / 2 + 1;
  for (let y = Math.floor(Math.min(a[1], b[1]) - r); y <= Math.ceil(Math.max(a[1], b[1]) + r); y++) {
    for (let x = Math.floor(Math.min(a[0], b[0]) - r); x <= Math.ceil(Math.max(a[0], b[0]) + r); x++) {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1];
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (len * len)));
      const ex = px - dx * t, ey = py - dy * t, w = (w0 + (w1 - w0) * t) / 2;
      if (ex * ex + ey * ey > w * w) continue;
      p.px(x, y, color(t, Math.max(-1, Math.min(1, (ex * nx + ey * ny) * s / Math.max(0.5, w)))));
    }
  }
}

// цветок сакуры 5×4: лепестки вверх, в стороны и два вниз; рисуется только по ткани (где уже что-то есть)
function blossom(p, cx, cy, c, cL, cD, only = true) {
  const put = (x, y, col) => { if (!only || p.get(x, y)) p.px(x, y, col); };
  put(cx, cy - 2, c);
  for (let x = -1; x <= 1; x++) put(cx + x, cy - 1, x ? c : cL);
  for (let x = -2; x <= 2; x++) put(cx + x, cy, x ? c : '#fff6fa');
  put(cx - 1, cy + 1, cD);
  put(cx + 1, cy + 1, cD);
}

function onnaArt(look, pose, dead) {
  const p = new Pix(SPRITE.w * HD, SPRITE.h * HD), O = ONNA;
  const dy = pose === 'sit' ? 22 : pose === 'kneel' ? 14 : 0;
  const sway = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
  const plate = (tier) => samuraiPlate(tier), trim = (tier) => samuraiTrim(tier);
  const skin = O.skin, skinD = O.skinD, skinL = O.skinL, skinDD = darker(O.skinD, 0.88);

  // волосы за спиной — первым слоем, за одеждой (автор: «пусти волосы слева за одеждой»): хаори и торс их закрывают,
  // видно над плечами и у края хаори. Длинные, до бёдер, волнистые; пряди темнее, блики светлее, кончики рваные, на ходу отстают
  const H = 8 + dy, end = Math.min(H + 50, pose === 'sit' ? 74 : 79);
  for (let y = H + 6; y <= end; y++) {
    const k = (y - H) / 50, s = y > H + 26 ? sway * 2 : 0;
    const wave = Math.round(Math.sin(y * 0.33) * 1.2);
    const l = Math.round(Math.max(14, 19 - (y - H - 6) * 0.25) + wave + s), r = 23 - (y > H + 20 ? 1 : 0) + Math.round(wave / 2) + s;
    for (let x = l; x <= r; x++) {
      const tip = end - ((x * 7 + 3) % 5) * 2;
      if (y > tip) continue;
      const strand = (x + Math.floor(y / 7) + Math.round(Math.sin(y * 0.2) * 1.5) + 40) % 4;
      // за плечом волосы в тени
      if (x >= 15 && y >= H + 16 && y <= H + 34) {
        const d = x - 15 + (y > H + 28 ? -(y - H - 28) / 2 : 0);
        p.px(x, y, d >= 2 ? O.hairD : d >= 1 ? mix(O.hair, O.hairD, 0.5) : strand === 2 ? O.hairL : O.hair);
        continue;
      }
      p.px(x, y, x === l ? O.hairD : strand === 0 ? O.hairD : strand === 2 && y % 11 < 6 && k < 0.6 ? O.hairL : O.hair);
    }
  }
  // хаори за спиной: с плеч до колен, книзу расходится и чуть отстаёт на ходу; по краю и подолу — красная подкладка,
  // по чёрной ткани — ветка сакуры (с 6 редкости доспеха один цветок — золотой герб)
  // Ткань не геометрией: край волной, подол неровный (складки свисают ниже, у края загибается подкладкой), по ткани —
  // изогнутые складки (тень глубокая, рядом блик)
  const top = 23 + dy, hem = Math.min(76, 67 + (dy ? 7 : 0)), H0 = hem - top;
  const xAt = (y) => {
    const k = (y - top) / H0;
    return 21 - Math.pow(k, 0.8) * 17 + Math.sin(y * 0.42) * 1.1 * k + (k > 0.5 ? sway * 2 : 0);
  };
  const hemAt = (x) => hem + Math.round(Math.sin(x * 0.75) * 1.2 + (x < xAt(hem) + 4 ? -1 : 0));
  for (let y = top - 1; y <= hem + 2; y++) {
    const e = xAt(Math.min(y, hem));
    for (let x = Math.round(e); x <= 24; x++) {
      if (y < top + 2 && x < 21 - (top + 2 - y)) continue;
      const h = hemAt(x);
      if (y > h) continue;
      const v = x - e + Math.sin(y * 0.16 + x * 0.05) * 2.2, f = ((v % 6) + 6) % 6;
      let c = f < 1 ? '#0f0c12' : f < 2 && (y + x) % 5 ? O.haoriL : O.haori;
      if (x - e < 1.2) c = O.lining;
      else if (x - e < 2.2) c = O.ribbonD;
      if (y === h) c = O.lining;
      else if (y === h - 1 && x < e + 5) c = O.lining;
      if (y === h + 0 && (x + h) % 4 === 0) c = O.ribbonD;
      p.px(x, y, c);
    }
  }
  // ветка: тёмная линия наискось и цветы по ней
  for (let i = 0; i <= 14; i++) {
    const x = Math.round(19 - i * 0.6 + (i > 9 ? sway : 0)), y = 44 + dy + i * 2;
    if (y < hem - 2 && p.get(x, y) === O.haori) p.px(x, y, '#5a2238');
  }
  for (const [x, y] of [[18, 47], [13, 53], [17, 57], [10, 61], [15, 64], [12, 69], [8, 66]]) {
    if (y + dy < hem - 2) blossom(p, x + (y > 55 ? sway : 0), y + dy, O.sakura, O.sakuraL, '#d9789f');
  }
  for (const [x, y] of [[20, 52], [9, 57], [14, 72], [6, 71]]) if (y + dy < hem - 1 && p.get(x, y + dy)) p.px(x, y + dy, O.sakura);
  if (look.body >= 6) blossom(p, 19, 36 + dy, trim(look.body), '#fff2c0', SAMURAI.goldD);

  // ступня: белый таби, дзори с красным ремешком; с обувью — чёрные обмотки и пластины цвета редкости
  const foot = (x, back) => {
    const t = look.feet, [m, mD, mL] = plate(Math.max(1, t)), y = 79;
    const sock = back ? '#e2dbe0' : O.tabi;
    p.rect(x - 2, y - 4, 4, 3, sock);
    p.rect(x - 1, y - 2, 7, 2, sock);
    p.px(x + 5, y - 2, null);
    p.rect(x - 2, y, 9, 1, t ? mD : O.zori);
    p.rect(x - 2, y - 1, 1, 1, back ? O.wrapD : O.tabi);
    p.px(x + 2, y - 2, t >= 2 ? m : O.thong);
    p.px(x + 3, y - 2, t >= 2 ? mL : O.thong);
    p.px(x + 1, y - 3, O.thong);
    if (t >= 1) for (let j = 0; j < 3; j++) p.rect(x - 2, y - 6 + j * 2, 4, 1, O.glove);
    if (t >= 2) {
      p.rect(x + 1, y - 3, 4, 2, m);
      p.rect(x + 1, y - 3, 4, 1, mL);
    }
    if (t >= 3) p.rect(x - 2, y - 4, 4, 1, mL);
    if (t >= 4) {
      p.rect(x - 2, y - 10, 5, 4, m);
      p.rect(x - 2, y - 10, 5, 1, t >= 6 ? trim(t) : mL);
      p.rect(x - 2, y - 7, 5, 1, mD);
    }
  };
  // нога: бедро, колено, голень; свет спереди, тень сзади, дальняя нога темнее
  const leg = (hip, knee, ankle, back) => {
    const base = back ? skinD : skin, light = back ? skin : skinL, dark = back ? skinDD : skinD;
    const col = (t, s) => (s > 0.45 ? light : s < -0.5 ? dark : base);
    seg(p, hip, knee, 7, 5, col);
    seg(p, knee, ankle, 5, 3, col);
    p.px(Math.round(knee[0]) + 1, Math.round(knee[1]), back ? base : skinL);
  };
  let legsAt = null;
  if (pose === 'sit') {
    leg([24, 69], [33, 69], [33, 76], true);
    leg([27, 70], [37, 70], [37, 76], false);
    foot(32, true);
    foot(36, false);
  } else if (pose === 'kneel') {
    leg([24, 63], [17, 76], [8, 76], true);
    p.rect(4, 75, 5, 3, '#e2dbe0');
    p.rect(3, 78, 6, 2, O.zori);
    leg([28, 63], [38, 66], [38, 75], false);
    foot(38, false);
    legsAt = { knee: [38, 66], ankle: [38, 75], bk: null };
  } else {
    const idle = pose === 'idle';
    const back = idle ? 23 : pose === 'walk1' ? 13 : pose === 'walk2' ? 21 : 16;
    const front = idle ? 29 : pose === 'walk1' ? 36 : pose === 'walk2' ? 28 : 34;
    const bk = [Math.round((24 + back) / 2), 63], fk = idle ? [29, 63] : [Math.round((29 + front) / 2) + 2, 63];
    leg([24, 50], bk, [back, 75], true);
    foot(back, true);
    leg([29, 50], fk, [front, 75], false);
    foot(front, false);
    legsAt = { knee: fk, ankle: [front, 75], bk, back: [back, 75] };
  }
  // поножи: щитки на голенях цвета редкости, со 2 — наколенник, с 3 — и на дальней ноге, с 4 — набедренник
  const t = look.legs;
  if (t && legsAt) {
    const [m, mD, mL] = plate(t);
    const shin = (k, a, far) => {
      for (let y = k[1] + 3; y <= a[1] - 2; y++) {
        const x = Math.round(k[0] + (a[0] - k[0]) * (y - k[1]) / (a[1] - k[1]));
        const c = far ? mD : y === k[1] + 3 ? (t >= 6 ? trim(t) : mL) : (y - k[1]) % 3 === 0 ? mD : m;
        p.rect(x - 1, y, 3, 1, c);
        p.px(x + 2, y, far ? darker(mD, 0.85) : mL);
        p.px(x - 2, y, far ? darker(mD, 0.8) : mD);
      }
    };
    shin(legsAt.knee, legsAt.ankle, false);
    if (t >= 2) {
      // наколенник — заострённая книзу пластина с ребром посередине, не круг
      const [kx, ky] = legsAt.knee;
      for (const [dyk, a, b] of [[-2, -1, 1], [-1, -2, 2], [0, -2, 2], [1, -1, 1], [2, 0, 0]]) {
        for (let x = a; x <= b; x++) p.px(kx + x, ky + dyk, x === 0 ? (dyk < 1 ? mL : m) : x < 0 ? (dyk < 0 ? mL : m) : dyk > 0 ? mD : m);
      }
      p.px(kx + 2, ky, mD);
      p.px(kx - 1, ky - 2, t >= 6 ? trim(t) : '#ffffff');
    }
    if (t >= 3 && legsAt.bk) shin(legsAt.bk, legsAt.back, true);
    if (t >= 4 && pose !== 'kneel') for (let y = 56; y <= 59; y++) p.rect(26 + Math.round((legsAt.knee[0] - 29) * (y - 50) / 13), y, 6, 1, y === 56 ? mL : y === 59 ? mD : m);
  }

  // юбка: короткая, красная, в складку (складки расходятся веером), у подола две белые полосы, по переду — белый
  // нижний слой
  const waist = 45 + dy;
  if (pose === 'sit') {
    fillPoly(p, [[21, waist], [33, waist], [40, 66], [40, 72], [19, 72], [19, waist + 4]], (x, y) => {
      if (y >= 71) return O.skirtD;
      if (y === 69) return O.stripe;
      const u = (x - 19) / 3 + (y - waist) * 0.08, f = u - Math.floor(u);
      return x >= 39 ? O.stripe : f < 0.25 ? O.skirtD : f < 0.65 ? O.skirt : O.skirtL;
    });
  } else {
    // юбка колоколом (края изогнуты, не прямые), складки веером со своей тенью и бликом, подол зубцами по складкам —
    // каждая складка заканчивается своим уголком; белые полосы идут по тем же зубцам; спереди из-под юбки клином
    // выглядывает белый нижний слой
    const rows = pose === 'kneel' ? 12 : 15, bottom = waist + rows, pleats = 7;
    const a = (y) => 22.5 - 6.5 * Math.sqrt(Math.max(0, y - waist) / rows) + (y > waist + 8 ? Math.min(0, sway) : 0);
    const b = (y) => 33 + 5.5 * Math.sqrt(Math.max(0, y - waist) / rows) + (y > waist + 7 && pose === 'walk1' ? 1 : 0);
    const fold = (x, y) => (x - a(y)) / Math.max(1, b(y) - a(y)) * pleats;
    const hemAt = (x) => {
      const f = fold(x, bottom) % 1;
      return bottom + (f > 0.3 && f < 0.75 ? 1 : 0);
    };
    for (let y = waist; y <= bottom + 1; y++) {
      for (let x = Math.floor(a(y)); x <= Math.ceil(b(y)); x++) {
        const h = hemAt(x);
        if (y > h) continue;
        const u = fold(x, y), f = u - Math.floor(u), slip = y > waist + 3 && x >= b(y) - (y - waist) * 0.14;
        let c = f < 0.16 ? O.skirtD : f < 0.3 ? darker(O.skirt, 0.9) : f < 0.68 ? O.skirt : O.skirtL;
        if (x <= a(y) + 0.6) c = O.skirtD;
        if (slip) c = x >= b(y) - 0.5 ? O.wrapD : O.stripe;
        // полосы — плавной дугой по подолу (колокол юбки), не прямой линией и не ступеньками по складкам
        const arc = bottom - 3 + Math.round(((x - (a(bottom) + b(bottom)) / 2) / ((b(bottom) - a(bottom)) / 2)) ** 2 * 1.5);
        if (y === arc || y === arc - 1) c = slip ? O.wrapD : f < 0.16 ? '#d6ccd4' : O.stripe;
        if (y === arc - 3) c = slip ? O.wrapD : f < 0.16 ? darker(O.skirtD, 0.9) : '#e9c9d2';
        if (y === h) c = slip ? O.wrapD : darker(O.skirtD, 0.85);
        if (y === waist && !slip) c = O.skirtD;
        p.px(x, y, c);
      }
    }
  }
  // доспех с 4 редкости: пластины кусадзури по бокам юбки, на шнурах
  if (look.body >= 4 && pose !== 'sit') {
    const [m, mD, mL] = plate(look.body);
    for (const [x0, w] of [[18, 5], [33, 5]]) {
      for (let r = 0; r < 3; r++) {
        const y = waist + 2 + r * 3, x = x0 - r + (x0 > 25 ? r * 2 : 0);
        p.rect(x, y, w, 1, mL);
        p.rect(x, y + 1, w, 1, m);
        p.px(x + w - 1, y + 1, mD);
        p.rect(x, y + 2, w, 1, mD);
      }
    }
  }

  // торс: узкая талия, повязка-сараси на груди (витки бинта), голый живот, ключицы; хаори сползло с плеч — его
  // ворот лежит по спине, по краю — красная подкладка
  const T = 23 + dy;
  fillPoly(p, [[21, T + 2], [25, T], [31, T], [34, T + 2], [35, T + 6], [35.5, T + 10], [34, T + 13], [33, T + 17], [33, T + 22], [22, T + 22], [22, T + 14]],
    (x, y) => {
      const r = y - T;
      if (r >= 5 && r <= 12) {
        if ((x * 2 + r * 3) % 11 === 0 || r === 12) return O.wrapD;
        if (r % 3 === 1) return x >= 33 ? O.wrap : '#e6e0e6';
        return x <= 24 ? O.wrapD : O.wrap;
      }
      if (x <= 23) return skinD;
      if (r === 2 && x >= 26 && x <= 31) return skinL;
      if (r > 12 && x >= 33) return skinL;
      if (r > 12 && x <= 24) return skinD;
      return skin;
    });
  p.px(31, T + 17, skinD);
  p.px(31, T + 18, skinDD);
  p.px(29, T + 15, skinD);
  p.px(29, T + 16, skinD);
  p.px(35, T + 9, O.wrapD);
  // ворот хаори по спине
  for (let y = T - 1; y <= T + 21; y++) {
    const x = 21 + Math.round(Math.min(1, (y - T) / 10));
    p.rect(x - 1, y, 2, 1, O.haori);
    p.px(x + 1, y, O.lining);
  }
  // оби: чёрная полоса, белая нить, красный пояс со складками; спереди красный бант
  const ob = 40 + dy;
  for (let y = ob; y <= ob + 5; y++) {
    for (let x = 21; x <= 34; x++) {
      const r = y - ob;
      p.px(x, y, r === 0 ? O.glove : r === 1 ? O.stripe : r === 5 ? O.obiD : x === 21 ? O.obiD : (x + r) % 5 === 0 ? O.obiD : r === 2 ? O.bow : O.obi);
    }
  }
  fillPoly(p, [[33, ob + 2], [37, ob - 2], [39, ob], [38, ob + 2]], O.bow);
  fillPoly(p, [[33, ob + 3], [38, ob + 6], [39, ob + 4], [37, ob + 3]], O.ribbon);
  p.px(37, ob - 1, O.ribbonL);
  p.px(38, ob + 5, O.ribbonD);
  p.rect(33, ob + 2, 2, 2, O.ribbonD);
  if (look.body >= 1) {
    const [m, mD, mL] = plate(look.body);
    p.rect(27, ob + 1, 4, 4, m);
    p.rect(27, ob + 1, 4, 1, mL);
    p.px(30, ob + 4, mD);
    p.px(28, ob + 2, look.body >= 6 ? trim(look.body) : mL);
  }
  // шнур с узлом-цветком и двумя белыми кистями
  if (pose !== 'sit') {
    const cx = 30, cy = ob + 7;
    for (const [x, y] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) p.px(cx + x, cy + y, O.cord);
    p.px(cx, cy, O.ribbonL);
    for (let y = cy + 2; y <= cy + 5; y++) {
      p.px(cx - 1, y, O.cord);
      p.px(cx + 2, y, O.cord);
    }
    for (const x of [cx - 1, cx + 2]) {
      p.px(x, cy + 6, O.cord);
      for (let y = cy + 7; y <= cy + 10; y++) {
        p.px(x, y, O.tassel);
        p.px(x + (x < cx ? -1 : 1), y, y === cy + 7 ? null : O.wrapD);
      }
    }
  }
  // нагрудная пластина поверх повязки (со 2), наплечник дальнего плеча за спиной (с 3)
  if (look.body >= 2) {
    const [m, mD, mL] = plate(look.body);
    fillPoly(p, [[25, T + 5], [34, T + 5], [35.5, T + 9], [34, T + 11], [25, T + 11]], (x, y) => {
      const r = y - T;
      if (r === 5) return look.body >= 6 ? trim(look.body) : mL;
      if (x <= 25) return mD;
      if (r === 11) return mD;
      return x >= 33 && r < 9 ? mL : (r === 8 ? mD : m);
    });
    p.px(32, T + 6, '#ffffff');
  }
  if (look.body >= 3) {
    const [m, mD, mL] = plate(look.body);
    for (let r = 0; r < 3; r++) {
      const y = T + r * 4;
      p.rect(15 - r, y, 7, 1, r === 0 && look.body >= 6 ? trim(look.body) : mL);
      p.rect(15 - r, y + 1, 7, 2, m);
      p.rect(15 - r, y + 3, 7, 1, mD);
      p.px(15 - r, y + 1, mD);
    }
  }

  // голова: лицо, два больших розовых глаза с ресницами и бликами, румянец, нос и губы; шея и цепочка с подвеской
  p.rect(27, H + 13, 4, 4, skin);
  p.rect(27, H + 13, 4, 2, skinDD);
  p.px(27, H + 14, skinD);
  p.px(27, H + 15, skinD);
  fillPoly(p, [[23, H + 2], [34, H + 2], [35, H + 7], [34.5, H + 10], [32, H + 13], [30, H + 14.5], [27, H + 13], [24, H + 9]], (x, y) => {
    if (x <= 24) return skinD;
    if (y >= H + 12 && x <= 28) return skinD;
    return x >= 33 && y >= H + 8 ? skinL : skin;
  });
  const eye = (x0, w) => {
    p.rect(x0 - 1, H + 6, w + 2, 1, O.lash);
    p.px(x0 + w, H + 5, O.lash);
    for (let i = 0; i < w; i++) {
      p.px(x0 + i, H + 7, '#8e1745');
      p.px(x0 + i, H + 8, O.eye);
      p.px(x0 + i, H + 9, '#ff7aa8');
    }
    p.px(x0, H + 7, '#ffffff');
    p.px(x0 + w - 1, H + 9, '#ffd0e0');
    if (w > 2) p.px(x0 + 1, H + 8, '#6a0f30');
  };
  eye(25, 2);
  eye(30, 3);
  p.px(28, H + 6, null);
  p.px(28, H + 6, skin);
  p.px(26, H + 11, O.blush);
  p.px(31, H + 11, O.blush);
  p.px(32, H + 11, O.blush);
  p.px(34, H + 9, skinD);
  p.px(31, H + 13, O.lip);
  p.px(32, H + 13, darker(O.lip, 0.9));
  // цепочка с подвеской-ромбом
  for (const [x, y] of [[26, 17], [27, 18], [28, 19], [32, 17], [31, 18], [30, 19]]) p.px(x, H + y, O.silver);
  p.px(29, H + 20, O.silver);
  p.px(29, H + 21, '#ffffff');
  p.px(29, H + 22, O.silver);
  // волосы на голове: макушка с бликом-кольцом, чёлка рваными прядями до глаз, прядь между глаз, сбоку — длинные
  // пряди до плеч; спереди прядь падает на грудь
  fillPoly(p, [[18, H + 3], [20, H - 1], [24, H - 3], [30, H - 3.5], [34, H - 2], [36.5, H + 1], [37, H + 5], [35, H + 4], [23, H + 4], [21, H + 10], [19, H + 9]],
    (x, y) => (y === H - 1 && x > 23 && x < 32 && x % 2 ? O.hairL : y <= H - 2 && x < 26 ? O.hairD : O.hair));
  const bang = [3, 5, 4, 6, 3, 7, 9, 5, 4, 7, 5, 3, 6];
  bang.forEach((d, i) => {
    const x = 24 + i;
    for (let y = H + 2; y <= H + d; y++) p.px(x, y, y === H + d ? O.hairD : (i % 3 === 1 && y === H + 3) ? O.hairL : O.hair);
  });
  // боковая прядь — от виска вниз, кончик ложится на плечо (дорисовывается после плеча, см. shoulder)
  for (let y = H + 4; y <= H + 15; y++) {
    const w = y < H + 11 ? 3 : 2, x = 21 + Math.round(Math.sin(y * 0.4) * 0.8) - (y > H + 13 ? 1 : 0);
    for (let i = 0; i < w; i++) p.px(x + i, y, i === 0 ? O.hairD : y % 5 === 1 && i === 1 ? O.hairL : O.hair);
  }
  for (let y = H + 4; y <= H + 30; y++) {
    const x = 35 + Math.round(Math.sin(y * 0.35 + 1) * 0.9) + (y > H + 14 ? 1 : 0);
    p.px(x, y, y > H + 27 ? O.hairD : O.hair);
    p.px(x + 1, y, y % 4 === 0 ? O.hairL : O.hairD);
  }
  // серьга-капля у уха
  p.px(24, H + 11, O.silver);
  p.px(24, H + 12, O.silver);
  p.px(23, H + 13, '#c8ccd8');
  p.px(24, H + 13, '#ffffff');
  p.px(25, H + 13, '#c8ccd8');
  p.px(24, H + 14, O.silver);
  // красный бант на затылке: две петли, узел, длинные ленты вьются за спиной
  fillPoly(p, [[19, H], [14, H - 4], [12.5, H - 1], [15, H + 2], [19, H + 1.5]], (x, y) => (y <= H - 3 ? O.ribbonL : x <= 13 ? O.ribbonD : O.ribbon));
  fillPoly(p, [[19, H + 2], [14, H + 6], [16, H + 7.5], [20, H + 3.5]], (x, y) => (y >= H + 6 ? O.ribbonD : O.ribbon));
  p.rect(18, H, 3, 3, O.ribbonD);
  p.px(19, H + 1, O.ribbon);
  // ленты банта — короткие, шириной в два пикселя, концы с вырезом ласточкиным хвостом
  for (const [len, shift] of [[6, -3], [9, -1]]) {
    for (let i = 0; i < len; i++) {
      const x = Math.round(18 + shift * i / len + (i > len / 2 ? sway : 0)), y = H + 3 + i;
      p.px(x, y, O.ribbon);
      p.px(x + 1, y, O.ribbonD);
    }
    p.px(Math.round(18 + shift + sway), H + 3 + len, O.ribbon);
  }
  if (look.helmet !== 'bare') {
    // налобник-хатиганэ: чёрная лента вокруг головы с хвостами на затылке, спереди — пластина цвета редкости с
    // гравировкой; со 2 — выше, с заклёпками; с 3 — шпилька-кандзаси с сакурой; с 4 — полумесяц; с 6 — золотая лента
    const t = look.head, [m, mD, mL] = plate(t), band = t >= 6 ? trim(t) : O.glove;
    p.rect(20, H + 1, 16, 2, band);
    p.rect(20, H + 1, 16, 1, t >= 6 ? '#fff2c0' : '#3a3540');
    p.line(20, H + 2, 16, H + 9, band, 2);
    p.line(20, H + 3, 18, H + 11, band, 1);
    // пластина выгнута по лбу: сверху уже, края уходят за висок, со 2 — с острым верхом; посередине — гравированный
    // ромб-мон, по краям заклёпки
    const rows = [[0, 30, 34], [1, 29, 35], [2, 29, 35], [3, 30, 34]];
    if (t >= 2) rows.unshift([-2, 32, 32], [-1, 31, 33]);
    for (const [r, a, b] of rows) {
      for (let x = a; x <= b; x++) {
        const c = r === 3 || x === b ? mD : r <= 0 && x <= 32 ? mL : x === a ? mD : m;
        p.px(x, H + r, c);
      }
    }
    for (const [x, y] of [[32, 0], [31, 1], [33, 1], [32, 2]]) p.px(x, H + y, mD);
    p.px(32, H + 1, mL);
    p.px(29, H + 2, mL);
    p.px(35, H + 2, darker(mD, 0.8));
    if (t >= 2) p.px(31, H - 1, '#ffffff');
    if (t >= 3) {
      p.line(23, H - 1, 18, H - 6, mL, 1);
      p.line(24, H - 1, 19, H - 6, m, 1);
      blossom(p, 18, H - 7, O.sakura, O.sakuraL, '#d9789f', false);
      p.px(16, H - 4, mL);
      p.px(16, H - 3, '#ffffff');
    }
    if (t >= 4) {
      const c = t >= 6 ? SAMURAI.gold : mL;
      for (const [x, y] of [[28, -4], [29, -5], [30, -6], [31, -6], [33, -6], [34, -6], [35, -5], [36, -4]]) p.px(x, H + y, c);
      p.px(32, H - 4, c);
      p.px(32, H - 3, c);
    }
  }
  if (look.amulet) {
    p.rect(29, H + 20, 1, 3, '#d4af37');
    p.rect(28, H + 22, 3, 3, '#d8202e');
    p.px(28, H + 22, '#ff8a8a');
  }
  // правое плечо (слева на экране) — в чёрном хаори, поверх волос: из него выходит главная рука (draw.js), волосы
  // спадают за плечо, пара прядей ложится на него сверху
  // Плечо: хаори лежит на плече от основания шеи, скат к краю, круглое плечо; по внутреннему краю — ворот с красной
  // подкладкой. Волосы за плечом отделены тёмной кромкой, кончик боковой пряди лежит на плече сверху
  const shoulder = (y0) => {
    const shape = [[26.5, y0 - 3], [23, y0 - 3], [21, y0 - 2], [20, y0], [19.8, y0 + 3], [21, y0 + 4], [25.5, y0 + 4], [26.5, y0 + 1]];
    const inside = new Set();
    fillPoly(p, shape, (x, y) => {
      inside.add(x + ',' + y);
      return O.haori;
    });
    for (const key of inside) {
      const [x, y] = key.split(',').map(Number);
      if (!inside.has(x + ',' + (y - 1))) p.px(x, y, O.haoriL);
      else if (!inside.has((x - 1) + ',' + y)) p.px(x, y, '#0f0c12');
      // тень под локоть: складка от плеча вниз
      else if (x === 20 && y > y0 + 2) p.px(x, y, '#0f0c12');
      // кромка волос, что уходят за плечо
      if (!inside.has((x - 1) + ',' + y) && p.get(x - 1, y) && p.get(x - 1, y) !== O.haori) p.px(x - 1, y, O.hairD);
      if (!inside.has(x + ',' + (y - 1)) && p.get(x, y - 1) && [O.hair, O.hairL].includes(p.get(x, y - 1))) p.px(x, y - 1, O.hairD);
    }
    // ворот хаори: красная подкладка от шеи вниз, к груди
    p.line(26, y0 - 3, 24.5, y0 + 6, O.lining, 1);
    p.line(25, y0 - 2, 23.5, y0 + 6, O.ribbonD, 1);
    // кончик боковой пряди лежит на плече
    for (const [x, y, c] of [[20, -3, O.hair], [21, -3, O.hair], [19, -2, O.hair], [20, -2, O.hairL], [19, -1, O.hairD]]) p.px(x, y0 + y, c);
  };
  // вне стойки руки рисуются здесь: сидя — на коленях (в приседе руки рисует draw.js). Правая — в чёрном рукаве,
  // с левого края торса, поверх; левая — голая с бинтом, с правого края
  if (pose === 'sit') {
    seg(p, [34, 28 + dy], [37, 38 + dy], 3, 3, (t, s) => (t > 0.15 && t < 0.4 ? O.wrapD : s > 0.3 ? skin : skinD));
    p.rect(36, 37 + dy, 4, 4, skinD);
    shoulder(28 + dy);
    seg(p, [22, 28 + dy], [27, 38 + dy], 4, 4, () => O.haori);
    fillPoly(p, [[21, 32 + dy], [26, 32 + dy], [26, 43 + dy], [21, 41 + dy]], (x, y) => (y >= 41 + dy ? O.lining : x === 21 ? O.haoriL : O.haori));
    blossom(p, 23, 37 + dy, O.sakura, O.sakuraL, '#d9789f');
    p.rect(26, 37 + dy, 4, 4, O.glove);
  } else shoulder(28 + dy);
  if (!dead) return p.canvas();
  return p.canvas((c) => {
    const [r, g, b] = rgb(c), l = (r + g + b) / 3;
    return hex([l * 0.55 + r * 0.15, l * 0.5 + g * 0.1, l * 0.5 + b * 0.1]);
  });
}

// павшая онна-муся (48×18, мелким пикселем): лежит на хаори, розовые волосы разметались по песку
function onnaLying(look, dead) {
  const p = new Pix(48, 18), O = ONNA;
  // хаори под телом
  fillPoly(p, [[6, 12], [40, 12], [42, 17], [3, 17]], (x, y) => (y === 17 || x <= 4 ? O.lining : (x + y) % 7 === 0 ? O.haoriL : O.haori));
  blossom(p, 14, 15, O.sakura, O.sakuraL, '#d9789f');
  blossom(p, 33, 15, O.sakura, O.sakuraL, '#d9789f');
  // ноги и ступни
  p.rect(32, 6, 12, 4, O.skin);
  p.rect(32, 9, 12, 1, O.skinD);
  p.rect(32, 10, 11, 2, O.skinD);
  const ft = look.feet ? samuraiPlate(look.feet) : null;
  p.rect(43, 3, 3, 7, ft ? ft[0] : O.tabi);
  p.rect(46, 5, 2, 6, O.zori);
  p.rect(43, 10, 3, 2, O.tabi);
  if (look.legs) p.rect(37, 6, 5, 2, samuraiPlate(look.legs)[0]);
  // юбка, оби, повязка на груди
  fillPoly(p, [[23, 4], [31, 3], [34, 13], [22, 13]], (x, y) => (x === 31 || x === 29 ? O.stripe : x % 2 ? O.skirt : O.skirtL));
  p.rect(20, 4, 3, 9, O.obi);
  p.rect(20, 4, 1, 9, O.obiD);
  p.rect(22, 3, 2, 2, O.bow);
  for (let x = 11; x < 20; x++) for (let y = 4; y < 12; y++) p.px(x, y, y <= 8 ? ((x + y) % 4 === 0 ? O.wrapD : O.wrap) : y === 11 ? O.skinD : O.skin);
  if (look.body >= 2) {
    const [m, , mL] = samuraiPlate(look.body);
    p.rect(12, 4, 6, 3, m);
    p.rect(12, 4, 6, 1, mL);
  }
  // голова и волосы веером
  fillPoly(p, [[0, 2], [12, 0], [13, 16], [0, 17]], (x, y) => ((x + y * 2) % 5 === 0 ? O.hairD : (x + y) % 7 === 0 ? O.hairL : O.hair));
  p.ellipse(6, 9, 4.2, 4.6, O.skin, O.skinD, O.skinL);
  p.rect(6, 7, 3, 1, O.lash);
  p.px(8, 6, O.lash);
  p.rect(6, 12, 2, 1, O.lash);
  p.px(9, 9, O.blush);
  p.px(9, 13, O.lip);
  p.rect(2, 5, 3, 9, O.hair);
  p.rect(1, 2, 4, 3, O.ribbon);
  p.rect(1, 3, 2, 1, O.ribbonD);
  if (look.helmet !== 'bare') {
    const [m, , mL] = samuraiPlate(look.head);
    p.rect(3, 6, 2, 7, m);
    p.rect(3, 6, 1, 7, mL);
  }
  if (!dead) return p.canvas();
  return p.canvas((c) => {
    const [r, g, b] = rgb(c), l = (r + g + b) / 3;
    return hex([l * 0.55 + r * 0.15, l * 0.5 + g * 0.1, l * 0.5 + b * 0.1]);
  });
}

// поза: stand, walk1, walk2, sit, kneel, idle (стоит смирно, ноги прямо). Ступни на y = 39, центр x = 12, смотрит вправо
function gladiatorArt(look, pose, dead) {
  if (look.kind === 'onna') return onnaArt(look, pose, dead);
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
  if (look.kind === 'onna') return onnaLying(look, dead);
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

// одноручная катана онна-муся — мелким пикселем, как она сама (k = 0,5): длинный изогнутый клинок цвета редкости,
// светлая режущая кромка с волной закалки, тёмный обух, латунная хабаки, круглая золотая цуба, белая рукоять с тёмными
// ромбами оплётки, тёмная головка и красный шнур с белой кистью
function onnaKatana(tier) {
  const m = BLADES[Math.min(BLADES.length - 1, tier)], mL = darker(m, 1.25), mD = darker(m, 0.72), edge = mix(mL, '#ffffff', 0.45);
  const blade = 40, grip = 9, bx = 7, curve = 3, h = blade + 4 + grip + 2;
  const p = new Pix(bx + 6, h);
  const xAt = (y) => bx - Math.round(curve * ((blade - y) / blade) ** 2);
  p.px(xAt(0) + 1, 0, edge);
  p.px(xAt(1), 1, edge);
  p.px(xAt(1) + 1, 1, mL);
  for (let y = 2; y < blade; y++) {
    const x = xAt(y), wave = (y >> 2) % 2;
    p.px(x - 1, y, mD);
    p.px(x, y, wave ? mL : m);
    p.px(x + 1, y, mL);
    p.px(x + 2, y, edge);
  }
  p.rect(bx - 1, blade, 3, 2, GOLDS[2]);
  p.px(bx + 1, blade, GOLDS[1]);
  p.rect(bx - 1, blade + 1, 3, 1, GOLDS[1]);
  p.rect(bx - 4, blade + 2, 9, 2, GOLDS[1]);
  p.rect(bx - 4, blade + 2, 9, 1, GOLDS[2]);
  p.px(bx - 4, blade + 3, GOLDS[0]);
  p.px(bx + 4, blade + 3, GOLDS[0]);
  // рукоять узкая, в три пикселя: белая оплётка с тёмными ромбами
  for (let y = blade + 4; y < blade + 4 + grip; y++) {
    const k = (y - blade - 4) % 3;
    for (let i = 0; i < 3; i++) p.px(bx - 1 + i, y, i === k || i === 2 - k ? '#2a2530' : i === 2 ? '#cfc7bb' : '#f1ede6');
  }
  p.rect(bx - 1, h - 2, 3, 2, '#2a2530');
  p.px(bx, h - 2, '#4a4452');
  // шнур с кистью у головки рисует draw.js — он висит вниз по физике, а не поворачивается с катаной.
  // pommel — откуда он свисает, от точки хвата, в пикселях рисунка
  // ножны-сая в той же системе координат (на 2 пикселя шире и выше): чёрный лак с бликом, золотой наконечник,
  // роговое устье, красный шнур-сагэо с узлом. В покое катана в них, на бедре; на ударе ножны остаются на месте пустыми
  const o = 2, q = new Pix(bx + 6 + o * 2, blade + 2 + o + 1);
  for (let y = -1; y <= blade + 1; y++) {
    const x = Math.max(xAt(Math.max(0, y)), 1) + o;
    // ширина ровно с клинок (4 пикселя): толще — читается брусом
    for (let i = -1; i <= 2; i++) {
      if (y === -1 && (i === -1 || i === 2)) continue;
      let c = i === -1 ? '#0a080c' : i === 2 ? '#4a3f55' : i === 1 ? '#2a2232' : '#17121c';
      if (y <= 2) c = i === -1 ? GOLDS[0] : i === 2 ? GOLDS[2] : GOLDS[1];
      if (y >= blade) c = i === -1 ? '#1c1418' : i === 2 ? '#6a5658' : '#3a2e32';
      if (y === blade - 1) c = i === -1 ? GOLDS[0] : GOLDS[1];
      if (y >= blade - 10 && y <= blade - 8) c = y === blade - 9 ? '#ff8fb0' : '#c8142f';
      q.px(x + i, y + o, c);
    }
  }
  for (const [x, y] of [[0, 18], [1, 17], [1, 19], [2, 18]]) q.px(xAt(18) + o + x - 1, y + o, '#ff8fb0');
  q.px(xAt(18) + o, 18 + o, '#ffd6e2');
  return { canvas: p.canvas(), px: bx + 0.5, py: blade + 6, k: 1 / HD, pommel: [0, h - blade - 6],
    saya: q.canvas(), sayaPx: bx + 0.5 + o, sayaPy: blade + 6 + o, sayaMouth: blade };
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
  if (type === 'greatsword' && kind === 'onna') return onnaKatana(tier);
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
