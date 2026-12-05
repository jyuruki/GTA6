// All portal positions and wall runs use the same curb-frame metres as the
// playable section. Lintels hang above the player and have no ground collider.
export function shellWall(f,side,center,edge,length,height,openings,wall,trim,floor=0,collisionHeight=height){
  const rotated=side==='left'||side==='right',lo=center-length/2,hi=center+length/2;
  const panel=(a,b,base,top,material,solid)=>{
    if(b-a<.02||top<=base)return;
    const m=(a+b)/2,w=rotated?.32:b-a,d=rotated?b-a:.32,x=rotated?edge:m,z=rotated?m:edge;
    f.box(x,floor+(base+top)/2,z,w,top-base,d,material);
    if(solid&&floor===0)f.block(x,z,w,d,collisionHeight);
  };
  let start=lo;
  for(const portal of openings.filter(o=>o.side===side).sort((a,b)=>a.offset-b.offset)){
    const width=portal.width||3.65,a=Math.max(lo,portal.offset-width/2),b=Math.min(hi,portal.offset+width/2);
    if(b<=start)continue;
    panel(start,a,0,height,wall,true);panel(a,b,3.22,height,wall,false);
    panel(a-.095,a+.025,0,3.22,trim,false);panel(b-.025,b+.095,0,3.22,trim,false);
    panel(a,b,3.08,3.24,trim,false);start=b;
  }
  panel(start,hi,0,height,wall,true);
}
export function drawCompound(f,lot,venue,palette){
  const {u,v,w,d,h}=lot,[wall,trim,ink]=palette,front=v-d/2;
  f.floor(u,v,w+2,d+2,'#afa998',.073);
  const storeyHeight=venue.type==='mall'?10:9;
  for(const section of lot.sections){
    const {cu,cv,w:width,d:depth,floor,openings}=section;
    for(const [side,edge] of [['front',cv-depth/2],['back',cv+depth/2]])shellWall(f,side,cu,edge,width,storeyHeight,openings,wall,trim,floor,h);
    for(const [side,edge] of [['left',cu-width/2],['right',cu+width/2]])shellWall(f,side,cv,edge,depth,storeyHeight,openings,wall,trim,floor,h);
    f.box(cu,floor+storeyHeight+.12,cv,width+.35,.24,depth+.35,trim);
    if(floor>0)f.box(cu,floor-.13,cv,width+.35,.26,depth+.35,trim);
    for(const side of [-1,1]){
      f.box(cu,floor+4.8,cv+side*(depth/2+.07),width*.93,2.34,.12,'#779396',2);
      for(let offset=-width/2+7;offset<width/2-4;offset+=13){
        const X=cu+offset,Z=cv+side*(depth/2+.16);
        f.face([[X-.19,floor+3.49,Z],[X+.19,floor+3.49,Z],[X+.19,floor+6.17,Z],[X-.19,floor+6.17,Z]],trim);
      }
      f.box(cu+side*(width/2+.07),floor+4.8,cv,.13,2.25,depth*.86,'#829d9f',2);
    }
  }
  const name=lot.sections[0].name.toUpperCase().replace(/[^A-Z0-9 ]/g,'');
  f.sign(u,6.2,front-.20,name,Math.min(20,w*.58),1.11,ink,'#f1e6ce',true);
  for(const side of [-1,1]){
    f.box(u+side*w*.19,h+.61,v+d*.16,w*.095,1.18,d*.08,'#8d9997');
    if(venue.type==='mall'||venue.type==='grocery')f.box(u+side*w*.20,h+.28,v-d*.19,w*.19,.54,d*.18,'#86a3a1',2);
  }
}
// Low timber rails enclose the park while preserving sight lines through the trees.
export function parkRail(f,side,center,edge,length,openings){
  const along=side==='front'||side==='back',lo=center-length/2,hi=center+length/2;
  function span(a,b){
    if(b-a<.1)return;
    const mid=(a+b)/2,x=along?mid:edge,z=along?edge:mid,w=along?b-a:.18,d=along?.18:b-a;
    for(const h of [.48,1.02])f.box(x,h,z,w,.14,d,'#977e56');
    f.block(x,z,w,d,1.1);
    const count=Math.ceil((b-a)/3.3);
    for(let i=0;i<=count;i++){
      const t=a+(b-a)*i/count;
      f.pipe(along?t:edge,.61,along?edge:t,.11,.10,1.22,'#78694d',6);
    }
  }
  let a=lo;
  for(const door of openings.filter(o=>o.side===side).sort((a,b)=>a.offset-b.offset)){
    const radius=(door.width||3.7)/2;
    span(a,door.offset-radius);a=door.offset+radius;
  }
  span(a,hi);
}
export function drawReserveYard(f,lot){
  const part=lot.sections[0],{u,v,w,d}=lot;
  f.floor(u,v,w,d,'#83996a',.07);
  f.floor(u,v,3.6,d,'#ccb990',.09);
  for(const side of [-1,1]){
    parkRail(f,side<0?'left':'right',v,u+side*w/2,d,part.openings);
    parkRail(f,side<0?'front':'back',u,v+side*d/2,w,part.openings);
    // Stand trees in the perimeter planting strip, clear of the public and keeper paths.
    for(const k of [-.32,0,.31]){
      const x=u+side*(w*.43),z=v+k*d+(side<0?.8:0);
      f.pipe(x,2.05,z,.31,.22,4.1,'#857054',7);
      f.pipe(x,4.37,z,2.64,2.03,2.3,'#537953',8);f.pipe(x-.42,5.72,z,2.05,.4,1.6,'#73965c',8);
    }
  }
}
export function drawPedestrianLinks(g,site){
  for(const link of site.links){
    const [a,b]=link.points,span=Math.hypot(b.x-a.x,b.z-a.z);
    if(span<.01)continue;
    const ox=(a.z-b.z)/span,oz=(b.x-a.x)/span,r=1.8;
    const corner=(p,k,h)=>[p.x+ox*k,h,p.z+oz*k];
    const park=site.type==='zoo';
    g.quad(corner(a,r,.13),corner(b,r,.13),corner(b,-r,.13),corner(a,-r,.13),park?'#c5b18e':'#bab29f');
    for(const side of [-1,1]){
      const k=side*r;
      if(park){
        for(const y of [.50,.99])g.quad(corner(a,k,y),corner(b,k,y),corner(b,k,y+.12),corner(a,k,y+.12),'#99805b');
      }else g.quad(corner(a,k,.12),corner(b,k,.12),corner(b,k,3.46),corner(a,k,3.46),'#9baea7');
    }
    if(!park)g.quad(corner(a,r,3.48),corner(b,r,3.48),corner(b,-r,3.48),corner(a,-r,3.48),'#b7b5a7');
  }
}
