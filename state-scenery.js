// Each tile owns the same trees for collision, close geometry and distant crowns.
// Deterministic generation lets a driver cross the whole state with bounded memory.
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
  const {x,z,baseY:y,h,kind,variant}=t,color=greens[kind][variant];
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
  if(!lod){
    const base=ring(0,t.r),upper=ring(h*.59,t.r*.57);
    for(let i=0;i<sides;i++){const next=(i+1)%sides;g.quad(base[i],upper[i],upper[next],base[next],kind==='cypress'?'#807764':'#725f4e');}
  }
  if(kind==='pine'||kind==='cypress'){
    const w=h*(kind==='pine'?.24:.19);
    if(lod){
      canopy(.43,w,.88,.12);canopy(.65,w*.76,1,.22);
    }else{
      // Whorls overlap in the middle but separate at irregular drooping tips.
      // Different tiers expose patches of bark rather than a single conical edge.
      const shades=greens[kind],phase=t.phase;
      for(let tier=0;tier<4;tier++){
        const level=h*(.36+tier*.145),reach=w*(1-tier*.19),count=tier===3?4:6;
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
  }else{
    const radius=h*(kind==='mangrove'?.60:.41);
    const rim=ring(h*.55,radius*.95),middle=ring(h*.76,radius),top=ring(h*.93,radius*.55);
    for(let i=0;i<sides;i++){
      const next=(i+1)%sides;
      if(!lod)g.quad(rim[i],middle[i],middle[next],rim[next],color);
      g.quad(middle[i],top[i],top[next],middle[next],color);
      g.tri(top[next],top[i],[x+.3,y+h,z],color);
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
    const trees=[],count=9,step=size/count;
    for(let j=0;j<count;j++)for(let i=0;i<count;i++){
      const ix=tx*count+i,iz=tz*count+j;
      const x=(ix+.14+hash(ix,iz)*.72)*step,z=(iz+.14+hash(iz,ix+9)*.72)*step;
      const kind=habitat(x,z);
      if(!kind)continue;
      const patch=(1+Math.sin(x*.0054+Math.sin(z*.003))*Math.cos(z*.0051))*.5;
      const density=kind==='hardwood'?.09+.32*patch:kind==='mangrove'?.38+.4*patch:kind==='pine'?.50+.38*patch:.33+.46*patch;
      if(hash(ix+617,iz-41)>=density||!clearSite(x,z,2.5))continue;
      const roll=hash(ix-70,iz+230);
      const h=kind==='pine'?10+roll*14:kind==='mangrove'?3+roll*5:kind==='cypress'?8+roll*12:7+roll*10;
      trees.push({x,z,r:.14+h*.015,h,baseY:landHeightAt(x,z),kind,variant:Math.floor(hash(iz+12,ix)*4),phase:roll*tau});
    }
    tiles.set(key,trees);
    if(tiles.size>192)tiles.delete(tiles.keys().next().value);
    return trees;
  }
  function visitScenerySolids(x0,z0,x1,z1,visit){
    const reach=.6;
    for(let i=Math.floor((x0-reach)/size);i<=Math.floor((x1+reach)/size);i++)
      for(let j=Math.floor((z0-reach)/size);j<=Math.floor((z1+reach)/size);j++)
        for(const tree of forestTile(i,j)){
          if(tree.x+tree.r>=x0&&tree.x-tree.r<=x1&&tree.z+tree.r>=z0&&tree.z-tree.r<=z1&&visit(tree))return true;
        }
    return false;
  }
  function drawSceneryTile(g,tx,tz,lod){
    for(const tree of forestTile(tx,tz))crown(g,tree,lod);
  }
  return {sceneryTileSize:size,drawSceneryTile,visitScenerySolids,habitat};
}

// GPU/Canvas caches build nearest tiles first. A teleport disposes the old
// neighbourhood before allocating for the next town. One view can never retain
// more than the fixed square around the current camera.
export function createSceneryStream(world,build,release,radius){
  if(!world.drawSceneryTile)return null;
  const cache=new Map();let pending=[],cx=Infinity,cz=Infinity;
  function update(x,z){
    const tx=Math.floor(x/world.sceneryTileSize),tz=Math.floor(z/world.sceneryTileSize);
    if(tx!==cx||tz!==cz){
      cx=tx;cz=tz;pending=[];
      for(const [key,q] of cache){
        const d=Math.hypot(q.x-tx,q.z-tz),lod=d<1.66?0:1;
        if(d>radius+.01||q.lod!==lod){release(q.value);cache.delete(key);}
      }
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const dist=Math.hypot(i,j),x=tx+i,z=tz+j,key=x+','+z;
        if(dist<=radius+.01&&!cache.has(key))pending.push({x,z,key,dist,lod:dist<1.66?0:1});
      }
      pending.sort((a,b)=>a.dist-b.dist);
    }
    for(let n=0;n<2&&pending.length;n++){
      const item=pending.shift();
      cache.set(item.key,{...item,value:build(item.x,item.z,item.lod)});
    }
  }
  return {update,forEach(fn){for(const item of cache.values())fn(item.value);},dispose(){for(const item of cache.values())release(item.value);cache.clear();pending=[];}};
}
