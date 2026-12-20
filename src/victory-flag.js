import * as THREE from 'three';
import { injective } from './sites/logos.js';

// The same two-part mark as the city screens, printed in Snow on Ocean.
// Both the symbol and the stitching travel with the fabric's UVs.
const OCEAN = '#4d3dff', SNOW = '#eeefff';
const WIDTH = 1.92, HEIGHT = 1.2, TOP = 2.02;
const { smoothstep: ease, lerp } = THREE.MathUtils;

function silk() {
  const sheet = document.createElement('canvas');
  const w = sheet.width = 768, h = sheet.height = 480;
  const c = sheet.getContext('2d');
  const dye = c.createLinearGradient(0, h, w * .82, 0);
  dye.addColorStop(0, '#291c9e');
  dye.addColorStop(.44, OCEAN);
  dye.addColorStop(.78, OCEAN);
  dye.addColorStop(1, '#635cff');
  c.fillStyle = dye;
  c.fillRect(0, 0, w, h);
  injective(c, w / 2 + 6, h / 2, h * .72, SNOW);
  // Keep the weave faint so it fades cleanly in the smaller mip levels.
  c.fillStyle = 'rgba(8,4,82,.048)';
  for (let i = 0; i < h; i += 3) c.fillRect(0, i, w, 1);
  c.fillStyle = 'rgba(255,255,255,.052)';
  for (let i = 0; i < w; i += 4) c.fillRect(i, 0, 1, h);
  c.fillStyle = '#3023b2';
  c.fillRect(0, 0, 16, h);
  c.strokeStyle = 'rgba(238,239,255,.68)';
  c.lineWidth = 4;
  c.strokeRect(2, 2, w - 4, h - 4);
  c.lineWidth = 1.5;
  c.setLineDash([5, 4]);
  c.strokeRect(17, 11, w - 28, h - 22);
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A single turned profile, including a wrapped grip, two retaining collars
// and a polished finial. The origin is the centre of Pip's palm.
function staff() {
  const points = [], colors = [];
  const silver = new THREE.Color('#c4d9ee'), gold = new THREE.Color('#ffda84');
  const dark = new THREE.Color('#302658');
  function ring(y, radius, tint) {
    points.push(new THREE.Vector2(radius, y));
    colors.push(tint);
  }
  ring(-.56, 0, gold); ring(-.55, .043, gold); ring(-.49, .043, gold);
  ring(-.48, .032, silver); ring(-.21, .032, silver);
  ring(-.2, .043, gold); ring(-.17, .043, gold);
  ring(-.16, .041, dark); ring(.16, .041, dark);
  ring(.17, .043, gold); ring(.2, .043, gold);
  ring(.21, .031, silver); ring(.72, .029, silver);
  for (const y of [TOP - HEIGHT, TOP]) {
    ring(y - .055, .027, silver); ring(y - .037, .04, gold);
    ring(y + .012, .04, gold); ring(y + .024, .026, silver);
  }
  for (let i = -5; i <= 5; i++) {
    const angle = Math.PI * i / 10;
    ring(TOP + .094 + .076 * Math.sin(angle), .062 * Math.cos(angle), gold);
  }
  const geo = new THREE.LatheGeometry(points, 18);
  const rgb = [];
  for (let i = 0; i <= 18; i++) for (const color of colors) rgb.push(color.r, color.g, color.b);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .32, roughness: .32,
  }));
}

function pennant() {
  const map = silk();
  const geo = new THREE.PlaneGeometry(WIDTH, HEIGHT, 60, 16);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .28,
    roughness: .58, side: THREE.DoubleSide,
  }));
  mesh.name = 'Injective silk';
  const { position, normal, uv } = geo.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(.98, 1.42, 0), 1.52);

  function billow(t) {
    const open = ease(t, .88, 2.22);
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      // The hem unrolls along the free edge. Preserve the emblem's size
      // instead of stretching the whole print from a thin strip.
      const out = Math.min(open, u), rolled = (u - out) * WIDTH;
      const angle = rolled / .067, radius = .078 - rolled * .012;
      const phase = 8.3 * out + 1.16 * v - 4.35 * t;
      const wind = Math.sin(phase) + .23 * Math.sin(1.8 * phase - v + .92 * t);
      const sag = (.18 * (1 - open) + .05) * out * out;
      const fold = .115 * wind * out + .034 * Math.sin(14 * out - 2 * v - 6 * t) * Math.sin(Math.PI * out);
      position.setXYZ(i,
        .024 + WIDTH * out * .982 + radius * Math.sin(angle),
        TOP - HEIGHT * (1 - v) - sag + .057 * out * wind,
        fold + .078 - radius * Math.cos(angle));
    }
    position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  billow(2.5);
  return { mesh, billow };
}

export function createVictoryFlag(pip) {
  const root = new THREE.Group(), pole = new THREE.Group(), cloth = pennant();
  root.name = 'Victory flag';
  root.visible = false;
  root.add(pole);
  pole.add(staff(), cloth.mesh);
  const grip = new THREE.Vector3();
  const gear = pip.gear;
  let time = 0;

  return {
    root,
    // Called before animation. The small arm takes the weight of the staff
    // before the tip lifts and the wind catches the rolled cloth.
    pose(t) {
      time = t;
      gear.flag = ease(t, 0, .32);
      if (t <= 0) return;
      const lift = ease(t, .39, 1.29), settle = ease(t, 1.28, 1.68);
      const effort = Math.sin(Math.PI * lift);
      gear.flagTo?.set(
        .81 + .085 * effort + .028 * lift,
        .745 + .507 * lift - .064 * settle + .016 * Math.sin(3.1 * t),
        .244 - .055 * lift);
    },
    // Called once per rendered picture, after the rig and the root have
    // settled onto the planet. Never predict the animated hand position.
    place() {
      root.visible = time > .25;
      if (!root.visible) return;
      const extend = ease(time, .25, 1.1), lift = ease(time, .39, 1.29);
      const settle = ease(time, 1.28, 1.78);
      if (pip.palm) pip.palm(0, grip);
      else pip.root.localToWorld(grip.set(.84, 1.18, .19));
      root.position.copy(grip);
      root.quaternion.copy(pip.root.quaternion);
      root.scale.copy(pip.root.scale);
      pole.rotation.set(.036, -.03, lerp(-.67, -.066, lift) - .074 * settle + .022 * Math.sin(3 * time));
      pole.scale.set(1, extend, 1);
      cloth.billow(time);
    },
    hide() {
      time = gear.flag = 0;
      root.visible = false;
    },
  };
}
