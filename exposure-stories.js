// Every site has a compact-city and a statewide staging location. Each caper
// can be shelved at any stage. The crew's decisions also change later episodes.
const spots={
  paper:['downtown','cypresssquare'], radio:['cuba','canalmarket'],
  quay:['port','gellhornquay'], theater:['hearts','cypresssquare'],
  lab:['sugar','redlandexchange'], inn:['motel','gellhorn'],
  depot:['garage','packinghouse'], wharf:['gellhorn','juniperpier'],
  basin:['marina','eastbasin'], beach:['beach','bayfrontrow'],
  stand:['marsh','canalmarket'], ridge:['park','cypressreserve'],
  lot:['rialto','canescales'], hall:['airport','bellvillecenter']
};
const people={Rosa:['R','#ac6860'],Nell:['N','#765d85'],Inez:['I','#428e89'],June:['J','#426e88'],Alma:['A','#bd9147'],'Captain Ward':['E','#476a86']};
function at(site,mode,text,extra={}){
  const [id,stateId]=spots[site];return {id,stateId,mode,text,...extra};
}
const foot=(site,name,label,text,extra={})=>at(site,'foot',text,{name,label,...extra});
function cue(site,name,label,cues,text,extra={}){
  return at(site,'cue',text,{name,label,cues,scenery:'gala-screen',...extra});
}
function pick(primary,alternate,key,value,alternateValue,name,alternateName,label,alternateLabel,text){
  const [alternateId,stateAlternateId]=spots[alternate];
  return at(primary,'crewChoice',text,{choiceKey:key,value,alternateValue,name,alternateName,label,alternateLabel,alternateId,stateAlternateId});
}
function episode(key,title,name,site,brief,reward,script){
  const [place,statePlace]=spots[site],[initial,color]=people[name];
  return {key,title,kind:'Original episode',chapter:'Second Exposure',streetStaging:true,name,place,statePlace,initial,color,brief,reward,...script};
}
export const exposureStories=[
  episode('bentcorner','The Bent Corner','Rosa','paper','Find the woman who drew a fourth window onto a waterfront photograph.',720,{
    intro:[['Rosa','Somebody returned my newspaper with a window drawn on it. Count the windows in the photograph.'],['Lucia','Three windows. Whoever drew the fourth one signed her name. Nell.'],['Rosa','Nell used to show movies on a barge. Ask her what she saw.']],
    steps:[
      foot('wharf','Captain Ward','Compare the photograph','Take the photograph to Ward at the wharf. He kept the original print.',{when:{key:'edition',value:'farm',step:foot('stand','Inez','Compare the photograph','Find Inez at the farm stand. The early newspaper bundle included the original print.')}}),
      foot('lab','Nell','Turn over the print','Show Nell the marked photograph at the print shop.')
    ],
    outro:[['Nell','Fourth window was painted on. That was our projection booth. The brass bell on your radio show came off that boat.'],['Lucia','What happened to the boat?'],['Nell','Look behind the photograph. That brown strip is a piece of her last picture.']]
  }),
  episode('houselights','House Lights','Nell','lab','Rehearse the three hand calls for Nell’s silent picture.',850,{
    intro:[['Nell','I used to run a silent projector with my sister June. She worked the lights from the far bank.'],['Jason','And if she missed a cue?'],['Nell','The moon came up before the sun went down. Here. You try.']],
    steps:[
      cue('lab','Nell','Start rehearsal',['Window','Moon','Water'],'Stand with Nell at the cue board. Start rehearsal and call each matching card.'),
      foot('theater','June','Give June the cue sheet','Take the marked cue sheet to June at the festival stage.')
    ],
    outro:[['June','That crooked moon. My sister still draws it with the flat side of a quarter.'],['Jason','She wants the projector back for one night.'],['June','Then we need a truck. And somebody has to tell her I’m coming.']]
  }),
  episode('pictureshow','The Last Picture Show','Nell','theater','Assemble a projection crew, collect the scattered film, and put a missing scene back on the screen during the gala.',2400,{
    kind:'Feature episode',truckName:'projection van',truckColor:'#87513c',
    intro:[['Nell','The gala rented our picture for six minutes. Their print ends at five. I know where the last minute went.'],['Lucia','Tell me what you want people to see.'],['Nell','The people holding the boat up. Walk into any frame of the official cut and you can’t find a single one.']],
    steps:[
      foot('theater','June','Collect the show book','Get June’s running order and the hire slip for the projection truck.'),
      at('depot','van','Collect the marked projection van at the depot.',{label:'Board projection van'}),
      pick('wharf','stand','galaCrew','dock','juniors','Dock chorus','Junior orchestra','Cast the dock chorus','Cast the junior orchestra','Choose the sound crew on foot. The dock chorus has a live bell. The junior orchestra has the original score.'),
      foot('quay','Captain Ward','Load the harbor bell','Meet Ward at the quay and collect the chorus bell.',{when:{key:'galaCrew',value:'juniors',step:foot('hall','Rosa','Load the music stands','Meet Rosa at the assembly hall and load the orchestra’s music stands.')}}),
      at('inn','park','Bring the projection van to the old picture house for the missing film.',{missionVan:true}),
      foot('inn','Nell','Collect the last reel','Step out and collect the labelled reel from Nell.',{talk:[['Nell','Blue can is the hired print. Red can is the minute we own. The mayor paid to shoot it and forgot to pay the people in it.'],['Jason','Blue goes on first. Red goes on while they’re still clapping.']]}),
      at('lab','fragile','Carry the two film cans to the lab in the projection van. Watch their condition.',{missionVan:true,cargoName:'Film cans'}),
      cue('lab','Nell','Start the splice preview',['Bow','Hands','Bell'],'At the lab, inspect the three pictured frames in order before the show.'),
      at('theater','park','Return the projection van to the gala and stop at the stage entrance.',{missionVan:true,timed:true}),
      cue('theater','June','Roll the gala picture',['Curtain','Window','Hands','White'],'Work the live cue board with June. Bring up the lost minute as the screen turns white.')
    ],
    outcome:'The dock chorus rang the original harbor bell over the recovered minute.',
    outro:[['June','Ward rang the bell with his wedding ring. Did you hear it catch?'],['Nell','I saw everybody turn around to look at him. First time they ever turned away from that screen.'],['Lucia','Last frame has a name painted on the hull. Mae. Who’s Mae?']],
    alternateEnding:{key:'galaCrew',value:'juniors',bonus:160,outcome:'The junior orchestra played the missing score and split its $160 encore fee.',dialogue:[['Rosa','The little one with the triangle held his breath for a whole minute. His granddad was in the last frame.'],['Nell','He hit it right on the cut. Wish I could do that.'],['Lucia','There’s a name below his granddad’s boots. Mae. Who was she?']]}
  }),
  episode('carboncopy','Carbon Copy','Alma','radio','Follow one name from the gala print to the person who wrote it.',760,{
    statePlace:'gellhorn',
    intro:[['Alma','Mae was my mother. I only ever saw her write that name on the backs of my school shoes.'],['Lucia','Did she own the boat?'],['Alma','She hated boats. Couldn’t swim. But she kept a second copy of everything she signed.']],
    steps:[
      foot('quay','Captain Ward','Check the chorus program','Collect the dock chorus program. Mae’s name is under the fold.',{when:{key:'galaCrew',value:'juniors',step:foot('hall','Rosa','Check the music folio','Look inside the junior orchestra folio. Mae signed its dedication page.',{stateId:'gellhornmarket'})}}),
      foot('basin','June','Read the carbon copy','Meet June at the landing and open Mae’s envelope together.',{stateId:'gellhornquay'})
    ],
    outro:[['June','She signed for the wages. Nell signed for the film. The boat belonged to everybody who worked a season on her.'],['Lucia','Then why is she still sitting at the yard?'],['June','Because nobody asked all those people where she ought to go. Now the yard’s flood notice gives us one night.']]
  }),
  episode('floatingpalace','The Floating Palace','June','basin','Move the floating cinema’s painted pieces to shelter before the river comes up. Choose who keeps its exhibit.',3200,{
    kind:'Feature episode',truckName:'exhibit truck',truckColor:'#58848e',
    intro:[['June','The hull can ride this weather. Its painted windows can’t. Somebody has to take the whole show off the river tonight.'],['Jason','How do you move a picture house in one night?'],['June','Same way you build one. One person stands in the rain and the next person takes what they hand over.']],
    steps:[
      foot('basin','June','Take the salvage list','Meet June by the landing and read the three-piece exhibit list.'),
      at('depot','van','Find the marked exhibit truck at the depot.',{label:'Board exhibit truck'}),
      at('lot','park','Take the exhibit truck to the scale yard to collect the painted window racks.',{missionVan:true}),
      pick('ridge','wharf','collection','ridge','pier','Hill archive','Waterfront co-op','Entrust the hill archive','Entrust the waterfront co-op','Choose the exhibit’s custodian on foot. The hill archive can give it a dry home. The co-op will reopen it by the water.'),
      foot('ridge','Nell','Sign the archive receipt','Meet Nell at the ridge and sign the archive receipt.',{when:{key:'collection',value:'pier',step:foot('wharf','Captain Ward','Sign the co-op receipt','Meet Ward at the wharf and sign the co-op receipt.')}}),
      at('basin','park','Return to the landing with the exhibit truck. June has the windows packed.',{missionVan:true,timed:true}),
      cue('basin','June','Cue the loading crew',['Bow','Window','Roof'],'Call the three illustrated pieces in order as June’s crew takes down the exhibit.',{scenery:'palace-windows',dismantle:true,talk:[['June','Hear that paint cracking? When I was little I used to think those windows opened.'],['Jason','One of them does. Look. Someone tucked a letter into the frame.']]}),
      at('stand','fragile','Carry the painted window panels to the dry staging ground in the exhibit truck.',{missionVan:true,cargoName:'Painted windows'}),
      foot('stand','Inez','Lift out the letter','Step out and collect the letter that fell from the frame.'),
      at('ridge','fragile','Deliver the exhibit truck to the hill archive. Keep the remaining painted pieces intact.',{missionVan:true,cargoName:'Painted windows',when:{key:'collection',value:'pier',step:at('wharf','fragile','Deliver the exhibit truck to the waterfront co-op. Keep the remaining painted pieces intact.',{missionVan:true,cargoName:'Painted windows'})}}),
      {...cue('ridge','Nell','Raise the four windows',['Stars','Moon','Water','Window'],'On foot, call the installation cues at the hill archive and light the four windows.',{scenery:'palace-windows'}),
       when:{key:'collection',value:'pier',step:cue('wharf','Captain Ward','Raise the four windows',['Stars','Moon','Water','Window'],'On foot, call the co-op installation cues and light the four windows at the wharf.',{scenery:'palace-windows'})}}
    ],
    outcome:'Nell installed the four painted windows at the hill archive.',
    outro:[['Nell','From this hill you can see all the way to the yard. I think the boat would like the view.'],['Jason','June kept the letter dry under her coat. It has a county postmark and no stamp.'],['Nell','Then somebody carried it. Find out who.']],
    alternateEnding:{key:'collection',value:'pier',bonus:0,outcome:'Ward reopened the four-window cinema for the waterfront co-op.',dialogue:[['Captain Ward','Kids are already arguing over who gets to pull the curtain. We’ll have to do two shows.'],['June','This letter in the frame never went through the post. Somebody carried it here.'],['Lucia','Let’s finish that trip for them.']]}
  }),
  episode('returnaddress','Return Address','Rosa','paper','Deliver Mae’s unsent letter and learn what lies upstream.',920,{
    intro:[['Rosa','Read me the number in the corner of that envelope.'],['Jason','Seventeen. The word kitchen. Somebody drew a little chair.'],['Rosa','Not a street number. That’s where the traveling pictures ate supper. Ask the people who have the windows now.']],
    steps:[
      foot('ridge','Nell','Open the archive guest book','Visit the hill archive and find the kitchen address in its guest book.',{when:{key:'collection',value:'pier',step:foot('wharf','Captain Ward','Read the co-op guest book','Visit the waterfront co-op and find the kitchen address in its guest book.')}}),
      foot('lab','Alma','Deliver Mae’s letter','Find Alma at the old supper stop and give her the letter.')
    ],
    outro:[['Alma','She sent a piece of that first print to every kitchen upriver. Seventeen kitchens. Each family kept one night of film.'],['Lucia','Which kitchen was this?'],['Alma','The last. The first envelope went to a woman called Birdie. There’s a bus ticket tucked inside.']]
  })
];
