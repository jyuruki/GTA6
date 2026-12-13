// Portrait, bind proportions and materials for each adult on patrol.
// Reuse the fitted resident hair library and the team's common uniform.
const palette={
  ochre:'da422b 812c33 f36338 ffc254 982c33 ba4430 2b3045',
  patrol:'e95234 982437 be2939 ffe297 202f46 3b4659 92353d',
  sand:'ef9b32 912d34 d83b26 ffde8c a22b34 d65633 842338',
  surf:'258682 172941 2f565f e5db85 222e46 31495e b98b42',
  plum:'653d6b 2d2a4c b9425e eca967 30284e 453064 e37854',
  mango:'e38534 422e49 7a3054 fbc364 412640 6e3450 2d344b',
  lime:'a9ca54 2d4850 478271 f9eb87 172d43 355663 bbd95b',
  pearl:'e7dec6 71474a 358e92 c2524e 9e374a b74759 fbba65',
  lagoon:'316482 192743 2c9baa ffd587 172a41 41537a c4594e',
  rose:'bc4965 442844 813b59 ffd675 25334c 374869 4cb2b2',
  naval:'21465d 132e45 427b8b ec9b47 a24c38 b66041 e7c277'
};
const specs=[
  ['tess','Tess','Visor',true,[.013,1.025,.021],4,'4b2727','patrol','f59042',1],
  ['omar','Omar','Ballcap',false,[.099,1.08,.062],1,'271b20','sand','e3412b',2],
  ['noor','Noor','Field',true,[-.049,.993,.046],3,'332322','ochre','dab375',2],
  ['beck','Gil','BreakCap',false,[.081,1.04,-.022],6,'573730','surf','ffc152',4],
  ['lani','Paloma','BreakCap',true,[.021,.987,.015],2,'321f24','lime','b5d667',0],
  ['wally','Victor','BreakCap',false,[-.006,1.06,.184],4,'645550','naval','c06545',1],
  ['jun','Lin','BreakCap',true,[-.067,.964,.041],6,'342026','rose','b23257',1],
  ['aria','Yvette','BreakCap',true,[.035,1.045,.088],0,'362321','mango','fbaf62',0],
  ['pat','Andre','BreakCap',false,[.105,1.039,.013],2,'20191d','lagoon','6195a8',4],
  ['dion','Emil','Fade',false,[.065,1.02,.03],3,'2c1e1c','plum','ef8b54',3],
  ['rosa','Sora','Knot',true,[-.063,.974,.014],7,'48252a','pearl','3c4e5d',0],
  ['bea','Paloma','Knot',true,[.029,1.04,.077],3,'271d21','lagoon','ffaa43',0],
  ['ken','Gil','Waves',false,[.072,1.053,.16],7,'965039','mango','f9b056',3],
  ['coral','Yvette','Puff',true,[-.022,1.02,.038],1,'351f25','rose','eca84c',1],
  ['vern','Victor','Silver',false,[.004,1.079,.242],5,'9f9891','surf','f3ac62',3]
];

export const roster=Object.fromEntries(specs.map(([id,face,cut,slim,build,skin,hair,ink,cap,iris],i)=>{
  const [coat,hem,panel,stripe,pants,wash,seam]=palette[ink].split(' ').map(c=>'#'+c);
  const staff=i<3;
  const colors={coat,hem,panel,stripe,pants,wash,seam,tee:'#fff1d6',cap:'#'+cap,
    shoe:i%2?'#1e3442':'#362833',tread:'#1b202b',toe:hem,foxing:stripe,sole:'#eece93',
    pocket:hem,band:stripe,inset:panel,web:'#172537',capline:hem,frame:'#c39151'};
  return [id,{name:face,face,slim,build,cut,skin,iris,coat,pants,colors,frame:i===12||i===14?'Sun':null,
    layers:staff?['watch']:[],body:slim?'RelaySlim':'RelayWide',staff,hair:'#'+hair}];
}));
