// Everything about living on a sphere: terrain height, tangent frames, movement.
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

// Sized to fit the sites in locations.js with a good run of graveyard between them.
export const R = 200;
export const AREA = (R / 90) ** 2; // prop counts were tuned at R = 90
export const SPAWN = new THREE.Vector3(0.12, 0.35, 1).normalize();

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const simplex = new SimplexNoise({ random: rng(7) });

// Themed places stand on level ground
const level = [];
export function flattenGround(dir, radius, edge = 16) { level.push({ dir, radius, edge, reach: Math.cos((radius + edge) / R) }); }

// Height of the ground above R, for a unit direction.
export function height(d) {
  let much = 1;
  for (const p of level) {
    const c = d.dot(p.dir);
    if (c <= p.reach) continue;
    const t = (Math.acos(Math.min(1, c)) * R - p.radius) / p.edge;
    if (t <= 0) return 0;
    much *= t * t * (3 - 2 * t);
  }
  const a = R / 22, b = R / 9; // hills keep their size whatever the radius
  return much * (
    simplex.noise3d(d.x * a, d.y * a, d.z * a) * 1.15 +
    simplex.noise3d(d.x * b + 9, d.y * b, d.z * b) * 0.32
  );
}

export function surfacePoint(dir, lift = 0, out = new THREE.Vector3()) {
  return out.copy(dir).multiplyScalar(R + height(dir) + lift);
}

// Remove the vertical part of v so it lies in the tangent plane at `up`.
export function flatten(v, up) {
  return v.addScaledVector(up, -v.dot(up)).normalize();
}

// Walk `dist` metres along `tangent` from `dir` (great circle).
export function walk(dir, tangent, dist, out = new THREE.Vector3()) {
  const a = dist / R;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return out
    .set(dir.x * c + tangent.x * s, dir.y * c + tangent.y * s, dir.z * c + tangent.z * s)
    .normalize();
}

// Signed angle from a to b around `up`.
const cr = new THREE.Vector3();
export function signedAngle(a, b, up) {
  return Math.atan2(cr.crossVectors(a, b).dot(up), a.dot(b));
}

export function anyTangent(dir) {
  const t = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  return flatten(t, dir);
}

// Matrix that stands an object on the ground, its +Z facing `forward`.
export function standMatrix(dir, forward, scale = 1, lift = 0) {
  const f = flatten(forward.clone(), dir);
  const right = new THREE.Vector3().crossVectors(dir, f);
  const m = new THREE.Matrix4().makeBasis(right, dir, f);
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  return m.scale(s).setPosition(surfacePoint(dir, lift));
}
