// The game used to live at yeah-or.github.io/dead-chain. A browser keeps what
// a player has saved under the address that saved it, so the page left at the
// old one hands it over behind the # of the link. Browsers never send that part
// to a server, and index.html takes it out of the address before the game loads.
import { categories } from './records.js';

const before = 'https://yeah-or.github.io', done = 'dead-chain:moved';
const runner = 'dead-chain:runner-v1', number = 'dead-chain:number-v1';
const read = text => { try { return JSON.parse(text) || {}; } catch { return {}; } };
const count = n => Number(n) || 0;
const most = (a, b) => Math.max(count(a), count(b));
const mostOf = (a, b, names) => Object.fromEntries(names.map(name => [name, most(a[name], b[name])]));
const better = (a, b) => String(most(a, b));

// Someone may have played at the new address first. Then the garden adds up and
// the better record stands. Everything else stays as it is here.
const merge = {
  'dead-chain:best': better,
  'dead-chain:survival-v1': better,
  'dead-chain:party-goal': better,
  'dead-chain:party': (a, b) => JSON.stringify(mostOf(read(a), read(b), ['time', 'crowd', 'score'])),
  'dead-chain:playroom'(a, b) {
    a = read(a); b = read(b);
    return JSON.stringify({ ...a, won: count(a.won) + count(b.won), lost: count(a.lost) + count(b.lost), ...mostOf(a, b, ['level', 'best']) });
  },
  'dead-chain:greenhouse:v1'(a, b) {
    a = read(a); b = read(b);
    const plants = [a, b].flatMap(garden => Array.isArray(garden.plants) ? garden.plants : []);
    return JSON.stringify({ balance: count(a.balance) + count(b.balance), plants: [...new Set(plants)] });
  },
  'dead-chain:personal-v2'(a, b) {
    a = read(a); b = read(b);
    const best = {};
    for (const [name,,, low] of categories) {
      const values = [a[name], b[name]].filter(n => n > 0);
      if (values.length) best[name] = Math[low ? 'min' : 'max'](...values);
    }
    return JSON.stringify(best);
  },
};

export function moveIn({ link = window.moved, referrer = document.referrer, storage } = {}) {
  if (!link) return;
  // Any page can link here with a # of its own. Only the old address counts, and only once
  let from;
  try { from = new URL(referrer).origin; } catch { /* no referrer */ }
  if (from !== before) return;
  try {
    storage ??= window.localStorage;
    if (storage.getItem(done)) return;
    storage.setItem(done, '1');
    // A runner's credential and public number belong together
    const named = storage.getItem(runner) !== null;
    for (const [key, old] of Object.entries(read(new URLSearchParams(link.slice(1)).get('saved')))) {
      if (!/^dead-chain[:-]/.test(key) || typeof old !== 'string' || named && (key === runner || key === number)) continue;
      const here = storage.getItem(key);
      if (here === null) storage.setItem(key, old);
      else if (Object.hasOwn(merge, key)) storage.setItem(key, merge[key](here, old));
    }
  } catch { /* storage disabled or full */ }
}
