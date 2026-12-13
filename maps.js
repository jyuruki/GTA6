import {displayName} from './crew-names.js';
import {storyMapSymbols,drawStoryMapSymbol,drawStoryMapLabels} from './story-map.js';
import {streetLabelRuns,drawStreetNames,drawAtlasScale} from './atlas-cartography.js';
import {deformVehiclePoint,panelDepth,vehicleDamageProfile} from './bodywork.js';
import {venueIcon,layoutVenueMarkers,hitVenue} from './venue-symbols.js';
export function createMaps(world, mini, big){
  const bounds=world.bounds,roads=world.roads;
  const stations=(world.transitSites||[]).concat(world.islandLine?.ports||[]);
  const namedStreets=streetLabelRuns(roads);
  const roadInk={freeway:'#edb66f',highway:'#f3c888',arterial:'#edd3a4',collector:'#e7dbc1',ramp:'#c5dcc2',local:'#ddd9cb'};
  const trailExtents=new Map((world.trails||[]).map(t=>[t.id,{
    x0:Math.min(...t.points.map(p=>p.x)),x1:Math.max(...t.points.map(p=>p.x)),
    z0:Math.min(...t.points.map(p=>p.z)),z1:Math.max(...t.points.map(p=>p.z))
  }]));
  const fieldSites=world.fieldSites||[],venues=world.venues||[],venueIds=new Set(venues.map(v=>v.id));
  let transitMarkers=[],trailMarkers=[],atlasMarkers=[],placeMarkers=[],miniMarkers=[],radar=false,venueFilter='all';
  let atlasContacts=[],miniContacts=[],storyLabels=[];
  const exitGroups=new Map();
  for(const r of roads){
    if(r.roadClass!=='ramp'||r.exitNumber==null)continue;
    let group=exitGroups.get(r.exitNumber);
    if(!group){group={number:r.exitNumber,x:0,z:0,weight:0};exitGroups.set(r.exitNumber,group);}
    const metres=Math.hypot(r.x2-r.x1,r.z2-r.z1);
    group.x+=(r.x1+r.x2)*.5*metres;group.z+=(r.z1+r.z2)*.5*metres;group.weight+=metres;
  }
  const W=bounds.maxX-bounds.minX,H=bounds.maxZ-bounds.minZ;
  const sheet=document.createElement('canvas'),scale=Math.min(1.65,1600/Math.max(W,H));sheet.width=Math.ceil(W*scale);sheet.height=Math.ceil(H*scale);
  const c=sheet.getContext('2d'), base=document.createElement('canvas');
  const sampleSize=Math.max(3,Math.max(W,H)/780);
  base.width=Math.ceil(W/sampleSize);base.height=Math.ceil(H/sampleSize);
  const bc=base.getContext('2d'),img=bc.createImageData(base.width,base.height);
  const palette={water:[29,57,72],sand:[164,149,119],beach:[164,149,119],marsh:[58,88,80],park:[64,100,79],grass:[70,98,83],forest:[47,78,66],land:[88,106,89],city:[96,104,109]};
  const classify=world.terrain || world.ground;
  const state=world.kind==='state';
  if(state)Object.assign(palette,{water:[42,93,130],grass:[163,180,112],forest:[89,131,85],sand:[224,206,151],marsh:[98,153,127],city:[181,186,177],farmland:[197,188,122],mountain:[144,156,109]});
  const nx=base.width,nz=base.height;
  const depths=state?new Uint8Array(nx*nz):null,heights=state?new Float32Array(nx*nz):null;
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const xx=bounds.minX+(x+.5)*W/nx,zz=bounds.minZ+(z+.5)*H/nz;
    const cover=classify(xx,zz),col=palette[cover] || palette.land,k=z*nx+x,i=k*4;
    img.data[i]=col[0];img.data[i+1]=col[1];img.data[i+2]=col[2];img.data[i+3]=255;
    if(state){depths[k]=cover==='water'?14:0;heights[k]=world.landHeightAt?.(xx,zz)||0}
  }
  if(state){
    // Coast distance and slope are both derived from the playable ground.
    for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
      const k=z*nx+x;depths[k]=Math.min(depths[k],x?depths[k-1]+1:14,z?depths[k-nx]+1:14);
    }
    for(let z=nz-1;z>=0;z--)for(let x=nx-1;x>=0;x--){
      const k=z*nx+x,i=k*4;
      depths[k]=Math.min(depths[k],x+1<nx?depths[k+1]+1:14,z+1<nz?depths[k+nx]+1:14);
      if(depths[k]){
        const shelf=(14-depths[k])/14;
        img.data[i]+=shelf*35;img.data[i+1]+=shelf*56;img.data[i+2]+=shelf*27;
      }else if(heights[k]>2 && x && z){
        const shade=Math.max(-.24,Math.min(.22,(heights[k-1]-heights[k])/(W/nx)*.82+(heights[k-nx]-heights[k])/(H/nz)*.64));
        const contour=heights[k]>40 && (Math.floor(heights[k]/50)!==Math.floor(heights[k-1]/50)||Math.floor(heights[k]/50)!==Math.floor(heights[k-nx]/50));
        for(let c=0;c<3;c++)img.data[i+c]*=1+shade-(contour?.13:0);
      }
    }
  }
  bc.putImageData(img,0,0);c.drawImage(base,0,0,sheet.width,sheet.height);c.scale(scale,scale);c.translate(-bounds.minX,-bounds.minZ);
  function footprint(ctx,b,x,y,k){ctx.save();ctx.translate(x,y);ctx.rotate(b.a||0);ctx.fillRect(-b.w*k/2,-b.d*k/2,b.w*k,b.d*k);ctx.restore()}
  const cellSize=160,blockRows=new Map();
  let longestBlock=0;
  c.fillStyle='#59636c';
  for(const b of world.blocks){
    footprint(c,b,b.x,b.z,1);
    const x=Math.floor(b.x/cellSize),z=Math.floor(b.z/cellSize);
    if(!blockRows.has(z))blockRows.set(z,new Map());
    const row=blockRows.get(z);if(!row.has(x))row.set(x,[]);
    row.get(x).push(b);longestBlock=Math.max(longestBlock,(b.w+b.d)*.5);
  }
  function visibleBlocks(left,right,top,bottom){
    if(right-left>2500||bottom-top>2500)return world.blocks;
    const result=[];
    for(let z=Math.floor((top-longestBlock)/cellSize);z<=Math.floor((bottom+longestBlock)/cellSize);z++){
      const row=blockRows.get(z);if(!row)continue;
      for(let x=Math.floor((left-longestBlock)/cellSize);x<=Math.floor((right+longestBlock)/cellSize);x++){
        const group=row.get(x);if(group)for(const b of group)result.push(b);
      }
    }
    return result;
  }
  c.lineCap='round';
  for(const [width,color] of [[2,'#394658'],[-1,'#b3aba3']]){
    c.strokeStyle=color;
    for(const r of roads){if(width<0)c.strokeStyle=roadInk[r.roadClass]||color;c.lineWidth=Math.max(state?1.1/scale:1,r.w*.68+width);c.beginPath();c.moveTo(r.x1,r.z1);c.lineTo(r.x2,r.z2);c.stroke()}
  }
  function fit(canvas){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return null;const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h}}
  let atlasTransform=null,zoom=1,viewX=(bounds.minX+bounds.maxX)/2,viewZ=(bounds.minZ+bounds.maxZ)/2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const centerX=viewX,centerZ=viewZ;
  let streetScale=1,radarScale=1,radarX=centerX,radarZ=centerZ,miniTransform=null;
  try{const saved=Number(localStorage.getItem('leonida-drive.minimap-scale'));if(saved>0)streetScale=clamp(saved,.35,4)}catch{}
  function pinch(factor,from,to,wide){
    const t=wide?atlasTransform:miniTransform;
    if(!t||!Number.isFinite(factor)||factor<=0)return;
    if(!wide&&!radar){streetScale=clamp(streetScale*factor,.35,4);return}
    const old=wide?zoom:radarScale,next=clamp(old*factor,1,wide?(state?128:16):64);
    const k=t.k*next/old;
    const x=clamp(t.cx+(from.x-t.w/2)/t.k-(to.x-t.w/2)/k,bounds.minX,bounds.maxX);
    const z=clamp(t.cz+(from.y-t.h/2)/t.k-(to.y-t.h/2)/k,bounds.minZ,bounds.maxZ);
    if(wide){zoom=next;viewX=next===1?centerX:x;viewZ=next===1?centerZ:z}
    else{radarScale=next;radarX=next===1?centerX:x;radarZ=next===1?centerZ:z}
  }
  function saveMiniScale(){try{localStorage.setItem('leonida-drive.minimap-scale',String(streetScale))}catch{}}
  function zoomBy(delta,focus){
    zoom=clamp(zoom*delta,1,state?128:16);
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
    const overview=!wide&&radar,streetMini=!wide&&!overview;
    const p=game.player,k=wide?zoom*Math.min((w-18)/W,(h-18)/H):overview?radarScale*Math.min((w-18)/W,(h-18)/H):streetScale*w/170;
    const cx=wide?viewX:overview?radarX:p.x,cz=wide?viewZ:overview?radarZ:p.z;
    const px=x=>(x-cx)*k+w/2,pz=z=>(z-cz)*k+h/2;
    if(wide)atlasTransform={cx,cz,k,w,h};else miniTransform={cx,cz,k,w,h};
    const streetDetail=state&&(streetMini||(wide&&zoom>=8));
    ctx.fillStyle=state?'#2a5d82':'#182f40';ctx.fillRect(0,0,w,h);
    ctx.drawImage(streetDetail?base:sheet,px(bounds.minX),pz(bounds.minZ),W*k,H*k);
    if(state&&(streetMini||(wide&&zoom>1))){
      const minX=cx-w/(2*k),maxX=cx+w/(2*k),minZ=cz-h/(2*k),maxZ=cz+h/(2*k);
      if(streetDetail){
        ctx.fillStyle='#687575';
        for(const b of visibleBlocks(minX,maxX,minZ,maxZ)){
          const span=(b.w+b.d)*.5;
          if(b.x+span<minX||b.x-span>maxX||b.z+span<minZ||b.z-span>maxZ)continue;
          footprint(ctx,b,px(b.x),pz(b.z),k);
        }
      }
      const visibleRoads=roads.filter(r=>Math.min(r.x1,r.x2)<=maxX&&Math.max(r.x1,r.x2)>=minX&&Math.min(r.z1,r.z2)<=maxZ&&Math.max(r.z1,r.z2)>=minZ);
      ctx.lineCap='round';
      for(const outline of streetDetail?[true,false]:[false]){
        for(const r of visibleRoads){
          ctx.strokeStyle=outline?'#505c5f':roadInk[r.roadClass]||'#e2ddcc';
          ctx.lineWidth=Math.max(1,r.w*k*.78)+(outline?1.5:0);
          ctx.beginPath();ctx.moveTo(px(r.x1),pz(r.z1));ctx.lineTo(px(r.x2),pz(r.z2));ctx.stroke();
        }
      }
      if(streetDetail){
        ctx.lineWidth=1.4;ctx.strokeStyle='#42665b';
        for(const r of visibleRoads){
          if(!r.oneWay)continue;
          const dx=(r.x2-r.x1)*k,dz=(r.z2-r.z1)*k,len=Math.hypot(dx,dz);
          if(len<16)continue;
          const x=px((r.x1+r.x2)/2),z=pz((r.z1+r.z2)/2),u=dx/len,v=dz/len;
          ctx.beginPath();ctx.moveTo(x-2.4*u-2.1*v,z-2.4*v+2.1*u);ctx.lineTo(x+2.8*u,z+2.8*v);
          ctx.lineTo(x-2.4*u+2.1*v,z-2.4*v-2.1*u);ctx.stroke();
        }
      }
    }
    function line(points,col,width){if(points.length<2)return;ctx.beginPath();ctx.moveTo(px(points[0].x),pz(points[0].z));for(const q of points.slice(1))ctx.lineTo(px(q.x),pz(q.z));ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
    if(world.lantern&&(streetMini||wide&&zoom>=2)){
      const island=world.lantern;
      ctx.save();
      ctx.beginPath();
      for(const [i,p] of island.coastLine.entries()){
        if(i)ctx.lineTo(px(p.x),pz(p.z));else ctx.moveTo(px(p.x),pz(p.z));
      }
      ctx.closePath();ctx.fillStyle='#edce91';ctx.fill();
      ctx.beginPath();
      for(const [i,p] of island.coastLine.entries()){
        const x=px(p.x*.81+island.x*.19),z=pz(p.z*.81+island.z*.19);
        if(i)ctx.lineTo(x,z);else ctx.moveTo(x,z);
      }
      ctx.closePath();ctx.fillStyle='#9cae62';ctx.fill();
      line([island.port,...island.path],'#756450',Math.max(2.1,k*3.74));
      line([island.port,...island.path],'#fff5ce',Math.max(1.1,k*2.51));
      if(k>.18){
        const x=px(island.x),y=pz(island.z);
        ctx.beginPath();ctx.arc(x,y,Math.max(k*4,3),0,2*Math.PI);
        ctx.fillStyle='#c75637';ctx.fill();ctx.strokeStyle='#fff2da';ctx.lineWidth=1.54;ctx.stroke();
        if(k>.7){
          ctx.fillStyle='#25343d';ctx.font='bold 11px sans-serif';ctx.textAlign='center';
          ctx.fillText('Lantern Key',x,y-Math.max(11,k*9));
        }
      }
      ctx.restore();
    }
    if(wide&&state&&zoom>=4)drawStreetNames(ctx,namedStreets,atlasTransform);
    if(streetDetail){
      const visit=game.interior,site=visit&&venues.find(v=>v.id===visit.id),here=site?.sectionsById?.get(visit.section),connector=visit?.connector||visit?.passage;
      ctx.save();
      for(const venue of venues)for(const room of venue.footprints||[]){
        const activeSite=site===venue&&!connector;
        if(room.floor!==(activeSite?here?.floor:0))continue;
        const x=px(room.center.x),z=pz(room.center.z),r=(room.w+room.d)*k*.5;
        if(x+r<0||x-r>w||z+r<0||z-r>h)continue;
        ctx.beginPath();room.outline.forEach((p,i)=>i?ctx.lineTo(px(p.x),pz(p.z)):ctx.moveTo(px(p.x),pz(p.z)));ctx.closePath();
        ctx.fillStyle=room===here?'rgba(84,159,151,.74)':venue.type==='zoo'?'rgba(98,131,85,.51)':'rgba(100,124,130,.55)';
        ctx.fill();ctx.strokeStyle=room===here?'#b2ebd9':'#b0b8aa';ctx.lineWidth=room===here?1.9:.8;ctx.stroke();
        if(wide&&k*Math.min(room.w,room.d)>88){
          ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.lineWidth=2.8;ctx.strokeStyle='#405453';ctx.fillStyle='#e7e8cf';
          ctx.strokeText(room.name,x,z,room.w*k*.84);ctx.fillText(room.name,x,z,room.w*k*.84);
        }
      }
      if(site&&connector){
        const l=site.links.find(l=>l.a===visit.section&&l.b===connector.to||l.b===visit.section&&l.a===connector.to);
        if(l){line(l.points,'#375d60',4);line(l.points,'#a4dfce',1.8)}
      }
      if(wide&&site){
        const label=connector?'Connecting passage':here?.levelName;
        if(label){ctx.font='bold 11px sans-serif';ctx.textAlign='left';const width=ctx.measureText(label).width+14;
          ctx.fillStyle='#2e4549';ctx.fillRect(9,h-27,width,19);ctx.fillStyle='#e4ead7';ctx.fillText(label,16,h-14);}
      }
      ctx.restore();
    }
    if(wide)transitMarkers=[];
    if(world.transitSites&&(streetMini||wide&&zoom>=2&&venueFilter==='all')){
      ctx.save();
      ctx.setLineDash([5,3]);
      for(const path of world.railTracks)line(path.nodes,'#6ccbc6',wide?1.75:1.4);
      for(const path of world.islandLine?.courses||[])line(path.points,'#ffe2a9',wide?2.0:1.6);
      ctx.setLineDash([]);
      for(const stop of stations){
        const x=px(stop.x),y=pz(stop.z);
        if(x<0||x>w||y<0||y>h)continue;
        const r=wide?8:6;
        ctx.fillStyle=stop.ferry?'#1e526c':stop.rail?'#1f6867':'#a54e39';
        ctx.strokeStyle='#fff3dc';ctx.lineWidth=1.4;
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#fff3dc';ctx.font='bold '+(r+2)+'px sans-serif';ctx.textAlign='center';
        ctx.fillText(stop.ferry?'F':stop.rail?'R':'B',x,y+r*.43);
        if(wide)transitMarkers.push({stop,x,y});
      }
      ctx.restore();
    }
    if(wide)trailMarkers=[];
    if(world.trails&&(streetMini||wide&&(venueFilter==='trails'||venueFilter==='all'))){
      ctx.save();
      for(const trail of world.trails){
        const q=trail.road,x=px(q.x),y=pz(q.z);
        const b=trailExtents.get(trail.id);
        if((streetMini||zoom>1||venueFilter==='trails')&&px(b.x1)>=0&&px(b.x0)<=w&&pz(b.z1)>=0&&pz(b.z0)<=h){
          ctx.setLineDash([3,3]);line(trail.points,'#f3d99c',wide?1.5:2);ctx.setLineDash([]);
        }
        if(x<0||x>w||y<0||y>h)continue;
        const r=wide?6:4;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y+r*.72);ctx.lineTo(x-r,y+r*.72);ctx.closePath();
        ctx.fillStyle='#244c42';ctx.fill();ctx.strokeStyle='#ffe6ac';ctx.lineWidth=1.6;ctx.stroke();
        if(wide)trailMarkers.push({id:trail.id,x,y});
      }
      ctx.restore();
    }
    const tint=pin?'#7aefd9':'#ffcf77';
    line(route,'#25263d',wide?5:5);line(route,tint,wide?2.7:2.6);
    if(wide&&zoom>=4){
      ctx.save();ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const drawn=[];
      for(const g of exitGroups.values()){
        const tx=px(g.x/g.weight),ty=pz(g.z/g.weight)-13,label='EXIT '+g.number,bw=ctx.measureText(label).width+9;
        if(tx-bw/2<2||tx+bw/2>w-2||ty<9||ty>h-9||drawn.some(p=>Math.abs(tx-p.x)<bw+4&&Math.abs(ty-p.y)<18))continue;
        ctx.fillStyle='#215340';ctx.fillRect(tx-bw/2,ty-7,bw,14);
        ctx.strokeStyle='#e4e8c6';ctx.lineWidth=1;ctx.strokeRect(tx-bw/2,ty-7,bw,14);
        ctx.fillStyle='#f1f5df';ctx.fillText(label,tx,ty+.5);drawn.push({x:tx,y:ty});
      }
      ctx.restore();
    }
    if(wide){
      placeMarkers=[];
      for(const q of world.places){
        if(venueFilter!=='all'&&!(venueFilter==='north'&&q.northCounty))continue;
        if(q.fieldSite&&venueFilter!=='north'||venueIds.has(q.id)||world.trails?.some(t=>t.id===q.id))continue;
        const x=px(q.x),y=pz(q.z);
        if(x<0||x>w||y<0||y>h)continue;
        placeMarkers.push({place:q,x,y});ctx.fillStyle='#e9d9c2';ctx.strokeStyle='#24334c';ctx.lineWidth=1.3;
        ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
    }
    if(wide&&state){
      const labels=venueFilter==='north'?placeMarkers.map(m=>[m.place.id,m.place.name]):
        [['cypresssquare','CYPRESS SQUARE'],['redlandexchange','REDLAND EXCHANGE'],['park','MT. KALAGA'],['sugar','AMBROSIA'],['gellhorn','PORT GELLHORN'],['downtown','VICE CITY'],['marsh','GRASSRIVERS'],['marina','LEONIDA KEYS']];
      ctx.save();ctx.font='bold '+(zoom>1?12:9)+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=2.7;ctx.lineJoin='round';
      const placed=[];
      for(const [id,label] of labels){
        const place=world.places.find(q=>q.id===id);if(!place)continue;
        const half=ctx.measureText(label).width/2,tx=px(place.x),ty=pz(place.z)-8;
        if(tx-half<1||tx+half>w-1||ty<10||ty>h-2||placed.some(p=>Math.abs(p.y-ty)<12&&Math.abs(p.x-tx)<p.half+half+3))continue;
        placed.push({x:tx,y:ty,half});ctx.strokeStyle='rgba(30,47,51,.90)';ctx.fillStyle='#fff5d8';ctx.strokeText(label,tx,ty);ctx.fillText(label,tx,ty);
      }
      ctx.restore();
    }
    if(streetDetail&&world.oceanHotel&&(!wide||k>.44)){
      // Show the footprint and orientation of each marked bay on close street views.
      const site=world.oceanHotel;
      for(const bay of [site.garage,site.curb,site.dropoff]){
        const x=px(bay.x),z=pz(bay.z);
        if(x<-10||x>w+10||z<-10||z>h+10)continue;
        ctx.save();ctx.translate(x,z);ctx.rotate(bay.a);
        ctx.fillStyle='#577b73';ctx.strokeStyle='#fff3ca';ctx.lineWidth=1;
        const bw=Math.max(4,3.2*k),bl=Math.max(7,6.8*k);
        ctx.fillRect(-bw/2,-bl/2,bw,bl);ctx.strokeRect(-bw/2,-bl/2,bw,bl);
        ctx.restore();
      }
    }
    for(const [q,color] of [[game.target,'#ffca78'],[pin,'#7aefd9']]){
      if(!q)continue;ctx.save();ctx.translate(px(q.x),pz(q.z));ctx.rotate(Math.PI/4);ctx.fillStyle=color;ctx.strokeStyle='#2e2630';ctx.lineWidth=1.8;const r=wide&&q===pin?6:4.5;ctx.fillRect(-r,-r,2*r,2*r);ctx.strokeRect(-r,-r,2*r,2*r);ctx.restore()
    }
    const storySymbols=!wide||venueFilter==='all'?storyMapSymbols(game):[];
    if(venues.length||fieldSites.length||storySymbols.length){
      const showFields=!wide||venueFilter==='all'||venueFilter==='field';
      const eligible=showFields?venues.concat(fieldSites,storySymbols):venues.concat(storySymbols);
      const marks=layoutVenueMarkers(eligible,{cx,cz,k,w,h},{radius:wide?9.7:overview?6.6:7.0,circular:streetMini,player:p,filter:wide?venueFilter:'all'});
      const contacts=marks.filter(m=>storySymbols.includes(m.venue)),sites=marks.filter(m=>!storySymbols.includes(m.venue));
      if(wide){atlasMarkers=sites;atlasContacts=contacts}else{miniMarkers=sites;miniContacts=contacts}
      for(const m of marks){
        ctx.beginPath();ctx.moveTo(m.ax,m.ay);ctx.lineTo(m.x,m.y);ctx.lineWidth=2.4;ctx.strokeStyle='#283b42';ctx.stroke();
        ctx.lineWidth=1;ctx.strokeStyle='#fff1d5';ctx.stroke();ctx.beginPath();ctx.arc(m.ax,m.ay,1.5,0,Math.PI*2);ctx.fillStyle='#263a42';ctx.fill();
      }
      for(const m of sites)venueIcon(ctx,m.venue.type,m.x,m.y,m.radius,pin?.place?.id===m.venue.id);
      for(const m of contacts)drawStoryMapSymbol(ctx,m.venue,m.x,m.y,m.radius);
      if(wide)storyLabels=drawStoryMapLabels(ctx,contacts,marks.concat({x:px(p.x),y:pz(p.z),radius:8}),w,h);
      const selected=pin?.place||pin;
      const tracked=streetMini&&storySymbols.find(s=>s.kind===selected?.kind&&
        (s.kind==='story'||'story-choice-'+s.id===selected.id));
      if(streetMini&&((tracked&&!contacts.some(m=>m.venue===tracked))||(!marks.length&&venues.length))){
        // Keep the compass pointed at the selected contact as they leave the street view.
        const v=tracked||fieldSites.find(v=>v.id===pin?.place?.id)||venues.find(v=>v.id===pin?.place?.id)||venues.reduce((best,q)=>Math.hypot(q.door.x-p.x,q.door.z-p.z)<Math.hypot(best.door.x-p.x,best.door.z-p.z)?q:best);
        const dx=v.door.x-p.x,dz=v.door.z-p.z,d=Math.hypot(dx,dz)||1,r=Math.min(w,h)/2;
        const x=w/2+dx/d*(r-10),y=h/2+dz/d*(r-10);ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dz,dx));
        ctx.fillStyle='#fff3d6';ctx.strokeStyle='#21343a';ctx.lineWidth=1.35;ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(4.2,-3.5);ctx.lineTo(4.2,3.5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
        if(tracked)drawStoryMapSymbol(ctx,tracked,x,y,5.8);else venueIcon(ctx,v.type,x,y,5.8);
      }
    }else if(wide){atlasMarkers=[];atlasContacts=[];storyLabels=[]}else{miniMarkers=[];miniContacts=[]}
    if(streetMini){
      ctx.fillStyle=game.time%1>.5?'#ff8888':'#83aaff';
      function responder(at){ctx.beginPath();ctx.arc(px(at.x),pz(at.z),2,0,Math.PI*2);ctx.fill()}
      for(const car of game.cars)if(car.driver==='police'&&car.policeDuty==='response'&&!car.officerOnFoot)responder(car);
      for(const p of game.people||[])if(p.dutyOfficer&&p.responding)responder(p);
    }
    if(game.heat>=4)for(const unit of game.policeAir||[]){
      if(!['launch','enroute','orbit'].includes(unit.phase))continue;
      const x=px(unit.x),z=pz(unit.z);if(x<-8||z<-8||x>w+8||z>h+8)continue;
      ctx.save();ctx.strokeStyle='#253548';ctx.fillStyle='#8bd2ee';ctx.lineWidth=2;ctx.translate(x,z);ctx.rotate(unit.a);
      ctx.beginPath();ctx.ellipse(0,0,3.0,4.0,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,3);ctx.lineTo(0,7);ctx.moveTo(-6,-1);ctx.lineTo(6,-1);ctx.strokeStyle='#f4f2d9';ctx.lineWidth=1.6;ctx.stroke();ctx.restore();
    }
    if(wide){
      const other=game.switchDestination;
      if(other&&Math.hypot(other.x-p.x,other.z-p.z)*k>12){
        const x=px(other.x),y=pz(other.z);
        if(x>=0&&x<w&&y>=0&&y<h){
          ctx.save();ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);
          ctx.fillStyle=other.name==='Jason'?'#296859':'#894269';ctx.fill();
          ctx.strokeStyle='#fff2d7';ctx.lineWidth=1.5;ctx.stroke();
          ctx.fillStyle='#fff7ed';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.fillText(displayName(other.name)[0],x,y);ctx.restore();
        }
      }
    }
    ctx.save();ctx.translate(px(p.x),pz(p.z));ctx.rotate(p.a);ctx.fillStyle='white';ctx.strokeStyle='#332942';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5.2,5.4);ctx.lineTo(0,3.3);ctx.lineTo(-5.2,5.4);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    ctx.fillStyle='#fff5df';ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.shadowColor='#000';ctx.shadowBlur=3;ctx.fillText('N',wide||overview?12:w/2,wide||overview?14:12);ctx.shadowBlur=0;
    if(wide)drawAtlasScale(ctx,k,w,h);
  }
  function pick(x,y){
    if(!atlasTransform)return;
    const {cx,cz,k,w,h}=atlasTransform;
    const point={x:cx+(x-w/2)/k,z:cz+(y-h/2)/k};
    if(point.x<bounds.minX||point.x>bounds.maxX||point.z<bounds.minZ||point.z>bounds.maxZ)return;
    return point;
  }
  return {
    zoomBy,pan,pick,pinch,saveMiniScale,
    transitAt:(x,y)=>transitMarkers.find(t=>Math.hypot(t.x-x,t.y-y)<10)?.stop,
    trailAt:(x,y)=>trailMarkers.find(t=>Math.hypot(t.x-x,t.y-y)<10)?.id,
    placeAt:(x,y)=>{
      let best=null,distance=8;
      for(const m of placeMarkers){
        const d=Math.hypot(m.x-x,m.y-y);
        if(d<distance){best=m.place;distance=d}
      }
      return best;
    },
    contactAt:(x,y)=>hitVenue(atlasContacts,x,y,5)||storyLabels.find(box=>x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom)?.entry||null,
    radarContactAt:(x,y)=>radar?hitVenue(miniContacts,x,y,4):null,
    venueAt:(x,y)=>hitVenue(atlasMarkers,x,y,4),
    radarVenueAt:(x,y)=>radar?hitVenue(miniMarkers,x,y,4):null,
    setRadar(value){radar=value;miniMarkers=[];miniContacts=[]},
    setVenueFilter(value){
      venueFilter=value;atlasMarkers=[];atlasContacts=[];storyLabels=[];placeMarkers=[];zoomBy(1/zoom);
      if(value!=='north'||!atlasTransform)return;
      const county=world.places.filter(p=>p.northCounty);
      if(!county.length)return;
      const xs=county.map(p=>p.x),zs=county.map(p=>p.z);
      const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
      const {w,h}=atlasTransform,base=Math.min((w-18)/W,(h-18)/H);
      const fit=Math.min((w-40)/(x1-x0+600),(h-40)/(z1-z0+500))/base;
      zoomBy(fit,{x:(x0+x1)/2,z:(z0+z1)/2});
    },
    focusPlace(p){if(state)zoomBy(Math.max(1,4/zoom),p);},
    focusPlayer(p){zoomBy(Math.max(1,(state?32:2)/zoom),p);},
    drawMini:(g,r,p)=>paint(mini,g,r,p,false),
    drawBig:(g,r,p)=>paint(big,g,r,p,true),
    sheet
  }

}
export function createAerial(canvas,world,maps){
 const ctx=canvas.getContext('2d');
 const plans=new WeakMap();
 function floorPlan(room,time){
   const {scene,place,site}=room,[l,r,n,s]=scene.bounds;
   let plan=plans.get(scene);
   if(!plan){plan={canvas:document.createElement('canvas'),time:-Infinity};plans.set(scene,plan)}
   if(time-plan.time<.45)return plan.canvas;
   const tile=plan.canvas,scale=10;
   const width=Math.ceil((r-l)*scale),height=Math.ceil((s-n)*scale);
   if(tile.width!==width||tile.height!==height){tile.width=width;tile.height=height}
   const g=tile.getContext('2d');if(!g)return null;
   g.setTransform(scale,0,0,scale,-l*scale,-n*scale);g.fillStyle=site.type==='zoo'?'#809568':'#98a5a0';g.fillRect(l,n,r-l,s-n);
   // Cut the roofs away. Tank rims, tables, foliage and ambient actors all
   // come from the same world art as the street-level view.
   const faces=[];
   for(const layer of [scene.walls,scene.faces])for(const f of layer){
     if(f.ctr[1]>2.55||f.ctr[1]<-.05||Math.abs(f.n[1])<.04)continue;
     faces.push(f);
   }
   faces.sort((a,b)=>a.ctr[1]-b.ctr[1]);
   for(const f of faces){
     const pts=f.pts;g.fillStyle=f.tex?'#a2b5ad':f.col;
     g.beginPath();g.moveTo(pts[0][0],pts[0][2]);
     for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][2]);
     g.closePath();g.fill();
   }
   g.lineWidth=.12;g.strokeStyle='#173e4477';
   for(const box of scene.obstacles)g.strokeRect(box.l,box.n,box.r-box.l,box.s-box.n);
   g.strokeStyle='#344e50';g.lineWidth=.36;
   g.beginPath();g.moveTo(l,n);g.lineTo(l,s);g.moveTo(r,n);g.lineTo(r,s);
   const openings=[...(scene.gates||[])];
   if(!place.id||place.id==='entry')openings.push(site.entryLocal||place.entryLocal);
   for(const edge of [n,s]){
     let prev=l;
     for(const q of openings.filter(q=>q&&Math.abs(q.z-edge)<1).sort((a,b)=>a.x-b.x)){
       const half=(q.width||3.5)*.5;g.moveTo(prev,edge);g.lineTo(q.x-half,edge);prev=q.x+half;
     }
     g.moveTo(prev,edge);g.lineTo(r,edge);
   }
   g.stroke();plan.time=time;return tile;
 }
 function drawRooms(rooms,time){
   for(const site of new Set(rooms.map(room=>room.site)))for(const link of site.links||[]){
     const [a,b]=link.points;
     ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(b.x,b.z);
     ctx.lineWidth=3.65;ctx.strokeStyle='#506c65';ctx.stroke();
     ctx.lineWidth=3.24;ctx.strokeStyle='#c9baa0';ctx.stroke();
   }
   for(const room of rooms){
     const plan=floorPlan(room,time);if(!plan)continue;
     const [l,r,n,s]=room.scene.bounds;
     ctx.save();ctx.transform(room.c,room.s,-room.s,room.c,room.x,room.z);ctx.drawImage(plan,l,n,r-l,s-n);ctx.restore();
   }
 }
 function drawWalker(person){
   ctx.save();ctx.translate(person.x,person.z);ctx.rotate(person.a||0);
   ctx.fillStyle='#323e46';ctx.fillRect(-.27,.03,.54,.41);
   ctx.fillStyle=person.color||'#bd7555';ctx.beginPath();ctx.ellipse(0,0,.46,.31,0,0,Math.PI*2);ctx.fill();
   ctx.beginPath();ctx.arc(0,-.14,.20,0,Math.PI*2);ctx.fillStyle='#65483a';ctx.fill();
   ctx.beginPath();ctx.moveTo(-.15,-.51);ctx.lineTo(0,-.82);ctx.lineTo(.15,-.51);ctx.fillStyle='#fff0ce';ctx.fill();ctx.restore();
 }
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
  const profile=vehicleDamageProfile(car);
  const point=(x,z,y)=>{const [u,,v]=deformVehiclePoint([x,y,z],profile);return [u,v]};
  function panel(points,color,height,outline=false){
   ctx.beginPath();points.forEach(([x,z],i)=>{const [u,v]=point(x,z,height);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)});
   ctx.closePath();ctx.fillStyle=color;ctx.fill();if(outline){ctx.strokeStyle='#352c33';ctx.lineWidth=.12;ctx.stroke()}
  }
  const edge=[[-.88,-2.16],[0,-2.16],[.88,-2.16],[1,-1.36],[1,-.55],[1,.1],[1,1.3],[.88,2.16],[0,2.16],[-.88,2.16],[-1,1.3],[-1,.1],[-1,-.55],[-1,-1.36]];
  panel(edge,car.color||'#bf6052',.69,true);
  panel([[-.85,-1.09],[.85,-1.09],[.7,-.39],[-.7,-.39]],front>.55?'#394e59':'#5e97a5',1.05);
  for(const side of [-1,1])for(const end of [0,1]){
   const z=end?2.13:-2.13,inward=end?-.15:.15;
   const broken=panelDepth(profile,end,side*.65)>((side<0)===(end===0)?.26:.48);
   panel([[side*.90,z],[side*.37,z],[side*.37,z+inward],[side*.90,z+inward]],broken?'#322f33':end?'#d75c54':'#f9dfa3',.68);
  }
 }
 return function(frame){const p=frame.player,w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,1.6);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#1d3948';ctx.fillRect(0,0,w,h);const k=Math.max(3,Math.min(w,h)/59),b=world.bounds;
 ctx.save();ctx.translate(w/2,h*.60);ctx.scale(k,k);ctx.rotate(-Math.atan2(frame.cam.tx-frame.cam.x,frame.cam.z-frame.cam.tz));ctx.translate(-p.x,-p.z);ctx.drawImage(maps.sheet,b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
 if(frame.rooms?.length)drawRooms(frame.rooms,frame.time||0);
 const dot=(q,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.z,r,0,Math.PI*2);ctx.fill()};
 if(frame.wildlife){
   const triangles=[];
   for(const animal of frame.wildlife.animals){
     if(Math.hypot(animal.x-p.x,animal.z-p.z)>Math.hypot(w,h)/k*.62)continue;
     frame.wildlife.triangles(animal,frame.wildlife.time,1,(a,b,c,col)=>{
       triangles.push([(a[1]+b[1]+c[1])/3,a[0],a[2],b[0],b[2],c[0],c[2],col]);
     });
   }
   triangles.sort((a,b)=>a[0]-b[0]);
   for(const [,x,z,x2,z2,x3,z3,col] of triangles){
     ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x2,z2);ctx.lineTo(x3,z3);ctx.closePath();ctx.fill();
   }
 }
 if(frame.target){ctx.strokeStyle='#ffd47a';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(frame.target.x,frame.target.z,3.5,0,Math.PI*2);ctx.stroke()}
 for(const q of frame.items||[])dot(q,.6,'#ffd47a');for(const q of frame.people){if(q.lead)drawWalker(q);else dot(q,.42,q.color||'#ffb198')}
 for(const car of frame.cars){ctx.save();ctx.translate(car.x,car.z);ctx.rotate(car.a);drawCar(car);ctx.restore()}
 for(const u of frame.airUnits||[]){
   if(u.phase==='parked'||Math.hypot(u.x-p.x,u.z-p.z)>90)continue;
   if(u.beam)dot(u.beam,u.beam.r,'rgba(244,244,192,.32)');
   ctx.save();ctx.translate(u.x,u.z);ctx.rotate(u.a);ctx.fillStyle='#425b68';ctx.beginPath();ctx.ellipse(0,0,1.25,2.75,0,0,Math.PI*2);ctx.fill();
   ctx.fillRect(-.23,1,.46,4.6);ctx.rotate(u.rotor);ctx.fillStyle='#a8bebd';ctx.fillRect(-4.8,-.13,9.6,.26);ctx.fillRect(-.13,-4.8,.26,9.6);ctx.restore();
 }
 ctx.restore()}
}
