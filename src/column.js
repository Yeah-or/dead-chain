import * as THREE from 'three';

// A column of light with nothing in it to tear: one sheet that always faces whoever is looking, bright down the middle and
// gone at the edges. A hollow tube a quarter of a kilometre tall has a seam, and the seam sparkles.
// paint: GLSL for `vec3 c` (colour) and `float a` (strength) from vX (-1..1 across), vY (0..1 up), uTime and uA
export function column(base, up, { height, bottom, top, uTime, paint }) {
  const g = new THREE.PlaneGeometry(2, 1, 1, 24).translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime, uA: { value: 1 }, uBase: { value: base.clone() }, uUp: { value: up.clone().normalize() }, uSize: { value: new THREE.Vector3(height, bottom, top) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `uniform vec3 uBase, uUp, uSize; varying float vX, vY;
      void main(){ vX = position.x; vY = position.y; vec3 c = uBase + uUp * (position.y * uSize.x); vec3 side = normalize(cross(uUp, cameraPosition - c));
        gl_Position = projectionMatrix * viewMatrix * vec4(c + side * (position.x * mix(uSize.y, uSize.z, position.y)), 1.); }`,
    fragmentShader: `uniform float uTime, uA; varying float vX, vY;
      void main(){ float core = 1. - vX * vX; core = core * core * (.35 + .65 * core); vec3 c; float a; ${paint} gl_FragColor = vec4(c * a * core * uA, 1.); }`,
  }));
  m.frustumCulled = false; m.matrixAutoUpdate = false;
  return m;
}
