// Vehicle damage, fatal explosions and blast propagation. Independent of rendering.
export const EXPLOSION_WEAR=.94;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function isWreck(v){return !!v?.destroyed}
export function createVehicleDestruction({fleet,burst,onExplode,blastWear}){
 function ignite(v,source='impact'){
  if(!v||v.destroyed)return false;
  v.destroyed=true;v.damaged=1;v.crush=[1,1,1,1];
  v.speed=v.lateral=v.impactX=v.impactZ=v.impactYaw=0;
  v.braking=true;v.hazards=false;v.emergencyLights=false;v.cruise=0;
  delete v.impactMotion;delete v.nav;delete v.route;
  const prior=v.driver;
  if(prior==='traffic'||prior==='police'||v.waitingDriver){
   v.deadDriver=v.deadDriver||{health:0,incapacitated:true,down:true};
   v.deadDriver.health=0;v.deadDriver.incapacitated=true;v.deadDriver.down=true;
  }
  v.driver=null;v.waitingDriver=false;
  v.color='#292a2d';
  burst?.({x:v.x,y:v.y||0,z:v.z,kind:'vehicle',scale:source==='rpg'?6.2:5.4,duration:7.2});
  onExplode?.(v,source);
  return true;
 }
 function detonate(v,source='impact'){
  if(!ignite(v,source))return false;
  // A close blast chains into neighbouring vehicles; weaker outskirts scorch them.
  const queue=[v],seen=new Set([v]);let processed=0;
  while(queue.length&&processed++<24){
   const centre=queue.shift();
   for(const other of fleet()){
    if(!other||seen.has(other)||other.destroyed)continue;
    const d=distance(centre,other);
    if(d>16)continue;
    const wear=blastWear?blastWear(centre,other):(d<5.5?1:d<10?.52:.18);
    if(wear<=0)continue;
    seen.add(other);
    other.damaged=Math.min(1,(other.damaged||0)+wear);
    if(other.damaged>=EXPLOSION_WEAR&&ignite(other,'chain'))queue.push(other);
   }
  }
  return true;
 }
 function hit(v,wear=0,source='bullet'){
  if(!v||v.destroyed)return false;
  v.damaged=Math.max(0,Math.min(1,(v.damaged||0)+Math.max(0,wear)));
  if(source==='rpg'||v.damaged>=EXPLOSION_WEAR)return detonate(v,source);
  return false;
 }
 return {hit,detonate,isWreck};
}
