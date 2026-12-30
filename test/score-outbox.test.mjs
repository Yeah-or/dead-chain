import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { setImmediate as flush } from 'node:timers/promises';
import { createRankings } from '../src/rankings.js';
import worker from '../leaderboard/worker.js';

class Element {
  children = [];
  classList = { toggle() {} };
  addEventListener() {}
  setAttribute() {}
  appendChild(node) { this.children.push(node); return node; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
}
const sql = ['0000_records.sql', '0001_x.sql'].map(f => readFileSync(new URL('../leaderboard/drizzle/' + f, import.meta.url), 'utf8'));

// One player in a browser, the real server code, and a virtual clock for both.
// net(body): what the connection does to a request, nothing when it is good.
function game(t, net = () => null) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1.8e12 });
  const db = new DatabaseSync(':memory:');
  for (const text of sql) db.exec(text);
  const DB = { prepare(text) {
    const s = db.prepare(text), bind = (...a) => ({ first: () => s.get(...a) ?? null, all: () => ({ results: s.all(...a) }) });
    return { bind, ...bind() };
  } };
  const nodes = new Map(), saved = new Map(), log = [];
  const $ = id => { if (!nodes.has(id)) nodes.set(id, new Element()); return nodes.get(id); };
  globalThis.window = { localStorage: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) }, addEventListener() {} };
  globalThis.document = Object.assign(new EventTarget(), { getElementById: $, createElement: () => new Element(), querySelectorAll: () => [] });
  t.after(() => { delete globalThis.window; delete globalThis.document; db.close(); });
  const send = init => worker.fetch(new Request(init.url, { method: init.method, body: init.body,
    headers: { 'Content-Type': 'application/json', origin: 'https://deadchain.fun' } }), { DB });
  let page = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = init.body && JSON.parse(init.body), act = body && net(body) || {}, from = page;
    if (act.delay) await new Promise(r => setTimeout(r, act.delay));
    if (act.lost || from !== page) throw Error('network');
    const res = await send({ url, ...init });
    if (body) log.push(body.event + ' ' + res.status);
    if (act.unheard) throw Error('network');
    return res;
  });
  const wait = async seconds => { for (let i = 0; i < seconds * 10; i++) { t.mock.timers.tick(100); await flush(); } };
  const load = () => { page++; return createRankings({ service: 'https://ranks.invalid/v1' }); };
  async function win(run, seconds, during) {
    run.start(0, 0);
    for (let i = 1; i <= seconds * 10; i++) {
      run.advance(.1, false, i);
      if (i === (seconds - 20) * 10) run.allProofs();
      if (i === 300) await during?.();
      await wait(.1);
    }
    run.finish(true, seconds * 10);
  }
  const row = () => ({ ...db.prepare('SELECT clean, proofs FROM runners WHERE credential=?').get(saved.get('dead-chain:runner-v1')) });
  return { $, saved, log, wait, load, win, row, send, db };
}
const second = act => { let n = 0; return body => body.event === 'start' && ++n === 2 ? act : null; };
const once = (event, elapsed, act) => { let told = false; return body => body.event === event && body.elapsed === elapsed && !told && (told = true) ? act : null; };

for (const [name, net] of [
  ['on a good connection', () => null],
  ['when its start times out', second({ delay: 6000, lost: true })],
  ['when its start arrives late', second({ delay: 5000 })],
  ['when the answer to its start is lost', second({ unheard: true })],
  ['when the answer to the win is lost', once('win', 600, { unheard: true })],
]) test('a faster second win reaches the board ' + name, async t => {
  const { load, win, wait, row, saved } = game(t, net);
  await win(load(), 90);
  await wait(55);
  assert.deepEqual(row(), { clean: 900, proofs: 700 });
  await win(load(), 60);
  await wait(40);
  assert.deepEqual(row(), { clean: 600, proofs: 400 });
  assert.equal(saved.get('dead-chain:unsent-v1'), '');
});

test('a slower win never replaces a better one', async t => {
  const { load, win, wait, row } = game(t);
  await win(load(), 60); await wait(5);
  await win(load(), 90); await wait(5);
  assert.deepEqual(row(), { clean: 600, proofs: 400 });
});

test('a win during an outage is kept through a reload and sent later, once', async t => {
  let down = false;
  const { load, win, wait, row, log, saved, $ } = game(t, () => down ? { lost: true } : null);
  const run = load();
  await win(run, 60, () => { down = true; });
  run.presentResult(true);
  await wait(8);
  assert.equal(row().clean, null);
  assert.equal($('result-source').textContent, 'Saving your result…');
  load(); // Start again from the night
  await wait(5);
  assert.ok(saved.get('dead-chain:unsent-v1').includes('"win"'));
  down = false;
  await wait(20);
  assert.deepEqual(row(), { clean: 600, proofs: 400 });
  assert.equal(saved.get('dead-chain:unsent-v1'), '');
  assert.equal(log.filter(l => l === 'win 200').length, 1);
});

test('a win survives the same player starting a run in another tab', async t => {
  const { load, win, wait, row, send, saved } = game(t);
  await win(load(), 60, async () => {
    const body = JSON.stringify({ event: 'start', elapsed: 0, score: {}, credential: saved.get('dead-chain:runner-v1'), journey: randomUUID() });
    assert.equal((await send({ url: 'https://ranks.invalid/v1', method: 'POST', body })).status, 200);
  });
  await wait(70);
  assert.deepEqual(row(), { clean: 600, proofs: 400 });
});

test('a late start still reports progress, never more than the server can believe', async t => {
  const { load, wait, db, log } = game(t, body => body.event === 'start' ? { delay: 5900 } : null);
  const run = load();
  run.start(0, 0);
  for (let i = 1; i <= 400; i++) { run.advance(.1, false, i); await wait(.1); }
  const { survival } = db.prepare('SELECT survival FROM runners').get();
  assert.ok(survival >= 370 && survival <= 400, String(survival));
  assert.ok(!log.some(l => l.startsWith('progress 4')), log.join());
});

test('turning sharing off forgets a result that has not been sent', async t => {
  let down = true;
  const { $, load, win, wait, saved, log } = game(t, () => down ? { lost: true } : null);
  await win(load(), 40);
  $('rank-join').onclick();
  down = false;
  await wait(60);
  assert.equal(saved.get('dead-chain:unsent-v1'), '');
  assert.deepEqual(log, []);
});

test('a damaged note on the device is ignored', async t => {
  const { load, win, wait, row, saved } = game(t);
  saved.set('dead-chain:runner-v1', randomUUID());
  for (const text of ['{', '7', '[null,{"journey":"x"}]', '[{"journey":"' + randomUUID() + '","born":1,"since":0,"jobs":[{}]}]']) {
    saved.set('dead-chain:unsent-v1', text);
    load();
    await wait(1);
  }
  await win(load(), 60); await wait(2);
  assert.equal(row().clean, 600);
});
