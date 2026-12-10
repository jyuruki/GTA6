// Habitat families share connected public loops, with independent rear keeper access.
const zoo=[
  {id:'savanna',name:'Grasslands & Forest',level:'Open-air reserve',biome:'plain',
    animals:[['Acacia Waterhole','elephant','plain'],['Striped Plains','zebra','plain'],['Black Rhino Boma','rhino','kopje'],['Okapi Glade','okapi','forest'],['Alpine Horns','ibex','alpine'],['Giraffe Browse Meadow','giraffe','plain']],
    features:['Browse Basket','Track Casting Bench','Keeper Lookout','Granite Footbridge','Savanna Conservation Station']},
  {id:'cypress',name:'Wetlands & Flight Gardens',level:'Open-air reserve',biome:'swamp',
    animals:[['Malayan Tapir Pool','tapir','monsoon'],['Capybara Pool','capybara','amazon'],['Otter Creek','otter','swamp'],['Scarlet Palm Roost','macaw','aviary'],['Buttonwood Rookery','pelican','aviary'],['Gator Bend','gator','swamp']],
    features:['Water Gauge Landing','Floating Fern Hide','Canopy Listening Deck','Cypress Knee Bridge','Nest Camera Hide']}
];
const aquarium=[
  {id:'reef',name:'Living Reef & Estuary',level:'Ocean floor',biome:'reef',
    animals:[['Tidal Horseshoes','horseshoe','shore'],['Seahorse Thicket','seahorse','estuary'],['Moray Crevice','eel','reef'],['Turtle Shoals','turtle','rescue'],['Ray Lagoon','ray','reef'],['River Otter Run','otter','estuary']],
    features:['Tide Clock','Coral Nursery','Mangrove Root Arch','Seagrass Propagation Bench','Ray Watch']},
  {id:'bluewater',name:'Kelp Forest & Midnight Canyons',level:'Ocean floor',biome:'ocean',
    animals:[['Octopus Grotto','octopus','deep'],['Silver Bait Ball','sardine','kelp'],['Penguin Dive Window','penguin','polar'],['Moon Jelly Drift','jelly','jelly'],['Nautilus Descent','nautilus','deep'],['Hammerhead Channel','hammerhead','ocean']],
    features:['Dive Bell Gallery','Kelp Vault','Current Control Window','Polar Field Station','Deep Soundings']}
];
export function regionList(sea){
  return (sea?aquarium:zoo).map(region=>({...region}));
}
export const speciesGuide={
  giraffe:['giraffes',2.80,'A long tongue strips leaves from the browse branch. Follow the neck back to the dark markings on its shoulder.'],
  zebra:['zebras',1.38,'Look for the different stripe patterns when two animals pass. The keeper tracks individuals by markings on their flanks.'],
  elephant:['elephants',1.77,'Watch the curled tip of the trunk as the herd approaches the water. A slow fan of the ears follows.'],
  rhino:['rhinoceroses',1.53,'Watch the head turn into profile. The longer front horn and low wooded cover make the outline easy to pick out.'],
  ibex:['ibex',1.45,'From the ridge you can see the long, backward-curving horns above the rock. Watch the hooves land separately.'],
  okapi:['okapis',1.75,'Look under the dark body for the pale bands on the legs. The forest clearing gives a clear side view.'],
  capybara:['capybaras',.68,'The family follows the shallow bank. Look for the small round ears and the blunt nose just above the grass.'],
  tapir:['tapirs',.97,'Watch the short flexible snout turn toward the forest edge. The pale saddle stands out against the dark shoulders.'],
  otter:['otters',.61,'Follow the long tail when the animal changes direction. The whiskered muzzle lifts as it passes the bank.'],
  macaw:['macaws',1.47,'Look for the flash of blue across the red wings. The long tail steadies the bird as it turns toward the perch.'],
  flamingo:['flamingos',1.46,'The feeding flock gathers at the waterline. Watch the curved bills and the long pink legs from the opening in the reeds.'],
  pelican:['pelicans',1.35,'Follow the long bill down to the throat pouch as a bird turns along the shore.'],
  tortoise:['giant tortoises',.70,'The low viewing rail keeps the shell and thick forelegs in sight as the tortoises make their slow approach.'],
  gator:['alligators',.48,'Wait for the turn along the bank. The ridged back and low snout stand out from the shallow water.'],
  reef:['reef fish',2.13,'Watch the school change direction at the coral head. Pale bars show up when each fish turns broadside.'],
  turtle:['sea turtles',1.85,'Follow one slow flipper stroke from the shoulder to the tip, then watch the turtle glide past the window.'],
  octopus:['octopuses',.91,'Watch the arms feel along the rocks below the rounded mantle. Several arms can move in different directions at once.'],
  shark:['sharks',2.13,'Watch the tail sweep from side to side as the shark crosses the viewing pane. Look for the pale underside on the turn.'],
  hammerhead:['hammerheads',2.36,'Face the long window and follow the wide hammer-shaped head. The eyes sit out at its two ends.'],
  sardine:['sardines',1.92,'Pick out one silver flank. When the school banks, the narrow fish flash bright against the water.'],
  ray:['rays',1.43,'Watch the wave travel along each broad wing. The slender tail trails behind the body through the turn.'],
  jelly:['jellies',2.02,'The bells pulse above the trailing arms. Look along the edge of the light to see the fine moving tentacles.'],
  seahorse:['seahorses',1.48,'The tiny curled tail and long snout are easiest to see in profile. Watch the head turn among the blades of seagrass.'],
  eel:['eels',1.22,'Follow the long body from the head into the rockwork. The side-to-side bend travels along its length.'],
  nautilus:['nautiluses',1.69,'Look for the bands on the coiled shell and the shorter tentacles moving near its opening.'],
  horseshoe:['horseshoe crabs',.49,'Trace the shield-shaped shell to the long, pointed tail while the many feet move underneath.'],
  penguin:['penguins',.96,'Watch the short wings and black-backed outline against the pale rock. The white chest shows on the turn.']
};
