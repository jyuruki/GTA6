// Decoded PCM is much larger than the shipped MP3. Sources retain their own
// AudioBuffer while playing, so evicting this cache never interrupts dialogue.
export function createAudioClipCache(load,{maxClips=3,maxBytes=24*1024*1024}={}){
  const clips=new Map();let bytes=0;
  function remove(key){const entry=clips.get(key);if(entry){bytes-=entry.bytes;clips.delete(key)}}
  function trim(){
    for(const [key] of clips){
      if(clips.size<=maxClips&&bytes<=maxBytes)break;
      remove(key);
    }
  }
  function get(name){
    const cached=clips.get(name);
    if(cached){clips.delete(name);clips.set(name,cached);return cached.promise}
    const entry={bytes:0,promise:null};
    entry.promise=Promise.resolve().then(()=>load(name)).then(buffer=>{
      if(clips.get(name)===entry){entry.bytes=buffer.length*buffer.numberOfChannels*4;bytes+=entry.bytes;trim()}
      return buffer;
    },error=>{if(clips.get(name)===entry)remove(name);throw error});
    clips.set(name,entry);trim();return entry.promise;
  }
  return {get,get size(){return clips.size},get bytes(){return bytes}};
}
