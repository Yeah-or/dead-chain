// The outside shot uses the actual hut and Pip. Inside the lift the camera
// travels with the cab while the rails stay fixed to the wall of the shaft.
import * as THREE from 'three';
import { HALL, START } from './level.js';
import { liftDoors } from './hut.js';

const { lerp, smoothstep: ease } = THREE.MathUtils;
export const LIFT = {
  z0: START.pip.z - 1.5, z1: START.pip.z + 1.5, top: 2.7, depth: 24,
  board: 1.82, start: .36, dock: 3.36, open: 3.62, walk: 4.24, end: 5.53,
};
export const EYE = .8;

export function createBoarding(hut, pip, camera, sound, render) {
  const inverse = hut.base.clone().invert();
  const from = new THREE.Vector3(), feet = new THREE.Vector3(), look = new THREE.Vector3();
  const facing = new THREE.Quaternion(), toward = new THREE.Quaternion().setFromRotationMatrix(hut.base)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  const eye = new THREE.Vector3(), gaze = new THREE.Quaternion();
  let cut = 1;
  return {
    start() {
      cut = 1;
      from.copy(pip.root.position).applyMatrix4(inverse); facing.copy(pip.root.quaternion);
      eye.copy(camera.position); gaze.copy(camera.quaternion);
      sound.play('gate', { gain: .52, rate: .88 });
    },
    render() { render(cut); },
    update(dt, t, time) {
      const align = ease(t, .08, .8), enter = ease(t, .58, 1.68), push = ease(t, .46, LIFT.board);
      hut.slide(ease(t, .14, .8));
      const landing = Math.max(2.32, Math.min(2.84, from.z));
      const z = lerp(lerp(from.z, landing, align), .29, enter);
      feet.set(from.x * (1 - align), lerp(from.y, .305, ease(t, .2, .87)), z).applyMatrix4(hut.base);
      const speed = Math.min(6, feet.distanceTo(pip.root.position) / Math.max(.001, dt));
      pip.root.position.copy(feet);
      pip.root.quaternion.slerpQuaternions(facing, toward, ease(t, 0, .48));
      const foot = pip.update(dt, { speed: speed * 1.65, turn: 0, airborne: false, beat: 0, time });
      if (foot) sound.play('step', { gain: .65, rate: 1.09 });
      const blend = ease(t, 0, .64);
      // Pull back the obstruction mask as the lens aligns with the doorway.
      // The cab walls and back panel must stay solid behind Pip.
      cut = 1 - 2 * blend;
      camera.position.set(.52 * (1 - push), lerp(2.43, 1.23, push), lerp(6.35, 2.69, push))
        .applyMatrix4(hut.base).lerp(eye, 1 - blend);
      camera.up.copy(hut.dir);
      camera.lookAt(look.set(0, lerp(1.35, 1.18, push), 1.35).applyMatrix4(hut.base));
      camera.quaternion.slerp(gaze, 1 - blend);
      return ease(t, LIFT.board - .27, LIFT.board);
    },
    reset() {
      hut.slide(0);
      pip.root.position.copy(from).applyMatrix4(hut.base); pip.root.quaternion.copy(facing);
      camera.position.copy(eye); camera.quaternion.copy(gaze);
    },
  };
}

export function rideAt(t, motion = 1, out = {}) {
  const u = THREE.MathUtils.clamp((t - LIFT.start) / (LIFT.dock - LIFT.start), 0, 1);
  const travel = u * u * u * (10 - 15 * u + 6 * u * u);
  const exit = ease(t, LIFT.walk, LIFT.end), stride = Math.sin(exit * 4 * Math.PI) * Math.sin(exit * Math.PI);
  const settle = Math.max(0, t - LIFT.dock);
  const spring = Math.sin(settle * 17) * Math.exp(-8 * settle);
  out.depth = LIFT.depth * Math.min(1, travel);
  out.level = LIFT.depth - out.depth - motion * .038 * spring;
  out.doors = ease(t, LIFT.open, LIFT.walk + .15);
  out.exit = exit;
  out.x = lerp(HALL.x0 - 1.85 - .48 * (1 - ease(t, 0, .91)), START.pip.x, exit);
  out.y = out.level + EYE + motion * (.068 * Math.sin(u * 2 * Math.PI) - .046 * spring + .032 * stride);
  out.z = START.pip.z + motion * (.073 * Math.sin(Math.PI * u) + .03 * stride);
  out.pitch = lerp(.235, .035, ease(t, LIFT.dock - .19, LIFT.walk + .3)) * (1 - exit);
  out.fov = lerp(-8, 0, ease(t, LIFT.open, LIFT.end));
  return out;
}

// Local Z extends back from the doors, local X runs along the hall wall.
export function buildLift(scene, builder, wood) {
  const cab = new THREE.Group();
  cab.name = 'Grove lift cabin'; cab.rotation.y = -Math.PI / 2;
  cab.position.set(HALL.x0, LIFT.depth, START.pip.z);
  scene.add(cab);
  const body = builder(), lining = builder(), light = builder(), tracks = builder(), strips = builder();
  const panel = (b, x, y, z, w, h, d, c) =>
    b.box({ x0: x-w/2, x1: x+w/2, y0: y-h/2, y1: y+h/2, z0: z-d/2, z1: z+d/2 }, c);
  const gold = '#eeb66f', dark = '#102339', teal = '#1a5355', amber = '#ffce85', mint = '#7cf8e0';
  panel(body, 0,-.06,1.6, 3,.12,3.2,'#ffdeb6');
  panel(body, 0,2.74,1.6, 3,.1,3.2,'#cca97f');
  panel(body, 0,1.35,3.22, 3,2.7,.1,'#f3ddbd');
  const doors = liftDoors(cab, 1.87, 2.07, .077);
  doors.mat.emissiveIntensity = .54;
  for (const s of [-1, 1]) {
    panel(body, 1.54*s,1.35,1.6, .1,2.7,3.2,'#ffeddd');
    for (const z of [.32,1.58,2.89]) panel(lining, 1.456*s,1.35,z, .084,2.7,.075,gold);
    for (const y of [.105,.73,2.45]) panel(lining, 1.39*s,y,1.6, .15,.065,3.2,gold);
    panel(light, 1.433*s,2.36,1.65, .08,.038,2.96,amber);
    panel(light, .884*s,2.666,1.65, .15,.048,2.86,amber);
    panel(light, 1.38*s,.024,1.63, .04,.028,3.12,mint);
    for (const x of [.952,1.464]) panel(lining, s*x,1.05,.098, .075,2.1,.122,gold);
    for (const [y,h] of [[.18,.36],[1.98,.23]]) panel(lining, s*1.21,y,.095, .47,h,.104,teal);
    for (const y of [.382,1.85]) panel(light, 1.21*s,y,.152, .445,.037,.032,amber);
    panel(lining, 1.21*s,.83,.171, .53,.042,.04,gold);
    // Rails are outside the cabin. The glass remains clear all the way down.
    panel(tracks, 1.24*s,14,-.016, .135,28,.035,'#234359');
    panel(strips, 1.24*s,14,-.04, .017,28,.016,'#4b8099');
  }
  panel(lining, 0,2.385,.072, 3,.63,.106,dark);
  panel(lining, 0,2.09,.156, 3,.044,.088,gold);
  panel(lining, 0,2.65,.156, 3,.044,.088,gold);
  for (let i = 0; i < 8; i++) {
    panel(light, (i - 3.5)*.36,2.588,.14, .268,.018,.012,mint);
    panel(lining, 0,.005,.07 + i*.025, 1.86,.009,.013, i % 2 ? dark : gold);
  }
  panel(tracks, 0,15,.026, 3.2,25,.04,'#081127');
  for (let i = 0; i <= 8; i++) {
    const y = 1.45 + i * 3;
    panel(tracks, 0,y,-.012, 3.1,.36,.064,'#264053');
    for (const d of [-.06, .06]) panel(strips, 0,y + d,-.056, 3.08,.066,.024, i < 4 ? mint : amber);
  }
  const mesh = (target, b, mat) => {
    const m = new THREE.Mesh(b.geometry(), mat); target.add(m); return m;
  };
  const lit = k => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(k) });
  mesh(cab, body, new THREE.MeshStandardMaterial({ map: wood, vertexColors: true, roughness: .68 }));
  mesh(cab, lining, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .42, roughness: .36 }));
  mesh(cab, light, lit(2.2));
  const shaft = new THREE.Group(); shaft.name = 'Stationary lift rails';
  shaft.position.copy(cab.position); shaft.position.y = 0; shaft.rotation.copy(cab.rotation);
  scene.add(shaft);
  mesh(shaft, tracks, lit(.85)); mesh(shaft, strips, lit(2.65));
  const lamp = new THREE.PointLight('#ffe1ab', 8, 5, 1.65);
  lamp.position.set(0, 2.4, 1.55); cab.add(lamp);

  // Repaint at the metre marks only. The readout and the shaft share one clock.
  const screen = document.createElement('canvas'); screen.width = 768; screen.height = 144;
  const map = new THREE.CanvasTexture(screen); map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.92, .36), new THREE.MeshBasicMaterial({ map }));
  sign.position.set(0, 2.355, .14); cab.add(sign);
  let last = '';
  return {
    update(pose, docked) {
      cab.position.y = pose.level;
      doors.slide(pose.doors);
      shaft.visible = !docked;
      lamp.color.set('#ffe1ab').lerp(cool, pose.depth / LIFT.depth);
      const line = docked ? 'B1    •    PLAYROOM' : 'GROVE    ↓    ' + String(Math.floor(pose.depth)).padStart(2, '0') + ' m';
      if (line === last) return;
      last = line;
      const x = screen.getContext('2d');
      x.fillStyle = '#061422'; x.fillRect(0, 0, 768, 144);
      x.textAlign = 'center'; x.font = '700 86px "Barlow Condensed", sans-serif';
      x.fillStyle = docked ? mint : '#ffe0a1'; x.fillText(line, 384, 94);
      x.fillStyle = '#293952'; x.fillRect(44, 119, 680, 7);
      x.fillStyle = mint; x.fillRect(44, 119, 680 * pose.depth / LIFT.depth, 7);
      map.needsUpdate = true;
    },
    close(k) { doors.slide(k); },
  };
}
const cool = new THREE.Color('#b7edff');
