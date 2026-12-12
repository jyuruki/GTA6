import {actorColor} from './human-appearance.js';
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
import {outfits,outfitFor} from './studio-actor.js';

// Draw only when the player changes an outfit or rotates the preview. A small
// CPU depth buffer works with the Canvas fallback and needs no second GL context.
export function portrait(canvas,person,angle){
  const mesh=actorGeometry(person,true),motion=actorMovement(person,1.3,mesh);
  const points=mesh.vertices.map(v=>articulatePoint(v,motion));
  drawPreview(canvas,points,mesh.faces,angle,canvas.height/1.98,canvas.height*.97,.037,mesh);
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
      const rgb=shade(mesh?actorColor(mesh,f):f.color,.67+.41*Math.max(0,lit)+.11*(1-Math.abs(area)/nl));
      const xmin=Math.max(0,Math.ceil(Math.min(a[0],b[0],d[0]))),xmax=Math.min(width-1,Math.max(a[0],b[0],d[0]));
      const ymin=Math.max(0,Math.ceil(Math.min(a[1],b[1],d[1]))),ymax=Math.min(height-1,Math.max(a[1],b[1],d[1]));
      for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
        const px=x-a[0],py=y-a[1],u=(px*dy-py*dx)/area,v=(py*bx-px*by)/area;
        if(u<0||v<0||u+v>1)continue;
        const idx=y*width+x,z=a[2]+(u*bz+v*dz)/scale;
        if(z>=zBuffer[idx])continue;
        zBuffer[idx]=z;
        const off=idx*4;
        im.data[off]=rgb[0];im.data[off+1]=rgb[1];im.data[off+2]=rgb[2];im.data[off+3]=255;
      }
    }
  }
  ctx.putImageData(im,0,0);
}

export function showWardrobe(row,game,button,back){
  const preview=document.createElement('div'),canvas=document.createElement('canvas'),list=document.createElement('div');
  preview.className='fitting';list.className='lookList';
  canvas.width=360;canvas.height=720;
  preview.append(canvas);
  const person={lead:game.protagonist,outfit:game.outfit(),pose:'idle'};
  let angle=.26,drag=null,pending=0;
  function display(){
    pending=0;
    canvas.setAttribute('aria-label',outfitFor(person.outfit).name+' · drag to rotate');
    portrait(canvas,person,angle);
  }
  function request(){if(!pending)pending=requestAnimationFrame(display)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,angle}};
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    angle=drag.angle+(drag.x-e.clientX)*Math.PI*1.7/canvas.clientWidth;request();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  for(const sign of [-1,1]){
    const b=button(preview,sign===-1?'↶':'↷',()=>{angle+=sign*Math.PI/2;request()},'spin');
    b.setAttribute('aria-label',sign<0?'Rotate left':'Rotate right');
  }
  row.append(preview,list);
  const choices=outfits.map(look=>{
    const b=button(list,look.name,()=>{person.outfit=look.id;select();request()});
    const swatch=document.createElement('i');
    swatch.style.backgroundColor=look.colors.coat||(person.lead==='Lucia'?'#277576':'#c17a36');
    b.prepend(swatch);
    return b;
  });
  const save=button(list,'Wear outfit',()=>{if(game.wear(person.outfit))back()},'strong');
  button(list,'Back',back,'lookBack');
  function select(){
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',outfits[i].id===person.outfit?'true':'false'));
    const wearing=game.outfit()===person.outfit;
    save.textContent=game.boarding?'Finish boarding':wearing?'Wearing':'Wear outfit';
    save.disabled=wearing||game.boarding;
  }
  select();display();
}
