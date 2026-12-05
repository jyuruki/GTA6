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
export function crewTake(scene){return takes[scene?.title]?.[scene.index-1]?.[scene.speaker]}
