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
async function open(ua,path,app=false,permission='default',beforeLoad=null){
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
  if(beforeLoad)await beforeLoad(page);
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
const chromeHome='https://briefing.hmedit.com/?install=1';
async function observeIntents(page){
  const cdp=await page.context().newCDPSession(page),links=[];
  await cdp.send('Page.enable');
  cdp.on('Page.frameRequestedNavigation',({url})=>{
    if(/^(intent|kakaotalk):/.test(url))links.push(url);
  });
  return links;
}
function offerInstall(page){
  return page.evaluate(()=>{
    test.prompts=0;
    const ev=new Event('beforeinstallprompt',{cancelable:true});
    ev.prompt=async()=>{
      test.prompts++;
      test.active=navigator.userActivation.isActive;
      return {outcome:'accepted'};
    };
    window.dispatchEvent(ev);
  });
}
function checkIntent(links){
  assert.deepEqual(links,['intent://briefing.hmedit.com/?install=1#Intent;scheme=https;package=com.android.chrome;'+
    'action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;'+
    'S.browser_fallback_url='+encodeURIComponent(chromeHome)+';end']);
}
async function testInstall(){
  for(const [ua,label] of [[samsung,'Samsung'],[chrome+' KAKAOTALK','Kakao']]){
    const p=await open(ua,'/?ref=private#example');
    const links=await observeIntents(p);
    await offerInstall(p);
    assert.match(await p.innerText('#join'),/Chrome/);
    await p.tap('#join');
    await p.tap('#join');
    await p.clock.fastForward(2100);
    checkIntent(links);
    assert.equal(await p.evaluate(()=>test.prompts),0);
    await offerInstall(p);
    assert.equal(await p.isVisible('#tryChrome'),true);
    await p.tap('#copyChrome');
    assert.equal(await p.evaluate(()=>test.url),chromeHome);
    await p.evaluate(()=>{test.noClipboard=true;});
    await p.tap('#copyChrome');
    assert.equal(await p.isVisible('#chromeAddress'),true);
    assert.equal(await p.inputValue('#chromeAddress'),chromeHome);
    await p.tap('#otherInstall');
    if(ua===samsung)assert.deepEqual(await p.evaluate(()=>[test.prompts,test.active]),[1,true]);
    else{
      // The CDP navigation event may be delivered after tap() resolves.
      for(let i=0;links.length<2&&i<50;i++)await new Promise(resolve=>setTimeout(resolve,20));
      assert.match(links[1],/^kakaotalk:\/\/web\/openExternal/);
    }
    assert.equal(await p.evaluate(()=>test.requests),0);
    await idle(p);
    await p.close();
    console.log('PASS',label,'explicit Chrome package, debounce, copy and alternate install');
    const retry=await open(ua,'/');
    const attempts=await observeIntents(retry);
    await retry.goto(origin+'/?install=1');
    await retry.clock.fastForward(3000);
    assert.deepEqual(attempts,[]);
    await retry.tap('#tryChrome');
    await retry.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await retry.clock.fastForward(3000);
    checkIntent(attempts);
    assert.doesNotMatch(await retry.innerText('#pushTitle'),/열리지/);
    await idle(retry);
    await retry.close();
    console.log('PASS',label,'no automatic loop on fallback or spurious help on pagehide');
  }
  const dest=await open(chrome,'/?install=1');
  assert.equal(await dest.isVisible('#homeSteps'),true);
  await offerInstall(dest);
  assert.equal(await dest.evaluate(()=>test.prompts),0);
  await dest.tap('#installApp');
  assert.deepEqual(await dest.evaluate(()=>[test.prompts,test.active,test.requests]),[1,true,0]);
  await idle(dest);
  await dest.close();
  console.log('PASS Chrome install guide and late prompt only from a tap');
  const direct=await open(chrome,'/');
  await offerInstall(direct);
  await direct.tap('#join');
  assert.deepEqual(await direct.evaluate(()=>[test.prompts,test.active]),[1,true]);
  await direct.close();
  console.log('PASS direct Chrome install preserved');
  const ios=await open('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari','/');
  assert.doesNotMatch(await ios.innerText('#join'),/Chrome/);
  await ios.tap('#join');
  assert.equal(await ios.isVisible('#homeSteps'),true);
  assert.equal(await ios.isVisible('#tryChrome'),false);
  await ios.close();
  console.log('PASS iOS unaffected');
  const existing=await open(samsung,'/',false,'granted');
  const redirects=await observeIntents(existing);
  const receipt=await existing.evaluate(()=>{
    const value=JSON.stringify({on:true,ts:Date.now(),collection:true,webAd:true,transfer:true,version:2,policy:'2026-12-19'});
    localStorage.setItem('edipin.web.consent.v1',value);
    return value;
  });
  await existing.goto(origin+'/?install=1');
  await existing.clock.fastForward(2200);
  assert.equal(await existing.getAttribute('#edipinHome','data-chrome-first'),'no');
  assert.equal(await existing.isVisible('#tryChrome'),false);
  assert.deepEqual(redirects,[]);
  assert.equal(await existing.evaluate(()=>localStorage.getItem('edipin.web.consent.v1')),receipt);
  await existing.close();
  console.log('PASS existing Samsung enrollment retained without Chrome redirection');
  const app=await waitForRoute(samsung,'삼성 인터넷 28');
  const links=await observeIntents(app);
  await app.tap('#chromeRecovery');
  await app.clock.fastForward(2100);
  checkIntent(links);
  assert.equal(await app.isVisible('#chromeRecoveryAddress'),true);
  assert.equal(await app.inputValue('#chromeRecoveryAddress'),chromeHome);
  await app.evaluate(()=>{test.permission='granted';test.answer('granted');});
  await app.clock.fastForward(46000);
  await idle(app);
  await app.close();
  console.log('PASS installed Samsung recovery cancels enrollment even on late grant');
}
async function testEntry(){
  const path='/?edipin=open';
  const prior=async(page,mode)=>page.addInitScript(mode=>{
    const k='edipin.web.consent.v1',ts=Date.now()-60000;
    const receipt={on:true,ts,collection:true,webAd:true,transfer:true,version:2,policy:'2026-12-19'};
    if(mode==='invalid')delete receipt.transfer;
    localStorage.setItem(k,JSON.stringify(receipt));
    document.addEventListener('DOMContentLoaded',()=>{
      if(mode==='drop')test.permission='default';
    });
    // Install the mock before the deferred controls execute.
    document.addEventListener('readystatechange',()=>{
      if(document.readyState!=='interactive')return;
      if(mode==='missing-worker')navigator.serviceWorker.getRegistration=async()=>null;
      if(mode==='active'||mode==='drop'||mode==='late'||mode==='silent'||mode==='invalid'){
        Object.assign(mockSDK.User.PushSubscription,{optedIn:true,id:'mock',token:'https://push.invalid/example'});
        mockSDK.User.getTags().edipin_web_ad_v1=String(Math.floor(ts/1000));
      }
    });
  },mode);
  const fresh=await open(chrome,path,true);
  assert.match(await fresh.innerText('#join'),/무료 구독하고 알림 받기/);
  assert.equal(await fresh.isVisible('header.mast'),false);
  await idle(fresh);
  await fresh.tap('#join');
  assert.equal(await fresh.isVisible('#pushAll'),true);
  assert.equal(await fresh.evaluate(()=>test.requests),0);
  await fresh.close();
  console.log('PASS first app launch from Open goes to free subscription before consent');
  for(const mode of ['drop','late','silent','missing-worker','missing-push','invalid','active']){
    const p=await open(chrome,path,true,'granted',page=>prior(page,mode));
    if(mode==='silent'){
      await p.evaluate(()=>{test.permission='default';});
      await p.clock.fastForward(2600);
    }
    if(mode==='late'){
      assert.equal(await p.isVisible('header.mast'),true);
      await p.evaluate(()=>{test.permission='default';document.dispatchEvent(new Event('visibilitychange'));});
    }
    if(mode==='active'){
      assert.equal(await p.isVisible('header.mast'),true);
      assert.equal(await p.isVisible('#join'),false);
    }else{
      assert.equal(await p.isVisible('header.mast'),false);
      assert.match(await p.innerText('#join'),/무료 구독하고 알림 받기/);
      await p.tap('#join');
      assert.equal(await p.isVisible('#pushAll'),true);
      assert.equal(await p.isChecked('#pushAll'),false);
    }
    assert.deepEqual(await p.evaluate(()=>[test.requests,test.tags,test.registrations]),[0,0,0]);
    if(mode==='drop'){
      await p.check('#pushAll');
      await p.tap('#confirmPush');
      assert.deepEqual(await p.evaluate(()=>[test.requests,test.fromTap]),[1,true]);
      await p.evaluate(()=>{test.permission='granted';test.answer('granted');});
      await p.waitForFunction(()=>pushTitle.textContent==='알림 신청이 완료됐습니다.');
      await p.tap('#donePush');
      assert.equal(await p.isVisible('header.mast'),true);
    }
    await p.close();
    console.log('PASS installed app opening with earlier consent',mode);
  }
  const slow=await open(chrome,path,true);
  await slow.route('**/edipin-introduction.js*',route=>route.abort());
  await slow.reload();
  await slow.clock.fastForward(5100);
  assert.equal(await slow.isVisible('header.mast'),false);
  assert.equal(await slow.isVisible('#edipin-retry'),true);
  await slow.unroute('**/edipin-introduction.js*');
  await slow.tap('#edipin-retry');
  await slow.waitForSelector('#join');
  await idle(slow);
  await slow.close();
  console.log('PASS interrupted welcome script keeps article hidden and reload works');
}
try{
  await testEntry();
  await testInstall();
  for(const [ua,label,family,other] of [[chrome,'Chrome 135','chrome',samsung],[samsung,'삼성 인터넷 28','samsung',chrome]]){
    const path='/notify/#'+family;
    const install=await open(ua,'/?install=1');
    assert.equal(await install.evaluate(()=>test.requests),0);
    if(family==='samsung')await install.tap('#otherInstall');
    await install.tap('#tabRequest');
    await install.evaluate(()=>tabRequest.click());
    assert.deepEqual(await install.evaluate(()=>[test.requests,test.fromTap]),[1,true]);
    await install.evaluate(()=>{test.permission='granted';test.answer('granted');});
    assert.match(await install.innerText('#tabNotice'),/사이트 알림이 허용/);
    await idle(install);
    await install.close();
    console.log('PASS',family,'browser permission before launch, no enrollment');
    const timed=await open(ua,'/?install=1');
    if(family==='samsung')await timed.tap('#otherInstall');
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
      if(family==='samsung')await decided.tap('#otherInstall');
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
