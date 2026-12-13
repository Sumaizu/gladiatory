// звуки синтезируются на лету; файлы — только у личных скинов зрителей (SAMPLES)
const GAP = { punch: 0.06, cleave: 0.08, chop: 0.08, smash: 0.12, stab: 0.06, pierce: 0.07, maul: 0.08, swoosh: 0.15,
  daze: 0.3, disarm: 0.3, shatter: 0.4, sandburst: 0.3, blind: 0.4, pickup: 0.2, hit: 0.07, crit: 0.1, miss: 0.12, down: 0.15, death: 0.4, horn: 1, level: 0.3, coin: 0.15, join: 0.2,
  cheer: 1.5, champion: 2, reel: 0.5, jackpot: 1, boo: 0.8, roar: 1.5, growl: 0.6, block: 0.1, crack: 0.5, net: 0.4, whoosh: 0.2, thwack: 0.09, fanfare: 2, anvil: 0.3, grind: 0.6, train: 0.3, step: 0.2, tick: 0.5, tickLast: 0.5,
  welcome: 1.2, ahhh: 1, katana: 0.6, kabuki: 1.2, saber: 0.6, darkjoin: 2.5, gachijoin: 1.5, gachiwin: 10, gachicrit: 0.5, onnacrit: 0.5, samuraiwin: 13, darkwin: 9, turtlejoin: 1.5, turtlewin: 10, jockwin: 8 };

// записанные звуки: грузятся при первом включении звука, играют через ту же громкость
const SAMPLES = { welcome: 'welcome.mp3', ahhh: 'ahhh.mp3', katana: 'katana.mp3', kabuki: 'kabuki.mp3', saber: 'saber.mp3', darkjoin: 'darkjoin.mp3',
  gachijoin: 'gachijoin.mp3', gachiwin: 'gachiwin.mp3', gachicrit: 'gachicrit.mp3', onnacrit: 'onnacrit.mp3', samuraiwin: 'samuraiwin.mp3', darkwin: 'darkwin.mp3',
  turtlejoin: 'turtlejoin.mp3', turtlewin: 'turtlewin.mp3', jockwin: 'jockwin.mp3' };
const buffers = new Map();

function loadSamples(ac) {
  for (const [name, file] of Object.entries(SAMPLES)) {
    if (buffers.has(name)) continue;
    buffers.set(name, fetch(new URL('../sounds/' + file, import.meta.url))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((data) => ac.decodeAudioData(data))
      .catch(() => null));
  }
}

// ещё грузится — сыграет, как загрузится, если это было недавно
function sample(ac, name) {
  const asked = ac.currentTime;
  buffers.get(name).then((buffer) => {
    if (!buffer || ac.currentTime - asked > 2) return;
    const src = ac.createBufferSource(), amp = ac.createGain();
    src.buffer = buffer;
    amp.gain.value = 1.1;
    src.connect(amp).connect(master);
    src.start();
  });
}

let audio = null;
let master = null;
let noiseBuffer = null;
let enabled = true;
let volume = 0.7;
const lastPlayed = new Map();

function context() {
  if (!audio) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch (error) {
      return null;
    }
    master = audio.createGain();
    master.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    loadSamples(audio);
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  master.gain.value = volume * 0.5;
  return audio;
}

function tone(ac, { freq, to = null, dur, type = 'sine', gain = 0.3, at = 0 }) {
  const start = ac.currentTime + at;
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function hiss(ac, { dur, gain = 0.3, freq = 2000, q = 1, at = 0, kind = 'bandpass' }) {
  const start = ac.currentTime + at;
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
  src.buffer = noiseBuffer;
  filter.type = kind;
  filter.frequency.value = freq;
  filter.Q.value = q;
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(amp).connect(master);
  src.start(start, Math.random() * 0.5);
  src.stop(start + dur + 0.05);
}

const SOUNDS = {
  hit(ac) {
    hiss(ac, { dur: 0.08, gain: 0.35, freq: 2600, q: 2 });
    tone(ac, { freq: 1400 + Math.random() * 500, dur: 0.12, type: 'triangle', gain: 0.12 });
  },
  // кулак: глухой шлепок
  punch(ac) {
    tone(ac, { freq: 170, to: 70, dur: 0.1, type: 'sine', gain: 0.45 });
    hiss(ac, { dur: 0.06, gain: 0.2, freq: 700, q: 0.7, kind: 'lowpass' });
  },
  // двуручный меч: тяжёлый рассекающий свист и низкий удар
  cleave(ac) {
    hiss(ac, { dur: 0.2, gain: 0.4, freq: 1500, q: 1.1 });
    tone(ac, { freq: 130, to: 55, dur: 0.24, type: 'sawtooth', gain: 0.11 });
    tone(ac, { freq: 980, to: 760, dur: 0.22, type: 'triangle', gain: 0.07 });
  },
  // секира: сочный рубящий «тук» с треском
  chop(ac) {
    tone(ac, { freq: 210, to: 80, dur: 0.15, type: 'square', gain: 0.12 });
    hiss(ac, { dur: 0.12, gain: 0.42, freq: 950, q: 1.6 });
    tone(ac, { freq: 640, dur: 0.16, type: 'triangle', gain: 0.06, at: 0.02 });
  },
  // молот: глухой удар с гулом и звоном металла
  smash(ac) {
    tone(ac, { freq: 95, to: 38, dur: 0.42, type: 'sine', gain: 0.65 });
    hiss(ac, { dur: 0.22, gain: 0.35, freq: 320, q: 0.7, kind: 'lowpass' });
    tone(ac, { freq: 430, to: 390, dur: 0.5, type: 'triangle', gain: 0.07, at: 0.01 });
  },
  // копьё: короткий острый укол
  stab(ac) {
    hiss(ac, { dur: 0.06, gain: 0.36, freq: 3800, q: 3 });
    tone(ac, { freq: 1800, to: 900, dur: 0.07, type: 'square', gain: 0.05 });
  },
  // трезубец: укол с тройным металлическим звоном
  pierce(ac) {
    hiss(ac, { dur: 0.07, gain: 0.3, freq: 3000, q: 2.5 });
    [1700, 2150, 2600].forEach((freq, i) => tone(ac, { freq, dur: 0.22, type: 'triangle', gain: 0.045, at: i * 0.02 }));
  },
  // лапа льва: рвущий удар
  maul(ac) {
    hiss(ac, { dur: 0.14, gain: 0.35, freq: 1100, q: 0.9 });
    tone(ac, { freq: 150, to: 80, dur: 0.16, type: 'sawtooth', gain: 0.08 });
  },
  // промах тяжёлым оружием — низкий гул воздуха
  swoosh(ac) {
    hiss(ac, { dur: 0.3, gain: 0.24, freq: 600, q: 0.8 });
  },
  // оглушение молотом: звон в голове и «плывущий» тон
  daze(ac) {
    tone(ac, { freq: 1250, to: 620, dur: 0.4, type: 'sine', gain: 0.12 });
    tone(ac, { freq: 1560, to: 780, dur: 0.4, type: 'sine', gain: 0.07, at: 0.07 });
    tone(ac, { freq: 300, to: 210, dur: 0.15, type: 'square', gain: 0.07 });
  },
  // трезубец выбил оружие: лязг и свист улетающего клинка
  disarm(ac) {
    tone(ac, { freq: 1320, dur: 0.5, type: 'triangle', gain: 0.12 });
    tone(ac, { freq: 1980, dur: 0.4, type: 'triangle', gain: 0.06 });
    hiss(ac, { dur: 0.35, gain: 0.2, freq: 1500, q: 0.8, at: 0.06 });
  },
  // секира раскалывает щит: треск дерева и разлетающиеся щепки
  shatter(ac) {
    hiss(ac, { dur: 0.35, gain: 0.48, freq: 1200, q: 0.7 });
    tone(ac, { freq: 260, to: 60, dur: 0.35, type: 'sawtooth', gain: 0.1 });
    for (let i = 0; i < 4; i++) tone(ac, { freq: 1800 + Math.random() * 1600, dur: 0.05, type: 'square', gain: 0.03, at: 0.04 + i * 0.05 });
  },
  // мешок с песком лопается: глухой хлопок и шорох песка
  sandburst(ac) {
    tone(ac, { freq: 120, to: 50, dur: 0.18, type: 'sine', gain: 0.4 });
    hiss(ac, { dur: 0.45, gain: 0.4, freq: 600, q: 0.6, kind: 'lowpass' });
    hiss(ac, { dur: 0.7, gain: 0.18, freq: 4200, q: 0.6, at: 0.05 });
  },
  // ослеп: тонкий звон в ушах
  blind(ac) {
    tone(ac, { freq: 2600, to: 2400, dur: 0.6, type: 'sine', gain: 0.035 });
  },
  // подобрал оружие с песка
  pickup(ac) {
    tone(ac, { freq: 880, dur: 0.06, type: 'triangle', gain: 0.06 });
    tone(ac, { freq: 1320, dur: 0.1, type: 'triangle', gain: 0.05, at: 0.05 });
  },
  crit(ac) {
    hiss(ac, { dur: 0.12, gain: 0.45, freq: 3200, q: 3 });
    tone(ac, { freq: 2100, to: 1500, dur: 0.25, type: 'triangle', gain: 0.18 });
  },
  miss(ac) {
    hiss(ac, { dur: 0.16, gain: 0.18, freq: 900, q: 0.7 });
  },
  down(ac) {
    tone(ac, { freq: 140, to: 50, dur: 0.3, type: 'sine', gain: 0.5 });
    hiss(ac, { dur: 0.25, gain: 0.2, freq: 400, q: 0.6, kind: 'lowpass' });
  },
  death(ac) {
    tone(ac, { freq: 98, dur: 1.6, type: 'sine', gain: 0.45 });
    tone(ac, { freq: 147, dur: 1.2, type: 'sine', gain: 0.2 });
    tone(ac, { freq: 233, dur: 0.9, type: 'triangle', gain: 0.08 });
  },
  horn(ac) {
    for (const [freq, at] of [[196, 0], [262, 0.22], [330, 0.44]]) {
      tone(ac, { freq, dur: 0.5, type: 'sawtooth', gain: 0.09, at });
      tone(ac, { freq: freq * 1.005, dur: 0.5, type: 'square', gain: 0.04, at });
    }
  },
  level(ac) {
    [523, 659, 784, 1046].forEach((freq, i) => tone(ac, { freq, dur: 0.22, type: 'triangle', gain: 0.16, at: i * 0.07 }));
  },
  coin(ac) {
    tone(ac, { freq: 988, dur: 0.08, type: 'square', gain: 0.07 });
    tone(ac, { freq: 1319, dur: 0.25, type: 'square', gain: 0.07, at: 0.07 });
  },
  join(ac) {
    tone(ac, { freq: 440, to: 660, dur: 0.18, type: 'triangle', gain: 0.12 });
  },
  thwack(ac) {
    tone(ac, { freq: 180 + Math.random() * 40, to: 90, dur: 0.12, type: 'triangle', gain: 0.22 });
    hiss(ac, { dur: 0.06, gain: 0.18, freq: 1200, q: 1.5 });
  },
  // фанфары триумфа: труба вверх по аккорду, долгая финальная нота
  fanfare(ac) {
    [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42], [659, 0.7], [784, 0.98]].forEach(([freq, at], i) => {
      const long = i === 5;
      tone(ac, { freq, dur: long ? 0.9 : 0.16, type: 'sawtooth', gain: 0.07, at });
      tone(ac, { freq: freq * 2, dur: long ? 0.9 : 0.16, type: 'square', gain: 0.025, at });
    });
  },
  // кузня: удары молота по наковальне — звонкий металл с гулом
  anvil(ac) {
    for (let i = 0; i < 3; i++) {
      tone(ac, { freq: 1760, to: 1700, dur: 0.35, type: 'triangle', gain: 0.1, at: i * 0.32 });
      tone(ac, { freq: 2640, dur: 0.2, type: 'sine', gain: 0.05, at: i * 0.32 });
      hiss(ac, { dur: 0.05, gain: 0.25, freq: 3000, q: 1, at: i * 0.32 });
    }
  },
  // точило: шорох камня по стали
  grind(ac) {
    hiss(ac, { dur: 0.9, gain: 0.22, freq: 4200, q: 4 });
    hiss(ac, { dur: 0.9, gain: 0.1, freq: 900, q: 1.2 });
  },
  train(ac) {
    tone(ac, { freq: 330, dur: 0.12, type: 'square', gain: 0.05 });
    tone(ac, { freq: 440, dur: 0.16, type: 'square', gain: 0.05, at: 0.1 });
  },
  step(ac) {
    hiss(ac, { dur: 0.08, gain: 0.12, freq: 500, q: 0.8 });
  },
  tick(ac) {
    tone(ac, { freq: 880, dur: 0.09, type: 'square', gain: 0.06 });
  },
  tickLast(ac) {
    tone(ac, { freq: 1320, dur: 0.25, type: 'square', gain: 0.07 });
  },
  champion(ac) {
    hiss(ac, { dur: 2.2, gain: 0.25, freq: 1100, q: 0.4 });
    [392, 523, 659, 784, 1046].forEach((freq, i) => {
      tone(ac, { freq, dur: i === 4 ? 0.9 : 0.22, type: 'sawtooth', gain: 0.07, at: i * 0.16 });
      tone(ac, { freq: freq / 2, dur: i === 4 ? 0.9 : 0.22, type: 'square', gain: 0.04, at: i * 0.16 });
    });
  },
  block(ac) {
    tone(ac, { freq: 620, to: 540, dur: 0.18, type: 'square', gain: 0.07 });
    hiss(ac, { dur: 0.06, gain: 0.2, freq: 1800, q: 2 });
  },
  crack(ac) {
    hiss(ac, { dur: 0.25, gain: 0.35, freq: 900, q: 0.8 });
    tone(ac, { freq: 220, to: 70, dur: 0.3, type: 'sawtooth', gain: 0.07 });
  },
  net(ac) {
    hiss(ac, { dur: 0.35, gain: 0.2, freq: 700, q: 0.6 });
    tone(ac, { freq: 330, to: 260, dur: 0.3, type: 'triangle', gain: 0.08, at: 0.1 });
  },
  whoosh(ac) {
    hiss(ac, { dur: 0.25, gain: 0.18, freq: 1400, q: 0.7 });
  },
  roar(ac) {
    tone(ac, { freq: 95, to: 60, dur: 1.4, type: 'sawtooth', gain: 0.16 });
    tone(ac, { freq: 140, to: 80, dur: 1.2, type: 'sawtooth', gain: 0.08, at: 0.05 });
    hiss(ac, { dur: 1.3, gain: 0.25, freq: 420, q: 0.9 });
  },
  growl(ac) {
    tone(ac, { freq: 110, to: 75, dur: 0.5, type: 'sawtooth', gain: 0.1 });
    hiss(ac, { dur: 0.45, gain: 0.15, freq: 380, q: 1 });
  },
  boo(ac) {
    // трибуны гудят и свистят вслед беглецу
    hiss(ac, { dur: 0.9, gain: 0.16, freq: 380, q: 1.2 });
    tone(ac, { freq: 150, to: 110, dur: 0.8, type: 'sawtooth', gain: 0.035 });
    tone(ac, { freq: 2200, to: 1500, dur: 0.35, type: 'sine', gain: 0.04, at: 0.2 });
  },
  reel(ac) {
    // щелчки барабана, всё реже к концу
    let at = 0;
    for (let i = 0; i < 18; i++) {
      tone(ac, { freq: 1500, dur: 0.03, type: 'square', gain: 0.04, at });
      at += 0.04 + i * i * 0.0012;
    }
  },
  jackpot(ac) {
    [523, 659, 784, 1046, 1318].forEach((freq, i) => tone(ac, { freq, dur: 0.35, type: 'triangle', gain: 0.14, at: i * 0.08 }));
    hiss(ac, { dur: 1, gain: 0.15, freq: 5000, q: 2, at: 0.3 });
  },
  cheer(ac) {
    hiss(ac, { dur: 1.6, gain: 0.25, freq: 1100, q: 0.4 });
    hiss(ac, { dur: 1.2, gain: 0.15, freq: 2400, q: 0.8, at: 0.1 });
  },
};

// вызывается по нажатию «Начать»: браузер разрешает звук только после действия человека
export function unlock() {
  if (enabled) context();
}

export function setSound(on, level) {
  enabled = Boolean(on);
  volume = Math.max(0, Math.min(1, level / 100));
  if (master) master.gain.value = volume * 0.5;
}

export function play(name) {
  if (!enabled || volume <= 0 || !SOUNDS[name] && !SAMPLES[name]) return;
  const ac = context();
  if (!ac) return;
  const now = ac.currentTime;
  if (now - (lastPlayed.get(name) || -10) < (GAP[name] || 0.1)) return;
  lastPlayed.set(name, now);
  if (SAMPLES[name]) sample(ac, name);
  else SOUNDS[name](ac);
}

export function playAll(level) {
  const was = [enabled, volume];
  setSound(true, level);
  const names = ['horn', 'hit', 'cleave', 'chop', 'smash', 'stab', 'pierce', 'crit', 'daze', 'disarm', 'sandburst', 'down',
    'level', 'death', 'champion'];
  names.forEach((name, i) => setTimeout(() => {
    lastPlayed.delete(name);
    play(name);
    if (i === names.length - 1) setSound(was[0], was[1] * 100);
  }, i * 400));
}

// фоновый шум: гул трибун на арене (громче, когда ревут), почти тишина в лудусе
let bed = null;

export function ambience(scene, roar = 0) {
  if (!scene || !enabled || volume <= 0) {
    if (bed) bed.amp.gain.setTargetAtTime(0, audio.currentTime, 0.4);
    return;
  }
  const ac = context();
  if (!ac) return;
  if (!bed) {
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
    src.buffer = noiseBuffer;
    src.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = 0.6;
    amp.gain.value = 0;
    src.connect(filter).connect(amp).connect(master);
    src.start();
    bed = { filter, amp };
  }
  const arena = scene === 'arena';
  bed.filter.frequency.setTargetAtTime(arena ? 650 + roar * 500 : 300, ac.currentTime, 0.3);
  bed.amp.gain.setTargetAtTime(arena ? 0.07 + roar * 0.16 : 0.015, ac.currentTime, 0.3);
}
