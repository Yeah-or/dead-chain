import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../leaderboard/worker.js';

const api = 'https://rank.example/v1', origin = 'https://yeah-or.github.io';
const avatar = 'https://pbs.twimg.com/profile_images/123/pip_normal.jpg';
const x = { id: '33445566', username: 'Pip', profile_image_url: avatar };

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const name of ['0000_records', '0001_x']) {
    db.exec(readFileSync(new URL('../leaderboard/drizzle/' + name + '.sql', import.meta.url), 'utf8'));
  }
  const DB = { prepare(sql) {
    const stmt = db.prepare(sql);
    const bind = (...args) => ({
      first: () => stmt.get(...args) ?? null, run: () => stmt.run(...args),
      all: () => ({ results: stmt.all(...args) }),
    });
    return { bind, ...bind() };
  } };
  const env = { DB, X_CLIENT_ID: 'public-client', X_CLIENT_SECRET: 'test-secret' };
  const credential = randomUUID(), journey = randomUUID();
  const request = (path, body, source = origin) => worker.fetch(new Request(api + path, body && {
    method: 'POST', headers: { Origin: source, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), env);
  const json = async (path, body) => {
    const reply = await request(path, body);
    assert.equal(reply.status, 200);
    return reply.json();
  };
  const profile = () => json('/x/profile', { credential });
  const begin = async () => new URL((await json('/x/start', { credential })).url).searchParams;
  const finish = async (state, query = '&code=secret-code') =>
    (await request('/x/callback?state=' + state + query)).text();
  const fetch = t.mock.method(globalThis, 'fetch', async url => url.endsWith('/token')
    ? Response.json({ access_token: 'test-bearer' })
    : Response.json({ data: x }));
  return { db, env, credential, journey, request, json, profile, begin, finish, calls: fetch.mock };
}

test('X is optional and linked credentials cannot be supplied as client profile data', async t => {
  const { env, credential, request, json, profile, finish, calls } = setup(t);
  assert.deepEqual(await profile(), { id: null, username: null, avatar: null });
  assert.equal((await request('/x/start', { credential }, 'https://other.example')).status, 403);
  assert.equal((await request('/x/start')).status, 405);
  assert.equal((await request('/x/profile', { credential: 'bad' })).status, 400);
  assert.equal((await request('/x/start', { credential, username: x.username })).status, 400);
  delete env.X_CLIENT_SECRET;
  assert.equal((await json('?board=distance')).xEnabled, false);
  assert.equal((await request('/x/start', { credential })).status, 503);
  assert.match(await finish(randomUUID()), /ok:false/);
  assert.equal(calls.callCount(), 0);
});

test('PKCE links before a first run, exposes only the public profile and unlinks without touching records', async t => {
  const { db, credential, journey, json, profile, begin, finish, calls } = setup(t);
  const auth = await begin(), state = auth.get('state');
  assert.equal(auth.get('scope'), 'tweet.read users.read');
  assert.equal(auth.get('redirect_uri'), api + '/x/callback');
  assert.equal(auth.get('code_challenge_method'), 'S256');
  assert.ok(!auth.toString().includes(credential) && !auth.toString().includes('test-secret'));
  const html = await finish(state);
  assert.match(html, /postMessage\(\{type:"dead-chain-x",ok:true\},"https:\/\/yeah-or\.github\.io"\)/);
  const [[tokenURL, token], [profileURL, me]] = calls.calls.map(c => c.arguments);
  assert.equal(tokenURL, 'https://api.x.com/2/oauth2/token');
  assert.equal(token.headers.Authorization, 'Basic ' + btoa('public-client:test-secret'));
  assert.equal(token.body.get('redirect_uri'), api + '/x/callback');
  assert.equal(token.body.get('code'), 'secret-code');
  const verifier = token.body.get('code_verifier');
  assert.equal(createHash('sha256').update(verifier).digest('base64url'), auth.get('code_challenge'));
  assert.equal(profileURL, 'https://api.x.com/2/users/me?user.fields=profile_image_url');
  assert.equal(me.headers.Authorization, 'Bearer test-bearer');
  for (const secret of [credential, state, 'secret-code', verifier, 'test-secret', 'test-bearer']) {
    assert.ok(!html.includes(secret));
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM x_pending').get().n, 0);
  assert.match(await finish(state), /ok:false/);
  assert.equal(calls.callCount(), 2);
  const badge = { id: 1, username: 'Pip', avatar };
  assert.deepEqual(await profile(), badge);
  assert.deepEqual(await json('', { credential, journey, event: 'start', elapsed: 0 }), { id: 1 });
  await json('', { credential, journey, event: 'loss', elapsed: 10,
    score: { distance: 14, combo: 'obsolete', username: 'Fake' }, username: 'Fake', avatar: 'invalid' });
  const row = { ...badge, value: 14 };
  assert.deepEqual(await json('?board=distance&id=1'), {
    board: 'distance', rows: [row], mine: { ...row, rank: 1 }, xEnabled: true,
  });
  assert.deepEqual(await json('/x/unlink', { credential }), { id: 1, username: null, avatar: null });
  const unlinked = (await json('?board=distance')).rows[0];
  assert.equal(unlinked.value, 14);
  assert.ok(!unlinked.username && !unlinked.avatar);
});

test('pre-existing scores and live journey survive linking, including below top 25', async t => {
  const { db, credential, journey, json, begin, finish } = setup(t);
  const add = db.prepare('INSERT INTO runners(credential,journey,started,updated,proofs) VALUES(?,?,0,0,?)');
  for (let i = 0; i < 25; i++) add.run(randomUUID(), randomUUID(), 200 + i);
  add.run(credential, journey, 350);
  assert.match(await finish((await begin()).get('state')), /ok:true/);
  const result = await json('?board=proofs&id=26');
  assert.deepEqual(result.mine, { id: 26, value: 350, rank: 26, username: 'Pip', avatar });
  assert.equal(db.prepare('SELECT journey FROM runners WHERE id=26').get().journey, journey);
});

test('superseded, expired, cancelled and denied links never exchange codes', async t => {
  const { db, credential, json, begin, finish, calls } = setup(t);
  const start = async () => (await begin()).get('state');
  const stale = await start(), denied = await start();
  assert.match(await finish(stale), /ok:false/);
  assert.match(await finish(denied, '&error=access_denied'), /ok:false/);
  assert.match(await finish(denied), /ok:false/);
  const expired = await start();
  db.exec('UPDATE x_pending SET expires=0');
  assert.match(await finish(expired), /ok:false/);
  const cancelled = await start();
  await json('/x/unlink', { credential });
  assert.match(await finish(cancelled), /ok:false/);
  assert.equal(calls.callCount(), 0);
});

test('X failures and invalid handles produce no badge, unsafe image URLs are discarded', async t => {
  const { calls, begin, finish, profile } = setup(t);
  const link = async () => finish((await begin()).get('state'));
  calls.mockImplementationOnce(async () => new Response('secret failure', { status: 401 }));
  assert.match(await link(), /ok:false/);
  calls.mockImplementationOnce(async () => Response.json({ data: { ...x, username: '<bad>' } }), 2);
  assert.match(await link(), /ok:false/);
  assert.equal((await profile()).username, null);
  calls.mockImplementationOnce(async () => Response.json({ data: { ...x, profile_image_url: 'https://other.example/image.png' } }), 4);
  assert.match(await link(), /ok:true/);
  assert.deepEqual(await profile(), { id: 1, username: 'Pip', avatar: null });
});
