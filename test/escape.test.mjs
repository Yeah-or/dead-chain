import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { R } from '../src/sphere.js';
import { createMoves } from '../src/moves.js';
import { createPip } from '../src/pip.js';

function course() {
  const up = new Vector3(0,1,0), heading = new Vector3(0,0,1), tricks = [];
  const state = { grounded: true, speed: 10, distance: 0, slide: 0, duck: 0, alt: 0, floor: 0, vy: 0, boost: 0 };
  const places = {
    floor: () => 0, ceiling: () => Infinity, grip: () => null,
    top(p) { const d = R * p.z; return d > .94 && d < 1.51 ? 1.12 : 0; },
  };
  const moves = createMoves({ places, solids: { near: () => [] } },
    { sound: {play() {}}, dust() {}, onCombo: (n, name) => tricks.push([n, name]) });
  const advance = (n=1, free=true) => {
    for (let i=0; i<n; i++) {
      state.distance += state.speed / 60;
      if (moves.busy) moves.move(1/60, {up,heading,state});
      moves.update(1/60, up, heading, state, free);
    }
  };
  return { moves, state, tricks, advance, up, heading };
}

test('vault with a buffered exit, downhill slide and high landing chain into a boost', () => {
  const { moves, state, advance, up, heading, tricks } = course();
  assert.ok(moves.over(up, heading, state));
  moves.buffer();
  assert.equal(moves.queued(), false);
  advance(16);
  moves.buffer();
  advance(5);
  assert.ok(!moves.busy && state.grounded && moves.queued());
  assert.ok(moves.momentum(state) > 1);
  state.slide = .62;
  for (let i=0; i<25; i++) {
    state.slide -= 1/60;
    moves.slope(-.05, .19, state); advance();
  }
  assert.ok(moves.momentum(state) > 1.25 && moves.momentum(state) < 1.4);
  Object.assign(state, { grounded:false, vy:-13, slide:0 });
  advance(10);
  Object.assign(state, { grounded:true, vy:0 });
  advance();
  assert.ok(moves.pose.roll && state.boost > 1 && moves.pose.spark > 0);
  assert.deepEqual(tricks, [[1,'Vault'],[2,'Slide'],[3,'Landing roll']]);
  Object.assign(state, { grounded:false, vy:10 });
  advance();
  assert.ok(moves.pose.roll, 'a quick jump should finish the roll in flight');
  Object.assign(state, { grounded:true, vy:0 });
  advance(195);
  assert.equal(moves.combo, 0);
  assert.equal(moves.window, 0);
  assert.ok(!moves.pose.roll && !moves.pose.spark);
});

test('a well timed takeoff or a descending touch of the crown saves Pip, never twice in succession', () => {
  const enemy = { alt:0, size:1, ground:true, zombie:{height:2} };
  const { moves, state, advance, tricks } = course();
  assert.equal(moves.evade(enemy,state), false);
  Object.assign(state,{ grounded:false, vy:10, alt:.15 });
  advance();
  assert.equal(moves.evade({...enemy, how:'slash'},state),false);
  assert.equal(moves.evade(enemy,state),true);
  assert.equal(moves.evade(enemy,state),false);
  Object.assign(state,{ grounded:true, vy:0, alt:0 }); advance(160);
  Object.assign(state,{ grounded:false, vy:9.75, alt:.25 }); advance(9);
  assert.equal(moves.evade(enemy,state),false);
  Object.assign(state,{ vy:-4, alt:1.8 }); advance();
  assert.ok(moves.evade(enemy,state));
  assert.ok(state.vy > 8 && moves.pose.rebound > 0);
  assert.deepEqual(tricks,[[1,'Perfect jump'],[2,'Rebound']]);
  moves.reset();
  assert.equal(moves.combo,0);
  assert.equal(moves.pose.rebound,0);
});

test('gesture spam, shelter and a restart cannot prolong a chain', () => {
  const { moves, state, advance } = course();
  for (let i=0; i<3; i++) {
    state.slide = .3; advance(12);
    state.slide = 0; advance(47);
  }
  assert.equal(moves.combo, 1);
  advance(1,false);
  assert.equal(moves.combo, 0);
  state.slide = .62;
  assert.equal(moves.dodge(state), true);
  assert.equal(moves.dodge(state), false);
  state.slide = .25; advance(5);
  assert.equal(moves.combo, 1);
  moves.reset();
  assert.equal(moves.window,0);
  assert.equal(moves.pose.spark,0);
});

function pipStub(t) {
  const old=globalThis.document;
  t.after(() => { globalThis.document=old; });
  const grad={addColorStop() {}};
  const ctx=new Proxy({measureText:()=>({actualBoundingBoxLeft:0,actualBoundingBoxRight:0}),
    createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={ createElement:()=>({getContext:()=>ctx}) };
  return createPip();
}
const idle={speed:0,turn:0,airborne:false,beat:0};

test('the landing tuck protects the leaf tips and stone, unfolds and returns to a running pose', t => {
  const p=pipStub(t), box=new Box3();
  let inverted=false;
  for(let i=0; i<=66; i++) {
    const k=i/66;
    p.update(1/60,{...idle,speed:11,turn:2,time:k,moves:{roll:k}});
    p.root.updateMatrixWorld(true);
    if(p.body.rotation.x>2.8 && p.body.rotation.x<3.4) inverted=true;
    const low=box.setFromObject(p.root,true).min.y;
    assert.ok(low > -.02 && low<.23, 'ground contact '+k+' '+low);
  }
  assert.ok(inverted);
  p.update(1/60,{...idle,time:1.1,moves:{}});
  assert.ok(Math.abs(p.body.rotation.x)<.5);
});

test('seated Pip offers one palm, closes both eyes together and opens them again for the walk', t => {
  const p=pipStub(t), box=new Box3(), hand=new Vector3();
  const feet=p.body.children.filter(n=>n.position.y===-.56);
  const eyes=p.body.children.filter(n=>n.position.y===.13);
  const lids=p.root.getObjectByName('Closed eyelids');
  for(let i=0;i<=90;i++) {
    const k=i/90;
    p.update(1/60,{...idle,time:i/60,mood:{rest:1, offer:1, peace:k}});
    p.root.updateMatrixWorld(true);
    for(const f of feet) assert.ok(Math.abs(box.setFromObject(f,true).min.y)<.014);
    assert.ok(p.palm(0,hand).distanceTo(new Vector3(.55,.88,.54))<.014);
    assert.ok(eyes.every(e=>e.visible!==lids.visible));
    assert.deepEqual(p.body.scale.toArray(),[1,1,1]);
  }
  assert.ok(lids.visible);
  p.update(1/60,{...idle,time:2});
  assert.ok(!lids.visible && eyes.every(e=>e.visible));
});
