import {wildlifeTextures,rememberTexture,signage} from './aquarium-art.js';
import {oceanAtrium,curvedTank,aquariumWalk} from './aquarium-galleries.js';
import {placeAnimal} from './wildlife-models.js';

const tau=Math.PI*2;
const zooStops=[
 ['Savanna Lookout','giraffe','Watch the giraffes','The keeper shakes the browse basket. The giraffes turn and step toward the acacia rail.','#a1804e'],
 ['Flamingo Lagoon','flamingo','Join the lagoon watch','Look along the waterline. The flock gathers on the sandy edge of the lagoon.','#ad796a'],
];
const seaStops=[
 ['Open Ocean','shark','Join the shark watch','The aquarist points out the wide turn. The sharks cruise past the long viewing window.','#36657a'],
 ['Reef Passage','reef','Watch the reef school','The feeding bell sounds behind the reef. A school of orange fish sweeps toward the glass.','#527b7f'],
];
function backdrop(atlas,sea){
  const artCache=wildlifeTextures(atlas);
  const key=sea?'aquarium-pano':'zoo-pano';
  if(artCache.has(key))return artCache.get(key);
  const pic=atlas(1344,460,(c,w,h)=>{
    const gr=c.createLinearGradient(0,0,0,h);
    for(const [n,v] of (sea?[[0,'#102b42'],[.5,'#285563'],[1,'#24424a']]:[[0,'#77aeba'],[.47,'#dbe3cd'],[.66,'#c3c590'],[1,'#799574']]))gr.addColorStop(n,v);
    c.fillStyle=gr;c.fillRect(0,0,w,h);
    let seed=174;const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    if(!sea){
      for(let layer=0;layer<3;layer++){c.fillStyle=['#a5ba92','#87a27f','#6f8b71'][layer];
        c.beginPath();c.moveTo(0,h);for(let x=-6;x<w+10;x+=8)c.lineTo(x,226+layer*13+Math.sin(x*.007+layer)*17-next()*11);
        c.lineTo(w,h);c.fill();}
      c.fillStyle='#eef1df';for(let i=0;i<12;i++){const x=next()*w,y=70+next()*84;c.beginPath();c.ellipse(x,y,next()*54+20,6+next()*9,0,0,tau);c.fill();}
    }else{
      c.globalAlpha=.05;c.fillStyle='#aee2d8';
      for(let i=0;i<20;i++){const x=next()*w,dx=(next()-.5)*70;c.beginPath();c.moveTo(x,0);c.lineTo(x+12,0);c.lineTo(x+dx+35,h);c.lineTo(x+dx,h);c.fill();}
      c.globalAlpha=1;
    }
  });return rememberTexture(artCache,key,pic);
}
function rock(g,x,z,w,h,d,co){
  const ring=(y,s,off)=>Array.from({length:6},(_,i)=>{
    const a=i*tau/6+.31+off,f=1+.09*Math.sin(i*2.7+x);
    return [x+Math.cos(a)*w*s*f,y,z+Math.sin(a)*d*s*f];});
  const lo=ring(.055,1,0),hi=ring(h,.66,.21);
  for(let i=0;i<6;i++)g.face([lo[i],lo[(i+1)%6],hi[(i+1)%6],hi[i]],co);
  g.face(hi,co);
}
function tree(g,x,z,size,palette,flat=false){
  const h=size*1.65;g.tube(x,.03,z,.14*size,h,'#70634d',6);
  for(let i=0;i<3;i++){
    const a=i*tau/3+size,dx=Math.cos(a)*size*.48,dz=Math.sin(a)*size*.48,r=size*(flat?1.48:.94);
    if(i)g.face([[x,.75*h,z],[x+dx,.97*h,z+dz],[x+dx-.13,1.22*h,z+dz]],'#75664a');
    const y=h+i*.12,ring=Array.from({length:7},(_,j)=>[x+dx+Math.cos(j*tau/7)*r,y,z+dz+Math.sin(j*tau/7)*r]);
    for(let j=0;j<7;j++)g.face([ring[j],ring[(j+1)%7],[x+dx,y+size*(flat?.48:.93),z+dz]],palette[(j+i)%palette.length]);
  }
}
function sprig(g,x,z,h,sea=false){
  for(let j=0;j<5;j++){
    const a=j*2.399+x,dx=Math.cos(a),dz=Math.sin(a),s=h*(.32+.07*(j%3));
    g.face([[x-.09*dz,.12,z+.09*dx],[x+dx*s*.5-.14*dz,h*.46,z+dz*s*.5+.14*dx],
      [x+dx*s,h*(.74+.05*j),z+dz*s],[x+dx*s*.4+.1*dz,h*.38,z+dz*s*.4-.1*dx]],
      sea?['#437a63','#72a984','#69887b'][j%3]:['#737c45','#9ca258','#75844e'][j%3]);
  }
}
function directory(g,atlas,x,z,text,sub,sea,accent){
  const img=signage(atlas,text,sub,sea,accent),frame=sea?'#37565d':'#766b4f';
  const w=4.12,h=1.00,y=2.03;
  g.box(x,y,z,w+.15,h+.12,.18,frame);g.plaque(x,y,z+.105,w,h,img);g.plaque(x,y,z-.105,w,h,img);
  for(const s of [-1,1])g.tube(x+s*1.71,.04,z,.085,1.57,frame,6);
}
function bench(g,x,z,sea){
  const col=sea?'#82aaa1':'#9a7652';
  g.box(x,.46,z,2.8,.16,.66,col);g.box(x,.89,z-.28,2.8,.30,.105,col);
  for(const s of [-1,1])g.box(x+s*1.05,.25,z,.12,.42,.45,'#485955');
  g.block(x,z,2.8,.69);
}
// Visitors stroll between the two ends of a rail, pause, and turn toward
// the exhibit. A keeper stays at the rail and gestures to the animals.
function guest(g,x,z,colour,phase,{side=1,keeper=false,child=false}={}){
  const parts=[],size=child?.72:1,skin=['#986f54','#d5ad82','#ad805b'][Math.abs(phase)%3];
  function part(limb,px,y,pz,w,h,d,col){
    const first=g.faces.length;g.box(px,y,pz,w,h,d,col);
    for(const face of g.faces.slice(first))parts.push({face,local:face.pts.map(p=>p.slice()),center:face.ctr.slice(),normal:face.n.slice(),limb});
  }
  for(const s of [-1,1]){
    part(s,s*.11,.40,0,.16,.72,.20,'#515953');part(s,s*.11,.09,.04,.18,.14,.28,'#584e41');
    part(-s*2,s*.275,1.04,0,.12,.41,.14,colour);part(-s*2,s*.275,.80,.02,.115,.14,.13,skin);
  }
  part(0,0,1.11,0,.44,.62,.28,colour);part(0,0,1.63,0,.26,.29,.23,skin);
  part(0,0,1.79,0,keeper?.36:.28,.08,keeper?.38:.25,keeper?'#857753':'#51463c');
  if(keeper){part(-2,.28,.82,.13,.22,.25,.06,'#cfb99b');part(0,-.11,1.24,.15,.078,.093,.023,'#e0c686');}
  return (t,p)=>{
    if(p&&Math.hypot(x-p.x,z-p.z)>36)return;
    const cycle=(t*.125+phase*.237)%1,travel=Math.min(1,Math.max(-1,1.72*Math.sin(cycle*tau)));
    const moving=!keeper&&Math.abs(travel)<.999,step=moving?Math.sin(t*5.1+phase)*.13:0;
    const walkHeading=Math.cos(cycle*tau)>0?0:Math.PI;
    const turn=keeper?1:Math.max(0,Math.min(1,(Math.abs(Math.sin(cycle*tau))-.42)/.17));
    const facing=side*Math.PI/2,delta=Math.atan2(Math.sin(facing-walkHeading),Math.cos(facing-walkHeading));
    const heading=walkHeading+turn*delta;
    const sin=Math.sin(heading),cos=Math.cos(heading),zz=z+(keeper?0:1.05*travel);
    const gesture=keeper?.17+.14*Math.sin(t*.94+phase):0;
    for(const {face,local,center,normal,limb} of parts){
      const swing=Math.sign(limb)*step+(limb===-2?gesture:0),lift=limb===-2?gesture*.70:0;
      function pose(out,v){
        out[0]=x+size*(v[0]*cos+(v[2]+swing)*sin);
        out[1]=size*(v[1]+lift);out[2]=zz+size*(-v[0]*sin+(v[2]+swing)*cos);
      }
      face.n[0]=normal[0]*cos+normal[2]*sin;face.n[2]=-normal[0]*sin+normal[2]*cos;
      pose(face.ctr,center);face.pts.forEach((v,i)=>pose(v,local[i]));
    }
  };
}
function zooGarden(g,side,wet){
  const bank=[[4.9,-8.0],[3.65,-4.4],[3.65,2.5],[4.8,6.6],[8.4,8.5],[14,7.3],[14,-9.2],[8.8,-9.6]];
  const ground=wet?'#97b2a0':'#b6ad77',rail='#817258';
  g.face(bank.map(([u,z])=>[side*u,.058,z]),ground,{shell:true,order:7});
  for(let i=0;i<bank.length;i++){
    const [u,z]=bank[i],[v,Z]=bank[(i+1)%bank.length];
    for(const [y,h,col] of [[.05,.21,'#b6a480'],[.67,.07,rail],[1.0,.08,rail]])
      g.face([[side*u,y,z],[side*v,y,Z],[side*v,y+h,Z],[side*u,y+h,z]],col);
    g.tube(side*u,.03,z,.095,1.16,rail,6);
  }
  // Fill the full irregular habitat, including the ends where people can
  // walk around the viewing rail. Horizontal slices follow the curved bank.
  for(let z=-9.6;z<8.5;z+=.35){
    const edges=[];
    for(const [i,[u,a]] of bank.entries()){
      const [v,b]=bank[(i+1)%bank.length],mid=z+.175;
      if((a<=mid&&mid<b)||(b<=mid&&mid<a))edges.push(u+(v-u)*(mid-a)/(b-a));
    }
    if(edges.length===2){
      const [a,b]=edges.sort((x,y)=>x-y);g.block(side*(a+b)/2,z+.175,b-a,.36);
    }
  }
  if(wet){
    const pool=[[5.1,-5.6],[4.55,-2.6],[4.85,2.9],[7.5,5.7],[11.5,5.5],[13.1,1.3],[12.4,-5.6],[8.4,-7.2]];
    g.face(pool.map(([u,z])=>[side*u,.09,z]),'#7da7a1',{shell:true,order:1});
  }
  for(let j=0;j<5;j++){
    const x=side*(10.8+j%2*1.8),z=-6.6+3.25*j;
    if(j%2===0)tree(g,x,z,wet?1.45:2.24,wet?['#688454','#82a169','#728952']:['#64814c','#8d9c54','#738d57'],!wet);
    else rock(g,x,z,1.04,.63,1.25,'#ac9d7b');
    sprig(g,x-side*1.70,z+.4,wet?1.22:.79);
  }
}
function assemble(g,atlas,sea,venue){
  const name=venue?.name||(sea?'Blue Current Aquarium':'Sundown Wildlife Park');
  const anim=[],presentations=new Map(),stops=sea?seaStops:zooStops;
  if(sea)oceanAtrium(g,atlas,anim);
  else{
    g.floor(0,0,30,24,0,'#91a474',{shell:true,order:100});
    g.floor(0,0,9.25,24,.021,'#cabb94',{shell:true,order:11});
    for(const s of [-1,1]){
      g.box(s*3.4,1.9,10,.32,3.8,.48,'#776c50');
      g.wall(s*15,.70,0,.16,1.4,24,'#9ca57c');
      for(const z of [-12,12])g.wall(s*8.6,.70,z,12.8,1.4,.2,'#9ca57c');
    }
    g.box(0,3.95,10,7.35,.76,.38,'#5a6e4c');
    g.plaque(0,3.95,10.21,7.12,.66,signage(atlas,name,'WILDLIFE RESERVE',false,'#bbaa72'));
    const x=5.7,z=8.95;
    g.box(x,.57,z,2.15,1.13,1.18,'#997c52');g.box(x,1.18,z,2.4,.12,1.39,'#c2a473');
    g.block(x,z,2.4,1.4);g.plaque(x,.76,z+.61,1.74,.63,signage(atlas,'Field guides','VISITOR SERVICES',false,'#9baa73'));
    anim.push(guest(g,x,z-.86,'#7a8663',3,{keeper:true,side:-1}));
    bench(g,-6.15,9.4,false);
  }
  for(const [i,stop] of stops.entries()){
    const [zone,species,label,message,accent]=stop,side=i?1:-1,z=sea?-2.0:0;
    if(sea)curvedTank(g,atlas,i,side,z,6.4);else zooGarden(g,side,i===1);
    const show={start:-Infinity},nodeX=side*(sea?2.45:2.2),nodeZ=z+(i?-1.20:1.25);
    g.node(nodeX,nodeZ,1.31,'exhibit',label);const node=g.nodes.at(-1);
    Object.assign(node,{zone,message,focus:{x:side*6.45,z,y:sea?2.12:(i?1.38:3.04)}});presentations.set(node,show);
    directory(g,atlas,side*5.45,(sea?4.95:6.45),zone,sea?'BLUE CURRENT AQUARIUM':'SUNDOWN WILDLIFE PARK',sea,accent);
    const count=sea?(i?7:2):(i?6:2);
    for(let j=0;j<count;j++){
      const x=side*(6.5+j%3*1.45),zz=z+(j?((j%2?1:-1)*(1.32+j*.46)):-.1);
      const site={x,z:zz,y:sea?1.65+(j%3)*.54:.093,scale:sea?(i?.99:1.26):(i?1:1.07),yaw:side*.85+j*.65,
        speed:sea?.29:.16,phase:j*1.82+.29,rx:i&&!sea?0:.55,rz:i&&!sea?0:1.26,bob:sea?.12:0};
      const move=placeAnimal(g,species,site);
      anim.push((t,p)=>{
        const dt=t-show.start,interest=dt>=0&&dt<15?Math.min(1,dt*.52,(15-dt)*.34):0;
        site.x=x-side*interest*1.18;move(t,p);
      });
    }
    anim.push(guest(g,side*2.85,z+3.8,i?'#729590':'#b27d64',i+1,{side}));
    anim.push(guest(g,side*3.12,z-3.5,i?'#b4a16d':'#759d8a',i+3,{side,child:!!i,keeper:!i}));
  }
  const scene={...g,club:false,sky:sea?'aquarium':'zoo',viewDistance:36,bounds:[-15,15,-12,12],
    spawn:{x:0,z:11.65,a:0},panorama:backdrop(atlas,sea),
    animate(t,p){for(const update of anim)update(t,p)},
    present(node,t){const show=presentations.get(node);if(show&&Number.isFinite(t))show.start=t;return node.message;}};
  const exit={x:0,z:-11.65};
  if(sea)aquariumWalk(scene,exit);
  else{
    scene.tour=[scene.spawn,...scene.nodes,exit];
    scene.walkPaths=[scene.tour,[scene.spawn,{x:.48,z:6.1},{x:-.36,z:-5.5},exit]];
  }
  scene.landmarks=scene.nodes.map(n=>({name:n.zone,x:n.x,z:n.z}));scene.animate(0);return scene;
}
export function buildWildlifeVenue(type,g,atlas,venue){
  return assemble(g,atlas,type==='aquarium',venue);
}
export {tree,rock,sprig,guest};
export {wildlifeTextures,rememberTexture,signage,coral,tankLandscape,waterLight} from './aquarium-art.js';
