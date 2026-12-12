import {visitSportItems} from './sport-art.js';

// Small activity props, shared by both renderers. Y is absolute.
export function visitRecreationProp(p,tri){
  if(p.type==='recreation-ball'){
    visitSportItems([{...p,name:'Basketball'}],tri,true);
    return;
  }
  const r=p.r||.055,n=12,rings=6;
  const at=(j,i)=>{
    const lat=-Math.PI/2+j*Math.PI/rings,a=i*2*Math.PI/n;
    return [p.x+r*Math.cos(lat)*Math.cos(a),p.y+r*Math.sin(lat),p.z+r*Math.cos(lat)*Math.sin(a)];
  };
  for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
    const color=j<3?'#f3ece0':p.color||'#ee5144';
    const a=at(j,i),b=at(j,i+1),c=at(j+1,i+1),d=at(j+1,i);
    tri(a,b,c,color,0);tri(a,c,d,color,0);
  }
}
