// Software room textures use the same half-texel centres as WebGL. Build the
// smaller levels on demand. A new canvas artwork revision gets its own chain.
const mask=0x00ff00ff;
function mix(a,b,t){
  const s=256-t;
  const rb=(a&mask)*s+(b&mask)*t+0x800080;
  const ga=((a>>>8)&mask)*s+((b>>>8)&mask)*t+0x800080;
  return ((rb>>>8)&mask)|(ga&0xff00ff00);
}

// Average the full footprint even when an information board is an odd
// number of pixels wide. Otherwise lettering drifts by half a pixel at
// every transition or the last row disappears altogether.
function reduce(source){
  const {w,h,pixels}=source;
  const width=Math.max(1,w>>1),height=Math.max(1,h>>1);
  const out=new Uint32Array(width*height);
  if(!(w%2||h%2)){
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=2*(y*w+x);
      const a=pixels[i],b=pixels[i+1],c=pixels[i+w],d=pixels[i+w+1];
      const rb=(a&mask)+(b&mask)+(c&mask)+(d&mask)+0x20002;
      const ga=(a>>>8&mask)+(b>>>8&mask)+(c>>>8&mask)+(d>>>8&mask)+0x20002;
      out[y*width+x]=(rb>>>2&mask)|(ga<<6&0xff00ff00);
    }
  }else{
    const dx=w/width,dy=h/height,area=dx*dy;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const left=x*dx,right=Math.min(w,(x+1)*dx),top=y*dy,bottom=Math.min(h,(y+1)*dy);
      let r=0,g=0,b=0,a=0;
      for(let row=Math.floor(top);row<bottom;row++){
        const weight=Math.min(row+1,bottom)-Math.max(row,top);
        for(let col=Math.floor(left);col<right;col++){
          const k=weight*(Math.min(col+1,right)-Math.max(col,left)),p=pixels[row*w+col];
          r+=(p&255)*k;g+=(p>>>8&255)*k;b+=(p>>>16&255)*k;a+=(p>>>24)*k;
        }
      }
      out[y*width+x]=Math.round(r/area)|(Math.round(g/area)<<8)|(Math.round(b/area)<<16)|(Math.round(a/area)<<24);
    }
  }
  return {w:width,h:height,pixels:out};
}

export function textureLevel(image,i){
  if(i===0)return image;
  const levels=image.levels??=[image];
  while(levels.length<=i){
    const last=levels[levels.length-1];
    if(last.w===1&&last.h===1)return last;
    levels.push(reduce(last));
  }
  return levels[i];
}

function linear(image,u,v){
  const {pixels,w,h}=image;
  const x=Math.min(w-1,Math.max(0,u*w-.5)),y=Math.min(h-1,Math.max(0,v*h-.5));
  const a=x|0,b=y|0,k=b*w+a,j=a<w-1?k+1:k,s=b<h-1?w:0;
  const p=pixels[k],q=pixels[j],m=pixels[k+s],n=pixels[j+s];
  // Painted areas and most signage have long runs of identical texels.
  if(p===q&&p===m&&p===n)return p|0;
  const t=Math.round((x-a)*256),r=Math.round((y-b)*256);
  return mix(mix(p,q,t),mix(m,n,t),r);
}

export function filteredPixel(image,u,v,squaredFootprint){
  if(squaredFootprint<=1)return linear(image,u,v);
  const lod=.5*Math.log2(squaredFootprint),index=Math.floor(lod);
  const base=textureLevel(image,index);
  if(base.w===1&&base.h===1)return base.pixels[0];
  const frac=Math.round((lod-index)*256);
  const a=linear(base,u,v);
  return frac?mix(a,linear(textureLevel(image,index+1),u,v),frac):a;
}

export function textureTriangle(poly,i,w,h,zBuffer,colors){
  const {xy,iz,uv,texture,tint}=poly,j=i+1;
  const red=(tint&255)/255,green=(tint>>>8&255)/255,blue=(tint>>>16&255)/255;
  const x=xy[0],y=xy[1],ax=xy[i*2]-x,ay=xy[i*2+1]-y,bx=xy[j*2]-x,by=xy[j*2+1]-y,D=ax*by-ay*bx;
  if(Math.abs(D)<.001)return;
  const dax=by/D,day=-bx/D,dbx=-ay/D,dby=ax/D;
  const ua=uv[2*i]-uv[0],va=uv[2*i+1]-uv[1],za=iz[i]-iz[0];
  const ub=uv[2*j]-uv[0],vb=uv[2*j+1]-uv[1],zb=iz[j]-iz[0];
  const ux=dax*ua+dbx*ub,uy=day*ua+dby*ub;
  const vx=dax*va+dbx*vb,vy=day*va+dby*vb;
  const zx=dax*za+dbx*zb,zy=day*za+dby*zb;
  let x0=x,y0=y,x1=x+ax,y1=y+ay,x2=x+bx,y2=y+by;
  if(y1<y0){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0]}
  if(y2<y0){[x0,x2]=[x2,x0];[y0,y2]=[y2,y0]}
  if(y2<y1){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1]}
  const lo=Math.max(0,Math.ceil(y0-.5)),hi=Math.min(h,Math.ceil(y2-.5));
  if(lo>=hi)return;
  const long=(x2-x0)/(y2-y0),top=(x1-x0)/(y1-y0||1),bottom=(x2-x1)/(y2-y1||1);
  const tw=texture.w,th=texture.h;
  const flat=zx===0&&zy===0;
  let base=texture,other,ratio=0;
  if(flat){
    const footprint=Math.max((ux*tw)**2+(vx*th)**2,(uy*tw)**2+(vy*th)**2)/(iz[0]*iz[0]);
    if(footprint>1){
      const lod=.5*Math.log2(footprint),index=Math.floor(lod);
      base=textureLevel(texture,index);
      ratio=Math.round((lod-index)*256);
      if(ratio)other=textureLevel(texture,index+1);
    }
  }
  // The half-open scanline convention is shared with untextured faces.
  for(let yy=lo;yy<hi;yy++){
    const sy=yy+.5;
    const a=x0+(sy-y0)*long,b=sy<y1?x0+(sy-y0)*top:x1+(sy-y1)*bottom;
    const left=Math.max(0,Math.ceil(Math.min(a,b)-.5)),right=Math.min(w,Math.ceil(Math.max(a,b)-.5));
    if(right<=left)continue;
    const finish=yy*w+right,dx=left+.5-x,dy=sy-y;
    let dep=iz[0]+zx*dx+zy*dy,U=uv[0]+ux*dx+uy*dy,V=uv[1]+vx*dx+vy*dy;
    let k=yy*w+left;
    while(k<finish){
      // Work in short spans. Keep a span below 4% of a depth interval
      // when looking along a wall. A floor normally has constant depth
      // across the row, so one estimate can cover a longer span.
      const run=flat?finish-k:Math.min(finish-k,12,Math.max(1,Math.floor(Math.abs(dep/zx)*.04)));
      const end=k+run;
      if(!flat){
        while(k<end&&dep<=zBuffer[k]){k++;dep+=zx;U+=ux;V+=vx}
        if(k===end)continue;
        // Differentiate u/z and v/z after perspective division at the
        // midpoint of the visible span. Different rows can use different
        // mip levels within a single triangle.
        const t=(end-k-1)*.5,inv=1/(dep+zx*t);
        const u=(U+ux*t)*inv,v=(V+vx*t)*inv;
        const du=(ux-u*zx)*tw,dv=(vx-v*zx)*th,eu=(uy-u*zy)*tw,ev=(vy-v*zy)*th;
        const footprint=Math.max(du*du+dv*dv,eu*eu+ev*ev)*inv*inv;
        if(footprint<=1){base=texture;ratio=0}
        else{
          const lod=.5*Math.log2(footprint),index=Math.floor(lod);
          base=textureLevel(texture,index);
          ratio=Math.round((lod-index)*256);
          if(ratio)other=textureLevel(texture,index+1);
        }
      }
      for(;k<end;k++,dep+=zx,U+=ux,V+=vx){
        if(dep<=zBuffer[k])continue;
        const inv=1/dep,u=U*inv,v=V*inv;
        let sample=linear(base,u,v);
        if(ratio){
          const b=linear(other,u,v);
          if(sample!==b)sample=mix(sample,b,ratio);
        }
        if(poly.foliage&&(sample>>>24)<255){
          // The cutout texels use transparent black, so the filtered leaf
          // sample is already premultiplied. Composite it over the previous
          // layer and keep the original coverage at the silhouette.
          const a=sample>>>24;
          if(!a)continue;
          const dst=colors[k],f=(1-a/255)*(dst>>>24),out=a+f;
          const r=((sample&255)*255+(dst&255)*f)/out;
          const g=((sample>>8&255)*255+(dst>>8&255)*f)/out;
          const b=((sample>>16&255)*255+(dst>>16&255)*f)/out;
          colors[k]=Math.round(out)<<24|Math.min(255,b)<<16|Math.min(255,g)<<8|Math.min(255,r);
          if(a>=128)zBuffer[k]=dep;
          continue;
        }
        if((sample>>>24)<128)continue;
        if(tint!=null)sample=0xff000000|((sample&255)*red)|(((sample>>>8)&255)*green<<8)|(((sample>>>16)&255)*blue<<16);
        zBuffer[k]=dep;colors[k]=sample;
      }
    }
  }
}
