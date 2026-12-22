// No SDK, storage, subscription or messaging with the installed app.
// Read the live permission in this tab only, even after a successful callback.
(function(){
'use strict';
const button=document.getElementById('request');
const heading=document.getElementById('heading'),message=document.getElementById('message');
const browser=document.getElementById('browser');
function show(title,body,label=''){
  heading.textContent=title;
  message.textContent=body;
  button.hidden=!label;
  button.textContent=label;
}
const ua=navigator.userAgent;
const names={chrome:'Chrome',samsung:'삼성 인터넷'};
const embedded=/KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(ua);
const app=navigator.standalone===true||['standalone','minimal-ui','window-controls-overlay'].some(m=>matchMedia('(display-mode: '+m+')').matches);
const family=/SamsungBrowser\//i.test(ua)?'samsung':
  /Chrome\//i.test(ua)&&!/(?:EdgA?|Whale|OPR|YaBrowser)\//i.test(ua)?'chrome':'';
// Pasting a second address into the same tab can change only its fragment.
// Re-evaluate the browser check without carrying over a pending request.
window.addEventListener('hashchange',()=>location.reload());
const expected=location.hash==='#samsung'?'samsung':location.hash==='#chrome'?'chrome':'';
const target=names[expected]||'에디핀을 설치한 브라우저';
if(window.top!==window||embedded||app||!/Android/i.test(ua)||!family||!expected||family!==expected){
  show('설치한 브라우저에서 열어 주세요','홈 화면의 에디핀에서 확인 주소를 복사한 뒤 '+target+' 일반 탭의 주소창에 붙여 넣어 주세요.');
  return;
}
browser.textContent=target+' · 일반 탭';
if(!window.isSecureContext||!window.Notification||typeof Notification.requestPermission!=='function'||
   !navigator.serviceWorker||!window.PushManager){
  show('이 탭에서 알림을 요청할 수 없어요',target+'을 최신 버전으로 업데이트하고 일반 탭에서 열어 주세요.');
  return;
}
const steps=family==='samsung'?'삼성 인터넷 메뉴 → 설정 → 사이트 및 다운로드 → 사이트 알림에서 briefing.hmedit.com을 확인하세요.':
  '주소창 옆 사이트 정보 → 권한 → 알림에서 이 사이트를 확인하세요. 작은 알림 요청이 표시될 수도 있어요.';
let pending=null,last;
function refresh(reason){
  const live=Notification.permission;
  if(pending&&live==='default'&&!reason)return;
  if(!pending&&last===live&&!reason)return;
  if(pending){
    clearInterval(pending.poll);
    clearTimeout(pending.slow);
    clearTimeout(pending.timeout);
    pending=null;
  }
  last=live;
  button.disabled=false;
  if(live==='granted'){
    show('이 탭에서 알림을 허용했어요','홈 화면에서 에디핀을 다시 열어 주세요. 앱에서도 허용이 확인되면 ‘신청 마치기’를 눌러 주세요. 앱에 반영되지 않으면 에디핀 아이콘을 길게 눌러 앱 정보의 알림 설정을 확인해 주세요.');
  }else if(live==='denied'){
    show('사이트 알림이 차단돼 있어요',steps+' 휴대폰 설정 → 알림 → 앱 알림에서 '+target+' 알림도 확인하세요.');
  }else if(reason){
    show('아직 허용을 확인하지 못했어요',steps,'허용 창 다시 요청');
  }else{
    show('사이트 알림을 허용해 주세요','아래 버튼을 누른 뒤 브라우저의 알림 요청에 ‘허용’을 선택해 주세요.','알림 허용 요청');
  }
}
function check(){refresh();}
button.onclick=()=>{
  if(pending||Notification.permission!=='default'){check();return;}
  if(document.hidden||navigator.userActivation?.isActive===false)return;
  const attempt=pending={};
  const reply=value=>queueMicrotask(()=>settle(value));
  try{
    const result=Notification.requestPermission(reply);
    if(result&&typeof result.then==='function')result.then(reply,()=>reply('error'));
  }catch{reply('error');}
  button.disabled=true;
  show('알림 요청을 확인해 주세요','허용 창이 보이면 ‘허용’을 눌러 주세요.','권한 확인 중…');
  attempt.poll=setInterval(check,500);
  attempt.slow=setTimeout(()=>{if(pending===attempt)message.textContent=steps;},4000);
  attempt.timeout=setTimeout(()=>{if(pending===attempt)refresh('timeout');},45000);
  function settle(value){
    if(pending!==attempt)return;
    refresh(value==='granted'?undefined:'closed');
  }
  check();
};
document.addEventListener('visibilitychange',check);
window.addEventListener('pageshow',check);
window.addEventListener('focus',check);
try{
  navigator.permissions?.query({name:'notifications'}).then(state=>state.addEventListener('change',check)).catch(()=>{});
}catch{}
check();
})();
