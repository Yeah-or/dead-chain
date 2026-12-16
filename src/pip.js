// Pip: a cheerful seedling who came to bury a chain. Built and animated in code.
import * as THREE from 'three';

// Body silhouette: an egg, wider at the bottom. Everything on the face is
// wrapped onto this surface.
const TALL = 0.78, WIDE = 0.66, DEEP = 0.92;
const radiusAt = (y) => {
  const c = THREE.MathUtils.clamp(y / TALL, -1, 1);
  return WIDE * Math.sqrt(1 - c * c) * (1 - 0.15 * c);
};
const frontAt = (x, y) => DEEP * Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x));

// Standard material plus a soft rim so he stays readable at night.
function soft(color, { glow = 0.06, rim = 0.4, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.42, emissive: color, emissiveIntensity: glow, ...o });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += diffuseColor.rgb * fres * ${rim.toFixed(2)};
      #ifdef USE_COLOR
        totalEmissiveRadiance *= vColor.rgb;
      #endif`);
  };
  m.customProgramCacheKey = () => `soft-${rim}`;
  return m;
}
const GREEN = '#00c277';
const skin = soft(GREEN, { vertexColors: true });
const limb = soft('#00b26b');
const leafMat = soft('#1cf050', { glow: 0.1, roughness: 0.5 });
const vein = soft('#10c044', { glow: 0.22, rim: 0 });
const black = new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.16 });
const white = new THREE.MeshBasicMaterial({ color: '#dde5e6' }) /* just under the bloom threshold */;
const blush = soft('#f08f92', { glow: 0.25, rim: 0, roughness: 0.8 });
const mouthIn = new THREE.MeshStandardMaterial({ color: '#4a1014', roughness: 0.7 });
const tongue = soft('#d9525a', { glow: 0.2, rim: 0 });
const shine = new THREE.MeshBasicMaterial({ color: '#8dffc4', transparent: true, opacity: 0.55, depthWrite: false });
const rope = new THREE.MeshStandardMaterial({ color: '#b08a58', roughness: 0.95 });
const stone = new THREE.MeshStandardMaterial({ color: '#98a2b0', roughness: 0.9 });

function add(parent, geo, mat, [x, y, z] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const joint = (parent, x, y, z) => {
  const g = new THREE.Group();
  g.position.set(x, y, z); parent.add(g);
  return g;
};
const tube = (pts, r, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), closed ? 72 : 20, r, 8, closed);

function eggGeometry() {
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const y = -TALL * Math.cos((i / 48) * Math.PI);
    pts.push(new THREE.Vector2(Math.max(radiusAt(y), 1e-4), y));
  }
  const g = new THREE.LatheGeometry(pts, 56);
  g.scale(1, 1, DEEP);
  g.computeVertexNormals();
  // Darker towards the bottom, like the shading in the original art.
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.lerp(0.62, 1.06, THREE.MathUtils.smoothstep(p.getY(i), -0.72, 0.1));
    c[i * 3] = k; c[i * 3 + 1] = k; c[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  // Lathe seams sit at the back, hidden behind the headstone.
  g.rotateY(Math.PI);
  return g;
}

// A flat shape wrapped onto the egg. `outline(t)` gives x,y offsets for t in 0..1.
// Vertices are relative to the shape's centre so it can be scaled (blinking).
function decal(cx, cy, outline, lift, dome = 0) {
  const RINGS = 8, SEG = 44;
  const cz = frontAt(cx, cy);
  const pos = [0, 0, lift + dome], idx = [];
  for (let r = 1; r <= RINGS; r++) for (let i = 0; i < SEG; i++) {
    const f = r / RINGS;
    const [ox, oy] = outline(i / SEG);
    const x = ox * f, y = oy * f;
    pos.push(x, y, frontAt(cx + x, cy + y) - cz + lift + dome * Math.sqrt(1 - f * f));
    const a = 1 + (r - 1) * SEG + i, b = 1 + (r - 1) * SEG + ((i + 1) % SEG);
    if (r === 1) idx.push(0, a, b);
    if (r < RINGS) idx.push(a, a + SEG, b, b, a + SEG, b + SEG);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const oval = (a, b, tilt = 0) => (t) => {
  const x = Math.cos(t * 6.2832) * a, y = Math.sin(t * 6.2832) * b;
  return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
};
// Flat on top, round below: an open, happy mouth.
const grin = (w, h) => (t) => {
  const a = t * 6.2832, c = Math.cos(a), s = Math.sin(a);
  const x = Math.sign(c) * Math.abs(c) ** 0.6 * w;
  return s > 0 ? [x, Math.abs(s) ** 0.35 * h * 0.28] : [Math.sign(c) * Math.abs(c) ** 0.8 * w, s * h];
};

// A plump pointed leaf growing along +X, its broad side facing +Z / -Z.
function leafGeometry(len, width) {
  const U = 26, V = 18, pos = [], idx = [];
  for (let i = 0; i <= U; i++) {
    const u = i / U;
    const w = width * Math.sin(Math.PI * Math.min(1, u ** 0.82)) ** 0.8 + 0.035 * (1 - u);
    const mid = Math.sin(u * Math.PI) * 0.07 * len; // gentle arch
    for (let j = 0; j < V; j++) {
      const a = (j / V) * 6.2832;
      const across = Math.cos(a);
      pos.push(u * len, mid + across * w, Math.sin(a) * 0.045 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) + across * across * w * 0.16);
    }
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = i * V + j, b = i * V + ((j + 1) % V);
    idx.push(a, b, a + V, b, b + V, a + V);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function tombTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.textAlign = 'center';
  for (const [o, col] of [[2, 'rgba(235,242,250,.6)'], [0, '#1a2029']]) {
    x.fillStyle = col;
    x.font = '700 104px "Grenze Gotisch", Georgia, serif'; x.fillText('R.I.P.', 128 + o, 112 + o);
    x.font = '700 60px "Grenze Gotisch", Georgia, serif'; x.fillText('the chain', 128 + o, 184 + o);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const BASE = 1.0; // height of the body's centre above the ground

export function createPip() {
  const root = new THREE.Group();
  const body = joint(root, 0, BASE, 0);
  add(body, eggGeometry(), skin);

  // Face
  const onFace = (cx, cy) => joint(body, cx, cy, frontAt(cx, cy));
  const eyes = [];
  for (const s of [-1, 1]) {
    const x = s * 0.275, y = 0.13;
    const eye = onFace(x, y);
    const flat = (geo, mat) => { const m = add(eye, geo, mat); m.castShadow = false; return m; };
    flat(decal(x, y, oval(0.125, 0.16), 0.006, 0.03), black);
    const spot = (ox, oy, r, ry) => {
      const g = decal(x + ox, y + oy, oval(r, ry), 0.034, 0.004);
      g.translate(ox, oy, frontAt(x + ox, y + oy) - frontAt(x, y));
      flat(g, white);
    };
    spot(0.005, 0.066, 0.043, 0.05);
    spot(0.005, -0.04, 0.026, 0.029);
    eyes.push(eye);
    const cx = s * 0.44, cy = -0.07;
    add(onFace(cx, cy), decal(cx, cy, oval(0.105, 0.062), 0.006), blush).castShadow = false;
  }
  const mouth = onFace(0, -0.07);
  add(mouth, decal(0, -0.07, grin(0.132, 0.2), 0.005), black).castShadow = false;
  add(mouth, decal(0, -0.07, grin(0.108, 0.172), 0.009), mouthIn).castShadow = false;
  const tongueGeo = decal(0, -0.175, oval(0.072, 0.055), 0.012, 0.008);
  tongueGeo.translate(0, -0.105, frontAt(0, -0.175) - frontAt(0, -0.07));
  add(mouth, tongueGeo, tongue).castShadow = false;
  const gloss = add(onFace(0.25, 0.52), decal(0.25, 0.52, oval(0.05, 0.1, 0.65), 0.005), shine);
  gloss.castShadow = gloss.receiveShadow = false;

  // Sprout
  const sprout = joint(body, 0, TALL - 0.03, 0);
  add(sprout, new THREE.CylinderGeometry(0.052, 0.075, 0.2, 14), leafMat, [0, 0.08, 0]);
  const leaf = (s, len, width, lift) => {
    const pivot = joint(sprout, 0, 0.15, 0);
    const blade = joint(pivot, 0, 0, 0);
    if (s < 0) blade.rotation.y = Math.PI;
    const tilt = joint(blade, 0, 0, 0);
    tilt.rotation.z = lift;
    add(tilt, leafGeometry(len, width), leafMat);
    for (const z of [-1, 1]) {
      const arch = (u) => Math.sin(u * Math.PI) * 0.07 * len;
      const at = (u, v = 0) => [u * len, arch(u) + v, z * 0.047 + v * v * 0.3];
      add(tilt, tube([at(0.2), at(0.45), at(0.65), at(0.84)], 0.011), vein).castShadow = false;
      for (const [u, d] of [[0.4, 1], [0.48, -1], [0.6, 1]]) add(tilt, tube([at(u), at(u + 0.1, d * width * 0.24), at(u + 0.17, d * width * 0.42)], 0.008), vein).castShadow = false;
    }
    return { pivot, s };
  };
  const leaves = [leaf(1, 0.82, 0.21, 0.5), leaf(-1, 0.62, 0.175, 0.3)];

  // The headstone he is hauling around, tied on with a rope
  const tomb = joint(body, 0, 0.0, -0.69);
  const s = new THREE.Shape();
  s.moveTo(-0.34, -0.42); s.lineTo(-0.34, 0.14); s.absarc(0, 0.14, 0.34, Math.PI, 0, true); s.lineTo(0.34, -0.42);
  add(tomb, new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }), stone, [0, 0, -0.06]);
  add(tomb, new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: tombTexture(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0.04, -0.093], [1, 1, 1], [0, Math.PI, 0]).castShadow = false;
  const loop = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.2832, back = Math.max(0, -Math.cos(a));
    const y = -0.4 + back * 0.12, r = radiusAt(y) + 0.015;
    const x = Math.sin(a) * r;
    loop.push([x, y, Math.abs(x) < 0.4 && back > 0 ? -0.8 : Math.cos(a) * r * DEEP]);
  }
  add(body, tube(loop, 0.026, true), rope);

  // Stubby arms and feet
  const arm = (k) => {
    const shoulder = joint(body, k * 0.58, -0.02, 0.02);
    shoulder.rotation.z = k * 0.5;
    const swing = joint(shoulder, 0, 0, 0);
    add(swing, new THREE.SphereGeometry(1, 24, 18), limb, [0, -0.2, 0], [0.135, 0.265, 0.15]);
    return { shoulder, swing, k };
  };
  const leg = (k) => {
    const hip = joint(body, k * 0.27, -0.56, 0);
    add(hip, new THREE.CapsuleGeometry(0.155, 0.13, 8, 18), limb, [0, -0.17, 0]);
    add(hip, new THREE.SphereGeometry(1, 22, 16), limb, [0, -0.33, 0.06], [0.175, 0.11, 0.235]);
    return hip;
  };
  const arms = [arm(1), arm(-1)], legs = [leg(1), leg(-1)];

  let phase = 0, run = 0, lean = 0, blink = 2, air = 0, wasAir = false;
  // Springs: `sq` squashes the body on landing, `flop` drags the leaves behind.
  const sq = { x: 0, v: 0 }, flop = { x: 0, v: 0 }, sway = { x: 0, v: 0 };
  const spring = (s, target, k, d, dt) => { s.v += ((target - s.x) * k - s.v * d) * dt; s.x += s.v * dt; };
  const { lerp, damp, clamp } = THREE.MathUtils;

  return {
    root,
    // speed in m/s, turn in rad/s (for leaning), airborne flag, beat 0..1
    // Returns 'L' or 'R' on the frame a foot lands.
    update(dt, { speed, turn, airborne, beat, time }) {
      run = damp(run, clamp(speed / 10, 0, 1), 8, dt);
      air = damp(air, airborne ? 1 : 0, 16, dt);
      const before = Math.floor(phase / Math.PI);
      phase += dt * 16.5 * run * (1 - air * 0.75);
      const stepped = !airborne && run > 0.3 && Math.floor(phase / Math.PI) !== before;
      if (airborne && !wasAir) sq.v += 3.2;
      if (!airborne && wasAir) sq.v -= 5;
      wasAir = airborne;

      const swing = Math.sin(phase), idle = Math.sin(time * 2.1);
      legs.forEach((hip, i) => {
        const p = phase + i * Math.PI;
        hip.rotation.x = lerp(-Math.sin(p) * 1.15 * run, i ? 0.75 : -0.8, air);
        hip.position.y = -0.56 + Math.max(0, Math.cos(p)) * 0.13 * run * (1 - air);
      });
      arms.forEach(({ shoulder, swing: g, k }, i) => {
        const p = phase + i * Math.PI;
        g.rotation.x = lerp(Math.sin(p) * 1.15 * run + 0.25 * run, -0.3, air);
        shoulder.rotation.z = k * (lerp(0.5 + idle * 0.06, 0.85, run) + air * 1.35);
      });

      lean = damp(lean, clamp(turn * 0.09, -0.42, 0.42), 9, dt);
      const hop = Math.abs(Math.sin(phase + 0.5));
      spring(sq, 0, 260, 17, dt);
      const stretch = clamp(sq.x + (hop - 0.5) * 0.09 * run + idle * 0.012 * (1 - run) + beat * 0.012, -0.28, 0.28);
      body.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      body.position.y = BASE + run * hop * 0.12 + Math.min(0, stretch) * 0.75;
      body.rotation.set(run * 0.2 - air * 0.12, swing * 0.2 * run + (1 - run) * Math.sin(time * 0.6) * 0.16, lean + swing * 0.085 * run + (1 - run) * Math.sin(time * 1.05) * 0.035);

      spring(flop, -run * 0.3 - (hop - 0.5) * 0.5 * run + (airborne ? 0.2 : 0), 150, 11, dt);
      spring(sway, -lean * 1.1 - swing * 0.12 * run + Math.sin(time * 1.4) * 0.05, 120, 10, dt);
      sprout.rotation.set(flop.x * 0.9, 0, sway.x);
      for (const { pivot, s: side } of leaves) pivot.rotation.set(flop.x * 0.35, side * run * 0.28, side * (flop.x * 0.45 + Math.sin(time * 1.9 + side) * 0.04));
      tomb.rotation.set(0.04 + Math.sin(phase * 2 + 0.8) * 0.05 * run, 0, swing * 0.07 * run);

      blink -= dt;
      if (blink < -0.12) blink = 1.8 + Math.random() * 3;
      for (const e of eyes) e.scale.y = damp(e.scale.y, blink < 0 ? 0.08 : 1, 45, dt);
      mouth.scale.y = damp(mouth.scale.y, airborne ? 1.25 : 1, 12, dt);
      return stepped ? (Math.floor(phase / Math.PI) % 2 ? 'L' : 'R') : null;
    },
  };
}
