import {schedule} from './airline.js';
import {wing} from './terminal-art.js';

const ink='#142f40',cream='#fff3d9',gold='#f5bd63',aqua='#99e0ce';
const two=i=>String(i).padStart(2,'0');
const clock=t=>two(Math.floor(t/60)%24)+':'+two(t%60);
export function departure(day){
  const t=day*1440,flight=schedule(t);
  return {time:clock(flight.start),boarding:flight.start-t<=12};
}

// The gate, check-in hall and bridge share the airline's actual schedule.
// Repaint only on a status change. A distant concourse may join mid-hour.
export function flightArt(k,w,h,live,paint){
  const tex=k.atlas(w,h,(c,W,H)=>paint(c,W,H,null));
  if(!live||!k.g.liveActors)return tex;
  let stamp;
  k.anim.push((t,viewer,game)=>{
    if(!Number.isFinite(game?.day))return;
    const next=departure(game.day),label=next.time+next.boarding;
    if(stamp===label)return;
    stamp=label;
    const c=tex.getContext?.('2d');
    if(!c)return;
    c.save();paint(c,w,h,next);c.restore();
    tex.artVersion=(tex.artVersion||0)+1;
  });
  return tex;
}

function face(c,w,h,title,sub,color,next){
  const gate=/^([AB][1-8])\s+(.+)$/.exec(title),counter=/^0[1-3]$/.test(title);
  const backdrop=c.createLinearGradient(0,0,0,h);
  backdrop.addColorStop(0,'#244658');backdrop.addColorStop(.59,ink);backdrop.addColorStop(1,'#102735');
  c.fillStyle=backdrop;c.fillRect(0,0,w,h);
  c.textAlign='left';c.textBaseline='middle';
  if(gate||counter){
    const accent=counter?'#19675e':color;
    const side=h*1.04;
    c.fillStyle=accent;c.fillRect(0,0,side,h);
    c.fillStyle=gold;c.fillRect(side-3,0,3,h);
    c.fillStyle=cream;c.font='bold '+h*.47+'px sans-serif';c.textAlign='center';
    c.fillText(gate?.[1]||title,side*.5,h*.565,side*.87);
    c.fillStyle='#ffedc9';c.font='bold '+h*.129+'px sans-serif';
    c.fillText(gate?'G A T E':'D E S K',side*.49,h*.183);
    c.fillStyle=cream;c.textAlign='left';
    c.font='bold '+h*.338+'px sans-serif';
    c.fillText(gate?.[2]||(sub==='BAG DROP'?'Bag drop':'Check in'),side+21,h*.359,w-side-38);
    c.fillStyle=aqua;c.font='bold '+h*.177+'px sans-serif';
    const note=counter?'COAST AIR':sub;
    c.fillText(note,side+22,h*.758,w-side-44);
    if(counter)wing(c,w-h*.39,h*.746,h*.463);
    if(next){
      c.fillStyle=next.boarding?aqua:gold;c.textAlign='right';
      c.fillText((next.boarding?'BOARDING  ':'')+next.time,w-18,h*.758,w-side-129);
    }
  }else{
    const down=title.endsWith('↓'),point=down||title.endsWith('↑'),heading=point?title.slice(0,-2):title;
    const side=point?h*.966:0;
    c.fillStyle=down?'#f39469':gold;c.fillRect(0,0,side||8,h);
    if(point){
      c.strokeStyle=ink;c.lineWidth=h*.068;c.beginPath();
      const pointY=down?.74:.26,stemY=down?.221:.779;
      c.moveTo(h*.25,h*.5);c.lineTo(h*.48,h*pointY);c.lineTo(h*.71,h*.5);
      c.moveTo(h*.48,h*pointY);c.lineTo(h*.48,h*stemY);c.stroke();
    }
    c.font='bold '+h*(sub?.39:.452)+'px sans-serif';c.fillStyle=cream;
    c.fillText(heading,side+23,sub?h*.353:h*.518,w-side-41);
    if(sub){
      c.font='bold '+h*.20+'px sans-serif';c.fillStyle=point?gold:aqua;
      c.fillText(sub,side+24,h*.768,w-side-51);
    }
    if(next){
      c.fillStyle=gold;c.font='bold '+h*.334+'px sans-serif';c.textAlign='right';
      c.fillText(next.time,w-21,h*.356,w*.34);
    }
  }
}
export function panel(k,x,y,z,w,h,title,sub='',color=ink,ceiling=0,{flow=0,backOnly=false}={}){
  const H=Math.round(560*h/w);
  const tex=flightArt(k,560,H,sub==='LC 482'||title==='LC 482',
    (c,W,H,next)=>face(c,W,H,title,sub,color,next));
  const g=k.g;
  g.box(x,y,z,w+.064,h+.082,.097,'#163140');
  g.box(x,y-h/2-.018,z,w+.021,.026,.112,color);
  // A passenger looking against the belt sees its destination behind
  // them. One shared upward arrow would send them down the wrong lane.
  const reverse=flow?k.atlas(560,H,(c,W,H)=>face(c,W,H,title.replace('↑','↓'),sub,color,null)):tex;
  if(!backOnly)g.plaque(x,y,z+.056,w,h,flow>0?reverse:tex);
  if(backOnly||ceiling||z>-4)g.plaque(x,y,z-.056,w,h,flow<0?reverse:tex,{side:'back'});
  if(ceiling>y+h/2){
    const length=ceiling-y-h/2;
    for(const sign of [-1,1]){
      const sx=x+sign*w*.35;
      g.box(sx,ceiling-length/2,z,.033,length,.043,'#859598');
      g.box(sx,y+h/2+.046,z,.103,.077,.083,'#4b6470');
    }
  }
}
