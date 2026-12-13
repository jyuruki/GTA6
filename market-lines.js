// Spoken dialogue and captions use the same text. Recipes point to the
// entries the player can track and cook at home.
export const marketVoices={
  iris:{name:'Iris',voice:'f1',lines:{
    welcome:'Morning! Those little oranges came in before sunrise.',
    night:'Long night? There’s still warm bread in the back.',
    hello:'Welcome to Palm Grove. The fruit special is over by the windows.',
    empty:'The small baskets are free. Take one when you pick up your first item.',
    queued:'I can ring you up right here.',
    complete:'That’s everything on your list. I’ve got a bag ready.',
    full:'Let me make a little room for that basket.',
    again:'Back already? I’ll keep this lane open for you.',
    paid:'You’re all set. Thanks for coming in.',
    fragile:'I put the eggs right on top for you.',
    fruit:'Keep the ripe ones out of the fridge. They’re sweeter that way.',
    heavy:'Two bags for that one. Take care on the way home.'
  }},
  felix:{name:'Felix',voice:'m0',lines:{
    welcome:'First boat just came in. Check the deli for today’s catch.',
    night:'We stay open through the night shift. Take your time.',
    hello:'Welcome to Harbor Fresh. The specials are at the deli today.',
    empty:'Grab what you need in the aisles, then come see me.',
    queued:'Come on over. This lane is open.',
    complete:'Got the whole list? Set it down right here.',
    full:'That’s a full basket. I’ll start a second bag.',
    again:'Hey, good to see you again. What did we forget?',
    paid:'You’re good to go. Have a good one.',
    fragile:'Watch the eggs on the way out. They’re on top.',
    fish:'I packed the seafood with ice for the trip home.',
    heavy:'I split that into two bags. Easier on the wrists.'
  }},
  noa:{name:'Noa',voice:'f0',lines:{
    hello:'What are you thinking for dinner? The citrus chicken is my pick.',
    chicken:'The chicken goes well with a little fresh orange juice.',
    shrimp:'Keep an eye on the shrimp. They only need a minute.',
    snapper:'For tacos, try the snapper with a squeeze of lime.',
    premium:'I saved the thick cuts for the supper crowd.',
    sold:'We sold the last of that batch. The next truck will bring more.'
  }},
  ben:{name:'Ben',voice:'m2',lines:{
    hello:'The snapper came off the boat this morning. Want to try it?',
    chicken:'Try that chicken with rice and coconut milk. My kids love it.',
    shrimp:'A little garlic and oil is all those shrimp need.',
    snapper:'That’s local snapper. Keep it cold all the way home.',
    premium:'All three specials are marked down here by the harbor.',
    sold:'Nothing left in that tray. I can check the next delivery for you.'
  }},
  edie:{name:'Edie',voice:'f2',recipe:'sunrise',lines:{
    idea:'I mash the avocado on hot toast. Egg on top, and that’s breakfast.',
    hint:'The eggs are in the cooler across from the bakery.',
    ready:'You’re all set for breakfast. Get the bread crisp before you start.'
  }},
  frank:{name:'Frank',voice:'m1',recipe:'ricebowl',lines:{
    idea:'Rice and beans again for me. A sweet pepper makes all the difference.',
    hint:'I nearly forgot the garlic. It’s over with the vegetables.',
    ready:'Looks like you’ve got it all. Save a little pepper for the top.'
  }},
  tess:{name:'Tess',voice:'f1',recipe:'parfait',lines:{
    idea:'I layer oranges with yogurt. It’s a good breakfast before a swim.',
    hint:'The plain yogurt is in the cooler on the back wall.',
    ready:'Nice, you found both. A little orange zest makes it smell amazing.'
  }},
  leon:{name:'Leon',voice:'m1',recipe:'tacos',lines:{
    idea:'I’m making fish tacos. I let the onion sit in lime juice while the fish cooks.',
    hint:'The tortillas are by the loaves. There’s a whole stack of them.',
    ready:'That’s everything for tacos. Warm up the tortillas just before you eat.'
  }},
  bea:{name:'Bea',voice:'f0',recipe:'scampi',lines:{
    idea:'Garlic, shrimp, lime, and a little pasta. Dinner in one pan.',
    hint:'The little green limes are by the window, past the oranges.',
    ready:'You found it all. Hang on to a little pasta water for the sauce.'
  }},
  dan:{name:'Dan',voice:'m0',recipe:'melt',lines:{
    idea:'My son makes a mean quesadilla. Cheese, tomato and a hot pan.',
    hint:'Look for the white cheddar at the back. It melts just right.',
    ready:'You’ve got everything. A minute on each side, and lunch is ready.'
  }},
  mara:{name:'Mara',voice:'mara',lines:{
    limes:'Ellis, why are there six limes in your basket?',
    eggs:'That’s the line for eggs.'
  }},
  ellis:{name:'Ellis',voice:'ellis',lines:{
    dozen:'It says half a dozen.',
    pie:'How do you feel about pie?'
  }}
};

export const branches={
  palmmarket:['iris','noa','edie','frank','tess'],
  gellhornmarket:['felix','ben','leon','bea','dan']
};
