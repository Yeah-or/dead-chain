// Times are in tenths of a second. A journey can span lives, a life never
// includes distance from a previous paid revive or time spent in a shelter.
export const categories = [
  ['proofs', '12 proofs', 'Fastest time to earn all twelve proofs. Retries count.', true],
  ['survival', 'Survival', 'Longest life outside shelter. Resting stops this clock.', false],
  ['distance', 'Distance', 'Farthest distance on foot in one life.', false],
  ['combo', 'Parkour', 'Most tricks linked in a single escape.', false],
  ['clean', 'One life', 'Fastest delivery from the start with no deaths or revives.', true],
];
const tenths = n => Math.floor(n * 10 + 1e-7);
const key = 'dead-chain:personal-v2';

export function createRecords(storage, publish = () => {}) {
  let life = null, journey = 0, clean = false, captured = 0, sequence = 0;
  let score = {}, personal = {}, history = {}, last = 0, completedLife = 0;
  const tableKey = 'dead-chain:device-boards-v1';
  function reloadHistory() {
    if (!storage) return;
    try {
      const data = JSON.parse(storage.getItem(tableKey) || '{}');
      if (Number.isSafeInteger(data?.last) && data.last > last) last = data.last;
      for (const [name] of categories) {
        const rows = data?.[name];
        if (Array.isArray(rows)) history[name] = rows.filter(r =>
          Number.isSafeInteger(r?.id) && r.id > 0 && Number.isSafeInteger(r.value) && r.value > 0
        ).slice(0, 10);
      }
    } catch { /* keep the in-memory table */ }
  }
  function recordLife() {
    reloadHistory();
    const id = ++last;
    completedLife = id;
    for (const [name,,, low] of categories) {
      const value = score[name];
      if (!Number.isSafeInteger(value) || value <= 0) continue;
      const rows = history[name] ||= [];
      rows.push({ id, value });
      rows.sort((a, b) => (low ? a.value - b.value : b.value - a.value) || a.id - b.id);
      rows.length = Math.min(10, rows.length);
    }
    try { storage?.setItem(tableKey, JSON.stringify({ ...history, last })); } catch { storage = null; }
  }
  function read() {
    if (storage) try {
      const raw = JSON.parse(storage.getItem(key) || '{}');
      personal = {};
      for (const [name] of categories) {
        if (Number.isSafeInteger(raw?.[name]) && raw[name] > 0) personal[name] = raw[name];
      }
    } catch { /* memory only */ }
    return personal;
  }
  read();
  function save() {
    if (storage) read();
    for (const [name,,, low] of categories) {
      const v = score[name];
      if (v && (!personal[name] || (low ? v < personal[name] : v > personal[name]))) personal[name] = v;
    }
    try { storage?.setItem(key, JSON.stringify(personal)); } catch { storage = null; }
  }
  function send(event) {
    publish({ event, sequence, elapsed: tenths(journey), score: { ...score } });
  }
  return {
    rows(name) { reloadHistory(); return history[name] || []; },
    get personal() { return read(); },
    get score() { return score; },
    get active() { return !!life; },
    get completedLife() { return completedLife; },
    start(proofs, distance, revived = false) {
      // A retry without a checkpoint is a new run from the original spawn.
      const fresh = !revived && !proofs && !distance;
      if (fresh) { journey = 0; captured = 0; sequence++; }
      completedLife = 0;
      clean = fresh;
      life = { from: distance, active: 0, next: 10, elapsed: 0 };
      score = {};
      send(fresh ? 'start' : 'retry');
    },
    advance(dt, safe, distance) {
      if (!life || !(dt > 0) || !Number.isFinite(dt)) return 0;
      journey += dt;
      life.elapsed += dt;
      if (!safe) life.active += dt;
      score.survival = tenths(life.active);
      score.distance = Math.max(0, Math.floor(distance - life.from));
      if (life.elapsed >= life.next) {
        life.next += 10;
        send('progress');
      }
      return safe ? 0 : dt;
    },
    trick(n) {
      if (life && Number.isInteger(n) && n > (score.combo || 0)) score.combo = n;
    },
    allProofs() {
      if (!life || captured || !journey) return;
      score.proofs = captured = tenths(journey);
      save();
      send('proof');
    },
    finish(won, distance) {
      if (!life) return;
      score.distance = Math.max(0, Math.floor(distance - life.from));
      if (won && clean && captured) score.clean = tenths(journey);
      save();
      recordLife();
      send(won ? 'win' : 'loss');
      life = null;
    },
  };
}
