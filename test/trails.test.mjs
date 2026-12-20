import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { R, SPAWN, height, Hash, walk, flatten } from '../src/sphere.js';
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

test('Large yards are spread along routes without crowding the spawn', () => {
  const yards = TRAILS.filter(t => ['flyover','switchback'].includes(t.kind));
  for (const kind of ['flyover','switchback']) assert.ok(yards.filter(t => t.kind===kind).length>=10);
  for (const t of yards) {
    assert.equal(t.radius,13);
    assert.ok(R*t.dir.angleTo(SPAWN)>=64);
  }
  for (const l of LOCATIONS.filter(l => l.built && l.id!=='sprout')) {
    assert.ok(yards.filter(t => t.from===l.id || t.to===l.id).length>=2,l.id);
  }
});

// Replay a regular 10.5 m/s running jump on the sphere. No glide, boost or grip
// action should be needed to land on the next platform in either climb.
function climb(site, places, start, via, goal, dt) {
  const moves=createMoves({places,solids:new Hash(4,1.3)},{sound:{play(){}},dust(){}});
  let p=site.at(...start), alt=places.floor(p,0,6);
  for(const target of [via,goal]) {
    const next=site.at(...target), height=places.floor(next,0,6);
    assert.ok(height>alt);
    const heading=flatten(next.clone(),p);
    let vy=10.6;
    for(let time=dt;time<1;time+=dt) {
      const step=walk(p,heading,10.5*time);
      assert.equal(places.push(step,alt,.4,.4,.95,new Vector3(),true),null);
      const floor=places.floor(step,alt,.42,.3);
      vy=moves.fall(vy,dt);
      alt+=vy*dt;
      assert.ok(alt+.98<places.ceiling(step,alt-.3));
      if (vy<=0 && alt<=floor) {
        assert.equal(floor,height);
        p=step;
        alt=floor;
        break;
      }
    }
    assert.equal(alt,height);
  }
}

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
        triangles += (g.index?.count ?? g.attributes.position.count)/3;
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
      if (site.trail==='flyover' || site.trail==='switchback') {
        assert.ok(group.children.length<=2);
        for(const s of site.solids) assert.ok(Math.hypot(Math.abs(s.x)+s.hw,Math.abs(s.z)+s.hd)<spec.radius);
        for(const slope of site.solids.filter(s=>s.slope)) {
          let y=0;
          const speed=10.5*1.3, dt=1/60, sign=-Math.sign(slope.slope);
          for(let d=slope.hd+.35;d>-slope.hd-.6;d-=speed*dt) {
            const p=site.at(slope.x,slope.z+d*sign);
            assert.equal(places.push(p,y,.4,.5,.95,new Vector3(),true),null);
            y=Math.min(places.floor(p,y,.55,.3),y+7*dt);
          }
          assert.ok(y>2.2);
        }
        for(const k of [-1,1]) for(const dt of [1/30,1/60]) {
          if (site.trail==='flyover') climb(site,places,[0,0],[k*5.85,k*3.62],[k*5.85,-k*3.62],dt);
          else climb(site,places,[k*5,1.85],[k*5.65,-4.5],[0,-6.45],dt);
        }
        const under=site.trail==='flyover'?site.at(0,0):site.at(0,-6.45);
        assert.ok(places.ceiling(under,0)>2);
        assert.equal(places.push(under,0,.4,.5,.95,new Vector3(),true),null);
      }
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
    assert.equal(portraits.size,4); // the middle frame of each display is Benny now, drawn, not one of the collection
  } finally {
    if (previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
});
