// Builds the themed places, the red gates and signposts out among the graves,
// and the lights that show from far away where there is something to find.
import { column } from '../column.js';
import * as THREE from 'three';
import { R, SPAWN, height, walk, anyTangent, flatten, signedAngle } from '../sphere.js';
import { uniforms } from '../materials.js';
import { Build, torii, label, fit, GOTHIC, SLIM } from './kit.js';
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
  // The board at the start: the whole planet on it, him in the middle, and every place where it really is
  { const ahead = anyTangent(SPAWN), spot = walk(walk(SPAWN, ahead, 10.5), ahead.clone().applyAxisAngle(SPAWN, Math.PI / 2), 5.5), back = flatten(SPAWN.clone().sub(spot), spot);
    small('board-start', spot, back, [1536, 1100], (b) => {
      b.art('map', 1500, 1060, (x, w, h) => {
        x.fillStyle = '#0b1220'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8e2d0'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
        fit(x, 'WHERE EVERYTHING IS', w / 2, 92, w * 0.8, 74, `700 %px ${GOTHIC}`, '#e8e2d0', 'center'); fit(x, 'Up is straight ahead of you. Follow the beam of the same colour', w / 2, 140, w * 0.8, 32, `500 %px ${SLIM}`, '#9fb0c8', 'center');
        const cx = w / 2, cy = 610, far = Math.max(...locations.filter((l) => l.dir).map((l) => SPAWN.angleTo(l.dir) * R)), S = 1, px0 = (m) => 425 * Math.sqrt(m / far); // near things spread out, far things drawn in
        for (const r of [100, 200, 300, 400, 500, 600]) { if (r > far + 40) break; x.strokeStyle = 'rgba(159,176,200,.22)'; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, px0(r) * 1.55, px0(r), 0, 0, 7); x.stroke(); fit(x, `${r} m`, cx + 6, cy - px0(r) + 26, 90, 22, `500 %px ${SLIM}`, 'rgba(159,176,200,.6)'); }
        const places = locations.filter((l) => l.dir).map((l) => { const a = signedAngle(ahead, flatten(l.dir.clone().sub(SPAWN), SPAWN), SPAWN), m = SPAWN.angleTo(l.dir) * R; return { l, m, px: cx - Math.sin(a) * px0(m) * 1.55, py: cy - Math.cos(a) * px0(m) * S }; }).sort((p, q) => q.m - p.m);
        for (const { l, m, px, py } of places) {
          const col = BEACONS[l.id] || '#7dffa0'; x.strokeStyle = col; x.globalAlpha = 0.35; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(px, py); x.stroke(); x.globalAlpha = 1;
          x.fillStyle = '#0b1220'; x.beginPath(); x.arc(px, py, 46, 0, 7); x.fill(); x.strokeStyle = col; x.lineWidth = 5; x.stroke(); x.drawImage(emblem(l.id, col).image, px - 58, py - 58, 116, 116);
          x.lineWidth = 7; x.strokeStyle = '#0b1220'; x.font = `700 34px ${SLIM}`; x.textAlign = 'center'; const t = `${l.name.replace('Times Square, 42 St Station', '42 St Station').replace('Canary Capital at Nasdaq', 'Canary Capital')}  ${Math.round(m)} m`; x.strokeText(t, px, py + 80); x.fillStyle = '#f2eee0'; x.fillText(t, px, py + 80);
        }
        x.fillStyle = '#7dffa0'; x.strokeStyle = '#0b1220'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx, cy - 30); x.lineTo(cx + 20, cy + 22); x.lineTo(cx, cy + 10); x.lineTo(cx - 20, cy + 22); x.closePath(); x.fill(); x.stroke(); fit(x, 'YOU', cx, cy + 58, 120, 30, `700 %px ${SLIM}`, '#7dffa0', 'center');
      });
      b.hang('map', 0, 4.1, 0, 8.4, 5.94, { lit: 1.25, back: { mat: 'wood', color: '#2a1d14' }, depth: 0.16 });
      for (const k of [-1, 1]) b.box(k * 3.6, -0.12, 0.26, 0.26, 7.3, { mat: 'wood', color: '#3a281b' });
      b.box(0, -0.12, 9, 0.3, 0.26, { y: 7.2, mat: 'wood', color: '#3a281b', solid: false }); for (const k of [-1, 0, 1]) b.lamp(k * 3, 7.6, 1.6, '#ffe2b0', 30);
    }, 6, ''); }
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
    const m = column(grove.dir.clone().multiplyScalar(R + height(grove.dir) + 0.05), grove.dir, { height: 11, bottom: 0.6, top: 1.7, uTime: uniforms.uTime,
      paint: 'float breath = .7 + .3 * sin(uTime * 1.1); a = pow(max(1e-3, 1. - vY), 2.2) * breath * (.8 + .2 * sin(uTime * 2.3 - vY * 14.)) * .95; c = mix(vec3(.45, 1., .6), vec3(1., .95, .6), vY);' });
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
  const first = walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, 0.5), 9); post('post', first, nearest(SPAWN, 5));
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
    m.frustumCulled = false; m.renderOrder = 11; scene.add(m);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblem(l.id, color), transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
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
    b.group.updateMatrixWorld(true);
    b.group.matrixAutoUpdate = false;
    b.group.updateMatrixWorld = () => {};
  }
  const screens = sites.filter(s => BUILDERS[s.id]), visibleScreen = Math.cos(74 / R);
  let last = 0;
  return {
    sites, live, gates: built.flatMap((b) => b.gates),
    warm(draw) { // one frame with everything in it, so no shader is left to compile on the way
      for (const b of built) b.group.visible = true;
      const all = []; for (const b of built) b.group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; all.push(o); } });
      draw(); for (const o of all) o.frustumCulled = true;
    },
    update(time, dir, whole = null, emergency = false, high = 0) {
      for (const b of built) b.group.visible =
        (high < 72 || b.site.radius >= (high > 92 ? 20 : 8)) &&
        dir.dot(b.center) > (whole ?? (emergency ? b.heavy : b.haze));
      const altitudeFade = 1 - THREE.MathUtils.smoothstep(high, 32, 90);
      for (const b of beams) { const d = dir.angleTo(b.dir) * R; b.m.visible = d < 250 && altitudeFade > 0; const far = altitudeFade * (1 - THREE.MathUtils.smoothstep(d, 170, 250)); b.m.material.uniforms.uSeen.value = THREE.MathUtils.smoothstep(d, 34, 60) * far; b.sign.visible = b.m.visible; b.sign.material.opacity = 0.92 * far; }
      live.update(Math.min(0.1, time - last), screens.some(s => dir.dot(s.dir) > visibleScreen)); last = time;
    },
  };
}
