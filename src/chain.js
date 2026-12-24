// Live Injective feed, read-only: every block, and every trading order in it.
// Orders arrive as raw transactions, so a tiny protobuf reader is enough.
const SOCKETS = ['wss://sentry.tm.injective.network/websocket', 'wss://injective-rpc.publicnode.com/websocket'];
const REST = ['https://sentry.lcd.injective.network', 'https://injective-rest.publicnode.com'];
const QUERIES = ["tm.event='NewBlockHeader'", "tm.event='Tx' AND message.action CONTAINS 'MsgCreate'"];
const ORDER = /\.(v1beta1|v2)\.MsgCreate(?:Spot|Derivative)(Limit|Market)Order$/;
const SILENCE = 9000; // no block for this long means the connection is gone

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// --- Protobuf ---------------------------------------------------------------
const text = new TextDecoder();
export function fields(b) {
  const out = [];
  let i = 0;
  const varint = () => {
    let v = 0, m = 1;
    for (;;) { const c = b[i++]; if (c === undefined) throw new Error('truncated'); v += (c & 127) * m; if (c < 128) return v; m *= 128; }
  };
  while (i < b.length) {
    const tag = varint(), no = Math.floor(tag / 8), wire = tag & 7;
    if (wire === 0) out.push([no, varint()]);
    else if (wire === 2) { const n = varint(); out.push([no, b.subarray(i, i + n)]); i += n; }
    else if (wire === 1) i += 8;
    else if (wire === 5) i += 4;
    else throw new Error('wire type ' + wire);
  }
  return out;
}
export const first = (f, no) => f.find((x) => x[0] === no)?.[1];
export const all = (f, no) => f.filter((x) => x[0] === no).map((x) => x[1]);
export const str = (x) => (x instanceof Uint8Array ? text.decode(x) : '');

// Orders inside a raw transaction, including ones wrapped in an authz MsgExec.
export function readOrders(tx, markets) {
  const found = [];
  const scan = (messages) => {
    for (const any of messages) {
      const m = fields(any), type = str(first(m, 1)), value = first(m, 2);
      if (!value) continue;
      if (type.endsWith('.MsgExec')) { scan(all(fields(value), 2)); continue; }
      const kind = type.match(ORDER);
      if (!kind) continue;
      const msg = fields(value), order = fields(first(msg, 2)), info = fields(first(order, 2));
      const market = markets[str(first(order, 1))];
      if (!market) continue;
      const [ticker, decimals] = market;
      if (!/\/\s*USD/.test(ticker)) continue; // only markets priced in dollars
      let usd = (Number(str(first(info, 3))) / 1e18) * (Number(str(first(info, 4))) / 1e18);
      if (kind[1] === 'v1beta1') usd /= 10 ** decimals;
      if (!(usd > 0)) continue;
      // order types alternate: odd numbers buy, even numbers sell
      found.push({ usd, ticker, side: first(order, 3) % 2 ? 'buy' : 'sell', sender: str(first(msg, 1)) });
    }
  };
  scan(all(fields(first(fields(tx), 1)), 1));
  return found;
}

export async function loadMarkets() {
  const saved = store.get('dead-chain:markets');
  const cached = saved?.map && Object.keys(saved.map).length ? saved.map : null;
  if (cached && Date.now() - saved.at < 864e5) return cached;
  for (const base of REST) {
    try {
      const map = {};
      for (const kind of ['spot', 'derivative']) {
        const r = await fetch(`${base}/injective/exchange/v2/${kind}/markets?status=Active`, {
          signal: AbortSignal.timeout?.(6000),
        });
        if (!r.ok) throw new Error(r.status);
        for (const entry of (await r.json()).markets) {
          const m = entry.market || entry;
          map[m.market_id] = [m.ticker, m.quote_decimals];
        }
      }
      if (!Object.keys(map).length) continue;
      store.set('dead-chain:markets', { at: Date.now(), map });
      return map;
    } catch (e) { console.warn('Market list unavailable from', base, e); }
  }
  return cached;
}

// --- Feed -------------------------------------------------------------------
export function connectChain({ onBlock, onOrder, onStatus }) {
  const history = store.get('dead-chain:orders');
  const last = Array.isArray(history) ? history.filter(o => o?.usd > 0 && Number.isFinite(o.usd) &&
    typeof o.ticker === 'string' && Number.isFinite(o.height)).slice(-60) : [];
  const feed = { live: false, height: 0, last };
  let told = null, markets = null, socket = null, which = 0, wait = 1000, heard = Date.now(), timer = 0;

  const getMarkets = async () => {
    markets = await loadMarkets();
    if (!markets) setTimeout(getMarkets, 13500 + Math.random() * 3000);
  };
  getMarkets();

  const status = (live) => { feed.live = live; if (told !== live) { told = live; onStatus?.(live); } };

  async function transaction(r) {
    if (r.result?.code || !markets) return;
    const raw = Uint8Array.from(atob(r.tx), (c) => c.charCodeAt(0));
    const orders = readOrders(raw, markets);
    if (!orders.length) return;
    // No crypto.subtle on plain http: the order still counts, it just has no link to show
    const digest = crypto.subtle ? new Uint8Array(await crypto.subtle.digest('SHA-256', raw)) : [];
    const hash = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    // One transaction, one enemy, and all of it: every order in it added up, under the name of its biggest
    const order = { ...orders.reduce((a, b) => (b.usd > a.usd ? b : a)), usd: orders.reduce((sum, o) => sum + o.usd, 0), parts: orders.length, hash, height: Number(r.height), at: Date.now() };
    feed.last.push(order);
    if (feed.last.length > 60) feed.last.splice(0, feed.last.length - 60);
    onOrder?.(order);
  }

  function open() {
    clearTimeout(timer);
    heard = Date.now();
    let ws;
    try { ws = socket = new WebSocket(SOCKETS[which % SOCKETS.length]); }
    catch { retry(); return; } // Browser policy or a blocked network.
    ws.onopen = () => {
      if (ws !== socket) return;
      try { QUERIES.forEach((query, id) => ws.send(JSON.stringify({ jsonrpc: '2.0', id, method: 'subscribe', params: { query } }))); }
      catch { retry(); }
    };
    ws.onmessage = (e) => {
      if (ws !== socket) return;
      try {
        const message = JSON.parse(e.data);
        if (message.error) { retry(); return; }
        const value = message.result?.data?.value;
        if (value?.header) {
          heard = Date.now(); wait = 1000;
          feed.height = Number(value.header.height);
          // A working block stream alone cannot drive a chase. Keep the
          // fallback active until transactions can actually be decoded.
          status(!!markets);
          onBlock?.(feed.height);
        } else if (value?.TxResult) transaction(value.TxResult).catch((err) => console.warn('Unreadable transaction', err));
      } catch (err) { console.warn('Unreadable message', err); }
    };
    ws.onclose = () => { if (ws === socket) retry(); };
  }
  function retry() {
    const dead = socket;
    socket = null;
    dead?.close();
    status(false);
    which++;
    clearTimeout(timer);
    timer = setTimeout(open, wait * (.8 + Math.random() * .4));
    wait = Math.min(wait * 1.7, 15000);
  }
  setInterval(() => { if (socket && Date.now() - heard > SILENCE) retry(); }, 2000);
  addEventListener('pagehide', () => store.set('dead-chain:orders', feed.last));
  // Always publish the feed handle before a synchronous socket failure can
  // call the game's status handler.
  queueMicrotask(open);
  return feed;
}

export const explorerLink = (hash) => `https://injscan.com/transaction/${hash}/`;
