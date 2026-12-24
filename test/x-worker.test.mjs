import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../leaderboard/worker.js';

const api = 'https://rank.example/v1', origin = 'https://deadchain.fun';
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
  assert.equal(auth.get('redirect_uri'), origin + '/v1/x/callback');
  assert.equal(auth.get('code_challenge_method'), 'S256');
  assert.ok(!auth.toString().includes(credential) && !auth.toString().includes('test-secret'));
  const html = await finish(state);
  assert.match(html, /postMessage\(\{type:"dead-chain-x",ok:true\},"https:\/\/deadchain\.fun"\)/);
  const [[tokenURL, token], [profileURL, me]] = calls.calls.map(c => c.arguments);
  assert.equal(token.redirect, 'manual');
  assert.equal(me.redirect, 'manual');
  assert.equal(tokenURL, 'https://api.x.com/2/oauth2/token');
  assert.equal(token.headers.Authorization, 'Basic ' + btoa('public-client:test-secret'));
  assert.equal(token.body.get('redirect_uri'), origin + '/v1/x/callback');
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

test('a browser-isolated X callback can finish even with a cross-site Origin', async t => {
  const { env, credential, begin, profile, request, calls } = setup(t);
  env.X_CLIENT_ID = ' public-client\n';
  env.X_CLIENT_SECRET = 'test-secret\r\n';
  const params = await begin();
  assert.equal(params.get('client_id'), 'public-client');
  assert.equal((await profile()).link, 'pending');
  const callback = new URL(api + '/x/callback');
  callback.searchParams.set('state', params.get('state'));
  callback.searchParams.set('code', 'one-use');
  const response = await worker.fetch(new Request(callback, { headers: { Origin: 'https://x.com' } }), env);
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.match(text, /X connected/);
  assert.match(text, /Return to Dead Chain/);
  assert.doesNotMatch(text, /one-use|secret|verifier|test-bearer/);
  assert.equal(calls.calls[0].arguments[1].headers.Authorization, 'Basic ' + btoa('public-client:test-secret'));
  assert.match(calls.calls[1].arguments[1].headers['User-Agent'], /DeadChain/);
  assert.equal((await profile()).username, x.username);
  assert.equal((await request('/x/profile', {credential}, 'https://x.com')).status, 403);
});

test('failures are available to the owner only, never replayable, and go away on retry', async t => {
  const { db, calls, begin, finish, profile, json, credential } = setup(t);
  const logs = t.mock.method(console, 'warn', () => {}).mock;
  for (const [status, reason] of [[401,'token'], [429,'limited'], [402,'credits'], [0,'network']]) {
    const state = (await begin()).get('state');
    calls.mockImplementationOnce(async () => {
      if (!status) throw new Error('secret-code');
      return new Response('secret-code', {status});
    });
    const html = await finish(state);
    assert.match(html, /ok:false/);
    assert.ok(!html.includes('secret-code') && !html.includes(state));
    assert.equal((await profile()).link, reason);
    assert.equal((await json('/x/profile', { credential: randomUUID() })).link, undefined);
    assert.equal(db.prepare('SELECT verifier FROM x_pending').get().verifier, '');
    assert.match(await finish(state), /ok:false/);
    assert.equal((await profile()).link, reason);
  }
  const state = (await begin()).get('state');
  assert.equal((await profile()).link, 'pending');
  await finish(state, '&error=access_denied');
  assert.equal((await profile()).link, 'cancelled');
  assert.doesNotMatch(JSON.stringify(logs.calls.map(c => c.arguments)), /secret|verifier|bearer|https/);
  db.exec('UPDATE x_pending SET expires=0');
  assert.equal((await profile()).link, 'expired');
  await json('/x/unlink', {credential});
  assert.equal((await profile()).link, undefined);
});

test('an X profile refusal after token exchange is distinguished from authorization failure', async t => {
  const { begin, finish, profile, calls } = setup(t);
  const state = (await begin()).get('state');
  calls.mockImplementationOnce(async () => new Response('redacted', { status: 403 }), 1);
  await finish(state);
  assert.equal((await profile()).link, 'profile');
  assert.equal(calls.callCount(), 2);
});

test('X redirects are rejected in the Worker without passing credentials to another host', async t => {
  const { begin, finish, calls, profile } = setup(t);
  const state = (await begin()).get('state');
  calls.mockImplementationOnce(async (url, init) => {
    assert.equal(init.redirect, 'manual');
    return Response.redirect('https://different.example/destination', 307);
  });
  assert.match(await finish(state), /ok:false/);
  assert.equal(calls.callCount(), 1);
  assert.equal((await profile()).link, 'token');
});
