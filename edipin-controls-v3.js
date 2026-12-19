/* Edipin issue links and optional web push. No contact access or referral tracking. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
const show=(node,txt)=>{ node.textContent=txt;node.hidden=!txt; };
const hint=txt=>show(el('pushHelp'),txt);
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
const reset=()=>{boxes.forEach(c=>c.checked=false);el('pushPrivacy').open=false;hint('');};
function closeDialog(){
  if(busy)return;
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
  guide.hidden=true;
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
#homeGuide summary{margin-top:9px;color:var(--tt);font-size:14px}
`;
document.head.appendChild(style);
const guide=document.createElement('div');
guide.id='homeGuide';guide.hidden=true;
guide.innerHTML=`<div class="homeHead"><img width="42" height="42" src="/icon-192.png?v=edipin1" alt=""><b>홈 화면에 추가<small>에디핀의 아침노트</small></b></div>
<button type="button" class="primary" id="installApp" hidden>홈 화면에 추가하기</button>
<button type="button" id="copyHome" hidden>설치 주소 복사</button>
<input type="text" readonly hidden id="manualHome" aria-label="설치 주소">
<p id="homeStatus" role="status" hidden></p>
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
const directions=embedded?
  [kakao&&android?'카카오톡 화면 <b>오른쪽 아래 ⋮</b>를 눌러 <b>다른 브라우저로 열기</b>를 선택하세요.':'화면 메뉴에서 <b>다른 브라우저로 열기</b>를 선택하세요.',ios?'Safari에서 <b>공유 → 홈 화면에 추가</b>를 누르세요.':'Chrome이나 삼성 인터넷에서 <b>홈 화면에 추가</b>를 누르세요.']:
 ios?['Safari에서 <b>공유</b>를 누르세요.','<b>홈 화면에 추가</b>를 선택하고, ‘웹 앱으로 열기’가 보이면 켠 뒤 <b>추가</b>를 누르세요.','홈 화면의 <b>에디핀</b> 아이콘으로 열어 알림을 신청해 주세요.']:
 samsung?['삼성 인터넷의 <b>☰ 메뉴</b>를 누르세요.','<b>현재 페이지 추가 → 홈 화면</b>에서 추가하거나 <b>앱 설치</b>를 선택하세요.','홈 화면의 <b>에디핀</b> 아이콘을 열어 주세요.']:
 android?['Chrome 오른쪽 위의 <b>⋮ 메뉴</b>를 누르세요.','<b>홈 화면에 추가</b> 또는 <b>설치 및 바로가기 만들기</b>를 선택하세요.','<b>설치</b>를 누르세요. 설치 후 홈 화면의 <b>에디핀</b> 아이콘을 열어 주세요.']:
 ['컴퓨터에서는 주소창의 <b>설치</b> 아이콘이나 브라우저 메뉴에서 <b>앱 설치</b>를 선택하세요.','휴대폰에는 휴대폰에서 이 페이지를 열고 브라우저 메뉴의 <b>홈 화면에 추가</b>를 선택하세요.'];
steps.querySelector('ol').innerHTML=directions.map(s=>'<li>'+s+'</li>').join('');
function refreshAction(){
  action.hidden=installed||(!kakao&&!offer);
  action.disabled=asking;
  action.textContent=kakao&&!offer?'브라우저로 다시 열기':'홈 화면에 추가하기';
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
  if(asking||installed)return;
  if(kakao&&!offer){launchBrowser();return;}
  const ev=offer;
  offer=null;asking=true;refreshAction();
  try{
    if(!ev)throw Error();
    const result=await ev.prompt()||await ev.userChoice;
    if(installed)return;
    if(result?.outcome==='accepted'){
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
  if(installed){
    if(needsIcon)notice('홈 화면에서 에디핀 아이콘을 눌러 열어 주세요.');
    return;
  }
  display('done',embedded?(kakao?'브라우저가 열리지 않았나요?':'브라우저에서 열어 주세요'):needsIcon?'먼저 홈 화면에 추가해 주세요':'에디핀을 홈 화면에 추가하세요',
    embedded?'설치 주소를 복사해 '+inAppHelp+'에서 열거나 아래 메뉴를 이용해 주세요.':
    needsIcon?'홈 화면의 에디핀 아이콘을 열면 구독을 신청할 수 있어요.':
    '아이콘을 누르면 최신 아침노트가 바로 열립니다.');
  showGuide(true);
  if(needsIcon&&offer)refreshAction();
  if(needsIcon){
    done.textContent='닫기';
    if(!embedded&&!offer)show(status,'이미 추가했다면 홈 화면에서 에디핀 아이콘을 눌러 주세요.');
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
homeLink.onclick=()=>{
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
  if(!installed)openHome();
});
const guidance='알림을 신청하거나 해지하려면 '+(ios?'사파리에서 추가한 홈 화면 아이콘':'신청에 사용할 브라우저')+'으로 열어 주세요.';
if(embedded||ios&&!installed){
  label.textContent=embedded?'브라우저로 열기':'홈 화면에 추가';
  btn.onclick=openHome;
  return;
}
if(!window.Notification||!navigator.serviceWorker||!window.PushManager){
  btn.onclick=()=>{notice('이 브라우저는 웹 푸시를 지원하지 않습니다. '+guidance);showGuide(true);};return;
}
const key='edipin.web.consent.v1',tag='edipin_web_ad_v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
const day=t=>Math.floor((t+32400000)/86400000);
const dateStr=t=>new Date(t+32400000).toISOString().slice(0,10).replace(/-/g,'. ');
const denied='브라우저 설정에서 이 사이트의 알림을 허용한 뒤 다시 신청해 주세요.';
const lock=state=>{for(const n of [btn,submit,cancel,renew,stopLink,stop,keep,...boxes])n.disabled=state;};
let renewal='';
function render(){
  const r=read(),permitted=Notification.permission==='granted';
  const known=r&&Number.isFinite(r.ts)&&r.ts>0;
  const age=known?day(Date.now())-day(r.ts):Infinity;
  unsub=!!(known&&r.on);
  btn.hidden=unsub;
  renew.hidden=!(unsub&&(age>=700||!permitted));
  renew.textContent=age>=730||!permitted?'다시 신청':'동의 갱신';
  stopLink.hidden=!unsub&&(!!known||!permitted);
  stopLink.textContent=unsub?'알림 해지':'기존 알림 해지';
  renewal='';
  if(unsub&&age>=700){
    renewal='에이치메디톡 · '+dateStr(r.ts)+' 수신동의\n'+(age>=730?'동의 기간이 만료됐습니다.':dateStr((day(r.ts)+730)*86400000-32400000)+'부터 발송이 중단됩니다.')+'\n';
  }
}
function open(){
  if(busy||dialog.open)return;
  if(Notification.permission==='denied'){notice(denied);showGuide(true);return;}
  display('apply',unsub?renew.textContent:'아침 알림 신청',renewal+'매일 오전 8시 10분, 에이치메디톡이 의료계 소식과 컨설팅 안내를 보내드립니다.');
  showGuide(false);
}
const wait=ms=>new Promise(res=>setTimeout(res,ms));
async function until(test){
  for(let i=0;i<50;i++){if(test())return;await wait(200);}
  throw Error('update delayed');
}
function sdk(){
  if(service)return service;
  service=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('SDK timeout')),15000);
    window.OneSignalDeferred=window.OneSignalDeferred||[];
    window.OneSignalDeferred.push(async os=>{
      try{
        const config=el('push');
        await os.init({appId:config.dataset.app,safari_web_id:config.dataset.safari,
          autoResubscribe:false,notifyButton:{enable:false},
          promptOptions:{slidedown:{prompts:[{type:'push',autoPrompt:false}]}}});
        clearTimeout(timeout);resolve(os);
      }catch(e){clearTimeout(timeout);reject(e);}
    });
    const script=document.createElement('script');
    script.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
    script.onerror=()=>{clearTimeout(timeout);reject(Error('SDK unavailable'));};
    document.head.appendChild(script);
  });
  return service;
}
async function change(enable){
  if(busy||!dialog.open||mode!==(enable?'apply':'stop'))return;
  if(enable&&(panel.hidden||!boxes.every(c=>c.checked))){
    hint('알림 신청에 필요한 세 항목을 확인해 주세요.');
    const missing=boxes.find(c=>!c.checked);if(missing)missing.focus();return;
  }
  if(navigator.onLine===false){hint('인터넷 연결을 확인한 뒤 다시 시도해 주세요.');return;}
  busy=true;lock(true);
  const ts=Date.now(),stamp=String(Math.floor(ts/1000));
  let applied=false;
  try{
    if(enable){
      localStorage.setItem(key+'.check','1');localStorage.removeItem(key+'.check');
      if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){
        hint(Notification.permission==='denied'?denied:'알림 권한을 허용하지 않아 신청되지 않았습니다.');return;
      }
    }
    hint(enable?'웹 푸시 신청을 처리하고 있습니다.':'웹 푸시 해지를 처리하고 있습니다.');
    const os=await sdk(),sub=os.User.PushSubscription;
    if(enable){
      if(!sub.optedIn||!sub.id)await sub.optIn();
      await until(()=>sub.optedIn&&sub.id&&Notification.permission==='granted');
      await os.User.addTag(tag,stamp);
      await until(()=>String(os.User.getTags()[tag])===stamp);
    }else{
      await sub.optOut();
      await until(()=>sub.optedIn===false);
      try{await os.User.removeTag(tag);}catch(e){}
    }
    applied=true;
    localStorage.setItem(key,JSON.stringify({on:enable,ts,version:1}));
    render();
    display('done',enable?'알림 신청이 완료됐습니다.':'알림이 해지됐습니다.',
      '에이치메디톡 · '+dateStr(ts)+'\n광고성 웹 푸시 수신동의'+(enable?'를 등록했습니다.':'를 철회했습니다.'));
    if(enable&&!installed){
      showGuide(true);
      done.textContent='아침노트 읽기';
      dialog.scrollTop=0;
    }
  }catch(e){
    hint(applied?'기기 설정이 바뀌었지만 브라우저에 처리 기록을 남기지 못했습니다. 사이트 설정을 확인해 주세요.':
      enable?'신청 완료를 확인하지 못했습니다. 브라우저 저장소와 알림 권한을 확인하고 새로고침해 주세요.':
      '해지 완료를 확인하지 못했습니다. 브라우저 사이트 설정에서 알림을 차단하고 새로고침 후 다시 시도해 주세요.');
  }finally{busy=false;lock(false);}
}
function askToStop(){
  if(busy||dialog.open)return;
  display('stop','아침노트 알림을 해지할까요?',renewal+'이 브라우저에서 아침 알림이 중단됩니다.');
}
btn.onclick=()=>{if(!unsub)open();};
renew.onclick=open;stopLink.onclick=askToStop;
submit.onclick=()=>change(true);
stop.onclick=()=>change(false);
window.addEventListener('storage',e=>{if((e.key===key||e.key===null)&&!busy){closeDialog();render();}});
window.addEventListener('pageshow',()=>{if(!busy&&!dialog.open)render();});
reset();render();
function openFromNotification(){
  if(location.hash==='#push'&&!stopLink.hidden)askToStop();
}
window.addEventListener('hashchange',openFromNotification);
openFromNotification();
})();
