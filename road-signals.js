// One clock drives the road rules, the WebGL lenses and the Canvas lenses.
export const cycleSeconds=44;
const greenSeconds=17,amberEnd=20;
export function signalAspect(t){
  const phase=((t%cycleSeconds)+cycleSeconds)%cycleSeconds;
  return phase<greenSeconds?2:phase<amberEnd?1:0;
}
export function signalState(t,offset,group){
  return ['red','yellow','green'][signalAspect(t+offset+group*cycleSeconds/2)];
}
export const signalShader='float t=mod(uSignalTime+phase,'+cycleSeconds+'.);float activeLamp=t<'+greenSeconds+'.?2.:(t<'+amberEnd+'.?1.:0.);';
export function lensMaterial(arm,index){return 40+3*((arm.offset+arm.group*cycleSeconds/2)%cycleSeconds)+index;}
export function lensLit(material,time){const tag=material-40;return tag%3===signalAspect(time+Math.floor(tag/3));}

export function planSignals(world){
  const nodes=new Map(),result=[],state=world.kind==='state';
  for(const road of world.roads){
    for(const isStart of [true,false]){
      const [x,z,ex,ez]=isStart?[road.x1,road.z1,road.x2,road.z2]:[road.x2,road.z2,road.x1,road.z1];
      const len=Math.hypot(x-ex,z-ez);if(len<.01)continue;
      const key=Math.round(x*10)+','+Math.round(z*10);
      if(!nodes.has(key))nodes.set(key,{x,z,arms:[]});
      nodes.get(key).arms.push({road,dx:(x-ex)/len,dz:(z-ez)/len,len,isStart});
    }
  }
  const candidates=[];
  for(const j of nodes.values()){
    if(j.arms.length<3||j.arms.length>5||j.arms.some(a=>a.road.roadClass==='freeway'||a.road.roadClass==='ramp'))continue;
    if(j.arms.some(a=>a.len<15))continue;
    if(state&&world.terrain(j.x,j.z)!=='city')continue;
    const wide=Math.max(...j.arms.map(a=>a.road.w));
    const crossed=j.arms.some(a=>j.arms.some(b=>Math.abs(a.dx*b.dx+a.dz*b.dz)<.68));
    if(!crossed)continue;
    const major=j.arms.filter(a=>['collector','arterial','highway'].includes(a.road.roadClass)).length;
    if(state&&!major&&j.arms.length===3)continue;
    candidates.push({j,score:10*major+j.arms.length*4+wide});
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const {j} of candidates){
    if(result.some(p=>Math.hypot(p.x-j.x,p.z-j.z)<(state?160:82)))continue;
    const main=j.arms.reduce((p,q)=>p.road.w>=q.road.w?p:q);
    const arms=[],offset=((Math.round(j.x*.23+j.z*.71)%44)+44)%44;
    for(const approach of j.arms){
      const {road,dx,dz,isStart,len}=approach;
      if(road.oneWay&&isStart)continue;
      const group=Math.abs(dx*main.dx+dz*main.dz)>.70?0:1;
      const cross=j.arms.filter(b=>Math.abs(dx*b.dx+dz*b.dz)<.85);
      const crossWidth=Math.max(6,...cross.map(b=>b.road.w));
      const back=Math.min(len*.45,crossWidth*.5+5.1);
      const width=road.oneWay?road.w-.8:(road.w-(road.medianWidth||0))*.5-.34;
      const laneOffset=road.oneWay?0:(road.medianWidth||0)*.5+width*.5;
      const arm={road,group,offset,dx,dz,width,
        x:j.x-back*dx-dz*laneOffset,z:j.z-back*dz+dx*laneOffset,back,laneOffset};
      arms.push(arm);
    }
    if(arms.length<2||!arms.some(a=>a.group===1)||!arms.some(a=>a.group===0))continue;
    for(const arm of arms){
      const r=arm.road,atStart=Math.hypot(r.x1-j.x,r.z1-j.z)<.2;
      r[atStart?'signalAtStart':'signalAtEnd']=arm;
    }
    result.push({x:j.x,z:j.z,offset,arms});
  }
  return result;
}
