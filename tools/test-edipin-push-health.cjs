const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const js=fs.readFileSync(require('node:path').join(__dirname,'../edipin-controls-v3.js'),'utf8');
const start=js.indexOf('async function checkConnection(');
const src=js.slice(start,js.indexOf('\nif(health){',start));
const helpers=['function isRegistered(', 'function paired(', 'function matches(', 'function withdrawalPending(']
  .map(name=>js.slice(js.indexOf(name), js.indexOf('\n}',js.indexOf(name))+2)).join('\n');

async function run(kind){
  const receipt={on:true,ts:Date.now()-1000,collection:true,transfer:true,webAd:true};
  const health={hidden:true},healthText={},repair={dataset:{}},recheck={};
  let reads=0,tagReads=0,proof=0,stopping=kind==='withdrawn',retries=0;
  const push={endpoint:'dummy'};
  const reg={active:true,pushManager:{getSubscription:async()=>kind==='missingpush'?null:push}};
  const sub={id:'test',token:kind==='mismatch'?'old':'dummy',optedIn:kind!=='inactive'};
  const stamp=String(Math.floor(receipt.ts/1000));
  const os={User:{PushSubscription:sub,getTags:async()=>{
    tagReads++;
    if(kind==='stopDuringTags')stopping=true;
    if(kind==='noTag'||(tagReads===1&&['transient','changed','stopDuringRetry','deniedDuringRetry'].includes(kind)))return {};
    return {consent:stamp};
  }}};
  const context={
    health,healthText,repair,recheck,busy:false,generation:0,read:()=>({...receipt}),
    hideHealth:()=>{health.hidden=true;repair.hidden=true;},needsIcon:false,
    day:t=>Math.floor((t+32400000)/86400000),Notification:{permission:kind==='denied'?'denied':'granted'},
    localStorage:{getItem:()=>stopping?String(receipt.ts):null,removeItem:()=>{}},
    stopKey:'stop',proofKey:'proof',tag:'consent',
    navigator:{onLine:true,serviceWorker:{getRegistration:async()=>kind==='missingreg'?null:reg}},
    bounded:x=>x,resolveOpening:()=>{},expired:()=>false,sdk:async()=>os,
    browserPush:async()=>{
      reads++;
      if(kind==='stopDuringRead')stopping=true;
      if(kind==='offlineDuringRead')context.navigator.onLine=false;
      if(kind==='consentChanged')receipt.transfer=false;
      return push;
    },
    rememberExpiry:()=>proof++,browserName:'Samsung',
    setTimeout:fn=>{
      retries++;
      if(kind==='changed')receipt.on=false;
      if(kind==='stopDuringRetry')stopping=true;
      if(kind==='deniedDuringRetry')context.Notification.permission='denied';
      fn();
    }
  };
  await vm.runInNewContext(helpers+'\n'+src+'\ncheckConnection(false)',context);
  return {health,healthText,repair,recheck,reads,tagReads,proof,retries};
}

(async()=>{
  const cases=['normal','transient','mismatch','missingreg','missingpush','denied','withdrawn','changed',
    'stopDuringRead','stopDuringTags','stopDuringRetry','deniedDuringRetry','offlineDuringRead',
    'consentChanged','noTag','inactive'];
  const failures=[];
  for(const kind of cases){
    const x=await run(kind);
    try{
      const ok=['normal','transient'].includes(kind);
      assert.equal(x.proof,ok?1:0,'verified connection count');
      assert.equal(x.health.hidden,ok||kind==='changed','health panel hidden');
      assert.equal(x.reads,['missingreg','missingpush','denied','withdrawn','stopDuringTags'].includes(kind)?0:
        ['transient','mismatch','noTag','inactive'].includes(kind)?2:1,'subscription reads');
      assert.ok(x.retries<=1&&x.tagReads<=2);
      if(['mismatch','missingreg','missingpush'].includes(kind))assert.equal(x.repair.dataset.action,'restore');
      if(['noTag','inactive'].includes(kind))assert.equal(x.repair.dataset.action,'apply');
      if(['withdrawn','stopDuringRead','stopDuringTags','stopDuringRetry'].includes(kind)){
        assert.equal(x.repair.hidden,true);
        assert.match(x.healthText.textContent,/해지/);
      }
    }catch(e){failures.push([kind,e.message.split('\n')[0],x.proof,x.reads,x.healthText.textContent]);}
  }
  assert.deepEqual(failures,[]);
  console.log(cases.length+' mocked health-check scenarios passed (no network or live subscriptions)');
})().catch(e=>{console.error(e);process.exitCode=1;});
