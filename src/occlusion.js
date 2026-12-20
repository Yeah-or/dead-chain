// Camera occlusion from the actual opaque walls, never from a collider or
// a previous frame. A face is a strip of quads, already bent onto the globe.
// Projecting a sphere inside every outer edge gives a conservative subset
// of the silhouette, even when that strip bows away from the camera.
import { Frustum, FrontSide, Matrix4, Sphere, Vector3 } from 'three';
import { R } from './sphere.js';

// The last depth at which the camera cutaway can open a hole is 6.9 m.
// Keep a margin for depth and raster precision at the silhouette as well.
const CUT = 7, PAD = .06, LIMIT = 8;

export function wallSpans(g) {
  if (g.type !== 'BoxGeometry' || g.parameters.heightSegments !== 1) return;
  const { width, height, depth } = g.parameters;
  if (height < 1.5 || Math.max(width, depth) * height < 7) return;
  // Source face groups have the same offsets in the unindexed vertex stream.
  return g.groups.filter(({ materialIndex: face }) =>
    (face < 2 ? depth : face > 3 ? width : 0) * height >= 7);
}

export function collectWalls(walls, mesh, parts) {
  const position = mesh.geometry.attributes.position;
  let offset = 0;
  for (const part of parts) {
    const spans = part.userData.wallSpans;
    if (spans) for (const { start, count } of spans) {
      const vertices = [];
      const at = i => new Vector3().fromBufferAttribute(position, offset + start + i);
      // BoxGeometry emits (a,b,d), (b,c,d). The shared edge must be
      // identical. Mismatching seams, split faces and holes cannot occlude.
      vertices.push(at(0), at(1));
      let area = 0;
      for (let i = 0; i < count; i += 6) {
        const a = at(i), b = at(i+1), c = at(i+4), d = at(i+2);
        if (!a.equals(vertices.at(-2)) || !b.equals(vertices.at(-1)) ||
            !b.equals(at(i+3)) || !d.equals(at(i+5))) break;
        vertices.push(d, c);
        area += a.distanceTo(b) * a.distanceTo(d);
      }
      if (vertices.length !== count / 3 + 2) continue;
      walls.push({
        mesh, vertices, area, bound: new Sphere().setFromPoints(vertices),
        edges: vertices.map(() => new Vector3()), depth: 0, rank: 0,
      });
    }
    offset += part.attributes.position.count;
  }
}

const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();
function project(wall, eye, forward, near) {
  const { vertices, edges } = wall;
  a.subVectors(vertices[0], eye); b.subVectors(vertices[1], eye);
  const za = a.dot(forward), zb = b.dot(forward);
  if (za <= near || zb <= near) return false;
  let far = Math.max(za, zb);
  edges[0].crossVectors(b, a).normalize();
  for (let i = 2; i < vertices.length; i += 2) {
    d.subVectors(vertices[i], eye); c.subVectors(vertices[i+1], eye);
    const zc = c.dot(forward), zd = d.dot(forward);
    if (zc <= near || zd <= near) return false;
    far = Math.max(far, zc, zd);
    // Test both rendered triangles for front-facing winding. The shared
    // diagonal then cancels, so only the boundary planes need testing.
    const top = edges[i-1].crossVectors(a, d).normalize();
    const bottom = edges[i].crossVectors(c, b).normalize();
    if (top.dot(b) <= .001 || bottom.dot(d) <= .001) return false;
    a.copy(d); b.copy(c);
  }
  edges.at(-1).crossVectors(a, b).normalize();
  wall.depth = far + PAD;
  wall.rank = wall.area / (far * far);
  return true;
}

export function createOcclusion(built) {
  const sources = built.filter(s => s.walls?.length);
  const walls = [], masked = [];
  const frustum = new Frustum(), projection = new Matrix4();
  const eye = new Vector3(), forward = new Vector3(), relative = new Vector3();

  function hidden(sphere) {
    relative.subVectors(sphere.center, eye);
    const z = relative.dot(forward) - sphere.radius, pad = sphere.radius + PAD;
    outer: for (let j = 0; j < walls.length; j++) {
      const wall = walls[j];
      if (z <= wall.depth) continue;
      for (let i = 0; i < wall.edges.length; i++)
        if (wall.edges[i].dot(relative) <= pad) continue outer;
      return true;
    }
    return false;
  }

  return {
    hidden,
    get active() { return walls.length !== 0; },
    update(camera, enabled) {
      // A disabled frame (including any orbit cut) restores everything.
      for (const mesh of masked) mesh.layers.set(0);
      walls.length = masked.length = 0;
      if (!enabled || !camera.isPerspectiveCamera || camera.layers.mask !== 1) return;
      eye.setFromMatrixPosition(camera.matrixWorld);
      if (eye.lengthSq() > (R + 32) ** 2) return;
      forward.setFromMatrixColumn(camera.matrixWorld, 2).negate().normalize();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const near = Math.max(CUT, camera.near + PAD);
      for (const site of sources) {
        if (!site.group.visible) continue;
        for (const wall of site.walls) {
          const { mesh, bound } = wall, m = mesh.material, g = mesh.geometry;
          if (!mesh.visible || mesh.layers.mask !== 1 || !m.visible || !m.depthWrite ||
              m.side !== FrontSide || m.transparent || m.opacity !== 1 || m.alphaTest > 0 ||
              g.drawRange.start || g.drawRange.count < (g.index?.count ?? g.attributes.position.count) ||
              !frustum.intersectsSphere(bound) || !project(wall, eye, forward, near) ||
              wall.depth >= camera.far - PAD) continue;
          // Bound object-test cost independently of the size of the city.
          let j = walls.length;
          while (j && walls[j-1].rank < wall.rank) j--;
          if (j < LIMIT) {
            for (let i = Math.min(walls.length, LIMIT - 1); i > j; i--) walls[i] = walls[i-1];
            walls[j] = wall;
          }
        }
      }
      if (!walls.length) return;
      for (const site of built) {
        if (!site.group.visible) continue;
        for (const mesh of site.group.children) {
          if (!mesh.visible || mesh.layers.mask !== 1 || !mesh.userData.staticMoon) continue;
          const ball = mesh.geometry.boundingSphere;
          if (ball && frustum.intersectsSphere(ball) && hidden(ball)) {
            // Layer 1 is rendered by the moon but not by the player's camera.
            mesh.layers.set(1);
            masked.push(mesh);
          }
        }
      }
    },
  };
}
