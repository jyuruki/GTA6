// Surveyed street ends. Use the rounded endpoint pair to locate the
// original road, then lay out both the pavement and the route in metres.
// A few pads move along the approach to leave the footpath clear.
const sites=[
  [5394,-536,5394,-442],[5338,530,5319,629],[5438,760,5419,929],
  [2937,-636,2883,-504],[2176,187,2195,175,-3.95],[1883,62,1883,50],
  [4989,461,5088,455],[5581,168,5525,162],[5263,791,5263,816],
  [5500,816,5500,935],[698,1290,736,1284],[3355,-885,3336,-841],
  [3093,-954,3062,-954],[2557,-611,2557,-654],[2183,848,2208,941],
  [2613,-31,2669,-37],[2600,617,2544,617],[1939,386,1815,405],
  [1154,-6,1166,118],[1665,1290,1665,1178],[3018,-829,2999,-835],
  [2376,69,2332,25],[2426,530,2432,623],[-3243,1010,-3236,954],
  [-3293,-3091,-3143,-3141,3]
];
export const apronRadius=7.82;
const address=(a,b,c,d)=>[a,b,c,d].map(Math.round).join(',');
export function turningCircles(world,g){
  const ends=new Map(sites.map(([a,b,c,d,shift=0])=>[address(a,b,c,d),shift]));
  const circles=[];
  for(const [index,r] of world.roads.entries()){
    if(r.roadClass!=='local')continue;
    for(const end of [true,false]){
      const x=end?r.x2:r.x1,z=end?r.z2:r.z1;
      const u=end?r.x1:r.x2,v=end?r.z1:r.z2;
      const shift=ends.get(address(x,z,u,v));
      if(shift===undefined)continue;
      const length=Math.hypot(x-u,z-v),dx=(x-u)/length,dz=(z-v)/length;
      const site={x:x+dx*shift,z:z+dz*shift,end,index,dx,dz};
      circles.push(site);
      paintCircle(world.heightAt,g,site);
    }
  }
  world.turningCircles=circles;
  return circles;
}

function paintCircle(height,g,p){
  const tri=g.terrainTri||g.tri;
  const at=(x,z,h)=>[p.x-p.dz*x-p.dx*z,height(p.x-p.dz*x-p.dx*z,p.z+p.dx*x-p.dz*z)+h,p.z+p.dx*x-p.dz*z];
  // A flush centre, so cars on the cross street can still drive over it.
  // The two narrow bands are rings in the surface, with no decal overlap.
  const center=at(0,0,.059),segments=36;
  function band(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color)}
  const ring=(a,r,h)=>at(Math.cos(a)*r,Math.sin(a)*r,h);
  for(let i=0;i<segments;i++){
    const a=2*Math.PI*i/segments,b=2*Math.PI*(i+1)/segments;
    const street=i>=5&&i<13;
    tri(center,ring(b,1.38,.059),ring(a,1.38,.059),'#276465');
    const row=[[1.38,.059],[1.46,.059],[1.68,.059],[7.11,.048],[7.22,.048],[7.59,.048],[apronRadius,street?.042:.013]];
    const fill=['#eae0ab','#565967','#525564',street?'#525564':'#e8e7d9','#555767',street?'#555767':'#969691'];
    for(let j=0;j+1<row.length;j++){
      band(ring(a,...row[j]),ring(b,...row[j]),ring(b,...row[j+1]),ring(a,...row[j+1]),fill[j]);
    }
  }
  // Breeze sun and three water lines. These bars face the inbound lane.
  const q=at(.349,-.22,.083);
  for(let k=0;k<10;k++){
    const ray=i=>at(.349+.433*Math.cos(i*Math.PI/10),-.22-.433*Math.sin(i*Math.PI/10),.083);
    tri(q,ray(k),ray(k+1),'#ee9b67');
  }
  for(let k=0;k<3;k++){
    const z=-.094+k*.311,r=.921-k*.126;
    band(at(-r,z,.083),at(-r-.059,z+.15,.083),at(r,z+.15,.083),at(r-.128,z,.083),
      ['#fcdf98','#7fd2bc','#e3f2e7'][k]);
  }
}
