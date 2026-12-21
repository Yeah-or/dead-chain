// Falling snow, and the tracks left in it. The flakes live in a box that moves
// with the camera: one that leaves it on one side comes back in on the other.
import * as THREE from 'three';
import { R, rng, surfacePoint } from './sphere.js';
import { uniforms, grassWake } from './materials.js';

const FLAKES = 5200, BOX = 36, TRACKS = 420;

// Fresh snow bursts and visible breaths share one tiny pool. The CPU writes
// initial conditions only on emission. Gravity always points down the globe.
function winterTrail(scene, world, own) {
  const count = 48, stride = 9;
  const data = new THREE.InterleavedBuffer(new Float32Array(count * stride), stride).setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
  geo.setAttribute('velocity', new THREE.InterleavedBufferAttribute(data, 3, 3));
  geo.setAttribute('life', new THREE.InterleavedBufferAttribute(data, 3, 6)); // birth, duration, signed diameter
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: uniforms.uTime, uTall: own.uTall, uOpen: own.uOpen },
    vertexShader: /* glsl */ `
      attribute vec3 velocity, life;
      uniform float uTime, uTall, uOpen;
      varying vec2 vMist;
      void main(){
        float age = uTime - life.x;
        gl_PointSize = 1.;
        gl_Position = vec4(2., 2., 2., 1.);
        vMist = vec2(0.);
        if (age < 0. || age >= life.y) return;
        float t = age / life.y, mist = step(life.z, 0.);
        vec3 p = position + velocity * age + normalize(position) * (age * age * mix(-5.4, .25, mist));
        vec4 view = viewMatrix * vec4(p, 1.);
        if (view.z > -.35) return;
        float size = abs(life.z) * mix(1. - .4*t, .32 + t, mist);
        gl_PointSize = clamp(uTall * size / -view.z, 1., 128.);
        gl_Position = projectionMatrix * view;
        float fade = (1. - smoothstep(.22, 1., t)) * smoothstep(.37, 1.3, -view.z);
        vMist = vec2(mist, uOpen * fade * mix(.87, .17 * smoothstep(0., .24, t), mist));
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vMist;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float edge = 1. - smoothstep(.0, 1., dot(p, p));
        float a = mix(smoothstep(.0, .54, edge), edge * edge, vMist.x);
        gl_FragColor = vec4(.78, .89, 1., a * vMist.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.name = 'Powder and breath';
  points.frustumCulled = false;
  points.renderOrder = 11;
  scene.add(points);

  const rand = rng(301), side = new THREE.Vector3(), from = new THREE.Vector3();
  const wake = new THREE.Vector3(), drift = new THREE.Vector3(), velocity = new THREE.Vector3();
  let cursor = 0, expires = 0, breathAt = .8, sprayAt = 0, airborne = 0;
  function emit(now, duration, width) {
    const i = cursor++ % count * stride;
    from.toArray(data.array, i);
    velocity.toArray(data.array, i+3);
    data.array[i+6] = now;
    data.array[i+7] = duration;
    data.array[i+8] = width;
    expires = Math.max(expires, now + duration);
  }
  return (dt, up, forward, state, pip) => {
    const now = uniforms.uTime.value, running = state.mode === 'run';
    const pos = pip.root.position, down = running && state.grounded && Math.abs(state.alt) < .055;
    // A short wake passes through the blades, but never through a teleport.
    if (!down || wake.distanceToSquared(pos) > 6.25) wake.copy(pos);
    else wake.lerp(pos, 1 - Math.exp(-8 * dt));
    drift.subVectors(wake, pos);
    grassWake.value.set(drift.x, drift.y, drift.z, 1 / (.02 + drift.lengthSq()));

    const landing = down && airborne > .18;
    airborne = running && !state.grounded ? airborne + dt : 0;
    const cold = own.uOpen.value > .5 && uniforms.uLifeR.value === 0;
    const start = cursor;
    if (cold && (running || state.mode === 'title') && now >= breathAt && state.slide <= 0 && state.duck < .3) {
      breathAt = now + (state.speed > 5 ? 1.21 : 2.84) + rand() * .31;
      // Moving the emission point with the rig keeps it on the mouth during a turn.
      pip.body.localToWorld(from.set(0, -.11, .65));
      side.crossVectors(up, forward);
      for (let j = 0; j < 4; j++) {
        velocity.copy(forward).multiplyScalar(.48 + rand()*.56 + state.speed*.88)
          .addScaledVector(up, .14 + rand()*.24).addScaledVector(side, (rand()-.5)*.52);
        emit(now, .48 + rand() * .26, -.25 - rand()*.13);
      }
    }
    const skid = state.speed > 5 && (Math.abs(state.turn) > 2.7 || state.slide > 0);
    if (cold && down && (landing || (skid && now >= sprayAt))) {
      sprayAt = now + .088;
      if (!world.places.bare(up, .18)) {
        side.crossVectors(up, forward);
        const both = landing || state.slide > 0;
        for (let j = 0; j < (landing ? 14 : 5); j++) {
          const sign = both ? (j % 2 ? 1 : -1) : -Math.sign(state.turn);
          from.copy(pos).addScaledVector(side, sign*.18).addScaledVector(up, .06);
          velocity.copy(side).multiplyScalar(sign*(.55 + 2.32*rand()))
            .addScaledVector(up, .48 + rand()*(landing ? 2.09 : 1.19))
            .addScaledVector(forward, (landing ? 1.2 : -.4) - rand()*2.7);
          emit(now, .24 + rand()*.23, .029 + rand()*.05);
        }
      }
    }
    if (cursor !== start) data.needsUpdate = true;
    points.visible = (running || state.mode === 'title') && (now < expires || now === 0);
  };
}

export function createSnow(scene, world) {
  const seed = new Float32Array(FLAKES * 3), kind = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) { for (let k = 0; k < 3; k++) seed[i * 3 + k] = Math.random() * BOX; kind[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const own = { uFall: { value: new THREE.Vector3() }, uOpen: { value: 1 }, uTall: { value: 900 } };
  const flakes = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...own, uTime: uniforms.uTime, uDread: uniforms.uDread }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aKind; uniform vec3 uFall; uniform float uTime, uTall; varying float vA;
      void main(){
        vec3 sway = vec3(sin(uTime * .9 + aKind * 60.), sin(uTime * .7 + aKind * 91.), cos(uTime * .8 + aKind * 77.)) * .35;
        vec3 p = cameraPosition + mod(position + uFall * (.75 + .5 * aKind) + sway - cameraPosition, ${BOX}.) - ${BOX / 2}.;
        vec4 v = viewMatrix * vec4(p, 1.);
        float d = -v.z;
        vA = smoothstep(.7, 2.6, d) * (1. - smoothstep(${BOX / 2 - 6}., ${BOX / 2}., length(v.xyz))) * (.45 + .5 * fract(aKind * 7.));
        gl_PointSize = max(1.5, (.028 + .034 * fract(aKind * 13.)) * uTall / max(d, .5));
        gl_Position = projectionMatrix * v;
        if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpen, uDread; varying float vA;
      void main(){
        float a = (1. - smoothstep(.15, 1., length(gl_PointCoord - .5) * 2.)) * vA * uOpen;
        gl_FragColor = vec4(mix(vec3(.78,.86,1.), vec3(.75,.5,.48), uDread), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  flakes.frustumCulled = false; flakes.renderOrder = 12;
  scene.add(flakes);

  // Footprints: soft dark dents, the oldest one is used again
  const print = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const made = new THREE.InstancedBufferAttribute(new Float32Array(TRACKS).fill(-99), 1);
  print.setAttribute('aMade', made);
  const tracks = new THREE.InstancedMesh(print, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uLifeR: uniforms.uLifeR }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: `
      attribute float aMade; uniform float uTime, uLifeR; varying vec2 vP; varying float vA;
      void main(){
        vP = uv * 2. - 1.;
        vec4 v = viewMatrix * instanceMatrix * vec4(position, 1.);
        vA = (1. - smoothstep(10., 40., uTime - aMade)) * (1. - smoothstep(24., 38., -v.z)) * (1. - smoothstep(0., 12., uLifeR));
        gl_Position = vA > .004 ? projectionMatrix * v : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `
      varying vec2 vP; varying float vA;
      void main(){
        // Rounded toe, tapered heel, a lip of lit snow around the dent.
        vec2 p = vec2(vP.x * (1. + vP.y*.14), vP.y);
        float d = length(p), dent = 1. - smoothstep(.48, .79, d);
        float edge = (1. - smoothstep(.79, 1., d)) * smoothstep(.56, .78, d);
        float rim = edge * smoothstep(-.62, .85, p.y - .5*p.x);
        vec3 ice = mix(vec3(.045,.073,.17), vec3(.27,.36,.58), .5-.5*p.y);
        gl_FragColor = vec4(mix(ice, vec3(.76,.84,1.), rim), (dent*.68 + rim*.61) * vA);
      }`,
  }), TRACKS);
  tracks.frustumCulled = false; tracks.renderOrder = 1;
  tracks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  made.setUsage(THREE.DynamicDrawUsage);
  tracks.count = 0;
  scene.add(tracks);
  let at = 0;
  const spot = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4(), wide = new THREE.Vector3(), wind = new THREE.Vector3();
  const forward = new THREE.Vector3(), centre = new THREE.Vector3();

  return {
    follow: winterTrail(scene, world, own),
    setBudget(lean) { g.setDrawRange(0, lean ? 2800 : FLAKES); },
    // One foot put down at `up`. left: -1 or 1, size: how long the foot is
    track(up, heading, left, size, apart) {
      if (uniforms.uLifeR.value > 0 || world.places.bare(up, 0.2)) return;
      side.crossVectors(up, heading).normalize();
      spot.copy(up).addScaledVector(side, (left * apart) / R).normalize();
      // One terrain sample and no temporary vectors, even for a close pack.
      side.crossVectors(spot, heading).normalize();
      forward.crossVectors(side, spot);
      m.makeBasis(side, spot, forward).setPosition(surfacePoint(spot, .03, centre));
      m.scale(wide.set(size * 0.62, 1, size));
      const i = at++ % TRACKS;
      tracks.setMatrixAt(i, m); made.array[i] = uniforms.uTime.value;
      tracks.count = Math.min(at, TRACKS);
      // A single footprint should not re-upload every old matrix.
      tracks.instanceMatrix.addUpdateRange(i * 16, 16);
      made.addUpdateRange(i, 1);
      tracks.instanceMatrix.needsUpdate = made.needsUpdate = true;
    },
    // open: is there sky above Pip's head
    update(dt, up, open, tall) {
      wind.set(Math.sin(uniforms.uTime.value * 0.05), 0.2, Math.cos(uniforms.uTime.value * 0.04)).multiplyScalar(0.55);
      own.uFall.value.addScaledVector(up, -1.5 * dt).addScaledVector(wind, dt);
      own.uOpen.value += ((open ? 1 : 0) - own.uOpen.value) * (1 - Math.exp(-4 * dt));
      own.uTall.value = tall;
      flakes.visible = own.uOpen.value > 0.01;
    },
  };
}
