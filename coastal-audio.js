// Local sound beds play sparingly and grow quieter inside a vehicle.
const clamp=v=>Math.max(0,Math.min(1,v));
export function coastalRegion(world,p){
  const near=(place,r)=>{
    if(!place)return 0;
    return clamp(1-Math.hypot(p.x-place.x,p.z-place.z)/r);
  };
  if(!world?.places)return null;
  for(const [id,kind,radius] of [['oceanhotel','hotel',68],['pelicanpier','ferry',145],['keyquay','harbor',620],['marina','harbor',310],['gellhornquay','port',440],['beach','beach',720],['marshlanding','marsh',490],['park','woods',900]]){
    const weight=near(world.places.find(q=>q.id===id),radius);
    if(weight>.025)return {kind,weight};
  }
  return null;
}

export function playCoast(region,time,driving,tone,noise){
  if(!region)return;
  const level=(driving?.46:1)*region.weight;
  if(level<.025)return;
  const t=time+.01;
  if(['beach','harbor','port','ferry'].includes(region.kind)){
    noise(t,.29,.046*level,800,'lowpass');noise(t+.20,.32,.026*level,1220,'lowpass');
  }
  const roll=Math.random();
  if(region.kind==='hotel'){
    if(roll<.21){
      tone(392,t,.52,.011*level,'sine');tone(493.88,t+.12,.47,.008*level);
      tone(659.25,t+.28,.61,.009*level);
    }else if(roll<.38){
      for(let i=0;i<4;i++)noise(t+i*.105,.05,.025*level,630);
    }
  }else if(region.kind==='ferry'&&roll<.20){
    tone(97.99,t,.76,.035*level,'triangle');tone(146.83,t,.76,.02*level);tone(196,t+.48,.30,.014*level);
  }else if(region.kind==='harbor'){
    if(roll<.32){tone(1230,t+.40,.075,.016*level);tone(1740,t+.49,.18,.009*level);tone(1004,t+.73,.14,.006*level)}
    else if(roll<.53){tone(77,t+.2,.33,.021*level,'triangle');tone(82,t+.59,.28,.014*level,'triangle')}
  }else if(region.kind==='port'&&roll<.32){
    for(let i=0;i<3;i++)tone(740,t+i*.45,.16,.018*level,'triangle');
  }else if(region.kind==='beach'&&roll<.35){
    tone(950,t+.25,.16,.013*level);tone(1120,t+.38,.19,.013*level);tone(837,t+.70,.20,.01*level);
  }else if(region.kind==='marsh'||region.kind==='woods'){
    for(let i=0;i<3;i++){tone(2920+i*110,t+i*.14,.08,.014*level);tone(3170,t+.5+i*.14,.06,.008*level)}
  }
}
