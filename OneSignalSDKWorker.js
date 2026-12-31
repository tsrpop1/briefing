importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

// Opt-in local check only. Leave all display, clicks and delivery handling to OneSignal.
(() => {
  const name='edipin-push-check-v1', key='/__edipin_local_push_check__';
  const week=7*86400000;
  self.addEventListener('message',event=>{
    if(event.data==='edipin-push-check-v1?'&&event.ports[0])
      event.ports[0].postMessage(name);
  });
  async function record(now){
    const entry=await caches.match(key,{cacheName:name});
    if(!entry)return;
    const {start,last}=await entry.json();
    if(!Number.isSafeInteger(start)||start<=0||start>now||now-start>=week)return;
    if(last!==0)return;
    // Only the first event after activation. No message body, ID, token or URL.
    const cache=await caches.open(name);
    const current=await cache.match(key);
    if(!current)return;
    const check=await current.json();
    if(check.start!==start||check.last!==0)return;
    await cache.put(key,new Response(JSON.stringify({start,last:now})));
  }
  self.addEventListener('push',event=>{
    event.waitUntil(record(Date.now()).catch(()=>{}));
  });
})();
