// Original modular reliefs for the Coast Air halls. The canvas backing
// carries fine grain and seams through the same mip chain as the signage.
const brass='#bc914d',oak='#774536',alloy='#607983';
function gradient(c,w,h,stops){
  const fill=c.createLinearGradient(0,0,0,h);
  for(const [t,hex] of stops)fill.addColorStop(t,hex);
  c.fillStyle=fill;c.fillRect(0,0,w,h);
}
function slats(c,w,h){
  gradient(c,w,h,[[0,'#77432d'],[.052,'#dfad71'],[.29,'#b77849'],[.7,'#a4643f'],[1,'#63412f']]);
  for(let x=0;x<w;x+=12){
    const a=(x*911%57)/600;
    c.fillStyle='rgba(76,35,15,'+a+')';c.fillRect(x,0,12,h);
    c.fillStyle='#704332';c.fillRect(x,0,2,h);
    c.fillStyle='rgba(251,216,145,.45)';c.fillRect(x+2,0,1.8,h);
    c.fillStyle='rgba(52,28,17,.19)';c.fillRect(x+10,0,2,h);
  }
  for(let x=0;x<w;x+=256){
    const beam=c.createRadialGradient(x+128,0,0,x+128,0,h*.51);
    beam.addColorStop(0,'rgba(255,228,163,.64)');beam.addColorStop(1,'rgba(255,196,120,0)');
    c.fillStyle=beam;c.fillRect(x-128,0,512,h);
  }
}
function enamel(c,w,h){
  gradient(c,w,h,[[0,'#668086'],[.12,'#a2babc'],[.47,'#c2d2ca'],[1,'#638389']]);
  for(let x=0;x<w;x+=64){
    c.fillStyle='#4c6e75';c.fillRect(x,0,1.65,h);
    c.fillStyle='rgba(255,247,221,.46)';c.fillRect(x+2,0,2.5,h);
  }
  for(let y=0;y<h;y+=128){
    c.fillStyle='rgba(20,52,57,.36)';c.fillRect(0,y,w,2);
  }
}
function postcard(c,w,h,evening,mirror){
  c.save();c.scale(w/1024,h/320);
  if(mirror){c.translate(1024,0);c.scale(-1,1)}
  const palette=evening?['#165560','#528a88','#d57542','#ed9e53','#f8d48a','#d7643f']:
    ['#14455c','#387480','#69a7a2','#8ac4b0','#fadd8f','#eb984c'];
  gradient(c,1024,320,[[0,palette[0]],[.18,palette[1]],[.45,palette[2]],[.657,palette[3]],[1,palette[4]]]);
  const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  // An inset copper sun and a procession of low keys on the horizon.
  const cx=evening?386:645;
  circle(cx,143,115,'rgba(247,204,126,.21)');circle(cx,143,92,'rgba(247,204,126,.27)');
  circle(cx,143,72,'#ffe1a0');
  for(let i=0;i<4;i++){
    c.fillStyle=palette[3];c.fillRect(cx-78,154+i*11,156,1.8+i);
  }
  for(const [x,y] of [[49,124],[508,108],[707,142],[233,83],[835,70]]){
    c.fillStyle='rgba(255,237,189,.72)';
    c.fillRect(x,y,134,2.1);c.fillRect(x+47,y-6,43,1.5);
  }
  c.fillStyle='#426769';c.beginPath();c.moveTo(0,201);
  for(let i=0;i<34;i++){
    const x=i*32,y=189+Math.sin(i*.73)*11-Math.sin(i*.28)*8;
    c.lineTo(x,y);c.lineTo(x+11,y-3);c.lineTo(x+24,y-2);
  }
  c.lineTo(1024,241);c.lineTo(0,241);c.fill();
  for(let i=0;i<6;i++){
    const y=206+i*19;
    c.beginPath();c.moveTo(0,y);
    c.bezierCurveTo(207,y-32+8*i,307,y+26,537,y+3);
    c.bezierCurveTo(756,y-13,859,y-24+3*i,1024,y-2);
    c.lineTo(1024,321);c.lineTo(0,321);
    c.fillStyle=['#a4c8b0','#74b6ad','#458c92','#2d6d7c','#245261','#153c4e'][i];c.fill();
  }
  // Slim silhouettes and a long late-afternoon reflection.
  for(const [x,y,size] of [[249,214,.8],[626,259,1.28],[764,222,.64]]){
    c.save();c.translate(x,y);c.scale(size,size);
    c.fillStyle='#153f50';c.beginPath();
    c.moveTo(-25,0);c.lineTo(21,0);c.lineTo(13,7);c.lineTo(-18,7);c.fill();
    c.fillStyle='#fff0ca';c.beginPath();c.moveTo(-4,-4);c.lineTo(-4,-51);c.lineTo(-21,-4);c.fill();
    c.fillStyle=palette[5];c.beginPath();c.moveTo(-1,-4);c.lineTo(-1,-42);c.lineTo(22,-4);c.fill();
    c.fillStyle='#b4d2be';c.fillRect(-43,10,69,1.8);c.fillRect(-24,14,26,1);c.restore();
  }
  for(const [x,y] of [[312,90],[342,82],[370,67],[149,140],[176,133]]){
    c.beginPath();c.moveTo(x-12,y);c.quadraticCurveTo(x-7,y-4,x,y+3);c.quadraticCurveTo(x+4,y-5,x+12,y-1);
    c.strokeStyle='#173d49';c.lineWidth=2.5;c.stroke();
  }
  for(let i=1;i<8;i++){
    c.fillStyle='rgba(28,55,55,.32)';c.fillRect(i*128-1,0,2,320);
    c.fillStyle='rgba(247,217,173,.36)';c.fillRect(i*128+1,0,1,320);
  }
  c.restore();
}

export function dressHall(k,id,w,d,h){
  const {g}=k;
  if(!g.liveActors&&!g.preview)return;
  const bridge=id==='boarding',tunnel=id==='transfer';
  const gate=id.startsWith('concourse'),coast=id==='concourse-b';
  const planks=k.atlas(1024,384,slats),tiles=k.atlas(768,384,enamel);
  const art=new Map();
  function sunset(dusk,mirror){
    const key=2*Number(dusk)+Number(mirror);
    if(!art.has(key))art.set(key,k.atlas(1024,320,(c,w,h)=>postcard(c,w,h,dusk,mirror)));
    return art.get(key);
  }
  // The exterior shell is 320 mm deep. The first liner starts 40 mm
  // inside its face. The doorway and its full clear width stay open.
  for(const side of [-1,1]){
    const z=side*(d/2-.20),opts=side===1?{side:'back'}:{};
    const width=w*.5-1.96;
    for(const hand of [-1,1]){
      const x=hand*(width*.5+1.73);
      if(bridge&&side<0)continue;
      if(width<=0)continue;
      g.plaque(x,h*.5,z,width,h-.14,tunnel||bridge?tiles:planks,opts);
      g.box(x,.112,z-.031*side,width,.202,.047,alloy);
      g.box(x,h-.353,z-.035*side,width,.104,.063,brass);
      g.box(x,h-.449,z-.04*side,width,.073,.07,'#ffd491',{emit:true});
      if(gate){
        const mw=width*.824,mh=4.273;
        g.box(x,2.75,z-.027*side,mw+.138,mh+.119,.048,brass);
        g.plaque(x,2.75,z-.069*side,mw,mh,sunset(side===1?!coast:coast,side*hand>0),opts);
      }
    }
    if(bridge&&side<0){
      g.plaque(0,h*.5,z,w-.34,h-.08,tiles);
      for(const hand of [-1,1]){
        g.box(hand*1.335,h*.5,z+.066,.102,h-.082,.112,alloy);
        g.box(hand*1.335,1.632,z+.125,.045,2.95,.013,'#fff5de',{emit:true});
      }
    }else{
      for(const hand of [-1,1]){
        g.box(hand*1.681,1.531,z-.039*side,.141,3.06,.11,'#346571');
        g.box(hand*1.674,1.531,z-.104*side,.046,3.06,.024,brass);
      }
      g.box(0,2.934,z-.04*side,3.497,.106,.122,'#39656a');
      if(h>3.1)g.plaque(0,h/2+1.501,z,3.451,h-3.01,tiles,opts);
    }
    if(gate||bridge)continue;
    const x=side*(w*.5-.205),at=side<0?{side:'left'}:{side:'right'};
    const depth=d-.468;
    g.plaque(x,h*.5,0,depth,h-.103,tunnel?tiles:planks,at);
    g.box(x-side*.032,.108,0,.054,.20,depth,alloy);
    g.box(x-side*.039,h-.353,0,.077,.089,depth,brass);
    g.box(x-side*.081,h-.43,0,.074,.064,depth,'#f6cf9a',{emit:true});
    if(tunnel)continue;
    const mw=Math.min(14.06,depth*.836),mh=mw*.299;
    g.box(x-side*.035,h*.51,0,.056,mh+.152,mw+.157,brass);
    g.plaque(x-side*.079,h*.51,0,mw,mh,sunset(side>0,side<0),at);
  }
  // High clerestory and warm lower handrail at the two glass concourses.
  if(gate||bridge)for(const side of [-1,1]){
    const x=side*(w*.5-.14);
    g.box(x,.757,0,.086,.123,d-.33,alloy);
    g.box(x,.828,0,.083,.024,d-.33,brass);
    g.box(x,h-.689,0,.075,.115,d-.31,'#235260');
    g.box(x,h-.58,0,.093,.06,d-.34,'#ffd8a1',{emit:true});
  }
}
