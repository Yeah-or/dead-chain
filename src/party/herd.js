// The crowd. One dead man to one transaction, and no end to them: everything
// about them is in flat arrays that double when they are full. Nobody looks at
// everybody. Each one looks at the few in the squares round his own.
//
// They cannot jump. Where Pip is above them they press together against the
// wall, stand on one another, and come over the top: how high they get is how
// many there are.
import { R, CELLS, buildCourse, cellOf, random } from './course.js';

const STEP = 0.55, FAR = Math.cos(48 / R), NEARBY = [-CELLS - 1, -CELLS, -CELLS + 1, -1, 0, 1, CELLS - 1, CELLS, CELLS + 1];
const FIELDS = ['x', 'y', 'z', 'h', 'ox', 'oy', 'oz', 'oh', 'speed', 'size', 'seed', 'rise'];
export const TIERS = [100, 1000, 10000, 100000]; // dollars: five colours, five sizes

export function createHerd({ seed = 11, course = buildCourse(seed) } = {}) {
  const rnd = random(seed + 5), head = new Int32Array(6 * CELLS * CELLS), crowd = new Uint16Array(head.length);
  let room = 1024, n = 0, tick = 0;
  const a = {}; for (const f of FIELDS) a[f] = new Float32Array(room);
  let next = new Int32Array(room), rank = new Uint16Array(room), cell = new Int32Array(room), tier = new Uint8Array(room);
  function grow() {
    room *= 2;
    const wider = (old) => { const b = new old.constructor(room); b.set(old); return b; };
    for (const f of FIELDS) a[f] = wider(a[f]);
    next = wider(next); rank = wider(rank); cell = wider(cell); tier = wider(tier);
  }

  return {
    course,
    get count() { return n; },
    stomp: -1, // whose head he has just come down on
    at: (i) => Object.fromEntries([...FIELDS.map((f) => [f, a[f][i]]), ['tier', tier[i]]]),
    reset() { n = tick = 0; },
    // He comes out of the grass somewhere Pip is not. Half of them near enough to matter soon
    add(usd, target, where = null) {
      if (n === room) grow();
      let d = where;
      for (let tries = 0; !d && tries < 40; tries++) {
        const far = rnd() < 0.5 ? 26 + rnd() * 34 : 40 + rnd() * 140, turn = rnd() * 6.2832;
        let bx = -target.z, by = 0, bz = target.x, l = Math.hypot(bx, bz); if (l < 1e-3) { bx = 1; bz = 0; l = 1; } bx /= l; bz /= l;
        const cx = target.y * bz - target.z * by, cy = target.z * bx - target.x * bz, cz = target.x * by - target.y * bx;
        const s = Math.sin(far / R), c = Math.cos(far / R), u = Math.cos(turn) * s, v = Math.sin(turn) * s;
        const q = [target.x * c + bx * u + cx * v, target.y * c + by * u + cy * v, target.z * c + bz * u + cz * v];
        const on = course.probe(q[0], q[1], q[2], 0, 0, 2, 0.6);
        if (!on.wall && !on.floor) d = q;
      }
      d ||= [-target.x, -target.y, -target.z];
      const i = n++; let t = 0; while (t < TIERS.length && usd >= TIERS[t]) t++;
      const l = Math.hypot(d[0], d[1], d[2]);
      a.x[i] = a.ox[i] = d[0] / l; a.y[i] = a.oy[i] = d[1] / l; a.z[i] = a.oz[i] = d[2] / l;
      tier[i] = t; a.size[i] = [0.86, 0.95, 1.06, 1.25, 1.6][t] * (0.94 + rnd() * 0.12);
      a.speed[i] = 4.4 + 3.4 * rnd() ** 1.4 - t * 0.12; a.seed[i] = Math.min(0.999, rnd());
      a.rise[i] = 0; a.h[i] = a.oh[i] = -2 * a.size[i];
      return i;
    },
    // Everybody one step nearer. Returns who has him, or -1
    step(dt, target, pace = 1) {
      const { x, y, z, h, ox, oy, oz, oh, speed, size, seed, rise } = a, tx = target.x, ty = target.y, tz = target.z, alt = target.alt;
      let caught = -1, near2 = (target.low ? 0.3 : 0.5); tick++; this.stomp = -1;
      head.fill(-1); crowd.fill(0);
      for (let i = 0; i < n; i++) { const c = cellOf(x[i], y[i], z[i]); cell[i] = c; next[i] = head[c]; head[c] = i; rank[i] = crowd[c]++; }
      for (let i = 0; i < n; i++) {
        const px = x[i], py = y[i], pz = z[i];
        ox[i] = px; oy[i] = py; oz[i] = pz; oh[i] = h[i];
        if (rise[i] < 1) { rise[i] = Math.min(1, rise[i] + dt / 1.1); h[i] = -2 * size[i] * (1 - rise[i]) ** 1.6; continue; }
        const c = px * tx + py * ty + pz * tz;
        // Over the horizon nobody sees them walk: one step in four, and four times as long
        const beyond = c < FAR; if (beyond && ((i + tick) & 3)) continue;
        const d = beyond ? dt * 4 : dt;
        let gx = tx - px * c, gy = ty - py * c, gz = tz - pz * c, l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1e-6;
        const metres = Math.acos(Math.max(-1, Math.min(1, c))) * R;
        gx /= l; gy /= l; gz /= l;
        // Not all down the same line: they come in from the sides
        let sx = py * gz - pz * gy, sy = pz * gx - px * gz, sz = px * gy - py * gx;
        const own = seed[i] - 0.5, wander = own * 1.5 * Math.min(1, Math.max(0, metres - 4) / 22);
        let mx = gx + sx * wander, my = gy + sy * wander, mz = gz + sz * wander; l = Math.sqrt(1 + wander * wander); mx /= l; my /= l; mz /= l;

        const below = alt > h[i] + 0.8 && metres < 11, me = cell[i];
        let ux = 0, uy = 0, uz = 0;
        for (let k = 0, seen = 0; k < 9 && seen < 9; k++) {
          const near = me + NEARBY[k]; if (near < 0 || near >= head.length) continue;
          for (let j = head[near]; j >= 0 && seen < 9; j = next[j]) {
            if (j === i) continue;
            const ex = px - x[j], ey = py - y[j], ez = pz - z[j], q = (ex * ex + ey * ey + ez * ez) * R * R, want = (size[i] + size[j]) * (below ? 0.24 : 0.4);
            if (q > want * want || Math.abs(h[i] - h[j]) > 0.7) continue;
            seen++;
            if (q < 1e-5) { ux += sx * own; uy += sy * own; uz += sz * own; continue; }
            const m = Math.sqrt(q), f = (want - m) / want * R / m; ux += ex * f; uy += ey * f; uz += ez * f;
          }
        }
        l = Math.sqrt(ux * ux + uy * uy + uz * uz); if (l > 1.4) { ux *= 1.4 / l; uy *= 1.4 / l; uz *= 1.4 / l; }
        const v = speed[i] * pace * (metres < 0.4 ? 0.2 : 1);
        const go = d / R, wide = 0.3, tall = 1.5 * size[i];
        let nx = px + (mx * v + ux * 6) * go, ny = py + (my * v + uy * 6) * go, nz = pz + (mz * v + uz * 6) * go; l = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l;
        let on = course.probe(nx, ny, nz, h[i], STEP, tall, wide), stay = false;
        if (on.wall) { // along the wall, always the same way round for each of them, unless Pip is up there
          stay = true;
          if (!below) for (let k = 0; k < 2 && stay; k++) {
            const w = (own < 0 ? -1 : 1) * (k ? -1 : 1) * v * 0.85 * go;
            nx = px + sx * w; ny = py + sy * w; nz = pz + sz * w; l = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l;
            on = course.probe(nx, ny, nz, h[i], STEP, tall, wide); stay = !!on.wall;
          }
          if (stay) { nx = px; ny = py; nz = pz; on = course.probe(px, py, pz, h[i], STEP, tall, wide); }
        }
        x[i] = nx; y[i] = ny; z[i] = nz;
        // The ground, or the shoulders of whoever is already standing there
        const heap = below ? Math.floor(rank[i] / 2) * 0.72 : rank[i] > 5 ? Math.floor(rank[i] / 6) * 0.72 : 0;
        const floor = Math.max(on.floor, heap);
        h[i] = h[i] < floor ? Math.min(floor, h[i] + 2.6 * d) : Math.max(floor, h[i] - 9 * d);
        const top = h[i] + 1.6 * size[i];
        if (metres < 0.62 + 0.3 * size[i] && target.falling && alt > top - 0.75 && alt < top + 0.25) this.stomp = i; // on to his head, not into his arms
        else if (metres < near2 + 0.28 * size[i] && top > alt + 0.1 && h[i] < alt + 1) caught = i;
      }
      return this.stomp >= 0 ? -1 : caught;
    },
    // Whoever can be seen, for the picture: where he was, his size, where he is, his looks. Close ones and far ones apart
    show(cam, look, cone, close, out) {
      const { x, y, z, h, ox, oy, oz, oh, size, seed } = a, high = Math.hypot(cam.x, cam.y, cam.z), edge = Math.cos(Math.acos(Math.min(1, R / high)) + Math.acos(R / (R + 5))) * high;
      if (out.near.length < n * 8) out.near = new Float32Array(room * 8);
      if (out.far.length < n * 8) out.far = new Float32Array(room * 8);
      let p = 0, q = 0;
      for (let i = 0; i < n; i++) {
        const px = x[i], py = y[i], pz = z[i];
        if (px * cam.x + py * cam.y + pz * cam.z < edge) continue;
        const r = R + h[i], wx = px * r, wy = py * r, wz = pz * r, dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z, away = dx * dx + dy * dy + dz * dz;
        if (away > 49 && dx * look.x + dy * look.y + dz * look.z < Math.sqrt(away) * cone) continue;
        const o = away < close * close, to = o ? out.near : out.far, k = o ? p : q, s = R + oh[i];
        to[k] = ox[i] * s; to[k + 1] = oy[i] * s; to[k + 2] = oz[i] * s; to[k + 3] = size[i];
        to[k + 4] = wx; to[k + 5] = wy; to[k + 6] = wz; to[k + 7] = tier[i] + seed[i];
        if (o) p += 8; else q += 8;
      }
      out.nearCount = p / 8; out.farCount = q / 8;
      return out;
    },
  };
}
