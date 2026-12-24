import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createCollection } from '../src/garden.js';
import { moveIn } from '../src/moved.js';
import { createRecords } from '../src/records.js';
import { createClock } from '../src/survival.js';
import { oldPages } from '../tools/old-address.mjs';

const old = oldPages();
const script = html => html.match(/<script>([\s\S]*?)<\/script>/)[1];
const front = script(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));

// Open a page at the old address. Returns the link it leaves by.
function leave(saved = {}, search = '', page = 'index.html') {
  const localStorage = Object.assign(Object.create({ getItem(key) { return this[key] ?? null; } }), saved);
  const links = [];
  runInNewContext(script(old[page]), { URLSearchParams, localStorage, location: { search, replace: to => links.push(to) } });
  assert.equal(links.length, 1);
  return new URL(links[0]);
}

// Follow it into the game. Returns the address a player sees and what is saved.
function arrive(link, saved = new Map(), referrer = 'https://yeah-or.github.io/') {
  const window = {}, seen = { href: link.href };
  const history = { replaceState(state, title, path) { seen.href = new URL(path, link).href; } };
  runInNewContext(front, { window, history, location: { hash: link.hash, pathname: link.pathname, search: link.search } });
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, String(value)) };
  moveIn({ link: window.moved, referrer, storage });
  return { href: seen.href, saved, storage };
}

const before = {
  'dead-chain:greenhouse:v1': '{"balance":23,"plants":["piplet","rose"]}',
  'dead-chain:personal-v2': '{"proofs":5100,"survival":3710,"distance":900}',
  'dead-chain:survival-v1': '3710', 'dead-chain:best': '900',
  'dead-chain:party': '{"time":61.5,"crowd":210,"score":4000}', 'dead-chain:party-goal': '4',
  'dead-chain:playroom': '{"won":3,"lost":2,"level":4,"streak":1,"best":2}',
  'dead-chain:runner-v1': '6b3f0c1e-1111-4222-8333-444455556666', 'dead-chain:number-v1': '12',
  'dead-chain:rank-share-v1': 'no', 'dead-chain:finished': '1', 'dead-chain-quality': 'max',
};

test('Old links open the same place at the new address and bring everything saved', () => {
  const caches = { 'dead-chain:markets': '{"at":1}', 'dead-chain:orders': '[]', 'another-project': 'private' };
  for (const [page, search, href] of [
    ['index.html', '', 'https://deadchain.fun/'],
    ['index.html', '?ranks=1', 'https://deadchain.fun/?ranks=1'],
    ['404.html', '?scout=playroom', 'https://deadchain.fun/?scout=playroom'],
    ['share/run/index.html', '?art=2&survive=651', 'https://deadchain.fun/?survive=651'],
    ['share/first/index.html', '?art=2&survive=651', 'https://deadchain.fun/'],
  ]) {
    assert.equal(leave(caches, search, page).href, href);
    const visit = arrive(leave({ ...before, ...caches }, search, page));
    assert.equal(visit.href, href, 'the save never stays in the address');
    assert.deepEqual(Object.fromEntries(visit.saved), { ...before, 'dead-chain:moved': '1' });
  }
});

test('Progress from both addresses adds up once and a runner here keeps their number', () => {
  const here = new Map(Object.entries({
    'dead-chain:greenhouse:v1': '{"balance":4,"plants":["sun","rose"]}',
    'dead-chain:personal-v2': '{"proofs":6000,"survival":800,"distance":1500,"clean":7000}',
    'dead-chain:survival-v1': '800', 'dead-chain:best': '1500',
    'dead-chain:party': '{"time":20,"crowd":300,"score":900}', 'dead-chain:party-goal': '1',
    'dead-chain:playroom': '{"won":1,"lost":0,"level":2,"streak":1,"best":1}',
    'dead-chain:runner-v1': 'aaaaaaaa-1111-4222-8333-444455556666', 'dead-chain-quality': 'lite',
  }));
  for (let visit = 0; visit < 2; visit++) {
    const { saved, storage } = arrive(leave(before), here);
    const garden = createCollection(storage);
    assert.equal(garden.balance, 27);
    assert.deepEqual(['piplet', 'sun', 'rose', 'fern'].map(garden.has), [true, true, true, false]);
    assert.deepEqual(createRecords(storage).personal, { proofs: 5100, survival: 3710, distance: 1500, clean: 7000 });
    assert.equal(createClock(storage).best, 3710);
    assert.equal(saved.get('dead-chain:best'), '1500');
    assert.deepEqual(JSON.parse(saved.get('dead-chain:party')), { time: 61.5, crowd: 300, score: 4000 });
    assert.equal(saved.get('dead-chain:party-goal'), '4');
    assert.deepEqual(JSON.parse(saved.get('dead-chain:playroom')), { won: 4, lost: 2, level: 4, streak: 1, best: 2 });
    assert.match(saved.get('dead-chain:runner-v1'), /^aaaaaaaa/);
    assert.equal(saved.has('dead-chain:number-v1'), false);
    assert.equal(saved.get('dead-chain:rank-share-v1'), 'no');
    assert.equal(saved.get('dead-chain-quality'), 'lite');
  }
});

test('No other site can plant a save, and a bad one does no harm', () => {
  for (const referrer of ['', 'https://example.org/', 'https://yeah-or.github.io.example.org/', 'http://yeah-or.github.io/']) {
    const visit = arrive(leave(before, '?survive=651'), new Map(), referrer);
    assert.equal(visit.href, 'https://deadchain.fun/?survive=651');
    assert.equal(visit.saved.size, 0);
  }
  for (const text of ['{', 'null', '[1]', '{"dead-chain:best":5,"cookie":"x"}']) {
    const { saved } = arrive(new URL('https://deadchain.fun/#' + new URLSearchParams({ saved: text })));
    assert.deepEqual([...saved.keys()], ['dead-chain:moved']);
  }
  const blocked = { getItem() { throw Error('blocked'); } };
  moveIn({ link: leave(before).hash, referrer: 'https://yeah-or.github.io/', storage: blocked });
  moveIn({ link: '', referrer: '', storage: blocked });
});
