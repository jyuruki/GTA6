import {installTownLots} from './town-lots.js';
import {walkwayIndex} from './walk-surfaces.js';
import {visibleSurfaces} from './terrain-surfaces.js';
import {layRunway} from './runway-art.js';
import {installAirports} from './flight-art.js';
import {installTransit,reserveTransit} from './transit-sites.js';
import {coastalPalm} from './wilderness-plants.js';
import {buildRecreationSites} from './recreation-sites.js';
import {buildStateStorySites} from './state-story-sites.js';
import {buildFieldSites} from './field-sites.js';
import {installCityFrontages} from './city-frontages.js';
import {installDistrictParking} from './municipal-parking.js';
import {buildVenueSites} from './venue-sites.js';
import {buildOceanHotel} from './ocean-hotel.js';
import {dressHotel} from './beach-frontage.js';
import {installRoadside} from './roadside.js';
import {addRegionalRoads,regionalPlaces} from './regional-highways.js';
import {addTownStreets,townStops} from './state-town-streets.js';
import {prepareStateRoads} from './road-network.js';
import {paintRoadMarkings,paintExitApproach} from './road-markings.js';
import {buildRoadbeds,roadbedHeight,paintRoadShoulders} from './state-roadbed.js';
// The chart’s scale bar is 2 inches per mile at 300 dpi. Geometry is measured in metres.
import {createStateRelief} from './state-relief.js';
import {createStateScenery} from './state-scenery.js';
import {buildWildernessTrails} from './state-trails.js';
import {summits} from './state-mountains.js';
import {buildHarbors} from './state-harbors.js';
import {townStyle,drawTownBuilding,drawRegionalLandmark} from './state-architecture.js';
import {buildBridgeProfiles,deckLift,paintBridge} from './state-bridges.js';
import {northLandContours,northCityContours,northFieldAt} from './state-north-county.js';
import {landContours, cityContours, sandContours, roadChains, supplementalPlaces, mapCoverAt as chartCoverAt} from './state-geography.js';

const metresPerPixel=1609.344/600;
const scaleX=5775/621*metresPerPixel,scaleZ=7900/850*metresPerPixel;
const wx=u=>(u-310)*scaleX,wz=v=>(v-425)*scaleZ;
const chartBounds={minX:wx(21),maxX:wx(600),minZ:wz(21),maxZ:wz(829)};
const mapNorth=-151,mapSouth=829,pixelStep=.5;
const bounds={...chartBounds,minZ:wz(mapNorth)};
const mapWidth=1158,mapHeight=(mapSouth-mapNorth)/pixelStep;
export const stateTerrainCell={width:scaleX*pixelStep,depth:scaleZ*pixelStep};
const mapCoverAt=(u,v)=>northFieldAt(u,v)?'farmland':chartCoverAt(u,v);
const mapColor=['water','grass','city','sand'];
function atlasGrid(u,v){
  // Retain printed A–M references south of the original chart's top row.
  const row=Math.min(12,Math.floor((v-69.4)/64.46)+1),col=1+Math.floor((u-21)/64.46);
  return row<0?'N'+(-row)+'-'+col:String.fromCharCode(65+row)+col;
}
const towns=[
  ['beach','Ocean Beach',534.9,441],['vice','Vice Beach',522,407],['downtown','Downtown Vice City',426,451],
  ['cuba','Little Cuba',405,451],['bayside','Bayside',436,397],['port','Port Vice City',479,477],
  ['airport','Vice City International Airport',345,458],['waxman','Waxman Island',485,451],
  ['penmarch','Penmarch Isle',480,376],['washington','Washington Beach',530,378],
  ['tisha','Tisha-Wocka Flea Market',342,419],['rockridge','Rockridge',393,423],
  ['gellhorn','Port Gellhorn',190,306],['draper','Draper Island',153,250],['wildhog','Wild Hog Airfield',157,324],
  ['capri','Capri',167,451],['sugar','Ambrosia',347,304],['bellville','Bellville',395,340],
  ['waning','Waning Sands',453,280],['millport','Millport',420,199],['grayson','Grayson',239,183],
  ['park','Mount Kalaga National Park',307,205],['bonanza','Bonanza',315,121],['raceway','Ambrosia Raceway Park',346,262],
  ['marsh','Grassrivers',283,560],['watson','Watson Bay',269,599],['hamlet','Hamlet',347,581],
  ['bigpine','Big Pine',249,520],['marina','Key Lento',354,708],['keys','Southwind',193,726],
  ['milezero','Mile Zero Air Station',164,740],['abisso','Abismo Key',279,748],['portline','Tequesta',411,493], ...supplementalPlaces
];

function ribbons(contours,visit) {
  // Intersect all rings together. Even-odd fill preserves inland lakes and lagoon holes.
  const starts=new Map(),ends=new Map(),levels=new Set();
  for(const ring of contours){
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      let ay=ring[j+1],by=ring[i+1],ax=ring[j],bx=ring[i];
      if(ay===by)continue;
      if(ay>by){[ay,by]=[by,ay];[ax,bx]=[bx,ax];}
      const edge={ax,ay,rate:(bx-ax)/(by-ay)};
      if(!starts.has(ay))starts.set(ay,[]);if(!ends.has(by))ends.set(by,[]);
      starts.get(ay).push(edge);ends.get(by).push(edge);levels.add(ay);levels.add(by);
    }
  }
  const active=new Set(),zs=[...levels].sort((a,b)=>a-b);
  for(let i=0;i+1<zs.length;i++){
    const a=zs[i],b=zs[i+1];
    for(const edge of ends.get(a)||[])active.delete(edge);
    for(const edge of starts.get(a)||[])active.add(edge);
    const strips=[...active].map(e=>{const x=e.ax+(a-e.ay)*e.rate;return [x,x+(b-a)*e.rate];})
      .sort((p,q)=>p[0]+p[1]-q[0]-q[1]);
    for(let j=0;j+1<strips.length;j+=2)visit(a/4,b/4,strips[j][0]/4,strips[j][1]/4,strips[j+1][0]/4,strips[j+1][1]/4);
  }
}

function project(p,r) {
  const dx=r.x2-r.x1,dz=r.z2-r.z1;
  const t=Math.max(0,Math.min(1,((p.x-r.x1)*dx+(p.z-r.z1)*dz)/(dx*dx+dz*dz)));
  const x=r.x1+t*dx,z=r.z1+t*dz;
  return {x,z,dist:(x-p.x)**2+(z-p.z)**2};
}

export function buildStateWorld(geometry) {
  const paths=walkwayIndex();
  const g=geometry.quad?{...geometry,pave:paths.add}:{...geometry,pave:paths.add,quad(a,b,c,d,col,mat){geometry.tri(a,b,c,col,mat);geometry.tri(a,c,d,col,mat);}};
  let oceanHotel=null,venueSites=null,wilderness=null,storySites=null;
  const beachFurniture=[],blocks=[],solids=[],roads=[],roadCells=new Map(),buildingCells=new Map();
  const groundRaster=new Uint8Array(mapWidth*mapHeight);
  const cell=100,bin=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  function quad(a,b,c,d,color) {if(g.quad)g.quad(a,b,c,d,color);else{g.tri(a,b,c,color);g.tri(a,c,d,color);}}
  function sheet(x,y,z,w,d,color){
    quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],color);
  }
  if(g.water)g.water(0,-.62,0,26000,32000,'#439da1');else sheet(0,-.62,0,26000,32000,'#439da1');
  const groundLayers=[
    {rings:landContours,id:1,color:'#718865'},{rings:northLandContours,id:1,color:'#718865'},
    {rings:cityContours,id:2,color:'#9ba784'},{rings:northCityContours,id:2,color:'#9ba784'},
    {rings:sandContours,id:3,color:'#efcda1'}
  ];
  // Keep the existing survey raster independent of visual triangulation.
  for(const {rings:contours,id} of groundLayers){
    ribbons(contours,(a,b,l0,l1,r0,r1)=>{
      for(let row=Math.max(0,Math.ceil((a-mapNorth)/pixelStep-.5));row<Math.min(mapHeight,Math.ceil((b-mapNorth)/pixelStep-.5));row++){
        const f=(mapNorth+(row+.5)*pixelStep-a)/(b-a);
        const x0=Math.max(0,Math.ceil(((l0+(l1-l0)*f)-21)/pixelStep-.5));
        const x1=Math.min(mapWidth,Math.ceil(((r0+(r1-r0)*f)-21)/pixelStep-.5));
        if(x1>x0)groundRaster.fill(id,row*mapWidth+x0,row*mapWidth+x1);
      }
    });
  }
  function terrain(x,z){
    const u=Math.floor((x-bounds.minX)/(scaleX*pixelStep)),v=Math.floor((z-bounds.minZ)/(scaleZ*pixelStep));
    return u>=0&&u<mapWidth&&v>=0&&v<mapHeight?mapColor[groundRaster[u+v*mapWidth]]:'water';
  }
  const relief=createStateRelief(chartBounds,scaleX,scaleZ,terrain,g,roadChains);
  const landHeightAt=relief.heightAt;
  const flatLayers=new Map();
  function plot(color,l,t,r,b){
    if(!flatLayers.has(color)){
      const layer={color,rings:[]};
      flatLayers.set(color,layer);groundLayers.push(layer);
    }
    flatLayers.get(color).rings.push([l*4,t*4,l*4,b*4,r*4,b*4,r*4,t*4]);
  }
  // Rectangular farm parcels follow the section-line roads. Leave green
  // headlands and drainage easements visible between neighbouring fields.
  for(let v=-12;v<109;v+=6)for(let u=153;u<378;u+=8){
    const corners=[[u+.3,v+.25],[u+.3,v+5.75],[u+7.7,v+5.75],[u+7.7,v+.25]];
    if(!corners.every(([a,b])=>northFieldAt(a,b)&&terrain(wx(a),wz(b))==='grass'))continue;
    const section=(u-153)/8+(v+12)/6;
    const tint=['#aab17a','#bab279','#aab582','#c3b786'][section%4];
    plot(tint,u+.3,v+.25,u+7.7,v+5.75);
  }
  // Lay coloured forest floor, peat and fields only inside the registered
  // grass footprint, preserving the thin channel and shore boundaries.
  for(let v=125;v<640;v+=4){
    let first=null,previous='';
    for(let u=98;u<=476;u+=4){
      const kind=relief.isMountainAt(wx(u+2),wz(v+2))?'':mapCoverAt(u+2,v+2);
      const cover=kind&&[[-2,-2],[2,-2],[-2,2],[2,2],[0,0]].every(([a,b])=>terrain(wx(u+2+a),wz(v+2+b))==='grass')?kind:'';
      if(cover!==previous||u>=474){
        if(first!==null){
          const color=previous==='forest'?'#647d58':previous==='marsh'?'#7a9272':v%12===1?'#c6b782':'#bcad7d';
          relief.drape([[wx(first),-.014,wz(v)],[wx(first),-.014,wz(v+4)],[wx(u),-.014,wz(v+4)],[wx(u),-.014,wz(v)]],color,landHeightAt,()=>plot(color,first,v,u,v+4));
        }
        first=cover?u:null;previous=cover;
      }
    }
  }
  visibleSurfaces(groundLayers,({color},a,b,l0,l1,r0,r1)=>{
    const lo=[wx(l0),-.038,wz(a)],li=[wx(l1),-.038,wz(b)];
    const hi=[wx(r1),-.038,wz(b)],ho=[wx(r0),-.038,wz(a)];
    if(r0-l0<1e-8)g.tri(lo,li,hi,color);
    else if(r1-l1<1e-8)g.tri(lo,hi,ho,color);
    else quad(lo,li,hi,ho,color);
  });
  function occupy(grid,v,minX,minZ,maxX,maxZ){
    for(let x=Math.floor(minX/cell);x<=Math.floor(maxX/cell);x++){
      for(let z=Math.floor(minZ/cell);z<=Math.floor(maxZ/cell);z++){
        const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(v);
      }
    }
  }
  const nearbyRoad=(x,z,margin=0)=>(roadCells.get(bin(x,z))||[]).find(r=>project({x,z},r).dist<=(r.w/2+margin)**2);
  function heightAt(x,z){
    const base=landHeightAt(x,z);
    let top=base;
    for(const r of roadCells.get(bin(x,z))||[]){
      if(!r.bed&&!r.deck)continue;
      const dist=project({x,z},r).dist;
      if(r.deck&&dist<=(r.w/2+1.2)**2)top=Math.max(top,base+deckLift(r,x,z));
      if(r.bed&&dist<=(r.bed.radius+4.8)**2)top=Math.max(top,roadbedHeight(r,x,z,base));
    }
    return top;
  }
  const ground=(x,z)=>terrain(x,z)!=='water'||nearbyRoad(x,z)||wilderness?.support(x,z)>-Infinity||harbors.support(x,z)>0||oceanHotel?.pierHeight(x,z)>0?'land':'water';
  function surface(x,z){
    if(nearbyRoad(x,z)||storySites?.reserved(x,z)||airstripAt(x,z,0)||oceanHotel?.pavement(x,z)||venueSites?.reserved(x,z))return 'paved';
    if(wilderness?.near(x,z)||harbors.onPierPath(x,z))return 'dirt';
    const cover=terrain(x,z);
    if(z>=beachZ0&&z<=beachZ1&&x>spawn.x-100&&x<spawn.x+350){
      const p=beachPoint(z),east=p?(x-p.x)*Math.cos(p.a):Infinity;
      if(p&&((east>=-p.half-7.6&&east<=p.half+5.5)||(east>=30&&east<=35)))return 'paved';
      if(east>35&&cover!=='water')return 'sand';
    }
    return cover==='city'?'grass':cover;
  }
  function paintRoad(r,offset,width,y,color,extension=0){
    const length=r.lengthMetres,dx=(r.x2-r.x1)/length,dz=(r.z2-r.z1)/length;
    const point=(x,z,side,end)=>[x-dz*(offset+side*width/2)+end*dx*extension,y,z+dx*(offset+side*width/2)+end*dz*extension];
    const sample=r.bed?.points||r.deck||[{x:r.x1,z:r.z1},{x:r.x2,z:r.z2}];
    const surfaceHeight=r.deck?(x,z)=>landHeightAt(x,z)+deckLift(r,x,z):landHeightAt;
    for(let i=1;i<sample.length;i++){
      const a=sample[i-1],b=sample[i];
      const corners=[point(a.x,a.z,1,-1),point(b.x,b.z,1,1),point(b.x,b.z,-1,1),point(a.x,a.z,-1,-1)];
      if(r.bed){
        for(const v of corners)v[1]+=heightAt(v[0],v[2]);
        const tri=g.terrainTri||g.tri;
        tri(corners[0],corners[1],corners[2],color);tri(corners[0],corners[2],corners[3],color);
      }else relief.drape(corners,color,surfaceHeight);
    }
  }
  for(const [rank,...coords] of roadChains){
    for(let i=2;i<coords.length;i+=2){
      const x1=wx(coords[i-2]/80),z1=wz(coords[i-1]/80),x2=wx(coords[i]/80),z2=wz(coords[i+1]/80);
      const type=['urban','regional','route','highway'][rank+1];
      roads.push({x1,z1,x2,z2,type,rank});
    }
  }
  addRegionalRoads(roads,wx,wz);
  addTownStreets(roads,wx,wz);
  const {joints,interchanges}=prepareStateRoads(roads);
  for(const r of roads){
    const pad=r.w/2+49;
    occupy(roadCells,r,Math.min(r.x1,r.x2)-pad,Math.min(r.z1,r.z2)-pad,Math.max(r.x1,r.x2)+pad,Math.max(r.z1,r.z2)+pad);
  }
  const bridgeSections=buildBridgeProfiles(roads,terrain),piers=new Set();
  buildRoadbeds(roads,landHeightAt);
  for(const road of roads){
    if(road.bed)paintRoadShoulders(g,road,landHeightAt);
    const {w}=road;
    paintRoad(road,0,w+1.8,.005,'#a89e84');paintRoad(road,0,w,.035,'#545767');
    paintBridge(g,road,solids,landHeightAt,piers);
  }
  // A short evenly sided junction patch connects lane surfaces at road bends.
  for(const j of joints.values()){
    if(j.count<2)continue;
    const rad=j.w/2+.05;
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
      relief.drape([[j.x,.056,j.z],[j.x+Math.cos(b)*rad,.056,j.z+Math.sin(b)*rad],[j.x+Math.cos(a)*rad,.056,j.z+Math.sin(a)*rad]],'#565967',heightAt);
    }
  }
  for(const r of roads)paintRoadMarkings(g,r,heightAt);
  for(const j of interchanges)paintExitApproach(g,j,heightAt);
  // Established destinations retain their surveyed approaches on the original network.
  const chartRoads=roads.filter(r=>!r.streetDistrict&&!r.regionalId);
  const places=[...towns,...regionalPlaces,...townStops].map(([id,name,u,v],i)=>{
    const target={x:wx(u),z:wz(v)};
    let best=null,edge;
    for(const r of i<towns.length?chartRoads:roads){const q=project(target,r);if(!best||q.dist<best.dist){best=q;edge=r;}}
    return {id,name,northCounty:i>=towns.length&&v<100,x:best.x,z:best.z,a:Math.atan2(edge.x2-edge.x1,edge.z1-edge.z2),grid:atlasGrid(u,v)};
  });
  wilderness=buildWildernessTrails({wx,wz,terrain,landHeightAt,roadHeight:heightAt,nearbyRoad,solids});
  for(const trail of wilderness.trails){
    const {road}=trail,u=road.x/scaleX+310,v=road.z/scaleZ+425;
    places.push({...road,id:trail.id,name:trail.name,grid:atlasGrid(u,v)});
  }
  const peaks=summits.map(({id,name,u,v})=>{const x=wx(u),z=wz(v);return {id,name,x,z,y:landHeightAt(x,z)};});
  const harbors=buildHarbors(g,{places,terrain,nearbyRoad,landHeightAt,blocks,solids});
  const origin=places.find(p=>p.id==='beach');
  const spawn={x:origin.x+Math.cos(origin.a)*2,z:origin.z+Math.sin(origin.a)*2,a:origin.a};
  // Original scenery around charted roads. Only place a structure if its entire footprint fits off the carriageway.
  let seed=312468;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=choices=>choices[Math.floor(random()*choices.length)];
  const runwayDefs=[
    [149,741,182,705,31],[162,697,176,740,25],
    [310,463,377,463,42],[313,474,376,512,39],[327,475,380,507,29]
  ];
  const runways=runwayDefs.map(([a,b,c,d,width])=>({x1:wx(a),z1:wz(b),x2:wx(c),z2:wz(d),w:width}));
  function airstripAt(x,z,margin){
    return runways.some(r=>x>=Math.min(r.x1,r.x2)-r.w/2-margin&&x<=Math.max(r.x1,r.x2)+r.w/2+margin&&z>=Math.min(r.z1,r.z2)-r.w/2-margin&&z<=Math.max(r.z1,r.z2)+r.w/2+margin&&project({x,z},r).dist<=(r.w/2+margin)**2);
  }
  runways.forEach((r,i)=>layRunway(g,r,terrain,i));
  // Reserve campuses before placing town buildings and trees.
  venueSites=buildVenueSites(g,blocks,solids,nearbyRoad);
  storySites=buildStateStorySites(g,blocks,places,(x,z)=>atlasGrid(x/scaleX+310,z/scaleZ+425));
  function clearSite(x,z,radius){
    if(storySites.reserved(x,z,radius)||wilderness.near(x,z,radius+2)||venueSites?.reserved(x,z,radius)||oceanHotel?.reserved(x,z,radius)||harbors.keyLento?.isReserved(x,z,radius)||harbors.support(x,z)>0||harbors.onPierPath(x,z,radius)||airstripAt(x,z,radius)||terrain(x,z)==='water'||nearbyRoad(x,z,radius+1.5))return false;
    const corners=[[1,0],[-1,0],[0,1],[0,-1]];
    if(corners.some(([dx,dz])=>terrain(x+dx*radius,z+dz*radius)==='water'))return false;
    return !(buildingCells.get(bin(x,z))||[]).some(b=>(x-b.x)**2+(z-b.z)**2<(b.r+radius+3)**2);
  }
  function markSite(x,z,r){
    const pad=r+39;occupy(buildingCells,{x,z,r},x-pad,z-pad,x+pad,z+pad);
  }
  const plots=[];
  function building(x,z,w,d,h,a,curb,access){
    const district=townStyle(x/scaleX+310,z/scaleZ+425);
    if(district==='airfield'){w=Math.max(13,w);d=Math.max(15,d);h=Math.min(7,Math.max(4.5,h));}
    const radius=Math.hypot(w,d)/2;
    if(!clearSite(x,z,radius))return;
    const variant=Math.floor(random()*15),baseY=landHeightAt(x,z);
    if(district==='keys'||district==='marsh')h=Math.min(h,5.6);
    if(district==='gellhorn'||district==='ambrosia')h=Math.min(h,11.8);
    const skirt=baseY?Math.max(0,...[[-1,-1],[-1,1],[1,-1],[1,1]].map(([i,j])=>baseY-landHeightAt(x+i*radius,z+j*radius))):0;
    const house={x,z,w,d,h,baseY,skirt,a,district,variant};
    markSite(x,z,radius);blocks.push({...house,h:h+(district==='keys'||district==='marsh'?3.4:1.4)});
    if(district==='airfield'){
      const co=Math.cos(a),si=Math.sin(a);
      const q=(u,t)=>[x+u*co-t*si,-.015,z+u*si+t*co];
      quad(q(-w*.63,-d*.58),q(-w*.63,d*.78),q(w*.63,d*.78),q(w*.63,-d*.58),'#b2b0a3');
    }
    drawTownBuilding(g,house);
    plots.push({...house,curb,access});
  }
  // Street trees use the same plant batches as the parks. Keep their
  // surveyed collision circles in the world even while their tile is cold.
  const planted=new Map();
  function plant(t){
    const id=Math.floor(t.x/192)+','+Math.floor(t.z/192);
    if(!planted.has(id))planted.set(id,[]);
    planted.get(id).push(t);
    return true;
  }
  function streetTree(x,z,h,kind,phase,r){
    const baseY=landHeightAt(x,z);
    plant({x,z,h,baseY,r,phase,kind,variant:Math.abs(Math.round(x+z))%4});
    solids.push({x,z,r,h,baseY});
  }
  function tree(x,z,palm){
    if(!clearSite(x,z,2.6))return;
    markSite(x,z,2.6);
    streetTree(x,z,4+random()*5.4,palm?'palm':'hardwood',x*.378+z*.582,.26);
  }
  // Build Ocean Beach along the surveyed boulevard alignment. The chart places
  // the strand roughly 200 metres beyond the roadway at this point.
  const beachZ0=spawn.z-520,beachZ1=spawn.z+390;
  const boulevard=roads.filter(r=>r.type==='regional'&&Math.min(r.x1,r.x2)>spawn.x-20
    &&Math.max(r.x1,r.x2)<spawn.x+80&&Math.min(r.z1,r.z2)<beachZ1&&Math.max(r.z1,r.z2)>beachZ0);
  for(const r of boulevard)r.streetName='Ocean Beach Boulevard';
  function beachPoint(z,east=0){
    const r=boulevard.find(e=>z>=Math.min(e.z1,e.z2)-.001&&z<=Math.max(e.z1,e.z2)+.001);
    if(!r)return null;
    const f=(z-r.z1)/(r.z2-r.z1),slope=(r.x2-r.x1)/(r.z2-r.z1);
    const a=-Math.atan(slope);
    const offset=typeof east==='function'?east(r):east;
    return {x:r.x1+(r.x2-r.x1)*f+offset*Math.cos(a),z:z+offset*Math.sin(a),a,half:r.w/2,road:r};
  }
  function strip(z0,z1,o1,o2,height,c){
    const a=beachPoint(z0,o1),b=beachPoint(z1,o1),c1=beachPoint(z1,o2),d=beachPoint(z0,o2);
    if(a&&b&&c1&&d){
      const q=[[a.x,height,a.z],[b.x,height,b.z],[c1.x,height,c1.z],[d.x,height,d.z]];
      quad(...q,c);
      if(height>0)paths.add(...q);
    }
  }
  function shoreWidth(z){
    const p=beachPoint(z);if(!p)return 0;
    let east=52;
    while(east<320){
      const q=beachPoint(z,east+3);
      if(terrain(q.x,q.z)==='water')break;
      east+=3;
    }
    return east;
  }
  const hotelFrontages=[];
  const frontageColors=[
    ['#f1c5ad','#77b9af','#416d81'],['#eaa3aa','#f9ddbb','#537980'],
    ['#acd2c6','#f3c08d','#507883'],['#c1bed3','#f6d7ba','#67678a'],['#efc398','#92c8b2','#4d7081']
  ];
  const glyph={
    A:['010','101','111','101','101'],C:['111','100','100','100','111'],L:['100','100','100','100','111'],
    M:['10001','11011','10101','10001','10001'],N:['1001','1101','1011','1001','1001'],
    O:['010','101','101','101','010'],P:['110','101','110','100','100'],R:['110','101','110','101','101'],
    S:['111','100','111','001','111'],U:['101','101','101','101','111'],F:['111','100','110','100','100']
  };
  // Frontage follows the local heading, so window ribbons, awnings, signs and physics rotate together.
  function hotel(z,idx){
    const [shell,trim,glass]=frontageColors[idx%frontageColors.length],w=10.5+idx%3,d=17.3+idx%4*1.6,h=6.8+(idx*7%5)*2.9;
    const p=beachPoint(z,r=>-(r.w/2+8+w/2)),rad=Math.hypot(w,d)/2;
    if(!p||!clearSite(p.x,p.z,rad))return;
    markSite(p.x,p.z,rad);blocks.push({x:p.x,z:p.z,w,d,h:h+1.3,a:p.a});
    const co=Math.cos(p.a),si=Math.sin(p.a);
    const box=(u,y,v,sx,sy,sz,c,mat=0)=>g.box(p.x+u*co-v*si,y,p.z+u*si+v*co,sx,sy,sz,c,p.a,mat);
    box(0,h/2,0,w,h,d,shell);
    box(0,h+.15,0,w+.6,.30,d+.5,trim);
    box(-.55,h+.7,0,w*.74,1.1,d*.76,shell);
    for(let y=2.2;y<h-.45;y+=3.05){
      box(w/2+.06,y,0,.13,1.29,d*.82,glass,2);
      for(const v of [-d*.26,-d*.07,d*.19,d*.34])box(w/2+.15,y,v,.16,1.44,.19,shell);
      box(w/2+.34,y-.80,0,.69,.17,d*.89,trim);
      for(const side of [-1,1]){
        box(0,y,side*(d/2+.04),w*.72,1.14,.12,glass,2);
        box(0,y-.62,side*(d/2+.16),w*.78,.11,.38,trim);
        box(0,y+.65,side*(d/2+.13),w*.77,.13,.32,'#e5dac4');
        for(const u of [-.24,-.12,0,.12,.24])box(w*u,y,side*(d/2+.119),.067,1.15,.078,'#b8cbc6');
      }
      // Slim balcony rails and cantilevered slabs cast real afternoon shadows.
      if(y>4){
        box(w/2+.69,y-.71,0,1.38,.135,d*.87,'#e7dcca');
        box(w/2+1.34,y+.2,0,.09,.084,d*.875,trim);
        for(let v=-.42*d;v<.43*d;v+=1.34)box(w/2+1.34,y-.24,v,.064,.88,.064,'#ded6c4');
      }
    }
    box(w/2+.61,h*.51,d*.27,.86,h*1.08,.83,trim);box(w/2+1.08,h*.56,d*.27,.1,h*.99,.23,'#ffdfae',4);
    box(w/2+.09,1.18,.04,.19,2.28,1.45,'#364b5d');
    box(w/2+1.25,2.92,0,2.8,.29,d*.62,trim);
    const sidewalkPoint=(u,v)=>({x:p.x+u*co-v*si,z:p.z+u*si+v*co,a:p.a});
    dressHotel(idx,w,d,box,sidewalkPoint,solids,hotelFrontages);
    const name=['PALM','SURF','LUNA','CORAL','SOL'][idx%5],px=.205;
    const letters=Array.from(name,k=>glyph[k]),length=(letters.reduce((s,v)=>s+v[0].length+1,0)-1)*px;
    box(w/2+1.0,4.17,-d*.19,.36,1.55,length+.85,'#585a68');
    let left=-length/2;
    for(const letter of letters){
      for(let row=0;row<letter.length;row++)for(let column=0;column<letter[row].length;column++){
        if(letter[row][column]==='1')box(w/2+1.21,4.17+(2-row)*px,-d*.19-left-column*px,.05,.17,.17,'#ffe5be',4);
      }
      left+=(letter[0].length+1)*px;
    }
  }
  const palmAt=(z,offset)=>{
    const p=beachPoint(z,offset);if(!p||!clearSite(p.x,p.z,.65))return;
    const h=7.6+random()*2.5;
    markSite(p.x,p.z,.65);
    streetTree(p.x,p.z,h,'palm',random()*6,.25);
  };
  // At side-street mouths the crossing road owns the pavement. Continue
  // the sidewalk on the far side, including where the boulevard changes width.
  const out=(side,extra)=>r=>side*(r.w/2+extra);
  function openFrontage(z,offset){
    const p=beachPoint(z,offset);
    if(!p)return false;
    const parallel=p.road;
    return !(roadCells.get(bin(p.x,p.z))||[]).some(r=>{
      if(r===parallel)return false;
      const crossing=Math.abs((r.x2-r.x1)*(parallel.z2-parallel.z1)-(r.z2-r.z1)*(parallel.x2-parallel.x1));
      return crossing>.18*r.lengthMetres*parallel.lengthMetres && project(p,r).dist<(r.w/2+.65)**2;
    });
  }
  for(let z=beachZ0;z<beachZ1;z+=6){
    const end=Math.min(z+6,beachZ1),mid=(z+end)*.5;
    if(!beachPoint(z)||!beachPoint(end))continue;
    for(const side of [-1,1]){
      if(!openFrontage(mid,out(side,1.8)))continue;
      strip(z,end,out(side,.10),out(side,side<0?7.6:5.5),.045,'#bcada5');
      strip(z,end,out(side,.10),out(side,.43),.056,'#e5cdba');
      strip(z,z+.08,out(side,.43),out(side,side<0?7.6:5.5),.058,'#978b85');
    }
    if(openFrontage(mid,21))strip(z,end,out(1,5.5),30,-.010,'#8ba480');
    if(openFrontage(mid,32.5))strip(z,end,30,35,.007,'#cfba9d');
    const a=beachPoint(z,35),b=beachPoint(end,35),c=beachPoint(end,shoreWidth(end)),d=beachPoint(z,shoreWidth(z));
    quad([a.x,-.013,a.z],[b.x,-.013,b.z],[c.x,-.013,c.z],[d.x,-.013,d.z],'#efcda1');
  }
  // The existing PALM hotel faces Ocean Beach Boulevard. Its motor court and the
  // ferry terminal share southbound access, while beach access reaches real water.
  const hotelRoad=beachPoint(spawn.z+12),ferryRoad=beachPoint(spawn.z+505);
  if(hotelRoad&&ferryRoad){
    oceanHotel=buildOceanHotel({...g,plant},{hotel:hotelRoad,ferry:ferryRoad,blocks,solids,terrain});
    places.push({...oceanHotel.road,id:'oceanhotel',name:'Palm Court Hotel · Ocean Beach',grid:origin.grid},
      {...oceanHotel.ferryRoad,id:'pelicanpier',name:'Pelican Pier · Ferry terminal',grid:origin.grid});
  }
  for(let z=beachZ0+12,i=0;z<beachZ1-10;z+=26,i++){
    hotel(z,i);palmAt(z+1,out(1,2.6));if(i%2===0)palmAt(z+7,23.5);
    const lamp=beachPoint(z+9,out(1,3.05));
    if(i%2===0&&lamp&&clearSite(lamp.x,lamp.z,.32)){
      markSite(lamp.x,lamp.z,.32);
      const solid={x:lamp.x,z:lamp.z,r:.14,h:5.6};solids.push(solid);
      beachFurniture.push({item:{kind:'beachLamp',x:lamp.x,z:lamp.z,h:5.5},solid});
    }
    if(i%3===1){
      const p=beachPoint(z+9,28.2);
      if(p&&clearSite(p.x,p.z,1.3)){
        markSite(p.x,p.z,1.3);
        const solid={x:p.x,z:p.z,w:.61,d:2.0,a:p.a,h:.89};solids.push(solid);
        beachFurniture.push({item:{kind:'bench',x:p.x,z:p.z,a:p.a},solid});
      }
    }
    if(i%2===0){
      const sun=beachPoint(z+4,39+i%4*3);if(!sun)continue;
      const {x,z:sz}=sun;solids.push({x,z:sz,r:.075,h:2.62});
      g.cyl(x,1.28,sz,.06,.05,2.56,'#aea18a',5);
      const top=[x,2.75,sz],shade=i%4===0?'#ed9b84':'#7bb8b0';
      for(let k=0;k<8;k++){const a=k*Math.PI/4,b=(k+1)*Math.PI/4;g.tri(top,[x+1.92*Math.cos(b),2.1,sz+1.92*Math.sin(b)],[x+1.92*Math.cos(a),2.1,sz+1.92*Math.sin(a)],k%2?shade:'#f4dcc2');}
    }
  }
  const scales=places.find(p=>p.id==='canescales');
  if(scales){
    const {x,z}=scales,y=heightAt(x,z);
    // An embedded weighbridge leaves the Scale House Lane through passage open.
    sheet(x,y+.097,z,3.65,21,'#929a94');
    for(const t of [-9,-3,3,9])sheet(x,y+.106,z+t,3.6,.13,'#666f70');
    for(const u of [-1.87,1.87])sheet(x+u,y+.102,z,.14,21.2,'#d8bb62');
    const booth={x:x+10,z,w:4.2,d:6.0,h:3.05,a:0,baseY:y};
    markSite(booth.x,booth.z,4);blocks.push(booth);
    g.box(booth.x,y+1.45,z,4.2,2.9,6,'#c7bf9c');
    g.box(booth.x-2.12,y+1.75,z,.08,1.05,3.62,'#597b7d',0,2);
    g.box(booth.x,y+2.99,z,4.6,.2,6.4,'#7c9185');
  }
  const landmarks=[];
  for(const [id,type,radius,h] of [
    ['gellhornquay','gantry',12,17.5],['sugar','mill',10,15],['park','lookout',6,14.5],
    ['northlook','lookout',6,14.5],['marina','lighthouse',6,15.6],['milezeroapron','air',5.5,15.7],
    ['airportservice','air',5.5,15.7],['marsh','market',8.5,10],['capri','market',8.5,10],
    ['draper','gantry',12,17.5],['cypressreserve','lookout',6,14.5],['packinghouse','packing',13,6.5]
  ]){
    const p=places.find(place=>place.id===id);if(!p)continue;
    let site;
    for(const distance of [38,48,62,76,92,112,144,195,25]){
      for(let i=0;i<16;i++){
        const a=p.a-Math.PI/2+(i%2===0?1:-1)*Math.ceil(i/2)*Math.PI/8;
        const x=p.x+Math.cos(a)*distance,z=p.z+Math.sin(a)*distance;
        if(clearSite(x,z,radius)){site={x,z,a:p.a,baseY:landHeightAt(x,z)};break;}
      }
      if(site)break;
    }
    if(!site)continue;
    markSite(site.x,site.z,radius);landmarks.push({id,type,...site});
    // The open transfer crane and watchtower have four individual load-bearing posts.
    if(type==='gantry'||type==='lookout'){
      const co=Math.cos(site.a),si=Math.sin(site.a);
      for(const x of [-1,1])for(const z of [-1,1]){
        const u=x*(type==='gantry'?6:2.7),t=z*(type==='gantry'?4:2.7);
        solids.push({x:site.x+u*co-t*si,z:site.z+u*si+t*co,r:type==='gantry'?.55:.33,h,baseY:site.baseY});
      }
    }else blocks.push({...site,w:radius*1.38,d:radius*1.2,h});
    drawRegionalLandmark(g,site,type);
  }
  // A named settlement should have a developed street at the point of arrival.
  // Keep infill local to these hubs, with both elevations and signs aligned to
  // the actual street bearing. Leave mainland-to-island water spans completely clear.
  for(const id of ['gellhornquay','gellhorn','sugar','ambrosialake','waning','millport','grayson',
    'capri','bellvillecenter','hamlet','draper','keyquay','marina','milezeroapron','airportservice']){
    const p=places.find(q=>q.id===id);if(!p)continue;
    for(const r of roads){
      if(project(p,r).dist>205**2)continue;
      const len=r.lengthMetres,ux=(r.x2-r.x1)/len,uz=(r.z2-r.z1)/len;
      for(let t=9;t<len;t+=28){
        const cx=r.x1+ux*t,cz=r.z1+uz*t;
        if((cx-p.x)**2+(cz-p.z)**2>205**2)continue;
        for(const side of [-1,1]){
          const w=6.8+random()*9,d=7.5+random()*9,h=3.7+random()*(id==='sugar'||id.startsWith('gellhorn')?6:id==='capri'||id==='waning'?12:4);
          const offset=side*(r.w/2+9.2+random()*8),x=cx-uz*offset,z=cz+ux*offset;
          building(x,z,w,d,h,Math.atan2(-ux,uz)+(side>0?Math.PI:0),Math.abs(offset)-r.w/2,r.roadClass!=='freeway'&&!r.deck);
        }
      }
    }
  }
  for(const r of roads){
    const dx=r.x2-r.x1,dz=r.z2-r.z1,len=Math.hypot(dx,dz);if(len<12)continue;
    const ux=dx/len,uz=dz/len;
    for(let t=9+random()*61;t<len;t+=65+random()*92){
      const cx=r.x1+ux*t,cz=r.z1+uz*t;
      for(const side of [-1,1]){
        const off=r.w/2+10+random()*21,x=cx-uz*off*side,z=cz+ux*off*side;
        const entry=cz>=beachZ0&&cz<=beachZ1?beachPoint(cz):null;
        if(entry&&x>entry.x-31&&x<entry.x+160)continue;
        const town=terrain(x,z)==='city',beach=x>wx(492)&&z>wz(345)&&z<wz(475);
        const center=x>wx(396)&&x<wx(449)&&z>wz(397)&&z<wz(468);
        if((town&&random()<.7)||random()<.047){
          const w=8+random()*13,d=8+random()*14,h=center?13+random()*65:town?4+random()*(beach?25:12):3+random()*3;
          building(x,z,w,d,h,Math.atan2(-ux,uz)+(side>0?Math.PI:0),off-r.w/2,r.roadClass!=='freeway'&&!r.deck);
        }else if(random()<(town?.30:.22))tree(x,z,beach||z>wz(430));
      }
    }
  }
  for(const venue of venueSites.venues){
    const entry={...venue.road,id:venue.id,name:venue.name,grid:venue.grid},original=places.find(p=>p.id===venue.id);
    if(original)Object.assign(original,entry);else places.push(entry);
  }
  const fieldPlaces=buildFieldSites(g,{places,roads,blocks,solids,obstacles:[...blocks,...solids],terrain,landHeightAt,markSite,clearSite,
    grid:(x,z)=>atlasGrid(x/scaleX+310,z/scaleZ+425)});
  const recreation=buildRecreationSites(g,{places,roads,solids,lights:venueSites.lights,obstacles:[...blocks,...solids],terrain,landHeightAt,markSite,clearSite,docks:harbors.docks});
  const railTracks=reserveTransit(markSite);
  const scenery=createStateScenery({terrain,landHeightAt,clearSite,scaleX,scaleZ,mapCoverAt});
  const drawSceneryTile=(mesh,i,j,lod)=>{
    scenery.drawSceneryTile(mesh,i,j,lod);
    wilderness.draw(mesh,i,j,lod);
    for(const t of planted.get(i+','+j)||[]){
      if(t.kind!=='palm')scenery.crown(mesh,t,lod);
      else if(!mesh.plant?.(t)){
        if(lod)scenery.crown(mesh,{...t,kind:'sabal'},lod);
        else{
          const raised=p=>[p[0],p[1]+t.baseY,p[2]];
          coastalPalm({
            tri:(a,b,c,...rest)=>mesh.tri(raised(a),raised(b),raised(c),...rest),
            quad:(a,b,c,d,...rest)=>mesh.quad(raised(a),raised(b),raised(c),raised(d),...rest)
          },t.x,t.z,t.h,t.phase);
        }
      }
    }
  };
  function coverAt(x,z){
    const base=terrain(x,z);if(base!=='grass')return base;
    const mapped=mapCoverAt(x/scaleX+310,z/scaleZ+425);if(mapped)return mapped;
    const habitat=scenery.habitat(x,z);
    return habitat==='pine'?'forest':habitat==='cypress'||habitat==='mangrove'?'marsh':base;
  }
  for(const j of interchanges){
    if(!['viceexit','gellhornexit','keysexit'].includes(j.id))continue;
    const base=places.reduce((a,b)=>Math.hypot(a.x-j.x,a.z-j.z)<Math.hypot(b.x-j.x,b.z-j.z)?a:b);
    places.push({...j.approach,id:j.id,name:j.name+' · Exit '+j.number+' approach',a:j.guide.a,grid:base.grid});
  }
  const stateWorld=installRoadside(g,{kind:'state',hiddenFrom:relief.hiddenFrom,coastMask:{data:groundRaster,width:mapWidth,height:mapHeight},beachFurniture,storyDoors:storySites.doors,transferBay:storySites.transferBay,
    tackleBay:venueSites.venues.find(site=>site.id==='tackle').serviceBay,venues:venueSites.venues,fieldSites:fieldPlaces.sites,recreationSites:recreation.sites,
    venueReserved:(x,z,r)=>storySites.reserved(x,z,r)||venueSites.reserved(x,z,r)||fieldPlaces.reserved(x,z,r)||recreation.reserved(x,z,r),
    venuePeopleAt:(t,p)=>venueSites.peopleAt(t,p).concat(fieldPlaces.peopleAt(t,p)),hotelFrontages,bounds,interchanges,roads,blocks,solids,places,spawn,terrain:coverAt,surface,ground,heightAt:(x,z)=>Math.max(heightAt(x,z),wilderness.support(x,z),harbors.support(x,z),oceanHotel?.pierHeight(x,z)||0),landHeightAt,
    trails:wilderness.trails,trailAt:wilderness.at,trailProgress:wilderness.progress,peaks,
    sceneryTileSize:scenery.sceneryTileSize,drawSceneryTile,visitScenerySolids:scenery.visitScenerySolids,
    bridgeSections,runways,landmarks,docks:harbors.docks,onPierPath:harbors.onPierPath,keyLento:harbors.keyLento,oceanHotel,siteLights:[...storySites.lights,...venueSites.lights,...(harbors.keyLento?.lights||[]),...(oceanHotel?.lights||[])]});

  stateWorld.walkHeightAt=(x,z)=>paths.height(x,z,stateWorld.heightAt(x,z));
  installDistrictParking(g,stateWorld);
  installCityFrontages(stateWorld,(x,z,r)=>{
    if(wilderness.near(x,z,r)||airstripAt(x,z,r)||harbors.support(x,z)>0||harbors.onPierPath(x,z,r))return true;
    const beach=z>=beachZ0-r&&z<=beachZ1+r&&beachPoint(z);
    return beach&&x+r>beach.x-beach.half&&x-r<beach.x+185;
  },markSite);
  installAirports({...g,plant},stateWorld);
  installTransit(g,stateWorld,railTracks);
  installTownLots(stateWorld,plots,{pave:paths.add,nearbyRoad,clearSite,markSite,streetTree});
  return stateWorld;
}
