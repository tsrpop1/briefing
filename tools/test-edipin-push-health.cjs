const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const js=fs.readFileSync(require('node:path').join(__dirname,'../edipin-controls-v3.js'),'utf8');
const src=js.slice(js.indexOf('async function checkConnection('),js.indexOf('\nif(health){',js.indexOf('async function checkConnection(')));
async function run(kind) {
 const receipt={on:true,ts:Date.now()-1000,collection:true,transfer:true,webAd:true};
 const health={hidden:true},healthText={},repair={dataset:{}},recheck={};
 let reads=0,tagReads=0,proof=0,removed=0;
 const push={endpoint:'dummy'}; const reg={active:true,pushManager:{getSubscription:()=>Promise.resolve(kind==='missingpush'?null:push)}};
 const context={health,healthText,repair,recheck,busy:false,generation:0,read:()=>receipt,hideHealth:()=>{health.hidden=true;repair.hidden=true;},needsIcon:false,day:t=>Math.floor(t/86400000),Notification:{permission:kind==='denied'?'denied':'granted'},localStorage:{getItem:()=>kind==='withdrawn'?String(receipt.ts):null,removeItem:()=>removed++},stopKey:'stop',proofKey:'proof',navigator:{onLine:true,serviceWorker:{getRegistration:()=>Promise.resolve(kind==='missingreg'?null:reg)}},bounded:x=>x,resolveOpening:()=>{},expired:()=>false,sdk:async()=>({User:{getTags:async()=>{tagReads++;return {}}}}),browserPush:async()=>{reads++;return push;},matches:()=>kind==='normal'||(kind==='transient'&&reads===2),rememberExpiry:()=>proof++,withdrawalPending:()=>kind==='withdrawn',browserName:'Samsung',setTimeout:fn=>{if(kind==='changed')receipt.on=false;fn();},Date,Number,Promise};
 await vm.runInNewContext(src+'\ncheckConnection(false)',context);
 return {health,healthText,repair,recheck,reads,tagReads,proof,removed};
}
(async()=>{
 let x=await run('normal');assert.equal(x.proof,1);assert.equal(x.reads,1);assert.equal(x.health.hidden,true);
 x=await run('transient');assert.equal(x.reads,2);assert.equal(x.proof,1);assert.equal(x.health.hidden,true);
 x=await run('mismatch');assert.equal(x.reads,2);assert.equal(x.repair.dataset.action,'restore');assert.equal(x.proof,0);
 x=await run('missingreg');assert.equal(x.repair.dataset.action,'restore');assert.equal(x.reads,0);
 x=await run('missingpush');assert.equal(x.repair.dataset.action,'restore');assert.equal(x.reads,0);
 x=await run('denied');assert.equal(x.reads,0);assert.equal(x.proof,0);
 x=await run('withdrawn');assert.equal(x.reads,0);assert.equal(x.proof,0);
 x=await run('changed');assert.equal(x.reads,1);assert.equal(x.proof,0);
 console.log('8 mocked health-check scenarios passed (no network, permissions or subscription writes)');
})().catch(e=>{console.error(e);process.exitCode=1;});
