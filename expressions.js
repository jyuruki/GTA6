// Two corrective shapes in the face's rest space. Apply them before
// the jaw rotates so the lip edges, teeth and skin all follow the voice.
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x);
export function expression(p,mesh,state){
  const round=Math.max(0,Math.min(1,p.lipRound??.47*(p.swim?.breath||0)));
  const feeling=p.acting?.smile??p.smile??(p.ovation||0)*.6;
  const smile=Math.max(-1,Math.min(1,feeling))*(1-.5*round);
  if(!round&&!smile)return null;
  const controls=state.faceControls??(state.faceControls=new Float32Array(5));
  const head=mesh.pivots[32],scale=p.scale||1;
  controls[0]=1/scale;
  controls[1]=head[1];
  controls[2]=head[2]+.012*scale;
  controls[3]=smile;
  controls[4]=round;
  return controls;
}

export function shapeMouth(v,controls){
  const inv=controls[0],x=v[0]*inv,y=(v[1]-controls[1])*inv-.05,z=(v[2]-controls[2])*inv;
  const width=Math.abs(x),height=Math.abs(y);
  if(width>=.071||height>=.043||z>=-.058)return v;
  const f=(1-smooth((z+.095)/.037))*(1-smooth((height-.006)/.037))/inv;
  const up=controls[3]*f*smooth((width-.004)/.024)*(1-smooth((width-.032)/.039));
  const o=controls[4]*f*(1-smooth((width-.019)/.029))*(1-smooth((height-.005)/.023));
  return [v[0]+.0047*Math.sign(x)*up-.235*x*o,v[1]+.00545*up+.132*y*o,
    v[2]+.00143*up-.00437*o,v[3],v[4]];
}

// The rigid root and spine only need three rows. Do not alter the raw
// transform used by feet, hands, seated riders or the Blender exporter.
export function packExpression(buffer,controls){
  if(!controls)return;
  for(let i=0;i<4;i++)buffer[3+4*i]=controls[i];
  buffer[19]=controls[4];
}

export const expressionShader=`
  if(aMat<-.5&&uJoint[0][0].w>0.){
    float id=aMat< -511.5?mod(floor((-aMat-16.)/128.),32.):
      aMat< -32.?mod(-aMat-64.,32.):-1.-aMat;
    if(id==2.||id==14.){
      float inv=uJoint[0][0].w;
      vec3 q=(p-vec3(0.,uJoint[0][1].w,uJoint[0][2].w))*inv;
      q.y-=.05;
      vec2 d=abs(q.xy);
      float f=(1.-smoothstep(-.095,-.058,q.z))*(1.-smoothstep(.006,.043,d.y))/inv;
      float up=uJoint[0][3].w*f*smoothstep(.004,.028,d.x)*(1.-smoothstep(.032,.071,d.x));
      float o=uJoint[1][0].w*f*(1.-smoothstep(.019,.048,d.x))*(1.-smoothstep(.005,.028,d.y));
      p+=vec3(.0047*sign(q.x),.00545,.00143)*up+vec3(-.235*q.x,.132*q.y,-.00437)*o;
    }
  }
`;
