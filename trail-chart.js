import {lettering} from './guide-lettering.js';

// The small relief sheets in the timber shelters are printed from the
// same ground and trail surveys as the walking surface. Distances below
// are metres on the sheet. Top is north, +X on the map is east.
const sand='#f6e4bf',pine='#16443f',red='#bc3928',gold='#ffc960',chalk='#fff6dc';
const hills=['#72a68b','#84b18c','#98bd87','#b2ca90','#c8d397','#dbd699','#e7d499','#e7c58a','#d8a674','#cb9069'];
const low=['#5094aa','#82bdbb','#aed5be','#e6daaa','#ded296','#b9cd92','#8db781','#6c9c75'];
// Use the same illuminated sign material as the other Breeze displays.
// Limit the ink's white point so direct sun doesn't erase the key.
const inks=new Map();
function ink(col){
  if(!inks.has(col)){
    const tone=col.replace(/[0-9a-f]{2}/g,b=>Math.round(parseInt(b,16)*.814).toString(16).padStart(2,'0'));
    inks.set(col,tone);
  }
  return inks.get(col);
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

function contours(land,plot,width,height,colours){
  // Cut the original triangles at height contours. Neighbouring colour
  // bands share edges rather than painting overlapping translucent fills.
  function bands(p){
    let index=Math.floor(Math.min(p[0][2],p[1][2],p[2][2]));
    while(p.length>=3){
      const low=[],high=[],cut=index+1;
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length];
        (a[2]<cut?low:high).push(a);
        if((a[2]<cut)===(b[2]<cut))continue;
        const t=(cut-a[2])/(b[2]-a[2]);
        const hit=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),cut];
        low.push(hit);high.push(hit);
      }
      if(low.length>2)plot(low,colours[index],0);
      index++;
      p=high;
    }
  }
  let last;
  for(let j=0;j<=17;j++){
    const y=height*(j/17-.5),row=[];
    for(let i=0;i<=22;i++){
      const x=width*(i/22-.5);
      row.push([x,y,clamp(land(x,y),0,colours.length-.0001)]);
      if(!i||!j)continue;
      const a=last[i-1],b=last[i],c=row[i],d=row[i-1];
      if([b,c,d].every(q=>Math.floor(q[2])===Math.floor(a[2]))){
        plot([a,b,c,d],colours[Math.floor(a[2])],0);
      }else{
        bands([a,b,c]);bands([a,c,d]);
      }
    }
    last=row;
  }
}

// Reduce a footstep survey to strokes that still resolve the tightest
// switchbacks on a 90 cm sheet. Keep both termini and the main changes
// of direction even on very short boardwalks.
function simplify(line,epsilon){
  const out=[line[0]];
  function split(i,j){
    const a=line[i],b=line[j],u=b[0]-a[0],v=b[1]-a[1],den=u*u+v*v||1;
    let best=epsilon*epsilon,k=-1;
    for(let m=i+1;m<j;m++){
      const dx=line[m][0]-a[0],dy=line[m][1]-a[1],t=clamp((dx*u+dy*v)/den,0,1);
      const d=(dx-t*u)**2+(dy-t*v)**2;
      if(d>best){best=d;k=m}
    }
    if(k<0)out.push(b);
    else {split(i,k);split(k,j)}
  }
  split(0,line.length-1);
  return out;
}

export function trailChart(world,stop){
  const t=stop.trail,pts=t.points,faces=[];
  const x=pts.map(p=>p.x),y=pts.map(p=>p.y),z=pts.map(p=>p.z);
  const mid=(l,h)=>(l+h)*.5;
  const west=Math.min(...x),east=Math.max(...x),north=Math.min(...z),south=Math.max(...z);
  const base=Math.min(...y),rise=Math.max(...y)-base;
  const scale=Math.min(.745/(east-west),.533/(south-north));
  const x0=mid(west,east),z0=mid(north,south);
  const line=simplify(pts.map(p=>[(p.x-x0)*scale,(z0-p.z)*scale]),.0024);
  const flat=rise<5;
  function land(u,v){
    const sx=x0+u/scale,sz=z0-v/scale;
    if(!flat)return .63+8.3*(world.landHeightAt(sx,sz)-base)/rise;
    const ground=world.terrain(sx,sz);
    return ({water:.48,marsh:2.41,sand:3.45,grass:5.55,forest:7.07})[ground]??4.87;
  }
  function plot(pts,col,layer){
    const v=pts.map(([u,h])=>[u,h,.0036*layer]);
    if(v.length===4&&v.every((a,i)=>cross(a,v[(i+1)%4],v[(i+2)%4])>1e-10)){
      faces.push([v,col]);
      return;
    }
    for(let i=1;i<v.length-1;i++){
      const a=v[0],b=v[i],c=v[i+1],area=cross(a,b,c);
      if(Math.abs(area)>1e-10)faces.push([area<0?[a,c,b]:[a,b,c],col]);
    }
  }
  const rect=(l,b,r,h,col,k)=>plot([[l,b],[r,b],[r,h],[l,h]],col,k);
  function label(text,u,v,size,col,align=0,k=1){
    const units=[...text].reduce((n,c)=>n+(c===' '?3.4:6),-1);
    lettering((a,b,c,d)=>rect(a,b,c,d,col,k),text,u-align*size*units,v+size*3.5,size,col,0);
  }
  function disc([u,v],r,col,k){
    plot(Array.from({length:16},(_,i)=>[u+r*Math.cos(i*Math.PI/8),v+r*Math.sin(i*Math.PI/8)]),col,k);
  }
  function stroke(array,r,col,k){
    function normal(i){
      const a=array[i],b=array[i+1],u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v)||1;
      return [-v/l,u/l];
    }
    let last;
    for(let i=0;i<array.length;i++){
      const [x,y]=array[i],a=normal(Math.max(0,i-1)),b=normal(Math.min(array.length-2,i));
      const t=r/Math.max(.56,1+a[0]*b[0]+a[1]*b[1]),u=(a[0]+b[0])*t,v=(a[1]+b[1])*t;
      const pair=[[x-u,y-v],[x+u,y+v]];
      if(last)plot([last[0],pair[0],pair[1],last[1]],col,k);
      last=pair;
    }
  }
  // The walking profile below the map uses one-way distance.
  label('BREEZE',-.439,.601,.0084,'#91e1c8');
  label(stop.code,.438,.601,.0094,gold,1);
  label(t.sign,-.439,.5,Math.min(.0138,.145/t.sign.length),chalk);
  contours(land,plot,.898,.676,flat?low:hills);
  stroke(line,.0098,chalk,1);
  stroke(line,.0056,red,2);
  disc(line[0],.022,pine,3);
  disc(line[0],.011,chalk,4);
  const [ex,ey]=line.at(-1);
  disc([ex,ey],.027,chalk,3);
  plot([[ex-.021,ey-.012],[ex+.021,ey-.012],[ex,ey+.022]],red,4);
  // North arrow and a local metric scale.
  disc([-.39,.281],.046,sand,1);
  plot([[-.39,.32],[-.39,.262],[-.416,.249]],pine,2);
  plot([[-.39,.32],[-.364,.249],[-.39,.262]],red,2);
  const tick=[500,250,200,100,50,25,10,5,1].find(d=>scale*d<.188)*scale;
  const bar=line.some(([u,v])=>u<-.128&&v<-.229)?.281-tick:-.422;
  rect(bar-.009,-.326,bar+tick+.139,-.286,sand,1);
  rect(bar,-.314,bar+tick,-.301,pine,2);
  rect(bar+tick*.5,-.314,bar+tick,-.301,chalk,3);
  label(Math.round(tick/scale)+' M',bar+tick+.017,-.307,.004,pine,0,2);
  rect(-.449,-.491,.449,-.354,'#efe2c2',0);
  const profile=simplify(pts.map(p=>[-.44+.88*p.s/t.length,-.47+.091*(p.y-base)/Math.max(5,rise)]),.0013);
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    plot([[a[0],-.481],[b[0],-.481],b,a],flat?low[1]:hills[1],1);
  }
  stroke(profile,.0051,pine,2);
  label(Math.round(t.length)+' M',-.435,-.586,.0071,chalk);
  label('UP '+Math.round(t.ascent)+' M',-.168,-.586,.00665,gold);
  // Facing the print, positive diagram X runs against the bus's heading.
  const direction=Math.sign((stop.x-t.trailhead.x)*stop.dx+(stop.z-t.trailhead.z)*stop.dz)||1;
  label('START',.282,-.586,.0066,chalk,.5);
  const u=.283+.127*direction;
  plot([[u-direction*.022,-.616],[u+direction*.022,-.586],[u-direction*.022,-.556]],gold,1);
  for(const face of faces)face[1]=ink(face[1]);
  return {faces,scale,x0,z0,line,direction,profile};
}
