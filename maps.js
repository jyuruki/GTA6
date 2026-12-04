const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const nearestRoad=(p,r)=>{
  const dx=r.x2-r.x1,dz=r.z2-r.z1, t=clamp(((p.x-r.x1)*dx+(p.z-r.z1)*dz)/(dx*dx+dz*dz||1),0,1);
  return {x:r.x1+t*dx,z:r.z1+t*dz};
};
export function createMaps(world, mini, big){
  const bounds=world.bounds,roads=world.roads;
  const W=bounds.maxX-bounds.minX,H=bounds.maxZ-bounds.minZ;
  const sheet=document.createElement('canvas'),scale=Math.min(1.65,1600/Math.max(W,H));sheet.width=Math.ceil(W*scale);sheet.height=Math.ceil(H*scale);
  const c=sheet.getContext('2d'), base=document.createElement('canvas');base.width=Math.ceil(W/4);base.height=Math.ceil(H/4);
  const bc=base.getContext('2d'),img=bc.createImageData(base.width,base.height);
  for(let z=0;z<base.height;z++)for(let x=0;x<base.width;x++){
    const xx=bounds.minX+4*x,zz=bounds.minZ+4*z,t=world.ground(xx,zz);
    const col=t==='water'?[29,57,72]:(t==='sand'||t==='beach')?[105,102,91]:(t==='marsh'||t==='park'||t==='grass')?[61,88,81]:[75,84,85];
    const i=(z*base.width+x)*4;img.data.set([...col,255],i);
  }
  bc.putImageData(img,0,0);c.drawImage(base,0,0,sheet.width,sheet.height);c.scale(scale,scale);c.translate(-bounds.minX,-bounds.minZ);
  c.fillStyle='#59636c';for(const b of world.blocks)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  c.lineCap='round';
  for(const [width,color] of [[2,'#394658'],[-1,'#b3aba3']]){
    c.strokeStyle=color;
    for(const r of roads){c.lineWidth=Math.max(1,r.w*.56+width);c.beginPath();c.moveTo(r.x1,r.z1);c.lineTo(r.x2,r.z2);c.stroke()}
  }
  const nodes=new Map(), edges=[];
  function node(x,z){const key=x+','+z;if(!nodes.has(key))nodes.set(key,{x,z,links:[]});return nodes.get(key)}
  for(const r of roads){const a=node(r.x1,r.z1),b=node(r.x2,r.z2),d=Math.hypot(a.x-b.x,a.z-b.z);a.links.push([b,d]);b.links.push([a,d]);edges.push([a,b,r]);}
  function near(p){let best,score=Infinity;for(const e of edges){const q=nearestRoad(p,e[2]),d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<score){best={q,e};score=d}}return best}
  function path(p,to){
    if(!to)return [];const s=near(p),t=near(to);if(!s||!t)return [p,to];if(s.e===t.e)return [p,s.q,t.q,to];
    const ds=new Map(),prev=new Map(),queue=new Set(nodes.values()),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    for(const n of s.e.slice(0,2))ds.set(n,dist(s.q,n));
    while(queue.size){let cur=null,v=Infinity;for(const n of queue){const d=ds.get(n)??Infinity;if(d<v){v=d;cur=n}}
      if(!cur)break;queue.delete(cur);for(const [n,d] of cur.links){if(queue.has(n)&&v+d<(ds.get(n)??Infinity)){ds.set(n,v+d);prev.set(n,cur)}}
    }
    const [a,b]=t.e,last=(ds.get(a)??Infinity)+dist(a,t.q)<(ds.get(b)??Infinity)+dist(b,t.q)?a:b;
    if(!ds.has(last))return [p,s.q,t.q,to];const road=[];for(let n=last;n;n=prev.get(n))road.unshift(n);return [p,s.q,...road,t.q,to]
  }
  function fit(canvas){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return null;const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h}}
  let atlasTransform=null;
  function paint(canvas,game,route,pin,wide){
    const fitData=fit(canvas);if(!fitData)return;const {ctx,w,h}=fitData;
    const p=game.player,k=wide?Math.min((w-18)/W,(h-18)/H):w/170;
    const cx=wide?(bounds.minX+bounds.maxX)/2:p.x,cz=wide?(bounds.minZ+bounds.maxZ)/2:p.z;
    const px=x=>(x-cx)*k+w/2,pz=z=>(z-cz)*k+h/2;
    if(wide)atlasTransform={cx,cz,k,w,h};
    ctx.fillStyle='#182f40';ctx.fillRect(0,0,w,h);ctx.drawImage(sheet,px(bounds.minX),pz(bounds.minZ),W*k,H*k);
    function line(points,col,width){if(points.length<2)return;ctx.beginPath();ctx.moveTo(px(points[0].x),pz(points[0].z));for(const q of points.slice(1))ctx.lineTo(px(q.x),pz(q.z));ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
    const tint=pin?'#7aefd9':'#ffcf77';
    line(route,'#25263d',wide?5:5);line(route,tint,wide?2.7:2.6);
    if(wide)for(const q of world.places){ctx.fillStyle='#e9d9c2';ctx.strokeStyle='#24334c';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(px(q.x),pz(q.z),3.2,0,Math.PI*2);ctx.fill();ctx.stroke()}
    for(const [q,color] of [[game.target,'#ffca78'],[pin,'#7aefd9']]){
      if(!q)continue;ctx.save();ctx.translate(px(q.x),pz(q.z));ctx.rotate(Math.PI/4);ctx.fillStyle=color;ctx.strokeStyle='#2e2630';ctx.lineWidth=1.8;ctx.fillRect(-4.5,-4.5,9,9);ctx.strokeRect(-4.5,-4.5,9,9);ctx.restore()
    }
    if(!wide)for(const car of game.cars){if(car.style!=='police'||!game.heat)continue;ctx.fillStyle=game.time%1>.5?'#ff8888':'#83aaff';ctx.beginPath();ctx.arc(px(car.x),pz(car.z),2,0,Math.PI*2);ctx.fill()}
    ctx.save();ctx.translate(px(p.x),pz(p.z));ctx.rotate(p.a);ctx.fillStyle='white';ctx.strokeStyle='#332942';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5.2,5.4);ctx.lineTo(0,3.3);ctx.lineTo(-5.2,5.4);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    ctx.fillStyle='#fff5df';ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.shadowColor='#000';ctx.shadowBlur=3;ctx.fillText('N',wide?16:w/2,wide?16:12);ctx.shadowBlur=0
  }
  return {path,drawMini:(g,r,p)=>paint(mini,g,r,p,false),drawBig:(g,r,p)=>paint(big,g,r,p,true),pick(x,y){if(!atlasTransform)return;const {cx,cz,k,w,h}=atlasTransform;return near({x:cx+(x-w/2)/k,z:cz+(y-h/2)/k}).q},sheet}
}
export function createAerial(canvas,world,maps){
 const ctx=canvas.getContext('2d');
 return function(frame){const p=frame.player,w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,1.6);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#1d3948';ctx.fillRect(0,0,w,h);const k=Math.max(3,Math.min(w,h)/59),b=world.bounds;
 ctx.save();ctx.translate(w/2,h*.60);ctx.scale(k,k);ctx.rotate(-p.a);ctx.translate(-p.x,-p.z);ctx.drawImage(maps.sheet,b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
 const dot=(q,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.z,r,0,Math.PI*2);ctx.fill()};
 if(frame.target){ctx.strokeStyle='#ffd47a';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(frame.target.x,frame.target.z,3.5,0,Math.PI*2);ctx.stroke()}
 for(const q of frame.items||[])dot(q,.6,'#ffd47a');for(const q of frame.people)dot(q,.42,q.color||'#ffb198');
 for(const car of frame.cars){ctx.save();ctx.translate(car.x,car.z);ctx.rotate(car.a);ctx.fillStyle='#1d1826';ctx.fillRect(-1.12,-2.2,2.24,4.4);ctx.fillStyle=car.color||'#bf6052';ctx.fillRect(-.99,-2.16,1.98,4.32);ctx.fillStyle='#5e97a5';ctx.fillRect(-.85,-1.09,1.7,.7);ctx.fillStyle='#f9dfa3';ctx.fillRect(-.91,-2.15,.55,.15);ctx.fillRect(.36,-2.15,.55,.15);ctx.restore()}ctx.restore()}
}
