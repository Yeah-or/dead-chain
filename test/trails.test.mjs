import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { R, SPAWN, height, Hash } from '../src/sphere.js';
import { TRAILS, LOCATIONS, PARKS } from '../src/locations.js';
import { createPlaces, WALK } from '../src/places.js';
import { createMoves } from '../src/moves.js';
import { trailYard } from '../src/sites/trail-yard.js';

const geometric = (a,b) => R * a.dir.angleTo(b.dir) - a.radius - b.radius;

test('Approaches, launch pads and real terrain dips stay clear of the map and spawn', () => {
  assert.equal(R,185);
  for (const l of LOCATIONS.filter(l=>l.built)) {
    const approaches = TRAILS.filter(t=>t.from===l.id && geometric(l,t)<25);
    assert.ok(approaches.length>=2,l.id);
    assert.ok(new Set(approaches.map(t=>t.kind)).size>=2,l.id);
  }
  for (const t of TRAILS) {
    assert.ok(R * t.dir.angleTo(SPAWN)>25);
    assert.ok(Math.abs(t.forward.dot(t.dir))<1e-8);
    for (const o of [...LOCATIONS, ...PARKS, ...TRAILS]) if(t!==o) assert.ok(geometric(t,o)>=12.99,t.id);
    assert.ok(Math.abs(height(t.dir)+(t.kind==='washout'?1.48:0))<1e-6);
  }
});

test('Parkour shortcuts are traversable and the props use a bounded number of merged meshes', () => {
  const previous = globalThis.document;
  // The textures can be drawn in the browser. Only geometry and game
  // mechanics are under test here.
  const ctx = new Proxy({measureText:()=>({width:120})},{get:(o,k)=>o[k]||(()=>{})});
  globalThis.document = {createElement:()=>({getContext:()=>ctx})};
  try {
    const scene = new Scene(), kinds = new Set(), portraits = new Set();
    for (const spec of TRAILS) {
      const b = trailYard(spec,{lanterns:[]},(_,i)=>portraits.add(i));
      const {site,group} = b.finish(scene,{});
      site.field=null;
      const places=createPlaces([site]);
      kinds.add(site.trail);
      assert.ok(group.children.length<=4);
      let triangles=0;
      for(const {geometry:g} of group.children) {
        assert.ok(g.attributes.position.array.every(Number.isFinite));
        triangles += g.attributes.position.count/3;
      }
      assert.ok(triangles<4000,site.trail);
      const slope = site.solids.find(s=>s.slope);
      const sign = -Math.sign(slope.slope);
      let alt=0;
      for(let d=slope.hd+.35;d>-slope.hd;d-=.15) {
        const p=site.at(slope.x,slope.z+sign*d);
        assert.equal(places.push(p,alt,.4,.5,.95,new Vector3(),true),null,site.trail);
        alt = Math.min(places.floor(p,alt,.55,.3),alt+.1);
      }
      assert.ok(alt>1.5,site.trail);
      if (site.trail==='washout') {
        for(const side of [-1,1]) {
          let last=height(site.dir);
          for(let z=.2;z<6.5;z+=.2) {
            const d=site.at(0,z*side), h=height(d);
            assert.ok(h>=last-1e-6&&h-last<.11);
            assert.equal(places.push(d,0,.4,.5,.95,new Vector3(),true),null);
            last=h;
          }
          assert.equal(last,0);
        }
      }
      if(site.trail==='qunt') {
        // Pip can clear the narrow barricade. A walking zombie has to detour.
        const moves=createMoves({places,solids:new Hash(4,1.3)},{sound:{play(){}},dust(){}});
        assert.ok(moves.over(site.at(3.34,5.1),site.facing(3.34,5.1,Math.PI),{speed:10.5,alt:0}));
        assert.equal(site.straight(WALK,3.34,5.1,0,3.34,1.8,0),false);
      }
      if (site.trail==='nonja') {
        const under=site.at(3.34,3.7);
        assert.equal(places.ceiling(under,0),.8);
        assert.equal(places.push(under,0,.4,.5,.5,new Vector3(),true),null);
        assert.ok(places.push(under,0,.4,.5,1.8,new Vector3()));
      }
    }
    assert.equal(kinds.size,8);
    assert.equal(portraits.size,6);
  } finally {
    if (previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
});
