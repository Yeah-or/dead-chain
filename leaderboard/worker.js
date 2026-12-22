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
    response_type: 'code', client_id: env.X_CLIENT_ID.trim(), redirect_uri: callback(url),
    scope: 'tweet.read users.read', state, code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256',
  });
  const now = Date.now();
  await env.DB.prepare('DELETE FROM x_pending WHERE expires<=?').bind(now).run();
  await env.DB.prepare('INSERT OR REPLACE INTO x_pending(state,credential,verifier,expires) VALUES(?,?,?,?)')
    .bind(state, credential, verifier, now + 600000).run();
  return { url: 'https://x.com/i/oauth2/authorize?' + params };
}

// Keep a short-lived, non-sensitive result for browsers that isolate the
// sign-in tab. 0 and 1 are the existing unclaimed/claimed states. Never
// persist a token, upstream response or authorization code.
const linkStates = ['pending', 'pending', 'cancelled', 'token', 'limited', 'credits', 'profile', 'network', 'storage', 'expired'];
const apiHeaders = { Accept: 'application/json', 'User-Agent': 'DeadChain/1.0 (+https://yeah-or.github.io/dead-chain/)' };

async function finishLink(env, url) {
  const params = url.searchParams, state = params.get('state'), code = params.get('code');
  if (!uuid(state) || params.getAll('state').length !== 1) return 'expired';
  const db = env.DB;
  const pending = await db.prepare('UPDATE x_pending SET claimed=1 WHERE state=? AND expires>? AND claimed=0 RETURNING credential,verifier')
    .bind(state, Date.now()).first();
  if (!pending) return 'expired';
  let stage = 'token';
  const failed = async (reason, status = 0) => {
    // No URLs, credentials, usernames or upstream response bodies in logs.
    if (reason !== 'cancelled') console.warn('X sign-in', stage, status, reason);
    await db.prepare("UPDATE x_pending SET claimed=?,verifier='' WHERE state=? AND claimed=1")
      .bind(linkStates.indexOf(reason), state).run();
    return reason;
  };
  const rejected = status => failed(status === 429 ? 'limited' : status === 402 ? 'credits' : stage, status);
  try {
    if (params.has('error') || !code || code.length > 2048 || params.getAll('code').length !== 1) return failed('cancelled');
    const auth = btoa(env.X_CLIENT_ID.trim() + ':' + env.X_CLIENT_SECRET.trim());
    // Workers predating 2026-12-22 reject redirect: 'error' before sending.
    // Never follow redirects with credentials. Both calls reject non-2xx below.
    const token = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
      headers: { ...apiHeaders, Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: pending.verifier, redirect_uri: callback(url) }),
    });
    if (!token.ok) return rejected(token.status);
    const bearer = (await token.json()).access_token;
    if (!bearer || typeof bearer !== 'string') return failed('token', token.status);
    stage = 'profile';
    const user = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url', {
      redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { ...apiHeaders, Authorization: 'Bearer ' + bearer },
    });
    if (!user.ok) return rejected(user.status);
    const profile = (await user.json()).data;
    if (!profile || typeof profile.id !== 'string' || !/^[1-9]\d{0,19}$/.test(profile.id) ||
        typeof profile.username !== 'string' || !/^[a-zA-Z0-9_]{1,15}$/.test(profile.username)) return failed('profile', user.status);
    stage = 'storage';
    const image = profile.profile_image_url;
    const avatar = typeof image === 'string' && /^https:\/\/pbs\.twimg\.com\/profile_images\/[\w/-]+\.(png|jpe?g|webp|gif)$/i.test(image) ? image : null;
    // Never reset a live run or overwrite scores. Unlink or a newer login
    // during the X requests invalidates the pending row before assignment.
    await db.prepare("INSERT OR IGNORE INTO runners(credential,journey,started,updated) VALUES(?,'',0,0)")
      .bind(pending.credential).run();
    const linked = await db.prepare(`INSERT OR REPLACE INTO x_profiles(runner_id,x_id,username,avatar)
      SELECT id,?,?,? FROM runners JOIN x_pending USING(credential) WHERE state=? AND expires>? RETURNING runner_id`)
      .bind(profile.id, profile.username, avatar, state, Date.now()).first();
    await db.prepare('DELETE FROM x_pending WHERE state=?').bind(state).run();
    return linked ? 'linked' : 'expired';
  } catch {
    return failed(stage === 'storage' ? 'storage' : 'network');
  }
}

function popup(result) {
  const ok = result === 'linked', nonce = crypto.randomUUID();
  const message = {
    linked: 'X connected. Your scores will show your X profile.',
    cancelled: 'Sign-in cancelled. Your profile has not changed.',
    expired: 'This sign-in link expired. Select Connect X again in Dead Chain.',
    limited: 'X is busy. Please try again later.',
    credits: 'X denied API access for this app. No action is needed on your account.',
    token: 'X could not verify the sign-in. Start a new connection in Dead Chain.',
    profile: 'X did not return your profile. Please try again later.',
    network: 'Could not reach X. Please try again.',
    storage: 'Could not save the connection. Please try again.'
  };
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Dead Chain · X</title>
    <style nonce="${nonce}">body{margin:0;min-height:100svh;display:grid;place-items:center;background:#081529;color:#ecf6ff;text-align:center;font:17px/1.5 system-ui}main{max-width:24em;padding:24px}strong{letter-spacing:.15em;color:#c6fc8f}a{color:#a4e7ff}</style>
    <main><strong>DEAD CHAIN</strong><p>${message[result]}</p><p>You can close this tab.</p><a href="${origin}/dead-chain/">Return to Dead Chain</a></main>
    <script nonce="${nonce}">history.replaceState(null,"",location.pathname);window.opener?.postMessage({type:"dead-chain-x",ok:${ok}},"${origin}");if(${ok} && window.opener)window.close()</script></html>`, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'` },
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
    // Top-level navigations can carry a cross-site or opaque Origin. The
    // callback uses single-use state and PKCE, not the game's fetch allowlist.
    const xEnabled = !!(env.X_CLIENT_ID?.trim() && env.X_CLIENT_SECRET?.trim());
    if (url.pathname === '/v1/x/callback' && request.method === 'GET') {
      try { return popup(xEnabled ? await finishLink(env, url) : 'token'); }
      catch { console.warn('X sign-in', 'storage'); return popup('storage'); }
    }
    if (source && source !== origin && source !== url.origin) return reply({}, 403);
    if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
    if (url.pathname === '/' && request.method === 'GET') return Response.redirect(origin + '/dead-chain/?ranks=1', 302);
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
      const badge = profile || { id: null, username: null, avatar: null };
      if (!badge.username && url.pathname === '/v1/x/profile') {
        const attempt = await env.DB.prepare('SELECT claimed,expires FROM x_pending WHERE credential=?').bind(credential).first();
        if (attempt) badge.link = attempt.expires > Date.now() ? linkStates[attempt.claimed] : 'expired';
      }
      return reply(badge);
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
