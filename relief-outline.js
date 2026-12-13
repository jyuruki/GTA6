// Project the rendered hills back onto the map before partitioning the
// flat cover. All atlas edges are parallel to an axis or to the diagonal
// from southwest to northeast. Ignore horizontal segments in the scan.
// A shared edge occurs twice, even when one side is four smaller cells.
export function reliefOutline(x0,z0,spacing,scaleX,scaleZ){
  const cuts=new Map();
  function toggle(row,x){
    if(row.has(x))row.delete(x);else row.add(x);
  }
  function add(i,j,n,left,right){
    if(!left&&!right)return;
    for(let k=0;k<n;k++){
      const z=j+k;
      let row=cuts.get(z);
      if(!row)cuts.set(z,row=new Set());
      // Twice the midpoint of this span. Odd values are diagonals.
      if(left)toggle(row,2*i);
      if(right)toggle(row,2*(i+n));
      if(left!==right)toggle(row,2*(i+n-k)-1);
    }
  }
  function rings(){
    const x=i=>4*((x0+i*spacing)/scaleX+310);
    const z=j=>4*((z0+j*spacing)/scaleZ+425);
    const result=[];
    for(const [j,set] of cuts){
      const sides=[...set].sort((a,b)=>a-b);
      if(sides.length%2)throw Error('Unpaired terrain boundary at '+j);
      for(let i=0;i<sides.length;i+=2){
        const a=sides[i]/2,b=sides[i+1]/2;
        result.push([x(Math.ceil(a)),z(j),x(Math.floor(a)),z(j+1),
          x(Math.floor(b)),z(j+1),x(Math.ceil(b)),z(j)]);
      }
    }
    cuts.clear();
    return result;
  }
  return {add,rings};
}
