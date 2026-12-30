// Where Pip is buried once he is caught. The scene digs its own pit and sets
// its own stone, so it needs plain, closed ground: never a roof, a stair, a
// wall, or a grave that is already open.
import * as THREE from 'three';
import { R, walk } from './sphere.js';

const OPEN_GRAVE = 2.7; // from the middle of an open grave to clear of its kerb
const BESIDE = 1.9; // nearer than this he would hang over its edge
const RINGS = [1.5, 2.5, 4, 6, 9, 13, 18, 26, 36], AROUND = 12;
const CELLAR = -3.9; // the station has a floor of its own, level and solid

export const overGrave = (graves, dir, room = OPEN_GRAVE) => graves.some(g => g.dir.distanceTo(dir) * R < room);

export function createRestingPlace({ places, solids, graves }, grip = 0.1) {
  const side = new THREE.Vector3(), probe = new THREE.Vector3();
  const plain = dir => Math.abs(places.floor(dir, 0.2, 0.25, grip)) < 0.3 && places.open(dir, 2.4) &&
    !overGrave(graves, dir) && !solids.near(dir).some(c => c.dir.distanceTo(dir) * R < c.r + 0.5);
  // null: he can stay where he is, or there is nowhere better
  return (up, heading, { alt, floor }) => {
    const level = alt <= 0.5 && floor <= 0.5 && (floor > -0.3 || floor <= CELLAR);
    if (level && !overGrave(graves, up, BESIDE)) return null;
    if (plain(up)) return probe.copy(up);
    for (const r of RINGS) for (let i = 0; i < AROUND; i++) {
      side.copy(heading).applyAxisAngle(up, (i / AROUND) * Math.PI * 2);
      if (plain(walk(up, side, r, probe))) return probe;
    }
    return null;
  };
}
