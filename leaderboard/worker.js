// Dead Chain's anonymous, casual leaderboards. Clients report their runs.
// Only the public runner number and score ever appear in a response.
const fields = ['proofs', 'survival', 'distance', 'combo', 'clean'];
const origin = 'https://yeah-or.github.io';
const uuid = v => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const number = x => Number.isSafeInteger(x) && x >= 0;
const slow = new Set(['proofs', 'clean']);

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
    if (url.pathname !== '/v1') return reply({}, 404);
    if (request.method === 'GET') {
      const stat = url.searchParams.get('board'), ids = url.searchParams.getAll('id');
      if (!fields.includes(stat) || ids.length > 1 ||
          (ids.length && (!/^[1-9][0-9]{0,15}$/.test(ids[0]) || !number(Number(ids[0]))))) return reply({}, 400);
      const order = slow.has(stat) ? 'ASC' : 'DESC';
      const { results: rows } = await env.DB.prepare(
        'SELECT id, ' + stat + ' AS value FROM runners WHERE ' + stat + ' > 0 ORDER BY ' + stat + ' ' + order + ', id LIMIT 25'
      ).all();
      if (!ids.length) return reply({ board: stat, rows });
      const id = Number(ids[0]), index = rows.findIndex(row => row.id === id);
      let mine = index < 0 ? null : { ...rows[index], rank: index + 1 };
      if (!mine && rows.length === 25) {
        // Only off-page runners need counts. Both ranges use the (stat, id) index.
        const better = slow.has(stat) ? `${stat} > 0 AND ${stat} < me.${stat}` : `${stat} > me.${stat}`;
        mine = await env.DB.prepare(`
          SELECT me.id, me.${stat} AS value,
            1 + (SELECT COUNT(*) FROM runners WHERE ${better})
              + (SELECT COUNT(*) FROM runners WHERE ${stat} = me.${stat} AND id < me.id) AS rank
          FROM runners AS me WHERE me.id = ? AND me.${stat} > 0
        `).bind(id).first();
      }
      return reply({ board: stat, rows, mine });
    }
    if (request.method !== 'POST') return reply({}, 405);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({}, 415);
    if (Number(request.headers.get('content-length')) > 1024) return reply({}, 413);
    const raw = await request.text();
    if (raw.length > 1024) return reply({}, 413);
    let data;
    try { data = JSON.parse(raw); } catch { return reply({}, 400); }
    const { credential, journey, event, elapsed, score } = data || {};
    if (!uuid(credential) || !uuid(journey) || credential === journey || !number(elapsed)) return reply({}, 400);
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
    const { survival=0, distance=0, combo=0, proofs=0, clean=0 } = score;
    if (![survival, distance, combo, proofs, clean].every(number) ||
        survival > elapsed || distance > elapsed * 2.5 + 10 || combo > elapsed + 1 ||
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
