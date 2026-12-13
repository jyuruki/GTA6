import {duneShade} from './strand.js';
import {watchShade} from './watch-sites.js';
import {terrainSampler} from './terrain-sampler.js';

export function sandSampler(data,size=512){
  const pixels=new Uint8ClampedArray(data.length);
  for(let i=0;i<data.length;i+=4){
    pixels[i]=data[i]+.63*(data[i+1]-128)-.39*(data[i+2]-128);
    pixels[i+1]=data[i+3];
  }
  const {filtered}=terrainSampler({size,data:pixels});
  return (x,z,channel,span)=>filtered(x*size-.5,z*size-.5,channel,span*size)/255;
}

// RGB before weather and sunlight. Carry one colour at each vertex and
// interpolate in world space, also when the near plane cuts a triangle.
export function sandFace(points,field,ink,dye){
  const [a,b,c]=points,dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2];
  const k=1/(dx*ez-dz*ex);
  return {sand:ink.map(([oats,warm,route],i)=>{
    const lane=Math.max(0,route*2-1),grass=Math.max(0,1-route*2);
    const tone=.84+.27*warm-.159*oats-.102*lane;
    const r=216*tone*(1-grass)+113*grass,g=185*tone*(1-grass)+136*grass;
    const b=(141-32*oats)*tone*(1-grass)+101*grass;
    const color='#'+((Math.round(r)<<16)+(Math.round(g)<<8)+Math.round(b)).toString(16).padStart(6,'0');
    return {id:dye(color),n:field[i]};
  }),x:a[0],z:a[2],ix:ez*k,iz:-ex*k,jx:-dz*k,jz:dx*k};
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const pack=(r,g,b,alpha=255)=>alpha<<24|Math.min(255,b)<<16|Math.min(255,g)<<8|Math.min(255,r);

export function beachBrush({cam,w,h,forward,right,up,lens,travel},face,earth,read,light,time,sunlight,horizon,watch){
  const {axis,scale}=earth;
  const {x,z,ix,iz,jx,jz}=face;
  const [a,b,c]=face.sand.map(light);
  const red=a&255,green=a>>8&255,blue=a>>16&255;
  const rx=(b&255)-red,ry=(c&255)-red;
  const gx=(b>>8&255)-green,gy=(c>>8&255)-green;
  const bx=(b>>16&255)-blue,by=(c>>16&255)-blue;
  const sweep=travel?Math.min(.15,Math.hypot(...travel)):0;
  const lum=.42+.53*sunlight;
  return (u,v,izDepth)=>{
    const d=1/izDepth,s=(u-w*.5)/lens,t=(h*.5-v)/lens;
    const wx=axis.x+(axis.a+axis.c*t+axis.e*s)*d;
    const wz=axis.z+(axis.b+axis.d*t+axis.f*s)*d;
    const wy=cam.y+(forward[1]+up[1]*t+right[1]*s)*d;
    const i=(wx-x)*ix+(wz-z)*iz,j=(wx-x)*jx+(wz-z)*jz;
    const span=Math.max(.017,sweep*2.4,d/lens,d*d*scale);
    const coverage=1-smooth((d-22)/82);
    const mark=wx>5784?watchShade(watch,wx,wz):duneShade(wx,wz);
    let tone=1-.521*mark*(1-smooth((span-1)/3.5));
    if(coverage>0&&read){
      const p=read((wx-5700)/5.6,(wz-390)/5.6,0,span/5.6);
      tone+=(p-.532)*.73*coverage;
    }
    let r=(red+rx*i+ry*j)*tone,g=(green+gx*i+gy*j)*tone,b=(blue+bx*i+by*j)*tone;
    if(wy<.019){
      const wet=smooth((.019-wy)/.497),reflect=wet*.23;
      r=r*(1-.52*wet)+horizon[0]*reflect;
      g=g*(1-.47*wet)+horizon[1]*reflect;
      b=b*(1-.40*wet)+horizon[2]*reflect;
      if(wy<-.192){
        const bank=(wy+.62)/.056;
        const front=Math.sin(time*.884+(wz-390)*.072);
        const swash=Math.sin(time*1.227+.148*wz+.393*Math.sin(wx*1.41+wz*1.74));
        const peak=2.42+1.267*front+.72*swash;
        const edge=bank-peak-.235*Math.sin(2.15*wz+wx*3+time);
        const spread=.12+Math.min(.52,span*.44);
        const cover=1-smooth((edge+spread)/(2*spread));
        if(cover>0){
          const swell=.45*Math.sin(2.21*wx-.743*wz-.6*time)+.37*Math.cos(wx*.71+2.37*wz+.233*time);
          const film=read?read(.113*wx+.019*time+.037*swell,.141*wz+.004*time+.013*swash,1,span*.142):.54;
          const white=1-smooth(Math.abs(edge+.174)/1.43);
          const pulse=smooth(.33+swell*.77+.225*Math.sin(wx*6.54-wz*3.58+time));
          const bubbles=Math.min(1,(.073+.86*white+.53*pulse)*(.073+1.28*film));
          const foam=cover*(1-.54*smooth(bank/1.41)*(1-bubbles));
          r+=(lum*(53+196*bubbles)-r)*foam;
          g+=(lum*(144+105*bubbles)-g)*foam;
          b+=(lum*(154+98*bubbles)-b)*foam;
          // The coast mask leaves open sea behind this mesh. Blend to
          // those exact water pixels where the wave thins into the sea.
          const opacity=(1-cover*(1-bubbles)*.428)*smooth(bank/.916);
          if(opacity<1)return pack(r,g,b,Math.round(253*opacity));
        }
      }
    }
    return pack(r,g,b);
  };
}
