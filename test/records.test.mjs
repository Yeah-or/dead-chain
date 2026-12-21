import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createRecords } from '../src/records.js';
import worker from '../leaderboard/worker.js';

const migration = readFileSync(new URL('../leaderboard/drizzle/0000_records.sql', import.meta.url), 'utf8');
const origin = 'https://yeah-or.github.io';

function server(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(migration);
  // Use the production SQL. Only adapt the result shape to D1.
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      const bind = (...args) => ({
        first: () => stmt.get(...args) ?? null,
        all: () => ({ results: stmt.all(...args) }),
      });
      return { bind, ...bind() };
    },
  };
  let now = 1700000000000;
  t.mock.method(Date, 'now', () => now);
  const tick = seconds => { now += seconds * 1000; };
  const request = (query, init) => worker.fetch(new Request('https://ranks.example/v1' + query, init), { DB });
  const post = (data, headers = {}) => request('', {
    method: 'POST', headers: { origin, 'Content-Type': 'application/json', ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  });
  async function rows(name) {
    const res = await request('?board=' + name, { headers: { origin } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await res.json();
    assert.equal(body.board, name);
    return body.rows;
  }
  function client() {
    const credential = randomUUID(), journey = randomUUID();
    const events = [];
    const run = createRecords(null, payload => events.push({ credential, journey, ...payload }));
    async function flush() {
      let id;
      for (const payload of events.splice(0)) {
        const res = await post(payload);
        assert.equal(res.status, 200, payload.event);
        id = (await res.json()).id;
      }
      return id;
    }
    return { run, flush, events, credential, journey };
  }
  return { request, post, tick, rows, client, db };
}

test('placement is optional and only accepts a single positive, safe decimal id', async t => {
  const { request } = server(t);
  const get = query => request('?board=distance' + query);
  assert.deepEqual(await (await get('')).json(), { board: 'distance', rows: [] });
  assert.deepEqual(await (await get('&id=1')).json(), { board: 'distance', rows: [], mine: null });
  for (const raw of ['', '0', '-1', '01', '1.2', '1e2', '+1', '1&id=2', '9007199254740992', '1 OR 1']) {
    assert.equal((await get('&id=' + raw)).status, 400, raw);
  }
  assert.equal((await request('?board=credential&id=1')).status, 400);
});

test('placement uses the same tie break on and beyond the 25th row in both directions', async t => {
  const { db, request } = server(t);
  const add = db.prepare('INSERT INTO runners(credential, journey, started, updated, proofs, distance) VALUES(?,?,0,0,?,?)');
  add.run(randomUUID(), randomUUID(), null, null);
  for (let i = 1; i <= 28; i++) {
    const value = i <= 24 ? i : i <= 27 ? 25 : 26;
    add.run(randomUUID(), randomUUID(), 200 + value, 100 - value);
  }
  for (const board of ['proofs', 'distance']) {
    const lookup = async id => (await request('?board=' + board + '&id=' + id)).json();
    const value = board === 'proofs' ? 225 : 75;
    for (const id of [26, 27, 28]) {
      const result = await lookup(id);
      assert.equal(result.rows.length, 25);
      assert.deepEqual(result.rows.at(-1), { id: 26, value });
      assert.deepEqual(result.mine, { id, value, rank: id - 1 });
    }
    assert.equal((await lookup(1)).mine, null);
    assert.equal((await lookup(9999)).mine, null);
  }
});

test('progress writes only improved board columns and preserves better scores', async t => {
  const { db, post, tick, client, rows } = server(t);
  const { credential, journey } = client();
  const send = (elapsed, score) => post({ credential, journey, elapsed, score, event: elapsed ? 'progress' : 'start' });
  const { id } = await (await send(0)).json();
  tick(10);
  assert.equal((await send(100, { combo: 6, distance: 31 })).status, 200);
  db.exec(`CREATE TRIGGER unchanged BEFORE UPDATE OF combo, proofs, clean, survival ON runners
    BEGIN SELECT RAISE(ABORT, 'Unnecessary index write'); END`);
  tick(10);
  assert.equal((await send(200, { combo: 6, distance: 40 })).status, 200);
  tick(10);
  assert.equal((await send(300, { combo: 5, distance: 20 })).status, 200);
  assert.deepEqual(await rows('combo'), [{ id, value: 6 }]);
  assert.deepEqual(await rows('distance'), [{ id, value: 40 }]);
});

test('shelter pauses survival only, snapshots do not change, and local bests persist', () => {
  const events = [];
  const saved = new Map();
  const storage = { getItem: k => saved.get(k), setItem: (k, value) => saved.set(k, value) };
  const run = createRecords(storage, event => events.push(event));
  assert.equal(run.advance(10, false, 10), 0);
  run.start(0, 0);
  for (const dt of [0, -2, NaN, Infinity]) assert.equal(run.advance(dt, false, 900), 0);
  run.trick(3);
  run.trick(2);
  assert.equal(run.advance(6.4, false, 18.4), 6.4);
  assert.equal(run.advance(3.6, true, 18.4), 0);
  assert.deepEqual(events[1], {
    event: 'progress', sequence: 1, elapsed: 100, score: { combo: 3, survival: 64, distance: 18 },
  });
  run.advance(11, false, 75);
  run.allProofs();
  run.advance(4, false, 83);
  run.allProofs();
  run.finish(true, 84.4);
  run.finish(false, 95);
  assert.equal(run.active, false);
  assert.equal(events[1].score.distance, 18);
  assert.deepEqual(events.map(e => e.event), ['start', 'progress', 'progress', 'proof', 'win']);
  run.start(0, 0);
  run.advance(22, false, 35);
  run.allProofs();
  run.finish(true, 35);
  assert.deepEqual(createRecords(storage).personal, {
    combo: 3, survival: 220, distance: 84, proofs: 210, clean: 220,
  });
});

test('two live clients rank by fastest proofs and win, longest life, distance and combo', async t => {
  const { client, tick, rows } = server(t);
  const a = client(), b = client();
  a.run.start(0, 0);
  b.run.start(0, 0);
  const first = await a.flush(), second = await b.flush();
  assert.notEqual(first, second);
  tick(10);
  a.run.trick(4);
  b.run.trick(4);
  a.run.advance(10, false, 80);
  b.run.advance(10, false, 60);
  await a.flush();
  await b.flush();
  // Read before either journey ends. Ties use the public id, no credentials.
  assert.deepEqual(await rows('combo'), [{ id: first, value: 4 }, { id: second, value: 4 }]);
  assert.deepEqual(await rows('distance'), [{ id: first, value: 80 }, { id: second, value: 60 }]);
  assert.deepEqual(await rows('clean'), []);
  tick(11);
  b.run.advance(11, false, 110);
  b.run.allProofs();
  await b.flush();
  assert.deepEqual(await rows('proofs'), [{ id: second, value: 210 }]);
  tick(4);
  a.run.advance(15, false, 160);
  a.run.allProofs();
  b.run.trick(6);
  b.run.advance(4, true, 110);
  b.run.finish(true, 110);
  await b.flush();
  tick(3);
  a.run.advance(3, false, 170);
  a.run.finish(true, 170);
  await a.flush();
  assert.deepEqual(await rows('proofs'), [{ id: second, value: 210 }, { id: first, value: 250 }]);
  assert.deepEqual(await rows('clean'), [{ id: second, value: 250 }, { id: first, value: 280 }]);
  assert.deepEqual(await rows('survival'), [{ id: first, value: 280 }, { id: second, value: 210 }]);
  assert.deepEqual(await rows('distance'), [{ id: first, value: 170 }, { id: second, value: 110 }]);
  assert.deepEqual(await rows('combo'), [{ id: second, value: 6 }, { id: first, value: 4 }]);
});

for (const distance of [0, 38]) {
  test('paid retry at ' + distance + ' m preserves the journey, resets life and excludes a clean win', async t => {
    const { client, tick, rows, post } = server(t);
    const { run, flush, events } = client();
    run.start(0, 0);
    const id = await flush();
    tick(8);
    run.advance(8, false, distance);
    run.finish(false, distance);
    await flush();
    run.start(distance ? 2 : 0, distance, true);
    assert.equal(events[0].event, 'retry');
    assert.equal(events[0].elapsed, 80);
    assert.equal(events[0].sequence, 1);
    await flush();
    tick(15);
    run.advance(15, false, distance + 46);
    run.allProofs();
    await flush();
    tick(2);
    run.advance(2, false, distance + 54);
    run.finish(true, distance + 54);
    assert.deepEqual(run.personal, { distance: 54, survival: 170, proofs: 230 });
    const win = events[0];
    assert.equal(win.score.clean, undefined);
    assert.equal((await post({ ...win, score: { ...win.score, clean: win.elapsed } })).status, 422);
    await flush();
    assert.equal((await post(win)).status, 409);
    assert.deepEqual(await rows('clean'), []);
    assert.deepEqual(await rows('proofs'), [{ id, value: 230 }]);
    assert.deepEqual(await rows('distance'), [{ id, value: 54 }]);
    assert.deepEqual(await rows('survival'), [{ id, value: 170 }]);
  });
}

test('rejects invalid requests, wrong journey, future clocks, replay and impossible scores', async t => {
  const { request, post, client, tick, rows } = server(t);
  const { credential, journey } = client();
  const start = { credential, journey, event: 'start', elapsed: 0 };
  assert.equal((await request('?board=credential')).status, 400);
  assert.equal((await post(start, { origin: 'https://other.example' })).status, 403);
  assert.equal((await post(start, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(' '.repeat(1025))).status, 413);
  assert.equal((await post({ ...start, credential: journey })).status, 400);
  assert.equal((await post({ ...start, journey: 'unknown' })).status, 400);
  assert.equal((await post(start)).status, 200);
  assert.equal((await post(start)).status, 429);
  const progress = { ...start, event: 'progress', elapsed: 210, score: { survival: 210 } };
  assert.equal((await post(progress)).status, 409);
  tick(21);
  assert.equal((await post({ ...progress, journey: randomUUID() })).status, 409);
  assert.equal((await post({ ...progress, event: 'retry' })).status, 409);
  for (const score of [{ survival: 211 }, { combo: -1 }, { distance: 600 }, { distance: 2.5 },
    { proofs: 199 }, { proofs: 211 }, { clean: 210 }, { combo: '2' }]) {
    assert.equal((await post({ ...progress, score })).status, 422);
  }
  assert.deepEqual(await rows('survival'), []);
  assert.equal((await post(progress)).status, 200);
  assert.equal((await post({ ...progress, score: { distance: 45 } })).status, 200);
  assert.deepEqual(await rows('distance'), []); // Progress writes are throttled.
  assert.equal((await post({ ...progress, event: 'proof', score: { proofs: 210 } })).status, 200);
  assert.equal((await post({ ...progress, event: 'win', score: { proofs: 200, clean: 210 } })).status, 422);
  assert.deepEqual(await rows('clean'), []);
});

test('device history persists the ten best completed lives in each direction', () => {
  const saved = new Map();
  const storage = { getItem: k => saved.get(k), setItem: (k, value) => saved.set(k, value) };
  const run = createRecords(storage);
  for (let i = 1; i <= 15; i++) {
    run.start(0, 0);
    run.advance(i + 20, false, i);
    run.allProofs();
    run.finish(i % 2 === 0, i);
    run.finish(true, 1234);
  }
  const restored = createRecords(storage);
  assert.equal(restored.rows('proofs').length, 10);
  assert.equal(restored.rows('clean').length, 7);
  assert.deepEqual(restored.rows('proofs')[0], {id: 1, value: 210});
  assert.deepEqual(restored.rows('distance')[0], {id: 15, value: 15});
  assert.deepEqual(restored.rows('combo'), []);
});
