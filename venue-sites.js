import {markForecourtParking} from './municipal-parking.js';
import {prepareCampus} from './world-campus.js';
import {streetParcels} from './world-campus-data.js';
import {drawReserveYard,drawCompound,drawPedestrianLinks,parkRail,shellWall} from './world-campus-exterior.js';
import {terminalCurb} from './apron-passengers.js';
import {airportFrontage,drawTerminalWing,apronParcel} from './airport-apron.js';
import {lettering} from './guide-lettering.js';

// Surveyed street center, rotation, half-width and lot dimensions in world metres.
// The reserved forecourts start beyond the driving lanes on existing, level parcels.
const parcels=[
  ["sundownzoo","zoo","Sundown Wildlife Park","Rockridge",2095.5329,-156.58,3.081,4.05,106,78,26,"G6"],
  ["bluecurrent","aquarium","Vice City Oceanarium","Catalan Key",5581.5322,-1188.5609,-1.7977,4.6,69,46,23,"I7"],
  ["palmettomall","mall","Palmetto Galleria","Downtown Vice City",2768.7325,643.7872,-1.5708,8.45,95,59,29,"G7"],
  ["vicemedical","hospital","Vice City Medical Center","Bayside",3118.643,-715.7762,-2.2146,4.05,40,22,16,"G7"],
  ["gellhornmedical","hospital","Gellhorn Community Hospital","Port Gellhorn",-2941.6597,-2371.6134,2.0347,4.05,34,19,16,"E3"],
  ["viceprecinct","police","Vice Beach Police Station","Vice Beach",5282.8625,-483.0693,-1.6807,4.05,29,18,14,"G8"],
  ["ambrosiaprecinct","police","Ambrosia County Station","Ambrosia",1010.3147,-3006.2634,2.7152,8.45,30,19,14,"E6"],
  ["palmmarket","grocery","Palm Grove Market","Little Cuba",2405.7745,597.9578,1.1109,4.6,28,18,15,"G6"],
  ["gellhornmarket","grocery","Harbor Fresh Grocery","Port Gellhorn",-2947.2074,-3552.8277,-2.367,4.05,28,17,15,"E3"],
  ["corner24","convenience","Corner 24","Bellville",2084.3796,-2150.4409,-0.1647,4.05,18,12,12,"F6"],
  ["keypantry","convenience","The Key Pantry","Key Lento",1125.4685,6787.8073,0.2433,4.05,19,12,12,"K6"],
  ["gulfstar","gas","Gulfstar Service","Capri",-3426.3186,769.1032,3.0513,4.6,29,13,20,"G3"],
  ["keysfuel","gas","Overseas Fuel & Bait","Southwind",-2938.1601,7501.7618,-1.4711,4.6,30,14,20,"L3"],
  ["vicearms","gunshop","Vice Sporting Arms","Ocean Beach",5571.762406,569.00566,1.8046704,4.05,12,9,10,"G8"],
  ["harborarms","gunshop","Harbor Sporting Arms","Port Gellhorn",-3272.124262,-2731.382976,3.02468666,4.6,12,9,10,"E3"],
  ["tackle","gunshop","Chuck’s Tackle & Shot","Key Lento",1075.237527,6817.472687,2.266446479,4.05,12,9,10,"K6"],
  ["airport","airport","Vice City International Airport","Airport District",1199.592116,1233.988179,0,4.25,38,22,15,"H6"],
];
const palettes={
  gunshop:['#c7b9a0','#8b4d3c','#344c4a'],
  airport:['#cbd8cf','#64888e','#264e5b'],
  hospital:['#e4dfcf','#578f83','#43817d'],police:['#d4c5ab','#496478','#355368'],
  grocery:['#e4cfaa','#588565','#3d6859'],convenience:['#d3bda8','#e29a68','#3e6265'],
  gas:['#dddcc7','#d59453','#33686b'],zoo:['#cbb38a','#66875e','#365b48'],
  aquarium:['#a9cdc6','#64b2ae','#285d74'],mall:['#d5b498','#ae7666','#456a70']
};
const shortNames={
  vicearms:'VICE SPORTING ARMS',harborarms:'HARBOR SPORTING ARMS',tackle:'TACKLE AND SHOT',
  vicemedical:'VICE CITY MEDICAL',gellhornmedical:'GELLHORN HOSPITAL',viceprecinct:'VICE BEACH POLICE',
  ambrosiaprecinct:'COUNTY POLICE',palmmarket:'PALM GROVE MARKET',gellhornmarket:'HARBOR FRESH',
  corner24:'CORNER 24',keypantry:'THE KEY PANTRY',gulfstar:'GULFSTAR',keysfuel:'FUEL AND BAIT',
  sundownzoo:'SUNDOWN WILDLIFE PARK',bluecurrent:'VICE CITY OCEANARIUM',palmettomall:'PALMETTO GALLERIA'
};
const chalk='#f6eacd',brass='#b39662',paver='#b8ad9a',glass='#638d99',shadow='#34484b';
const tau=Math.PI*2;

function localFrame(g,site,blocks,solids,lights){
  const {x,z,a,half}=site,c=Math.cos(a),s=Math.sin(a);
  // Local v=0 is the curb and positive v leads through the entrance.
  const at=(u,v,dir=a+Math.PI)=>({x:x+c*u-s*(half+v),z:z+s*u+c*(half+v),a:dir});
  function box(u,y,v,w,h,d,col,mat=0){
    const p=at(u,v);g.box(p.x,y,p.z,w,h,d,col,a,mat);
  }
  function pipe(u,y,v,r,r2,h,col,n=9,mat=0){const p=at(u,v);g.cyl(p.x,y,p.z,r,r2,h,col,n,mat)}
  const pt=([u,y,v])=>[x+c*u-s*(half+v),y,z+s*u+c*(half+v)];
  function face(points,col,mat=0){
    const [a,b,c,d]=points.map(pt);
    if(!d||!g.quad){g.tri(a,b,c,col,mat);if(d)g.tri(a,c,d,col,mat)}
    else g.quad(a,b,c,d,col,mat);
  }
  function floor(u,v,w,d,col,h=.092){
    const corners=[[u-w/2,h,v-d/2],[u-w/2,h,v+d/2],[u+w/2,h,v+d/2],[u+w/2,h,v-d/2]];
    face(corners,col);
    if(w>=1.1&&d>=1.1&&h<.25)g.pave?.(...corners.map(pt));
  }
  const block=(u,v,w,d,h)=>blocks.push({...at(u,v,a),w,d,h});
  const pole=(u,v,r,h)=>solids.push({...at(u,v),r,h});
  const light=(u,y,v)=>{const p=at(u,v);lights.push({x:p.x,y,z:p.z})};
  function rainRoof(u,top,v,w,d){
    const p=at(u,v);g.rainRoof?.(p.x,top,p.z,w,d,a);
  }
  function sign(u,y,v,text,w,h,bg,ink,lit=false){
    box(u,y,v,w,.99*h,.16,bg);
    const units=Array.from(text).reduce((sum,k)=>sum+(k===' '?3.4:6),-1);
    const pixel=Math.min((w-.3)/units,(h-.15)/7),start=-units*pixel/2;
    lettering((l,b,r,t)=>face([[u-l,b,v-.105],[u-r,b,v-.105],[u-r,t,v-.105],[u-l,t,v-.105]],ink,lit?4:0),
      text,start,y+pixel*3.5,pixel,ink);
  }
  function planter(u,v,big=false){
    const size=big?1.3:.72;
    pipe(u,.29,v,size,size*.95,.58,'#b3987e',9);pipe(u,.62,v,size*.8,size*.85,.15,'#605d45',9);
    pipe(u,1.43,v,.12,.10,1.68,'#87704d',7);pipe(u,2.16,v,size*1.05,size*.44,1.45,'#648250',8);
    pipe(u,2.75,v,size*.78,.06,.65,'#77905b',8);pole(u,v,size,.68);
  }
  function lamp(u,v){
    pipe(u,2.36,v,.095,.07,4.72,shadow,6);box(u,4.78,v,.89,.12,.52,shadow);
    box(u,4.69,v,.74,.055,.39,'#ffdda6',4);light(u,4.56,v);pole(u,v,.11,4.8);
  }
  function bench(u,v){
    for(const shift of [-.75,.75])box(u+shift,.27,v,.1,.48,.48,shadow);
    for(let i=0;i<3;i++)box(u,.51,v-.19+i*.18,1.91,.095,.15,'#a58266');
    box(u,.88,v+.21,1.91,.28,.09,'#a58266');block(u,v,1.91,.54,1);
  }
  return {at,box,pipe,face,floor,block,pole,light,sign,planter,lamp,bench,rainRoof};
}

function entry(f,site){
  const {fore,w,d,type}=site,[wall,trim,ink]=palettes[type],v=fore,wide=w>30;
  const center=site.footprints[0].cu;
  const {box,block,floor,pipe}=f;
  floor(center,fore/2,w+1.8,fore,'#908f88',.084);
  floor(center,v-3.1,w+.3,6,paver,.102);
  if(type!=='airport'){
    const bay=type==='gas'?2:0;
    floor(bay,7.55,3.2,.105,'#e7d9a3',.103);
    for(const u of [-1.6,1.6])floor(bay+u,4.81,.10,5.5,'#e7d9a3',.103);
    // Painted pedestrian crossing between the visitor parking bay and the entrance plaza.
    for(let t=7;t<v-4.4;t+=1.3)floor(0,t,2.05,.40,'#e8dfc5',.103);
  }
  f.lamp(w/2-.65,2.0);f.planter(-w/2+1.05,v-1.81,wide);
  if(w>22)f.bench(w/2-2.53,v-1.35);
  const height={gunshop:4.72,hospital:14.6,police:8.8,grocery:6.8,convenience:4.65,gas:4.8,zoo:5.8,aquarium:13.2,mall:14.5,airport:6.75}[type];
  const lobby=site.portalWidth;
  if(type!=='zoo'){
    // Only the four exterior walls are solid. The threshold cuts all the way
    // through the front face and retains an uninterrupted floor across the sill.
    const lo=center-w/2,hi=center+w/2;
    const openings=[...site.footprints[0].openings,{side:'front',offset:0,width:lobby}];
    for(const [side,edge] of [['front',v],['back',v+d]])shellWall(f,side,center,edge,w,height,openings,wall,trim);
    for(const [side,edge] of [['left',lo],['right',hi]])shellWall(f,side,v+d/2,edge,d,height,openings,wall,trim);
    floor(center,v+d/2,w-.25,d-.25,'#c1b89e',.106);
    box(center,height+.1,v+d/2,w+.4,.22,d+.35,trim);
    // Sliding glazed leaves are pocketed behind the jambs while the doors are open.
    for(const side of [-1,1])box(side*(lobby/2+.49),1.53,v+.21,.92,2.98,.061,glass,2);
  }
  box(0,3.28,v-.29,lobby+.54,.18,.75,trim);
  for(const u of [-lobby/2,lobby/2])box(u,1.59,v-.24,.13,3.15,.17,chalk);
  if(type!=='zoo'){
    const roof=type==='hospital'||type==='mall'||type==='aquarium'?2.7:1;

    box(w*.22,height+.28+roof*.44,v+d*.68,w*.22,roof*.88,d*.19,'#829092');
  }
  return height;
}

// Side bays are measured from the doorway to the actual edges of the
// building. Some entrances sit to one side of their façade.
function sideBay(site,side,fraction){
  return (site.footprints[0].cu+side*site.w/2)*fraction;
}
function windows(f,u,y,v,w,h,trim,n=6){
  f.box(u,y,v,w,h,.13,glass,2);
  f.box(u,y-h/2-.09,v-.08,w+.18,.16,.30,trim);
  for(let i=0;i<=n;i++)f.box(u-w/2+i*w/n,y,v-.105,.095,h+.12,.08,trim);
}
function canopy(f,u,y,v,w,d,trim){
  f.box(u,y,v,w,.30,d,trim);f.box(u,y-.19,v,w-.22,.07,d-.18,'#e0d5bb');
  for(const s of [-1,1]){const x=u+s*(w/2-.48);f.pipe(x,y/2,v-d/2+.42,.13,.12,y,'#9ca59c',8);f.pole(x,v-d/2+.42,.14,y);}
  for(const s of [-1,1]){f.box(u+s*w*.27,y-.242,v,.76,.036,.25,'#fff3ca',4);f.light(u+s*w*.27,y-.27,v);}
}
function emergency(f,site){
  const {w,fore:v}=site,[wall,trim,ink]=palettes.hospital;
  for(const y of [6.7,9.65,12.7])windows(f,site.footprints[0].cu,y,v-.11,w*.89,1.55,wall,Math.round(w/3.6));
  f.box(sideBay(site,-1,.77),8.1,v-.17,3.3,13.2,.59,trim);
  f.box(sideBay(site,-1,.77),11.6,v-.53,2.34,.69,.10,chalk,4);f.box(sideBay(site,-1,.77),11.6,v-.54,.72,2.22,.12,chalk,4);
  canopy(f,1.55,4.24,v-2.11,14.7,4.5,trim);
  f.sign(1.55,4.48,v-4.45,shortNames[site.id],14.7,.95,ink,chalk,true);
  f.sign(sideBay(site,1,.69),2.97,v-.20,'EMERGENCY',6.1,.70,'#8c5849',chalk,true);

}
function precinct(f,site){
  const {w,fore:v}=site,[wall,trim,ink]=palettes.police;
  windows(f,site.footprints[0].cu,6.25,v-.1,w*.76,1.5,wall,8);
  canopy(f,0,4.27,v-1.8,10.8,3.9,trim);
  f.sign(0,4.52,v-3.85,shortNames[site.id],10.9,1.02,ink,chalk,true);
  const u=sideBay(site,-1,.78);
  f.box(u,5.15,v-.37,3.70,10.3,1.1,ink);f.box(u,10.38,v-.36,3.86,.18,1.25,brass);
  f.face([[u-1.01,8.85,v-.96],[u,9.20,v-.96],[u+1.01,8.85,v-.96],[u+.81,7.96,v-.96]],'#e0bd70');
  f.face([[u-1.01,8.85,v-.97],[u+.81,7.96,v-.97],[u,7.16,v-.97]],'#e0bd70');
  f.sign(u,5.93,v-.96,'PD',2.05,1.12,ink,chalk);
  f.pipe(w*.41,3.3,v-4,.055,.041,6.6,brass,7);f.pole(w*.41,v-4,.12,6.55);
  f.face([[w*.41,6.43,v-4],[w*.41+1.98,6.09,v-4.38],[w*.41+1.98,5.30,v-4.38],[w*.41,5.63,v-4]],'#6d92a5');
}
function market(f,site){
  const {w,fore:v,type}=site,[wall,trim,ink]=palettes[type],shop=type==='grocery';
  for(const side of [-1,1])windows(f,side*w*.309,1.92,v-.12,w*.30,2.35,wall,shop?4:2);
  const y=shop?4.0:3.5,count=shop?17:11;
  for(let i=0;i<count;i++){
    const left=-w*.48+w*.96*i/count,right=-w*.48+w*.96*(i+1)/count;
    f.face([[left,y+.38,v-.02],[right,y+.38,v-.02],[right,y-.16,v-1.65],[left,y-.16,v-1.65]],i%2?trim:chalk);
    f.box((left+right)/2,y-.28,v-1.63,right-left,.25,.10,i%2?trim:chalk);
  }
  f.sign(0,shop?5.68:4.37,v-.21,shortNames[site.id],w*.85,shop?1.25:1.00,ink,chalk,true);
  if(shop){
    for(let j=0;j<3;j++){
      const u=-w*.29+j*1.2;
      f.box(u,.56,v-1.84,1.10,.63,.82,'#b38b5d');f.block(u,v-1.84,1.1,.82,.95);
      for(let i=0;i<6;i++)f.pipe(u+(i%3-1)*.30,.91,v-1.86+Math.floor(i/3)*.24,.134,.115,.18,['#d7934e','#8ca155','#bb6551'][j],6);
    }
    for(let i=0;i<3;i++){const u=w*.31+i*.35;f.box(u,.64,v-1.82,.50,.36,.61,'#9aaba6');f.box(u,1.01,v-1.55,.62,.072,.08,trim);}
  }else{
    f.box(-w*.33,.70,v-1.25,1.46,1.35,.73,'#dfdfc9');f.block(-w*.33,v-1.25,1.46,.73,1.35);
    f.sign(-w*.33,.83,v-1.67,'ICE',1.21,.52,'#527787',chalk);
    f.box(w*.36,.58,v-.92,.65,1.12,.48,'#85766b');
    f.box(w*.36,.84,v-1.17,.44,.26,.06,'#e4dac6');
  }
}
function fuel(f,site){
  const {w,fore:v}=site,[wall,trim,ink]=palettes.gas;
  for(const side of [-1,1])windows(f,side*w*.28,1.96,v-.12,w*.26,2.31,wall,3);
  f.sign(0,4.16,v-.15,shortNames[site.id],w*.65,1.03,ink,chalk,true);
  canopy(f,0,5.27,7.55,w*.71,7.6,trim);
  f.sign(0,5.46,3.62,'FUEL',5.10,.69,ink,chalk,true);
  for(const side of [-1,1]){
    const u=side*6.35,z=7.4;
    f.floor(u,z,2.3,3.17,'#c4c3af',.13);
    f.box(u,.60,z,1.17,1.11,.59,trim);f.box(u,1.57,z,1.19,.91,.64,'#efebd9');f.block(u,z,1.27,.69,2.08);
    f.box(u,1.67,z-.36,.77,.34,.07,shadow);f.box(u,1.28,z-.36,.57,.11,.075,'#b2986c');
    for(const k of [-1,1]){f.box(u+k*.63,1.02,z-.02,.082,.92,.1,shadow);f.pipe(u+k*.96,.38,z,.054,.054,.73,'#ddc96b',6);f.pole(u+k*.96,z,.07,.73);}
    site.pumps.push(f.at(u,z));
  }
  const u=-w*.45;
  f.pipe(u,2.24,3.6,.20,.17,4.48,ink,8);f.pole(u,3.6,.23,4.6);
  f.sign(u,3.72,3.6,'GAS',3.11,1.42,ink,chalk,true);
}
function zoo(f,site){
  const {w,d,fore:v}=site,[wall,trim,ink]=palettes.zoo;
  f.floor(0,v+d/2,w,d,'#74895c',.105);
  f.floor(0,v+d/2,3.6,d,'#cbbb91',.117);
  for(const side of [-1,1]){
    const x=side*w*.32;
    f.box(x,1.36,v+2.1,4.4,2.72,3.3,wall);f.block(x,v+2.1,4.4,3.3,2.72);
    f.box(x,2.88,v+1.9,4.94,.32,4.2,ink);windows(f,x,1.54,v+.39,3.35,.95,trim,3);
    f.sign(x,2.48,v+.31,side<0?'TICKETS':'MEMBERS',3.7,.57,trim,chalk);
    f.planter(x,v-1.76,true);
    parkRail(f,side<0?'left':'right',v+d/2,side*w/2,d,[]);
  }
  parkRail(f,'back',0,v+d,w,site.footprints[0].openings);
  f.box(0,5.35,v+1.6,8.25,1.38,2.25,'#866a4e');
  f.sign(0,5.71,v-.28,shortNames[site.id],17.1,1.51,ink,'#ffdf92',true);
  for(const u of [-5.4,5.4]){f.pipe(u,2.89,v-.34,.34,.28,5.78,'#93754b',8);f.pole(u,v-.34,.34,5.78);}
  // Brass silhouette over the entrance: giraffe neck and head set above the long back.
  f.box(1.66,7.02,v-.18,2.26,.87,.42,brass);f.box(.54,8.12,v-.18,.42,2.7,.38,brass);
  f.box(.16,9.4,v-.18,1.11,.42,.42,brass);for(const k of [-.31,.09])f.pipe(k+.56,9.75,v-.18,.06,.064,.37,brass,6);
  for(const u of [.85,2.45])f.box(u,6.44,v-.18,.15,.84,.31,brass);

}
function aquarium(f,site){
  const {w,d,fore:v}=site,[wall,trim,ink]=palettes.aquarium;
  // A long curved glass sail with uneven crest heights makes the ocean pavilion distinctive at road distance.
  for(let i=0;i<12;i++){
    const x0=-w*.49+w*.98*i/12,x1=-w*.49+w*.98*(i+1)/12;
    const crest=x=>13.65+5*(.5+.5*Math.cos((x/w+.16)*tau));
    f.face([[x1,10.34,v-.98],[x0,10.34,v-.98],[x0,crest(x0),v+.3],[x1,crest(x1),v+.3]],i%2?'#7eaaa9':'#679da5',2);
    f.face([[x1,crest(x1),v+.25],[x0,crest(x0),v+.25],[x0,13.28,v+d*.53],[x1,13.28,v+d*.53]],'#8bb1ac');
    f.box(x0,11.83,v-.57,.14,3.24,.19,wall);
  }
  windows(f,0,7.37,v-.17,w*.89,4.4,trim,15);
  canopy(f,0,4.49,v-2.34,16.0,4.9,ink);
  f.sign(0,8.8,v-.36,shortNames[site.id],22,2.12,ink,'#e7f2dc',true);
  f.sign(0,4.67,v-4.84,'AQUARIUM',11.7,1.0,trim,ink);
  // Metallic shoal sculptures on the façade, with individual caudal fins.
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const u=side*w*(.28+i%3*.085),y=6.82+Math.floor(i/3)*2.08+Math.sin(i*.85),z=v-.44;
    f.face([[u-1.08,y,z],[u-.12,y+.40,z],[u+1.0,y,z],[u-.16,y-.30,z]],'#d2e6c8',4);
    f.face([[u+.72,y,z],[u+1.53,y+.35,z],[u+1.50,y-.31,z]],'#c3d8be');
  }
  for(const s of [-1,1]){
    f.floor(s*w*.3,v-5.55,w*.21,2.4,'#6c9996',.125);
    for(let j=0;j<2;j++)f.pipe(s*w*.3+j*4-1.5,1.02,v-5.66,.11,.055,1.9,'#c6dbce',8);
    f.planter(s*w*.39,v-3.9,true);
  }
}
function mall(f,site){
  const {w,fore:v,d}=site,[wall,trim,ink]=palettes.mall;
  for(const side of [-1,1]){
    const edge=sideBay(site,side,1),u=(edge+side*6.7)/2,width=Math.max(2,Math.abs(edge)-7.5);
    windows(f,u,3.4,v-.12,width,4.54,wall,6);
    windows(f,u,9.65,v-.12,width,3.06,wall,6);
    f.box(u,6.58,v-.44,width,.48,1.15,trim);
    for(let j=0;j<4;j++)f.box(u+(j-1.5)*width*.24,2.93,v-1.12,width*.18,.25,2.02,'#637e78');
    f.sign(u,12.47,v-.22,side<0?'FOOD HALL':'DEPARTMENT STORE',width,1.15,ink,chalk,true);
    f.planter(u+side*1.8,v-3.1,true);f.bench(u-side*1.5,v-3.1);
  }
  const half=9.35;
  for(let i=0;i<12;i++){
    const a=tau*.5*i/12,b=tau*.5*(i+1)/12;
    const rim=(ang,z)=>[half*Math.cos(ang),12.1+half*Math.sin(ang)*.70,z];
    f.face([rim(a,v-.35),rim(b,v-.35),rim(b,v+d*.67),rim(a,v+d*.67)],i%2?'#91aaa6':'#66949a',2);
    f.face([[0,12.0,v-.33],rim(b,v-.33),rim(a,v-.33)],'#668e94',2);
    f.box(half*Math.cos(a),12.12+half*Math.sin(a)*.70,v+d*.33,.12,.13,d*.68,wall);
  }
  windows(f,0,8.12,v-.28,18.41,7.55,wall,9);
  for(const s of [-1,1])f.box(s*9.7,7.32,v-.4,.96,14.64,1.05,trim);
  canopy(f,0,4.37,v-3.10,18.9,6.4,ink);
  f.sign(0,10.95,v-.51,shortNames[site.id],21.3,1.90,ink,chalk,true);
  f.sign(0,4.52,v-6.47,'SOUTH ATRIUM',9.35,.89,trim,chalk);
}

function armsFront(f,site){
  const {w,fore:v}=site;
  for(const side of [-1,1])windows(f,side*w*.31,1.84,v-.13,w*.29,1.88,'#6f7d74',2);
  f.box(0,3.5,v-.58,w+.22,.16,1.30,'#7b5643');
  f.sign(0,4.08,v-.18,shortNames[site.id],w*.96,1.04,'#364d48',chalk,true);
  f.light(0,3.32,v-.71);
}

export function campaignGunShop(g,blocks,solids){
  const lights=[];
  const site={id:'tackle',type:'gunshop',name:'Chuck’s Tackle & Shot',area:'Key Lento',x:-58.5,z:331,half:4,a:0,fore:2.6,pumps:[],campus:[],parkingBays:[]};
  prepareCampus(site);
  const front=site.footprints[0];site.w=front.w;site.d=front.d;
  const f=localFrame(g,site,blocks,solids,lights);
  site.road={x:site.x,z:site.z,a:Math.PI/2};site.parking=f.at(-9,2.0,Math.PI/2);site.door=site.threshold;
  site.reserved=(x,z,r=0)=>Math.abs(x-site.x)<site.w/2+1+r&&z>335-r&&z<site.threshold.z+site.d+1+r;
  const h=4.72,open=[{side:'front',offset:0,width:site.portalWidth}],center=front.cv;
  for(const [side,edge] of [['front',site.fore],['back',site.fore+site.d]])shellWall(f,side,0,edge,site.w,h,open,'#c7b9a0','#85594c');
  for(const [side,x] of [['left',-site.w/2],['right',site.w/2]])shellWall(f,side,center,x,site.d,h,[], '#c7b9a0','#85594c');
  f.box(0,h+.08,center,site.w+.25,.16,site.d+.22,'#6b8077');
  f.floor(0,site.fore/2,site.w,site.fore,'#bdb7a1',.075);armsFront(f,site);
  return {site,lights};
}

const builders={gunshop:armsFront,airport:airportFrontage,hospital:emergency,police:precinct,grocery:market,convenience:market,gas:fuel,zoo,aquarium,mall};

export function buildVenueSites(g,blocks,solids,nearRoad){
  const lights=[],venues=[],frames=[];
  for(const [id,type,name,area,oldX,oldZ,oldAngle,oldHalf,oldWidth,oldDepth,fore,grid] of parcels){
    const [,x,z,a,half]=streetParcels[id];
    const approach={gunshop:10,airport:15,zoo:13,aquarium:14,mall:16,hospital:14,police:12,grocery:11,convenience:10,gas:15}[type];
    const site={id,type,name,area,x,z,a,half,fore:approach,grid,pumps:[]};
    prepareCampus(site);
    const front=site.footprints[0];
    site.w=front.w;site.d=front.d;
    site.legacyDoor={x:oldX-Math.sin(oldAngle)*(oldHalf+fore-.62),z:oldZ+Math.cos(oldAngle)*(oldHalf+fore-.62)};
    const f=localFrame(g,site,blocks,solids,lights);
    site.road={x,z,a:a+Math.PI/2};
    site.parking=f.at(type==='gas'?2:0,type==='gas'?5.2:4.1,a+Math.PI);
    site.door=site.threshold;
    const levels=new Map();
    for(const part of site.footprints.slice(1)){
      if(part.floor<0)continue;
      const key=part.u.toFixed(2)+'/'+part.v.toFixed(2);
      const lot=levels.get(key)||{l:Infinity,r:-Infinity,n:Infinity,s:-Infinity,h:0,sections:[],kind:type};
      lot.l=Math.min(lot.l,part.cu-part.w/2);lot.r=Math.max(lot.r,part.cu+part.w/2);
      lot.n=Math.min(lot.n,part.cv-part.d/2);lot.s=Math.max(lot.s,part.cv+part.d/2);
      lot.u=(lot.l+lot.r)/2;lot.v=(lot.n+lot.s)/2;lot.w=lot.r-lot.l;lot.d=lot.s-lot.n;lot.h=Math.max(lot.h,part.floor+(type==='zoo'?7:type==='mall'?10:9));lot.sections.push(part);
      levels.set(key,lot);
    }
    const lots=[...levels.values()];
    site.campus=['zoo','aquarium','mall','hospital','police','airport'].includes(type)?(lots.length?lots:[{u:front.cu,v:front.cv,w:front.w,d:front.d,h:13.2,kind:'shore hall'}]):[];
    const c=Math.cos(a),sn=Math.sin(a);
    // Reserve the actual approach and overhead links as well as the buildings.
    // Terrain generation can still place scenery elsewhere across the park.
    const spans=site.links.flatMap(link=>link.points.slice(1).flatMap((b,i)=>{
      const a=link.points[i],dx=b.x-a.x,dz=b.z-a.z,n=dx*dx+dz*dz;
      return n<.01||Math.min(a.y,b.y)<-.1?[]:[{a,dx,dz,n,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)}];
    }));
    const rectangles=[{l:front.cu-front.w/2,r:front.cu+front.w/2,n:0,s:site.fore+front.d},...lots];
    if(type==='airport')rectangles.push(apronParcel);
    const points=rectangles.flatMap(q=>[f.at(q.l,q.n),f.at(q.r,q.n),f.at(q.r,q.s),f.at(q.l,q.s)]);
    const minX=Math.min(...points.map(q=>q.x))-5,maxX=Math.max(...points.map(q=>q.x))+5;
    const minZ=Math.min(...points.map(q=>q.z))-5,maxZ=Math.max(...points.map(q=>q.z))+5;
    site.reserved=(px,pz,r=0)=>{
      if(px<minX-r||px>maxX+r||pz<minZ-r||pz>maxZ+r)return false;
      const dx=px-x,dz=pz-z,u=dx*c+dz*sn,v=-dx*sn+dz*c-half;
      if(Math.abs(u-front.cu)<front.w/2+2+r&&v>=-.35-r&&v<site.fore+site.d+2+r)return true;
      if(type==='airport'&&u>apronParcel.l-r&&u<apronParcel.r+r&&v>apronParcel.n-r&&v<apronParcel.s+r)return true;
      if(lots.some(q=>Math.abs(u-q.u)<q.w/2+2+r&&Math.abs(v-q.v)<q.d/2+2+r))return true;
      const gap=2.2+r;
      return spans.some(q=>{
        if(px<q.minX-gap||px>q.maxX+gap||pz<q.minZ-gap||pz>q.maxZ+gap)return false;
        const tx=px-q.a.x,tz=pz-q.a.z,t=Math.max(0,Math.min(1,(tx*q.dx+tz*q.dz)/q.n));
        return (tx-q.dx*t)**2+(tz-q.dz*t)**2<gap*gap;
      });
    };
    entry(f,site);builders[type](f,site);
    if(id==='tackle'){
      // Keep the shop SUV in its own striped bay and the visitor driveway clear.
      const u=-8.75;site.serviceBay=f.at(u,4.25,a+Math.PI);
      f.floor(u,4.20,3.9,7.9,'#898981',.085);
      for(const edge of [-1.75,1.75])f.floor(u+edge,4.30,.11,6.3,'#e6d7ab',.105);
      const publicSpace=site.reserved;
      site.reserved=(px,pz,r=0)=>publicSpace(px,pz,r)||
        Math.abs((px-x)*c+(pz-z)*sn-u)<2.4+r&&Math.abs(-(px-x)*sn+(pz-z)*c-half-4.25)<4.4+r;
    }
    if(type!=='airport')markForecourtParking(f,site);
    for(const lot of lots){
      if(type==='airport')drawTerminalWing(f,lot);
      else if(type==='zoo')drawReserveYard(f,lot);
      else drawCompound(f,lot,site,palettes[type]);
    }
    drawPedestrianLinks(g,site);
    venues.push(site);frames.push(f);
  }
  function peopleAt(time,player){
    if(!player)return [];
    const result=[];
    for(let i=0;i<venues.length;i++){
      const site=venues[i],f=frames[i];
      if(Math.hypot(player.x-site.door.x,player.z-site.door.z)>125)continue;
      if(site.type==='airport'){terminalCurb(f,site,time,result);continue}
      const busy=['zoo','aquarium','mall'].includes(site.type),uniform=palettes[site.type][2],count=busy?7:3;
      for(let j=0;j<count;j++){
        const visitor=!!j,span=site.w*(busy?.22:.21),period=26+(i*3+j*7)%17,phase=((time+j*7.31+i)%period)/period;
        const moving=visitor&&phase<.80,reverse=phase>.40;
        const t=phase<.40?phase/.40:phase<.8?(phase-.4)/.4:0;
        const laneCenter=site.type==='hospital'?2.8:0;
        const u=visitor?laneCenter+(phase>=.8?-span:span*(reverse?1-2*t:2*t-1)):3.5;
        const walkway=site.type==='zoo'||site.type==='aquarium'?6.5:site.type==='hospital'?5.65:site.type==='mall'?7.5:3.4;
        const v=visitor?site.fore-walkway-(j%3)*.81:site.fore-.98;
        const p=f.at(u,v,site.a+(moving?(reverse?-Math.PI/2:Math.PI/2):0));
        result.push({...p,id:site.id+'-'+j,role:visitor?'guest':'worker',officer:!visitor&&site.type==='police',
          color:visitor?['#698a88','#b38c69','#a95c64','#8a9c9a'][j%4]:uniform,walk:moving?time*5.7+j:0,
          pose:moving?'idle':visitor?'watch':'talk'});
      }
    }
    return result;
  }
  return {venues,lights,peopleAt,reserved:(x,z,r=0)=>venues.some(v=>v.reserved(x,z,r))};
}
