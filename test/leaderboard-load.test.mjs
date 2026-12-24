// Run with node --test test/leaderboard-load.test.mjs. This exercises the
// production score tracker, Worker and SQL locally, not network or D1 latency.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { categories, createRecords } from '../src/records.js';
import worker from '../leaderboard/worker.js';

test('100 simultaneous runners can play, retry and read their exact rank on every board', async t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const file of ['0000_records.sql', '0001_x.sql']) {
    db.exec(readFileSync(new URL('../leaderboard/drizzle/' + file, import.meta.url), 'utf8'));
  }
  // Enable the production profile joins using fixture rows only, with no OAuth.
  const env = { X_CLIENT_ID: 'fixture', X_CLIENT_SECRET: 'fixture', DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      const bind = (...args) => ({
        first: () => stmt.get(...args) ?? null,
        all: () => ({ results: stmt.all(...args) }),
      });
      return { bind, ...bind() };
    },
  } };
  let now = 1700000000000, active = 0, peak = 0, reads = 0, writes = 0;
  t.mock.method(Date, 'now', () => now);
  const headers = { Origin: 'https://yeah-or.github.io', 'Content-Type': 'application/json' };
  async function request(path, payload) {
    const req = new Request('https://ranks.invalid/v1' + path, payload
      ? { method: 'POST', headers, body: JSON.stringify(payload) } : { headers });
    peak = Math.max(peak, ++active);
    const response = await worker.fetch(req, env);
    const data = await response.json();
    active--;
    assert.equal(response.status, 200, payload?.event || path);
    if (payload) writes++;
    else reads++;
    return data;
  }

  const players = Array.from({ length: 100 }, (_, i) => {
    const credential = randomUUID(), journey = randomUUID(), events = [];
    const run = createRecords(null, event => events.push({ ...event, credential, journey }));
    run.start(0, 0);
    return { i, run, events, id: null, distance: 0, username: null };
  });
  // A burst across all players, preserving the client's per-journey order.
  const flush = () => Promise.all(players.map(async player => {
    for (const event of player.events.splice(0)) {
      const { id } = await request('', event);
      assert.ok(Number.isSafeInteger(id) && id > 0);
      player.id ??= id;
      assert.equal(player.id, id);
    }
  }));
  async function checkBoard([key,,, lowest], live = false) {
    const ranked = players.map(({ id, username, run }) => ({
      id, username, avatar: null, value: (live ? run.score : run.personal)[key],
    })).filter(row => row.value > 0).sort((a, b) =>
      (lowest ? a.value - b.value : b.value - a.value) || a.id - b.id);
    await Promise.all(players.map(async ({ id }) => {
      const pos = ranked.findIndex(row => row.id === id);
      const mine = pos < 0 ? null : { ...ranked[pos], rank: pos + 1 };
      const result = await request('?board=' + key + '&id=' + id);
      assert.deepEqual(result, { board: key, xEnabled: true, rows: ranked.slice(0, 25), mine });
    }));
  }

  await flush();
  assert.equal(new Set(players.map(p => p.id)).size, 100);
  const link = db.prepare('INSERT INTO x_profiles(runner_id,x_id,username) VALUES(?,?,?)');
  for (const p of players) if (p.i % 5 === 0) {
    p.username = 'Runner' + p.id;
    link.run(p.id, String(p.id), p.username);
  }
  // Two virtual minutes. Mix shelter time, tied scores, 20 paid revives,
  // 20 final losses, 60 clean wins and 20 wins after a revive.
  for (let second = 1; second <= 120; second++) {
    now += 1000;
    for (const p of players) {
      const shelter = (second + p.i) % 13 === 0;
      if (!shelter) p.distance += 3 + p.i % 7;
      p.run.advance(1, shelter, p.distance);
      if (second === 60 && p.i < 20) {
        p.run.finish(false, p.distance);
        p.run.start(4, p.distance, true);
      }
      if (second === 100 && p.i < 80) p.run.allProofs();
      if (second === 120) p.run.finish(p.i < 80, p.distance);
    }
    if (players.some(p => p.events.length)) await flush();
    if (second === 30) await checkBoard(categories.find(([k]) => k === 'distance'), true);
  }
  for (const category of categories) await checkBoard(category);
  const totals = db.prepare('SELECT count(*) AS n, sum(finished=2) AS wins, sum(finished=1) AS losses, sum(lives=2) AS retries, count(clean) AS clean FROM runners').get();
  assert.deepEqual({ ...totals }, { n: 100, wins: 80, losses: 20, retries: 20, clean: 60 });
  assert.equal(peak, 100);
  t.diagnostic(`${peak} concurrent requests, ${writes} score events, ${reads} verified leaderboard reads, local SQLite`);
});
