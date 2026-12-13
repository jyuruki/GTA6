import {stridePhase} from './locomotion.js';
// Street-facing infill for developed districts. Ground-floor shops have physical
// doorways; nearby scenery tiles supply their rooms, facades and furniture.
import {walkwayIndex} from './walk-surfaces.js';
import {storefront} from './shop-displays.js';
import {frontageInterior,frontageObstacles,drawFrontageRoom} from './frontage-interior.js';

const districts=[
  ['downtown',1020,'office'],['bayside',740,'office'],['cuba',710,'market'],['vicemedical',440,'market'],
  ['redlandexchange',395,'market'],['cypresssquare',445,'market'],['bayfrontrow',430,'office'],
  ['rockridge',430,'market'],['sundownzoo',370,'market'],['viceprecinct',410,'market'],['tisha',480,'market'],
  ['beach',690,'deco'],['vice',660,'deco'],['washington',630,'deco'],['bluecurrent',450,'deco'],
  ['port',630,'port'],['portline',390,'port'],['waxman',390,'deco'],['gellhorn',750,'port'],
  ['gellhornquay',490,'port'],['gellhornmedical',410,'market'],['gellhornmarket',350,'market'],
  ['sugar',410,'market'],['capri',460,'deco'],['bellville',400,'market'],['waning',350,'market']
];
const campaignDistricts=[['gellhorn',84,'port'],['motel',50,'market'],['downtown',115,'office'],['cuba',84,'market'],['bayside',76,'office']];
const trades={
  market:['PANADERIA','MERCADO','BOTANICA','CAFETERIA','DULCERIA','FLORISTA'],
  office:['RECORDS','GALLERY','COFFEE','TAILOR','BOOKS','OPTICAL'],
  deco:['SURF','GELATO','JUICE','FLORAL','SANDWICH','VINYL'],
  port:['MARINE','CANVAS','LUNCH','WELDING','HARDWARE','UPHOLSTERY']
};
const facades={
  market:['#dcad86','#ddd7a7','#b3c5ae','#d2a5a1','#c8baac','#e1b489'],
  office:['#beccc6','#b6b9c1','#dbcab3','#c2cbc9','#d8c4b3','#c8beb3'],
  deco:['#c0cfb6','#f1c9b7','#a6c9ca','#cfb9ce','#e5cc9b','#e3c2b2'],
  port:['#b68c75','#9ca9a4','#b7aa92','#9ca4a9','#c0b4a6','#b8b59e']
};
const awnings=['#397976','#ad5747','#54748a','#937154','#6c8756','#b57644'];
const tile=(x,z,size)=>Math.floor(x/size)+','+Math.floor(z/size);
function hash(a,b,c){
  let n=Math.imul(a+381,0x9e3779b1)^Math.imul(b+149,0x85ebca6b)^Math.imul(c+31,0xc2b2ae35);
  n=Math.imul(n^(n>>>16),0x27d4eb2d);
  return ((n^(n>>>15))>>>0)/4294967296;
}
// Each source road, bay, building or street fixture is inserted once into its occupied cells.
function obstacleIndex(){
  const cells=new Map(),size=64;
  function add(o){
    const c=Math.cos(o.a||0),s=Math.sin(o.a||0),w=(o.w||0)/2,d=(o.d||0)/2;
    const hw=o.r||Math.abs(w*c)+Math.abs(d*s),hd=o.r||Math.abs(w*s)+Math.abs(d*c);
    const item={x:o.x,z:o.z,w,d,c,s,r:o.r};
    for(let i=Math.floor((o.x-hw)/size);i<=Math.floor((o.x+hw)/size);i++){
      for(let j=Math.floor((o.z-hd)/size);j<=Math.floor((o.z+hd)/size);j++){
        const k=i+','+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);
      }
    }
  }
  function blocked(o,margin){
    const {c,s,x,z}=o,w=o.w/2+margin,d=o.d/2+margin;
    const hw=w*Math.abs(c)+d*Math.abs(s),hd=w*Math.abs(s)+d*Math.abs(c);
    for(let i=Math.floor((x-hw)/size);i<=Math.floor((x+hw)/size);i++){
      for(let j=Math.floor((z-hd)/size);j<=Math.floor((z+hd)/size);j++){
        for(const b of cells.get(i+','+j)||[]){
          const dx=b.x-x,dz=b.z-z,u=Math.abs(dx*c+dz*s),v=Math.abs(dz*c-dx*s);
          if(b.r){if(Math.hypot(Math.max(0,u-w),Math.max(0,v-d))<b.r)return true;continue}
          const a=Math.abs(c*b.c+s*b.s),h=Math.abs(s*b.c-c*b.s);
          if(u<w+b.w*a+b.d*h&&v<d+b.w*h+b.d*a&&
            Math.abs(dx*b.c+dz*b.s)<b.w+w*a+d*h&&Math.abs(dz*b.c-dx*b.s)<b.d+w*h+d*a)return true;
        }
      }
    }
    return false;
  }
  return {add,blocked};
}
function local(b,u,v){return {x:b.x+b.c*u-b.s*v,z:b.z+b.s*u+b.c*v}}
function shopApproach(b,ground,sloped){
  const front=b.d*.5,x=b.w*.5+.087;
  const end=front+(b.back?2.75:2.965);
  const at=(u,v)=>{
    const p=local(b,u,v);
    return [p.x,b.baseY+.105,p.z];
  };
  if(!sloped||b.back)return [[at(-x,front),at(-x,end),at(x,end),at(x,front)]];
  // On a hillside the slab clears the highest point inside the shop
  // and under the two planters. The outer band meets the road shoulder.
  const landing=front+1.22;
  const elevation=(u,v)=>{
    const {x,z}=local(b,u,v);
    return ground(x,z);
  };
  const n=Math.floor(2*x/1.52),step=2*x/n;
  let high=b.baseY;
  for(let i=0;i<=n;i++){
    const u=i*step-x;
    for(let j=0;j<=10;j++)high=Math.max(high,elevation(u,-front+(landing+front)*j/10));
  }
  b.baseY=Math.max(b.baseY,high-.034);
  const ramp=[[at(-x,front),at(-x,landing),at(x,landing),at(x,front)]];
  const curb=u=>{
    const p=at(u,end);
    p[1]=ground(p[0],p[2])+.105;
    return p;
  };
  const edge=Array.from({length:n+1},(_,i)=>curb(i*step-x));
  const rise=Math.max(...edge.map(p=>Math.abs(p[1]-b.baseY-.105)));
  // Keep a continuous ramp on ordinary sites. On the steep corners use
  // physical treads, each at least 24 cm deep, with equal riser heights.
  const run=end-landing;
  const rows=rise>run/12?Math.min(7,1+Math.ceil(rise/.16)):1;
  b.steps=rows;
  for(let j=0;j<rows;j++){
    const line=(v,f)=>edge.map((p,i)=>{
      const q=at(i*step-x,v);
      // Raise the first tread on an uphill flight so the shoulder
      // cannot emerge through its outer edge.
      q[1]+=(p[1]-q[1])*(rows>1&&p[1]>q[1]?(j+1)/rows:f);
      return q;
    });
    const a=line(landing+(end-landing)*j/rows,rows===1?0:j/(rows-1));
    const z=line(landing+(end-landing)*(j+1)/rows,rows===1?1:j/(rows-1));
    for(let i=0;i<n;i++)ramp.push([a[i],z[i],z[i+1],a[i+1]]);
  }
  return ramp;
}
function drawApproach(g,{approach:panels,steps=1}){
  const skirt=([x,y,z])=>[x,y-(panels.length===1?.215:1.28),z];
  const columns=(panels.length-1)/steps;
  for(let i=0;i<panels.length;i++){
    const [a,b,c,d]=panels[i];
    g.quad(a,b,c,d,'#c5beb0',32);
    if(!i||(i-1)%columns===0)g.quad(a,skirt(a),skirt(b),b,'#978f84');
    if(i>=panels.length-columns||!columns)g.quad(b,skirt(b),skirt(c),c,'#b2a99b');
    if(!i||i%columns===0)g.quad(c,skirt(c),skirt(d),d,'#978f84');
    if(i>0&&i<=columns&&steps>1&&(a[1]>panels[0][0][1]||d[1]>panels[0][0][1])){
      g.quad([a[0],panels[0][0][1],a[2]],a,d,[d[0],panels[0][0][1],d[2]],'#9f978a');
    }
    if(i>columns){
      const prev=panels[i-columns];
      g.quad(prev[1],a,d,prev[2],'#9f978a');
    }
  }
}
function drawFrontage(g,b){
  const {w,d,h,style,variant,baseY}=b;
  const paint=facades[style][variant%6],band=awnings[variant%6];
  if(g.architecture)storefront(g,b,trades[style][variant%6],paint,band);
  else if(b.interior)drawFrontageRoom(g,b,b.interior,paint,'#dfd7c3');
  else g.box(b.x,baseY+h*.5,b.z,w,h,d,paint,b.a);
  if(b.approach)drawApproach(g,b);
}
function frontResident(b,time){
  const {variant,w,d,style}=b,period=30+variant,phase=((time+b.phase)%period)/period;
  const forward=phase<.33,back=phase>.52&&phase<.85,walking=forward||back;
  const f=forward?phase/.33:back?1-(phase-.52)/.33:phase<=.52?1:0;
  const pace=w*.59/(period*.33),travel=w*.59*(forward?f:1-f);
  const place=local(b,(f-.5)*w*.59,d*.5+2.49),business=trades[style][variant%6].toLowerCase();
  const pose=walking?(variant%4===1?'carry':'idle'):['phone','carry','readPass','watch'][variant%4];
  return {...place,id:'frontage/'+b.id,color:['#8c7169','#587e84','#ab8354','#708567','#956b7c','#647d97'][variant%6],
    a:walking?b.a+(forward?Math.PI/2:-Math.PI/2):b.a,pose,walk:walking?stridePhase(.03,travel,pace):0,speed:walking?pace:0,
    activity:walking?'Walking along the shopfront':'Outside the '+business};
}
export function installCityFrontages(world,protectedSite=()=>false,onPlace=()=>{}){
  const state=world.kind==='state',sources=state?districts:campaignDistricts;
  const centers=sources.flatMap(([id,radius,style])=>{
    const p=world.places.find(p=>p.id===id);return p?[{...p,radius,style}]:[];
  });
  const index=obstacleIndex(),tiles=new Map(),rooms=[],floorTiles=new Map(),height=world.landHeightAt||world.heightAt||(()=>0);
  const size=world.sceneryTileSize||192,aprons=walkwayIndex();
  for(const item of [...world.blocks,...world.solids])index.add(item);
  for(const bay of world.parkingBays||[])index.add({...bay,w:3.8,d:8.8});
  for(const r of world.roads){
    const dx=r.x2-r.x1,dz=r.z2-r.z1;
    index.add({x:(r.x2+r.x1)/2,z:(r.z2+r.z1)/2,a:Math.atan2(dz,dx),w:Math.hypot(dx,dz)+1.8,d:r.w+4.4});
  }
  function place(b){
    const radius=Math.hypot(b.w,b.d)*.5+2.7;
    if(world.venueReserved?.(b.x,b.z,radius)||world.oceanHotel?.reserved(b.x,b.z,radius)||
       world.keyLento?.isReserved?.(b.x,b.z,radius)||protectedSite(b.x,b.z,radius))return false;
    // The shop's setback has space for the walking route and display furniture.
    const apron=local(b,0,1.42),foot={...b,...apron,d:b.d+2.84};
    if(index.blocked(foot,.38))return false;
    const footprints=[[0,0],[-1,-1],[1,-1],[-1,1],[1,1]];
    b.baseY=height(b.x,b.z);
    let sloped=!!b.baseY;
    for(const [i,j] of footprints){
      const p=local(foot,i*foot.w*.51,j*foot.d*.51),cover=world.terrain(p.x,p.z);
      const y=height(p.x,p.z);
      if(cover==='water'||cover==='sand'||Math.abs(y-b.baseY)>.52)return false;
      sloped||=!!y;
    }
    index.add(foot);
    if(!b.back||b.style==='port'){
      b.approach=shopApproach(b,world.heightAt||height,sloped);
      for(const panel of b.approach)aprons.add(...panel,b.steps>1);
    }
    const key=tile(b.x,b.z,size);if(!tiles.has(key))tiles.set(key,[]);tiles.get(key).push(b);
    if(!b.back){
      b.interior=frontageInterior(b);
      const obstacles=frontageObstacles(b,b.interior);
      world.blocks.push(...obstacles.filter(part=>part.frontage));
      world.solids.push(...obstacles.filter(part=>part.frontageFurniture));
      rooms.push(b);
      const hw=(Math.abs(b.w*b.c)+Math.abs(b.d*b.s))/2;
      const hd=(Math.abs(b.w*b.s)+Math.abs(b.d*b.c))/2;
      for(let i=Math.floor((b.x-hw)/size);i<=Math.floor((b.x+hw)/size);i++){
        for(let j=Math.floor((b.z-hd)/size);j<=Math.floor((b.z+hd)/size);j++){
          const key=i+','+j;if(!floorTiles.has(key))floorTiles.set(key,[]);floorTiles.get(key).push(b);
        }
      }
    }else world.blocks.push({x:b.x,z:b.z,w:b.w,d:b.d,h:b.h+.26,a:b.a,baseY:b.baseY,frontage:true});
    if(!b.back&&b.variant%5===0){
      const p=local(b,(b.variant%2?-1:1)*b.w*.33,b.d*.5+.83);
      world.solids.push({...p,a:b.a,w:1.15,d:.72,h:1.16,baseY:b.baseY});
    }
    onPlace(b.x,b.z,radius);
    return true;
  }
  for(const [ri,r] of world.roads.entries()){
    if(r.deck||r.oneWay||r.roadClass==='ramp'||r.type==='causeway')continue;
    const length=Math.hypot(r.x2-r.x1,r.z2-r.z1);if(length<13)continue;
    const ux=(r.x2-r.x1)/length,uz=(r.z2-r.z1)/length;
    const alongCenters=centers.filter(p=>{
      const t=Math.min(length,Math.max(0,(p.x-r.x1)*ux+(p.z-r.z1)*uz));
      return Math.hypot(p.x-r.x1-t*ux,p.z-r.z1-t*uz)<p.radius;
    });
    if(!alongCenters.length)continue;
    const lots=Math.max(1,Math.floor(length/(state?17:13))),spacing=length/lots;
    for(let j=0;j<lots;j++){
      const t=spacing*(j+.5),cx=r.x1+ux*t,cz=r.z1+uz*t;
      let center=null,fraction=1;
      for(const p of alongCenters){const f=Math.hypot(p.x-cx,p.z-cz)/p.radius;if(f<fraction){fraction=f;center=p}}
      if(!center)continue;
      const style=center.style,express=r.roadClass==='freeway';
      // A freeway has no shop doors on its shoulder. At the seaport the adjacent
      // land carries industrial yards, with loading courts off the carriageway.
      if(express&&(center.id!=='port'||fraction>.83))continue;
      const layers=state&&fraction<.80?(fraction<.62&&['deco','office','port'].includes(style)?3:2):1;
      for(const side of [-1,1]){
        const n=side+3,variant=Math.floor(hash(ri,j,n)*24),a=Math.atan2(-uz*side,-ux*side);
        for(let row=express?1:0;row<layers;row++){
          const back=row>0;
          if(back&&(j%2!==row%2||hash(ri,j,n+15+row)>(style==='office'||express?.90:.76)))continue;
          const w=back?15+hash(ri,j,n+1)*13:Math.min(spacing-.9,9.8+hash(ri,j,n+2)*8.5);
          const d=back?15+hash(ri,j,n+6)*9:8.1+hash(ri,j,n+5)*5.1;
          const off=r.w/2+([5.7,22.5,56.0][row])+(express?8:0)+d/2+hash(ri,j,n+7)*(back?7:1.25);
          const tower=style==='office'?hash(ri,j,n+19)<(back?.91:.31):style==='deco'&&back&&hash(ri,j,n+19)<.41;
          const floors=tower?5+Math.floor(hash(ri,j,n+21)*10):style==='port'?Math.floor(hash(ri,j,n+9)*3):1+Math.floor(hash(ri,j,n+8)*(back?5:3));
          const b={x:cx-side*uz*off,z:cz+side*ux*off,a,c:Math.cos(a),s:Math.sin(a),w,d,h:5.18+floors*3.26,
            style,tower,variant,back,id:ri+'-'+j+'-'+side+'-'+row,phase:hash(ri,j,n+10)*119,
            resident:!back&&hash(ri,j,n+28)<.32};
          place(b);
        }
      }
    }
  }
  const previousDraw=world.drawSceneryTile;
  world.drawSceneryTile=(g,i,j,lod)=>{
    previousDraw?.(g,i,j,lod);
    const mesh=g.quad?g:{...g,quad(a,b,c,d,col,mat){g.tri(a,b,c,col,mat);g.tri(a,c,d,col,mat)}};
    for(const b of tiles.get(i+','+j)||[])drawFrontage(mesh,b);
  };
  const previousCast=world.venuePeopleAt;
  world.venuePeopleAt=(time,player)=>{
    const actors=previousCast?.(time,player)||[];if(!player)return actors;
    const radius=90;
    for(let i=Math.floor((player.x-radius)/size);i<=Math.floor((player.x+radius)/size);i++){
      for(let j=Math.floor((player.z-radius)/size);j<=Math.floor((player.z+radius)/size);j++){
        for(const b of tiles.get(i+','+j)||[])if(b.resident&&(b.x-player.x)**2+(b.z-player.z)**2<radius*radius)actors.push(frontResident(b,time));
      }
    }
    return actors;
  };
  const previousHeight=world.heightAt||(()=>0),previousSurface=world.surface;
  function roomAt(x,z){
    return (floorTiles.get(tile(x,z,size))||[]).find(b=>{
      const dx=x-b.x,dz=z-b.z;
      return Math.abs(dx*b.c+dz*b.s)<b.w/2&&Math.abs(dz*b.c-dx*b.s)<b.d/2;
    });
  }
  // The furniture and the plinth share the same transforms, including
  // walk-in bays on slopes. Keep the contact layer close to the viewer.
  world.shopContacts=(eye,visit)=>{
    const [x,y,z]=eye,r=32;
    for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
      for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++)
        for(const b of tiles.get(i+','+j)||[]){
          if(!b.interior||Math.abs(b.baseY-y)>6||Math.abs(b.x-x)>r||Math.abs(b.z-z)>r)continue;
          for(const f of b.interior.furniture){
            const p=local(b,f.u,f.v),distance=Math.hypot(p.x-x,p.z-z);
            if(distance>=22)continue;
            const strength=Math.min(1,(22-distance)*.14)*(f.kind==='table'?.24:.45);
            visit(p.x,p.z,.31+f.w*.56,.31+f.d*.56,b.a,strength,b.baseY+.105,b);
          }
        }
  };
  world.frontageInteriors=rooms;
  world.frontageInteriorAt=roomAt;
  world.heightAt=(x,z)=>{
    const room=roomAt(x,z);
    return room?room.baseY+.105:previousHeight(x,z);
  };
  const walk=world.walkHeightAt;
  world.walkHeightAt=(x,z)=>aprons.height(x,z,walk?walk(x,z):world.heightAt(x,z));
  world.surface=(x,z)=>roomAt(x,z)||aprons.height(x,z,-Infinity)>-Infinity?'paved':
    previousSurface?.(x,z)||world.terrain(x,z);
  return world;
}
