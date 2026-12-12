import {eyes,stride,stepTime,forage} from './wilderness-fauna-rig.js';
const tau=2*Math.PI;
const mammals={
  whiteTailedDeer:[.91,.30,.66,.34,.22,.87,.16,'#b38760','#dccbb0','#5b4f43'],
  floridaBlackBear:[.80,.47,.83,.44,.35,.94,.20,'#393736','#857761','#443d39'],
  floridaPanther:[.62,.25,.76,.28,.19,.84,.15,'#bd9d73','#ddc9a7','#54443b'],
  bobcat:[.42,.19,.47,.21,.145,.49,.085,'#a78660','#d5bf9e','#624f40'],
  grayFox:[.38,.155,.49,.23,.13,.47,.11,'#938c7a','#d7c7aa','#765337'],
  raccoon:[.29,.155,.36,.155,.129,.34,.085,'#91897a','#cec7af','#463e36'],
  virginiaOpossum:[.245,.147,.36,.123,.105,.35,.12,'#929087','#d0c7b6','#aa8d83'],
  nineBandedArmadillo:[.235,.175,.35,.13,.086,.36,.115,'#9a8874','#b5a088','#8f7969'],
  marshRabbit:[.23,.126,.23,.15,.096,.20,.049,'#94775e','#c2a88a','#706052'],
  easternGraySquirrel:[.16,.079,.170,.11,.062,.15,.039,'#979585','#c3c0aa','#766c60'],
  wildBoar:[.64,.31,.65,.32,.218,.68,.28,'#6e6253','#8d7862','#514b41'],
  coyote:[.61,.196,.55,.249,.15,.55,.135,'#b29b78','#d6bea0','#6b5c4a']
};
function leg(m,kind,s,r,p,col,detail){
  const [hipH,HW,BL]=p,hoof=kind==='whiteTailedDeer'||kind==='wildBoar',jump=kind==='easternGraySquirrel';
  const x=s*HW*.58,z=r*BL*(r>0?.54:.56),start=[x,hipH*.94,z],thickness=HW*(kind==='floridaBlackBear'?.39:hoof?.25:.28);
  // The front and rear legs on each side have offset stances. Keep each
  // pair together for bounding squirrels, and fold on the return stroke.
  const phase=jump?(r>0?0:1.8):(s*r>0?0:Math.PI)+(r<0?.36:0);
  const cycle=(t,a)=>stepTime(t,a)*(jump?5.6:3.35)+phase;
  const flex=(t,a)=>Math.max(0,-Math.cos(cycle(t,a)))**2*stride(a);
  const b=m.joint(start,(t,a)=>[stride(a)*.32*Math.sin(cycle(t,a))-r*.18*flex(t,a),0,0]);
  const bend=hipH*(r<0?-.16:.06),knee=[x,hipH*(jump&&r<0?.38:.48),z+bend],heel=[x,hipH*.135,z+(r<0?-.027:.01)];
  const foot=m.joint(knee,(t,a)=>[r*.52*flex(t,a),0,0],b);
  if(detail){
    // The top section sits inside the rib cage. A muscular upper leg
    // tapers into the knee and overlaps the pivot of the lower leg.
    const ring=(y,z,w,d)=>Array.from({length:5},(_,i)=>
      [x+w*Math.cos(tau*i/5),y,z+d*Math.sin(tau*i/5)]);
    m.loft([ring(hipH*1.08,z,HW*.29,HW*.31),
      ring(hipH*.80,z+bend*.21,HW*(r<0?.46:.4),HW*(r<0?.54:.46)),
      ring(knee[1]-thickness*.36,knee[2],thickness*.67,thickness*.7)],col,b,false);
  }else m.limb([x,hipH,z],knee,thickness*1.35,thickness*.69,col,b,3);
  m.limb([x,knee[1]+thickness*.65,knee[2]],heel,thickness*.67,thickness*.48,col,foot);
  if(detail||hoof){
    const length=hoof?.08:jump?.11:.06;
    const toe=m.joint(heel,(t,a)=>[-.19*stride(a)*Math.sin(cycle(t,a))-.22*flex(t,a),0,0],foot);
    m.limb([x,heel[1]+thickness*.16,heel[2]],[x,Math.min(.028,hipH*.08),z+length],
      thickness*.50,thickness*.60,hoof?'#45403a':col,toe,5);
  }
}
function tail(m,points,radii,shade,rate,banded=false){
  const base=m.joint(points[0],(t,a)=>[-.09+.095*Math.sin(t*.7),(.11+.065*stride(a))*Math.sin(t*rate),0]);
  let joint=base;
  for(let i=0;i<points.length-1;i++){
    if(i>0)joint=m.joint(points[i],t=>[.045*Math.sin(t-i*.36),.10*Math.sin(t*rate-i*.56),0],joint);
    m.limb(points[i],points[i+1],radii[i],radii[i+1],banded&&i%2?'#514a42':shade,joint);
  }
}
function mammal(m,kind){
  const p=mammals[kind],[H,W,L,neck,head,z,snout,fur,pale,dark]=p,detail=m.detail;
  const deer=kind==='whiteTailedDeer',bear=kind==='floridaBlackBear',cat=kind==='floridaPanther'||kind==='bobcat',boar=kind==='wildBoar';
  const squash=kind==='nineBandedArmadillo'?.79:bear?.98:cat?.80:.93;
  m.ell(0,H,-.026,W,W*squash,L,fur,-1,detail?8:4);
  if(detail){
    m.ell(0,H+.015,L*.37,W*.82,W*(bear||boar?1.05:.87),L*.52,fur);
    if(boar)m.poly([[0,H+W*.73,-L*.57],[0,H+W*1.22,-L*.12],[0,H+W*1.18,L*.43],[0,H+W*.62,L*.65]],'#514e44');
  }
  for(const s of [-1,1])for(const r of [-1,1])leg(m,kind,s,r,p,fur,detail);
  const pivot=[0,H+.02,L*.46],j=m.joint(pivot,(t,a)=>{
    return [forage(a)*(deer?.98:.42)+.059*Math.sin(t*1.25)-.17*Math.max(0,stride(a)-1),.16*Math.sin(t*.74),.028*Math.sin(t*.72)];});
  const y=H+neck*(kind==='nineBandedArmadillo'?.33:cat?.74:1),headZ=z;
  m.limb(pivot,[0,y,headZ],W*(deer?.64:.70),head*.79,fur,j,detail?6:4);
  const face=kind==='virginiaOpossum'?pale:kind==='grayFox'?'#a29177':fur;
  m.ell(0,y,headZ,head*.92,head*.95,head*(cat?1.02:1.21),face,j);
  m.ell(0,y-head*.19,headZ+head*.71,head*(boar?.72:cat?.63:.55),head*(bear?.44:.36),snout,pale,j,detail?6:4);
  m.ell(0,y-head*.13,headZ+head*.73+snout*.84,head*.28,head*.18,snout*.22,kind==='virginiaOpossum'?'#bc8e81':'#3e3832',j,5);
  const pointed=deer||kind==='bobcat'||kind==='grayFox'||kind==='coyote'||kind==='nineBandedArmadillo';
  for(const s of [-1,1]){
    const earHeight=kind==='marshRabbit'?head*2.17:deer?head*1.35:pointed?head*1.06:head*.73;
    const ea=m.joint([s*head*.51,y+head*.42,headZ-head*.20],t=>[.095*Math.sin(t*1.1+s),0,s*.064*Math.cos(t*.73+s)],j);
    if(pointed||kind==='marshRabbit'){
      const base=[s*head*.39,y+head*.38,headZ-.024],tip=[s*head*.98,y+head*.46+earHeight,headZ-head*.49],end=[s*head*.90,y+head*.60,headZ+head*.10];
      m.poly([base,tip,end],fur,ea);
      if(detail)m.poly([[s*head*.53,y+head*.52,headZ],[tip[0],tip[1]-earHeight*.16,tip[2]+.012],[s*head*.81,y+head*.63,headZ+.016]],cat?'#816d5b':'#b59880',ea);
    }else m.ell(s*head*.64,y+head*.56,headZ-head*.36,head*.30,earHeight*.61,head*.17,kind==='virginiaOpossum'?'#796d62':fur,ea,5);
  }
  if(kind==='bobcat'&&detail)for(const s of [-1,1]){
    m.poly([[s*head*.65,y+head*.95,headZ-.06],[s*head*.99,y+head*1.64,headZ-.09],[s*head*.87,y+head*.99,headZ-.04]],'#514339',j);
    m.poly([[s*head*.65,y+.022,headZ+.027],[s*head*1.18,y-head*.57,headZ-.016],[s*head*.56,y-head*.37,headZ+.055]],pale,j);
  }
  if(kind==='grayFox'&&detail)for(const s of [-1,1]){
    m.poly([[s*W*.88,H-.02,-L*.48],[s*W*.99,H-.01,L*.12],[s*W*.85,H-.065,L*.49],[s*W*.70,H-.099,-L*.39]],'#ac7453');
    m.poly([[s*head*.36,y+head*.045,headZ+head*1.16],[s*head*.84,y+head*.11,headZ+head*.54],[s*head*.63,y-head*.23,headZ+head*.59]],'#826d55',j);
  }
  if(kind==='floridaPanther'&&detail){
    m.ell(0,H+.02,-L*.48,W*.85,W*.96,L*.37,fur,-1,5);
    for(const s of [-1,1])m.ell(s*head*.30,y-head*.26,headZ+head*.90,.074,.057,.076,'#d8c3a4',j,5);
  }
  if(kind==='raccoon')for(const s of [-1,1])m.poly([[s*head*.12,y+head*.39,headZ+head],[s*head*.76,y+head*.50,headZ+head*.40],[s*head*.91,y+head*.07,headZ+head*.17],[s*head*.23,y+head*.025,headZ+head*1.04]],'#413e38',j);
  eyes(m,head*.83,y+head*.16,headZ+head*.40,head*.12,j);
  if(deer){
    if(detail){m.ell(0,y-head*.30,headZ+.1,head*.44,.083,.094,'#e1d7c1',j);
      if(m.antlers!==false)for(const s of [-1,1]){const p0=[s*.08,y+.11,z-.08],p1=[s*.14,y+.38,z-.21],p2=[s*.29,y+.57,z-.19],p3=[s*.33,y+.64,z+.002];
        m.limb(p0,p1,.025,.023,'#947e63',j);m.limb(p1,p2,.023,.016,'#ab997a',j);m.limb(p2,p3,.016,.003,'#c1ad8d',j);
        m.limb(p1,[s*.16,y+.54,z-.10],.018,.004,'#b5a380',j);}}
    m.ell(0,H+.10,-L*.93,.077,.12,.13,pale);
  }else if(kind==='grayFox'||kind==='coyote')tail(m,[[0,H,-L*.82],[.07,H*.72,-L*1.26],[.11,H*.50,-L*1.74],[.14,H*.42,-L*2.05]],[W*.48,W*.64,W*.41,.015],dark,1.7);
  else if(kind==='raccoon')tail(m,[[0,H,-.27],[.055,.24,-.37],[.105,.20,-.47],[.14,.17,-.57],[.16,.13,-.67],[.18,.12,-.72]],[.065,.073,.066,.058,.044,.012],fur,1.1,true);
  else if(kind==='virginiaOpossum'||kind==='nineBandedArmadillo')tail(m,[[0,H*.96,-L*.82],[.045,H*.57,-L*1.31],[.095,.060,-L*1.74],[.13,.042,-L*2.02]],[W*.32,W*.21,W*.12,.006],kind==='virginiaOpossum'?'#b69d8b':dark,1.08);
  else if(kind==='easternGraySquirrel')tail(m,[[0,H,-.10],[.035,.22,-.25],[.06,.38,-.26],[.08,.49,-.15],[.09,.45,-.07]],[.034,.067,.073,.060,.02],fur,1.3);
  else if(kind==='floridaPanther')tail(m,[[0,H,-L*.85],[.09,H*.77,-L*1.45],[.18,.20,-L*1.87],[.29,.31,-L*2.05]],[.065,.05,.036,.028],fur,1.41);
  else m.ell(0,H+.06,-L*.93,W*.28,W*.39,W*.32,cat?dark:fur,-1,5);
  if(kind==='nineBandedArmadillo')for(let k=0;k<(detail?8:3);k++){
    const zz=-.14+k*(detail?.038:.095),f=1-Math.abs(zz)*.35;
    for(const s of [-1,1])m.poly([[0,H+W*.79,zz],[s*W*.69,H+W*.57,zz],[s*W*.98*f,H+.015,zz],[s*W*.98*f,H+.018,zz+.017],[s*W*.68,H+W*.59,zz+.017],[0,H+W*.79,zz+.017]],'#867765');}
  if(kind==='bobcat'&&detail)for(const s of [-1,1])for(let k=0;k<9;k++){const zz=-.30+(k%5)*.13,yy=H+(Math.floor(k/5)-.5)*.082,xx=W*(.78+.14*Math.cos(zz*4));m.poly([[s*xx,yy,zz],[s*xx,yy+.037,zz+.019],[s*xx,yy+.01,zz+.052]],dark);}
  if(boar)for(const s of [-1,1])m.limb([s*.103,y-.074,z+.218],[s*.142,y+.052,z+.267],.024,.004,'#d4c5a4',j);
}
function rabbit(m){
  const c='#967b62',cream='#bea58b';
  m.ell(0,.202,-.028,.126,.145,.219,c,-1,8);
  m.ell(0,.214,-.126,.127,.158,.124,c,-1,6);
  const neck=m.joint([0,.258,.071],(t,a)=>[forage(a)*(.36+.12*Math.sin(t*2))+.055*Math.sin(t)*(1-forage(a)),.22*Math.sin(t*.81),0]);
  m.ell(0,.328,.14,.084,.088,.113,c,neck);
  m.ell(0,.303,.224,.052,.041,.059,cream,neck,6);
  const nose=[0,.323,.276];m.ell(...nose,.019,.012,.012,'#786356',neck,5);eyes(m,.074,.349,.190,.011,neck);
  for(const side of [-1,1]){
    const x=side*.048,base=[x,.389,.120],b=m.joint(base,t=>[-.15+.17*Math.sin(t*1.16+side),0,side*.09],neck);
    m.limb(base,[side*.067,.535,.065],.028,.018,c,b,6);
    m.poly([[x,.397,.135],[side*.072,.515,.086],[side*.069,.541,.068],[side*.046,.496,.094]],'#bb9a86',b);
    const hind=m.joint([side*.074,.22,-.103],(t,a)=>[.55*stride(a)*Math.sin(5.6*stepTime(t,a)+1),0,0]);
    m.ell(side*.087,.151,-.080,.061,.091,.097,c,hind,6);
    m.limb([side*.081,.119,-.078],[side*.102,.041,-.142],.043,.028,c,hind);
    m.ell(side*.102,.029,-.074,.031,.023,.096,cream,hind,6);
    const fore=m.joint([side*.061,.204,.114],(t,a)=>[.44*stride(a)*Math.sin(5.6*stepTime(t,a)+3.0),0,0]);
    m.limb([side*.061,.205,.113],[side*.066,.050,.132],.027,.016,c,fore);
    m.ell(side*.065,.026,.160,.020,.018,.046,cream,fore,5);
  }
  m.ell(0,.175,-.243,.045,.049,.053,'#a9947d',-1,5);
}
function reptile(m,kind){
  const gator=kind==='americanAlligator'||kind==='americanCrocodile',croco=kind==='americanCrocodile',snake=kind==='easternDiamondback',frog=kind==='pigFrog'||kind==='southernLeopardFrog';
  if(snake){
    const col='#87755c',points=[];
    for(let j=0;j<12;j++)points.push([Math.sin(j*.70)*.112,.045+(j===0?.032:0),.68-j*.113]);
    let bone=-1;
    for(let j=1;j<points.length;j++){
      bone=m.joint(points[j-1],(t,a)=>{
        const phase=t*1.1+stepTime(t,a)*2.1-j*.64;
        // Subtract the parent's yaw so the wave propagates without
        // accumulating into an ever tighter spiral.
        return [0,.28*(Math.sin(phase)-(j===1?0:Math.sin(phase+.64))),0];
      },bone);
      const r=.022+.032*Math.sin(j*Math.PI/12);m.limb(points[j-1],points[j],r,r*.97,col,bone,5);
      if(j<10){const [x,y,z]=points[j];m.poly([[x,y+r+.0005,z-.062],[x-r*.71,y+r*.9,z],[x,y+r+.001,z+.047],[x+r*.7,y+r*.9,z]],'#4c4539',bone);}}
    m.ell(0,.082,.707,.056,.033,.113,col);eyes(m,.043,.098,.73,.009);
    for(let j=0;j<4;j++)m.ell(points[11][0],.046,points[11][2]-.016*j,.016-.002*j,.016-.002*j,.018,'#b6aa85',bone,4);return;
  }
  if(frog){
    const W=kind==='pigFrog'?.08:.052,col=kind==='pigFrog'?'#788353':'#9aa56a';
    m.ell(0,W*.89,0,W,W*.72,W*1.43,col);m.ell(0,W*.92,W*.87,W*.87,W*.52,W*.77,col);
    for(const s of [-1,1]){m.ell(s*W*.54,W*1.38,W*.97,W*.22,W*.22,W*.24,'#b5b16b',-1,5);m.ell(s*W*.61,W*1.46,W*1.08,W*.09,W*.065,W*.075,'#2a3226',-1,4);
      const o=[s*W*.56,W*.53,-W*.57],b=m.joint(o,(t,a)=>[stride(a)*.51*Math.sin(5*stepTime(t,a)),0,0]);
      m.limb(o,[s*W*1.31,W*.31,-W*.13],W*.34,W*.17,col,b);
      m.limb([s*W*1.31,W*.31,-W*.13],[s*W*1.26,.009,-W*1.43],W*.17,W*.073,col,b);m.limb([s*W*.55,W*.49,W*.61],[s*W*1.08,.009,W*.92],W*.14,W*.058,col);
      if(kind==='southernLeopardFrog'&&m.detail)for(let j=0;j<3;j++)m.ell(s*W*.62,W*1.31,W*(j*.53-.54),W*.13,.003,W*.16,'#50583d',-1,4);}return;
  }
  if(['gopherTortoise','easternBoxTurtle','floridaSoftshell'].includes(kind)){
    const soft=kind==='floridaSoftshell',box=kind==='easternBoxTurtle',L=soft?.33:box?.12:.235,W=L*(soft?.69:.68),H=L*(soft?.20:.57),shell=soft?'#8e8e67':box?'#74533e':'#8f8060',skin=soft?'#899678':'#a28c61';
    m.ell(0,H+.023,0,W,H,L,shell,-1,8);
    for(let k=0;k<3;k++){const z=(k-1)*L*.44;for(const s of [-1,1])m.poly([[0,H*1.93,z-L*.18],[s*W*.49,H*1.76,z-L*.13],[s*W*.58,H*1.70,z+L*.10],[0,H*1.93,z+L*.17]],box?'#c6974e':soft?'#959974':'#ac9772');}
    if(box&&m.detail)for(const side of [-1,1])for(let k=0;k<3;k++){
      const zz=(k-1)*L*.42,xx=side*W*.68;
      m.poly([[xx,H*1.72,zz-.018],[side*W*.84,H*1.59,zz],[side*W*.79,H*1.64,zz+.026],[side*W*.62,H*1.79,zz+.007]],'#ce9956');
    }
    const b=m.joint([0,H,L*.56],(t,a)=>[stride(a)*.13*Math.sin(t*2),.17*Math.sin(t),0]);
    m.limb([0,H,L*.54],[0,H*1.15,L*1.13],W*.28,W*.24,skin,b);m.ell(0,H*1.14,L*1.16,W*.27,W*.25,W*.37,skin,b);
    if(soft)m.limb([0,H*1.22,L*1.25],[0,H*1.23,L*1.48],W*.10,W*.05,skin,b);
    eyes(m,W*.23,H*1.34,L*1.21,W*.05,b);
    for(const s of [-1,1])for(const r of [-1,1]){const p=[s*W*.65,H*.86,r*L*.53],bone=m.joint(p,(t,a)=>[stride(a)*.40*Math.sin(stepTime(t,a)*2.1+s*r*1.57),0,0]);m.limb(p,[s*W*1.04,.014,r*L*.72],W*.20,W*.14,skin,bone);}return;
  }
  const W=gator?.27:kind==='greenAnole'?.019:.046,L=gator?.90:kind==='greenAnole'?.065:.137,H=gator?.21:W*.80,col=croco?'#858875':gator?'#596c50':kind==='greenAnole'?'#79a661':'#8f765b';
  m.ell(0,H,0,W,W*.76,L,col);
  const bone=m.joint([0,H,L*.66],(t,a)=>[.033*Math.sin(t),stride(a)*.15*Math.sin(t*1.5),0]);
  m.ell(0,H*1.13,L*.76,W*.78,W*.53,L*.41,col,bone);m.ell(0,H*.98,L*(gator?1.20:1.03),W*(croco?.43:gator?.61:.56),W*.29,L*(gator?.48:.32),col,bone);
  eyes(m,W*.53,H*1.49,L*.91,W*.10,bone);
  if(gator&&m.detail){
    for(let j=0;j<8;j++)for(const s of [-1,1]){const z=-L*.71+j*L*.18;
      m.poly([[s*W*.37,H+W*.59,z-.05],[s*W*.34,H+W*.93,z],[s*W*.42,H+W*.62,z+.06]],'#84906b');}
    if(croco)for(const s of [-1,1])for(let j=0;j<4;j++)m.poly([[s*W*.42,H*.98,L*1.10+j*.075],[s*W*.41,H*.78,L*1.12+j*.075],[s*W*.43,H*.98,L*1.13+j*.075]],'#dbd0ae',bone);
  }else if(kind==='greenAnole'&&m.detail)m.poly([[0,H*1.21,L*.86],[0,-.014,L*.69],[0,H*.71,L*.45]],'#cb8072',bone);
  tail(m,[[0,H,-L*.75],[W*.19,H*.71,-L*1.38],[W*.47,H*.40,-L*1.94],[W*.90,H*.24,-L*2.66]],[W*.74,W*.41,W*.20,W*.024],col,1.55);
  for(const s of [-1,1])for(const r of [-1,1]){const p=[s*W*.63,H*.85,r*L*.49],b=m.joint(p,(t,a)=>[stride(a)*.27*Math.sin(stepTime(t,a)*2.1+s*r),stride(a)*.14*Math.cos(stepTime(t,a)*2.1+s*r),0]);
    m.limb(p,[s*W*1.43,H*.45,r*L*.61],W*.24,W*.15,col,b);m.limb([s*W*1.43,H*.45,r*L*.61],[s*W*1.50,.014,r*L*.47],W*.15,W*.08,col,b);}
}
export const terrestrial={};
for(const k of Object.keys(mammals))terrestrial[k]=m=>mammal(m,k);
terrestrial.marshRabbit=rabbit;
for(const k of ['americanAlligator','americanCrocodile','gopherTortoise','easternBoxTurtle','floridaSoftshell','greenAnole','broadHeadedSkink','easternDiamondback','pigFrog','southernLeopardFrog'])terrestrial[k]=m=>reptile(m,k);
