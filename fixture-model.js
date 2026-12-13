// The authored parts are grouped by detail level. WebGL uploads each
// colourway once. The software renderer caches world-space vertices per
// installation, except on a moving part such as a sliding door or net.
import {studioMesh} from './studio-mesh.js';

export function fitFixture(points,polygons){
  return {points,polygons:polygons.map(({ids,color,mat})=>({ids,color,mat,
    vertices:ids.map(i=>points[i])}))};
}

// The same corner can belong to several faces. Project it once per view,
// and keep world-space normals and palette indices on the fitting.
export function projectFixture(item,draw,projectPoint){
  const view=projectPoint&&item.points.map(projectPoint);
  for(const face of item.polygons){
    const {ids,vertices,color,mat}=face;
    draw(vertices,color,mat,view&&ids.map(i=>view[i]),face);
  }
}

export function fixtureKit(library,tints,finish,geometry=studioMesh){
  const detail=new Map(),mounted=new WeakMap();
  const key=(part,level)=>part.model+'|'+part.dye+'|'+level;
  function groups(part,level){
    const id=key(part,level);
    if(detail.has(id))return detail.get(id);
    const source=library[part.model],pieces=[];
    for(const {bone,vertices,faces,occlusion} of geometry(source,part.model)){
      if(bone>level)continue;
      const polygons=[];
      for(const {ids,slot,overlay} of faces){
        const color=tints[part.dye][slot]||source.palette[slot];
        const mat=overlay||finish(slot,part.model);
        const light=occlusion?ids.map(i=>1-occlusion[i]/37.5):null;
        polygons.push({ids,color,mat,light});
      }
      pieces.push({vertices,polygons});
    }
    detail.set(id,pieces);
    return pieces;
  }
  function mesh(g,part,level,tags){
    for(const {vertices,polygons} of groups(part,level)){
      for(const {ids,color,mat,light} of polygons){
        const [a,b,c,d]=ids.map(i=>vertices[i]);
        const bones=tags&&ids.map(i=>tags(vertices[i]));
        g.tri(a,b,c,color,mat,undefined,undefined,light,bones);
        if(d)g.tri(a,c,d,color,mat,undefined,undefined,light&&[light[0],light[2],light[3]],
          bones&&[bones[0],bones[2],bones[3]]);
      }
    }
    return g;
  }
  function fit(part,level,angle,deform){
    const fixed=!deform&&!part.mobile;
    const saved=fixed&&mounted.get(part);
    if(saved&&saved.level===level&&saved.angle===angle)return saved.items;
    const c=Math.cos(angle),s=Math.sin(angle);
    const items=groups(part,level).map(({vertices,polygons})=>{
      const points=vertices.map(v=>{
        const [x,y,z]=deform?deform(v):v;
        return [part.x+c*x-s*z,part.y+y,part.z+s*x+c*z];
      });
      return fitFixture(points,polygons);
    });
    if(fixed)mounted.set(part,{items,level,angle});
    return items;
  }
  function project(part,level,angle,draw,projectPoint,deform){
    for(const item of fit(part,level,angle,deform))projectFixture(item,draw,projectPoint);
  }
  return {key,mesh,project};
}
