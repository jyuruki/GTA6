import {finishMarket,shelfRoute} from './market-floor.js';
import {marketProp} from './market-art.js';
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

function produceBin(k,x,z,key){
  k.solid(x,z,3.24,1.35,.65,'#9b7752');
  for(const j of [-1,0,1])marketProp(k.g,key,x+j*1.06,.653,z,0,1.018);
  for(const end of [-1,1]){
    k.g.box(x,.75,z+end*.66,3.28,.18,.074,'#aa8459');
    k.g.box(x,.849,z+end*.66,3.28,.024,.081,'#dbb778');
  }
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
  k.solid(5.5,3.7,3.8,.95,1,'#698764');
  actor(5.55,2.7,harbor?'#518792':'#648674','talk',Math.PI,null,'cashier');
  g.box(5.5,1.03,3.7,3.94,.11,1.10,'#d7c7a8');
  g.box(4.55,1.103,3.7,1.45,.04,.78,'#444c4c');
  marketProp(g,'Checkout',5.7,1.09,3.72,Math.PI-.13,1.41);
  marketProp(g,'Basket',4.46,1.126,3.7,.12,1.23);
  for(const z of [3.31,4.09])g.box(4.55,1.13,z,1.51,.075,.053,'#a2b2b1');
  for(const side of [-1,1])g.box(5.5,.5,3.7+side*.49,3.71,.092,.05,'#ecba82');
  for(const x of [4.97,6.03])g.box(x,3.23,3.45,.025,1.09,.025,'#535f57');
  sign(5.5,2.62,3.45,1.28,.59,'01','CHECKOUT','#457455');
  node(5.51,5.03,'Check out','The cashier sets your groceries in a paper bag.','groceries','Checkout 01');
  for(const [x,title,sub] of [[-1.95,'02  •  Garden','ONIONS   /   PEPPERS   /   GARLIC'],[2.25,'03  •  Pantry','RICE   /   BEANS   /   PASTA']]){
    for(const u of [-.6,.6])g.box(x+u,3.19,2.05,.018,1.33,.018,'#526c60');
    g.box(x,2.49,2.03,2.17,.67,.045,'#355e4d');
    sign(x,2.49,2.072,2.14,.64,title,sub,'#3f705e');
    for(const y of [.11,.599,1.08,1.594])g.box(x,y,-.3,1.14,.052,4.85,'#c8aa75');
    for(const edge of [-1,1])g.box(x+edge*.447,.87,2.109,.098,1.42,.067,'#a89067');
    for(const y of [.46,.926,1.38])g.box(x,y,2.113,.99,.069,.056,'#c8a36c');
  }
  for(const [i,key] of ['rice','beans','pasta','coconut'].entries())marketProp(g,key,2.25+(i-1.5)*.189,1.642,1.91,Math.PI,1.07);
  for(const [i,key] of ['tomato','pepper','garlic','mushroom','onion'].entries())marketProp(g,key,-1.95+(i-2)*.158,1.642,1.93,Math.PI,1.25);
  node(-1.91,3.17,'Shop vegetables','Fresh vegetables just in from the farm.',null,'Garden vegetables',{x:-1.95,z:1.98,y:1.18});
  node(2.23,3.21,'Shop pantry','Dry goods and staples.',null,'Pantry aisle',{x:2.25,z:1.98,y:1.18});
  for(const x of [-1.95,2.25])k.shelf(x,-.3,4.75,1.55,'market',true,true);
  for(const [i,z] of [-4.9,-1.45,1.85].entries())produceBin(k,-7.64,z,['Limes','Oranges','Tomatoes'][i]);
  sign(-7.6,2.71,-7.81,4,.81,'Fruit stand','LEONIDA GROWN','#587052');
  node(-7.62,3.38,'Shop fruit','The handwritten produce card lists Ambrosia citrus, Homestead avocados and early tomatoes.',null,'Fruit stand',{x:-7.64,z:1.85,y:.9});
  k.shelf(-2.76,-7.15,4.3,1.58,'bakery');sign(-3.02,2.46,-7.80,3.75,.75,'Bakehouse','BAKED DAILY','#987655');
  marketProp(g,'bread',-2.93,1.663,-6.93,.31,1.33);
  marketProp(g,'tortilla',-2.4,1.663,-6.94,.06,1.24);
  node(-2.78,-5.70,'Shop bakery','The baker wraps a warm roll.','snack','Bakehouse');
  coolers(k,3.52,-7.1,5);
  sign(5.33,2.63,-7.78,3.7,.71,'04  •  Chilled','MILK   /   EGGS   /   CHEESE','#476875');
  node(5.33,-5.67,'Shop chilled goods','The refrigerator door mists over as you reach for a bottle.','drink','Chiller case');
  k.desk(8.33,-1.68,3.1,'#ac7d59');actor(8.23,-2.72,'#cd9874');
  sign(8.33,2.45,-1.94,3.15,.68,harbor?'Harbor deli':'Grove kitchen',harbor?'CATCH OF THE DAY':'LUNCH SPECIAL',harbor?'#50777a':'#987655');
  for(const [i,key] of ['shrimp','snapper','chicken'].entries())marketProp(g,key,7.46+i*.49,1.088,-1.54,Math.PI,1.64);
  node(8.33,-.35,'Shop deli',harbor?'The cook wraps a hot fish sandwich from the harbor delivery.':'The deli cook packs a citrus chicken lunch.','meal','Deli counter');
  actor(-4.88,-.35,'#c98d6e','idle',0,shelfRoute(-4.88,-.35,2.65,-1,1.1));
  actor(.06,-.32,'#869ba1','idle',0,shelfRoute(.06,-.32,2.05,1,3.2));
  actor(3.68,-1.24,'#cb985e','idle',0,shelfRoute(3.68,-1.24,2.07,-1,6.9));
  finishMarket(k,harbor);
  k.glazing(-10.83,4.42,5.21,1.85,'left');k.seat(-7.13,6.33,2,'#8d946d');
  const departments=['Fruit stand','Garden vegetables','Pantry aisle','Bakehouse','Chiller case','Deli counter','Checkout 01'];
  for(const n of g.nodes)n.department=['fruit','garden','pantry','bakery','fridge','deli','register'][departments.indexOf(n.zone)];
  return k.finish(bounds,{x:0,z:6.54,a:0},['Fruit stand','Garden vegetables','Bakehouse','Chiller case','Deli counter','Pantry aisle','Checkout 01']);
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
