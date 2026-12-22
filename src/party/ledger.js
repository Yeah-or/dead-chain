// Reads whole blocks and says what each transaction in them is worth in
// dollars. Everything is counted that can be: orders of every kind, one by one
// or in a batch, and money sent, bridged, deposited or staked.
import { fields, first, all, str } from '../chain.js';

export const LEAST = 10; // dollars: anything smaller stays in the ground
const NODES = ['https://injective-rpc.publicnode.com', 'https://sentry.tm.injective.network'];
const ONE = /\.MsgCreate(?:Spot|Derivative|BinaryOptions)(?:Limit|Market)Order$/, BATCH = /\.MsgBatchCreate(?:Spot|Derivative)LimitOrders$/;
// Where the coins are in a message that moves them
const COINS = { MsgSend: 3, MsgTransfer: 3, MsgDeposit: 3, MsgWithdraw: 3, MsgExternalTransfer: 4, MsgSubaccountTransfer: 4, MsgSendToEth: 3, MsgDelegate: 3, MsgExecuteContract: 5 };
const DOLLAR = /usdt|usdc|dac17f958d2ee523a2206206994597c13d831ec7|a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48/i;

// `rates.inj` is kept up from the orders that go by
export function worth(tx, markets, rates = {}) {
  let usd = 0;
  const order = (raw, old) => {
    const f = fields(raw), market = markets[str(first(f, 1))], info = first(f, 2);
    if (!market || !info || !/\/\s*USD/.test(market[0])) return;
    const i = fields(info), price = Number(str(first(i, 3))) / 1e18 / (old ? 10 ** market[1] : 1), much = price * Number(str(first(i, 4))) / 1e18;
    if (!(much > 0) || !Number.isFinite(much)) return;
    usd += much;
    if (!old && /^INJ\//.test(market[0])) rates.inj = price;
  };
  const coin = (raw) => {
    const f = fields(raw), denom = str(first(f, 1)), n = Number(str(first(f, 2)));
    if (!(n > 0)) return;
    if (denom === 'inj') usd += (n / 1e18) * (rates.inj || 0); else if (DOLLAR.test(denom)) usd += n / 1e6;
  };
  const scan = (messages) => {
    for (const any of messages) {
      const m = fields(any), type = str(first(m, 1)), body = first(m, 2), name = type.slice(type.lastIndexOf('.') + 1);
      if (!(body instanceof Uint8Array)) continue;
      const f = fields(body), old = type.includes('.v1beta1.');
      if (name === 'MsgExec') scan(all(f, 2));
      else if (ONE.test(type)) order(first(f, 2), old);
      else if (BATCH.test(type)) all(f, 2).forEach((o) => order(o, old));
      else if (name === 'MsgBatchUpdateOrders') for (const n of [7, 8, 11, 12, 13]) all(f, n).forEach((o) => order(o, old));
      else if (name === 'MsgMultiSend') all(f, 1).forEach((i) => all(fields(i), 2).forEach(coin));
      else if (COINS[name]) all(f, COINS[name]).forEach((c) => { if (c instanceof Uint8Array) coin(c); });
    }
  };
  try { scan(all(fields(first(fields(tx), 1)), 1)); } catch { /* a kind of transaction nobody here can read: what was added up so far stands */ }
  return usd;
}

const bytes = (b64) => { const s = atob(b64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };

// Every block from the moment it is told the first height, none twice and none left out
export function createLedger(onBlock, get = (url) => fetch(url, { signal: AbortSignal.timeout?.(6000) }).then((r) => r.json())) {
  const rates = { inj: 5 }; let markets = null, next = 0, top = 0, busy = false, node = 0, run = 0;
  async function read() {
    if (busy) return; busy = true;
    const mine = run;
    for (let failed = 0; next && next <= top && mine === run && failed < 6;) {
      try {
        const txs = (await get(`${NODES[node]}/block?height=${next}`)).result.block.data.txs || [];
        if (mine !== run) break;
        const found = []; for (const tx of txs) { const usd = worth(bytes(tx), markets, rates); if (usd >= LEAST) found.push(usd); }
        onBlock(found, txs.length, next); next++; failed = 0;
      } catch { failed++; node = (node + 1) % NODES.length; await new Promise((r) => setTimeout(r, 250 * failed)); }
    }
    busy = false;
    if (mine !== run && next && next <= top) read();
  }
  return {
    setMarkets(m) { markets = m; },
    // From this block on. The ones that went by while nobody was playing are not owed to anyone
    start() { run++; next = top = 0; },
    height(h) { if (!markets || !(h > top)) return; top = h; if (!next) next = h; read(); },
  };
}
