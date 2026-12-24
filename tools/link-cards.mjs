import { artQuery, cardAlt, cardImage, home, scenes } from '../src/post-copy.js';

// Social crawlers read the original HTML before any game code runs.
// Absolute URLs identify the published cards. Navigation stays relative
// so the same build works at any address and locally.
export const cards = {
  close: {
    title: 'Dead Chain · One jump from the grave',
    description: 'A pair of tiny feet against a very large order book. How far can you get?',
  },
  selfie: {
    title: 'Dead Chain · The last selfie',
    description: 'Zombie Benny brought friends. Take Pip for a run through the snowy graveyard.',
  },
  lift: {
    title: 'Dead Chain · Hold the elevator',
    description: 'Run for the doors with Pip. The zombies have other plans.',
  },
  game: {
    title: 'Dead Chain · If it’s dead, why are you running?',
    description: 'Help Pip outrun the undead and collect twelve proofs of life on a tiny graveyard planet.',
  },
  run: {
    title: 'Dead Chain · Beat my survival time',
    description: 'One life, a ticking clock and a horde on your heels. How long can you keep Pip alive?',
  },
  win: {
    title: 'Dead Chain · The grove lives again',
    description: 'Pip gathered all twelve proofs of life and brought the seed home. Can you finish the journey?',
  },
  order: {
    title: 'Dead Chain · Caught by a live order',
    description: 'A real order on Injective spawned the zombie that caught Pip. Can you outrun the market?',
  },
  podium: {
    title: 'Dead Chain · Top three worldwide',
    description: 'A spot on the global podium. Start a run with Pip and see how high you can climb.',
  },
  first: {
    title: 'Dead Chain · World number one',
    description: 'Pip reached first place on a global leaderboard. Can you take the top spot?',
  },
};

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function metadata(kind, pageUrl) {
  const { title, description } = cards[kind];
  const canonical = pageUrl + artQuery(kind);
  const image = home + cardImage(kind), alt = cardAlt[kind];
  const fields = {
    'og:type': 'website', 'og:site_name': 'Dead Chain', 'og:url': canonical,
    'og:title': title, 'og:description': description,
    'og:image': image, 'og:image:type': 'image/jpeg',
    'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': alt,
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': image, 'twitter:image:alt': alt,
  };
  const tags = [`<link rel="canonical" href="${canonical}">`];
  for (const [key, value] of Object.entries(fields)) {
    const attribute = key.startsWith('og:') ? 'property' : 'name';
    tags.push(`<meta ${attribute}="${key}" content="${escape(value)}">`);
  }
  return tags.join('\n    ');
}

// Match survival.js challenge targets (tenths of a second). Never copy the
// full query, hash, session or an arbitrary destination into the game URL.
const target = `(() => {
      const targets = new URLSearchParams(location.search).getAll('survive');
      return targets.length === 1 && /^[1-9][0-9]{0,9}$/.test(targets[0]) ? '?survive=' + targets[0] : '';
    })()`;
const challenge = kind => kind === 'run' || Object.hasOwn(scenes, kind) ? target : "''";

// The query and the luggage are expressions the page works out as it leaves.
export function page(kind, { url = home + 'share/' + kind + '/', root = '../../', query = challenge(kind), luggage = "''" } = {}) {
  const { title, description } = cards[kind];
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    ${metadata(kind, url)}
    <script>location.replace('${root}' + ${query} + ${luggage});</script>
    <style>
      body { margin: 0; min-height: 100svh; display: grid; place-items: center; background: radial-gradient(ellipse at top, #183553, #050a18 80%); color: #f2f9ff; font: 1rem/1.5 system-ui, sans-serif }
      main { width: min(92%, 43rem); text-align: center; padding-block: 2rem }
      img { width: 100%; height: auto; border-radius: 1rem; box-shadow: 0 1rem 3rem #02081188 }
      h1 { font-size: clamp(1.6rem, 4vw, 2.25rem); line-height: 1.16; text-wrap: balance }
      p { color: #c7d9ec; max-width: 49ch; margin: 1rem auto; text-wrap: pretty }
      a { display: inline-block; padding: .8rem 2rem; background: #9fffd5; color: #051829; border-radius: .8rem; font-weight: bold; text-decoration: none }
      a:hover { background: white }
      a:focus-visible { outline: .2rem solid white; outline-offset: .3rem }
    </style>
  </head>
  <body>
    <main>
      <noscript><img src="${root}${cardImage(kind)}" width="1200" height="630" alt="${escape(cardAlt[kind])}"></noscript>
      <h1>${escape(title)}</h1>
      <p>${escape(description)}</p>
      <a href="${root}">Play Dead Chain</a>
      <noscript><p>Enable JavaScript to play.</p></noscript>
    </main>
  </body>
</html>`;
}

export function linkCards() {
  return {
    name: 'dead-chain-link-cards',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('</head>', metadata('game', home) + '\n  </head>');
    },
    generateBundle() {
      for (const kind of Object.keys(cards)) {
        this.emitFile({ type: 'asset', fileName: `share/${kind}/index.html`, source: page(kind) });
      }
    },
  };
}
