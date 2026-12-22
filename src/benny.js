// Benny from QUNT, some time after the funeral: teal rotting skin, thick brows,
// pink lips, no nose, a full head of wavy hair and what is left of a dark green
// suit. Built in code around the skeleton in zombie.js.
import * as THREE from 'three';
import { rng } from './sphere.js';
import {
  Q, q, V, PLAIN, SKIN, CLOTH, FINE, HAIR, GLOW, UPPER, FORE, THIGH, SHIN, bell, blend, spine, palette,
  loft, limb, surface, cloth, oval, place, ball, tube, sweep, curve, rip, stitches, mend, hand, forearm, shank,
} from './zombie.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = {
  skin: '#5fbb95', skinDark: '#357f6b', rot: '#7d9a68', bruise: '#4a4a63', wound: '#4a1520', bone: '#d9d2b4',
  hair: '#4a4945', hairLight: '#7b7a73', hairDark: '#201f1d', brow: '#2a2a2e',
  lip: '#ee7f88', lipDark: '#b04c57', mouth: '#23090e', tooth: '#d8cf9f', eye: '#eef2e4', blind: '#b9cdd0', ink: '#071410',
  suit: '#1c5140', suitDark: '#0e3026', lapel: '#26634f', shirt: '#c9dad3', shirtDark: '#8fa39b', tie: '#cf2a20', tieDark: '#8e1812',
  shoe: '#15211d', soil: '#4b3a34', nail: '#3a3d2c',
};
const col = palette(C);
// Keep the spring palette local to Benny. The Anons borrow his tailoring.
const regular = { C, col };
const daylight = {
  ...C, skin: '#1dbf94', skinDark: '#087658', nail: '#4fc5a8',
  hairDark: '#101222', hair: '#282c40', hairLight: '#656b84', brow: '#151424',
  suit: '#0b463c', suitDark: '#05232a', lapel: '#145646', shirt: '#ffffff', shirtDark: '#b6ccdc',
  tie: '#ec2236', tieDark: '#b7152a', shoe: '#101927',
};
const restored = { C: daylight, col: palette(daylight), clean: true };

// --- Head -------------------------------------------------------------------
const HEAD = [[-0.24, 0.05, 0.05, 0.052], [-0.224, 0.088, 0.093, 0.037], [-0.17, 0.131, 0.145, 0.016], [-0.1, 0.147, 0.16, 0.006], [-0.03, 0.153, 0.166, 0], [0.06, 0.157, 0.168, -0.004], [0.15, 0.149, 0.159, -0.008], [0.21, 0.108, 0.117, -0.01], [0.234, 0.04, 0.045, -0.01]];
const EYE = 0.069, EYE_Y = 0.018;
// Sunken sockets, sharp cheekbones, hollow cheeks and a heavy brow
const features = (x, y) => { const a = Math.abs(x); return -0.013 * bell(a, y, EYE, 0.012, 0.05, 0.04) + 0.01 * bell(a, y, 0.112, -0.043, 0.035, 0.02) - 0.017 * bell(a, y, 0.108, -0.105, 0.028, 0.034) + 0.009 * bell(a, y, 0.07, 0.085, 0.07, 0.022) + 0.008 * bell(x, y, 0, -0.195, 0.05, 0.025); };
const flatFace = surface(HEAD, 2.7);
const relief = (x, y) => features(x, y) * (mend.on ? .44 : 1);
const face = (x, y) => flatFace(x, y) + relief(x, y);

// Scalp: a rounded box just outside the skull that hair is combed over.
const SC = V(0, 0.02, -0.006), SR = [0.163, 0.222, 0.174];
const onScalp = (p, lift) => {
  p.sub(SC);
  const k = (Math.abs(p.x / SR[0]) ** 3 + Math.abs(p.y / SR[1]) ** 3 + Math.abs(p.z / SR[2]) ** 3) ** (1 / 3);
  return p.multiplyScalar((1 + lift / 0.18) / k).add(SC);
};
const scalpNormal = (p, out) => {
  const x = (p.x - SC.x) / SR[0], y = (p.y - SC.y) / SR[1], z = (p.z - SC.z) / SR[2];
  return out.set((x * Math.abs(x)) / SR[0], (y * Math.abs(y)) / SR[1], (z * Math.abs(z)) / SR[2]).normalize();
};
// Lowest point hair grows at, by angle from the front: forehead, temple,
// sideburn, round the ear, nape.
const HAIRLINE = [[0, 0.15], [34, 0.152], [52, 0.112], [62, 0.06], [68, -0.04], [83, -0.045], [90, 0.045], [108, 0.06], [120, -0.02], [138, -0.115], [160, -0.15], [180, -0.16]];
const hairline = (x, z) => {
  const a = THREE.MathUtils.radToDeg(Math.abs(Math.atan2(x, z)));
  const i = Math.max(1, HAIRLINE.findIndex((h) => h[0] >= a)), [a0, y0] = HAIRLINE[i - 1], [a1, y1] = HAIRLINE[i];
  return lerp(y0, y1, smoothstep(a, a0, a1));
};

function hair(add) {
  const rand = rng(77), far = Q < 1;
  const lock = (root, dir, len, wide, { lift, wave = 0, waves = 1, sink = 0.3, flat = 0.5, gloss = 0.5 }) => {
    const n = far ? 4 : len > 0.12 ? 9 : 5, pts = [], p = root.clone(), N = V(), side = V(), d = dir.clone(), ph = rand() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      scalpNormal(p, N);
      d.addScaledVector(N, -d.dot(N)).normalize();
      side.crossVectors(d, N);
      const s = onScalp(p.clone(), lift(t)).addScaledVector(side, Math.sin(ph + t * 6.28 * waves) * wave * t ** 0.6);
      pts.push(s);
      p.addScaledVector(d, len / (n - 1));
      d.y -= sink / n; // hair gets heavier towards the tip
    }
    const k = 0.82 + rand() * 0.36, dust = rand() < 0.12 ? 0.35 : 0, sides = far ? 4 : 5;
    add(sweep(pts, (t) => wide * (0.62 + 0.45 * Math.sin(Math.min(1, t * 1.3) * Math.PI)) * (1 - t ** 2.2), {
      sides, flat, normal: scalpNormal, kind: HAIR,
      color: (t, j, c) => c.lerpColors(col.hairDark, col.hairLight, clamp(smoothstep(t, 0, 0.7) * gloss + [0.28, -0.02, 0.16, -0.1, 0.06][j % 5], 0, 1)).lerp(col.soil, dust * t).multiplyScalar(k),
    }), 'skull');
  };
  const N = far ? 420 : 1500, thick = far ? 1.75 : 1;
  for (let i = 0; i < N; i++) {
    const oy = 1 - (i / N) * 1.95, r = Math.sqrt(Math.max(0, 1 - oy * oy)), a = i * 2.39996;
    const p = onScalp(V(Math.cos(a) * r * 0.17, oy * 0.23, Math.sin(a) * r * 0.17).add(SC), 0);
    if (p.y < hairline(p.x, p.z) + 0.004) continue;
    const high = smoothstep(p.y, 0.085, 0.165), back = smoothstep(-p.z, -0.02, 0.12);
    if (high < 0.5) {
      // Cropped sides and back: rows of short locks combed back and down,
      // tighter towards the neck and the ears
      const grow = smoothstep(p.y, -0.15, 0.12);
      p.y += (rand() - 0.5) * 0.014; p.x += (rand() - 0.5) * 0.01;
      onScalp(p, 0);
      const part = Math.sin(p.y * 30 + p.x * 24) * 0.45; // neighbouring locks fall together
      const dir = V(-Math.sign(p.x) * back * 0.3 + part * back + (rand() - 0.5) * 0.4, -0.85, lerp(-0.6, -0.1, back) + part * (1 - back) + (rand() - 0.5) * 0.4);
      const thickness = lerp(0.005, 0.024, grow) * (0.55 + rand() * 0.75);
      lock(p, dir, lerp(0.04, 0.115, grow) * (0.75 + rand() * 0.5), lerp(0.0058, 0.0105, grow) * thick, { lift: (t) => 0.001 + thickness * Math.sin(Math.min(1, t * 0.95 + 0.06) * 2.9), wave: 0.0075 * grow + 0.002, waves: 0.9, sink: 0.4, flat: 0.6, gloss: lerp(0.2, 0.62, grow) * (0.7 + rand() * 0.5) });
    } else if (far || i % 5 < 4) {
      // Top: long wavy locks swept forward and to his left, over the sides
      const front = smoothstep(p.z, -0.07, 0.03), layer = rand();
      const dir = V(p.x * 4.5 + 0.42 + (rand() - 0.5) * 0.7, 0.1, lerp(-0.85, 0.75, front) + (rand() - 0.5) * 0.5);
      const tall = lerp(0.03, 0.068, layer) * lerp(0.72, 1, front);
      lock(p, dir, lerp(0.13, 0.21, rand()) * (1 - 0.5 * smoothstep(p.z, 0.04, 0.13)), lerp(0.0105, 0.0185, rand()) * thick, { lift: (t) => 0.006 + tall * Math.sin(Math.min(1, 0.12 + t * 1.05) * 2.75) ** 0.8, wave: 0.019, waves: 0.9 + rand() * 0.7, sink: 1.0, flat: 0.6, gloss: lerp(0.4, 0.8, layer) });
    }
  }
  // Ragged fringe over the forehead, in two layers
  for (let row = 0; row < 2; row++) for (let i = 0; i < (far ? 9 : 20); i++) {
    const x = lerp(-0.137, 0.137, i / (far ? 8 : 19)) + (rand() - 0.5) * 0.01;
    const p = onScalp(V(x, 0.18 + row * 0.018, 0.15), 0);
    lock(p, V(0.35 + (rand() - 0.5) * 0.9, -1, 0.1), 0.04 + rand() * 0.026 + row * 0.01, (0.0105 + rand() * 0.005) * thick, { lift: (t) => 0.012 + row * 0.014 + 0.02 * Math.sin(Math.min(1, t + 0.15) * 2.9), wave: 0.009, waves: 0.7, gloss: 0.6 + row * 0.15 });
  }
}

// Fan the locks up and away from the part. Both levels of detail follow
// the same silhouettes, with extra ridges only on the close-up model.
function sweptHair(add) {
  const { C, col } = restored;
  add(loft([[.145,.143,.146,-.01],[.198,.177,.174,-.012],[.25,.17,.152,-.024],
    [.30,.116,.105,-.047],[.33,.015,.04,-.068]], C.hairDark, HAIR, { seg: 32, rows: 14 }), 'skull');
  const sides = q(12, 6);
  const lock = (points, width, sheen) => {
    const profile = curve(points, 15);
    add(sweep(profile, t => width * (.5 + .62 * Math.sin(t * Math.PI)) * (1 - t ** 2.3), {
      sides, flat: .72, normal: (_, n) => n.set(0, 0, 1), kind: HAIR,
      color(t, j, c) {
        const stripe = Math.abs(Math.sin(2 * Math.PI * j / sides));
        c.lerpColors(col.hairDark, col.hairLight, sheen * stripe * (.32 + .68 * Math.sin(t * Math.PI)) * (j % 2 ? 1 : .54));
      },
    }), 'skull');
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (.028 + i * .042), y = .156 - i * i * .008;
      const h = [.392, .349, .324, .243][i] + s * .012;
      lock([V(x,y,-.075), V(x*1.14,.227-i*.013,-.126), V(x*1.5,h-.045,-.151),
        V(s * (.096+i*.057),h,-.204)], .087 - .007*i, .48);
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (.041 + i*.049), z = .142 - i*i*.014;
      const h = [.395,.36,.296][i] + s * .018;
      lock([V(x,.158-i*i*.008,z-.024), V(x*1.14,.234-i*.018,z+.025),
        V(x*1.67,h-.077,z-.006), V(s * (.122+i*.07),h,-.04-i*.028)], .078 - .006*i, .62);
    }
  }
  lock([V(-.018,.159,.128), V(.022,.23,.174), V(.105,.296,.150), V(.222,.39,.025)], .063, .59);
  lock([V(-.029,.164,.136), V(-.067,.237,.174), V(-.143,.277,.13), V(-.196,.333,.085)], .051, .45);
}

function head(add, { C, col, clean }) {
  const z = face;
  add(loft(HEAD, (x, y, zz, c) => {
    const front = smoothstep(zz, -0.04, 0.06), a = Math.abs(x);
    c.lerpColors(col.skinDark, col.skin, clamp(smoothstep(y, -0.25, -0.12) * 0.5 + 0.5, 0, 1) * smoothstep(zz, -0.2, 0.03));
    if (!clean) {
      c.lerp(col.bruise, front * 0.72 * bell(a, y, EYE, 0.002, 0.058, 0.044)); // dark rings
      c.lerp(col.skinDark, front * 0.75 * bell(a, y, 0.11, -0.105, 0.035, 0.035)); // hollow cheeks
      c.lerp(col.rot, 0.5 * bell(x, y, -0.04, 0.13, 0.07, 0.03) * front);
    }
    c.lerp(col.hairDark, smoothstep(y - hairline(x, zz), -0.026, 0.012) * 0.94); // cropped hair fades into the skin
  }, SKIN, { seg: 52, rows: 44, n: 2.7, shape: (v) => { if (v.z > 0.02) v.z += relief(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');

  for (const s of [-1, 1]) {
    // Ears: rim, bowl, lobe. His right one has been chewed.
    const ex = s * 0.166, bitten = s < 0 && !clean, rimPts = [];
    for (let i = 0; i <= 10; i++) { const a = lerp(bitten ? 0.75 : -0.5, 4.1, i / 10); rimPts.push(V(ex + s * (0.012 + 0.012 * Math.sin(a * 0.75)), -0.005 + Math.sin(a) * 0.043, -0.026 + Math.cos(a) * -0.029)); }
    add(sweep(rimPts, (t) => 0.0098 * (1 - 0.5 * t ** 4), { sides: q(7, 4), color: C.skin, kind: SKIN }), 'skull');
    add(place(ball(10, 8), C.skinDark, SKIN, ex + s * 0.008, -0.006, -0.026, 0.011, 0.04, 0.028, 0, s * 0.3, 0), 'skull');
    add(place(ball(8, 6), C.skin, SKIN, ex + s * 0.006, -0.046, -0.012, 0.011, 0.015, 0.012), 'skull');
    if (!mend.on) add(place(ball(6, 5), C.wound, PLAIN, ex + s * 0.0165, -0.004, -0.022, 0.005, 0.015, 0.009), 'skull');

    // Heavy-lidded eyes. The left one went blind and glows with the chain.
    const x = s * EYE, y = EYE_Y, blind = s > 0 && !clean;
    add(oval(z, x, y, 0.053, 0.039, 0.003, C.ink), 'skull');
    add(oval(z, x, y - 0.001, 0.047, 0.033, 0.005, clean ? '#f6fbff' : (px, py, pz, c) => c.set(blind ? C.blind : C.eye).lerp(col.lipDark, 0.55 * smoothstep(Math.hypot((px - x) / 0.047, (py - y) / 0.033), 0.6, 1.05)), PLAIN, { dome: 0.012 }), 'skull');
    if (clean) {
      const cx = x - s * .003, cy = y - .004;
      const iris = (u, v) => z(u, v) + .015 + .003 * (1 - ((u - cx) / .024) ** 2 - ((v - cy) / .025) ** 2);
      add(oval(iris, cx, cy, .020, .021, .003, '#0ea576'), 'skull');
      add(oval(iris, cx, cy, .024, .025, .001, '#092528'), 'skull');
      add(oval(iris, cx, cy, .012, .014, .005, C.ink), 'skull');
      add(oval(iris, cx + .008, cy + .004, .005, .005, .007, '#ffffff'), 'skull');
    } else if (blind) {
      add(oval(z, x - 0.003, y - 0.002, 0.0235, 0.024, 0.0165, '#5b4dff', GLOW, { dome: 0.002 }), 'skull');
      add(oval(z, x - 0.003, y - 0.002, 0.0135, 0.014, 0.0195, '#cfcaff', GLOW), 'skull');
    } else {
      add(oval(z, x + 0.004, y - 0.001, 0.0225, 0.026, 0.0165, '#0b0d0c'), 'skull');
      add(oval(z, x + 0.011, y + 0.002, 0.0065, 0.0075, 0.02, '#ffffff'), 'skull');
    }
    if (!clean && Q === 1) for (let i = 0; i < 4; i++) { // burst veins in the whites
      const a = [2.6, 3.5, 5.9, 0.35][i], p0 = V(x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.026, 0), p1 = V(x + Math.cos(a + 0.2) * 0.027, y + Math.sin(a + 0.3) * 0.016, 0);
      for (const p of [p0, p1]) p.z = z(p.x, p.y) + 0.0155;
      add(sweep([p0, p0.clone().lerp(p1, 0.5).add(V(0, 0.003, 0.002)), p1], (t) => 0.0013 * (1 - t * 0.7), { sides: 4, color: '#b8434c' }), 'skull');
    }
    const lidCut = blind ? 0.42 : 0.2;
    add(oval(z, x, y, 0.054, 0.04, 0.014, (px, py, pz, c) => c.lerpColors(col.skinDark, clean ? col.skin : col.bruise, 0.45), SKIN, { from: lidCut, dome: 0.01 }), 'skull');
    const ly = y + 0.04 * lidCut, half = 0.054 * Math.sqrt(1 - lidCut * lidCut);
    add(sweep(curve([-1, -0.4, 0.4, 1].map((k) => V(x + k * half, ly, z(x + k * half, ly) + 0.0155 + 0.009 * (1 - k * k))), 10), (t) => 0.0036, { sides: 5, color: C.ink }), 'skull');
    // Bags under the eyes
    if (!clean) for (const [dy, w] of [[-0.043, 0.04], [-0.055, 0.028]]) add(sweep(curve([-1, 0, 1].map((k) => V(x + k * w, y + dy + k * k * 0.01, z(x + k * w, y + dy + k * k * 0.01) + 0.002)), 8), (t) => 0.0028 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: C.skinDark }), 'skull');

    // Wide, flat brows made of hair, over a solid base
    const tilt = s * (clean ? .045 : 0.12), bx = s * 0.074, by = 0.076;
    const B = (u, v) => { const px = bx + u * Math.cos(tilt) - v * Math.sin(tilt), py = by + u * Math.sin(tilt) + v * Math.cos(tilt); return V(px, py, face(px, py)); };
    const base = cloth(() => 0, -0.02, 0.02, () => -0.06, () => 0.06, 0, C.brow, HAIR, { rows: 4, cols: 10 }), bp = base.attributes.position;
    for (let i = 0; i < bp.count; i++) { const p = B(bp.getX(i), bp.getY(i)); bp.setXYZ(i, p.x, p.y, p.z + 0.012); }
    base.computeVertexNormals();
    add(base, 'skull');
    for (let i = 0; i < (Q < 1 ? 7 : 22); i++) {
      const u = lerp(-0.056, 0.05, i / (Q < 1 ? 6 : 21)) * s, up = i % 2 ? 0.008 : -0.008;
      const pts = [B(u, up - 0.01), B(u + s * 0.012, up + 0.002), B(u + s * 0.024, up + 0.011)];
      pts[0].z += 0.011; pts[1].z += 0.019; pts[2].z += 0.013;
      add(sweep(pts, (t) => (Q < 1 ? 0.012 : 0.0075) * (1 - t * 0.75), { sides: 4, flat: 0.5, color: (t, j, c) => c.lerpColors(col.hairDark, col.hair, t * 0.7), kind: HAIR }), 'skull');
    }
  }
  // Sewn-up gash from the corner of his mouth, another through one brow
  stitches(add, 'skull', z, [[0.062, -0.108], [0.09, -0.085], [0.128, -0.04]], 6, 0.013);
  stitches(add, 'skull', z, [[-0.104, 0.128], [-0.112, 0.06], [-0.126, -0.02]], 6, 0.011);
  // Hole in the other cheek, with teeth behind it
  if (!mend.on) add(oval(z, -0.1, -0.112, 0.03, 0.021, 0.0035, C.wound), 'skull');
  if (!mend.on) add(oval(z, -0.1, -0.112, 0.024, 0.0155, 0.0055, C.mouth), 'skull');
  for (let i = 0; i < 4 && !mend.on; i++) { const tx = -0.116 + i * 0.0108; for (const k of [-1, 1]) add(place(ball(6, 5), C.tooth, PLAIN, tx, -0.112 + k * 0.0065, z(tx, -0.112) + 0.006, 0.005, 0.0062, 0.004), 'skull'); }
  if (clean) sweptHair(add); else hair(add);
  neck(add, col);
}

function neck(add, col = regular.col) {
  // One neck, running from under the jaw into the shoulders beneath the collar
  const follow = (x, y) => { const low = 1 - smoothstep(y, -0.38, -0.27), high = smoothstep(y, -0.25, -0.14); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; };
  add(loft([[-0.46, 0.15, 0.092, -0.026], [-0.4, 0.108, 0.086, -0.022], [-0.34, 0.077, 0.077, -0.014], [-0.27, 0.067, 0.071, -0.01], [-0.2, 0.069, 0.076, -0.006], [-0.15, 0.084, 0.094, 0.002], [-0.1, 0.1, 0.108, 0.004]], (x, y, zz, c) => {
    c.lerpColors(col.skinDark, col.skin, 0.62 * smoothstep(zz, -0.11, 0.05));
    c.lerp(col.skinDark, 0.5 * smoothstep(y, -0.2, -0.13)); // shade under the jaw
  }, SKIN, {
    rows: 22, seg: 34, n: 2.1,
    // Muscles from behind the ears to the collarbone, and a windpipe between them
    shape: (v) => { if (v.z > -0.02) { const t = smoothstep(v.y, -0.38, -0.14), c = lerp(0.018, 0.074, t); v.z += (0.011 * bell(Math.abs(v.x), 0, c, 0, 0.016, 1) + 0.007 * bell(v.x, 0, 0, 0, 0.014, 1)) * smoothstep(v.z, -0.02, 0.03) * Math.sin(Math.PI * clamp((v.y + 0.42) / 0.3, 0, 1)); } },
  }), 'skull', follow);
}

// Two mouths, swapped by scaling their bones: a pout, and a scream with teeth.
function mouth(add, open) {
  const z = face, bone = open ? 'scream' : 'pout', cy = open ? -0.132 : -0.115, a = open ? 0.054 : 0.058, b = open ? 0.068 : 0.014;
  add(oval(z, 0, cy, a, b + 0.006, 0.008, C.mouth), 'skull', bone);
  const pts = [];
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2, x = Math.cos(t) * a * (open ? 1 - 0.14 * Math.sin(t) : 1);
    const y = cy + Math.sin(t) * b * (1 + 0.14 * Math.sin(t * 2 + 0.5)) - (open ? 0 : 0.003 * Math.cos(t * 2));
    pts.push(V(x, y, z(x, y) + 0.01));
  }
  const cracked = (x, y, zz, c) => { c.set(C.lip).lerp(col.lipDark, smoothstep(Math.sin(x * 330 + y * 40), 0.55, 0.95) * 0.55 + smoothstep(y - cy, 0, b + 0.02) * 0.22); };
  add(tube(pts, open ? 0.0175 : 0.019, cracked, PLAIN, true, 44), 'skull', bone);
  if (open) {
    add(place(ball(), C.lipDark, PLAIN, 0.004, cy - 0.04, z(0, cy - 0.04) + 0.008, 0.032, 0.02, 0.011), 'skull', bone);
    for (let i = 0; i < 6; i++) { // crooked teeth, one gone
      const x = -0.034 + i * 0.0136, up = cy + 0.047 - x * x * 9;
      if (i !== 4) add(place(ball(7, 6), C.tooth, PLAIN, x, up, z(x, up) + 0.012, 0.0074, 0.0125 + (i % 2) * 0.004, 0.006, 0, 0, (i % 3 - 1) * 0.2), 'skull', bone);
      const lo = cy - 0.052 + x * x * 9;
      if (i !== 1) add(place(ball(7, 6), C.tooth, PLAIN, x * 0.85, lo, z(x, lo) + 0.013, 0.0066, 0.0105 + ((i + 1) % 2) * 0.003, 0.006), 'skull', bone);
    }
  } else add(sweep(curve([-1, -0.5, 0, 0.5, 1].map((t) => V(t * 0.052, cy + 0.004 - t * t * 0.006, z(t * 0.052, cy) + 0.0275)), 12), (t) => 0.0036, { sides: 5, color: C.ink }), 'skull', bone);
}

// --- Suit -------------------------------------------------------------------
export const TORSO = [[-0.23, 0.232, 0.163, 0], [-0.08, 0.212, 0.15, 0], [0.1, 0.18, 0.126, 0.002], [0.28, 0.212, 0.146, 0.004], [0.4, 0.236, 0.146, 0], [0.465, 0.234, 0.13, -0.006], [0.505, 0.196, 0.114, -0.01], [0.55, 0.128, 0.1, -0.012], [0.59, 0.092, 0.088, -0.01]];

function torso(add, { tie = true, lapels = true, buttons = true, open = null } = {}, look = regular) {
  const { C, col, clean } = look;
  const z = surface(TORSO, 2.5), back = surface(TORSO, 2.5, -1), put = (g) => add(g, 'chest', spine);
  const jacket = (x, y, zz, c) => {
    c.copy(col.suit).lerp(col.suitDark, smoothstep(-zz, -0.05, 0.16) * 0.3);
    c.lerp(col.suitDark, 0.55 * smoothstep(y, -0.2, -0.212)); // turned hem
    if (!clean) c.lerp(col.soil, 0.5 * smoothstep(-y, 0.08, 0.24) + 0.25 * smoothstep(y, 0.47, 0.52) * (Math.sin(x * 31) * 0.5 + 0.5));
  };
  // Cut to the waist and fastened there: soft folds pull towards the button,
  // the skirt flares and its two fronts curve away from each other.
  const drape = (v) => {
    const a = Math.abs(v.x), front = smoothstep(v.z, 0.02, 0.1), pull = bell(a, v.y, 0.1, 0.09, 0.075, 0.1);
    const out = 0.0045 * Math.sin((v.y - 0.07) * 105 - a * 30) * pull * front // from the button
      + 0.0055 * Math.sin(v.y * 88 + a * 22) * bell(0, v.y, 0, 0.1, 1, 0.07) * (1 - front) // small of the back
      + 0.007 * Math.cos(Math.atan2(v.z, v.x) * 7) * smoothstep(-v.y, 0.04, 0.23); // skirt
    const r = Math.hypot(v.x, v.z) || 1; v.x *= 1 + out / r; v.z *= 1 + out / r;
    if (v.z > 0) v.y += 0.13 * Math.max(0, 1 - a / 0.12) ** 1.5 * smoothstep(-v.y, 0.1, 0.23);
  };
  put(loft(TORSO, jacket, CLOTH, { seg: 60, rows: 46, rag: 0.01, shape: drape }));
  const edge = open || ((y) => lerp(0.004, 0.092, smoothstep(y, 0.085, 0.52)));
  // Shirt front, with its button band
  put(cloth(z, open ? -0.1 : 0.09, 0.56, (y) => -edge(y) - 0.004, (y) => edge(y) + 0.004, 0.005, (x, y, zz, c) => c.copy(col.shirt).lerp(col.shirtDark, 0.25 + 0.3 * smoothstep(Math.abs(x), 0.02, 0.09)).lerp(col.soil, clean ? 0 : 0.3 * smoothstep(-y, -0.22, -0.1)), FINE, { rows: 16 }));
  if (tie) put(cloth(z, 0.1, 0.52, () => -0.014, () => 0.014, 0.0085, C.shirt, FINE, { rows: 12, cols: 2 }));
  // Edge of a piece of cloth: a thin rolled seam, so it has a thickness
  const roll = (pts, r, color = C.lapel) => put(sweep(curve(pts, 16), () => r, { sides: 6, flat: 0.7, color, kind: CLOTH }));
  for (const s of [-1, 1]) {
    const xs = (f, g) => (s > 0 ? [f, g] : [(y) => -g(y), (y) => -f(y)]), P = (x, y, up) => V(s * x, y, z(s * x, y) + up);
    const lapel = (x, y, zz, c) => c.copy(col.lapel).lerp(col.suitDark, 0.35 * smoothstep(Math.abs(x) - edge(y), 0.02, 0));
    // Notched lapel: rolls out of the button, widest below the notch
    const wide = (y) => edge(y) + lerp(0.003, 0.092, smoothstep(y, 0.075, 0.4) ** 0.85), NOTCH = 0.405;
    if (lapels) {
    put(cloth(z, 0.085, NOTCH, ...xs(edge, wide), 0.017, lapel, CLOTH, { rows: 18, cols: 7, dome: 0.006 }));
    roll([0.085, 0.15, 0.22, 0.3, 0.36, NOTCH].map((y) => P(wide(y), y, 0.012)), 0.0045);
    roll([P(wide(NOTCH), NOTCH, 0.012), P(lerp(edge(NOTCH), wide(NOTCH), 0.45), NOTCH + 0.008, 0.02)], 0.0042);
    }
    // Collar above it, running round the neck
    const over = (y) => edge(y) + lerp(0.062, 0.036, smoothstep(y, 0.43, 0.56));
    put(cloth(z, 0.424, 0.572, ...xs((y) => edge(y) - 0.006, over), 0.02, lapel, CLOTH, { rows: 10, cols: 6, dome: 0.005 }));
    roll([P(edge(0.424), 0.424, 0.019), P(over(0.424), 0.424, 0.013), P(over(0.45), 0.452, 0.013), P(over(0.5), 0.5, 0.013), P(over(0.56), 0.56, 0.012)], 0.0042);
    // Shadow the lapel throws on the jacket
    if (lapels) put(cloth(z, 0.1, NOTCH, ...xs((y) => wide(y) - 0.002, (y) => wide(y) + 0.008), 0.003, C.suitDark, CLOTH, { rows: 14, cols: 1 }));
    // Shirt collar: two sharp points folded down over the tie
    const inner = (y) => 0.006 + (0.575 - y) * 0.3, tipY = 0.462;
    if (tie) put(cloth(z, tipY, 0.584, ...xs(inner, (y) => lerp(inner(tipY) + 0.004, 0.088, smoothstep(y, tipY - 0.02, 0.55))), 0.028, C.shirt, FINE, { rows: 8, cols: 5 }));
    // Pocket: welt, flap with a rolled edge
    const fx = [() => 0.098, (y) => 0.183];
    put(cloth(z, -0.052, 0.012, ...xs(...fx), 0.011, (x, y, zz, c) => c.copy(col.suit).lerp(col.lapel, 0.5), CLOTH, { rows: 3, cols: 6 }));
    roll([P(0.098, 0.008, 0.008), P(0.1, -0.045, 0.009), P(0.14, -0.054, 0.01), P(0.181, -0.045, 0.009), P(0.183, 0.008, 0.008)], 0.0036, C.suitDark);
    roll([P(0.094, 0.015, 0.006), P(0.14, 0.017, 0.007), P(0.187, 0.015, 0.006)], 0.0048);
    // Dart from under the chest to the pocket
    put(sweep(curve([P(0.118, 0.25, 0), P(0.112, 0.13, 0), P(0.12, 0.02, 0)], 8), (t) => 0.0022 * Math.sin(Math.PI * clamp(t, 0.08, 0.92)), { sides: 4, color: C.suitDark }));
  }
  // Where the fronts overlap, and two buttons sewn on with thread
  if (!open) roll([V(0.004, 0.088), V(0.007, 0.02), V(0.012, -0.05), V(0.026, -0.11)].map((p) => p.setZ(z(p.x, p.y) + 0.003)), 0.0042, C.suitDark);
  if (buttons) for (const y of [0.068, -0.02]) {
    const bz = z(0.026, y);
    put(place(new THREE.CylinderGeometry(1, 1, 1, q(14, 7)), C.ink, PLAIN, 0.026, y, bz + 0.006, 0.0155, 0.007, 0.0155, Math.PI / 2));
    put(place(new THREE.TorusGeometry(1, 0.16, 5, q(14, 7)), C.shoe, PLAIN, 0.026, y, bz + 0.0095, 0.0125));
    for (const k of [-1, 1]) put(place(ball(5, 4), C.lapel, PLAIN, 0.026 + k * 0.0035, y, bz + 0.0105, 0.0022));
  }
  // Breast pocket with what was once a white handkerchief
  if (tie) put(cloth(z, 0.292, 0.312, () => 0.128, () => 0.192, 0.009, C.lapel, CLOTH, { rows: 2, cols: 5, dome: 0.003 }));
  if (tie) for (const [x, h, w] of [[0.145, 0.032, 0.014], [0.161, 0.042, 0.016], [0.177, 0.029, 0.013]]) put(cloth(z, 0.308, 0.308 + h, (y) => x - w * (1 - (y - 0.308) / h), (y) => x + w * (1 - (y - 0.308) / h), 0.008 + (x === 0.161 ? 0.003 : 0), (px, py, pz, c) => c.copy(col.shirt).lerp(col.soil, clean ? 0 : 0.25), FINE, { rows: 4, cols: 3 }));
  // Back: centre seam down to a vent, side seams, collar
  put(cloth(back, -0.21, 0.5, () => -0.0022, (y) => 0.0022 + 0.018 * smoothstep(-y, 0.05, 0.2), 0.004, C.suitDark, CLOTH, { rows: 18, cols: 1, side: -1 }));
  put(cloth(back, 0.5, 0.592, (y) => -lerp(0.15, 0.094, smoothstep(y, 0.5, 0.58)), (y) => lerp(0.15, 0.094, smoothstep(y, 0.5, 0.58)), 0.016, C.lapel, CLOTH, { rows: 6, cols: 12, side: -1, dome: 0.004 }));
  for (const s of [-1, 1]) put(sweep(curve([[0.185, 0.44], [0.16, 0.3], [0.128, 0.1], [0.14, -0.1], [0.15, -0.2]].map(([x, y]) => V(s * x, y, back(s * x, y) - 0.001)), 14), () => 0.0024, { sides: 4, color: C.suitDark }));
  // Ribs through a rip in his side
  rip(add, 'chest', spine, z, -0.165, 0.205, 0.04, 0.066, C.wound, C.suit);
  for (let i = 0; i < 4 && !mend.on; i++) {
    const y = 0.16 + i * 0.03, w = 0.036 * Math.sqrt(1 - ((y - 0.205) / 0.07) ** 2);
    put(sweep(curve([-1, 0, 1].map((k) => V(-0.165 + k * w, y + k * 0.008, z(-0.165 + k * w, y) + 0.006 + 0.006 * (1 - k * k))), 7), () => 0.0078, { sides: 6, color: (t, j, c) => c.copy(col.bone).multiplyScalar(j < 3 ? 1 : 0.7) }));
  }
  if (tie) add(loft([[0.5, 0.12, 0.104, -0.008], [0.56, 0.098, 0.099, -0.006], [0.604, 0.088, 0.094, -0.004]], C.shirt, FINE, { rows: 4, seg: 30, n: 2.1 }), 'chest', 'upper'); // collar stand
  // Seat of the trousers: runs into both legs, so the hips bend as one piece
  add(loft([[-0.2, 0.05, 0.05, -0.004], [-0.16, 0.115, 0.095, -0.006], [-0.08, 0.175, 0.126, -0.008], [0.02, 0.19, 0.13, -0.004], [0.1, 0.18, 0.12, 0]], worn(look, () => 0.12), CLOTH, { rows: 12, seg: 30 }), 'hips',
    (x, y) => { const l = 0.5 * (1 - smoothstep(y, -0.17, 0.0)) * smoothstep(Math.abs(x), 0.01, 0.12); return [['hips', 1 - l], [x < 0 ? 'thighL' : 'thighR', l]]; });

  if (!tie) return;
  // Tie: a proper knot between the collar points, the blade lies on the shirt
  // and slips behind the button
  const silk = (x, y, c) => c.set(Math.sin((x * 0.8 + y) * 190) > 0.55 ? C.tieDark : C.tie);
  add(loft([[-0.056, 0.016, 0.014, 0.026], [-0.032, 0.025, 0.019, 0.025], [0.0, 0.033, 0.022, 0.02], [0.018, 0.028, 0.016, 0.014]], (x, y, zz, c) => silk(x, y, c), FINE, { rows: 5, seg: 14, n: 2.6 }), 'tie');
  const drop = [V(0, -0.035, 0.03), V(0.001, -0.075, 0.037), V(0.002, -0.13, 0.042), V(0.004, -0.22, 0.044), V(0.003, -0.31, 0.034), V(0.002, -0.4, 0.024), V(0.001, -0.45, 0.02)];
  add(sweep(curve(drop, 18), (t) => lerp(0.016, 0.04, smoothstep(t, 0, 0.75)) * (t > 0.9 ? (1 - t) / 0.1 : 1), { sides: 8, flat: 0.17, normal: (_, o) => o.set(0, 0.1, 1), kind: FINE, color: (t, j, c) => silk([1, 0.7, 0, -0.7, -1, -0.7, 0, 0.7][j] * 0.035, -t * 0.4, c).lerp(col.soil, clean ? 0 : 0.25 * smoothstep(t, 0.6, 1)) }), 'tie');
}

// --- Limbs ------------------------------------------------------------------
const worn = ({ col, clean }, dirt) => (x, y, z, c) => { c.copy(col.suit).lerp(col.suitDark, (z < -0.02 ? 0.35 : 0) + 0.12 * smoothstep(Math.sin(y * 62 + x * 25 + z * 18), 0.55, 1)); if (!clean) c.lerp(col.soil, dirt(y)); };

// Skin from inside the sleeve to the knuckles in one piece, so the wrist bends
// instead of hinging. Bare on his right side, worn to the bone.
function arm(add, s, n, look = regular) {
  const { C, col } = look;
  const up = 'arm' + n, low = 'fore' + n, torn = s < 0 && !whole && !mend.on;
  const elbow = blend(up, low, -UPPER, 0.075);
  const sleeve = worn(look, (y) => 0.1 + 0.4 * bell(0, y, 0, -UPPER, 1, 0.07));
  // The sleeve starts inside the chest, rounds the shoulder and runs down the arm
  const cut = torn ? [[0, -0.36, 0, 0.0405, 0.0445], [0, -0.415, 0, 0.0425, 0.047]] : [[0, -0.37, 0, 0.0395, 0.0435], [0, -0.45, 0, 0.0355, 0.04], [0, -0.53, 0, 0.0325, 0.038]];
  add(limb([[-s * 0.15, -0.03, 0, 0.058, 0.08], [-s * 0.085, -0.02, 0, 0.056, 0.08], [-s * 0.034, -0.026, 0, 0.055, 0.073], [-s * 0.002, -0.066, 0, 0.051, 0.062], [s * 0.002, -0.13, 0, 0.0475, 0.0545], [0.002 * s, -0.21, 0, 0.0445, 0.0495], [0, -UPPER, -0.002, 0.0415, 0.046], ...cut], sleeve, CLOTH, {
    rows: 64, seg: 28, rag: torn ? 0.045 : 0.003,
    // Cloth gathers inside the elbow, twists down the arm and bunches a little at the cuff
    fold: (u, a) => 0.0042 * Math.sin(u * 9.5 + Math.cos(a) * 1.6) * bell(u, 0, 6.1, 0, 0.85, 1) * (0.55 + 0.45 * Math.sin(a)) + 0.003 * Math.sin(u * 5 + a * 2) * bell(u, 0, 4.2, 0, 0.9, 1) + (torn ? 0 : 0.0028 * Math.sin(u * 11 + a) * smoothstep(u, 7.6, 8.4)),
  }), up, (x, y, z, u) => {
    const a = smoothstep(u, 0.25, 2.5);
    return a < 1 ? [['upper', 1 - a], [up, a]] : elbow(x, y, z);
  });
  // Seam where the sleeve is set into the shoulder
  add(sweep(Array.from({ length: q(22, 9) + 1 }, (_, i, A = (i / q(22, 9)) * Math.PI * 2) => V(-s * (0.04 + 0.02 * Math.cos(A)), -0.024 + Math.cos(A) * 0.0555, Math.sin(A) * 0.0745)), () => 0.0036, { sides: 5, color: C.suitDark, kind: CLOTH }), up, () => [['upper', 0.62], [up, 0.38]]);
  forearm(add, s, n, col, torn);
  if (!torn) {
    add(loft([[-FORE - 0.004, 0.0265, 0.033], [-FORE + 0.04, 0.029, 0.0345]], C.shirt, FINE, { rows: 1, seg: 20, rag: 0.002 }), low);
    for (let i = 0; i < 3; i++) add(place(ball(6, 5), C.ink, PLAIN, 0.0335, -FORE + 0.05 + i * 0.019, -0.012, 0.005), low);
  }
  hand(add, s, n, col);
}

function leg(add, s, n, look = regular) {
  const { C, col, clean } = look;
  const up = 'thigh' + n, low = 'shin' + n, foot = 'foot' + n, bare = s > 0 && !whole && !mend.on;
  const bend = blend(up, low, -THIGH, 0.085), end = bare ? -THIGH - 0.21 : -THIGH - SHIN + 0.03;
  // Cloth over the hip gives way between pelvis and thigh
  const knee = (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], [up, 1 - h]] : bend(x, y); };
  const muddy = worn(look, (y) => 0.1 + 0.5 * smoothstep(-y, THIGH + 0.12, THIGH + SHIN - 0.02) + 0.4 * bell(0, y, 0, -THIGH, 1, 0.06));
  add(loft([[end, 0.067, 0.076, 0.002], [-THIGH - 0.2, 0.063, 0.074, -0.008], [-THIGH - 0.1, 0.066, 0.078, -0.01], [-THIGH, 0.063, 0.073, 0.002], [-0.3, 0.07, 0.08, 0.004], [-0.16, 0.084, 0.098, 0.002], [-0.04, 0.094, 0.114, -0.004], [0.04, 0.092, 0.12, -0.006], [0.1, 0.08, 0.11, -0.002]], (x, y, z, c) => { muddy(x, y, z, c); if (z > 0.05 && Math.abs(x) < 0.008 && y < -0.05) c.lerp(col.lapel, 0.75); }, CLOTH, {
    rows: 60, seg: 32, n: 2.2, rag: bare ? 0.085 : 0.006, shape: (v) => {
      if (v.z > 0) v.z += 0.007 * bell(v.x, v.y, 0, -THIGH, 0.045, 0.05);
      // Pressed crease front and back, folds behind the knee, a break over the shoe
      v.z += Math.sign(v.z) * 0.009 * bell(v.x, 0, 0, 0, 0.014, 1) * smoothstep(-v.y, 0.06, 0.2);
      const r = Math.hypot(v.x, v.z) || 1, out = 0.0048 * Math.sin(v.y * 130 + v.x * 22) * bell(0, v.y, 0, -THIGH - 0.03, 1, 0.075) * (v.z < 0 ? 1 : 0.45) + (bare ? 0 : 0.0065 * Math.sin(v.y * 120 + v.x * 14 + 1) * bell(0, v.y, 0, end + 0.05, 1, 0.055)) + 0.003 * Math.sin(v.y * 60 - v.x * 40) * bell(0, v.y, 0, -0.14, 1, 0.09);
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), up, knee);
  if (!bare && !clean) { // blown-out knee
    const front = (x) => 0.0815 * Math.sqrt(Math.max(0, 1 - (x / 0.075) ** 2));
    rip(add, up, knee, front, 0.004, -THIGH - 0.005, 0.03, 0.036, C.skinDark, C.suitDark);
    add(place(ball(12, 9), C.skin, SKIN, 0.004, -THIGH - 0.005, 0.068, 0.027, 0.031, 0.019), up, knee);
  }
  shank(add, s, n, col, bare);
  if (!bare) {
    const leather = (x, y, z, c) => c.set(C.shoe).lerp(clean ? col.suitDark : col.soil, 0.5 * smoothstep(-y, 0.03, 0.08) + 0.2 * smoothstep(Math.sin(z * 90 + x * 40), 0.5, 1));
    add(loft([[-0.078, 0.056, 0.126, 0.044], [-0.05, 0.06, 0.128, 0.044], [-0.02, 0.054, 0.094, 0.018], [0.01, 0.047, 0.063, 0.001], [0.04, 0.045, 0.056, -0.004]], leather, PLAIN, { rows: 14, seg: 28, n: 2.3, shape: (v) => { v.x *= lerp(0.86, 1.04, smoothstep(v.z, -0.06, 0.08)); } }), foot);
    add(loft([[-0.088, 0.061, 0.133, 0.044], [-0.068, 0.061, 0.133, 0.044]], '#050908', PLAIN, { rows: 1, seg: 28, n: 2.3, shape: (v) => { v.x *= lerp(0.86, 1.04, smoothstep(v.z, -0.06, 0.08)); } }), foot);
    for (let i = 0; i < 3; i++) add(sweep([V(-0.028, -0.013 - i * 0.009, 0.066 + i * 0.02), V(0, -0.003 - i * 0.009, 0.072 + i * 0.02), V(0.028, -0.013 - i * 0.009, 0.066 + i * 0.02)], () => 0.0042, { sides: 4, color: C.shirtDark }), foot); // laces
  }
}

// The same cut of clothes for somebody else. colours: what differs from C.
// The Anons wear the suit whole: two sleeves, two trouser legs, two shoes. Benny's own is in rags, and so is anything asked for `ragged`
let whole = false;
export function suited(add, colours, options) {
  const before = { ...C }; whole = !options?.ragged;
  const paint = (names) => { Object.assign(C, names); for (const k in names) col[k] = new THREE.Color(names[k]); };
  paint(colours);
  torso(add, options);
  for (const [n, s] of [['L', -1], ['R', 1]]) leg(add, s, n);
  neck(add);
  if (options?.sleeve) paint(options.sleeve);
  for (const [n, s] of [['L', -1], ['R', 1]]) arm(add, s, n);
  paint(before); whole = false;
}

// Once he is himself again the smile stays on his face even while
// running in the playroom, independent of the two zombie jaw bones.
function smile(add) {
  const lip = (dy, depth, r, color) => {
    const line = [-1, -.7, -.35, 0, .35, .7, 1].map(t => {
      const x = .062 * t, y = -.116 + .013*t*t + dy*(1-t*t);
      return V(x, y, face(x, y) + depth * (1 - .60 * t*t));
    });
    add(sweep(curve(line, 18), t => r * (.25 + .75 * Math.sin(t * Math.PI) ** .55),
      { sides: q(10, 6), color }), 'skull');
  };
  lip(.010, .008, .015, '#ed647b');
  lip(-.011, .008, .016, '#ff8693');
  lip(0, .022, .0034, '#612331');
}

export function benny(add) {
  const look = mend.on ? restored : regular;
  torso(add, undefined, look);
  head(add, look);
  if (look.clean) smile(add);
  else { mouth(add, false); mouth(add, true); }
  for (const [n, s] of [['L', -1], ['R', 1]]) { arm(add, s, n, look); leg(add, s, n, look); }
}
