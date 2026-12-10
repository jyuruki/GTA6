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
  g.floor((l+r)/2,(n+s)/2,r-l,s-n,0,pal[0],shell(550));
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
  const img=signage(atlas,name,sub,sea,accent),h=Math.min(1.22,w*.27);
  box(g,f,u,y,v,w+.12,h+.12,.16,sea?'#3f5f65':'#675c46');
  for(const side of [-1,1]){
    const z=v+side*.096;
    for(let i=0;i<3;i++){const a=i/3,b=(i+1)/3,A=u+side*(a-.5)*w,B=u+side*(b-.5)*w;
      face(g,f,[[A,y+h/2,z],[A,y-h/2,z],[B,y-h/2,z],[B,y+h/2,z]],'#ffffff',{tex:img,uv:[[a,0],[a,1],[b,1],[b,0]],emit:true,back:true,order:-.16});}
  }
}
export function arch(g,atlas,f,name,sea,biome,small=false){
  const p=settings(biome),w=small?3.65:4.15,h=small?3.9:5.85;
  if(sea){
    for(const s of [-1,1]){box(g,f,s*(w+.3),h+1.72,0,.085,3.4,.085,'#707f83');box(g,f,s*(w+.3),h-.14,0,.13,.76,.37,p[3]);}
    box(g,f,0,h+.035,0,w*2+1.08,.21,.44,p[2]);publicSign(g,atlas,f,name,'VICE CITY OCEANARIUM',true,p[3],0,0,h-.48,w*1.64);
    return;
  }
  for(const s of [-1,1]){const pos=f.at(s*(w+.7),0);g.block(pos.x,pos.z,.71,.71);box(g,f,s*(w+.7),h/2,0,.60,h,.71,p[2]);box(g,f,s*(w+.7),.51,0,1.03,1.02,1.06,p[0]);}
  box(g,f,0,h+.035,0,w*2+2.17,.31,.98,p[3]);publicSign(g,atlas,f,name,sea?'VICE CITY OCEANARIUM':'SUNDOWN WILDLIFE PARK',sea,p[3],0,0,h-.49,w*1.60);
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
  const pal=settings(biome),side=index%4===1?-1:1,u=side*3.38;
  if(sea&&/Vault|Arch/.test(name)){
    const w=3.81,depth=4.85;
    for(let i=0;i<8;i++){
      const profile=j=>[w*Math.cos(j*Math.PI/8),.3+4.3*Math.sin(j*Math.PI/8)];
      const a=profile(i),b=profile(i+1);
      face(g,f,[[...a,-depth/2],[...b,-depth/2],[...b,depth/2],[...a,depth/2]],'rgba(81,166,179,.23)');
      for(const v of [-2.425,0,2.425])face(g,f,[[...a,v-.06],[...b,v-.06],[...b,v+.06],[...a,v+.06]],pal[2]);
    }
  }else if(/Bridge|Landing/.test(name)){
    for(const s of [-1,1]){
      box(g,f,s*3.48,.91,0,.12,.13,3.6,pal[2]);
      for(const v of [-1.74,0,1.74])box(g,f,s*3.48,.48,v,.14,.95,.14,pal[2]);
    }
    for(let j=-3;j<=3;j++)box(g,f,0,.034,j*.49,7.12,.041,.46,'#b29b75');
  }else{
    box(g,f,u,.80,0,.71,.12,1.75,sea?'#a79375':'#9a8056');
    for(const v of [-.65,.65])box(g,f,u,.39,v,.29,.78,.13,pal[2]);
    if(/Hide|Field Station/.test(name)){
      for(const v of [-1.12,1.12])box(g,f,u+side*.61,1.17,v,.13,2.34,.13,pal[2]);
      // A shade for the keeper bench only. The public path stays open to the sky.
      box(g,f,u+side*.11,2.36,0,1.6,.11,2.55,pal[3]);
    }
    if(/Basket|Nursery|Propagation/.test(name)){
      for(const v of [-.55,0,.55]){
        const p=f.at(u,v);g.tube(p.x,.87,p.z,.20,.15,'#ae9167',8);
        if(sea)coral(g,p.x,p.z,.26,['#d9a387','#be9883','#b58a88'][Math.round((v+.55)/.55)]);
        else for(const j of [-1,0,1])face(g,f,[[u,.99,v],[u+.17*j,1.34,v+.13],[u+.17*j+.05,1.25,v+.14]],'#6b8a51');
      }
    }
    if(/Track/.test(name))for(const v of [-.44,.40]){
      const p=f.at(u,v);g.tube(p.x,.88,p.z,.25,.035,'#ccbd99',9);g.tube(p.x,.92,p.z,.11,.026,'#978667',7);
    }
  }
  publicSign(g,atlas,f,name,sea?'PUBLIC GALLERY':'KEEPER STOP',sea,pal[3],u+side*.14,.84,1.20,1.78);
}
export function habitat(g,atlas,f,sign,side,biome,sea,index,size={}){
  const pal=settings(biome),wide=size.wide??5.40+(index%3)*.26,depth=size.depth??(sea?10.6:12.0),edge=4.25;
  const polygon=[[edge+.7,-wide],[edge,-wide*.64],[edge,wide*.63],[edge+1.3,wide],[edge+depth*.72,wide+1.25],[edge+depth,wide*.62],[edge+depth,-wide*.67],[edge+depth*.73,-wide-1.25]];
  const q=polygon.map(([u,v])=>[side*u,.075,v]);
  face(g,f,q,sea?pal[1]:pal[0],shell(5));
  if(!sea&&(['swamp','amazon','monsoon','aviary'].includes(biome)||sign==='elephant'||sign==='rhino')){
    const pool=[[edge+3,-wide*.55],[edge+depth*.72,-wide*.72],[edge+depth*.86,wide*.22],[edge+depth*.47,wide*.65],[edge+3,wide*.30]];
    face(g,f,pool.map(([u,v])=>[side*u,.09,v]),sign==='rhino'?'#887d65':'#7fa69b',shell(3));
  }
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
    const ledge=[[edge+.28,-3.2],[edge+.28,3.2],[edge+2.1,4.5],[edge+4.8,3.4],[edge+5.3,-3.8],[edge+2.3,-4.3]];
    face(g,f,ledge.map(([u,v])=>[side*u,.67,v]),'#bfbb99',shell(1));
    for(let j=0;j<ledge.length;j++){
      const [u,v]=ledge[j],[a,b]=ledge[(j+1)%ledge.length];face(g,f,[[side*u,.12,v],[side*a,.12,b],[side*a,.67,b],[side*u,.67,v]],'#9eaa94');
    }
  }
  for(let j=0;j<8;j++){
    const p=f.at(side*(edge+Math.min(3.4,depth*.2)+(j%3)*depth*.29),Math.sin(j*1.55+index)*wide*.78);
    if(glass){if(biome==='reef'||biome==='rescue')coral(g,p.x,p.z,.83+j%3*.38,['#cf9179','#cfa56c','#ac7c83'][j%3]);
      else if(biome==='kelp')sprig(g,p.x,p.z,2.7+(j%3)*1.02,true);
      else if(j%2===0)rock(g,p.x,p.z,1.24,.72+j%3*.25,1.09,pal[2]);else sprig(g,p.x,p.z,1.1,true);}
    else if(j%3===0&&sign!=='penguin')sculptureTree(g,p.x,p.z,1.8+.22*(j%3),biome);
    else if(j%3===1)rock(g,p.x,p.z,1.44,.80+(j%2)*.47,1.28,sign==='penguin'?'#c2d3d2':pal[2]);else sprig(g,p.x,p.z,.83);
  }
  if(!sea){
    const back=side*(edge+depth*.78),v=wide*.40;
    box(g,f,back,2.95,v,Math.min(9,depth*.3),.24,7,pal[2]);
    for(const u of [-3,3])for(const dz of [-2.8,2.8])box(g,f,back+u,1.48,v+dz,.24,2.95,.24,pal[2]);
    // Keeper lock and rear holding pen sit behind the guest sightline.
    box(g,f,side*(edge+depth-.9),1.25,0,.18,2.5,5.4,pal[2]);
    for(let z=-2.3;z<2.5;z+=.55)box(g,f,side*(edge+depth-1),1.25,z,.10,2.4,.08,'#677a6a');
  }
  if(sea&&['jelly','seahorse','nautilus'].includes(sign)){const p=f.at(side*(edge+4),wide*.61);
    ring(g,basis({x:p.x,z:p.z},{x:p.x,z:p.z+1}),0,.18,0,1.35,2.9,'rgba(136,188,200,.10)');}
}

export function attractionDetails(g,f,name,biome,sea,animate){
  const pal=settings(biome);
  if(/Browse Basket/.test(name)){
    const p=f.at(5.48,-.48);
    g.tube(p.x,0,p.z,.13,3.57,'#856a4c',7);
    box(g,f,5.06,3.48,-.48,1.08,.14,.14,'#a68b66');
    const feeder=f.at(4.54,-.48);
    g.tube(feeder.x,2.79,feeder.z,.025,.66,'#8f8976',5);
    g.tube(feeder.x,2.21,feeder.z,.42,.59,'#b4966a',8);
    for(let j=0;j<6;j++){const a=j*2.4;face(g,f,[[4.54,2.64,-.48],[4.54+.33*Math.cos(a),3.14,-.48+.34*Math.sin(a)],[4.65+.26*Math.cos(a),3.02,-.39+.31*Math.sin(a)]],'#82955a');}
  }
  if(/Lookout|Nest Camera|Ray Watch|Deep Soundings/.test(name)){
    const p=f.at(-3.46,-.90);
    g.tube(p.x,0,p.z,.095,1.47,'#8b897a',7);
    for(const offset of [-.15,.15])box(g,f,-3.56,1.44,-.90+offset,.54,.16,.18,'#737f78');
  }
  if(/Bridge/.test(name)){
    for(const s of [-1,1]){
      face(g,f,[[s*3.62,.075,-.94],[s*5.72,.075,-1.08],[s*6.42,.075,.69],[s*3.62,.075,.87]],'#80a8a2',shell(3));
      const p=f.at(s*5.01,.62);
      rock(g,p.x,p.z,.62,.37,.57,'#8a9182');sprig(g,p.x+.4,p.z+.3,1.42);
    }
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

// Restricted service lanes run behind the exhibits, never through visitor paths.
// Aquarium life support remains outside the wet habitat; zoo holdings have a vehicle lane.
export function campusServices(g,atlas,plan,sea,biome,index){
  const [left,right,north,south]=plan.bounds,pal=settings(biome),x=plan.serviceX;
  plan.serviceZones=[];
  for(const side of [-1,1]){
    g.floor(side*x,0,7,south-north-8,.012,sea?'#506068':'#9a9480',{shell:true,order:14});
    plan.serviceZones.push({x:side*x,z:0,w:7,d:south-north-8,access:'staff'});
    for(const z of [north+18,0,south-18]){
      const y=sea?2.3:1.8;
      g.box(side*x,y,z,6,2*y,11,sea?'#354c58':'#7b8068');
      g.box(side*x,2*y+.12,z,6.6,.24,11.6,pal[2]);
      if(sea){
        for(const offset of [-1.8,1.8])g.tube(side*x+offset,.15,z,1.1,2.8,'#849b9b',8);
        g.box(side*x,3.1,z,4.9,.2,.25,'#bdc9b8');
      }
    }
    publicSign(g,atlas,basis({x:side*x,z:south-18},{x:side*x,z:south-19}),sea?'Life support & animal care':'Keeper access',sea?'FILTRATION / QUARANTINE / STAFF ONLY':'HOLDING / FEED STORE / STAFF ONLY',sea,pal[3],0,0,3.0,5);
    // A continuous wall separates all service doors from animal/viewing space.
    g.wall(side*(x-3.8),sea?2.4:1.25,0,.25,sea?4.8:2.5,south-north-6,pal[2]);
  }
  const title=sea?(index===1?'Living Reef & Estuary':'Kelp Forest & Midnight Canyons'):(index===1?'Grasslands & Forest':'Wetlands & Flight Gardens');
  const sub='VIEWING LOOP / REST AREA / NEXT WING';
  publicSign(g,atlas,basis({x:0,z:south-14},{x:0,z:south-15}),title,sub,sea,pal[3],0,0,3.4,6.5);
  // Places to rest, refill water and orient yourself at both ends of the loop.
  for(const z of [south*.75,north*.75])for(const side of [-1,1]){
    const u=side*5.3;
    g.box(u,.46,z,2.5,.16,.6,sea?'#7b9b97':'#9c805b');
    g.box(u,.84,z+.27,2.5,.5,.09,pal[2]);g.block(u,z,2.5,.66);
    g.tube(u,.03,z+2.1,.3,1.15,'#73928b',7);
    g.box(u,1.15,z+2.1,.55,.1,.42,'#c1c5b0');
  }
}
