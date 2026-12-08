import {storyTakes} from './story-voices.js';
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
export function voicedLine(scene){
  if(scene.direction){
    const take=storyTakes[scene.text];
    if(take)return {clip:take[0],take:[take[1],take[2]]};
    if(scene.direction.beat!=='intro')return null;
  }
  const hotel=hotelTakes[scene.title],line=(hotel||takes[scene.title])?.[scene.index-1]?.[scene.speaker];
  return line?{clip:hotel?'valet-crew':'dock-crew',take:line}:null;
}
