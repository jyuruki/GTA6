import {createBasketball} from './basketball.js';
import {createBowling} from './bowling.js';
import {covers} from './lane-finish.js';

const blank=()=>({games:0,wins:0,baskets:0,threes:0,rebounds:0,steals:0,assists:0,blocks:0,
  bowlingGames:0,bowlingBest:0,strikes:0,spares:0});
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function createSports(sites,state,io){
  const venues=sites.filter(p=>['basketball','bowling'].includes(p.kind));
  let current=null,record=blank(),saved=null,kit=null;
  function here(){
    if(!io.available())return null;
    return venues.find(p=>distance(p.point,state.player)<(p.kind==='basketball'?7:3.25))||null;
  }
  function athlete(i){
    const lead=state.protagonist;
    const outfit=typeof kit==='string'?kit:state.outfit();
    if(i===0)return {lead,outfit,id:'home'};
    if(i===1&&current?.kind==='bowling')return {id:'sam',role:'athlete',color:'#157774',portrait:'Emil'};
    if(i===1)return {lead:state.otherProtagonist,outfit:outfit==='away'?'home':'away',id:'rival'};
    return {role:'athlete',id:'pickup-'+i,color:(i===2)===(outfit!=='away')?'#3f8d85':'#ad5354'};
  }
  function finish(result){
    if(current.mode==='practice'){
      io.practice?.(result.score);
    }else if(current.kind==='bowling'){
      record.bowlingGames++;record.strikes+=result.strikes;record.spares+=result.spares;
      record.bowlingBest=Math.max(result.score,record.bowlingBest);
    }else{
      record.games++;record.wins+=Number(result.score>result.opponent);
      record.baskets+=result.twos+result.threes;
      for(const key of ['threes','rebounds','steals','assists','blocks'])record[key]+=result[key];
    }
    saved=null;
    io.sound('reward');io.save();
  }
  function start(mode,checkpoint=null,selection=null){
    const site=here();
    if(current||!site||!['play','pause'].includes(state.status))return false;
    const basket=site.kind==='basketball';
    if(!(basket?['duel','doubles','practice']:['solo','versus']).includes(mode))return false;
    kit=basket?(selection==='home'||selection==='away'?selection:null):
      Number.isInteger(selection)&&covers[selection]?selection:0;
    const api={athlete,finish,sound:io.sound,checkpoint,dye:basket?0:kit};
    current=basket?createBasketball(site,mode,api):createBowling(site,mode,api);
    saved=null;io.enter();io.save();return true;
  }
  function leave(){
    if(!current)return;
    current=null;saved=null;io.exit();io.save();
  }
  function replay(){
    if(!current?.result)return false;
    const mode=current.mode;
    current=null;return start(mode,null,kit);
  }
  function restore(data){
    current=null;record=blank();
    for(const key in record){
      const n=data?.record?.[key];
      if(Number.isSafeInteger(n)&&n>0)record[key]=Math.min(n,key==='bowlingBest'?300:1e7);
    }
    record.wins=Math.min(record.games,record.wins);
    const cp=data?.match;
    saved=cp&&venues.some(s=>s.id===cp.id)?cp:null;
  }
  function snapshot(){
    const match=current&&!current.result?{id:current.site.id,mode:current.mode,kit,data:current.snapshot()}:saved;
    return {record:{...record},match};
  }
  function resume(){
    if(!saved||!saved.data||here()?.id!==saved.id)return false;
    return start(saved.mode,saved.data,saved.kit);
  }
  return {venues,here,start,leave,replay,restore,snapshot,resume,
    get label(){const site=here();return site?site.kind==='basketball'?'Play basketball':'Ten-pin bowling':''},
    get active(){return !!current},get current(){return current},get record(){return {...record}},
    press:key=>current?.press(key),release:key=>current?.release(key),
    tick:(dt,input)=>current?.update(dt,input)};
}
