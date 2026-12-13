import {stridePhase} from './locomotion.js';
// Compact gathering places beside marked destinations. All positions are in street coordinates.
const settings={
  cargo:new Set(['packinghouse','canescales','port','gellhorn','gellhornquay','draper','sugar','millport','portline','garage','wildhogapron','milezeroapron']),
  market:new Set(['canalmarket','cuba','tisha','capri','hamlet','bellvillecenter','tackle','waningwater','marshlanding','raceway']),
  view:new Set(['juniperpier','cypressreserve','eastbasin','beach','vice','washington','waxman','penmarch','marsh','park','backcountry','lakeview','northlook','ambrosialake','watson','keys','bigpine','abisso']),
  travel:new Set(['airport','airportservice','wildhog','milezero','rialto','motel'])
};
const colors=['#708b89','#ac775c','#819a73','#b78a65','#8a7992'];
function setting(id){
  for(const [kind,ids] of Object.entries(settings))if(ids.has(id))return kind;
  return 'bench';
}
function local(site,u,v){
  return {x:site.x+site.dx*u-site.dz*v,z:site.z+site.dz*u+site.dx*v};
}
export function drawDestination(g,s,lod){
  const yaw=Math.atan2(s.dz,s.dx);
  const box=(u,y,v,w,h,d,c)=>{const p=local(s,u,v);g.box(p.x,s.y+y,p.z,w,h,d,c,yaw)};
  const cylinder=(u,y,v,r,h,c)=>{const p=local(s,u,v);g.cyl(p.x,s.y+y,p.z,r,r,h,c,6)};
  if(s.setting==='hike'){
    box(.55,.80,0,.15,1.60,.15,'#836f53');
    box(.55,1.38,0,.53,.38,.11,'#567a65');
    if(!lod){box(.55,1.39,-.065,.30,.10,.027,'#ddd6a1');box(.65,1.46,-.066,.10,.07,.027,'#ddd6a1');}
  }else if(s.setting==='market'){
    // Foldout produce stand with canvas valance, crates, and two kinds of fruit.
    box(0,.86,0,2.35,.15,.96,'#ad895d');
    for(const u of [-1.02,1.02])for(const v of [-.38,.38])box(u,.46,v,.08,.92,.08,'#826d57');
    for(const u of [-1.08,1.08])box(u,1.48,.36,.075,2.96,.075,'#877763');
    for(let i=0;i<5;i++){
      const color=i%2?'#ede0b9':'#528984',u=(i-2)*.58;
      box(u,2.58,.01,.58,.10,1.73,color);box(u,2.41,-.83,.58,.24,.055,color);
    }
    if(!lod)for(const u of [-.66,0,.66]){
      box(u,.99,0,.59,.16,.63,'#c39b6d');
      for(let j=0;j<4;j++)cylinder(u+((j%2)-.5)*.23,1.11,(Math.floor(j/2)-.5)*.23,.094,.14,u===0?'#b85b46':'#96a253');
    }
  }else if(s.setting==='cargo'){
    // A short hand truck and stacked delivery cases leave the curbside approach open.
    for(const [u,v,h,c] of [[-.45,0,.60,'#926f51'],[.47,.09,.46,'#be9867'],[-.43,.01,.36,'#bc9468']]){
      const base=h===.36?.60:0;
      box(u,base+h/2,v,.83,h,.78,c);
      if(!lod)for(const a of [-.25,.25])box(u+a,base+h+.008,v,.042,.016,.78,'#d7bd8a');
    }
    for(const u of [-1.27,-.87]){box(u,.58,.36,.055,1.10,.055,'#607e79');box(u,.13,.35,.16,.22,.20,'#414d50')}
    box(-1.07,1.13,.36,.46,.06,.065,'#758984');box(-1.07,.13,.08,.52,.05,.48,'#6a8179');
  }else{
    for(const u of [-.74,.74])box(u,.24,0,.14,.48,.45,'#67776e');
    for(const v of [-.16,0,.16])box(0,.49,v,1.96,.085,.13,'#ac8868');
    for(const u of [-.76,.76])box(u,.67,.23,.065,.47,.075,'#758277');
    for(const y of [.68,.86])box(0,y,.23,1.92,.13,.075,'#ad8a68');
    if(s.setting==='view'){
      // Interpretation panel in a timber stand at the end of the bench.
      for(const u of [1.10,1.85])box(u,.59,.07,.095,1.18,.09,'#846b50');
      box(1.47,1.16,0,.99,.48,.10,'#61766d');
      if(!lod){box(1.47,1.16,-.059,.87,.36,.02,'#d3c99f');box(1.34,1.17,-.073,.40,.23,.014,'#7c9d83');}
    }else{
      cylinder(1.65,.35,0,.30,.7,s.setting==='travel'?'#7a9195':'#698175');
      cylinder(1.65,.72,0,.32,.085,'#475d59');
    }
  }
}

export function installDestinationLife(world,{roadsNear,fits,place,roadDistance}){
  const trailIds=new Set((world.trails||[]).map(trail=>trail.id));
  const covered=new Set([...(world.venues||[]).map(v=>v.id),...trailIds,'oceanhotel','pelicanpier','keybridge',
    ...(world.interchanges||[]).map(j=>j.id),...(world.keyLento?['keyquay','marina']:[])]);
  const stops=[];
  function clear(x,z,level=true){
    const r=3.35,ground=world.heightAt||(()=>0);
    if(!fits(x,z,r)||world.keyLento?.isReserved(x,z,r)||world.trailAt?.(x,z,r))return false;
    if((world.runways||[]).some(strip=>roadDistance(x,z,strip)<strip.w/2+r))return false;
    const base=ground(x,z);
    for(const [u,v] of [[r,0],[-r,0],[0,r],[0,-r]]){
      if(world.terrain(x+u,z+v)==='water'||(level&&Math.abs(ground(x+u,z+v)-base)>.30))return false;
    }
    return !world.visitScenerySolids?.(x-r,z-r,x+r,z+r,solid=>Math.hypot(x-solid.x,z-solid.z)<solid.r+r);
  }
  function findStop(p){
    const roads=roadsNear(p.x,p.z).filter(r=>r.roadClass!=='ramp');
    // Prefer a town street. An island label can sit on a bridge, in which case
    // look for dry ground beside its landfall as well as the road under the pin.
    roads.sort((a,b)=>roadDistance(p.x,p.z,a)-roadDistance(p.x,p.z,b));
    for(const extended of [false,true]){
      const candidates=[];
      for(const r of roads.slice(0,12)){
        const length=Math.hypot(r.x2-r.x1,r.z2-r.z1);
        if(length<8||(!extended&&(r.deck||r.roadClass==='freeway')))continue;
        const ux=(r.x2-r.x1)/length,uz=(r.z2-r.z1)/length;
        const anchor=Math.max(0,Math.min(length,(p.x-r.x1)*ux+(p.z-r.z1)*uz));
        const setbacks=r.roadClass==='freeway'?[16,24,36]:extended?[4.4,11,19,28]:[4.4,7.8,12.5];
        const runs=extended?[0,18,-18,39,-39,67,-67,100,-100,145,-145]:[0,6,-6,13,-13,24,-24,35,-35];
        for(const d of runs){
          const t=anchor+d;if(t<0||t>length)continue;
          for(const offset of setbacks)for(const side of [1,-1]){
            const off=(r.w/2+offset)*side,x=r.x1+ux*t-uz*off,z=r.z1+uz*t+ux*off;
            const dist=(x-p.x)**2+(z-p.z)**2;
            if(dist>(extended?160:46)**2)continue;
            candidates.push({x,z,dx:ux*side,dz:uz*side,dist});
          }
        }
      }
      candidates.sort((a,b)=>a.dist-b.dist);
      for(const {x,z,dx,dz} of candidates){
        if(clear(x,z))return {id:p.id,kind:'destination',setting:setting(p.id),x,z,dx,dz};
      }
    }
    // Mountain grades and offshore island labels can put the nearest level
    // patch away from the road. Follow the existing lookout or the actual shore.
    const anchor=(world.landmarks||[]).find(l=>l.id===p.id)||p;
    for(const level of [true,false])for(const radius of [5,9,15,23,32,46,60,85,105,135,150,165]){
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16,dx=Math.cos(a),dz=Math.sin(a),x=anchor.x-dz*radius,z=anchor.z+dx*radius;
        if(clear(x,z,level))return {id:p.id,kind:'destination',setting:level?setting(p.id):'hike',x,z,dx,dz};
      }
    }
  }
  for(const p of world.places){
    if(covered.has(p.id))continue;
    const s=findStop(p);if(!s)continue;
    s.seed=stops.length;stops.push(s);
    place(s);
  }
  const inherited=world.venuePeopleAt;
  world.venuePeopleAt=(time,player)=>{
    const cast=inherited?.(time,player)||[];
    if(!player)return cast;
    for(const s of stops){
      if((player.x-s.x)**2+(player.z-s.z)**2>105**2)continue;
      const yaw=Math.atan2(s.dz,s.dx),work=s.setting==='cargo'||s.setting==='market';
      const vacancy=s.setting==='travel',u=work?0:-.46,v=work?.87:.03;
      cast.push({...local(s,u,v),id:s.id+'-host',a:yaw,role:work?'owner':'guest',color:colors[s.seed%colors.length],pose:work?'talk':s.setting==='hike'?'watch':'sit'});
      const cycle=(time+s.seed*5)%16,across=cycle<5?cycle:cycle<8?5:cycle<13?13-cycle:0;
      const walking=cycle<5||cycle>=8&&cycle<13;
      const pose=walking?(vacancy?'luggage':'idle'):s.setting==='cargo'?'carry':'watch';
      cast.push({...local(s,across-2.5,-1.45),id:s.id+'-visitor',a:yaw+(walking?(cycle<5?1:-1)*Math.PI/2:Math.PI),
        color:colors[(s.seed+1)%colors.length],role:s.setting==='cargo'?'deckhand':'guest',walk:walking?stridePhase(.3,cycle<5?across:5-across,1):0,speed:walking?1:0,pose});
      if(work||vacancy)cast.push({...local(s,1.29,-.80),id:s.id+'-local',a:yaw-2.4,role:'local',
        color:colors[(s.seed+2)%colors.length],pose:s.setting==='cargo'?'phone':'talk'});
    }
    for(const d of world.docks||[]){
      if(d.id==='keyquay'||Math.hypot(player.x-d.x,player.z-d.z)>135)continue;
      const place=(u,v)=>({x:d.x+d.rx*u+d.fx*v,z:d.z+d.rz*u+d.fz*v});
      const freight=d.w>6,heading=Math.atan2(d.fx,-d.fz),cycle=(time+d.len)%30;
      const run=cycle<12?cycle:cycle<15?12:cycle<27?27-cycle:0,walking=cycle<12||cycle>=15&&cycle<27;
      cast.push({...place(-d.w*.30,d.len-2),id:d.id+'-pier',a:heading+(freight?.6:Math.PI/2),role:freight?'deckhand':'guest',
        color:freight?'#a57b5c':'#67968b',pose:freight?'line':'fish'});
      cast.push({...place(.62,7+run),id:d.id+'-crew',a:heading+(cycle>=15?Math.PI:0),color:'#9b876a',role:'deckhand',
        pose:freight?'carry':walking?'idle':'watch',walk:walking?stridePhase(.7,cycle<12?run:12-run,1):0,speed:walking?1:0});
    }
    for(const [i,trail] of (world.trails||[]).entries()){
      const {points,lookout}=trail,head=trail.trailhead;
      if(Math.hypot(player.x-head.x,player.z-head.z)<150){
        // Stay on the authored tread around bends, leaving room down its center.
        const cycle=(time+i*11)%54,along=12+(cycle<22?cycle:cycle<27?22:cycle<49?49-cycle:0);
        const idx=points.findIndex(p=>p.s>=along);
        if(idx>0){
          const a=points[idx-1],b=points[idx],len=b.s-a.s,t=(along-a.s)/len,dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
          const walking=cycle<22||cycle>=27&&cycle<49;
          cast.push({id:trail.id+'-hiker',x:a.x+t*(b.x-a.x)-dz*.61,z:a.z+t*(b.z-a.z)+dx*.61,
            a:Math.atan2(dx,-dz)+(cycle>=27?Math.PI:0),color:colors[i],role:'guest',walk:walking?stridePhase(.1,cycle<22?cycle:cycle-27,1):0,speed:walking?1:0,pose:walking?'idle':'watch'});
        }
      }
      if(Math.hypot(player.x-lookout.x,player.z-lookout.z)<100){
        const last=points.at(-2),length=lookout.s-last.s,dx=(lookout.x-last.x)/length,dz=(lookout.z-last.z)/length;
        cast.push({id:trail.id+'-watcher',x:lookout.x+2.85*dx-1.55*dz,z:lookout.z+2.85*dz+1.55*dx,
          a:Math.atan2(dx,-dz)+.25,color:colors[(i+2)%colors.length],role:'guest',pose:'watch'});
      }
    }
    return cast;
  };
  return stops;
}
