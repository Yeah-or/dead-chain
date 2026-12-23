// Synthesizes the shared sound bank in a worker. The longer closing
// performance in anthem.js is rendered separately when the film starts.
const RATE = 32000, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Value at t along [[t, value], …]
const path = (t, pts) => {
  let i = 1;
  while (i < pts.length - 1 && t > pts[i][0]) i++;
  const [a, x] = pts[i - 1], [b, y] = pts[i];
  return mix(x, y, ease((t - a) / (b - a)));
};

function rng(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Synthesis --------------------------------------------------------------
// A resonant filter whose pitch may move; returns low, band and high outputs.
const filter = () => {
  let lo = 0, bd = 0;
  const out = { lo: 0, bd: 0, hi: 0 };
  return (x, hz, q) => {
    const f = 2 * Math.sin(Math.PI * Math.min(hz, RATE / 6.5) / RATE), d = 1 / q;
    lo += f * bd; const hi = x - lo - d * bd; bd += f * hi;
    out.lo = lo; out.bd = bd * d; out.hi = hi;
    return out;
  };
};
const finish = (a, level) => {
  const n = a.length;
  let top = 0;
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(a[i]));
  const k = level / (top || 1), fade = 0.004 * RATE;
  for (let i = 0; i < n; i++) a[i] *= k * Math.min(1, i / fade, (n - i) / (fade * 3));
  return a;
};
const make = (seconds, level, fn) => {
  const n = Math.round(seconds * RATE), a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / RATE, i / n);
  return finish(a, level);
};

// Write the music into one buffer per shot, so each camera cue only starts
// one source. Slow attacks have a bowed double, quick ones ring like glass.
// Notes are [start, MIDI pitch, duration, attack, level], in seconds.
function phrase(seconds, notes, release = .42) {
  const samples = new Float32Array(Math.round(seconds * RATE));
  for (const [start, pitch, duration, attack, level] of notes) {
    const first = Math.round(start * RATE), n = Math.min(samples.length - first, Math.round(duration * RATE));
    const hz = 440 * 2 ** ((pitch - 69) / 12), glass = attack < .05;
    for (let i = 0; i < n; i++) {
      const t = i / RATE, u = i / n, a = TAU * hz * t;
      const env = ease(t / attack) * (glass ? Math.exp(-3.4 * u) * ease((1 - u) * 6) : ease((1 - u) / release));
      const voice = glass
        ? Math.sin(a) + Math.exp(-8 * u) * (.41 * Math.sin(2.003 * a) + .18 * Math.sin(4.12 * a))
        : .68 * Math.sin(a) + .32 * Math.sin(1.002 * a + .16 * Math.sin(27 * t)) +
          .25 * Math.sin(2 * a) + .13 * Math.sin(3 * a) + .06 * Math.sin(5 * a);
      samples[first + i] += level * env * voice;
    }
  }
  return [finish(samples, .78)];
}

export function finaleSounds() {
  // D and E strain against one another. Cut the crescendo short a beat
  // before the catch, then return to the same two notes alone in the air.
  const leapScore = phrase(3, [
    [0, 38, 2.88, 1.21, .78], [.07, 45, 2.79, 1.45, .68],
    [.36, 62, 2.36, .64, .34], [1.08, 64, 1.71, .6, .52],
    [1.75, 58, 1.13, .67, .64], [2.09, 76, .8, .39, .16],
  ], .15);
  const seedScore = phrase(4.85, [
    [0, 33, 1.54, .014, 1], [.25, 57, 3.82, .85, .38],
    [.43, 74, 2.52, .016, .53], [1.92, 76, 2.26, .031, .42],
    [2.26, 64, 2.25, .65, .23], [3.3, 69, 1.32, .55, .25],
  ]);
  // The third finally arrives in the new sprout. The high voice repeats
  // its opening fragment an octave higher as the grove wakes up.
  const rootScore = phrase(3.45, [
    [0, 74, 2.9, .013, .71], [.035, 38, 3.18, .16, 1],
    [.1, 57, 2.9, .38, .46], [.24, 66, 3.21, .42, .53],
    [.62, 81, 1.9, .016, .25], [1.36, 74, 1.75, .56, .27],
  ]);

  // A dry granite split, followed by chips landing at shrinking intervals.
  const rand = rng(2601), grit = filter(), body = filter();
  const chips = [.036, .117, .29, .426, .515, .592, .646, .68];
  let next = 0, crack = 1, resonance = 2360;
  const fracture = [make(.85, .94, t => {
    if (next < chips.length && t >= chips[next]) {
      crack = .85 ** ++next;
      resonance = 1170 + rand() * 2360;
    }
    const n = rand() * 2 - 1;
    crack *= .9983;
    const snap = grit(n, resonance, 1.8).bd * crack;
    const low = body(n, 184 + 980 * Math.exp(-34 * t), 1.18).lo;
    return snap + (low * 2 + .54 * Math.sin(TAU * (71 * t + 2 * (1 - Math.exp(-55 * t))))) * Math.exp(-10 * t);
  })];
  return { leapScore, seedScore, rootScore, fracture };
}

// A geared winch. Its pitch follows the speed of the cab and the guide
// rollers knock at the joints, three metres apart down the shaft.
export function liftMotor() {
  const rand = rng(718), bearing = filter();
  let phase = 0;
  return make(3, .76, (t, u) => {
    const speed = 16 * u * u * (1-u) * (1-u);
    phase += TAU * (49 + speed * 34) / RATE;
    const distance = 24 * u * u * u * (10 - 15 * u + 6 * u * u);
    const joint = Math.exp(-12 * (distance % 3)) * speed;
    const motor = .48 * Math.sin(phase) + .21 * Math.sin(phase * 2) + .045 * Math.sin(phase * 6);
    const roll = bearing(rand() * 2 - 1, 190 + 230 * speed, 1.25).lo;
    return ease(t * 5) * ease((3 - t) * 5) * ((.24 + .65 * speed) * motor + roll * (.7 + 3 * joint));
  });
}

export function synthesize() {
  const rand = rng(1313), noise = () => rand() * 2 - 1;
  const set = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

  // Two low thumps, like a heart heard through the ground
  const heart = [make(0.5, 0.9, (t) => {
    const thump = (t, hz, d) => (t < 0 ? 0 : Math.sin(TAU * (hz * t + 1.1 * (1 - Math.exp(-t * 38)))) * Math.exp(-t / d) * Math.min(1, t * 260));
    const s = thump(t, 47, 0.07) + 0.68 * thump(t - 0.165, 56, 0.055);
    return Math.tanh(s * 3.4) + 0.16 * Math.tanh(thump(t, 128, 0.05) * 2 + 1.4 * thump(t - 0.165, 150, 0.04)); // a little edge, so small speakers carry it
  })];

  // Bare feet on damp soil
  const step = set(5, (v) => {
    const f = filter(), g = filter(), w = 0.9 + rand() * 0.35;
    return make(0.13, 0.5, (t) => {
      const n = noise();
      return f(n, 420 * w + 500 * Math.exp(-t * 60), 0.9).lo * Math.exp(-t * 46) + 0.16 * g(n, 2400 * w, 0.8).bd * Math.exp(-t * 34) * (rand() < 0.5 ? 1 : 0.3) + 0.22 * Math.sin(TAU * 105 * w * t) * Math.exp(-t * 55);
    });
  });

  // Earth breaking open: a thud, then crumbs tumbling
  const dig = set(4, () => {
    const f = filter(), g = filter(), crumbs = Array.from({ length: 34 }, () => [0.03 + rand() ** 1.6 * 0.75, 500 + rand() * 1500, 0.2 + rand() * 0.8]);
    let burst = 0, hz = 900;
    return make(0.95, 0.8, (t) => {
      for (const c of crumbs) if (c && c[0] <= t && c[2]) { burst += c[2]; hz = c[1]; c[2] = 0; }
      burst *= 0.9965;
      const n = noise();
      return f(n, 230 + 900 * Math.exp(-t * 12), 0.8).lo * Math.exp(-t * 7) * 1.7 + 0.4 * Math.sin(TAU * (52 * t + 0.8 * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 11) + g(n, hz, 1.4).bd * burst * 0.55 * Math.exp(-t * 2.2);
    });
  });
  // Turf torn open from below: a crack, then the clods come down again
  const burst = set(3, () => {
    const f = filter(), g = filter(), falls = Array.from({ length: 12 }, () => [0.28 + rand() * 0.55, 90 + rand() * 120, 0.3 + rand() * 0.6]);
    return make(1.1, 0.9, (t) => {
      let s = 0;
      for (const [at, hz, k] of falls) { const h = t - at; if (h > 0 && h < 0.12) s += k * Math.sin(TAU * hz * h) * Math.exp(-h * 45); }
      const n = noise();
      return 1.5 * Math.tanh(2 * Math.sin(TAU * (46 * t + 1.4 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 10)) + f(n, 500 + 2600 * Math.exp(-t * 30), 0.9).lo * Math.exp(-t * 13) * 1.5 + g(n, 1900, 1.2).bd * Math.exp(-t * 6) * (rand() < 0.08 ? 1.5 : 0.1) + s * 0.8;
    });
  });
  // Something huge on its way up: the ground rumbles and grinds for seconds
  const quake = set(1, () => {
    const f = filter(), g = filter(), h = filter();
    return make(5.5, 0.95, (t) => {
      const env = Math.min(1, t * 1.6) * Math.min(1, (5.5 - t) / 2.4) ** 1.5, n = noise(), shake = 0.65 + 0.35 * Math.sin(TAU * 7.3 * t + 2 * Math.sin(t * 3.1));
      return env * (Math.tanh(f(n, 120, 1.6).lo * 5 * shake) + 0.5 * Math.sin(TAU * 41 * t + 2 * Math.sin(TAU * 3.3 * t)) + g(n, 330 + 90 * Math.sin(t * 5), 2).bd * 0.7 * shake + h(n, 1300, 1.5).bd * (rand() < 0.02 ? 1.6 : 0.04));
    });
  });
  // And his feet
  const stomp = set(3, (v) => { const f = filter(); return make(0.7, 0.95, (t) => Math.tanh(2.2 * Math.sin(TAU * ((43 + v * 4) * t + 1.9 * (1 - Math.exp(-t * 24)))) * Math.exp(-t * 8)) + f(noise(), 180 + 900 * Math.exp(-t * 30), 0.8).lo * Math.exp(-t * 11) * 1.3); });
  // The headstone coming down: deep, dead weight with a little ring of granite
  const slab = set(2, (v) => { const f = filter(); return make(0.85, 0.95, (t) => Math.tanh(1.9 * Math.sin(TAU * ((48 + v * 5) * t + 1.7 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 8)) + f(noise(), 260 + 2400 * Math.exp(-t * 45), 0.8).lo * Math.exp(-t * 12) * 1.3 + 0.12 * Math.sin(TAU * 612 * t) * Math.exp(-t * 22) + 0.08 * Math.sin(TAU * 1471 * t) * Math.exp(-t * 34)); });
  // Driven further in, one blow at a time
  const tamp = set(3, (v) => { const f = filter(); return make(0.3, 0.7, (t) => Math.sin(TAU * ((84 + v * 9) * t + 0.8 * (1 - Math.exp(-t * 50)))) * Math.exp(-t * 19) + f(noise(), 700 + 900 * Math.exp(-t * 50), 0.9).lo * Math.exp(-t * 26) * 1.2); });
  // Torn out and thrown: grit, then air
  const heave = set(2, () => { const f = filter(), g = filter(); return make(0.5, 0.6, (t, u) => f(noise(), 420 + 800 * u, 0.9).lo * Math.exp(-t * 16) * 1.6 + g(noise(), mix(380, 1500, Math.sin(Math.PI * u)), 1.6).bd * Math.sin(Math.PI * u) ** 2); });
  // Rope pulled tight
  const rope = [(() => { const f = filter(); return make(0.3, 0.6, (t) => Math.sin(TAU * (190 * t + 1.2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 17) * 0.8 + f(noise(), 1500, 2).bd * Math.exp(-t * 30) * 1.3); })()];
  // A hand clawing at soil
  const scrape = set(3, () => {
    const f = filter(), g = filter();
    return make(0.38, 0.45, (t, u) => f(noise(), mix(700, 1500, ease(u)), 1.1).bd * Math.sin(Math.PI * u ** 0.6) * (0.55 + 0.45 * Math.sin(t * 190 + 3 * Math.sin(t * 40))) + g(noise(), 240, 0.8).lo * Math.exp(-t * 18));
  });

  // Benny. A slack throat pushed through three moving mouth resonances.
  // Formants: closed "mm", "uh", open "aah", "oh"
  const M = [270, 900, 2200], U = [430, 1020, 2350], A = [690, 1120, 2500], O = [460, 800, 2450];
  const voice = (seconds, pitch, mouth, { rough = 0.4, breath = 0.2, level = 0.8 } = {}) => {
    const F = [filter(), filter(), filter()], air = filter(), dc = filter();
    let ph = rand(), sub = rand(), wob = 0, wob2 = 0, last = 0, pulse = 1;
    return make(seconds, level, (t, u) => {
      wob += (noise() - wob) * 0.0009; wob2 += (noise() - wob2) * 0.006;
      const hz = path(u, pitch) * (1 + wob * 2.2 + 0.018 * Math.sin(TAU * 4.6 * t));
      ph += hz / RATE; sub += hz / 2 / RATE;
      if (ph >= 1) { ph -= 1; pulse = 1 - rough * rand() * 0.85; } // uneven vocal folds
      // Glottal pulse: opens slowly, snaps shut
      const open = ph < 0.62 ? Math.sin((Math.PI * ph) / 0.62) ** 2 * (0.5 + ph) : 0, flow = open * pulse * (1 + rough * 0.7 * Math.sin(TAU * sub));
      const src = (flow - last) * 9 + noise() * breath * (0.25 + open) * 0.5; last = flow;
      let s = 0;
      for (let i = 0; i < 3; i++) s += F[i](src, path(u, mouth.map(([a, m]) => [a, m[i]])) * (1 + wob2), [7, 8, 9][i]).bd * [5, 4.4, 1.5][i];
      s += air(noise(), 1500, 0.9).bd * breath * 0.12;
      s = dc(s, 130, 0.7).hi;
      return Math.tanh(s * 0.8) * Math.min(1, u * 9) ** 1.4 * ease((1 - u) * 3.4);
    });
  };
  const groan = [
    voice(1.7, [[0, 84], [0.35, 104], [1, 66]], [[0, M], [0.3, U], [0.6, A], [1, U]]),
    voice(1.35, [[0, 72], [0.5, 80], [1, 58]], [[0, U], [0.5, O], [1, M]], { rough: 0.7 }),
    voice(2.0, [[0, 66], [0.3, 92], [0.6, 86], [1, 60]], [[0, M], [0.25, O], [0.65, A], [1, M]], { breath: 0.35 }),
    voice(1.1, [[0, 98], [0.4, 88], [1, 70]], [[0, A], [0.6, U], [1, M]], { rough: 0.6 }),
    voice(1.55, [[0, 76], [0.6, 112], [1, 82]], [[0, U], [0.55, A], [1, O]], { rough: 0.5, breath: 0.3 }),
  ];
  // Straining out of the ground
  const strain = [
    voice(0.75, [[0, 92], [0.5, 128], [1, 96]], [[0, M], [0.5, U], [1, A]], { rough: 0.8, breath: 0.4 }),
    voice(0.62, [[0, 108], [0.4, 120], [1, 78]], [[0, U], [0.4, A], [1, U]], { rough: 0.7, breath: 0.5 }),
    voice(0.85, [[0, 80], [0.6, 116], [1, 88]], [[0, M], [0.6, O], [1, U]], { rough: 0.9, breath: 0.35 }),
  ];
  // Got him: a hoarse, satisfied roar
  const caught = [voice(1.9, [[0, 120], [0.18, 168], [0.5, 128], [1, 64]], [[0, U], [0.16, A], [0.6, A], [1, M]], { rough: 0.85, breath: 0.45, level: 0.9 })];

  // Ninja and Kira: the same throat, smaller and livelier
  const join = (...list) => { const a = new Float32Array(list.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of list) { a.set(x, i); i += x.length; } return a; };
  const rest = (s) => new Float32Array(Math.round(s * RATE)), E = [520, 1850, 2700];
  const yap = (hz, s = 0.17) => voice(s, [[0, hz * 0.8], [0.25, hz * 1.25], [1, hz * 0.6]], [[0, U], [0.25, A], [1, O]], { rough: 0.55, breath: 0.45 });
  const bark = [join(yap(300), rest(0.07), yap(330)), yap(270, 0.22), join(yap(340, 0.14), rest(0.05), yap(350, 0.14), rest(0.06), yap(300, 0.2))];
  const growl = [voice(1.1, [[0, 74], [0.5, 92], [1, 80]], [[0, M], [0.5, O], [1, M]], { rough: 1, breath: 0.5 }), voice(0.8, [[0, 86], [0.6, 104], [1, 96]], [[0, M], [0.6, E], [1, U]], { rough: 1, breath: 0.6 })];
  const meow = [
    voice(0.75, [[0, 430], [0.3, 640], [1, 400]], [[0, M], [0.25, E], [0.6, A], [1, U]], { rough: 0.3, breath: 0.2 }),
    voice(1.0, [[0, 340], [0.35, 520], [0.7, 560], [1, 310]], [[0, M], [0.3, E], [0.7, A], [1, O]], { rough: 0.65, breath: 0.35 }),
    voice(0.5, [[0, 520], [0.4, 700], [1, 560]], [[0, M], [0.4, A], [1, U]], { rough: 0.45, breath: 0.25 }),
  ];
  const hiss = set(2, (v) => { const f = filter(), g = filter(); return make(0.7 + v * 0.2, 0.5, (t, u) => (f(noise(), 4300 - 900 * u, 1.2).bd + 0.4 * g(noise(), 2100, 2).bd) * ease(u * 12) * (1 - u) ** 0.7 * (0.8 + 0.2 * Math.sin(TAU * 31 * t))); });
  const sniff = set(2, (v) => { const f = filter(); return make(0.85, 0.5, (t, u) => { const n = 5 + v, x = (u * n) % 1; return f(noise(), 1500 + 900 * x, 1.6).bd * Math.sin(Math.PI * Math.min(1, x * 1.5)) ** 2; }); });
  // A thin stream on dry leaves
  const trickle = [(() => { const f = filter(), g = filter(); let drop = 0, hz = 3000; return make(1.5, 0.4, (t, u) => { if (rand() < 0.012) { drop = 1; hz = 2300 + rand() * 2600; } drop *= 0.993; return (f(noise(), hz, 4).bd * drop + g(noise(), 5200, 0.8).bd * 0.22) * Math.min(1, u * 8, (1 - u) * 5); }); })()];

  // Steel leaving a sheath: a scrape that rings on
  const draw = set(2, (v) => { const f = filter(); return make(0.9, 0.5, (t) => f(noise(), 2400 + 5200 * Math.min(1, t * 7), 3).bd * (t < 0.14 ? ease(t * 12) : Math.exp(-(t - 0.14) * 22)) * 1.4 + (t > 0.1 ? [2310, 3640, 5170].reduce((s, hz, i) => s + Math.sin(TAU * hz * (1 + v * 0.05) * t) * 0.2 / (i + 1), 0) * Math.exp(-(t - 0.1) * 6) : 0)); });
  // and cutting the air
  const slash = set(3, (v) => { const f = filter(), g = filter(); return make(0.34, 0.8, (t, u) => f(noise(), path(u, [[0, 500], [0.35, 3600 - v * 400], [1, 700]]), 2.2).bd * Math.sin(Math.PI * u ** 0.7) ** 3 * 2 + g(noise(), 6200, 2).bd * Math.exp(-(((u - 0.36) / 0.1) ** 2)) * 0.6); });
  // One note after another off the top of the stack
  const notes = set(3, (v) => { const f = filter(); return make(0.09, 0.5, (t) => f(noise(), 2600 + v * 500, 1.4).bd * Math.exp(-t * 60) + 0.5 * Math.sin(TAU * (240 + v * 30) * t) * Math.exp(-t * 80)); });
  const slap = set(2, () => { const f = filter(); return make(0.2, 0.7, (t) => f(noise(), 1300, 0.9).bd * Math.exp(-t * 34) * 1.4 + Math.sin(TAU * 150 * t) * Math.exp(-t * 30) * 0.5); });

  const jump = [make(0.26, 0.5, (t, u) => Math.sin(TAU * (300 * t + 620 * t * t)) * Math.sin(Math.PI * u ** 0.5) ** 1.5 * 0.8)];
  const thudN = filter();
  const land = [make(0.22, 0.6, (t) => thudN(noise(), 300, 0.8).lo * Math.exp(-t * 26) * 1.6 + Math.sin(TAU * (70 * t + 0.5 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 22))];
  // Into water: a slap, then the spray and a few bubbles
  const splash = set(3, (v) => { const f = filter(), g = filter(), o = filter(); return make(0.85, 0.8, (t) => {
    const slap = f(noise(), 700 + v * 120, 0.8).lo * Math.exp(-t * 17) * 1.5, spray = g(noise(), 2300 - 1300 * Math.min(1, t * 2), 0.7).bd * Math.min(1, t * 26) * Math.exp(-t * 5.4) * 0.9;
    let drops = 0; for (let i = 0; i < 4; i++) { const s = t - 0.16 - i * 0.115 - v * 0.02; if (s > 0) drops += Math.sin(TAU * (430 + i * 170 + v * 60 + s * 2600) * s) * Math.exp(-s * 34) * 0.2; }
    return slap + spray + drops + o(noise(), 180, 0.8).lo * Math.exp(-t * 9) * 0.5;
  }); });
  // A very big bell, struck once
  const bell = [(() => { const f = filter(); return make(4.6, 0.95, (t) => { const tone = [[98, 1, 0.55], [196, 0.9, 0.8], [233.1, 0.55, 1], [293.7, 0.4, 1.3], [392, 0.7, 1.1], [588, 0.3, 1.9], [784, 0.22, 2.6], [1178, 0.1, 4]].reduce((s, [hz, a, d], i) => s + Math.sin(TAU * hz * t * (1 + 0.0025 * Math.sin(TAU * (0.7 + i * 0.13) * t))) * a * Math.exp(-t * d), 0); return tone * Math.min(1, t * 400) * 0.3 + f(noise(), 2600, 1.2).bd * Math.exp(-t * 60) * 0.5 + Math.sin(TAU * 49 * t) * Math.exp(-t * 3) * 0.35; }); })()];
  // Through a red gate: a struck bowl and a rush of wind at his back
  const gate = [(() => { const f = filter(); return make(1.5, 0.7, (t, u) => [[587, 1, 3], [880, 0.6, 3.6], [1174.7, 0.5, 4.4], [1765, 0.22, 6]].reduce((s, [hz, a, d]) => s + Math.sin(TAU * hz * t) * a * Math.exp(-t * d), 0) * 0.34 * Math.min(1, t * 160) + f(noise(), path(u, [[0, 350], [0.22, 2400], [1, 500]]), 1.3).bd * Math.sin(Math.PI * Math.min(1, u * 1.5) ** 0.6) ** 2 * 0.85); })()];
  // A deep breath in, and two big leaves catching the air
  const breath = [(() => { const f = filter(), g = filter(); return make(0.46, 0.6, (t, u) => (f(noise(), path(u, [[0, 700], [1, 2300]]), 1.5).bd + g(noise(), path(u, [[0, 1500], [1, 3600]]), 2.5).bd * 0.5) * ease(u * 3) * (1 - u) ** 0.35 * (0.5 + 0.5 * u)); })()];
  const unfurl = set(2, (v) => { const f = filter(), g = filter(); return make(0.5, 0.7, (t, u) => f(noise(), 420 + v * 60, 0.8).lo * Math.exp(-t * 15) * 1.7 + g(noise(), 1700, 0.9).bd * Math.max(0, Math.sin(TAU * (19 - 10 * u) * t)) ** 2 * (1 - u) ** 2 * 0.8); });
  // Pip going under: a fall in pitch and a heavy lid
  const bury = [(() => { const f = filter(); return make(1.5, 0.95, (t) => {
    const fall = t < 0.5 ? Math.sin(TAU * (560 * t - 420 * t * t)) * 0.35 * Math.sin((Math.PI * t) / 0.5) : 0, h = t - 0.42;
    return fall + (h < 0 ? 0 : Math.tanh(1.6 * Math.sin(TAU * (41 * h + 1.6 * (1 - Math.exp(-h * 22)))) * Math.exp(-h * 4.5)) + f(noise(), 240 + 900 * Math.exp(-h * 14), 0.8).lo * Math.exp(-h * 6) * 1.4);
  }); })()];

  const wings = set(2, () => { const f = filter(); return make(0.6, 0.4, (t, u) => f(noise(), 1250, 0.9).bd * Math.max(0, Math.sin(TAU * 15 * t)) ** 2 * (1 - u) ** 1.2); });
  const chirp = set(3, (v) => make(0.34, 0.35, (t) => {
    const n = 2 + (v % 2), one = 0.34 / n, k = Math.floor(t / one), x = (t % one) / one;
    return Math.sin(TAU * t * (2850 + v * 240 + k * 130) + 5 * Math.sin(x * Math.PI)) * Math.sin(Math.PI * Math.min(1, x * 1.35)) ** 2 * (x < 0.74 ? 1 : 0);
  }));

  // Night: wind with a hollow whistle and a low drone. Loops without a seam:
  // the last second is folded under the first.
  const wind = (() => {
    const S = 16, over = 1.5, n = (S + over) * RATE, out = [];
    for (let c = 0; c < 2; c++) {
      const f = filter(), g = filter(), h = filter(), raw = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / RATE, w = (k, p) => Math.sin((TAU * k * t) / S + p + c * 0.7), gust = 0.55 + 0.28 * w(2, 0) + 0.17 * w(5, 1.9), x = noise();
        raw[i] = f(x, 190 + 260 * gust, 0.8).lo * (0.25 + gust * 0.55) + g(x, 520 + 190 * gust + 40 * w(7, 1), 16).bd * gust ** 2 * 0.55 + h(x, 60, 0.7).lo * 0.5;
        // A minor, barely there, each note an exact number of cycles per loop
        for (const [hz, a, k] of [[55, 0.05, 1], [82.5, 0.028, 2], [110.0625, 0.02, 3], [130.8125, 0.014, 2]]) raw[i] += Math.sin(TAU * hz * t + c * 1.3) * a * (0.6 + 0.4 * w(k, hz));
      }
      const a = new Float32Array(S * RATE), m = over * RATE;
      for (let i = 0; i < a.length; i++) { const u = i / m; a[i] = u < 1 ? raw[i] * Math.sin((u * Math.PI) / 2) + raw[a.length + i] * Math.cos((u * Math.PI) / 2) : raw[i]; }
      let top = 0; for (const v of a) top = Math.max(top, Math.abs(v));
      out.push(a.map((v) => (v / top) * 0.8));
    }
    return out;
  })();
  // Open air between crypts: a short, dark tail
  const echo = [0, 1].map(() => { let lp = 0; return Float32Array.from({ length: 1.9 * RATE }, (_, i) => { const t = i / RATE; lp += (noise() - lp) * mix(0.5, 0.12, Math.min(1, t)); return lp * Math.exp(-t * 3.4) * Math.min(1, t * 60); }); });

  // The one record left at the Inj Lounge: four bars that go round, a kick on every beat, a bass that will not sit still
  const dance = (() => {
    const BEAT = 0.44, n = Math.round(16 * BEAT * RATE), a = new Float32Array(n), ROOT = [55, 55, 65.41, 49], ARP = [[0, 7, 12, 15, 19, 15, 12, 7], [0, 7, 12, 15, 19, 22, 19, 15], [0, 7, 12, 16, 19, 16, 12, 7], [0, 7, 12, 14, 19, 14, 12, 7]];
    let last = 0, lp = 0, bp = 0, top = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE, beat = t / BEAT, bar = Math.floor(beat / 4) % 4, pb = beat % 1, tk = pb * BEAT, x = noise(), hiss = x - last; last = x;
      const kick = Math.sin(TAU * (46 * tk + 3.2 * (1 - Math.exp(-34 * tk)))) * Math.exp(-tk * 8.5) * 1.1;
      const off = ((beat + 0.5) % 1) * BEAT, six = ((beat * 4) % 1) * BEAT / 4, hat = hiss * (Math.exp(-off * 55) * 0.3 + Math.exp(-six * 140) * 0.09);
      bp += (x - bp) * 0.35; const clap = Math.floor(beat) % 2 ? bp * (Math.exp(-tk * 20) + 0.6 * Math.exp(-Math.abs(tk - 0.018) * 160)) * 0.75 : 0;
      const pump = Math.min(1, pb * 2.6 + 0.12), half = Math.floor(beat * 2), f = ROOT[bar] * (half % 4 === 3 ? 2 : 1), ph = (t * f) % 1, saw = (ph * 2 - 1) * 0.6 + Math.sin(TAU * t * f) * 0.7;
      lp += (saw - lp) * (0.1 + 0.16 * Math.exp(-((beat * 2) % 1) * 5)); const bass = lp * pump * (0.35 + 0.65 * Math.exp(-((beat * 2) % 1) * 2.2)) * 0.8;
      const step = Math.floor(beat * 4), g = ROOT[bar] * 4 * 2 ** (ARP[bar][step % 8] / 12), q = ((beat * 4) % 1) * BEAT / 4, sq = (t * g) % 1 < 0.38 ? 1 : -1, lead = (sq * 0.5 + Math.sin(TAU * t * g * 2) * 0.25) * Math.exp(-q * 16) * 0.2 * pump * (bar === 3 || beat >= 8 ? 1 : 0.55);
      const stab = Math.floor(beat) % 4 === 3 && pb > 0.5 ? [0, 3, 7].reduce((s, k) => s + Math.sin(TAU * t * ROOT[bar] * 4 * 2 ** (k / 12)), 0) * Math.exp(-(pb - 0.5) * BEAT * 9) * 0.09 : 0;
      a[i] = kick + hat + clap + bass + lead + stab; top = Math.max(top, Math.abs(a[i]));
    }
    for (let i = 0; i < n; i++) a[i] = Math.tanh((a[i] / top) * 1.6) * 0.8;
    return [a];
  })();
  // More records for the Inj Lounge, each a loop of eight bars made from a few lines: how fast, a root for every bar,
  // where the bass and the lead fall on the sixteen steps of a bar, how the drums go. All of them our own
  const club = ({ beat, bars = 8, roots, bass, lead, voice = 'square', up = 4, decay = 14, kick = [0, 4, 8, 12], clap = [4, 12], open = [2, 6, 10, 14], stab = null, chord = [0, 3, 7], ride = 0 }) => {
    const step = beat / 4, n = Math.round(bars * 16 * step * RATE), a = new Float32Array(n), dt = 1 / RATE;
    const since = (hits) => Array.from({ length: 16 }, (_, at) => { for (let k = 0; k < 16; k++) if (hits.includes((at - k + 16) % 16)) return k; return 99; }); // steps since the last one, the bar going round
    const kAge = since(kick), cAge = since(clap), oAge = since(open);
    let last = 0, lp = 0, bp = 0, top = 0, bAge = 9, bF = roots[0], lAge = 9, lF = roots[0] * up, sAge = 9, sF = roots[0] * 4, prev = -1, p1 = 0, p2 = 0, p3 = 0, pb = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE, at = t / step, st = Math.floor(at), s16 = st % 16, bar = Math.floor(st / 16) % bars, q = (at - st) * step, x = noise(), hiss = x - last; last = x;
      if (st !== prev) {
        prev = st; const root = roots[bar % roots.length], b = bass[bar % bass.length][s16], l = lead[bar % lead.length][s16];
        if (b != null) { bF = root * 2 ** (b / 12); bAge = 0; } if (l != null) { lF = root * up * 2 ** (l / 12); lAge = 0; }
        if (stab && stab.includes(s16)) { sAge = 0; sF = root * 4; }
      }
      bAge += dt; lAge += dt; sAge += dt;
      const tk = kAge[s16] * step + q, thump = Math.sin(TAU * (48 * tk + 3.4 * (1 - Math.exp(-36 * tk)))) * Math.exp(-tk * 8) * 1.1, pump = Math.min(1, (tk / beat) * 2.4 + 0.14);
      const hat = hiss * (Math.exp(-q * 150) * 0.1 + (oAge[s16] < 2 ? Math.exp(-(oAge[s16] * step + q) * 28) * 0.26 : 0) + (s16 % 2 ? 0 : ride * Math.exp(-q * 50)));
      bp += (x - bp) * 0.35; const tc = cAge[s16] * step + q, crack = cAge[s16] < 3 ? bp * (Math.exp(-tc * 20) + 0.6 * Math.exp(-Math.abs(tc - 0.018) * 160)) * 0.7 : 0;
      pb = (pb + bF * dt) % 1; lp += ((pb * 2 - 1) * 0.6 + Math.sin(TAU * pb) * 0.7 - lp) * (0.08 + 0.2 * Math.exp(-bAge * 14)); const low = lp * pump * Math.exp(-bAge * 3.2) * 0.85;
      p1 = (p1 + lF * dt) % 1; p2 = (p2 + lF * 1.007 * dt) % 1; p3 = (p3 + lF * 0.5 * dt) % 1; const env = Math.exp(-lAge * decay) * Math.min(1, lAge * 400);
      const tone = voice === 'saw' ? (p1 * 2 - 1 + p2 * 2 - 1) * 0.32 : voice === 'pluck' ? Math.sin(TAU * p1) * 0.62 + Math.sin(TAU * p1 * 3) * 0.2 * env : voice === 'brass' ? Math.tanh((p1 * 2 - 1 + (p3 * 2 - 1) * 0.6) * 1.8) * 0.42 : (p1 < 0.38 ? 0.5 : -0.5) + Math.sin(TAU * p2 * 2) * 0.25;
      const hit = sAge < 0.6 ? chord.reduce((sum, k) => sum + Math.sin(TAU * t * sF * 2 ** (k / 12)) + 0.4 * Math.sin(TAU * t * sF * 2 * 2 ** (k / 12)), 0) * Math.exp(-sAge * 8) * Math.min(1, sAge * 300) * 0.075 : 0;
      a[i] = thump + hat + crack + low + tone * env * 0.42 * pump + hit * pump; top = Math.max(top, Math.abs(a[i]));
    }
    for (let i = 0; i < n; i++) a[i] = Math.tanh((a[i] / top) * 1.6) * 0.8;
    return [a];
  };
  const _ = null;
  // Lights Out: electro house, the bass off the beat and a riff that keeps coming back
  const dance2 = club({ beat: 0.469, roots: [43.65, 43.65, 51.91, 38.89], up: 8, voice: 'saw', decay: 9, stab: [0, 6], chord: [0, 7, 12],
    bass: [[_, _, 0, _, _, _, 0, 12, _, _, 0, _, _, _, 0, 7]],
    lead: [[0, _, _, 3, _, _, 7, _, 5, _, _, 3, _, _, 0, _], [0, _, _, 3, _, _, 7, _, 5, _, _, 3, _, _, 0, _], [7, _, _, 11, _, _, 12, _, 11, _, 7, _, 5, _, 4, _], [0, _, _, 4, _, _, 7, _, 5, _, _, 4, _, 7, 5, 4]] });
  // Grave Shift: disco, the bass jumping the octave, bells on top and strings on the off beat
  const dance3 = club({ beat: 0.5, roots: [55, 55, 43.65, 49], up: 8, voice: 'pluck', decay: 5, stab: [3, 10], chord: [0, 7, 12],
    bass: [[0, _, 12, _, 0, _, 12, _, 0, _, 12, _, 0, 12, 7, 12]],
    lead: [[12, _, _, _, 15, _, 12, _, 10, _, _, _, 7, _, 10, _], [12, _, 14, _, 15, _, _, _, 19, _, 17, _, 15, _, 14, _], [16, _, _, _, 19, _, 16, _, 12, _, _, _, 16, _, 19, _], [14, _, 17, _, 19, _, _, _, 17, _, 14, _, 12, _, 10, _]] });
  // Pump the Crypt: hands in the air, fast, a run of sixteenths that never lets go
  const dance4 = club({ beat: 0.435, roots: [73.42, 58.27, 87.31, 65.41], voice: 'saw', decay: 22, ride: 0.07, stab: [0], chord: [0, 7, 12],
    bass: [[_, _, 0, _, _, _, 0, _, _, _, 0, _, _, _, 0, 12]],
    lead: [[0, 7, 12, 7, 15, 7, 12, 7, 0, 7, 12, 7, 14, 7, 12, 7], [0, 7, 12, 7, 16, 12, 19, 12, 16, 12, 14, 12, 12, 7, 11, 7], [0, 7, 12, 7, 16, 7, 12, 7, 0, 7, 12, 7, 14, 7, 12, 7], [0, 7, 12, 7, 16, 12, 19, 12, 22, 19, 16, 12, 19, 16, 12, 7]] });
  // Bone Rave: the kick trips over itself, brass answers
  const dance5 = club({ beat: 0.48, roots: [49, 49, 58.27, 43.65], voice: 'brass', decay: 7, kick: [0, 4, 7, 8, 12, 14], stab: [2, 11], chord: [0, 7, 12],
    bass: [[0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 5, _, 7]],
    lead: [[_, _, 7, _, _, 7, _, _, 10, _, _, _, 7, _, 5, _], [12, _, _, 10, _, _, 7, _, _, _, 5, _, 7, _, _, _], [_, _, 7, _, _, 7, _, _, 11, _, _, _, 7, _, 4, _], [12, _, _, 14, _, _, 16, _, _, _, 14, _, 12, _, 10, _]] });

  // The run itself: sixteen bars in D minor that go round for as long as he does. A music box over a pulse like a heart,
  // a low held chord under both, and from the ninth bar a voice like a saw played with a bow, and the drum on every beat
  const score = (() => {
    const BEAT = 0.5, BARS = 16, n = Math.round(BARS * 4 * BEAT * RATE), a = new Float32Array(n), dt = 1 / RATE, D = 73.42, F = 87.31, Bb = 58.27, A = 55;
    const ROOT = [D, D, Bb, A, D, D, Bb, A, D, F, Bb, A, D, F, Bb, A], third = (r) => (r === D ? 3 : 4);
    const VOICE = [587.33, 698.46, 880, 783.99, 698.46, 587.33, 659.26, 554.37, 587.33, 440, 523.25, 698.46, 587.33, 466.16, 440, 440]; // two to a bar, bars nine to sixteen
    const wait = Math.round(0.75 * RATE), line = new Float32Array(wait); let w = 0, top = 0;
    for (let pass = 0; pass < 2; pass++) { // twice round, so the echo of the end is already there at the beginning
      let last = 0, lp = 0, bp = 0, pb = 0, p1 = 0, pv = 0, vf = 440;
      for (let i = 0; i < n; i++) {
        const t = i / RATE, beat = t / BEAT, bar = Math.floor(beat / 4), root = ROOT[bar], full = bar >= 8, e8 = Math.floor(beat * 2), q = (beat * 2 - e8) * BEAT / 2, tb = (beat % 1) * BEAT, x = noise(), hiss = x - last; last = x;
        const inBar = (beat / 4) % 1, hold = Math.sqrt(Math.sin(Math.PI * inBar)), tr = 0.8 + 0.2 * Math.sin(TAU * t * 0.23);
        const pad = (Math.sin(TAU * t * root * 2) + 0.7 * Math.sin(TAU * t * root * 3) + 0.5 * Math.sin(TAU * t * root * 2 * 2 ** (third(root) / 12)) + 0.35 * Math.sin(TAU * t * root * 4.01)) * 0.05 * hold * tr;
        pb = (pb + root * dt) % 1; lp += ((pb * 2 - 1) * 0.5 + Math.sin(TAU * pb) - lp) * 0.07; const pulse = lp * Math.exp(-q * 7) * (e8 % 2 ? 0.3 : 0.55) * (bar < 4 ? 0.6 : 1);
        const NOTES = [0, 7, 12, 12 + third(root), 19, 12 + third(root), 12, bar % 4 === 3 ? 13 : 7], f = root * 4 * 2 ** (NOTES[e8 % 8] / 12);
        p1 = (p1 + f * dt) % 1; const box = (Math.sin(TAU * p1) + 0.32 * Math.sin(TAU * p1 * 3) + 0.12 * Math.sin(TAU * p1 * 5.4)) * Math.exp(-q * 6.5) * Math.min(1, q * 500) * 0.2;
        const echo = line[w]; line[w] = box + echo * 0.38; w = (w + 1) % wait;
        const beatN = Math.floor(beat) % 4, drum = full || beatN % 2 === 0 ? Math.sin(TAU * (40 * tb + 2.6 * (1 - Math.exp(-30 * tb)))) * Math.exp(-tb * 9) * (full ? 0.5 : 0.36) : 0;
        bp += (x - bp) * 0.5; const tick = e8 % 2 ? (x - bp) * Math.exp(-q * 90) * 0.13 : 0, shake = full ? hiss * Math.exp(-(((beat * 4) % 1) * BEAT / 4) * 110) * 0.035 : 0;
        let sing = 0;
        if (full) { const k = Math.floor((beat - 32) / 2), want = VOICE[k], into = ((beat - 32) / 2) % 1; vf += (want - vf) * 0.0007; pv = (pv + vf * (1 + 0.006 * Math.sin(TAU * t * 5.4)) * dt) % 1; sing = (Math.sin(TAU * pv) + 0.18 * Math.sin(TAU * pv * 2)) * 0.085 * Math.min(1, into * 5) * (0.75 + 0.25 * Math.sin(TAU * t * 0.5)); }
        if (pass) { a[i] = pad + pulse + box + echo * 0.5 + drum + tick + shake + sing; top = Math.max(top, Math.abs(a[i])); }
      }
    }
    for (let i = 0; i < n; i++) a[i] = Math.tanh((a[i] / top) * 1.25) * 0.72;
    return [a];
  })();
  // Skyrocket whistle, double report and a rain of tiny delayed pops.
  const salute = set(2, () => {
    const boom = filter(), sparks = filter(), pitch = 680 + rand() * 160;
    let crackle = 0;
    return make(1.7, 0.94, (t) => {
      const d = t - 0.25;
      if (d < 0) return (0.13 * Math.sin(TAU * t * (pitch + t * 960)) + 0.04 * noise()) * Math.sin(Math.PI * t / 0.25);
      const hit = Math.exp(-d * 6) + (d > 0.08 ? 0.65 * Math.exp(-(d - 0.08) * 8) : 0);
      const bass = boom(noise(), 72 + 160 * Math.exp(-d * 18), 1.7).lo * 4;
      crackle = d > 0.14 && rand() < 0.0017 ? rand() : crackle * 0.993;
      return hit * (bass + 0.35 * noise()) + 0.54 * sparks(noise(), 3300, 0.9).bd * crackle * Math.exp(-d * 1.4);
    });
  });
  return { ...finaleSounds(), lift: [liftMotor()], salute, dance, dance2, dance3, dance4, dance5, score, bell, heart, step, dig, burst, quake, stomp, slab, tamp, heave, rope, scrape, groan, strain, caught, bark, growl, meow, hiss, sniff, trickle, draw, slash, notes, slap, splash, gate, breath, unfurl, jump, land, bury, wings, chirp, wind, echo };
}

if (typeof WorkerGlobalScope !== 'undefined') {
  const bank = synthesize();
  postMessage({ bank, rate: RATE }, Object.values(bank).flat().map((a) => a.buffer));
}
