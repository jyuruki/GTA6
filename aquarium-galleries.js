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
  const site=(x,y,z)=>[x*.88-z*.47,y+4.0,39.2+x*.47+z*.88];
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
  for(const x of [-4.8,-.2,3.7])beam(g,site(x,1.05,0),site(x,6.58,0),.019,'#698280',4);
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
function rippleCeiling(g){
  const colors=['#1f353e','#243f48','#294852','#365961'];
  for(let z=-53;z<54;z+=5.3){
    for(let i=0;i<8;i++){
      const x=-39+i*9.75,u=x+9.75;
      const y=t=>8.7+2.8*Math.cos(Math.PI*t/82)+.40*Math.sin(z*.136+t*.07);
      g.face([[x,y(x),z],[u,y(u),z],[u,y(u)+.16,z+4.97],[x,y(x)+.16,z+4.97]],colors[(i+Math.floor((z+54)/8))%4],shell(20));
      if(i%2===0)g.face([[x,y(x)-.02,z],[u,y(u)-.02,z],[u,y(u)-.02,z+.095],[x,y(x)-.02,z+.095]],'#c4b991',{...shell(6),emit:true});
    }
  }
}
export function oceanAtrium(g,atlas,anim){
  g.floor(0,0,78,108,0,'#546768',shell(900));
  const stream=[[0,53],[0,48],[1.3,43],[2.7,38],[2.9,33],[1.6,27],[-1,21],[-2,15],[-.8,9],[1,3],[2.1,-4],[1.2,-11],[-1.8,-19],[-2.4,-26],[-1,-32],[1,-40],[0,-52]];
  inlayRoute(g,stream,8.9,'#7d8982',.025,18);inlayRoute(g,stream,8.55,'#688081',.031,14);
  const brass=stream.map(([x,z])=>[x-3.5,z]);inlayRoute(g,brass,.066,'#c8b990');
  for(const [x,z,rx,rz] of [[-2.7,34.4,7.2,5.2],[2.5,0,7.8,8.1],[0,-28,7.6,5.9]])floorInlay(g,[x,z],rx,rz,.10,'#c0b28d');
  for(let side of [-1,1]){
    g.wall(side*39,5.5,0,.22,11,108,'#193541');
    g.wall(side*21.25,5.5,54,35.5,11,.23,'#254955');
    g.wall(side*21.25,5.5,-54,35.5,11,.23,'#254955');
    for(let z=-47;z<52;z+=12){g.box(side*38.77,2.24,z,.16,4.1,.38,'#547977');}
  }
  floorInlay(g,[0,47.2],3.42,3.42,.10,'#d6bd88');
  floorInlay(g,[0,47.2],2.99,2.99,.045,'#cfbf9f');
  for(let j=0;j<16;j++){
    const a=j*tau/16,r=j%4===0?2.86:j%2===0?1.95:1.23;
    const tip=[r*Math.sin(a),.054,47.2+r*Math.cos(a)];
    for(const side of [-1,1])g.face([[0,.054,47.2],tip,[.37*Math.sin(a+side*.81),.054,47.2+.37*Math.cos(a+side*.81)]],side===1?'#d7c08d':'#425f63',shell(3));
  }
  for(const side of [-1,1]){
    const x=side*6.5,z=47.2;
    for(let j=0;j<4;j++)g.box(x+.13*j,.57,z,.11,.12,3.35,'#ae8964');
    for(const v of [-1.09,1.09])g.box(x+.21,.28,z+v,.47,.50,.15,'#33505a');
    g.block(x+.21,z,.65,3.35);
    const sign=signage(atlas,side<0?'Blue Current':'Ocean Passage',side<0?'AQUARIUM  /  VISITOR HALL':'SHARKS   •   RAYS   •   REEF',true,'#ceae77');
    g.box(side*8.55,1.49,45.6,3.26,2.85,.33,'#785d47');g.plaque(side*8.55,1.66,45.78,3.09,1.6,sign);
    for(let j=0;j<7;j++)g.box(side*8.55-1.43+j*.47,.58,45.78,.13,.55,.09,'#aa8a64');
    g.block(side*8.55,45.6,3.26,.33);
  }
  rippleCeiling(g);whaleSkeleton(g);lantern(g,-2.75,34.4,4.1,'sardine',atlas,anim);
  // A small specimen card sits beside the sculpture. The entry sightline is open.
  g.box(-5.7,.72,39.2,1.36,.12,.58,'#27525a');
  g.plaque(-5.7,1.12,39.50,1.48,.72,signage(atlas,'Humpback whale','SUSPENDED SKELETON',true,'#e4c38b'));
  for(const x of [-6.27,-5.13])g.tube(x,0,39.2,.045,.74,'#697e77',5);
  // Scale of the migration arch reads at the street entrance and on the return walk.
  for(const side of [-1,1]){
    const pts=Array.from({length:10},(_,i)=>{const a=i*Math.PI/18;return [side*(3.4+5.7*Math.cos(a)),.12+7.15*Math.sin(a),44.6+.6*Math.sin(a)];});
    for(let i=1;i<pts.length;i++)beam(g,pts[i-1],pts[i],.13,'#ad9770',7);
  }
  // The acrylic tube is submerged under a common overhead water chamber.
  // The surface and the deep-blue returns enclose the animals above the arch.
  const roof=waterLight(atlas,true),pelagic=tankLandscape(atlas,0);
  for(let j=0;j<6;j++)for(let k=0;k<4;k++){
    const a=k/4,b=(k+1)/4,c=j/6,d=(j+1)/6,x=-9+18*a,u=-9+18*b,z=-12+25*c,v=-12+25*d;
    g.face([[x,9.24,z],[u,9.24,z],[u,9.24,v],[x,9.24,v]],'#286479',shell(1));
    textured(g,[[x,9.21,z],[u,9.21,z],[u,9.21,v],[x,9.21,v]],roof,[[a,c],[b,c],[b,d],[a,d]],0);
  }
  for(const side of [-1,1])for(let j=0;j<5;j++){
    const a=j/5,b=(j+1)/5,z=-12+25*a,w=-12+25*b,x=side*9;
    textured(g,[[x,9.24,z],[x,9.24,w],[x,4.88,w],[x,4.88,z]],pelagic,[[a,0],[b,0],[b,.73],[a,.73]]);
  }
  const archX=[-6.4,-6.12,-5.04,-3.35,0,3.35,5.04,6.12,6.4],archY=[.47,2.6,4.64,5.87,6.47,5.87,4.64,2.6,.47];
  for(let k=0;k<8;k++){
    const a=archX[k],b=archX[k+1],c=archY[k],d=archY[k+1];
    g.face([[a,c,-11.5],[b,d,-11.5],[b,d,12.1],[a,c,12.1]],'rgba(71,163,179,.16)');
    for(const z of [-11.5,-3.6,4.15,12.1])g.face([[a,c-.025,z-.095],[b,d-.025,z-.095],[b,d-.025,z+.095],[a,c-.025,z+.095]],'#72999d');
  }
  for(let j=0;j<5;j++)anim.push(placeAnimal(g,j%3===0?'ray':'hammerhead',{x:(j%3-1)*2.62,z:-8+3.9*j,y:7.10+.27*(j%2),scale:j%3===0?1.25:1.16,rx:1.70,rz:2.5,phase:j*1.14,bob:.16,speed:.22}));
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
  const fac=u=>6.99+bend*u*u+1.05*Math.sin(u*Math.PI+.3*index)*Math.abs(u);
  const front=[],rear=[];
  for(let j=0;j<=10;j++){
    const u=(j-5)/5;front.push([side*fac(u),z+u*length]);
    rear.push([side*(29.3+1.5*Math.cos(u*2.2+index*.4)),z+u*(length-.72)]);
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
    const near=Math.min(Math.abs(fx),Math.abs(gx)),far=30.8;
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
  tankGarden(g,side*18,z,index,1.45);
  // Offset a rock crest or kelp canopy against the back wall to make the
  // three depth layers readable through the panoramic acrylic.
  if(index===0||index===2)rockSpire(g,side*23,z+3,.3,3.7,4.4,3.1,index,['#497179','#58828a','#699496']);
  if(index===1||index===4)for(let i=0;i<3;i++)kelp(g,side*(21+i*.76),z-4.2+i*2.7,4.7+.30*i,i);
  if(index===1){
    for(const [u,v,h] of [[15.4,-4.7,2.60],[19.2,4.5,3.15],[22.8,1.6,2.77]]){
      rockSpire(g,side*u,z+v,.28,1.50,.88,1.21,2,['#737c74','#81857c','#81908a']);
      seaFan(g,side*u,.69,z+v,h,side,'#d58b84');coralShelf(g,side*(u+1.45),z+v-.36,1.68);
    }
  }
  if(index===3)for(let i=0;i<6;i++){const x=side*(16+.6*(i%2)),zz=z-7+i*2.5;
    beam(g,[x,.5,zz],[x,h-.45,zz],.07,i%2?'#866f9e':'#688eab',6);}
  if(index===5){rockSpire(g,side*13.8,z+2,.27,1.26,2.8,1.35,1,['#755e59','#796761','#897267']);rockSpire(g,side*17.7,z+2,.27,1.43,2.6,1.33,2,['#897267','#7b645c','#846963']);beam(g,[side*13.8,2.67,z+2],[side*18.0,2.43,z+2.2],.60,'#816e64',6);}
}

// Bodies of water have different banks and silhouettes even between exhibits.
// This scenery occupies the closed islands formed by the promenade.
export function galleryBank(g,x,z,r,seed,biome){
  const deep=biome==='deep',ice=biome==='polar',warm=['kelp','estuary','reef','rescue'].includes(biome);
  const palette=ice?['#b5d5d7','#cbdcda','#83b1c0','#96c4c8']:deep?['#4e586a','#39495c','#6f6279']:warm?['#587368','#647f73','#809380']:['#5b7380','#687d86','#87918c'];
  const h=(ice?7.5:deep?6.8:4.5)*(.65+seed*.65);
  rockSpire(g,x,z,.08,r*.82,h,r*.65,Math.round(seed*17),palette);
  if(biome==='kelp'||biome==='estuary'){kelp(g,x-r*.29,z+r*.31,h+1.5,seed*8);}
  if(biome==='reef')for(let i=0;i<3;i++)coral(g,x-r*.32+i*1.61,z+r*.39,1.75+.36*i,['#bd7663','#cda873','#b390a0'][i]);
  if(deep){for(let j=0;j<3;j++)g.tube(x+j*.6,0,z+.57,.39-j*.05,h+.8+j*.72,'#65596a',6);}
}

const themeStyles={
  shore:['#3a585e','#aa9e84','#d2b687',0],estuary:['#244e48','#8b7056','#d3ac74',4],reef:['#155268','#84655a','#e7b187',1],
  kelp:['#355446','#755e48','#e0b973',4],ocean:['#163b56','#44647a','#93cfd6',0],polar:['#507985','#acc2c3','#e5f2e3',2],
  jelly:['#352e4d','#735471','#e1abd6',3],deep:['#212d40','#58434c','#df955e',3],rescue:['#52756f','#9f9772','#ece3b2',2],lab:['#314958','#667d83','#d4b175',0]
};
function vertical(g,a,b,low,high,color,opt){
  g.face([[a.x,low,a.z],[b.x,low,b.z],[b.x,high,b.z],[a.x,high,a.z]],color,opt);
}
function wallProjection(walk,i,side,offset){
  const left=walk[Math.max(0,i-1)],right=walk[Math.min(walk.length-1,i+1)],p=walk[i];
  const dx=right.x-left.x,dz=right.z-left.z,d=Math.hypot(dx,dz)||1;
  return {x:p.x+side*offset*dz/d,z:p.z-side*offset*dx/d};
}
function imageBay(g,left,right,img){
  // Keep affine textures short. A single broad quad warps under oblique phone views.
  const q=t=>({x:left.x+(right.x-left.x)*t,z:left.z+(right.z-left.z)*t});
  for(let k=0;k<3;k++){
    const u=k/3,v=(k+1)/3,a=q(u),b=q(v);
    textured(g,[[a.x,4.47,a.z],[b.x,4.47,b.z],[b.x,1.06,b.z],[a.x,1.06,a.z]],img,[[u,0],[v,0],[v,1],[u,1]],-.3);
  }
}
export function galleryCorridor(g,atlas,walk,i,side,width,biome,index){
  const palette=themeStyles[biome],reach=width+.48;
  const a=wallProjection(walk,i-1,side,reach),b=wallProjection(walk,i,side,reach);
  const length=Math.hypot(b.x-a.x,b.z-a.z);if(length<1)return;
  const mid=(t,y)=>[a.x+(b.x-a.x)*t,y,a.z+(b.z-a.z)*t];
  const height=biome==='ocean'||biome==='kelp'?9.4:biome==='polar'?7.6:6.6;
  const bay=(Math.floor((i+index)/3)%3===1);
  if(bay){
    vertical(g,a,b,.03,1.06,palette[0]);imageBay(g,a,b,tankLandscape(atlas,palette[3]));
    vertical(g,a,b,4.47,height,palette[0]);
    vertical(g,a,b,.97,1.04,palette[2],glow);vertical(g,a,b,4.49,4.59,palette[1]);
  }else{
    vertical(g,a,b,0,height,palette[0]);
    // A family of curved, stave-lined walls with an illuminated datum.
    const out=wallProjection(walk,i,side,reach-.073),start=wallProjection(walk,i-1,side,reach-.073);
    vertical(g,start,out,.12,.81,palette[1]);vertical(g,start,out,.86,.90,palette[2],glow);
    const finCount=Math.ceil(length/2.4);
    for(let k=0;k<finCount;k++){
      const t=(k+.34)/finCount,lo=mid(t,1.13),hi=mid(t+.032,4.76),p=mid(t+.026,1.13),q=mid(t,4.76);
      g.face([lo,p,hi,q],palette[1],glow);
    }
  }
  if((i+index)%4===0){
    const p=mid(.75,height-.18),deep=wallProjection(walk,i,side,.85);
    g.face([p,[p[0],p[1]-.19,p[2]],[deep.x,height-.49,deep.z],[deep.x,height-.23,deep.z]],palette[1]);
  }
}

export function galleryFeature(g,atlas,f,biome,region,k){
  const point=(u,y,v)=>f.p(u,y,v),at=(u,v)=>f.at(u,v);
  const pole=(a,b,r,c,n=5)=>beam(g,point(...a),point(...b),r,c,n);
  const palette=themeStyles[biome],start=6.1;
  if(['shore','estuary','reef','kelp','deep','polar'].includes(biome)){
    const glazed=['reef','kelp','deep'].includes(biome),high=glazed?(biome==='kelp'?7:5.5):1.27;
    const edge=[[6.6,-6.5],[5.84,-4.1],[5.56,.15],[5.98,4.4],[6.76,6.35],[11.63,6.3],[12.8,3.9],[12.8,-4.5],[11.3,-6.5],[6.6,-6.5]];
    const foot=edge.map(([x,z])=>{const p=at(x,z);return [p.x,p.z];});
    band(g,foot,.08,.49,palette[0]);band(g,foot,.49,.55,palette[2]);
    band(g,foot,.55,high-.13,glazed?'rgba(80,165,170,.12)':'rgba(121,176,174,.16)');
    band(g,foot,high-.13,high,palette[1]);
    const y=glazed?.07:.94;
    g.face(edge.slice(0,-1).map(([u,v])=>point(u,y,v)),glazed?'#8c9d83':'rgba(81,157,166,.54)',glazed?shell(1):{});
    if(glazed){
      const image=tankLandscape(atlas,palette[3]);
      for(let j=0;j<3;j++){const a=j/3,b=(j+1)/3,z=-6.0+a*12,w=-6.0+b*12;
        textured(g,[point(12.6,high,z),point(12.6,high,w),point(12.6,.10,w),point(12.6,.10,z)],image,[[a,0],[b,0],[b,1],[a,1]]);
      }
    }
  }
  if(biome==='estuary'){
    // Root arches divide the brackish tank into shallow illuminated channels.
    for(let j=0;j<3;j++){
      const u=start+1+j*.91,v=-3+j*3.2;
      pole([u,2.38,v],[u+.34,4.52,v-.42],.32,'#716957',7);
      for(let n=0;n<4;n++){
        const s=n%2?1:-1,m=n<2?1:-1;
        pole([u,2.75,v],[u+s*.80,1.69,v+m*.82],.18,'#897760');
        pole([u+s*.80,1.69,v+m*.82],[u+s*1.55,.16,v+m*1.6],.11,'#695747');
      }
    }
    if(region==='delta'){for(let j=0;j<4;j++){const p=at(6.8+j*.74,-4.7);g.tube(p.x,.17,p.z,.21,2.9-j*.35,'#b49e71',6);}}
  }else if(biome==='reef'||biome==='kelp'){
    for(let j=0;j<5;j++){
      const p=at(7.6+(j%2)*.96,-3.8+j*1.9);
      if(biome==='kelp')kelp(g,p.x,p.z,4.3+(j%3)*.94,j+k);
      else{
        coral(g,p.x,p.z,1.36+(j%3)*.36,['#c67d68','#d5ab74','#b9819c'][j%3]);
        if(j%2===0)seaFan(g,p.x,.26,p.z,2.66,j,'#d99586');else coralShelf(g,p.x,p.z,1.58);
        for(let n=0;n<3;n++){g.tube(p.x+n*.08,.29+n*.35,p.z+.22,.63+.17*n,.11,['#a88699','#b48c91','#c8a38f'][n],9);}
      }
    }
  }else if(biome==='polar'||biome==='deep'||biome==='shore'){
    const colors=biome==='polar'?['#c3e3e4','#add5dc','#80acbf']:biome==='deep'?['#5d5668','#665266','#514754']:['#71837e','#76847f','#899288'];
    for(let j=0;j<4;j++){const p=at(7.45+(j%2)*1.5,-3.9+j*2.35);
      rockSpire(g,p.x,p.z,.12,1.22+j*.13,(biome==='polar'?3.9:2.1)+Math.sin(j+k)*.67,1.44,j,colors);
      if(biome==='deep'){g.tube(p.x,.86,p.z,.48,3.6+j*.25,'#665462',7);g.tube(p.x,4.40+j*.25,p.z,.54,.10,'#e59a73',7,true);}
    }
  }else if(biome==='jelly'){
    for(let j=0;j<3;j++){
      const p=at(7.8,-3.3+3.3*j),rings=ellipse(p.x,p.z,1.10,1.10,12);
      band(g,rings,.12,.76,'#423b53');band(g,rings,.78,3.91,'rgba(132,104,179,.21)');band(g,rings,3.94,4.13,palette[2],glow);
      for(let n=0;n<3;n++){const x=p.x+Math.cos(n*2.4)*.46,z=p.z+Math.sin(n*2.4)*.46,y=1.24+n*.80;
        const rim=ellipse(x,z,.34,.32,7);
        for(let i=1;i<rim.length;i++)g.face([[rim[i-1][0],y,rim[i-1][1]],[rim[i][0],y,rim[i][1]],[x,y+.24,z]],'#d4aacb',glow);
        for(let i=0;i<3;i++)beam(g,[x+.15*i-.12,y,z],[x+.12*i-.06,y-.41,z+.06],.022,'#bf92bf',4);
      }
    }
  }else if(biome==='ocean'){
    // A tiered public theatre faces the panorama. Its seats sit against the
    // exhibit-bank edge; the central aisle continues past each seating bay.
    for(let j=0;j<3;j++){
      const u=6.4+j*.87,y=.27+j*.24;
      g.face([point(u,y,-4.95),point(u+.85,y,-4.95),point(u+.85,y,4.95),point(u,y,4.95)],palette[1]);
      vertical(g,at(u,-4.95),at(u,4.95),.03,y,palette[0]);
      for(let n=0;n<6;n++){const v=-4+n*1.55;pole([u+.59,y+.15,v-.45],[u+.59,y+.15,v+.45],.15,'#a08b68');}
    }
  }else if(biome==='rescue'||biome==='lab'){
    for(let j=0;j<3;j++){
      const p=at(7.63,-3.45+j*2.73);
      band(g,ellipse(p.x,p.z,1.2,1.06,13),.12,1.21,'#9baaa5');
      g.tube(p.x,1.20,p.z,1.14,.035,'#71afb0',13,true);
      pole([8.23,1.32,-3.45+j*2.73],[8.23,2.19,-3.45+j*2.73],.085,'#d0c5ab');
    }
    for(const u of [6.64,8.34])pole([u,3.0,-4.6],[u,3.0,4.6],.095,'#c7a968',6);
  }
}

// The public walk follows the inlay from the entrance compass to the predator
// tunnel. The two side promenades give visitors a way around each pair of tanks.
export function aquariumWalk(scene){
  const [sharks,reef,rays,jellies,turtles,octopus]=scene.nodes;
  const point=(x,z)=>({x,z});
  function viewingStop(x,z,zone,label,message,focus){
    const stop={x,z,y:1.32,zone,kind:'exhibit',label,message,focus};
    scene.nodes.push(stop);return stop;
  }
  const whale=viewingStop(1.1,45.8,'Migration Atrium','Look up at the humpback skeleton',
    'Look along the hanging spine toward the fork of the jaw. The flipper bones fan out just below the rib cage.',
    {x:-1.1,y:4.61,z:39.1});
  const column=viewingStop(.53,35.6,'Silver Current','Watch the sardine column',
    'Circle the round window to see the silver school from the other side. Each fish flashes briefly as it turns broadside to the light.',
    {x:-2.75,y:2.16,z:34.4});
  const overhead=viewingStop(1.3,8.9,'Predator Tunnel','Watch the overhead crossing',
    'Follow the acrylic overhead. Hammerheads pass over the ribs while the rays glide nearer the surface, their wings silhouetted against the light.',
    {x:.4,y:7.22,z:.8});
  const [north,reefGate,polarGate,west,east]=scene.gates;
  const southFork=point(1.6,42.5),middleFork=point(-1.9,13.5),northFork=point(1.3,-13.5);
  const promenade=[{...scene.spawn,name:'Main entrance'},whale,southFork,column,point(.6,31.4),
    sharks,point(-2.25,26.8),point(1.5,26.25),reef,point(3.5,23.6),point(.7,19.7),middleFork,
    overhead,jellies,point(1.9,0),point(-1.35,-.88),rays,point(-2.8,-4.9),northFork,turtles,
    point(-1.55,-28.8),point(1.6,-29.4),octopus,point(2.8,-32.7),point(.7,-36.4),north];
  scene.tour=promenade;
  const westEnd=point(-34.1,41.15),eastEnd=point(33.8,41.6),westNorth=point(-33.9,-40.9),eastNorth=point(34.45,-41);
  scene.walkPaths=[
    promenade,
    [southFork,reefGate,point(-12.5,41.7),westEnd,point(-36.85,36.6),point(-37.3,30.9),point(-34.0,23.7),west,
      point(-32.55,6.7),point(-32.5,2.3),point(-35.1,-8.4),point(-34.4,-13.5),point(-37.15,-22.7),point(-34,-27),westNorth,point(-15.5,-41.45),north],
    [southFork,polarGate,point(11.5,41.8),eastEnd,point(36.9,36.1),point(37.25,31),point(34.15,23.4),point(34.2,13.5),
      point(32.5,6.2),point(32.5,2.1),point(34.1,-7.3),east,point(36.7,-18.3),point(37.25,-23),point(34.15,-28.8),eastNorth,point(15,-41.35),north],
    [west,point(-20,13.55),point(-9.2,13.6),middleFork,point(9.8,13.35),point(20.3,13.3),point(34.2,13.5)],
    [point(-34.4,-13.5),point(-20.3,-13.6),point(-9.3,-13.65),northFork,point(13.3,-13.5),east]
  ];
  scene.landmarks=scene.nodes.map(n=>({name:n.zone,x:n.x,z:n.z}));
}
