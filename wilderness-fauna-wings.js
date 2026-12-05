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
function wings(m,s,span,body,primary,under,length,mode){
  for(const side of [-1,1]){
    const joint=m.joint([side*body*.46,0,length*.11],(t,a)=>{
      if(!flying(a))return [0,side*1.12,side*(-.27+.04*Math.sin(t))];
      const beat=a.behavior==='soar'?.10:1.06;return [.02,side*(.10+.075*Math.cos(t*6)),side*(.10+beat*.65*Math.sin(t*(span>1.5?3.5:6.8)))];});
    const p=(x,y,z)=>[side*x,y,z];
    const shoulder=p(body*.42,.035,length*.23),wrist=p(span*.30,.083,length*.13),tip=p(span*.5,-.015,-length*.40),rear=p(span*.24,.001,-length*.53),root=p(body*.51,-.01,-length*.27);
    m.poly([shoulder,wrist,rear,root],primary,joint);m.poly([wrist,tip,rear],under,joint);
    if(m.detail){
      for(let k=0;k<5;k++){const t=k/5,x=span*(.30+.19*t),z=length*(.10-.43*t);
        m.poly([p(x,.052,z),p(x+span*.055,.015,z-.08),p(x+span*(mode==='raptor'?.082:.045),-.026,z-length*(.42-.04*k))],under,joint);}
      m.poly([p(body*.55,.051,.01),p(span*.27,.086,length*.15),p(span*.25,.046,-length*.19)],primary,joint);
    }
  }
}
function wader(m,id){
  const [c,wing,leg,beak,H,L,N,B,W]=waders[id],pel=id==='brownPelican';
  const bodyY=H+.11;
  m.ell(0,bodyY,0,pel?.225:W*2.02,pel?.205:W*1.80,L,c);
  // Feathered wings are authored around y=0; lift their bind vertices to the shoulder.
  const start=m.verts.length,bones=m.joints.length;
  wings(m,1,L*2.98,L*.44,wing,id==='whiteIbis'?'#343c3c':wing,L,'wader');
  for(let j=start;j<m.verts.length;j++)m.verts[j].p[1]+=bodyY;
  for(let j=bones;j<m.joints.length;j++)m.joints[j].o[1]+=bodyY;
  const joint=m.joint([0,bodyY,L*.60],(t,a)=>[flying(a)?-.24:a.behavior==='forage'?.24+.26*Math.sin(t*1.3):.07*Math.sin(t*.66),.14*Math.sin(t*.8),0]);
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
    const x=side*W*.61,hip=[x,H,0],b=m.joint(hip,(t,a)=>[flying(a)?1.05:(a.behavior==='walk'?.24:.035)*Math.sin(2.4*t+side*1.57),0,0]);
    m.limb(hip,[x,H*.51,-.04],W*.23,W*.18,leg,b,4);m.limb([x,H*.51,-.04],[x,.03,.02],W*.18,W*.14,leg,b,4);
    if(m.detail)for(const dx of [-.05,0,.05])m.limb([x,.025,.02],[x+dx,.017,.11+(dx===0?.04:0)],W*.12,.003,leg,b,3);
  }
}
function raptor(m,id){
  const [back,wing,head,bill,span,L,H]=flyers[id],owl=id==='barredOwl',jay=id==='scrubJay';
  m.ell(0,0,0,H*.59,H*.69,L,back);
  const b=m.joint([0,.04,L*.43],(t,a)=>[.05*Math.sin(t+.4),.20*Math.sin(t*(owl?.43:.74)),0]);
  m.ell(0,H*.49,L*.70,H*(owl?.67:.44),H*(owl?.65:.47),H*.58,head,b);
  m.limb([0,H*.40,L*.84],[0,H*.33,L+(id==='beltedKingfisher'?.24:.11)],H*.18,.009,bill,b);
  eyes(m,H*(owl?.51:.40),H*.53,L*.77,H*.065,b);
  if(owl&&m.detail)for(const s of [-1,1]){m.ell(s*H*.25,H*.51,L*.92,H*.18,H*.23,.023,'#c2b294',b,5);m.ell(s*H*.25,H*.56,L*.948,.025,.029,.012,'#28251e',b,4);}
  const t=L*(jay?1.93:1.58),tone=id==='baldEagle'?'#d8d6c1':wing;
  m.poly([[-H*.35,-.03,-L*.51],[H*.35,-.03,-L*.51],[H*.52,-.047,-t],[-H*.52,-.047,-t]],tone);
  wings(m,id,span,H*.86,back,wing,L,id==='osprey'||id==='baldEagle'||id==='turkeyVulture'?'raptor':'passerine');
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
