import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { createSocial } from '../src/social.js';

const order = { hash: 'ab'.repeat(32), height: 12345, side: 'sell', ticker: 'INJ', usd: 71.25 };
const score = { survival: 641, distance: 337 };
const origin = 'https://rankings.invalid';
const authorize = 'https://x.com/i/oauth2/authorize?state=test';
const avatar = 'https://pbs.twimg.com/profile_images/123/pip.jpg';
const revision = kind => kind === 'order' ? '4' : '2';
const expectedCard = kind => './cards/' + kind + '.jpg?art=' + revision(kind);

class Element {
  hidden = true;
  dataset = {};
  children = [];
  set textContent(s) { this.text = s; this.children = []; }
  get textContent() { return this.text; }
  replaceChildren(...children) { this.children = children; }
  prepend(child) { this.children.unshift(child); }
  append(child) { this.children.push(child); }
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
  globalThis.document = Object.assign(new EventTarget(), {
    getElementById: $, createElement: () => new Element(), hasFocus: () => true,
    querySelectorAll: key => key === '[data-x-profile]' ? links : [note],
  });
  t.after(() => { delete globalThis.document; delete globalThis.window; });

  const social = createSocial(), picker = $('post-kind');
  const options = () => picker.children.map(el => el.value);
  const choose = value => { picker.value = value; picker.onchange(); };
  function checkCard(kind) {
    assert.equal(picker.value, kind);
    assert.equal($('post-card').download, 'Dead-Chain-' + kind + '.jpg');
    assert.equal($('post-card').href, expectedCard(kind));
    assert.match($('post-image').alt, /Pip/);
    assert.equal($('post-card').ariaLabel, 'Download card. ' + $('post-image').alt);
    assert.equal($('post-image').src, $('post-card').href);
    const params = new URL($('post-x').href).searchParams;
    assert.equal(params.get('text'), $('post-x').title);
    const page = new URL(params.get('url'));
    assert.equal(page.pathname, '/dead-chain/share/' + kind + '/');
    assert.equal(page.searchParams.get('art'), revision(kind));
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

function copyUI(t, mode = 'ok') {
  const writes = [];
  const clipboard = { async write([item]) {
    writes.push(item.png);
    if (mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
    await item.png;
  } };
  class ClipboardItem {
    static supports(type) { return type === 'image/png'; }
    constructor(data) { this.png = data['image/png']; }
  }
  class Image {
    naturalWidth = 1200;
    naturalHeight = 630;
    async decode() {}
  }
  const fakes = { Image, ClipboardItem, navigator: mode === 'missing' ? {} : { clipboard }, isSecureContext: true };
  for (const [key, value] of Object.entries(fakes)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  const ui = setup(t);
  Object.assign(window, fakes);
  // Tag the fake PNG with its source so the test follows the actual draw.
  document.createElement = tag => tag === 'canvas' ? {
    getContext() { return { drawImage: img => { this.drawn = img.src; } }; },
    toBlob(done, type) {
      assert.deepEqual([this.width, this.height], [1200, 630]);
      done(new Blob([this.drawn], { type }));
    },
  } : new Element();
  return { ...ui, writes };
}

test('both copy buttons submit a PNG promise in the click gesture for the selected artwork', async t => {
  const { social, $, writes, choose } = copyUI(t);
  let clicks = 0;
  async function copy(panel, kind) {
    assert.equal(writes.length, clicks);
    const done = $(panel + '-copy').onclick();
    assert.equal(writes.length, ++clicks, 'write must precede the first await');
    assert.ok(writes.at(-1) instanceof Promise);
    await done;
    const png = await writes.at(-1);
    assert.equal(png.type, 'image/png');
    assert.equal(await png.text(), expectedCard(kind));
    assert.match($(panel + '-copy-status').textContent, /copied/i);
  }
  social.presentResult(false, score, { order });
  await copy('post', 'order');
  choose('run');
  await copy('post', 'run');
  choose('game');
  await copy('post', 'game');
  social.dismissResult();
  social.presentResult(true, score, { proofs: 12 });
  await copy('post', 'win');
  for (const [rank, kind] of [[1, 'first'], [3, 'podium'], [4, 'game']]) {
    social.board('distance', { rank, value: 520 });
    await copy('rank', kind);
  }
});

test('a gallery change keeps the story, copied scene, preview and challenge in sync', async t => {
  const { social, $, writes, choose } = copyUI(t);
  social.presentResult(false, score, { order, proofs: 4, escapes: 1 });
  choose('run');
  const stories = new Set();
  for (const scene of ['run', 'close', 'selfie', 'lift']) {
    assert.equal($('post-kind').value, 'run');
    const intent = new URL($('post-x').href).searchParams, link = new URL(intent.get('url'));
    assert.equal(intent.get('text'), $('post-text').textContent);
    assert.match(intent.get('text'), /01:04\.1.*337 m.*4\/12/);
    stories.add(intent.get('text'));
    assert.equal(link.pathname, '/dead-chain/share/' + scene + '/');
    assert.equal(link.searchParams.get('survive'), '641');
    await $('post-copy').onclick();
    assert.equal(await (await writes.at(-1)).text(), expectedCard(scene));
    $('post-next').onclick();
  }
  assert.equal(stories.size, 4);
  assert.equal($('post-image').src, expectedCard('run'));
  $('post-prev').onclick();
  social.place('survival', { rank: 1, value: 998 });
  assert.equal($('post-image').src, expectedCard('lift'));
  choose('order');
  assert.equal($('post-image').src, expectedCard('order'));
  $('post-next').onclick();
  assert.match($('post-text').textContent, /\$71.25 INJ sell/);
  assert.equal($('post-image').src, expectedCard('close'));
  social.dismissResult();
  social.presentResult(false, {}, {});
  assert.equal($('post-image').src, expectedCard('game'));
  $('post-next').onclick();
  assert.equal($('post-image').src, expectedCard('close'));
});

test('changing the selection during a copy preserves the clicked image and clears stale feedback', async t => {
  const { social, $, writes, choose } = copyUI(t);
  social.presentResult(false, score, {});
  const pending = $('post-copy').onclick();
  social.place('survival', { rank: 1, value: 750 });
  assert.equal($('post-kind').value, 'run', 'live refresh keeps the clicked template');
  choose('game');
  await pending;
  assert.equal(await (await writes[0]).text(), './cards/run.jpg?art=2');
  assert.equal($('post-copy-status').textContent, '');
  await $('post-copy').onclick();
  assert.equal(await (await writes[1]).text(), './cards/game.jpg?art=2');
  assert.match($('post-copy-status').textContent, /copied/i);
});

for (const [mode, panel, kind] of [['missing', 'post', 'run'], ['denied', 'rank', 'first']]) {
  test('clipboard ' + mode + ' leaves the matching card available to download', async t => {
    const { social, $, writes } = copyUI(t, mode);
    social.presentResult(false, score, {});
    social.board('distance', { rank: 1, value: 500 });
    await $(panel + '-copy').onclick();
    assert.equal(writes.length, mode === 'missing' ? 0 : 1);
    assert.match($(panel + '-copy-status').textContent, /download/i);
    assert.equal($(panel + '-card').hidden, false);
    assert.equal($(panel + '-copy').disabled, false);
    assert.equal($(panel + '-card').href, expectedCard(kind));
    assert.equal($(panel + '-card').download, 'Dead-Chain-' + kind + '.jpg');
  });
}

function profileUI(t, { existing = false, url = authorize, photo = avatar, persistent = true, readProfile } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const ui = setup(t), calls = [], updates = [];
  const { social, popup } = ui;
  social.bind({
    url: origin + '/v1', canPersist: () => persistent, hasCredential: () => existing, credential: () => 'local-runner',
    updated: value => updates.push(value),
    async request(path, data) {
      calls.push([path, data]);
      if (path === '/x/start') return { url };
      if (path === '/x/profile') return readProfile ? readProfile() : { id: 42, username: 'Green_Pip', avatar: photo };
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

test('Connect X stays beside Play during startup and retries without opening an unavailable provider', async t => {
  const { social, links: [menu, ranks, result], note, popup } = setup(t);
  let state = false;
  social.bind({
    hasCredential: () => false,
    prepareProfile: async () => social.features(state),
  });
  social.sharing(true);
  assert.equal(menu.hidden, false);
  assert.equal(menu.disabled, true);
  social.features(null);
  assert.equal(menu.disabled, false);
  assert.equal(menu.dataset.hint, 'Retry');
  await menu.onclick();
  assert.equal(menu.dataset.hint, 'Unavailable');
  assert.match(note.textContent, /game nickname/);
  assert.ok(!menu.hidden && ranks.hidden && result.hidden);
  state = true;
  await menu.onclick();
  assert.equal(menu.dataset.hint, 'For rankings');
  assert.equal(popup.href, undefined);
  assert.ok(!ranks.hidden && !result.hidden);
  social.sharing(false);
  await menu.onclick();
  assert.ok(!menu.hidden && ranks.hidden && result.hidden);
  assert.match(note.textContent, /Share scores/);
  social.sharing(true);
  assert.ok(note.hidden);
});

test('a runner without persistent storage cannot start a link they could lose', async t => {
  const { links, note, calls } = profileUI(t, { persistent: false });
  await links[0].onclick();
  assert.match(note.textContent, /storage/);
  assert.deepEqual(calls, []);
});

test('a returning runner sees their X handle and avatar before playing', async t => {
  const { links: [menu], calls } = profileUI(t, { existing: true });
  await flush();
  assert.equal(menu.hidden, false);
  assert.equal(menu.textContent, '@Green_Pip');
  assert.equal(menu.dataset.hint, 'Linked');
  assert.equal(menu.children[0].src, avatar);
  assert.deepEqual(calls, [['/x/profile', { credential: 'local-runner' }]]);
});

test('only the matching popup and service origin refresh the profile, unlink requires consent', async t => {
  const { social, links, popup, notify, calls, updates } = profileUI(t);
  assert.ok(links.every(el => !el.hidden && el.textContent === 'Connect X'));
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
  assert.ok(links.every(el => !el.children.length && el.textContent === 'Connect X'));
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

const linked = { id: 42, username: 'Green_Pip', avatar };
const pending = { username: null, link: 'pending' };
const focus = () => window.dispatchEvent(new Event('focus'));
const show = () => document.dispatchEvent(new Event('visibilitychange'));

test('an isolated X window can report closed before the account is linked', async t => {
  let status = { username: null };
  const { links, popup, calls, social, updates } = profileUI(t, { readProfile: () => status });
  await links[0].onclick();
  popup.closed = true;
  focus();
  await flush();
  assert.equal(links[0].textContent, 'Retry X');
  assert.equal(links[0].disabled, false);
  assert.equal(updates.length, 0);
  status = pending;
  t.mock.timers.tick(5000);
  await flush();
  assert.equal(social.profile, null);
  status = linked;
  show();
  await flush();
  assert.equal(social.profile, linked);
  assert.equal(updates.length, 1);
  assert.equal(calls.length, 4);
  t.mock.timers.tick(610000);
  focus();
  show();
  assert.equal(calls.length, 4);
  assert.equal(links[0].textContent, '@Green_Pip');
});

test('popup blocker leaves a safe new-tab link on the results screen and preserves the run', async t => {
  const { social, links, note, checkCard } = profileUI(t);
  window.open = () => null;
  social.presentResult(false, score, { order });
  const draft = checkCard('order');
  await links[2].onclick();
  const [link] = note.children;
  assert.equal(link.href, authorize);
  assert.equal(link.target, '_blank');
  assert.equal(link.rel, 'noopener noreferrer');
  focus();
  await flush();
  assert.equal(links[2].textContent, '@Green_Pip');
  assert.equal(note.children.length, 0);
  assert.equal(checkCard('order'), draft);
});

test('fallback never offers a link to an unexpected X endpoint', async t => {
  const { links, note } = profileUI(t, { url: 'https://x.com/unrelated' });
  window.open = () => { throw Error('Blocked'); };
  await links[0].onclick();
  assert.equal(note.children.length, 0);
  assert.match(note.textContent, /could not start/i);
  assert.equal(links[0].disabled, false);
});

test('focus and callback events during a pending read cause one follow-up, never parallel reads', async t => {
  const first = Promise.withResolvers();
  let reads = 0;
  const { links, notify, social } = profileUI(t, { readProfile: () => ++reads === 1 ? first.promise : linked });
  await links[1].onclick();
  focus();
  notify();
  show();
  assert.equal(reads, 1);
  first.resolve(pending);
  await flush();
  assert.equal(reads, 2);
  assert.equal(social.profile, linked);
});

test('retry supersedes the old request and expiry removes timers, listeners and fallback links', async t => {
  const first = Promise.withResolvers();
  const { links, calls, note, social } = profileUI(t, { readProfile: () => first.promise });
  window.open = () => null;
  await links[0].onclick();
  focus();
  await links[0].onclick();
  first.resolve(linked);
  await flush();
  assert.deepEqual(calls.map(([path]) => path), ['/x/start', '/x/profile', '/x/start']);
  assert.equal(social.profile, null);
  t.mock.timers.tick(600000);
  assert.match(note.textContent, /expired/);
  assert.equal(note.children.length, 0);
  assert.equal(links[0].textContent, 'Connect X');
  focus();
  show();
  await flush();
  assert.equal(calls.length, 3);
});

test('transient failures recover, checks pause in a run and resume on the result screen', async t => {
  let reads = 0;
  const { links, social } = profileUI(t, { readProfile() {
    if (++reads === 1) throw Error('offline');
    return linked;
  } });
  await links[0].onclick();
  t.mock.timers.tick(2000);
  await flush();
  assert.equal(reads, 1);
  document.body = { classList: { contains: key => key === 'running' } };
  t.mock.timers.tick(10000);
  focus();
  show();
  await flush();
  assert.equal(reads, 1);
  social.presentResult(false, score, {});
  await flush();
  assert.equal(social.profile, linked);
  assert.equal(reads, 2);
});

test('previous errors stay quiet at startup, new errors offer a retry and privacy stops the watch', async t => {
  const { links, calls, note, social, notify } = profileUI(t, {
    existing: true, readProfile: () => ({ username: null, link: 'limited' }),
  });
  await flush();
  assert.ok(note.hidden);
  await links[0].onclick();
  notify();
  await flush();
  assert.match(note.textContent, /minutes/);
  assert.equal(links[0].textContent, 'Connect X');
  await links[0].onclick();
  social.sharing(false);
  focus();
  notify();
  t.mock.timers.tick(620000);
  assert.ok(note.hidden);
  assert.equal(calls.length, 4);
});
