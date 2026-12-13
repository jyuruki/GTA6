import assert from 'node:assert/strict';

function separatingEdge(a,b){
  // A shared edge or vertex is fine. Only positive common area can fight.
  return a.some(([x,y],i)=>{
    const [u,v]=a[(i+1)%3],axis=([s,t])=>(s-x)*(v-y)-(t-y)*(u-x);
    const p=a.map(axis),q=b.map(axis);
    return Math.max(...p)<=Math.min(...q)+1e-9||Math.max(...q)<=Math.min(...p)+1e-9;
  });
}

export function register(planes,a,b,c,name){
  const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((v,i)=>v-a[i]);
  const n=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...n);
  assert.ok(len>1e-9,name+' has a degenerate triangle');
  const axes=n.map(Math.abs),k=axes.indexOf(Math.max(...axes));
  const normal=n.map(t=>t/(len*Math.sign(n[k])));
  const h=normal.reduce((s,t,i)=>s+t*a[i],0);
  const key=[...normal,h].map(t=>Math.round(t*1e5)).join(',');
  if(!planes.has(key))planes.set(key,[]);
  const face=[a,b,c].map(p=>p.filter((_,i)=>i!==k));
  const group=planes.get(key);
  for(const other of group)assert.ok(separatingEdge(face,other)||separatingEdge(other,face),name+' overlaps plane '+key);
  group.push(face);
}
