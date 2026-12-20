import test from 'node:test';
import assert from 'node:assert/strict';
import { finaleSounds } from '../src/synth.js';

const rate = 32000;
function rms(samples, start, end) {
  const window = samples.subarray(Math.round(start * rate), Math.round(end * rate));
  return Math.sqrt(window.reduce((s, value) => s + value ** 2, 0) / window.length);
}

test('each shot has a single bounded audio buffer with room for the next impact', () => {
  const cues = finaleSounds();
  let bytes = 0;
  for (const name of ['leapScore', 'seedScore', 'rootScore', 'dawnScore', 'fracture']) {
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
