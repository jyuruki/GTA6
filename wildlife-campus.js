import {buildWildlifeVenue,guest} from './wildlife-venues.js';
import {aquariumWalk,galleryCorridor,galleryFeature} from './aquarium-galleries.js';
import {placeAnimal} from './wildlife-models.js';
import {regionList,speciesGuide} from './wildlife-regions.js';
import {planTrail,reserveTrails,segmentDistance} from './wildlife-trails.js';
import {arch,basis,environment,attractionDetails,habitat,panorama,paths,pavilion,publicSign,settings,trailEdge} from './wildlife-campus-art.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const relate=(sections,i,j)=>({a:sections[i].id,b:sections[j].id});
const targetOf=(link,id)=>link.a===id?link.b:link.b===id?link.a:null;
function localGates(plan,section,index,sections,links){
  const previous=sections[index-1]?.id,next=sections[index+1]?.id||'entry';
  const visitorGates=links.map(l=>targetOf(l,section.id)).filter(Boolean);
  let extra=0;
  return visitorGates.map(to=>{
    const line=plan.tour;
    const extraIndex=to===previous||to===next?-1:extra++;
    const oldGate=plan.extraGates[extraIndex];
    const k=oldGate?line.findIndex(p=>dist(p,oldGate)<.00001):to===previous?0:to===next?line.length-1:Math.round((.26+.29*extraIndex)*(line.length-1));
    const p=line[k],inward=line[k===line.length-1?k-1:k+1];
    return {to,x:p.x,z:p.z,a:oldGate?.a??angle(p,inward),label:sections.find(s=>s.id===to).name};
  });
}
function entryHall(g,atlas,venue,sections,links){
  const sea=venue.type==='aquarium',biome=sea?'ocean':'plain',row=sea?27:31,sz=sea?54:60,sx=sea?39:51;
  const scene=buildWildlifeVenue(venue.type,g,atlas,venue);
  const first=sections[1].id;
  const ends=[{x:0,z:-row*1.52,a:Math.PI},{x:-3.7,z:row*1.52,a:0},{x:3.7,z:row*1.52,a:0},
    {x:-sx+4,z:row*.5,a:Math.PI/2},{x:sx-4,z:-row*.5,a:-Math.PI/2}];
  scene.gates=links.map(l=>targetOf(l,'entry')).filter(Boolean).map((to,i)=>{
    const p=ends[i],label=sections.find(s=>s.id===to).name;
    // Physically empty path intersections connect the original two six-gallery loops.
    if(i===0){
      const f=basis(p,{x:p.x,z:p.z+1});arch(g,atlas,f,label,sea,biome,true);
    }else{
      const f=basis(p,{x:p.x,z:p.z-1}),u=i===1?2.4:-2.4;
      publicSign(g,atlas,f,label,'CONNECTING WALK',sea,settings(biome)[3],u,0,sea?3.01:2.13,3.2);
      if(sea){for(const dx of [-1.12,1.12]){const q=f.at(u+dx,0);g.box(q.x,7.32,q.z,.040,7.38,.040,'#688381');}}
    }
    return {...p,to,label};
  });
  if(sea){aquariumWalk(scene);return scene}
  const [a,b,c,d,e,f]=scene.nodes;
  const far=scene.gates.find(gate=>gate.to===first);
  scene.tour=[{...scene.spawn,name:'Main entrance'},a,b,d,c,e,f,{x:0,z:far.z+2.0}, {...far,name:far.label}].map(p=>({x:p.x,z:p.z,...(p.name||p.zone?{name:p.name||p.zone}:{})}));
  const xs=[-sx+4,0,sx-4],zs=[row*1.52,row*.5,-row*.5,-row*1.52];
  scene.walkPaths=xs.map(x=>{
    const extra=x===0?[scene.spawn.z,...scene.nodes.map(n=>n.z)]:[];
    return [...new Set([...zs,...extra])].sort((a,b)=>b-a).map(z=>({x,z}));
  });
  for(const z of zs){const extra=scene.gates.filter(p=>p.z===z).map(p=>p.x);
    scene.walkPaths.push([...new Set([...xs,...extra])].sort((a,b)=>a-b).map(x=>({x,z}))); }
  scene.walkPaths.push(scene.tour);
  for(const n of scene.nodes)scene.walkPaths.push([{x:0,z:n.z},n]);
  scene.landmarks=scene.nodes.map(n=>({name:n.zone,x:n.x,z:n.z}));
  return scene;
}
const groupSize={flamingo:5,pelican:3,macaw:3,sardine:9,reef:6,jelly:4,seahorse:3,nautilus:2,horseshoe:3,penguin:4};
const scaling={giraffe:1.12,rhino:1.13,capybara:1.21,ibex:1.14,macaw:1.19,otter:1.24,gator:1.29,
  horseshoe:1.46,reef:1.09,sardine:1.22,jelly:1.28,turtle:1.23,ray:1.36,hammerhead:1.39,shark:1.46,nautilus:1.42,seahorse:1.41,octopus:1.25};
const showHeight={sardine:1.93,reef:1.95,turtle:1.72,ray:1.29,shark:2.04,hammerhead:2.20,octopus:.40,jelly:1.91,seahorse:1.34,nautilus:1.45,eel:1.08,horseshoe:.74};
function placeGroup(g,kind,f,side,sectionIndex,id){
  const count=groupSize[kind]||2,update=[],y=showHeight[kind]??.10;
  const perch=kind==='macaw',water=y>.40,lightMotion=['flamingo','macaw','penguin','jelly','nautilus','seahorse','horseshoe','octopus','gator','tortoise'].includes(kind);
  for(let i=0;i<count;i++){
    const along=i===0?0:(i%2?1:-1)*(2.05+Math.floor((i-1)/2)*1.31);
    const small=['horseshoe','seahorse','nautilus','octopus'].includes(kind);
    const base=f.at(side*((small?7.35:9.25)+(i%3)*(small?.59:1.15)),along),height=y+(water?(i%3)*.34:0)+(perch?.63:0);
    if(perch)g.tube(base.x,0,base.z,.17,height+.04,'#887453',6);
    const site={x:base.x,z:base.z,y:height,scale:(scaling[kind]||1.07)*(1-(i%3)*.065),rx:lightMotion?0:.83,rz:lightMotion?0:1.12,
      yaw:angle(f.o,{x:base.x+f.fx*2,z:base.z+f.fz*2})+1.28,phase:id*.47+i*1.42+sectionIndex*.21,
      speed:water?.27:.17,bob:water?.12:0};
    const move=placeAnimal(g,kind,site);
    update.push((t,p,interest)=>{
      const amount=interest*(perch?0:small?.74:water?1.6:1.29);
      site.x=base.x-f.fz*side*amount;site.z=base.z+f.fx*side*amount;
      move(t+(perch?.85*interest:0),p);
    });
  }
  return (t,p,interest)=>{for(const move of update)move(t,p,interest);};
}
function chooseSide(plan,f,seed){
  // Prefer the side with a clear habitat footprint beside this path. A parallel
  // shortcut on the opposite bank should never disappear into an enclosure.
  function clearance(side){
    let best=1000;
    for(const u of [9,14,19])for(const v of [-6,0,6]){
      const p=f.at(u*side,v);
      for(const route of plan.paths)for(let j=1;j<route.length;j++){
        const d=segmentDistance(p.x,p.z,route[j-1],route[j]);if(d<best)best=d;
      }
    }
    return best;
  }
  const a=clearance(1),b=clearance(-1);
  return Math.abs(a-b)<.42?(seed%2?1:-1):a>b?1:-1;
}
function featureText(name,section,sea){
  if(/Bridge|Boardwalk|Causeway|Crossing|Pier|Landing|Dock/.test(name))
    return 'From '+name+' the route opens up on both sides. Follow the rail to the far landing for the next section of '+section.name+'.';
  if(/Tunnel|Dome|Vault|Cave|Grotto|Flight|Arch|House|Conservatory/.test(name))
    return 'Walk through '+name+' and look up at the span overhead. The path continues through the opening on the opposite side.';
  if(/Lab|Kitchen|Workshop|Station|Survey|Classroom|Research|Archive|Gauge|Window/.test(name))
    return (sea?'An aquarist':'A keeper')+' opens the viewing station at '+name+'. The public viewing window looks across the workbench; the service area runs behind the glass.';
  return 'The sheltered stop at '+name+' looks out over '+section.name+'. The viewing side opens beside the public path.';
}
function nodeAt(g,p,name,label,message,focus){
  g.node(p.x,p.z,1.32,'exhibit',label);const n=g.nodes.at(-1);
  Object.assign(n,{zone:name,message,focus});p.name=name;return n;
}
function spatialView(list,size){
  const tiles=new Map(),large=[];
  function cell(x,z){return x+','+z}
  for(const face of list){
    const [x,,z]=face.ctr,r=Math.max(...face.pts.map(p=>Math.hypot(p[0]-x,p[2]-z)))+5;
    if(r>size*1.6){large.push(face);continue;}
    const key=cell(Math.floor(x/size),Math.floor(z/size));if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push(face);
  }
  let last='';
  return (p,d,prior)=>{
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size),key=cell(x,z);
    if(key===last)return prior;last=key;
    const reach=Math.ceil(d/size)+2,visible=large.slice();
    for(let j=z-reach;j<=z+reach;j++)for(let i=x-reach;i<=x+reach;i++){
      const found=tiles.get(cell(i,j));if(found)for(const face of found)visible.push(face);}
    return visible;
  };
}
function district(g,atlas,venue,region,sections,index,links){
  const sea=venue.type==='aquarium',pal=settings(region.biome),width=sea?5.6:5.9;
  const degree=links.filter(l=>targetOf(l,region.id)).length;
  const plan=planTrail(region.shape,index,{sea,stretch:1+(index%3)*.025,extraCount:degree-2});
  const gates=localGates(plan,region,index,sections,links);
  const presentations=new Map(),groups=[],people=[],landmarks=[];
  paths(g,plan,region.biome,sea,width);environment(g,plan,region.biome,sea);
  const stations=[];
  for(let k=0;k<11;k++){
    const legIndex=Math.round(k*(plan.legs.length-1)/10),leg=plan.legs[legIndex],mid=Math.min(leg.length-2,Math.max(1,Math.round((leg.length-1)*.50)));
    const p=leg[mid],f=basis(leg[Math.max(0,mid-1)],leg[Math.min(leg.length-1,mid+1)],p);
    stations.push({p,f,side:chooseSide(plan,f,k+index),legIndex});
  }
  reserveTrails(g,plan,width,stations.map(s=>({...s.p,r:width+.43})));
  for(const [k,{p,f,side}] of stations.entries()){
    if(k%2===0){
      const [name,kind]=region.animals[k/2],[plural,y,observation]=speciesGuide[kind];
      habitat(g,atlas,f,kind,side,region.biome,sea,k+index);
      publicSign(g,atlas,f,name,sea?'ANIMAL VIEWING':'HABITAT LOOKOUT',sea,pal[3],side*5.25,-7.2,2.10,4.32);
      const small=['horseshoe','seahorse','nautilus','octopus'].includes(kind),target=f.at(side*(small?7.1:9.35),.40);
      const n=nodeAt(g,p,name,'Watch the '+plural+' · '+name,observation,{...target,y:kind==='horseshoe'?.99:y});
      const cue={since:-Infinity,move:placeGroup(g,kind,f,side,index,k),p};
      groups.push(cue);presentations.set(n,cue);
    }else{
      const name=region.features[(k-1)/2];pavilion(g,atlas,f,name,region.biome,sea,k);attractionDetails(g,f,name,region.biome,sea,people);
      if(sea)galleryFeature(g,atlas,f,region.biome,region.id,k);
      if(sea&&/Ocean Tunnel|Kelp Vault|Mangrove Root Tunnel|Glass Arch/.test(name)){
        const high=region.biome==='ocean'?'ray':'sardine';
        for(let i=0;i<3;i++){
          const spot=f.at(i-1,2.0*i-2),site={...spot,y:5.85+.18*i,scale:high==='ray'?1.03:1.45,rx:1.44,rz:2.35,speed:.22,phase:k+i*.91,bob:.12};
          people.push(placeAnimal(g,high,site));
        }
      }
      const target=f.at(3.6,2.1);
      nodeAt(g,p,name,'Explore '+name,featureText(name,region,sea),{...target,y:2.05});
    }
    landmarks.push({x:p.x,z:p.z,name:p.name});
    if(k%3===0){const seat=f.at(-side*2.26,5);people.push(guest(g,seat.x,seat.z,['#ac805a','#718a8c','#76865f'][(k+index)%3],k+index));}
  }
  // Architectural rhythms continue between the named destinations. Cast,
  // habitat furniture, terrain and lighting all share the physical trail.
  for(const [j,walk] of plan.paths.entries()){
    for(let i=1;i<walk.length;i++){
      const a=walk[i-1],b=walk[i],f=basis(a,b,{x:(a.x+b.x)/2,z:(a.z+b.z)/2});
      if(stations.some(s=>dist(s.p,f.o)<15)||gates.some(s=>dist(s,f.o)<7))continue;
      for(const sign of [-1,1]){
        const p=f.at(sign*7.65,0);
        const crosses=plan.paths.some((path,idx)=>idx!==j&&path.some((v,k)=>k&&segmentDistance(p.x,p.z,path[k-1],v)<width+1));
        if(crosses)continue;
        if(sea)galleryCorridor(g,atlas,walk,i,sign,width-(j?1.1:0),region.biome,index+j+(sign>0?2:0));
        else trailEdge(g,f,sign,region.biome,i+j*5+(sign>0?2:0),(i+index)%3===0);
      }
    }
  }
  for(const gate of gates){
    // A gate is an opening with clear, walkable ground on both sides.
    const forward={x:gate.x+Math.sin(gate.a),z:gate.z-Math.cos(gate.a)},f=basis(gate,forward);
    arch(g,atlas,f,gate.label,sea,region.biome,true);
  }
  const first=plan.tour[0],last=plan.tour.at(-1);
  first.name=region.name+' entrance';last.name=region.name+' exit';
  for(const move of people)move(0);
  const faceView=spatialView(g.faces,24),wallView=spatialView(g.walls,24);
  const scene={...g,sky:sea?'aquarium':'zoo',viewDistance:sea?55:63,panorama:panorama(atlas,region.biome,sea),
    bounds:plan.bounds,walkPaths:plan.paths,tour:plan.tour,gates,landmarks,spawn:{...first,a:angle(first,plan.tour[1])},
    present(n,t){const cue=presentations.get(n);if(cue&&Number.isFinite(t))cue.since=t;return n.message;},
    animate(t,p){
      for(const cue of groups){
        if(p&&dist(cue.p,p)>48)continue;
        const dt=t-cue.since,interest=dt>=0&&dt<14?Math.min(1,dt*.50,(14-dt)*.32):0;
        cue.move(t,p,interest);
      }
      for(const update of people)update(t,p);
      if(p){scene.faces=faceView(p,scene.viewDistance,scene.faces);scene.walls=wallView(p,scene.viewDistance,scene.walls);}
    }};
  return scene;
}
export function wildlifeCampus(venue){
  const sea=venue.type==='aquarium',regions=regionList(sea);
  const sections=[{id:'entry',name:sea?'Ocean Welcome Hall':'Reserve Welcome Court',level:sea?'Shore promenade':'Park entrance'},...regions];
  const links=sections.slice(1).map((_,i)=>relate(sections,i,i+1));
  for(const [a,b] of [[0,3],[0,6],[0,9],[0,11],[2,5],[4,8],[7,10]])links.push(relate(sections,a,b));
  sections.forEach((s,i)=>{s.build=(g,atlas,site=venue)=>i?district(g,atlas,site,s,sections,i,links):entryHall(g,atlas,site,sections,links);});
  return {sections,links};
}
