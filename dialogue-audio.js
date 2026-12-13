import {crewBank} from './crew-names.js';
import companyTakes from './company-takes.js';
import cornerTakes from './corner-takes.js';
import streetTakes from './neighborhood-takes.js';
import {speechKey} from './neighborhood-script.js';
import {storyTakes} from './story-voices.js';
// Individually rendered Eleven v4 stock voices replace the two opening lines.
// Exact subtitle/speaker matching prevents an edited scene playing stale speech.
const openingTakes={
  'First night back and you already have us on a guest list?': {speaker:'Lucia',clip:'welcome-lucia-v4',duration:3.892245},
  'Dre’Quan said to come around the front. Look for the club lights.': {speaker:'Jason',clip:'welcome-jason-v4',duration:3.343673}
};
// Offsets and durations in seconds for the original dock and opening dialogue.
const takes={
  "At the channel buoy": [
    {
      "Lucia": [
        0.0,
        3.165
      ],
      "Jason": [
        3.345,
        3.74
      ]
    },
    {
      "Lucia": [
        7.265,
        3.06
      ],
      "Jason": [
        10.505,
        3.16
      ]
    }
  ],
  "Sample aboard": [
    {
      "Lucia": [
        13.845,
        2.64
      ],
      "Jason": [
        16.665,
        2.815
      ]
    },
    {
      "Lucia": [
        19.66,
        2.53
      ],
      "Jason": [
        22.37,
        3.02
      ]
    }
  ],
  "Back at the boat yard": [
    {
      "Lucia": [
        25.57,
        2.625
      ],
      "Jason": [
        28.375,
        2.71
      ]
    },
    {
      "Lucia": [
        31.265,
        3.08
      ],
      "Jason": [
        34.525,
        3.78
      ]
    }
  ],
  "Welcome to Vice City": [
    {
      "Lucia": [
        38.485,
        3.335
      ]
    },
    {
      "Jason": [
        42.0,
        4.145
      ]
    }
  ]
};
const hotelTakes={
  "The valet ticket": [
    {
      "Lucia": [
        0.0,
        2.37
      ],
      "Jason": [
        2.55,
        2.735
      ]
    },
    {
      "Lucia": [
        5.465,
        3.295
      ],
      "Jason": [
        8.94,
        3.39
      ]
    }
  ],
  "Bound for the pier": [
    {
      "Lucia": [
        12.51,
        3.08
      ],
      "Jason": [
        15.77,
        3.39
      ]
    },
    {
      "Lucia": [
        19.34,
        3.05
      ],
      "Jason": [
        22.57,
        3.07
      ]
    }
  ]
};
// Resolve both the performer and the exact subtitle. A script revision
// must never play a different line at the same position in the sequence.
export function companyVoice(speaker,text){
  if(!speaker||!text)return null;
  const bank=companyTakes[crewBank(speaker)],take=bank?.takes[speechKey(text)];
  return take?{clip:bank.clip,take}:null;
}
export function voicedLine(scene){
  if(scene.voiceBank){
    const bank=streetTakes[scene.voiceBank]||cornerTakes[scene.voiceBank],take=bank?.takes?.[speechKey(scene.text)];
    return take?{clip:bank.clip,take}:null;
  }
  const current=companyVoice(scene.speaker,scene.text);
  if(current)return current;
  const opening=openingTakes[scene.text];
  if(scene.title==='Welcome to Vice City'&&opening?.speaker===scene.speaker&&(!scene.direction||scene.direction.beat==='intro'))
    return {clip:opening.clip,take:[0,opening.duration]};
  if(scene.direction){
    const take=storyTakes[scene.text];
    if(take)return {clip:take[0],take:[take[1],take[2]]};
    if(scene.direction.beat!=='intro')return null;
  }
  const hotel=hotelTakes[scene.title],line=(hotel||takes[scene.title])?.[scene.index-1]?.[scene.speaker];
  return line?{clip:hotel?'valet-crew':'dock-crew',take:line}:null;
}
