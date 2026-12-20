// A sheltered passage through the wood. Every pot has a permanent place,
// including plants earned or bought from the game-over screen.
import * as THREE from 'three';
import { Build, pipe } from './kit.js';
import { houseSign, houseFinishes, previewSwitch, pane, pot, fittings, breeze } from './conservatory-interior.js';
import { area } from '../places.js';
import { R } from '../sphere.js';
import { indexScenery } from '../index-scenery.js';
import { GREENHOUSE, PLANTS, collection } from '../garden.js';
export { GREENHOUSE };

const PI = Math.PI, TAU = 2 * PI;
const brass = '#eab675', frame = '#21635d', rim = '#97f8c8', amber = '#ffe2a4';

// Smooth normals across each blade without welding the creases of
// neighbouring leaves together. The purchase ranges use triangle order.
function surface(b, columns, rows, point, pointed = false) {
  const pos = [], color = [], indices = [], veins = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const p = (columns + 1) * j + i, q = p + columns + 1;
      point(i * 2 / columns - 1, j / rows, pos, color);
      if (pointed) veins.push(Math.round(i * 254 / columns) + 1, Math.round(j * 255 / rows));
      if (i === columns || j === rows) continue;
      if (j || !pointed) indices.push(p, p+1, q);
      if (j < rows-1 || !pointed) indices.push(q, p+1, q+1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  if (pointed) g.setAttribute('aVein', new THREE.Uint8BufferAttribute(veins, 2, true));
  g.setIndex(indices);
  g.computeVertexNormals();
  (b.parts.leaf ||= []).push(g.toNonIndexed());
}

function blade(b, x, y, z, angle, length, width, rise, curl, root, tip, tilt = 0) {
  const c = new THREE.Color(), a = new THREE.Color(root), d = new THREE.Color(tip);
  const sin = Math.sin(angle), cos = Math.cos(angle), large = width >= .115 && length > .3;
  surface(b, large ? 4 : 2, large ? 8 : 5, (side,t,pos,color) => {
    const taper = Math.sin(PI * t) ** .8;
    const w = width * taper, across = w * side, along = length * t;
    pos.push(x + cos * along - sin * across, y + rise * t + curl * taper +
      w * (.28 * (1 - Math.abs(side)) + side * tilt), z + sin * along + cos * across);
    c.lerpColors(a,d,t).multiplyScalar(side ? .82 + .13 * side * side : 1.07).toArray(color,color.length);
  }, true);
}

// A quarter turn of overlap between layers, with broad turned-back lips.
function rose(b, x, y, z) {
  const base = new THREE.Color('#8e0b48'), top = new THREE.Color('#ff737e'), c = new THREE.Color();
  for (let layer=0; layer<5; layer++) {
    const n = 7 - layer, scale = 1 - layer*.192;
    for (let i=0; i<n; i++) {
      const angle = i*TAU/n + layer*1.35;
      surface(b, 7, 5, (u,t,pos,color) => {
        const a = angle + u*PI/n*(.52+1.08*t) + t*.34;
        const r = (.046 + .42*Math.sin(t*1.51) + .06*t**6 + .033*u)*scale;
        const edge = .04*Math.sin(4*u + i) - .095*u*u;
        const h = 1.05 + layer*.035 + (.32 + .045*layer)*t - .095*t**6 + t*t*edge;
        pos.push(x + Math.cos(a)*r, y + h, z + Math.sin(a)*r);
        c.lerpColors(base,top,t*t).multiplyScalar(1.25-.085*layer+.18*u).toArray(color,color.length);
      });
    }
  }
}

function specimen(b, p, x, y, z) {
  const { id, color, light } = p;
  const bud = (u, v, w, sx, sy, sz, shade, twist = 0) => {
    const sides = sy > .2 ? 26 : sy < .03 ? 6 : 10;
    b.at('leaf', new THREE.SphereGeometry(1, sides, Math.ceil(.65*sides)), shade,
      { x:x+u, y:y+v, z:z+w, s:[sx, sy, sz], rz:twist }, 1.04);
  };
  const stem = (points, r = .035) =>
    b.at('leaf', pipe(points, r, 9, 5), '#59ad62', { x, y, z });
  const ring = (count, h, radius, width, rise, curl, base, tip, offset = 0) => {
    for (let i = 0; i < count; i++) blade(b, x, y + h, z, i * TAU / count + offset, radius,
      width, rise + .035 * Math.sin(4 * i), curl, base, tip, .25 * Math.sin(i));
  };
  ring(8, .04, .43, .105, .15, .14, '#146945', '#8ade7c');
  if (id === 'piplet') {
    const lime = new THREE.Color(color);
    bud(0, .50, 0, .35, .45, .35, (px, py, pz, shade) => {
      const t = THREE.MathUtils.smoothstep(py, y + .07, y + .84);
      shade.set('#65b742').lerp(lime, t * t * (3 - 2 * t));
    });
    stem([[0, .86, 0], [0, 1, 0], [0, 1.06, 0]], .055);
    for (const side of [-1, 1]) {
      blade(b, x, y + 1.03, z, side * PI/2, .49, .205, .33, .095, '#176843', '#95ed58', side*.72);
      // The little face looks into the aisle.
      const a = side * .42, dx = -Math.sign(x) * Math.cos(a);
      bud(dx * .346, .54, .34 * Math.sin(a), .047, .073, .06, '#08111d');
      bud(dx * .389, .564, .34 * Math.sin(a) - .015, .014, .016, .014, '#fff');
      bud(dx * .32, .475, .46 * Math.sin(a), .022, .024, .044, '#ffa69c');
    }
    b.at('leaf', pipe([[0, .45, -.052], [0, .415, 0], [0, .45, .052]], .009, 6, 4), '#25482f', { x: x - Math.sign(x) * .345, y, z });
    return;
  }
  if (id === 'fern') {
    for (let f = 0; f < 7; f++) {
      const a = f * 2.4, c = Math.cos(a), s = Math.sin(a), h = 1.6 - .13 * f, radius = .12 + .085 * f;
      const at = t => [c * radius * t, h * Math.sin(t * 1.74), s * radius * t];
      stem([at(0), at(.33), at(.66), at(1)], .017);
      const [tipX,tipY,tipZ] = at(1);
      bud(tipX, tipY, tipZ, .026, .044, .026, light);
      for (let i = 2; i <= 9; i++) {
        const [u, v, w] = at(i / 10);
        for (const sign of [-1, 1]) blade(b, x + u, y + v, z + w, a + sign * 1.24, .23 - .012 * i,
          .051, .13, .026, color, light, sign * .4);
      }
    }
    return;
  }
  const stemAt = t => [.062*Math.sin(t*5.32), t, .043*Math.sin(t*2.66)];
  stem(Array.from({length:7}, (_,i) => stemAt(i*1.18/6)));
  for (let i = 0; i < 5; i++) {
    const [u,v,w] = stemAt(.27 + i*.125);
    blade(b, x+u, y+v, z+w, i*2.4, .45-.025*i, .116, .14, .11, '#0f6744', '#9bf79a', .48);
  }
  if (id === 'bells') {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, u = .41 * Math.sin(a), w = .41 * Math.cos(a), h = 1.02 + i * .11;
      stem([stemAt(.75 + i * .09), [u * .68, h + .13, w * .68], [u, h, w]], .019);
      const base = new THREE.Color('#2779cd'), rim = new THREE.Color(light), c = new THREE.Color(color);
      surface(b, 20, 6, (side,t,pos,col) => {
        const a = side*PI, scallop = Math.cos(5*a);
        const r = .014 + .099*Math.sin(t*2.25)**.66 + t**5*(.09+.018*scallop);
        pos.push(x+u+r*Math.cos(a), y+h+.017-.30*t-.025*scallop*t**4, z+w+r*Math.sin(a));
        c.lerpColors(base,rim,t).multiplyScalar(1.03+.22*scallop).toArray(col,col.length);
      });
      stem([[u,h-.13,w],[u,h-.31,w]],.009);
      bud(u, h - .315, w, .044, .077, .044, amber);
    }
  } else if (id === 'sun') {
    // A tilted corolla turns toward the central path.
    const face = -Math.sign(x);
    for (let i = 0; i < 21; i++) {
      const a = TAU * i / 21, s = Math.sin(a), c = Math.cos(a), h = 1.17 + .32 * s;
      const petal = new THREE.SphereGeometry(1, 7, 5).scale(.048, .235, .084)
        .rotateX(PI / 2 - a).rotateZ(face * .39);
      b.at('leaf', petal, i % 2 ? light : color, { x: x - face * .12 * s, y: y + h, z: z + .33 * c }, 1.14);
    }
    bud(0, 1.17, 0, .118, .218, .218, '#5d2415', face * .39);
    for (let i = 0; i < 55; i++) {
      const t = .196 * Math.sqrt(i / 55), a = i * 2.399963;
      const dx = .118*Math.sqrt(1 - (t/.218)**2), dy = t*Math.sin(a);
      bud(face*(.925*dx-.38*dy),1.17+.38*dx+.925*dy,t*Math.cos(a), .019,.021,.019,i%4?'#ed9644':'#ffcd68');
    }
  } else if (id === 'rose') {
    rose(b,x,y,z);
    bud(0, 1.44, 0, .08, .15, .075, color);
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
  const b = new Build(GREENHOUSE, api, { turn: .45, sheet: [1180, 412] });
  const beam = (x, y, z, w, h, d, color = frame, rz = 0, mat = 'iron') =>
    b.box(x, z, w, d, h, { y, mat, color, soft: 0, solid: false, rz });
  const orb = (x, y, z, r, color = amber) => b.at('glow', new THREE.SphereGeometry(r, r < .08 ? 6 : 12, r < .08 ? 4 : 8), color, { x, y, z }, 1.44);
  b.pave(0, 0, 7.8, 8.2, { mat: 'floor', color: ['#334748', '#325353', '#315358'], tile: .9, miss: 0, ragged: 0, gap: .014 });
  b.pave(0, 0, 2.6, 13, { mat: 'floor', color: ['#959c88', '#bbac91', '#a99a7b'], tile: .63, miss: 0, ragged: 0, lift: .067 });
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
    for (const z of [-3, -1, 1, 3]) {
      for (const y of [1.27, 2.7]) pane(b, k*3.8, y, z, 2, 1.43, k*PI/2);
      for (const side of [-1,1])
        pane(b, k*(1.9+.95*side), 4.32-.4125*side, z, 2, slope*.5, k*PI/2, -PI/2 + pitch);
    }
    for (let j = -2; j <= 2; j++) {
      beam(k * 3.8, 0, j * 2, .15, 3.55, .15);
      beam(k * 1.9, 4.24, j * 2, slope + .36, .15, .14, frame, -k * pitch);
      beam(k * 3.8, 3.27, j * 2, .23, .12, .19, brass);
    }
    for (const end of [-4, 4]) {
      beam(k * 1.4, 0, end, .19, 4.53, .17, brass);
      beam(k * 2.6, 0, end, 2.4, .58, .17);
      beam(k * 2.6, 2.02, end, 2.4, .065, .12);
      for (const x of [2,3.2]) for (const y of [1.305,2.755])
        pane(b, k*x, y, end, 1.2, 1.45, 0);
      b.site.solid(k * 2.6, end, 2.55, .14, 3.5);
      beam(k * 1.11, 3, end, .92, .10, .13, brass, k * PI / 4);
      orb(k * 1.4, 2.6, end, .103, rim);
    }
    beam(k * 1.28, .082, 0, .05, .023, 8, rim, 0, 'glow');
    // Slatted benches hold the six collectible plants.
    b.box(k * 2.56, 0, 1.48, 6.93, .72, { color: '#5f3a25', mat: 'wood', soft: 0 });
    for (const z of [-3.35,-1.12,1.12,3.35]) beam(k * 2.56, .09, z, 1.55, .63, .065, brass);
    beam(k * 2.56, .72, 0, 1.62, .068, 7, '#ce905a', 0, 'wood');
    // Trailing ivy runs under the gutter. It stays green before any purchase.
    for (let i = 0; i < 42; i++) {
      const t = i * .19;
      blade(b, k * 3.68, 3.42, t - 3.9, (k > 0 ? PI : 0) + Math.sin(i), .24, .13,
        -.22 - .6 * Math.sin(t * 1.4) ** 6, .065, '#0b673f', i % 4 ? '#56b864' : '#abe87d', .42);
      if (!(i % 6)) orb(k * 3.46, 3.11, t - 3.9, .07, amber);
    }
  }
  beam(0, 5.06, 0, .22, .21, 8.45, brass);
  houseSign(b);
  fittings(b, beam, orb, blade);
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
    if (z) b.lamp(0, 3.68, z, '#ffecd2', 7.5);
  }

  // One merged leaf mesh. Rebuild only its index on purchase, keeping
  // permanent ivy and the visible plants in a single draw call.
  const leaves = b.parts.leaf;
  const start = () => leaves.reduce((n, g) => n + g.attributes.position.count, 0);
  const spans = [start()];
  PLANTS.forEach((p, i) => {
    const x = i % 2 ? 2.56 : -2.56, z = (Math.floor(i / 2) - 1) * 2.24;
    pot(b, p, i, x, z);
    specimen(b, p, x, 1.39, z);
    spans.push(start());
  });
  // Curved leaves retain a local frame for the midrib. Stems, the face,
  // round petals and bulbs use the reserved zero coordinate.
  for (const leaf of leaves) {
    if (!leaf.hasAttribute('aVein')) leaf.setAttribute('aVein',
      new THREE.BufferAttribute(new Uint8Array(leaf.attributes.position.count * 2), 2, true));
  }
  const leafIndex = Object.keys(b.parts).indexOf('leaf');
  const finishes = houseFinishes(b);
  const built = b.finish(scene, { ...live, ...finishes });
  const mesh = built.group.children[leafIndex];
  breeze(mesh, built.site, spans[0], R);
  const viewing = previewSwitch(built.group);
  built.reach = built.near = Math.cos((62 + GREENHOUSE.radius) / R);
  for (const m of built.group.children) {
    if (m.material === finishes.glass) m.castShadow = m.receiveShadow = false;
    if (m.material === finishes.glow) indexScenery(m.geometry);
  }
  mesh.castShadow = false;
  const index = new THREE.BufferAttribute(new Uint16Array(mesh.geometry.attributes.position.count), 1);
  mesh.geometry.setIndex(index);
  let prior = -1;
  function updateBeds() {
    const mask = viewing.value ? (1 << PLANTS.length) - 1 : PLANTS.reduce((bits, p, i) => bits | (book.has(p.id) ? 1 << i : 0), 0);
    if (mask === prior) return;
    prior = mask;
    let n = 0;
    for (let i = 0; i < spans.length; i++) {
      if (i && !(mask & (1 << (i - 1)))) continue;
      for (let v = spans[i - 1] || 0; v < spans[i]; v++) index.array[n++] = v;
    }
    index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n);
  }
  book.subscribe(updateBeds);
  built.site.previewPlants = on => {
    viewing.value = !!on;
    updateBeds();
  };
  return built;
}
