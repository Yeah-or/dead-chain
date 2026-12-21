import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene } from 'three';
import { SPAWN, anyTangent, walk } from '../src/sphere.js';
import { createBurial, AHEAD, SILENCE } from '../src/burial.js';

test('one play action and the INJ objective are available before the run', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const menu = html.match(/<main id="title">([\s\S]+?)<\/main>/)[1];
  assert.equal(menu.match(/id="start"/g).length, 1);
  assert.doesNotMatch(menu, /id="(?:cast|horde|tour|modes)"|World tour|Horde|Characters/i);
  assert.match(menu, /INJ headstone beside it to win/);
  assert.match(menu, /blue and violet/);
  assert.match(menu, /How to play/);
  const actions = menu.match(/<div class="start-row">([\s\S]+?)<\/div>/)[1];
  assert.match(actions, /id="start"[\s\S]+id="x-title"[^>]*>Connect X<\/button>/);
  assert.equal(menu.match(/id="x-title"/g).length, 1);
});

test('Pip can place the stone at the glowing slot and leave on foot or by jumping', () => {
  const scene = new Scene(), dir = SPAWN.clone(), forward = anyTangent(dir);
  const scale = .74, events = [], noop = () => {};
  let carried = 0;
  const burial = createBurial(scene, { graves: [{ dir, forward }] }, {
    pip: {carry: () => carried++}, scale, sound: {play: noop},
    say: (...args) => events.push(args), dust: noop, dig: noop, mark: noop,
  });
  const state = { grounded: true };
  const up = walk(dir,forward,20), heading = anyTangent(up), view = heading.clone();
  const step = (n, opts) => {
    for (let f = 0; f < n; f++) burial.update(1/60, {up,heading,view,state,playing:true,...opts});
  };
  step(1);
  assert.equal(burial.begin(state), false);
  up.copy(walk(dir, forward, -(2.75+AHEAD*scale))); heading.copy(anyTangent(up)); view.copy(heading);
  step(1);
  assert.ok(burial.near);
  assert.equal(burial.begin({grounded:false}), false);
  assert.ok(burial.begin(state));
  step(150);
  assert.equal(burial.pose.phase,'work');
  const progress = burial.depth;
  assert.ok(progress > 0 && progress < 1);
  burial.order();
  assert.ok(burial.depth < progress);
  step(60 * (SILENCE + 1));
  assert.ok(burial.pose.full);
  burial.block();
  assert.ok(burial.depth < 1);
  step(1,{jump:true}); step(35);
  assert.equal(burial.pose,null);
  assert.equal(carried,1);
  assert.ok(burial.begin(state));
  step(14); step(1,{steering:true}); step(35);
  assert.equal(carried,2);
  assert.doesNotMatch(events.flat().join(' '), /order|quiet|block|transaction|impossible/i);
});
