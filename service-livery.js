// Coachbuilt bodies sit behind the original van's working front doors and driver.
export function addServiceLivery(g,livery,style){
  if(style!=='van'||!['ambulance','parcel'].includes(livery))return;
  const medic=livery==='ambulance',body=medic?'#efeee1':'#c19d74',stripe=medic?'#bc543b':'#5f5045';
  g.box(0,1.47,1.00,2.16,1.64,2.72,body,0,1);
  for(const s of [-1,1]){
    g.box(s*1.086,1.19,1.00,.022,.18,2.70,stripe,0,1);
    g.box(s*1.09,1.37,1.00,.023,.05,2.70,medic?'#d5ae57':'#f0d7b5',0,1);
    if(medic){
      g.box(s*1.097,1.82,.78,.026,.18,.57,'#357997',0,1);
      g.box(s*1.099,1.82,.78,.028,.53,.18,'#357997',0,1);
      for(const z of [-.15,2.13])g.box(s*1.086,2.19,z,.06,.12,.22,s<0?'#c24c43':'#588ba9',0,s<0?6:7);
    }
    g.box(s*.51,1.52,2.378,.93,1.36,.033,'#dedace',0,1);
    g.box(s*.51,1.85,2.405,.68,.44,.026,'#486471',0,1);
    g.box(s*.15,1.38,2.425,.12,.046,.04,'#56595a',0,1);
  }
  if(medic){g.box(0,2.19,-.55,1.44,.12,.23,'#505c65');for(const s of [-1,1])g.box(s*.51,2.28,-.54,.4,.14,.22,s<0?'#b84b40':'#5289b0',0,s<0?6:7)}
}
