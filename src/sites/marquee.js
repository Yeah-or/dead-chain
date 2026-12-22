// Times Square. All the spots live on the same texture sheet as the original
// posters. A local UV and a channel number are enough to schedule each screen.
import * as THREE from 'three';
import { SLIM, SANS, fit } from './kit.js';
import { injective } from './logos.js';
import { electricBenny, quntCoin } from './benny-art.js';
import { uniforms } from '../materials.js';

export function paintBenny(g, w, h, art = electricBenny) {
  const tall = h > w;
  g.save();
  g.fillStyle = '#112438';
  g.fillRect(0, 0, w, h);
  if (art) {
    // Pin the right edge of the original illustration. Keep the hand and the
    // electric INJ mark in view even on the short, wide street screens.
    const height = tall ? h : 1.18 * h;
    const width = height * art.naturalWidth / art.naturalHeight;
    g.imageSmoothingQuality = 'high';
    g.drawImage(art, w - width, 0, width, height);
    if (!tall) {
      const shade = g.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, '#050b20');
      shade.addColorStop(1 - width / w, '#0c1c36');
      shade.addColorStop(1 - .74 * width / w, 'rgba(12,28,54,0)');
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    }
  } else {
    quntCoin(g, w * (tall ? .54 : .74), h * (tall ? .63 : .48), h * (tall ? .22 : .28), -.14);
  }

  // The tower has open sky above Benny's outstretched arm, the street
  // panels have a separate left column. Keep the lettering out of the bolt.
  const unit = tall ? w : h, left = unit * (tall ? .064 : .095);
  const column = tall ? .43 * w : .45 * w - left;
  const mark = unit * (tall ? .056 : .092);
  const top = unit * (tall ? .094 : .221);
  injective(g, left + mark / 2, top, mark, '#80eaff');
  fit(g, 'INJECTIVE', left + mark * 1.3, top + mark * .239,
    column - mark * 1.3, mark * .67, '700 %px ' + SANS, '#cff4ff');

  const baseline = unit * (tall ? .295 : .611);
  const size = unit * (tall ? .186 : .347);
  const mint = g.createLinearGradient(0, baseline - size * .7, 0, baseline);
  mint.addColorStop(0, '#effff4');
  mint.addColorStop(.58, '#8fffd0');
  mint.addColorStop(1, '#2ce8bf');
  g.save();
  g.shadowColor = '#054850';
  g.shadowOffsetY = unit * .009;
  fit(g, '$QUNT', left, baseline, column, size, '700 %px ' + SLIM, mint);
  g.restore();
  fit(g, 'BENNY IS BACK', left, unit * (tall ? .397 : .761),
    column, unit * (tall ? .053 : .09), '700 %px ' + SANS, '#ffffff');
  g.restore();
}

function paintPip(g, w, h, face) {
  const vertical = h > w, base = Math.min(w, h);
  const background = g.createLinearGradient(0, 0, w, h);
  background.addColorStop(0, '#072828');
  background.addColorStop(.6, '#145e45');
  background.addColorStop(1, '#379762');
  g.fillStyle = background; g.fillRect(0, 0, w, h);
  const cx = w * (vertical ? .5 : .7), cy = h * (vertical ? .38 : .51);
  const center = vertical ? w / 2 : w * .26, accent = '#deff68';
  const title = (text, y, size, ink, family = SLIM) =>
    fit(g, text, center, h * y, w * (vertical ? .92 : .45), base * size, '700 %px ' + family, ink, 'center');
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
  injective(g, base * .083, base * .083, base * .092);
}

export function paintCampaigns(b, face, format, w, h) {
  b.art(format + 'Pip', w, h, (g, W, H) => paintPip(g, W, H, face));
  b.art(format + 'Quants', w, h, paintBenny);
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
