import {motorCatalog,availableColors} from './motor-catalog.js';
import {displayCar,studioCanvas,studioPhotos} from './motor-studio.js';
import {loadWheels,wheelKit} from './wheel-detail.js';

const families=[['sport','Sport'],['coupe','Coupe'],['sedan','Sedan'],['suv','SUV'],['van','Van']];
const element=(parent,tag,name)=>{
  const el=document.createElement(tag);el.className=name;parent.append(el);return el;
};

export function showMotorPool(row,game,button,back,accept){
  const stage=element(row,'div','vehicleStage'),info=element(row,'div','leaseDetails');
  const view=element(stage,'div','turntable'),canvas=element(view,'canvas','motorView');
  canvas.width=864;canvas.height=516;
  const render=studioCanvas(canvas);
  let inspect=0,axleAngle=1.17,photos;
  let selected=motorCatalog.find(v=>v.name===game.vehicle?.model)||motorCatalog[0];
  let color=availableColors.find(c=>c[1]===game.vehicle?.color)||availableColors[0],angle=1.09,pending=0,drag=null,mesh=null;
  function paint(){
    pending=0;
    if(!canvas.isConnected)return;
    if(!mesh)mesh=displayCar(selected,color[1],inspect);
    render(mesh,inspect?axleAngle:angle,inspect,photos,!!drag);
  }
  function request(){if(!pending)pending=requestAnimationFrame(paint)}
  function orient(value){
    if(inspect)axleAngle=Math.max(.7,Math.min(2.49,value));
    else angle=value;
    request();
  }
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.onkeydown=e=>{
    const direction=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
    if(!direction&&e.key!=='Home')return;
    e.preventDefault();e.stopPropagation();
    if(direction)orient(inspect?axleAngle+direction*.16:angle+direction*Math.PI/12);
    else orient(inspect?inspect<0?1.17:1.95:1.09);
  };
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,angle:inspect?axleAngle:angle};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const d=(drag.x-e.clientX)*Math.PI/canvas.clientWidth;
    orient(drag.angle+d*(inspect?.69:1.8));
  };
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;request()}};
  const inspectButton=button(view,'Wheels',()=>{
    inspect=inspect?0:-1;axleAngle=1.17;refresh();
  },'axle');
  const spin=button(view,'↻',()=>{
    if(!inspect){angle+=Math.PI/2;request();return}
    inspect=-inspect;axleAngle=inspect<0?1.17:1.95;refresh();
  },'spin');
  const tabs=element(stage,'div','familyTabs');
  const switches=families.map(([style,label])=>button(tabs,label,()=>{
    selected=motorCatalog.find(v=>v.style===style);refresh();
  }));
  const line=element(info,'div','modelLine');
  const move=n=>{
    const list=motorCatalog.filter(v=>v.style===selected.style);
    selected=list[(list.indexOf(selected)+n+list.length)%list.length];refresh();
  };
  button(line,'‹',()=>move(-1)).setAttribute('aria-label','Previous model');
  const title=element(line,'strong','modelName');
  button(line,'›',()=>move(1)).setAttribute('aria-label','Next model');
  const stats=element(info,'div','modelStats');
  const swatches=element(info,'div','paintChips');
  const paints=availableColors.map(pair=>{
    const b=button(swatches,'',()=>{color=pair;refresh()});
    b.style.setProperty('--paint',pair[1]);b.setAttribute('aria-label',pair[0]);b.title=pair[0];return b;
  });
  const caption=element(info,'div','carCaption');
  caption.setAttribute('role','status');
  const take=button(info,'',()=>{
    const result=game.rentVehicle(selected.name,color[1]);
    if(result.error){caption.textContent=result.error;return}
    accept();
  },'strong');
  button(info,'Back',back,'lookBack');
  function refresh(){
    mesh=null;
    request();
    title.textContent=selected.name;
    const group=motorCatalog.filter(v=>v.style===selected.style);
    const [speed,power]=selected.handling;
    stats.textContent=(group.indexOf(selected)+1)+' / '+group.length+'  ·  '+Math.round(speed*2.237)+' mph  ·  '+power.toFixed(1)+' m/s²';
    const detail=inspect<0?'front':inspect>0?'rear':'';
    inspectButton.textContent=inspect?'Whole car':'Wheels';
    inspectButton.setAttribute('aria-label',inspect?'Show whole car':'Inspect wheels');
    spin.classList.toggle('browseAxles',!!inspect);
    spin.textContent=inspect?inspect<0?'Rear':'Front':'↻';
    spin.setAttribute('aria-label',inspect?inspect<0?'Inspect rear wheel':'Inspect front wheel':'Rotate car');
    canvas.setAttribute('aria-label',color[0]+' '+selected.name+(inspect?' · '+detail+' '+selected.rim+' wheel':'')+' · drag or press left or right to rotate, Home to reset');
    switches.forEach((b,i)=>b.setAttribute('aria-pressed',families[i][0]===selected.style?'true':'false'));
    paints.forEach((b,i)=>b.setAttribute('aria-pressed',availableColors[i]===color?'true':'false'));
    const issue=game.rentalIssue(),fee=game.rentalCost(selected.name);
    take.disabled=!!issue||game.cash<fee;
    caption.textContent=issue||(game.cash<fee?'Insufficient funds':color[0]+' · '+selected.rim+' wheels');
    take.textContent=fee?'Rent for $'+fee:'Take delivery';
  }
  refresh();
  studioPhotos().then(images=>{if(canvas.isConnected){photos=images;request()}});
  if(!wheelKit)loadWheels().then(loaded=>{
    if(loaded&&canvas.isConnected){mesh=null;request()}
  });
}
