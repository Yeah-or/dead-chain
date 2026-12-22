// The chain and the crowd together: what runs on the second thread, or on the
// first where there is no other to be had.
import { createHerd } from './herd.js';
import { createLedger } from './ledger.js';

// With nothing coming from the chain he is chased by samples, and it says so on the glass
const SAMPLES = [14, 22, 480, 35, 1200, 90, 260, 18, 7400, 640, 52, 130, 11, 2900, 75, 21000, 310, 41];

export function createCrew(reply) {
  const herd = createHerd(); let out = { near: new Float32Array(0), far: new Float32Array(0) };
  let queue = [], pace = 0, silent = 0, live = false, sample = 0, owed = 0, seen = 0, clock = 0, latest = 0, recent = [], big = 0;
  const ledger = createLedger((found, total) => { queue.push(...found); pace = Math.max(3, queue.length / 0.65); seen += total; silent = 0; live = true; });
  return (m) => {
    if (m.markets) ledger.setMarkets(m.markets);
    if (m.height) ledger.height(m.height);
    if (m.reset) { herd.reset(); ledger.start(); queue = []; owed = seen = silent = clock = latest = 0; recent = []; live = false; }
    if (m.skip) { ledger.start(); queue = []; owed = silent = 0; } // back from a pause
    if (!m.target) return;
    if (m.near) { out.near = m.near; out.far = m.far; } // the arrays go back and forth instead of being made again
    let caught = -1;
    if (m.dt > 0) {
      clock += m.dt; silent += m.dt;
      if (silent > 12) live = false;
      if (!live && silent > 7) { owed += m.dt * 3.5; while (owed >= 1) { owed--; queue.push(SAMPLES[sample++ % SAMPLES.length]); } pace = 20; }
      // A block brings them all at once: they come up over the time until the next one
      else owed = Math.min(owed + pace * m.dt, queue.length);
      for (let n = live || silent <= 7 ? Math.floor(owed) : queue.length; n > 0 && queue.length; n--) { latest = queue.shift(); big = Math.max(big, latest); herd.add(latest, m.target); recent.push(clock); if (live || silent <= 7) owed--; }
      while (recent.length && clock - recent[0] > 15) recent.shift();
      for (const usd of m.extra || []) herd.add(usd, m.target);
      caught = herd.step(m.dt, m.target, m.pace, m.blast);
    }
    herd.show(m.cam, m.look, m.cone, m.close, out);
    const { near, far, nearCount, farCount, nearKinds, farKinds } = out, whale = big; big = 0;
    reply({ run: m.run, near, far, nearCount, farCount, nearKinds, farKinds, whale, count: herd.count, caught, stomp: herd.stomp, tossed: m.dt > 0 ? herd.tossed : 0, live, waiting: !live && silent <= 7, latest, rate: recent.length / Math.max(3, Math.min(15, clock)), seen }, [near.buffer, far.buffer]);
    out.near = new Float32Array(0); out.far = new Float32Array(0); // those are on the other side now
  };
}
