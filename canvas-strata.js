import {terrainSampler} from './terrain-sampler.js';

// Canvas uses the same fracture map as WebGL. Fold two tangent slopes into
// the grazing ambient term once and filter the result before rasterization.
export function mineralSampler(data,size=512){
  const pixels=new Uint8ClampedArray(data.length);
  for(let i=0;i<data.length;i+=4){
    pixels[i]=data[i]+.37*(data[i+1]-128)-.43*(data[i+2]-128);
    pixels[i+1]=data[i];
  }
  return terrainSampler({size,data:pixels,mineral:true}).reliefTone;
}

export function canvasStrata(url,create=()=>new Image(),decode=mineralSampler){
  let image,paint,resolve;
  const ready=new Promise(r=>{resolve=r});
  function finish(){
    if(image)image.onerror=image.onload=null;
    image=null;resolve(!!paint);
  }
  if(url)try{
    image=create();
    image.onload=()=>{
      if(!image||image.naturalWidth!==512||image.naturalHeight!==512){finish();return}
      try{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=512;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);
        paint=decode(ctx.getImageData(0,0,512,512).data);
      }catch{/* Retain the standard terrain sample if pixel access is unavailable. */}
      finish();
    };
    image.onerror=finish;
    image.src=url;
  }catch{finish()}
  else finish();
  return {ready,get sample(){return paint},dispose(){paint=null;finish()}};
}

// For each plane, move the texture axes into camera space once per frame.
// Increment those coordinates across a span, with perspective correction.
export function reliefAxes({cam,forward,up,right,lens},land,rock){
  function axes(fn,read){
    const [x,z]=fn([cam.x,cam.y,cam.z]),[a,b]=fn(forward),[c,d]=fn(up),[e,f]=fn(right);
    return {x,z,a,b,c,d,e,f,du:e/lens,dv:f/lens,read};
  }
  const top=p=>[p[0],p[2]],flat=axes(top,land);
  if(!rock)return {flat};
  const strike=p=>p[1]+.154*p[0]-.091*p[2];
  return {flat,shelf:axes(top,rock),
    east:axes(p=>[p[2],strike(p)],rock),north:axes(p=>[p[0],strike(p)],rock)};
}
