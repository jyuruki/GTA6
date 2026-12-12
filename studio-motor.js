import collection from './studio-motors.js';
import {studioMesh,panelShading} from './studio-mesh.js';
import {tint} from './human-appearance.js';

export function assembleMotor(g,spec,paint,compact=false){
  const shell=collection[spec.shell],{belt,roof,mid}=shell.meta;
  const tall=spec.style==='suv'||spec.style==='van',sport=spec.style==='sport'||spec.style==='coupe';
  const half=tall?2.47:sport?2.31:2.365,w=tall?1.07:sport?1.06:1,r=tall?.43:.375;
  const colors={...shell.palette,paint,shade:tint(paint,.80),light:tint(paint,1.12)};
  if(spec.rim==='Turbine')colors.alloy='#8b99a6';
  if(spec.rim==='Split')colors.alloy='#d0c4aa';
  if(spec.trim==='wing')colors.seat='#853c39';
  const emit=(model,x=0,y=0,z=0,s=1,k=1)=>{
    const flip=([u,v,d])=>[-u,v,d];
    for(const part of studioMesh(model)){
      if(compact&&part.variants==='inside')continue;
      const vertices=part.vertices.map(([u,v,d])=>[x+s*k*u,y+k*v,z+k*d]);
      for(const {ids,slot,corners,n} of panelShading(part)){
        const color=colors[slot]||slot;
        for(let i=1;i+1<ids.length;i++){
          const b=s<0?i+1:i,c=s<0?i:i+1;
          const ns=[corners[0],corners[b],corners[c]];
          g.tri(vertices[ids[0]],vertices[ids[b]],vertices[ids[c]],color,part.bone,
            s<0?flip(n):n,s<0?ns.map(flip):ns);
        }
      }
    }
  };
  if(compact==='far'){emit(collection[spec.shell+'Lo']);return g}
  emit(shell);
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
export function steeringRim(spec,style,seatY){
  if(spec)return {radius:.17,up:.155,rake:.059,y:collection[spec.shell].meta.belt-seatY,z:-.469};
  const tall=style==='suv'||style==='van',sports=style==='sport'||style==='coupe';
  return {radius:.181,up:.164,rake:.065,y:(tall?1.02:sports?.85:.95)+.018-seatY,z:-.46};
}
