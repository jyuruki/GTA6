import {actorColor} from './human-appearance.js';
import {panelShading,studioMesh} from './studio-mesh.js';
import {actorKey,actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
import {outfits,outfitFor,changeItem,glasses,clothesBySlot,fitPatterns,patternLibrary,patternsReady} from './clothes.js';

// Draw only when the player changes an outfit or rotates the preview. A small
// CPU depth buffer works with the Canvas fallback and needs no second GL context.
// Retain a single posed model per preview, outside the street's mesh cache.
// Turning it only changes the camera and the studio lights.
const staged=new WeakMap();
function fitting(canvas,person){
  const key=actorKey(person);
  const found=staged.get(canvas);
  if(found?.key===key)return found;
  const mesh=actorGeometry(person,true,false),motion=actorMovement(person,1.3,mesh);
  const vertices=mesh.vertices.map(v=>articulatePoint(v,motion));
  const faces=mesh.faces.map(f=>({ids:f.ids,slot:f.finish,color:f.color}));
  const panels=panelShading({vertices,faces});
  const colors=new Map();
  for(let i=0;i<faces.length;i++){
    const face=faces[i],value=parseInt(face.color.slice(1),16);
    if(!colors.has(value))colors.set(value,[value>>16,value>>8&255,value&255]);
    face.base=colors.get(value);
    face.normals=panels[i].corners;
    face.ambient=face.ids.map(id=>1-.024*(mesh.occlusion?.[id]||0));
  }
  const frame={key,vertices,faces};
  staged.set(canvas,frame);
  return frame;
}

export function portrait(canvas,person,angle,detail=null){
  const {vertices,faces}=fitting(canvas,person);
  const [center,height,width,pitch]={
    eyes:[1.622,.48,.304,.015],shoes:[.189,.52,.546,.31],top:[1.269,.835,.793,.026],
    bottom:[.543,1.116,.565,.035],looks:[1.46,.876,.73,.02]
  }[detail]||[.94,1.98,.746,.037];
  const scale=Math.min(canvas.height/height,canvas.width/width);
  drawPreview(canvas,vertices,faces,angle,scale,canvas.height*.5+center*scale,pitch);
}

// Warm softbox and cooler fill on the turned cheek. Interpolate the baked
// visibility and highlight at the corners, keeping actual fabric seams sharp.
function softbox(dst,f,i,sign,s,c,sn,cs){
  const [u,v,w]=f.normals[i],d=s*u+c*w;
  const x=sign*(s*w-c*u),y=-sign*(cs*v+sn*d),z=sign*(d*cs-sn*v);
  const key=Math.max(0,x*.43+y*.6+z*.675);
  const fill=Math.max(0,.32-.68*x+.23*y);
  const edge=(1-Math.min(1,Math.abs(z)))**2;
  const reflection=Math.max(0,.239*x+.351*y+.905*z);
  const group=f.slot;
  const spec=group===1?13*reflection**15:group===2?19*reflection**10:
    group===3?48*reflection**26:group===4?101*reflection**17:3*reflection**5;
  const ao=f.ambient[i],k=.528+.519*key,light=spec+edge*(group===2?25:10);
  dst[0]=(f.base[0]*(k+.083*fill)+light+5)*ao;
  dst[1]=(f.base[1]*(k+.138*fill-.019*key)+light+4)*ao;
  dst[2]=(f.base[2]*(k+.217*fill-.039*key)+light*1.1+6)*ao;
}

export function drawPreview(canvas,vertices,faces,angle,scale,base,pitch,mesh=null){
  const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height;
  const im=ctx.createImageData(width,height),zBuffer=new Float32Array(width*height).fill(Infinity);
  const s=Math.sin(angle),c=Math.cos(angle),sn=Math.sin(pitch),cs=Math.cos(pitch);
  const points=vertices.map(([x,y,z])=>{
    const d=s*x+c*z;
    return [width/2+scale*(s*z-c*x),base-scale*(cs*y+sn*d),d*cs-sn*y];
  });
  const colors=new Map();
  function shade(color,light){
    const step=Math.round(light*40);
    const key=color+step;
    if(!colors.has(key)){
      const value=parseInt(color.slice(1),16),k=step/40;
      colors.set(key,[k*(value>>16)+4,k*(value>>8&255)+4,k*(value&255)+6]);
    }
    return colors.get(key);
  }
  const A=[0,0,0],B=[0,0,0],D=[0,0,0];
  for(const f of faces){
    const a=points[f.ids[0]];
    for(let i=1;i+1<f.ids.length;i++){
      const b=points[f.ids[i]],d=points[f.ids[i+1]];
      const bx=b[0]-a[0],by=b[1]-a[1],bz=(b[2]-a[2])*scale;
      const dx=d[0]-a[0],dy=d[1]-a[1],dz=(d[2]-a[2])*scale;
      const area=bx*dy-dx*by;
      if(Math.abs(area)<.001)continue;
      const nx=by*dz-dy*bz,ny=bz*dx-dz*bx;
      const nl=Math.hypot(nx,ny,area);
      const lit=Math.sign(area)*(nx*.42+ny*.65+area*.63)/nl;
      const rgb=f.normals?A:shade(mesh?actorColor(mesh,f):f.color,.67+.41*Math.max(0,lit)+.11*(1-Math.abs(area)/nl));
      if(f.normals){
        const sign=Math.sign(area);
        softbox(A,f,0,sign,s,c,sn,cs);
        softbox(B,f,i,sign,s,c,sn,cs);
        softbox(D,f,i+1,sign,s,c,sn,cs);
      }
      const xmin=Math.max(0,Math.ceil(Math.min(a[0],b[0],d[0]))),xmax=Math.min(width-1,Math.max(a[0],b[0],d[0]));
      const ymin=Math.max(0,Math.ceil(Math.min(a[1],b[1],d[1]))),ymax=Math.min(height-1,Math.max(a[1],b[1],d[1]));
      for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
        const px=x-a[0],py=y-a[1],u=(px*dy-py*dx)/area,v=(py*bx-px*by)/area;
        if(u<0||v<0||u+v>1)continue;
        const idx=y*width+x,z=a[2]+(u*bz+v*dz)/scale;
        if(z>=zBuffer[idx])continue;
        zBuffer[idx]=z;
        const off=idx*4;
        if(f.normals){
          for(let k=0;k<3;k++)im.data[off+k]=(1-u-v)*A[k]+u*B[k]+v*D[k];
        }else{
          im.data[off]=rgb[0];im.data[off+1]=rgb[1];im.data[off+2]=rgb[2];
        }
        im.data[off+3]=255;
      }
    }
  }
  ctx.putImageData(im,0,0);
}

const categories={looks:'Looks',top:'Tops',bottom:'Bottoms',shoes:'Shoes',eyes:'Glasses'};
const choices={looks:outfits,...clothesBySlot,eyes:glasses};

function swatch(person,slot,item){
  const mara=person.lead==='Lucia';
  if(slot==='eyes'&&patternLibrary?.MaraRound){
    const c=document.createElement('canvas');
    c.width=260;c.height=102;c.setAttribute('aria-hidden','true');
    if(item.id==='none'){
      const context=c.getContext('2d');
      context.strokeStyle='#c8bdbc';context.lineWidth=8;
      context.beginPath();
      context.arc(130,51,31,0,Math.PI*2);context.moveTo(108,73);context.lineTo(152,29);context.stroke();
    }else{
      const model=patternLibrary[(mara?'Mara':'Ellis')+item.id],part=studioMesh(model)[0];
      const faces=part.faces.map(f=>({ids:f.ids,color:model.palette[f.slot]}));
      const vertices=part.vertices.map(([x,y,z])=>[x,y-1.638,z+.125]);
      drawPreview(c,vertices,faces,-.175,c.width/.197,c.height*.54,.084);
    }
    return c;
  }
  const coat=item.colors?.coat||(mara?'#277576':'#c17a36');
  const pants=(item.trousers||item.colors)?.pants||(mara?'#34465e':'#424747');
  const shoe=(item.footwear||item.colors)?.shoe||(mara?'#d7c7a9':'#774b35');
  const chip=document.createElement('i');
  chip.style.background=slot==='looks'?
    `linear-gradient(126deg,${coat} 0 44%,${pants} 45% 72%,${shoe} 73%)`:
    {top:coat,bottom:pants,shoes:shoe,eyes:item.color}[slot];
  chip.setAttribute('aria-hidden','true');
  return chip;
}

export function showWardrobe(row,game,button,back){
  function box(parent,style){
    const node=document.createElement('div');
    node.className=style;
    parent.append(node);
    return node;
  }
  const tabs=box(row,'lookTabs'),preview=box(row,'fitting');
  const list=box(row,'lookList'),actions=box(row,'lookActions');
  const canvas=document.createElement('canvas');
  const person={lead:game.protagonist,outfit:game.outfit(),pose:'idle'};
  const title=row.parentElement.querySelector('.menuStatus'),name=title.textContent;
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Clothing category');
  const spin=box(preview,'lookSpin');
  preview.prepend(canvas);
  let slot='looks',closeup=false,angle=.24,drag=null,pending=0,options=[];
  let failed=false;
  function display(){
    pending=0;
    if(!preview.isConnected)return;
    const look=outfitFor(person.outfit);
    const desc=Object.entries(look.parts).map(([k,id])=>choices[k].find(x=>x.id===id).name);
    canvas.setAttribute('aria-label',desc.join(', ')+' · drag to rotate');
    const ratio=Math.min(3,880/Math.max(1,canvas.clientHeight),530/Math.max(1,canvas.clientWidth));
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    portrait(canvas,person,angle,closeup?slot:null);
  }
  function request(){if(!pending)pending=requestAnimationFrame(display)}
  canvas.onpointerdown=e=>{
    if(drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,angle};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    angle=drag.angle+(drag.x-e.clientX)*Math.PI*1.7/canvas.clientWidth;request();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  const controls=Object.entries(categories).map(([key,name])=>{
    const b=button(tabs,name,()=>{
      slot=key;
      closeup=slot==='eyes'||slot==='shoes';
      if(closeup)angle=slot==='shoes'?.66:.19;
      populate();
    });
    b.dataset.slot=key;
    return b;
  });
  function rotate(sign){
    const b=button(spin,sign<0?'↶':'↷',()=>{angle+=sign*Math.PI/4;request()},'spin');
    b.setAttribute('aria-label',sign<0?'Rotate left':'Rotate right');
  }
  rotate(-1);
  const zoom=button(spin,'Detail',()=>{closeup=!closeup;select();request()},'lookZoom');
  rotate(1);
  button(actions,'Back',back,'lookBack');
  const retry=button(actions,'Retry',()=>load(),'lookRetry');
  const save=button(actions,'Wear outfit',()=>{if(game.wear(person.outfit))back()},'strong');

  function select(){
    const look=outfitFor(person.outfit);
    const needs=!patternsReady(look);
    const id=slot==='looks'?look.id:look.parts[slot];
    for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.item===id));
    for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.slot===slot));
    const wearing=game.outfit()===look.id;
    title.textContent=name+' · '+(failed?'Some pieces unavailable':needs?'Fitting…':look.name);
    save.textContent=game.boarding?'Finish boarding':wearing?'Wearing':'Wear outfit';
    save.disabled=wearing||game.boarding||needs;
    retry.hidden=!failed;
    zoom.textContent=closeup?'Full view':'Detail';
    zoom.setAttribute('aria-pressed',String(closeup));
    preview.classList.toggle('detail',closeup);
    preview.classList.toggle('waiting',needs);
  }

  function populate(){
    list.replaceChildren();
    list.setAttribute('role','group');list.setAttribute('aria-label',categories[slot]);
    list.classList.toggle('optician',slot==='eyes');
    const items=choices[slot].filter(item=>item.id!=='relay'||game.swimClub?.member);
    options=items.map(item=>{
      const b=button(list,item.name,()=>{
        person.outfit=slot==='looks'?item.id:changeItem(person.outfit,slot,item.id).id;
        select();request();
      });
      b.dataset.item=item.id;
      b.prepend(swatch(person,slot,item));
      b.disabled=failed&&(slot==='eyes'?item.id!=='none'&&!patternLibrary?.MaraRound:!patternsReady(outfitFor(item.id)));
      return b;
    });
    select();
    const selected=list.querySelector('[aria-pressed=true]');
    list.scrollTop=selected?Math.max(0,selected.offsetTop+selected.offsetHeight-list.clientHeight):0;
    request();
  }

  // Movement keys normally control the world. Keep them inside a focused
  // clothing grid and preserve native Enter, Tab and touch activation.
  for(const group of [list,tabs,spin,actions])group.onkeydown=e=>{
    if(e.key===' '){
      e.stopPropagation();return;
    }
    if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(e.key))return;
    const all=Array.from(group.querySelectorAll('button:not(:disabled):not([hidden])'));
    const index=all.indexOf(e.target);
    if(index<0)return;
    const cols=group===list?getComputedStyle(list).gridTemplateColumns.split(' ').length:1;
    const next={ArrowRight:index+1,ArrowLeft:index-1,ArrowDown:index+cols,ArrowUp:index-cols,
      Home:0,End:all.length-1}[e.key];
    e.preventDefault();e.stopPropagation();
    all[Math.max(0,Math.min(all.length-1,next))]?.focus();
  };

  async function load(){
    retry.hidden=true;
    const ready=await Promise.all([fitPatterns(),game.swimClub?.member?fitPatterns('relay'):true]);
    failed=ready.includes(false);
    if(!preview.isConnected)return;
    if(failed||slot==='eyes'||options.some(b=>b.disabled))populate();
    else{select();request()}
  }
  // A CSS container can resize when the phone turns or a split view moves.
  if(typeof ResizeObserver==='function'){
    new ResizeObserver((_,observer)=>{
      if(!preview.isConnected)observer.disconnect();
      else request();
    }).observe(canvas);
  }
  populate();
  if(!patternsReady()||game.swimClub?.member&&!patternsReady(outfitFor('relay')))void load();
}
