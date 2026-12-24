import { formatTime } from './survival.js';

// Where the game lives. Posts, their cards and the old address all lead here.
export const home = 'https://deadchain.fun/';
const share = home + 'share/';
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
  close: 'Pip leaps just beyond Zombie Benny’s fingers above the ice in a moonlit graveyard.',
  selfie: 'Pip takes a snowy group selfie with Zombie Benny, a ninja, a blue cat and a Shiba.',
  lift: 'Pip slams the elevator button as a pack of zombies squeezes between the brass doors.',
};
export const scenes = { close: 'Close call', selfie: 'Horde selfie', lift: 'Last elevator' };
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

function orderPost({ hash, height, side, ticker, usd, parts }, score) {
  // In grouped transactions usd is the sum, side and ticker describe only
  // the largest order. Never attribute that whole amount to a single trade.
  const amount = usd < .01 ? '<$0.01' : money.format(usd);
  const story = parts > 1
    ? `${parts} orders worth ${amount} became ONE zombie.`
    : `A ${amount} ${ticker} ${side} order killed me.`;
  const time = ticks(score?.survival) ? 'I lasted ' + formatTime(score.survival) + '. ' : '';
  const challenge = '\n\nCan you outrun it?';
  const trail = `\n\nInjective orders hunt Pip in Dead Chain.\nBlock ${height} / Tx `;
  const line = time + story + trail;
  const tx = hash.replace(/^0x/i, '');
  const room = 225 - line.length - challenge.length;
  if (room < 15) return post('order', story + '\n\nPip fell in Dead Chain. Injective block ' + height +
    ' / Tx ' + tx.slice(0, 10) + '...' + tx.slice(-6) + challenge);
  return post('order', line + (room >= tx.length ? tx : tx.slice(0, 8) + '...' + tx.slice(-4)) + challenge);
}

function result(board, value) {
  if (board === 'distance' && positive(value)) return `${metres(value)} in one life`;
  if (!ticks(value)) return;
  const time = formatTime(value);
  if (board === 'clean') return `Seed delivered in ${time} on one life`;
  if (board === 'proofs') return `All 12 proofs in ${time}`;
  if (board === 'survival') return `${time} alive outside shelter`;
}

function compose(kind, ctx) {
  const { score, proofs, order, rank, board, value } = ctx ?? {};
  if (kind === 'order' && canShareOrder(order)) return orderPost(order, score);
  if ((kind === 'first' && rank === 1) || (kind === 'podium' && (rank === 2 || rank === 3))) {
    const feat = result(board, value);
    if (feat) {
      const hook = kind === 'first'
        ? 'Pip came to bury Injective. He left with the trophy.'
        : 'I put Pip on the podium. The entire Injective order book tried to stop me.';
      const challenge = kind === 'first'
        ? 'How long until someone takes my spot?'
        : 'Who can knock me off the podium?';
      return post(kind, `${hook}\n\n#${rank} in Dead Chain. ${feat}.\n\n${challenge}`);
    }
  }
  if (kind === 'win' && (proofs === undefined || proofs === 12)) {
    const finish = ticks(score?.clean)
      ? `12 proofs and the seed delivered in ${formatTime(score.clean)} without dying.\nCan you beat my time?`
      : '12 proofs and one last sprint to Sprout Grove.\nCan you finish in one life?';
    return post('win', `I tried to bury Injective. I grew a forest.\n\nPip made it home in Dead Chain. ${finish}`);
  }
  if (kind !== 'game') {
    const time = ticks(score?.survival) ? score.survival : 0;
    const distance = positive(score?.distance) ? metres(score.distance) : '';
    if (time || distance) {
      const stats = [
        time && formatTime(time), distance,
        positive(proofs) && proofs <= 12 && `${proofs}/12 proofs`,
      ].filter(Boolean).join(' / ');
      const escapes = ctx?.escapes;
      const hook = ctx?.scene === 'selfie' ? 'The last photo in my camera roll.'
        : ctx?.scene === 'lift' ? 'I have never hit CLOSE DOOR this fast.'
        : ctx?.scene === 'close' ? 'Missed me by a leaf.'
        : positive(escapes) ? `${escapes} perfect ${escapes === 1 ? 'escape' : 'escapes'}. Two tiny feet.`
        : 'My escape vehicle was a headstone.';
      return post('run', `${hook}\n\nPip vs. the Injective order book in Dead Chain\n${stats}\n\nCan you ${time ? 'beat my time' : 'go farther'}?`, time);
    }
  }
  const invite = ctx?.scene === 'selfie' ? 'Pip joined the wrong group chat.'
    : ctx?.scene === 'lift' ? 'Going down. The zombies took the stairs.'
    : 'Someone placed a trade. Now it has teeth.';
  return post('game', invite + '\n\nReal Injective orders spawn zombies in Dead Chain. You play as a tiny sprout named Pip.\n\nHow long would you last?');
}

// Only the original art or the three neutral chase scenes can be selected.
// A picture choice never unlocks a podium or attributes an invented trade.
export function createPost(kind, ctx = {}) {
  const draft = compose(kind, ctx);
  if (!Object.hasOwn(scenes, ctx?.scene)) return draft;
  const target = new URL(draft.url).searchParams.get('survive');
  return post(ctx.scene, draft.text, target);
}

// The best rank belongs to the given board, not necessarily to this life.
export function cardFacts(kind, data) {
  if (kind === 'game' || !data) return [];
  const { order, score, proofs, board, rank, value, escapes } = data;
  const category = { clean: 'One life', proofs: '12 proofs', distance: 'Distance', survival: 'Survival' }[board];
  const best = positive(rank) && result(board, value) && [category + ' best', '#' + rank];
  if (kind === 'first' || kind === 'podium') return best ?
    [best, ['Record', board === 'distance' ? metres(value) : formatTime(value)]] : [];
  const killer = kind === 'order' && canShareOrder(order);
  return [
    killer && [order.parts > 1 ? order.parts + ' orders' : order.side + ' order', order.usd < .01 ? '<$0.01' : money.format(order.usd)],
    ticks(score?.survival) && ['Survived', formatTime(score.survival)],
    positive(score?.distance) && ['Distance', metres(score.distance)],
    Number.isInteger(proofs) && proofs >= 0 && proofs <= 12 && ['Proofs', proofs + '/12'],
    best || (positive(escapes) && ['Perfect escapes', String(escapes)]),
  ].filter(Boolean);
}
