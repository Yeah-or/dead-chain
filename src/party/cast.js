// Who is in the crowd. The people of the big planet cut out of boxes, eight of
// them, as you would know them across a field: Benny by his hair, XIII by his
// ears, Kira because she is blue. Two metres high, looking along z.
import * as THREE from 'three';

// Limbs: 0 body, 1 and 2 legs, 3 head, 4 and 5 arms, 6 tail, 7 flame. And how a side is coloured: 0 as painted, 1 the colour of the money, 2 lit from inside
const BODY = 0, LEFT = 1, RIGHT = 2, HEAD = 3, ARM = 4, HAND = 5, TAIL = 6, FLAME = 7;
const LOOKS = [
  { skin: '#5fbb95', legs: '#1f4a3a', body: '#28604a', arms: '#28604a', hands: '#5fbb95', eye: '#ffffff' }, // Benny
  { skin: '#b79c84', legs: '#17171d', body: '#1d1d25', arms: '#4a4a55', hands: '#b79c84', eye: '#f1f3ea' }, // Nonja
  { skin: '#6b6b73', legs: '#1a7fd6', body: '#1a7fd6', arms: '#28282a', hands: '#ecebe2', eye: '#f3f4ee' }, // XIII
  { skin: '#e2863a', legs: '#23242d', body: '#23242d', arms: '#e2863a', hands: '#efdfbf', eye: '#ffffff' }, // Ninja, the dog
  { skin: '#2ba0f0', legs: '#2ba0f0', body: '#1f8ee0', arms: '#2ba0f0', hands: '#f1f1e6', eye: '#ffffff' }, // Kira
  { skin: '#26262f', legs: '#26262f', body: '#4a3a6e', arms: '#26262f', hands: '#cfc8a8', eye: '#6dff5a' }, // Ninja Cat
  { skin: '#a9b8a0', legs: '#2a2d3a', body: '#3a3f55', arms: '#3a3f55', hands: '#a9b8a0', eye: '#0a0a0c' }, // one of the Anons
  { skin: '#8c8f98', legs: '#7a1420', body: '#c02334', arms: '#7a1420', hands: '#d99e78', eye: '#ffd21f' }, // a Premier Ninja
];

export function dress(kind, near) {
  const pos = [], nor = [], look = [], paint = [], idx = [], c = new THREE.Color(), L = LOOKS[kind];
  const box = (x0, x1, y0, y1, z0, z1, part, color, skip = '', how = 0) => {
    c.set(color);
    const f = [['r', [1, 0, 0], [x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1]], ['l', [-1, 0, 0], [x0, y0, z1, x0, y1, z1, x0, y1, z0, x0, y0, z0]], ['t', [0, 1, 0], [x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0]],
      ['u', [0, -1, 0], [x0, y0, z1, x0, y0, z0, x1, y0, z0, x1, y0, z1]], ['f', [0, 0, 1], [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]], ['b', [0, 0, -1], [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0]]];
    for (const [k, n, q] of f) { if (skip.includes(k)) continue; const o = pos.length / 3; pos.push(...q); for (let i = 0; i < 4; i++) { nor.push(...n); look.push(part, how); paint.push(c.r, c.g, c.b); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  };
  const both = (x0, x1, ...rest) => { box(x0, x1, ...rest); box(-x1, -x0, ...rest); };
  // A blade in the right hand, long enough to be seen from a way off
  const sword = (blade = '#e8f1ff') => { box(-0.43, -0.35, 1.24, 1.32, 0.8, 2.05, HAND, blade, near ? '' : 'bu', 2); if (near) box(-0.55, -0.23, 1.2, 1.36, 0.86, 0.93, HAND, '#d9a93a'); };
  const s = near ? 'u' : 'ut', fat = kind === 2 ? 0.12 : kind === 0 ? 0.05 : 0;

  // What they all have
  box(-0.27, -0.03, 0, 0.82, -0.12, 0.12, LEFT, L.legs, s); box(0.03, 0.27, 0, 0.82, -0.12, 0.12, RIGHT, L.legs, s);
  box(-0.34 - fat, 0.34 + fat, 0.78, 1.42, -0.17 - fat, 0.17 + fat, BODY, L.body, s);
  box(-0.27, 0.27, 1.43, 1.97, -0.25, 0.27, HEAD, L.skin, 'u');
  box(-0.47 - fat, -0.31 - fat, 1.2, 1.36, -0.05, 0.72, HAND, near ? L.arms : L.hands, near ? 'b' : 'bu'); box(0.31 + fat, 0.47 + fat, 1.2, 1.36, -0.05, 0.72, ARM, near ? L.arms : L.hands, near ? 'b' : 'bu');
  box(-0.36 - fat, 0.36 + fat, 0.84, 0.97, -0.19 - fat, 0.19 + fat, BODY, '#ffffff', 'ut', 1); // the sash says what he is worth
  if (near) {
    box(-0.5 - fat, -0.28 - fat, 1.18, 1.38, 0.66, 0.88, HAND, L.hands, 'b'); box(0.28 + fat, 0.5 + fat, 1.18, 1.38, 0.66, 0.88, ARM, L.hands, 'b');
    box(-0.29, -0.03, 0, 0.12, -0.13, 0.22, LEFT, '#20202a', 'u'); box(0.03, 0.29, 0, 0.12, -0.13, 0.22, RIGHT, '#20202a', 'u');
  }
  const eyes = (y, w = 0.12, h = 0.12, x = 0.12, z = 0.28) => { both(x - w / 2, x + w / 2, y, y + h, z - 0.04, z + 0.01, HEAD, L.eye, 'b', 2); if (near && kind !== 5 && kind !== 6) both(x - 0.03, x + 0.03, y + h / 2 - 0.035, y + h / 2 + 0.035, z, z + 0.025, HEAD, '#0a0a12', 'b', 2); };
  const mouth = (color, y = 1.52, w = 0.13, h = 0.06) => near && box(-w, w, y, y + h, 0.25, 0.29, HEAD, color, 'b');
  const ears = (color, inner, tall = 0.24) => { both(0.1, 0.27, 1.95, 1.95 + tall, -0.06, 0.06, HEAD, color, 'u'); if (near) both(0.14, 0.23, 1.97, 1.9 + tall, 0.05, 0.075, HEAD, inner, 'ub'); };

  if (kind === 0) { // all that hair, the brows, pink lips and a tie
    box(-0.36, 0.36, 1.86, 2.16, -0.34, 0.3, HEAD, '#4a4945', 'u'); box(-0.38, 0.38, 1.42, 1.9, -0.38, -0.08, HEAD, '#3b3a37', 'u');
    if (near) { both(0.1, 0.3, 2.12, 2.24, -0.2, 0.18, HEAD, '#5d5c57', 'u'); eyes(1.68, 0.14, 0.11); both(0.04, 0.22, 1.8, 1.85, 0.26, 0.31, HEAD, '#2a2a2e'); mouth('#ee7f88', 1.5, 0.12, 0.09); box(-0.12, 0.12, 1.02, 1.42, 0.2, 0.235, BODY, '#eef2e4', 'b'); box(-0.04, 0.04, 1.0, 1.38, 0.23, 0.25, BODY, '#cf2a20', 'b'); }
  } else if (kind === 1) { // the long hood, the white band, a slit for the eyes
    box(-0.3, 0.3, 1.4, 2.08, -0.34, 0.2, HEAD, '#17171d', 'u'); box(-0.29, 0.29, 1.4, 1.62, 0.1, 0.4, HEAD, '#1d1d25', 'b'); box(-0.31, 0.31, 1.84, 1.95, -0.3, 0.3, HEAD, '#eceae0', 'tu');
    if (near) { eyes(1.68, 0.15, 0.08); both(-0.3, -0.2, 1.7, 1.86, -0.8, -0.3, HEAD, '#eceae0'); both(0.3, 0.49, 1.19, 1.37, 0.3, 0.42, HAND, '#8d8f9a', 'b'); }
    sword();
  } else if (kind === 2) { // two long ears, a grin sewn on, and the flame between
    both(0.08, 0.22, 1.95, 2.62, -0.07, 0.07, HEAD, '#5d5d65', 'u'); box(-0.08, 0.08, 1.95, 2.42, -0.06, 0.06, FLAME, '#4fe3ff', 'u', 2);
    if (near) { both(0.11, 0.19, 2.02, 2.54, 0.06, 0.08, HEAD, '#8c8b96', 'ub'); box(-0.05, 0.05, 2.0, 2.28, 0.05, 0.08, FLAME, '#ffffff', 'ub', 2); eyes(1.72, 0.15, 0.13); box(-0.22, 0.22, 1.5, 1.61, 0.26, 0.29, HEAD, '#0a0a0e', 'b'); for (let i = -3; i <= 3; i++) box(i * 0.06 - 0.02, i * 0.06 + 0.02, 1.5, 1.61, 0.285, 0.3, HEAD, '#f0ead0', 'b'); box(-0.29, 0.29, 1.36, 1.46, -0.27, 0.29, BODY, '#2b2933'); }
  } else if (kind === 3) { // a dog in his black gi, steel on a blue band, tail over his back
    ears('#d97a26', '#3a2a22', 0.26); box(-0.15, 0.15, 1.46, 1.66, 0.25, 0.5, HEAD, '#efdfbf', 'b'); box(-0.29, 0.29, 1.82, 1.94, -0.27, 0.29, HEAD, '#34609f', 'tu'); box(-0.08, 0.08, 0.95, 1.4, -0.42, -0.24, TAIL, '#d97a26'); 
    if (near) { eyes(1.68); box(-0.13, 0.13, 1.82, 1.95, 0.28, 0.31, HEAD, '#a9d8ea', 'b', 2); box(-0.06, 0.06, 1.59, 1.67, 0.49, 0.53, HEAD, '#0b0b10', 'b'); box(-0.05, 0.05, 1.38, 1.47, 0.4, 0.52, HEAD, '#c25a66'); box(-0.07, 0.07, 1.36, 1.5, -0.4, -0.12, TAIL, '#efdfbf'); box(-0.07, 0.07, 0.99, 1.42, 0.165, 0.185, BODY, '#e6e6de', 'b'); }
  } else if (kind === 4) { // round eyes, white muzzle, red collar
    box(-0.34, 0.34, 1.46, 2.04, -0.3, 0.29, HEAD, '#2ba0f0', 'u'); ears('#1f8ee0', '#c2566c', 0.3); box(-0.36, 0.36, 1.38, 1.47, -0.22, 0.24, BODY, '#c2182b', 'tu'); box(-0.06, 0.06, 0.9, 1.7, -0.36, -0.24, TAIL, '#1f8ee0');
    both(0.05, 0.27, 1.68, 1.92, 0.27, 0.31, HEAD, '#ffffff', 'b', 2);
    if (near) { both(0.1, 0.22, 1.71, 1.86, 0.31, 0.33, HEAD, '#060a14', 'b', 2); box(-0.17, 0.17, 1.48, 1.64, 0.27, 0.36, HEAD, '#f1f1e6', 'b'); box(-0.04, 0.04, 1.6, 1.66, 0.35, 0.38, HEAD, '#ee8f96', 'b'); box(-0.07, 0.07, 1.3, 1.42, 0.22, 0.29, BODY, '#f0c420'); box(-0.24, 0.24, 0.98, 1.36, 0.165, 0.185, BODY, '#f1f1e6', 'b'); }
  } else if (kind === 5) { // black cat, green fire for eyes, a purple band with its ends flying
    ears('#1a1a21', '#8d6a76', 0.28); box(-0.29, 0.29, 1.84, 1.95, -0.27, 0.29, HEAD, '#8a3df0', 'tu'); box(-0.06, 0.06, 0.88, 1.6, -0.4, -0.27, TAIL, '#1a1a21'); both(0.05, 0.22, 1.67, 1.77, 0.26, 0.29, HEAD, '#6dff5a', 'b', 2);
    if (near) { both(0.1, 0.13, 1.67, 1.77, 0.29, 0.305, HEAD, '#0a1408', 'b', 2); box(-0.12, 0.12, 1.48, 1.6, 0.26, 0.33, HEAD, '#3c3b46', 'b'); box(-0.03, 0.03, 1.57, 1.62, 0.33, 0.35, HEAD, '#9a6f7c', 'b'); both(-0.24, -0.14, 1.74, 1.9, -0.75, -0.26, HEAD, '#8a3df0'); both(0.12, 0.3, 1.5, 1.52, 0.29, 0.31, HEAD, '#e9e7dc'); }
    sword('#c9ffd0');
  } else if (kind === 6) { // hat, dark glasses, white shirt, and somewhere to be
    box(-0.4, 0.4, 1.9, 1.97, -0.38, 0.42, HEAD, '#23242e'); box(-0.28, 0.28, 1.96, 2.2, -0.26, 0.26, HEAD, '#2c2e3b', 'u'); box(-0.28, 0.28, 1.68, 1.81, 0.24, 0.31, HEAD, '#08080c', 'b');
    if (near) { box(-0.29, 0.29, 1.97, 2.03, -0.27, 0.27, HEAD, '#8f6a08', 'tu'); both(0.05, 0.12, 1.75, 1.79, 0.31, 0.32, HEAD, '#cfcaff', 'b', 2); mouth('#5e080d', 1.53, 0.1, 0.04); box(-0.12, 0.12, 1.02, 1.42, 0.165, 0.185, BODY, '#f3f1ea', 'b'); box(-0.045, 0.045, 1.0, 1.36, 0.18, 0.2, BODY, '#5b4dff', 'b'); box(-0.44, -0.36, 0.98, 1.24, 0.5, 0.95, HAND, '#6e4a2c'); }
  } else { // pixels: a crown, and what burns over it
    box(-0.31, 0.31, 1.62, 1.8, -0.29, 0.3, HEAD, '#191a22', 'tu'); both(0.05, 0.21, 1.67, 1.75, 0.29, 0.315, HEAD, '#ffd21f', 'b', 2);
    box(-0.3, 0.3, 1.94, 2.04, -0.28, 0.3, HEAD, '#ffc72e'); for (const x of [-0.24, 0, 0.24]) box(x - 0.06, x + 0.06, 2.04, 2.18, -0.06, 0.28, HEAD, '#ffc72e', 'u');
    if (near) { for (const [x, h] of [[-0.14, 2.38], [0.02, 2.56], [0.16, 2.34]]) box(x - 0.06, x + 0.06, 2.0, h, -0.2, -0.08, FLAME, '#ff7d2e', 'u', 2); mouth('#4a1520', 1.5, 0.1, 0.06); box(-0.34, -0.2, 1.0, 1.42, 0.165, 0.19, BODY, '#ffc72e', 'b'); }
    sword('#ffb7a0');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('look', new THREE.Float32BufferAttribute(look, 2)); g.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 3)); g.setIndex(idx);
  return g;
}
