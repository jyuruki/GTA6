// Four bounded profile variants per shirt keep mesh reuse practical in traffic.
// Resident keys survive a save or a change of street pose.
export function appearanceVariant(p){
  if(p.lead==='Lucia')return 1;
  if(p.lead==='Jason')return 2;
  if(p.life)return (p.life.key>>>8)&3;
  // Identities stay stable when a resident walks or a driver leaves their car.
  const id=p.company||p.id||p.name;
  if(!id)return 0;
  const text=String(id);let hash=0;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash^(hash>>>9))&3;
}
export function tint(color,factor){
  const n=parseInt(color.slice(1),16);
  const c=shift=>Math.max(0,Math.min(255,Math.round(((n>>shift)&255)*factor))).toString(16).padStart(2,'0');
  return '#'+c(16)+c(8)+c(0);
}

// Canvas draws flat polygons. Average the Blender bake over each face and
// cache the tint only when the CPU renderer actually uses that face.
export function actorColor(mesh,face){
  if(!mesh.occlusion)return face.color;
  if(!face.lit){
    let sum=0;
    for(const id of face.ids)sum+=mesh.occlusion[id]||0;
    face.lit=sum?tint(face.color,1-.024*Math.round(sum/face.ids.length)):face.color;
  }
  return face.lit;
}
