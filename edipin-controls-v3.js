/* Edipin issue links and optional web push. No contact access or referral tracking. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
const show=(node,txt)=>{ node.textContent=txt;node.hidden=!txt; };
const hint=txt=>show(el('pushHelp'),txt);
const share=el('shareIssue'),copy=el('copyIssue'),manual=el('manualLink');
const date=document.querySelector('header.band.mast .dt').textContent.match(/(20\d{2})\.\s*(\d{2})\.\s*(\d{2})/);
if(date){
  const url='https://briefing.hmedit.com/archive/'+date.slice(1).join('-')+'.html';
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
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const guidance='알림을 신청하거나 해지하려면 '+(ios?'사파리에서 추가한 홈 화면 아이콘':'신청에 사용할 브라우저')+'으로 열어 주세요.';
if(/KAKAOTALK/i.test(ua)){
  label.textContent='브라우저로 열기';
  btn.onclick=()=>{notice(guidance);location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.href);};
  return;
}
if(/NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua)){btn.onclick=()=>notice(guidance);return;}
if(ios&&!standalone){
  btn.onclick=()=>notice('아이폰은 사파리의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하고 홈 화면의 에디핀 아이콘으로 열어 주세요. 알림 해지도 같은 아이콘에서 가능합니다.');
  return;
}
if(!window.Notification||!navigator.serviceWorker||!window.PushManager){
  btn.onclick=()=>notice('이 브라우저는 웹 푸시를 지원하지 않습니다. '+guidance);return;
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
  if(Notification.permission==='denied'){notice(denied);return;}
  display('apply',unsub?renew.textContent:'아침 알림 신청',renewal+'매일 오전 8시 10분, 에이치메디톡이 의료계 소식과 컨설팅 안내를 보내드립니다.');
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
