// The ending. With a proof of life from every place Pip is given a seed, and
// the heart of the Sprout Grove is where it has to go. He never quite gets it
// there himself: he jumps, somebody has him by the legs, and the seed goes the
// last two metres on its own while everybody watches. Then the planet wakes up.
import { column } from './column.js';
import * as THREE from 'three';
import { R, walk, flatten, surfacePoint, anyTangent } from './sphere.js';
import { globeFov } from './skyline.js';
import { createOrbitalSky } from './orbit-sky.js';
import { location as venue } from './locations.js';
import { createBloom, DROP_HEIGHT, impacts, pulseRing, seedFlight, setWave, SPROUT_HEIGHT, SPROUT_RADIUS } from './finale-effects.js';
import { createVictoryFlag, hoist, pull } from './victory-flag.js';
import { createFarewell } from './farewell.js';
import { FRACTURE_TIME } from './stone-break.js';
import { uniforms, NOISE } from './materials.js';
import { finalPack, LEAP, GRAB, RELEASE, LAND, PLANT, BEAM, WIDE, AWAY, HOME, HEAL, HERO, REST, END } from './last-chase.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const ss = (x, a, b) => smoothstep(x, a, b);
// Value at t along [[t, value], …], easing between
const keys = (t, list) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, va] = list[i - 1], [b, vb] = list[i]; return lerp(va, vb, ss(t, a, b)); }
  return list.at(-1)[1];
};
const SLOW = .21, TILT = .62, HAND_Y = .93, HAND_Z = .91;
const TRIGGER = 4.6;
// A recognisable pair of leaves must be above the soil before the inscription cracks.
const CRACK = PLANT + 1.03, BREAK = CRACK + FRACTURE_TIME, RELEASE_X = 3.08;
const shootGrowth = t => ss(t, BEAM + .04, WIDE - .72);

export function createFinale(scene, { pip, enemies, sound, camera, announce, dust, bloom, shake, world, onEnd, onWalk }) {
  const O = venue('sprout').dir.clone().normalize(), triggerDot = Math.cos(TRIGGER / R);
  const a = new THREE.Vector3(), s = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3();
  // The stage: x metres from the heart towards where Pip came from, z metres to the side, y up
  const dirOf = (x, z, out = new THREE.Vector3()) => { const l = Math.hypot(x, z); return l < 1e-4 ? out.copy(O) : walk(O, t1.copy(a).multiplyScalar(x / l).addScaledVector(s, z / l), l, out); };
  const P = (x, y, z, out = new THREE.Vector3()) => surfacePoint(dirOf(x, z, t2), y, out);
  // The crane follows the stem, independent of the hills under the camera.
  const crane = (radius, angle, height) => cam.copy(O).multiplyScalar(R + height)
    .addScaledVector(a, radius * Math.cos(angle)).addScaledVector(s, radius * Math.sin(angle));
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
  const flag = createVictoryFlag(pip, first.root);
  const farewell = createFarewell(pip);
  const space = createOrbitalSky(world.sky);
  scene.add(flag.root, farewell.root, space.root);
  // The route and compass lead to the clearing. The warm marker reaches
  // just over the trees at a distance and rests on the soil up close.
  const beacon = column(surfacePoint(O, 0, new THREE.Vector3()), O, { height: 16, bottom: .83, top: .49, uTime: uniforms.uTime,
    paint: 'a = (1. - smoothstep(.22, 1., vY)) * smoothstep(0., .04, vY); c = vec3(1., .85, .44);' });
  beacon.name = 'Grove guide';
  beacon.material.uniforms.uA.value = 0.15; beacon.visible = false; scene.add(beacon);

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
        vec3 c = mix(vec3(.015, 1., .23), vec3(.63, 1., .53), ${core ? '.68' : 'streak * .33'});
        float k = (${core ? '1.5' : '.5 + streak * .9 + fine * .5'}) * face * up * uOn;
        gl_FragColor = vec4(c * k * ${core ? '2.2' : '1.25'}, 1.); }`,
  });
  const beam = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 520, 28, 24, true).translate(0, 260, 0), beamMat(false)), core = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 520, 14, 8, true).translate(0, 260, 0), beamMat(true));
  const ring = pulseRing(), wave = pulseRing();
  beam.name = 'Spring beam';
  const glare = { p: surfacePoint(O, 2.3, new THREE.Vector3()), color: '#6dff8a', power: 0 }; // lent one of the world's lamps: a light of its own would have every surface on the planet compiled again the moment it came on
  beam.add(shaft, core, ring, wave); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), O); surfacePoint(O, 0, beam.position); beam.visible = false; scene.add(beam);
  for (const m of [shaft, core, ring]) m.frustumCulled = false;

  // --- The panel at the very end -------------------------------------------
  const panel = document.getElementById('alive');
  document.getElementById('walk')?.addEventListener('click', () => { flag.release(); farewell.root.visible = false; world.dim = 1; panel.hidden = true; document.getElementById('walk').blur(); onWalk?.(); });
  document.getElementById('anew')?.addEventListener('click', () => location.reload());

  const glow = scene.getObjectByName('heartlight');
  let phase = 'none', T = 0, d0 = 4, enterZ = 0, enterY = 0, pack, beat = {}, hold = 0;
  const once = (name, at, fn) => { if (!beat[name] && T >= at) { beat[name] = true; fn(); } };
  const basis = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), up0 = new THREE.Vector3(0, 1, 0);
  const pipAt = { x: 4, z: 0, alt: 0, pitch: 0, face: -1, mood: { joy: 0, fear: 0, ouch: 0 } }, seedAt = new THREE.Vector3(), cam = new THREE.Vector3(), look = new THREE.Vector3();
  const size = pip.root.scale.x;
  const palm = size * (HAND_Y * Math.sin(TILT) + HAND_Z * Math.cos(TILT));
  const lift = DROP_HEIGHT - size * (HAND_Y * Math.cos(TILT) - HAND_Z * Math.sin(TILT));
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let fov = 50, pace = 1;

  function placeActor(e, x, z, focusX, focusZ, alt = floor(x, z)) {
    dirOf(x, z, e.up);
    e.exit.copy(e.up);
    e.alt = alt;
    e.at ??= {};
    e.at.x = x;
    e.at.z = z;
    flatten(e.heading.copy(dirOf(focusX, focusZ, t3)).sub(e.up), e.up);
    if (e.heading.lengthSq() < 1e-8) e.heading.copy(a).negate();
  }
  // Bearings between the standing stones, as angles off Pip's own line
  function gaps() { // the heart is laid out on anyTangent(O): stone i stands at i/9 of a turn + 0.2
    const F = anyTangent(O), Rt = t3.crossVectors(O, F), list = [];
    for (let i = 0; i < 9; i++) { const al = (i / 9) * 6.2832 + 0.2 + Math.PI / 9; t1.copy(Rt).multiplyScalar(Math.sin(al)).addScaledVector(F, Math.cos(al)); list.push(Math.atan2(t1.dot(s), t1.dot(a))); }
    return list.sort((p, n) => Math.abs(p) - Math.abs(n));
  }

  function begin(up, altitude = 0) {
    flatten(a.copy(up).sub(O), O); if (a.lengthSq() < 1e-10) a.copy(anyTangent(O)); a.normalize(); s.crossVectors(O, a).normalize();
    { const g0 = gaps()[0], c = Math.cos(g0), n = Math.sin(g0); a.multiplyScalar(c).addScaledVector(s, n).normalize(); s.crossVectors(O, a).normalize(); } // down the nearest way in between two stones
    const radius = up.angleTo(O) * R;
    // Preserve the approach to the arch, including a jump already in flight.
    d0 = clamp(radius * a.dot(up) / Math.max(1e-8, Math.sin(radius / R)), 3.6, TRIGGER);
    enterZ = R * s.dot(up);
    enterY = Math.max(0, altitude);
    T = 0; beat = {}; phase = 'play'; pace = 1;
    if (glow) glow.material.uniforms.uA.value = .38;
    world.dim = 1;
    first.root.quaternion.setFromRotationMatrix(basis.makeBasis(s, O, a));
    space.root.quaternion.copy(first.root.quaternion);
    surfacePoint(up, enterY + .7, look);
    pip.carry?.();
    pip.gear.sling = pip.gear.draw = pip.gear.roll = 0;
    pip.gear.aim = null;
    pack = finalPack(enemies, O, a, dirOf, placeActor, P);
    seed.visible = true; beacon.visible = false;
    sound.music?.(false);
    sound.prepareAnthem?.();
    announce('');
  }

  // Before release the seed follows the same two-hand target as the rig.
  // Afterwards it has one unbroken trajectory, independent of camera cuts.
  function props() {
    if (T < RELEASE) {
      const {y, z} = pip.gear.to;
      const sin = Math.sin(pipAt.pitch), cos = Math.cos(pipAt.pitch);
      flight.x = pipAt.x - size * (y * sin + z * cos);
      flight.y = pipAt.alt + size * (y * cos - z * sin);
      flight.z = pipAt.z;
    } else {
      seedFlight(RELEASE_X - palm, (T - RELEASE) / (PLANT - RELEASE), flight);
    }
    P(flight.x, flight.y, flight.z, seedAt);
    seed.visible = T < PLANT;
    if (seed.visible) {
      seed.position.copy(seedAt);
      if (T >= RELEASE) {
        basis.makeBasis(O, s, t3.copy(a).negate());
        seed.quaternion.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(up0, -flight.spin));
        if (flight.loose < 1) {
          basis.makeBasis(t1.copy(s).negate(), O, t3.copy(a).negate());
          q2.setFromRotationMatrix(basis).multiply(q.setFromAxisAngle(X, TILT + .35));
          seed.quaternion.slerp(q2, 1 - flight.loose);
        }
      }
      const glow = ss(T, RELEASE, PLANT);
      seed.userData.halo.scale.setScalar(.42 + .31 * glow + .044 * Math.sin(T * 8));
      seed.scale.setScalar(1 - .82 * ss(T, PLANT - .44, PLANT));
    }
    // From the heart of the planet the first sprout grows above the crowd.
    const grow = shootGrowth(T);
    first.update(T - PLANT, grow);
    // Keep the opening visible through the roll. When the seed lands the
    // light turns green at ground level, then travels up with the shoot.
    if (glow && T < BEAM) glow.material.uniforms.uA.value = .38 * (1 - ss(T, PLANT - .08, PLANT + .14));
    if (T >= PLANT && T < BEAM) {
      glare.power = 6 + 36 * ss(T, PLANT, PLANT + .24) * (1 - ss(T, PLANT + .24, CRACK));
      world.flare = glare;
    }
    for (let i = 0; i < impacts.length; i++) {
      const at = lerp(RELEASE, PLANT, impacts[i]);
      if (T >= at && !beat['tap' + i]) {
        beat['tap' + i] = true;
        sound.play('slab', { gain: .42 * .7 ** i, rate: 2.2 + i * .3 });
      }
    }
    once('plant', PLANT, () => {
      if (glow) glow.visible = false;
      sound.play('rootScore');
    });
    once('grow', PLANT + .12, () => sound.play('unfurl', { rate: .68, gain: .8 }));
    once('crack', BREAK, () => { sound.play('fracture'); shake(.12); });

    // The beam
    if (T >= BEAM) {
      const t = T - BEAM, r = (t < 0.5 ? lerp(0.1, 1.5, ss(t, 0, 0.5)) : lerp(1.5, 1.0, ss(t, 0.5, 1.6))) * lerp(1, 0.42, ss(T, WIDE, AWAY)) * (1 - ss(T, HOME - .2, HEAL + .25));
      beam.visible = r > .001;
      shaft.visible = core.visible = beam.visible;
      shaft.scale.set(r, Math.max(.0001, Math.min(1, t * 1.6)), r);
      core.scale.set(r, Math.max(.0001, Math.min(1, t * 2.2)), r);
      // Let the veins read against the light as the leaves unfurl.
      beamU.uOn.value = ss(t, 0, .22) * (1 - .77 * ss(t, .52, 1.75));
      // The first front reaches each actor exactly when they flinch. The wider
      // second front rides the same expanding latitude as the spring shader.
      setWave(ring, 26 * t, 1 - ss(t, .3, 2.25));
      setWave(wave, uniforms.uLifeR.value, ss(t, .5, 1.2) * (1 - ss(T, HOME - 1, HOME)));
      glare.power = (t < 0.4 ? 260 * ss(t, 0, 0.4) : lerp(260, 40, ss(t, 0.4, 3))) * lerp(1, 0.15, ss(T, WIDE, AWAY)) * (1 - ss(T, HOME - .2, HEAL + .25)); world.flare = glare.power > 0.5 ? glare : null;
      once('beam', BEAM, () => { sound.play('quake', { gain: .52 }); sound.play('gate', { rate: 0.6 }); sound.play('notes', { gain: 1, rate: 0.8 }); shake(0.55); bloom(O); });
      once('trunk', WIDE, () => world.solids?.add({ dir: O, r: SPROUT_RADIUS, h: SPROUT_HEIGHT }));
      once('beam2', BEAM + 0.5, () => { sound.play('wings', { gain: 1, rate: 0.5 }); shake(0.3); });
    }
    uniforms.uHeal.value = ss(T, HEAL, HEAL + 1.6);
    world.dim = keys(T, [[0, 1], [0.4, 0.14], [BEAM, 0.14], [BEAM + 0.5, 0.5], [WIDE, .3], [HOME, .105], [HERO, .052], [REST, .084]]); // the lamps in the heart would wash the whole thing out
    // The crowd changes while the camera is high. Benny waits until the
    // trailing edge of lifeAt (16 m fade and up to 6 m noise) clears the far pole.
    once('mend', AWAY + 3, () => {
      for (const e of pack.cast) if (e.who !== 'benny') e.zombie.mend?.(true);
    });
    if (uniforms.uLifeR.value >= Math.PI * R + 22) once('benny', HEAL, () => {
      for (const e of pack.cast) if (e.who === 'benny') e.zombie.mend(true);
    });
    once('heal', HEAL, () => { sound.play('notes', { gain: 0.9, rate: 1.5 }); sound.play('chirp'); });
    once('raise', HERO + 7.25, () => sound.play('unfurl', { gain: .58, rate: .94 }));
  }

  // The lunge reaches Pip three seconds after takeoff. A short tug
  // separates the last frame of contact from the first frame of free flight.
  function hero() {
    const air = clamp((T - LEAP) / (RELEASE - LEAP), 0, 1);
    const fall = clamp((T - RELEASE) / (LAND - RELEASE), 0, 1);
    const rise = ss(T, HOME + .58, HOME + 2.06);
    const breath = .014 * Math.sin(T * 3.4) * ss(T, LAND, LAND + .55);
    const tuck = ss(T, LEAP - .22, LEAP) * (1 - ss(air, 0, .28));
    const startX = lerp(d0, RELEASE_X, .36);
    const approach = Math.min(1, T / LEAP);
    const jump = air * (2 - air);
    const impact = ss(T, GRAB, RELEASE);
    pipAt.x = lerp(lerp(d0, startX, approach * (1.65 - .65 * approach)), RELEASE_X, air)
      - .08 * (1 - impact) * ss(air, .5, .94) - .16 * fall * (2 - fall);
    // Walk back to the root and plant both feet in front of the line.
    const step = ss(T, HOME + 3.48, HERO - .48);
    pipAt.z = enterZ * (1 - ss(T, -.08, LEAP + .42));
    pipAt.x -= 1.32 * step;
    pipAt.alt = lerp(enterY * (1 - ss(T, 0, LEAP + 1)), lift, jump) -
      .035 * tuck + (.33 + breath - lift) * fall * fall;
    pipAt.alt = pipAt.alt * (1 - rise) + .155 * Math.sin(rise * Math.PI) +
      .07 * Math.sin(step * Math.PI) + .13 * ss(step, .2, .60);
    pipAt.pitch = (TILT * ss(air, 0, .95) + .64 * fall + breath) * (1 - rise);
    pipAt.speed = T < LEAP ? 4.2 : 1.35 * Math.sin(step * Math.PI);
    pipAt.air = T < LAND && (T >= LEAP || enterY > .22);
    // While the camera rides up with the flag, step back to the new
    // grass just inside the gap in the stones.
    const settle = T - REST;
    const back = ss(settle, -3.8, -.42);
    pipAt.x += 1.54 * back;
    pipAt.alt -= .13 * ss(back, .36, .68);
    pipAt.speed += .9 * Math.sin(Math.PI * back);
    const g = pip.gear;
    const follow = ss(T, RELEASE, LAND + .28);
    const flinch = ss(T, CRACK, BREAK) * (1 - ss(T, BREAK, BEAM + .3));
    g.landing = ss(T, LAND - .28, LAND) * (1 - rise);
    g.impactTime = T - LAND;
    g.pitch = pipAt.pitch;
    g.alt = pipAt.alt - floor(pipAt.x - .62, pipAt.z);
    const lookUp = .28 * ss(T, PLANT, CRACK) + .40 * ss(T, BEAM, BEAM + .86);
    g.gazePitch = -(1 - rise) * (.31 * ss(air, 0, .82) + .57 * follow + lookUp - .15 * flinch) - .28 * ss(T, HERO + 3.9, HERO + 5.3) * (1 - ss(settle, .14, 1.74));
    g.reach = 1 - ss(T, LAND - .46, LAND - .03);
    g.dance = 0;
    flag.pose(T - HERO);
    const strain = ss(T, RELEASE, RELEASE + .55);
    g.to.set(0, lerp(lerp(.85, HAND_Y, jump), 1.52, strain), lerp(lerp(.7, HAND_Z, jump), .4 + breath, strain));
    pipAt.mood.watch = (T > LEAP && T < BEAM) || settle > -.3;
    pipAt.mood.fear = .66 + .34 * impact - .62 * ss(T, LAND, LAND + .7) - .38 * ss(T, PLANT, BEAM);
    pipAt.mood.ouch = .95 * ss(T, LAND - .08, LAND) * (1 - ss(T, LAND + .055, LAND + .35)) + .48 * flinch + .22 * pull(T - HERO);
    pipAt.mood.joy = ss(T, BREAK + .15, BEAM + 1) * .5 + .13 * ss(T, HEAL, HERO) - .32 * ss(T, HERO, HERO + .5) + .4 * ss(T, HERO + 3.5, HERO + 4.6);
    pipAt.mood.joy *= 1 - ss(settle, -1.35, -.46);
    pipAt.mood.rest = ss(settle, .34, 1.64);
    pipAt.mood.offer = ss(settle, 2.74, 4.18);
    pipAt.mood.peace = ss(settle, 5.92, 6.54);
  }

  // Cuts stay on the same side of the run. First show Pip's face, then
  // the seed between his arms, then reveal the hands coming up behind him.
  const SHOTS = [
    [2.1, u => {
      P(pipAt.x - 2.96 + 1.18 * u, 1.16 + pipAt.alt * .92, 1.04 + .33 * u, cam);
      P(pipAt.x - .25, .78 + pipAt.alt, pipAt.z, look);
      fov = 55 - 4 * u;
    }],
    [2.94, u => {
      P(flight.x - 1.16 + .3 * u, flight.y + .15, .95 - .23 * u, cam);
      look.copy(seedAt).lerp(P(pipAt.x, pipAt.alt + .75, 0, t3), .15);
      fov = 33;
    }],
    [LAND + .14, u => {
      P(2.43 - 1.1 * u, 1.64 - .88 * u, 2.66 + .23 * u, cam);
      P(3.32 - .54 * u, .69 + pipAt.alt * .78, 0, look);
      look.lerp(seedAt, .22 * ss(T, RELEASE, LAND));
      fov = 56 - 3 * u;
    }],
    [6.24, u => {
      P(.36 - .38 * u, .61 - .19 * u, 1.38 - .15 * u, cam);
      look.copy(seedAt).lerp(P(2.47, 1.07, 0, t3), .34);
      fov = 54 - 4 * u;
    }],
    [7.53, u => {
      // Hold the moving seed and both fallen faces in the same frame.
      P(1.14 + .23 * u, .77 + .14 * u, 2.99 - .18 * u, cam);
      P(2.29, .82, -.22, look).lerp(seedAt, .2);
      fov = 46 - 3 * u;
    }],
    [CRACK, u => {
      // Match the rolling seed to its first pair of leaves in a single shot.
      const follow = ss(T, PLANT - .08, PLANT + 1.03);
      P(.94 - .58 * u + 1.23 * follow, .39 + .17 * u + .44 * follow, .9 - .18 * u + .52 * follow, cam);
      look.copy(seedAt).lerp(P(0, .175, 0, t3), .34).lerp(P(0, .69, 0, t3), follow);
      fov = 36 + 4 * u + 7 * follow;
    }],
    [BEAM, u => {
      // The inscription cracks first. Back off as the fragments separate.
      P(pipAt.x + .89 - .26 * u, 1.37 + .61 * u, .74 + .96 * u, cam);
      P(pipAt.x - .25, .87 - .12 * u, 0, look);
      fov = 43 + 10 * u;
    }],
    [WIDE, u => {
      const e = shootGrowth(T), pull = ss(e, .27, 1);
      // Rise through the gap inside the old canopy before pulling back.
      // The lens stays level with the bud as it overtakes the neighbouring trees.
      crane(3.8 + 38.7 * pull, .53 + .1135 * pull, 3.7 + 29.3 * e);
      P(0, lerp(.96 + 36.3 * e, 23, pull), 0, look);
      fov = 65 + 2 * pull;
    }],
    [AWAY, u => {
      const e = ss(u, 0, 1), th = .6435 + .43 * u * u;
      crane(42.5 + 51 * u * u, th, 33 + 35 * u * u);
      P(0, lerp(23, 6, e), 0, look); fov = 67 - 10 * e;
    }],
    [HOME, u => {
      // Match the previous shot's outgoing velocity, coast to an orbital
      // reveal, then stay on the whole sphere for a beat.
      const e = u * (.32 + u * (2.36 - 1.68 * u)), th = 1.0735 + 1.38 * u * (1 - .5 * u);
      const r = 93.5 + 143 * u * (1.18 + u * (.64 - .82 * u)), high = 68 + 358 * e;
      crane(r, th, high);
      P(0, 6, 0, look).multiplyScalar(1 - ss(u, 0, .86));
      fov = 57 - 9 * ss(u, 0, .95);
    }],
    [HOME + 3.42, u => {
      P(1.26 - .42 * u, .73 + .53 * u, -1.49 + .6 * u, cam);
      P(pipAt.x - .25 * (1 - u), .67 + .25 * u, .04, look);
      fov = 54 - 6 * u;
    }],
    [HERO, u => {
      P(4.86 - 1.47 * u, 4.53 - 1.58 * u, -3.28 + .64 * u, cam);
      P(1.25, .79 + .21 * u, 0, look);
      fov = 50 + 8 * u;
    }],
    [HERO + 3.88, u => {
      // Both paws take the load. Keep the folded fabric on the far side.
      P(.32 - .31 * u, .79 + .20 * u, -1.48 + .40 * u, cam);
      P(1.43, .88 + .10 * u, -.06, look);
      fov = 58 + 4 * u;
    }],
    [REST, u => {
      // Follow the sleeve up the same line, clearing the leaves before
      // pulling back to fit the unfurled cloth.
      const t = T - HERO, h = hoist(t);
      const lift = ss(h, 9, 54), reveal = ss(t, 7.04, 10.32);
      const drift = ss(t, 9.15, REST - HERO);
      const phone = ss(1.34 - camera.aspect, 0, .54);
      const x = 5.7 + 14.8 * lift + 6 * reveal + 2.6 * drift;
      const z = -1.55 + 3.6 * lift + 4.6 * reveal + 3.8 * drift;
      cam.copy(O).multiplyScalar(R + h - 3 - 2.5 * lift - 3 * reveal - 1.2 * drift)
        .addScaledVector(a, x).addScaledVector(s, z);
      look.copy(O).multiplyScalar(R + h - 1.6 - 3.9 * lift - 3.82 * reveal + 1.2 * phone * reveal)
        .addScaledVector(a, 1.05).addScaledVector(s, .78 + (3.82 + 4.4 * phone) * reveal);
      fov = 60 - 5 * lift - 3 * reveal;
    }],
    [Infinity, u => {
      // Slide gently toward Pip. Leave negative space to the left of his
      // face for the title on desktop, and below his feet on a phone.
      const small = ss(1.36 - camera.aspect, 0, .26);
      const push = calm ? .54 : ss(u, 0, .94);
      const down = ss(u, .01, .23);
      P(.89 + .16 * push, .82 - .16 * push, -.45 + 1.07 * push, cam);
      const offer = ss(T - REST, 2.74, 4.18); // his hand goes out to the side for the butterfly: keep it in the picture
      P(3.14, .91 - .13 * down - .47 * small * ss(u, .62, 1), (.68 - .14 * push - .13 * offer) * (1 - small) - .08 * small * push, look);
      fov = 58 - 4 * push + 7 * small;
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
    get exposure() { return phase === 'play' || phase === 'after' ? keys(T, [[0, 1], [BEAM, 1], [BEAM + 0.25, 0.7], [BEAM + 1.5, 0.9], [WIDE, 1], [AWAY, .86], [HOME, .85], [HERO, .83], [REST, .91]]) : 1; }, // the heart is bright and the camera is nearly in it
    get focus() { return upNow; }, // the part of the planet the camera is over
    get target() { return look; },
    // All twelve: here is the seed
    arm() { if (phase !== 'none') return; phase = 'seed'; seed.visible = beacon.visible = true; sound.play('bell', { gain: 0.8, rate: 1.2 }); announce('Race to Sprout Grove before the seed fades!', 'deed'); },
    // How hard they press: nothing far away, everything at the edge of the wood
    pressure(up) { return phase === 'seed' ? ss(70 - up.angleTo(O) * R, 0, 58) : 0; },
    // After Pip is placed, every frame he carries it: in both hands, held out in front
    carry(dt, up, busy, time) {
      if (phase !== 'seed') return false;
      const far = ss(up.angleTo(O) * R, 8, 48);
      beacon.material.uniforms.uSize.value.x = lerp(2.4, 16, far);
      beacon.material.uniforms.uA.value = (.16 + .04 * Math.sin(time * 2.2)) * far;
      seed.position.copy(pip.root.localToWorld(t1.set(0, 1.02 + 0.03 * Math.sin(time * 3), 0.74)));
      seed.quaternion.copy(pip.root.quaternion).multiply(q.setFromAxisAngle(X, 0.35)); seed.userData.halo.scale.setScalar(0.42 + 0.05 * Math.sin(time * 5));
      if (!busy) { pip.gear.reach = 1; pip.gear.to.set(0, 0.98, 0.7); hold = 1; } else if (hold) { pip.gear.reach = hold = 0; }
      return !busy && up.dot(O) > triggerDot;
    },
    begin,
    breeze(dt) { flag.breeze(dt, camera.position); },
    // One step of the scene. Returns what is left of ordinary time for everybody in it
    update(dt, time) {
      T += dt;
      pace = T < BEAM ? lerp(1, SLOW, ss(T, LEAP, LEAP + .48)) : lerp(SLOW, 1, ss(T, BEAM, BEAM + 0.8));
      hero(); props();
      // Follow the bounces with his eyes and the angle of his whole face.
      if (T >= LAND && T < PLANT) {
        const pitch = Math.atan2(.66 - flight.y, Math.max(.35, pipAt.x - .80 - flight.x));
        const blend = ss(T, LAND, LAND + .35) * (1 - ss(T, PLANT - .27, PLANT));
        pip.gear.gazePitch = lerp(pip.gear.gazePitch, pitch - pipAt.pitch, blend);
      }
      pack.chase(T, pipAt, seedAt, flight.x, flight.z);
      once('leap', LEAP, () => { sound.play('leapScore'); dust(5, .52, '#c0cff2'); sound.play('jump', { rate: .82 }); });
      once('land', LAND, () => { dust(7, .67, '#ac9481'); sound.play('land', { gain: .95, rate: .78 }); });
      once('release', RELEASE, () => sound.play('seedScore'));
      if (T >= WIDE) sound.anthem?.(Math.min(T, END) - WIDE);
      once('slow', 0.95, () => sound.play('wings', { gain: 0.8, rate: 0.45 }));
      once('grab', GRAB, () => { sound.play('caught', { gain: .38, rate: .9 }); shake(0.2); });
      once('words', END, () => {
        panel.hidden = false;
        const walkButton = document.getElementById('walk');
        (walkButton?.hidden ? document.getElementById('anew') : walkButton)?.focus();
      });
      if (T >= END && phase === 'play') { phase = 'after'; pip.gear.reach = pip.gear.dance = 0; onEnd?.(); }
      // which shot
      let from = 0;
      for (const [until, fn] of SHOTS) { if (T < until) { const span = Math.min(until, END) - from; fn(clamp((T - from) / span, 0, 1)); break; } from = until; }
      return pace;
    },
    // Where Pip stands on the stage, for main to put him there
    where(up, heading) { dirOf(pipAt.x, pipAt.z, up); flatten(heading.copy(a).multiplyScalar(pipAt.face), up).normalize(); return pipAt; },
    // The camera, after main has done its own
    shoot(cameraUp) {
      if (T < RELEASE) {
        // Match the exact pose after main has applied the root transform.
        seed.position.copy(pip.root.localToWorld(t1.copy(pip.gear.to)));
        seed.quaternion.copy(pip.root.quaternion).multiply(q.setFromAxisAngle(X, .35));
      }
      pip.fracture?.(T - CRACK);
      flag.place();
      farewell.place(T - REST);
      camera.position.copy(cam);
      space.update(camera.position.length() - R, calm ? 0 : T);
      if (!calm) {
        const kick = (at, amount) => T >= at ? amount * Math.exp(-7 * (T - at)) * Math.sin((T - at) * 34) : 0;
        camera.position.addScaledVector(O, kick(GRAB, .065) + kick(LAND, .052) + kick(BEAM, .22) + kick(BREAK, .04));
      }
      // Keep the full globe and the group inside narrow portrait frames.
      const widen = T >= WIDE && T < HOME ? lerp(15, 22, ss(T, WIDE, AWAY + 1)) : 15;
      let angle = fov + widen * ss(1 - camera.aspect, 0, .51);
      // On a phone, protect the *horizontal* field of view at the
      // catch and reaction cut. Pip and the seed are moving apart.
      if (T >= 2.94 && T < 7.53) {
        const half = T < LAND + .14 ? .52 : T < 6.24 ? .36 : .62;
        angle = Math.max(angle, 2 * Math.atan(half / camera.aspect) * 180 / Math.PI);
      }
      if ((T >= HERO && T < REST) || (T >= BEAM && T < AWAY)) {
        const half = T >= HERO ? .48 + .06 * ss(T, HERO + 6.9, HERO + 8.7) : lerp(.60, .34, ss(T, WIDE, AWAY));
        const height = T >= HERO ? .47 : 0;
        angle = Math.max(angle, Math.min(110, 2 * Math.atan(Math.max(height, half / camera.aspect)) * 180 / Math.PI));
      }
      if (T >= REST) angle = Math.max(angle, Math.min(108, 2 * Math.atan(.42 / camera.aspect) * 180 / Math.PI));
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
    get cast() { return pack?.cast ?? []; },
    // Everything the ending brings out is shown to the graphics card once while loading, so none of it is met for the first time in the middle of the film
    warm(draw) {
      const all = [seed, beacon, beam, ring, wave, flag.root, farewell.root, space.root, first.root, ...first.root.children], was = all.map((o) => o.visible), meshes = [];
      for (const o of all) { o.visible = true; o.traverse((m) => { if (m.frustumCulled) { m.frustumCulled = false; meshes.push(m); } }); }
      beamU.uOn.value = 1;
      if (pip.warmFracture) pip.warmFracture(draw); else draw();
      beamU.uOn.value = 0;
      all.forEach((o, i) => { o.visible = was[i]; }); for (const m of meshes) m.frustumCulled = true;
    },
    suspend() {
      if (phase !== 'seed') return;
      seed.visible = beacon.visible = false;
      pip.gear.reach = hold = 0;
    },
    reset() { if (phase === 'seed') { seed.visible = beacon.visible = true; } },
  };
}
