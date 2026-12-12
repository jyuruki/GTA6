export {visitAirSupport} from './harbor-models.js';
export function addSwatLivery(g){
  const bar='#263238',slat='#718381',letters='#e4e8d9';
  g.box(0,2.135,-.55,1.30,.106,.32,bar);
  g.box(-.34,2.218,-.55,.54,.115,.26,'#ed3a4f',0,6);
  g.box(.34,2.218,-.55,.54,.115,.26,'#559df7',0,7);
  for(const s of [-1,1]){
    g.box(s*1.055,.79,.94,.032,.058,1.96,slat);
    for(let i=0;i<4;i++)g.box(s*.91,1.62,.68+i*.245,.038,.48,.078,bar);
    for(let i=0;i<2;i++)g.box(s*1.03,.51,1.15+i*.35,.051,.16,.24,bar);
  }
  // Raised rear-door lettering stays readable when the van passes the camera.
  const letters5=['111101010101111','101101111111101','010101111101101','111010010010010'];
  letters5.forEach((glyph,l)=>{for(let i=0;i<15;i++)if(glyph[i]==='1')
    g.box((l*4+i%3-7)*.075,1.64-Math.floor(i/3)*.076,2.025,.070,.068,.085,letters)});
}
