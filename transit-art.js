import {coachSurface} from './coach-light.js';
import {breezeGroups,breezeMesh,breezeTurn} from './breeze-model.js';
import library from './studio-transit.js';
import {studioMesh} from './studio-mesh.js';

// Each sliding leaf moves as a rigid panel. The unseen left doors stay
// latched. Cache each group once in its closed local coordinates.
export function visitTransitGroups(v,detail,draw){
  if(v.shuttle)return breezeGroups(v,detail,draw);
  const name=v.kind==='rail'?'Rail':'Bus';
  if(!detail){draw(name+'Distant',0,0);return}
  draw(name,0,0);
  draw(name,1,-v.open*.59);
  draw(name,2,v.open*.59);
  if(v.kind==='bus'&&v.open>0)draw(name,3,0,Math.min(1,v.open*18/16)*.64);
}

export function serviceDetail(v,x,y,z,software=false){
  const d=(v.x-x)**2+(v.z-z)**2+(v.y+1.56-y)**2;
  return d<(software?9.5:14)**2?true:d<(software?37:54)**2?'street':false;
}

export function transitMesh(g,name,group=0,transform,detail=true){
  if(name.startsWith('Breeze'))return breezeMesh(g,name,group,transform);
  const source=library[name];
  for(const {bone,variants,vertices,faces} of studioMesh(source)){
    if(variants===(detail==='street'?'cabin':'street'))continue;
    if(Math.max(0,bone)!==group)continue;
    const vs=transform?vertices.map(transform):vertices;
    for(const {ids,slot} of faces){
      const col=source.palette[slot]||slot;
      const tag=slot==='windscreen'?38:slot==='light'||slot==='amber'||slot==='led'?4:
        slot==='metal'||slot==='silver'||slot==='brand'||slot==='paint'?1:
        slot==='fabric'||slot==='vinyl'||slot==='ceiling'?30:0;
      if(ids.length===4)g.quad(vs[ids[0]],vs[ids[1]],vs[ids[2]],vs[ids[3]],col,tag);
      else g.tri(vs[ids[0]],vs[ids[1]],vs[ids[2]],col,tag);
    }
  }
  return g;
}

export function projectTransit(v,detail,draw){
  const c=Math.cos(v.a),s=Math.sin(v.a);
  const g={quad:(a,b,c,d,col,mat)=>draw([a,b,c,d],col,mat),tri:(a,b,c,col,mat)=>draw([a,b,c],col,mat)};
  visitTransitGroups(v,detail,(name,group,dz,dx=0,motion)=>{
    const rotate=breezeTurn(motion);
    const u=motion?.turn?Math.cos(v.a+motion.turn):c,k=motion?.turn?Math.sin(v.a+motion.turn):s;
    const x0=v.x+c*dx-s*dz,z0=v.z+s*dx+c*dz;
    transitMesh(g,name,group,p=>{
      const [x,y,z]=rotate(p);
      return coachSurface(v,[x0+x*u-z*k,v.y+y,z0+x*k+z*u]);
    },detail);
  });
}
