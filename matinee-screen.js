// The recovered reel is a short, silent tracking shot of a ferry crossing the inlet.
export function ferryFilm(frame){
  const faces=[];
  function shape(points,color,depth){
    faces.push({points:points.map(([x,y])=>[x,y,-depth]),color});
  }
  function rect(l,b,r,t,color,depth){shape([[l,b],[l,t],[r,t],[r,b]],color,depth)}
  rect(-6.45,3.46,6.45,8.74,'#f3c58e',0);
  rect(-6.45,3.46,6.45,5.4,'#729295',.004);
  // The shore stays still while the wheelhouse and wake move as a single image.
  for(const x of [-5.7,-4.8,-4.05,3.5,4.55,5.3])shape([[x-.65,5.4],[x,6+(Math.abs(x)%1)],[x+.65,5.4]],'#667a75',.009);
  const t=frame/19,x=-4.65+t*8.85;
  rect(x-.83,5.18,x+.68,5.73,'#dfcba8',.015);
  rect(x+.03,5.73,x+.52,5.96,'#535d5c',.015);
  for(let i=0;i<4;i++)rect(x-.72+i*.32,5.46,x-.52+i*.32,5.62,'#657e7d',.020);
  shape([[x-1.2,5.2],[x+1.3,5.2],[x+.82,4.86],[x-.85,4.86]],'#424d53',.023);
  rect(x-1.42,4.83,x-.77,4.89,'#eddfb9',.027);
  return faces;
}
