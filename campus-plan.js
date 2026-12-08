import {bindMapGestures} from './map-gestures.js';
import {displayMetres,routeMetres,walkTime} from './campus-network.js';
import {routeToNode} from './venue-routes.js';
import {campusDistances} from './campus-distances.js';
export const planMarkup='<section class="floorSheet" hidden><header><div><small></small><h2>Floor plan</h2></div><button class="streetMap">World map</button><button class="floorClose">Back</button></header><div class="campusBrowse"><label>Wing or floor <select class="wingSelect"></select></label><button class="connections">Wing map</button><button class="wingWalk" hidden>Follow signs</button></div><div class="floorBody"><canvas class="floorMap" aria-label="Floor plan with paths and entrances"></canvas><div class="floorList"></div></div><footer><span class="floorCaption"></span><button class="walkTo" disabled>Walk there</button></footer><div class="tourBar"><button class="tourToggle"></button><span class="tourStats"></span></div></section>';
export function bindCampusPlan(root,api){
  const el=s=>root.querySelector(s),sheet=el('.floorSheet'),picker=el('.wingSelect'),follow=el('.wingWalk'),map=el('.floorMap'),list=el('.floorList'),walk=el('.walkTo'),caption=el('.floorCaption'),tourButton=el('.tourToggle'),stats=el('.tourStats');
  const {campus,venue}=api,multi=campus.sections.length>1;
  let preview=null,chosen=null,viewScene=null,viewId=null,dots=[],overview=false;
  let magnification=1,offsetX=0,offsetY=0;
  function clampView(w,h){
    offsetX=Math.min(0,Math.max(w*(1-magnification),offsetX));
    offsetY=Math.min(0,Math.max(h*(1-magnification),offsetY));
  }
  function resetView(){magnification=1;offsetX=offsetY=0}
  function pickPosition(e){
    const r=map.getBoundingClientRect();
    return {x:(e.clientX-r.left-offsetX)/magnification,y:(e.clientY-r.top-offsetY)/magnification};
  }
  bindMapGestures(map,{
    scale(factor,from,to){
      const next=Math.max(1,Math.min(6,magnification*factor)),ratio=next/magnification;
      offsetX=to.x-(from.x-offsetX)*ratio;offsetY=to.y-(from.y-offsetY)*ratio;
      magnification=next;paint();
    },
    pan(dx,dy){if(magnification>1){offsetX+=dx;offsetY+=dy;paint()}}
  });
  const levelOf=s=>venue.sectionsById?.get(s.id)?.levelName||s.level||'Ground level';
  const names=new Map(campus.sections.map(s=>[s.id,s.name]));
  const text=n=>n.to?('Passage to '+names.get(n.to)):(n.zone?n.zone+' · ':'')+n.label;
  function select(n){
    chosen=n;const {player,section}=api.current(),local=section.id===viewId;
    preview=local?routeToNode(viewScene,player,n):null;
    walk.disabled=local&&preview===null;walk.textContent=local?'Walk there':'Walk to stop';
    for(const b of list.children)b.setAttribute('aria-pressed',String(dots[+b.dataset.index]===n));
    caption.textContent=local?(preview===null?'This approach is blocked.':(n.zone||n.label||names.get(n.to))+' · '+displayMetres(routeMetres(player,preview))):'Follow connecting passages to '+names.get(viewId)+'.';
    paint();
  }
  function paint(){
    if(sheet.hidden||!viewScene)return;
    const rect=map.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
    const dpi=Math.min(2,devicePixelRatio||1);map.width=Math.round(w*dpi);map.height=Math.round(h*dpi);
    const c=map.getContext('2d');clampView(w,h);c.scale(dpi,dpi);c.translate(offsetX,offsetY);c.scale(magnification,magnification);
    if(overview){paintConnections(c,w,h);return}
    const [l,r,n,s]=viewScene.bounds,k=Math.min((w-22)/(r-l),(h-22)/(s-n)),px=x=>(w-(r-l)*k)/2+(x-l)*k,pz=z=>(h-(s-n)*k)/2+(z-n)*k;
    c.fillStyle='#172f36';c.fillRect(0,0,w,h);c.fillStyle='#b3c7b9';c.fillRect(px(l),pz(n),(r-l)*k,(s-n)*k);
    c.fillStyle='#57766a';for(const o of viewScene.obstacles)c.fillRect(px(o.l),pz(o.n),Math.max(.8,(o.r-o.l)*k),Math.max(.8,(o.s-o.n)*k));
    function line(points,ink,width){if(points.length<2)return;c.strokeStyle=ink;c.lineWidth=width;c.beginPath();points.forEach((p,i)=>i?c.lineTo(px(p.x),pz(p.z)):c.moveTo(px(p.x),pz(p.z)));c.stroke()}
    for(const path of viewScene.walkPaths||[])line(path,'#ece9d5',Math.max(1,k*1.4));
    const {player,section}=api.current();
    if(preview&&section.id===viewId)line([player,...preview],'#e99632',3);
    for(const node of dots){
      const x=px(node.x),y=pz(node.z),sz=node===chosen?5:node.to?4:2.7;
      c.beginPath();c.fillStyle=node===chosen?'#ffb957':node.to?'#195b79':api.visited(viewId,node)?'#4a7963':'#fff3d8';c.strokeStyle='#2b4541';c.lineWidth=.9;
      if(node.to)c.rect(x-sz,y-sz,2*sz,2*sz);else c.arc(x,y,sz,0,Math.PI*2);c.fill();c.stroke();
    }
    if(section.id===viewId){c.save();c.translate(px(player.x),pz(player.z));c.rotate(player.a);c.fillStyle='#244c85';c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-7);c.lineTo(4.6,4.7);c.lineTo(0,2.5);c.lineTo(-4.6,4.7);c.closePath();c.fill();c.stroke();c.restore()}
    map.onclick=e=>{if(!dots.length)return;const {x,y}=pickPosition(e),d=p=>Math.hypot(px(p.x)-x,pz(p.z)-y);select(dots.reduce((a,b)=>d(a)<d(b)?a:b))};
  }
  function paintConnections(c,w,h){
    const here=api.current().section.id,hasFloors=campus.sections.some(s=>Number.isFinite(s.floor));
    const columns=campus.sections.length<6?2:3,rows=Math.ceil(campus.sections.length/columns);
    const points=new Map();
    campus.sections.forEach((s,i)=>{
      let row=Math.floor(i/columns),column=i%columns,rowCount=rows;
      if(hasFloors){
        const floor=Math.max(1,Number(s.floor)||1);
        const group=campus.sections.filter(v=>(v.floor||1)===floor);
        row=floor-1;rowCount=Math.max(...campus.sections.map(v=>v.floor||1));
        column=(group.indexOf(s)+.5)*columns/group.length-.5;
      }else if(row%2)column=columns-1-column;
      points.set(s.id,{x:18+(column+.5)*(w-36)/columns,y:6+(row+.5)*(h-12)/rowCount});
    });
    c.fillStyle='#19363b';c.fillRect(0,0,w,h);
    c.lineWidth=1.75;c.strokeStyle='#77938c';
    for(const link of campus.links){
      const a=points.get(link.a),b=points.get(link.b);if(!a||!b)continue;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
    }
    c.textAlign='center';c.textBaseline='middle';c.font='bold 11px system-ui';
    campus.sections.forEach((s,i)=>{
      const spot=points.get(s.id);
      c.beginPath();c.fillStyle=s.id===here?'#f2c783':'#c9d9c8';c.arc(spot.x,spot.y,Math.min(10,h/rows*.31),0,2*Math.PI);c.fill();
      c.fillStyle='#173640';c.fillText(i+1,spot.x,spot.y+.3);
    });
    map.onclick=e=>{const {x,y}=pickPosition(e);
      let best=null,d=22;for(const [id,at] of points){const delta=Math.hypot(at.x-x,at.y-y);if(delta<d){best=id;d=delta}}
      if(best)show(best);
    };
  }
  function overviewMap(){
    resetView();overview=true;chosen=preview=null;follow.hidden=true;walk.disabled=true;
    el('.connections').textContent='Local plan';sheet.querySelector('h2').textContent='Wing map';sheet.querySelector('small').textContent=venue.name;
    const here=api.current().section.id;list.replaceChildren();
    campus.sections.forEach((s,i)=>{const b=document.createElement('button');b.textContent=(i+1)+' · '+s.name+' · '+levelOf(s)+(s.id===here?' · You are here':'');b.onclick=()=>show(s.id);list.append(b)});
    caption.textContent='Lines show connecting passages. Select a wing to open its floor plan.';paint();
  }
  el('.connections').onclick=()=>overview?show(picker.value):overviewMap();
  function show(id){
    resetView();const {section,scene}=api.current();viewId=id;picker.value=id;overview=false;el('.connections').textContent='Wing map';sheet.querySelector('h2').textContent='Floor plan';chosen=preview=null;
    viewScene=id===section.id?scene:api.preview(id);
    dots=[...viewScene.nodes,...(viewScene.gates||[])];
    const local=id===section.id;follow.hidden=local;list.replaceChildren();
    sheet.querySelector('small').textContent=venue.name+' · '+names.get(id);
    caption.textContent=local?'Choose a stop or a passage.':'Choose a stop or follow the signs to this wing.';
    dots.forEach((n,i)=>{const b=document.createElement('button');b.dataset.index=i;b.textContent=(api.visited(id,n)?'✓ ':'')+text(n);b.onclick=()=>select(n);list.append(b)});
    walk.disabled=true;walk.textContent='Walk there';paint();
  }
  function open(){
    const {section}=api.current();api.pauseWalk();sheet.hidden=false;picker.replaceChildren();
    const groups=new Map();
    for(const sec of campus.sections){
      const level=levelOf(sec);let group=groups.get(level);
      if(!group){group=document.createElement('optgroup');group.label=level;picker.append(group);groups.set(level,group)}
      const o=document.createElement('option');o.value=sec.id;o.textContent=sec.name+(sec.id===section.id?' · You are here':'');group.append(o);
    }
    picker.value=section.id;show(section.id);
    const tour=api.tour(),m=campusDistances[venue.id]??campusDistances[venue.type];
    tourButton.textContent=tour.done?'Walk tour again':tour.active?'Pause full tour':tour.started?'Continue full tour':'Start full walking tour';
    stats.textContent=m?'Full walk '+displayMetres(m)+' · '+walkTime(m)+(tour.metres>1?' · Walked '+displayMetres(tour.metres):''):'';
  }
  function close(){sheet.hidden=true;viewScene=null;preview=chosen=null;dots=[];api.onClose?.();root.focus({preventScroll:true})}
  picker.onchange=()=>show(picker.value);
  el('.streetMap').onclick=()=>api.worldMap();
  follow.onclick=()=>{const id=viewId;close();api.navigate(id)};
  walk.onclick=()=>{if(!chosen)return;const id=viewId,n=chosen;close();api.navigate(id,n)};
  tourButton.onclick=()=>{close();api.toggleTour()};
  el('.floorClose').onclick=()=>{close();api.resumeWalk()};
  el('.campusBrowse').hidden=!multi;
  return {open,close,paint,get visible(){return !sheet.hidden},destroy(){viewScene=null;preview=null;dots=[];map.onclick=null}};
}
