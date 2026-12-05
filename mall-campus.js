import {makeCampus,wing} from './campus-floor.js';

// Four levels, three principal promenades on each. Each tenant has its own signed public room.
const wings=[
  wing('harbour-arcade','Harbour Arcade',1,'fountain','The tidal clock','A brass tide dial turns above a tiled pool. Fish motifs in its rim mark the high-water line.',
    'Salt & Spindle:apparel|Palm Camera:photo|Channel Sound:music|Book Passage:books|Gull Workshop:maker|Highwater Outfitters:sport|Pier Coffee:cafe|Portside Gifts:wares'),
  wing('market-crossing','Market Crossing',1,'market','The wholesale flower hall','Iron market trusses span the old flower auction floor. Florists unpack buckets beneath the clock.',
    'Stone Fruit:produce|Millstone Bread:bakery|Marisol Kitchen:food|Tamarind Pantry:market|Pink Shell Gelato:food|Steam & Leaf:cafe|Cut Flower Exchange:garden|Rattan House:wares'),
  wing('palm-conservatory','Palm Conservatory',1,'garden','The greenhouse collection','Etched glass identifies the palms in the conservatory. The planting beds face a long shaded reading terrace.',
    'Leaf & Linen:apparel|Banyan Nursery:garden|Rain Barrel:wares|The Potting Shed:maker|Garden Almanac:books|Lemon Press:cafe|Greenhouse Editions:art|Fern Table:food'),
  wing('tailors-walk','Tailors’ Walk',2,'gallery','The pattern archive','Fabric samples, wooden dress forms and enlarged pattern plates trace the district’s garment trade.',
    'Luna Atelier:apparel|Spinnaker Shoes:sport|Indigo Counter:apparel|Bayside Leather:maker|The Fitting Room:apparel|Eyelet Optics:photo|Seam & Silver:wares|Needle Press:books'),
  wing('makers-court','Makers’ Court',2,'workshop','The workshop pavilion','The pavilion’s worktables carry unfinished pottery, woven samples and small test prints from shops around the court.',
    'Kiln Nine:maker|Blue Pallet:art|Ripcord Repairs:maker|Thread & Cane:wares|Letterpress Lane:books|Foundry Editions:art|Amber Lens:photo|Toolbox Supply:market'),
  wing('music-exchange','Music Exchange',2,'stage','The listening stage','A pair of floor monitors flank the stage. The marquee lists the afternoon listening session and the evening trio.',
    'Wax Line:music|Bridge Pickup:music|Needle Drop:music|Matinee Posters:art|Clockwork Games:arcade|Studio Books:books|Backstage Coffee:cafe|Lanyard Goods:apparel'),
  wing('discovery-deck','Discovery Deck',3,'observatory','The skylight orrery','Suspended planetary discs mark the seasons over the science galleries. A floor ring labels the solstices.',
    'Orbit Lab:maker|Cobalt Games:arcade|Starlight Optics:photo|Paper Rocket:books|Planet Print:art|Moth & Fern:garden|Learning Loft:class|Telescope Gifts:wares'),
  wing('reef-court','Reef Court',3,'pool','The reef mosaic','Thousands of turquoise tiles form a map of the Keys around the reflection pool. The bridge overlooks its deepest blue inset.',
    'Current Swim:apparel|Mainsail Sports:sport|Reef Reader:books|Oar House:maker|Slipway Supply:market|Lighthouse Gallery:art|Coral Cup:cafe|Sand Dollar Gifts:wares'),
  wing('food-terraces','Food Terraces',3,'market','The demonstration kitchen','The public counter wraps an open demonstration bench. The menu board names the market growers represented today.',
    'Cassava Table:food|Sourdough Pier:bakery|Palma Roasters:cafe|Ginger Bowl:food|Orange Grove:produce|Quayside Grill:food|Tide Tea:cafe|The Kitchen Shelf:wares'),
  wing('picture-palace','Picture Palace',4,'screen','The rooftop picture house','A projection screen rises above stepped red seats. The display cases hold painted title cards from the gallery’s film programme.',
    'Silver Screen:cinema|Night Ferry Archive:photo|Animation Workshop:maker|Sprocket Books:books|Marquee Cafe:cafe|Studio One:cinema|Reel Goods:wares|Pixel Parade:arcade'),
  wing('sky-gardens','Sky Gardens',4,'garden','The rain garden','Raised beds frame an open-air rain garden. Copper spillways carry roof runoff into the planting terraces.',
    'Rainshade Nursery:garden|Roofline Tea:cafe|Terrace Ceramics:maker|Cloud Atlas:books|Wild Ink:art|Garden Steps:sport|Palm Weave:apparel|Glasshouse Lunch:food'),
  wing('grand-anchor','Grand Anchor',4,'atrium','The sail atrium','Four overlapping fabric sails hang from the roof trusses above the anchor floor. The glass wall opens a view of the city.',
    'Common Ground:wares|Beacon Tailoring:apparel|Overland Sports:sport|Palmetto Books:books|Old Coast Records:music|Gallery Twelve:art|Anchor Dining:food|Signal Arcade:arcade')
];
export function mallCampus(venue){
  return makeCampus(venue,wings,'Grand Atrium','A four-level galleria with twelve promenades, independent shops, performance spaces and roof gardens.');
}
