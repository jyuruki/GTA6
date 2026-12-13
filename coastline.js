// The chart stores the cover at the centre of each 12 m cell. Only
// cells crossed by the actual shoreline need a point-in-polygon query.
// Share the sweep with the mesh so islands, channels and overlaps have
// the same vertices for rendering, swimming and vegetation.
export function coastIndex(layers,{cols,rows,x0,z0,dx,dz,wx,wz},emit){
  const near=new Uint8Array(Math.ceil(cols*rows/8));
  const byRow=Array.from({length:rows},()=>[]);
  const across=Array.from({length:rows},()=>[]);
  const row=z=>Math.floor((z-z0)/dz);
  const eps=1e-8;
  function mark(l,r,j){
    const lo=Math.max(0,Math.floor((l-x0)/dx)),hi=Math.min(cols-1,Math.floor((r-x0)/dx));
    for(let k=lo+j*cols;k<=hi+j*cols;k++)near[k>>3]|=1<<(k&7);
  }

  function edge(x,z,u,v,id,hidden=false){
    if(Math.abs(x-u)+Math.abs(z-v)<eps)return;
    if(!hidden)emit(x,z,u,v,id);
    const top=Math.min(z,v),bottom=Math.max(z,v);
    const first=Math.max(0,row(top-eps)),last=Math.min(rows-1,row(bottom+eps));
    if(top===bottom){
      for(let j=first;j<=last;j++){
        mark(Math.min(x,u),Math.max(x,u),j);
        across[j].push({z,l:Math.min(x,u),r:Math.max(x,u)});
      }
      return;
    }
    const rate=(u-x)/(v-z),start=z<v?x:u;
    const segment={top,bottom,start,rate,id};
    for(let j=first;j<=last;j++){
      byRow[j].push(segment);
      const a=z0+j*dz;
      const l=start+rate*Math.max(0,a-top),r=start+rate*Math.min(bottom-top,a+dz-top);
      mark(Math.min(l,r)-eps,Math.max(l,r)+eps,j);
    }
  }

  let former=[],active=new Map(),end;
  // The symmetric difference between successive rows gives the exposed
  // horizontal edges. A shared interval is internal to the landmass.
  function horizontal(next,z){
    let i=0,j=0,left;
    while(i<former.length||j<next.length){
      const from=former[i]?.end??Infinity,to=next[j]?.x??Infinity;
      const right=Math.min(from,to);
      if(((i^j)&1)&&right-left>eps){
        if(i&1)edge(right,z,left,z,former[i-1].id);
        else edge(left,z,right,z,next[j-1].id);
      }
      if(from<=to+eps)i++;
      if(to<=from+eps)j++;
      left=right;
    }
  }
  function close(items){
    for(const {x,z,u,v,id,side,hidden} of items.values()){
      if(side)edge(x,z,u,v,id,hidden);
      else edge(u,v,x,z,id,hidden);
    }
  }
  function strip(a,b,edges){
    const z=wz(a/4),v=wz(b/4),bounds=[];
    if(v-z<eps)return;
    let mask=0;
    for(const p of edges){
      if(p.index>=layers.length)continue;
      const was=mask;
      mask^=1<<p.index;
      if(mask&&was)continue;
      const layer=layers[p.index];
      // A separate graded mesh replaces the old coast at Ocean Beach.
      // Its waterline still contributes to the even-odd scan.
      const lip=was&&layer.waterline;
      const x=lip?lip(z):wx((p.x+(a-p.y)*p.slope)/4);
      const end=lip?lip(v):wx((p.x+(b-p.y)*p.slope)/4);
      const last=bounds.at(-1);
      if(last&&Math.abs(last.x-x)+Math.abs(last.end-end)<eps)bounds.pop();
      else bounds.push({x,end,id:layer.id,source:p,hidden:!!lip});
    }
    horizontal(bounds,z);
    const next=new Map();
    for(let k=0;k<bounds.length;k++){
      const {x,end:u,id,source,hidden}=bounds[k],side=k&1;
      let wall=active.get(source);
      if(wall&&wall.side===side&&!hidden){
        wall.u=u;wall.v=v;active.delete(source);
      }else wall={x,z,u,v,id,side,hidden};
      next.set(source,wall);
    }
    close(active);
    active=next;former=bounds;end=v;
  }
  function finish(){
    horizontal([],end);
    close(active);
    former=[];active.clear();
  }

  function refine(x,z,k,j,base){
    if(!(near[k>>3]&(1<<(k&7))))return base;
    const segments=byRow[j];
    let dry=false,right=Infinity,id=1;
    for(let i=0;i<segments.length;i++){
      const p=segments[i];
      if(z<p.top-eps||z>=p.bottom-eps)continue;
      const x1=p.start+(z-p.top)*p.rate;
      if(x>=x1-eps)continue;
      dry=!dry;
      if(x1<right){right=x1;id=p.id}
    }
    return dry?base||id:0;
  }
  // Include a bank that grazes the corner of a survey square. Even
  // a channel narrower than a terrain cell can break its surface.
  function crosses(x,z,r){
    const lo=Math.max(0,row(z-r)),hi=Math.min(rows-1,row(z+r));
    for(let j=lo;j<=hi;j++){
      for(const s of across[j]){
        if(s.z>=z-r&&s.z<=z+r&&s.r>=x-r&&s.l<=x+r)return true;
      }
      for(const p of byRow[j]){
        if(p.top>z+r||p.bottom<z-r)continue;
        const a=p.start+p.rate*(Math.max(z-r,p.top)-p.top);
        const b=p.start+p.rate*(Math.min(z+r,p.bottom)-p.top);
        if(Math.max(a,b)>=x-r&&Math.min(a,b)<=x+r)return true;
      }
    }
    return false;
  }
  return {strip,finish,refine,crosses};
}

export function drawBank(g,x,z,u,v,id){
  const top=-.038,bottom=-.62,colour=id===2?'#968e82':'#91755a';
  const a=[x,top,z],b=[u,top,v],c=[u,bottom,v],d=[x,bottom,z];
  g.tri(a,b,c,colour,203);
  g.tri(a,c,d,colour,203);
}
