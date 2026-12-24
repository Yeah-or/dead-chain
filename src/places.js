// Where things stand and what can be stood on. A site is a themed place with
// its own flat map: x to the right and z ahead, in metres from its middle.
// Everything solid in it is a box or a drum with a top Pip can land on.
// Below that map there can be a cellar, reached by stairs.
import * as THREE from 'three';
import { R, walk, anyTangent, Hash } from './sphere.js';

export { Hash };

const v = new THREE.Vector3(), t = new THREE.Vector3();
export const WALK = 0, JUMP = 1, CLIMB = 2; // ways to get about
const UP = [0.5, 1.95, 40]; // how high a step each of them manages
const NOWHERE = -60;

export class Site {
  constructor({ id, name, dir, radius, halfSide }, turn = 0) {
    Object.assign(this, { id, name, dir, radius, halfSide, solids: [], wells: [], halls: [], paves: [], lamps: [], pools: [], gates: [], wards: [] }); // wards: rooms only Pip may go into
    this.forward = anyTangent(dir).applyAxisAngle(dir, turn);
    this.right = new THREE.Vector3().crossVectors(dir, this.forward);
    this.fields = [0, 1, 2].map(() => ({ at: -1, dist: null }));
    this.near = Math.cos((radius + 6) / R);
    this.core = Math.cos(radius / R); // inside this it is the place itself, not the ground around it
  }
  // Map to planet and back
  at(x, z, out = new THREE.Vector3()) {
    const l = Math.hypot(x, z);
    if (l < 1e-5) return out.copy(this.dir);
    t.copy(this.right).multiplyScalar(x / l).addScaledVector(this.forward, z / l);
    return walk(this.dir, t, l, out);
  }
  local(dir, out = { x: 0, z: 0 }) {
    const c = dir.dot(this.dir);
    v.copy(dir).addScaledVector(this.dir, -c);
    const s = v.length(), k = s < 1e-7 ? R : (Math.atan2(s, c) * R) / s;
    out.x = v.dot(this.right) * k; out.z = v.dot(this.forward) * k;
    return out;
  }
  // A direction on the map as a tangent at that spot
  facing(x, z, angle) { const d = this.at(x, z), q = new THREE.Quaternion().setFromUnitVectors(this.dir, d); return new THREE.Vector3().copy(this.right).multiplyScalar(Math.sin(angle)).addScaledVector(this.forward, Math.cos(angle)).applyQuaternion(q); }

  // w, d: size on the map; top: height of its upper side in the middle; slope: rise per metre along its own z
  solid(x, z, w, d, top, { ry = 0, y0 = -0.5, slope = 0 } = {}) { const s = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1: top, slope, r: 0 }; this.solids.push(s); return s; }
  drum(x, z, r, top, y0 = -0.5) { this.solids.push({ x, z, hw: r, hd: r, c: 1, s: 0, y0, y1: top, slope: 0, r }); }

  bare(x, z, pad = 0) { return this.paves.some((p) => inside(p, x, z, pad)) || this.solids.some((p) => inside(p, x, z, pad)) || this.wells.some((p) => inside(p, x, z, pad + 0.6)) || this.pools.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + RIM + pad); }
  under(x, z, alt) { return alt < -0.7 && this.halls.some((h) => inside(h, x, z, 0.4)); }
  // The highest thing here that he can stand on, coming from `alt`. pad: how
  // far over an edge his feet still hold
  floor(x, z, alt, step, pad = 0.1) {
    for (const p of this.pools) { const l = Math.hypot(x - p.x, z - p.z); if (l < p.r) return p.deep; if (l < p.r + RIM) return p.rim; }
    const well = this.wells.some((w) => inside(w, x, z, 0)); // a hole in the ground: stairs down. Only what is built in it can be stood on
    let best = well || this.under(x, z, alt) ? NOWHERE : 0;
    for (const s of this.solids) {
      if (Math.abs(x - s.x) > s.hw + s.hd + 1 || Math.abs(z - s.z) > s.hw + s.hd + 1 || !inside(s, x, z, pad)) continue;
      const y = topOf(s, x, z);
      if (y > best && y <= alt + step) best = y;
    }
    // And whatever else there is to see under his feet, solid by name or not
    const f = this.field;
    if (f && best !== NOWHERE && !well) {
      const xi = Math.floor((x + f.half) / f.cell), zi = Math.floor((z + f.half) / f.cell);
      if (xi >= 0 && zi >= 0 && xi < f.n && zi < f.n) { const k = zi * f.n + xi, a = f.hi[k], b = f.lo[k]; if (a > best && a <= alt + step) best = a; else if (b > best && b <= alt + step) best = b; }
    }
    return best === NOWHERE ? -4.2 : best;
  }
  // The top of whatever stands here, piled on what he is standing on. Things
  // he would pass under don't count
  top(x, z, alt, pad) {
    let y = this.floor(x, z, alt, 0.3, pad);
    for (let more = true; more;) { more = false; for (const s of this.solids) if (s.y0 < y + 0.9 && inside(s, x, z, pad)) { const t = topOf(s, x, z); if (t > y + 1e-3) { y = t; more = true; } } }
    return y;
  }
  // An edge here that can be reached from px, pz: how high it is. null: nothing
  // here; false: something, but no way up
  grip(x, z, px, pz, alt, reach, tall) {
    let best = null, shut = false;
    for (const s of this.solids) {
      if (!inside(s, x, z, 0)) continue;
      const y = topOf(s, x, z);
      if (y < alt + 0.35 || s.y0 > alt + reach) continue;
      if (y > alt + reach || inside(s, px, pz, 0)) { shut ||= s.y0 < alt + tall; continue; }
      if (this.solids.some((o) => o !== s && o.y0 < y + tall && inside(o, x, z, 0.1) && topOf(o, x, z) > y + 0.1)) { shut = true; continue; }
      if (best === null || y > best) best = y;
    }
    return best ?? (shut ? false : null);
  }
  // The lowest thing over his head
  ceiling(x, z, alt) {
    let low = 99;
    for (const s of this.solids) if (s.y0 > alt + 0.4 && s.y0 < low && inside(s, x, z, 0)) low = s.y0;
    if (this.under(x, z, alt)) for (const h of this.halls) if (inside(h, x, z, 0)) low = Math.min(low, h.roof);
    return low;
  }
  // Push a round body out of everything it can't step on to. Returns the way
  // it was pushed, on the map, or null.
  // Nobody but Pip goes near water: to the rest a pool is a wall. He only has
  // its side to get over.
  clear(p, alt, body, step, tall, swims = false) {
    let hit = null;
    for (const o of this.pools) {
      const dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz) || 1e-4, at = swims ? (alt + step < o.rim && l > o.r - body && l < o.r + RIM ? o.r - body : 0) : l < o.r + 0.85 ? o.r + 0.85 : 0;
      if (at) { p.x = o.x + (dx / l) * at; p.z = o.z + (dz / l) * at; const k = swims ? -1 : 1; hit = { x: (dx / l) * k, z: (dz / l) * k }; }
    }
    if (!swims) for (const w of this.wards) { // something keeps everybody else out
      const dx = p.x - w.x, dz = p.z - w.z, ex = w.hw + body - Math.abs(dx), ez = w.hd + body - Math.abs(dz);
      if (ex <= 0 || ez <= 0) continue;
      if (ex < ez) { const k = Math.sign(dx) || 1; p.x = w.x + k * (w.hw + body); hit = { x: k, z: 0 }; } else { const k = Math.sign(dz) || 1; p.z = w.z + k * (w.hd + body); hit = { x: 0, z: k }; }
    }
    for (let pass = 0; pass < 2; pass++) for (const s of this.solids) {
      const dx = p.x - s.x, dz = p.z - s.z, reach = s.hw + s.hd + body;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach || s.y0 > alt + tall) continue;
      if (s.r) {
        const l = Math.hypot(dx, dz), min = s.r + body;
        if (l >= min || s.y1 <= alt + step) continue;
        const k = l > 1e-4 ? 1 / l : 0; hit = { x: dx * k, z: dz * k };
        p.x = s.x + dx * k * min; p.z = s.z + dz * k * min; continue;
      }
      const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
      const cx = Math.max(-s.hw, Math.min(s.hw, lx)), cz = Math.max(-s.hd, Math.min(s.hd, lz));
      if (s.y1 + s.slope * cz <= alt + step) continue;
      let nx = lx - cx, nz = lz - cz; const l = Math.hypot(nx, nz);
      let out;
      if (l > 1e-5) { if (l >= body) continue; nx /= l; nz /= l; out = body - l; }
      else { // right inside: leave by the nearest side
        const ex = s.hw - Math.abs(lx), ez = s.hd - Math.abs(lz);
        if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; out = ex + body; } else { nx = 0; nz = Math.sign(lz) || 1; out = ez + body; }
      }
      const wx = nx * s.c + nz * s.s, wz = -nx * s.s + nz * s.c;
      p.x += wx * out; p.z += wz * out; hit = { x: wx, z: wz };
    }
    return hit;
  }

  // The top of what stands in his way here
  ledge(x, z, alt) { let low = 99; for (const s of this.solids) if (s.y0 < alt + 1.85 && inside(s, x, z, 0.05)) { const y = topOf(s, x, z); if (y > alt + 0.45 && y < low) low = y; } return low; }

  // --- Finding the way ---------------------------------------------------
  // One square per metre, in two layers: the ground with everything on it, and
  // the cellar. A field says how many squares it is from each of them to Pip.
  chart() {
    const half = Math.ceil((this.halfSide ?? this.radius) + 3), n = half * 2, m = n * n;
    const h = new Float32Array(2 * m).fill(NaN, m);
    const wells = this.wells.length ? new Uint8Array(m) : null;
    if (wells || this.halls.length) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i + 0.5 - half, z = j + 0.5 - half, k = j * n + i;
      if (wells && this.wells.some(w => inside(w, x, z, 0))) { wells[k] = 1; h[k] = NOWHERE; }
      if (this.halls.some(q => inside(q, x, z, .35))) h[k + m] = -4.2;
    }
    // Visit each obstacle's conservative footprint in construction order.
    // The exact rotated rectangle, drum and slope tests still decide each
    // cell. This avoids scanning every prop for every metre of Times Square.
    for (const s of this.solids) {
      const pad = s.slope ? .1 : .34;
      const dx = s.r ? s.r + pad : (s.hw + pad) * Math.abs(s.c) + (s.hd + pad) * Math.abs(s.s);
      const dz = s.r ? s.r + pad : (s.hd + pad) * Math.abs(s.c) + (s.hw + pad) * Math.abs(s.s);
      const x0 = Math.max(0, Math.floor(s.x - dx + half)), x1 = Math.min(n, Math.ceil(s.x + dx + half));
      const z0 = Math.max(0, Math.floor(s.z - dz + half)), z1 = Math.min(n, Math.ceil(s.z + dz + half));
      for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
        const x = i + .5 - half, z = j + .5 - half;
        if (!inside(s, x, z, pad)) continue;
        const k = j * n + i, top = topOf(s, x, z);
        if ((top > -.6 || wells?.[k]) && s.y0 < 1.9) h[k] = Math.max(h[k], top);
        if (s.y1 < -.2 && s.y0 < -3.4 && !s.slope && !Number.isNaN(h[k + m]))
          h[k + m] = top > -1.5 ? NaN : Math.max(h[k + m], top);
      }
    }
    if (this.pools.length || this.wards.length) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i + .5 - half, z = j + .5 - half, k = j * n + i;
      for (const p of this.pools) { const l = Math.hypot(x - p.x, z - p.z); if (l < p.r + .5) h[k] = NaN; else if (l < p.r + RIM) h[k] = p.rim; }
      if (this.wards.some(w => inside(w, x, z, .5))) h[k] = NaN;
    }
    this.map = { half, n, h };
  }
  square(x, z, alt) {
    const { half, n, h } = this.map, i = Math.floor(x + half), j = Math.floor(z + half);
    if (i < 0 || j < 0 || i >= n || j >= n) return -1;
    const k = j * n + i;
    return alt < -0.7 && !Number.isNaN(h[k + n * n]) && Math.abs(h[k + n * n] - alt) < Math.abs(h[k] - alt) ? k + n * n : k;
  }
  // Work out the field for one way of getting about, with Pip at x, z
  seek(way, x, z, alt) {
    if (!this.map) this.chart();
    const f = this.fields[way], from = this.square(x, z, alt);
    if (from < 0 || from === f.at) return;
    const { n, h } = this.map, m = n * n, up = UP[way];
    const dist = (f.dist ||= new Int16Array(m * 2)), line = (this.line ||= new Int32Array(m * 2));
    dist.fill(-1); f.at = from; dist[from] = 0; line[0] = from;
    let head = 0, tail = 1;
    while (head < tail) {
      const k = line[head++], low = k >= m, b = k % m, i = b % n, j = (b - i) / n, hk = low || k !== from ? h[k] : Math.min(h[k], alt + 0.3);
      for (let s = 0; s < 4; s++) {
        const a = i + (s === 0) - (s === 1), c = j + (s === 2) - (s === 3);
        if (a < 0 || c < 0 || a >= n || c >= n) continue;
        for (let layer = 0; layer < 2; layer++) {
          const q = c * n + a + layer * m;
          if (dist[q] >= 0 || Number.isNaN(h[q])) continue;
          const rise = hk - h[q]; // from there up to here
          if (rise > up || (layer !== +low && Math.abs(rise) > 0.75) || (way === WALK && rise < -3)) continue;
          dist[q] = dist[k] + 1; line[tail++] = q;
        }
      }
    }
  }
  // Can he simply run there in a straight line?
  straight(way, ax, az, alt, bx, bz, end) {
    if (!this.map) this.chart();
    const { h } = this.map, l = Math.hypot(bx - ax, bz - az), steps = Math.ceil(l / 0.6), nx = ((bz - az) / (l || 1)) * 0.4, nz = (-(bx - ax) / (l || 1)) * 0.4;
    for (const side of [-1, 1]) {
      let y = alt;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, k = this.square(ax + (bx - ax) * t + nx * side, az + (bz - az) * t + nz * side, y);
        if (k < 0) { y = 0; continue; }
        const to = h[k];
        if (Number.isNaN(to) || to - y > UP[way] || y - to > 3) return false;
        y = to;
      }
      if (Math.abs(y - end) > 1.2) return false;
    }
    return true;
  }
  // Which way to go from here: a point a few squares on, and how high it is
  guide(way, x, z, alt, out) {
    const f = this.fields[way];
    if (!f.dist) return null;
    const { half, n, h } = this.map, m = n * n;
    let k = this.square(x, z, alt);
    if (k < 0) return null;
    if (f.dist[k] < 0 || Math.abs(h[k] - alt) > 0.8) { // brushing along a wall: the nearest square he could be on
      const l = k >= m ? m : 0, b = k - l, i = b % n, j = (b - i) / n; let near = 9; k = -1;
      for (let c = Math.max(0, j - 2); c <= Math.min(n - 1, j + 2); c++) for (let a = Math.max(0, i - 2); a <= Math.min(n - 1, i + 2); a++) {
        const q = c * n + a + l; if (f.dist[q] < 0 || Math.abs(h[q] - alt) > 0.55) continue;
        const d = Math.hypot(a + 0.5 - half - x, c + 0.5 - half - z); if (d < near) { near = d; k = q; }
      }
      if (k < 0) return null;
      if (near > 0.75) { const s = k % m; out.x = (s % n) + 0.5 - half; out.z = Math.floor(s / n) + 0.5 - half; out.left = f.dist[k]; out.climb = null; return out; }
    }
    out.left = f.dist[k]; out.climb = null;
    let here = h[k];
    for (let go = 0; go < 3 && f.dist[k] > 0; go++) {
      const layer = k >= m ? 1 : 0, b = k % m, i = b % n, j = (b - i) / n;
      let best = k;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, c = j + dj;
        if (a < 0 || c < 0 || a >= n || c >= n || (!di && !dj)) continue;
        for (let l = 0; l < 2; l++) {
          const q = c * n + a + l * m;
          if (f.dist[q] < 0 || f.dist[q] >= f.dist[best]) continue;
          const rise = h[q] - here;
          if (rise > UP[way] || (l !== layer && Math.abs(rise) > 0.75)) continue;
          if (di && dj) { // no cutting corners
            const p = j * n + a + layer * m, r = c * n + i + layer * m;
            if (!(Math.abs(h[p] - here) < 0.5) || !(Math.abs(h[r] - here) < 0.5) || Math.abs(rise) > 0.5) continue;
          }
          best = q;
        }
      }
      if (best === k) break;
      const rise = h[best] - here, bb = best % m;
      out.x = (bb % n) + 0.5 - half; out.z = Math.floor(bb / n) + 0.5 - half;
      if (Math.abs(rise) > 0.5) { out.climb = h[best]; break; }
      k = best; here = h[best];
    }
    return out;
  }
}

const RIM = 0.95; // how wide the edge of a pool is
const inside = (s, x, z, pad) => {
  const dx = x - s.x, dz = z - s.z;
  if (s.r) return dx * dx + dz * dz < (s.r + pad) ** 2;
  return Math.abs(dx * s.c - dz * s.s) < s.hw + pad && Math.abs(dx * s.s + dz * s.c) < s.hd + pad;
};
const topOf = (s, x, z) => (s.slope ? s.y1 + s.slope * Math.max(-s.hd, Math.min(s.hd, (x - s.x) * s.s + (z - s.z) * s.c)) : s.y1);
export const area = (x, z, w, d, ry = 0, r = 0) => ({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), r });

const back = new THREE.Vector3(), t2 = new THREE.Vector3(), p0 = { x: 0, z: 0 }, lerpTo = (a, b, k) => a + (b - a) * k;
export function createPlaces(sites) {
  const p = { x: 0, z: 0 };
  // Insert in map order so overlapping sites keep the original priority.
  // The arc radius bounds the shorter chord. Only the dot test admits a site.
  const nearby = new Hash(16, 6);
  // Prepare the fixed height grids before the first chase. The live Helix
  // treads attach later and must never be baked into these maps.
  for (const site of sites) {
    nearby.add({ dir: site.dir, r: site.radius, site });
    if (!site.map) site.chart();
    site.seekLimit = Math.cos((site.radius + 45) / R) - 1e-8;
  }
  let turn = 0, wait = 0, clock = 0;
  return {
    sites,
    // The site around a point, if any
    find(dir) {
      // Where the grounds of two overlap, the one he is actually standing in comes before the one he is only near
      let around = null;
      for (const { site } of nearby.near(dir)) { const d = site.dir.dot(dir); if (d > site.core) return site; if (!around && d > site.near) around = site; }
      return around;
    },
    floor(dir, alt, step, pad) { const s = this.find(dir); if (!s) return 0; s.local(dir, p); return s.floor(p.x, p.z, alt, step, pad); },
    top(dir, alt, pad) { const s = this.find(dir); if (!s) return 0; s.local(dir, p); return s.top(p.x, p.z, alt, pad); },
    grip(dir, from, alt, reach, tall) { const s = this.find(dir); if (!s) return null; s.local(dir, p); s.local(from, p0); return s.grip(p.x, p.z, p0.x, p0.z, alt, reach, tall); },
    ceiling(dir, alt) { const s = this.find(dir); if (!s) return 99; s.local(dir, p); return s.ceiling(p.x, p.z, alt); },
    // How far back from a point `lift` above someone a camera can stand
    room(dir, view, alt, most, lift) {
      const s = this.find(dir);
      if (!s) return most;
      const y = alt + lift;
      for (let d = 1.2; d < most; d += 0.45) {
        s.local(walk(dir, back.copy(view).negate(), d, t2), p);
        if (s.under(p.x, p.z, alt) !== s.under(s.local(dir, p0).x, p0.z, alt) && !s.wells.some((w) => inside(w, p.x, p.z, 0.1)) && alt < -1) return Math.max(2.2, d - 0.6);
        const h = lerpTo(1, lift, d / most) + alt;
        if (s.solids.some((o) => o.y1 - o.y0 > 1 && o.y0 < h && o.y1 + (o.slope ? o.hd * Math.abs(o.slope) : 0) > h + (o.slope ? 9 : 0) && inside(o, p.x, p.z, 0.22))) return Math.max(2.2, d - 0.5);
      }
      return most;
    },
    // Moves dir; returns the way out as a tangent
    push(dir, alt, body, step, tall, out, swims) {
      const s = this.find(dir);
      if (!s) return null;
      s.local(dir, p);
      const hit = s.clear(p, alt, body, step, tall, swims);
      if (!hit) return null;
      s.at(p.x, p.z, dir);
      return out.copy(s.right).multiplyScalar(hit.x).addScaledVector(s.forward, hit.z);
    },
    // Nothing built within r metres, and not over a stairwell
    open(dir, r) { const s = this.find(dir); if (!s) return true; s.local(dir, p); return !s.wards.some((o) => inside(o, p.x, p.z, r)) && !s.solids.some((o) => o.y0 < 2 && inside(o, p.x, p.z, r)) && !s.wells.some((o) => inside(o, p.x, p.z, r)) && !s.halls.some((o) => inside(o, p.x, p.z, r)) && !s.pools.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r + RIM + r); },
    ledge(dir, alt) { const s = this.find(dir); if (!s) return 99; s.local(dir, p); return s.ledge(p.x, p.z, alt); },
    get clock() { return clock; },
    bare(dir, pad = 0) { const s = this.find(dir); if (!s) return false; s.local(dir, p); return s.bare(p.x, p.z, pad); },
    // Keep the ways to Pip up to date, one at a time
    update(dt, up, alt) {
      clock += dt;
      if ((wait -= dt) > 0) return;
      wait = 0.07;
      let s = this.find(up), far = Infinity;
      if (!s) for (const o of sites) {
        if (o.dir.dot(up) < o.seekLimit) continue;
        const d = o.dir.angleTo(up) * R - o.radius;
        if (d < 45 && d < far) { far = d; s = o; }
      } // he has just left it: to the edge, then
      if (!s) return;
      s.local(up, p);
      // A square maze only needs a square pathfinding field, even though
      // the world must reserve a circle wide enough to include its corners.
      const l = s.halfSide ? Math.max(Math.abs(p.x), Math.abs(p.z)) : Math.hypot(p.x, p.z);
      const edge = (s.halfSide ?? s.radius) + 1.5, k = l > edge ? edge / l : 1;
      s.seek(turn = (turn + 1) % 3, p.x * k, p.z * k, k < 1 ? 0 : alt); s.heard = clock;
    },
  };
}
