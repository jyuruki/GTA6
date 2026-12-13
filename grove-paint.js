import {barkFile,crownFile} from './studio-foliage.js';
import {leafAtlas} from './grove-models.js';

export const barkURL=new URL('./art/'+barkFile,import.meta.url).href;
export const crownURL=new URL('./art/'+crownFile,import.meta.url).href;

// Keep a built-in, lower-resolution edition for slow connections, blocked
// images and small texture limits. Upload the full chart on a draw, never
// from the image event while a different pass owns the texture units.
export function loadCrown(limit,create=()=>new Image()){
  let image,pending=null,resolve,closed=false;
  const ready=new Promise(r=>{resolve=r});
  function done(ok){
    if(closed||!image)return;
    image.onerror=image.onload=null;
    if(ok&&image.naturalWidth===2048&&image.naturalHeight===2048)pending=image;
    image=null;resolve(!!pending);
  }
  if(limit<2048)resolve(false);
  else try{
    image=create();
    image.onload=()=>done(true);
    image.onerror=()=>done(false);
    image.src=crownURL;
  }catch{if(image)done(false);else resolve(false)}
  return {
    ready,
    take(){const result=pending;pending=null;return result},
    dispose(){
      if(image)image.onload=image.onerror=null;
      closed=true;image=pending=null;resolve(false);
    }
  };
}

export function crownAtlas(gl,create){
  const atlas=gl.createTexture();
  const request=loadCrown(gl.getParameter(gl.MAX_TEXTURE_SIZE),create);
  let loaded=false,closed=false;
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,leafAtlas());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  return {
    ready:request.ready,
    get loaded(){return loaded&&!closed},
    bind(u){
      if(closed)return;
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,atlas);
      gl.uniform1i(u.uAtlas,4);
      const image=request.take();
      if(!image)return;
      try{
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.generateMipmap(gl.TEXTURE_2D);
        loaded=true;
      }catch{/* The embedded masks remain usable on a failed upload. */}
      finally{gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)}
    },
    dispose(){
      if(closed)return;
      closed=true;request.dispose();gl.deleteTexture(atlas);
    }
  };
}
