import {galleryBank} from './aquarium-galleries.js';
import {segmentDistance} from './wildlife-trails.js';
import {tree,rock,sprig,coral,signage,tankLandscape,waterLight,wildlifeTextures,rememberTexture} from './wildlife-venues.js';

const tau=2*Math.PI;
const forest=['#507e5a','#779767','#3f7355'],grass=['#70874e','#84934d','#979856'],pine=['#4f7365','#658779','#3e6558'];
const palettes={
  swamp:['#729474','#9fb39b','#907c5e','#70958e'],aviary:['#75a478','#b6bc8a','#7d7253','#8fb6a5'],
  plain:['#acb274','#d2bb8a','#a1835b','#a6aa70'],kopje:['#a9a470','#bb9d80','#877b72','#a3937c'],
  forest:['#5c8967','#a4ad81','#6b7155','#527e69'],alpine:['#8d9e8c','#b0ac9a','#79878a','#829bba'],
  monsoon:['#658d68','#aca77d','#706d4f','#5d8e82'],amazon:['#578567','#c0ae83','#6c7153','#6f9390'],
  island:['#99b38c','#ddd0a0','#8c8c72','#86b6a7'],clinic:['#8fa27b','#c9b792','#8b7965','#9fb1a3'],
  shore:['#3e5662','#a7b6ab','#426575','#83b3b2'],estuary:['#415f60','#adad90','#4b6f68','#91b5a7'],
  reef:['#465b68','#a1c2b9','#456675','#76c4c8'],kelp:['#3f5b55','#9fae93','#61796b','#8faf82'],
  ocean:['#2d445b','#939fa8','#3e5b70','#5aabc0'],polar:['#6d8999','#c6d9db','#92a9b1','#b2e2df'],
  jelly:['#443853','#837e94','#564a66','#c3a0c7'],deep:['#26323e','#777f85','#425563','#759bab'],
  rescue:['#57777b','#bcc2ad','#607e7a','#a9c6b5'],lab:['#445b67','#abb7b8','#5b747b','#8fc0c5']
};
export function settings(biome){return palettes[biome];}
export function basis(a,b,origin=a){
  const d=Math.hypot(b.x-a.x,b.z-a.z)||1,fx=(b.x-a.x)/d,fz=(b.z-a.z)/d;
  return {o:origin,fx,fz,p:(u,y,v)=>[origin.x+fz*u+fx*v,y,origin.z-fx*u+fz*v],at:(u,v)=>({x:origin.x+fz*u+fx*v,z:origin.z-fx*u+fz*v})};
}
function face(g,frame,pts,col,opt){g.face(pts.map(([u,y,v])=>frame.p(u,y,v)),col,opt);}
function box(g,f,u,y,v,w,h,d,col,opt){
  const q=(a,b,c)=>[u+a*w/2,y+b*h/2,v+c*d/2];
  for(const sides of [[q(-1,-1,-1),q(-1,1,-1),q(1,1,-1),q(1,-1,-1)],[q(1,-1,-1),q(1,1,-1),q(1,1,1),q(1,-1,1)],
    [q(1,-1,1),q(1,1,1),q(-1,1,1),q(-1,-1,1)],[q(-1,-1,1),q(-1,1,1),q(-1,1,-1),q(-1,-1,-1)],
    [q(-1,1,-1),q(-1,1,1),q(1,1,1),q(1,1,-1)]])face(g,f,sides,col,opt);
}
export function panorama(atlas,biome,sea){
  const skyCache=wildlifeTextures(atlas),key='panorama-'+biome;
  if(skyCache.has(key))return skyCache.get(key);
  const palette=settings(biome),img=atlas(1040,440,(c,w,h)=>{
    const gr=c.createLinearGradient(0,0,0,h);
    gr.addColorStop(0,sea?'#213c4d':biome==='alpine'?'#6a9cbd':'#78a9ae');gr.addColorStop(.50,sea?palette[2]:'#d2d7bd');gr.addColorStop(1,palette[0]);
    c.fillStyle=gr;c.fillRect(0,0,w,h);
    let seed=713;for(const letter of biome)seed=seed*7+letter.charCodeAt(0);
    const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let j=0;j<3;j++){
      c.fillStyle=sea?['#496470',palette[2],palette[0]][j]:['#9bb198','#889f87',palette[0]][j];
      const y=227+j*14,peak=biome==='alpine'?73:biome==='kopje'?51:sea?20:25;
      c.beginPath();c.moveTo(0,h);for(let x=0;x<w+10;x+=8)c.lineTo(x,y-peak*Math.max(0,Math.sin(x*.024+j*.81)+.30*Math.sin(x*.082+j))-(j+1)*2*r());c.lineTo(w,h);c.fill();
    }
    if(!sea){c.fillStyle='#e8e9cf';for(let i=0;i<11;i++){const x=r()*w,y=55+r()*75;c.beginPath();c.ellipse(x,y,r()*44+19,r()*5+4,0,0,tau);c.fill();}}
  });return rememberTexture(skyCache,key,img);
}
const shell=order=>({shell:true,order});
function disc(g,p,r,y,col,order=2,n=12){
  g.face(Array.from({length:n},(_,i)=>[p.x+r*Math.cos(-i*tau/n),y,p.z+r*Math.sin(-i*tau/n)]),col,shell(order));
}
export function paths(g,plan,biome,sea,halfWidth){
  const [l,r,n,s]=plan.bounds,pal=settings(biome);
  // Short ground tiles remain inside the painter's visibility window.
  for(let z=n-8;z<s+8;z+=39)for(let x=l-8;x<r+8;x+=39)g.floor(x+19.5,z+19.5,39.02,39.02,0,pal[0],shell(550));
  for(const [routeIndex,route] of plan.paths.entries()){
    const w=halfWidth-(routeIndex?1.1:0);
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],f=basis(a,b),length=Math.hypot(b.x-a.x,b.z-a.z);
      const quad=(w,y,col,order)=>face(g,f,[[-w,y,-.3],[-w,y,length+.3],[w,y,length+.3],[w,y,-.3]],col,shell(order));
      quad(w+.42,.01,pal[2],21);quad(w,.026,pal[1],17);
      disc(g,a,w+.31,.012,pal[2],22,9);disc(g,a,w,.027,pal[1],16,9);
      if(sea){
        for(const side of [-1,1]){
          face(g,f,[[side*(w-.62),.032,0],[side*(w-.49),.032,0],[side*(w-.49),.032,length],[side*(w-.62),.032,length]],pal[3],shell(13));
        }
        const roof=biome==='kelp'||biome==='ocean'?9.4:biome==='polar'?7.6:6.6;
        face(g,f,[[-w-3.5,roof,-.8],[w+3.5,roof,-.8],[w+3.5,roof,length+.8],[-w-3.5,roof,length+.8]],pal[2],shell(5));
        for(const u of [-w+.45,w-.45]){
          face(g,f,[[u-.052,roof-.03,0],[u+.052,roof-.03,0],[u+.052,roof-.03,length],[u-.052,roof-.03,length]],'#c2dfce',{shell:true,emit:true,order:3});}
      }else if(['swamp','amazon','island'].includes(biome)&&i%7<3){
        for(let j=0;j<length;j+=2.5){
          face(g,f,[[-w,.033,j-.06],[-w,.033,j+.07],[w,.033,j+.07],[w,.033,j-.06]],'#998872',shell(13));}
      }
    }
  }
}
export function publicSign(g,atlas,f,name,sub,sea,accent,u=0,v=0,y=2.54,w=5.3){
  const img=signage(atlas,name,sub,sea,accent);
  box(g,f,u,y,v,w+.12,1.34,.16,sea?'#3f5f65':'#675c46');
  for(const side of [-1,1]){
    const z=v+side*.096;
    for(let i=0;i<3;i++){const a=i/3,b=(i+1)/3,A=u+side*(a-.5)*w,B=u+side*(b-.5)*w;
      face(g,f,[[A,y+.61,z],[B,y+.61,z],[B,y-.61,z],[A,y-.61,z]],'#ffffff',{tex:img,uv:[[a,0],[b,0],[b,1],[a,1]],emit:true,order:-.16});}
  }
}
export function arch(g,atlas,f,name,sea,biome,small=false){
  const p=settings(biome),w=small?3.65:4.15,h=small?3.9:5.85;
  if(sea){
    for(const s of [-1,1]){box(g,f,s*(w+.3),h+1.72,0,.085,3.4,.085,'#707f83');box(g,f,s*(w+.3),h-.14,0,.13,.76,.37,p[3]);}
    box(g,f,0,h+.035,0,w*2+1.08,.21,.44,p[2]);publicSign(g,atlas,f,name,'BLUE CURRENT AQUARIUM',true,p[3],0,0,h-.48,w*1.64);
    return;
  }
  for(const s of [-1,1]){const pos=f.at(s*(w+.7),0);g.block(pos.x,pos.z,.71,.71);box(g,f,s*(w+.7),h/2,0,.60,h,.71,p[2]);box(g,f,s*(w+.7),.51,0,1.03,1.02,1.06,p[0]);}
  box(g,f,0,h+.035,0,w*2+2.17,.31,.98,p[3]);publicSign(g,atlas,f,name,sea?'BLUE CURRENT AQUARIUM':'SUNDOWN WILDLIFE PARK',sea,p[3],0,0,h-.49,w*1.60);
}
function sculptureTree(g,x,z,size,biome){
  if(biome==='alpine'){
    g.tube(x,.02,z,.20*size,size*2.5,'#817565',6);
    for(let k=0;k<3;k++){
      const rad=size*(1.12-k*.22),y=size*(.80+k*.65);
      for(let i=0;i<7;i++){
        const a=i*tau/7,b=(i+1)*tau/7;
        g.face([[x+rad*Math.cos(a),y,z+rad*Math.sin(a)],[x+rad*Math.cos(b),y,z+rad*Math.sin(b)],[x,y+size*(1.55-k*.1),z]],pine[(i+k)%3]);}
    }
  }else if(['island','amazon','monsoon'].includes(biome)){
    const h=size*2.60;
    g.tube(x,.02,z,.16*size,h,'#887557',6);
    for(let i=0;i<8;i++){const a=i*2.399,dx=Math.cos(a),dz=Math.sin(a),r=size*(1.15+(i%3)*.18);
      g.face([[x,h,z],[x+dx*r*.47-dz*.27,h+.32*size,z+dz*r*.47+dx*.27],[x+dx*r,h-.53*size,z+dz*r],[x+dx*r*.45+dz*.29,h+.23*size,z+dz*r*.45-dx*.29]],forest[i%3]);}
  }else tree(g,x,z,size,['plain','kopje'].includes(biome)?grass:forest,['plain','kopje'].includes(biome));
}
export function trailEdge(g,f,side,biome,i,dense){
  const p=settings(biome),edge=side*(dense?7.15:8.25),at=f.at(edge,0);
  if(i%3===0||dense)sculptureTree(g,at.x,at.z,1.58+.18*(i%5),biome);
    else if(i%3===1)rock(g,at.x,at.z,1.4+.24*(i%4),.85+.22*(i%3),1.56,p[2]);
    else sprig(g,at.x,at.z,1.5+(i%3)*.19);
    if(i%6===1){box(g,f,side*5.90,.44,0,.64,.19,2.8,'#a28869');for(const v of [-.97,.97])box(g,f,side*5.90,.23,v,.42,.44,.18,'#716a53');}
    if(i%5===2){const q=f.at(side*9.3,5.4);sculptureTree(g,q.x,q.z,2.35,biome);}
}
function barrier(g,f,u1,v1,u2,v2,thickness){
  const a=f.at(u1,v1),b=f.at(u2,v2),len=Math.hypot(b.x-a.x,b.z-a.z);
  const steps=Math.max(1,Math.ceil(len/1.7));
  for(let i=0;i<steps;i++){
    const t=(i+.5)/steps;
    g.block(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,Math.abs(b.x-a.x)/steps+thickness,Math.abs(b.z-a.z)/steps+thickness);
  }
}
function ring(g,f,u,y,v,r,h,col){
  for(let i=0;i<12;i++){const a=tau*i/12,b=tau*(i+1)/12;
    face(g,f,[[u+r*Math.cos(a),y,v+r*Math.sin(a)],[u+r*Math.cos(b),y,v+r*Math.sin(b)],[u+r*Math.cos(b),y+h,v+r*Math.sin(b)],[u+r*Math.cos(a),y+h,v+r*Math.sin(a)]],col);}
}
export function pavilion(g,atlas,f,name,biome,sea,index){
  const pal=settings(biome),portal=/Tunnel|Vault|Arch|Dome|Grotto|Cave|Conservatory|Flight|Walk|Canopy|House|Lock/i.test(name);
  const crossing=/Bridge|Crossing|Causeway|Pier|Boardwalk|Dock|Landing|Weir/i.test(name);
  if(portal){
    const count=sea?7:5,w=4.79,h=sea?5.3:5.8,depth=sea?16:13;
    for(let j=0;j<=8;j++){
      const a=j*Math.PI/8,b=(j+1)*Math.PI/8;
      if(j===8)break;
      const left=[w*Math.cos(a),.25+h*Math.sin(a)],right=[w*Math.cos(b),.25+h*Math.sin(b)];
      face(g,f,[[...left,-depth/2],[...right,-depth/2],[...right,depth/2],[...left,depth/2]],sea?'rgba(95,180,188,.27)':'rgba(99,127,93,.14)');
      for(let k=0;k<count;k++){
        const v=-depth/2+k*depth/(count-1);
        face(g,f,[[...left,v-.10],[...right,v-.10],[...right,v+.10],[...left,v+.10]],pal[2]);
      }
    }
    if(!sea){for(const s of [-1,1]){const q=f.at(s*5.5,4.0);sculptureTree(g,q.x,q.z,2.2,biome);}}
  }else if(crossing){
    for(const s of [-1,1]){
      barrier(g,f,s*4.2,-6.2,s*4.2,6.2,.14);
      box(g,f,s*4.2,1.06,0,.13,.13,12.5,pal[2]);box(g,f,s*4.2,.66,0,.095,.07,12.5,pal[2]);
      for(const v of [-6,-3,0,3,6])box(g,f,s*4.2,.54,v,.14,1.09,.14,pal[2]);
    }
    for(let i=-6;i<=6;i++)box(g,f,0,.016,i,8.53,.056,.90,sea?'#a0adaa':'#b5a383');
  }else{
    const glass=/Window|Lab|Classroom|Research|Archive|Station|Workshop|Kitchen|Gauge|Survey/i.test(name);
    for(const u of [-4.4,4.4])for(const v of [-3.8,3.8])box(g,f,u,1.82,v,.23,3.62,.29,pal[2]);
    face(g,f,[[-5,3.65,-4.5],[0,4.72,-4.5],[0,4.72,4.5],[-5,3.65,4.5]],pal[2]);
    face(g,f,[[5,3.65,-4.5],[0,4.72,-4.5],[0,4.72,4.5],[5,3.65,4.5]],pal[3]);
    if(glass){
      box(g,f,4.61,.63,0,.50,1.26,7.3,pal[2]);face(g,f,[[4.56,1.28,-3.6],[4.56,1.28,3.6],[4.56,3.32,3.6],[4.56,3.32,-3.6]],'rgba(97,165,176,.22)');
      for(const v of [-2.4,-.9,.76,2.3]){const p=f.at(5.13,v);g.tube(p.x,1.30,p.z,.12,.35+(index%3)*.13,'#b5ccab',6);}
    }
  }
  // The exhibit label sits beside the pedestrian lane, outside the turning space.
  publicSign(g,atlas,f,name,sea?'PUBLIC GALLERY':'FIELD STATION',sea,pal[3],-5.3,0,2.05,3.8);
}
export function habitat(g,atlas,f,sign,side,biome,sea,index){
  const pal=settings(biome),wide=sea?8+index%3:11+index%3,depth=sea?9.9:16,edge=5.55;
  const polygon=[[edge+.7,-wide],[edge,-wide*.64],[edge,wide*.63],[edge+1.3,wide],[edge+depth*.72,wide+1.25],[edge+depth,wide*.62],[edge+depth,-wide*.67],[edge+depth*.73,-wide-1.25]];
  const q=polygon.map(([u,v])=>[side*u,.075,v]);
  face(g,f,q,sea?pal[1]:['swamp','amazon','monsoon','island','aviary'].includes(biome)?pal[3]:pal[0],shell(5));
  const glass=sea&&sign!=='penguin'&&sign!=='otter',height=glass?(biome==='ocean'||biome==='kelp'?5.8:4.7):1.12;
  if(glass){
    const img=tankLandscape(atlas,({deep:3,jelly:3,reef:1,kelp:4,estuary:4,polar:2})[biome]??0),u=side*(edge+depth-.06);
    for(let i=0;i<4;i++){
      const a=i/4,b=(i+1)/4,v=(t)=>(t*2-1)*wide*.87;
      face(g,f,[[u,height+.38,v(a)],[u,height+.38,v(b)],[u,.14,v(b)],[u,.14,v(a)]],'#ffffff',{shell:true,tex:img,emit:true,order:-4,uv:[[a,0],[b,0],[b,1],[a,1]]});
    }
    for(const sign of [-1,1]){
      const v=sign*wide*.89;
      for(let j=0;j<4;j++){
        const a=j/4,b=(j+1)/4,x=side*(edge+a*depth),xx=side*(edge+b*depth);
        face(g,f,[[x,height,v],[xx,height,v],[xx,.14,v],[x,.14,v]],'#ffffff',{tex:img,emit:true,uv:[[1-a,0],[1-b,0],[1-b,1],[1-a,1]]});
      }
    }
    const bed=waterLight(atlas,false);
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4,x=side*(edge+a*depth),xx=side*(edge+b*depth);
      face(g,f,[[x,.11,-wide],[x,.11,wide],[xx,.11,wide],[xx,.11,-wide]],'#ffffff',{shell:true,tex:bed,order:-2,uv:[[a,0],[a,1],[b,1],[b,0]]});
    }
    const ceiling=waterLight(atlas,true);
    face(g,f,[[side*edge,height,-wide],[side*edge,height,wide],[u,height,wide],[u,height,-wide]],'#ffffff',
      {shell:true,tex:ceiling,uv:[[0,0],[0,1],[1,1],[1,0]],order:-3});
  }
  for(let i=0;i<polygon.length;i++){
    const [u,v]=polygon[i],[nu,nv]=polygon[(i+1)%polygon.length];
    function strip(y,h,c){
      face(g,f,[[side*u,y,v],[side*nu,y,nv],[side*nu,y+h,nv],[side*u,y+h,v]],c);}
    if(i<3)barrier(g,f,side*u,v,side*nu,nv,.18);
    strip(.06,glass?.44:.24,pal[2]);strip(height-.1,.12,pal[2]);
    if(glass)strip(.49,height-.59,'rgba(74,159,175,.11)');else strip(.72,.055,pal[2]);
    const p=f.at(side*u,v);g.tube(p.x,.06,p.z,.09,height,pal[2],5);
  }
  if(sign==='horseshoe'){
    const ledge=[[edge+.28,-6.2],[edge+.28,6.2],[edge+2.1,7.0],[edge+4.8,5.4],[edge+5.3,-5.8],[edge+2.3,-6.9]];
    face(g,f,ledge.map(([u,v])=>[side*u,.67,v]),'#bfbb99',shell(1));
    for(let j=0;j<ledge.length;j++){
      const [u,v]=ledge[j],[a,b]=ledge[(j+1)%ledge.length];face(g,f,[[side*u,.12,v],[side*a,.12,b],[side*a,.67,b],[side*u,.67,v]],'#9eaa94');
    }
  }
  for(let j=0;j<8;j++){
    const p=f.at(side*(edge+3.4+(j%3)*1.81),Math.sin(j*1.55+index)*wide*.78);
    if(glass){if(biome==='reef'||biome==='rescue')coral(g,p.x,p.z,.83+j%3*.38,['#cf9179','#cfa56c','#ac7c83'][j%3]);
      else if(biome==='kelp')sprig(g,p.x,p.z,2.7+(j%3)*1.02,true);
      else if(j%2===0)rock(g,p.x,p.z,1.24,.72+j%3*.25,1.09,pal[2]);else sprig(g,p.x,p.z,1.1,true);}
    else if(j%3===0&&sign!=='penguin')sculptureTree(g,p.x,p.z,1.8+.22*(j%3),biome);
    else if(j%3===1)rock(g,p.x,p.z,1.44,.80+(j%2)*.47,1.28,sign==='penguin'?'#c2d3d2':pal[2]);else sprig(g,p.x,p.z,.83);
  }
  if(sea&&['jelly','seahorse','nautilus'].includes(sign)){const p=f.at(side*(edge+4),wide*.61);
    ring(g,basis({x:p.x,z:p.z},{x:p.x,z:p.z+1}),0,.18,0,1.35,2.9,'rgba(136,188,200,.10)');}
}

function polygonIsland(g,x,z,r,h,d,colour,stone){
  const outline=Array.from({length:9},(_,i)=>{const a=i*tau/9;
    return [x+Math.cos(a)*r*(1+.12*Math.sin(i*4)),.039,z+Math.sin(a)*d*(1+.13*Math.cos(i*3))];});
  if(!stone){g.face(outline.reverse(),colour,shell(8));return;}
  const top=outline.map(([px,,pz],i)=>[x+(px-x)*.59,h*(.88+.12*Math.sin(i*1.3)),z+(pz-z)*.60]);
  for(let i=0;i<9;i++)g.face([outline[i],outline[(i+1)%9],top[(i+1)%9],top[i]],colour);
  g.face(top.reverse(),colour);
}
// Fill each closed island between the trails with terrain. These positions are
// outside the public ground mask, including the open cross-district shortcuts.
export function environment(g,plan,biome,sea){
  const [l,r,n,s]=plan.bounds,pal=settings(biome);
  const wet=['swamp','amazon','monsoon','island','aviary'].includes(biome),rocky=['kopje','alpine'].includes(biome);
  let seed=4132+biome.length;const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let z=n+7;z<s-5;z+=29)for(let x=l+8;x<r-5;x+=30){
    const xx=x+(next()-.5)*8,zz=z+(next()-.5)*8,sz=next();
    let clearance=Infinity;
    for(const line of plan.paths)for(let i=1;i<line.length;i++)clearance=Math.min(clearance,segmentDistance(xx,zz,line[i-1],line[i]));
    if(clearance<15||clearance>49)continue;
    const radius=Math.min(clearance-6.5,9+sz*10);
    if(!sea){
      if(wet&&sz>.27){
        polygonIsland(g,xx,zz,radius,0,radius*.75,pal[3],false);
        for(let k=0;k<3;k++)sprig(g,xx+Math.cos(k*2.2)*radius*.74,zz+Math.sin(k*2.2)*radius*.58,1.31+.24*k);
      }else if(rocky){polygonIsland(g,xx,zz,radius,2+sz*5,radius*.73,pal[2],true);
        if(biome==='alpine'&&sz>.6)rock(g,xx+.52,zz+.3,radius*.36,4.1,radius*.30,'#c8d5c6');
      }else{polygonIsland(g,xx,zz,radius,0,radius*.79,sz>.5?'#899b68':'#94a671',false);}
      for(let j=0;j<(biome==='plain'||biome==='kopje'?2:4);j++){
        const a=6.283*next(),rad=(wet?.59:.43)*radius*next();
        sculptureTree(g,xx+Math.cos(a)*rad,zz+Math.sin(a)*rad,1.70+next()*2.15,biome);
      }
    }else{
      galleryBank(g,xx,zz,radius,sz,biome);
    }
  }
}
export function attractionDetails(g,f,name,biome,sea,animate){
  const pal=settings(biome);
  if(/Canoe|Dock|Pier|Landing|Vessel/.test(name)){
    const hull=[[-.15,-3.7],[.74,-2.1],[.89,.6],[.55,2.53],[0,3.56],[-.65,2.22],[-.79,-1.3]];
    for(let j=0;j<hull.length;j++){
      const [u,v]=hull[j],[a,b]=hull[(j+1)%hull.length];
      face(g,f,[[6.2+u,.46,v],[6.2+a,.46,b],[6.2+a*.57,.14,b*.86],[6.2+u*.57,.14,v*.86]],sea?'#8a8070':'#b67749');}
    for(const v of [-1.52,.1,1.43])box(g,f,6.21,.45,v,1.09,.11,.22,'#a18c70');
  }
  if(/Butterfly|Flight Dome|Listening Deck/.test(name)){
    for(let j=0;j<8;j++){
      const front=j%2?'#d99650':'#749fb7',parts=[];
      for(const side of [-1,1]){
        const pts=[[0,0,0],[side*.20,.01,.11],[side*.17,.012,-.08],[side*.035,0,-.14]].map(p=>p.slice());
        g.face(pts,front);parts.push({s:side,face:g.faces.at(-1)});}
      const tick=(t,p)=>{
        if(p&&Math.hypot(f.o.x-p.x,f.o.z-p.z)>30)return;
        const x=2.7*Math.sin(t*.51+j*2.19),z=3.0*Math.cos(t*.45+j*.91),y=1.5+.75*Math.sin(t*.51+j);
        const flap=.19*Math.sin(t*12+j);
        for(const part of parts){
          const [cx,cy,cz]=f.p(x,y,z);part.face.ctr.splice(0,3,cx,cy,cz);
          const local=[[0,y,0],[part.s*.19,y+flap,.11],[part.s*.16,y+flap,-.08],[part.s*.035,y,-.14]];
          local.forEach(([u,yy,v],i)=>{const pt=f.p(x+u,yy,z+v);part.face.pts[i].splice(0,3,...pt);});
        }};
      tick(0);animate.push(tick);
    }
  }
  if(/Microscop|Research|Pressure Lab|Tide Clock|Current Control|Gauge|Water Wheel|Listening Gallery|Drifter|Observatory/.test(name)){
    box(g,f,3.7,.68,0,1.12,.11,3.1,pal[2]);
    for(const v of [-1.05,1.05])box(g,f,3.7,.32,v,.81,.62,.19,pal[0]);
    if(/Wheel|Clock|Gauge/.test(name)){
      const p=f.at(4.28,.08);g.tube(p.x,.8,p.z,.65,.33,pal[3],12);
      for(let i=0;i<8;i++){const a=tau*i/8;face(g,f,[[3.7,1.38,0],[3.7,1.38+.78*Math.sin(a),.78*Math.cos(a)],[3.7,1.38+.76*Math.sin(a+.17),.76*Math.cos(a+.17)]],pal[2]);}
    }else{
      for(const v of [-.88,.25,.98]){box(g,f,3.60,.76,v,.45,.09,.34,pal[0]);
        box(g,f,3.70,1.015,v,.10,.49,.12,pal[2]);box(g,f,3.53,1.18,v,.41,.12,.12,'#c8d6c7');}
    }
  }
  if(/Bathysphere|Dive Bell|Submersible/.test(name)){
    const p=f.at(6.80,1.00);g.tube(p.x,.23,p.z,1.24,2.6,'#a38e64',9);
    g.tube(p.x,2.82,p.z,.84,.48,'#647776',9);g.tube(p.x,3.28,p.z,.24,.74,'#657777',7);
    box(g,f,5.61,1.65,1,.10,.73,1.13,'#405b66');box(g,f,5.51,1.65,1,.06,.55,.91,'#8cbdc2');
  }
}
