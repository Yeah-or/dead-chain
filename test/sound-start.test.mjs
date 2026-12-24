import assert from 'node:assert/strict';
import test from 'node:test';
import { createSound } from '../src/sound.js';

function fixture(t, mode) {
  let worker, opened = 0, early = 0;
  const allocated = [], started = [];
  const node = () => ({ connect() {}, gain: { setTargetAtTime() {} } });
  function make(count, length, rate) {
    const data = Array.from({ length: count }, () => new Float32Array(length));
    const b = { data, rate, copyToChannel(arr, i) { data[i].set(arr); }, getChannelData(i) { return data[i]; } };
    allocated.push(b);
    return b;
  }
  const ctx = {
    sampleRate: 48000, state: 'running', currentTime: 0,
    createBuffer: make, createGain: node, createConvolver: node,
    createDynamicsCompressor: () => ({ ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }),
    createBufferSource: () => ({ ...node(), playbackRate: {}, start() { started.push(this.buffer); } }),
  };
  const window = { AudioContext: function () { opened++; return ctx; } };
  if (mode !== 'absent') window.AudioBuffer = function ({ numberOfChannels, length, sampleRate }) {
    if (++early === 3 && mode === 'reject') throw Error('constructor unavailable');
    return make(numberOfChannels, length, sampleRate);
  };
  for (const [k, value] of Object.entries({ window, Worker: class {
    constructor() { worker = this; }
    terminate() { this.closed = true; }
  } })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value, configurable: true });
    t.after(() => { if (old) Object.defineProperty(globalThis, k, old); else delete globalThis[k]; });
  }
  const mono = new Float32Array(8), stereo = [mono, new Float32Array(8)];
  const bank = new Proxy({ echo: stereo, wind: stereo }, { get: (o, k) => o[k] ?? [mono] });
  const deliver = () => {
    worker.onmessage({ data: { bank, rate: 32000 } });
    assert.ok(worker.closed);
  };
  return { sound: createSound({ persist: false }), deliver, opened: () => opened, allocated, started };
}

for (const mode of ['early', 'late', 'absent', 'reject']) {
  test('sample bank preparation with ' + mode + ' worker or AudioBuffer', t => {
    const { sound, deliver, opened, allocated, started } = fixture(t, mode);
    if (mode === 'late') sound.wake();
    deliver();
    if (mode !== 'late') {
      sound.play('step');
      assert.equal(opened(), 0);
      assert.equal(started.length, 0);
    }
    const before = allocated.length;
    sound.wake(); sound.wake();
    assert.equal(opened(), 1);
    assert.equal(started.length, 1);
    assert.equal(started[0].rate, 32000);
    assert.equal(started[0].data.length, 2);
    assert.equal(allocated.at(-1).rate, 48000);
    assert.equal(allocated.filter(b => b.rate === 48000).length, 1);
    if (mode === 'early') {
      assert.ok(before > 25);
      assert.equal(allocated.length - before, 1, 'only device-rate echo is allocated on Play');
    } else if (mode === 'late') assert.equal(allocated.length, before);
    else assert.ok(allocated.length - before > 25);
  });
}
