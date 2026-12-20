import test from 'node:test';
import assert from 'node:assert/strict';
import { challengeOf, challengeUrl, createClock, formatTime } from '../src/survival.js';

test('Survival time covers exactly one active life and persists the best', () => {
  let saved = null;
  const storage = { getItem: () => saved, setItem: (_, v) => { saved = v; } };
  const clock = createClock(storage);
  clock.start(false); clock.advance(100);
  assert.equal(clock.finish(), null);
  clock.start(true);
  for (let i = 0; i < 600; ++i) clock.advance(1 / 60);
  assert.deepEqual(clock.finish(), { value: 100, best: 100, record: true });
  clock.advance(2);
  assert.equal(clock.finish(), null);
  clock.start(true); clock.advance(.8);
  assert.deepEqual(clock.finish(), { value: 8, best: 100, record: false });
  assert.equal(createClock(storage).best, 100);
  assert.equal(formatTime(36019), '1:00:01.9');
});

test('Challenges discard practice flags and malformed targets, leaving records local', () => {
  const link = challengeUrl('https://example.org/game/?tour&v=test#part', 651);
  assert.equal(link, 'https://example.org/game/?survive=651');
  assert.equal(formatTime(challengeOf(new URL(link).search)), '01:05.1');
  for (const q of ['survive=1.2', 'survive=-1', 'survive=NaN', 'survive=1e12', '']) assert.equal(challengeOf(q), 0);
  const fail = () => { throw Error('Storage unavailable'); };
  const clock = createClock({ getItem: fail, setItem: fail });
  clock.start(true); clock.advance(2);
  assert.equal(clock.finish().best, 20);
});
