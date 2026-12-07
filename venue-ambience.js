// Short local sounds leave space for character speech and other room interactions.
export function venueAmbience(kind,beat,t,tone,noise){
  const tap=beat==='use',n=tap?0:beat;
  if(kind==='airport'){
    if(tap){tone(988,t,.10,.018,'sine');tone(1319,t+.12,.12,.016,'sine')}
    else if(n%3===0){tone(554,t,.27,.021,'sine');tone(740,t+.30,.42,.016,'sine')}
    else noise(t,.44,.015,640,'lowpass');
  }else if(kind==='zoo'){
    const f=[1220,1620,1380,1780][n%4];tone(f,t,.11,.022,'sine');tone(f*1.17,t+.14,.15,.017,'sine');noise(t+.40,.24,.018,1500,'lowpass');
  }else if(kind==='aquarium'){
    noise(t,.58,.027,510,'lowpass');for(let i=0;i<3;i++)tone(350+(n%5+i)*75,t+.11*i,.065,.012,'sine');
  }else if(kind==='hospital'){
    if(n%2===0){tone(659,t,.22,.016,'sine');tone(523,t+.26,.31,.014,'sine')}
    else noise(t,.23,.019,730,'lowpass');
  }else if(kind==='police'){
    noise(t,.11,.035,880);noise(t+.14,.19,.025,1250);tone(745,t+.37,.064,.012,'triangle');
  }else if(kind==='mall'){
    const f=[329.63,392,493.88,440,293.66,349.23][n%6];tone(f,t,.36,.018,'sine');tone(f*1.25,t+.26,.41,.014,'sine');tone(f*1.5,t+.55,.53,.013,'sine');
  }else if(tap||n%3===0){
    tone(kind==='gas'?760:1055,t,.075,.028,'sine');if(kind==='convenience')tone(830,t+.12,.14,.014,'sine');
  }else noise(t,.28,.023,950,'lowpass');
}
