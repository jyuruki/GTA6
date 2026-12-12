// Artwork for the two branches uses the same ink colours as the shop signs.
function poster(atlas,harbor,fruit){
  return atlas(512,512,(c,w,h)=>{
    const navy='#174d59',cream='#ffe8b7',mint='#9fd0ab',sun='#fb9a45';
    c.fillStyle=harbor?'#35657a':'#386b56';c.fillRect(0,0,w,h);
    c.strokeStyle=cream;c.lineWidth=5;c.strokeRect(14,14,484,484);
    c.fillStyle=cream;c.textAlign='center';
    c.font='bold 21px system-ui';c.fillText(harbor?'HARBOR FRESH':'PALM GROVE',256,70);
    c.font='bold 51px Georgia';c.fillText(fruit?'Grove to table':'Market catch',256,137);
    c.save();c.translate(256,284);
    c.fillStyle=cream;c.beginPath();c.arc(0,0,118,0,Math.PI*2);c.fill();
    function oval(x,y,w,h,a,col){
      c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill();
    }
    if(fruit){
      oval(7,18,84,77,0,sun);oval(92,35,59,57,0,'#df763d');
      oval(-50,-75,64,24,.39,navy);oval(33,-84,41,18,-.59,mint);
      oval(-31,-10,25,9,-.71,'#ffcd72');
      oval(-81,61,70,27,-.34,'#81ab6b');
      oval(132,-15,41,18,-.61,'#579c64');
    }else{
      c.fillStyle='#ee8252';c.beginPath();c.moveTo(-170,-55);c.lineTo(-82,0);c.lineTo(-170,62);c.fill();
      oval(0,-2,118,56,-.09,'#d86c45');oval(16,-12,113,52,-.09,'#f59156');
      oval(82,-22,10,10,0,navy);
      c.strokeStyle=navy;c.lineWidth=7;
      for(let j=0;j<3;j++){
        c.beginPath();c.arc(-48+j*32,-8,24,-1.07,1.06);c.stroke();
      }
      for(let j=0;j<3;j++)oval(44,66+j*14,60-j*15,4,0,'#4e9f9a');
    }
    c.restore();c.fillStyle=cream;c.font='bold 21px system-ui';
    c.fillText(fruit?'PICKED IN AMBROSIA':'FROM THE HARBOR DELI',256,459);
  });
}

export function finishMarket(k,harbor){
  const {g,atlas,sign}=k,green=harbor?'#497989':'#476e5a',gold='#dca561';
  // A low timber wainscot, a back-room door and ceiling rails give the
  // cashier a complete backdrop when the camera turns around at checkout.
  for(const side of [-1,1]){
    g.box(side*10.831,.69,0,.065,.53,15.7,green);
    g.box(side*10.79,.981,0,.073,.067,15.71,gold);
    g.box(side*10.816,3.45,0,.088,.32,15.78,green);
    for(let i=0;i<3;i++){
      const z=-5.36+5.28*i;
      g.box(side*10.748,3.28,z,.205,.114,1.74,'#384842');
      g.box(side*10.66,3.223,z,.113,.04,1.58,'#ffe8c3',{emit:true});
    }
    for(const z of [-6.23,6.21]){
      g.box(side*5.61,3.655,z,.048,.37,.048,'#515849');
    }
    g.box(side*6.26,.69,7.827,8.91,.55,.056,green);
    g.box(side*6.26,.991,7.804,8.93,.073,.074,gold);
    g.box(side*5.62,3.51,7.808,10.22,.31,.147,green);
  }
  for(const z of [-4.3,4.24]){
    const fruit=z>0?!harbor:harbor;
    g.box(10.87,2.13,z,.08,2.19,2.19,'#826045');
    g.plaque(10.8,2.13,z,2.11,2.11,poster(atlas,harbor,fruit),{side:'right'});
  }
  g.box(10.72,1.39,.06,.133,2.78,1.68,'#b98b59');
  g.box(10.63,1.326,.06,.079,2.65,1.48,green);
  g.box(10.575,1.94,.06,.055,.58,.466,'#334d57');
  g.box(10.55,1.21,.06,.065,.08,1.21,'#bbc2b4');
  sign(10.572,2.433,.06,1.17,.223,'Stockroom','','#284540','#ffedc7','right');
  sign(5.6,2.17,7.865,4.79,1.18,'Thank you','LOCAL FOOD   •   LOCAL PEOPLE',green,'#fff2cf','back');
  sign(-4.27,2.17,7.865,4.79,1.18,'Market hours','OPEN DAY AND NIGHT',green,'#fff2cf','back');
  for(const x of [-5.57,5.57]){
    g.box(x,3.51,0,.091,.094,13.03,'#617269');
    for(let i=0;i<4;i++){
      const z=-5.41+i*3.5;
      g.tube(x,3.33,z,.104,.32,'#967554');
      g.tube(x,3.28,z,.085,.082,'#ffdc93',10,true);
    }
  }
  for(const z of [-4.9,-1.45,1.85]){
    for(const j of [-1,1]){
      g.box(-7.64+j*.53,.727,z,.041,.17,1.219,'#ad7c44');
      g.box(-7.64+j*1.47,.576,z+.693,.128,.112,.035,'#3a644b');
    }
    g.box(-7.64,.776,z+.72,1.02,.265,.052,'#573e34');
    sign(-7.64,.773,z+.758,.977,.236,
      z>0?'Tomatoes':z<-2?'Key limes':'Oranges','','#315f48');
  }
  for(const x of [-9.82,9.74]){
    g.plant(x,6.96,1.79);g.block(x,6.96,.58,.58);
  }
}

// A shopper crosses an aisle, slows to a stop, inspects a shelf and turns
// before returning. Walking distance drives the leg cycle, including stops.
export function shelfRoute(x,z,range,side,phase){
  const walkTime=range*2/1.2,cycle=walkTime+4.1;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  return t=>{
    const time=t+phase,i=Math.floor(time/cycle),q=time-i*cycle,dir=i%2?-1:1;
    const across=ease(q/walkTime);
    const looking=ease((q-walkTime+.57)/.97),away=ease((q-walkTime-3.48)/.61);
    const facing=side*Math.PI*.5+dir*side*Math.PI*.5*(1-looking-away);
    const browsing=q>walkTime;
    return {x,z:z+dir*range*(2*across-1),a:facing,
      pose:browsing?(q-walkTime>1.42?'phone':'watch'):'walk',
      walk:browsing?0:(i+across)*2*range*3.1};
  };
}
