import { DynamicDrawUsage, Frustum, Sphere, Vector3 } from 'three';

export const GRASS_END = 48;

function reach(g) {
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g.boundingSphere.radius + g.boundingSphere.center.length();
}

// For static, world-space patches only. Keep the patch bounds used for
// sorting and the first frustum test. Compact only the draw buffer, never
// the original transforms, collision data or any shadow-casting batch.
export function createPlantCuller(eye) {
  const last = new Frustum(), origin = new Vector3(), plant = new Sphere();
  let revision = 0;
  function view(frustum) {
    // Three reuses the frustum object. Check the planes so a turn, zoom or
    // resize also invalidates the shared view while Pip is standing still.
    if (origin.equals(eye)) {
      let i = 0;
      while (i < 6 && last.planes[i].equals(frustum.planes[i])) i++;
      if (i === 6) return revision;
    }
    last.copy(frustum);
    origin.copy(eye);
    return ++revision;
  }

  return function attach(mesh, placements, grass, far) {
    if (mesh.castShadow || mesh.count < 2) return;
    const r = Math.max(reach(mesh.geometry), far ? reach(far) : 0);
    const source = mesh.instanceMatrix.array.slice(), slots = new Uint32Array(mesh.count);
    // Bound both detail levels, any sway and bending, even during spring.
    // Grass gains up to 11% in height, and its two horizontal pushes are
    // scaled twice. In leafy, x and z each shift by at most .09 * height².
    const radii = placements.map((m, i) => {
      slots[i] = i;
      const scale = m.getMaxScaleOnAxis();
      return .04 + scale * (grass ? r * 1.12 + scale * 1.15 : r * 1.1 + r * r * .14);
    });
    let checked = -1;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.intersectsFrustum = function (frustum) {
      if (!frustum.intersectsSphere(this.boundingSphere)) return false;
      if (checked === view(frustum)) return this.count > 0;
      checked = revision;
      let count = 0, dirty = false;
      for (let i = 0, offset = 0; i < radii.length; i++, offset += 16) {
        plant.center.fromArray(source, offset + 12);
        // At this distance the shader has collapsed every blade to its root.
        if (grass && plant.center.distanceToSquared(eye) > (GRASS_END + .1) ** 2) continue;
        plant.radius = radii[i];
        if (!frustum.intersectsSphere(plant)) continue;
        if (slots[count] !== i) {
          slots[count] = i;
          const dst = this.instanceMatrix.array;
          for (let j = 0; j < 16; j++) dst[count * 16 + j] = source[offset + j];
          dirty = true;
        }
        count++;
      }
      this.count = count;
      if (dirty) this.instanceMatrix.needsUpdate = true;
      return count > 0;
    };
  };
}
