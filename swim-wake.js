import {articulatePoint} from './actor-model.js';

const foam=[.927,.994,.978],spray=[.755,.942,.966],swell=[.527,.889,.865],shade=[.031,.214,.274];
const sat=x=>Math.min(1,Math.max(0,x));
function fade(a,b,x){const f=sat((x-a)/(b-a));return f*f*(3-2*f)}
function seed(i,j){
  let n=Math.imul(i+71,73856093)^Math.imul(j+33,19349663);
  n=Math.imul(n^n>>>15,0x5bd1e995);
  return ((n^n>>>13)>>>0)/4294967296;
}

// The game copies a visible actor each frame. The underlying swim clock
// stays with the swimmer until they leave the water. Each renderer owns
// its contact history, which can be discarded along with that clock.
export function createSwimWake(){
  const records=new WeakMap(),visible=[];
  function begin(){visible.length=0}
  function watch(p,mesh,pose,floor,frame,range){
    const w=p.swim;
    if(!w||range>=27||visible.length>=6||w.depth<.004)return;
    const t=frame.simTime??frame.time??0;
    const a=p.a||0,c=Math.cos(a),s=Math.sin(a),sea=w.sea;
    function contact(b,dy=0,dz=0){
      const j=mesh.pivots[b];
      const [x,y,z]=articulatePoint([j[0],j[1]+dy,j[2]+dz,b],pose);
      return [p.x+c*x-s*z,y+floor-sea,p.z+s*x+c*z];
    }
    let history=records.get(w);
    if(frame.reducedMotion){
      if(history)records.delete(w);
      return;
    }
    const stamp=t-(history?.t??t);
    if(!history||stamp<0||stamp>.238||Math.hypot(p.x-history.x,p.z-history.z)>.94){
      history={t,x:p.x,z:p.z,next:t,serial:0,marks:[],last:[],links:null};
      records.set(w,history);
    }
    const h=history;
    visible.push({h,sea,range});
    if(h.links&&stamp===0)return;
    const links=[contact(43,-.019),contact(44,-.019),contact(34,-.056,-.167),contact(35,-.056,-.167)];
    const drive=w.drive*w.afloat;
    const marks=h.marks;
    let kept=0;
    for(const m of marks)if(t-m.t<1.58)marks[kept++]=m;
    marks.length=kept;
    // Intersect the swept fingers and toes with the surface. Each entry
    // and release happens at the interpolated contact, even at 20 fps.
    if(h.links){
      for(let i=0;i<links.length;i++){
        const [x0,y0,z0]=h.links[i],[x1,y1,z1]=links[i];
        if((y0<0)===(y1<0)||t-(h.last[i]??-1)<.081)continue;
        const foot=i>1,down=y1<y0,v=Math.min(4.1,Math.abs(y1-y0)/stamp);
        if(v<.074)continue;
        const f=y0/(y0-y1),x=x0+(x1-x0)*f,z=z0+(z1-z0)*f;
        const power=(.35+.65*sat(v/1.65))*(foot&&drive>.3||down?1:.65);
        const id=h.serial++,born=t-stamp*(1-f);
        h.last[i]=born;
        const splash={x,z,t:born,power,id,c,s,foot,kind:1,drops:[]};
        const dx=(x1-x0)/stamp,dz=(z1-z0)/stamp,travel=.67/Math.max(1,Math.hypot(dx,dz));
        for(let j=0;j<3+Math.floor(7*power);j++){
          const yaw=seed(id,j*4)*Math.PI*2;
          const radius=(.31+seed(id,j*4+1)*1.352)*power;
          const lift=(.79+seed(id,j*4+2)*1.98)*(.566+.434*power);
          const r=.008+seed(id,j*4+3)*.022;
          splash.drops.push([dx*travel+radius*Math.cos(yaw),lift,dz*travel+radius*Math.sin(yaw),r]);
        }
        marks.push(splash);
      }
    }
    // Sample the disturbed water at a fixed rate. Leave the bubbles
    // where the swimmer generated them, including on turns and stops.
    const cycle=drive>.2?.082:.169;
    while(h.next<=t){
      const f=h.links?sat(1-(t-h.next)/stamp):1;
      const x=h.x+(p.x-h.x)*f,z=h.z+(p.z-h.z)*f;
      const strength=fade(0,.24,w.depth);
      const size=(.37+drive*.63)*(.94+.19*w.power)*strength;
      const k=h.serial++,side=k%2?1:-1;
      const shift=(seed(k,0)-.5)*.054;
      const wake=(back,width,kind,power)=>marks.push({x:x-s*back+c*width,z:z+c*back+s*width,
        t:h.next,c,s,id:k,kind,power});
      if(w.afloat>.02){
        wake(-.29*drive,.192*side+shift,2,(.47+.47*drive)*w.afloat);
        if(drive>.26)wake(.73+shift,side*.124,3,size);
      }
      if(w.afloat<.96||drive<.41)wake(.06,shift,4,strength*(.72-.45*drive));
      h.next+=cycle;
    }
    if(marks.length>56)marks.splice(0,marks.length-56);
    h.t=t;h.links=links;h.x=p.x;h.z=p.z;
  }

  function draw(effect,right,up,light,software=false){
    let remaining=software?156:268;
    const gain=.328+.672*light;
    for(const {h,sea,range} of visible){
      const near=1-fade(7,19,range),distance=1-fade(12,27,range);
      for(let i=h.marks.length-1;i>=0;i--){
        const m=h.marks[i],age=h.t-m.t,{x,z,c,s,power,id,kind}=m;
        if(age<0)continue;
        const brightness=distance*power*gain;
        function patch(x,z,w,d,tint,alpha,type){
          if(alpha<=.014||remaining<=0)return;
          remaining--;
          if(!software&&type<0){
            type=(type===-1?-5:-4)-seed(id,23)*.43;
          }
          effect(x,sea+.021,z,c*w,0,s*w,-s*d,0,c*d,tint,alpha,type);
        }
        if(kind===1){
          const radius=.091+age*(.55+power*.387);
          const alpha=brightness*(1-fade(.035,1.125,age));
          patch(x,z,radius,radius*1.026,spray,.68*alpha,-1);
          patch(x,z,radius*.52,radius*.78,foam,.87*alpha*(1-fade(0,.53,age)),-4);
          if(near<.01||age>.60)continue;
          for(const [vx,vy,vz,base] of m.drops){
            const y=age*(vy-4.905*age);
            if(y<=0)continue;
            const a=brightness*near*fade(0,.042,y)*(.78+.19*power);
            if(a<.02||remaining<=0)continue;
            const r=base*(.58+.42*(1-fade(.01,.24,age)));
            // Motion extends the highlight along the ballistic tangent.
            const k=.0061;
            effect(x+vx*age,sea+y,z+vz*age,
              right[0]*r,right[1]*r,right[2]*r,
              up[0]*r+vx*k,up[1]*r+(vy-9.81*age)*k,up[2]*r+vz*k,
              foam,a,1);
            remaining--;
          }
        }else if(kind===4){
          const width=.165+.583*age;
          patch(x,z,width,width*1.21,swell,brightness*.58*fade(0,.19,age)*(1-fade(.22,1.36,age)),-1);
        }else{
          const shoulders=kind===2;
          const width=.138+age*(.152+.067*seed(id,1));
          const radius=.259+age*(.064+.166*seed(id,2));
          const extent=(kind===2?.291:.125)*age*(id%2?1:-1);
          const dx=x+c*extent,dz=z+s*extent;
          const alpha=brightness*fade(0,.082,age)*(1-fade(.04,1.514,age));
          patch(dx,dz,width*1.38,radius*1.34,shade,.187*alpha,2);
          patch(dx,dz,width,radius,shoulders?swell:spray,alpha*(shoulders?.532:.713),-4);
        }
        if(remaining<=0)return;
      }
    }
  }
  return {begin,watch,draw,get active(){return visible.length>0}};
}

// The painted air cells also used by the breaking waves are filtered
// at two scales. Each patch keeps its own offset as its radius expands.
export const foamPatch=`
   float offset=fract(-vKind);
   vec2 q=vUv+offset*vec2(1.416,-1.871);
   vec2 fold=sin(vec2(q.x*7.+q.y*4.,q.y*10.-q.x*5.)+sin(q.yx*4.));
   vec2 tile=vec2(offset,1.-offset)+(vUv+fold*.047)*vec2(.109,.146);
   float air=texture2D(uArtwork,tile,.33).a;
   float fine=texture2D(uArtwork,tile*2.593+vec2(.32,.12),.63).a;
   float lace=.64*air+.36*fine;
   if(vKind< -4.5){
     float radius=length(vUv)+.038*fold.x+.037*fold.y;
     float edge=1.-smoothstep(.018,.147,abs(radius-.784));
     alpha=edge*(.124+lace)*(.648+.256*fold.x+.096*fold.y);
   }else{
     float r=dot(vUv,vUv)+.151*fold.x+.145*fold.y;
     float tuft=1.-smoothstep(.048,.988,r);
     alpha=tuft*(.071+.927*smoothstep(.213,.784,lace+.094*fold.x));
   }
`;
