// Value snapshots only. A case may outlive its vehicle, driver, and streamed tile.
const styles={coupe:'Coupe',sedan:'Sedan',suv:'SUV',van:'Van',sport:'GT',taxi:'Cab',police:'Cruiser',boat:'Boat',seaplane:'Plane',bus:'Bus'};
const swatches=[
  ['Gold',240,180,91],['Red',192,85,94],['Blue',73,123,147],['Teal',98,167,164],
  ['Cream',222,214,189],['Navy',73,85,112],['Sage',132,148,131],['Plum',131,63,97],
  ['Black',37,39,46],['Silver',160,163,164],['White',235,237,231],['Orange',227,100,42],
  ['Green',58,116,75],['Yellow',244,205,66],['Pink',223,113,153],['Violet',104,74,155]
];
export function vehicleReport(v){
  if(!v||!Object.hasOwn(styles,v.style))return null;
  const color=/^#[0-9a-f]{6}$/i.test(v.color)?v.color.toLowerCase():'';
  const n=parseInt(color.slice(1),16);
  let paint='',difference=Infinity;
  if(color)for(const [name,r,g,b] of swatches){
    const d=(r-(n>>16))**2+(g-(n>>8&255))**2+(b-(n&255))**2;
    if(d<difference){difference=d;paint=name+' '}
  }
  const model=typeof v.model==='string'&&/^[\w -]{1,24}$/.test(v.model)?v.model:'';
  const speed=Number.isFinite(v.speed)?Math.min(80,Math.abs(v.speed)):0;
  const a=Number.isFinite(v.a)?v.a:0;
  return {style:v.style,model,color,speed,a:v.speed<0?a+Math.PI:a,label:paint+(model||styles[v.style])};
}

// Start each unit's street circuit on a different block. A moving car puts
// roads ahead of its recorded heading first. Walking keeps the original order.
export function vehicleStreets(streets,origin,ride){
  if(!ride||ride.speed<4||streets.length<2)return streets;
  const x=Math.sin(ride.a),z=-Math.cos(ride.a);
  const score=p=>((p.x-origin.x)*x+(p.z-origin.z)*z)/Math.max(1,Math.hypot(p.x-origin.x,p.z-origin.z));
  return streets.slice().sort((a,b)=>score(b)-score(a));
}

export function wantedCard(game){
  const level=game.heat;
  if(!level)return null;
  const phase=game.custodyProgress>0?'BOOKING':game.wantedState||'DISPATCH';
  const progress=phase==='BOOKING'?game.custodyProgress:phase==='SEARCH'?game.heatEscape:0;
  const pct=Math.max(0,Math.min(100,Math.round(progress*100)));
  const label=phase==='BOOKING'?'Arrest '+pct+'%':phase;
  const air=level>=4?game.policeAir.filter(u=>['launch','enroute','orbit'].includes(u.phase)).length:0;
  const response=[level>=4&&game.specialResponse?'SWAT':'',air?'AIR '+air:''].filter(Boolean).join(' · ');
  const ride=game.reportedRide?.label||'';
  return {level,phase,pct,label,response,ride};
}

export function createWantedDisplay(root){
  const stars=Array.from(root.querySelectorAll('.wantedStars i'));
  const field=id=>root.querySelector('.'+id);
  const caption=field('wantedPhase'),support=field('wantedSupport'),ride=field('wantedRide'),meter=field('wantedMeter');
  let last='';
  return game=>{
    const card=wantedCard(game);
    if(!card){if(last){root.hidden=true;last=''}return}
    const {level,phase,pct,label,response,ride:car}=card;
    const key=[level,phase,pct,response,car].join('|');
    if(last===key)return;
    last=key;root.hidden=false;root.dataset.phase=phase;
    stars.forEach((star,i)=>star.classList.toggle('lit',i<level));
    caption.textContent=label;support.textContent=response;
    ride.textContent=car;ride.hidden=!car;
    meter.hidden=phase!=='SEARCH'&&phase!=='BOOKING';
    meter.firstElementChild.style.transform='scaleX('+pct/100+')';
    root.setAttribute('aria-label',['Wanted '+level+' of 5',label,response,car&&'Reported '+car].filter(Boolean).join(', '));
  };
}
