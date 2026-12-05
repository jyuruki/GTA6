import {attachRoomView,doorCorners,doorDepth,frontDoorWall} from './room-street.js';
import {legacyPlacement} from './legacy-sites.js';
import {routeToNode,openFloor} from './venue-routes.js';
import {verticalLook,horizontalLook} from './look-controls.js';
import {roomActor} from './room-actor.js';
import {buildHotelLobby} from './hotel-lobby.js';
import {buildMarinaOffice,drawChannelChart,keysWindow} from './marina-office.js';
// Hand-built walkable locations. The canvas renderer also works in WebViews without WebGL.
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,k)=>a+(b-a)*k;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
const color=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const css=c=>'rgb('+c.map(n=>Math.round(clamp(n,0,255))).join(',')+')';
const tint=(s,k)=>css(color(s).map(c=>c*k));
function atlas(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);return c;
}
function art(type){
  return atlas(768,320,(c,w,h)=>{
    const gr=c.createLinearGradient(0,0,w,h);gr.addColorStop(0,type==='club'?'#251530':'#244450');gr.addColorStop(1,type==='club'?'#451b41':'#6c9394');c.fillStyle=gr;c.fillRect(0,0,w,h);
    c.lineWidth=3;c.strokeStyle=type==='club'?'#ca739d':'#e4c29f';c.strokeRect(15,15,w-30,h-30);
    function heart(x,y,r){c.beginPath();c.moveTo(x,y+r*.90);c.bezierCurveTo(x-r*1.23,y+.11*r,x-r*.86,y-r*.85,x,y-r*.3);c.bezierCurveTo(x+r*.86,y-r*.85,x+r*1.23,y+.11*r,x,y+r*.90);c.stroke();}
    c.textAlign='center';
    if(type==='club'){
      c.strokeStyle='#ff95bd';c.shadowColor='#ff418b';c.shadowBlur=14;c.lineWidth=5;heart(w/2,79,49);
      c.font='italic bold 82px Georgia,serif';c.fillStyle='#ffe5c1';c.fillText('Jack of Hearts',w/2,208);
      c.shadowBlur=0;c.font='bold 23px system-ui';c.fillStyle='#d6a6cc';c.fillText('V I C E    C I T Y',w/2,268);
      c.strokeStyle='#c879af';c.lineWidth=2;for(const s of [-1,1])for(let j=0;j<3;j++){c.beginPath();c.moveTo(w/2+s*95,83+j*9);c.lineTo(w/2+s*(230-j*20),83+j*9);c.stroke();}
    }else{
      c.fillStyle='#edbe90';c.beginPath();c.arc(531,100,44,0,TAU);c.fill();
      for(let i=0;i<13;i++){c.fillStyle=i%2?'#497581':'#406a79';c.fillRect(70+i*40,160-(i*37%94),26,(i*37%94)+40);}
      c.fillStyle='#dcb59c';c.fillRect(35,188,w-70,3);c.font='italic bold 52px Georgia,serif';c.fillStyle='#ffdcad';c.fillText('Bayside',w/2,261);
    }
  });
}
function recordCover(seed){
  return atlas(180,180,(c,w,h)=>{
    const pal=[['#71425b','#f4b884','#45466a'],['#49757e','#f2b796','#38405d'],['#644a71','#d8aa76','#3d536b']][seed%3];
    c.fillStyle=pal[0];c.fillRect(0,0,w,h);c.fillStyle=pal[1];c.beginPath();c.arc(108,67,41,0,TAU);c.fill();
    for(let i=0;i<6;i++){c.fillStyle=pal[2];c.beginPath();c.moveTo(0,95+i*12);c.quadraticCurveTo(84,63+i*8,180,105+i*11);c.lineTo(180,176);c.lineTo(0,176);c.fill();c.strokeStyle=pal[1];c.lineWidth=2;c.stroke();}
    c.font='bold 17px system-ui';c.fillStyle='#fff0cf';c.fillText(['AFTER HOURS','NIGHT FERRY','COASTAL FM'][seed%3],9,23);
  });
}
function scenery(){
  return atlas(1600,490,(c,w,h)=>{
    const horizon=230,grad=c.createLinearGradient(0,0,0,horizon);grad.addColorStop(0,'#678fa9');grad.addColorStop(.65,'#d7a9a1');grad.addColorStop(1,'#f9c39c');c.fillStyle=grad;c.fillRect(0,0,w,horizon);
    c.fillStyle='#ffdca6';c.beginPath();c.arc(920,167,34,0,TAU);c.fill();let seed=2212;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<37;i++){const x=rand()*w,y=47+rand()*117,l=35+rand()*125;c.fillStyle=i%2?'#d9aaa6':'#d4a8a5';c.beginPath();c.ellipse(x,y,l,2+rand()*5,0,0,TAU);c.fill();}
    c.fillStyle='#9d8997';for(let i=0;i<86;i++){const x=i*20,hh=9+rand()*31+26*Math.sin(i*.16)**8;c.fillRect(x,horizon-hh,14+rand()*14,hh);}
    const water=c.createLinearGradient(0,horizon,0,h);water.addColorStop(0,'#b7a4a0');water.addColorStop(.2,'#939fa5');water.addColorStop(1,'#4c8d96');c.fillStyle=water;c.fillRect(0,horizon,w,h-horizon);
    for(let i=0;i<490;i++){const x=rand()*w,y=horizon+rand()*(h-horizon);c.fillStyle=x>805&&x<1035?'#efd0ac':i%2?'#9eb5ae':'#83a9aa';c.fillRect(x,y,2+rand()*(y-horizon)*.25,1+rand()*.9);}
    c.strokeStyle='#7f7880';c.lineWidth=4;c.beginPath();c.moveTo(-10,277);c.quadraticCurveTo(260,244,565,260);c.stroke();for(let i=0;i<15;i++){const x=i*40;c.fillStyle='#86868a';c.fillRect(x,253+((x-390)**2)*.00016,2.9,10);}
    for(let i=0;i<9;i++){const x=rand()*w,y=245+rand()*111;c.fillStyle='#f5e1c4';c.beginPath();c.moveTo(x,y);c.lineTo(x+2,y-11);c.lineTo(x+6,y);c.closePath();c.fill();c.fillStyle='#506874';c.fillRect(x-3,y+1,10,2);}
  });
}

function geometry(club){
  const faces=[],walls=[],obstacles=[],nodes=[];
  function face(pts,col,opt={}){
    const ctr=pts[0].map((n,i)=>pts.reduce((s,p)=>s+p[i],0)/pts.length);
    const n=norm(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])));
    let paint=col;
    if(col[0]==='#'&&!opt.emit){
      const basic=club?.71:.89,light=basic+(n[1]*.13)+(n[0]*.065)-n[2]*.072;
      const glow=club?Math.max(0,1-Math.hypot(ctr[0]+3,ctr[2]+6)/12):0;
      paint=css(color(col).map((v,i)=>v*light+[19,0,19][i]*glow));
    }
    (opt.shell?walls:faces).push({pts,col:paint,ctr,n,order:opt.order||0,tex:opt.tex||null,uv:opt.uv||null,back:opt.back||false});
  }
  function box(x,y,z,w,h,d,col,opt={}){
    const xs=[x-w/2,x+w/2],ys=[y-h/2,y+h/2],zs=[z-d/2,z+d/2],p=(a,b,e)=>[xs[a],ys[b],zs[e]];
    const b0=p(0,0,0),b1=p(1,0,0),b2=p(1,0,1),b3=p(0,0,1),t0=p(0,1,0),t1=p(1,1,0),t2=p(1,1,1),t3=p(0,1,1);
    const o={...opt,back:true};face([b0,t0,t1,b1],col,o);face([b1,t1,t2,b2],col,o);face([b2,t2,t3,b3],col,o);face([b3,t3,t0,b0],col,o);face([t0,t3,t2,t1],col,o);
    if(y-h/2>.02)face([b0,b1,b2,b3],col,o);
  }
  function block(x,z,w,d){obstacles.push({l:x-w/2,r:x+w/2,n:z-d/2,s:z+d/2});}
  function wall(x,y,z,w,h,d,col){box(x,y,z,w,h,d,col,{shell:true});}
  function floor(x,z,w,d,y,col,opt={}){face([[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]],col,opt);}
  function tube(x,y,z,r,h,col,sides=9,emit=false){
    const p=(a,yy)=>[x+Math.cos(a)*r,yy,z+Math.sin(a)*r],top=[];
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,b=(i+1)*TAU/sides;face([p(a,y),p(a,y+h),p(b,y+h),p(b,y)],col,{back:true,emit});top.push(p(a,y+h));
    }face(top.reverse(),col,{back:true,emit});
  }
  function plaque(x,y,z,w,h,img,opt={}){
    // Subdivision keeps artwork perspective-correct when viewed obliquely.
    const ux=opt.side==='back'?-w:opt.side==='left'||opt.side==='right'?0:w,uz=opt.side==='left'?-w:opt.side==='right'?w:0;
    for(let j=0;j<4;j++){const a=j/4,b=(j+1)/4,p=(u,v)=>[x+ux*(u-.5),y+h*(.5-v),z+uz*(u-.5)];
      face([p(a,0),p(b,0),p(b,1),p(a,1)],'#ffffff',{tex:img,uv:[[a,0],[b,0],[b,1],[a,1]],emit:true,order:-.015,...opt});}
  }
  function plant(x,z,h=1.65){
    tube(x,0,z,.26,.42,club?'#9e7478':'#ba8469',8);
    for(let i=0;i<8;i++){const a=i*2.41,v=h*(.71+(i%3)*.13),outer=[x+Math.sin(a)*.55,v,z+Math.cos(a)*.55],mid=[x+Math.sin(a)*.21,v*.86,z+Math.cos(a)*.21];
      face([[x,.39,z],[mid[0]+Math.cos(a)*.13,mid[1],mid[2]-Math.sin(a)*.13],outer,[mid[0]-Math.cos(a)*.13,mid[1],mid[2]+Math.sin(a)*.13]],i%2?'#478b77':'#6d9672');
    }
  }
  function person(x,z){
    const skin='#955e46',shirt='#67547b',denim='#37384e';
    for(const sx of [-.12,.12]){box(x+sx,.4,z,.20,.72,.22,denim);box(x+sx,.075,z+.05,.21,.14,.35,'#c1aa99');}
    box(x,.97,z,.45,.53,.30,shirt);box(x,1.25,z,.47,.23,.31,shirt);
    for(const sx of [-.285,.285]){box(x+sx,1.17,z,.145,.34,.21,shirt);box(x+sx,.965,z+.014,.105,.19,.13,skin);box(x+sx,.84,z+.04,.113,.10,.12,skin);}
    box(x,1.40,z,.14,.14,.16,skin);box(x,1.57,z,.257,.294,.225,skin);box(x,1.723,z,.28,.087,.23,'#282331');box(x,1.648,z-.081,.26,.12,.10,'#282331');
    for(const sx of [-.076,.076])box(x+sx,1.59,z+.117,.102,.048,.017,'#302a39');
    box(x,1.60,z+.128,.065,.015,.018,'#c3a181');box(x,1.10,z+.163,.041,.095,.02,'#e4bc69',{emit:true});
  }
  function node(x,z,y,kind,label){nodes.push({x,z,y,kind,label});}
  return {faces,walls,obstacles,nodes,box,block,wall,floor,tube,face,plaque,plant,person,node};
}

function clubScene(){
  const g=geometry(true),{box:B,block:C,wall:W,floor:F,tube:T,plaque:P,plant,person,node}=g;
  const neon={emit:true},shell={shell:true};
  F(0,0,16,22,0,'#382d46',shell);F(0,0,16,22,5.52,'#241e33',shell);
  W(-8,2.76,0,.12,5.52,22,'#684363');W(8,2.76,0,.12,5.52,22,'#584064');W(0,2.76,-10.95,16,5.52,.12,'#74405e');frontDoorWall(W,10.95,16,5.52,.12,0,2.80,2.88,'#593b55');
  for(let i=-7;i<=7;i+=2){B(i,5.22,0,.12,.15,21.6,'#644364');if(i%3===0)B(i,5.12,0,.045,.035,20.8,'#986b9f',neon);}
  for(const side of [-1,1]){B(side*7.87,.25,0,.045,.09,21.6,'#fb80b1',neon);B(side*7.88,4.69,0,.05,.08,21.6,'#da83a9',neon);}
  // Mirrored bar with backlit, color-coded bottles and club stools.
  B(-7.85,2.01,.05,.12,2.28,7.1,'#9a83a7');B(-7.72,2.04,.05,.12,1.86,6.7,'#655b84');
  for(let j=0;j<3;j++){
    B(-7.46,.84+j*.73,.05,.68,.085,6.8,'#d2a0ae');
    B(-7.12,.87+j*.73,.05,.05,.045,6.78,j%2?'#ef8cc7':'#8de7db',neon);
    for(let i=0;i<10;i++){const x=-7.4,z=-3.03+i*.66+(j%2)*.12,y=.89+j*.73,co=['#64a1a3','#ab806c','#9089bc','#a5c6a7','#db9983'][(i+j)%5];
      B(x,y+.16,z,.16,.3,.13,co);B(x,y+.34,z,.074,.079,.063,co);B(x,y+.198,z+.071,.115,.117,.009,'#d7beaf');}
  }
  B(-5.49,.60,.36,1.13,1.21,7.58,'#785369');B(-5.49,1.24,.36,1.38,.14,7.77,'#d4a09e');B(-4.916,.86,.36,.035,.10,7.46,'#ff98b3',neon);C(-5.49,.36,1.31,7.69);
  for(const z of [-2.52,-.65,1.25,3.11]){T(-4.12,.04,z,.29,.08,'#7e6681');T(-4.12,.11,z,.065,.57,'#b09aab');T(-4.12,.68,z,.34,.14,'#ba778e');C(-4.12,z,.64,.64);}
  // Low-backed booths line the opposite wall, leaving the central dance floor accessible.
  for(const z of [-3.94,.38,4.68]){
    B(6.83,.38,z,1.48,.45,2.68,'#bb6a83');B(7.46,.84,z,.29,.92,2.87,'#ab6282');B(6.81,.72,z-1.36,1.61,.49,.20,'#b9758e');B(6.81,.72,z+1.36,1.61,.49,.20,'#b9758e');
    C(6.88,z,1.6,2.92);B(5.21,.72,z,1.08,.12,1.22,'#cc98a4');T(5.21,.1,z,.08,.54,'#ae8b98');C(5.21,z,1.2,1.3);
    T(5.19,.78,z,.09,.22,'#f6bf90',8,true);B(7.91,2.73,z,.045,1.03,2.52,'#926885');B(7.85,2.73,z,.04,.035,2.52,'#df93b7',neon);
  }
  for(let j=0;j<8;j++)for(let i=0;i<7;i++){const x=-3.45+i*1.16,z=-5.57+j*1.19;F(x,z,1.12,1.14,.014,['#53435c','#514760','#58495e','#5c485d'][(i*3+j)%4],{order:-.05});}
  for(const s of [-1,1]){B(s*4.0,.027,-1.46,.055,.025,9.8,'#b7789d',neon);B(0,.03,-1.46+s*4.73,8.01,.035,.065,'#be92ba',neon);}
  // Stage, decks, sampler pads, turntables and separate speaker cones.
  B(.13,.18,-8.88,10.41,.36,4.02,'#6f5271');B(.13,.37,-6.90,10.42,.075,.075,'#ff9dc7',neon);
  B(0,.21,-6.66,3.51,.35,.49,'#745470');B(0,.08,-6.33,3.58,.15,.31,'#715474');
  C(.13,-8.93,10.39,3.87);
  for(let i=0;i<14;i++){const x=-7.4+i*1.13;B(x,2.75,-10.78,.29,5.4,.25,i%2?'#8d4e71':'#814565');}
  P(0,3.68,-10.51,6.2,2.6,art('club'));
  const deckX=1.92;B(deckX,1.01,-8.49,3.26,1.23,.92,'#44384f');B(deckX,1.66,-8.49,3.41,.11,1.04,'#755c75');B(deckX,1.15,-8.01,3.10,.10,.04,'#88e7dc',neon);
  for(const sx of [-.93,.93]){T(deckX+sx,1.73,-8.49,.38,.037,'#292d42',14);T(deckX+sx,1.78,-8.49,.11,.02,'#cd8a99');}
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)B(deckX-.34+i*.19,1.735,-8.29-j*.21,.12,.035,.12,['#e6a2bc','#86c5c6','#c1a4c5'][(i+j)%3],neon);
  for(const s of [-1,1]){
    B(s*4.16,1.32,-8.31,1.06,1.9,.94,'#3b3447');
    for(const yy of [.89,1.69]){B(s*4.16,yy,-7.816,.79,.65,.045,'#6b5c71');B(s*4.16,yy,-7.781,.54,.48,.034,'#332e41');B(s*4.16,yy,-7.754,.22,.20,.025,'#766b7c');}
    B(s*4.14,4.78,-8.0,.52,.38,.44,'#534455');B(s*4.14,4.57,-7.91,.32,.055,.28,s<0?'#f9b4c9':'#84e8df',neon);
  }
  person(-1.09,-7.76);node(-1.09,-6.89,2.32,'goal','Meet Dre’Quan');node(-4.93,2.44,1.62,'music','Cue a record');
  for(const s of [-1,1])plant(s*5.67,8.6,1.62);
  P(-7.9,2.85,6.0,1.66,1.66,recordCover(0),{side:'left'});
  P(-7.9,2.85,8.28,1.66,1.66,recordCover(2),{side:'left'});
  // The central aisle stays open from the threshold to Dre’Quan.
  const crowd=[
    ['bartender',-6.57,.87,0,Math.PI/2,'#6aa69e','talk'],
    ['dj',1.89,-9.41,.36,Math.PI,'#be9f6d','talk'],
    ['guest',-2.18,-2.28,0,2.42,'#dc957c','dance'],
    ['guest',-2.92,-1.18,0,-.64,'#7fafa8','dance'],
    ['guest',2.39,-.65,0,-1.12,'#c07192','dance'],
    ['guest',3.42,-1.15,0,1.98,'#8298b9','dance'],
    ['guest',2.82,4.88,0,2.34,'#779c99','phone'],
    ['guest',-2.60,5.32,0,-2.39,'#b98671','talk'],
    ['guest',6.80,.32,.08,-Math.PI/2,'#e2ad77','sit'],
    ['guest',6.78,4.70,.08,-Math.PI/2,'#8b9aab','sit']
  ].map(args=>roomActor(g,...args,false));
  for(const [x,z] of [[-3.4,6.18],[3.5,6.25]]){
    T(x,.02,z,.37,.09,'#725667');T(x,.10,z,.065,.91,'#a08896');T(x,1.01,z,.53,.10,'#c78e94');
    T(x+.11,1.11,z,.067,.18,'#ceb890');T(x-.14,1.11,z+.11,.06,.15,'#83bfb6');C(x,z,1.06,1.06);
  }
  return {...g,club:true,animate(t){for(const update of crowd)update(t)},spawn:{x:0,z:8.9,a:0},bounds:[-7.67,7.67,-10.64,10.64]};
}

function apartmentScene(){
  const g=geometry(false),{box:B,block:C,wall:W,floor:F,tube:T,plaque:P,plant,node}=g,neon={emit:true},shell={shell:true};
  F(0,.05,13.6,10.8,0,'#bf937a',shell);F(0,.05,13.6,10.8,3.28,'#ffe4bf',shell);
  W(-6.83,1.64,.05,.11,3.28,10.8,'#d7c9ab');W(6.83,1.64,.05,.11,3.28,10.8,'#d9b59f');frontDoorWall(W,5.49,13.66,3.28,.12,.09,1.68,2.46,'#e3c4a5');
  for(let j=0;j<19;j++)F(0,-5.14+j*.57,13.47,.015,.009,'#aa8674');
  // A continuous sliding doorway opens onto the real, walkable bay-facing balcony.
  F(0,-6.64,13.6,2.66,-.012,'#d1b094',shell);W(-6.78,.54,-6.62,.16,1.09,2.67,'#d5bca3');W(6.78,.54,-6.62,.16,1.09,2.67,'#d5bca3');
  W(0,3.08,-5.34,13.61,.42,.25,'#e6cbb0');W(-5.38,1.49,-5.34,2.85,2.98,.22,'#e4c7a7');W(5.88,1.49,-5.34,1.88,2.98,.22,'#e5c4a8');
  C(-5.38,-5.34,2.9,.25);C(5.88,-5.34,1.93,.25);
  for(const x of [-3.94,-.88,4.90]){B(x,1.46,-5.37,.069,2.92,.095,'#6e807d');if(x===-.88)C(x,-5.37,.08,.13);}
  for(let i=0;i<15;i++)B(-6.52+i*.93,.51,-7.92,.053,.99,.063,'#687d81');B(0,1.02,-7.92,13.52,.07,.09,'#67787a');B(0,.40,-7.92,13.52,.036,.04,'#8c9592');
  for(const s of [-1,1]){B(s*4.79,1.54,-5.18,.98,3.07,.11,'#e4c3a8');for(let i=0;i<5;i++)B(s*4.79+(i-2)*.18,1.52,-5.10,.06,2.99,.09,'#d7aa93');}
  // Art, sofa, rug, record cabinet and a small turntable listening area.
  F(-2.99,-.12,5.10,3.71,.02,'#598781');F(-2.99,-.12,4.89,3.49,.026,'#a9b7a2');F(-2.99,-.12,4.76,3.36,.032,'#72988d');
  for(let i=0;i<8;i++)F(-5.16+i*.64,-.12,.055,3.31,.039,'#a4b8a2');
  B(-5.48,.40,-.06,1.49,.53,3.04,'#56908b');B(-6.12,.79,-.06,.29,.9,3.18,'#4f8887');
  for(const z of [-1.50,-.07,1.38])B(-5.41,.657,z,.99,.14,.83,'#70a69a');
  for(const z of [-1.6,1.46])B(-5.46,.70,z,1.39,.43,.20,'#659c91');
  B(-5.88,.92,-.77,.24,.46,.52,'#e7b383');B(-5.88,.91,.63,.25,.45,.49,'#c78375');C(-5.47,-.04,1.59,3.2);
  B(-3.32,.48,-.10,1.23,.12,2.10,'#926b58');for(const x of [-3.73,-2.9])for(const z of [-.86,.66])B(x,.23,z,.08,.47,.08,'#805f53');C(-3.32,-.1,1.3,2.16);
  B(-3.27,.58,.30,.52,.072,.35,'#d6a383');B(-3.25,.632,.34,.43,.052,.28,'#6d9694');T(-3.34,.55,-.60,.145,.17,'#dfc9a6');
  B(-.98,.42,3.92,2.82,.77,.67,'#b08065');B(-.98,.835,3.92,2.93,.088,.75,'#b9896e');C(-.98,3.92,3,.8);
  for(let i=0;i<9;i++)B(-1.96+i*.14,.49,3.564,.096,.48,.041,['#6a8f89','#cf9e80','#9d7f88'][i%3]);
  B(-1.32,.94,3.88,.71,.13,.50,'#657775');T(-1.32,1.01,3.88,.198,.025,'#3f4951',12);T(-1.32,1.04,3.88,.06,.014,'#d8a581');
  B(-.10,1.06,3.91,.29,.38,.32,'#685a59');P(-6.72,2.09,-.23,2.59,1.26,art('home'),{side:'left'});
  // Kitchen on the right, with stools and car keys on a ceramic tray.
  for(let i=0;i<4;i++){const z=-2.63+i*1.34;B(6.08,.50,z,1.26,.99,1.30,'#9d877a');B(5.427,.57,z,.047,.73,1.12,'#92a396');B(5.398,.79,z,.035,.035,.26,'#d7c6b1');}
  B(6.07,1.044,-.63,1.43,.12,5.48,'#eacfb0');C(6.07,-.63,1.45,5.5);
  for(let i=0;i<3;i++){B(6.47,2.32,-2.33+i*1.36,.61,.81,1.28,'#c9b69f');B(6.139,2.04,-2.33+i*1.36,.032,.035,.39,'#d6c0a8');}
  B(6.04,1.113,-1.81,.89,.03,.72,'#647777');B(6.04,1.131,-1.81,.71,.014,.53,'#a1ad9c');B(6.36,1.26,-1.81,.054,.31,.06,'#9daba0');B(6.27,1.42,-1.81,.25,.03,.054,'#aeb5a5');
  B(2.91,.55,-1.95,2.5,1.11,1.01,'#bd9376');B(2.91,1.15,-1.95,2.78,.12,1.28,'#f0d9b7');C(2.91,-1.95,2.8,1.29);
  for(const x of [2.17,3.61]){T(x,.02,-.56,.21,.061,'#a58a77');T(x,.08,-.56,.052,.59,'#aa8470');T(x,.67,-.56,.275,.11,'#699790');C(x,-.56,.54,.54);}
  T(2.55,1.22,-1.62,.248,.045,'#608581');B(2.50,1.28,-1.60,.131,.036,.069,'#e3bc74',neon);B(2.61,1.282,-1.60,.12,.033,.033,'#f3d78e',neon);
  B(2.94,2.79,-1.93,.034,.78,.034,'#9e8871');T(2.94,2.30,-1.93,.286,.19,'#9d7d62');T(2.94,2.285,-1.93,.24,.037,'#ffe4ad',12,true);
  plant(-6.05,-4.41,1.79);plant(5.84,-6.76,1.67);
  B(-4.78,.52,-6.77,.76,.13,.92,'#cb9e74');B(-4.78,.84,-7.15,.78,.61,.12,'#b88f72');C(-4.78,-6.77,.8,.96);
  // A small breakfast setting occupies the balcony beside its existing chair.
  T(-3.73,.03,-6.92,.27,.055,'#697c70');T(-3.73,.09,-6.92,.05,.57,'#748575');T(-3.73,.66,-6.92,.47,.07,'#c39e76');
  C(-3.73,-6.92,.94,.94);T(-3.64,.73,-6.96,.081,.12,'#f1dcc0');B(-3.86,.75,-6.83,.25,.035,.18,'#839285');
  // The fan's hub and tip positions share the same fixed ceiling mounting.
  T(-2.5,2.92,-.40,.07,.30,'#857366');T(-2.5,2.85,-.40,.18,.13,'#9c866d');
  const blades=[];
  for(let j=0;j<3;j++){
    const verts=[[.12,-.10],[.94,-.13],[1.02,.06],[.26,.13]].map(([r,v])=>({r,v,p:[0,2.91,0]}));
    const turn=t=>{const a=j*TAU/3+t*1.85,co=Math.cos(a),si=Math.sin(a);for(const {r,v,p} of verts){p[0]=-2.5+co*r-si*v;p[2]=-.40+si*r+co*v}};
    turn(0);const points=verts.map(v=>v.p);g.face(points,'#8a715d');
    const face=g.faces[g.faces.length-1];
    blades.push(t=>{turn(t);for(const k of [0,2])face.ctr[k]=points.reduce((n,p)=>n+p[k],0)/4});
  }
  node(2.55,-1.61,1.65,'goal','Pick up keys');node(-1.33,3.73,1.25,'music','Play a record');
  return {...g,club:false,spawn:{x:.09,z:4.7,a:.18},bounds:[-6.57,6.57,-7.72,5.20],panorama:scenery(),animate(t){for(const spin of blades)spin(t)}};
}

function stateFor(scene){return {...scene.spawn,pitch:-.045,step:0,walking:false};}
function move(scene,p,dx,dz){
  const [l,r,n,s]=scene.bounds,x=clamp(p.x+dx,l,r),z=clamp(p.z+dz,n,s);
  if(openFloor(scene,x,p.z))p.x=x;if(openFloor(scene,p.x,z))p.z=z;
}
function nearest(scene,p){
  let result=null,limit=2.04;
  for(const n of scene.nodes){const d=Math.hypot(n.x-p.x,n.z-p.z);if(d<limit){result=n;limit=d;}}
  return result;
}
function imageTri(c,img,p,q,r){
  const u1=p.u*img.width,v1=p.v*img.height,u2=q.u*img.width,v2=q.v*img.height,u3=r.u*img.width,v3=r.v*img.height;
  const x0=p.sx,y0=p.sy,x1=q.sx-x0,y1=q.sy-y0,x2=r.sx-x0,y2=r.sy-y0;
  const a=u2-u1,b=v2-v1,d=u3-u1,e=v3-v1,det=a*e-b*d;if(Math.abs(det)<.0001)return;
  const xx=(x1*e-x2*b)/det,xy=(x2*a-x1*d)/det,yx=(y1*e-y2*b)/det,yy=(y2*a-y1*d)/det;
  c.save();c.beginPath();c.moveTo(p.sx,p.sy);c.lineTo(q.sx,q.sy);c.lineTo(r.sx,r.sy);c.closePath();c.clip();
  c.transform(xx,yx,xy,yy,x0-xx*u1-xy*v1,y0-yx*u1-yy*v1);c.drawImage(img,0,0);c.restore();
}
function renderer(canvas,scene,{preview=false}={}){
  const c=canvas.getContext('2d',{alpha:preview});
  function draw(p,t,playing,camera=null){
    const rect=canvas.getBoundingClientRect(),w=Math.round(rect.width),h=Math.round(rect.height);
    if(!w||!h)return;
    const k=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(850000/(w*h)));
    if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);}
    c.setTransform(k,0,0,k,0,0);
    const baselineFocal=h/(2*Math.tan((h>w?75:64)*Math.PI/360));
    const focal=camera?.fov?h/(2*Math.tan(camera.fov*Math.PI/360)):scene.venueScene?Math.max(h/(2*Math.tan(49*Math.PI/180)),Math.min(baselineFocal,w*.84)):baselineFocal,cx=w/2,cy=h*.5;
    const cs=Math.cos(p.a),sn=Math.sin(p.a),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),eye=camera?.eye??(1.59+(p.floorY||0)+(p.walking?.025*Math.sin(p.step):0));
    const project=(a,uv)=>{
      const dx=a[0]-p.x,dz=a[2]-p.z,dy=a[1]-eye,forward=sn*dx-cs*dz;
      return {x:cs*dx+sn*dz,y:dy*cp-forward*sp,z:forward*cp+dy*sp,u:uv?uv[0]:0,v:uv?uv[1]:0};
    };
    const screen=a=>{a.sx=cx+a.x/a.z*focal;a.sy=cy-a.y/a.z*focal;return a;};
    function clip(vertices){
      let prev=vertices[vertices.length-1],out=[];
      for(const curr of vertices){
        if((curr.z>.13)!==(prev.z>.13)){
          const f=(.13-prev.z)/(curr.z-prev.z);out.push({x:mix(prev.x,curr.x,f),y:mix(prev.y,curr.y,f),z:.13,u:mix(prev.u,curr.u,f),v:mix(prev.v,curr.v,f)});
        }
        if(curr.z>.13)out.push(curr);prev=curr;
      }return out;
    }
    function projected(points){
      let arr=points.map(v=>project(v));if(arr.every(v=>v.z<=.13))return null;
      if(arr.some(v=>v.z<=.13))arr=clip(arr);if(arr.length<3)return null;
      arr.forEach(screen);
      return arr.every(v=>v.sx<0)||arr.every(v=>v.sx>w)||arr.every(v=>v.sy<0)||arr.every(v=>v.sy>h)?null:arr;
    }
    function outline(arr){
      c.beginPath();c.moveTo(arr[0].sx,arr[0].sy);for(let i=1;i<arr.length;i++)c.lineTo(arr[i].sx,arr[i].sy);c.closePath();
    }
    let aperture=null;
    if(preview){
      c.clearRect(0,0,w,h);if(!camera?.door)return false;
      aperture=projected(doorCorners(camera.door));if(!aperture)return false;
      c.save();outline(aperture);c.clip();
    }
    const expansive=!!scene.walkPaths?.length;
    function paint(list,shell=false){
      const queue=[];
      for(const s of list){
        if(preview&&s.pts.every(v=>doorDepth(camera.door,{x:v[0],z:v[2]})<.54))continue;
        if(s.opening&&doorDepth(s.opening,p)<-.24)continue;
        if(scene.viewDistance){
          const dx=s.ctr[0]-p.x,dz=s.ctr[2]-p.z,r=s.radius||0;
          // Keep distant structure in view along a concourse or trail. Small fittings
          // and articulated meshes only need to be drawn in the immediate area.
          const range=expansive?(shell?205:r>3.4?145:r>1.1?85:scene.viewDistance):scene.viewDistance;
          const far=range+r;
          if(dx*dx+dz*dz>far*far)continue;
          const ahead=sn*dx-cs*dz,across=cs*dx+sn*dz;
          if(ahead+r<0||Math.abs(across)>Math.max(0,ahead)*(w/focal*.5+.23)+r*2+2)continue;
        }
        if(s.back&&dot(s.n,[p.x-s.ctr[0],eye-s.ctr[1],p.z-s.ctr[2]])<0)continue;
        if(sn*(s.ctr[0]-p.x)-cs*(s.ctr[2]-p.z)<-Math.max(1,s.radius||0))continue;
        let arr=s.pts.map((v,i)=>project(v,s.uv?.[i]));
        if(arr.every(v=>v.z<=.13))continue;
        if(arr.some(v=>v.z<=.13))arr=clip(arr);
        arr.forEach(screen);if(arr.every(v=>v.sx<0)||arr.every(v=>v.sx>w)||arr.every(v=>v.sy<0)||arr.every(v=>v.sy>h))continue;
        queue.push({s,arr,depth:project(s.ctr).z+s.order});
      }
      queue.sort((a,b)=>b.depth-a.depth);
      for(const {s,arr} of queue){
        if(s.opening){
          const image=scene.streetView(p,{eye,fov:2*Math.atan(h/(2*focal))*180/Math.PI,opening:s.opening});
          if(image){c.save();outline(arr);c.clip();c.drawImage(image,0,0,w,h);c.restore()}
          continue;
        }
        if(s.tex){for(let i=1;i<arr.length-1;i++)imageTri(c,s.tex,arr[0],arr[i],arr[i+1]);continue;}
        c.fillStyle=s.col;c.beginPath();c.moveTo(arr[0].sx,arr[0].sy);for(let i=1;i<arr.length;i++)c.lineTo(arr[i].sx,arr[i].sy);c.closePath();c.fill();
      }
    }
    const club=scene.club;
    if(preview){c.fillStyle=scene.sky==='aquarium'?'#22495a':club?'#38293b':'#646964';c.fillRect(0,0,w,h);}
    else if(club){const base=c.createLinearGradient(0,0,0,h);base.addColorStop(0,'#33223e');base.addColorStop(1,'#543548');c.fillStyle=base;c.fillRect(0,0,w,h);}
    else if(!scene.panorama){c.fillStyle=scene.skyColor||(scene.sky==='aquarium'?'#193e50':scene.sky==='zoo'?'#b8d5d6':scene.passage?'#8599a1':'#777e79');c.fillRect(0,0,w,h)}
    else{
      const pano=scene.panorama,horizon=cy+Math.tan(p.pitch)*focal,ph=Math.max(h*1.11,focal*.83),pw=ph*pano.width/pano.height;
      c.fillStyle=scene.sky==='zoo'?'#77aeba':scene.sky==='aquarium'?'#254456':'#b2b5af';c.fillRect(0,0,w,h);
      let off=cx-pw*.55-(p.a/TAU)*pw*2-p.x*1.3;off=((off%pw)+pw)%pw-pw;
      const y=horizon-ph*230/pano.height;
      for(let x=off;x<w;x+=pw)c.drawImage(pano,x,y,pw+.5,ph);
    }
    if(!preview&&scene.paintBackdrop)scene.paintBackdrop(p,t,{eye,fov:2*Math.atan(h/(2*focal))*180/Math.PI});
    if(!preview&&scene.worldBackdrop){
      const image=scene.worldBackdrop(p,{eye:eye-(p.floorY||0),fov:2*Math.atan(h/(2*focal))*180/Math.PI});
      if(image)c.drawImage(image,0,0,w,h);
    }
    scene.animate?.(t,p);paint(scene.walls,true);
    paint(scene.streetOpenings&&!preview?[...scene.faces,...scene.streetOpenings]:scene.faces);
    if(preview){c.restore();return true}
    if(club){
      for(const side of [-1,1]){
        const apex=project([side*4.14,4.57,-7.9]),foot=project([side*(1.75+.48*Math.sin(t*(playing?1.2:.48)+side)),.02,-3.6]);
        if(apex.z<.2||foot.z<.2)continue;screen(apex);screen(foot);const radius=focal*1.04/foot.z;
        const grad=c.createLinearGradient(apex.sx,apex.sy,foot.sx,foot.sy);grad.addColorStop(0,side<0?'rgba(255,129,197,.20)':'rgba(126,240,232,.18)');grad.addColorStop(1,side<0?'rgba(255,129,197,.02)':'rgba(126,240,232,.025)');
        c.fillStyle=grad;c.beginPath();c.moveTo(apex.sx-2,apex.sy);c.lineTo(foot.sx-radius,foot.sy);c.quadraticCurveTo(foot.sx,foot.sy+radius*.42,foot.sx+radius,foot.sy);c.lineTo(apex.sx+2,apex.sy);c.fill();
      }
    }
    const goal=scene.venueScene?scene.marker:scene.nodes[0],d=goal?Math.hypot(goal.x-p.x,goal.z-p.z):0;
    if(d>1.78){
      const v=project([goal.x,goal.y+.13*Math.sin(t*2),goal.z]);if(v.z>.18){screen(v);const rr=clamp(focal*.14/v.z,5,12);
        if(v.sx>15&&v.sx<w-15&&v.sy>33&&v.sy<h-51){
          c.fillStyle='#f3c875';c.strokeStyle='#523f3d';c.lineWidth=2;c.beginPath();c.moveTo(v.sx,v.sy-rr);c.lineTo(v.sx+rr,v.sy);c.lineTo(v.sx,v.sy+rr);c.lineTo(v.sx-rr,v.sy);c.closePath();c.fill();c.stroke();
        }
      }
    }
    const edge=c.createRadialGradient(cx,cy,Math.min(w,h)*.28,cx,cy,Math.max(w,h)*.77);edge.addColorStop(0,'rgba(18,16,24,0)');edge.addColorStop(1,club?'rgba(19,12,29,.34)':'rgba(44,36,48,.16)');c.fillStyle=edge;c.fillRect(0,0,w,h);
  }
  for(const f of [...scene.faces,...scene.walls])f.radius=Math.max(...f.pts.map(v=>Math.hypot(v[0]-f.ctr[0],v[2]-f.ctr[2])));
  return draw;
}
const style=`
.ld-room{position:absolute;inset:0;z-index:50;overflow:hidden;background:#302a3b;color:#fff2de;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.ld-room[hidden]{display:none!important}.ld-room .room-tools{display:flex;gap:6px;flex-shrink:0}
.ld-room canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.ld-room .room-top{position:absolute;left:max(18px,env(safe-area-inset-left));right:max(18px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:flex-start;gap:12px;pointer-events:none}
.ld-room .room-title{padding:10px 14px 11px;border-radius:10px;background:rgba(27,23,37,.83);border:1px solid #efc8c32e;max-width:min(72vw,375px);box-shadow:0 4px 18px #10081726}
.ld-room .room-title small{display:block;color:#f2ca99;font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
.ld-room .room-title b{display:block;font-size:clamp(19px,3.1vw,26px);line-height:1.2;font-family:Georgia,serif;margin-top:2px}
.ld-room .room-title span{display:block;margin-top:4px;font-size:13px;color:#f0e1d9}
.ld-room button{font:inherit;color:#fff3df;touch-action:manipulation;cursor:pointer}
.ld-room .room-exit{pointer-events:auto;padding:12px 15px;border-radius:8px;background:#201b2bdc;border:1px solid #f6d5c540;font-weight:650;font-size:14px}
.ld-room .room-pad{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));left:max(22px,env(safe-area-inset-left));width:94px;height:94px;border-radius:50%;background:radial-gradient(ellipse,#28263699,#211d2d94);border:1px solid #fff6d96c;box-shadow:inset 0 0 0 9px #ffffff08;display:grid;place-items:center;touch-action:none}
.ld-room .room-pad i{display:block;border-radius:50%;width:39px;height:39px;border:1px solid #ffefd3a1;background:#e9d9c466;pointer-events:none}
.ld-room .room-hint{position:absolute;bottom:max(25px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);border-radius:20px;background:#211c2ba8;color:#f5e6d7;font-size:12px;padding:6px 11px;max-width:38%;text-align:center;pointer-events:none}
.ld-room .room-use{position:absolute;right:max(20px,env(safe-area-inset-right));bottom:max(30px,env(safe-area-inset-bottom));padding:14px 16px;max-width:42%;border:1px solid #f5d5aa82;border-radius:12px;background:#f4c485;color:#33263a;font-weight:800;box-shadow:0 3px 13px #170f2040}
.ld-room .room-msg{position:absolute;left:50%;top:61%;transform:translate(-50%,-50%);padding:10px 16px;max-width:86%;border-radius:9px;background:#241f31e8;color:#f2d6b3;text-align:center;font-size:14px;pointer-events:none}
.ld-room .room-fishing{position:absolute;right:max(20px,env(safe-area-inset-right));bottom:max(95px,calc(env(safe-area-inset-bottom) + 84px));background:#203638e8;border:1px solid #e0d7b46b;border-radius:9px;padding:9px 12px;font-size:13px}.ld-room .room-msg{max-width:min(78%,520px);width:max-content;line-height:1.35}.ld-room [hidden]{display:none!important}
@media(pointer:fine){.ld-room .room-pad{opacity:.63}.ld-room .room-hint{max-width:62%}}
@media(max-width:520px){.ld-room .room-pad{width:82px;height:82px;left:16px;bottom:max(18px,env(safe-area-inset-bottom))}.ld-room .room-hint{bottom:max(112px,calc(env(safe-area-inset-bottom) + 89px));max-width:90%;white-space:nowrap}}
`;

export function buildLegacyScene(kind,options={}){
  if(kind==='hotel'){
    const scene=buildHotelLobby(geometry(false),atlas,options.day);
    scene.streetWindows=[{x:7.80,z:0,y:1.07,width:10.85,height:2.21,a:-Math.PI/2}];
    return scene;
  }
  if(kind==='marina'){
    const scene=buildMarinaOffice(geometry(false),atlas(640,320,drawChannelChart),atlas(1600,490,(c,w,h)=>keysWindow(c,w,h,options.day)),options.phase===5);
    // A real window in the harbour-facing rear wall.
    scene.streetWindows=[{x:0,z:-4.44,y:1.17,width:8.71,height:1.46,a:Math.PI}];
    return scene;
  }
  if(kind==='club')return clubScene();
  const scene=apartmentScene();
  scene.streetWindows=[{x:0,z:-7.98,y:1.06,width:13.35,height:4.5,a:Math.PI}];return scene;
}
export function enterInterior(kind,onClose,options={}){
  const club=kind==='club',marina=kind==='marina',hotel=kind==='hotel',returning=options.phase===5;
  const scene=buildLegacyScene(kind,options),bridge=options.bridge,site=options.world&&legacyPlacement(options.world,kind);
  if(site&&bridge)attachRoomView(scene,site.entryLocal,site.toWorld,site.threshold,bridge);
  const app=document.getElementById('app'),overlay=document.createElement('section');overlay.className='ld-room';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  const title=hotel?'Palm Court Hotel':marina?'Key Lento Marina Office':club?'Jack of Hearts':'Bayside Apartment',goal=scene.nodes[0];
  overlay.setAttribute('aria-label',title);
  overlay.innerHTML='<style>'+style+'</style><canvas aria-label="First-person interior view"></canvas><div class="room-top"><div class="room-title"><small>Vice City</small><b></b><span></span></div><button class="room-exit" type="button">Exit</button></div><div class="room-pad" role="application" aria-label="Movement pad"><i></i></div><span class="room-hint"></span><button class="room-use" hidden type="button"></button><div class="room-msg" role="status" hidden></div>';
  const q=s=>overlay.querySelector(s),canvas=q('canvas'),subtitle=q('.room-title span'),hint=q('.room-hint'),use=q('.room-use'),pad=q('.room-pad'),knob=q('.room-pad i'),msg=q('.room-msg'),exit=q('.room-exit');
  if(bridge?.map){
    const tools=document.createElement('div'),map=document.createElement('button');tools.className='room-tools';map.className='room-exit room-world-map';map.type='button';map.textContent='Map';exit.replaceWith(tools);tools.append(map,exit);map.onclick=showWorldMap;
  }
  if(marina&&options.canFish){
    const fish=document.createElement('button');fish.className='room-fishing';fish.textContent='Meet Cal · Gone Fishing';fish.hidden=true;
    fish.onclick=()=>close('goneFishing');overlay.append(fish);
  }
  q('.room-title b').textContent=title;if(hotel)q('.room-title small').textContent='Ocean Beach';if(marina)q('.room-title small').textContent='Key Lento · Waterfront';app.append(overlay);
  const fine=window.matchMedia?.('(pointer:fine)').matches;
  hint.textContent=fine?'WASD move · ← → turn · E interact':'Move with the pad · Swipe to look';
  let id=0,closed=false,last=0,lastDraw=-1,start=0,padId=null,look=null,ax=0,ay=0,song=0,tone=null,mute=false,messageUntil=0,lastNear=null;
  try{mute=localStorage.getItem('ld-muted')==='1';}catch{}
  let chatting=false;
  const held=new Set(),p=stateFor(scene),paint=renderer(canvas,scene);
  let departing=null,saveAt=0;
  if(site&&bridge){
    const saved=options.resume,entry=site.entryLocal;
    if(saved?.id===kind&&Number.isFinite(saved.x)&&Number.isFinite(saved.z)&&openFloor(scene,saved.x,saved.z)){
      Object.assign(p,{x:saved.x,z:saved.z,a:Number.isFinite(saved.a)?saved.a:entry.a,pitch:clamp(saved.pitch||0,-.68,.75)});
    }else{
      const from=site.toLocal(options.entryWorld||site.threshold),r=entry.width*.5-.17;
      Object.assign(p,{x:clamp(from.x,entry.x-r,entry.x+r),z:clamp(from.z,entry.z-.35,entry.z),a:from.a,pitch:options.entryWorld?.pitch??p.pitch});
    }
  }
  function sync(persist=false){
    if(!site||!bridge)return;
    const record={id:kind,legacy:true,section:'entry',x:p.x,z:p.z,a:p.a,pitch:p.pitch};
    const pose={...site.toWorld(p),pitch:p.pitch};
    if(persist)bridge.enter(pose,record);else bridge.sync(pose,record);
  }
  function save(){if(!closed)sync(true)}
  sync(true);window.addEventListener('pagehide',save);
  if(club&&options.objective===false)goal.label='Talk to Dre’Quan';
  if(!hotel&&!marina&&!club&&options.objective===false)goal.label=options.canRest?'Rest at home':'Check the key tray';
  const prefix=hotel?'Meet Inez at the front desk':marina?'Find Mara at the counter':club?(options.objective===false?'Jack of Hearts · Dance floor':'Meet Dre’Quan'):(options.objective===false?'Bayside Apartment':'Collect the keys');
  function close(done){
    if(closed||departing)return;
    if(!site||!bridge){finishClose(done);return}
    const dest=site.entryLocal;
    if(Math.hypot(p.x-dest.x,p.z-dest.z)<.15){finishClose(done);return}
    const path=routeToNode(scene,p,dest);
    if(!path||!path.length||Math.hypot(path.at(-1).x-dest.x,path.at(-1).z-dest.z)>.10){announce('Walk to the front door to return to the street.');return}
    departing={done,path,i:0};chatting=false;clear();use.hidden=true;msg.hidden=true;exit.disabled=true;
    subtitle.textContent='Walking to the street entrance';
    const fish=q('.room-fishing');if(fish)fish.hidden=true;
  }
  function finishClose(done){
    if(closed)return;closed=true;cancelAnimationFrame(id);window.removeEventListener('pagehide',save);
    if(site&&bridge){
      const d=site.entryLocal,r=d.width*.5-.16;
      const feet=site.toWorld({x:clamp(p.x,d.x-r,d.x+r),z:d.z+.12,a:p.a});bridge.leave({...feet,pitch:p.pitch});
    }
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',clear);
    if(tone)tone.close().catch(()=>{});overlay.remove();onClose?.(done);
  }
  function announce(text){msg.textContent=text;msg.hidden=false;messageUntil=performance.now()+2600;}
  function cue(){
    song=song%3+1;announce((club?'On the decks':'Now spinning')+' · '+['Night Ferry','After Hours','Coastal FM'][song-1]);
    if(mute)return;
    try{
      const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
      tone=tone||new Context();tone.resume().catch(()=>{});const t=tone.currentTime,root=[146.83,164.81,130.81][song-1];
      for(let i=0;i<12;i++){const osc=tone.createOscillator(),vol=tone.createGain(),at=t+i*.205;osc.type=i%3?'sine':'triangle';osc.frequency.value=root*[1,1.5,1.25,1.875,1.5,2][i%6];vol.gain.setValueAtTime(.0001,at);vol.gain.exponentialRampToValueAtTime(.032,at+.013);vol.gain.exponentialRampToValueAtTime(.0001,at+.20);osc.connect(vol);vol.connect(tone.destination);osc.start(at);osc.stop(at+.22);}
    }catch{}
  }
  function interact(){
    if(departing)return;
    const n=nearest(scene,p);
    if(hotel&&n?.kind==='ferry'){announce('Pelican Pier · The passenger ferry boards beside the terminal clock.');return}
    if(hotel&&n?.kind==='terrace'){announce('Guest · I always ask for the terrace. You can watch the ferry come in from this table.');return}
    if(hotel&&n?.kind==='goal'){
      const available=!(options.phase>0)&&options.available!==false;
      if(chatting){close(available);return}
      chatting=true;clear();
      const message=available?'Our ferry guest is checking out. Pick up the claim tags by the luggage cart. One of you can bring the coupe around while the other stays with the bags.':
        options.phase>0?'Your claim tags are on the curbside ticket. The guest is going to Pelican Pier.':'Come back after your current job. We can always use another pair of hands on the curb.';
      msg.textContent='Inez · '+message;msg.hidden=false;messageUntil=Infinity;
      subtitle.textContent=available?'Late Checkout · Valet desk':'Palm Court · Front desk';
      use.textContent=available?'Take the valet job':'Back to the hotel entrance';
      if(available)options.speak?.('hotel-inez');
      return;
    }
    if(marina&&n?.kind==='chart'){announce('Follow the marked channel from the pier to the sample buoy.');return}
    if(marina&&n?.kind==='goal'){
      if(options.available===false){announce('Mara · Come back when you’ve finished your current job.');return}
      if(chatting){close(true);return}
      chatting=true;clear();const fish=q('.room-fishing');if(fish)fish.hidden=true;
      const onJob=options.phase>0&&!returning;
      const words=returning?'That will do it. I can get this over to the lab before they close. Your pay is on the counter.':onJob?'The launch is yours. Bring the channel sample back here when you’re finished.':'Good, there are two of you. I need a sample from the channel buoy. One of you keep the launch steady. The other can take the line.';
      msg.textContent='Mara · '+words;msg.hidden=false;messageUntil=Infinity;
      subtitle.textContent=returning?'Low Tide · Job complete':'Low Tide · Channel survey';
      use.textContent=returning?'Collect $260':onJob?'Back to the dock':'Take the job';
      if(!onJob)options.speak?.(returning?'office-return':'office-outbound');
      return;
    }
    if(n?.kind==='goal'){
      if(club&&options.objective===false){announce('Dre’Quan · Enjoy the music.');return}
      if(!club&&options.objective===false&&!options.canRest){announce('Your spare keys are on the kitchen counter.');return}
      close(true);
    }else if(n?.kind==='music')cue();else announce(prefix+' · follow the gold diamond');}
  function key(e){
    if(bridge?.active?.()===false||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
    if((k==='tab'||k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
    if(k==='tab')return;e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='keyup'){held.delete(k);return;}held.add(k);if(e.repeat)return;
    if(k==='m'&&bridge?.map){showWorldMap();return}
    if(k==='escape')close(false);if(k==='e'||k===' ')interact();
  }
  function showWorldMap(){clear();bridge.map();overlay.hidden=bridge.active?.()===false;}
  function clear(){bridge?.arrival?.input.clear();held.clear();look=null;padId=null;ax=ay=0;knob.style.transform='';}
  function padMove(e){
    if(e.pointerId!==padId)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.38),y=(r.top+r.height/2-e.clientY)/(r.height*.38),m=Math.max(1,Math.hypot(x,y));
    ax=x/m;ay=y/m;knob.style.transform='translate('+ax*23+'px,'+(-ay*23)+'px)';
  }
  pad.onpointerdown=e=>{if(padId!==null||chatting||departing)return;e.preventDefault();padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e);};pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId!==padId)return;padId=null;ax=ay=0;knob.style.transform='';};
  canvas.onpointerdown=e=>{if(look||chatting)return;e.preventDefault();look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!look||look.id!==e.pointerId)return;const scale=Math.min(.009,4.5/Math.max(360,canvas.clientWidth));p.a+=horizontalLook(e.clientX-look.x,scale);p.pitch=clamp(p.pitch+verticalLook(e.clientY-look.y,scale*.79),-.68,.75);look.x=e.clientX;look.y=e.clientY;};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null;};
  exit.onclick=()=>close(false);use.onclick=interact;
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',clear);
  function frame(now){
    if(closed)return;
    if(bridge?.active?.()===false){clear();overlay.hidden=true;last=now;id=requestAnimationFrame(frame);return}
    overlay.hidden=false;
    if(chatting){if(now-lastDraw>=40){paint(p,(now-start)/1000,song);lastDraw=now}id=requestAnimationFrame(frame);return}if(!start)start=now;const dt=Math.min(.055,(now-(last||now))/1000);last=now;
    const arrival=bridge?.arrival?.input.read();
    const f=(arrival?.y||0)+ay+Number(held.has('w')||held.has('arrowup'))-Number(held.has('s')||held.has('arrowdown')),s=(arrival?.x||0)+ax+Number(held.has('d'))-Number(held.has('a')),m=Math.max(1,Math.hypot(f,s));
    p.a+=(Number(held.has('arrowright'))-Number(held.has('arrowleft')))*dt*1.79;p.a=Math.atan2(Math.sin(p.a),Math.cos(p.a));
    const v=dt*(held.has('shift')||arrival?.run?4.9:3.48)/m,cs=Math.cos(p.a),sn=Math.sin(p.a);
    if(departing){
      const target=departing.path[departing.i],dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz),travel=Math.min(dt*4.25,d);
      if(d>.001){
        const angle=Math.atan2(dx,-dz),turn=Math.atan2(Math.sin(angle-p.a),Math.cos(angle-p.a));
        p.a+=turn*Math.min(1,dt*8);move(scene,p,dx*travel/d,dz*travel/d);p.step+=dt*10;
      }
      p.walking=true;
      if(Math.hypot(target.x-p.x,target.z-p.z)<.055){departing.i++;if(departing.i>=departing.path.length){finishClose(departing.done);return}}
      sync(now>=saveAt);if(now>=saveAt)saveAt=now+8000;
      if(now-lastDraw>=29){paint(p,(now-start)/1000,song);lastDraw=now}
      id=requestAnimationFrame(frame);return;
    }
    const dz=(-cs*f+sn*s)*v;
    move(scene,p,(sn*f+cs*s)*v,dz);p.walking=!!(Math.abs(f)+Math.abs(s)>.04);if(p.walking)p.step+=dt*8.6;
    if(site&&bridge&&dz>0&&p.z>=site.entryLocal.z-.009&&Math.abs(p.x-site.entryLocal.x)<site.portalWidth*.5-.16){bridge.captureExit?.(held,padId,pad,ax,ay);finishClose(false);return}
    sync(now>=saveAt);if(now>=saveAt)saveAt=now+8000;
    const d=Math.hypot(goal.x-p.x,goal.z-p.z),n=nearest(scene,p);
    subtitle.textContent=prefix+' · '+Math.max(1,Math.ceil(d))+' m';
    if(n!==lastNear){lastNear=n;const fish=q('.room-fishing');if(fish)fish.hidden=n?.kind!=='goal';use.hidden=!n;if(n)use.textContent=n.label;}
    if(now>messageUntil)msg.hidden=true;if(now-start>8500)hint.hidden=true;
    if(now-lastDraw>=29){paint(p,(now-start)/1000,song);lastDraw=now;}
    id=requestAnimationFrame(frame);
  }
  overlay.tabIndex=-1;overlay.focus({preventScroll:true});id=requestAnimationFrame(frame);
  return ()=>close(false);
}

export {geometry,atlas,stateFor,move,nearest,renderer,style as roomStyle};
