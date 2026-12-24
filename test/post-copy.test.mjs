import test from 'node:test';
import assert from 'node:assert/strict';
import { canShareOrder, cardFacts, createPost } from '../src/post-copy.js';
import { challengeOf } from '../src/survival.js';

const tx = Object.freeze({
  hash: 'bc37'.repeat(16), height: 117003514, ticker: 'INJ/USDT',
  side: 'buy', usd: 1234.56, parts: 1, sender: 'never-share-this',
});
const score = Object.freeze({ survival: 675, distance: 1246, proofs: 3456, clean: 3687 });
const ctx = Object.freeze({ score, proofs: 12, order: tx, board: 'clean', rank: 1, value: 3707 });

function check(kind, data, expected = kind) {
  const answer = createPost(kind, data);
  const { text, url, intent } = answer;
  assert.deepEqual(createPost(kind, data), answer);
  assert.match(text, /Pip/);
  assert.match(text, /Injective/);
  assert.match(text, /Dead Chain/);
  assert.equal(text.split('?').length, 2, 'one challenge');
  assert.match(text, /^[\x20-\x7e\n]+$/);
  assert.ok(text.length + 1 + 23 < 250, text);
  assert.doesNotMatch(text, /https?:|@|never-share-this/);
  const link = new URL(url), tweet = new URL(intent);
  assert.equal(link.origin + link.pathname, 'https://yeah-or.github.io/dead-chain/share/' + expected + '/');
  assert.equal(link.hash, '');
  const revision = expected === 'order' ? '4' : '2';
  assert.equal(link.searchParams.get('art'), revision);
  if (expected !== 'run') assert.equal(link.search, '?art=' + revision);
  assert.equal(tweet.origin + tweet.pathname, 'https://twitter.com/intent/tweet');
  assert.deepEqual([...tweet.searchParams], [['text', text], ['url', url]]);
  return answer;
}

test('invitation, clean win and delivery after a retry use distinct hooks', () => {
  const game = check('game', ctx);
  assert.doesNotMatch(game.text, /01:07|1,246|#1/);
  assert.match(check('win', ctx).text, /06:08\.7/);
  const retry = check('win', { score: { proofs: 3456 }, proofs: 12 });
  assert.doesNotMatch(retry.text, /without dying|05:45/);
  assert.equal(check('win', { proofs: 11 }, 'game').url, game.url);
});

test('survival challenge uses integer tenths and keeps proof counts distinct from times', () => {
  const run = check('run', ctx);
  assert.equal(new URL(run.url).search, '?art=2&survive=675');
  assert.equal(challengeOf(new URL(run.url).search), 675);
  assert.match(run.text, /01:07\.5 \/ 1,246 m \/ 12\/12 proofs/);
  const distanceOnly = check('run', { score: { distance: 37, survival: 1.2 }, proofs: -1 });
  assert.equal(new URL(distanceOnly.url).search, '?art=2');
  assert.match(distanceOnly.text, /37 m/);
  check('run', { score: { distance: Number.MAX_SAFE_INTEGER, survival: 9999999999 }, proofs: 12 });
  check('run', { score: { survival: 1e10 } }, 'game');
});

test('the actual board best determines the podium post, never the most recent run', () => {
  for (const [board, pattern] of [['clean', /06:10\.7/], ['proofs', /12 proofs in 06:10\.7/],
    ['distance', /3,707 m/], ['survival', /06:10\.7 alive/]]) {
    for (const rank of [1, 2, 3]) {
      const post = check(rank === 1 ? 'first' : 'podium', { ...ctx, board, rank });
      assert.ok(post.text.includes('#' + rank));
      assert.match(post.text, pattern);
      assert.match(post.text, rank === 1 ? /trophy/ : /podium/);
    }
  }
  for (const invalid of [{ rank: 0 }, { rank: 2 }, { board: '__proto__' }, { value: '3707' }, { value: Infinity }]) {
    assert.doesNotMatch(check('first', { ...ctx, ...invalid }, 'run').text, /#/);
  }
  check('podium', { ...ctx, rank: 4 }, 'run');
});

test('single and grouped transactions include a block reference without mislabeling the total', () => {
  assert.equal(canShareOrder(tx), true);
  const { text } = check('order', ctx);
  assert.ok(text.includes(tx.hash) && text.includes(String(tx.height)));
  assert.match(text, /\$1,234\.56 INJ\/USDT buy/);
  const grouped = check('order', { order: { ...tx, parts: 3 } });
  assert.match(grouped.text, /3 orders worth \$1,234\.56/);
  assert.doesNotMatch(grouped.text, /buy|INJ\/USDT/);
  const max = Number.MAX_SAFE_INTEGER;
  for (const parts of [1, max]) {
    const large = { ...tx, height: max, usd: max, ticker: 'A'.repeat(20) + ' / USDT012 PERP', side: 'sell', parts };
    assert.ok(check('order', { order: large }).text.includes(String(max)));
  }
});

test('printed scores distinguish a personal rank from this life and omit fake transactions', () => {
  assert.deepEqual(cardFacts('order', ctx), [
    ['buy order', '$1,234.56'], ['Survived', '01:07.5'], ['Distance', '1,246 m'], ['Proofs', '12/12'], ['One life best', '#1'],
  ]);
  assert.deepEqual(cardFacts('first', ctx), [['One life best', '#1'], ['Record', '06:10.7']]);
  assert.deepEqual(cardFacts('run', { escapes: 1 }), [['Perfect escapes', '1']]);
  assert.deepEqual(cardFacts('order', { order: { ...tx, sample: true } }), []);
  assert.deepEqual(cardFacts('game', ctx), []);
  assert.deepEqual(cardFacts('order', { order: { ...tx, parts: 4 } }), [['4 orders', '$1,234.56']]);
  for (const scene of ['order', 'first', 'podium', '../win', '__proto__', null]) {
    assert.deepEqual(createPost('run', { ...ctx, scene }), createPost('run', ctx));
  }
});

test('samples, scripted hazards and untrusted fields never become transaction claims', () => {
  const bad = [
    { sample: true }, { note: 'seed' }, { hash: '' }, { hash: 'Z'.repeat(64) }, { hash: '0'.repeat(64) },
    { hash: tx.hash + '\n@evil' }, { height: 7.2 }, { height: '77' }, { height: -1 }, { usd: 0 },
    { usd: Infinity }, { usd: '$9' }, { side: 'sell?via=attacker' }, { parts: -4 },
    { ticker: '@evil' }, { ticker: 'evil.test' }, { ticker: 'INJ\n#spam' }, { ticker: 'BTC\u202E' },
    { ticker: 'A'.repeat(5000) }, { ticker: ['INJ'] },
  ];
  for (const order of [null, undefined, false, ...bad.map(fields => ({ ...tx, ...fields }))]) {
    assert.equal(canShareOrder(order), false);
    assert.deepEqual(check('order', { ...ctx, order }, 'run'), createPost('run', ctx));
    assert.deepEqual(createPost('order', { order }), createPost('game'));
  }
  check('../order/', null, 'game');
  check('win?url=https://evil.test', ctx, 'run');
});
