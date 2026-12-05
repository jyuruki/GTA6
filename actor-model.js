import {suitcaseMesh} from './hotel-luggage.js';
// One lightweight rig supplies both renderers. Meshes are built once per outfit,
// pose and detail level; walking, gestures and neck turns are animated at draw time.
const TAU=2*Math.PI, geometry=new Map();
const hues=['#b57c5d','#dba986','#825637','#c39172','#9f6d4b'];
const hairs=['#382a24','#43342c','#292627','#5b4133','#5b5147'];
const mix=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f);
const add=(a,b)=>a.map((n,i)=>n+b[i]);
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(n=>n/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function actorKey(p,detail=true){
  return [p.lead||'',p.officer?'uniform':p.role||'',p.color||'#ca8074',p.pose||'idle',detail?1:0].join('/');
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
    if(!detail&&rings.length>3)rings=[rings[0],rings[Math.floor(rings.length/2)],rings.at(-1)];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<rings[i].length;j++){
      const n=(j+1)%rings[i].length;
      face([rings[i][j],rings[i+1][j],rings[i+1][n],rings[i][n]],color,bone);
    }
    if(cap){face(rings[0],color,bone);face(rings.at(-1).slice().reverse(),color,bone)}
  }
  // Elliptical sections taper the jaw, shoulders, pelvis, arms and calves.
  function section(x,y,z,rx,rz,n=detail?8:5){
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
  const skin=lucia?'#c48d70':jason?'#d3a07e':hues[skinId],hair=lucia?'#392927':jason?'#513c31':hairs[skinId];
  const coat=cop?'#33495c':lucia?'#b1574c':jason?'#b5b99e':p.color||'#ca8074';
  const pants=cop?'#2a3547':lucia?'#456474':jason?'#4a5558':worker?'#566252':['#40535c','#63564d','#4a4850'][seed%3];
  const pose=p.pose||'idle',seated=pose==='sit'||pose==='helm',lean=pose==='line'||pose==='fish';
  const base=seated?-.34:0,depth=lean?-.11:0;
  const shoulderY=1.45+base,shoulderZ=depth,hipY=.88+base;
  for(const s of [-1,1]){
    const bone=s<0?10:11,hip=[s*.105,hipY,0],knee=[s*.122,seated?.45:.494,seated?-.35:-.023],ankle=[s*.13,.136,seated?-.36:.014];
    if(detail||seated){tube(hip,knee,.111,.083,pants,bone);tube(knee,ankle,.08,.064,pants,bone)}
    else tube(hip,ankle,.109,.067,pants,bone);
    if(!detail){box(ankle[0],.087,ankle[2]-.05,.15,.104,.23,'#404342',bone);continue}
    loft([section(ankle[0],.031,ankle[2]-.042,.085,.149,6),section(ankle[0],.107,ankle[2]-.068,.094,.155,6),section(ankle[0],.166,ankle[2],.074,.095,6)],lucia?'#e0d3bd':worker?'#6a5540':'#393b3b',bone);
  }
  loft([section(0,hipY-.103,.017,.185,.130),section(0,hipY+.083,.004,.202,.142)],pants);
  loft([section(0,hipY+.067,.002,.19,.139),section(0,1.06+base,-.002,.18,.125),section(0,1.34+base,depth*.77,.238,.156),section(0,shoulderY,depth,.235,.123),section(0,1.482+base,depth,.113,.096)],coat);
  const headStart=1.52+base,headZ=depth-.022,headBone=32;
  if(detail)loft([section(0,1.46+base,depth,.076,.072),section(0,headStart+.05,headZ,.083,.076)],skin);
  const headN=detail?9:5;
  loft([section(0,headStart,headZ-.021,.071,.082,headN),section(0,headStart+.087,headZ-.016,.119,.108,headN),section(0,headStart+.194,headZ,.132,.122,headN),section(0,headStart+.257,headZ+.006,.111,.111,headN)],skin,headBone);
  loft([section(0,headStart+.179,headZ+.018,.132,.123,headN),section(0,headStart+.246,headZ+.013,.133,.127,headN),section(0,headStart+.288,headZ+.015,.088,.086,headN)],hair,headBone);
  if(lucia||concierge){tube([0,headStart+.19,headZ+.111],[.018,headStart+.058,headZ+.179],.065,.051,hair,headBone);tube([.018,headStart+.058,headZ+.179],[.04,headStart-.045,headZ+.159],.052,.025,hair,headBone)}
  if(cop||worker||jason){const c=cop?'#233948':worker?'#52767c':'#696e55';
    loft([section(0,headStart+.204,headZ,.144,.142),section(0,headStart+.276,headZ,.127,.122),section(0,headStart+.297,headZ,.061,.063)],c,headBone);
    box(0,headStart+.21,headZ-.132,.204,.018,.134,c,headBone);
  }
  if(detail){
    for(const s of [-1,1]){
      box(s*.051,headStart+.142,headZ-.115,.034,.012,.006,'#46342e',headBone);
      box(s*.052,headStart+.166,headZ-.107,.047,.012,.009,hair,headBone);
      tube([s*.121,headStart+.153,headZ+.009],[s*.124,headStart+.119,headZ+.009],.022,.016,skin,headBone);
    }
    tube([0,headStart+.16,headZ-.093],[0,headStart+.105,headZ-.133],.014,.025,skin,headBone);
    box(0,headStart+.069,headZ-.118,.046,.009,.007,'#975f54',headBone);
    face([[.079,1.465+base,depth-.113],[0,1.355+base,depth-.15],[-.079,1.465+base,depth-.113]],lucia?skin:'#d9d4bd');
    box(0,1.0+base,-.133,.061,.046,.015,'#a58d6a');if(cop)box(-.10,1.365+base,-.131,.05,.074,.015,'#e2b86c');
    if(concierge){
      face([[0,1.35,-.155],[-.09,1.463,-.12],[-.153,1.38,-.131]],'#d5b586');
      face([[0,1.35,-.155],[.153,1.38,-.131],[.09,1.463,-.12]],'#d5b586');
      box(.127,1.312,-.142,.066,.025,.012,'#e2ca8d');
    }
    if(worker)for(const s of [-1,1])box(s*.134,1.29+base,depth-.117,.034,.29,.014,'#dfb972');
  }
  for(const s of [-1,1]){
    const bone=s<0?12:13,shoulder=[s*.215,shoulderY,shoulderZ];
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
    const cuff=mix(shoulder,elbow,.64);
    if(detail){tube(shoulder,cuff,.093,.082,coat,bone);tube(cuff,elbow,.070,.06,skin,bone);tube(hand,add(hand,[0,-.056,-.019]),.048,.042,skin,bone)}
    else tube(shoulder,elbow,.087,.062,coat,bone);
    tube(elbow,hand,.060,.040,skin,bone);
    if(s>0&&pose==='phone'){box(hand[0]-.016,hand[1]+.021,hand[2]-.017,.02,.138,.076,'#242d37',bone)}
    if(s<0&&pose==='fish'){tube(hand,add(hand,[.12,.94,-1.36]),.018,.007,'#75513a',bone);tube(add(hand,[.12,.94,-1.36]),add(hand,[.11,-.17,-1.64]),.004,.004,'#c3cfb9',bone,3)}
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
  const result={vertices,faces,headZ,key};geometry.set(key,result);return result;
}
export function actorMovement(p,time){
  const phase=p.walk||time*2.15+(p.x%4)*.7;
  const goal=p.pose,staged=goal&&goal!=='idle';
  const amount=staged?({dance:.82,wave:.26,talk:.19,line:.25,fish:.13,phone:.035,watch:.065,helm:.035,sit:.04,carry:.11,luggage:.05,handlebags:.15}[goal]||.10):p.walk?1:.065;
  const gaze=(goal==='talk'?.17:goal==='watch'?.28:goal==='helm'?.07:.11)*Math.sin(time*.85+(p.z%6));
  const swing=Math.sin(phase),leg=swing*.53*(p.walk?1:0),arm=-swing*.39*amount;
  return {phase,gaze,amount,legs:p.walk?1:0,legCos:Math.cos(leg),legSin:Math.sin(leg),
    armCos:Math.cos(arm),armSin:Math.sin(arm),neckCos:Math.cos(gaze),neckSin:Math.sin(gaze)};
}
export function articulatePoint(v,m,headZ){
  let [x,y,z,bone]=v;
  if(bone>=10&&bone<=13){
    const leg=bone<12,sign=bone%2?-1:1;
    const h=y-(leg?.87:1.46),c=leg?m.legCos:m.armCos,s=sign*(leg?m.legSin:m.armSin);
    y=h*c-z*s+(leg?.87:1.46);z=h*s+z*c;
  }else if(bone===32){
    const c=m.neckCos,s=m.neckSin,d=z-headZ;
    z=x*s+d*c+headZ;x=x*c-d*s;
  }
  return [x,y,z];
}
