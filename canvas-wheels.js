import {UPRIGHT,wheelUnit,wheelExposure,wheelKit} from './wheel-detail.js';

// One copy of each road wheel, shared by all body colours and axle sizes.
// The hub and rotor can turn freely in the fixed caliper.
const patterns=new Map();
function mountedWheel(rim,level){
  const key=rim+level;
  if(patterns.has(key))return patterns.get(key);
  const spin={positions:[],faces:[]},fixed={positions:[],faces:[]};
  const ids=new Map();
  function id(part,p){
    if(!ids.has(p)){ids.set(p,part.positions.length);part.positions.push(p)}
    return ids.get(p);
  }
  wheelUnit({tri(a,b,c,color,mat,n,corners){
    const part=mat===UPRIGHT?fixed:spin;
    part.faces.push({a:id(part,a),b:id(part,b),c:id(part,c),color,mat,n,corners});
  }},rim,level);
  const value={spin,fixed};
  patterns.set(key,value);
  return value;
}

const rotate=(a,b,c,s)=>[a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s];
const apply=(u,h,z,[x,y,w])=>[
  u[0]*x+h[0]*y+z[0]*w,u[1]*x+h[1]*y+z[1]*w,u[2]*x+h[2]*y+z[2]*w
];
const identity=[1,0,0,0,1,0,0,0,1];

export function fitWheels(fit,rim,wheel,visit,basis=identity,origin=[0,0,0],visible=null,level=1){
  const {r,w,half}=fit,{spin,fixed}=mountedWheel(rim,level);
  const side=basis.slice(0,3),up=basis.slice(3,6),back=basis.slice(6,9);
  const ct=Math.cos(wheel[1]),st=Math.sin(wheel[1]),cs=Math.cos(wheel[0]),sn=Math.sin(wheel[0]);
  const turned=rotate(side,back,ct,st),trail=rotate(back,side,ct,-st);
  for(const sign of [-1,1])for(const axle of [-half*.59,half*.58]){
    const hub=apply(side,up,back,[sign*(w-.076),r+.022,axle]);
    const x=origin[0]+hub[0],y=origin[1]+hub[1],z=origin[2]+hub[2];
    const lateral=(axle<0?turned:side).map(k=>k*sign),long=axle<0?trail:back;
    if(visible&&!visible(x,y,z,r,lateral,up,long))continue;
    for(const p of [fixed,spin]){
      const height=p===fixed?up:rotate(up,long,cs,sn);
      const depth=p===fixed?long:rotate(long,up,cs,-sn);
      const turn=v=>apply(lateral,height,depth,v);
      const points=p.positions.map(input=>{
        const a=turn(input);
        a[0]=x+r*a[0];a[1]=y+r*a[1];a[2]=z+r*a[2];return a;
      });
      for(const f of p.faces){
        const b=sign<0?f.c:f.b,c=sign<0?f.b:f.c;
        visit(points[f.a],points[b],points[c],f.color,f.mat,turn(f.n),f.corners,turn,sign);
      }
    }
  }
}

const dot=([x,y,z],[a,b,c])=>x*a+y*b+z*c;
const clamp=v=>Math.max(0,Math.min(1,v));
const profiles=new Map();
const tau=Math.PI*2;
function bladeWidth(distance,width,exposure){
  const d=Math.abs(distance-Math.round(distance)),sum=(width+exposure)*.5,full=Math.min(width,exposure);
  return Math.min(full,Math.max(0,sum-d))+Math.min(full,Math.max(0,sum+d-1));
}

// Form a homography from a camera ray to the wheel face once per upright.
// The same mapping works on the open rotor, the caliper and a spoke,
// without projecting more geometry or taking a second raster pass.
export function canvasSweep(camera,rim,speed,roll,lighting){
  if(Math.abs(speed)<.4)return null;
  const meta=wheelKit[rim].meta,n=meta.spokes;
  if(!profiles.has(rim)){
    const bytes=key=>Uint8Array.from(atob(meta[key]),c=>c.charCodeAt(0));
    profiles.set(rim,[bytes('sweep'),bytes('arcs')]);
  }
  const [light,arcs]=profiles.get(rim);
  const {cam,w,h,lens,right,up,forward}=camera;
  const shift=(n===11?.25:.5)-roll*n/tau;
  const tone=.29+.71*lighting;
  function linear(v){
    return [dot(right,v),-dot(up,v),dot(forward,v)*lens];
  }
  return (x,y,z,r,horizontal,vertical,back)=>{
    const eye=[(cam.x-x)/r,(cam.y-y)/r,(cam.z-z)/r];
    const d=dot(eye,horizontal);
    if(d<.43)return null;
    const a=dot(eye,vertical),b=dot(eye,back);
    const [xx,xy,x0]=linear(horizontal),[yx,yy,y0]=linear(vertical),[zx,zy,z0]=linear(back);
    const t=wheelExposure(rim,speed,r)-meta.row;
    if(t<.019)return null;
    const k=clamp((t-.019)/.347),amount=k*k*(3-2*k);
    const soft=.58*(1-clamp((t-.09)/.83));
    return (i,j,depth,base)=>{
      const u=i-w*.5,v=j-h*.5,denom=x0+u*xx+v*xy;
      if(denom>=-.00001)return base;
      const inv=(.355-d)/denom;
      const p=a+inv*(y0+u*yx+v*yy),q=b+inv*(z0+u*zx+v*zy);
      const radius=Math.sqrt(p*p+q*q);
      if(radius>.692||radius<.115)return base;
      const bin=(radius*256)|0,l=bin*3,m=bin*4;
      const phase=Math.atan2(q,p)*n/tau+shift;
      const first=bladeWidth(phase-arcs[m]/255,arcs[m+1]/255,t);
      const next=arcs[m+3]?bladeWidth(phase-arcs[m+2]/255,arcs[m+3]/255,t):0;
      const average=light[l+2]/255;
      const cover=(1-soft)*clamp((first+next)/t)+soft*average;
      const stripe=(p*.952-q*.306)/radius,g=stripe*stripe,f=g*g;
      const metal=light[l]/Math.max(.03,average)*cover*(.78+.26*f*f);
      const brake=(.203-d)/(.355-d),by=a+(p-a)*brake,bz=b+(q-b)*brake;
      const span=by*by+bz*bz;
      const fixed=bz>0&&span>.142&&span<.386&&Math.abs(by-.041*bz)<.49*bz;
      const disk=fixed?0:light[l+1]/Math.max(.046,1-average)*.49;
      const gap=1-cover;
      const mix=amount*clamp((radius-.115)*9)*clamp((.692-radius)*20);
      const channel=(v,under,coat)=>Math.min(255,(v&255)*(1-mix)+mix*tone*(metal*coat+gap*(disk+under)));
      return 0xff000000|channel(base,fixed?178:0,.94)|channel(base>>8,fixed?55:0,.99)<<8|channel(base>>16,fixed?38:0,1.065)<<16;
    };
  };
}
