// The ending. With a proof of life from every place Pip is given a seed, and
// the heart of the Sprout Grove is where it has to go. He never quite gets it
// there himself: he jumps, somebody has him by the legs, and the seed goes the
// last two metres on its own while everybody watches. Then the planet wakes up.
import { column } from './column.js';
import * as THREE from 'three';
import { R, walk, flatten, surfacePoint, anyTangent } from './sphere.js';
import { globeFov } from './skyline.js';
import { location as venue } from './locations.js';
import { createBloom, impacts, makeRopes, pulseRing, seedFlight, setWave } from './finale-effects.js';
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
const GRAB = 1.1, LAND = 2.3, RIM = 8, TIP = 9, PLANT = 9.55, BEAM = 11.2;
const WIDE = 15, AWAY = 20, HOME = 28, HEAL = 29.5, LOGO = 34, HERO = 41, END = 46;
const SLOW = .385, TILT = .82, HAND_Y = 1.42, HAND_Z = .82;
const CAST = 8, TRIGGER = 4.6; // metres from the heart: one jump too far
const FRIENDS = ['benny', 'nonja', 'ninjacat', 'xiii', 'kira', 'ninja', 'king', 'santa', 'anonDenim', 'blockPale'];

export function createFinale(scene, { pip, enemies, sound, camera, announce, dust, bloom, shake, world, onEnd, onWalk }) {
  const O = venue('sprout').dir.clone().normalize(), triggerDot = Math.cos(TRIGGER / R);
  const a = new THREE.Vector3(), s = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3();
  // The stage: x metres from the heart towards where Pip came from, z metres to the side, y up
  const dirOf = (x, z, out = new THREE.Vector3()) => { const l = Math.hypot(x, z); return l < 1e-4 ? out.copy(O) : walk(O, t1.copy(a).multiplyScalar(x / l).addScaledVector(s, z / l), l, out); };
  const P = (x, y, z, out = new THREE.Vector3()) => surfacePoint(dirOf(x, z, t2), y, out);
  const floor = (x, z) => (Math.hypot(x, z) < 2.2 ? 0.13 : Math.hypot(x, z) < 2.6 ? 0.1 : 0);

  // --- The seed -----------------------------------------------------------
  const seed = new THREE.Group();
  { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, r = Math.sin(u * Math.PI) ** 0.75 * (0.62 + 0.38 * (1 - u)); pts.push(new THREE.Vector2(r * 0.085, (u - 0.5) * 0.26)); }
    const husk = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshStandardMaterial({ color: '#b8873c', roughness: 0.45, emissive: '#7dff7a', emissiveIntensity: 0.55 }));
    husk.castShadow = true;
    const seam = new THREE.Group(), lining = new THREE.MeshBasicMaterial({ color: new THREE.Color('#c8ffb0').multiplyScalar(2) });
    for (const side of [-1, 1]) {
      const edge = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(side * p.x, p.y, 0)));
      seam.add(new THREE.Mesh(new THREE.TubeGeometry(edge, 18, .0045, 5, false), lining));
    }
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(210,255,190,.9)'); grad.addColorStop(0.35, 'rgba(120,255,130,.35)'); grad.addColorStop(1, 'rgba(120,255,130,0)'); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); halo.scale.setScalar(0.42);
    seed.add(husk, seam, halo); seed.userData.halo = halo; }
  seed.name = 'Last seed';
  seed.visible = false; scene.add(seed);
  const first = createBloom(), flight = {};
  surfacePoint(O, .15, first.root.position); scene.add(first.root);
  // Seen from anywhere on the planet once he has it: this is where it goes
  const beacon = column(surfacePoint(O, 0, new THREE.Vector3()), O, { height: 260, bottom: 0.9, top: 1.5, uTime: { value: 0 },
    paint: 'a = 1.5 * (1. - smoothstep(.82, 1., vY)) * smoothstep(0., .004, vY); c = vec3(.345, 1., .54);' });
  beacon.material.uniforms.uA.value = 0.2; beacon.visible = false; scene.add(beacon);

  // --- The beam -----------------------------------------------------------
  const beamU = { uTime: uniforms.uTime, uNoise: uniforms.uNoise, uOn: { value: 0 } };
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
  const ring = pulseRing(), wave = pulseRing();
  const glare = { p: surfacePoint(O, 2.3, new THREE.Vector3()), color: '#6dff8a', power: 0 }; // lent one of the world's lamps: a light of its own would have every surface on the planet compiled again the moment it came on
  beam.add(shaft, core, ring, wave); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), O); surfacePoint(O, 0, beam.position); beam.visible = false; scene.add(beam);
  for (const m of [shaft, core, ring]) m.frustumCulled = false;

  // --- What they put up afterwards ----------------------------------------
  const town = new THREE.Group(); town.visible = false; scene.add(town);
  const { ropes, attach } = makeRopes(6); scene.add(ropes);
  let logo = null;
  function raise() {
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
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.72, 1.08, .9, 24), new THREE.MeshStandardMaterial({ color: '#cfc8b8', roughness: 0.8 })); foot.position.y = 0.45; foot.castShadow = foot.receiveShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 0.5, 16), rim); neck.position.y = 1.0;
    logo.add(disc, hoop, foot, neck); town.add(logo);
    logo.position.z = -1.12; // the seedling grows just in front of the plinth
  }

  // --- The panel at the very end -------------------------------------------
  const panel = document.getElementById('alive');
  document.getElementById('walk')?.addEventListener('click', () => { panel.hidden = true; document.getElementById('walk').blur(); onWalk?.(); });
  document.getElementById('anew')?.addEventListener('click', () => location.reload());

  const glow = scene.getObjectByName('heartlight');
  let phase = 'none', T = 0, d0 = 4, dGrab = 2.5, cast = [], catcher = null, runners = [], haulers = [], beat = {}, hold = 0;
  const once = (name, at, fn) => { if (!beat[name] && T >= at) { beat[name] = true; fn(); } };
  const basis = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), up0 = new THREE.Vector3(0, 1, 0);
  const pipAt = { x: 4, z: 0, alt: 0, pitch: 0, face: -1, turn: 0, mood: { joy: 0, fear: 0, ouch: 0 } }, seedAt = new THREE.Vector3(), cam = new THREE.Vector3(), look = new THREE.Vector3();
  const size = pip.root.scale.x;
  const palm = size * (HAND_Y * Math.sin(TILT) + HAND_Z * Math.cos(TILT));
  const lift = .95 - size * (HAND_Y * Math.cos(TILT) - HAND_Z * Math.sin(TILT));
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let fov = 50, pace = 1, slack = 0;

  // An actor's place on the stage
  const put = (e, x, z, towards = null, alt = floor(x, z)) => { dirOf(x, z, e.up); e.exit.copy(e.up); e.alt = alt; e.at ??= {}; e.at.x = x; e.at.z = z; if (towards) flatten(e.heading.copy(dirOf(towards[0], towards[1], t3)).sub(e.up), e.up); else flatten(e.heading.copy(O).sub(e.up), e.up); if (e.heading.lengthSq() < 1e-8) e.heading.copy(a).negate(); };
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
    d0 = clamp(up.angleTo(O) * R, 4.1, TRIGGER); dGrab = d0 - 1.3; T = 0; if (glow) glow.visible = false; world.dim = 1; beat = {}; phase = 'play'; pace = 1;
    first.root.quaternion.setFromRotationMatrix(basis.makeBasis(s, O, a));
    pip.gear.sling = pip.gear.draw = pip.gear.roll = pip.gear.ball = 0;
    pip.gear.aim = null;
    // Keep the nearest pursuers, with room for at least three two-legged
    // actors to complete the leap and the rescue even after an animal wave.
    cast = enemies.stage().sort((x, y) => y.up.dot(O) - x.up.dot(O));
    let beasts = 0;
    cast = cast.filter(e => {
      if (e.zombie === e.man || ++beasts <= 2) return true;
      enemies.dismiss(e); return false;
    });
    while (cast.length > CAST) enemies.dismiss(cast.pop());
    for (const who of FRIENDS) { if (cast.length >= CAST) break; if (cast.some((e) => e.who === who)) continue; const e = enemies.cast(who, dirOf(7, 0, t3), a); if (e) cast.push(e); }
    for (const e of cast) { e.size = Math.min(e.size, 1.25); e.zombie.rig.scale.setScalar(e.size); }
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
    sound.music?.(false); sound.play('wings', { gain: 0.9, rate: 0.7 });
    announce('');
  }

  function actors() {
    // Whoever has him by the legs
    if (catcher && T < LOGO - 1.3) {
      const e = catcher, reach = 1.6 * e.size, x = keys(T, [[0, d0 + 1.9], [0.6, d0 + 0.6 + reach * 0.3], [GRAB, dGrab + reach], [LAND, dGrab + 0.15 + reach * 0.96]]);
      put(e, x, 0, [0, 0], keys(T, [[0.7, floor(x, 0)], [GRAB, 0.72], [LAND, floor(x, 0)]]));
      if (T < 0.72) set(e, 'run', 1, 9); else set(e, 'grab', 1, 0);
      e.cast.pitch = T > HOME + 1 ? keys(T, [[HOME + 1, 1.24], [HOME + 2, 0]]) : keys(T, [[0.72, 0], [GRAB, 1.12], [LAND, 1.24]]);
      e.cast.lift = .23 * e.size * ss(e.cast.pitch, 1.12, 1.24);
    }
    // The two who still think they can get there
    for (const e of runners) {
      if (T < BEAM) { const r = Math.max(1.9, 7.4 - 0.62 * T), c = Math.cos(e.bearing) * r, z = Math.sin(e.bearing) * r; put(e, c, z); set(e, r > 1.9 ? 'run' : 'shock', .17, r > 1.9 ? 9 : 0); e.zombie.lunge = ss(T, 6, 9); }
    }
    for (const e of cast) {
      if (e === catcher) continue;
      // Everybody else stops where he is
      if (!runners.includes(e) && T < BEAM) { if (T > 1.25 + (e.n % 5) * 0.12) set(e, 'shock'); }
      // The light goes through them and they go down
      if (T >= BEAM && T < HOME) { const hit = BEAM + Math.hypot(e.at.x, e.at.z) / 26; if (T > hit) { e.faint = ss(T, hit, hit + .58); e.cast.lift = .22 * e.size * e.faint; set(e, 'dance', 1, 0, 2); e.zombie.lunge = 0; } }
      if (T >= HOME && T < LOGO) { // up again, and not what they were
        const up = HOME + 0.3 + (e.n % 6) * 0.22;
        if (T > up) { e.faint = 1 - ss(T, up, up + .87); e.cast.lift = .22 * e.size * e.faint; if (T < HEAL + 1.6 + (e.n % 4) * 0.25) set(e, 'wonder', 1, 0, ss(T, up + 0.5, HEAL + 1.4)); else set(e, 'cheer'); }
      }
    }
    if (catcher && T >= HOME + 1 && T < LOGO) { if (T < HEAL + 1.8) set(catcher, 'wonder', 1, 0, ss(T, HOME + 1.5, HEAL + 1.4)); else set(catcher, 'cheer'); }
    once('mend', AWAY + 3, () => { for (const e of cast) e.zombie.mend?.(true); }); // while the camera is high over the planet: no wounds, no seams, no rags, on any of them
    // Keep their order around the ring so they do not pass through one
    // another on their way to the ropes or to the final portrait.
    once('haul', LOGO - 1.3, () => {
      cast.sort((left, right) => Math.atan2(left.at.z, left.at.x) - Math.atan2(right.at.z, right.at.x));
      haulers = cast.filter(e => e.zombie === e.man).slice(0, 6);
      cast.forEach((e, i) => {
        e.from = Math.atan2(e.at.z, e.at.x);
        e.to = (i + .5 - cast.length / 2) * Math.PI * 2 / cast.length;
        e.radius = Math.hypot(e.at.x, e.at.z);
        e.cast.pitch = e.cast.lift = e.faint = 0;
      });
    });
    if (T >= LOGO - 1.3) {
      const together = ss(T, HERO - 1.65, HERO + .55), gather = ss(T, LOGO - 1.3, LOGO + .4);
      cast.forEach((e, i) => {
        const angle = lerp(lerp(e.from, e.to, gather), (i - (cast.length - 1) / 2) * .47, together);
        const r = lerp(e.radius, 3.35, gather);
        put(e, Math.cos(angle) * r, Math.sin(angle) * r);
        // Turn at the end rather than swapping poses in the wide shot.
        e.heading.applyAxisAngle(e.up, (angle > 0 ? 1 : -1) * (Math.PI - Math.abs(angle)) * together);
        const moving = gather < 1 || (together > 0 && together < 1);
        set(e, moving ? 'run' : !together && haulers.includes(e) ? 'hoist' : 'cheer', 1, moving ? 2.4 : 0);
      });
    }
  }

  function props() {
    const x0 = dGrab - palm;
    const progress = (T - GRAB) / (RIM - GRAB);
    if (T < PLANT) {
      seedFlight(x0, progress, flight);
      const u = ss(T, RIM, TIP), tip = clamp((T - TIP) / (PLANT - TIP), 0, 1);
      const rock = .19 * Math.sin(u * 12) * (1 - u) + .32 * u * u;
      const go = rock * .073 + .548 * tip * tip;
      P(flight.x - go, lerp(flight.y, .073, ss(tip, .23, 1)), flight.z, seedAt);
      seed.position.copy(seedAt);
      // A positive turn about the lateral axis rolls towards the heart.
      basis.makeBasis(O, s, t3.copy(a).negate());
      seed.quaternion.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(up0, flight.spin + go / .073));
      if (flight.loose < 1) {
        basis.makeBasis(t1.copy(s).negate(), O, t3.copy(a).negate());
        q2.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(X, TILT + .35));
        seed.quaternion.slerp(q2, 1 - flight.loose);
      }
      seed.scale.setScalar(1 - .88 * ss(tip, .55, 1));
      seed.userData.halo.scale.setScalar(.42 + .3 * u + .06 * Math.sin(T * 9));
    }
    seed.visible = T < PLANT;
    first.update(T - PLANT, ss(T, LOGO + .4, LOGO + 5.6));
    impacts.forEach((p, i) => once('tap' + i, lerp(GRAB, RIM, p), () => {
      sound.play('slab', { gain: .42 * .7 ** i, rate: 2.2 + i * .3 });
    }));
    once('in', TIP + .3, () => sound.play('bell', { gain: .72, rate: 1.4 }));
    once('grow', PLANT + .12, () => sound.play('unfurl', { rate: .68, gain: 1.1 }));

    // The beam
    if (T >= BEAM) {
      const t = T - BEAM, r = (t < 0.5 ? lerp(0.1, 1.5, ss(t, 0, 0.5)) : lerp(1.5, 1.0, ss(t, 0.5, 1.6))) * lerp(1, 0.42, ss(T, WIDE, AWAY)) * (1 - ss(T, LOGO - 3, LOGO - 0.4));
      beam.visible = r > .001;
      shaft.visible = core.visible = beam.visible;
      shaft.scale.set(r, Math.max(.0001, Math.min(1, t * 1.6)), r);
      core.scale.set(r, Math.max(.0001, Math.min(1, t * 2.2)), r);
      beamU.uOn.value = ss(t, 0, .25);
      // The first front reaches each actor exactly when they fall. The wider
      // second front rides the same expanding latitude as the spring shader.
      setWave(ring, 26 * t, 1 - ss(t, .3, 2.25));
      setWave(wave, uniforms.uLifeR.value, ss(t, .5, 1.2) * (1 - ss(T, HOME - 1, HOME)));
      glare.power = (t < 0.4 ? 260 * ss(t, 0, 0.4) : lerp(260, 40, ss(t, 0.4, 3))) * lerp(1, 0.15, ss(T, WIDE, AWAY)) * (1 - ss(T, LOGO - 3, LOGO - 0.4)); world.flare = glare.power > 0.5 ? glare : null;
      once('beam', BEAM, () => { sound.play('quake'); sound.play('gate', { rate: 0.6 }); sound.play('notes', { gain: 1, rate: 0.8 }); shake(0.55); bloom(O); });
      once('beam2', BEAM + 0.5, () => { sound.play('wings', { gain: 1, rate: 0.5 }); shake(0.3); });
    }
    uniforms.uHeal.value = ss(T, HEAL, HEAL + 1.6);
    world.dim = keys(T, [[0, 1], [0.4, 0.14], [BEAM, 0.14], [BEAM + 0.5, 0.5], [WIDE, 0.3]]); // the lamps in the heart would wash the whole thing out
    once('heal', HEAL, () => { sound.play('notes', { gain: 0.9, rate: 1.5 }); sound.play('chirp'); });
    // The sign goes up out of the ground, on six ropes
    if (T >= LOGO - 0.5) {
      const rise = ss(T, LOGO + .4, LOGO + 5.6);
      const load = Math.sin(rise * Math.PI);
      const settled = Math.max(0, T - LOGO - 5.6);
      town.visible = true;
      surfacePoint(O, 0, town.position); basis.makeBasis(s, O, a);
      town.quaternion.setFromRotationMatrix(basis);
      // Slightly uneven pulls, then a single settling bounce at the stop.
      logo.position.y = lerp(-8.4, .12, rise) + .074 * Math.sin(T * 8) * load + .075 * Math.sin(17 * settled) * Math.exp(-6 * settled);
      slack = .045 + .37 * (1 - ss(T, LOGO + .4, LOGO + 1.2)) + .65 * ss(T, LOGO + 5.3, LOGO + 5.85);
      ropes.visible = T > LOGO + .45 && T < LOGO + 5.85 && haulers.length > 0;
      for (let i = 0; i < 5; i++) once('pull' + i, LOGO + .69 + i, () => sound.play('rope', { gain: .66, rate: .72 + i * .07 }));
      once('up', LOGO + 5.6, () => { sound.play('land', { gain: 1, rate: 0.7 }); shake(0.3); sound.music?.(true); });
    }
  }

  // Pip: runs, jumps, is caught, lies there, and in the end stands up
  function hero() {
    const leap = clamp((T - .53) / (GRAB - .53), 0, 1);
    const fall = clamp((T - GRAB) / (LAND - GRAB), 0, 1);
    const recover = ss(T, HOME + .5, HOME + 1.85);
    const stepOut = ss(T, LOGO - 2.6, LOGO - 1.5);
    const x = d0 - 1.3 * (1 - (1 - Math.min(T / GRAB, 1)) ** 1.4) + .1 * fall;
    const breath = Math.sin(3.4 * T) * .015 * ss(T, LAND, LAND + 1);
    // The grab arrests his forward motion. Vertical motion continues through
    // the landing, a short recoil and a weight shift onto his hands.
    const recoil = T > LAND ? .085 * Math.max(0, Math.sin((T - LAND) * 13)) * Math.exp(-6 * (T - LAND)) : 0;
    const lie = .33 + breath;
    pipAt.x = lerp(x, 4.72, stepOut); pipAt.z = 0;
    pipAt.alt = lift * leap * (2 - leap) + (lie - lift) * fall * fall + recoil;
    pipAt.alt = pipAt.alt * (1 - recover) + .18 * Math.sin(recover * Math.PI);
    pipAt.pitch = (TILT * ss(leap, 0, 1) + .44 * fall + breath - recoil) * (1 - recover);
    pipAt.face = -1; pipAt.turn = Math.PI * ss(T, HOME + 2.1, HOME + 3.1);
    pipAt.speed = T < .53 ? 4.2 : stepOut > 0 && stepOut < 1 ? 2.65 : 0;
    pipAt.air = T > .53 && T < LAND;
    const g = pip.gear;
    g.reach = 1 - ss(T, HOME + .6, HOME + 1.3);
    g.dance = ss(T, HERO - .8, HERO + .6);
    const strain = ss(T, GRAB, GRAB + .36);
    g.to.set(0, lerp(lerp(.98, HAND_Y, leap), 1.57, strain), lerp(lerp(.7, HAND_Z, leap), .46 + breath, strain));
    pipAt.mood.fear = (1 - ss(T, GRAB + .3, LAND)) * .85;
    pipAt.mood.ouch = ss(T, LAND - .12, LAND) * (1 - ss(T, LAND + .2, LAND + 1));
    pipAt.mood.joy = ss(T, HEAL, HEAL + 2.1) * .85;
  }

  // Straight cuts on impacts, with one uninterrupted crane from the circle
  // to orbit. Pull focus from the tumbling seed to Pip and back to the soil.
  const SHOTS = [
    [LAND, u => {
      P(d0 - 1.3 - .7 * u, .96 - .26 * u, 2.55, cam);
      P(pipAt.x - .13, .58 + pipAt.alt * .7, 0, look);
      fov = 60 - 11 * u;
    }],
    [4.8, u => {
      P(1.35 - .46 * u, .41 - .12 * u, 1.49 - .18 * u, cam);
      look.copy(seedAt).lerp(P(dGrab, .38, 0, t3), .09); fov = 38 - 6 * u;
    }],
    [6.35, u => {
      P(.86 + .19 * u, .55 - .12 * u, 1.32, cam);
      P(dGrab - .47, .59, 0, look); fov = 49 - 4 * u;
    }],
    [PLANT, u => {
      const push = ss(u, 0, 1);
      P(1.74 - .85 * push, .89 - .29 * push, 1.44 - .66 * push, cam);
      look.copy(seedAt).lerp(P(0, .17, 0, t3), .32); fov = 35 - 4 * push;
    }],
    [BEAM, u => {
      const open = ss(u, .08, 1);
      P(.89 + .91 * open, .6 + .33 * open, .78 - .28 * open, cam);
      P(.06, .14 + .6 * open, 0, look); fov = 31 + 21 * open;
    }],
    [WIDE, u => {
      const e = ss(u, 0, 1);
      // Climb through the clearing before travelling over the giant leaves.
      P(lerp(4.9, 5.2, e), lerp(3.7, 11, e), 3.9, cam);
      P(0, lerp(.9, 3.4, e), 0, look); fov = 63 - 6 * e;
    }],
    [AWAY, u => {
      const th = .6435 + .43 * u, r = 6.5 + 63.5 * u * u;
      P(Math.cos(th) * r, 11 + 75 * u * u, Math.sin(th) * r, cam);
      P(0, lerp(3.4, 6, ss(u, 0, 1)), 0, look); fov = 57;
    }],
    [HOME, u => {
      // Match the previous shot's outgoing velocity, coast to an orbital
      // reveal, then stay on the whole sphere for a beat.
      const e = u * (.65 + u * (1.7 - 1.35 * u)), th = 1.0735 + .68 * u * (1 - .5 * u);
      const r = 70 + 145 * u * (1.4 + u * (.2 - .6 * u)), high = 86 + 384 * e;
      P(Math.cos(th) * r, high, Math.sin(th) * r, cam);
      P(0, 6, 0, look).multiplyScalar(1 - ss(u, 0, .86));
      fov = 57 - 9 * ss(u, 0, .95);
    }],
    [LOGO - 1.5, u => {
      const th = .98 - .65 * u;
      P(1.74 * Math.cos(th), 1.05 + .32 * u, 1.74 * Math.sin(th), cam);
      P(3.28, .73 + .23 * u, -.21, look); fov = 61;
    }],
    [HERO, u => {
      const crane = ss(u, .18, .8);
      P(8.2 + 2.6 * crane, 4.7 + .7 * crane, 2.2 - 1.9 * u, cam);
      P(.6, lerp(1.15, 3.25, crane), 0, look); fov = 59;
    }],
    [Infinity, u => {
      const push = ss(u, 0, 1);
      P(11.4 - .45 * push, 3.55 - .23 * push, .5 * (1 - push), cam);
      P(.8, 2.64 - .13 * push, 0, look); fov = 62 - push;
    }],
  ];
  const upNow = O;

  return {
    get armed() { return phase === 'seed'; },
    get on() { return phase === 'play'; },
    get after() { return phase === 'after'; },
    get holdShot() { return phase === 'after' && !panel.hidden; },
    get pace() { return pace; },
    get pip() { return pipAt; },
    get heart() { return O; },
    get time() { return T; },
    get exposure() { return phase === 'play' ? keys(T, [[0, 1], [BEAM, 1], [BEAM + 0.25, 0.7], [BEAM + 1.5, 0.9], [WIDE, 1]]) : 1; }, // the heart is bright and the camera is nearly in it
    get focus() { return upNow; }, // the part of the planet the camera is over
    get target() { return look; },
    // All twelve: here is the seed
    arm() { if (phase !== 'none') return; phase = 'seed'; seed.visible = beacon.visible = true; sound.play('bell', { gain: 0.8, rate: 1.2 }); announce('The seed. Plant it in the heart of the Sprout Grove', 'deed'); },
    // How hard they press: nothing far away, everything at the edge of the wood
    pressure(up) { return phase === 'seed' ? ss(70 - up.angleTo(O) * R, 0, 58) : 0; },
    // After Pip is placed, every frame he carries it: in both hands, held out in front
    carry(dt, up, busy, time) {
      if (phase !== 'seed') return false;
      beacon.material.uniforms.uA.value = 0.16 + 0.07 * Math.sin(time * 2.2);
      seed.position.copy(pip.root.localToWorld(t1.set(0, 1.02 + 0.03 * Math.sin(time * 3), 0.74)));
      seed.quaternion.copy(pip.root.quaternion).multiply(q.setFromAxisAngle(X, 0.35)); seed.userData.halo.scale.setScalar(0.42 + 0.05 * Math.sin(time * 5));
      if (!busy) { pip.gear.reach = 1; pip.gear.to.set(0, 0.98, 0.7); hold = 1; } else if (hold) { pip.gear.reach = hold = 0; }
      return !busy && up.dot(O) > triggerDot;
    },
    begin,
    // One step of the scene. Returns what is left of ordinary time for everybody in it
    update(dt, time) {
      T += dt;
      pace = T < 0.95 ? 1 : T < BEAM ? lerp(1, SLOW, ss(T, 0.95, 1.25)) : lerp(SLOW, 1, ss(T, BEAM, BEAM + 0.8));
      hero(); actors(); props();
      once('leap', .53, () => { dust(5, .52, '#c0cff2'); sound.play('jump', { rate: .82 }); });
      once('land', LAND, () => { dust(7, .67, '#ac9481'); sound.play('land', { gain: .95, rate: .78 }); });
      once('hush', RIM, () => sound.play('breath', { gain: .55, rate: .76 }));
      once('sky', WIDE + 1, () => sound.play('gate', { gain: .72, rate: .5 }));
      once('earth', AWAY + 1.4, () => sound.play('bell', { gain: .63, rate: .74 }));
      once('dawn', HOME, () => sound.play('chirp', { gain: 1.6, rate: .81 }));
      once('slow', 0.95, () => sound.play('wings', { gain: 0.8, rate: 0.45 }));
      once('grab', GRAB, () => { sound.play('caught', { rate: 0.7 }); shake(0.2); });
      once('words', END, () => { panel.hidden = false; document.getElementById('walk')?.focus(); });
      if (T >= END && phase === 'play') { phase = 'after'; pip.gear.reach = pip.gear.dance = 0; onEnd?.(); }
      // which shot
      let from = 0;
      for (const [until, fn] of SHOTS) { if (T < until) { const span = Math.min(until, END) - from; fn(clamp((T - from) / span, 0, 1)); break; } from = until; }
      return pace;
    },
    // Where Pip stands on the stage, for main to put him there
    where(up, heading) { dirOf(pipAt.x, pipAt.z, up); flatten(heading.copy(a).multiplyScalar(pipAt.face), up).normalize(); if (pipAt.turn) heading.applyAxisAngle(up, pipAt.turn); return pipAt; },
    // The camera, after main has done its own
    shoot(cameraUp) {
      if (T < GRAB) {
        // Match the exact pose after main has applied the root transform.
        seed.position.copy(pip.root.localToWorld(t1.copy(pip.gear.to)));
        seed.quaternion.copy(pip.root.quaternion).multiply(q.setFromAxisAngle(X, .35));
      }
      attach(haulers, logo, O, slack);
      camera.position.copy(cam);
      if (!calm) {
        const kick = (at, amount) => T >= at ? amount * Math.exp(-7 * (T - at)) * Math.sin((T - at) * 34) : 0;
        camera.position.addScaledVector(O, kick(GRAB, .065) + kick(LAND, .052) + kick(BEAM, .22) + kick(LOGO + 5.6, .12));
      }
      // Keep the full globe and the group inside narrow portrait frames.
      const widen = T >= WIDE && T < HOME ? lerp(15, 22, ss(T, WIDE, AWAY + 1)) : 15;
      let angle = fov + widen * ss(1 - camera.aspect, 0, .51);
      if (T > AWAY && T < HOME) {
        // Center the planet before the orbital hold. Ease towards the final
        // envelope early so the zoom never snaps when the disc fits.
        const endFov = globeFov(R + 468, camera.aspect);
        angle += ss(T, AWAY, HOME - 1.2) * Math.max(0, endFov - 48 - 22 * ss(1 - camera.aspect, 0, .51));
      }
      camera.up.copy(cameraUp.copy(upNow)); camera.lookAt(look);
      if (Math.abs(camera.fov - angle) > 0.02) { camera.fov = angle; camera.updateProjectionMatrix(); }
    },
    // The village stays, and so do they: who is where, for after
    get cast() { return cast; },
    // Everything the ending brings out is shown to the graphics card once while loading, so none of it is met for the first time in the middle of the film
    warm(draw) {
      raise(); const all = [seed, beacon, beam, ring, wave, town, ropes, first.root, ...first.root.children], was = all.map((o) => o.visible), meshes = [];
      for (const o of all) { o.visible = true; o.traverse((m) => { if (m.frustumCulled) { m.frustumCulled = false; meshes.push(m); } }); }
      beamU.uOn.value = 1; draw(); beamU.uOn.value = 0;
      all.forEach((o, i) => { o.visible = was[i]; }); for (const m of meshes) m.frustumCulled = true;
    },
    reset() { if (phase === 'seed') { seed.visible = beacon.visible = true; } },
  };
}
