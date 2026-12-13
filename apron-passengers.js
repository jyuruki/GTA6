import {stridePhase} from './locomotion.js';

const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

// Surveyed in the curb frame. Round the corners, then index the resulting
// path by distance. A heavy case stays at walking pace around the turn.
function track(stops){
  const marks=[{d:0,p:stops[0]}];
  let length=0;
  function push(p){
    length+=distance(marks.at(-1).p,p);
    marks.push({p,d:length});
  }
  for(let i=1;i<stops.length-1;i++){
    const v=stops[i],before=stops[i-1],after=stops[i+1];
    const a=distance(v,before),b=distance(v,after),r=Math.min(1.03,.412*a,.412*b);
    const start=mix(v,before,r/a),end=mix(v,after,r/b);
    push(start);
    for(let j=1;j<=14;j++){
      const t=j/14;
      push(mix(mix(start,v,t),mix(v,end,t),t));
    }
  }
  push(stops.at(-1));
  function at(d){
    if(d<=0)return marks[0].p;
    if(d>=length)return marks.at(-1).p;
    let i=1;
    while(marks[i].d<d)i++;
    const l=marks[i-1],r=marks[i];
    return mix(l.p,r.p,(d-l.d)/(r.d-l.d));
  }
  return {at,length};
}

function luggageTrip(key,name,color,points,pace,endWait,startWait,phase){
  const route=track(points),ramp=.72,travel=route.length/pace+ramp;
  const period=travel*2+startWait+endWait;
  return time=>{
    const second=(time+phase)%period;
    const back=second>=travel+endWait,wait=back?startWait:endWait;
    const t=back?second-travel-endWait:second;
    const a=Math.min(t,Math.max(0,travel-t));
    const speed=pace*Math.min(1,a/ramp);
    const d=a<ramp?a*a*pace/(2*ramp):(a-.5*ramp)*pace;
    const dist=t<travel*.5?d:route.length-d,u=back?route.length-dist:dist;
    const [x,z]=route.at(u);
    const start=route.at(u-.132),end=route.at(u+.132);
    const turn=ease((t-travel-wait+.94)/.94);
    const heading=Math.atan2(end[0]-start[0],start[1]-end[1])+(back?Math.PI:0)+turn*Math.PI;
    return {key,name,color,x,z,a:heading,speed,pose:'luggage',role:'guest',
      walk:speed>.008?stridePhase(0,dist,pace):0,
      task:back?'Meeting the car':key===1?'Printing a boarding pass':'Collecting a suitcase'};
  };
}
const visitors=[
  luggageTrip(1,'Nia','#a65844',[[10.55,8.718],[10.27,11.618],[.697,11.86],
    [.697,17.981],[12.1,18.042],[12.1,19.728]],1.32,8.3,9.1,9.3),
  luggageTrip(2,'Sergio','#507d81',[[-10.76,8.848],[-10.633,11.654],[-.697,11.87],
    [-.697,17.953],[-10.59,18.055],[-10.59,20.30]],1.142,13.9,13.2,37.2)
];
const waiting=[
  [3,'Amal',-4.32,13.57,1.617,'talk','guest','#9f6a89'],
  [4,'Gigi',-3.04,13.67,-1.488,'wave','guest','#c5844b'],
  [5,'Cliff',12.61,8.955,Math.PI,'phone','guest','#577684'],
  [6,'Carmen',-14.073,10.825,1.22,'readPass','guest','#6b8171'],
  [0,'Rob',3.113,13.551,-1.062,'watch','gateAgent','#336c7a']
];
export function terminalCurb(f,site,time,out){
  function add({key,name,color,x,z,a,pose,role,speed=0,walk=0,task}){
    // Move smoothly up the two-centimetre threshold before entering
    // the lobby. Keep the same person and bag on either side of the wall.
    const floor=.122+.024*ease((z-14.45)/.97);
    out.push({...f.at(x,z,site.a+a),name,pose,role,color,walk,speed,task,y:floor,groundY:floor,
      id:'airport-'+key,curbTraveller:key===1||key===2});
  }
  for(const visitor of visitors)add(visitor(time));
  for(const [key,name,x,z,a,pose,role,color] of waiting)add({key,name,x,z,a,pose,role,color});
}

// Use the actor's centre on either side of the threshold. This leaves
// both halves fully retracted until a trailing suitcase is clear.
export function entranceFraction(site,frame,eye){
  const {x,z}=site.threshold;
  const distance=p=>Math.hypot(x-p.x,z-p.z);
  let d=frame.player?distance(frame.player):Math.hypot(x-eye[0],z-eye[2]);
  for(const p of frame.people||[])if(p.curbTraveller)d=Math.min(d,distance(p));
  return 1-ease((d-2.37)/2.81);
}
