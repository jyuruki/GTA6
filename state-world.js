// The chart’s scale bar is 2 inches per mile at 300 dpi. Geometry is measured in metres.
import {landContours, cityContours, sandContours, roadChains} from './state-geography.js';

const metresPerPixel=1609.344/600;
const scaleX=5775/621*metresPerPixel,scaleZ=7900/850*metresPerPixel;
const wx=u=>(u-310)*scaleX,wz=v=>(v-425)*scaleZ;
const bounds={minX:wx(21),maxX:wx(600),minZ:wz(21),maxZ:wz(829)};
const mapWidth=1158,mapHeight=1616,pixelStep=.5;
const mapColor=['water','grass','city','sand'];
const towns=[
  ['beach','Ocean Beach',534.9,441],['vice','Vice Beach',522,407],['downtown','Downtown Vice City',426,451],
  ['cuba','Little Cuba',405,451],['bayside','Bayside',436,397],['port','Port Vice City',479,477],
  ['airport','Vice City International Airport',345,458],['waxman','Waxman Island',485,451],
  ['penmarch','Penmarch Isle',480,376],['washington','Washington Beach',530,378],
  ['tisha','Tisha-Wocka Flea Market',342,419],['rockridge','Rockridge',393,423],
  ['gellhorn','Port Gellhorn',190,306],['draper','Draper Island',153,250],['wildhog','Wild Hog Airfield',157,324],
  ['capri','Capri',167,451],['sugar','Ambrosia',347,304],['bellville','Bellville',395,340],
  ['waning','Waning Sands',453,280],['millport','Millport',420,199],['grayson','Grayson',239,183],
  ['park','Mount Kalaga National Park',307,205],['bonanza','Bonanza',315,121],['raceway','Ambrosia Raceway Park',346,262],
  ['marsh','Grassrivers',283,560],['watson','Watson Bay',269,599],['hamlet','Hamlet',347,581],
  ['bigpine','Big Pine',249,520],['marina','Key Lento',354,708],['keys','Southwind',193,726],
  ['milezero','Mile Zero Air Station',164,740],['abisso','Abismo Key',279,748],['portline','Tequesta',411,493]
];

function ribbons(contours,visit) {
  // Intersect all rings together. Even-odd fill preserves inland lakes and lagoon holes.
  const starts=new Map(),ends=new Map(),levels=new Set();
  for(const ring of contours){
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      let ay=ring[j+1],by=ring[i+1],ax=ring[j],bx=ring[i];
      if(ay===by)continue;
      if(ay>by){[ay,by]=[by,ay];[ax,bx]=[bx,ax];}
      const edge={ax,ay,rate:(bx-ax)/(by-ay)};
      if(!starts.has(ay))starts.set(ay,[]);if(!ends.has(by))ends.set(by,[]);
      starts.get(ay).push(edge);ends.get(by).push(edge);levels.add(ay);levels.add(by);
    }
  }
  const active=new Set(),zs=[...levels].sort((a,b)=>a-b);
  for(let i=0;i+1<zs.length;i++){
    const a=zs[i],b=zs[i+1];
    for(const edge of ends.get(a)||[])active.delete(edge);
    for(const edge of starts.get(a)||[])active.add(edge);
    const strips=[...active].map(e=>{const x=e.ax+(a-e.ay)*e.rate;return [x,x+(b-a)*e.rate];})
      .sort((p,q)=>p[0]+p[1]-q[0]-q[1]);
    for(let j=0;j+1<strips.length;j+=2)visit(a/4,b/4,strips[j][0]/4,strips[j][1]/4,strips[j+1][0]/4,strips[j+1][1]/4);
  }
}

function project(p,r) {
  const dx=r.x2-r.x1,dz=r.z2-r.z1;
  const t=Math.max(0,Math.min(1,((p.x-r.x1)*dx+(p.z-r.z1)*dz)/(dx*dx+dz*dz)));
  const x=r.x1+t*dx,z=r.z1+t*dz;
  return {x,z,dist:(x-p.x)**2+(z-p.z)**2};
}

export function buildStateWorld(g) {
  const blocks=[],solids=[],roads=[],roadCells=new Map(),buildingCells=new Map();
  const groundRaster=new Uint8Array(mapWidth*mapHeight);
  const cell=100,bin=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  function quad(a,b,c,d,color) {if(g.quad)g.quad(a,b,c,d,color);else{g.tri(a,b,c,color);g.tri(a,c,d,color);}}
  function sheet(x,y,z,w,d,color){
    quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],color);
  }
  if(g.water)g.water(0,-.62,0,26000,32000,'#439da1');else sheet(0,-.62,0,26000,32000,'#439da1');
  for(const [contours,id,height,color] of [[landContours,1,-.045,'#718865'],[cityContours,2,-.034,'#9ba784'],[sandContours,3,-.024,'#efcda1']]){
    ribbons(contours,(a,b,l0,l1,r0,r1)=>{
      quad([wx(l0),height,wz(a)],[wx(l1),height,wz(b)],[wx(r1),height,wz(b)],[wx(r0),height,wz(a)],color);
      for(let row=Math.max(0,Math.ceil((a-21)/pixelStep-.5));row<Math.min(mapHeight,Math.ceil((b-21)/pixelStep-.5));row++){
        const f=(21+(row+.5)*pixelStep-a)/(b-a);
        const x0=Math.max(0,Math.ceil(((l0+(l1-l0)*f)-21)/pixelStep-.5));
        const x1=Math.min(mapWidth,Math.ceil(((r0+(r1-r0)*f)-21)/pixelStep-.5));
        if(x1>x0)groundRaster.fill(id,row*mapWidth+x0,row*mapWidth+x1);
      }
    });
  }
  function terrain(x,z){
    const u=Math.floor((x-bounds.minX)/(scaleX*pixelStep)),v=Math.floor((z-bounds.minZ)/(scaleZ*pixelStep));
    return u>=0&&u<mapWidth&&v>=0&&v<mapHeight?mapColor[groundRaster[u+v*mapWidth]]:'water';
  }
  function occupy(grid,v,minX,minZ,maxX,maxZ){
    for(let x=Math.floor(minX/cell);x<=Math.floor(maxX/cell);x++){
      for(let z=Math.floor(minZ/cell);z<=Math.floor(maxZ/cell);z++){
        const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(v);
      }
    }
  }
  const nearbyRoad=(x,z,margin=0)=>(roadCells.get(bin(x,z))||[]).find(r=>project({x,z},r).dist<=(r.w/2+margin)**2);
  const ground=(x,z)=>terrain(x,z)!=='water'||nearbyRoad(x,z)?'land':'water';
  function surface(x,z){
    if(nearbyRoad(x,z))return 'paved';
    const t=terrain(x,z);return t==='city'?'grass':t;
  }
  function paintRoad(r,offset,width,y,color,extension=0){
    const {x1,z1,x2,z2}=r;
    const length=Math.hypot(x2-x1,z2-z1),dx=(x2-x1)/length,dz=(z2-z1)/length;
    const point=(x,z,side,end)=>[x-dz*(offset+side*width/2)+end*dx*extension,y,z+dx*(offset+side*width/2)+end*dz*extension];
    quad(point(x1,z1,1,-1),point(x2,z2,1,1),point(x2,z2,-1,1),point(x1,z1,-1,-1),color);
  }
  const joints=new Map();
  for(const [rank,...coords] of roadChains){
    for(let i=2;i<coords.length;i+=2){
      const x1=wx(coords[i-2]/80),z1=wz(coords[i-1]/80),x2=wx(coords[i]/80),z2=wz(coords[i+1]/80);
      const w=[8.1,9.2,11.5,18][rank+1],type=['urban','regional','route','highway'][rank+1];
      const road={x1,z1,x2,z2,w,type};
      roads.push(road);
      const pad=w/2+49;
      occupy(roadCells,road,Math.min(x1,x2)-pad,Math.min(z1,z2)-pad,Math.max(x1,x2)+pad,Math.max(z1,z2)+pad);
      for(const j of [i-2,i]){
        const key=coords[j]+','+coords[j+1];
        const joint=joints.get(key)||{x:wx(coords[j]/80),z:wz(coords[j+1]/80),w:0,count:0};
        joint.w=Math.max(joint.w,w);joint.count++;joints.set(key,joint);
      }
      paintRoad(road,0,w+1.8,.005,'#a89e84');paintRoad(road,0,w,.035,'#545767');
      if(rank>=0){
        paintRoad(road,0,.17,.052,'#efc778');
        for(const side of [-1,1])paintRoad(road,side*(w/2-.39),.13,.051,'#cecac0');
      }
    }
  }
  // A short evenly sided junction patch connects lane surfaces at road bends.
  for(const j of joints.values()){
    if(j.count<2)continue;
    const rad=j.w/2+.05;
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
      g.tri([j.x,.056,j.z],[j.x+Math.cos(b)*rad,.056,j.z+Math.sin(b)*rad],[j.x+Math.cos(a)*rad,.056,j.z+Math.sin(a)*rad],'#565967');
    }
  }
  const places=towns.map(([id,name,u,v])=>{
    const target={x:wx(u),z:wz(v)};
    let best=null,edge;
    for(const r of roads){const q=project(target,r);if(!best||q.dist<best.dist){best=q;edge=r;}}
    const row=Math.max(0,Math.min(12,Math.floor((v-69.4)/64.46)+1));
    return {id,name,x:best.x,z:best.z,a:Math.atan2(edge.x2-edge.x1,edge.z1-edge.z2),grid:String.fromCharCode(65+row)+(1+Math.floor((u-21)/64.46))};
  });
  const origin=places.find(p=>p.id==='beach');
  const spawn={x:origin.x+Math.cos(origin.a)*2,z:origin.z+Math.sin(origin.a)*2,a:origin.a};
  // Original scenery around charted roads. Only place a structure if its entire footprint fits off the carriageway.
  let seed=312468;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=choices=>choices[Math.floor(random()*choices.length)];
  function clearSite(x,z,radius){
    if(terrain(x,z)==='water'||nearbyRoad(x,z,radius+1.5))return false;
    const corners=[[1,0],[-1,0],[0,1],[0,-1]];
    if(corners.some(([dx,dz])=>terrain(x+dx*radius,z+dz*radius)==='water'))return false;
    return !(buildingCells.get(bin(x,z))||[]).some(b=>(x-b.x)**2+(z-b.z)**2<(b.r+radius+3)**2);
  }
  function markSite(x,z,r){
    const pad=r+39;occupy(buildingCells,{x,z,r},x-pad,z-pad,x+pad,z+pad);
  }
  const hues=['#e8c4b2','#7c9da0','#aeb8b4','#d9c0a6','#d5a9ad','#a7beb4'];
  function building(x,z,w,d,h){
    const radius=Math.hypot(w,d)/2;
    if(!clearSite(x,z,radius))return;
    markSite(x,z,radius);blocks.push({x,z,w,d,h});
    const shell=pick(hues),glass=pick(['#507883','#416d81','#67678a']);
    g.box(x,h/2,z,w,h,d,shell);
    g.box(x,h+.22,z,w+.6,.45,d+.6,'#c5c6b4');
    if(h>13){
      g.box(x,h*.56,z+d/2+.06,w*.78,h*.68,.14,glass,0,2);
      g.box(x+w/2+.06,h*.55,z,.14,h*.72,d*.73,glass,0,2);
      for(let floor=6;floor<h-2;floor+=9)g.box(x,floor,z+d*.503,w*.9,.45,.38,'#bac6bd');
    }else{
      g.box(x,1.7,z+d/2+.06,w*.70,1.7,.13,glass,0,2);
      g.box(x,2.9,z+d/2+.67,w*.85,.23,1.45,'#83999a');
    }
  }
  function tree(x,z,palm){
    if(!clearSite(x,z,2.6))return;
    markSite(x,z,2.6);
    const h=4+random()*5.4;solids.push({x,z,r:.26,h});
    g.cyl(x,h*.42,z,.28,.17,h*.84,'#856f5a',5);
    if(!palm){
      g.cyl(x,h*.77,z,h*.31,h*.13,h*.55,'#59805b',5);
      g.cyl(x,h,z,h*.2,.04,h*.34,'#75925c',5);return;
    }
    for(let i=0;i<7;i++){
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a);
      const point=(t,side,up)=>[x+dx*t*h-dz*side,up*h,z+dz*t*h+dx*side];
      const tip=point(.53,0,.67),mid=point(.26,0,1.03),top=point(0,0,.84);
      const left=point(.30,.52,.96),right=point(.30,-.52,.96);
      g.tri(top,left,mid,'#609257');g.tri(top,mid,right,'#417454');g.tri(mid,left,tip,'#619354');g.tri(mid,tip,right,'#467953');
    }
  }
  for(const r of roads){
    const dx=r.x2-r.x1,dz=r.z2-r.z1,len=Math.hypot(dx,dz);if(len<12)continue;
    const ux=dx/len,uz=dz/len;
    for(let t=9+random()*61;t<len;t+=65+random()*92){
      const cx=r.x1+ux*t,cz=r.z1+uz*t;
      for(const side of [-1,1]){
        const off=r.w/2+10+random()*21,x=cx-uz*off*side,z=cz+ux*off*side;
        const town=terrain(x,z)==='city',beach=x>wx(492)&&z>wz(345)&&z<wz(475);
        const center=x>wx(396)&&x<wx(449)&&z>wz(397)&&z<wz(468);
        if((town&&random()<.7)||random()<.047){
          const w=8+random()*13,d=8+random()*14,h=center?13+random()*65:town?4+random()*(beach?25:12):3+random()*3;
          building(x,z,w,d,h);
        }else if(random()<(town?.30:.22))tree(x,z,beach||z>wz(430));
      }
    }
  }
  return {kind:'state',bounds,roads,blocks,solids,places,spawn,terrain,surface,ground};
}
