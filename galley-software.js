// The software path keeps the paused camera and room in a depth buffer.
// Only the cook, ingredients and tools need projecting on subsequent frames.
import {dot,unit} from './galley-food.js';
import {articulatePoint} from './actor-model.js';
import {cookLight,kitchenModel,kitchenView,itemVisible} from './galley-stage.js';

const clamp=n=>Math.max(0,Math.min(n,255));
const rgb=(r,g,b)=>(0xff000000|clamp(r)|clamp(g)<<8|clamp(b)<<16)>>>0;
const rightLight=unit([.437,.238,-.81]);

function brush(face,normal,day,occlusion){
  let [r,g,b]=face.rgb;
  const n=normal;
  const key=Math.max(0,dot(cookLight,n)),fill=Math.max(0,dot(rightLight,n));
  const base=.76+.116*n[1]+.313*key+.123*fill+.081*Math.max(0,-n[0]);
  const value=(1-occlusion*.024)*base;
  const spec=(face.finish===5?13:face.finish===4?39:6)*Math.pow(key,9);
  if(face.finish===6)return rgb(255,244,191);
  r=r*value*(.915+.112*day)+spec;
  g=g*value*(.796+.199*day)+spec;
  b=b*value*(.717+.256*day)+spec;
  return rgb(r>212?212+.45*(r-212):r,g>212?212+.49*(g-212):g,b>212?212+.49*(b-212):b);
}
function overlay(a,b,alpha){
  const keep=1-alpha;
  return (0xff000000|((a&255)*keep+(b&255)*alpha)|((a>>8&255)*keep+(b>>8&255)*alpha)<<8|
    ((a>>16&255)*keep+(b>>16&255)*alpha)<<16)>>>0;
}

export function chefSoftware(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});
  let image,color,depth,staticColor,staticDepth,key,w,h,view,frame;
  const temp=[];
  function place(out,x,y,z){
    const {pos,forward,right,up}=view;
    x-=pos[0];y-=pos[1];z-=pos[2];
    out[0]=right[0]*x+right[1]*y+right[2]*z;
    out[1]=up[0]*x+up[1]*y+up[2]*z;
    out[2]=forward[0]*x+forward[1]*y+forward[2]*z;
    if(out[2]>=view.near)screen(out);
    return out;
  }
  function screen(out){
    const d=1/out[2];
    out[3]=w*.5+.5*w*d*out[0]/view.w;
    out[4]=h*.5-.5*h*d*out[1]/view.h;
    out[5]=d;return out;
  }
  function triangle(a,b,c,col,alpha){
    const x=a[3],y=a[4],l=Math.max(0,Math.floor(Math.min(x,b[3],c[3]))),
      r=Math.min(w-1,Math.floor(Math.max(x,b[3],c[3])));
    if(l>r)return;
    const t=Math.max(0,Math.floor(Math.min(y,b[4],c[4]))),d=Math.min(h-1,Math.floor(Math.max(y,b[4],c[4])));
    if(t>d)return;
    const dx=b[3]-x,dy=b[4]-y,ux=c[3]-x,uy=c[4]-y,area=dx*uy-ux*dy;
    if(Math.abs(area)<.0001)return;
    const ix=uy/area,iy=-ux/area,jx=-dy/area,jy=dx/area;
    const z=a[5],dz=b[5]-z,pz=c[5]-z;
    for(let v=t;v<=d;v++){
      const off=v+.5-y;
      let i=(l+.5-x)*ix+off*iy,j=(l+.5-x)*jx+off*jy;
      for(let u=l,at=w*v+l;u<=r;u++,at++,i+=ix,j+=jx){
        if(i<-.000001||j<-.000001||i+j>1.000001)continue;
        const inv=z+i*dz+j*pz;
        if(inv<=depth[at])continue;
        if(alpha<1)color[at]=overlay(color[at],col,alpha);
        else{depth[at]=inv;color[at]=col}
      }
    }
  }
  function clipped(a,b,c,col,alpha=1){
    const near=view.near;
    if(a[2]>=near&&b[2]>=near&&c[2]>=near){triangle(a,b,c,col,alpha);return}
    if(a[2]<near&&b[2]<near&&c[2]<near)return;
    const q=[];
    let last=c;
    for(const p of [a,b,c]){
      if((p[2]>=near)!==(last[2]>=near)){
        const f=(near-last[2])/(p[2]-last[2]);
        q.push(screen([last[0]+f*(p[0]-last[0]),last[1]+f*(p[1]-last[1]),near]));
      }
      if(p[2]>=near)q.push(p);
      last=p;
    }
    for(let i=1;i<q.length-1;i++)triangle(q[0],q[i],q[i+1],col,alpha);
  }
  function mesh(obj){
    if(!itemVisible(obj,view))return;
    const [x,y,z]=obj.pos,[i,j,k]=obj.basis,[sx,sy,sz]=obj.scale;
    for(const {vertices,faces,occlusion} of kitchenModel(obj.source)){
      for(let p=0;p<vertices.length;p++){
        const u=vertices[p],out=temp[p]??(temp[p]=new Float64Array(6));
        if(obj.motion){
          const v=articulatePoint(u,obj.motion);
          place(out,v[0],v[1],v[2]);continue;
        }
        const a=u[0]*sx,b=u[1]*sy,c=u[2]*sz;
        place(out,x+i[0]*a+j[0]*b+k[0]*c,y+i[1]*a+j[1]*b+k[1]*c,z+i[2]*a+j[2]*b+k[2]*c);
      }
      for(const face of faces){
        const {ids,n}=face,a=temp[ids[0]],b=temp[ids[1]],c=temp[ids[2]],d=ids.length>3?temp[ids[3]]:c;
        if(a[2]<view.near&&b[2]<view.near&&c[2]<view.near&&d[2]<view.near)continue;
        if(a[2]>=view.near&&b[2]>=view.near&&c[2]>=view.near&&d[2]>=view.near&&
          (Math.max(a[3],b[3],c[3],d[3])<0||Math.min(a[3],b[3],c[3],d[3])>w||
           Math.max(a[4],b[4],c[4],d[4])<0||Math.min(a[4],b[4],c[4],d[4])>h))continue;
        let normal;
        if(obj.motion){
          const r=b[0]-a[0],s=b[1]-a[1],t=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],l=c[2]-a[2];
          const dx=t*v-s*l,dy=r*l-t*u,dz=s*u-r*v;
          const {right:R,up:U,forward:F}=view;
          normal=unit([R[0]*dx+U[0]*dy+F[0]*dz,R[1]*dx+U[1]*dy+F[1]*dz,R[2]*dx+U[2]*dy+F[2]*dz]);
        }else{
          const l=n[0]/sx,m=n[1]/sy,o=n[2]/sz;
          normal=unit([i[0]*l+j[0]*m+k[0]*o,i[1]*l+j[1]*m+k[1]*o,i[2]*l+j[2]*m+k[2]*o]);
        }
        const ao=occlusion?(occlusion[ids[0]]+occlusion[ids[1]]+occlusion[ids[2]])/3:0;
        const col=brush(face,normal,frame.daylight,ao);
        for(let v=1;v<ids.length-1;v++)clipped(a,temp[ids[v]],temp[ids[v+1]],col,obj.opacity);
      }
    }
  }
  function shade(x,y,z,r,opacity){
    const origin=place([],x,y,z);
    let last=place([],x+r,y,z);
    for(let j=1;j<=20;j++){
      const a=j*Math.PI*.1,p=place([],x+r*Math.cos(a),y,z+r*Math.sin(a));
      clipped(origin,last,p,0xff251d20,opacity);last=p;
    }
  }
  function draw(state){
    frame=state;w=canvas.width;h=canvas.height;
    view=kitchenView(frame,w/h);
    const next=[frame.angle,frame.ready,w,h,frame.station,frame.daylight].join('/');
    if(key!==next){
      key=next;
      image=ctx.createImageData(w,h);color=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h);
      const d=frame.daylight;
      color.fill(rgb(20+149*d,32+192*d,76+179*d));
      for(const item of frame.room)mesh(item);
      const [x,y,z]=frame.work;
      const radius=frame.station==='bowl'?.101:.169;
      for(let i=0;i<6;i++)shade(x+.014,y+.002,z+.008,radius*(1.14-.082*i),.047);
      staticColor=color.slice();staticDepth=depth.slice();
    }else{color.set(staticColor);depth.set(staticDepth)}
    for(const obj of frame.items)if(obj.opacity===undefined)mesh(obj);
    for(const hand of frame.person.cooking){
      const [x,y,z]=hand.point;
      shade(x+.037,frame.work[1]+.038,z+.023,.078,.069);
    }
    for(const obj of frame.items)if(obj.opacity>0)mesh(obj);
    ctx.putImageData(image,0,0);
  }
  return {draw,dispose(){image=color=depth=staticDepth=staticColor=key=null;temp.length=0}};
}
