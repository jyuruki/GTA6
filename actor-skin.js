// The first sixteen negative material codes are rigid joints. A signed
// short also has room for two four-bit indices and a seven-bit weight.
// Thus the fitted cast still uses the existing 20-byte vertex format.
export const order=[0,33,32,10,11,14,15,34,35,12,13,16,17,36,37,38];
export const parents=[null,0,33,0,0,10,11,14,15,33,33,12,13,33];
export const jointIndex=Object.fromEntries(order.map((bone,i)=>[bone,i]));
const flexible=[10,11,12,13,14,15,16,17];
export function skinTag(parent,child,weight){
  const a=jointIndex[parent],b=jointIndex[child];
  if(parents[b]!==parent||!flexible.includes(child)||weight<1||weight>127||!Number.isInteger(weight))
    throw Error('Invalid weighted joint pair');
  return -16-128*(a+16*b)-weight;
}

// Quaternion of A times inverse(B). Work in the hemisphere of the
// shorter turn even when a limb bends through a large angle.
function relative(out,a,i,b,j){
  const xx=a[i]*b[j]+a[i+4]*b[j+4]+a[i+8]*b[j+8];
  const xy=a[i]*b[j+1]+a[i+4]*b[j+5]+a[i+8]*b[j+9];
  const xz=a[i]*b[j+2]+a[i+4]*b[j+6]+a[i+8]*b[j+10];
  const yx=a[i+1]*b[j]+a[i+5]*b[j+4]+a[i+9]*b[j+8];
  const yy=a[i+1]*b[j+1]+a[i+5]*b[j+5]+a[i+9]*b[j+9];
  const yz=a[i+1]*b[j+2]+a[i+5]*b[j+6]+a[i+9]*b[j+10];
  const zx=a[i+2]*b[j]+a[i+6]*b[j+4]+a[i+10]*b[j+8];
  const zy=a[i+2]*b[j+1]+a[i+6]*b[j+5]+a[i+10]*b[j+9];
  const zz=a[i+2]*b[j+2]+a[i+6]*b[j+6]+a[i+10]*b[j+10];
  let x,y,z,w;
  if(xx+yy+zz>0){
    x=zy-yz;y=xz-zx;z=yx-xy;w=1+xx+yy+zz;
  }else if(xx>=yy&&xx>=zz){
    x=1+xx-yy-zz;y=xy+yx;z=xz+zx;w=zy-yz;
  }else if(yy>=zz){
    x=yx+xy;y=1+yy-xx-zz;z=yz+zy;w=xz-zx;
  }else{
    x=zx+xz;y=zy+yz;z=1+zz-xx-yy;w=yx-xy;
  }
  const s=(w<0?-1:1)/Math.sqrt(x*x+y*y+z*z+w*w);
  out[0]=x*s;out[1]=y*s;out[2]=z*s;out[3]=w*s;
  return out;
}
const tmp=new Float64Array(4);
export function skinPalette(raw,buffer){
  // The shader reads only the first three rows of a rigid transform.
  // Reuse the fourth for the parent-relative quaternion of each bend.
  buffer.set(raw);
  for(const id of flexible){
    const k=jointIndex[id],b=k*16,a=jointIndex[parents[k]]*16;
    relative(tmp,raw,a,raw,b);
    for(let j=0;j<4;j++)buffer[b+4*j+3]=tmp[j];
  }
  return buffer;
}

// Two-influence dual quaternion skinning written in terms of the two
// transformed points. The cross product restores the volume a straight
// linear blend would lose at a bent knee. Identical math in WebGL below.
function blend(x,y,z,u,v,w,q,t){
  const s=t*(1-t),d=1/(1+2*s*(q[3]-1));
  const k=(t*t+s*q[3])*d,r=s*d;
  const dx=u-x,dy=v-y,dz=w-z;
  return [x+dx*k+(q[1]*dz-q[2]*dy)*r,y+dy*k+(q[2]*dx-q[0]*dz)*r,z+dz*k+(q[0]*dy-q[1]*dx)*r];
}
export function skinPoint(v,m){
  const code=-16-v[4],i=((code>>7)&15)*16,j=(code>>11)*16;
  const x=v[0],y=v[1],z=v[2];
  return blend(m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12],m[i+1]*x+m[i+5]*y+m[i+9]*z+m[i+13],
    m[i+2]*x+m[i+6]*y+m[i+10]*z+m[i+14],m[j]*x+m[j+4]*y+m[j+8]*z+m[j+12],
    m[j+1]*x+m[j+5]*y+m[j+9]*z+m[j+13],m[j+2]*x+m[j+6]*y+m[j+10]*z+m[j+14],
    relative(tmp,m,i,m,j),(code&127)/128);
}

const identity=[1,0,0,0,0,1,0,0,0,0,1,0];
export function fitBlend(a,b){
  const rotation=relative([],a.rotation||identity,0,b.rotation||identity,0);
  return (v,t)=>{
    const p=a(v),q=b(v);
    return blend(p[0],p[1],p[2],q[0],q[1],q[2],rotation,t);
  };
}

// Interpolate the normal by the same rotation as its position. Keep the
// material in the ordinary actor range for the fragment lighting pass.
export const skinShader=`
    float code=-aMat-16.;
    float pair=floor(code/128.);
    float t=fract(code/128.);
    float parent=mod(pair,16.),child=floor(pair/16.);
    mat4 A=uJoint[int(parent)],B=uJoint[int(child)];
    vec4 q=vec4(B[0].w,B[1].w,B[2].w,B[3].w);
    float s=t*(1.-t),d=1./(1.+2.*s*(q.w-1.));
    float k=(t*t+s*q.w)*d,r=s*d;
    vec3 base=(A*vec4(p,1.)).xyz;
    vec3 offset=(B*vec4(p,1.)).xyz-base;
    p=base+k*offset+r*cross(q.xyz,offset);
    base=mat3(A)*n;offset=mat3(B)*n-base;
    n=base+k*offset+r*cross(q.xyz,offset);
    material=-1.-mix(parent,child,t);
`;
