// Builds the themed places, the red gates and signposts out among the graves,
// and the lights that show from far away where there is something to find.
import { column } from '../column.js';
import { createOcclusion } from '../occlusion.js';
import * as THREE from 'three';
import { R, SPAWN, height, walk, anyTangent, flatten, signedAngle } from '../sphere.js';
import { uniforms } from '../materials.js';
import { Build, torii, label } from './kit.js';
import { BOARD, layoutAtlas, buildBoard } from './atlas.js';
import { createLive } from './live.js';
import { metro, timesSquare, wallStreet, canary } from './city.js';
import { helix, choice, hydro, talis, room } from './defi.js';
import { zen, shrine } from './japan.js';
import { hackers } from './hackers.js';
import { addActivity } from './activities.js';
import { greenhouse } from './greenhouse.js';
import { buildTrails } from './trails.js';
import { park } from './parks.js';
import { PARKS, location } from '../locations.js';
import { lounge } from './lounge.js';
import { emblem } from './emblems.js';
import { sproutWood, CLUTTER, BARRIERS, EGGS, FENCES } from './wild.js';

const BUILDERS = { lounge, metro, 'times-square': timesSquare, 'wall-street': wallStreet, canary, helix, choice, hydro, talis, room, zen, shrine, hackers };
export const BEACONS = { lounge: '#c44dff', metro: '#4d7dff', 'times-square': '#a06aff', 'wall-street': '#4ad07a', canary: '#ffd21f', helix: '#5ab4ee', choice: '#fbbf12', hydro: '#f07f2e', talis: '#e9f5e0', room: '#ff4fa8', zen: '#ffd08a', shrine: '#ff4a2a', hackers: '#ffd76a' };

export function createSites(scene, locations, api) {
  const live = createLive();
  const built = [], sites = [];
  for (const l of locations) {
    const b = BUILDERS[l.id](l, api);
    addActivity(b);
    if (b.wells) b.wells.forEach((w, i) => { // open the ground above the stairs
      const d = b.site.at(w.x, w.z), q = new THREE.Quaternion().setFromUnitVectors(b.site.dir, d), x = b.site.right.clone().applyQuaternion(q), z = b.site.forward.clone().applyQuaternion(q);
      uniforms.uWells.value[i].makeBasis(x.multiplyScalar(w.hw), d.clone().multiplyScalar(3), z.multiplyScalar(w.hd)).setPosition(d.clone().multiplyScalar(R)).invert();
    });
    for (const p of b.site.pools) { // and a round one above the water
      const d = b.site.at(p.x, p.z), q = new THREE.Quaternion().setFromUnitVectors(b.site.dir, d), w = p.r + 0.3;
      uniforms.uPool.value.makeBasis(b.site.right.clone().applyQuaternion(q).multiplyScalar(w), d.clone().multiplyScalar(4), b.site.forward.clone().applyQuaternion(q).multiplyScalar(w)).setPosition(d.clone().multiplyScalar(R)).invert();
    }
    const f = b.finish(scene, live); b.bindEffects?.(f); built.push(f); sites.push(f.site);
  }
  for (const p of PARKS) { const f = park(p, api).finish(scene, live); built.push(f); sites.push(f.site); } // yards for climbing
  buildTrails(scene, live, api, built, sites);
  const house = greenhouse(scene, live, api);
  built.push(house); sites.push(house.site);
  // Small things out among the graves, on whatever ground there is
  const small = (id, dir, forward, sheet, fn, radius = 5, name = '') => {
    const b = new Build({ id, name, dir, radius }, api, { sheet });
    b.site.forward = forward.clone(); b.site.right = new THREE.Vector3().crossVectors(dir, forward); b.base = height(dir) - 0.12;
    fn(b); if (!id.startsWith('park')) for (const s of b.site.solids) if (s.y0 < 1) api.block(b.site.at(s.x, s.z), s.hw, s.y1);
    built.push(b.finish(scene, live)); api.claim(dir, radius / 2);
    if (id.startsWith('park')) sites.push(built[built.length - 1].site); // something to climb: it has floors and edges of its own
  };
  const spot = (from, min, max, r) => { for (let i = 0; i < 60; i++) { const a = api.rand() * 6.283, d = walk(from, anyTangent(from).applyAxisAngle(from, a), min + api.rand() * (max - min)); if (api.free(d, r)) return d; } return null; };
  const rows = layoutAtlas([...locations, location('sprout')]);
  // Share the exact same emblems between the printed key and sky beacons.
  const icons = Object.fromEntries(rows.map(({ id }) => [id, emblem(id, BEACONS[id] || '#8affcb')]));
  let artwork;
  small(BOARD.id, BOARD.dir, BOARD.front, [BOARD.width, BOARD.height], b => {
    buildBoard(b, rows, BEACONS, icons);
    artwork = b.sheet.c;
  }, 6);
  locations.forEach((l, i) => { // a gate on the way to every other place or so
    const d = i % 3 === 2 ? null : spot(l.dir, l.radius + 12, l.radius + 34, 3.4);
    if (d) small('gate' + i, d, flatten(l.dir.clone().sub(d), d), [8, 8], (b) => { torii(b, 0, 0, { w: 4 + b.r(1.4), h: 4.6 + b.r(1.6), tilt: b.r(0.12, -0.12), broken: b.r() < 0.4 }); });
  });
  // Anywhere at all that is empty, and not on top of where Pip starts
  const anywhere = (r, far = 40) => { for (let i = 0; i < 200; i++) { const y = api.rand() * 2 - 1, a = api.rand() * 6.283, s = Math.sqrt(1 - y * y), d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)); if (d.angleTo(SPAWN) * R > far && api.free(d, r)) return d; } return null; };
  for (let i = 0; i < 4; i++) { const d = anywhere(4, 60); if (d) small('gate-far' + i, d, anyTangent(d).applyAxisAngle(d, api.rand() * 6.283), [8, 8], (b) => { torii(b, 0, 0, { w: 4.6 + b.r(1.2), h: 5 + b.r(1.4), tilt: b.r(0.1, -0.1) }); }); } // gates in the middle of nowhere
  // Woods of giant sprouts: one a short run from the start, the others wherever there is room
  [walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, 4.1), 48), null, null].forEach((near, i) => { const d = near && api.free(near, 9) ? near : anywhere(9, 70); if (d) small('park-wood' + i, d, anyTangent(d), [8, 8], sproutWood, 9, 'Sprout Wood'); });
  for (let i = 0; i < 64; i++) { const d = anywhere(4.5, 26); if (d) small('park-thing' + i, d, anyTangent(d).applyAxisAngle(d, api.rand() * 6.283), [8, 8], CLUTTER[i % CLUTTER.length], 4.5); } // and things left lying about
  for (let i = 0; i < 44; i++) { const d = anywhere(4, 22); if (d) small('park-egg' + i, d, anyTangent(d).applyAxisAngle(d, api.rand() * 6.283), [8, 8], EGGS[[0, 3, 1, 3, 2, 0, 3][i % 7]], 4); } // a cat tree to climb, a tray, bowls, small change
  for (let i = 0; i < 110; i++) { const d = anywhere(4, 16); if (d) small('park-bar' + i, d, anyTangent(d).applyAxisAngle(d, api.rand() * 6.283), [8, 8], i % 5 === 4 ? BARRIERS[i % 2 ? 0 : 4] : FENCES[i % FENCES.length], 4); } // railings, low walls, fallen stones and trunks, all over: he goes over them at a run, they have to climb
  // Nobody simply runs up to Helix or to Hydro: there is a ring of things in the way, to be gone over
  for (const id of ['hydro', 'helix']) { const s = sites.find((o) => o.id === id); if (!s) continue; const t = anyTangent(s.dir);
    for (let i = 0, n = 0; i < 40 && n < 13; i++) { const a = i * 0.471 + api.rand() * 0.2, d = walk(s.dir, t.clone().applyAxisAngle(s.dir, a), s.radius + 6 + (i % 3) * 4.5 + api.rand() * 2); if (!api.free(d, 3.6)) continue; n++; small(`park-thing-${id}${i}`, d, flatten(s.dir.clone().sub(d), d), [8, 8], BARRIERS[i % BARRIERS.length], 4.5); } }
  // Red gates on the way from every place to the two nearest it: go through, and the next one is not far
  { const built = locations.filter((l) => l.dir), seen = new Set();
    for (const a of built) for (const o of built.filter((o) => o !== a).sort((p, q) => a.dir.angleTo(p.dir) - a.dir.angleTo(q.dir)).slice(0, 2)) {
      const key = [a.id, o.id].sort().join('>'); if (seen.has(key)) continue; seen.add(key);
      const gap = a.dir.angleTo(o.dir) * R - a.radius - o.radius, n = gap > 90 ? 3 : gap > 45 ? 2 : 1, along = flatten(o.dir.clone().sub(a.dir), a.dir);
      for (let i = 1; i <= n; i++) { const d = walk(a.dir, along, a.radius + (gap * i) / (n + 1)); if (!api.free(d, 4)) continue; small(`gate-way-${key}-${i}`, d, flatten(o.dir.clone().sub(d), d), [8, 8], (b) => { torii(b, 0, 0, { w: 4.8 + b.r(1), h: 5 + b.r(1), tilt: b.r(0.06, -0.06) }); }); }
    } }
  // Every crypt can be climbed: its plinth, walls, porch and both slopes of its roof are edges and floors like any yard's,
  // and a tall chest tomb with a footstone stands against one side, low enough to get on to and near enough to the eaves
  (api.crypts || []).forEach((c, i) => small('park-crypt' + i, c.dir, c.forward, [8, 8], (b) => {
    b.base = height(c.dir); const S = b.site, G = 0; // the crypt itself stands on the ground as it lies
    S.solid(0, 0, 5.2, 5.6, G + 0.3); S.solid(0, 0, 4.8, 5.1, G + 0.57);
    S.solid(0, -0.45, 3.8, 3.9, G + 3.4); S.solid(0, 1.5, 1.6, 0.2, G + 2.8);
    for (const x of [-1.75, -0.95, 0.95, 1.75]) S.drum(x, 2, 0.24, G + 3.4);
    S.solid(0, 0, 4.6, 5, G + 3.675, { y0: G + 3.3 });
    S.solid(1.225, 0, 4.9, 2.45, G + 4.375, { ry: Math.PI / 2, y0: G + 3.6, slope: -1.35 / 2.45 }); S.solid(-1.225, 0, 4.9, 2.45, G + 4.375, { ry: Math.PI / 2, y0: G + 3.6, slope: 1.35 / 2.45 });
    const side = i % 2 ? -1 : 1, x = side * 3.3, tilt = b.r(0.05, -0.05);
    b.box(x, -0.4, 1.25, 2.5, 1.45, { mat: 'stone', color: '#5f6770', ry: tilt, soft: 0.06 }); b.box(x, -0.4, 1.45, 2.7, 0.24, { y: 1.45, mat: 'stone', color: '#737b84', ry: tilt, soft: 0.05 }); // the chest and its lid: 1.7 m, and 2 m more to the eaves
    b.box(x + side * 0.05, 1.55, 1.05, 0.8, 0.8, { mat: 'stone', color: '#535a62', ry: tilt + b.r(0.3, -0.3), rz: b.r(0.06, -0.06), soft: 0.08 }); // a footstone, half sunk: the first step
    b.at('stone', new THREE.BoxGeometry(0.12, 0.05, 0.9), '#444b52', { x, y: 1.71, z: -0.4, ry: tilt }); b.at('stone', new THREE.BoxGeometry(0.5, 0.05, 0.12), '#444b52', { x, y: 1.71, z: -0.15, ry: tilt }); // the cross cut into the lid
  }, 4.6));

  // The heart of the grove: a ring of old stones round a bed of bare earth, and a light coming up out of it that belongs to nothing on this planet
  const grove = location('sprout');
  if (grove?.dir) {
    small('heart', grove.dir, anyTangent(grove.dir), [8, 8], (b) => {
      b.base = 0;
      b.drum(0, 0, 2.6, 0.1, { mat: 'stone', color: '#3b423f', sides: 28, solid: false }); b.drum(0, 0, 2.2, 0.13, { mat: 'wood', color: '#2a1d14', sides: 28, solid: false }); // a kerb, and the dark earth inside it
      b.at('glow', new THREE.CircleGeometry(0.62, 28).rotateX(-Math.PI / 2), '#b8ffc4', { x: 0, y: 0.15, z: 0 }, 2.6); b.at('glow', new THREE.TorusGeometry(0.95, 0.035, 6, 40).rotateX(Math.PI / 2), '#7dffa0', { x: 0, y: 0.15, z: 0 }, 1.8);
      b.at('glow', new THREE.TorusGeometry(1.6, 0.02, 6, 48).rotateX(Math.PI / 2), '#f3e38a', { x: 0, y: 0.145, z: 0 }, 1.2);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.at('glow', new THREE.BoxGeometry(0.03, 0.012, 0.5), i % 3 ? '#7dffa0' : '#f3e38a', { x: Math.sin(a) * 1.28, y: 0.145, z: Math.cos(a) * 1.28, ry: a }, 1.3); } // rays, like a seed drawn by a child
      for (let i = 0; i < 9; i++) { // nine stones, none of them straight, each with one line of light cut into it
        const a = (i / 9) * 6.283 + 0.2, r = 4.1 + b.r(0.3), h = 1.1 + b.r(1.2), x = Math.sin(a) * r, z = Math.cos(a) * r;
        b.box(x, z, 0.62, 0.42, h, { ry: a + b.r(0.3, -0.3), mat: 'stone', color: ['#4a5150', '#545b59', '#434a48'][i % 3], soft: 0.08 });
        b.at('glow', new THREE.BoxGeometry(0.05, h * 0.5, 0.02), '#7dffa0', { x: Math.sin(a) * (r - 0.23), y: h * 0.5, z: Math.cos(a) * (r - 0.23), ry: a }, 1.5);
      }
      for (let i = 0; i < 16; i++) { const a = b.r(6.283), r = b.r(2.2); b.at('glow', new THREE.SphereGeometry(0.025 + b.r(0.03), 8, 6), i % 4 ? '#b8ffc4' : '#fff3b0', { x: Math.sin(a) * r, y: 0.5 + b.r(3.6), z: Math.cos(a) * r }, 2.2); } // motes hanging in it
      b.lamp(0, 1.4, 0, '#8dffa8', 44); b.lamp(0, 4.5, 0, '#c9ffd2', 30);
    }, 6, 'The Heart of the Grove');
    // and the light itself: not a beam yet, only as much as a thing that is waiting gives off
    const m = column(grove.dir.clone().multiplyScalar(R + height(grove.dir) + 0.05), grove.dir, { height: 3.4, bottom: 0.74, top: 1.22, uTime: uniforms.uTime,
      paint: 'float breath = .76 + .15 * sin(uTime * 1.1); a = pow(max(1e-3, 1. - vY), 2.2) * breath * (.8 + .2 * sin(uTime * 2.3 - vY * 14.)) * .62; c = mix(vec3(1., .84, .42), vec3(.84, 1., .8), vY);' });
    m.renderOrder = 11; m.name = 'heartlight'; scene.add(m);
  }
  // Signposts: near the start, and on the edge of each place
  const post = (id, dir, to) => small(id, dir, anyTangent(dir), [512, 512], (b) => {
    b.drum(0, 0, 0.09, 1.2 + to.length * 0.44, { mat: 'wood', color: '#5d4029', sides: 8 });
    to.forEach((l, i) => {
      b.art('s' + i, 500, 76, (x, w, h) => label(`${l.name}  ${Math.round(dir.angleTo(l.dir) * R)} m`)(x, w, h));
      const a = -signedAngle(b.site.forward, flatten(l.dir.clone().sub(dir), dir), dir), y = 1.35 + i * 0.44, c = -a; // along the arm
      const ax = Math.sin(c), az = Math.cos(c);
      for (const k of [1, -1]) b.hang('s' + i, ax * 0.95 + az * 0.06 * k, y, az * 0.95 - ax * 0.06 * k, 1.9, 0.29, { ry: Math.atan2(az * k, -ax * k), lit: 0, back: k > 0 ? { mat: 'wood', color: '#4a3122' } : null, depth: 0.09 });
    });
  });
  const nearest = (d, n, skip) => locations.filter((l) => l !== skip).sort((p, q) => p.dir.angleTo(d) - q.dir.angleTo(d)).slice(0, n);
  const first = walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, -0.73), 9); post('post', first, nearest(SPAWN, 5));
  for (const l of locations) { const d = spot(l.dir, l.radius + 3, l.radius + 6, 1); if (d) post('post-' + l.id, d, nearest(l.dir, 3, l)); }

  // A light over each place in its own colour, thinning out to nothing under the logo that hangs above it
  const TALL = 36;
  const beams = locations.map((l) => {
    const color = new THREE.Color(BEACONS[l.id] || '#ffffff'), g = new THREE.CylinderGeometry(1.7, 0.35, TALL, 14, 1, true).translate(0, TALL / 2, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uColor: { value: color }, uSeen: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying float vY, vF; void main(){ vY = position.y / ${TALL}.; vec4 v = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * vec3(normal.x, 0., normal.z)); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 uColor; uniform float uTime, uSeen; varying float vY, vF; void main(){ float a = pow(max(vF, 1e-3), 2.) * (.1 + .9 * pow(max(0., 1. - vY), 1.6)) * (1. - smoothstep(.55, .97, vY)) * (.85 + .15 * sin(uTime * 1.3 + vY * 9.)) * uSeen; gl_FragColor = vec4(uColor * a * .5, 1.); }',
    }));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), l.dir); m.position.copy(l.dir).multiplyScalar(R + 9);
    // Additive light with no depth writes. Both sides can draw together.
    m.material.forceSinglePass = true; m.renderOrder = 11; scene.add(m);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: icons[l.id], transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
    sign.position.copy(l.dir).multiplyScalar(R + 9 + TALL + 4); sign.scale.setScalar(19); sign.renderOrder = 12; scene.add(sign);
    return { m, sign, dir: l.dir };
  });
  // Site vertices are baked in planet coordinates. Animate their uniforms only.
  for (const b of built) {
    // The footprint includes all entrances. Tall landmarks keep a little
    // more room for their silhouette than ground-level cover.
    const pad = b.site.radius + (b.site.radius > 16 ? 6 : 3);
    b.haze = Math.cos((60 + pad) / R);
    b.heavy = Math.cos((50 + pad) / R);
    // The top of a building rises into view before its footprint. Preserve
    // the whole primary venue, the greenhouse and the yards to the limb.
    b.skyline = Boolean(b.site.name || b.site.trail || b.site.radius >= 8);
    b.rim = Math.acos((R - 1.5) / (R + (b.site.radius > 16 ? 32 : 9))) + pad / R;
    b.group.updateMatrixWorld(true);
    b.group.matrixAutoUpdate = false;
    b.group.updateMatrixWorld = () => {};
  }
  const screens = sites.filter(s => BUILDERS[s.id]), visibleScreen = Math.cos(74 / R);
  let last = 0;
  return {
    sites, live, artwork, gates: built.flatMap((b) => b.gates),
    occlusion: createOcclusion(built),
    warm(draw) { // one frame with everything in it, so no shader is left to compile on the way
      for (const b of built) b.group.visible = true;
      const all = []; for (const b of built) b.group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; all.push(o); } });
      draw(); for (const o of all) o.frustumCulled = true;
    },
    update(time, dir, whole = null, emergency = false, high = 0) {
      const rim = whole === null ? 0 : Math.acos((R - 1.5) / (R + high));
      for (const b of built) {
        const cut = whole === null ? (emergency ? b.heavy : b.haze) :
          b.skyline ? Math.cos(rim + b.rim) : 1 - (92 * 92 - high * high) / (2 * R * (R + high));
        b.group.visible = dir.dot(b.center) > cut;
      }
      const altitudeFade = this.filming ? 0 : 1 - THREE.MathUtils.smoothstep(high, 32, 90);
      for (const b of beams) {
        const d = dir.angleTo(b.dir) * R;
        const far = altitudeFade * (1 - THREE.MathUtils.smoothstep(d, 170, 250));
        const seen = THREE.MathUtils.smoothstep(d, 34, 60) * far;
        b.m.visible = seen > 0;
        b.m.material.uniforms.uSeen.value = seen;
        b.sign.visible = far > 0;
        b.sign.material.opacity = .92 * far;
      }
      live.update(Math.min(0.1, time - last), screens.some(s => dir.dot(s.dir) > visibleScreen)); last = time;
    },
  };
}
