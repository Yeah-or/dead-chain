// Things to do in the places: bet his life on a chart, ring a bell, drink what
// the trader left on his desk. Each place says where its things stand
// (site.spots); this file makes the parts that move and decides what happens.
import * as THREE from 'three';
import { R } from './sphere.js';
import pipUrl from './sites/pip-nft.webp';

const { clamp } = THREE.MathUtils;
const SANS = "'Barlow Condensed', sans-serif";

// A spot on a site's own map as a matrix: x right, y up, z ahead, turned by ry
function frame(site, x, y, z, ry = 0, out = new THREE.Matrix4()) {
  const d = site.at(x, z);
  return out.makeBasis(site.facing(x, z, ry + Math.PI / 2), d, site.facing(x, z, ry)).setPosition(d.clone().multiplyScalar(R + y));
}
const fixed = (mesh, m) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.frustumCulled = false; return mesh; };

export function createDoings(scene, world, { enemies, sound, state, announce, jumpTo, dust, heading, view, shake, onDeed, onArm, feet, peace = false }) {
  const raise = (order) => { if (!peace) enemies.offer(order); }; // ?tour: nobody rises, whatever Pip does
  const sites = world.sites.sites, site = (id) => sites.find((s) => s.id === id);
  const been = new Set(), here = { x: 0, z: 0 };
  const things = [];
  let hold = null, calm = null; // what has hold of Pip, and where nobody can follow him

  // One thing to get done in each place. What is done stays done, whatever becomes of Pip
  const DEEDS = ['metro', 'choice', 'wall-street', 'times-square', 'pagoda', 'zen', 'room', 'helix', 'hydro', 'talis', 'canary', 'shrine', 'lounge'].filter((id) => site(id));
  const done = new Set(); try { for (const id of JSON.parse(localStorage.getItem('dead-chain:deeds') || '[]')) if (DEEDS.includes(id)) done.add(id); } catch { /* private mode */ }
  const deed = (id, text) => {
    if (done.has(id)) return false;
    done.add(id); try { localStorage.setItem('dead-chain:deeds', JSON.stringify([...done])); } catch { /* private mode */ }
    announce(text, 'deed'); sound.play('notes', { gain: 0.9, rate: 1.25 }); dust(18, 2, '#9dffb0'); onDeed?.(done.size, DEEDS.length, id);
    return true;
  };
  let charm = false; // from the shrine: turns one of them aside, once
  // What he can fight back with: the slingshot from the cage, or failing that a handful of snow
  const arm = { sling: false, ammo: 0, cool: 0, scoop: 0, ball: false, shots: [] };
  const told = () => onArm?.(arm.sling && arm.ammo > 0 ? `Slingshot  ${arm.ammo === Infinity ? '\u221e' : arm.ammo}` : arm.ball ? 'Snowball ready' : arm.scoop > 0 ? 'Packing snow' : 'Pack a snowball');
  const give = (n, sling = true) => { arm.sling = sling; arm.ammo = n; told(); };
  const pellet = (color, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color })); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
  const stones = [pellet('#fff3c8', 0.1), pellet('#fff3c8', 0.1)], balls = [pellet('#f4f8ff', 0.17), pellet('#f4f8ff', 0.17)], held = pellet('#f4f8ff', 0.17), goal = new THREE.Vector3();
  let fired = 0;
  const loose = (how, e, up) => { const mesh = (how === 'snow' ? balls : stones)[fired++ % 2]; mesh.visible = true; arm.shots.push({ mesh, how, e, t: 0, from: new THREE.Vector3().copy(feet).addScaledVector(up, 1.3), arc: how === 'snow' ? 1.6 : 0.5 }); };
  function fire(up) {
    if (hold || arm.cool > 0 || arm.scoop > 0) return;
    const armed = arm.sling && arm.ammo > 0, e = (armed || arm.ball) && enemies.aim(up, view, armed ? 34 : 28);
    if (armed) {
      if (!e) { announce('Nobody to shoot at'); arm.cool = 0.4; return; }
      arm.cool = 1; arm.ammo--; loose('stone', e, up); sound.play('slap', { gain: 0.8, rate: 1.7 });
      if (!arm.ammo) announce('Out of stones. There are more at the cage');
    } else if (arm.ball) {
      if (!e) { announce('Nobody to throw at'); arm.cool = 0.4; return; }
      arm.ball = false; held.visible = false; arm.cool = 0.5; loose('snow', e, up); sound.play('slap', { gain: 0.6, rate: 1.1 });
    } else if (state.grounded) { arm.scoop = 1; state.stuck = Math.max(state.stuck, 1); sound.play('tamp', { gain: 0.7, rate: 1.4 }); dust(6, 1, '#ffffff'); }
    told();
  }
  function arms(dt, up) {
    arm.cool -= dt;
    if (arm.scoop > 0 && (arm.scoop -= dt) <= 0) { arm.ball = true; sound.play('tamp', { gain: 0.6, rate: 1.9 }); told(); }
    held.visible = arm.ball && !arm.sling; if (arm.ball) carry(held, up, 1.25, -0.42, 1);
    for (let i = arm.shots.length - 1; i >= 0; i--) {
      const s = arm.shots[i]; s.t += dt / 0.3; const k = Math.min(1, s.t);
      enemies.chest(s.e, goal); side.lerpVectors(s.from, goal, k).addScaledVector(up, Math.sin(k * Math.PI) * s.arc); s.mesh.matrix.makeTranslation(side.x, side.y, side.z); s.mesh.matrixWorldNeedsUpdate = true;
      if (k < 1) continue;
      s.mesh.visible = false; arm.shots.splice(i, 1);
      const got = enemies.strike(s.e, s.how);
      if (got) sound.play(got === 'slow' ? 'splash' : 'burst', { gain: got === 'slow' ? 0.5 : 0.7, rate: got === 'slow' ? 1.6 : 1.2 });
      if (got === 'dazed') announce('Too big to drop. He is seeing stars'); else if (got === 'slow') announce('Slowed');
    }
  }
  // Streaks going up, for anything that blows or gushes
  const streaks = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const px = Math.random() * 64, py = Math.random() * 256, len = 40 + Math.random() * 90, g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.25 + Math.random() * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + Math.random() * 4, len); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); return t; };
  // Something Pip has with him: where it sits on him, by how far up, back and how big
  const hand = new THREE.Vector3(), side = new THREE.Vector3(), carried = new THREE.Matrix4(), offset = new THREE.Matrix4(), sized = new THREE.Vector3();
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
      reset() { phase = 'idle'; cool = t = 0; drawn = -1; paint(0); tex.needsUpdate = true; if (hold === this) hold = null; if (calm?.by === this) calm = null; },
      update(dt, l, inside, up) {
        cool = Math.max(0, cool - dt);
        if (phase === 'idle') {
          if ((idle += dt) > 0.5 && drawn !== -1) { drawn = -1; paint(0); tex.needsUpdate = true; }
          if (!inside || cool > 0 || state.alt > 1.2 || l.x < booth.x0 || l.x > booth.x1 || l.z < booth.z0 || l.z > booth.z1) return;
          pick = l.x < booth.mid ? 'long' : 'short'; won = Math.random() < 0.5; phase = 'bet'; t = 0; hold = this; calm = { by: this, up: middle, ring: 8.5 };
          // A walk that wanders, and ends well clear of where it began
          const end = (won === (pick === 'long') ? 1 : -1) * (0.5 + Math.random() * 0.4); let v = 0, wob = 0; path = [];
          for (let i = 0; i < N; i++) { const k = i / (N - 1); wob = wob * 0.86 + (Math.random() - 0.5) * 0.3; v = end * k ** 2.2 * (k > 0.72 ? 1 : 0.35) + wob * (1 - k * 0.75) + 0.34 * Math.sin(k * 9 + end * 3) * (1 - k); path.push(clamp(v, -1.3, 1.3)); }
          seat = choice.at(booth.mid + (pick === 'long' ? -1.9 : 1.9), booth.z0 + 2.2); ahead = choice.facing(booth.mid, booth.z0 + 2.2, 0);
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
          phase = 'idle'; idle = 0; cool = 14; hold = null; calm = null;
          if (won) {
            deed('choice', 'Called it');
            const big = sites.filter((s) => s !== choice && !s.id.startsWith('park')), fresh = big.filter((s) => !been.has(s.id)), from = fresh.length ? fresh : big, to = from[Math.floor(Math.random() * from.length)];
            enemies.reset(); jumpTo(to); dust(14, 1.8, '#fbbf12');
          } else { // more of them than usual, and one very big one
            for (let i = 0; i < 7; i++) raise({ usd: 4 + Math.random() * 60, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
            raise({ usd: 2600, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
            announce('Liquidated', 'omen');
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

  // --- The dry garden: the room where the team sits, and nothing dead may go -
  const zen = site('zen'), hush = zen?.spots?.hush;
  if (hush) {
    const middle = zen.at(hush.x, hush.z); let told = false, still = 0;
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
    const drink = { site: den, reset() { sip = cool = pressed = 0; awake = false; if (hold === drink) hold = null; },
      offer(up) { if (sip || state.alt > 1 || world.places.find(up) !== den) return ''; const l = den.local(up, here); return cool <= 0 && which(l) ? 'Drink' : pressed <= 0 && atBuy(l) ? 'Buy INJ' : ''; },
      act(up) {
        if (!which(den.local(up, here))) { pressed = 3; sound.play('slab', { gain: 0.6, rate: 1.8 }); if (!awake) announce('Too sleepy to trade. Drink first'); else if (!deed('room', 'Bought 1 INJ. Wide awake')) announce('Bought another'); return; }
        sip = 0.7; hold = drink; sound.play('trickle', { gain: 1, rate: 1.5 }); },
      update(dt) {
        cool -= dt; pressed -= dt;
        if (!sip) return;
        if ((sip -= dt) > 0) return;
        sip = 0; hold = null; cool = 6; awake = true; state.boost = BUZZ; sound.play('gate', { rate: 1.3 }); sound.play('breath'); dust(14, 1.8, '#ff5fb0'); announce('No sleep');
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
  if (train) { let a = false, b = false; things.push({ site: metro, reset() { a = b = false; },
    update(dt, l, inside) {
      if (!inside) { a = b = false; return; }
      if (l.x < train.x0 || l.x > train.x1 || state.alt > train.top) return;
      if (l.z < -train.far) a = true; if (l.z > train.far) b = true;
      if (a && b) deed('metro', 'One ticket to the Moon');
    } }); }

  // --- The old shrine: something for the box, and something back ---------------
  const shrine = site('shrine'), box = shrine?.spots?.box;
  if (box) { let cool = 0; things.push({ site: shrine, reset() { cool = 0; charm = false; },
    offer(up) { if (cool > 0 || charm || world.places.find(up) !== shrine) return ''; const l = shrine.local(up, here); return Math.hypot(l.x - box.x, l.z - box.z) < box.near ? 'Make an offering' : ''; },
    act() { cool = 4; charm = true; sound.play('rope'); sound.play('bell', { gain: 0.35, rate: 2.6 }); dust(16, 1.8, '#ffd98a'); if (!deed('shrine', 'A charm against one of them')) announce('A charm against one of them'); },
    update(dt) { cool -= dt; } }); }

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
          float body = (.34 + 2.2 * a + 1.7 * b) * pow(vF, 1.4), fade = smoothstep(0., .04, vY) * (1. - smoothstep(.72, 1., vY)), foot = 1. + 1.6 * (1. - smoothstep(0., .3, vY));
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
    const which = (l) => valves.findIndex((v, i) => !open[i] && Math.hypot(l.x - v.x, l.z - v.z) < v.near);
    things.push({ site: hydro, reset() { open = [false, false, false]; flow = lift = cool = 0; rise.value = 0; gush.visible = false; },
      offer(up) { return flow <= 0 && state.alt < 1.6 && world.places.find(up) === hydro && which(hydro.local(up, here)) >= 0 ? 'Open the valve' : ''; },
      act(up) { const i = which(hydro.local(up, here)); if (i < 0) return; open[i] = true; const n = open.filter(Boolean).length; sound.play('scrape'); sound.play('trickle', { gain: 1, rate: 0.8 + n * 0.2 }); dust(10, 1.5, '#ff9a45');
        if (n < 3) announce(`Valve ${n} of 3`); else { flow = 40; announce('The yield is flowing. Stand on the outlet'); sound.play('quake', { gain: 0.6 }); shake?.(0.35); } },
      update(dt, l, inside, up) {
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

  // --- Talis: the one picture that is not for sale ----------------------------
  const talis = site('talis'), pic = talis?.spots?.frame;
  if (pic) {
    const tex = new THREE.TextureLoader().load(pipUrl); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const hung = frame(talis, pic.x, pic.y, pic.z, pic.ry), art = fixed(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })), hung);
    art.material.color.setScalar(0.92); const big = new THREE.Vector3(pic.s, pic.s, 1), home = () => { art.matrix.copy(hung).scale(big); art.matrixWorldNeedsUpdate = true; };
    scene.add(art);
    const where = talis.at(pic.x, pic.z + 6), GUARD = (usd) => ({ usd, side: 'sell', ticker: 'Talis security', note: 'Pip took the one picture at Talis that was not for sale.', tight: where });
    let has = false, gone = done.has('talis'); art.visible = !gone; home();
    things.push({ site: talis, reset() { has = false; gone = done.has('talis'); art.visible = !gone; home(); },
      offer(up) { if (has || gone || state.alt > 1.2 || world.places.find(up) !== talis) return ''; const l = talis.local(up, here); return Math.hypot(l.x - pic.x, l.z - (pic.z + 1.2)) < pic.near ? 'Steal the Pip' : ''; },
      act() { has = true; sound.play('slab'); sound.play('bell', { gain: 0.5, rate: 2.2 }); shake?.(0.3); announce('Alarm. Get it out of here', 'omen'); for (let i = 0; i < 6; i++) raise(GUARD(20 + Math.random() * 260)); },
      update(dt, l, inside, up) {
        if (!has) return;
        carry(art, up, 2.3, 0.1, 0.78, 0.7, Math.PI); // over his head, face to whoever is behind him
        if (!inside && world.places.find(up) !== talis) { has = false; gone = true; art.visible = false; deed('talis', 'Stolen: Pip #1'); }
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
    const wood = new THREE.MeshStandardMaterial({ color: '#7b5a38', roughness: 0.8 }), band = new THREE.MeshStandardMaterial({ color: '#b3261c', roughness: 0.7 }), sling = new THREE.Group();
    const stick = (x0, y0, x1, y1, r, m) => { const l = Math.hypot(x1 - x0, y1 - y0), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); o.rotation.z = -Math.atan2(x1 - x0, y1 - y0); sling.add(o); };
    stick(0, 0, 0, 0.42, 0.05, wood); stick(0, 0.4, -0.22, 0.78, 0.04, wood); stick(0, 0.4, 0.22, 0.78, 0.04, wood); stick(-0.22, 0.76, 0, 0.6, 0.015, band); stick(0.22, 0.76, 0, 0.6, 0.015, band);
    sling.matrixAutoUpdate = false; sling.frustumCulled = false; scene.add(sling);
    const rest = frame(canary, cage.x, cage.y, cage.z, 0.5), stone = fixed(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c8' })), rest); stone.visible = false; scene.add(stone);
    const P = (p) => canary.at(p[0], p[2]).multiplyScalar(R + p[1]), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), spin = new THREE.Matrix4();
    const put = (pos, turn = 0, roll = 0) => { c.copy(pos).normalize(); a.crossVectors(c, canary.forward).normalize(); b.crossVectors(a, c); m.makeBasis(a, c, b).setPosition(pos).multiply(spin.makeRotationY(turn)).multiply(offset.makeRotationZ(roll)).scale(sized.setScalar(1.4)); bird.matrix.copy(m); bird.matrixWorldNeedsUpdate = true; };
    let mode, at, to, t, wait, has, shot, from = new THREE.Vector3(), aim = new THREE.Vector3(), down = new THREE.Vector3(), pos = new THREE.Vector3(), flap = 0; const lay = { x: 0, z: 0 };
    const start = () => { has = false; arm.sling = false; arm.ammo = 0; shot = 0; stone.visible = false; sling.visible = true; sling.matrix.copy(rest).scale(sized.setScalar(1.6)); sling.matrixWorldNeedsUpdate = true; if (done.has('canary')) { mode = 'caged'; put(pos.copy(P([cage.x + 0.5, 0.1, cage.z + 0.4])), 2.4); } else { mode = 'perch'; at = 0; wait = 3; put(pos.copy(P(perches[0])), Math.PI); } };
    start();
    const flat = (l, p) => Math.hypot(l.x - p[0], l.z - p[2]), inCage = (l) => Math.hypot(l.x - cage.x, l.z - cage.z) < cage.r;
    things.push({ site: canary, reset: start,
      offer(up) {
        if (world.places.find(up) !== canary) return ''; const l = canary.local(up, here);
        if (!has && mode !== 'held' && mode !== 'down' && inCage(l)) return 'Take the slingshot';
        if (has && mode === 'caged' && arm.ammo < 3 && inCage(l)) return 'Take three stones';
        if (has && shot <= 0 && arm.cool <= 0 && (mode === 'perch' || mode === 'fly') && flat(l, mode === 'fly' ? perches[to] : perches[at]) < 16) return 'Shoot';
        if (mode === 'down' && Math.hypot(l.x - lay.x, l.z - lay.z) < 2.2) return 'Pick it up';
        return mode === 'held' && inCage(l) ? 'Put it back' : '';
      },
      act(up) {
        const l = canary.local(up, here);
        if (!has && mode !== 'held' && mode !== 'down' && inCage(l)) { has = true; give(mode === 'caged' ? 3 : Infinity); sound.play('heave', { gain: 0.6, rate: 1.5 }); announce(mode === 'caged' ? 'Three stones. F to shoot' : 'F shoots the dead. E, under the canary, shoots it down'); return; }
        if (has && mode === 'caged' && arm.ammo < 3 && inCage(l)) { give(3); sound.play('heave', { gain: 0.6, rate: 1.5 }); announce('Three stones'); return; }
        if (has && shot <= 0 && arm.cool <= 0 && (mode === 'perch' || mode === 'fly')) { shot = 0.32; arm.cool = 1; from.copy(up).multiplyScalar(R + state.alt + 1.2); aim.copy(pos); stone.visible = true; sound.play('slap', { gain: 0.8, rate: 1.7 }); this.hit = mode === 'perch'; return; }
        if (mode === 'down') { mode = 'held'; has = false; give(0, false); sling.visible = false; sound.play('chirp'); announce('Back to the cage with it'); return; }
        if (mode === 'held') { mode = 'caged'; has = true; sling.visible = true; give(3); put(pos.copy(P([cage.x + 0.5, 0.1, cage.z + 0.4])), 2.4); sound.play('chirp'); sound.play('gate', { gain: 0.6, rate: 1.4 }); deed('canary', 'Caged. The canary sings again'); }
      },
      update(dt, l, inside, up) {
        if (has) carry(sling, up, 1.5, -0.15, 0.9, 0.3 - 0.9 * Math.max(0, arm.cool - 0.75) * 4);
        if (!inside && mode !== 'held') return;
        flap += dt * 26;
        if (shot > 0) { shot -= dt; const k = 1 - Math.max(0, shot) / 0.32; side.lerpVectors(from, aim, k); stone.matrix.makeTranslation(side.x, side.y, side.z); stone.matrixWorldNeedsUpdate = true;
          if (shot <= 0) { stone.visible = false; if (this.hit && mode === 'perch') { mode = 'fall'; t = 0; from.copy(pos); const p = perches[at]; lay.x = p[0] + 0.6; lay.z = p[2] - 1.6; down.copy(canary.at(lay.x, lay.z)); to = down.clone().multiplyScalar(R + (p[2] > 2 ? 0.6 : 0.16)); sound.play('chirp', { rate: 0.7 }); sound.play('burst', { gain: 0.5 }); } else { announce('Missed. Wait till it sits'); } } }
        const still = mode === 'perch' || mode === 'down' || mode === 'caged';
        for (const w of wings) w.rotation.z = still ? w.userData.k * -0.15 : w.userData.k * (0.2 + 0.9 * Math.sin(flap));
        if (mode === 'perch') { if ((wait -= dt) <= 0) { mode = 'fly'; t = 0; to = (at + 1 + Math.floor(Math.random() * (perches.length - 1))) % perches.length; from.copy(pos); } }
        else if (mode === 'fly') { t += dt / 0.9; aim.copy(P(perches[to])); pos.lerpVectors(from, aim, Math.min(1, t)).addScaledVector(c.copy(pos).normalize(), Math.sin(Math.min(1, t) * Math.PI) * 1.4); put(pos, Math.atan2(perches[to][0] - perches[at][0], perches[to][2] - perches[at][2])); if (t >= 1) { at = to; mode = 'perch'; wait = 2.2 + Math.random() * 2; put(pos.copy(aim), Math.PI); } }
        else if (mode === 'fall') { t += dt / 0.8; const k = Math.min(1, t); pos.lerpVectors(from, to, k * k); put(pos, k * 9, k * 1.6); if (k >= 1) { mode = 'down'; sound.play('land', { gain: 0.6 }); announce('Got it. Pick it up'); } }
        else if (mode === 'held') { pos.copy(up).multiplyScalar(R + state.alt + 1.95); c.copy(up); a.crossVectors(c, heading).normalize(); m.makeBasis(a, c, heading).setPosition(pos); bird.matrix.copy(m); bird.matrixWorldNeedsUpdate = true; }
      } });
  }

  // --- Inj Lounge: one record left, and they cannot help themselves ------------
  const lounge = site('lounge'), deck = lounge?.spots?.deck, ball = lounge?.spots?.ball;
  if (deck && ball) {
    const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: '#dfe6ff', metalness: 1, roughness: 0.18, flatShading: true, emissive: '#2a2f55' })), rays = new THREE.Group(), globe = new THREE.Group();
    ['#ff4fa8', '#4d7dff', '#2fe596', '#ffd24a', '#ff4fa8', '#4d7dff'].forEach((col, i) => { const r = new THREE.Mesh(new THREE.ConeGeometry(1.5, 9, 10, 1, true).translate(0, -4.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); r.rotation.set(0.75, (i / 6) * Math.PI * 2, 0, 'YXZ'); rays.add(r); });
    globe.add(mirror, rays); globe.matrixAutoUpdate = false; globe.frustumCulled = false; const hangs = frame(lounge, ball.x, ball.y, ball.z), turn = new THREE.Matrix4(); globe.matrix.copy(hangs); scene.add(globe);
    const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 28), new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: 0.35 })), label = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.024, 20), new THREE.MeshBasicMaterial({ color: '#4d3dff' })), disc = new THREE.Group(); disc.add(vinyl, label); disc.matrixAutoUpdate = false; disc.frustumCulled = false; const plate = frame(lounge, deck.x, deck.y, deck.z); disc.matrix.copy(plate); scene.add(disc);
    const middle = lounge.at(0, 0); let party = 0, cool = 0, spin = 0, beat = 0, met = false;
    things.push({ site: lounge, reset() { party = cool = 0; met = false; },
      offer(up) { if (cool > 0 || world.places.find(up) !== lounge) return ''; const l = lounge.local(up, here); return Math.hypot(l.x - deck.x, l.z - deck.z) < deck.near ? 'Play the record' : ''; },
      act() { party = 7; cool = 16; beat = 0; enemies.shock(middle, 45, 0, 7); sound.play('scrape', { gain: 0.5, rate: 2 }); if (!deed('lounge', 'Everybody dance')) announce('Everybody dance'); },
      update(dt, l, inside, up, seen) {
        globe.visible = disc.visible = seen; cool -= dt; if (!inside) return;
        if (!met) { met = true; raise({ usd: 240, who: 'santa', side: 'buy', ticker: 'Gift', note: 'Santa was at the Inj Lounge. He brought nothing.', tight: lounge.at(0, 9) }); }
        spin += dt * (party > 0 ? 3.2 : 0.5); globe.matrix.copy(hangs).multiply(turn.makeRotationY(spin)); globe.matrixWorldNeedsUpdate = true; rays.visible = party > 0;
        disc.matrix.copy(plate).multiply(turn.makeRotationY(-spin * (party > 0 ? 2.2 : 0))); disc.matrixWorldNeedsUpdate = true;
        if (party > 0) { party -= dt; if ((beat -= dt) <= 0) { beat = 0.44; sound.play('notes', { gain: 0.75, rate: [1, 1.19, 1.5, 1.19][Math.floor(party / 0.44) % 4] }); sound.play('step', { gain: 0.9, rate: 0.6 }); } }
      } });
  }

  return {
    get busy() { return !!hold; },
    get safe() { return calm; },
    get deeds() { return [done.size, DEEDS.length]; },
    spare() { if (!charm) return false; charm = false; sound.play('bell', { gain: 0.4, rate: 2.6 }); dust(20, 2.2, '#ffd98a'); announce('The charm broke. Run', 'omen'); return true; },
    reset() { been.clear(); hold = calm = null; arm.cool = arm.scoop = 0; arm.ball = false; held.visible = false; for (const s of arm.shots) s.mesh.visible = false; arm.shots.length = 0; for (const t of things) t.reset(); told(); },
    offer(up, st) { for (const t of things) { const o = t.offer?.(up, st); if (o) return o; } return ''; },
    act(up, st) { for (const t of things) if (t.offer?.(up, st)) { t.act(up, st); return; } },
    fire(up) { fire(up); },
    update(dt, running, up) {
      if (running) arms(dt, up);
      const at = world.places.find(up); if (at && running) been.add(at.id);
      for (const t of things) { const inside = running && t.site === at; if (inside) t.site.local(up, here); t.update(dt, here, inside, up, t.site === at); } // the last: Pip is here, running or lying dead
    },
  };
}
