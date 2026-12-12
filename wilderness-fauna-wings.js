import {eyes} from './wilderness-fauna-rig.js';
const tau=2*Math.PI;
const waders={
  greatBlueHeron:['#71898d','#b4b5a6','#bcc1ad','#bd9055',.80,.36,.77,.43,.09],
  greatEgret:['#e9e9cd','#e8e9d9','#484846','#dfb54f',.82,.30,.79,.40,.07],
  roseateSpoonbill:['#df95a2','#b75e7a','#9b8475','#baaa90',.64,.32,.42,.35,.07],
  whiteIbis:['#e7e4c9','#c9cec2','#bc7660','#b57759',.50,.26,.48,.35,.065],
  sandhillCrane:['#9b9d90','#807e75','#655e53','#625c4a',.88,.38,.70,.33,.09],
  woodStork:['#dadbcb','#414a4b','#696a61','#817350',.82,.39,.56,.47,.10],
  brownPelican:['#9a9283','#6d706d','#77746e','#c8aa84',.42,.47,.43,.70,.19],
  anhinga:['#454847','#92958a','#685c48','#bd9d5e',.40,.28,.63,.38,.055]
};
const flyers={
  osprey:['#716956','#dedbc7','#5c5649','#c4bd97',1.54,.41,.27],
  baldEagle:['#51453c','#493f36','#e2ddc4','#d1a74e',1.91,.48,.32],
  turkeyVulture:['#493e37','#77736a','#97534b','#a59d8d',1.76,.47,.25],
  barredOwl:['#877866','#6f6559','#b3a48b','#beaa72',.98,.34,.25],
  scrubJay:['#537d96','#5c86a4','#7b8e95','#454449',.53,.18,.12],
  beltedKingfisher:['#617d88','#476576','#80959a','#484943',.63,.21,.15],
  redCockadedWoodpecker:['#514e49','#403d37','#ded7c6','#6a6759',.45,.175,.12]
};
const flying=a=>a.airborne===true||a.airborne!==false&&['fly','soar','flee','glide','takeoff'].includes(a.behavior);
const airborne=a=>{
  if(!flying(a))return 0;
  // Waders unfold while lifting out of the shallows, then fold on landing.
  if(!Number.isFinite(a.flight)||!waders[a.species])return 1;
  const t=Math.max(0,Math.min(1,(a.flight-.15)/.56));
  return t*t*(3-2*t);
};
function wings(m,span,body,primary,under,length,mode){
  const rate=span>1.5?3.5:6.8;
  for(const side of [-1,1]){
    const p=(x,y,z)=>[side*x,y,z];
    const shoulder=p(body*.46,.035,length*.11);
    const joint=m.joint(shoulder,(t,a)=>{
      const f=airborne(a),stroke=t*rate;
      const beat=a.behavior==='soar'||a.behavior==='glide'?.09:.68;
      const fold=-.22+.027*Math.sin(t);
      return [.02*f,side*(1.08+f*(-.99+.082*Math.cos(stroke))),
        side*(fold+f*(.14+beat*Math.sin(stroke)-fold))];
    });
    // The wrist follows the shoulder with a delay. The primaries sweep
    // back on recovery and flatten to carry weight on the downstroke.
    const wrist=p(span*.276,body*.40,-length*.11);
    const tipJoint=m.joint(wrist,(t,a)=>{
      const f=airborne(a),stroke=t*rate;
      const beat=a.behavior==='soar'||a.behavior==='glide'?.04:.30;
      const recovery=.5+.5*Math.cos(stroke-.4);
      return [f*beat*recovery,side*(.65*(1-f)+beat*recovery*f),
        side*(.18*(1-f)+f*(beat*Math.sin(stroke-1.65)-.055))];
    },joint);
    const front=p(span*.28,body*.42,length*.17),rear=p(span*.28,body*.36,-length*.45);
    const root=p(body*.44,0,-length*.42),ridge=p(span*.157,body*.44,length*.02);
    const lead=p(body*.44,body*.25,length*.24);
    m.poly([lead,front,ridge],primary,joint);
    m.poly([front,rear,ridge],primary,joint);
    m.poly([rear,root,ridge],under,joint);
    m.poly([root,lead,ridge],primary,joint);
    const tip=p(span*.485,body*.17,-length*.34),fold=p(span*.39,body*.23,-length*.54);
    m.poly([front,tip,fold,rear],under,tipJoint);
    if(!m.detail)continue;
    // A scalloped trailing edge and splayed outer flight feathers.
    for(let k=0;k<7;k++){
      const u=k/7,v=(k+1)/7;
      const at=(q,edge)=>p(body*.47*(1-q)+span*.268*q,body*(.10+.30*q-.08*edge),
        -length*(.21+edge*(.34+.035*Math.sin(q*3.14))));
      m.poly([at(u,0),at(v,0),at(v,.86),at((u+v)*.5,1),at(u,.84)],under,joint);
    }
    for(let k=0;k<7;k++){
      const u=k/6,spread=mode==='raptor'?.12:.055;
      const x=span*(.281+.131*u),z=length*(.13-.29*u);
      const outer=span*(.346+.145*u+spread*Math.sin(u*2.42)),rearZ=-length*(.71-.39*u);
      const y=body*(.34-.16*u);
      m.poly([p(x,y,z),p(x+.026*span,y,z-.034*length),
        p(outer+.013*span,y*.54,rearZ+.06*length),p(outer,y*.50,rearZ),
        p(outer-.02*span,y*.61,rearZ+.07*length)],under,tipJoint);
    }
    m.poly([p(body*.59,body*.38,length*.1),p(span*.267,body*.48,length*.145),
      p(span*.25,body*.42,-length*.158),p(body*.58,body*.35,-length*.23)],primary,joint);
  }
}
function wader(m,id){
  const [c,wing,leg,beak,H,L,N,B,W]=waders[id],pel=id==='brownPelican';
  const bodyY=H+.11;
  m.ell(0,bodyY,0,pel?.225:W*2.02,pel?.205:W*1.80,L,c);
  // Feathered wings are authored around y=0; lift their bind vertices to the shoulder.
  const start=m.verts.length,bones=m.joints.length;
  wings(m,L*2.98,L*.44,wing,id==='whiteIbis'?'#343c3c':wing,L,'wader');
  for(let j=start;j<m.verts.length;j++)m.verts[j].p[1]+=bodyY;
  for(let j=bones;j<m.joints.length;j++)m.joints[j].o[1]+=bodyY;
  const joint=m.joint([0,bodyY,L*.60],(t,a)=>[-.24*airborne(a)+(1-airborne(a))*(a.behavior==='forage'?.24+.26*Math.sin(t*1.3):.07*Math.sin(t*.66)),.14*Math.sin(t*.8),0]);
  const stem=[0,bodyY+.035,L*.51],elbow=[0,bodyY+N*.50,L*.81],back=[0,bodyY+N*.77,L*.57],top=[0,bodyY+N,L*.85];
  m.limb(stem,elbow,W*1.10,W*.83,c,joint);m.limb(elbow,back,W*.82,W*.63,c,joint);m.limb(back,top,W*.66,W*.66,c,joint);
  m.ell(0,top[1],top[2]+.025,W*1.05,W*.98,W*1.56,id==='woodStork'?'#6a6a61':c,joint);
  const by=top[1],bz=top[2]+W*.72;
  const bend=id==='whiteIbis'?-.17:pel?-.085:-.025;
  m.limb([0,by,bz],[0,by+bend*.30,bz+B*.60],W*.57,W*.28,beak,joint);
  m.limb([0,by+bend*.30,bz+B*.60],[0,by+bend,bz+B],W*.28,.005,beak,joint);
  if(id==='roseateSpoonbill')m.ell(0,by+bend,bz+B*.89,W*.71,.018,.065,'#ad9584',joint);
  if(pel)m.poly([[0,by-.02,bz],[0,by-.24,bz+B*.55],[0,by+bend-.015,bz+B]],'#c7ae87',joint);
  if(id==='sandhillCrane')m.poly([[-.049,by+.060,bz-.07],[.049,by+.060,bz-.07],[.033,by+.073,bz+.05],[-.028,by+.073,bz+.05]],'#ad4b45',joint);
  if(id==='greatBlueHeron'){m.poly([[0,by+.07,bz-.02],[0,by+.11,bz-.28],[.02,by+.035,bz-.10]],'#3b4851',joint);}
  eyes(m,W,by+.025,bz,W*.17,joint);
  for(const side of [-1,1]){
    const x=side*W*.61,hip=[x,H,0],b=m.joint(hip,(t,a)=>[1.19*airborne(a)+(1-airborne(a))*(a.behavior==='walk'?.24:.035)*Math.sin(2.4*t+side*1.57),0,0]);
    m.limb(hip,[x,H*.51,-.04],W*.23,W*.18,leg,b,4);m.limb([x,H*.51,-.04],[x,.03,.02],W*.18,W*.14,leg,b,4);
    if(m.detail)for(const dx of [-.05,0,.05])m.limb([x,.025,.02],[x+dx,.017,.11+(dx===0?.04:0)],W*.12,.003,leg,b,3);
  }
}
function raptor(m,id){
  const [back,wing,head,bill,span,L,H]=flyers[id],owl=id==='barredOwl',jay=id==='scrubJay';
  m.ell(0,0,0,H*.59,H*.69,L,back);
  const b=m.joint([0,.04,L*.43],(t,a)=>[.05*Math.sin(t+.4),.20*Math.sin(t*(owl?.43:.74)),0]);
  m.ell(0,H*.49,L*.70,H*(owl?.67:.44),H*(owl?.65:.47),H*.58,head,b);
  if(m.detail&&(id==='baldEagle'||id==='osprey')){
    // A hooked bill with a darker lower mandible. The eyes look forward
    // and outward so their entire silhouette stays on the rounded head.
    const hook=[0,H*.47,L*1.20];
    m.limb([0,H*.45,L*.929],hook,H*.169,H*.079,bill,b,7);
    m.limb(hook,[0,H*.295,L*1.245],H*.079,H*.018,bill,b,7);
    m.limb([0,H*.326,L*.93],[0,H*.33,L*1.20],H*.080,H*.028,'#967442',b,5);
    for(const side of [-1,1]){
      const eye=(dx,dy,lift)=>[side*H*(.32+.58*dx+lift*.65),H*(.577+dy),L*.926+H*(-.68*dx+lift*.64)];
      const socket=eye(.0,0,-.012);
      m.ell(...socket,H*.084,H*.079,H*.078,'#332c24',b,6);
      for(const [r,lift,color] of [[.055,.068,'#dfac50'],[.035,.081,'#231f1c']]){
        m.poly(Array.from({length:8},(_,i)=>eye(r*Math.cos(i*tau/8),r*Math.sin(i*tau/8),lift)),color,b);
      }
      m.poly([eye(-.04,.021,.088),eye(-.015,.042,.088),eye(-.026,.008,.088)],'#e7dbc0',b);
      m.poly([eye(-.113,.042,.009),eye(.078,.118,.0),eye(.157,.086,-.012),eye(.026,.061,.069)],head,b);
    }
  }else{
    m.limb([0,H*.40,L*.84],[0,H*.33,L+(id==='beltedKingfisher'?.24:.11)],H*.18,.009,bill,b);
    eyes(m,H*(owl?.51:.40),H*.53,L*.77,H*.065,b);
  }
  if(owl&&m.detail)for(const s of [-1,1]){m.ell(s*H*.25,H*.51,L*.92,H*.18,H*.23,.023,'#c2b294',b,5);m.ell(s*H*.25,H*.56,L*.948,.025,.029,.012,'#28251e',b,4);}
  const t=L*(jay?1.93:1.58),tone=id==='baldEagle'?'#d8d6c1':wing;
  const tail=m.joint([0,-.03,-L*.51],(t,a)=>[.076*Math.sin(t*1.83),-(a.roll||0)*.31,.036*Math.cos(t*1.5)]);
  const fan=m.detail?7:1;
  for(let i=0;i<fan;i++){
    const at=(j,tip)=>{
      const r=j*2/fan-1;
      return [H*r*(tip?.62:.35),-.03-(tip?.017:0),tip?-t+L*.11*Math.abs(r):-L*.51];
    };
    m.poly([at(i,0),at(i+1,0),at(i+1,1),at(i+.5,1),at(i,1)],tone,tail);
  }
  wings(m,span,H*.86,back,wing,L,id==='osprey'||id==='baldEagle'||id==='turkeyVulture'?'raptor':'passerine');
  if(id==='osprey'||id==='beltedKingfisher'||id==='barredOwl'||id==='redCockadedWoodpecker')m.ell(0,-H*.26,L*.2,H*.47,H*.35,L*.59,'#d8cfb4',-1,5);
  if((id==='redCockadedWoodpecker'||id==='barredOwl')&&m.detail)for(const s of [-1,1])for(let k=0;k<3;k++){
    const z=(-.4+k*.24)*L;m.poly([[s*H*.48,-.02,z],[s*H*.47,.006,z+.037],[s*H*.36,-H*.32,z+.051]],'#c7bfa7');}
}
function insect(m,id){
  const bat=id==='eveningBat',mon=id==='monarch',body=bat?'#59483e':'#423831',span=bat?.30:mon?.108:.115;
  if(bat){m.ell(0,0,0,.021,.033,.057,body);m.ell(0,.018,.048,.021,.023,.025,body);
    for(const s of [-1,1])m.poly([[s*.01,.031,.041],[s*.027,.063,.039],[s*.025,.03,.057]],'#735b4a');}
  else m.limb([0,0,-.024],[0,0,.027],.0036,.0052,body,-1,4);
  for(const s of [-1,1]){
    const b=m.joint([s*.004,0,0],t=>[0,.02,s*.88*Math.sin(t*(bat?10:6.5))]),p=(x,y,z)=>[s*x*span,y*span,z*span];
    if(bat)m.poly([p(.02,.02,.15),p(.18,.09,.18),p(.51,-.05,.06),p(.42,-.03,-.05),p(.34,-.02,-.035),p(.28,-.03,-.15),p(.21,-.018,-.13),p(.12,-.03,-.20),p(.02,0,-.12)],'#5c4947',b);
    else{
      m.poly([p(.02,0,.07),p(.33,.01,.34),p(.51,.02,.25),p(.43,.02,-.02),p(.26,.01,-.10),p(.06,0,-.07)],'#302d2b',b);
      m.poly([p(.04,0,-.03),p(.33,.02,-.04),p(.36,.02,-.24),p(.24,.01,-.32),p(.05,0,-.14)],'#302d2b',b);
      const col=mon?'#e49b41':'#d7d39a';for(let i=0;i<3;i++){const z=.215-i*.15;m.poly([p(.07,.007,.015),p(.33,.027,z+.061),p(.39,.027,z+.021)],col,b);}
    }
  }
}
export const wingModels={};
for(const k of Object.keys(waders))wingModels[k]=m=>wader(m,k);
for(const k of Object.keys(flyers))wingModels[k]=m=>raptor(m,k);
for(const k of ['monarch','zebraLongwing','eveningBat'])wingModels[k]=m=>insect(m,k);
