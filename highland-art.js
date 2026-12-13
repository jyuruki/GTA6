import library from './studio-highlands.js';
import {studioMesh} from './studio-mesh.js';
import {lettering} from './guide-lettering.js';
import {trailPoint} from './hiking.js';

// The trailhead map, sign and marker paint all come from the same route that
// is visible in the atlas. Local positive z faces the arriving walker.
export function trailFixture(g,p,trail,lod){
  const {x,y,z,dx,dz,kind}=p;
  const pos=(u,v,t)=>[x+u*dx-t*dz,y+v,z+u*dz+t*dx];
  const name=kind==='viewer'?'viewer':kind==='trailhead'?'kiosk':kind==='blaze'?'blaze':
    trail.biome==='coastal'||trail.biome==='wetland'?'bench':'summit';
  const source=library[name];
  for(const {vertices,faces,bone} of studioMesh(source)){
    if(lod&&bone)continue;
    const v=vertices.map(a=>pos(...a));
    for(const {ids,slot} of faces){
      const color=slot==='trail'?trail.color:source.palette[slot]||slot;
      const tag=slot==='metal'||slot==='gold'?1:0;
      const [a,b,c,d]=ids;
      if(d===undefined)g.tri(v[a],v[b],v[c],color,tag);
      else g.quad(v[a],v[b],v[c],v[d],color,tag);
    }
  }
  if(name!=='kiosk'||lod)return;
  const rect=(l,b,r,t,c,depth=.092)=>g.quad(pos(l,b,depth),pos(r,b,depth),pos(r,t,depth),pos(l,t,depth),c,35);
  const size=Math.min(.041,1.89/(trail.sign.length*6));
  lettering(rect,trail.sign,-.525,2.288,size,'#fff5d4');
  lettering(rect,Math.round(trail.length)+' M',-.513,1.832,.032,'#dbecb8');
  const pts=Array.from({length:29},(_,i)=>trailPoint(trail,trail.length*i/28));
  const bounds=k=>{
    const values=pts.map(p=>p[k]);
    return [Math.min(...values),Math.max(...values)];
  };
  const [a,b]=bounds('x'),[c,d]=bounds('z');
  const scale=Math.min(.64/(b-a||1),.98/(d-c||1));
  const map=pts.map(p=>[-1.012+(p.x-(a+b)/2)*scale,1.82-(p.z-(c+d)/2)*scale]);
  for(let i=1;i<map.length;i++){
    const [x1,y1]=map[i-1],[x2,y2]=map[i],s=.011/(Math.hypot(x1-x2,y1-y2)||1);
    const u=(y1-y2)*s,v=(x2-x1)*s;
    g.quad(pos(x1-u,y1-v,.117),pos(x2-u,y2-v,.117),pos(x2+u,y2+v,.117),pos(x1+u,y1+v,.117),'#663d26',35);
  }
  for(const [i,j] of [map[0],map[map.length-1]])rect(i-.035,j-.035,i+.035,j+.035,'#b65328',.128);
}
