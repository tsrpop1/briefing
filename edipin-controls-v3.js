/* Edipin issue links and optional web push. No contact access or referral tracking. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
const show=(node,txt)=>{ node.textContent=txt;node.hidden=!txt; };
const hint=txt=>{
  show(el('pushHelp'),txt);
  if(txt&&el('pushDialog').open&&!el('applyActions').hidden)
    el('applyActions').scrollIntoView?.({block:'nearest'});
};
const share=el('shareIssue'),copy=el('copyIssue'),manual=el('manualLink');
const date=document.querySelector('header.band.mast .dt').textContent.match(/(20\d{2})\.\s*(\d{2})\.\s*(\d{2})/);
if(date){
  const url='https://briefing.hmedit.com/archive/'+date.slice(1).join('-')+'.html?via=share';
  const data={url};
  let timer;
  const say=t=>{
    clearTimeout(timer);show(el('shareHelp'),t);
    if(t&&manual.hidden)timer=setTimeout(()=>show(el('shareHelp'),''),2500);
  };
  const fallback=()=>{manual.value=url;manual.hidden=false;manual.focus();manual.select();say('주소를 길게 누르거나 선택해 복사하세요.');};
  manual.onclick=()=>manual.select();
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(url);manual.hidden=true;say('이 호의 링크를 복사했습니다.');}
    catch(e){fallback();}
  };
  const sheet=el('shareDialog'),chat=el('chatCopy'),sms=el('textShare'),tip=el('shareTip'),field=el('sheetLink');
  const close=el('closeShare'),external=el('externalShare'),instructions=tip.textContent;
  const iosDevice=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  sms.href=(iosDevice?'sms:&body=':'sms:?body=')+encodeURIComponent(url);
  sms.onclick=()=>{tip.textContent='문자 앱이 열리지 않거나 주소가 비어 있으면 링크를 복사해 붙여넣으세요.';};
  el('issueName').textContent=date.slice(1).join('. ')+' · '+document.querySelector('header.band.mast h1').textContent.trim();
  field.value=url;field.onclick=()=>field.select();
  if(/KAKAOTALK/i.test(navigator.userAgent)){
    external.hidden=false;
    external.onclick=()=>{location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(url);};
  }
  chat.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url);
      field.hidden=true;
      tip.textContent='링크를 복사했습니다. 카카오톡 대화방에 붙여넣어 보내세요.';
    }catch(e){
      field.hidden=false;field.focus();field.select();
      tip.textContent='아래 주소를 길게 눌러 복사한 다음 카카오톡 대화방에 붙여넣으세요.';
    }
  };
  function openSheet(){
    if(sheet.open)return;
    tip.textContent=instructions;field.hidden=true;
    if(typeof sheet.showModal==='function')sheet.showModal();
    else{sheet.classList.add('legacy');sheet.setAttribute('open','');sheet.open=true;}
    close.focus({preventScroll:true});
  }
  function closeSheet(){
    if(!sheet.open)return;
    if(typeof sheet.close==='function')sheet.close();
    else{sheet.removeAttribute('open');sheet.open=false;}
    share.focus({preventScroll:true});
  }
  close.onclick=closeSheet;
  sheet.onclick=e=>{if(e.target===sheet)closeSheet();};
  sheet.oncancel=e=>{e.preventDefault();closeSheet();};
  share.onclick=async()=>{
    say('');manual.hidden=true;
    try{
      if(typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(data))){
        await navigator.share(data);
        return;
      }
    }catch(e){if(e.name==='AbortError')return;}
    openSheet();
  };
}else{copy.hidden=share.hidden=true;}
const btn=el('pushBtn'),panel=el('enrol'),label=el('pushLabel'),renew=el('pushRenew');
const submit=el('confirmPush'),cancel=el('closePush'),boxes=['agreeData','agreeTransfer','agreeAd'].map(el);
const dialog=el('pushDialog'),title=el('pushTitle'),detail=el('pushDetail');
const keep=el('keepPush'),stop=el('confirmStop'),done=el('donePush'),stopLink=el('stopExisting');
let busy=false,unsub=false,service=null,mode='',opener=null;
const allPush=el('pushAll');
function syncAllPush(){
  if(!allPush)return;
  allPush.checked=boxes.every(c=>c.checked);
  allPush.indeterminate=!allPush.checked&&boxes.some(c=>c.checked);
}
if(allPush){
  allPush.onchange=()=>{boxes.forEach(c=>c.checked=allPush.checked);syncAllPush();hint('');};
  boxes.forEach(box=>box.onchange=()=>{syncAllPush();hint('');});
}
let copyAttempt=0,stopTabRequest=null;
const reset=()=>{++copyAttempt;dialog.classList.remove('permissionStep');boxes.forEach(c=>c.checked=false);syncAllPush();el('pushPrivacy').open=false;hint('');};
let cancelPermissionWait=null,stopPermissionHelp=null;
function closeDialog(){
  if(busy){
    if(!cancelPermissionWait)return;
    cancelPermissionWait();
  }
  cancelHandoff();
  stopPermissionHelp?.();
  stopTabRequest?.();
  if(dialog.open){
    if(typeof dialog.close==='function')dialog.close();
    else{dialog.removeAttribute('open');dialog.open=false;}
  }
  mode='';reset();
  if(opener){(opener.hidden?(btn.hidden?copy:btn):opener).focus({preventScroll:true});opener=null;}
}
function display(next,heading,description){
  mode=next;reset();
  el('homeManage')?.remove();
  guide.hidden=true;launch.hidden=true;chromePanel.hidden=true;
  done.textContent='확인';done.onclick=closeDialog;
  title.textContent=heading;detail.textContent=description;
  panel.hidden=el('applyActions').hidden=next!=='apply';
  el('stopActions').hidden=next!=='stop';
  el('doneActions').hidden=next!=='done';
  if(!dialog.open){
    opener=document.activeElement;
    if(typeof dialog.showModal==='function')dialog.showModal();
    else{dialog.setAttribute('open','');dialog.open=true;dialog.classList.add('legacy');}
  }
  dialog.scrollTop=0;
  (next==='stop'?keep:next==='done'?done:title).focus({preventScroll:true});
}
const notice=txt=>display('done','알림 안내',txt);
dialog.oncancel=e=>{e.preventDefault();closeDialog();};
dialog.onclick=e=>{if(e.target===dialog)closeDialog();};
cancel.onclick=keep.onclick=done.onclick=closeDialog;
window.addEventListener('pagehide',closeDialog);
const ua=navigator.userAgent;
const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// Keep installation independent of notification permission and the consent receipt.
const kakao=/KAKAOTALK/i.test(ua);
const embedded=kakao||/NAVER|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(ua);
const installedMode=()=>navigator.standalone===true||['standalone','minimal-ui','window-controls-overlay'].some(m=>matchMedia('(display-mode: '+m+')').matches);
const mobile=kakao||ios||/Android|Mobi/i.test(ua)||navigator.userAgentData?.mobile===true;
const needsIcon=mobile&&!installedMode();
let offer=null,installed=installedMode(),asking=false;
if(needsIcon){
  // The dialog must remain visible over the first screen, outside the hidden article.
  const layer=document.createElement('div');
  layer.id='edipin-modal-layer';layer.className='push';layer.style.display='contents';
  document.body.appendChild(layer);layer.appendChild(dialog);
}
const inAppHelp=ios?'Safari':'Chrome 또는 삼성 인터넷';
const homeUrl=location.origin+'/?install=1';
const homeLink=document.createElement('button');
homeLink.type='button';homeLink.id='edipinHome';homeLink.textContent='홈 화면에 추가';
homeLink.setAttribute('aria-haspopup','dialog');
homeLink.hidden=installed;
homeLink.dataset.needsIcon=needsIcon?'yes':'no';
homeLink.dataset.kakao=kakao?'yes':'no';
stopLink.before(homeLink);
const style=document.createElement('style');
style.textContent=`
#edipinHome{display:block;margin:16px auto 0;min-height:44px;padding:9px 20px;font:inherit;font-size:14px;font-weight:700;color:var(--tt);border:1px solid var(--line);border-radius:12px;cursor:pointer;background:var(--card)}
#edipinHome[hidden]{display:none}
#homeGuide{margin:14px 0 0;padding:14px;border:1px solid #087f7828;border-radius:14px;background:var(--bg);color:var(--ink)}
#homeGuide .homeHead{display:flex;align-items:center;gap:11px;font-size:16px;line-height:1.4}
#homeGuide img{width:42px;height:42px;border-radius:11px}
#homeGuide .homeHead small{display:block;color:var(--sub);font-weight:500;font-size:12px}
#homeGuide button{width:100%;margin-top:10px;font-size:14px}
#homeGuide ol{padding:0 0 0 20px;margin:10px 0 0;font-size:14px;line-height:1.58}
#homeGuide li+li{margin-top:6px}
#homeGuide li::marker{color:var(--tt);font-weight:700}
#homeGuide #homeStatus{font-size:13px;line-height:1.5}
#homeGuide #copyHome{background:transparent;color:var(--tt);border:1px solid #83b8b1}
#homeGuide #manualHome{width:100%;font:14px sans-serif;padding:10px 6px;margin:8px 0 0;background:white;color:#143c48;border:1px solid #83b8b1;border-radius:6px}
#homeGuide a{color:var(--tt)}
#chromePanel button{width:100%;margin-top:10px}
#chromePanel #otherInstall{background:transparent;color:var(--tt);border:0;text-decoration:underline}
#chromePanel #chromeAddress,#pushDialog #chromeRecoveryAddress{width:100%;font-size:16px;padding:8px;margin-top:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
#pushDialog:has(#chromePanel:not([hidden])) #donePush{color:var(--tt);background:transparent;border-color:var(--line)}
#pushDialog #doneActions:has(#openEdipin:not([hidden])) #donePush{background:transparent;color:var(--tt);border-color:var(--line);flex-grow:1}
#pushDialog #openEdipin{flex-grow:3}
#pushDialog.permissionStep #enrol,#pushDialog.permissionStep #pushDetail{display:none}
#pushDialog #permissionOptions{display:none}
#pushDialog.permissionStep #permissionOptions{display:block}
#pushDialog.permissionStep #pushHelp{font-weight:500;color:var(--ink);word-break:keep-all}
#pushDialog #permissionOptions button{width:100%;color:var(--tt);background:transparent;font-size:14px;margin-top:12px}
#pushDialog #openPermissionTab{display:block;padding:12px 8px;text-align:center;border-radius:12px;background:var(--teal);color:white;margin-top:10px;font-size:15px;font-weight:700;text-decoration:none}
#pushDialog #permissionOptions #copyPermissionUrl{margin-top:6px}
#homeGuide #tabNotice{font-size:13px;line-height:1.5}
#homeGuide #tabRequest{color:var(--tt);background:var(--card)}
#pushDialog #permissionContext{font-size:13px;color:var(--tt);font-weight:600}
#pushDialog #manualPermissionUrl{width:100%;padding:10px 6px;margin-top:8px;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px}
#pushDialog #permissionOptions #editConsent{border:0;text-decoration:underline;font-weight:500;margin-top:0}
#pushDialog #permissionGuideBox summary{cursor:pointer;min-height:36px;line-height:36px;color:var(--tt)}
#pushDialog #permissionGuideBox{padding:4px 12px}
#pushDialog #permissionSteps{padding:4px 0 10px;white-space:pre-line;word-break:keep-all;font-size:14px;line-height:1.65}
#pushDialog #permissionOrigin{font-size:12px;color:var(--sub);margin-top:6px}
#pushDialog.permissionStep #applyActions{margin-top:12px;position:sticky;bottom:0;background:var(--card);padding:8px 0;z-index:1}
#pushDialog.permissionStep{scroll-padding-bottom:72px}
#homeGuide summary{margin-top:9px;color:var(--tt);font-size:14px}
`;
document.head.appendChild(style);
const guide=document.createElement('div');
guide.id='homeGuide';guide.hidden=true;
guide.innerHTML=`<div class="homeHead"><img width="42" height="42" src="/edipin-lens-192.png" alt=""><b><span id="homeHeading">홈 화면에 추가</span><small>에디핀의 아침노트</small></b></div>
<button type="button" class="primary" id="installApp" hidden>홈 화면에 추가하기</button>
<button type="button" id="copyHome" hidden>설치 주소 복사</button>
<input type="text" readonly hidden id="manualHome" aria-label="설치 주소">
<p id="homeStatus" role="status" hidden></p>
<div id="tabPermission" hidden>
  <button type="button" id="tabRequest">이 브라우저에서 알림 허용 요청</button>
  <p id="tabNotice" role="status"></p>
</div>
<details id="homeSteps"><summary>홈 화면에 추가하는 방법</summary><ol></ol></details>`;
detail.after(guide);
const action=el('installApp'),steps=el('homeSteps'),status=el('homeStatus');
const copyHome=el('copyHome'),manualHome=el('manualHome');
copyHome.hidden=!embedded;
copyHome.onclick=async()=>{
  try{
    await navigator.clipboard.writeText(homeUrl);
    manualHome.hidden=true;show(status,'주소를 복사했습니다. '+inAppHelp+' 주소창에 붙여넣어 주세요.');
  }catch{
    manualHome.value=homeUrl;manualHome.hidden=false;manualHome.focus();manualHome.select();
    show(status,'주소를 길게 눌러 복사한 뒤 '+inAppHelp+'에서 열어 주세요.');
  }
};
manualHome.onclick=()=>manualHome.select();
const samsung=/SamsungBrowser/i.test(ua);
const android=/Android/i.test(ua);
// Use capability checks to decide what can run. Browser labels are hints for
// the instructions only. Do not infer the phone manufacturer from the browser.
const browserRules=[
  [/SamsungBrowser\/(\d+)/i,'삼성 인터넷'],[/Edg(?:A|iOS)?\/(\d+)/i,'Edge'],
  [/Whale\/(\d+)/i,'웨일'],[/OPR\/(\d+)/i,'Opera'],[/YaBrowser\/(\d+)/i,'Yandex'],
  [/(?:Firefox|FxiOS)\/(\d+)/i,'Firefox'],[/(?:Chrome|CriOS)\/(\d+)/i,'Chrome'],
  [/Version\/(\d+).*Safari\//i,'Safari']
];
const browserMatch=browserRules.find(([pattern])=>pattern.test(ua));
const browserName=kakao?'카카오톡':embedded?'앱 내 브라우저':
  browserMatch?.[1]||(ios&&installed?'홈 화면 웹 앱':'웹 브라우저');
const browserVersion=embedded?'':browserMatch?.[0].exec(ua)?.[1]||'';
const chromeAndroid=android&&browserName==='Chrome';
// Android does not expose the default browser. Route by the current surface.
// Never transfer the incoming URL, a referral query, identifiers or consent.
const chromeHome='https://briefing.hmedit.com/?install=1';
const chromeIntent='intent://briefing.hmedit.com/?install=1#Intent;scheme=https;package=com.android.chrome;'+
  'action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;'+
  'S.browser_fallback_url='+encodeURIComponent(chromeHome)+';end';
function hasEnrollment(){
  try{return JSON.parse(localStorage.getItem('edipin.web.consent.v1')||'null')?.on===true;}
  catch{return false;}
}
const chromeFirst=needsIcon&&android&&!ios&&(kakao||samsung)&&!hasEnrollment();
homeLink.dataset.chromeFirst=chromeFirst?'yes':'no';
const chromePanel=document.createElement('div');
chromePanel.id='chromePanel';chromePanel.hidden=true;
chromePanel.innerHTML=`<button type="button" class="primary" id="tryChrome">Chrome에서 설치하기</button>
<button type="button" id="copyChrome">설치 주소 복사</button>
<input type="text" readonly hidden id="chromeAddress" aria-label="Chrome에 붙여 넣을 설치 주소">
<p hidden role="status" id="chromeStatus"></p>
<button type="button" id="otherInstall"></button>`;
guide.after(chromePanel);
const chromeAddress=el('chromeAddress'),chromeStatus=el('chromeStatus');
chromeAddress.value=chromeHome;
chromeAddress.onclick=()=>chromeAddress.select();
el('copyChrome').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(chromeHome);
    chromeAddress.hidden=true;
    show(chromeStatus,'복사했어요. Chrome 주소창에 붙여 넣으세요.');
  }catch{
    if(!dialog.open||chromePanel.hidden)return;
    chromeAddress.hidden=false;chromeAddress.focus();chromeAddress.select();
    show(chromeStatus,'주소를 길게 눌러 복사하고 Chrome 주소창에 붙여 넣으세요.');
  }
};
const osName=ios?(/iPhone/.test(ua)?'iPhone':'iPad'):android?'Android':'';
function environmentLabel(){
  return [osName,[browserName,browserVersion].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}
function unsupportedReason(){
  if(!window.isSecureContext)return '보안 연결이 필요합니다. https://briefing.hmedit.com에서 다시 열어 주세요.';
  if(!window.Notification||typeof Notification.requestPermission!=='function'||
     !navigator.serviceWorker||typeof navigator.serviceWorker.getRegistration!=='function'||!window.PushManager){
    if(ios)return '이 환경에서 웹 알림을 사용할 수 없어요. iOS 또는 iPadOS를 업데이트하고 홈 화면의 에디핀 아이콘으로 열어 주세요.';
    if(android)return '이 환경에서 웹 알림을 사용할 수 없어요. Chrome이나 삼성 인터넷을 업데이트한 뒤 일반 모드에서 에디핀을 열어 주세요.';
    return '이 환경에서는 웹 알림을 사용할 수 없어요. 최신 브라우저의 일반 창에서 다시 열어 주세요.';
  }
  return '';
}

// Display mode, not the URL or an install signal, controls access to the mobile note.
const canLaunch=android && needsIcon && !embedded;
const openLink=new URLSearchParams(location.search).get('edipin')==='open';
const returning=canLaunch&&openLink;
const androidApp=android&&installedMode();
const launch=document.createElement('button');
launch.type='button';launch.id='openEdipin';launch.className='primary';
launch.textContent='에디핀 열기';launch.hidden=true;
done.after(launch);
// Invoke the browser synchronously while the original tap still has focus.
// Normalize synchronous callbacks and both forms of the browser API without
// making a second request. The caller checks the live state independently.
function requestFromTap(settle){
  const reply=value=>queueMicrotask(()=>settle(value));
  try{
    if(window.top!==window||document.hidden||navigator.userActivation?.isActive===false){
      reply('error');return;
    }
    const result=Notification.requestPermission(reply);
    if(result&&typeof result.then==='function')result.then(reply,()=>reply('error'));
  }catch{reply('error');}
}

// This Android tab can ask the browser directly even when the installed
// container does not forward permission prompts. Never register from here.
const tabPermission=el('tabPermission'),tabRequest=el('tabRequest'),tabNotice=el('tabNotice');
function renderTabPermission(){
  tabPermission.hidden=!(canLaunch&&(samsung||chromeAndroid)&&window.top===window&&
    !unsupportedReason()&&!asking&&phase!=='checking'&&Notification.permission==='default');
  if(tabPermission.hidden||stopTabRequest)return;
  tabRequest.hidden=tabRequest.disabled=false;
  tabRequest.textContent=browserName+'에서 알림 허용 요청';
  tabNotice.textContent='선택 사항입니다. 사이트 알림만 허용하며 구독은 홈 화면의 에디핀에서 신청합니다.';
}
tabRequest.onclick=()=>{
  if(stopTabRequest||tabPermission.hidden||!dialog.open||mode!=='done'||guide.hidden||asking)return;
  if(Notification.permission!=='default'){renderTabPermission();return;}
  let poll,timeout;
  function stop(){
    clearInterval(poll);clearTimeout(timeout);
    window.removeEventListener('focus',check);
    document.removeEventListener('visibilitychange',check);
    stopTabRequest=null;
    tabRequest.disabled=false;
  }
  function check(){
    if(stopTabRequest!==stop||Notification.permission==='default')return;
    stop();
    tabRequest.hidden=true;
    tabNotice.textContent=Notification.permission==='granted'?
      '사이트 알림이 허용됐어요. 홈 화면의 에디핀을 열고 구독을 신청해 주세요.':
      '이 브라우저에서 알림이 차단되어 있어요. 설치는 계속할 수 있어요.';
  }
  function settle(value){
    if(stopTabRequest!==stop)return;
    check();
    if(stopTabRequest!==stop||value==='granted')return;
    stop();
    tabRequest.textContent='알림 허용 다시 요청';
    tabNotice.textContent='허용이 확인되지 않았어요. 설치는 계속할 수 있어요.';
  }
  stopTabRequest=stop;
  requestFromTap(settle);
  tabRequest.disabled=true;
  tabNotice.textContent='알림 요청에서 허용을 눌러 주세요.';
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  poll=setInterval(check,500);
  timeout=setTimeout(()=>settle('timeout'),45000);
  check();
};
let phase='', probeTimer=0, probeId=0, until=0;
const confirmedText='홈 화면에 설치 완료';
const iconHelp='바로 열리지 않으면 홈 화면의 에디핀 아이콘을 눌러 주세요.';
function renderLaunch(){
  if(phase&&dialog.open&&!chromePanel.hidden){
    chromePanel.hidden=true;guide.hidden=false;
  }
  if(!phase||!dialog.open||mode!=='done'||guide.hidden)return;
  renderTabPermission();
  const waiting=phase==='checking';
  title.textContent=phase==='ready'?confirmedText:waiting?'에디핀 설치 중':'설치를 요청했습니다';
  detail.textContent=waiting?'설치가 완료되었는지 확인하고 있어요.':phase==='ready'?'에디핀을 열고 아침노트를 시작하세요.':'휴대폰에서 설치가 끝나면 아래 버튼을 눌러 주세요.';
  action.hidden=steps.hidden=copyHome.hidden=manualHome.hidden=true;
  el('homeHeading').textContent=waiting?'설치 확인 중':'에디핀';
  show(status,waiting?'':iconHelp);
  done.textContent='닫기';
  launch.hidden=waiting;
  if(!waiting)launch.focus({preventScroll:true});
}
function setPhase(next){
  phase=next;
  homeLink.dataset.launch=next;
  homeLink.disabled=next==='checking';
  homeLink.dispatchEvent(new Event('edipinlaunch'));
  renderLaunch();
}
function stopProbe(){
  ++probeId;clearTimeout(probeTimer);
}
function checkApp(){
  if(!canLaunch||installed||document.hidden||typeof navigator.getInstalledRelatedApps!=='function')return;
  stopProbe();
  const id=probeId;
  const retry=()=>{
    if(id!==probeId||installed||!until)return;
    if(Date.now()>=until){until=0;return;}
    probeTimer=setTimeout(checkApp,1300);
  };
  const timer=setTimeout(()=>{if(id===probeId){retry();++probeId;}},2500);
  Promise.resolve().then(()=>navigator.getInstalledRelatedApps()).then(apps=>{
    if(id!==probeId)return;
    const manifest=location.origin+'/manifest.json';
    if(!apps.some(a=>a.platform==='webapp' && (a.url===manifest||a.url==='/manifest.json')))return retry();
    stopProbe();clearTimeout(waitingTimer);until=0;installed=true;offer=null;homeLink.hidden=true;
    setPhase('ready');
  }).catch(retry).finally(()=>clearTimeout(timer));
}
let waitingTimer=0;
function installAccepted(){
  // Chrome can fire appinstalled before the WebAPK has finished installing.
  if(installed||phase)return;
  offer=null;
  until=Date.now()+45000;
  setPhase('checking');
  waitingTimer=setTimeout(()=>{if(phase==='checking')setPhase('requested');},6500);
  checkApp();
}
function launchApp(){
  if(!canLaunch||!(phase==='ready'||phase==='requested'))return;
  const fallback=location.origin+'/?edipin=open';
  // The OS chooses the installed handler. Never request notification permission here.
  if(!dialog.open)openHome();
  if(mode==='done')show(status,iconHelp);
  try{
    location.href='intent://'+location.host+'/?edipin=open#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url='+encodeURIComponent(fallback)+';end';
  }catch{if(mode==='done')show(status,iconHelp);}
}
launch.onclick=launchApp;
if(canLaunch){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopProbe();else checkApp();});
  window.addEventListener('pagehide',stopProbe);
  window.addEventListener('pageshow',e=>{if(e.persisted)checkApp();});
  checkApp();
}
if(android&&openLink){
  try{
    const url=new URL(location.href);url.searchParams.delete('edipin');
    history.replaceState(history.state,'',url.pathname+url.search+url.hash);
  }catch{}
  if(returning)queueMicrotask(()=>{
    if(!dialog.open){
      display('done','브라우저에서 열렸습니다','설치가 끝났다면 홈 화면의 에디핀 아이콘을 눌러 주세요. 아이콘이 없다면 설치 상태를 확인해 주세요.');
      done.textContent='닫기';
    }
  });
}
const directions=embedded?
  [kakao&&android?'카카오톡 화면 <b>오른쪽 아래 ⋮</b>를 눌러 <b>다른 브라우저로 열기</b>를 선택하세요.':'화면 메뉴에서 <b>다른 브라우저로 열기</b>를 선택하세요.',ios?'Safari에서 <b>공유 → 홈 화면에 추가</b>를 누르세요.':'Chrome이나 삼성 인터넷에서 <b>홈 화면에 추가</b>를 누르세요.']:
 ios?['Safari에서 <b>공유</b>를 누르세요.','<b>홈 화면에 추가</b>를 선택하고, ‘웹 앱으로 열기’가 보이면 켠 뒤 <b>추가</b>를 누르세요.','홈 화면의 <b>에디핀</b> 아이콘으로 열어 알림을 신청해 주세요.']:
 samsung?['삼성 인터넷의 <b>☰ 메뉴</b>를 누르세요.','<b>현재 페이지 추가 → 홈 화면</b>에서 추가하거나 <b>앱 설치</b>를 선택하세요.','설치 후 <b>에디핀 열기</b>를 누르세요. 버튼이 보이지 않으면 홈 화면의 에디핀 아이콘을 눌러 주세요.']:
 android?['Chrome 오른쪽 위의 <b>⋮ 메뉴</b>를 누르세요.','<b>홈 화면에 추가</b> 또는 <b>설치 및 바로가기 만들기</b>를 선택하세요.','<b>설치</b>를 누르세요. 설치 후 <b>에디핀 열기</b>를 누르세요. 버튼이 보이지 않으면 홈 화면의 에디핀 아이콘을 눌러 주세요.']:
 ['컴퓨터에서는 주소창의 <b>설치</b> 아이콘이나 브라우저 메뉴에서 <b>앱 설치</b>를 선택하세요.','휴대폰에는 휴대폰에서 이 페이지를 열고 브라우저 메뉴의 <b>홈 화면에 추가</b>를 선택하세요.'];
steps.querySelector('ol').innerHTML=directions.map(s=>'<li>'+s+'</li>').join('');
function refreshAction(){
  if(phase){renderLaunch();return;}
  if(!chromePanel.hidden&&dialog.open)return;
  renderTabPermission();
  action.hidden=installed||(!kakao&&!offer);
  action.disabled=asking;
  action.textContent=kakao&&!offer?'브라우저로 다시 열기':chromeAndroid?'에디핀 설치하기':'홈 화면에 추가하기';
  if(offer&&needsIcon&&!guide.hidden&&dialog.open){
    title.textContent='에디핀을 설치할 수 있어요';
    detail.textContent='아래 버튼을 누른 뒤 휴대폰의 설치 창에서 확인해 주세요.';
    steps.open=false;
    copyHome.hidden=manualHome.hidden=true;
    show(status,'');
  }
}
function showGuide(expanded){
  guide.hidden=installed;
  if(installed)return;
  refreshAction();
  steps.open=expanded||ios||embedded;
  show(status,expanded||ios||embedded?'':'구독을 마친 뒤에도 추가할 수 있어요.');
}
function installedNow(){
  if(canLaunch){installAccepted();return;}
  installed=true;offer=null;homeLink.hidden=true;
  if(!guide.hidden){
    if(needsIcon){
      title.textContent='홈 화면에서 에디핀을 열어 주세요';
      detail.textContent='휴대폰 홈 화면의 에디핀 아이콘을 눌러 구독 신청을 이어가세요.';
    }
    action.hidden=true;steps.hidden=true;
    show(status,mode==='apply'?'설치가 완료됐습니다. 아래에서 알림 신청을 마쳐 주세요.':'에디핀 설치가 완료됐습니다.');
  }
}
function keepOffer(event){
  if(installed||ios||typeof event.prompt!=='function')return;
  if(phase){
    clearTimeout(waitingTimer);stopProbe();until=0;
    steps.hidden=false;launch.hidden=true;
    el('homeHeading').textContent='홈 화면에 추가';
    setPhase('');
  }
  event.preventDefault();offer=event;refreshAction();
}
window.addEventListener('beforeinstallprompt',keepOffer);
if(window.edipinEarlyOffer){
  window.removeEventListener('beforeinstallprompt',window.edipinEarlyOffer);
  if(window.edipinInstallEvent)keepOffer(window.edipinInstallEvent);
  delete window.edipinInstallEvent;delete window.edipinEarlyOffer;
}
window.addEventListener('appinstalled',installedNow);
action.onclick=async()=>{
  if(asking||installed||phase)return;
  if(kakao&&!offer){launchBrowser();return;}
  const ev=offer;
  offer=null;asking=true;refreshAction();
  try{
    if(!ev)throw Error();
    const result=await ev.prompt()||await ev.userChoice;
    if(installed)return;
    if(result?.outcome==='accepted'){
      if(canLaunch){installAccepted();return;}
      show(status,'설치를 요청했습니다. 설치가 끝나면 홈 화면에서 에디핀 아이콘을 눌러 주세요.');
      steps.open=false;
    }else{
      title.textContent='홈 화면에 추가하기';
      detail.textContent='설치를 취소했습니다. 설치 후 홈 화면 아이콘에서 구독을 신청할 수 있어요.';
      if(kakao)copyHome.hidden=false;
      show(status,'아래 방법으로 다시 추가할 수 있어요.');steps.open=true;
    }
  }catch(e){if(!installed){
    show(status,kakao?'아래 메뉴를 이용하거나 외부 브라우저에서 다시 시도해 주세요.':'브라우저 메뉴에서 직접 추가해 주세요.');
    steps.open=true;if(kakao)copyHome.hidden=false;
  }}
  finally{asking=false;refreshAction();}
};
function openHome(){
  if(busy||dialog.open)return;
  if(phase){
    display('done','에디핀','');
    guide.hidden=false;renderLaunch();return;
  }
  if(installed){
    if(needsIcon)notice('홈 화면에서 에디핀 아이콘을 눌러 열어 주세요.');
    return;
  }
  display('done',embedded?(kakao?'브라우저가 열리지 않았나요?':'브라우저에서 열어 주세요'):needsIcon?'먼저 홈 화면에 추가해 주세요':'에디핀을 홈 화면에 추가하세요',
    embedded?'설치 주소를 복사해 '+inAppHelp+'에서 열거나 아래 메뉴를 이용해 주세요.':
    canLaunch?'설치 후 에디핀을 열면 무료 구독을 신청할 수 있어요.':needsIcon?'홈 화면의 에디핀 아이콘을 열면 구독을 신청할 수 있어요.':
    '아이콘을 누르면 최신 아침노트가 바로 열립니다.');
  showGuide(true);
  if(needsIcon&&offer)refreshAction();
  if(needsIcon){
    done.textContent='닫기';
    if(!embedded&&!offer)show(status,'이미 추가했다면 홈 화면에서 에디핀 아이콘을 눌러 주세요.');
    if(chromeAndroid&&!offer){
      title.textContent='Chrome에서 에디핀 설치하기';
      detail.textContent='아래 순서대로 설치하세요. 설치 버튼이 나타나면 바로 누르셔도 됩니다.';
    }
  }
  if(needsIcon&&!stopLink.hidden&&typeof stopLink.onclick==='function'){
    const manage=document.createElement('button');
    manage.type='button';manage.textContent='기존 알림 해지';
    manage.onclick=()=>{closeDialog();stopLink.click();};
    guide.appendChild(manage);
    manage.id='homeManage';
  }
  if(!needsIcon&&!ios&&!embedded&&!btn.hidden&&window.Notification&&navigator.serviceWorker&&window.PushManager&&typeof btn.onclick==='function'){
    done.textContent='알림 신청으로 이동';
    done.onclick=()=>{closeDialog();btn.click();};
  }
}
// The Kakao handoff must run inside the original tap. Do not redirect on page load.
let handoffTimer=0;
function cancelHandoff(){
  clearTimeout(handoffTimer);handoffTimer=0;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHandoff()});
window.addEventListener('pagehide',cancelHandoff);
function launchBrowser(){
  if(handoffTimer||installed)return;
  const help=()=>{
    cancelHandoff();
    if(!document.hidden&&!installed){
      if(!dialog.open)openHome();
      else show(status,'아래의 설치 주소 복사 또는 카카오톡 메뉴를 이용해 주세요.');
    }
  };
  handoffTimer=setTimeout(help,1650);
  try{location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(homeUrl);}
  catch{help()}
}
// A tap can open Chrome, but Chrome must obtain its own install gesture.
// The HTTPS fallback shows choices only. Never launch an intent on page load.
function chromeChoices(retry){
  if(!chromeFirst||phase||installed||document.hidden)return;
  if(!dialog.open){
    display('done','Chrome에서 에디핀 설치하기','');
    chromePanel.hidden=false;
    chromeAddress.hidden=true;show(chromeStatus,'');
    done.textContent='닫기';
    el('otherInstall').textContent=kakao?'기본 브라우저로 열기':'삼성 인터넷에서 계속하기';
  }
  if(chromePanel.hidden)return;
  title.textContent=retry?'Chrome이 열리지 않았나요?':'Chrome에서 에디핀 설치하기';
  detail.textContent=retry?'설치 주소를 복사해 Chrome 주소창에 붙여 넣으세요.':'기본 브라우저를 바꾸지 않고 Chrome에서 설치를 진행합니다.';
  el('tryChrome').textContent=retry?'Chrome 다시 열기':'Chrome에서 설치하기';
  el('tryChrome').focus({preventScroll:true});
}
function openChrome(onBlocked){
  if(handoffTimer||document.hidden||window.top!==window)return;
  const help=()=>{
    cancelHandoff();
    if(!document.hidden)onBlocked();
  };
  handoffTimer=setTimeout(help,1800);
  try{location.href=chromeIntent;}catch{help();}
}
el('tryChrome').onclick=()=>openChrome(()=>{if(dialog.open)chromeChoices(true);});
el('otherInstall').onclick=()=>{
  cancelHandoff();
  closeDialog();
  if(kakao){launchBrowser();return;}
  openHome();
  if(offer&&dialog.open&&!guide.hidden&&!asking)action.click();
};
homeLink.onclick=()=>{
  if(phase){launchApp();return;}
  if(chromeFirst&&!installed&&!hasEnrollment()){
    openChrome(()=>chromeChoices(true));return;
  }
  if(needsIcon&&kakao&&!installed&&!offer){launchBrowser();return}
  openHome();
  if(needsIcon&&offer&&dialog.open&&!guide.hidden&&!asking)action.click();
};
const wantsHome=new URLSearchParams(location.search).get('install')==='1'&&!location.hash;
if(wantsHome)queueMicrotask(()=>{
  try{
    const url=new URL(location.href);url.searchParams.delete('install');
    history.replaceState(null,'',url.pathname+url.search);
  }catch{}
  if(chromeFirst&&!installed&&!phase)chromeChoices(false);
  else if(!installed||phase)openHome();
});
const guidance='알림을 신청하거나 해지하려면 '+(ios?'사파리에서 추가한 홈 화면 아이콘':'신청에 사용할 브라우저')+'으로 열어 주세요.';
if(location.hash==='#push'&&(embedded||ios&&!installed))notice(guidance+' 문의 02-597-7582');
if(embedded||ios&&!installed){
  label.textContent=embedded?'브라우저로 열기':'홈 화면에 추가';
  btn.onclick=openHome;
  return;
}
const unsupported=unsupportedReason();
if(unsupported){
  if(location.hash==='#push')notice(guidance+' 문의 02-597-7582');
  btn.onclick=()=>{
    if(needsIcon){openHome();return;}
    display('done','알림 지원 확인',unsupported+'\n\n'+environmentLabel()+' [U1]');
    done.textContent='확인';
  };return;
}
const key='edipin.web.consent.v1',tag='edipin_web_ad_v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
const day=t=>Math.floor((t+32400000)/86400000);
const dateStr=t=>new Date(t+32400000).toISOString().slice(0,10).replace(/-/g,'. ');
const denied='알림이 차단돼 있습니다. '+permissionGuide();
const lock=state=>{if(el('pushAll'))el('pushAll').disabled=state;for(const n of [btn,submit,cancel,renew,stopLink,stop,keep,...boxes])n.disabled=state;};
let renewal='';
// Re-evaluate the welcome screen whenever the installed app sees an updated
// permission. A saved consent alone does not mean this installation can push.
let lastPermission,openingReceipt=null,openingTimer=0;
function updateEntry(){
  if(!androidApp)return;
  const ts=read()?.ts;
  const state=!subscribedBeforeBlock()?'welcome':
    openingReceipt?.ts===ts?openingReceipt.state:'article';
  if(homeLink.dataset.entry===state)return;
  homeLink.dataset.entry=state;
  homeLink.dispatchEvent(new Event('edipinentry'));
}
function resolveOpening(receipt,state){
  if(openingReceipt?.state!=='checking'||openingReceipt.ts!==receipt.ts)return;
  clearTimeout(openingTimer);
  openingReceipt={ts:receipt.ts,state};
  updateEntry();
}
// Local, user-initiated diagnostic. Never ask permission, write tags or send a push.
const receiptCheck=(()=>{
  if(!android||!window.MessageChannel||!stopLink.after)return null;
  try{if(!window.caches)return null;}catch{return null;}
  const name='edipin-push-check-v1',key='/__edipin_local_push_check__',week=7*86400000;
  const panel=document.createElement('details'),summary=document.createElement('summary');
  const status=document.createElement('div'),action=document.createElement('button');
  panel.hidden=true;
  panel.style.cssText='text-align:center;font-size:14px;line-height:1.65;word-break:keep-all';
  summary.textContent='알림이 안 오나요?';
  summary.style.cssText='cursor:pointer;line-height:44px;color:var(--tt)';
  status.setAttribute('role','status');
  status.style.whiteSpace='pre-line';
  action.type='button';
  action.style.cssText='background:none;border:0;text-decoration:underline;min-height:44px;color:var(--tt);font:inherit';
  panel.append(summary,status,action);
  stopLink.after(panel);
  let version=0,clear=false;
  function eligible(){
    const saved=read();
    return saved?.on===true&&saved.collection===true&&saved.transfer===true&&saved.webAd===true&&
      saved.ts>0&&saved.ts<=Date.now()&&day(Date.now())-day(saved.ts)<730&&
      Notification.permission==='granted'&&!withdrawalPending();
  }
  async function ready(){
    const reg=await bounded(navigator.serviceWorker.getRegistration('/'),3000,'worker');
    if(!reg?.active)return false;
    const channel=new MessageChannel();
    try{
      const response=new Promise(resolve=>{channel.port1.onmessage=e=>resolve(e.data===name);});
      reg.active.postMessage(name+'?',[channel.port2]);
      return await bounded(response,2500,'update');
    }finally{channel.port1.close();}
  }
  const time=t=>dateStr(t)+' '+new Date(t+32400000).toISOString().slice(11,16)+' (한국 시간)';
  const erase=async()=>{try{await caches.delete(name);}catch{}};
  async function show(command){
    const seq=++version;
    action.hidden=true;
    status.textContent='이 브라우저의 수신 기록을 확인하고 있습니다.';
    try{
      if(command==='clear')await caches.delete(name);
      if(seq!==version||!panel.open||!eligible())return;
      if(command==='start'){
        const active=await ready();
        if(seq!==version||!panel.open)return;
        if(!active){
          status.textContent='점검을 준비하지 못했습니다. 앱을 닫았다가 다시 열어 주세요.';
          return;
        }
        const cache=await caches.open(name);
        if(seq!==version||!panel.open||!eligible())return;
        await cache.put(key,new Response(JSON.stringify({start:Date.now(),last:0})));
        if(!eligible()){await erase();return;}
      }
      const entry=await caches.match(key,{cacheName:name});
      const {start,last}=entry?await entry.json():{};
      if(seq!==version||!eligible())return;
      const now=Date.now();
      clear=Number.isSafeInteger(start)&&start>=read().ts&&start<=now&&now-start<week;
      let note;
      if(!clear){
        if(entry)await caches.delete(name);
        note='점검을 시작하면 7일 안에 이 브라우저에 처음 도착한 푸시 시각과 점검 시작 시각만 이 기기에 저장합니다. 7일 뒤 다시 열면 기록을 지웁니다. 외부로 보내지 않습니다. 시험 알림 없이 다음 정규 알림을 기다려 주세요.';
      }else if(Number.isSafeInteger(last)&&last>=start&&last<=now){
        note='브라우저가 푸시를 받은 시각\n'+time(last)+'\n휴대폰 화면에 표시됐는지는 별도로 확인해야 합니다.';
      }else{
        note='점검 시작 '+time(start)+'\n아직 도착 기록이 없습니다. 다음 정규 발송 후 다시 열어 주세요. 기록만으로 미수신을 단정할 수 없습니다.';
      }
      if(seq!==version)return;
      status.textContent=browserName+'\n'+note;
      action.textContent=clear?'점검 종료 및 기록 삭제':'이 기기에서 점검 시작';
      action.hidden=false;
    }catch{
      if(seq===version)status.textContent='점검 상태를 확인하지 못했습니다. 앱을 닫았다가 다시 열어 주세요. 알림 신청 상태는 바뀌지 않습니다.';
    }
  }
  action.onclick=()=>void show(clear?'clear':'start');
  panel.ontoggle=()=>{if(panel.open)void show();else version++;};
  return ()=>{
    version++;
    try{panel.hidden=!eligible();}catch{panel.hidden=true;}
    if(panel.hidden){panel.open=false;status.textContent='';void erase();}
    else{
      // Storage does not expire automatically. Clean stale checks on the next visit.
      const seq=version;
      void caches.match(key,{cacheName:name}).then(async entry=>{
        if(!entry)return;
        const {start}=await entry.json();
        if(seq===version&&(!Number.isSafeInteger(start)||start<read()?.ts||Date.now()-start>=week))
          await erase();
      }).catch(()=>{});
      if(panel.open)void show();
    }
  };
})();
function render(){
  const r=read(),permitted=Notification.permission==='granted';
  const known=r&&Number.isFinite(r.ts)&&r.ts>0&&r.ts<=Date.now();
  const age=known?day(Date.now())-day(r.ts):Infinity;
  unsub=!!(known&&r.on===true);
  btn.hidden=unsub;
  renew.hidden=!(unsub&&(age>=700||!permitted));
  renew.textContent=age>=730||!permitted?'다시 신청':'동의 갱신';
  try{receiptCheck?.();}catch{}
  stopLink.hidden=!unsub&&(!!known||!permitted);
  stopLink.textContent=unsub?'알림 해지':'기존 알림 해지';
  // Only the installer's Open link waits briefly for the existing local
  // push check. Do not wait on the network or the OneSignal SDK.
  if(androidApp&&openLink&&lastPermission===undefined&&subscribedBeforeBlock()&&
     health&&navigator.onLine!==false&&location.hash!=='#push'){
    openingReceipt={ts:r.ts,state:'checking'};
    openingTimer=setTimeout(()=>resolveOpening(r,'article'),2000);
  }
  lastPermission=Notification.permission;
  updateEntry();
  if(!busy)void checkConnection();
  renewal='';
  if(unsub){
    const expires=dateStr((day(r.ts)+730)*86400000-32400000);
    renewal='에이치메디톡 광고성 웹 푸시 수신동의일 '+dateStr(r.ts)+'\n'+(age>=730?'수신 기간이 만료되었습니다.':expires+'부터 발송이 중단됩니다.')+'\n';
    if(age>=700&&age<730)renewal+='계속 받으려면 동의를 갱신해 주세요. 하단 ‘알림 해지’에서 무료로 철회할 수 있습니다.\n';
  }
}
function open(){
  if(busy||dialog.open)return;
  if(needsIcon){openHome();return;}

  const updating=unsub&&renew.textContent==='동의 갱신';
  submit.textContent=updating?'동의하고 갱신하기':'동의하고 신청하기';
  display('apply',updating?'아침 알림 수신동의 확인':unsub?'아침 알림 다시 신청':'아침 알림 신청',renewal+'법정공휴일을 제외한 월~금 오전 8시 30분에 에이치메디톡이 전날~당일 오전 주요 소식과 컨설팅 안내를 보내드립니다. 정규 알림이 예약·발송되지 않은 날에는 오전 8시 50분에 대신 발송할 수 있습니다. 하루 최대 1회입니다.');
  showGuide(false);
  preflight();
}
// Only inspect the current environment. A prompt must remain synchronous
// with the user's own consent tap. No SDK enrollment from focus/online.
function withdrawalPending(){
  const saved=read();
  return saved?.on===true&&localStorage.getItem(stopKey)===String(saved.ts);
}
function preflight(){
  if(!dialog.open||mode!=='apply'||busy||stopPermissionHelp||document.hidden)return;
  if(Notification.permission==='denied'){
    permissionHelp('denied',boxes.every(c=>c.checked));
    return;
  }
  if(navigator.onLine===false){
    hint('인터넷 연결을 기다리고 있어요. 연결되면 이 화면에서 계속할 수 있습니다. [N1]');
    return;
  }
  try{
    if(withdrawalPending()){
      hint('이전 알림 해지 처리가 끝나지 않았어요. 하단에서 알림 해지를 먼저 확인해 주세요. [D1]');
      return;
    }
    localStorage.setItem(key+'.check','1');
    localStorage.removeItem(key+'.check');
  }catch{hint('동의 기록을 저장할 수 없어요. 일반 창에서 사이트 데이터 저장을 허용해 주세요. [S1]');return;}
  if(/\[(N1|S1)\]$/.test(el('pushHelp').textContent))hint('');
}
for(const event of ['online','offline','focus','pageshow'])window.addEventListener(event,preflight);
document.addEventListener('visibilitychange',preflight);
function bounded(task,ms,reason){
  let timeout;
  return Promise.race([Promise.resolve(task),new Promise((_,reject)=>{
    timeout=setTimeout(()=>reject(Error(reason)),ms);
  })]).finally(()=>clearTimeout(timeout));
}
let loadedSDK=null,initTask=null;
function sdk(){
  if(service)return service;
  service=new Promise((resolve,reject)=>{
    let finished=false,script;
    const settle=(err,os)=>{
      if(finished)return;
      finished=true;clearTimeout(timeout);
      if(err){
        if(!loadedSDK)script?.remove();
        reject(err);
      }else resolve(os);
    };
    const timeout=setTimeout(()=>settle(Error(loadedSDK?'init timeout':'load timeout')),25000);
    const ready=async os=>{
      if(finished)return;
      loadedSDK=os;
      try{
        const config=el('push');
        if(!initTask){
          initTask=Promise.resolve(os.init({appId:config.dataset.app,safari_web_id:config.dataset.safari,
            autoResubscribe:false,notifyButton:{enable:false},
            promptOptions:{slidedown:{prompts:[{type:'push',autoPrompt:false}]}}}));
        }
        await initTask;
        settle(null,os);
      }catch(e){initTask=null;settle(e);}
    };
    if(loadedSDK){ready(loadedSDK);return}
    window.OneSignalDeferred=window.OneSignalDeferred||[];
    window.OneSignalDeferred.push(ready);
    if(loadedSDK)return;
    script=document.createElement('script');
    script.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
    script.onerror=()=>settle(Error('SDK unavailable'));
    document.head.appendChild(script);
  }).catch(err=>{service=null;throw err});
  return service;
}
// A token, the subscription ID and the opted-in flag may arrive in separate events.
function observe(target,test,timeout,operation){
  return new Promise((resolve,reject)=>{
    let timer,interval,finished=false,checking=false;
    function end(error){
      if(finished)return;
      finished=true;clearTimeout(timer);clearInterval(interval);
      try{target?.removeEventListener?.('change',check);}catch{}
      if(error)reject(error);else resolve();
    }
    async function check(){
      if(finished||checking)return;
      checking=true;
      try{if(await test())end();}catch(err){end(err);}
      finally{checking=false;}
    }
    timer=setTimeout(()=>end(Error('pending')),timeout);
    interval=setInterval(check,500);
    try{target?.addEventListener?.('change',check);}catch{}
    if(operation){
      Promise.resolve().then(operation).then(check,async err=>{
        try{if(await test()){end();return}}catch{}
        end(err||Error('request failed'));
      });
    }else check();
  });
}
function isRegistered(sub){
  return Notification.permission==='granted'&&sub.optedIn===true&&!!sub.id&&!!sub.token;
}
// Both enrollment and the footer must see the same live browser endpoint.
async function browserPush(){
  const reg=await bounded(navigator.serviceWorker.getRegistration('/'),5000,'worker');
  if(!reg)return null;
  if(!reg.active||!reg.pushManager)throw Error('worker');
  return bounded(reg.pushManager.getSubscription(),5000,'browser');
}
function paired(sub,p){
  return !!p?.endpoint&&!expired(p)&&p.endpoint===sub.token&&isRegistered(sub);
}
async function registerDevice(os,sub,canRepair=null){
  let initial;
  try{initial=await browserPush();}
  catch(error){
    // The registration may not be active yet. Retry the read, never opt in twice.
    if(error?.message!=='worker'||navigator.onLine===false||document.hidden)throw error;
    await new Promise(resolve=>setTimeout(resolve,600));
    if(Notification.permission!=='granted'||(canRepair&&!canRepair())||withdrawalPending())throw error;
    initial=await browserPush();
  }
  if(paired(sub,initial))return;
  if(Notification.permission!=='granted')throw Error('permission changed');
  const needsRegistration=!initial?.endpoint||expired(initial)||initial.endpoint!==sub.token||!sub.id;
  if(needsRegistration){
    if(canRepair){
      if(!canRepair())throw Error('consent changed');
    }else hint('이 기기에 아침 알림을 등록하고 있습니다.');
    const started=await bounded(os.Notifications.requestPermission(),35000,'registration unavailable');
    if(started===false&&!paired(sub,await browserPush()))throw Error('registration unavailable');
  }
  if(Notification.permission!=='granted')throw Error('permission changed');
  if(!sub.optedIn&&!canRepair)await bounded(sub.optIn(),10000,'activation timeout');
  if(!canRepair)hint('브라우저와 알림 서비스의 등록 정보를 대조하고 있습니다.');
  let last;
  try{
    await observe(sub,async()=>{
      last=await browserPush();
      return paired(sub,last);
    },15000);
  }catch(error){
    if(!sub.token)throw Error('missing token');
    if(!sub.id)throw Error('missing id');
    if(!sub.optedIn)throw Error('inactive');
    throw Error(last?.endpoint?'different endpoint':'missing browser');
  }
}
function report(stage,err,enable){
  const code=String(err?.message||'');
  const offline=navigator.onLine===false;
  if(code==='withdrawal')return '알림 해지 요청이 있어 신청을 중단했습니다. [D1]';
  if(offline)return '인터넷 연결이 끊겼습니다. 연결 후 다시 시도해 주세요. [N1]';
  if(enable&&Notification.permission==='denied')return denied+' [P1]';
  if(stage==='storage')return '이 기기에 동의 기록을 저장할 수 없습니다. 일반 모드에서 사이트 데이터 저장을 허용해 주세요. [S1]';
  if(stage==='permission')return '알림 권한을 확인할 수 없습니다. 휴대폰의 앱 알림과 브라우저의 사이트 알림 설정을 확인해 주세요. [P2]';
  if(stage==='connect'){
    if(!loadedSDK)return '알림 서비스를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요. [N2]';
    if(code==='init timeout')return '알림 서비스 연결이 지연되고 있습니다. 잠시 뒤 다시 시도해 주세요. [N3]';
    return '알림 서비스 초기화에 실패했습니다. 앱을 닫고 홈 화면에서 다시 열어 주세요. [N4]';
  }
  if(stage==='register'){
    if(code==='missing browser')return '브라우저에 구독이 생성되지 않았습니다. 신청을 완료하지 못했습니다. [R7]';
    if(code==='different endpoint')return '브라우저와 알림 서비스의 연결 정보가 다릅니다. [R8]';
    if(code==='worker'||code==='browser')return '기기의 알림 등록 상태를 읽을 수 없습니다. [R9]';
    if(err?.name==='NotAllowedError')return '기기에서 푸시 등록을 허용하지 않았습니다. 휴대폰과 브라우저의 알림 권한을 확인해 주세요. [P3]';
    if(code==='registration unavailable')return '기기 등록 요청이 완료되지 않았습니다. 인터넷 연결을 확인한 후 다시 시도해 주세요. [R3]';
    if(code==='missing token')return '기기 알림 연결을 확인하지 못했습니다. 앱을 완전히 닫고 홈 화면에서 다시 열어 주세요. [R4]';
    if(code==='missing id')return '기기 연결은 확인했지만 알림 서비스의 등록 번호가 아직 없습니다. 잠시 뒤 다시 시도해 주세요. [R5]';
    if(code==='inactive')return '알림 수신이 활성화되지 않았습니다. 기기와 사이트의 알림 권한을 확인한 뒤 다시 시도해 주세요. [R6]';
    return '기기를 알림 서비스에 등록하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요. [R2]';
  }
  if(stage==='consent')return '기기 등록은 확인했지만 수신동의 기록을 확인하지 못했습니다. 다시 시도해 주세요. [C1]';
  if(stage==='record')return '알림 설정은 변경됐지만 이 기기에 결과를 저장하지 못했습니다. 사이트 데이터 저장 설정을 확인해 주세요. [S2]';
  return '알림 해지를 확인하지 못했습니다. 다시 시도하거나 브라우저에서 이 사이트의 알림을 차단해 주세요. [D1]';
}
// A browser permission sheet can outlive the in-page application. Keep the
// native request separate from the user's cancellable enrollment attempt.
function permissionGuide(){
  if(ios)return '아이폰 설정에서 앱 → 에디핀 → 알림을 확인해 주세요. 에디핀이 없으면 홈 화면의 아이콘에서 열어 주세요.';
  if(android)return '홈 화면의 에디핀 아이콘을 길게 눌러 앱 정보 → 알림을 확인해 주세요. 앱 정보가 없으면 설치한 브라우저에서 사이트 알림을 확인해 주세요.';
  return '주소창 옆 사이트 설정에서 이 사이트의 알림을 확인해 주세요.';
}
// Keep the original consent choices in this dialog only. A help screen is
// never a request to subscribe. Return to the form when consent is still needed.
const options=document.createElement('div');
options.id='permissionOptions';
options.innerHTML=`<p id="permissionContext" hidden></p>
<div id="permissionRecovery" hidden>
  <p id="permissionRoute" role="status"></p>
  <a id="openPermissionTab" target="_blank" rel="noopener noreferrer">브라우저에서 열기</a>
  <button id="copyPermissionUrl" type="button">열리지 않으면 주소 복사</button>
  <button type="button" id="chromeRecovery" hidden>Chrome에서 에디핀 설치하기</button>
  <input id="chromeRecoveryAddress" aria-label="Chrome 설치 주소" readonly hidden>
  <input id="manualPermissionUrl" aria-label="알림 권한 확인 주소" readonly hidden>
</div>
<button type="button" id="missingPrompt">허용 창이 안 보여요</button>
<details id="permissionGuideBox" class="info" hidden><summary>해결 방법 보기</summary><div id="permissionSteps"></div></details>
<p id="permissionOrigin" hidden></p>
<button type="button" id="editConsent">동의 항목 다시 보기</button>`;
el('pushHelp').after(options);
const missingPrompt=el('missingPrompt'),editConsent=el('editConsent');
const guideBox=el('permissionGuideBox'),permissionSteps=el('permissionSteps'),originLabel=el('permissionOrigin');
// A normal tab may have different permission from the installed app.
// Transfer only the browser family, never consent or a device identifier.
const permissionContext=el('permissionContext'),permissionRecovery=el('permissionRecovery');
const openTab=el('openPermissionTab');
const copyUrl=el('copyPermissionUrl'),manualUrl=el('manualPermissionUrl'),routeText=el('permissionRoute');
const tabFamily=android&&!embedded&&(samsung||chromeAndroid)?(samsung?'samsung':'chrome'):'';
const chromeRecovery=el('chromeRecovery'),recoveryAddress=el('chromeRecoveryAddress');
recoveryAddress.value=chromeHome;
recoveryAddress.onclick=()=>recoveryAddress.select();
chromeRecovery.onclick=()=>{
  if(chromeRecovery.hidden||permissionRecovery.hidden||!dialog.open||mode!=='apply'||
     tabFamily!=='samsung'||Notification.permission==='granted'||hasEnrollment())return;
  cancelPermissionWait?.('chrome');
  openChrome(()=>{
    if(!dialog.open||mode!=='apply'||permissionRecovery.hidden||chromeRecovery.hidden||
       Notification.permission==='granted')return;
    routeText.textContent='Chrome이 열리지 않으면 아래 설치 주소를 복사해 Chrome 주소창에 붙여 넣으세요.';
    recoveryAddress.hidden=false;recoveryAddress.focus();recoveryAddress.select();
  });
};
function showRoute(offer=false){
  recoveryAddress.hidden=manualUrl.hidden=true;
  chromeRecovery.hidden=!offer||tabFamily!=='samsung'||hasEnrollment();
  copyUrl.disabled=false;
  const available=tabFamily&&installedMode()&&Notification.permission!=='granted';
  permissionContext.hidden=!available;
  permissionRecovery.hidden=!available||!offer;
  if(!available)return;
  const status=Notification.permission==='denied'?'차단됨':'허용 미확인';
  permissionContext.textContent=[browserName,browserVersion].filter(Boolean).join(' ')+' · 홈 화면 앱 · '+status;
  if(!offer)return;
  routeText.textContent=Notification.permission==='denied'?'브라우저에서 차단 상태를 확인할 수 있어요.':
    '일반 탭에서 ‘알림 허용 요청’을 누르고 이 앱으로 돌아오세요.';
  openTab.textContent=browserName+'에서 열기';
  openTab.href=manualUrl.value=location.origin+'/notify/#'+tabFamily;
}
openTab.onclick=event=>{
  if(!dialog.open||mode!=='apply'||permissionRecovery.hidden||Notification.permission==='granted'){
    event.preventDefault();return;
  }
  // Follow the native link in this tap. Never prompt automatically in a new tab.
  cancelPermissionWait?.('transfer');
};
manualUrl.onclick=()=>manualUrl.select();
async function copyPermissionAddress(){
  try{
    await navigator.clipboard.writeText(manualUrl.value);
    return true;
  }catch{return false;}
}
copyUrl.onclick=async()=>{
  if(!dialog.open||mode!=='apply'||permissionRecovery.hidden||Notification.permission==='granted')return;
  // End this enrollment attempt before leaving the app. A late callback
  // must not subscribe while the user is deciding in the other window.
  cancelPermissionWait?.('transfer');
  const attempt=++copyAttempt;
  copyUrl.disabled=true;
  // Even a missing Clipboard API must reach the new help view before
  // revealing the selectable address.
  const copied=await copyPermissionAddress();
  if(attempt!==copyAttempt||!dialog.classList.contains('permissionStep')||!dialog.open||mode!=='apply'||permissionRecovery.hidden)return;
  copyUrl.disabled=false;
  manualUrl.hidden=copied;
  routeText.textContent=(copied?'복사했어요. ':'아래 주소를 길게 눌러 복사하세요. ')+browserName+' 일반 탭 주소창에 붙여 넣고 허용한 뒤 홈 화면의 에디핀으로 돌아오세요.';
  if(!copied){manualUrl.focus();manualUrl.select();}
};
// Only look up optional device hints for a visible problem. Show the local
// result as plain text. Never put it in storage, request URLs or SDK tags.
async function describeProblem(code,active){
  const display=(os,model)=>{
    if(!active())return;
    const label=[os,model,[browserName,browserVersion].filter(Boolean).join(' ')].filter(Boolean);
    originLabel.textContent=label.join(' · ')+' ['+code+']';
    if(chromeAndroid&&/^SM-/i.test(model))permissionSteps.textContent=directionsForDevice(Notification.permission==='denied',true);
  };
  const cleanModel=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9+ ._-]{1,31}$/.test(value)?value:'';
  const model=android?cleanModel(ua.match(/\bSM-[A-Z0-9]{3,12}\b/i)?.[0]):'';
  const version=ios?ua.match(/OS (\d{1,2})_/i)?.[1]:
    android&&!/Android 10; K\)/i.test(ua)?ua.match(/Android (\d{1,2})\b/i)?.[1]:'';
  const os=[osName,version].filter(Boolean).join(' ');
  display(os,model);
  if(!android)return;
  try{
    if(!navigator.userAgentData?.getHighEntropyValues)return;
    const info=await navigator.userAgentData.getHighEntropyValues(['model','platformVersion']);
    const major=info.platformVersion?.match(/^([1-9]\d?)(?:\.|$)/)?.[1];
    display(major?'Android '+major:os,cleanModel(info.model)||model);
  }catch{} // Missing or restricted device hints never block enrollment.
}
function directionsForDevice(blocked=false,galaxy=false){
  if(android&&samsung)return '삼성 인터넷 → ☰ → 설정 → 사이트 및 다운로드 → 사이트 알림\n에디핀 또는 briefing.hmedit.com을 허용해 주세요.\n목록에 없다면 휴대폰 설정 → 알림 → 앱 알림에서 삼성 인터넷도 확인해 주세요.';
  if(chromeAndroid){
    const prompt=blocked?'':'허용 창 대신 주소창 아래에 작은 알림 요청이 표시될 수 있어요.\n';
    const app=galaxy?'갤럭시 설정 → 알림 → 앱 알림에서 에디핀 또는 Chrome도 확인해 주세요.':'이미 허용했다면 에디핀 아이콘을 길게 눌러 앱 정보 → 알림을 확인해 주세요.';
    return prompt+'Chrome에서 briefing.hmedit.com을 열고 주소창 옆 사이트 정보 → 권한 → 알림을 확인해 주세요.\n'+app;
  }
  if(ios)return '설정 → 알림 → 에디핀에서 알림 허용을 켜 주세요. 목록에 없다면 홈 화면 아이콘으로 에디핀을 열어 주세요.';
  if(android)return browserName+'에서 briefing.hmedit.com의 사이트 알림을 허용하고 휴대폰 설정 → 알림 → 앱 알림도 확인해 주세요.';
  return permissionGuide();
}
let formTitle='',formButton='';
function permissionStep(heading,waiting=false){
  if(!dialog.classList.contains('permissionStep')){
    formTitle=title.textContent;formButton=submit.textContent;
  }
  dialog.classList.add('permissionStep');
  title.textContent=heading;
  if(waiting)++copyAttempt;
  showRoute();
  missingPrompt.hidden=!waiting;
  editConsent.hidden=waiting;
  guideBox.open=false;guideBox.hidden=originLabel.hidden=true;
  dialog.scrollTop=0;
}
function backToConsent(){
  ++copyAttempt;
  stopPermissionHelp?.();
  dialog.classList.remove('permissionStep');
  title.textContent=formTitle;submit.textContent=formButton;
  hint('');
  dialog.scrollTop=0;
  title.focus({preventScroll:true});
}
editConsent.onclick=()=>{if(!busy)backToConsent();};
missingPrompt.onclick=()=>cancelPermissionWait?.('help');
// Once waiting stops, even a late grant only updates the UI. A new tap is
// required. Some browsers do not dispatch Permissions API change events.
function subscribedBeforeBlock(){
  const r=read();
  if(Notification.permission!=='granted'||!unsub||r?.on!==true||!Number.isFinite(r.ts)||
     r.ts<=0||r.ts>Date.now()||day(Date.now())-day(r.ts)>=730||
     r.collection!==true||r.transfer!==true||r.webAd!==true||r.version!==2||r.policy!=='2026-12-19')return false;
  try{return !withdrawalPending();}catch{return false;}
}
function permissionHelp(reason,agreed=true){
  stopPermissionHelp?.();
  let last,state,poll;
  permissionStep('알림 허용 확인');
  const cleanup=()=>{
    clearInterval(poll);
    document.removeEventListener('visibilitychange',refresh);
    window.removeEventListener('focus',refresh);
    window.removeEventListener('pageshow',refresh);
    state?.removeEventListener?.('change',refresh);
    stopPermissionHelp=null;
  };
  function refresh(force=false){
    if(stopPermissionHelp!==cleanup||!dialog.open||mode!=='apply'||(document.hidden&&force!==true))return;
    const permission=Notification.permission;
    if(last===permission&&force!==true){
      if(reason==='transfer'&&permission==='default'&&['focus','pageshow','visibilitychange'].includes(force?.type)){
        title.textContent='앱에서는 아직 허용되지 않았어요';
        hint('일반 탭에서 이미 허용했다면 에디핀 아이콘을 길게 눌러 앱 정보 → 알림을 확인해 주세요.');
      }
      return;
    }
    last=permission;
    const granted=permission==='granted',blocked=permission==='denied';
    const code=blocked?'P1':reason==='default'?'P0':reason==='error'?'P2':'P4';
    editConsent.hidden=!agreed;
    guideBox.hidden=originLabel.hidden=granted;
    showRoute(agreed||blocked);
    if(granted){
      title.textContent='알림이 허용됐어요';
      const existing=!agreed&&subscribedBeforeBlock();
      hint(existing?'기존 동의는 유지됩니다. 알림 연결 상태를 확인해 주세요.':agreed?'아래 버튼을 눌러 신청을 마쳐 주세요.':'수신 동의를 확인한 후 신청해 주세요.');
      submit.textContent=existing?'기존 연결 확인':agreed?'신청 마치기':'동의 항목 보기';
    }else{
      title.textContent=blocked?'알림 설정을 확인해 주세요':reason==='default'?'알림 요청이 닫혔어요':
        reason==='timeout'?'아직 신청이 끝나지 않았어요':'알림 허용 창이 안 보이나요?';
      permissionSteps.textContent=directionsForDevice(blocked);
      guideBox.open=blocked||reason==='help'||reason==='timeout';
      void describeProblem(code,()=>stopPermissionHelp===cleanup&&dialog.open&&last===permission&&!originLabel.hidden);
      hint(blocked?browserName+'에서 알림이 차단돼 있어요. 설정을 바꾼 뒤 돌아와 주세요.':
        !agreed?'동의 항목을 확인한 뒤 알림을 요청해 주세요.':
        reason==='chrome'?'Chrome에서 설치한 에디핀을 열고 알림을 신청해 주세요.':
        reason==='transfer'?'이 앱에서 허용이 확인되면 ‘신청 마치기’가 나타나요.':
        !permissionRecovery.hidden?'허용 창이 뜨지 않으면 '+browserName+'에서 직접 확인해 보세요.':
        reason==='error'?'알림 권한을 확인할 수 없어요. 해결 방법을 확인한 뒤 다시 시도해 주세요.':
        '아직 허용 여부가 확인되지 않았어요. 허용 창을 다시 요청하거나 해결 방법을 확인해 주세요.');
      submit.textContent=blocked?'설정 다시 확인':agreed?'허용 창 다시 요청':'동의 항목 보기';
      if(!permissionRecovery.hidden)dialog.scrollTop=0;
    }
  }
  stopPermissionHelp=cleanup;
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('pageshow',refresh);
  refresh(true);
  if(!document.hidden)title.focus({preventScroll:true});
  poll=setInterval(refresh,1000);
  try{
    navigator.permissions?.query({name:'notifications'}).then(status=>{
      if(stopPermissionHelp!==cleanup)return;
      state=status;
      state.addEventListener?.('change',refresh);
      refresh();
    }).catch(()=>{});
  }catch{}
}
function waitForPermission(){
  if(Notification.permission!=='default')return Promise.resolve(Notification.permission);
  // busy guards double taps. After cancel or timeout, only another explicit
  // tap may start a fresh request. A stale native promise cannot block it.
  const waitMs=45000,deadline=Date.now()+waitMs;
  return new Promise(resolve=>{
    let ended=false,poll,help,timeout;
    function finish(result){
      if(ended)return;
      ended=true;
      clearInterval(poll);clearTimeout(help);clearTimeout(timeout);
      document.removeEventListener('visibilitychange',check);
      window.removeEventListener('focus',check);
      window.removeEventListener('pageshow',check);
      cancelPermissionWait=null;
      cancel.disabled=true;
      resolve(result);
    }
    function check(){
      if(ended)return;
      if(Date.now()>=deadline)return finish('timeout');
      if(Notification.permission==='granted'||Notification.permission==='denied')finish(Notification.permission);
    }
    cancelPermissionWait=reason=>finish(reason==='help'||reason==='transfer'||reason==='chrome'?reason:'cancelled');
    requestFromTap(value=>{
      if(ended)return;
      check();
      if(!ended&&value!=='granted')finish(value==='denied'?'denied':value==='default'?'default':'error');
    });
    lock(true);
    permissionStep('알림 요청에서 ‘허용’을 눌러 주세요',true);
    cancel.disabled=false;
    submit.textContent='권한 확인 중…';
    hint('허용하면 바로 신청을 이어갑니다.');
    document.addEventListener('visibilitychange',check);
    window.addEventListener('focus',check);
    window.addEventListener('pageshow',check);
    poll=setInterval(check,350);
    help=setTimeout(()=>{
      check();
      if(ended)return;
      showRoute(true);
      if(permissionRecovery.hidden){
        hint('휴대폰의 응답을 기다리고 있어요. 창이 뜨지 않으면 아래 버튼을 눌러 주세요.');
      }else{
        missingPrompt.hidden=true;
        guideBox.hidden=false;
        permissionSteps.textContent=directionsForDevice();
        title.textContent='허용 창이 안 보이나요?';
        hint('허용 창이 안 뜨면 설치한 브라우저에서 요청할 수 있어요.');
        dialog.scrollTop=0;
      }
    },4000);
    timeout=setTimeout(()=>finish('timeout'),waitMs);
    check();
  });
}
async function change(enable){
  if(busy||!dialog.open||mode!==(enable?'apply':'stop'))return;
  if(enable&&needsIcon){
    closeDialog();openHome();return;
  }
  if(enable&&(panel.hidden||!boxes.every(c=>c.checked))){
    hint('알림 신청에 필요한 세 항목을 확인해 주세요.');
    const missing=boxes.find(c=>!c.checked);if(missing)missing.focus();return;
  }
  if(enable){
    try{
      if(withdrawalPending()){
        hint('해지 처리 중에는 신청할 수 없어요. 기존 알림 해지를 먼저 확인해 주세요. [D1]');return;
      }
    }catch{hint('동의 기록을 저장할 수 없어요. 사이트 데이터 저장을 허용해 주세요. [S1]');return;}
  }
  if(!enable){
    // A pending withdrawal blocks renewal even if the network or SDK fails.
    const saved=read();
    if(saved?.on)try{localStorage.setItem(stopKey,String(saved.ts));localStorage.removeItem(proofKey);}catch{}
  }
  if(navigator.onLine===false){hint('인터넷 연결을 확인한 뒤 다시 시도해 주세요. [N1]');return;}
  stopPermissionHelp?.();
  busy=true;
  if(health){generation++;health.hidden=true;}
  const ts=Date.now(),stamp=String(Math.floor(ts/1000));
  let stage='storage',slow;
  try{
    if(enable){
      localStorage.setItem(key+'.check','1');localStorage.removeItem(key+'.check');
      stage='permission';
      if(Notification.permission!=='granted'){
        const previousLabel=submit.textContent;
        const result=await waitForPermission();
        submit.textContent=previousLabel;
        if(result==='cancelled'||!dialog.open||mode!=='apply')return;
        if(result!=='granted'||Notification.permission!=='granted'){
          permissionHelp(result);
          return;
        }
        if(!boxes.every(c=>c.checked)||navigator.onLine===false){
          backToConsent();
          hint('동의 항목과 인터넷 연결을 확인한 뒤 다시 신청해 주세요.');return;
        }
      }
    }
    lock(true);
    if(enable&&dialog.classList.contains('permissionStep')){
      title.textContent='아침 알림 신청 중';
      missingPrompt.hidden=editConsent.hidden=guideBox.hidden=originLabel.hidden=true;
      permissionContext.hidden=permissionRecovery.hidden=true;
      submit.textContent='등록 중…';
    }
    stage='connect';hint('알림 서비스에 연결하고 있습니다.');
    let os;
    try{os=await sdk();}
    catch(error){
      // Only retry a failed script download once. Do not replay a permission
      // request, subscription, withdrawal, tag write or ambiguous timeout.
      if(!enable||error?.message!=='SDK unavailable'||loadedSDK||navigator.onLine===false||
         !dialog.open||document.hidden||Notification.permission!=='granted'||!boxes.every(c=>c.checked))throw error;
      hint('알림 서비스에 다시 연결하고 있어요.');
      os=await sdk();
    }
    const sub=os.User.PushSubscription;
    if(enable){
      if(withdrawalPending())throw Error('withdrawal');
      stage='register';hint('이 기기의 알림 등록 상태를 확인하고 있습니다.');
      slow=setTimeout(()=>hint('알림 서비스의 응답을 기다리고 있습니다. 이 화면에서 잠시 기다려 주세요.'),8000);
      await registerDevice(os,sub);
      clearTimeout(slow);
      if(withdrawalPending())throw Error('withdrawal');
      stage='consent';hint('수신동의 기록을 확인하고 있습니다.');
      await bounded(os.User.addTag(tag,stamp),12000,'consent timeout');
      await observe(os.User,async()=>String((await os.User.getTags())?.[tag])===stamp,15000);
      stage='register';
      const tags=await bounded(os.User.getTags(),5000,'tags');
      const live=await browserPush();
      if(!matches(os,live,{ts},tags))throw Error(live?'different endpoint':'missing browser');
    }else{
      stage='stop';hint('알림 해지를 처리하고 있습니다.');
      await observe(sub,()=>sub.optedIn===false,30000,()=>sub.optOut());
      try{await bounded(os.User.removeTag(tag),5000,'tag timeout');}catch{}
    }
    stage='record';
    const result=JSON.stringify({on:enable,ts,version:2,policy:"2026-12-19",webAd:enable,transfer:enable,collection:enable});
    const previous=read();
    if(previous?.ts)localStorage.removeItem(key+'.reminder.'+previous.ts);
    localStorage.setItem(key,result);
    if(localStorage.getItem(key)!==result)throw Error('receipt');
    display('done',enable?'알림 신청이 완료됐습니다.':'알림이 해지됐습니다.',
      '에이치메디톡 · '+dateStr(ts)+'\n광고성 웹 푸시 수신동의'+(enable?'를 등록했습니다.':'를 철회했습니다.'));
    if(enable&&!installed){
      showGuide(true);
      done.textContent='아침노트 읽기';
      dialog.scrollTop=0;
    }
  }catch(e){
    if(enable&&dialog.classList.contains('permissionStep'))backToConsent();
    if(enable&&Notification.permission==='denied'){permissionHelp('denied',boxes.every(c=>c.checked));return;}
    hint(report(stage,e,enable));
    if(enable)submit.textContent='다시 시도하기';
  }finally{clearTimeout(slow);busy=false;lock(false);render();}
}
// Registration on this device is not proof of delivery. Never request permission,
// opt in, update a consent tag or send a test message during a health check.
const health=el('pushHealth'),healthText=el('pushHealthText');
const recheck=el('pushRecheck'),repair=el('pushRepair');
let generation=0;
// Only remember times, never the endpoint or subscription ID. A missing
// subscription is ambiguous: do not turn on global autoResubscribe or opt in.
const stopKey=key+'.stopPending',proofKey=key+'.verifiedExpiry',attemptKey=key+'.renewAttempt';
const expired=p=>Number.isFinite(p?.expirationTime)&&p.expirationTime<=Date.now();
function matches(os,p,r,tags){
  const sub=os.User.PushSubscription;
  return paired(sub,p)&&
    String(tags?.[tag])===String(Math.floor(r.ts/1000));
}
function rememberExpiry(r,p){
  if(Number.isFinite(p.expirationTime)&&p.expirationTime>r.ts)
    localStorage.setItem(proofKey,r.ts+':'+p.expirationTime);
  else localStorage.removeItem(proofKey);
}
let recovery=null;
async function recoverExpired(reg,p,r){
  const marker=r.ts+':'+p.expirationTime;
  function eligible(){
    const saved=read();
    return !busy&&!dialog.open&&!document.hidden&&navigator.onLine!==false&&
      saved?.on===true&&saved.ts===r.ts&&saved.ts<=Date.now()&&day(Date.now())-day(saved.ts)<730&&
      saved.collection===true&&saved.transfer===true&&saved.webAd===true&&
      saved.version===2&&saved.policy==='2026-12-19'&&Notification.permission==='granted'&&
      localStorage.getItem(stopKey)!==String(r.ts)&&localStorage.getItem(proofKey)===marker;
  }
  if(!p.endpoint||!expired(p)||p.expirationTime<=r.ts||!navigator.locks?.request||!eligible())return false;
  if(recovery)return recovery;
  recovery=navigator.locks.request('edipin-push-renew',{ifAvailable:true},async held=>{
    if(!held||!eligible())return false;
    const fresh=await bounded(reg.pushManager.getSubscription(),5000,'browser');
    if(!fresh||fresh.endpoint!==p.endpoint||fresh.expirationTime!==p.expirationTime||!eligible())return false;
    // The SDK processes expiration during initialization. Never run a second
    // registration in parallel or force an unsubscribe to obtain a new token.
    if(service||localStorage.getItem(attemptKey)===marker)return false;
    localStorage.setItem(attemptKey,marker);
    if(localStorage.getItem(attemptKey)!==marker||!eligible())return false;
    const os=await sdk();
    if(!eligible())return false;
    let renewed;
    await observe(os.User.PushSubscription,async()=>{
      if(!eligible())throw Error('cancelled');
      const next=await reg.pushManager.getSubscription();
      if(!next||expired(next))return false;
      const tags=await os.User.getTags();
      if(!eligible()||!matches(os,next,r,tags))return false;
      renewed=next;
      return true;
    },8000);
    if(!eligible())return false;
    rememberExpiry(r,renewed);
    return true;
  }).finally(()=>{recovery=null;});
  return recovery;
}
// This panel contains only diagnostics. The unsubscribe control is its sibling.
function hideHealth(){
  health.hidden=true;
  repair.hidden=true;
  healthText.textContent='';
}
// No implicit re-enrollment. This path runs only on a deliberate repair click.
async function repairConnection(){
  if(busy||dialog.open||recovery)return;
  const receipt=read();
  busy=true;lock(true);generation++;
  repair.disabled=recheck.disabled=true;
  healthText.textContent='기존 동의와 알림 연결을 확인하고 있습니다.';
  let fallback=false;
  try{
    const eligible=()=>{
      const r=read();
      return r?.on===true&&r.ts===receipt?.ts&&Number.isFinite(r.ts)&&r.ts>0&&r.ts<=Date.now()&&
        r.collection===true&&r.transfer===true&&r.webAd===true&&r.policy==='2026-12-19'&&r.version===2&&
        day(Date.now())-day(r.ts)<730&&localStorage.getItem(stopKey)!==String(r.ts)&&
        Notification.permission==='granted'&&navigator.onLine!==false&&!needsIcon;
    };
    async function restore(){
      if(!eligible())throw Error('consent changed');
      const os=await sdk(),sub=os.User.PushSubscription;
      const tags=await bounded(os.User.getTags(),5000,'tags');
      const allowed=()=>eligible()&&isRegistered(sub)&&String(tags?.[tag])===String(Math.floor(receipt.ts/1000));
      if(!allowed()){fallback=true;return;}
      healthText.textContent='기존 동의일을 유지하고 알림 연결을 복구하고 있습니다.';
      await registerDevice(os,sub,allowed);
      const checked=await bounded(os.User.getTags(),5000,'tags');
      const live=await browserPush();
      if(!eligible()||!matches(os,live,receipt,checked))throw Error(live?'different endpoint':'missing browser');
      rememberExpiry(receipt,live);
      hideHealth();
    }
    if(navigator.locks?.request)await navigator.locks.request('edipin-push-renew',{ifAvailable:true},held=>{
      if(!held)throw Error('pending');
      return restore();
    });
    else await restore();
    if(fallback){
      healthText.textContent='기존 등록과 동의 정보를 확인할 수 없습니다. 계속 받으려면 다시 신청해 주세요.';
      repair.textContent='다시 신청';
      repair.dataset.action='apply';
    }
  }catch(e){
    const reason=e?.message;
    healthText.textContent=reason==='missing browser'?'브라우저에 구독이 생성되지 않았습니다. [R7]':
      reason==='different endpoint'?'브라우저와 알림 서비스의 등록 정보가 다릅니다. [R8]':
      '연결 복구를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요. [R9]';
  }finally{
    busy=false;lock(false);repair.disabled=recheck.disabled=false;
    if(read()?.ts!==receipt?.ts||read()?.on!==true||localStorage.getItem(stopKey)===String(receipt?.ts))render();
  }
}
async function checkConnection(manual=false){
  if(!health||busy)return;
  const seq=++generation,r=read();
  hideHealth();
  if(!r||r.on!==true||!Number.isFinite(r.ts)||r.ts<=0||r.ts>Date.now()||needsIcon)return;
  const age=day(Date.now())-day(r.ts);
  function current(saved=read()){
    return seq===generation&&!busy&&saved?.on===true&&saved.ts===r.ts;
  }
  function show(message,again=false,waiting=false,restore=false){
    if(!current())return;
    healthText.textContent=message;
    repair.hidden=!again;
    repair.dataset.action=restore?'restore':'apply';
    repair.textContent=restore?'알림 연결 복구':'다시 신청';
    recheck.disabled=waiting;
    health.hidden=false;
  }
  try{
    if(localStorage.getItem(stopKey)===String(r.ts))return show('알림 해지 처리를 확인해 주세요. 자동 복구는 중단됐습니다.');
    if(Notification.permission!=='granted')localStorage.removeItem(proofKey);
  }catch{return show('기기 저장 설정을 확인해 주세요.');}
  if(age>=730)return show('알림 수신 기간이 만료됐습니다.',true);
  if(Notification.permission==='denied'){
    show(browserName+'에서 알림이 차단돼 있어요.',true);
    repair.textContent='해결 방법 보기';
    return;
  }
  if(Notification.permission!=='granted')return show('알림 권한이 필요합니다.',true);
  if(r.collection!==true||r.transfer!==true||r.webAd!==true)
    return show('알림 동의 내역을 다시 확인해 주세요.',true);
  if(navigator.onLine===false)return show('인터넷에 연결한 뒤 다시 확인해 주세요.');
  if(manual)show('알림 연결 확인 중…',false,true);
  // Storage events may arrive after an in-flight read resolves in this tab.
  // Check the latest consent before accepting results or offering a repair.
  function canContinue(){
    const saved=read();
    if(!current(saved))return false;
    try{
      if(localStorage.getItem(stopKey)===String(r.ts)){
        localStorage.removeItem(proofKey);
        show('알림 해지 처리를 확인해 주세요. 자동 복구는 중단됐습니다.');
        return false;
      }
      if(Notification.permission!=='granted'||saved.collection!==true||
         saved.transfer!==true||saved.webAd!==true||day(Date.now())-day(r.ts)>=730){
        localStorage.removeItem(proofKey);
        show('알림 권한이나 동의 상태가 바뀌었습니다. 다시 확인해 주세요.');
        return false;
      }
    }catch{show('기기 저장 설정을 확인해 주세요.');return false;}
    if(navigator.onLine===false){
      show('인터넷에 연결한 뒤 다시 확인해 주세요.');
      return false;
    }
    return true;
  }
  try{
    const reg=await bounded(navigator.serviceWorker.getRegistration('/'),5000,'worker');
    if(!canContinue())return;
    if(!reg){
      resolveOpening(r,'welcome');
      localStorage.removeItem(proofKey);
      return show('기기에 알림 등록이 없습니다. 기존 동의를 확인하고 연결 복구를 시도할 수 있어요. [R9]',true,false,true);
    }
    if(!reg.active||!reg.pushManager)throw Error('worker unavailable');
    const push=await bounded(reg.pushManager.getSubscription(),5000,'browser');
    if(!canContinue())return;
    resolveOpening(r,push?.endpoint&&!expired(push)?'article':'welcome');
    if(!push){
      localStorage.removeItem(proofKey);
      return show('브라우저 알림이 연결되지 않았습니다. [R7]',true,false,true);
    }
    if(expired(push)){
      if(manual)show('만료된 알림 연결을 확인하고 있습니다.',false,true);
      const ok=await recoverExpired(reg,push,r).catch(()=>false);
      if(!canContinue())return;
      if(ok)return hideHealth();
      return show('알림 연결이 만료됐습니다. 다시 확인한 뒤 필요하면 신청해 주세요.',true);
    }
    if(Notification.permission!=='granted')throw Error('permission changed');
    const os=await sdk();
    if(!canContinue())return;
    // Registration and consent tags can become available in separate SDK events.
    // Retry reads only; never opt in or change a tag during a health check.
    let tags;
    for(let attempt=0;attempt<2;attempt++){
      tags=await bounded(os.User.getTags(),5000,'tags');
      if(!canContinue())return;
      const actual=await browserPush();
      if(!canContinue())return;
      if(matches(os,actual,r,tags)){
        rememberExpiry(r,actual);
        hideHealth();
        return;
      }
      if(attempt===0){
        await new Promise(resolve=>setTimeout(resolve,1000));
        if(!canContinue())return;
      }
    }
    localStorage.removeItem(proofKey);
    if(String(tags?.[tag])!==String(Math.floor(r.ts/1000)))
      return show('알림 서비스의 수신동의 기록이 일치하지 않습니다. 동의 내역을 확인해 주세요. [C1]',true);
    if(!isRegistered(os.User.PushSubscription))
      return show('알림 서비스에서 활성 구독을 확인하지 못했습니다. 다시 확인해 주세요. [R6]',true);
    return show('브라우저와 알림 서비스의 연결 정보가 다릅니다. [R8]',true,false,true);
  }catch(e){
    if(canContinue())show('현재 알림 연결을 확인할 수 없습니다. 잠시 후 다시 확인해 주세요.');
  }
}
if(health){
  recheck.onclick=()=>checkConnection(true);
  repair.onclick=()=>{
    if(busy||read()?.on!==true||repair.hidden)return;
    if(repair.dataset.action==='restore')return repairConnection();
    open();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'&&!busy&&!dialog.open)render();
  });
  window.addEventListener('online',()=>{if(!busy&&!dialog.open)render();});
}
function askToStop(){
  if(busy||dialog.open)return;
  display('stop','아침노트 알림을 해지할까요?',renewal+'이 브라우저에서 아침 알림이 중단됩니다.');
}
btn.onclick=()=>{if(!unsub)open();};
renew.onclick=open;stopLink.onclick=askToStop;
submit.onclick=()=>{
  if(busy)return;
  if(stopPermissionHelp){
    const agreed=boxes.every(c=>c.checked);
    if(Notification.permission==='denied'){
      permissionHelp('denied',agreed);
      hint(browserName+'에서 아직 알림이 차단돼 있어요. 아래 순서대로 확인해 주세요.');
      return;
    }
    if(!agreed&&subscribedBeforeBlock()){
      closeDialog();render();
      return;
    }
    if(!agreed){backToConsent();return;}
  }
  void change(true);
};
stop.onclick=()=>change(false);
window.addEventListener('storage',e=>{if((e.key===key||e.key===stopKey||e.key===null)&&!busy){closeDialog();render();}});
window.addEventListener('pageshow',()=>{if(!busy&&!dialog.open)render();});
reset();render();
if(androidApp){
  const refreshPermission=()=>{
    if(!busy&&!dialog.open&&!document.hidden&&lastPermission!==Notification.permission)render();
  };
  window.addEventListener('focus',refreshPermission);
  // A late permission update may arrive without a Permissions API event.
  if(openLink){
    setTimeout(refreshPermission,500);
    setTimeout(refreshPermission,2500);
  }
  try{
    navigator.permissions?.query({name:'notifications'}).then(status=>{
      status.addEventListener('change',refreshPermission);
      refreshPermission();
    }).catch(()=>{});
  }catch{}
}
function openFromNotification(){
  if(dialog.open||busy)return;
  if(location.hash==='#push'){
    if(!stopLink.hidden)askToStop();
    else notice('이 브라우저에서 활성 알림을 확인할 수 없습니다. 신청하신 기기에서 에디핀을 열고 하단의 알림 해지를 선택하세요. 문의 02-597-7582');
    return;
  }
  const r=read();
  if(!unsub||renew.hidden||!r||needsIcon||Notification.permission!=='granted'||day(Date.now())-day(r.ts)>=730)return;
  const reminder=key+'.reminder.'+r.ts;
  try{
    if(localStorage.getItem(reminder))return;
    open();
    if(dialog.open)localStorage.setItem(reminder,'shown');
  }catch{}

}
window.addEventListener('hashchange',openFromNotification);
openFromNotification();
})();
