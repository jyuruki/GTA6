import {laneCenter} from './road-network.js';
import {paintLaneArrow} from './lane-arrow.js';

export function paintLimits(r){
  const n=r.lengthMetres,margin=Math.min(r.w*.65+2,n*.25);
  return [r.junctionStart?margin:0,r.junctionEnd?n-margin:n];
}

export function paintRoadMarkings(g,r,heightAt,arrowsOnly=false){
  const n=r.lengthMetres,dx=(r.x2-r.x1)/n,dz=(r.z2-r.z1)/n;
  const taper=r.roadClass==='ramp';
  const [start,end]=paintLimits(r);
  if(end<=start)return;
  const vertex=(s,o,level)=>{
    const x=r.x1+dx*s-dz*o,z=r.z1+dz*s+dx*o;
    return [x,heightAt(x,z)+level,z];
  };
  const stroke=(a,b,o,w,color,level=.071)=>{
    if(b<=a)return;
    const parts=Math.max(1,Math.ceil((b-a)/(g.graded?114:r.bed||r.deck?12:80)));
    for(let i=0;i<parts;i++){
      const p=a+(b-a)*i/parts,q=a+(b-a)*(i+1)/parts;
      const v=[vertex(p,o+w/2,level),vertex(q,o+w/2,level),vertex(q,o-w/2,level),vertex(p,o-w/2,level)];
      if(!g.graded&&(r.bed||r.deck)){
        const tri=g.terrainTri||g.tri;tri(v[0],v[1],v[2],color);tri(v[0],v[2],v[3],color);
      }else g.quad(...v,color);
    }
  };
  const white='#e8e7d9',yellow='#e4b65b';
  if(r.roadClass==='local')return;
  if(!arrowsOnly){
    if(r.medianWidth>1){
      stroke(start,end,0,r.medianWidth,'#746f68',.061);
      // Diagonal painted hatching makes the flush median visible from the road.
      for(let s=start+6;s+4<end;s+=18){
        const k=r.medianWidth/2-.22;
        g.quad(vertex(s,k,.073),vertex(s+.22,k,.073),vertex(s+3.42,-k,.073),vertex(s+3.2,-k,.073),'#c5aa69');
      }
    }
    for(const side of [-1,1]){
      if(!taper)stroke(start,end,side*Math.max(.15,r.medianWidth/2),.13,yellow);
      stroke(start,end,side*(r.w/2-(taper?.52:r.shoulder*.76)),.16,white);
      for(let lane=1;lane<r.lanes;lane++){
        const o=side*(r.medianWidth/2+r.laneWidth*lane);
        const dash=r.roadClass==='freeway'?4.2:3,gap=r.roadClass==='freeway'?9:6;
        for(let s=start+1.5;s<end;s+=dash+gap)stroke(s,Math.min(end,s+dash),o,.16,white);
      }
    }
  }
  if(taper){
    if(r.rampArrow)paintLaneArrow(g,{x:(r.x1+r.x2)/2,z:(r.z1+r.z2)/2,dx,dz},'straight',heightAt);
    return;
  }
  for(const reverse of [false,true]){
    const turn=r[reverse?'turnsStart':'turnsEnd'];
    if(!turn||n<37||r.roadClass==='freeway')continue;
    const travel=reverse?-1:1;
    const s=reverse?start+13:end-13;
    for(let i=0;i<r.lanes;i++){
      const o=travel*laneCenter(r,i);
      const shape=turn.right&&i===r.lanes-1?(turn.straight?'straight-right':'right'):
        turn.left&&i===0?(turn.straight?'straight-left':'left'):'straight';
      paintLaneArrow(g,{x:r.x1+s*dx-dz*o,z:r.z1+s*dz+dx*o,dx:travel*dx,dz:travel*dz},shape,heightAt);
    }
  }
}

export function paintExitApproach(g,j,heightAt){
  const {takeoff,guide}=j,edge=guide.edge,dx=Math.sin(guide.a),dz=-Math.cos(guide.a);
  const outer=laneCenter(edge,edge.lanes-1);
  for(let i=0;i<edge.lanes;i++){
    const o=laneCenter(edge,i),s=-25;
    paintLaneArrow(g,{x:takeoff.x+dx*s-dz*o,z:takeoff.z+dz*s+dx*o,dx,dz},
      o===outer?'straight-right':'straight',heightAt);
  }
}
