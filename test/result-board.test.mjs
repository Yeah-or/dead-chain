import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { createRankings } from '../src/rankings.js';

class Element {
  children = [];
  classList = { toggle() {} };
  addEventListener() {}
  setAttribute() {}
  appendChild(node) {
    if (node.parentNode) node.parentNode.children = node.parentNode.children.filter(c => c !== node);
    node.parentNode = this;
    this.children.push(node);
    return node;
  }
  append(...nodes) { for (const node of nodes) this.appendChild(node); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  set textContent(value) { this.children = []; this.text = String(value); }
  get textContent() { return this.children.map(c => c.textContent).join(' ') || this.text || ''; }
}

function setup(t, { offline = false, filmOnly = false, sharing, read, write } = {}) {
  const nodes = new Map(), saved = new Map(), requests = [], posts = [];
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, new Element());
    return nodes.get(id);
  };
  $('result-board').hidden = true;
  if (sharing) saved.set('dead-chain:rank-share-v1', sharing);
  const localStorage = { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) };
  globalThis.window = { localStorage, addEventListener() {} };
  globalThis.document = Object.assign(new EventTarget(), {
    getElementById: $, createElement: () => new Element(), querySelectorAll: () => [],
  });
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const params = new URL(url).searchParams;
    if (!init.body) {
      requests.push(params);
      return read(params);
    }
    const body = JSON.parse(init.body);
    posts.push(body);
    requests.push(body.event);
    return write ? write(body) : Response.json({ id: 123 });
  });
  const run = createRankings({ filmOnly, offline, service: 'https://rankings.invalid/v1' });
  const board = $('result-board');
  const rows = () => $('result-rows').children.map(li => li.textContent);
  t.after(() => run.dismissResult());
  return { $, run, board, rows, requests, posts, saved };
}

function life(run, seconds, { checkpoint = 0, proofs = false, won = false } = {}) {
  run.start(checkpoint, 0);
  run.advance(seconds, false, 50);
  if (proofs) run.allProofs();
  if (won) run.advance(5, false, 60);
  run.finish(won, won ? 60 : 50);
}

test('a new runner shares anonymous scores without linking a profile and can opt out', async t => {
  const { $, run, posts, saved, requests } = setup(t);
  assert.equal($('rank-choices').children.length, 4);
  assert.match($('rank-disclosure').textContent, /nickname/i);
  assert.deepEqual(requests, []);
  life(run, 21);
  await flush();
  assert.deepEqual(requests, ['start', 'progress', 'loss']);
  assert.deepEqual(posts.at(-1).score, { survival: 210, distance: 50 });
  const { credential, journey } = posts[0];
  assert.ok(credential && journey && credential !== journey);
  assert.equal(saved.get('dead-chain:runner-v1'), credential);
  assert.equal(saved.get('dead-chain:number-v1'), '123');
  for (const p of posts) {
    assert.equal(p.credential, credential);
    assert.equal(p.journey, journey);
    assert.deepEqual(Object.keys(p).sort(), ['credential', 'elapsed', 'event', 'journey', 'score']);
  }
  $('rank-join').onclick();
  assert.equal(saved.get('dead-chain:rank-share-v1'), 'no');
  assert.match($('rank-disclosure').textContent, /private/i);
  life(run, 25);
  await flush();
  assert.equal(posts.length, 3);
  assert.equal(run.personal.survival, 250);
});

test('offline loss shows the local podium separately from this life, then reuses the panel for a clean win', async t => {
  const { $, run, board, requests, rows } = setup(t, { offline: true, sharing: 'yes' });
  for (const seconds of [35, 52, 47, 15]) life(run, seconds);
  assert.ok(board.hidden);
  run.presentResult(false);
  await flush();
  assert.equal(board.hidden, false);
  assert.equal(board.parentNode, $('loss-board-slot'));
  assert.match($('result-category').textContent, /survival/i);
  assert.match($('result-source').textContent, /device/i);
  assert.match($('result-value').textContent, /00:15\.0/);
  assert.match($('result-place').textContent, /#4\b/);
  assert.equal(rows().length, 3);
  assert.match(rows().join(' '), /00:52\.0.*00:47\.0.*00:35\.0/);

  run.dismissResult();
  assert.ok(board.hidden);
  life(run, 42, { proofs: true, won: true });
  run.presentResult(true);
  await flush();
  assert.equal(board.parentNode, $('win-board-slot'));
  assert.equal($('loss-board-slot').children.length, 0);
  assert.match($('result-category').textContent, /one life/i);
  assert.match($('result-value').textContent, /00:47\.0/);
  assert.equal(rows().length, 1);
  assert.deepEqual(requests, []);
});

test('a checkpoint win features the proofs time only if this life earned the final proof', async t => {
  const { $, run } = setup(t, { offline: true });
  life(run, 25);
  life(run, 37, { checkpoint: 4, proofs: true, won: true });
  run.presentResult(true);
  await flush();
  assert.match($('result-category').textContent, /12 proofs/i);
  assert.match($('result-value').textContent, /01:02\.0/);
  run.dismissResult();
  life(run, 30, { proofs: true });
  life(run, 19, { checkpoint: 12, won: true });
  run.presentResult(true);
  await flush();
  assert.match($('result-category').textContent, /survival/i);
  assert.match($('result-value').textContent, /00:24\.0/);
});

test('live podium refreshes after publishing the final score and reports the runner beyond the first 25', async t => {
  const top = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, value: 900 - i * 10 }));
  top[0].username = 'Green_Pip';
  top[0].avatar = 'https://pbs.twimg.com/profile_images/123/pip.jpg';
  top[1].username = 'Second';
  top[1].avatar = 'https://example.invalid/untrusted.jpg';
  const { $, run, requests, rows } = setup(t, {
    sharing: 'yes',
    read: () => Response.json({ board: 'survival', xEnabled: true, rows: top, mine: { id: 123, value: 425, rank: 41 } }),
  });
  life(run, 32);
  run.presentResult(false);
  await flush();
  assert.equal(requests.length, 4, 'start, progress, loss and one board read after publishing');
  const query = requests.at(-1);
  assert.equal(requests.at(-2), 'loss');
  assert.equal(query.get('board'), 'survival');
  assert.equal(query.get('id'), '123');
  assert.match($('result-source').textContent, /live/i);
  assert.equal(rows().length, 3);
  assert.match(rows().join(' '), /01:30\.0.*01:29\.0.*01:28\.0/);
  assert.match(rows()[0], /@Green_Pip/);
  assert.match(rows()[2], /#0003/);
  const photos = $('result-rows').children.flatMap(row => row.children.filter(el => el.src));
  assert.deepEqual(photos.map(el => el.src), [top[0].avatar]);
  assert.equal(photos[0].referrerPolicy, 'no-referrer');
  assert.match($('result-place').textContent, /\b41\b/);
  assert.match($('result-value').textContent, /00:32\.0/);
});

test('a saved opt-out survives a service outage and recovery without uploading scores', async t => {
  let available = false;
  const { $, run, rows, requests, posts, saved } = setup(t, {
    sharing: 'no',
    read: () => available
      ? Response.json({ board: 'survival', rows: [{ id: 1, value: 591 }] })
      : new Response(null, { status: 503 }),
  });
  life(run, 41);
  run.presentResult(false);
  await flush();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].get('board'), 'survival');
  assert.match($('result-source').textContent, /device/i);
  assert.equal(rows().length, 1);
  assert.match(rows()[0], /00:41\.0/);

  available = true;
  const visibility = hidden => {
    document.hidden = hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  visibility(true);
  assert.equal(requests.length, 1);
  visibility(false);
  await flush();
  assert.equal(requests.length, 2);
  assert.match($('result-source').textContent, /live/i);
  assert.match(rows()[0], /00:59\.1/);
  assert.match($('result-value').textContent, /00:41\.0/);
  assert.equal($('result-place').textContent, '');
  run.dismissResult();
  visibility(true);
  visibility(false);
  await flush();
  assert.equal(requests.length, 2);
  assert.equal(saved.get('dead-chain:rank-share-v1'), 'no');
  assert.deepEqual(posts, []);
});

test('a slow response to an earlier loss cannot replace a later win', async t => {
  let release;
  const { $, run, rows } = setup(t, {
    sharing: 'no',
    read: params => params.get('board') === 'survival'
      ? new Promise(resolve => { release = resolve; })
      : Response.json({ board: 'clean', rows: [{ id: 1, value: 565 }] }),
  });
  life(run, 41);
  run.presentResult(false);
  await flush();
  run.dismissResult();
  life(run, 56, { won: true, proofs: true });
  run.presentResult(true);
  await flush();
  release(Response.json({ board: 'survival', rows: [{ id: 2, value: 845 }] }));
  await flush();
  assert.match($('result-category').textContent, /one life/i);
  assert.match(rows()[0], /00:56\.5/);
});

test('a slow podium request survives the polling interval, hides in the background and backs off on errors', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let resolveFirst, attempt = 0;
  const { run, rows, requests } = setup(t, {
    sharing: 'no',
    read: () => ++attempt === 1 ? new Promise(resolve => { resolveFirst = resolve; }) :
      new Response(null, { status: 503 }),
  });
  life(run, 45);
  run.presentResult(false);
  await flush();
  t.mock.timers.tick(5500);
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(requests.length, 1);
  resolveFirst(Response.json({ board: 'survival', rows: [{ id: 1, value: 572 }] }));
  await flush();
  assert.match(rows()[0], /00:57\.2/);
  t.mock.timers.tick(5501);
  await flush();
  assert.equal(requests.length, 2);
  assert.match(rows()[0], /00:45\.0/);
  t.mock.timers.tick(8999);
  assert.equal(requests.length, 2);
  t.mock.timers.tick(2100);
  await flush();
  assert.equal(requests.length, 3);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(60000);
  assert.equal(requests.length, 3);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await flush();
  assert.equal(requests.length, 4);
  run.dismissResult();
  t.mock.timers.tick(60000);
  assert.equal(requests.length, 4);
});

test('a temporary failure retries the final score once before the first global read', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let failed = false;
  const { run, posts, requests, rows } = setup(t, {
    write: body => {
      if (body.event === 'loss' && !failed) {
        failed = true;
        return new Response(null, { status: 503 });
      }
      return Response.json({ id: 123 });
    },
    read: () => Response.json({ board: 'survival', rows: [{ id: 123, value: 320 }] }),
  });
  life(run, 32);
  run.presentResult(false);
  await flush();
  assert.deepEqual(requests, ['start', 'progress', 'loss']);
  assert.match(rows()[0], /This run/);
  t.mock.timers.tick(851);
  await flush();
  assert.deepEqual(posts[3], posts[2]);
  assert.equal(requests.length, 5);
  assert.equal(requests.at(-1).get('id'), '123');
  assert.match(rows()[0], /You/);
});

test('no automatic retries for rejected scores or periodic updates, and opt-out cancels queued uploads', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { $, run, requests } = setup(t, {
    write: ({event}) => event === 'start' ? Response.json({ id: 123 }) :
      new Response(null, { status: event === 'progress' ? 503 : 422 }),
  });
  life(run, 30);
  await flush();
  t.mock.timers.tick(2500);
  await flush();
  assert.deepEqual(requests, ['start', 'progress', 'loss']);
  life(run, 35);
  $('rank-join').onclick();
  $('rank-join').onclick();
  await flush();
  assert.deepEqual(requests, ['start', 'progress', 'loss']);
});

test('a finale screening never opens or fetches a result board', async t => {
  const { run, board, requests } = setup(t, { filmOnly: true, sharing: 'yes' });
  life(run, 33, { won: true, proofs: true });
  run.presentResult(true);
  await flush();
  assert.ok(board.hidden);
  assert.deepEqual(requests, []);
});
