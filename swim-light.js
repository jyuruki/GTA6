// Keep a submerged swimmer visible through the real sea and its
// reflections. X is the sea height relative to the eye. Y is elapsed
// wave time. Zero X disables this path for every other mesh.
export const refractSwimmer=`
 if(uSwim.x<-.08&&relative.y<uSwim.x+.064){
   float depth=max(0.,uSwim.x-relative.y);
   float rho2=dot(relative.xz,relative.xz);
   // Apparent depth of a point in water, n = 4/3. Estimate the length
   // of the refracted segment once, then refine the point of entry.
   float height=-uSwim.x;
   float k=1.777778*height*height;
   float a=depth*inversesqrt(k+.777778*rho2);
   float f=1./(1.+a);
   float below=depth*height*inversesqrt(k+.777778*rho2*f*f);
   vec3 apparent=relative;
   apparent.y+=depth-below;
   float d=smoothstep(0.,.38,depth);
   vec2 world=relative.xz+uOrigin.xz;
   vec2 ripple=sin(vec2(dot(world,vec2(6.3,-7.7)),dot(world,vec2(9.7,4.7)))+uSwim.y*vec2(2.1,-2.62));
   apparent.xz+=ripple*(.012*d);
   // Keep clip w and the perspective interpolation of the source.
   // Blend reciprocal depth with the water plane at a fixed ratio.
   // Its reciprocal is linear across a triangle in screen space.
   float cap=height-.064;
   float keep=(.064/height)*(1.+cap/2.56);
   float push=-(apparent.y+cap)/cap;
   gl_Position=uView*vec4(apparent,1.);
   gl_Position.z+=uView[3].z*(1.-keep)*push;
 }
`;

export const wetSwimmer=`
 if(uSwim.x<-.08){
   float depth=uSwim.x-vScene.y;
   float wet=1.-smoothstep(-.253,.017,-depth);
   float mask=smoothstep(-.022,.049,depth);
   float drop=clamp(depth,0.,2.);
   vec3 wash=texture2D(uWaves,vPos.xz*.51+vec2(.029,-.067)*uSwim.y,.88).rgb-.5;
   float beam=smoothstep(-.11,.25,wash.x-.53*wash.z);
   c*=1.-.115*wet;
   c*=mix(vec3(1.),vec3(.427,.796,.881),mask*(.54+.46*smoothstep(.03,.46,drop)));
   c+=vec3(.01,.109,.139)*mask*(.47+beam*.6)*(.29+.71*uLight);
   float sky=smoothstep(.06,.712,-ray.y);
   float see=(.41+.398*sky)*exp(-drop*(3.22-1.63*sky));
   alpha=mix(1.,see,mask);
 }
`;

// Pre-fill depth for the articulated surface so only the nearest side
// of each submerged sleeve contributes to the transmitted colour.
export function drawSwimmer(gl,u,sea,time,draw){
  gl.uniform2f(u.uSwim,sea,time);
  gl.colorMask(false,false,false,false);
  draw();
  gl.colorMask(true,true,true,true);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  draw();
  gl.disable(gl.BLEND);
  gl.depthFunc(gl.LESS);
  gl.uniform2f(u.uSwim,0,0);
}

const smooth=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};

// The Canvas ocean sits under the opaque layer. Bend the silhouette at
// the vertices, then recover the water path length from each pixel's ray.
// Compute diffuse lighting and culling with the original face normals.
export function canvasSwimmer({cam,w,h,lens,right,up,forward},sea,time,light){
  const height=cam.y-sea;
  if(height<=.08)return null;
  const k=1.777778*height*height;
  function bend(point){
    const [x,y,z]=point,depth=sea-y;
    if(depth<=0)return point;
    const r=.777778*((x-cam.x)**2+(z-cam.z)**2);
    const f=1/(1+depth/Math.sqrt(k+r));
    const d=.012*smooth(0,.38,depth);
    return [x+d*Math.sin(6.3*x-7.7*z+time*2.1),
      sea-depth*height/Math.sqrt(k+r*f*f),
      z+d*Math.sin(9.7*x+4.7*z-time*2.62)];
  }
  function polish(u,v,inv,color){
    const s=(u-w*.5)/lens,t=(h*.5-v)/lens;
    const ry=forward[1]+up[1]*t+right[1]*s;
    const below=-height-ry/inv;
    if(below<-.022)return color;
    const q=Math.max(.01,-ry/Math.sqrt(1+s*s+t*t));
    const depth=below>0?below*Math.sqrt(1+.777778/(q*q)):below;
    const mask=smooth(-.022,.049,depth),sky=smooth(.06,.712,q),drop=Math.min(2,Math.max(0,depth));
    const see=(.41+.398*sky)*Math.exp(-drop*(3.22-1.63*sky));
    const fade=1-.115*smooth(-.017,.253,depth);
    const dye=mask*(.54+.46*smooth(.03,.46,drop)),fill=mask*196*(.29+.71*light);
    const red=(color&255)*fade*(1-.573*dye)+.01*fill;
    const green=(color>>>8&255)*fade*(1-.204*dye)+.109*fill;
    const blue=(color>>>16&255)*fade*(1-.119*dye)+.139*fill;
    // The interior lighting pass reserves 254 for unshaded fragments.
    const alpha=Math.min(253,Math.round(255*(1-mask*(1-see))));
    return alpha<<24|Math.min(255,blue)<<16|Math.min(255,green)<<8|Math.min(255,red);
  }
  return {bend,polish};
}
