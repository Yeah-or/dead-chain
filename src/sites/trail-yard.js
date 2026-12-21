// Two-way shortcuts through the cemetery. Local +Z faces the venue
// the player is leaving. Only the load-bearing shapes have colliders.
import * as THREE from 'three';
import { benny, quntCoin } from './benny-art.js';
import { Build, slabOf, pipe, SLIM, fit } from './kit.js';
import { R } from '../sphere.js';
import { area } from '../places.js';

const STEEL = '#465765', DARK = '#202934', LIGHT = '#e7e5cd', BRASS = '#ba8942';
const AQUA = '#52e1f2', MINT = '#90ffab', AMBER = '#ffb459', RED = '#ee3d32';
const solid = (b,x,z,w,d,h,color,y=0,mat='stone') =>
  b.box(x,z,w,d,h,{ color, y, mat, soft:0 });
const trim = (b,x,y,z,w,h,d,color,mat='stone',ry=0,rz=0) =>
  b.at(mat,new THREE.BoxGeometry(w,h,d),color,{x,y,z,ry,rz});
const wire = (b,points,r,color) => b.put('stone',pipe(points,r,Math.max(4,points.length*2),5),color);
const shape = pts => new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2(x,y)));
const face = (b,points,x,y,z,color,mat='stone') =>
  b.at(mat,new THREE.ShapeGeometry(shape(points)),color,{x,y,z});

// Broken asphalt at the entrances, with a dashed centre line and reflectors.
function road(b, washout, long) {
  const count = washout ? 1 : long ? 5 : 3;
  const half = long ? 10.5 : 6.2;
  for (const sign of [-1,1]) {
    const z = sign * (washout ? 5.86 : half / 2);
    const len = washout ? 1.5 : half - .04;
    // Enough subdivisions that the edge of the spherical terrain never
    // breaks through the thin asphalt in the middle of a long panel.
    b.at('stone',new THREE.PlaneGeometry(6.4,len,4,washout?1:count+1).rotateX(-Math.PI/2),DARK,{y:.027,z});
    b.site.paves.push(area(0,z,6.4,len));
    for(const side of [-1,1]) {
      trim(b,side*2.93,.047,z,.086,.02,len-.09,'#bcbaa7');
      for(let i=0;i<count;i++) {
        const at=z+(i-(count-1)/2)*1.94;
        trim(b,side*3.11,.069,at,.16,.05,.24,STEEL);
        trim(b,side*3.11,.101,at,.105,.024,.15,AMBER,'glow');
      }
    }
    for (let i=0;i<count;i++) trim(b,0,.048,z+(i-(count-1)/2)*2,.13,.02,1.05,'#cca85b');
  }
}

// Slope and solid share the same run/rise. Even at gate sprint speed the
// incline stays below Pip's vertical ground-following limit of 7 m/s.
function ramp(b,x,z,w,length,rise,tint,side=1) {
  const slope = -side*rise/length, centre=.066+rise/2;
  const wedge = new THREE.BoxGeometry(w,1,length,1,1,3);
  const p=wedge.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)>0 ? centre+slope*p.getZ(i) : -.13);
  wedge.computeVertexNormals();
  // Frost on the exposed crest, grit darkening towards the underside.
  b.at('stone',wedge, (px,py,pz,c) => c.set('#596572').multiplyScalar(
    py < 0 ? .4 : .98 + .26 * (py / rise) - .09 * Math.sin(px + pz * 2)), {x,z});
  b.site.solid(x,z,w,length,centre,{slope});
  const strip = (dx,dz,width,depth,color,mat='stone') => {
    const g = new THREE.BoxGeometry(width,.022,depth,1,1,3), a=g.attributes.position;
    for(let i=0;i<a.count;i++) a.setY(i,a.getY(i)+slope*a.getZ(i));
    g.computeVertexNormals();
    b.at(mat,g,color,{x:x+dx,y:centre+slope*dz+.017,z:z+dz});
  };
  for (const s of [-1,1]) strip(s*(w/2-.085),0,.075,length-.06,tint,'glow');
  for (let i=-2;i<=2;i++) strip(0,i*length/5,w*.67,.084,i===-2*side ? tint : DARK);
  return centre+rise/2;
}
// Corner plates, fasteners and casting joints share the pad's stone batch.
// All accents are flat and remain inside the original collision footprint.
function casting(b,x,z,w,d,h) {
  const p = [];
  for (const end of [-1,1]) {
    // Two poured sections separated by a dark recessed joint on each face.
    const wallZ = z + end * (d/2 + .009), lip = x + end * w * .14;
    const a = lip - end * .018, e = lip + end * .018, top = h - .22;
    p.push(a,0,wallZ, e,0,wallZ, a,top,wallZ, e,0,wallZ, e,top,wallZ, a,top,wallZ);
    for (const edge of [-1,1]) {
      const u = x + edge*(w/2-.23), v = z + end*(d/2-.19), y = h+.012;
      const l = u-.08, r = u+.08, f = v-.08, back = v+.08;
      p.push(l,y,f, l,y,back, r,y,back, r,y,back, r,y,f, l,y,f);
      // The slightly raised head has sloping facets to catch the moonlight.
      for (let j=0; j<6; j++) {
        const a = j*Math.PI/3, b = (j+1)*Math.PI/3;
        p.push(u,y+.021,v, u+.05*Math.cos(b),y+.003,v+.05*Math.sin(b), u+.05*Math.cos(a),y+.003,v+.05*Math.sin(a));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  b.put('stone', g, (px,py,pz,c) => c.set(py > h+.013 ? '#a8b3af' : DARK));
}
function pad(b,x,z,w,d,h,tint) {
  solid(b,x,z,w,d,h,(px,py,pz,c) => c.set(STEEL).multiplyScalar(
    (.46 + .68 * Math.max(0,py/h)) * (1 + .11 * Math.sin(3*px + pz))));
  casting(b,x,z,w,d,h);
  trim(b,x,h-.14,z,w+.045,.18,d+.045,DARK);
  trim(b,x,h-.115,z,w+.064,.049,d+.065,tint,'glow');
  for(const side of [-1,1]) trim(b,x+side*(w/2-.12),h+.005,z,.095,.012,d-.16,LIGHT);
}
function hurdle(b,x,z,w=3.2,h=1.06) {
  solid(b,x,z,w,.53,h,'#555e64');
  trim(b,x,h-.21,z,w+.018,.25,.58,'#312b25');
  for (let i=-2;i<=2;i++) trim(b,x+i*w/5,h-.21,z,.22,.27,.597,'#fbb445','stone',0,.42);
  for(const k of [-1,1]) trim(b,x+k*(w/2-.19),h-.05,z,.17,.085,.59,AMBER,'glow');
}
function lowPass(b,x,z,w) {
  for (const k of [-1,1]) solid(b,x+k*(w/2-.19),z,.38,.84,.8,STEEL);
  solid(b,x,z,w,.84,1.51,DARK,.8);
  for (const k of [-1,1]) {
    trim(b,x+k*(w/2-.22),1.5,z,.14,1.48,.88,STEEL);
    trim(b,x+k*(w/2-.22),.81,z,.12,.26,.91,AMBER,'glow');
  }
  trim(b,x,.85,z,w-.82,.067,.865,MINT,'glow');
  trim(b,x,2.23,z,w,.105,.88,'#a6aba2');
}

// Individual stone glyphs with chipped edges and fragments in the dirt.
const glyphs = {
  Q:[[.17,0],[.03,.14],[0,.7],[.04,.74],[.02,.8],[.21,1],[.82,1],[1,.85],[1,.17],[.85,0]],
  U:[[0,1],[.29,1],[.29,.29],[.36,.22],[.64,.22],[.71,.29],[.71,1],[.88,1],[.92,.94],[1,.98],[1,.17],[.82,0],[.19,0],[0,.17]],
  N:[[0,0],[0,.95],[.09,1],[.3,1],[.73,.42],[.73,1],[1,1],[1,.53],[.94,.5],[1,.47],[1,0],[.72,0],[.27,.6],[.27,0]],
  T:[[.34,0],[.34,.78],[0,.78],[0,1],[.84,1],[.89,.94],[.94,1],[1,1],[1,.78],[.65,.78],[.65,0]],
  I:[[.08,0],[.08,.2],[.34,.2],[.34,.8],[.08,.8],[.08,.94],[.17,1],[.94,1],[.94,.8],[.66,.8],[.66,.2],[.94,.2],[.94,0]],
  J:[[.02,.32],[.32,.32],[.32,.24],[.4,.17],[.59,.17],[.66,.24],[.66,.77],[.2,.77],[.2,1],[1,1],[1,.51],[.93,.48],[1,.41],[1,.17],[.81,0],[.19,0],[.02,.16]],
};
function letters(b,word,tint) {
  const mint=word==='QUNT';
  const heights=mint ? [1.92,1.68,2.36,2.76] : [2.75,2.26,1.95];
  const widths=mint?1.47:1.76;
  for (let i=0;i<word.length;i++) {
    const letter=word[i], w=widths, h=heights[i], bury=letter==='U'?.235:letter==='T'?.76:.27;
    const x=.73+(i-(word.length-1)/2)*(w+.28),z=[-.94,-.48,-1.12,-.66][i];
    const angle=[.11,-.095,.057,-.12][i];
    const points=pts=>pts.map(([u,v])=>[(u-.5)*w,v*(h+bury)-bury]);
    const glyph=shape(points(glyphs[letter]));
    if (letter==='Q') glyph.holes.push(new THREE.Path(points([[.3,.28],[.37,.2],[.65,.2],[.72,.28],[.72,.71],[.63,.79],[.38,.79],[.3,.7]]).map(([u,v])=>new THREE.Vector2(u,v))));
    const t={x,z,rz:angle};
    b.at('stone',slabOf(glyph,.7,{bevel:.035,curve:1}),mint?'#536d59':'#416683',t);
    b.at('stone',new THREE.ShapeGeometry(glyph).translate(0,0,.39),mint?'#a6cda0':'#b1dcee',t);
    if(letter==='Q') b.at('stone',slabOf(shape(points([[.47,.29],[.69,.29],[1.06,.02],[.85,-.07]])),.13,{bevel:0}).translate(0,0,.405),'#a6cda0',t);
    // Hairline fracture through the crown with a dark gap and a bright lip.
    const cx=(letter==='U' ? -.35 : .22)*w;
    b.at('stone',new THREE.ShapeGeometry(shape([[cx-.05,h+.012],[cx+.06,h+.012],[cx-.025,h-.145],[cx+.032,h-.24],[cx-.17,h-.47],[cx-.038,h-.24],[cx-.1,h-.15]])).translate(0,0,.397),DARK,t);
    const fork=letter==='U'||letter==='N';
    for (const k of fork?[-1,1]:[0]) b.at('glow',new THREE.BoxGeometry(w*(fork?.18:.54),.04,.02).translate(k*w*.35,h-.07,.409),tint,t);
    const middle=x-Math.sin(angle)*h*.53, top=h*Math.cos(angle);
    if (letter==='T'||letter==='I'||letter==='J') {
      const shoulder=top-.22*(h+bury);
      b.site.solid(middle+(letter==='J'?.33*w:0),z,.34*w,.82,shoulder);
      b.site.solid(x-Math.sin(angle)*shoulder,z,w*.96,.82,top,{y0:shoulder});
    } else b.site.solid(middle,z,w*.92,.82,top);
    for(let j=0;j<4;j++) {
      const size=b.r(.065,.21);
      b.at('stone',new THREE.DodecahedronGeometry(size).scale(1.4,.68,1),j%2?'#736c60':'#6c8675',{x:x+b.r(-.72,.72),y:.094,z:z+.56+b.r(0,.47),ry:b.r(3)});
    }
  }
}

function washout(b) {
  // The road has fallen into a bowl in the actual terrain. Both approaches
  // remain open. The raised shoulders offer a jump over the missing section.
  for (const k of [-1,1]) {
    const x=k*5.81;
    const h=ramp(b,x,1.48*k,1.53,4.1,1.57,AMBER,k);
    pad(b,x,-1.42*k,1.6,1.74,h,AMBER);
    for (const j of [-1,1]) {
      trim(b,2.35*j,.106,5.24*k,1.4,.14,.34,STEEL);
      trim(b,2.35*j,.185,5.24*k,.83,.04,.16,AMBER,'glow');
    }
    hurdle(b,k*4.07,-3.91*k,1.58,.95);
  }
  // Small pockets of loose shale trace the lips without blocking the bowl.
  for (let i=0;i<28;i++) {
    const angle=b.r(6.28),radius=b.r(4.95,5.35);
    b.at('stone',new THREE.DodecahedronGeometry(b.r(.08,.225)).scale(1.4,.6,1),i%2?'#6e6657':'#454140',
      {x:Math.sin(angle)*radius,y:.053,z:Math.cos(angle)*radius,ry:angle});
  }
}

// The central flyover carries a full-speed run either way. Step out from
// the crest to the amber towers, or double back below the deck at ground level.
function flyover(b) {
  const rise = 2.78, top = rise+.066, deck = top-.32;
  solid(b,0,0,3.6,5.2,.32,STEEL,deck);
  for (const k of [-1,1]) {
    ramp(b,0,k*6.4,3.6,7.6,rise,AQUA,k);
    trim(b,k*1.715,top+.017,0,.075,.022,5.2,AQUA,'glow');
    for (const side of [-1,1]) {
      const x=side*1.56, z=k*2.01;
      solid(b,x,z,.42,.55,deck,DARK);
      trim(b,x,deck*.45,z,.46,deck*.72,.59,STEEL);
      trim(b,x,deck*.79,z,.47,.09,.61,AQUA,'glow');
    }
    hurdle(b,k*5.3,8.25*k,3.5,1.18);
    lowPass(b,-k*5.3,8.25*k,3.5);
    pad(b,k*5.85,k*3.62,3.55,3.5,4,AMBER);
    pad(b,k*5.85,-k*3.62,3.55,3.5,5.2,AMBER);
    pad(b,k*9.85,k*2.95,2.6,3.2,2.26,AQUA);
  }
}

// Two independent climbs meet on the high platform. The centre lane offers
// a quicker slide + vault line and an open arch under the final jump.
function switchback(b) {
  for(const k of [-1,1]) {
    const y=ramp(b,k*5,6.7,3.4,6.2,2.22,MINT);
    pad(b,k*5,1.85,3.65,3.5,y,MINT);
    pad(b,k*5.65,-4.5,3.7,3.7,3.6,MINT);
    hurdle(b,k*9.25,.25,3,1.16);
    solid(b,k*1.93,-6.45,.58,3.65,4.5,STEEL);
    for(const z of [-4.61,-8.29]) {
      trim(b,k*1.93,2.2,z,.32,4.3,.09,DARK);
      trim(b,k*1.93,2.2,z,.065,3.96,.11,MINT,'glow');
    }
  }
  solid(b,0,-6.45,4.44,3.65,.4,STEEL,4.5);
  trim(b,0,4.74,-6.45,4.48,.18,3.7,DARK);
  trim(b,0,4.77,-6.45,4.5,.065,3.72,MINT,'glow');
  lowPass(b,0,5.22,4.35);
  hurdle(b,0,-1.85,3.85,1.18);
}
export function trailYard(spec,api,nft) {
  const kind=spec.kind;
  const b = new Build(spec,api,{sheet:kind==='quants'?[784,360]:kind==='nonja'?[512,88]:[8,8]});
  b.site.trail=kind;
  // Scatter outside the reservation can have its own small park collider.
  // Only claim the course itself during collision queries.
  b.site.near=Math.cos((spec.radius+.7)/R);
  b.site.forward.copy(spec.forward);
  b.site.right.crossVectors(spec.dir,spec.forward);
  road(b,kind==='washout',kind==='flyover'||kind==='switchback');
  if(kind==='washout') washout(b);
  else if(kind==='flyover') flyover(b);
  else if(kind==='switchback') switchback(b);
  else {
    const tint=kind==='qunt'||kind==='wardrobe'?MINT:kind==='nonja'?AMBER:AQUA;
    const h=ramp(b,-4.11,3.52,2.03,4.55,1.75,tint);
    pad(b,-4.11,.1,2.03,2.36,h,tint);
    pad(b,-4.16,-3.24,2.14,2.4,3.03,tint);
    if (kind==='nonja'||kind==='inj') lowPass(b,3.34,3.7,3.25);
    else hurdle(b,3.34,3.7);
    if(kind==='qunt') letters(b,'QUNT',tint);
    if(kind==='inj') letters(b,'INJ',tint);
    if(kind==='wardrobe') wardrobe(b);
    if(kind==='quants') exchange(b,nft,spec.from==='talis'?11:8);
    if(kind==='nonja') dojo(b);
  }
  return b;
}

// Benny's spare uniforms, hanging in the open. One collision volume for
// the cabinet and one for each door, with a solid roof to jump onto.
function wardrobe(b) {
  const x=.45,z=-1.72;
  solid(b,x,z,4.8,1.13,3.28,'#35251d');
  trim(b,x,1.71,z+.585,4.47,2.91,.08,'#151717');
  trim(b,x,3.24,z+.19,5.04,.16,1.73,'#996745');
  trim(b,x,3.12,z+.98,4.79,.06,.12,BRASS);
  trim(b,x,.16,z+.15,4.89,.32,1.67,'#644328');
  trim(b,x,2.92,z+.78,4.5,.063,.07,BRASS);
  trim(b,x,3.055,z+.91,4,.06,.07,'#ffce81','glow');
  for(const k of [-1,1]) {
    trim(b,x+k*2.32,1.72,z+.73,.2,2.83,.62,'#795135');
    const ry=-k*1.13,dx=x+k*2.67,dz=z+1.63;
    solidDoor(b,dx,dz,ry);
    for(const y of [.53,1.7,2.91]) trim(b,x+k*2.34,y,z+.98,.12,.23,.14,BRASS);
  }
  for (const k of [-1,0,1]) {
    const X=x+k*1.41, Z=z+.83;
    const suit=['#136149','#20503c','#236646'][k+1];
    wire(b,[[X-.45,2.34,Z],[X,2.62,Z],[X+.45,2.34,Z]],.044,'#a87654');
    wire(b,[[X,2.62,Z],[X,2.75,Z],[X+.055,2.94,Z],[X-.07,2.97,Z],[X-.09,2.88,Z]],.018,BRASS);
    for(const side of [-1,1]) {
      trim(b,X+side*.452,1.61,Z,.26,1.36,.27,suit,'cloth',0,.107*side);
      trim(b,X+side*.523,.928,Z,.24,.078,.246,LIGHT,'cloth');
      trim(b,X+side*.177,.65,Z,.33,.62,.17,'#0c372a','cloth');
    }
    const front = shape([[-.44,2.32],[-.16,2.48],[.16,2.48],[.44,2.32],[.358,1.46],[.407,.9],[.04,.84],[0,.98],[-.08,.84],[-.4,.9],[-.36,1.46]]);
    b.at('cloth',slabOf(front,.29,{bevel:0}),suit,{x:X,z:Z});
    face(b,[[-.24,2.43],[-.11,2.53],[.11,2.53],[.24,2.43],[0,1.44]],X,0,Z+.159,'#fff9e9','cloth');
    for(const side of [-1,1]) {
      const mirror=pts=>pts.map(([u,v])=>[u*side,v]);
      face(b,mirror([[.23,2.44],[.37,2.23],[.253,2.16],[.32,2.09],[0,1.39]]),X,0,Z+.179,'#398766','cloth');
      face(b,mirror([[.025,2.4],[.135,2.52],[.224,2.41],[.112,2.24]]),X,0,Z+.191,'#fff','cloth');
      trim(b,X+side*.243,1.15,Z+.167,.22,.042,.034,'#0f3529','cloth');
    }
    face(b,[[-.098,2.43],[.098,2.43],[.048,2.25],[.098,1.654],[0,1.50],[-.098,1.654],[-.048,2.25]],X,0,Z+.205,RED,'cloth');
    trim(b,X+.24,1.91,Z+.167,.14,.047,.028,LIGHT,'cloth');
    for(const y of [1.29,1.073]) trim(b,X,y,Z+.17,.048,.048,.036,BRASS);
  }
  b.lamp(x,2.7,z+1.57,'#ffe2af',14);
}
function solidDoor(b,x,z,ry) {
  const t=(w,h,d,y,color)=>trim(b,x,y,z,w,h,d,color,'stone',ry);
  t(1.61,2.88,.136,1.69,'#946744');
  t(1.3,2.48,.15,1.69,'#60412b');
  t(1.4,.078,.177,1.64,BRASS);
  b.site.solid(x,z,1.61,.15,3.13,{ry});
}

function exchange(b,nft,start) {
  for (let i=0;i<3;i++) {
    const x=.5+1.89*(i-1), z=i===1?-1.34:-.6, h=i===1?3.29:2.14;
    solid(b,x,z,1.8,1.11,h,'#212c3a');
    trim(b,x,h-.054,z,1.85,.08,1.17,AQUA,'glow');
    trim(b,x,h-.965,z+.582,1.67,1.67,.09,'#7b98aa');
    // The tall one in the middle is Benny, the face of the memecoin; a Quant on either side of him
    b.art('portrait'+i,i===1?256:128,i===1?256:128,(ctx,w)=>{ if(i!==1) return nft(ctx,start+i,0,0,w); ctx.fillStyle='#2a1058'; ctx.fillRect(0,0,w,w); ctx.fillStyle='#4a1a78'; ctx.beginPath(); ctx.arc(w*.5,w*.5,w*.42,0,7); ctx.fill(); quntCoin(ctx,w*.16,w*.2,w*.09,-.25); quntCoin(ctx,w*.86,w*.3,w*.07,.2); benny(ctx,w*.5,w*.47,w*.27,'grin'); });
    b.hang('portrait'+i,x,h-.965,z+.64,1.57,1.57,{lit:.92});
    for (let k=0;k<5;k++) trim(b,x-.68+k*.206,h-1.92,z+.568,.14,.047,.04,k===i?AMBER:AQUA,'glow');
  }
  b.art('quants',305,45,(c,w,h)=>{
    c.fillStyle='#14283a'; c.fillRect(0,0,w,h);
    fit(c,'$QUNT · THE MEMECOIN',w*.5,h*.77,w*.9,34,'700 %px '+SLIM,'#ffd24a','center');
  });
  b.hang('quants',.5,.87,-.76,1.76,.26,{lit:1.42});
}

function dojo(b) {
  // A practice dummy left in the rain. Nonja's own band and scarlet sheath.
  const x=.52,z=-1.29;
  solid(b,x,z,3.02,1.57,.64,'#61422f');
  solid(b,x,z,1.84,1.19,1.19,'#2a303a',.64);
  trim(b,x,1.45,z,2.51,.56,.88,'#393c45');
  b.site.solid(x,z,2.51,.88,1.73,{y0:1.17});
  for(const k of [-1,1]) {
    trim(b,x+k*1.09,1.005,z,.37,.93,.64,'#22232d');
    trim(b,x+k*1.09,.837,z,.4,.178,.68,'#797c83');
  }
  b.at('cloth',new THREE.SphereGeometry(1,16,10).scale(1.13,1.04,.93),'#20212a',{x,y:2.68,z});
  b.site.solid(x,z,1.96,1.68,3.67,{y0:1.65});
  trim(b,x,2.718,z+.828,1.54,.394,.276,'#15141a');
  for(const k of [-1,1]) {
    trim(b,x+k*.394,2.715,z+.985,.45,.143,.06,LIGHT,'stone',0,.163*k);
    trim(b,x+k*.394-.089,2.715,z+1.018,.11,.14,.046,'#100e0f');
    trim(b,x+k*.394-.064,2.745,z+1.05,.035,.031,.018,LIGHT,'glow');
  }
  b.at('cloth',new THREE.CylinderGeometry(.95,1.12,.343,16).scale(1,1,.87),LIGHT,{x,y:3.075,z});
  b.art('band',250,41,(c,w,h)=>{
    c.fillStyle='#eceae0'; c.fillRect(0,0,w,h);
    fit(c,'CUMUNITY',w*.5,34,222,36,'700 %px '+SLIM,'#131319','center');
  });
  b.hang('band',x,3.067,z+.977,1.29,.252,{lit:.71,curve:1.19});
  for (const k of [0,1]) trim(b,x+1.38,3.13+k*.217,z-.26,1.43-.2*k,.157,.09,LIGHT,'cloth',.16,.358*k);
  trim(b,x-.31,1.97,z-.687,.166,3.96,.173,'#c4452d','stone',0,.775);
  trim(b,x-1.35,3.04,z-.687,.65,.086,.25,BRASS,'stone',0,.775);
  trim(b,x-1.7,3.39,z-.687,.164,.78,.174,'#28232c','stone',0,.775);
  for(let i=0;i<4;i++) trim(b,x-1.5-i*.131,3.19+i*.131,z-.687,.19,.072,.19,BRASS,'stone',0,.775);
}
