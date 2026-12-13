// The recurring company has a separate sculpt per performer. Outfit and skin
// choices travel with a role, including at its room desk and street marker.
const profiles=[
  // name, rig, skin, cut, hair, frames, layers, fabric, trouser, height, shoulder, waist
  ['Birdie',0,2,'Knot','#aaa79c','Round','blazer jacket','#6d5160','#363140',-.091,.99,.185],
  ['Alma',1,3,'Puff','#34212a',null,'polo tee','#c58542','#333649',-.051,1.04,.075],
  ['Rosa',1,5,'Bob','#512d2d','Round','blazer jacket','#ac5358','#4d4143',.021,.973,.035],
  ['Inez',0,1,'Braids','#221d26',null,'blazer jacket','#27585a','#353341',.044,1.027,.025],
  ['Nell',0,6,'Silver','#8e8980',null,'blazer jacket','#745476','#433d51',.014,1.05,.141],
  ['June',0,6,'Waves','#937861','Round','polo tee','#3b7082','#384858',-.064,1.04,.072],
  ['Cleo',1,0,'Twists','#211b1f','Sun','crew tee sunset','#bf5634','#333440',.085,.993,-.029],
  ['Nora',0,4,'Ballcap','#614234',null,'polo tee utility','#9a6346','#3f5047',-.028,1.05,.13],
  ['Pearl',1,2,'Knot','#a6a497','Round','polo tee utility','#32727a','#534441',-.046,1.084,.114],
  ['Sol',1,1,'Fade','#21191d','Sun','crew tee marina','#663e82','#384059',.072,1.09,-.012],
  ['Rafe',1,4,'Shag','#593026',null,'blazer jacket','#7b7854','#3e4552',.028,1.056,.067],
  ['Captain Ward',1,5,'Ballcap','#989694','Round','polo tee utility','#416583','#353b48',.011,1.12,.28],
  ['Adrian',1,2,'Coils','#412425','Round','polo tee wings','#337c77','#343956',.109,.983,.046],
  ['Cal',1,3,'Field','#4e3730',null,'polo tee utility','#2c7167','#3c444c',.067,1.081,.147],
  ['Denny',1,5,'Crop','#664332',null,'crew tee marina','#ca8842','#3c4b62',-.073,1.051,.191],
  ['Benji',1,7,'Silver','#97948d',null,'polo tee utility','#587149','#564343',.092,1.03,.209],
  ['Dockhand',1,0,'Crop','#312325',null,'polo tee utility','#845b47','#424a5c',.051,1.129,.076]
];
export const companyCast=Object.fromEntries(profiles.map(([name,iris,skin,cut,hair,frame,layers,coat,pants,...build],i)=>[name,{
  name,face:name.replaceAll(' ',''),iris,skin,cut,hair,frame,layers:layers.split(' '),coat,pants,build,slim:i<9
}]));
export function castName(name){
  const label=name==='Host'?'Alma':name==='Glassmaker'?'Rosa':name;
  return Object.hasOwn(companyCast,label)?label:undefined;
}
