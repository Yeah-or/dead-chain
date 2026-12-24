// Plays the sounds from synth.js and anthem.js: where they come from, how loud, how many at
// once. Browsers keep it silent until the player first presses Run.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// --- Playback ---------------------------------------------------------------
// base loudness, echo send, minimum gap, concurrent voices, fixed pitch
const KINDS = {
  lift: [.48, .18, 1, 1, true],
  leapScore: [.26, .21, 1, 1, true], seedScore: [.19, .28, 1, 1, true],
  rootScore: [.31, .32, 1, 1, true],
  fracture: [.66, .22, .2, 1],
  salute: [0.9, 0.52, 0.18, 4],
  heart: [0.5, 0, 0.1, 2], step: [0.3, 0.03, 0.05, 3], dig: [0.5, 0.25, 0.09, 5], scrape: [0.26, 0.15, 0.1, 4],
  burst: [0.6, 0.3, 0.12, 4], slab: [0.8, 0.3, 0, 2], tamp: [0.5, 0.15, 0.1, 2], heave: [0.5, 0.1, 0, 2], rope: [0.5, 0.1, 0, 1],
  groan: [0.62, 0.45, 0.45, 4], strain: [0.42, 0.35, 0.3, 4], caught: [0.7, 0.35, 0, 1], jump: [0.2, 0.05, 0, 1], land: [0.42, 0.06, 0, 1],
  bark: [0.5, 0.35, 0.22, 4], growl: [0.5, 0.25, 0.5, 2], meow: [0.46, 0.4, 0.3, 4], hiss: [0.42, 0.2, 0.4, 2], sniff: [0.55, 0.1, 0.5, 2], trickle: [0.5, 0.1, 0.6, 2],
  draw: [0.3, 0.3, 0.15, 3], slash: [0.55, 0.2, 0.1, 3], notes: [0.4, 0.1, 0.05, 4], slap: [0.6, 0.1, 0.12, 2],
  quake: [0.9, 0.2, 2, 2], stomp: [0.7, 0.2, 0.12, 3],
  bell: [1, 0.55, 0.8, 1], splash: [0.55, 0.18, 0.08, 3], gate: [0.4, 0.35, 0.05, 3],
  breath: [0.5, 0.08, 0.2, 1], unfurl: [0.5, 0.15, 0.2, 2],
  bury: [0.85, 0.3, 0, 1], wings: [0.34, 0.1, 0.12, 3], chirp: [0.16, 0.3, 0.25, 3],
};
const KEY = 'dead-chain:muted', MUSIC = 'dead-chain:music';
// The records at the Inj Lounge, in the order they are put on
const RECORDS = [['dance2', 'Lights Out'], ['dance3', 'Grave Shift'], ['dance4', 'Pump the Crypt'], ['dance5', 'Bone Rave'], ['dance', 'The Last Record']];

export function createSound({ persist = true } = {}) {
  let bank = null, RATE = 0, muted = false, ctx = null, out, dry, wet, air, ear = null, right = null;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
  const busy = {}, buffers = {}; let tunes = [], which = -1, song = null, nudged = 0, hushUntil = 0;
  let theme = null, bed = null, wanted = false, quiet = false; // the music of the run: its loop, the one playing, whether the run wants it, whether the player has turned it off
  try { quiet = localStorage.getItem(MUSIC) === '0'; } catch { /* private mode */ }
  const worker = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    bank = data.bank; RATE = data.rate; worker.terminate();
    if (ctx) fill();
    else if (typeof window.AudioBuffer === 'function') {
      // Copy the worker's samples while the loading screen or menu is up.
      // Creating the device and starting voices still require the gesture.
      try { prepare(); } catch { /* Older browsers need ctx.createBuffer on wake. */ }
    }
  };

  const buffer = (channels, rate = RATE) => {
    const b = ctx ? ctx.createBuffer(channels.length, channels[0].length, rate)
      : new window.AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: rate });
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  };
  function wire(context) {
    ctx = context;
    out = ctx.createGain(); out.gain.value = muted ? 0 : 1;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.2;
    dry = ctx.createGain(); wet = ctx.createConvolver(); air = ctx.createGain();
    air.gain.value = 0;
    dry.connect(limit); wet.connect(limit); air.connect(limit); limit.connect(out); out.connect(ctx.destination);
    if (bank) fill();
  }
  let wind = null;
  function prepare() {
    // Commit as one bank. A rejected constructor must leave the raw samples
    // intact so the context path can retry without using partial buffers.
    const clips = {};
    for (const k in KINDS) clips[k] = bank[k].map((a) => buffer([a]));
    const records = RECORDS.map(([k]) => buffer(bank[k])), score = buffer(bank.score);
    wind = buffer(bank.wind);
    Object.assign(buffers, clips); tunes = records; theme = score;
    bank = { echo: bank.echo };
  }
  function fill() {
    if (!wind) prepare();
    // Echo has to match the device's own sample rate, unlike everything else
    const rate = ctx.sampleRate, k = RATE / rate, n = Math.floor((bank.echo[0].length - 1) / k), tail = ctx.createBuffer(2, n, rate);
    bank.echo.forEach((from, c) => { const to = tail.getChannelData(c); for (let i = 0; i < n; i++) { const x = i * k, j = Math.floor(x); to[i] = from[j] + (from[j + 1] - from[j]) * (x - j); } });
    wet.buffer = tail;
    const loop = ctx.createBufferSource();
    loop.buffer = wind; wind = null; loop.loop = true; loop.connect(air); loop.start();
    air.gain.setTargetAtTime(0.2, ctx.currentTime, 1.2);
    bank = null; // the context has its own copy
  }

  // A single non-looping stereo performance, rendered only for a player who
  // reaches the film. Keep the normal loading worker and the run free of it.
  let orchestra = null, recording = null, performanceTrack = null;
  const level = () => quiet ? 0 : .32;
  function prepareAnthem() {
    if (!ctx || orchestra || recording) return;
    try {
      orchestra = new Worker(new URL('./anthem.js', import.meta.url), { type: 'module' });
    } catch { return; } // The film can still play if another worker can't start.
    const release = () => { orchestra.terminate(); orchestra = null; };
    orchestra.onerror = release;
    orchestra.onmessage = ({ data }) => {
      recording = buffer(data.channels, data.rate);
      release();
    };
  }
  function anthem(elapsed) {
    if (!recording || !Number.isFinite(elapsed) || elapsed < 0) return;
    if (elapsed >= recording.duration) { recording = null; return; }
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (performanceTrack) {
      // Animation uses capped steps. Crossfade back on cue after a tab
      // suspension or a long stall, without changing the music's pitch.
      if (Math.abs(now - performanceTrack.origin - elapsed) < .22) return;
      performanceTrack.g.gain.setTargetAtTime(0, now, .018);
      performanceTrack.src.stop(now + .12);
    }
    const src = ctx.createBufferSource(), g = ctx.createGain(), send = ctx.createGain();
    src.buffer = recording;
    g.gain.value = 0;
    send.gain.value = .29;
    src.connect(g); g.connect(dry); g.connect(send); send.connect(wet);
    src.onended = () => {
      for (const node of [src, g, send]) node.disconnect();
      if (performanceTrack?.src === src) {
        performanceTrack = null;
        recording = null;
      }
    };
    src.start(now, elapsed);
    g.gain.setTargetAtTime(level(), now, .018);
    performanceTrack = { src, g, origin: now - elapsed };
  }

  const api = {
    prepareAnthem, anthem,
    // Must first be called from a click or a tap
    wake() {
      api.asleep = false;
      try {
        if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; wire(new C()); }
        if (ctx.state !== 'running') ctx.resume?.()?.catch(() => {});
      } catch { /* no sound today; the game goes on */ }
    },
    asleep: false,
    revive() { if (ctx && ctx.state !== 'running') ctx.resume?.()?.catch(() => {}); },
    sleep() { api.asleep = true; if (ctx?.state === 'running') ctx.suspend().catch(() => {}); },
    get muted() { return muted; },
    mute(on) {
      muted = on;
      if (persist) try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ }
      if (ctx) out.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.03);
    },
    // The record at the lounge: on, or off
    music(on) {
      if (!ctx || !tunes.length || !!song === on) return;
      if (on) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = tunes[Math.max(0, which)]; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = 0.12; g.connect(s); s.connect(wet); src.start(); g.gain.setTargetAtTime(0.5, ctx.currentTime, 0.12); song = { src, g, s }; api.score(wanted); }
      else { const { src, g, s } = song; song = null; api.score(wanted); g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { try { src.stop(); for (const n of [src, g, s]) n.disconnect(); } catch { /* already gone */ } }, 1300); }
    },
    // The next record goes on the deck: its name
    record() { if (song) api.music(false); which = (which + 1) % RECORDS.length; return RECORDS[which][1]; },
    // The music of the run. It gives way to a record at the lounge, and the player can turn it off without losing the rest
    score(on) {
      wanted = on; if (!ctx || !theme) return;
      const play = on && !quiet && !song;
      if (play && !bed) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = theme; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(dry); const s = ctx.createGain(); s.gain.value = 0.2; g.connect(s); s.connect(wet); src.start(); bed = { src, g, on: false }; }
      if (bed && bed.on !== play) { bed.on = play; bed.g.gain.setTargetAtTime(play ? 0.34 : 0, ctx.currentTime, play ? 0.9 : 0.25); }
    },
    get quiet() { return quiet; },
    hush(on) {
      quiet = on;
      if (persist) try { localStorage.setItem(MUSIC, on ? '0' : '1'); } catch { /* private mode */ }
      if (performanceTrack) performanceTrack.g.gain.setTargetAtTime(level(), ctx.currentTime, .04);
      api.score(wanted);
    },
    // Where the listener is, and which way is right
    listen(position, side) { ear = position; right = side; },
    play(kind, { gain = 1, rate = 1, at = null, reach = 9 } = {}) {
      if (!ctx || !buffers[kind] || !Number.isFinite(gain) || !Number.isFinite(rate) || rate <= 0) return;
      if (ctx.state !== 'running') { if (!api.asleep && performance.now() - nudged > 1500) { nudged = performance.now(); ctx.resume?.()?.catch(() => {}); } return; } // put to sleep by the browser, not by us: wake it
      const [level, send, gap, most, fixed] = KINDS[kind], now = ctx.currentTime, b = (busy[kind] ||= { last: -9, n: 0 });
      if (now - b.last > 6) b.n = 0; // whatever was counted as still sounding is long over
      if (now - b.last < gap || b.n >= most) return;
      let pan = 0;
      if (at && ear) {
        const x = at.x - ear.x, y = at.y - ear.y, z = at.z - ear.z, d = Math.hypot(x, y, z);
        gain /= 1 + (d / reach) ** 2;
        if (gain < 0.02) return;
        pan = clamp(((x * right.x + y * right.y + z * right.z) / Math.max(d, 3)) * 0.8, -0.8, 0.8);
      }
      const src = ctx.createBufferSource(), g = ctx.createGain(), list = buffers[kind];
      src.buffer = list[Math.floor(Math.random() * list.length)];
      src.playbackRate.value = fixed ? rate : rate * (0.95 + Math.random() * 0.1);
      // Leave the last part of the flight quiet. The audio clock also
      // stops on suspend, and the heartbeat recovers even if playback ends.
      if (kind === 'leapScore' || kind === 'seedScore') hushUntil = now + src.buffer.duration / rate + .42;
      if (kind === 'heart' && (hushUntil > now || performanceTrack)) gain *= .14;
      g.gain.value = gain * level;
      src.connect(g);
      let end = g;
      if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = pan; g.connect(end); }
      end.connect(dry);
      let s = null;
      if (send) { s = ctx.createGain(); s.gain.value = send; end.connect(s); s.connect(wet); }
      b.last = now; b.n++;
      if (at && !Number.isFinite(g.gain.value)) g.gain.value = 0;
      src.onended = () => { b.n--; for (const n of [src, g, end, s]) n?.disconnect(); };
      src.start();
    },
  };
  if (import.meta.env?.DEV) Object.defineProperty(api, 'state', { get: () => ctx?.state });
  return api;
}
