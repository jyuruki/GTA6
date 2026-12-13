// Every car fits one of the road simulation's five cabin and wheelbase classes.
// Numbers are top speed (m/s), acceleration (m/s²), steering response and rental.
const entries=[
  ['Paloma GT','sport','Scalo','fin','Turbine',43,9.6,1.88,38],
  ['Cenit V12','sport','Vento','wing','Split',52,11.5,1.98,68],
  ['Orsa Berlinetta','sport','Novanta','lip','Petal',48,10.8,1.93,58],
  ['Vespera S','sport','Scalo','lip','Petal',46,10.2,1.85,51],
  ['Stella Veloce','sport','Novanta','fin','Split',50,11.2,1.91,62],
  ['Mistral R','sport','Vento','none','Turbine',49,10.5,1.94,58],
  ['Cenit Club','sport','Vento','fin','Petal',47,9.9,1.95,55],
  ['Orsa Rallye','sport','Novanta','wing','Turbine',46,10.6,2.04,54],
  ['Pelican coupe','coupe','Arrow','none','Petal',37,8.6,1.82,25],
  ['Tamarind RS','coupe','Arrow','lip','Split',40,8.9,1.85,31],
  ['Broadway SS','coupe','Lark','fin','Five',39,9.3,1.68,34],
  ['Regent 428','coupe','Lark','none','Petal',35,8.4,1.73,24],
  ['Pelican Track','coupe','Arrow','wing','Turbine',43,9.3,1.90,39],
  ['Viceroy LT','coupe','Lark','lip','Split',38,8.8,1.75,27],
  ['Palm sedan','sedan','Palm','none','Five',32,7.2,1.70,14],
  ['Portico S','sedan','Ocean','lip','Split',37,8.3,1.77,25],
  ['Alloy E4','sedan','Ocean','none','Turbine',35,9.2,1.67,29],
  ['Palm Classic','sedan','Palm','none','Petal',29,6.7,1.62,12],
  ['Palm Executive','sedan','Palm','lip','Split',34,7.4,1.65,19],
  ['Tide Touring','sedan','Estate','rails','Petal',33,7.3,1.70,16],
  ['Tide RS','sedan','Estate','fin','Turbine',38,8.4,1.75,23],
  ['Mangrove 4x4','suv','Grove','rails','Five',30,7.5,1.47,19],
  ['Sandhill','suv','Grove','basket','Petal',28,7.2,1.49,18],
  ['Dorado V8','suv','Reef','lip','Turbine',37,8.6,1.50,32],
  ['Dorado LX','suv','Reef','rails','Split',33,7.8,1.55,24],
  ['Ridge Scout','suv','Grove','none','Split',31,7.6,1.49,21],
  ['Long Key','suv','Truck','bed','Five',30,7.7,1.54,17],
  ['Long Key Baja','suv','Truck','rack','Split',34,8.3,1.61,24],
  ['Courier 250','van','Courier','none','Five',28,6.2,1.45,12],
  ['Courier Highline','van','Courier','rails','Petal',27,6.1,1.41,13],
  ['Vista Shuttle','van','Vista','none','Split',30,6.8,1.46,15],
  ['Vista Weekender','van','Vista','basket','Five',29,6.5,1.43,17],
  ['Fiore Barchetta','sport','Fiore','none','Petal',49,10.7,2.00,63],
  ['Fiore Strada','sport','Fiore','lip','Split',46,10.3,1.94,52],
  ['Fiore Corsa','sport','Fiore','fin','Turbine',53,11.7,2.03,72],
  ['Fronda V10','sport','Fronda','lip','Turbine',51,11.2,1.96,67],
  ['Fronda Circuit','sport','Fronda','wing','Split',55,12.3,2.05,80],
  ['Fronda Sette','sport','Fronda','none','Five',48,10.9,1.94,61],
  ['Duval 67','coupe','Duval','none','Five',32,7.3,1.59,16],
  ['Duval V8','coupe','Duval','lip','Petal',38,8.9,1.64,26],
  ['Duval Sprint','coupe','Duval','fin','Split',41,9.1,1.71,33],
  ['Calusa Wagon','sedan','Calusa','none','Petal',30,6.9,1.63,15],
  ['Calusa Trail','sedan','Calusa','rails','Five',32,7.3,1.62,17],
  ['Calusa Coast','sedan','Calusa','basket','Split',31,7.1,1.64,18],
  ['Mesa Ridge','suv','Mesa','basket','Five',28,7.7,1.53,20],
  ['Mesa V6','suv','Mesa','none','Petal',32,8.2,1.56,24],
  ['Cabana West','van','Cabana','none','Petal',25,5.7,1.42,17],
  ['Cabana Hi-Fi','van','Cabana','none','Split',28,6.7,1.48,21]
];
export const motorCatalog=entries.map(([name,style,shell,trim,rim,speed,power,steer,fee])=>
  ({name,style,shell,trim,rim,handling:[speed,power,steer],fee}));
const byName=new Map(motorCatalog.map(def=>[def.name,def]));
const byClass=new Map();
for(const def of motorCatalog){
  if(!byClass.has(def.style))byClass.set(def.style,[]);
  byClass.get(def.style).push(def.name);
}
export function carSpec(v){
  const def=byName.get(v?.model);
  return def?.style===v?.style?def:undefined;
}
export function seriesFor(style,seed=0){
  const models=byClass.get(style);
  return models?.[Math.abs(seed|0)%models.length];
}
// Livery is a body and trim option. Keep it separate from carSpec, which
// only accepts saved, rentable models with a matching handling class.
const service={
  sunrise:{style:'van',shell:'Relay',rim:'Five',equipment:'sunrise'},
  glazier:{style:'van',shell:'Relay',rim:'Five',equipment:'glazier'},
  taxi:{style:'sedan',shell:'Palm',rim:'Five',equipment:'taxi',paint:'#f7b338'},
  police:{style:'sedan',shell:'Ocean',rim:'Five',equipment:'patrol',paint:'#25374a'},
  ambulance:{style:'van',shell:'Relay',rim:'Five',equipment:'ambulance',paint:'#eee9db'},
  parcel:{style:'van',shell:'Relay',rim:'Five',equipment:'parcel',paint:'#bd966d'},
  swat:{style:'van',shell:'Relay',rim:'Five',equipment:'swat',paint:'#35464d'}
};
export function roadSpec(v){
  if(v.style==='police'||v.style==='taxi')return service[v.style];
  if(v.style==='van'&&Object.hasOwn(service,v.livery)&&service[v.livery].style==='van')return service[v.livery];
  return carSpec(v)||byName.get(seriesFor(v.style))||byName.get('Palm sedan');
}
export const availableColors=[
  ['Coral','#c34246'],['Citrus','#f1ad38'],['Glacier','#d7e3de'],['Graphite','#384352'],
  ['Lagoon','#258381'],['Azure','#3364a6'],['Violet','#744d88'],['Pine','#385c45']
];
