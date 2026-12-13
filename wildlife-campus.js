import {buildWildlifeVenue,guest} from './wildlife-venues.js';
import {galleryHabitat} from './aquarium-galleries.js';
import {placeAnimal,keeperApproach} from './wildlife-models.js';
import {regionList,speciesGuide} from './wildlife-regions.js';
import {planTrail,reserveTrails} from './wildlife-trails.js';
import {arch,basis,attractionDetails,habitat,panorama,paths,pavilion,publicSign,settings,campusServices} from './wildlife-campus-art.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
function entryHall(g,atlas,venue,next){
  const sea=venue.type==='aquarium',scene=buildWildlifeVenue(venue.type,g,atlas,venue),exit=scene.tour.at(-1);
  const gate={...exit,to:next.id,label:next.name,a:Math.PI};
  arch(g,atlas,basis(exit,{x:0,z:exit.z+1}),next.name,sea,sea?'ocean':'plain',true);
  Object.assign(exit,{name:next.name});scene.gates=[gate];return scene;
}
const groupSize={flamingo:5,pelican:3,macaw:3,sardine:9,reef:6,jelly:4,seahorse:3,nautilus:2,horseshoe:3,penguin:4};
const scaling={giraffe:1.12,rhino:1.13,capybara:1.21,ibex:1.14,macaw:1.19,otter:1.24,gator:1.29,
  horseshoe:1.46,reef:1.09,sardine:1.22,jelly:1.28,turtle:1.23,ray:1.36,hammerhead:1.39,shark:1.46,nautilus:1.42,seahorse:1.41,octopus:1.25};
const showHeight={sardine:1.93,reef:1.95,penguin:1.82,turtle:1.72,ray:1.29,shark:2.04,hammerhead:2.20,octopus:.40,jelly:1.91,seahorse:1.34,nautilus:1.45,eel:1.08,horseshoe:.74};
function placeGroup(g,kind,f,side,sectionIndex,id,sea){
  const count=groupSize[kind]||2,update=[];
  const y=sea&&kind==='otter'?1.26:kind==='gator'?.126:showHeight[kind]??.10;
  const large=['elephant','rhino','giraffe'].includes(kind);
  const small=['horseshoe','seahorse','nautilus','octopus'].includes(kind);
  const swimmer=y>.40&&kind!=='horseshoe';
  // Leave room for the full snout and tail sweep, including during the
  // keeper approach. The tall animals also need a longer viewing distance.
  const clearance={elephant:10.55,rhino:10.14,giraffe:12.68,zebra:9.18,okapi:9.25,
    hammerhead:10.23,shark:10.67,turtle:9.11,ray:10.25,eel:8.59,otter:8.76,
    gator:9.56,penguin:8.55,octopus:6.82}[kind]??(small?6.23:7.75);
  const perch=kind==='macaw',water=y>.40,lightMotion=['flamingo','macaw','jelly','nautilus','seahorse','horseshoe','octopus','gator','tortoise'].includes(kind);
  for(let i=0;i<count;i++){
    const spacing=kind==='giraffe'?3.38:large?4.55:small?1.89:['zebra','okapi','gator','ray','hammerhead'].includes(kind)?3.27:1.62;
    const along=i===0?0:(i%2?1:-1)*(spacing+Math.floor((i-1)/2)*.96);
    const school=kind==='sardine',base=f.at(side*(clearance+(i%3)*(school?.25:small?.49:large?2.4:1.17)),school?along*.34:along);
    const height=y+(swimmer?(i%3)*.34:0)+(perch?.63:0);
    if(perch)g.tube(base.x,0,base.z,.17,height+.04,'#887453',6);
    const site={x:base.x,z:base.z,y:height,tank:sea,scale:(scaling[kind]||1.07)*(1-(i%3)*.065),rx:lightMotion?0:.83,rz:lightMotion?0:1.12,
      yaw:angle(f.o,{x:base.x+f.fx*2,z:base.z+f.fz*2})+1.28,phase:id*.47+i*1.42+sectionIndex*.21,
      speed:water?.27:.17,bob:kind==='penguin'?.49:swimmer?(kind==='otter'?.269:.12):0,
      schoolPhase:school?sectionIndex*.70-i*.105:undefined,cueYaw:Math.atan2(-f.fz*side,f.fx*side)+
        (i%2?-1:1)*(kind==='gator'?1.16:perch?.51:large?.77:small?.49:.65),
      watchKeeper:!swimmer,strideLength:large?1.22:.66};
    const move=placeAnimal(g,kind,site);
    update.push((t,p,elapsed)=>{
      const cue=keeperApproach(elapsed,i,14),reach=perch?0:small?.74:water?1.6:1.29;
      const dx=-f.fz*side*reach,dz=f.fx*side*reach;
      site.x=base.x+dx*cue.amount;site.z=base.z+dz*cue.amount;site.cueVX=dx*cue.velocity;site.cueVZ=dz*cue.velocity;
      site.attention=cue.amount;site.attentionRate=cue.velocity;move(t+(perch?.85*cue.amount:0),p);
    });
  }
  return (t,p,interest)=>{for(const move of update)move(t,p,interest);};
}
const facts={
  'Browse Basket':'Look into the woven feeder. Keepers hang leafy branches at different heights so the herd can reach up and strip the stems.',
  'Track Casting Bench':'Compare the wide, round rhino print with the two halves of the okapi hoof beside it.',
  'Keeper Lookout':'Separate keeper gates lead to the rhino boma and shaded okapi habitat. The public viewing loop stays outside the animal holding areas.',
  'Granite Footbridge':'Look over the low rail where the gravel stream bed runs beneath the bridge.',
  'Savanna Conservation Station':'Separate shaded holding pens and a rear keeper lane support the broad giraffe meadow. Browse is placed at several heights and the public path stays outside the habitat.',
  'Water Gauge Landing':'The marker shows the depth at the reed edge. Look across the shallows for the family moving along the bank.',
  'Floating Fern Hide':'Pause beneath the little shade screen. The open sides give a view along the reeds without disturbing the birds.',
  'Canopy Listening Deck':'Look for butterflies drifting between the railing and the macaw perches.',
  'Cypress Knee Bridge':'The short timber crossing runs between the rookery and the cypress shallows.',
  'Nest Camera Hide':'A keeper points out the nesting ledges from the shaded observation screen.',
  'Tide Clock':'The dial marks the changing tide. Horseshoe crabs gather on shallow sandy shelves as the water rises.',
  'Coral Nursery':'Small coral fragments grow on the nursery plugs. Compare the branching tips with the older colonies in the reef window.',
  'Mangrove Root Arch':'Look up through the shallow acrylic arch. The brackish channels wind around a tangle of roots.',
  'Seagrass Propagation Bench':'The aquarist grows young seagrass in shallow trays for the nursery tanks.',
  'Ray Watch':'Watch a ripple move from the front of the ray’s wing to its trailing edge as it banks through the lagoon.',
  'Dive Bell Gallery':'The porthole sits below the brass lifting collar. Divers once descended in an air pocket under a bell like this one.',
  'Kelp Vault':'Walk beneath the ribs and look along the stalks toward the brighter surface water.',
  'Current Control Window':'The keeper checks the flow at the viewing station. A gentle circular current carries the jellies without damaging their bells.',
  'Polar Field Station':'Look through the low window for a penguin changing direction in the water beneath the ice shelf.',
  'Deep Soundings':'Follow the wide head of a hammerhead as it banks out of the blue beside the shell display.'
};
function nodeAt(g,p,name,label,message,focus){
  g.node(p.x,p.z,1.32,'exhibit',label);const n=g.nodes.at(-1);
  Object.assign(n,{zone:name,message,focus});p.name=name;return n;
}
function district(g,atlas,venue,region,sections,index){
  const sea=venue.type==='aquarium',plan=planTrail(index,sea),pal=settings(region.biome);
  const first=plan.tour[0],last=plan.tour.at(-1),gates=[],people=[],groups=[],presentations=new Map();
  const width=3.55;
  paths(g,plan,region.biome,sea,width);
  campusServices(g,atlas,plan,sea,region.biome,index);
  reserveTrails(g,{...plan,paths:[...plan.paths,plan.tour]},width+.8,[]);
  for(const [k,{p,center,side}] of plan.stations.entries()){
    const f=basis(center,{x:center.x,z:center.z-1});
    if(k%2===0){
      const [name,kind,biome]=region.animals[k/2],[plural,y,observation]=speciesGuide[kind];
      const smallTank={horseshoe:{wide:8,depth:7},seahorse:{wide:6,depth:5},eel:{wide:8,depth:7},octopus:{wide:8,depth:7},jelly:{wide:10,depth:8},nautilus:{wide:6,depth:5}};
      habitat(g,atlas,f,kind,side,biome,sea,k+index,sea?(smallTank[kind]||plan.habitatSize):plan.habitatSize);
      publicSign(g,atlas,f,name,sea?'ANIMAL VIEWING':'HABITAT LOOKOUT',sea,settings(biome)[3],side*4.54,-4.40,1.13,2.12);
      const small=['horseshoe','seahorse','nautilus','octopus'].includes(kind);
      const target=f.at(side*(small?6.05:kind==='giraffe'?9.7:7.75),.03);
      const n=nodeAt(g,p,name,'Watch the '+plural+' · '+name,observation,{...target,y:kind==='horseshoe'?.99:kind==='giraffe'?2.91:kind==='penguin'?2.17:sea&&kind==='otter'?1.79:y});
      const cue={since:-Infinity,move:placeGroup(g,kind,f,side,index,k,sea),p};
      groups.push(cue);presentations.set(n,cue);
      if(sea&&!smallTank[kind])galleryHabitat(g,f,side,biome);
      const spectator=f.at(side*2.72,3.01);
      people.push(guest(g,spectator.x,spectator.z,['#bd8c67','#709395','#93738a'][(k/2+index)%3],k+index,{side:-side,child:k===8,keeper:k===4}));
    }else{
      const name=region.features[(k-1)/2],featureSide=k%4===1?-1:1;
      pavilion(g,atlas,f,name,region.biome,sea,k);
      attractionDetails(g,f,name,region.biome,sea,people);
      const focus=f.at(featureSide*3.48,.2);
      nodeAt(g,p,name,'Explore '+name,facts[name],{...focus,y:1.65});
      if(k===3||k===7){const q=f.at(-featureSide*2.65,.1);
        people.push(guest(g,q.x,q.z,'#88916b',k+index,{side:featureSide,keeper:true}));}
    }
  }
  for(const [p,to,a] of [[first,sections[index-1],0],[last,sections[index+1],Math.PI]]){
    if(!to)continue;
    gates.push({...p,to:to.id,label:to.name,a});arch(g,atlas,basis(p,{x:p.x,z:p.z+1}),to.name,sea,region.biome,true);
  }
  first.name=region.name+' entrance';last.name=sections[index+1]?.name||region.name+' overlook';
  if(!sections[index+1]){
    for(const s of [-1,1])g.box(s*2.9,.54,last.z,.16,1.08,.16,pal[2]);
    g.box(0,1.03,last.z-.25,6.35,.12,.20,pal[2]);g.block(0,last.z-.5,6.4,.1);
  }
  const landmarks=g.nodes.map(n=>({x:n.x,z:n.z,name:n.zone}));
  const scene={...g,fixedGeometry:!!g.liveActors,sky:sea?'aquarium':'zoo',viewDistance:sea?62:95,panorama:panorama(atlas,region.biome,sea),
    bounds:plan.bounds,walkPaths:[...plan.paths,plan.tour],publicLoop:plan.publicLoop,serviceZones:plan.serviceZones,tour:plan.tour,gates,landmarks,spawn:{...first,a:0},
    present(n,t){const cue=presentations.get(n);if(cue&&Number.isFinite(t))cue.since=t;return n.message;},
    animate(t,p){
      for(const cue of groups){
        if(p&&dist(cue.p,p)>(sea?65:95))continue;
        cue.move(t,p,t-cue.since);
      }
      for(const update of people)update(t,p);
    }};
  scene.animate(0);return scene;
}
export function wildlifeCampus(venue){
  const sea=venue.type==='aquarium',sections=[{id:'entry',name:sea?'Ocean Welcome Hall':'Reserve Welcome Court',level:sea?'Ocean floor':'Open-air reserve'},...regionList(sea)];
  const links=sections.slice(1).map((s,i)=>({a:sections[i].id,b:s.id}));
  sections.forEach((s,i)=>{s.build=(g,atlas,site=venue)=>i?district(g,atlas,site,s,sections,i):entryHall(g,atlas,site,sections[1]);});
  return {sections,links};
}
