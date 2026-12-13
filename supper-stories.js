// The small city predates passenger service. The ticket can still be punched
// by hand there. All other steps use the same props, performances and saves.
const spots={
  terminus:['beach','vice'],home:['bayside','bayside'],station:['cuba','cuba'],
  pier:['port','pelicanpier'],farms:['sugar','palmmarket'],supper:['hearts','hearts'],
  vault:['park','cypressreserve'],coop:['gellhorn','juniperpier'],
  library:['splicelibrary','splicelibrary'],show:['cadencedrivein','cadencedrivein'],
  garage:['garage','garage'],depot:['rialto','rialto'],market:['downtown','tisha'],
  press:['downtown','downtown'],sound:['marina','marina']
};
const cast={Birdie:'#b55e42',Cleo:'#418678',Adrian:'#506f98',Alma:'#aa653a',Rafe:'#984c3e',Sol:'#78549b',Nell:'#7a5690'};
function at(site,mode,text,extras={}){
  const [id,stateId]=spots[site];
  return {id,stateId,mode,text,...extras};
}
const meet=(site,name,label,text,talk)=>at(site,'foot',text,{name,label,talk});
const home=(label,text,talk,mode='foot')=>at('home',mode,text,{room:'apartment',label,talk});
const select=(key,value,primary,other)=>({...primary,when:{key,value,step:other}});
const venue=(primary,other)=>select('screening','road',primary,other);
function episode(key,title,name,site,brief,reward,script){
  const [place,statePlace]=spots[site];
  return {key,title,kind:'Original episode',chapter:'Supper Service',name,place,statePlace,
    streetStaging:true,initial:name[0],color:cast[name],brief,reward,...script};
}
export const supperStories=[
  episode('papertransfer','Paper Transfer','Birdie','terminus','Follow the route punched into the ticket Alma found.',650,{
    intro:[
      ['Birdie','My goodness. A pink transfer. I punched a little moon in those so the kids could tell which bus was mine.'],
      ['Jason','Seventeen little moons up one side. Where did you take them?'],
      ['Birdie','Bayside. Last stop before I turned the lights out. Go on, it’s good for one more ride.']
    ],
    steps:[
      at('terminus','passage','Walk to the Vice Beach stop. Use Birdie’s transfer to ride to Bayside via North Point.',{
        from:'vice',to:'bayside',label:'Use pink transfer',
        city:meet('terminus','Birdie','Punch the ticket','Have Birdie punch the last space on the ticket.')
      }),
      meet('home','Cleo','Show the transfer','Find Cleo outside Bayside Apartments. Show her the punched ticket.',[
        ['Cleo','I know that chair. When I put a new sink in upstairs, I found a biscuit tin with the same chair on it.'],
        ['Lucia','A tin with a little brass lock?'],
        ['Cleo','I’ve been keeping receipts under it. Let me know if there are biscuits.']
      ]),
      home('Unlock the tin','Upstairs at Bayside, use the small key on the tin at the kitchen counter.')
    ],
    outro:[
      ['Jason','One strip of film, a recipe, and a stack of pink tickets tied with string.'],
      ['Lucia','There’s a note on the back. Whoever has the key makes supper.'],
      ['Jason','Think it’s too late to give the key back?']
    ]
  }),
  episode('onepot','One Pot','Cleo','home','Trace a handwritten recipe back to the families who fed the picture crew.',830,{
    intro:[
      ['Cleo','Did either of you ever feed seventeen people on a Thursday?'],
      ['Lucia','I’ve split a sandwich four ways.'],
      ['Cleo','Good. You understand portions. Borrow my big pot. I called in a favor for the groceries.']
    ],
    steps:[
      select('edition','farm',
        meet('pier','Captain Ward','Collect the provisions','The pier crew remembers the first edition. Pick up their box by the water.',[
          ['Captain Ward','You got us those papers before the morning shift. We owe you. Garlic, beans, rice and peppers.'],
          ['Jason','What’s in the other box?'],
          ['Captain Ward','My good bowls. I will count them.']
        ]),
        meet('farms','Inez','Collect the produce','The growers remember the first edition. Get the supper order from Inez at the market.',[
          ['Inez','The growers kept your newspaper under glass. They sent their sweetest peppers, and everything else on the list.'],
          ['Jason','I count eighteen peppers.'],
          ['Inez','That last one is for the cook. Eat something before they all get there.']
        ])),
      home('Cook for the crew','Go to the kitchen counter at Bayside. Cook Cleo’s rice and beans with the donated ingredients.',[
        ['Lucia','Read me the last line. I’ve got both hands on this pot.'],
        ['Jason','Leave one bowl covered at the back. The projectionist eats after the show.']
      ],'supper'),
      meet('supper','Adrian','Set down the pot','Bring supper to Adrian at the Jack of Hearts. He’s been collecting the other strips.')
    ],
    outro:[
      ['Adrian','Sixteen families brought film. Nobody brought a projector.'],
      ['Lucia','Here’s the seventeenth. Why’s this one so short?'],
      ['Adrian','That’s the end of a reel. Look at those two white dots. I think I know how they all go together.']
    ]
  }),
  episode('workprint','The Work Print','Adrian','library','Assemble four rolls of the traveling cinema’s first picture.',1400,{
    intro:[
      ['Adrian','I spent all night joining those strips. Got four rolls and a blister.'],
      ['Jason','You watched any of it?'],
      ['Adrian','Through a magnifying glass. I saw a bus, somebody making dinner, and my own dad with hair. I need Mae’s cutting notes.']
    ],
    steps:[
      select('collection','pier',
        meet('vault','Nell','Ask for Mae’s notes','Pick up the penciled cutting list from Nell at the hill archive.',[
          ['Nell','It got so dry up here that the backing came off the painted window. Her list fell right into my hand.']
        ]),
        meet('coop','Captain Ward','Ask for Mae’s notes','Find Ward at the waterfront co-op and borrow Mae’s cutting list.',[
          ['Captain Ward','Opening night, a kid found this behind the curtain. I traded him a year of matinees for it.']
        ])),
      at('library','splice','Return to Splice House. Read the continuity notes and put the four rolls in order.',{
        name:'Adrian',label:'Join the rolls',talk:[
          ['Adrian','Watch the glass on that bus. See the camera in the reflection?'],
          ['Jason','I see two hands on it. One of them is tiny.']
        ]
      }),
      meet('show','Nell','Run the leader','Take the work print to Nell for a test at the drive-in.')
    ],
    outro:[
      ['Nell','The little hand belongs to Alma. Mae let her turn the handle on the last shot.'],
      ['Jason','Has she ever seen it?'],
      ['Nell','No. And it ought to sound the way she remembers it. See if that radio of hers can help.']
    ]
  }),
  episode('roomtone','Room Tone','Alma','station','Make a live soundtrack from the stops on the old supper route.',1100,{
    intro:[
      ['Alma','I remember the sound before the bus came. A little piece of metal jumping up and down.'],
      ['Lucia','Birdie’s ticket punch. She still carries it.'],
      ['Alma','Can you put that on tape? And whatever the gala crew feels like playing. Leave a little room at the end.']
    ],
    steps:[
      at('terminus','record','Meet Birdie on foot. Record the clatter of the ticket punch for three seconds.',{
        name:'Birdie',label:'Record ticket punch',sample:'Ticket punch',seconds:3,talk:[
          ['Birdie','One for every passenger. Two for anybody with a birthday.']
        ]
      }),
      select('galaCrew','juniors',
        at('pier','record','Join the dock chorus on foot. Hold still for the last note.',{
          name:'Captain Ward',label:'Record the dock chorus',sample:'Dock chorus',seconds:5,
          talk:[['Captain Ward','Hear that low part? That’s my grandson. Last time you were here he sang an octave higher.']]
        }),
        at('supper','record','Get to the rehearsal on foot. Record the junior orchestra’s new ending.',{
          name:'Inez',label:'Record the orchestra',sample:'Junior orchestra',seconds:5,
          talk:[['Inez','They wrote that bit on the bus coming back from the gala. Give them their own card in the credits.']]
        })),
      at('station','record','Hold still with Alma outside the station. Capture four seconds of the street after the music.',{
        name:'Alma',label:'Record room tone',sample:'Little Cuba',seconds:4
      })
    ],
    outcome:'Alma mixed Birdie’s ticket punch with the dock chorus.',
    outro:[
      ['Alma','A horn, two spoons, and the dock boys taking a breath. I could put my hand out and touch that street.'],
      ['Lucia','Rafe is offering us his van. He says the back doors work now.'],
      ['Alma','Tell him I’ll ride up front.']
    ],
    alternateEnding:{key:'galaCrew',value:'juniors',bonus:0,outcome:'Alma mixed Birdie’s ticket punch with the junior orchestra.',dialogue:[
      ['Alma','Those kids left a whole bar for the sound of the street. I’ll put their names up front.'],
      ['Lucia','Rafe is offering us his van. He says the back doors work now.'],
      ['Alma','Tell him I’ll ride up front.']
    ]}
  }),
  episode('housecall','House Call','Rafe','garage','Decide where the picture belongs. Bring the projector there in Rafe’s rebuilt van.',1800,{
    kind:'Feature episode',truckName:'cinema van',truckColor:'#498680',
    intro:[
      ['Rafe','You brought her back with a dent over the wheel. I painted a moon around it.'],
      ['Jason','What happened to the empty film cans?'],
      ['Rafe','They’re full again. Cleo wants a screen in the courtyard. Birdie wants a show that travels. You’ve got one projector.']
    ],
    steps:[
      at('home','crewChoice','Choose a permanent courtyard screen with Cleo at Bayside or a touring show with Birdie at the market.',{
        name:'Cleo',choiceKey:'screening',value:'yard',label:'Open the courtyard',
        alternateId:'downtown',stateAlternateId:'tisha',alternateName:'Birdie',alternateValue:'road',alternateLabel:'Take the show on tour'
      }),
      at('depot','van','Get into the marked cinema van at Rialto.',{label:'Board cinema van'}),
      at('press','park','Park the cinema van downtown to collect the projector and the sound head.',{missionVan:true}),
      venue(
        at('home','fragile','Bring the projector to Bayside in the cinema van. Protect the glass lens.',{missionVan:true,cargoName:'Projector parts'}),
        at('market','fragile','Bring the projector to the market in the cinema van. Protect the glass lens.',{missionVan:true,cargoName:'Projector parts'})),
      venue(
        meet('home','Cleo','Hang the sheet','Get out and help Cleo rig the sheet between the balconies.'),
        meet('market','Birdie','Unroll the screen','Get out and help Birdie hang the traveling screen at the market.'))
    ],
    outcome:'The courtyard will show a free picture every Thursday.',
    outro:[
      ['Cleo','The folks on the third floor have been hanging off their balconies since noon.'],
      ['Jason','That white sheet looks familiar.'],
      ['Cleo','You can have it back on Friday. I’ll get Sol to bring chairs.']
    ],
    alternateEnding:{key:'screening',value:'road',bonus:0,outcome:'Birdie booked a seventeen-stop tour for the traveling cinema.',dialogue:[
      ['Birdie','I wrote the route on the side of the van. First show here. Sixteen more stops after that.'],
      ['Jason','You kept a space under the last one.'],
      ['Birdie','Every town’s got a cousin. I’ll get Sol to bring chairs.']
    ]}
  }),
  episode('seventeenth','The Seventeenth Chair','Sol','supper','Open the show, run the picture and find a seat for the last guest.',3000,{
    kind:'Feature episode',
    intro:[
      ['Sol','Eighty folding chairs, one good chair, and a stool I stole from my own bar.'],
      ['Lucia','Who gets the good chair?'],
      ['Sol','Somebody who always stood at the back. You’ll know when to bring it out.']
    ],
    steps:[
      venue(
        meet('home','Adrian','Thread the projector','Help Adrian thread the projector outside Bayside.',[
          ['Adrian','Put the sound head on first. When you see the moon, give me full light.']
        ]),
        meet('market','Adrian','Thread the projector','Find Adrian at the market for the first night of the tour.',[
          ['Adrian','Wind’s pulling at the sheet. Give me the sound first, then full light on the moon.']
        ])),
      venue(
        at('home','cue','At the courtyard screen, match the four calls on Adrian’s board.',{label:'Call the show',name:'Adrian',cues:['Sound','Moon','Light','Roll'],scenery:'gala-screen'}),
        at('market','cue','At the market screen, match the four calls on Adrian’s board.',{label:'Call the show',name:'Adrian',cues:['Sound','Moon','Light','Roll'],scenery:'gala-screen'})),
      venue(
        at('home','picture','Start the projector at Bayside. Watch Mae and Alma’s restored picture.',{name:'Adrian',label:'Roll the picture',scenery:'gala-screen'}),
        at('market','picture','Start the projector at the market. Watch Mae and Alma’s restored picture.',{name:'Adrian',label:'Roll the picture',scenery:'gala-screen'})),
      venue(
        meet('home','Alma','Offer the chair','Bring the good chair to Alma by the courtyard screen.'),
        meet('market','Alma','Offer the chair','Bring the good chair to Alma by the traveling screen.'))
    ],
    outcome:'Alma and Mae’s restored picture is in your story journal.',
    outro:[
      ['Alma','There. That’s the only picture I have of my mother moving.'],
      ['Lucia','Nell told me you were the one behind the camera.'],
      ['Alma','I remember it now. I wanted her to sit down and eat before it went cold. So she gave me the camera.'],
      ['Jason','She’s looking right at you.'],
      ['Alma','Can we run it once more? I think I’ll sit down this time.']
    ]
  }),
  episode('thursday','Next Thursday','Alma','station','Put one last dedication on the air and bring a copy home.',1700,{
    kind:'Epilogue',
    intro:[
      ['Alma','First night you two came in here, you saved the station with a secondhand radio. Tonight you get to sign it off.'],
      ['Jason','You sure? I’ve got a terrible voice for radio.'],
      ['Alma','I know. Stand a little farther back.']
    ],
    steps:[
      at('station','record','Step up to Alma’s microphone and record a last dedication.',{
        name:'Alma',sample:'Dedication',label:'Record the dedication',seconds:3,talk:[
          ['Jason','For everyone who stayed to put the chairs away.'],
          ['Lucia','And for the two strangers with the fast car. They’re doing all right.'],
          ['Alma','Bring this print home. And here. I made you another little key.']
        ]
      }),
      meet('home','Birdie','Collect the last ticket','Meet Birdie at Bayside for the last ticket of the night.',[
        ['Birdie','Front row. Next Thursday. Your mother called the station and asked me to save her one.'],
        ['Lucia','You told her where we live?'],
        ['Birdie','Honey, she gave me directions.']
      ]),
      home('Leave a spare key','Go upstairs to the Bayside kitchen. Put the spare key with the ticket.')
    ],
    outcome:'The courtyard is open. Replay the picture and read the closing credits in Story.',
    outro:[
      ['Jason','Did you ever tell your mother how you got this place?'],
      ['Lucia','I told her we had to feed seventeen people before they let us keep it.'],
      ['Jason','And?'],
      ['Lucia','She’s bringing a bigger pot. Open the window. We can see the screen from here.']
    ],
    alternateEnding:{key:'screening',value:'road',bonus:0,outcome:'The cinema is on tour. Replay the picture and read the closing credits in Story.',dialogue:[
      ['Jason','Did you ever tell your mother how you got this place?'],
      ['Lucia','I told her we had to feed seventeen people before they let us keep it.'],
      ['Jason','And?'],
      ['Lucia','She’s bringing a bigger pot. Set the alarm. We’re taking her on the road.']
    ]}
  })
];
