// The game's first address, yeah-or.github.io/dead-chain, only sends players on.
// Links already posted keep their cards there, and what a browser has saved
// under that address goes along behind the # of the link, see src/moved.js.
//   node tools/old-address.mjs old
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { home } from '../src/post-copy.js';
import { cards, page } from './link-cards.mjs';

// Market names and recent orders are only a cache of the chain, so they stay
const luggage = `(() => {
      const saved = {};
      try {
        for (const key of Object.keys(localStorage)) {
          if (/^dead-chain[:-]/.test(key) && !/:(?:markets|orders)$/.test(key)) saved[key] = localStorage.getItem(key);
        }
      } catch { /* storage disabled */ }
      return Object.keys(saved).length ? '#' + new URLSearchParams({ saved: JSON.stringify(saved) }) : '';
    })()`;

export function oldPages() {
  const front = page('game', { url: home, root: home, query: 'location.search', luggage });
  const pages = { 'index.html': front, '404.html': front };
  for (const kind of Object.keys(cards)) pages[`share/${kind}/index.html`] = page(kind, { root: home, luggage });
  return pages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = resolve(process.argv[2] || 'old');
  for (const [name, html] of Object.entries(oldPages())) {
    await mkdir(dirname(resolve(out, name)), { recursive: true });
    await writeFile(resolve(out, name), html);
  }
  // Crawlers may still ask for a picture under its first address
  await cp(fileURLToPath(new URL('../public/cards', import.meta.url)), resolve(out, 'cards'), { recursive: true });
}
