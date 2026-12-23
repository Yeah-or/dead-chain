// Optional stunts, separate from the twelve deeds. Each is anchored on a
// physical feature, so a player can discover it while escaping at full speed.
import * as THREE from 'three';
import { material, signal } from './kit.js';
import { uniforms } from '../materials.js';
import { R } from '../sphere.js';

const winWave = { value: new THREE.Vector4(0, 0, 0, -100) };
const pin = (x, z, y, r = 1.45) => ({ x, z, y, r });
const area = (x, z, y, halfX, halfZ, angle = 0) =>
  ({ x, z, y, halfX, halfZ, c: Math.cos(angle), s: Math.sin(angle) });
export const stunts = {
  metro: {
    pins: [pin(5.3, -13.2, 1.3, 1), pin(8.6, -13.5, 2.66)], move: 'link', limit: 4, color: '#64e6ff',
    tip: 'Crate to newsstand · land on both', win: 'Extra! Extra!', sound: 'notes',
  },
  'times-square': {
    pins: [area(0, -17, 0, 5.95, 1.6)], move: 'slide', color: '#ac88ff',
    tip: 'Slide across the centre crosswalk · Shift', win: 'Pip took over the screens', sound: 'notes',
  },
  'wall-street': {
    pins: [area(0, -18, 1, 3.5, .55)], move: 'clear', color: '#52ffac',
    tip: 'Vault the widest trading desk', win: 'Market jumped', sound: 'bell',
  },
  canary: {
    pins: [area(-1.4, 5.4, 1.78, 2.1, .75, .22)], move: 'clear', color: '#ffe660',
    tip: 'Vault the white lectern', win: 'On air', sound: 'chirp',
  },
  lounge: {
    pins: [pin(-3.4, -4.4, .135, 1.1), pin(3.4, 2.4, .135, 1.1),
      pin(3.4, -4.4, .135, 1.1), pin(-3.4, 2.4, .135, 1.1)],
    move: 'link', limit: 2.8, color: '#ff9ddd',
    tip: 'Hit opposite corners of the dance floor', win: 'Dance floor remix', sound: 'notes',
  },
  helix: {
    pins: [area(-5.7, -19.8, 1.33, 4.2, .5), area(-4.35, -14, 1.51, 2.85, .5)], move: 'vaults', limit: 3.2, color: '#6ef8ff',
    tip: 'Vault the longest and middle green bid rails', win: 'Order book cleared', sound: 'gate',
  },
  choice: {
    pins: [pin(0, 2, 1.4)], move: 'clear', color: '#ffdd6a',
    tip: 'Leap over the gold lip of the funnel', win: 'Clean swap', sound: 'gate',
  },
  hydro: {
    pins: [pin(-4.4, -13, 1.3, 1.04)], move: 'spring', color: '#6edcff', launch: 13.2,
    tip: 'Land on the blue pipe vent', win: 'Steam launch', sound: 'splash',
  },
  talis: {
    pins: [pin(20.65, 2, .9, .88), pin(10.45, 2, 3.46, .98)], move: 'link', limit: 5, color: '#afffb0',
    tip: 'Run the giant pencil end to end', win: 'A perfect line', sound: 'notes',
  },
  room: {
    pins: [area(12.5, 3.4, 1.76, 2.6, 4.3)], move: 'spring', launch: 16, color: '#c9a8ff',
    tip: 'Land on the bed again to bounce higher', win: 'No more sleep', sound: 'wings',
  },
  hackers: {
    pins: [pin(3.6, -4.2, 0)], move: 'slide', color: '#ffdc67',
    tip: 'Slide under the crane arm · Shift', win: 'Shipped in time', sound: 'gate',
  },
  zen: {
    pins: [pin(3.4, -3.6, 1.5, 1.18), pin(9.4, -2.2, 1.3, .95)], move: 'link', limit: 3.6, color: '#ffd699',
    tip: 'Touch both amber stones', win: 'Two stones, one breath', sound: 'bell',
  },
  shrine: {
    pins: [area(0, -8.5, 4.08, 3, 15)], move: 'roof', color: '#ffe7a4',
    tip: 'Bonus · reach the roof of the red gates', win: 'Above the lanterns', sound: 'bell',
  },
};

// One phase per fixture, computed while vertices are still in site space.
// 1–39: gate lanterns, 40–79: breathing practical lights,
// 80–119: chasing strips and consoles, 120+: dance floor.
function fixturePhase(id, g) {
  if (g.userData.phase) return g.userData.phase;
  const p = g.attributes.position;
  const x = p.getX(0), y = p.getY(0), z = p.getZ(0);
  const band = (start, n) => start + ((Math.round(n) % 32 + 32) % 32);
  switch (id) {
    case 'lounge': return y < .2 && Math.abs(x) < 5 && z < 4 ? band(120, (x + z) / 1.7) : band(40, x);
    case 'helix': return band(80, z < -7 ? z * .68 : y * 1.25);
    case 'times-square': return band(80, y * 1.95);
    case 'hydro': return y > 1.3 ? band(80, y * 1.6) : band(40, z);
    case 'canary': return band(80, x / 2);
    case 'wall-street': case 'hackers': return band(80, x * 2);
    case 'room': return z > 10 && Math.abs(x + 3.4) < 2 ? band(80, x * 4) : band(40, x);
    case 'metro': return y < -1 ? band(80, z * .6) : band(40, z);
    default: return band(40, x + z);
  }
}

let lit;
function pulsing() {
  if (lit) return lit;
  lit = signal(null);
  const base = lit.onBeforeCompile;
  lit.onBeforeCompile = s => {
    base(s);
    Object.assign(s.uniforms, { uTime: uniforms.uTime, uPip: uniforms.uPip, uWin: winWave });
    s.vertexShader = 'attribute float aPhase; uniform float uTime; uniform vec3 uPip; uniform vec4 uWin;\n' +
      s.vertexShader.replace('#include <color_vertex>', `
        #include <color_vertex>
        if (aPhase >= 40.) {
          float rate = aPhase >= 120. ? 6.28 : aPhase >= 80. ? 3.8 : 1.65;
          float power = aPhase >= 120. ? .42 : aPhase >= 80. ? .19 : .08;
          vColor.rgb *= 1. + power * sin(uTime * rate - aPhase * .785398);
        } else if (aPhase > 0.) {
          float nearPip = 1. - smoothstep(1.5, 6., distance(position, uPip));
          float wave = .5 + .5 * sin(uTime * 3.6 - aPhase * .69);
          vColor.rgb *= .76 + .56 * wave + nearPip * .98;
        }
        float winAge = uTime - uWin.w;
        if (winAge >= 0. && winAge < 1.9) {
          float crest = abs(distance(position, uWin.xyz) - winAge * 18.);
          vColor.rgb += vec3(.52, .97, .67) * (1. - smoothstep(0., 4.5, crest)) * (1. - winAge / 1.9);
        }
      `);
  };
  lit.customProgramCacheKey = () => 'stunt-lights-v1';
  return lit;
}

// Animate existing fixtures only. The stunt zones are invisible.
// Only the material changes, with no per-frame scene walk or extra pass.
export function addActivity(b) {
  const stunt = stunts[b.site.id];
  if (!stunt) return;
  b.site.stunt = stunt;
  const parts = b.parts.glow || [], phases = new Uint8Array(parts.reduce((n, g) => n + g.attributes.position.count, 0));
  let start = 0;
  for (const g of parts) {
    const end = start + g.attributes.position.count;
    phases.fill(fixturePhase(b.site.id, g), start, end);
    start = end;
  }
  const ads = b.prepareMarquee?.(b);
  b.bindEffects = f => {
    for (const m of f.group.children) {
      if (m.material === material('glow')) {
        m.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        m.material = pulsing();
      } else if (ads && m.material === b.mats.lit) ads(m);
    }
  };
}

function contact(move, state, dy, landed) {
  switch (move) {
    case 'slide': return state.slide > 0 && Math.abs(dy) < .28;
    case 'clear': case 'vaults': return dy >= -.19 && dy < 1.55 && state.speed >= 2.5;
    case 'spring': return landed && Math.abs(dy) < .4;
    case 'roof': return state.grounded && Math.abs(dy) < .35;
    default: return state.grounded && Math.abs(dy) < .56;
  }
}

export function createActivities(places, { announce, sound, dust, onWin }) {
  const local = { x: 0, z: 0 }, cool = new Map(), hinted = new Set();
  let bounce = 0, clock = 0, focus = 0, active = null, touched = -1, until = 0, grounded = true;
  return {
    get tunnel() { return focus; },
    reset() {
      bounce = clock = focus = until = 0; active = null; touched = -1; grounded = true; cool.clear(); hinted.clear();
      winWave.value.w = -100;
      for (const s of places.sites) if (s.broadcast) s.broadcast.value = -100;
    },
    update(dt, up, state, heading, enabled = true, birdQuest = false) {
      clock += dt;
      const site = enabled ? places.find(up) : null;
      const stunt = site?.stunt;
      const landed = !grounded && state.grounded; grounded = state.grounded;
      if (stunt) site.local(up, local);
      const focusTo = site?.tunnel ? site.tunnel.focus(local, state.speed, state.alt, heading.dot(site.forward)) : 0;
      focus = THREE.MathUtils.damp(focus, focusTo, 7, dt);
      if (active !== site || clock > until) { active = site; touched = -1; }
      const previousBounce = bounce;
      if (landed || !enabled) bounce = 0;
      // Keep physical springs and the tunnel camera. Pause bonus challenges,
      // including linked tricks already started, while the bird needs help.
      if (birdQuest) touched = -1;
      if (!stunt || (birdQuest && !stunt.launch)) return;
      const cooling = clock < (cool.get(site.id) ?? 0);
      if (cooling && site.id !== 'room') return;

      for (let i = 0; i < stunt.pins.length; i++) {
        const { x, z, y, r, halfX, halfZ, c, s } = stunt.pins[i];
        const dx = local.x - x, dz = local.z - z, d2 = dx * dx + dz * dz;
        if (d2 > (stunt.move === 'roof' ? 256 : 100) || Math.abs(state.alt - y) > 5) continue;
        if (!birdQuest && !hinted.has(site.id) && (stunt.move !== 'roof' || state.alt > 2.6 || Math.abs(local.x) > 2.5)) {
          announce(stunt.tip); hinted.add(site.id);
        }
        const inside = halfX ? Math.abs(dx * c - dz * s) <= halfX && Math.abs(dz * c + dx * s) <= halfZ : d2 <= r * r;
        if (!inside || !contact(stunt.move, state, state.alt - y, landed)) continue;
        if (stunt.pins.length > 1) {
          if (touched === i) continue;
          // Pairs are stored consecutively. Either diagonal works on the dance floor.
          if (touched < 0 || (touched ^ 1) !== i) {
            touched = i; until = clock + stunt.limit;
            sound.play('gate', { gain: .5, rate: 1.28 });
            dust(5, .86, stunt.color);
            announce((site.id === 'lounge' ? 'Opposite corner' : 'One more') + ' · ' + Math.ceil(stunt.limit) + ' s');
            return;
          }
        }
        if (stunt.launch) {
          // Each consecutive mattress landing adds lift. Only rewards use the cooldown.
          if (site.id === 'room') bounce = Math.min(previousBounce + 1, 4);
          state.vy = stunt.launch + Math.max(0, bounce - 1) * 1.2;
          grounded = state.grounded = false; state.slide = 0;
          if (cooling || birdQuest) {
            sound.play(stunt.sound, { gain: .5, rate: 1 + bounce * .09 });
            dust(5, .9, stunt.color);
            return;
          }
        }
        touched = -1; cool.set(site.id, clock + 18);
        state.boost = Math.max(state.boost || 0, 5);
        if (site.broadcast) site.broadcast.value = uniforms.uTime.value;
        winWave.value.set(up.x * R, up.y * R, up.z * R, uniforms.uTime.value);
        sound.play(stunt.sound, { gain: .8, rate: 1.12 }); dust(14, 1.45, stunt.color);
        const paid = onWin?.(site.id);
        announce(stunt.win + ' · Speed boost' + (paid ? ' · +1 SEED' : ''));
        return;
      }
    },
  };
}
