import {eyes} from './wilderness-fauna-rig.js';
function dolphin(m,kind){
  const manatee=kind==='floridaManatee',col=manatee?'#84938a':'#708f99',belly=manatee?'#a6aba0':'#becbc7';
  if(manatee){
    m.ell(0,0,.01,.43,.40,1.17,col,-1,9);m.ell(0,.04,.93,.30,.29,.38,col);
    m.ell(0,-.025,1.18,.235,.193,.20,belly);eyes(m,.25,.135,1.066,.026);
  }else{
    m.ell(0,0,0,.32,.35,1.11,col,-1,8);m.ell(0,.058,.81,.223,.216,.42,col);
    m.ell(0,-.041,1.13,.124,.084,.33,col);m.ell(0,-.089,1.15,.115,.041,.27,belly);
    m.poly([[0,.24,-.24],[0,.59,-.43],[0,.67,-.63],[0,.43,-.57],[0,.22,-.67]],col);eyes(m,.185,.088,.952,.034);
  }
  for(const s of [-1,1]){
    const b=m.joint([s*.19,-.06,.44],t=>[.14*Math.cos(t*1.4),0,s*.25*Math.sin(t*1.5)]);
    m.poly([[s*.15,-.055,.54],[s*.33,-.10,.54],[s*(manatee?.53:.60),-.27,.24],[s*(manatee?.51:.64),-.3,manatee?.13:-.10],[s*.29,-.12,.07]],col,b);
  }
  const j=m.joint([0,0,-.73],t=>[.29*Math.sin(t*(manatee?1.33:2.16)),0,0]);
  m.limb([0,-.01,-.69],[0,-.055,-1.33],manatee?.26:.18,manatee?.12:.085,col,j,7);
  if(manatee)m.ell(0,-.038,-1.53,.327,.069,.39,col,j,8);
  else for(const s of [-1,1])m.poly([[0,-.01,-1.21],[s*.20,.007,-1.33],[s*.54,-.003,-1.64],[s*.27,-.022,-1.59],[0,-.012,-1.53]],col,j);
}
function bonyFish(m,id){
  const tarpon=id==='atlanticTarpon',gar=id==='floridaGar',L=tarpon?.83:gar?.55:.36,W=tarpon?.17:gar?.083:.12,H=tarpon?.25:gar?.096:.16;
  const col=tarpon?'#91aaa9':gar?'#879473':'#819678',bell=tarpon?'#ccd3bf':'#b7ba92';
  m.ell(0,0,0,W,H,L,col,-1,8);m.ell(0,-H*.24,L*.69,W*.67,H*.52,L*.34,bell);
  if(gar)m.ell(0,-.016,L*1.08,W*.41,H*.33,L*.39,col);
  eyes(m,W*.68,H*.14,L*.72,W*.16);
  if(m.detail){for(const s of [-1,1]){
    m.poly([[s*W*.75,+.01,L*.29],[s*W*.83,-H*.48,L*.14],[s*W*.73,-H*.48,L*.21]],'#657e75');
    m.poly([[s*W*.86,-H*.13,L*.27],[s*W*1.46,-H*.60,-.024],[s*W*.89,-H*.43,L*.12]],bell);
    if(gar)for(let j=0;j<6;j++){const z=L*(-.64+.23*j);
      m.poly([[s*W*.84,H*.23,z],[s*W*.89,H*.22,z+.036],[s*W*.91,H*.012,z+.019]],'#565f46');}
  }}
  const f=gar?-.50:-.14;m.poly([[0,H*.76,L*f],[0,H*1.63,L*(f-.38)],[0,H*.60,L*(f-.40)]],col);
  const b=m.joint([0,0,-L*.65],t=>[0,.41*Math.sin(t*3.33),0]);
  m.poly([[0,H*.35,-L*.73],[0,H*1.00,-L*1.32],[0,0,-L*1.10],[0,-H*.94,-L*1.35],[0,-H*.26,-L*.73]],col,b);
}
function ray(m){
  const col='#707e77';m.ell(0,.038,.024,.23,.12,.43,col);
  for(const s of [-1,1]){
    const b=m.joint([s*.15,0,0],t=>[0,0,s*.36*Math.sin(t*1.78)]);
    m.poly([[s*.11,.06,.43],[s*.40,.015,.29],[s*.86,.01,.08],[s*.63,-.027,-.18],[s*.15,.048,-.36]],col,b);
    if(m.detail)for(let j=0;j<7;j++){const x=s*(.23+.07*(j%4)),z=.13-.13*Math.floor(j/4);m.ell(x,.045,z,.015,.007,.016,'#bfbbb0',b,4);}}
  const b=m.joint([0,0,-.29],t=>[0,.25*Math.sin(t),0]);m.limb([0,0,-.29],[.041,.01,-1.27],.035,.005,col,b);
  eyes(m,.15,.107,.26,.021);
}
function loggerhead(m){
  m.ell(0,.016,0,.34,.19,.55,'#967e59',-1,9);
  for(let j=0;j<3;j++){const z=(j-1)*.21;m.poly([[0,.197,z-.10],[.115,.179,z-.05],[.119,.18,z+.06],[.008,.201,z+.109],[-.106,.19,z+.044],[-.102,.184,z-.067]],'#b29769');}
  m.limb([0,.042,.34],[0,.07,.58],.09,.096,'#ae9973');m.ell(0,.087,.636,.123,.104,.166,'#ae9770');eyes(m,.092,.116,.705,.02);
  for(const s of [-1,1])for(const r of [-1,1]){const b=m.joint([s*.22,.04,r*.26],t=>[0,s*.13*Math.sin(t*1.7+r),s*.44*Math.sin(t*1.78+r)]);
    m.poly([[s*.17,.05,r*.27],[s*.33,.011,r*.38],[s*(r<0?.41:.66),-.042,r*.15],[s*(r<0?.38:.70),-.06,r*.05],[s*.25,.021,r*.15]],'#aa9f74',b);}
}
function otter(m){
  const brown='#775c46',cream='#baa489';
  m.ell(0,.24,-.045,.154,.169,.42,brown);m.ell(0,.33,.32,.14,.12,.146,brown);m.ell(0,.3,.44,.106,.07,.075,cream);
  m.ell(0,.325,.497,.05,.025,.025,'#443a33');eyes(m,.099,.365,.39,.016);
  for(const s of [-1,1]){
    m.ell(s*.107,.402,.28,.037,.035,.020,brown);
    for(const r of [-1,1]){const p=[s*.10,.16,r*.235],b=m.joint(p,(t,a)=>[.43*Math.sin(t*(a.behavior==='swim'?2.1:3.18)+s*r*1.57),0,0]);
      m.limb(p,[s*.17,.027,r*.243+.045],.061,.043,brown,b);}}
  const b=m.joint([0,.22,-.32],t=>[.12*Math.cos(t*1.6),.23*Math.sin(t*1.9),0]);m.limb([0,.22,-.32],[.034,.13,-.63],.098,.063,brown,b);m.limb([.034,.13,-.63],[.115,.08,-.87],.064,.016,brown,b);
}
export const aquatic={floridaManatee:m=>dolphin(m,'floridaManatee'),bottlenoseDolphin:m=>dolphin(m,'bottlenoseDolphin'),spottedEagleRay:ray,loggerheadTurtle:loggerhead,northAmericanRiverOtter:otter};
for(const id of ['atlanticTarpon','floridaGar','largemouthBass'])aquatic[id]=m=>bonyFish(m,id);
