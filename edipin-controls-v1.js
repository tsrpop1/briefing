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
  const say=t=>show(el('shareHelp'),t);
  const fallback=()=>{manual.value=url;manual.hidden=false;manual.focus();manual.select();say('주소를 길게 누르거나 선택해 복사하세요.');};
  manual.onclick=()=>manual.select();
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(url);manual.hidden=true;say('이 호의 링크를 복사했습니다.');}
    catch(e){fallback();}
  };
  try{share.hidden=!navigator.share || !!(navigator.canShare&&!navigator.canShare(data));}catch(e){share.hidden=true;}
  if(share.hidden)copy.lastChild.textContent='이 호 링크 복사';
  share.onclick=async()=>{
    say('');manual.hidden=true;
    try{await navigator.share(data);}
    catch(e){if(e.name!=='AbortError')say('공유 창을 열지 못했습니다. 링크 복사를 이용해 주세요.');}
  };
}else{copy.hidden=share.hidden=true;}
const btn=el('pushBtn'),panel=el('enrol'),label=el('pushLabel'),renew=el('pushRenew');
const submit=el('confirmPush'),cancel=el('closePush'),boxes=['agreeData','agreeTransfer','agreeAd'].map(el);
const ua=navigator.userAgent;
const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const guidance='알림을 신청하거나 해지하려면 '+(ios?'사파리에서 추가한 홈 화면 아이콘':'신청에 사용할 브라우저')+'으로 열어 주세요.';
if(/KAKAOTALK/i.test(ua)){
  label.textContent='브라우저로 열기';
  btn.onclick=()=>{hint(guidance);location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.href);};
  return;
}
if(/NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua)){btn.onclick=()=>hint(guidance);return;}
if(ios&&!standalone){
  btn.onclick=()=>hint('아이폰은 사파리의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하고 홈 화면의 에디핀 아이콘으로 열어 주세요. 알림 해지도 같은 아이콘에서 가능합니다.');
  return;
}
if(!window.Notification||!navigator.serviceWorker||!window.PushManager){
  btn.onclick=()=>hint('이 브라우저는 웹 푸시를 지원하지 않습니다. '+guidance);return;
}
const key='edipin.web.consent.v1',tag='edipin_web_ad_v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
const day=t=>Math.floor((t+32400000)/86400000);
const dateStr=t=>new Date(t+32400000).toISOString().slice(0,16).replace('T',' ')+' (한국시간)';
const denied='브라우저에서 알림이 차단돼 있습니다. 사이트 설정에서 알림 차단을 해제한 뒤 다시 신청해 주세요.';
const lock=state=>{for(const n of [btn,submit,cancel,renew,el('stopExisting'),...boxes])n.disabled=state;};
const hide=()=>{panel.hidden=true;btn.setAttribute('aria-expanded','false');boxes.forEach(c=>c.checked=false);};
let unsub=false,service=null,busy=false;
function render(){
  const r=read(),permitted=Notification.permission==='granted';
  const known=r&&Number.isFinite(r.ts)&&r.ts>0;
  const age=known?day(Date.now())-day(r.ts):Infinity;
  unsub=!!(known&&r.on);
  let info='';
  label.textContent=unsub?'알림 해지':'알림 신청';
  renew.hidden=!(unsub&&(age>=700||!permitted));
  renew.textContent=age>=730||!permitted?'다시 신청':'동의 갱신';
  if(unsub){
    info='에이치메디톡 웹 푸시 · '+dateStr(r.ts)+' 수신동의';
    if(age>=730)info+=' · 동의 기간이 만료되어 발송이 중단됐습니다.';
    else if(!permitted)info+=' · 브라우저 알림이 꺼져 있습니다.';
    else if(age>=700)info+=' · '+dateStr((day(r.ts)+730)*86400000-32400000).slice(0,10)+'부터 발송이 중단됩니다. 계속 받으려면 동의를 갱신하세요.';
    else info+=' · 무료 해지 가능';
  }else if(known)info='에이치메디톡 웹 푸시 · '+dateStr(r.ts)+' 수신동의 철회';
  else if(permitted)info='기존 브라우저 허용과 별도로 광고성 웹 푸시 수신동의가 필요합니다.';
  show(el('pushInfo'),info);
  el('stopExisting').hidden=!!known||!permitted;
}
const open=()=>{
  if(Notification.permission==='denied'){hint(denied);return;}
  hide();panel.hidden=false;btn.setAttribute('aria-expanded','true');hint('');el('pushTitle').focus();
};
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
  if(busy)return;
  if(enable&&(panel.hidden||!boxes.every(c=>c.checked))){
    hint('웹 푸시를 신청하려면 세 항목에 모두 동의해 주세요. 기사 열람에는 동의가 필요 없습니다.');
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
    hide();render();
    hint('에이치메디톡 · '+dateStr(ts)+(enable?' 광고성 웹 푸시 수신동의가 이 브라우저에 등록되었습니다.':' 이 브라우저의 광고성 웹 푸시 수신동의를 철회했습니다.'));
  }catch(e){
    hint(applied?'기기 설정이 바뀌었지만 브라우저에 처리 기록을 남기지 못했습니다. 사이트 설정을 확인해 주세요.':
      enable?'신청 완료를 확인하지 못했습니다. 브라우저 저장소와 알림 권한을 확인하고 새로고침해 주세요.':
      '해지 완료를 확인하지 못했습니다. 브라우저 사이트 설정에서 알림을 차단하고 새로고침 후 다시 시도해 주세요.');
  }finally{busy=false;lock(false);}
}
let stopDialog;
function askToStop(){
  if(busy||stopDialog?.open)return;
  if(!stopDialog){
    const dialog=document.createElement('dialog');
    if(typeof dialog.showModal!=='function'){
      if(window.confirm('이 브라우저에서 에디핀의 아침노트 알림을 해지할까요?\n취소하면 알림이 유지됩니다.'))return change(false);
      return;
    }
    dialog.id='stopPushDialog';
    dialog.setAttribute('aria-labelledby','stopPushTitle');
    dialog.setAttribute('aria-describedby','stopPushDetail');
    dialog.innerHTML=`
      <style>
        #stopPushDialog{margin:auto;padding:0;width:min(360px,calc(100% - 32px));border:none;border-radius:18px;background:var(--card);color:var(--ink);box-shadow:0 14px 48px #001a3033}
        #stopPushDialog::backdrop{background:rgba(7,23,39,.52)}
        #stopPushDialog .question{padding:24px 20px 20px}
        #stopPushTitle{font-size:19px;line-height:1.4}
        #stopPushDetail{font-size:15px;margin:10px 0 22px}
        #stopPushDialog .tools{gap:10px}
        #stopPushDialog button{flex:1 1 98px;font-size:15px;min-height:46px;padding:8px}
        #confirmStop{color:light-dark(#a32a2a,#ffaba4)}
      </style>
      <div class="question">
        <h2 id="stopPushTitle">아침노트 알림을 해지할까요?</h2>
        <p id="stopPushDetail">해지하면 이 브라우저에서 공휴일을 제외한 평일 아침 8시 30분에 보내는 알림을 받을 수 없습니다.</p>
        <div class="tools">
          <button type="button" class="primary" id="keepPush" autofocus>알림 유지</button>
          <button type="button" id="confirmStop">해지하기</button>
        </div>
      </div>`;
    el('push').appendChild(dialog);
    const keep=el('keepPush');
    keep.onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    el('confirmStop').onclick=()=>{
      if(!dialog.open||busy)return;
      dialog.close();
      return change(false);
    };
    stopDialog=dialog;
  }
  stopDialog.showModal();
  el('keepPush').focus();
}
function dismissStop(){if(stopDialog?.open)stopDialog.close();}
window.addEventListener('pagehide',dismissStop);
btn.onclick=()=>{if(!panel.hidden){hide();hint('');}else if(unsub)return askToStop();else open();};
renew.onclick=open;el('stopExisting').onclick=askToStop;
cancel.onclick=()=>{hide();hint('');btn.focus();};
submit.onclick=()=>change(true);
window.addEventListener('storage',e=>{if((e.key===key||e.key===null)&&!busy){dismissStop();hide();hint('');render();}});
window.addEventListener('pageshow',()=>{if(!busy){hide();render();}});
hide();render();
})();
