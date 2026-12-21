// The First Morning. Twelve bars and a two-beat tail in D, 75 bpm. The two notes from the flying
// seed (D, E) find their major third when the crown has opened. Beats 16,
// 24 and 34 are the cut home, the first pull and the flag reaching the sun.
// Render once, off the game thread. No sequencer runs on the animation clock.
const RATE = 24000;
const beat = .8, length = 40 * RATE;
const tau = Math.PI * 2, period = 4096, mask = period - 1;
const smooth = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

function wave(partials) {
  const table = new Float32Array(period);
  for (let j = 0; j < partials.length; j++) {
    for (let i = 0; i < period; i++) table[i] += partials[j] * Math.sin(i * tau * (j + 1) / period);
  }
  return table;
}
const sample = (w, x) => {
  const j = Math.floor(x), a = w[j & mask];
  return a + (w[(j + 1) & mask] - a) * (x - j);
};
const hz = pitch => 440 * 2 ** ((pitch - 69) / 12);

export function anthem() {
  const left = new Float32Array(length), right = new Float32Array(length);
  const soft = wave([1, .28, .11, .047, .02]);
  const strings = wave([.83, .34, .29, .14, .11, .05, .083, .021, .026, .014]);
  const horn = wave([.88, .68, .43, .21, .12, .05, .013]);
  const sine = wave([1]);
  const start = b => Math.round(b * beat * RATE);

  // Three slightly different bows, with independent vibrato and stereo seats.
  // Bow pressure changes the overtone balance as the sound swells.
  function bow(at, pitch, beats, gain, pan, solo = false) {
    const first = start(at), n = Math.min(start(beats), length - first);
    const step = hz(pitch) * period / RATE, voice = solo ? horn : strings;
    const attack = Math.min(n * .34, RATE * (solo ? .16 : .47));
    const tail = Math.min(n * .44, RATE * (solo ? .29 : .69));
    let x = period * ((pitch * .71 + at * .22) % 1), y = x + 180, z = x - 230;
    const vibrato = period / RATE * (4.64 + .07 * (pitch % 11));
    for (let i = 0; i < n; i++) {
      const rise = smooth(i / attack);
      const env = gain * rise * smooth((n - i) / tail);
      const wobble = sample(sine, i * vibrato + pitch * 347);
      const pressure = rise * (.75 - .22 * sample(sine, i * 1.06 * period / n));
      x += step * (1 + rise * .0021 * wobble);
      y += step * (1.0028 + .0018 * sample(sine, i * vibrato * .91));
      z += step * (.997 + .0016 * sample(sine, i * vibrato * 1.07 + 640));
      const core = (sample(voice, x) * pressure + sample(soft, x) * (1 - pressure)) * .53;
      left[first + i] += env * (1 - pan) * (core + .47 * sample(voice, y));
      right[first + i] += env * (1 + pan) * (core + .47 * sample(voice, z));
    }
  }

  // Felt mallet over two nearly unison tines. The shortest partial dies
  // away first. The small offset between seats gives the notes room to ring.
  function key(at, pitch, gain, span = 2.6, pan = 0) {
    const first = start(at), n = Math.min(start(span), length - first);
    const step = hz(pitch) * period / RATE, fall = Math.exp(-3.55 / n);
    let decay = gain;
    for (let i = 0; i < n; i++) {
      const env = decay * smooth(i / 165) * smooth((n - i) / (n * .26));
      const t = i * step;
      const shine = .41 * sample(sine, t * 2.002) + .21 * sample(sine, t * 3.009) + .12 * sample(sine, t * 5.04);
      const core = sample(sine, t) * .69 + (decay / gain) ** 2 * shine;
      left[first + i] += env * (1 - pan) * (core + .31 * sample(sine, t * 1.0012));
      right[first + i] += env * (1 + pan) * (core + .31 * sample(sine, t * .9987));
      decay *= fall;
    }
  }

  // Bass, inner strings and an ascending harp figure. Pull the ensemble
  // back for the close-up of Pip, then double the subdivisions at the lift.
  const changes = [
    [0, 4, .56, [38, 45, 54, 57, 64]],
    [4, 4, .68, [31, 43, 50, 59, 66]],
    [8, 4, .83, [35, 47, 54, 57, 62]],
    [12, 2, .83, [33, 45, 52, 57, 62]],
    [14, 2, .76, [33, 45, 52, 57, 61]],
    [16, 4, .44, [42, 50, 57, 62, 64]],
    [20, 4, .67, [31, 43, 50, 59, 66]],
    [24, 4, .95, [35, 47, 54, 57, 62]],
    [28, 4, 1, [31, 43, 50, 59, 62]],
    [32, 1, .97, [33, 45, 52, 57, 62]],
    [33, 1, .91, [33, 45, 52, 57, 61]],
    [34, 6, 1.12, [38, 45, 50, 54, 64]],
  ];
  for (const [b, count, level, chord] of changes) {
    chord.forEach((p, i) => bow(b + i * .018, p, count + .49,
      level * [.72, .45, .34, .33, .30][i], [0, .22, -.37, .41, -.26][i]));
    const stride = b >= 24 && b < 34 ? .25 : .5;
    for (let j = 0; j * stride < Math.min(count, 3.5); j++) {
      const k = [1, 2, 3, 4, 2, 3, 4, 3][j % 8];
      key(b + j * stride, chord[k] + 12, level * (j % 4 === 0 ? .27 : .15), 1.35, k * .18 - .53);
    }
  }

  // The glass melody at the top of the stem, then its reply at dawn.
  for (const [at, pitch, strength] of [
    [0, 69, .7], [.5, 74, 1], [1.5, 76, .72], [2, 78, .92], [3.5, 81, .62],
    [4, 79, .94], [5.5, 78, .61], [6, 74, .87], [7.5, 71, .54],
    [16, 69, .87], [16.5, 74, 1], [17.5, 76, .74], [18, 78, .86],
    [19.5, 81, .63], [20, 83, .87], [21, 81, .69], [22, 79, .68], [23, 78, .56],
    [34, 86, .69], [36, 81, .57], [37, 78, .52], [37.5, 76, .37], [38, 74, .68],
  ]) key(at, pitch, .69 * strength, 2.7, -.12);

  // A warm horn takes up the tune an octave lower. String answers
  // broaden into octaves on the last rise.
  for (const [at, pitch, beats] of [
    [8, 62, 1.55], [9.5, 64, .5], [10, 66, 1.5], [11.5, 69, .5],
    [12, 69, 1.4], [13.25, 66, .75], [14, 64, 1.8],
    [23.5, 57, .5], [24, 62, 1.45], [25.5, 64, .5], [26, 66, 1.36],
    [27.25, 69, .75], [28, 71, 1.32], [29.25, 69, .75], [30, 67, 1.38],
    [31.5, 66, .5], [32, 64, .98], [33, 69, 1], [34, 74, 2.8], [36.75, 69, 2.6],
  ]) {
    bow(at, pitch, beats + .24, at < 16 ? .52 : .67, .05, true);
    if (at >= 24) bow(at + .046, pitch + 12, beats + .31, .24, -.31);
  }

  // Soft drumheads and a brush swell to mark the world turning green
  // and the cloth catching the light. The last chord rings out by itself.
  for (const [b, weight] of [[0,.52],[8,.69],[12,.6],[23.5,.35],[24,.92],[26,.5],[28,.9],[30,.56],[32,.84],[33,.55],[33.5,.47],[34,1.28]]) {
    const first = start(b);
    for (let i = 0; i < RATE * 1.7; i++) {
      const t = i / RATE, p = period * (49 * t + 2.45 * (1 - Math.exp(-31 * t)));
      const v = weight * (sample(soft, p) + .38 * sample(sine, p * 2.34)) * smooth(t * 105) * Math.exp(-4.6 * t) * smooth(1.7 - t);
      left[first + i] += v;
      right[first + i] += v;
    }
  }
  let random = 7129;
  for (const b of [8, 24, 34]) {
    for (const ch of [left, right]) {
      let lo = 0, old = 0;
      for (let i = 0; i < RATE * 3; i++) {
        const t = i / RATE - 1.4;
        random = (Math.imul(1664525, random) + 1013904223) >>> 0;
        lo += .36 * (random / 2147483648 - 1 - lo);
        ch[start(b) - Math.round(1.4 * RATE) + i] += (lo - old) * .24 * smooth((t + 1.4) / 1.4) * Math.exp(-3 * Math.max(0, t));
        old = lo;
      }
    }
  }
  // Pull the orchestra away as Pip sits down. Answer the opening D-E
  // figure with a third, then let one high tonic ring as his eyes close.
  bow(40, 43, 3.9, .155, -.26);
  bow(40, 59, 4, .127, .34);
  bow(40.08, 66, 3.9, .09, -.2);
  bow(44, 50, 5.2, .125, .21);
  bow(44, 57, 5.1, .12, -.23);
  bow(44, 62, 5.3, .105, .32);
  for (const [b, p, gain] of [[40, 67, .21], [41, 71, .23], [42, 74, .31],
    [43.5, 76, .23], [44, 78, .32], [45, 81, .24], [46.8, 74, .31], [47.7, 86, .16]]) {
    key(b, p, gain, 2.95, -.07);
  }

  // A short crossfeed and soft limiting leave headroom for the live room
  // reverb. Nothing loops. Last droplets of sound fall away under the title.
  const wait = Math.round(.3 * RATE);
  for (let i = 0; i < length; i++) {
    const l = left[i] + (i > wait ? .15 * right[i - wait] : 0);
    const r = right[i] + (i > wait ? .15 * left[i - wait] : 0);
    const fade = smooth((length - 1 - i) / (.78 * RATE));
    left[i] = fade * .9 * Math.tanh(l * .62);
    right[i] = fade * .9 * Math.tanh(r * .62);
  }
  return { rate: RATE, channels: [left, right] };
}

if (typeof WorkerGlobalScope !== 'undefined') {
  const data = anthem();
  postMessage(data, data.channels.map(channel => channel.buffer));
}
