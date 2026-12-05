// Additional exhibit animals use the same jointed mesh representation as the welcome galleries.
const tau=Math.PI*2;
function taperedTail(m,points,radii,colour,rate){
  const joint=m.joint(points[0],t=>[.08*Math.sin(t*rate+.3),.25*Math.sin(t*rate),0]);
  for(let i=0;i<points.length-1;i++)m.limb(points[i],points[i+1],radii[i],radii[i+1],colour,joint);
}
function ungulate(m,kind,foot,eyes){
  const rhino=kind==='rhino',ibex=kind==='ibex',okapi=kind==='okapi',capy=kind==='capybara',tapir=kind==='tapir';
  const h=rhino?1.38:ibex?1.04:okapi?1.36:capy?.49:.80;
  const w=rhino?.79:okapi?.49:tapir?.49:capy?.38:.36;
  const size=rhino?1.47:okapi?1.05:ibex?.78:tapir?.83:.65;
  const coat=rhino?'#898981':ibex?'#ae8c64':okapi?'#785348':tapir?'#4f5352':'#a88861';
  m.ell(0,h,0,w,w*.93,size,coat,-1,8);
  for(const s of [-1,1])for(const r of [-1,1]){
    foot(m,s*w*.60,h*.90,r*size*.59,h*.87,w*(rhino?.39:.34),coat,rhino?'#696d66':'#504740',s*r>0?0:Math.PI);
    if(okapi)for(let j=0;j<3;j++){const x=s*w*.7,z=r*size*.59,y=.36+j*.17;
      m.poly([[x,y,z-.10],[x,y+.06,z-.08],[x,y+.04,z+.1],[x,y-.02,z+.1]],'#d7c9ab');}
  }
  const joint=m.joint([0,h+.1,size*.52],t=>[.14*Math.sin(t*.67),.12*Math.cos(t*.76),0]);
  const hy=okapi?2.31:ibex?1.68:rhino?1.42:tapir?.99:.64,z=size*(capy?1.06:1.01);
  m.limb([0,h,size*.46],[0,hy,z*.91],w*.65,w*.42,coat,joint,6);
  m.ell(0,hy,z,w*.68,w*.70,w*1.17,coat,joint);
  eyes(m,w*.55,hy+.072,z+w*.33,joint,w*.108);
  for(const s of [-1,1]){
    m.poly([[s*w*.2,hy+w*.54,z-.11],[s*w*.78,hy+w*(okapi?1.49:.98),z-.25],[s*w*.54,hy+w*.48,z+.02]],coat,joint);
    if(ibex){
      const horn=[[s*.16,hy+.17,z],[s*.25,hy+.68,z-.20],[s*.32,hy+.85,z-.59],[s*.34,hy+.66,z-.85]];
      for(let j=0;j<3;j++)m.limb(horn[j],horn[j+1],.105-j*.027,.078-j*.029,'#675c46',joint,6);
    }
  }
  if(rhino){
    m.ell(0,hy-.17,z+.53,.34,.23,.47,coat,joint);
    m.limb([0,hy-.01,z+.78],[0,hy+.62,z+.91],.18,.016,'#d3c7a7',joint,7);
    m.limb([0,hy+.18,z+.38],[0,hy+.45,z+.42],.12,.012,'#baad90',joint);
  }
  if(tapir){m.limb([0,hy+.03,z+.23],[0,hy-.13,z+.62],.19,.105,coat,joint);
    for(const s of [-1,1])m.poly([[s*w*.85,h+.14,-.53],[s*w*.99,h+.17,.09],[s*w*.95,h-.16,.17],[s*w*.82,h-.22,-.46]],'#d3cdbd');}
  if(okapi||rhino)taperedTail(m,[[0,h+.10,-size*.85],[.09,h*.6,-size*1.10],[.12,h*.42,-size*1.16]],[.061,.035,.023],coat,.88);
}
function otter(m,eyes){
  const brown='#795e49';
  m.ell(0,.43,0,.32,.32,.78,brown);m.ell(0,.62,.60,.28,.25,.29,brown);m.ell(0,.53,.82,.21,.15,.18,'#bca381');
  eyes(m,.19,.67,.77,-1,.037);m.ell(0,.59,.99,.09,.055,.051,'#3c332e');
  for(const s of [-1,1])for(const r of [-1,1]){
    const b=m.joint([s*.18,.34,r*.39],t=>[.42*Math.sin(t*2+s*r),0,0]);m.limb([s*.18,.34,r*.39],[s*.36,.07,r*.39+.08],.092,.086,brown,b);}
  taperedTail(m,[[0,.42,-.60],[.11,.24,-1.01],[.28,.12,-1.40]],[.17,.11,.018],brown,1.7);
}
function bird(m,kind,eyes){
  const penguin=kind==='penguin',macaw=kind==='macaw',pelican=kind==='pelican';
  const body=macaw?'#c55247':penguin?'#3f4950':'#d0cdba',y=macaw?.73:penguin?.63:.87;
  m.ell(0,y,0,pelican?.37:.25,penguin?.51:.32,pelican?.69:.41,body);
  const b=m.joint([0,y+.13,.17],t=>[.1*Math.sin(t),.19*Math.sin(t*.76),0]);
  const hy=y+(penguin?.50:pelican?.53:.36),z=penguin?.16:.38;
  m.limb([0,y+.08,.17],[0,hy,z],.145,.11,body,b);
  m.ell(0,hy,z,.19,.18,.23,body,b);eyes(m,.15,hy+.03,z+.11,b,.038);
  if(pelican){
    m.limb([0,hy,z+.13],[0,hy-.02,z+.88],.106,.024,'#dcaf70',b,5);
    m.poly([[0,hy-.04,z+.18],[0,hy-.27,z+.43],[0,hy-.03,z+.87]],'#dfb171',b);
  }else m.limb([0,hy-.02,z+.17],[0,hy-(macaw?.21:.09),z+(macaw?.34:.48)],.087,.013,macaw?'#393e42':'#d5aa74',b);
  for(const s of [-1,1]){
    const j=m.joint([s*.16,y+.11,0],t=>[0,.09*Math.sin(t),s*.25*Math.sin(t*1.9)]);
    m.poly([[s*.18,y+.18,.23],[s*.36,y+.04,.08],[s*(macaw?.48:.39),y-.24,-.30],[s*.17,y-.12,-.43]],macaw?'#487c9f':body,j);
    m.limb([s*.10,y-.18,.02],[s*.12,.07,.03],.045,.045,macaw?'#686457':'#c2986b');
    m.limb([s*.12,.07,.03],[s*.15,.05,.22],.05,.045,'#b1936a');
  }
  if(penguin)m.ell(0,y-.01,.26,.185,.30,.10,'#e2dcc6');
  if(macaw)m.poly([[-.10,y,-.24],[.115,y,-.27],[0,y-.38,-1.08]],'#518b9a');
}
function swimming(m,kind,eyes){
  if(kind==='hammerhead'){
    m.ell(0,0,0,.43,.38,1.49,'#798d95',-1,8);m.ell(0,.05,1.1,.91,.16,.27,'#83979b');
    for(const s of [-1,1]){m.ell(s*.82,.08,1.15,.075,.076,.08,'#2d3940');
      m.poly([[s*.25,.02,.55],[s*.96,-.18,-.18],[s*.31,-.03,-.39]],'#94a5a2');}
    m.poly([[0,.21,.31],[0,1.09,-.24],[0,.26,-.58]],'#73858e');
    const b=m.joint([0,0,-.90],t=>[0,.41*Math.sin(t*1.85),0]);
    m.poly([[0,.15,-.97],[0,.83,-1.89],[0,.02,-1.47],[0,-.45,-1.82],[0,-.09,-.99]],'#7b8f99',b);
  }else if(kind==='sardine'){
    m.ell(0,0,0,.085,.14,.40,'#98bac0',-1,6);
    const b=m.joint([0,0,-.30],t=>[0,.43*Math.sin(t*3.8),0]);
    m.poly([[0,.03,-.3],[0,.18,-.55],[0,.01,-.46],[0,-.16,-.54],[0,-.03,-.30]],'#78969e',b);eyes(m,.067,.027,.26,-1,.025);
  }else if(kind==='eel'){
    const pts=Array.from({length:8},(_,i)=>[(i-3)*.08,.09*Math.sin(i*.9),(3.55-i)*.29]);
    m.ell(...pts[0],.16,.16,.29,'#829477');eyes(m,.16,.07,1.11,-1,.034);
    for(let i=1;i<pts.length;i++){const b=m.joint(pts[i-1],t=>[0,.28*Math.sin(t*2.1+i*.65),0]);m.limb(pts[i-1],pts[i],.16-i*.014,.15-i*.016,'#819273',b,6);}
  }else if(kind==='seahorse'){
    const joint=m.joint([0,.06,.03],t=>[.10*Math.sin(t),.1*Math.cos(t),0]);
    m.ell(0,.12,0,.16,.34,.16,'#d7ac68');m.limb([0,.24,.02],[0,.55,-.06],.13,.11,'#d3a15e',joint);
    m.ell(0,.55,.035,.125,.13,.18,'#d7ae70',joint);m.limb([0,.53,.14],[0,.52,.37],.07,.045,'#ce9c59',joint);
    eyes(m,.102,.58,.12,joint,.032);
    taperedTail(m,[[0,-.10,0],[0,-.32,.04],[0,-.47,-.08],[0,-.41,-.23],[0,-.32,-.18]],[.11,.076,.050,.031,.008],'#cea160',1.15);
  }else if(kind==='nautilus'){
    m.ell(0,.09,-.04,.22,.34,.39,'#d28e71',-1,9);
    for(const s of [-1,1])for(let i=0;i<6;i++){const a=i*.83;
      m.poly([[s*.195,.09,-.06],[s*.174,.09+.25*Math.sin(a),-.05+.27*Math.cos(a)],[s*.155,.09+.27*Math.sin(a+.24),-.05+.29*Math.cos(a+.24)]],'#edd9ba');}
    m.ell(0,-.08,.24,.145,.14,.17,'#e9ceb5');eyes(m,.14,-.055,.30,-1,.035);
    for(let i=0;i<7;i++){const a=i*tau/7,b=m.joint([0,-.1,.32],t=>[.26*Math.sin(t*2+i),.19*Math.cos(t*2+i),0]);
      m.limb([.07*Math.cos(a),-.1+.06*Math.sin(a),.30],[.16*Math.cos(a),-.10+.13*Math.sin(a),.56],.029,.008,'#e8c9ad',b,4);}
  }else{
    m.ell(0,.13,.08,.44,.18,.45,'#847762',-1,8);
    m.ell(0,.10,-.27,.28,.12,.34,'#91816a');
    taperedTail(m,[[0,.12,-.48],[.04,.10,-.82],[.06,.1,-1.09]],[.043,.027,.007],'#8d7e65',1.1);
    for(const s of [-1,1])for(let j=0;j<4;j++){const b=m.joint([s*.20,.08,.16-j*.10],t=>[.29*Math.sin(t*2+j+s),0,0]);m.limb([s*.20,.08,.16-j*.10],[s*.38,.045,.23-j*.10],.024,.012,'#675f51',b,4);}
  }
}
export function regionalSpecies(foot,eyes){
  const models={otter:m=>otter(m,eyes)};
  for(const kind of ['rhino','ibex','okapi','capybara','tapir'])models[kind]=m=>ungulate(m,kind,foot,eyes);
  for(const kind of ['pelican','penguin','macaw'])models[kind]=m=>bird(m,kind,eyes);
  for(const kind of ['hammerhead','sardine','eel','seahorse','nautilus','horseshoe'])models[kind]=m=>swimming(m,kind,eyes);
  return models;
}
