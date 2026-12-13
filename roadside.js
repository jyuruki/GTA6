import {planSignals,lensMaterial} from './road-signals.js';
import {drawDestination,installDestinationLife} from './destination-life.js';
import {createRoadProps} from './road-prop-physics.js';
import {lettering} from './guide-lettering.js';

const cell=192;
const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
function add(map,k,item){if(!map.has(k))map.set(k,[]);map.get(k).push(item);}
function roadDistance(x,z,r){
  const vx=r.x2-r.x1,vz=r.z2-r.z1,t=clamp(((x-r.x1)*vx+(z-r.z1)*vz)/(vx*vx+vz*vz||1),0,1);
  return Math.hypot(x-r.x1-t*vx,z-r.z1-t*vz);
}
function geometry(mesh){
  if(mesh.quad)return mesh;
  return {...mesh,quad(a,b,c,d,col,tag){mesh.tri(a,b,c,col,tag);mesh.tri(a,c,d,col,tag);}};
}
function beam(g,a,b,width,depth,col){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],flat=Math.hypot(dx,dz),len=Math.hypot(flat,dy);
  if(flat<.01){g.box(a[0],(a[1]+b[1])/2,a[2],width,len,depth,col);return;}
  const right=[-dz/flat,0,dx/flat],up=[-dx/flat*dy/len,flat/len,-dz/flat*dy/len];
  const ring=p=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>p.map((n,i)=>n+u*width/2*right[i]+v*depth/2*up[i]));
  const q=ring(a),r=ring(b);for(let i=0;i<4;i++)g.quad(q[i],r[i],r[(i+1)%4],q[(i+1)%4],col);
}
// Two perpendicular, double-sided street-name blades share a signal pole. Text
// is drawn only on the near tile; the green silhouettes survive the distant LOD.
function streetBlades(g,o,lod){
  for(const [i,blade] of o.blades.entries()){
    const {dx,dz,road}=blade;
    const name=road.streetName.toUpperCase().replace(/STREET$/,'ST').replace(/AVENUE$/,'AVE')
      .replace(/BOULEVARD$/,'BLVD').replace(/DRIVE$/,'DR').replace(/ROAD$/,'RD');
    const pixel=.028,units=[...name].reduce((n,c)=>n+(c===' '?3.4:6),-1);
    const y=o.y+2.92+i*.37,w=units*pixel+.19;
    g.box(o.x,y,o.z,w,.34,.075,'#21624e',Math.atan2(dz,dx),30);
    if(lod)continue;
    for(const side of [-1,1]){
      const point=(u,v)=>[o.x+side*(dx*u-dz*.043),y+v,o.z+side*(dz*u+dx*.043)];
      const rect=(l,b,r,t,col)=>g.quad(point(l,b),point(r,b),point(r,t),point(l,t),col,30);
      lettering(rect,name,-units*pixel/2,3.5*pixel,pixel,'#f4f4de');
    }
  }
}
function housing(g,o,lod){
  const {x,y,z,dx,dz,arm}=o,rx=-dz,rz=dx,a=Math.atan2(dx,-dz);
  if(o.blades)streetBlades(g,o,lod);
  const head=o.head,stem=[x,y+5.84,z],attach=[head.x,y+5.73,head.z];
  g.cyl(x,y+2.96,z,.155,.093,5.92,'#666f75',6);
  if(!lod){g.box(x,y+.16,z,.49,.32,.49,'#b9b2a1',a);g.box(x+.15*rx,y+1.05,z+.15*rz,.32,.52,.38,'#657370',a);}
  beam(g,stem,attach,.15,.18,'#737c80');
  const p=(u,v,d)=>[head.x+rx*u-dx*d,head.y+v,head.z+rz*u-dz*d];
  g.box(head.x,head.y,head.z,.65,1.68,.42,'#353f48',a);
  g.box(head.x-.045*dx,head.y,head.z-.045*dz,.77,1.81,.15,'#d1aa60',a);
  for(let j=0;j<3;j++){
    const h=.53-j*.53,mat=lensMaterial(arm,j),col=['#ff4d32','#ffba25','#42f89a'][j];
    const rim=.224;
    if(!lod)g.quad(p(-.27,h+.20,.19),p(.27,h+.20,.19),p(.27,h+.24,.46),p(-.27,h+.24,.46),'#273039');
    const ring=Array.from({length:8},(_,i)=>p(Math.cos(i*Math.PI/4+Math.PI/8)*rim,h+Math.sin(i*Math.PI/4+Math.PI/8)*rim,.223));
    // Two halves retain the lens silhouette when the software renderer culls tiny triangles.
    for(let i=2;i<8;i++)g.tri(ring[0],ring[i-1],ring[i],col,mat);
  }
}
function lamp(g,o,lod){
  const {x,y,z,dx,dz,h,arm}=o,right=[-dz,dx],a=Math.atan2(dx,-dz);
  const start=[x,y+h-.68,z],mid=[x+right[0]*arm*.52,y+h+.17,z+right[1]*arm*.52];
  const head=[x+right[0]*arm,y+h+.18,z+right[1]*arm];
  g.cyl(x,y+(h-.65)/2,z,.145,.080,h-.65,'#77838a',lod?4:6);
  beam(g,start,mid,.13,.15,'#829098');beam(g,mid,head,.13,.12,'#89969d');
  g.box(head[0],head[1],head[2],.95,.20,.48,'#6c777b',a);
  g.box(head[0],head[1]-.11,head[2],.77,.055,.39,'#ffe9c4',a,29);
  if(!lod)g.cyl(x,y+.14,z,.30,.26,.28,'#b6b6a8',6);
}
function shelter(g,o,lod){
  const {x,z,y,dx,dz}=o,a=Math.atan2(dx,-dz),co=Math.cos(a),si=Math.sin(a);
  const p=(u,v,t)=>[x+u*co-t*si,y+v,z+u*si+t*co];
  const box=(u,v,t,w,h,d,col)=>g.box(...p(u,v,t),w,h,d,col,a);
  box(0,.08,0,1.75,.16,4.95,'#c8c6b5');box(0,2.46,0,1.82,.19,5,'#4b9c96');
  for(const t of [-2.17,2.17])box(.60,1.25,t,.12,2.34,.12,'#586a70');
  box(.63,1.35,.03,.07,1.49,4.29,'#7f9ca3');
  box(-.01,.57,.30,.54,.12,3.14,'#bb9575');
  for(const t of [-.91,1.4])box(.01,.31,t,.12,.51,.17,'#65777b');
  if(lod)return;
  box(-.18,1.46,-2.6,.12,2.86,.12,'#647078');box(-.20,2.43,-2.60,.08,.8,.5,'#3d8079');
  box(-.25,2.49,-2.60,.05,.25,.31,'#ebd9a5');box(-.19,1.62,-2.62,.08,.55,.38,'#e8e4d2');
}
function bin(g,o){
  g.cyl(o.x,o.y+.46,o.z,.30,.28,.92,'#536a66',8);
  g.cyl(o.x,o.y+.94,o.z,.31,.26,.09,'#354a4b',8);
}
function beachLamp(g,{x,y,z}){
  g.cyl(x,y+2.75,z,.14,.09,5.5,'#66837c',7);
  g.box(x-.55,y+5.52,z,1.23,.11,.13,'#66837c');
  g.box(x-.94,y+5.47,z,.67,.14,.42,'#ffe5be',0,4);
}
function bench(g,{x,y,z,a}){
  const co=Math.cos(a),si=Math.sin(a);
  const seat=(u,h,v,w,d,t,color)=>g.box(x+u*co-v*si,y+h,z+u*si+v*co,w,d,t,color,a);
  for(const v of [-.78,.78])seat(0,.23,v,.54,.38,.085,'#4c6261');
  for(const u of [-.21,-.07,.07,.21])seat(u,.45,0,.115,.08,2.0,'#aa805b');
  for(const h of [.63,.81])seat(-.27,h,0,.08,.13,2.0,'#b48b65');
}
function boulevardTree(g,o,lod){
  const {x,y,z,h,seed,palm}=o;
  if(!lod){
    g.cyl(x,y+.15,z,1.02,.98,.27,'#b0a491',8);
    g.cyl(x,y+.30,z,.86,.86,.035,'#655746',8);
  }
  if(g.plant?.({kind:palm?'palm':'hardwood',x,z,baseY:y,phase:seed,h}))return;
  g.cyl(x,y+h*.38,z,palm?.24:.32,palm?.17:.22,h*.76,palm?'#88745e':'#716555',lod?5:7);
  if(palm){
    const colors=['#467d57','#4c875d','#64905a','#729d68'];
    const n=lod?7:10;
    for(let j=0;j<n;j++){
      const a=seed+j*6.283/n,dx=Math.cos(a),dz=Math.sin(a);
      const len=h*(.4+.08*Math.sin(j*3+seed));
      const p=(t,side)=>[x+dx*t*len-dz*side,y+h*(.79+.17*Math.sin(t*3.45)-.11*t*t),z+dz*t*len+dx*side];
      for(let k=0;k<3;k++){
        const lo=k/3,hi=(k+1)/3,w=.38*Math.sin((lo+.11)*2.9),w2=hi===1?.018:.38*Math.sin((hi+.11)*2.9);
        g.quad(p(lo,0),p(hi,0),p(hi,w2),p(lo,w),colors[(j+1)%4]);
        g.quad(p(lo,-w),p(hi,-w2),p(hi,0),p(lo,0),colors[j%4]);
      }
      if(!lod)for(let k=1;k<=5;k++){
        const t=.11+k*.127,wide=.50*Math.sin(t*3.05);
        for(const side of [-1,1]){
          const tip=p(t+.18,side*wide);tip[1]-=.28;
          g.tri(p(t,0),tip,p(t+.115,side*wide*.31),colors[j%4]);
        }
      }
    }
  }else{
    const crowns=lod?3:5,col=['#638250','#6d8e58','#547948','#779860','#6e9259'];
    for(let i=0;i<crowns;i++){
      const a=seed+i*2.399,r=i?1.65:0,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
      const level=h*(i?.71+.02*(i%2):.90),rad=i?2.1:2.35;
      if(!lod&&i)beam(g,[x,y+h*.47,z],[u,y+level,v],.15,.13,'#776b59');
      g.cyl(u,y+level,v,rad,rad*.65,rad*.68,col[i],lod?5:7);
      g.cyl(u,y+level-rad*.48,v,rad*.46,rad,rad*.3,col[(i+2)%5],lod?5:7);
    }
  }
}
function sidewalkPoint(o){
  const {x,z,dx,dz,length,y0,y1}=o,rx=-dz,rz=dx;
  return (t,side,h)=>[x+dx*(t-.5)*length+rx*side,y0+(y1-y0)*t+h,z+dz*(t-.5)*length+rz*side];
}
function sidewalkDeck(pt){
  return [pt(0,-1.17,.16),pt(0,1.17,.16),pt(1,1.17,.16),pt(1,-1.17,.16)];
}
function sidewalk(g,o,lod){
  const pt=sidewalkPoint(o),length=o.length;
  g.quad(...sidewalkDeck(pt),'#c9c5b6');
  g.quad(pt(0,-1.17,-.05),pt(0,-1.17,.16),pt(1,-1.17,.16),pt(1,-1.17,-.05),'#a7a79f');
  if(lod)return;
  for(let d=1.9;d<length;d+=3.8){
    const t=d/length;
    g.quad(pt(t,-1.11,.17),pt(t,1.12,.17),pt(t+.03/length,1.12,.17),pt(t+.03/length,-1.11,.17),'#a9ab9e');
  }
}
function sign(g,o,lod){
  const {x,y,z,dx,dz}=o,rx=-dz,rz=dx,a=Math.atan2(dx,-dz);
  const p=(u,v,d=0)=>[x+rx*u-dx*d,y+v,z+rz*u-dz*d];
  if(o.kind==='bend'){
    g.box(x,y+1.25,z,.10,2.5,.09,'#78857e',a);
    const diamond=(r,d,col)=>g.quad(p(0,2.08-r,d),p(r,2.08,d),p(0,2.08+r,d),p(-r,2.08,d),col);
    diamond(.63,.07,'#4c4b43');diamond(.55,.08,'#e8b342');
    g.quad(p(-.22,1.85,.09),p(.03,1.85,.09),p(.27,2.08,.09),p(.03,2.08,.09),'#414341');
    g.quad(p(.27,2.08,.09),p(.03,2.31,.09),p(-.22,2.31,.09),p(.03,2.08,.09),'#414341');return;
  }
  // One outside support with a cantilever over the shoulder and right lane.
  const center=-2.8,top=8.25,bottom=5.46,left=center-3.6,right=center+3.6;
  g.cyl(x,y+3.94,z,.22,.17,7.88,'#7e8889',6);
  for(const h of [5.83,7.40])beam(g,p(.02,h,-.23),p(left+.19,h,-.23),.15,.18,'#879294');
  g.box(...p(center,(top+bottom)/2,0),right-left,top-bottom,.18,'#215b4a',a,30);
  const rect=(u,v,u2,v2,c,d=.103)=>g.quad(p(u,v,d),p(u2,v,d),p(u2,v2,d),p(u,v2,d),c,30);
  const ink='#eff0d8';
  rect(left+.10,bottom+.09,right-.10,bottom+.14,ink);rect(left+.10,top-.14,right-.10,top-.09,ink);
  rect(left+.10,bottom+.09,left+.15,top-.09,ink);rect(right-.15,bottom+.09,right-.10,top-.09,ink);
  rect(right-2.10,top-.06,right,top+.66,'#e4b756');
  if(lod)return;
  const write=(text,x,top,size,col)=>lettering((a,b,c,d,color)=>rect(a,b,c,d,color,.126),text,x,top,size,col);
  write('EXIT '+o.number,right-1.99,top+.53,.055,'#203b32');
  const lines=o.name.toUpperCase().replace(/[^A-Z0-9 -]/g,'').split(/ +/).filter(Boolean);
  const rows=lines.length>1?[lines.slice(0,-1).join(' '),lines.at(-1)]:lines;
  rows.slice(0,2).forEach((row,i)=>write(row,left+.37,top-.51-i*.94,Math.min(.106,5.7/(6*row.length)),ink));
  for(const u of [center-1.8,center+1.8]){
    beam(g,p(u,bottom+.09,0),p(u,bottom-.20,.52),.06,.07,'#70847c');
    g.box(...p(u,bottom-.17,.53),.54,.11,.19,'#707878',a);
    g.box(...p(u,bottom-.106,.53),.43,.025,.13,'#ffe9c4',a,29);
  }
  const s=right-.81,b=bottom+.44;
  g.quad(p(s-.44,b,.13),p(s-.24,b-.02,.13),p(s+.33,b+.59,.13),p(s+.18,b+.71,.13),ink,30);
  g.tri(p(s+.38,b+.73,.13),p(s+.38,b+.25,.13),p(s-.10,b+.73,.13),ink,30);
}

const drawItem={signal:housing,lamp,shelter,bin,beachLamp,bench,tree:boulevardTree,sidewalk,destination:drawDestination,bend:sign,guide:sign};
export function installRoadside(mesh,world){
  const g=geometry(mesh),height=world.heightAt||(()=>0),state=world.kind==='state';
  const byTile=new Map(),roadIndex=new Map(),occupied=new Map(),lightIndex=new Map();
  const range=(x0,z0,x1,z1,visit)=>{
    for(let i=Math.floor(x0/cell);i<=Math.floor(x1/cell);i++)
      for(let j=Math.floor(z0/cell);j<=Math.floor(z1/cell);j++)visit(i+','+j);
  };
  for(const r of world.roads){
    const pad=r.w/2+3;
    range(Math.min(r.x1,r.x2)-pad,Math.min(r.z1,r.z2)-pad,Math.max(r.x1,r.x2)+pad,Math.max(r.z1,r.z2)+pad,k=>add(roadIndex,k,r));
  }
  function occupy(o,r){range(o.x-r,o.z-r,o.x+r,o.z+r,k=>add(occupied,k,{o,r}));}
  for(const o of [...world.blocks,...world.solids]){
    occupy(o,o.r||Math.hypot(o.w||0,o.d||0)/2);
  }
  function fits(x,z,r=0.26,allowWater=false){
    if(world.venueReserved?.(x,z,r)||world.oceanHotel?.reserved(x,z,r)||world.onPierPath?.(x,z,r))return false;
    if((roadIndex.get(key(x,z))||[]).some(e=>roadDistance(x,z,e)<e.w/2+r+.12))return false;
    if(!allowWater&&(world.terrain?.(x,z)||world.ground?.(x,z))==='water')return false;
    return !(occupied.get(key(x,z))||[]).some(({o,r:bound})=>{
      if(Math.hypot(x-o.x,z-o.z)>=r+bound+.18)return false;
      if(o.r||!o.w||!o.d)return true;
      const cs=Math.cos(o.a||0),sn=Math.sin(o.a||0),dx=x-o.x,dz=z-o.z;
      return Math.abs(dx*cs+dz*sn)<o.w/2+r+.18&&Math.abs(dz*cs-dx*sn)<o.d/2+r+.18;
    });
  }
  const roadProps=createRoadProps(height);world.roadProps=roadProps;
  const counts={bin:0,beachLamp:0,bench:0,lamp:0,signal:0,streetSign:0,shelter:0,bend:0,guide:0,tree:0,sidewalk:0,destination:0};
  const lights=[...(world.siteLights||[])];
  const lightMount=new WeakMap();
  // Parks have their own bank of inward-facing lights. Keep the four
  // roadside slots for ordinary lamps, including the street by the gate.
  for(const source of lights)if(!source.court&&!source.alley)add(lightIndex,key(source.x,source.z),source);
  function place(item,r,h,baseY){
    item.y=baseY??height(item.x,item.z);
    add(byTile,key(item.x,item.z),item);counts[item.kind]++;
    if(r){
      const solid={x:item.x,z:item.z,r,h,baseY:item.y};world.solids.push(solid);occupy(solid,r);
      roadProps.add(item,solid,drawItem[item.kind]);
    }
    if(item.kind==='lamp'){
      const source={x:item.x-item.dz*item.arm,y:item.y+item.h+.04,z:item.z+item.dx*item.arm};
      lights.push(source);lightMount.set(source,item);add(lightIndex,key(source.x,source.z),source);
    }
  }
  for(const {item,solid} of world.beachFurniture||[]){
    place(item,0,0,solid.baseY||0);roadProps.add(item,solid,drawItem[item.kind]);
  }
  const signals=planSignals(world),signedJunctions=new Set();
  for(const j of signals)for(const arm of j.arms){
    const {dx,dz,x,z,road,width}=arm,rx=-dz,rz=dx;
    // Mark the painted line at the same coordinate consumed by the traffic controller.
    function marking(v,w,o,depth,color){
      const p=(s,t)=>{const xx=x+rx*(o+s*w/2)+dx*(v+t*depth/2),zz=z+rz*(o+s*w/2)+dz*(v+t*depth/2);return [xx,height(xx,zz)+.086,zz];};
      g.quad(p(-1,-1),p(-1,1),p(1,1),p(1,-1),color);
    }
    marking(0,width-.18,0,.52,'#eee9d2');
    if(j.arms.length>=3 && world.terrain?.(j.x,j.z)!=='water'){
      const full=road.w-1.1,center=-arm.laneOffset;
      for(let side=-full/2+.45;side<full/2-.21;side+=1.12)marking(2.35,.45,center+side,2.4,'#d8d8c5');
    }
    // The overhead head sits beyond the stop bar, visible to a stopped driver.
    const curb=road.w/2+1.05-arm.laneOffset;
    let mount=null;
    for(const v of [arm.back*2-1,arm.back*2+3,5.5,1,-1.5])for(const extra of [0,1.4,3]){
      if(mount)break;
      const side=curb+extra,xx=x+rx*side+dx*v,zz=z+rz*side+dz*v;
      if(fits(xx,zz,.22)){mount={x:xx,z:zz,v};break;}
    }
    // In the compact map a pre-authored building can already occupy the pole
    // location. A wire-suspended head has no new roadside collision in that case.
    if(!mount)mount={x:x+rx*curb+dx*1.5,z:z+rz*curb+dz*1.5,v:1.5,wire:true};
    const y=height(x+dx*mount.v,z+dz*mount.v),head={x:x+dx*mount.v,y:y+4.76,z:z+dz*mount.v};
    arm.head=head;
    let blades;
    if(!signedJunctions.has(j)&&!mount.wire&&road.streetName&&j.arms.some(a=>a.road.streetDistrict)){
      // At an address axis, names can change across the intersection. Choose
      // the two stretches meeting this corner so their quadrant prefixes agree.
      const corner=j.arms.filter(b=>b.road.streetName&&(mount.x-j.x)*b.dx+(mount.z-j.z)*b.dz<0);
      const along=corner.find(b=>Math.abs(b.dx*dx+b.dz*dz)>.8)||arm;
      const cross=corner.find(b=>Math.abs(b.dx*dx+b.dz*dz)<.5);
      if(cross){blades=[along,cross];signedJunctions.add(j);counts.streetSign++}
    }
    place({...mount,dx,dz,head,arm,blades,kind:'signal'},mount.wire?0:.14,5.9,y);
  }
  // Signs go in first so a newly generated light column cannot take their foundations.
  for(const junction of world.interchanges||[]){
    const guide=junction.guide;
    if(!guide||!Number.isFinite(guide.a))continue;
    const dx=Math.sin(guide.a),dz=-Math.cos(guide.a),edge=guide.edge||{};
    const width=edge.w||22;
    for(const shift of [0,-8,-16,8,-32,16]){
      const alongX=guide.x+dx*shift,alongZ=guide.z+dz*shift;
      const off=width/2+1.80,x=alongX-dz*off,z=alongZ+dx*off;
      if(!fits(x,z,.32,true))continue;
      place({kind:'guide',x,z,dx,dz,name:junction.name,number:junction.number},.22,7.88,height(alongX,alongZ));break;
    }
  }
  for(let index=0;index<world.roads.length;index++){
    const r=world.roads[index],vx=r.x2-r.x1,vz=r.z2-r.z1,length=Math.hypot(vx,vz);
    if(length<30||r.roadClass==='ramp')continue;
    const dx=vx/length,dz=vz/length,rx=-dz,rz=dx,mx=(r.x1+r.x2)/2,mz=(r.z1+r.z2)/2;
    const cover=world.terrain?.(mx,mz),town=state?cover==='city':r.type==='urban'||r.type==='beach'||r.type==='port';
    const bridge=!!r.deck||r.type==='causeway',major=['collector','arterial','freeway','highway'].includes(r.roadClass);
    const forest=cover==='forest'||cover==='marsh';
    // Light built-up streets and bridges at street scale. Unlit rural bends
    // use reflective roadside chevrons and keep their wooded character.
    const spacing=bridge?68:major?(town?49:107):town?55:Infinity;
    const seed=Math.abs(Math.imul(Math.round(r.x1*3+r.z2*5),2654435761))%199;
    if(state&&town&&!bridge){
      // Put sidewalks on surface streets only. Freeway landscaping is set well
      // back from the hard shoulder. Skip sidewalks at joining streets.
      for(const side of [-1,1]){
        if(r.roadClass!=='freeway'&&length>40){
          const available=length-27,n=Math.ceil(available/21),slab=available/n;
          for(let j=0;j<n;j++){
            const mid=13.5+slab*(j+.5),off=r.w/2+1.35;
            const x=r.x1+dx*mid+rx*off*side,z=r.z1+dz*mid+rz*off*side;
            const clear=[-slab/2,0,slab/2].every(d=>{
              const xx=x+dx*d,zz=z+dz*d;
              return world.terrain(xx,zz)==='city'&&!(roadIndex.get(key(xx,zz))||[]).some(other=>other!==r&&roadDistance(xx,zz,other)<other.w/2+1.20);
            });
            if(!clear)continue;
            const sx=dx*side,sz=dz*side;
            const panel={kind:'sidewalk',x,z,dx:sx,dz:sz,length:slab,
              y0:height(x-sx*slab/2,z-sz*slab/2),y1:height(x+sx*slab/2,z+sz*slab/2)};
            g.pave?.(...sidewalkDeck(sidewalkPoint(panel)));
            place(panel,0,0);
          }
        }
        const freq=r.roadClass==='freeway'?66:39;
        for(let d=19+(seed%23)+(side===1?13:0);d<length-13;d+=freq){
          const off=r.w/2+(r.roadClass==='freeway'?7+(seed%4):3.85);
          const x=r.x1+dx*d+rx*off*side,z=r.z1+dz*d+rz*off*side;
          if(!fits(x,z,1.12)||world.terrain(x,z)!=='city')continue;
          place({kind:'tree',x,z,h:6.4+(seed+Math.floor(d))%4,seed:seed+d*.01,
            palm:z>0||seed%3===1},.25,6.6);
        }
      }
    }
    if(Number.isFinite(spacing)){
      const count=Math.max(length>37?1:0,Math.round(length/spacing));let hasShelter=false;
      for(let i=0;i<count;i++){
        const s=length*(i+.47)/count;
        if(s<13||length-s<13)continue;
        const xx=r.x1+dx*s,zz=r.z1+dz*s,side=(i+seed)%2?1:-1;
        const off=r.w/2+(bridge?.8:1.23),x=xx+rx*off*side,z=zz+rz*off*side;
        if(fits(x,z,.23,bridge))place({kind:'lamp',x,z,dx:dx*side,dz:dz*side,h:major?8.8:7.2,arm:-(major?3.3:2.6)},.14,8.9,height(xx,zz));
        if(!town||bridge||hasShelter||i%3!==0||seed%4!==0)continue;
        const bx=x+rx*side*2.1+dx*6.2,bz=z+rz*side*2.1+dz*6.2;
        if(fits(bx,bz,2.8)){
          const item={kind:'shelter',x:bx,z:bz,dx:dx*side,dz:dz*side};
          place(item,0,0);
          const roof={x:bx,z:bz,w:1.45,d:4.7,h:2.60,a:Math.atan2(item.dx,-item.dz),baseY:item.y};
          world.solids.push(roof);occupy(roof,2.6);hasShelter=true;
          const binX=bx-.12*item.dz-3.10*item.dx,binZ=bz+.12*item.dx-3.10*item.dz;
          if(fits(binX,binZ,.31))place({kind:'bin',x:binX,z:binZ},.30,.98);
        }
      }
    }else if(forest&&length>85&&seed%3===0){
      const side=seed%2?1:-1,off=r.w/2+1.45;
      const x=mx+rx*off*side,z=mz+rz*off*side;
      if(fits(x,z,.20))place({kind:'bend',x,z,dx:dx*side,dz:dz*side},.07,2);
    }
  }
  const destinations=installDestinationLife(world,{roadDistance,fits,
    roadsNear(x,z){
      const result=new Set();
      range(x-160,z-160,x+160,z+160,k=>{for(const r of roadIndex.get(k)||[])result.add(r)});
      return [...result];
    },
    place(s){
      place(s,0,0);
      if(s.setting==='hike'){
        const marker={x:s.x+.55*s.dx,z:s.z+.55*s.dz,r:.16,h:1.59,baseY:s.y};
        world.solids.push(marker);occupy(marker,marker.r);return;
      }
      const working=s.setting==='market'||s.setting==='cargo';
      const solid={x:s.x,z:s.z,w:working?2.65:1.98,d:working?1:.50,h:working?1.05:.94,a:Math.atan2(s.dz,s.dx),baseY:s.y};
      world.solids.push(solid);occupy(solid,Math.hypot(solid.w,solid.d)/2);
      // Keep the adjoining panel or litter bin solid as well.
      if(!working){
        const u=s.setting==='view'?1.47:1.65,r=s.setting==='view'?.46:.30;
        const item={x:s.x+s.dx*u,z:s.z+s.dz*u,r,h:s.setting==='view'?1.4:.76,baseY:s.y};
        world.solids.push(item);occupy(item,r);
      }
    }
  });
  const original=world.drawSceneryTile;
  world.sceneryTileSize=world.sceneryTileSize||cell;
  world.drawSceneryTile=(builder,i,j,lod)=>{
    original?.(builder,i,j,lod);
    for(const o of byTile.get(i+','+j)||[]){
      if(!o.loose)drawItem[o.kind](geometry(builder),o,lod);
    }
  };
  let prevKey='',lightRevision=-1,near=[];
  function lightsNear(x,z){
    const k=Math.floor(x/8)+','+Math.floor(z/8);if(k===prevKey&&lightRevision===roadProps.revision)return near;
    prevKey=k;lightRevision=roadProps.revision;near=[];
    range(x-80,z-80,x+80,z+80,t=>{for(const light of lightIndex.get(t)||[]){
      if(!lightMount.get(light)?.loose&&(light.x-x)**2+(light.z-z)**2<6400)near.push(light);
    }});
    near.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));near.length=Math.min(near.length,4);return near;
  }
  world.trafficSignals=signals;world.roadside={counts,lights,lightsNear,destinations};return world;
}
