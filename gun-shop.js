// Both maps share the same sales floor, shelves and staffed counter.
import {venueFittings} from './venue-fittings.js';
import {salesCounter,clerkPosition} from './loadout.js';
export function gunShopCampus(venue){
  const entry={id:'entry',name:'Sales floor',level:'Street level',floor:1,build(g,atlas){
    const k=venueFittings(g,atlas,'gunshop'),ink='#364749',oak='#986c4d',metal='#677574';
    const bounds=k.enclosure(12,9,3.55,['#b5a18b','#ccc4b2','#ebe6d5',oak],{south:{x:0}});
    for(const x of [-3,3])k.ceilingStrip(x,0,3.9,.27,3.55);
    for(let i=-5;i<=5;i+=2)k.stripes(i,0,.017,8.8,'#aa9785');
    for(let z=-3.5;z<=3.5;z+=1.7)k.stripes(0,z,11.8,.017,'#aa9785');
    k.stripes(0,3.48,2.42,1.22,'#665851');
    k.desk(0,-2.39,5.2,oak);k.actor(clerkPosition.x,clerkPosition.z,'#786954','talk',Math.PI,null,'shopkeeper');
    k.sign(0,2.88,-4.29,5.2,.90,venue.name,'AMMUNITION  •  OUTFITTING',ink);
    k.node(salesCounter.x,salesCounter.z,'Browse ammunition','','gun-counter','Ammunition counter',{x:0,z:-3.43,y:1.5});
    g.box(-1.46,1.18,-2.25,1.56,.13,.58,'#405251');
    for(const [i,c] of ['#b77850','#5e8782','#b2a66c'].entries()){
      const x=-1.90+i*.43;g.box(x,1.30,-2.25,.34,.13,.34,c);
      g.box(x,1.32,-2.074,.22,.055,.014,'#e9d7ab');
    }
    for(const side of [-1,1])for(const z of [-2.54,-1.96])g.box(-1.46+side*.78,1.44,z,.036,.55,.036,metal);
    g.face([[-2.24,1.18,-1.96],[-.68,1.18,-1.96],[-.68,1.73,-1.96],[-2.24,1.73,-1.96]],'rgba(153,204,202,0.24)',{back:true});
    g.box(-1.46,1.73,-1.96,1.61,.038,.038,metal);
    g.face([[-2.24,1.73,-2.54],[-2.24,1.73,-1.96],[-.68,1.73,-1.96],[-.68,1.73,-2.54]],'rgba(172,209,207,0.30)',{back:true});
    // Painted pegboard and closed display cases flank the cashier.
    for(const side of [-1,1]){
      const x=side*4.08;
      k.solid(x,-3.87,2.62,.62,.63,ink);
      g.box(x,1.70,-4.23,2.81,2.03,.15,'#9f927b');
      for(let col=0;col<10;col++)for(let row=0;row<6;row++)
        g.box(x-1.19+col*.26,1.08+row*.26,-4.142,.039,.039,.012,'#786e5e');
      for(let i=0;i<3;i++){
        const h=1.2+i*.47;
        g.box(x+.18,h,-4.10,1.63,.11,.06,metal);g.box(x-.66,h-.055,-4.09,.54,.21,.08,oak);
        g.box(x-.31,h-.126,-4.09,.15,.18,.08,ink);
      }
      for(let s=0;s<3;s++){
        const x=side*5.22,z=-.04+s*.93;
        if(s===0)k.solid(x,.96,.93,3.14,.88,ink);
        g.box(x,1.46,z,.63,.07,.84,oak);
        for(let j=0;j<3;j++){
          const color=['#ad6a4d','#5a827e','#b59956'][(s+j)%3];
          g.box(x+side*.05,1.62+j*.24,z,.46,.23,.44,color);
          g.box(x-side*.191,1.65+j*.24,z,.012,.093,.32,'#e7d0a6');
        }
      }
    }
    k.node(-3.86,1.0,'Read the box labels','Sealed boxes are priced by weapon at the ammunition counter.',null,'Ammunition shelves');
    k.sign(3.08,2.40,4.31,2.55,.74,'Store hours','OPEN DAILY',ink,'#efe5cb','back');
    k.actor(3.71,.87,'#9a805f','watch',Math.PI/2);
    k.node(3.77,-2.30,'Look at the display case','The locked case holds the Moreland 850 and the Mediator.',null,'Display case');
    const scene=k.finish(bounds,{x:0,z:3.32,a:0},['Ammunition shelves','Ammunition counter','Display case']);
    scene.gates=[];return scene;
  }};
  return {sections:[entry],links:[]};
}
