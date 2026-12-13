// The same poured cover can be cast in four colourways. The distant
// models keep the corresponding bands baked into the Blender mesh.
// Keep these integers above the 40–171 traffic signal range. Model
// buffers store identifiers as signed shorts, including the colourway.
export const laneTags={resin:192,pin:196,maple:197,mural:198};
export const covers=[
  ['Amethyst','#29194e','#573196','#8751c2','#ba83dd','#f1cee5'],
  ['Lagoon','#123453','#126175','#1b9f96','#6cdebc','#fff1bd'],
  ['Tangerine','#8c2e2c','#be482c','#e77332','#ffb448','#fff0b8'],
  ['Hibiscus','#531539','#8d234e','#c63d5b','#f7767c','#ffbfac']
];
const slots=['jet','ball','veil','swirl','pearl'];
export function resinColor(slot,dye=0){
  const color=slots.indexOf(slot);
  return color<0?null:(covers[dye]||covers[0])[color+1];
}
const rgb=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(4));
export const resinShader=`
uniform float uSpinBlur;
vec3 shellColor(vec3 p,float range,float dye){
  vec3 a,b,c,d,e;
  ${covers.map((palette,i)=>
    (i?'else ':'')+(i===covers.length-1?'':'if (dye<'+(i+.5).toFixed(1)+')')+
    '{'+palette.slice(1).map((v,j)=>'abcde'[j]+'=vec3('+rgb(v)+');').join('')+'}'
  ).join('\n  ')}
  // This is in ball coordinates, so both the hole edges and the
  // marbling turn with the fingers. Average fast rolls towards the
  // mid tone before the fine streaks can strobe from frame to frame.
  float u=p.x*6.31+sin(p.z*4.12+sin(p.y*4.)*1.23)*1.38+1.84*p.y;
  float v=sin(u+sin(p.y*2.43-1.9*p.x)*1.42);
  float wave=sin(u*2.03+sin(3.91*p.y+1.14*p.z)*1.29);
  vec3 ink=mix(a,b,smoothstep(-1.,-.57,v));
  ink=mix(ink,c,smoothstep(-.36,.37,v));
  ink=mix(ink,d,smoothstep(.34,.93,v));
  ink=mix(ink,e,.8*smoothstep(.64,.986,v+.33*wave));
  float moving=max(uSpinBlur,smoothstep(4.,13.,range));
  return mix(ink,.22*a+.28*b+.31*c+.19*d,moving*.86);
}
vec3 lacquer(vec3 color,vec3 n,vec3 ray,float range){
  vec3 env=reflect(ray,n);
  float fres=pow(1.-clamp(dot(n,-ray),0.,1.),4.);
  float up=smoothstep(-.36,.88,env.y);
  float lengthwise=smoothstep(-.08,.28,env.y);
  float shade=1.-smoothstep(.08,.24,abs(abs(env.x)-.413));
  float glint=pow(max(0.,dot(env,vec3(-.38,.89,-.25))),24.);
  float nearLamp=.41+.59*(1.-smoothstep(3.,16.,range));
  vec3 light=vec3(.035,.052,.11)+vec3(.105,.147,.225)*up;
  light+=vec3(.56,.83,.91)*shade*lengthwise*nearLamp*.61;
  light+=vec3(.96,.72,.52)*glint;
  return color*(1.-fres*.32)+light*(.713+fres*.67)+fres*vec3(.091,.084,.117);
}
`;
