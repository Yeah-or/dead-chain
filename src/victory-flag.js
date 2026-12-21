import * as THREE from 'three';
import { FORK, crownMist } from './finale-effects.js';
import { injective } from './sites/logos.js';

// The same two-part mark as the city screens, printed in Snow on Ocean.
// Both the symbol and the stitching travel with the fabric's UVs.
const OCEAN = '#4d3dff', SNOW = '#eeefff';
export const WIDTH = 17.6, HEIGHT = 11, TOP = 54.7;
const { smoothstep: ease, lerp } = THREE.MathUtils;

function silk() {
  const sheet = document.createElement('canvas');
  const w = sheet.width = 1536, h = sheet.height = 960;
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

// The stem forks at 32 m. A slender pin grows between the two leaves,
// carrying a twin sheave, the return line and the upper corner of the sail.
function mast() {
  const profile = [], colours = [];
  const ivory = new THREE.Color('#e5f7dc'), gold = new THREE.Color('#ffc35c'), deep = new THREE.Color('#433bb8');
  function ring(h, r, c) { profile.push(new THREE.Vector2(r, h)); colours.push(c); }
  ring(0, .32, deep); ring(.48, .32, gold); ring(.55, .19, ivory);
  for (const y of [2.2, 8, 13, 19, 23.6]) {
    ring(y - .12, .15, ivory); ring(y - .09, .206, gold);
    ring(y + .09, .206, gold); ring(y + .12, .15, ivory);
  }
  ring(24, .14, deep); ring(24.15, .225, gold);
  for (let j = 0; j <= 12; j++) {
    const a = (j / 12 - .5) * Math.PI;
    ring(24.55 + .43 * Math.sin(a), .37 * Math.cos(a), gold);
  }
  const geo = new THREE.LatheGeometry(profile, 20), tint = [];
  for (let j = 0; j <= 20; j++) for (const c of colours) tint.push(c.r, c.g, c.b);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .3 });
  metal.onBeforeCompile = crownMist;
  const pin = new THREE.Mesh(geo, metal);
  pin.position.y = FORK - .4;
  return pin;
}

// Four pulls. Each loads the reel on the downstroke. The last releases
// the counterweight, carrying the folded colours through the canopy.
const STROKE = 1.02;
const EYE = .66, LEAD = 1.05, REACH = .66;
export function hoist(t) {
  let turns = 0;
  for (let i = 0; i < 4; i++) turns += ease(t - i * STROKE, .34, .96);
  return 1.54 + turns * 1.2 + (TOP - 6.34) * ease(t, 3.86, 7.9);
}
export function pull(t) {
  let down = 0;
  for (let i = 0; i < 4; i++) {
    const phase = t - STROKE * i;
    down += ease(phase, .28, .79) * (1 - ease(phase, .83, 1.28));
  }
  return down;
}
function drop(t) {
  // The roll stays a roll while he hauls: both collars go up together, a step for every pull.
  // It lets its length down only on the way to the top
  return Math.min(hoist(t) - .28, lerp(1.13, HEIGHT, ease(t, 4.7, 7.7)));
}

function banner() {
  const map = silk(), nx = 112, ny = 28;
  const material = new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .24,
    roughness: .68, side: THREE.DoubleSide,
  });
  material.onBeforeCompile = crownMist;
  const geo = new THREE.PlaneGeometry(WIDTH, HEIGHT, nx, ny);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'Injective silk';
  const { position, normal } = geo.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(WIDTH / 2, -HEIGHT / 2, 0), WIDTH * .7);
  // The sleeve rides the line. Keep its UVs pinned while the rest of the
  // cloth unwraps, so the mark is revealed one fold at a time.
  function billow(t) {
    const spread = ease(t, 7.08, 9.24);
    const length = drop(t), unfurl = length / HEIGHT;
    const gust = .79 + .18 * Math.sin(t * 1.21) + .26 * (1 - ease(t, 9.2, 10.8));
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, fly = Math.min(u, spread), curl = (u - fly) * WIDTH;
      const theta = curl / .32, r = .32 - curl * .0045;
      const x = WIDTH * fly * .973 + r * Math.sin(theta);
      const z = .32 - r * Math.cos(theta);
      const sag = (.33 + .79 * (1 - spread)) * fly * fly;
      for (let j = 0; j <= ny; j++) {
        const v = j / ny, ripple = Math.sin(fly * 8.4 + v * 1.2 - t * 3.72);
        const fold = Math.sin(fly * 14.8 - v * 2.3 - t * 5.6);
        const hem = fly * (.23 * ripple + .07 * fold) * gust;
        const pleat = (1 - unfurl) * .034 * Math.sin(v * Math.PI * 12);
        position.setXYZ(i + (nx + 1) * j, x + .048 * fly * fold,
          -v * length - sag + hem,
          z + pleat + gust * (.91 * ripple * fly + .29 * fold * Math.sin(Math.PI * fly)));
      }
    }
    position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  billow(0);
  return { mesh, billow };
}

export function createVictoryFlag(pip, plant) {
  const root = new THREE.Group(), pin = mast(), cloth = banner();
  root.name = 'Victory flag';
  root.visible = false;
  const metal = new THREE.MeshStandardMaterial({ roughness: .47, metalness: .16 });
  metal.onBeforeCompile = crownMist;
  // A single batch for the two running lines, brass collars and grips.
  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), metal, 24);
  cable.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cable.frustumCulled = false;
  root.add(pin, cloth.mesh, cable);
  const slot = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const rope = new THREE.Color('#f0d18f'), brass = new THREE.Color('#ffba43'), blue = new THREE.Color(OCEAN);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), junction = new THREE.Vector3();
  const grips = [new THREE.Vector3(), new THREE.Vector3()], palm = new THREE.Vector3();
  const gear = pip.gear;
  let t = -Infinity, index = 0, saved = false, wind = 0;

  function span(a, b, r, dye) {
    v.subVectors(b, a);
    const length = v.length();
    if (length < .0001) return;
    slot.position.lerpVectors(a, b, .5);
    slot.quaternion.setFromUnitVectors(up, v.divideScalar(length));
    slot.scale.set(r, length, r);
    slot.updateMatrix();
    cable.setMatrixAt(index, slot.matrix);
    cable.setColorAt(index++, dye);
  }
  for (let i = 0; i < 24; i++) cable.setColorAt(i, rope);
  function line(x, y, z, endX, endY, endZ, r, colour) {
    span(p.set(x, y, z), q.set(endX, endY, endZ), r, colour);
  }
  function place() {
    if (t <= -15.5) return;
    root.visible = true;
    root.position.copy(plant.position);
    root.quaternion.copy(plant.quaternion);
    const extension = ease(t, -15.5, -11);
    pin.scale.y = Math.max(.0001, extension);
    const top = hoist(t), lower = top - drop(t);
    const head = FORK - .4 + 23.6 * extension;
    const onLine = t > -11;
    cloth.mesh.visible = cable.visible = onLine;
    if (!onLine) return;
    cloth.mesh.position.set(EYE, top, LEAD);
    // The folded roll has no exposed fabric to catch the wind yet.
    if (t > .58) cloth.billow(t);
    index = 0;
    line(-.15, head, 0, EYE, head, LEAD, .088, brass);
    line(EYE, head, LEAD, EYE, lower, LEAD, .043, rope);
    for (const y of [top, lower]) {
      line(EYE, y - .114, LEAD, EYE, y + .114, LEAD, .127, brass);
      line(EYE, y - .045, LEAD, EYE, y + .045, LEAD, .139, blue);
    }
    // The handle meets both actual palms, including body weight and lag.
    // Clear the running rig once the pennant locks into its upper cleat.
    const stop = ease(t, 7.85, 8.9);
    if (!saved && stop < 1) {
      const hold = ease(t, 0, .34) * (1 - ease(t, 4.05, 4.43));
      if (hold > 0) root.updateWorldMatrix(true, false);
      for (let i = 0; i < 2; i++) {
        const grip = grips[i].set(i ? .39 : -.39, .96, 1.28);
        if (hold > 0 && pip.palm) grip.lerp(root.worldToLocal(pip.palm(i, palm)), hold);
        grip.y = lerp(grip.y, head, stop);
      }
      junction.lerpVectors(grips[0], grips[1], .5);
      junction.y += .45 * (1 - stop);
      junction.z -= .12;
      // The pull line comes down in front of him, clear of his crown
      line(0, head, 0, 0, head, REACH, .065, brass);
      line(0, head, REACH, junction.x, junction.y, junction.z, .024, rope);
      for (const g of grips) {
        span(junction, g, .019, rope);
        line(g.x, g.y - .115, g.z, g.x, g.y + .113, g.z, .033, blue);
        for (const dir of [-1, 1]) line(g.x, g.y + dir*.093, g.z, g.x, g.y + dir*.13, g.z, .046, brass);
      }
    }
    cable.count = index;
    cable.instanceMatrix.needsUpdate = true;
    cable.instanceColor.needsUpdate = true;
  }
  return {
    root, place,
    pose(seconds) {
      t = seconds;
      const grip = ease(t, -.08, .34) * (1 - ease(t, 4.05, 4.43));
      gear.flag = grip;
      if (!grip) { gear.flagLoad = 0; return; }
      const down = pull(t);
      // A handle out ahead of each shoulder, wide of his cheeks: the arms go past his face, not into it or across his eyes
      gear.flagTo?.set(.74, 1.22 - .5 * down, .66 - .03 * down);
      gear.flagLoad = down;
    },
    release() {
      gear.flag = gear.flagLoad = 0;
      saved = true;
      cable.computeBoundingSphere();
      cable.frustumCulled = true;
    },
    breeze(dt, eye) {
      if (!saved || root.position.distanceToSquared(eye) > 100 * 100) return;
      wind += dt;
      if (wind < 1 / 26) return;
      t += wind; wind = 0;
      cloth.billow(t);
    },
  };
}
