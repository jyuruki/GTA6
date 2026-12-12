// Keep the first six jobs in their original order for residents from older saves.
// Each resident remembers which of two suggestions the player made.
export const neighborStories=[
  {
    job:'parcel courier',favor:'transit',
    shift:'Last parcel. I know it’s a lamp because this guy orders the same one every month.',
    break:'I’m walking home the long way. Feels strange having both hands free.',
    question:'My kid drew a map of my route. Half the street names are wrong. Do I tell her?',
    choices:['Keep her names.','Walk the route together.'],
    replies:['She named this corner after our old dog. I’d like that on a sign.',
      'Yeah. She can carry my empty bag and tell me where to turn.'],
    later:['I put her map on the fridge. Everybody calls this corner Pickles now.',
      'We did that walk. She found a shortcut through the bakery. It cost me two buns.'],
    request:'I’m trying to leave the van at work. Could you try the bus or train and let me know how it goes?',
    thanks:'You made it across town. Good enough for me. I’m getting a pass on payday.'
  },
  {
    job:'market vendor',favor:'cook',
    shift:'The fruit truck came in early. You should smell the back of the store.',
    break:'I’ve been up since four. I think this is my third breakfast.',
    question:'We got a crate of crooked carrots. Sell them cheap or put them in a pot?',
    choices:['Sell them at a discount.','Make soup for the crew.'],
    replies:['A little sign would do it. Maybe I’ll draw some funny faces on it.',
      'I’ve got onions and a big enough pot. Want to come by at lunch?'],
    later:['The whole bin went before noon. One kid took the ones that looked like legs.',
      'That soup kept six people going through a double shift. Good call.'],
    request:'I’m putting recipes up by the till. Can you cook something at home and tell me how it turns out?',
    thanks:'Your recipe is going right above the oranges. I’ll leave a little room for notes.'
  },
  {
    job:'hotel porter',favor:'flight',
    shift:'Somebody checked in with a suitcase full of seashells. It sounded like rain on the stairs.',
    break:'They let me keep the flowers from the lobby. I just need a vase the size of a bathtub.',
    question:'There’s an upright piano in the lobby. Should we get a player in, or leave it open for guests?',
    choices:['Leave the keys open.','Hire a local player.'],
    replies:['There’s a little brass sign in the cupboard. I’ll turn it over and write, please play.',
      'My upstairs neighbor teaches music. She’s been looking for a Friday night job.'],
    later:['A dentist from up north sat down and played the blues for two hours.',
      'My neighbor got the job. Now I hear her scales at home and at work.'],
    request:'Guests keep asking about the little island plane. Take a flight on Coast Air and send me your verdict.',
    thanks:'I wrote your flight tip on the back of every island brochure at the desk.'
  },
  {
    job:'night clerk',favor:'bowl',
    shift:'It gets so quiet at the desk I can hear every ice machine in the building.',
    break:'I just got off nights. If I order pancakes now, is that dinner?',
    question:'My first free Saturday in a month. Do I sleep in, or watch the fishing boats come home?',
    choices:['Take the extra sleep.','Go down to the water.'],
    replies:['I’m pulling the curtains and putting the phone in a drawer.',
      'I know a place on the pier that does coffee before sunrise.'],
    later:['I slept right through a marching band practice. Woke up feeling ten years younger.',
      'I went down to the pier. A pelican stole my roll right out of the bag.'],
    request:'A few of us want to start a bowling league. Play ten frames and give me a score to put on the board.',
    thanks:'You’re the first name on our bowling board. Now everybody wants a turn.'
  },
  {
    job:'street photographer',favor:'hike',
    shift:'I’ve spent an hour waiting for that shadow to touch the curb. Nearly there.',
    break:'I left the camera at home. Today I get to be in the picture.',
    question:'Two prints left for my show. The empty beach at dawn, or the cleaners setting up for the day?',
    choices:['Show the empty beach.','Show the people at work.'],
    replies:['You can just see the last star over the water. I’ll make it a big print.',
      'One of them waved at me. She’s got such a grin.'],
    later:['That beach picture sold to a woman who used to live here. She cried a little.',
      'The cleaners came to opening night. They brought the whole morning shift.'],
    request:'I’m looking for a view worth hauling a tripod up to. Finish a marked trail and tell me about the top.',
    thanks:'That view sounds perfect. I’m going up there with the wide lens tomorrow.'
  },
  {
    job:'café cook',favor:'groceries',
    shift:'I’ve sliced so many limes today that my sleeves smell like pie.',
    break:'I’ve been on my feet since the bread came out of the oven. Time to find a bench.',
    question:'I’ve got one square left on the breakfast board. Something sweet or something hot?',
    choices:['Go with something sweet.','Give it some heat.'],
    replies:['My aunt does this orange toast with a little pinch of salt. I’ll call her.',
      'There’s a jar of peppers at the back of the fridge. I’ve been saving it.'],
    later:['My aunt saw the toast on the board. Now she wants her name on the door.',
      'We sold out of that pepper sauce by nine. I’ve got another batch on.'],
    request:'My supplier’s late. Can you buy something at the grocery and send me the price on your receipt?',
    thanks:'Thanks for that price. I’m taking my shopping bag down there after work.'
  },
  {
    job:'park gardener',favor:'hike',
    shift:'One more palm to water. The ibis is following me around like I work for him.',
    break:'I spend all day in a garden, and where do I go for a break? Another garden.',
    question:'The neighbors offered us a patch of ground. Shade trees, or flowers for the butterflies?',
    choices:['Plant some shade.','Bring in the butterflies.'],
    replies:['There’s a bench that gets the full afternoon sun. That’s where I’ll start.',
      'My cousin runs a nursery. She can spare some milkweed.'],
    later:['We planted two young oaks. The whole block took turns with the shovel.',
      'There are little striped caterpillars all over the new plants. Come see them.'],
    request:'I’m making a list of trails that need more shade. Walk a marked route from the sign to the lookout for me.',
    thanks:'Thanks for walking it. I’ll put that trail on the next planting schedule.'
  },
  {
    job:'basketball coach',favor:'basket',
    shift:'I’ve got a whistle in my pocket and no voice left. It was a close game.',
    break:'I promised myself one afternoon away from the court. So far I’ve made it a block.',
    question:'The team wants a new name. The Herons, or the High Tides?',
    choices:['I like the Herons.','Go with High Tides.'],
    replies:['Long legs and a serious stare. That sounds like our center.',
      'That’ll look good across the back of a jersey.'],
    later:['The Herons won their first game. Our center did a whole bird dance.',
      'The High Tides shirts came in. We could sell a hundred of those.'],
    request:'I need one more result for the neighborhood standings. Finish a pickup game, singles or doubles.',
    thanks:'Got your final score. The team wants a rematch already.'
  },
  {
    job:'train conductor',favor:'transit',
    shift:'Every day there’s somebody at the window who’s never seen the city from up there.',
    break:'I’ve been going back and forth all day. I thought I’d take a turn down a side street.',
    question:'My last train is usually empty. Should I play some music or give everybody a quiet ride?',
    choices:['Play something mellow.','Keep it quiet.'],
    replies:['I’ve got an old guitar record that sounds just like the wheels at speed.',
      'There’s something nice about hearing the city disappear under the tracks.'],
    later:['A passenger knew every song on that record. We sang all the way to the last stop.',
      'Somebody left me a note saying it was the first quiet hour they’d had all week.'],
    request:'We’ve changed a few connections. Could you take a train or bus ride and check the arrival time?',
    thanks:'You made the connection. I’ll put a tick beside that one on the timetable.'
  },
  {
    job:'fishmonger',favor:'cook',
    shift:'The boat was in before first light. I had the shutters open by five.',
    break:'I swear I washed my hands. The cats still follow me all the way home.',
    question:'My brother wants me to paint our stall. Sea green, or the yellow of an old raincoat?',
    choices:['I’d paint it sea green.','Go with the yellow.'],
    replies:['My father had a little skiff that color. I think we’ve even got the paint.',
      'Nobody’s going to walk past us without a second look.'],
    later:['We did the stall in sea green. My father came by to see his old boat.',
      'My brother put a yellow coat on the sign to match. The kids wave at it.'],
    request:'I want to swap recipes with somebody outside my family. Cook a dish in your kitchen and send the steps.',
    thanks:'I got your recipe. I’ll try it Sunday when everybody comes over.'
  },
  {
    job:'sound engineer',favor:'bowl',
    shift:'I’m recording street sounds for a play. That bus has the perfect squeaky brake.',
    break:'I left my headphones at the studio. I can hear my feet again.',
    question:'I need a sound for the opening curtain. A long wave rolling in, or a train pulling out?',
    choices:['Start with the ocean.','Start with the train.'],
    replies:['I’ll get out there before the jet skis show up.',
      'I can get the little click of the doors before the wheels start.'],
    later:['That ocean sound made the whole front row lean forward. You could hear them breathe.',
      'The train sounded so real the lighting guy checked his watch.'],
    request:'I need to know if the music at Palm Lanes drowns out the pins. Can you play a full game there?',
    thanks:'Sounds like the pins come through loud and clear. I’m booking a lane with my recorder.'
  },
  {
    job:'recreation aide',favor:'basket',
    shift:'We opened the court early and half the block was already waiting outside.',
    break:'If anybody asks, I’m off duty. I’m eating a sandwich in the sun.',
    question:'We’ve got space for one more court mural. A flock of birds or the night skyline?',
    choices:['Paint the birds.','Paint the skyline.'],
    replies:['We can run the wings right out over the sideline.',
      'The artist lives upstairs. She can draw the view from her kitchen.'],
    later:['We finished those birds. At sunset their wings look gold.',
      'The skyline came out beautifully. There’s a tiny light in every window.'],
    request:'I’m checking how long a pickup game takes. Play one through to the last basket for me.',
    thanks:'That was just what I needed. We can fit another game in before we close.'
  }
];

export const smallTalk={
  early:'Morning. Did you see that sky just before the sun came up?',
  late:'Couldn’t sleep either? It’s a good night for a walk.',
  rain:'I should’ve brought an umbrella. Look at the water running off that roof.',
  reunion:'Hey, I was hoping I’d run into you again.',
  friend:'There you are. I saved a good story for you.',
  busy:'I’ve got a minute. What’s on your mind?',
  call:'I’ve got you on speaker. Is everything all right?',
  asked:'Give me a little time. I want to see how your idea turns out.',
  waiting:'Still working on that favor? I’ll keep my phone on me.',
  yes:'That would be a big help. Give me a call when you’re done.',
  no:'That’s all right. You know where to find me.',
  hello:'I’m trying to get the neighbors talking again. Could you introduce yourself to two other people on this block?',
  cheers:'I heard you made a couple of friends. It feels good knowing who lives around here.',
  leave:'Take care out there. I’ll see you around.',
  busyBlock:'Somebody’s always got a story on this block. Try saying hello.',
  hot:'On a day like this, the shady side of the street gets pretty crowded.',
  return:'Hey, how have you been? It’s been a little while.',
  lunch:'I’ve got a few minutes before lunch. How’s your day going?',
  longDay:'I’m nearly done for the day. Good to see a friendly face.',
  heading:'I’ve got somewhere to be, but I can stop for a minute.'
};
export const crewTalk={
  shift:'How’s your day going?',
  advice:'You look like you’re thinking something over.',
  favor:'Is there anything I can help with?',
  accept:'I can do that. I’ll be in touch.',
  pass:'I can’t promise anything right now.',
  report:'I took care of that favor. Check your messages.',
  leave:'I’ll let you get back to it.',
  hello:'Hey, what’s going on around here?'
};
export function speechKey(text){
  let h=2166136261;
  for(let j=0;j<text.length;j++)h=Math.imul(h^text.charCodeAt(j),16777619);
  return (h>>>0).toString(36);
}
export const neighborVoice=(i,slim)=>(slim?'f':'m')+i%3;
