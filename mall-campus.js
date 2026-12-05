import {makeCampus} from './campus-floor.js';

function marketCrossing(k){
  const {g,node,actor,sign}=k,{box,tube}=g;
  const bounds=k.enclosure(18,12,4.35,['#c7b49c','#ddd0b1','#e2d5bb','#879d83'],{south:{x:0}});
  // The market clock looks down onto the flower auction and the morning food stalls.
  for(const z of [-3.5,.72,4.38]){
    box(0,4.07,z,17.83,.13,.13,'#758b80');
    for(const x of [-5.9,0,5.9])k.ceilingStrip(x,z,2.45,.21,4.35);
  }
  sign(0,3.37,-5.83,5.62,.81,'Market Crossing','FLOWER AUCTION    •    FOOD HALL','#55765e');
  const clock=k.atlas(140,140,(c,w,h)=>{
    const r=w*.46;
    c.translate(w/2,h/2);c.fillStyle='#6e765e';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
    c.fillStyle='#e9dcb7';c.beginPath();c.arc(0,0,r-6,0,Math.PI*2);c.fill();
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;c.strokeStyle='#63715e';c.lineWidth=i%3?2:4;
      c.beginPath();c.moveTo(Math.sin(a)*(r-10),-Math.cos(a)*(r-10));c.lineTo(Math.sin(a)*(r-16),-Math.cos(a)*(r-16));c.stroke();
    }
    c.strokeStyle='#6d6653';c.lineWidth=4;c.beginPath();c.moveTo(-19,-16);c.lineTo(0,0);c.lineTo(27,-27);c.stroke();
  });
  box(0,2.48,-5.76,1.32,1.32,.14,'#7d876a');g.plaque(0,2.48,-5.67,1.25,1.25,clock);
  k.desk(-5.5,-2.77,4.17,'#778d68');actor(-5.59,-3.87,'#87885f');
  for(let i=0;i<5;i++){
    const x=-7.15+i*.52;tube(x,1.10,-2.74,.20,.38,'#819a89',7);
    for(let j=0;j<4;j++){
      const dx=(j%2-.5)*.16,dz=(Math.floor(j/2)-.5)*.15;
      box(x+dx,1.66,-2.74+dz,.027,.47,.027,'#6e875d');
      tube(x+dx,1.83+(j%2)*.07,-2.74+dz,.116,.12,['#c28b80','#d7b778','#c49daa'][(i+j)%3],6);
    }
  }
  node(-5.55,-1.48,'Visit the flower auction','The florist ties off a bundle of cut stems while bidders compare the colored lot tags.',null,'Cut Flower Hall');
  k.shelf(5.23,-5.19,4.38,1.47,'bakery');k.desk(5.19,-2.63,3.72,'#b48a69');actor(5.05,-3.67,'#c49d74');
  sign(5.32,2.74,-5.82,3.76,.63,'Morning buns','BREAD FROM THE OVEN','#926e55');
  node(5.20,-1.33,'Buy a pastry','The baker wraps a warm citrus bun in brown paper.','snack','Morning Bakehouse');
  k.shelf(-6.82,2.64,3.33,1.18,'market',true,true);k.desk(-4.50,2.67,2.71,'#6f8e6f');
  node(-4.52,3.96,'Fill a grocery basket','The market clerk packs jars and produce from the morning delivery.','groceries','Farmers’ Pantry');
  k.solid(5.66,2.78,3.78,1.09,.92,'#a78965');
  for(let i=0;i<5;i++){
    const x=4.19+i*.61;tube(x,.92,2.72,.17+.03*(i%2),.25+.1*(i%3),['#ae8774','#7b9b90','#cfac84'][i%3],9);
  }
  actor(5.64,1.81,'#8e8772','watch',Math.PI);
  node(5.68,4.08,'Inspect the potter’s bench','A row of drying bowls shows the work from raw clay to sea-green glaze.',null,'Pottery Workshop',{x:5.62,z:2.74,y:1.19});
  actor(-.74,-.33,'#b28675','idle',0,{dx:0,dz:2.22,rate:.32,phase:2.04});
  sign(0,3.29,5.83,3.8,.54,'Grand Atrium','','#55765e','#f5e7c9','back');
  return k.finish(bounds,{x:0,z:4.68,a:0},['Farmers’ Pantry','Cut Flower Hall','Morning Bakehouse','Pottery Workshop']);
}
export function mallCampus(venue){
  return makeCampus(venue,'Grand Atrium',{id:'market-crossing',name:'Market Crossing',build:marketCrossing});
}
