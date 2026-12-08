// Street furniture starts in the existing scenery mesh. Only bodies that have
// actually left their mount own a movable triangle model or enter the simulation.
const tileSize=192, looseCell=32;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const key=(x,z,size)=>Math.floor(x/size)+','+Math.floor(z/size);
const types={
  lamp:{speed:5.5,length:8,resistance:.43},beachLamp:{speed:4,length:5.5,resistance:.36},bend:{speed:2.8,length:2.5,resistance:.18},
  bench:{speed:3,length:1,resistance:.31},bin:{speed:1.8,length:.9,resistance:.12}
};

function captureMesh(item,draw){
  const points=[],faces=[],known=new Map();
  function vertex(p){
    const k=p.join(',');
    if(!known.has(k)){known.set(k,points.length);points.push(p)}
    return known.get(k);
  }
  function tri(a,b,c,color,mat=0){
    // Disconnected lamp heads lose both the emissive material and their light pool.
    const dark=mat===29||mat===4;
    faces.push([vertex(a),vertex(b),vertex(c),dark?'#92918b':color,dark?0:mat]);
  }
  function quad(a,b,c,d,col,mat){tri(a,b,c,col,mat);tri(a,c,d,col,mat)}
  function box(x,y,z,w,h,d,col,a=0,mat){
    const cs=Math.cos(a),sn=Math.sin(a);
    const corners=Array.from({length:8},(_,i)=>{
      const u=((i&1) ? .5 : -.5)*w,v=((i&2) ? .5 : -.5)*d;
      return [x+cs*u-sn*v,y+((i&4) ? .5 : -.5)*h,z+sn*u+cs*v];
    });
    for(const [a,b,c,d] of [[0,4,5,1],[1,5,7,3],[3,7,6,2],[2,6,4,0],[4,6,7,5],[0,1,3,2]])
      quad(corners[a],corners[b],corners[c],corners[d],col,mat);
  }
  function cyl(x,y,z,rb,rt,h,col,n=8,mat){
    const ring=(r,yy)=>Array.from({length:n},(_,i)=>[x+r*Math.sin(i*2*Math.PI/n),yy,z+r*Math.cos(i*2*Math.PI/n)]);
    const low=ring(rb,y-h/2),high=ring(rt,y+h/2);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(low[i],low[j],high[j],high[i],col,mat);
      tri([x,y+h/2,z],high[i],high[j],col,mat);tri([x,y-h/2,z],low[j],low[i],col,mat);
    }
  }
  draw({tri,quad,box,cyl},{...item,x:0,y:0,z:0},1);
  return {points,faces,world:points.map(()=>[0,0,0])};
}

export function createRoadProps(heightAt=()=>0){
  const registered=new Map(),loose=new Set(),awake=new Set(),cells=new Map(),tileChanges=new Map();
  const impacts=[];let revision=0;
  function add(item,solid,draw){
    if(!types[item.kind])return;
    const id=item.kind+':'+Math.round(item.x*100)+','+Math.round(item.z*100);
    registered.set(id,{item,draw});solid.prop=item;item.propID=id;
  }
  function invalidate(item){tileChanges.set(key(item.x,item.z,tileSize),++revision)}
  function reindex(b){
    const k=key(b.x,b.z,looseCell);
    if(k===b.cell)return;
    if(b.cell){const bin=cells.get(b.cell);bin.delete(b);if(!bin.size)cells.delete(b.cell)}
    b.cell=k;if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(b);
  }
  function pose(b){
    const {mesh}=b,co=Math.cos(b.angle),si=Math.sin(b.angle),dx=Math.sin(b.dir),dz=-Math.cos(b.dir);
    const len=b.length,reach=Math.max(.3,len*si),floor=heightAt(b.x,b.z),rise=(heightAt(b.x+dx*reach,b.z+dz*reach)-floor)/reach;
    let lift=0,minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(let i=0;i<mesh.points.length;i++){
      const [x,y,z]=mesh.points[i],along=x*dx+z*dz;
      const moved=along*co+y*si-along,xx=x+moved*dx,zz=z+moved*dz,h=y*co-along*si;
      const p=mesh.world[i];p[0]=b.x+xx;p[1]=h;p[2]=b.z+zz;
      minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minZ=Math.min(minZ,p[2]);maxZ=Math.max(maxZ,p[2]);
      lift=Math.max(lift,rise*(xx*dx+zz*dz)-h);
    }
    for(const p of mesh.world)p[1]+=floor+lift+.015;
    // A fallen prop can be kicked along the road, but cannot block a car as a standing pole.
    const support=Math.max(0,si)*len*.5;
    b.collider={x:b.x+dx*support,z:b.z+dz*support,c:-dz,s:dx,
      w:b.item.kind==='bench'?1:.28,d:Math.max(.36,support),prop:b.item,loose:true};
    b.range=Math.max(maxX-minX,maxZ-minZ,1);
    reindex(b);
  }
  function release(item,x,z,dir,angle=0,spin=1,vx=0,vz=0){
    const b={item,x,z,dir,angle,spin,vx,vz,length:item.h||types[item.kind].length,
      mesh:captureMesh(item,registered.get(item.propID).draw),cooldown:.42};
    item.loose=b;loose.add(b);awake.add(b);invalidate(item);pose(b);
    return b;
  }
  function strike(obstacle,car,mx,mz,hit){
    const item=obstacle.prop,distance=Math.hypot(mx,mz);
    if(!item)return false;
    if(!distance||car.style==='boat')return !!obstacle.loose;
    const dx=mx/distance,dz=mz/distance;
    const speed=Math.hypot(car.speed||0,car.lateral||0,car.impactX||0,car.impactZ||0);
    const closing=speed*clamp(-dx*hit.nx-dz*hit.nz,0,1);
    let b=item.loose;
    if(b){
      if(obstacle.loose&&closing>1.5&&b.cooldown<=0){
        const kick=Math.min(5,closing*.20);
        b.vx=dx*kick;b.vz=dz*kick;b.cooldown=.45;awake.add(b);
        b.angle=Math.max(.03,b.angle-.055);b.spin=Math.max(.18,b.spin);
      }
      return true;
    }
    if(closing<types[item.kind].speed)return false;
    // A grazing contact follows its impulse normal; head-on impacts follow travel.
    const dir=Math.atan2(dx*.40-hit.nx*.60,-dz*.40+hit.nz*.60);
    const kick=Math.min(4,closing*(item.kind==='bin'||item.kind==='bench'?.30:.10));
    b=release(item,item.x,item.z,dir,0,Math.min(4,.85+closing/Math.max(2,item.h||types[item.kind].length)),dx*kick,dz*kick);
    const contact={nx:hit.nx,nz:hit.nz,obstacle,point:{x:item.x,z:item.z}};
    impacts.push({car,contact,power:closing*types[item.kind].resistance});return true;
  }
  function update(dt,listener,recordImpact){
    let audible=false;
    for(const {car,contact,power} of impacts){
      // A breakaway mount absorbs only part of the contact. Apply its small
      // speed loss after the moving vehicle has finished its collision step.
      const retain=1-Math.min(.16,power*.012);
      car.speed*=retain;if(car.lateral)car.lateral*=retain;
      recordImpact?.(car,contact,-contact.nx*power,-contact.nz*power);
      if(listener&&Math.hypot(listener.x-contact.point.x,listener.z-contact.point.z)<70&&(!car.occupied||power<=4.4))audible=true;
    }
    impacts.length=0;
    for(const b of awake){
      b.cooldown=Math.max(0,b.cooldown-dt);
      if(b.angle<Math.PI/2||b.spin){
        b.spin+=dt*14.7/Math.max(.75,b.length)*Math.sin(b.angle);
        b.angle+=b.spin*dt;
        if(b.angle>=Math.PI/2){b.angle=Math.PI/2;b.spin=b.spin>.23?-b.spin*.21:0}
      }
      b.x+=b.vx*dt;b.z+=b.vz*dt;
      const drag=Math.exp(-dt*(b.angle>1.35?4.6:2.5));b.vx*=drag;b.vz*=drag;
      pose(b);
      if(b.angle===Math.PI/2&&!b.spin&&Math.hypot(b.vx,b.vz)<.035&&!b.cooldown){b.vx=b.vz=0;awake.delete(b)}
    }
    return audible;
  }
  function nearby(x0,z0,x1,z1,fn){
    if(!loose.size)return;
    // Index by base; all registered models extend less than 12 m from it.
    for(let i=Math.floor((x0-12)/looseCell);i<=Math.floor((x1+12)/looseCell);i++)
      for(let j=Math.floor((z0-12)/looseCell);j<=Math.floor((z1+12)/looseCell);j++)
        for(const b of cells.get(i+','+j)||[])fn(b);
  }
  function drawNear(x,z,range,emit){
    nearby(x-range,z-range,x+range,z+range,b=>{
      if((b.x-x)**2+(b.z-z)**2>(range+b.range)**2)return;
      const {world,faces}=b.mesh;
      for(const [i,j,k,col,mat] of faces)emit(world[i],world[j],world[k],col,mat);
    });
  }
  function save(){
    return Array.from(loose,b=>[b.item.propID,b.x,b.z,b.dir,b.angle,b.spin,b.vx,b.vz]);
  }
  function restore(records){
    for(const b of loose){delete b.item.loose;invalidate(b.item)}
    loose.clear();awake.clear();cells.clear();impacts.length=0;
    if(!Array.isArray(records))return;
    for(const row of records){
      if(!Array.isArray(row)||row.length!==8)continue;
      const [id,x,z,dir,angle,spin,vx,vz]=row,reg=registered.get(id);
      if(!reg||reg.item.loose||!row.slice(1).every(Number.isFinite))continue;
      const b=release(reg.item,x,z,dir,clamp(angle,0,Math.PI/2),clamp(spin,-6,6),clamp(vx,-10,10),clamp(vz,-10,10));
      if(b.angle===Math.PI/2&&!b.spin&&!b.vx&&!b.vz){b.cooldown=0;awake.delete(b)}
    }
  }
  return {add,strike,update,nearby,drawNear,save,restore,get revision(){return revision},tileRevision:k=>tileChanges.get(k)||0,
    get movingCount(){return awake.size}};
}
