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
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.56, emissive: color, emissiveIntensity: glow, ...o });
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
const stem = soft('#22cf57', { glow: 0.08 });
const black = new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.16 });
const white = new THREE.MeshBasicMaterial({ color: '#dde5e6' }) /* just under the bloom threshold */;
const blush = soft('#f08f92', { glow: 0.25, rim: 0, roughness: 0.8 });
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
// Leaf artwork: u runs stem to tip, v runs edge to edge. Returns the colour map
// and a matching height map so the veins catch the light.
function leafMaps() {
  const W = 1024, H = 512;
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [colour, x] = make(), [relief, r] = make();
  const mid = H / 2;
  // Two-tone halves either side of the midrib, deepening towards the stem.
  for (const [top, a, b, c] of [[true, '#0f9a48', '#1fc857', '#4be56a'], [false, '#17b24f', '#35e062', '#8bf77f']]) {
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, a); g.addColorStop(0.45, b); g.addColorStop(1, c);
    x.fillStyle = g; x.fillRect(0, top ? 0 : mid, W, mid);
  }
  r.fillStyle = '#808080'; r.fillRect(0, 0, W, H);
  // A vein is a tapering curve from the midrib out to the edge.
  const vein = (ctx, x0, y0, cx, cy, x1, y1, w0, w1, style) => {
    ctx.fillStyle = style;
    const L = [], R = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, k = 1 - t;
      const px = k * k * x0 + 2 * k * t * cx + t * t * x1, py = k * k * y0 + 2 * k * t * cy + t * t * y1;
      const dx = 2 * k * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * k * (cy - y0) + 2 * t * (y1 - cy);
      const l = Math.hypot(dx, dy) || 1, w = w0 * k + w1 * t;
      L.push([px - (dy / l) * w, py + (dx / l) * w]); R.unshift([px + (dy / l) * w, py - (dx / l) * w]);
    }
    ctx.beginPath(); [...L, ...R].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.fill();
  };
  for (let i = 0; i < 6; i++) {
    const at = 130 + i * 128, reach = 150 - i * 6;
    for (const s of [-1, 1]) {
      const o = s > 0 ? 34 : 0, x1 = at + reach + o, y1 = mid + s * (206 - i * 4);
      // Soft shade behind each vein makes the panels between them look puffy.
      x.filter = r.filter = 'blur(13px)';
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 24, 9, 'rgba(6,110,52,.42)');
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 26, 12, '#3c3c3c');
      x.filter = r.filter = 'blur(1px)';
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 7, 1.5, '#b6ffa0');
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 8, 3, '#a8a8a8');
    }
  }
  x.filter = r.filter = 'blur(12px)';
  vein(x, -20, mid, W / 2, mid, W - 30, mid, 34, 10, 'rgba(6,110,52,.5)');
  vein(r, -20, mid, W / 2, mid, W - 30, mid, 38, 14, '#303030');
  x.filter = r.filter = 'blur(1px)';
  vein(x, -20, mid, W / 2, mid, W - 24, mid, 17, 3, '#cbffb0');
  vein(r, -20, mid, W / 2, mid, W - 24, mid, 18, 5, '#d0d0d0');
  // Pale rim along both edges.
  x.filter = 'none';
  for (const [y0, y1] of [[0, 46], [H, H - 46]]) {
    const g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(205,255,170,.95)'); g.addColorStop(0.4, 'rgba(190,255,160,.6)'); g.addColorStop(1, 'rgba(190,255,160,0)');
    x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, 46);
  }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const map = tex(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: tex(relief) };
}

// A leaf growing along +X: full in the middle, crisp at the tip, folded along
// the midrib, with the tip curling up and back.
function leafGeometry(len, width) {
  const U = 64, V = 48, pos = [], uv = [], idx = [];
  for (let i = 0; i <= U; i++) {
    const u = i / U;
    const w = width * Math.sin(Math.PI * u ** 0.86) ** 0.86 + 0.03 * (1 - u) ** 3;
    const y0 = Math.sin(u * Math.PI) * 0.06 * len + 0.13 * len * u ** 3;
    const z0 = 0.05 * len * Math.sin(u * Math.PI) - 0.16 * len * u ** 3;
    for (let j = 0; j <= V; j++) {
      const a = (j / V) * 6.28319, across = Math.cos(a);
      const thick = 0.026 * Math.min(1, w / 0.05) * Math.sin(a);
      pos.push(u * len, y0 + across * w, z0 + thick + Math.sqrt(across * across + 0.02) * w * 0.3);
      uv.push(u, (across + 1) / 2);
    }
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = i * (V + 1) + j, b = a + 1, c = a + V + 1;
    idx.push(a, b, c, b, c + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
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
  // A small closed smile, drawn along the curve of the body.
  const smile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 6 - 1, x = t * 0.078, y = -0.1 + t * t * 0.036;
    smile.push([x, y, frontAt(x, y) + 0.002]);
  }
  add(body, tube(smile, 0.0135), black).castShadow = false;
  for (const p of [smile[0], smile[12]]) add(body, new THREE.SphereGeometry(0.0135, 12, 10), black, p).castShadow = false;

  // Sprout
  const sprout = joint(body, 0, TALL - 0.03, 0);
  const leafMat = soft('#ffffff', { glow: 0, rim: 0.35, roughness: 0.5, bumpScale: 2.2, ...leafMaps() });
  leafMat.emissiveMap = leafMat.map;
  leafMat.emissiveIntensity = 0.1;
  add(sprout, new THREE.LatheGeometry([[0.1, -0.03], [0.082, 0.015], [0.058, 0.06], [0.05, 0.12], [0.056, 0.17], [0.04, 0.205], [0.001, 0.215]].map((p) => new THREE.Vector2(...p)), 24), stem);
  const leaf = (s, len, width, lift) => {
    const pivot = joint(sprout, 0, 0.165, 0);
    const tilt = joint(pivot, s * 0.015, 0, 0);
    tilt.rotation.z = s * lift;
    const geo = leafGeometry(len, width);
    if (s < 0) { // mirror, keeping the faces pointing outwards
      geo.scale(-1, 1, 1);
      const ix = geo.index.array;
      for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
      geo.computeVertexNormals();
    }
    add(tilt, geo, leafMat);
    return { pivot, s };
  };
  const leaves = [leaf(1, 0.84, 0.225, 0.46), leaf(-1, 0.64, 0.185, 0.26)];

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
      return stepped ? (Math.floor(phase / Math.PI) % 2 ? 'L' : 'R') : null;
    },
  };
}
