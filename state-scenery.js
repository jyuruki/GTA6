import {summits} from './state-mountains.js';
import {rootPlate,groundPlant} from './root-slope.js';
import {broadleafCrown,sabalCrown,baldCypress,vegetationDetail} from './wilderness-plants.js';
// Each tile owns the same trees for collision, close geometry and distant crowns.
// Deterministic generation lets a driver cross the whole state with bounded memory.
const sandstone=summits.find(s=>s.id==='red-bluff');
const size=192,tau=2*Math.PI;
function hash(x,z){
  let h=Math.imul(x+32087,1597334677)^Math.imul(z-10879,3812015801);
  h=Math.imul(h^(h>>>16),2246822507);return ((h^(h>>>13))>>>0)/4294967296;
}
const greens={
 pine:['#3e6251','#4d7151','#597955','#426649'],
 cypress:['#566d48','#617a51','#506e51','#617e61'],
 mangrove:['#466e54','#59784b','#658453','#4a7354'],
 hardwood:['#5d7d4f','#6a8553','#507557','#577b48']
};
function crown(g,t,lod){
  if(g.plant?.(t))return;
  if(t.kind==='sabal'){sabalCrown(g,t,lod);return;}
  const {x,z,h,kind,variant}=t,y=t.baseY-(t.buried||0),color=greens[kind][variant];
  const sides=lod?4:5,a=t.phase;
  function ring(yy,rad,dx=0,dz=0){
    return Array.from({length:sides},(_,i)=>[x+dx+Math.cos(a+tau*i/sides)*rad,y+yy,z+dz+Math.sin(a+tau*i/sides)*rad]);
  }
  function canopy(level,radius,tip,shift=0){
    const edge=ring(h*level,radius),top=[x+shift,y+h*tip,z+shift*.4];
    for(let i=0;i<sides;i++)g.tri(edge[(i+1)%sides],edge[i],top,color);
    if(!lod){
      const bottom=[x,y+h*level-radius*.26,z];
      for(let i=0;i<sides;i++)g.tri(edge[i],edge[(i+1)%sides],bottom,color);
    }
  }
  const trunkHeight=kind==='cypress'?.93:kind==='pine'?.76:.84;
  if(lod){
    // Crossed strips retain the trunk silhouette in both viewing axes.
    const r=t.r,top=y+h*trunkHeight;
    g.quad([x-r,y,z],[x-r*.5,top,z],[x+r*.5,top,z],[x+r,y,z],'#765f48');
    g.quad([x,y,z-r],[x,top,z-r*.5],[x,top,z+r*.5],[x,y,z+r],'#806b54');
  }else{
    const base=ring(0,t.r),upper=ring(h*trunkHeight,t.r*.44);
    for(let i=0;i<sides;i++){const next=(i+1)%sides;g.quad(base[i],upper[i],upper[next],base[next],kind==='cypress'?'#807764':'#725f4e');}
  }
  if(kind==='hardwood'||kind==='mangrove'){broadleafCrown(g,t,lod);return;}
  if(kind==='cypress'&&!lod){
    const toe=ring(-.06,t.r*2.4),bark=ring(h*.24,t.r*.85);
    for(let i=0;i<sides;i++){const n=(i+1)%sides;g.quad(toe[i],bark[i],bark[n],toe[n],'#867961');}
  }
  if(kind==='cypress'){baldCypress(g,t,lod);return;}
  if(kind==='pine'){
    const slash=kind==='pine'&&variant===1,w=h*(slash?.34:kind==='pine'?.24:.19);
    if(lod){
      canopy(slash?.63:.43,w,slash?.85:.88,.12);canopy(slash?.81:.65,w*(slash?.67:.76),1,.22);
    }else{
      // Whorls overlap in the middle but separate at irregular drooping tips.
      // Different tiers expose patches of bark rather than a single conical edge.
      const shades=greens[kind],phase=t.phase;
      for(let tier=0;tier<3;tier++){
        const level=h*((slash?.58:.32)+tier*(slash?.105:.19)),reach=w*(1-tier*.19),count=tier===2?4:5;
        const hub=[x+.10*tier,y+level+h*.21,z+.035*tier];
        const underside=[x,y+level+h*.032,z];
        for(let j=0;j<count;j++){
          const angle=phase+tier*1.76+j*tau/count,dx=Math.cos(angle),dz=Math.sin(angle);
          const vary=.84+.18*Math.sin(phase+j*6.85+tier*3.34),r=reach*vary;
          const branch=(run,side,rise)=>[x+dx*run-dz*side,y+level+rise,z+dz*run+dx*side];
          const tip=branch(r,0,-h*(.010+.018*Math.sin(angle*2+phase)));
          const left=branch(r*.64,-r*.42,h*.054),right=branch(r*.58,r*.4,h*.041);
          const tint=shades[(variant+j+tier)%4];
          g.tri(hub,right,tip,tint);g.tri(hub,tip,left,color);
          g.tri(underside,left,tip,shades[0]);g.tri(underside,tip,right,shades[0]);
        }
      }
      canopy(.866,w*.24,1.02,.32);
    }
  }
}
export function createStateScenery({terrain,landHeightAt,clearSite,scaleX,scaleZ,mapCoverAt}){
  const tiles=new Map();
  function habitat(x,z){
    const u=x/scaleX+310,v=z/scaleZ+425;
    const cover=terrain(x,z);
    if(cover==='water'||cover==='city'||cover==='sand')return null;
    const mapped=mapCoverAt(u,v);
    if(mapped==='farmland')return null;
    if(mapped==='forest')return v<320?'pine':'hardwood';
    if(mapped==='marsh')return v>648?'mangrove':'cypress';
    if(v>652)return 'mangrove';
    if(v>515&&u>191&&u<407)return 'cypress';
    if((v<259&&u>193&&u<443)||(u>187&&u<247&&v<374)||(u>389&&u<438&&v>239&&v<310))return 'pine';
    if(v>296&&v<422&&u>242&&u<348)return 'cypress';
    return 'hardwood';
  }
  function forestTile(tx,tz){
    const key=tx+','+tz;
    if(tiles.has(key))return tiles.get(key);
    const trees=[],plants=[],rocks=[],count=11,step=size/count;
    for(let j=0;j<count;j++)for(let i=0;i<count;i++){
      const ix=tx*count+i,iz=tz*count+j;
      const x=(ix+.14+hash(ix,iz)*.72)*step,z=(iz+.14+hash(iz,ix+9)*.72)*step;
      const kind=habitat(x,z);
      if(!kind)continue;
      const patch=(1+Math.sin(x*.0054+Math.sin(z*.003))*Math.cos(z*.0051))*.5;
      const y=landHeightAt(x,z),high=Math.max(0,Math.min(1,(y-390)/235));
      const density=(kind==='hardwood'?.13+.38*patch:kind==='mangrove'?.49+.40*patch:kind==='pine'?.58+.34*patch:.48+.40*patch)*(1-high*high);
      const details=hash(ix+43,iz+57);
      if(details<(high>.52?.71:.46+.16*patch)){
        const px=x+(hash(ix-11,iz+41)-.5)*12,pz=z+(hash(ix+13,iz-49)-.5)*12;
        const type=high>.55?(details<.27?'rock':'heath'):kind==='mangrove'?(details<.26?'palmetto':'reed'):kind==='cypress'?(details<.26?'reed':'knees'):kind==='pine'?(details<.20?'fern':details<.34?'grass':'rock'):(details<.29?'palmetto':'fern');
        const plantSize=type==='rock'?1+high*2.8+details*2.6:1.3+details*3.04;
        if(clearSite(px,pz,type==='rock'?plantSize:1.1)){
          const plant={x:px,z:pz,y:landHeightAt(px,pz),kind:type,a:details*16,size:plantSize};
          if(type==='rock'){
            const slope=rootPlate(landHeightAt,px,pz,plant.y,plantSize);
            if(slope<1.28){
              plant.fall=slope;
              plant.red=(px/scaleX+310-sandstone.u)**2+(pz/scaleZ+425-sandstone.v)**2<18**2;
              plants.push(plant);
              rocks.push({x:px,z:pz,r:plantSize*.81,h:plantSize*.67,baseY:plant.y,kind:'rock'});
            }
          }else if(groundPlant(landHeightAt,plant))plants.push(plant);
        }
      }
      // Group shorter undergrowth in hummocks, leaving the walking corridor
      // and water channel edges clear. Keep the remote tree tile lightweight.
      if(details<.72&&high<.72){
        for(let n=0;n<3;n++){
          const th=hash(ix+n*59,iz-17)*tau;
          const px=x+Math.cos(th)*(4.4+n*2),pz=z+Math.sin(th)*(4.4+n*2);
          const type=kind==='cypress'||kind==='mangrove'?'reed':n===1?'fern':'grass';
          if(!clearSite(px,pz,.9))continue;
          const p=groundPlant(landHeightAt,{x:px,z:pz,y:landHeightAt(px,pz),kind:type,a:th,size:1.5+1.85*hash(iz+n*3,ix-71)});
          if(p)plants.push(p);
        }
      }
      if(hash(ix+617,iz-41)>=density||!clearSite(x,z,2.5))continue;
      const roll=hash(ix-70,iz+230);
      const mix=hash(ix+213,iz+61);
      const species=kind==='pine'&&mix<.14&&high<.5?'hardwood':kind==='cypress'&&mix<.14?'hardwood'
        :kind==='mangrove'&&mix<.23?'sabal':kind==='mangrove'&&mix>.88?'hardwood':kind;
      const h=(species==='pine'?9+roll*19:species==='mangrove'?3.4+roll*7:species==='cypress'?8+roll*16:species==='sabal'?6+roll*7:8+roll*13)*(1-.59*high);
      const slope=rootPlate(landHeightAt,x,z,y,Math.max(1,h*.086));
      if(slope>(species==='pine'?1.19:.82))continue;
      const buried=h*.032*Math.min(1,slope);
      trees.push({x,z,r:.14+h*.015,h,baseY:y,buried,kind:species,variant:Math.floor(hash(iz+12,ix)*4),phase:roll*tau});
    }
    const tile={trees,plants,solids:trees.concat(rocks)};tiles.set(key,tile);
    if(tiles.size>192)tiles.delete(tiles.keys().next().value);
    return tile;
  }
  function visitScenerySolids(x0,z0,x1,z1,visit){
    const reach=11;
    for(let i=Math.floor((x0-reach)/size);i<=Math.floor((x1+reach)/size);i++)
      for(let j=Math.floor((z0-reach)/size);j<=Math.floor((z1+reach)/size);j++)
        for(const tree of forestTile(i,j).solids){
          if(tree.x+tree.r>=x0&&tree.x-tree.r<=x1&&tree.z+tree.r>=z0&&tree.z-tree.r<=z1&&visit(tree))return true;
        }
    return false;
  }
  // Use the same deterministic forest tiles for ground cover, including
  // the smaller beds that a person can walk through.
  function visitSceneryRoots(x0,z0,x1,z1,visit){
    for(let i=Math.floor((x0-7)/size);i<=Math.floor((x1+7)/size);i++)
      for(let j=Math.floor((z0-7)/size);j<=Math.floor((z1+7)/size);j++){
        const {trees,plants}=forestTile(i,j);
        for(const set of [trees,plants])for(const p of set){
          if(p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1)visit(p);
        }
      }
  }
  function drawSceneryTile(g,tx,tz,lod){
    const {trees,plants}=forestTile(tx,tz);
    for(const tree of trees)crown(g,tree,lod);
    for(const plant of plants)vegetationDetail(g,plant,lod);
  }
  return {sceneryTileSize:size,drawSceneryTile,visitScenerySolids,visitSceneryRoots,habitat,crown};
}

// GPU/Canvas caches build nearest tiles first. A teleport disposes the old
// neighbourhood before allocating for the next town. One view can never retain
// more than the fixed square around the current camera.
export function createSceneryStream(world,build,release,radius){
  if(!world.drawSceneryTile)return null;
  const cache=new Map();let pending=[],cx=Infinity,cz=Infinity,revision=world.roadProps?.revision;
  function update(x,z){
    if(world.roadProps?.revision!==revision){
      revision=world.roadProps.revision;
      for(const tile of cache.values()){
        const version=world.roadProps.tileRevision(tile.key);if(tile.version===version)continue;
        release(tile.value);tile.value=build(tile.x,tile.z,tile.lod);tile.version=version;
      }
    }
    const tx=Math.floor(x/world.sceneryTileSize),tz=Math.floor(z/world.sceneryTileSize);
    if(tx!==cx||tz!==cz){
      cx=tx;cz=tz;pending=[];
      for(const [key,q] of cache){
        const d=Math.hypot(q.x-tx,q.z-tz);
        if(d>radius+.01){release(q.value);cache.delete(key);}
      }
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const dist=Math.hypot(i,j),x=tx+i,z=tz+j,key=x+','+z;
        const lod=dist<1.66?0:1;
        if(dist<=radius+.01&&cache.get(key)?.lod!==lod)pending.push({x,z,key,dist,lod});
      }
      pending.sort((a,b)=>a.dist-b.dist);
    }
    for(let n=0;n<2&&pending.length;n++){
      const item=pending.shift();
      // Keep the old crown visible until the replacement is ready.
      const prior=cache.get(item.key),value=build(item.x,item.z,item.lod);
      cache.set(item.key,{...item,version:world.roadProps?.tileRevision(item.key),value});
      if(prior)release(prior.value);
    }
  }
  return {update,forEach(fn){for(const item of cache.values())fn(item.value);},dispose(){for(const item of cache.values())release(item.value);cache.clear();pending=[];}};
}
