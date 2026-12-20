// A sheltered passage through the wood. Every pot has a permanent place,
// including plants earned or bought from the game-over screen.
import * as THREE from 'three';
import { Build, GOTHIC, SLIM, pipe } from './kit.js';
import { area } from '../places.js';
import { R } from '../sphere.js';
import { GREENHOUSE, PLANTS, collection } from '../garden.js';
export { GREENHOUSE };

const PI = Math.PI, TAU = 2 * PI;
const brass = '#eab675', frame = '#21635d', rim = '#97f8c8', amber = '#ffe2a4';

// A folded, curved blade with a central vein. Used for ivy, petals and
// leaves, with a gradient from the stem to the tip.
function blade(b, x, y, z, angle, length, width, rise, curl, root, tip, tilt = 0) {
  const pos = [], color = [], c = new THREE.Color(), a = new THREE.Color(root), d = new THREE.Color(tip);
  const sin = Math.sin(angle), cos = Math.cos(angle);
  function point(i, side) {
    const t = i / 5, taper = Math.sin(PI * t) ** .8;
    const w = width * taper, across = w * side, along = length * t;
    pos.push(x + cos * along - sin * across, y + rise * t + curl * taper +
      w * (.28 * (1 - Math.abs(side)) + side * tilt), z + sin * along + cos * across);
    c.lerpColors(a, d, t).multiplyScalar(side ? 1 : 1.48).toArray(color, color.length);
  }
  for (let i = 0; i < 5; i++) for (const s of [-1, 0]) {
    if (i) { point(i, s); point(i, s + 1); point(i + 1, s); }
    if (i < 4) { point(i + 1, s); point(i, s + 1); point(i + 1, s + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  (b.parts.leaf ||= []).push(g);
}

function specimen(b, p, x, y, z) {
  const { id, color, light } = p;
  const bud = (u, v, w, sx, sy, sz, shade, twist = 0) =>
    b.at('leaf', new THREE.SphereGeometry(1, 10, 7), shade, { x: x + u, y: y + v, z: z + w, s: [sx, sy, sz], rz: twist }, 1.35);
  const stem = (points, r = .035) =>
    b.at('leaf', pipe(points, r, 9, 5), '#59ad62', { x, y, z });
  const ring = (count, h, radius, width, rise, curl, base, tip, offset = 0) => {
    for (let i = 0; i < count; i++) blade(b, x, y + h, z, i * TAU / count + offset, radius,
      width, rise + .035 * Math.sin(4 * i), curl, base, tip, .25 * Math.sin(i));
  };
  ring(8, .04, .43, .105, .15, .14, '#146945', '#8ade7c');
  if (id === 'piplet') {
    bud(0, .50, 0, .35, .45, .35, color);
    stem([[0, .86, 0], [0, 1, 0], [0, 1.06, 0]], .055);
    for (const side of [-1, 1]) {
      blade(b, x, y + 1.03, z, side > 0 ? -.5 : PI - .5, .50, .195, .36, .07, '#489d46', '#b7ff62', .65);
      // The little face looks into the aisle.
      const a = side * .42, dx = -Math.sign(x) * Math.cos(a);
      bud(dx * .34, .54, .34 * Math.sin(a), .038, .056, .048, '#172733');
      bud(dx * .37, .56, .34 * Math.sin(a) - .012, .012, .016, .012, '#fff');
      bud(dx * .309, .477, .46 * Math.sin(a), .022, .022, .044, '#ffa69c');
    }
    b.at('leaf', pipe([[0, .45, -.052], [0, .415, 0], [0, .45, .052]], .009, 6, 4), '#25482f', { x: x - Math.sign(x) * .345, y, z });
    return;
  }
  if (id === 'fern') {
    for (let f = 0; f < 7; f++) {
      const a = f * 2.4, c = Math.cos(a), s = Math.sin(a), h = 1.6 - .13 * f, radius = .12 + .085 * f;
      const at = t => [c * radius * t, h * Math.sin(t * 1.74), s * radius * t];
      stem([at(0), at(.33), at(.66), at(1)], .017);
      for (let i = 2; i <= 9; i++) {
        const [u, v, w] = at(i / 10);
        for (const sign of [-1, 1]) blade(b, x + u, y + v, z + w, a + sign * 1.24, .23 - .012 * i,
          .051, .13, .026, color, light, sign * .4);
      }
    }
    return;
  }
  stem([[0, 0, 0], [.07, .45, .03], [-.03, .84, .04], [0, 1.18, 0]]);
  for (let i = 0; i < 5; i++) blade(b, x, y + .27 + i * .125, z, i * 2.4, .45 - .025 * i, .116,
    .14, .11, '#0f6744', '#9bf79a', .48);
  if (id === 'bells') {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, u = .41 * Math.sin(a), w = .41 * Math.cos(a), h = 1.02 + i * .11;
      stem([[0, .75 + i * .09, 0], [u * .68, h + .13, w * .68], [u, h, w]], .019);
      const bell = new THREE.LatheGeometry([[.18, -.28], [.12, -.21], [.115, -.06], [.08, 0], [.02, .02]]
        .map(([x, y]) => new THREE.Vector2(x, y)), 12);
      b.at('leaf', bell, color, { x: x + u, y: y + h, z: z + w }, 1.5);
      b.at('leaf', new THREE.TorusGeometry(.18, .014, 4, 12), light, { x: x + u, y: y + h - .28, z: z + w, rx: PI / 2 }, 2);
      bud(u, h - .315, w, .044, .077, .044, amber);
    }
  } else if (id === 'sun') {
    // A tilted corolla turns toward the central path.
    const face = -Math.sign(x);
    for (let i = 0; i < 21; i++) {
      const a = TAU * i / 21, s = Math.sin(a), c = Math.cos(a), h = 1.17 + .32 * s;
      const petal = new THREE.SphereGeometry(1, 7, 5).scale(.048, .235, .084)
        .rotateX(PI / 2 - a).rotateZ(face * .39);
      b.at('leaf', petal, i % 2 ? light : color, { x: x - face * .12 * s, y: y + h, z: z + .33 * c }, 1.6);
    }
    bud(0, 1.17, 0, .118, .218, .218, '#793e24', face * .39);
    for (let i = 0; i < 21; i++) {
      const t = .183 * Math.sqrt(i / 21), a = i * 2.4;
      bud(face * (.116 - .35 * t * Math.sin(a) - t * t * 1.4), 1.21 + t * Math.sin(a), t * Math.cos(a), .022, .022, .022, '#ed9644');
    }
  } else if (id === 'rose') {
    for (let k = 0; k < 4; k++) ring(7 - k, 1.06 + .045 * k, .49 - .119 * k, .196 - .031 * k,
      .19 + .055 * k, -.055, '#991038', k < 2 ? light : color, .7 * k);
    bud(0, 1.32, 0, .079, .155, .073, color);
  } else {
    ring(6, 1.08, .56, .15, .18, .17, color, light);
    ring(6, 1.09, .36, .135, .44, -.06, '#6b8ef6', light, PI / 6);
    for (let i = 0; i < 7; i++) {
      const u = .135 * Math.cos(i), w = .135 * Math.sin(i), h = 1.42 + .08 * Math.sin(i * 3.4);
      stem([[0, 1.11, 0], [u * .5, 1.28, w * .5], [u, h, w]], .011);
      bud(u, h, w, .03, .052, .03, '#ffe783');
    }
  }
}

export function greenhouse(scene, live, api, book = collection) {
  const b = new Build(GREENHOUSE, api, { turn: .45, sheet: [768, 306] });
  const beam = (x, y, z, w, h, d, color = frame, rz = 0, mat = 'iron') =>
    b.box(x, z, w, d, h, { y, mat, color, soft: 0, solid: false, rz });
  const orb = (x, y, z, r, color = amber) => b.at('glow', new THREE.SphereGeometry(r, 8, 5), color, { x, y, z }, 2.2);
  const pane = (x, y, z, width, height, ry, rx = 0) =>
    b.at('glass', new THREE.PlaneGeometry(width, height, 3, 2), '#aaf5e9', { x, y, z, ry, rx });
  b.pave(0, 0, 7.8, 8.2, { mat: 'floor', color: ['#334748', '#325353', '#315358'], tile: .9, miss: 0, ragged: 0, gap: .014 });
  b.pave(0, 0, 2.6, 13, { mat: 'floor', color: ['#807961', '#b0986d'], tile: .63, miss: 0, ragged: 0, lift: .067 });
  // The aisle remains a usable escape route with two open ends.
  b.site.wards.push(area(0, 0, 7.4, 8));
  const pitch = Math.atan2(1.65, 3.8), slope = Math.hypot(3.8, 1.65);
  for (const k of [-1, 1]) {
    // Gables, side walls and the roof ridge run along z.
    b.site.solid(k * 3.8, 0, .14, 8.12, 3.58);
    b.site.solid(k * 1.9, 0, 8.1, 3.8, 4.39, { y0: 3.48, ry: k * PI / 2, slope: -1.65 / 3.8 });
    beam(k * 3.8, 0, 0, .23, .58, 8.1);
    beam(k * 3.8, .565, 0, .26, .06, 8.1, brass);
    beam(k * 3.8, 1.95, 0, .11, .06, 8.1);
    beam(k * 3.8, 3.4, 0, .21, .18, 8.35);
    beam(k * 1.9, 4.29, 0, .11, .11, 8.28, brass);
    pane(k * 3.8, 2.01, 0, 8, 2.8, k * PI / 2);
    pane(k * 1.9, 4.32, 0, 8, slope, k * PI / 2, -PI / 2 + pitch);
    for (let j = -2; j <= 2; j++) {
      beam(k * 3.8, 0, j * 2, .15, 3.55, .15);
      beam(k * 1.9, 4.24, j * 2, slope + .36, .15, .14, frame, -k * pitch);
      beam(k * 3.8, 3.27, j * 2, .23, .12, .19, brass);
    }
    for (const end of [-4, 4]) {
      beam(k * 1.4, 0, end, .19, 4.53, .17, brass);
      beam(k * 2.6, 0, end, 2.4, .58, .17);
      beam(k * 2.6, 2.02, end, 2.4, .065, .12);
      pane(k * 2.6, 2.03, end, 2.4, 2.9, 0);
      b.site.solid(k * 2.6, end, 2.55, .14, 3.5);
      beam(k * 1.11, 3, end, .92, .10, .13, brass, k * PI / 4);
      orb(k * 1.4, 2.6, end, .103, rim);
    }
    beam(k * 1.28, .082, 0, .05, .023, 8, rim, 0, 'glow');
    // Slatted benches hold the six collectible plants.
    b.box(k * 2.56, 0, 1.48, 6.93, .72, { color: '#5f3a25', mat: 'wood', soft: 0 });
    for (let j = -3; j <= 3; j++) beam(k * 2.56, .15, j, 1.53, .47, .065, brass);
    beam(k * 2.56, .72, 0, 1.62, .11, 7, '#ce905a', 0, 'wood');
    // Trailing ivy runs under the gutter. It stays green before any purchase.
    for (let i = 0; i < 42; i++) {
      const t = i * .19;
      blade(b, k * 3.68, 3.42, t - 3.9, (k > 0 ? PI : 0) + Math.sin(i), .24, .13,
        -.22 - .6 * Math.sin(t * 1.4) ** 6, .065, '#0b673f', i % 4 ? '#56b864' : '#abe87d', .42);
      if (!(i % 6)) orb(k * 3.46, 3.11, t - 3.9, .07, amber);
    }
  }
  beam(0, 5.06, 0, .22, .21, 8.45, brass);
  b.art('house', 380, 80, (ctx, w, h) => {
    ctx.fillStyle = '#123734'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffd695'; ctx.lineWidth = 3; ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f8ffce'; ctx.font = '700 40px ' + GOTHIC;
    ctx.fillText('Pip’s Greenhouse', w / 2, 42, w - 20);
    ctx.font = '700 18px ' + SLIM; ctx.fillStyle = rim;
    ctx.fillText('S P R O U T    G R O V E', w / 2, 67);
  });
  for (const z of [-4, 4]) {
    beam(0, 3.35, z, 7.65, .15, .21);
    beam(0, 3.18, z, 3.99, .89, .22, frame);
    b.site.solid(0, z, 2.88, .17, 4.04, { y0: 3.15 });
    b.hang('house', 0, 3.63, z * 1.032, 3.87, .8, { ry: z < 0 ? PI : 0, lit: 1.36 });
    for (const k of [-1, 1]) blade(b, 0, 5.28, z, k > 0 ? 0 : PI, .6, .21, .43, .12, '#418f54', rim, .8);
    orb(0, 5.29, z, .096, rim);
  }
  for (const z of [-2.2, 0, 2.2]) {
    beam(0, 4, z, .035, 1.14, .035, brass);
    b.at('iron', new THREE.CylinderGeometry(.086, .35, .19, 12), brass, { x: 0, y: 4.05, z });
    orb(0, 3.9, z, .163);
    if (z) b.lamp(0, 3.68, z, '#ffe2a6', 32);
  }

  // One merged leaf mesh. Rebuild only its index on purchase, keeping
  // permanent ivy and the visible plants in a single draw call.
  const leaves = b.parts.leaf;
  const start = () => leaves.reduce((n, g) => n + g.attributes.position.count, 0);
  const spans = [start()];
  PLANTS.forEach((p, i) => {
    const x = i % 2 ? 2.56 : -2.56, z = (Math.floor(i / 2) - 1) * 2.24;
    b.drum(x, z, .37, .49, { y: .83, top: .53, mat: 'wood', sides: 16, color: '#b96648', solid: false });
    b.drum(x, z, .57, .115, { y: 1.26, mat: 'iron', sides: 16, color: brass, solid: false });
    b.drum(x, z, .506, .065, { y: 1.32, mat: 'wood', sides: 16, color: '#3d241c', solid: false });
    b.at('glow', new THREE.TorusGeometry(.449, .016, 4, 16), p.color, { x, y: 1.064, z, rx: PI / 2 });
    b.art(p.id, 122, 32, (ctx, w, h) => {
      ctx.fillStyle = '#102829'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = p.light; ctx.font = '700 21px ' + SLIM;
      ctx.textAlign = 'center'; ctx.fillText(p.name, w / 2, 23, w - 10);
    });
    b.hang(p.id, Math.sign(x) * 1.725, .69, z, .91, .238, {
      ry: -Math.sign(x) * PI / 2, rx: -.28, back: { color: brass }, depth: .046,
    });
    for (let n = 0; n < 8; n++) {
      const a = n * 2.4, r = .34 + .052 * Math.sin(n);
      b.at('wood', new THREE.IcosahedronGeometry(.057), n % 2 ? '#8c563a' : '#614533',
        { x: x + r * Math.cos(a), y: 1.395, z: z + r * Math.sin(a), s: [1, .6, 1.3] });
    }
    specimen(b, p, x, 1.39, z);
    spans.push(start());
  });
  const leafIndex = Object.keys(b.parts).indexOf('leaf');
  const glass = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .135,
    side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true });
  const built = b.finish(scene, { ...live, glass });
  built.reach = built.near = Math.cos((62 + GREENHOUSE.radius) / R);
  for (const m of built.group.children) if (m.material === glass) m.castShadow = m.receiveShadow = false;
  const mesh = built.group.children[leafIndex];
  mesh.castShadow = false;
  const index = new THREE.BufferAttribute(new Uint16Array(mesh.geometry.attributes.position.count), 1);
  mesh.geometry.setIndex(index);
  let prior = -1;
  book.subscribe(() => {
    const mask = PLANTS.reduce((bits, p, i) => bits | (book.has(p.id) ? 1 << i : 0), 0);
    if (mask === prior) return;
    prior = mask;
    let n = 0;
    for (let i = 0; i < spans.length; i++) {
      if (i && !(mask & (1 << (i - 1)))) continue;
      for (let v = spans[i - 1] || 0; v < spans[i]; v++) index.array[n++] = v;
    }
    index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n);
  });
  return built;
}
