// Public spaces in Blue Current. The acrylic, suspended specimens and habitat
// furniture are meshes, so an exhibit keeps its shape as the visitor circles it.
import {placeAnimal} from './wildlife-models.js';
import {tankLandscape,waterLight,signage,coral} from './aquarium-art.js';

const tau=Math.PI*2;
const glow={emit:true},shell=order=>({shell:true,order});
const uv=[[0,0],[1,0],[1,1],[0,1]];
function textured(g,pts,tex,coords=uv,order=0,backdrop=true){
  g.face(pts,'#ffffff',{tex,uv:coords,emit:true,shell:backdrop,order});
}
function beam(g,a,b,r,color,n=5){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz);
  if(d<.002)return;
  const h=Math.hypot(dx,dz),u=h?[dz/h,0,-dx/h]:[1,0,0],v=[dy*u[2]/d,(dz*u[0]-dx*u[2])/d,-dy*u[0]/d];
  const point=(p,t)=>p.map((x,i)=>x+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
  for(let j=0;j<n;j++){
    const t=j*tau/n,s=(j+1)*tau/n;
    g.face([point(a,t),point(a,s),point(b,s),point(b,t)],color);
  }
}
function band(g,coords,low,high,c,opt){
  for(let i=1;i<coords.length;i++){
    const [x,z]=coords[i-1],[u,w]=coords[i];
    g.face([[x,low,z],[u,low,w],[u,high,w],[x,high,z]],c,opt);
  }
}
function ellipse(x,z,rx,rz,n=28){
  return Array.from({length:n+1},(_,i)=>[x+rx*Math.cos(tau*i/n),z+rz*Math.sin(tau*i/n)]);
}
function floorInlay(g,center,rx,rz,thick,col){
  const outside=ellipse(...center,rx,rz,30),inside=ellipse(...center,rx-thick,rz-thick,30);
  for(let i=1;i<outside.length;i++)g.face([outside[i-1],inside[i-1],inside[i],outside[i]].map(([x,z])=>[x,.047,z]),col,shell(4));
}
function inlayRoute(g,line,half,col,y=.042,order=8){
  const l=[],r=[];
  for(let i=0;i<line.length;i++){
    const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],m=Math.hypot(dx,dz)||1;
    l.push([line[i][0]-half*dz/m,y,line[i][1]+half*dx/m]);r.push([line[i][0]+half*dz/m,y,line[i][1]-half*dx/m]);
    if(i)g.face([l[i-1],l[i],r[i],r[i-1]],col,shell(order));
  }
}
// A museum mount: the arching rib cage, jaw fork, flippers, vertebrae and
// tail stock are separate bones carried by steel hangers below the atrium roof.
function whaleSkeleton(g){
  const site=(x,y,z)=>[x*.88-z*.47,y+4.0,5.9+x*.47+z*.88];
  const bone=(a,b,r,c='#dbcaa3')=>beam(g,site(...a),site(...b),r,c);
  const spine=x=>[x,.46+.65*Math.exp(-((x+1.4)**2)/24)-.29*Math.sin(x*.27),.2*Math.sin(x*.32)];
  for(let i=0;i<24;i++){
    const x=-4.68+i*.40,p=spine(x),q=spine(x+.33),size=.19*(1-Math.max(0,x-1.5)/8)+.07;
    bone(p,q,size);bone([p[0]+.14,p[1]+.03,p[2]],[p[0]+.20,p[1]+size*2.08,p[2]],size*.31);
    if(i%2===0&&i<20){for(const side of [-1,1])bone([p[0],p[1],p[2]],[p[0]+.14,p[1]-.04,p[2]+side*(size+.22)],size*.28);}
  }
  for(let i=0;i<13;i++){
    const x=-3.75+i*.40,base=spine(x),s=1.10*Math.sin(.41+i/14*Math.PI)+.33;
    for(const side of [-1,1]){
      const pts=[base,[x+.07,base[1]-.17,side*(s*.66)],[x+.16,base[1]-.63,side*s],[x+.31,base[1]-1.10,side*s*.86],[x+.42,base[1]-1.48,side*s*.39]];
      for(let j=1;j<pts.length;j++)bone(pts[j-1],pts[j],.055+(3-j)*.006,'#e3d2af');
    }
  }
  for(const side of [-1,1]){
    const jaw=[[-4.3,.50,side*.50],[-4.95,.35,side*.98],[-5.95,.20,side*1.0],[-7.18,.15,side*.69],[-8.02,.25,side*.1]];
    const crown=[[-4.35,.83,side*.67],[-5.2,1.02,side*.80],[-6.02,.85,side*.59],[-7.28,.54,side*.25],[-8.02,.40,0]];
    for(let j=1;j<jaw.length;j++){bone(jaw[j-1],jaw[j],.13-j*.015);bone(crown[j-1],crown[j],.23-j*.034);}
    const fin=[[-3.36,.26,side*.97],[-2.92,-.07,side*1.57],[-2.12,-.54,side*2.17],[-1.26,-.86,side*2.84]];
    for(let j=1;j<fin.length;j++)bone(fin[j-1],fin[j],.15-j*.025,'#ddd0b5');
    for(let j=0;j<4;j++)bone(fin[3],[-.58+j*.29,-1.08,side*(3.46+j*.13)],.036);
  }
  for(const x of [-4.8,-.2,3.7])beam(g,site(x,1.05,0),site(x,5.2,0),.019,'#698280',4);
}
function lantern(g,x,z,h,kind,atlas,anim){
  const boundary=ellipse(x,z,1.68,1.68,14);
  band(g,boundary,0,.39,'#16414d');band(g,boundary,.39,.45,'#c7ab76');band(g,boundary,h,h+.3,'#1b424c');
  for(let j=0;j<14;j++){
    const [a,b]=boundary.slice(j,j+2);
    const tint=j===2||j===8?'rgba(129,225,225,.33)':'rgba(72,166,182,.15)';
    g.face([[a[0],.44,a[1]],[b[0],.44,b[1]],[b[0],h,b[1]],[a[0],h,a[1]]],tint);
  }
  g.tube(x,.39,z,1.56,.08,'#69afa9',14,true);
  for(let j=0;j<8;j++){
    const a=tau*j/8,p={x:x+.78*Math.cos(a),z:z+.78*Math.sin(a),y:.84+(j%4)*.71,scale:kind==='sardine'?.72:.59,rx:.31,rz:.32,phase:a,speed:.34,bob:.12};
    anim.push(placeAnimal(g,kind,p));
  }
  // Collision follows the circular plinth without blocking the pedestrian aisle.
  for(let i=0;i<7;i++){
    const off=(i-3)*.46;g.block(x,z+off,2*Math.sqrt(1.68**2-off**2),.46);
  }
}
export function oceanAtrium(g,atlas,anim){
  const stream=[[0,11.65],[.7,8.2],[1.55,4.4],[.28,.50],[-.68,-4.4],[.55,-8.3],[0,-11.65]];
  g.floor(0,0,30,24,0,'#526b70',shell(900));
  inlayRoute(g,stream,4.11,'#ae9d7d',.025,18);
  inlayRoute(g,stream,3.98,'#688081',.031,14);
  floorInlay(g,[.15,8.7],2.33,2.20,.09,'#d4bf91');
  floorInlay(g,[-2.7,4.1],2.27,2.27,.07,'#b9a886');
  for(let z=-12;z<12;z+=2)for(let x=-15;x<15;x+=3){
    const y=u=>8.1+1.38*Math.cos(Math.PI*u/31)+.28*Math.sin(z*.30+u*.13);
    g.face([[x,y(x),z],[x+3,y(x+3),z],[x+3,y(x+3)+.12,z+1.92],[x,y(x)+.12,z+1.92]],'#294852',shell(20));
  }
  for(const side of [-1,1]){
    g.wall(side*15,4.5,0,.2,9,24,'#193541');
    for(const z of [-12,12])g.wall(side*8.4,4.5,z,13.2,9,.18,'#254955');
  }
  whaleSkeleton(g);
  lantern(g,-2.75,4.1,3.55,'sardine',atlas,anim);
  for(const x of [-4.95,-3.80])g.tube(x,0,7.8,.048,.91,'#788c84',5);
  g.box(-4.38,.87,7.8,1.45,.12,.51,'#335762');
  g.plaque(-4.38,1.21,7.91,1.49,.66,signage(atlas,'Humpback whale','MIGRATION ATRIUM',true,'#dbbc86'));
  // The acrylic tube is submerged under a common overhead water chamber.
  // The surface and the deep-blue returns enclose the animals above the arch.
  const roof=waterLight(atlas,true),pelagic=tankLandscape(atlas,0);
  for(let j=0;j<6;j++)for(let k=0;k<4;k++){
    const a=k/4,b=(k+1)/4,c=j/6,d=(j+1)/6,x=-9+18*a,u=-9+18*b,z=-10.85+10.25*c,v=-10.85+10.25*d;
    g.face([[x,9.24,z],[u,9.24,z],[u,9.24,v],[x,9.24,v]],'#286479',shell(1));
    textured(g,[[x,9.21,z],[u,9.21,z],[u,9.21,v],[x,9.21,v]],roof,[[a,c],[b,c],[b,d],[a,d]],0);
  }
  for(const side of [-1,1])for(let j=0;j<5;j++){
    const a=j/5,b=(j+1)/5,z=-10.85+10.25*a,w=-10.85+10.25*b,x=side*9;
    textured(g,[[x,9.24,z],[x,9.24,w],[x,4.88,w],[x,4.88,z]],pelagic,[[a,0],[b,0],[b,.73],[a,.73]]);
  }
  const archX=[-6.4,-6.12,-5.04,-3.35,0,3.35,5.04,6.12,6.4],archY=[.47,2.6,4.64,5.87,6.47,5.87,4.64,2.6,.47];
  for(let k=0;k<8;k++){
    const a=archX[k],b=archX[k+1],c=archY[k],d=archY[k+1];
    g.face([[a,c,-10.75],[b,d,-10.75],[b,d,-.67],[a,c,-.67]],'rgba(71,163,179,.16)');
    for(const z of [-10.75,-7.30,-3.93,-.67])g.face([[a,c-.025,z-.095],[b,d-.025,z-.095],[b,d-.025,z+.095],[a,c-.025,z+.095]],'#72999d');
  }
  for(let j=0;j<5;j++)anim.push(placeAnimal(g,j%3===0?'ray':'hammerhead',{x:(j%3-1)*2.62,z:-9+1.84*j,y:7.10+.27*(j%2),scale:j%3===0?1.25:1.16,rx:1.10,rz:.90,phase:j*1.14,bob:.16,speed:.22}));
}
function kelp(g,x,z,h,phase){
  for(let j=0;j<3;j++){
    const a=phase+j*2.4,stalk=Array.from({length:6},(_,k)=>[x+Math.cos(a+k*.68)*(.12+k*.11),.24+h*k/5,z+Math.sin(a+k*.52)*(.12+k*.12)]);
    for(let k=1;k<stalk.length;k++){
      const p=stalk[k-1],q=stalk[k],sign=k%2?1:-1,w=.24+(k%3)*.10;
      g.face([[p[0]-.045,p[1],p[2]],[p[0]+.045,p[1],p[2]],[q[0]+.035,q[1],q[2]],[q[0]-.035,q[1],q[2]]],'#8d9252');
      g.face([p,[p[0]+sign*.69,p[1]+w,p[2]+.18],[p[0]+sign*1.13,p[1]+w+.38,p[2]+.34],[p[0]+sign*.50,p[1]+w+.30,p[2]+.12]],['#677e43','#93a355','#a5a75a'][(j+k)%3]);
    }
  }
}
function rockSpire(g,x,z,y,rx,h,rz,index,colors){
  const n=7,rings=[[0,1],[.26,.94],[.45,.63],[.71,.70],[1,.25]].map(([level,r],k)=>
    Array.from({length:n},(_,i)=>{const a=tau*i/n+index*.31+k*.065;
      return [x+Math.cos(a)*r*rx+.24*k,y+level*h,z+Math.sin(a)*r*rz+.11*k];}));
  for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n;g.face([rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j]],colors[(k+i+index)%colors.length]);
  }
  g.face(rings.at(-1),colors[0]);
}
function seaFan(g,x,y,z,h,direction,colour){
  // A gorgonian branches in a single plane that faces the public window.
  function branch(zz,yy,angle,length,width,depth){
    const nz=zz+Math.sin(angle)*length,ny=yy+Math.cos(angle)*length;
    const dx=.15*Math.sin(nz*.81+direction);
    g.face([[x+dx,yy,zz-width],[x+dx,yy,zz+width],[x+dx+.025,ny,nz+width*.58],[x+dx+.025,ny,nz-width*.58]],colour,glow);
    if(depth>0){
      branch(nz,ny,angle-.40,length*.73,width*.67,depth-1);
      branch(nz,ny,angle+.38,length*.77,width*.67,depth-1);
    }
  }
  for(const a of [-.64,-.27,.20,.61])branch(z,y,a,h*.29,h*.037,4);
}
function coralShelf(g,x,z,h){
  const colors=['#ac8476','#cc9f85','#d3af89'];
  for(let j=0;j<3;j++){
    const p=ellipse(x+.21*j,z-.16*j,1.27-.21*j,1.53-.24*j,11);
    band(g,p,h*(.38+j*.20),h*(.44+j*.20),colors[j]);
    g.face(p.slice(0,-1).map(([xx,zz])=>[xx,h*(.44+j*.20),zz]),colors[j]);
  }
}
export function tankGarden(g,x,z,index,space=1){
  const rocks=index===3?['#544458','#5d5161','#66506c']:['#566e68','#627b72','#829080','#728274'];
  for(let j=0;j<4;j++){
    const dx=(j%2?1:-1)*(2.0+(j%3)*.68)*space,dz=(-3.8+2.3*j)*space;
    if(index===1||index===5){
      rockSpire(g,x+dx,z+dz,.24,1.7,1.08+j*.39,1.26,j,rocks);
      coral(g,x+dx,z+dz,.93+j*.24,['#cb7560','#dca36a','#b78cab','#9876a8'][j]);
      for(let i=0;i<3;i++){const a=i*2.4+j;g.tube(x+dx+.58*Math.cos(a),.32,z+dz+.58*Math.sin(a),.18+.07*i,.85+.23*i,j%2?'#bd886d':'#c3a982',7);}
    }else if(index===4||index===2){kelp(g,x+dx,z+dz,2.4+j*.72,j+index);}
    else if(index!==3)rockSpire(g,x+dx,z+dz,.24,1.81,1.3+j*.43,1.51,j,rocks);
  }
}
export function curvedTank(g,atlas,index,side,z,dz){
  const h=[7.6,5.7,5.82,4.88,6.2,4.85][index],length=dz*1.10,bend=[2.8,2,1.5,3.4,2.6,2.2][index];
  const fac=u=>3.94+bend*.46*u*u+.52*Math.sin(u*Math.PI+.3*index)*Math.abs(u);
  const front=[],rear=[];
  for(let j=0;j<=10;j++){
    const u=(j-5)/5;front.push([side*fac(u),z+u*length]);
    rear.push([side*(13.96+.38*Math.cos(u*2.2+index*.4)),z+u*(length-.72)]);
  }
  const backing=tankLandscape(atlas,index),floor=waterLight(atlas,false),top=waterLight(atlas,true);
  const metal=['#173c48','#254b50','#264552','#433850','#324d44','#413f4c'][index];
  for(let j=1;j<front.length;j++){
    const [fx,fz]=front[j-1],[gx,gz]=front[j],[bx,bz]=rear[j-1],[cx,cz]=rear[j];
    for(let k=0;k<4;k++){
      const a=k/4,b=(k+1)/4,edge=(x,z,xx,zz,t)=>[x+(xx-x)*t,.28,z+(zz-z)*t];
      const surface=[edge(fx,fz,bx,bz,a),edge(gx,gz,cx,cz,a),edge(gx,gz,cx,cz,b),edge(fx,fz,bx,bz,b)];
      const coords=[[a,(j-1)/10],[a,j/10],[b,j/10],[b,(j-1)/10]];
      textured(g,surface,floor,coords,-1);
      textured(g,surface.map(([x,,z])=>[x,h,z]),top,coords,-2);
    }
    textured(g,[[bx,h+.28,bz],[cx,h+.28,cz],[cx,.25,cz],[bx,.25,bz]],backing,[[(j-1)/10,0],[j/10,0],[j/10,1],[(j-1)/10,1]],-4);
    const panel=[front[j-1],front[j]];
    band(g,panel,.06,.52,metal);band(g,panel,.52,.61,'#a39478');band(g,panel,h-.25,h+.25,metal);
    band(g,panel,h-.27,h-.23,'#9bc8c5',glow);
    band(g,panel,.62,h-.28,index===3?'rgba(151,120,191,.075)':'rgba(73,170,175,.072)');
    if(j%3===0){beam(g,[gx,.57,gz],[gx,h-.26,gz],.045,'#729a94',4);}
    const near=Math.min(Math.abs(fx),Math.abs(gx)),far=14.4;
    g.block(side*(near+far)*.5,(fz+gz)*.5,far-near,Math.abs(gz-fz)+.015);
  }
  for(const i of [0,10]){
    // The sightline through a deep bow window meets its two returns before
    // it meets the rear wall. Carry the underwater habitat around both ends.
    const [ax,az]=front[i],[bx,bz]=rear[i];
    for(let j=0;j<6;j++){
      const u=j/6,v=(j+1)/6,x=ax+(bx-ax)*u,z0=az+(bz-az)*u,xx=ax+(bx-ax)*v,zz=az+(bz-az)*v;
      textured(g,[[x,h,z0],[xx,h,zz],[xx,.26,zz],[x,.26,z0]],backing,[[1-u,0],[1-v,0],[1-v,1],[1-u,1]],0,false);
      const edge=[[x,z0],[xx,zz]];
      band(g,edge,.02,.59,metal);band(g,edge,.57,.63,'#b29b79');band(g,edge,h-.24,h+.22,metal);
      if(j%2===0)beam(g,[x,.6,z0],[x,h-.24,z0],.059,'#6e9697',4);
    }
  }
  tankGarden(g,side*10.4,z,index,.83);
  // Offset a rock crest or kelp canopy against the back wall to make the
  // three depth layers readable through the panoramic acrylic.
  if(index===0||index===2)rockSpire(g,side*11.2,z+3,.3,1.9,3.2,1.6,index,['#497179','#58828a','#699496']);
  if(index===1||index===4)for(let i=0;i<3;i++)kelp(g,side*(11.3+i*.58),z-4.2+i*2.7,4.7+.30*i,i);
  if(index===1){
    for(const [u,v,h] of [[9.4,-3.7,2.1],[10.7,3.7,2.55],[11.3,.7,2.35]]){
      rockSpire(g,side*u,z+v,.28,1.50,.88,1.21,2,['#737c74','#81857c','#81908a']);
      seaFan(g,side*u,.69,z+v,h,side,'#d58b84');coralShelf(g,side*(u+1.45),z+v-.36,1.68);
    }
  }
  if(index===3)for(let i=0;i<6;i++){const x=side*(16+.6*(i%2)),zz=z-7+i*2.5;
    beam(g,[x,.5,zz],[x,h-.45,zz],.07,i%2?'#866f9e':'#688eab',6);}
  if(index===5){rockSpire(g,side*13.8,z+2,.27,1.26,2.8,1.35,1,['#755e59','#796761','#897267']);rockSpire(g,side*17.7,z+2,.27,1.43,2.6,1.33,2,['#897267','#7b645c','#846963']);beam(g,[side*13.8,2.67,z+2],[side*18.0,2.43,z+2.2],.60,'#816e64',6);}
}

// Terrain and light sit inside each glazing line. The rear of the habitat
// provides the silhouette while the moving animals occupy the foreground.
export function galleryHabitat(g,f,side,biome){
  const at=(u,v)=>f.at(side*u,v);
  if(['reef','kelp','deep','rescue'].includes(biome)){
    const p=at(10.6,0);tankGarden(g,p.x,p.z,({reef:1,kelp:4,deep:5,rescue:2})[biome],.64);
  }
  if(biome==='estuary'){
    for(const v of [-2.6,1.7]){
      const p=at(11.5,v);
      for(let j=0;j<5;j++){
        const a=j*1.62,dx=Math.cos(a),dz=Math.sin(a);
        beam(g,[p.x,4.15,p.z],[p.x+.51*dx,1.75,p.z+.62*dz],.18,'#807258');
        beam(g,[p.x+.51*dx,1.75,p.z+.62*dz],[p.x+1.63*dx,.17,p.z+1.96*dz],.11,'#786851');
      }
    }
  }else if(biome==='polar'){
    for(let j=0;j<4;j++){
      const p=at(10.9+j%2*1.30,-3.4+j*2.09);
      rockSpire(g,p.x,p.z,.12,1.25+j*.16,1.75+j%3*.76,1.19,j,['#c3e3e4','#add5dc','#92bfcc']);
    }
  }else if(biome==='jelly'){
    for(let i=0;i<3;i++){
      const p=at(8.55+i%2*1.5,-3.15+i*3.1),rim=ellipse(p.x,p.z,1.03,1.03,14);
      band(g,rim,.14,.37,'#4d4767');band(g,rim,.37,4.45,'rgba(168,105,190,.08)');
      for(const y of [.40,4.39])band(g,rim,y,y+.055,'#d5a8dc',glow);
    }
  }else if(biome==='deep'){
    const p=at(12.1,-2.45);
    for(let j=0;j<3;j++){
      const h=1.92+j*.64;
      g.tube(p.x+.37*j,.1,p.z+.62*j,.28+j*.045,h,'#594859',7);
      g.tube(p.x+.37*j,h+.1,p.z+.62*j,.29+j*.045,.08,'#cc9877',7,true);
    }
  }
}

export function aquariumWalk(scene,gate){
  const [sharks,reef]=scene.nodes;
  function viewingStop(x,z,zone,label,message,focus){
    const stop={x,z,y:1.32,zone,kind:'exhibit',label,message,focus};
    scene.nodes.push(stop);return stop;
  }
  const whale=viewingStop(.3,8.4,'Migration Atrium','Look up at the humpback skeleton',
    'The whole rib cage hangs above the entrance compass. Follow the spine toward the fork of the jaw.',{x:-1.1,y:4.61,z:5.7});
  const column=viewingStop(-.25,4.1,'Silver Current','Watch the sardine column',
    'Circle the round window as the silver school banks through the current.',{x:-2.75,y:2.16,z:4.1});
  const tunnel=viewingStop(.15,-6.8,'Predator Tunnel','Watch the overhead crossing',
    'Hammerheads cross above the acrylic ribs while rays glide against the rippled surface.',{x:.4,y:7.22,z:-5.1});
  scene.tour=[scene.spawn,whale,column,sharks,reef,tunnel,gate];
  scene.walkPaths=[scene.tour,[whale,{x:1.65,z:4.5},reef],[sharks,{x:-2.05,z:-6.5},tunnel]];
}
