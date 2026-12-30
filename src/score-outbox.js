// Carries the results of a run to the leaderboard, in order, and does not let
// go of them. The server times a run from the moment its start arrives, so a
// start that was late or lost used to cost the player the whole run.
//
// A finished run is kept on the device until the server has it, also across
// a reload. Progress is only a snapshot: the next one replaces it.
const KEY = 'dead-chain:unsent-v1';
const AHEAD = 34; // tenths of a second the server lets a run be ahead of its clock
const KEEP = 6, WEEK = 7 * 86400e3;
const slower = new Set(['proofs', 'clean']);
const id = v => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v);
const final = job => job.event === 'win' || job.event === 'loss';
const valid = r => id(r?.journey) && Number.isFinite(r.born) && Date.now() - r.born < WEEK &&
  Number.isFinite(r.since) && Array.isArray(r.jobs) && r.jobs.length > 0 &&
  r.jobs.every(j => typeof j?.event === 'string' && Number.isSafeInteger(j.elapsed) && j.score && typeof j.score === 'object');

// post(body): resolves with the server's answer, throws { status } or a network error.
// best(board): this player's own value on a board, 0 if none.
export function createScoreOutbox({ get, put, post, best, sent = () => {}, failed = () => {} }) {
  let runs = [], live = null, working = null, version = 0, waking = null, stored = '';
  const store = () => {
    const kept = runs.filter(r => r.jobs.some(final)).map(({ journey, since, born, again, jobs }) =>
      ({ journey, since, born, again, jobs: jobs.filter(j => j.event !== 'progress') }));
    const text = kept.length ? JSON.stringify(kept) : '';
    if (text !== stored) put(KEY, stored = text);
  };
  const rest = ms => new Promise(resolve => {
    const timer = setTimeout(done, ms);
    function done() { clearTimeout(timer); waking = null; resolve(); }
    waking = done;
  });
  const backoff = n => Math.min(15000, (350 + Math.random() * 500) * 2 ** n);
  const transient = error => !error.status || error.status >= 500 || error.status === 408;
  const reopen = run => { run.journey = crypto.randomUUID(); run.since = 0; run.again = true; };
  // How long until the server's clock has caught up with this result
  const early = (run, job) => run.since + (job.elapsed - AHEAD) * 100 - Date.now();

  async function register(run, current) {
    const began = Date.now();
    for (let n = 0; current(); n++) {
      try {
        const saved = await post({ event: 'start', elapsed: 0, score: {}, journey: run.journey });
        run.since = Date.now();
        if (current()) sent(saved);
        return true;
      } catch (error) {
        // An answer that got lost: the server refuses the same start twice
        if (error.status === 429 && n && Date.now() - began > 1100) { run.since = Date.now(); return true; }
        if (!transient(error) && error.status !== 429) { failed(); return false; }
        if (current()) failed();
        await rest(Math.max(error.status === 429 ? 1100 : 0, backoff(n)));
      }
    }
    return false;
  }
  // Already there, or beaten by something better of his own?
  async function landed({ score }) {
    for (const [board, value] of Object.entries(score)) {
      if (!value) continue;
      const mine = await best(board);
      if (!mine || (slower.has(board) ? mine > value : mine < value)) return false;
    }
    return true;
  }
  function snapshot(run, job) {
    // A late start leaves the server behind. Tell it only as much as it can believe.
    const most = Math.floor((Date.now() - run.since) / 100) + AHEAD;
    if (job.elapsed <= most) return job;
    const { survival = 0, distance = 0 } = job.score;
    return { ...job, elapsed: most, score: { survival: Math.min(survival, most), distance: Math.min(distance, Math.floor(most * 2.5)) } };
  }
  async function deliver(run, job, current) {
    for (let n = 0; current(); n++) {
      try {
        const saved = await post({ ...(job.event === 'progress' ? snapshot(run, job) : job), journey: run.journey });
        if (current()) sent(saved, final(job));
        return;
      } catch (error) {
        if (!current()) return;
        failed();
        if (job.event === 'progress') return;
        if (error.status === 409) {
          const wait = early(run, job);
          if (wait > 0) { await rest(wait + 100); continue; }
          try { if (await landed(job)) { sent(null, final(job)); return; } }
          catch { await rest(backoff(n)); continue; }
          // Another tab has taken the runner over. Enter this run once more.
          if (run.again || job.event === 'retry') return;
          reopen(run);
          if (!await register(run, current)) return;
          await rest(Math.max(0, early(run, job)) + 100);
          continue;
        }
        if (!transient(error)) return;
        await rest(backoff(n));
      }
    }
  }
  async function work() {
    while (runs.length) {
      const run = runs[0], started = version, current = () => started === version && runs[0] === run;
      if (!run.jobs.length) {
        if (run === live && runs.length === 1) return;
        runs.shift(); store();
        continue;
      }
      const job = run.jobs[0];
      if (job.event === 'start') {
        if (!run.since && !await register(run, current) && current()) { runs.shift(); if (live === run) live = null; store(); continue; }
      } else if (job.event !== 'progress' || !run.jobs.slice(1).some(j => j.event === 'progress')) {
        await deliver(run, job, current);
      }
      if (!current()) continue;
      run.jobs.splice(run.jobs.indexOf(job), 1);
      store();
    }
  }
  function pump() {
    working ||= Promise.resolve().then(work).catch(() => {}).finally(() => {
      working = null;
      if (runs.some(r => r.jobs.length)) pump();
    });
  }
  return {
    add({ event, elapsed, score }) {
      if (event === 'start') {
        live = { journey: crypto.randomUUID(), since: 0, born: Date.now(), again: false, jobs: [] };
        runs.push(live);
        // Offline for several runs: keep the wins, then the latest
        while (runs.length > KEEP) {
          const i = runs.findIndex((r, n) => n && r !== live && !r.jobs.some(j => j.event === 'win'));
          runs.splice(i > 0 ? i : 1, 1);
        }
      }
      if (!live) return;
      live.jobs.push({ event, elapsed, score });
      if (event === 'win' || event === 'loss') store();
      pump();
    },
    // Whatever a closed or reloaded page did not get to send
    resume() {
      let left = [];
      try { left = JSON.parse(get(KEY) || '[]'); } catch { /* not ours */ }
      if (!Array.isArray(left)) return;
      stored = null;
      runs = left.filter(valid).slice(-KEEP).map(r => ({ journey: r.journey, since: r.since, born: r.born, again: r.again === true, jobs: r.jobs }));
      if (runs.length) pump();
    },
    clear() { version++; runs = []; live = null; put(KEY, stored = ''); waking?.(); },
    get waiting() { return runs.some(r => r.jobs.some(final)); },
    // Resolves when everything has arrived, or after `ms`
    settled(ms) {
      if (!working) return Promise.resolve();
      let timer;
      return Promise.race([working, new Promise(resolve => { timer = setTimeout(resolve, ms); })]).finally(() => clearTimeout(timer));
    },
  };
}
