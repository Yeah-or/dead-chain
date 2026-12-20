// Index a finished, static triangle soup exactly once. Preserve all seam
// vertices (material, normal, UV, wind etc.), even one-bit differences.
// No position snapping or triangle reordering in either render pass.
import { BufferAttribute } from 'three';

export function indexScenery(g) {
  if (!g || g.index || Object.keys(g.morphAttributes).length) return;
  const attrs = Object.entries(g.attributes), pos = g.attributes.position;
  if (pos.count < 24 || pos.itemSize !== 3 || !(pos.array instanceof Float32Array) ||
      attrs.some(([, a]) => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.count !== pos.count)) return;
  const count = pos.count, bits = new Uint32Array(pos.array.buffer, pos.array.byteOffset, count * 3);
  const channels = attrs.map(([, a]) => ({
    data: new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength),
    stride: a.itemSize * a.array.BYTES_PER_ELEMENT,
  }));
  function identical(i, j) {
    for (let k = 0; k < channels.length; k++) {
      const { data, stride } = channels[k];
      for (let a = i * stride, b = j * stride, end = a + stride; a < end; a++, b++) {
        if (data[a] !== data[b]) return false;
      }
    }
    return true;
  }
  const mask = 2 ** Math.ceil(Math.log2(count * 2)) - 1;
  const slots = new Uint32Array(mask + 1), source = new Uint32Array(count);
  const ids = new Uint32Array(count);
  let size = 0;
  for (let i = 0; i < count; i++) {
    const p = i * 3;
    const h = Math.imul(bits[p], 73856093) ^ Math.imul(bits[p+1], 19349663) ^ Math.imul(bits[p+2], 83492791);
    let slot = (h ^ (h >>> 16)) & mask;
    while (slots[slot] && !identical(i, source[slots[slot] - 1])) slot = (slot + 1) & mask;
    if (!slots[slot]) {
      source[size] = i;
      slots[slot] = ++size;
    }
    ids[i] = slots[slot] - 1;
  }
  // Leave unique triangle lists alone if the extra index costs more than it saves.
  const width = channels.reduce((sum, c) => sum + c.stride, 0);
  const small = size <= 65535; // WebGL reserves 0xffff for primitive restart.
  if ((count - size) * width <= count * (small ? 2 : 4)) return;
  for (const [name, a] of attrs) {
    const n = a.itemSize, out = new a.array.constructor(n * size);
    for (let i = 0; i < size; i++) {
      const from = source[i] * n;
      for (let j = 0; j < n; j++) out[i*n+j] = a.array[from+j];
    }
    const packed = new BufferAttribute(out, n, a.normalized);
    packed.gpuType = a.gpuType;
    g.setAttribute(name, packed);
  }
  g.setIndex(new BufferAttribute(small ? new Uint16Array(ids) : ids, 1));
}
