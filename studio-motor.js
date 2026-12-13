import {carryGlass,glassKit,loadGlass} from './glazing.js';
import {roadSpec} from './motor-catalog.js';
import collection from './studio-motors.js';
import {studioMesh,panelShading} from './studio-mesh.js';
import {tint} from './human-appearance.js';

const tallFit={half:2.47,w:1.07,r:.43},sportFit={half:2.31,w:1.06,r:.375},saloonFit={half:2.365,w:1,r:.375};
export function wheelFit(style){
  return style==='suv'||style==='van'?tallFit:style==='sport'||style==='coupe'?sportFit:saloonFit;
}

// Pull centres are measured in the same Blender space as the door skin.
export const doorPull=(v,inside)=>collection[roadSpec(v).shell].meta.pulls[inside?1:0];

export function assembleMotor(g,spec,paint,compact=false,driver=false){
  const shell=collection[spec.shell],{belt,roof,mid}=shell.meta;
  const {half,w,r}=wheelFit(spec.style);
  paint=spec.paint||paint||shell.palette.paint;
  const colors={...shell.palette,paint,shade:tint(paint,.80),light:tint(paint,1.12)};
  if(spec.rim==='Turbine')colors.alloy='#8b99a6';
  if(spec.rim==='Split')colors.alloy='#d0c4aa';
  if(spec.trim==='wing')colors.seat='#853c39';
  const emit=(model,x=0,y=0,z=0,s=1,k=1)=>{
    const flip=([u,v,d])=>[-u,v,d];
    for(const part of studioMesh(model)){
      if(part.variants==='basic'&&(driver||compact))continue;
      if(compact&&part.variants==='inside')continue;
      const vertices=part.vertices.map(([u,v,d])=>[x+s*k*u,y+k*v,z+k*d]);
      for(const {ids,slot,corners,n} of panelShading(part)){
        const doorPanel=spec.equipment==='patrol'&&part.bone===34&&(slot==='paint'||slot==='shade');
        const color=doorPanel?(slot==='paint'?'#ebeadd':'#b2baba'):colors[slot]||model.palette[slot]||slot;
        for(let i=1;i+1<ids.length;i++){
          const b=s<0?i+1:i,c=s<0?i:i+1;
          const ns=[corners[0],corners[b],corners[c]];
          g.tri(vertices[ids[0]],vertices[ids[b]],vertices[ids[c]],color,part.bone,
            s<0?flip(n):n,s<0?ns.map(flip):ns);
        }
      }
    }
  };
  if(spec.equipment==='sunrise'||spec.equipment==='glazier'){
    if(glassKit)carryGlass(g,spec.equipment==='sunrise',compact==='far');
    else void loadGlass();
  }else if(spec.equipment)emit(collection[spec.equipment+(compact==='far'?'Lo':'')]);
  if(compact==='far'){emit(collection[spec.shell+'Lo']);return g}
  emit(shell);
  if(driver&&!compact)for(const [name,x,y,z] of shell.meta.mounts)emit(collection[name],x,y,z);
  for(const side of [-1,1])for(const z of [-half*.59,half*.58])
    emit(collection[spec.rim],side*(w-.076),r+.022,z,side,r);
  const trim=collection[spec.trim];
  if(trim){
    if(spec.trim==='basket'||spec.trim==='rails')emit(trim,0,roof+.037,mid);
    else if(spec.trim==='rack'||spec.trim==='bed')emit(trim,0,belt+.028,.859);
    else emit(trim,0,belt+.063,half-.17);
  }
  return g;
}

// The rim is measured relative to the driver's rig origin. Belt heights
// differ even between two models in the same body class.
export function steeringRim(spec,seatY){
  const {belt,reach}=collection[spec.shell].meta;
  return {road:true,radius:.17,up:.158879,rake:.060477,y:belt-seatY,z:reach};
}

// The wheel has a fixed rake in every dashboard. Its pivot is the centre of
// the ellipse, not the centre of the car. Keep this identical to the shader.
export function steeringColumn(spec,steer){
  const tall=spec.style==='suv'||spec.style==='van',sport=spec.style==='sport'||spec.style==='coupe';
  const {belt,reach}=collection[spec.shell].meta;
  return [tall?-.47:-.425,belt,(sport?.065:-.08)+reach,-steer*(.75/.52)];
}
export function turnSteeringWheel(u,v,d,[x,y,z,angle]){
  const c=Math.cos(angle),s=Math.sin(angle);
  const up=.934583,rake=-.355745;
  const dx=u-x,dy=(v-y)*up+(d-z)*rake;
  const change=dx*s+dy*(c-1);
  return [x+dx*c-dy*s,v+change*up,d+change*rake];
}

const litSegments=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
export function roadDials(v){
  const mph=Math.round(Math.round(Math.abs(v.speed||0)*3.6)*.621371);
  return {mph,sweep:Math.min(1,mph/140),fuel:Math.min(1,Math.max(0,Number.isFinite(v.fuel)?v.fuel:.72))};
}

// Render the same seven strips at three positions. No buffers are rebuilt
// for a changing speed or fuel reading. Only the dashboard camera needs it.
export function dashboard(v,project,triangle,lights){
  const spec=roadSpec(v),{front,belt,mounts}=collection[spec.shell].meta;
  const [,display,center]=mounts[2];
  const x=steeringColumn(spec,0)[0],{mph,sweep,fuel}=roadDials(v);
  if(lights){
    // Share the two measured display positions with the lighting pass.
    const cluster=project(x,belt,front+.41),digital=project(display,center-.041,front+.416);
    lights(cluster,digital);
  }
  function emit(part,u,h,z,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    const points=part.vertices.map(([a,b,d])=>project(u+a*c+b*s,h+b*c-a*s,z+d));
    for(const {ids,slot} of part.faces){
      const col=collection.Meter.palette[slot]||slot;
      for(let i=2;i<ids.length;i++)triangle(points[ids[0]],points[ids[i-1]],points[ids[i]],col,part.bone);
    }
  }
  for(const part of studioMesh(collection.Meter)){
    if(part.variants==='sweep'){
      emit(part,x-.087,belt,front+.41,(sweep-.5)*4.32);
      emit(part,x+.087,belt,front+.41,(fuel-.5)*4.32);
    }else if(part.variants==='mph'){
      emit(part,display+.100,center-.055,front+.416);
    }else{
      const segment=1<<Number(part.variants.slice(1));
      for(let n=0;n<3;n++){
        if(n>0&&mph<10**n)break;
        const digit=Math.floor(mph/10**n)%10;
        if(litSegments[digit]&segment)emit(part,display+.026-n*.053,center-.038,front+.416);
      }
    }
  }
}
