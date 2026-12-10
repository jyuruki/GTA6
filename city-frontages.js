// Street-facing infill for developed districts. Ground-floor shops have physical
// doorways; nearby scenery tiles supply their rooms, facades and furniture.
import {lettering} from './guide-lettering.js';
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
function drawFrontage(g,b,lod){
  const {w,d,h,style,variant,baseY}=b,front=d*.5,half=w*.5,paint=facades[style][variant%6],cloth=awnings[variant%6];
  const stone=style==='port'?'#c8b29c':style==='market'?'#e6d2b3':'#d9d4c5',glass=style==='office'?'#719399':'#657f83';
  const p=(u,y,v)=>[b.x+b.c*u-b.s*v,baseY+y,b.z+b.s*u+b.c*v];
  const box=(u,y,v,ww,hh,dd,color,mat=0)=>g.box(...p(u,y,v),ww,hh,dd,color,b.a,mat);
  const quad=(a,c,e,f,color,mat=0)=>g.quad(a,c,e,f,color,mat);
  const face=(l,y,r,top,z,color,mat=0)=>quad(p(l,y,z),p(r,y,z),p(r,top,z),p(l,top,z),color,mat);
  const floor=(l,v,r,end,y,color)=>quad(p(l,y,v),p(l,y,end),p(r,y,end),p(r,y,v),color);
  if(b.interior)drawFrontageRoom(g,b,b.interior,paint,stone,lod);
  else box(0,(h-.30)/2,0,w,h+.30,d,paint);
  box(0,h+.13,0,w+.30,.26,d+.30,stone);
  if(b.tower)box(-w*.06,h+1.10,0,w*.68,2.2,d*.66,paint);
  if(b.tower&&variant%3===0)box(w*.16,h+2.61,-d*.12,2.2,.82,2.6,'#7e8989');
  if((b.back||style==='office')&&style!=='port'){
    for(const side of [-1,1]){
      const z=side*(front+.05),x=side*(half+.05);
      face(-half+.61,3.75,half-.61,h-.68,z,glass,14);
      quad(p(x,3.75,-front+.81),p(x,3.75,front-.81),p(x,h-.68,front-.81),p(x,h-.68,-front+.81),glass,14);
    }
  }
  if(!b.back&&style!=='office'){
    // Party walls become visible at corners and gaps between buildings. Give the
    // side elevations windows and utility doors, and wrap the cornice around them.
    for(const side of [-1,1]){
      const x=side*(half+.033),sideFace=(l,y,r,top,col,mat=0)=>
        quad(p(x,y,l),p(x,y,r),p(x,top,r),p(x,top,l),col,mat);
      if(lod){sideFace(-front+.52,3.96,front-.52,h-.9,glass,14);continue}
      if(style==='port'){
        sideFace(-front+.65,2.45,front-.65,3.49,'#809898',14);
        sideFace(front-2.9,.10,front-1.41,2.14,'#596e69');
      }else{
        for(let y=5.35;y<h-.8;y+=3.26)for(let j=0;j<2;j++){
          const z=(j-.5)*d*.49;
          sideFace(z-d*.135,y,z+d*.135,y+1.46,glass,14);
        }
        sideFace(-front+.57,.05,-front+1.87,2.32,'#6c7973');
        if(variant%3===0){
          sideFace(-front+.22,2.50,front-.18,2.76,cloth);
          sideFace(-front+.22,2.84,front-.18,2.95,stone);
        }
      }
    }
    if(!lod)face(-half+.55,2.8,half-.55,3.49,-front-.035,'#73868a',14);
  }
  if(lod){
    if(!b.back){
      const door=b.interior?.doorWidth/2||0;
      if(door){
        face(-half+.35,.56,-door-.12,2.78,front+.07,'#63858b',14);
        face(door+.12,.56,half-.35,2.78,front+.07,'#63858b',14);
      }else face(-half+.35,.56,half-.35,2.78,front+.07,'#63858b',14);
    }
    return;
  }
  floor(-half-.24,front-.1,half+.24,front+3.71,.105,'#c5beb0');
  if(!b.back){
    const doorway=b.interior?.doorWidth/2||0;
    // Display windows stop at a real, open doorway. Nothing transparent or opaque
    // spans the walking aperture, including the lower-detail facade.
    if(doorway){
      face(-half+.30,.50,-doorway-.12,2.97,front+.10,glass,14);
      face(doorway+.12,.50,half-.30,2.97,front+.10,glass,14);
      for(const side of [-1,1])box(side*(doorway+.055),1.39,front+.08,.11,2.78,.18,stone);
      box(0,2.81,front+.08,doorway*2+.22,.14,.18,stone);
      // A small OPEN plaque belongs on the jamb, out of the entrance path.
      face(doorway+.17,1.55,doorway+.66,1.86,front+.15,'#71947d',15);
    }else{
      face(-half+.30,.50,half-.30,2.97,front+.10,glass,14);
      const entry=variant%2===0?w*.26:-w*.25;
      face(entry-.68,.12,entry+.68,2.68,front+.16,'#40575d',2);
      face(entry-.52,.54,entry+.52,2.42,front+.18,'#6c9295',14);
      face(entry+.31,.96,entry+.36,1.39,front+.20,'#dbc8a1');
    }
    for(let x=-half+.52;x<half-.18;x+=3.1){
      if(doorway&&x<doorway+.15&&x+.115>-doorway-.15)continue;
      face(x,.49,x+.115,2.98,front+.14,stone);
    }
    const reach=style==='port'?1.15:1.61;
    quad(p(-half+.20,3.58,front+.13),p(-half+.20,3.10,front+reach),p(half-.20,3.10,front+reach),p(half-.20,3.58,front+.13),cloth);
    face(-half+.20,2.86,half-.20,3.10,front+reach,cloth);
    if(style==='deco'||style==='market')for(let x=-half+.55;x<half-1.1;x+=1.78){
      quad(p(x,3.59,front+.13),p(x,3.11,front+reach),p(x+.61,3.11,front+reach),p(x+.61,3.59,front+.13),stone);
    }
    const text=trades[style][variant%6],font=Math.min(.125,(w-2)/(text.length*6.7)),end=(text.length*6-1)*font*.5,top=4.64;
    face(-end-.46,top-7*font-.16,end+.46,top+.16,front+.14,cloth);
    lettering((x,y,r,ty,col)=>face(x,y,r,ty,front+.16,col,15),text,-end,top,font,'#f5e3b7');
    if(variant%5===0){
      const side=variant%2?-1:1,u=side*w*.33;
      box(u,.43,front+.83,1.15,.78,.72,'#aa8d77');
      box(u,.94,front+.83,1.05,.42,.62,'#739263');
    }
  }else if(style==='port'){
    const bays=Math.max(2,Math.floor(w/6.4)),doorWidth=Math.min(2.05,w/bays*.40);
    floor(-half,front,half,front+2.75,.11,'#a69e8b');
    for(let i=0;i<bays;i++){
      const u=w*(i+.5)/bays-half;
      face(u-doorWidth,.48,u+doorWidth,3.93,front+.09,'#646f71');
      for(let j=0;j<4;j++)face(u-doorWidth,.87+j*.73,u+doorWidth,1.00+j*.73,front+.11,'#889393');
      box(u,.31,front+.54,doorWidth*2.15,.59,1.24,'#918979');
    }
    box(0,4.32,front+.64,w*.94,.19,1.84,'#a1a9a1');
  }else face(-1.2,.04,1.2,2.86,front+.08,'#577277',2);
  const bands=Math.min(9,Math.floor((h-4.5)/3.15)),columns=Math.max(2,Math.floor((w-1)/3.4));
  for(let level=0;level<bands;level++){
    const y=5.38+level*(h-5.35)/bands;
    if(style==='office'||b.back){
      face(-half+.30,y-.25,half-.30,y+.03,front+.11,stone);
      if(b.back&&variant%2===0&&level%2===0)box(w*.15,y+.05,front+.23,w*.43,.16,.64,stone);
    }else{
      for(let j=0;j<columns;j++){
        const u=(j+.5)*w/columns-half,ww=Math.min(1.12,w/columns*.35);
        face(u-ww,y,u+ww,y+1.45,front+.045,glass,14);
        if((level+j+variant)%4===1)face(u-ww+.10,y+.08,u-.02,y+1.36,front+.07,'#d5b28b',15);
      }
      if(style==='deco'||level===0)face(-half+.12,y-.27,half-.12,y-.09,front+.12,stone);
    }
  }
  if(style==='deco'&&h>7){
    const u=variant%2?w*.29:-w*.28;
    for(let j=0;j<3;j++)box(u+j*.29,h-.65,front+.17,.15,2.32-j*.38,.35,stone);
  }
}
function frontResident(b,time){
  const {variant,w,d,style}=b,period=30+variant,phase=((time+b.phase)%period)/period;
  const forward=phase<.33,back=phase>.52&&phase<.85,walking=forward||back;
  const f=forward?phase/.33:back?1-(phase-.52)/.33:phase<=.52?1:0;
  const place=local(b,(f-.5)*w*.59,d*.5+2.49),business=trades[style][variant%6].toLowerCase();
  const pose=walking?(variant%4===1?'carry':'idle'):['phone','carry','readPass','watch'][variant%4];
  return {...place,id:'frontage/'+b.id,color:['#8c7169','#587e84','#ab8354','#708567','#956b7c','#647d97'][variant%6],
    a:walking?b.a+(forward?Math.PI/2:-Math.PI/2):b.a,pose,walk:walking?time*4.3:0,speed:walking?w*.59/(period*.33):0,
    activity:walking?'Walking along the shopfront':'Outside the '+business};
}
export function installCityFrontages(world,protectedSite=()=>false,onPlace=()=>{}){
  const state=world.kind==='state',sources=state?districts:campaignDistricts;
  const centers=sources.flatMap(([id,radius,style])=>{
    const p=world.places.find(p=>p.id===id);return p?[{...p,radius,style}]:[];
  });
  const index=obstacleIndex(),tiles=new Map(),rooms=[],floorTiles=new Map(),height=world.landHeightAt||world.heightAt||(()=>0);
  const size=world.sceneryTileSize||192;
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
    for(const [i,j] of footprints){
      const p=local(foot,i*foot.w*.51,j*foot.d*.51),cover=world.terrain(p.x,p.z);
      if(cover==='water'||cover==='sand'||Math.abs(height(p.x,p.z)-b.baseY)>.52)return false;
    }
    index.add(foot);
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
    for(const b of tiles.get(i+','+j)||[])drawFrontage(mesh,b,lod);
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
  world.frontageInteriors=rooms;
  world.frontageInteriorAt=roomAt;
  world.heightAt=(x,z)=>{
    const room=roomAt(x,z);
    return room?room.baseY+.105:previousHeight(x,z);
  };
  world.surface=(x,z)=>roomAt(x,z)?'paved':previousSurface?.(x,z)||world.terrain(x,z);
  return world;
}
