import {buildCivicVenue} from './civic-venues.js';
import {venueFittings} from './venue-fittings.js';

const groceryHalls=[
  {id:'market',name:'Market hall',fresh:'Produce market',stalls:['Citrus','Local greens','Tropical fruit','Cut flowers','Farm stand','Seasonal fruit'],aisles:['Grains','Pasta','Spices','Cooking oils','Beans','Baking','Sauces','Tea','Coffee','Canned goods','Breakfast','Pantry']},
  {id:'cold',name:'Fresh food pavilion',fresh:'Seafood counter',stalls:['Fresh catch','Fishmonger','Cold deli','Cheese counter','Fresh herbs','Prepared foods'],aisles:['Fresh juice','Milk','Yogurt','Eggs','Fresh pasta','Frozen produce','Ice cream','Family meals','Butter','Cold brew','Plant milks','Sorbet']},
  {id:'kitchen',name:'Bakehouse & food court',fresh:'Open bakery',stalls:['Hot bread','Pastry','Island kitchen','Lunch counter','Garden bar','Takeaway'],aisles:['Bread rolls','Flatbreads','Fruit loaves','Wraps','Crackers','Cookies','Brioche','Coffee beans','Whole grains','Jam','Pastries','Baguettes']}
];
const pantryHalls=[
  {id:'pantry',name:'Roadside market',fresh:'To-go kitchen',stalls:['Coffee bar','Cold drinks','Sandwiches','Travel supplies'],aisles:['Road snacks','Breakfast','Fruit','Trail food','Bottled water','Travel goods','Ice','Picnic supplies']},
  {id:'terrace',name:'Lunch counter & terrace',fresh:'Coastal grill',stalls:['Grill','Fresh fruit','Garden tables','Takeaway'],aisles:['Local coffee','Cool drinks','Juices','Cold sandwiches','Fresh snacks','Bakery']}
];
function hall(g,atlas,venue,spec,prior,next,index){
  const big=venue.type==='grocery',foodCourt=spec.id==='terrace'||spec.id==='kitchen',width=big?106:62,depth=big?79:44;
  const c=venueFittings(g,atlas,venue.type),south=depth/2-5,north=-depth/2+7,xEdge=width/2-6;
  const tint=(venue.id==='gellhornmarket'||venue.id==='keypantry'?'#477c87':'#577f64'),cream='#e6dbc3';
  const bounds=c.enclosure(width,depth,6.9,['#cdc3ac',cream,'#c0bdab','#9a917f']);
  c.sign(0,4.8,-depth/2+.16,13,2,spec.name,venue.name,tint);
  c.glazing(-width/2+.13,-depth*.19,depth*.28,2.25,'left');c.glazing(xEdge-8,-depth/2+.17,12,2.5);
  for(let x=-xEdge+3;x<xEdge;x+=12){c.ceilingStrip(x,0,.45,depth*.68,6.7);g.box(x,5.74,0,.12,.55,depth,'#9e9a8e')}
  // Nested shopping carts and a seasonal table occupy the entrance vestibule.
  const cx=-xEdge+2.7,cz=south-1.5;
  for(let i=0;i<3;i++){
    const z=cz-i*.49;
    for(const a of [-1,1]){
      g.box(cx+a*.32,.65,z,.055,.46,.81,'#a4b0aa');g.box(cx+a*.30,.22,z,.055,.28,.74,'#89938f');
      for(const b of [-1,1])g.box(cx+a*.30,.102,z+b*.28,.10,.18,.13,'#4a5152');
    }
    g.box(cx,.52,z,.64,.07,.8,'#83928e');g.box(cx,.90,z-.35,.66,.065,.08,tint);
    for(let j=0;j<5;j++)g.box(cx-.28+j*.14,.7,z+.37,.029,.38,.045,'#aab6ab');
  }
  g.block(cx,cz-.5,.83,1.89);
  const tx=-xEdge+2.6,tz=south-8.9;
  c.solid(tx,tz,2.2,2.7,.77,'#aa8058');
  for(let i=0;i<6;i++)for(let j=0;j<5;j++){
    const x=tx-.81+i*.32,z=tz-.91+j*.43;g.tube(x,.77,z,.15,.27,['#e5a746','#beb559','#b85d49'][(i+2*j)%3],6);
  }
  c.sign(tx,1.48,tz+1.36,2,.51,foodCourt?'Fresh today':'Local harvest','',tint);
  c.stripes(-xEdge,south*.45,1.15,depth*.35,'#abb79c');
  const tour=[],paths=[],gates=[],pt=(x,z,name)=>({x,z,name});
  const inGate=pt(-xEdge,south),outGate=pt(xEdge,south);
  function door(point,to,name){
    gates.push({...point,to,a:0,label:name});
    g.box(point.x,1.72,point.z+2.0,3.3,3.45,.27,'#699094');g.box(point.x,1.72,point.z+1.79,.085,3.45,.09,'#ddd5c3');
    c.sign(point.x,3.78,point.z+1.72,4.8,.8,name,'',tint);
  }
  door(inGate,prior,index===0?'Main entrance':'Previous hall');
  if(next)door(outGate,next,'Next hall');
  const xs=spec.aisles.map((n,i)=>-xEdge+5+(2*xEdge-10)*i/(spec.aisles.length-1));
  const stallY=-depth/2+1.95,front=north+5,back=south-6;
  const approach=[],middle=[],far=[];
  for(let i=0;i<xs.length;i++){
    const x=xs[i],a=pt(x,back),b=pt(x,front),mid=pt(x,0);
    if(i>0){
      const rack=(x+xs[i-1])/2;
      if(foodCourt&&i%3===1){
        for(const z of [front+5,back-5]){
          g.box(rack,.84,z,2.6,.13,1.15,'#a87955');c.solid(rack,z,.53,.67,.79,'#726558');c.seat(rack,z-1.3,3,'#8a7660');
        }
      }else{
        const kind=spec.id==='cold'||spec.id==='pantry'?'drinks':foodCourt?'bakery':'market';
        for(const [lo,hi] of [[front+2,-2.8],[2.8,back-2]])if(hi>lo+1.8)c.shelf(rack,(lo+hi)/2,hi-lo,big?1.85:1.55,kind,true,true);
      }
    }
    g.box(x,3.6,back+.8,2.2,.70,.12,tint);c.sign(x,3.61,back+.88,2.13,.62,spec.aisles[i],String(i+1).padStart(2,'0'),tint);
    const pos=i%2?b:a,end=i%2?a:b;
    tour.push({...pos,name:spec.aisles[i]+' entrance'},{...end,name:spec.aisles[i]+' far end'});
    approach.push(a);middle.push(mid);far.push(b);
    paths.push([a,mid,b]);
  }
  paths.push(approach,middle,far,[inGate,...approach,outGate]);
  const stallRoute=[];
  spec.stalls.forEach((name,i)=>{
    const x=-xEdge+4+i*(2*xEdge-8)/(spec.stalls.length-1);
    c.desk(x,stallY+1,5.0,tint);c.sign(x,3.55,stallY-.55,5.1,.96,name,spec.fresh,tint);
    const station=pt(x,stallY+2.92,name);
    const act=i===1?'drink':foodCourt&&i%3===0?'meal':i%3===0&&big?'groceries':'snack';
    const label=act==='drink'?'Choose a chilled drink':act==='meal'?'Order lunch':act==='groceries'?'Fill a grocery basket':'Pick up a serving';
    c.node(station.x,station.z,label,'',act,name,{x,z:stallY+1,y:1.35});stallRoute.push(station);
    if(i%2===0)c.actor(x+.3,stallY+.1,['#60816d','#bd8665','#6a8b96'][i%3]);
  });
  paths.push([far[0],...stallRoute,far.at(-1)]);
  tour.push(...[...stallRoute].reverse());
  for(let i=0;i<3;i++){
    const x=-width*.22+i*width*.21;c.desk(x,south+2,3.4,tint);c.actor(x+.2,south+2.65,'#8d7054');
  }
  c.node(0,south+.8,'Pay at checkout','',big?'groceries':'snack','Checkout lanes');
  c.actor(-xEdge+2,1,'#a18b69','idle',0,{dx:0,dz:Math.min(6,depth*.13),rate:.11,phase:index});
  const scene=c.finish(bounds,{x:inGate.x,z:inGate.z,a:0});
  return {...scene,gates,tour,walkPaths:paths,viewDistance:55};
}
export function marketCampus(venue){
  const data=venue.type==='grocery'?groceryHalls:pantryHalls;
  const sections=[{id:'entry',name:venue.type==='grocery'?'Neighborhood market':'Corner shop',level:'Street level',build(g,atlas,v){
    const scene=buildCivicVenue(v.type,g,atlas,v),p={x:scene.spawn.x+2,z:scene.spawn.z-.4};
    g.box(p.x,1.75,p.z+1,2.3,3.5,.16,'#799c91');const fittings=venueFittings(g,atlas,v.type);fittings.sign(p.x,3.65,p.z+.82,3.9,.73,'Market hall','PUBLIC ENTRANCE','#476f66');
    return {...scene,gates:[{...p,to:data[0].id,a:0,label:data[0].name}],tour:scene.nodes.map(n=>({...n,name:n.zone}))};
  }}];
  for(const [i,s] of data.entries())sections.push({id:s.id,name:s.name,level:'Street level',build:(g,atlas,v)=>hall(g,atlas,v,s,i?data[i-1].id:'entry',data[i+1]?.id,i)});
  return {sections,links:sections.slice(1).map((s,i)=>({a:sections[i].id,b:s.id}))};
}
