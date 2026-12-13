import {motorCatalog,availableColors} from './motor-catalog.js';
import {drawPreview} from './wardrobe.js';
import {loadWheels,wheelKit} from './wheel-detail.js';
import {fitWheels} from './canvas-wheels.js';
import {assembleMotor,wheelFit} from './studio-motor.js';

const families=[['sport','Sport'],['coupe','Coupe'],['sedan','Sedan'],['suv','SUV'],['van','Van']];
const element=(parent,tag,name)=>{
  const el=document.createElement(tag);el.className=name;parent.append(el);return el;
};

function displayCar(spec,paint){
  const vertices=[],faces=[],indices=new Map();
  const id=pt=>{
    if(indices.has(pt))return indices.get(pt);
    const index=vertices.length;vertices.push(pt);indices.set(pt,index);return index;
  };
  const palette=new Map();
  function panel(a,b,c,color,material,n,normals){
    if(material===38||material===39)color='#547489';
    if(!palette.has(color)){
      const v=parseInt(color.slice(1),16);
      palette.set(color,[v>>16,v>>8&255,v&255]);
    }
    const slot=material===24?4:material===1||material===34?3:0;
    const ambient=material===23&&palette.get(color)[0]>70?.62:1;
    faces.push({ids:[id(a),id(b),id(c)],color,slot,base:palette.get(color),normals,
      ambient:[ambient,ambient,ambient]});
  }
  assembleMotor({tri(...args){
    if(!wheelKit||args[4]!==23&&args[4]!==24)panel(...args);
  }},spec,paint,true);
  if(wheelKit)fitWheels(wheelFit(spec.style),spec.rim,[0,0],(a,b,c,color,mat,n,corners,turn,sign)=>{
    const order=sign<0?[0,2,1]:[0,1,2];
    panel(a,b,c,color,mat,n,order.map(i=>turn(corners[i])));
  });
  return {vertices,faces};
}

export function showMotorPool(row,game,button,back,accept){
  const stage=element(row,'div','vehicleStage'),info=element(row,'div','leaseDetails');
  const view=element(stage,'div','turntable'),canvas=element(view,'canvas','motorView');
  canvas.width=720;canvas.height=430;
  let selected=motorCatalog.find(v=>v.name===game.vehicle?.model)||motorCatalog[0];
  let color=availableColors.find(c=>c[1]===game.vehicle?.color)||availableColors[0],angle=1.09,pending=0,drag=null,mesh=null;
  function paint(){
    pending=0;
    if(!mesh)mesh=displayCar(selected,color[1]);
    const lift=selected.style==='van'?1.08:selected.style==='suv'?.966:.74;
    drawPreview(canvas,mesh.vertices,mesh.faces,angle,canvas.width/5.91,canvas.height*.50+lift*117,.266);
  }
  function request(){if(!pending)pending=requestAnimationFrame(paint)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,angle}};
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    angle=drag.angle+(drag.x-e.clientX)*Math.PI*1.8/canvas.clientWidth;request();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  const spin=button(view,'↻',()=>{angle+=Math.PI/2;request()},'spin');
  spin.setAttribute('aria-label','Rotate car');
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
    canvas.setAttribute('aria-label',color[0]+' '+selected.name+' · drag to spin');
    switches.forEach((b,i)=>b.setAttribute('aria-pressed',families[i][0]===selected.style?'true':'false'));
    paints.forEach((b,i)=>b.setAttribute('aria-pressed',availableColors[i]===color?'true':'false'));
    const issue=game.rentalIssue(),fee=game.rentalCost(selected.name);
    take.disabled=!!issue||game.cash<fee;
    caption.textContent=issue||(game.cash<fee?'Insufficient funds':color[0]+' · '+selected.rim+' wheels');
    take.textContent=fee?'Rent for $'+fee:'Take delivery';
  }
  refresh();
  if(!wheelKit)loadWheels().then(loaded=>{
    if(loaded&&canvas.isConnected){mesh=null;request()}
  });
}
