import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3, BufferGeometry } from 'three';
import { createPip } from '../src/pip.js';
import { createZombie, soleHeight } from '../src/zombie.js';
import { createBeast } from '../src/beast.js';

// These are pose tests. The browser provides Canvas2D when drawing the actual art.
function canvasStub(t) {
  const doc = globalThis.document;
  t.after(() => { globalThis.document = doc; });
  const gradient = {addColorStop() {}};
  const ctx = new Proxy({
    measureText: () => ({actualBoundingBoxLeft: 0,actualBoundingBoxRight: 0}),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  }, {get: (o,k) => o[k] ?? (() => {})});
  globalThis.document = {createElement: () => ({ getContext: () => ctx })};
}
function finite(root) {
  root.updateMatrixWorld(true);
  root.traverse(node => assert(node.matrixWorld.elements.every(Number.isFinite)));
}

test('the stone is face down at ground level throughout a slide, including while turning', t => {
  canvasStub(t);
  const pip = createPip(), box = new Box3(), up = new Vector3();
  const stone = pip.tomb.children.find(m => m.material.map && !m.material.transparent);
  for (let i=0; i<130; i++) {
    const slide = i >= 20 && i < 65 ? 1 : 0;
    const step = pip.update(1/60,{speed:12,turn:4*Math.sin(i*.22),airborne:false,time:i/60,beat:0,slide});
    if (slide) assert.equal(step,null);
    if (i >= 45 && i < 65) {
      finite(pip.root);
      assert(up.set(0,0,1).transformDirection(pip.tomb.matrixWorld).y > .999);
      assert(Math.abs(box.setFromObject(stone,true).min.y) < .01);
      assert(box.setFromObject(pip.root,true).min.y > -.004);
    }
  }
  assert(Math.abs(pip.body.position.z) < .001);
  for (const yaw of [-1.35,0,1.35]) {
    pip.gear.sling = pip.gear.draw = 1;
    pip.gear.aim = new Vector3(Math.sin(yaw),0,Math.cos(yaw));
    for (let i=0; i<30; i++) pip.update(1/60,{speed:6,turn:0,airborne:false,time:i/60,beat:0});
    const grip = pip.palm(0,new Vector3()), pulled = pip.palm(1,new Vector3());
    assert(grip.dot(pip.gear.aim) > .7);
    assert(grip.clone().sub(pulled).dot(pip.gear.aim) > .35);
    finite(pip.root);
  }
});

test('reusing a rig gives every pursuer a grounded, finite running pose', () => {
  const humans = ['nonja','ninjacat','xiii','benny','santa','king','anonDenim','anonRed','anonBeanie',
    'blockKing','blockSkull','blockCross','blockPale'];
  for (const roster of [humans,['kira','ninja']]) {
    const clothes = Object.fromEntries(roster.map(name=>[name,[new BufferGeometry(),new BufferGeometry(),new BufferGeometry()]]));
    const actor = roster === humans ? createZombie(clothes) : createBeast(clothes);
    for (const who of roster) {
      actor.wear(who); actor.reset();
      const b = actor.bones;
      for (let i=0; i<95; i++) {
        actor.update(1/60,'run',0, i<10 ? 0 : i<55 ? 3 : 9,i/60);
        if (i%10 === 0) finite(actor.root);
        if (roster === humans) {
          for (const side of ['L','R']) {
            const height = soleHeight(b.hips,b['thigh'+side],b['shin'+side],b['foot'+side],null,who==='xiii' ? .242 : .17);
            assert(height >= -1e-6,who);
          }
        }
      }
      for (let i=0; i<30; i++) actor.update(1/60,'climb',i/30,1,i/60);
      finite(actor.root);
    }
  }
});
