// Pip: a smug frog who came to bury a chain. Built and animated in code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const skin = M('#5fa544', { roughness: 0.48 });
const skinDark = M('#437f33', { roughness: 0.5 });
const lip = M('#a4503c', { roughness: 0.42 });
const hoodie = M('#2b3f8f', { roughness: 0.85 });
const hoodieDark = M('#1f2e6b', { roughness: 0.9 });
const pants = M('#33343f', { roughness: 0.9 });
const shoe = M('#e9ecf1', { roughness: 0.55 });
const sole = M('#c2473c');
const white = M('#f7f9f4', { roughness: 0.18 });
const black = M('#0b0d10', { roughness: 0.12 });
const rope = M('#a98455', { roughness: 0.95 });
const stone = M('#98a2b0', { roughness: 0.9 });

const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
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
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 10);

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

export function createPip() {
  const root = new THREE.Group();
  const body = joint(root, 0, 0.86, 0); // hips
  add(body, ball(0.33), pants, [0, 0.02, 0], [1, 0.78, 0.86]);

  const torso = joint(body, 0, 0.08, 0);
  add(torso, ball(0.4), hoodie, [0, 0.3, 0], [0.95, 1.08, 0.8]);
  add(torso, new THREE.TorusGeometry(0.31, 0.065, 10, 28), hoodieDark, [0, 0.0, 0], [1.02, 0.86, 1], [Math.PI / 2, 0, 0]);
  add(torso, ball(0.2), hoodieDark, [0, 0.16, 0.2], [1.1, 0.6, 0.65]); // pocket
  add(torso, new THREE.TorusGeometry(0.25, 0.1, 12, 28), hoodieDark, [0, 0.64, -0.05], [1.1, 1, 0.9], [Math.PI / 2 - 0.25, 0, 0]);
  for (const s of [-1, 1]) add(torso, new THREE.CapsuleGeometry(0.013, 0.2, 4, 6), white, [s * 0.09, 0.45, 0.325], [1, 1, 1], [-0.12, 0, s * 0.08]);

  // Head
  const head = joint(torso, 0, 0.72, 0.03);
  add(head, ball(0.5, 40, 30), skin, [0, 0.3, 0], [1.08, 0.86, 0.92]);
  add(head, ball(0.42, 32, 24), skin, [0, 0.14, 0.1], [1.28, 0.62, 0.98]);
  const lids = [];
  for (const s of [-1, 1]) {
    add(head, ball(0.25), skin, [s * 0.25, 0.63, 0.17], [1.05, 0.95, 0.95]);
    const eye = joint(head, s * 0.265, 0.61, 0.245);
    eye.rotation.y = s * 0.16;
    add(eye, ball(0.2), white, [0, 0, 0], [1.1, 0.9, 0.95]);
    add(eye, ball(0.095), black, [-s * 0.03, -0.02, 0.135], [1, 1.05, 0.7]);
    add(eye, ball(0.024, 10, 8), white, [-s * 0.03 + 0.035, 0.025, 0.2]);
    const lid = add(eye, new THREE.SphereGeometry(0.222, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), skinDark, [0, 0, 0], [1.1, 0.95, 1], [0.12, 0, -s * 0.12]);
    lids.push(lid);
    add(eye, new THREE.SphereGeometry(0.214, 28, 10, 0, Math.PI * 2, Math.PI * 0.7, Math.PI * 0.3), skinDark, [0, -0.005, 0], [1.08, 0.95, 0.98], [-0.2, 0, 0]);
    add(head, ball(0.018, 8, 6), skinDark, [s * 0.05, 0.36, 0.495]);
  }
  add(head, tube([[-0.45, 0.17, 0.29], [-0.27, 0.14, 0.465], [0, 0.17, 0.535], [0.27, 0.14, 0.465], [0.46, 0.22, 0.27]], 0.05), lip);
  add(head, tube([[-0.42, 0.11, 0.3], [-0.24, 0.05, 0.465], [0, 0.055, 0.52], [0.24, 0.05, 0.465], [0.43, 0.15, 0.29]], 0.056), lip);

  // The headstone he is hauling around
  const tomb = joint(torso, 0, 0.36, -0.46);
  const s = new THREE.Shape();
  s.moveTo(-0.36, -0.5); s.lineTo(-0.36, 0.2); s.absarc(0, 0.2, 0.36, Math.PI, 0, true); s.lineTo(0.36, -0.5);
  const slab = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 });
  add(tomb, slab, stone, [0, 0, -0.1]);
  const label = add(tomb, new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshStandardMaterial({ map: tombTexture(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0.03, -0.133], [1, 1, 1], [0, Math.PI, 0]);
  label.castShadow = false;
  for (const k of [-1, 1]) add(torso, tube([[k * 0.2, 0.68, -0.4], [k * 0.27, 0.69, -0.05], [k * 0.27, 0.48, 0.28], [k * 0.33, 0.22, 0.2], [k * 0.28, 0.08, -0.4]], 0.028), rope);

  // Limbs. Every joint rotates about X to swing forward and back.
  const arm = (k) => {
    const shoulder = joint(torso, k * 0.37, 0.5, 0);
    const swing = joint(shoulder, 0, 0, 0);
    add(swing, new THREE.CapsuleGeometry(0.115, 0.22, 6, 14), hoodie, [0, -0.15, 0]);
    const elbow = joint(swing, 0, -0.32, 0);
    add(elbow, new THREE.CapsuleGeometry(0.1, 0.18, 6, 14), hoodie, [0, -0.12, 0]);
    add(elbow, new THREE.TorusGeometry(0.085, 0.032, 8, 18), hoodieDark, [0, -0.26, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    add(elbow, ball(0.1), skin, [0, -0.36, 0], [0.9, 1, 1]);
    for (const f of [-1, 0, 1]) add(elbow, new THREE.CapsuleGeometry(0.032, 0.07, 4, 8), skin, [f * 0.055, -0.46, 0.015]);
    add(elbow, new THREE.CapsuleGeometry(0.03, 0.05, 4, 8), skin, [-k * 0.09, -0.36, 0.06], [1, 1, 1], [0.5, 0, -k * 0.6]);
    shoulder.rotation.z = k * 0.22;
    return { swing, elbow };
  };
  const leg = (k) => {
    const hip = joint(body, k * 0.17, -0.04, 0);
    add(hip, new THREE.CapsuleGeometry(0.14, 0.2, 6, 14), pants, [0, -0.17, 0]);
    const knee = joint(hip, 0, -0.38, 0);
    add(knee, new THREE.CapsuleGeometry(0.112, 0.2, 6, 14), pants, [0, -0.13, 0]);
    const foot = joint(knee, 0, -0.34, 0);
    add(foot, ball(0.13), shoe, [0, 0.0, 0.07], [0.95, 0.72, 1.6]);
    add(foot, new RoundedBoxGeometry(0.235, 0.06, 0.42, 2, 0.03), sole, [0, -0.075, 0.07]);
    return { hip, knee, foot };
  };
  const L = { arm: arm(1), leg: leg(1) };
  const Rr = { arm: arm(-1), leg: leg(-1) };

  let phase = 0, run = 0, lean = 0, blink = 2, air = 0;
  const { lerp, damp, clamp } = THREE.MathUtils;

  return {
    root,
    // speed in m/s, turn in rad/s (for leaning), airborne flag, beat 0..1
    // Returns 'L' or 'R' on the frame a foot lands.
    update(dt, { speed, turn, airborne, beat, time }) {
      run = damp(run, clamp(speed / 10, 0, 1), 8, dt);
      air = damp(air, airborne ? 1 : 0, 14, dt);
      const before = Math.floor(phase / Math.PI);
      phase += dt * lerp(0, 13.5, run) * (1 - air * 0.75);
      const stepped = !airborne && run > 0.3 && Math.floor(phase / Math.PI) !== before;

      const limb = (side, ph) => {
        const sw = Math.sin(ph), lift = Math.max(0, Math.cos(ph));
        const hipRun = -0.28 - sw * 0.95;
        const kneeRun = 0.3 + lift * 1.45 + Math.max(0, -sw) * 0.35;
        side.leg.hip.rotation.x = lerp(lerp(0, hipRun, run), ph === phase ? -1.15 : 0.35, air);
        side.leg.knee.rotation.x = lerp(lerp(0, kneeRun, run), ph === phase ? 1.5 : 0.9, air);
        side.leg.foot.rotation.x = lerp(lerp(0, 0.15 + sw * 0.35, run), 0.4, air);
        const idle = Math.sin(time * 1.6) * 0.04;
        side.arm.swing.rotation.x = lerp(lerp(idle, sw * 1.05 + 0.1, run), -2.3, air * 0.8);
        side.arm.elbow.rotation.x = lerp(lerp(-0.25, -1.5 - sw * 0.25, run), -0.5, air);
      };
      limb(L, phase);
      limb(Rr, phase + Math.PI);

      lean = damp(lean, clamp(turn * 0.09, -0.4, 0.4), 9, dt);
      const bob = Math.abs(Math.sin(phase + 0.6));
      body.position.y = 0.86 + run * (bob * 0.13 - 0.05) + Math.sin(time * 1.6) * 0.008;
      body.rotation.set(run * 0.16, Math.sin(phase) * 0.16 * run, lean);
      torso.rotation.set(run * 0.14 + Math.sin(time * 1.6) * 0.012, -Math.sin(phase) * 0.3 * run, -lean * 0.25);
      head.rotation.set(-run * 0.24 + Math.sin(phase * 2) * 0.05 * run, Math.sin(phase) * 0.16 * run + (1 - run) * Math.sin(time * 0.5) * 0.28, (1 - run) * Math.sin(time * 0.8) * 0.05);
      tomb.rotation.set(0.04 + Math.sin(phase * 2 + 0.8) * 0.06 * run, 0, Math.sin(phase) * 0.07 * run);
      tomb.position.y = 0.36 + Math.sin(phase * 2 + 0.4) * 0.025 * run;
      head.scale.setScalar(1 + beat * 0.012);

      blink -= dt;
      if (blink < -0.13) blink = 1.8 + Math.random() * 3;
      for (const lid of lids) lid.rotation.x = damp(lid.rotation.x, blink < 0 ? 1.15 : lerp(0.2, -0.1, run), 30, dt);
      return stepped ? (Math.floor(phase / Math.PI) % 2 ? 'L' : 'R') : null;
    },
  };
}
