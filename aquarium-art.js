const tau=Math.PI*2;

// Room summaries may request placeholder art. Keep that atlas isolated from
// rendered canvases, and release old district signs as the visitor moves on.
const caches=new WeakMap();
export function wildlifeTextures(atlas){
  if(!caches.has(atlas))caches.set(atlas,new Map());
  return caches.get(atlas);
}
export function rememberTexture(cache,key,image){
  if(cache.size>=40)cache.delete(cache.keys().next().value);
  cache.set(key,image);return image;
}
function signage(atlas,name,sub,sea,accent){
  const artCache=wildlifeTextures(atlas);
  const key=[name,sub,accent].join('|');
  if(artCache.has(key))return artCache.get(key);
  const picture=atlas(544,132,(c,w,h)=>{
    c.fillStyle=sea?'#143643':'#29483a';c.fillRect(0,0,w,h);
    c.fillStyle=accent;c.fillRect(0,0,8,h);
    c.strokeStyle=sea?'#739c9f':'#a5b48b';c.lineWidth=2;c.strokeRect(12,8,w-23,h-17);
    c.fillStyle='#f3e9ce';c.textAlign='center';let size=45;
    do{c.font='bold '+size+'px Georgia,serif';size--}while(c.measureText(name).width>w-40&&size>22);
    c.fillText(name,w/2,68);c.font='600 20px system-ui';c.fillStyle=sea?'#b7ddd7':'#d0d9ad';c.fillText(sub,w/2,104);
  });
  return rememberTexture(artCache,key,picture);
}
// Each tank has its own distant water volume behind its sculpted foreground.
function tankLandscape(atlas,index){
  const artCache=wildlifeTextures(atlas);
  const key='habitat-tank-'+index;
  if(artCache.has(key))return artCache.get(key);
  const colours=[
    ['#5094a2','#226177','#163747','#255062'],['#56aaaa','#307e86','#1e505f','#395e66'],
    ['#6aa5a8','#478a91','#2c6572','#508989'],['#635783','#473c69','#242d50','#3a3555'],
    ['#6aaca0','#397f80','#2b6669','#487d70'],['#84958a','#526f73','#324e58','#51595b']
  ][index];
  const picture=atlas(800,274,(c,w,h)=>{
    let seed=8194+index*205;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const water=c.createLinearGradient(0,0,0,h);water.addColorStop(0,colours[0]);water.addColorStop(.4,colours[1]);water.addColorStop(1,colours[2]);c.fillStyle=water;c.fillRect(0,0,w,h);
    for(let j=0;j<22;j++){
      const x=r()*w,span=5+r()*25,d=r()*52+14;c.fillStyle='rgba(213,243,226,'+(.02+r()*.043)+')';
      c.beginPath();c.moveTo(x,0);c.lineTo(x+span,0);c.lineTo(x+span+d,h*.85);c.lineTo(x+d*.62,h*.85);c.fill();
    }
    c.fillStyle=colours[3];c.beginPath();c.moveTo(0,h);for(let x=0;x<=w+12;x+=12)c.lineTo(x,h*(.81+.039*Math.sin(x*.024)+.053*Math.cos(x*.011))-.045*h*r());c.lineTo(w,h);c.fill();
    if(index===1||index===4){
      for(let j=0;j<120;j++){const x=r()*w,y=h*(.86+r()*.1),height=(10+r()**3*63);
        c.fillStyle=j%2?'#416d69':'#557e70';c.beginPath();c.moveTo(x-2,y);c.quadraticCurveTo(x-10,y-height*.66,x+4,y-height);c.quadraticCurveTo(x-4,y-height*.60,x+3,y);c.fill();}
    }else if(index===5){
      for(let j=0;j<26;j++){const x=r()*w,ht=8+r()*39;c.fillStyle=j%2?'#5c6462':'#687068';
        c.beginPath();c.moveTo(x-ht,h);c.lineTo(x-ht*.74,h*.90-ht*.4);c.lineTo(x,h*.91-ht);c.lineTo(x+ht*.82,h*.88-ht*.39);c.lineTo(x+ht,h);c.fill();}
    }
    // Distant, mid-water and near-field strata retain their detail as a
    // visitor moves alongside the bowed acrylic. Wide rays fade with depth.
    c.save();
    for(let j=0;j<11;j++){
      const x=r()*w,d=14+r()*42,end=70+r()*55;
      const light=c.createLinearGradient(x,0,x+end,h);
      light.addColorStop(0,'rgba(211,250,228,.27)');light.addColorStop(.62,'rgba(190,235,213,.045)');light.addColorStop(1,'rgba(178,222,219,0)');
      c.fillStyle=light;c.beginPath();c.moveTo(x,0);c.lineTo(x+d,0);c.lineTo(x+d+end,h);c.lineTo(x+end+8,h);c.fill();
    }
    function shelf(x,y,width,height,bg,lit){
      c.fillStyle=bg;c.beginPath();c.moveTo(x-width,y);c.bezierCurveTo(x-width*.67,y-2,x-width*.34,y-height*.84,x-width*.04,y-height);
      c.bezierCurveTo(x+width*.3,y-height*1.1,x+width*.73,y-height*.39,x+width,y);c.fill();
      c.strokeStyle=lit;c.lineWidth=1.5;
      for(let i=0;i<5;i++){const fraction=(i+1)/7,dx=width*(1-fraction);
        c.beginPath();c.moveTo(x-dx*.77,y-height*fraction);c.bezierCurveTo(x-dx*.48,y-height*(fraction+.09),x+dx*.29,y-height*(fraction-.10),x+dx*.83,y-height*(fraction+.04));c.stroke();}
    }
    for(let j=0;j<19;j++){
      const x=r()*w,y=h*(.79+r()*.22),rr=12+r()*35,height=rr*(.6+r()*.7);
      shelf(x,y,rr,height,index===3?'#3e3a55':index===1?'#427c7f':index===4?'#47756e':'#486b76',index===3?'#57506b':'#648b87');
    }
    if(index===1){
      for(let j=0;j<44;j++){
        const x=r()*w,y=h*(.80+r()*.24),size=9+r()**1.7*32;
        c.strokeStyle=['#b16f78','#c78b70','#b094a7','#c0a375'][j%4];c.lineCap='round';
        function fan(u,v,angle,len,depth){
          const nx=u+Math.sin(angle)*len,ny=v-Math.cos(angle)*len;c.lineWidth=depth*.74+.65;
          c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+Math.sin(angle-.11)*len*.61,v-Math.cos(angle)*len*.53,nx,ny);c.stroke();
          if(depth){fan(nx,ny,angle-.37-r()*.17,len*.66,depth-1);fan(nx,ny,angle+.28+r()*.25,len*.71,depth-1);}
        }
        fan(x,y,(r()-.5)*.55,size*.42,3);
      }
    }
    if(index===4)for(let j=0;j<46;j++){
      const x=r()*w,y=h*(.85+r()*.23),height=(.14+r()**1.7*.57)*h;
      c.lineWidth=1.6;c.strokeStyle='#89a175';c.fillStyle=j%2?'#728c5c':'#809868';
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-8,y-height*.39,x+11,y-height*.74,x+2,y-height);c.stroke();
      for(let k=1;k<8;k++){
        const t=k/9,xx=x-3*Math.sin(t*6),yy=y-height*t,d=(k%2?1:-1)*(3+height*.09);
        c.beginPath();c.moveTo(xx,yy);c.quadraticCurveTo(xx+d*.74,yy-2,xx+d,yy-9);c.quadraticCurveTo(xx+d*.25,yy-7,xx,yy);c.fill();
      }
    }
    if(index===3)for(let j=0;j<38;j++){
      const x=r()*w,y=(.11+r()*.72)*h,rad=1.3+r()*2.8;
      const glow=c.createRadialGradient(x,y,0,x,y,rad*3);glow.addColorStop(0,'rgba(172,169,218,.52)');glow.addColorStop(1,'rgba(133,118,185,0)');
      c.fillStyle=glow;c.beginPath();c.arc(x,y,rad*3,0,tau);c.fill();
    }
    c.restore();
    for(let i=0;i<80;i++){const x=r()*w,y=r()*h;c.fillStyle='rgba(204,227,214,.27)';c.fillRect(x,y,r()*1.6+.5,1);}
    if(index!==3&&index!==5)for(let i=0;i<26;i++){
      const x=w*.27+r()*w*.46,y=h*(.36+.12*Math.sin(x*.04))+(r()-.5)*24,sz=1.6+r()*2.2;
      c.fillStyle='rgba(26,66,76,.40)';c.beginPath();c.ellipse(x,y,sz*1.5,sz*.48,-.10,0,tau);c.fill();
      c.beginPath();c.moveTo(x-sz,y);c.lineTo(x-2.3*sz,y-sz*.67);c.lineTo(x-2.3*sz,y+sz*.64);c.fill();
    }
  });return rememberTexture(artCache,key,picture);
}
// Underwater light patterns are baked once. Four small floor panels keep the
// distant detail stable when the visitor looks across the tank at an angle.
function waterLight(atlas,ceiling){
  const artCache=wildlifeTextures(atlas);
  const key=ceiling?'water-surface':'lit-seabed';
  if(artCache.has(key))return artCache.get(key);
  const image=atlas(480,320,(c,w,h)=>{
    const fill=c.createLinearGradient(0,0,w,h);
    fill.addColorStop(0,ceiling?'rgba(44,144,160,.49)':'#8eac9f');
    fill.addColorStop(1,ceiling?'rgba(86,184,184,.30)':'#b3b49a');
    c.fillStyle=fill;c.fillRect(0,0,w,h);
    for(let y=-20;y<h+50;y+=17){
      c.beginPath();
      for(let x=-48;x<w+42;x+=8){
        const yy=y+Math.sin(x*.037+y*.067)*4.8+Math.cos(x*.064-y*.11)*1.8;
        if(x===-48)c.moveTo(x,yy);else c.lineTo(x,yy);
      }
      c.strokeStyle=ceiling?'rgba(218,243,220,.22)':'rgba(228,234,195,.29)';
      c.lineWidth=ceiling?1.7:2.6;c.stroke();
    }
    let seed=52023;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<(ceiling?42:310);i++){
      const x=r()*w,y=r()*h;c.fillStyle=ceiling?'rgba(212,245,231,.42)':i%2?'rgba(215,216,179,.48)':'rgba(75,109,105,.29)';
      c.fillRect(x,y,1+r()*(ceiling?6:2),.7+r());
    }
  });
  return rememberTexture(artCache,key,image);
}
function coral(g,x,z,h,col){
  for(let i=0;i<5;i++){
    const a=i*2.39,dx=.6*h*Math.cos(a),dz=.6*h*Math.sin(a);
    const root=[x,.11,z],fork=[x+dx*.55,h*.48,z+dz*.55],tip=[x+dx,h*(.65+i*.07),z+dz],w=.10*h;
    g.face([[root[0]-w,root[1],root[2]],fork,[tip[0],tip[1],tip[2]],[fork[0]+w,fork[1],fork[2]],[root[0]+w,root[1],root[2]]],col);
    g.face([[fork[0]-w,fork[1],fork[2]],[fork[0]-.18*h,h*.76,fork[2]+.15*h],[fork[0]+w,fork[1]+.04,fork[2]]],col);
  }
}

export {signage,tankLandscape,waterLight,coral};
