import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
import library from './studio-recreation.js';
import court from './studio-hardcourt.js';
import {studioMesh} from './studio-mesh.js';
import {laneTags,resinColor} from './lane-finish.js';

function profile(vertices){
  const rows=new Map();
  for(const [x,y,z] of vertices)rows.set(y,Math.hypot(x,z));
  const heights=[...rows.keys()].sort((a,b)=>a-b);
  const normals=new Map();
  for(const [i,h] of heights.entries()){
    const a=heights[Math.max(i-1,0)],b=heights[Math.min(i+1,heights.length-1)];
    normals.set(h,(rows.get(a)-rows.get(b))/(b-a));
  }
  return vertices.map(([x,y,z])=>{
    const d=Math.hypot(x,z),s=normals.get(y),k=1/Math.hypot(1,s);
    return [k*x/d,k*s,k*z/d];
  });
}

export function equipment(g,name,transform,dye=0){
  const ball=name==='Basketball'||name==='ParkBall';
  const ten=name==='HouseBall'||name==='RackBall',pin=name==='Pin'||name==='LanePin';
  const source=ball?court[name]:library[name];
  for(const {vertices,faces} of studioMesh(source)){
    const pts=vertices.map(transform);
    // The four grooves stay dark but the leather shares its normal
    // across every triangle, including along the edges of each panel.
    const smooth=!g.quad?null:pin?profile(vertices):ball||ten?vertices.map(p=>{
      const d=Math.hypot(...p);
      return p.map(c=>c/d);
    }):null;
    for(const {ids,slot} of faces){
      const resin=ten?resinColor(slot,dye):null;
      const mat=resin?laneTags.resin+dye:pin?laneTags.pin:slot==='metal'||slot==='silver'?1:slot==='light'?4:0;
      const color=resin||source.palette[slot]||slot;
      if(smooth&&(resin||ball||pin&&!ids.every(i=>vertices[i][1]===vertices[ids[0]][1]))){
        const [a,b,c,d]=ids;
        g.tri(pts[a],pts[b],pts[c],color,mat,undefined,[smooth[a],smooth[b],smooth[c]]);
        if(d!==undefined)g.tri(pts[a],pts[c],pts[d],color,mat,undefined,[smooth[a],smooth[c],smooth[d]]);
      }else if(ids.length===4&&g.quad)g.quad(pts[ids[0]],pts[ids[1]],pts[ids[2]],pts[ids[3]],color,mat);
      else{
        g.tri(pts[ids[0]],pts[ids[1]],pts[ids[2]],color,mat);
        if(ids.length===4)g.tri(pts[ids[0]],pts[ids[2]],pts[ids[3]],color,mat);
      }
    }
  }
}

// A lane or half court has its own orthonormal basis. Local +X is screen
// right, +Z is forward, and the rig's forward direction is local negative Z.
export function sportBasis(site){
  const c=Math.cos(site.a),s=Math.sin(site.a),y0=site.baseY||0;
  const world=(x,y,z)=>({x:site.x-c*x-s*z,y:y0+y,z:site.z-s*x+c*z});
  const camera=(eye,target,fov)=>{
    const p=world(...eye),q=world(...target);
    return {...p,tx:q.x,ty:q.y,tz:q.z,fov};
  };
  return {world,camera,y0,angle:a=>site.a+Math.PI+a};
}

export function visitSportItems(items,tri,compact=false){
  for(const item of items||[]){
    const {name,x,y,z,spin=0,a=0,lean=0}=item;
    const c=Math.cos(a),s=Math.sin(a),f=Math.cos(spin),r=Math.sin(spin);
    const l=Math.cos(lean),k=Math.sin(lean);
    const simple=typeof compact==='function'?compact(item):compact;
    const shape=simple?(name==='Pin'?'LanePin':name==='Basketball'?'ParkBall':name==='HouseBall'?'RackBall':name):name;
    equipment({tri},shape,([u,v,w])=>{
      const h=v*f-w*r,d=v*r+w*f,t=l*u-k*h;
      return [x+c*t-s*d,y+k*u+l*h,z+s*t+c*d];
    },item.dye);
  }
}

export function heldBowlingBall(actor,clock,baseY){
  const pose=actorMovement(actor,clock,actorGeometry(actor,true));
  const [x,y,z]=pose.bowlingCenter;
  const c=Math.cos(actor.a),s=Math.sin(actor.a);
  return {x:actor.x+c*x-s*z,y:baseY+actor.y+y,z:actor.z+s*x+c*z};
}

// Use the exact socket from the same animated rig as the on-screen player.
export function sportHand(actor,clock,side=1,baseY=0){
  const mesh=actorGeometry(actor,false),pose=actorMovement(actor,clock,mesh);
  const hand=side<0?mesh.hands.left:mesh.hands.right;
  const [x,y,z]=articulatePoint([...hand,side<0?16:17],pose);
  const c=Math.cos(actor.a),s=Math.sin(actor.a);
  return {x:actor.x+c*x-s*z,y:y+(actor.y||0)+baseY,z:actor.z+s*x+c*z};
}

export function drawSportScene(sport,tri,compact=false){
  if(!sport)return;
  visitSportItems(sport.items,tri,compact);
  drawSportGuides(sport,tri);
}
export function drawSportGuides(sport,tri){
  if(!sport)return;
  for(const {x,y,z,r,color,ring,sight} of sport.guides){
    const n=ring?22:8;
    const pt=(i,t)=>[x+t*Math.cos(i*2*Math.PI/n),y,z+t*Math.sin(i*2*Math.PI/n)*(sight?2.16:1)];
    for(let i=0;i<n;i++){
      const a=pt(i,r),b=pt(i+1,r);
      if(ring){
        const c=pt(i+1,r-.052),d=pt(i,r-.052);
        tri(a,d,c,color,4);tri(a,c,b,color,4);
      }else if(sight){
        const c=pt(i,r+.014),d=pt(i+1,r+.014);
        tri(a,b,c,'#153348',0);tri(b,d,c,'#153348',0);
        tri([x,y,z],b,a,color,4);
      }else tri([x,y,z],b,a,color,0);
    }
  }
}
