import library from './studio-transit.js';
import {studioMesh} from './studio-mesh.js';

// Each sliding leaf moves as a rigid panel. The unseen left doors stay
// latched. Cache each group once in its closed local coordinates.
export function visitTransitGroups(v,detail,draw){
  const name=v.kind==='rail'?'Rail':'Bus';
  if(!detail){draw(name+'Distant',0,0);return}
  draw(name,0,0);
  draw(name,1,-v.open*.59);
  draw(name,2,v.open*.59);
}

export function transitMesh(g,name,group=0,transform=p=>p){
  const source=library[name];
  for(const {bone,vertices,faces} of studioMesh(source)){
    if(Math.max(0,bone)!==group)continue;
    const vs=vertices.map(transform);
    for(const {ids,slot} of faces){
      const col=source.palette[slot]||slot;
      const tag=slot==='light'||slot==='amber'?4:slot==='metal'||slot==='silver'?1:0;
      if(ids.length===4)g.quad(vs[ids[0]],vs[ids[1]],vs[ids[2]],vs[ids[3]],col,tag);
      else g.tri(vs[ids[0]],vs[ids[1]],vs[ids[2]],col,tag);
    }
  }
  return g;
}

export function projectTransit(v,detail,draw){
  const c=Math.cos(v.a),s=Math.sin(v.a);
  const g={quad:(a,b,c,d,col,mat)=>draw([a,b,c,d],col,mat),tri:(a,b,c,col,mat)=>draw([a,b,c],col,mat)};
  visitTransitGroups(v,detail,(name,group,dz)=>transitMesh(g,name,group,([x,y,z])=>
    [v.x+x*c-(z+dz)*s,v.y+y,v.z+x*s+(z+dz)*c]));
}
