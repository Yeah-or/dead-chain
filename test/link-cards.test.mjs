import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';
import config from '../vite.config.js';

// Inspect what GitHub Pages serves, without writing a dist/ or launching a server.
const { output } = await build({
  ...config, root: fileURLToPath(new URL('../', import.meta.url)), configFile: false,
  logLevel: 'error', build: { ...config.build, write: false },
});
const pages = new Map(output.filter(f => f.fileName.endsWith('.html')).map(f => [f.fileName, f.source]));
const home = 'https://yeah-or.github.io/dead-chain/';
const scenes = ['close', 'selfie', 'lift'];
const kinds = ['game', 'run', 'win', 'order', 'podium', 'first', ...scenes];
const card = kind => pages.get('share/' + kind + '/index.html');
const artwork = {
  close: /Pip leaps.*Benny/, selfie: /Pip.*selfie.*Benny/, lift: /Pip.*elevator.*zombies/,
  game: /snowy cemetery.*lantern.*ninja/, run: /headstone.*torii.*snow/,
  win: /seedling.*dawn/, order: /Zombie Benny.*green suit.*trading floor.*red/,
  podium: /Kira and Ninja.*fireworks/, first: /golden trophy/,
};

test('Every post ships its own JPEG, distinct from the loading screen', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url));
  const seen = [read('src/cover.jpg')];
  for (const kind of kinds) {
    const file = read('public/cards/' + kind + '.jpg');
    assert.equal(file.readUInt16BE(0), 0xffd8, kind);
    assert.ok(!seen.some(image => image.equals(file)), 'Duplicated scene for ' + kind);
    seen.push(file);
  }
});

function checkMeta(html, kind, canonical) {
  const head = html.split('</head>')[0];
  const fields = [...head.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]+)"/g)];
  const meta = Object.fromEntries(fields.map(([, key, value]) => [key, value]));
  assert.equal(fields.length, Object.keys(meta).length);
  assert.ok(head.includes('<link rel="canonical" href="' + canonical + '"'));
  assert.equal(meta['og:url'], canonical);
  assert.equal(meta['og:image'], home + 'cards/' + kind + '.jpg' + new URL(canonical).search);
  assert.match(meta['og:image:alt'], artwork[kind]);
  assert.equal(meta['og:image:width'], '1200');
  assert.equal(meta['og:image:height'], '630');
  assert.equal(meta['og:image:type'], 'image/jpeg');
  assert.equal(meta['twitter:card'], 'summary_large_image');
  for (const key of ['title', 'description', 'image', 'image:alt']) {
    assert.ok(meta['og:' + key]);
    assert.equal(meta['twitter:' + key], meta['og:' + key]);
  }
  return meta;
}

test('Homepage has a static large game card and still boots directly under a relative base', () => {
  const html = pages.get('index.html');
  checkMeta(html, 'game', home + '?art=2');
  assert.match(html, /<script type="module" [^>]*src="\.\/assets\//);
  assert.doesNotMatch(html, /location\.replace|http-equiv="refresh"|share\/game\//i);
});

test('Each share URL has its own canonical card and an accessible fallback without game assets', () => {
  const titles = new Set();
  for (const kind of kinds) {
    const html = card(kind);
    const query = kind === 'order' ? '?art=4' : '?art=2';
    const meta = checkMeta(html, kind, home + 'share/' + kind + '/' + query);
    titles.add(meta['og:title']);
    assert.ok(html.includes('<noscript><img src="../../cards/' + kind + '.jpg' + query + '"'));
    assert.ok(html.includes('alt="' + meta['og:image:alt'] + '"'));
    assert.ok(html.includes('<a href="../../">Play Dead Chain</a>'));
    assert.doesNotMatch(html, /http-equiv|<script[^>]+src=|<script type="module"/i);
  }
  assert.equal(titles.size, kinds.length);
});

test('Only a single valid survival target travels from a run or its alternative pictures', () => {
  function destination(kind, search) {
    const script = card(kind).match(/<script>([\s\S]*?)<\/script>/)[1];
    const paths = [];
    runInNewContext(script, { URLSearchParams, location: { search, replace: p => paths.push(p) } });
    assert.equal(paths.length, 1);
    return new URL(paths[0], home + 'share/' + kind + '/').href;
  }
  assert.equal(destination('run', '?art=2'), home);
  const query = '?art=2&survive=651&tour=1&next=https://example.org/&name=private';
  for (const kind of kinds) {
    assert.equal(destination(kind, query), home + (kind === 'run' || scenes.includes(kind) ? '?survive=651' : ''));
  }
  for (const n of ['1', '9999999999']) assert.equal(destination('run', '?survive=' + n), home + '?survive=' + n);
  for (const n of ['', '0', '01', '-7', '1.3', '1e4', '10000000000', '3%26tour', '3&survive=4', '//example.org/']) {
    for (const kind of ['run', ...scenes]) assert.equal(destination(kind, '?art=2&survive=' + n), home);
  }
});
