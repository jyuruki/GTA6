// A graded strip has a flat transverse section. Continue its height down
// the sides and ends at a fixed slope to meet the other approaches. Each
// short interval is the lower envelope of nine planes (beginning, middle,
// end, each with two flanks). The pavement is the upper envelope of the
// participating strips. Cutting triangles at the actual lines of contact
// keeps paint and asphalt parallel all the way through a sloping fork.
export const shoulderGrade=.135;
const epsilon=1e-7;
// Optional fourth coordinates keep the ground elevation under a point.
// Bridge lifts use relative metres. Mountain bevels can use either the
// surveyed cross-section or a ramp relative to the underlying triangle.
const value=(f,p)=>f[0]*p[0]+f[1]*p[2]+f[2]+(f[3]?p[3]*f[3]:0);
function difference(a,b){
  return [a[0]-b[0],a[1]-b[1],a[2]-b[2],(a[3]||0)-(b[3]||0)];
}

function facets(r){
  const route=r.deck,span=r.lengthMetres/(route.length-1);
  const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
  const sides=r.w/2+.91,k=shoulderGrade;
  const prisms=[];
  for(let i=0;i+1<route.length;){
    const p=route[i];
    const slope=(route[i+1].h-p.h)/span;
    let j=i+1;
    while(j+1<route.length&&Math.abs(route[j+1].h-route[j].h-slope*span)<1e-7)j++;
    const q=route[j];
    i=j;
    if(Math.max(p.h,q.h)<epsilon)continue;
    const faces=[];
    for(const [origin,rate] of [[p,slope],[p,k],[q,-k]])for(const side of [0,-k,k]){
      const x=rate*dx-side*dz,z=rate*dz+side*dx;
      faces.push([x,z,origin.h-x*origin.x-z*origin.z+Math.abs(side)*sides]);
    }
    prisms.push(faces);
  }
  return prisms;
}

// Keep the positive half, optionally collecting the part that stayed on
// the previous plane. Input and output polygons are convex.
export function cut(points,distance,outside){
  const inside=[],other=[];
  let a=points.at(-1),da=distance(a);
  for(const b of points){
    const db=distance(b);
    if(da>epsilon&&db< -epsilon||da< -epsilon&&db>epsilon){
      const t=da/(da-db);
      const v=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
      if(a.length===4)v.push(a[3]+(b[3]-a[3])*t);
      inside.push(v);if(outside)other.push(v);
    }
    if(db>=-epsilon)inside.push(b);
    if(outside&&db<=epsilon)other.push(b);
    a=b;da=db;
  }
  if(other.length>=3)outside.push(other);
  return inside;
}
export function join(poly,faces,out){
  // If the whole polygon lies above one face it cannot be raised here.
  for(const f of faces)if(poly.every(p=>value(f,p)<=p[1]+epsilon)){
    out.push(poly);return;
  }
  const keep=[];
  let raised=poly;
  for(const f of faces){
    raised=cut(raised,p=>value(f,p)-p[1],keep);
    if(raised.length<3){out.push(poly);return}
  }
  out.push(...keep);
  for(const f of faces){
    let piece=raised;
    for(const other of faces){
      if(other===f)continue;
      const diff=difference(other,f);
      piece=cut(piece,p=>value(diff,p));
      if(piece.length<3)break;
    }
    if(piece.length>=3)out.push(piece.map(p=>p.length===4?[p[0],value(f,p),p[2],p[3]]:[p[0],value(f,p),p[2]]));
  }
}

// Snapping to an existing cut edge can leave two copies of an endpoint.
// Keep one before eliminating straight-through vertices: removing both
// copies drops a real corner, opening a triangular hole in the pavement.
export function boundary(poly){
  const unique=[];
  for(const p of poly){
    const q=unique.at(-1);
    if(!q||Math.abs(q[0]-p[0])+Math.abs(q[2]-p[2])>1e-8)unique.push(p);
  }
  if(unique.length>1){
    const a=unique[0],b=unique.at(-1);
    if(Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2])<=1e-8)unique.pop();
  }
  if(unique.length<=3)return unique;
  return unique.filter((p,i)=>{
    const a=unique.at(i-1),b=unique[(i+1)%unique.length];
    return Math.abs((p[0]-a[0])*(b[2]-a[2])-(b[0]-a[0])*(p[2]-a[2]))>1e-10;
  });
}

export function gradePainter(approaches,drape,hills){
  const cache=new Map();
  function forRoad(road){
    const sources=approaches.get(road);
    if(!sources)return null;
    const volumes=[];
    for(const r of sources){
      if(!cache.has(r))cache.set(r,facets(r));
      volumes.push(...cache.get(r));
    }
    function paint(poly,col){
      const y=poly[0][1];
      let result=[poly.map(([x,h,z])=>[x,0,z])];
      for(const faces of volumes){
        const parts=[];
        for(const piece of result)join(piece,faces,parts);
        result=parts;
      }
      for(const polygon of result){
        // Do the final terrain cut after the grade cut. Each height is
        // linear within a piece, including at the foot of a hillside.
        const row=boundary(polygon);
        if(row.length<3)continue;
        if(hills?.has(road))hills.get(road).paint(row,col,y);
        else drape(row.map(([x,h,z])=>[x,h+y,z]),col);
      }
    }
    const tri=(a,b,c,col)=>paint([a,b,c],col);
    const quad=(a,b,c,d,col)=>paint([a,b,c,d],col);
    return {paint,tri,graded:true,quad};
  }
  return new Map([...approaches.keys()].map(road=>[road,forRoad(road)]));
}
