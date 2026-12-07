import {suitcaseMesh} from './hotel-luggage.js';
// One lightweight rig supplies both renderers. Meshes are built once per outfit,
// pose and detail level; walking, gestures and neck turns are animated at draw time.
const TAU=2*Math.PI, geometry=new Map();
const hues=['#b57c5d','#dba986','#825637','#c39172','#9f6d4b'];
const hairs=['#382a24','#43342c','#292627','#5b4133','#5b5147'];
const armedPoses=new Set(['aim','fire','reload']);
const actionPoses=new Set(['drive','ride','pull','eject','down','rise','board','unboard','punch','block','hit','restrain','surrender',...armedPoses]);
const poseOf=p=>p.carryParcel&&!p.swimming&&(!p.pose||p.pose==='walk'||p.pose==='idle'||p.pose==='watch')?'carry':p.pose||'idle';
const meshPose=p=>armedPoses.has(p.pose)?'armed':actionPoses.has(p.pose)?'idle':poseOf(p);
const mix=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f);
const add=(a,b)=>a.map((n,i)=>n+b[i]);
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(n=>n/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function actorKey(p,detail=true){
  return [p.lead||'',p.officer?'uniform':p.role||'',p.color||'#ca8074',meshPose(p),detail?1:0].join('/');
}
export function actorGeometry(p,detail=true){
  const key=actorKey(p,detail);
  if(geometry.has(key))return geometry.get(key);
  const vertices=[],faces=[],lookup=new Map();
  function face(points,color,bone=0){
    const ids=points.map(pt=>{const k=pt.join(',')+':'+bone;
      if(lookup.has(k))return lookup.get(k);
      const i=vertices.length;vertices.push([...pt,bone]);lookup.set(k,i);return i;});
    faces.push({ids,color,bone});
  }
  function loft(rings,color,bone,cap=true){
    if(!detail&&rings.length>4)rings=[rings[0],rings[Math.floor(rings.length*.4)],rings[rings.length-2],rings.at(-1)];

    for(let i=0;i<rings.length-1;i++)for(let j=0;j<rings[i].length;j++){
      const n=(j+1)%rings[i].length;
      face([rings[i][j],rings[i+1][j],rings[i+1][n],rings[i][n]],color,bone);
    }
    if(cap){face(rings[0],color,bone);face(rings.at(-1).slice().reverse(),color,bone)}
  }
  // Elliptical sections taper the jaw, shoulders, pelvis, arms and calves.
  function section(x,y,z,rx,rz,n=detail?10:6){
    return Array.from({length:n},(_,i)=>{const a=TAU*(i+.5)/n;return [x+Math.sin(a)*rx,y,z-Math.cos(a)*rz]});
  }
  function box(x,y,z,w,h,d,c,bone=0){
    const ring=y=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    loft([ring(y-h/2),ring(y+h/2)],c,bone);
  }
  function tube(a,b,r1,r2,col,bone,n=detail?6:4){
    const dir=unit(b.map((v,i)=>v-a[i]));
    const side=unit(cross(dir,Math.abs(dir[2])>.91?[1,0,0]:[0,0,1])),up=cross(side,dir);
    const ring=(p,r)=>Array.from({length:n},(_,i)=>{const angle=TAU*i/n;return p.map((v,k)=>v+r*(side[k]*Math.cos(angle)+up[k]*Math.sin(angle)))});
    loft([ring(a,r1),ring(b,r2)],col,bone,detail);
  }
  const seed=parseInt((p.color||'#9c7875').slice(1),16)||0,skinId=(seed^(seed>>8))%5;
  const concierge=p.role==='concierge';
  const lucia=p.lead==='Lucia',jason=p.lead==='Jason',cop=!!p.officer,worker=p.role==='deckhand'||p.role==='owner';
  const skin=p.role==='performer'?'#965e47':lucia?'#c48d70':jason?'#d3a07e':hues[skinId],hair=lucia?'#392927':jason?'#513c31':hairs[skinId];
  const coat=cop?'#33495c':lucia?'#b1574c':jason?'#b5b99e':p.color||'#ca8074';
  const pants=cop?'#2a3547':lucia?'#456474':jason?'#4a5558':worker?'#566252':['#40535c','#63564d','#4a4850'][seed%3];
  const pose=meshPose(p),seated=pose==='sit'||pose==='helm',lean=pose==='line'||pose==='fish';
  const base=seated?-.34:0,depth=lean?-.11:0;
  const shoulderY=1.45+base,shoulderZ=depth,hipY=.88+base;
  const host=p.role==='performer',keeper=p.role==='keeper';
  const slim=lucia||concierge||!cop&&!worker&&!jason&&!host&&seed%4===1;
  const chest=slim?.211:cop||host?.248:.232,hips=slim?.204:.182;
  const outfit=cop||worker||concierge||keeper?'uniform':lucia?'tank':jason?'overshirt':['tee','overshirt','jacket','tank'][seed%4];
  const pivots={0:[0,hipY,0],33:[0,hipY+.08,0]};
  for(const s of [-1,1]){
    const hip=s<0?10:11,shin=s<0?14:15,foot=s<0?34:35;
    const X=s*.105,kz=seated?-.35:-.020,az=seated?-.36:.015,ky=seated?.45:.49;
    pivots[hip]=[X,hipY,0];pivots[shin]=[s*.116,ky,kz];pivots[foot]=[s*.123,.122,az];
    // The thigh widens below the hip; the calf peaks behind the shin and tapers into the ankle.
    loft([section(X,hipY+.047,.015,.111,.126),section(X,hipY-.082,seated?-.14:.011,.116,.121),
      section(s*.116,ky+.035,kz,.084,.086),section(s*.116,ky-.027,kz,.079,.083)].reverse(),pants,hip,false);
    loft([section(s*.116,ky+.032,kz,.077,.085),section(s*.12,ky-.109,kz+.035,.086,.098),
      section(s*.123,.143,az,.063,.068),section(s*.123,.117,az,.071,.071)].reverse(),pants,shin,false);
    const shoe=lucia?'#e0d5c3':worker?'#785943':jason?'#705746':'#34393e';
    if(!detail){
      loft([section(s*.123,.031,az-.045,.083,.15,5),section(s*.123,.080,az-.051,.084,.15,5),section(s*.123,.147,az+.004,.065,.080,5)],shoe,foot);continue;
    }
    loft([section(s*.123,.031,az-.045,.082,.154,6),section(s*.123,.069,az-.053,.087,.167,6)],'#444341',foot);
    loft([section(s*.123,.064,az-.048,.087,.160,6),section(s*.123,.101,az-.025,.083,.145,6),
      section(s*.123,.154,az+.003,.066,.084,6)],shoe,foot);
  }
  loft([section(0,hipY-.107,.022,hips*.88,.119),section(0,hipY+.014,.025,hips*1.03,.153),section(0,hipY+.115,.011,hips*.92,.135)],pants,0);
  loft([section(0,hipY+.068,.003,hips*1.03,.147),section(0,1.082+base,.008,slim?.151:.182,.128),
    section(0,1.23+base,depth*.53-.014,chest*.92,.160),section(0,1.375+base,depth*.84-.006,chest,.155),
    section(0,1.431+base,depth,chest*.99,.123),section(0,1.478+base,depth+.009,chest*.61,.098),
    section(0,1.495+base,depth+.012,.082,.076)],coat,33);
  if(detail){
    loft([section(0,hipY+.05,.01,hips*1.025,.145),section(0,hipY+.087,.009,hips*1.037,.15)],cop?'#2e3535':pants,0,false);
    if(outfit==='jacket'||outfit==='overshirt'){
      const tee=jason?'#d2cfb7':'#ccbea3';
      face([[-.097,1.46+base,depth-.092],[.080,1.46+base,depth-.095],[.04,1.36+base,depth-.158],[-.036,1.36+base,depth-.159]],tee,33);
      face([[-.036,1.36+base,depth-.159],[.04,1.36+base,depth-.158],[.04,1.23+base,depth*.53-.169],[-.03,1.23+base,depth*.53-.169]],tee,33);
      for(const k of [-1,1])face([[k*.083,1.47+base,depth-.10],[k*.139,1.44+base,depth-.112],[k*.112,1.378+base,depth-.143],[k*.035,1.355+base,depth-.162]],coat,33);
    }
    if(cop||keeper)for(const k of [-1,1])box(k*.199,hipY+.044,.001,.058,.114,.089,'#394341');
  }
  const headStart=1.52+base,headZ=depth-.024,headBone=32;
  pivots[32]=[0,headStart,headZ+.012];
  loft([section(0,1.455+base,depth+.012,.071,.064),section(0,headStart+.067,headZ+.012,.065,.066)],skin,33);
  // Flatten the face, narrow the temples and sweep the chin forward from the throat.
  const hn=detail?12:8,hw=slim?.94:host?1.07:1;
  const head=(y,cz,rx,rz)=>section(0,headStart+y,headZ+cz,rx*hw,rz,hn);
  loft([head(.004,-.031,.055,.071),head(.050,-.023,.088,.089),head(.098,-.017,.112,.104),
    head(.151,-.004,.117,.118),head(.193,.004,.116,.121),head(.234,.008,.108,.113),
    head(.260,.009,.086,.083)],skin,headBone);
  const style=lucia||concierge?'tie':host?'fade':['crop','waves','bob','part','tie'][skinId];
  const hairline=head(style==='bob'?.11:.168,.006,.122,.124);
  for(const pt of hairline){
    const front=Math.max(-1,Math.min(1,(headZ-pt[2])/.12));
    pt[1]+=front*(style==='bob'?.102:.047)+(style==='part'?pt[0]*.13:-Math.abs(pt[0])*.06)+.008*Math.sin(pt[0]*42+skinId);
  }
  loft([hairline,head(.233,.013,.122,.123),head(style==='waves'?.286:.271,.016,.092,.096),head(style==='waves'?.302:.280,.015,.04,.049)],hair,headBone);
  if(detail&&(style==='tie'||style==='bob'||style==='part')){
    for(const side of [-1,1]){
      const curl=(x,y,z)=>[side*x*hw,headStart+y,headZ+z];
      const strand=[curl(.066,.228,-.100),curl(.114,.201,-.064),curl(.120,.146,-.027),curl(.113,.112,-.046),curl(.094,.177,-.077)];
      face(side<0?strand:strand.reverse(),hair,headBone);
    }
  }
  if(style==='tie'){
    tube([0,headStart+.184,headZ+.099],[.014,headStart+.164,headZ+.175],.058,.067,hair,headBone);
    tube([.014,headStart+.164,headZ+.162],[.025,headStart+.009,headZ+.152],.060,.029,hair,headBone);
  }
  if(cop||worker||jason||keeper){
    const cap=cop?'#233948':keeper?'#847951':worker?'#52767c':'#696e55';
    loft([head(.204,.001,.134,.133),head(.265,.001,.124,.117),head(.286,.01,.071,.075)],cap,headBone);
    const bill=[[0,.207,-.215],[-.092,.210,-.185],[-.109,.214,-.092],[.109,.214,-.092],[.092,.210,-.185]].map(([x,y,z])=>[x,headStart+y,headZ+z]);
    face(bill,cap,headBone);face(bill.slice().reverse(),cap,headBone);
  }
  for(const k of [-1,1]){
    const eye=host?'#32333d':'#e4cbb1',z=headZ-.117;
    const eyeShape=[[.025,.141,-.001],[.047,.148,-.002],[.073,.143,.010],[.050,.136,.002]].map(([x,y,d])=>[k*x,headStart+y,z+d]);
    face(k>0?eyeShape:eyeShape.reverse(),eye,headBone);
    if(detail){
      box(k*.048,headStart+.143,z-.001,.012,.013,.008,'#3c3830',headBone);
      const brow=[[.024,.163,-.002],[.067,.171,.004],[.080,.162,.011],[.032,.155,-.002]].map(([x,y,d])=>[k*x,headStart+y,z+d]);
      face(k>0?brow:brow.reverse(),hair,headBone);
      const cheek=[[.034,.119,-.115],[.073,.132,-.102],[.090,.115,-.090],[.057,.090,-.107]].map(([x,y,z])=>[x*k,headStart+y,headZ+z]);
      face(k>0?cheek:cheek.reverse(),skin,headBone);
      tube([k*.111,headStart+.152,headZ+.010],[k*.113,headStart+.104,headZ+.008],.021,.014,skin,headBone);
    }
  }
  const tip=[0,headStart+.103,headZ-.149],bridge=[0,headStart+.164,headZ-.119],l=[-.026,headStart+.097,headZ-.112],r=[.026,headStart+.097,headZ-.112];
  face([bridge,tip,l],skin,32);face([bridge,r,tip],skin,32);face([l,tip,r],skin,32);
  if(detail){
    face([[-.037,headStart+.064,headZ-.115],[0,headStart+.071,headZ-.126],[.037,headStart+.063,headZ-.115],[0,headStart+.058,headZ-.12]],'#97675d',32);
    if(host)box(0,headStart+.149,headZ-.123,.186,.039,.019,'#34303a',32);
    face([[.079,1.465+base,depth-.113],[0,1.355+base,depth-.15],[-.079,1.465+base,depth-.113]],lucia||outfit==='tank'?skin:'#d9d4bd',33);
    if(lucia||outfit==='tank'){
      // Sleeveless armholes follow the top of the deltoid to its attachment.
      for(const k of [-1,1]){
        const panel=[[.128,1.462,-.084],[.194,1.432,-.062],[.206,1.382,-.055],[.158,1.404,-.103]].map(([x,y,z])=>[k*x,y+base,z+depth]);
        face(k>0?panel:panel.reverse(),skin,33);
      }
    }
    box(0,.96+base,-.137,.051,.038,.018,'#a18d6e');if(cop)box(-.094,1.365+base,depth-.141,.045,.066,.014,'#dcbb72',33);
    if(concierge){
      face([[0,1.35,-.155],[-.09,1.463,-.12],[-.153,1.38,-.131]],'#d5b586');
      face([[0,1.35,-.155],[.153,1.38,-.131],[.09,1.463,-.12]],'#d5b586');
      box(.127,1.312,-.142,.066,.025,.012,'#e2ca8d');
    }
    if(worker)for(const s of [-1,1])box(s*.134,1.29+base,depth-.117,.034,.29,.014,'#dfb972');
  }
  for(const s of [-1,1]){
    const bone=s<0?12:13,fore=s<0?16:17,shoulder=[s*chest*.86,shoulderY-.036,shoulderZ+.003];
    let elbow=[s*.246,shoulderY-.292,shoulderZ+.013],hand=[s*.235,shoulderY-.534,shoulderZ-.032];
    if(pose==='watch'||pose==='talk'){
      if(s>0){elbow=[.30,shoulderY-.215,depth-.057];hand=[.23,shoulderY-.17,depth-.284]}
    }else if(pose==='dance'){
      elbow=[s*.36,shoulderY-.12,depth-.05];hand=[s*.43,shoulderY+(s>0?.18:-.02),depth-.18];
    }else if(pose==='phone'&&s>0){
      elbow=[.352,shoulderY-.160,depth-.064];hand=[.152,shoulderY+.124,depth-.043];
    }else if(pose==='wave'&&s>0){
      elbow=[.366,shoulderY+.074,depth-.04];hand=[.378,shoulderY+.341,depth-.088];
    }else if(pose==='luggage'&&s>0){
      elbow=[.286,shoulderY-.254,.102];hand=[.332,shoulderY-.532,.166];
    }else if(pose==='handlebags'||pose==='carry'||pose==='helm'||pose==='line'||pose==='fish'){
      elbow=[s*.279,shoulderY-.232,depth-.058];hand=[s*(pose==='fish'?.091:.177),shoulderY-.231,depth-.344];
    }else if(seated){elbow=[s*.246,shoulderY-.259,depth+.016];hand=[s*.161,shoulderY-.365,depth-.245]}
    pivots[bone]=shoulder;pivots[fore]=elbow;
    const tank=outfit==='tank',sleeveEnd=mix(shoulder,elbow,.58);
    // Separate the deltoid, biceps, forearm taper and palm across the elbow joint.
    if(!detail){tube(shoulder,sleeveEnd,.085,.072,tank?skin:coat,bone);}
    else{tube(shoulder,mix(shoulder,elbow,.29),slim?.071:.087,slim?.077:.094,tank?skin:coat,bone);
    tube(mix(shoulder,elbow,.29),sleeveEnd,slim?.077:.094,slim?.062:.075,tank?skin:coat,bone);}
    tube(sleeveEnd,elbow,slim?.059:.070,.052,tank||outfit==='tee'||keeper||worker?skin:coat,bone);
    if(detail){tube(elbow,mix(elbow,hand,.27),.052,.059,skin,fore);tube(mix(elbow,hand,.27),hand,.059,.033,skin,fore);}
    else tube(elbow,hand,.060,.035,skin,fore);
    const handEnd=add(hand,[s*.004,-.069,-.019]);
    tube(hand,handEnd,.041,.036,skin,fore);
    if(detail)tube(add(hand,[-s*.024,-.008,-.008]),add(hand,[-s*.048,-.045,-.029]),.020,.013,skin,fore,5);
    if(s>0&&pose==='armed'){
      // The prop shares the palm transform so the slide tracks the wrist.
      box(hand[0],hand[1]-.091,hand[2]-.037,.047,.166,.052,'#303b40',fore);
      box(hand[0],hand[1]-.050,hand[2]-.006,.042,.046,.089,'#383a38',fore);
      if(detail)box(hand[0],hand[1]-.139,hand[2]-.064,.023,.036,.011,'#748084',fore);
    }
    if(s>0&&pose==='phone'){box(hand[0]-.016,hand[1]+.021,hand[2]-.017,.02,.138,.076,'#242d37',fore)}
    if(s<0&&pose==='fish'){tube(hand,add(hand,[.12,.94,-1.36]),.018,.007,'#75513a',fore);tube(add(hand,[.12,.94,-1.36]),add(hand,[.11,-.17,-1.64]),.004,.004,'#c3cfb9',fore,3)}
  }
  if(pose==='luggage'){
    const caseFaces=suitcaseMesh(seed%2?'#718e8d':'#aa7456',true);
    const co=.9523,si=.3052;
    for(const f of caseFaces)
      face(f.points.map(([x,y,z])=>[x+.332,Math.max(.012,y*co+z*si),.415+z*co-y*si]),f.color);
  }
  if(pose==='carry'){box(0,shoulderY-.356,depth-.345,.43,.219,.33,'#aa805b');for(const s of [-1,1])box(s*.13,shoulderY-.24,depth-.35,.03,.014,.33,'#e4b877')}
  if(pose==='line')for(let j=0;j<(detail?3:1);j++){
    const points=Array.from({length:9},(_,i)=>[.143+.074*Math.cos(TAU*i/9),shoulderY-.245-.098*(1+Math.sin(TAU*i/9)),depth-.358-j*.012]);
    points.forEach((v,i)=>tube(v,points[(i+1)%points.length],.009,.009,'#d5bb86',0,3));
  }
  const soles=vertices.filter(v=>(v[3]===34||v[3]===35)&&v[1]<.032);
  const result={vertices,faces,headZ,pivots,soles,key};geometry.set(key,result);return result;
}
// The software renderer, indoor scenes and WebGL use the same small palette of
// rigid joint transforms. A child receives its parent's movement before the
// complete actor is placed on the street or in a seat.
const order=[0,33,32,10,11,14,15,34,35,12,13,16,17];
const jointIndex=Object.fromEntries(order.map((bone,i)=>[bone,i]));
export const actorMaterial=bone=>-1-jointIndex[bone];
const motions=new WeakMap();
const clamp=n=>Math.max(0,Math.min(1,n));
function ramp(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
function joint(m,bone,parent,p,x,y,z,dx=0,dy=0,dz=0){
  const off=jointIndex[bone]*16,par=jointIndex[parent]*16;
  const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
  const a=cz*cy,b=sz*cy,c=sy,d=-cz*sy*sx-sz*cx,e=-sz*sy*sx+cz*cx,f=cy*sx;
  const g=-cz*sy*cx+sz*sx,h=-sz*sy*cx-cz*sx,i=cy*cx;
  const tx=p[0]*(1-a)-p[1]*d-p[2]*g+dx,ty=p[1]*(1-e)-p[0]*b-p[2]*h+dy,tz=p[2]*(1-i)-p[0]*c-p[1]*f+dz;
  if(parent===null){
    m[off]=a;m[off+1]=b;m[off+2]=c;m[off+4]=d;m[off+5]=e;m[off+6]=f;
    m[off+8]=g;m[off+9]=h;m[off+10]=i;m[off+12]=tx;m[off+13]=ty;m[off+14]=tz;
  }else for(let k=0;k<3;k++){
    const l=m[par+k],v=m[par+4+k],w=m[par+8+k];
    m[off+k]=l*a+v*b+w*c;m[off+4+k]=l*d+v*e+w*f;m[off+8+k]=l*g+v*h+w*i;
    m[off+12+k]=l*tx+v*ty+w*tz+m[par+12+k];
  }
  m[off+15]=1;
}
export function actorElevation(p,time){
  if(Number.isFinite(p.y))return p.y;
  return p.swimming?(p.walk?-1.29:-1.49)+.035*Math.sin(time*2.4):0;
}
export function actorMovement(p,time,mesh=actorGeometry(p,false)){
  let state=motions.get(p);
  if(!state){state={matrices:new Float32Array(order.length*16)};motions.set(p,state)}
  let pose=poseOf(p),t=clamp(p.actionT||0);
  if(p.fallen>0&&!actionPoses.has(pose)){
    if(!state.lastFallen||p.fallen>state.lastFallen)state.fallStart=p.fallen;
    const elapsed=state.fallStart-p.fallen;
    pose=p.fallen<.9?'rise':elapsed<.47?'stumble':'down';
    t=pose==='rise'?1-p.fallen/.9:clamp(elapsed/.47);
  }
  state.lastFallen=Math.max(0,p.fallen||0);
  const m=state.matrices,j=mesh.pivots;
  const phase=p.walk||time*2.15+((p.x||0)%4)*.7,beat=Math.sin(phase),glance=Math.sin(time*.81+((p.z||0)%6));
  const exit=pose==='unboard',ride=pose==='ride',drive=pose==='drive',board=pose==='board',pull=pose==='pull',eject=pose==='eject',rising=pose==='rise',down=pose==='down';
  const fall=eject?ramp(t,.17,.85):pose==='stumble'?ramp(t,0,1):down?1:rising?1-ramp(t,.13,.94):0;
  const seated=drive||ride?1:exit?1-ramp(t,.13,.92):board?ramp(t,.10,.93):eject?1-ramp(t,.05,.68):0;
  const reach=pull?ramp(t,0,.28)*(1-ramp(t,.70,1)):0;
  const tug=pull?ramp(t,.29,.62)*(1-ramp(t,.62,1)):0;
  const crouch=rising?Math.sin(Math.PI*t):exit?.53*Math.sin(Math.PI*t):board?Math.sin(Math.PI*t)*.65:0;
  const impact=eject?Math.sin(Math.PI*ramp(t,.66,1))*.075:0;
  const melee=pose==='punch',guard=pose==='block'||pose==='restrain',hit=pose==='hit';
  const aiming=pose==='aim'||pose==='fire',reload=pose==='reload';
  const jab=melee?ramp(t,.16,.38)*(1-ramp(t,.40,.89)):0,windup=melee?Math.sin(Math.PI*ramp(t,0,.22)):0;
  const recoil=pose==='fire'?Math.sin(Math.PI*ramp(t,0,.67)):0;
  const flinch=hit?Math.sin(Math.PI*ramp(t,0,.95)):0;
  const load=reload?Math.sin(Math.PI*t):0,weight=melee||guard||aiming||reload?.085:0;
  const exitStep=exit?Math.sin(Math.PI*t):0,doorSide=p.doorSide||-1;
  const walking=!!p.walk&&(!actionPoses.has(pose)||aiming||melee||guard||reload)&&pose!=='sit'&&pose!=='helm';
  const swim=p.swimming?1:0,crawl=swim&&p.walk?1:0;
  const run=walking&&!swim?clamp(((Math.abs(p.speed)||2)-(p.lead?5.6:1.8))/(p.lead?2.4:1.2)):0;
  const gait=walking&&!swim?(p.gaitBlend??1)*Math.min(1.38,Math.max(.72,Math.abs(p.speed||2)*.42))*(pose==='carry'?.64:aiming||guard?.55:1):0;
  const dance=pose==='dance'?1:0,breath=Math.sin(time*1.83+((p.x||0)%5));
  const sway=gait*.035*beat+dance*.105*beat;
  const rootPitch=fall*1.49-run*.13-swim*.26-crawl*.70-seated*.025-crouch*.41-reach*.24+tug*.40+.26*flinch-.13*jab-.06*weight;
  joint(m,0,null,j[0],rootPitch,.041*gait*beat+.13*windup-.27*jab,fall*.105+sway+.15*flinch-.13*exitStep*doorSide,
    .011*gait*beat,-.371*seated-.68*fall-.22*crouch-.045*reach-weight-.017*gait*(1+Math.cos(phase*2))+impact,0);
  joint(m,33,0,j[33],.008*breath+.12*seated-.09*run+.09*crawl*Math.cos(phase)-.11*reach+.17*tug+.11*recoil-.14*jab+.20*flinch,-.115*gait*beat+.24*crawl*Math.sin(phase)+.105*dance*Math.sin(phase*.65)+.22*tug+.30*windup-.45*jab+.17*exitStep*doorSide,-sway*.55+.09*flinch);
  const gaze=(pose==='watch'?.30:pose==='talk'?.23:.13-.058*seated)*glance;
  joint(m,32,33,j[32],.021*breath+.08*fall-.06*tug+.44*crawl+((pose==='talk'||pose==='line')?.047*Math.sin(time*2.3):0)+.09*recoil-.15*load-.09*flinch,
    gaze*(aiming||melee?.12:1)-.11*tug+.19*jab+exitStep*doorSide*.23+(board?-.25*Math.sin(t*Math.PI):0),.023*glance-.07*fall);
  for(let side=0;side<2;side++){
    const sign=side===0?-1:1,cycle=phase+side*Math.PI;
    const stride=gait*Math.sin(cycle),swing=gait*Math.max(0,Math.sin(cycle+.84)),brace=Math.sin(Math.PI*fall);
    const thigh=(.56+.16*run)*stride+swim*(.22+.24*Math.sin(cycle))+1.49*seated+.48*crouch+.37*fall+(down?.027*breath:0)+.67*weight+(melee?(side?.13:-.17)*jab:0)+exitStep*(sign===doorSide?.33:-.20);
    const knee=-(.71+.39*run)*swing-swim*(.32+.30*Math.max(0,Math.sin(cycle+.5)))-1.63*seated-.99*crouch-fall*(side?.40:.63)-1.13*weight-exitStep*(sign===doorSide?.17:.42);
    joint(m,10+side,0,j[10+side],thigh,0,sign*(.025*gait+fall*(side?.17:.28)+.04*seated+.26*exitStep*(sign===doorSide?1:.4)));
    joint(m,14+side,10+side,j[14+side],knee,0,0);
    joint(m,34+side,14+side,j[34+side],-.33*stride+.25*swing+.12*seated,0,0);
    let upper=-stride*(.46+.24*run),elbow=.035+run*.74+.28*Math.max(0,-stride),spread=.012*sign;
    if(swim){
      upper=crawl?(1.11+1.48*Math.cos(cycle)):.43+.18*Math.cos(cycle);
      elbow=.47+.60*Math.max(0,Math.sin(cycle));
      spread=sign*(crawl?.34+.38*Math.sin(cycle):.63+.19*Math.sin(cycle));
    }
    if(pose==='talk'||pose==='watch'){upper+=side?.12*beat:0;elbow+=side?.19*(1+Math.sin(time*1.95)):0;}
    if(pose==='phone'&&side){elbow+=.075*Math.sin(time*1.5);spread+=.028*glance}
    if(pose==='sit'){upper+=.07*Math.sin(time*.92+side);elbow+=.09*Math.sin(time*.83+side*.4)}
    if(pose==='carry'){upper*=.15;elbow=.055+.045*Math.cos(phase*2)}
    if(pose==='wave'&&side){spread+=.15*Math.sin(time*3.9);elbow+=.19*beat;}
    if(dance){upper+=.28*Math.sin(cycle);spread+=sign*.21*Math.sin(phase*1.13);elbow+=.27*(1+Math.cos(cycle*.64));}
    if(pose==='line'||pose==='handlebags'||pose==='fish')elbow+=.13*(1+Math.sin(time*(pose==='fish'?.74:1.47)+side*.65));
    const wheel=Math.max(-1,Math.min(1,p.steer||0));
    upper+=seated*(.90+sign*.19*wheel)+reach*(1.18-sign*.12)-tug*.76+fall*(side?.06:-.08)+.85*brace+crouch*.36;
    elbow+=seated*.62+reach*.18+tug*1.04+fall*(side?.12:.27)+.54*brace+.35*crouch;
    spread+=sign*(reach*.06+fall*(side?.78:.61)+.24*crouch);
    if(ride||exit&&p.passenger){upper-=.64*seated;elbow-=.35*seated}
    if(exit){
      const handle=sign===doorSide?p.doorReach||0:0;
      upper+=exitStep*(sign===doorSide?.68:-.17)+.40*handle;
      spread+=exitStep*sign*(sign===doorSide?.45:.20)+sign*.58*handle;
      elbow-=.32*handle;
    }
    let inward=0;
    if(melee||guard||hit){
      upper+=side?.72:.82;elbow+=side?1.42:1.27;spread+=sign*(.15+.26*flinch);
      if(side){upper+=.92*jab-.46*windup;elbow-=1.31*jab+.12*windup;inward=-.30*jab}
      else{elbow+=.24*jab;upper-=.16*jab}
      if(pose==='restrain'){upper+=.48;elbow-=.9;inward=sign*.22}
    }
    if(aiming||reload){
      upper+=side?1.31:1.08;elbow+=side?.29:.58;inward=side?-.31:.48;
      upper+=recoil*.15-load*(side?.23:.68);elbow+=recoil*.09+load*(side?.72:1.12);
      spread+=sign*(.024+.13*load);
    }
    if(pose==='surrender'){
      const up=ramp(t,0,1);
      // Elbows open to the side and bent forearms rise beside the head.
      spread+=sign*(1.31+.022*breath)*up;upper+=(.33+.026*glance)*up;
      elbow+=1.57*up;inward=sign*.83*up;
    }
    joint(m,12+side,33,j[12+side],upper,inward,spread);
    joint(m,16+side,12+side,j[16+side],elbow,sign*.16*seated,0);
  }
  // Plant the supporting shoe as the opposite knee lifts, including during
  // a kneel or recovery. The vehicle sets the seated footwell height itself.
  if((walking&&!swim)||reach>1e-5||fall>1e-5||crouch>1e-5||weight||flinch){
    let floor=Infinity;
    for(const [x,y,z,bone] of mesh.soles){
      const k=jointIndex[bone]*16;
      floor=Math.min(floor,m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]);
    }
    const correction=(walking?.024:.014)-floor;
    for(let i=13;i<m.length;i+=16)m[i]+=correction;
  }
  return state;
}
export function articulatePoint(v,m){
  const j=jointIndex[v[3]]*16,a=m.matrices,x=v[0],y=v[1],z=v[2];
  return [a[j]*x+a[j+4]*y+a[j+8]*z+a[j+12],
    a[j+1]*x+a[j+5]*y+a[j+9]*z+a[j+13],a[j+2]*x+a[j+6]*y+a[j+10]*z+a[j+14]];
}
