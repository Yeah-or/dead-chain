// The sky turns with the stage once, when Pip enters the clearing. The lens
// then rotates freely through a fixed field, with the galaxy on a diagonal
// behind the globe regardless of the direction he approached it from.
import * as THREE from 'three';
import { R, rng } from './sphere.js';
import { NOISE, uniforms } from './materials.js';

const lane = new THREE.Vector3(-.78, .395, .45).normalize();

function stars() {
  const random = rng(8941), count = 7100;
  const positions = new Float32Array(count * 3), light = new Float32Array(count * 2);
  const d = new THREE.Vector3();
  for (let i = 0; i < count; ++i) {
    const y = random() * 2 - 1, r = Math.sqrt(1 - y * y), a = random() * Math.PI * 2;
    d.set(r * Math.cos(a), y, r * Math.sin(a));
    // A second, fainter population thickens the central dust lane.
    const dust = i >= 5200;
    if (dust) d.addScaledVector(lane, -d.dot(lane) * (.76 + .22 * random())).normalize();
    d.toArray(positions, i * 3);
    light[2 * i] = random() ** 5 * (dust ? .34 : 1);
    light[2 * i + 1] = random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('aLight', new THREE.BufferAttribute(light, 2));
  return g;
}

export function createOrbitalSky(daylight) {
  const root = new THREE.Group();
  root.name = 'Orbital sky';
  root.visible = false;
  root.renderOrder = -10; // fade over the opaque daytime dome, behind the beam
  const fade = { value: 0 }, time = { value: 0 }, pixels = { value: 1 };
  // Reconstruct a direction at each corner, then let the rasterizer fill
  // the sky. Far-plane depth keeps every leaf and rooftop in silhouette.
  const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uFade: fade, uNoise: uniforms.uNoise, uLane: { value: lane } },
    vertexShader: `varying vec3 vRay, vEye;
      void main() {
        vec2 focal = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        vRay = vec3(position.xy / focal, -1.) * mat3(modelViewMatrix);
        vEye = cameraPosition * mat3(modelMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `uniform float uFade; uniform vec3 uLane; varying vec3 vRay, vEye;
      ${NOISE}
      void main() {
        vec3 ray = normalize(vRay);
        float cloud = fbm(ray * 9.4 + 3.8);
        float latitude = dot(ray, uLane) + .21 * (cloud - .5);
        float body = exp(-14. * abs(latitude));
        float wisps = fbm2(ray * 57. + cloud * 4.);
        float dust = body * smoothstep(.2, .77, cloud + .38 * (wisps - .5));
        vec3 sky = vec3(.009, .016, .051) + vec3(.012, .021, .069) * cloud * cloud;
        sky += mix(vec3(.014, .091, .26), vec3(.123, .046, .23),
          smoothstep(-.6, .55, ray.z)) * (dust + .22 * body);

        // Ray impact parameter in metres, so the atmospheric fringe tracks
        // the actual curvature during the entire pullback, on any screen.
        float edge = max(0., length(cross(vEye, ray)) - ${R.toFixed(1)});
        float sun = smoothstep(-.3, .42, dot(ray, vec3(-.8, .4, .44)));
        sky += (.55 + .6 * sun) * (vec3(.008, .078, .21) * exp(-edge * .025)
                                + vec3(.17, .54, .7) * exp(-edge * .23));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        sky *= 1. + (grain - .5) * vec3(.0113, .0113, .0225);
        gl_FragColor = vec4(sky, uFade);
      }`,
  }));
  const field = new THREE.Points(stars(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uFade: fade, uTime: time, uPixels: pixels },
    vertexShader: `attribute vec2 aLight; uniform float uFade, uTime, uPixels;
      varying vec3 vLight; varying float vFlare;
      void main() {
        vec4 point = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.);
        gl_Position = point.xyww;
        float m = aLight.x, tint = aLight.y;
        float pulse = 1. + .11 * sin(position.x * 67. + uTime * (1. + tint));
        vec3 color = mix(vec3(.43,.69,1.), vec3(1.), smoothstep(0.,.8,tint));
        color = mix(color, vec3(1.,.72,.46), smoothstep(.82,1.,tint));
        vLight = color * (.18 + 1.9 * m) * pulse * uFade * uFade;
        vFlare = smoothstep(.86, 1., m);
        gl_PointSize = (3.4 + 2.6 * m + 15. * vFlare) * uPixels;
      }`,
    fragmentShader: `varying vec3 vLight; varying float vFlare;
      void main() {
        vec2 p = abs(gl_PointCoord * 2. - 1.);
        float r = dot(p, p), core = exp(-r * (7. + 66. * vFlare));
        float spike = exp(-min(p.x, p.y) * 25.) * max(0., 1. - sqrt(r));
        gl_FragColor = vec4(vLight * (core + vFlare * (.16 * spike + .09 * exp(-6. * r))), 1.);
      }`,
  }));
  const viewport = new THREE.Vector4();
  field.onBeforeRender = renderer => {
    renderer.getCurrentViewport(viewport);
    pixels.value = THREE.MathUtils.clamp(Math.min(viewport.z, viewport.w) / 850, .86, 2.4);
  };
  field.renderOrder = 1;
  galaxy.frustumCulled = field.frustumCulled = false;
  root.add(galaxy, field);
  return {
    root,
    update(altitude, seconds) {
      time.value = seconds;
      fade.value = THREE.MathUtils.smoothstep(altitude, 74, 179);
      root.visible = fade.value > 0;
      if (daylight) daylight.visible = fade.value < 1;
    },
  };
}
