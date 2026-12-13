// Capture cross-sections, marking outlines and articulation points for
// sculpting. Coordinates are metres, +Y up, +Z towards the animal's nose.
export function reference(detail,antlers){
  const pieces=[],joints=[],verts=[];
  function vertex(v){
    const p=v.slice();
    verts.push({p});return p;
  }
  return {detail,antlers,pieces,verts,joints,
    joint(o,channel,parent=-1){
      return joints.push({o:o.slice(),channel,parent})-1;
    },
    ell(x,y,z,w,h,d,color,bone=-1,n=7){
      pieces.push({shape:'volume',p:vertex([x,y,z]),radius:[w,h,d],color,bone,n});
    },
    limb(a,b,w,d,color,bone=-1,n=5){
      pieces.push({shape:'taper',a:vertex(a),b:vertex(b),radius:[w,d],color,bone,n});
    },
    poly(pts,color,bone=-1){
      pieces.push({shape:'plate',pts:pts.map(vertex),color,bone});
    },
    loft(rows,color,bone=-1,caps=true){
      pieces.push({shape:'rings',rows:rows.map(row=>row.map(vertex)),color,bone,caps});
    }
  };
}
export function eyes(m,x,y,z,sz,bone=-1){
  if(m.detail)m.pieces.push({shape:'eyes',p:[x,y,z],radius:sz,bone,color:'#221e1b'});
}
