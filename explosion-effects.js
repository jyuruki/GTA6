// Stateless, deterministic blast art. Both renderers use the same particles;
// no particle objects survive a frame and the simulation owns their lifetime.
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const FIRE=[[1,.22,.025],[1,.46,.055],[1,.76,.24],[1,.94,.66]];
const SMOKE=[[.18,.19,.21],[.26,.27,.29],[.34,.34,.35]];
const DUST=[.54,.48,.40],EMBER=[1,.55,.12],FLASH=[1,.94,.78];
export const MAX_BLASTS=20;
export function blastLifetime(p){return p.duration||((p.kind==='vehicle'||p.kind==='airframe')?7.2:5.6)}
export function blastRadius(p){return clamp(p.scale||(p.kind==='vehicle'?5.6:p.kind==='airframe'?7:4.4),1,9)}
export function addBlast(bursts,p){
  // Coalesce coincident RPG/car reports, retaining the large vehicle envelope.
  const same=bursts.find(b=>b.age<.09&&Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z)<2.8);
  if(same){same.scale=Math.max(blastRadius(same),blastRadius(p));same.duration=Math.max(blastLifetime(same),blastLifetime(p));return same}
  if(bursts.length>=MAX_BLASTS){
    // Preserve live, visible blasts: omit further effects during extreme chains.
    // Damage and impact callbacks still run for every explosion.
    return null;
  }
  const b={x:p.x,y:p.y,z:p.z,kind:p.kind,scale:blastRadius(p),age:0,duration:blastLifetime(p)};bursts.push(b);return b;
}
const range=(p,eye)=>Math.hypot(p.x-eye[0],p.y-eye[1],p.z-eye[2]);
export function visitExplosionParticles(scene,eye,right,up,visit){
  if(!scene?.bursts?.length)return;
  // Back to front preserves dense smoke with normal alpha compositing. Limit
  // nearby plumes, not particle quality, for a bounded mobile draw batch.
  const visible=scene.bursts.filter(p=>range(p,eye)<380).sort((a,b)=>range(a,eye)-range(b,eye)).slice(0,7).reverse();
  let budget=560;
  function puff(x,y,z,r,color,alpha,kind=2,stretch=1){
    if(alpha<=.012||budget--<=0)return;
    visit(x,y,z,right[0]*r,right[1]*r,right[2]*r,up[0]*r*stretch,up[1]*r*stretch,up[2]*r*stretch,color,alpha,kind);
  }
  for(const p of visible){
    const t=Math.max(0,p.age),R=blastRadius(p),life=blastLifetime(p),d=range(p,eye),lod=d>170?2:1;
    if(t>=life)continue;
    // Dark rolling smoke persists after the fast incandescent fire front.
    for(let i=0;i<16;i+=lod){
      const delay=(i%5)*.075,age=t-delay;if(age<.12)continue;
      const a=i*2.399+.35,r=R*(.14+Math.min(age,2)*(.16+(i%4)*.035));
      const lift=R*(.13+age*(.22+(i%3)*.035));
      const fade=clamp((life-age)/2.3,0,1)*clamp(age/.65,0,1);
      puff(p.x+Math.cos(a)*r+age*.32,p.y+lift,p.z+Math.sin(a)*r+age*.16,
        R*(.18+Math.min(age,3.8)*.18),SMOKE[i%3],fade*(.57+(i%2)*.14),2,1.12);
    }
    if(t<1.6){
      for(let i=0;i<13;i+=lod){
        const age=t-(i%4)*.018;if(age<0)continue;
        const a=i*2.399,travel=1-Math.exp(-age*5.2),r=R*travel*(.22+(i%3)*.13);
        const fade=clamp(1-age/(.80+(i%4)*.15),0,1),size=R*(.16+travel*.32)*Math.sqrt(fade);
        puff(p.x+Math.cos(a)*r,p.y+R*(.07+age*.32+(i%3)*.09),p.z+Math.sin(a)*r,size,FIRE[Math.min(3,Math.floor(fade*3.9))],fade*.96,3);
        if(i%3===0)puff(p.x+Math.cos(a)*r,p.y+R*(.07+age*.32+(i%3)*.09),p.z+Math.sin(a)*r,size*.5,FIRE[3],fade*.8,3);
      }
    }
    if(t<.22)puff(p.x,p.y+.25,p.z,R*(.85+t*2.3),FLASH,(1-t/.22)*.75,3);
    // A low annulus expands as individual soft dust lobes, never a solid disk.
    if(t<1.35){
      const r=R*(.2+t*2.15),fade=Math.sin(Math.PI*clamp(t/1.35,0,1))*.40;
      for(let i=0;i<20;i+=lod){const a=i*TAU/20;
        puff(p.x+Math.cos(a)*r,p.y-.5+t*.22,p.z+Math.sin(a)*r,R*(.12+t*.15),DUST,fade,2,.42);
      }
    }
    // Tracer-like hot fragments use ballistic trajectories and cool out early.
    if(t<2.1)for(let i=0;i<16;i+=lod){
      const a=i*2.399,v=R*(.8+(i%4)*.22),h=R*(.65+(i%3)*.20),y=h*t-4.9*t*t;
      if(y<-.6)continue;
      puff(p.x+Math.cos(a)*v*t,p.y+y,p.z+Math.sin(a)*v*t,.045+R*.014,EMBER,clamp(1-t/2.1,0,1),3,2.2);
    }
  }
}
export function visitExplosionDebris(p,tri){
  const t=p.age,R=blastRadius(p);if(t<0||t>2.7)return;
  for(let i=0;i<10;i++){
    const a=i*2.399,v=R*(.65+(i%4)*.17),lift=R*(.7+(i%3)*.19)*t-4.9*t*t;
    if(lift<-.8)continue;
    const x=p.x+Math.cos(a)*v*t,z=p.z+Math.sin(a)*v*t,y=p.y+lift,s=.09+(i%3)*.055,spin=t*(8+i);
    const u=[Math.cos(spin)*s,Math.sin(spin)*s,0],v2=[0,Math.cos(spin)*s,Math.sin(spin)*s];
    const A=[x-u[0],y-u[1],z],B=[x+u[0],y+u[1],z],C=[x+v2[0],y+v2[1],z+v2[2]];
    tri(A,B,C,t<.17?'#ffba59':'#373334',t<.17?4:1);tri(A,C,B,'#29282b',1);
  }
}
export function explosionLights(scene,eye,out=new Float32Array(8)){
  out.fill(0);let i=0;
  const active=(scene?.bursts||[]).filter(p=>p.age<.75&&range(p,eye)<100).sort((a,b)=>range(a,eye)-range(b,eye));
  for(const p of active.slice(0,2)){out.set([p.x,p.y+1,p.z,blastRadius(p)*Math.exp(-p.age*4.5)],i);i+=4}
  return out;
}
export function explosionCamera(cam,scene,reducedMotion=false){
  if(reducedMotion||!scene?.bursts?.length)return cam;
  let x=0,y=0;
  for(const p of scene.bursts){
    const d=Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z),t=p.age-d/180;
    if(t<0||t>.6||d>65)continue;
    const amp=Math.min(.13,blastRadius(p)*.034)*(1-d/65)*Math.exp(-t*7);
    x+=Math.sin(t*73+1)*amp;y+=Math.sin(t*91)*amp;
  }
  // Target-only offsets cannot shove the camera through a wall or accumulate.
  return x||y?{...cam,tx:cam.tx+clamp(x,-.17,.17),ty:cam.ty+clamp(y,-.14,.14)}:cam;
}
