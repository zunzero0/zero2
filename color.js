/** 사진의 작은 영역에서 대표 RGB를 추출하고 쉬운 한국어 이름으로 표현합니다. */
export function describeColor(rgb) {
  const [r,g,b]=rgb.map(v=>v/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
  const light=(hi+lo)/2,sat=delta===0?0:delta/(1-Math.abs(2*light-1));
  let hue=delta===0?0:hi===r?((g-b)/delta)%6:hi===g?(b-r)/delta+2:(r-g)/delta+4;
  hue=(hue*60+360)%360;
  let name;
  if(hi<.14)name='검은색';
  else if(lo>.91&&delta<.08)name='흰색';
  else if(delta<.065||sat<.1)name=light>.72?'연한 회색':light<.34?'진한 회색':'회색';
  else {
    let base=hue<16||hue>=345?'빨간색':hue<44?'주황색':hue<68?'노란색':hue<164?'초록색':hue<195?'청록색':hue<255?'파란색':hue<291?'보라색':'분홍색';
    if(hue>=16&&hue<55&&light<.48)base='갈색';
    if((hue<16||hue>=345)&&light>.68)base='분홍색';
    if(hue>=195&&hue<255&&light<.24)base='남색';
    name=(light>.73?'연한 ':light<.28&&base!=='남색'?'진한 ':'')+base;
  }
  return {name,hue:Math.round(hue),saturation:Math.round(sat*100),lightness:Math.round(light*100)};
}
export const colorName=rgb=>describeColor(rgb).name;
export function sample(data,width,height,x,y,gains=[1,1,1]) {
  if(width<1||height<1||data.length<width*height*4)throw new Error('사진 데이터를 읽을 수 없어요.');
  x=Math.max(0,Math.min(width-1,Math.round(x)));y=Math.max(0,Math.min(height-1,Math.round(y)));
  const channels=[[],[],[]];let count=0,clipped=0;
  for(let py=Math.max(0,y-6);py<=Math.min(height-1,y+6);py++)for(let px=Math.max(0,x-6);px<=Math.min(width-1,x+6);px++){
    const index=(py*width+px)*4;if(data[index+3]<128)continue;
    count++;if(Math.max(data[index],data[index+1],data[index+2])>=250)clipped++;
    for(let c=0;c<3;c++)channels[c].push(data[index+c]);
  }
  if(!count)throw new Error('투명한 영역이에요. 물체가 있는 부분을 선택해 주세요.');
  channels.forEach(a=>a.sort((a,b)=>a-b));
  const raw=channels.map(a=>a[Math.floor(a.length/2)]);
  const rgb=raw.map((v,i)=>Math.max(0,Math.min(255,Math.round(v*gains[i]))));
  const spread=channels.reduce((sum,a)=>sum+a[Math.floor((a.length-1)*.9)]-a[Math.floor((a.length-1)*.1)],0)/3;
  const warnings=[];
  if(raw.reduce((a,b)=>a+b)/3<40)warnings.push('어두운 색이거나 빛이 부족해요. 밝은 조명 아래에서 다시 확인해 주세요.');
  if(clipped/count>.3)warnings.push('흰색이나 반사광일 수 있어요. 반짝이는 곳을 피해 확인해 주세요.');
  if(spread>45)warnings.push('여러 색이 섞여 있어요. 한 색의 안쪽을 선택해 주세요.');
  return {...describeColor(rgb),raw,rgb,spread,warnings,hex:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()};
}
export function whiteBalance(raw){
  if(Math.min(...raw)<60||Math.max(...raw)>245)throw new Error('기준이 너무 어둡거나 밝아요. 반사광 없는 흰색 물체를 골라 주세요.');
  const mean=raw.reduce((a,b)=>a+b)/3,gains=raw.map(v=>mean/v);
  if(gains.some(v=>v<.5||v>2))throw new Error('보정 범위가 너무 커요. 조명을 바꾸고 다시 촬영해 주세요.');
  return gains;
}
