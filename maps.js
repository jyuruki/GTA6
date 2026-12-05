export function createMaps(world, mini, big, snapToRoad){
  const bounds=world.bounds,roads=world.roads;
  const W=bounds.maxX-bounds.minX,H=bounds.maxZ-bounds.minZ;
  const sheet=document.createElement('canvas'),scale=Math.min(1.65,1600/Math.max(W,H));sheet.width=Math.ceil(W*scale);sheet.height=Math.ceil(H*scale);
  const c=sheet.getContext('2d'), base=document.createElement('canvas');
  const sampleSize=Math.max(3,Math.max(W,H)/780);
  base.width=Math.ceil(W/sampleSize);base.height=Math.ceil(H/sampleSize);
  const bc=base.getContext('2d'),img=bc.createImageData(base.width,base.height);
  const palette={water:[29,57,72],sand:[164,149,119],beach:[164,149,119],marsh:[58,88,80],park:[64,100,79],grass:[70,98,83],forest:[47,78,66],land:[88,106,89],city:[96,104,109]};
  const classify=world.terrain || world.ground;
  for(let z=0;z<base.height;z++)for(let x=0;x<base.width;x++){
    const xx=bounds.minX+(x+.5)*W/base.width,zz=bounds.minZ+(z+.5)*H/base.height;
    const col=palette[classify(xx,zz)] || palette.land,i=(z*base.width+x)*4;
    img.data[i]=col[0];img.data[i+1]=col[1];img.data[i+2]=col[2];img.data[i+3]=255;
  }
  bc.putImageData(img,0,0);c.drawImage(base,0,0,sheet.width,sheet.height);c.scale(scale,scale);c.translate(-bounds.minX,-bounds.minZ);
  c.fillStyle='#59636c';for(const b of world.blocks)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  c.lineCap='round';
  for(const [width,color] of [[2,'#394658'],[-1,'#b3aba3']]){
    c.strokeStyle=color;
    for(const r of roads){c.lineWidth=Math.max(world.kind==='state'?1.1/scale:1,r.w*.56+width);c.beginPath();c.moveTo(r.x1,r.z1);c.lineTo(r.x2,r.z2);c.stroke()}
  }
  function fit(canvas){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return null;const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h}}
  let atlasTransform=null,zoom=1,viewX=(bounds.minX+bounds.maxX)/2,viewZ=(bounds.minZ+bounds.maxZ)/2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function zoomBy(delta,focus){
    zoom=clamp(zoom*delta,1,20);
    if(zoom===1){viewX=(bounds.minX+bounds.maxX)/2;viewZ=(bounds.minZ+bounds.maxZ)/2}
    else if(focus){viewX=focus.x;viewZ=focus.z}
  }
  function pan(dx,dy){
    if(!atlasTransform||zoom<=1)return;
    viewX=clamp(viewX-dx/atlasTransform.k,bounds.minX,bounds.maxX);
    viewZ=clamp(viewZ-dy/atlasTransform.k,bounds.minZ,bounds.maxZ);
  }
  function paint(canvas,game,route,pin,wide){
    const fitData=fit(canvas);if(!fitData)return;const {ctx,w,h}=fitData;
    const p=game.player,k=wide?zoom*Math.min((w-18)/W,(h-18)/H):w/170;
    const cx=wide?viewX:p.x,cz=wide?viewZ:p.z;
    const px=x=>(x-cx)*k+w/2,pz=z=>(z-cz)*k+h/2;
    if(wide)atlasTransform={cx,cz,k,w,h};
    ctx.fillStyle='#182f40';ctx.fillRect(0,0,w,h);ctx.drawImage(sheet,px(bounds.minX),pz(bounds.minZ),W*k,H*k);
    if(world.kind==='state'&&(!wide||zoom>1)){
      const minX=cx-w/(2*k),maxX=cx+w/(2*k),minZ=cz-h/(2*k),maxZ=cz+h/(2*k);
      for(const r of roads){
        if(Math.min(r.x1,r.x2)>maxX||Math.max(r.x1,r.x2)<minX||Math.min(r.z1,r.z2)>maxZ||Math.max(r.z1,r.z2)<minZ)continue;
        ctx.strokeStyle=r.w>=13?'#dac4a0':'#acaaa4';ctx.lineWidth=Math.max(.7,r.w*k*.66);
        ctx.beginPath();ctx.moveTo(px(r.x1),pz(r.z1));ctx.lineTo(px(r.x2),pz(r.z2));ctx.stroke();
      }
    }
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
  return {zoomBy,pan,drawMini:(g,r,p)=>paint(mini,g,r,p,false),drawBig:(g,r,p)=>paint(big,g,r,p,true),pick(x,y){if(!atlasTransform)return;const {cx,cz,k,w,h}=atlasTransform;return snapToRoad({x:cx+(x-w/2)/k,z:cz+(y-h/2)/k})},sheet}
}
export function createAerial(canvas,world,maps){
 const ctx=canvas.getContext('2d');
 function drawCar(car){
  const [front,rear,left,right]=car.crush||[0,0,0,0];
  const dented=(front||rear||left||right)&&!['boat','seaplane','plane'].includes(car.style);
  if(!dented){
   ctx.fillStyle='#1d1826';ctx.fillRect(-1.12,-2.2,2.24,4.4);
   ctx.fillStyle=car.color||'#bf6052';ctx.fillRect(-.99,-2.16,1.98,4.32);
   ctx.fillStyle='#5e97a5';ctx.fillRect(-.85,-1.09,1.7,.7);
   ctx.fillStyle='#f9dfa3';ctx.fillRect(-.91,-2.15,.55,.15);ctx.fillRect(.36,-2.15,.55,.15);
   return;
  }
  const nose=-2.16+front*.90,tail=2.16-rear*.78;
  const driver=-.99+left*.48,passenger=.99-right*.48;
  ctx.beginPath();ctx.moveTo(-.96,nose+.14*front);ctx.lineTo(-.12,nose+.27*front);
  ctx.lineTo(.96,nose);ctx.lineTo(.99,-1.15);ctx.lineTo(passenger,.08);ctx.lineTo(.99,1.23);
  ctx.lineTo(.94,tail);ctx.lineTo(.19,tail-.23*rear);ctx.lineTo(-.96,tail);
  ctx.lineTo(-.99,1.2);ctx.lineTo(driver,.08);ctx.lineTo(-.99,-1.15);ctx.closePath();
  ctx.lineWidth=.16;ctx.strokeStyle='#1d1826';ctx.stroke();ctx.fillStyle=car.color||'#bf6052';ctx.fill();
  ctx.fillStyle=front>.55?'#394e59':'#5e97a5';
  ctx.fillRect(driver+.15,-1.09,passenger-driver-.30,.7);
  for(const side of [-1,1]){
   const sideCrush=side<0?left:right;
   ctx.fillStyle=front+.4*sideCrush>.50?'#322f33':'#f9dfa3';
   ctx.fillRect(side<0?-.88:.36,nose+.07+(side<0?.13*front:0),.52,.16);
   ctx.fillStyle=rear+.4*sideCrush>.50?'#322f33':'#d75c54';
   ctx.fillRect(side<0?-.88:.36,tail-.20,.52,.14);
  }
 }
 return function(frame){const p=frame.player,w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,1.6);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#1d3948';ctx.fillRect(0,0,w,h);const k=Math.max(3,Math.min(w,h)/59),b=world.bounds;
 ctx.save();ctx.translate(w/2,h*.60);ctx.scale(k,k);ctx.rotate(-p.a);ctx.translate(-p.x,-p.z);ctx.drawImage(maps.sheet,b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
 const dot=(q,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.z,r,0,Math.PI*2);ctx.fill()};
 if(frame.target){ctx.strokeStyle='#ffd47a';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(frame.target.x,frame.target.z,3.5,0,Math.PI*2);ctx.stroke()}
 for(const q of frame.items||[])dot(q,.6,'#ffd47a');for(const q of frame.people)dot(q,.42,q.color||'#ffb198');
 for(const car of frame.cars){ctx.save();ctx.translate(car.x,car.z);ctx.rotate(car.a);drawCar(car);ctx.restore()}ctx.restore()}
}
