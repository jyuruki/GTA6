import {wildlifeTextures,rememberTexture,signage} from './aquarium-art.js';
import {oceanAtrium,curvedTank} from './aquarium-galleries.js';
import {placeAnimal} from './wildlife-models.js';

const tau=Math.PI*2;
const zooStops=[
 ['Savanna Lookout','giraffe','Watch the giraffes','The keeper shakes the browse basket. The giraffes turn and step toward the acacia rail.','#a1804e'],
 ['Flamingo Lagoon','flamingo','Join the lagoon watch','Look along the waterline. The flock gathers on the sandy edge of the lagoon.','#ad796a'],
 ['Elephant Grove','elephant','Meet the elephant keeper','The keeper calls from the shade. Watch the elephants swing their trunks on the walk to the pool.','#797951'],
 ['Striped Plains','zebra','Watch the zebra herd','The keeper opens the next grazing strip. The herd moves past the grass in single file.','#968353'],
 ['Cypress Marsh','gator','Watch the alligators','At the viewing rail, follow the line of ridged backs through the cypress shallows.','#536c61'],
 ['Tortoise Garden','tortoise','Join the garden keeper','Leafy greens are waiting by the garden rail. The tortoises make their slow approach.','#748353']
];
const seaStops=[
 ['Open Ocean','shark','Join the shark watch','The aquarist points out the wide turn. The sharks cruise past the long viewing window.','#36657a'],
 ['Reef Passage','reef','Watch the reef school','The feeding bell sounds behind the reef. A school of orange fish sweeps toward the glass.','#527b7f'],
 ['Ray Lagoon','ray','Watch the rays glide','Follow the edge of a wing. The rays bank together along the lagoon window.','#46758a'],
 ['Drift Gallery','jelly','Watch the moon jellies','The current carries the jellies toward the light. Their trailing arms pulse beneath each bell.','#6e6488'],
 ['Turtle Shoals','turtle','Meet the turtle keeper','The aquarist draws your eye to the sand shelf. The turtles pass on long, even flipper strokes.','#4f7977'],
 ['Octopus Grotto','octopus','Visit the octopus den','Give the den a moment. An octopus feels its way across the rust-coloured rocks.','#745a63']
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
function guest(g,x,z,colour,phase){
  const parts=[],delta=(i,px,py,pz,w,h,d,col)=>{const n=g.faces.length;g.box(px,py,pz,w,h,d,col);
    for(const f of g.faces.slice(n))parts.push({f,original:f.pts.map(p=>p.slice()),center:f.ctr.slice(),i});};
  for(const s of [-1,1]){delta(s,s*.11,.40,0,.16,.72,.21,'#545c55');delta(s,s*.11,.09,-.04,.18,.14,.28,'#72664e');}
  delta(0,0,1.1,0,.44,.63,.29,colour);delta(0,0,1.63,0,.26,.29,.23,phase%2?'#986f54':'#d5ad82');delta(0,0,1.79,0,.28,.07,.25,'#55483e');
  for(const s of [-1,1])delta(-s,s*.28,1.00,0,.11,.45,.14,colour);
  return (t,p)=>{
    if(p&&Math.hypot(x-p.x,z-p.z)>38)return;
    const f=t*.28+phase,zz=z+3*Math.sin(f),xx=x+.20*Math.cos(f),step=Math.sin(t*3.1+phase)*Math.cos(f);
    for(const q of parts){const {f:face,original,center,i}=q;face.ctr[0]=center[0]+xx;face.ctr[1]=center[1];face.ctr[2]=center[2]+zz+i*step*.065;
      for(let j=0;j<face.pts.length;j++){const pt=face.pts[j],v=original[j];pt[0]=xx+v[0];pt[1]=v[1];pt[2]=zz+v[2]+i*step*.065;}}
  };
}
function assemble(g,atlas,sea,venue){
  const stops=sea?seaStops:zooStops,name=venue?.name||(sea?'Blue Current Aquarium':'Sundown Wildlife Park');
  const anim=[],presentations=new Map(),sx=sea?39:51,sz=sea?54:60,shift=sea?27:31;
  const tile=sea?'#899e9b':'#c2b28e',dark=sea?'#507470':'#9a9876',grounds=sea?'#607f80':'#869762';
  g.floor(0,0,2*sx,2*sz,0,grounds,{shell:true,order:1000});
  const walkway=(x,z,w,d)=>{
    g.floor(x,z,w,d,.014,dark,{shell:true,order:20});g.floor(x,z,w-.52,d-.52,.022,tile,{shell:true,order:15});
  };
  const entry=sea?42.5:48.5;
  if(sea)oceanAtrium(g,atlas,anim);
  else{
    walkway(0,0,13,sz*2);for(const side of [-1,1])walkway(side*(sx-4),0,7.7,sz*2-4);
    for(const z of [shift*1.52,shift*.5,-shift*.5,-shift*1.52])walkway(0,z,sx*2-4,6.6);
    for(const s of [-1,1]){
      g.box(s*6.2,3.38,entry,.68,6.75,.70,'#5a6653');g.block(s*6.2,entry,.70,.71);
      g.box(s*6.2,.90,entry,1.10,1.8,1.11,'#b39062');
    }
    g.box(0,6.64,entry,13.35,.39,1.12,'#b39062');
    g.box(0,5.45,entry,10.86,2.09,.26,'#5a6653');
    g.plaque(0,5.45,entry+.143,10.62,1.91,signage(atlas,name,'WILDLIFE RESERVE',false,'#b39062'));
    for(const s of [-1,1]){g.wall(s*sx,.85,0,.33,1.7,2*sz,'#abaf89');g.wall(s*(sx+3.5)/2,.85,sz,sx-3.5,1.7,.33,'#abaf89');g.wall(s*(sx+3.5)/2,.85,-sz,sx-3.5,1.7,.33,'#abaf89');}
    for(let i=0;i<17;i++){const x=(i*13%19-9)*5,z=i%2?sz-1.8:-sz+1.8;tree(g,x,z,1.3+.16*(i%4),['#668065','#75936b','#87996b']);}
  }
  const dx=sea?13.4:17.9,dz=sea?10.7:12.5;
  const perimeter=sea?'#416672':'#746f54';
  for(let i=0;i<stops.length;i++){
    const [zone,species,label,message,accent]=stops[i],side=i%2?1:-1,z=shift*(1-Math.floor(i/2)),edge=side*6.95,cx=edge+side*(dx+.22),envY=sea?.30:.085;
    // Visitors can take either the central gallery, an outer gallery, or a cross aisle.
    if(!sea)g.block(cx,z,dx*2+.22,dz*2+.24);
    if(!sea)g.floor(cx,z,dx*2,dz*2,envY,['#b5a56b','#83a6a3','#a9a37c','#bda970','#709492','#a8a878'][i],{shell:true,order:2});
    const near=edge+side*.16,far=cx+side*(dx-.02),boundary=near;
    if(sea){
      curvedTank(g,atlas,i,side,z,dz);
    }else{
      g.box(near,.24,z,.36,.49,2*dz,'#ad9d7c');
      for(const y of [.73,1.07])g.box(near,y,z,.10,.065,2*dz,perimeter);
      for(const off of [-1,-.55,0,.55,1])g.tube(near,.02,z+off*dz,.089,1.14,perimeter,5);
      for(const e of [-1,1]){g.box(cx,.40,z+e*dz,dx*2,.80,.24,'#af9f7c');g.box(cx,.93,z+e*dz,dx*2,.07,.10,perimeter);}
      g.box(far,.48,z,.28,.96,2*dz,perimeter);
      for(let j=0;j<22;j++){
        const a=j*2.39,px=cx+Math.cos(a+.42)*dx*(.19+.73*(j%7)/7),pz=z+Math.sin(a*.92)*dz*(.22+.66*(j%5)/5);
        const w=1.1+.28*(j%3),d=.33+.26*(j%4);
        const points=Array.from({length:6},(_,k)=>[px+w*Math.cos(k*tau/6),envY+.006,pz+d*Math.sin(k*tau/6)]);
        g.face(points,['#b8ac7b','#9da46b','#9f986a','#b7ab74'][j%4],{shell:true,order:-.7});
      }
      const wet=species==='flamingo'||species==='gator';
      if(wet)g.floor(cx,z,dx*2-1.5,dz*1.68,envY+.015,species==='gator'?'#71918a':'#91b4ac',{shell:true,order:0});
      for(let j=0;j<(wet?5:4);j++){
        const rx=cx+side*(2+Math.sin(j*1.3)*dx*.40),zz=z+Math.cos(j*2.2)*dz*.71;
        tree(g,rx,zz,(wet?2.1:2.6)+(j%2)*.42,['#5d7852','#7c8b51','#698650'],i===0||i===3);
      }
      for(let j=0;j<7;j++){const rx=cx+side*(Math.sin(j*2.67)*dx*.69),zz=z+Math.cos(j*1.82)*dz*.72;
        if(j%3===0)rock(g,rx,zz,1.45,.61+(j%2)*.51,1.13,'#a3987a');else sprig(g,rx,zz,1.04+(j%3)*.35);}
    }
    const nodeX=edge-side*1.98,nz=z+2.8;
    g.node(nodeX,nz,1.31,'exhibit',label);const n=g.nodes.at(-1);Object.assign(n,{zone,message,focus:{x:edge+side*5.4,z:z+.1,y:sea?[2.05,2.42,1.47,2.70,2.18,1.1][i]:[2.98,1.48,1.88,1.57,.60,.80][i]}});
    directory(g,atlas,boundary+side*.46,z+dz-.8,zone,sea?'BLUE CURRENT AQUARIUM':'SUNDOWN WILDLIFE PARK',sea,accent);
    const show={start:-Infinity};presentations.set(n,show);
    const count=sea?[2,8,3,6,3,2][i]:[2,7,2,3,3,3][i];
    for(let j=0;j<count;j++){
      const moving=!['jelly','octopus','gator','tortoise','flamingo'].includes(species);
      const x=near+side*(5.1+(j%3)*1.6),zz=z+(j===0?-.3:((j%2===0?1:-1)*(2.1+j*.62)));
      const y=sea?(species==='octopus'?.54:species==='ray'?1.35:1.9)+(j%3)*.49:envY;
      const site={x,z:zz,y,scale:(sea?[1.50,1.05,1.38,1.10,1.16,1.20]:[1.18,1.08,1.16,1.23,1.34,1.34])[i]*(j?1-(j%3)*.07:1),
        yaw:side*.86+(j%2)*.8,speed:moving?(sea?.25:.16):.085,phase:2.2*j+.29,rx:moving?1.48:0,rz:moving?(sea?2.48:1.85):0,bob:sea&&species!=='octopus'?.13:0};
      const move=placeAnimal(g,species,site);
      if(!sea){
        const darkWater=species==='flamingo'||species==='gator',shadow=Array.from({length:9},(_,k)=>{
          const a=k*tau/9;return [Math.cos(a)*site.scale*(species==='flamingo'?.40:1.15),darkWater?.111:.100,Math.sin(a)*site.scale*(species==='flamingo'?.27:.60)];});
        const pts=shadow.map(v=>[v[0]+x,v[1],v[2]+zz]);
        g.face(pts,darkWater?'rgba(48,67,54,.20)':'rgba(62,56,33,.24)',{shell:true,order:-1});
        const f=g.walls.at(-1);anim.push(t=>{const u=t*site.speed+site.phase,px=site.x+site.rx*Math.sin(u),pz=site.z+site.rz*Math.cos(u);
          f.ctr[0]=px;f.ctr[2]=pz;for(let k=0;k<pts.length;k++){pts[k][0]=shadow[k][0]+px;pts[k][2]=shadow[k][2]+pz;}});
      }
      anim.push((t,p)=>{if(p&&Math.hypot(x-p.x,zz-p.z)>43)return;
        const dt=t-show.start,interest=dt>0&&dt<15?Math.min(1,dt*.51,(15-dt)*.33):0;
        site.x=x-side*interest*(sea?1.86:1.54);site.z=zz+interest*.13;move(t,p);});
    }
    bench(g,side*(sx-4.3),z+4,sea);
    if(i%2===0)anim.push(guest(g,-3.6,z-6.9,sea?'#527e84':'#ad7750',i+1));
  }
  for(const t of [-1,1])for(const row of [-1,0,1]){
    const x=t*(sx-8.7),z=row*shift;
    if(sea){g.tube(x,.01,z,1.04,.62,'#52747b',8);g.plant(x,z,2.65);}
    else tree(g,x,z,2.75,['#627f5e','#879568','#708d66'],true);
    g.block(x,z,1.65,1.65);
  }
  const scene={...g,club:false,sky:sea?'aquarium':'zoo',viewDistance:sea?53:62,bounds:[-sx+.52,sx-.52,-sz+.6,sz-.6],
    spawn:{x:0,z:entry+9.9,a:0},panorama:backdrop(atlas,sea),
    animate(t,p){for(const update of anim)update(t,p)},
    present(node,t){const show=presentations.get(node);if(show&&Number.isFinite(t))show.start=t;return node.message;}};
  scene.animate(0);
  return scene;
}
export function buildWildlifeVenue(type,g,atlas,venue){
  return assemble(g,atlas,type==='aquarium',venue);
}
export {tree,rock,sprig,guest};
export {wildlifeTextures,rememberTexture,signage,coral,tankLandscape,waterLight} from './aquarium-art.js';
