// Dimensions in metres, relative to the direction of travel. Mount the paint
// just above the sampled pavement, including the grade across a sloped lane.
export function paintLaneArrow(g,{x,z,dx,dz},type,heightAt){
  const len=Math.hypot(dx,dz);
  if(!len)return;
  dx/=len;dz/=len;
  const color='#eee9cf';
  function vertex([right,forward]){
    const px=x-right*dz+forward*dx,pz=z+right*dx+forward*dz;
    return [px,(heightAt?.(px,pz)||0)+.075,pz];
  }
  function triangle(a,b,c){
    const ccw=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(ccw>0)g.tri(vertex(a),vertex(b),vertex(c),color);
    else g.tri(vertex(a),vertex(c),vertex(b),color);
  }
  function strip(a,b,c,d){triangle(a,b,c);triangle(a,c,d)}
  const straight=type.includes('straight');
  const turn=type.includes('left')?-1:type.includes('right')?1:0;
  strip([-.15,-2.25],[.15,-2.25],[.15,straight?1.12:.15],[-.15,straight?1.12:.15]);
  if(straight)triangle([-.58,.85],[.58,.85],[0,2.4]);
  if(turn){
    const side=x=>turn*x;
    strip([side(-.12),-.36],[side(.15),-.56],[side(.64),.04],[side(.52),.34]);
    triangle([side(.44),.68],[side(.50),-.28],[side(1.36),.27]);
  }
}
