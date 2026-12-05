// Project the nearest lamps onto the same surface depth used by the Canvas
// renderer. A coarse additive buffer gives soft light without rerasterizing
// the street or shining through an elevated bridge or a bus-shelter roof.
export function createPavementLighting(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  let halo=null;
  return function paint(dest,w,h,lens,cam,forward,right,up,zBuffer,lights,night){
    if(night<.025||!lights?.length)return;
    const cw=Math.max(1,Math.ceil(w/4)),ch=Math.max(1,Math.ceil(h/4));
    if(canvas.width!==cw||canvas.height!==ch||!halo){
      canvas.width=cw;canvas.height=ch;halo=ctx.createImageData(cw,ch);
    }
    const pixels=halo.data;
    for(let j=0,i=0;j<ch;j++){
      const sy=Math.min(h-1,Math.floor((j+.5)*h/ch)),v=(.5*h-sy)/lens;
      const ox=forward[0]+up[0]*v,dy=forward[1]+up[1]*v,oz=forward[2]+up[2]*v;
      const floor=dy<-.001?(-.04-cam.y)/dy:Infinity;
      for(let k=0;k<cw;k++,i+=4){
        const sx=Math.min(w-1,Math.floor((k+.5)*w/cw)),dep=zBuffer[sy*w+sx];
        const t=dep?1/dep:floor;
        pixels[i+3]=0;if(t<0||t>110)continue;
        const u=(sx-w*.5)/lens,x=cam.x+t*(ox+right[0]*u),y=cam.y+t*dy,z=cam.z+t*(oz+right[2]*u);
        let glow=0;
        for(const light of lights){
          const dy=light.y-y;
          if(dy<=0||dy>16)continue;
          const r=dy*1.16+2,dx=x-light.x,dz=z-light.z;
          const f=1-(dx*dx+dz*dz)/(r*r);if(f>0)glow+=f*f*Math.min(1,dy*.32);
        }
        if(glow<=0)continue;
        const n=Math.min(1,glow)*night;
        pixels[i]=50*n;pixels[i+1]=43*n;pixels[i+2]=29*n;pixels[i+3]=255;
      }
    }
    ctx.putImageData(halo,0,0);dest.save();dest.globalCompositeOperation='lighter';
    dest.drawImage(canvas,0,0,w,h);dest.restore();
  };
}
