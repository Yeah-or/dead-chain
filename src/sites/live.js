// The screens every place shares: a running tape of prices, and a board with
// the block the chain has got to. The tape never changes and the board only now
// and then, so neither holds up the picture.
import * as THREE from 'three';
import { signal, SLIM, fit } from './kit.js';
import { injective } from './logos.js';
import { PRICES, tape as paintTape } from './prices.js';

export function createLive() {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [tc, t] = canvas(4096, 64), [hc, b] = canvas(768, 480);
  const texture = (c) => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  paintTape(t, 4096, 64);
  const tape = texture(tc), board = texture(hc);
  tape.wrapS = THREE.RepeatWrapping;
  let block = 0, stale = false, wait = 0;
  function head() {
    b.fillStyle = '#4d3dff'; b.fillRect(0, 0, 768, 92); injective(b, 54, 46, 62);
    fit(b, 'Injective', 98, 64, 300, 56, `700 %px ${SLIM}`, '#fff'); fit(b, block ? `Block ${block.toLocaleString('en-US')}` : 'Never sleeps', 746, 62, 360, 46, `500 %px ${SLIM}`, '#e2deff', 'right');
  }
  b.fillStyle = '#060a1c'; b.fillRect(0, 0, 768, 480); head();
  PRICES.filter((p) => ['INJ', 'QUNT', 'PIP', 'NINJA', 'NONJA', 'KIRA'].includes(p.name)).forEach((p, k) => { const y = 150 + k * 61; b.fillStyle = k % 2 ? '#0a1028' : '#0d1432'; b.fillRect(0, y - 45, 768, 58); fit(b, p.name, 24, y, 260, 48, `700 %px ${SLIM}`, '#ffb938'); fit(b, p.price, 470, y, 220, 48, `700 %px ${SLIM}`, '#fff', 'right'); fit(b, `▲ ${p.up}`, 744, y, 240, 44, `700 %px ${SLIM}`, '#2fe596', 'right'); });
  return {
    tape: signal(tape, { scroll: 0.0125 }), board: signal(board),
    order() {},
    block(n) { block = n; stale = true; },
    // Only worth doing with somebody there to look
    update(dt, seen) { wait -= dt; if (seen && stale && wait <= 0) { wait = 2.5; stale = false; head(); board.needsUpdate = true; } },
  };
}
