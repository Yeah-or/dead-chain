// The little round hut at the edge of the Sprout Grove. It is shut until the
// seed has been planted; after that its door opens on a lift, and the lift
// goes down to Benny's playroom.
// It was put up after everything else on the planet, so it takes the clearest
// spot there is just outside the grove and nothing else has had to move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R, walk, anyTangent, height, flatten, standMatrix } from '../sphere.js';
import { LOCATIONS, PARKS, TRAILS, location } from '../locations.js';
import { weathered } from '../materials.js';
import { injective } from '../sites/logos.js';

const SIZE = 2.1; // how far its plinth reaches from the middle, metres

function site(world) {
  const grove = location('sprout'), t = anyTangent(grove.dir), probe = new THREE.Vector3(), side = new THREE.Vector3();
  const big = [...LOCATIONS, ...PARKS, ...TRAILS].filter((l) => l !== grove && l.dir && l.radius);
  const far = (a, b) => a.angleTo(b) * R;
  let best = null, room = -Infinity;
  for (const ring of [grove.radius + 4.5, grove.radius + 7.5, grove.radius + 10.5]) for (let i = 0; i < 72; i++) {
    const d = walk(grove.dir, t.clone().applyAxisAngle(grove.dir, i * Math.PI / 36), ring);
    let free = 12;
    for (const o of world.solids.near(d)) free = Math.min(free, far(d, o.dir) - o.r - SIZE);
    for (const o of world.trees) free = Math.min(free, far(d, o.dir) - o.r - SIZE - 1.2);
    for (const o of world.sprouts) if (o.r > 0.1) free = Math.min(free, far(d, o.dir) - o.r - SIZE);
    for (const o of world.graves) free = Math.min(free, far(d, o.dir) - 3.5 - SIZE);
    for (const o of big) free = Math.min(free, far(d, o.dir) - o.radius - SIZE - 2);
    // and ground that does not fall away under it
    const h0 = height(d); let tilt = 0;
    side.copy(anyTangent(d));
    for (let k = 0; k < 6; k++) tilt = Math.max(tilt, Math.abs(height(walk(d, probe.copy(side).applyAxisAngle(d, k * Math.PI / 3), SIZE)) - h0));
    const score = free - tilt * 6 - (ring - grove.radius) * 0.15;
    if (score > room) { room = score; best = d; }
  }
  return { dir: best, forward: flatten(grove.dir.clone().sub(best), best).normalize() };
}

function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
const part = (g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  paint(g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))), color);

// The same inlaid lift doors are seen from both sides. Split the engraving
// across the leaves so the central medallion parts as Pip goes through.
export function liftDoors(parent, width, height, z) {
  const c = document.createElement('canvas'); c.width = c.height = 768;
  const x = c.getContext('2d');
  const brass = '#e7bd75', edge = '#90562c';
  for (const offset of [0, 384]) {
    const patina = x.createLinearGradient(offset, 0, offset + 384, 0);
    for (const [k, col] of [[0,'#07262e'],[.15,'#20555c'],[.52,'#123d49'],[.92,'#0a303d'],[1,'#061822']]) patina.addColorStop(k, col);
    x.fillStyle = patina; x.fillRect(offset, 0, 384, 768);
    for (const inset of [9, 21, 43]) {
      x.lineWidth = inset === 9 ? 10 : 3; x.strokeStyle = inset === 43 ? edge : brass;
      x.strokeRect(offset + inset, inset, 384 - 2 * inset, 768 - 2 * inset);
    }
    for (let i = -2; i <= 2; i++) {
      const a = offset + 192 + i * 50, b = Math.abs(i) * 26 + 68;
      x.fillStyle = '#367480'; x.fillRect(a - 3, b, 7, 768 - b * 2);
      x.fillStyle = brass; x.fillRect(a - 1, b, 2, 768 - b * 2);
      for (const y of [b, 768 - b]) { x.beginPath(); x.arc(a, y, 5, 0, 7); x.fill(); }
    }
  }
  for (const [r, color] of [[157,edge],[151,brass],[141,'#082237'],[129,brass],[126,'#0c3040']]) {
    x.fillStyle = color; x.beginPath(); x.arc(384, 384, r, 0, 7); x.fill();
  }
  injective(x, 384, 384, 206, '#9afaea');
  x.fillStyle = '#061b24'; x.fillRect(382, 0, 4, 768);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: .46, metalness: .24, side: THREE.DoubleSide });
  const doors = [-1, 1].map(side => {
    const g = new THREE.PlaneGeometry(width / 2, height);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + (side > 0 ? .5 : 0));
    const leaf = new THREE.Mesh(g, mat);
    leaf.name = side < 0 ? 'Lift left' : 'Lift right';
    leaf.position.set(side * width / 4, height / 2, z);
    parent.add(leaf);
    return leaf;
  });
  return {
    mat,
    slide(k) {
      // Crop the hidden part inside the jambs, even on the round facade.
      for (let i = 0; i < 2; i++) {
        const leaf = doors[i], uv = leaf.geometry.attributes.uv;
        leaf.visible = k < 1;
        leaf.position.x = (i ? 1 : -1) * width * .25 * (1 + k);
        leaf.scale.x = Math.max(.0001, 1 - k);
        for (let j = 0; j < uv.count; j++) uv.setX(j, .5 + ((j % 2) + i - 1) * .5 * (1 - k));
        uv.needsUpdate = true;
      }
    },
  };
}

export function createHut(scene, world) {
  const { dir, forward } = site(world);
  const base = standMatrix(dir, forward);
  const group = new THREE.Group();
  group.name = 'Grove lift'; group.matrixAutoUpdate = false; group.matrix.copy(base);
  const parts = [], lights = [], oak = '#573428', cedar = '#985730', brass = '#ecb460', jade = '#0f554d';
  const box = (w, h, d, ...args) => parts.push(part(new THREE.BoxGeometry(w, h, d), ...args));
  const band = (rt, rb, h, col, y) => parts.push(part(new THREE.CylinderGeometry(rt, rb, h, 32), col, 0, y));
  const bead = (...args) => parts.push(part(new THREE.SphereGeometry(1, 8, 5), ...args));
  // A hollow rotunda, with a clear way from the porch to the back wall.
  band(1.94, 2.05, 1.4, '#465161', -.46);
  band(1.99, 1.99, .09, brass, .215);
  const gap = .47;
  for (const [y, h, radius, col] of [[1.54, 2.56, 1.84, '#f5d8ab'], [.45, .4, 1.88, jade], [.66, .06, 1.91, brass]]) {
    parts.push(part(new THREE.CylinderGeometry(radius, radius, h, 30, 1, true, gap, 2 * (Math.PI - gap)), col, 0, y));
  }
  box(1.85, 2.52, .1, '#0a1928', 0, 1.52, -.82);
  box(1.78, .06, 3.15, oak, 0, .27, .73);
  for (let i = 0; i < 3; i++) {
    box(2.08 + i * .2, .38, .32, '#72564a', 0, .092 - i * .105, 2 + i * .31);
    box(2.12 + i * .2, .045, .34, i === 0 ? brass : '#ce925d', 0, .28 - i * .105, 2 + i * .31);
  }
  for (const s of [-1, 1]) {
    box(.14, 2.39, 2.7, '#163d41', s * .91, 1.47, .51);
    for (const z of [.15, .7, 1.26]) lights.push(part(new THREE.BoxGeometry(.02, 1.84, .04), '#ffbc64', s * .833, 1.5, z));
    box(.2, 2.49, .4, oak, s * .94, 1.49, 1.76);
    box(.075, 2.26, .035, brass, s * .865, 1.48, 1.976);
    for (const y of [.49, 2.38]) box(.32, .18, .45, cedar, s * .96, y, 1.77);
    // Hanging coach lights with a cap, warm glass and brass feet.
    box(.46, .065, .09, oak, s * 1.12, 2.13, 1.86);
    for (const [y, rt, rb, h] of [[2.02, .06, .205, .18], [1.54, .175, .06, .13]]) {
      parts.push(part(new THREE.CylinderGeometry(rt, rb, h, 8), brass, s * 1.28, y, 1.86));
    }
    lights.push(part(new THREE.CylinderGeometry(.15, .135, .36, 8), '#ffd693', s * 1.28, 1.77, 1.86));
    for (const dx of [-.1, .1]) box(.021, .37, .023, oak, s * 1.28 + dx, 1.77, 1.97);
  }
  // Round windows, copper glazing bars, window boxes with clustered blooms.
  for (let i = 0; i < 10; i++) {
    const a = (i + .5) * Math.PI / 5, sn = Math.sin(a), cs = Math.cos(a);
    if (i === 0 || i === 9) continue;
    const post = a + .31;
    box(.12, 2.32, .09, cedar, 1.86 * Math.sin(post), 1.55, 1.86 * Math.cos(post), 0, post);
    parts.push(part(new THREE.TorusGeometry(.39, .078, 6, 24), oak, 1.86 * sn, 1.63, 1.86 * cs, 0, a));
    parts.push(part(new THREE.TorusGeometry(.33, .023, 5, 24), brass, 1.915 * sn, 1.63, 1.915 * cs, 0, a));
    lights.push(part(new THREE.CircleGeometry(.354, 24), '#ffb15a', sn * 1.88, 1.63, cs * 1.88, 0, a));
    for (const r of [0, Math.PI / 2]) box(.65, .032, .028, cedar, sn * 1.914, 1.63, cs * 1.914, 0, a, r);
    box(.91, .24, .32, jade, sn * 1.93, .86, cs * 1.93, 0, a);
    box(.96, .046, .36, brass, sn * 1.93, .98, cs * 1.93, 0, a);
    for (let j = -2; j <= 2; j++) {
      const x = sn * 2 + j * .16 * cs, z = cs * 2 - j * .16 * sn;
      bead(j % 2 ? '#70bf59' : '#218b5d', x, 1.02, z, 0, a, j * .52, .13, .134, .13);
      bead(['#ffe385','#ffa18a','#ffebc4'][(i+j+3)%3], x + sn * .086, 1.13 + (j%2)*.035, z + cs * .086, 0, 0, 0, .06);
    }
  }

  // Overlapping courses like the scales of a pine cone. Keep the silhouette
  // legible from the opposite side of the grove.
  band(2.42, 2.34, .2, oak, 2.74);
  band(2.45, 2.45, .062, brass, 2.85);
  for (let i = 0; i < 4; i++) {
    const r = 2.54 - .55 * i, y = 2.86 + i * .42;
    band(r - .69, r, .475, ['#096155','#168762','#23a363','#55b952'][i], y + .237);
    band(r, r, .048, '#0d4c4b', y);
    for (let j = 0; j < 20; j++) {
      const a = (j + (i % 2) * .5) * Math.PI / 10;
      const tile = new THREE.SphereGeometry(1, 8, 5).scale(.13 * r, .046, .48).rotateX(.61);
      parts.push(part(tile, ['#12816b','#269a6f','#43ae63','#7bc555'][i], (r - .36) * Math.sin(a), y + .24, (r - .36) * Math.cos(a), 0, a));
    }
  }
  band(.19, .42, .23, brass, 4.58);
  band(.062, .105, .52, '#337a42', 4.91);
  for (const s of [-1,1]) {
    bead('#72d64e', s * .47, 5.31, 0, 0, 0, s * .52, .59, .205, .28);
    bead('#cbef7f', s * .46, 5.33, .231, 0, 0, s * .52, .45, .02, .047);
  }
  for (const s of [-1, 1]) box(.14, .21, .62, cedar, s * .94, 2.55, 2.17);
  box(2.86, .68, .29, oak, 0, 2.74, 2.55);
  box(2.94, .065, .33, brass, 0, 3.09, 2.55);
  const shell = new THREE.Mesh(mergeGeometries(parts), weathered({ bump: .028, scale: 2.6, moss: .02, snow: .05 }));
  shell.castShadow = shell.receiveShadow = true;
  const glass = new THREE.Mesh(mergeGeometries(lights), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const portal = new THREE.Group(); portal.position.y = .30;
  const doors = liftDoors(portal, 1.68, 2.22, 1.695);
  const sign = document.createElement('canvas'); sign.width = 1024; sign.height = 240;
  const map = new THREE.CanvasTexture(sign); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .65), new THREE.MeshBasicMaterial({ map }));
  board.name = 'Playroom sign';
  board.position.set(0, 2.74, 2.7);
  group.add(shell, glass, board, portal); scene.add(group);
  group.updateMatrixWorld(true);
  world.solids.add({ dir, r: 1.91, h: 4.65 });
  const threshold = walk(dir, forward, 2.85), reach = 2.1;
  let open = null;
  return {
    id: 'playroom', name: 'Benny’s Playroom', dir, threshold, forward, base, reach, slide: doors.slide,
    setOpen(on) {
      if (on === open) return;
      open = on; doors.mat.emissiveIntensity = on ? .67 : .08;
      glass.material.color.setScalar(on ? 2.3 : .09);
      const x = sign.getContext('2d');
      x.fillStyle = '#0b2431'; x.fillRect(0, 0, 1024, 240);
      x.strokeStyle = brass; x.lineWidth = 7; x.strokeRect(8, 8, 1008, 224);
      x.fillStyle = '#ffdf99'; x.textAlign = 'center'; x.font = '700 120px "Grenze Gotisch", serif';
      x.fillText('Benny’s Playroom', 512, 126, 946);
      x.font = '700 54px "Barlow Condensed", sans-serif'; x.fillStyle = on ? '#91ffcd' : '#e9baa1';
      x.fillText(on ? 'LIFT   •   24 m BELOW' : 'PLANT THE SEED TO OPEN', 512, 200);
      map.needsUpdate = true;
    },
    get open() { return open; },
    near(up) { return up.angleTo(threshold) * R < reach; },
    around(up) { return up.angleTo(dir) * R < 7; },
  };
}
