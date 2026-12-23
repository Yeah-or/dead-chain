// The playroom under the hut: the hall, how bodies move in it, who is winning, and what Benny makes of it
import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, START, SLOT, buildLevel } from '../src/tag/level.js';
import { PIP, BENNY, apex, blocked, createBody, stepBody, touching } from '../src/tag/body.js';
import { buildNav, nodeAt, travel } from '../src/tag/nav.js';
import { createBrain } from '../src/tag/brain.js';
import { createTag, paceAt, TOP_LEVEL, ROUND, READY, PAUSE } from '../src/tag/rules.js';

const solids = buildLevel(), DT = 1 / 60, STILL = { x: 0, z: 0, jump: false, slide: false };
const maps = { pip: buildNav(solids, PIP), benny: buildNav(solids, BENNY) };

test('the hall is built inside its walls and both of them start with room to stand', () => {
  for (const s of solids) {
    assert.ok(s.x0 >= HALL.x0 && s.x1 <= HALL.x1 && s.z0 >= HALL.z0 && s.z1 <= HALL.z1 && s.y0 >= 0 && s.y1 <= HALL.top - 2, `${s.kind} at ${s.x0},${s.z0} is inside the hall`);
    assert.ok(s.x1 > s.x0 && s.y1 > s.y0 && s.z1 > s.z0, 'and has a size');
  }
  assert.equal(blocked(solids, START.pip.x, 0, START.pip.z, PIP.r, PIP.h), false);
  assert.equal(blocked(solids, START.benny.x, 0, START.benny.z, BENNY.r, BENNY.h), false);
  assert.ok(Math.hypot(START.pip.x - START.benny.x, START.pip.z - START.benny.z) > 50, 'they start at opposite ends');
});

test('there is nowhere either of them can stand that the other cannot get to', () => {
  const squares = nav => nav.nodes.map(n => [n.x, n.y, n.z]);
  assert.deepEqual(squares(maps.benny), squares(maps.pip), 'both can stand upright on all the same floors');
  for (const who of ['pip', 'benny']) {
    const nav = maps[who], from = nodeAt(nav, START[who].x, 0, START[who].z), { time } = travel(nav, from);
    let lost = 0, far = 0;
    for (const n of nav.nodes) { if (!isFinite(time[n.id])) lost++; else far = Math.max(far, time[n.id]); }
    assert.equal(lost, 0, `${who} can reach every square`);
    assert.ok(far < 12, `${who} is never more than a few seconds from anywhere (${far.toFixed(1)} s)`);
  }
});

test('Benny sprints through the hub, both rack aisles and the whole order book in either direction', () => {
  const lanes = [[-9, 0, 9, 0], [0, -6, 0, 7], [-22, 20, 22, 20]];
  for (const side of [-1, 1]) {
    lanes.push([side * 21, -11.5, side * 30, -11.5]);
    for (const x of [7.5, 14]) lanes.push([side * x, 12.6, side * x, 21]);
  }
  for (const [x, z, X, Z] of lanes) for (const back of [false, true]) {
    const b = createBody(BENNY, back ? { x: X, z: Z } : { x, z });
    const cmd = { x: Math.sign(X - x) * (back ? -1 : 1), z: Math.sign(Z - z) * (back ? -1 : 1) };
    const length = Math.hypot(X - x, Z - z);
    b.vx = cmd.x * BENNY.speed; b.vz = cmd.z * BENNY.speed;
    for (let step = 1; step <= Math.floor(length / (BENNY.speed * DT)); step++) {
      stepBody(b, cmd, solids, DT);
      assert.equal(b.low, false);
      assert.equal(b.y, 0);
      assert.ok(Math.abs(Math.hypot(b.vx, b.vz) - BENNY.speed) < 1e-5, `clear lane at ${b.x}, ${b.z}`);
    }
  }
});

test('a jump at a ledge within reach is a pull up on to it', () => {
  // The first tier of the hub is a metre and a half up
  const b = createBody(PIP, { x: -9, z: 3 }); let t = 0, climbed = false;
  while (t < 4 && b.y < 1.49) { for (const e of stepBody(b, { x: 1, z: 0, jump: b.grounded && b.x > -8.6, slide: false }, solids, DT)) climbed ||= e === 'climb' || e === 'jump'; t += DT; }
  assert.ok(climbed && b.y >= 1.49, `Pip is up on the hub in ${t.toFixed(1)} s`);
});

test('a pump pad throws whoever steps on it higher than a jump would', () => {
  const pad = solids.find((s) => s.kind === 'pad'), b = createBody(PIP, { x: (pad.x0 + pad.x1) / 2, z: pad.z0 - 1 });
  let top = 0;
  for (let t = 0; t < 2.5; t += DT) { stepBody(b, { x: 0, z: b.z < (pad.z0 + pad.z1) / 2 ? 1 : 0, jump: false, slide: false }, solids, DT); top = Math.max(top, b.y); }
  assert.ok(top > apex(PIP) * 2, `${top.toFixed(1)} m up`);
});

test('tag: a catch is a point to whoever is it, a minute survived is a point to the other, and they change places', () => {
  const g = createTag();
  const wait = (secs, caught = false) => { let said = null; for (let t = 0; t < secs && !said; t += DT) said = g.update(DT, caught); return said; };
  assert.equal(g.hunter, 'benny'); assert.equal(g.phase, 'ready');
  assert.equal(wait(READY + 0.1), 'go');
  assert.equal(wait(5), null);
  assert.equal(g.update(DT, true), 'catch'); assert.deepEqual({ ...g.score }, { pip: 0, benny: 1 });
  assert.equal(wait(PAUSE + 0.1), 'next'); assert.equal(g.hunter, 'pip'); assert.equal(g.round, 2);
  assert.equal(wait(READY + 0.1), 'go');
  assert.equal(wait(ROUND + 1), 'escape', 'the minute runs out'); assert.deepEqual({ ...g.score }, { pip: 0, benny: 2 }, 'and Benny, who was hunted, has the point');
  assert.equal(wait(PAUSE + 0.1), 'over'); assert.equal(g.winner, 'benny');
});

test('tag: one ahead is not enough, the game goes on until somebody leads by two', () => {
  const g = createTag();
  const round = (caught) => { let said; do said = g.update(DT, g.phase === 'play' && caught); while (said !== 'next' && said !== 'over'); return said; };
  assert.equal(round(true), 'next');  // Benny catches: 0 1
  assert.equal(round(true), 'next');  // Pip catches: 1 1
  assert.equal(round(false), 'next'); // Pip gets away from Benny: 2 1
  assert.equal(round(true), 'over');  // Pip catches: 3 1
  assert.deepEqual({ ...g.score }, { pip: 3, benny: 1 }); assert.equal(g.winner, 'pip');
  g.reset(); assert.equal(g.phase, 'ready'); assert.deepEqual({ ...g.score }, { pip: 0, benny: 0 });
});

// One round with Benny's brain on Benny and something else moving Pip
function chase(role, pipAt, steer, secs, pace = 1) {
  const pip = createBody(PIP, pipAt), ben = createBody(BENNY, START.benny), brain = createBrain(maps.benny, maps.pip, solids);
  ben.pace = pace;
  brain.reset();
  const hunter = role === 'hunt' ? ben : pip, prey = role === 'hunt' ? pip : ben;
  for (let t = 0; t < secs; t += DT) {
    stepBody(ben, brain.think(ben, pip, role, DT), solids, DT);
    stepBody(pip, steer ? steer(pip, ben) : STILL, solids, DT);
    if (touching(hunter, prey)) return t;
  }
  return Infinity;
}

test('Benny runs down a Pip who stands still, wherever he stands', () => {
  assert.ok(chase('hunt', START.pip, null, 12) < 9, 'across the open floor');
  assert.ok(chase('hunt', { x: 0, z: 0 }, null, 8) < 6, 'in the middle of the hub at full speed');
  const top = chase('hunt', { x: 0, y: 4.5, z: 0 }, null, 20);
  assert.ok(top < 14, `on top of the hub (${top.toFixed(1)} s)`);
  const deck = chase('hunt', { x: -29, y: 5, z: 19 }, null, 25);
  assert.ok(deck < 18, `up on the corner tower (${deck.toFixed(1)} s)`);
});

test('waiting in the former hiding places, on top of them or at the lip of a catwalk loses the chase', () => {
  const spots = [[11, 0, 20], [-11, 0, 20], [25, 0, -11.5], [-25, 0, -11.5],
    [-24.5, 3, -11.5], [9.5, 3, .5], [4.5, 3, 7.5], [10.5, 3, 1.3], [15.5, 4.5, 3.5]];
  // For the full, slower physics sweep: TAG_SWEEP=1 node --test test/tag.test.mjs
  if (process.env.TAG_SWEEP === '1') for (const n of maps.pip.nodes) spots.push([n.x, n.y, n.z]);
  for (const level of [1, TOP_LEVEL]) {
    for (const [x, y, z] of spots) {
      assert.equal(blocked(solids, x, y, z, PIP.r, PIP.h), false);
      const id = nodeAt(maps.benny, x, y, z);
      assert.equal(maps.benny.nodes[id].y, y, 'target the correct level even at the edge of a platform');
      const time = chase('hunt', { x, y, z }, null, 15, paceAt(level, true));
      assert.ok(time < 15, `level ${level} at ${x},${y},${z} after ${time.toFixed(2)}s`);
    }
  }
});

test('Benny is not run down by a Pip who only runs straight at him', () => {
  const straight = (pip, ben) => { const dx = ben.x - pip.x, dz = ben.z - pip.z, d = Math.hypot(dx, dz) || 1; return { x: dx / d, z: dz / d, jump: false, slide: false }; };
  assert.equal(chase('flee', START.pip, straight, 30), Infinity);
});

test('a vent lets a sliding Pip through without slowing and nobody else', () => {
  assert.ok(PIP.low < SLOT && PIP.h > SLOT && BENNY.h > SLOT);
  const run = (kind, slide) => { const b = createBody(kind, { x: -25, z: 0 }), said = []; for (let t = 0; t < 1.6; t += DT) said.push(...stepBody(b, { x: 1, z: 0, jump: false, slide: slide && b.x > -21.6 }, solids, DT)); return { b, said }; };
  const slid = run(PIP, true); assert.ok(slid.b.x > -18.5 && slid.said.includes('under') && slid.b.flow > 0, `got to ${slid.b.x.toFixed(1)}`);
  assert.ok(run(PIP, false).b.x < -20); assert.ok(run(BENNY, true).b.x < -20);
});

test('letting go during a slide cannot leave Pip parked under a vent or rail', () => {
  const pip = createBody(PIP, { x: -25.3, z: 0 });
  pip.vx = PIP.speed;
  stepBody(pip, { ...STILL, slide: true }, solids, DT);
  while (pip.slide > 0) stepBody(pip, STILL, solids, DT);
  assert.ok(pip.low && pip.x > -20 && pip.x < -19, 'slide expires under the vent');
  for (let i = 0; i < 30; i++) stepBody(pip, STILL, solids, DT);
  assert.ok(!pip.low && pip.x > -19 + PIP.r, 'Pip coasts out on the far side');

  for (const s of solids.filter(s => s.kind === 'vent' || s.kind === 'bar')) {
    const at = { x: (s.x0 + s.x1) / 2, y: Math.floor(s.y0), z: (s.z0 + s.z1) / 2 };
    const axis = s.x1 - s.x0 < s.z1 - s.z0 ? 'x' : 'z';
    const b = createBody(PIP, at);
    b.low = true;
    assert.ok(blocked(solids, b.x, b.y, b.z, PIP.r, PIP.h));
    for (let i = 0; i < 18; i++) stepBody(b, STILL, solids, DT);
    assert.ok(!b.low && Math.abs(b[axis] - at[axis]) >= PIP.r, `${s.kind} at ${b.x},${b.z}`);
    assert.ok(!blocked(solids, b.x, b.y, b.z, PIP.r, PIP.h));
  }
});
test('flow comes from obstacles and not from hopping on the spot, makes him quicker, and runs out', () => {
  const hop = createBody(PIP, { x: -22, z: 12 }); for (let t = 0; t < 4; t += DT) stepBody(hop, { x: 0, z: 0, jump: hop.grounded, slide: false }, solids, DT); assert.ok(hop.flow < 0.05, `${hop.flow}`);
  const top = (flow) => { const b = createBody(PIP, { x: -10, z: -20.5 }); b.flow = flow; let v = 0; for (let t = 0; t < 1; t += DT) { stepBody(b, { x: 1, z: 0, jump: false, slide: false }, solids, DT); v = Math.max(v, b.vx); } return { v, left: b.flow }; };
  assert.ok(top(1).v > top(0).v * 1.15); assert.ok(top(1).left < 0.9); assert.ok(top(1).v > BENNY.speed * paceAt(1, true), 'at full flow he gets away');
  assert.ok(top(0).v < BENNY.speed * paceAt(1, true), 'and without it he does not');
});
test('Benny is quicker at every level, and stops getting quicker', () => {
  for (const hunting of [true, false]) { for (let l = 2; l <= TOP_LEVEL; l++) assert.ok(paceAt(l, hunting) > paceAt(l - 1, hunting)); assert.equal(paceAt(99, hunting), paceAt(TOP_LEVEL, hunting)); assert.ok(paceAt(TOP_LEVEL, hunting, -2) <= 1 + PIP.rush + 0.03); }
});
