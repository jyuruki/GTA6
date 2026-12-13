// Radius, draw distance and shadow range in metres. The large cabin
// remains visible from the boulevard. Cup lids and braces drop first.
const reach={
  PatrolDeck:[11,364,150],PatrolHut:[4.61,457,150],
  WatchNumber1:[2.53,53,0],WatchNumber2:[2.53,53,0],WatchNumber3:[2.53,53,0],
  BeachPennant:[1.56,164,42],StartSail:[3.12,211,64],BeachShade:[2.73,169,88],
  SunsetShade:[2.73,169,88],BlueSling:[1.59,78,41],BeachSling:[1.59,78,41],
  SodaChest:[.84,36,24],SprintBuoy:[1.16,118,28],TurnBuoy:[1.49,181,41],SwimFloat:[.24,39,0]
};

export function waveHeight(site,time){
  const k=site.wave;
  return .036*Math.sin(time*2.61+k)+.017*Math.sin(time*4.018-k*.628);
}

export function visitWatch(watch,frame,eye,visible,draw,mode,zoom=1){
  const [x,y,z]=eye,cpu=mode==='canvas',mirror=mode==='mirror',shadow=mode==='sun';
  const max=(cpu?186:mirror?161:shadow?154:457)*zoom;
  if(x<5814-max||x>5972+max||z< -116-max||z>792+max)return;
  const time=frame.reducedMotion?0:frame.simTime??frame.time??0;
  for(const g of watch.groups){
    const first=watch.sites[g.first];
    const house=first.name==='PatrolDeck',course=first.name==='StartSail';
    const bound=g.r+Math.min(max,(house?457:course?211:169)*zoom);
    if(Math.abs(x-g.x)>bound||Math.abs(z-g.z)>bound)continue;
    // Two dry points on the same side of the beach cannot contribute
    // to the water reflection. Keep the offshore markers.
    if(mirror&&!course&&x<g.x-3.5)continue;
    for(let i=g.first;i<g.end;i++){
      const site=watch.sites[i],{name}=site;
      const [r,range,sun]=reach[name];
      const limit=shadow?sun:Math.min(max,range*zoom*(cpu?.586:1));
      const d2=(x-site.x)**2+(y-site.y)**2+(z-site.z)**2;
      if(!limit||d2>limit*limit)continue;
      const height=site.wave!=null&&!frame.reducedMotion?site.y+waveHeight(site,time):site.y;
      if(!visible(site.x,mirror?-1.24-height:height,site.z,r))continue;
      const a=site.sway==null||frame.reducedMotion?site.a:
        site.a+.212+.258*Math.sin(time*Math.PI+site.sway)+.104*Math.sin(time*2.5*Math.PI);
      const distance=d2/(zoom*zoom);
      let level=shadow||mirror?0:
        distance<(cpu?9:17)**2?2:distance<(cpu?22:51)**2?1:0;
      if(name==='PatrolHut'&&distance<(cpu?37:87)**2&&!mirror&&!shadow)level=Math.max(level,1);
      if(name==='SprintBuoy'&&distance<76**2&&!shadow&&!mirror)level=Math.max(level,1);
      draw(name,level,site.x,height,site.z,a,d2);
    }
  }
}

// Beyond the visible stitching, keep the outline and colour of the
// furniture without drawing every rib, tubular cross brace and hinge.
export function simpleSeat(g,name,transform){
  const shade=name==='BeachShade'||name==='SunsetShade';
  if(!shade&&name!=='BeachSling'&&name!=='BlueSling')return false;
  const white='#fff0cb',ink=shade?name==='BeachShade'?'#158b91':'#ec5544':
    name==='BeachSling'?'#c84d65':'#158b91';
  const p=(...a)=>transform?transform(a):a;
  if(shade){
    const point=(j,h,r)=>p(Math.cos(j*Math.PI*.2)*r,h,Math.sin(j*Math.PI*.2)*r);
    const top=p(0,2.453,0);
    for(let j=0;j<10;j++){
      const c=j%2?white:ink,a=point(j,2.105,1.383),b=point(j+1,2.105,1.383);
      g.tri(top,b,a,c);
      g.quad(a,b,point(j+1,1.948,1.361),point(j,1.948,1.361),c);
    }
    for(let j=0;j<10;j+=2){
      g.quad(point(j,-.136,.054),point(j,2.432,.054),
        point(j+2,2.432,.054),point(j+2,-.136,.054),white);
    }
  }else{
    const path=[[-.886,1.014],[-.408,.241],[.307,.312],[.921,.215]];
    for(let j=0;j<3;j++){
      for(let k=0;k<5;k++){
        const u=(k-2.5)*.136;
        g.quad(p(...path[j],u),p(...path[j],u+.136),p(...path[j+1],u+.136),p(...path[j+1],u),k%2?white:ink);
      }
    }
    for(const x of [-.414,.571]){
      g.quad(p(x,-.116,-.274),p(x,-.116,.274),p(x,.269,.274),p(x,.269,-.274),'#165666');
    }
  }
  return true;
}
