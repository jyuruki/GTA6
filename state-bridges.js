// Overwater deck heights propagate through shared road nodes. Intersections and
// adjacent road chains then agree at a landfall or the middle of a bridge.
export function buildBridgeProfiles(roads,terrain) {
  const nodes=new Map(),edges=[];
  function sample(x,z,key){
    if(key&&nodes.has(key))return nodes.get(key);
    const overWater=terrain(x,z)==='water';
    const q={x,z,h:overWater?7.2:0,overWater};
    if(key)nodes.set(key,q);return q;
  }
  for(const r of roads){
    const len=Math.hypot(r.x2-r.x1,r.z2-r.z1),n=Math.max(1,Math.ceil(len/29)),points=[];
    for(let i=0;i<=n;i++){
      const t=i/n,x=i===n?r.x2:r.x1+(r.x2-r.x1)*t,z=i===n?r.z2:r.z1+(r.z2-r.z1)*t;
      points.push(sample(x,z,i===0||i===n?x+','+z:null));
      if(i)edges.push([points[i-1],points[i],len/n*.057]);
    }
    r.deck=points;r.lengthMetres=len;
  }
  // A 5.7% abutment approach to a 7.2m deck extends about 126 metres.
  for(let j=0;j<24;j++){
    let changed=false;
    for(const [a,b,fall] of edges){
      if(a.h<b.h-fall-.001){a.h=b.h-fall;changed=true;}
      if(b.h<a.h-fall-.001){b.h=a.h-fall;changed=true;}
    }
    if(!changed)break;
  }
  let crossings=0;
  for(const r of roads){
    if(!r.deck.some(q=>q.h>0))delete r.deck;
    else if(r.deck.some(q=>q.overWater))crossings++;
  }
  return crossings;
}
export function deckLift(r,x,z){
  const p=r.deck;if(!p)return 0;
  const dx=r.x2-r.x1,dz=r.z2-r.z1;
  const t=Math.max(0,Math.min(1,((x-r.x1)*dx+(z-r.z1)*dz)/(dx*dx+dz*dz)));
  const j=t*(p.length-1),i=Math.min(p.length-2,Math.floor(j));
  return p[i].h+(p[i+1].h-p[i].h)*(j-i);
}
export function paintBridge(g,r,solids,landHeightAt,piers){
  const p=r.deck;if(!p)return;
  const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
  const heading=Math.atan2(-dx,dz),edge=r.w/2+.58;
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i];
    if(Math.min(a.h,b.h)<1.8)continue;
    const za=landHeightAt(a.x,a.z)+a.h,zb=landHeightAt(b.x,b.z)+b.h;
    const point=(q,h,o)=>[q.x-dz*o,h,q.z+dx*o];
    for(const side of [-1,1]){
      const inner=edge*side,outer=(edge+.23)*side;
      g.quad(point(a,za-.75,outer),point(b,zb-.75,outer),point(b,zb+.09,outer),point(a,za+.09,outer),'#9ba9a3');
      if(!a.overWater&&!b.overWater)continue;
      g.quad(point(a,za+.70,inner),point(b,zb+.70,inner),point(b,zb+1.00,inner),point(a,za+1.00,inner),'#a7b9b4');
      const x=(a.x+b.x)*.5-dz*inner,z=(a.z+b.z)*.5+dx*inner,y=(za+zb)*.5;
      g.box(x,y+.41,z,.18,.84,.25,'#718384',heading);
      solids.push({x,z,w:.24,d:Math.hypot(b.x-a.x,b.z-a.z),a:heading,h:1,baseY:y,bridge:true});
    }
    if(b.overWater&&(i%2===0||p.length===2)){
      const key=Math.round(b.x)+','+Math.round(b.z);if(piers.has(key))continue;piers.add(key);
      g.box(b.x,(zb-.75)*.5-.7,b.z,r.w*.67,zb+.65,1.20,'#8c9994',heading);
    }
  }
}
