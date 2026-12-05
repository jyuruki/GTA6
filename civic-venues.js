import {venueFittings,lit,wood} from './venue-fittings.js';
import {buildMall} from './mall-interior.js';

function hospital(k,name){
  const {g,sign,desk,node,actor}=k,{box}=g;
  const bounds=k.enclosure(23,16,3.9,['#d3d6c8','#e6e5d8','#f2e9d7','#739a98'],{south:{x:4.8},north:{x:0}});
  for(const x of [-7,0,7])for(const z of [-4,3.6])k.ceilingStrip(x,z,3,.38,3.9);
  k.stripes(0,0,.16,15.7,'#719e96');k.stripes(-3.4,-.6,6.8,.14,'#719e96');
  sign(-5.8,2.96,-7.87,6.3,1,name,'PATIENT SERVICES','#426c73');
  desk(-5.9,-1.3,4,'#719994');actor(-5.65,-2.3,'#5b8f93','talk');
  node(-5.9,-.05,'Check in for treatment','The nurse checks your chart.','treatment','Patient services');
  // A bed, privacy curtain and IV pole form a triage bay behind the staffed desk.
  k.solid(-8.4,-5.45,1.1,2.5,.54,'#889b9a');box(-8.4,.65,-5.45,1.16,.17,2.5,'#e3dfce');
  box(-8.4,.78,-6.24,.91,.13,.52,'#f3ead5');box(-8.4,.77,-5.14,1.13,.07,1.46,'#94b3a8');
  box(-9.55,1.18,-5.7,.07,2.32,.07,'#92a49d');box(-9.42,2.34,-5.7,.35,.07,.07,'#92a49d');
  box(-9.35,2.07,-5.7,.14,.40,.09,'#bdd2c9');
  for(let i=0;i<6;i++)box(-10.43+i*.15,1.79,-3.7,.17,1.93,.1+(i%2)*.09,'#a3c2b4');
  box(-9.16,2.79,-3.7,2.95,.06,.07,'#81978c');sign(-3.6,2.4,-7.86,2.8,.69,'Triage','BAY 01','#966b62');
  actor(-4.1,-5.84,'#65888e','watch',-.42);
  node(-4.45,-4.62,'Speak to the triage nurse','Nurse Vega straightens the curtain and checks the next handover time.',null,'Triage bays',{x:-4.1,z:-5.84,y:1.56});
  desk(6.65,-4.65,4.15,'#aa9878');k.shelf(7.1,-7.15,5,1.6,'market');actor(6.75,-5.63,'#d7d5bc');
  sign(7.1,2.73,-7.85,4.35,.8,'Dispensary','PRESCRIPTION WINDOW','#557d70');
  node(6.65,-3.32,'Speak at the dispensary','Pharmacist Hale is sorting the afternoon prescriptions. You can check in at the reception counter.',null,'Dispensary');
  sign(0,3.22,-7.84,3.7,.50,'Imaging Court','','#557d78');
  k.seat(-6.9,4.9,4,'#789799');actor(-7.3,4.92,'#c68269','sit');k.seat(8.36,3.68,3,'#b59b76');
  actor(2.13,1.0,'#7d97a4','idle',0,{dx:0,dz:2.25,rate:.39,phase:2});
  k.glazing(-11.32,3,5.4,1.85,'left');
  sign(-6.66,1.75,7.81,3.8,1.10,'Visiting hours','RECEPTION    •    DISPENSARY','#456a66','#f5e7c9','back');
  node(-5.0,6.15,'Read the waiting-room board','The duty roster lists patient services, the pharmacy and the imaging team.',null,'Waiting room',{x:-6.66,z:7.8,y:1.75});
  g.plant(9.8,.1,1.55);
  return k.finish(bounds,{x:4.8,z:6.3,a:0},['Waiting room','Patient services','Triage bays','Dispensary']);
}

function police(k,name){
  const {g,sign,desk,node,actor}=k,{box}=g;
  const bounds=k.enclosure(22,15,3.9,['#bdbdaf','#d8d3be','#e6e2d1','#5e7580'],{south:{x:4.6},north:{x:0}});
  for(const x of [-6.9,1,7])for(const z of [-4.1,3])k.ceilingStrip(x,z,2.6,.36,3.9);
  desk(-3.9,-1.2,4.5,'#536a78');actor(-4,-2.24,'#34485a','talk',Math.PI,null,'officer');
  box(-5.25,.67,-.70,.40,.48,.06,'#c4a56c');sign(-5.25,.68,-.659,.36,.39,'VC','','#59757c','#efd9a4');
  node(-3.9,.1,'File an incident report','The desk officer opens an incident record.','report','Public counter');
  sign(-6.25,3.02,-7.32,6.1,1.06,name,'PUBLIC COUNTER','#294c61','#ecce8a');
  for(let i=0;i<4;i++){
    const x=-9.35+i*1.1;k.solid(x,-6.75,1.02,.77,1.74,'#7a8984');
    for(const y of [.36,.82,1.3]){box(x,y,-6.34,.94,.37,.035,'#929d91');box(x,y+.05,-6.305,.33,.058,.028,'#d4c7ac');}
  }
  desk(-7.7,-4.25,3.3,wood);actor(-7.55,-5.25,'#74939a','watch',Math.PI);
  node(-7.75,-3.0,'Ask the records clerk','Clerk Ortiz checks the request book. Maps, document copies and found property are just through the rear doorway.',null,'Records window');
  sign(6.7,2.78,-7.31,4.85,1,'Community office','NEIGHBORHOOD LIAISON','#647b71');
  desk(6.7,-4.04,3.8,'#9d8567');k.seat(6.76,-5.18,2,'#747e7d');
  actor(6.35,-5.16,'#405a69','sit',Math.PI,null,'officer');
  node(6.75,-2.8,'Talk to the community officer','Officer Bell puts down the phone. Bicycle registration and this week’s neighborhood notices are posted by the waiting bench.',null,'Liaison office',{x:6.35,z:-5.16,y:1.32});
  sign(0,3.23,-7.33,4,.53,'Records Exchange','','#536b68');
  box(-7.83,1.67,2.34,3.87,1.36,.14,'#796a54');g.block(-7.83,2.34,3.87,.16);
  for(let i=0;i<7;i++){
    const x=-9.18+(i%4)*.86,y=1.41+Math.floor(i/4)*.54;
    box(x,y,2.42,.57,.44,.025,['#e6d9b1','#c5d2bf','#d5ae96'][i%3]);box(x,y+.068,2.443,.37,.035,.011,'#858477');
  }
  node(-7.77,3.58,'Check the bulletin board','Bicycle registration runs on Saturday. The lost-and-found desk closes at six.',null,'Community notices',{x:-7.83,z:2.42,y:1.67});
  k.seat(-4.0,5.35,3,'#728084');actor(-4,5.35,'#a3876c','sit');
  k.seat(8.46,4.95,3,'#728084');g.plant(9.25,.83,1.57);k.glazing(-10.83,3.6,4.2,1.9,'left');
  actor(2.37,1.21,'#536c7b','idle',0,{dx:0,dz:2.81,rate:.28,phase:1.15},'officer');
  return k.finish(bounds,{x:4.6,z:5.82,a:0},['Liaison office','Public counter','Community notices','Records window']);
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
function grocery(k,name,harbor){
  const {g,sign,node,actor}=k;
  const bounds=k.enclosure(22,16,3.9,['#cfc9b3','#e8dfc5','#d7d5c2','#6c8a6c'],{south:{x:0}});
  for(const x of [-7,0,7])for(const z of [-4,3.7])k.ceilingStrip(x,z,3.5,.28,3.9);
  sign(0,3.13,-7.83,7.3,1.15,name,'FRUIT • BAKERY • PANTRY','#55775f');
  k.stripes(0,3.14,21.4,.14,'#7e9a75');
  k.desk(5.5,3.7,3.8,'#698764');actor(5.55,2.7,'#648674');g.box(4.55,1.103,3.7,1.45,.04,.78,'#59605a');
  sign(5.5,2.62,3.45,1.28,.59,'01','CHECKOUT','#457455');
  node(5.51,5.03,'Buy groceries','The cashier sets your groceries in a paper bag.','groceries','Checkout 01');
  for(const x of [-1.95,2.25])k.shelf(x,-.3,4.75,1.55,'market',true,true);
  for(const [i,z] of [-4.9,-1.45,1.85].entries())produceBin(k,-7.64,z,[['#9cac69','#788e57'],['#ca8d4e','#dfa652'],['#b15d4c','#cd7259']][i]);
  sign(-7.6,2.71,-7.81,4,.81,'Fruit stand','LEONIDA GROWN','#587052');
  node(-7.62,3.38,'Check the fruit stand','The handwritten produce card lists Ambrosia citrus, Homestead avocados and early tomatoes.',null,'Fruit stand',{x:-7.64,z:1.85,y:.9});
  k.shelf(-2.76,-7.15,4.3,1.58,'bakery');sign(-3.02,2.46,-7.80,3.75,.75,'Bakehouse','BAKED DAILY','#987655');
  node(-2.78,-5.70,'Pick up a bakery snack','The baker wraps a warm roll.','snack','Bakehouse');
  coolers(k,3.52,-7.1,5);
  node(5.33,-5.67,'Choose a chilled drink','The refrigerator door mists over as you reach for a bottle.','drink','Chiller case');
  k.desk(8.33,-1.68,3.1,'#ac7d59');actor(8.23,-2.72,'#cd9874');
  sign(8.33,2.45,-1.94,3.15,.68,harbor?'Harbor deli':'Grove kitchen',harbor?'CATCH OF THE DAY':'LUNCH SPECIAL',harbor?'#50777a':'#987655');
  node(8.33,-.35,'Order lunch',harbor?'The cook wraps a hot fish sandwich from the harbor delivery.':'The deli cook packs a citrus chicken lunch.','meal','Deli counter');
  actor(-4.88,-.35,'#c98d6e','idle',0,{dx:0,dz:2.65,rate:.31,phase:1.1});
  actor(.06,-.32,'#869ba1','idle',0,{dx:0,dz:2.05,rate:.34,phase:3.2});
  k.glazing(-10.83,4.42,5.21,1.85,'left');k.seat(-7.13,6.33,2,'#8d946d');
  return k.finish(bounds,{x:0,z:6.54,a:0},['Checkout 01','Deli counter','Chiller case','Bakehouse','Fruit stand']);
}
function roadsideShop(k,name,isGas){
  const {g,sign,node,actor}=k,{box,tube}=g,w=isGas?14:13,d=isGas?11:10,north=-d/2;
  const bounds=k.enclosure(w,d,3.45,['#c5bba5','#e2d6b9','#e8ddc6',isGas?'#567e71':'#9d755f'],{south:{x:0,width:2.6}});
  for(const x of [-3.77,2.82])k.ceilingStrip(x,0,.34,d-1.5,3.45);
  const counterX=-3.72,cz=-1.17;
  k.desk(counterX,cz,3.26,isGas?'#55766b':'#9a7059');actor(counterX-.1,cz-1.0,isGas?'#64857b':'#ad765d');
  sign(counterX,2.62,north+.16,4.65,.9,name,isGas?'FUEL • SERVICE DESK':'OPEN LATE','#4c655f');
  if(isGas){
    k.glazing(counterX,north+.15,4.58,1.64);
    sign(-4.77,1.47,cz-.05,.82,.58,'01  02','PUMPS','#405b53','#f0d59f');
    node(-3.54,.10,'Pay for fuel','The attendant checks your parked vehicle.','fuel','Fuel counter');
    node(-5.62,-.26,'Rob the till','','till','Register end');
  }else{
    box(-4.49,1.37,cz,.79,.51,.45,'#897868');box(-4.49,1.38,cz+.24,.69,.32,.025,'#ad977c');
    for(let i=0;i<4;i++)box(-4.70+i*.15,1.32,cz+.26,.087,.09,.022,'#ae714b');
    box(-4.49,1.64,cz,.82,.08,.46,'#c89663');
    node(-3.61,.15,'Buy a snack','The clerk rings up a snack.','snack','Checkout');
    node(-5.43,-2.65,'Order a hot sandwich','The clerk wraps a toasted roll from the warmer.','meal','Lunch counter',{x:-4.48,z:cz,y:1.35});
  }
  coolers(k,.42,north+.73,4);node(1.8,north+2.08,'Choose a cold drink','The clerk hands you a chilled bottle.','drink','Cold drinks');
  k.shelf(2.38,.21,3.15,1.25,'market',false,true);
  k.solid(-3.63,3.25,3.1,.78,1,'#997d5c');coffeeMachine(k,-3.90,3.25);tube(-4.48,1.04,3.23,.11,.23,'#dfd1ad',8);
  sign(-3.63,1.9,3.22,1.62,.42,'Hot coffee','','#66544b');
  node(-3.66,1.99,'Pour a coffee','The dispenser fills a paper cup.','coffee','Coffee bar',{x:-3.9,z:3.25,y:1.45});
  actor(4.86,-.62,'#bd9a76','idle',0,{dx:0,dz:1.41,rate:.33,phase:1.4});
  k.glazing(-w/2+.17,1.4,2.65,1.55,'left');
  return k.finish(bounds,{x:0,z:d/2-1.24,a:0},isGas?['Coffee bar','Register end','Fuel counter','Cold drinks']:['Coffee bar','Checkout','Lunch counter','Cold drinks']);
}
export function buildCivicVenue(type,g,atlas,venue){
  const k=venueFittings(g,atlas,type),name=venue?.name||'Leonida';
  switch(type){
    case 'hospital':return hospital(k,name);
    case 'police':return police(k,name);
    case 'grocery':return grocery(k,name,venue?.id==='gellhornmarket');
    case 'convenience':return roadsideShop(k,name,false);
    case 'gas':return roadsideShop(k,name,true);
    case 'mall':return buildMall(k,name);
    default:throw new Error('Unknown civic venue '+type);
  }
}
