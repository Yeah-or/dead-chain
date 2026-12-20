// A sheltered passage through the wood. Every pot has a permanent place,
// including plants earned or bought from the game-over screen.
import * as THREE from 'three';
import { Build, pipe } from './kit.js';
import { SWIRL_PATH } from './logos.js';
import { houseSign, houseFinishes, previewSwitch, pane, pot, fittings, breeze } from './conservatory-interior.js';
import { area } from '../places.js';
import { R } from '../sphere.js';
import { indexScenery } from '../index-scenery.js';
import { GREENHOUSE, PLANTS, collection } from '../garden.js';
export { GREENHOUSE };

const PI = Math.PI, TAU = 2 * PI;
const brass = '#eab675', frame = '#21635d', rim = '#97f8c8', amber = '#ffe2a4';

// Smooth normals across each blade without welding the creases of
// neighbouring leaves together. The purchase ranges use triangle order.
function surface(b, columns, rows, point, pointed = false) {
  const pos = [], color = [], indices = [], veins = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const p = (columns + 1) * j + i, q = p + columns + 1;
      point(i * 2 / columns - 1, j / rows, pos, color);
      if (pointed) veins.push(Math.round(i * 254 / columns) + 1, Math.round(j * 255 / rows));
      if (i === columns || j === rows) continue;
      if (j || !pointed) indices.push(p, p+1, q);
      if (j < rows-1 || !pointed) indices.push(q, p+1, q+1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  if (pointed) g.setAttribute('aVein', new THREE.Uint8BufferAttribute(veins, 2, true));
  g.setIndex(indices);
  g.computeVertexNormals();
  (b.parts.leaf ||= []).push(g.toNonIndexed());
}

function blade(b, x, y, z, angle, length, width, rise, curl, root, tip, tilt = 0) {
  const c = new THREE.Color(), a = new THREE.Color(root), d = new THREE.Color(tip);
  const sin = Math.sin(angle), cos = Math.cos(angle), large = width >= .115 && length > .3;
  surface(b, large ? 4 : 2, large ? 8 : 5, (side,t,pos,color) => {
    const taper = Math.sin(PI * t) ** .8;
    const w = width * taper, across = w * side, along = length * t;
    pos.push(x + cos * along - sin * across, y + rise * t + curl * taper +
      w * (.28 * (1 - Math.abs(side)) + side * tilt), z + sin * along + cos * across);
    c.lerpColors(a,d,t).multiplyScalar(side ? .82 + .13 * side * side : 1.07).toArray(color,color.length);
  }, true);
}

// In the second and final blooms the same pair of swirls grows out of a
// corolla. Use the game's actual mark in relief, facing the central aisle.
function crestShape() {
  const coords = SWIRL_PATH.match(/-?\d*\.?\d+/g).map((n, i) => Number(n) * (i % 2 ? -.01 : .01));
  const path = new THREE.Shape();
  path.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 6) path.bezierCurveTo(...coords.slice(i, i + 6));
  return path;
}
const swirl = crestShape();

// Each tier adds a distinct structure. All stems, jewels and pollen belong
// to the same indexed range as their flower, including the illuminated parts.
function specimen(b, p, x, y, z) {
  const { id, color, light } = p, face = -Math.sign(x);
  const gold = '#ffbf55', pearl = '#fff6c1', jade = '#0d8469', violet = '#46228a';
  const part = (geo, shade, [u,v,w], shine = 0) => {
    b.at('leaf', geo, shade, { x:x+u, y:y+v, z:z+w });
    if (shine) b.parts.leaf.at(-1).userData.shine = shine;
  };
  const stem = (points, r = .024, shade = jade, segments = 8, shine = 0) =>
    part(pipe(points, r, segments, 5), shade, [0,0,0], shine);
  const jewel = (point, r, shade, stretch = 1, shine = .55) =>
    part(new THREE.OctahedronGeometry(r).scale(1, stretch, 1), shade, point, shine);
  const bladeAt = ([u,v,w], angle, length, width, rise, curl, root, tip, tilt) =>
    blade(b, x+u, y+v, z+w, angle, length, width, rise, curl, root, tip, tilt);
  const crown = (n, h, length, width, rise, curl, base, tip, offset = 0) => {
    for (let i = 0; i < n; i++) {
      bladeAt([0,h,0], i * TAU/n + offset, length, width, rise + .027*Math.sin(i*4),
        curl, base, tip, .32*Math.sin(i*2));
    }
  };
  const emblem = (h, r, pitch, edge) => {
    const align = (g, offset) => g.translate(0,0,offset).rotateX(-pitch).rotateY(face*PI/2);
    const center = [0,h,0];
    part(align(new THREE.CylinderGeometry(r,r,.062,32).rotateX(PI/2),0), '#10194e', center);
    part(align(new THREE.TorusGeometry(r, .016, 5, 32), .02), edge, center, .48);
    for (const turn of [0, PI]) {
      const g = new THREE.ExtrudeGeometry(swirl, { depth:.018, bevelEnabled:false, curveSegments:3 });
      g.scale(r*.79,r*.79,1).rotateZ(turn);
      part(align(g, .03), turn ? '#6efffc' : '#4bafff', center, .83);
    }
  };
  const stalk = t => [.064*Math.sin(t*TAU), t, .043*Math.sin(t*PI)];
  const foliage = (h, count, shade) => {
    stem(Array.from({length:7}, (_,i) => stalk(i*h/6)), .036, '#289264', 11);
    for (let i=0; i<count; i++) bladeAt(stalk(h*(.22 + .52*i/count)), i*2.4, .44 - i*.013,
      .123,.15,.12, '#084933', shade, .45);
  };

  if (id === 'piplet') {
    crown(5, .015, .463, .108, .082, .038, '#0f6549', '#92df80', PI/5);
    const lime = new THREE.Color(color);
    const egg = new THREE.SphereGeometry(1, 20, 14), P = egg.attributes.position;
    for (let i=0; i<P.count; i++) {
      const scale = .351 * (1 - .105*P.getY(i));
      P.setXYZ(i, scale*P.getX(i), .45*P.getY(i), scale*P.getZ(i));
    }
    egg.computeVertexNormals();
    part(egg, (px,py,pz,c) => c.set('#61b93d').lerp(lime, THREE.MathUtils.smoothstep(py,y+.08,y+.82)), [0,.47,0]);
    stem([[0,.875,0],[0,.96,0],[0,1.03,0]], .05, '#49aa4f', 4);
    for (const side of [-1,1]) {
      bladeAt([0,1.02,0], side*PI/2, .49,.205,.34,.085, '#18663c', '#97ed56', side*.72);
      const oval = (point,sx,sy,sz,shade) =>
        part(new THREE.SphereGeometry(1,10,6).scale(sx,sy,sz),shade,point);
      oval([face*.301,.51,.143*side], .052,.073,.058, '#07101e');
      oval([face*.346,.534,.143*side-.014], .014,.016,.014, '#fff');
      oval([face*.285,.439,.204*side], .023,.026,.045, '#ff9da6');
    }
    const smile = [[0,.424,-.054],[.006,.397,-.029],[.008,.391,0],[.006,.397,.029],[0,.424,.054]];
    stem(smile.map(([u,v,w]) => [face*(.35+u),v,w]),.0085,'#172931',9);
    return;
  }

  if (id === 'sun') {
    // Two intertwining stems support a star of blue ray petals.
    crown(7,.035,.43,.108,.15,.09, '#025451', '#49dbba');
    for (const side of [-1,1]) {
      const path = Array.from({length:13}, (_,i) => {
        const t = i/12, a = TAU*t, r = side*.134*Math.sin(PI*t);
        return [r*Math.sin(a), .99*t, r*Math.cos(a)];
      });
      stem(path,.029,side > 0 ? '#197abc' : '#21bdaa',19);
      bladeAt(path[4],side*PI/2,.42,.113,.26,.07,'#086591',light,side*.56);
      bladeAt(path[7],side*1.12,.32,.081,.19,.065,'#06496d',color,side*.4);
    }
    const h = 1.1, pitch = .245;
    const base = new THREE.Color('#181980'), tip = new THREE.Color(), tint = new THREE.Color();
    for (let i=0; i<16; i++) {
      const angle = TAU*i/16, reach = i%2 ? .425 : .54;
      tip.set(i%2 ? color : light);
      surface(b, 4, 6, (side,t,pos,shade) => {
        const taper = Math.sin(t*PI), a = angle + .23*side*taper + .16*t;
        const r = .12 + t*(reach-.12);
        const w = r*Math.cos(a), v = r*Math.sin(a);
        const u = -.071 + (.08 - .029*side*side)*taper;
        pos.push(x + face*(u*Math.cos(pitch) - v*Math.sin(pitch)),
          y + h + v*Math.cos(pitch) + u*Math.sin(pitch), z+w);
        tint.lerpColors(base,tip,t).multiplyScalar(1.14-.31*side*side).toArray(shade,shade.length);
      }, true);
    }
    emblem(h,.231,pitch,light);
    return;
  }

  if (id === 'bells') {
    // Each oracle bell holds a hanging gemstone. A band of tiny pearls
    // follows the flared rim.
    crown(7,.025,.46,.111,.19,.14,'#08444d','#64eea6');
    foliage(1.24,4,color);
    const base = new THREE.Color('#07547c'), middle = new THREE.Color(color);
    const rim = new THREE.Color(light), tint = new THREE.Color();
    for (let i=0; i<5; i++) {
      const a = TAU*i/5 + .24, u = .47*Math.cos(a), w = .47*Math.sin(a);
      const h = 1.02+i*.113;
      stem([stalk(.69+i*.106),[u*.66,h+.12,w*.66],[u,h+.085,w],[u,h, w]], .018, '#42cead', 10);
      surface(b, 20, 7, (side,t,pos,shade) => {
        const a = PI*side, scallop = Math.cos(5*a);
        const r = .016 + .107*Math.sin(t*2.25)**.66 + t**5*(.096+.022*scallop);
        pos.push(x+u+r*Math.cos(a), y+h+.017-.307*t-.026*scallop*t**4, z+w+r*Math.sin(a));
        tint.lerpColors(base,middle,Math.min(1,t*1.45)).lerp(rim,t**3)
          .multiplyScalar(1.06+.27*scallop).toArray(shade,shade.length);
      });
      part(new THREE.TorusGeometry(.085,.013,4,12).rotateX(PI/2), gold,[u,h-.03,w]);
      stem([[u,h-.03,w],[u,h-.35,w]],.009,gold,1);
      jewel([u,h-.36,w], .061, i%2 ? light : pearl,1.65,.92);
      for (let k=0;k<5;k++) {
        const r = .222, phi = TAU*k/5;
        jewel([u+r*Math.cos(phi),h-.313,w+r*Math.sin(phi)],.018,pearl);
      }
    }
    return;
  }

  if (id === 'rose') {
    // A tiny gilded skyline grows from a real-world asset rose.
    crown(8,.032,.44,.11,.16,.11,'#164337','#aabd50');
    foliage(.98,5,'#c9a357');
    const base = new THREE.Color('#670e44'), tip = new THREE.Color(color);
    const gilt = new THREE.Color(light), tint = new THREE.Color();
    for (let layer=0; layer<4; layer++) {
      const n = 9-layer;
      for (let i=0;i<n;i++) {
        const angle = i*TAU/n + layer*1.35;
        surface(b, 7, 7, (u,t,pos,shade) => {
          const a = angle + u*PI/n*(.7 + .95*t) + t*.34;
          const r = .075 + (.46*Math.sin(t*1.57) + .067*t**6 + .035*u)*(1-layer*.193);
          const lip = .035*Math.sin(4*u + i) - .086*u*u;
          const h = .85 + layer*.036 + (.356 + .045*layer)*t - .099*t**5 + t*t*lip;
          pos.push(x + Math.cos(a)*r, y + h, z + Math.sin(a)*r);
          tint.lerpColors(base,tip,t).multiplyScalar(1.55-.1*layer+.17*u).lerp(gilt, .42*t**20)
            .toArray(shade,shade.length);
        });
      }
    }
    const towers = [[-.019,.43,0], [.079,.289,.105], [.093,.25,-.092], [-.06,.31,-.112], [-.113,.24,.11]];
    for (const [u,h,w] of towers) {
      const top = 1.165+h;
      part(new THREE.BoxGeometry(.089,h,.089), '#b27538',[u,top-.5*h,w]);
      part(new THREE.BoxGeometry(.102,.026,.102),gold,[u,top,w],.66);
      for (let i=1; i<h/.053; i++) {
        part(new THREE.BoxGeometry(.093,.019,.093),i%2?gold:pearl,[u,top-i*.053,w],.42);
      }
    }
    jewel([-.019,1.664,0],.045,light,1.85,.95);
    return;
  }

  if (id === 'fern') {
    // Six validators connected to a seventh crystal. A small change of
    // phase separates the supporting fronds from the golden links.
    crown(9,.018,.47,.11,.16,.11,'#0b3f58','#74aaa8');
    const center = [0,1.51,0], nodes = [];
    for (let f=0; f<7; f++) {
      const a = f*TAU/6+.33, h = f===6 ? center[1] : 1.012+.173*Math.sin(a*2);
      const r = f===6 ? 0 : .476;
      const at = t => [r*t*Math.cos(a), h*Math.sin(t*PI/2), r*t*Math.sin(a)];
      const node = at(1);
      stem([at(0),at(.33),at(.66),node],.019, violet,10);
      for (let i=1; i<=7; i++) {
        const t = i/9;
        for (const side of [-1,1]) {
          bladeAt(at(t),a+side*1.315,.253-.127*t,.059-.024*t,.07+.07*t,
            .025,i<4 ? violet : color,i<4 ? color : light,side*.71);
        }
      }
      const size = f===6 ? .122 : .078;
      // A crown of small, fluted leaves holds each validator in place.
      for (let k=0; k<6; k++) {
        const width = f===6 ? .185 : .126, angle = a + k*TAU/6;
        bladeAt([node[0], node[1]-1.32*size, node[2]], angle,
          width, .055, size*.83, -.019, '#5e32ba', light, .38);
        if (k%2===0) jewel([node[0]+width*Math.cos(angle),node[1]-.49*size,
          node[2]+width*Math.sin(angle)],.017,pearl);
      }
      jewel(node,size,light,1.72);
      part(new THREE.TorusGeometry(size,.012,4,12).rotateX(PI/2), gold,node,.67);
      if (f!==6) nodes.push(node);
    }
    nodes.forEach((node,i) => {
      stem([node,nodes[(i+1)%6]],.0075,gold,1,.4);
      stem([node,center],.0085,'#8ee9ff',1,.54);
      jewel(node.map((a,k) => (a+center[k])*.5),.024,pearl);
    });
    return;
  }

  // Genesis Lotus. The floating seed sits in a double crown of anthers,
  // surrounded by blue, violet and ivory petals dotted with pearls.
  crown(11,.02,.48,.116,.17,.092,'#08366d','#29dacc');
  foliage(.773,5, '#48d6bf');
  crown(8,.547,.63,.16,.036,.135,'#054183','#6bdde7',.36);
  for (let layer=0; layer<4; layer++) {
    const n = 15 - layer*2, l = layer/3, offset = layer*.93;
    const reach = .736 - l*.382, h = .157 + .296*l;
    const base = ['#251060','#2c1b8d','#243bd2','#5384fb'][layer];
    const tip = [color,'#47dcfe','#bddeff',light][layer];
    for (let i=0;i<n;i++) {
      const a = i*TAU/n + offset;
      bladeAt([0,.694+.052*layer,0],a,reach,.151-.044*l,h+.038*Math.sin(i*3.9),
        .118-.212*l,base,tip,.42*Math.sin(i*2.41));
      jewel([reach*Math.cos(a),.694+.052*layer+h+.038*Math.sin(i*3.9),reach*Math.sin(a)],.021,pearl,1,.82);
    }
  }
  for (let i=0;i<18;i++) {
    const a = TAU*i/18, h = 1.197+.05*Math.sin(a*3);
    const point = [.27*Math.cos(a),h,.27*Math.sin(a)];
    stem([[0,.81,0],[point[0]*.82,h-.178,point[2]*.82],point], .009,gold,4,.43);
    jewel(point,.037,pearl,1.72,.93);
  }
  emblem(1.438,.207,.32,gold);
  for (let i=0; i<13; i++) {
    const a = TAU*i/13;
    jewel([.053*Math.sin(a*2),1.431+.291*Math.sin(a),.306*Math.cos(a)],
      .022+i%3*.003, i%3 ? light : '#59e1ff', 1.7,.89);
  }
}

export function greenhouse(scene, live, api, book = collection) {
  const b = new Build(GREENHOUSE, api, { turn: .45, sheet: [1180, 412] });
  const beam = (x, y, z, w, h, d, color = frame, rz = 0, mat = 'iron') =>
    b.box(x, z, w, d, h, { y, mat, color, soft: 0, solid: false, rz });
  const orb = (x, y, z, r, color = amber) => b.at('glow', new THREE.SphereGeometry(r, r < .08 ? 6 : 12, r < .08 ? 4 : 8), color, { x, y, z }, 1.44);
  b.pave(0, 0, 7.8, 8.2, { mat: 'floor', color: ['#334748', '#325353', '#315358'], tile: .9, miss: 0, ragged: 0, gap: .014 });
  b.pave(0, 0, 2.6, 13, { mat: 'floor', color: ['#959c88', '#bbac91', '#a99a7b'], tile: .63, miss: 0, ragged: 0, lift: .067 });
  // The aisle remains a usable escape route with two open ends.
  b.site.wards.push(area(0, 0, 7.4, 8));
  const pitch = Math.atan2(1.65, 3.8), slope = Math.hypot(3.8, 1.65);
  for (const k of [-1, 1]) {
    // Gables, side walls and the roof ridge run along z.
    b.site.solid(k * 3.8, 0, .14, 8.12, 3.58);
    b.site.solid(k * 1.9, 0, 8.1, 3.8, 4.39, { y0: 3.48, ry: k * PI / 2, slope: -1.65 / 3.8 });
    beam(k * 3.8, 0, 0, .23, .58, 8.1);
    beam(k * 3.8, .565, 0, .26, .06, 8.1, brass);
    beam(k * 3.8, 1.95, 0, .11, .06, 8.1);
    beam(k * 3.8, 3.4, 0, .21, .18, 8.35);
    beam(k * 1.9, 4.29, 0, .11, .11, 8.28, brass);
    for (const z of [-3, -1, 1, 3]) {
      for (const y of [1.27, 2.7]) pane(b, k*3.8, y, z, 2, 1.43, k*PI/2);
      for (const side of [-1,1])
        pane(b, k*(1.9+.95*side), 4.32-.4125*side, z, 2, slope*.5, k*PI/2, -PI/2 + pitch);
    }
    for (let j = -2; j <= 2; j++) {
      beam(k * 3.8, 0, j * 2, .15, 3.55, .15);
      beam(k * 1.9, 4.24, j * 2, slope + .36, .15, .14, frame, -k * pitch);
      beam(k * 3.8, 3.27, j * 2, .23, .12, .19, brass);
    }
    for (const end of [-4, 4]) {
      beam(k * 1.4, 0, end, .19, 4.53, .17, brass);
      beam(k * 2.6, 0, end, 2.4, .58, .17);
      beam(k * 2.6, 2.02, end, 2.4, .065, .12);
      for (const x of [2,3.2]) for (const y of [1.305,2.755])
        pane(b, k*x, y, end, 1.2, 1.45, 0);
      b.site.solid(k * 2.6, end, 2.55, .14, 3.5);
      beam(k * 1.11, 3, end, .92, .10, .13, brass, k * PI / 4);
      orb(k * 1.4, 2.6, end, .103, rim);
    }
    beam(k * 1.28, .082, 0, .05, .023, 8, rim, 0, 'glow');
    // Slatted benches hold the six collectible plants.
    b.box(k * 2.56, 0, 1.48, 6.93, .72, { color: '#5f3a25', mat: 'wood', soft: 0 });
    for (const z of [-3.35,-1.12,1.12,3.35]) beam(k * 2.56, .09, z, 1.55, .63, .065, brass);
    beam(k * 2.56, .72, 0, 1.62, .068, 7, '#ce905a', 0, 'wood');
    // Trailing ivy runs under the gutter. It stays green before any purchase.
    for (let i = 0; i < 42; i++) {
      const t = i * .19;
      blade(b, k * 3.68, 3.42, t - 3.9, (k > 0 ? PI : 0) + Math.sin(i), .24, .13,
        -.22 - .6 * Math.sin(t * 1.4) ** 6, .065, '#0b673f', i % 4 ? '#56b864' : '#abe87d', .42);
      if (!(i % 6)) orb(k * 3.46, 3.11, t - 3.9, .07, amber);
    }
  }
  beam(0, 5.06, 0, .22, .21, 8.45, brass);
  houseSign(b);
  fittings(b, beam, orb, blade);
  for (const z of [-4, 4]) {
    beam(0, 3.35, z, 7.65, .15, .21);
    beam(0, 3.18, z, 3.99, .89, .22, frame);
    b.site.solid(0, z, 2.88, .17, 4.04, { y0: 3.15 });
    b.hang('house', 0, 3.63, z * 1.032, 3.87, .8, { ry: z < 0 ? PI : 0, lit: 1.36 });
    for (const k of [-1, 1]) blade(b, 0, 5.28, z, k > 0 ? 0 : PI, .6, .21, .43, .12, '#418f54', rim, .8);
    orb(0, 5.29, z, .096, rim);
  }
  for (const z of [-2.2, 0, 2.2]) {
    beam(0, 4, z, .035, 1.14, .035, brass);
    b.at('iron', new THREE.CylinderGeometry(.086, .35, .19, 12), brass, { x: 0, y: 4.05, z });
    orb(0, 3.9, z, .163);
    if (z) b.lamp(0, 3.68, z, '#ffecd2', 7.5);
  }

  // One merged leaf mesh. Rebuild only its index on purchase, keeping
  // permanent ivy and the visible plants in a single draw call.
  const leaves = b.parts.leaf;
  const start = () => leaves.reduce((n, g) => n + g.attributes.position.count, 0);
  const spans = [start()];
  PLANTS.forEach((p, i) => {
    const x = i % 2 ? 2.56 : -2.56, z = (Math.floor(i / 2) - 1) * 2.24;
    pot(b, p, i, x, z);
    specimen(b, p, x, 1.39, z);
    spans.push(start());
  });
  // A zero first coordinate means there is no leaf pattern. Reuse the
  // second byte for the glow on crystals, gold filaments and both crests.
  for (const leaf of leaves) {
    if (leaf.hasAttribute('aVein')) continue;
    const data = new Uint8Array(leaf.attributes.position.count * 2);
    if (leaf.userData.shine) {
      const amount = Math.round(leaf.userData.shine * 255);
      for (let i=1; i<data.length; i+=2) data[i] = amount;
    }
    leaf.setAttribute('aVein', new THREE.BufferAttribute(data, 2, true));
  }
  const leafIndex = Object.keys(b.parts).indexOf('leaf');
  const finishes = houseFinishes(b);
  const built = b.finish(scene, { ...live, ...finishes });
  const mesh = built.group.children[leafIndex];
  breeze(mesh, built.site, spans[0], R);
  const viewing = previewSwitch(built.group);
  built.reach = built.near = Math.cos((62 + GREENHOUSE.radius) / R);
  for (const m of built.group.children) {
    if (m.material === finishes.glass) m.castShadow = m.receiveShadow = false;
    if (m.material === finishes.glow) indexScenery(m.geometry);
  }
  mesh.castShadow = false;
  // Weld after all attributes, including colour, flex and vein seams, are
  // final. The ordered index is immutable, the visible prefix is reused.
  indexScenery(mesh.geometry);
  const index = mesh.geometry.index;
  const source = index.array.slice();
  let prior = -1;
  function updateBeds() {
    const mask = PLANTS.reduce((bits, p, i) => bits | (book.has(p.id) ? 1 << i : 0), 0);
    if (mask === prior) return;
    prior = mask;
    let n = 0;
    for (let i = 0; i < spans.length; i++) {
      if (i && !(mask & (1 << (i - 1)))) continue;
      const first = spans[i - 1] || 0;
      index.array.set(source.subarray(first, spans[i]), n);
      n += spans[i] - first;
    }
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n);
  }
  book.subscribe(updateBeds);
  // Close-ups affect only the camera cutaway. Purchases are the sole
  // authority on visible specimens, even if the player follows an old link.
  built.site.previewPlants = on => { viewing.value = !!on; };
  return built;
}
