import {supperStories} from './supper-stories.js';
import {exposureStories} from './exposure-stories.js';

const viceStories = [
  {title:'Spare Keys', kind:'Original episode',reward:300,
    intro:[['Lucia','I told my mother we had a place before I asked you if we had a place.'],['Jason','We do. Upstairs at Bayside. Sol says to pick up the keys at the club.']],
    steps:[
      {id:'hearts',mode:'drive',text:'Drive to the Jack of Hearts club.'},
      {id:'hearts',room:'club',mode:'foot',text:'Park, get out, and meet Sol inside the club.',label:'Meet Sol',talk:[['Sol','Cleo, these two are taking the place above the old supper club.'],['Cleo','I left the keys on the kitchen counter. If you work out what the little one opens, call me.']]},
      {id:'bayside',mode:'park',text:'Drive to Bayside Apartments and stop in the marker.'},
      {id:'bayside',room:'apartment',mode:'foot',text:'Get out and pick up the keys on the apartment counter.',label:'Take keys'}],
    outro:[['Lucia','Look. Two keys, one lock. Somebody scratched a tiny chair into the brass.']]},
  {title:'Night Freight',kind:'Original episode',reward:700,
    intro:[['Rafe','Mara, I just watched my own van go by. I’m on the beach, in dress shoes.'],['Jason','Hang on, Rafe. We can see you from the boulevard.']],
    steps:[
      {id:'beach',mode:'park',text:'Pick up Rafe on Vice Beach. Stop in the marker.',talk:[['Rafe','The buyer reported it missing before my check cleared. The van is at Rialto. The paperwork is downtown.']]},
      {id:'rialto',mode:'pursuit',text:'Take Rafe to the Rialto transfer lot.',heat:2},
      {id:'rialto',mode:'van',text:'Get out, walk to the marked van, and board it.',label:'Board van'},
      {id:'downtown',mode:'park',requires:'van',text:'Bring the transfer van downtown and stop for the payout.'}],
    outro:[['Rafe','All square. The van’s yours for tonight. Leave those empty film cans in the back. They go to Alma at the station.']]},
  {title:'Dead Air',kind:'Original episode',reward:520,
    intro:[['Lucia','A station in Little Cuba lost its signal right before tonight’s set.'],['Jason','I know where they keep their spare radio.']],
    steps:[
      {id:'cuba',mode:'foot',name:'Alma',text:'Meet the radio host on foot in Little Cuba.',label:'Meet host',talk:[['Alma','Bring me the portable receiver from the terminal. I’ll save you a dedication.']]},
      {id:'airport',mode:'foot',text:'Drive to the airport, get out, and collect the receiver.',label:'Take receiver'},
      {id:'cuba',mode:'park',text:'Return the receiver to Little Cuba.'}],
    outro:[['Alma','Leonida, we’re back on air. This next one goes out to two strangers with a fast car.']]},
  {title:'High Water',kind:'Original episode',reward:850,
    intro:[['Jason','High tide cut off the supply dock up in the Grassrivers.'],['Lucia','We can beat the next tide if we leave the marina now.']],
    steps:[
      {id:'marina',mode:'park',text:'Stop at Key Lento Marina for the supply crate.'},
      {id:'keys',mode:'timed',text:'Pass the Leonida Keys checkpoint before the tide turns.'},
      {id:'marsh',mode:'timed',text:'Take the supplies to the Grassrivers checkpoint.'},
      {id:'marsh',mode:'foot',name:'Dockhand',text:'Get out and hand the crate to the dockhand.',label:'Unload crate'}],
    outro:[['Dockhand','Fresh water, dry batteries. You’ve bought us another night out here.']]},
  {title:'Sugar Glass',kind:'Original episode',reward:950,
    truckName:'glazing truck',truckLivery:'sunrise',truckColor:'#236668',
    outcome:'Rosa’s sunrise window is on display in Ambrosia.',
    intro:[['Lucia','A glassmaker in Port Gellhorn has a whole storefront riding on one delivery.'],['Jason','No dents, no shortcuts. I can do that.']],
    steps:[
      {id:'gellhorn',mode:'van',label:'Board Rosa’s truck',text:'Board Rosa’s loaded glazing truck in Port Gellhorn.'},
      {id:'motel',mode:'fragile',missionVan:true,text:'Drive carefully past the Starlet Motel. Protect the glass.'},
      {id:'sugar',mode:'fragile',missionVan:true,stop:true,glazing:true,text:'Stop at the Ambrosia marker to unload the window.'}],
    outro:[['Rosa','You got the big pane here in one piece. Watch that window catch the morning sun.']]},
  {title:'Last Light',statePlace:'pelicanpier',kind:'Original episode',reward:1250,
    intro:[['Jason','The last ferry captain keeps a photo of this coast from before the towers went up.'],['Lucia','Let’s get him a new one. Same mountain, last light.']],
    steps:[
      {id:'port',stateId:'pelicanpier',stateText:'Meet Captain Ward beside the ferry at Pelican Pier and borrow his camera.',mode:'foot',name:'Captain Ward',text:'Pick up the captain’s camera at VC Port.',label:'Borrow camera'},
      {id:'gellhorn',mode:'timed',text:'Cross Port Gellhorn while the light holds.'},
      {id:'park',stateId:'kalaga-summit',mode:'timed',text:'Reach Mount Kalaga National Park before the last light.'},
      {id:'park',stateId:'kalaga-summit',stateTrail:'kalaga-summit',mode:'foot',text:'Walk into the overlook marker to take the photograph.',label:'Take photo'}],
    outro:[['Lucia','Hold still. The whole coast fits from here.'],['Jason','One for the captain. Take another one for us.']]}
];

// The first six numeric positions are part of the version-three campaign save.
const localContacts=[
  ['welcome','hearts','Sol','S','#773397','Meet the crew at Jack of Hearts.'],
  ['getaway','beach','Rafe','R','#879252','Rafe needs a lift from the beach.'],
  ['deadair','cuba','Alma','A','#bd9147','Help Little Cuba’s radio host bring her station back on the air.'],
  ['highwater','marina','Inez','I','#428e89','Carry fresh supplies upriver before the water rises.'],
  ['sugarglass','gellhorn','Rosa','R','#ac6860','A local glassmaker has one chance to deliver a shop window.'],
  ['lastlight','port','Captain Ward','W','#476a86','Borrow the captain’s camera for a photograph from Mount Kalaga.']
];
const pressStories=[
  {
    key:'lastbroadcast',title:'The Last Broadcast',name:'Alma',initial:'A',color:'#bd9147',place:'cuba',reward:620,
    brief:'Collect two field recordings for Alma’s last live broadcast.',
    intro:[['Alma','Hear the whistle in my old station ID? My mother recorded that. They take the harbor bell down on Friday.'],['Lucia','Then we’re taking the microphone outside. What time does it ring?'],['Alma','Ask Ward. He still pulls the rope. Bring me the bell and his voice on separate takes.']],
    steps:[
      {id:'port',stateId:'gellhornquay',mode:'record',label:'Record harbor bell',seconds:3,sample:'Harbor bell',text:'At the port, step out and start a three-second recording of the harbor bell.'},
      {id:'port',stateId:'gellhornquay',mode:'record',label:'Record Ward',seconds:4,sample:'Ward’s voice',name:'Captain Ward',text:'Stay with Ward and record his account on foot.',talk:[['Captain Ward','My girl could hear that bell from her room. Always knew when I was coming home.'],['Lucia','That’s the take. Leave the breath at the end.']]},
      {id:'cuba',mode:'foot',name:'Alma',label:'Hand over recorder',text:'Get out in Little Cuba and give Alma the recorder.'}
    ],
    outro:[['Alma','Listen. All that distance between the bell and the microphone. That’s our waterfront.'],['Jason','Can people up north hear this?'],['Alma','They will if Inez can get the relay van out there. I left her number on your dash.']]
  },
  {
    key:'borrowedtime',title:'Borrowed Time',name:'Inez',initial:'I',color:'#428e89',place:'garage',statePlace:'packinghouse',reward:880,
    brief:'Take Inez’s broadcast van to two relays and put the harbor recording on air.',
    intro:[['Inez','Alma got us an empty slot. The van talks to the old towers, if you know the frequencies.'],['Jason','Press the gas, turn the dial. I’m qualified for at least half of that.'],['Inez','Write them down. First relay takes 91.7. The second takes 97.3. Park before you transmit.']],
    steps:[
      {id:'garage',stateId:'packinghouse',mode:'van',label:'Board relay van',text:'Walk to Inez’s marked broadcast van and get in.'},
      {id:'sugar',stateId:'redlandexchange',mode:'relay',frequency:91.7,dial:91.1,label:'Tune relay',name:'First relay',text:'Park the broadcast van at the first relay. Tune to 91.7 FM and transmit.'},
      {id:'park',stateId:'cypressreserve',mode:'relay',frequency:97.3,dial:97.9,label:'Tune relay',name:'Ridge relay',timed:true,text:'Reach the ridge relay before airtime. Park, tune to 97.3 FM and transmit.'}
    ],
    outro:[['Alma','That was Ward on the harbor wall. If you’re listening up at the ridge, leave your porch light on.'],['Inez','Look down the hill. A porch light. There goes another. A whole row of them.'],['Lucia','Rosa should put that on the front page.']]
  },
  {
    key:'morningedition',title:'The Morning Edition',name:'Rosa',initial:'R',color:'#ac6860',place:'hearts',statePlace:'cypresssquare',reward:950,
    brief:'Choose who gets the first bundles of Rosa’s waterfront special.',
    intro:[['Rosa','The printer cut us off at two bundles. Farm stand paid for theirs. The pier crew missed the last bus.'],['Lucia','Who needs them first?'],['Rosa','You carried the tape. You choose the first stop. Bring the last bundle back in person.']],
    steps:[
      {id:'hearts',stateId:'cypresssquare',mode:'foot',label:'Load the papers',text:'Pick up both bundles of the morning edition on foot.'},
      {id:'port',stateId:'juniperpier',mode:'edition',label:'Give pier crew first edition',alternateId:'sugar',stateAlternateId:'canalmarket',alternateLabel:'Give farm stand first edition',text:'Choose the first delivery on foot. Give the pier crew the first run, or take the paid farm order first.'},
      {id:'sugar',stateId:'canalmarket',mode:'foot',label:'Deliver farm order',text:'Get out at the farm market and deliver the second bundle.',
       farmFirst:{id:'port',stateId:'juniperpier',mode:'foot',label:'Deliver pier copies',text:'Get out at the pier and leave the last bundle for Ward.'}}
    ],
    outro:[['Captain Ward','They read the first copy out loud on the dock. Some of us had never seen our names in print.'],['Rosa','Keep this one. Your names are on the recording credit.']],
    farmOutro:[['Rosa','The farm crew paid a little extra for the early run. Ward saved himself the copy with the bent corner.'],['Lucia','Good. That’s the one I signed.']]
  }
];

function describe(story,details,chapter){
  const [key,place,name,initial,color,brief]=details;
  return {...story,key,place,name,initial,color,brief,chapter};
}
const opening=viceStories.map((episode,i)=>describe(episode,localContacts[i],i<2?'First nights':'City stories'));
const editions=pressStories.map(e=>({...e,kind:'Original episode',chapter:'On the air',streetStaging:true}));
export function campaignForWorld(regional,places){
  const episodes=[...opening,...editions,...exposureStories,...supperStories];
  if(!regional)return episodes;
  // Reduced physics-test maps lack the physical stops needed to play the story.
  if(!['hearts','bayside','rialto','motel','cypresssquare','juniperpier','packinghouse','gellhornquay'].every(id=>places.has(id)))return [];
  return episodes.map((ep,index)=>({...ep,place:ep.statePlace||ep.place,streetStaging:ep.streetStaging||index>=2&&index<6}));
}
// Derive valid branch values from the actual offers so authoring another
// decision does not require changing the save format or the loader.
export function restoreStoryChoices(campaigns,saved,firstEdition){
  const choices={};
  if([1,2,3].includes(saved?.supper))choices.supper=saved.supper;
  const edition=saved?.edition||firstEdition;
  if(['pier','farm'].includes(edition))choices.edition=edition;
  for(const episode of campaigns)for(const st of episode.steps){
    if(!st.choiceKey)continue;
    const value=saved?.[st.choiceKey];
    if(value===st.value||value===st.alternateValue)choices[st.choiceKey]=value;
  }
  return choices;
}
export function storyStep(episode,index,regional,firstEdition,choices={}){
  let step=episode?.steps[index];
  if(!step)return null;
  if(step.when&&choices[step.when.key]===step.when.value)step=step.when.step;
  if(!regional&&step.city)step=step.city;
  if(step.farmFirst&&firstEdition==='farm')step=step.farmFirst;
  if(regional&&(step.stateId||step.stateAlternateId))return {...step,id:step.stateId||step.id,alternateId:step.stateAlternateId||step.alternateId,trail:step.stateTrail,text:step.stateText||step.text};
  return step;
}
export function storyEnding(episode,firstEdition,choices={}){
  const alternate=episode.alternateEnding;
  if(alternate&&choices[alternate.key]===alternate.value)return {dialogue:alternate.dialogue,reward:episode.reward+alternate.bonus,outcome:alternate.outcome};
  const finale=episode.key==='morningedition',farm=finale&&firstEdition==='farm';
  return {dialogue:farm?episode.farmOutro:episode.outro,reward:episode.reward+(farm?120:0),
    outcome:finale?(farm?'The farm stand paid a $120 early-delivery bonus.':'The pier crew got the first copies of Ward’s story.') : episode.outcome||''};
}
