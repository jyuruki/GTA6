import {reader} from './desk-work.js';
import fittings from './studio-terminal.js';
import cases from './studio-luggage.js';
import {placeFitting,moveFitting} from './room-fittings.js';
import {stridePhase} from './locomotion.js';

const sun='#ffbf64',teal='#196164',ink='#132e3d',cream='#fff2d4';
const tau=2*Math.PI;

export function installTerminal(k){
  const {g}=k;
  const fit=k.fit=(name,x,y,z,options)=>placeFitting(g,fittings[name],x,y,z,options);
  k.desk=(x,z,w,main=teal)=>{
    fit('Island',x,0,z,{width:w/3.6,colors:{main}});
    fit('Reader',x+w*reader.xOffset,reader.top,z+reader.depth,{angle:reader.angle});
    g.block(x,z,w,.95);
  };
  k.seat=(x,z,count=3,seat='#416d77')=>{
    fit('SpineRail',x,0,z,{width:count/3});
    for(let i=0;i<=count;i++){
      const arm=x+(i-count*.5)*.8;
      fit('Elbow',arm,0,z);
      if(i<count)fit('RibSeat',arm+.4,0,z,{colors:{seat}});
    }
    g.block(x,z,count*.8,.65);
  };
  k.ceilingStrip=(x,z,w,d,h)=>{
    fit('Fluted',x,h-.329,z,{width:w/4});
    // Illuminate from the centre of the opal diffuser. Counting all six
    // segments separately would overexpose the terrazzo underneath.
    (g.lamps??=[]).push({ctr:[x,h-.405,z],emit:true,col:'#ffe9c4'});
  };
  k.planter=(x,z)=>{
    fit('FanPalm',x,0,z);
    g.block(x,z,1.72,.85);
  };
  k.scale=(x,z)=>{
    fit('Weigh',x,0,z,{depth:.91});
    g.block(x,z,.87,1.06);
  };
  let ticket;
  k.kiosk=(x,z)=>{
    fit('Kiosk',x,0,z);
    g.block(x,z,.7,.66);
    ticket??=k.atlas(256,256,printPass);
    g.plaque(x,1.463,z+.133,.555,.543,ticket);
  };
  return k;
}

export function wing(c,x,y,s){
  c.fillStyle=sun;c.beginPath();c.arc(x+s*.28,y-s*.18,s*.129,0,tau);c.fill();
  c.fillStyle=cream;
  for(let i=0;i<3;i++){
    const a=x+s*(-.45+i*.075),b=x+s*(.17-i*.063),v=y+s*(i*.109-.162);
    c.beginPath();c.moveTo(a,v);c.lineTo(b,v);c.lineTo(b-s*.082,v+s*.076);c.lineTo(a+s*.051,v+s*.076);c.fill();
  }
}

function printPass(c,w,h){
  const grad=c.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,ink);grad.addColorStop(1,teal);
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  wing(c,30,34,42);
  c.fillStyle=cream;c.font='bold 19px sans-serif';c.fillText('COAST AIR',59,40);
  c.fillStyle='#8ad2c7';c.fillRect(19,56,218,2);
  c.font='bold 14px sans-serif';c.fillText('LC 482',19,84);c.fillText('GATE',180,84);
  c.fillStyle=cream;c.font='bold 29px sans-serif';c.fillText('Mile Zero',17,120);
  c.fillStyle=sun;c.fillText('B8',179,120);
  c.fillStyle='#fff5d9';c.font='15px sans-serif';c.fillText('Print a boarding pass',19,159);
  c.fillStyle=sun;c.fillRect(18,181,220,51);
  c.fillStyle=ink;c.font='bold 21px sans-serif';c.fillText('Check in',37,215);
  c.lineWidth=3;c.strokeStyle=ink;c.beginPath();c.moveTo(193,198);c.lineTo(202,207);c.lineTo(193,216);c.stroke();
}

// Travel is parameterized by distance along the ellipse. This keeps the
// carousel's narrow ends from slowing down and the long sides from jumping.
export function ellipse(rx,rz){
  const count=384,arc=new Float64Array(count+1),step=tau/count;
  for(let i=1;i<=count;i++){
    const mid=(i-.5)*step;
    arc[i]=arc[i-1]+step*Math.hypot(rx*Math.sin(mid),rz*Math.cos(mid));
  }
  const length=arc[count];
  return {length,at(distance){
    const at=distance-length*Math.floor(distance/length);
    let l=0,r=count;
    while(l+1<r){
      const mid=(l+r)>>1;
      if(arc[mid]<=at)l=mid;else r=mid;
    }
    const a=step*(l+(at-arc[l])/(arc[r]-arc[l]));
    const co=Math.cos(a),si=Math.sin(a);
    return {x:rx*co,z:rz*si,angle:Math.atan2(rz*co,-rx*si)};
  }};
}

export function traveller(x,z,rx,rz,speed,offset=0){
  const loop=ellipse(rx,rz);
  return t=>{
    const d=t*speed+offset*loop.length;
    const p=loop.at(d);
    return {x:x+p.x,z:z+p.z,a:p.angle+Math.PI/2,speed,walk:stridePhase(0,d,speed)};
  };
}

export function bag(g,x,y,z,main,angle=0,soft=false,moving=false){
  return placeFitting(g,soft?cases.Holdall:cases.Spinner,x,y,z,{colors:{main},omit:[4],angle,moving});
}

const circuit=ellipse(3.765,1.715);
const casesOnBelt=['#b74334','#446e73','#d0a556','#415573','#a06c8d','#587152'];

export function carousel(k,x,z){
  const {g}=k;
  const profile=[
    [.321,.019,'#333f43'],[.321,.128,'#5e7075'],[.435,.209,'#849398'],
    [.435,.525,'#b2bdba'],[.417,.58,'#3b515a'],[.413,.628,'#c1ccc5'],
    [.355,.628,'#566066'],[.341,.614,'#29343a'],[-.341,.614,'#515e63'],
    [-.364,.652,'#889495'],[-.416,.661,'#4b5d60'],[-.608,.803,'#899696'],
    [-.642,.823,'#b9c3bd']
  ];
  const loops=68,deck=[];
  for(let i=0;i<loops;i++){
    const {x:u,z:v,angle}=circuit.at(i*circuit.length/loops);
    deck.push(profile.map(([r,h])=>[x+u+r*Math.sin(angle),h,z+v-r*Math.cos(angle)]));
  }
  for(let i=0;i<loops;i++){
    const a=deck[i],b=deck[(i+1)%loops];
    for(let j=0;j<profile.length-1;j++){
      const paint=j===2&&i%5===0?'#778891':profile[j][2];
      g.face([a[j],a[j+1],b[j+1],b[j]],paint,{back:true});
    }
    g.face([a.at(-1),[x,.823,z],b.at(-1)],'#b9c3bd',{back:true});
  }
  g.block(x,z,8.4,4.3);g.obstacles.at(-1).ellipse=true;
  k.fit('Beacon',x,.823,z);
  const bags=casesOnBelt.map((col,i)=>bag(g,x,i%2?.602:.617,z,col,0,i%2===1,true));
  // Only the joints between the moving rubber plates have deforming
  // geometry. Their colours and normals are invariant on this level track.
  const seams=[];
  for(let i=0;i<30;i++){
    g.floor(x,z,.024,.658,.621,i%5?'#404c50':'#5a696d');
    const f=g.faces.at(-1);f.moving=true;
    seams.push(f);
  }
  function advance(time,viewer,game){
    const motion=time*.74;
    const claim=game?.city?.record?.airport?.[game.protagonist]?.bag;
    if(bags[0])bags[0].hidden=claim==='found'||claim==='returned';
    for(let i=0;i<bags.length;i++){
      if(!bags[i])continue;
      const p=circuit.at(motion+(i+.48)*circuit.length/bags.length);
      moveFitting(bags[i],x+p.x,z+p.z,p.angle+Math.PI+.042*(i-3));
    }
    for(let i=0;i<seams.length;i++){
      const f=seams[i],p=circuit.at(motion+i*circuit.length/seams.length);
      const co=Math.cos(p.angle),si=Math.sin(p.angle);
      f.ctr[0]=x+p.x;f.ctr[2]=z+p.z;
      for(let j=0;j<4;j++){
        const u=j>1?.009:-.009,v=j===1||j===2?.323:-.323;
        f.pts[j][0]=f.ctr[0]+co*u-si*v;f.pts[j][2]=f.ctr[2]+si*u+co*v;
      }
    }
  }
  advance(0);
  k.anim.push(advance);
}
