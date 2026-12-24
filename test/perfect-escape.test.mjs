import test from 'node:test';
import assert from 'node:assert/strict';
import { createPerfectEscape } from '../src/perfect-escape.js';

test('Perfect Escape recovers in 200 ms, regardless of frame pacing', () => {
  for (const hz of [24, 30, 60, 120, 144]) {
    const cue = createPerfectEscape(), state = { boost: 0 };
    cue.trigger(state, 1);
    assert.equal(state.boost, 1.5);
    assert.equal(cue.advance(0), 0);
    let elapsed = 0;
    for (let i = 0; i < hz; i++) elapsed += cue.advance(1 / hz);
    assert.ok(Math.abs(elapsed - .935) < 1e-8);
    assert.equal(cue.count, 1);
    assert.equal(cue.advance(.01), .01);
  }
});

test('gates retain longer boosts, reduced motion skips time warp and new lives start clean', () => {
  const cue = createPerfectEscape(), state = { boost: 6.4 };
  cue.trigger(state, .15);
  assert.equal(cue.advance(.08), .08);
  assert.equal(state.boost, 6.4);
  cue.trigger(state, 1);
  assert.equal(cue.count, 2);
  assert.ok(cue.advance(.02) < .01);
  cue.reset();
  assert.equal(cue.count, 0);
  assert.equal(cue.advance(.08), .08);
});
