import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { createSocial } from '../src/social.js';

const order = { hash: 'ab'.repeat(32), height: 12345, side: 'sell', ticker: 'INJ', usd: 71.25 };
const score = { survival: 641, distance: 337 };
const origin = 'https://rankings.invalid';
const authorize = 'https://x.com/i/oauth2/authorize?state=test';
const avatar = 'https://pbs.twimg.com/profile_images/123/pip.jpg';

class Element {
  hidden = true;
  children = [];
  set textContent(s) { this.text = s; this.children = []; }
  get textContent() { return this.text; }
  replaceChildren(...children) { this.children = children; }
  prepend(child) { this.children.unshift(child); }
}

function setup(t) {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, new Element());
    return nodes.get(id);
  };
  const links = ['title', 'ranks', 'result'].map(id => $('x-' + id));
  const note = $('note');
  const popup = {
    location: { replace(href) { popup.href = href; } },
    close() { this.closed = true; },
  };
  globalThis.window = Object.assign(new EventTarget(), { open: () => popup, confirm: () => true });
  globalThis.document = {
    getElementById: $, createElement: () => new Element(), hasFocus: () => true,
    querySelectorAll: key => key === '[data-x-profile]' ? links : [note],
  };
  // Do not poll wall time. Tests drive the popup via message and focus events.
  t.mock.method(globalThis, 'setInterval', () => 0);
  t.after(() => { delete globalThis.document; delete globalThis.window; });

  const social = createSocial(), picker = $('post-kind');
  const options = () => picker.children.map(el => el.value);
  const choose = value => { picker.value = value; picker.onchange(); };
  function checkCard(kind) {
    assert.equal(picker.value, kind);
    assert.equal($('post-card').download, 'Dead-Chain-' + kind + '.jpg');
    assert.equal($('post-card').href, './cards/' + kind + '.jpg?art=2');
    assert.match($('post-image').alt, /Pip/);
    assert.equal($('post-card').ariaLabel, 'Download card. ' + $('post-image').alt);
    assert.equal($('post-image').src, $('post-card').href);
    const params = new URL($('post-x').href).searchParams;
    assert.equal(params.get('text'), $('post-x').title);
    const page = new URL(params.get('url'));
    assert.equal(page.pathname, '/dead-chain/share/' + kind + '/');
    assert.equal(page.searchParams.get('art'), '2');
    return params.get('text');
  }
  return { social, $, links, note, popup, options, choose, checkCard };
}

test('ordinary sharing works offline and each new result resets the previous selection', t => {
  const { social, $, links, options, choose, checkCard } = setup(t);
  social.presentResult(false, score, { proofs: 5 });
  assert.deepEqual(options(), ['run', 'game']);
  const challenge = new URL(new URL($('post-x').href).searchParams.get('url'));
  assert.equal(challenge.searchParams.get('survive'), '641');
  assert.match(checkCard('run'), /01:04\.1.*337 m.*5\/12/);
  choose('game');
  checkCard('game');
  social.dismissResult();
  social.presentResult(true, score, { proofs: 12, order });
  assert.deepEqual(options(), ['win', 'run', 'game']);
  checkCard('win');
  assert.ok(links.every(el => el.hidden));
});

test('killer order is offered only for a real transaction and only on a loss', t => {
  const { social, options, checkCard } = setup(t);
  for (const invalid of [null, { ...order, sample: true }, { ...order, note: 'script' }, { ...order, hash: '' }]) {
    social.presentResult(false, score, { order: invalid });
    assert.deepEqual(options(), ['run', 'game']);
    checkCard('run');
    social.dismissResult();
  }
  social.presentResult(false, score, { order });
  assert.deepEqual(options(), ['order', 'run', 'game']);
  const text = checkCard('order');
  assert.match(text, /\$71\.25 INJ sell/);
  assert.ok(text.includes(order.hash) && text.includes(String(order.height)));
});

test('only earned ranks unlock medals, refresh respects manual choices and removes stale medals', t => {
  const { social, $, options, choose, checkCard } = setup(t);
  social.presentResult(false, score, {});
  for (const mine of [null, { rank: 4, value: 690 }, { rank: 1, value: 0 }, { rank: 1, value: '5' }]) {
    social.board('survival', mine);
    social.place('survival', mine);
    assert.deepEqual(options(), ['run', 'game']);
    assert.doesNotMatch($('rank-post').title, /#\d/);
  }
  social.place('survival', { rank: 1, value: 690 });
  assert.match(checkCard('first'), /#1.*01:09\.0/);
  choose('run');
  social.place('survival', { rank: 2, value: 690 });
  assert.deepEqual(options(), ['podium', 'run', 'game']);
  assert.match(checkCard('run'), /01:04\.1/);
  choose('podium');
  social.place('survival', { rank: 3, value: 701 });
  assert.match(checkCard('podium'), /#3.*01:10\.1/);
  social.board('distance', { rank: 2, value: 450 });
  assert.match($('rank-post').title, /#2.*450 m/);
  assert.match(new URL($('rank-post').href).searchParams.get('url'), /share\/podium\/\?art=2$/);
  social.place('survival', null);
  assert.deepEqual(options(), ['run', 'game']);
  assert.doesNotMatch(checkCard('run'), /#\d/);
  choose('first'); // A synthetic change event cannot grant a medal.
  checkCard('run');
});

function profileUI(t, { existing = false, url = authorize, photo = avatar } = {}) {
  const ui = setup(t), calls = [], updates = [];
  const { social, popup } = ui;
  social.bind({
    url: origin + '/v1', hasCredential: () => existing, credential: () => 'local-runner',
    updated: value => updates.push(value),
    async request(path, data) {
      calls.push([path, data]);
      if (path === '/x/start') return { url };
      if (path === '/x/profile') return { id: 42, username: 'Green_Pip', avatar: photo };
      return { id: 42, username: null, avatar: null };
    },
  });
  social.sharing(true);
  social.features(true);
  function notify(source = popup, from = origin, type = 'dead-chain-x') {
    window.dispatchEvent(Object.assign(new Event('message'), { source, origin: from, data: { type } }));
  }
  return { ...ui, calls, updates, notify };
}

test('only the matching popup and service origin refresh the profile, unlink requires consent', async t => {
  const { social, links, popup, notify, calls, updates } = profileUI(t);
  assert.ok(links.every(el => !el.hidden && el.textContent === 'Link X'));
  await links[0].onclick();
  assert.equal(popup.href, authorize);
  notify({}, origin);
  notify(popup, 'https://x.com');
  notify(popup, origin + '.example');
  notify(popup, origin, 'other');
  await flush();
  assert.deepEqual(calls, [['/x/start', { credential: 'local-runner' }]]);
  assert.equal(social.profile, null);
  notify();
  notify();
  await flush();
  assert.equal(updates.length, 1);
  assert.equal(calls[1][0], '/x/profile');
  assert.equal(social.profile.username, 'Green_Pip');
  for (const el of links) {
    assert.equal(el.textContent, '@Green_Pip');
    assert.equal(el.children.length, 1);
    assert.equal(el.children[0].src, avatar);
    assert.equal(el.children[0].referrerPolicy, 'no-referrer');
  }
  window.confirm = () => false;
  await links[1].onclick();
  assert.equal(calls.length, 2);
  window.confirm = () => true;
  await links[2].onclick();
  assert.deepEqual(calls[2], ['/x/unlink', { credential: 'local-runner' }]);
  assert.equal(social.profile, null);
  assert.ok(links.every(el => !el.children.length && el.textContent === 'Link X'));
  notify();
  await flush();
  assert.equal(calls.length, 3);
});

test('existing profile lookup is shared across controls and ignores an untrusted photo host', async t => {
  const { social, links, calls } = profileUI(t, { existing: true, photo: 'https://pbs.twimg.com.example/profile_images/1.jpg' });
  await flush();
  social.features(true);
  assert.deepEqual(calls, [['/x/profile', { credential: 'local-runner' }]]);
  assert.ok(links.every(el => !el.children.length && el.textContent === '@Green_Pip'));
});

test('a cancelled link sends nothing and an unexpected authorization origin never navigates the popup', async t => {
  const { links, calls, popup, note } = profileUI(t, { url: 'https://example.invalid/i/oauth2/authorize' });
  window.confirm = () => false;
  await links[0].onclick();
  assert.deepEqual(calls, []);
  window.confirm = () => true;
  await links[0].onclick();
  assert.equal(popup.href, undefined);
  assert.ok(popup.closed && !note.hidden && !links[0].disabled);
});
