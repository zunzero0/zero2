import {sample,whiteBalance} from './color.js';
import {demoSource} from './demos.js';
const $=id=>document.getElementById(id);
const canvas=$('photo'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const state={settings:{text:true,voice:true},configured:false,stream:null,sequence:0,loaded:false,imageData:null,point:{x:.5,y:.5},gains:[1,1,1],reference:false,calibrating:false,result:null,history:[],demo:'shirt'};
try{const saved=JSON.parse(localStorage.getItem('saekgil-v2-settings'));if(saved&&typeof saved.text==='boolean'&&typeof saved.voice==='boolean'&&(saved.text||saved.voice)){state.settings=saved;state.configured=true;}}catch{}
function message(text,read=false){$('status').textContent=text;if(read&&state.settings.voice)speak(text);}
function speak(text){
  if(!('speechSynthesis' in window)){voiceFallback('이 브라우저는 음성을 지원하지 않아 글자 안내를 함께 표시해요.');return;}
  speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='ko-KR';utterance.rate=.92;
  const voice=speechSynthesis.getVoices().find(item=>item.lang.toLowerCase().startsWith('ko'));if(voice)utterance.voice=voice;
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))voiceFallback('음성을 재생하지 못해 글자 안내를 함께 표시해요. 기기 음량과 한국어 음성 지원을 확인해 주세요.');};
  speechSynthesis.speak(utterance);
}
function voiceFallback(text){state.settings.text=true;updateMode();if(state.result)renderResult();message(text);}
function updateMode(){const {text,voice}=state.settings;$('modeLabel').textContent=text&&voice?'글자 + 음성 안내':text?'글자 안내':'음성 안내';if(!text&&voice&&!('speechSynthesis' in window))voiceFallback('음성을 지원하지 않아 글자 안내를 함께 표시해요.');}
function openSettings(){ $('textSetting').checked=state.settings.text;$('voiceSetting').checked=state.settings.voice;$('settingsError').textContent='';$('closeSettings').hidden=!state.configured;$('settingsDialog').showModal();}
function closeSettings(){if(state.configured)$('settingsDialog').close();}
for(const button of document.querySelectorAll('.settings-trigger'))button.onclick=openSettings;
$('closeSettings').onclick=closeSettings;
$('settingsDialog').addEventListener('cancel',event=>{if(!state.configured)event.preventDefault();});
$('settingsForm').onsubmit=event=>{
  event.preventDefault();const settings={text:$('textSetting').checked,voice:$('voiceSetting').checked};
  if(!settings.text&&!settings.voice){$('settingsError').textContent='안내 방식을 1개 이상 선택해 주세요';return;}
  state.settings=settings;state.configured=true;let saved=true;
  try{localStorage.setItem('saekgil-v2-settings',JSON.stringify(settings));}catch{saved=false;}
  $('settingsDialog').close();updateMode();if(state.result)renderResult();else if(state.loaded)analyze(false);renderHistory();
  message(saved?'나에게 맞는 안내 설정을 저장했어요.':'설정은 이번 방문에만 적용돼요. 브라우저가 저장을 허용하지 않아요.');
  if(settings.voice)speak('음성 안내가 켜졌어요.'+(state.result?' '+state.result.name+'으로 추정돼요.':''));
};
function showView(name){
  for(const view of ['scanner','history','guide'])$(view+'View').hidden=view!==name;
  for(const button of document.querySelectorAll('[data-view]')){const active=button.dataset.view===name;button.classList.toggle('active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
  $('pageLabel').textContent={scanner:'색 알아보기',history:'이번에 확인한 색',guide:'사용 가이드'}[name];
  if(name!=='scanner'){cancelCamera();if('speechSynthesis' in window)speechSynthesis.cancel();}
  if(name==='history')renderHistory();
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>showView(button.dataset.view);
function stopTracks(){if(state.stream)state.stream.getTracks().forEach(track=>track.stop());state.stream=null;$('video').srcObject=null;}
function restorePhoto(){ $('video').hidden=true;canvas.hidden=false;$('target').hidden=!state.loaded;$('viewerNote').hidden=false;$('captureActions').hidden=false;$('liveActions').hidden=true;$('loading').hidden=true;$('cameraButton').disabled=false;$('demoWatermark').hidden=!state.demo;if(state.loaded)placeTarget();}
function cancelCamera(){++state.sequence;stopTracks();restorePhoto();}
$('closeCamera').onclick=()=>{cancelCamera();message('카메라를 닫았어요.');};
$('cancelCamera').onclick=()=>{cancelCamera();message('카메라 요청을 취소했어요.');};
$('cameraButton').onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){message('이 환경에서는 카메라 미리보기를 지원하지 않아요. HTTPS 주소에서 열거나 사진 불러오기를 이용해 주세요.',true);return;}
  cancelCamera();const sequence=++state.sequence;$('loading').hidden=false;$('cameraButton').disabled=true;
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600}},audio:false});
    if(sequence!==state.sequence){stream.getTracks().forEach(track=>track.stop());return;}
    state.stream=stream;$('video').srcObject=stream;await $('video').play();
    if(sequence!==state.sequence)return;
    $('loading').hidden=true;$('video').hidden=false;canvas.hidden=true;$('target').hidden=true;$('viewerNote').hidden=true;$('demoWatermark').hidden=true;$('captureActions').hidden=true;$('liveActions').hidden=false;
    state.calibrating=false;balanceUI();message('대상을 가운데에 놓고 지금 촬영하기를 눌러 주세요.',true);
  }catch(error){
    if(sequence!==state.sequence)return;stopTracks();restorePhoto();
    const reason=error.name==='NotAllowedError'?'카메라 권한이 허용되지 않았어요. 브라우저의 사이트 권한을 확인하거나 사진을 불러와 주세요.':error.name==='NotFoundError'?'카메라를 찾지 못했어요. 사진 불러오기로 사용할 수 있어요.':'카메라를 열지 못했어요. 다른 앱에서 카메라를 사용 중인지 확인하거나 사진을 불러와 주세요.';
    message(reason,true);
  }
};
function displayImage(image,width,height,{demo=null}={}){
  cancelCamera();const ratio=Math.min(1,1600/Math.max(width,height));canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  state.imageData=ctx.getImageData(0,0,canvas.width,canvas.height);state.loaded=true;state.demo=demo;state.point=demo==='map'?{x:.5,y:.729}:{x:.5,y:.5};state.gains=[1,1,1];state.reference=false;state.calibrating=false;state.result=null;
  $('sourceBadge').textContent=demo?'체험 이미지':'내 사진';$('demoWatermark').hidden=!demo;
  document.querySelectorAll('[data-demo]').forEach(button=>{const active=button.dataset.demo===demo;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  balanceUI();placeTarget();if(state.configured)analyze();
}
async function loadDemo(kind){const sequence=++state.sequence;stopTracks();restorePhoto();try{const image=new Image();image.src=demoSource(kind);await image.decode();if(sequence!==state.sequence)return;displayImage(image,image.naturalWidth,image.naturalHeight,{demo:kind});message(kind==='map'?'체험용 가상 노선도예요. 실제 지하철 노선도는 아니에요.':'체험용 옷 이미지예요. 오른쪽 아래의 흰색 카드로 보정도 체험할 수 있어요.');}catch{message('체험 이미지를 불러오지 못했어요. 사진 불러오기로 이용해 주세요.');}}
for(const button of document.querySelectorAll('[data-demo]'))button.onclick=()=>loadDemo(button.dataset.demo);
$('shutterButton').onclick=()=>{const video=$('video');if(!video.videoWidth||video.readyState<2){message('카메라 화면이 준비되는 중이에요. 잠시 후 다시 촬영해 주세요.');return;}const snapshot=document.createElement('canvas');snapshot.width=video.videoWidth;snapshot.height=video.videoHeight;snapshot.getContext('2d').drawImage(video,0,0);displayImage(snapshot,snapshot.width,snapshot.height);message('촬영했어요. 색이 궁금한 부분을 선택해 주세요.');};
$('fileButton').onclick=()=>$('fileInput').click();
$('fileInput').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  if(file.size>30*1024*1024){message('30MB 이하의 사진을 선택해 주세요.',true);return;}
  cancelCamera();const sequence=++state.sequence,url=URL.createObjectURL(file);
  try{const image=new Image();image.src=url;await image.decode();if(sequence!==state.sequence)return;displayImage(image,image.naturalWidth,image.naturalHeight);message('사진을 불러왔어요. 색이 궁금한 부분을 선택해 주세요.');}
  catch{if(sequence===state.sequence)message('사진을 읽지 못했어요. JPG, PNG, WebP 사진으로 다시 선택해 주세요.',true);}
  finally{URL.revokeObjectURL(url);}
};
function placeTarget(){if(!state.loaded||state.stream||canvas.hidden)return;const area=$('viewer').getBoundingClientRect(),rect=canvas.getBoundingClientRect();$('target').hidden=false;$('target').style.left=(rect.left-area.left+state.point.x*rect.width)+'px';$('target').style.top=(rect.top-area.top+state.point.y*rect.height)+'px';}
function analyze(announce=true){
  if(!state.loaded||!state.configured||state.stream)return;placeTarget();
  const x=Math.min(canvas.width-1,Math.floor(state.point.x*canvas.width)),y=Math.min(canvas.height-1,Math.floor(state.point.y*canvas.height));
  try{
    const current=sample(state.imageData.data,canvas.width,canvas.height,x,y,state.calibrating?[1,1,1]:state.gains);
    if(state.calibrating){if(current.spread>45)throw new Error('여러 색이 섞인 기준이에요. 균일한 흰색 물체의 안쪽을 선택해 주세요.');state.gains=whiteBalance(current.raw);state.reference=true;state.calibrating=false;state.result=null;balanceUI();$('resultBody').hidden=true;$('resultEmpty').hidden=false;$('qualityText').textContent='보정할 기준을 선택했어요. 이제 색이 궁금한 곳을 눌러 주세요.';message('흰색 기준 보정을 적용했어요. 색이 궁금한 곳을 다시 선택해 주세요.',true);return;}
    state.result=current;renderResult();recordHistory(current);if(announce&&state.settings.voice)speak(current.name+'으로 추정돼요. '+current.warnings.join(' '));
  }catch(error){if(!state.calibrating){state.result=null;$('resultBody').hidden=true;$('resultEmpty').hidden=false;$('qualityText').textContent=error.message;}message(error.message,true);}
}
function renderResult(){
  const result=state.result;if(!result)return;const {text,voice}=state.settings;
  $('resultBody').hidden=false;$('resultEmpty').hidden=true;$('resultBody').classList.toggle('voice-only',!text);
  $('colorPreview').style.backgroundColor=result.hex;$('colorHexBadge').textContent=result.hex;$('colorHexBadge').hidden=!text;
  $('colorName').textContent=result.name;$('colorName').hidden=!text;$('voiceMessage').hidden=text;$('colorValues').hidden=!text;
  $('hexValue').textContent=result.hex;$('rgbValue').textContent=result.rgb.join(', ');$('speakButton').hidden=!voice;
  $('qualityNote').classList.toggle('warning',result.warnings.length>0);$('qualityText').textContent=result.warnings.join(' ')||(state.reference?'흰색 기준 보정을 적용한 분석값이에요.':'선택한 부분의 색이 비교적 고르게 보여요.');
  canvas.setAttribute('aria-label','분석할 사진. '+(text?result.name+'으로 추정돼요. ':'')+'방향키로 위치를 옮기고 Enter로 확인할 수 있어요.');
}
$('speakButton').onclick=()=>{if(state.result)speak(state.result.name+'으로 추정돼요. '+state.result.warnings.join(' '));};
canvas.onclick=event=>{const rect=canvas.getBoundingClientRect();state.point={x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};analyze();};
canvas.onkeydown=event=>{const moves={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]};if(moves[event.key]){event.preventDefault();const [dx,dy]=moves[event.key];state.point={x:Math.max(0,Math.min(1,state.point.x+dx)),y:Math.max(0,Math.min(1,state.point.y+dy))};placeTarget();}else if(['Enter',' '].includes(event.key)){event.preventDefault();analyze();}};
function balanceUI(){ $('viewer').classList.toggle('calibrating',state.calibrating);$('balanceButton').textContent=state.calibrating?'기준 선택 취소':'흰색 기준 보정';$('balanceReset').hidden=!state.reference;$('balanceDescription').textContent=state.calibrating?'사진에서 실제 흰색인 물체를 선택하세요. 다른 색은 보정 오차를 만들어요.':state.reference?'흰색 기준 보정 적용 중 · 원본 사진은 그대로 보여드려요.':'사진 속 실제 흰색 물체를 기준으로 색을 보정해 보세요.';$('viewerNote').textContent=state.calibrating?'실제로 흰색인 부분을 선택하세요':'⌖  색이 궁금한 곳을 눌러보세요';}
$('balanceButton').onclick=()=>{if(!state.loaded||state.stream){message('사진을 먼저 촬영하거나 불러와 주세요.',true);return;}state.calibrating=!state.calibrating;balanceUI();message($('balanceDescription').textContent,true);canvas.focus();};
$('balanceReset').onclick=()=>{state.reference=false;state.gains=[1,1,1];state.calibrating=false;balanceUI();analyze();message('흰색 기준 보정을 해제했어요.');};
function recordHistory(result){const last=state.history[0];if(last&&last.hex===result.hex&&last.corrected===state.reference)return;state.history.unshift({name:result.name,hex:result.hex,corrected:state.reference,time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}),demo:!!state.demo});state.history=state.history.slice(0,24);}
function renderHistory(){
  const list=$('historyList');list.replaceChildren();$('clearHistory').disabled=state.history.length===0;
  if(!state.history.length){const p=document.createElement('p');p.className='history-empty';p.textContent='아직 확인한 색이 없어요. 사진에서 궁금한 곳을 선택해 보세요.';list.append(p);return;}
  for(const item of state.history){const card=document.createElement('article');card.className='history-item';const swatch=document.createElement('div');swatch.className='history-swatch';swatch.style.background=item.hex;swatch.hidden=!state.settings.text;const title=document.createElement('h2');title.textContent=state.settings.text?item.name:'음성으로 색 확인';const meta=document.createElement('p');meta.textContent=(state.settings.text?item.hex+' · ':'')+item.time+(item.demo?' · 체험 이미지':'')+(item.corrected?' · 보정 적용':'');card.append(swatch,title,meta);if(state.settings.voice){const button=document.createElement('button');button.className='button speech';button.textContent='색 이름 듣기';button.onclick=()=>speak(item.name+'으로 추정돼요.');card.append(button);}list.append(card);}
}
$('clearHistory').onclick=()=>{state.history=[];renderHistory();message('이번에 확인한 색 목록을 비웠어요.');};
new ResizeObserver(placeTarget).observe($('viewer'));
window.addEventListener('pagehide',()=>{cancelCamera();if('speechSynthesis' in window)speechSynthesis.cancel();});
updateMode();loadDemo('shirt');if(!state.configured)openSettings();

