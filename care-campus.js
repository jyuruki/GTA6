import {makeCampus} from './campus-floor.js';

function imagingCourt(k){
  const {g,sign,node,actor}=k,{box,face}=g;
  const bounds=k.enclosure(18,12,3.75,['#c2cfc5','#e3e5d6','#eadfc9','#68918b'],{south:{x:0}});
  for(const x of [-5.7,.33,5.66])k.ceilingStrip(x,-.24,2.9,.36,3.75);
  // The scanner is an open ring around a padded table. Visitors can see through its bore.
  const x=-5.55,z=-3.86;
  function ringPoint(angle,r,depth){return [x+r*Math.cos(angle),1.48+r*Math.sin(angle),z+depth];}
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
    face([ringPoint(a,1.33,.39),ringPoint(b,1.33,.39),ringPoint(b,.68,.39),ringPoint(a,.68,.39)],i%5?'#c5d3c8':'#819e9b');
    face([ringPoint(a,1.33,-.39),ringPoint(b,1.33,-.39),ringPoint(b,1.33,.39),ringPoint(a,1.33,.39)],'#92a7a2');
    face([ringPoint(a,.68,.39),ringPoint(b,.68,.39),ringPoint(b,.68,-.39),ringPoint(a,.68,-.39)],'#65908d');
  }
  g.block(x,z,2.66,.83);k.solid(x,-2.17,.79,2.62,.67,'#899b98');box(x,.78,-2.24,.93,.15,2.77,'#c9d7c4');
  sign(x,3.06,-5.83,4.55,.75,'Imaging Court','SCANNER EDUCATION','#557c80');
  node(-3.53,-1.89,'Visit the imaging display','The padded table runs through the open scanner. A technologist points out the matching images on the wall.',null,'Medical Imaging Gallery',{x,z,y:1.47});
  actor(-3.47,-3.62,'#689590','watch',-.72);
  // Rehabilitation rails and a practice mat share the same therapist station.
  k.stripes(4.85,-3.32,4.4,2.54,'#a3b4a5');
  for(const rz of [-4.02,-2.61]){
    box(4.85,.95,rz,4.0,.10,.1,'#ab825b');
    for(const rx of [3.10,6.60])box(rx,.48,rz,.09,.92,.09,'#889b93');
    g.block(4.85,rz,4.03,.13);
  }
  sign(4.83,2.66,-5.84,4.04,.72,'Walking studio','MOBILITY & RECOVERY','#597c71');
  node(4.88,-1.38,'Visit the exercise studio','A therapist lays out a new mat beside the practice rails.',null,'Walking Studio',{x:4.83,z:-3.31,y:1.24});
  actor(7.53,-3.04,'#6d9b96','watch',.95);
  k.seat(-6.11,3.56,3,'#7f9991');actor(-6.11,3.56,'#b19880','sit');
  k.shelf(-7.76,1.88,2.6,1.38,'books',true);
  node(-5.95,1.81,'Browse the family library','A storybook sits open beside the visitor copies and local newspapers.',null,'Family reading nook',{x:-7.76,z:1.88,y:1.06});
  k.desk(5.44,2.73,3.65,'#a68466');actor(5.35,1.71,'#a18c74');
  box(4.44,1.43,2.69,.51,.72,.47,'#596862');box(4.44,1.62,2.94,.31,.14,.022,'#9dc5ae');
  sign(6.58,2.84,5.82,3.55,.64,'Visitor café','OPEN THROUGH VISITING HOURS','#7f6d52','#f5e7c9','back');
  node(5.54,4.01,'Order a coffee','The volunteer pours a fresh cup.','coffee','Visitor Cafe');
  node(7.75,3.83,'Order a visitor meal','The kitchen sends over a warm lunch tray.','meal','Visitor Dining',{x:6.69,z:2.74,y:1.14});
  g.plant(-2.26,4.5,1.45);sign(0,3.2,5.84,3.6,.5,'Patient Reception','','#557d78','#f5e7c9','back');
  return k.finish(bounds,{x:0,z:4.62,a:0},['Visitor Cafe','Visitor Dining','Walking Studio','Medical Imaging Gallery','Family reading nook']);
}

function recordsExchange(k){
  const {g,sign,node,actor}=k,{box}=g;
  const bounds=k.enclosure(18,12,3.75,['#c7c5b4','#dedac7','#e7dfc8','#6b7f80'],{south:{x:0}});
  for(const x of [-5.4,0,5.4])k.ceilingStrip(x,-.32,3.13,.34,3.75);
  for(let i=0;i<7;i++){
    const x=-7.58+i*.88;k.solid(x,-5.36,.84,.7,1.71,'#798a84');
    for(const y of [.35,.8,1.28]){box(x,y,-4.99,.77,.39,.03,'#91a097');box(x,y+.04,-4.969,.28,.055,.02,'#d6cab0');}
  }
  k.desk(-4.76,-2.04,4.05,'#697f77');actor(-4.71,-3.05,'#637d85');
  sign(-4.83,2.70,-5.82,5.23,.83,'Records Exchange','MAPS    •    DOCUMENT COPIES','#52695e');
  node(-4.70,-.75,'Request a document copy','The clerk pulls a reference slip from the district files.',null,'Copies Counter');
  k.solid(4.66,-2.3,4.02,1.28,.85,'#958569');
  box(4.66,.88,-2.3,3.6,.036,1.08,'#c8bd93');
  for(let i=0;i<6;i++)box(3.13+i*.52,.911,-2.31,.036,.009,1.0,'#7f9489');
  for(const rz of [-2.67,-2.34,-1.99])box(4.66,.92,rz,3.55,.009,.039,'#839790');
  sign(4.64,2.56,-5.83,4.05,.77,'Map reading','WATERFRONT PLATS','#536f6a');
  node(4.69,-.81,'Read the waterfront plat','The earliest street survey still shows the shoreline before the seawall was built.',null,'Map Reading',{x:4.65,z:-2.3,y:.95});
  actor(6.13,-3.59,'#918671','watch',Math.PI);
  k.desk(-5.27,3.52,3.46,'#a08868');actor(-5.17,2.49,'#586f79','talk',Math.PI,null,'officer');
  for(let i=0;i<3;i++)box(-6.35+i*.6,1.27,3.53,.48,.33,.47,['#bb9a72','#81978a','#9c8c7d'][i]);
  node(-5.27,4.83,'Ask about lost property','An officer checks the claim register against the numbered collection boxes.',null,'Lost Property Desk');
  k.seat(5.93,3.51,3,'#858d83');actor(6.68,3.51,'#b08065','sit');
  sign(5.05,1.85,5.81,3.85,1.25,'Neighborhood house','BIKE REGISTRATION    •    SATURDAY','#6c795e','#f5e7c9','back');
  node(4.07,4.62,'Check the meeting schedule','Registration opens Saturday morning. A neighborhood meeting follows at noon.',null,'Neighborhood House',{x:5.05,z:5.81,y:1.85});
  actor(.64,-1.95,'#749190','idle',0,{dx:0,dz:2.62,rate:.31,phase:.8});
  g.plant(-7.93,.23,1.41);sign(0,3.16,5.83,3.65,.51,'Public Lobby','','#536b68','#f5e7c9','back');
  return k.finish(bounds,{x:0,z:4.64,a:0},['Neighborhood House','Map Reading','Copies Counter','Lost Property Desk']);
}
export function careCampus(venue){
  if(venue.type==='police')return makeCampus(venue,'Public Lobby',{id:'records-exchange',name:'Records Exchange',build:recordsExchange});
  return makeCampus(venue,'Patient Reception',{id:'imaging-court',name:'Imaging Court',build:imagingCourt});
}
