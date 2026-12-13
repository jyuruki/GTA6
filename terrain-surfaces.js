// Partition the chart into non-overlapping trapezoids. Even-odd rings within
// one layer preserve lake holes. At a coastline crossing, split exactly at
// the intersection before choosing the topmost visible material. Units here
// are chart quarter pixels, the same coordinates as the source contours.
export function visibleSurfaces(layers,emit,strip){
  const starts=new Map(),ends=new Map(),active=new Set(),levels=new Set();
  const include=(map,value,edge)=>{
    if(!map.has(value))map.set(value,[]);
    map.get(value).push(edge);levels.add(value);
  };
  for(let index=0;index<layers.length;index++)for(const ring of layers[index].rings){
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      let x=ring[j],y=ring[j+1],u=ring[i],v=ring[i+1];
      if(y===v)continue;
      if(y>v){[x,u]=[u,x];[y,v]=[v,y]}
      const edge={x,y,slope:(u-x)/(v-y),index};
      include(starts,y,edge);include(ends,v,edge);
    }
  }
  const levelsInOrder=[...levels].sort((a,b)=>a-b),at=(p,t)=>p.x+(t-p.y)*p.slope;
  const done=({a,b,left,right,layer})=>{
    const l0=at(left,a),l1=at(left,b),r0=at(right,a),r1=at(right,b);
    if(r0+r1-l0-l1>1e-8)emit(layers[layer],a/4,b/4,l0/4,l1/4,r0/4,r1/4);
  };
  let open=new Map();
  function span(edges,a,b){
    if(b-a<1e-10)return;
    const mid=(a+b)*.5,next=new Map();
    edges.sort((p,q)=>at(p,mid)-at(q,mid)||p.index-q.index);
    strip?.(a,b,edges);
    let mask=0,layer=-1,left;
    for(const p of edges){
      mask^=1<<p.index;
      const top=31-Math.clz32(mask);
      if(top===layer)continue;
      if(layer>=0){
        // Rejoin uninterrupted borders. A new vertex on one small island
        // must not subdivide every distant island at the same latitude.
        let slice=open.get(left);
        if(slice&&slice.right===p&&slice.layer===layer){
          slice.b=b;
          open.delete(left);
        }else slice={a,b,left,right:p,layer};
        next.set(left,slice);
      }
      left=p;layer=top;
    }
    for(const slice of open.values())done(slice);
    open=next;
  }
  for(let i=1;i<levelsInOrder.length;i++){
    const a=levelsInOrder[i-1],b=levelsInOrder[i];
    for(const edge of ends.get(a)||[])active.delete(edge);
    for(const edge of starts.get(a)||[])active.add(edge);
    const edges=[...active],cuts=[];
    for(let j=1;j<edges.length;j++){
      const p=edges[j],l=at(p,a),r=at(p,b);
      for(let k=0;k<j;k++){
        const q=edges[k],first=l-at(q,a),last=r-at(q,b);
        if(first*last<0)cuts.push(a+(b-a)*first/(first-last));
      }
    }
    let y=a;
    if(cuts.length)for(const cut of cuts.sort((a,b)=>a-b)){
      if(cut>y+1e-9&&cut<b-1e-9){span(edges,y,cut);y=cut}
    }
    span(edges,y,b);
  }
  for(const slice of open.values())done(slice);
}
