import {townBuilding} from './building-models.js';
function model(g,c){
  const ca=Math.cos(c.a),sa=Math.sin(c.a),base=c.baseY;
  const point=(u,v,t)=>[c.x+u*ca-t*sa,base+v,c.z+u*sa+t*ca];
  return {
    box(u,y,t,w,h,d,col,mat=0){const p=point(u,y,t);g.box(...p,w,h,d,col,c.a,mat);},
    quad(...args){const col=args.pop();g.quad(...args.map(p=>point(...p)),col);},
    tri(...args){const col=args.pop();g.tri(...args.map(p=>point(...p)),col);}
  };
}
export function townStyle(u,v){
  if((u>141&&u<191&&v>689&&v<744)||(u>300&&u<379&&v>445&&v<514)||(u>153&&u<184&&v>341&&v<382))return 'airfield';
  if(v>663)return 'keys';
  if(v>539&&u<379)return 'marsh';
  if(u<226&&v>241&&v<382)return 'gellhorn';
  if((u>306&&u<364&&v>264&&v<341)||(u>370&&u<413&&v>316&&v<355))return 'ambrosia';
  if(v<244)return 'upland';
  if(u>380&&u<452&&v>392&&v<474)return 'downtown';
  if(u>458&&v>337&&v<484)return 'beach';
  return 'town';
}
export function drawTownBuilding(g,c){
  if(c.skirt>.01)g.box(c.x,c.baseY-c.skirt/2,c.z,c.w,c.skirt+.12,c.d,'#8b8880',c.a);
  if(g.architecture){
    const site=townBuilding(c);
    g.architecture(site);
    g.rainRoof?.(c.x,c.baseY+c.h+.24,c.z,c.w,c.d,c.a);
    if(site.n){
      const dist=c.w*.571;
      g.rainRoof?.(c.x-dist*Math.cos(c.a),c.baseY+3.08,c.z-dist*Math.sin(c.a),7.7*c.d/14,c.w*.234,c.a+Math.PI/2);
    }
  }else g.box(c.x,c.baseY+c.h/2,c.z,c.w,c.h,c.d,'#bcb8ae',c.a);
}

// Regional silhouettes anchor the atlas towns even outside the storefront LOD.
export function drawRegionalLandmark(g,site,type){
  const m=model(g,site);
  const ca=Math.cos(site.a),sa=Math.sin(site.a);
  function cyl(u,y,v,rb,rt,h,col,n=10){
    g.cyl(site.x+u*ca-v*sa,site.baseY+y,site.z+u*sa+v*ca,rb,rt,h,col,n);
  }
  function strut(ax,ay,az,bx,by,bz,w,col){
    // Two crossing strips keep diagonal lattice braces visible from both sides.
    m.quad([ax-w,ay,az],[ax+w,ay,az],[bx+w,by,bz],[bx-w,by,bz],col);
    m.quad([ax,ay,az-w],[ax,ay,az+w],[bx,by,bz+w],[bx,by,bz-w],col);
  }
  if(type==='gantry'){
    for(const x of [-6,6])for(const z of [-4,4])m.box(x,8,z,.83,16,1,'#a96348');
    for(const x of [-6,6]){m.box(x,15.5,0,1,1.5,9.8,'#b46b4d');strut(x,2,-4,x,13,4,.23,'#bc7b5a');}
    m.box(0,16.5,0,21,1.6,2.1,'#be7654');
    m.box(-8,13.6,0,2.3,4.5,2.3,'#bdad88');m.box(-8,14.6,1.18,1.85,1.44,.1,'#466477',2);
    m.box(6.6,11.8,0,.14,8.5,.14,'#514e4b');m.box(6.6,7.5,0,3.2,.35,1,'#546469');
  }else if(type==='mill'){
    for(const x of [-4,4]){
      cyl(x,6.5,-1.4,3.7,3.7,13,'#c9c8b2');cyl(x,13.8,-1.4,3.9,.7,1.6,'#8e9c94');
      cyl(x,5,-1.4,3.78,3.78,.2,'#95a098');cyl(x,10,-1.4,3.78,3.78,.2,'#95a098');
    }
    m.box(.4,6.5,3.3,3.8,13,3.1,'#ac997d');m.box(.4,14.1,.4,10.4,1,2.2,'#919a8e');
  }else if(type==='packing'){
    // Three loading doors share a raised apron below the corrugated shed roof.
    m.box(0,.54,.02,17.5,1.08,14.8,'#a89f8c');
    m.box(0,3.12,-.66,17.2,4.15,13.15,'#c7c4ad');
    for(const x of [-5.48,0,5.48]){
      m.box(x,2.45,5.95,3.85,2.74,.13,'#71877c');
      for(let i=0;i<5;i++)m.box(x,1.43+i*.47,6.026,3.81,.08,.03,'#a4aea0');
      for(const side of [-1,1])m.box(x+side*1.9,.82,7.47,.35,.49,.19,'#555a56');
    }
    for(const side of [-1,1]){
      m.quad([-9,5.20,side*7.75],[9,5.20,side*7.75],[9,6.6,-.55],[-9,6.6,-.55],'#84988b');
      m.tri([side*8.6,5.15,-7.22],[side*8.6,5.15,5.91],[side*8.6,6.53,-.55],'#c4c6b2');
    }
  }else if(type==='lighthouse'){
    cyl(0,5,0,2.2,1.65,10,'#e3dbbc');cyl(0,11.0,0,1.65,1.43,2,'#aa6a52');
    cyl(0,12.6,0,2.05,2.05,.52,'#526766');cyl(0,13.65,0,1.39,1.39,1.7,'#b4d3c8');
    cyl(0,14.96,0,2,.2,1.02,'#b76d5d');m.box(3,1.82,0,4.4,3.6,5.5,'#d6ccc0');
  }else if(type==='air'){
    m.box(0,4.7,0,4.7,9.4,4.4,'#c9c5ad');m.box(0,9.5,0,7.7,.6,7.2,'#677b7b');
    m.box(0,10.9,0,7,2.35,6.7,'#547980',2);m.box(0,12.3,0,7.8,.44,7.4,'#d5cbb7');
    m.box(1.1,14.05,0,.09,3.1,.09,'#7a8b88');
  }else if(type==='lookout'){
    for(const x of [-2.7,2.7])for(const z of [-2.7,2.7])m.box(x,5.5,z,.5,11,.5,'#8d7760');
    for(const z of [-2.7,2.7]){strut(-2.7,1,z,2.7,9,z,.15,'#86735c');strut(2.7,1,z,-2.7,9,z,.15,'#86735c');}
    m.box(0,10.8,0,7.6,.44,7.6,'#927759');m.box(0,11.65,0,7.4,1.35,7.4,'#a89470');
    m.box(0,13.06,0,6.35,1.44,6.35,'#78948d',2);
    m.box(0,14,0,7.4,.41,7.4,'#667a6c');
  }else{
    m.box(0,2.7,0,9.8,5.4,5.4,'#cfab83');m.box(0,5.66,0,10.6,.44,6.2,'#74968e');
    for(const x of [-3,0,3])m.box(x,2.4,2.76,2.2,2.5,.16,'#537780',2);
    m.box(0,3.65,3.18,10,.21,1.45,'#b47e61');
    cyl(4.6,5,0,.20,.13,9.9,'#827b68');m.tri([4.6,9.7,0],[4.6,8.6,0],[7.2,9.34,.2],'#dca076');
  }
}
