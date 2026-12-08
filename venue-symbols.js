// Each marker uses a recognizable pictogram and a high-contrast fill at both map scales.
export const venueColors={field:'#396d66',gunshop:'#80513e',airport:'#385f86',hospital:'#a33f4b',police:'#345589',grocery:'#40734b',convenience:'#945229',gas:'#8d5131',zoo:'#486037',aquarium:'#14607b',mall:'#78476f'};
const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
function path(c,points,fill=false){c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);if(fill){c.closePath();c.fill()}else c.stroke()}
export function venueIcon(c,type,x,y,r,selected=false){
  c.save();c.translate(x,y);c.scale(r/10,r/10);
  c.fillStyle=selected?'#ffd477':'#20373e';circle(c,0,0,selected?12.7:10.7);
  c.fillStyle='#fff1d5';circle(c,0,0,9.8);c.fillStyle=venueColors[type];circle(c,0,0,8.7);
  c.fillStyle=c.strokeStyle='#fff9e8';c.lineWidth=1.65;c.lineCap='round';c.lineJoin='round';
  switch(type){
    case 'field':path(c,[[-5.4,-2.8],[5.4,-2.8],[5.4,4.5],[-5.4,4.5],[-5.4,-2.8]]);path(c,[[-2.4,-3],[-2.4,-5],[2.4,-5],[2.4,-3]]);path(c,[[-5.1,.1],[5.1,.1]]);c.fillRect(-.9,-.8,1.8,2.5);break;
    case 'gunshop':c.strokeRect(-4.4,-2.8,8.8,7.1);path(c,[[-5,-2.8],[-3.4,-5.0],[3.4,-5.0],[5,-2.8]],true);for(const x of [-2.5,0,2.5])c.fillRect(x-.55,-1.1,1.1,3.6);break;
    case 'airport':path(c,[[0,-6],[1.2,-4.6],[1.2,-1.3],[5.7,1.7],[5.7,3],[1,1.7],[.8,3.7],[2.6,4.9],[2.6,5.8],[0,5],[-2.6,5.8],[-2.6,4.9],[-.8,3.7],[-1,1.7],[-5.7,3],[-5.7,1.7],[-1.2,-1.3],[-1.2,-4.6]],true);break;
    case 'hospital':c.fillRect(-1.9,-5.8,3.8,11.6);c.fillRect(-5.8,-1.9,11.6,3.8);break;
    case 'police':path(c,[[-5.1,-4.1],[0,-5.6],[5.1,-4.1],[4.4,1.3],[2.8,3.7],[0,5.5],[-2.8,3.7],[-4.4,1.3],[-5.1,-4.1]]);path(c,[[-2,-.9],[0,1.1],[2.5,-1.4]]);break;
    case 'grocery':path(c,[[-6,-4.8],[-4.3,-4.8],[-2.6,1.9],[3.6,1.9],[5.2,-2.9],[-3.7,-2.9]]);circle(c,-1.6,4.3,1.13);circle(c,3.1,4.3,1.13);break;
    case 'convenience':path(c,[[-5.8,-1.0],[-4.4,-4.8],[4.4,-4.8],[5.8,-1.0]],true);path(c,[[-4.3,.5],[-4.3,4.7],[4.3,4.7],[4.3,.5]]);c.fillRect(.7,1.1,1.8,3.4);break;
    case 'gas':c.strokeRect(-4.5,-4.8,5.8,9.2);path(c,[[-5.5,4.6],[2.2,4.6]]);c.fillRect(-3.5,-3.7,3.8,2.5);path(c,[[1.6,-.5],[3.4,.4],[3.4,3.1],[5.2,3.1],[5.2,-2.3],[3.4,-4.1]]);break;
    case 'zoo':circle(c,-4.9,-.9,1.63);circle(c,-2.4,-4.3,1.75);circle(c,1.7,-4.6,1.75);circle(c,4.8,-1.5,1.60);c.beginPath();c.ellipse(0,2.4,4.1,3.2,0,0,Math.PI*2);c.fill();break;
    case 'aquarium':c.beginPath();c.ellipse(-1.4,0,4.5,2.9,0,0,Math.PI*2);c.fill();path(c,[[1.4,0],[5.6,-3.4],[5.6,3.4]],true);c.fillStyle=venueColors[type];circle(c,-3.4,-.50,.75);break;
    case 'mall':path(c,[[-4.8,-1.5],[4.8,-1.5],[5.0,5.2],[-5.0,5.2],[-4.8,-1.5]]);c.beginPath();c.arc(0,-1.35,2.55,Math.PI,0);c.stroke();break;
  }
  c.restore();
}

// Keep close entrances individually selectable; the leader always ends at the surveyed door.
export function layoutVenueMarkers(venues,view,options={}){
  const {cx,cz,k,w,h}=view,{radius=9,circular=false,filter='all',player=null}=options;
  const margin=radius+2,limit=Math.min(w,h)/2-margin,candidates=[];
  const project=p=>({x:(p.x-cx)*k+w/2,y:(p.z-cz)*k+h/2});
  const me=player?project(player):null;
  for(const venue of venues){
    if(filter!=='all'&&filter!=='venues'&&venue.type!==filter)continue;
    const {x,y}=project(venue.door);
    if(circular?Math.hypot(x-w/2,y-h/2)>Math.min(w,h)/2-1:x<0||x>w||y<0||y>h)continue;
    candidates.push({venue,ax:x,ay:y});
  }
  const out=[];
  for(const item of candidates){
    const {ax,ay}=item;let best=null,score=Infinity;
    for(let ring=0;ring<=8;ring++){
      const arm=radius+3+ring*(radius*1.35),count=8+ring*4;
      for(let i=0;i<count;i++){
        const angle=-Math.PI/2+i*Math.PI*2/count;
        let x=Math.max(margin,Math.min(w-margin,ax+arm*Math.cos(angle))),y=Math.max(margin,Math.min(h-margin,ay+arm*Math.sin(angle)));
        if(circular){const dx=x-w/2,dy=y-h/2,d=Math.hypot(dx,dy);if(d>limit){x=w/2+dx*limit/d;y=h/2+dy*limit/d}}
        const overlap=out.reduce((p,b)=>p+Math.max(0,radius*2+3-Math.hypot(x-b.x,y-b.y)),0);
        const arrow=me?Math.max(0,radius+7-Math.hypot(x-me.x,y-me.y)):0;
        const cost=(overlap+arrow)*100+Math.hypot(x-ax,y-ay)+i*.017;
        if(cost<score){best={...item,x,y,radius};score=cost}
      }
      if(score<arm+2)break;
    }
    out.push(best);
  }
  return out;
}
export function hitVenue(markers,x,y,pad=3){
  let best=null,distance=Infinity;
  for(const marker of markers){const d=Math.hypot(x-marker.x,y-marker.y);if(d<=marker.radius+pad&&d<distance){distance=d;best=marker.venue}}
  return best;
}
