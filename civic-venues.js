import {venueFittings,lit,wood,white} from './venue-fittings.js';
import {buildMall} from './mall-interior.js';

function hospital(k,name){
  const {g,solid,sign,seat,desk,node,actor}=k,{box,tube,plant}=g;
  const bounds=k.enclosure(34,26,4.25,['#d3d6c8','#e6e5d8','#f2e9d7','#739a98']);
  for(const x of [-11,0,11])for(const z of [-8,0,8])k.ceilingStrip(x,z,2.8,.7,4.25);
  k.stripes(-5.1,.8,.11,21,'#619c99');k.stripes(5.1,.8,.11,21,'#cc9972');
  desk(0,-3,5.5,'#719994');actor(-.55,-3.95,'#5b8f93','talk',Math.PI);
  sign(0,3.07,-12.81,7.4,1.55,name,'PATIENT SERVICES','#426c73');
  tube(-2.1,1.11,-3.03,.13,.055,'#c1a15f');box(-1.68,1.17,-3.0,.34,.11,.13,white);
  // Lit triage marker and folded privacy curtains flank the open bays.
  sign(-9.3,2.78,-4.73,4.55,.8,'Emergency','TRIAGE 01–02','#a26660');
  box(-9.3,3.28,-4.79,4.8,.13,.24,'#9caaa0');
  for(const x of [-11,-7.6])box(x,3.74,-4.79,.045,.88,.05,'#838f85');
  for(let i=0;i<7;i++)box(-15.5+i*.16,1.76,-5.53,.17,1.86,.12+(i%2)*.10,i%2?'#95b8ad':'#acc7ba');
  box(-13.4,2.83,-5.6,5.1,.06,.06,'#849c96');
  box(-2.02,1.29,-2.82,.79,.48,.07,'#6f8c88');
  sign(-2.02,1.29,-2.769,.70,.38,'Check-in','','#476c6b');
  sign(9.52,2.68,-5.37,4.1,.70,'Pharmacy','','#57837b');
  for(const x of [7.99,10.98])box(x,3.67,-5.44,.04,1.95,.05,'#96a59b');
  node(0,-1.85,'Check in for treatment','The nurse checks your chart.','treatment','Patient services');
  for(const x of [-6.6,6.6])solid(x,-8.4,.18,8.8,3.25,'#b2c5bf');
  for(const x of [-14,-10.8]){
    solid(x,-8.9,1.23,2.6,.55,'#889b9a');box(x,.66,-8.9,1.14,.19,2.48,'#e3dfce');
    box(x,.82,-9.73,.88,.13,.52,'#f4ebd6');box(x,.788,-8.55,1.13,.055,1.55,'#94b3a8');
    box(x-1.03,1.28,-9.3,.08,2.24,.08,'#9fa7a2');box(x-1.03,2.17,-9.3,.34,.065,.09,'#9fa7a2');
    box(x-.94,1.90,-9.3,.12,.31,.08,'#c5d4c6');
    box(x,1.77,-12.76,2.4,.56,.2,'#c0c9bd');box(x,1.77,-12.64,1.8,.08,.045,'#6c9b91');
  }
  sign(-11.5,2.95,-12.75,5.4,1.25,'Triage','BAYS 01–02','#85716e');
  actor(-8.2,-8.35,'#5b8589','watch',.9);node(-8.65,-6.65,'Speak to the triage nurse','Nurse Vega: The bays are set for the next handover. The front desk can check you in.',null,'Triage bays',{x:-8.2,z:-8.35,y:1.55});
  desk(11.2,-7.7,4.5,'#b39c7a');actor(11.5,-8.7,'#d8d9c4','watch',Math.PI);
  for(const x of [9.5,12.8])k.shelf(x,-11.85,2.6,1.55,'market');
  sign(11,2.92,-12.76,5.4,1.17,'Dispensary','PRESCRIPTION WINDOW','#486969');
  node(11.2,-6.42,'Speak at the dispensary','Pharmacist Hale: The clinic sends us its prescriptions after the visit. Reception is across the hall.',null,'Dispensary');
  for(const z of [2.2,5.6])seat(-10.8,z,5,'#779697');
  for(const z of [3.6,7.3])seat(10.1,z,4,'#b39a79');
  actor(-11.63,2.24,'#c68269','sit',Math.PI);actor(10.13,7.32,'#8597ac','sit',Math.PI);
  plant(-14.8,8.5,2.45);plant(14,1.4,1.9);k.glazing(-16.84,2.1,12,2.25,'left');
  box(-10.70,1.10,3.08,.095,1.95,.12,'#87988c');box(-10.70,1.74,3.08,2.16,1.02,.14,'#677e78');
  sign(-10.70,1.74,3.168,2.01,.89,'Visiting hours','RECEPTION    •    DISPENSARY','#456a66');
  g.block(-10.70,3.08,.23,.29);
  node(-10.65,6.85,'Read the waiting-room board','The board lists triage, patient services and the dispensary. Visiting hours run through the evening.',null,'Waiting room',{x:-10.7,z:3.1,y:1.6});
  box(-3.98,2.18,-12.72,.36,1.24,.09,'#b76455');box(-3.98,2.18,-12.71,1.27,.36,.09,'#b76455');
  return k.finish(bounds,{x:0,z:4.85,a:0});
}

function police(k,name){
  const {g,solid,sign,seat,desk,node,actor}=k,{box,plant}=g;
  const bounds=k.enclosure(31,24,4.1,['#bdbdaf','#d8d3be','#e6e2d1','#5e7580']);
  for(const x of [-9,0,9])for(const z of [-7,2,8])k.ceilingStrip(x,z,2.8,.53,4.1);
  desk(0,-3.2,6.2,'#506574');actor(-.4,-4.2,'#34485a','talk',Math.PI,null,'officer');
  sign(0,2.95,-11.82,7.45,1.48,name,'PUBLIC COUNTER','#294c61','#ecce8a');
  // The brass civic shield is a recessed casting, with its coast-and-sun device.
  const crestX=-2.28,crestZ=-2.69;
  g.face([[crestX-.30,.84,crestZ],[crestX+.30,.84,crestZ],[crestX+.26,.48,crestZ],[crestX,.32,crestZ],[crestX-.26,.48,crestZ]],'#dec189',{emit:true});
  g.face([[crestX-.22,.77,crestZ+.008],[crestX+.22,.77,crestZ+.008],[crestX+.17,.52,crestZ+.008],[crestX,.40,crestZ+.008],[crestX-.17,.52,crestZ+.008]],'#6c7e83');
  box(crestX,.66,crestZ+.024,.24,.067,.02,'#e2c28d',lit);
  for(const x of [-8.3,8.3]){box(x,2.85,-3.46,3.45,.61,.16,'#5c7079');sign(x,2.86,-3.362,3.28,.53,x<0?'Records':'Liaison','','#435c65','#f2dcaf');for(const side of [-1,1])box(x+side*1.14,3.61,-3.47,.04,.91,.05,'#87877d');}
  node(0,-1.95,'File an incident report','The desk officer opens an incident record.','report','Public counter');
  // Glazed public-side dividers leave walk-through openings at the front of each office.
  for(const x of [-6.65,6.65]){
    solid(x,-7.9,.18,7.45,1.12,'#8a958d');
    box(x,1.95,-8.0,.12,1.55,7.25,'#849f9f');box(x,2.76,-8,.18,.09,7.3,'#676e69');
    for(const z of [-11.48,-9.1,-6.9,-4.5])box(x,1.97,z,.17,1.64,.085,'#6c726a');
  }
  desk(-11,-6.6,4.0,wood);actor(-11,-7.6,'#77939a','watch',Math.PI);
  for(let i=0;i<5;i++){const x=-13.9+i*1.18;solid(x,-10.9,1.1,.82,2.08,'#848c85');for(const y of [.42,.89,1.36,1.82]){box(x,y,-10.47,1.04,.38,.06,'#8a948a');box(x,y,-10.421,.30,.068,.028,'#d5ccb3');}}
  sign(-11.2,2.95,-11.82,5.3,1.1,'Records','PUBLIC REQUESTS','#53675d');node(-11,-5.4,'Ask the records clerk','Clerk Ortiz: If you need a record number, the desk officer can file your report. This window handles copies.',null,'Records window');
  sign(11,2.87,-11.8,5.3,1.1,'Community office','NEIGHBORHOOD LIAISON','#717c73');
  solid(10.8,-7.0,2.8,1.15,.77,wood);box(10.82,.82,-7.03,.47,.04,.33,'#e5d3ad');seat(11,-8.2,2,'#747e7d');
  actor(10.6,-8.12,'#405a69','sit',Math.PI,null,'officer');node(10.75,-5.8,'Talk to the community officer','Officer Bell: The front lobby stays open. The bulletin board has this week’s neighborhood notices.',null,'Liaison office',{x:10.6,z:-8.12,y:1.32});
  box(-10.75,1.8,-.55,5.2,1.95,.18,'#766b51');
  for(let i=0;i<9;i++){
    const x=-12.95+i%5*.97,y=1.45+Math.floor(i/5)*.61;
    box(x,y,-.44,.61,.53,.025,['#e9d8aa','#c7d2c0','#d1ab92'][i%3]);
    box(x,y+.07,-.423,.45,.035,.012,'#7d7971');box(x,y-.02,-.423,.33,.021,.012,'#88887b');
  }
  g.block(-10.75,-.55,5.3,.25);node(-10.8,.6,'Check the bulletin board','Saturday bicycle registration has moved to the west entrance. The lost-and-found window closes at six.',null,'Community notices',{x:-10.8,z:-.50,y:1.7});
  for(const z of [2.6,5.9])seat(8.8,z,4,'#676e70');
  actor(8.3,6,'#a3876c','sit',Math.PI);plant(-12.6,8.7,1.9);
  k.glazing(-15.33,4.9,8.2,2.1,'left');return k.finish(bounds,{x:0,z:4.7,a:0});
}

function produceBin(k,x,z,colors){
  k.solid(x,z,3.24,1.35,.65,'#9b7752');
  for(let row=0;row<3;row++)for(let i=0;i<7;i++){
    const xx=x+(i-3)*.415+(row%2?.10:0),zz=z+(row-1)*.37;
    k.g.tube(xx,.68,zz,.20,.25+(i*7%3)*.045,colors[(i+row)%colors.length],5);
  }
  for(const end of [-1,1])k.g.box(x,.75,z+end*.66,3.28,.18,.074,'#aa8459');
}
function coolers(k,x,z,units){
  for(let i=0;i<units;i++){
    const px=x+i*1.34;k.shelf(px,z,1.24,2.10,'drinks');
    k.g.box(px+.48,1.08,z+.52,.038,.58,.055,'#d1d3c1');k.g.box(px,2.01,z+.513,1.13,.035,.035,'#f3e5b9',lit);
  }
}
function coffeeMachine(k,x,z){
  const {box,tube}=k.g;box(x,1.35,z,.52,.71,.47,'#4a504d');box(x,1.58,z+.245,.37,.13,.02,'#96c8bd',lit);
  box(x,1.31,z+.25,.25,.19,.018,'#333b39');tube(x,1.04,z+.22,.078,.128,'#e3d7ba',8);
}
function grocery(k,name){
  const {g,sign,seat,desk,node,actor}=k,{box}=g;
  const bounds=k.enclosure(34,29,4.6,['#cfc9b3','#e8dfc5','#d7d5c2','#6c8a6c']);
  for(const x of [-11,-3,5,12])for(const z of [-8,1,9])k.ceilingStrip(x,z,3.7,.25,4.6);
  sign(0,3.44,-14.32,8.4,1.50,name,'FRUIT • BAKERY • PANTRY','#55775f');
  k.stripes(0,5.3,31,.18,'#7e9a75');
  // A hanging lane lantern and conveyor belt identify the working checkout.
  box(2.53,2.16,5.62,.065,2.55,.065,'#838b70');box(2.53,3.19,5.62,.66,.58,.51,'#457455');
  sign(2.53,3.18,5.897,.61,.51,'01','','#457455');
  desk(4.3,5.8,4.3,'#698764');box(3.03,1.101,5.79,1.2,.036,.74,'#535f59');actor(4.18,4.92,'#648674','talk',Math.PI);node(4.3,7.05,'Buy groceries','The cashier sets your groceries in a paper bag.','groceries','Checkout 01');
  for(const x of [-1.5,4.85,10.7])for(const z of [-6.9,.10])k.shelf(x,z,4.35,1.66,'market');
  for(const [i,z] of [-8.9,-3.8,1.3].entries())produceBin(k,-10.7,z,[['#a6b069','#778e5c'],['#ca8d4e','#d59b51'],['#b15d4c','#cd7259']][i]);
  sign(-10.7,2.65,-13.95,5.45,1,'Fruit stand','LEONIDA GROWN','#587052');
  node(-10.6,3.02,'Check the fruit stand','The produce card lists Ambrosia citrus, Homestead avocados and early-season tomatoes.',null,'Fruit stand',{x:-10.65,z:1.30,y:.94});
  coolers(k,5.7,-13.64,7);k.shelf(-3.7,-13.36,4.9,1.56,'bakery');
  sign(-4.0,2.64,-13.67,3.9,.8,'Bakehouse','BAKED DAILY','#987655');node(-3.6,-11.65,'Pick up a bakery snack','The baker wraps a warm roll.','snack','Bakehouse',{x:-3.6,z:-13.2,y:1.2});
  actor(-6.9,-4.5,'#c98d6e','idle',0,{dx:0,dz:3,rate:.31,phase:1.1});
  actor(13,3.5,'#869ba1','idle',0,{dx:0,dz:4,rate:.24,phase:3.2});
  k.glazing(-16.82,6.1,9.1,2.3,'left');seat(-12,9.5,2,'#8f946e');
  return k.finish(bounds,{x:4.3,z:11.0,a:0});
}
function roadsideShop(k,name,isGas){
  const {g,desk,sign,actor,node}=k,{box,tube}=g;
  const w=isGas?19:17,d=isGas?17:15,z=-d/2,h=3.65;
  const bounds=k.enclosure(w,d,h,['#c5bba5','#e2d6b9','#e8ddc6',isGas?'#567e71':'#9d755f']);
  for(const x of [-5.4,0,5.4])for(const zz of [-4,2.9])k.ceilingStrip(x,zz,2.5,.32,h);
  desk(isGas?-4.6:-3.85,-1.65,3.45,isGas?'#55766b':'#9a7059');
  actor(isGas?-4.73:-3.82,-2.65,isGas?'#64857b':'#ad765d','talk',Math.PI);
  sign(-3.4,2.67,z+.21,5.5,1.04,name,isGas?'FUEL • SERVICE DESK':'OPEN LATE','#4c655f');
  if(isGas){
    // Looking through the cashier's forecourt window reveals the pump canopy outside.
    k.glazing(-5.22,z+.17,7.44,2.08);
    box(-5.22,1.57,z+.26,7.47,.052,.075,'#a6a995');
    box(-6.32,1.42,-1.67,.75,.61,.17,'#687466');sign(-6.32,1.44,-1.564,.71,.57,'01  02','PUMPS','#405b53','#f0d59f');
    for(let i=0;i<3;i++){const x=-4.2+i*.37;box(x,1.19,-1.33,.28,.16,.19,'#d2bb76');box(x,1.20,-1.218,.18,.037,.016,'#6f8468');}
    node(-4.6,-.4,'Pay for fuel','The attendant checks your parked vehicle.','fuel','Fuel counter');
    node(-6.9,-1.1,'Rob the till','', 'till','Register end');
    sign(-6.4,1.62,z+.22,2.53,1.05,'Pump tickets','01  •  02  •  03','#435853','#f1cc7a');
  }else{
    // Countertop warmer, rolling franks and a glowing late-night window sign.
    box(-5.10,1.34,-1.66,.85,.50,.41,'#897868');box(-5.10,1.38,-1.435,.77,.33,.028,'#ad977c');
    for(let i=0;i<4;i++)box(-5.35+i*.16,1.31,-1.405,.078,.086,.022,'#b27450');
    box(-5.10,1.60,-1.66,.86,.09,.44,'#c89663');
    sign(2.85,2.82,z+.83,2.35,.67,'Open late','','#624950','#f5c586');
    for(let i=0;i<4;i++)box(-8.15+i*.72,1.92,z+.19,.51,.76,.033,['#b67861','#778579','#ccb27c','#a4838e'][i]);
    node(-3.85,-.4,'Buy a snack','The clerk rings up a snack.','snack','Checkout');
  }
  coolers(k,-.05,z+.77,5);
  for(const x of [1.05,5.18])k.shelf(x,.55,2.75,1.31,'market');
  k.solid(-4.7,4.72,4.3,.8,.98,'#967957');box(-4.7,1.02,4.72,4.4,.09,.92,'#cbbb98');
  coffeeMachine(k,-4.85,4.62);tube(-5.47,1.07,4.61,.11,.24,'#dfd1ad',8);
  sign(-4.7,1.8,4.44,1.7,.42,'Hot coffee','','#66544b');
  node(-4.65,3.47,'Pour a coffee','The coffee dispenser fills the paper cup.','coffee','Coffee bar',{x:-4.85,z:4.62,y:1.50});
  node(3.14,z+2.14,'Choose a cold drink','Cold bottles line the humming coolers. The clerk hands you a chilled bottle.','drink','Cold drinks');
  actor(6.74,-3.0,'#bd9a76','watch',.75);
  k.glazing(-w*.5+.17,1.15,4.9,1.75,'left');
  return k.finish(bounds,{x:isGas?-4.6:-3.85,z:1.20,a:0});
}
export function buildCivicVenue(type,g,atlas,venue){
  const k=venueFittings(g,atlas,type),name=venue?.name||'Leonida';
  switch(type){
    case 'hospital':return hospital(k,name);
    case 'police':return police(k,name);
    case 'grocery':return grocery(k,name);
    case 'convenience':return roadsideShop(k,name,false);
    case 'gas':return roadsideShop(k,name,true);
    case 'mall':return buildMall(k,name);
    default:throw new Error('Unknown civic venue '+type);
  }
}
