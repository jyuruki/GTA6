import {sectionSurvey} from './world-campus-survey.js';

const yaw=a=>Math.atan2(Math.sin(a),Math.cos(a));
const entranceX={gunshop:0,airport:0,mall:8,hospital:4.8,police:4.6,grocery:0,convenience:0,gas:0,zoo:0,aquarium:0};

// x follows the frontage; v points from the kerb through the public entrance.
function position(site,u,v){
  const c=Math.cos(site.a),s=Math.sin(site.a),offset=site.half+v;
  return {x:site.x+c*u-s*offset,z:site.z+s*u+c*offset};
}
export function prepareCampus(venue){
  const rows=sectionSurvey[venue.type],first=rows[0];
  venue.portalWidth=venue.type==='convenience'||venue.type==='gas'?2.6:3.2;
  venue.entryLocal={x:entranceX[venue.type],z:first[5],a:0,width:venue.portalWidth,height:2.85};
  venue.footprints=[];venue.sectionsById=new Map();
  for(let i=0;i<rows.length;i++){
    const [id,name,left,right,north,south,gates]=rows[i];
    // Successive halls share facing doorways. Allow for both wall skins and a
    // two-metre connector, even where the local artist's origin is off-centre.
    const previous=venue.footprints.at(-1), floor=0;
    const forward=previous?.gates.get(id), back=gates.find(g=>g[0]===previous?.id);
    const u=previous?previous.u-forward.x+back[1]:venue.entryLocal.x;
    const v=previous?previous.v-previous.bounds[2]+2.6+south:venue.fore+.3+south;
    const a=yaw(venue.a+Math.PI),c=Math.cos(a),s=Math.sin(a);
    const origin=position(venue,u,v);
    // Both outdoor and room cameras use heading zero toward -Z, positive right.
    function toWorld(p){
      return {x:origin.x+c*p.x-s*p.z,z:origin.z+s*p.x+c*p.z,y:floor+(p.y||0),a:yaw(a+(p.a||0)),pitch:p.pitch||0};
    }
    function toLocal(p){
      const dx=p.x-origin.x,dz=p.z-origin.z;
      return {x:c*dx+s*dz,z:-s*dx+c*dz,y:(p.y??floor)-floor,a:yaw((p.a??a)-a),pitch:p.pitch||0};
    }
    const outline=[[left,north],[right,north],[right,south],[left,south]].map(([x,z])=>toWorld({x,z}));
    const placement={id,name,a,origin,floor,u,v,openings:[],w:right-left+.6,d:south-north+.6,bounds:[left,right,north,south],outline,toWorld,toLocal,
      levelName:venue.type==='zoo'?'Park grounds':'Ground level',
      gates:new Map(gates.map(([to,x,z,a])=>[to,{x,z,a}]))};
    // The artist may use a survey origin offset a few metres from the centre.
    const center=toWorld({x:(left+right)/2,z:(north+south)/2});placement.center=center;
    placement.cu=u-(left+right)/2;placement.cv=v-(north+south)/2;
    venue.sectionsById.set(id,placement);venue.footprints.push(placement);
  }
  const entry=venue.sectionsById.get('entry');
  venue.threshold=entry.toWorld(venue.entryLocal);
  venue.exteriorDoor={...venue.threshold,a:yaw(entry.a+Math.PI)};
  venue.links=[];
  for(let i=1;i<venue.footprints.length;i++){
    const from=venue.footprints[i-1],to=venue.footprints[i];
    const gate=from.gates.get(to.id),back=to.gates.get(from.id);
    const offset=from.u-gate.x;
    from.openings.push({side:'back',offset,to:to.name});
    to.openings.push({side:'front',offset,to:from.name});
    venue.links.push({a:from.id,b:to.id,points:[from.toWorld(gate),to.toWorld(back)]});
  }
  return venue;
}
export function campusPlacement(venue,id){return venue.sectionsById?.get(id)||null}

export function campusPassage(venue,fromId,fromGate,toId,toGate){
  const link=venue.links?.find(l=>l.a===fromId&&l.b===toId||l.b===fromId&&l.a===toId);
  if(!link)return [];
  const points=link.a===fromId?link.points.slice():link.points.slice().reverse();
  // Use the restored active gates so sub-millimetre survey rounding never moves a visitor.
  points[0]=campusPlacement(venue,fromId).toWorld({...fromGate,y:0});
  points[points.length-1]=campusPlacement(venue,toId).toWorld({...toGate,y:0});
  return points;
}
