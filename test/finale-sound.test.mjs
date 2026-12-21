import test from 'node:test';
import assert from 'node:assert/strict';
import { anthem } from '../src/anthem.js';
import { createSound } from '../src/sound.js';
import { finaleSounds } from '../src/synth.js';

const rate = 32000;
function rms(samples, start, end, hz = rate) {
  const window = samples.subarray(Math.round(start * hz), Math.round(end * hz));
  return Math.sqrt(window.reduce((s, value) => s + value ** 2, 0) / window.length);
}

test('each shot has a single bounded audio buffer with room for the next impact', () => {
  const cues = finaleSounds();
  let bytes = 0;
  for (const name of ['leapScore', 'seedScore', 'rootScore', 'fracture']) {
    assert.equal(cues[name].length, 1);
    const [b] = cues[name];
    bytes += b.byteLength;
    assert.ok(b.every(x => Math.abs(x) < .96), name);
    assert.equal(Math.abs(b[0]), 0);
    assert.ok(Math.abs(b.at(-1)) < .00001);
    assert.ok(rms(b, 0, b.length / rate) > .04, name);
  }
  assert.ok(bytes < 2.25e6);
  const [jump] = cues.leapScore, [flight] = cues.seedScore;
  assert.equal(jump.length, 3 * rate);
  assert.ok(rms(jump, 2, 2.5) > 2 * rms(jump, 0, .6));
  assert.equal(rms(jump, 2.91, 3), 0);
  assert.ok(rms(flight, 4.6, 4.85) < .001);
});

test('the closing score leaves room for Pip, swells at the flag and fades by the title', () => {
  const { rate, channels } = anthem();
  assert.equal(channels.length, 2);
  assert.ok(channels[0].byteLength + channels[1].byteLength < 7.7e6);
  assert.notDeepEqual(channels[0], channels[1]);
  for (const ch of channels) {
    assert.equal(ch.length / rate, 40);
    assert.ok(ch.every(x => Math.abs(x) < .91));
    assert.equal(Math.abs(ch[0]), 0);
    const at = (start, end) => rms(ch, start, end, rate);
    assert.ok(at(0, 1) > .08);
    assert.ok(at(27.2, 30.4) > 1.25 * at(13, 16));
    assert.ok(at(27.2, 30.4) > 1.15 * at(2, 6));
    assert.ok(at(33.5, 36.3) > .045 && at(33.5, 36.3) < at(27.2,30.4) * .62);
    assert.ok(at(39.95, 40) < .001);
  }
});

test('one lazy worker and one music voice, with mute, pause and drift correction', t => {
  const workers = [], sources = [];
  const node = () => ({ connect(to) { this.output ??= to; }, disconnect() { this.output = null; } });
  const ctx = {
    state: 'running', currentTime: 4, destination: node(),
    createGain: () => ({ ...node(), gain: { setTargetAtTime(value) { this.value = value; } } }),
    createDynamicsCompressor: () => ({ ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }),
    createConvolver: node,
    createBuffer: (count, n, hz) => ({ duration: n / hz, copyToChannel() {} }),
    createBufferSource: () => ({
      ...node(),
      start(when, offset) { this.offset = offset; sources.push(this); },
      stop(when) { this.stopAt = when; },
    }),
  };
  const restore = ['window', 'Worker'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  t.after(() => {
    for (const [key, desc] of restore) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
  });
  globalThis.window = { AudioContext: function () { return ctx; } };
  globalThis.Worker = class {
    constructor(url) { this.url = url; workers.push(this); }
    terminate() { this.closed = true; }
  };
  const sound = createSound({ persist: false });
  sound.wake();
  assert.equal(workers.length, 1);
  sound.prepareAnthem();
  sound.prepareAnthem();
  assert.equal(workers.length, 2);
  assert.match(workers[1].url.pathname, /anthem\.js$/);
  sound.anthem(0);
  assert.equal(sources.length, 0);
  workers[1].onmessage({ data: { rate: 24000, channels: [new Float32Array(24000), new Float32Array(24000)] } });
  assert.ok(workers[1].closed);
  sound.anthem(.05);
  ctx.currentTime += .03;
  sound.anthem(.08);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].offset, .05);
  sound.hush(true);
  assert.equal(sources[0].output.gain.value, 0);
  sound.hush(false);
  assert.ok(sources[0].output.gain.value > 0);
  ctx.state = 'suspended';
  ctx.currentTime += .8;
  sound.anthem(.15);
  assert.equal(sources.length, 1);
  ctx.state = 'running';
  sound.anthem(.15);
  assert.equal(sources.length, 2);
  assert.equal(sources[0].output.gain.value, 0);
  assert.ok(sources[0].stopAt > ctx.currentTime);
  assert.equal(sources[1].offset, .15);
  sources[0].onended();
  sound.anthem(.16);
  assert.equal(sources.length, 2);
  sources[1].onended();
  assert.equal(sources[1].output, null);
  sound.anthem(.99);
  assert.equal(sources.length, 2);
});
