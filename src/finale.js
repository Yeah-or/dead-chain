// The ending. With a proof of life from every place Pip is given a seed, and
// the heart of the Sprout Grove is where it has to go. He never quite gets it
// there himself: he jumps, somebody has him by the legs, and the seed goes the
// last two metres on its own while everybody watches. Then the planet wakes up.
import { column } from './column.js';
import * as THREE from 'three';
import { R, walk, flatten, surfacePoint, anyTangent } from './sphere.js';
import { location } from './locations.js';
import { uniforms, NOISE } from './materials.js';
import { injective } from './sites/logos.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const ss = (x, a, b) => smoothstep(x, a, b);
// Value at t along [[t, value], …], easing between
const keys = (t, list) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, va] = list[i - 1], [b, vb] = list[i]; return lerp(va, vb, ss(t, a, b)); }
  return list.at(-1)[1];
};
const GRAB = 1.1, LAND = 2.3, RIM = 8.0, TIP = 9.0, BEAM = 9.5, WIDE = 15, AWAY = 20, HOME = 28, HEAL = 29.5, LOGO = 34, HERO = 41, END = 46;
// From the grab to the beam the world runs slow, and the seed with it: it is let go of, falls, bounces twice and rolls to a stop, all in
// the time those things take, slowed as everybody else is. Seconds of its own time for each part, and how fast it is going along the ground in each
const SLOW = 0.3854, FALL = 0.486, HOP = 0.333, SKIP = 0.14, ROLL = 1.7, PACE = [1, 0.72, 0.55, 0.45], GIRTH = 0.085, REST = 0.215;
const RUN = PACE[0] * FALL + PACE[1] * HOP + PACE[2] * SKIP + PACE[3] * ROLL / 2; // how far it gets, for a speed of 1
const CAST = 8, TRIGGER = 4.6; // metres from the heart: one jump too far
const FRIENDS = ['benny', 'nonja', 'ninjacat', 'xiii', 'kira', 'ninja', 'king', 'santa', 'anonDenim', 'blockPale'];

export function createFinale(scene, { pip, enemies, sound, camera, announce, dust, bloom, shake, world, onEnd, onWalk }) {
  const O = location('sprout').dir.clone().normalize();
  const a = new THREE.Vector3(), s = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(), here = { x: 0, z: 0 };
  // The stage: x metres from the heart towards where Pip came from, z metres to the side, y up
  const dirOf = (x, z, out = new THREE.Vector3()) => { const l = Math.hypot(x, z); return l < 1e-4 ? out.copy(O) : walk(O, t1.copy(a).multiplyScalar(x / l).addScaledVector(s, z / l), l, out); };
  const P = (x, y, z, out = new THREE.Vector3()) => surfacePoint(dirOf(x, z, t2), y, out);
  const floor = (x, z) => (Math.hypot(x, z) < 2.25 ? 0.13 : Math.hypot(x, z) < 2.6 ? 0.1 : 0);

  // --- The seed -----------------------------------------------------------
  const seed = new THREE.Group();
  { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, r = Math.sin(u * Math.PI) ** 0.75 * (0.62 + 0.38 * (1 - u)); pts.push(new THREE.Vector2(r * 0.085, (u - 0.5) * 0.26)); }
    const husk = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshStandardMaterial({ color: '#b8873c', roughness: 0.45, emissive: '#7dff7a', emissiveIntensity: 0.55 }));
    husk.castShadow = true;
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.007, 5, 20, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c8ffb0').multiplyScalar(2.4) })); seam.rotation.set(0, 0, Math.PI / 2); seam.scale.set(1.5, 1, 1);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(210,255,190,.9)'); grad.addColorStop(0.35, 'rgba(120,255,130,.35)'); grad.addColorStop(1, 'rgba(120,255,130,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); halo.scale.setScalar(0.42);
    seed.add(husk, seam, halo); seed.userData.halo = halo; }
  seed.visible = false; scene.add(seed);
  // Seen from anywhere on the planet once he has it: this is where it goes
  const beacon = column(surfacePoint(O, 0, new THREE.Vector3()), O, { height: 260, bottom: 0.9, top: 1.5, uTime: { value: 0 },
    paint: 'a = 1.5 * smoothstep(1., .82, vY) * smoothstep(0., .004, vY); c = vec3(.345, 1., .54);' });
  beacon.material.uniforms.uA.value = 0.2; beacon.visible = false; scene.add(beacon);

  // --- The beam -----------------------------------------------------------
  const beamU = { uTime: uniforms.uTime, uNoise: uniforms.uNoise, uOn: { value: 0 }, uCore: { value: 0 } };
  const beamMat = (core) => new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime, uOn; varying vec3 vP, vN, vV; ${NOISE}
      void main(){ float a = atan(vP.x, vP.z), h = vP.y;
        float streak = vnoise(vec3(a * 2.4, h * .05 - uTime * ${core ? '2.6' : '1.5'}, ${core ? '3.' : '9.'})), fine = vnoise(vec3(a * 7., h * .22 - uTime * 4., 1.));
        float face = pow(abs(dot(normalize(vN), vV)), ${core ? '.6' : '1.6'});
        float up = exp(-h * .0045) * smoothstep(0., 1.2, h + .3);
        vec3 c = mix(vec3(.18, 1., .36), vec3(.85, 1., .7), ${core ? '.75' : 'streak * .5'});
        float k = (${core ? '1.5' : '.5 + streak * .9 + fine * .5'}) * face * up * uOn;
        gl_FragColor = vec4(c * k * ${core ? '2.2' : '1.25'}, 1.); }`,
  });
  const beam = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 520, 28, 24, true).translate(0, 260, 0), beamMat(false)), core = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 520, 14, 8, true).translate(0, 260, 0), beamMat(true));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9dffb0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const glare = { p: surfacePoint(O, 2.3, new THREE.Vector3()), color: '#6dff8a', power: 0 }; // lent one of the world's lamps: a light of its own would have every surface on the planet compiled again the moment it came on
  beam.add(shaft, core, ring); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), O); surfacePoint(O, 0.1, beam.position); beam.visible = false; scene.add(beam);
  for (const m of [shaft, core, ring]) m.frustumCulled = false;

  // --- What they put up afterwards ----------------------------------------
  const town = new THREE.Group(); town.visible = false; scene.add(town);
  let logo = null, ropes = null;
  function raise() { // made the first time it is needed: nobody who never gets this far pays for it
    if (logo) return;
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const bg = g.createRadialGradient(256, 256, 30, 256, 256, 256); bg.addColorStop(0, '#152a6a'); bg.addColorStop(1, '#070b22'); g.fillStyle = bg; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
    injective(g, 256, 256, 400, '#ffffff'); g.globalCompositeOperation = 'source-atop';
    const grad = g.createLinearGradient(60, 60, 452, 452); grad.addColorStop(0, '#22e6ff'); grad.addColorStop(0.5, '#4d7dff'); grad.addColorStop(1, '#c45fff');
    g.globalCompositeOperation = 'source-over'; const mark = document.createElement('canvas'); mark.width = mark.height = 512; const mg = mark.getContext('2d'); injective(mg, 256, 256, 400, '#fff'); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = grad; mg.fillRect(0, 0, 512, 512);
    g.clearRect(0, 0, 512, 512); g.fillStyle = bg; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); g.drawImage(mark, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    logo = new THREE.Group();
    const face = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.2 }), rim = new THREE.MeshStandardMaterial({ color: '#d9c27a', roughness: 0.3, metalness: 0.85 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 64).rotateX(Math.PI / 2), [rim, face, face]); disc.position.y = 4.3; disc.castShadow = true;
    disc.geometry.attributes.uv.needsUpdate = true;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.2, 10, 72), rim); hoop.position.y = 4.3; hoop.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 0.9, 24), new THREE.MeshStandardMaterial({ color: '#cfc8b8', roughness: 0.8 })); foot.position.y = 0.45; foot.castShadow = foot.receiveShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 0.5, 16), rim); neck.position.y = 1.0;
    logo.add(disc, hoop, foot, neck); town.add(logo);
    ropes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6), 3)), new THREE.LineBasicMaterial({ color: '#e9dcae' })); ropes.frustumCulled = false; scene.add(ropes); ropes.visible = false;
  }

  // --- The panel at the very end -------------------------------------------
  const panel = document.getElementById('alive');
  document.getElementById('walk')?.addEventListener('click', () => { panel.hidden = true; document.getElementById('walk').blur(); onWalk?.(); });
  document.getElementById('anew')?.addEventListener('click', () => location.reload());

  const glow = scene.getObjectByName('heartlight');
  let phase = 'none', T = 0, d0 = 4, dGrab = 2.5, cast = [], catcher = null, runners = [], haulers = [], owners = [], beat = {}, flip = 1, bearing0 = 0, sent = 0, hold = 0;
  const once = (name, at, fn) => { if (!beat[name] && T >= at) { beat[name] = true; fn(); } };
  const basis = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), up0 = new THREE.Vector3(0, 1, 0);
  const pipAt = { x: 4, z: 0, alt: 0, pitch: 0, face: -1, turn: 0 }, seedAt = new THREE.Vector3(), cam = new THREE.Vector3(), look = new THREE.Vector3();
  let fov = 50, pace = 1, heal = 0;

  // An actor's place on the stage
  const put = (e, x, z, towards = null, alt = floor(x, z)) => { dirOf(x, z, e.up); e.exit.copy(e.up); e.alt = alt; e.at = { x, z }; if (towards) flatten(e.heading.copy(dirOf(towards[0], towards[1], t3)).sub(e.up), e.up); else flatten(e.heading.copy(O).sub(e.up), e.up); if (e.heading.lengthSq() < 1e-8) e.heading.copy(a).negate(); };
  const set = (e, pose, rate = 1, speed = 0, k = 0) => { Object.assign(e.cast, { pose, rate, speed, k }); };
  // Bearings between the standing stones, as angles off Pip's own line
  function gaps() { // the heart is laid out on anyTangent(O): stone i stands at i/9 of a turn + 0.2
    const F = anyTangent(O), Rt = t3.crossVectors(O, F), list = [];
    for (let i = 0; i < 9; i++) { const al = (i / 9) * 6.2832 + 0.2 + Math.PI / 9; t1.copy(Rt).multiplyScalar(Math.sin(al)).addScaledVector(F, Math.cos(al)); list.push(Math.atan2(t1.dot(s), t1.dot(a))); }
    return list.sort((p, n) => Math.abs(p) - Math.abs(n));
  }

  function begin(up) {
    flatten(a.copy(up).sub(O), O); if (a.lengthSq() < 1e-10) a.copy(anyTangent(O)); a.normalize(); s.crossVectors(O, a).normalize();
    { const g0 = gaps()[0], c = Math.cos(g0), n = Math.sin(g0); a.multiplyScalar(c).addScaledVector(s, n).normalize(); s.crossVectors(O, a).normalize(); } // down the nearest way in between two stones
    d0 = clamp(up.angleTo(O) * R, 4.1, TRIGGER); dGrab = d0 - 1.3; T = 0; if (glow) glow.visible = false; world.dim = 1; beat = {}; phase = 'play'; heal = 0; pace = 1;
    cast = enemies.stage(); while (cast.length > CAST) enemies.dismiss(cast.pop()); // there is room inside the stones for eight, and no more
    for (const who of FRIENDS) { if (cast.length >= CAST) break; if (cast.some((e) => e.who === who)) continue; const e = enemies.cast(who, dirOf(7, 0, t3), a); if (e) cast.push(e); }
    for (const e of cast) if (e.zombie === e.man) { e.size = Math.min(e.size, 1.35); e.zombie.rig.scale.setScalar(e.size); }
    catcher = cast.find((e) => e.zombie === e.man && e.who !== 'ninjacat') || cast[0];
    if (catcher) { catcher.size = 1.15; catcher.zombie.rig.scale.setScalar(1.15); }
    const g = gaps(), rest = cast.filter((e) => e !== catcher); // stones now stand at ±0.35, ±1.05, ±1.75, ±2.44 and 3.14 off his line
    runners = rest.filter((e) => e.zombie === e.man).slice(0, 2);
    const lane = (want) => g.reduce((best, th) => (Math.abs(th - want) < Math.abs(best - want) ? th : best), g[0]);
    runners.forEach((e, i) => { const th = lane(i ? 2.65 : -2.75); e.bearing = th; put(e, Math.cos(th) * 7.4, Math.sin(th) * 7.4); set(e, 'run', 0.16, 9); });
    // the rest are already inside the stones, all round him, and that is where they stop
    // each with his back to a gap between two stones, so that when the light puts him on his back he goes down through the gap and not through a stone;
    // and none of them between the camera and Pip
    const GAP = 0.698, spots = [[-1, 3.2], [-2, 3.2], [3, 3.2], [2, 3.2], [-3, 3.2]];
    rest.filter((e) => !runners.includes(e)).forEach((e, i) => { const [k, r] = spots[i % spots.length], th = k * GAP; put(e, Math.cos(th) * r, Math.sin(th) * r); set(e, 'run', 1, 0); });
    if (catcher) { put(catcher, d0 + 1.9, 0); set(catcher, 'run', 1, 9); }
    seed.visible = true; beacon.visible = false; raise();
    sound.play('wings', { gain: 0.9, rate: 0.7 });
    announce('');
  }

  function actors(dt) {
    // Whoever has him by the legs
    if (catcher && T < LOGO) {
      const e = catcher, reach = 1.6 * e.size, x = keys(T, [[0, d0 + 1.9], [0.6, d0 + 0.6 + reach * 0.3], [GRAB, dGrab + reach], [LAND, dGrab + 0.15 + reach * 0.96]]);
      put(e, x, 0, [0, 0], keys(T, [[0.7, floor(x, 0)], [GRAB, 0.72], [LAND, floor(x, 0)]]));
      if (T < 0.72) set(e, 'run', 1, 9); else set(e, 'grab', 1, 0);
      e.cast.pitch = T > HOME + 1 ? keys(T, [[HOME + 1, 1.5], [HOME + 2, 0]]) : keys(T, [[0.72, 0], [GRAB, 1.12], [LAND, 1.5]]);
      e.cast.lift = e.cast.pitch > 1.3 ? 0.2 * e.size : 0;
    }
    // The two who still think they can get there
    for (const e of runners) {
      if (T < BEAM) { const r = Math.max(1.9, 7.4 - 0.62 * T), c = Math.cos(e.bearing) * r, z = Math.sin(e.bearing) * r; put(e, c, z); set(e, 'run', 0.17, 9); e.zombie.lunge = ss(T, 6, 9); }
    }
    for (const e of cast) {
      if (e === catcher) continue;
      // Everybody else stops where he is
      if (!runners.includes(e) && T < BEAM) { if (T > 1.25 + (e.n % 5) * 0.12) set(e, 'shock'); }
      // The light goes through them and they go down
      if (T >= BEAM && T < HOME) { const hit = BEAM + 0.12 + Math.hypot(e.at.x, e.at.z) / 26; if (T > hit) { e.faint = Math.min(1, (e.faint || 0) + dt / 0.5); set(e, 'dance', 1, 0, 2); e.zombie.lunge = 0; } }
      if (T >= HOME && T < LOGO) { // up again, and not what they were
        const up = HOME + 0.3 + (e.n % 6) * 0.22;
        if (T > up) { e.faint = Math.max(0, (e.faint || 0) - dt / 0.7); if (T < HEAL + 1.6 + (e.n % 4) * 0.25) set(e, 'wonder', 1, 0, ss(T, up + 0.5, HEAL + 1.4)); else set(e, 'cheer'); }
      }
    }
    if (catcher && T >= HOME + 1 && T < LOGO) { if (T < HEAL + 1.8) set(catcher, 'wonder', 1, 0, ss(T, HOME + 1.5, HEAL + 1.4)); else set(catcher, 'cheer'); }
    once('mend', AWAY + 3, () => { for (const e of cast) e.zombie.mend?.(true); }); // while the camera is high over the planet: no wounds, no seams, no rags, on any of them
    once('haul', LOGO, () => { // hand over hand, six of them, one rope each
      haulers = cast.filter((e) => e.zombie === e.man).slice(0, 6); owners = cast.filter((e) => !haulers.includes(e));
      // all of them inside the stones, on the bare earth, where there is nothing to stand in: six on the ropes, the rest between them
      haulers.forEach((e, i) => { const th = [0.52, -0.52, 1.57, -1.57, 2.62, -2.62][i], r = 3.45; put(e, Math.cos(th) * r, Math.sin(th) * r); e.cast.pitch = e.cast.lift = 0; e.faint = 0; set(e, 'hoist'); });
      owners.forEach((e, i) => { const th = [1.05, -1.05, 2.1, -2.1, 3.14][i % 5], r = 3.3; put(e, Math.cos(th) * r, Math.sin(th) * r); e.cast.pitch = e.cast.lift = 0; e.faint = 0; set(e, 'cheer'); });
    });
    once('gather', HERO, () => { // all of them under it, and him in front
      const ARC = [[0.5, 3.35], [-0.5, 3.35], [0.95, 3.35], [-0.95, 3.35], [1.4, 3.35], [-1.4, 3.35], [1.85, 3.35], [-1.85, 3.35], [0.3, 2.55], [-0.3, 2.55]]; // an arc round the foot of it, a body's width apart, clear of the stones
      cast.forEach((e, i) => { const [th, r] = ARC[i % ARC.length]; put(e, Math.cos(th) * r, Math.sin(th) * r, [9, 0]); set(e, 'cheer'); e.cast.pitch = e.cast.lift = 0; e.faint = 0; });
    });
  }

  function props(dt) {
    // The seed. Carried; let go of at the grab; then it falls, bounces twice and rolls, turning exactly as far as it travels, to a stop on the edge of the light.
    // It hangs there, rocks, and goes in
    const x0 = dGrab - 1.15, far = x0 - 0.655, v = far / RUN;
    let x, y, spin = 0, loose = 1;
    if (T < GRAB) { x = keys(T, [[0, d0 - 0.5], [0.6, d0 - 1.45], [GRAB, x0]]); y = keys(T, [[0, 0.62], [0.6, 0.62], [0.9, 1.0], [GRAB, 0.95]]) + floor(x, 0); loose = 0; }
    else {
      let t = Math.min((T - GRAB) * SLOW, FALL + HOP + SKIP + ROLL), d = 0, h = 0;
      loose = ss(t, 0, 0.3);
      const air = (span, pace, up, from) => { const u = Math.min(t, span); d += v * pace * u; spin += (v * pace * u * 0.55) / GIRTH; if (t < span) h = from + up * u - 4.9 * u * u; t -= u; return t <= 0; };
      if (!air(FALL, PACE[0], 0.6, 0.95 + 0.13 - REST) && !air(HOP, PACE[1], 4.9 * HOP, 0) && !air(SKIP, PACE[2], 4.9 * SKIP, 0)) { const u = t / ROLL, run = v * PACE[3] * ROLL * (u - u * u / 2); d += run; spin += run / GIRTH; h = 0; }
      x = x0 - d; y = REST + Math.max(0, h);
      if (T >= RIM && T < TIP) { const u = (T - RIM) / (TIP - RIM), rock = 0.2 * Math.sin(u * 13) * (1 - u) + 0.35 * u * u; x -= rock * GIRTH; spin += rock; } // on the edge: forward, back, forward
      if (T >= TIP) { const u = clamp((T - TIP) / (BEAM - TIP), 0, 1), e = u * u, go = 0.35 * GIRTH + (0.625 - 0.12) * e; x = 0.655 - go; spin += go / GIRTH; y = lerp(REST, 0.04, ss(u, 0.2, 1)); }
    }
    const z = 0.05 * ((x0 - x) / far) ** 2 * (T < GRAB ? 0 : 1); // it does not roll quite straight
    P(x, y, z, seedAt); seed.position.copy(seedAt);
    // lying on its side, turning about its length the way it is going; out of his hands it comes upright and tumbles over into that
    basis.makeBasis(t1.copy(O), t2.copy(s), t3.copy(a).negate()); seed.quaternion.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(up0, -spin));
    if (loose < 1) { basis.makeBasis(t1.copy(s), t2.copy(O), t3.copy(a)); q2.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(X, 0.3)); seed.quaternion.slerp(q2, 1 - loose); }
    seed.visible = T < BEAM + 0.05; seed.userData.halo.scale.setScalar(0.42 + 0.3 * ss(T, RIM, TIP) + 0.06 * Math.sin(T * 9));
    once('b1', GRAB + FALL / SLOW, () => { sound.play('slab', { gain: 0.5, rate: 2.2 }); }); once('b2', GRAB + (FALL + HOP) / SLOW, () => sound.play('slab', { gain: 0.35, rate: 2.5 })); once('b3', GRAB + (FALL + HOP + SKIP) / SLOW, () => sound.play('slab', { gain: 0.22, rate: 2.8 }));
    once('in', TIP + 0.3, () => sound.play('bell', { gain: 0.9, rate: 1.4 }));

    // The beam
    if (T >= BEAM) {
      const t = T - BEAM, r = (t < 0.5 ? lerp(0.1, 1.5, ss(t, 0, 0.5)) : lerp(1.5, 1.0, ss(t, 0.5, 1.6))) * lerp(1, 0.42, ss(T, WIDE, AWAY)) * (1 - ss(T, LOGO - 3, LOGO - 0.4));
      beam.visible = r > 0.001; shaft.scale.set(r, Math.min(1, t * 1.6), r); core.scale.set(r, Math.min(1, t * 2.2), r);
      beamU.uOn.value = ss(t, 0, 0.25); ring.scale.setScalar(1 + t * 34); ring.material.opacity = 0.9 * (1 - ss(t, 0.3, 2.6)); ring.visible = t < 2.7;
      glare.power = (t < 0.4 ? 260 * ss(t, 0, 0.4) : lerp(260, 40, ss(t, 0.4, 3))) * lerp(1, 0.15, ss(T, WIDE, AWAY)) * (1 - ss(T, LOGO - 3, LOGO - 0.4)); world.flare = glare.power > 0.5 ? glare : null;
      once('beam', BEAM, () => { sound.play('quake'); sound.play('gate', { rate: 0.6 }); sound.play('notes', { gain: 1, rate: 0.8 }); shake(0.55); bloom(O); });
      once('beam2', BEAM + 0.5, () => { sound.play('wings', { gain: 1, rate: 0.5 }); shake(0.3); });
    }
    heal = ss(T, HEAL, HEAL + 1.6); uniforms.uHeal.value = heal;
    world.dim = keys(T, [[0, 1], [0.4, 0.14], [BEAM, 0.14], [BEAM + 0.5, 0.5], [WIDE, 0.3]]); // the lamps in the heart would wash the whole thing out
    once('heal', HEAL, () => { sound.play('notes', { gain: 0.9, rate: 1.5 }); sound.play('chirp'); });
    // The sign goes up out of the ground, on six ropes
    if (T >= LOGO - 0.5) {
      town.visible = true; const up = ss(T, LOGO + 0.4, LOGO + 5.6), y = lerp(-8.4, 0.12, up) + (up < 1 ? Math.sin(T * 9) * 0.03 * (1 - up) : 0);
      surfacePoint(O, 0, town.position); basis.makeBasis(s, O, a); town.quaternion.setFromRotationMatrix(basis); logo.position.y = y; logo.rotation.y = 0;
      const p = ropes.geometry.attributes.position; ropes.visible = T < LOGO + 5.9 && haulers.length > 0;
      haulers.forEach((e, i) => { P(0, y + 7.4, 0, t3); p.setXYZ(i * 2, t3.x, t3.y, t3.z); surfacePoint(e.up, e.alt + 1.5 * e.size, t3).addScaledVector(e.heading, 0.4 * e.size); p.setXYZ(i * 2 + 1, t3.x, t3.y, t3.z); });
      p.needsUpdate = true;
      once('up', LOGO + 5.6, () => { sound.play('land', { gain: 1, rate: 0.7 }); shake(0.3); sound.music?.(true); });
    }
  }

  // Pip: runs, jumps, is caught, lies there, and in the end stands up
  function hero() {
    const lie = 0.33, x = keys(T, [[0, d0], [0.6, d0 - 0.95], [GRAB, dGrab], [LAND, dGrab + 0.1]]);
    pipAt.x = x; pipAt.z = 0;
    pipAt.alt = floor(x, 0) + keys(T, [[0.6, 0], [0.85, 0.8], [GRAB, 0.86], [LAND, lie]]);
    pipAt.pitch = keys(T, [[0.6, 0], [0.9, 0.85], [GRAB, 1.15], [LAND, 1.22]]);
    pipAt.face = -1; pipAt.turn = 0; pipAt.speed = T < 0.6 ? 9 : 0; pipAt.air = T > 0.6 && T < LAND;
    if (T > HOME + 0.6) { const k = ss(T, HOME + 0.6, HOME + 1.8); pipAt.pitch = 1.22 * (1 - k); pipAt.alt = floor(x, 0) + lie * (1 - k) + Math.sin(k * Math.PI) * 0.35; pipAt.turn = Math.PI * ss(T, HOME + 2, HOME + 3); }
    if (T >= HERO) { pipAt.x = 4.7; pipAt.z = 0; pipAt.alt = 0; pipAt.pitch = 0; pipAt.turn = Math.PI; }
    const g = pip.gear;
    g.reach = T > HOME + 0.6 ? 1 - ss(T, HOME + 0.6, HOME + 1.2) : 1; g.dance = T > HEAL + 1.5 ? ss(T, HEAL + 1.5, HEAL + 2.2) : 0;
    if (T < GRAB) g.to.set(0, 1.05 + 0.5 * ss(T, 0.6, 1), 0.72); else g.to.set(0.05 * Math.sin(T * 5), 1.62, 0.5 + 0.06 * Math.sin(T * 3)); // on his face, one arm still out after it
  }

  // Where the camera stands for each part of it
  const SHOTS = [
    [GRAB + 1.25, (u) => { P(d0 - 1.9 - 0.3 * u, 0.8 + 0.15 * u, 2.05, cam); P(lerp(d0 - 0.5, dGrab + 0.2, ss(T, 0, GRAB)), 0.7, 0, look); fov = 62 - 8 * ss(T, 0.8, GRAB + 1); }],
    [4.3, (u) => { P(0.75 - 0.1 * u, 0.36, 1.9 - 0.15 * u, cam); look.copy(seedAt).lerp(P(dGrab, 0.4, 0, t3), 0.22); fov = 38; }],
    [5.5, (u) => { P(0.7, 0.5, 0.95 - 0.4 * u, cam); P(4.0, 1.1, -1.2, look); fov = 64; }],
    [6.7, (u) => { P(dGrab - 2.6 + 0.1 * u, 0.3, 0.85, cam); P(dGrab - 0.95, 0.5, 0, look); fov = 40; }],
    [BEAM - 0.02, (u) => { P(2.0 - 0.35 * u, 1.0 - 0.25 * u, 1.5 - 0.1 * u, cam); look.copy(seedAt).lerp(P(0, 0.15, 0, t3), 0.5); fov = 32 - 6 * u; }],
    [WIDE, (u) => { const e = ss(u, 0, 1); P(lerp(4.2, 7.5, e), lerp(1.0, 4.5, e), lerp(5.6, 7.4, e), cam); P(0, lerp(1.2, 16, ss(u, 0.02, 0.75)), 0, look); fov = 60; }],
    [AWAY, (u) => { const th = 0.6 + 0.5 * u, r = lerp(30, 70, u); P(Math.cos(th) * r, lerp(30, 86, u), Math.sin(th) * r, cam); P(0, 6, 0, look); fov = 55; }],
    // up and away until the whole planet is in the picture, and the green going round it
    [HOME, (u) => { const e = ss(u, 0, 0.9), th = 1.1 + 0.45 * u; P(Math.cos(th) * lerp(70, 215, e), lerp(86, 470, e), Math.sin(th) * lerp(70, 215, e), cam); P(0, 6, 0, look).multiplyScalar(1 - 0.92 * e); fov = 55 - 5 * e; }],
    [LOGO, (u) => { const th = 1.0 - 0.7 * u; P(1.9 * Math.cos(th), 1.2 + 0.2 * u, 1.9 * Math.sin(th), cam); P(3.3, 0.85, -0.6, look); fov = 62; }],
    [HERO, (u) => { P(7.4 + 0.8 * u, 2.9 + 0.5 * u, 1.3 - 1.0 * u, cam); P(0.6, lerp(1.3, 3.6, ss(u, 0.05, 0.85)), 0, look); fov = 62; }], // from over the tops of the stones, so that the ones hauling are seen and not a wall
    [1e9, (u) => { const k = ss(u, 0, 1); P(8.3 - 0.7 * k, 3.1 - 0.3 * k, 0.5 - 0.5 * k, cam); P(1.2, 2.5 + 0.3 * k, 0, look); fov = 60; }],
  ];
  const upNow = O;

  return {
    get armed() { return phase === 'seed'; },
    get on() { return phase === 'play'; },
    get after() { return phase === 'after'; },
    get pace() { return pace; },
    get pip() { return pipAt; },
    get heart() { return O; },
    get time() { return T; },
    get exposure() { return phase === 'play' ? keys(T, [[0, 1], [BEAM, 1], [BEAM + 0.25, 0.7], [BEAM + 1.5, 0.9], [WIDE, 1]]) : 1; }, // the heart is bright and the camera is nearly in it
    get focus() { return upNow; }, // the part of the planet the camera is over
    get target() { return look; },
    // All twelve: here is the seed
    arm() { if (phase !== 'none') return; phase = 'seed'; seed.visible = beacon.visible = true; sent = 0; sound.play('bell', { gain: 0.8, rate: 1.2 }); announce('The seed. Plant it in the heart of the Sprout Grove', 'deed'); },
    // How hard they press: nothing far away, everything at the edge of the wood
    pressure(up) { return phase === 'seed' ? ss(70 - up.angleTo(O) * R, 0, 58) : 0; },
    // After Pip is placed, every frame he carries it: in both hands, held out in front
    carry(dt, up, busy, time) {
      if (phase !== 'seed') return false;
      beacon.material.uniforms.uA.value = 0.16 + 0.07 * Math.sin(time * 2.2);
      pip.root.updateMatrixWorld(); seed.position.copy(pip.root.localToWorld(t1.set(0, 1.02 + 0.03 * Math.sin(time * 3), 0.74)));
      seed.quaternion.copy(pip.root.quaternion).multiply(q.setFromAxisAngle(X, 0.35)); seed.userData.halo.scale.setScalar(0.42 + 0.05 * Math.sin(time * 5));
      if (!busy) { pip.gear.reach = 1; pip.gear.to.set(0, 0.98, 0.7); hold = 1; } else if (hold) { hold = 0; }
      return up.angleTo(O) * R < TRIGGER;
    },
    begin,
    // One step of the scene. Returns what is left of ordinary time for everybody in it
    update(dt, time) {
      T += dt;
      pace = T < 0.95 ? 1 : T < BEAM ? lerp(1, SLOW, ss(T, 0.95, 1.25)) : lerp(SLOW, 1, ss(T, BEAM, BEAM + 0.8));
      flip = 1;
      hero(); actors(dt); props(dt);
      once('slow', 0.95, () => sound.play('wings', { gain: 0.8, rate: 0.45 }));
      once('grab', GRAB, () => { sound.play('caught', { rate: 0.7 }); shake(0.2); });
      once('words', HERO + 1.2, () => { panel.hidden = false; document.getElementById('walk')?.focus(); });
      if (T >= END && phase === 'play') { phase = 'after'; pip.gear.reach = 0; onEnd?.(); }
      // which shot
      let from = 0;
      for (const [until, fn] of SHOTS) { if (T < until) { const span = Math.min(until, END + 4) - from; fn(clamp((T - from) / span, 0, 1)); break; } from = until; }
      return pace;
    },
    // Where Pip stands on the stage, for main to put him there
    where(up, heading) { dirOf(pipAt.x, pipAt.z, up); flatten(heading.copy(a).multiplyScalar(pipAt.face), up).normalize(); if (pipAt.turn) heading.applyAxisAngle(up, pipAt.turn); return pipAt; },
    // The camera, after main has done its own
    shoot(cameraUp) {
      camera.position.copy(cam); camera.up.copy(cameraUp.copy(upNow)); camera.lookAt(look);
      if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    // The village stays, and so do they: who is where, for after
    get cast() { return cast; },
    // Everything the ending brings out is shown to the graphics card once while loading, so none of it is met for the first time in the middle of the film
    warm(draw) {
      raise(); const all = [seed, beacon, beam, town, ropes], was = all.map((o) => o.visible), meshes = [];
      for (const o of all) { o.visible = true; o.traverse((m) => { if (m.frustumCulled) { m.frustumCulled = false; meshes.push(m); } }); }
      beamU.uOn.value = 1; draw(); beamU.uOn.value = 0;
      all.forEach((o, i) => { o.visible = was[i]; }); for (const m of meshes) m.frustumCulled = true;
    },
    reset() { if (phase === 'seed') { seed.visible = beacon.visible = true; } },
  };
}
