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
    const cover=terrain(x,z);
    if(z>=beachZ0&&z<=beachZ1&&x>spawn.x-100&&x<spawn.x+350){
      const p=beachPoint(z),east=p?(x-p.x)*Math.cos(p.a):Infinity;
      if((east>=-12.5&&east<=13.8)||(east>=30&&east<=35))return 'paved';
      if(east>35&&cover!=='water')return 'sand';
    }
    return cover==='city'?'grass':cover;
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
  // Build Ocean Beach along the surveyed boulevard alignment. The chart places
  // the strand roughly 200 metres beyond the roadway at this point.
  const beachZ0=spawn.z-520,beachZ1=spawn.z+390;
  const boulevard=roads.filter(r=>r.type==='regional'&&Math.min(r.x1,r.x2)>spawn.x-20
    &&Math.max(r.x1,r.x2)<spawn.x+80&&Math.min(r.z1,r.z2)<beachZ1&&Math.max(r.z1,r.z2)>beachZ0);
  function beachPoint(z,east=0){
    const r=boulevard.find(e=>z>=Math.min(e.z1,e.z2)-.001&&z<=Math.max(e.z1,e.z2)+.001);
    if(!r)return null;
    const f=(z-r.z1)/(r.z2-r.z1),slope=(r.x2-r.x1)/(r.z2-r.z1);
    const a=-Math.atan(slope);
    return {x:r.x1+(r.x2-r.x1)*f+east*Math.cos(a),z:z+east*Math.sin(a),a};
  }
  function strip(z0,z1,o1,o2,height,c){
    const a=beachPoint(z0,o1),b=beachPoint(z1,o1),c1=beachPoint(z1,o2),d=beachPoint(z0,o2);
    if(a&&b&&c1&&d)quad([a.x,height,a.z],[b.x,height,b.z],[c1.x,height,c1.z],[d.x,height,d.z],c);
  }
  function shoreWidth(z){
    const p=beachPoint(z);if(!p)return 0;
    let east=52;
    while(east<320){
      const q=beachPoint(z,east+3);
      if(terrain(q.x,q.z)==='water')break;
      east+=3;
    }
    return east;
  }
  const frontageColors=[
    ['#f1c5ad','#77b9af','#416d81'],['#eaa3aa','#f9ddbb','#537980'],
    ['#acd2c6','#f3c08d','#507883'],['#c1bed3','#f6d7ba','#67678a'],['#efc398','#92c8b2','#4d7081']
  ];
  const glyph={
    A:['010','101','111','101','101'],C:['111','100','100','100','111'],L:['100','100','100','100','111'],
    M:['10001','11011','10101','10001','10001'],N:['1001','1101','1011','1001','1001'],
    O:['010','101','101','101','010'],P:['110','101','110','100','100'],R:['110','101','110','101','101'],
    S:['111','100','111','001','111'],U:['101','101','101','101','111'],F:['111','100','110','100','100']
  };
  // Frontage follows the local heading, so window ribbons, awnings, signs and physics rotate together.
  function hotel(z,idx){
    const [shell,trim,glass]=frontageColors[idx%frontageColors.length],w=10.5+idx%3,d=17.3+idx%4*1.6,h=6.8+(idx*7%5)*2.9;
    const p=beachPoint(z,-(12+w/2)),rad=Math.hypot(w,d)/2;
    if(!p||!clearSite(p.x,p.z,rad))return;
    markSite(p.x,p.z,rad);blocks.push({x:p.x,z:p.z,w,d,h:h+1.3,a:p.a});
    const co=Math.cos(p.a),si=Math.sin(p.a);
    const box=(u,y,v,sx,sy,sz,c,mat=0)=>g.box(p.x+u*co-v*si,y,p.z+u*si+v*co,sx,sy,sz,c,p.a,mat);
    box(0,h/2,0,w,h,d,shell);
    box(0,h+.15,0,w+.6,.30,d+.5,trim);
    box(-.55,h+.7,0,w*.74,1.1,d*.76,shell);
    for(let y=2.2;y<h-.45;y+=3.05){
      box(w/2+.06,y,0,.13,1.29,d*.82,glass,2);
      for(const v of [-d*.26,-d*.07,d*.19,d*.34])box(w/2+.15,y,v,.16,1.44,.19,shell);
      box(w/2+.34,y-.80,0,.69,.17,d*.89,trim);
      box(0,y,-d/2-.04,w*.72,1.14,.12,glass,2);
      box(0,y,d/2+.04,w*.72,1.14,.12,glass,2);
    }
    box(w/2+.61,h*.51,d*.27,.86,h*1.08,.83,trim);box(w/2+1.08,h*.56,d*.27,.1,h*.99,.23,'#ffdfae',4);
    box(w/2+.09,1.18,.04,.19,2.28,1.45,'#364b5d');
    box(w/2+1.25,2.92,0,2.8,.29,d*.62,trim);
    const name=['PALM','SURF','LUNA','CORAL','SOL'][idx%5],px=.205;
    const letters=Array.from(name,k=>glyph[k]),length=(letters.reduce((s,v)=>s+v[0].length+1,0)-1)*px;
    box(w/2+1.0,4.17,-d*.19,.36,1.55,length+.85,'#585a68');
    let left=-length/2;
    for(const letter of letters){
      for(let row=0;row<letter.length;row++)for(let column=0;column<letter[row].length;column++){
        if(letter[row][column]==='1')box(w/2+1.21,4.17+(2-row)*px,-d*.19-left-column*px,.05,.17,.17,'#ffe5be',4);
      }
      left+=(letter[0].length+1)*px;
    }
  }
  const palmAt=(z,offset)=>{
    const p=beachPoint(z,offset);if(!p||!clearSite(p.x,p.z,.65))return;
    const h=7.6+random()*2.5;
    markSite(p.x,p.z,.65);solids.push({x:p.x,z:p.z,r:.25,h});
    g.cyl(p.x,h*.5,p.z,.26,.15,h,'#96795e',7);
    const rot=random()*6;
    for(let k=0;k<9;k++){
      const a=rot+k*2.4,dx=Math.cos(a),dz=Math.sin(a);
      const at=(t,off,level)=>[p.x+h*t*dx-off*dz,h*level,p.z+h*t*dz+off*dx];
      const top=at(0,0,1),mid=at(.27,0,1.12),l=at(.30,.51,1.04),r=at(.30,-.51,1.04),tip=at(.62,0,.81);
      g.tri(top,l,mid,'#548653');g.tri(mid,r,top,'#3b7155');g.tri(mid,l,tip,'#679451');g.tri(r,mid,tip,'#457851');
      for(let j=0;j<4;j++){const t=.18+.086*j,lv=1.09-.48*Math.max(0,t-.27);
        for(const s of [-1,1])g.tri(at(t,0,lv),at(t+.09,0,lv-.04),at(t+.17,s*(.67-j*.06),lv-.14),s<0?'#477951':'#649452');}
    }
  };
  for(let z=beachZ0;z<beachZ1;z+=12){
    const end=Math.min(z+12,beachZ1),l=beachPoint(z),r=beachPoint(end);
    if(!l||!r)continue;
    strip(z,end,-12.5,-4.7,.045,'#bcada5');strip(z,end,4.7,13.8,.045,'#bcada5');
    strip(z,end,-5.05,-4.71,.048,'#e5cdba');strip(z,end,4.71,5.05,.048,'#e5cdba');
    strip(z,end,13.8,30,-.010,'#8ba480');strip(z,end,30,35,.007,'#cfba9d');
    const a=beachPoint(z,35),b=beachPoint(end,35),c=beachPoint(end,shoreWidth(end)),d=beachPoint(z,shoreWidth(z));
    quad([a.x,-.013,a.z],[b.x,-.013,b.z],[c.x,-.013,c.z],[d.x,-.013,d.z],'#efcda1');
  }
  for(let z=beachZ0+12,i=0;z<beachZ1-10;z+=26,i++){
    hotel(z,i);palmAt(z+1,10.5);if(i%2===0)palmAt(z+7,23.5);
    const lamp=beachPoint(z+9,8.2);
    if(i%2===0&&lamp&&clearSite(lamp.x,lamp.z,.32)){
      markSite(lamp.x,lamp.z,.32);solids.push({x:lamp.x,z:lamp.z,r:.14,h:5.6});
      g.cyl(lamp.x,2.75,lamp.z,.14,.09,5.5,'#66837c',7);
      g.box(lamp.x-.55,5.52,lamp.z,1.23,.11,.13,'#66837c');
      g.box(lamp.x-.94,5.47,lamp.z,.67,.14,.42,'#ffe5be',0,4);
    }
    if(i%2===0){
      const sun=beachPoint(z+4,39+i%4*3);if(!sun)continue;
      const {x,z:sz}=sun;solids.push({x,z:sz,r:.075,h:2.62});
      g.cyl(x,1.28,sz,.06,.05,2.56,'#aea18a',5);
      const top=[x,2.75,sz],shade=i%4===0?'#ed9b84':'#7bb8b0';
      for(let k=0;k<8;k++){const a=k*Math.PI/4,b=(k+1)*Math.PI/4;g.tri(top,[x+1.92*Math.cos(b),2.1,sz+1.92*Math.sin(b)],[x+1.92*Math.cos(a),2.1,sz+1.92*Math.sin(a)],k%2?shade:'#f4dcc2');}
    }
  }
  for(const r of roads){
    const dx=r.x2-r.x1,dz=r.z2-r.z1,len=Math.hypot(dx,dz);if(len<12)continue;
    const ux=dx/len,uz=dz/len;
    for(let t=9+random()*61;t<len;t+=65+random()*92){
      const cx=r.x1+ux*t,cz=r.z1+uz*t;
      for(const side of [-1,1]){
        const off=r.w/2+10+random()*21,x=cx-uz*off*side,z=cz+ux*off*side;
        const entry=cz>=beachZ0&&cz<=beachZ1?beachPoint(cz):null;
        if(entry&&x>entry.x-31&&x<entry.x+160)continue;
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
