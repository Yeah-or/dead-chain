// New Year trees. Half of them somebody dressed with love: baubles, a garland,
// warm lights, presents. The other half were dressed by whoever lives here.
// Each is three pieces of geometry: the tree, what hangs on it, and what shines.
import * as THREE from 'three';
import { paint, merge } from './shapes.js';

const { lerp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const FIR = 5.2; // how tall, in metres

// A branch: a ridge that droops and lifts at the tip, with ragged needles on both sides
function bough(len, wide, droop, inner, outer, rand, far) {
  const N = 8, pos = [], col = [], c = new THREE.Color(), a = new THREE.Color(inner), b = new THREE.Color(outer), rows = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = -droop * Math.sin(t * 2.1) * len + 0.1 * len * t ** 3, w = wide * (1 - t) ** 0.6 * (i % 2 ? 1 : 0.42) * (0.85 + rand() * 0.3), z = t * len;
    rows.push({ t, p: [[0, y + 0.1 * wide + 0.05, z], [w, y - 0.22 * w, z + 0.13 * len * (i % 2)], [0, y - 0.1, z], [-w, y - 0.22 * w, z + 0.13 * len * (i % 2)]] });
  }
  const put = (r, k, shade) => { pos.push(...rows[r].p[k]); c.lerpColors(a, b, rows[r].t).multiplyScalar(shade); col.push(c.r, c.g, c.b); };
  // Read all nine rows even at distance. This preserves tip positions and
  // the procedural random stream for the next branch.
  const rowsUsed = far ? [0, 3, 5, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let j = 1; j < rowsUsed.length; j++) for (let k = 0; k < 4; k++) {
    const i = rowsUsed[j - 1], end = rowsUsed[j];
    const l = (k + 1) % 4, shade = k === 0 || k === 3 ? 1 : 0.45;
    for (const [r, q] of [[i, k], [end, k], [i, l], [i, l], [end, k], [end, l]]) put(r, q, shade);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return { g, tip: V(...rows[N].p[0]), mid: V(...rows[5].p[2]) };
}

const sphere = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
function star(r, deep = 0.07) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, d = i % 2 ? r * 0.42 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -deep / 2);
}

export function fir(rand, scary = false, far = false) {
  // Distant decorations still follow the same branches and blink phases.
  const ball = (r, n) => far ? new THREE.IcosahedronGeometry(r, 0) : sphere(r, n);
  const tree = [], hung = [], lit = [], bend = (y) => (scary ? V(0.55 * Math.sin(y * 0.75) * (y / FIR), 0, 0.3 * Math.sin(y * 1.3 + 1) * (y / FIR)) : V(0, 0, 0));
  const hang = (g, color, at, o = {}) => { if (far && (g.type === 'TorusGeometry' || g.type === 'CylinderGeometry' && g.parameters.height < .08)) return;
    hung.push(paint(g, color, { x: at.x, y: at.y, z: at.z, ...o }));
  };
  const shine = (g, color, power, at, blink, o = {}) => {
    const p = paint(g, color, { x: at.x, y: at.y, z: at.z, ...o }), n = p.attributes.position.count, k = p.attributes.color.array;
    for (let i = 0; i < k.length; i++) k[i] *= power;
    p.setAttribute('aBlink', new THREE.BufferAttribute(new Float32Array(n).fill(blink), 1)); lit.push(p); return p;
  };
  // Trunk, following the bend
  for (let i = 0; i < 6; i++) {
    const y0 = (i / 6) * FIR * 0.95 - 0.2, y1 = ((i + 1) / 6) * FIR * 0.95 - 0.2, a = bend(Math.max(0, y0)).setY(y0), b = bend(Math.max(0, y1)).setY(y1), d = b.clone().sub(a), r = (t) => 0.19 * (1 - t * 0.85);
    const g = new THREE.CylinderGeometry(r((i + 1) / 6), r(i / 6), d.length() * 1.05, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
    tree.push(paint(g, scary ? '#2b2322' : '#4b3529', a.add(b).multiplyScalar(0.5)));
  }
  // Whorls of branches, shorter towards the top
  const whorls = scary ? 8 : 10, tips = [];
  const [inner, outer] = scary ? ['#0d1512', '#3a5140'] : ['#123a26', '#3f9560'];
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1), y = lerp(0.85, FIR * 0.93, t ** 0.92), len = lerp(1.75, 0.28, t ** 0.85), n = Math.round(lerp(scary ? 14 : 22, 8, t)), c = bend(y);
    if (!scary || w % 3) tree.push(paint(new THREE.ConeGeometry(len * 0.62, len * 0.62 + 0.35, 9, 1, true), inner, { x: c.x, y: y + 0.08, z: c.z }));
    for (let i = 0; i < n; i++) {
      if (scary && rand() < 0.27) continue; // gaps where something has been through
      const a = (i / n) * 6.283 + w * 0.7 + (rand() - 0.5) * 0.25, l = len * (scary ? 0.7 + rand() * 0.55 : 0.92 + rand() * 0.16);
      const b = bough(l, scary ? 0.15 + l * 0.12 : 0.13 + l * 0.11, scary ? 0.4 + rand() * 0.2 : 0.27, inner, outer, rand, far);
      const m = new THREE.Matrix4().makeRotationY(a).setPosition(c.x, y, c.z);
      tree.push(b.g.applyMatrix4(m)); tips.push({ p: b.tip.applyMatrix4(m), mid: b.mid.applyMatrix4(m), a, t });
    }
  }
  const pick = (k, n) => tips.filter((_, i) => i % n === k);
  const top = bend(FIR).setY(FIR * 0.98);
  if (!scary) {
    const COLORS = ['#c41f2c', '#e0a726', '#2c5fd0', '#d8dde6', '#c41f2c'];
    pick(0, 4).forEach(({ p, t }, i) => {
      const r = lerp(0.13, 0.075, t), at = p.clone().add(V(0, -r - 0.07, 0));
      hang(ball(r), COLORS[i % 5], at); hang(new THREE.CylinderGeometry(r * 0.25, r * 0.25, r * 0.35, 6), '#caa24a', at.clone().add(V(0, r * 1.05, 0)));
    });
    pick(2, 4).forEach(({ p }, i) => { if (i % 5 === 0) { for (const k of [0, 1]) hang(new THREE.TorusGeometry(0.06, 0.022, 5, 10, k ? 3.1 : 6.283), i % 8 ? '#d8dde6' : '#c41f2c', p.clone().add(V(0, -0.13 - k * 0.02, 0))); } });
    // Garland, wound round and down
    const line = [], sag = (t) => 1 - t; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * 6.283 * 5.5, r = lerp(1.62, 0.26, t ** 0.85) * (0.9 + 0.06 * Math.sin(a * 6)); line.push(V(Math.cos(a) * r, lerp(0.75, FIR * 0.9, t ** 0.92) - 0.12 * sag(t) - 0.05 * Math.sin(a * 6), Math.sin(a) * r)); }
    hung.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), far ? 60 : 200, 0.032, far ? 3 : 5), '#e0b13a'));
    for (let i = 0; i < 64; i++) { // lights between the turns of it
      const t = (i + 0.5) / 64, a = t * 6.283 * 8.5 + 1, r = lerp(1.6, 0.24, t ** 0.85), at = V(Math.cos(a) * r, lerp(0.72, FIR * 0.9, t ** 0.92) + 0.02, Math.sin(a) * r);
      shine(new THREE.IcosahedronGeometry(0.048, far ? 0 : 1), ['#ffc56b', '#ff5a44', '#ffc56b', '#6fb4ff', '#7dff9a'][i % 5], 3.4, at, rand());
    }
    shine(star(0.36), '#ffcf5a', 2.3, top.clone().add(V(0, 0.3, 0)), -1);
    // Presents
    [['#b3202d', '#f0c65a', 0.5, 0.36], ['#22508f', '#e8ecf2', 0.38, 0.5], ['#e8e2d2', '#b3202d', 0.44, 0.28], ['#1f6b45', '#f0c65a', 0.32, 0.3]].forEach(([box, bow, w, h], i) => {
      const a = i * 1.45 + 0.4, at = V(Math.cos(a) * 1.25, h / 2 - 0.03, Math.sin(a) * 1.25), ry = a * 1.7;
      hang(new THREE.BoxGeometry(w, h, w), box, at, { ry }); hang(new THREE.BoxGeometry(w * 1.03, h * 1.02, w * 0.16), bow, at, { ry }); hang(new THREE.BoxGeometry(w * 0.16, h * 1.02, w * 1.03), bow, at, { ry });
      for (const s of [-1, 1]) hang(new THREE.TorusGeometry(0.075, 0.024, 5, 10), bow, at.clone().add(V(s * 0.065, h / 2 + 0.05, 0)), { ry, rz: s * 0.5 });
    });
  } else {
    const BONE = '#d6cfb8';
    pick(0, 5).forEach(({ p }, i) => {
      const at = p.clone().add(V(0, -0.34, 0)), out = Math.atan2(p.x, p.z);
      hang(new THREE.CylinderGeometry(0.007, 0.007, 0.26, 4), '#8a7f70', p.clone().add(V(0, -0.1, 0)));
      const turn = (x, y, z) => V(x, y, z).applyAxisAngle(UP, out).add(at);
      if (i % 3 === 0) { // a skull, with something still burning in it
        hang(ball(0.14), BONE, at, { s: [0.92, 1, 1] }); hang(new THREE.BoxGeometry(0.15, 0.09, 0.14), BONE, turn(0, -0.13, 0.045), { ry: out });
        for (const s of [-1, 1]) shine(ball(0.034, 7), '#ff3a1e', 2.6, turn(s * 0.05, 0.005, 0.122), rand());
      } else if (i % 3 === 1) { // an eye that looks outwards
        hang(ball(0.115), '#e9e4da', at); hang(ball(0.058, 10), '#8e1616', turn(0, 0, 0.075)); hang(ball(0.032, 8), '#050505', turn(0, 0, 0.11));
      } else { // a bone on a string
        hang(new THREE.CylinderGeometry(0.026, 0.026, 0.3, 6), BONE, at, { rz: 0.5 });
        for (const s of [-1, 1]) for (const k of [-1, 1]) hang(ball(0.042, 7), BONE, at.clone().add(V(-s * 0.075 + k * 0.03, s * 0.14 + k * 0.015, 0)));
      }
    });
    // Black tinsel, torn and hanging
    const line = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6.283 * 4, r = lerp(1.5, 0.3, t ** 0.85), y = lerp(0.8, FIR * 0.86, t), c = bend(y); line.push(V(c.x + Math.cos(a) * r, y - 0.2 * Math.abs(Math.sin(a * 2.5)), c.z + Math.sin(a) * r)); }
    hung.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), far ? 46 : 130, 0.028, far ? 3 : 4), '#3a1016'));
    for (let i = 0; i < 34; i++) {
      const t = (i + 0.5) / 34, a = t * 6.283 * 6.3 + 1, y = lerp(0.75, FIR * 0.85, t), c = bend(y), r = lerp(1.45, 0.26, t ** 0.85);
      if (rand() < 0.8) shine(new THREE.IcosahedronGeometry(0.046, far ? 0 : 1), i % 4 ? '#ff2a14' : '#8a4dff', 3, V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r), 2 + rand());
    }
    // The tree has a face, and it is looking
    const y = 2.35, c = bend(y), z = 1.3;
    const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b)); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); };
    for (const s of [-1, 1]) shine(shape([[0.1 * s, 0.02], [0.46 * s, 0.3], [0.42 * s, 0.03], [0.24 * s, -0.08]]), '#ff5a1e', 1.9, V(c.x, y + 0.32, c.z + z - 0.42), -2);
    const grin = [], N = 10; for (let i = 0; i <= N; i++) { const x = lerp(-0.62, 0.62, i / N); grin.push([x, 0.5 * x * x + (i % 2 ? -0.12 : 0.05)]); } for (let i = N; i >= 0; i--) { const x = lerp(-0.62, 0.62, i / N); grin.push([x * 0.94, 0.5 * x * x - 0.2 + (i % 2 ? -0.1 : 0.04)]); }
    shine(shape(grin), '#ff5a1e', 1.7, V(c.x, y - 0.28, c.z + z), -2);
    shine(star(0.34), '#ff2a14', 1.5, top.clone().add(V(0.12, 0.1, 0)), 2.5, { rz: 0.7 });
    // Presents: a coffin, tied with a ribbon, and a box something has climbed out of
    const s = new THREE.Shape(); [[-0.16, -0.5], [0.16, -0.5], [0.28, 0.2], [0.15, 0.5], [-0.15, 0.5], [-0.28, 0.2]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b));
    hang(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), '#4a3226', V(1.2, 0, 0.75), { rx: -Math.PI / 2, rz: 0.6 });
    hang(new THREE.BoxGeometry(0.62, 0.3, 0.09), '#8e1620', V(1.2, 0.13, 0.75), { ry: 0.6 });
    for (const [x, z2, ry] of [[-0.21, 0, 0], [0.21, 0, 0], [0, 0.21, 1.571], [0, -0.21, 1.571]]) hang(new THREE.BoxGeometry(0.04, 0.4, 0.46), '#3d1d4f', V(-1.15 + x, 0.18, 0.9 + z2), { ry });
    hang(new THREE.BoxGeometry(0.5, 0.05, 0.5), '#3d1d4f', V(-1.6, 0.1, 1.2), { rx: 0.35, ry: 0.4 });
    for (let i = 0; i < 4; i++) hang(new THREE.ConeGeometry(0.024, 0.26, 5), '#27302a', V(-1.25 + i * 0.065, 0.45, 1.12), { rx: 0.9 });
  }
  return { tree: merge(tree), hung: merge(hung), lit: merge(lit) };
}

// The lights. aBlink: 0 to 1 twinkles in its own time, -1 burns steadily,
// -2 breathes, above 2 flickers like a bad wire.
export function lightsMaterial(uniforms) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = 'attribute float aBlink; uniform float uTime;\n' + s.vertexShader.replace('#include <color_vertex>', /* glsl */ `
      #include <color_vertex>
      { float own = instanceMatrix[3].x * 3. + aBlink * 40.;
      vColor.rgb *= aBlink > 1.5 ? (.25 + step(.35, fract(sin(floor(uTime * 9. + own) * 12.9) * 4375.)) * (.6 + .4 * sin(uTime * 1.3 + own)))
        : aBlink < -1.5 ? .75 + .35 * sin(uTime * 1.7 + instanceMatrix[3].x) : aBlink < 0. ? 1. : .35 + .65 * smoothstep(-.3, .6, sin(uTime * 1.6 + own)); }`);
  };
  mat.customProgramCacheKey = () => 'fir-lights';
  return mat;
}
