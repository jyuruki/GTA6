// Project the local grid of lamps onto the same surface depth used by the Canvas
// renderer. A coarse additive buffer gives soft light without rerasterizing
// the street or shining through an elevated bridge or a bus-shelter roof.
export function createPavementLighting(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const red=[0,1,1,.73,1,.64,.184,.324,.64],lime=[0,.812,.697,.846,.899,.45,.59,.279,.472],
    sky=[0,.582,.382,.88,.744,.234,.44,.22,.302];
  let halo=null;
  return function paint(dest,w,h,lens,cam,forward,right,up,zBuffer,district,night,head){
    if(!night||(!district?.lights.length&&!head))return;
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
        pixels[i+3]=0;if(t<0||t>158)continue;
        const u=(sx-w*.5)/lens,x=cam.x+t*(ox+right[0]*u),y=cam.y+t*(dy+right[1]*u),z=cam.z+t*(oz+right[2]*u);
        let glow=0,green=0,blue=0;
        const lights=district?.at(x,z);
        if(lights)for(const light of lights){
          const dh=light.y-y,kind=light.family||1,canopy=kind===3,shop=kind>4;
          if(dh<=0||dh>=(canopy?3.35:kind===8?2.22:shop?5.3:16))continue;
          const r=canopy?Math.min(4,dh*.84+1.37):Math.min(kind===8?3:shop?kind===7?5:8:23,dh*1.53+2.56);
          const dx=x-light.x,dz=z-light.z,f=1-(dx*dx+dz*dz)/(r*r);
          if(f<=0)continue;
          const down=canopy?Math.min(1,dh/.6,3.35-dh):shop?Math.min(1,dh/1.15,kind===8?(2.22-dh)/.23:(5.3-dh)/.8):Math.min(1,dh/2.97,(16-dh)/3);
          const g=f*f*down*down*(3-2*down);
          glow+=g*red[kind];green+=g*lime[kind];blue+=g*sky[kind];
        }
        let beam=0;
        if(head&&y<head.y+3){
          const dx=x-head.x,dz=z-head.z,ahead=dx*head.sin-dz*head.cos;
          if(ahead>1&&ahead<49){
            const side=Math.abs(dx*head.cos+dz*head.sin);
            const edge=Math.max(0,Math.min(1,(1.8+.29*ahead-side)/(.95+.18*ahead)));
            beam=edge*Math.min(1,(ahead-1)/1.5,(49-ahead)/36)*head.strength*Math.min(1,(head.y+3-y)/1.8)*night;
          }
        }
        if(glow<=0&&beam<=0)continue;
        // Depth along the forward axis is shorter than the actual ray
        // near the edge of a wide screen. Fade before the outer cells.
        const distance=t*Math.sqrt(1+u*u+v*v);
        const f=Math.max(0,Math.min(1,(158-distance)/44)),n=night*f*f*(3-2*f)*65;
        pixels[i]=Math.min(1.38,glow)*n+54*beam;
        pixels[i+1]=Math.min(1.38,green)*n+50*beam;
        pixels[i+2]=Math.min(1.38,blue)*n+39*beam;pixels[i+3]=255;
      }
    }
    ctx.putImageData(halo,0,0);dest.save();dest.globalCompositeOperation='lighter';
    dest.drawImage(canvas,0,0,w,h);dest.restore();
  };
}
