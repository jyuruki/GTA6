// Story contacts and the two finale destinations share the venue cartography's
// collision layout. The tiny leader ends at the actual person or handoff.
export function storyMapSymbols(game) {
  const contact = game.storyContact;
  if (contact) return [{...contact, kind:'story', letter:contact.initial || contact.name[0], door:contact}];
  const options = game.storyAlternates;
  if (!options?.length || !game.target) return [];
  return [game.target, ...options].map((point, i) => ({
    kind:'storyChoice', id:point.id, name:point.name, x:point.x, z:point.z,
    letter:String.fromCharCode(65+i), door:point
  }));
}

export function drawStoryMapSymbol(ctx, entry, x, y, radius) {
  ctx.save();
  ctx.fillStyle = entry.kind === 'storyChoice' ? '#ffe4a0' : '#f6ba58';
  ctx.strokeStyle = '#30262a';
  ctx.lineWidth = 2;
  const r = radius;
  ctx.beginPath();
  ctx.moveTo(x-r*.60,y-r);
  ctx.lineTo(x+r*.60,y-r);
  ctx.lineTo(x+r,y-r*.58);
  ctx.lineTo(x+r,y+r*.58);
  ctx.lineTo(x+r*.60,y+r);
  ctx.lineTo(x-r*.60,y+r);
  ctx.lineTo(x-r,y+r*.58);
  ctx.lineTo(x-r,y-r*.58);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle = '#30262a';
  ctx.font = 'bold '+Math.round(r*1.5)+'px sans-serif';
  ctx.textAlign = 'center';ctx.textBaseline = 'middle';
  ctx.fillText(entry.letter, x, y+.5);
  ctx.restore();
}

export function drawStoryMapLabels(ctx, markers, obstacles, w, h) {
  const labels = [];
  ctx.save();ctx.font = '600 10px sans-serif';ctx.textAlign = 'left';ctx.textBaseline = 'middle';
  for (const marker of markers) {
    const {venue:entry, x, y, radius} = marker;
    const title = entry.kind==='storyChoice' ? entry.name.split(' · ')[0] : entry.name+' · '+entry.title;
    const width = ctx.measureText(title).width + 10, height = 16;
    const cx=Math.max(3,Math.min(w-width-3,x-width/2));
    const positions = [[x+radius+3,y-height/2],[x-radius-3-width,y-height/2],
      [cx,y-radius-height-3],[cx,y+radius+3],
      [cx,y-radius-height-21],[cx,y+radius+21]];
    for (const [left,top] of positions) {
      const right=left+width, bottom=top+height;
      if(left<3||top<3||right>w-3||bottom>h-3)continue;
      if(obstacles.some(p=>p.x+p.radius>left&&p.x-p.radius<right&&p.y+p.radius>top&&p.y-p.radius<bottom))continue;
      if(labels.some(box=>box.right>left&&box.left<right&&box.bottom>top&&box.top<bottom))continue;
      ctx.fillStyle='#302b2a';ctx.fillRect(left,top,width,height);
      ctx.fillStyle='#ffe5ae';ctx.fillText(title,left+5,top+height/2+.5);
      labels.push({left,top,right,bottom,entry});break;
    }
  }
  ctx.restore();return labels;
}
