import { rewind } from './route.js';
// Things to do in the places: bet his life on a chart, ring a bell, drink what
// the trader left on his desk. Each place says where its things stand
// (site.spots); this file makes the parts that move and decides what happens.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R } from './sphere.js';
import pipUrl from './sites/pip-nft.webp';

const { clamp } = THREE.MathUtils;
const SANS = "'Barlow Condensed', sans-serif";

// Everything fixed to one grip or pocket uses one mesh and one shadow.
function propBatch(name) {
  const parts = [];
  const part = (g, paint, x = 0, y = 0, z = 0) => {
    const at = g.attributes.position, rgb = new Float32Array(at.count * 3), tint = new THREE.Color(paint);
    for (let i = 0; i < at.count; i++) {
      const k = .94 + .06 * Math.cos(at.getX(i) * 102 + at.getY(i) * 12);
      rgb[i*3] = tint.r * k; rgb[i*3+1] = tint.g * k; rgb[i*3+2] = tint.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    g.deleteAttribute('uv');
    parts.push(g.translate(x,y,z));
  };
  const ring = (y, r, wire, color) => part(new THREE.TorusGeometry(r, wire, 6, 24).rotateX(Math.PI/2), color, 0, y);
  const finish = () => {
    const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .68, emissive: '#180f08', emissiveIntensity: .35,
    }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  return {part, ring, finish};
}

function makeSling() {
  const {part, ring, finish} = propBatch('Bentwood slingshot');
  const profile = [[.001,-.025],[.05,-.017],[.057,.008],[.048,.062],[.048,.29],[.068,.36],[.063,.42],[.028,.46],[.001,.465]];
  part(new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 14), '#b96c34');
  part(new THREE.CylinderGeometry(.056,.055,.232,14), '#502717', 0,.15);
  for (let i=0; i<5; i++) ring(.05 + i*.047, .054, .008, i%2 ? '#875033' : '#96603f');
  for (const y of [.026,.274,.33]) ring(y,.053,.01,'#e8af55');
  for (const side of [-1,1]) {
    // Curved fork, slightly thicker on the outside bend, brass ferrule at the tip.
    const line = new THREE.CatmullRomCurve3([[.012,.372],[.065,.435],[.166,.536],[.215,.656],[.22,.765]]
      .map(([x,y]) => new THREE.Vector3(x*side,y,.03*Math.sin((y-.375)*8))));
    part(new THREE.TubeGeometry(line,15,.046,10), '#c88044');
    for (const y of [.696,.728,.761,.791]) {
      part(new THREE.TorusGeometry(.047,.013,6,14).rotateX(Math.PI/2), y===.696?'#f9c458':'#ba2529',side*.22,y,.003);
    }
    part(new THREE.SphereGeometry(.046,12,8),'#bc7337',side*.22,.786);
  }
  part(new THREE.SphereGeometry(.037,12,8).scale(1,1,.33),'#ffcf64',0,.38,-.066);
  return finish();
}

function makePocket(body) {
  const leather = propBatch('Canvas pocket');
  leather.part(new THREE.CylinderGeometry(.148,.118,.31,24), '#633720');
  leather.ring(.149,.147,.016,'#bf8147');
  leather.ring(-.14,.12,.012,'#995730');
  leather.part(new THREE.CylinderGeometry(.148,.143,.076,24),'#40241c',0,.014);
  // A running stitch on the lip, and the strap returning under his belt.
  for (let j=-5;j<=5;j++) {
    const a = j*.265;
    leather.part(new THREE.BoxGeometry(.019,.009,.009).rotateY(-a),'#ebbc7c',.148*Math.sin(a),.115,-.148*Math.cos(a));
  }
  leather.part(new THREE.BoxGeometry(.092,.173,.133),'#663721',0,-.009,.114);
  leather.part(new THREE.SphereGeometry(.032,10,6).scale(1,1,.35),'#ffb642',0,.015,-.147);
  const pocket = leather.finish();
  // Just behind the spare arm, straddling the rope on the outer hip.
  pocket.position.set(-.532,-.384,-.407);
  pocket.rotation.set(-.11,.81,.12);
  body.add(pocket);
  const paper = propBatch('Pip #1');
  paper.part(new THREE.CylinderGeometry(.109,.104,.565,22),'#f2dfaf');
  paper.part(new THREE.CylinderGeometry(.072,.072,.572,18),'#684834');
  paper.part(new THREE.CylinderGeometry(.05,.05,.579,16),'#38251d');
  for (const r of [.059,.08,.101]) paper.ring(.283,r,.007,'#ffe7ad');
  paper.part(new THREE.BoxGeometry(.012,.565,.06),'#c8a570',.104,0,.017);
  paper.part(new THREE.CylinderGeometry(.113,.113,.067,24),'#b62b25',0,.09);
  paper.ring(.063,.112,.005,'#e95032');
  paper.ring(.118,.112,.005,'#e95032');
  paper.part(new THREE.SphereGeometry(.05,14,9).scale(1,1,.45),'#ed9c30',0,.09,-.117);
  for (const d of [-1,1]) paper.part(new THREE.SphereGeometry(.022,10,6).scale(1,.52,.32).rotateZ(d*.6),'#285b40',d*.014,.095,-.138);
  const roll = paper.finish();
  pocket.add(roll);
  pocket.visible = false;
  return {pocket, roll};
}

// A spot on a site's own map as a matrix: x right, y up, z ahead, turned by ry
function frame(site, x, y, z, ry = 0, out = new THREE.Matrix4()) {
  const d = site.at(x, z);
  return out.makeBasis(site.facing(x, z, ry + Math.PI / 2), d, site.facing(x, z, ry)).setPosition(d.clone().multiplyScalar(R + y));
}
const here3 = new THREE.Vector3();
const fixed = (mesh, m) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.frustumCulled = false; return mesh; };

export function createDoings(scene, world, options) {
  const { enemies, sound, state, announce, jumpTo, dust, heading, view, shake, onDeed, onArm, onMap, feet, pip } = options;
  const raise = (order) => { if (!options.peace) enemies.offer(order); }; // ?tour: nobody rises, whatever Pip does
  const sites = world.sites.sites, site = (id) => sites.find((s) => s.id === id);
  const been = new Set(), here = { x: 0, z: 0 };
  const things = [];
  let hold = null, calm = null; // what has hold of Pip, and where nobody can follow him

  // One thing to get done in each place. Bank each group of four in the order earned
  const DEEDS = ['choice', 'wall-street', 'times-square', 'hackers', 'zen', 'room', 'helix', 'hydro', 'talis', 'canary', 'shrine', 'lounge'].filter((id) => site(id));
  const done = new Set();
  const hints = new Map(); // Multi-step objectives show the next action inside the venue.
  // Once he has taken the slingshot the canary comes first: nothing else can be begun or finished till it is caged
  let quest = () => false, nagged = -1e9;
  const nag = () => { const now = performance.now(); if (now - nagged > 7000) { nagged = now; announce('The canary first'); } };
  const deed = (id, text) => {
    if (options.practice || !DEEDS.includes(id) || done.has(id)) return false;
    if (id !== 'canary' && id !== 'lounge' && quest()) { nag(); return false; } // the dance is done when it is done, canary or no canary
    done.add(id);
    announce(text, 'deed'); sound.play('notes', { gain: 0.9, rate: 1.25 }); dust(18, 2, '#9dffb0'); onDeed?.(done.size, DEEDS.length, id);
    return true;
  };
  let charm = false; // the fox fire from the shrine: turns one of them aside, once
  // What he can fight back with: the slingshot from the cage, or failing that a handful of snow
  const arm = { sling: false, ammo: 0, cool: 0, scoop: 0, ball: false, warm: 0, shots: [], pull: null }, MELT = 5; // a snowball lasts five seconds in a warm hand
  const told = () => onArm?.(arm.sling && arm.ammo > 0 ? `Slingshot  ${arm.ammo === Infinity ? '\u221e' : arm.ammo}` : arm.ball ? 'Snowball ready' : arm.scoop > 0 ? 'Packing snow' : 'Pack a snowball');
  const give = (n, sling = true) => { arm.sling = sling; arm.ammo = n; told(); };
  // What the slingshot throws: a pebble, grey and chipped, with a little of the moon on it
  const chipped = (seed, r) => { const g = new THREE.IcosahedronGeometry(r, 1), at = g.attributes.position, c = new Float32Array(at.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).normalize(); const n = Math.sin(v.x * 5 + seed) * Math.cos(v.y * 4 - seed * 2) * 0.6 + Math.sin(v.z * 9 + v.x * 7 + seed * 3) * 0.4, q = r * (1 + 0.2 * n), k = 0.75 + 0.25 * n;
      at.setXYZ(i, v.x * q * 1.15, v.y * q * 0.78, v.z * q); c[i * 3] = 0.52 * k; c[i * 3 + 1] = 0.5 * k; c[i * 3 + 2] = 0.47 * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
  const flint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, emissive: '#6b6a66', emissiveIntensity: 0.45 });
  const pebble = (seed, r = 0.1) => { const m = new THREE.Mesh(chipped(seed, r), flint); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.castShadow = true; scene.add(m); return m; };
  const stones = [pebble(1), pebble(5)], goal = new THREE.Vector3();

  // A snowball is a handful of snow squeezed twice: lumpy, grey in its dents, and it glitters a little
  const packed = (seed) => { const g = new THREE.IcosahedronGeometry(0.17, 3), at = g.attributes.position, c = new Float32Array(at.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).normalize(); const n = Math.sin(v.x * 7 + seed) * Math.cos(v.y * 6 - seed * 2) * 0.5 + Math.sin(v.z * 13 + v.x * 9 + seed * 3) * 0.3 + Math.sin(v.y * 23 + v.z * 19) * 0.2, r = 0.17 * (1 + 0.11 * n), k = 0.8 + 0.2 * n + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.06;
      at.setXYZ(i, v.x * r, v.y * r * 0.94, v.z * r); c[i * 3] = 0.8 * k; c[i * 3 + 1] = 0.86 * k; c[i * 3 + 2] = 0.97 * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
  const snowy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: '#5d6f95', emissiveIntensity: 0.35 });
  const snowball = (seed) => { const m = new THREE.Mesh(packed(seed), snowy); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.castShadow = true; scene.add(m); return m; };
  const balls = [snowball(1), snowball(4)], held = snowball(2.5), tumble = new THREE.Quaternion(), grow = new THREE.Vector3(), SPIN = new THREE.Vector3(0.6, 0.3, 0.74).normalize();
  const gear = pip.gear, SIZE = pip.root.scale.x, DRAW = 0.3, aimW = new THREE.Vector3(), ownAim = new THREE.Vector3(), chestP = new THREE.Vector3(), left = new THREE.Vector3(), pocket = new THREE.Vector3(), palm = new THREE.Vector3();
  // A point or a direction of the world, as Pip himself has it: to his left, up, ahead
  const own = (v, out, point = true) => { if (point) out.copy(v).sub(feet); else out.copy(v); left.crossVectors(up0, heading); out.set(out.dot(left), out.dot(up0), out.dot(heading)); return point ? out.divideScalar(SIZE) : out; };
  const up0 = new THREE.Vector3();
  let fired = 0;
  const loose = (how, e, up, from, at = null) => { const mesh = (how === 'snow' ? balls : stones)[fired++ % 2]; mesh.visible = true; arm.shots.push({ mesh, how, e, at, t: 0, from: from.clone(), arc: how === 'snow' ? 1.6 : 0.5 }); };
  // The team in the dry garden can be thrown at too. They have sat through worse
  const dojo = site('zen'), team = dojo?.spots?.team, seat = new THREE.Vector3(), SHRUGS = ['Not a blink', 'He ships on', 'Still breathing in', 'Nobody looks up']; let pelted = 0;
  const sitter = (up) => { if (!team || world.places.find(up) !== dojo) return null; let best = null, most = 0.55;
    for (const m of team) { dojo.at(m.x, m.z, seat).multiplyScalar(R + m.y); const d = side.copy(seat).sub(feet).normalize().dot(view); if (d > most) { most = d; best = seat.clone(); } } return best; };
  // The band comes back to his cheek, and only then does the stone go
  function shoot(target) { arm.pull = { t: 0, target, let: false }; arm.cool = 1; sound.play('heave', { gain: 0.3, rate: 2.4 }); }
  function fire(up) {
    if (hold || arm.cool > 0 || arm.scoop > 0 || arm.pull) return;
    const armed = arm.sling && arm.ammo > 0, e = (armed || arm.ball) && enemies.aim(up, view, armed ? 34 : 28);
    if (armed) {
      if (!e) { announce('Nobody to shoot at'); arm.cool = 0.4; return; }
      arm.ammo--; shoot({ e });
      if (!arm.ammo) announce('Out of stones. There are more at the cage');
    } else if (arm.ball) {
      const mark = e ? null : sitter(up);
      if (!e && !mark) { announce('Nobody to throw at'); arm.cool = 0.4; return; }
      arm.ball = false; held.visible = false; arm.cool = 0.5; loose('snow', e, up, pip.palm(1, palm), mark); sound.play('slap', { gain: 0.6, rate: 1.1 });
    } else if (state.grounded) { arm.scoop = 1; state.stuck = Math.max(state.stuck, 1); sound.play('tamp', { gain: 0.7, rate: 1.4 }); dust(6, 1, '#ffffff'); }
    told();
  }
  function arms(dt, up) {
    arm.cool -= dt; up0.copy(up);
    if (arm.scoop > 0 && (arm.scoop -= dt) <= 0) { arm.ball = true; arm.warm = 0; sound.play('tamp', { gain: 0.6, rate: 1.9 }); told(); }
    if (arm.ball && (arm.warm += dt) > MELT) { arm.ball = false; sound.play('trickle', { gain: 0.5, rate: 1.5 }); dust(4, 0.5, '#cfe2ff'); announce('It melted'); told(); } // held too long
    const p = arm.pull;
    if (p) {
      p.t += dt; chestP.copy(feet).addScaledVector(up, 0.85);
      if (p.target.e) enemies.chest(p.target.e, goal); else goal.copy(p.target.at());
      aimW.copy(goal).sub(chestP).normalize();
      if (!p.let && p.t >= DRAW) { p.let = true; sound.play('slap', { gain: 0.8, rate: 1.7 }); if (p.target.e) loose('stone', p.target.e, up, pocket); else p.target.go(pocket); }
      if (p.t > DRAW + 0.35) arm.pull = null;
    }
    gear.sling = arm.sling ? 1 : 0; gear.ball = arm.ball && !arm.sling ? 1 : 0;
    gear.aim = arm.pull ? own(aimW, ownAim, false) : null; gear.draw = p && !p.let ? THREE.MathUtils.smoothstep(p.t / DRAW, 0, 1) : 0;
    for (let i = arm.shots.length - 1; i >= 0; i--) {
      const s = arm.shots[i]; s.t += dt / 0.3; const k = Math.min(1, s.t);
      if (s.e) enemies.chest(s.e, goal); else goal.copy(s.at); side.lerpVectors(s.from, goal, k).addScaledVector(up, Math.sin(k * Math.PI) * s.arc); s.mesh.matrix.compose(side, tumble.setFromAxisAngle(SPIN, s.t * 9), grow.set(1, 1, 1)); s.mesh.matrixWorldNeedsUpdate = true;
      if (k < 1) continue;
      s.mesh.visible = false; arm.shots.splice(i, 1);
      if (!s.e) { sound.play('burst', { gain: 0.6, rate: 1.5 }); sound.play('slap', { gain: 0.4, rate: 0.8 }); announce(SHRUGS[pelted++ % SHRUGS.length]); continue; }
      const got = enemies.strike(s.e, s.how);
      if (got) sound.play(got === 'slow' ? 'splash' : 'burst', { gain: got === 'slow' ? 0.5 : 0.7, rate: got === 'slow' ? 1.6 : 1.2 });
      if (got === 'dazed') announce('Too big to drop. He is seeing stars'); else if (got === 'slow') announce('Slowed');
    }
  }
  // After Pip has been put where he stands this frame: what is in his hands goes where his hands are
  function inHand(up) {
    held.visible = arm.ball && !arm.sling;
    if (held.visible) { const left = 1 - THREE.MathUtils.smoothstep(arm.warm, MELT - 2.2, MELT) * 0.7; pip.palm(1, palm).addScaledVector(up, 0.12 * left); held.matrix.compose(palm, tumble.identity(), grow.set(left, left * (0.75 + 0.25 * left), left)); held.matrixWorldNeedsUpdate = true; } // going soft, then gone
  }
  // Streaks going up, for anything that blows or gushes
  const streaks = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const px = Math.random() * 64, py = Math.random() * 256, len = 40 + Math.random() * 90, g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.25 + Math.random() * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + Math.random() * 4, len); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); return t; };
  // Something Pip has with him: where it sits on him, by how far up, back and how big
  const hand = new THREE.Vector3(), side = new THREE.Vector3(), carried = new THREE.Matrix4(), offset = new THREE.Matrix4(), sized = new THREE.Vector3();
  const hung4 = new THREE.Vector3();
  const yaw = new THREE.Matrix4(), carry = (mesh, up, lift, back, size, tilt = 0, turn = 0) => { side.crossVectors(up, heading).normalize(); carried.makeBasis(side, up, heading).setPosition(hand.copy(feet).addScaledVector(up, lift).addScaledVector(heading, -back)); mesh.matrix.copy(carried).multiply(yaw.makeRotationY(turn)).multiply(offset.makeRotationX(tilt)).scale(sized.setScalar(size)); mesh.matrixWorldNeedsUpdate = true; };

  // --- Choice: long or short, with his life as the stake ---------------------
  const choice = site('choice'), booth = choice?.spots?.booth;
  if (booth) {
    const W = 640, H = 320, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const s = booth.screen, screen = fixed(new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), frame(choice, s.x, s.y, s.z, s.ry));
    screen.material.color.setScalar(1.25); scene.add(screen);
    const middle = choice.at((booth.x0 + booth.x1) / 2, (booth.z0 + booth.z1) / 2);
    const T = 6.2, N = 96;
    let secondTry = false, mustExit = false;
    hints.set('choice', () => mustExit ? (phase === 'idle' ? 'Leave the booth to try again' : 'Watch the chart') :
      cool > 0 ? `Gates reopen in ${Math.ceil(cool)} s` : 'Enter a Long or Short gate');
    let phase = 'idle', t = 0, cool = 0, pick = '', won = false, path = [], drawn = -1, idle = 0, seat = null, ahead = null;
    const text = (str, px, py, size, color, align = 'left', weight = 700) => { x.font = `${weight} ${size}px ${SANS}`; x.textAlign = align; x.fillStyle = color; x.fillText(str, px, py); };
    function paint(k) {
      x.fillStyle = '#0d0b07'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(251,191,18,.1)'; x.lineWidth = 1; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, (H * i) / 8); x.lineTo(W, (H * i) / 8); x.stroke(); x.beginPath(); x.moveTo((W * i) / 8, 0); x.lineTo((W * i) / 8, H); x.stroke(); }
      if (phase === 'idle') {
        text('PIP / LIFE', 24, 44, 30, '#fbbf12'); text('perpetual', 162, 44, 22, '#8a7a4c', 'left', 500);
        text('SHORT', W * 0.27, 168, 84, '#ff4757', 'center'); text('LONG', W * 0.73, 168, 84, '#19d68b', 'center'); text('or', W / 2, 160, 34, '#b9a877', 'center', 500);
        text('Walk through a gate to open the position', W / 2, 232, 28, '#f4ecd6', 'center', 500); text('Margin: one life. No stop loss.', W / 2, 274, 24, '#8a7a4c', 'center', 500);
        return;
      }
      const long = pick === 'long', n = Math.max(2, Math.round(k * N)), y = (v) => H / 2 - v * 105, up = path[n - 1] > 0, good = up === long;
      x.setLineDash([8, 8]); x.strokeStyle = '#b9a877'; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke(); x.setLineDash([]);
      text('entry', W - 12, H / 2 - 8, 20, '#b9a877', 'right', 500);
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, up ? 'rgba(25,214,139,.35)' : 'rgba(255,71,87,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, up ? 'rgba(25,214,139,0)' : 'rgba(255,71,87,.35)');
      x.beginPath(); x.moveTo(0, H / 2); for (let i = 0; i < n; i++) x.lineTo((i / (N - 1)) * W * 0.94, y(path[i])); x.lineTo(((n - 1) / (N - 1)) * W * 0.94, H / 2); x.fillStyle = g; x.fill();
      x.beginPath(); for (let i = 0; i < n; i++) x[i ? 'lineTo' : 'moveTo']((i / (N - 1)) * W * 0.94, y(path[i])); x.strokeStyle = up ? '#19d68b' : '#ff4757'; x.lineWidth = 4; x.lineJoin = 'round'; x.stroke();
      x.beginPath(); x.arc(((n - 1) / (N - 1)) * W * 0.94, y(path[n - 1]), 7, 0, 7); x.fillStyle = '#fff'; x.fill();
      text(long ? 'LONG' : 'SHORT', 22, 46, 40, long ? '#19d68b' : '#ff4757'); text('PIP / LIFE   100x', 22, 76, 22, '#b9a877', 'left', 500);
      const pnl = (long ? 1 : -1) * path[n - 1] * 100 * 9;
      text((pnl >= 0 ? '+' : '') + pnl.toFixed(0) + '%', W - 22, 48, 44, good ? '#19d68b' : '#ff4757', 'right');
      if (phase === 'bet') text(Math.max(0, T * (1 - k)).toFixed(1) + ' s', W - 22, 80, 24, '#f4ecd6', 'right', 500);
      else { x.fillStyle = won ? 'rgba(10,60,40,.82)' : 'rgba(80,10,16,.82)'; x.fillRect(0, H - 96, W, 96); text(won ? 'TAKE PROFIT' : 'LIQUIDATED', W / 2, H - 46, 58, '#fff', 'center'); text(won ? 'Withdrawing Pip to somewhere new' : 'They heard that. Run.', W / 2, H - 14, 24, won ? '#9af0c8' : '#ffb3b8', 'center', 500); }
    }
    paint(0); tex.needsUpdate = true;
    things.push({
      site: choice,
      reset() { mustExit = false; phase = 'idle'; cool = t = 0; drawn = -1; paint(0); tex.needsUpdate = true; if (hold === this) hold = null; if (calm?.by === this) calm = null; },
      update(dt, l, inside, up) {
        cool = Math.max(0, cool - dt);
        if (phase === 'idle') {
          if ((idle += dt) > 0.5 && drawn !== -1) { drawn = -1; paint(0); tex.needsUpdate = true; }
          if (!inside || l.x < booth.x0 || l.x > booth.x1 || l.z < booth.z0 || l.z > booth.z1) { mustExit = false; return; }
          if (mustExit || cool > 0 || quest() || state.alt > 1.2 || options.practice || done.has('choice')) return;
          mustExit = true;
          pick = l.x < booth.mid ? 'long' : 'short'; won = secondTry || Math.random() < 0.5; secondTry = !won; phase = 'bet'; t = 0; hold = this; calm = { by: this, up: middle, ring: 8.5 };
          // A walk that wanders, and ends well clear of where it began
          const end = (won === (pick === 'long') ? 1 : -1) * (0.5 + Math.random() * 0.4); let v = 0, wob = 0; path = [];
          for (let i = 0; i < N; i++) { const k = i / (N - 1); wob = wob * 0.86 + (Math.random() - 0.5) * 0.3; v = end * k ** 2.2 * (k > 0.72 ? 1 : 0.35) + wob * (1 - k * 0.75) + 0.34 * Math.sin(k * 9 + end * 3) * (1 - k); path.push(clamp(v, -1.3, 1.3)); }
          seat = choice.at(booth.mid, booth.z0 + 3.3); ahead = choice.facing(booth.mid, booth.z0 + 3.3, 0); // the middle of the room, square on to the screen
          path[0] = 0; sound.play('notes', { gain: 0.8 }); announce(pick === 'long' ? 'Long' : 'Short');
          return;
        }
        t += dt;
        // Drawn in to where he can see it, and held there
        const k = 1 - Math.exp(-dt * 3.5); up.lerp(seat, k).normalize();
        for (const v of [heading, view]) v.lerp(ahead, k).addScaledVector(up, -v.dot(up)).normalize();
        if (phase === 'bet') {
          const n = Math.round(clamp(t / T, 0, 1) * N);
          if (n !== drawn) { drawn = n; paint(t / T); tex.needsUpdate = true; if (n % 12 === 0) sound.play('step', { gain: 0.5, rate: 1.6 }); }
          if (t >= T) { phase = 'result'; t = 0; paint(1); tex.needsUpdate = true; sound.play(won ? 'gate' : 'slab'); }
        } else if (t > 1.5) {
          phase = 'idle'; idle = 0; cool = won ? 14 : 6; hold = null; calm = null;
          if (won) {
            deed('choice', 'Called it');
            const big = sites.filter((s) => s !== choice && DEEDS.includes(s.id) && !done.has(s.id)), fresh = big.filter((s) => !been.has(s.id)), from = fresh.length ? fresh : big, to = from[Math.floor(Math.random() * from.length)];
            if (to) { enemies.reset({ retry: true }); jumpTo(to); dust(14, 1.8, '#fbbf12'); }
          } else { // more of them than usual, and one very big one
            for (let i = 0; i < 3; i++) raise({ usd: 4 + Math.random() * 60, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
            raise({ usd: 2600, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
            announce('Liquidated. Leave and re-enter in 6 s', 'omen');
          }
        }
      },
    });
  }

  // --- The pagoda: a fan in the floor and a hole in every floor above it ------
  const pagoda = site('pagoda'), fan = pagoda?.spots?.fan;
  if (fan) {
    const base = frame(pagoda, fan.x, fan.y + 0.14, fan.z), spin = new THREE.Matrix4(), blades = new THREE.Group();
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: '#3a4046', metalness: 0.7, roughness: 0.4 })); m.rotation.set(0.35, (i * Math.PI) / 2, 0, 'YXZ'); m.position.set(Math.cos((i * Math.PI) / 2) * 0.6, 0, -Math.sin((i * Math.PI) / 2) * 0.6); blades.add(m); }
    blades.matrixAutoUpdate = false; blades.matrix.copy(base); scene.add(blades);
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const px = Math.random() * 64, py = Math.random() * 256, len = 40 + Math.random() * 90, g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.25 + Math.random() * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const o of [0, -256]) x.fillRect(px, py + o, 1.5 + Math.random() * 2, len); }
    const wind = new THREE.CanvasTexture(c); wind.wrapS = wind.wrapT = THREE.RepeatWrapping; wind.repeat.set(3, 1.5);
    const H = fan.top - fan.y, draught = fixed(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, H, 20, 1, true).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ map: wind, color: '#8fe4ff', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), base);
    scene.add(draught);
    const centre = pagoda.at(fan.x, fan.z);
    let lift = 0, cool = 0, turn = 0;
    things.push({
      site: pagoda,
      reset() { lift = cool = 0; },
      update(dt, l, inside, up, seen) {
        blades.visible = draught.visible = seen;
        if (!inside) return;
        turn += dt * 15; blades.matrix.copy(base).multiply(spin.makeRotationY(turn)); blades.matrixWorldNeedsUpdate = true; wind.offset.y -= dt * 1.3;
        cool -= dt;
        if (lift > 0) { lift -= dt; up.lerp(centre, 1 - Math.exp(-dt * 7)).normalize(); state.speed = Math.min(state.speed, 1.5); } // straight up the middle
        else if (cool <= 0 && Math.hypot(l.x - fan.x, l.z - fan.z) < fan.r - 0.15 && state.alt < fan.y + 1.7 && state.alt > fan.y - 0.4) {
          deed('pagoda', 'Up through the roof'); state.vy = 33.5; state.grounded = false; state.alt = Math.max(state.alt, fan.y + 0.06); lift = 0.62; cool = 1.2;
          sound.play('unfurl'); sound.play('wings', { gain: 1, rate: 0.8 }); sound.play('gate', { gain: 0.5, rate: 1.5 }); dust(14, 1.8, '#9fe8ff');
        }
      },
    });
  }

  // --- Wall Street: the opening bell ------------------------------------------
  const street = site('wall-street'), bell = street?.spots?.bell;
  if (bell) {
    const hang = frame(street, bell.x, bell.y, bell.z), swing = new THREE.Matrix4(), body = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: '#d9a63a', metalness: 0.55, roughness: 0.36, emissive: '#3a2606', side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.6, roughness: 0.5 });
    const shape = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0], [0.38, -0.05], [0.62, -0.3], [0.74, -0.8], [0.86, -1.45], [1.12, -2.0], [1.5, -2.38], [1.42, -2.42], [1.05, -2.02], [0.78, -1.45]].map(([x, y]) => new THREE.Vector2(x, y)), 40), brass);
    body.add(shape);
    for (const y of [-0.34, -1.5, -2.3]) { const r = y < -2 ? 1.47 : y < -1 ? 0.9 : 0.66, band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 40).rotateX(Math.PI / 2), brass); band.position.y = y; body.add(band); }
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 1.5), dark); yoke.position.y = 0.12; body.add(yoke);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), dark); clapper.position.y = -2.15; body.add(clapper);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), dark); rod.position.y = -1.1; body.add(rod);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), new THREE.MeshStandardMaterial({ color: '#cdb98a', roughness: 0.9 })); rope.position.y = -2.95; body.add(rope);
    body.matrixAutoUpdate = false; body.matrix.copy(hang); scene.add(body);
    const wave = fixed(new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), frame(street, bell.x, bell.deck + 0.5, bell.z));
    const flat = wave.matrix.clone(), grow = new THREE.Matrix4(); wave.visible = false; scene.add(wave);
    const where = street.at(bell.x, bell.z), ORDER = (usd) => ({ usd, side: 'buy', ticker: 'Opening bell', note: 'They were waiting on the floor for the opening bell.', tight: where });
    let rung = 9, cool = 0, sprung = false, away = 0;
    const near = (l) => Math.hypot(l.x - bell.x, l.z - bell.z);
    things.push({
      site: street,
      reset() { rung = 9; cool = 0; sprung = false; wave.visible = false; body.matrix.copy(hang); body.matrixWorldNeedsUpdate = true; },
      offer(up) { return cool <= 0 && state.alt > bell.deck - 0.4 && world.places.find(up) === street && near(street.local(up, here)) < bell.near ? 'Ring the bell' : ''; },
      act() {
        rung = 0; cool = 5; sound.play('bell'); shake?.(0.5); dust(16, 2, '#ffd98a');
        const n = enemies.shock(where, 80, 0.72, 3.5);
        if (!deed('wall-street', 'Market open')) announce(n ? 'Market open' : 'Nobody came');
      },
      update(dt, l, inside) {
        cool -= dt; rung += dt;
        if (rung < 8) { body.matrix.copy(hang).multiply(swing.makeRotationZ(0.3 * Math.sin(rung * 4.4) * Math.exp(-rung * 0.55))); body.matrixWorldNeedsUpdate = true; }
        if (rung < 1.1) { const s = 1 + rung * 62; wave.visible = true; wave.matrix.copy(flat).multiply(grow.makeScale(s, 1, s)); wave.matrixWorldNeedsUpdate = true; wave.material.opacity = 0.75 * (1 - rung / 1.1) ** 1.5; } else wave.visible = false;
        if (!inside) { if ((away += dt) > 25) sprung = false; return; }
        away = 0;
        // Coming up to it, they all get up at once
        if (!sprung && near(l) < 12.5) { sprung = true; for (let i = 0; i < 11; i++) raise(ORDER(3 + Math.random() ** 2 * 400)); raise(ORDER(1400)); announce('The floor is waking', 'omen'); }
      },
    });
  }

  // --- The Hacker House: a lever that asks for it. Rockets for the five who shipped, and everything dead for a long way round
  // stands blinded and deaf while they go off
  const yard = site('hackers'), lever = yard?.spots?.lever;
  if (lever) {
    const base = frame(yard, lever.x, lever.y, lever.z), tip = new THREE.Matrix4(), arm = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.25, 10), new THREE.MeshStandardMaterial({ color: '#cfd4dc', metalness: 0.7, roughness: 0.3 })); rod.position.y = 0.62;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12), new THREE.MeshStandardMaterial({ color: '#e3271d', roughness: 0.3, emissive: '#7a0d08', emissiveIntensity: 0.8 })); knob.position.y = 1.3;
    arm.add(rod, knob); arm.traverse((o) => { o.castShadow = true; }); arm.matrixAutoUpdate = false; scene.add(arm);
    const set = (a) => { arm.matrix.copy(base).multiply(tip.makeRotationX(a)); arm.matrixWorldNeedsUpdate = true; };
    const glint = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); };
    const MANY = 1100, pos = new Float32Array(MANY * 3), col = new Float32Array(MANY * 3), sparks = Array.from({ length: MANY }, () => ({ life: 0, v: new THREE.Vector3(), c: new THREE.Color() }));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const sky = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.9, map: glint(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sky.frustumCulled = false; sky.visible = false; scene.add(sky);
    const where = yard.at(lever.x, lever.z), zenith = yard.at(yard.spots.sky.x, yard.spots.sky.z).clone(), TINTS = ['#ffd76a', '#5ad0ff', '#ff8fb8', '#9d8cff', '#6fe0a8', '#ffffff', '#ff6a3a'];
    const p3 = new THREE.Vector3(), dir = new THREE.Vector3(), tint = new THREE.Color();
    let pull = 0, cool = 0, show = 0, next = 0, at = 0, live = false;
    const shell = () => {
      p3.copy(yard.at(yard.spots.sky.x + (Math.random() - 0.5) * 22, yard.spots.sky.z + (Math.random() - 0.5) * 18)).multiplyScalar(R + 13 + Math.random() * 12);
      tint.set(TINTS[Math.floor(Math.random() * TINTS.length)]); const speed = 6 + Math.random() * 5, ring = Math.random() < 0.3;
      for (let i = 0; i < 100; i++) {
        const k = at++ % MANY, s = sparks[k]; dir.randomDirection(); if (ring) dir.addScaledVector(zenith, -dir.dot(zenith)).normalize();
        s.v.copy(dir).multiplyScalar(speed * (ring ? 1 : 0.55 + Math.random() * 0.45)); s.life = 1.3 + Math.random() * 0.9; s.c.copy(tint); if (i % 5 === 0) s.c.set('#ffffff');
        pos[k * 3] = p3.x; pos[k * 3 + 1] = p3.y; pos[k * 3 + 2] = p3.z;
      }
      sound.play('burst', { gain: 0.8, rate: 0.55 + Math.random() * 0.5 }); live = true; sky.visible = true;
    };
    set(-0.55);
    things.push({
      site: yard,
      reset() { pull = cool = show = 0; set(-0.55); for (const s of sparks) s.life = 0; sky.visible = live = false; },
      offer(up) { return cool <= 0 && state.alt < 1.6 && world.places.find(up) === yard && Math.hypot(yard.local(up, here).x - lever.x, here.z - lever.z) < lever.near ? 'Pull the lever' : ''; },
      act() {
        pull = 0.001; cool = 22; show = 4.6; next = 0.25; sound.play('gate', { rate: 0.8 }); sound.play('bell', { gain: 0.6, rate: 1.6 }); shake?.(0.4); dust(18, 2, '#ffd76a');
        const n = enemies.shock(where, 75, 0, 4.2);
        if (!deed('hackers', 'Fireworks for the top five')) announce(n ? 'They cannot see a thing' : 'Once more for the winners');
      },
      update(dt) {
        cool -= dt;
        if (pull > 0) { pull += dt; set(-0.55 + 1.1 * (pull < 0.25 ? pull / 0.25 : pull > 3.2 ? Math.max(0, 1 - (pull - 3.2) / 0.6) : 1)); if (pull > 3.8) { pull = 0; set(-0.55); } }
        if (show > 0) { show -= dt; if ((next -= dt) <= 0) { next = 0.28 + Math.random() * 0.3; shell(); if (Math.random() < 0.4) shell(); } }
        if (!live) return;
        live = false;
        for (let k = 0; k < MANY; k++) {
          const s = sparks[k]; if (s.life <= 0) continue;
          s.life -= dt; s.v.multiplyScalar(Math.exp(-1.5 * dt)).addScaledVector(zenith, -4.5 * dt);
          pos[k * 3] += s.v.x * dt; pos[k * 3 + 1] += s.v.y * dt; pos[k * 3 + 2] += s.v.z * dt;
          const f = s.life <= 0 ? 0 : Math.min(1, s.life * 1.4) * (0.75 + 0.25 * Math.sin(s.life * 40 + k)); col[k * 3] = s.c.r * f; col[k * 3 + 1] = s.c.g * f; col[k * 3 + 2] = s.c.b * f;
          if (s.life > 0) live = true;
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; sky.visible = live;
      },
    });
  }

  // --- The dry garden: the room where the team sits, and nothing dead may go -
  const zen = site('zen'), hush = zen?.spots?.hush;
  if (hush) {
    const middle = zen.at(hush.x, hush.z); let told = false, still = 0;
    hints.set('zen', () => still > 0 ? `Breathe · ${Math.max(1, Math.ceil(3 - still))} s` : 'Stand still with the team for 3 s');
    const quiet = { site: zen, reset() { told = false; still = 0; if (calm?.by === quiet) calm = null; },
      update(dt, l, inside) {
        const within = inside && Math.abs(l.x - hush.x) < hush.hw && Math.abs(l.z - hush.z) < hush.hd && state.alt < hush.top;
        still = within && state.speed < 0.6 ? still + dt : 0; if (still > 3) deed('zen', 'Breathe in. Ship. Breathe out');
        if (within && !calm) { calm = { by: quiet, up: middle, ring: hush.ring }; if (!told) { told = true; announce('They cannot follow you in here'); } }
        else if (!within && calm?.by === quiet) calm = null;
      } };
    things.push(quiet);
  }

  // --- A trader's room: what keeps him awake ---------------------------------
  const den = site('room'), cans = den?.spots?.cans;
  if (cans) {
    const BUZZ = 15, buy = den.spots.buy; let sip = 0, cool = 0, awake = false, pressed = 0;
    const which = (l) => cans.find((c) => Math.hypot(l.x - c.x, l.z - c.z) < c.near);
    const atBuy = (l) => buy && Math.hypot(l.x - buy.x, l.z - buy.z) < buy.near;
    // What comes up the straw: three beads of it, one after the other
    const beads = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd9ee', toneMapped: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    const DUR = 2.5, mouthW = new THREE.Vector3(), q = new THREE.Vector3(); let can = null, seat = null, face = null, gulp = 0;
    const along = (pts, k, out) => { const f = clamp(k, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), a = pts[i], c = pts[i + 1], e = f - i; return den.at(a[0] + (c[0] - a[0]) * e, a[2] + (c[2] - a[2]) * e, out).multiplyScalar(R + a[1] + (c[1] - a[1]) * e); };
    const drink = { site: den, reset() { sip = cool = pressed = 0; awake = false; gear.sip = gear.buzz = gear.reach = 0; for (const m of beads) m.visible = false; if (hold === drink) hold = null; },
      offer(up) { if (sip || state.alt > 1 || world.places.find(up) !== den) return ''; const l = den.local(up, here); return cool <= 0 && which(l) ? 'Drink' : pressed <= 0 && atBuy(l) ? 'Buy INJ' : ''; },
      act(up) {
        can = which(den.local(up, here));
        if (!can) { pressed = 3; sound.play('slab', { gain: 0.6, rate: 1.8 }); if (!deed('room', awake ? 'Bought 1 INJ. Wide awake' : 'Bought 1 INJ, half asleep')) announce('Bought another'); return; }
        const dx = Math.sin(can.a), dz = Math.cos(can.a); seat = den.at(can.x + dx * 0.34, can.z + dz * 0.34); face = den.facing(can.x + dx * 0.34, can.z + dz * 0.34, can.a + Math.PI);
        sip = DUR; gulp = 0; hold = drink; },
      update(dt, l, inside, up) {
        cool -= dt; pressed -= dt;
        if (!sip) return;
        const t = DUR - (sip -= dt), k = 1 - Math.exp(-dt * 9);
        up.lerp(seat, k).normalize(); heading.lerp(face, k).addScaledVector(up, -heading.dot(up)).normalize();
        along(can.pts, 1, mouthW);
        if (t < 1.85) { // up on his toes, both hands round the straw, eyes shut, and three long pulls at it
          gear.reach = THREE.MathUtils.smoothstep(t, 0, 0.3); own(mouthW, gear.to, true); gear.sip = THREE.MathUtils.smoothstep(t, 0.2, 0.45);
          const n = Math.floor((t - 0.4) / 0.45); if (t > 0.4 && n >= gulp && gulp < 3) { gulp++; sound.play('trickle', { gain: 1, rate: 1.3 + gulp * 0.12 }); }
          beads.forEach((m, i) => { const b = (t - 0.3 - i * 0.45) / 0.5; m.visible = b > 0 && b < 1; if (m.visible) { along(can.pts, b, m.position); m.scale.setScalar(1 + 0.25 * Math.sin(b * Math.PI)); } });
        } else if (sip > 0) { // and then it hits him
          if (gear.sip) { gear.sip = gear.reach = 0; for (const m of beads) m.visible = false; sound.play('breath'); sound.play('gate', { rate: 1.3 }); shake?.(0.2); dust(14, 1.8, '#ff5fb0'); announce('No sleep'); }
          gear.buzz = Math.sin(clamp((t - 1.85) / (DUR - 1.85), 0, 1) * Math.PI);
        }
        if (sip > 0) return;
        sip = 0; gear.buzz = 0; hold = null; cool = 6; awake = true; state.boost = BUZZ;
      } };
    things.push(drink);
  }

  // --- Times Square: the top of the tower -------------------------------------
  const square = site('times-square'), crown = square?.spots?.top;
  if (crown) things.push({ site: square, reset() {}, update(dt, l, inside) { if (inside && state.grounded && state.alt > crown.y - 0.4 && Math.hypot(l.x - crown.x, l.z - crown.z) < crown.r) deed('times-square', 'Front page: not dead'); } });

  // --- Helix: all the way up the strands --------------------------------------
  const helix = site('helix'), summit = helix?.spots?.top;
  if (summit) things.push({ site: helix, reset() {}, update(dt, l, inside) { if (inside && state.grounded && state.alt > summit.y - 0.3 && Math.hypot(l.x - summit.x, l.z - summit.z) < summit.r) deed('helix', 'Order filled at the top'); } });

  // --- The subway: in at one end of the train and out at the other -------------
  const metro = site('metro'), train = metro?.spots?.train;
  if (train) { let a = false, b = false, rode = false; things.push({ site: metro, reset() { a = b = rode = false; },
    update(dt, l, inside) {
      if (!inside) { a = b = false; return; }
      if (l.x < train.x0 || l.x > train.x1 || state.alt > train.top) return;
      if (l.z < -train.far) a = true; if (l.z > train.far) b = true;
      if (a && b && !rode) { rode = true; announce('One ticket to the Moon'); } // not asked of him: the underpass is there for whoever wants it
    } }); }

  // --- The old shrine: the tunnel of red gates. Through it from one end to the other, under them or along the top, is the proof;
  // and nothing dead goes in under them or comes up there
  { const gates = site('shrine'); if (gates) { let south = false, north = false; const tunnel = { site: gates, reset() { south = north = false; if (calm?.by === tunnel) calm = null; },
    update(dt, l, inside) {
      const within = inside && gates.tunnel && gates.tunnel.inside(l);
      if (within && !calm) calm = { by: tunnel, up: gates.at(0, -8.5), ring: 15.5 }; else if (!within && calm?.by === tunnel) calm = null;
      if (!within) { south = north = false; return; }
      if (l.z < -20) south = true; if (l.z > 3) north = true;
      if (south && north) { south = north = false; deed('shrine', 'Through the red gates. Nothing dead follows him under them'); }
    } }; things.push(tunnel); } }
  // --- The old shrine: a fox fire that has to be caught, and then walks with him ---
  const shrine = site('shrine'), box = shrine?.spots?.box;
  let douse = () => {};
  if (box) {
    const glowMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(190,240,255,.85)'); g.addColorStop(0.55, 'rgba(90,170,255,.28)'); g.addColorStop(1, 'rgba(60,120,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); return new THREE.CanvasTexture(c); })();
    const flame = (size) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.scale.setScalar(size); m.frustumCulled = false; m.renderOrder = 10; m.visible = false; scene.add(m); return m; };
    const head = flame(1.5), tail = [1.1, 0.85, 0.65, 0.48, 0.34].map(flame), all = [head, ...tail];
    // Where it leads him: round the yard, down the tunnel of gates, up on the block by the fallen one, out to the great gate and back
    const W = (x, y, z) => shrine.at(x, z).multiplyScalar(R + y), rests = [W(box.x, 2.3, box.z), W(6, 1.5, 0.5), W(1, 1.5, -9), W(-5, 3.9, -7.4), W(0, 1.6, -20.5), W(-9, 1.5, 8.6)], bellAt = W(0, 4.5, 12.3);
    const LEGS = rests.length - 1, PATIENCE = 15, at = new THREE.Vector3().copy(rests[0]), from = new THREE.Vector3(), goes = new THREE.Vector3(), lift = new THREE.Vector3();
    let mode = 'ember', n = 0, fly = 1, left = 0, cool = 0, spin = 0, clock = 0;
    const send = (to) => { from.copy(at); goes.copy(to); fly = 0; sound.play('wings', { gain: 0.5, rate: 1.9 }); };
    douse = () => { mode = 'ember'; n = 0; fly = 1; cool = 6; at.copy(rests[0]); };
    things.push({ site: shrine, reset() { charm = false; douse(); cool = 0; for (const m of all) m.visible = false; },
      update(dt, l, inside, up, seen) {
        clock += dt; cool -= dt;
        const show = charm || seen; for (const m of all) m.visible = show; if (!show) return;
        if (mode === 'ember' && inside && cool <= 0 && !quest() && Math.hypot(l.x - box.x, l.z - box.z) < box.near + 1.5) { mode = 'lead'; n = 1; left = PATIENCE; send(rests[1]); sound.play('bell', { gain: 0.3, rate: 2.9 }); announce('A fox fire. Catch it'); }
        if (fly < 1) { fly = Math.min(1, fly + dt / Math.max(0.55, from.distanceTo(goes) / 17)); const k = THREE.MathUtils.smoothstep(fly, 0, 1); at.lerpVectors(from, goes, k).addScaledVector(lift.copy(at).normalize(), Math.sin(k * Math.PI) * 2.2); }
        if (mode === 'lead' && fly >= 1) {
          left -= dt;
          const reachable = inside && feet.distanceTo(at) < 2.1;
          if (reachable) { dust(8, 1.4, '#9fe8ff'); sound.play('notes', { gain: 0.7, rate: 1 + n * 0.12 }); if (n >= LEGS) { mode = 'ring'; send(bellAt); announce('Caught'); } else { n++; left = PATIENCE; send(rests[n]); announce(`${n - 1} of ${LEGS}`); } }
          else if (left <= 0) { announce('It went out. Back to the box'); douse(); cool = 2; send(rests[0]); mode = 'ember'; }
        } else if (mode === 'ring' && fly >= 1) { mode = 'charm'; charm = true; sound.play('bell'); sound.play('rope'); shake?.(0.25); dust(16, 1.8, '#9fe8ff'); if (!deed('shrine', 'A fox fire walks with him')) announce('A fox fire walks with him'); }
        else if (mode === 'charm') { if (!charm) douse(); else { spin += dt * 2.6; goes.copy(feet).addScaledVector(up, 1.25 + 0.2 * Math.sin(spin * 1.7)).addScaledVector(heading, Math.cos(spin) * 0.85).addScaledVector(lift.crossVectors(up, heading), Math.sin(spin) * 0.85); at.lerp(goes, 1 - Math.exp(-dt * 9)); } }
        // It gutters when he is taking too long, and sleeps small in the box
        const low = mode === 'lead' && left < 4.5 ? 0.55 + 0.45 * Math.sin(clock * 22) : 1, size = (mode === 'ember' ? 0.5 : mode === 'charm' ? 0.8 : 1.5) * (0.88 + 0.12 * Math.sin(clock * 9));
        head.position.copy(at).addScaledVector(lift.copy(at).normalize(), 0.12 * Math.sin(clock * 3.1)); head.scale.setScalar(size); head.material.opacity = low;
        tail.forEach((m, i) => { m.position.lerp((i ? tail[i - 1] : head).position, 1 - Math.exp(-dt * (26 - i * 3))); m.scale.setScalar(size * (0.74 - i * 0.12)); m.material.opacity = low * (0.7 - i * 0.1); });
      } });
  }

  // --- Hydro: three valves, and what comes up when they are all open -----------
  const hydro = site('hydro'), valves = hydro?.spots?.valves, vent = hydro?.spots?.vent;
  if (valves && vent) {
    // A geyser: a tight jet up the middle, a looser plume round it, drops thrown off the top, and a boil at its foot
    const soft = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const px = Math.random() * 128, py = Math.random() * 256, len = 50 + Math.random() * 120, w = 3 + Math.random() * 9, al = 0.05 + Math.random() * 0.09; for (let k = 0; k < 5; k++) { const ww = w * (1 - k / 5), g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const oy of [0, -256]) for (const ox of [0, -128]) x.fillRect(px - ww / 2 + ox, py + oy, ww, len); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const wind = soft(), H = 16, at = frame(hydro, vent.x, vent.y, vent.z), rise = { value: 0 }, gush = new THREE.Group();
    const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y * H)), 28);
    const jet = (pts, speed, strength, hot) => new THREE.Mesh(lathe(pts), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: wind }, uTime: { value: 0 }, uRise: rise, uSpeed: { value: speed }, uGain: { value: strength }, uHot: { value: hot } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `uniform float uRise; varying vec2 vUv; varying float vY, vF; void main(){ vUv = uv; vY = position.y / ${H}.; vec3 p = position; p.y *= uRise; p.xz *= mix(.55, 1., uRise); vec4 v = modelViewMatrix * vec4(p, 1.); vec3 n = normalize(normalMatrix * vec3(normal.x, 0., normal.z)); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uTime, uSpeed, uGain, uHot; varying vec2 vUv; varying float vY, vF;
        void main(){ float a = texture2D(uMap, vec2(vUv.x * 2., vY * 1.4 - uTime * uSpeed)).a, b = texture2D(uMap, vec2(vUv.x * 3. + .37, vY * 2.3 - uTime * uSpeed * 1.7)).a;
          float body = (.34 + 2.2 * a + 1.7 * b) * pow(max(vF, 1e-3), 1.4), fade = smoothstep(0., .04, vY) * (1. - smoothstep(.72, 1., vY)), foot = 1. + 1.6 * (1. - smoothstep(0., .3, vY));
          float k = body * fade * foot * uGain; vec3 c = mix(vec3(1., .46, .12), vec3(1., .86, .58), clamp(uHot * body * .7, 0., 1.)); gl_FragColor = vec4(c * k, 1.); }`,
    }));
    const core = jet([[0.62, 0], [0.5, 0.12], [0.44, 0.5], [0.6, 0.8], [1.05, 0.94], [1.6, 1]], 2.6, 0.5, 1), plume = jet([[1.55, 0], [1.05, 0.1], [0.9, 0.45], [1.25, 0.75], [2.1, 0.92], [2.9, 1]], 1.5, 0.3, 0.3);
    // Drops: up the jet, out over the top, and down again
    const N = 150, seeds = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seeds[i] = Math.random();
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    const drops = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uRise: rise, uSize: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aSeed; uniform float uTime, uRise, uSize; varying float vA; void main(){ float t = fract(uTime * (.34 + .2 * aSeed.x) + aSeed.y), a = aSeed.z * 6.2832, up = 4. * t * (1. - t * .62);
        float out_ = (.25 + 2.6 * aSeed.x) * t * t + .3 * t; vec3 p = vec3(cos(a) * out_, ${H}. * (.3 + .72 * aSeed.y * .35 + .62) * up * uRise * .58, sin(a) * out_);
        vA = smoothstep(0., .08, t) * (1. - smoothstep(.75, 1., t)) * uRise; vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = uSize * (.5 + aSeed.x) / -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .72, .36) * smoothstep(.5, .1, d) * vA, 1.); }' }));
    const boil = new THREE.Mesh(new THREE.RingGeometry(0.2, 2.5, 40, 1).rotateX(-Math.PI / 2).translate(0, 0.06, 0), new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uRise: rise }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uTime, uRise; varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x), w = .5 + .5 * sin(r * 9. - uTime * 11. + sin(a * 5.) * 1.3); gl_FragColor = vec4(vec3(1., .58, .2) * w * (1. - smoothstep(.6, 2.5, r)) * uRise * .9, 1.); }' }));
    for (const m of [plume, core, drops, boil]) { m.frustumCulled = false; m.renderOrder = 9; gush.add(m); }
    gush.matrixAutoUpdate = false; gush.matrix.copy(at); gush.visible = false; scene.add(gush);
    const centre = hydro.at(vent.x, vent.z); let open = [false, false, false], flow = 0, lift = 0, cool = 0, clock = 0;
    hints.set('hydro', () => flow > 0 ? `Ride the jet · ${Math.ceil(flow)} s` : `Open red valves · ${open.filter(Boolean).length}/3`);
    // The works: valve wheels that turn when they are opened, needles that will not keep still, steam at the joints, a light on every gauge
    const spots = hydro.spots, rot = new THREE.Matrix4(), mv = new THREE.Matrix4(), red = new THREE.MeshStandardMaterial({ color: '#c22a17', roughness: 0.45, metalness: 0.35 });
    const wheels = (spots.wheels || []).map(([x, y, z, ry]) => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 10, 28), red));
      for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8).rotateZ(i * 1.047), red));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12).rotateX(Math.PI / 2), red)); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: 0.4 })); knob.position.set(0.5, 0, 0.07); g.add(knob);
      g.matrixAutoUpdate = false; g.traverse((o) => { o.frustumCulled = false; }); scene.add(g);
      return { g, at: frame(hydro, x, y, z, ry), a: 0, to: 0 };
    });
    const needleGeo = new THREE.BoxGeometry(0.035, 0.42, 0.012).translate(0, 0.15, 0), ink = new THREE.MeshBasicMaterial({ color: '#16161a' }), bulb = new THREE.MeshBasicMaterial({ color: '#2aa568' }), GREEN = new THREE.Color('#2aa568'), HOT = new THREE.Color('#ff3b24');
    const needles = (spots.gauges || []).map(([x, y, z, s], i) => {
      const n = fixed(new THREE.Mesh(needleGeo, ink), mv), at = frame(hydro, x, y, z - 0.135, Math.PI).scale(new THREE.Vector3(s, s, s)), lamp = fixed(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), bulb), frame(hydro, x, y + s * 0.62, z - 0.12)); scene.add(n, lamp);
      return { n, at, a: 0, i };
    });
    const PUFFS = 20, puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffd9bd', transparent: true, opacity: 0.13, depthWrite: false }), PUFFS), vents = (spots.steam || []).map(([x, y, z]) => frame(hydro, x, y, z)); puffs.frustumCulled = false; puffs.visible = false; scene.add(puffs);
    let hum = 0;
    function works(dt, seen) {
      puffs.visible = seen && vents.length > 0; for (const w of wheels) w.g.visible = seen; for (const n of needles) n.n.visible = seen; if (!seen) return;
      hum += dt; const hot = flow > 0 ? 1 : 0;
      wheels.forEach((w, i) => { w.to = open[i] ? Math.PI * 5 : 0; w.a = THREE.MathUtils.damp(w.a, w.to, 2.6, dt); w.g.matrix.copy(w.at).multiply(rot.makeRotationZ(-w.a + hot * 0.025 * Math.sin(hum * 31 + i * 2))); w.g.matrixWorldNeedsUpdate = true; });
      for (const n of needles) { const want = hot ? -1.25 + 0.1 * Math.sin(hum * 23 + n.i) : 0.55 - open.filter(Boolean).length * 0.4 + 0.16 * Math.sin(hum * (1.3 + n.i * 0.4) + n.i * 2) + 0.04 * Math.sin(hum * 11 + n.i); n.a = THREE.MathUtils.damp(n.a, want, 5, dt); n.n.matrix.copy(n.at).multiply(rot.makeRotationZ(-n.a)); n.n.matrixWorldNeedsUpdate = true; }
      bulb.color.copy(hot ? (Math.sin(hum * 14) > 0 ? HOT : GREEN) : GREEN).multiplyScalar(hot ? 1.6 : 0.75 + 0.25 * Math.sin(hum * 2.4));
      if (!vents.length) return;
      const life = hot ? 1.2 : 2.6;
      for (let i = 0; i < PUFFS; i++) { // each joint lets go of a puff in its turn; with the valves open, all of them at once
        const k = ((hum + i * 1.37) / life) % 1, v = vents[i % vents.length], on = hot || Math.sin(hum * 0.5 + (i % vents.length) * 1.9) > 0.1 ? 1 : 0, s = on * (0.1 + k * (hot ? 0.75 : 0.5)) * Math.min(1, (1 - k) * 4);
        puffs.setMatrixAt(i, mv.copy(v).multiply(rot.makeTranslation(Math.sin(i * 3.1) * 0.25 * k + 0.3 * k * k, k * (hot ? 3.4 : 2.1), Math.cos(i * 1.7) * 0.25 * k)).scale(here3.set(s, s * 1.15, s)));
      }
      puffs.instanceMatrix.needsUpdate = true;
    }
    const which = (l) => valves.findIndex((v, i) => !open[i] && Math.hypot(l.x - v.x, l.z - v.z) < v.near);
    things.push({ site: hydro, reset() { open = [false, false, false]; flow = lift = cool = 0; rise.value = 0; gush.visible = false; },
      offer(up) { return flow <= 0 && state.alt < 1.6 && world.places.find(up) === hydro && which(hydro.local(up, here)) >= 0 ? 'Open the valve' : ''; },
      act(up) { const i = which(hydro.local(up, here)); if (i < 0) return; open[i] = true; const n = open.filter(Boolean).length; sound.play('scrape'); sound.play('trickle', { gain: 1, rate: 0.8 + n * 0.2 }); dust(10, 1.5, '#ff9a45');
        if (n < 3) announce(`Valve ${n} of 3`); else { flow = 40; announce('The yield is flowing. Stand on the outlet'); sound.play('quake', { gain: 0.6 }); shake?.(0.35); } },
      update(dt, l, inside, up, seen) {
        works(dt, seen);
        if (flow > 0 && (flow -= dt) <= 0) open = [false, false, false];
        const on = flow > 0 && world.places.find(up) === hydro; rise.value = THREE.MathUtils.damp(rise.value, on ? 1 : 0, on ? 3.2 : 5, dt); gush.visible = rise.value > 0.01;
        if (gush.visible) { const t = (clock += dt); for (const m of [core, plume, drops, boil]) m.material.uniforms.uTime.value = t; drops.material.uniforms.uSize.value = innerHeight * 0.55; }
        if (!on || !inside) return;
        cool -= dt;
        if (lift > 0) { lift -= dt; up.lerp(centre, 1 - Math.exp(-dt * 7)).normalize(); state.speed = Math.min(state.speed, 1.5); }
        else if (cool <= 0 && Math.hypot(l.x - vent.x, l.z - vent.z) < vent.r && state.alt < vent.y + 1.6) {
          state.vy = 30; state.grounded = false; state.alt = Math.max(state.alt, vent.y + 0.06); lift = 0.5; cool = 1.2;
          sound.play('splash'); sound.play('wings', { gain: 1, rate: 0.8 }); dust(16, 1.9, '#ff9a45'); deed('hydro', 'Staked. The yield carries him');
        }
      } });
  }

  // --- And on top of Hydro's stairs, a map of the whole planet: his once he has been up for it ---
  let mapped = false; try { mapped = localStorage.getItem('dead-chain:map') === '1'; } catch { /* private mode */ }
  const chart = hydro?.spots?.map;
  if (chart) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 180; const x = c.getContext('2d');
    x.fillStyle = '#e9dcb8'; x.fillRect(0, 0, 256, 180); x.strokeStyle = '#6b5332'; x.lineWidth = 6; x.strokeRect(8, 8, 240, 164); x.lineWidth = 2; x.setLineDash([7, 6]); x.beginPath(); x.moveTo(40, 130); x.bezierCurveTo(90, 40, 150, 150, 214, 52); x.stroke(); x.setLineDash([]);
    for (const [px, py, col] of [[40, 130, '#2e7d4f'], [108, 92, '#f07f2e'], [160, 108, '#4d7dff'], [214, 52, '#c22a17']]) { x.beginPath(); x.arc(px, py, 9, 0, 7); x.fillStyle = col; x.fill(); } x.strokeStyle = '#c22a17'; x.lineWidth = 5; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(214 - 10, 52 - 10 * k); x.lineTo(214 + 10, 52 + 10 * k); x.stroke(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })), shine = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.2, 5, 14, 1, true).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const lies = frame(hydro, chart.x, chart.y, chart.z), bob = new THREE.Matrix4(), turn2 = new THREE.Matrix4(); let clock = 0;
    for (const m of [sheet, shine]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.matrix.copy(lies); scene.add(m); }
    things.push({ site: hydro, reset() {},
      update(dt, l, inside, up, seen) {
        sheet.visible = shine.visible = seen && !mapped; if (!sheet.visible) return;
        clock += dt; sheet.matrix.copy(lies).multiply(bob.makeTranslation(0, 0.35 + 0.08 * Math.sin(clock * 2.2), 0)).multiply(turn2.makeRotationY(clock * 0.9)).multiply(offset.makeRotationX(-0.3)); sheet.matrixWorldNeedsUpdate = true;
        if (inside && state.alt > chart.floor - 0.5 && Math.hypot(l.x - chart.x, l.z - chart.z) < 1.5) { mapped = true; try { localStorage.setItem('dead-chain:map', '1'); } catch { /* private mode */ } sound.play('notes', { gain: 0.9, rate: 1.5 }); dust(14, 1.6, '#ffd27a'); announce('A map of the whole planet', 'deed'); onMap?.(); }
      } });
  }

  // --- Talis: the one picture that is not for sale ----------------------------
  const talis = site('talis'), pic = talis?.spots?.frame;
  if (pic) {
    const tex = new THREE.TextureLoader().load(pipUrl); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const hung = frame(talis, pic.x, pic.y, pic.z, pic.ry), art = fixed(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })), hung);
    art.material.color.setScalar(0.92); const big = new THREE.Vector3(pic.s, pic.s, 1), home = () => { art.matrix.copy(hung).scale(big); art.matrixWorldNeedsUpdate = true; };
    scene.add(art);
    const where = talis.at(pic.x, pic.z + 6), GUARD = (usd) => ({ usd, side: 'sell', ticker: 'Talis security', note: 'Pip took the one picture at Talis that was not for sale.', tight: where });
    const {pocket: pouch, roll} = makePocket(pip.body);
    const M = new THREE.Matrix4();
    const stow = (k) => {
      // The roll drops through the lip; only the top half and seal stay visible.
      const ease = THREE.MathUtils.smoothstep(k,0,1);
      roll.position.set(-.14*(1-ease), .21 + .45*(1-ease) - .035*Math.sin(k*Math.PI*2)*ease, -.13*(1-ease));
      roll.rotation.set(.15*(1-ease), .52*(1-ease), .25*(1-ease));
    };
    stow(1);
    let has = false, gone = done.has('talis'), took = 0; art.visible = !gone; pouch.visible = gone; home();
    hints.set('talis', () => has ? 'Run out of the gallery' : 'Take Pip #1 from the wall');
    things.push({ site: talis, reset() { has = false; took = 0; gone = done.has('talis'); art.visible = !gone; pouch.visible = gone; stow(1); gear.roll = 0; if (hold === this) hold = null; home(); },
      offer(up) { if (has || gone || took || state.alt > 1.2 || world.places.find(up) !== talis) return ''; const l = talis.local(up, here); return Math.hypot(l.x - pic.x, l.z - (pic.z + 1.2)) < pic.near ? 'Steal the Pip' : ''; },
      act() { took = 0.001; hold = this; gear.reach = 1; own(hung4.setFromMatrixPosition(hung), gear.to, true); sound.play('slab'); },
      update(dt, l, inside, up) {
        if (took) { // both hands up to it, and it comes off the wall rolling itself shut
          took += dt; const k = Math.min(1, took / 0.75);
          const wrap = THREE.MathUtils.smoothstep(k, 0, .62), stash = THREE.MathUtils.smoothstep(k, .57, 1);
          art.matrix.copy(hung).scale(big).multiply(M.makeScale(1 - wrap*.968, 1 - wrap*.61, 1));
          art.visible = k < .62; art.matrixWorldNeedsUpdate = true;
          pouch.visible = k >= .61;
          if (pouch.visible) stow(stash);
          gear.reach = 1 - stash;
          if (k >= 1) { took = 0; hold = null; has = true; art.visible = false; roll.visible = true; gear.reach = 0; gear.roll = 0; sound.play('bell', { gain: 0.5, rate: 2.2 }); sound.play('rope'); shake?.(0.3); announce('Alarm. Run out of the gallery with it', 'omen'); for (let i = 0; i < 6; i++) raise(GUARD(20 + Math.random() * 260)); }
          return;
        }
        if (has && !inside && world.places.find(up) !== talis) { has = false; gone = true; gear.roll = 0; dust(14, 1.6, '#efe6cf'); sound.play('notes', { gain: 0.8, rate: 1.3 }); if (!deed('talis', 'Got away with Pip #1. It’s safe in his pocket')) announce('Got away with it'); }
      } });
  }

  // --- Canary: a slingshot in the cage, and the one that got out ---------------
  const canary = site('canary'), cage = canary?.spots?.cage, perches = canary?.spots?.perches;
  if (cage && perches) {
    const gold = new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#6a4c00', roughness: 0.6 }), beak = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.5 }), ink = new THREE.MeshBasicMaterial({ color: '#111' });
    const bird = new THREE.Group(), part = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); bird.add(o); return o; };
    part(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 0.92, 1.25), gold, 0, 0.3, 0); part(new THREE.SphereGeometry(0.2, 12, 9), gold, 0, 0.62, 0.22); part(new THREE.ConeGeometry(0.07, 0.2, 8).rotateX(Math.PI / 2), beak, 0, 0.6, 0.46);
    for (const k of [-1, 1]) part(new THREE.SphereGeometry(0.03, 6, 5), ink, k * 0.1, 0.68, 0.36);
    part(new THREE.BoxGeometry(0.2, 0.05, 0.42).rotateX(0.5), gold, 0, 0.34, -0.5);
    const wings = [-1, 1].map((k) => { const w = part(new THREE.SphereGeometry(0.26, 10, 6).scale(1, 0.14, 0.7).translate(k * 0.2, 0, 0), gold, k * 0.2, 0.4, -0.02); w.userData.k = k; return w; });
    bird.matrixAutoUpdate = false; bird.frustumCulled = false; scene.add(bird);
    const band = new THREE.MeshStandardMaterial({ color: '#d73526', roughness: .63 });
    const leather = new THREE.MeshStandardMaterial({ color: '#54291b', roughness: .81 });
    const sling = makeSling();
    sling.matrixAutoUpdate = false; scene.add(sling);
    // The two bands and the pouch between them: wherever the forks are, and wherever the pouch has been pulled to
    const Y = new THREE.Vector3(0, 1, 0), tip = new THREE.Vector3(), straps = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0), band); m.frustumCulled = false; scene.add(m); return m; }), pouch = new THREE.Mesh(new THREE.SphereGeometry(.056, 12, 8).scale(1.32,1,.65), leather); pouch.frustumCulled = false; scene.add(pouch);
    const string = () => { spin.extractRotation(sling.matrix); sling.quaternion.setFromRotationMatrix(spin); straps.forEach((m, i) => { tip.set(i ? 0.22 : -0.22, 0.77, 0).applyMatrix4(sling.matrix); m.position.copy(tip); side.copy(pocket).sub(tip); const l = side.length(); m.quaternion.setFromUnitVectors(Y, side.divideScalar(l || 1)); m.scale.set(1, l, 1); m.visible = sling.visible; }); pouch.position.copy(pocket); pouch.quaternion.copy(sling.quaternion); pouch.visible = sling.visible; sling.matrixWorldNeedsUpdate = true; };
    const rest = frame(canary, cage.x, cage.y, cage.z, 0.5), stone = pebble(3, 0.09);
    const atRest = () => { sling.matrix.copy(rest).scale(sized.setScalar(1.6)); pocket.set(0, 0.6, -0.07).applyMatrix4(sling.matrix); string(); };
    const P = (p) => canary.at(p[0], p[2]).multiplyScalar(R + p[1]), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), spin = new THREE.Matrix4();
    const put = (pos, turn = 0, roll = 0) => { c.copy(pos).normalize(); a.crossVectors(c, canary.forward).normalize(); b.crossVectors(a, c); m.makeBasis(a, c, b).setPosition(pos).multiply(spin.makeRotationY(turn)).multiply(offset.makeRotationZ(roll)).scale(sized.setScalar(1.4)); bird.matrix.copy(m); bird.matrixWorldNeedsUpdate = true; };
    // Halfway between two ways of lying: for lifting it out of the snow and for setting it down
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), sA = new THREE.Vector3(), sB = new THREE.Vector3(), was = new THREE.Matrix4(), goes = new THREE.Matrix4(), arms2 = new THREE.Matrix4(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    const blend = (A, B, k, lift = 0) => { A.decompose(pA, qA, sA); B.decompose(pB, qB, sB); pA.lerp(pB, k).addScaledVector(c.copy(pA).normalize(), lift); bird.matrix.compose(pA, qA.slerp(qB, k), sA.lerp(sB, k)); bird.matrixWorldNeedsUpdate = true; };
    // In the crook of his arms, on its back, head to one side
    const cradled = (up, out) => { pip.palm(0, p0); pip.palm(1, p1); left.crossVectors(up, heading).normalize(); b.copy(up).multiplyScalar(0.62).addScaledVector(left, 0.78).normalize(); c.copy(heading).multiplyScalar(0.55).addScaledVector(up, 0.6).addScaledVector(b, -(0.6 * b.dot(up))).normalize(); a.crossVectors(b, c).normalize(); c.crossVectors(a, b); return out.makeBasis(a, b, c).setPosition(p0.add(p1).multiplyScalar(0.5).addScaledVector(up, 0.07).addScaledVector(b, -0.3)).scale(sized.setScalar(1.02)); };
    const ss = THREE.MathUtils.smoothstep, face = (to, up, dt) => { side.copy(to).sub(up); side.addScaledVector(up, -side.dot(up)); if (side.lengthSq() < 1e-8) return; heading.lerp(side.normalize(), 1 - Math.exp(-dt * 10)).addScaledVector(up, -heading.dot(up)).normalize(); view.lerp(heading, 1 - Math.exp(-dt * 2)).addScaledVector(up, -view.dot(up)).normalize(); };
    let mode, at, to, t, wait, has, shot, from = new THREE.Vector3(), aim = new THREE.Vector3(), down = new THREE.Vector3(), pos = new THREE.Vector3(), miss = new THREE.Vector3(), flap = 0, snap = 9; const lay = { x: 0, z: 0 }, home = cage.home;
    const start = () => { has = false; arm.sling = false; arm.ammo = 0; arm.pull = null; shot = 0; stone.visible = false; sling.visible = true; atRest(); gear.cradle = gear.reach = gear.bow = 0; if (hold === thing) hold = null; if (done.has('canary')) { mode = 'caged'; put(pos.copy(P(home)), 2.4); } else { mode = 'perch'; at = 0; wait = 3; put(pos.copy(P(perches[0])), Math.PI); } };
    const flat = (l, p) => Math.hypot(l.x - p[0], l.z - p[2]), inCage = (l) => Math.hypot(l.x - cage.x, l.z - cage.z) < cage.r;
    // Is the canary where he is looking? He has to turn to it himself
    const lined = () => { side.copy(pos).sub(feet); c.copy(feet).normalize(); side.addScaledVector(c, -side.dot(c)).normalize(); return side.dot(view) > 0.975; };
    const loose = () => mode === 'perch' || mode === 'fly';
    hints.set('canary', () => {
      if (mode === 'down' || mode === 'fall') return 'Pick up the fallen canary';
      if (mode === 'held' || mode === 'scoop') return 'Return it to the cage';
      if (!has) return 'Take the slingshot at the cage';
      return mode === 'fly' ? 'Wait for it to land' : 'Face the canary and shoot';
    });
    const thing = { site: canary, quest: true, reset: () => start(),
      offer(up) {
        if (hold === thing || world.places.find(up) !== canary) return ''; const l = canary.local(up, here);
        if (!has && loose() && inCage(l)) return 'Take the slingshot';
        if (!has && mode === 'caged' && inCage(l)) return 'Take the slingshot';
        if (has && mode === 'caged' && arm.ammo < 3 && inCage(l)) return 'Take three stones';
        if (has && shot <= 0 && !arm.pull && arm.cool <= 0 && loose() && flat(l, mode === 'fly' ? perches[to] : perches[at]) < 16) return lined() ? 'Shoot' : 'Turn to face the canary';
        if (mode === 'down' && Math.hypot(l.x - lay.x, l.z - lay.z) < 2.2) return 'Pick it up';
        return mode === 'held' && inCage(l) ? 'Put it back' : '';
      },
      act(up) {
        const l = canary.local(up, here);
        if (!has && (loose() || mode === 'caged') && inCage(l)) { has = true; give(mode === 'caged' ? 3 : Infinity); sound.play('heave', { gain: 0.6, rate: 1.5 }); announce(mode === 'caged' ? 'Three stones. F to shoot' : 'F shoots the dead. Face the canary and press E to bring it down'); return; }
        if (has && mode === 'caged' && arm.ammo < 3 && inCage(l)) { give(3); sound.play('heave', { gain: 0.6, rate: 1.5 }); announce('Three stones'); return; }
        if (has && shot <= 0 && !arm.pull && arm.cool <= 0 && loose()) {
          const true_ = lined(); miss.copy(feet).addScaledVector(view, 15).addScaledVector(up, 9);
          shoot({ at: () => (true_ ? pos : miss), go: (out) => { shot = 0.32; from.copy(out); aim.copy(true_ ? pos : miss); stone.visible = true; thing.hit = true_ && mode === 'perch'; thing.wide = !true_; } });
          return;
        }
        if (mode === 'down') { mode = 'scoop'; t = 0; hold = thing; has = false; give(0, false); sling.visible = false; string(); was.copy(bird.matrix); sound.play('heave', { gain: 0.4, rate: 1.2 }); return; }
        if (mode === 'held') { mode = 'stow'; t = 0; hold = thing; put(pos.copy(P(home)), 2.4); goes.copy(bird.matrix); sound.play('chirp'); deed('canary', 'Caged. The canary sings again'); } // the proof is his the moment he has brought it back, whatever happens next
      },
      update(dt, l, inside, up) {
        if (shot > 0) { shot -= dt; const k = 1 - Math.max(0, shot) / 0.32; side.lerpVectors(from, aim, k); stone.matrix.makeTranslation(side.x, side.y, side.z); stone.matrixWorldNeedsUpdate = true;
          if (shot <= 0) { stone.visible = false; if (this.hit && mode === 'perch') { mode = 'fall'; t = 0; from.copy(pos); const p = perches[at]; lay.x = p[0] + 0.6; lay.z = p[2] - 1.6; down.copy(canary.at(lay.x, lay.z)); to = down.clone().multiplyScalar(R + (p[2] > 2 ? 0.6 : 0.16)); sound.play('chirp', { rate: 0.7 }); sound.play('burst', { gain: 0.5 }); } else { announce(this.wide ? 'Missed. Turn to face it first' : 'Missed. Wait till it sits'); } } }
        if (mode === 'scoop') { // down on his knees to it, both hands under it, and up into his arms
          t += dt / 0.95; const k = Math.min(1, t); face(down, up, dt);
          gear.bow = ss(k, 0, 0.3) * (1 - ss(k, 0.5, 0.85)); gear.reach = ss(k, 0.05, 0.32) * (1 - ss(k, 0.45, 0.7)); own(side.copy(down).multiplyScalar(R + state.alt + 0.3), gear.to); gear.cradle = ss(k, 0.45, 0.8);
          if (k >= 1) { mode = 'held'; hold = null; gear.bow = gear.reach = 0; sound.play('chirp'); announce('Back to the cage with it'); }
        } else if (mode === 'held') gear.cradle = 1;
        else if (mode === 'stow') { // holds it out, sets it down, and it shakes itself
          t += dt / 1.15; const k = Math.min(1, t); face(c.copy(P(home)).normalize(), up, dt);
          gear.cradle = 1 - ss(k, 0.05, 0.4); gear.reach = ss(k, 0.1, 0.45) * (1 - ss(k, 0.6, 0.9)); gear.bow = 0.6 * ss(k, 0.15, 0.45) * (1 - ss(k, 0.6, 0.9)); own(side.copy(P(home)).addScaledVector(up, 0.45), gear.to);
          if (k >= 1) { mode = 'caged'; hold = null; has = true; gear.cradle = gear.reach = gear.bow = 0; sling.visible = true; atRest(); give(3); put(pos.copy(P(home)), 2.4); sound.play('chirp'); sound.play('gate', { gain: 0.6, rate: 1.4 }); }
        }
        if (!inside && mode !== 'held') return;
        flap += dt * 26;
        const still = mode === 'perch' || mode === 'down' || mode === 'caged' || mode === 'scoop' || mode === 'held' || (mode === 'stow' && t < 0.5);
        for (const w of wings) w.rotation.z = still ? w.userData.k * -0.15 : w.userData.k * (0.2 + 0.9 * Math.sin(flap));
        if (mode === 'perch') { if ((wait -= dt) <= 0) { mode = 'fly'; t = 0; to = (at + 1 + Math.floor(Math.random() * (perches.length - 1))) % perches.length; from.copy(pos); } }
        else if (mode === 'fly') { t += dt / 0.9; aim.copy(P(perches[to])); pos.lerpVectors(from, aim, Math.min(1, t)).addScaledVector(c.copy(pos).normalize(), Math.sin(Math.min(1, t) * Math.PI) * 1.4); put(pos, Math.atan2(perches[to][0] - perches[at][0], perches[to][2] - perches[at][2])); if (t >= 1) { at = to; mode = 'perch'; wait = 2.6 + Math.random() * 2.4; put(pos.copy(aim), Math.PI); } }
        else if (mode === 'fall') { t += dt / 0.8; const k = Math.min(1, t); pos.lerpVectors(from, to, k * k); put(pos, k * 9, k * 1.6); if (k >= 1) { mode = 'down'; sound.play('land', { gain: 0.6 }); announce('Got it. Pick it up'); } }
      },
      // Once Pip stands where he stands this frame: the slingshot in his fist, the bird in his arms
      late(up) {
        if (has && sling.visible) {
          const S = .66, p = arm.pull, lock = gear.lock;
          pip.palm(0, palm);
          // Carry the forks tipped outboard. As the arms rise, cant the
          // handle across the body and line up the fork with the target.
          c.copy(heading).lerp(aimW, lock);
          if (c.lengthSq() < 1e-5) c.copy(heading);
          c.normalize(); a.crossVectors(up, c);
          if (a.lengthSq() < 1e-5) a.crossVectors(up, heading);
          a.normalize().applyAxisAngle(c, -.31 + .92*lock + .095*Math.sin(gear.step)*gear.stride*(1-lock));
          b.crossVectors(c,a);
          sling.matrix.makeBasis(a, b, c).setPosition(palm.addScaledVector(b, -.145*S)).scale(sized.setScalar(S));
          if (p && !p.let) {
            pip.palm(1, pocket); snap = 0; stone.visible = true;
            // For the first instant of pickup the pebble stays in the pouch.
            side.set(0,.67,-.065).applyMatrix4(sling.matrix);
            pocket.lerp(side, 1-ss(p.t,0,.105));
            stone.matrix.makeTranslation(pocket.x,pocket.y,pocket.z); stone.matrixWorldNeedsUpdate = true;
          } else {
            if (snap === 0 && shot <= 0) stone.visible = false;
            snap = p ? Math.max(.0001, p.t-DRAW) : 9;
            pocket.set(0,.674,-.067+.28*Math.exp(-snap*14)*Math.cos(snap*49)).applyMatrix4(sling.matrix);
          }
          string();
        }
        if (mode === 'scoop') blend(was, cradled(up, arms2), ss(Math.min(1, t), 0.36, 0.8), Math.sin(ss(Math.min(1, t), 0.36, 0.8) * Math.PI) * 0.12);
        else if (mode === 'held') { bird.matrix.copy(cradled(up, arms2)); bird.matrixWorldNeedsUpdate = true; }
        else if (mode === 'stow') { const k = ss(Math.min(1, t), 0.2, 0.62); blend(cradled(up, arms2), goes, k, Math.sin(k * Math.PI) * 0.3); }
      } };
    quest = () => mode !== 'caged' && (has || mode === 'fall' || mode === 'down' || mode === 'scoop' || mode === 'held' || mode === 'stow');
    start(); things.push(thing);
  }

  // --- Inj Lounge: one record left, and they cannot help themselves ------------
  const lounge = site('lounge'), deck = lounge?.spots?.deck, ball = lounge?.spots?.ball;
  if (deck && ball) {
    const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: '#dfe6ff', metalness: 1, roughness: 0.18, flatShading: true, emissive: '#2a2f55' })), rays = new THREE.Group(), globe = new THREE.Group();
    ['#ff4fa8', '#4d7dff', '#2fe596', '#ffd24a', '#ff4fa8', '#4d7dff'].forEach((col, i) => { const r = new THREE.Mesh(new THREE.ConeGeometry(1.5, 9, 10, 1, true).translate(0, -4.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); r.rotation.set(0.75, (i / 6) * Math.PI * 2, 0, 'YXZ'); rays.add(r); });
    globe.add(mirror, rays); globe.matrixAutoUpdate = false; globe.frustumCulled = false; const hangs = frame(lounge, ball.x, ball.y, ball.z), turn = new THREE.Matrix4(); globe.matrix.copy(hangs); scene.add(globe);
    const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 28), new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: 0.35 })), label = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.024, 20), new THREE.MeshBasicMaterial({ color: '#4d3dff' })), disc = new THREE.Group(); disc.add(vinyl, label); disc.matrixAutoUpdate = false; disc.frustumCulled = false; const plate = frame(lounge, deck.x, deck.y, deck.z); disc.matrix.copy(plate); scene.add(disc);
    const middle = lounge.at(0, 0); let party = 0, cool = 0, spin = 0, beat = 0, met = false, show = 0, told = 0;
    // The floor of light, and three places on it for whoever comes in after him
    const FLOOR = { x: 0, z: -1, half: 4.2 }, floor = lounge.at(FLOOR.x, FLOOR.z), places = [[-2.7, -0.4], [2.7, -0.4], [0, -3.6]].map(([x, z]) => lounge.at(x, z)), ring = { by: null, up: floor, ring: 7.2 };
    let laugh = 0, air = 0;
    hints.set('lounge', () => show > 0 ? `Keep dancing · ${Math.max(1, Math.ceil(10 - show))} s` :
      party > 1.6 ? 'Get on the dance floor' : cool > 0 ? `Record ready in ${Math.ceil(cool)} s` : 'Play the record at the DJ booth');
    const stop = (ran) => { if (calm === ring && (ran || laugh <= 0)) calm = null; enemies.drop(ran); show = told = 0; };
    things.push({ site: lounge, reset() { party = cool = laugh = 0; met = false; stop(true); sound.music(false); },
      offer(up) { if (cool > 0 || world.places.find(up) !== lounge) return ''; const l = lounge.local(up, here); return Math.hypot(l.x - deck.x, l.z - deck.z) < deck.near ? 'Play the record' : ''; },
      act() { party = 40; cool = 46; beat = 0; show = told = 0; sound.play('scrape', { gain: 0.5, rate: 2 }); announce('Music. Get on the dance floor'); },
      update(dt, l, inside, up, seen) {
        globe.visible = disc.visible = seen; cool -= dt;
        // On the floor with the music on, everybody dances the same dance. Five seconds in they start to miss the beat; five more and they are on their backs
        const over = inside && party > 1.6 && Math.abs(l.x - FLOOR.x) < FLOOR.half && Math.abs(l.z - FLOOR.z) < FLOOR.half; air = state.grounded ? 0 : air + dt;
        const on = over && air < 0.9; // a hop on the floor is still dancing
        if (on) {
          if (show <= 0) { ring.by = this; calm = ring; announce('Dance off. Stay on the floor'); }
          show += dt; party = Math.max(party, 2); enemies.dance(places, floor); enemies.tire(THREE.MathUtils.smoothstep(show, 5, 9.5));
          if (show > 5 && told < 1) { told = 1; announce('They are losing the beat'); }
          if (show > 10) { const n = enemies.drop(); laugh = n ? 2 : 0; if (n) enemies.jeer(floor, 2); stop(false); party = 1.5; cool = 30; sound.play('land', { gain: 1, rate: 0.6 }); shake?.(0.3); dust(14, 1.8, '#ff4fa8'); if (!deed('lounge', n ? 'Danced them into the floor. Two seconds to run' : 'Danced alone, and well')) announce(n ? 'Out cold. Two seconds to run' : 'Nobody came. Still counts'); }
        } else if (show > 0) { stop(true); if (inside) announce('He left the floor'); }
        if (laugh > 0 && (laugh -= dt) <= 0 && calm === ring) calm = null; // the rest have had their laugh
        gear.dance = THREE.MathUtils.damp(gear.dance, on && state.speed < 1.5 ? 1 : 0, 10, dt); sound.music(party > 0 && seen && !state.paused);
        if (!inside) return;
        if (!met) { met = true; raise({ usd: 240, who: 'santa', side: 'buy', ticker: 'Gift', note: 'Santa was at the Inj Lounge. He brought nothing.', tight: lounge.at(0, 9) }); }
        spin += dt * (party > 0 ? 3.2 : 0.5); globe.matrix.copy(hangs).multiply(turn.makeRotationY(spin)); globe.matrixWorldNeedsUpdate = true; rays.visible = party > 0;
        disc.matrix.copy(plate).multiply(turn.makeRotationY(-spin * (party > 0 ? 2.2 : 0))); disc.matrixWorldNeedsUpdate = true;
        if (party > 0) party -= dt;
      } });
  }

  return {
    get busy() { return !!hold; },
    get safe() { return calm; },
    get birdQuest() { return quest(); },
    hint: id => hints.get(id)?.(),
    get deeds() { return [done.size, DEEDS.length]; },
    get mapped() { return mapped; },
    did: (id) => done.has(id),
    asks: (id) => DEEDS.includes(id),
    spare() { if (!charm) return false; charm = false; douse(); sound.play('bell', { gain: 0.4, rate: 2.6 }); dust(20, 2.2, '#9fe8ff'); announce('The fox fire went for him instead. Run', 'omen'); return true; },
    reset(keep = false) { if (!keep) rewind(done); onDeed?.(done.size, DEEDS.length); been.clear(); hold = calm = null; gear.dance = 0; arm.cool = arm.scoop = 0; arm.ball = false; arm.pull = null; gear.sling = gear.ball = gear.cradle = gear.reach = gear.bow = gear.draw = gear.roll = gear.sip = gear.buzz = 0; gear.aim = null; held.visible = false; for (const s of arm.shots) s.mesh.visible = false; arm.shots.length = 0; for (const t of things) t.reset(); told(); },
    offer(up, st) { const first = quest(); for (const t of things) { if (first && !t.quest) continue; const o = t.offer?.(up, st); if (o) return o; } return ''; },
    act(up, st) { const first = quest(); for (const t of things) { if (!t.offer?.(up, st)) continue; if (first && !t.quest) { nag(); return; } t.act(up, st); return; } },
    // After Pip has been put where he stands: whatever he carries follows his hands
    late(up) { inHand(up); for (const t of things) t.late?.(up); },
    fire(up) { fire(up); },
    update(dt, running, up) {
      if (running) arms(dt, up);
      const at = world.places.find(up); if (at && running) been.add(at.id);
      for (const t of things) { const inside = running && t.site === at; if (inside) t.site.local(up, here); t.update(dt, here, inside, up, t.site === at); } // the last: Pip is here, running or lying dead
    },
  };
}
