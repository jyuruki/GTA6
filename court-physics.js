// Half-court dimensions in metres, with the mid-court line at z=0.
export const hoop={x:0,z:13.56,y:3.05};
export const radius=.119;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function pointsAt(p){return Math.abs(p.x)>6.64||distance(p,hoop)>6.75?3:2}
export function releaseWindow(distance,pressure,energy){
  const target=clamp(.58+distance*.022+.061*(1-energy),.60,.845);
  const width=clamp(.137-distance*.006-.048*pressure-.032*(1-energy),.036,.146);
  return [target-width,target+width];
}

export function jumpShot(release,offset,travel,shooter,value){
  return {...release,vx:(offset.x-release.x)/travel,vz:(hoop.z+offset.z-release.z)/travel,
    vy:(hoop.y-release.y)/travel+4.905*travel,spin:0,kind:'shot',age:0,shooter,value,frame:travel,
    rim:false,bank:false,blocked:false,scored:false};
}
export function ballStep(p,dt,hit){
  const before=p.y;
  p.age+=dt;
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  p.y+=p.vy*dt-4.905*dt*dt;p.vy-=9.81*dt;p.spin+=dt*Math.hypot(p.vx,p.vz)*2;
  const x=p.x,z=p.z-hoop.z,y=p.y-hoop.y;
  const r=Math.hypot(x,z);
  if(p.scored){
    if(y>-.59){
      // Net absorbs part of the horizontal momentum.
      p.vx-=dt*(p.vx*24+93*x);p.vz-=dt*(p.vz*24+93*z);
    }
  }else if(p.kind!=='pass'){
    if(before>=hoop.y&&y<=0&&r<.19&&p.kind==='shot'){
      p.scored=true;hit('net');
    }else if(Math.abs(y)<.137&&r>.025&&r<.383){
      // Resolve against the closest point on the circular metal rim.
      const dr=r-.235,d=Math.hypot(y,dr)||.0001;
      if(d<radius+.015){
        const nx=x*dr/(r*d),nz=z*dr/(r*d),ny=y/d;
        const inward=nx*p.vx+ny*p.vy+nz*p.vz;
        const correction=radius+.015-d;
        p.x+=nx*correction;p.z+=nz*correction;p.y+=ny*correction;
        if(inward<0){
          p.vx-=nx*inward*1.56;p.vz-=nz*inward*1.56;p.vy-=ny*inward*1.56;
          if(!p.rim)hit('rim');
          p.rim=true;
        }
      }
    }
    if(p.z>13.96-radius&&p.z<14.11&&Math.abs(x)<1&&p.y>2.76&&p.y<4.05&&p.vz>0){
      p.z=13.96-radius;p.vz*=-.68;p.vx*=.89;
      if(!p.bank)hit('glass');
      p.bank=true;
    }
  }
  if(p.y<radius+.042&&p.vy<0){
    if(p.vy<-.9)hit('bounce');
    p.y=radius+.042;
    p.vy=Math.abs(p.vy)>.75?-p.vy*.694:0;
    p.vx*=.84;p.vz*=.84;
    if(!p.scored)p.kind='loose';
  }
}

export function bounceHeight(phase){
  const t=phase-Math.floor(phase);
  // Immediately after floor contact the ball reverses vertical velocity.
  return t<.5?1-4*t*t:1-4*(1-t)*(1-t);
}
