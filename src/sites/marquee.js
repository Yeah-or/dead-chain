// Times Square. All the spots live on the same texture sheet as the original
// posters. A local UV and a channel number are enough to schedule each screen.
import * as THREE from 'three';
import { SLIM, SANS, fit } from './kit.js';
import { injective } from './logos.js';
import { nft } from './nft.js';
import { uniforms } from '../materials.js';

function campaign(g, w, h, pip, face) {
  const vertical = h > w, base = Math.min(w, h);
  const background = g.createLinearGradient(0, 0, w, h);
  background.addColorStop(0, pip ? '#072828' : '#161451');
  background.addColorStop(.66, pip ? '#145e45' : '#1738ac');
  background.addColorStop(1, pip ? '#379762' : '#7f54ef');
  g.fillStyle = background; g.fillRect(0, 0, w, h);
  const cx = w * (vertical ? .5 : .7), cy = h * (vertical ? .38 : .51);
  const center = vertical ? w / 2 : w * .26, accent = pip ? '#deff68' : '#9df5ff';
  const title = (text, y, size, ink, family = SLIM) =>
    fit(g, text, center, h * y, w * (vertical ? .92 : .45), base * size, '700 %px ' + family, ink, 'center');
  if (pip) {
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = 'rgba(202,255,115,.25)'; g.lineWidth = k === 1 ? 6 : 2;
      g.beginPath(); g.arc(cx, cy, base * (.32 + k * .058), 0, 7); g.stroke();
    }
    for (let k = 0; k < 23; k++) {
      const x = k * 173 % w, y = k * 43 % h, r = k % 3 === 0 ? 6 : 2;
      g.fillStyle = accent; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(0,10,6,.46)'; g.beginPath(); g.ellipse(cx, cy + base * .275, base * .2, base * .038, 0, 0, 7); g.fill();
    face(g, cx, cy + base * .038, base * .225);
    title('PIP', vertical ? .835 : .62, .36, '#ffffff');
    title('KEEP GROWING', vertical ? .92 : .75, .073, accent, SANS);
  } else {
    for (let k = 0; k < 17; k++) {
      g.fillStyle = 'rgba(195,250,255,.13)'; g.fillRect(w * k / 16, 0, 2, h);
      g.fillRect(0, h * k / 16, w, 2);
    }
    for (let k = 0; k < 3; k++) {
      const dx = k === 0 ? -1 : k === 1 ? 1 : 0, s = base * (vertical ? .37 : .41);
      g.save(); g.translate(cx + dx * base * .21, cy + (dx ? .018 : -.05) * base); g.rotate(dx * .18);
      g.fillStyle = k === 2 ? accent : '#e4eeff'; g.fillRect(-s / 2 - 5, -s / 2 - 5, s + 10, s + 10);
      nft(g, [9, 10, 12][k], -s / 2, -s / 2, s); g.restore();
    }
    title('INJECTIVE', vertical ? .717 : .39, .079, '#f3fbff', SANS);
    title('QUANTS', vertical ? .878 : .62, .23, accent);
    title('QUNT', vertical ? .956 : .76, .067, '#ffffff', SANS);
  }
  injective(g, base * .083, base * .083, base * .092);
}

export function paintCampaigns(b, face, format, w, h) {
  for (const name of ['Pip', 'Quants']) b.art(format + name, w, h, (g, W, H) => campaign(g, W, H, name === 'Pip', face));
}

// Call while the sheet still uses pixel coordinates, before Build.finish.
export function prepareMarquee(b) {
  const { names, c } = b.sheet;
  const rect = name => {
    const r = names[name];
    return new THREE.Vector4(r.u0, 1 + r.v0 / c.height, r.u1, 1 + r.v1 / c.height);
  };
  const rects = ['towerQuants', 'towerPip', 'streetQuants', 'streetPip'].map(rect);
  const play = new Float32Array(b.parts.lit.reduce((n, g) => n + g.attributes.position.count, 0) * 3);
  let i = 0;
  for (const g of b.parts.lit) {
    const { uv } = g.attributes, { channel, poster } = g.userData;
    if (channel) {
      const r = names[poster];
      for (let j = 0; j < uv.count; j++) {
        play[i + j * 3] = (uv.getX(j) - r.u0) / (r.u1 - r.u0);
        play[i + j * 3 + 1] = (uv.getY(j) - r.v0) / (r.v1 - r.v0);
        play[i + j * 3 + 2] = channel;
      }
    }
    i += uv.count * 3;
  }
  const broadcast = b.site.broadcast;
  return (mesh) => {
    mesh.geometry.setAttribute('aScreen', new THREE.BufferAttribute(play, 3));
    const mat = mesh.material, original = mat.onBeforeCompile;
    mat.onBeforeCompile = shader => {
      original(shader);
      shader.uniforms.uAds = { value: rects };
      shader.uniforms.uTakeover = broadcast;
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = 'attribute vec3 aScreen; varying vec3 vScreen;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvScreen = aScreen;');
      shader.fragmentShader = 'varying vec3 vScreen; uniform vec4 uAds[4]; uniform float uTakeover, uTime;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `
          vec2 picture = vMapUv;
          float luminanceScale = 1.;
          if (vScreen.z > .5) {
            vec2 face = clamp(vScreen.xy, 0., 1.);
            float tick = (uTime + (vScreen.z - 1.) * 4.6) / 7.;
            float edge = fract(tick) * 8.5 - 7.1;
            float wipe = edge - (.8 * face.x + .2 * face.y);
            float page = mod(floor(tick) + step(0., wipe), 3.);
            float age = uTime - uTakeover;
            if (age >= 0. && age < 5.) { page = 2.; wipe = age * 2. - face.y; }
            if (page > .5) {
              vec4 tile = vScreen.z < 1.5 ? (page < 1.5 ? uAds[0] : uAds[1]) : (page < 1.5 ? uAds[2] : uAds[3]);
              picture = mix(tile.xy, tile.zw, face);
            }
            // A diagonal wipe and a travelling glint on the glass.
            float shine = max(0., 1. - abs(fract(tick * 1.5) * 2. - .25 - face.x - .18 * face.y) * 5.);
            luminanceScale = 1. + .18 * shine + .55 * (1. - smoothstep(0., .065, abs(wipe)));
          }
          diffuseColor *= texture2D(map, picture);
          diffuseColor.rgb *= luminanceScale;
        `);
    };
    mat.customProgramCacheKey = () => 'times-square-marquee-v1';
  };
}
