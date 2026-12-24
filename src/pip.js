// Pip: a cheerful seedling who came to bury a chain. Built and animated in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, noiseAt, uniforms } from './materials.js';
import { R } from './sphere.js';
import { leafMaps, leafGeometry } from './leaf.js';
import { FRACTURE_TIME, stoneBreak } from './stone-break.js';

// Body silhouette: an egg, wider at the bottom. Everything on the face is
// wrapped onto this surface.
const TALL = 0.78, WIDE = 0.66, DEEP = 0.92;
const radiusAt = (y) => {
  const c = THREE.MathUtils.clamp(y / TALL, -1, 1);
  return WIDE * Math.sqrt(1 - c * c) * (1 - 0.15 * c);
};
const frontAt = (x, y) => DEEP * Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x));

// Standard material plus a soft rim so he stays readable at night.
function soft(color, { glow = 0.06, rim = 0.4, velvet = false, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.56, emissive: color, emissiveIntensity: glow, ...o });
  const uRim = { value: +rim.toFixed(2) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = uRim;
    if (velvet) {
      s.uniforms.uNoise = uniforms.uNoise;
      s.vertexShader = 'varying vec3 vPeel;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeel = position;');
      s.fragmentShader = NOISE + 'varying vec3 vPeel;\n' + s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float fuzz = 1. - smoothstep(.005, .019, length(fwidth(vPeel)));
        float grain = (vnoise(vPeel * 105.) - .5) * fuzz;
        diffuseColor.rgb *= 1. + .15 * grain;
        diffuseColor.rgb += vec3(.014, .012, .001) * smoothstep(.3, .75, vPeel.y);`);
    }
    s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += diffuseColor.rgb * fres * uRim;
      ${velvet ? 'totalEmissiveRadiance += vec3(.043,.108,.021) * fres * (1. + grain);' : ''}
      #ifdef USE_COLOR
        totalEmissiveRadiance *= vColor.rgb;
      #endif`);
  };
  m.customProgramCacheKey = () => `soft-${velvet}`;
  return m;
}
const GREEN = '#39cd6a';
const skin = soft(GREEN, { vertexColors: true, velvet: true, glow: 0.10, rim: .53, roughness: .71 });
const limb = soft('#23b964', { velvet: true, roughness: .68 });
const stem = soft('#22cf57', { glow: 0.08 });
const black = new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.16 });
const white = new THREE.MeshBasicMaterial({ color: '#dde5e6' }) /* just under the bloom threshold */;
const blush = soft('#ff969e', { glow: 0.25, rim: 0, roughness: 0.8, vertexColors: true });
const rope = new THREE.MeshStandardMaterial({ color: '#d3a464', roughness: 0.86, vertexColors: true });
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
    // Lime crown and cooler underside. Bake the stem's contact shadow
    // into the egg so the join remains shaded without dynamic shadows.
    const top = THREE.MathUtils.smoothstep(p.getY(i), -.15, .78);
    const shade = 1 - .28 * THREE.MathUtils.smoothstep(p.getY(i), .744, .78);
    c[i * 3] = k * (1 + 2.6 * top) * shade;
    c[i * 3 + 1] = k * (1 + .085 * top) * shade;
    c[i * 3 + 2] = k * (1.28 - .56 * top) * shade;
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
// Headstone: rough granite for the whole block, and a face with the inscription
// cut into it, a crack, chips and moss. The second canvas is the relief.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const texture = (c, color) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function granite() {
  const S = 512, c = canvas(S, S), b = canvas(S, S), x = c.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#8e97a3'; x.fillRect(0, 0, S, S); y.fillStyle = '#808080'; y.fillRect(0, 0, S, S);
  const dab = (px, py, r, col, relief) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (px + ox < -r || px + ox > S + r || py + oy < -r || py + oy > S + r) continue;
    for (const [g, k] of [[x, col], [y, relief]]) { if (!k) continue; const f = g.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); f.addColorStop(0, k); f.addColorStop(1, k.replace(/[\d.]+\)$/, '0)')); g.fillStyle = f; g.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } } };
  for (let i = 0; i < 70; i++) dab(rnd() * S, rnd() * S, 40 + rnd() * 80, i % 2 ? 'rgba(55,64,78,0.22)' : 'rgba(190,200,208,0.16)', i % 2 ? 'rgba(60,60,60,0.25)' : 'rgba(190,190,190,0.2)');
  for (let i = 0; i < 5200; i++) { const d = rnd(); dab(rnd() * S, rnd() * S, 1.2 + rnd() * 2.6, d < 0.45 ? 'rgba(40,46,56,0.5)' : d < 0.8 ? 'rgba(205,212,218,0.45)' : 'rgba(120,112,104,0.5)', d < 0.45 ? 'rgba(40,40,40,0.4)' : 'rgba(200,200,200,0.3)'); }
  for (let i = 0; i < 46; i++) dab(rnd() * S, rnd() * S, 4 + rnd() * 7, 'rgba(36,42,52,0.6)', 'rgba(0,0,0,0.75)'); // pits
  const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 1.5); return t; };
  return { map: wrap(texture(c, true)), bumpMap: wrap(texture(b)) };
}
// What is written on him. Drawn over the granite, so everything but the marks is clear.
function inscription(name = 'Injective') {
  const S = 1024, c = canvas(S, S), b = canvas(S, S), x = c.getContext('2d'), y = b.getContext('2d');
  y.fillStyle = '#b0b0b0'; y.fillRect(0, 0, S, S);
  for (const g of [x, y]) { g.textAlign = 'center'; g.lineCap = g.lineJoin = 'round'; }
  // Centred on the ink itself, so the last full stop doesn't push a line aside
  const letters = (text, size, py) => {
    const font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    x.font = y.font = font;
    const m = x.measureText(text), cx = S / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
    // Lit lower lip and shaded upper lip of the cut, then the white paint in it
    x.fillStyle = 'rgba(226,234,242,.5)'; x.fillText(text, cx, py + 6);
    x.strokeStyle = 'rgba(14,19,27,.92)'; x.lineWidth = 11; x.strokeText(text, cx, py - 3);
    x.fillStyle = '#f2f5f8'; x.fillText(text, cx, py);
    y.strokeStyle = '#707070'; y.lineWidth = 10; y.strokeText(text, cx, py);
    y.fillStyle = '#383838'; y.fillText(text, cx, py);
  };
  letters('R.I.P.', 318, 432);
  letters(name, name.length < 5 ? 250 : 204, name.length < 5 ? 716 : 702);
  // Two thin rules either side of a small diamond
  for (const [g, col, w] of [[x, 'rgba(14,19,27,.9)', 12], [x, '#e6ebf0', 6], [y, '#484848', 9]]) {
    g.strokeStyle = g.fillStyle = col; g.lineWidth = w;
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(S / 2 + k * 56, 503); g.lineTo(S / 2 + k * 260, 503); g.stroke(); }
    g.beginPath(); g.moveTo(S / 2, 481); g.lineTo(S / 2 + 22, 503); g.lineTo(S / 2, 525); g.lineTo(S / 2 - 22, 503); g.closePath(); g.stroke(); g.fill();
  }
  // An incised two-leaf crest in the stone's arch. Keep it above the type.
  for (const [g, dark, light] of [[x, '#222d35', '#c8edbd'], [y, '#303030', '#5a5a5a']]) {
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(512, 169);
      g.quadraticCurveTo(512 + 12*side, 109, 512 + 112*side, 111);
      g.quadraticCurveTo(512 + 89*side, 175, 512, 169);
      g.strokeStyle = dark; g.lineWidth = 12; g.stroke(); g.fillStyle = light; g.fill();
      g.beginPath(); g.moveTo(512, 168); g.lineTo(512 + 76*side, 129);
      g.lineWidth = 5; g.stroke();
    }
  }
  // A crack running down from the shoulder
  const crack = (px, py, a, n, w) => { const pts = [[px, py]]; for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 1.1; px += Math.cos(a) * 30; py += Math.sin(a) * 30; pts.push([px, py]); if (w > 5 && i % 4 === 2) crack(px, py, a + (rnd() < 0.5 ? 0.9 : -0.9), 3, w * 0.5); }
    for (const [g, col, o, k] of [[x, 'rgba(225,232,240,.4)', 4, 1], [x, 'rgba(12,16,23,.95)', 0, 1], [y, '#101010', 0, 1.3]]) { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); pts.forEach(([u, v], i) => (i ? g.lineTo(u + o, v + o) : g.moveTo(u + o, v + o))); g.stroke(); } };
  crack(950, 330, 1.9, 7, 7); crack(60, 830, -0.5, 4, 6); // clear of the letters
  // Moss creeping up from the foot and rain streaks from the top
  for (let i = 0; i < 620; i++) { const u = rnd(), edge = Math.abs(u - 0.5) * 2, h = rnd() ** 2.4 * (70 + 230 * edge ** 2.5), r = 5 + rnd() * 13; x.fillStyle = `rgba(${46 + rnd() * 50 | 0},${84 + rnd() * 62 | 0},${40 + rnd() * 24 | 0},${0.45 + rnd() * 0.45})`; x.beginPath(); x.arc(u * S, S - h, r, 0, 6.3); x.fill(); y.fillStyle = `rgba(${215 + rnd() * 40 | 0},${225},${225},.6)`; y.beginPath(); y.arc(u * S, S - h, r, 0, 6.3); y.fill(); }
  for (let i = 0; i < 16; i++) { const u = rnd() * S, l = 160 + rnd() * 380, g = x.createLinearGradient(0, 0, 0, l); g.addColorStop(0, 'rgba(20,28,36,.3)'); g.addColorStop(1, 'rgba(20,28,36,0)'); x.fillStyle = g; x.fillRect(u, 0, 6 + rnd() * 20, l); }
  return { map: texture(c, true), bumpMap: texture(b) };
}
// The block: shoulders, a raised rim around the sunken face, chipped corners
// and a foot still caked with the earth it was pulled out of.
const outline = (w, foot, spring, r) => {
  const s = new THREE.Shape(), n = w - r;
  s.moveTo(-w, foot); s.lineTo(-w, spring); s.lineTo(-n, spring); s.lineTo(-n, spring + 0.035);
  s.absarc(0, spring + 0.035, n, Math.PI, 0, true); s.lineTo(n, spring); s.lineTo(w, spring); s.lineTo(w, foot);
  return s;
};
function chipped(shape, depth, bevel, amount) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 22 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // The same corner is many vertices: move them by where they are, not which
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = Math.sin(a * 31 + b * 17) * Math.sin(b * 43 - c * 19 + a * 7);
    p.setXYZ(i, a - Math.sign(a) * amount * Math.max(0, k), b - amount * Math.max(0, k) * (b > 0 ? 1 : 0), c);
  }
  g.computeVertexNormals();
  return g;
}

const BASE = 1.0; // height of the body's centre above the ground

export function createPip() {
  const root = new THREE.Group();
  const body = joint(root, 0, BASE, 0);
  add(body, eggGeometry(), skin);

  // Face
  const onFace = (cx, cy) => joint(body, cx, cy, frontAt(cx, cy));
  const eyes = []; let slid = 0;
  const quietEyes = new THREE.Group();
  quietEyes.name = 'Closed eyelids';
  quietEyes.visible = false;
  body.add(quietEyes);
  let flight = 0, recovery = 0;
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
    const arc = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1, px = x + .108 * t, py = y + .026 - .05 * t*t;
      arc.push([px, py, frontAt(px, py) + .006]);
    }
    add(quietEyes, tube(arc, .015), black).castShadow = false;
    const cx = s * 0.44, cy = -0.07;
    const cheek = decal(cx, cy, oval(0.105, 0.062), 0.006, .003);
    const at = cheek.attributes.position, pink = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i) / .105, v = at.getY(i) / .062;
      const light = 1 - (u*u + v*v) * .32 + v * .18;
      pink.set([.96 + light * .08, light * 1.19, light * 1.1], i * 3);
    }
    cheek.setAttribute('color', new THREE.BufferAttribute(pink, 3));
    add(onFace(cx, cy), cheek, blush).castShadow = false;
  }
  // A small closed smile, drawn along the curve of the body.
  const smile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 6 - 1, x = t * 0.078, y = -0.1 + t * t * 0.036;
    smile.push([x, y, frontAt(x, y) + 0.002]);
  }
  const calm = [add(body, tube(smile, 0.0135), black)];
  for (const p of [smile[0], smile[12]]) calm.push(add(body, new THREE.SphereGeometry(0.0135, 12, 10), black, p));
  for (const m of calm) m.castShadow = false;
  // The rest of his face. He has no teeth: an open mouth is dark, with a tongue in it.
  // gape: a round mouth for a fright. grin: a wide open laugh. brows: only there when he feels something
  const tongue = soft('#ec6f84', { glow: 0.2, rim: 0, roughness: 0.6 });
  const mouthOf = (cy, outline, tx, ty, toy) => {
    const j = onFace(0, cy), put = (g, mat) => { const m = add(j, g, mat); m.castShadow = false; return m; };
    put(decal(0, cy, outline, 0.004), black);
    const g = decal(0, cy + toy, oval(tx, ty), 0.008, 0.006); g.translate(0, toy, frontAt(0, cy + toy) - frontAt(0, cy)); put(g, tongue);
    j.visible = false; return j;
  };
  const gape = mouthOf(-0.118, oval(0.05, 0.062), 0.03, 0.022, -0.034);
  const grin = mouthOf(-0.1, (t) => { const a = t * 6.2832, up = Math.sin(a) >= 0; return [Math.cos(a) * 0.092, Math.sin(a) * (up ? 0.016 : 0.08)]; }, 0.05, 0.03, -0.046);
  const brows = [-1, 1].map((sd) => {
    const x = sd * 0.275, y = 0.345, j = onFace(x, y), pts = [];
    for (let i = 0; i <= 8; i++) { const dx = (i / 4 - 1) * 0.075; pts.push([dx, 0.012 * (1 - (dx / 0.075) ** 2), frontAt(x + dx, y) - frontAt(x, y) + 0.004]); }
    add(j, tube(pts, 0.012), black).castShadow = false;
    for (const q of [pts[0], pts[8]]) add(j, new THREE.SphereGeometry(0.012, 10, 8), black, q).castShadow = false;
    j.visible = false; return { j, sd, y: j.position.y };
  });
  const feel = { fear: 0, joy: 0, ouch: 0 };

  // Sprout
  const sprout = joint(body, 0, TALL - 0.03, 0);
  const leafMat = soft('#ffffff', { glow: 0, rim: 0.35, roughness: 0.5, bumpScale: 2.2, ...leafMaps() });
  leafMat.emissiveMap = leafMat.map;
  leafMat.emissiveIntensity = 0.1;
  add(sprout, new THREE.LatheGeometry([[0.1, -0.03], [0.082, 0.015], [0.058, 0.06], [0.05, 0.12], [0.056, 0.17], [0.04, 0.205], [0.001, 0.215]].map((p) => new THREE.Vector2(...p)), 24), stem);
  const rest0 = new THREE.Vector3();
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
    const blade = add(tilt, geo, leafMat), hold = new THREE.Vector3(), at = geo.attributes.position; let n = 0;
    for (let i = 0; i < at.count; i++) if (Math.abs(Math.abs(at.getX(i)) / len - 0.5) < 0.04) { hold.add(rest0.fromBufferAttribute(at, i)); n++; } // where a hand would close on it
    return { pivot, tilt, blade, hold: hold.divideScalar(n || 1), s, len, lift };
  };
  const leaves = [leaf(1, 0.84, 0.225, 0.46), leaf(-1, 0.64, 0.185, 0.26)];

  // The headstone he is hauling around, tied on with a rope
  const tomb = joint(body, 0, 0.0, -0.69);
  const rock = granite(), face = inscription();
  Object.assign(stone, { ...rock, bumpScale: 3, emissive: new THREE.Color('#8a97ab'), emissiveMap: rock.map, emissiveIntensity: 0.16 }); // never lost in the dark
  add(tomb, chipped(outline(0.335, -0.42, 0.15, 0.035), 0.09, 0.022, 0.012), stone, [0, 0, -0.05]);
  const rim = outline(0.335, -0.42, 0.15, 0.035), inside = outline(0.293, -0.36, 0.135, 0.035);
  rim.holes.push(new THREE.Path(inside.getPoints(22)));
  add(tomb, chipped(rim, 0.012, 0.009, 0.006), stone, [0, 0, -0.1]);
  add(tomb, chipped(new THREE.Shape([[-0.37, -0.47], [0.37, -0.47], [0.37, -0.4], [-0.37, -0.4]].map((q) => new THREE.Vector2(...q))), 0.14, 0.018, 0.012), stone, [0, 0, -0.085]);
  // UVs of the inscription follow the same outline, so nothing hangs over the edge
  const plate = new THREE.ShapeGeometry(inside, 22), at = plate.attributes.position, uv = plate.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 - at.getX(i) / 0.64, 0.5 + (at.getY(i) - 0.045) / 0.83);
  const ix = plate.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  plate.computeVertexNormals();
  const label = add(tomb, plate, new THREE.MeshStandardMaterial({ ...face, bumpScale: 5, transparent: true, depthWrite: false, roughness: 0.85, emissive: '#ffffff', emissiveMap: face.map, emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0, -0.0735]);
  label.castShadow = false;
  // Clods and a few blades of grass that came along
  const weed = new THREE.MeshStandardMaterial({ color: '#3c6b34', roughness: 0.9 });
  const earth = new THREE.MeshStandardMaterial({ color: '#4a3a33', roughness: 1 });
  for (let i = 0; i < 13; i++) add(tomb, new THREE.IcosahedronGeometry(0.03 + rnd() * 0.028, 1), earth, [-0.35 + i * 0.058 + rnd() * 0.02, -0.485 + rnd() * 0.02, -0.07 + (rnd() - 0.5) * 0.12], [1.3, 0.75, 1], [rnd() * 3, rnd() * 3, 0]);
  for (let i = 0; i < 9; i++) { const u = (i < 5 ? -1 : 1) * (0.2 + rnd() * 0.16); add(tomb, new THREE.ConeGeometry(0.009, 0.09 + rnd() * 0.07, 4).translate(0, 0.04, 0), weed, [u, -0.4, -0.12], [1, 1, 0.5], [-0.25 + rnd() * 0.2, 0, (rnd() - 0.5) * 0.9]); }
  // Static parts move with the whole stone, even when Pip puts it down.
  // Bake local transforms once, keeping the transparent nameplate separate.
  function batch(group, mat) {
    const parts = group.children.filter(m => m.material === mat);
    const merged = mergeGeometries(parts.map(m => {
      m.updateMatrix();
      return m.geometry.applyMatrix4(m.matrix);
    }));
    group.remove(...parts);
    return add(group, merged, mat);
  }
  batch(tomb,stone);
  const soil = batch(tomb,earth), grass = batch(tomb,weed);
  // Tied round stone and all; with the stone off it hangs loose round his belly
  const ropes = [true, false].map((tight) => {
  const loop = [], tied = joint(body, 0, 0, 0);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.2832, back = Math.max(0, -Math.cos(a));
    const y = tight ? -0.4 + back * 0.12 : -0.43 + 0.035 * Math.sin(a * 3 + 1) - 0.05 * back, r = radiusAt(y) + (tight ? 0.015 : 0.03);
    const x = Math.sin(a) * r;
    loop.push([x, y, tight && Math.abs(x) < 0.47 && back > 0 ? -0.825 : Math.cos(a) * r * DEEP]);
  }
  // Two strands twisted round each other
  const path = new THREE.CatmullRomCurve3(loop.map((p) => new THREE.Vector3(...p)), true), N = 520, frames = path.computeFrenetFrames(N, true);
  for (const side of [0, Math.PI]) {
    const strand = [];
    for (let i = 0; i < N; i++) { const a = side + (i / N) * 6.2832 * 46; strand.push(path.getPointAt(i / N).addScaledVector(frames.normals[i], Math.cos(a) * 0.0135).addScaledVector(frames.binormals[i], Math.sin(a) * 0.0135)); }
    // Colour the ridges of the twist once; no fibre shader needed at runtime.
    const braid = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand, true), 620, .0165, 5, true);
    const t = braid.attributes.uv, flax = new Float32Array(t.count * 3);
    for (let v = 0; v < t.count; v++) {
      const k = .85 + .15 * Math.cos(Math.PI * 2 * (t.getX(v) * 90 - t.getY(v))) + .10 * (side ? -1 : 1);
      flax.set([k, k, k], v * 3);
    }
    braid.setAttribute('color', new THREE.BufferAttribute(flax, 3));
    add(tied, braid, rope);
  }
  batch(tied, rope);
  return tied;
  });
  ropes[1].visible = false;
  let spare = null; // what he was carrying, while he is without it
  let fracture, freed = false;
  const splinters = () => fracture ??= stoneBreak(root, tomb, stone, label.material, inside);

  // Stubby arms and feet
  const arm = (k) => {
    const shoulder = joint(body, k * 0.58, -0.02, 0.02);
    shoulder.rotation.z = k * 0.5;
    const swing = joint(shoulder, 0, 0, 0);
    // A soft taper at the shoulder and a fuller rounded pad at the grip.
    // Reuse the same number of vertices whether carrying a tool or running.
    const pad = new THREE.SphereGeometry(1, 24, 18), at = pad.attributes.position;
    for (let j = 0; j < at.count; j++) {
      const y = at.getY(j), r = 1 - .21*y + .035*(1 - y*y);
      at.setXYZ(j, at.getX(j)*r, y, at.getZ(j)*r);
    }
    pad.computeVertexNormals();
    add(swing, pad, limb, [0, -0.2, 0], [0.133, 0.265, 0.149]);
    return { shoulder, swing, k };
  };
  const leg = (k) => {
    const hip = joint(body, k * 0.27, -0.56, 0);
    add(hip, new THREE.CapsuleGeometry(0.155, 0.13, 8, 18), limb, [0, -0.17, 0]);
    add(hip, new THREE.SphereGeometry(1, 22, 16), limb, [0, -0.33, 0.06], [0.175, 0.11, 0.235]);
    return hip;
  };
  const arms = [arm(1), arm(-1)], legs = [leg(1), leg(-1)];

  let was = 0, surge = 0, phase = 0, run = 0, lean = 0, blink = 2, air = 0, wasAir = false, stroke = 0, wasIn = false;
  // Springs: `sq` squashes the body on landing, `flop` drags the leaves behind.
  const sq = { x: 0, v: 0 }, flop = { x: 0, v: 0 }, sway = { x: 0, v: 0 };
  const spring = (s, target, k, d, dt) => { s.v += ((target - s.x) * k - s.v * d) * dt; s.x += s.v * dt; };
  const { lerp, damp, clamp } = THREE.MathUtils;

  // Lowest point of a posed foot. The pad is an ellipsoid, so its support
  // along the local up vector is exact even with the body leaning into a turn.
  const soleUp = new THREE.Vector3(), padUp = new THREE.Vector3(), inverse = new THREE.Quaternion();
  function footSupport() {
    let low = Infinity;
    for (const hip of legs) {
      const n = padUp.copy(soleUp).applyQuaternion(inverse.copy(hip.quaternion).invert());
      const radius = Math.sqrt((n.x*.175)**2 + (n.y*.11)**2 + (n.z*.235)**2);
      low = Math.min(low, soleUp.dot(hip.position) - .33*n.y + .06*n.z - radius);
    }
    return -low;
  }
  function plantFeet(clearance) {
    soleUp.set(0,1,0).applyQuaternion(inverse.copy(body.quaternion).invert()).multiply(body.scale);
    const support = footSupport();
    body.position.y = clamp(body.position.y,support,support+clearance);
  }

  // --- The stone off his back ------------------------------------------------
  const held = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }, M = new THREE.Matrix4(), N = new THREE.Matrix4();
  const spin = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), rest = new THREE.Vector3(), restQ = new THREE.Quaternion(), E = new THREE.Euler();
  const ss = THREE.MathUtils.smoothstep;
  // Arms: how far forward or back (negative is forward), out to the side, how long
  const reach = (swing, out, long, w) => arms.forEach(({ shoulder, swing: g, k }) => {
    g.rotation.x = lerp(g.rotation.x, swing, w); shoulder.rotation.z = lerp(shoulder.rotation.z, k * out, w); g.scale.y = lerp(g.scale.y, long, w);
  });
  function work(p, dt, time) {
    const { phase: what, k } = p, off = tomb.parent !== root;
    if (off) root.add(tomb);
    let fly = 0, grip = 0, squash = 0, bow = 0, hop = 0, x = 0, look = 0, squint = 1;
    if (what === 'heave') {
      // Ducks, bucks it off his back, it turns over above him so the writing faces
      // the grave, and he slams it in
      const load = ss(k, 0, 0.2) * (1 - ss(k, 0.2, 0.3)), throwing = ss(k, 0.2, 0.32) * (1 - ss(k, 0.5, 0.68)), slam = ss(k, 0.6, 0.71) * (1 - ss(k, 0.78, 1));
      fly = ss(k, 0.2, 0.71) * 0.45 + clamp((k - 0.2) / 0.51, 0, 1) * 0.55;
      squash = -0.24 * load + 0.17 * throwing - 0.2 * slam;
      bow = 0.5 * load - 0.2 * throwing + 0.42 * slam; hop = 0.16 * throwing;
      reach(1.15, 0.5, 1.15, load); reach(-2.75, 0.5, 1.35, throwing); reach(-1.42, 0.16, 1.6, ss(k, 0.58, 0.7));
      flop.v += (throwing * 26 - slam * 10) * dt; // the leaves duck as it passes
      squint = 1 - 0.8 * slam;
    } else if (what === 'work') {
      // Rears up and comes down on it with both hands, again and again
      const u = (p.beat + 0.42) % 1, up = ss(u, 0.28, 0.8) * (1 - ss(u, 0.86, 1)), hit = u < 0.3 ? 1 - ss(u, 0, 0.3) : ss(u, 0.9, 1);
      fly = 1;
      squash = 0.13 * up - 0.17 * hit; hop = 0.2 * up; bow = 0.12 - 0.22 * up + 0.4 * hit + 0.1 * p.sunk;
      reach(lerp(-1.36, -2.35, up) + 0.22 * hit, lerp(0.14, 0.42, up), 1.5, 1);
      look = Math.sin(time * 1.7) * 0.34 * up; // glances over his shoulder
      squint = 1 - 0.75 * hit; x = Math.sin(time * 47) * 0.006;
      if (p.full) { squash *= 0.2; hop = 0; bow = 0.1; look = Math.sin(time * 2.4) * 0.5; squint = 1; }
    } else {
      // Grabs hold, tears it out backwards over his head, and is off
      const pull = ss(k, 0, 0.16) * (1 - ss(k, 0.3, 0.46)), land = ss(k, 0.74, 0.86) * (1 - ss(k, 0.88, 1));
      fly = p.from * (1 - ss(k, 0.22, 0.84));
      grip = pull;
      squash = -0.12 * pull + 0.16 * ss(k, 0.3, 0.45) * (1 - ss(k, 0.6, 0.8)) - 0.2 * land; bow = 0.42 * pull - 0.3 * ss(k, 0.3, 0.5) * (1 - ss(k, 0.7, 0.9)) + 0.3 * land;
      reach(lerp(-1.4, -2.9, ss(k, 0.2, 0.5)), 0.2, 1.5, 1 - ss(k, 0.6, 0.92));
      flop.v -= pull * 30 * dt;
      squint = 1 - 0.7 * pull;
    }
    body.scale.x *= 1 - squash * 0.5; body.scale.z *= 1 - squash * 0.5; body.scale.y *= 1 + squash;
    body.position.y += hop + Math.min(0, squash) * 0.75; body.position.x = x;
    body.rotation.x += bow; body.rotation.y += look;
    if (squint < 1) for (const e of eyes) e.scale.y = Math.min(e.scale.y, Math.max(0.1, squint));
    legs.forEach((hip, i) => { hip.rotation.x -= bow * 0.8; hip.rotation.z = (i ? 1 : -1) * -0.12 * (what === 'grab' ? 0 : 1); }); // feet stay under him

    // Where it would sit on his back, and where it stands in the ground
    body.updateMatrix();
    M.compose(rest.set(0, 0, -0.69), restQ.setFromEuler(E.set(0.04, 0, 0)), held.s.set(1, 1, 1));
    N.multiplyMatrices(body.matrix, M).decompose(held.p, held.q, held.s);
    rest.set(0, p.lift + 0.6 - 0.34 * p.sunk + p.kick + grip * 0.22, p.ahead - grip * 0.08);
    restQ.setFromEuler(E.set(Math.abs(p.tilt) * 0.25 - grip * 0.3, Math.PI * 0.999, p.tilt + grip * Math.sin(time * 60) * 0.05));
    const air = 4 * fly * (1 - fly);
    tomb.position.lerpVectors(held.p, rest, fly); tomb.position.y += air * 1.75;
    tomb.quaternion.slerpQuaternions(held.q, restQ, fly).premultiply(spin.setFromAxisAngle(X, Math.PI * 2 * ss(fly, 0.08, 0.92)));
    tomb.scale.lerpVectors(held.s, rest.set(1, 1, 1), fly);
    ropes[0].visible = fly < 0.06; ropes[1].visible = !ropes[0].visible;
  }

  // --- Over walls, up walls and under the leaves ------------------------------
  const grip = new THREE.Vector3(), aimQ = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), inv = new THREE.Matrix4();
  let gasp = 1, spread = false;
  // A hand to a point, given as the body sees it
  const PALM = .386;
  function hand({ shoulder, swing: g }, to, w, contact = .44) {
    if (w <= 0.001) return;
    to.sub(shoulder.position); const d = to.length();
    shoulder.quaternion.slerp(aimQ.setFromUnitVectors(DOWN, to.divideScalar(d || 1)), w);
    g.rotation.x *= 1 - w; g.scale.y = lerp(g.scale.y, clamp(d / contact, 0.7, 2.6), w);
  }
  // The same for a point next to his feet
  function touch(a, x, y, z, w) { body.updateMatrix(); hand(a, grip.set(x, y, z).applyMatrix4(inv.copy(body.matrix).invert()), w); }
  function stunt({ vault, climb, flip, trick, breath = 0, leaves: full = 0, rebound = 0 }, time, dt) {
    const b = body.rotation, S = root.scale.x || 1;
    gasp = 1 + 0.14 * breath;
    if (spread) { spread = false; legs.forEach((hip) => { hip.rotation.z = 0; }); for (const l of leaves) { l.blade.scale.setScalar(1); l.blade.rotation.x = 0; l.tilt.rotation.z = l.s * l.lift; } }
    if (rebound > 0) {
      const spring = Math.sin(Math.PI * rebound);
      body.rotation.x -= .27 * spring;
      for (const hip of legs) hip.rotation.x = lerp(hip.rotation.x, -.55, spring);
      reach(-.33, 1.95, 1, spring);
      sprout.rotation.x -= .3 * spring;
    }
    if (!vault && !climb && !flip && full < 0.003 && breath < 0.01) return;
    spread = true;
    const tuck = (x, w, z = 0) => legs.forEach((hip, i) => { hip.rotation.x = lerp(hip.rotation.x, x, w); hip.rotation.z = lerp(0, (i ? -1 : 1) * z, w); });
    if (flip) { // the second jump: head over heels, backwards, a corkscrew or a cartwheel in the air
      const w = Math.sin(Math.PI * flip) ** 0.6, turn = Math.PI * 2 * ss(flip, 0, 1);
      if (trick === 1) { b.x -= turn; tuck(-1.5, w, 0.05); }
      else if (trick === 2) { b.y += turn; b.x += 0.35 * w; tuck(-0.5, w, 0.02); }
      else if (trick === 3) { b.z += turn; tuck(0.1, w, 0.75); }
      else { b.x += turn; tuck(-1.35, w, 0.1); }
      arms.forEach(({ shoulder, swing: g, k }) => { shoulder.rotation.z = lerp(shoulder.rotation.z, k * (trick === 3 ? 1.9 : trick === 2 ? 0.15 : 0.5), w); g.rotation.x = lerp(g.rotation.x, trick === 3 ? 0 : -1.2, w); });
    }
    if (vault) {
      const { k, way, side, ahead, high } = vault, on = ss(ahead, -0.85, -0.45) * (1 - ss(ahead, 0.55, 0.95)), mid = ss(k, 0, 0.28) * (1 - ss(k, 0.72, 1));
      b.x *= 1 - mid; b.y *= 1 - mid; b.z *= 1 - mid;
      if (way === 0) { // dives, both hands down, and the feet come through between them
        const dive = ss(k, 0, 0.3) * (1 - ss(k, 0.42, 0.7)), sit = ss(k, 0.45, 0.68) * (1 - ss(k, 0.82, 1));
        b.x += 1.08 * dive - .45 * sit;
        // Knees gather under the centre of mass, one boot clears the lip first.
        tuck(lerp(.66,-1.68,ss(k,.22,.53)),mid,.11);
        const split = Math.sin(k*Math.PI)*.22*mid;
        legs[0].rotation.x -= split; legs[1].rotation.x += split;
        body.scale.y *= 1 - .08*dive*mid;
        for (const a of arms) touch(a, a.k * 0.42, high / S, ahead / S, on);
      } else if (way === 1) { // one hand down, the whole of him laid out sideways
        b.z += side * 1.2 * mid; b.y += side * 0.35 * mid;
        legs.forEach((hip, i) => { const s = (i ? -1 : 1) * side; hip.rotation.x = lerp(hip.rotation.x, s * 0.85 * Math.cos(k * Math.PI * 1.6) - 0.35, mid); hip.rotation.z = lerp(0, side * 0.35, mid); });
        arms.forEach((a) => { if (a.k === -side) touch(a, -side * 0.62, high / S, ahead / S, on); else { a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, a.k * 2.1, mid); a.swing.rotation.x *= 1 - mid; } });
      } else { // a handspring
        b.x += Math.PI * 2 * ss(k, 0.04, 0.94); tuck(lerp(-1.3, 0.35, ss(k, 0.3, 0.55) * (1 - ss(k, 0.6, 0.8))), mid, 0.16);
        arms.forEach((a) => { a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, a.k * 2.75, mid); a.swing.rotation.x *= 1 - mid; touch(a, a.k * 0.4, high / S, ahead / S, on * ss(k, 0.16, 0.3) * (1 - ss(k, 0.55, 0.7))); });
      }
      // Transfer weight to the wrists, loading the shoulders before push-off.
      const load = on * ss(k,.16,.36) * (1 - ss(k,.43,.64));
      sprout.rotation.x += .21*load - .12*ss(k,.62,.77)*(1-ss(k,.78,1));
      flop.v += (mid * 4 - 2) * 6 * dt;
    }
    if (climb) { // hangs, hauls, scrabbles, and a knee over the top
      const { k, ahead, high } = climb, pull = ss(k, 0.18, 0.3) * (1 - ss(k, 0.66, 0.8)), mount = ss(k, 0.55, 0.74) * (1 - ss(k, 0.84, 1)), w = 1 - ss(k, 0.86, 1);
      b.x = lerp(b.x, -0.14 * pull + 0.62 * mount, w); b.y *= 1 - w; b.z = lerp(b.z, Math.sin(k * 30) * 0.1 * pull, w);
      legs.forEach((hip, i) => { hip.rotation.x = lerp(hip.rotation.x, pull * (Math.sin(k * 34 + i * Math.PI) * 0.75 - 0.25) + mount * (i ? 0.5 : -1.8), w); });
      for (const a of arms) touch(a, a.k * 0.4, high / S + 0.02, ahead / S + 0.12, ss(k, 0, 0.12) * (1 - ss(k, 0.78, 0.95)));
      gasp = Math.min(gasp, 1 - 0.6 * pull);
    }
    if (full > 0.002 || breath > 0.01) {
      // Puffs up, the leaves fill and lie flat over him, a hand on each
      const o = full, puff = breath * 0.13;
      body.scale.x *= 1 + puff; body.scale.z *= 1 + puff; body.scale.y *= 1 + puff * 0.35;
      b.x = lerp(b.x, 0.1 + run * 0.16 + 0.05 * Math.sin(time * 2.2), o); b.y *= 1 - o; b.z = lerp(b.z, lean * 1.1 + 0.07 * Math.sin(time * 1.7), o);
      sprout.rotation.set(lerp(sprout.rotation.x, -b.x * 0.7, o), 0, lerp(sprout.rotation.z, -b.z * 0.5, o)); sprout.updateMatrix();
      for (const l of leaves) {
        const ripple = Math.sin(time * 9 + l.s) * 0.035;
        l.pivot.rotation.x *= 1 - o; l.pivot.rotation.y *= 1 - o; l.pivot.rotation.z *= 1 - o;
        l.tilt.rotation.z = l.s * lerp(l.lift, 0.2 + ripple, o); l.blade.rotation.x = o * 1.5;
        l.blade.scale.set(lerp(1, 1.5 / l.len, o), lerp(1, 3.1, o), lerp(1, 1.9, o));
      }
      arms.forEach((a, i) => { // each leaf's own place to hold it
        const l = leaves[i]; for (const g of [l.blade, l.tilt, l.pivot]) g.updateMatrix();
        hand(a, grip.copy(l.hold).applyMatrix4(l.blade.matrix).applyMatrix4(l.tilt.matrix).applyMatrix4(l.pivot.matrix).applyMatrix4(sprout.matrix), Math.max(o, breath * 0.55));
      });
      legs.forEach((hip, i) => { hip.rotation.x = lerp(hip.rotation.x, 0.25 + 0.3 * Math.sin(time * 3 + i * 2.4), o); });
    }
  }

  // --- What he has in his hands ------------------------------------------------
  // Set from outside, in his own frame (x to his left, y up, z ahead, in his own size):
  // sling 0..1 with `aim` a direction or null and `draw` how far the band is pulled;
  // cradle 0..1 for something held to his chest like a baby; reach 0..1 with `to` a point both hands go out to; bow, bending down.
  const gear = {
    gazePitch: 0, landing: 0, impactTime: 2, pitch: 0, alt: 0, flag: 0, flagLoad: 0, flagTo: new THREE.Vector3(),
    lock: 0, step: 0, stride: 0, sling: 0, aim: null, draw: 0, cradle: 0, reach: 0,
    to: new THREE.Vector3(), bow: 0, roll: 0, sip: 0, buzz: 0, dance: 0,
  }, held2 = { sling: 0, cradle: 0, aim: 0, roll: 0, draw: 0 }, way = new THREE.Vector3(0, 0, 1);
  function hands(dt, time) {
    held2.sling = damp(held2.sling, gear.sling, 12, dt); held2.cradle = damp(held2.cradle, gear.cradle, 9, dt); held2.aim = damp(held2.aim, gear.aim ? 1 : 0, 16, dt);
    if (gear.aim) way.copy(gear.aim);
    held2.draw = damp(held2.draw, gear.draw, gear.draw > 0 ? 36 : 14, dt);
    if (gear.bow > 0.001) { body.rotation.x += gear.bow * 0.8; body.position.y -= gear.bow * 0.2; legs.forEach((hip) => { hip.rotation.x -= gear.bow * 0.7; }); }
    const [front, rear] = arms, w = held2.sling, a = held2.aim, draw = held2.draw;
    gear.lock = a;
    if (w > .01) {
      // The grip rises ahead of the shoulder. Turn the body side-on first,
      // then pull to the outside of the cheek, never through the face.
      const yaw = Math.atan2(way.x,way.z), pitch = clamp(way.y,-.5,.66);
      const co = Math.cos(yaw), si = Math.sin(yaw), hold = w * a;
      const raise = .06*Math.sin(phase*2-.6)*run + .022*Math.sin(time*2.1);
      const steady = 1 - .74*hold;
      body.rotation.y = lerp(body.rotation.y, yaw - .43*draw, hold);
      body.rotation.x = lerp(body.rotation.x, -.17*pitch - .06*draw, hold);
      body.rotation.z = body.rotation.z*steady + .055*draw;
      const ahead = .86 + .085*draw, out = .22 - .09*draw;
      const fx = out * co + ahead * si, fz = ahead * co - out * si;
      touch(front,lerp(.778,fx,a),lerp(.846+raise,.79+.75*pitch+raise*.22,a),lerp(.288+.085*Math.sin(phase)*run,fz,a),w);
      if (a > .001) {
        const pull = .85 - .46*draw, side = -.26 - .31*draw;
        touch(rear,side*co + pull*si,1.19 + pitch*pull + .07*draw,pull*co-side*si,hold);
        if (draw > .08) gasp *= 1 - .42*draw;
      }
    }
    held2.roll = damp(held2.roll, gear.roll, 10, dt); if (held2.roll > 0.01 && a < 0.3) touch(rear, -0.5, BASE - 0.02 + 0.03 * Math.sin(time * 7), 0.3, held2.roll); // a roll of canvas, clutched
    if (held2.cradle > 0.01) { const rock = Math.sin(time * 2.3) * 0.035, c = held2.cradle; arms.forEach((arm) => touch(arm, arm.k * 0.19 + rock, BASE - 0.1, 0.47, c)); body.rotation.x += 0.07 * c; body.rotation.z += rock * 1.6 * c; }
    if (gear.sip > 0.01) { const g = gear.sip, pull = Math.max(0, Math.sin(time * 14)); body.rotation.x -= 0.2 * g; body.position.y += 0.05 * g; body.scale.y *= 1 + 0.045 * pull * g; body.scale.x *= 1 - 0.02 * pull * g; sprout.rotation.x -= 0.5 * g * (0.6 + 0.4 * pull); for (const e of eyes) e.scale.y = Math.min(e.scale.y, 1 - 0.85 * g); } // head back, eyes shut, swallowing
    if (gear.dance > 0.01) { // four figures, four beats each, and he never gets tired of them
      // He stays where he stands: a soft bounce on every beat, his weight from one foot to the other, and all the dancing above the knees
      const z = gear.dance, t = time * 7.14, bounce = 0.5 - 0.5 * Math.cos(2 * t), sw = Math.sin(t), move = Math.floor(t / (Math.PI * 4)) % 4, bar = (t / (Math.PI * 4)) % 1, into = ss(bar, 0, 0.12);
      body.position.y -= (0.03 + 0.05 * bounce) * z; body.scale.y *= 1 - 0.04 * bounce * z; body.scale.x *= 1 + 0.025 * bounce * z; body.rotation.z += 0.09 * sw * z;
      body.rotation.y += (move === 3 ? Math.PI * 2 * ss(bar, 0.15, 0.85) : [0.18, 0.35, 0.5][move] * sw * into) * z; body.rotation.x += (move === 2 ? 0.1 : 0.03) * bounce * z;
      arms.forEach(({ shoulder, swing: g, k }) => {
        const point = ss(0.5 + 0.5 * k * sw, 0.25, 0.75);
        // 0: fists pumping in front of him; 1: one finger at the sky, then the other; 2: the twist, elbows going the other way; 3: both up and waving while he turns
        const out = move === 0 ? 0.75 : move === 1 ? lerp(0.4, 2.5, point) : move === 2 ? 0.9 : 2.7 + 0.25 * Math.sin(2 * t + k);
        const fore = move === 0 ? -1 - 0.45 * k * sw : move === 1 ? lerp(-0.2, -0.5, point) : move === 2 ? 0.9 * k * sw : -0.1;
        shoulder.rotation.z = lerp(shoulder.rotation.z, k * out, z); g.rotation.x = lerp(g.rotation.x, fore, z);
      });
      legs.forEach((hip, i) => { const k = i ? 1 : -1, lift = Math.max(0, k * (move === 3 ? Math.sin(2 * t) : sw)); hip.rotation.x = lerp(hip.rotation.x, -(move === 2 ? 0.18 : 0.32) * lift, z); hip.rotation.z = lerp(hip.rotation.z, move === 2 ? -k * 0.14 * sw : 0, z); });
      sprout.rotation.z += 0.3 * sw * z; sprout.rotation.x += 0.15 * bounce * z;
    }
    if (gear.buzz > 0.01) { const z = gear.buzz; body.position.y += 0.34 * z; body.scale.y *= 1 + 0.2 * z; body.scale.x *= 1 - 0.09 * z; body.scale.z *= 1 - 0.09 * z; body.rotation.z += 0.09 * Math.sin(time * 70) * z; sprout.scale.y *= 1 + 0.45 * z; sprout.rotation.z += 0.3 * Math.sin(time * 55) * z; for (const e of eyes) e.scale.setScalar(1 + 0.4 * z); arms.forEach(({ shoulder, k }) => { shoulder.rotation.z = lerp(shoulder.rotation.z, k * 2.4, z); }); } // every leaf on end
    if (gear.reach > 0.01) arms.forEach((arm) => touch(arm, gear.to.x + arm.k * 0.15, gear.to.y, gear.to.z, gear.reach));
    if (gear.flag > 0) {
      const weight = gear.flag, effort = gear.flagLoad * weight;
      body.rotation.x += .095 * effort - .04 * weight;
      body.scale.y *= 1 - .054 * effort;
      sprout.rotation.x -= .18 * effort;
      plantFeet(.008);
      body.updateMatrix();
      inv.copy(body.matrix).invert();
      for (const arm of arms) {
        grip.copy(gear.flagTo);
        grip.x *= arm.k;
        hand(arm, grip.applyMatrix4(inv), weight, PALM);
      }
      gear.flag = gear.flagLoad = 0;
    }
  }

  let pawStep;
  // Pip has no neck. Pivot about his heels in flight, then support the
  // whole egg on its belly and both paws while his eyes follow the seed.
  function followSeed(gaze, w) {
    const pitch = gear.pitch, t = gear.impactTime;
    const pivot = lerp(.064, .89, ss(pitch, .61, 1.24));
    body.position.y += pivot * (Math.cos(gaze) - 1);
    body.position.z += pivot * Math.sin(gaze);
    body.rotation.x = lerp(body.rotation.x, 0, w) + gaze;
    if (!w) return;

    // Weight reaches the paws before the belly, then the leaves catch up.
    // Sample film time so a dropped frame cannot leave a spring in flight.
    const press = ss(t, -.045, .09) * (1 - ss(t, .09, .29));
    const catchTilt = .99 + .12 * press;
    // The eyes sit above the equator: their average surface normal points
    // .26 rad higher than the egg's +Z axis.
    const tilt = lerp(catchTilt, pitch + gaze + .26, ss(t, .095, .57));
    body.rotation.x = lerp(body.rotation.x, tilt - pitch, w);
    body.rotation.y *= 1 - w;
    body.rotation.z *= 1 - w;
    body.scale.lerp(rest.set(1 + .032 * press, 1 + .025 * press, 1 - .055 * press), w);
    sprout.rotation.x += w * (.23 * ss(t, -.03, .14) * (1 - ss(t, .14, .38))
      - .12 * ss(t, .24, .42) * (1 - ss(t, .42, .73)));
    const tuck = .82 * (1 - ss(tilt, .36, .8)) + .23 * ss(t, -.08, .13) * (1 - ss(t, .13, .42));
    for (const hip of legs) {
      hip.rotation.x = lerp(hip.rotation.x, tuck, w);
      hip.rotation.z *= 1 - w;
    }
    const c = Math.cos(pitch), s = Math.sin(pitch);
    soleUp.set(0,c,-s).applyQuaternion(inverse.copy(body.quaternion).invert()).multiply(body.scale);
    // The belly slides onto the raised lip. His feet land on the snow
    // 10 cm below it, with both hip joints still fixed in their sockets.
    const belly = Math.hypot(.78 * soleUp.y, .61 * soleUp.z) + .076 * Math.max(0, -soleUp.y * soleUp.z);
    const support = Math.max(belly, footSupport() - .10 / root.scale.x);
    const high = support - (t < 0 ? Math.min(gear.alt, .23) : gear.alt) / root.scale.x;
    // Rock back over planted toes as the shoot rises. The paws come back
    // over the edge of the soil and onto the lip.
    const back = Math.max(0, .41 - tilt) * .85;
    pawStep = 1 - ss(back, .09, .18);
    const forward = lerp(s * body.position.y + c * body.position.z, .66 + .10 * ss(t, -.12, .4) - back, w);
    const up = lerp(c * body.position.y - s * body.position.z, high, w);
    body.position.y = up * c + forward * s;
    body.position.z = forward * c - up * s;
    return support;
  }

  // Both paws brace against the soil 3 cm above the lip. Roll the sockets
  // around the egg as he pushes up so the rounded pads maintain contact.
  const pawUp = new THREE.Vector3(), pawForward = new THREE.Vector3();
  function brace(w, support) {
    const scale = soleUp.length();
    pawUp.copy(soleUp).divideScalar(scale);
    pawForward.set(0, -pawUp.z, pawUp.y).normalize();
    const rise = ss(gear.impactTime, .085, .54);
    const down = .65 + .23 * rise, ahead = Math.sqrt(1 - down * down);
    const length = 1 + .13 * rise;
    const drop = .20 * length * down + Math.hypot(.265 * length * down, .149 * ahead);
    const height = (.03 * pawStep / root.scale.x - support) / scale + drop + .006;
    grip.copy(pawForward).multiplyScalar(ahead).addScaledVector(pawUp, -down).normalize();
    aimQ.setFromUnitVectors(DOWN, grip);
    for (const { shoulder, swing, k } of arms) {
      shoulder.position.lerp(rest.set(k * .52, 0, 0).addScaledVector(pawUp, height).addScaledVector(pawForward, .15), w);
      shoulder.quaternion.slerp(aimQ, w);
      swing.rotation.x *= 1 - w;
      swing.scale.y = lerp(swing.scale.y, length, w);
    }
  }

  // A high drop flows into a forward roll. Tuck the crown away from the
  // ground and transfer the contact from toes to palms, stone and back to
  // toes. Leave the root upright so the camera and steering are unaffected.
  function landingRoll(k) {
    const tuck = ss(k, 0, .19) * (1 - ss(k, .76, 1));
    const spin = (Math.PI * 2) * (k - .058 * Math.sin(2 * Math.PI * k));
    body.rotation.x = body.rotation.x * (1 - tuck) + spin;
    body.rotation.y *= 1 - tuck;
    body.rotation.z = lerp(body.rotation.z, -.14 * Math.sin(spin), tuck);
    body.scale.lerp(rest.set(1.02, .97, 1), tuck);
    body.position.z += .08 * Math.sin(spin);
    sprout.rotation.x = lerp(sprout.rotation.x, -1.32, tuck);
    sprout.rotation.z *= 1 - tuck;
    for (const l of leaves) {
      l.pivot.rotation.x *= 1 - tuck;
      l.pivot.rotation.z *= 1 - tuck;
      l.tilt.rotation.z = lerp(l.tilt.rotation.z, .035 * l.s, tuck);
      l.blade.rotation.x = -1.26 * tuck;
    }
    spread = true;
    for (const hip of legs) {
      hip.rotation.x = lerp(hip.rotation.x, -1.12, tuck);
      hip.rotation.z *= 1 - tuck;
      hip.position.y = lerp(hip.position.y, -.53, tuck);
      hip.position.z *= 1 - tuck;
    }
    reach(-1.6, .25, 1, tuck);
    soleUp.set(0, 1, 0).applyQuaternion(inverse.copy(body.quaternion).invert()).multiply(body.scale);
    const { x, y, z } = soleUp;
    const pack = freed ? 0 : .38 * Math.abs(x) + .53 * Math.abs(y) + .884 * z;
    const blades = ss(-y, .65, .99);
    const high = Math.max(footSupport(), .674 + .29 * blades + .11 * Math.max(y, 0), pack);
    body.position.y = lerp(body.position.y, high + .02, Math.min(1, tuck * 2));
  }

  // Let his weight come to rest on the base of the egg. The feet pivot
  // forward together and the front palm stays available for the butterfly.
  function settle(w, offer, peace, time) {
    const breath = Math.sin(time * 2.42);
    body.scale.lerp(rest.set(1,1,1), w);
    body.rotation.x = lerp(body.rotation.x, -.09 + .078 * offer - .055 * peace + .012 * breath, w);
    body.rotation.y = lerp(body.rotation.y, .24 * offer * (1 - peace), w);
    body.rotation.z *= 1 - w;
    body.position.z = lerp(body.position.z, -.14, w);
    for (const hip of legs) {
      hip.rotation.x = lerp(hip.rotation.x, -1.403 - body.rotation.x, w);
      hip.rotation.z *= 1 - w;
    }
    plantFeet(.004);
    body.position.y = Math.max(.78, body.position.y);
    sprout.rotation.x += w * (.05 * breath - .15 * peace);
    reach(-.49, .55 + .028 * breath, 1, w);
    if (offer > 0) {
      // Held out ahead of his shoulder and wide of his cheek: across his face, the arm went into his eye
      body.updateMatrix();
      hand(arms[0], grip.set(.8, .96 + .012 * breath, .3).applyMatrix4(inv.copy(body.matrix).invert()), w * offer, PALM);
    }
  }

  // A menu-only performance on the existing rig. Each gesture fades to the
  // ordinary idle pose before the next. Never feed it back into motion springs.
  const greeting = { fear: 0, joy: 0, ouch: 0, blink: 0, chuckle: 0 };
  const gesture = (t, start, up, down, end) => ss(t, start, up) * (1 - ss(t, down, end));
  const across = new THREE.Vector3(), windDir = new THREE.Vector3(.8, .35, .5);
  const turnBack = new THREE.Quaternion(), vertical = new THREE.Vector3(0, 1, 0);
  let glanceTime = 3, lookSide = 1, pressure = 0, escapeTime = 2;
  let fallSpeed = 0, landingTime = 1, landingPower = 0;

  function glanceBehind(dt, chase, heading, motion, free, airborne) {
    glanceTime += dt;
    let nearest = 7, direction = 0, count = 0;
    for (const e of chase) {
      if (e.mode !== 'run' || e.away > 8 || e.still || e.trip > 0 || e.daze > 0) continue;
      count++;
      if (!free || airborne || glanceTime < 2.5 || e.away >= nearest) continue;
      const side = across.dot(e.up);
      if (heading.dot(e.up) >= -.4 * Math.abs(side)) continue;
      nearest = e.away;
      direction = side < 0 ? -1 : 1;
    }
    pressure = damp(pressure, ss(count, 1, 5), 7, dt);
    if (direction) { glanceTime = 0; lookSide = direction; }
    if (!free) { glanceTime = Math.max(.75, glanceTime); return; }
    const look = gesture(glanceTime, 0, .22, .34, .68) * motion;
    if (!look) return;
    // His face is the egg itself. Turn it and the attached backpack as one,
    // then counter-rotate both hips so the stride still points along his path.
    const yaw = lookSide * 1.95 * look;
    body.rotateY(yaw);
    turnBack.setFromAxisAngle(vertical, -yaw);
    for (const hip of legs) {
      hip.position.applyQuaternion(turnBack);
      hip.quaternion.premultiply(turnBack);
    }
    sprout.rotation.y -= yaw * .28;
  }

  // Follow the gust moving through the grass in world space. A rising
  // sprout trails down, the two blades lift on descent and settle on impact.
  function breeze(up, heading, vy, time, motion) {
    const r = R * .16;
    const gust = noiseAt(up.x*r + time*.42, up.y*r + time*.1, up.z*r + time*.3) * 1.25 - .3;
    const flex = .14 * gust * motion;
    sprout.rotation.x += flex * windDir.dot(heading);
    sprout.rotation.z -= flex * windDir.dot(across);
    for (const { pivot, s } of leaves) {
      const ripple = Math.sin(time * (10 + run * 6) + s * .68);
      pivot.rotation.z += s * motion * (.055 * gust * ripple - .14 * clamp(vy / 11, -1, 1) - .16 * recovery);
      pivot.rotation.y += s * run * .055 * motion * ripple;
    }
  }
  let savedLid = null;
  function greet(seconds) {
    const t = seconds % 13;
    const wave = gesture(t, .65, 1.22, 2.85, 3.46);
    const glance = gesture(t, 4.12, 4.69, 5.65, 6.36);
    const fear = greeting.fear = gesture(t, 4.54, 4.82, 5.46, 6.09);
    const joy = greeting.joy = gesture(t, 6.85, 7.31, 8.45, 9.05);
    greeting.blink = gesture(t, .31, .38, .41, .51) + gesture(t, 3.77, 3.84, 3.87, 3.97)
      + gesture(t, 6.32, 6.39, 6.42, 6.52) + gesture(t, 10.64, 10.71, 10.74, 10.84);

    // Lift one hand beside his cheek, then give two loose waves.
    const arm = arms[0], wag = Math.sin((t - 1.2) * 7.2);
    arm.shoulder.rotation.z = lerp(arm.shoulder.rotation.z, 2.32 + .36 * wag, wave);
    arm.swing.rotation.x -= .26 * wave;
    body.rotation.z += .065 * wave - .07 * fear;
    sprout.rotation.z -= wave * (.08 + .045 * wag);

    // Turn first, then startle. Let the leaves follow a fraction later.
    body.rotation.y = lerp(body.rotation.y, .64, glance);
    body.rotation.x -= .14 * fear;
    if (fear) reach(-.46, 1.24, 1, fear);
    sprout.rotation.x += .2 * gesture(t, 4.68, 4.97, 5.59, 6.26);

    // A relieved chuckle comes from the shoulders, never a scale pulse.
    if (!joy) return;
    const phase = (t - 7) * 10.8, chuckle = greeting.chuckle = Math.sin(phase);
    body.rotation.x += joy * (.04 - .068 * chuckle);
    reach(-.67, .86 + .12 * chuckle, 1, joy);
    sprout.rotation.x -= joy * .13 * Math.sin(phase - .75);
    for (const { pivot, s } of leaves) pivot.rotation.z += s * joy * .16 * Math.sin(phase - 1 + s * .18);
  }

  return {
    root, body, gear, sprout, tomb,
    escape() { escapeTime = 0; },
    warmFracture(draw) { splinters().warm(draw); },
    fracture(elapsed) {
      if (elapsed < 0) return;
      if (!freed && elapsed >= FRACTURE_TIME) {
        freed = true;
        tomb.visible = ropes[0].visible = ropes[1].visible = false;
      }
      splinters().update(elapsed);
    },
    // Without the stone for a while, and with it again as it was
    unburden(on) {
      if (on === !!spare) return;
      if (on) { spare = { freed, seen: [tomb, ...ropes].map((o) => o.visible) }; freed = true; for (const o of [tomb, ...ropes]) o.visible = false; }
      else { freed = spare.freed; [tomb, ...ropes].forEach((o, i) => { o.visible = spare.seen[i]; }); spare = null; }
    },
    // The same stone with another name cut in it: the one that comes down on him at the end
    epitaph(name) {
      const s = tomb.clone(), ink = inscription(name);
      s.traverse((o) => { if (o.material?.map === face.map) { o.material = o.material.clone(); o.material.map = o.material.emissiveMap = ink.map; o.material.bumpMap = ink.bumpMap; } });
      return s;
    },
    // Where the end of an arm is in the world, once he has been put where he stands (0: the hand a slingshot sits in)
    // localToWorld only updates ancestors. A grab does not need a full second
    // walk of the sprout, tomb and facial meshes each time a hand is queried.
    palm(i, out) { return arms[i].swing.localToWorld(out.set(0, -PALM, 0)); },
    shoulder(i, out) { return arms[i].swing.localToWorld(out.set(0, 0, 0)); },
    // Back where it belongs, with a jolt
    carry() {
      if (freed || tomb.parent === body) return;
      body.add(tomb); tomb.position.set(0, 0, -0.69); tomb.scale.setScalar(1);
      ropes[0].visible = true; ropes[1].visible = false; body.position.x = 0;
      arms.forEach(({ swing }) => { swing.scale.y = 1; }); legs.forEach((hip) => { hip.rotation.z = 0; });
      sq.v -= 2.6;
    },
    // speed in m/s, turn in rad/s (for leaning), airborne flag, beat 0..1
    // Returns 'L' or 'R' on the frame a foot lands.
    // stone: what burial.js says he is doing with it, if anything
    // titleTime: elapsed menu seconds. Leave unset for all gameplay and cinematics.
    // chase: active enemy pool in the player-controlled run, in the same
    // planet frame as the unit vectors up and heading. vy is in metres/sec.
    update(dt, { speed, turn, airborne, beat, time, stone = null, water = null, moves = null, duck = 0, slide = 0, mood = null, titleTime,
      chase = null, up, heading, vy = 0, calm: motion = 1 }) {
      const title = Number.isFinite(titleTime);
      const chasing = chase && up && heading && !title && !mood?.watch && !mood?.rest;
      if (chasing) escapeTime = Math.min(2, escapeTime + dt);
      else { escapeTime = 2; glanceTime = 3; pressure = landingPower = fallSpeed = 0; }
      const startle = escapeTime < .37 ? gesture(escapeTime, 0, .065, .17, .37) : 0;
      const exhale = escapeTime < .92 ? gesture(escapeTime, .26, .51, .59, .92) : 0;
      const relief = escapeTime < 1.35 ? gesture(escapeTime, .55, .8, .94, 1.35) : 0;
      if (freed) stone = null;
      const gaze = clamp(gear.gazePitch, -1.95, 0), landing = gear.landing;
      gear.gazePitch = gear.landing = 0;
      const canSlide = !stone && !moves?.vault && !moves?.climb && !airborne;
      slid = damp(slid, canSlide ? slide : 0, canSlide ? 17 : 28, dt);
      if (slid < .001) slid = 0;
      const glide = ss(slid,0,1);
      recovery = damp(recovery, 0, 12, dt);
      flight = airborne ? flight + dt : 0;
      if (!airborne && wasAir) {
        if (chasing) {
          landingTime = 0;
          landingPower = .2 + .8 * ss(fallSpeed, 1, 13);
        } else recovery = 1;
      }
      fallSpeed = airborne ? -vy : 0;
      if (chasing) {
        landingTime += dt;
        recovery = airborne ? 0 : landingPower * gesture(landingTime, 0, .064, .078, .32);
      }
      // The root is the physics origin. Local offsets must never accumulate.
      body.position.x = body.position.z = 0;
      gasp = 1;
      run = damp(run, clamp(speed / 10, 0, 1), 8, dt);
      air = damp(air, airborne ? 1 : 0, 16, dt);
      const before = Math.floor(phase / Math.PI);
      phase += dt * 16.5 * run * (1 - air * 0.75);
      const swim = water?.swim || 0, sit = water?.sit || 0;
      const stepped = !airborne && glide < .1 && !slide && !stone && swim + sit < 0.3 && run > 0.3 && Math.floor(phase / Math.PI) !== before;
      if (airborne && !wasAir) sq.v += 3.2;
      if (!airborne && wasAir) sq.v -= chasing ? 1.1 + 2.6 * landingPower : 5;
      wasAir = airborne;

      const swing = Math.sin(phase), idle = Math.sin(time * 2.1);
      const launch = air*(1-ss(flight,.11,.43)), float = air*ss(flight,.18,.55);
      const sprint = run*(1-glide)*(1-air);
      gear.step = phase; gear.stride = sprint;
      gear.lock = 0;
      // Weight crosses to the supporting foot as the other leaves the ground.
      body.position.x = -.032 * Math.cos(phase-.12) * sprint;
      legs.forEach((hip, i) => {
        const p = phase + i * Math.PI;
        const lift = Math.max(0,Math.cos(p)), push = Math.max(0,-Math.cos(p));
        hip.rotation.set(lerp((-Math.sin(p)*.95 + .21*lift)*run, i ? .35+.59*launch : -.31-.67*launch, air),
          0, (i ? -1 : 1)*(.12*air+.14*recovery));
        hip.position.set(i ? -.27 : .27, -.56 + (.13*lift - .042*push)*sprint + .055*launch, .045 * Math.sin(p)*sprint);
      });
      arms.forEach(({ shoulder, swing: g, k }, i) => {
        const p = phase + i * Math.PI;
        shoulder.position.set(k * .58, -.02, .02);
        g.rotation.x = lerp(Math.sin(p-.29)*.96*run + .25*run, -.46 + .17*k*launch, air);
        const outside = Math.max(0, (chasing ? k : -k) * lean);
        shoulder.rotation.set(0, 0, k * (lerp(0.5 + idle * 0.06, 0.85, run) + air * .84 + .41*launch + .16*float + outside * 0.9 + Math.abs(surge) * 0.5));
        if (!stone) g.scale.y = 1;
      });

      // A positive yaw turns toward local +X, which calls for a negative
      // roll into the corner. A stationary pivot needs almost no bank.
      const bank = chasing ? -clamp(turn * .075, -.31, .31) * run * motion : clamp(turn * .09, -.42, .42);
      lean = damp(lean, bank, 9, dt);
      // He throws himself forward to get going and sits back on his heels to stop
      const push = clamp((speed - was) / Math.max(dt, 1e-3) * 0.014, -0.3, 0.3); was = speed; surge = damp(surge, airborne ? 0 : push, 7, dt);
      const bounce = Math.sin(phase+.21), hop = bounce*bounce;
      spring(sq, 0, 260, 17, dt);
      const stretch = title ? 0 : clamp(sq.x + (hop - 0.5) * 0.09 * run + idle * 0.012 * (1 - run) + beat * 0.012, -0.28, 0.28);
      body.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      body.position.y = BASE + sprint * (.095*hop-.028) + Math.min(0,stretch)*.75;
      body.position.y -= .032*recovery;
      body.rotation.set(run * .18 - launch * .18 + float*.09 + .14*recovery + surge, swing * .16 * run + (1 - run) * Math.sin(time * 0.6) * 0.16, lean + swing * 0.085 * run + (1 - run) * Math.sin(time * 1.05) * 0.035);

      spring(flop, -run * 0.3 - (hop - 0.5) * 0.5 * run + (airborne ? 0.2 : 0), 150, 11, dt);
      spring(sway, -lean * 1.1 - swing * 0.12 * run + Math.sin(time * 1.4) * 0.05, 120, 10, dt);
      sprout.rotation.set(flop.x * 0.9, 0, sway.x); sprout.scale.set(1, 1, 1);
      for (const { pivot, s: side } of leaves) pivot.rotation.set(flop.x * 0.35, side * run * 0.28, side * (flop.x * 0.45 + Math.sin(time * 1.9 + side) * 0.04));
      if (stone) work(stone, dt, time);
      else {
        // The rope goes taut on landing and the block settles against his back.
        tomb.rotation.set(.04 + Math.sin(phase*2+.8)*.043*sprint + .074*recovery,0,swing*.061*sprint);
        if (tomb.parent === body) tomb.position.set(0,-.013*recovery,-.69);
      }

      if (swim + sit > 0.01) {
        // Breaststroke: a wide sweep of the arms, then a kick like a frog's.
        // In a ring he leans back with his arms over the side.
        stroke += dt * lerp(2.2, 5.2, run);
        const go = clamp(run * 2.2, 0, 1), pull = 0.5 - 0.5 * Math.cos(stroke), kick = Math.max(0, Math.sin(stroke - 0.9)) ** 2, rock = Math.sin(time * 1.3);
        const b = body.rotation;
        b.x = lerp(b.x, lerp(0.03, 0.15 + 0.08 * Math.sin(stroke - 0.6), go), swim); b.y = lerp(b.y, 0, swim); b.z = lerp(b.z, lean * 0.8 + rock * 0.04, swim);
        body.position.y += swim * (0.04 + go * (0.14 + 0.08 * pull));
        arms.forEach(({ shoulder, swing: g, k }, i) => {
          g.rotation.x = lerp(g.rotation.x, lerp(-1.15 + 0.35 * Math.sin(stroke * 1.4 + i * 2), -2.1 + 1.5 * pull, go), swim); shoulder.rotation.z = lerp(shoulder.rotation.z, k * lerp(0.75 + 0.35 * Math.cos(stroke * 1.4 + i * 2), 0.25 + 1.15 * Math.sin(Math.PI * pull), go), swim);
        });
        legs.forEach((hip, i) => { hip.rotation.x = lerp(hip.rotation.x, lerp(0.45 * Math.sin(stroke * 1.6 + i * Math.PI), 1.25 - 0.9 * kick, go), swim); hip.rotation.z = lerp(hip.rotation.z, (i ? -1 : 1) * 0.55 * kick * go, swim); });
        b.x = lerp(b.x, -0.2 + rock * 0.03, sit); b.y = lerp(b.y, Math.sin(time * 0.5) * 0.25, sit); b.z = lerp(b.z, rock * 0.04, sit);
        arms.forEach(({ shoulder, swing: g, k }, i) => { g.rotation.x = lerp(g.rotation.x, -0.3 + 0.12 * Math.sin(time * 1.6 + i * 2), sit); shoulder.rotation.z = lerp(shoulder.rotation.z, k * 1.3, sit); });
        legs.forEach((hip, i) => { hip.rotation.x = lerp(hip.rotation.x, -1.35 + 0.25 * Math.sin(time * 2.6 + i * Math.PI), sit); hip.rotation.z = lerp(hip.rotation.z, (i ? -1 : 1) * 0.22, sit); });
        wasIn = true;
      } else if (wasIn) { wasIn = false; legs.forEach((hip) => { hip.rotation.z = 0; }); }

      if (moves) stunt(moves,time,dt);
      if (chasing) {
        across.crossVectors(up, heading);
        const free = !stone && !slide && glide < .01 && duck < .01 && swim + sit < .01 &&
          !moves?.vault && !moves?.flip && !moves?.climb && !moves?.roll && !moves?.rebound &&
          !(moves?.leaves > .002 || moves?.breath > .01) && !gear.reach && !gear.cradle &&
          !gear.sip && !gear.bow && !gear.buzz && !gear.flag && gear.dance < .01 && !gear.aim;
        if (free) {
          breeze(up, heading, vy, time, motion);
          body.rotation.x += motion * (.1 * exhale - .14 * startle);
          sprout.rotation.x += motion * (.15 * startle - .12 * exhale);
          for (const arm of arms) {
            const panic = pressure * (1 - exhale) * (.3 + .12 * Math.sin(phase * 2 + arm.k));
            arm.shoulder.rotation.z += arm.k * motion * (panic + .52 * startle - .15 * exhale);
          }
        }
        glanceBehind(dt, chase, heading, motion, free && !gear.sling && !gear.roll && held2.aim < .01, airborne);
      }
      const spark = moves?.spark ?? 0;
      leafMat.emissiveIntensity = .1 + spark * 1.48;
      if (moves && !moves.leaves && !moves.roll) {
        const wind = ss(speed, 8, 14);
        sprout.rotation.x -= wind * .17;
        for (const l of leaves) l.pivot.rotation.x += wind * .085 * Math.sin(time * 18 + l.s);
      }
      if (title) greet(titleTime);
      if (!airborne && !stone && !moves?.vault && !moves?.climb && swim + sit < .01 && duck < .01) {
        plantFeet(.015 + sprint*.075*hop);
      }
      const support = gaze || landing ? followSeed(gaze, landing) : 0;
      // The sash compresses slightly under the block as it takes his weight.
      ropes[0].scale.z = 1 - .105*glide;
      soil.position.z = .054*glide;
      grass.position.z = .03*glide;
      if (!stone && !moves?.vault && !moves?.climb && swim + sit < .3) hands(dt,time);
      if (landing) brace(landing, support);
      if (moves?.roll && !stone && !slide && glide < .01) landingRoll(moves.roll);
      // The crouch state decays after a slide. Never apply both poses in full.
      duck *= 1 - glide;
      if (duck > 0.01) { // head down, leaves laid back, scuttling
        body.scale.y *= 1 - 0.36 * duck; body.scale.x *= 1 + 0.1 * duck; body.scale.z *= 1 + 0.1 * duck; body.position.y -= 0.34 * duck; body.rotation.x += 0.42 * duck;
        sprout.rotation.x -= 1.25 * duck; legs.forEach((hip) => { hip.position.y += 0.2 * duck; }); arms.forEach(({ shoulder, k }) => { shoulder.rotation.z = lerp(shoulder.rotation.z, k * 1.5, duck * 0.7); });
      }
      if (glide > 0 && !moves?.vault && !moves?.climb && tomb.parent === body) {
        // Face up and feet first. Cancel the run cycle in all three axes so the
        // slab stays parallel to the ground, with Pip riding on its flat back.
        const w = glide, settle = ss(w,.12,.9);
        const angle = lerp(body.rotation.x,-Math.PI/2,w);
        body.rotation.set(angle,body.rotation.y*(1-w),body.rotation.z*(1-w));
        body.scale.lerp(rest.set(1.02,.982,.916),w);
        tomb.rotation.x *= 1-w; tomb.rotation.z *= 1-w;
        tomb.position.z = -.69 + .027*w;
        // Support height follows the lower edge through the roll, then the
        // outer face. The raised rim is .109 behind the block's origin.
        const shoe = freed ? -.636 : -.109 + tomb.position.z;
        const contact = .48*body.scale.y*Math.max(0,Math.cos(angle)) + shoe*body.scale.z*Math.sin(angle);
        body.position.y = lerp(body.position.y, Math.max(freed ? .55 : .68,contact+.004), settle);
        body.position.z = .055*w;
        legs.forEach((hip,i) => {
          hip.rotation.x = lerp(hip.rotation.x,i ? -.66+.085*Math.sin(time*10) : -.095,w);
          hip.rotation.z = lerp(hip.rotation.z,i ? -.235 : .18,w);
        });
        arms.forEach(({shoulder,swing:g,k}) => {
          const keep = k > 0 ? gear.sling : 0;
          const free = w*(1-keep);
          shoulder.rotation.z = lerp(shoulder.rotation.z,k*(k > 0 ? 2.38 : 1.2),free);
          g.rotation.x = lerp(g.rotation.x,-.41,free);
        });
        sprout.rotation.x = lerp(sprout.rotation.x,.26+.065*Math.sin(time*13),w);
        sprout.rotation.z *= 1-w*.54;
      }

      const seated = mood?.rest || 0, peace = mood?.peace || 0;
      if (seated) settle(seated, mood.offer || 0, peace, time);
      // Keep the menu's blinks and expressions separate. Even starting a run
      // mid-laugh must leave the gameplay eyes and blink timer untouched.
      if (title) {
        if (savedLid === null) savedLid = eyes[0].scale.y;
      } else {
        if (savedLid !== null) {
          for (const e of eyes) e.scale.y = savedLid;
          savedLid = null;
        }
        if (!mood?.watch) blink -= dt;
        if (blink < -0.12) blink = 1.8 + Math.random() * 3;
        for (const k of ['fear', 'joy', 'ouch']) feel[k] = damp(feel[k], mood?.[k] ?? 0, k === 'joy' ? 7 : 9, dt);
      }
      const face = title ? greeting : feel;
      const { ouch } = face;
      const fear = Math.max(face.fear, .95 * pressure, startle) * (1 - .64 * exhale) * (1 - relief);
      const joy = Math.max(face.joy, relief * .72) * (1 - seated) * (1 - startle);
      quietEyes.visible = peace > .79;
      const scared = Math.max(0, fear - joy), wide = 1 + 0.2 * scared;
      const shake = !title && scared > 0.5 ? 0.012 * Math.sin(time * 46) * scared : 0;
      const lid = gasp * wide * lerp(1, 0.34, joy) * lerp(1, 0.14, ouch) * (1 - .85 * exhale);
      for (const e of eyes) {
        e.scale.y = title ? lerp(lid, .08, greeting.blink) : damp(e.scale.y, !mood?.watch && blink < 0 ? .08 : lid, 45, dt);
        e.scale.x = 1 + 0.1 * scared + 0.08 * joy;
        e.visible = !quietEyes.visible;
        if (peace > 0) e.scale.y = Math.min(e.scale.y, Math.max(.08, 1 - 1.1 * peace));
      }
      const open = Math.max(scared, ouch * 0.8, .42 * exhale);
      gape.visible = open > 0.12 && joy < 0.3; if (gape.visible) gape.scale.set((0.55 + 0.6 * open) * (1 + shake * 4), 0.35 + 0.8 * open + (title ? 0 : 0.12 * Math.sin(time * 9) * scared), 1);
      if (chasing && joy > .12) gape.visible = false;
      grin.visible = joy > 0.12; if (grin.visible) grin.scale.set(0.5 + 0.6 * joy, (0.3 + 0.8 * joy) * (1 + 0.1 * (title ? greeting.chuckle : Math.sin(time * 16))), 1);
      for (const m of calm) m.visible = !gape.visible && !grin.visible;
      calm[0].scale.x = 1 + .2 * peace;
      calm[1].position.x = -.078 * calm[0].scale.x;
      calm[2].position.x = -calm[1].position.x;
      const show = Math.max(scared, joy * 0.8, ouch);
      for (const { j, sd, y } of brows) { j.visible = show > 0.1; if (!j.visible) continue; j.scale.setScalar(0.4 + 0.6 * Math.min(1, show)); j.rotation.z = sd * (0.45 * ouch - 0.5 * scared); j.position.y = y + 0.035 * scared + 0.03 * joy - 0.03 * ouch; }
      return stepped && !moves?.roll ? (Math.floor(phase / Math.PI) % 2 ? 'L' : 'R') : null;
    },
  };
}
