const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const path=require('node:path');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const js=file('edipin-controls-v3.js');
const src=js.slice(js.indexOf('// Local, user-initiated diagnostic.'),js.indexOf('function render(){'));
const worker=file('OneSignalSDKWorker.js');
const handlers={};
let store,view,now=Date.now(),stopping=false,fail=false,installed=true,subscriptions=0;
const fakeClock=class extends Date{static now(){return now;}};
const caches={
  match:async(key,options)=>{if(fail)throw Error('blocked');return store?.name===options.cacheName?store.match(key):undefined;},
  open:async name=>store??={name,match:async key=>store?.[key]?.clone(),put:async(key,value)=>{store[key]=value;}},
  delete:async()=>{store=undefined;}
};
vm.runInNewContext(worker,{Date:fakeClock,caches,Response,importScripts:()=>{subscriptions++;},
  self:{addEventListener:(type,fn)=>{handlers[type]=fn;}}});
const tick=async()=>{let job;handlers.push({get data(){throw Error('payload access');},waitUntil:p=>{job=p;}});await job;};
const document={createElement:()=>({style:{},append(...nodes){this.nodes=nodes;},setAttribute(){}})};
const receipt={on:true,ts:now-1000,transfer:true,webAd:true,collection:true};
const ctx={Date:fakeClock,caches,Response,MessageChannel,window:{caches,MessageChannel},document,android:true,
  stopLink:{after:e=>{view=e;}},Notification:{permission:'granted'},read:()=>receipt,
  withdrawalPending:()=>stopping,browserName:'삼성 인터넷',dateStr:t=>String(t),day:t=>Math.floor(t/86400000),
  navigator:{serviceWorker:{getRegistration:async()=>({active:installed&&{
    postMessage:(data,ports)=>handlers.message({data,ports})
  }})}},bounded:p=>p};
const check=vm.runInNewContext(src+'\n({refresh:receiptCheck})',ctx);
const [summary,status,button]=view.nodes;
async function wait(){
  for(let i=0;i<50&&status.textContent.includes('확인하고 있습니다');i++)
    await new Promise(r=>setTimeout(r,2));
  assert.doesNotMatch(status.textContent,/확인하고 있습니다/);
}
async function open(){view.open=true;view.ontoggle();await wait();}
async function click(){assert.equal(button.hidden,false);button.onclick();await wait();}
(async()=>{
  assert.equal(subscriptions,1);
  check.refresh();await tick();assert.equal(store,undefined);
  await open();assert.equal(store,undefined);assert.match(status.textContent,/삼성 인터넷/);
  installed=false;await click();assert.equal(store,undefined);assert.match(status.textContent,/준비하지/);
  installed=true;await open();await click();
  assert.match(status.textContent,/미수신을 단정할 수 없습니다/);
  const key=Object.keys(store).find(s=>s.startsWith('/'));
  const get=async()=>store[key].clone().json();
  const start=now;
  assert.deepEqual(await get(),{start,last:0});
  now+=60000;await tick();now+=30000;await tick();
  assert.deepEqual(await get(),{start,last:start+60000});
  await open();assert.match(status.textContent,/브라우저가 푸시를 받은 시각/);
  assert.match(status.textContent,/화면에 표시됐는지는 별도/);
  await click();assert.equal(store,undefined);
  await click();now+=7*86400000;await tick();assert.equal((await get()).last,0);
  await open();assert.equal(store,undefined);
  await click();stopping=true;check.refresh();assert.equal(view.hidden,true);assert.equal(store,undefined);
  fail=true;await tick();
  console.log('Local-only check: disabled, old worker, armed, first push only, display caveat, clear, expiry, stop and storage failure passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
