// What things cost in a better world. Nothing here ever goes down.
import { SLIM, fit } from './kit.js';

export const PRICES = [
  ['INJ', '$217.00', 4507], ['BTC', '$250,000', 212], ['QUNT', '$4.20', 690], ['ETH', '$12,400', 318], ['PIP', '$1.00', 9999], ['SOL', '$1,080', 540],
  ['NINJA', '$0.69', 1337], ['GOLD', '$6,900', 64], ['NONJA', '$0.42', 2100], ['TAO', '$3,300', 777], ['KIRA', '$7.77', 888], ['SILVER', '$144', 121],
  ['XIII', '$13.13', 1313], ['PLATINUM', '$4,200', 96], ['HDRO', '$2.50', 1210], ['COPPER', '$11.80', 58], ['TALIS', '$1.11', 1111], ['PALLADIUM', '$3,600', 82],
  ['CHOICE', '$5.00', 505], ['URANIUM', '$235', 92], ['HELIX', '$8.80', 880], ['LITHIUM', '$77', 133], ['HOPE', '$99.99', 100], ['SLEEP', 'SOON', 0],
].map(([name, price, up]) => ({ name, price, up: up ? `+${up.toLocaleString('en-US')}%` : 'HODL' }));

const GOLD = '#ffb938', GREEN = '#2fe596';
// The running tape: painted once, 64 times as long as it is high, and moved by
// the graphics card alone
export function tape(x, w, h) {
  x.fillStyle = '#050608'; x.fillRect(0, 0, w, h); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `700 ${h * 0.72}px ${SLIM}`;
  const y = h * 0.75, arrow = h * 0.4, list = [], gap = (t) => x.measureText(t).width;
  let full = 0; for (const p of PRICES) { const l = gap(p.name) + gap(p.price) + gap(p.up) + arrow + h * 0.62; if (full + l > w - PRICES.length * 8) break; list.push([p, l]); full += l; }
  const rest = (w - full) / list.length; let at = rest / 2; // so that the end meets the beginning
  for (const [p, l] of list) {
    let X = at; x.fillStyle = GOLD; x.fillText(p.name, X, y); X += gap(p.name) + h * 0.2;
    x.fillStyle = '#f2f6fb'; x.fillText(p.price, X, y); X += gap(p.price) + h * 0.24;
    x.fillStyle = GREEN; x.beginPath(); x.moveTo(X, y - h * 0.06); x.lineTo(X + arrow * 0.8, y - h * 0.06); x.lineTo(X + arrow * 0.4, y - h * 0.46); x.fill(); X += arrow * 0.8 + h * 0.12;
    x.fillText(p.up, X, y); at += l + rest;
  }
}
// A wall of prices: name, price, how much it is up
export function wallOf(x, w, h, from = 0, rows = 8, cols = 2) {
  x.fillStyle = '#06080d'; x.fillRect(0, 0, w, h);
  const W = w / cols, H = h / rows;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const p = PRICES[(from + c * rows + r) % PRICES.length], X = c * W, Y = r * H, base = Y + H * 0.76, s = H * 0.78;
    x.fillStyle = r % 2 ? '#0a0e17' : '#0d121d'; x.fillRect(X + 2, Y + 1, W - 4, H - 2);
    x.fillStyle = `rgb(8,${104 + ((r * 37 + c * 61 + from * 13) % 5) * 13},62)`; x.fillRect(X + W * 0.67, Y + 3, W * 0.31, H - 6);
    fit(x, p.name, X + W * 0.03, base, W * 0.29, s, `700 %px ${SLIM}`, GOLD); fit(x, p.price, X + W * 0.64, base, W * 0.3, s, `500 %px ${SLIM}`, '#f2f6fb', 'right'); fit(x, p.up, X + W * 0.825, base, W * 0.28, s, `700 %px ${SLIM}`, '#eafff4', 'center');
  }
}
