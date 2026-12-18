// Things to do in the places: bet his life on a chart, ring a bell, drink what
// the trader left on his desk. Each place says where its things stand
// (site.spots); this file makes the parts that move and decides what happens.
import * as THREE from 'three';
import { R } from './sphere.js';

const { clamp, lerp, damp } = THREE.MathUtils;
const SANS = "'Barlow Condensed', sans-serif";

// A spot on a site's own map as a matrix: x right, y up, z ahead, turned by ry
function frame(site, x, y, z, ry = 0, out = new THREE.Matrix4()) {
  const d = site.at(x, z);
  return out.makeBasis(site.facing(x, z, ry + Math.PI / 2), d, site.facing(x, z, ry)).setPosition(d.clone().multiplyScalar(R + y));
}
const fixed = (mesh, m) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.frustumCulled = false; return mesh; };

export function createDoings(scene, world, { enemies, sound, state, announce, jumpTo, dust, heading, view, shake }) {
  const sites = world.sites.sites, site = (id) => sites.find((s) => s.id === id);
  const been = new Set(), here = { x: 0, z: 0 };
  const things = [];
  let hold = null, calm = null; // what has hold of Pip, and where nobody can follow him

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
            const big = sites.filter((s) => s !== choice && !s.id.startsWith('park')), fresh = big.filter((s) => !been.has(s.id)), from = fresh.length ? fresh : big, to = from[Math.floor(Math.random() * from.length)];
            enemies.reset(); jumpTo(to); dust(14, 1.8, '#fbbf12');
          } else { // more of them than usual, and one very big one
            for (let i = 0; i < 7; i++) enemies.offer({ usd: 4 + Math.random() * 60, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
            enemies.offer({ usd: 2600, side: 'sell', ticker: 'Liquidation', note: 'Pip went ' + pick + ' at Choice with his life as margin.', tight: true });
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
      update(dt, l, inside, up) {
        blades.visible = draught.visible = inside;
        if (!inside) return;
        turn += dt * 15; blades.matrix.copy(base).multiply(spin.makeRotationY(turn)); blades.matrixWorldNeedsUpdate = true; wind.offset.y -= dt * 1.3;
        cool -= dt;
        if (lift > 0) { lift -= dt; up.lerp(centre, 1 - Math.exp(-dt * 7)).normalize(); state.speed = Math.min(state.speed, 1.5); } // straight up the middle
        else if (cool <= 0 && Math.hypot(l.x - fan.x, l.z - fan.z) < fan.r - 0.15 && state.alt < fan.y + 1.7 && state.alt > fan.y - 0.4) {
          state.vy = 33.5; state.grounded = false; state.alt = Math.max(state.alt, fan.y + 0.06); lift = 0.62; cool = 1.2;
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
      reset() { rung = 9; cool = 0; sprung = false; wave.visible = false; body.matrix.copy(hang); },
      offer(up) { return cool <= 0 && state.alt > bell.deck - 0.4 && world.places.find(up) === street && near(street.local(up, here)) < bell.near ? 'Ring the bell' : ''; },
      act() {
        rung = 0; cool = 5; sound.play('bell'); shake?.(0.5); dust(16, 2, '#ffd98a');
        const n = enemies.shock(where, 80, 0.72, 3.5);
        announce(n ? 'Market open' : 'Nobody came');
      },
      update(dt, l, inside) {
        cool -= dt; rung += dt;
        if (rung < 8) { body.matrix.copy(hang).multiply(swing.makeRotationZ(0.3 * Math.sin(rung * 4.4) * Math.exp(-rung * 0.55))); body.matrixWorldNeedsUpdate = true; }
        if (rung < 1.1) { const s = 1 + rung * 62; wave.visible = true; wave.matrix.copy(flat).multiply(grow.makeScale(s, 1, s)); wave.matrixWorldNeedsUpdate = true; wave.material.opacity = 0.75 * (1 - rung / 1.1) ** 1.5; } else wave.visible = false;
        if (!inside) { if ((away += dt) > 25) sprung = false; return; }
        away = 0;
        // Coming up to it, they all get up at once
        if (!sprung && near(l) < 12.5) { sprung = true; for (let i = 0; i < 11; i++) enemies.offer(ORDER(3 + Math.random() ** 2 * 400)); enemies.offer(ORDER(1400)); announce('The floor is waking', 'omen'); }
      },
    });
  }

  // --- The dry garden: the room where the team sits, and nothing dead may go -
  const zen = site('zen'), hush = zen?.spots?.hush;
  if (hush) {
    const middle = zen.at(hush.x, hush.z); let told = false;
    const quiet = { site: zen, reset() { told = false; if (calm?.by === quiet) calm = null; },
      update(dt, l, inside) {
        const within = inside && Math.abs(l.x - hush.x) < hush.hw && Math.abs(l.z - hush.z) < hush.hd && state.alt < hush.top;
        if (within && !calm) { calm = { by: quiet, up: middle, ring: hush.ring }; if (!told) { told = true; announce('They cannot follow you in here'); } }
        else if (!within && calm?.by === quiet) calm = null;
      } };
    things.push(quiet);
  }

  // --- A trader's room: what keeps him awake ---------------------------------
  const den = site('room'), cans = den?.spots?.cans;
  if (cans) {
    const BUZZ = 15; let sip = 0, cool = 0;
    const which = (l) => cans.find((c) => Math.hypot(l.x - c.x, l.z - c.z) < c.near);
    const drink = { site: den, reset() { sip = cool = 0; if (hold === drink) hold = null; },
      offer(up) { return cool <= 0 && !sip && state.alt < 0.6 && world.places.find(up) === den && which(den.local(up, here)) ? 'Drink' : ''; },
      act() { sip = 0.7; hold = drink; sound.play('trickle', { gain: 1, rate: 1.5 }); },
      update(dt) {
        cool -= dt;
        if (!sip) return;
        if ((sip -= dt) > 0) return;
        sip = 0; hold = null; cool = 6; state.boost = BUZZ; sound.play('gate', { rate: 1.3 }); sound.play('breath'); dust(14, 1.8, '#ff5fb0'); announce('No sleep');
      } };
    things.push(drink);
  }

  return {
    get busy() { return !!hold; },
    get safe() { return calm; },
    reset() { been.clear(); hold = calm = null; for (const t of things) t.reset(); },
    offer(up, st) { for (const t of things) { const o = t.offer?.(up, st); if (o) return o; } return ''; },
    act(up, st) { for (const t of things) if (t.offer?.(up, st)) { t.act(up, st); return; } },
    update(dt, running, up) {
      const at = world.places.find(up); if (at && running) been.add(at.id);
      for (const t of things) { const inside = running && t.site === at; if (inside) t.site.local(up, here); t.update(dt, here, inside, up); }
    },
  };
}
