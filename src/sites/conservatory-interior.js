// Brass fittings and glass for the nursery. All of these parts are merged
// into the existing material batches, including the tools and hanging vines.
import * as THREE from 'three';
import { pipe, signal, GOTHIC, SLIM } from './kit.js';
import { CUTOUT, uniforms } from '../materials.js';
import { surfaceMap } from './finishes.js';

const PI = Math.PI, TAU = PI * 2;
const gold = '#efbb70', teak = '#994f32', green = '#176158', teal = '#0c3839', ivory = '#ffe5a4';

// The indoor finishes stay dry. Use the shared packed timber, steel and
// stone maps, with a hint of warm bounce light under the rafters.
function finish(kind, roughness, metalness, bounce) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness, metalness, alphaToCoverage: true,
    side: kind ? THREE.FrontSide : THREE.DoubleSide,
    roughnessMap: surfaceMap(kind),
  });
  mat.onBeforeCompile = s => {
    s.uniforms.uCut = uniforms.uCut;
    s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (kind === 'paving' ? '' : CUTOUT))
      .replace('#include <roughnessmap_fragment>', kind ? `
        vec4 grain = texture2D(roughnessMap, vRoughnessMapUv);
        diffuseColor.rgb *= 1. + 1.05 * (grain.a - .5);
        float roughnessFactor = clamp(roughness - .45 * (grain.a - .5), .25, .98);` : '#include <roughnessmap_fragment>')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .91, .8) * ${bounce.toFixed(2)};`)
      // Keep the lamp reflections warm without bleaching the enamel or
      // the lighter petals. Preserve hue by scaling all channels together.
      .replace('#include <opaque_fragment>', `
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight *= ${kind ? '.86' : '.82'} / (1. + ${kind ? '.28' : '.59'} * peak);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'nursery-' + kind;
  return mat;
}

// A few large drops and fine condensation around the edges of each pane.
// Baked once. The Fresnel term is evaluated at the pane vertices.
function glazing(b) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9addde18'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 11; i++) {
    ctx.strokeStyle = i ? '#e2ffff09' : '#f5fffba0';
    ctx.lineWidth = i ? 2 : 4;
    ctx.strokeRect(i*2, i*2, 256 - i*4, 256 - i*4);
  }
  for (let i = 0; i < 230; i++) {
    const x = b.r(252, 4), y = b.r(250, 4);
    if (x > 27 && x < 229 && y < 206 && i%4) continue;
    const r = b.r(1.85, .36);
    ctx.fillStyle = '#1e777c62'; ctx.beginPath(); ctx.ellipse(x, y, r, 1.4*r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#edfffba1'; ctx.beginPath(); ctx.arc(x - .22*r, y - .52*r, .5*r, 0, TAU); ctx.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map, vertexColors: true, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true,
  });
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec2 vGlint;\n' + s.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 eye = normalize(-mvPosition.xyz);
      vec3 paneNormal = normalize(normalMatrix * normal);
      float edge = 1. - abs(dot(eye, paneNormal));
      float sky = max(0., dot(reflect(-eye, paneNormal), normalize(vec3(.45, .75, .5))));
      vGlint = vec2(edge * edge, pow(sky, 16.));`);
    s.fragmentShader = 'varying vec2 vGlint;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb += vec3(.18,.36,.4) * vGlint.x + vec3(.8,.74,.55) * vGlint.y;
      diffuseColor.a = min(.8, diffuseColor.a + .26*vGlint.x + .13*vGlint.y);`);
  };
  return mat;
}

// Give the living plants a gentle, continuous movement. The whole stem
// bends as one, including the face and eyes of the Pip Seedling. Roots stay fixed.
// Static ivy and the rooftop crest occupy the first part of the leaf batch.
export function breeze(mesh, site, start, radius) {
  const geometry = mesh.geometry, position = geometry.attributes.position;
  const flex = new Uint8Array(position.count);
  const point = new THREE.Vector3();
  for (let i = start; i < position.count; i++) {
    const y = point.fromBufferAttribute(position, i).length() - radius - 1.39;
    flex[i] = Math.round(255 * THREE.MathUtils.smoothstep(y, .04, 1.64));
  }
  geometry.setAttribute('aFlex', new THREE.BufferAttribute(flex,1,true));
  const mat = mesh.material, apply = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    apply(shader, renderer);
    shader.uniforms.uBreeze = { value: site.forward };
    shader.uniforms.uTime = uniforms.uTime;
    shader.fragmentShader = 'varying vec2 vVein;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        if (vVein.x < .001) outgoingLight += diffuseColor.rgb * vVein.y;
        #include <opaque_fragment>`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        // Narrow branching ribs fade below a pixel instead of shimmering.
        vec2 blade = vec2((vVein.x * 255. - 128.) / 127., vVein.y);
        float s = abs(blade.x), t = blade.y;
        float branch = t * 7. - s * (1.02 + .34 * s);
        float aa = max(fwidth(branch), .001);
        float spine = max(fwidth(blade.x), .001);
        if (vVein.x > .001) {
          float central = 1. - smoothstep(.012, .036 + spine, s);
          float fork = 1. - smoothstep(.012, .036 + aa, abs(fract(branch) - .5));
          float fade = smoothstep(0., .14, t) * (1. - smoothstep(.79, 1., t));
          float vein = central * (1. - smoothstep(.04,.16,spine))
                     + fork * .4 * (1. - smoothstep(.05,.23,aa)) * (1. - s);
          diffuseColor.rgb *= .92 + .34 * vein * fade + .06 * cos(branch * 6.283);
        }`);
    shader.vertexShader = 'attribute vec2 aVein; varying vec2 vVein; attribute float aFlex; uniform vec3 uBreeze; uniform float uTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = 1.35*uTime + dot(position, uBreeze)*.83;
        vVein = aVein;
        if (aVein.x < .001) vVein.y *= .93 + .21*sin(phase + 4.2*aFlex);
        transformed += uBreeze * (.023 * aFlex * sin(phase));`);
  };
}

export function houseFinishes(b) {
  return {
    floor: finish('paving', .52, .08, .12),
    iron: finish('steel', .33, .44, .15),
    wood: finish('timber', .58, .06, .13),
    leaf: finish(null, .51, 0, .22),
    glass: glazing(b), glow: signal(null),
  };
}

// Pip's usual cutaway would hide the subject of a close-up. Only this
// building's own materials share the flag. The normal run is unaffected.
export function previewSwitch(group) {
  const viewing = { value: false };
  for (const { material: mat } of group.children) {
    if (mat.transparent) continue;
    const apply = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '-specimen';
    mat.onBeforeCompile = (s, renderer) => {
      apply.call(mat, s, renderer);
      s.uniforms.uSpecimen = viewing;
      s.fragmentShader = 'uniform bool uSpecimen;\n' +
        s.fragmentShader.replace(CUTOUT, 'if (!uSpecimen) {\n' + CUTOUT + '\n}');
    };
  }
  return viewing;
}

export function pane(b, x, y, z, w, h, ry, rx = 0) {
  const tile = new THREE.PlaneGeometry(w, h, 3, 3).toNonIndexed(), uv = tile.attributes.uv;
  b.at('glass', tile, '#dcfff6', { x, y, z, rx, ry });
  tile.setAttribute('uv', uv);
}

function enamel(ctx, w, h) {
  ctx.fillStyle = '#072729'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#fbce86'; ctx.lineWidth = 2; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.strokeStyle = '#8e8257'; ctx.lineWidth = 1; ctx.strokeRect(7, 7, w - 14, h - 14);
  for (const x of [9, w - 9]) for (const y of [9, h - 9]) {
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
  }
  ctx.textAlign = 'center';
}

export function houseSign(b) {
  b.art('house', 472, 96, (ctx, w, h) => {
    enamel(ctx, w, h);
    ctx.fillStyle = '#fff1c0'; ctx.font = '700 51px ' + GOTHIC;
    ctx.fillText('Pip’s Greenhouse', w / 2, 53, w - 104);
    ctx.font = '600 19px ' + SLIM; ctx.fillStyle = '#a6f7ce';
    ctx.fillText('S P R O U T    G R O V E', w / 2, 79);
    for (const x of [36, w - 36]) {
      ctx.strokeStyle = gold; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x, 40); ctx.stroke();
      for (const k of [-1, 1]) {
        ctx.fillStyle = k === 1 ? '#a5efaf' : '#57c995';
        ctx.beginPath(); ctx.ellipse(x + k*9, 36, 12, 5, -k*.68, 0, TAU); ctx.fill();
      }
    }
    for (const x of [55, w - 144]) ctx.fillRect(x, 72, 89, 1);
  });
}

// Each brass marker has an individual enamel colour and a catalogue number.
export function pot(b, p, i, x, z) {
  const k = Math.sign(x);
  const disc = (y, r, top, h, color, mat = 'iron') =>
    b.drum(x, z, r, h, { y, top, mat, sides: 24, color, solid: false });
  disc(.83, .5, .52, .048, '#512638', 'wood');
  disc(.878, .526, .54, .034, gold);
  disc(.912, .38, .52, .38, '#b9573d', 'wood');
  disc(.934, .4, .412, .035, gold);
  disc(1.246, .53, .546, .034, '#ffb87d', 'wood');
  disc(1.28, .563, .57, .074, teal);
  disc(1.354, .575, .575, .03, gold);
  disc(1.384, .51, .51, .009, '#361f1a', 'wood');
  for (let j = 0; j < 18; j++) {
    const a = (j+.5)*TAU/18, s = Math.sin(a), c = Math.cos(a);
    // Vertical fluting and jewel studs cast real highlights.
    const flute = new THREE.SphereGeometry(1, 5, 4).scale(.044, .155, .021)
      .rotateX(.35).rotateY(a);
    b.at('wood', flute, j%2 ? '#eb8453' : '#d66d49', { x: x + s*.45, y: 1.11, z: z + c*.45 });
    b.at('glow', new THREE.OctahedronGeometry(.026), p.color, { x: x + s*.567, y: 1.317, z: z + c*.567 }, 1.5);
  }
  b.art(p.id, 193, 52, (ctx, w, h) => {
    enamel(ctx, w, h);
    ctx.fillStyle = p.light;
    ctx.font = '700 26px ' + SLIM;
    ctx.fillText(p.name, 115, 35, 121);
    ctx.strokeStyle = p.color; ctx.beginPath(); ctx.arc(31, 26, 14, 0, TAU); ctx.stroke();
    ctx.fillStyle = ivory; ctx.font = '700 17px ' + SLIM;
    ctx.fillText('0' + (i+1), 31, 32);
  });
  b.hang(p.id, k * 1.691, .68, z, 1.16, .31,
    { ry: -k * PI/2, rx: -.3, back: { color: gold }, depth: .052 });
  for (let j = 0; j < 16; j++) {
    const a = j * 2.4, r = .18 + .017 * j;
    b.at('wood', new THREE.IcosahedronGeometry(.047), ['#89634c','#674333','#da9662'][j%3],
      { x: x + r*Math.cos(a), y: 1.396, z: z + r*Math.sin(a), s: [1,.56,1.32] });
  }
}

// A potting bench for each side. The aisle and both doorways stay clear.
function tools(b, k) {
  const x = k * 2.5, z = -1.12*k;
  const tube = (pts, r, color) =>
    b.at('iron', pipe(pts, r, 10, 6), color, { x, y: .83, z });
  const tin = (y, h, r, top, color) =>
    b.drum(x, z, r, h, { y, top, sides: 16, mat: 'iron', color, solid: false });
  // An enamel watering can with a perforated rose.
  tin(.83, .36, .228, .204, k === 1 ? '#66caad' : '#68adc7');
  tin(.83, .029, .23, .23, gold);
  tin(1.18, .04, .214, .217, gold);
  tin(1.22, .005, .18, .18, teal);
  tube([[0,.34,-.17],[0,.58,-.12],[0,.62,.09],[0,.34,.17]], .024, gold);
  tube([[k*.16,.31,0],[k*.38,.3,0],[k*.36,.11,0],[k*.19,.1,0]], .027, gold);
  tube([[-k*.14,.08,0],[-k*.3,.18,0],[-k*.47,.44,0]], .052, green);
  b.at('iron', new THREE.CylinderGeometry(.117,.05,.091,12), gold, { x:x - k*.489, y:1.3, z, rz:k*.56 });
  for (let i = 0; i < 6; i++) {
    const a = TAU*i/6;
    b.at('iron', new THREE.OctahedronGeometry(.013), teal, { x:x - k*.514+.053*Math.cos(a), y:1.34+.033*k*Math.cos(a), z:z+.062*Math.sin(a) });
  }
  // A wooden seed tray, seed packets and a handled trowel.
  b.box(x, -z, .9,.57,.095,{ y:.83, color:teak, mat:'wood', soft:0, solid:false });
  for (let j = -1; j <= 1; j++) {
    b.box(x+k*.15, -z+.16*j, .105,.144,.24, { y:.925, mat:'wood', color:['#f1c785','#c67761','#a1c27c'][j+1], solid:false, soft:0 });
    b.box(x+k*.15, -z+.16*j, .114,.15,.044, { y:1.09, mat:'iron', color:gold, solid:false, soft:0 });
  }
  b.at('wood', new THREE.CylinderGeometry(.04,.046,.32,8), '#b37840', { x:x - k*.215, y:1.04,z:-z-.108,rx:PI/2 });
  b.at('iron', new THREE.SphereGeometry(1,8,5), '#9dbeb9', { x:x - k*.215, y:1.025,z:-z+.113,s:[.094,.026,.16] });
}

export function fittings(b, beam, orb, blade) {
  const arch = (points, r = .024, color = gold, segments = 10) =>
    b.put('iron',pipe(points, r, segments, 5),color);
  for (const k of [-1,1]) {
    tools(b, k);
    // Slatted tops and inset cabinetry with brass pulls.
    for (let j = -3; j <= 3; j++)
      beam(k*2.56 + j*.231, .788, 0, .21, .042, 6.97, j%2 ? '#c47841' : '#ce905a', 0, 'wood');
    for (const z of [-2.24,0,2.24]) {
      beam(k*1.793, .1, z, .07, .52, 1.91, teal);
      for (const row of [.157,.534]) beam(k*1.751,row,z,.026,.028,1.8,gold);
      for (const s of [-1,1]) {
        beam(k*1.751,.16,z+s*.89,.026,.38,.028,gold);
        beam(k*1.749,.275,z+s*.59,.05,.145,.17,teak,0,'wood');
      }
      arch([[k*1.72,.37,z-.2],[k*1.64,.28,z],[k*1.72,.37,z+.2]],.023);
    }
    // Hanging coco baskets above the spaces between pots.
    for (const z of [-1.12,1.12]) {
      const x = k*3.05;
      for (const s of [-1,1]) {
        arch([[x,3.8,z],[x+k*.1,3.42,z+s*.155],[x,3.04,z+s*.3]],.012,gold,5);
      }
      b.drum(x,z,.13,.21,{ y:2.82,top:.317,mat:'wood',sides:12,color:teak,solid:false });
      b.drum(x,z,.32,.038,{ y:3.03,top:.32,mat:'iron',sides:12,color:gold,solid:false });
      for (let j=0;j<14;j++) {
        const a=j*2.4;
        blade(b,x,3.055,z,a,.39+.04*Math.sin(j),.102,j%3 ? -.19-.18*Math.sin(j) : .26,.21,green,j%2?'#a7da63':'#55d785',.33);
        if (j%4===1) orb(x+.375*Math.cos(a),2.99,z+.375*Math.sin(a),.045,'#ff9977');
      }
    }
    // Pairs of wing-shaped braces support the roof trusses.
    for (let j=-2;j<=2;j++) {
      const z=j*2;
      arch([[k*3.75,2.64,z],[k*3.57,3.21,z],[k*3.09,3.63,z],[k*2.48,4.05,z]],.032);
      for (const y of [.58,1.94,3.34]) beam(k*3.8,y,z,.223,.072,.22,gold);
    }
    for (const z of [-4,4]) {
      const sign = Math.sign(z);
      arch([[k*1.4,2.25,z],[k*1.31,2.65,z],[k*1,3,z],[k*.41,3.2,z]],.056);
      for (const y of [.1,.48,2.16,2.3,3.1,4.34]) beam(k*1.4,y,z,.25,.071,.25,gold);
      beam(k*1.4,0,z,.326,.44,.326,teal);
      beam(k*2.6,.59,z,.063,2.91,.082,gold);
      beam(k*2.6,.49,z,2.46,.085,.23,gold);
      // The crest is a rising sun with a central glass cabochon.
      for (let j=1;j<=4;j++) {
        const t = j*.36;
        const dx = 1.42*Math.cos(t), dy = Math.min(.92-.436*dx, .96*Math.sin(t));
        arch([[0,4.04,z],[k*dx,4.04+dy,z]],.021,gold,1);
      }
      arch([[0,4.75,z],[k*.37,4.6,z],[k*.645,4.31,z],[k*.68,4.04,z]],.04);
      beam(k*3.8,3.49,z,.092,.47,.092,gold);
      orb(k*3.8,3.97,z,.095,ivory);
      // Warm porch lights at each entrance, clear of passing players.
      const x=k*1.72, front=z+sign*.245;
      beam(x,2.86,front,.055,.3,.54,gold);
      b.at('iron',new THREE.CylinderGeometry(.045,.18,.155,8),green,{x,y:2.82,z:front});
      b.at('glow',new THREE.CylinderGeometry(.133,.093,.25,8),ivory,{x,y:2.625,z:front},2.15);
      b.at('iron',new THREE.CylinderGeometry(.126,.036,.108,8),gold,{x,y:2.452,z:front});
    }
  }
  for (const z of [-4,4]) {
    orb(0,4.094,z,.146,'#bcffd2');
    // Gold trim on both the inside and the outside of the sign.
    for (const y of [3.157,4.044]) beam(0,y,z,4.1,.056,.27,gold);
    b.hang('house',0,3.63,z*.968,3.87,.8,{ry:z<0?0:PI,lit:1.05});
  }
  // Hanging cable with fairy lights and three pendant shades.
  for (let j=-2;j<=2;j++) {
    const z=j*2;
    const sag = x => 3.95-.42*(1-x*x/11.56);
    arch([[-3.4,3.95,z],[-1.7,sag(1.7),z],[0,3.53,z],[1.7,sag(1.7),z],[3.4,3.95,z]],.013,green,12);
    for (let i=-4;i<=4;i++) {
      const x=i*.7;
      if (j%2===0 && i===0) continue;
      orb(x,sag(x)-.045,z,.049,i%3 ? ivory : '#9dffdb');
    }
  }
  for (const z of [-2.2,0,2.2]) {
    b.at('iron',new THREE.TorusGeometry(.337,.022,5,18),gold,{x:0,y:3.955,z,rx:PI/2});
    for (let i=0;i<6;i++) {
      const a=TAU*i/6, x=Math.cos(a), w=Math.sin(a);
      arch([[x*.26,3.966,z+w*.26],[x*.218,3.805,z+w*.218],[x*.079,3.69,z+w*.079]],.013,gold,5);
    }
    orb(0,3.686,z,.05,ivory);
  }
  // Brass inlay flush with the tiled walkway. Curved sprout mosaic.
  for (const k of [-1,1]) {
    for (const x of [1.08,1.195]) b.mark(k*x,0,.026,8.12,gold,{lift:.101});
    for (let j=-5;j<=5;j++)
      b.mark(k*1.137,j*.747,.086,.086,gold,{lift:.103,ry:PI/4});
  }
  b.at('floor',new THREE.CircleGeometry(.84,40),teal,{x:0,y:.107,z:0,rx:-PI/2});
  for (const r of [.727,.807])
    b.at('floor',new THREE.RingGeometry(r-.014,r+.014,40),gold,{x:0,y:.112,z:0,rx:-PI/2});
  b.mark(0,0,.048,.724,gold,{lift:.118});
  for (const k of [-1,1]) {
    b.at('floor',new THREE.CircleGeometry(1,18).scale(.302,.136,1).rotateZ(k*.51),
      '#87e5a4',{x:k*.25,y:.12,z:-.238,rx:-PI/2});
    b.mark(k*.241,-.22,.53,.022,gold,{lift:.126,ry:k*.52});
  }
}
