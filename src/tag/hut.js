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

export function createHut(scene, world) {
  const { dir, forward } = site(world);
  const base = standMatrix(dir, forward);
  const parts = [
    part(new THREE.CylinderGeometry(SIZE - 0.1, SIZE + 0.15, 1.5, 14), '#7b7f8c', 0, -0.5),
    part(new THREE.CylinderGeometry(1.5, 1.68, 2.15, 14), '#f3e8cf', 0, 1.3),
    // The roof: a leaf-green cap with a wide brim, and Pip's own two leaves on the very top
    part(new THREE.ConeGeometry(2.3, 1.9, 14), '#46c268', 0, 3.3),
    part(new THREE.CylinderGeometry(2.32, 2.36, 0.14, 14), '#2f9a4e', 0, 2.38),
    part(new THREE.CylinderGeometry(0.05, 0.08, 0.75, 6), '#4fb868', 0, 4.5),
    part(new THREE.SphereGeometry(1, 10, 6), '#63d37c', 0.34, 4.92, 0, 0, 0, 0.55, 0.42, 0.06, 0.2),
    part(new THREE.SphereGeometry(1, 10, 6), '#63d37c', -0.3, 4.84, 0, 0, 0, -0.7, 0.36, 0.06, 0.18),
    // The doorway, and a step up to it
    part(new THREE.BoxGeometry(1.5, 2.1, 0.3), '#4c3320', 0, 1.25, 1.52),
    part(new THREE.BoxGeometry(1.7, 0.2, 0.9), '#8a8d98', 0, 0.12, 1.9),
    // A round window either side
    part(new THREE.TorusGeometry(0.3, 0.07, 6, 14), '#4c3320', 1.2, 1.6, 1.02, 0, 0.87),
    part(new THREE.TorusGeometry(0.3, 0.07, 6, 14), '#4c3320', -1.2, 1.6, 1.02, 0, -0.87),
    // The winding gear of the lift, sticking out of the back of the roof
    part(new THREE.BoxGeometry(0.7, 0.9, 0.7), '#5a5f70', 0, 3.2, -1.25),
    part(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 12), '#3d4152', 0.42, 3.3, -1.25, 0, 0, Math.PI / 2),
    // And a post with a board on it
    part(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 6), '#4c3320', 1.95, 0.75, 2.05),
    part(new THREE.BoxGeometry(1.25, 0.5, 0.07), '#6d4a2c', 1.95, 1.45, 2.09),
  ];
  const shell = new THREE.Mesh(mergeGeometries(parts), weathered({ bump: 0.04, scale: 2.6, moss: 0.08, snow: 0.07 }));
  shell.castShadow = shell.receiveShadow = true;
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.matrix.copy(base); group.add(shell);

  // The door itself, with Injective's mark let into it, lit from behind once the hut is open
  const dc = document.createElement('canvas'); dc.width = 256; dc.height = 384;
  const doorMap = new THREE.CanvasTexture(dc), glowMap = new THREE.CanvasTexture(document.createElement('canvas'));
  doorMap.colorSpace = glowMap.colorSpace = THREE.SRGBColorSpace;
  {
    const x = dc.getContext('2d');
    x.fillStyle = '#5b3d24'; x.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(20,8,0,${0.12 + (i % 2) * 0.1})`; x.fillRect(i * 52, 0, 50, 384); x.fillStyle = 'rgba(15,6,0,.7)'; x.fillRect(i * 52 + 50, 0, 2, 384); }
    x.fillStyle = '#b08a3a'; x.fillRect(0, 40, 256, 12); x.fillRect(0, 330, 256, 12); x.beginPath(); x.arc(214, 200, 10, 0, 7); x.fill();
    injective(x, 128, 180, 120, '#0d1030');
    const g = glowMap.image; g.width = 256; g.height = 384; const y = g.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, 256, 384); injective(y, 128, 180, 120, '#fff');
    glowMap.needsUpdate = true;
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.75), new THREE.MeshStandardMaterial({ map: doorMap, emissiveMap: glowMap, emissive: '#5d6cff', emissiveIntensity: 0, roughness: 0.8 }));
  door.position.set(0, 1.2, 1.68); group.add(door);
  // What the board says
  const sc = document.createElement('canvas'); sc.width = 320; sc.height = 128;
  const signMap = new THREE.CanvasTexture(sc); signMap.colorSpace = THREE.SRGBColorSpace;
  const write = (open) => {
    const x = sc.getContext('2d'); x.fillStyle = '#6d4a2c'; x.fillRect(0, 0, 320, 128); x.strokeStyle = 'rgba(20,8,0,.5)'; x.lineWidth = 6; x.strokeRect(3, 3, 314, 122);
    x.textAlign = 'center'; x.fillStyle = '#f3e6c8'; x.font = '700 54px "Grenze Gotisch", serif'; x.fillText('Playroom', 160, 56);
    x.font = '600 30px "Barlow Condensed", sans-serif'; x.fillStyle = open ? '#9dffba' : '#e3b9a0'; x.fillText(open ? '▼  LIFT DOWN  ▼' : 'SHUT TILL THE SEED IS IN', 160, 102);
    signMap.needsUpdate = true;
  };
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.46), new THREE.MeshStandardMaterial({ map: signMap, roughness: 0.9 }));
  board.position.set(1.95, 1.45, 2.13); group.add(board);
  // Light in the two round windows when somebody is at home
  const paneMat = new THREE.MeshBasicMaterial({ color: '#10131f' });
  for (const sx of [-1, 1]) { const pane = new THREE.Mesh(new THREE.CircleGeometry(0.29, 14), paneMat); pane.position.set(sx * 1.19, 1.6, 1.01); pane.rotation.y = sx * 0.87; group.add(pane); }
  // A lamp over the door
  const lampMat = new THREE.MeshBasicMaterial({ color: '#40311f' });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampMat); lamp.position.set(0, 2.52, 1.78); group.add(lamp);
  scene.add(group);
  group.updateMatrixWorld(true);

  world.solids.add({ dir, r: 1.85, h: 4.6 });
  const threshold = walk(dir, forward, 2.75);
  let open = null;
  return {
    dir, threshold, forward,
    // Unlocked or not: the lamp, the mark on the door and the board all say so
    setOpen(on) {
      if (on === open) return; open = on;
      lampMat.color.set(on ? '#ffd9a0' : '#40311f').multiplyScalar(on ? 2.4 : 1);
      door.material.emissiveIntensity = on ? 1.6 : 0;
      paneMat.color.set(on ? '#ffc56e' : '#10131f').multiplyScalar(on ? 1.7 : 1);
      write(on);
    },
    get open() { return open; },
    // Standing at the door?
    near(up) { return up.angleTo(threshold) * R < 2.1; },
    around(up) { return up.angleTo(dir) * R < 7; },
  };
}
