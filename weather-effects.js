import {signalAspect,cycleSeconds} from './road-signals.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fract=x=>x-Math.floor(x);
const wrap=(x,span)=>x-Math.floor(x/span)*span;
const seeds=new Float32Array(800*4);
let seed=4177;
for(let i=0;i<seeds.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;seeds[i]=seed/4294967296;}
const wetLamp=[1,.76,.39],whiteLamp=[.92,.93,.87],redLamp=[1,.22,.14],greenLamp=[.16,1,.58],amberLamp=[1,.66,.13];
const rainColor=[.72,.83,.89],sprayColor=[.74,.80,.79];

export const cloudCover=frame=>clamp(((frame.weather?.cloud||0)-.07)/.93,0,1);

// Record broad suspended slabs as the original world mesh is built. Precipitation
// stops at the same rotated marquees and roofs shown by the exterior renderer.
export function captureRainRoofs(builder){
  const roofs=[],box=builder.box;
  builder.rainRoof=(x,top,z,w,d,a=0)=>{
    roofs.push({x,z,top,hw:w/2,hd:d/2,r:Math.hypot(w,d)/2,co:Math.cos(a),si:Math.sin(a)});
  };
  builder.box=(x,y,z,w,h,d,aColor,a=0,tag)=>{
    if(y-h/2>2.0&&h<1.1&&Math.min(w,d)>1.45&&Math.max(w,d)>3){
      builder.rainRoof(x,y+h/2,z,w,d,a);
    }
    return box(x,y,z,w,h,d,aColor,a,tag);
  };
  let gridX=Infinity,gridZ=Infinity,near=[];
  return function nearby(cam){
    const gx=Math.floor(cam.x/16),gz=Math.floor(cam.z/16);
    if(gx!==gridX||gz!==gridZ){
      gridX=gx;gridZ=gz;
      const cx=(gx+.5)*16,cz=(gz+.5)*16;
      near=roofs.filter(p=>Math.abs(p.x-cx)<p.r+36&&Math.abs(p.z-cz)<p.r+36);
    }
    return near;
  };
}
export function skyFlash(frame){
  return (frame.weather?.lightning||0)*(frame.reducedMotion?.06:1);
}

// Both renderers consume the same world-space streaks, mirror points and wheel spray.
export function createWeatherEffects(world,lampBroken,profileFor,nearbyRoofs){
  const ground=world.heightAt||(()=>0);
  let lastTime=null,drift=0;
  return function visit(frame,forward,right,up,light,emit,shadedLamps=false){
    const weather=frame.weather;
    if(!weather||weather.rain<.008&&weather.wetness<.025)return;
    const {cam}=frame,t=frame.simTime??frame.time??0,wet=weather.wetness,rain=weather.rain,wind=weather.wind;
    const floor=ground(cam.x,cam.z),eyeHeight=Math.max(.45,cam.y-floor);
    const step=lastTime===null?0:clamp(t-lastTime,0,.25);
    lastTime=t;drift+=step*(.6+wind*2.6);
    function reflect(x,y,z,color,strength,spread){
      const dx=x-cam.x,dz=z-cam.z,dist=Math.hypot(dx,dz);
      if(dist<2||dist>72||dx*forward[0]+dz*forward[2]<-1)return;
      const surface=ground(x,z),h=y-surface;
      if(h<=.08)return;
      const u=dx/dist,v=dz/dist,f=eyeHeight/(h+eyeHeight);
      const mx=cam.x+dx*f,mz=cam.z+dz*f;
      if(world.surface&&world.surface(mx,mz)!=='paved')return;
      const reach=clamp(dist*.19,.8,5.8)*spread;
      const half=clamp(.075+dist*.010,.1,.71)*spread,span=.11*reach;
      const field=x*.136+z*.121;
      const h0=ground(mx,mz)+.105,slope=(ground(mx+u*reach,mz+v*reach)-ground(mx-u*reach,mz-v*reach))/(2*reach);
      // Broken caustics lie across the reflection axis, concentrated at the mirror point.
      for(let i=-8;i<=8;i++){
        const k=i/8,fade=1-k*k,seed=fract(Math.sin(i*78.37+field)*4747.5);
        const along=(k+(seed-.5)*.08)*reach,cross=(seed-.5)*half*.51;
        const cx=mx+along*u-cross*v,cz=mz+along*v+cross*u,cy=h0+slope*along;
        const width=half*(.36+seed*.9)*(.45+.55*fade);
        emit(cx,cy,cz,-v*width,0,u*width,u*span*(.67+.28*seed),0,v*span*(.67+.28*seed),color,wet*fade*strength*(.30+.70*seed),1);
      }
    }
    if(wet>.025){
      const strength=.24+.62*(1-light);
      if(!shadedLamps){
        const lights=world.roadside?.lighting?.(cam.x,cam.z).lights||world.roadside?.lightsNear(cam.x,cam.z)||[];
        for(const p of lights){
          if(p.family===3||p.family===7)continue;
          const d=Math.hypot(p.x-cam.x,p.z-cam.z);
          if(d<72)reflect(p.x,p.y,p.z,wetLamp,strength*clamp((72-d)/17,0,1),1.2);
        }
      }
      for(const j of world.trafficSignals||[]){
        if(Math.abs(j.x-cam.x)>78||Math.abs(j.z-cam.z)>78)continue;
        for(const arm of j.arms){
          const p=arm.head;if(!p||(cam.x-p.x)*arm.dx+(cam.z-p.z)*arm.dz>1)continue;
          const signal=signalAspect(t+arm.offset+arm.group*cycleSeconds/2);
          reflect(p.x,p.y+.53-.53*signal,p.z,signal===0?redLamp:signal===1?amberLamp:greenLamp,.59+.23*(1-light),1.06);
        }
      }
      let seen=0;
      for(const v of frame.cars||[]){
        if(['plane','seaplane','boat'].includes(v.style)||Math.hypot(v.x-cam.x,v.z-cam.z)>44)continue;
        const a=v.a||0,s=Math.sin(a),c=Math.cos(a),orientation=(cam.x-v.x)*s-(cam.z-v.z)*c;
        const front=orientation>0,end=front?1.99:-1.96,profile=v.crush?.some(depth=>depth>0)?profileFor(v):null;
        const brake=v.braking||v.brake;
        const level=front?.49+.30*(1-light):brake?.88:.37;
        for(const side of [-1,1]){
          if(lampBroken(profile,side,front?-1:1))continue;
          reflect(v.x+s*end+c*side*.72,ground(v.x,v.z)+.64,v.z-c*end+s*side*.72,front?whiteLamp:redLamp,level,.71);
        }
        const speed=Math.abs(v.speed||0);
        if(speed>4&&wet>.18){
          const sign=(v.speed||0)<0?-1:1;
          for(let i=0;i<10;i++){
            const age=fract(t*1.55+i*.283+(v.id||0)*.13);
            const side=i%2?1:-1,back=-sign*(1.22+age*Math.min(5.1,speed*.23));
            const spread=side*(.77+age*.61),x=v.x+s*back+c*spread,z=v.z-c*back+s*spread;
            const y=ground(v.x,v.z)+.15+.39*age,r=.13+.36*age;
            emit(x,y,z,right[0]*r,0,right[2]*r,up[0]*r,up[1]*r,up[2]*r,sprayColor,.26*wet*clamp((speed-4)/12,0,1)*(1-age),2);
          }
        }
        if(++seen>=8)break;
      }
    }
    if(rain<.015)return;
    // A fixed irregular volume wraps around the camera in world space. Pitching,
    // turning or moving changes each streak's parallax and depth occlusion.
    const span=35,x0=cam.x+forward[0]*7-span/2,z0=cam.z+forward[2]*7-span/2,y0=cam.y-6;
    const roofs=nearbyRoofs(cam);
    const count=Math.round((110+rain*665)*(frame.reducedMotion?.67:1));
    for(let i=0;i<count;i++){
      const idx=i*4,s=seeds[idx+3];
      const x=x0+wrap(seeds[idx]*span+drift*.82-x0,span);
      const z=z0+wrap(seeds[idx+1]*span+drift*.49-z0,span);
      const y=y0+wrap(seeds[idx+2]*18-t*(8.9+s*2.7)-y0,18);
      const depth=(x-cam.x)*forward[0]+(y-cam.y)*forward[1]+(z-cam.z)*forward[2];
      if(depth<1.35||y<floor-.5)continue;
      let sheltered=false;
      for(const roof of roofs){
        if(y>roof.top)continue;
        const dx=x-roof.x,dz=z-roof.z;
        if(Math.abs(dx*roof.co+dz*roof.si)<roof.hw&&Math.abs(-dx*roof.si+dz*roof.co)<roof.hd){sheltered=true;break;}
      }
      if(sheltered)continue;
      const width=.011+depth*.00089,len=(.17+.20*s)*(frame.reducedMotion?.77:1);
      emit(x,y,z,right[0]*width,0,right[2]*width,-(.06+wind*.24)*len,len,-(.04+wind*.17)*len,rainColor,(.19+s*.27)*Math.min(1,rain*3.5),0);
    }
  };
}
