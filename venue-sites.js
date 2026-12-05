import {lettering} from './guide-lettering.js';

// Surveyed street center, rotation, half-width and lot dimensions in world metres.
// The reserved forecourts start beyond the driving lanes on existing, level parcels.
const parcels=[
  ["sundownzoo","zoo","Sundown Wildlife Park","Rockridge",2095.5329,-156.58,3.081,4.05,106,78,26,"G6"],
  ["bluecurrent","aquarium","Blue Current Aquarium","Washington Beach",5581.5322,-1188.5609,-1.7977,4.6,69,46,23,"F8"],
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
];
const palettes={
  hospital:['#e4dfcf','#578f83','#43817d'],police:['#d4c5ab','#496478','#355368'],
  grocery:['#e4cfaa','#588565','#3d6859'],convenience:['#d3bda8','#e29a68','#3e6265'],
  gas:['#dddcc7','#d59453','#33686b'],zoo:['#cbb38a','#66875e','#365b48'],
  aquarium:['#a9cdc6','#64b2ae','#285d74'],mall:['#d5b498','#ae7666','#456a70']
};
const shortNames={
  vicemedical:'VICE CITY MEDICAL',gellhornmedical:'GELLHORN HOSPITAL',viceprecinct:'VICE BEACH POLICE',
  ambrosiaprecinct:'COUNTY POLICE',palmmarket:'PALM GROVE MARKET',gellhornmarket:'HARBOR FRESH',
  corner24:'CORNER 24',keypantry:'THE KEY PANTRY',gulfstar:'GULFSTAR',keysfuel:'FUEL AND BAIT',
  sundownzoo:'SUNDOWN WILDLIFE PARK',bluecurrent:'BLUE CURRENT',palmettomall:'PALMETTO GALLERIA'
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
  const face=(points,col,mat=0)=>points.length===3?g.tri(...points.map(pt),col,mat):g.quad(...points.map(pt),col,mat);
  const floor=(u,v,w,d,col,h=.092)=>face([[u-w/2,h,v-d/2],[u-w/2,h,v+d/2],[u+w/2,h,v+d/2],[u+w/2,h,v-d/2]],col);
  const block=(u,v,w,d,h)=>blocks.push({...at(u,v,a),w,d,h});
  const pole=(u,v,r,h)=>solids.push({...at(u,v),r,h});
  const light=(u,y,v)=>{const p=at(u,v);lights.push({x:p.x,y,z:p.z})};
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
  return {at,box,pipe,face,floor,block,pole,light,sign,planter,lamp,bench};
}

function entry(f,site){
  const {fore,w,d,type}=site,[wall,trim,ink]=palettes[type],v=fore,wide=w>50;
  const {box,block,floor,pipe}=f;
  floor(0,(d+fore)/2,w+1.8,d+fore,'#908f88',.084);
  floor(0,v-3.1,w+.3,6,paver,.102);
  for(let u=-w/2+3.8;u<w/2-1;u+=4.4){
    if(Math.abs(u)<6)continue;
    floor(u,3.55,.085,4.8,'#dfdac2',.103);
  }
  const bay=type==='gas'?2:0;
  floor(bay,7.55,3.2,.105,'#e7d9a3',.103);
  for(const u of [-1.6,1.6])floor(bay+u,4.81,.10,5.5,'#e7d9a3',.103);
  // Painted pedestrian crossing between the visitor parking bay and the entrance plaza.
  for(let t=7;t<v-4.4;t+=1.3)floor(0,t,2.05,.40,'#e8dfc5',.103);
  f.lamp(w/2-.65,2.0);f.planter(-w/2+1.05,v-1.81,wide);
  if(w>22)f.bench(w/2-2.53,v-1.35);
  const height={hospital:14.6,police:8.8,grocery:6.8,convenience:4.65,gas:4.8,zoo:5.8,aquarium:13.2,mall:14.5}[type];
  if(type!=='zoo'){box(0,height*.50,v+d/2,w,height,d,wall);block(0,v+d/2,w,d,height);}
  // A glazed recess, mullions, push-bars and exposed entrance apron are visible in both renderers.
  const lobby=wide?7.25:4.10;
  box(0,1.59,v-.10,lobby,3.15,.22,ink);
  for(const side of [-1,1]){
    box(side*lobby*.249,1.56,v-.238,lobby*.46,2.82,.048,glass,2);
    box(side*lobby*.25,1.23,v-.28,lobby*.40,.061,.065,chalk);
    box(side*.18,1.27,v-.31,.045,.31,.053,brass);
  }
  box(0,3.28,v-.29,lobby+.54,.18,.75,trim);
  for(const u of [-lobby/2,lobby/2])box(u,1.59,v-.24,.13,3.15,.17,chalk);
  if(type!=='zoo'){
    const roof=type==='hospital'||type==='mall'||type==='aquarium'?2.7:1;
    box(0,height+.13,v+d/2,w+.42,.28,d+.39,trim);
    box(w*.22,height+.28+roof*.44,v+d*.68,w*.22,roof*.88,d*.19,'#829092');
  }
  return height;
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
  for(const y of [6.7,9.65,12.7])windows(f,0,y,v-.11,w*.89,1.55,wall,Math.round(w/3.6));
  f.box(-w*.37,8.1,v-.17,3.3,13.2,.59,trim);
  f.box(-w*.37,11.6,v-.53,2.34,.69,.10,chalk,4);f.box(-w*.37,11.6,v-.54,.72,2.22,.12,chalk,4);
  canopy(f,1.55,4.24,v-2.11,14.7,4.5,trim);
  f.sign(1.55,4.48,v-4.45,shortNames[site.id],14.7,.95,ink,chalk,true);
  f.sign(w*.34,2.97,v-.20,'EMERGENCY',6.1,.70,'#8c5849',chalk,true);
  // Ambulance standby bay, separate from the player's drive-through lane.
  const u=-w*.32,z=v-7.4;
  f.box(u,1.40,z,2.36,2.09,4.46,'#e1dfcf');f.box(u,1.13,z-2.30,2.18,1.31,1.50,trim);
  f.box(u,1.80,z-2.29,1.91,.82,1.09,'#849da2',2);
  f.box(u,2.06,z-2.87,1.73,.12,.14,glass);f.box(u-.44,2.52,z-1.67,.62,.15,.23,'#b5544c',4);f.box(u+.44,2.52,z-1.67,.62,.15,.23,'#759fb4',4);
  for(const side of [-1,1]){
    f.box(u+side*1.194,1.20,z,.055,.32,4.34,trim);
    for(const t of [-1.82,1.45])f.box(u+side*1.12,.47,z+t,.32,.79,.79,'#383e41');
  }
  f.block(u,z-.34,2.45,5.92,2.54);
}
function precinct(f,site){
  const {w,fore:v}=site,[wall,trim,ink]=palettes.police;
  windows(f,0,6.25,v-.1,w*.76,1.5,wall,8);
  canopy(f,0,4.27,v-1.8,10.8,3.9,trim);
  f.sign(0,4.52,v-3.85,shortNames[site.id],10.9,1.02,ink,chalk,true);
  const u=-w*.38;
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
  f.floor(0,v+20,9.4,40,'#cbbb91',.117);f.floor(0,v+25,w*.83,6.4,'#cbbb91',.119);
  // Two ticket lodges flank the entrance gate; behind them are habitat yards and shade houses.
  // Leave the lobby doorway clear on the plaza side of the gate.
  for(const side of [-1,1]){
    f.box(side*10,2.14,v+3,11.8,4.28,6.4,wall);f.block(side*10,v+3,11.8,6.4,4.4);
    f.box(side*10,4.35,v+2.80,12.7,.30,7.4,ink);windows(f,side*10,2.05,v-.29,6,1.2,trim,3);
    f.sign(side*10,3.39,v-.36,side<0?'TICKETS':'MEMBERS',5.22,.75,trim,chalk);
    f.planter(side*19,v-2.3,true);f.bench(side*14.8,v-3.1);
    for(let i=0;i<5;i++){
      const u=side*(19+7.3*i);
      f.pipe(u,1.13,v+3,.16,.15,2.25,'#78694d',7);f.pole(u,v+3,.16,2.25);
      if(i<4){f.box(u+side*3.65,.96,v+3,7.3,.24,.18,'#9c8a62');f.box(u+side*3.65,1.78,v+3,7.3,.22,.18,'#a3926e');}
    }
    f.block(side*33.60,v+3,30.8,.29,1.86);
    for(let i=0;i<5;i++)f.planter(side*(16+i*5.5),v+17+(i%3)*13,true);
    for(const k of [0,1]){
      const u=side*(23+k*10),t=v+42+k*13;
      f.pipe(u,2.17,t,.23,.19,4.34,'#846b4e',7);f.pipe(u,4.69,t,5.1,.32,1.31,'#a98b55',7);
    }
  }
  f.box(0,3.02,v+1.6,8.25,6.04,2.25,'#866a4e');f.block(0,v+1.6,8.25,2.25,6.04);
  f.sign(0,5.71,v-.28,shortNames[site.id],17.1,1.51,ink,'#ffdf92',true);
  for(const u of [-5.4,5.4]){f.pipe(u,2.89,v-.34,.34,.28,5.78,'#93754b',8);f.pole(u,v-.34,.34,5.78);}
  // Brass silhouette over the entrance: giraffe neck and head set above the long back.
  f.box(1.66,7.02,v-.18,2.26,.87,.42,brass);f.box(.54,8.12,v-.18,.42,2.7,.38,brass);
  f.box(.16,9.4,v-.18,1.11,.42,.42,brass);for(const k of [-.31,.09])f.pipe(k+.56,9.75,v-.18,.06,.064,.37,brass,6);
  for(const u of [.85,2.45])f.box(u,6.44,v-.18,.15,.84,.31,brass);
  for(const side of [-1,1]){f.box(side*(w/2-.25),1.35,v+d/2,.48,2.7,d,'#778568');f.block(side*(w/2-.25),v+d/2,.48,d,2.7);}
  f.box(0,1.45,v+d-.27,w,2.9,.54,trim);f.block(0,v+d-.27,w,.54,2.9);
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
    const u=side*(15+i%3*4),y=6.82+Math.floor(i/3)*2.08+Math.sin(i*.85),z=v-.44;
    f.face([[u-1.08,y,z],[u-.12,y+.40,z],[u+1.0,y,z],[u-.16,y-.30,z]],'#d2e6c8',4);
    f.face([[u+.72,y,z],[u+1.53,y+.35,z],[u+1.50,y-.31,z]],'#c3d8be');
  }
  for(const s of [-1,1]){
    f.floor(s*w*.3,v-5.55,12,3.1,'#6c9996',.125);
    for(let j=0;j<2;j++)f.pipe(s*w*.3+j*4-1.5,1.02,v-5.66,.11,.055,1.9,'#c6dbce',8);
    f.planter(s*11,v-3.9,true);
  }
}
function mall(f,site){
  const {w,fore:v,d}=site,[wall,trim,ink]=palettes.mall;
  for(const side of [-1,1]){
    const u=side*w*.31;
    windows(f,u,3.4,v-.12,w*.31,4.54,wall,8);
    windows(f,u,9.65,v-.12,w*.32,3.06,wall,8);
    f.box(u,6.58,v-.44,w*.36,.48,1.15,trim);
    for(let j=0;j<4;j++)f.box(side*(19+j*6.7),2.93,v-1.12,4.3,.25,2.02,'#637e78');
    f.sign(u,12.47,v-.22,side<0?'FOOD HALL':'DEPARTMENT STORE',16,1.15,ink,chalk,true);
    f.planter(side*w*.22,v-8,true);f.bench(side*w*.16,v-8);
  }
  const half=9.35;
  for(let i=0;i<12;i++){
    const a=tau*.5*i/12,b=tau*.5*(i+1)/12;
    const rim=(ang,z)=>[half*Math.cos(ang),12.1+half*Math.sin(ang)*.70,z];
    f.face([rim(a,v-.35),rim(b,v-.35),rim(b,v+d*.67),rim(a,v+d*.67)],i%2?'#91aaa6':'#66949a',2);
    f.face([[0,12.0,v-.33],rim(b,v-.33),rim(a,v-.33)],'#668e94',2);
    f.box(half*Math.cos(a),12.12+half*Math.sin(a)*.70,v+d*.33,.12,.13,d*.68,wall);
  }
  windows(f,0,7.12,v-.28,18.41,9.7,wall,9);
  for(const s of [-1,1])f.box(s*9.7,7.32,v-.4,.96,14.64,1.05,trim);
  canopy(f,0,4.37,v-3.10,18.9,6.4,ink);
  f.sign(0,10.95,v-.51,shortNames[site.id],21.3,1.90,ink,chalk,true);
  f.sign(0,4.52,v-6.47,'SOUTH ATRIUM',9.35,.89,trim,chalk);
}

// Adjacent parcels surveyed against road shoulders, buildings, trees, water, and relief.
// Offsets use the entrance's curb frame so fast-travel and saved door positions stay stable.
const campusLots={
  sundownzoo:[['aviary',95,45,72,51,17],['range',-9,135,72,53,10]],
  bluecurrent:[['ocean',-75,41,70,52,19],['reef',73,58,63,48,15],['research',-9,101,66,47,12]],
  palmettomall:[['department',-89,69,73,49,21],['cinema',91,65,72,50,24],['garden',-8,122,66,47,8]],
  vicemedical:[['patient',-58,56,66,48,32],['clinic',-4,72,44,41,16]],
  gellhornmedical:[['patient',59,23,68,23,20],['clinic',-9,48,45,16,10]],
  viceprecinct:[['records',33,36,27,46,15]],ambrosiaprecinct:[['records',-54,55,60,48,17]]
};
const campusSigns={ocean:'OPEN OCEAN HALL',reef:'REEF GALLERIES',research:'MARINE RESEARCH',department:'PALMETTO DEPARTMENT STORE',cinema:'BEACON CINEMA',patient:'PATIENT WING',clinic:'OUTPATIENT SERVICES',records:'COUNTY OPERATIONS'};
function campusWing(f,site,lot){
  const {kind,u,v,w,d,h}=lot,[wall,trim,ink]=palettes[site.type],front=v-d*.40,bw=w*.86,bd=d*.80;
  f.floor(u,v,w,d,'#b5b098',.084);
  f.box(u,h*.50,v,bw,h,bd,wall);f.block(u,v,bw,bd,h);
  f.box(u,h+.13,v,bw+.48,.26,bd+.36,trim);
  const floors=Math.max(2,Math.floor(h/3.8));
  for(let i=1;i<=floors;i++){
    const y=(i-.48)*h/floors;
    windows(f,u,y,front-.12,bw*.89,Math.min(1.9,h/floors*.55),wall,Math.max(4,Math.round(bw/5.6)));
    for(const side of [-1,1]){
      f.box(u+side*(bw/2+.07),y,v,.13,1.63,bd*.79,glass,2);
      for(let j=0;j<4;j++)f.box(u+side*(bw/2+.16),y,v+(j-1.5)*bd*.17,.13,1.76,.21,wall);
    }
  }
  f.sign(u,h-1.03,front-.31,campusSigns[kind],Math.min(bw*.82,31),1.77,ink,chalk,true);
  if(site.type==='hospital'){
    const x=u-bw*.31;f.box(x,h*.64,front-.34,3.67,h*.73,.71,trim);
    f.box(x,h*.82,front-.78,2.85,.77,.13,chalk,4);f.box(x,h*.82,front-.79,.83,2.66,.13,chalk,4);
    f.box(u,h+.9,v+bd*.16,bw*.45,1.60,bd*.31,'#8a9c95');
  }else if(site.type==='police'){
    f.pipe(u-bw*.27,h+3.3,v,.13,.09,6.64,ink,8);
    for(let j=0;j<3;j++)f.box(u-bw*.27,h+4.6+j*.55,v,2.9-j*.5,.10,.10,brass);
  }else{
    const roof=kind==='cinema'?3.8:2.8;
    for(let j=0;j<3;j++){
      const x=u+(j-1)*bw*.24,sw=bw*.19,z0=v-bd*.31,z1=v+bd*.36;
      f.face([[x-sw/2,h+.15,z0],[x,h+roof,z0],[x,h+roof,z1],[x-sw/2,h+.15,z1]],glass,2);
      f.face([[x,h+roof,z0],[x+sw/2,h+.15,z0],[x+sw/2,h+.15,z1],[x,h+roof,z1]],'#8eaba8',2);
      f.face([[x-sw/2,h+.13,z0],[x+sw/2,h+.13,z0],[x,h+roof,z0]],trim);
    }
  }
}
function parkLot(f,site,lot){
  const {kind,u,v,w,d,h}=lot,isGarden=kind==='garden';
  f.floor(u,v,w,d,isGarden?'#aab297':'#8a9d67',.087);
  f.floor(u,v,w*.93,3.45,'#d4c5a5',.108);
  for(const side of [-1,1])for(let j=0;j<3;j++)f.planter(u+(j-1)*w*.29,v+side*d*.35,true);
  if(isGarden){
    f.floor(u,v,4.3,d,'#c3baa4',.11);
    for(const side of [-1,1]){
      f.pipe(u+side*w*.25,.32,v,4.25,4.27,.61,'#bcbaaa',16);f.pipe(u+side*w*.25,.64,v,3.88,3.88,.07,'#6ea2a3',16);f.pole(u+side*w*.25,v,4.27,.69);
      f.bench(u+side*w*.28,v-6.1);f.lamp(u+side*w*.36,v+6.2);
    }
    return;
  }
  const front=v-d*.36,back=v+d*.36,bw=w*.85,bd=back-front;
  for(const side of [-1,1]){
    f.box(u+side*bw/2,.68,v,.26,1.36,bd,'#8c8668');f.block(u+side*bw/2,v,.26,bd,1.36);
    f.box(u,.68,v+side*bd/2,bw,1.36,.26,'#8f8768');f.block(u,v+side*bd/2,bw,.26,1.36);
  }
  if(kind==='aviary'){
    const slices=8,arch=(t,z)=>[u+Math.cos(t)*bw*.5,1.35+Math.sin(t)*h,z];
    for(let j=0;j<5;j++){
      const z=front+bd*j/4;
      for(let i=0;i<slices;i++){
        const a=i*Math.PI/slices,b=(i+1)*Math.PI/slices;
        f.face([arch(a,z),arch(b,z),arch(b,z+.41),arch(a,z+.41)],'#596d61');
        if(j===0)f.box(arch(a,z)[0],arch(a,z)[1],v,.21,.21,bd,'#66796a');
      }
    }
    for(let j=0;j<6;j++){
      const x=u+(j-2.5)*bw*.105,y=6.7+Math.sin(j)*1.8,z=v+j*.6;
      f.face([[x-.95,y+.40,z],[x,y,z+.12],[x+.14,y-.14,z]],'#eee1c4');
      f.face([[x,y,z+.12],[x+1.02,y+.26,z-.22],[x+.14,y-.14,z]],'#cbbfa8');
    }
    f.sign(u,3.7,front-.18,'COASTAL AVIARY',16,1.45,'#45644d',chalk);
  }else{
    for(const side of [-1,1]){
      const x=u+side*w*.21,z=v+side*5;f.pipe(x,2.26,z,.24,.20,4.52,'#836b4e',7);f.pipe(x,5,z,6.0,1.2,1.60,'#ae965e',9);f.pole(x,z,.27,4.6);
    }
    f.floor(u-8,v+2,13.6,5.4,'#79a4a0',.115);
  }
}

const builders={hospital:emergency,police:precinct,grocery:market,convenience:market,gas:fuel,zoo,aquarium,mall};

export function buildVenueSites(g,blocks,solids){
  const lights=[],venues=[],frames=[];
  for(const [id,type,name,area,x,z,a,half,w,d,fore,grid] of parcels){
    const c=Math.cos(a),s=Math.sin(a);
    const campus=(campusLots[id]||[]).map(([kind,u,v,w,d,h])=>({kind,u,v,w,d,h}));
    const site={id,type,name,area,x,z,a,half,w,d,fore,grid,pumps:[],campus};
    const f=localFrame(g,site,blocks,solids,lights);
    site.road={x,z,a:a+Math.PI/2};
    site.parking=f.at(type==='gas'?2:0,type==='gas'?5.2:4.1,a+Math.PI);
    site.door=f.at(0,fore-.62);
    site.reserved=(px,pz,r=0)=>{
      const dx=px-x,dz=pz-z;
      if(Math.abs(dx)>220+r||Math.abs(dz)>220+r)return false;
      const u=dx*c+dz*s,v=-dx*s+dz*c-half;
      if(Math.abs(u)<w/2+1.2+r&&v>=-.35-r&&v<fore+d+1.2+r)return true;
      return campus.some(q=>Math.abs(u-q.u)<q.w/2+1+r&&Math.abs(v-q.v)<q.d/2+1+r);
    };
    entry(f,site);builders[type](f,site);
    for(const lot of campus){if(['aviary','range','garden'].includes(lot.kind))parkLot(f,site,lot);else campusWing(f,site,lot);}
    venues.push(site);frames.push(f);
  }
  function peopleAt(time,player){
    if(!player)return [];
    const result=[];
    for(let i=0;i<venues.length;i++){
      const site=venues[i],f=frames[i];
      if(Math.hypot(player.x-site.door.x,player.z-site.door.z)>125)continue;
      const busy=site.w>50,uniform=palettes[site.type][2],count=busy?7:3;
      for(let j=0;j<count;j++){
        const visitor=!!j,span=site.w*(busy?.22:.21),period=26+(i*3+j*7)%17,phase=((time+j*7.31+i)%period)/period;
        const moving=visitor&&phase<.80,reverse=phase>.40;
        const t=phase<.40?phase/.40:phase<.8?(phase-.4)/.4:0;
        const u=visitor?(phase>=.8?-span:span*(reverse?1-2*t:2*t-1)):3.5;
        const walkway=site.type==='zoo'||site.type==='aquarium'?6.5:site.type==='hospital'?5.65:3.4;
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
