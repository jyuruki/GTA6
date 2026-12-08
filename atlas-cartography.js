// A street is often split at every driveway or junction. Join collinear pieces
// for lettering so the name can span several short blocks on the atlas.
export function streetLabelRuns(roads){
  const streets=new Map();
  for(const road of roads){
    if(!road.streetName)continue;
    const key=(road.streetDistrict||'')+'|'+road.streetName;
    if(!streets.has(key))streets.set(key,[]);
    streets.get(key).push(road);
  }
  const runs=[];
  for(const parts of streets.values()){
    const endpoints=new Map(),used=new Set();
    const key=(x,z)=>Math.round(x*100)+','+Math.round(z*100);
    for(const r of parts){
      for(const [x,z] of [[r.x1,r.z1],[r.x2,r.z2]]){
        const k=key(x,z);
        if(!endpoints.has(k))endpoints.set(k,[]);
        endpoints.get(k).push(r);
      }
    }
    function follow(x,z,dx,dz){
      while(true){
        const ends=endpoints.get(key(x,z));
        if(ends.length!==2)break;
        const next=ends.find(r=>!used.has(r));
        if(!next)break;
        const atStart=key(x,z)===key(next.x1,next.z1);
        const endX=atStart?next.x2:next.x1,endZ=atStart?next.z2:next.z1;
        const vx=endX-x,vz=endZ-z;
        if(dx*vx+dz*vz<.999*Math.hypot(vx,vz))break;
        used.add(next);x=endX;z=endZ;
      }
      return {x,z};
    }
    for(const r of parts){
      if(used.has(r))continue;
      used.add(r);
      const n=Math.hypot(r.x2-r.x1,r.z2-r.z1);
      if(!n)continue;
      const dx=(r.x2-r.x1)/n,dz=(r.z2-r.z1)/n;
      const a=follow(r.x1,r.z1,-dx,-dz),b=follow(r.x2,r.z2,dx,dz);
      runs.push({a,b,name:r.streetName,rank:r.rank});
    }
  }
  return runs.sort((a,b)=>b.rank-a.rank);
}

export function drawStreetNames(ctx,runs,view){
  const {cx,cz,k,w,h}=view,placed=[],seen=new Set();
  ctx.save();ctx.font='600 10px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#faf3d9';ctx.fillStyle='#33413f';
  for(const {a,b,name} of runs){
    if(seen.has(name))continue;
    const dx=(b.x-a.x)*k,dy=(b.z-a.z)*k,length=Math.hypot(dx,dy);
    const ax=(a.x-cx)*k+w/2,ay=(a.z-cz)*k+h/2;
    if(Math.max(ax,ax+dx)<0||Math.min(ax,ax+dx)>w||Math.max(ay,ay+dy)<0||Math.min(ay,ay+dy)>h)continue;
    const half=ctx.measureText(name).width/2+4;
    if(length<half*2+8)continue;
    const margin=(half+4)/length;
    // Choose the point on the visible street nearest the middle of the view.
    const t=Math.max(margin,Math.min(1-margin,((w/2-ax)*dx+(h/2-ay)*dy)/(length*length)));
    const x=ax+t*dx,y=ay+t*dy;
    const extentX=(half*Math.abs(dx)+7*Math.abs(dy))/length;
    const extentY=(half*Math.abs(dy)+7*Math.abs(dx))/length;
    if(x-extentX<3||x+extentX>w-3||y-extentY<3||y+extentY>h-3)continue;
    if(placed.some(p=>Math.abs(p.x-x)<p.w+extentX+6&&Math.abs(p.y-y)<p.h+extentY+5))continue;
    placed.push({x,y,w:extentX,h:extentY});seen.add(name);
    ctx.save();ctx.translate(x,y);
    let angle=Math.atan2(dy,dx);
    if(angle>Math.PI/2)angle-=Math.PI;
    if(angle<=-Math.PI/2)angle+=Math.PI;
    ctx.rotate(angle);ctx.strokeText(name,0,0);ctx.fillText(name,0,0);ctx.restore();
  }
  ctx.restore();
}

// World coordinates and route distances share the same metre unit. Use a
// conventional 1–2–5 distance interval for any viewport size or pinch zoom.
export function atlasScale(k,width){
  const limit=Math.min(100,width*.24)/k,unit=10**Math.floor(Math.log10(limit));
  const metres=(limit>=5*unit?5:limit>=2*unit?2:1)*unit;
  return {pixels:metres*k,label:metres>=1000?metres/1000+' km':metres+' m'};
}

export function drawAtlasScale(ctx,k,w,h){
  const {pixels,label}=atlasScale(k,w),x=w-11-pixels,y=h-10;
  ctx.save();ctx.font='bold 10px sans-serif';ctx.textAlign='right';ctx.textBaseline='bottom';
  const width=Math.max(pixels,ctx.measureText(label).width);
  ctx.fillStyle='rgba(26,45,52,.88)';ctx.fillRect(w-width-17,y-21,width+12,27);
  ctx.strokeStyle='#fff4d8';ctx.fillStyle='#fff4d8';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x,y);ctx.lineTo(x+pixels,y);ctx.lineTo(x+pixels,y-4);
  ctx.stroke();ctx.fillText(label,w-11,y-5);ctx.restore();
}
