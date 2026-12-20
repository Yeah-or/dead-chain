import { BufferAttribute, BufferGeometry } from 'three';

// Block models duplicate each corner for its face colour and normal. The
// opaque depth pass only consumes the rest position and the packed skin.
// Compare all six 32-bit words so even a single bit of joint weight matters.
export function blockDepth(g) {
  const { position, skinIndex, skinWeight } = g.attributes;
  const words = a => new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4);
  const p = words(position.array), joints = words(skinIndex.array), w = words(skinWeight.array);
  const n = position.count, mask = 2 ** Math.ceil(Math.log2(n * 2)) - 1;
  const slots = new Uint32Array(mask + 1), remap = new Uint32Array(n), source = new Uint32Array(n);
  let size = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2];
    const hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    let slot = (hash ^ (hash >>> 16)) & mask;
    while (slots[slot]) {
      const j = source[slots[slot] - 1], b = j * 3;
      if (x === p[b] && y === p[b + 1] && z === p[b + 2] && joints[i] === joints[j] &&
          w[i * 2] === w[j * 2] && w[i * 2 + 1] === w[j * 2 + 1]) break;
      slot = (slot + 1) & mask;
    }
    if (!slots[slot]) {
      source[size] = i;
      slots[slot] = ++size;
    }
    remap[i] = slots[slot] - 1;
  }

  const depth = new BufferGeometry();
  for (const name of ['position', 'skinIndex', 'skinWeight']) {
    const { array, itemSize, normalized } = g.attributes[name];
    const out = new array.constructor(size * itemSize), input = words(array), output = words(out);
    const stride = itemSize * array.BYTES_PER_ELEMENT / 4;
    for (let i = 0; i < size; i++) {
      const start = source[i] * stride;
      for (let k = 0; k < stride; k++) output[i * stride + k] = input[start + k];
    }
    depth.setAttribute(name, new BufferAttribute(out, itemSize, normalized));
  }
  // Preserve triangle order and winding. 0xffff is reserved for restart.
  const order = g.index.array, indices = size <= 65535 ? new Uint16Array(order.length) : new Uint32Array(order.length);
  for (let i = 0; i < order.length; i++) indices[i] = remap[order[i]];
  depth.setIndex(new BufferAttribute(indices, 1));
  return depth;
}
