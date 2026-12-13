// Serve both the apartment and the supper story from the same performance.
// Distances are in metres and timing follows the kitchen's two-way dial.
import {add,axes,circle,cross,dot,group,handful,piece,platter,transform,unit} from './galley-food.js';
import kitchenware from './studio-galley.js';
import market from './studio-market.js';
import {cookbook} from './kitchen.js';

export const utensil=name=>kitchenware[name]||market[name];
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
const beat=(t,start,end,fade)=>ease((t-start)/fade)*ease((end-t)/fade);
const {sin,cos,PI}=Math;
export const cycleLength=step=>(1560-110*Math.min(2,step))*.002;
// The first column identifies a location, the second a motion. A different
// third column changes the ingredients, their mass and their response.
export const methods={
  parfait:['board peel orange','bowl layer Yogurt','serve zest OrangeWheel'],
  sunrise:['pan flip Toast','bowl mash Mash','serve slide Sunny'],
  melt:['board dice Chunk','pan fold Wrap','pan flip Wrap'],
  ricebowl:['pan saute PepperStrip','pan simmer Porridge','pan stir Bean'],
  omelet:['bowl whisk Beaten','pan saute PepperStrip','pan fold Omelette'],
  tacos:['bowl stir OnionArc','pan grill Snapper','serve finish LimeWheel'],
  island:['pan simmer Porridge','pan grill Chicken','serve finish LimeWheel'],
  penne:['pan saute GarlicClove','pan simmer Penne','pan toss Tomato'],
  scampi:['board dice GarlicClove','pan saute Prawn','pan toss Prawn'],
  toast:['pan flip Toast','pan grill Prawn','serve finish Dill'],
  soup:['pan saute ButtonCap','pan pour CreamStream','serve finish Crouton'],
  grove:['pan saute OnionArc','pan grill Chicken','pan brush Chicken']
};

function alignY(axis,twist=0){
  const y=unit(axis),z=unit(cross([1,0,0],y)),x=cross(y,z);
  return [add(x.map(v=>v*cos(twist)),z,sin(twist)),y,add(z.map(v=>v*cos(twist)),x,-sin(twist))];
}
function palm(point,axis,curl=1.04,forward=[0,.32,1]){
  const z=unit(axis),y=unit(add(forward,z,-dot(forward,z))),x=cross(y,z);
  return {point,x,y,z,curl};
}
export function cookingPose(id,step,time,lead='Lucia',outfit='coast'){
  const [station,motion,food]=step<3?methods[id][step].split(' '):['serve','present',id];
  const pan=station==='pan',board=station==='board',served=station==='serve';
  const f=(time/cycleLength(step))%1,q=f*circle,v=sin(q),s=sin(2*q),c=cos(q),t=cos(2*q);
  const pulse=beat(f,.13,.78,.25),swirl=q*2+.144*sin(q*3);
  const hands=[],items=[];
  const x0=pan?.018:0,z0=pan?-.51:board?-.484:-.481;
  const table=pan?.978:.963;
  const work=[x0,table,z0];
  const addPiece=(name,x,y,z,yaw=0,size=1,pitch=0,roll=0)=>{
    const part=piece(name,[x,y,z],size,axes(yaw,pitch,roll));
    items.push(part);return part;
  };
  const scatter=(...args)=>handful(items,...args);
  // The transform goes through the palm rather than the wrist. This keeps
  // a small utensil centred even when pronating to lift or turn a portion.
  function tool(name,tip,direction,twist=0,curl=1.11){
    const meta=utensil(name).meta;
    const basis=meta.shaft?axes(twist).map(v=>transform(axes(0,direction),v)):alignY(direction,twist);
    const model=piece(name,tip,1,basis);
    items.push(model);
    const shaft=meta.shaft?transform(basis,meta.shaft):basis[1];
    const goal=meta.seat?add(tip,transform(basis,meta.seat)):add(tip,shaft,meta.grip);
    hands[1]=palm(goal,shaft.map(n=>-n),curl,[.38,.034,1]);
    return model;
  }
  function left(point,axis=[-1,0,0],curl=.466){
    hands[0]=palm(point,axis,curl,[-.103,.408,1]);
  }
  function arc(pivot,y,late=0){
    // Airborne ingredients inherit the pan's velocity. The rise and fall
    // have constant acceleration and settle before the next pickup.
    const duration=.324,up=clamp((f-pivot-late)*cycleLength(step)/duration);
    return [y+4.905*duration*duration*up*(1-up),up];
  }

  // Keep the pan horizontal at contact. Its pull and roll are coupled to
  // the left grip and any food that is still in contact with the base.
  const pull=motion==='toss'?beat(f,.18,.62,.17):0;
  const panPos=[-.021*pull,.016*pull,.074*pull];
  const panAngle=2.529-.059*pull;
  const bottom=.019;
  if(pan){
    const body=piece('Skillet',panPos,1,axes(panAngle));
    items.push(body);
    left(add(panPos,transform(body.basis,[.302,.076,0])),body.basis[0],1.018);
    addPiece('PepperMill',-.395,.002,-.265,-.386);
    addPiece('PinchBowl',-.267,.001,-.232,-.127);
    scatter(9,'Crumb',-.267,.021,-.232,.03,.93,.022);
  }else if(board){
    addPiece('Board',0,0,0,0,1.08);
    addPiece('PinchBowl',.204,.001,-.238,.13);
    scatter(6,food==='GarlicClove'?'GarlicClove':id==='parfait'?'OrangeSlice':'Chunk',.204,.022,-.238,.032,.74,.017);
  }else if(served){
    const meal=platter(id);
    for(const p of meal){
      if(motion==='slide'&&p.model==='Sunny'||motion==='finish'&&p.model===food)continue;
      items.push(p);
    }
  }else{
    addPiece('BlueBowl',0,0,0);
    left([-.127,.115,.017],[-.108,.071,1],.864);
  }
  const dish=station==='serve'||station==='bowl';
  if(dish){
    addPiece('Board',.338,.002,-.173,.081,.805);
    addPiece('PinchBowl',-.207,.001,-.187,.043);
    addPiece('Dill',-.201,.038,-.186,.32,1.2);
  }
  const supply=cookbook[id].needs;
  for(let i=0;i<supply.length;i++){
    const key=supply[(i+step)%supply.length],size=key==='bread'?.638:key==='eggs'?.744:.851;
    if(board)addPiece(key,-.313+i*.19,.001,-.325,.393+.061*i,size);
    else if(pan)addPiece(key,.306+.187*(i%2),.001,-.213+.194*(i>>1),.396+.42*i,size);
    else addPiece(key,i<2?.278+i*.124:-.394,.002+(i<2?.024:0),i<2?-.15:-.039-.216*(i%2),.3+.551*i,size*.871);
  }

  // Most of the wrist travel is tangential. A light bounce on the return
  // stroke gives the spoon room to clear the rice or vegetables.
  if(motion==='whisk'||motion==='mash'||motion==='stir'||motion==='simmer'||motion==='saute'){
    const whisk=motion==='whisk',mash=motion==='mash',saute=motion==='saute';
    const angle=whisk?q*5:swirl,r=pan?.066:whisk?.043:.048;
    const wave=mash?.036*(1+cos(q*4)):whisk?.004*sin(angle*2):.012*(1+sin(angle+.638));
    const x=cos(angle)*r,z=sin(angle)*r;
    const base=pan?(motion==='simmer'?'Porridge':food==='Bean'?'Porridge':null):whisk?'Beaten':mash?'Puree':'Pickle';
    if(base)addPiece(base,0,.021,0,angle*.523);
    tool(whisk?'Whisk':mash?'Press':'BeechSpoon',[x,(pan?.022:.026)+wave,z],
      [.334+.132*sin(angle),1,.318-.121*cos(angle)],(whisk?.938:.455)*sin(angle+.13));
    if(whisk){
      for(let i=0;i<18;i++){
        const a=swirl+i*2.4,d=.018*Math.sqrt(i+1);
        addPiece('Bubble',d*cos(a),.077+.003*sin(a*2+swirl),d*sin(a),a,.42+.441*Math.max(0,cos(i+swirl)));
      }
    }else{
      const names=mash?['Mash','Mash','Mash']:food==='Porridge'?['RiceGrains','RiceGrains','RiceGrains']:
        food==='Bean'?['Bean','Bean','PepperStrip','Bean']:id==='omelet'?['PepperStrip','OnionArc']:
        id==='ricebowl'?['PepperStrip','GarlicClove','PepperStrip']:[food];
      const count=saute?13:mash?12:pan?28:9;
      for(let i=0;i<count;i++){
        const a=2.4*i+swirl+.17*sin(q+i),name=names[i%names.length];
        const d=(pan?.101:.065)*Math.sqrt((i+.51)/count)+.006*sin(a*2-q);
        const u=cos(a)*d,w=sin(a)*d;
        const separation=Math.hypot(x-u,z-w),contact=1-ease((separation-.013)/.044);
        const rise=.005*(1+sin(i*2.37+angle))+.012*contact;
        const h=saute?bottom+.002:mash?.061:pan?.044:.074;
        addPiece(name,u,h+rise,w,i*2+swirl*.5,saute?.875:.79,.192*cos(a)+.43*contact,.13*sin(a));
      }
    }
  }else if(motion==='dice'){
    const up=.038*(1-cos(q*4));
    const x=.041+.027*s;
    const grip=addPiece('Scraper',x,.0334+up,.013,.081,.952,.137*s,.047*v);
    hands[1]=palm(add(grip.pos,grip.basis[1],.117),grip.basis[0],1.112,[.187,.423,1]);
    const tomato=id==='melt';
    const whole=tomato?'tomato':'garlic';
    addPiece(whole,-.118+.009*c,.032,-.016,.719,1.01);
    left([-.144+.009*c,.097+.004*s,-.002],[-.988,.091,-.176],.714);
    for(let i=0;i<22;i++){
      const a=i*2.393,x=.089+.023*Math.sqrt(i+.02)*cos(a);
      const y=(.001+.01*Math.max(0,.8-i/19))*(1+Math.max(0,sin(q*4.0-1.53-i*.264)));
      addPiece(tomato?'Chunk':'Crumb',x+.006*sin(q*4-i),.032+y,.019*Math.sqrt(i)*sin(a),a,tomato?.836:1.068,.136*s);
    }
    addPiece(whole,-.011,.032,-.026,2.26,.63);
  }else if(motion==='peel'||motion==='zest'){
    const peel=motion==='peel';
    const pos=[-.043+.018*c,(peel?.132:.243)+.012*v,.015+.032*v];
    addPiece(peel?'Peeled':'orange',...pos,q*.67,1.086,-.34*s,.341+c*.44);
    left(add(pos,[-.061,.044,.008]),[-.286,-.878,-.219],.876);
    const tip=add(pos,[.061+.003*c,-.027+.034*sin(q*4),-.007+.027*cos(q*4)]);
    tool('Zester',tip,[.527,1,.216],-1.371+.24*v);
    if(peel){
      addPiece('Peel',.031,.033,.044,q,.993,.097*v);
      for(let i=0;i<3;i++)addPiece('OrangeSlice',.132,.033,.043*i-.047,.611+i*.472,.91);
    }else{
      for(let i=0;i<13;i++){
        const u=(i*.165+f*6)%1;
        addPiece('Flake',tip[0]+.049*sin(i)*u,tip[1]-(tip[1]-.112)*u*u,
          tip[2]+.039*u*cos(i),i+u*8,.593,7*u);
      }
    }
  }else if(motion==='layer'){
    addPiece('Crema',0,.024,0,-.099,[.934,.918,.934]);
    for(let i=0;i<5;i++){
      const a=circle*i/5;
      addPiece('OrangeSlice',.053*cos(a),.073,.053*sin(a),a+1.3,.936);
    }
    addPiece('Yogurt',-.01,.071,0,.23);
    const tip=[.066+.139*c,.101+.077*v*v,.02+.012*s];
    tool('Spoonful',tip,[.327,1,.333],.235+.63*c);
    addPiece('Yogurt',tip[0],tip[1]+.013,tip[2],q,.962-.445*pulse);
    addPiece('Yogurt',.236,.027,.019,-.554,1.26);
  }

  if(motion==='fold'){
    // The straight edge is the hinge. Lift the far flap over the filling.
    const amount=beat(f,.06,.94,.397),turn=PI*amount;
    const y=bottom+.017+.015*amount;
    addPiece(food,0,bottom,.002);
    addPiece(food,0,y,-.002,.001,1,turn-PI);
    scatter(21,['Chunk','Cheddar','Cheddar',food==='Omelette'?'PepperStrip':'Cheddar'],
      0,.028,.046,.051,.835,.007);
    // Keep the face of the turner tangent to the outer crust. After
    // crossing the upright position, let gravity drop the flap as the
    // handle peels away. The sauce never crosses the bottom of the pan.
    const retreat=ease((amount-.397)/.405);
    const tilt=turn*(1-retreat)+.198*retreat;
    const tip=add([.048+.017*retreat,y+.042*retreat,-.002],
      transform(axes(0,tilt),[0,-.020,-.047]));
    tool('Turner',tip,tilt,-.976+.175*retreat);
  }else if(motion==='flip'||motion==='slide'){
    const slide=motion==='slide';
    const flick=beat(f,.18,.568,.19),[rise,up]=arc(.344,0);
    const x=slide?.165*(1-pulse)+.004:.007*c;
    const z=slide?.014+.009*s:.006*v;
    const lift=slide?.069+.067*(1-pulse):.02+.073*flick;
    const pass=Math.floor(time/cycleLength(step))%2;
    const a=slide?-.334+.353*pulse:(up+pass)*PI;
    const reach=Math.abs(sin(a))*(food==='Wrap'?.116:.098);
    const support=bottom+.001+reach+Math.max(0,-cos(a))*.027+.004*Math.abs(s);
    const height=slide?lift:Math.max(lift,.085*flick+rise,support-.008);
    const sx=slide?.046:.054;
    tool('Turner',[x+sx,lift,z+.024],0,-.584+.062*v);
    if(food==='Wrap'){
      const portions=[];
      for(let i=0;i<2;i++)portions.push(piece('Wrap',[0,.016*i,-.043],.898));
      handful(portions,9,'Cheddar',0,.008,0,.038,.684);
      group(portions,[x,height+.009,z],axes(.1,0,a));
      items.push(...portions);
    }else addPiece(food,x,height+.008,z,.18,.947,.047*s,a);
  }else if(motion==='grill'||motion==='brush'){
    if(motion==='brush'){
      const origin=[.045*s,.062+.015*(1-cos(2*q)),.061*v];
      tool('Baster',origin,[.644,1,.533],-.082+.486*s);
      addPiece('OrangeWheel',-.075,.021,.053,.25,.743);
      addPiece('OrangeSlice',-.033,.02,-.086,-.15,.876);
    }else{
      const x=.061+.005*s,y=.021+.052*pulse;
      tool('Turner',[x,y,.027+.011*v],0,-.982+.12*v);
    }
    if(food==='Prawn'){
      for(let j=0;j<8;j++){
        const a=circle*j/8;
        addPiece('Prawn',.083*cos(a),bottom,.083*sin(a),a+.461,.868);
      }
      addPiece('Prawn',.053+.005*s,.031+.052*pulse,.023+.013*v,-.41+v,1,.169*s);
    }else{
      for(const j of [-1,0,1]){
        const lift=motion==='brush'?0:j===1?.015+.055*pulse:0;
        addPiece(food,.064*j+.008*s,bottom+.002+lift,j*.012+.014*v,-.105+.143*s,.885,.044*c,j*.067);
      }
    }
  }else if(motion==='pour'){
    addPiece('PanSauce',0,.021,0);
    scatter(12,'ButtonCap',0,.037,0,.093,.784);
    const h=.188+.026*s;
    const jug=addPiece('Creamer',.141+.03*c,h,.029,0,1,.025,1.343*pulse+.097);
    const out=add(jug.pos,transform(jug.basis,[-.061,.119,0]));
    const grip=add(jug.pos,transform(jug.basis,[.082,.064,0]));
    hands[1]=palm(grip,transform(jug.basis,[0,-1,0]),.95,[.146,.074,1]);
    if(pulse>.53){
      const length=(out[1]-.049)*ease((pulse-.53)/.47);
      addPiece('CreamStream',out[0],out[1]-length,out[2],0,[1,length/.134,1]);
      if(pulse>.955)addPiece('Crema',out[0],.048,out[2],0,[.291,.026,.319]);
    }
  }else if(motion==='toss'){
    tool('BeechSpoon',[.064+.013*v,.043+.151*pull,-.003+.039*s],
      [.371+.16*s,1,.33],1.26*v);
    if(food==='Tomato')addPiece('Tomato',...add(panPos,[0,bottom,0]),.08,[1,.488,1]);
    for(let i=0;i<28;i++){
      const a=i*2.4,d=.02*Math.sqrt(i+.67);
      const [height,u]=arc(.244,0,.046*sin(2.61*i));
      const lifted=height*(.764+.287*cos(i));
      const k=i%4===2?food==='Prawn'?'Prawn':'Chunk':'Penne';
      addPiece(k,d*cos(a)+panPos[0],bottom+.012+panPos[1]+lifted+.007*cos(i),
        d*sin(a)+panPos[2]-.046*sin(PI*u),a+.79*u,.841,(i%3-1)*circle*u);
    }
  }else if(motion==='finish'){
    const start=[.192,.108,.009],target=food==='Crouton'?[.017,.111,.027]:
      food==='Dill'?[.024,.096,.012]:[.016,.041,.089];
    const pos=add(start,add(target,start,-1),pulse);
    pos[1]+=.083*sin(PI*pulse);
    addPiece(food,...pos,.54+.68*pulse,food==='Dill'?1.036:1,.183*v);
    hands[1]=palm(add(pos,[.007,food==='Crouton'?.032:.026,.002]),[.803,-.52,-.381],.831,[.28,.847,.62]);
  }

  const ready=motion==='present';
  if(!hands[0])left([-.171,.056+.003*s,.087],[-.732,.082,-.675],.356);
  if(!hands[1])hands[1]=palm([.172,.056-.003*s,.087],[.732,.082,-.675],.356,[.134,.369,1]);
  const focus=hands[1].point;
  const person={lead,outfit,pose:'idle',cooking:hands,
    acting:{lean:(ready?.186:.241)+.022*v+.012*t,nod:-.098+.028*s,tilt:.044*c,arms:[]},
    eyeContact:{pitch:ready?-.44:-.479+.044*v,yaw:-.026-.52*focus[0]+.044*s}};
  for(const hand of hands)hand.point=add(work,hand.point);
  const steam=pan||ready&&id!=='parfait'&&id!=='toast'||motion==='finish'&&id!=='toast';
  if(steam)for(let i=0;i<6;i++){
    const u=(time*.797+.164*i)%1;
    const w=.343+.776*sin(PI*u);
    const plume=addPiece(i%2?'Steam':'Curl',.079*cos(i*2.24)+.044*u*sin(4*u+i),
      (pan?.048:.086)+.134*u,.063*sin(i*2.24),i*1.69+q,w);
    plume.opacity=.151*sin(PI*u);
  }
  group(items,work);
  return {id,step,time,person,items,work,station,motion,ready,table};
}
