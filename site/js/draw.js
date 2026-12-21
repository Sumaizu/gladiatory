import { FLAME, TEAMS, maxHp } from './balance.js';
import { COLUMNS, DUMMIES, FORGE } from './places.js';
import { drawCrowd, paintArenaArt } from './arena.js';
import { tierOf } from './gacha.js';
import { GEM, GEM_CYCLE, GEM_W, GLARE_CYCLE, GLARE_SIZE, HEART_CYCLE, HEART_REDS, HEART_W, SAKURA, SAKURA_CYCLE, SAKURA_W, LIME, LIME_CYCLE, RAINBOW, RAINBOW_CYCLE,
  RAINBOW_W,
  SNOW, SNOW_BEAT, SNOW_CYCLE, STAR_COLORS, starOf } from './stars.js';
import { LION, P, SPRITE, darker, lionSprite, gladiatorSprite, lookOf, lyingSprite, netHandSprite, netOverSprite, netSprite, sandSprite, shieldLookOf, shieldSprite, sodeSprite, strapSprite, weaponSprite } from './art.js';
import { drawDummyArt, paintLudusArt } from './ludus.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';

function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
}

// таблички рисуются чётко поверх пиксельного мира: при закраске фона их только запоминаем
let signs = null;

function plaque(ctx, x, y, text, size = 15, tone = '#6b4426') {
  if (signs) {
    signs.push([x, y, text, size, tone]);
    return;
  }
  ctx.font = '800 ' + size + 'px ' + FONT;
  const w = ctx.measureText(text).width + 22, h = size + 12;
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  roundRect(ctx, x - w / 2 + 2, y - h / 2 + 3, w, h, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  grad.addColorStop(0, shade(tone, 0.18));
  grad.addColorStop(1, shade(tone, -0.18));
  ctx.fillStyle = grad;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = shade(tone, -0.45);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff3dc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

// --- лудус: вид сбоку, как в Domina; текстуры и спрайты — в art.js ---

export function paintLudus(ctx) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const signs = paintLudusArt(ctx);
  ctx.restore();
  return signs;
}

export function drawSigns(ctx, list) {
  for (const [x, y, text, size, tone] of list) plaque(ctx, x, y, text, size, tone);
}

// чучело i — рисуется вперемешку с гладиаторами по глубине (кто ниже на экране, тот ближе)
export function drawDummy(ctx, i, hit) {
  const d = DUMMIES[i];
  drawDummyArt(ctx, d.kind, d.x, d.y, hit || 0);
}

// work — что сейчас делают в кузне (game.forgeNow): пока идёт работа, у наковальни или точила летят искры
export function drawLudusLife(ctx, t, work = null) {
  drawForgeFire(ctx, t);
  if (work && !work.done) drawSparks(ctx, t, work.kind === 'sharpen' ? FORGE.wheel : FORGE.anvil, work.kind === 'sharpen');
  // факелы на колоннах
  for (const cx of COLUMNS.slice(1, -1)) {
    const f = 0.7 + 0.3 * Math.sin(t * 11 + cx);
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(cx + 16, 124, 4, 14);
    ctx.fillRect(cx + 14, 122, 8, 3);
    const tg = ctx.createRadialGradient(cx + 18, 116, 1, cx + 18, 116, 30);
    tg.addColorStop(0, 'rgba(255,200,90,' + (0.55 * f).toFixed(3) + ')');
    tg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(cx - 12, 86, 60, 60);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(cx + 14, 112 - f * 4, 8, 10 + f * 4);
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(cx + 16, 116 - f * 2, 4, 6 + f * 2);
  }
}

// живой огонь в устье горна: мерцающее зарево на стене и полу и пляшущие языки
function drawForgeFire(ctx, t) {
  const { x, y } = FORGE.fire, f = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1);
  const glow = ctx.createRadialGradient(x, y + 6, 4, x, y + 6, 70);
  glow.addColorStop(0, 'rgba(255,170,70,' + (0.45 * f).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 70, y - 64, 140, 140);
  for (let i = 0; i < 6; i++) {
    const h = 6 + 8 * Math.abs(Math.sin(t * (7 + i) + i * 1.7)), fx = x - 10 + i * 4;
    ctx.fillStyle = i % 2 ? '#ffb43c' : '#ffe08a';
    ctx.fillRect(fx, y + 16 - h, 2, h);
  }
}

// искры: от наковальни — веером вверх при каждом ударе, от точила — струёй вбок
function drawSparks(ctx, t, at, grind) {
  for (let i = 0; i < 9; i++) {
    const k = (t * (grind ? 2.6 : 1.8) + i / 9) % 1, a = grind ? 0.2 + (i % 3) * 0.15 : -Math.PI / 2 + (i - 4) * 0.32;
    const r = 6 + k * (grind ? 46 : 30);
    const x = at.x + (grind ? -8 : 0) + Math.cos(grind ? Math.PI + a : a) * r;
    const y = at.y - (grind ? 2 : 6) + Math.sin(a) * r * (grind ? 0.6 : 1) + k * k * 18;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = k < 0.4 ? '#fff2b0' : '#ffb43c';
    ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2);
  }
  ctx.globalAlpha = 1;
}

export function paintArena(ctx) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const people = paintArenaArt(ctx);
  ctx.restore();
  return people;
}

export { drawCrowd };

// --- гладиатор ---

// --- руки: рисуются поверх фигуры от плеча к кисти и двигаются вместе с оружием ---

const lerp = (a, b, k) => a + (b - a) * k;
const at = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
const SHOULDER = { far: [11, 13], near: [15, 13] };
// онна-муся нарисована мелким пикселем и в три четверти, лицом к зрителю: правое плечо — с левого края торса (рука
// в чёрном рукаве, поверх тела, near), левое — с правого края (голая рука, за телом, far)
const ONNA_SHOULDER = { far: [17, 14], near: [11, 14] };

// позы и замахи по ключевым кадрам: [доля анимации, правая кисть (в координатах спрайта: ступни на y = 39, центр
// x = 12, смотрит вправо), наклон оружия (0 — вверх, по часовой — вперёд)]. Первый кадр — поза в покое.
// two — на сколько пикселей вдоль рукояти ниже правой держит левая рука (у двуручного)
const HALF_PI = Math.PI / 2;
export const ANIMS = {
  // гладиус: правой рукой чуть перед собой; удар — с правого плеча наискось вперёд-вниз
  sword: { hit: [[0, [16, 21], 0.55], [0.14, [12, 13], -0.7], [0.3, [22, 20], 2.05], [0.55, [21, 21], 2.2], [1, [16, 21], 0.55]] },
  // двуручный меч: обеими руками перед собой, остриём вперёд-вверх; удар — завести за правое плечо и через верх
  // наискось вниз перед собой
  greatsword: { two: 4, hit: [[0, [18, 23], 0.38], [0.15, [13, 14], -1.15], [0.3, [21, 23], 2.15], [0.6, [21, 24], 2.4],
    [1, [18, 23], 0.38]] },
  // секира: на правом плече; удар — поднять над головой и рубануть сверху вниз
  axe: { two: 4, hit: [[0, [15, 22], -0.78], [0.16, [14, 10], -0.12], [0.3, [21, 22], 1.95], [0.6, [21, 23], 2.1],
    [1, [15, 22], -0.78]] },
  // молот: обеими руками перед грудью, стоит вертикально (голова — перед лицом, не на нём); удар — завести за спину
  // и через верх обрушить вниз перед собой
  hammer: { two: 4, hit: [[0, [18, 24], 0.1], [0.12, [11, 16], -2.55], [0.21, [13, 8], -0.35], [0.3, [21, 23], 1.95],
    [0.62, [21, 24], 2.05], [1, [18, 24], 0.1]] },
  // копьё: правой рукой за середину древка, стоймя; удар — опустить и ткнуть вперёд, выбросив кисть;
  // бросок — рука над головой, отвести назад и метнуть с замахом (копьё вылетает на 0,54 анимации)
  spear: { hit: [[0, [15, 21], 0.12], [0.12, [11, 20], HALF_PI], [0.3, [23, 19], HALF_PI], [0.55, [20, 20], HALF_PI],
    [1, [15, 21], 0.12]],
    throw: [[0, [15, 21], 0.12], [0.22, [11, 7], 1.45], [0.48, [6, 7], 1.3], [0.56, [21, 8], 1.65], [0.8, [20, 16], 1.8],
      [1, [15, 21], 0.12]] },
  // рапира: остриём вперёд-вверх перед собой; удар — отвести кисть и сделать выпад вперёд
  rapier: { hit: [[0, [17, 20], 1.05], [0.14, [12, 19], 1.35], [0.3, [24, 18], HALF_PI], [0.55, [22, 19], HALF_PI],
    [1, [17, 20], 1.05]] },
  // трезубец: за середину древка; удар — снизу вперёд-вверх; выбивая оружие — ткнуть вперёд-вверх и резко рвануть
  // на себя и назад
  trident: { hit: [[0, [15, 21], 0.25], [0.13, [13, 25], 2.25], [0.3, [22, 17], 1.15], [0.55, [21, 18], 1.25],
    [1, [15, 21], 0.25]],
    disarm: [[0, [15, 21], 0.25], [0.18, [22, 15], 1.05], [0.36, [8, 14], -0.65], [0.7, [10, 17], -0.35],
      [1, [15, 21], 0.25]] },
  // одноручная катана онна-муся (двуручный меч по сути, держит одной рукой). Ножны пристёгнуты у пояса и уходят
  // назад-вниз за бедро, кисть на рукояти у пояса (по рисунку автора; первый ключ `hit` — поза ножен, в ракурсе
  // короче — `len`). Атаковала — держит катану наголо (`guard`), 3 с без атак — вкладывает (`sheathe`).
  // Удары только сбоку, без дуг: клинок разворачивается, только когда смотрит на зрителя (короткий в ракурсе).
  // hit — из ножен: выхватить назад вбок, рубануть вперёд, остаться наголо; cut — то же из стойки наголо.
  // Четвёртое число — длина клинка в ракурсе
  katana: {
    hit: [[0, [12, 22.5], 4.07, 0.67], [0.06, [18.4, 17.7], 4.07, 0.67], [0.1, [13, 19], 4.71, 1], [0.18, [9.5, 20.5], 4.71, 1],
      [0.235, [12.5, 20], 4.74, 1], [0.262, [17, 19.5], 4.74, 0.1], [0.268, [18, 19.5], 1.57, 0.1], [0.3, [23, 19], 1.57, 1],
      [0.5, [22, 18.5], 1.6, 1], [0.75, [17, 22], 2.2, 1], [1, [12.5, 25.5], 2.38, 1]],
    cut: [[0, [12.5, 25.5], 2.38, 1], [0.06, [14, 23], 2.38, 0.1], [0.07, [14, 21.5], 4.71, 0.1], [0.18, [9.5, 20.5], 4.71, 1],
      [0.235, [12.5, 20], 4.74, 1], [0.262, [17, 19.5], 4.74, 0.1], [0.268, [18, 19.5], 1.57, 0.1], [0.3, [23, 19], 1.57, 1],
      [0.5, [22, 18.5], 1.6, 1], [0.75, [17, 22], 2.2, 1], [1, [12.5, 25.5], 2.38, 1]],
    // укол (второй обычный удар, чередуется с cut): клинок через зрителя встаёт остриём вперёд, кисть отходит к
    // дальнему бедру — клинок поперёк тела, — и выпад вперёд по прямой; клинок всё время горизонтален
    thrust: [[0, [12.5, 25.5], 2.38, 1], [0.05, [13, 23], 2.38, 0.1], [0.06, [12.5, 22], 1.57, 0.1], [0.18, [9, 19.5], 1.57, 1],
      [0.25, [8.5, 19.5], 1.57, 1], [0.3, [24, 19], 1.57, 1], [0.45, [24, 19], 1.57, 1], [0.7, [19, 21.5], 1.9, 1],
      [1, [12.5, 25.5], 2.38, 1]],
    // крит: долгий замах назад вбок, мгновенный рассекающий удар далеко вперёд со вспышкой-следом (рисует
    // katanaFlash), задержка, затем стряхнуть кровь — клинок через зрителя резко вниз к земле (тибури)
    crit: [[0, [12.5, 25.5], 2.38, 1], [0.05, [13, 23], 2.38, 0.1], [0.06, [12, 22], 4.71, 0.1], [0.16, [8, 20.5], 4.71, 1],
      [0.27, [7.5, 20.5], 4.73, 1], [0.283, [15, 20], 4.73, 0.1], [0.288, [16, 20], 1.57, 0.1], [0.3, [25, 19], 1.57, 1],
      [0.55, [25, 19], 1.57, 1], [0.6, [23, 20], 1.57, 0.1], [0.61, [22, 21], 2.38, 0.1], [0.66, [17, 24], 2.38, 1],
      [0.72, [16, 24.5], 2.38, 1], [1, [12.5, 25.5], 2.38, 1]],
    // из-за плеча (12.12, автор): клинок через зрителя заносится за ближнее плечо остриём назад-вверх, кисть у плеча;
    // рубящий сверху вперёд-вниз по диагонали, кисть уходит низко вперёд
    shoulder: [[0, [12.5, 25.5], 2.38, 1], [0.05, [13, 23], 2.38, 0.1], [0.06, [12, 20], -0.64, 0.1], [0.2, [10, 12.5], -0.64, 0.9],
      [0.24, [9.5, 12], -0.7, 0.9], [0.3, [19, 16], 1.2, 1], [0.4, [21, 22], 2.3, 1], [0.6, [20, 23], 2.35, 1],
      [1, [12.5, 25.5], 2.38, 1]],
    // по диагонали перед собой (12.12, автор): клинок поднимается вперёд-вверх, кисть высоко впереди; рубящий наискось
    // сверху-спереди вниз через себя к дальнему бедру, потом клинок через зрителя возвращается в стойку
    diagonal: [[0, [12.5, 25.5], 2.38, 1], [0.18, [19, 13.5], 0.62, 1], [0.23, [19.5, 13], 0.58, 1], [0.3, [18, 19], 1.9, 1],
      [0.4, [11, 24], 3.6, 1], [0.55, [10.5, 24.5], 3.7, 1], [0.62, [11, 24.5], 3.7, 0.1], [0.63, [12, 25], 2.38, 0.1],
      [0.75, [12.5, 25.5], 2.38, 1], [1, [12.5, 25.5], 2.38, 1]],
    // по диагонали снизу вверх (12.12, автор): клинок через зрителя опускается назад-вниз к дальнему бедру, рубящий
    // снизу наискось вперёд-вверх, кисть уходит высоко вперёд; обратно через зрителя в стойку
    rising: [[0, [12.5, 25.5], 2.38, 1], [0.05, [12.5, 24], 2.38, 0.1], [0.06, [11.5, 23.5], 4.1, 0.1], [0.17, [10, 23], 4.1, 1],
      [0.23, [10.5, 23], 4.05, 1], [0.3, [19, 20], 1.6, 1], [0.4, [21, 13.5], 0.7, 1], [0.55, [21, 13], 0.65, 1],
      [0.62, [19, 16], 0.65, 0.1], [0.63, [16, 21], 2.38, 0.1], [0.75, [12.5, 25.5], 2.38, 1], [1, [12.5, 25.5], 2.38, 1]],
    // второй крит (12.12, автор: «такой же с замахом, с лучом-следом»): долго держит клинок за плечом, мгновенный
    // удар наискось сверху вперёд-вниз — клинок не проходит дугой, разворачивается через зрителя, по линии удара луч
    critShoulder: [[0, [12.5, 25.5], 2.38, 1], [0.05, [13, 23], 2.38, 0.1], [0.06, [12, 20], -0.64, 0.1],
      [0.16, [10, 12.5], -0.64, 0.9], [0.27, [9.5, 12], -0.7, 0.9], [0.283, [14, 15], -0.7, 0.1], [0.288, [15, 16], 2.3, 0.1],
      [0.3, [22, 23], 2.3, 1], [0.55, [22, 23], 2.3, 1], [0.75, [16, 24.5], 2.38, 1], [1, [12.5, 25.5], 2.38, 1]],
    guard: [[0, [12.5, 25.5], 2.38, 1], [1, [12.5, 25.5], 2.38, 1]],
    // вложить: клинок через зрителя разворачивается остриём к устью ножен, ложится на их ось и задвигается вдоль неё
    // (кисть идёт строго по оси ножен — (0,8; −0,6) от позы ножен)
    sheathe: [[0, [12.5, 25.5], 2.38, 1], [0.18, [15, 21.5], 2.38, 0.1], [0.2, [19.5, 16.5], 4.07, 0.1],
      [0.42, [20.8, 15.9], 4.07, 0.67], [0.5, [20.8, 15.9], 4.07, 0.67], [1, [12, 22.5], 4.07, 0.67]],
  free: [[0, [19, 23]], [0.14, [20, 21]], [0.3, [16, 20]], [0.6, [17, 22]], [1, [19, 23]]] },
};
// особые анимации оружия личных скинов: вид вещи (item.skin) и тип → ключ в ANIMS
const SKIN_ANIMS = { 'onna:greatsword': 'katana' };
// бросок сети или мешка — левой рукой: отвести и швырнуть вперёд
const TOSS = [[0, [17, 17]], [0.3, [12, 10]], [0.55, [23, 13]], [1, [17, 17]]];

const ease = (k) => k * k * (3 - 2 * k);
// где кисть и как повёрнуто оружие в долю phase анимации
export function pose(keys, phase) {
  let i = 0;
  while (i < keys.length - 2 && phase > keys[i + 1][0]) i++;
  const [t0, h0, r0, l0 = 1] = keys[i], [t1, h1, r1, l1 = 1] = keys[i + 1];
  const k = ease(Math.max(0, Math.min(1, (phase - t0) / Math.max(1e-6, t1 - t0))));
  return { hand: at(h0, h1, k), turn: r0 === undefined ? 0 : lerp(r0, r1, k), len: lerp(l0, l1, k) };
}

// guard — наруч у плеча, wrist — цвет обмотки у запястья
// bulk — бицепс: у плеча рука на пиксель толще
// band — повязка на плече (бинт онна-муся)
function limb(ctx, from, to, color, guard = null, wrist = null, bulk = false, band = null) {
  const n = Math.max(2, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.5));
  for (let i = 0; i <= n; i++) {
    const k = i / n, big = bulk && k > 0.1 && k < 0.5;
    ctx.fillStyle = wrist && k > 0.6 && k < 0.9 ? wrist : band && k > 0.16 && k < 0.36 ? band
      : guard && k < (wrist ? 0.4 : 0.55) ? guard : color;
    ctx.fillRect(Math.round(lerp(from[0], to[0], k)) - 1, Math.round(lerp(from[1], to[1], k)) - 1, big ? 3 : 2, big ? 3 : 2);
  }
}

// руки онна-муся — мелким пикселем (полпикселя фигурки), как и она сама: рука в три точки толщиной, свет сверху,
// тень снизу; band — бинт на плече, guard — наруч на предплечье
function limbHD(ctx, from, to, color, band = null, guard = null) {
  ctx.save();
  ctx.scale(0.5, 0.5);
  const a = [from[0] * 2, from[1] * 2], b = [to[0] * 2, to[1] * 2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(len * 1.5);
  let nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  if (ny < 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
  const pick = (k) => (band && k > 0.12 && k < 0.36 ? band : guard && k > 0.58 && k < 0.88 ? guard : color);
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, c = pick(k);
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  }
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, c = pick(k);
    // тёмная кромка с обеих сторон — иначе голая рука сливается с кожей тела
    ctx.fillStyle = darker(c, 0.72);
    ctx.fillRect(Math.round(x + nx * 2), Math.round(y + ny * 2), 1, 1);
    ctx.fillStyle = darker(c, 0.84);
    ctx.fillRect(Math.round(x - nx * 2), Math.round(y - ny * 2), 1, 1);
    if (c === band && i % 2) ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 1);
  }
  ctx.restore();
}

function fistHD(ctx, p, color) {
  ctx.save();
  ctx.scale(0.5, 0.5);
  const x = Math.round(p[0] * 2) - 2, y = Math.round(p[1] * 2) - 2;
  ctx.fillStyle = darker(color, 0.7);
  ctx.fillRect(x - 1, y, 6, 4);
  ctx.fillRect(x, y - 1, 4, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 4, 4);
  ctx.fillStyle = darker(color, 1.08);
  ctx.fillRect(x + 1, y, 2, 1);
  ctx.fillStyle = darker(color, 0.8);
  ctx.fillRect(x, y + 3, 4, 1);
  ctx.restore();
}

// катана онна-муся: наголо после атаки, через KATANA_IDLE с без атак — в ножны (за KATANA_SHEATHE с).
// Время атак — по часам отрисовки (drawGladiator), на самой фигуре ничего не хранится; для снимков можно задать
// g.katanaIdle — сколько секунд назад была атака
const KATANA_CRITS = ['crit', 'critShoulder'];
// имя удара по его ключам (для луча крита)
const katanaMove = (keys, anim) => Object.keys(anim).find((k) => anim[k] === keys);
const KATANA_MOVES = ['cut', 'thrust', 'shoulder', 'diagonal', 'rising'];
const KATANA_IDLE = 3, KATANA_SHEATHE = 1, katanaClock = { t: 0 }, katanaState = new WeakMap();
function katanaKeys(g, anim, keys, phase) {
  let st = katanaState.get(g);
  if (!st) katanaState.set(g, st = { last: -1e9, saya: true, swinging: false });
  if (g.katanaIdle !== undefined) st.last = katanaClock.t - g.katanaIdle;
  const idle = katanaClock.t - st.last;
  if (g.swing > 0 && g.anim === 'hit') {
    if (!st.swinging) {
      st.saya = g.katanaIdle !== undefined ? g.katanaIdle >= KATANA_IDLE + KATANA_SHEATHE : idle >= KATANA_IDLE + KATANA_SHEATHE;
      st.n = (st.n || 0) + 1;
      if (g.critSwing) st.c = (st.c || 0) + 1;
    }
    st.swinging = true;
    if (g.katanaIdle === undefined) st.last = katanaClock.t;
    // из ножен — всегда удар из ножен; наголо — крит, иначе обычные по очереди (KATANA_MOVES) (g.katanaMove — для снимков)
    const move = g.katanaMove || (st.saya ? 'hit' : g.critSwing ? KATANA_CRITS[(st.c || 0) % KATANA_CRITS.length] : KATANA_MOVES[st.n % KATANA_MOVES.length]);
    return [anim[move], phase];
  }
  st.swinging = false;
  if (keys !== anim.hit) return [keys, phase];
  if (idle < KATANA_IDLE) return [anim.guard, 0];
  if (idle < KATANA_IDLE + KATANA_SHEATHE) return [anim.sheathe, (idle - KATANA_IDLE) / KATANA_SHEATHE];
  return [anim.hit, 0];
}

// вспышка-след крита онна-муся: тонкий белый луч с розовой каймой по линии удара (from → to, в точках фигуры),
// гаснет за ~0,2 удара
const KATANA_FLASH = { crit: [[-2, 19.5], [36, 19.5]], critShoulder: [[3, 5], [33, 35]] };
function katanaFlash(ctx, phase, [from, to]) {
  if (phase < 0.285 || phase > 0.5) return;
  const a = 1 - (phase - 0.285) / 0.215, L = Math.hypot(to[0] - from[0], to[1] - from[1]);
  ctx.save();
  ctx.translate(from[0], from[1]);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]));
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ff8fb0';
  ctx.fillRect(3, -1, L - 6, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, -0.5, L, 1);
  ctx.globalAlpha = a * 0.6;
  ctx.fillStyle = '#ffd6e2';
  for (const [x, w, y] of [[4, 5, -2.5], [L * 0.35, 7, 1.5], [L * 0.7, 4, -2]]) ctx.fillRect(x, y, w, 0.5);
  ctx.restore();
}

// кисть в перчатке, сжатая на рукояти катаны (мелким пикселем, вдоль рукояти): большой палец сверху у цубы, четыре
// пальца обхватывают рукоять поперёк, между ними тёмные щели, костяшки со светлым бликом, тыльная сторона — к запястью
const GRIP_HAND = [
  '..TTt.',
  'BBFFFK',
  'BBfffk',
  'BBFFFK',
  'BBfffk',
  'BBFFK.',
  '.bb...'];
const GRIP_INK = { T: '#2a2430', t: '#5d5268', B: '#2e2834', b: '#221d27', F: null, f: '#100e13', K: '#6a5e75', k: '#3d3546' };
function gripHand(ctx, hand, turn, color) {
  ctx.save();
  ctx.translate(hand[0], hand[1]);
  ctx.rotate(turn);
  ctx.scale(0.5, 0.5);
  GRIP_HAND.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue;
      ctx.fillStyle = GRIP_INK[row[i]] || color;
      ctx.fillRect(i - 3, j - 3.5, 1, 1);
    }
  });
  ctx.restore();
}

// шнур с белой кистью у головки катаны: висит вниз и отстаёт от движения — конец сносит против скорости головки
// (скорость — по позе чуть раньше в той же анимации), шнур провисает дугой
function katanaCord(ctx, g, anim, keys, phase, art) {
  if (!art.pommel) return;
  const end = (ph) => {
    const { hand, turn, len } = pose(keys, Math.max(0, ph));
    const d = (art.pommel[1] + 0.5) * art.k * len;
    return [hand[0] - Math.sin(turn) * d, hand[1] + Math.cos(turn) * d];
  };
  const p0 = end(phase), prev = end(phase - 0.04);
  const L = 6.5;
  let vx = (p0[0] - prev[0]) * 1.6, vy = (p0[1] - prev[1]) * 1.6;
  if (!(g.swing > 0)) vx = vy = 0;
  let ex = -vx, ey = L - vy;
  const n = Math.hypot(ex, ey) || 1;
  ex = p0[0] + ex / n * L;
  ey = p0[1] + ey / n * L;
  const mx = (p0[0] + ex) / 2 + (ey - p0[1]) * 0.15, my = (p0[1] + ey) / 2 + 0.8;
  ctx.save();
  ctx.scale(0.5, 0.5);
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const x = (u * u * p0[0] + 2 * u * t * mx + t * t * ex) * 2, y = (u * u * p0[1] + 2 * u * t * my + t * t * ey) * 2;
    ctx.fillStyle = i % 3 === 1 ? '#c8142f' : '#ff8fb0';
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  // узел и кисть: висит строго вниз от конца шнура
  const x = Math.round(ex * 2), y = Math.round(ey * 2);
  ctx.fillStyle = '#ef3a52';
  ctx.fillRect(x - 1, y, 2, 1);
  ctx.fillStyle = '#f4f0f2';
  ctx.fillRect(x - 1, y + 1, 2, 3);
  ctx.fillStyle = '#d3cbd4';
  ctx.fillRect(x, y + 1, 1, 3);
  ctx.fillRect(x - 1, y + 4, 1, 1);
  ctx.fillStyle = '#f4f0f2';
  ctx.fillRect(x, y + 4, 1, 1);
  ctx.restore();
}

function fistLow(ctx, p, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 1, 3, 3);
  ctx.fillStyle = darker(color, 0.75);
  ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) + 1, 3, 1);
}

// drill — руки на разминке: [дальняя кисть, ближняя кисть], оружие отложено
// layer — у онна-муся руки в два слоя: 'far' — дальняя рука, рисуется до тела (за ним), 'near' — ближняя, после
function drawArms(ctx, g, look, bob, drill = null, layer = null) {
  // у тёмного лорда руки — рукава, кисти — перчатки (look.arm, look.handFar, look.handNear)
  const onna = look.kind === 'onna';
  // у онна-муся наоборот: ближняя рука (передний слой) — в чёрном рукаве хаори и перчатке, дальняя — голая с бинтом
  let skin = look.arm || look.skin, skinD = look.armFar || darker(skin, 0.8);
  if (onna) [skin, skinD] = [skinD, skin];
  const guard = '#3f3833';
  const glove = onna ? (c) => (c === look.armFar ? look.handFar : c) : (c) => (c === skinD ? look.handFar : look.handNear) || c;
  const fist = onna ? fistHD : fistLow;
  // у онна-муся плечи — по краям торса (она развёрнута к зрителю в три четверти), а не у шеи
  const SH = onna ? ONNA_SHOULDER : SHOULDER;
  // у черепахи на обеих руках у запястья — светлые обмотки, наручи у плеча — только с доспехом от 3 редкости
  // у качка руки голые и с бицепсами, с доспехом от 3 редкости — наручи цвета брони на предплечьях
  // онна-муся: дальняя рука — в широком рукаве хаори (свисает под локтем, с красной подкладкой и сакурой), ближняя —
  // голая, с бинтом на плече и наручем на предплечье с 3 редкости доспеха
  const arm = onna ? (from, to, color, k0 = 0, k1 = 1) => {
    if (color !== look.armFar) {
      limbHD(ctx, from, to, color, look.band, look.armGuard);
      return;
    }
    // рукав хаори — стройный: у плеча уже, к запястью чуть расширяется колоколом; свет по внешней стороне, тень по
    // внутренней, у запястья — красная подкладка и пара лепестков сакуры. Без широких свисающих кусков — они
    // сливались в чёрный квадрат и закрывали тело
    ctx.save();
    ctx.scale(0.5, 0.5);
    const a = [from[0] * 2, from[1] * 2], b = [to[0] * 2, to[1] * 2];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(len * 2);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    // нормаль наружу (от тела — влево на экране)
    let nx = -uy, ny = ux;
    if (nx > 0) { nx = -nx; ny = -ny; }
    for (let i = 0; i <= n; i++) {
      const f = i / n, k = k0 + (k1 - k0) * f, cx = a[0] + (b[0] - a[0]) * f, cy = a[1] + (b[1] - a[1]) * f;
      const half = 1 + (k > 0.55 ? (k - 0.55) * 3.2 : 0);
      for (let d = -Math.ceil(half); d <= Math.ceil(half); d++) {
        const x = Math.round(cx + nx * d), y = Math.round(cy + ny * d);
        const edge = Math.abs(d) >= Math.ceil(half);
        ctx.fillStyle = k > 0.93 ? (d < 0 ? '#8c0c20' : '#b5163a') : edge ? (d > 0 ? '#0c0a0e' : '#55495e') : d < 0 ? '#3a3242' : color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (k0 <= 0.72 && k1 >= 0.72) {
      const f = (0.72 - k0) / (k1 - k0), [px, py] = [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f)];
      ctx.fillStyle = '#f7a6c8';
      ctx.fillRect(px, py, 1, 1);
      ctx.fillRect(px + 1, py + 1, 1, 1);
    }
    ctx.restore();
  } : look.kind === 'jock' || look.kind === 'samurai' || look.kind === 'darklord' || look.kind === 'gachi'
    ? (from, to, color) => limb(ctx, from, to, color, look.armUpper || null, look.armGuard,
      look.kind === 'jock' || look.kind === 'gachi')
    : (from, to, color, cover = null) => limb(ctx, from, to, color, look.wraps ? look.armGuard : cover, look.wraps);
  const length = g.swingMax || 0.3, phase = g.swing > 0 ? 1 - g.swing / length : 0;
  // наплечник самурая висит с ближнего плеча поверх руки, но под оружием: оружие и кисти, что его держат, —
  // поверх наплечника (front — что перерисовать сверху)
  let front = null;
  const sode = () => {
    // у онна-муся кисть с катаной поверх свободной руки: на замахе рука с оружием проходит перед грудью
    if (onna) {
      if (front) front();
      return;
    }
    if (look.kind === 'gachi') ctx.drawImage(strapSprite(look.body), 12, 9);
    else if (!look.sode) return;
    else ctx.drawImage(sodeSprite(look.sode), 13, 10);
    if (front) front();
  };
  // какой слой рисуем: у онна-муся дальняя рука — до тела, остальное — после
  const far = !onna || layer !== 'near', near = !onna || layer !== 'far';
  ctx.save();
  ctx.translate(-SPRITE.x, -SPRITE.foot - bob);
  // у онна-муся дальняя (голая) рука — с правого края торса: ей достаётся правая из двух кистей
  if (drill && onna) drill = [drill[1], drill[0]];
  if (drill) {
    if (far) {
      arm(SH.far, drill[0], skinD);
      fist(ctx, drill[0], glove(skinD));
    }
    if (near) {
      arm(SH.near, drill[1], skin);
      fist(ctx, drill[1], glove(skin));
      sode();
    }
    ctx.restore();
    return;
  }
  // что в руке: оружие; после броска копья (рука ещё доводит замах) — пустая рука по кадрам копья
  const type = g.weapon ? g.weapon.type : g.swing > 0 && g.anim === 'throw' ? 'spear' : 'fists';
  if (type === 'fists') {
    // кулаки: дальний чуть выше, ближний ниже; бьют по очереди
    const swing = g.swing > 0 && g.anim === 'hit' ? Math.sin(phase * Math.PI) : 0;
    const jab = (g.jab || 0) % 2;
    let farHand = jab === 0 ? at([16, 14], [23, 13], swing) : [16, 14];
    let nearHand = jab === 1 ? at([18, 17], [24, 15], swing) : [18, 17];
    if (onna) [farHand, nearHand] = [nearHand, farHand];
    if (far) {
      arm(SH.far, farHand, skinD);
      fist(ctx, farHand, glove(skinD));
    }
    if (near) {
      arm(SH.near, nearHand, skin);
      fist(ctx, nearHand, glove(skin));
      sode();
    }
    ctx.restore();
    return;
  }
  const anim = ANIMS[g.weapon && SKIN_ANIMS[g.weapon.skin + ':' + type]] || ANIMS[type] || ANIMS.sword;
  let keys = g.swing > 0 && anim[g.anim] && (g.animType || type) === type ? anim[g.anim] : anim.hit;
  let animPhase = g.swing > 0 && keys !== anim.hit || g.anim === 'hit' ? phase : 0;
  if (onna && anim === ANIMS.katana) [keys, animPhase] = katanaKeys(g, anim, keys, animPhase);
  const { hand: hand0, turn, len } = pose(keys, animPhase);
  // у онна-муся кисть без округления — иначе клинок, вдвигаемый в ножны, сходит с их оси
  const hand = hand0;
  const weaponAt = () => {
    if (!g.weapon) return;
    const art = weaponSprite(type, tierOf(g.weapon), g.weapon.skin);
    ctx.save();
    ctx.translate(onna ? hand[0] : Math.round(hand[0]), onna ? hand[1] : Math.round(hand[1]));
    ctx.rotate(turn);
    // в ракурсе (клинок на зрителя) сжимается и изгиб — иначе короткий изогнутый клинок торчит вбок крючком
    ctx.scale(art.k * Math.min(1, len * 2.5), art.k * len);
    // световой меч: клинок сияет своим цветом, рукоять — без ореола
    if (art.blade) {
      ctx.save();
      ctx.shadowColor = art.glow;
      ctx.shadowBlur = 9;
      ctx.drawImage(art.blade, -art.px, -art.py);
      ctx.restore();
    }
    ctx.drawImage(art.canvas, -art.px, -art.py);
    ctx.restore();
  };
  // ножны онна-муся: всегда на бедре в позе первого ключа удара; поверх клинка — в покое катана в них
  const sayaAt = () => {
    const art = weaponSprite(type, tierOf(g.weapon), g.weapon.skin), [, at, rot, len] = anim.hit[0];
    if (!art.saya) return;
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate(rot);
    ctx.scale(art.k, art.k * len);
    ctx.drawImage(art.saya, -art.sayaPx, -art.sayaPy);
    ctx.restore();
  };
  if (onna && anim === ANIMS.katana) {
    // правая рука — главная: в чёрном рукаве и перчатке, с ближнего плеча, поверх тела, рубит катаной; левая — голая
    // с бинтом, вспомогательная: с дальнего плеча, за телом, на ударе уходит назад для равновесия (автор)
    if (far) {
      const free = pose(anim.free, g.swing > 0 && g.anim === 'hit' ? phase : 0).hand;
      arm(SH.far, free, skinD);
      fist(ctx, free, skinD);
    }
    if (near) {
      // рука с катаной сгибается в локте наружу (влево), если кисть ближе вытянутой руки — у ножен локоть сбоку
      const L = 5.4, d = Math.hypot(hand[0] - SH.near[0], hand[1] - SH.near[1]);
      if (d < 2 * L) {
        const ux = (hand[0] - SH.near[0]) / d, uy = (hand[1] - SH.near[1]) / d, h = Math.sqrt(L * L - d * d / 4);
        let nx = -uy, ny = ux;
        if (nx > 0) { nx = -nx; ny = -ny; }
        const elbow = [(SH.near[0] + hand[0]) / 2 + nx * h, (SH.near[1] + hand[1]) / 2 + ny * h];
        arm(SH.near, elbow, skin, 0, 0.5);
        arm(elbow, hand, skin, 0.5, 1);
      } else arm(SH.near, hand, skin);
      // клинок внутри ножен не рисуется вовсе (вырезаем полосу ножен до устья): изогнутый клинок, вдвигаемый по
      // прямой, иначе чуть выглядывал из-под ножен
      const art = weaponSprite(type, tierOf(g.weapon), g.weapon.skin), [, at, rot, slen] = anim.hit[0];
      ctx.save();
      // только когда клинок входит в ножны или выходит из них — иначе резало бы удары, проходящие над ножнами
      if (art.saya && (keys === anim.sheathe || keys === anim.hit && animPhase < 0.1)) {
        ctx.beginPath();
        ctx.rect(-200, -200, 400, 400);
        ctx.save();
        ctx.translate(at[0], at[1]);
        ctx.rotate(rot);
        ctx.scale(art.k, art.k * slen);
        ctx.rect(-art.sayaPx, -art.sayaPy - 4, art.saya.width, art.sayaPy - art.py + art.sayaMouth + 4);
        ctx.restore();
        ctx.clip('evenodd');
      }
      weaponAt();
      ctx.restore();
      if (g.critSwing && g.swing > 0 && g.anim === 'hit' && KATANA_FLASH[katanaMove(keys, anim)]) katanaFlash(ctx, animPhase, KATANA_FLASH[katanaMove(keys, anim)]);
      sayaAt();
      katanaCord(ctx, g, anim, keys, animPhase, weaponSprite(type, tierOf(g.weapon), g.weapon.skin));
      gripHand(ctx, hand, turn, look.handFar);
    }
    ctx.restore();
    return;
  }
  if (onna && !near) {
    // чужое оружие — в дальней руке; в слое 'far' только сама рука, оружие и кулак — поверх тела
    arm(SH.far, hand, skinD);
    ctx.restore();
    return;
  }
  if (anim.two) {
    // двуручное — обеими руками: правая у гарды, левая ниже по рукояти
    const low = [hand[0] - Math.sin(turn) * anim.two, hand[1] + Math.cos(turn) * anim.two];
    if (far) {
      arm(SH.far, hand, skinD, guard);
      fist(ctx, hand, glove(skinD));
    }
    weaponAt();
    arm(SH.near, low, skin);
    fist(ctx, low, glove(skin));
    front = () => {
      weaponAt();
      fist(ctx, hand, glove(skinD));
      fist(ctx, low, glove(skin));
    };
    sode();
    ctx.restore();
    return;
  }
  if (far) arm(SH.far, hand, skinD, guard);
  weaponAt();
  fist(ctx, hand, glove(skinD));
  front = () => {
    weaponAt();
    fist(ctx, hand, glove(skinD));
  };
  // левая рука: щит, моток сети, мешок или пустая у груди; бросая сеть или мешок — замах вперёд
  const tossing = g.swing > 0 && g.anim === 'toss';
  const rest = tossing ? pose(TOSS, phase).hand : anim.free ? pose(anim.free, g.swing > 0 && g.anim === 'hit' ? phase : 0).hand : null;
  if (look.shield !== 'none') {
    const pos = [17 + (g.swing > 0 && g.anim === 'hit' ? Math.sin(phase * Math.PI) : 0), 17];
    arm(SH.near, pos, skin);
    const art = shieldSprite(look.shield, look.design, look.color);
    ctx.drawImage(art, Math.round(pos[0] - art.width / 2 + 1), Math.round(pos[1] - art.height / 2));
  } else if (look.net && !tossing) {
    const pos = [17, 16];
    arm(SH.near, pos, skin);
    ctx.drawImage(netHandSprite(), Math.round(pos[0]) - 4, Math.round(pos[1]) - 1);
    fist(ctx, pos, glove(skin));
  } else if (look.sand && !tossing) {
    const pos = [17, 18];
    arm(SH.near, pos, skin);
    ctx.drawImage(sandSprite(), Math.round(pos[0]) - 4, Math.round(pos[1]) - 1);
    fist(ctx, pos, glove(skin));
  } else {
    const pos = rest || [17, 17];
    arm(SH.near, pos, skin);
    fist(ctx, pos, glove(skin));
  }
  sode();
  ctx.restore();
}

function drawLion(ctx, g, t) {
  const dead = g.fate !== 'fight';
  const frame = dead ? 'dead' : g.swing > 0 ? 'pounce' : g.walking ? (Math.sin(t * 9 + g.x) > 0 ? 'walk1' : 'walk2') : 'stand';
  // лев в высоком разрешении: пиксель рисунка — пиксель поля
  const x = Math.round(g.x), y = Math.round(g.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(60,35,15,.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 40, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale((g.face < 0 ? -1 : 1) * LION.scale, LION.scale);
  ctx.drawImage(lionSprite(frame), -LION.x, -LION.foot);
  ctx.restore();
}

export function drawGladiator(ctx, g, t, scene) {
  katanaClock.t = t;
  if (g.lion) {
    drawLion(ctx, g, t);
    if (scene === 'arena') drawStatus(ctx, g, t);
    return;
  }
  const fate = scene === 'arena' ? g.fate : null;
  const pose = scene === 'ludus' && !g.walking ? g.pose : null;
  const lying = fate === 'down' || fate === 'dead';
  const seed = hashOf(g.login);
  const look = lookOf(g, seed);
  let frame = 'stand';
  // отдыхает у стены (на трибуне не хватило места) — стоит смирно: ноги прямо, руки опущены вдоль тела
  const resting = scene === 'ludus' && !g.walking && g.place === 'rest' && pose !== 'sit';
  if (pose === 'sit') frame = 'sit';
  else if (resting) frame = 'idle';
  else if (g.walking && !lying) frame = Math.sin(t * 10 + seed) > 0 ? 'walk1' : 'walk2';
  // разминка на песке: бег на месте, прыжки, приседания, прыжки «звёздочкой»
  let lift = 0, hands = resting ? [[11, 25], [15, 25]] : null;
  // триумф парагона: вскидывает руки и подпрыгивает
  if (scene === 'arena' && g.triumph && g.fate === 'fight') {
    const s = Math.sin(t * 7);
    lift = s > 0 ? Math.round(s * 5) : 0;
    hands = [[7, 3], [19, 3]];
  }
  const drill = scene === 'ludus' && !g.walking && !lying && g.place === 'train' ? g.drill : null;
  if (drill) {
    const k = t + (seed % 97) / 13;
    if (drill === 'run') {
      const s = Math.sin(k * 15);
      frame = s > 0 ? 'walk1' : 'walk2';
      lift = s > 0 ? 1 : 0;
      hands = s > 0 ? [[15, 19], [10, 20]] : [[9, 20], [16, 19]];
    } else if (drill === 'jump') {
      const s = Math.sin(k * 5.5);
      lift = s > 0 ? Math.round(s * 7) : 0;
      hands = lift > 3 ? [[10, 3], [17, 3]] : [[13, 22], [17, 22]];
    } else if (drill === 'squat') {
      frame = Math.sin(k * 3.6) > 0 ? 'kneel' : 'stand';
      lift = frame === 'kneel' ? -7 : 0;
      hands = [[21, 15], [22, 17]];
    } else {
      const s = Math.sin(k * 6.5);
      lift = s > 0 ? 1 : 0;
      hands = s > 0 ? [[7, 4], [19, 4]] : [[11, 23], [16, 23]];
    }
  }
  const sprite = gladiatorSprite(look, frame, fate === 'dead', g.flash > 0.08 && !lying);
  const x = Math.round(g.x / P) * P, y = Math.round(g.y / P) * P;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(P, P);
  // тень на земле
  ctx.fillStyle = 'rgba(30,15,8,.3)';
  ctx.fillRect(lying ? -16 : -8, -1, lying ? 32 : 16, 3);
  if (fate === 'dead') {
    ctx.fillStyle = '#7a1414';
    ctx.fillRect(-12, -1, 22, 4);
    ctx.fillRect(-9, 3, 14, 1);
  }
  if (lying) {
    // павший на арене — как упал
    if (g.face < 0) ctx.scale(-1, 1);
    const body = lyingSprite(look, fate === 'dead');
    ctx.drawImage(body, -12, -8, 24, body.height * 24 / body.width);
    ctx.restore();
    return;
  }
  ctx.scale(g.face < 0 ? -1 : 1, 1);
  const bob = g.walking ? (frame === 'walk1' ? 1 : 0) : Math.max(0, lift);
  // у присевшего тело ниже на 7 пикселей — руки тоже
  const arms = frame === 'stand' || frame === 'walk1' || frame === 'walk2' || hands;
  // у онна-муся дальняя рука — за телом: рисуется до него (в белом силуэте удара — всё поверх, как у всех)
  const split = look.kind === 'onna' && !(g.flash > 0.08);
  if (arms && split) drawArms(ctx, g, look, hands ? lift : bob, hands, 'far');
  ctx.drawImage(sprite, -SPRITE.x, -SPRITE.foot - bob, SPRITE.w, SPRITE.h);
  if (arms) drawArms(ctx, g, look, hands ? lift : bob, hands, split ? 'near' : null);
  ctx.restore();
  if (scene === 'arena' && g.stunT > 0 && g.fate === 'fight' && !g.dazed) {
    // накинутая сеть
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(P, P);
    ctx.drawImage(netOverSprite(), -13, -41);
    ctx.restore();
  }
  if (scene === 'arena') drawStatus(ctx, g, t);
  if (g.amulet && !g.lion && !(scene === 'arena' && (g.doomed || g.fate && g.fate !== 'fight'))) drawAmuletSparks(ctx, x, y, t, hashOf(g.login));
}

// у головы: оглушённый молотом — звёздочки по кругу; ослеплённый песком — песчаная пелена на глазах
// и песчинки, вьющиеся вокруг головы (к концу слепоты тают)
const DUST = ['#f3e2b3', '#e2c690', '#c49a58'];
function drawStatus(ctx, g, t) {
  if (g.fate !== 'fight') return;
  const face = g.face < 0 ? -1 : 1;
  const x = Math.round(g.x / P) * P, y = Math.round(g.y / P) * P;
  if (g.stunT > 0 && g.dazed) {
    ctx.save();
    ctx.translate(x + (g.lion ? face * 30 : 0), y - (g.lion ? 50 : 70));
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * 2.09, sx = Math.round(Math.cos(a) * 9), sy = Math.round(Math.sin(a) * 3);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(sx - 3, sy - 1, 6, 2);
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
    ctx.restore();
  }
  if (g.blindT > 0) {
    ctx.save();
    // глаза: у человека — на голове, у льва — на морде впереди
    const hx = x + (g.lion ? face * 34 : face * 2), hy = y - (g.lion ? 40 : 58);
    // глаза запорошены: голову окутывает облако бурой пыли, в нём клубится светлая дымка, вокруг вьётся песок
    const fade = Math.min(1, g.blindT * 1.5);
    const haze = ctx.createRadialGradient(hx, hy - 2, 2, hx, hy - 2, 22);
    haze.addColorStop(0, 'rgba(150,108,58,' + (0.6 * fade).toFixed(3) + ')');
    haze.addColorStop(0.6, 'rgba(160,118,66,' + (0.35 * fade).toFixed(3) + ')');
    haze.addColorStop(1, 'rgba(170,130,80,0)');
    ctx.fillStyle = haze;
    ctx.beginPath();
    ctx.ellipse(hx, hy - 2, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = t * 1.6 + i * 1.05, r = 6 + 4 * Math.sin(t * 2.3 + i);
      ctx.fillStyle = 'rgba(236,214,170,' + (0.4 * fade).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(a) * r, hy - 2 + Math.sin(a) * r * 0.6, 2.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    // песчинки кружат вокруг головы
    ctx.globalAlpha = fade;
    for (let i = 0; i < 10; i++) {
      const a = t * 4 + i * 0.63, r = 16 + Math.sin(t * 3 + i) * 2, dark = i % 2 === 0;
      ctx.fillStyle = dark ? '#5a3a22' : '#fff3cf';
      ctx.fillRect(Math.round(hx + Math.cos(a) * r) - 1, Math.round(hy - 2 + Math.sin(a) * r * 0.45) - 1, 2, 2);
    }
    ctx.restore();
  }
}

// божественный амулет (второй шанс): возле гладиатора парит красный кристаллик — медленно облетает его на уровне
// плеч, покачивается, мерцает; за спиной бледнее
const CRYSTAL = ['..#..', '.#o#.', '#oO##', '#o###', '##*##', '.###.', '..#..'];
function drawAmuletSparks(ctx, x, y, t, seed) {
  const phase = t * 1.4 + (seed % 100) / 16, behind = Math.sin(phase) < 0;
  const cx = Math.round((x + Math.cos(phase) * 20) / 2) * 2;
  const cy = Math.round((y - 50 + Math.sin(phase) * 5 + Math.sin(t * 3.1 + seed) * 3) / 2) * 2;
  ctx.save();
  ctx.globalAlpha = behind ? 0.55 : 1;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 12);
  glow.addColorStop(0, 'rgba(255,70,80,.45)');
  glow.addColorStop(1, 'rgba(255,40,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 12, cy - 12, 24, 24);
  const twinkle = Math.sin(t * 5 + seed) > 0.6;
  CRYSTAL.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '.') continue;
      ctx.fillStyle = c === 'O' ? (twinkle ? '#ffffff' : '#ffd0d4') : c === 'o' ? '#ff6b74' : c === '*' ? '#8a0f1c' : j > 4 ? '#a8121f' : '#e0202f';
      ctx.fillRect(cx - 5 + i * 2, cy - 7 + j * 2, 2, 2);
    }
  });
  ctx.restore();
}

// что лежит на песке: оружие плашмя, щиты, сети и мешки — рисуется до бойцов, под ногами у всех
export function drawGround(ctx, game) {
  for (const it of game.ground || []) {
    ctx.save();
    ctx.translate(Math.round(it.x / P) * P, Math.round(it.y / P) * P);
    ctx.scale(P, P);
    ctx.fillStyle = 'rgba(30,15,8,.25)';
    if (it.kind === 'weapon') {
      // световой меч на песке выключен — лежит одна рукоять
      const art = weaponSprite(it.item.type, tierOf(it.item), it.item.skin), img = art.hilt || art.canvas;
      const h = img.height * art.k;
      ctx.fillRect(-Math.round(h / 2), 0, Math.round(h), 2);
      ctx.rotate(Math.PI / 2);
      ctx.scale(art.k, art.k);
      ctx.drawImage(img, -img.width / 2, -img.height / 2 - (art.hilt ? 1 : 4));
    } else if (it.kind === 'shield') {
      const owner = game.members.get(it.owner) || { login: it.owner, color: '#8a7a66' };
      const look = shieldLookOf(owner, hashOf(owner.login)), art = shieldSprite(look.shape, look.design, look.color);
      ctx.fillRect(-Math.round(art.width / 2), 1, art.width, 2);
      ctx.scale(1, 0.6);
      ctx.drawImage(art, -Math.round(art.width / 2), -art.height + 2);
    } else if (it.kind === 'net') {
      ctx.scale(1, 0.55);
      ctx.drawImage(netSprite(), -10, -16);
    } else {
      ctx.fillRect(-4, 0, 8, 2);
      ctx.drawImage(sandSprite(), -4, -7);
    }
    ctx.restore();
  }
}

// что летит: копья, сети, мешки, выбитое оружие, камни — поверх бойцов
export function drawThrown(ctx, game) {
  for (const p of game.projectiles || []) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(P, P);
    if (p.kind === 'spear') {
      const art = weaponSprite(p.item ? p.item.type : 'spear', tierOf(p.item), p.item && p.item.skin);
      ctx.rotate(p.angle + Math.PI / 2);
      ctx.scale(art.k, art.k);
      ctx.drawImage(art.canvas, -art.px, -art.canvas.height / 2);
    } else if (p.kind === 'fling') {
      // выбитое оружие кувыркается в полёте
      const art = weaponSprite(p.item.type, tierOf(p.item), p.item.skin);
      ctx.rotate(p.x * 0.08);
      ctx.scale(art.k, art.k);
      if (art.blade) {
        ctx.save();
        ctx.shadowColor = art.glow;
        ctx.shadowBlur = 9;
        ctx.drawImage(art.blade, -art.px, -art.canvas.height / 2);
        ctx.restore();
      }
      ctx.drawImage(art.canvas, -art.px, -art.canvas.height / 2);
    } else if (p.kind === 'sand') {
      ctx.rotate(p.x * 0.06);
      ctx.drawImage(sandSprite(), -4, -4);
    } else if (p.kind === 'rock') {
      // камень с трибун: серый, с бликом и тенью, кувыркается
      ctx.rotate(p.x * 0.07);
      ctx.fillStyle = '#4a4540';
      ctx.fillRect(-3, -2, 6, 5);
      ctx.fillStyle = '#7a736a';
      ctx.fillRect(-3, -3, 5, 4);
      ctx.fillStyle = '#a8a094';
      ctx.fillRect(-2, -3, 2, 1);
    } else {
      ctx.rotate(p.x * 0.05);
      ctx.drawImage(netSprite(), -8, -8);
    }
    ctx.restore();
  }
}

// mark — номер бойца на дуэли ({ n, color }): цветной значок с цифрой слева на той же плашке, что и ник, — ничего не
// висит отдельно над головой и не закрывает соседей
export function drawLabel(ctx, g, scene, highlight, mark = null) {
  const fate = scene === 'arena' ? g.fate : null;
  const pose = scene === 'ludus' && !g.walking ? g.pose : null;
  // на арене у лежачих ни имени, ни здоровья — только у тех, кто ещё дерётся
  if (fate && fate !== 'fight') return;
  const lying = fate === 'down' || fate === 'dead';
  const top = g.y - (g.lion ? (fate === 'fight' ? 70 : 40) : lying ? 26 : pose === 'sit' ? 64 : 86);
  // у отдыхающих (на трибуне и у стены) подписей нет, кроме того, чью карточку открыли; имя видно у тех, кто ходит и
  // тренируется
  const resting = scene === 'ludus' && !g.walking && g.place === 'rest';
  if ((pose || resting) && !highlight) return;
  // уровень над головой не пишем — он есть в списке гладиаторов; ник цветом из твича
  ctx.font = '700 12px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const nameW = ctx.measureText(g.name).width, badge = mark ? 18 : 0;
  const left = g.x - (nameW + 10 + badge) / 2, x0 = left + badge + 5, cx = x0 + nameW / 2;
  ctx.fillStyle = highlight ? 'rgba(255,205,56,.92)' : 'rgba(20,16,30,.72)';
  roundRect(ctx, left, top - 12, nameW + 10 + badge, 16, 6);
  ctx.fill();
  if (mark) {
    ctx.fillStyle = mark.color;
    roundRect(ctx, left, top - 12, 16, 16, 6);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,243,220,.9)';
    ctx.stroke();
    ctx.font = '900 12px ' + FONT;
    ctx.fillStyle = '#fff';
    ctx.fillText(String(mark.n), left + 8, top + 1);
    ctx.font = '700 12px ' + FONT;
  }
  // в стенке на стенку ник — цвета команды
  const team = fate && g.team ? TEAMS.colors[g.team] : null;
  const star = fate === 'dead' || g.lion || team ? null : starOf(g.login);
  ctx.fillStyle = team || (star ? starPaint(ctx, star, x0, nameW, top - 3)
    : fate === 'dead' ? '#c9c2b8' : g.color || '#fff');
  if (highlight && fate !== 'dead') {
    // на жёлтой подложке выбранного светлые ники теряются — даём им тёмный контур
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20,16,30,.85)';
    ctx.strokeText(g.name, cx, top + 1);
  }
  if (star === 'rainbow' || star === 'gem' || star === 'glare' || star === 'heart' || star === 'snow'
    || star === 'sakura' || star === 'lime' || star === 'mandarin') {
    // подсветка — размытая копия ника под ним, каждая буква светится своим цветом
    ctx.save();
    ctx.filter = 'blur(1.2px)';
    ctx.globalAlpha = 0.9;
    ctx.fillText(g.name, cx, top + 1);
    ctx.restore();
  }
  ctx.fillText(g.name, cx, top + 1);
  if (star === 'rainbow' || star === 'glare' || star === 'heart' || star === 'snow' || star === 'sakura'
    || star === 'lime' || star === 'mandarin') {
    drawGloss(ctx, g.name, cx, top + 1, GLOSS.rainbow);
  }
  if (star === 'gem') gemShine(ctx, g.name, cx, top + 1, x0, nameW);
  // красный череп (убил насмерть) — слева от плашки, огонёк (серия без падений) — справа
  if (!g.lion && g.skull > 0) drawSkull(ctx, left - 14, top - 11);
  if (!g.lion && (g.streak || 0) >= FLAME.streak) drawFlame(ctx, left + nameW + 10 + badge + 4, top - 12, Date.now() / 1000);
  // здоровье — только в бою
  if (fate === 'dead' || scene !== 'arena') return;
  hpBar(ctx, g.x, top + 6, 28, g.hp / maxHp(g));
}

// красный череп 6×7 пикселей (по 2): лоб, глазницы, нос, зубы
function drawSkull(ctx, x, y) {
  const rows = ['.####.', '######', '#o##o#', '#o##o#', '###o##', '.####.', '.#.#.#'];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue;
      ctx.fillStyle = row[i] === 'o' ? '#2a0a0a' : j < 2 ? '#ff6b5e' : '#e0352a';
      ctx.fillRect(x + i * 2, y + j * 2, 2, 2);
    }
  });
}

// огонёк: язычок пламени, мерцает
function drawFlame(ctx, x, y, t) {
  const f = Math.sin(t * 9 + x) > 0 ? 1 : 0;
  const rows = f ? ['..#...', '..##..', '.###..', '.####.', '##o##.', '#ooo##', '.###o.', '..##..']
    : ['...#..', '..##..', '..###.', '.####.', '.##o##', '##ooo#', '.o###.', '..##..'];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue;
      ctx.fillStyle = row[i] === 'o' ? '#ffe08a' : j < 3 ? '#ff9a3c' : '#ff5a1f';
      ctx.fillRect(x + i * 2, y + j * 2, 2, 2);
    }
  });
}

// полоска здоровья: тонкая, с закруглёнными краями, на тёмной подложке
function hpBar(ctx, cx, y, w, part) {
  part = Math.max(0, Math.min(1, part));
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(20,16,30,.8)';
  roundRect(ctx, x - 1, y - 1, w + 2, 5, 2.5);
  ctx.fill();
  if (part <= 0) return;
  ctx.fillStyle = part > 0.5 ? '#4ade80' : part > 0.25 ? '#fbbf24' : '#f87171';
  roundRect(ctx, x, y, Math.max(3, w * part), 3, 1.5);
  ctx.fill();
}

// значение по ключевым точкам цикла блика Renozis, между точками — по прямой
function glareAt(keys) {
  const t = (Date.now() % GLARE_CYCLE) / GLARE_CYCLE;
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [t0, a] = keys[i - 1], [t1, b] = keys[i];
  return a + (b - a) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
}

// глянец поверх ника: светлый верх букв, резкая граница чуть ниже середины, глубокий низ — как в CSS
const GLOSS = {
  rainbow: ['rgba(255,255,255,.35)', 'rgba(255,255,255,.12)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.3)'],
  gem: ['rgba(255,255,255,.45)', 'rgba(255,255,255,.18)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.3)'],
};

function drawGloss(ctx, name, cx, baseline, [top, upper, lower, bottom]) {
  const gloss = ctx.createLinearGradient(0, baseline - 12, 0, baseline + 4);
  gloss.addColorStop(0, top);
  gloss.addColorStop(0.54, upper);
  gloss.addColorStop(0.56, lower);
  gloss.addColorStop(1, bottom);
  ctx.fillStyle = gloss;
  ctx.fillText(name, cx, baseline);
}

// поверх переливов sulffur_ — глянец и белый блик, что раз за цикл проходит по нику
function gemShine(ctx, name, cx, baseline, x, w) {
  drawGloss(ctx, name, cx, baseline, GLOSS.gem);
  const at = x - 150 + 600 * ((Date.now() % GEM_CYCLE) / GEM_CYCLE);
  if (at < x - 20 || at > x + w + 20) return;
  const shine = ctx.createLinearGradient(at - 18, 0, at + 18, 0);
  shine.addColorStop(0, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,.95)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillText(name, cx, baseline);
}

// ники стримеров на холсте — та же радуга, тот же снежный блик, раскалённая середина и переливы, что в CSS
function starPaint(ctx, star, x, w, y) {
  const now = Date.now();
  if (star === 'rainbow') {
    const shift = (now % RAINBOW_CYCLE) / RAINBOW_CYCLE * RAINBOW_W;
    const from = x - RAINBOW_W + shift, bands = Math.ceil(w / RAINBOW_W) + 1, last = RAINBOW.length - 1;
    const grad = ctx.createLinearGradient(from, 0, from + RAINBOW_W * bands, 0);
    for (let b = 0; b < bands; b++) RAINBOW.forEach((color, i) => grad.addColorStop((b + i / last) / bands, color));
    return grad;
  }
  if (star === 'snow') {
    // ледяной голубой, светлее к середине; сердцебиение — две вспышки яркости и пауза
    const t = (now % SNOW_CYCLE) / SNOW_CYCLE;
    let i = 1;
    while (i < SNOW_BEAT.length - 1 && SNOW_BEAT[i][0] < t) i++;
    const [t0, a] = SNOW_BEAT[i - 1], [t1, b] = SNOW_BEAT[i], k = a + (b - a) * Math.min(1, (t - t0) / (t1 - t0));
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, darker(SNOW[0], k));
    grad.addColorStop(0.5, darker(SNOW[1], k));
    grad.addColorStop(1, darker(SNOW[0], k));
    return grad;
  }
  if (star === 'sakura') {
    const from = x - SAKURA_W + ((now % SAKURA_CYCLE) / SAKURA_CYCLE) * SAKURA_W, bands = Math.ceil(w / SAKURA_W) + 1;
    const last = SAKURA.length - 1, grad = ctx.createLinearGradient(from, 0, from + SAKURA_W * bands, 0);
    for (let b = 0; b < bands; b++) SAKURA.forEach((color, i) => grad.addColorStop((b + i / last) / bands, color));
    return grad;
  }
  if (star === 'lime') {
    const p = Math.min(1, (now % LIME_CYCLE) / LIME_CYCLE / 0.7), at = x - w / 2 + p * p * (3 - 2 * p) * 2 * w;
    const grad = ctx.createLinearGradient(at - 0.36 * w, 0, at + 0.36 * w, 0);
    [[0, 0], [0.375, 1], [0.5, 2], [0.625, 1], [1, 0]].forEach(([stop, i]) => grad.addColorStop(stop, LIME[i]));
    return grad;
  }
  if (star === 'heart') {
    const from = x - HEART_W + ((now % HEART_CYCLE) / HEART_CYCLE) * HEART_W, bands = Math.ceil(w / HEART_W) + 1;
    const last = HEART_REDS.length - 1, grad = ctx.createLinearGradient(from, 0, from + HEART_W * bands, 0);
    for (let b = 0; b < bands; b++) HEART_REDS.forEach((color, i) => grad.addColorStop((b + i / last) / bands, color));
    return grad;
  }
  if (star === 'gem') {
    const from = x - GEM_W + ((now % GEM_CYCLE) / GEM_CYCLE) * GEM_W, bands = Math.ceil(w / GEM_W) + 1;
    const grad = ctx.createLinearGradient(from, 0, from + GEM_W * bands, 0);
    for (let b = 0; b < bands; b++) GEM.forEach(([at, color]) => grad.addColorStop((b + at) / bands, color));
    return grad;
  }
  if (star === 'glare') {
    // красный ник, середина то разгорается добела почти на весь ник, то сжимается
    const r = Math.max(1, (w * glareAt(GLARE_SIZE)) / 2);
    const grad = ctx.createRadialGradient(x + w / 2, y, 0, x + w / 2, y, r);
    grad.addColorStop(0.3, '#ffffff');
    grad.addColorStop(0.5, '#ffc2c2');
    grad.addColorStop(0.9, STAR_COLORS.glare);
    return grad;
  }
  return STAR_COLORS[star] || '#fff';
}

export function drawMark(ctx, g, fate) {
  const x = g.x, y = g.y - 40;
  if (fate === 'dead') {
    ctx.font = '22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('☠', x, y);
  }
}

export { roundRect, shade, FONT, hashOf };
