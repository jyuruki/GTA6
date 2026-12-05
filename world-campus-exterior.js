import {regionList} from './wildlife-regions.js';
import {planTrail} from './wildlife-trails.js';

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
    if(floor+16<h){
      // An open service level carries the pedestrian bridges between occupied
      // floors. Keep a clear span at the height of each real bridge deck.
      for(const su of [-1,1])for(const sv of [-1,1]){
        const gap=16-storeyHeight;
        f.box(cu+su*width*.41,floor+storeyHeight+gap/2,cv+sv*depth*.42,1.4,gap,1.4,wall);
      }
    }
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
export function drawReserveYard(f,lot,site){
  const member=lot.sections[0],idx=site.footprints.indexOf(member),region=regionList(false)[idx-1];
  const plan=planTrail(region.shape,idx,{sea:false,stretch:1+(idx%3)*.025,extraCount:member.gates.size-2});
  const {u,v,w,d}=lot;
  f.floor(u,v,w,d,'#789266',.055);
  // Orient district walks exactly as their detailed visitor trails are oriented.
  const uv=p=>[member.u-p.x,member.v-p.z];
  for(const line of plan.paths){
    for(let i=1;i<line.length;i++){
      const [x,z]=uv(line[i-1]),[X,Z]=uv(line[i]),dx=X-x,dz=Z-z,n=Math.hypot(dx,dz)||1,ox=-dz*2.8/n,oz=dx*2.8/n;
      f.face([[x+ox,.095,z+oz],[X+ox,.095,Z+oz],[X-ox,.095,Z-oz],[x-ox,.095,z-oz]],'#cebf92');
    }
  }
  for(const side of [-1,1]){
    f.box(u+side*w/2,.95,v,.22,1.9,d,'#738166');f.block(u+side*w/2,v,.22,d,1.9);
    f.box(u,.95,v+side*d/2,w,1.9,.22,'#738166');f.block(u,v+side*d/2,w,.22,1.9);
  }
  f.sign(u,2.6,v-d/2-.25,member.name.toUpperCase().replace(/[^A-Z0-9 ]/g,''),17,1.28,'#43694a','#f0e6bf');
  // Habitat foliage and small keeper pavilions occupy the plots between walks.
  const clear=(x,z)=>{
    for(const line of plan.paths)for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<9)return false;
    }
    return true;
  };
  for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++){
    const x=c*43+9*Math.sin(r+idx),z=r*42+11*Math.sin(c+idx);if(!clear(x,z))continue;
    const X=member.u-x,Z=member.v-z,n=r*5+c+idx;
    if(n%7===0){f.floor(X,Z,16,12,'#c6b387',.094);for(const a of [-6,6])for(const b of [-4,4])f.pipe(X+a,2.1,Z+b,.2,.17,4.2,'#89734c',5);f.box(X,4.42,Z,16,.38,12,'#718369');}
    else{const h=5.5+2*Math.sin(n);f.pipe(X,h/2,Z,.35,.23,h,'#82755b',7);f.pipe(X,h,Z,3.6,2.1,3.2,'#638257',7);f.pipe(X,h+2.01,Z,2.78,.58,1.9,'#739162',7);}
  }
}
export function drawPedestrianLinks(g,site,lots,nearRoad=()=>false){
  const park=site.type==='zoo',shafts=new Set(),cs=Math.cos(site.a),sn=Math.sin(site.a);
  function overheadShell(p){
    if(park)return;
    const dx=p.x-site.x,dz=p.z-site.z,u=cs*dx+sn*dz,v=-sn*dx+cs*dz-site.half;
    const height=site.type==='mall'?10:9;
    for(const lot of lots){
      const shell=lot.sections.find(s=>p.y>=s.floor-.1&&p.y<s.floor+height-.4&&Math.abs(u-s.cu)<s.w/2-.8&&Math.abs(v-s.cv)<s.d/2-.8);
      if(shell)return shell;
    }
  }
  for(const link of site.links){
    for(let i=1;i<link.points.length;i++){
      const a=link.points[i-1],b=link.points[i],dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz),lo=Math.min(a.y,b.y),high=Math.max(a.y,b.y);
      if(high<.01&&lo<0)continue;
      const shell=overheadShell(a);
      if(shell&&shell===overheadShell(b))continue;
      if(span<.1){
        const key=a.x.toFixed(2)+'/'+a.z.toFixed(2)+'/'+lo+'/'+high;
        if(shafts.has(key)||high-lo<.12)continue;shafts.add(key);
        const bottom=Math.max(0,lo),height=high-bottom,heading=site.a,cs=Math.cos(heading),sn=Math.sin(heading);
        const box=(u,y,v,w,h,d,color)=>g.box(a.x+cs*u-sn*v,y,a.z+sn*u+cs*v,w,h,d,color,heading);
        // Framed landings and a glass-backed shaft enclose the moving car.
        for(const u of [-1.64,1.64])for(const v of [-1.45,1.45])box(u,bottom+height/2,v,.20,height+.12,.20,park?'#86765b':'#697b7c');
        box(0,bottom+height/2,1.54,3.30,height,.12,park?'#72968b':'#849fa1');
        box(0,high-.04,0,3.7,.25,3.7,'#889289');box(0,high+3.14,0,3.7,.21,3.7,'#6e8077');
        for(const level of [bottom,high]){
          for(const u of [-1.25,1.25])box(u,level+1.46,-1.55,.17,2.93,.29,'#91a099');
          box(0,level+2.92,-1.54,2.62,.20,.29,'#d8c79d');box(1.49,level+1.26,-1.72,.17,.32,.07,'#e7ce7b');
        }
        continue;
      }
      if(lo<-.1)continue;
      const ox=-dz/span,oz=dx/span,r=1.78;
      const corner=(p,k,h)=>[p.x+ox*k,p.y+h,p.z+oz*k];
      const ground=high<.16,base=ground?.15:-.08;
      g.quad(corner(a,r,base),corner(b,r,base),corner(b,-r,base),corner(a,-r,base),park?'#a18d68':'#b6ad98');
      if(ground){
        g.quad(corner(a,r,3.5),corner(b,r,3.5),corner(b,-r,3.5),corner(a,-r,3.5),'#a8a79a');
        for(const side of [-1,1])g.quad(corner(a,side*r,.17),corner(b,side*r,.17),corner(b,side*r,3.48),corner(a,side*r,3.48),'#97a9a1');
        continue;
      }
      for(const side of [-1,1]){
        g.quad(corner(a,side*r,-.29),corner(b,side*r,-.29),corner(b,side*r,.12),corner(a,side*r,.12),'#75837c');
        g.quad(corner(a,side*r,.92),corner(b,side*r,.92),corner(b,side*r,1.08),corner(a,side*r,1.08),'#76857b');
        const steps=Math.ceil(span/(park?14:20));
        for(let j=0;j<=steps;j++){
          const t=j/steps,x=a.x+dx*t+side*ox*r,z=a.z+dz*t+side*oz*r,y=a.y+(b.y-a.y)*t,du=dx/span*.071,dv=dz/span*.071;
          g.quad([x-du,y,z-dv],[x+du,y,z+dv],[x+du,y+.98,z+dv],[x-du,y+.98,z-dv],'#738179');
        }
      }
      if(park)for(let m=22;m<span-8;m+=38){
        const t=m/span,x=a.x+t*dx,z=a.z+t*dz,y=a.y+(b.y-a.y)*t;
        if(!nearRoad(x,z,2.5))g.cyl(x,y/2-.18,z,.51,.41,y-.25,'#8b826a',6);
      }
    }
  }
}
