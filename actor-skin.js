import {packExpression} from './expressions.js';

// The first 27 negative material IDs are rigid joints. Limb blends carry
// two four-bit indices followed by a seven-bit weight. The unused last
// row of that table holds the eight wrist and finger pairs, in order.
export const order=[0,33,32,10,11,14,15,34,35,12,13,16,17,36,38,37,39,40,41,42,43,44,45,46,47,48,49];
export const parents=[null,0,33,0,0,10,11,14,15,33,33,12,13,33,32,32,16,17,39,40,41,42,39,40,32,32,32];
export const jointFloats=16*order.length;
export const jointIndex=Object.fromEntries(order.map((bone,i)=>[bone,i]));
const flexible=[32,10,11,12,13,14,15,16,17,38,39,40,41,42,43,44,45,46];
export function skinChild(tag){
  const pair=(-16-tag)>>7;
  return order[pair>=240?pair-224:pair>>4];
}
export function skinTag(parent,child,weight){
  const a=jointIndex[parent],b=jointIndex[child];
  if(parents[b]!==parent||!flexible.includes(child)||weight<1||weight>127||!Number.isInteger(weight))
    throw Error('Invalid weighted joint pair');
  return -16-128*(b>=16?224+b:a+16*b)-weight;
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
export function skinPalette(raw,buffer,expression){
  // The shader reads only the first three rows of a rigid transform.
  // Reuse the fourth for the parent-relative quaternion of each bend.
  buffer.set(raw);
  packExpression(buffer,expression);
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
// Keep the wrist rigid through a large change of palm orientation.
export function turnPalm(x,y,z,a,b,c,t){
  const q=relative([], [...x,0,...y,0,...z],0,[...a,0,...b,0,...c],0);
  return [blend(...x,...a,q,t),blend(...y,...b,q,t)];
}

// Blend rotations first, then attach each child to the new parent joint.
// Mixing translations independently would shorten the limbs on a turn.
// The hands and facial joints are solved afterwards in the new frame.
export function blendBody(from,to,pivots,t){
  for(let i=0;i<13;i++){
    const m=i*16,p=jointIndex[parents[i]]*16,[x,y,z]=pivots[order[i]];
    const q=relative(tmp,from,m,to,m);
    for(let row=0;row<3;row++){
      const a=m+row,b=p+row;
      const start=from[a]*x+from[a+4]*y+from[a+8]*z+from[a+12];
      const end=to[a]*x+to[a+4]*y+to[a+8]*z+to[a+12];
      to[a+12]=i?to[b]*x+to[b+4]*y+to[b+8]*z+to[b+12]:start+(end-start)*t;
    }
    for(let k=m;k<m+12;k+=4){
      const r=blend(from[k],from[k+1],from[k+2],to[k],to[k+1],to[k+2],q,t);
      to[k]=r[0];to[k+1]=r[1];to[k+2]=r[2];
    }
    for(let a=m;a<m+3;a++)to[a+12]-=to[a]*x+to[a+4]*y+to[a+8]*z;
  }
}

export function skinPoint(v,m){
  const code=-16-v[4],pair=code>>7,child=pair>=240?pair-224:pair>>4;
  const i=(pair>=240?jointIndex[parents[child]]:pair&15)*16,j=child*16;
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
    float pair=floor(code/128.)-32.;
    float t=fract(code/128.);
    float child=mod(pair,32.);
    // The parent is fixed by the palette. Recover it here so all corners
    // can carry a material even when a bend spans two different fabrics.
    float parent=child<3.?1.:child<5.?0.:child<7.?child-2.:child<11.?1.:
      child<13.?child-2.:child<16.?2.:child<18.?child-5.:
      child<22.?child-2.:child-6.;
    mat4 A=uJoint[int(parent)],B=uJoint[int(child)];
    vec4 q=vec4(B[0].w,B[1].w,B[2].w,B[3].w);
    float s=t*(1.-t),d=1./(1.+2.*s*(q.w-1.));
    float k=(t*t+s*q.w)*d,r=s*d;
    vec3 base=(A*vec4(p,1.)).xyz;
    vec3 offset=(B*vec4(p,1.)).xyz-base;
    p=base+k*offset+r*cross(q.xyz,offset);
    base=mat3(A)*n;offset=mat3(B)*n-base;
    n=base+k*offset+r*cross(q.xyz,offset);
    material=-27.-floor(pair/32.);
`;
