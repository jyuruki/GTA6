// Chamfered travel cases share their geometry in the lobby, outdoor scenes and pedestrian rigs.
const meshes=new Map();
export function suitcaseMesh(color='#a06243',extended=false){
  const key=color+extended;
  if(meshes.has(key))return meshes.get(key);
  const faces=[];
  const panel=(col,...points)=>faces.push({points,color:col});
  function box(x,y,z,w,h,d,col){
    const p=(i,j,k)=>[x+i*w/2,y+j*h/2,z+k*d/2];
    panel(col,p(-1,-1,-1),p(-1,1,-1),p(1,1,-1),p(1,-1,-1));
    panel(col,p(1,-1,1),p(1,1,1),p(-1,1,1),p(-1,-1,1));
    panel(col,p(-1,-1,1),p(-1,1,1),p(-1,1,-1),p(-1,-1,-1));
    panel(col,p(1,-1,-1),p(1,1,-1),p(1,1,1),p(1,-1,1));
    panel(col,p(-1,1,-1),p(-1,1,1),p(1,1,1),p(1,1,-1));
    panel(col,p(-1,-1,1),p(-1,-1,-1),p(1,-1,-1),p(1,-1,1));
  }
  const outline=[[-.190,.08],[-.245,.13],[-.245,.59],[-.19,.655],[.19,.655],[.245,.59],[.245,.13],[.19,.08]];
  const rings=[[-.144,.935],[-.113,1],[-.009,1],[.005,1],[.115,1],[.144,.935]].map(([z,scale])=>outline.map(([x,y])=>[x*scale,.365+(y-.365)*scale,z]));
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    panel(color,[0,.365,-.144],rings[0][i],rings[0][j]);
    panel(color,[0,.365,.144],rings[5][j],rings[5][i]);
    for(let k=0;k<rings.length-1;k++)panel(k===2?'#453e37':color,rings[k][j],rings[k][i],rings[k+1][i],rings[k+1][j]);
  }
  for(const x of [-.17,.17])for(const z of [-.078,.077]){
    box(x,.051,z,.077,.1,.087,'#3e4141');box(x,.092,z,.093,.035,.102,'#68675d');
  }
  for(const x of [-.153,-.053,.053,.153])for(const z of [-.145,.145])box(x,.36,z,.018,.41,.016,'#ac9682');
  const top=extended?.966:.712;
  for(const x of [-.075,.075])box(x,(top+.65)/2,.038,.016,top-.65,.021,'#c4beb1');
  box(0,top,.038,.183,.035,.045,'#414743');
  box(.17,.55,-.155,.069,.118,.012,'#f2d49c');box(.168,.558,-.163,.054,.015,.004,'#605954');
  meshes.set(key,faces);return faces;
}
