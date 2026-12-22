import { formatTime } from './survival.js';

const share = 'https://yeah-or.github.io/dead-chain/share/';
// Each card shares its revision across crawler URLs, previews and downloads.
export const artQuery = kind => kind === 'order' ? '?art=4' : '?art=2';
export const cardImage = kind => 'cards/' + kind + '.jpg' + artQuery(kind);
export const cardAlt = {
  game: 'Pip creeps through a snowy cemetery with a lantern as a ninja watches.',
  run: 'Pip rides a sliding headstone through red torii gates in the snow.',
  win: 'Pip tends a glowing seedling at dawn.',
  order: 'Zombie Benny in a torn green suit reaches for Pip on a trading floor lit by red candlestick charts.',
  podium: 'Pip, Kira and Ninja pose with medals beneath fireworks in Times Square.',
  first: 'Pip stands beside a golden trophy beneath a solar eclipse.',
};
const positive = n => Number.isSafeInteger(n) && n > 0;
const ticks = n => positive(n) && n < 1e10; // same range as challengeOf()
const metres = n => n.toLocaleString('en-US') + ' m';
const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

// Accept only the fields needed from the game's transaction feed. This checks
// shape, not provenance. Never quote a sender, a scripted note or free text.
export function canShareOrder(order) {
  if (!order || typeof order !== 'object' || order.sample || order.note != null) return false;
  const { hash, height, side, ticker, usd, parts } = order;
  return typeof hash === 'string' && /^(?:0x)?[a-f0-9]{64}$/i.test(hash) &&
    !/^(?:0x)?0+$/i.test(hash) && positive(height) &&
    (side === 'buy' || side === 'sell') && typeof ticker === 'string' &&
    /^[a-z0-9][a-z0-9_-]{0,19}(?: ?\/ ?usd[a-z0-9]{0,4})?(?: perp)?$/i.test(ticker) &&
    Number.isFinite(usd) && usd > 0 && usd <= Number.MAX_SAFE_INTEGER &&
    (parts === undefined || positive(parts));
}

function post(kind, text, target) {
  const url = share + kind + '/' + artQuery(kind) + (target ? '&survive=' + target : '');
  const intent = 'https://twitter.com/intent/tweet?' + new URLSearchParams({ text, url });
  return { text, url, intent };
}

function orderPost({ hash, height, side, ticker, usd, parts }) {
  // In grouped transactions usd is the sum, side and ticker describe only
  // the largest order. Never attribute that whole amount to a single trade.
  const amount = usd < .01 ? '<$0.01' : money.format(usd);
  const story = parts > 1
    ? `${parts} orders worth ${amount} on Injective became one zombie. It caught Pip in Dead Chain.`
    : `A ${amount} ${ticker} ${side} order on Injective grew legs and caught Pip in Dead Chain.`;
  const line = `${story}\nBlock ${height} / Tx `;
  const challenge = '\n\nCan you outrun the next one?';
  const tx = hash.replace(/^0x/i, '');
  // ASCII copy plus a separator and a 23-character t.co link stays under 250.
  const ref = line.length + tx.length + challenge.length <= 225 ? tx : tx.slice(0, 16) + '...' + tx.slice(-8);
  return post('order', line + ref + challenge);
}

function result(board, value) {
  if (board === 'distance' && positive(value)) return `${metres(value)} in one life`;
  if (!ticks(value)) return;
  const time = formatTime(value);
  if (board === 'clean') return `Seed delivered in ${time} on one life`;
  if (board === 'proofs') return `All 12 proofs in ${time}`;
  if (board === 'survival') return `${time} alive outside shelter`;
}

export function createPost(kind, ctx = {}) {
  const { score, proofs, order, rank, board, value } = ctx ?? {};
  if (kind === 'order' && canShareOrder(order)) return orderPost(order);
  if ((kind === 'first' && rank === 1) || (kind === 'podium' && (rank === 2 || rank === 3))) {
    const feat = result(board, value);
    if (feat) {
      const hook = kind === 'first'
        ? 'I gave Pip a headstone. He came back with a trophy.'
        : 'Pip made the podium. Kira and Ninja made sure they were in the photo.';
      const challenge = kind === 'first'
        ? 'Can you outrun the Injective order book and take my spot?'
        : 'Think you can get past me and the Injective zombies?';
      return post(kind, `${hook}\n\n#${rank} in Dead Chain. ${feat}.\n\n${challenge}`);
    }
  }
  if (kind === 'win' && (proofs === undefined || proofs === 12)) {
    const finish = ticks(score?.clean)
      ? `12 proofs and the seed delivered in ${formatTime(score.clean)} without dying.\nCan you beat my time?`
      : '12 proofs and one last sprint to Sprout Grove.\nCan you finish in one life?';
    return post('win', `I came to bury Injective. I planted a seed instead.\n\nPip made it home in Dead Chain. ${finish}`);
  }
  if (kind !== 'game') {
    const time = ticks(score?.survival) ? score.survival : 0;
    const distance = positive(score?.distance) ? metres(score.distance) : '';
    if (time || distance) {
      const stats = [
        time && formatTime(time), distance,
        positive(proofs) && proofs <= 12 && `${proofs}/12 proofs`,
      ].filter(Boolean).join(' / ');
      return post('run', `Turns out a headstone makes a pretty good sled.\n\nPip vs. the Injective order book in Dead Chain\n${stats}\n\nCan you ${time ? 'last longer' : 'go farther'}?`, time);
    }
  }
  return post('game', 'They said Injective was dead. So why is it chasing me?\n\nReal orders turn into zombies in Dead Chain. Help Pip get the seed home.');
}
