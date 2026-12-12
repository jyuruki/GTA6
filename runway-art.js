// Paint is cut into asphalt. The edge lines, centre dashes, and threshold
// bars share edges, so no depth bias is needed from an aircraft or on foot.
export function layRunway(g,r,terrain,index){
  const len=Math.hypot(r.x2-r.x1,r.z2-r.z1),dx=(r.x2-r.x1)/len,dz=(r.z2-r.z1)/len;
  const height=.007+index*.003,half=r.w*.5;
  const point=(t,u,y=height)=>[r.x1+t*dx-u*dz,y,r.z1+t*dz+u*dx];
  const asphalt='#61656b',white='#e7e5d6',bank='#525761';
  function panel(a,b,l,h,col){
    if(b-a<1e-5||h-l<1e-5)return;
    g.quad(point(a,h),point(b,h),point(b,l),point(a,l),col,col===white?0:8);
  }
  function lit(t,u,color){
    const top=point(t,u,.14);
    const a=point(t-.24,u-.127),b=point(t-.24,u+.127),c=point(t+.24,u+.127),d=point(t+.24,u-.127);
    g.tri(a,b,top,color,4);g.tri(b,c,top,color,4);g.tri(c,d,top,color,4);g.tri(d,a,top,color,4);
  }
  // Start/end markings fit even the narrow island strip. Broad aiming
  // blocks and paired wear strips break up the touchdown area.
  const edge=half-1.35,axis=half-1,bar=2.43;
  const cuts=[0,len];
  for(const t of [8,10,34,53,138,165,196,218,263])cuts.push(t,len-t);
  for(let t=58;t<len-50;t+=60)cuts.push(t,Math.min(t+21,len-46));
  for(let t=120;t<len;t+=120)cuts.push(t);
  cuts.sort((a,b)=>a-b);
  for(let i=0;i<cuts.length-1;i++){
    const a=cuts[i],b=cuts[i+1],mid=(a+b)*.5,near=Math.min(mid,len-mid);
    if(b-a<.001||terrain(r.x1+mid*dx,r.z1+mid*dz)==='water')continue;
    const dash=mid>=58&&(mid-58)%60<21&&mid<len-46;
    if(near>=10&&near<34){
      let last=-edge;
      for(const d of [-1,1])for(let j=0;j<4;j++){
        const x=d*(bar+(d<0?3-j:j)*(edge-bar-.91)/3);
        panel(a,b,last,x-.725,asphalt);panel(a,b,x-.725,x+.725,white);last=x+.725;
      }
      panel(a,b,last,edge,asphalt);
    }else{
      const touchdown=near>=138&&near<165||near>=196&&near<218;
      const width=near>=8&&near<10?edge:dash?.32:0;
      if(touchdown){
        panel(a,b,-width,width,white);
        for(const d of [-1,1]){
          const strip=(i,j,color)=>panel(a,b,d<0?-j:i,d<0?-i:j,color);
          strip(width,1.75,asphalt);strip(1.75,2.31,bank);strip(2.31,4.7,asphalt);
          strip(4.7,near<165?7.9:6.4,white);strip(near<165?7.9:6.4,edge,asphalt);
        }
      }else if(width){
        panel(a,b,-edge,-width,asphalt);panel(a,b,-width,width,white);panel(a,b,width,edge,asphalt);
      }else panel(a,b,-edge,edge,asphalt);
    }
  }
  for(let a=0;a<len;a+=60){
    const b=Math.min(len,a+60);
    if(terrain(r.x1+(a+b)*.5*dx,r.z1+(a+b)*.5*dz)==='water')continue;
    for(const d of [-1,1]){
      panel(a,b,d<0?-axis:edge,d<0?-edge:axis,white);
      panel(a,b,d<0?-half:axis,d<0?-axis:half,bank);
      lit(a+1,d*(half-.51),a<170||a>len-180?'#ffae52':'#c3f7ff');
    }
  }
  for(const t of [6,len-6])for(let j=-4;j<=4;j++)lit(t,j*(half-2)*.236,'#65f5aa');
}
