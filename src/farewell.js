// Last shot. The two halves of the butterfly beat about its thorax. The
// approach is in Pip's local frame, but the landing follows his actual paw.
import * as THREE from 'three';
import { R, rng } from './sphere.js';

const { smoothstep: ss, lerp } = THREE.MathUtils;
const tau = Math.PI * 2;

// A single draw per piece. Flat colours along each vein keep the wing
// pattern legible at a distance, even when the camera is in portrait.
function batch() {
  const pos = [], colors = [], colour = new THREE.Color();
  const tri = (a, b, c, hex) => {
    pos.push(...a, ...b, ...c);
    colour.set(hex);
    for (let i = 0; i < 3; i++) colors.push(colour.r, colour.g, colour.b);
  };
  const quad = (a, b, c, d, col) => { tri(a,b,c,col); tri(c,d,a,col); };
  const mesh = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  };
  return { tri, quad, mesh };
}

function wing() {
  const { tri, quad, mesh } = batch();
  const ink = '#321c36';
  for (const front of [false, true]) {
    // Separate forewing and hindwing, with a scalloped indigo rim,
    // radial gold cells and a line of pale spots under the tip.
    const point = (x, t, y = 0) => {
      const edge = Math.sin(t * Math.PI), scallop = .98 + .02 * Math.sin(t * tau * 6);
      const reach = (front ? .183 : .13) * (.53 + .47 * edge ** .62) * scallop;
      const z = front ? .042 + (.08 - .156 * t) * x : -.018 - .097 * t * x;
      return [.007 + reach * x, y + (front ? .009 : -.009) + .024 * edge * x - .025 * x * x, z];
    };
    for (let k = 0; k < 6; k++) {
      for (let j = 0; j < 4; j++) {
        const a = (k + j/4) / 6, b = (k + (j+1)/4) / 6;
        const left = j === 0 ? a + .012 : a;
        for (const [u, v, tint] of [[0,.08,ink],[.08,.46,'#ffc845'],[.46,.79,front ? '#ff7825' : '#ff9b29'],[.79,1,ink]]) {
          if (left !== a) quad(point(u,a),point(v,a),point(v,left),point(u,left),ink);
          quad(point(u,left),point(v,left),point(v,b),point(u,b),tint);
        }
      }
      const t = (k + .5) / 6;
      for (const y of [-.002, .002]) {
        tri(point(.855,t-.034,y),point(.944,t,y),point(.858,t+.035,y),'#fff4ca');
      }
    }
  }
  return mesh();
}

function butterfly() {
  const { tri, quad, mesh } = batch(), ink = '#331a30';
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, b = a + tau / 8;
    const point = (t, z, r) => [Math.cos(t) * r, Math.sin(t) * r, z];
    tri([0,0,-.097],point(a,0,.015),point(b,0,.015),ink);
    quad(point(a,0,.015),point(a,.054,.011),point(b,.054,.011),point(b,0,.015),ink);
    tri([0,0,.075],point(a,.054,.011),point(b,.054,.011),ink);
  }
  for (const d of [-1,1]) {
    tri([0,0,.05],[d*.006,.003,.049],[d*.026,.028,.093],ink);
    tri([0,-.005,.019],[0,-.005,.03],[d*.026,-.021,.025],ink);
  }
  const root = mesh(), right = wing(), left = right.clone();
  left.scale.x = -1;
  root.add(left, right);
  root.name = 'First butterfly';
  return { root, left, right };
}

// A few wildflowers rooted just outside the stone rim. Draw them as
// one small patch, leaving a clear sightline to the face and the hands.
function meadow() {
  const { tri, quad, mesh } = batch(), random = rng(291);
  for (let i = 0; i < 175; i++) {
    const x = (random() - .5) * 3.65, z = random() * 1.74 - 1.08, d = Math.hypot(x,z);
    if (d < .46 || Math.hypot(x,3.14-z) < 2.65) continue;
    const y = -d*d / (2*R) - .01;
    const blade = (t, w, h, lean, color) => {
      const dx = Math.cos(t), dz = Math.sin(t);
      const at = (k, left) => [x + k*k*lean*dx + dz*left, y + k*h, z + k*k*lean*dz - dx*left];
      quad(at(0,-w),at(0,w),at(.6,w*.54),at(.6,-w*.54),color);
      tri(at(.6,-w*.54),at(.6,w*.54),at(1,0),color);
    };
    const a = random() * tau;
    for (let j = 0; j < 5; j++) blade(a + j*2.39,.012,.05 + random()*.096, .075 + .075*random(), j%2 ? '#87c43e' : '#47903f');
    if (i % 4 || Math.abs(x) < .54) continue;
    const h = .105 + .083*random(), color = ['#fff8ed','#fdb7bd','#ffd338'][i%3];
    blade(a,.005,h,0,'#519034');
    const at = (t, r, lift) => [x+Math.sin(t)*r,y+h+lift,z+Math.cos(t)*r];
    for (let j = 0; j < 6; j++) {
      const t = a + j*tau/6;
      quad(at(t,.006,0),at(t-.42,.037,.012),at(t,.05,.017),at(t+.42,.037,.012),color);
      tri(at(t,.016,.005),at(t+tau/6,.016,.005),at(t,0,.015),'#ff9716');
    }
  }
  return mesh();
}

export function createFarewell(pip) {
  const root = new THREE.Group(), bug = butterfly(), bed = meadow();
  root.name = 'Rest in the grove';
  root.visible = false;
  root.add(bed, bug.root);
  const paw = new THREE.Vector3(), approach = new THREE.Vector3();
  // Wings are in metres. Only the flight path uses Pip's local model units.
  function place(t) {
    root.visible = t >= 0;
    if (!root.visible) return;
    root.position.copy(pip.root.position);
    root.quaternion.copy(pip.root.quaternion);
    const scale = pip.root.scale.x;
    const land = ss(t, 3.8, 5.42), glide = ss(t, .36, 4.95);
    const settle = ss(t, 5.18, 5.95);
    if (pip.palm) {
      pip.palm(0,paw);
      root.worldToLocal(paw);
    } else paw.set(.55,.86,.54).multiplyScalar(scale);
    paw.y += .089;
    approach.set(
      lerp(-1.12,.74,glide) + .115*Math.sin(t*3.3),
      lerp(2.14,1.48,glide) - .095*Math.sin(t*2.42),
      .86 + .15*Math.sin(t*2.7)
    ).multiplyScalar(scale);
    bug.root.position.lerpVectors(approach,paw,land);
    bug.root.rotation.set(.17*(1-land), lerp(1.06,-.96,glide) + .26*Math.sin(t*2)*(1-land),
      .33*Math.cos(t*3)*(1-land),'YXZ');
    const beat = lerp(.54 + .68*Math.sin(t*29),.93 + .22*Math.cos((t-5.42)*3.78),settle);
    bug.left.rotation.z = -beat;
    bug.right.rotation.z = beat;
  }
  return { root, place };
}
