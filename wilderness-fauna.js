import {faunaRig,poseFauna} from './wilderness-fauna-rig.js';
import field from './studio-field.js';
import {faunaSpecies,bySpecies} from './wilderness-fauna-catalog.js';
export {faunaSpecies};
const meshes=new WeakMap();
let portraits=null,loading=null;
// The city pays no download cost for the close-up collection. Keep rendering
// the regular animal if a connection drops.
export function preparePortraits(){
  if(!loading)loading=import('./studio-field-portraits.js')
    .then(module=>(portraits=module.default))
    .catch(()=>null);
  return loading;
}
const tau=Math.PI*2,tileSize=72,maxRange=117,maxActors=19,waterY=-.62;
const key=(x,z)=>x+','+z;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const isWater=t=>t==='saltwater'||t==='freshwater';
function hash(a,b,c=0){
  let v=Math.imul(a+11,1597334677)^Math.imul(b-73,-2048144777)^Math.imul(c+353,1269571539);
  v=Math.imul(v^(v>>>16),-2048144789);return ((v^(v>>>13))>>>0)/4294967296;
}
function deterministic(s){return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function detailLevel(lod){return lod===undefined||lod===true||lod===0||lod==='near'||lod==='high';}
export function animalTriangles(animal,time,lod,emit,smooth=false,contact){
  if(!animal||!Object.hasOwn(bySpecies,animal.species)||typeof emit!=='function')return 0;
  const id=animal.species==='whiteTailedDeer'&&animal.antlers===false?'doe':animal.species;
  const source=lod==='portrait'?(portraits?.[id+'Focus']||field[id]):field[id+(detailLevel(lod)?'':'Far')];
  if(!meshes.has(source))meshes.set(source,faunaRig(source));
  const rig=meshes.get(source);
  const n=poseFauna(rig,animal,time,emit,smooth);
  if(contact)contact(animal,rig);
  return n;
}
function naturalMap(world){
  const roads=new Map(),objects=new Map(),step=96;
  function index(map,x0,z0,x1,z1,item){
    for(let i=Math.floor(x0/step);i<=Math.floor(x1/step);i++)for(let j=Math.floor(z0/step);j<=Math.floor(z1/step);j++){
      const k=key(i,j);if(!map.has(k))map.set(k,[]);map.get(k).push(item);}
  }
  for(const r of world.roads||[]){const margin=(r.w||8)/2+11;
    index(roads,Math.min(r.x1,r.x2)-margin,Math.min(r.z1,r.z2)-margin,Math.max(r.x1,r.x2)+margin,Math.max(r.z1,r.z2)+margin,r);}
  for(const raw of [...(world.blocks||[]),...(world.solids||[])]){
    const ob={x:raw.x,z:raw.z,r:raw.r,w:(raw.w||0)/2,d:(raw.d||0)/2,c:Math.cos(raw.a||0),s:Math.sin(raw.a||0)};
    const radius=(ob.r||Math.hypot(ob.w,ob.d))+3;index(objects,ob.x-radius,ob.z-radius,ob.x+radius,ob.z+radius,ob);
  }
  const elevation=(x,z)=>world.landHeightAt?.(x,z)??world.heightAt?.(x,z)??0;
  function habitat(x,z,cover){
    if(cover==='water'){const b=world.bounds,u=(x-b.minX)/(b.maxX-b.minX),v=(z-b.minZ)/(b.maxZ-b.minZ);
      return v>.726||v<.15||u<.235||u>.721?'saltwater':'freshwater';}
    if(cover==='sand')return 'coast';
    if(['grass','forest','marsh'].includes(cover)&&z>world.bounds.minZ+.77*(world.bounds.maxZ-world.bounds.minZ))return 'coast';
    if(cover==='marsh')return 'marsh';
    if(cover==='farmland'||cover==='grass')return 'prairie';
    if(cover==='forest')return elevation(x,z)>75?'ridge':z<0?'pine':'woodland';
    return '';
  }
  function footing(x,z,rad){
    // A centre sample alone allows a mammal to stand sideways on a cliff.
    // Sample both axes of its footprint, including sharp ridges and ditches.
    const d=Math.max(.32,rad),centre=elevation(x,z);
    const a=elevation(x-d,z)-centre,b=elevation(x+d,z)-centre;
    const c=elevation(x,z-d)-centre,e=elevation(x,z+d)-centre;
    return (b-a)**2+(e-c)**2<(1.39*d)**2&&Math.max(Math.abs(a+b),Math.abs(c+e))<.43*d;
  }
  function checked(x,z,rad=1,medium=null,landed=false){
    const bounds=world.bounds;
    if(!bounds||x<bounds.minX+rad||x>bounds.maxX-rad||z<bounds.minZ+rad||z>bounds.maxZ-rad)return '';
    const cover=world.terrain?.(x,z)??world.ground?.(x,z);
    const h=habitat(x,z,cover);
    if(!h||medium!==null&&isWater(h)!==medium)return '';
    if(world.venueReserved?.(x,z,rad+3)||world.oceanHotel?.reserved?.(x,z,rad+2)||world.keyLento?.isReserved?.(x,z,rad+2))return '';
    const cell=key(Math.floor(x/step),Math.floor(z/step));
    for(const r of roads.get(cell)||[]){
      const vx=r.x2-r.x1,vz=r.z2-r.z1,t=clamp(((x-r.x1)*vx+(z-r.z1)*vz)/(vx*vx+vz*vz||1),0,1);
      if(Math.hypot(x-r.x1-t*vx,z-r.z1-t*vz)<(r.w||8)/2+5+rad)return '';}
    if(world.surface?.(x,z)==='paved')return '';
    for(const b of objects.get(cell)||[]){const dx=x-b.x,dz=z-b.z,pad=rad+.22;
      if(b.r?dx*dx+dz*dz<(b.r+pad)**2:Math.hypot(Math.max(0,Math.abs(dx*b.c+dz*b.s)-b.w),Math.max(0,Math.abs(dz*b.c-dx*b.s)-b.d))<pad)return '';}
    if(!isWater(h)){
      if(landed&&!footing(x,z,rad))return '';
      if(world.visitScenerySolids?.(x-rad,z-rad,x+rad,z+rad,o=>Math.hypot(x-o.x,z-o.z)<rad+(o.r||.35)))return '';
    }else if(world.ground?.(x,z)==='land')return '';
    return h;
  }
  return {elevation,habitat:(x,z)=>habitat(x,z,world.terrain?.(x,z)??world.ground?.(x,z)),checked};
}
const trailHabitat={alpine:'ridge',pine:'pine',woodland:'woodland',wetland:'marsh',coastal:'coast'};
const displays={
  alpine:['whiteTailedDeer','baldEagle','bobcat','floridaBlackBear','easternGraySquirrel','turkeyVulture','gopherTortoise','coyote','redCockadedWoodpecker','broadHeadedSkink','easternDiamondback'],
  pine:['whiteTailedDeer','scrubJay','gopherTortoise','grayFox','redCockadedWoodpecker','wildBoar','easternGraySquirrel','nineBandedArmadillo','easternDiamondback','monarch','floridaPanther'],
  woodland:['floridaBlackBear','scrubJay','bobcat','easternBoxTurtle','barredOwl','raccoon','virginiaOpossum','broadHeadedSkink','grayFox','floridaPanther','zebraLongwing','eveningBat'],
  wetland:['roseateSpoonbill','greatBlueHeron','americanAlligator','whiteIbis','northAmericanRiverOtter','sandhillCrane','floridaSoftshell','woodStork','anhinga','marshRabbit','pigFrog','southernLeopardFrog','beltedKingfisher','greatEgret'],
  coastal:['brownPelican','osprey','whiteIbis','americanCrocodile','roseateSpoonbill','raccoon','greenAnole','monarch','beltedKingfisher','zebraLongwing','greatEgret']
};
const wildlifeByHabitat={};
for(const s of faunaSpecies)for(const habitat of s.habitats)(wildlifeByHabitat[habitat]??=[]).push(s);
function trailMarkers(trails){
  const marks=[];
  for(const [trailIndex,t] of trails.entries()){
    if(!displays[t.biome]||t.points?.length<2)continue;
    const pts=t.points,lens=[0];for(let k=1;k<pts.length;k++)lens.push(lens[k-1]+distance(pts[k-1],pts[k]));
    const choices=displays[t.biome],length=lens.at(-1),gaps=Math.max(choices.length,Math.floor(length/54));
    let leg=1;
    for(let i=0;i<gaps;i++){
      const d=i===0?Math.min(length*.10,12):i===1?Math.min(length*.17,34):length*(i-.2)/(gaps-.52);
      while(leg<pts.length-1&&lens[leg]<d)leg++;
      const p=pts[leg-1],q=pts[leg],len=distance(p,q)||1,f=clamp((d-lens[leg-1])/len,0,1),dx=(q.x-p.x)/len,dz=(q.z-p.z)/len;
      const sign=i%2?1:-1,offset=i===0?7.7:9+hash(i,trailIndex)*5.5;
      const x=p.x+(q.x-p.x)*f+dz*sign*offset,z=p.z+(q.z-p.z)*f-dx*sign*offset;
      marks.push({x,z,dx,dz,trail:t.id,biome:trailHabitat[t.biome],species:choices[i%choices.length],seed:Math.floor(hash(i,trailIndex,800)*4294967295),index:i});
    }
  }return marks;
}
function chooseGait(s,wet,day,index){
  if(s.gait==='swimmer'||wet&&(s.gait==='bank'||s.gait==='wader'))return 'swim';
  if(s.gait==='soarer')return 'soar';
  if(s.gait==='flier'||s.gait==='flutter')return 'fly';
  return index%4===3?'walk':'forage';
}
export function createWildernessFauna(world){
  const disabled=!world?.bounds||world.kind&&world.kind!=='state',map=disabled?null:naturalMap(world),tiles=new Map(),trailGroups=new Map();
  let marks=[],trailSource=null,visible=[],all=[],lastSelection=null,lastAge=0,clock=0,previous=null;
  const waterLevel=(x,z)=>world.waterHeightAt?.(x,z)??waterY;
  function makeGroup(center,s,seed,tag,wet,trail){
    const landed=!['flier','soarer','flutter'].includes(s.gait);
    const random=deterministic(seed),members=[],heading=random()*tau;
    const count=s.group===1?1:2+Math.floor(random()*(s.group-1));
    for(let i=0;i<count;i++){
      let p=null;
      for(let attempt=0;attempt<12;attempt++){
        const spread=i?2.8+random()*3.5:attempt?.9+attempt*.65:0,a=random()*tau;
        const x=center.x+Math.cos(a)*spread,z=center.z+Math.sin(a)*spread;
        const clr=map.checked(x,z,Math.max(.53,s.radius*.70),wet,landed);if(clr){p={x,z};break;}}
      if(!p)continue;
      const phase=random()*tau,scale=.86+random()*.19,initial=chooseGait(s,wet,.40,i);
      const actor={id:tag+':'+i,species:s.id,name:s.name,x:p.x,y:0,z:p.z,a:heading+(random()-.5)*.44,scale,phase,radius:s.radius*scale,
        homeX:p.x,homeZ:p.z,originX:center.x,originZ:center.z,habitat:wet?map.habitat(p.x,p.z):trail?.biome||map.habitat(p.x,p.z),
        behavior:initial,airborne:['fly','soar'].includes(initial),water:wet,trail:trail?.trail||null,group:tag,index:i,
        pitch:0,roll:0,poseTime:0,gaitPhase:0,gaitWeight:0,forageWeight:initial==='forage'?1:0,range:Infinity,antlers:i%3!==1,desire:heading,nextDecision:random()*2+1,
        flight:0,altitude:0,turn:0,stress:0,speed:0,tick:0,seed:seed%7927,age:0};
      actor.altitude=initial==='soar'?13+random()*5.8:initial==='fly'?(s.gait==='flutter'?.53+random()*.51:2.4+random()*1.85):0;
      actor.flight=actor.altitude;actor.y=wet?waterLevel(p.x,p.z):map.elevation(p.x,p.z)+actor.altitude;
      members.push(actor);
    }return members;
  }
  function wildTile(tx,tz){
    const k=key(tx,tz);
    if(tiles.has(k)){const kept=tiles.get(k);tiles.delete(k);tiles.set(k,kept);return kept;}
    const actors=[];
    for(let n=0;n<2;n++){
      if(n&&hash(tx,tz,49)<.58)continue;
      const seed=Math.floor(hash(tx,tz,n*23+96)*4294967295),r=deterministic(seed);
      for(let j=0;j<5;j++){
        const x=(tx+.12+r()*.76)*tileSize,z=(tz+.12+r()*.76)*tileSize,h=map.checked(x,z,.50);
        if(!h)continue;
        const pool=wildlifeByHabitat[h];if(!pool?.length)continue;
        const s=pool[Math.floor(r()*pool.length)],wet=isWater(h);
        if(wet&&!['swimmer','bank'].includes(s.gait)&&s.id!=='brownPelican'&&s.id!=='anhinga')continue;
        if(!wet&&s.gait==='swimmer')continue;
        const group=makeGroup({x,z},s,seed,'w'+k+':'+n,wet,null);
        if(group.length){actors.push(...group);break;}
      }
    }
    if(tiles.size>=72)tiles.delete(tiles.keys().next().value);
    tiles.set(k,actors);return actors;
  }
  function showGroup(mark){
    const tag='t'+mark.trail+'-'+mark.index;
    if(trailGroups.has(tag)){const kept=trailGroups.get(tag);trailGroups.delete(tag);trailGroups.set(tag,kept);return kept;}
    const s=bySpecies[mark.species];let group=[];
    for(let j=0;j<44;j++){
      const a=hash(mark.seed,j,7)*tau,rad=j===0?0:2+Math.floor(j/4)*2.6,x=mark.x+rad*Math.sin(a),z=mark.z+rad*Math.cos(a);
      const h=map.checked(x,z,Math.max(.53,s.radius*.70),false);
      if(!h)continue;
      group=makeGroup({x,z},s,mark.seed,tag,false,mark);if(group.length)break;
    }
    if(trailGroups.size>=64)trailGroups.delete(trailGroups.keys().next().value);
    trailGroups.set(tag,group);return group;
  }
  function select(p){
    if(trailSource!==world.trails){trailSource=world.trails;marks=trailMarkers(world.trails||[]);trailGroups.clear();}
    all=[];
    for(const m of marks)if(Math.abs(m.x-p.x)<maxRange+35&&Math.abs(m.z-p.z)<maxRange+35)all.push(...showGroup(m));
    const l=Math.floor((p.x-maxRange)/tileSize),r=Math.floor((p.x+maxRange)/tileSize),n=Math.floor((p.z-maxRange)/tileSize),s=Math.floor((p.z+maxRange)/tileSize);
    for(let i=l;i<=r;i++)for(let j=n;j<=s;j++)all.push(...wildTile(i,j));
    all=all.filter(a=>distance(a,p)<maxRange+24).sort((a,b)=>(distance(a,p)-(a.trail?8:0))-(distance(b,p)-(b.trail?8:0))).slice(0,maxActors+6);
    lastSelection={x:p.x,z:p.z};lastAge=clock;
  }
  function advance(a,s,dt,p,now,day,vehicleSpeed){
    a.range=distance(a,p);if(a.range>maxRange+25)return;
    a.age+=dt;a.poseTime+=dt;
    const air=s.gait==='flier'||s.gait==='soarer'||s.gait==='flutter',wader=s.gait==='wader',fromHome=Math.hypot(a.x-a.homeX,a.z-a.homeZ);
    const runAt=(s.gait==='swimmer'?4:air?4.3:s.gait==='hop'?4.6:s.radius>.55?6.2:2.6)+Math.min(9,vehicleSpeed*.19);
    if(a.range<runAt&&dt>0)a.stress=2.8+(wader?2.7:0);
    else a.stress=Math.max(0,a.stress-dt);
    a.nextDecision-=dt;a.tick-=dt;
    if(a.nextDecision<=0||a.stress>0){
      const wave=Math.sin(a.age*.21+a.phase+a.seed*.13),g=s.gait;
      if(a.stress>0){
        a.behavior='flee';a.desire=Math.atan2(a.x-p.x,a.z-p.z)+(a.index-.6)*.14;
      }else if(air){
        a.behavior=g==='soarer'?'soar':'fly';
        const radial=Math.atan2(a.x-a.originX,a.z-a.originZ);
        a.desire=fromHome>12?Math.atan2(a.homeX-a.x,a.homeZ-a.z):radial+1.62+wave*.27;
      }else if(a.water){a.behavior='swim';a.desire=fromHome>12?Math.atan2(a.homeX-a.x,a.homeZ-a.z):a.a+.42*wave;}
      else if(fromHome>(wader?8:12)){a.behavior='walk';a.desire=Math.atan2(a.homeX-a.x,a.homeZ-a.z);}
      else{
        const choice=(Math.floor(a.age/(3.9+Math.abs(Math.sin(a.phase))*2.2))+Math.floor(a.phase)+a.index)%7;
        const midday=day>.36&&day<.66,crepuscular=['floridaPanther','grayFox','virginiaOpossum','raccoon','bobcat'].includes(s.id);
        a.behavior=midday&&crepuscular&&choice>2?'rest':choice<3?'forage':choice<5?'walk':'rest';a.desire=a.a+.77*wave;
      }
      a.nextDecision=.80+(.50+.46*wave);
    }
    const fast=a.behavior==='flee',moving=a.behavior==='walk'||a.behavior==='swim'||a.behavior==='fly'||a.behavior==='soar';
    let speed=fast?s.speed*(air?1.65:wader?4.1:2.5):moving?s.speed:a.behavior==='forage'?s.speed*.075:0;
    if(air&&s.id==='eveningBat'&&day>.30&&day<.70)speed*=.74;
    a.airborne=air||wader&&(fast||a.flight>.15);
    if(wader){const flightTarget=fast?2.15+.38*Math.sin(a.phase):0;a.flight+=clamp(flightTarget-a.flight,-dt*1.12,dt*1.89);}
    const desiredTurn=wrap(a.desire-a.a),maxTurn=(fast?3.2:air?1.35:1.65)*dt;
    const turn=clamp(desiredTurn,-maxTurn,maxTurn);a.a=wrap(a.a+turn);
    a.speed+=(speed-a.speed)*Math.min(1,dt*(fast?4.2:2.25));
    const dx=Math.sin(a.a)*a.speed*dt,dz=Math.cos(a.a)*a.speed*dt;
    let walked=0;
    if(dt>0&&a.speed>.005){
      // Inspect enough of the next step to turn before a tree, cliff, bank or road edge.
      const probe=Math.max(.53,a.radius*.75),advance=Math.max(dt,.25),nx=a.x+Math.sin(a.a)*a.speed*advance,nz=a.z+Math.cos(a.a)*a.speed*advance;
      if(a.tick<=0||a.cachedSafe===undefined){
        a.tick=.115;a.cachedSafe=Boolean(map.checked(nx,nz,probe,a.water,!air));
        if(a.cachedSafe&&!a.water&&Math.abs(map.elevation(nx,nz)-map.elevation(a.x,a.z))>Math.max(.34,a.speed*advance*.61))a.cachedSafe=false;
      }
      if(a.cachedSafe&&map.checked(a.x+dx,a.z+dz,probe,a.water,!air)){a.x+=dx;a.z+=dz;walked=Math.hypot(dx,dz);}
      else{a.desire=wrap(a.a+((a.index+a.seed)%2?1:-1)*1.89);a.a=wrap(a.a+((a.index+a.seed)%2?1:-1)*2.5*dt);a.speed*=.75;a.nextDecision=.40;}
    }
    // Advance the stride by movement actually accepted by the terrain. Feet
    // settle when a grazing animal stops or a hidden obstacle blocks its path.
    const normalized=dt>0?walked/(dt*s.speed):0;
    a.gaitPhase+=walked/(s.speed*a.scale);
    a.gaitWeight+=(Math.min(1.65,normalized)-a.gaitWeight)*(1-Math.exp(-5.5*dt));
    a.forageWeight+=((a.behavior==='forage'?1:0)-a.forageWeight)*(1-Math.exp(-3.4*dt));
    const headingX=Math.sin(a.a),headingZ=Math.cos(a.a),ground=map.elevation(a.x,a.z);
    if(a.water&&(!wader||a.flight<.05)){
      const t=a.age*.89+a.phase,base=waterLevel(a.x,a.z);
      const offset=s.id==='bottlenoseDolphin'?-.13+.48*Math.max(0,Math.sin(t))**5:s.id==='floridaManatee'?-.17+.11*Math.sin(t*.45):
        s.id==='brownPelican'?-.38+.033*Math.sin(t):s.id==='anhinga'?-.37+.03*Math.sin(t):s.id==='northAmericanRiverOtter'?-.25+.035*Math.sin(t):s.id==='americanAlligator'||s.id==='americanCrocodile'?-.20:
        s.id==='floridaSoftshell'||s.id==='loggerheadTurtle'?-.085+.07*Math.sin(t):s.id==='spottedEagleRay'?-.027+.057*Math.sin(t):-.04+.12*Math.sin(t*.96);
      a.y=base+offset;a.pitch=s.id==='bottlenoseDolphin'?-.22*Math.cos(t)*Math.max(0,Math.sin(t))**3:.035*Math.sin(t);a.roll=.05*Math.sin(t*.76);
    }else if(a.airborne){
      const height=air?a.altitude:a.flight;
      const bob=s.gait==='flutter'?.18:s.gait==='soarer'?.53:wader?.08:.18;
      a.y=(a.water?waterLevel(a.x,a.z):ground)+height+bob*Math.sin(a.age*(s.gait==='flutter'?1.89:.92)+a.phase)*(air?1:Math.min(1,a.flight));
      a.roll=clamp(desiredTurn*.20,-.38,.38);a.pitch=.025*Math.sin(a.phase+a.age);
    }else{
      const reach=Math.max(.14,a.radius*.68);
      const ahead=map.elevation(a.x+headingX*reach,a.z+headingZ*reach),back=map.elevation(a.x-headingX*reach,a.z-headingZ*reach);
      const right=map.elevation(a.x+headingZ*reach,a.z-headingX*reach),left=map.elevation(a.x-headingZ*reach,a.z+headingX*reach);
      a.pitch=-Math.atan2(ahead-back,2*reach);a.roll=Math.atan2(right-left,2*reach);
      const hop=s.gait==='hop'&&(fast||moving)?Math.max(0,Math.sin((a.gaitPhase+a.phase)*5.6))*.18*a.scale:0;
      a.y=ground+.012+hop;
    }
  }
  return {update(dt,p,time=0,day=.45){
    if(disabled||!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return [];
    dt=clamp(Number.isFinite(dt)?dt:0,0,.30);clock+=dt;
    const jump=previous?distance(previous,p):0,vehicleSpeed=dt>0&&jump<30?jump/dt:0;previous={x:p.x,z:p.z};
    if(!lastSelection||distance(p,lastSelection)>9||clock-lastAge>2.5||trailSource!==world.trails)select(p);
    for(const a of all)advance(a,bySpecies[a.species],dt,p,time,day,vehicleSpeed);
    visible=all.filter(a=>a.range<=maxRange&&(a.species!=='eveningBat'||day<.29||day>.71)).sort((a,b)=>a.range-b.range).slice(0,maxActors);
    if(!loading&&visible[0]?.range<38)preparePortraits();
    return visible;
  },get animals(){return visible;},get markers(){if(!marks.length&&world.trails)marks=trailMarkers(world.trails);return marks;},habitatAt(x,z){return map?.checked(x,z,.45)||'';},
  dispose(){tiles.clear();trailGroups.clear();all=[];visible=[];lastSelection=null;}};
}
