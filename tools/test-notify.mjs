// Run with Node and Playwright Chromium: node tools/test-notify.mjs
// All requests are intercepted. No real permissions, SDK or subscriptions.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium }=createRequire(import.meta.url)('playwright');
const origin='https://briefing.test';
const chrome='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135.0 Mobile Safari/537.36';
const samsung=chrome.replace('Chrome/','SamsungBrowser/28.0 Chrome/');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const errors=[];
const files=['index.html','edipin-introduction.js','edipin-controls-v3.js','notify/index.html','notify/permission.js'];
async function open(ua,path,app=false,permission='default'){
  const page=await browser.newPage({userAgent:ua,viewport:{width:360,height:700},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    const name=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'');
    if(url.origin===origin&&files.includes(name))
      return route.fulfill({path:fileURLToPath(new URL('../'+name,import.meta.url))});
    if(url.hostname==='cdn.onesignal.com'&&app)
      return route.fulfill({contentType:'text/javascript',body:'OneSignalDeferred.forEach(fn=>fn(window.mockSDK))'});
    if(!app&&url.hostname==='cdn.onesignal.com')errors.push('SDK on permission page');
    return route.abort();
  });
  await page.clock.install();
  await page.context().addInitScript(({app,permission,path})=>{
    if(path==='/'&&location.pathname==='/notify/')app=false;
    const t=window.test={permission,requests:0,sdk:0,registrations:0,tags:0};
    Object.defineProperty(navigator,'standalone',{value:app});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(url){
      if(t.noClipboard)throw Error('disabled');
      t.url=url;
    }}});
    Object.defineProperty(Notification,'permission',{get:()=>t.permission});
    Notification.requestPermission=cb=>{
      t.requests++;
      const button=document.getElementById(app?'confirmPush':location.pathname==='/notify/'?'request':'tabRequest');
      t.fromTap=navigator.userActivation.isActive&&document.visibilityState==='visible'&&
        button.matches(':enabled')&&button.getClientRects().length>0;
      t.waiting=document.querySelector('#pushDialog')?.classList.contains('permissionStep');
      return new Promise(resolve=>{t.answer=value=>{cb(value);resolve(value);};});
    };
    if(!app)return;
    const sub={optedIn:false,id:null,token:null},tags={};
    navigator.serviceWorker.getRegistration=async()=>({active:true,pushManager:{
      getSubscription:async()=>sub.token?{endpoint:sub.token}:null
    }});
    window.mockSDK={init(){t.sdk++;},User:{PushSubscription:sub,getTags:()=>tags,
      addTag(key,value){t.tags++;tags[key]=value;}},Notifications:{requestPermission(){
        t.registrations++;
        Object.assign(sub,{optedIn:true,id:'mock',token:'https://push.invalid/example'});
        return true;
      }}};
  },{app,permission,path});
  await page.goto(origin+path);
  return page;
}
async function idle(page){
  assert.equal(await page.evaluate(()=>!test.sdk&&!test.tags&&!test.registrations&&
    !localStorage.getItem('edipin.web.consent.v1')),true);
}
async function waitForRoute(ua,label){
  const p=await open(ua,'/',true);
  await p.click('#join');
  await p.check('#pushAll');
  await p.tap('#confirmPush');
  assert.deepEqual(await p.evaluate(()=>[test.fromTap,test.waiting]),[true,false]);
  assert.ok((await p.innerText('#permissionContext')).includes(label+' · 홈 화면 앱'));
  assert.equal(await p.isVisible('#copyPermissionUrl'),false);
  await p.clock.fastForward(4100);
  assert.equal(await p.isVisible('#copyPermissionUrl'),true);
  assert.equal(await p.evaluate(()=>test.requests),1);
  await idle(p);
  return p;
}
try{
  for(const [ua,label,family,other] of [[chrome,'Chrome 135','chrome',samsung],[samsung,'삼성 인터넷 28','samsung',chrome]]){
    const path='/notify/#'+family;
    const install=await open(ua,'/?install=1');
    assert.equal(await install.evaluate(()=>test.requests),0);
    await install.tap('#tabRequest');
    await install.evaluate(()=>tabRequest.click());
    assert.deepEqual(await install.evaluate(()=>[test.requests,test.fromTap]),[1,true]);
    await install.evaluate(()=>{test.permission='granted';test.answer('granted');});
    assert.match(await install.innerText('#tabNotice'),/사이트 알림이 허용/);
    await idle(install);
    await install.close();
    console.log('PASS',family,'browser permission before launch, no enrollment');
    const timed=await open(ua,'/?install=1');
    await timed.tap('#tabRequest');
    await timed.clock.fastForward(46000);
    assert.equal(await timed.isEnabled('#tabRequest'),true);
    assert.equal(await timed.evaluate(()=>test.requests),1);
    await timed.tap('#tabRequest');
    await timed.click('#donePush');
    await timed.evaluate(()=>{test.permission='granted';test.answer('granted');});
    assert.equal(await timed.isVisible('#pushDialog'),false);
    await idle(timed);
    await timed.close();
    console.log('PASS',family,'tab timeout, retry, close before reply');
    for(const perm of ['granted','denied']){
      const decided=await open(ua,'/?install=1',false,perm);
      assert.equal(await decided.isVisible('#tabRequest'),false);
      assert.equal(await decided.evaluate(()=>test.requests),0);
      await idle(decided);
      await decided.close();
    }
    console.log('PASS',family,'no new prompt for an existing decision');
    const embedded=await open(ua+' KAKAOTALK','/?install=1');
    assert.equal(await embedded.isVisible('#tabRequest'),false);
    assert.equal(await embedded.evaluate(()=>test.requests),0);
    await embedded.close();
    console.log('PASS',family,'no request in Kakao');
    const existing=await waitForRoute(ua,label);
    const [opened]=await Promise.all([existing.waitForEvent('popup'),existing.tap('#openPermissionTab')]);
    await opened.waitForLoadState();
    assert.equal(opened.url(),origin+path);
    assert.equal(await opened.evaluate(()=>test.requests),0);
    await opened.tap('#request');
    assert.deepEqual(await opened.evaluate(()=>[test.requests,test.fromTap]),[1,true]);
    await opened.evaluate(()=>{test.permission='granted';test.answer('granted');});
    await idle(opened);
    await opened.close();
    await existing.evaluate(()=>{test.permission='granted';test.answer('granted');dispatchEvent(new Event('focus'));});
    assert.equal(await existing.innerText('#confirmPush'),'신청 마치기');
    await idle(existing);
    await existing.close();
    console.log('PASS',family,'direct tab, explicit prompt, no implicit enrollment');
    const app=await waitForRoute(ua,label);
    await app.click('#copyPermissionUrl');
    assert.equal(await app.evaluate(()=>test.url),origin+path);
    const tab=await open(ua,path);
    assert.equal(await tab.evaluate(()=>test.requests),0);
    await tab.click('#request');
    await tab.evaluate(()=>{request.click();test.answer('granted');});
    assert.equal(await tab.evaluate(()=>test.requests),1);
    assert.equal(await tab.isDisabled('#request'),true);
    await tab.evaluate(()=>{test.permission='granted';dispatchEvent(new Event('focus'));});
    assert.match(await tab.innerText('#heading'),/이 탭에서 알림을 허용/);
    await idle(tab);
    await tab.close();
    await app.evaluate(()=>{test.answer('granted');dispatchEvent(new Event('focus'));});
    assert.match(await app.innerText('#pushTitle'),/앱에서는 아직/);
    assert.notEqual(await app.innerText('#confirmPush'),'신청 마치기');
    await idle(app);
    await app.evaluate(()=>{test.permission='granted';dispatchEvent(new Event('pageshow'));});
    assert.equal(await app.innerText('#confirmPush'),'신청 마치기');
    await idle(app);
    await app.click('#confirmPush');
    await app.waitForFunction(()=>pushTitle.textContent==='알림 신청이 완료됐습니다.');
    assert.deepEqual(await app.evaluate(()=>[test.requests,test.tags,test.registrations]),[1,1,1]);
    await app.close();
    console.log('PASS',family,'manual transfer and live app confirmation');
    const manual=await waitForRoute(ua,label);
    await manual.evaluate(missing=>{
      if(missing)Object.defineProperty(navigator,'clipboard',{value:undefined});
      else test.noClipboard=true;
    },family==='samsung');
    await manual.click('#copyPermissionUrl');
    assert.equal(await manual.isVisible('#manualPermissionUrl'),true);
    assert.equal(await manual.inputValue('#manualPermissionUrl'),origin+path);
    await manual.click('#closePush');
    await manual.evaluate(()=>{test.permission='granted';test.answer('granted');});
    await manual.clock.fastForward(46000);
    await idle(manual);
    await manual.close();
    console.log('PASS',family,'clipboard fallback and cancellation');
    for(const [agent,stand,perm,route] of [[other,false,'default',path],[ua,true,'default',path],
        [ua+' KAKAOTALK',false,'default',path],[ua,false,'denied',path],[ua,false,'granted',path],[ua,false,'default','/notify/']]){
      const wrong=await open(agent,route,stand,perm);
      assert.equal(await wrong.isVisible('#request'),false);
      assert.equal(await wrong.evaluate(()=>test.requests),0);
      await idle(wrong);
      await wrong.close();
    }
    console.log('PASS',family,'wrong browser, standalone, embedded, blocked, granted, missing family');
    const retry=await open(ua,path);
    await retry.click('#request');
    await retry.clock.fastForward(46000);
    assert.equal(await retry.isEnabled('#request'),true);
    assert.equal(await retry.evaluate(()=>test.requests),1);
    await retry.click('#request');
    await retry.evaluate(()=>{test.permission='denied';test.answer('denied');});
    assert.equal(await retry.isVisible('#request'),false);
    assert.equal(await retry.evaluate(()=>test.requests),2);
    await idle(retry);
    await retry.close();
    console.log('PASS',family,'timeout, explicit retry and denial');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
