// Dead Chain's anonymous, casual leaderboards. Clients report their runs.
// Public rows can include an opt-in profile verified by X.
const fields = ['proofs', 'survival', 'distance', 'clean'];
const origin = 'https://yeah-or.github.io';
const uuid = v => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const number = x => Number.isSafeInteger(x) && x >= 0;
const slow = new Set(['proofs', 'clean']);

const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
const callback = url => url.origin + '/v1/x/callback';
async function beginLink(env, credential, url) {
  const state = crypto.randomUUID(), verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const params = new URLSearchParams({
    response_type: 'code', client_id: env.X_CLIENT_ID, redirect_uri: callback(url),
    scope: 'tweet.read users.read', state, code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256',
  });
  const now = Date.now();
  await env.DB.prepare('DELETE FROM x_pending WHERE expires<=?').bind(now).run();
  await env.DB.prepare('INSERT OR REPLACE INTO x_pending(state,credential,verifier,expires) VALUES(?,?,?,?)')
    .bind(state, credential, verifier, now + 600000).run();
  return { url: 'https://x.com/i/oauth2/authorize?' + params };
}

async function finishLink(env, url) {
  const params = url.searchParams, state = params.get('state'), code = params.get('code');
  if (!uuid(state) || params.getAll('state').length !== 1) return false;
  const db = env.DB;
  const pending = await db.prepare('UPDATE x_pending SET claimed=1 WHERE state=? AND expires>? AND claimed=0 RETURNING credential,verifier')
    .bind(state, Date.now()).first();
  if (!pending) return false;
  try {
    if (params.has('error') || !code || code.length > 2048 || params.getAll('code').length !== 1) return false;
    const auth = btoa(encodeURIComponent(env.X_CLIENT_ID) + ':' + encodeURIComponent(env.X_CLIENT_SECRET));
    const token = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: pending.verifier, redirect_uri: callback(url) }),
    });
    const bearer = token.ok && (await token.json()).access_token;
    if (!bearer || typeof bearer !== 'string') return false;
    const user = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url', {
      redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Bearer ' + bearer },
    });
    const profile = user.ok && (await user.json()).data;
    if (!profile || typeof profile.id !== 'string' || !/^[1-9]\d{0,19}$/.test(profile.id) ||
        typeof profile.username !== 'string' || !/^[a-zA-Z0-9_]{1,15}$/.test(profile.username)) return false;
    const image = profile.profile_image_url;
    const avatar = typeof image === 'string' && /^https:\/\/pbs\.twimg\.com\/profile_images\/[\w/-]+\.(png|jpe?g|webp|gif)$/i.test(image) ? image : null;
    // Never reset a live run or overwrite scores. Unlink or a newer login
    // during the X requests invalidates the pending row before assignment.
    await db.prepare("INSERT OR IGNORE INTO runners(credential,journey,started,updated) VALUES(?,'',0,0)")
      .bind(pending.credential).run();
    const linked = await db.prepare(`INSERT OR REPLACE INTO x_profiles(runner_id,x_id,username,avatar)
      SELECT id,?,?,? FROM runners JOIN x_pending USING(credential) WHERE state=? AND expires>? RETURNING runner_id`)
      .bind(profile.id, profile.username, avatar, state, Date.now()).first();
    return !!linked;
  } finally {
    await db.prepare('DELETE FROM x_pending WHERE state=?').bind(state).run();
  }
}

function popup(ok) {
  const nonce = crypto.randomUUID();
  return new Response(`<!doctype html><meta charset="utf-8"><title>Dead Chain</title>
    <p>${ok ? 'X linked.' : 'Could not link X.'} Return to Dead Chain.</p>
    <script nonce="${nonce}">window.opener?.postMessage({type:"dead-chain-x",ok:${ok}},"${origin}");window.close()</script>`, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'` },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), source = request.headers.get('origin');
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '3600',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    if (source && source !== origin && source !== url.origin) return reply({}, 403);
    if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
    if (url.pathname === '/' && request.method === 'GET') return Response.redirect(origin + '/dead-chain/?ranks=1', 302);
    const xEnabled = !!(env.X_CLIENT_ID && env.X_CLIENT_SECRET);
    if (url.pathname === '/v1/x/callback' && request.method === 'GET') {
      try { return popup(xEnabled && await finishLink(env, url)); }
      catch { return popup(false); }
    }
    const xRoute = ['/v1/x/start', '/v1/x/profile', '/v1/x/unlink'].includes(url.pathname);
    if (url.pathname !== '/v1' && !xRoute) return reply({}, 404);
    if (xRoute && request.method !== 'POST') return reply({}, 405);
    if (request.method === 'GET') {
      const stat = url.searchParams.get('board'), ids = url.searchParams.getAll('id');
      if (!fields.includes(stat) || ids.length > 1 ||
          (ids.length && (!/^[1-9][0-9]{0,15}$/.test(ids[0]) || !number(Number(ids[0]))))) return reply({}, 400);
      const order = slow.has(stat) ? 'ASC' : 'DESC';
      const columns = xEnabled ? ',username,avatar' : '';
      const join = xEnabled ? ' LEFT JOIN x_profiles ON runner_id=me.id' : '';
      const { results: rows } = await env.DB.prepare(
        `SELECT id, ${stat} AS value${columns} FROM runners AS me${join} WHERE ${stat} > 0 ORDER BY ${stat} ${order}, id LIMIT 25`
      ).all();
      if (!ids.length) return reply({ board: stat, rows, xEnabled });
      const id = Number(ids[0]), index = rows.findIndex(row => row.id === id);
      let mine = index < 0 ? null : { ...rows[index], rank: index + 1 };
      if (!mine && rows.length === 25) {
        // Only off-page runners need counts. Both ranges use the (stat, id) index.
        const better = slow.has(stat) ? `${stat} > 0 AND ${stat} < me.${stat}` : `${stat} > me.${stat}`;
        mine = await env.DB.prepare(`
          SELECT me.id, me.${stat} AS value${columns},
            1 + (SELECT COUNT(*) FROM runners WHERE ${better})
              + (SELECT COUNT(*) FROM runners WHERE ${stat} = me.${stat} AND id < me.id) AS rank
          FROM runners AS me${join} WHERE me.id = ? AND me.${stat} > 0
        `).bind(id).first();
      }
      return reply({ board: stat, rows, mine, xEnabled });
    }
    if (request.method !== 'POST') return reply({}, 405);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({}, 415);
    if (Number(request.headers.get('content-length')) > 1024) return reply({}, 413);
    const raw = await request.text();
    if (raw.length > 1024) return reply({}, 413);
    let data;
    try { data = JSON.parse(raw); } catch { return reply({}, 400); }
    const { credential, journey, event, elapsed, score } = data || {};
    if (!uuid(credential)) return reply({}, 400);
    if (xRoute) {
      if (Object.keys(data).length !== 1) return reply({}, 400);
      if (url.pathname === '/v1/x/start') return xEnabled ? reply(await beginLink(env, credential, url)) : reply({}, 503);
      if (url.pathname === '/v1/x/unlink') {
        await env.DB.prepare('DELETE FROM x_pending WHERE credential=?').bind(credential).run();
        await env.DB.prepare('DELETE FROM x_profiles WHERE runner_id=(SELECT id FROM runners WHERE credential=?)').bind(credential).run();
      }
      const profile = await env.DB.prepare('SELECT id,username,avatar FROM runners LEFT JOIN x_profiles ON runner_id=id WHERE credential=?')
        .bind(credential).first();
      return reply(profile || { id: null, username: null, avatar: null });
    }
    if (!uuid(journey) || credential === journey || !number(elapsed)) return reply({}, 400);
    const now = Date.now();
    if (event === 'start' && elapsed === 0) {
      const row = await env.DB.prepare(
        'INSERT INTO runners(credential, journey, started, updated) VALUES(?,?,?,?) ON CONFLICT(credential) DO UPDATE SET journey=excluded.journey, started=excluded.started, updated=excluded.updated, finished=0, earned=0, lives=1 WHERE runners.journey <> excluded.journey AND runners.started <= ? RETURNING id'
      ).bind(credential, journey, now, now, now - 1000).first();
      return row ? reply({ id: row.id }) : reply({}, 429);
    }
    const prior = await env.DB.prepare('SELECT id, started, updated, lives, finished, earned, ' + fields.join(',') +
      ' FROM runners WHERE credential=? AND journey=?').bind(credential, journey).first();
    if (!prior || elapsed > Math.ceil((now - prior.started) / 100) + 35 || elapsed > 864000) return reply({}, 409);
    if (event === 'retry' && prior.finished === 1) {
      const row = await env.DB.prepare('UPDATE runners SET lives=lives+1, finished=0, updated=? WHERE id=? AND journey=? AND finished=1 RETURNING id').bind(now, prior.id, journey).first();
      return row ? reply({ id: row.id }) : reply({}, 409);
    }
    if (prior.finished || !['proof','progress','win','loss'].includes(event) || !score || typeof score !== 'object') return reply({}, 409);
    if (event === 'progress' && now - prior.updated < 2500) return reply({ id: prior.id });
    const { survival=0, distance=0, proofs=0, clean=0 } = score;
    if (![survival, distance, proofs, clean].every(number) ||
        survival > elapsed || distance > elapsed * 2.5 + 10 ||
        (proofs && (proofs < 200 || proofs > elapsed || (prior.earned && proofs !== prior.earned))) ||
        (event === 'proof' && !proofs) ||
        (clean && (event !== 'win' || prior.lives !== 1 || !proofs || clean < proofs || clean !== elapsed))) return reply({}, 422);
    // Omit unchanged indexes from SET. Keep MIN/MAX for overlapping requests.
    const changed = fields.filter(k => score[k] && (!prior[k] ||
      (slow.has(k) ? score[k] < prior[k] : score[k] > prior[k])));
    const updates = changed.map(key => {
      const fn = slow.has(key) ? 'MIN' : 'MAX';
      return `${key}=${fn}(COALESCE(${key},?),?)`;
    });
    const values = changed.flatMap(k => [score[k], score[k]]);
    const end = event === 'loss' ? 1 : event === 'win' ? 2 : 0;
    updates.push('updated=?', 'finished=?', 'earned=MAX(earned,?)');
    const row = await env.DB.prepare('UPDATE runners SET ' + updates.join(',') +
        ' WHERE id=? AND journey=? AND lives=? AND finished=0 RETURNING id')
      .bind(...values, now, end, proofs, prior.id, journey, prior.lives).first();
    return row ? reply({ id: row.id }) : reply({}, 409);
  }
};
