// Screens that show what the chain is really doing: a running tape with the
// latest orders, and a board with the block and the last few of them.
import * as THREE from 'three';
import { signal, SLIM, fit } from './kit.js';
import { injective } from './logos.js';

const money = (v) => (v < 10 ? '$' + v.toFixed(2) : '$' + Math.round(v).toLocaleString('en-US'));
export function createLive() {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [tc, t] = canvas(2048, 64), [bc, b] = canvas(512, 320);
  const texture = (c) => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  const tape = texture(tc), board = texture(bc);
  tape.wrapS = THREE.RepeatWrapping;
  let orders = [], block = 0, stale = true, wait = 0;
  function paint() {
    t.fillStyle = '#050608'; t.fillRect(0, 0, 2048, 64);
    const list = orders.length ? orders : [null];
    let x = 14, i = 0;
    while (x < 2000) {
      const o = list[i++ % list.length], name = o ? o.ticker.replace(/\s/g, '') : 'INJECTIVE', tail = o ? `${o.side === 'buy' ? '▲' : '▼'} ${money(o.usd)}` : 'NEVER SLEEPS';
      t.font = `700 46px ${SLIM}`; t.textAlign = 'left';
      const a = t.measureText(name).width, c = t.measureText(tail).width;
      if (x + a + c + 40 > 2044) break;
      t.fillStyle = '#ffb02e'; t.fillText(name, x, 48); t.fillStyle = !o ? '#a79fff' : o.side === 'buy' ? '#2ee08f' : '#ff4b55'; t.fillText(tail, x + a + 12, 48);
      x += a + c + 56;
    }
    b.fillStyle = '#060a1c'; b.fillRect(0, 0, 512, 320);
    b.fillStyle = '#4d3dff'; b.fillRect(0, 0, 512, 62); injective(b, 36, 31, 40);
    fit(b, 'Injective', 66, 43, 200, 38, `700 %px ${SLIM}`, '#fff'); fit(b, block ? `Block ${block.toLocaleString('en-US')}` : 'Listening', 498, 43, 250, 32, `500 %px ${SLIM}`, '#dcd8ff', 'right');
    for (let k = 0; k < 6; k++) { const o = orders[k]; if (!o) break; const y = 100 + k * 40; b.fillStyle = k % 2 ? '#0a1028' : '#0d1432'; b.fillRect(0, y - 29, 512, 38); fit(b, o.ticker, 14, y, 190, 30, `500 %px ${SLIM}`, '#e6edf5'); fit(b, o.side.toUpperCase(), 270, y, 80, 30, `700 %px ${SLIM}`, o.side === 'buy' ? '#2ee08f' : '#ff4b55', 'center'); fit(b, money(o.usd), 498, y, 170, 30, `700 %px ${SLIM}`, '#fff', 'right'); }
    tape.needsUpdate = board.needsUpdate = true; stale = false;
  }
  paint();
  return {
    tape: signal(tape, { scroll: 0.03 }), board: signal(board),
    order(o) { orders = [o, ...orders].slice(0, 12); stale = true; },
    block(n) { block = n; stale = true; },
    // Only worth doing with somebody there to look
    update(dt, seen) { wait -= dt; if (seen && stale && wait <= 0) { wait = 0.8; paint(); } },
  };
}
