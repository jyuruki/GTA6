import residents from './studio-residents.js';
import cast from './studio-actors.js';
import {studioMesh} from './studio-mesh.js';

// Keep the two save-slot IDs stable across the art change. Neither model
// depends on an external texture, download, or particular renderer.
export const castKey=lead=>lead==='Lucia'?'Mara':lead==='Jason'?'Ellis':null;
export const outfits=[
  {id:'coast',name:'Harbour jacket',layer:'jacket',colors:{}},
  {id:'court',name:'Court whites',layer:'tee',colors:{coat:'#ece4ce',hem:'#307777',stripe:'#de7034',pants:'#31444b',wash:'#3c5458',seam:'#242b38',shoe:'#dedacf'}},
  {id:'surf',name:'Reef tee',layer:'tee',colors:{coat:'#4b9996',hem:'#24545a',stripe:'#ffcb77',pants:'#d3b486',wash:'#dfbf8d',seam:'#a78466',shoe:'#364457'}},
  {id:'berry',name:'Cranberry club',layer:'jacket',colors:{coat:'#9f3c52',panel:'#d3ac80',hem:'#692f46',stripe:'#eeaf5a',tee:'#f0d7bb',pants:'#374049',wash:'#525764',shoe:'#382b35'}},
  {id:'night',name:'Night shift',layer:'jacket',colors:{coat:'#333742',panel:'#747786',hem:'#242630',stripe:'#7cd8c5',tee:'#a5b6b3',pants:'#34353c',wash:'#494950',seam:'#252629',shoe:'#3a3a43'}},
  {id:'mango',name:'Mango sunset',layer:'tee',colors:{coat:'#e18b42',hem:'#9f4b2e',stripe:'#eece8b',pants:'#496378',wash:'#688597',seam:'#2e4150',shoe:'#fff3d0'}}
];
const looks=new Map(outfits.map(o=>[o.id,o]));
export const outfitFor=id=>looks.get(id)||outfits[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=a=>{const r=Math.hypot(...a)||1;return a.map(v=>v/r)};

// Offline skinning into the game's bind pose, once per cached garment/pose.
// Stretch only along the limb when the actor reaches a prop socket.
export function limb(a,b,lo,hi){
  const rest=sub(b,a),posed=sub(hi,lo),from=normal(rest),to=normal(posed),axis=cross(from,to);
  const c=dot(from,to),stretch=Math.hypot(...posed)/Math.hypot(...rest)-1;
  const flip=c<-.99999?normal(cross(from,Math.abs(from[0])<.85?[1,0,0]:[0,1,0])):null;
  const rotate=p=>{
    if(flip)return flip.map((v,i)=>2*dot(p,flip)*v-p[i]);
    const r=cross(axis,p),s=cross(axis,r);
    return p.map((v,i)=>v+r[i]+s[i]/(1+c));
  };
  const cols=[[1,0,0],[0,1,0],[0,0,1]].map((p,i)=>rotate(p).map((v,j)=>v+from[i]*stretch*to[j]));
  return v=>{
    const x=v[0]-a[0],y=v[1]-a[1],z=v[2]-a[2];
    return lo.map((p,i)=>p+cols[0][i]*x+cols[1][i]*y+cols[2][i]*z);
  };
}
export function appendCast({p,key,costume,detail,pose,base,depth,pivots,hands,vertices,faces,occlusion}){
  const narrow=key?key==='Mara':costume.slim;
  const look=key?outfitFor(p.outfit):costume;
  const fingers=pose==='fists'||pose==='armed'?'closed':'open';
  const change={
    0:([x,y,z])=>[x,y+base,z],
    33:([x,y,z])=>[x,y+base,z+depth*Math.min(1,Math.max(0,(y-.96)/.47))],
    32:([x,y,z])=>[x,y+base,z+depth]
  };
  change[37]=change[38]=change[32];
  for(let j=0;j<2;j++){
    const s=j?1:-1;
    const hip=[s*.105,.88,0],knee=[s*.116,.49,-.020],ankle=[s*.123,.122,.015];
    const shoulder=[s*(narrow?.204*.96:.227*1.08)*.86,1.414,.003];
    const elbow=[s*(narrow?.246:.271),1.158,.013],wrist=[s*(narrow?.235:.26),.916,-.032];
    change[10+j]=limb(hip,knee,pivots[10+j],pivots[14+j]);
    change[14+j]=limb(knee,ankle,pivots[14+j],pivots[34+j]);
    change[34+j]=([x,y,z])=>[x,y,z+pivots[34+j][2]-.015];
    change[12+j]=limb(shoulder,elbow,pivots[12+j],pivots[16+j]);
    change[16+j]=limb(elbow,wrist,pivots[16+j],hands[j?'right':'left']);
  }
  function apply(model,fit=null){
    const colors={...model.palette,...look.colors};
    for(const part of studioMesh(model)){
      const style=part.variants;
      if(style!=='all'&&style!==fingers&&!(key?style===look.layer:costume.layers.includes(style)))continue;
      const {bone}=part;
      if(p.headDestroyed&&(bone===32||bone===37||bone===38))continue;
      const start=vertices.length,transform=change[bone];
      if(part.occlusion)for(let i=0;i<part.vertices.length;i++)occlusion[start+i]=part.occlusion[i];
      for(const v of part.vertices)vertices.push([...transform(fit?fit(v):v),bone]);
      for(const {slot,ids} of part.faces)faces.push({ids:ids.map(i=>start+i),color:colors[slot]||slot,bone});
    }
  }
  if(key)return apply(cast[key+(detail?'':'Lo')]);
  const suffix=detail==='mid'?'Md':detail?'':'Lo';
  apply(residents[costume.body+suffix]);
  const head=residents[costume.face+suffix];
  apply(head);
  // Fit every cut and spectacle frame to the corresponding sculpt. All
  // take the head transform, including when the rider is leaning forward.
  const {width,height}=head.meta;
  const fit=([x,y,z])=>[x*width,1.518+(y-1.518)*height,z];
  apply(residents[costume.cut+suffix],fit);
  if(detail&&costume.frame)apply(residents[costume.frame+suffix],fit);
}
