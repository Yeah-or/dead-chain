// Builds the themed places, the red gates and signposts out among the graves,
// and the lights that show from far away where there is something to find.
import * as THREE from 'three';
import { R, SPAWN, height, walk, anyTangent, flatten, signedAngle } from '../sphere.js';
import { uniforms } from '../materials.js';
import { Build, torii, label } from './kit.js';
import { createLive } from './live.js';
import { metro, timesSquare, wallStreet, canary } from './city.js';
import { helix, choice, hydro, talis, room } from './defi.js';
import { zen, shrine, pagoda } from './japan.js';
import { park } from './parks.js';
import { PARKS } from '../locations.js';
import { lounge } from './lounge.js';
import { emblem } from './emblems.js';
import { sproutWood, CLUTTER, BARRIERS } from './wild.js';

const BUILDERS = { lounge, metro, 'times-square': timesSquare, 'wall-street': wallStreet, canary, helix, choice, hydro, talis, room, zen, shrine, pagoda };
export const BEACONS = { lounge: '#c44dff', metro: '#4d7dff', 'times-square': '#a06aff', 'wall-street': '#4ad07a', canary: '#ffd21f', helix: '#5ab4ee', choice: '#fbbf12', hydro: '#f07f2e', talis: '#e9f5e0', room: '#ff4fa8', zen: '#ffd08a', shrine: '#ff4a2a', pagoda: '#ff7a4a' };

export function createSites(scene, locations, api) {
  const live = createLive();
  const built = [], sites = [];
  for (const l of locations) {
    const b = BUILDERS[l.id](l, api);
    if (b.wells) b.wells.forEach((w, i) => { // open the ground above the stairs
      const d = b.site.at(w.x, w.z), q = new THREE.Quaternion().setFromUnitVectors(b.site.dir, d), x = b.site.right.clone().applyQuaternion(q), z = b.site.forward.clone().applyQuaternion(q);
      uniforms.uWells.value[i].makeBasis(x.multiplyScalar(w.hw), d.clone().multiplyScalar(3), z.multiplyScalar(w.hd)).setPosition(d.clone().multiplyScalar(R)).invert();
    });
    for (const p of b.site.pools) { // and a round one above the water
      const d = b.site.at(p.x, p.z), q = new THREE.Quaternion().setFromUnitVectors(b.site.dir, d), w = p.r + 0.3;
      uniforms.uPool.value.makeBasis(b.site.right.clone().applyQuaternion(q).multiplyScalar(w), d.clone().multiplyScalar(4), b.site.forward.clone().applyQuaternion(q).multiplyScalar(w)).setPosition(d.clone().multiplyScalar(R)).invert();
    }
    const f = b.finish(scene, live); built.push(f); sites.push(f.site);
  }
  for (const p of PARKS) { const f = park(p, api).finish(scene, live); built.push(f); sites.push(f.site); } // yards for climbing
  // Small things out among the graves, on whatever ground there is
  const small = (id, dir, forward, sheet, fn, radius = 5, name = '') => {
    const b = new Build({ id, name, dir, radius }, api, { sheet });
    b.site.forward = forward.clone(); b.site.right = new THREE.Vector3().crossVectors(dir, forward); b.base = height(dir) - 0.12;
    fn(b); if (!id.startsWith('park')) for (const s of b.site.solids) if (s.y0 < 1) api.block(b.site.at(s.x, s.z), s.hw, s.y1);
    built.push(b.finish(scene, live)); api.claim(dir, radius / 2);
    if (id.startsWith('park')) sites.push(built[built.length - 1].site); // something to climb: it has floors and edges of its own
  };
  const spot = (from, min, max, r) => { for (let i = 0; i < 60; i++) { const a = api.rand() * 6.283, d = walk(from, anyTangent(from).applyAxisAngle(from, a), min + api.rand() * (max - min)); if (api.free(d, r)) return d; } return null; };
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
  // Nobody simply runs up to Helix or to Hydro: there is a ring of things in the way, to be gone over
  for (const id of ['hydro', 'helix']) { const s = sites.find((o) => o.id === id); if (!s) continue; const t = anyTangent(s.dir);
    for (let i = 0, n = 0; i < 40 && n < 13; i++) { const a = i * 0.471 + api.rand() * 0.2, d = walk(s.dir, t.clone().applyAxisAngle(s.dir, a), s.radius + 6 + (i % 3) * 4.5 + api.rand() * 2); if (!api.free(d, 3.6)) continue; n++; small(`park-thing-${id}${i}`, d, flatten(s.dir.clone().sub(d), d), [8, 8], BARRIERS[i % BARRIERS.length], 4.5); } }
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
  const first = walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, 0.5), 9); post('post', first, nearest(SPAWN, 5));
  for (const l of locations) { const d = spot(l.dir, l.radius + 3, l.radius + 6, 1); if (d) post('post-' + l.id, d, nearest(l.dir, 3, l)); }

  // A light over each place in its own colour, thinning out to nothing under the logo that hangs above it
  const TALL = 36;
  const beams = locations.map((l) => {
    const color = new THREE.Color(BEACONS[l.id] || '#ffffff'), g = new THREE.CylinderGeometry(1.7, 0.35, TALL, 14, 1, true).translate(0, TALL / 2, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uColor: { value: color }, uSeen: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying float vY, vF; void main(){ vY = position.y / ${TALL}.; vec4 v = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * vec3(normal.x, 0., normal.z)); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 uColor; uniform float uTime, uSeen; varying float vY, vF; void main(){ float a = pow(vF, 2.) * (.1 + .9 * pow(max(0., 1. - vY), 1.6)) * (1. - smoothstep(.55, .97, vY)) * (.85 + .15 * sin(uTime * 1.3 + vY * 9.)) * uSeen; gl_FragColor = vec4(uColor * a * .5, 1.); }',
    }));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), l.dir); m.position.copy(l.dir).multiplyScalar(R + 9);
    m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblem(l.id, color), transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
    sign.position.copy(l.dir).multiplyScalar(R + 9 + TALL + 4); sign.scale.setScalar(19); sign.renderOrder = 12; scene.add(sign);
    return { m, sign, dir: l.dir };
  });
  let last = 0;
  return {
    sites, live, gates: built.flatMap((b) => b.gates),
    warm(draw) { // one frame with everything in it, so no shader is left to compile on the way
      for (const b of built) b.group.visible = true;
      const all = []; for (const b of built) b.group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; all.push(o); } });
      draw(); for (const o of all) o.frustumCulled = true;
    },
    update(time, dir, lean = 0) {
      for (const b of built) b.group.visible = dir.dot(b.center) > (lean ? b.near : b.reach);
      for (const b of beams) { const d = dir.angleTo(b.dir) * R; b.m.visible = d < 250; const far = 1 - THREE.MathUtils.smoothstep(d, 170, 250); b.m.material.uniforms.uSeen.value = THREE.MathUtils.smoothstep(d, 34, 60) * far; b.sign.visible = b.m.visible; b.sign.material.opacity = 0.92 * far; }
      live.update(Math.min(0.1, time - last), sites.some((s) => dir.dot(s.dir) > Math.cos(70 / R))); last = time;
    },
  };
}
