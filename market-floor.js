import {shopLoad} from './shopping.js';
import {stridePhase,turnInPlace} from './locomotion.js';
import daylight from './studio-grovesun.js';
import market from './studio-mercado.js';
import {placeFitting} from './room-fittings.js';
import {marketProp} from './market-art.js';

export const marketPlan=market.Till.meta;

// Paint the price cards and aisle boards together. Each has a coloured
// gutter for mip filtering. Both branches require just one sheet of type.
function labelSheet(k,harbor,name){
  const captions={'@market':name,'@deli':harbor?'Harbor deli':'Grove kitchen',
    '@lunch':harbor?'CATCH OF THE DAY':'LUNCH SPECIAL'};
  const colors={...market.Till.palette,...(harbor?marketPlan.harbor:{})};
  let big=0,small=0;
  const labels=marketPlan.signs.map(([x,y,z,w,h,title,note,bg])=>{
    const large=w>1.4,index=large?big++:small++;
    const tw=large?512:256,th=large?140:76;
    const left=index*tw%1024,top=(large?0:560)+Math.floor(index*tw/1024)*th;
    return {x,y,z,w,h,large,left,top,tw,th,title:captions[title]||title,
      note:captions[note]||note,bg:colors[bg]||'#21615c'};
  });
  const tex=k.atlas(1024,1024,(c,w,h)=>{
    c.fillStyle=colors.spruce;c.fillRect(0,0,w,h);
    c.textAlign='center';c.textBaseline='middle';
    for(const l of labels){
      const {left,top,tw,th,large,title,note,bg}=l;
      c.fillStyle=bg;c.fillRect(left,top,tw,th);c.fillStyle='#fff0ce';
      const cx=left+tw*.5,cy=top+th*.5;
      c.font=large?'600 53px Georgia':'600 31px system-ui';
      c.fillText(title,cx,note?cy-13:cy+1,tw-46);
      if(note){
        c.fillStyle='#f9c87d';c.font='700 18px system-ui';
        c.fillText(note,cx,cy+28,tw-58);
      }
    }
  });
  for(const {x,y,z,w,h,left,top,tw,th} of labels){
    const n=k.g.faces.length;
    k.g.plaque(x,y,z,w,h,tex);
    for(let i=n;i<k.g.faces.length;i++)for(const uv of k.g.faces[i].uv){
      uv[0]=(left+10+uv[0]*(tw-20))/1024;uv[1]=(top+10+uv[1]*(th-20))/1024;
    }
  }
}

function dressShop(k,harbor,name){
  const {g}=k;
  if(!g.liveActors&&!g.preview)return;
  const colors=harbor?marketPlan.harbor:{};
  for(const {x,y,z,a,model,size=1,stock} of marketPlan.placements){
    if(stock)marketProp(g,model,x,y,z,a,size);
    else placeFitting(g,market[model],x,y,z,{width:size,height:size,depth:size,angle:a,colors});
  }
  g.lamps=marketPlan.lights.map(([x,y,z,col])=>({ctr:[x,y,z],col,emit:true}));
  g.batchStatic=true;g.splitFittings=true;g.daylight=daylight;
  // Insets in the solid timber of each cabinet. These contain no gaps,
  // glass, products or moving parts. They never enter the collision map.
  g.screens=[];
  for(const x of [-1.95,2.25]){
    g.screens.push([0,x,-2.50,.206,1.90,1.581]);
    for(const d of [-1,1])g.screens.push([2,-.3+d*2.18,x-.459,.246,x+.459,1.59]);
  }
  for(let j=0;j<5;j++){
    const x=3.52+j*1.34;
    for(const d of [-1,1])g.screens.push([0,x+d*.606,-7.513,.192,-6.701,2.094]);
    g.screens.push([2,-7.477,x-.612,.193,x+.612,2.109]);
  }
  g.screens.push([2,-7.566,-4.79,.427,-.73,1.778],[2,3.7,3.79,.216,7.21,.887]);
  labelSheet(k,harbor,name);
}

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

export function finishMarket(k,harbor,name){
  dressShop(k,harbor,name);
  const {g,atlas,sign}=k,green=harbor?'#497989':'#476e5a';
  g.plaque(-10.676,1.398,4.42,5.21,1.85,k.panorama,{side:'left'});
  for(const z of [-4.3,4.24]){
    const fruit=z>0?!harbor:harbor;
    g.plaque(10.732,2.145,z,2.057,2.057,poster(atlas,harbor,fruit),{side:'right'});
  }
  sign(10.646,2.363,.06,1.17,.223,'Stockroom','','#284540','#ffedc7','right');
  sign(5.6,2.17,7.727,4.768,1.186,'Thank you','LOCAL FOOD   •   LOCAL PEOPLE',green,'#fff2cf','back');
  sign(-4.27,2.17,7.727,4.768,1.186,'Market hours','OPEN DAY AND NIGHT',green,'#fff2cf','back');
  for(const x of [-9.82,9.74])g.block(x,6.96,.58,.58);
}

// Integrate the stride while accelerating so the heel does not jump
// when the shopper changes pace. The same route can be sampled at any
// clock time when a room streams back into view.
const ramp=.69,pause=4.71,rotate=.88;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function shelfRoute(x,z,range,side,phase,harbor=false,index=0){
  const orders=harbor?[
    {tortilla:2,lime:3,snapper:1,onion:1},{pasta:1,shrimp:1,garlic:2,beans:1},
    {cheese:1,eggs:1,bread:1,orange:3}
  ]:[
    {avocado:3,bread:1,eggs:1,orange:1},{chicken:1,beans:2,rice:1,pepper:1},
    {bread:1,yogurt:1,milk:2,orange:2}
  ];
  let bag;
  const pace=[1.14,1.28,1.05][index],distance=2*range;
  const walkTime=distance/pace+ramp,cycle=walkTime+pause;
  const steps=[0],n=48;
  for(let i=1;i<=n;i++){
    const v=pace*ease((i-.5)/n);
    steps.push(stridePhase(steps.at(-1),v*ramp/n,v));
  }
  function advance(t){
    if(t>=ramp)return stridePhase(steps[n],(t-ramp)*pace,pace);
    const a=t*n/ramp,k=Math.floor(a);
    return steps[k]+(a-k)*(steps[k+1]-steps[k]);
  }
  const lock=advance(walkTime-ramp)+steps[n];
  return t=>{
    const time=t+phase,i=Math.floor(time/cycle),q=time-i*cycle,dir=i%2?-1:1;
    const rest=q-walkTime,end=q>walkTime/2;
    const tau=Math.max(0,end?-rest:q),u=Math.min(1,tau/ramp);
    const d=pace*(tau>=ramp?tau-ramp/2:ramp*u*u*u*(1-.5*u));
    const speed=pace*ease(u),gaitBlend=ease(speed/.91);
    const step=(i*lock+(end?lock-advance(tau):advance(tau))+phase)%(2*Math.PI);
    const walk=step||2*Math.PI;
    const over=rest/rotate,back=(rest-pause)/rotate+1;
    const angle=-dir*side*Math.PI*.5;
    const facing=side*(1+dir)*Math.PI*.5+angle*(ease(over)+ease(back));
    const footwork=over>0&&over<1?turnInPlace(walk,angle,over):
      back>0&&back<1?turnInPlace(walk,angle,back):null;
    const read=ease((rest-1.15)/.97)*(1-ease((rest-2.72)/.87));
    const list=ease((rest-1.46)/.64)*(1-ease((rest-2.71)/.58));
    const glance=ease((rest+.71)/.83)*(1-ease((rest-3.55)/1.09));
    const yaw=.38*list+glance*(1-list)*(.53*Math.sin(rest*2.41+phase)-.61*angle*(1-ease(over)));
    const pitch=-.71*list-glance*(1-list)*(.19+.17*Math.sin(rest*1.59+phase));
    bag??=shopLoad({},harbor?'gellhornmarket':'palmmarket',orders[index]);
    return {x,z:z+dir*((end?distance-d:d)-range),a:facing,
      pose:rest>0?(rest>1.42?'phone':'watch'):'walk',walk,speed,
      activity:{footwork,gaitBlend,shopBag:bag,shopList:{read},eyeContact:{yaw,pitch,distance:1.2-.73*list}}};
  };
}
