// Falling snow, and the tracks left in it. The flakes live in a box that moves
// with the camera: one that leaves it on one side comes back in on the other.
import * as THREE from 'three';
import { R, surfacePoint, standMatrix } from './sphere.js';
import { uniforms } from './materials.js';

const FLAKES = 5200, BOX = 36, TRACKS = 420;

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
        vA = smoothstep(.7, 2.6, d) * smoothstep(${BOX / 2}., ${BOX / 2 - 6}., length(v.xyz)) * (.45 + .5 * fract(aKind * 7.));
        gl_PointSize = max(1.5, (.028 + .034 * fract(aKind * 13.)) * uTall / max(d, .5));
        gl_Position = projectionMatrix * v;
        if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpen, uDread; varying float vA;
      void main(){
        float a = smoothstep(1., .15, length(gl_PointCoord - .5) * 2.) * vA * uOpen;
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
    uniforms: { uTime: uniforms.uTime }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'attribute float aMade; uniform float uTime; varying vec2 vP; varying float vA; void main(){ vP = uv * 2. - 1.; vec4 v = viewMatrix * instanceMatrix * vec4(position, 1.); vA = smoothstep(40., 10., uTime - aMade) * smoothstep(38., 24., -v.z); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying vec2 vP; varying float vA; void main(){ float d = length(vP), dent = smoothstep(.78, .5, d), rim = smoothstep(1., .82, d) * smoothstep(.62, .82, d) * smoothstep(-.2, .9, vP.y); gl_FragColor = vec4(mix(vec3(.05,.085,.19), vec3(.6,.7,.9), rim), (dent * .82 + rim * .5) * vA); }',
  }), TRACKS);
  tracks.frustumCulled = false; tracks.renderOrder = 1;
  tracks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  made.setUsage(THREE.DynamicDrawUsage);
  tracks.count = 0;
  scene.add(tracks);
  let at = 0;
  const spot = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4(), wide = new THREE.Vector3(), wind = new THREE.Vector3();

  return {
    setBudget(lean) { g.setDrawRange(0, lean ? 2800 : FLAKES); },
    // One foot put down at `up`. left: -1 or 1, size: how long the foot is
    track(up, heading, left, size, apart) {
      if (world.places.bare(up, 0.2)) return;
      side.crossVectors(up, heading);
      spot.copy(up).addScaledVector(side, (left * apart) / R).normalize();
      m.copy(standMatrix(spot, heading, 1, 0)).setPosition(surfacePoint(spot, 0.03));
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
